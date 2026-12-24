/*
 * drclay.js: COPPER HOLLOW, dressed. A circuit in red hills with tall pines
 * right up to it: a pit straight along the top, a drop into a creek and up
 * again through four bends, a long back straight, and at the end of that the
 * dip the drift cars are judged in, with a bridge over the way out of it.
 *
 * Nearly all of what people come for there is the ground, which is measured
 * (../real/drclay.js), so what is built here is what stands along a road:
 * rails, kerbs, the bridges, the pits, and people on the banks.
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

import { coverOf } from '../cover.js';

/* The pit straight is straight, so a place by it is so far along and so far
 * to the right of it. */
const by = (s, d) => [48 + 0.843 * s - 0.538 * d, -503 + 0.538 * s + 0.843 * d];
/* The loop of tar beside the way up out of the dip, where cars turn round. */
const LOOP = [[-284, -352], [-266, -350], [-249, -350], [-238, -355], [-234, -364], [-238, -375], [-248, -384], [-258, -389], [-269, -393]];
const ribbon = (P, w) => {
  const L = [];
  const R = [];
  P.forEach(([x, z], k) => {
    const [ax, az] = P[Math.max(0, k - 1)];
    const [bx, bz] = P[Math.min(P.length - 1, k + 1)];
    const l = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
    const [nx, nz] = [(-(bz - az) / l) * w, ((bx - ax) / l) * w];
    L.push(x + nx, z + nz);
    R.unshift(x - nx, z - nz);
  });
  /* the far side is walked back the other way, two numbers at a time */
  const back = [];
  for (let k = 0; k < R.length; k += 2) {
    back.push(R[k + 1], R[k]);
  }
  return [...L, ...back];
};
const circle = (x, z, r, n = 18) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * 6.2831853) * r, z + Math.sin((k / n) * 6.2831853) * r]).flat();

/* THE RAILS, both sides of all of it but the pit straight, further back where
 * a car leaves the road: [side, from, to, metres past the tar]. */
const RAILS = [
  [0, 352, 392, 9], [0, 392, 640, 24], [0, 640, 1130, 11], [0, 1130, 1230, 20], [0, 1230, 1400, 11], [0, 1400, 1940, 9], [0, 1940, 2110, 24], [0, 2110, 2280, 22], [0, 2280, 3490, 8.5], [0, 3490, 3560, 12], [0, 3560, 3690, 26], [0, 3690, 3744, 15], [0, 3790, 3920, 8.5], [0, 3920, 4040, 14],
  [1, 372, 560, 12], [1, 560, 800, 9], [1, 800, 940, 13], [1, 940, 1040, 16], [1, 1040, 1230, 11], [1, 1230, 1420, 13], [1, 1420, 1540, 20], [1, 1540, 1960, 9], [1, 1960, 2260, 13], [1, 2260, 3500, 8.5], [1, 3500, 3600, 19], [1, 3790, 3920, 9],
];
/* piles of tyres in front of the rail where a car comes at it straight */
const TYRES = [[0, 476, 500, 22.6], [1, 1462, 1482, 18.6], [0, 2046, 2070, 22.6], [1, 3544, 3570, 17.4], [0, 3606, 3636, 24.4]];
/* THE BANKS PEOPLE SIT ON: [side, from, to, past the tar from, to, how many] */
const BANKS = [[0, 3560, 3690, 30, 52, 120], [0, 3692, 3742, 25, 42, 40], [1, 3500, 3580, 23, 46, 60], [0, 3792, 3900, 12, 30, 50], [1, 3800, 3900, 13, 34, 50], [0, 400, 600, 28, 46, 60], [1, 1060, 1210, 15, 44, 70], [1, 1300, 1420, 17, 50, 50], [1, 2110, 2240, 18, 40, 30],
  /* and down the long straights, a few cars pulled up to the rail and who came in them */
  [0, 670, 760, 14, 26, 9], [1, 1600, 1690, 12, 26, 9], [0, 1760, 1850, 12, 26, 9], [1, 2340, 2430, 11, 24, 10], [0, 2470, 2545, 11, 24, 9], [1, 2700, 2790, 11, 24, 10], [0, 2900, 2990, 11, 24, 10], [1, 3120, 3210, 11, 24, 10], [0, 3300, 3390, 11, 24, 10]];

const D = {
  kerbs: [
    [1, 436, 520, 1, 0.07], [0, 560, 620, 1, 0.06], [0, 780, 826, 0.9, 0.07], [1, 840, 884, 0.9, 0.07], [0, 948, 1018, 0.9, 0.07], [1, 1140, 1216, 0.9, 0.07], [0, 1262, 1322, 0.9, 0.07], [1, 1346, 1402, 0.9, 0.07], [0, 1422, 1482, 1, 0.08], [1, 1496, 1560, 1, 0.06],
    [1, 1996, 2078, 1, 0.07], [0, 2088, 2140, 1, 0.06], [1, 2164, 2214, 1, 0.07], [0, 2224, 2300, 1, 0.06], [0, 3532, 3570, 1.1, 0.08], [1, 3592, 3656, 1.1, 0.08], [0, 3664, 3732, 1.1, 0.06], [1, 3756, 3790, 0.9, 0.06], [1, 3950, 4016, 0.9, 0.07],
  ],
  slides: [
    { from: 396, to: 560, dir: 1, clip: 480, angle: 0.5, deep: 0.8, wide: 1, n: 60 },
    { from: 1416, to: 1512, dir: -1, clip: 1446, angle: 0.7, deep: 0.9, wide: 1, n: 60 },
    { from: 1990, to: 2100, dir: 1, clip: 2050, angle: 0.66, deep: 0.9, wide: 1, n: 60 },
    { from: 2140, to: 2250, dir: 1, clip: 2196, angle: 0.66, deep: 0.9, wide: 1, n: 60 },
    { from: 3486, to: 3588, dir: -1, clip: 3552, angle: 0.74, deep: 1, wide: 1.3, n: 130 },
    { from: 3588, to: 3706, dir: 1, clip: 3620, angle: 0.84, deep: 1, wide: 1.3, n: 140 },
    { from: 3740, to: 3850, dir: 1, clip: 3774, angle: 0.62, deep: 0.9, wide: 1.2, n: 110 },
  ],
  start: 'white',
  picture: 2048,
  patches: [[150, 190, -5, 0], [610, 640, 0, 5], [1100, 1124, -5, 5], [1700, 1760, -5, 0], [2420, 2470, 0, 5], [2980, 3050, -5, 0], [3400, 3416, -5, 5], [3840, 3870, 0, 5]],
  areas: [
    /* the pit lane and all of the paddock behind it, and the one across the road */
    ['tar', ...by(-10, 12), ...by(350, 12), ...by(350, 66), ...by(250, 84), ...by(40, 66), ...by(-10, 34)],
    ['tar', ...by(60, -26), ...by(330, -26), ...by(330, -60), ...by(230, -104), ...by(110, -86), ...by(60, -60)],
    /* the field cars are left in, and the round pad in the far loop */
    ['tar', -50, -205, -20, -210, 120, -85, 95, -38, -45, -150],
    ['tar', ...circle(-222, 920, 27)],
    ['new', ...ribbon(LOOP, 5)],
    /* the traps, stones and red clay, as the photograph has them */
    ['dust', 432, -261, 456, -251, 464, -226, 461, -193, 448, -130, 439, -130, 448, -171, 444, -215],
    ['dust', 100, 235, 108, 268, 88, 318, 48, 350, 12, 362, 34, 330, 70, 290, 85, 240],
    ['dust', -183, 487, -129, 488, -139, 508, -142, 560, -146, 575, -165, 540, -191, 512],
    ['dust', -283, -405, -330, -372, -344, -322, -315, -298, -296, -270, -309, -300, -314, -318, -308, -342, -298, -366],
    ['dust', -284, -297, -262, -302, -254, -339, -222, -336, -236, -262, -250, -267],
    ['dust', -129, 1061, -123, 1077, -132, 1096, -161, 1114, -181, 1112, -176, 1098, -154, 1089, -135, 1071],
    ['dirty', -232, -470, -270, -410, -250, -396, -206, -448],
  ],
  lines: [],
  trees: [],
  clear: [],
  furnish: true,
  build,
};
export default D;

function build(K) {
  const { C } = K;
  const L = C.length;
  const wrap = (s) => ((s % L) + L) % L;
  const half = (s) => C.half[Math.round(wrap(s) / C.step) % C.n];
  /* a line along the road: a point every twelve metres, and every five in a bend */
  const way = (side, a, b, past) => {
    const at = [];
    for (let s = a; ;) {
      const p = K.pointAt(wrap(s), (side ? 1 : -1) * (half(s) + past), {});
      at.push(p.x, p.z);
      if (s >= b) {
        return at;
      }
      s = Math.min(b, s + (Math.abs(C.k[Math.round(wrap(s) / C.step) % C.n]) > 0.006 ? 5 : 12));
    }
  };
  D.lines = [];
  D.trees = [];

  for (const [side, a, b, past] of RAILS) {
    K.line({ kind: 'armco', at: way(side, a, b, past), face: side ? -1 : 1, every: 12, name: 'guard rail' });
  }
  for (const [side, a, b, past] of TYRES) {
    K.line({ kind: 'tyres', at: way(side, a, b, past), every: 8, name: 'tyres' });
  }
  bridges(K, half);
  pits(K, way, half);
  dip(K, half);
  banks(K, half);
  boards(K, way);
  return { x: -262, z: -372, deg: 180 };
}

/* THE BRIDGES: the one over the way out of the dip, which carries a road and
 * the biggest board in the place, and two a person walks over. */
function bridges(K, half) {
  const span = (s, high, wide, reach, { m = 'dhConcrete', rail = 'dhRed', name, print = null, size = 1.9 }) => {
    const F = K.lap(s, 0);
    const w = half(s);
    const v = wide / 2;
    F.box(m, -v, high, -reach, v, high + 0.9, reach, { name, foot: true });
    for (const g of [-1, 1]) {
      F.box(rail, g * v - 0.08, high + 0.9, -reach, g * v + 0.08, high + 1.9, reach, { name, foot: true });
      /* its legs, and the ends of it let into the banks */
      for (const at of [w + 4.6, reach - 2.4]) {
        const p = F.p(0, 0, g * at);
        const deep = Math.max(1, F.y + high - K.G.floor(p[0], p[2])) + 1;
        F.box('dhConcreteDark', -v + 0.3, high - deep, g * at - 0.55, v - 0.3, high, g * at + 0.55, { name: 'pier' });
      }
      if (print) {
        const u = g * (v + 0.16);
        F.box('dhIron', Math.min(u, g * (v + 0.02)), high - 0.5, -w - 1.4, Math.max(u, g * (v + 0.02)), high + size - 0.1, w + 1.4, { name });
        F.print(g > 0 ? 'u+' : 'u-', u, 0, high - 0.4, 2 * w + 2, size - 0.2, print);
      }
    }
    /* no tree grows up through it */
    for (let q = -reach; q <= reach; q += 3) {
      const p = F.p(0, 0, q);
      K.take(p[0] - v - 2, p[2] - v - 2, p[0] + v + 2, p[2] + v + 2);
    }
    return F;
  };
  const A = span(3765, 5.6, 8, 27, { name: 'road bridge', print: 'ring', size: 2.5 });
  K.gap(A, 0, 0, 11, 0.6, 5, 'Under the road bridge');
  const E = span(76, 6, 3, 21, { m: 'dhWhite', name: 'foot bridge', print: 'one' });
  K.gap(E, 0, 0, 11, 0.6, 5.4, 'Under the start bridge');
  const I = span(2572, 6, 3, 19, { m: 'dhWhite', rail: 'dhShutterBlue', name: 'foot bridge', print: 'straight' });
  K.gap(I, 0, 0, 11, 0.6, 5.4, 'Under the straight bridge');
}

/* THE PITS along the inside of the straight, their wall, a tower with the
 * times on it, stands across the road, and what a paddock is full of. */
function pits(K, way, half) {
  const { R } = K;
  K.line({ kind: 'concrete', at: way(1, 20, 352, 5), high: 0.95, plain: true, colour: 0xf1ebdd, every: 16, face: -1, prints: ['ring', null, 'tengu', 'shiden', null, 'fly', 'okami', null, 'raiko', 'bolt'], each: 4, band: [0.16, 0.8], name: 'pit wall' });
  K.line({ kind: 'concrete', at: way(0, -56, 352, 5), high: 0.95, plain: true, colour: 0xf1ebdd, every: 16, name: 'wall' });
  K.line({ kind: 'fence', at: way(0, 84, 236, 5), up: 0.95, high: 2.2, every: 8, name: 'debris fence' });
  const DOOR = ['dhShutterBlue', 'dhRed', 'dhTeal', 'dhNavy', 'dhOrange'];
  const F = K.lap(104, half(104) + 27);
  const n = 13;
  const each = 13;
  for (let k = 0; k < n; k += 1) {
    const u = k * each;
    const p = F.p(u + each / 2, 0, 6);
    const y = K.G.floor(p[0], p[2]) - F.y;
    F.box('dhWhite', u, y - 1.4, 0, u + each, y + 4.6, 12, { name: 'pit building' });
    F.box('dhConcrete', u - 0.1, y + 4.6, -2.6, u + each + 0.1, y + 4.95, 12.2, { name: 'pit roof', foot: true });
    for (const d of [0.7, 6.9]) {
      const open = R.chance(0.5);
      F.inset('v-', 0, u + d, y + 0.1, 5.4, 3.5, open ? 'dhIron' : DOOR[(k + (d > 3 ? 2 : 0)) % DOOR.length], { sill: false });
    }
    if (k > 3 && k < 10) {
      F.box('dhWhite', u, y + 4.95, 1.4, u + each, y + 8, 11, { name: 'pit rooms' });
      F.box('dhWindow', u + 0.4, y + 5.6, 1.3, u + each - 0.4, y + 7.3, 1.42, { solid: false });
      F.box('dhRed', u - 0.1, y + 8, 0.6, u + each + 0.1, y + 8.35, 11.4, { solid: false, foot: true });
    }
    if (R.chance(0.7)) {
      const q = F.p(u + R.range(2, 11), 0, -4.6);
      K.person(q[0], K.G.floor(q[0], q[2]), q[2], false);
    }
  }
  /* the tower */
  const T = K.lap(62, half(62) + 25);
  T.box('dhWhite', 0, -1.4, 0, 9, 15, 8, { name: 'tower' });
  for (const h of [2.4, 5.6, 8.8, 12]) {
    T.box('dhWindow', -0.05, h, -0.05, 9.05, h + 1.7, 8.05, { solid: false });
  }
  T.box('dhRed', -0.8, 15, -0.8, 9.8, 15.6, 8.8, { name: 'tower', foot: true });
  T.box('dhIron', 0.6, 15.6, -0.1, 8.4, 18.2, 0.2, { name: 'tower' });
  T.print('v-', -0.1, 4.5, 15.8, 7.4, 2.2, 'ringS');
  K.flag(...[0, 2].map((c) => T.p(4.5, 0, 12)[c]), 12, 'dhRed');
  /* the start's gantry */
  const S = K.lap(40, 0);
  const w = half(40) + 4;
  for (const v of [-w, w]) {
    S.truss('dhMetal', [0, -0.3, v], [0, 6.4, v], 0.6);
  }
  S.box('dhIron', -0.34, 5.6, -w - 0.4, 0.34, 7.7, w + 0.4, { name: 'start gantry', foot: true });
  S.print('u-', -0.34, 0, 5.75, 15.4, 1.8, 'ring');
  S.print('u+', 0.34, 0, 5.75, 15.4, 1.8, 'two');
  K.gap(S, 0, 0, 12, 0.4, 5.3, 'The start gantry');
  /* the stands across the road from them */
  for (const [a, b, roof] of [[92, 138, true], [146, 192, true], [200, 236, false]]) {
    const p = K.pointAt(b, -(half(b) + 8), {});
    const q = K.pointAt(a, -(half(a) + 8), {});
    K.stand(p.x, p.z, q.x, q.z, { rows: 8, deep: 0.86, rise: 0.48, back: 'dhRed', roof });
  }
  /* the lorries, each with a tent and a car beside it */
  const CAB = ['dhRed', 'dhShutterBlue', 'dhTeal', 'dhOrange', 'dhNavy'];
  const MARK = ['tengu', 'shiden', 'okami', 'raiko', 'wave'];
  for (let k = 0; k < 9; k += 1) {
    const [x, z] = by(96 + k * 22, 56);
    const [tx, tz] = by(96 + k * 22, 66);
    K.lorry(x, z, tx, tz, { m: 'dhWhite', cab: CAB[k % 5], print: MARK[k % 5] });
    const [ax, az] = by(104 + k * 22, 57);
    const [bx, bz] = by(105 + k * 22, 57);
    K.tent(ax, az, bx, bz, { l: 6, w: 5.2, m: k % 2 ? 'dhWhite' : 'dhTent', trim: CAB[(k + 2) % 5], high: 2.5 });
    const [cx, cz] = by(107 + k * 22, 57);
    K.car(cx, cz, -0.538, 0.843, 'coupe', [0xd23c3a, 0x2a6fd0, 0x2aa49a, 0xf2a03a, 0x26242e][k % 5]);
  }
  for (const [s, d, e, full] of [[90, -40, 310, 0.45], [120, -54, 290, 0.35]]) {
    K.row(...by(s, d), ...by(e, d), -0.538, 0.843, 2.9, full);
  }
  for (let k = 0; k < 2; k += 1) {
    K.row(-38 + k * 6 + 14, -196 + k * 16, 76 + k * 6, -98 + k * 16, 0.63, -0.77, 2.9, 0.5);
  }
}

/* THE DIP: the judges' tower on the inside, a stand each side of the way up,
 * and round the loop of tar what a drift event brings with it. */
function dip(K, half) {
  const J = K.at(-226, -340, -300, -330);
  for (const [u, v] of [[-2, -2.4], [2, -2.4], [-2, 2.4], [2, 2.4]]) {
    J.post('dhMetal', u, v, -1, 4.4, 0.12, { name: 'judges tower' });
  }
  J.box('dhConcrete', -2.6, 4.4, -3, 2.6, 4.7, 3, { name: 'judges tower', foot: true });
  J.box('dhWhite', -2.4, 4.7, -2.8, 1.2, 7.1, 2.8, { name: 'judges tower' });
  J.box('dhWindow', 1.18, 5.5, -2.5, 1.26, 6.8, 2.5, { solid: false });
  J.box('dhRed', -2.8, 7.1, -3.2, 2.9, 7.4, 3.2, { name: 'judges tower', foot: true });
  J.print('u+', 1.3, 0, 4.72, 5.2, 0.7, 'ringS');
  /* a stand on a hill goes up it in steps, each as long as the hill lets it,
   * with a wall under it where the ground falls away */
  const stand = (a, b, n, side, past, o) => {
    for (let k = 0; k < n; k += 1) {
      const [f, t] = [a + ((b - a) * k) / n + 0.4, a + ((b - a) * (k + 1)) / n - 0.4];
      const [p, q] = (side > 0 ? [f, t] : [t, f]).map((s) => K.pointAt(s, side * (half(s) + past), {}));
      const deep = 0.86 * o.rows;
      const l = Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z));
      const E = K.at(p.x, p.z, q.x, q.z, 0);
      const floors = [[0, 0], [l, 0], [0, deep], [l, deep]].map(([u, v]) => {
        const c = E.p(u, 0, v);
        return K.G.floor(c[0], c[2]);
      });
      const y = Math.max(floors[0], floors[1]);
      const low = Math.min(...floors);
      E.box('dhConcreteDark', 0, low - 0.6, 0.05, l, y + 0.2, deep, { name: 'stand' });
      K.stand(p.x, p.z, q.x, q.z, { deep: 0.86, rise: 0.5, back: 'dhNavy', y, ...o });
    }
  };
  stand(3694, 3742, 4, -1, 16.5, { rows: 7 });
  stand(3492, 3532, 3, 1, 21, { rows: 7 });
  for (const [x, z, tx, tz, m, trim] of [[-214, -352, -224, -356, 'dhTent', 'dhRed'], [-214, -362, -224, -366, 'dhWhite', 'dhShutterBlue'], [-216, -374, -226, -376, 'dhTent', 'dhTeal'], [-222, -388, -230, -384, 'dhWhite', 'dhOrange']]) {
    if (K.room(x, z, 3, 6)) {
      K.tent(x, z, tx, tz, { l: 4, w: 4, m, trim, high: 2.4 });
      K.person(x - 3, K.G.floor(x - 3, z), z, false);
    }
  }
  K.lorry(-204, -372, -204, -362, { m: 'dhWhite', cab: 'dhRed', print: 'tengu' });
  K.lorry(-198, -358, -198, -348, { m: 'dhWhite', cab: 'dhNavy', print: 'shiden' });
}

/* PEOPLE ON THE GRASS, a blanket here and there, their cars behind them. */
function banks(K, half) {
  const { R } = K;
  const over = coverOf();
  for (const [side, a, b, near, far, n] of BANKS) {
    for (let k = 0; k < n; k += 1) {
      const s = R.range(a, b);
      const t = R.next();
      const p = K.pointAt(s, (side ? 1 : -1) * (half(s) + near + (far - near) * t * t), {});
      if (over.wood(p.x, p.z) > 1 || !K.room(p.x, p.z, 0.5, near * 0.7)) {
        continue;
      }
      K.person(p.x, K.G.floor(p.x, p.z), p.z, R.chance(0.35));
    }
    for (let s = a + 6; s < b - 6; s += R.range(14, 24) * (n < 12 ? 2 : 1)) {
      const F = K.beside(s, side ? 1 : -1, far + 5);
      if (over.wood(F.x, F.z) < 1 && K.room(F.x, F.z, 3, 10)) {
        const pick = R.next();
        if (pick < 0.4) {
          const q = F.p(4, 0, 0);
          K.tent(F.x, F.z, q[0], q[2], { l: 3, w: 3, m: pick < 0.2 ? 'dhTent' : 'dhWhite', trim: pick < 0.1 ? 'dhRed' : (pick < 0.3 ? 'dhTeal' : 'dhShutterBlue') });
        } else {
          K.car(F.x, F.z, F.hx, F.hz, pick < 0.7 ? 'truck' : 'van', [0xb8322c, 0xe8e4da, 0x2c4a7c, 0x6c7078, 0xd9a13a][Math.floor(R.next() * 5)]);
        }
      }
    }
  }
}

/* WHAT IS WRITTEN ALONG IT, boards in front of the rail. */
function boards(K, way) {
  const RED = ['tengu', 'fly', 'shiden', 'okami', 'stripe', 'raiko', 'wave', 'fly'];
  for (const [side, a, b, past] of [[0, 480, 556, 21.4], [0, 1158, 1206, 17.4], [0, 2030, 2100, 21.4], [0, 2460, 2540, 7.4], [0, 3420, 3484, 7.4], [0, 3606, 3646, 23], [0, 3700, 3740, 13.8], [0, 3800, 3880, 7.4]]) {
    K.line({ kind: 'boards', at: way(side, a, b, past), every: 5, prints: RED, each: 5, face: side ? -1 : 1, name: 'board' });
  }
}
