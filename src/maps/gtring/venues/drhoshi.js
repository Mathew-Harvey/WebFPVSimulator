/*
 * drhoshi.js: how the Hoshizaka Drift Park is dressed, the first track
 * everybody drives. x runs east, z south, metres, as the survey has them
 * (../real/drhoshi.js); places on the lap are metres round it. The wall, the
 * stands, the kerbs, the green strips and the buildings are where the survey's
 * photograph has them. The cherry trees, the red gate and the start gantry are
 * ours: docs/drift-venues.md says which is which.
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

/* THE WALL: from the foot of the drop, under the main stand and all the way
 * round the bowl. In two, for the way through at the end of the stand. */
const STAND_WALL = [-22, 28.2, -14.8, 35.3, -7.3, 40.2, 0, 44.3, 7.2, 47.9, 14.3, 51.5, 21.3, 55.3, 28.3, 59.1, 35.4, 62.9, 42.6, 66.8, 50.2, 70.7];
const BOWL_WALL = [50.2, 70.7, 58.3, 74.4, 67.1, 77, 76.2, 78.1, 85.3, 78.1, 94, 76.6, 102.5, 74, 110.7, 70.3, 118.8, 66.2, 126.6, 61.2, 133.6, 55, 139.9, 47, 144, 35.9, 141, 23.1, 131.8, 15.1, 121.7, 11.5, 110.6, 11.3];
/* the low one between the straight and the climb, tyres at both its ends */
const DIVIDER = [8.2, 33.6, 15.2, 37.4, 22.3, 41.3, 29.3, 45.2, 36.3, 49, 43.3, 52.7];
/* over the edge of the shelf, along the climb and round the hilltop */
const EDGE_RAIL = [82, -5.6, 66, -11, 50, -15.6, 36, -19.6, 26, -22.4, 14, -26.6, 4.5, -33.2, -1.6, -38.3, -7.6, -43.4, -13.6, -48.6, -19.7, -53.9, -26.6, -59.4, -35.4, -64.6, -47.3, -66.9, -59.6, -63.1, -68.5, -53.5];

const GREEN = 0x3fa394;
const PALE = 0x6fc0ae;

export default {
  kerbs: [
    [0, 526, 14, 1.1, 0.1],
    [0, 112, 208, 1.2, 0.12],
    [1, 206, 234, 1.1, 0.1],
    [0, 268, 306, 1.1, 0.1],
    [0, 456, 502, 1.2, 0.12],
  ],
  slides: [
    { from: 0, to: 72, dir: -1, clip: 18, angle: 0.6, deep: 1, wide: 1.2, n: 100 },
    { from: 84, to: 196, dir: -1, clip: 150, angle: 0.66, deep: 1, wide: 1.4, n: 130 },
    { from: 186, to: 256, dir: -1, clip: 222, angle: 0.8, deep: 1, wide: 1, n: 120 },
    { from: 246, to: 350, dir: 1, clip: 286, angle: 0.6, deep: 0.9, wide: 1.1, n: 100 },
    { from: 346, to: 416, dir: -1, clip: 379, angle: 0.44, deep: 0.8, wide: 1, n: 60 },
    { from: 420, to: 504, dir: -1, clip: 470, angle: 0.8, deep: 1, wide: 1.1, n: 120 },
    { from: 494, to: 540, dir: 1, clip: 522, angle: 0.56, deep: 0.9, wide: 1, n: 80 },
  ],
  start: 'white',
  patches: [[318, 330, -6, 6]],
  lines: [
    /* green run off inside the kerbs, two coats of it */
    [GREEN, 1.7, 59.3, 58.5, 64.3, 59.8, 69.4, 60.7, 74.5, 61.1, 79.8, 61.1, 85.2, 60.5, 90.5, 59.5, 95.8, 58.1, 100.8, 56.3, 105.5, 54.2, 110, 51.7, 114.1, 48.8, 118, 45.5, 121.3, 42, 123.9, 38.4, 125.4, 35.1],
    [GREEN, 1.7, -48.7, -49.5, -51.4, -48, -53.3, -45.8, -53.9, -43.6, -53.5, -41.5, -51.5, -39.1, -47.3, -36.8, -41.9, -34.8, -35.7, -32.5],
    [GREEN, 1.8, -44.5, -22.5, -39.9, -20, -35.9, -17.1, -32.7, -13.7, -30.2, -9.8, -28.6, -5.6, -27.6, -1.1, -27.2, 4.4, -26.5, 11.1, -24.6, 18.2],
    [PALE, 0.14, -45.2, -21.3, -40.6, -18.8, -36.8, -16, -33.7, -12.8, -31.3, -9.2, -29.8, -5.3, -28.8, -0.9, -28.4, 4.5, -27.7, 11.3, -25.8, 18.5],
    [GREEN, 1.6, 90.3, 50.6, 83.3, 54, 75.8, 55.6, 68.6, 55.6, 61.9, 54.7, 55.3, 53.1, 49.1, 50.9],
    /* the big flat inside the climb: where people learn to go round a cone */
    ['yellow', 0.16, 67, 13, 66.7, 15.3, 65.8, 17.5, 64.4, 19.4, 62.5, 20.8, 60.3, 21.7, 58, 22, 55.7, 21.7, 53.5, 20.8, 51.6, 19.4, 50.2, 17.5, 49.3, 15.3, 49, 13, 49.3, 10.7, 50.2, 8.5, 51.6, 6.6, 53.5, 5.2, 55.7, 4.3, 58, 4, 60.3, 4.3, 62.5, 5.2, 64.4, 6.6, 65.8, 8.5, 66.7, 10.7, 67, 13],
    ['white', 0.16, 40, -8, 46, 24],
    ...[0, 1, 2, 3, 4, 5, 6].map((k) => ['white', 0.1, 76 + k * 2.9, 0.4 + k * 0.7, 74.8 + k * 2.9, 5.4 + k * 0.7]),
  ],
  trees: [
    /* cherries: over the climb, on the two islands, round the hilltop and
     * behind the stands */
    ...[[7, -36.4], [0, -43], [-7, -49.6], [-15, -56], [-24, -62.6], [-34, -68.8], [-47, -71.4], [-61, -67.6], [22, -29], [36, -24.6], [50, -20.6], [64, -16], [78, -10.6]].map(([x, z], k) => ['sakura', x, z, 6.4 + ((k * 7) % 5) * 0.55]),
    ['sakura', 111, 41.4, 6.8],
    ['sakura', -27.6, -39.4, 5.6],
    ...[[-31, 30.4], [-8, 50.6], [30, 72.6], [40, 78], [86, 95], [101, 88], [112, 83], [160, 60], [163, 44], [159, 28], [150, 14], [139, 7]].map(([x, z], k) => ['sakura', x, z, 7 + ((k * 3) % 4) * 0.7]),
  ],
  clear: [[-38, 0, 14], [-24, -8, 9], [58, 13, 14], [-38, -41, 6]],
  build(K) {
    const { R, G } = K;
    /* the survey's outlines of the stands: built below, step by step */
    for (const id of [826511833, 826511834, 826511835, 826511837]) {
      K.built.add(id);
    }

    /* the green in the neck between the two halves of the lap stays bare */
    K.take(44, 46, 100, 62);

    /* ---------------- the walls ---------------- */
    K.line({ kind: 'concrete', at: STAND_WALL, high: 1.05, plain: true, colour: 0xf4f0e6, prints: ['ringS', null, 'tengu', 'shiden', null, 'fly', 'raiko', null, 'okami', 'bolt'], each: 3.4, face: -1, band: [0.2, 0.9], name: 'the wall' });
    K.line({ kind: 'fence', at: STAND_WALL, high: 1.5, up: 1.05, name: 'stand fence' });
    K.line({ kind: 'concrete', at: BOWL_WALL, high: 1.05, name: 'the wall' });
    K.line({ kind: 'concrete', at: DIVIDER, high: 0.55, plain: true, colour: 0xe9e4d8, name: 'low wall' });
    K.line({ kind: 'tyres', at: [3.4, 30.9, 7.4, 33.1] });
    K.line({ kind: 'tyres', at: [44.2, 53.2, 47.8, 55] });
    K.line({ kind: 'armco', at: EDGE_RAIL, face: -1 });
    K.line({ kind: 'tyres', at: [-70.6, -49, -69.8, -41, -66.2, -34, -61.8, -29.4] });
    K.line({ kind: 'armco', at: [-60.4, -28.6, -53, -24.4, -47, -20.4], face: -1 });

    gantry(K);
    torii(K);
    control(K);
    clubhouse(K);
    pits(K, 814613633, 'dhTeal');
    pits(K, 814613634, 'dhShutterBlue');

    /* ---------------- the stands ---------------- */
    /* The main one steps down the hill beside the straight, a block at a
     * time, each on the ground at its own middle. */
    const way = [0.8752, 0.4837];
    const block = (u, l, o) => {
      const [x, z] = [-15.6 + way[0] * u, 38 + way[1] * u];
      const y = G.floor(x + (way[0] * l) / 2 - way[1] * 1.6, z + (way[1] * l) / 2 + way[0] * 1.6);
      K.stand(x, z, x + way[0] * l, z + way[1] * l, { rows: 6, back: 'dhShutterBlue', m: 'dhTeal', full: 0.66, y, ...o });
    };
    block(4, 9.4, {});
    block(14, 9.4, { roof: true });
    block(24, 9.4, { roof: true, full: 0.78 });
    block(34, 9.4, { roof: true, full: 0.78 });
    block(44, 9.4, {});
    block(54, 9.4, { full: 0.5 });
    /* round the bowl */
    K.stand(55, 82, 80, 85.4, { rows: 5, back: 'dhShutterBlue', m: 'dhTeal' });
    K.stand(115, 74, 125.6, 69.6, { rows: 6, back: 'dhShutterBlue', m: 'dhTeal' });
    K.stand(127.4, 68.4, 137.4, 60.6, { rows: 6, back: 'dhShutterBlue', m: 'dhTeal', full: 0.8 });
    K.stand(139, 58.8, 145.6, 50, { rows: 6, back: 'dhShutterBlue', m: 'dhTeal', full: 0.7 });
    K.stand(147.4, 46.4, 149.8, 35, { rows: 5, back: 'dhShutterBlue', m: 'dhTeal' });
    K.stand(111.4, 5.4, 95, 1.6, { rows: 4, back: 'dhNavy', full: 0.5 });

    /* ---------------- the paddock and the flat ---------------- */
    K.row(-57, 18, -41, 37.6, 0.77, -0.63, 2.8, 0.9);
    K.row(74.6, 3, 92.4, 7.2, -0.24, 0.97, 2.9, 0.8);
    for (let k = 0; k < 4; k += 1) {
      K.tent(-33 + k * 4.6, 45.4 + k * 2.6, -23 + k * 4.6, 51 + k * 2.6, { l: 3.4, m: ['dhTent', 'dhTentRed', 'dhTent', 'dhBannerYellow'][k], trim: ['dhRed', 'dhWhite', 'dhTeal', 'dhWhite'][k] });
    }
    K.lorry(-24, 66, -16.4, 70, { print: 'okami', cab: 'dhNavy' });
    K.lorry(61, -6.6, 53.6, -8.8, { print: 'tengu', cab: 'dhRed' });
    K.cones([[58, 13], [58, 4], [58, 22], [67, 13], [49, 13], [41, -4], [42.4, 4], [44, 12], [45.4, 20]], true);
    K.poles([-52, 24, -34, 44, -10, 58, 26, 80, 56, 94], { high: 8.4 });
    for (const [x, z, m] of [[49, 72.6, 'dhRed'], [52.4, 78.6, 'dhWhite'], [84, 84, 'dhRed'], [92, 82, 'dhTeal'], [101, 79.6, 'dhWhite'], [110, 76, 'dhRed'], [147, 26, 'dhTeal'], [142, 17, 'dhWhite']]) {
      K.flag(x, z, 6, m);
    }

    /* ---------------- who has come ---------------- */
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
    along(86, 82.4, 112, 76.6, 22, 0.8, 0.5);
    along(-46, 18, -34, 32, 9, 1.2, 0.1);
    along(-36, 43, -16, 55, 9, 0.8, 0.1);
    along(72, 9, 92, 13, 6, 1, 0.2);

    return { x: 66, z: 20, deg: -40 };
  },
};

/* THE START GANTRY: two posts and a lattice over the straight, the name on
 * both sides of it. Thirty metres past the line and not eight: at eight the
 * lens went under it at a crawl, and the board and the lattice, cut by the top
 * of the picture, were the first second of the game. From here the whole name
 * is in the picture on the line, and it goes over at 65 km/h in a blink. */
function gantry(K) {
  const F = K.at(39.8, 50.7, 32.8, 63.8);
  const L = 14.9;
  const W = 'dhWhite';
  for (const u of [0, L]) {
    F.box('dhRed', u - 0.2, -1.4, -0.2, u + 0.2, 6.9, 0.2, { name: 'gantry post' });
    F.box('dhConcrete', u - 0.45, -1.4, -0.45, u + 0.45, 0.4, 0.45, { name: 'gantry foot' });
  }
  F.truss(W, [0, 5.1, 0], [L, 5.1, 0], 0.5, { r: 0.045, brace: W, name: 'gantry' });
  F.box('dhNavy', 0.2, 5.5, -0.09, L - 0.2, 7.1, 0.09, { name: 'start gantry', foot: true });
  F.box('dhRed', 0.1, 7.1, -0.16, L - 0.1, 7.26, 0.16, { solid: false });
  F.print('v-', -0.09, L / 2, 5.62, 13.8, 1.35, 'ring');
  F.print('v+', 0.09, L / 2, 5.62, 13.8, 1.35, 'ring');
  K.gap(F, L / 2, 0, L - 1.4, 0.4, 4.7, 'Start gantry');
}

/* THE RED GATE on the grass inside the hilltop hairpin: two posts leaning in,
 * a tie through them and a lintel swept up at its ends. */
function torii(K) {
  const F = K.at(-40.4, -43, -35.6, -38.6);
  const L = 5.4;
  const M = 'dhRed';
  for (const [a, b] of [[0, 0.22], [L, L - 0.22]]) {
    F.bar(M, [a, -0.5, 0], [b, 5.1, 0], 0.2, { solid: true, name: 'red gate' });
    F.box('dhIron', a - 0.3, -0.5, -0.3, a + 0.3, 0.35, 0.3, { name: 'red gate' });
  }
  F.box(M, -0.55, 3.85, -0.12, L + 0.55, 4.15, 0.12, { name: 'red gate', foot: true });
  F.box(M, L / 2 - 0.2, 4.15, -0.08, L / 2 + 0.2, 4.95, 0.08, { solid: false });
  const mid = [[-1.15, 5.36], [0.5, 5.08], [L - 0.5, 5.08], [L + 1.15, 5.36]];
  for (let k = 0; k < 3; k += 1) {
    const [a, b] = [mid[k], mid[k + 1]];
    F.bar(M, [a[0], a[1], 0], [b[0], b[1], 0], 0.18, { solid: true, name: 'red gate' });
    F.bar('dhIron', [a[0], a[1] + 0.24, 0], [b[0], b[1] + 0.24, 0], 0.16);
  }
  K.gap(F, L / 2, 0, L - 0.8, 0.2, 3.7, 'Red gate');
}

/* RACE CONTROL behind the stand: glass over the straight, under a blue roof. */
function control(K) {
  const { F, L, W } = K.house(814613635);
  const top = 7.6;
  F.box('dhWhite', 0, -1.2, 0, L, top, W, { name: 'control tower', top: 'dhConcrete' });
  F.box('dhShutterBlue', -0.06, 3.5, -0.06, L + 0.06, 4.0, W + 0.06, { solid: false });
  F.box('dhConcreteDark', -0.08, -1.2, -0.08, L + 0.08, 0.5, W + 0.08, { solid: false });
  F.roof('hip', 'dhTileBlue', 0, 0, L, W, top, 2.2, { side: 'dhWhite', over: 0.9 });
  F.box('dhConcrete', 0.4, 4.0, -1.5, L - 0.4, 4.16, 0, { name: 'balcony', foot: true });
  for (const y of [4.7, 5.15]) {
    F.bar('dhWhite', [0.4, y, -1.45], [L - 0.4, y, -1.45], 0.035);
  }
  for (let k = 0; k <= 10; k += 1) {
    F.bar('dhWhite', [0.4 + ((L - 0.8) * k) / 10, 4.1, -1.45], [0.4 + ((L - 0.8) * k) / 10, 5.18, -1.45], 0.035, { solid: true, name: 'rail' });
  }
  for (const [w, off, len] of [['v-', 0, L], ['v+', W, L], ['u-', 0, W], ['u+', L, W]]) {
    F.window(w, off, len / 2, 4.7, len - 2, 1.9, { deep: 0.08, bars: Math.round(len / 3) });
    for (let k = 0; k < Math.floor(len / 4); k += 1) {
      F.window(w, off, ((k + 0.5) * len) / Math.floor(len / 4), 1.2, 2, 1.3);
    }
  }
  F.print('v-', -0.02, L / 2, 6.72, 9, 0.7, 'ringS');
}

/* THE CLUBHOUSE over the hilltop's way down: three floors at its end and a
 * long low half beside that, a deck on top of it with people at the rail. */
function clubhouse(K) {
  const { F, L, W } = K.house(814613632);
  const T = 8;
  F.box('dhWhite', 0, -1.4, 0, L - T, 3.6, W, { name: 'clubhouse', top: 'dhTimber' });
  F.box('dhPlasterOchre', L - T, -1.4, 0, L, 9.2, W * 0.62, { name: 'clubhouse tower', top: 'dhConcrete' });
  F.box('dhWhite', L - T, -1.4, W * 0.62, L, 3.6, W, { name: 'clubhouse', top: 'dhTimber' });
  F.box('dhConcreteDark', -0.08, -1.4, -0.08, L + 0.08, 0.45, W + 0.08, { solid: false });
  F.box('dhRed', -0.06, 3.0, -0.06, L + 0.06, 3.5, W + 0.06, { solid: false });
  F.roof('hip', 'dhTileBlue', L - T, 0, L, W * 0.62, 9.2, 1.9, { side: 'dhPlasterOchre', over: 0.9 });
  for (const y of [4.7, 7.1]) {
    F.window('v-', 0, L - T / 2, y - 0.2, T - 1.4, 1.5, { deep: 0.08, bars: 3 });
    F.window('u+', L, W * 0.31, y - 0.2, W * 0.62 - 1.4, 1.5, { deep: 0.08, bars: 3 });
    F.window('u-', L - T, W * 0.31, y - 0.2, W * 0.62 - 1.8, 1.5, { deep: 0.08, bars: 3 });
    F.window('v+', W * 0.62, L - T / 2, y - 0.2, T - 1.8, 1.5, { deep: 0.08, bars: 3 });
  }
  for (let k = 0; k < 3; k += 1) {
    F.door('v-', 0, ((L - T) * (k + 0.5)) / 3, 0, 2.8, 2.7, k === 1 ? 'dhShutterBlue' : 'dhMetal');
    F.window('v+', W, (L * (k + 0.5)) / 3, 1.1, 2.4, 1.2);
  }
  F.window('v-', 0, L - T / 2, 1.0, 4.6, 1.5);
  F.window('u-', 0, W * 0.3, 1.1, 2.4, 1.2);
  F.window('u-', 0, W * 0.7, 1.1, 2.4, 1.2);
  F.window('u+', L, W * 0.4, 1.1, 2.4, 1.2);
  F.print('v-', -0.02, L - T / 2, 8.35, 6, 0.62, 'ringS');
  for (const y of [4.15, 4.6]) {
    F.bar('dhWhite', [0.1, y, 0.12], [L - T, y, 0.12], 0.035);
    F.bar('dhWhite', [0.12, y, 0.1], [0.12, y, W - 0.1], 0.035);
  }
  for (let k = 0; k <= 5; k += 1) {
    F.bar('dhWhite', [0.12 + ((L - T - 0.2) * k) / 5, 3.6, 0.12], [0.12 + ((L - T - 0.2) * k) / 5, 4.64, 0.12], 0.035, { solid: true, name: 'rail' });
    if (k < 5) {
      K.person(...F.p(0.9 + ((L - T - 0.8) * (k + K.R.range(0.2, 0.7))) / 5, 3.6, 0.7), K.R.chance(0.4));
    }
  }
}

/* A long roof on posts, stepped down the hill a bay at a time, cars under it
 * and a wall behind. */
function pits(K, id, m) {
  const { F: A, L, W } = K.house(id);
  const n = Math.round(L / 6);
  const l = L / n;
  for (let k = 0; k < n; k += 1) {
    const at = (v) => {
      const [x, , z] = A.p((k + 0.5) * l, 0, v);
      return K.G.floor(x, z);
    };
    /* no bay where the bank is, only where there is a floor to park on */
    if (Math.abs(at(0.3) - at(W * 0.6)) > 1.1) {
      continue;
    }
    const F = A.sub(k * l, 0, 0, at(W * 0.4) - A.y);
    F.box(m, -0.1, 3.1, -0.4, l + 0.1, 3.26, W + 0.4, { name: 'pit roof', foot: true });
    F.box('dhWhite', -0.12, 2.84, -0.47, l + 0.12, 3.3, -0.37, { solid: false });
    F.box('dhMetal', 0, -1.6, W - 0.14, l, 3.1, W, { name: 'pit wall' });
    for (const u of [0.1, l - 0.1]) {
      F.post('dhWhite', u, 0.15, -1.2, 3.1, 0.09);
    }
    F.box('dhWhite', -0.04, -1.2, W * 0.5, 0.04, 2.2, W - 0.14, { name: 'pit wall' });
    if (K.R.chance(0.75)) {
      const [x, , z] = F.p(l / 2, 0, W * 0.5);
      K.car(x, z, F.hz, -F.hx, K.R.chance(0.6) ? 'coupe' : 'sedan', [0xf2f0ea, 0xc9362e, 0x2f62b4, 0xe8c02c, 0x3b3f4a][k % 5]);
    }
  }
}
