/*
 * surfer.js: somebody on a big wave board, drawn: the board, the straps, a
 * wetsuit with a vest over it, a face and hair, and the ski that tows them in.
 *
 * THE BOARD is the figure's ground: nose +x, up +y, the right rail +z, the
 * deck at nought. The surfer stands left foot forward, so on this wave they
 * face it.
 *
 * They are made once, half bent, with every corner hung on the one or two bones
 * it goes with (./body.js); how they stand is the bones' and is worked out as
 * they surf (./moves.js). Every part is rings laid along a line whose way round
 * is said and never worked out.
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
import { Parts } from '../downhill/shape.js';
import {
  ARCH, BELLY, BOARD as DECK_BONE, FEET, FINGERS, FOOT, FORES, frameOf, HANDS, HEAD as SKULL, HIPS, LOCKS, MADE, NECK, PELVIS, REST as FRAMES, RIBS, SHINS, SHUT, STAND, THIGHS, TIPS, TOES, TURN, UPPERS, WRISTS,
} from './body.js';

const C = {
  suit: 0x23242f, skin: 0xf0b98c, dark: 0x17161d, ski: 0xfff3dc, seat: 0x2a2a34,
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

/* The paints a figure is in, by number, so one figure does for every kit. */
const SUIT = 0;
const VEST = 1;
const BOARD = 2;
const STRIPE = 3;
const HAIR = 4;
const SKIN = 5;
const DARK = 6;
const WHITE = 7;
const PANEL = 8;
const LIP = 9;
const paintsOf = (kit) => [
  kit.suit, kit.vest, kit.board, kit.stripe, kit.hair, kit.skin, 0x1b1a24, 0xfff6e2, 0x2b2d3f, 0x9c3b34,
].map((h) => new THREE.Color(h));

export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const l = Math.sqrt(dot(a, a)) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/* `a` with whatever of it lies along `n` taken out */
export const square = (a, n) => unit(add(a, n, -dot(a, n)));

export function joint(a, b, la, lb, pole) {
  const d = sub(b, a);
  const L = Math.sqrt(dot(d, d)) || 1e-4;
  const u = [d[0] / L, d[1] / L, d[2] / L];
  const x = Math.min(la, (la * la - lb * lb + L * L) / (2 * L));
  const h = Math.sqrt(Math.max(0.0004, la * la - x * x));
  return add(add(a, u, x), square(pole, u), h);
}

/* Which list of triangles a part is in: the board and its straps are the first
 * of them, so that it can be drawn without them, or them without it, when they
 * have come off it; then their hips and all four limbs, which is what a surfer
 * sees of themselves; and then their back, chest and head, which from in there
 * are only ever in the way. So the one figure is drawn from outside or
 * from in its own head by how far down its list the card is sent. */
const DECK = 0;
const OWN = 1;
const REST = 2;
const HEADS = 3;
/* And what is on their own hands that nobody else is near enough to see: first
 * in the list, and left off the front of it for everybody but themselves. */
const CLOSE = 4;

/*
 * A body's corners as they are made. A `loft` is rings of `round` corners
 * along a line, each { c, a, b, w, f, k }: a middle, the way across and the way
 * out in front, half its width, and how deep it is in front and behind. What
 * colour each patch is is asked of `ink`, and a colour ends where it ends:
 * its edge is the edge of a patch and not a smear between two corners.
 */
export class Body {
  constructor() {
    this.p = [];
    this.tris = [[], [], [], [], []];
    /* what each corner hangs on: a bone, another, and how much on that one */
    this.on = [];
    /* the same of a whole ring, for whatever is being laid */
    this.hang = () => [DECK_BONE, DECK_BONE, 0];
  }

  /* All of what is laid next on the one bone. */
  hold(bone) {
    this.hang = () => [bone, bone, 0];
  }

  loft(rings, round, ink, part = REST, ends = 0) {
    const { p } = this;
    const base = p.length / 3;
    for (const [i, r] of rings.entries()) {
      const on = this.hang(i);
      for (let j = 0; j < round; j += 1) {
        const t = (j / round) * Math.PI * 2;
        const x = Math.cos(t) * r.w;
        const s = Math.sin(t);
        const y = s * (s > 0 ? r.f : r.k);
        p.push(r.c[0] + r.a[0] * x + r.b[0] * y, r.c[1] + r.a[1] * x + r.b[1] * y, r.c[2] + r.a[2] * x + r.b[2] * y);
        this.on.push(...on);
      }
    }
    const hue = typeof ink === 'number' ? () => ink : ink;
    const at = typeof part === 'number' ? () => part : part;
    for (let i = 0; i + 1 < rings.length; i += 1) {
      const out = this.tris[at(i)];
      for (let j = 0; j < round; j += 1) {
        const h = hue(i, (j + 0.5) / round, j);
        const n = (j + 1) % round;
        const a = base + i * round + j;
        const b = base + i * round + n;
        out.push(a, b, a + round, h, a + round, b, b + round, h);
      }
    }
    for (const end of [1, 2]) {
      if (ends & end) {
        const i = end === 1 ? 0 : rings.length - 1;
        const out = this.tris[at(end === 1 ? 0 : i - 1)];
        const h = hue(end === 1 ? 0 : i - 1, 0.25, 0);
        const m = p.length / 3;
        p.push(...rings[i].c);
        this.on.push(...this.hang(i));
        for (let j = 0; j < round; j += 1) {
          const a = base + i * round + j;
          const b = base + i * round + ((j + 1) % round);
          if (end === 1) {
            out.push(m, b, a, h);
          } else {
            out.push(m, a, b, h);
          }
        }
      }
    }
  }

  /* The way each corner faces, from the triangles that meet at it. */
  facing() {
    const { p } = this;
    const n = new Float32Array(p.length);
    for (const list of this.tris) {
      for (let q = 0; q < list.length; q += 4) {
        const a = list[q] * 3;
        const b = list[q + 1] * 3;
        const c = list[q + 2] * 3;
        const ux = p[b] - p[a];
        const uy = p[b + 1] - p[a + 1];
        const uz = p[b + 2] - p[a + 2];
        const vx = p[c] - p[a];
        const vy = p[c + 1] - p[a + 1];
        const vz = p[c + 2] - p[a + 2];
        const x = uy * vz - uz * vy;
        const y = uz * vx - ux * vz;
        const z = ux * vy - uy * vx;
        for (const o of [a, b, c]) {
          n[o] += x;
          n[o + 1] += y;
          n[o + 2] += z;
        }
      }
    }
    for (let i = 0; i < n.length; i += 3) {
      const l = Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1;
      n[i] /= l;
      n[i + 1] /= l;
      n[i + 2] /= l;
    }
    return n;
  }
}

/* A limb bent once: from `A` by `J` to `E`, `a` the way its hinge lies. `prof`
 * is [how far along, half its width, its depth in front, its depth behind], one
 * at the joint and two at the far end. */
export function limb(B, A, J, E, a, prof, round, ink, part, ends) {
  const u = unit(sub(J, A));
  const v = unit(sub(E, J));
  const la = Math.sqrt(dot(sub(J, A), sub(J, A)));
  const lb = Math.sqrt(dot(sub(E, J), sub(E, J)));
  const R = 0.2;
  const rings = prof.map(([s, w, f, k]) => {
    let c;
    let t;
    if (s < 1 - R) {
      c = add(A, sub(J, A), s);
      t = u;
    } else if (s > 1 + R) {
      c = add(J, sub(E, J), s - 1);
      t = v;
    } else {
      const q = (s - 1 + R) / (2 * R);
      const c0 = add(J, u, -R * la);
      const c1 = add(J, v, R * lb);
      c = mix(mix(c0, J, q), mix(J, c1, q), q);
      t = unit(mix(u, v, q));
    }
    const side = square(a, t);
    return {
      c, a: side, b: cross(t, side), w, f, k: k === undefined ? f : k,
    };
  });
  B.loft(rings, round, ink, part, ends);
}

const soft = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* A strand, a finger or a strap: rings along a bent line, `b` the way its
 * flat side faces. */
export function strand(B, pts, b, rad, round, ink, part, ends = 0, flat = 1) {
  const n = pts.length;
  B.loft(pts.map((c, i) => {
    const t = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    const f = square(b, t);
    return {
      c, a: cross(f, t), b: f, w: rad[i], f: rad[i] * flat, k: rad[i] * flat,
    };
  }), round, ink, part, ends);
}

/* ---------------------------------------------------------------- */
/* The board                                                         */
/* ---------------------------------------------------------------- */

/* A gun: long and pulled in at both ends, with its rocker. */
const LONG = 1.16;
const HALF = 0.262;
function boardOf(B, low) {
  const n = low ? 12 : 24;
  const round = low ? 10 : 20;
  const half = (s) => HALF * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), s > 0 ? 2.1 : 2.6)), s > 0 ? 0.72 : 0.6);
  const rock = (s) => (s > 0 ? 0.18 * s * s * s : 0.05 * s * s);
  const at = Array.from({ length: n + 1 }, (_, i) => Math.sin((((i / n) * 2 - 1) * Math.PI) / 2) * 0.35 + ((i / n) * 2 - 1) * 0.65);
  B.loft(at.map((s) => {
    const w = Math.max(0.004, half(s));
    const thick = 0.008 + 0.03 * (w / HALF);
    return {
      c: [s * LONG, rock(s) - 0.034, 0], a: [0, 0, -1], b: [0, 1, 0], w, f: thick * 0.95, k: thick,
    };
  }), round, (i, u) => {
    const s = (at[i] + at[i + 1]) / 2;
    const v = Math.abs(Math.cos(u * Math.PI * 2));
    if (u > 0.5) {
      /* its bottom, which the sky sees when it leaves the water */
      return s > 0.42 || (s > -0.1 && s < 0.08) ? STRIPE : WHITE;
    }
    if (s < -0.24 && s > -0.62) {
      return v < 0.84 ? PANEL : BOARD;
    }
    if (s > 0.74 || (s > 0.54 && s < 0.64)) {
      return STRIPE;
    }
    return v < 0.2 ? STRIPE : BOARD;
  }, DECK);
  for (const [x, z, h] of [[-0.9, 0, 0.13], [-0.74, 0.14, 0.1], [-0.74, -0.14, 0.1]]) {
    const y = rock(x / LONG) - 0.05;
    B.loft([[0, 0.066, 0.008], [0.55, 0.05, 0.006], [1, 0.012, 0.003]].map(([q, w, f]) => ({
      c: [x - 0.07 * q * q, y - h * q, z], a: [0, 0, -1], b: [1, 0, 0], w: f, f: w, k: w,
    })), 6, STRIPE, DECK, 2);
  }
}

/* ---------------------------------------------------------------- */
/* The figure                                                        */
/* ---------------------------------------------------------------- */

/* up the body from the hips, in hip to chest lengths: half its width, its
 * depth in front, its depth behind; and the vest stands off it from VEST0 */
const TRUNK = [
  [-0.32, 0.05, 0.05, 0.05], [-0.2, 0.11, 0.076, 0.084], [-0.02, 0.15, 0.096, 0.112], [0.16, 0.144, 0.096, 0.102],
  [0.34, 0.131, 0.098, 0.09], [0.341, 0.147, 0.117, 0.108], [0.4, 0.151, 0.121, 0.111], [0.47, 0.155, 0.125, 0.113], [0.62, 0.167, 0.136, 0.119], [0.69, 0.174, 0.141, 0.123],
  [0.86, 0.19, 0.149, 0.132], [1.04, 0.199, 0.142, 0.14], [1.17, 0.188, 0.12, 0.136], [1.27, 0.153, 0.096, 0.12], [1.35, 0.112, 0.077, 0.1], [1.351, 0.098, 0.068, 0.089], [1.42, 0.071, 0.06, 0.071], [1.62, 0.056, 0.052, 0.058],
];
const LOW_TRUNK = [0, 2, 4, 5, 7, 10, 11, 12, 14, 15, 17];

const LEG = [
  [-0.14, 0.03, 0.03, 0.03], [-0.02, 0.092, 0.092, 0.1], [0.14, 0.101, 0.106, 0.112], [0.34, 0.095, 0.102, 0.101], [0.56, 0.085, 0.09, 0.086], [0.76, 0.073, 0.078, 0.071],
  [0.86, 0.069, 0.076, 0.062], [0.95, 0.067, 0.082, 0.056], [1.05, 0.065, 0.082, 0.054], [1.14, 0.06, 0.068, 0.058], [1.28, 0.062, 0.05, 0.078], [1.45, 0.059, 0.046, 0.078], [1.64, 0.047, 0.041, 0.058], [1.84, 0.037, 0.036, 0.042], [1.95, 0.036, 0.036, 0.041], [1.951, 0.03, 0.03, 0.034], [2.04, 0.032, 0.032, 0.036],
];
/* BOARD SHORTS over the suit, loose, to half way down the thigh. A suit alone
 * was one round red ball from behind, which is what somebody riding looks at
 * all day. On Low they are the leg itself, stood out, and cost it nothing. */
const SHORTS = [
  [-0.12, 0.05, 0.05, 0.05], [-0.03, 0.107, 0.104, 0.112], [0.12, 0.122, 0.122, 0.13], [0.32, 0.12, 0.122, 0.126], [0.48, 0.124, 0.127, 0.128], [0.55, 0.13, 0.133, 0.134], [0.551, 0.121, 0.124, 0.125], [0.47, 0.1, 0.104, 0.103],
];
const LOW_LEG = [[-0.12, 0.05, 0.05, 0.05], [-0.03, 0.107, 0.104, 0.112], [0.55, 0.126, 0.13, 0.13], [0.551, 0.086, 0.091, 0.087], ...[7, 8, 10, 12, 13, 16].map((i) => LEG[i])];

const SLEEVE = [
  [-0.24, 0.024, 0.024, 0.024], [-0.15, 0.054, 0.054, 0.05], [0.02, 0.077, 0.077, 0.071], [0.2, 0.077, 0.077, 0.071], [0.36, 0.064, 0.066, 0.064], [0.37, 0.058, 0.06, 0.058], [0.55, 0.056, 0.06, 0.057], [0.8, 0.048, 0.049, 0.05],
  [0.93, 0.045, 0.044, 0.05], [1, 0.046, 0.042, 0.053], [1.07, 0.048, 0.043, 0.052], [1.22, 0.052, 0.047, 0.048], [1.4, 0.05, 0.045, 0.045], [1.66, 0.041, 0.036, 0.037], [1.86, 0.035, 0.029, 0.03], [1.861, 0.029, 0.023, 0.024], [2, 0.027, 0.021, 0.022],
];
const LOW_SLEEVE = [0, 1, 3, 4, 6, 9, 11, 13, 14, 16];

/* up the head from under the chin: how high, how far forward its middle is,
 * half its width, its depth in front, its depth behind */
const HEAD = [
  [-0.132, 0.042, 0.02, 0.026, 0.03], [-0.122, 0.034, 0.037, 0.05, 0.05], [-0.104, 0.02, 0.052, 0.073, 0.06], [-0.078, 0.01, 0.064, 0.081, 0.072], [-0.048, 0.003, 0.071, 0.088, 0.082],
  [-0.016, 0, 0.076, 0.087, 0.094], [0.014, 0, 0.078, 0.084, 0.1], [0.032, 0, 0.079, 0.093, 0.102], [0.07, -0.002, 0.077, 0.088, 0.1], [0.102, -0.008, 0.062, 0.068, 0.082], [0.124, -0.012, 0.03, 0.034, 0.042],
];
const LOW_HEAD = [0, 2, 4, 6, 8, 10];

function build(low) {
  const B = new Body();
  const pick = (list, some) => (low ? some.map((i) => list[i]) : list);
  boardOf(B, low);
  const at = (i) => frameOf(FRAMES, i);
  const rad = (d) => (d * Math.PI) / 180;

  /* the trunk: up from the hips to the chest along a back that bends */
  const facing = (d) => [Math.sin(d), 0, Math.cos(d)];
  const { o: hip, t: low0 } = at(PELVIS);
  const { o: chest, t: up } = at(RIBS);
  const long = Math.sqrt(dot(sub(chest, hip), sub(chest, hip)));
  const spine = (s) => {
    if (s < 0) {
      return [add(hip, low0, s * 0.38), low0];
    }
    if (s > 1) {
      return [add(chest, up, (s - 1) * 0.38), up];
    }
    const s2 = s * s;
    const s3 = s2 * s;
    const c = add(add(add([0, 0, 0], hip, 2 * s3 - 3 * s2 + 1), chest, 3 * s2 - 2 * s3), add([0, 0, 0], low0, (s3 - 2 * s2 + s) * long), 1);
    const d = add(add(add([0, 0, 0], sub(chest, hip), 6 * s - 6 * s2), low0, (3 * s2 - 4 * s + 1) * long), up, (3 * s2 - 2 * s) * long);
    return [add(c, up, (s3 - s2) * long), unit(d)];
  };
  const front = (s) => facing(MADE[HIPS] + (MADE[TURN] - MADE[HIPS]) * Math.max(0, Math.min(1, s)));
  const trunk = pick(TRUNK, LOW_TRUNK);
  B.hang = (i) => {
    const s = trunk[i][0];
    if (s < 0.5) {
      return [PELVIS, BELLY, soft(s, 0, 0.5)];
    }
    return s < 1.2 ? [BELLY, RIBS, soft(s, 0.5, 1)] : [RIBS, NECK, soft(s, 1.28, 1.62)];
  };
  B.loft(trunk.map(([s, w, f, k]) => {
    const [c, t] = spine(s);
    const b = square(front(s), t);
    const arch = MADE[ARCH] * Math.max(0, 1 - (2 * s - 1) * (2 * s - 1));
    return {
      c: add(c, b, -arch), a: cross(b, t), b, w, f, k,
    };
  }), low ? 10 : 22, (i, u) => {
    const s = (trunk[i][0] + trunk[i + 1][0]) / 2;
    if (s > 1.43) {
      return SKIN;
    }
    if (s > 1.35) {
      return PANEL;
    }
    if (s > 1.27) {
      return DARK;
    }
    if (s < 0.3405) {
      return PANEL;
    }
    /* two belts, a zip, and the arm holes of it */
    if ((s > 0.4 && s < 0.47) || (s > 0.62 && s < 0.69)) {
      return DARK;
    }
    if (s > 0.86 && Math.abs(Math.cos(u * Math.PI * 2)) > 0.9) {
      return SUIT;
    }
    if (!low && Math.abs(u - 0.25) < 0.01) {
      return DARK;
    }
    return s > 0.69 && s < 0.86 ? STRIPE : VEST;
  }, (i) => (trunk[i][0] > 0.3 ? HEADS : REST));
  /* and their front, for whoever looks down at themselves: the vest over a
   * belly, going in under a chin that is not drawn. It was a flat lid on the
   * shorts, and read as a slab across the picture. */
  {
    const from = trunk.findIndex(([s]) => s > 0.3);
    const [, w, f, k] = trunk[from + (low ? 0 : 1)];
    const belly = low ? [[0.34, 0.97], [0.34, 0.05]] : [[0.341, 0.96], [0.44, 0.95], [0.53, 0.88], [0.61, 0.74], [0.67, 0.5], [0.7, 0.2]];
    B.hang = (i) => [PELVIS, BELLY, soft(belly[i][0], 0, 0.5)];
    B.loft(belly.map(([s, q]) => {
      const [c, t] = spine(s);
      const b = square(front(s), t);
      return {
        c: add(c, b, -MADE[ARCH] * Math.max(0, 1 - (2 * s - 1) * (2 * s - 1))), a: cross(b, t), b, w: w * q, f: f * q, k: k * q,
      };
    }), low ? 10 : 22, low ? PANEL : (i) => (i === 1 ? DARK : VEST), REST, low ? 0 : 2);
  }

  /* the legs, from the hip to a bare foot across the board */
  for (let i = 0; i < 2; i += 1) {
    const s = i === 0 ? 1 : -1;
    const f = [MADE[FOOT + 3 * i], MADE[FOOT + 3 * i + 1], MADE[FOOT + 3 * i + 2]];
    const t = MADE[TOES + i];
    const toe = [Math.sin(t), 0, Math.cos(t)];
    const heel = add(f, toe, -0.05);
    const thigh = at(THIGHS + i);
    const shin = at(SHINS + i);
    const leg = low ? LOW_LEG : LEG;
    B.hang = (k) => (leg[k][0] < 1.5 ? [THIGHS + i, SHINS + i, soft(leg[k][0], 0.8, 1.2)] : [SHINS + i, FEET + i, soft(leg[k][0], 1.8, 2.04) * 0.7]);
    limb(B, thigh.o, shin.o, add(heel, [0, 0.085, 0]), thigh.a, leg, low ? 8 : 14, (k, u) => {
      const at = (leg[k][0] + leg[k + 1][0]) / 2;
      if (at > 1.95) {
        return SKIN;
      }
      if (at > 1.84) {
        return PANEL;
      }
      if (at > 0.86 && at < 1.14 && Math.abs(u - 0.25) < 0.2) {
        return PANEL;
      }
      if (low && at < 0.551) {
        return PANEL;
      }
      /* a flash down the outside of each */
      const out = s < 0 ? Math.abs(u - 0.5) : Math.min(u, 1 - u);
      /* (what is under the shorts is their colour, where it comes through) */
      return at < 0.46 ? PANEL : (at < 0.86 && out < 0.11 ? VEST : SUIT);
    }, REST, 1);
    if (!low) {
      B.hang = (k) => [THIGHS + i, PELVIS, 0.45 * (1 - soft(SHORTS[k][0], -0.05, 0.3))];
      limb(B, thigh.o, shin.o, add(heel, [0, 0.085, 0]), thigh.a, SHORTS, 14, (k, u) => {
        const at = (SHORTS[k][0] + SHORTS[k + 1][0]) / 2;
        const out = s < 0 ? Math.abs(u - 0.5) : Math.min(u, 1 - u);
        return k > 5 ? DARK : (k === 4 ? VEST : (at > 0 && out < 0.09 ? STRIPE : PANEL));
      }, REST, 1);
    }
    /* the foot, sole on the deck */
    const side = [toe[2], 0, -toe[0]];
    const sole = (z, w, high, y = 0.012) => ({
      c: [heel[0] + toe[0] * z, heel[1] + y, heel[2] + toe[2] * z], a: side, b: [0, 1, 0], w, f: high, k: 0.012,
    });
    B.hold(FEET + i);
    B.loft((low ? [[-0.045, 0.02, 0.03], [0, 0.036, 0.085], [0.09, 0.043, 0.05], [0.17, 0.045, 0.022], [0.205, 0.024, 0.008]]
      : [[-0.052, 0.012, 0.018], [-0.044, 0.026, 0.044], [-0.02, 0.034, 0.078], [0.02, 0.036, 0.092], [0.06, 0.039, 0.068], [0.1, 0.044, 0.045], [0.14, 0.048, 0.03], [0.175, 0.047, 0.022], [0.198, 0.038, 0.018], [0.21, 0.018, 0.008]]).map((r) => sole(...r)), low ? 8 : 12, SKIN, OWN, 3);
    /* and the strap it is under, over the instep, which is the board's: it
     * stays where a foot stands on it, whether there is one there or not */
    B.hold(DECK_BONE);
    strand(B, [[-0.085, -0.002], [-0.06, 0.05], [0, 0.074], [0.06, 0.05], [0.085, -0.002]].map(([k, y]) => add(add(add(heel, toe, 0.1), side, k), [0, y, 0])), toe, [0.022, 0.03, 0.032, 0.03, 0.022], 6, DARK, DECK, 0, 0.8);
  }
  /* the arms, and the hands open or shut on what they hold */
  for (let i = 0; i < 2; i += 1) {
    const s = i === 0 ? 1 : -1;
    const upper = at(UPPERS + i);
    const fore = at(FORES + i);
    const {
      o: wrist, t: point, b: bk, a,
    } = at(HANDS + i);
    const sleeve = pick(SLEEVE, LOW_SLEEVE);
    B.hang = (k) => {
      const z = sleeve[k][0];
      if (z < 1.2) {
        return [UPPERS + i, FORES + i, soft(z, 0.8, 1.2)];
      }
      return z < 1.85 ? [FORES + i, WRISTS + i, soft(z, 1.2, 1.8)] : [WRISTS + i, HANDS + i, soft(z, 1.8, 2) * 0.8];
    };
    limb(B, upper.o, fore.o, wrist, upper.a, sleeve, low ? 8 : 12, (k) => {
      const at = (sleeve[k][0] + sleeve[k + 1][0]) / 2;
      if (at > 1.861) {
        return SKIN;
      }
      if (at > 1.66 || (at > 0.93 && at < 1.07)) {
        return PANEL;
      }
      return at < 0.37 && at > 0.2 ? PANEL : (at > 1.22 && at < 1.4 ? VEST : SUIT);
    }, REST, 1);
    const shut = MADE[SHUT + i];
    B.hang = (k) => (low && k > 1 ? [HANDS + i, k > 2 ? TIPS + i : FINGERS + i, 1] : [HANDS + i, HANDS + i, 0]);
    B.loft((low ? [[-0.012, 0.024, 0.016], [0.04, 0.042, 0.02], [0.095, 0.042, 0.018], [0.165, 0.026, 0.01]]
      : [[-0.012, 0.024, 0.018], [0.015, 0.032, 0.021], [0.05, 0.043, 0.021], [0.082, 0.044, 0.017], [0.098, 0.038, 0.01]]).map(([z, w, f], j) => {
      const curl = low && j > 1 ? shut * 0.05 * (j - 1) : 0;
      return {
        c: add(add(wrist, point, z * (curl ? 1 - shut * 0.35 : 1)), bk, -curl), a, b: bk, w, f, k: f,
      };
    }), low ? 6 : 10, SKIN, REST, 2);
    const turned = (ang) => add(add([0, 0, 0], point, Math.cos(ang)), bk, -Math.sin(ang));
    if (!low) {
      for (let k = 0; k < 4; k += 1) {
        const o = (k - 1.5) * 0.0215;
        const fan = (k - 1.5) * 0.09 * (1 - shut);
        const lay = (d) => unit(add(d, a, fan));
        const size = [0.9, 1.04, 1, 0.8][s > 0 ? 3 - k : k];
        const p0 = add(add(wrist, point, 0.082 - 0.006 * Math.abs(k - 1.5)), a, o);
        const p1 = add(p0, lay(turned(0.12 + shut * 0.95)), 0.042 * size);
        const p2 = add(p1, lay(turned(0.3 + shut * 2.1)), 0.034 * size);
        const p3 = add(p2, lay(turned(0.42 + shut * 3.1)), 0.024 * size);
        B.hang = (n) => [[HANDS + i, FINGERS + i, 0.5], [FINGERS + i, TIPS + i, 0.5], [TIPS + i, TIPS + i, 0], [TIPS + i, TIPS + i, 0]][n];
        strand(B, [p0, p1, p2, p3], bk, [0.0132, 0.0132, 0.012, 0.007], 6, SKIN, REST, 2);
        /* THEIR OWN HAND IS THE NEAREST THING THERE IS from on the board, half a
         * picture wide, and it was a mitten. So it is inked as one is drawn: a
         * crease at each knuckle, and a line down between two of them on the
         * back of it. */
        const lies = turned(0.3 + shut * 2.1);
        const n1 = unit(add(bk, lies, -(bk[0] * lies[0] + bk[1] * lies[1] + bk[2] * lies[2])));
        const joint = add(p1, n1, 0.0122);
        strand(B, [add(joint, a, -0.0085), add(joint, n1, 0.0012), add(joint, a, 0.0085)], n1, [0.0008, 0.0019, 0.0008], 4, DARK, CLOSE, 2);
        if (k < 3) {
          B.hold(HANDS + i);
          const gap = add(add(wrist, a, o + 0.0108), bk, 0.0188);
          strand(B, [add(gap, point, 0.052), add(add(gap, point, 0.074), bk, -0.002), add(add(gap, point, 0.094), bk, -0.0075)], bk, [0.0006, 0.0018, 0.0024], 4, DARK, CLOSE, 2);
        }
      }
    }
    B.hold(HANDS + i);
    const th = -s;
    const t0 = add(add(wrist, point, 0.012), a, 0.02 * th);
    const t1 = add(add(t0, point, 0.034), a, 0.032 * th * (1 - 0.4 * shut));
    const t2 = add(add(add(t1, point, 0.036), a, 0.012 * th * (1 - 2 * shut)), bk, -0.03 * shut);
    strand(B, [t0, t1, t2], bk, [0.018, 0.0155, 0.009], 6, SKIN, REST, 2);
    if (!low && i === 0) {
      /* and a watch, on the arm that is out in front */
      B.hold(WRISTS + i);
      B.loft([[-0.03, 0.029, 0.026], [-0.027, 0.032, 0.029], [-0.013, 0.031, 0.028], [-0.01, 0.028, 0.025]].map(([z, w, f]) => ({
        c: add(wrist, point, z), a, b: bk, w, f, k: f,
      })), 10, DARK, CLOSE, 2);
      B.loft([[0.024, 0.016], [0.034, 0.018], [0.0375, 0.0145]].map(([h, w]) => ({
        c: add(add(wrist, point, -0.02), bk, h), a, b: point, w, f: w, k: w,
      })), 8, (k) => (k > 0 ? WHITE : PANEL), CLOSE, 2);
    }
  }

  /* THE HEAD, looking where the board is going next */
  const {
    o: hc, b: face, t: crown, a: right,
  } = at(SKULL);
  B.hold(SKULL);
  const on = (f, r, u) => add(add(add(hc, face, f), right, r), crown, u);
  B.loft(pick(HEAD, LOW_HEAD).map(([y, o, w, f, k]) => ({
    c: on(o, 0, y), a: right, b: face, w, f, k,
  })), low ? 10 : 18, SKIN, HEADS, 3);
  /* an eye a comic can see from a boat, under a brow set hard; a nose, a
   * mouth with its teeth in it, and two ears */
  const patch = (f, r, u, w, h, d, ink, tip = 0) => B.loft([[-1, 0.2], [-0.62, 0.78], [0, 1], [0.62, 0.78], [1, 0.2]].map(([k, z]) => ({
    c: on(f - Math.abs(r + k * w) * 0.42, r + k * w, u + k * tip), a: crown.map((v) => -v), b: face, w: h * z, f: d * z, k: 0.004,
  })), 6, ink, HEADS, 3);
  for (const s of [-1, 1]) {
    if (!low) {
      patch(0.0865, s * 0.034, 0.008, 0.0205, 0.0145, 0.011, WHITE, 0.002 * s);
      patch(0.0925, s * 0.031, 0.009, 0.0105, 0.0135, 0.0115, DARK);
      patch(0.1, s * 0.0335, 0.0145, 0.0035, 0.0038, 0.008, WHITE);
      strand(B, [on(0.09, s * 0.012, 0.026), on(0.0955, s * 0.036, 0.037), on(0.074, s * 0.064, 0.036)], face, [0.0066, 0.0088, 0.004], 6, HAIR, HEADS, 3);
      strand(B, [on(-0.012, s * 0.074, -0.03), on(-0.016, s * 0.086, -0.004), on(-0.024, s * 0.088, 0.024)], right, [0.01, 0.018, 0.012], 7, SKIN, HEADS, 3, 0.5);
    } else {
      patch(0.088, s * 0.034, 0.008, 0.017, 0.014, 0.012, DARK);
    }
  }
  if (!low) {
    strand(B, [on(0.086, 0, 0.022), on(0.1, 0, 0.0), on(0.112, 0, -0.022), on(0.092, 0, -0.036)], right, [0.008, 0.0105, 0.0145, 0.008], 7, SKIN, HEADS, 3);
    patch(0.0925, 0.004, -0.066, 0.026, 0.0095, 0.007, LIP, 0.004);
    patch(0.0965, 0.004, -0.0635, 0.02, 0.0042, 0.0065, WHITE, 0.003);
  }
  /* hair: a cap of it, and locks of it in two rows blown straight back */
  const hood = (low ? [[-0.05, -0.052, 0.94], [0.03, -0.01, 1.1], [0.1, -0.006, 1.14], [0.142, -0.02, 0.5]]
    : [[-0.045, -0.052, 0.9], [-0.01, -0.034, 1.02], [0.03, -0.012, 1.09], [0.062, 0.0, 1.12], [0.094, -0.004, 1.14], [0.124, -0.012, 1.0], [0.146, -0.02, 0.5]]);
  B.loft(hood.map(([y, o, k]) => {
    const h = Math.max(0, 1 - Math.pow(Math.max(0, (y - 0.02) / 0.15), 2));
    const w = (0.036 + 0.045 * h) * k;
    return {
      c: on(o, 0, y), a: right, b: face, w, f: (0.036 + 0.046 * h) * k, k: (0.04 + 0.066 * h) * k,
    };
  }), low ? 8 : 14, HAIR, HEADS, 3);
  B.hang = (k) => [SKULL, LOCKS, [0, 0.35, 0.8, 1][k]];
  const rows = low
    ? [[4, 0.075, 0.108, 0.2, 0.05], [3, 0, 0.125, 0.22, 0.056]]
    : [[5, 0.078, 0.108, 0.2, 0.041], [4, 0.015, 0.136, 0.21, 0.047], [3, -0.05, 0.05, 0.15, 0.048]];
  for (const [count, f0, y0, len, thick] of rows) {
    for (let k = 0; k < count; k += 1) {
      const u = (k / (count - 1)) * 2 - 1;
      const r0 = u * 0.066;
      const y = y0 - 0.055 * u * u;
      const more = 1 + 0.16 * ((k * 5) % 3) - 0.12 * Math.abs(u);
      const away = (z, d, o) => on(f0 + z, r0 + u * o, y + d);
      strand(B, [away(0.006, -0.018, 0), away(-0.03, 0.022, 0.018), away(-0.03 - 0.5 * len * more, 0.034 - 0.012 * (k % 2), 0.034), away(-0.03 - len * more, 0.006 + 0.022 * ((k + 1) % 2), 0.03)], crown, [thick * 0.72, thick, thick * 0.68, 0.003], low ? 5 : 7, HAIR, HEADS, 1, 0.8);
    }
  }
  return B;
}

/*
 * THE FIGURE, once: every kit's is the same corners on the same bones, and
 * only its paints are its own. `turned` is the other foot forward, for a
 * left: the same body in a mirror, about its board's own line.
 */
const bodies = new Map();
function bodyOf(low, turned) {
  const key = `${low}|${turned}`;
  let one = bodies.get(key);
  if (one) {
    return one;
  }
  const still = build(low);
  /* a corner two paints meet at is two corners */
  const known = new Map();
  const from = [];
  const hue = [];
  const index = [];
  const ends = [];
  const flip = turned ? [0, 2, 1] : [0, 1, 2];
  for (const part of [CLOSE, DECK, OWN, REST, HEADS]) {
    const list = still.tris[part];
    for (let t = 0; t < list.length; t += 4) {
      const h = list[t + 3];
      for (const c of flip) {
        const v = list[t + c];
        const k = v * 16 + h;
        let at = known.get(k);
        if (at === undefined) {
          at = from.length;
          known.set(k, at);
          from.push(v);
          hue.push(h);
        }
        index.push(at);
      }
    }
    ends.push(index.length);
  }
  const lay = (src) => {
    const out = new Float32Array(from.length * 3);
    for (let i = 0; i < from.length; i += 1) {
      const v = from[i] * 3;
      out[i * 3] = src[v];
      out[i * 3 + 1] = src[v + 1];
      out[i * 3 + 2] = src[v + 2] * (turned ? -1 : 1);
    }
    return new THREE.BufferAttribute(out, 3);
  };
  const bone = new Uint8Array(from.length * 4);
  const much = new Uint8Array(from.length * 4);
  for (let i = 0; i < from.length; i += 1) {
    const v = from[i] * 3;
    bone[i * 4] = still.on[v];
    bone[i * 4 + 1] = still.on[v + 1];
    much[i * 4 + 1] = Math.round(still.on[v + 2] * 255);
    much[i * 4] = 255 - much[i * 4 + 1];
  }
  one = {
    position: lay(still.p),
    normal: lay(still.facing()),
    skinIndex: new THREE.BufferAttribute(bone, 4),
    skinWeight: new THREE.BufferAttribute(much, 4, true),
    index: new THREE.BufferAttribute(from.length < 65536 ? new Uint16Array(index) : new Uint32Array(index), 1),
    hue,
    /* where in the list everybody else begins, how far down it the board goes,
     * and what they see of themselves */
    eyes: { from: ends[0], board: ends[1], own: ends[3] },
  };
  bodies.set(key, one);
  return one;
}

export function surferGeometry(kit, low, turned = false) {
  const b = bodyOf(low, turned);
  const paints = paintsOf(kit);
  const col = new Float32Array(b.hue.length * 3);
  b.hue.forEach((h, i) => paints[h].toArray(col, i * 3));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', b.position);
  g.setAttribute('normal', b.normal);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', b.skinIndex);
  g.setAttribute('skinWeight', b.skinWeight);
  g.setIndex(b.index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.2);
  g.userData.eyes = b.eyes;
  g.setDrawRange(b.eyes.from, Infinity);
  return g;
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
  return P.bake();
}

/* A tow rope a metre long, from its handle at nought to the ski along +x: a
 * lay of two colours, hung a hand's breadth slack, and the bar across the end
 * of it. It is drawn out ten times and more, so what is thick along it is a
 * tenth as thick here. */
export function ropeGeometry(low, bar = true) {
  const B = new Body();
  const n = low ? 12 : 30;
  const thick = 0.026;
  B.loft(Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    return {
      c: [s, -0.5 * s * (1 - s), 0], a: [0, 0, -1], b: [0, 1, 0], w: thick, f: thick, k: thick,
    };
  }), low ? 4 : 6, (i) => (i % 3 === 2 ? STRIPE : WHITE));
  if (bar) {
    B.loft([-0.17, 0.17].map((z) => ({
      c: [0, 0, z], a: [0.1, 0, 0], b: [0, -0.5, 0], w: 0.022, f: 0.022, k: 0.022,
    })), 6, DARK, REST, 3);
  }
  const n0 = B.facing();
  const paints = paintsOf(KITS[0]);
  const list = B.tris[REST];
  const pos = [];
  const nor = [];
  const col = [];
  for (let t = 0; t < list.length; t += 4) {
    for (let c = 0; c < 3; c += 1) {
      const v = list[t + c] * 3;
      pos.push(B.p[v], B.p[v + 1], B.p[v + 2]);
      nor.push(n0[v], n0[v + 1], n0[v + 2]);
      col.push(...paints[list[t + 3]].toArray());
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
