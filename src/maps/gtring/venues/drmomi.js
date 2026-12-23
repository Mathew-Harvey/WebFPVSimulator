/*
 * drmomi.js: how Momijisawa Circuit is dressed: what stands there, what is
 * painted there and where its cars slide. x runs east, z south, metres, as
 * the survey has them (../real/drmomi.js); places on the lap are metres round
 * it. Read off the survey's photograph: which is which is in
 * docs/venues-drmomi.md.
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

/* The way the straight runs, from the hairpin up to the last corner, and to
 * the right of that: everything by the pits is square to it. */
const E = [0.755, -0.656];
/* along the pits: `u` metres up from a place and `v` to the right of it */
const by = (x, z, u, v) => [x + E[0] * u - E[1] * v, z + E[1] * u + E[0] * v];
/* n lines from x, z, each `step` further up the pits, `l` long across them */
const bays = (n, x, z, step, l) => Array.from({ length: n }, (_, k) => ['white', 0.12, ...by(x, z, k * step, 0), ...by(x, z, k * step, l)]);

/* a line bent through its points */
function bent(at, fine = 5) {
  const n = at.length / 2;
  const P = (k, a) => at[2 * Math.max(0, Math.min(n - 1, k)) + a];
  const out = [];
  for (let k = 0; k + 1 < n; k += 1) {
    for (let q = 0; q < fine; q += 1) {
      const t = q / fine;
      for (const a of [0, 1]) {
        const [p0, p1, p2, p3] = [P(k - 1, a), P(k, a), P(k + 1, a), P(k + 2, a)];
        out.push(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t));
      }
    }
  }
  out.push(P(n - 1, 0), P(n - 1, 1));
  return out;
}

/* The left edge of the straight from the last corner to the hairpin, and the
 * outside of the pit lane that runs along it. */
const EDGE = [226.8, -161, 189.2, -127.9, 152.4, -94.3, 114.5, -59.6, 58.9, -8.9, 3.4, 41.2, -52, 91.7, -89.2, 125, -126.3, 158.9, -145.1, 175.1, -163.3, 191.7, -173, 207, -170, 240];
const LANE = [-166, 246, -162, 228, -160, 214, -153, 201, -137, 185, -118, 168, -80, 134, -44, 101, 12, 50, 67, 0, 123, -50, 160, -84, 196, -118, 233, -152];
/* outside the hairpin, a long way back behind a slope of dust and dry grass */
const FAR_WALL = [-140, 194, -150, 206, -154, 222, -155, 240, -151, 262, -153, 282, -165, 297, -180, 303, -200, 304, -222, 297, -235, 283, -240, 264];

/* where the bikes go round on the dirt, in two loops */
const DIRT = [
  [-36, 176, -14, 173, -4, 181, -12, 199, -40, 223, -57, 246, -52, 260, -34, 260, -2, 237, 15, 213, 18, 184, 32, 178, 58, 192, 63, 208, 80, 203, 106, 172, 108, 158, 94, 164, 66, 188, 58, 192],
  [-34, 188, -58, 216, -74, 244, -80, 270, -86, 292, -76, 296, -68, 276, -62, 262],
];

export default {
  kerbs: [
    [1, 318, 390, 1.0, 0.05],
    [0, 402, 442, 1.2, 0.09],
    [1, 476, 546, 1.3, 0.09],
    [0, 632, 674, 1.2, 0.09],
    [1, 696, 738, 1.1, 0.08],
    [0, 834, 904, 1.2, 0.08],
    [1, 904, 938, 1.1, 0.07],
    [1, 1086, 1112, 1.1, 0.08],
    [0, 1116, 1150, 1.1, 0.08],
    [0, 1272, 1308, 1.1, 0.08],
    [1, 1394, 1430, 1.1, 0.08],
    [0, 1520, 1550, 1.1, 0.07],
    [1, 1562, 1604, 1.2, 0.09],
  ],
  slides: [
    { from: 366, to: 462, dir: -1, clip: 420, angle: 0.5, deep: 0.9, wide: 1.8, n: 110 },
    { from: 452, to: 596, dir: 1, clip: 508, angle: 0.74, deep: 1, wide: 2, n: 150 },
    { from: 606, to: 690, dir: -1, clip: 650, angle: 0.6, deep: 1, wide: 1.5, n: 120 },
    { from: 684, to: 780, dir: 1, clip: 716, angle: 0.7, deep: 1, wide: 1.4, n: 130 },
    { from: 806, to: 924, dir: -1, clip: 872, angle: 0.56, deep: 0.9, wide: 1.5, n: 100 },
    { from: 916, to: 990, dir: 1, clip: 938, angle: 0.4, deep: 0.8, wide: 1.2, n: 70 },
    { from: 1250, to: 1340, dir: -1, clip: 1292, angle: 0.6, deep: 0.8, wide: 1.2, n: 70 },
    { from: 1360, to: 1476, dir: 1, clip: 1412, angle: 0.72, deep: 0.9, wide: 1.3, n: 80 },
    { from: 1536, to: 1650, dir: 1, clip: 1586, angle: 0.55, deep: 0.8, wide: 1.5, n: 70 },
  ],
  picture: 2048,
  patches: [[66, 92, -7, 7], [226, 252, -7.4, 0], [1030, 1062, -5, 5]],
  areas: [
    ['tar', ...EDGE, ...LANE],
    ['tar', 233, -152, 160, -84, 123, -50, 12, 50, -80, 134, -60, 138, -36, 130, -4, 100, 22, 84, 38, 70, 66, 44, 100, 38, 140, 2, 166, -26, 200, -72, 250, -140],
    ['swept', -190, 116, -150, 114, -110, 112, -124, 130, -172, 176, -204, 190, -204, 172, -196, 156],
    ['dirty', -200, 192, -188, 196, -183, 230, -182, 256, -192, 262, -199, 256, -206, 206],
  ],
  lines: [
    /* the pit lane: its edge, the bars at its mouth, the bays of the paddock */
    ['white', 0.22, 198, -131.6, 160, -97, 122, -61, 116, -55.6],
    ...Array.from({ length: 17 }, (_, k) => ['white', 0.5, 120 + k * 4.2, -63.6 - k * 3.84, 122.4 + k * 4.2, -60.6 - k * 3.84]),
    ['white', 0.16, 116, -42, 62, 6, 6, 56, -48, 106, -86, 140],
    ['white', 0.16, -104, 152, -134, 180.6, -152, 197, -158, 212, -160, 232],
    ...bays(34, 6, 66, 2.8, 5),
    ...bays(26, -46, 112, 2.8, 5),
    ...bays(30, 30, 66, 2.8, 5),
    /* yellow, where a car runs out to on the way out of a corner */
    ['yellow', 0.9, -223, 90.4, -206, 89.8],
    ['yellow', 0.9, -223.6, 240, -221.6, 256],
    ['yellow', 0.9, 111, -87.6, 125, -101],
    ['yellow', 0.9, 156, -197.6, 172, -191.6],
    ['yellow', 0.9, 120, -254, 131, -243.4],
    ['yellow', 0.9, 233, -168.6, 221, -155.4],
    ...DIRT.map((at) => [0xb98650, 6.6, ...bent(at)]),
    ...DIRT.map((at) => [0xd8aa6c, 3.4, ...bent(at)]),
    /* where the front of a car must go, painted on the way in to the hairpin */
    ['red', 0.24, ...bent([-166.2, 258, -167, 266, -170, 273, -174.6, 279, -180.6, 283, -187.4, 284.2])],
  ],
  trees: [
    ['momiji', -184, 124, 7], ['momiji', -156, 150, 6.2], ['icho', -150, 132, 6], ['momiji', -13, 14, 5.4], ['momiji', 16, -14, 6.4], ['icho', 58, -46, 6.8], ['momiji', 72, -52, 6], ['momiji', 217, -190, 7.4], ['icho', 206, -194, 6],
    ['icho', 142, 44, 14], ['momiji', 126, 52, 10], ['momiji', 156, 34, 9], ['momiji', 168, -4, 8.6], ['icho', 60, 82, 10], ['momiji', 44, 88, 9], ['momiji', -62, 156, 7], ['momiji', -72, 60, 6], ['momiji', -56, 44, 5.4],
    ['momiji', -262, 78, 9], ['momiji', -258, 108, 10], ['icho', -252, 140, 9], ['momiji', -140, 250, 9], ['momiji', -138, 274, 10], ['icho', -132, 232, 8], ['momiji', -146, 306, 9], ['momiji', 8, -76, 8], ['momiji', -20, -54, 9], ['icho', -52, -26, 8], ['momiji', 70, -262, 10], ['momiji', 76, -226, 9],
  ],
  clear: [[-176, 140, 26], [-196, 220, 20], [-62, 50, 26], [-14, 14, 16], [36, -34, 24], [72, -56, 20], [200, -196, 22], [150, -222, 16], [-126, 86, 24], [110, -60, 20], [-30, 80, 30]],
  build(K) {
    const { R, C, G } = K;
    const half = (s) => C.half[((Math.round(s / C.step) % C.n) + C.n) % C.n];
    const spot = (side, s, off) => K.pointAt(((s % C.length) + C.length) % C.length, (side ? 1 : -1) * (half(s) + off), {});
    const run = (side, a, b, off, each = 5) => {
      const at = [];
      const n = Math.max(1, Math.round((b - a) / each));
      for (let k = 0; k <= n; k += 1) {
        const p = spot(side, a + ((b - a) * k) / n, off);
        at.push(p.x, p.z);
      }
      return at;
    };
    const ADS = ['tengu', null, 'okami', 'raiko', null, 'fly', 'shiden', 'bolt'];
    const wall = (at, o = {}) => K.line({ kind: 'concrete', at, high: 0.95, plain: true, colour: 0xe9e2d4, name: 'track wall', ...o });
    const rail = (side, a, b, off) => K.line({ kind: 'armco', at: run(side, a, b, off), face: side ? -1 : 1 });
    const tyres = (side, a, b, off) => K.line({ kind: 'tyres', at: run(side, a, b, off) });

    /* ---------------- the pit wall and what is beyond the pits ------------- */
    wall(run(0, 42, 312, 1.7), { high: 1.05, prints: ['tengu', 'fly', null, 'shiden', 'ringS', 'raiko', 'okami', null], each: 4, band: [0.16, 0.92], face: 1, name: 'pit wall' });
    K.line({ kind: 'fence', at: run(0, 120, 280, 1.7), high: 1.5, up: 1.05, name: 'pit fence' });
    K.line({ kind: 'armco', at: [238, -158, 200, -124, 163, -90, 128, -57], face: 1 });
    /* the end of the straight: the wall leaves the pit lane room to join */
    wall([...run(0, 326, 378, 11), ...FAR_WALL], { prints: ADS, each: 5, band: [0.14, 0.82], face: 1 });
    K.line({ kind: 'fence', at: [-155.6, 240, -151.6, 262, -153.6, 282.6, -165.4, 297.8, -180, 303.8, -200, 304.8, -222.4, 297.8, -235.8, 283.4], high: 2.8, name: 'catch fence' });
    tyres(0, 488, 528, 9);

    /* ---------------- up the valley ---------------- */
    rail(0, 550, 640, 6.2);
    tyres(0, 684, 744, 5.6);
    rail(0, 750, 838, 7);
    rail(0, 906, 1108, 5.4);
    K.line({ kind: 'fence', at: run(0, 906, 1108, 6), high: 1.9 });
    rail(0, 1156, 1270, 5.6);
    rail(0, 1316, 1360, 4.6);
    tyres(0, 1384, 1428, 5.2);
    rail(0, 1440, 1530, 4.2);
    wall(run(0, 1556, 1630, 7.4), { prints: ADS, each: 5, band: [0.14, 0.82], face: 1 });
    /* a wall of boards down the middle of the hairpin: two roads run past it,
     * one each way */
    K.line({ kind: 'boards', at: [-210.6, 201, -207.6, 216, -203, 235, -197.4, 252], prints: ['fly', 'tengu', 'wave', 'okami', 'raiko'], each: 5 });
    /* the strip between the straight and the way back up */
    K.line({ kind: 'tyres', at: [95, -70.5, 104, -77.4] });
    K.line({ kind: 'armco', at: [106, -79, 118, -88.4, 131, -100.4], face: 1 });
    wall([136, -105, 150.7, -119, 168.7, -136, 184, -152], { high: 0.7 });
    wall([-97, 105.6, -84, 94, -73, 84.6], { high: 0.7 });
    /* a bank held up by stone where the way back turns about on itself */
    K.line({ kind: 'concrete', at: [148, -213.6, 162, -207.6, 175, -202, 188, -195.4, 198, -188.6, 206, -180], high: 1.2, plain: true, colour: 0xb7a88e, name: 'stone wall' });

    gantry(K);
    pits(K);
    canteen(K);
    judges(K);
    paddock(K);
    dirt(K);
    lanterns(K);
    islands(K, spot);
    pylons(K);
    for (const w of K.set.data.water) {
      K.flat('dhWater', w.at, w.y);
    }

    /* ---------------- who has come ---------------- */
    const seats = { m: 'dhStone', rows: 6, deep: 1, rise: 0.6 };
    /* on the bank at the end of the straight, and outside the hairpin */
    K.stand(-117, 181, -80, 149, { ...seats, back: 'dhShutterBlue', full: 0.85, cheer: 0.5 });
    K.stand(-216, 310, -198, 312, { ...seats, back: 'dhNavy', full: 0.9, cheer: 0.5 });
    K.stand(-196.6, 312, -176, 311, { ...seats, back: 'dhNavy', full: 0.9, cheer: 0.5 });
    const along = (x0, z0, x1, z1, n, wide, cheer) => {
      for (let k = 0; k < n; k += 1) {
        const t = (k + R.range(-0.35, 0.35)) / n;
        const x = x0 + (x1 - x0) * t + R.range(-wide, wide);
        const z = z0 + (z1 - z0) * t + R.range(-wide, wide);
        if (K.free(x, z, 0.3)) {
          K.person(x, G.floor(x, z), z, R.chance(cheer));
        }
      }
    };
    along(112, -38, -60, 118, 22, 0.8, 0.2);
    along(100, 0, 20, 74, 16, 1.4, 0.2);
    along(-260, 120, -250, 160, 10, 1.4, 0.5);
    along(-48, -30, 6, -76, 14, 1, 0.4);
    along(-146, 250, -146, 286, 10, 1, 0.5);
    for (let k = 0; k < 8; k += 1) {
      const p = spot(0, 330 + k * 9, 12.6);
      if (K.free(p.x, p.z, 0.3)) {
        K.flag(p.x, p.z, 6, ['dhRed', 'dhBannerYellow', 'dhWhite', 'dhOrange'][k % 4]);
      }
    }
    return { x: 118, z: -34, deg: 222 };
  },
};

/* THE LIGHTS, over the straight by the end of the pit wall: a red lattice on
 * two red legs, the name on it, five lamps under it. */
function gantry(K) {
  const F = K.lap(36, 0);
  for (const v of [-9.6, 10]) {
    F.box('dhRed', -0.35, -0.6, v - 0.35, 0.35, 7.8, v + 0.35, { name: 'gantry post' });
    F.box('dhConcrete', -0.8, -0.6, v - 0.8, 0.8, 0.5, v + 0.8, { name: 'gantry foot' });
  }
  F.truss('dhRed', [0, 6.3, -9.6], [0, 6.3, 10], 1.1, { r: 0.07, brace: 'dhRed', name: 'gantry' });
  F.box('dhWhite', -0.62, 6.9, -7.4, -0.5, 8.7, 7.4, { name: 'gantry board' });
  F.box('dhWhite', 0.5, 6.9, -7.4, 0.62, 8.7, 7.4, { name: 'gantry board' });
  F.print('u-', -0.62, 0, 7.8, 14, 1.4, 'ring');
  F.print('u+', 0.62, 0, 7.8, 14, 1.4, 'ring');
  F.box('dhIron', -0.75, 5.2, -2.6, -0.45, 5.8, 2.6, { solid: false, foot: true });
  for (let k = 0; k < 5; k += 1) {
    F.box('dhRed', -0.82, 5.3, -2.3 + k, -0.74, 5.7, -1.7 + k, { solid: false });
  }
  K.gap(K.lap(37, 0), 0, 0, 16, 0.4, 5, 'Under the lights');
}

/* THE PITS: a long low row of garages with a deck on its roof that people
 * watch from, race control in cedar boards with glass all round its top floor,
 * and two plain white halls. */
function pits(K) {
  const at = (x, z) => K.at(x, z, x + E[0], z + E[1]);
  {
    const F = at(-2, 61);
    const [L, W, H] = [27, 5.6, 3.3];
    F.box('dhWhite', 0, -0.6, 0, L, H, W, { name: 'pit garages', top: 'dhConcrete' });
    F.box('dhShutterBlue', -0.3, H - 0.35, -0.7, L + 0.3, H + 0.12, W + 0.2, { name: 'pit garages', foot: true, top: 'dhConcrete' });
    for (let k = 0; k < 6; k += 1) {
      F.door('v-', 0, 2.25 + k * 4.5, 0, 3.8, 2.7, k % 4 === 2 ? 'dhIron' : 'dhShutterBlue');
      F.door('v+', W, 2.25 + k * 4.5, 0, 1.4, 2.1, 'dhMetal');
    }
    /* the rail round the deck, and who is on it */
    for (const v of [-0.6, W + 0.1]) {
      F.bar('dhWhite', [0, H + 1.15, v], [L, H + 1.15, v], 0.04, { solid: true, name: 'rail' });
      F.bar('dhWhite', [0, H + 0.65, v], [L, H + 0.65, v], 0.025, { fine: true });
      for (let k = 0; k <= 9; k += 1) {
        F.post('dhWhite', k * 3, v, H, H + 1.15, 0.035, { solid: false });
      }
    }
    for (let k = 0; k < 15; k += 1) {
      const p = F.p(1.2 + k * 1.75 + K.R.range(-0.4, 0.4), H + 0.12, 0.5 + K.R.range(0, 1.2));
      K.person(p[0], p[1], p[2], K.R.chance(0.4));
    }
  }
  {
    const F = at(17.6, 38.6);
    const [L, W] = [11, 8];
    for (const [i, y0, y1, m] of [[0, 0, 3.4, 'dhWhite'], [0.4, 3.4, 6.6, 'dhCedar'], [-0.5, 6.6, 9.8, 'dhCedar']]) {
      F.box(m, i, y0 || -0.6, i, L - i, y1, W - i, { name: 'race control', foot: true, top: 'dhConcrete' });
      F.box('dhWhite', i - 0.1, y1 - 0.3, i - 0.1, L - i + 0.1, y1, W - i + 0.1, { solid: false, foot: true });
      for (const [w, off, len, a] of [['v-', i, L - 2 * i, L / 2], ['v+', W - i, L - 2 * i, L / 2], ['u-', i, W - 2 * i, W / 2], ['u+', L - i, W - 2 * i, W / 2]]) {
        F.window(w, off, a, y0 + (y0 > 6 ? 0.7 : 1.1), len - 1.1, y0 > 6 ? 2 : 1.2, { deep: 0.1 });
      }
    }
    F.roof('hip', 'dhTileGrey', -0.5, -0.5, L + 0.5, W + 0.5, 9.8, 1.9, { over: 0.9, under: 'dhTimber' });
    F.box('dhNavy', L / 2 - 4.6, 5.0, 0.18, L / 2 + 4.6, 6.2, 0.34, { solid: false });
    F.print('v-', 0.17, L / 2, 5.6, 8.8, 1.05, 'ring');
    F.bar('dhWhite', [L * 0.8, 10.4, W * 0.5], [L * 0.8, 16, W * 0.5], 0.06, { solid: true, name: 'aerial' });
  }
  for (const [x, z, L, W, m] of [[29.6, 30, 11, 6.6, 'dhShutterBlue'], [41.6, 20.4, 10, 7.4, 'dhShutter']]) {
    const F = at(x, z);
    F.box('dhWhite', 0, -0.6, 0, L, 4.2, W, { name: 'pit hall' });
    F.roof('shed', 'dhMetal', 0, 0, L, W, 4.2, 0.9, { side: 'dhWhite', over: 0.4 });
    F.door('v-', 0, L * 0.3, 0, 4, 3.1, m);
    F.window('v-', 0, L * 0.76, 1.2, 3, 1.2);
    F.door('v+', W, L * 0.5, 0, 4.4, 3.1, m);
    F.print('v-', 0, L * 0.3, 3.7, 4, 0.72, L > 10 ? 'shiden' : 'bolt');
  }
}

/* THE CANTEEN at the bottom of the paddock: one room under a tiled roof, a
 * porch on posts, cloths over its door, benches in front. */
function canteen(K) {
  const [x, z] = [-14, 104];
  const F = K.at(x, z, x + E[0], z + E[1]);
  const [L, W] = [11, 7];
  F.box('dhCedar', 0, -0.8, 0, L, 3.1, W, { name: 'canteen' });
  F.box('dhPlaster', -0.03, 1.1, -0.03, L + 0.03, 2.9, W + 0.03, { solid: false });
  F.roof('gable', 'dhTileTerra', -0.2, -2.4, L + 0.2, W, 3.1, 2.4, { over: 0.7, under: 'dhTimber', side: 'dhPlaster' });
  for (const u of [0.2, L / 2, L - 0.2]) {
    F.post('dhTimber', u, -2.2, -0.4, 3.2, 0.1);
  }
  F.door('v-', -0.03, 3, 0, 1.8, 2.1, 'dhTimberDark');
  F.window('v-', -0.03, 7.6, 1.1, 4, 1.3);
  for (const [k, m] of ['dhNorenRed', 'dhNorenRed', 'dhNorenRed'].entries()) {
    F.sheet(m, [[2.1 + k * 0.62, 1.5, -0.2], [2.66 + k * 0.62, 1.5, -0.2], [2.66 + k * 0.62, 2.3, -0.12], [2.1 + k * 0.62, 2.3, -0.12]]);
  }
  for (const u of [1.6, 6, 9.4]) {
    F.box('dhTimber', u - 0.9, 0.36, -4.6, u + 0.9, 0.44, -4.1, { name: 'bench', foot: true });
    F.box('dhTimberDark', u - 0.7, -0.2, -4.5, u - 0.6, 0.36, -4.2, { solid: false });
    F.box('dhTimberDark', u + 0.6, -0.2, -4.5, u + 0.7, 0.36, -4.2, { solid: false });
  }
  for (const [k, u] of [L + 0.5, L + 1.6].entries()) {
    F.box(['dhRed', 'dhWhite'][k], u, -0.2, 0.3, u + 1, 1.85, 1.1, { name: 'drinks machine' });
    F.box('dhWindow', u + 0.1, 0.8, 0.26, u + 0.9, 1.7, 0.3, { solid: false });
  }
}

/* WHERE THE JUDGES SIT: a deck on scaffold poles inside the hairpin by the
 * pond, a cloth roof on it. They see all of the first run from there. */
function judges(K) {
  const F = K.at(-190.4, 180.4, -192, 190);
  const H = 3.6;
  for (const u of [0, 2.4, 4.8]) {
    for (const v of [0, 2.8]) {
      F.post('dhMetal', u, v, -0.6, H + 2.5, 0.06, { name: 'scaffold' });
    }
  }
  for (const v of [0, 2.8]) {
    F.bar('dhMetal', [0, 0.3, v], [2.4, H, v], 0.035);
    F.bar('dhMetal', [2.4, H, v], [4.8, 0.3, v], 0.035);
  }
  F.box('dhTimber', -0.3, H, -0.3, 5.1, H + 0.14, 3.1, { name: 'judges deck', foot: true });
  F.box('dhNavy', -0.3, H + 0.14, -0.34, 5.1, H + 1.05, -0.28, { name: 'judges deck' });
  F.box('dhNavy', -0.3, H + 0.14, 3.08, 5.1, H + 1.05, 3.14, { name: 'judges deck' });
  F.print('v-', -0.34, 2.4, H + 0.6, 4.4, 0.7, 'ringS');
  F.print('v+', 3.14, 2.4, H + 0.6, 4.4, 0.7, 'ringS');
  F.roof('hip', 'dhTentRed', -0.4, -0.4, 5.2, 3.2, H + 2.45, 0.8, { over: 0.2, under: 'dhTent' });
  for (const u of [1, 2.4, 3.8]) {
    const p = F.p(u, H + 0.14, 1.4);
    K.person(p[0], p[1], p[2], false);
  }
  const p = F.p(2.4, 0, 1.4);
  K.take(p[0] - 4, p[2] - 4, p[0] + 4, p[2] + 4);
}

/* THE PADDOCK: the row of garages along the wood, the sheds up the hill side
 * of it, lorries, tents and the cars that wait. */
function paddock(K) {
  const at = (x, z) => K.at(x, z, x + E[0], z + E[1]);
  {
    const F = at(41, 60.4);
    const [L, W] = [31, 6];
    F.box('dhPlaster', 0, -0.8, 0, L, 3.4, W, { name: 'garages' });
    F.roof('shed', 'dhTeal', 0, 0, L, W, 3.4, 1.1, { side: 'dhPlaster', over: 0.5 });
    for (let k = 0; k < 7; k += 1) {
      F.door('v-', 0, 2.2 + k * 4.43, 0, 3.6, 2.8, k % 3 === 1 ? 'dhIron' : 'dhShutter');
    }
  }
  for (const [k, u] of [0, 14.4, 28.8].entries()) {
    const F = at(...by(108, 29.4, u, 0));
    F.box(['dhShutterBlue', 'dhPlasterRust', 'dhWhite'][k], 0, -0.6, 0, 13.6, 2.6, 2.6, { name: 'container' });
    for (let q = 0; q < 3; q += 1) {
      F.door('v-', 0, 2.4 + q * 4.4, 0.1, 2.6, 2.3, 'dhMetal');
    }
  }
  K.row(...by(8, 68.5, 0, 0), ...by(8, 68.5, 32, 0), -E[1], E[0], 2.8, 0.8);
  K.row(...by(66, 6, 0, 0), ...by(66, 6, 42, 0), -E[1], E[0], 2.8, 0.85);
  K.row(...by(-44, 114.5, 0, 0), ...by(-44, 114.5, 30, 0), -E[1], E[0], 2.8, 0.55);
  K.row(...by(78, 24, 0, 0), ...by(78, 24, 24, 0), E[1], -E[0], 3, 0.6);
  K.lorry(...by(120, 8, 0, 0), ...by(120, 8, 7, 0), { print: 'okami', cab: 'dhNavy' });
  K.lorry(...by(132, -4, 0, 0), ...by(132, -4, 7, 0), { print: 'raiko', cab: 'dhRed' });
  K.lorry(...by(-58, 128, 0, 0), ...by(-58, 128, 7, 0), { print: 'tengu', cab: 'dhTeal' });
  for (let k = 0; k < 6; k += 1) {
    const [x, z] = by(70, -6.4, k * 5.4, 0);
    K.tent(x, z, x + E[0], z + E[1], { l: 4, w: 3.2, m: ['dhTent', 'dhTentRed', 'dhBannerYellow'][k % 3], trim: ['dhRed', 'dhWhite', 'dhNavy'][k % 3] });
  }
  for (let k = 0; k < 4; k += 1) {
    const [x, z] = by(-44, 101, k * 6, 0);
    K.tent(x, z, x + E[0], z + E[1], { l: 4, w: 3.2, m: ['dhBannerYellow', 'dhTent'][k % 2], trim: ['dhNavy', 'dhRed'][k % 2] });
  }
  /* what is by the way in, up at the top: a hut, logs, a heap of tyres */
  const F = at(186, -44);
  F.box('dhPlasterOchre', 0, -0.8, 0, 6, 2.9, 4.4, { name: 'gate hut' });
  F.roof('hip', 'dhTileBlue', 0, 0, 6, 4.4, 2.9, 1.3, { over: 0.6, under: 'dhTimber' });
  F.window('v-', 0, 3, 1, 3, 1.1);
  F.door('u-', 0, 2.2, 0, 1.1, 2.1, 'dhTimberDark');
  const T = at(172, -26);
  for (let r = 0; r < 3; r += 1) {
    for (let k = 0; k < 5 - r; k += 1) {
      T.bar('dhCedar', [0, 0.35 + r * 0.62, 0.4 + r * 0.36 + k * 0.72], [7, 0.35 + r * 0.62, 0.4 + r * 0.36 + k * 0.72], 0.35, { solid: r === 0 || k === 0, name: 'logs' });
    }
  }
}

/* THE DIRT TRACK under the paddock, for bikes: heaps to jump, straw at its
 * corners, a gate to start from. The way it goes is the photograph's. */
function dirt(K) {
  const jump = (x, z, tx, tz, long, wide, high) => {
    const F = K.at(x, z, tx, tz);
    const [a, b] = [long * 0.36, long * 0.6];
    F.face('dhDirt', [[0, -0.1, -wide], [0, -0.1, wide], [a, high, wide], [a, high, -wide]]);
    F.face('dhDirtLoose', [[a, high, -wide], [a, high, wide], [b, high, wide], [b, high, -wide]]);
    F.face('dhDirt', [[b, high, -wide], [b, high, wide], [long, -0.1, wide], [long, -0.1, -wide]]);
    F.face('dhDirtDark', [[0, -0.1, wide], [long, -0.1, wide], [b, high, wide], [a, high, wide]]);
    F.face('dhDirtDark', [[long, -0.1, -wide], [0, -0.1, -wide], [a, high, -wide], [b, high, -wide]]);
    F.solid(a * 0.6, 0, -wide, long - (long - b) * 0.6, high * 0.8, wide, 'dirt jump');
  };
  jump(-22, 214, -34, 226, 12, 3, 1.3);
  jump(-44, 236, -54, 246, 11, 3, 1.1);
  jump(58, 196, 68, 186, 12, 3.4, 1.4);
  jump(82, 172, 92, 162, 11, 3.2, 1.2);
  K.line({ kind: 'tyres', at: [-2, 172, 4, 176, 4, 184] });
  K.line({ kind: 'tyres', at: [64, 220, 72, 214, 80, 212] });
  const F = K.at(26, 182, 36, 190);
  F.box('dhRed', -0.2, -0.4, 0, 0.2, 3.4, 0.4, { name: 'start gate' });
  F.box('dhRed', -0.2, -0.4, 9, 0.2, 3.4, 9.4, { name: 'start gate' });
  F.box('dhWhite', -0.15, 2.5, 0.4, 0.15, 3.3, 9, { name: 'start gate', foot: true });
  F.print('u-', -0.15, 4.7, 2.9, 7.6, 0.72, 'ring');
  F.print('u+', 0.15, 4.7, 2.9, 7.6, 0.72, 'ring');
  K.gap(F, 0, 4.7, 8, 0.2, 2.4, 'The dirt gate');
}

/* PAPER LANTERNS over the paddock, strung from pole to pole: the week the
 * maples turn is the week everybody comes. */
function lanterns(K) {
  const rows = [[-40, 118, 7, 12], [36, 58, 7, 12]];
  for (const [x, z, n, step] of rows) {
    const poles = Array.from({ length: n }, (_, k) => by(x, z, k * step, k % 2 ? 6 : 0));
    let was = null;
    for (const [px, pz] of poles) {
      const y = K.G.floor(px, pz);
      if (!K.free(px, pz, 0.2)) {
        was = null;
        continue;
      }
      K.B.post('dhTimberDark', px, pz, y - 0.4, y + 5.2, 0.08, { name: 'lantern pole' });
      const top = [px, y + 5, pz];
      if (was) {
        K.string(was, top, 0.7);
        const F = K.at(was[0], was[2], px, pz, 0);
        const L = Math.sqrt((px - was[0]) * (px - was[0]) + (pz - was[2]) * (pz - was[2]));
        for (let q = 1; q < 8; q += 1) {
          const t = q / 8;
          const h = was[1] + (top[1] - was[1]) * t - 0.7 * 4 * t * (1 - t) - 0.12;
          F.box(q % 2 ? 'dhLantern' : 'dhWindowLit', L * t - 0.17, h - 0.42, -0.17, L * t + 0.17, h, 0.17, { solid: false, foot: true });
        }
      }
      was = top;
    }
  }
}

/* Boards that bend, at the clips of the judged bends, and what lies on the
 * ground inside the lap. */
function islands(K, spot) {
  for (const [side, s, m] of [[0, 422, 'dhOrange'], [1, 508, 'dhOrange'], [0, 652, 'dhYellow'], [1, 716, 'dhOrange'], [0, 872, 'dhYellow'], [1, 1412, 'dhOrange']]) {
    const p = spot(side, s, 1.9);
    const q = spot(side, s + 1, 1.9);
    const F = K.at(p.x, p.z, q.x, q.z);
    F.box(m, -0.55, -0.1, -0.05, 0.55, 1.9, 0.05, { solid: false });
    F.box('dhWhite', -0.56, 0.7, -0.06, 0.56, 1.15, 0.06, { solid: false });
  }
  K.line({ kind: 'tyres', at: [-22, 12, -17, 20, -10, 26] });
  K.line({ kind: 'boards', at: [22, -10, 14, -20, 12, -32], prints: ['fly', 'tengu', 'bolt'], each: 4 });
  K.line({ kind: 'boards', at: [-64, 26, -52, 26, -44, 34, -42, 44], prints: ['okami', 'wave', 'raiko'], each: 4 });
}

/* THE LINE OF PYLONS that crosses the valley past the dirt track: what one
 * looks at down the paddock. */
function pylons(K) {
  const at = [[286, 176], [226, 262], [172, 340]];
  let was = null;
  for (const [x, z] of at) {
    const F = K.at(x, z, x - 0.58, z + 0.81);
    const H = 27;
    for (const u of [-2, 2]) {
      for (const v of [-2, 2]) {
        F.bar('dhMetal', [u, -1, v], [u * 0.22, H, v * 0.22], 0.12, { solid: true, name: 'pylon' });
      }
    }
    for (let k = 0; k < 5; k += 1) {
      const y0 = k * 5;
      const [a, b] = [2 - y0 * 0.058, 2 - (y0 + 5) * 0.058];
      for (const g of [-1, 1]) {
        F.bar('dhMetal', [-a, y0, g * a], [b, y0 + 5, g * b], 0.06);
        F.bar('dhMetal', [g * a, y0, -a], [g * b, y0 + 5, b], 0.06);
      }
    }
    const ends = [];
    for (const y of [17, 21, 25]) {
      F.bar('dhMetal', [0, y, -4.4], [0, y, 4.4], 0.12, { solid: true, name: 'pylon' });
      ends.push(F.p(0, y - 0.5, -4.2), F.p(0, y - 0.5, 4.2));
    }
    if (was) {
      ends.forEach((p, k) => K.string(was[k], p, 3.4));
    }
    was = ends;
  }
}
