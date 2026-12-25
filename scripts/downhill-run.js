/*
 * downhill-run.js: rides a track measured from a real one and writes down
 * what only riding it says.
 *
 *   node scripts/downhill-run.js ID [ID ...] [--write]
 *
 * For each it prints the times it can be ridden in and what is wrong with
 * it, works out its medals from those, and with --write puts the flights a
 * good rider makes of it in src/maps/downhill/real/ID.run.js, which is where
 * the riders the page sends are drawn between a lip and a landing.
 *
 * The medals go by what scripts/ride-check.js asks of every track: the pedal
 * and nothing else is none of them on Assisted, the corners held on the
 * inside are worth one and with the jumps as well it is gold; by hand,
 * careful is bronze and quick is silver. The line it prints is for
 * src/game/ridegoals.js.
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

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { legAt } from '../src/maps/downhill/course.js';
import { RideModel, riderSticks } from '../src/game/ridemodel.js';
import { realCourse } from '../src/maps/downhill/real/course.js';

const args = process.argv.slice(2);
const write = args.includes('--write');
const HZ = 240;
const DIR = new URL('../src/maps/downhill/real/', import.meta.url);

const pedal = (m, st) => Object.assign(st, { pedal: 1, brake: 0, steer: 0, whip: 0, pop: false, keys: true });
const inside = (m, st) => {
  const near = legAt(m.course, m.s + m.v * 0.5).turn || legAt(m.course, m.s).turn || 0;
  st.steer = Math.sign(near) * 0.9;
};
const jumps = (m, st) => {
  const f = m.lips.find((q) => q.s > m.s);
  const d = f ? f.s - m.s : 1e9;
  st.hop = !m.air && d < m.v * 0.45 && d > 1.2;
  st.flip = m.air && m.airMs > 30 && m.airLeft() > 0.72 ? 1 : 0;
};

function ride(course, mode, hands) {
  const m = new RideModel(course, mode);
  const st = { pedal: 0, brake: 0, steer: 0, whip: 0, pop: true, hop: false, flip: 0, keys: false };
  const falls = [];
  const flights = [];
  let t = 0;
  let up = null;
  let down = false;
  let top = 0;
  while (m.s < course.finishS && t < 420) {
    if (typeof hands === 'number') {
      riderSticks(m, hands, st);
    } else {
      hands.forEach((h) => h(m, st));
    }
    m.step(st);
    t += 1 / HZ;
    top = Math.max(top, m.v);
    if (m.air && !up) {
      up = { s: m.s, t, v: m.v, high: 0 };
    }
    if (up) {
      up.high = Math.max(up.high, m.y - course.surf(m.s));
    }
    if (!m.air && up) {
      if (t - up.t > 0.34) {
        flights.push({ a: up.s, b: m.s, air: t - up.t, high: up.high, v: up.v });
      }
      up = null;
    }
    if (m.down > 0 && !down) {
      falls.push(`${m.s.toFixed(0)} ${m.why || ''}`);
    }
    down = m.down > 0;
  }
  return { ms: Math.round(t * 1000), done: t < 420, falls, flights, top };
}

const LICENCE = readFileSync(fileURLToPath(new URL('ground.js', DIR)), 'utf8').match(/ \* This file is part of[\s\S]*?\n \*\//)[0];
let bad = 0;
for (const id of args.filter((a) => !a.startsWith('--'))) {
  const file = fileURLToPath(new URL(`${id}.run.js`, DIR));
  const save = (flights) => writeFileSync(file, `/*
 * The flights a good rider makes of \`${id}\`: [off, down, how high the arc is
 * over the straight line between, metres]. Made by scripts/downhill-run.js,
 * and made again when the track is changed. Made, not written.
 *
${LICENCE}

export default [
${flights.map((f) => `  [${f.map((v) => v.toFixed(2).replace(/\.?0+$/, '')).join(', ')}],\n`).join('')}];
`);
  if (!existsSync(file)) {
    save([]);
  }
  const { SPEC } = await import(new URL(`${id}.js`, DIR));
  const course = realCourse(SPEC);
  const plain = ride(course, 'assist', [pedal]);
  const lines = ride(course, 'assist', [pedal, inside]);
  const air = ride(course, 'assist', [pedal, jumps]);
  const both = ride(course, 'assist', [pedal, inside, jumps]);
  const slow = ride(course, 'manual', 0.3);
  const mid = ride(course, 'manual', 0.5);
  const quick = ride(course, 'manual', 0.8);
  console.log(`\n${id}: ${course.finishS} m`);
  for (const [name, r] of Object.entries({ plain, lines, air, both, slow, mid, quick })) {
    console.log(`  ${name.padEnd(6)} ${(r.ms / 1000).toFixed(1)} s, ${((course.finishS / r.ms) * 3600).toFixed(0)} km/h, at most ${(r.top * 3.6).toFixed(0)}, ${r.flights.length} flights${r.falls.length ? `, FALLS ${r.falls.join('; ')}` : ''}`);
    if (!r.done || (r.falls.length && r !== quick && r !== both && r !== air)) {
      bad += 1;
    }
  }
  console.log(`  flights ${mid.flights.map((f) => `${f.a.toFixed(0)}: ${(f.b - f.a).toFixed(0)} m ${f.air.toFixed(1)} s ${f.high.toFixed(1)} up`).join(', ')}`);
  /* a long gap is as high as it is, and no more than its size asks */
  const tall = mid.flights.filter((f) => f.high > (course.gaps.some((g) => g.s1 - g.s0 > 15 && f.a < g.s0 + 1 && f.b > g.s1) ? 6 : 5) || f.air > 2.2);
  if (tall.length) {
    bad += 1;
    console.log(`  TOO MUCH AIR at ${tall.map((f) => f.a.toFixed(0)).join(', ')}`);
  }
  /* a gap has room in it: an eighth slower than the pedal alone brings, and
   * it still clears */
  for (const g of course.gaps) {
    const m = new RideModel(course, 'assist');
    const st = { pedal: 1, brake: 0, steer: 0, whip: 0, pop: false, hop: false, flip: 0, keys: true };
    let came = 0;
    for (let t = 0; m.s < g.s0 - 0.5 && t < 420; t += 1 / HZ) {
      m.step(st);
      came = m.v;
    }
    const room = [0.7, 0.75, 0.8, 0.85, 0.875, 0.9, 0.95, 1].find((k) => {
      const q = new RideModel(course, 'assist');
      q.reset(g.s0 - 0.5);
      q.v = came * k;
      while (!q.down && q.s < g.s1 + 8) {
        q.step(st);
      }
      return !q.down;
    });
    console.log(`  gap at ${g.s0}, ${(g.s1 - g.s0).toFixed(1)} m: comes at ${(came * 3.6).toFixed(0)} km/h, clears with ${room ? `${room * 100}% of it` : 'NOT ALL of it'}`);
    if (!room || room > 0.875) {
      bad += 1;
      console.log('  NO ROOM in it');
    }
  }
  const round = (v) => Math.round(v / 100) * 100;
  const won = plain.ms - lines.ms;
  const assist = [round(plain.ms - won * 0.3), round(plain.ms - won * 0.65), round(Math.max(both.ms + 500, Math.min(lines.ms - 200, both.ms * 1.006)))];
  const manual = [round(slow.ms * 1.012), round(quick.ms * 1.012), round(quick.ms * 0.985)];
  console.log(`  ${id}: { assist: [${assist.join(', ')}], manual: [${manual.join(', ')}] },`);
  if (won < 4000 || lines.ms - both.ms < 700 || quick.ms >= slow.ms - 2000) {
    console.log('  NOT ENOUGH between the medals');
  }
  if (write) {
    save(mid.flights.map((f) => [f.a, f.b, (9.81 * f.air * f.air) / 8]));
    console.log(`  wrote ${mid.flights.length} flights`);
  }
}
process.exit(bad ? 1 : 0);
