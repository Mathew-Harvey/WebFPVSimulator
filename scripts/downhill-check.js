/*
 * downhill-check.js: the two downhill courses, their places and their
 * riders, in Node. `npm run check:downhill`.
 *
 * Both courses walk out, the module takes each riders' road with no
 * problem and its length is the one the riders are posed by, every rider
 * is driven and gets to the finish, the riders' line is in the air at the
 * gaps, the course's arithmetic (which reaches the plant through the
 * floor) uses no Math.sin, cos or pow, nothing solid stands where the
 * riders ride, the place is built the same twice, and the menu knows both
 * maps. The judge is Drift Matsuri's (scripts/drift-check.js).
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

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadSim, SIM_OK } from '../tests/lib/simmod.js';
import * as pw from '../src/game/plantworld.js';
import { uploadTraffic } from '../src/maps/built/traffic.js';
import { courseOf, pointAt, legAt } from '../src/maps/downhill/course.js';
import { PACKS, ridersOf } from '../src/maps/downhill/riders.js';
import { Film } from '../src/game/film.js';
import { buildCourse } from '../src/maps/downhill/build.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`  pass  ${name}${detail ? `: ${detail}` : ''}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? `: ${detail}` : ''}`);
  }
}

/* The plant path: course.js and ground.js make the floor the plant meets
 * and the road the module drives (riders.js takes its points from the
 * course; its own angles only lean and pitch the drawn bikes). */
for (const f of ['course.js', 'ground.js']) {
  const src = await readFile(join(root, 'src/maps/downhill', f), 'utf8');
  const bad = src.split('\n').filter((l) => /Math\.(sin|cos|pow|tan|atan|exp|log)\b/.test(l) && !/^\s*(\*|\/\/)/.test(l));
  check(`${f} uses no engine trigonometry`, bad.length === 0, bad.slice(0, 2).join(' | '));
}

const W = await readFile(join(root, 'dist/sim.wasm'));
const CONFIG = await readFile(join(root, 'tests/fixtures/config-baseline.diff'), 'utf8');

/* Whether a point is inside a solid part. */
function inside(p, x, y, z) {
  if (p.t === 'box') {
    return x > p.lo[0] && x < p.hi[0] && y > p.lo[1] && y < p.hi[1] && z > p.lo[2] && z < p.hi[2];
  }
  const ax = p.b[0] - p.a[0];
  const ay = p.b[1] - p.a[1];
  const az = p.b[2] - p.a[2];
  const L2 = ax * ax + ay * ay + az * az;
  let t = L2 > 0 ? ((x - p.a[0]) * ax + (y - p.a[1]) * ay + (z - p.a[2]) * az) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  const dx = x - p.a[0] - ax * t;
  const dy = y - p.a[1] - ay * t;
  const dz = z - p.a[2] - az * t;
  return dx * dx + dy * dy + dz * dz < p.r * p.r;
}

for (const id of ['dhsteps', 'dhridge']) {
  console.log(id);
  const c = courseOf(id);
  check('the course walks out', c.length > 600 && c.length < 800 && c.finishS < c.length, `${c.length.toFixed(0)} m`);
  check('it falls all the way', c.surf(0) - c.surf(c.length - 0.1) > 40, `${(c.surf(0) - c.surf(c.length - 0.1)).toFixed(1)} m`);
  const gaps = c.flights.filter((f) => f.kind === 'gap');
  check('it has gaps, and the riders are in the air over each', gaps.length >= 2 && gaps.every((f) => c.rideH((f.a + f.b) / 2) > c.surf((f.a + f.b) / 2) + 1), `${gaps.length}`);

  /* the module drives the riders */
  const R = ridersOf(id);
  const sim = await loadSim(W);
  sim.e.sim_set_airframe(0);
  check('the plant starts', sim.init(CONFIG) === SIM_OK);
  sim.reset();
  pw.setWorldFrame(sim, 0, 0, 0, 0, 0);
  const up = uploadTraffic(sim, R.traffic);
  check('the riders\' road raises no problem', up.problems.length === 0 && up.roads === 1, up.problems.map((p) => p.message || p).join('; '));
  check('every rider is driven', up.vehicles === R.riders.length && R.riders.length === 5, `${up.vehicles}`);
  const modLen = pw.roadInfo(sim, 0).length;
  check('the module\'s road is the length the riders are posed by', Math.abs(modLen - R.loop) < 0.01, `${modLen.toFixed(3)} and ${R.loop.toFixed(3)}`);
  const poses = pw.makeVehiclePoses();
  const ride = {};
  let finished = false;
  let maxOff = 0;
  let prev = -1;
  let wrapped = false;
  for (let t = 0; t <= 240000; t += 250) {
    pw.setVehicleClock(sim, t);
    pw.readVehicles(sim, poses);
    R.rideOf(0, poses[0], ride);
    if (ride.on) {
      const q = pointAt(c, ride.s, {});
      maxOff = Math.max(maxOff, Math.hypot(q.x - poses[0].x, q.z - poses[0].z) - legAt(c, ride.s).half);
      if (prev >= 0 && ride.s < prev - 50) {
        wrapped = true;
      }
      if (wrapped && ride.s > c.finishS) {
        finished = true;
      }
      prev = ride.s;
    }
  }
  check('rider one gets down to the finish', finished);
  check('the rider stays on the course', maxOff < 0.5, `${maxOff.toFixed(2)} m outside at worst`);

  /* THE PAIRS: near enough to film as one and never one in the other, the
   * whole way down; and a quad that sits behind one for a minute gets both in
   * the picture, and the money shots that need two. */
  const near = PACKS.filter((p) => p.length > 1).map(([i, j]) => {
    let lo = Infinity;
    let hi = 0;
    for (let t = 0; t <= 240000; t += 100) {
      pw.setVehicleClock(sim, t);
      pw.readVehicles(sim, poses);
      const s0 = R.rideOf(i, poses[i], {}).s;
      const s1 = R.rideOf(j, poses[j], {}).s;
      if (s0 > 5 && s1 > 5 && s0 < c.finishS && s1 < c.finishS) {
        const d = Math.hypot(poses[i].x - poses[j].x, poses[i].y - poses[j].y, poses[i].z - poses[j].z);
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
    }
    return [lo, hi];
  });
  check('two ride together all the way down', near.length === 2 && near.every(([lo, hi]) => lo > 3 && hi < 20), near.map(([lo, hi]) => `${lo.toFixed(1)} to ${hi.toFixed(1)} m`).join(', '));
  const filmOf = (slot) => {
    const film = new Film();
    film.setCars(R.riders.map((r) => ({ slot: r.slot, group: r.pack, height: 1.7, label: r.name })));
    film.setGroups(PACKS.map((p) => ({ name: 'Riders', size: p.length })));
    film.setZones(c.zones.map((z) => {
      const q = pointAt(c, (z.s0 + z.s1) / 2, {});
      return { name: z.name, x: q.x, z: q.z, r: Math.max(6, (z.s1 - z.s0) / 2 + 2) };
    }));
    film.setLens(Math.tan(0.6), 16 / 9);
    /* from the moment they leave the gate */
    let t0 = 0;
    for (let t = 100; t <= 240000 && !t0; t += 100) {
      pw.setVehicleClock(sim, t);
      pw.readVehicles(sim, poses);
      const s = R.rideOf(slot, poses[slot], {}).s;
      t0 = s > 5 && s < 12 ? t : 0;
    }
    const cam = { p: 0, q: 0, r: 0 };
    let u = null;
    for (let t = t0; t <= t0 + 45000; t += 20) {
      pw.setVehicleClock(sim, t);
      pw.readVehicles(sim, poses);
      const p = poses[slot];
      u = u ? { x: u.x + (p.hx - u.x) * 0.06, z: u.z + (p.hz - u.z) * 0.06 } : { x: p.hx, z: p.hz };
      const m = Math.hypot(u.x, u.z);
      cam.x = p.x - (u.x / m) * 5;
      cam.z = p.z - (u.z / m) * 5;
      cam.y = p.y + 2.2;
      cam.fx = u.x / m;
      cam.fy = 0;
      cam.fz = u.z / m;
      cam.rx = -cam.fz;
      cam.ry = 0;
      cam.rz = cam.fx;
      cam.ux = 0;
      cam.uy = 1;
      cam.uz = 0;
      film.step(t, cam, poses, false);
    }
    return { score: Math.round(film.score), tandemS: film.tandemMs / 1000, money: film.money };
  };
  const two = filmOf(PACKS[0][1]);
  const one = filmOf(PACKS[2][0]);
  check('and filmed from behind they are a pair in the picture', two.tandemS > 20 && one.tandemS === 0 && two.score > one.score * 1.25, `${two.tandemS} s of 45, ${two.score} to ${one.score} for one alone`);
  check('with money shots over the features', two.money >= 3 && one.money === 0, `${two.money}`);

  /* the place */
  const a = buildCourse(id);
  const b = buildCourse(id);
  check('the place is built the same twice', JSON.stringify(a.parts) === JSON.stringify(b.parts), `${a.parts.length} parts`);
  const solids = a.parts.filter((p) => p.solid);
  let hit = '';
  for (let s = 0.5; s < c.length - 0.5 && !hit; s += 0.5) {
    const leg = legAt(c, s);
    const P = pointAt(c, s, {});
    const y0 = Math.max(c.rideH(s), c.surf(s));
    for (let d = -leg.half + 0.3; d <= leg.half - 0.3 && !hit; d += 0.5) {
      const x = P.x + P.hz * d;
      const z = P.z - P.hx * d;
      for (let h = 0.3; h <= 2.4 && !hit; h += 0.5) {
        for (const p of solids) {
          if (inside(p, x, y0 + h, z)) {
            hit = `${p.name || p.t} at ${s.toFixed(1)} m`;
            break;
          }
        }
      }
    }
  }
  check('nothing solid stands where the riders ride', hit === '', hit);
  /* a sign hangs on something: one a few metres off what carries it is read
   * backwards from the other side */
  const boxes = a.parts.filter((p) => p.t === 'box');
  const loose = a.I.prints.filter((q) => q.face && !q.flat && ![-0.3, 0.3].every((f) => {
    const x = q.c[0] + q.face[1] * q.w * f - q.face[0] * 0.02;
    const z = q.c[1] - q.face[0] * q.w * f - q.face[1] * 0.02;
    return boxes.some((p) => p.lo[0] <= x && p.hi[0] >= x && p.lo[1] <= q.y && p.hi[1] >= q.y && p.lo[2] <= z && p.hi[2] >= z);
  }));
  check('every sign has something behind it', a.I.prints.length > 20 && loose.length === 0, `${loose.length} of ${a.I.prints.length} ${loose.slice(0, 3).map((q) => `${q.print} at ${q.c.map((v) => v.toFixed(1))}`).join(' | ')}`);
}

/* the menu knows both maps */
const ui = await readFile(join(root, 'src/ui/ui.js'), 'utf8');
const gate = await readFile(join(root, 'src/ui/gatepages.js'), 'utf8');
for (const id of ['dhsteps', 'dhridge']) {
  check(`${id} has a Mini games card and its action`, gate.includes(`id: 'mg-${id}'`) && ui.includes(`'gate-${id}'`));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
