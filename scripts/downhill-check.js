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
import * as pw from '../src/game/plantworld.js';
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
const { lanesOf } = await import('../src/maps/downhill/runners.js');
const { HighFive } = await import('../src/game/highfive.js');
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

/* The plant path: course.js and ground.js make the floor the plant meets, and
 * filmed.js and riders.js say where the riders it meets are. */
for (const f of ['course.js', 'ground.js', 'filmed.js', 'riders.js']) {
  const src = await readFile(join(root, 'src/maps/downhill', f), 'utf8');
  const bad = src.split('\n').filter((l) => /Math\.(sin|cos|pow|tan|atan|exp|log)\b/.test(l) && !/^\s*(\*|\/\/)/.test(l));
  check(`${f} uses no engine trigonometry`, bad.length === 0, bad.slice(0, 2).join(' | '));
}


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

  /*
   * THE RIDERS, off the runs that were recorded of them (film/ID.js), as the
   * shell asks for them: a pose a step, by the clock.
   */
  /* A HAND OUT TO THE TAPE (src/game/highfive.js): along the outside there are
   * hands to meet on every track, on the side they stand on; down the middle, in
   * the air, on the ground and flat out there are none, and the bike never
   * hears of it */
  {
    const { I } = first || buildCourse(id);
    const F = new HighFive(I.people, c);
    const half = (s) => (c.halfAt ? c.halfAt(s) : legAt(c, s).half);
    const down = (side, v, more = {}) => {
      F.fresh();
      let wrong = 0;
      let most = 0;
      for (let t = 0, s = 0; s < c.finishS; t += 1000 / 60, s += v / 60) {
        const m = Object.freeze({ s, d: side * Math.max(0, half(s) - 0.4), v, air: false, down: 0, ...more });
        const before = F.value;
        F.step(m, c.surf(s), 1000 / 60, t);
        most = Math.max(most, Math.abs(F.value - before));
        if (F.value && Math.sign(F.value) !== side) {
          wrong += 1;
        }
      }
      return { met: F.met, wrong, most };
    };
    const l = down(-1, 8);
    const r = down(1, 8);
    const none = [down(0, 8), down(1, 8, { air: true }), down(1, 8, { down: 1 }), down(1, 20), down(1, 2)].map((q) => q.met);
    check('there are hands to meet along the tape, on their own side, and none from the middle, the air or the ground', l.met + r.met >= 12 && l.wrong + r.wrong === 0 && none.every((n) => n === 0), `${l.met} on one side, ${r.met} on the other, then ${none.join(' ')}`);
    check('and the arm goes out and back without a jump', Math.max(l.most, r.most) < 0.1, Math.max(l.most, r.most).toFixed(3));
  }
  /* THE FAN WHO RUNS ALONG (runners.js) runs where nobody stands and nothing is,
   * never on the trail, on the ground, and there are some on every track */
  {
    const lanes = [];
    const { I, ground, parts } = first || buildCourse(id);
    for (const _ of lanesOf(I.people, c, ground, parts, lanes)) { /* all of it at once */ }
    const half = (s) => (c.halfAt ? c.halfAt(s) : legAt(c, s).half);
    const bad = [];
    for (const l of lanes) {
      const dressed = parts.filter((p) => p.solid && p.name !== 'spectator' && p.name !== 'crowd');
      for (const [x, y, z] of l.pts) {
        if (dressed.some((p) => (p.t === 'box' || (p.a && p.b)) && inside(p, x, y + 1, z))) {
          bad.push(`${l.s.toFixed(0)} in a ${dressed.find((p) => (p.t === 'box' || (p.a && p.b)) && inside(p, x, y + 1, z)).name}`);
        }
        if (Math.abs(ground.floor(x, z) - y) > 0.3) {
          bad.push(`${l.s.toFixed(0)} off the ground`);
        }
        if (c.points.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < half(q.s) ** 2)) {
          bad.push(`${l.s.toFixed(0)} on the trail`);
        }
        if (I.people.some((q, k) => k !== l.who && (q.x - x) ** 2 + (q.z - z) ** 2 < 0.36)) {
          bad.push(`${l.s.toFixed(0)} through somebody`);
        }
      }
    }
    check('there are places for a fan to run along beside a rider, and nothing and nobody in them', lanes.length >= 3 && !bad.length, `${lanes.length} places${bad.length ? `, ${[...new Set(bad)].slice(0, 4).join(', ')}` : ''}`);
  }
  const R = ridersOf(id, (await import(`../src/maps/downhill/film/${id}.js`)).default);
  const poses = pw.makeVehiclePoses();
  check('two bikes to draw them with, and ten runs, two by each of five', R.riders.length === RIDERS && RIDERS === 2 && R.runs.length === 10 && WHO.every((_, w) => R.runs.filter((r) => r.who === w).length === 2), R.runs.map((r) => WHO[r.who][0]).join(', '));
  check('nobody follows themselves down', R.runs.every((r, i) => r.who !== R.runs[(i + 1) % 10].who));

  /* ONE RIDER AT A TIME (the owner, 2026-12-23), by the clock for three of
   * them: who is where, when each drops in and is over the line, and that
   * somebody is always to be seen at one end or between. */
  const ride = [{}, {}];
  const was = ['', ''];
  const drops = [];
  const overs = [];
  let two = 0;
  let empty = 0;
  let showing = '';
  const said = [];
  const threeMs = R.order()[2].from + R.runs[R.order()[2].run].len + 3000;
  for (let t = 0; t <= threeMs; t += 20) {
    R.driven.poses(t, poses);
    let on = 0;
    let any = 0;
    for (let k = 0; k < RIDERS; k += 1) {
      const q = R.ride(poses[k], ride[k]);
      const at = !q.on ? 'away' : (!q.still ? 'run' : (q.s > c.finishS ? 'arena' : 'gate'));
      any += q.on ? 1 : 0;
      if (at === 'run') {
        on += 1;
        if (was[k] !== 'run') {
          drops.push(t);
          said.push(q.who);
        }
        if (q.s >= c.finishS && overs.length < drops.length) {
          overs.push(t);
        }
      }
      if (was[k] && at !== was[k] && !['gate>run', 'run>arena', 'arena>away', 'away>gate'].includes(`${was[k]}>${at}`)) {
        showing = `${was[k]} to ${at} at ${t}`;
      }
      was[k] = at;
    }
    two += on > 1 ? 1 : 0;
    empty += any ? 0 : 1;
  }
  check('never two of them on the track', two === 0, `${two} frames`);
  check('and never nobody to find: one is at the gate, riding, or in the arena', empty === 0, `${empty} frames`);
  check('each goes from the gate to the arena and is next seen at the gate', showing === '' && overs.length === 3, showing);
  check(`the first drops in ${LEAD} seconds into the take`, Math.abs(drops[0] - LEAD * 1000) <= 40, `${drops[0]} ms`);
  check('the take is that rider\'s whole run and a moment after it, and ends before the next one', overs[0] < R.takeMs() && R.takeMs() - overs[0] < 6000 && R.takeMs() < drops[1], `over the line at ${overs[0]} ms, the take ${R.takeMs()} ms, the next in at ${drops[1]} ms`);
  const gapMs = drops[1] - overs[0];
  check('the hill is empty only as long as it takes to fly back up it', gapMs > REST * 1000 && gapMs < REST * 1000 + 9000, `${(gapMs / 1000).toFixed(1)} s`);
  check('the next one down is somebody else', said[0] !== said[1] && said.every((n) => n >= 0 && n < WHO.length), said.map((n) => WHO[n][0]).join(', '));
  /* and so is the next take's, which is as long as that one's run */
  const takes = [];
  for (let n = 0; n < 11; n += 1) {
    R.turn(n);
    R.driven.poses(LEAD * 1000 + 20000, poses);
    const q = R.ride(poses.find((p) => p.on), {});
    takes.push([q.who, q.run, R.takeMs()]);
  }
  R.turn(0);
  const long = takes.map((t) => t[2]);
  check('the next take is another run, ten of them till the first is back', new Set(takes.map((t) => t[1])).size === 10 && takes[10][1] === takes[0][1], takes.map((t) => t[1]).join(' '));
  check('a take is a minute and a half to four, and none is half as long again as another', Math.min(...long) > 90000 && Math.max(...long) < 245000 && Math.max(...long) < Math.min(...long) * 1.12 && Math.max(...long) === R.longestMs, `${(Math.min(...long) / 1000).toFixed(0)} to ${(Math.max(...long) / 1000).toFixed(0)} s`);

  /*
   * HOW THEY RIDE. The owner, 2026-12-24: "whem filming the bike game, the
   * rider leans the wrong way into corners and there is no flow feeling"; and
   * 2026-12-25: "really work at the ai smarts for all 4 sports". Down every
   * run: whoever is in a bend is over to that side of it, nothing about how
   * they are turned ever jumps, they are on the ground when they are on it, and
   * no two of them are alike.
   */
  {
    const q = {};
    const p = {};
    let bends = 0;
    let wrong = 0;
    let jerk = 0;
    let where = '';
    let whips = 0;
    let leapt = 0;
    let out = 0;
    let quick = 0;
    let shove = 0;
    let was = -1;
    let sank = 0;
    let falls = 0;
    /* how long anybody goes at a walk, away from the gate and from a fall */
    let walk = 0;
    let walked = '';
    const fellAt = [];
    const lines = [];
    const paces = [];
    const m = (a, b) => a.reduce((t, v, i) => t + Math.abs(v - b[i]), 0) / a.length;
    for (let run = 0; run < 10; run += 1) {
      const line = [];
      const pace = [];
      let h0 = null;
      let peak = 0;
      let slow = 0;
      let since = 0;
      was = -1;
      p.on = false;
      for (let t = 0; t < R.runs[run].over; t += 20) {
        R.rideAt(run, t, q);
        /* a fall is the physics' own (tumble.js), and not a lean */
        const loose = q.down > 0;
        if (loose && !(p.down > 0)) {
          falls += 1;
          fellAt.push(Math.round(q.s));
        }
        if (p.on && !loose && !(p.down > 0)) {
          const most = Math.max(...['roll', 'pitch', 'yaw'].map((k) => Math.abs(q[k] - p[k]) * 50));
          if (most > jerk) {
            jerk = most;
            where = `at ${q.s.toFixed(0)} of run ${run}`;
          }
          leapt = Math.max(leapt, Math.hypot(q.x - p.x, q.z - p.z) * 50 - Math.max(q.v, p.v));
        }
        quick = Math.max(quick, q.v);
        since = q.down > 0 || q.up > 0 ? 0 : since + 20;
        slow = q.v < 3.5 && since > 5000 ? slow + 20 : 0;
        if (slow > walk) {
          walk = slow;
          walked = `at ${q.s.toFixed(0)} of run ${run}`;
        }
        /* a tenth of a second of it, and not one with a landing in it: what it
         * fell with a downslope turns into going. A pump is a push of up to a metre
         * a second at once, on top of the slope */
        if (t % 100 === 0) {
          shove = Math.max(shove, was >= 0 && !loose ? (q.v - was) * 10 : 0);
          was = loose || q.up > 0 || q.air > 0 ? -1 : q.v;
        }
        out = Math.max(out, Math.abs(q.d) - (spec ? c.halfAt(q.s) : legAt(c, q.s).half));
        if (q.air > 0) {
          peak = Math.max(peak, Math.abs(q.whip));
        } else {
          whips += peak > 0.35 ? 1 : 0;
          peak = 0;
          sank = Math.max(sank, c.surf(q.s) - q.y - (c.riseAt ? Math.abs(c.riseAt(q.s, q.d)) + 0.3 : (legAt(c, q.s).f && legAt(c, q.s).f.kind === 'stairs' ? 0.12 : 0.02)));
        }
        /* the way it goes, a quarter of a second apart */
        const h = [q.vx, q.vz];
        if (h0 && t % 240 === 0) {
          const a = Math.hypot(...h) * Math.hypot(...h0);
          const turn = a > 9 ? (h0[0] * h[1] - h0[1] * h[0]) / a : 0;
          if (Math.abs(turn) > 0.24 && !loose && q.air === 0 && p.air === 0) {
            bends += 1;
            wrong += turn * q.roll < 0 ? 0 : 1;
          }
        }
        if (t % 240 === 0) {
          h0 = q.air === 0 && !loose ? h : null;
        }
        while (line.length < Math.floor(q.s / 2)) {
          line.push(q.d);
          pace.push(q.v);
        }
        Object.assign(p, q);
      }
      lines.push(line);
      paces.push(pace);
    }
    check('and leans into every corner, never out of one', bends > 100 && wrong / bends < 0.03, `${wrong} of ${bends} places in a bend`);
    check('they use the width of the track, and stay on it', Math.max(...lines.flat().map(Math.abs)) > 0.9 && out < 0.35, `${Math.max(...lines.flat().map(Math.abs)).toFixed(1)} off the middle at most, ${out.toFixed(2)} past the edge`);
    check('nobody turns, leans or goes anywhere in a jump', jerk < 15 && leapt < 1.5, `${jerk.toFixed(1)} rad/s ${where}, ${leapt.toFixed(2)} m/s`);
    check('nor is faster than a bike is there', quick > 11 && quick < 24, `${quick.toFixed(1)} m/s`);
    check('and nobody goes at a walk, but from the gate and after a fall', walk < 2500, `${(walk / 1000).toFixed(1)} s ${walked}`);
    check('nor gains more than a hill gives', shove < 14, `${shove.toFixed(1)} m/s each second`);
    check('nor in the ground', sank < 0.05, `${sank.toFixed(2)} m`);
    check('and there are whips in it', whips >= 15, `${whips} in ten runs`);
    check('two of the ten come off, and get up and ride on', falls >= 1 && falls <= 3, `${falls}`);
    check('and not both in one place', fellAt.length < 2 || Math.abs(fellAt[0] - fellAt[1]) > 150, `at ${fellAt.join(' and ')}`);
    /* told apart: by line and by speed, a rider from another and from
     * themselves the time before */
    let near = Infinity;
    let own = Infinity;
    for (let a = 0; a < 10; a += 1) {
      for (let b = a + 1; b < 10; b += 1) {
        const n = Math.min(lines[a].length, lines[b].length);
        const d = m(lines[a].slice(0, n), lines[b].slice(0, n)) + m(paces[a].slice(0, n), paces[b].slice(0, n)) * 0.3;
        if (R.runs[a].who === R.runs[b].who) {
          own = Math.min(own, d);
        } else {
          near = Math.min(near, d);
        }
      }
    }
    /* what they do for the camera: a whole trick or none, and back on it
     * before the ground is there */
    const pic = {};
    let [hands, feet, unready, hurt] = [0, 0, 0, 0];
    R.runs.forEach((r, i) => {
      for (const [t0, t1] of r.air) {
        let most = 0;
        for (let t = t0 + 10; t < t1; t += 40) {
          R.ride({ on: true, run: i, t }, pic);
          most = Math.abs(pic.stunt) > Math.abs(most) ? pic.stunt : most;
          unready += t > t1 - 120 && pic.stunt !== 0 ? 1 : 0;
        }
        R.ride({ on: true, run: i, t: t1 + 30 }, pic);
        unready += pic.stunt !== 0 ? 1 : 0;
        hands += most > 0.9 ? 1 : 0;
        feet += most < -0.9 ? 1 : 0;
        hurt += most !== 0 && r.falls.some((f) => f[0] > t0 && f[0] < t1 + 500) ? 1 : 0;
      }
    });
    check('a few of the jumps are for the camera, and nobody lands with a hand off', feet >= 4 && feet <= 8 && hands <= 5 && unready === 0 && hurt === 0, `${hands} with no hands, ${feet} with a foot out`);
    check('no two riders ride alike, and nobody the same run twice', near > 0.16 && own > 0.07, `${near.toFixed(2)} and ${own.toFixed(2)}`);
  }
  /* AND SOLID: the box the craft meets is where the bike is drawn */
  {
    const B = new Float64Array(9 * R.driven.slots);
    let off = 0;
    let missed = 0;
    for (let t = 9000; t < R.takeMs(); t += 1370) {
      const q = R.ride(R.driven.poses(t, poses) || poses[0], {});
      const n = R.driven.seat(t, q.x + 0.3, q.y + 1, q.z, B);
      missed += n >= 3 ? 0 : 1;
      off = Math.max(off, Math.hypot(B[9] - q.x, B[11] - q.z), Math.abs(B[10] - 0.85 - q.y));
    }
    check('the craft meets a rider where they are drawn, and nobody where nobody is', missed === 0 && off < 0.01 && R.driven.seat(60000, 1e4, 0, 1e4, B) === 0, `${off.toFixed(3)} m`);
  }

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
    film.setTake(R.takeMs());
    const cam = { p: 0, q: 0, r: 0 };
    let u = null;
    for (let t = 0; t <= R.takeMs() + 200 && !film.done; t += 20) {
      R.driven.poses(t, poses);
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
  check('followed all the way down it scores, and never as two', one.done && one.score > 2000 && one.tandemS === 0, `${one.score} points in ${(R.takeMs() / 1000).toFixed(1)} s`);
  check('with a money shot over the features, where a game of two asks for two', one.money >= 5 && pair.money === 0, `${one.money} and ${pair.money}`);
  check('and the grade is a take as long as this one\'s', gradeOf(one.score, R.takeMs()) !== 'D' && gradeOf(one.score * (60000 / R.takeMs()), 60000) === gradeOf(one.score, R.takeMs()), `${gradeOf(one.score, R.takeMs())}`);

  /* the place */
  const a = first || buildCourse(id);
  const b = spec ? raise() : buildCourse(id);
  if (spec) {
    /* NOBODY IN THE LENS that follows the bike, which on a trail three metres
     * wide goes by where people stood: at Plan du Loup 24 of them came nearer
     * to it than two metres. They stand back where there is ground to */
    const q = {};
    const close = a.I.people.filter((p) => a.ground.find(p.x, p.z, q) && Math.abs(q.d) < 3.1).length;
    check('and the people beside it stand back out of the picture', close < a.I.people.length * 0.1, `${close} of ${a.I.people.length} within three metres of its middle`);
  }
  {
    /* a cut runs out into the air where the hill falls away from under it:
     * what was parked at its middle stood on nothing */
    const parked = a.parts.filter((p) => p.t === 'box' && p.solid && /^(truck|lorry bed|tent table)$/.test(p.name || ''));
    const hangs = parked.filter((p) => [[p.lo[0], p.lo[2]], [p.hi[0], p.lo[2]], [p.lo[0], p.hi[2]], [p.hi[0], p.hi[2]]].some(([x, z]) => p.lo[1] - a.ground.floor(x, z) > 1.1));
    check('and nothing is parked in the air', hangs.length === 0, `${parked.length} parked, ${hangs.map((p) => p.name).join(', ') || 'all on the ground'}`);
  }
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
