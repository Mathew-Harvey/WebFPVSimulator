/*
 * FROM THE DRIVER'S SEAT: what is round a GT3 driver's head, in the car's
 * own frame and lit as the car is. The dash and its screen, the wheel with a
 * driver's gloves on it, the pillars and the cage, the tops of the doors, and
 * through the glass the car's own bonnet: its shell again without the cabin
 * (src/car/body.js).
 *
 * IT IS DRAWN, NOT ONLY MODELLED. What is here is the shapes: rounded, with
 * one bend running into the next, and no box or pipe left as it came. What is
 * on them, the ink lines, the shade and the light, the stitches and the
 * labels, is one sheet drawn for the car and its paint (./cockart.js), so it
 * is a panel of a manga on Low too, where nothing puts a line round a shape.
 *
 * THE ARMS ARE NOT PART OF THE WHEEL. Each forearm has its elbow by the seat
 * and its wrist on the glove, put there every frame: hung on the rim, a sleeve
 * went round with it and stood across the windscreen in every hairpin. The
 * gloves go round with the wheel for as far as an arm does and then let the
 * rim slide through them.
 *
 * Built on the grid, five draws and the screen's one.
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
import { Skin, buildShell, linesOf } from '../../car/body.js';
import { INK, carMaterial } from '../../car/paint.js';
import { Hold } from '../../car/wheelhands.js';
import {
  ART, BUTTONS, DIALS, PLAIN, REAR, SWITCHES, paintCockpit,
} from './cockart.js';

/* Where each driver's head is along the car, the profile's own numbers. */
const HEAD = {
  shiden: -0.2, tengu: -0.62, raiko: -0.32, okami: -0.42,
};
/* And the foot and the head of its windscreen, with their half widths. */
const SCREEN = {
  shiden: [0.9, 0.16, 0.6, 0.54], tengu: [0.42, -0.2, 0.62, 0.54], raiko: [0.76, 0.06, 0.62, 0.53], okami: [0.6, 0.06, 0.66, 0.57],
};
/* and its mirrors, along, up and out, as ../../car/cars-gt3.js stands them */
const MIRROR = {
  shiden: [0.62, 0.77, 0.79], tengu: [0.2, 0.86, 0.79], raiko: [0.42, 0.8, 0.77], okami: [0.34, 0.92, 0.8],
};
const SEAT = -0.33;
/* THE CARS IN THE MIRRORS. A real mirror is the world drawn twice. This one is
 * a picture of the road behind with whoever is there laid on it, the nearest
 * few of them, each where and as big as it would be: six corners a car, in the
 * cabin's own mesh, so nothing more is drawn. Half as wide as a car and as
 * high, from its foot, and how many are kept for one mirror. */
const CAR = [[-0.93, 0], [0.93, 0], [1, 0.68], [0.66, 1.08], [-0.66, 1.08], [-1, 0.68]];
const SEEN = 3;
/* m behind: nearer than this it is beside you, and past this too small */
const NEAR = 1.6;
const FAR = 90;
/* how much of the glass a metre at a metre is, where the road goes to on it,
 * and the eye's height over the road */
const LENS = 2;
const GOES = [0.74, 0.52];
const OVER = 1;
/* The one on a door is far from the driver and small: THE MIRROR over the
 * middle of the glass is where a car behind is read at a glance. How wide it is
 * for how far off it hangs, where it hangs beside the seat, what of the
 * picture it has from its foot to its head, and its glass, which is nearer to
 * true than a door's. */
const WIDE = 0.41;
const BESIDE = 0.17;
const SLOT = [0.24, 0.76];
const LONG = 2.3;
const NEARER = (a, b) => a.back - b.back;
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const M = new THREE.Matrix4();
/* The wheel turns this much more than the road wheels do. */
const RATIO = 11.2;
/* The elbow, from the eye, and the wrist, from the middle of the wheel, in
 * the wheel's own frame before it is turned. An elbow goes some of the way with
 * its hand. */
const ELBOW = [0.13, -0.53, 0.27];
const WRIST = [-0.066, -0.03, 0.176];
const ALONG = 0.28;
/* How far a hand comes off the rim between two holds, toward the driver and
 * out, m, and how far its fingers open round their knuckles, radians; and the
 * forefinger's reach for a paddle. */
const OFF = [0.034, 0.022];
const OPEN = 0.75;
const TAP = 0.95;
/* (and the hand comes back with it, that much of the way off) */
const TUG = 0.22;
const KNUCKLE = [0.006, 0.183];

/* how many lamps there are along the screen */
const LAMPS = 14;
const { sin, cos, PI, max, min, abs, hypot } = Math;
const smooth = (t) => {
  const u = max(0, min(1, t));
  return u * u * (3 - 2 * u);
};

/*
 * Shapes with the sheet on them. A corner is [x, y, z, u, v] on one of its
 * parts (ART), or [x, y, z] in one of its plain paints (PLAIN).
 */
class Sheet extends Skin {
  /* `coarse` for Low: a round thing has two thirds of the sides. */
  constructor(coarse = false) {
    super();
    this.round = coarse ? 0.65 : 1;
  }

  paint(view, p) {
    if (ART[view]) {
      return this.lay(view, p[3], p[4]);
    }
    const V = ART.flat;
    return [V.x + (V.w * (max(0, PLAIN.indexOf(view)) + 0.5)) / PLAIN.length, 1 - (V.y + V.h * 0.5)];
  }

  /* a place on a part, kept a hair off its edge: its neighbour is there */
  lay(view, a, b) {
    const V = ART[view];
    const e = 0.0012;
    return [
      max(V.x + e, min(V.x + V.w - e, V.x + (V.w * (a - V.u0)) / (V.u1 - V.u0))),
      1 - max(V.y + e, min(V.y + V.h - e, V.y + V.h * (1 - (b - V.v0) / (V.v1 - V.v0)))),
    ];
  }

  /*
   * A rounded thing along a path. `path` is [x, y, z, a, b], a and b half as
   * thick as it is toward `up` and across; how far round it is runs along v,
   * from `up`, `turn` turns what is drawn round it, and how far along runs
   * along u from u0 to u1 by its length. `flip` for one that is the other
   * hand of another. `square` over 2 is squarer than round.
   */
  sweep(view, path, up, {
    seg = 10, u0 = 0, u1 = 1, v = 1, turn = 0, flip = false, square = 2,
  } = {}) {
    const n = path.length;
    seg = max(6, Math.round(seg * this.round));
    const T = new THREE.Vector3();
    const N = new THREE.Vector3();
    const C = new THREE.Vector3();
    const long = [0];
    for (let i = 1; i < n; i += 1) {
      long.push(long[i - 1] + hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
    }
    const G = path.map((p, i) => {
      const q = path[min(n - 1, i + 1)];
      const o = path[max(0, i - 1)];
      T.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
      N.set(...(typeof up === 'function' ? up(i) : up));
      N.addScaledVector(T, -N.dot(T)).normalize();
      C.crossVectors(T, N);
      const row = [];
      for (let k = 0; k <= seg; k += 1) {
        const w = (k / seg) * PI * 2;
        const c = cos(w);
        const s = sin(w);
        const m = square === 2 ? 1 : 1 / (abs(c) ** square + abs(s) ** square) ** (1 / square);
        const a = c * m * p[3];
        const b = s * m * p[4];
        let r = k / seg + turn;
        r = flip ? 1 - r : r;
        row.push([
          p[0] + N.x * a + C.x * b, p[1] + N.y * a + C.y * b, p[2] + N.z * a + C.z * b,
          u0 + (u1 - u0) * (long[i] / long[n - 1]), r * v,
        ]);
      }
      return row;
    });
    this.sheet(view, G);
  }

  /* A flat thing with a round edge, `P` its outline [y, z] seen along x with
   * its face toward -x: the face, the edge taken off it, its side. `on` says
   * where a point of the face lies on the sheet. */
  plate(view, outline, front, back, bevel, on, side = 'ink') {
    /* (whichever way round it was given) */
    const turn = outline.reduce((m, p, i) => {
      const q = outline[(i + 1) % outline.length];
      return m + p[0] * q[1] - p[1] * q[0];
    }, 0);
    const P = turn < 0 ? outline : [...outline].reverse();
    let cy = 0;
    let cz = 0;
    for (const p of P) {
      cy += p[0] / P.length;
      cz += p[1] / P.length;
    }
    const at = (p, x, k) => {
      const y = cy + (p[0] - cy) * k;
      const z = cz + (p[1] - cz) * k;
      return [x, y, z, ...on(y, z)];
    };
    const most = P.reduce((m, p) => max(m, hypot(p[0] - cy, p[1] - cz)), 0);
    const k = 1 - bevel / most;
    for (let i = 0; i < P.length; i += 1) {
      const a = P[i];
      const b = P[(i + 1) % P.length];
      this.tri(view, at([cy, cz], front, 1), at(a, front, k), at(b, front, k));
      this.quad(view, at(a, front, k), at(a, front + bevel, 1), at(b, front + bevel, 1), at(b, front, k));
      this.quad(side, at(a, front + bevel, 1), at(a, back, 1), at(b, back, 1), at(b, front + bevel, 1));
    }
  }
}

/* A smooth path through a few points, `per` steps between two. */
function through(P, per = 4) {
  const out = [];
  const at = (i) => P[max(0, min(P.length - 1, i))];
  for (let i = 0; i + 1 < P.length; i += 1) {
    for (let q = 0; q < per; q += 1) {
      const t = q / per;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  out.push([...P[P.length - 1]]);
  return out;
}

/* A ring of points, [y, z], round a middle. */
const round = (y, z, r, n = 14) => Array.from({ length: n }, (_, i) => [y + cos((i / n) * PI * 2) * r, z + sin((i / n) * PI * 2) * r]);
/* and a square one with its corners off */
function square(y0, z0, y1, z1, r, n = 3) {
  const out = [];
  for (const [y, z, a] of [[y1 - r, z1 - r, 0], [y1 - r, z0 + r, 3], [y0 + r, z0 + r, 2], [y0 + r, z1 - r, 1]]) {
    for (let i = 0; i <= n; i += 1) {
      const t = (a + 1 - i / n) * (PI / 2);
      out.push([y + cos(t) * r, z + sin(t) * r]);
    }
  }
  return out;
}

/* THE HANDS, the right one; the left is it in a mirror. Round the grip at
 * three o'clock: the back of the hand is outside the rim, the fingers go
 * behind it and their tips come back round the inside, and the thumb lies up
 * the front of it. */
function hand(coarse, s) {
  const made = [new Sheet(coarse)];
  let H = made[0];
  const w = (P) => P.map(([x, y, z, a, b]) => [x, y, s * z, a, b]);
  const flip = s < 0;
  const out = [-0.3, 0.2, s];
  H.sweep('glove', w(through([
    [-0.088, -0.036, 0.171, 0.021, 0.026], [-0.066, -0.027, 0.177, 0.0235, 0.031], [-0.036, -0.011, 0.1815, 0.023, 0.041],
    [-0.008, 0, 0.1825, 0.02, 0.046], [0.013, 0.002, 0.178, 0.0165, 0.0455], [0.026, 0.002, 0.171, 0.011, 0.043], [0.032, 0.002, 0.167, 0.002, 0.03],
  ], 2)), out, { seg: 16, u1: 1.3, turn: 0.5, flip, square: 2.5 });
  for (let i = 0; i < 4; i += 1) {
    const y = 0.036 - i * 0.0232;
    const r = [0.0118, 0.0124, 0.0119, 0.0106][i];
    H = new Sheet(coarse);
    made.push(H);
    H.sweep('finger', w(through([
      [0.006, y, 0.183, r * 0.8, r * 0.86], [0.026, y, 0.177, r * 1.12, r * 1.06], [0.038, y - 0.001, 0.159, r, r],
      [0.037, y - 0.002, 0.139, r * 1.04, r * 1.02], [0.022, y - 0.003, 0.1255, r, r], [0.003, y - 0.0035, 0.1222, r, r],
      [-0.0125, y - 0.004, 0.1275, r * 0.98, r * 0.96], [-0.0205, y - 0.0045, 0.1375, r * 0.86, r * 0.88], [-0.0222, y - 0.005, 0.1445, r * 0.55, r * 0.6],
      [-0.0224, y - 0.005, 0.1478, 0.0002, 0.0002],
    ], 2)), (q) => (q > 8 ? [-1, 0, -s * 0.5] : (q > 7 ? [-0.6, 0, -s] : (q > 4 ? [1, 0, -s * 0.8] : [0.6, 0, s]))), { seg: 10, u1: 5.6, flip });
  }
  /* (the thumb goes with the hand) */
  made[0].sweep('finger', w(through([
    [-0.062, -0.026, 0.166, 0.014, 0.017], [-0.049, -0.012, 0.161, 0.0185, 0.02], [-0.04, 0.012, 0.153, 0.0152, 0.0168],
    [-0.034, 0.035, 0.1445, 0.0138, 0.0148], [-0.0315, 0.052, 0.134, 0.0134, 0.0142], [-0.031, 0.0625, 0.1245, 0.0112, 0.0122], [-0.031, 0.0675, 0.1192, 0.0072, 0.008], [-0.031, 0.0692, 0.1172, 0.0002, 0.0002],
  ], 3)), [-1, 0.1, s * 0.25], { seg: 10, u0: 0.6, u1: 5.6, flip });
  return made;
}

/* Both of them as one mesh, and which corners of it are what: the right hand
 * and its four fingers from the first down, then the left one's. */
function glovesOf(coarse) {
  const made = [...hand(coarse, 1), ...hand(coarse, -1)].map((q) => q.geometry());
  const G = new THREE.BufferGeometry();
  const parts = [];
  const ix = [];
  let n = 0;
  for (const g of made) {
    parts.push([n, n + g.attributes.position.count]);
    for (const i of g.index.array) {
      ix.push(n + i);
    }
    n += g.attributes.position.count;
  }
  for (const k of ['position', 'normal', 'uv']) {
    const { itemSize } = made[0].attributes[k];
    const A = new Float32Array(n * itemSize);
    made.forEach((g, i) => A.set(g.attributes[k].array, parts[i][0] * itemSize));
    G.setAttribute(k, new THREE.BufferAttribute(A, itemSize));
    made.forEach((g) => g.deleteAttribute(k));
  }
  G.setIndex(ix);
  return { G, parts };
}

/* The wheel's outline, [y, z], its right half from the top round to the foot:
 * low in the middle, where the screen is looked at over it, and a horn each
 * side for the grip to start from. */
const FACE = [
  [0.0205, 0], [0.0205, 0.036], [0.026, 0.054], [0.046, 0.068], [0.058, 0.082], [0.0585, 0.096], [0.046, 0.107], [0.02, 0.1085],
  [-0.012, 0.101], [-0.04, 0.0985], [-0.066, 0.1], [-0.088, 0.094], [-0.102, 0.076], [-0.106, 0.045], [-0.107, 0],
];

/* THE WHEEL ITSELF, turning about its own middle: x away from the driver, y
 * up it, z to the right. */
function wheelOf(coarse) {
  const W = new Sheet(coarse);
  const at = (y, z) => [z, y];
  const outline = [...FACE, ...FACE.slice(1, -1).reverse().map(([y, z]) => [y, -z])];
  W.plate('wheel', outline, -0.006, 0.02, 0.007, at, 'low');
  /* everything a thumb can press, raised where it is drawn */
  for (const [y, z, r] of BUTTONS) {
    W.plate('wheel', round(y, z, r * 1.42, 14), -0.0095, -0.004, 0.0016, at);
    W.plate('wheel', round(y, z, r, 12), -0.0145, -0.009, 0.0028, at);
  }
  for (const [y, z, r] of DIALS) {
    W.plate('wheel', round(y, z, r, 14), -0.019, -0.005, 0.003, at);
  }
  W.plate('wheel', [0, 1, 2, 3, 4, 5].map((i) => [-0.0205 + sin((i * PI) / 3) * 0.0305, cos((i * PI) / 3) * 0.0305]), -0.0125, -0.005, 0.004, at);
  /* the rim: up from one horn, round by the foot and up to the other, fat
   * where a hand is and thin where there is none */
  const half = [
    [0, 0.05, 0.09, 0.0125, 0.013], [0, 0.073, 0.1, 0.0128, 0.0138], [0, 0.084, 0.118, 0.0135, 0.0145], [0, 0.076, 0.1355, 0.0148, 0.0155], [0, 0.053, 0.1465, 0.0165, 0.017],
    [0, 0.02, 0.15, 0.0165, 0.017], [0, -0.018, 0.15, 0.0165, 0.017], [0, -0.052, 0.1465, 0.0165, 0.017], [0, -0.084, 0.135, 0.015, 0.0155], [0, -0.107, 0.112, 0.0138, 0.0145],
    [0, -0.1185, 0.078, 0.0134, 0.014], [0, -0.121, 0.04, 0.0134, 0.014], [0, -0.1215, 0, 0.0134, 0.014],
  ];
  for (const s of [1, -1]) {
    W.sweep('grip', through(half.map(([x, y, z, a, b]) => [x, y, s * z, a, b]), 3), [-1, 0, 0], { seg: 12, u1: 11.85, flip: s < 0 });
    /* the arm between the face and the grip, low down */
    W.sweep('body', [[0.006, -0.066, s * 0.085, 0.006, 0.013], [0.004, -0.068, s * 0.118, 0.0055, 0.011], [0.002, -0.07, s * 0.144, 0.0055, 0.013]], [-1, 0, 0], { seg: 8 });
    /* and a paddle behind it */
    W.plate('edge', square(-0.052, min(s * 0.086, s * 0.13), 0.016, max(s * 0.086, s * 0.13), 0.009), 0.03, 0.035, 0.0015, at);
  }
  /* what it is all on */
  W.sweep('mid', [[0.012, -0.03, 0, 0.034, 0.034], [0.05, -0.03, 0, 0.026, 0.026], [0.24, -0.03, 0, 0.026, 0.026]], [0, 1, 0], { seg: 12 });
  return W;
}

/* A forearm, its wrist at nothing and its elbow at one along x: the glove's
 * cuff, the suit's, and the suit with its folds in it. */
function sleeveOf(coarse) {
  const A = new Sheet(coarse);
  const P = [
    [-0.02, 0.018], [0.0, 0.029], [0.03, 0.0315], [0.055, 0.0322], [0.1, 0.0335], [0.143, 0.0362], [0.15, 0.0345], [0.2, 0.0365], [0.206, 0.0405],
    [0.24, 0.0425], [0.275, 0.0405], [0.31, 0.0435], [0.36, 0.0465], [0.45, 0.048], [0.48, 0.0455], [0.54, 0.0495], [0.66, 0.0525], [0.7, 0.0495], [0.78, 0.055], [1, 0.06],
  ];
  /* (its own circles run round z first, and up is y) */
  A.sweep('sleeve', P.map(([x, r]) => [x, 0, 0, r, r]), [0, 1, 0], { seg: 14, u0: -0.02, u1: 1, v: 0.5 });
  return A;
}

/* What does not move: the dash, the doors, the pillars, the cage, the roof. */
function cabinOf(B, f, hx, eye, [a, b, z0, z1], coarse) {
  const S = new Sheet(coarse);
  const glass = [];
  const s0 = B.to(a);
  const s1 = B.to(b);
  const foot = f.belt(s0) + f.crown(s0) * 0.5;
  const top = f.roof(s1);
  const roof = f.roof(hx);
  /* THE DASH: from the glass back to a lip with a hood in it over the screen,
   * under the lip and down its face, one sheet with its corners round */
  const dx = hx + 0.72;
  const dy = eye.y - 0.2;
  const shelf = [];
  const face = [];
  /* (closer together where the hood comes up) */
  const across = [-0.8, -0.74, -0.68, -0.62];
  for (let i = 0; i <= 26; i += 1) {
    across.push(-0.58 + (i / 26) * 0.5);
  }
  across.push(-0.02, 0.06, 0.16, 0.28, 0.4, 0.5, 0.6, 0.68, 0.74, 0.8);
  for (const z of across) {
    const o = abs(z - SEAT);
    const hood = 1 - smooth((o - 0.135) / 0.085);
    /* and it falls away to the doors */
    const fall = smooth((abs(z) - 0.5) / 0.3) * 0.02;
    const y = dy - fall;
    const back = hood * 0.03;
    const x0 = s0 - 0.02;
    const y0 = foot + 0.02;
    shelf.push([
      [x0, y0, z, z, 0.235], [(x0 * 2 + dx) / 3 + 0.02, max(y0 - 0.012, y + 0.012) + 0.004, z, z, 0.17], [(x0 + dx * 2) / 3 + 0.03, max(foot - 0.01, y) + 0.014 + hood * 0.026, z, z, 0.1],
      [dx + 0.03 - back, y + 0.01 + hood * 0.045, z, z, 0.045], [dx + 0.004 - back, y + 0.002 + hood * 0.047, z, z, 0.014], [dx - 0.012 - back, y - 0.012 + hood * 0.045, z, z, 0],
    ]);
    face.push([
      [dx - 0.012 - back, y - 0.012 + hood * 0.045, z, z, 0], [dx - 0.008 - back, y - 0.028 + hood * 0.043, z, z, -0.018], [dx + 0.012 + hood * 0.02, y - 0.046 + hood * 0.03, z, z, -0.045],
      [dx + 0.012 + hood * 0.02, y - 0.12, z, z, -0.12], [dx + 0.004, y - 0.22, z, z, -0.22], [dx - 0.02, y - 0.34, z, z, -0.341],
    ]);
  }
  S.sheet('shelf', shelf, false);
  S.sheet('face', face, false);
  const onFace = (y, z) => [z, y - dy];
  /* the plate on the far side stands off it, and so do the vents */
  S.plate('face', square(dy - 0.207, 0.166, dy - 0.06, 0.739, 0.018), dx - 0.004, dx + 0.02, 0.005, onFace);
  S.plate('face', round(dy - 0.115, -0.7, 0.045, 18), dx - 0.006, dx + 0.02, 0.006, onFace);

  /* THE SCREEN'S FRAME, in the hood; the screen is its own (below) */
  const tip = (y, x) => [dx - 0.066 + x + sin(0.12) * y, dy - 0.052 + cos(0.12) * y];
  const rim = (k, x, view) => {
    const P = square(-0.0665 - k, -0.131 - k, 0.0665 + k, 0.131 + k, 0.012 + k);
    return P.map(([y, z]) => [...tip(y, x), SEAT + z, view]);
  };
  const rings = [rim(-0.007, 0.004), rim(-0.004, -0.004), rim(0.008, -0.004), rim(0.013, 0.003), rim(0.013, 0.05)];
  rings.slice(1).forEach((R, k) => {
    for (let i = 0; i < R.length; i += 1) {
      const j = (i + 1) % R.length;
      S.quad(['ink', 'mid', 'edge', 'low'][k], rings[k][i], R[i], R[j], rings[k][j]);
    }
  });

  /* THE BOX OF SWITCHES, leaning to the driver */
  const bz = 0.055;
  const by = dy - 0.062;
  const lean = (y) => dx - 0.085 - y * 0.34;
  const onBox = (y, z) => [z - bz, y - by];
  const slab = (P, out, deep, bevel, side) => {
    const from = S.p.length;
    S.plate('box', P, -out, deep, bevel, onBox, side);
    /* the plate is square to the car, and is leant where it is */
    for (let i = from; i < S.p.length; i += 3) {
      S.p[i] += lean(S.p[i + 1] - by);
    }
  };
  slab(square(by - 0.262, bz - 0.132, by + 0.002, bz + 0.132, 0.016), 0, 0.12, 0.007, 'mid');
  for (const z of SWITCHES) {
    slab(square(by - 0.0665, bz + z - 0.0135, by - 0.0255, bz + z + 0.0135, 0.005, 2), 0.013, 0.002, 0.004);
  }
  slab(round(by - 0.155, bz - 0.06, 0.0245, 16), 0.012, 0.002, 0.005);
  slab(round(by - 0.152, bz + 0.055, 0.0245, 16), 0.018, 0.002, 0.004);

  for (const s of [1, -1]) {
    const flip = s < 0;
    /* A PILLAR, a hand deep and thin across the driver's eye, and THE CAGE
     * inside it: one bent tube from the floor up the pillar and back over the
     * head */
    const P0 = [s0 + 0.04, foot - 0.03, s * (z0 + 0.012)];
    const P1 = [s1 + 0.01, top - 0.012, s * (z1 + 0.012)];
    const mid = (t) => P0.map((q, i) => q + (P1[i] - q) * t);
    const eyeward = [-1, 0.35, -s * 0.75];
    S.sweep('pillar', [0, 0.25, 0.5, 0.75, 1, 1.16].map((t) => [...mid(t), 0.017, 0.026 + 0.006 * abs(2 * t - 1)]), eyeward, {
      seg: 10, u0: 0.4, u1: 11.4, turn: 0.5, flip, square: 2.6,
    });
    const c0 = [s0 - 0.06, foot - 0.05, s * (z0 - 0.024)];
    const c1 = [s1 - 0.05, top - 0.042, s * (z1 - 0.03)];
    const c = (t) => c0.map((q, i) => q + (c1[i] - q) * t);
    const tube = through([[c0[0] - 0.03, foot - 0.4, c0[2]], c(0), c(0.45), c(0.9), [c1[0] - 0.055, c1[1] + 0.012, c1[2]], [hx - 0.1, roof - 0.045, s * (z1 - 0.02)], [hx - 0.55, roof - 0.055, s * (z1 - 0.02)]].map((p) => [...p, 0.0165, 0.0165]), 3);
    S.sweep('tube', tube, eyeward, { seg: 10, u1: 8.4, turn: 0.5, flip });
    /* WHAT ITS MIRROR SHOWS, a hair in front of the glass of it */
    const [mx, my, mz] = MIRROR[B.id] || MIRROR.shiden;
    const g = B.to(mx) - 0.0235;
    const o = [[-0.074, 0.032, 0], [0.074, 0.032, 1.5], [0.074, 0.122, 1.5], [-0.074, 0.122, 0]].map(([z, y, u]) => [g, my + y, s * (mz + 0.19) + z, u, y > 0.05 ? 1 : 0]);
    S.quad('mirror', ...o);
    glass.push({
      x: g, y: my + 0.032, z: s * (mz + 0.19) - 0.074, out: s * (mz + 0.19), at: mx, u: 0.148 / 1.5, v: 0.09, from: 0.07, to: 0.93, lens: LENS,
    });
    /* THE DOOR: a card with a swell in it under a padded rail */
    const x1 = hx - 0.5;
    const x2 = s0 - 0.03;
    const card = [];
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10;
      const x = x1 + (x2 - x1) * t;
      const belt = f.belt(x) + 0.022;
      const w = min(f.cabin(min(x, hx + 0.3)), z0 + 0.05 + (1 - t) * 0.2) - 0.012;
      card.push([[belt, w], [belt - 0.03, w - 0.028], [belt - 0.09, w - 0.034], [belt - 0.2, w - 0.024], [belt - 0.3, w - 0.05], [belt - 0.42, w - 0.055]].map(([y, z]) => [x, y, s * z, t * 1.32, 0.4 - (belt - y) * 0.95]));
    }
    S.sheet('door', card, s > 0);
    S.sweep('low', card.map((r) => [r[0][0], r[0][1] + 0.004, r[0][2], 0.013, 0.02]), [0, 1, 0], { seg: 8 });
    /* and the bar across it, from behind the seat to under the dash */
    const w = abs(card[4][3][2]) - 0.06;
    S.sweep('tube', through([[dx + 0.12, dy - 0.3, s * w, 0.0165, 0.0165], [dx - 0.15, dy - 0.22, s * w, 0.0165, 0.0165], [hx - 0.5, dy - 0.02, s * w, 0.0165, 0.0165]], 3), [0, 1, 0], { seg: 10, u1: 17.2, turn: 0.4, flip });
  }
  /* the bar over the glass, up against the roof, and THE STRIP across the head
   * of the glass under it, with who it is on it */
  const cross = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t) => [s1 - 0.095, f.roof(s1 - 0.095) - 0.024, t * (z1 - 0.03), 0.0165, 0.0165]);
  S.sweep('tube', cross, [-1, -0.2, 0], { seg: 10, u1: 17.2, turn: 0.5 });
  const down = (k, z) => [s1 + (s0 - s1) * k + 0.004, top + (foot - top) * k - 0.008, z];
  const wide = (k) => z1 + (z0 - z1) * k;
  const strip = [];
  for (const [k, v] of [[0.028, 0.0882], [0.14, 0]]) {
    strip.push([-1, -0.5, 0, 0.5, 1].map((t) => [...down(k, t * wide(k)), t * 0.6, v]));
  }
  S.sheet('strip', strip, false);
  S.sheet('strip', strip, true);
  /* THE MIRROR in the middle, on its stalk from the roof */
  {
    const [x, y] = down(0.19, 0);
    const w = (x - hx) * WIDE;
    const h = (w / 1.5) * (SLOT[1] - SLOT[0]);
    const z = SEAT + BESIDE - w / 2;
    const face = x - 0.05;
    const out = (k) => square(y - h / 2 - k, z - k, y + h / 2 + k, z + w + k, 0.008 + k);
    S.plate('ink', out(0.0085), face, face + 0.024, 0.006, () => []);
    S.plate('edge', out(0.0045), face - 0.0015, face + 0.01, 0.002, () => []);
    S.sweep('ink', [[face + 0.02, y, z + w / 2, 0.008, 0.012], [face + 0.03, y + h * 0.7, z + w / 2, 0.007, 0.01], [s1 + 0.02, top + 0.01, z + w / 2, 0.007, 0.01]], [-1, 0, 0], { seg: 8 });
    const at = face - 0.0022;
    S.quad('mirror', [at, y - h / 2, z, 0, SLOT[0]], [at, y - h / 2, z + w, 1.5, SLOT[0]], [at, y + h / 2, z + w, 1.5, SLOT[1]], [at, y + h / 2, z, 0, SLOT[1]]);
    glass.push({
      x: at, y: y - h / 2, z, out: 0, at: 0, u: w / 1.5, v: w / 1.5, base: SLOT[0], from: SLOT[0], to: SLOT[1], lens: LONG,
    });
  }
  /* THE DRIVER'S LEGS and what is under the feet, for whoever looks down */
  const low = dy - 0.62;
  for (const s of [1, -1]) {
    const z = SEAT + s * 0.11;
    S.sweep('suit', through([[hx + 0.02, low + 0.12, z, 0.085, 0.09], [hx + 0.3, low + 0.2, z + s * 0.03, 0.074, 0.078], [hx + 0.52, low + 0.22, z + s * 0.03, 0.066, 0.066], [hx + 0.7, low + 0.13, z + s * 0.01, 0.056, 0.055], [hx + 0.96, low + 0.02, z - s * 0.01, 0.044, 0.044]], 2), [0, 1, 0], { seg: 10 });
    S.sweep('ink', [[hx + 0.93, low + 0.0, z - s * 0.01, 0.046, 0.044], [hx + 0.99, low - 0.01, z - s * 0.01, 0.05, 0.045], [hx + 1.05, low + 0.05, z - s * 0.01, 0.036, 0.044], [hx + 1.09, low + 0.13, z - s * 0.01, 0.026, 0.042], [hx + 1.1, low + 0.16, z - s * 0.01, 0.004, 0.02]], [-1, 0.3, 0], { seg: 10 });
    S.plate('steel', square(low - 0.02, z - s * 0.01 - 0.036, low + 0.15, z - s * 0.01 + 0.036, 0.01), hx + 1.13, hx + 1.145, 0.003, () => []);
  }
  S.quad('low', [hx - 0.2, low - 0.06, SEAT - 0.32], [hx - 0.2, low - 0.06, SEAT + 0.32], [hx + 1.3, low - 0.06, SEAT + 0.32], [hx + 1.3, low - 0.06, SEAT - 0.32]);
  /* THE ROOF, with two ribs pressed in it */
  const up = (x, z) => [x, f.roof(x) - 0.012 - 0.012 * (z / z1) ** 2, z];
  const ribs = [-1.02, -0.6, -0.2, 0.2, 0.6, 1.02].map((t) => t * z1);
  const along = [s1 + 0.03, s1 - 0.03, hx - 0.05, hx - 0.5];
  S.sheet('mid', along.map((x) => ribs.map((z) => up(x, z))), false);
  S.sheet('mid', along.map((x) => ribs.map((z) => up(x, z))), true);
  for (const z of [-0.86, -0.29, 0.29, 0.86].map((t) => t * z1)) {
    S.sweep('edge', [s1 + 0.012, s1 - 0.09, hx - 0.05, hx - 0.5].map((x) => [x, up(x, z)[1] - 0.002, z, 0.008, 0.022]), [0, -1, 0], { seg: 8, square: 3 });
  }
  return {
    S, dx, dy, s0, glass,
  };
}

/* The cabin with room at its end for so many cars, all of them nowhere. */
function withCars(G, cars) {
  const { position, normal, uv } = G.attributes;
  const n = position.count;
  const more = cars * CAR.length;
  const grown = (a) => {
    const to = new Float32Array((n + more) * a.itemSize);
    to.set(a.array);
    const out = new THREE.BufferAttribute(to, a.itemSize);
    return out;
  };
  G.setAttribute('position', grown(position));
  G.setAttribute('normal', grown(normal));
  G.setAttribute('uv', grown(uv));
  for (let i = n; i < n + more; i += 1) {
    G.attributes.normal.setXYZ(i, -1, 0, 0);
  }
  const ix = Array.from(G.index.array);
  for (let c = 0; c < cars; c += 1) {
    const o = n + c * CAR.length;
    for (let i = 1; i + 1 < CAR.length; i += 1) {
      ix.push(o, o + i, o + i + 1);
    }
  }
  G.setIndex(ix);
  return G;
}

export class Cockpit {
  constructor(car, land) {
    this.car = car;
    const B = car.body;
    const f = linesOf(B);
    const hx = B.to(HEAD[B.id] ?? -0.3);
    this.eye = new THREE.Vector3(hx, f.roof(hx) - 0.19, SEAT);
    this.group = new THREE.Group();
    this.group.name = 'cockpit';
    this.group.visible = false;

    /* The sheet, on the car's own material: the same program with another
     * picture, so there is nothing new to make ready and an hour that changes
     * the car changes this. Two of it, as the car has two: one that is on a
     * drawn thing and on many at once is worked out again every frame. */
    const { userData, name } = car.material;
    const cheap = userData.cheap === true;
    this.art = paintCockpit(B, car.livery, cheap ? 1024 : 2048, land);
    this.skin = carMaterial(this.art, { cheap, name }, userData.car);
    this.cloth = carMaterial(this.art, { cheap, name }, userData.car);

    const {
      S, dx, dy, s0, glass,
    } = cabinOf(B, f, hx, this.eye, SCREEN[B.id] || SCREEN.shiden, cheap);
    this.glass = glass;
    const cabin = S.geometry();
    /* (where the cars in the mirrors are in it) */
    this.first = cabin.attributes.position.count;
    this.inside = new THREE.Mesh(withCars(cabin, glass.length * SEEN), this.skin);
    this.near = [];
    this.seen = [];
    this.shown = 0;
    this.inside.name = 'cockpit:cabin';
    this.wheel = new THREE.Mesh(wheelOf(cheap).geometry(), this.skin);
    this.wheel.name = 'cockpit:wheel';
    this.tilt = new THREE.Group();
    this.tilt.position.set(hx + 0.52, this.eye.y - 0.255, SEAT);
    this.tilt.rotation.z = -0.3;
    const { G, parts } = glovesOf(cheap);
    this.parts = parts;
    this.as = [G.attributes.position.array.slice(), G.attributes.normal.array.slice()];
    this.moved = false;
    this.hold = new Hold();
    this.gearAt = null;
    this.gloves = new THREE.Mesh(G, this.skin);
    this.gloves.name = 'cockpit:gloves';
    this.tilt.add(this.wheel, this.gloves);
    this.tilt.updateMatrix();
    this.sleeves = new THREE.InstancedMesh(sleeveOf(cheap).geometry(), this.cloth, 2);
    this.sleeves.name = 'cockpit:sleeves';
    this.sleeves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sits = [1, -1].map((s) => new THREE.Vector3(hx + ELBOW[0], this.eye.y + ELBOW[1], SEAT + s * ELBOW[2]));
    this.elbow = this.sits.map((v) => v.clone());
    this.wrist = [new THREE.Vector3(), new THREE.Vector3()];
    this.rests = [1, -1].map((s) => new THREE.Vector3(WRIST[0], WRIST[1], s * WRIST[2]).applyMatrix4(this.tilt.matrix));
    this.arms(0, 0);

    /* THE SCREEN, over the wheel */
    this.canvas = document.createElement('canvas');
    this.canvas.width = 384;
    this.canvas.height = 192;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = THREE.LinearFilter;
    this.lit = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.125), this.lit);
    this.screen.position.set(dx - 0.062, dy - 0.052, SEAT);
    this.screen.rotation.set(0, -Math.PI / 2, 0);
    this.screen.rotateX(-0.12);
    this.drawn = 0;
    this.says = '';

    /* the car's own skin round the driver, with the deck the cabin stands on
     * cut out of it: what is under there is the inside of the car */
    const open = buildShell(B, { cabin: false }).shell;
    const at = open.attributes.position;
    const ix = open.index.array;
    const keep = [];
    for (let i = 0; i < ix.length; i += 3) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let k = 0; k < 3; k += 1) {
        x += at.getX(ix[i + k]) / 3;
        y += at.getY(ix[i + k]) / 3;
        z += at.getZ(ix[i + k]) / 3;
      }
      /* (nor what is behind the seat, which nobody in it can look at, nor
       * what faces well away from it, which is never drawn for being sent) */
      X.fromBufferAttribute(at, ix[i]);
      Y.fromBufferAttribute(at, ix[i + 1]).sub(X);
      Z.fromBufferAttribute(at, ix[i + 2]).sub(X);
      Y.cross(Z).normalize();
      Z.set(hx - x, this.eye.y - y, SEAT - z).normalize();
      const gone = max(at.getX(ix[i]), at.getX(ix[i + 1]), at.getX(ix[i + 2])) < hx - 0.75 || Y.dot(Z) < -0.25;
      const inside = x < s0 - 0.02 && x > hx - 0.75 && Math.abs(z) < f.cabin(Math.min(x, hx + 0.3)) - 0.02 && y > f.belt(x) - 0.16;
      if (!inside && !gone) {
        keep.push(ix[i], ix[i + 1], ix[i + 2]);
      }
    }
    open.setIndex(keep);
    this.open = new THREE.Mesh(open, car.material);
    this.open.name = 'cockpit:shell';
    for (const m of [this.inside, this.wheel, this.gloves, this.sleeves, this.open]) {
      m.castShadow = false;
      m.receiveShadow = m === this.open;
      m.frustumCulled = false;
    }
    this.group.add(this.inside, this.tilt, this.sleeves, this.screen, this.open);
    car.lean.add(this.group);
  }

  /* The wheel with the gloves on it, and the dash with its screen and the
   * pillars, on the screen or not: the seat's own setting
   * (src/car/seatview.js). */
  wheelOn(on) {
    this.tilt.visible = on;
    this.sleeves.visible = on;
  }

  /* The hands with the wheel at `a`, dt seconds on, and each forearm from its
   * elbow to its glove. While both are where they took hold the gloves are one
   * thing turned with the wheel, which is nearly always; when one lets go, or
   * a finger goes for a paddle, they are put where they are by hand. */
  arms(a, dt) {
    const h = this.hold;
    h.turn(a, dt);
    if (h.still) {
      if (this.moved) {
        this.moved = false;
        const { position, normal } = this.gloves.geometry.attributes;
        position.array.set(this.as[0]);
        normal.array.set(this.as[1]);
        position.needsUpdate = true;
        normal.needsUpdate = true;
      }
      this.gloves.rotation.x = a;
    } else {
      this.gloves.rotation.x = 0;
      this.pose();
    }
    for (let i = 0; i < 2; i += 1) {
      const s = i ? -1 : 1;
      const c = Math.cos(h.at[i]);
      const n = Math.sin(h.at[i]);
      const z = s * (WRIST[2] + h.in[i] + h.off[i] * OFF[1]);
      const w = this.wrist[i].set(WRIST[0] - (h.off[i] + h.tap[i] * TUG) * OFF[0], WRIST[1] * c - z * n, WRIST[1] * n + z * c).applyMatrix4(this.tilt.matrix);
      this.elbow[i].subVectors(w, this.rests[i]).multiplyScalar(ALONG).add(this.sits[i]);
      X.subVectors(this.elbow[i], w);
      const l = X.length();
      X.divideScalar(l);
      Z.set(0, 0, 1).cross(X).normalize();
      Y.crossVectors(X, Z);
      M.makeBasis(X.multiplyScalar(l), Z, Y);
      M.setPosition(w);
      this.sleeves.setMatrixAt(i, M);
    }
    this.sleeves.instanceMatrix.needsUpdate = true;
  }

  /* Each part of each glove: a finger round its knuckle, then the hand off the
   * rim, then round the wheel. */
  pose() {
    const h = this.hold;
    const { position, normal } = this.gloves.geometry.attributes;
    const P = position.array;
    const N = normal.array;
    const [P0, N0] = this.as;
    this.parts.forEach(([from, to], k) => {
      const i = k < 5 ? 0 : 1;
      const s = i ? -1 : 1;
      const f = k % 5;
      const open = s * (f ? h.off[i] * OPEN + (f === 1 ? h.tap[i] * TAP : 0) : 0);
      const co = Math.cos(open);
      const so = Math.sin(open);
      const c = Math.cos(h.at[i]);
      const n = Math.sin(h.at[i]);
      const kz = s * KNUCKLE[1];
      const dx = -(h.off[i] + h.tap[i] * TUG) * OFF[0];
      const dz = s * (h.in[i] + h.off[i] * OFF[1]);
      for (let q = from * 3; q < to * 3; q += 3) {
        const x = P0[q] - KNUCKLE[0];
        const z = P0[q + 2] - kz;
        const y = P0[q + 1];
        const w = x * so + z * co + kz + dz;
        P[q] = x * co - z * so + KNUCKLE[0] + dx;
        P[q + 1] = y * c - w * n;
        P[q + 2] = y * n + w * c;
        const nz = N0[q] * so + N0[q + 2] * co;
        N[q] = N0[q] * co - N0[q + 2] * so;
        N[q + 1] = N0[q + 1] * c - nz * n;
        N[q + 2] = N0[q + 1] * n + nz * c;
      }
    });
    this.moved = true;
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }

  dashOn(on) {
    this.inside.visible = on;
    this.screen.visible = on;
  }

  show(on) {
    if (this.group.visible !== on) {
      this.group.visible = on;
      this.car.shell.visible = !on;
    }
  }

  /* Who is behind `me`, of all the `cars` there are (../../maps/gtring/cars.js),
   * in each mirror. */
  behind(me, cars) {
    const { near } = this;
    near.length = 0;
    for (const b of cars) {
      if (b === me || !(b.on || b.still) || !b.car.visible) {
        continue;
      }
      const x = b.x - me.x;
      const z = b.z - me.z;
      const back = -(x * me.hx + z * me.hz);
      if (back > 0 && back < FAR) {
        const c = this.seen[near.length] || (this.seen[near.length] = { b: null, back: 0, side: 0 });
        c.b = b;
        c.back = back;
        c.side = z * me.hx - x * me.hz;
        near.push(c);
      }
    }
    if (!near.length && !this.shown) {
      return;
    }
    near.sort(NEARER);
    this.shown = near.length;
    const { position, uv } = this.inside.geometry.attributes;
    const P = position.array;
    const U = uv.array;
    let i = this.first;
    const from = i;
    for (const g of this.glass) {
      let left = SEEN;
      for (let c = 0; c < near.length && left; c += 1) {
        const b = near[c];
        /* from the glass to its nose */
        const far = b.back + g.at - 2.2;
        const k = g.lens / far;
        const u = GOES[0] + (b.side - g.out) * k;
        const v = GOES[1] - OVER * k;
        if (far < NEAR || u + k < 0.1 || u - k > 1.4) {
          continue;
        }
        left -= 1;
        const V = REAR[b.b.wears % REAR.length];
        for (const [a, h] of CAR) {
          /* no further than the rim of the glass, and the picture with it */
          const q = max(0.07, min(1.43, u + a * k));
          const w = max(g.from, min(g.to, v + h * k));
          P[i * 3] = g.x - 0.0006 * (left + 1);
          P[i * 3 + 1] = g.y + (w - (g.base || 0)) * g.v;
          P[i * 3 + 2] = g.z + q * g.u;
          U[i * 2] = V.x + V.w * (0.5 + (q - u) / k / 2);
          U[i * 2 + 1] = 1 - (V.y + V.h * (1 - (w - v) / k / 1.1));
          i += 1;
        }
      }
      for (let n = left * CAR.length; n > 0; n -= 1) {
        P[i * 3] = 0;
        P[i * 3 + 1] = 0;
        P[i * 3 + 2] = 0;
        i += 1;
      }
    }
    for (const a of [position, uv]) {
      a.clearUpdateRanges();
      a.addUpdateRange(from * a.itemSize, (i - from) * a.itemSize);
      a.needsUpdate = true;
    }
  }

  /* steer is the road wheels', radians, right positive. */
  set(steer, D, now) {
    const a = Math.max(-4.7, Math.min(4.7, steer * RATIO)) + (D.kick || 0);
    if (this.gearAt !== null && D.goes !== this.gearAt) {
      this.hold.pull(D.goes > this.gearAt);
    }
    this.gearAt = D.goes;
    if (a !== this.wheel.rotation.x || !this.hold.still) {
      this.wheel.rotation.x = a;
      this.arms(a, D.dt);
    }
    if (now - this.drawn < 80) {
      return;
    }
    this.drawn = now;
    /* drawn when there is something else to read on it, and not before */
    const lamps = Math.round(max(0, min(1, (D.revs - 0.4) / 0.58)) * LAMPS);
    const gear = D.gear < 0 ? 'R' : String(D.gear || 'N');
    const v = String(Math.round(D.v * 3.6));
    const says = `${lamps}|${gear}|${v}|${D.place}|${D.lap}|${D.said}|${D.delta < 0}`;
    if (says === this.says) {
      return;
    }
    this.says = says;
    this.read(lamps, gear, v, D);
  }

  /* Lamps along the top for when to change up, the gear in its own box, how
   * fast and where in the race either side of it. */
  read(lamps, gear, v, D) {
    const { g } = this;
    const up = lamps >= LAMPS - 1;
    g.fillStyle = '#12101c';
    g.fillRect(0, 0, 384, 192);
    g.fillStyle = '#221e33';
    g.beginPath();
    g.moveTo(0, 42);
    g.lineTo(384, 42);
    g.lineTo(384, 78);
    g.lineTo(0, 120);
    g.fill();
    for (let i = 0; i < LAMPS; i += 1) {
      const on = i < lamps;
      g.fillStyle = INK;
      g.beginPath();
      g.arc(26 + i * 25.5, 23, 11.5, 0, PI * 2);
      g.fill();
      g.fillStyle = up ? '#ff4a3a' : (on ? (i > 10 ? '#ff4a3a' : (i > 6 ? '#ffc83d' : '#58e6a8')) : '#3a3550');
      g.beginPath();
      g.arc(26 + i * 25.5, 22, 9, 0, PI * 2);
      g.fill();
      if (on) {
        g.fillStyle = 'rgba(255,255,255,0.75)';
        g.beginPath();
        g.arc(23 + i * 25.5, 19, 2.6, 0, PI * 2);
        g.fill();
      }
    }
    /* clear of the wheel's own face, which is over the foot of the screen */
    g.lineJoin = 'round';
    g.fillStyle = up ? '#ff4a3a' : '#fbf3e2';
    g.beginPath();
    g.moveTo(152, 46);
    g.lineTo(240, 46);
    g.lineTo(231, 146);
    g.lineTo(143, 146);
    g.fill();
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = '900 italic 104px Arial Black, Arial, sans-serif';
    g.fillText(gear, 189, 133);
    g.fillStyle = '#fbf3e2';
    g.font = '900 italic 46px Arial, sans-serif';
    g.fillText(v, 96, 84);
    g.fillText(D.place, 290, 84);
    g.font = '700 24px Arial, sans-serif';
    g.fillStyle = '#a9bfe6';
    g.fillText(D.lap, 284, 110);
    /* (how far up or down on the best lap, while there is one to be up on:
     * lower than this the horn of the wheel is in the way) */
    if (D.said) {
      g.fillStyle = D.delta < 0 ? '#58e6a8' : '#ff8d78';
      g.font = '900 25px Arial, sans-serif';
    }
    g.fillText(D.said || 'km/h', 100, 110);
    this.tex.needsUpdate = true;
  }

  dispose() {
    this.show(false);
    this.group.removeFromParent();
    this.inside.geometry.dispose();
    this.wheel.geometry.dispose();
    this.gloves.geometry.dispose();
    this.sleeves.geometry.dispose();
    this.sleeves.dispose();
    this.open.geometry.dispose();
    this.screen.geometry.dispose();
    this.lit.dispose();
    this.skin.dispose();
    this.cloth.dispose();
    this.art.dispose();
    this.tex.dispose();
  }
}
