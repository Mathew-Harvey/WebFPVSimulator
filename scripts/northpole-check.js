/*
 * northpole-check.js: the North Pole Workshop's layout, checked in Node with
 * no browser (npm run check:northpole). It reads the same pure modules the
 * map builds from (src/maps/northpole/plan.js and yard.js) and asks the
 * questions a pilot would otherwise answer by crashing, the way
 * arctic-check.js does for Hyoura Island:
 *
 *   - every named gap's window is air all through, and a five inch's
 *     centre anywhere in it at least its radius in from the edges clears
 *     every solid by that radius; each stands on or above the snow;
 *   - nothing solid stands over the start pads in the square, and the
 *     whoop's start inside the toy hall is clear all round;
 *   - the map's solids fit the world's shape limit;
 *   - every partner sign is on the face of a notice board, with a solid
 *     behind it and air in front, and the hidden Konex Drone sign is on the
 *     hall's west wall inside, facing the aisle;
 *   - the Steam edition, which shows no partner, places no mark;
 *   - the document is the same every time it is made;
 *   - it leads the freestyle list from 1 December to 6 January and keeps
 *     its own place the rest of the year.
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

import {
  poleLayout, poleGaps, poleMarkSpots, hallAt, HALL, SPAWN, WHOOP_SPAWN, HIDDEN_KONEX, S,
} from '../src/maps/northpole/plan.js';
import { northpoleDocument } from '../src/maps/northpole/yard.js';
import { MAPS, inSeason, seasonFirst } from '../src/maps/registry.js';

/* The five inch's sweep radius, as the shell reports it (__craft().sweepM),
 * rounded up. The whoop's is smaller, so a window clear for the five inch
 * is clear for the whoop. */
const CRAFT_R = 0.18;
const WORLD_MAX_SHAPES = 49152;

let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) {
    failed += 1;
  }
};

const { parts } = poleLayout();
const solids = parts.filter((p) => p.solid);

/* Distance from point to segment, squared. */
function segD2(px, py, pz, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 0 ? ((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const ex = a[0] + dx * t - px;
  const ey = a[1] + dy * t - py;
  const ez = a[2] + dz * t - pz;
  return ex * ex + ey * ey + ez * ez;
}

/* The first solid within r of the point, or null. */
function hit(x, y, z, r) {
  for (const p of solids) {
    if (p.t === 'box') {
      const cx = Math.max(p.lo[0], Math.min(x, p.hi[0]));
      const cy = Math.max(p.lo[1], Math.min(y, p.hi[1]));
      const cz = Math.max(p.lo[2], Math.min(z, p.hi[2]));
      if ((cx - x) ** 2 + (cy - y) ** 2 + (cz - z) ** 2 < r * r) {
        return p;
      }
    } else if (p.t === 'cap') {
      if (segD2(x, y, z, p.a, p.b) < (p.r + r) ** 2) {
        return p;
      }
    } else {
      throw new Error(`a solid of a kind this check cannot test: ${p.t}`);
    }
  }
  return null;
}

console.log('northpole-check: North Pole Workshop');
console.log(`  parts ${parts.length}, solids ${solids.length}`);

say(solids.length < WORLD_MAX_SHAPES / 4, 'the solids fit well inside the world shape limit', `${solids.length} of ${WORLD_MAX_SHAPES}`);

/*
 * THE GAPS. Their windows sampled every 25 cm (finer in a small one), on
 * the plane through the gap's foot and a metre either side along its axis
 * (half a metre in the hall, where a metre reaches the next piece).
 *
 * A window here is the opening as the gap's row states it, which
 * poleGaps takes as the hole less 17.5 cm a side, so two questions and
 * not arctic-check's one: is every point of the window air, and does a
 * craft whose centre is anywhere at least its radius in from the window's
 * edges touch nothing. arctic-check asks the second over the whole window
 * because Hyoura Island's windows are stated a craft's radius or more
 * inside their holes; these are stated 0.5 cm less than that, and a round
 * arch or hoop has corners a square window does not.
 */
const [hx0, , hz0] = hallAt(-HALL.lx, 0, -HALL.lz);
const [hx1, , hz1] = hallAt(HALL.lx, 0, HALL.lz);
const inHall = (g) => g.x >= Math.min(hx0, hx1) - 0.5 && g.x <= Math.max(hx0, hx1) + 0.5
  && g.z >= Math.min(hz0, hz1) - 0.5 && g.z <= Math.max(hz0, hz1) + 0.5;
const gaps = poleGaps();
for (const g of gaps) {
  const reach = inHall(g) ? 0.5 : 1;
  const sweep = (inset, r) => {
    const hw = g.w / 2 - inset;
    const y0 = g.h0 + inset;
    const y1 = g.h1 - inset;
    let samples = 0;
    for (let s = -reach; s <= reach + 1e-9; s += reach / 2) {
      for (let u = -hw; u <= hw + 1e-9; u += Math.min(0.25, hw / 2)) {
        for (let y = y0; y <= y1 + 1e-9; y += Math.min(0.25, (y1 - y0) / 4)) {
          const x = g.along === 'x' ? g.x + s : g.x + u;
          const z = g.along === 'x' ? g.z + u : g.z + s;
          samples += 1;
          const p = hit(x, y, z, r);
          if (p) {
            return `${p.name} at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;
          }
        }
      }
    }
    return samples;
  };
  const air = sweep(0, 0);
  say(typeof air === 'number', `${g.name}'s window is air, ${g.w.toFixed(1)} by ${(g.h1 - g.h0).toFixed(1)} m`, typeof air === 'number' ? `${air} points` : air);
  const flown = sweep(CRAFT_R, CRAFT_R);
  say(typeof flown === 'number', `${g.name} (${g.points}) is clear for the craft`, typeof flown === 'number' ? `${flown} points` : flown);
  say(g.h0 >= 0 && g.h1 > g.h0, `${g.name} stands on or above the snow`, `sill ${g.h0.toFixed(2)}`);
}

/* The document names them all, with points, and is the same every time. */
const doc = northpoleDocument();
const named = doc.elements.filter((e) => e.type === 'gap');
say(named.length === gaps.length && named.every((e) => e.name && e.points > 0), 'every gap is in the document, named, with points', `${named.length}`);
say(new Set(named.map((e) => e.name)).size === named.length, 'no two gaps share a name');
say(JSON.stringify(northpoleDocument()) === JSON.stringify(doc), 'the document is the same every time it is made');
say(doc.elements.filter((e) => e.type === 'balloonChase').length === 1, 'the Santa chase is in the document, once');

/* THE STARTS. */
let overPads = null;
for (let dx = -3; dx <= 3; dx += 0.5) {
  for (let dz = -3; dz <= 3; dz += 0.5) {
    for (const y of [0.3, 0.6, 1.5]) {
      const p = hit(SPAWN.x + dx, SPAWN.y + y, SPAWN.z + dz, CRAFT_R);
      if (p) {
        overPads = `${p.name} at ${dx}, ${dz}`;
      }
    }
  }
}
say(!overPads, 'nothing solid over the start pads', overPads || '');
const [wx, , wz] = hallAt(WHOOP_SPAWN.at[0], 0, WHOOP_SPAWN.at[2]);
let overWhoop = null;
for (let dx = -1; dx <= 1; dx += 0.25) {
  for (let dz = -1; dz <= 1; dz += 0.25) {
    for (const y of [0.2, 0.5, 1.0, 2.0]) {
      const p = hit(wx + dx, y, wz + dz, 0.05);
      if (p) {
        overWhoop = `${p.name} at ${dx}, ${y}, ${dz}`;
      }
    }
  }
}
say(!overWhoop, 'the whoop\'s start inside the hall is clear for a metre all round', overWhoop || `${wx.toFixed(1)}, ${wz.toFixed(1)}`);
say(inHall({ x: wx, z: wz }), 'the whoop starts inside the hall');

/* THE SIGNS. Each sits on a face: a solid 15 cm behind it, air 40 cm in
 * front of it at its middle and its two ends. */
const spots = poleMarkSpots();
const boardSpots = spots.filter((s) => s.slug !== 'konexdrone');
say(boardSpots.length > 0, 'the partner signs are placed', `${boardSpots.length}`);
for (const s of spots) {
  const behind = hit(s.p[0] - s.n[0] * 0.15, s.p[1], s.p[2] - s.n[2] * 0.15, 0.01);
  const side = [s.n[2], 0, -s.n[0]];
  let front = null;
  for (const k of [-0.45, 0, 0.45]) {
    const q = [s.p[0] + s.n[0] * 0.4 + side[0] * s.w * k, s.p[1], s.p[2] + s.n[2] * 0.4 + side[2] * s.w * k];
    front = front || hit(q[0], q[1], q[2], 0.01);
  }
  say(Boolean(behind) && !front, `${s.key || s.slug}'s sign is on a face`, front ? `${front.name} in front` : (behind ? behind.name : 'nothing behind it'));
}
const k = spots.find((s) => s.slug === 'konexdrone');
say(Boolean(k), 'the hidden Konex Drone sign is placed');
if (k) {
  say(k.key === 'northpole#konexdrone~hidden', 'it keys as a hidden mark', k.key);
  say(k.chunk === 'npHallIn', 'it is drawn with the hall\'s inside', k.chunk);
  say(k.n[0] === 1 && k.p[0] === HIDDEN_KONEX.p[0] && inHall({ x: k.p[0], z: k.p[2] }), 'it is on the hall\'s west wall inside, facing in', k.p.map((v) => v.toFixed(2)).join(', '));
  say(k.p[1] > 0.5 && k.p[1] < HALL.wall * S, 'it is under the hall\'s eaves', `${k.p[1].toFixed(2)} m up`);
}
say(poleMarkSpots(() => false).length === 0, 'with no partner allowed (the Steam edition), no mark is placed');

/* THE SEASON. Local dates, as the menu reads them. */
const day = (m, d) => new Date(2026 + (m === 1 ? 1 : 0), m - 1, d, 12);
const pole = MAPS.find((m) => m.id === 'northpole');
say(Boolean(pole && pole.whoopYard), 'the registry lists it, at the whoop\'s scale');
say(inSeason(pole, day(12, 1)) && inSeason(pole, day(12, 25)) && inSeason(pole, day(1, 6)), 'in season on 1 December, Christmas Day and 6 January');
say(!inSeason(pole, day(11, 30)) && !inSeason(pole, day(1, 7)) && !inSeason(pole, day(7, 1)), 'out of season on 30 November, 7 January and in July');
const free = MAPS.filter((m) => m.mode === 'freestyle');
say(seasonFirst(free, day(12, 6))[0].id === 'northpole', 'it leads the freestyle list in season');
say(seasonFirst(free, day(7, 1)).map((m) => m.id).join() === free.map((m) => m.id).join(), 'out of season the list is the registry\'s own order');

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
