/*
 * downhill-check.js: the two downhill courses, their places and their
 * riders, in Node. `npm run check:downhill`.
 *
 * Both courses walk out, the module takes each riders' road with no
 * problem and its length is the one the riders are posed by, one rider at a
 * time comes down it off the module's own clock, dropping in when the take
 * says and over the line before it ends, a quad that follows them is paid
 * for one rider and not for two, the riders' line is in the air at the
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

import { register } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadSim, SIM_OK } from '../tests/lib/simmod.js';
import * as pw from '../src/game/plantworld.js';
import { uploadTraffic } from '../src/maps/built/traffic.js';
import { courseOf, pointAt, legAt, takeCourse } from '../src/maps/downhill/course.js';
import { takeGround } from '../src/maps/downhill/ground.js';
import { realCourse } from '../src/maps/downhill/real/course.js';
import { paintRange } from '../src/maps/downhill/real/peaks.js';
import { sightOf } from '../src/maps/downhill/sight.js';
import { Tumble } from '../src/maps/downhill/tumble.js';
import { LEAD, REST, RIDERS, WHO, ridersOf } from '../src/maps/downhill/riders.js';
import { Film, gradeOf } from '../src/game/film.js';
import { HILL_IDS } from '../src/maps/registry.js';
import { TRACKS } from '../src/maps/tracks.js';

/* A real hill's builder shares files with what paints it, and those ask for
 * three.js, which is the page's and not Node's. Nothing here paints: it is
 * given names that make nothing. */
const { readdirSync, readFileSync } = await import('node:fs');
const MAPS = new URL('../src/maps/', import.meta.url);
const names = new Set();
for (const dir of ['downhill/', 'downhill/real/', 'gtring/', 'built/', 'northpole/', '../render/']) {
  for (const f of readdirSync(new URL(dir, MAPS)).filter((n) => /\.js$/.test(n) && !/\.data\.js$/.test(n))) {
    for (const [, n] of readFileSync(new URL(dir + f, MAPS), 'utf8').matchAll(/\bTHREE\.(\w+)/g)) {
      names.add(n);
    }
    for (const [, list] of readFileSync(new URL(dir + f, MAPS), 'utf8').matchAll(/import \{([^}]+)\} from 'three\//g)) {
      list.split(',').forEach((n) => names.add(n.trim().split(' ')[0]));
    }
  }
}
const NOTHING = `const N = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : (k === Symbol.iterator ? function* () {} : (k === 'prototype' ? t.prototype : N))), set: () => true, apply: () => N, construct: () => N });
export { ${[...names].map((k) => `N as ${k}`).join(', ')} };`;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(name, context, next) {
  return /^three(\\/|$)/.test(name) ? { url: ${JSON.stringify(`data:text/javascript,${encodeURIComponent(NOTHING)}`)}, shortCircuit: true } : next(name, context);
}`)}`);
const { buildCourse } = await import('../src/maps/downhill/build.js');
const { buildReal } = await import('../src/maps/downhill/real/build.js');
const { LOOK } = await import('../src/maps/downhill/real/paint.js');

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

/* --only=dhkaiser is one of them */
const ONE = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
for (const id of ONE ? [ONE] : HILL_IDS) {
  console.log(id);
  const spec = id === 'dhsteps' || id === 'dhridge' ? null : (await import(`../src/maps/downhill/real/${id}.js`)).SPEC;
  const raise = () => buildReal(courseOf(id), { ...LOOK, ...(spec.look || {}) });
  let first = null;
  if (spec) {
    takeCourse(realCourse(spec));
    first = raise();
    takeGround(id, first.ground);
  }
  const c = courseOf(id);
  /* a minute and a half to three and a half at a rider's 12 to 14 m/s, the
   * owner's word of 2026-12-23; scripts/ride-check.js holds the time itself */
  check('the course walks out', c.length > 1150 && c.length < 2900 && c.finishS < c.length, `${c.length.toFixed(0)} m`);
  check('it falls all the way', c.surf(0) - c.surf(c.length - 0.1) > 40, `${(c.surf(0) - c.surf(c.length - 0.1)).toFixed(1)} m`);
  const gaps = spec ? c.gaps.map((g) => ({ a: g.s0, b: g.s1 })) : c.flights.filter((f) => f.kind === 'gap');
  /* a measured hill has what the real one has, which may be jumps alone */
  check('it has gaps, and the riders are in the air over each', c.flights.length >= 2 && gaps.length >= (spec ? 0 : 2) && gaps.every((f) => c.rideH((f.a + f.b) / 2) > c.surf((f.a + f.b) / 2) + (spec ? 0.5 : 1)), `${gaps.length}`);

  /* the module drives the riders */
  const R = ridersOf(id);
  const sim = await loadSim(W);
  sim.e.sim_set_airframe(0);
  check('the plant starts', sim.init(CONFIG) === SIM_OK);
  sim.reset();
  pw.setWorldFrame(sim, 0, 0, 0, 0, 0);
  const up = uploadTraffic(sim, R.traffic);
  check('the riders\' road raises no problem', up.problems.length === 0 && up.roads === 1, up.problems.map((p) => p.message || p).join('; '));
  check('two are driven, and only ever one of them is on the hill', up.vehicles === RIDERS && R.riders.length === RIDERS && RIDERS === 2, `${up.vehicles}`);
  const modLen = pw.roadInfo(sim, 0).length;
  check('the module\'s road is the length the riders are posed by', Math.abs(modLen - R.loop) < 0.01, `${modLen.toFixed(3)} and ${R.loop.toFixed(3)}`);

  /* ONE RIDER AT A TIME (the owner, 2026-12-23), off the module's own clock
   * for a lap and a half of it: who is where, when each drops in and is over
   * the line, and that somebody is always to be seen at one end or between. */
  const poses = pw.makeVehiclePoses();
  const ride = [{}, {}];
  const was = ['', ''];
  const drops = [];
  const overs = [];
  let two = 0;
  let empty = 0;
  let maxOff = 0;
  let showing = '';
  const said = [];
  for (let t = 0; t <= R.lapMs * 1.6; t += 20) {
    pw.setVehicleClock(sim, t);
    pw.readVehicles(sim, poses);
    let on = 0;
    let any = 0;
    for (let k = 0; k < RIDERS; k += 1) {
      const q = R.rideOf(k, poses[k], ride[k]);
      const at = !q.on ? 'under' : (!q.still ? 'run' : (q.s > 0 ? 'arena' : 'gate'));
      any += q.on ? 1 : 0;
      if (at === 'run') {
        on += 1;
        if (q.s > 8) {
          const p = pointAt(c, q.s, {});
          maxOff = Math.max(maxOff, Math.hypot(p.x - poses[k].x, p.z - poses[k].z) - legAt(c, q.s).half);
        }
        if (was[k] !== 'run') {
          drops.push(t);
          said.push(R.who(k, q.lap));
        }
        if (q.s >= c.finishS && overs.length < drops.length) {
          overs.push(t);
        }
      }
      if (was[k] && at !== was[k] && !['gate>run', 'run>arena', 'arena>under', 'under>gate'].includes(`${was[k]}>${at}`)) {
        showing = `${was[k]} to ${at} at ${t}`;
      }
      was[k] = at;
    }
    two += on > 1 ? 1 : 0;
    empty += any ? 0 : 1;
  }
  check('never two of them on the track', two === 0, `${two} frames`);
  check('and never nobody to find: one is at the gate, riding, or in the arena', empty === 0, `${empty} frames`);
  check('each goes from the gate to the arena and is next seen at the gate', showing === '' && overs.length >= 2, showing);
  check(`the first drops in ${LEAD} seconds into the take`, Math.abs(drops[0] - LEAD * 1000) <= 40, `${drops[0]} ms`);
  check('the take is that rider\'s whole run and a moment after it, and ends before the next one', overs[0] < R.takeMs && R.takeMs - overs[0] < 6000 && R.takeMs < drops[1], `over the line at ${overs[0]} ms, the take ${R.takeMs} ms, the next in at ${drops[1]} ms`);
  const gapMs = drops[1] - overs[0];
  check('the hill is empty only as long as it takes to fly back up it', gapMs > REST * 1000 && gapMs < REST * 1000 + 6000, `${(gapMs / 1000).toFixed(1)} s`);
  check('the next one down is somebody else', said[0] !== said[1] && said.every((n) => n >= 0 && n < WHO.length), said.map((n) => WHO[n][0]).join(', '));
  /*
   * WHICH WAY THEY LEAN. The owner, 2026-12-24: "whem filming the bike game,
   * the rider leans the wrong way into corners and there is no flow feeling".
   * Down the whole of a run: wherever the way the bike goes bends, it is over
   * to that side, and it takes the corners by the line a rider would and not
   * down the middle; and nothing about how it is turned ever jumps.
   */
  {
    const q = {};
    const p = {};
    let bends = 0;
    let wrong = 0;
    let across = 0;
    let jerk = 0;
    let where = '';
    let whips = 0;
    let flown = 0;
    const lapM = R.traffic.roads[0].points.reduce((a, b, i, P) => {
      const n = P[(i + 1) % P.length];
      return a + Math.hypot(b.x - n.x, b.y - n.y, b.z - n.z);
    }, 0);
    const G = {};
    for (const lap of [1, 2, 3]) {
      let d0 = null;
      for (let u = 0; u < lapM; u += 0.15) {
        R.rideAt(0, lap * lapM + u, 9, 0, q);
        if (!q.on || q.still || q.s < 12 || q.s > c.finishS) {
          d0 = null;
          continue;
        }
        if (d0 !== null) {
          /* at nine metres a second, how fast each turns, rad/s */
          const most = Math.max(...['roll', 'pitch', 'yaw'].map((k) => Math.abs(q[k] - p[k]) * 60));
          if (most > jerk) {
            jerk = most;
            where = `at ${q.s.toFixed(0)} of lap ${lap}`;
          }
        }
        if (q.air > 0) {
          flown = p.air > 0 ? flown : flown + 1;
          whips += p.air < 0.4 && q.air >= 0.4 && Math.abs(q.whip) > 0.35 ? 1 : 0;
        } else if (lap === 1) {
          /* the way it goes, from where it was to where it will be */
          const w = 2.2;
          const [a, b, z] = [-w, 0, w].map((e) => {
            R.rideAt(0, lap * lapM + u + e + 0.6, 9, 0, G);
            return [G.x, G.z, G.air];
          });
          const turn = ((b[0] - a[0]) * (z[1] - b[1]) - (b[1] - a[1]) * (z[0] - b[0])) / (w * w * w);
          if (Math.abs(turn) > 0.06 && !(a[2] > 0) && !(z[2] > 0)) {
            bends += 1;
            /* right is positive in `turn` and left in a rider's roll */
            wrong += turn * q.roll < 0 ? 0 : 1;
          }
        }
        across = Math.max(across, Math.abs(q.d));
        Object.assign(p, q);
        d0 = q.d;
      }
    }
    check('and leans into every corner, never out of one', bends > 60 && wrong / bends < 0.02, `${wrong} of ${bends} places in a bend`);
    check('they use the width of the track, and turn, pitch and lean without a jump', across > 0.45 && jerk < 14, `${across.toFixed(1)} off the middle at most, ${jerk.toFixed(1)} rad/s ${where}`);
    check('and there are whips in it', whips >= 3, `${whips} in ${flown} jumps`);
  }
  check('the rider stays on the course', maxOff < 0.5, `${maxOff.toFixed(2)} m outside at worst`);

  /* FILMED FROM BEHIND the whole way: one in the picture is all there ever
   * is, so a money shot is one rider held over a feature. */
  const filmOf = (alone) => {
    const film = new Film();
    film.setCars(R.riders.map((r, k) => ({ slot: r.slot, group: k, height: 1.7, label: 'Rider' })));
    film.setGroups(R.riders.map(() => ({ name: 'Rider', size: 1 })));
    film.setZones(c.zones.map((z) => {
      const q = pointAt(c, (z.s0 + z.s1) / 2, {});
      return { name: z.name, x: q.x, z: q.z, r: Math.max(6, (z.s1 - z.s0) / 2 + 2) };
    }));
    film.setLens(Math.tan(0.6), 16 / 9);
    film.setAlone(alone);
    film.setTake(R.takeMs);
    const cam = { p: 0, q: 0, r: 0 };
    let u = null;
    for (let t = 0; t <= R.takeMs + 200 && !film.done; t += 20) {
      pw.setVehicleClock(sim, t);
      pw.readVehicles(sim, poses);
      const seen = R.posed(poses);
      const p = seen[0];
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
      film.step(t, cam, seen, false);
    }
    return { score: Math.round(film.score), tandemS: film.tandemMs / 1000, money: film.money, done: film.done, sum: film.summary, flownS: film.flownMs / 1000 };
  };
  const one = filmOf(true);
  const pair = filmOf(false);
  check('followed all the way down it scores, and never as two', one.done && one.score > 2000 && one.tandemS === 0, `${one.score} points in ${(R.takeMs / 1000).toFixed(1)} s`);
  check('with a money shot over the features, where a game of two asks for two', one.money >= 5 && pair.money === 0, `${one.money} and ${pair.money}`);
  check('and the grade is a take as long as this one\'s', gradeOf(one.score, R.takeMs) !== 'D' && gradeOf(one.score * (60000 / R.takeMs), 60000) === gradeOf(one.score, R.takeMs), `${gradeOf(one.score, R.takeMs)}`);

  /* the place */
  const a = first || buildCourse(id);
  const b = spec ? raise() : buildCourse(id);
  check('the place is built the same twice', JSON.stringify(a.parts) === JSON.stringify(b.parts), `${a.parts.length} parts`);
  /* a measured hill is as wide as it is just there, and a rider's shoulders
   * are a hand wider than the wheels; the made up ones are as wide as their
   * leg. Thin things are looked for at their own size and a hand more. */
  const HAND = spec ? 0.12 : 0;
  const solids = a.parts.filter((p) => p.solid && !(spec && /^(start deck|stage)$/.test(p.name)));
  const cells = new Map();
  for (const p of solids) {
    const q = p.t === 'box'
      ? { ...p, lo: p.lo.map((v) => v - HAND), hi: p.hi.map((v) => v + HAND) } : { ...p, r: p.r + HAND };
    const lo = p.t === 'box' ? q.lo : [0, 1, 2].map((k) => Math.min(p.a[k], p.b[k]) - q.r);
    const hi = p.t === 'box' ? q.hi : [0, 1, 2].map((k) => Math.max(p.a[k], p.b[k]) + q.r);
    for (let i = Math.floor(lo[0] / 2); i <= Math.floor(hi[0] / 2); i += 1) {
      for (let j = Math.floor(lo[2] / 2); j <= Math.floor(hi[2] / 2); j += 1) {
        const k = `${i},${j}`;
        cells.set(k, cells.get(k) || []);
        cells.get(k).push(q);
      }
    }
  }
  let hit = '';
  const [STEP_D, STEP_H, TOP_H] = spec ? [0.25, 0.2, 1.95] : [0.5, 0.5, 2.4];
  for (let s = 0.501; s < c.length - 0.5 && !hit; s += 0.5) {
    const half = spec ? c.halfAt(s) : legAt(c, s).half;
    const P = pointAt(c, s, {});
    const y0 = Math.max(c.rideH(s), c.surf(s));
    for (let d = -half + 0.3; d <= half - 0.3 && !hit; d += STEP_D) {
      const x = P.x + P.hz * d;
      const z = P.z - P.hx * d;
      const near = cells.get(`${Math.floor(x / 2)},${Math.floor(z / 2)}`) || [];
      for (let h = 0.3; h <= TOP_H && !hit; h += STEP_H) {
        const p = near.find((o) => inside(o, x, y0 + h, z));
        hit = p ? `${p.name || p.t} at ${s.toFixed(1)} m, ${d.toFixed(1)} off the line` : '';
      }
    }
  }
  check('nothing solid stands where the riders ride', hit === '', hit);
  if (a.I.range) {
    /* the picture at the end of the valley: a skyline that is one, whole from
     * foot to top, and as light as it is dark or there is no shape in it */
    const [W, H] = [512, 128];
    const { data, top } = paintRange(a.I.range, W, H);
    let holes = 0;
    const seen = [];
    for (let i = 0; i < W; i += 1) {
      for (let q = 0; q < top[i] * H; q += 1) {
        const k = (q * W + i) * 4;
        holes += data[k + 3] === 255 ? 0 : 1;
        seen.push(data[k] + data[k + 1] + data[k + 2]);
      }
    }
    const high = Math.max(...top);
    const mean = seen.reduce((v, k) => v + k, 0) / seen.length;
    const lit = seen.filter((v) => v > mean + 25).length / seen.length;
    const dark = seen.filter((v) => v < mean - 25).length / seen.length;
    check('the high range is painted whole, under the top of its sheet, in light and in shade', holes === 0 && high > 0.8 && high < 0.995 && lit > 0.15 && dark > 0.15, `top ${high.toFixed(2)}, ${(lit * 100).toFixed(0)} in 100 light and ${(dark * 100).toFixed(0)} dark, ${holes} holes`);
  }
  if (spec) {
    /* its boards are turned to a trail that runs any way it likes, so what is
     * behind one is a row of small boxes: they were looked at instead */
    continue;
  }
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

/*
 * WHAT STANDS THERE IS WHAT IT IS, and not the box round it: a rail down a
 * hillside was a block as big as a car to the lens and to a rider who came
 * off. (2026-12-24: the camera jumped to the rider's back in the hairpins.)
 */
{
  const rail = { solid: true, name: 'fence cap', t: 'cap', a: [0, 0.6, 0], b: [3, 2.8, 3], r: 0.042 };
  const trunk = { solid: true, name: 'tree', t: 'cap', a: [10, 0, 0], b: [10, 6, 0], r: 0.3 };
  const crown = { solid: true, name: 'tree cap', t: 'cap', a: [30, 9, 0], b: [30, 12, 0], r: 5 };
  const wall = { solid: true, name: 'house', t: 'box', lo: [20, 0, -4], hi: [21, 5, 4] };
  const sees = sightOf([rail, trunk, crown, wall], { floor: () => 0 });
  check('a lens sees past a rail, and through the corner of the box round one', sees([-1, 1.5, 1], [4, 1.5, 2]) && sees([0.2, 1.5, 2.8], [1, 2.5, 2.5]));
  check('and not through a trunk, a wall or a crown, and past the side of each', !sees([8, 1.5, 0], [12, 1.5, 0]) && sees([8, 1.5, 0.5], [12, 1.5, 0.5]) && !sees([18, 1.5, 0], [23, 1.5, 0]) && !sees([24, 10, 0], [36, 10, 0]) && sees([26, 5, 4.5], [26, 5.5, 5.5]));
  /* a crown is drawn half as wide again as it is solid, and a lens that is
   * put somewhere for a shot is not put in its leaves (2026-12-24: one was) */
  const leafy = sightOf([{ solid: true, kind: 'canopy', name: 'tree', t: 'cap', a: [0, 6, 0], b: [0, 8, 0], r: 2 }], { floor: () => 0 });
  check('a shot is not taken from in among the leaves, and a chase is not stopped by them', !leafy([2.6, 7, -4], [2.6, 7, 6], true) && leafy([2.6, 7, -4], [2.6, 7, 6]) && leafy([3.4, 7, -4], [3.4, 7, 6], true));
  const near = sees.around(1.5, 1.5, 4);
  const T = new Tumble();
  T.boxes = near;
  T.floor = () => -50;
  const at = (x, y, z) => {
    T.p[0] = x; T.p[1] = y; T.p[2] = z;
    T.q[0] = x; T.q[1] = y; T.q[2] = z;
    return T.lands(0, 0);
  };
  check('and a rider who comes off meets the rail and not its box', near.length === 1 && at(1.5, 1.74, 1.55) && !at(0.4, 2.4, 2.6) && !at(2.6, 0.9, 0.4));
}

/* the menu knows both maps */
const ui = await readFile(join(root, 'src/ui/ui.js'), 'utf8');
const gate = await readFile(join(root, 'src/ui/gatepages.js'), 'utf8');
check('the hills have one Mini games card between them', gate.includes("id: 'mg-dhsteps'") && !gate.includes("id: 'mg-dhridge'"));
const ground = Object.values(TRACKS).flat();
for (const id of HILL_IDS) {
  check(`${id} is a bike track of the menus, on its own map`, !ground.some((t) => t.map === id) || TRACKS.bike.some((t) => t.id === id && t.map === id));
}
check('and every bike track is one of the hills', TRACKS.bike.every((t) => HILL_IDS.includes(t.map)));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
