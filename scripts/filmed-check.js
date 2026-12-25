/*
 * filmed-check.js: that the drift cars a quad films are cars. They are put
 * where they are by the clock and not driven, so nothing but this says that
 * one is never inside another, that a pair is a pair and not two cars, and
 * that the smoke they leave gets to the card that draws it: both were wrong
 * until the owner flew it (2026-12-24), and no check could see either.
 *
 *   node scripts/filmed-check.js           npm run check:filmed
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
import { readdirSync, readFileSync } from 'node:fs';

/* three.js comes off the page's own import map and nothing is drawn here, so
 * a stand in answers to its names. A buffer is the one thing in it that is
 * real: it keeps the ranges it was told to send. */
const names = new Set();
for (const dir of ['src/car/', 'src/game/drift/', 'src/render/', 'src/maps/built/', 'src/maps/gtring/']) {
  const at = new URL(`../${dir}`, import.meta.url);
  for (const f of readdirSync(at).filter((n) => n.endsWith('.js'))) {
    for (const [, n] of readFileSync(new URL(f, at), 'utf8').matchAll(/\bTHREE\.(\w+)/g)) {
      names.add(n);
    }
  }
}
const REAL = ['BufferAttribute', 'InstancedBufferAttribute', 'Mesh'];
const STAND = `const N = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : (k === Symbol.iterator ? function* () {} : (k === 'prototype' ? t.prototype : N))), set: () => true, apply: () => N, construct: () => N });
export class BufferAttribute { constructor(array, n) { this.array = array; this.itemSize = n; this.version = 0; this.updateRanges = []; } setUsage() {} clearUpdateRanges() { this.updateRanges = []; } addUpdateRange(start, count) { this.updateRanges.push({ start, count }); } set needsUpdate(v) { this.version += 1; } }
export class InstancedBufferAttribute extends BufferAttribute {}
export class Mesh { constructor() { this.visible = true; this.geometry = { setDrawRange: (a, n) => { this.most = n; } }; } }
export { ${[...names].filter((k) => !REAL.includes(k)).map((k) => `N as ${k}`).join(', ')} };`;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(name, context, next) {
  return name === 'three' ? { url: ${JSON.stringify(`data:text/javascript,${encodeURIComponent(STAND)}`)}, shortCircuit: true } : next(name, context);
}`)}`);
const { filmedOf } = await import('../src/maps/gtring/filmed.js');
const { PAIR_CAR } = await import('../src/maps/gtring/pairs.js');
const { circuit, nearest, pick } = await import('../src/maps/gtring/course.js');
const { slidersOf } = await import('../src/maps/gtring/sliders.js');
const { ACROSS, rubberOf } = await import('../src/maps/gtring/rubber.js');
const { VENUES } = await import('../src/maps/gtring/venues.js');
const { CarFx } = await import('../src/car/fx.js');

let passed = 0;
let failed = 0;
function check(name, ok, said = '') {
  passed += ok ? 1 : 0;
  failed += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${said ? `: ${said}` : ''}`);
}

/* How far apart two boxes of a car's length and width are, m, along the line
 * that parts them best; below 0 is how deep one is in the other. */
function apart(a, b, L, W) {
  let most = -Infinity;
  for (const q of [a, b]) {
    for (const [x, z] of [[q.hx, q.hz], [-q.hz, q.hx]]) {
      const reach = (o) => (L * Math.abs(o.hx * x + o.hz * z) + W * Math.abs(-o.hz * x + o.hx * z)) / 2;
      most = Math.max(most, Math.abs((b.x - a.x) * x + (b.z - a.z) * z) - reach(a) - reach(b));
    }
  }
  return most;
}

console.log('the pairs that go round to be filmed');
const only = process.argv.slice(2);
for (const [id, map] of Object.entries(VENUES).filter(([k]) => !only.length || only.includes(k))) {
  pick(map, map.real ? (await map.real()).default : null);
  const played = (await map.film()).default;
  circuit().played = played;
  const { riders, R } = slidersOf();
  const D = filmedOf(played, 16, PAIR_CAR);
  const P = Array.from({ length: 16 }, () => ({}));
  const { length, width } = PAIR_CAR;
  let least = Infinity;
  let at = '';
  let near = 0;
  let far = 0;
  let n = 0;
  let jump = 0;
  /* the marks on the road, by where the back tyres of the first pair are */
  const G = rubberOf();
  const on = {};
  const darkAt = (x, z) => {
    if (!nearest(x, z, -1, on)) {
      return 0;
    }
    const row = Math.round((on.s / R.length) * G.h) % G.h;
    const c = Math.floor(((on.d + ACROSS / 2) / ACROSS) * G.w);
    let dark = 0;
    for (let q = -2; q <= 2; q += 1) {
      dark = Math.max(dark, G.data[(row * G.w + Math.min(G.w - 1, Math.max(0, c + q))) * 2]);
    }
    return dark / 255;
  };
  let marked = 0;
  let slid = 0;
  /* what makes a tandem of it: how far round the one in front is, how near the
   * other, whether they are the same, and whether anybody puts a wheel wrong */
  const S = { n: 0, slid: 0, angle: 0, door: 0, unlike: 0 };
  let turn = 0;
  const was = riders.map(() => ({ x: 0, z: 0, hx: 0, hz: 0, on: false }));
  for (let t = 0; t <= D.loop; t += 20) {
    D.poses(t, P);
    for (let i = 0; i < riders.length; i += 1) {
      const a = P[i];
      /* a car goes as far as its speed says it does, over the join too, and
       * turns no faster than one can */
      if (a.on && was[i].on) {
        jump = Math.max(jump, Math.abs(Math.hypot(a.x - was[i].x, a.z - was[i].z) - a.speed * 0.02));
        turn = Math.max(turn, Math.abs(was[i].hx * a.hz - was[i].hz * a.hx) / 0.02);
      }
      was[i].x = a.x;
      was[i].z = a.z;
      was[i].hx = a.hx;
      was[i].hz = a.hz;
      was[i].on = a.on;
      for (let k = i + 1; k < riders.length && a.on; k += 1) {
        const b = P[k];
        if (b.on && Math.abs(a.y - b.y) < 2) {
          const d = apart(a, b, length, width);
          if (d < least) {
            least = d;
            at = `${riders[i].name} and ${riders[k].name} at ${(t / 1000).toFixed(1)} s`;
          }
        }
      }
    }
    const [a, b] = P;
    for (const c of t % 200 === 0 ? [a, b] : []) {
      const slip = 2 * Math.atan(c.slip || 0);
      if (c.on && Math.abs(slip) > 0.5) {
        for (const side of [-0.785, 0.785]) {
          slid += 1;
          marked += darkAt(c.x - 1.3 * c.hx - side * c.hz, c.z - 1.3 * c.hz + side * c.hx) > 0.2 ? 1 : 0;
        }
      }
    }
    if (a.on && b.on) {
      const d = apart(a, b, length, width);
      near += d < 4 ? 1 : 0;
      far = Math.max(far, d);
      n += 1;
    }
    for (let g = 0; g < riders.length; g += 2) {
      const [q, r] = [P[g], P[g + 1]];
      if (q.on && r.on) {
        const x = 2 * Math.atan(q.slip || 0);
        const y = 2 * Math.atan(r.slip || 0);
        S.n += 1;
        if (Math.abs(x) > 0.2) {
          S.slid += 1;
          S.angle += Math.abs(x);
          S.door += Math.hypot(q.x - r.x, q.z - r.z) < 7 ? 1 : 0;
          S.unlike += Math.abs(x - y);
        }
      }
    }
  }
  /* they meet as cars do, and lean on a door now and then: the box they are
   * asked about here is a hand wider than what they met as */
  check(`${id}: no car is inside another, all the way round`, least > -0.1, `${least.toFixed(2)} m at the nearest, ${at}`);
  check(`${id}: a tandem and not a train`, S.angle / S.slid > 0.4 && S.slid / S.n > 0.1 && S.door / S.slid > 0.25 && S.unlike / S.slid > 0.1 && S.unlike / S.slid < 0.35, `${((S.angle / S.slid) * 57.3).toFixed(0)} deg in the slides, ${((100 * S.slid) / S.n).toFixed(0)}% of the way sideways, on the door for ${((100 * S.door) / S.slid).toFixed(0)}% of that, ${((S.unlike / S.slid) * 57.3).toFixed(0)} deg from one another`);
  check(`${id}: and a pair is one, close where it is slow`, near / n > 0.3 && far < 22, `within 4 m for ${((near / n) * 100).toFixed(0)}% of the lap, ${far.toFixed(1)} m at the most`);
  check(`${id}: there is rubber under the tyres that slide`, slid > 20 && marked / slid > 0.95, `under ${marked} of ${slid}`);
  check(`${id}: each goes as fast as it says`, jump < 0.12 && turn < 5, `${(jump * 100).toFixed(1)} cm out in a fiftieth of a second at worst, ${turn.toFixed(1)} rad/s at the most`);
}

/*
 * THE SMOKE. What the card has is what it was sent, and a picture sends what
 * a buffer's ranges name since the last. After every picture the card is to
 * have every puff that was made before the last frame(), whichever way round
 * the game calls the two, and with frames of the game that no picture came of.
 */
console.log('what a tyre leaves gets to the card');
for (const [name, order] of [['a driver\'s, made before the frame is asked for', ['from', 'frame', 'draw']], ['a filmed car\'s, made after it', ['frame', 'from', 'draw']], ['a filmed car\'s, two frames to a picture', ['frame', 'from', 'frame', 'from', 'draw']]]) {
  const fx = new CarFx({ most: 60, skids: true });
  const all = [fx.born, fx.go, fx.look, fx.tint, fx.sPos, fx.sDark];
  const card = all.map((a) => ({ data: a.array.slice(), version: 0 }));
  let now = 0;
  let x = 0;
  let missing = 0;
  let most = 0;
  let road = 0;
  /* a pose sliding at 15 m/s, both tyres smoking (src/car/drawncar.js P) */
  const { P: AT, POSE } = await import('../src/car/drawncar.js');
  const pose = new Float32Array(POSE);
  pose[AT.hx] = 1;
  pose[AT.slip] = 0.6;
  pose[AT.speed] = 15;
  pose[AT.vx] = 15;
  pose[AT.smokeL] = 1;
  pose[AT.smokeR] = 1;
  const body = { axleR: -1.3, axleF: 1.3, wheel: { width: 0.25, r: 0.3 } };
  const owed = { puffs: 0, ribs: 0 };
  for (let n = 0; n < 600; n += 1) {
    for (const what of order) {
      if (what === 'frame') {
        now += 16;
        fx.frame(now);
        owed.puffs = fx.next;
        owed.ribs = fx.sNext;
      } else if (what === 'from') {
        x += 15 * 0.016;
        pose[AT.x] = x;
        fx.from(1, pose, body, 0.016);
      } else {
        all.forEach((a, i) => {
          const visible = i > 3 || fx.mesh.visible;
          if (visible && a.version !== card[i].version) {
            for (const r of a.updateRanges.length ? a.updateRanges : [{ start: 0, count: a.array.length }]) {
              card[i].data.set(a.array.subarray(r.start, r.start + r.count), r.start);
            }
            a.updateRanges = [];
            card[i].version = a.version;
          }
        });
        if (fx.mesh.visible) {
          fx.mesh.onAfterRender();
        }
        fx.sMesh.onAfterRender();
      }
    }
    if (n > 5) {
      const i = ((owed.puffs - 1 + fx.most) % fx.most) * 4;
      missing += card[0].data[i + 3] === fx.born.array[i + 3] ? 0 : 1;
      most += 1;
      const q = (owed.ribs + 1400 - 1) % 1400;
      road += card[4].data[q * 12] === fx.sPos.array[q * 12] ? 0 : 1;
    }
  }
  check(name, missing === 0 && road === 0, `${missing} of ${most} pictures without the newest puff, ${road} without the newest mark on the road`);
}

/*
 * IN AND OUT OF A CLOUD. The smoke round the lens is laid over the picture once,
 * as deep as it is there, and a lens at the speed of a car is in and out of a
 * puff in a tenth of a second: filmed on the owner's computer the picture was
 * grey, and not, and grey again from one frame to the next. It has to gather
 * and to thin, and still be thick enough to be lost in.
 */
{
  const { P: AT, POSE } = await import('../src/car/drawncar.js');
  const pose = new Float32Array(POSE);
  for (const [k, v] of Object.entries({
    hx: 1, slip: 0.6, speed: 13, vx: 13, smokeL: 1, smokeR: 1,
  })) {
    pose[AT[k]] = v;
  }
  const body = { axleR: -1.3, axleF: 1.3, wheel: { width: 0.25, r: 0.3 } };
  /* a slide past the middle, and a lens that follows it, crosses its smoke, or
   * stands in the road while it comes over */
  const lenses = {
    'close behind it': (x) => [x - 6, 1.8, 0.4],
    'low through the trail': (x, t) => [x - 11, 0.9, 1.6 * Math.sin(t * 2.4)],
    'across it, fast': (x, t) => [x - 14 + 6 * Math.sin(t * 3), 1.2, 11 * Math.sin(t * 2.1)],
    'stood in the road': () => [24, 1.1, 0.6],
  };
  for (const [name, where] of Object.entries(lenses)) {
    const fx = new CarFx({ most: 520, skids: true });
    const veil = { value: 0 };
    fx.material = { uniforms: { uNow: { value: 0 }, uSee: { value: 0 }, uVeil: veil, uPall: { value: 0 }, uPace: { value: 0 } } };
    const lens = { matrixWorld: { elements: new Float32Array(16) } };
    const put = (...at) => lens.matrixWorld.elements.set(at, 12);
    let x = 0;
    let was = 0;
    let step = 0;
    let most = 0;
    let turns = 0;
    let up = 0;
    let again = 0;
    for (let n = 0; n < 480; n += 1) {
      const t = n / 60;
      x += 13 / 60;
      pose[AT.x] = x;
      fx.from(1, pose, body, 1 / 60);
      fx.frame(1000 + t * 1000);
      put(...where(x, t));
      fx.inside(lens);
      const by = veil.value;
      /* the same picture drawn twice is the same picture */
      fx.inside(lens);
      again += veil.value === by ? 0 : 1;
      if (n > 0) {
        step = Math.max(step, Math.abs(by - was));
        const way = Math.abs(by - was) < 0.004 ? up : Math.sign(by - was);
        turns += up && way !== up ? 1 : 0;
        up = way;
      }
      most = Math.max(most, by);
      was = by;
    }
    check(`${name}, the smoke comes over the lens and goes from it a little at a time`, step < 0.04 && again === 0, `at most ${(step * 100).toFixed(1)}% of the picture in a frame, ${turns} times back or forth in 8 s`);
    check(`${name}, it is thick enough to be lost in`, most > 0.5, `${(most * 100).toFixed(0)}% at its thickest`);
    /* and a cut is a cut: no smoke of the last shot in the next */
    put(400, 30, 0);
    fx.inside(lens);
    check(`${name}, and none of it is left after a cut`, veil.value === 0, `${veil.value}`);
  }
}

/* And whoever is DRIVING sees their car and the bend: their own smoke is never
 * laid over it, and a rival's never takes the half of it. */
for (const [slot, whose, least, limit] of [[0, 'their own', 0, 0], [1, 'a rival\'s', 0.15, 0.4]]) {
  const { P: AT, POSE } = await import('../src/car/drawncar.js');
  const pose = new Float32Array(POSE);
  for (const [k, v] of Object.entries({
    hx: 1, slip: 0.6, speed: 13, vx: 13, smokeL: 1, smokeR: 1,
  })) {
    pose[AT[k]] = v;
  }
  const fx = new CarFx({ most: 520, skids: true });
  const veil = { value: 0 };
  fx.material = { uniforms: { uNow: { value: 0 }, uSee: { value: 0 }, uVeil: veil, uPall: { value: 0 }, uPace: { value: 0 }, uCar: { value: { set() {} } }, uWay: { value: { set() {} } } } };
  const lens = { matrixWorld: { elements: new Float32Array(16) } };
  let most = 0;
  for (let n = 0; n < 480; n += 1) {
    const x = (n * 13) / 60;
    pose[AT.x] = x;
    fx.from(slot, pose, { axleR: -1.3, axleF: 1.3, wheel: { width: 0.25, r: 0.3 } }, 1 / 60);
    const eye = [x - 6, 1.75, 0.3];
    fx.clearOf(x, 0, 0, 1, 0, eye);
    fx.frame(1000 + n * (1000 / 60));
    lens.matrixWorld.elements.set(eye, 12);
    fx.inside(lens);
    most = Math.max(most, veil.value);
  }
  check(`from behind the car they drive, ${whose} smoke leaves the road to be seen`, most >= least && most <= limit, `${(most * 100).toFixed(0)}% of the picture at the most`);
}

/* And a long slide closes in, and a rival's or a clip of a kerb does not: how far
 * the driver's own smoke has come round their car (../src/car/fx.js, pall). */
{
  const { P: AT, POSE } = await import('../src/car/drawncar.js');
  const body = { axleR: -1.3, axleF: 1.3, wheel: { width: 0.25, r: 0.3 } };
  const slid = (slot, most, secs, after) => {
    const pose = new Float32Array(POSE);
    Object.entries({ hx: 1, slip: 0.6, speed: 13, vx: 13, smokeL: 1, smokeR: 1 }).forEach(([k, v]) => {
      pose[AT[k]] = v;
    });
    const fx = new CarFx({ most, skids: true });
    let top = 0;
    let step = 0;
    let was = 0;
    for (let n = 0; n < (secs + after) * 60; n += 1) {
      if (n === Math.round(secs * 60)) {
        pose[AT.slip] = 0;
        pose[AT.smokeL] = 0;
        pose[AT.smokeR] = 0;
      }
      fx.from(slot, pose, body, 1 / 60);
      top = Math.max(top, fx.pall);
      step = Math.max(step, Math.abs(fx.pall - was));
      was = fx.pall;
    }
    return { top, end: fx.pall, step };
  };
  const long = slid(0, 520, 2.5, 2);
  check('a long slide closes in on whoever makes it, and blows away', long.top === 1 && long.end === 0, `${long.top.toFixed(2)} at the most, ${long.end.toFixed(2)} two seconds after`);
  check('and never from one picture to the next', long.step < 0.015, `${long.step.toFixed(3)} a frame at the most`);
  const short = slid(0, 520, 0.4, 0);
  check('a slip of the tyres does not', short.top < 0.3, short.top.toFixed(2));
  const low = slid(0, 200, 2.5, 0);
  check('it closes in less on Low, which pays for it by the pixel', low.top > 0.2 && low.top < 0.4, low.top.toFixed(2));
  check('and another car\'s slide is not theirs', slid(1, 520, 2.5, 0).top === 0, '');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
