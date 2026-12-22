/*
 * rider.js: a downhill racer and their bike, drawn round: the one thing on
 * these maps every lens is pointed at.
 *
 * THE BIKE is a real one's parts: a hydroformed frame with a swing arm and
 * its links, a coil shock, a dual crown fork, wide bars with levers and a
 * race plate, cranks on flat pedals, a chain. THE RIDER is stood on it in a
 * full face helmet with a peak and goggles, a loose jersey, race trousers
 * and knee pads. Everything is swept and rounded (./shape.js) and nothing
 * is a box.
 *
 * IT MOVES. The hands stay on the grips and the feet on the pedals, and
 * everything between them is worked out from there: hips and shoulders go
 * where the pose puts them and the knees and elbows follow by the two
 * lengths of bone. The same shape is built in six poses and the difference
 * from the first is kept as morph targets, so on the frame a rider's pose
 * is five numbers:
 *
 *   0 crouch   soaking up a landing, or low through a berm
 *   1 stretch  long and light in the air
 *   2 lean     the body stood up out of the bike's lean, + to its right
 *   3, 4       the cranks round: half of one less the cosine, and the sine
 *
 * For the latency rule: one draw call a rider as before.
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

import * as THREE from 'three';
import { FAMILY_MATERIALS } from '../../props/catalog.js';
import { Parts, paint, block } from './shape.js';

/* Metres: a 29 inch wheel, the axles' x either side of the bottom bracket. */
export const WHEEL_R = 0.37;
export const FRONT_X = 0.72;
export const REAR_X = -0.56;

const C = {
  tyre: 0x26252c, knob: 0x1d1c22, rim: 0x33333c, hub: 0x9a9ca6, metal: 0xb4b8c2, gold: 0xd9a441, black: 0x26262e, lens: 0x2b6f9a, pad: 0x2e2e36, sole: 0xd8d2c4, shoe: 0x2a2a30, pants: 0x2b2e3e, white: 0xf1eee6, spring: 0xe2443c, rotor: 0x8a8c96,
};
export const colourOf = (key) => (FAMILY_MATERIALS[key] ? FAMILY_MATERIALS[key].c : 0xffffff);

const THIGH = 0.44;
const SHIN = 0.445;
const UPPER = 0.265;
const FORE = 0.255;
const CRANK = 0.17;

/* Where a joint sits between a and b, `la` from a and `lb` from b, bent
 * towards `pole`. Straight if they are too far apart. */
function joint(a, b, la, lb, pole) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
  const u = d.map((v) => v / L);
  const x = Math.min(la, (la * la - lb * lb + L * L) / (2 * L));
  const h = Math.sqrt(Math.max(0.0004, la * la - x * x));
  const k = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  const n = pole.map((v, i) => v - u[i] * k);
  const nl = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
  return a.map((v, i) => v + u[i] * x + (n[i] / nl) * h);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/*
 * One bike and rider in one pose: nose +x, y up, z to the right, the
 * wheels' ground line at the origin. `pose` { crouch, stretch, lean, crank }.
 */
function build(livery, pose, low) {
  const frame = colourOf(livery[0]);
  const kit = colourOf(livery[1]);
  const P = new Parts();
  const tube = (hex, pts, rad, o = {}) => P.tube(hex, pts, rad, low
    ? { ...o, round: Math.min(6, o.round || 6), along: Math.min(pts.length - 1, o.along || 9), caps: 1 }
    : { round: 11, caps: 2, along: (pts.length - 1) * 3, ...o });
  const put = (g, at, rot) => P.add(g, at, rot);
  const R = WHEEL_R;

  /* THE BIKE */
  const bb = [0, 0.36, 0];
  const hd = [0.51, 0.98, 0];
  tube(frame, [bb, [0.2, 0.56, 0], [0.42, 0.84, 0], hd], [0.052, 0.05, 0.046, 0.042], { flat: 0.82 });
  tube(frame, [[-0.13, 0.76, 0], [0.12, 0.83, 0], [0.48, 1.0, 0]], [0.03, 0.036, 0.04]);
  tube(frame, [bb, [-0.07, 0.58, 0], [-0.15, 0.82, 0]], [0.044, 0.034, 0.028]);
  tube(C.black, [[0.485, 0.9, 0], [0.535, 1.08, 0]].map((p) => p), [0.036, 0.036], { along: 2 });
  for (const s of [-1, 1]) {
    /* swing arm, links */
    tube(frame, [[REAR_X, R, s * 0.075], [-0.36, 0.37, s * 0.07], [-0.12, 0.43, s * 0.045]], [0.022, 0.028, 0.03]);
    tube(frame, [[REAR_X, R + 0.01, s * 0.075], [-0.34, 0.56, s * 0.062], [-0.2, 0.68, s * 0.045]], [0.018, 0.019, 0.02]);
    tube(C.metal, [[-0.21, 0.69, s * 0.045], [-0.08, 0.7, s * 0.045]], 0.018, { along: 2 });
    /* the fork: gold stanchions into the lowers, two crowns */
    tube(C.gold, [[0.65, 0.66, s * 0.07], [0.505, 1.11, s * 0.07]], 0.019, { along: 2 });
    tube(C.black, [[FRONT_X + 0.004, R - 0.02, s * 0.072], [0.638, 0.7, s * 0.07]], [0.026, 0.03], { along: 3 });
  }
  for (const [x, y] of [[0.56, 0.93], [0.508, 1.1]]) {
    tube(C.black, [[x, y, -0.09], [x - 0.02, y + 0.006, 0], [x, y, 0.09]], [0.026, 0.032, 0.026], { flat: 0.8, along: 4 });
  }
  /* the arch and a mudguard over the tyre */
  tube(C.black, [[0.655, 0.66, -0.07], [0.66, 0.76, -0.04], [0.66, 0.76, 0.04], [0.655, 0.66, 0.07]], 0.017, { along: 6 });
  tube(C.black, [[0.97, 0.69, 0], [0.8, 0.775, 0], [0.6, 0.745, 0]], [0.045, 0.055, 0.05], { flat: 0.16, along: 6 });
  /* the coil shock */
  tube(C.metal, [[-0.06, 0.7, 0], [0.09, 0.52, 0]], 0.017, { along: 2 });
  {
    const pts = [];
    const n = low ? 14 : 46;
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      const a = t * Math.PI * 2 * 6;
      const c = mix([-0.045, 0.682, 0], [0.065, 0.55, 0], t);
      pts.push([c[0] + Math.cos(a) * 0.026, c[1] + Math.cos(a) * 0.022, c[2] + Math.sin(a) * 0.034]);
    }
    tube(C.spring, pts, 0.0085, { along: low ? 14 : 60, round: 5, caps: 1 });
  }
  /* seat */
  tube(C.black, [[-0.15, 0.82, 0], [-0.175, 0.9, 0]], 0.015, { along: 1 });
  tube(C.black, [[-0.33, 0.925, 0], [-0.2, 0.915, 0], [-0.06, 0.92, 0]], [0.066, 0.05, 0.022], { flat: 0.35, along: 6 });
  /* stem, bars, grips, levers, the race plate */
  tube(C.black, [[0.505, 1.12, 0], [0.545, 1.16, 0]], [0.03, 0.026], { along: 2 });
  tube(C.black, [[0.44, 1.185, -0.39], [0.5, 1.18, -0.17], [0.545, 1.165, -0.05], [0.545, 1.165, 0.05], [0.5, 1.18, 0.17], [0.44, 1.185, 0.39]], [0.013, 0.014, 0.017, 0.017, 0.014, 0.013], { along: 14 });
  for (const s of [-1, 1]) {
    tube(frame, [[0.436, 1.185, s * 0.4], [0.462, 1.183, s * 0.28]], 0.0175, { along: 2 });
    tube(C.metal, [[0.485, 1.18, s * 0.23], [0.535, 1.165, s * 0.27], [0.53, 1.15, s * 0.36]], 0.009, { along: 5, round: 6 });
  }
  {
    const g = block(0.2, 0.17, 0.014, 0.006, C.white);
    put(g, [0.61, 1.13, 0], [0, Math.PI / 2, 0]);
    put(block(0.1, 0.1, 0.012, 0.005, frame), [0.618, 1.125, 0], [0, Math.PI / 2, 0]);
  }
  /* cranks, pedals, chain */
  const ang = pose.crank;
  const footOf = (s) => {
    /* the right foot forward at 0 */
    const c = s > 0 ? 1 : -1;
    return [bb[0] + Math.cos(ang) * CRANK * c, bb[1] + Math.sin(ang) * CRANK * c, s * 0.2];
  };
  for (const s of [-1, 1]) {
    const f = footOf(s);
    tube(C.black, [[bb[0], bb[1], s * 0.08], [f[0], f[1], s * 0.105]], [0.022, 0.015], { along: 2 });
    put(block(0.115, 0.022, 0.11, 0.006, C.metal), [f[0], f[1], s * 0.17]);
  }
  {
    const ring = paint(new THREE.TorusGeometry(0.085, 0.009, 6, low ? 12 : 26), C.metal);
    put(ring, [bb[0], bb[1], 0.066]);
    const cog = paint(new THREE.TorusGeometry(0.055, 0.02, 6, low ? 10 : 20), C.metal);
    put(cog, [REAR_X, R, 0.055]);
    for (const [y0, y1] of [[0.082, 0.058], [-0.082, -0.062]]) {
      tube(C.knob, [[bb[0], bb[1] + y0, 0.066], [REAR_X, R + y1, 0.058]], 0.007, { along: 1, round: 5, caps: 1 });
    }
    tube(C.black, [[REAR_X + 0.01, R - 0.03, 0.07], [REAR_X + 0.03, R - 0.13, 0.07]], [0.018, 0.014], { along: 2 });
  }

  /* THE RIDER: hips and shoulders where the pose has them */
  const { crouch: cr, stretch: st, lean: ln } = pose;
  const hip = [-0.27 - 0.1 * cr + 0.08 * st, 1.03 - 0.17 * cr + 0.13 * st, 0.13 * ln];
  const chest = [0.17 + 0.02 * cr - 0.05 * st, 1.4 - 0.2 * cr + 0.11 * st, 0.17 * ln];
  const tilt = ln * 0.16;
  for (const s of [-1, 1]) {
    const f = footOf(s);
    /* the shoe, on its sole */
    tube(C.sole, [[f[0] - 0.12, f[1] + 0.026, s * 0.18], [f[0] + 0.14, f[1] + 0.026, s * 0.185]], [0.043, 0.047], { flat: 0.4, along: 3 });
    tube(C.shoe, [[f[0] - 0.105, f[1] + 0.065, s * 0.18], [f[0] + 0.03, f[1] + 0.06, s * 0.182], [f[0] + 0.125, f[1] + 0.045, s * 0.185]], [0.047, 0.047, 0.035], { along: 5 });
    const ankle = [f[0] - 0.085, f[1] + 0.12, s * 0.175];
    const h = [hip[0], hip[1] - 0.02, hip[2] + s * 0.105];
    const knee = joint(h, ankle, THIGH, SHIN, [1, 0.35, s * (0.62 + 0.2 * cr)]);
    tube(C.pants, [ankle, mix(ankle, knee, 0.5), mix(ankle, knee, 0.94)], [0.047, 0.068, 0.07], { along: 6 });
    tube(C.pants, [knee, mix(knee, h, 0.5), h], [0.072, 0.092, 0.108], { along: 7 });
    /* a stripe of the bike's colour down the thigh, the pad on the knee */
    tube(frame, [mix(knee, h, 0.2).map((v, i) => v + (i === 2 ? s * 0.03 : 0)), mix(knee, h, 0.85).map((v, i) => v + (i === 2 ? s * 0.045 : 0))], [0.062, 0.078], { along: 4 });
    tube(C.pad, [mix(knee, ankle, 0.2).map((v, i) => v + (i === 0 ? 0.022 : 0)), [knee[0] + 0.02, knee[1] + 0.005, knee[2]], mix(knee, h, 0.13).map((v, i) => v + (i === 0 ? 0.018 : 0))], [0.05, 0.066, 0.052], { along: 5 });
    /* the arm: hand on the grip, the elbow out and back, a little under
     * the shoulder. Straight out sideways it read as a plank from behind. */
    const sh = [chest[0] + 0.005, chest[1] + s * tilt * 0.12, chest[2] + s * 0.19];
    const hand = [0.445, 1.2, s * 0.345];
    const wrist = [hand[0] - 0.05, hand[1] + 0.035, s * 0.345];
    const el = joint(sh, wrist, UPPER, FORE, [-0.55, -0.12, s * 0.85]);
    tube(kit, [[chest[0] - 0.03, chest[1] + 0.02, chest[2] + s * 0.08], sh, mix(sh, el, 0.55), el], [0.1, 0.088, 0.072, 0.064], { along: 9 });
    tube(kit, [el, mix(el, wrist, 0.45), mix(el, wrist, 0.92)], [0.063, 0.056, 0.042], { along: 5 });
    tube(frame, [mix(el, wrist, 0.3), mix(el, wrist, 0.52)], [0.0625, 0.0565], { along: 2 });
    /* a glove round the bar: the back of the hand and a roll of fingers */
    tube(C.white, [wrist, [hand[0] - 0.005, hand[1] + 0.018, hand[2]]], [0.036, 0.045], { along: 3, flat: 0.75 });
    tube(C.shoe, [[hand[0] + 0.03, hand[1] - 0.005, hand[2] - 0.042], [hand[0] + 0.022, hand[1] - 0.005, hand[2] + 0.042]], 0.03, { along: 3 });
  }
  /* hips, back, a stripe across the shoulders */
  tube(C.pants, [[hip[0] - 0.05, hip[1] - 0.03, hip[2]], [hip[0] + 0.04, hip[1] + 0.05, hip[2]]], [0.16, 0.165], { round: 16, along: 3, flat: 0.86 });
  const spine = [
    [hip[0] + 0.0, hip[1] + 0.045, hip[2]],
    [hip[0] + 0.12, hip[1] + 0.19 + 0.02 * cr, mix(hip, chest, 0.4)[2]],
    [chest[0] - 0.08, chest[1] - 0.035, chest[2]],
    [chest[0] + 0.045, chest[1] + 0.035, chest[2]],
  ];
  tube(kit, spine, [0.16, 0.172, 0.196, 0.13], { round: 18, along: 11, flat: 0.74 });
  tube(frame, [mix(spine[1], spine[2], 0.35), mix(spine[1], spine[2], 0.78)], [0.187, 0.2], { round: 18, along: 3, flat: 0.75 });
  tube(C.white, [mix(spine[1], spine[2], 0.86), mix(spine[1], spine[2], 0.98)], [0.2, 0.202], { round: 18, along: 1, flat: 0.75 });
  /* neck and head: looking down the course whatever the back does */
  const nk = [chest[0] + 0.07, chest[1] + 0.05, chest[2]];
  const hc = [chest[0] + 0.165, chest[1] + 0.175, chest[2] * 1.12];
  tube(C.black, [nk, mix(nk, hc, 0.6)], [0.07, 0.064], { along: 2 });
  /* the shell, the chin bar, the peak, the goggles in their port */
  tube(frame, [[hc[0] - 0.06, hc[1] - 0.005, hc[2]], [hc[0] - 0.02, hc[1] + 0.022, hc[2]], [hc[0] + 0.03, hc[1] + 0.018, hc[2]]], [0.115, 0.136, 0.124], { round: 18, along: 6, caps: low ? 1 : 4 });
  tube(C.white, [[hc[0] - 0.09, hc[1] + 0.05, hc[2]], [hc[0] - 0.02, hc[1] + 0.074, hc[2]], [hc[0] + 0.05, hc[1] + 0.066, hc[2]]], [0.05, 0.088, 0.076], { round: 12, along: 5 });
  tube(frame, [[hc[0] - 0.02, hc[1] - 0.06, hc[2] - 0.105], [hc[0] + 0.1, hc[1] - 0.088, hc[2] - 0.082], [hc[0] + 0.168, hc[1] - 0.096, hc[2]], [hc[0] + 0.1, hc[1] - 0.088, hc[2] + 0.082], [hc[0] - 0.02, hc[1] - 0.06, hc[2] + 0.105]], [0.05, 0.044, 0.042, 0.044, 0.05], { along: 12 });
  tube(C.black, [[hc[0] + 0.186, hc[1] - 0.092, hc[2] - 0.035], [hc[0] + 0.192, hc[1] - 0.092, hc[2]], [hc[0] + 0.186, hc[1] - 0.092, hc[2] + 0.035]], 0.018, { along: 4 });
  tube(C.black, [[hc[0] + 0.07, hc[1] - 0.012, hc[2] - 0.108], [hc[0] + 0.13, hc[1] - 0.012, hc[2]], [hc[0] + 0.07, hc[1] - 0.012, hc[2] + 0.108]], [0.048, 0.056, 0.048], { along: 8 });
  tube(C.lens, [[hc[0] + 0.108, hc[1] - 0.008, hc[2] - 0.078], [hc[0] + 0.153, hc[1] - 0.008, hc[2]], [hc[0] + 0.108, hc[1] - 0.008, hc[2] + 0.078]], [0.034, 0.042, 0.034], { along: 8 });
  tube(frame, [[hc[0] + 0.03, hc[1] + 0.105, hc[2]], [hc[0] + 0.13, hc[1] + 0.118, hc[2]], [hc[0] + 0.24, hc[1] + 0.1, hc[2]]], [0.1, 0.1, 0.078], { flat: 0.13, round: 14, along: 6 });
  return P.bake();
}

const NEUTRAL = {
  crouch: 0, stretch: 0, lean: 0, crank: 0,
};

/* A rider's geometry in `livery` = [frame, jersey], its poses with it. */
export function riderGeometry(livery, low) {
  const g = build(livery, NEUTRAL, low);
  const pos = [];
  const nor = [];
  const less = (a, b, k) => {
    const out = new Float32Array(a.array.length);
    for (let i = 0; i < out.length; i += 1) {
      out[i] = (a.array[i] - b.array[i]) * k;
    }
    return new THREE.BufferAttribute(out, 3);
  };
  const add = (pose, from, k = 1) => {
    const h = build(livery, { ...NEUTRAL, ...pose }, low);
    const base = from ? build(livery, { ...NEUTRAL, ...from }, low) : g;
    pos.push(less(h.attributes.position, base.attributes.position, k));
    nor.push(less(h.attributes.normal, base.attributes.normal, k));
    h.dispose();
    if (base !== g) {
      base.dispose();
    }
  };
  add({ crouch: 1 });
  add({ stretch: 1 });
  add({ lean: 1 });
  add({ crank: Math.PI });
  add({ crank: Math.PI / 2 }, { crank: -Math.PI / 2 }, 0.5);
  g.morphAttributes.position = pos;
  g.morphAttributes.normal = nor;
  g.morphTargetsRelative = true;
  g.computeBoundingSphere();
  return g;
}

/* The same rider in another kit: the colours alone, for a shape that stays. */
export function riderColours(livery, low) {
  const g = build(livery, NEUTRAL, low);
  const c = g.attributes.color;
  g.dispose();
  return c;
}

/* One wheel: a knobbled tyre, rim, spokes, hub and brake disc, its axle
 * along z. */
export function wheelGeometry(low) {
  const P = new Parts();
  const seg = low ? 18 : 40;
  P.add(paint(new THREE.TorusGeometry(WHEEL_R - 0.034, 0.033, low ? 5 : 9, seg), C.tyre));
  P.add(paint(new THREE.TorusGeometry(WHEEL_R - 0.075, 0.015, low ? 4 : 7, seg), C.rim));
  P.add(paint(new THREE.CylinderGeometry(0.03, 0.03, 0.12, low ? 6 : 12, 1), C.hub), null, [Math.PI / 2, 0, 0]);
  const spokes = low ? 8 : 20;
  for (let k = 0; k < spokes; k += 1) {
    const a = (k / spokes) * Math.PI * 2;
    const side = k % 2 ? 0.025 : -0.025;
    const r = WHEEL_R - 0.08;
    P.tube(C.metal, [[Math.cos(a + 0.35) * 0.026, Math.sin(a + 0.35) * 0.026, side], [Math.cos(a) * r, Math.sin(a) * r, 0]], 0.0042, { round: 4, along: 1, caps: 1 });
  }
  if (!low) {
    const n = 44;
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI * 2;
      for (const z of (k % 2 ? [-0.022, 0.022] : [-0.009, 0.009])) {
        const g = paint(new THREE.BoxGeometry(0.014, 0.022, 0.013), C.knob);
        P.add(g, [Math.cos(a) * (WHEEL_R - 0.004), Math.sin(a) * (WHEEL_R - 0.004), z], [0, 0, a]);
      }
    }
    P.add(paint(new THREE.TorusGeometry(0.08, 0.012, 3, 22), C.rotor), [0, 0, -0.05]);
  }
  return P.bake();
}
