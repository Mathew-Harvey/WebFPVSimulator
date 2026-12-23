/*
 * surfer.js: somebody on a big wave board, drawn: the board, the straps, a
 * wetsuit with a vest over it, a face and hair, and the ski that tows them in.
 *
 * THE BOARD is the figure's ground: nose +x, up +y, the right rail +z, the
 * deck at nought. The surfer stands left foot forward, so on this wave they
 * face it, and everything they do is one of eight whole poses blended out of
 * the standing one: down a drop, round at the foot with a hand to the water,
 * wound up off the top, both arms to the sky, on the rope, gone, holding the
 * board in the air, and in a barrel with a hand in the wall. A pose is a
 * person in it and not a sum of leans, so each has an outline of its own.
 *
 * Every part is rings laid along a line whose way round is said and never
 * worked out, so a corner is the same place on the body in every pose, and
 * half way from one to the next is a body too.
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

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.sqrt(dot(a, a)) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/* `a` with whatever of it lies along `n` taken out */
const square = (a, n) => unit(add(a, n, -dot(a, n)));

const THIGH = 0.46;
const SHIN = 0.45;
const UPPER = 0.3;
const FORE = 0.27;

function joint(a, b, la, lb, pole) {
  const d = sub(b, a);
  const L = Math.sqrt(dot(d, d)) || 1e-4;
  const u = [d[0] / L, d[1] / L, d[2] / L];
  const x = Math.min(la, (la * la - lb * lb + L * L) / (2 * L));
  const h = Math.sqrt(Math.max(0.0004, la * la - x * x));
  return add(add(a, u, x), square(pole, u), h);
}

/* Which list of triangles a part is in: what a surfer sees of themselves is
 * the first of them, the front arm from the elbow the next, and all the rest
 * of the body after those, so that the one figure is drawn from outside or
 * from in its own head by how far down its list the card is sent. */
const OWN = 0;
const ARM = 1;
const REST = 2;

/*
 * A body's corners as they are made. A `loft` is rings of `round` corners
 * along a line, each { c, a, b, w, f, k }: a middle, the way across and the way
 * out in front, half its width, and how deep it is in front and behind. What
 * colour each patch is is asked of `ink`, and a colour ends where it ends:
 * its edge is the edge of a patch and not a smear between two corners.
 */
class Body {
  constructor() {
    this.p = [];
    this.tris = [[], [], []];
  }

  loft(rings, round, ink, part = REST, ends = 0) {
    const { p } = this;
    const base = p.length / 3;
    for (const r of rings) {
      for (let j = 0; j < round; j += 1) {
        const t = (j / round) * Math.PI * 2;
        const x = Math.cos(t) * r.w;
        const s = Math.sin(t);
        const y = s * (s > 0 ? r.f : r.k);
        p.push(r.c[0] + r.a[0] * x + r.b[0] * y, r.c[1] + r.a[1] * x + r.b[1] * y, r.c[2] + r.a[2] * x + r.b[2] * y);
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

/* A limb bent once: from `A` to `E` with its joint out toward `pole`. `prof` is
 * [how far along, half its width, its depth in front, its depth behind], one
 * at the joint and two at the far end. Returns the joint. */
function limb(B, A, E, la, lb, pole, prof, round, ink, part, ends) {
  const J = joint(A, E, la, lb, pole);
  const u = unit(sub(J, A));
  const v = unit(sub(E, J));
  const a = unit(cross(pole, unit(sub(E, A))));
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
  return { J, u, v, a };
}

/* A strand, a finger or a strap: rings along a bent line, `b` the way its
 * flat side faces. */
function strand(B, pts, b, rad, round, ink, part, ends = 0, flat = 1) {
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
  }, OWN);
  for (const [x, z, h] of [[-0.9, 0, 0.13], [-0.74, 0.14, 0.1], [-0.74, -0.14, 0.1]]) {
    const y = rock(x / LONG) - 0.05;
    B.loft([[0, 0.066, 0.008], [0.55, 0.05, 0.006], [1, 0.012, 0.003]].map(([q, w, f]) => ({
      c: [x - 0.07 * q * q, y - h * q, z], a: [0, 0, -1], b: [1, 0, 0], w: f, f: w, k: w,
    })), 6, STRIPE, OWN, 2);
  }
}

/* ---------------------------------------------------------------- */
/* The poses                                                         */
/* ---------------------------------------------------------------- */

/*
 * A pose, on the board: where the hips and the chest are, the way each faces
 * (nought is at the right rail, a quarter turn is at the nose), the way the
 * chest is up, where the knees go, where each hand is, the way its fingers
 * and the back of it point, how far they are shut, where each elbow goes, and
 * the way they look. The front foot and hand are the first of each pair.
 */
const rad = (d) => (d * Math.PI) / 180;
const STAND = {
  hip: [-0.07, 0.62, -0.13],
  chest: [0.12, 0.95, 0.05],
  hips: 28,
  turn: 46,
  up: [0.3, 1, 0.2],
  arch: 0.05,
  knee: [[0.75, 0.1, 0.8], [-0.12, 0.1, 1]],
  hand: [[0.62, 0.78, 0.3], [-0.42, 0.93, 0.2]],
  point: [[0.95, 0.0, 0.2], [-0.85, 0.05, 0.4]],
  back: [[0, 1, 0.2], [0.1, 1, 0.1]],
  shut: [0.25, 0.3],
  elbow: [[-0.2, -1, -0.3], [-0.2, -0.8, -0.8]],
  look: [1, -0.06, 0.32],
  crown: [0, 1, 0.05],
  foot: [[0.37, 0.0, -0.02], [-0.43, 0.0, 0.0]],
  toes: [42, 8],
};
const POSES = {
  /* DOWN THE DROP: sat right down over the back foot with the chest over the
   * front knee, one arm down the line it is on and one up behind for a wing */
  low: {
    hip: [-0.16, 0.44, -0.14],
    chest: [0.12, 0.71, 0.05],
    hips: 40,
    turn: 62,
    up: [0.5, 0.85, 0.1],
    arch: 0.06,
    knee: [[0.7, 0.35, 0.75], [-0.5, 0.25, 0.9]],
    hand: [[0.68, 0.6, 0.24], [-0.42, 1.12, -0.18]],
    point: [[0.95, -0.1, 0.1], [-0.7, 0.6, -0.1]],
    back: [[0, 1, 0], [-0.3, 0.6, -0.5]],
    shut: [0.1, 0.1],
    elbow: [[-0.1, -1, 0.1], [-0.6, -0.1, -0.7]],
    look: [1, -0.12, 0.2],
  },
  /* ROUND AT THE FOOT: the whole body inside the turn, the back hand flat on
   * the water it goes round, the front one up at where it is going */
  bottom: {
    hip: [-0.13, 0.51, 0.06],
    chest: [0.0, 0.75, 0.38],
    hips: 12,
    turn: 22,
    up: [0.25, 0.62, 0.72],
    arch: 0.05,
    knee: [[0.55, 0.3, 0.9], [-0.55, 0.1, 0.9]],
    hand: [[0.56, 0.95, 0.63], [-0.37, 0.41, 0.73]],
    point: [[0.75, 0.6, 0.2], [-0.8, -0.3, 0.35]],
    back: [[-0.4, 0.6, -0.2], [-0.1, 0.9, -0.3]],
    shut: [0.05, 0.0],
    elbow: [[0.2, -1, 0.2], [-0.7, 0.2, -0.3]],
    look: [0.85, 0.32, 0.5],
    crown: [0, 0.82, 0.5],
  },
  /* OFF THE TOP: the back leg shoving the tail round, the chest gone on ahead
   * of the board to where it is going next, and both arms flung with it. It is
   * the board that is laid over and not them: they are bent up out of it at the
   * waist, or on a steep wall the head was the lowest there was of them */
  top: {
    hip: [-0.02, 0.62, -0.17],
    chest: [0.13, 0.99, -0.07],
    hips: 62,
    turn: 122,
    up: [0.18, 1, 0.12],
    arch: -0.02,
    knee: [[0.95, 0.35, 0.35], [0.1, 0.1, 1]],
    hand: [[0.03, 1.0, -0.66], [0.3, 1.5, 0.32]],
    point: [[-0.4, 0.15, -0.85], [0.1, 0.9, 0.42]],
    back: [[0.1, 1, 0.1], [-0.6, 0.3, 0.6]],
    shut: [0.05, 0.05],
    elbow: [[0.3, -0.7, -0.5], [0.3, -0.3, 0.9]],
    look: [0.35, -0.15, -0.95],
    crown: [0, 1, 0.1],
  },
  /* BOTH ARMS UP: at the sky, or at everybody on the boats */
  up: {
    hip: [-0.05, 0.84, -0.08],
    chest: [0.02, 1.24, -0.02],
    hips: 40,
    turn: 62,
    up: [0, 1, -0.12],
    arch: -0.04,
    hand: [[0.36, 1.79, -0.24], [-0.32, 1.8, 0.24]],
    point: [[0.3, 1, -0.1], [-0.3, 1, 0.1]],
    back: [[-0.4, 0.2, -0.9], [-0.4, 0.2, -0.9]],
    shut: [0.0, 0.0],
    elbow: [[0.9, -0.2, -0.7], [-0.9, -0.2, 0.7]],
    look: [0.95, 0.22, 0.3],
  },
  /* ON THE ROPE: sat back against it with both arms out straight */
  rope: {
    hip: [-0.34, 0.6, -0.08],
    chest: [-0.3, 1.02, 0.0],
    hips: 58,
    turn: 84,
    up: [-0.22, 1, 0.0],
    arch: 0.02,
    knee: [[0.9, 0.5, 0.45], [0.35, 0.4, 0.9]],
    hand: [[0.2, 0.99, -0.045], [0.2, 0.99, 0.085]],
    point: [[1, 0.05, 0], [1, 0.05, 0]],
    back: [[0, 1, 0], [0, 1, 0]],
    shut: [1, 1],
    elbow: [[0, -1, -0.3], [0, -1, 0.3]],
    look: [1, 0.02, 0.06],
  },
  /* GONE: off it. The board is out from under them and out to the side on its
   * leash, stood on its tail while they are under (their feet are at nought
   * and it is what is still in the air) and lying flat by their shoulder when
   * they are up again on their back, with a hand on it: see `fallen` in
   * ../../game/surfmodel.js, which turns the lot. */
  gone: {
    hip: [0.05, 0.79, 0.02],
    chest: [0.09, 1.13, 0.0],
    hips: 80,
    turn: 92,
    up: [-0.1, 1, 0.05],
    arch: -0.07,
    knee: [[1, 0.2, -0.35], [1, 0.3, 0.4]],
    hand: [[0.17, 1.1, -0.64], [0.0, 1.62, 0.56]],
    point: [[0.05, 0.25, -1], [0.1, 0.75, 0.65]],
    back: [[1, 0.1, 0], [1, -0.1, 0.1]],
    shut: [0.1, 0.0],
    elbow: [[-0.5, -0.8, -0.1], [-0.5, -0.5, 0.6]],
    look: [0.95, -0.12, 0.22],
    crown: [0.1, 1, 0.06],
    foot: [[-0.04, 0.03, -0.24], [0.2, 0.13, 0.22]],
    toes: [104, 76],
    board: [0.1, 1.72, -0.88],
  },
  /* A HAND ON THE BOARD: folded up tight round it, the back hand on the
   * rail between the feet, the front one flung at the sky */
  grab: {
    hip: [-0.2, 0.4, -0.2],
    chest: [-0.04, 0.63, 0.1],
    hips: 24,
    turn: 40,
    up: [0.3, 0.75, 0.55],
    arch: 0.09,
    knee: [[0.8, 0.6, 0.5], [-0.75, 0.5, 0.6]],
    hand: [[0.36, 1.22, -0.1], [-0.05, 0.07, 0.27]],
    point: [[0.35, 0.95, -0.2], [0.15, -0.95, -0.25]],
    back: [[-0.8, 0.3, -0.5], [0.0, 0.25, 1]],
    shut: [0.0, 0.85],
    elbow: [[0.6, -0.3, -0.8], [-0.5, 0.2, 0.9]],
    look: [0.92, -0.18, 0.4],
  },
  /* IN THE BARREL: as small as they go, one hand out at the way out and the
   * other trailing in the wall behind them */
  tube: {
    hip: [-0.13, 0.41, 0.0],
    chest: [0.15, 0.65, 0.2],
    hips: 40,
    turn: 50,
    up: [0.45, 0.8, 0.4],
    arch: 0.08,
    knee: [[0.75, 0.5, 0.55], [-0.35, 0.5, 0.8]],
    hand: [[0.7, 0.74, 0.22], [-0.32, 0.52, 0.62]],
    point: [[0.95, 0.24, 0.06], [-0.85, 0.3, 0.35]],
    back: [[0, 1, 0.1], [0.2, 0.5, -0.8]],
    shut: [0.12, 0.0],
    elbow: [[0, -1, 0.1], [-0.4, -0.1, -0.9]],
    look: [1, 0.06, 0.12],
    crown: [0, 0.9, 0.35],
  },
};
/* The shapes, in the order morphTargetInfluences has them. */
export const SHAPES = ['low', 'bottom', 'top', 'up', 'rope', 'gone', 'grab', 'tube'];
/* These two are what is different from being low, and are worn over it: so how
 * low somebody is stays one number, and the eyes on the board go by it. */
const OVER_LOW = ['bottom', 'tube'];

/* ---------------------------------------------------------------- */
/* The figure                                                        */
/* ---------------------------------------------------------------- */

/* up the body from the hips, in hip to chest lengths: half its width, its
 * depth in front, its depth behind; and the vest stands off it from VEST0 */
const TRUNK = [
  [-0.32, 0.05, 0.05, 0.05], [-0.2, 0.126, 0.088, 0.105], [-0.02, 0.163, 0.105, 0.132], [0.16, 0.152, 0.102, 0.112],
  [0.34, 0.131, 0.098, 0.09], [0.341, 0.147, 0.117, 0.108], [0.4, 0.151, 0.121, 0.111], [0.47, 0.155, 0.125, 0.113], [0.62, 0.167, 0.136, 0.119], [0.69, 0.174, 0.141, 0.123],
  [0.86, 0.19, 0.149, 0.132], [1.04, 0.199, 0.142, 0.14], [1.17, 0.188, 0.12, 0.136], [1.27, 0.153, 0.096, 0.12], [1.35, 0.112, 0.077, 0.1], [1.351, 0.098, 0.068, 0.089], [1.42, 0.071, 0.06, 0.071], [1.62, 0.056, 0.052, 0.058],
];
const LOW_TRUNK = [0, 2, 4, 5, 7, 10, 11, 12, 14, 15, 17];

const LEG = [
  [-0.14, 0.03, 0.03, 0.03], [-0.02, 0.105, 0.105, 0.12], [0.14, 0.111, 0.114, 0.126], [0.34, 0.099, 0.104, 0.106], [0.56, 0.085, 0.09, 0.086], [0.76, 0.073, 0.078, 0.071],
  [0.86, 0.069, 0.076, 0.062], [0.95, 0.067, 0.082, 0.056], [1.05, 0.065, 0.082, 0.054], [1.14, 0.06, 0.068, 0.058], [1.28, 0.062, 0.05, 0.078], [1.45, 0.059, 0.046, 0.078], [1.64, 0.047, 0.041, 0.058], [1.84, 0.037, 0.036, 0.042], [1.95, 0.036, 0.036, 0.041], [1.951, 0.03, 0.03, 0.034], [2.04, 0.032, 0.032, 0.036],
];
const LOW_LEG = [0, 1, 3, 5, 7, 8, 10, 12, 13, 16];

const SLEEVE = [
  [-0.24, 0.024, 0.024, 0.024], [-0.15, 0.054, 0.054, 0.05], [0.02, 0.077, 0.077, 0.071], [0.2, 0.077, 0.077, 0.071], [0.36, 0.064, 0.066, 0.064], [0.37, 0.058, 0.06, 0.058], [0.55, 0.056, 0.06, 0.057], [0.8, 0.048, 0.049, 0.05],
  [0.93, 0.045, 0.044, 0.05], [1, 0.046, 0.042, 0.053], [1.07, 0.048, 0.043, 0.052], [1.22, 0.052, 0.047, 0.048], [1.4, 0.05, 0.045, 0.045], [1.66, 0.041, 0.036, 0.037], [1.86, 0.035, 0.029, 0.03], [1.861, 0.029, 0.023, 0.024], [2, 0.027, 0.021, 0.022],
];
const LOW_SLEEVE = [0, 1, 3, 4, 6, 9, 11, 13, 14, 16];
/* where along it the elbow is, for the arm a surfer sees */
const elbowAt = (low) => (low ? 5 : 9);

/* up the head from under the chin: how high, how far forward its middle is,
 * half its width, its depth in front, its depth behind */
const HEAD = [
  [-0.132, 0.042, 0.02, 0.026, 0.03], [-0.122, 0.034, 0.037, 0.05, 0.05], [-0.104, 0.02, 0.052, 0.073, 0.06], [-0.078, 0.01, 0.064, 0.081, 0.072], [-0.048, 0.003, 0.071, 0.088, 0.082],
  [-0.016, 0, 0.076, 0.087, 0.094], [0.014, 0, 0.078, 0.084, 0.1], [0.032, 0, 0.079, 0.093, 0.102], [0.07, -0.002, 0.077, 0.088, 0.1], [0.102, -0.008, 0.062, 0.068, 0.082], [0.124, -0.012, 0.03, 0.034, 0.042],
];
const LOW_HEAD = [0, 2, 4, 6, 8, 10];

function build(pose, low) {
  const B = new Body();
  const q = pose === null ? STAND : { ...STAND, ...POSES[pose] };
  const pick = (list, some) => (low ? some.map((i) => list[i]) : list);
  const its = [];
  boardOf(B, low);
  its.push([0, B.p.length]);

  /* the trunk: up from the hips to the chest along a back that bends */
  const facing = (d) => [Math.sin(rad(d)), 0, Math.cos(rad(d))];
  const up = unit(q.up);
  const lean = unit(sub(q.chest, q.hip));
  const long = Math.sqrt(dot(sub(q.chest, q.hip), sub(q.chest, q.hip)));
  const low0 = unit(mix(lean, [0, 1, 0], 0.35));
  const spine = (s) => {
    if (s < 0) {
      return [add(q.hip, low0, s * 0.38), low0];
    }
    if (s > 1) {
      return [add(q.chest, up, (s - 1) * 0.38), up];
    }
    const s2 = s * s;
    const s3 = s2 * s;
    const c = add(add(add([0, 0, 0], q.hip, 2 * s3 - 3 * s2 + 1), q.chest, 3 * s2 - 2 * s3), add([0, 0, 0], low0, (s3 - 2 * s2 + s) * long), 1);
    const d = add(add(add([0, 0, 0], sub(q.chest, q.hip), 6 * s - 6 * s2), low0, (3 * s2 - 4 * s + 1) * long), up, (3 * s2 - 2 * s) * long);
    return [add(c, up, (s3 - s2) * long), unit(d)];
  };
  const front = (s) => facing(q.hips + (q.turn - q.hips) * Math.max(0, Math.min(1, s)));
  const trunk = pick(TRUNK, LOW_TRUNK);
  B.loft(trunk.map(([s, w, f, k]) => {
    const [c, t] = spine(s);
    const b = square(front(s), t);
    const arch = q.arch * Math.max(0, 1 - (2 * s - 1) * (2 * s - 1));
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
      return s > 0.16 ? PANEL : SUIT;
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
  });

  const across = cross(up, square(facing(q.turn), up));
  const chestF = square(facing(q.turn), up);
  const pelvis = cross(low0, square(facing(q.hips), low0));

  /* the legs, from the hip to a bare foot across the board */
  for (let i = 0; i < 2; i += 1) {
    const s = i === 0 ? 1 : -1;
    const f = q.foot[i];
    const t = rad(q.toes[i]);
    const toe = [Math.sin(t), 0, Math.cos(t)];
    const heel = add(f, toe, -0.05);
    const ankle = add(heel, [0, 0.085, 0]);
    const h = add(add(q.hip, pelvis, 0.088 * s), low0, -0.05);
    limb(B, h, ankle, THIGH, SHIN, q.knee[i], pick(LEG, LOW_LEG), low ? 8 : 14, (k, u) => {
      const prof = pick(LEG, LOW_LEG);
      const at = (prof[k][0] + prof[k + 1][0]) / 2;
      if (at > 1.95) {
        return SKIN;
      }
      if (at > 1.84) {
        return PANEL;
      }
      if (at > 0.86 && at < 1.14 && Math.abs(u - 0.25) < 0.2) {
        return PANEL;
      }
      /* a flash down the outside of each */
      const out = s < 0 ? Math.abs(u - 0.5) : Math.min(u, 1 - u);
      return at > 0.1 && at < 0.86 && out < 0.11 ? VEST : SUIT;
    }, REST, 1);
    /* the foot, sole on the deck */
    const side = [toe[2], 0, -toe[0]];
    const sole = (z, w, high, y = 0.012) => ({
      c: [heel[0] + toe[0] * z, heel[1] + y, heel[2] + toe[2] * z], a: side, b: [0, 1, 0], w, f: high, k: 0.012,
    });
    B.loft((low ? [[-0.045, 0.02, 0.03], [0, 0.036, 0.085], [0.09, 0.043, 0.05], [0.17, 0.045, 0.022], [0.205, 0.024, 0.008]]
      : [[-0.052, 0.012, 0.018], [-0.044, 0.026, 0.044], [-0.02, 0.034, 0.078], [0.02, 0.036, 0.092], [0.06, 0.039, 0.068], [0.1, 0.044, 0.045], [0.14, 0.048, 0.03], [0.175, 0.047, 0.022], [0.198, 0.038, 0.018], [0.21, 0.018, 0.008]]).map((r) => sole(...r)), low ? 8 : 12, SKIN, OWN, 3);
    /* and the strap it is under, over the instep, which is the board's: it
     * stays where a foot stands on it, whether there is one there or not */
    const t2 = rad(STAND.toes[i]);
    const toe2 = [Math.sin(t2), 0, Math.cos(t2)];
    const side2 = [toe2[2], 0, -toe2[0]];
    const across2 = q.board ? (k) => add(add(STAND.foot[i], toe2, 0.05), side2, k) : (k) => add(add(heel, toe, 0.1), side, k);
    const first = B.p.length;
    strand(B, [[-0.085, -0.002], [-0.06, 0.05], [0, 0.074], [0.06, 0.05], [0.085, -0.002]].map(([k, y]) => add(across2(k), [0, y, 0])), toe, [0.022, 0.03, 0.032, 0.03, 0.022], 6, i === 0 ? DARK : DARK, OWN, 0, 0.8);
    its.push([first, B.p.length]);
  }
  if (q.board) {
    /* up on its tail beside them, deck the way their chest is */
    const { p } = B;
    for (const [a, b] of its) {
      for (let k = a; k < b; k += 3) {
        const x = p[k];
        p[k] = q.board[0] + p[k + 1];
        p[k + 1] = q.board[1] + x;
        p[k + 2] = q.board[2] - p[k + 2];
      }
    }
  }

  /* the arms, and the hands open or shut on what they hold */
  const e = elbowAt(low);
  for (let i = 0; i < 2; i += 1) {
    const s = i === 0 ? 1 : -1;
    const part = i === 0 ? (k) => (k >= e ? ARM : REST) : REST;
    const hand = q.hand[i];
    let sh = add(add(q.chest, up, 0.062), across, 0.178 * s);
    /* a shoulder goes with its arm */
    const to = unit(sub(hand, sh));
    sh = add(add(sh, up, 0.05 * Math.max(0, dot(to, up))), chestF, 0.04 * dot(to, chestF));
    const point = unit(q.point[i]);
    const wrist = add(hand, point, -0.03);
    const sleeve = pick(SLEEVE, LOW_SLEEVE);
    const got = limb(B, sh, wrist, UPPER, FORE, q.elbow[i], sleeve, low ? 8 : 12, (k) => {
      const at = (sleeve[k][0] + sleeve[k + 1][0]) / 2;
      if (at > 1.861) {
        return SKIN;
      }
      if (at > 1.66 || (at > 0.93 && at < 1.07)) {
        return PANEL;
      }
      return at < 0.37 && at > 0.2 ? PANEL : (at > 1.22 && at < 1.4 ? VEST : SUIT);
    }, part, 1);
    if (i === 0) {
      /* the end of it, for when there is no more of it to see */
      B.loft([0.9, 0.05].map((k) => ({
        c: got.J, a: got.a, b: cross(got.v, got.a), w: 0.044 * k, f: 0.042 * k, k: 0.05 * k,
      })), low ? 8 : 12, SUIT, ARM);
    }
    const bk = square(q.back[i], point);
    const a = cross(bk, point);
    const palm = i === 0 ? ARM : REST;
    const shut = q.shut[i];
    B.loft((low ? [[-0.012, 0.024, 0.016], [0.04, 0.042, 0.02], [0.095, 0.042, 0.018], [0.165, 0.026, 0.01]]
      : [[-0.012, 0.024, 0.018], [0.015, 0.032, 0.021], [0.05, 0.043, 0.021], [0.082, 0.044, 0.017], [0.098, 0.038, 0.01]]).map(([z, w, f], j) => {
      const curl = low && j > 1 ? shut * 0.05 * (j - 1) : 0;
      return {
        c: add(add(wrist, point, z * (curl ? 1 - shut * 0.35 : 1)), bk, -curl), a, b: bk, w, f, k: f,
      };
    }), low ? 6 : 10, SKIN, palm, 2);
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
        strand(B, [p0, p1, p2, p3], bk, [0.0132, 0.0132, 0.012, 0.007], 6, SKIN, palm, 2);
      }
    }
    const th = -s;
    const t0 = add(add(wrist, point, 0.012), a, 0.02 * th);
    const t1 = add(add(t0, point, 0.034), a, 0.032 * th * (1 - 0.4 * shut));
    const t2 = add(add(add(t1, point, 0.036), a, 0.012 * th * (1 - 2 * shut)), bk, -0.03 * shut);
    strand(B, [t0, t1, t2], bk, [0.018, 0.0155, 0.009], 6, SKIN, palm, 2);
  }

  /* THE HEAD, looking where the board is going next */
  const face = unit(q.look);
  const crown = square(mix(q.crown, up, 0.25), face);
  const right = cross(face, crown);
  const nape = add(q.chest, up, 0.185);
  const hc = add(add(add(nape, unit(add(up, crown)), 0.128), face, 0.028), [0, 0, 0]);
  const on = (f, r, u) => add(add(add(hc, face, f), right, r), crown, u);
  B.loft(pick(HEAD, LOW_HEAD).map(([y, o, w, f, k]) => ({
    c: on(o, 0, y), a: right, b: face, w, f, k,
  })), low ? 10 : 18, SKIN, REST, 3);
  /* an eye a comic can see from a boat, under a brow set hard; a nose, a
   * mouth with its teeth in it, and two ears */
  const patch = (f, r, u, w, h, d, ink, tip = 0) => B.loft([[-1, 0.2], [-0.62, 0.78], [0, 1], [0.62, 0.78], [1, 0.2]].map(([k, z]) => ({
    c: on(f - Math.abs(r + k * w) * 0.42, r + k * w, u + k * tip), a: crown.map((v) => -v), b: face, w: h * z, f: d * z, k: 0.004,
  })), 6, ink, REST, 3);
  for (const s of [-1, 1]) {
    if (!low) {
      patch(0.0865, s * 0.034, 0.008, 0.0205, 0.0145, 0.011, WHITE, 0.002 * s);
      patch(0.0925, s * 0.031, 0.009, 0.0105, 0.0135, 0.0115, DARK);
      patch(0.1, s * 0.0335, 0.0145, 0.0035, 0.0038, 0.008, WHITE);
      strand(B, [on(0.09, s * 0.012, 0.026), on(0.0955, s * 0.036, 0.037), on(0.074, s * 0.064, 0.036)], face, [0.0066, 0.0088, 0.004], 6, HAIR, REST, 3);
      strand(B, [on(-0.012, s * 0.074, -0.03), on(-0.016, s * 0.086, -0.004), on(-0.024, s * 0.088, 0.024)], right, [0.01, 0.018, 0.012], 7, SKIN, REST, 3, 0.5);
    } else {
      patch(0.088, s * 0.034, 0.008, 0.017, 0.014, 0.012, DARK);
    }
  }
  if (!low) {
    strand(B, [on(0.086, 0, 0.022), on(0.1, 0, 0.0), on(0.112, 0, -0.022), on(0.092, 0, -0.036)], right, [0.008, 0.0105, 0.0145, 0.008], 7, SKIN, REST, 3);
    patch(0.0925, 0.004, -0.066, 0.026, 0.0095, 0.007, LIP, 0.004);
    patch(0.0965, 0.004, -0.0635, 0.02, 0.0042, 0.0065, WHITE, 0.003);
  }
  /* hair: a cap of it, and locks of it in two rows blown straight back */
  const hood = (low ? [[0.016, 0.03, 1.06], [0.07, 0.012, 1.1], [0.112, -0.01, 1.14], [0.142, -0.02, 0.5]]
    : [[-0.045, -0.052, 0.9], [-0.01, -0.034, 1.02], [0.03, -0.012, 1.09], [0.062, 0.0, 1.12], [0.094, -0.004, 1.14], [0.124, -0.012, 1.0], [0.146, -0.02, 0.5]]);
  B.loft(hood.map(([y, o, k]) => {
    const h = Math.max(0, 1 - Math.pow(Math.max(0, (y - 0.02) / 0.15), 2));
    const w = (0.036 + 0.045 * h) * k;
    return {
      c: on(o, 0, y), a: right, b: face, w, f: (0.036 + 0.046 * h) * k, k: (0.04 + 0.066 * h) * k,
    };
  }), low ? 8 : 14, HAIR, REST, 3);
  const rows = low
    ? [[4, 0.07, 0.112, 0.19, 0.04]]
    : [[5, 0.078, 0.108, 0.2, 0.041], [4, 0.015, 0.136, 0.21, 0.047], [3, -0.05, 0.05, 0.15, 0.048]];
  for (const [count, f0, y0, len, thick] of rows) {
    for (let k = 0; k < count; k += 1) {
      const u = (k / (count - 1)) * 2 - 1;
      const r0 = u * 0.066;
      const y = y0 - 0.055 * u * u;
      const more = 1 + 0.16 * ((k * 5) % 3) - 0.12 * Math.abs(u);
      const away = (z, d, o) => on(f0 + z, r0 + u * o, y + d);
      strand(B, [away(0.006, -0.018, 0), away(-0.03, 0.022, 0.018), away(-0.03 - 0.5 * len * more, 0.034 - 0.012 * (k % 2), 0.034), away(-0.03 - len * more, 0.006 + 0.022 * ((k + 1) % 2), 0.03)], crown, [thick * 0.72, thick, thick * 0.68, 0.003], low ? 5 : 7, HAIR, REST, 1, 0.8);
    }
  }
  return B;
}

/*
 * THE FIGURE, once: every kit's is the same corners and the same shapes, and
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
  const still = build(null, low);
  /* a corner two paints meet at is two corners */
  const known = new Map();
  const from = [];
  const hue = [];
  const index = [];
  const ends = [];
  const flip = turned ? [0, 2, 1] : [0, 1, 2];
  for (const list of still.tris) {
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
  const lay = (src, k = 1) => {
    const out = new Float32Array(from.length * 3);
    for (let i = 0; i < from.length; i += 1) {
      const v = from[i] * 3;
      out[i * 3] = src[v] * k;
      out[i * 3 + 1] = src[v + 1] * k;
      out[i * 3 + 2] = src[v + 2] * (turned ? -k : k);
    }
    return out;
  };
  const p0 = lay(still.p);
  const n0 = lay(still.facing());
  const less = (a, b) => {
    for (let i = 0; i < a.length; i += 1) {
      a[i] -= b[i];
    }
    return new THREE.BufferAttribute(a, 3);
  };
  const pos = [];
  const nor = [];
  const down = build('low', low);
  const p1 = lay(down.p);
  const n1 = lay(down.facing());
  for (const name of SHAPES) {
    const b = name === 'low' ? down : build(name, low);
    const over = OVER_LOW.includes(name);
    pos.push(less(lay(b.p), over ? p1 : p0));
    nor.push(less(lay(b.facing()), over ? n1 : n0));
  }
  one = {
    position: new THREE.BufferAttribute(p0, 3),
    normal: new THREE.BufferAttribute(n0, 3),
    index: new THREE.BufferAttribute(from.length < 65536 ? new Uint16Array(index) : new Uint32Array(index), 1),
    morph: { position: pos, normal: nor },
    hue,
    /* how far down the list a surfer's own eyes go, and with a hand out */
    eyes: { feet: ends[0], all: ends[1] },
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
  g.setIndex(b.index);
  g.morphAttributes.position = b.morph.position;
  g.morphAttributes.normal = b.morph.normal;
  g.morphTargetsRelative = true;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.2);
  g.userData.eyes = b.eyes;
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
export function ropeGeometry(low) {
  const B = new Body();
  const n = low ? 12 : 30;
  const thick = 0.026;
  B.loft(Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    return {
      c: [s, -0.5 * s * (1 - s), 0], a: [0, 0, -1], b: [0, 1, 0], w: thick, f: thick, k: thick,
    };
  }), low ? 4 : 6, (i) => (i % 3 === 2 ? STRIPE : WHITE));
  B.loft([-0.17, 0.17].map((z) => ({
    c: [0, 0, z], a: [0.1, 0, 0], b: [0, -1, 0], w: 0.022, f: 0.022, k: 0.022,
  })), 6, DARK, REST, 3);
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
