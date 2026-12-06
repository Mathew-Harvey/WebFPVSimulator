/*
 * flag-round-check.js: a flag or a cone counts when it is rounded on its
 * pass side, however wide, and never when it is rounded on the other.
 *
 * WRITTEN FOR A PILOT'S REPORT. A new pilot wrote on 2026-12-05 that "some
 * of the vertical flag gates (as opposed to the square gates) don't
 * trigger. i'll fly around and around trying to get them to trigger but no
 * dice." The race scores a flag through a square standing beside it on the
 * pass side, inner edge on the pole, and the game draws no square (the owner
 * asked for the light on the flag and no gate box). That square was the
 * builder's drawn one, 4.5 m from the pole for a 1.5 m clearance, so a flag
 * rounded on the right side at 5 m or more never counted, and there was
 * nothing on screen to say why. On the board's WCMRC Summer Round 2 2026
 * every one of its eight flags scored a circle at 4 m and none at 5 m.
 *
 * So, for every flag and cone the race flies on every five inch course that
 * ships in tracks/json, with the race the shell builds (src/game/race.js,
 * fed the same shape src/render/scene.js hands it):
 *
 *   circles round the pole on the pass side, two turns, at 2 to 8 m and at
 *   1.5 and 3 m up, each credit the flag;
 *   the same circles the other way round credit nothing, which is the rule
 *   a turn marker exists for;
 *   a straight pass beside the pole along the direction the lap flies it
 *   credits on the pass side out to 9 m and never on the other side;
 *   the scored square's inner edge is still on the pole.
 *
 * Pure Node, no browser, under a second. Usage: npm run check:flaground
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY, without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../src/trackbuilder/model.js';
import { courseFromDocument } from '../src/game/trackdoc.js';
import { Race } from '../src/game/race.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

let fails = 0;
let passes = 0;
function check(name, ok, extra) {
  if (ok) {
    passes += 1;
    return;
  }
  fails += 1;
  console.log(`  FAIL  ${name}${extra === undefined ? '' : `  ${extra}`}`);
}

/* The shape src/render/scene.js hands Race for a station. */
function gatesOf(course) {
  return course.stations.map((st, i) => ({
    flyOrder: st.flyOrder ?? i,
    position: { x: st.x, y: st.baseY ?? 0, z: st.z },
    heading: st.yaw,
    pitch: st.pitch ?? 0,
    apertures: [{
      shape: 'square', index: 0, sillH: 0, centreY: st.centreY, clearW: st.clearW, clearH: st.clearH,
    }],
    kindName: st.type,
    elementId: st.elementId,
    apertureIndex: 0,
    virtual: Boolean(st.virtual),
  }));
}

/* A race waiting for station si, as it is the moment the station before it
 * was credited. */
function raceAt(gates, course, si) {
  const race = new Race(gates, course.trackClass);
  race.setRecordKey('flag-round-check.not.a.record');
  race.reset();
  race.next = race.gates.findIndex((g) => g.idx === si);
  return race;
}

/* Fly a list of points; true when the station waited for was credited. */
function flies(race, points) {
  const want = race.next;
  for (let i = 1; i < points.length; i += 1) {
    race.update(points[i - 1], points[i], i, i, true);
    if (race.next !== want) {
      return true;
    }
  }
  return false;
}

/* Two turns round the pole, `sense` +1 or -1, at radius r and height h. */
function circle(st, r, h, sense) {
  const out = [];
  const y = (st.baseY ?? 0) + h;
  for (let a = 0; a <= Math.PI * 4; a += 0.01) {
    out.push({ x: st.poleX + r * Math.cos(sense * a), y, z: st.poleZ + r * Math.sin(sense * a) });
  }
  return out;
}

/* A straight pass along the station's own direction of travel, `off`
 * metres from the pole across it (positive: the pass side). */
function straight(race, st, si, off, h) {
  const g = race.gates.find((x) => x.idx === si);
  const ox = st.x - st.poleX;
  const oz = st.z - st.poleZ;
  const n = Math.hypot(ox, oz) || 1;
  const sx = st.poleX + (ox / n) * off;
  const sz = st.poleZ + (oz / n) * off;
  const y = (st.baseY ?? 0) + h;
  const out = [];
  for (let d = -8; d <= 8; d += 0.05) {
    out.push({ x: sx + g.az.x * d, y, z: sz + g.az.z * d });
  }
  return out;
}

const dir = join(root, 'tracks/json');
let flags = 0;
let courses = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const doc = normalize(JSON.parse(readFileSync(join(dir, file), 'utf8'))).doc;
  const course = courseFromDocument(doc);
  if (course.trackClass === 'micro') {
    continue;
  }
  const gates = gatesOf(course);
  const name = doc.name || file;
  let here = 0;
  course.stations.forEach((st, si) => {
    if (!st.virtual) {
      return;
    }
    here += 1;
    const label = `${name}: station ${si} (${st.type} ${st.name})`;
    const inner = Math.hypot(st.x - st.poleX, st.z - st.poleZ) - st.clearW * 0.5;
    check(`${label}: the scored square's inner edge is on the pole`, Math.abs(inner) < 1e-6, `${inner.toFixed(4)} m off it`);
    /* Which way round is the pass side: the sense whose circle crosses the
     * square along the lap's direction of travel. */
    const sense = flies(raceAt(gates, course, si), circle(st, 2, 1.5, 1)) ? 1 : -1;
    for (const h of [1.5, 3]) {
      for (const r of [2, 3, 4, 5, 6, 8]) {
        check(`${label}: rounded on its pass side at ${r} m, ${h} m up, it counts`,
          flies(raceAt(gates, course, si), circle(st, r, h, sense)));
        check(`${label}: rounded the other way at ${r} m, ${h} m up, it does not`,
          !flies(raceAt(gates, course, si), circle(st, r, h, -sense)));
      }
    }
    for (const off of [1, 3, 6, 9]) {
      check(`${label}: passed ${off} m out on its pass side, it counts`,
        flies(raceAt(gates, course, si), straight(raceAt(gates, course, si), st, si, off, 1.5)));
      check(`${label}: passed ${off} m out on the wrong side, it does not`,
        !flies(raceAt(gates, course, si), straight(raceAt(gates, course, si), st, si, -off, 1.5)));
    }
  });
  if (here) {
    courses += 1;
    flags += here;
  }
}

check('there are flags to check', flags > 0, `${flags}`);
console.log(`flag-round-check: ${flags} flags and cones on ${courses} courses, ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
