/*
 * surfer.js: somebody on a big wave board, drawn: the board, the straps, a
 * wetsuit with a vest over it, a face and hair, and the ski that tows them in.
 *
 * THE BOARD is the figure's ground: nose +x, up +y, the right rail +z, the
 * deck at nought. The surfer stands left foot forward, so on this wave they
 * face it, and everything they do is one of six shapes over the standing one:
 * low, over onto a rail, wound round, up in the air, on the rope, gone, and
 * with a hand on the board.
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
import { Parts, paint, block } from '../downhill/shape.js';

const C = {
  suit: 0x23242f, suit2: 0x34364a, skin: 0xf0b98c, dark: 0x17161d, white: 0xfff6e2, strap: 0x2b2b35, fin: 0x2b2b35, ski: 0xfff3dc, seat: 0x2a2a34,
};

/* Everybody there is: board, its stripe, vest, hair, skin. */
export const KITS = [
  { suit: 0xe04a30, board: 0xffc53d, stripe: 0xe8432e, vest: 0xfff0d2, hair: 0xffe08a, skin: 0xf0b98c },
  { suit: 0xa845c4, board: 0xff6f91, stripe: 0xfff3dc, vest: 0x16b8a6, hair: 0x2a2230, skin: 0xf6c9a4 },
  { suit: 0xff8f3a, board: 0x35c9b5, stripe: 0x1f2a52, vest: 0x26356e, hair: 0x5b2a86, skin: 0xc98a5e },
  { suit: 0xf2679f, board: 0xfff3dc, stripe: 0x2f6fe0, vest: 0x2f6fe0, hair: 0xd9482b, skin: 0xf0b98c },
  { suit: 0xf3c62f, board: 0x9b5de5, stripe: 0xffd23f, vest: 0x6a35b8, hair: 0x1f2230, skin: 0x8d5a3b },
  { suit: 0xf3eee0, board: 0xf15b2a, stripe: 0x23242f, vest: 0x2b2f4a, hair: 0x3fa7d6, skin: 0xf6c9a4 },
];

const THIGH = 0.45;
const SHIN = 0.45;
const UPPER = 0.29;
const FORE = 0.27;

function joint(a, b, la, lb, pole) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1e-4;
  const u = d.map((v) => v / L);
  const x = Math.min(la, (la * la - lb * lb + L * L) / (2 * L));
  const h = Math.sqrt(Math.max(0.0004, la * la - x * x));
  const k = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  const n = pole.map((v, i) => v - u[i] * k);
  const nl = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
  return a.map((v, i) => v + u[i] * x + (n[i] / nl) * h);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const add = (a, b) => a.map((v, i) => v + b[i]);

/* The board: a gun, long and pulled in at both ends, with its rocker. */
const LONG = 1.12;
function boardOf(kit, low) {
  const nu = low ? 12 : 26;
  const nv = low ? 6 : 12;
  const pos = [];
  const col = [];
  const idx = [];
  const base = new THREE.Color(kit.board);
  const strip = new THREE.Color(kit.stripe);
  const under = new THREE.Color(C.white);
  const half = (s) => 0.255 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), s > 0 ? 2.1 : 2.6)), s > 0 ? 0.72 : 0.6);
  const rock = (s) => (s > 0 ? 0.17 * s * s * s : 0.05 * s * s);
  for (const side of [1, -1]) {
    const at = pos.length / 3;
    for (let i = 0; i <= nu; i += 1) {
      const s = -1 + (2 * i) / nu;
      const w = half(s);
      for (let j = 0; j <= nv; j += 1) {
        const v = -1 + (2 * j) / nv;
        const thick = 0.034 * Math.sqrt(Math.max(0, 1 - v * v)) * (0.35 + 0.65 * (w / 0.255));
        pos.push(s * LONG, rock(s) - 0.036 + side * thick, v * w);
        const lane = Math.abs(v) < 0.16 || (s > 0.52 && s < 0.6) || (s > 0.66 && s < 0.7);
        const c = side < 0 ? (s > 0.35 ? strip : under) : (lane ? strip : base);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < nu; i += 1) {
      for (let j = 0; j < nv; j += 1) {
        const a = at + i * (nv + 1) + j;
        const b = a + nv + 1;
        if (side > 0) {
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        } else {
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/*
 * The figure in one pose { low, rail, wind, up, rope, gone, grab }, each 0 to 1
 * and rail and wind either way.
 */
function build(kit, pose, low) {
  const P = new Parts();
  const tube = (hex, pts, rad, o = {}) => P.tube(hex, pts, rad, low
    ? { ...o, round: Math.min(6, o.round || 6), along: Math.min(pts.length, o.along || 5), caps: 1 }
    : { round: 12, caps: 3, along: (pts.length - 1) * 4, ...o });
  /* which of the parts are what a surfer sees of themselves: the board
   * and the feet on it. An arm this near the lens is only ever part of one */
  const own = new Set();
  const seen = () => own.add(P.out.length - 1);
  P.add(boardOf(kit, low));
  seen();
  for (const [x, z, s] of [[-0.86, 0, 0.12], [-0.72, 0.13, 0.09], [-0.72, -0.13, 0.09]]) {
    const g = block(0.09, s, 0.012, 0.004, C.fin);
    P.add(g, [x, -0.07 - s / 2, z], [0, 0, 0.35]);
  }
  const {
    low: lo, rail: ra, wind: wi, up, rope, gone, grab,
  } = pose;
  /* the feet, in their straps, across the board */
  const foot = [[0.33, 0.035, 0.0], [-0.42, 0.03, 0.0]];
  const lift = up * 0.02;
  for (let i = 0; i < 2; i += 1) {
    const f = foot[i];
    const tw = i === 0 ? 0.45 : 0.12;
    const t = [Math.sin(tw), 0, Math.cos(tw)];
    tube(C.dark, [add(f, [-t[0] * 0.12, 0.012, -t[2] * 0.12]), add(f, [0, 0.03, 0]), add(f, [t[0] * 0.14, 0.012, t[2] * 0.14])], [0.045, 0.055, 0.04], { flat: 0.8, along: 5 });
    seen();
    tube(C.strap, [add(f, [-0.09, 0.0, 0.05]), add(f, [0, 0.085, 0.055]), add(f, [0.09, 0.0, 0.05])], 0.018, { along: 6, round: 6 });
    seen();
  }
  /* hips over the back foot, chest over the front, everything leaning into
   * the turn, wound round it, sat back on the rope, or flung out */
  const hipY = 0.72 - 0.3 * lo + 0.1 * up - 0.06 * rope - 0.05 * Math.abs(ra) - 0.1 * gone - 0.28 * grab;
  const hip = [-0.12 - 0.05 * lo - 0.22 * rope - 0.05 * up, hipY + lift, -0.1 + 0.24 * ra - 0.06 * lo + 0.05 * gone - 0.08 * grab];
  const bend = 0.32 + 0.24 * lo - 0.2 * rope + 0.1 * up;
  const chest = [hip[0] + 0.1 + 0.1 * lo + 0.03 * wi - 0.04 * rope, hip[1] + 0.47 - 0.13 * lo - 0.07 * Math.abs(ra) - 0.12 * grab, hip[2] + 0.1 + bend * 0.18 + 0.3 * ra + 0.05 * gone + 0.1 * grab];
  /* the chest faces the right rail, +z, and turns to the nose as it winds */
  const turn = 0.55 + 0.75 * wi + 0.7 * rope;
  const fx = Math.sin(turn);
  const fz = Math.cos(turn);
  const across = [fz, 0, -fx];
  const hips = [Math.cos(0.3 + 0.4 * wi), 0, -Math.sin(0.3 + 0.4 * wi)];
  for (let i = 0; i < 2; i += 1) {
    const s = i === 0 ? 1 : -1;
    const f = foot[i];
    const ankle = [f[0] - 0.01 * s, f[1] + 0.09, f[2] - 0.06];
    const h = add(hip, hips.map((v) => v * 0.115 * s));
    const knee = joint(h, ankle, THIGH, SHIN, [0.35 * s + 0.35, 0.25, 1.1 - 0.2 * lo]);
    tube(kit.suit, [ankle, mix(ankle, knee, 0.45), mix(ankle, knee, 0.95)], [0.05, 0.074, 0.074], { along: 7 });
    tube(kit.suit, [knee, mix(knee, h, 0.5), h], [0.077, 0.1, 0.122], { along: 8 });
    tube(kit.vest, [mix(knee, h, 0.3).map((v, k) => v + (k === 2 ? 0.026 : 0)), mix(knee, h, 0.78).map((v, k) => v + (k === 2 ? 0.026 : 0))], [0.074, 0.09], { along: 4 });
    tube(C.suit2, [mix(ankle, knee, 0.86), knee, mix(knee, h, 0.12)].map((q) => add(q, [0, 0, 0.018])), [0.06, 0.074, 0.066], { along: 5 });
  }
  /* the back: the suit under, the vest over it with its two buckles */
  tube(kit.suit, [add(hip, [0, -0.05, 0]), add(hip, [0, 0.07, 0])], [0.135, 0.15], { round: 16, along: 3, flat: 0.86 });
  const mid = add(mix(hip, chest, 0.5), [0, 0.0, -0.035]);
  tube(kit.suit, [add(hip, [0, 0.05, 0]), mid, chest, add(chest, [0, 0.09, 0.02])], [0.148, 0.15, 0.172, 0.105], { round: 18, along: 12, flat: 0.78 });
  tube(kit.vest, [mix(hip, mid, 0.5), mid, mix(mid, chest, 0.6), add(chest, [0, 0.03, 0.005])], [0.162, 0.168, 0.186, 0.17], { round: 18, along: 9, flat: 0.8 });
  for (const q of [0.35, 0.72]) {
    const c = mix(mid, chest, q);
    tube(C.dark, [add(c, across.map((v) => v * -0.02)), add(c, across.map((v) => v * 0.02))], [0.196, 0.196], { round: 18, along: 1, flat: 0.8, caps: 1 });
  }
  /* the arms: the front one shows the way, the back one keeps the balance;
   * on the rope both have the handle; in the air and going they are flung */
  const free = 1 - rope;
  for (let i = 0; i < 2; i += 1) {
    const s = i === 0 ? 1 : -1;
    const sh = add(chest, [across[0] * 0.2 * s, 0.045, across[2] * 0.2 * s]);
    let hand = i === 0
      ? [chest[0] + 0.46 + 0.05 * lo, chest[1] - 0.12 + 0.12 * lo - 0.15 * ra, chest[2] + 0.16 + 0.12 * ra + 0.1 * wi]
      : [chest[0] - 0.42 - 0.02 * lo, chest[1] + 0.02 + 0.12 * Math.max(0, -ra) - 0.3 * Math.max(0, ra) - 0.04 * lo, chest[2] + 0.02 + 0.34 * Math.max(0, ra) - 0.2 * Math.max(0, -ra) + 0.26 * lo - 0.18 * wi];
    const flung = i === 0 ? [chest[0] + 0.34, chest[1] + 0.42, chest[2] - 0.12] : [chest[0] - 0.36, chest[1] + 0.44, chest[2] + 0.06];
    hand = mix(hand, flung, Math.max(up * 0.8, gone));
    hand = mix(hand, [chest[0] + 0.46, chest[1] - 0.12, chest[2] + 0.02 - s * 0.09], rope);
    /* the back hand to the rail between the feet, the front one to the sky */
    hand = mix(hand, i === 0 ? [chest[0] + 0.3, chest[1] + 0.5, chest[2] - 0.2] : [0.0, 0.05, 0.27], grab);
    const wrist = mix(sh, hand, 0.93);
    const el = joint(sh, wrist, UPPER, FORE, [0.05 * s, -0.75, -0.4 * free]);
    tube(kit.suit, [add(sh, across.map((v) => v * -0.07 * s)), sh, mix(sh, el, 0.55), el], [0.088, 0.084, 0.066, 0.058], { along: 9 });
    tube(kit.suit, [el, mix(el, wrist, 0.45), wrist], [0.058, 0.053, 0.036], { along: 6 });
    tube(kit.vest, [mix(sh, el, 0.35), mix(sh, el, 0.6)], [0.076, 0.069], { along: 2 });
    /* a palm and the fingers held open together */
    const d = mix([0, 0, 0], add(hand, wrist.map((v) => -v)), 1 / Math.max(0.01, Math.hypot(hand[0] - wrist[0], hand[1] - wrist[1], hand[2] - wrist[2])));
    tube(kit.skin, [wrist, add(wrist, d.map((v) => v * 0.07)), add(wrist, d.map((v) => v * 0.15))], [0.036, 0.048, 0.024], { along: 5, flat: 0.6 });
  }
  /* the head: chin over the front shoulder, looking down the line */
  const nk = add(chest, [0.01, 0.1, 0.02]);
  const hc = add(chest, [0.07 + 0.03 * lo, 0.265 - 0.03 * lo, 0.05 + 0.02 * ra]);
  tube(kit.skin, [nk, mix(nk, hc, 0.6)], [0.056, 0.052], { along: 2 });
  tube(kit.skin, [add(hc, [0.012, -0.075, 0.012]), hc, add(hc, [-0.008, 0.05, -0.004])], [0.066, 0.108, 0.1], { round: 16, along: 6, caps: low ? 1 : 4 });
  /* the face, to +x and a little round to the wave: eyes a comic can see
   * from a boat, brows, a mouth set hard */
  const face = [0.96, 0, 0.28];
  const side = [-0.28, 0, 0.96];
  const on = (a, b, c) => add(hc, [face[0] * a + side[0] * b, c, face[2] * a + side[2] * b]);
  if (!low) {
    for (const s of [-1, 1]) {
      tube(C.white, [on(0.094, s * 0.024, 0.012), on(0.086, s * 0.058, 0.014)], 0.021, { along: 2, round: 8 });
      tube(C.dark, [on(0.107, s * 0.034, 0.02), on(0.107, s * 0.037, 0.003)], 0.0125, { along: 2, round: 7 });
      tube(kit.hair, [on(0.106, s * 0.018, 0.036), on(0.088, s * 0.066, 0.048)], 0.0085, { along: 2, round: 6 });
    }
    tube(C.dark, [on(0.095, -0.022, -0.052), on(0.1, 0.0, -0.056), on(0.095, 0.02, -0.049)], 0.006, { along: 3, round: 5 });
    tube(kit.skin, [on(0.104, 0, 0.0), on(0.124, 0, -0.017)], [0.012, 0.016], { along: 2, round: 6 });
  }
  /* hair in locks, blown back by the speed */
  tube(kit.hair, [on(0.045, 0, 0.082), add(hc, [-0.02, 0.07, -0.005]), on(-0.078, 0, 0.0), on(-0.07, 0, -0.05)], [0.07, 0.108, 0.09, 0.05], { round: 14, along: 8 });
  const locks = low ? 4 : 9;
  for (let k = 0; k < locks; k += 1) {
    const q = locks === 1 ? 0 : (k / (locks - 1)) * 2 - 1;
    const y = 0.09 - 0.07 * q * q;
    tube(kit.hair, [on(0.05 - 0.05 * Math.abs(q), q * 0.085, y), on(-0.05, q * 0.112, y + 0.03 - 0.02 * Math.abs(q)), on(-0.17 - 0.035 * (k % 3), q * 0.12, y + 0.005 - 0.045 * (k % 2))], [0.032, 0.036, 0.004], { along: 5, round: 7 });
  }
  /* the corners of each part, in the order they are baked */
  const runs = [];
  let at = 0;
  P.out.forEach(({ geometry: q }, i) => {
    const n = q.index ? q.index.count : q.attributes.position.count;
    if (own.has(i)) {
      runs.push([at, n]);
    }
    at += n;
  });
  const g = P.bake();
  g.userData.own = runs;
  return g;
}

const STAND = {
  low: 0, rail: 0, wind: 0, up: 0, rope: 0, gone: 0, grab: 0,
};
/* The shapes, in the order morphTargetInfluences has them. */
export const SHAPES = ['low', 'rail', 'wind', 'up', 'rope', 'gone', 'grab'];

export function surferGeometry(kit, low) {
  const g = build(kit, STAND, low);
  const pos = [];
  const nor = [];
  const less = (a, b, k) => {
    const out = new Float32Array(a.array.length);
    for (let i = 0; i < out.length; i += 1) {
      out[i] = (a.array[i] - b.array[i]) * k;
    }
    return new THREE.BufferAttribute(out, 3);
  };
  for (const name of SHAPES) {
    /* rail and wind go both ways: half the way from one to the other */
    const both = name === 'rail' || name === 'wind';
    const a = build(kit, { ...STAND, [name]: 1 }, low);
    const b = both ? build(kit, { ...STAND, [name]: -1 }, low) : g;
    pos.push(less(a.attributes.position, b.attributes.position, both ? 0.5 : 1));
    nor.push(less(a.attributes.normal, b.attributes.normal, both ? 0.5 : 1));
    a.dispose();
    if (both) {
      b.dispose();
    }
  }
  g.morphAttributes.position = pos;
  g.morphAttributes.normal = nor;
  g.morphTargetsRelative = true;
  g.computeBoundingSphere();
  return g;
}

/*
 * The same figure with only what its own eyes see of it: no copy, the same
 * corners and shapes with a shorter list of triangles over them.
 */
export function ownEyes(g) {
  const own = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    own.setAttribute(name, a);
  }
  own.morphAttributes = g.morphAttributes;
  own.morphTargetsRelative = true;
  const idx = [];
  for (const [at, n] of g.userData.own) {
    for (let i = at; i < at + n; i += 1) {
      idx.push(g.index ? g.index.getX(i) : i);
    }
  }
  own.setIndex(idx);
  own.boundingSphere = g.boundingSphere;
  return own;
}

/* The ski and its driver, looking back over a shoulder: nose +x, the water
 * at nought. */
export function skiGeometry(low) {
  const P = new Parts();
  const tube = (hex, pts, rad, o = {}) => P.tube(hex, pts, rad, low
    ? { ...o, round: Math.min(7, o.round || 7), along: Math.min(pts.length, o.along || 4), caps: 1 }
    : { round: 14, caps: 3, along: (pts.length - 1) * 4, ...o });
  tube(C.ski, [[-1.35, 0.16, 0], [-0.4, 0.13, 0], [0.7, 0.17, 0], [1.5, 0.42, 0]], [0.4, 0.5, 0.46, 0.12], { flat: 0.5, round: 18 });
  tube(0xe8432e, [[-1.3, 0.34, 0], [-0.3, 0.36, 0], [0.7, 0.42, 0], [1.42, 0.5, 0]], [0.36, 0.45, 0.4, 0.09], { flat: 0.36, round: 18 });
  tube(0xffc53d, [[0.0, 0.52, 0], [0.55, 0.62, 0], [1.1, 0.54, 0]], [0.2, 0.26, 0.12], { flat: 0.6 });
  tube(C.seat, [[-1.0, 0.56, 0], [-0.3, 0.64, 0], [0.2, 0.66, 0]], [0.17, 0.2, 0.15], { flat: 0.7 });
  tube(C.seat, [[0.42, 0.7, 0], [0.32, 0.92, 0]], [0.08, 0.06], { along: 2 });
  tube(C.seat, [[0.28, 0.94, -0.34], [0.34, 0.95, 0], [0.28, 0.94, 0.34]], 0.028, { along: 6 });
  /* the sled behind it */
  tube(0x2b2b35, [[-1.3, 0.12, 0], [-2.5, 0.1, 0]], [0.36, 0.34], { flat: 0.24 });
  const hip = [-0.32, 0.86, 0];
  const chest = [-0.12, 1.33, 0.02];
  for (const s of [-1, 1]) {
    const foot = [0.02, 0.36, s * 0.36];
    const knee = joint([hip[0], hip[1], s * 0.1], foot, 0.44, 0.44, [1, 0.5, s]);
    tube(C.suit, [foot, knee], [0.055, 0.08]);
    tube(C.suit, [knee, [hip[0], hip[1], s * 0.1]], [0.08, 0.115]);
    const sh = [chest[0], chest[1] + 0.05, s * 0.2];
    const hand = [0.28, 0.97, s * 0.3];
    const el = joint(sh, hand, 0.29, 0.27, [-0.3, -0.8, s]);
    tube(C.suit, [sh, el], [0.085, 0.06]);
    tube(C.suit, [el, hand], [0.058, 0.042]);
  }
  tube(C.suit, [hip, chest], [0.15, 0.16], { flat: 0.8 });
  tube(0xffd23f, [mix(hip, chest, 0.2), chest], [0.17, 0.19], { flat: 0.82 });
  const hc = [chest[0] + 0.02, chest[1] + 0.3, chest[2]];
  tube(C.skin, [[hc[0], hc[1] - 0.17, 0], hc], [0.055, 0.1]);
  tube(0xe8432e, [[hc[0] - 0.02, hc[1] + 0.01, 0], [hc[0] - 0.01, hc[1] + 0.06, 0]], [0.118, 0.1]);
  tube(C.dark, [[hc[0] - 0.03, hc[1], -0.09], [hc[0] - 0.105, hc[1], 0], [hc[0] - 0.03, hc[1], 0.09]], 0.03, { along: 6 });
  const g = P.bake();
  void paint;
  return g;
}
