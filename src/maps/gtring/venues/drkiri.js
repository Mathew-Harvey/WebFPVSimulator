/*
 * drkiri.js: how Kirigaoka Circuit is dressed: what stands there, what is
 * painted there and where its cars slide. x runs east, z south, metres, as
 * the survey has them (../real/drkiri.js); places on the lap are metres round
 * it. Read off the survey's photograph and pictures from the ground: which is
 * which is in docs/drift-venues.md.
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

/* The white wall between the pit lane and the straight, from the pit entry
 * round the last corner to the start, and the red one on to the pit exit. */
const PIT_WALL = [105, -22.6, 95, -24.6, 86.5, -26.6, 81.5, -24.5, 76, -19, 69, -12, 62, -4.5, 55, 3, 50, 8, 45.6, 12];
const RED_WALL = [42.6, 14.4, 39.6, 17.2, 30.3, 24.6, 21.8, 31.7];
const ADS = ['tengu', 'shiden', 'fly', 'raiko', 'ringS', 'okami', 'bolt'];

/* Along the bank over the back straight: where each board stands, what is on
 * it and the colour round that. */
const BOARDS = [
  [-7.4, -25.6, 'okami', 0x2f62b4], [6, -35, 'raiko', 0xe8b52c], [14, -43.6, 'shiden', 0x3b2a78], [21, -51.2, 'fly', 0xf3efe6], [28, -59, 'bolt', 0x2aa49a], [35.4, -68.6, 'tengu', 0xc9362e], [42.4, -76.4, 'ringS', 0x26346a], [49.4, -83.4, 'petal', 0xea7f9c], [56.4, -90.4, 'raiko', 0xe8b52c], [64.4, -98.6, 'okami', 0xdfe6ec],
];

export default {
  kerbs: [
    [0, 104, 150, 1.0, 0.1],
    [0, 170, 214, 0.9, 0.09],
    [1, 236, 260, 1.2, 0.13],
    [1, 334, 392, 1.1, 0.12],
    [0, 404, 432, 0.8, 0.06],
    [1, 496, 556, 1.2, 0.13],
    [1, 604, 668, 1.2, 0.13],
    [1, 846, 910, 1.2, 0.13],
    [1, 926, 958, 1.1, 0.12],
    [0, 962, 1000, 0.8, 0.04],
  ],
  /* where cars go sideways: ../rubber.js */
  slides: [
    { from: 70, to: 150, dir: -1, clip: 118, angle: 0.6, deep: 1, wide: 1.5, n: 90 },
    { from: 132, to: 236, dir: -1, clip: 192, angle: 0.72, deep: 1, wide: 1.2, n: 110 },
    { from: 226, to: 276, dir: 1, clip: 248, angle: 0.72, deep: 1, wide: 0.9, n: 90 },
    { from: 268, to: 330, dir: 1, clip: 300, angle: 0.44, deep: 0.8, wide: 1, n: 60 },
    { from: 318, to: 420, dir: 1, clip: 366, angle: 0.66, deep: 1, wide: 1.1, n: 90 },
    { from: 488, to: 584, dir: 1, clip: 536, angle: 0.5, deep: 0.9, wide: 1, n: 60 },
    { from: 588, to: 684, dir: 1, clip: 636, angle: 0.46, deep: 0.8, wide: 1.2, n: 50 },
    { from: 812, to: 912, dir: 1, clip: 874, angle: 0.62, deep: 0.9, wide: 1.4, n: 60 },
    { from: 904, to: 962, dir: 1, clip: 938, angle: 0.74, deep: 0.9, wide: 1, n: 60 },
    { from: 956, to: 1019, dir: -1, clip: 984, angle: 0.62, deep: 0.9, wide: 1, n: 60 },
  ],
  start: 'white',
  patches: [[52, 71, -7, 7], [742, 752, -7, 7]],
  areas: [
    /* the wide apron outside the first corners is one sheet of tar */
    ['dirty', -20, 62, -34, 82, -28, 112, -10, 132, 14, 138, 30, 126, 12, 126, -8, 120, -22, 100, -26, 78],
  ],
  lines: [
    /* the pit lane: yellow by the wall, white on the paddock's side */
    ['yellow', 0.14, 107, -19.9, 95, -21.9, 86.8, -23.6, 82.8, -22, 77.6, -16.9, 70.6, -9.9, 63.6, -2.4, 56.6, 5.1, 50.2, 11.4],
    ['white', 0.14, 109, -17.4, 100, -19.4, 90, -19.6, 84, -17.6, 78, -12.4, 70, -4.6, 60, 4.4, 53, 10.6],
    ['white', 0.14, 60.6, 34, 104, 21.4],
    ['white', 0.14, 58, 38.4, 105, 25.4],
    /* where people cross */
    ['white', 0.5, 91.6, -37.4, 90.6, -28.4],
    ['white', 0.5, 93.8, -37.4, 92.8, -28.4],
    /* what is left of the short cut between the third corner and the fourth */
    ['white', 0.16, -5, 108.2, 8, 107.8, 16, 105.6, 25, 101],
    ['white', 0.14, -10, 93, 0, 96.6, 8, 97, 15, 93.6, 24, 88.6],
    ...[0, 1, 2, 3, 4, 5].map((k) => ['white', 0.12, 13.6 + k * 1.9, 94 - k * 1.3, 16.6 + k * 1.6, 90.8 - k * 2.6]),
    ...[0, 1, 2, 3, 4, 5, 6].map((k) => ['white', 0.12, 110.6 + k * 2.1, -30.6 + k * 0.35, 111 + k * 2.1, -23.8]),
    ['white', 0.12, 110.6, -30.6, 125.6, -27.6],
    ['white', 0.12, 110.8, -27, 124, -25.6],
    /* bays */
    ...[0, 1, 2, 3, 4, 5, 6].map((k) => ['white', 0.1, 78.6 + k * 2.9, -12.8 - k * 0.85, 81.4 + k * 2.9, -2.4 - k * 0.85]),
    ['white', 0.1, 78.6, -12.8, 96, -17.9],
    ['white', 0.1, 80, -7.6, 97.6, -12.7],
    ['white', 0.1, 81.4, -2.4, 98.8, -7.5],
    ...[0, 1, 2, 3, 4, 5].map((k) => ['white', 0.1, 25 + k * 2.7, 38.2 - k * 0.7, 26.8 + k * 2.7, 42.6 - k * 0.7]),
    ['white', 0.1, 26.8, 42.6, 41, 39],
    ['white', 0.1, 74.4, 35.6, 80, 34.2],
    ['white', 0.1, 74.4, 35.6, 76, 41.4],
    ['white', 0.1, 105.4, 24.6, 107, 30.6, 111, 29.6],
  ],
  trees: [],
  clear: [],
  build(K) {
    const { B, R, G } = K;

    /* ---------------- the walls ---------------- */
    K.line({ kind: 'concrete', at: PIT_WALL, high: 1.0, plain: true, colour: 0xf2eee3, prints: ['tengu', null, 'shiden', 'fly', null, 'raiko', 'okami', null, 'ringS', 'bolt'], each: 3.4, band: [0.22, 0.86], name: 'pit wall' });
    K.line({ kind: 'fence', at: PIT_WALL, high: 1.75, up: 1.0, name: 'pit fence' });
    K.line({ kind: 'concrete', at: RED_WALL, high: 0.85, name: 'pit wall' });
    K.line({ kind: 'fence', at: [109, -23.2, 118, -23.2], high: 2.2 });
    K.line({ kind: 'armco', at: [119.6, -23.4, 126, -24.2, 131.4, -26.4], face: -1 });
    /* round the paddock and up the road side */
    K.line({ kind: 'fence', at: [131.6, -9.6, 136, -12.4, 141, -14.6, 147.4, -19, 151, -29, 154.6, -42, 157.4, -53, 154.2, -64, 150, -80, 146.6, -99, 142, -118, 139.4, -134], high: 2.2, colour: 0x7f8b80 });
    K.line({ kind: 'armco', at: [150, -19.4, 153.4, -29, 157, -42, 159.6, -53], face: 1 });
    /* the ditch and its wall under the bank of the back straight */
    K.line({ kind: 'concrete', at: [-13, -20.6, 0, -32.4, 10, -41.4, 20, -50.6, 30, -61, 40, -72, 50, -82, 60, -92, 70, -101.6, 80, -108.6, 90, -113.2, 100, -116.6, 112, -119.6, 126, -121.6], high: 0.55, plain: true, colour: 0xa9a59c, name: 'bank wall' });
    /* the paddock's south side: a rail over the drop to the lower road */
    K.line({ kind: 'armco', at: [30, 54.6, 44, 52.6, 58, 49.4, 71.6, 45.6], face: 1 });
    K.line({ kind: 'armco', at: [76.4, 45, 92, 44.6, 108, 45.4, 124, 46.4, 132, 50, 137, 56], face: 1 });
    K.line({ kind: 'armco', at: [16.6, 41, 8, 47.4, -0.6, 54.2], face: -1 });

    /* tyres: round the foot of the gantry, on the infield between the two
     * halves of the lap, at the marks inside the fourth corner */
    K.line({ kind: 'tyres', at: [18, 5.4, 21, 1.6, 23.6, -2.4, 28, -7] });
    K.line({ kind: 'tyres', at: [-46.4, 68, -49, 81, -46.4, 88.6] });
    K.line({ kind: 'tyres', at: [-39.8, 104, -36, 114.4, -31.4, 122.6, -25, 132, -19.4, 140.8, -8, 140.6, 4.8, 139.8] });
    K.line({ kind: 'tyres', at: [16.6, 137, 25, 132.6, 33, 126.6] });
    K.line({ kind: 'tyres', at: [48.4, 84.2, 42, 86, 42.8, 93, 45.8, 99.4] });
    K.line({ kind: 'tyres', at: [6, 148.6, 0, 145.6, -5, 146.4] });
    K.line({ kind: 'tyres', at: [-47.1, 55.4, -45.3, 54.1] });
    K.line({ kind: 'tyres', at: [66.6, -48.4, 69.2, -50] });
    /* the blue sheet on the outside of the long right */
    K.line({ kind: 'sheet', at: [-72, 103, -68, 120.4, -64.2, 140.6, -58, 148.4, -50.4, 156.2], high: 1.9, colour: 0x4a8ed0 });
    /* a low rail on the lower outside of the bottom straight */
    K.line({ kind: 'concrete', at: [-20, 180.6, -6, 182.4, 10, 180, 24, 175.4, 40, 170.4, 58, 166], high: 0.5, plain: true, colour: 0xa9a59c, name: 'bank wall' });

    gantry(K);
    tower(K);
    canopy(K);
    BOARDS.forEach((b) => billboard(K, ...b));
    paddock(K);
    hut(K);
    pylon(K, 158, 50, 82, 1, 0.052, 7.6);
    pylon(K, -282, 27, 60, 1, 0.052, 6.2);
    lines(K);
    for (const w of K.set.data.water) {
      K.flat('dhWater', w.at, w.y);
    }

    /* ---------------- the cars that wait ---------------- */
    K.row(57.2, 14.2, 97.6, 2.8, 0.27, 0.96, 2.86, 0.92);
    K.row(58.6, 26.6, 98.2, 15.4, -0.27, -0.96, 2.86, 0.9);
    K.row(32.4, 49.4, 56, 43.4, -0.24, -0.97, 2.7, 0.92);
    K.row(80.4, 37.8, 117.4, 38.8, 0, -1, 2.72, 0.86);
    K.row(80, -7.4, 97.4, -12.6, 0.27, 0.96, 2.9, 0.55);
    K.row(74, -2, 80.4, -4, 0.27, 0.96, 5.4, 1);
    K.row(133.4, 0.4, 154.8, -3.2, 0.1, -0.99, 2.9, 0.62);
    K.row(134, 11.4, 150, 8.6, 0.1, -0.99, 3, 0.6);
    K.row(141, 24.6, 147, 19.6, 0.97, -0.2, 2.6, 1);
    K.car(41.6, 34, 0.3, 0.95, 'coupe', 0xe8c02c);
    K.car(48.6, 32.2, 0.3, 0.95, 'hatch', 0xf2f0ea);
    for (const [x, z] of [[182, 20], [182.6, 27], [183, 33], [183.4, 40]]) {
      K.car(x, z, 1, 0.1, R.chance(0.5) ? 'sedan' : 'van', R.chance(0.5) ? 0xb8322e : 0xc9ccd4);
    }

    /* Two low stands over the first corner, where the real place has a bank of
     * people, and the teams' tents and lorry in the paddock. */
    K.stand(1.4, 61, 17.4, 48.6, { rows: 5, back: 'dhNavy' });
    K.stand(0.4, 86, -1.6, 66.4, { rows: 4, back: 'dhShutterBlue', full: 0.7 });
    for (let k = 0; k < 5; k += 1) {
      K.tent(63 + k * 7.6, 31.4 - k * 2.05, 73 + k * 7.6, 28.6 - k * 2.05, { l: 3.4, m: ['dhTent', 'dhTentRed', 'dhTent', 'dhBannerYellow', 'dhTent'][k], trim: ['dhRed', 'dhWhite', 'dhNavy', 'dhWhite', 'dhTeal'][k] });
    }
    K.lorry(99.6, 3.6, 107, 1.5, { print: 'okami', cab: 'dhNavy' });
    K.lorry(137.6, 38, 146, 37, { print: 'tengu', cab: 'dhRed' });
    for (const [x, z, m] of [[-24.6, 178, 'dhRed'], [-10, 180.6, 'dhWhite'], [6, 179.4, 'dhNavy'], [22, 174.6, 'dhRed'], [40, 169, 'dhWhite']]) {
      K.flag(x, z + 1.6, 5.6, m);
    }

    /* ---------------- who has come ---------------- */
    const stand = (x, z, cheer = 0.2) => {
      if (K.free(x, z, 0.3)) {
        K.person(x, G.floor(x, z), z, R.chance(cheer));
      }
    };
    const along = (x0, z0, x1, z1, n, wide, cheer) => {
      for (let k = 0; k < n; k += 1) {
        const t = (k + R.range(-0.35, 0.35)) / n;
        stand(x0 + (x1 - x0) * t + R.range(-wide, wide), z0 + (z1 - z0) * t + R.range(-wide, wide), cheer);
      }
    };
    /* at the pit wall, at the rail over the first corner, on the gravel inside
     * it, and at the rail over the fourth */
    along(48, 14, 84, -21, 22, 0.7, 0.4);
    along(-1, 56.4, 15, 44.4, 12, 0.5, 0.5);
    along(78, 43.4, 122, 44.4, 34, 0.5, 0.4);
    along(34, 53, 68, 45, 24, 0.5, 0.4);
    along(60, 30, 100, 18, 9, 1.2, 0.1);
    along(104, -4, 112, 26, 6, 1.6, 0.1);
    along(58, 9, 100, -3, 7, 1.2, 0.1);

    return { x: 60.4, z: 1.4, deg: -138 };
  },
};

/* THE START GANTRY: two white posts, a lattice across them and past the one
 * to the tower's roof, and a sheet over it with the name on both its sides. */
function gantry(K) {
  const F = K.at(23.2, 4.4, 38.4, 20.6);
  const L = 22.2;
  const W = 'dhWhite';
  for (const u of [0, L]) {
    F.box(W, u - 0.19, -0.8, -0.19, u + 0.19, 8.3, 0.19, { name: 'gantry post' });
    F.box('dhConcrete', u - 0.6, -0.8, -0.6, u + 0.6, 0.45, 0.6, { name: 'gantry foot' });
  }
  F.truss(W, [0, 5.35, 0], [L + 4.6, 5.35, 0], 0.62, { r: 0.05, brace: W, name: 'gantry' });
  F.bar(W, [0, 8.2, 0], [L, 8.2, 0], 0.07);
  F.bar(W, [L, 8.2, 0], [L + 4.6, 5.7, 0], 0.05, { solid: true, name: 'gantry' });
  F.sheet('dhTent', [[0.2, 5.75, 0], [L - 0.2, 5.75, 0], [L - 0.2, 8.14, 0], [0.2, 8.14, 0]]);
  F.solid(0, 5.6, -0.05, L, 8.25, 0.05, 'start gantry');
  const n = 14;
  for (let k = 1; k < n; k += 1) {
    F.bar(W, [(L * k) / n, 5.7, 0], [(L * k) / n, 8.15, 0], 0.035, { fine: true });
  }
  for (const w of ['v-', 'v+']) {
    F.print(w, w === 'v-' ? -0.02 : 0.02, L / 2, 6.1, 17.6, 1.72, 'ring');
  }
  /* the horns under it and the clock on its post */
  for (const u of [5, 16.4]) {
    F.box('dhMetal', u - 0.16, 4.62, -0.3, u + 0.16, 4.96, 0.24, { solid: false });
  }
  F.post('dhIron', L + 1.4, 1.6, 0, 3.7, 0.05);
  F.sub(L + 1.4, 1.6).box('dhWhite', -0.32, 3.6, -0.08, 0.32, 4.24, 0.08, { name: 'clock' });
  K.gap(F, L / 2, 0, L - 1.2, 0.4, 5, 'Start gantry');
}

/* RACE CONTROL: a white box on a smaller one, glass all round it, under a
 * deep blue band. */
function tower(K) {
  const { F, L, W } = K.house(827525367);
  F.box('dhWhite', 0, -0.6, 0, L, 3.05, W, { name: 'control tower' });
  F.box('dhWhite', -0.25, 3.05, -0.25, L + 0.25, 5.9, W + 0.25, { name: 'control tower', foot: true });
  F.box('dhNavy', -0.75, 5.9, -0.75, L + 0.75, 7.1, W + 0.75, { name: 'control tower', foot: true, top: 'dhRed' });
  F.box('dhRed', -0.78, 5.98, -0.78, L + 0.78, 6.12, W + 0.78, { solid: false, fine: true });
  for (const [w, off, len, a] of [['v-', -0.25, L, L / 2], ['v+', W + 0.25, L, L / 2], ['u-', -0.25, W, W / 2], ['u+', L + 0.25, W, W / 2]]) {
    F.window(w, off, a, 4.0, len - 0.7, 1.35, { deep: 0.08 });
    F.print(w, w === 'v-' ? -0.75 : (w === 'u-' ? -0.75 : (w === 'v+' ? W + 0.75 : L + 0.75)), a, 6.22, 3.4, 0.76, 'ringS');
  }
  for (let k = 0; k < 5; k += 1) {
    F.box('dhFrame', 0, 0.5 + k * 0.5, -0.03, L, 0.54 + k * 0.5, W + 0.03, { solid: false, fine: true });
  }
  F.door('v+', W, L * 0.3, 0, 0.9, 2.05, 'dhShutterBlue');
  F.window('v+', W, L * 0.68, 1.1, 1.5, 0.95);
  F.window('v-', 0, L * 0.3, 1.1, 1.5, 0.95);
  F.window('u+', L, W * 0.5, 1.1, 1.3, 0.95);
  /* a stair up its east end */
  for (let k = 0; k < 13; k += 1) {
    F.box('dhMetal', L + 0.3, k * 0.235 + 0.12, W - 0.3 - k * 0.3, L + 1.2, k * 0.235 + 0.18, W - k * 0.3, { name: 'stair' });
  }
  F.bar('dhMetal', [L + 1.22, 0.9, W - 0.2], [L + 1.22, 4.0, W - 4.0], 0.03);
  F.bar('dhMetal', [L + 1.22, 0, W - 0.2], [L + 1.22, 0.9, W - 0.2], 0.03);
  /* a store that came on a lorry, and the poles its wires come by */
  const S = F.sub(-3.1, 0.2);
  /* blue, with its frame and the bars of its doors: in white, from the grid,
   * it was a blank board somebody forgot to paint */
  S.box('dhShutterBlue', 0, 0.15, 0, 2.4, 2.65, 5.8, { name: 'container' });
  for (const z of [-0.05, 5.75]) {
    for (const [x0, y0, x1, y1] of [[-0.05, 0.15, 0.1, 2.7], [2.3, 0.15, 2.45, 2.7], [-0.05, 2.55, 2.45, 2.7], [1.17, 0.2, 1.23, 2.6]]) {
      S.box('dhNavy', x0, y0, z, x1, y1, z + 0.1, { solid: false });
    }
    for (const x of [0.45, 0.9, 1.5, 1.95]) {
      S.box('dhMetal', x - 0.025, 0.25, z - 0.03, x + 0.025, 2.55, z + 0.13, { solid: false, fine: true });
    }
  }
  for (const x of [-0.04, 2.36]) {
    S.box('dhNavy', x, 2.55, 0, x + 0.08, 2.7, 5.8, { solid: false });
    S.box('dhNavy', x, 0.15, 0, x + 0.08, 0.3, 5.8, { solid: false });
  }
  for (let k = 0; k < 14; k += 1) {
    S.box('dhNavy', -0.03, 0.25, 0.25 + k * 0.4, 2.43, 2.55, 0.33 + k * 0.4, { solid: false, fine: true });
  }
}

/* THE PADDOCK'S ROOF: forty five metres of it on two rows of posts. */
function canopy(K) {
  const { F, L, W } = K.house(827525366);
  const n = 8;
  F.box('dhMetal', -0.4, 2.75, -0.35, L + 0.4, 2.9, W + 0.35, { name: 'paddock roof', foot: true });
  F.box('dhWhite', -0.45, 2.6, -0.42, L + 0.45, 2.92, -0.33, { solid: false });
  F.box('dhWhite', -0.45, 2.6, W + 0.33, L + 0.45, 2.92, W + 0.42, { solid: false });
  for (let k = 0; k <= n; k += 1) {
    const u = (L * k) / n;
    for (const v of [W * 0.3, W * 0.7]) {
      F.post('dhWhite', u, v, -0.4, 2.7, 0.07);
    }
    F.bar('dhWhite', [u, 2.66, -0.3], [u, 2.66, W + 0.3], 0.06);
  }
  for (let k = 1; k < 26; k += 1) {
    F.box('dhConcrete', (L * k) / 26 - 0.02, 2.9, -0.35, (L * k) / 26 + 0.02, 2.93, W + 0.35, { solid: false, fine: true });
  }
}

/* A board on three legs, looking down at the track. */
function billboard(K, x, z, print, colour) {
  const F = K.at(x, z, x + 0.71, z - 0.7);
  const w = 2.3;
  const tones = { 0x2f62b4: 'dhShutterBlue', 0xe8b52c: 'dhYellow', 0x3b2a78: 'dhPurple', 0xf3efe6: 'dhWhite', 0x2aa49a: 'dhTeal', 0xc9362e: 'dhRed', 0x26346a: 'dhNavy', 0xea7f9c: 'dhPlasterPink', 0xdfe6ec: 'dhWhite' };
  const m = tones[colour];
  F.box(m, -w, 1.7, -0.06, w, 3.5, 0.06, { name: 'billboard', foot: true });
  F.print('v+', 0.06, 0, 2.05, w * 2 - 0.3, 1.1, print);
  for (const u of [-w + 0.4, 0, w - 0.4]) {
    F.bar('dhWhite', [u, -0.8, -0.12], [u, 3.4, -0.12], 0.05, { solid: true, name: 'billboard leg' });
    F.bar('dhMetal', [u, 2.4, -0.14], [u, -0.4, -1.3], 0.035, { fine: true });
  }
}

/* THE PADDOCK: the shed, the office painted yellow, the shop under its brown
 * roof with the machines beside it, and what stands between them. */
function paddock(K) {
  {
    const { F, L, W } = K.house(827525353);
    F.box('dhWhite', 0, -0.6, 0, L, 5.0, W, { name: 'workshop' });
    F.roof('gable', 'dhMetal', 0, 0, L, W, 5.0, 1.3, { side: 'dhWhite', over: 0.35 });
    for (let k = 0; k < 4; k += 1) {
      F.door('v+', W, L * (0.14 + k * 0.24), 0, 3.6, 3.3, k % 2 ? 'dhMetal' : 'dhShutterBlue');
    }
    for (let k = 0; k < 6; k += 1) {
      F.window('v-', 0, (L * (k + 0.5)) / 6, 3.0, 2, 0.9);
    }
    F.window('u-', 0, W / 2, 2.6, 2.4, 1.1);
    F.print('u-', 0, W / 2, 4.0, 3.6, 0.9, 'raiko');
  }
  {
    const { F, L, W } = K.house(827525355);
    const Y = 'dhYellow';
    F.box(Y, 0, -0.6, 0, L, 5.9, W, { name: 'office', top: 'dhConcrete' });
    F.box('dhFrame', -0.12, 5.75, -0.12, L + 0.12, 6.0, W + 0.12, { solid: false });
    for (let k = 1; k < 5; k += 1) {
      F.box('dhPlasterOchre', -0.015, k * 1.18, -0.015, L + 0.015, k * 1.18 + 0.035, W + 0.015, { solid: false, fine: true });
    }
    for (const [w, off, len] of [['v-', 0, L], ['v+', W, L], ['u-', 0, W], ['u+', L, W]]) {
      F.print(w, off, len / 2, 4.55, Math.min(5.6, len * 0.8), 0.95, 'ringS');
      F.window(w, off, len * 0.3, 2.9, 1.8, 1.15);
      F.window(w, off, len * 0.68, 2.9, 1.8, 1.15);
      F.door(w, off, len * 0.28, 0, 0.95, 2.05, 'dhShutterBlue');
      F.window(w, off, len * 0.66, 0.9, 2.2, 1.2);
    }
    /* an aerial */
    F.bar('dhMetal', [L * 0.5, 5.9, W * 0.5], [L * 0.5, 8.6, W * 0.5], 0.03);
    F.bar('dhMetal', [L * 0.5 - 0.9, 8.3, W * 0.5], [L * 0.5 + 0.9, 8.3, W * 0.5], 0.02, { fine: true });
    for (let k = -3; k <= 3; k += 1) {
      F.bar('dhMetal', [L * 0.5 + k * 0.27, 8.3, W * 0.5 - 0.35], [L * 0.5 + k * 0.27, 8.3, W * 0.5 + 0.35], 0.014, { fine: true });
    }
  }
  {
    const { F, L, W } = K.house(827525354);
    F.box('dhWhite', 0, -0.6, 0, L, 3.1, W, { name: 'store' });
    F.roof('shed', 'dhMetal', 0, 0, L, W, 3.1, 0.5, { side: 'dhWhite', over: 0.3 });
    F.door('v-', 0, L * 0.3, 0, 2.4, 2.3, 'dhShutterBlue');
    F.window('v-', 0, L * 0.72, 1.0, 1.8, 1.0);
    F.window('v+', W, L * 0.5, 1.0, 1.8, 1.0);
    F.window('u-', 0, W * 0.5, 1.0, 1.8, 1.0);
    F.window('u+', L, W * 0.5, 1.0, 1.8, 1.0);
  }
  {
    const { F, L, W } = K.house(827525356);
    F.box('dhPlasterBlue', 0, -0.6, 0, L, 2.9, W, { name: 'canteen' });
    F.roof('gable', 'dhTileBlue', 0, 0, L, W, 2.9, 1.1, { side: 'dhPlasterBlue', over: 0.45 });
    for (let k = 0; k < 3; k += 1) {
      F.window('v-', 0, (L * (k + 0.5)) / 3, 0.95, 2.1, 1.1);
      F.window('v+', W, (L * (k + 0.5)) / 3, 0.95, 2.1, 1.1);
    }
    F.door('u-', 0, W * 0.5, 0, 1.6, 2.1, 'dhShutterBlue');
  }
  for (const [id, m, r] of [[827525370, 'dhWhite', 'dhRed'], [827525371, 'dhWhite', 'dhMetal']]) {
    const { F, L, W } = K.house(id);
    F.box(m, 0, -0.6, 0, L, 2.7, W, { name: 'wash house' });
    F.roof('shed', r, 0, 0, L, W, 2.7, 0.6, { side: m, over: 0.35 });
    F.door('v-', 0, L * 0.3, 0, 0.9, 2.0, 'dhShutter');
    F.door('v-', 0, L * 0.7, 0, 0.9, 2.0, 'dhShutterBlue');
    F.window('v+', W, L * 0.5, 1.5, 1.8, 0.6);
    F.window('u-', 0, W * 0.5, 1.5, 1.6, 0.6);
  }
  /* three small ones between the shed and the office */
  for (const [x, z, l, w, m, r] of [[112.6, -4.4, 6.2, 6.4, 'dhPlasterBlue', 'dhMetal'], [120.8, -4.6, 4.2, 6.2, 'dhWhite', 'dhMetal'], [126.6, -6.6, 4.4, 8.4, 'dhPlaster', 'dhWhite']]) {
    const F = K.at(x, z, x + 0.984, z - 0.178);
    F.box(m, 0, -0.6, 0, l, 2.8, w, { name: 'store' });
    F.roof('shed', r, 0, 0, l, w, 2.8, 0.45, { side: m, over: 0.25 });
    F.door('u-', 0, w * 0.3, 0, 0.95, 2.05, 'dhShutter');
    F.window('u-', 0, w * 0.7, 0.95, 1.6, 1.0);
    F.window('v+', w, l * 0.5, 0.95, 1.6, 1.0);
    K.take(x - 1, z - 2, x + l + 1, z + w + 1);
  }
  shop(K);
}

/* The shop: a blue hut open on its front under a brown roof on four posts,
 * a table of cups, a cloth on a stick, two machines that sell drinks. */
function shop(K) {
  const F = K.at(121.6, 14.8, 121.4, 9.2);
  const L = 5.4;
  K.take(114.5, 8.6, 123, 15.4);
  F.box('dhShutterBlue', 0, -0.4, 0.2, L, 2.5, 3.0, { name: 'shop' });
  for (let k = 1; k < 18; k += 1) {
    F.box('dhPlasterBlue', (L * k) / 18 - 0.03, 0, 0.16, (L * k) / 18 + 0.03, 2.5, 3.04, { solid: false, fine: true });
  }
  F.inset('v-', 0.2, L * 0.5, 0.85, 3.6, 1.3, 'dhIron', { frame: 'dhTimberDark' });
  F.box('dhTimber', 0.7, 0.72, -0.4, L - 0.7, 0.85, 0.2, { name: 'counter' });
  for (let k = 0; k < 9; k += 1) {
    F.box(['dhRed', 'dhYellow', 'dhWhite', 'dhTeal', 'dhOrange'][k % 5], 0.9 + k * 0.42, 0.85, -0.28, 1.16 + k * 0.42, 1.12 + (k % 3) * 0.07, -0.06, { solid: false, fine: true });
  }
  F.roof('hip', 'dhTimberDark', 0, -2.6, L, 3.2, 2.62, 0.95, { over: 0.4, under: 'dhTimber' });
  for (const u of [0.1, L / 2, L - 0.1]) {
    F.box('dhTimberDark', u - 0.08, -0.3, -2.5, u + 0.08, 2.62, -2.34, { name: 'shop post' });
  }
  /* its machines, its cloths and its board, along the front to the south */
  const S = F.sub(-3.3, 0.6);
  S.box('dhRed', 0, 0, 0, 1.0, 1.85, 0.75, { name: 'drinks machine' });
  S.box('dhWhite', 1.15, 0, 0, 2.15, 1.85, 0.75, { name: 'drinks machine' });
  for (const u of [0, 1.15]) {
    S.inset('v-', 0, u + 0.5, 0.85, 0.8, 0.8, 'dhWindow', { frame: 'dhFrame' });
    for (let k = 0; k < 6; k += 1) {
      S.box(['dhTeal', 'dhOrange', 'dhYellow'][k % 3], u + 0.16 + (k % 3) * 0.25, 1.28 - Math.floor(k / 3) * 0.34, -0.03, u + 0.28 + (k % 3) * 0.25, 1.5 - Math.floor(k / 3) * 0.34, -0.01, { solid: false, fine: true });
    }
  }
  for (const [u, m] of [[L + 0.8, 'dhTentRed'], [L + 1.7, 'dhBannerYellow'], [-4.2, 'dhLaundryBlue']]) {
    F.bar('dhMetal', [u, 0, -1.6], [u, 2.7, -1.6], 0.022, { solid: true, name: 'banner' });
    F.sheet(m, [[u, 0.8, -1.6], [u + 0.55, 0.8, -1.55], [u + 0.55, 2.6, -1.62], [u, 2.6, -1.6]]);
  }
}

/* The marshals' hut on the infield, on posts, seen from both straights. */
function hut(K) {
  const F = K.at(-46.8, 95.2, -43.2, 106);
  const L = 11;
  const W = 3.4;
  F.box('dhWhite', 0, -0.6, -W, L, 2.5, 0, { name: 'marshals hut' });
  F.roof('shed', 'dhMetal', 0, -W, L, 0, 2.5, 0.35, { side: 'dhWhite', over: 0.4 });
  for (let k = 0; k < 4; k += 1) {
    F.window('v-', -W, (L * (k + 0.5)) / 4, 1.0, 2.0, 0.95);
    F.window('v+', 0, (L * (k + 0.5)) / 4, 1.0, 2.0, 0.95);
  }
  F.door('u-', 0, -W / 2, 0, 0.9, 2.0, 'dhShutterBlue');
  F.box('dhNavy', -0.02, 2.05, -W - 0.02, L + 0.02, 2.4, 0.02, { solid: false });
  K.take(-49, 93, -39, 107);
}

/* A pylon of the big line over the valley: four legs drawn in to a waist,
 * three pairs of arms, and what holds the wires. (hx, hz) is the way the
 * wires go. */
function pylon(K, x, z, high, hx, hz, foot) {
  const F = K.at(x, z, x + hx, z + hz);
  const M = 'dhMetal';
  const waist = high * 0.56;
  const half = (y) => (y < waist ? foot + (1.5 - foot) * (y / waist) : 1.5 - 0.8 * ((y - waist) / (high - waist)));
  const levels = [0];
  for (let y = 0; y < high - 1;) {
    y = Math.min(high, y + Math.max(2.8, half(y) * 1.5));
    levels.push(y);
  }
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    for (const [p, q] of [[0, waist], [waist, high]]) {
      F.bar(M, [a * half(p), p - (p ? 0 : 1), b * half(p)], [a * half(q), q, b * half(q)], p ? 0.1 : 0.17, { solid: true, name: 'pylon' });
    }
    F.box('dhConcrete', a * foot - 0.7, -1.2, b * foot - 0.7, a * foot + 0.7, 0.4, b * foot + 0.7, { name: 'pylon foot' });
  }
  for (let k = 0; k + 1 < levels.length; k += 1) {
    const [p, q] = [levels[k], levels[k + 1]];
    const [a, b] = [half(p), half(q)];
    const t = p < waist ? 0.075 : 0.05;
    for (const s of [1, -1]) {
      F.bar(M, [-a, p, s * a], [b, q, s * b], t, { solid: true, name: 'pylon' });
      F.bar(M, [a, p, s * a], [-b, q, s * b], t, { solid: true, name: 'pylon' });
      F.bar(M, [s * a, p, -a], [s * b, q, b], t, { solid: true, name: 'pylon' });
      F.bar(M, [s * a, p, a], [s * b, q, -b], t, { solid: true, name: 'pylon' });
      F.bar(M, [-b, q, s * b], [b, q, s * b], t);
      F.bar(M, [s * b, q, -b], [s * b, q, b], t);
    }
  }
  const ends = [];
  [[0.66, 8.6], [0.79, 7.6], [0.92, 6.4]].forEach(([u, reach]) => {
    const y = high * u;
    for (const s of [1, -1]) {
      const b = half(y);
      for (const g of [1, -1]) {
        F.bar(M, [g * b, y, s * b], [0, y + 0.4, s * reach], 0.06, { solid: true, name: 'pylon arm' });
        F.bar(M, [g * b * 0.8, y + 2.4, s * b * 0.8], [0, y + 0.5, s * reach], 0.05);
      }
      F.bar('dhWhite', [0, y + 0.3, s * reach], [0, y - 2.3, s * reach], 0.09);
      ends.push(F.p(0, y - 2.3, s * reach));
    }
  });
  ends.push(F.p(0, high, 0));
  K.big = K.big || [];
  K.big.push(ends);
}

/* The wires from the one to the other and on over the expressway, and the
 * small ones in the paddock. */
function lines(K) {
  const [a, b] = K.big;
  a.forEach((p, k) => K.string(p, b[k], 9));
  a.forEach((p) => K.string(p, [p[0] + 330, p[1] + 14, p[2] + 17], 7));
  K.poles([47.4, 30.8, 74, 31.6, 101, 33.4, 122, 34], { high: 8.4 });
  K.poles([122, 34, 133, 12, 134.4, -4], { high: 8, arms: 1 });
  K.poles([47.4, 30.8, 25.6, 46.4, 4, 62], { high: 8.4 });
}
