/*
 * crowd.js: the people beside both downhill courses, drawn. The town and
 * the mountain say where somebody stands (B.people, ./build.js); this draws
 * the ones near the camera, faced to the line and cheering.
 *
 * A PERSON IS DRAWN ROUND: legs, a body, arms with hands and a head with
 * hair or a cap, swept and rounded (./shape.js), in six poses. The poses
 * are six instanced meshes, close and far, so a crowd is a dozen draw calls
 * however big it is, and a shirt, trousers, hair and skin are picked an instance at a time
 * from a hash of where the person stands.
 *
 * THEY MOVE ON THREES, twelve poses a second, as a drawn crowd does: a
 * bounce, a sway and arms that go up and down, faster and higher the nearer
 * a rider is. It is a few multiplies a person for the people within reach
 * and nothing for the rest, on a clock of its own that never reaches the
 * physics. Everybody's solid is the box or the capsule the builder put where
 * they stand, which does not move.
 *
 * For the latency rule: six draw calls at most, at most MAX people in reach
 * (on Low MAX_LOW, each a few hundred triangles, because a person who is
 * solid has to be seen), and nothing at all on the frames between two
 * poses. No shadow is cast.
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
import { cel } from '../city/vendored/core/toon.js';
import { Parts, block, paint } from './shape.js';

const MAX = 230;
const MAX_LOW = 52;
const CLOSE = 9;
const TICK_MS = 83;
/* A fall is seen from this far, squared, and who has seen it turns to it. */
/* how long they are up for a trick that was landed, ms, and from how far, m2 */
const WOW_MS = 2600;
const WOW_AT = 45 * 45;
const SEEN = 30 * 30;
const AGHAST = 6;

/* Colours that stand for "this person's own", read by the shader. */
const SHIRT = 0xffffff;
const PANTS = 0x0000ff;
const HAIR = 0x00ff00;
/* and hair that only some of them have: who has not has it folded away into
 * their head by the vertex shader (LONG, below), so a person is the same one
 * in every pose of theirs */
const FALL = 0x00ff80;
const SKIN = 0xff0000;
const SHOE = 0x2a2a34;
const PHONE = 0x20222c;
const BELL = 0xe0a63c;
/* this person's own colour and nothing drawn on it: a cape, a brolly */
const CAPE = 0xff00ff;
const BROLLY = [CAPE, 0xf2ead8];

/* and what is white in the sun is not brought to a race in the rain */
const WET = new THREE.Color(0x4ab4c4);
const SHIRTS = [0xf07a2a, 0x26346a, 0x2aa49a, 0xf4cc3a, 0xf6f0e2, 0x9ad43a, 0x7a4ab8, 0xd23c3a, 0xf6a8bc, 0x3a8acb].map((h) => new THREE.Color(h));

/*
 * FOR A RACE IN THE RAIN. A cape from the neck to the knee, hung in folds that
 * open towards the hem and lifted by whichever arm is up, with its hood round
 * the head; and an umbrella, a dome of eight cloths between ribs whose tips
 * hang lower than what is stretched between them, held by the stick by the
 * hand that is up. They are the person's and go where the person does: stood in
 * the map by themselves they were boxes, and floated over nobody.
 */
function sheet(P, hex, rows, cols, at, shut = true) {
  const pos = [];
  const idx = [];
  const n = shut ? cols : cols + 1;
  for (let i = 0; i <= rows; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pos.push(...at(i / rows, (j / cols) * Math.PI * 2));
    }
  }
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < cols; j += 1) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      idx.push(a, a + n, b, b, a + n, b + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  P.add(paint(g, hex));
}
function cape(P, pose, lite) {
  const lean = pose.lean || 0;
  /* how far each side is held up by its arm */
  const held = pose.arms.map((a) => Math.max(0, Math.min(1, (a.e[1] - 1.1) / 0.4)));
  const fold = (u, a) => {
    const side = Math.sin(a);
    const up = side > 0 ? held[1] * side : -held[0] * side;
    const y = 1.462 - 0.86 * u ** 0.9 + 0.34 * up * u;
    const out = (0.082 + 0.235 * Math.min(1, u / 0.28) ** 0.6 + 0.07 * u) * (1 + 0.095 * u * u * Math.sin(a * 7 + 1.1) + 0.05 * u * Math.sin(a * 3 + 0.4));
    return [Math.cos(a) * out * 0.78 + lean * (y - 0.85), y, side * (out + 0.05 * up * u)];
  };
  sheet(P, CAPE, lite ? 4 : 8, lite ? 14 : 35, (u, a) => fold(u, -a));
  /* and the inside of it, which is in the dark */
  sheet(P, 0x23243a, 1, lite ? 14 : 35, (u, a) => {
    const [x, y, z] = fold(1 - 0.35 * u, -a);
    return [x * (0.985 - 0.3 * u), y, z * (0.985 - 0.3 * u)];
  });
  /* the hood: round the back of the head and over it, open to the face, with
   * the dark inside it round the edge */
  const hx = 0.015 + lean * 0.75;
  const hood = (t, a, k) => [hx - 0.022 + Math.cos(t) * 0.132 * k + 0.02 * Math.sin(t) * Math.sin(a), 1.633 + Math.sin(t) * Math.sin(a) * 0.152 * k, Math.sin(t) * Math.cos(a) * 0.126 * k];
  sheet(P, CAPE, lite ? 3 : 7, lite ? 9 : 18, (u, a) => hood(1.02 + (Math.PI - 1.02) * Math.min(0.999, u), -a, 1));
  sheet(P, 0x23243a, 1, lite ? 9 : 18, (u, a) => hood(1.02 + 0.5 * (1 - u), -a, 0.955));
  P.tube(CAPE, [[hx - 0.03, 1.43, 0], [hx - 0.032, 1.545, 0]], [0.094, 0.1], { round: 12, along: 1, caps: 1, keep: true });
}
function brolly(P, ha, lite) {
  const c = [ha[0] - 0.09, ha[2] * 0.45];
  const top = 2.2;
  const r = 0.56;
  const dome = (u, a, down) => {
    /* a cloth is tight between two ribs, and its edge is a bow */
    const k = Math.cos(((a / (Math.PI / 4)) % 1) * Math.PI * 2) * 0.5 + 0.5;
    const o = r * u * (0.91 + 0.09 * k);
    return [c[0] + Math.cos(a) * o + 0.05 * u * u, top - 0.27 * u * u * (0.86 + 0.14 * k) - 0.05 * Math.cos(a) * u - down, c[1] + Math.sin(a) * o];
  };
  const rows = lite ? 2 : 5;
  for (let q = 0; q < 8; q += 1) {
    const cols = lite ? 2 : 4;
    sheet(P, BROLLY[q % 2], rows, cols, (u, a) => dome(0.02 + 0.98 * u, (q - a / (Math.PI * 2)) * (Math.PI / 4) + Math.PI / 4, 0), false);
  }
  sheet(P, 0x3a3548, lite ? 1 : 2, lite ? 8 : 32, (u, a) => dome(0.02 + 0.98 * u, a, 0.012));
  P.tube(SHOE, [[ha[0], ha[1] - 0.12, ha[2]], [c[0], top + 0.05, c[1]]], 0.011, { round: 5, along: 1, caps: 1, keep: true });
}

/* One person, feet at the origin, facing +x, 1.72 m tall. */
export function person(pose, lite, low = false) {
  const P = new Parts();
  if (lite) {
    /* the same person in a few hundred triangles, for further off and for
     * Low: no face */
    const tube = P.tube.bind(P);
    P.tube = (hex, pts, rad, opts) => {
      const small = typeof rad === 'number' ? rad < 0.03 && !(opts && opts.keep) : false;
      if (!small) {
        tube(hex, pts, rad, { ...opts, round: typeof rad !== 'number' && Math.max(...rad) > 0.09 ? 9 : 5, along: Math.min(pts.length - 1, 4), caps: 1 });
      }
    };
  }
  const o = { round: 9 };
  /* legs with a knee and a calf in them, stood apart, the trousers gathered
   * over a pair of boots */
  for (const s of [-1, 1]) {
    const z = s * 0.105;
    if (pose.legs) {
      /* in the middle of a stride (./runners.js) */
      const { knee: [kx, ky], foot: [fx, fy], toe } = pose.legs[s < 0 ? 0 : 1];
      const [cx, cy] = [Math.cos(toe), Math.sin(toe)];
      const on = (x, y) => [fx + x * cx - y * cy, fy + x * cy + y * cx, z];
      P.tube(SHOE, [on(-0.07, -0.04), on(0.03, -0.035), on(0.155, -0.05)], [0.058, 0.06, 0.046], { ...o, along: 3, flat: 0.86 });
      P.tube(PANTS, [[fx, fy, z], [(kx + fx) / 2 - 0.012, (ky + fy) / 2, z], [kx + 0.012, ky, z * 0.98], [kx / 2 + 0.012, (ky + 0.86) / 2, z * 0.84], [0, 0.86, z * 0.6]], [0.066, 0.064, 0.07, 0.084, 0.095], { ...o, along: 9 });
      continue;
    }
    P.tube(SHOE, [[-0.07, 0.05, z], [0.03, 0.055, z * 1.08], [0.155, 0.04, z * 1.2]], [0.058, 0.06, 0.046], { ...o, along: 3, flat: 0.86 });
    P.tube(PANTS, [[-0.012, 0.09, z * 1.03], [-0.02, 0.27, z * 1.02], [0.018, 0.47, z * 0.98], [0.012, 0.66, z * 0.86], [0, 0.84, z * 0.6]], [0.066, 0.062, 0.062, 0.078, 0.09], { ...o, along: 7 });
  }
  const lean = pose.lean || 0;
  const at = (x, y, z) => [x + lean * (y - 0.85), y, z];
  P.tube(PANTS, [at(0, 0.8, 0), at(0, 0.9, 0)], [0.132, 0.128], { ...o, round: 12, along: 1, flat: 0.7 });
  /* a chest over a waist: wide at the shoulder, in at the belt, the hem
   * out over it. The hem stands clear of the legs all round, at six sides
   * as at fourteen, and is open below: a round end to it had both legs
   * through it, and it read as torn */
  P.tube(SHIRT, [at(0, 0.83, 0), at(0, 0.93, 0), at(0.012, 1.13, 0), at(0.012, 1.28, 0), at(-0.004, 1.385, 0), at(-0.012, 1.45, 0)], [0.17, 0.142, 0.16, 0.188, 0.172, 0.084], { round: 14, along: 9, flat: 0.66, caps: 0 });
  P.tube(SKIN, [at(-0.012, 1.4, 0), at(0.012, 1.51, 0)], [0.056, 0.05], { ...o, along: 1 });
  /* the collar, turned up */
  P.tube(SHIRT, [at(-0.014, 1.44, 0), at(-0.01, 1.486, 0)], [0.077, 0.07], { ...o, round: 12, along: 1, caps: 1, keep: true });
  const hx = 0.015 + lean * 0.75;
  /* a head with a jaw: narrow at the chin, wide at the cheek */
  P.tube(SKIN, [[hx + 0.018, 1.528, 0], [hx + 0.01, 1.575, 0], [hx + 0.004, 1.625, 0], [hx, 1.672, 0]], [0.058, 0.08, 0.091, 0.09], { round: 14, along: 5 });
  P.tube(SKIN, [[hx + 0.088, 1.632, 0], [hx + 0.108, 1.601, 0]], [0.01, 0.017], { round: 6, along: 1, caps: 2 });
  for (const s of lite ? [] : [-1, 1]) {
    P.tube(SKIN, [[hx - 0.004, 1.628, s * 0.09], [hx - 0.01, 1.598, s * 0.088]], [0.021, 0.014], { round: 6, along: 1, caps: 2 });
  }
  if (pose.cape) {
    /* a fringe under the hood */
    P.tube(HAIR, [[hx + 0.036, 1.69, -0.076], [hx + 0.066, 1.722, -0.024], [hx + 0.066, 1.72, 0.03], [hx + 0.036, 1.684, 0.078]], [0.02, 0.04, 0.038, 0.018], { round: 7, along: 5, keep: true });
  } else if (pose.cap) {
    /* far off and on Low an end is shut with a cone as tall as it is wide,
     * which on a wide one is a gnome's hat, so it comes in first */
    P.tube(HAIR, [[hx - 0.012, 1.65, 0], [hx - 0.014, 1.70, 0], ...(lite ? [[hx - 0.012, 1.745, 0], [hx - 0.012, 1.784, 0]] : [[hx - 0.012, 1.728, 0]])], lite ? [0.107, 0.103, 0.078, 0.012] : [0.107, 0.103, 0.082], { round: 14, along: 3 });
    P.tube(HAIR, [[hx + 0.05, 1.672, 0], [hx + 0.205, 1.648, 0]], [0.082, 0.062], { ...o, along: 2, flat: 0.16 });
    P.tube(HAIR, [[hx - 0.06, 1.55, 0], [hx - 0.065, 1.65, 0]], [0.066, 0.078], { ...o, along: 1 });
  } else {
    /* hair in locks that lie along the head, from the crown out: over the
     * brow from a parting, and down the back. Spikes that came up through the
     * head and stood off it were a cat's ears from a film's height, and their
     * ends came out of the crown as holes */
    P.tube(HAIR, [[hx - 0.034, 1.565, 0], [hx - 0.03, 1.665, 0], ...(lite ? [[hx - 0.012, 1.735, 0], [hx - 0.006, 1.785, 0]] : [[hx - 0.006, 1.712, 0]])], lite ? [0.08, 0.104, 0.088, 0.012] : [0.08, 0.104, 0.084], { round: 14, along: 4 });
    const on = (turn, up, k) => {
      const [a, e] = [turn * Math.PI / 180, up * Math.PI / 180];
      return [hx - 0.012 + 0.1 * k * Math.cos(e) * Math.cos(a), 1.7 + 0.09 * k * Math.sin(e), 0.1 * k * Math.cos(e) * Math.sin(a)];
    };
    const locks = [
      [100, 60, 78, 30, 58, -6, 0.034], [44, 72, 10, 48, -26, 6, 0.042], [62, 66, 42, 42, 14, 2, 0.038], [-170, 60, -168, 20, -166, -42, 0.046],
      [-50, 70, -52, 42, -62, 0, 0.04], [140, 60, 138, 20, 146, -44, 0.044], [-128, 60, -126, 20, -130, -46, 0.044],
    ];
    for (const [a0, e0, a1, e1, a2, e2, r] of lite ? locks.filter((_, k) => k % 3 === 1) : locks) {
      P.tube(HAIR, [on(a0, e0, 0.84), on(a1, e1, 0.92), on(a2, e2, 1.12)], [r * 0.8, r, 0.007], { round: 6, along: 4, caps: 1, keep: true });
    }
    for (const z of lite ? [] : [-1, 1]) {
      P.tube(HAIR, [[hx - 0.02, 1.64, z * 0.08], [hx - 0.034, 1.585, z * 0.098], [hx - 0.044, 1.55, z * 0.1]], [0.034, 0.026, 0.006], { round: 6, along: 3, caps: 1, keep: true });
    }
  }
  if (pose.cape) {
    cape(P, pose, lite);
  } else if (!low) {
    /* long hair, down the back and before each shoulder */
    P.tube(FALL, [[hx - 0.05, 1.68, 0], [hx - 0.1, 1.56, 0], [hx - 0.105, 1.38, 0.006]], [0.084, 0.088, 0.034], { round: lite ? 6 : 10, along: lite ? 2 : 5, caps: 1, keep: true });
    for (const s of [-1, 1]) {
      P.tube(FALL, [[hx + 0.012, 1.705, s * 0.062], [hx + 0.006, 1.6, s * 0.104], [hx - 0.004, 1.47, s * 0.108], [hx + 0.014, 1.35, s * 0.094]], [0.034, 0.03, 0.032, 0.007], { round: lite ? 4 : 7, along: lite ? 2 : 6, caps: 1, keep: true });
    }
  }
  /* the eyes, the brows and a shut mouth are the shader's (FACE, below) */
  if (pose.shout) {
    P.tube(0x4a1018, [[hx + 0.079, 1.556, -0.019], [hx + 0.086, 1.553, 0], [hx + 0.079, 1.556, 0.019]], [0.011, 0.018, 0.011], { round: 8, along: 4, keep: true });
    P.tube(0xe9e4d6, [[hx + 0.087, 1.564, -0.018], [hx + 0.094, 1.563, 0], [hx + 0.087, 1.564, 0.018]], 0.0065, { round: 6, along: 4 });
  }
  pose.arms.forEach((a, i) => {
    const s = i ? 1 : -1;
    const sh = at(0, 1.368, s * 0.168);
    const el = at(a.e[0], a.e[1], s * a.e[2]);
    const ha = at(a.h[0], a.h[1], s * a.h[2]);
    P.tube(pose.cape ? CAPE : SHIRT, [at(0, 1.4, s * 0.09), sh, [(sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, (sh[2] + el[2]) / 2 + s * 0.008], el], [0.06, 0.072, 0.06, 0.054], { ...o, along: 6 });
    P.tube(SKIN, [el, [(el[0] + ha[0]) / 2, (el[1] + ha[1]) / 2, (el[2] + ha[2]) / 2], ha], [0.042, 0.044, 0.031], { ...o, along: 3 });
    P.tube(SKIN, [ha, [ha[0] + (ha[0] - el[0]) * 0.22, ha[1] + (ha[1] - el[1]) * 0.22, ha[2] + (ha[2] - el[2]) * 0.22]], [0.043, 0.048], { ...o, along: 2 });
    if (a.hold === 'brolly') {
      brolly(P, ha, lite);
    } else if (a.hold === 'phone') {
      P.tube(PHONE, [[ha[0] + 0.05, ha[1] - 0.01, ha[2] - 0.05], [ha[0] + 0.05, ha[1] + 0.12, ha[2] - 0.05]], 0.05, { round: 4, along: 1, flat: 0.25 });
    } else if (a.hold === 'bell') {
      P.tube(BELL, [[ha[0], ha[1] + 0.05, ha[2]], [ha[0], ha[1] + 0.19, ha[2]]], [0.035, 0.075], { round: 10, along: 2 });
    } else if (a.hold === 'flag') {
      /* the pole, and the flag hung from it as three boards of a wave */
      P.tube(SHOE, [[ha[0], ha[1] - 0.08, ha[2]], [ha[0], ha[1] + 0.62, ha[2]]], 0.013, { round: 6, along: 1, keep: true });
      for (let k = 0; k < 3; k += 1) {
        P.add(block(0.16, 0.28 - 0.02 * k, 0.012, 0.003, SHIRT), [ha[0] - 0.075 - 0.145 * k, ha[1] + 0.46 - 0.012 * k, ha[2] + (k === 1 ? 0 : 0.018)], [0, k === 1 ? 0.24 : -0.24, 0]);
      }
    }
  });
  return P.bake();
}

/*
 * ONE OF A THRONG: the same person again in a hundred triangles or so, for the
 * banks and the stands behind the people at the tape, where there are hundreds
 * and none of them is ever a metre off. Round, and painted by the shader the
 * others are painted by: made of boxes, as they were, they were the first
 * thing a rider saw past the finish. `far` is for the stand across the square.
 */
/* how they cheer, [the left elbow and hand, the right]: both up, one fist and
 * the other arm bent, and wide open. A row of them all with both arms straight
 * up was one person ten times */
const UP = [
  [[[0.03, 1.55, 0.28], [0.05, 1.82, 0.23]], [[0.03, 1.55, 0.28], [0.05, 1.82, 0.23]]],
  [[[0.1, 1.2, 0.3], [0.2, 1.42, 0.25]], [[0.05, 1.56, 0.24], [0.1, 1.86, 0.2]]],
  [[[0.04, 1.46, 0.36], [0.07, 1.7, 0.47]], [[0.05, 1.5, 0.34], [0.12, 1.76, 0.4]]],
];
const CALM = [[0.05, 1.12, 0.22], [0.17, 1.08, 0.04]];
function onlooker(beat, far) {
  const P = new Parts();
  const k = far ? 5 : 7;
  for (const s of [-1, 1]) {
    P.tube(PANTS, [[0, -0.04, s * 0.1], [0.01, 0.45, s * 0.095], [0, 0.86, s * 0.06]], [0.066, 0.068, 0.092], { round: far ? 4 : 5, along: far ? 1 : 2, caps: 0 });
  }
  P.tube(SHIRT, [[0, 0.8, 0], [0.01, 1.12, 0], [0, 1.33, 0], [-0.01, 1.47, 0]], [0.16, 0.158, 0.192, 0.06], { round: k + 1, along: 3, flat: 0.68, caps: 0 });
  P.tube(SKIN, [[0.005, 1.42, 0], [0.018, 1.55, 0], [0.012, 1.68, 0]], [0.052, 0.074, 0.092], { round: k, along: 2, caps: 0 });
  P.tube(HAIR, [[-0.024, 1.58, 0], [-0.014, 1.68, 0], [-0.008, 1.76, 0]], [0.082, 0.107, 0.03], { round: k, along: 2, caps: 1 });
  for (const s of [-1, 1]) {
    const [e, h] = (beat ? UP[beat - 1][s > 0 ? 1 : 0] : CALM).map(([x, y, z]) => [x, y, s * z]);
    P.tube(SHIRT, [[0, 1.36, s * 0.13], e], [0.068, 0.056], { round: far ? 3 : 5, along: 1, caps: 0 });
    P.tube(SKIN, [e, h], [0.044, 0.046], { round: far ? 3 : 5, along: 1, caps: far ? 0 : 1 });
  }
  return P.bake();
}
/* A throng: `lots` is [{ far, at: [{ x, y, z, face, up }] }], a place each. Who
 * has their arms up jumps, a third of them at a time, while a rider is by. */
const NEAR_BY = 70;
function throngOf(lots, own, mat, group, low) {
  const shapes = new Map();
  const shape = (beat, far) => {
    const k = `${beat}${far}`;
    if (!shapes.has(k)) {
      shapes.set(k, onlooker(beat, far));
    }
    return shapes.get(k);
  };
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const meshes = [];
  for (const lot of lots) {
    const parts = [[], [], [], []];
    lot.at.forEach((p, i) => parts[p.up ? 1 + (i % 3) : 0].push(p));
    parts.forEach((at, beat) => {
      if (!at.length) {
        return;
      }
      const m = new THREE.InstancedMesh(shape(beat, Boolean(lot.far || low)), mat, at.length);
      m.name = 'crowd:throng';
      let [x, z] = [0, 0];
      at.forEach((p, i) => {
        const h = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1;
        const tall = 0.92 + 0.14 * ((h * 7) % 1);
        E.set(0, p.face + (h - 0.5) * 0.5, 0);
        M.compose(new THREE.Vector3(p.x, p.y, p.z), Q.setFromEuler(E), new THREE.Vector3(tall, tall, tall));
        m.setMatrixAt(i, M);
        m.setColorAt(i, own(Math.floor(h * SHIRTS.length)));
        x += p.x / at.length;
        z += p.z / at.length;
      });
      m.castShadow = false;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      m.boundingSphere.radius += 0.2;
      group.add(m);
      meshes.push({ m, x, z, beat });
    });
  }
  return {
    frame(riders, t) {
      for (const q of meshes) {
        if (q.beat) {
          const by = riders.some((r) => r.on && (r.x - q.x) ** 2 + (r.z - q.z) ** 2 < NEAR_BY * NEAR_BY);
          q.m.position.y = by ? 0.11 * Math.max(0, Math.sin(t * (7.4 + q.beat * 0.9) + q.beat * 2.1)) : 0;
        }
      }
    },
    dispose() {
      meshes.forEach((q) => q.m.dispose());
      shapes.forEach((g) => g.dispose());
    },
  };
}

const down = { e: [-0.03, 1.12, 0.225], h: [0.05, 0.9, 0.225] };
const aghast = { e: [0.17, 1.55, 0.29], h: [0.11, 1.745, 0.125] };
const POSES = [
  { arms: [down, { e: [0.04, 1.12, 0.21], h: [0.16, 1.02, 0.1] }] },
  /* a fist up, and the other arm bent beside it */
  { shout: true, cap: true, arms: [{ e: [0.11, 1.21, 0.31], h: [0.2, 1.45, 0.26] }, { e: [0.04, 1.53, 0.26], h: [0.09, 1.81, 0.21] }], lean: 0.04 },
  { arms: [down, { e: [0.12, 1.36, 0.23], h: [0.27, 1.55, 0.14], hold: 'phone' }] },
  { shout: true, arms: [{ e: [0.13, 1.17, 0.2], h: [0.27, 1.27, 0.05] }, { e: [0.13, 1.17, 0.2], h: [0.27, 1.27, 0.05] }], lean: 0.06 },
  { shout: true, cap: true, arms: [{ e: [0.1, 1.12, 0.24], h: [0.24, 1.0, 0.2] }, { e: [0.05, 1.5, 0.27], h: [0.1, 1.74, 0.22], hold: 'bell' }], lean: 0.12 },
  { shout: true, arms: [down, { e: [0.04, 1.53, 0.26], h: [0.06, 1.8, 0.24], hold: 'flag' }] },
  /* both hands to the head: somebody has come off in front of them */
  { shout: true, arms: [aghast, aghast], lean: 0.1 },
];
/* The same by number by number for a race in the rain, or a person would change
 * clothes when they cheered: the frame below goes between 0, 1 and 3. */
const under = { e: [0.1, 1.12, 0.22], h: [0.2, 1.3, 0.12], hold: 'brolly' };
const RAIN = [
  { cape: true, arms: [down, { e: [0.04, 1.12, 0.21], h: [0.16, 1.02, 0.1] }] },
  { cape: true, shout: true, arms: [{ e: [0.02, 1.5, 0.29], h: [0.03, 1.76, 0.25] }, { e: [0.02, 1.52, 0.29], h: [0.03, 1.78, 0.25] }] },
  POSES[2],
  { cape: true, shout: true, arms: [{ e: [0.13, 1.17, 0.2], h: [0.27, 1.27, 0.05] }, { e: [0.13, 1.17, 0.2], h: [0.27, 1.27, 0.05] }], lean: 0.06 },
  { arms: [down, under] },
  { shout: true, cap: true, arms: [{ e: [0.02, 1.52, 0.29], h: [0.06, 1.78, 0.27] }, under] },
  { cape: true, shout: true, arms: [aghast, aghast], lean: 0.1 },
];

/* who has long hair: the top of a draw out of one */
const LONG = `
#define LONG 0.56
`;
const DECL = `${LONG}vec3 dhPick( vec3 c, vec3 own, float h ) {
  if ( c.r > 0.98 && c.g > 0.98 && c.b > 0.98 ) return own;
  if ( c.r > 0.98 && c.b > 0.98 && c.g < 0.02 ) return own;
  if ( c.b > 0.98 && c.r < 0.02 ) return h < 0.4 ? vec3( 0.03, 0.045, 0.11 ) : ( h < 0.7 ? vec3( 0.29, 0.22, 0.14 ) : vec3( 0.05, 0.05, 0.06 ) );
  if ( c.g > 0.98 && c.r < 0.02 ) { float k = fract( h * 7.0 ); return k < 0.4 ? vec3( 0.018, 0.015, 0.022 ) : ( k < 0.65 ? vec3( 0.13, 0.05, 0.02 ) : ( k < 0.85 ? vec3( 0.5, 0.09, 0.07 ) : vec3( 0.72, 0.5, 0.16 ) ) ); }
  if ( c.r > 0.98 && c.g < 0.02 ) { float k = fract( h * 13.0 ); return k < 0.55 ? vec3( 0.84, 0.55, 0.36 ) : ( k < 0.8 ? vec3( 0.61, 0.33, 0.18 ) : vec3( 0.26, 0.12, 0.07 ) ); }
  return c;
}
`;

/*
 * THE FACE AND THE CLOTHES, a pixel at a time, off where the pixel is on the
 * person: two eyes with a light in them, brows, a mouth, a flush on the
 * cheek; a stripe, a band, an open jacket or a number on the shirt, the
 * hem and the collar turned, folds in the trousers, a shine on the hair. It
 * is no triangle, and it is why a hundred people are not one mannequin.
 */
const LOOK = `
  if ( vDhWho > 0.5 && vDhWho < 1.5 ) {
    /* the shirt */
    float k = fract( vDhOwn * 17.0 );
    vec3 c = diffuseColor.rgb;
    vec3 two = dot( c, vec3( 0.33 ) ) > 0.42 ? c * vec3( 0.22, 0.26, 0.42 ) : mix( c, vec3( 1.0, 0.95, 0.84 ), 0.82 );
    float front = step( 0.0, vDhL.x );
    float body = 1.0 - smoothstep( 0.168, 0.176, abs( vDhL.z ) );
    if ( k < 0.2 ) c = mix( c, two, dhAt( fract( vDhL.y * 8.5 ) - 0.55 ) );
    else if ( k < 0.36 ) c = mix( c, two, dhAt( vDhL.y - 1.13 ) * dhAt( 1.24 - vDhL.y ) );
    else if ( k < 0.54 ) c = mix( c, vec3( 0.86, 0.82, 0.74 ), front * dhAt( 0.05 - abs( vDhL.z ) ) * body );
    else if ( k < 0.68 ) c = mix( two, c, body );
    else if ( k < 0.82 ) c = mix( c, two, dhAt( 0.062 - length( vec2( vDhL.z, vDhL.y - 1.2 ) ) ) - dhAt( 0.034 - length( vec2( vDhL.z, vDhL.y - 1.2 ) ) ) * front );
    /* a belt's shadow under the hem, and creases drawn in ink: from the
     * armpits in, and pulled across the waist */
    c *= 1.0 - 0.45 * body * ( 1.0 - dhAt( vDhL.y - 0.8 ) );
    float az = abs( vDhL.z );
    float crease = dhPen( vDhL.y - 1.3 + ( az - 0.17 ) * ( az - 0.17 ) * 9.0 + az * 0.35, 0.005 ) * dhAt( az - 0.115 ) * body;
    crease = max( crease, dhPen( vDhL.y - 0.935 - 0.022 * sin( vDhL.z * 34.0 + vDhOwn * 40.0 ), 0.005 ) * dhAt( sin( vDhL.z * 17.0 + vDhOwn * 25.0 ) - 0.1 ) );
    crease = max( crease, dhPen( vDhL.y - 1.0 + vDhL.z * 0.55 * sign( vDhOwn - 0.5 ), 0.0045 ) * dhAt( 0.055 - abs( vDhL.z - 0.05 * sign( vDhOwn - 0.5 ) ) ) );
    c = mix( c, c * vec3( 0.1, 0.08, 0.13 ), crease );
    diffuseColor.rgb = c;
  } else if ( vDhWho > 1.5 && vDhWho < 2.5 && vDhL.y > 1.5 && abs( vDhL.z ) < 0.12 && vDhL.x < vDhHx + 0.14 ) {
    /* THE FACE, as a comic draws one: a heavy lid with the eye hung under it
     * and the iris cut by it, brows that mean something, the shade of the
     * fringe and of the jaw, and no line that is not one of those. Two round
     * whites with a dot in each were a puppet's. */
    vec2 p = vec2( abs( vDhL.z ), vDhL.y );
    float front = step( 0.045, vDhL.x - vDhHx );
    float lng = step( LONG, fract( vDhOwn * 41.0 ) );
    float mood = fract( vDhOwn * 53.0 );
    vec3 c = diffuseColor.rgb;
    vec3 shade = c * vec3( 0.66, 0.5, 0.56 );
    c = mix( c, shade, max( dhAt( 1.535 - p.y - p.x * 0.25 ), front * dhAt( p.y - 1.672 + 0.006 * sin( vDhL.z * 95.0 + vDhOwn * 30.0 ) ) ) );
    c = mix( c, c * vec3( 1.06, 0.76, 0.7 ), 0.4 * front * dhAt( 0.013 - length( ( p - vec2( 0.055, 1.594 ) ) * vec2( 1.0, 1.7 ) ) ) );
    float e = p.x - 0.035;
    float lid = 1.6375 - e * e * 17.0 + e * 0.06;
    float white = dhAt( 1.0 - length( vec2( e / 0.0185, ( p.y - 1.6265 ) / 0.0135 ) ) ) * dhAt( lid - p.y );
    c = mix( c, vec3( 0.95, 0.93, 0.9 ), front * white );
    vec2 i = vec2( vDhL.z - sign( vDhL.z ) * 0.034, vDhL.y - 1.6275 );
    vec3 iris = mood < 0.5 ? vec3( 0.16, 0.07, 0.035 ) : ( mood < 0.75 ? vec3( 0.07, 0.22, 0.4 ) : vec3( 0.09, 0.26, 0.13 ) );
    float r = length( i * vec2( 1.0, 0.8 ) );
    c = mix( c, mix( iris, vec3( 0.02, 0.015, 0.025 ), max( dhAt( 0.0052 - r ), dhAt( r - 0.0083 ) ) ), front * white * dhAt( 0.0102 - r ) );
    c = mix( c, vec3( 1.0 ), front * white * dhAt( 0.0031 - length( i - vec2( 0.0036, 0.0035 ) ) ) );
    float ink = dhPen( p.y - lid, 0.0027 + 0.0012 * lng ) * dhAt( 0.0205 + 0.004 * lng - abs( e - 0.002 * lng ) );
    ink = max( ink, 0.55 * dhPen( p.y - 1.6135 - e * e * 8.0, 0.0012 ) * dhAt( 0.009 - abs( e - 0.004 ) ) );
    ink = max( ink, dhAt( 0.0046 - 0.0016 * lng - abs( p.y - 1.6565 - e * mix( 0.42, -0.1, mood ) + e * e * 6.0 ) - max( 0.0, e ) * 0.12 ) * dhAt( 0.021 - abs( e ) ) );
    float bow = p.x * p.x * 15.0;
    /* a beard on some, one shape of it and never strokes, */
    float w = fract( vDhOwn * 29.0 );
    if ( w < 0.24 && lng < 0.5 ) c = mix( c, mix( diffuseColor.rgb, vec3( 0.05, 0.025, 0.02 ), 0.78 ), dhAt( 1.579 - p.y + max( 0.0, p.x - 0.03 ) * 1.1 ) * dhAt( p.y - 1.512 ) );
    /* a mouth shut and pleased, or a grin with teeth in it, */
    float grin = step( 0.55, mood ) * dhAt( 0.023 - p.x ) * dhAt( 1.5735 - p.y ) * dhAt( p.y - 1.557 - bow );
    c = mix( c, vec3( 0.95, 0.92, 0.87 ), front * grin );
    ink = max( ink, dhPen( p.y - ( mood < 0.55 ? 1.565 : 1.557 ) - bow, 0.0026 ) * dhAt( ( mood < 0.55 ? 0.027 : 0.0235 ) - p.x ) );
    ink = max( ink, step( 0.55, mood ) * dhPen( p.y - 1.5735, 0.0022 ) * dhAt( 0.0245 - p.x ) );
    c = mix( c, vec3( 0.03, 0.02, 0.03 ), front * ink );
    /* and on others the things people bring to a race: dark glasses, or a
     * scarf pulled up */
    if ( w > 0.24 && w < 0.44 ) {
      vec3 lens = mood < 0.34 ? vec3( 0.95, 0.36, 0.06 ) : ( mood < 0.67 ? vec3( 0.05, 0.3, 0.55 ) : vec3( 0.04, 0.035, 0.06 ) );
      lens = mix( lens, lens * 0.35, dhAt( 1.628 - p.y ) );
      lens = mix( lens, vec3( 0.92, 0.96, 1.0 ), dhAt( 0.0042 - abs( fract( ( vDhL.z * 1.0 - ( vDhL.y - 1.628 ) * 0.7 ) / 0.075 + 0.3 ) * 0.075 - 0.02 ) ) );
      float edge = 0.0185 - 0.09 * max( 0.0, 0.02 - p.x ) * step( p.y, 1.622 ) - abs( p.y - 1.629 );
      c = mix( c, mix( vec3( 0.02, 0.02, 0.03 ), lens, dhAt( edge - 0.0036 ) * front ), dhAt( edge ) * dhAt( vDhL.x - vDhHx ) );
    } else if ( w > 0.44 && w < 0.56 ) c = mix( c, dhScarf( vDhOwn, vDhL ), dhAt( 1.594 - p.y - p.x * 0.12 ) );
    diffuseColor.rgb = c;
  } else if ( vDhWho < 0.5 && abs( vDhL.z ) < 0.03 && vDhL.y > 1.53 && vDhL.y < 1.59 && vDhL.x > vDhHx + 0.06 ) {
    /* a mouth that shouts, under the scarf of who has one */
    float w = fract( vDhOwn * 29.0 );
    if ( w > 0.44 && w < 0.56 ) diffuseColor.rgb = dhScarf( vDhOwn, vDhL );
  } else if ( vDhWho > 2.5 && vDhWho < 3.5 ) {
    /* trousers: folds behind the knee and where they gather on the boot */
    float fold = dhPen( vDhL.y - 0.46 - vDhL.x * 0.7, 0.006 );
    fold = max( fold, dhPen( vDhL.y - 0.42 + vDhL.x * 0.5, 0.005 ) * step( vDhL.x, 0.02 ) );
    fold = max( fold, dhPen( vDhL.y - 0.155 - 0.016 * sin( vDhL.x * 60.0 + vDhL.z * 40.0 ), 0.006 ) );
    fold = max( fold, dhPen( vDhL.y - 0.79 + abs( vDhL.z ) * 0.8, 0.006 ) * step( 0.0, vDhL.x ) );
    diffuseColor.rgb *= 1.0 - 0.85 * fold;
  } else if ( vDhWho > 3.5 ) {
    /* hair, or a cap: the light round the crown */
    diffuseColor.rgb += ( diffuseColor.rgb * 0.7 + 0.035 ) * dhAt( 0.008 - abs( vDhL.y - 1.692 - 0.012 * sin( vDhL.z * 60.0 ) ) );
    diffuseColor.rgb *= 1.0 - 0.6 * dhPen( fract( vDhL.z * 21.0 + vDhL.x * 9.0 ) - 0.5, 0.07 ) * step( vDhL.y, 1.7 );
  }
`;

/*
 * `people` is [{ x, y, z, cheer }], `course` the line they watch. Returns
 * { group, frame(eye, riders, now, ahead), stats(), dispose() }: `riders` a list of
 * { on, x, z, show } the crowd warms to. In the `rain` they have come dressed for it.
 * `lots` are the throngs behind them (throngOf).
 */
export function buildCrowd(people, course, low = false, cap = MAX, rain = false, lots = []) {
  const poses = rain ? RAIN : POSES;
  const most = low ? MAX_LOW : cap;
  const reach = low ? 2 : 4;
  const group = new THREE.Group();
  group.name = 'crowd';
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function dhCrowd(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${DECL}
varying vec3 vDhL;
flat varying float vDhWho;
flat varying float vDhOwn;
flat varying float vDhHx;`)
      .replace('#include <color_vertex>', `
        vDhL = position;
        vDhOwn = 0.0;
        vDhHx = 0.015;
        vDhWho = color.r > 0.98 && color.g > 0.98 ? 1.0 : ( color.r > 0.98 && color.g < 0.02 && color.b < 0.02 ? 2.0 : ( color.b > 0.98 && color.r < 0.02 ? 3.0 : ( color.g > 0.98 && color.r < 0.02 ? 4.0 : 0.0 ) ) );
        #ifdef USE_INSTANCING
          vDhOwn = fract( instanceMatrix[ 3 ].x * 3.17 + instanceMatrix[ 3 ].z * 5.71 );
        #endif
        vColor = vec3( 1.0 );
        #ifdef USE_INSTANCING_COLOR
          vColor = dhPick( color, instanceColor, fract( instanceMatrix[ 3 ].x * 3.17 + instanceMatrix[ 3 ].z * 5.71 ) );
        #else
          vColor = color;
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          /* THEIR OWN BUILD: some broader, some slighter, and those with long
           * hair narrower at the shoulder */
          float lng = step( LONG, fract( vDhOwn * 41.0 ) );
          float low = 1.0 - smoothstep( 1.38, 1.5, position.y );
          transformed.z *= 1.0 + low * ( 0.2 * ( fract( vDhOwn * 23.0 ) - 0.5 ) - 0.09 * lng * smoothstep( 0.9, 1.2, position.y ) );
          transformed.x *= 1.0 + low * 0.26 * ( fract( vDhOwn * 23.0 ) - 0.5 ) * step( position.y, 1.36 );
          if ( color.g > 0.98 && color.r < 0.02 && color.b > 0.05 && lng < 0.5 ) transformed = vec3( 0.0, 1.64, 0.0 );
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${LONG}
varying vec3 vDhL;
flat varying float vDhWho;
flat varying float vDhOwn;
flat varying float vDhHx;
float dhAt( float v ) { float w = max( fwidth( v ), 1e-4 ) * 0.7; return smoothstep( -w, w, v ); }
/* a line, r either side of nought, gone where it would be under a pixel */
float dhPen( float v, float r ) { float w = max( fwidth( v ), 1e-4 ); return ( 1.0 - smoothstep( r - w * 0.5, r + w * 0.7, abs( v ) ) ) * min( 1.0, r * 2.5 / w ); }
/* a scarf's cloth: one of three, a pale band under its edge, two folds */
vec3 dhScarf( float own, vec3 l ) {
  float k = fract( own * 61.0 );
  vec3 c = k < 0.4 ? vec3( 0.04, 0.09, 0.2 ) : ( k < 0.7 ? vec3( 0.36, 0.05, 0.05 ) : vec3( 0.04, 0.2, 0.17 ) );
  float top = 1.594 - abs( l.z ) * 0.12 - l.y;
  c = mix( c, vec3( 0.86, 0.82, 0.72 ), dhAt( 0.0035 - abs( top - 0.011 ) ) );
  return c * ( 1.0 - 0.8 * max( dhPen( top - 0.0015, 0.0018 ), max( dhPen( top - 0.028 - l.z * 0.3, 0.002 ) * dhAt( l.z + 0.01 ), dhPen( top - 0.043 + l.z * 0.4, 0.002 ) * dhAt( 0.02 - l.z ) ) ) );
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${LOOK}`);
  };
  mat.customProgramCacheKey = () => 'dhCrowd';

  /* the first of each are drawn whole and stand close, the rest are the light
   * ones, past CLOSE; Low has only those */
  const geos = low ? poses.map((p) => person(p, true, true)) : [...poses.map((p) => person(p, false)), ...poses.map((p) => person(p, true))];
  const far = low ? 0 : POSES.length;
  const meshes = geos.map((g, k) => {
    const m = new THREE.InstancedMesh(g, mat, most);
    m.name = `crowd:${k}`;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);
    return m;
  });

  /* everybody's own: which way they face, their shirt, size and temper */
  const hash = (a, b, c) => {
    const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
    return v - Math.floor(v);
  };
  const own = (i) => (rain && i === 4 ? WET : SHIRTS[i]);
  const list = people.map((p) => {
    let best = Infinity;
    let face = 0;
    for (const q of course.points) {
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        /* a little up the course, where the next rider comes from */
        face = Math.atan2(-(dz - q.hz * 1.6), dx - q.hx * 1.6);
      }
    }
    const h = hash(p.x, p.z, 1);
    return {
      ...p, face: face + (hash(p.x, p.z, 2) - 0.5) * 0.5, h, size: 0.9 + 0.17 * hash(p.x, p.z, 3), shirt: own(Math.floor(hash(p.x, p.z, 4) * SHIRTS.length) % SHIRTS.length), pose: Math.floor(hash(p.x, p.z, 5) * 6),
    };
  });
  const throng = lots.length ? throngOf(lots, own, mat, group, low) : null;
  /* filed by 16 m squares, so the people near the camera are a few lists */
  const CELL = 16;
  const cells = new Map();
  for (const p of list) {
    const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    if (!cells.has(k)) {
      cells.set(k, []);
    }
    cells.get(k).push(p);
  }
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  const POS = new THREE.Vector3();
  const SC = new THREE.Vector3();
  const near = [];
  /* who is off along the tape (./runners.js), drawn by a mesh of their own */
  let gone = null;
  const counts = new Array(meshes.length).fill(0);
  const looked = new THREE.Vector3();
  let last = -Infinity;
  let shown = 0;
  return {
    group,
    list,
    mat,
    /* somebody is not where they stand, or everybody is again (null) */
    away(p) {
      gone = p;
      last = -Infinity;
    },
    poseOf: (k) => geos[k],
    frame(eye, riders, now, ahead) {
      if (now - last < TICK_MS && now >= last && ahead.dot(looked) > 0.92) {
        return;
      }
      last = now;
      looked.copy(ahead);
      const t = now / 1000;
      if (throng) {
        throng.frame(riders, t);
      }
      near.length = 0;
      const ci = Math.floor(eye.x / CELL);
      const cj = Math.floor(eye.z / CELL);
      /* nearest squares first, so the cap drops the far ones */
      for (let ring = 0; ring <= reach && near.length < most; ring += 1) {
        for (let i = -ring; i <= ring; i += 1) {
          for (let j = -ring; j <= ring; j += 1) {
            if (Math.max(Math.abs(i), Math.abs(j)) !== ring) {
              continue;
            }
            const c = cells.get(`${ci + i},${cj + j}`);
            if (c) {
              for (let k = 0; k < c.length && near.length < most; k += 1) {
                /* nobody behind the lens is sent to the card */
                const q = c[k];
                const qx = q.x - eye.x;
                const qy = q.y - eye.y;
                const qz = q.z - eye.z;
                if (qx * ahead.x + qy * ahead.y + qz * ahead.z > -0.34 * Math.sqrt(qx * qx + qy * qy + qz * qz) - 3) {
                  near.push(q);
                }
              }
            }
          }
        }
      }
      counts.fill(0);
      for (const p of near) {
        if (p === gone) {
          continue;
        }
        let heat = 0.18;
        let hurt = null;
        let wow = 0;
        for (let k = 0; k < riders.length; k += 1) {
          const r = riders[k];
          if (r.on) {
            const dx = r.x - p.x;
            const dz = r.z - p.z;
            const d2 = dx * dx + dz * dz;
            /* a rider is enough to jump for. A drift car is when it is
             * sideways: `show`, 0 to 1 */
            if (r.show === undefined ? d2 < 900 : d2 < 700 + 900 * r.show) {
              heat = Math.max(heat, r.show === undefined ? 1 - d2 / 1100 : (0.42 + 0.58 * r.show) * (1 - d2 / 2000));
            }
            /* SOMEBODY IS DOWN: nobody jumps for that. Their hands go to
             * their heads and they lean out to see, and when the rider is up
             * again the whole row goes up with them. */
            if (r.fell && d2 < SEEN) {
              hurt = r;
            }
            /* A TRICK, LANDED: everybody who saw it, behind the rider too,
             * and higher than for a rider who only comes by */
            if (r.wow && !r.fell && now - r.wow < WOW_MS && now >= r.wow && d2 < WOW_AT) {
              wow = Math.max(wow, 1 - (now - r.wow) / WOW_MS);
            }
          }
        }
        if (hurt || p.turned) {
          /* turned to it over half a second, and back to the track after */
          p.turned = hurt ? Math.min(1, (p.turned || 0) + 0.2) : Math.max(0, p.turned - 0.12);
          if (hurt) {
            const off = Math.atan2(-(hurt.z - p.z), hurt.x - p.x) - p.face;
            p.to = Math.max(-1.7, Math.min(1.7, Math.atan2(Math.sin(off), Math.cos(off))));
            heat = 0;
          }
        }
        if (wow && !hurt) {
          heat = Math.max(heat, 0.6 + 0.4 * wow);
        } else {
          wow = 0;
        }
        const ph = p.h * 40;
        const beat = Math.sin(t * (7 + 4 * p.h) + ph);
        const jump = (p.cheer || heat > 0.45 ? 1 : 0.15) * heat * (0.2 + 0.12 * wow) * (beat > 0 ? beat : 0);
        /* a pose changes with the beat: arms up on the jump */
        let pose = p.pose;
        if (heat > 0.4 && pose !== 2) {
          /* some have a fist up nearly all the time, some clap and punch the
           * air now and then, some only clap */
          pose = p.pose > 1 ? p.pose : (beat > (p.h < 0.4 ? -0.6 : (p.h < 0.75 ? 0.35 : 2)) ? 1 : 3);
        } else if (heat <= 0.4 && (pose === 1 || (pose === 5 && !rain)) && p.h > 0.35) {
          pose = 0;
        }
        if (gone && pose === 3) {
          /* their draw is made up for: nobody only claps meanwhile */
          pose = 1;
        }
        if (hurt && p.turned > 0.3 && p.h < 0.62) {
          pose = AGHAST;
        }
        const ex = p.x - eye.x;
        const ez = p.z - eye.z;
        if (ex * ex + ez * ez > CLOSE * CLOSE) {
          pose += far;
        }
        const m = meshes[pose];
        const at = counts[pose];
        counts[pose] += 1;
        E.set(0, p.face + (p.turned ? p.to * p.turned : 0), Math.sin(t * 2.1 + ph) * 0.03 + beat * 0.035 * heat);
        Q.setFromEuler(E);
        SC.set(p.size, p.size * (1 + (jump > 0.02 ? 0.03 : -0.015 * heat)), p.size);
        M.compose(POS.set(p.x, p.y + jump, p.z), Q, SC);
        m.setMatrixAt(at, M);
        m.setColorAt(at, p.shirt);
      }
      shown = near.length;
      for (let k = 0; k < meshes.length; k += 1) {
        const m = meshes[k];
        m.count = counts[k];
        m.visible = counts[k] > 0;
        if (counts[k]) {
          m.instanceMatrix.needsUpdate = true;
          m.instanceColor.needsUpdate = true;
        }
      }
    },
    stats: () => ({ people: list.length, shown, triangles: geos.map((g) => (g.index ? g.index.count : g.attributes.position.count) / 3) }),
    dispose() {
      for (const g of geos) {
        g.dispose();
      }
      if (throng) {
        throng.dispose();
      }
      for (const m of meshes) {
        m.dispose();
      }
      mat.dispose();
      group.removeFromParent();
    },
  };
}
