/*
 * drtoge.js: what stands along Yamagiri Pass (../venues.js), the lower half of
 * a famous mountain road: the lookout and its car park, the long hairpin, the
 * five in a row and the lodge at the foot of them. Where each thing is was
 * read off the survey (../real/drtoge.js) and the photograph from the air; a
 * place along the road is metres down it and a side, 0 the left and 1 the
 * right of the way down. docs/drift-venues.md says what was seen and what is
 * a guess.
 *
 * It is night here, so what shines is told twice: once as the lamp that is
 * seen and once in `B.glow` as the light it throws (../venuenight.js).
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

/* The gutters: along the foot of every cut, and round the inside of every
 * hairpin, where a car that dares hangs a wheel in one: [side, from, to, how
 * wide, how high], and these are not high but deep. */
const GUTTER = [
  [0, 12, 68], [0, 106, 1066], [0, 2058, 2282], [0, 2404, 2462], [0, 2494, 2700], [0, 2850, 2936], [0, 3118, 3304], [0, 3534, 3610], [0, 3704, 3798],
  [1, 1024, 1526], [1, 1560, 1928], [1, 2690, 2814], [1, 2912, 3052], [1, 3286, 3402],
  [0, 1932, 2000], [0, 2790, 2848], [0, 3006, 3078], [0, 3376, 3462], [0, 3612, 3676],
].map(([side, a, b]) => [side, a, b, 0.55, -0.15]);
/* Where the hill is held back by a wall, and where the edge of the road is
 * the edge of the hill, so there is a rail. Each [side, from, to]. */
const WALLS = [[0, 114, 294], [0, 500, 544], [0, 594, 634], [0, 916, 958], [0, 2660, 2706], [1, 1180, 1328], [1, 1674, 1704], [1, 1752, 1790]];
const RAILS = [
  [0, 1066, 1362], [0, 1404, 1464], [0, 1510, 1950], [0, 2708, 2800], [0, 2934, 3018], [0, 3304, 3392], [1, 4, 282], [1, 432, 746], [1, 796, 1012], [1, 1930, 2008], [1, 2080, 2108], [1, 2230, 2332], [1, 2384, 2548], [1, 2584, 2642], [1, 2800, 2888], [1, 3012, 3186], [1, 3380, 3498], [1, 3606, 3796],
];
/* The hairpins, by what is round the outside of each: [side, from, to, which
 * way it turns], and the lamps: [side, how far down the road, how bright]. */
const PINS = [[0, 1046, 1094, 1], [1, 1938, 1990, -1], [0, 2700, 2744, 1], [1, 2800, 2846, -1], [0, 2922, 2968, 1], [1, 3018, 3066, -1], [0, 3292, 3340, 1], [1, 3392, 3444, -1], [1, 3622, 3666, -1], [1, 456, 488, -1]];
const LAMPS = [
  [1, 292, 1.1], [1, 420, 1], [1, 474, 1], [0, 1070, 1.1], [1, 1964, 1.1], [0, 2596, 0.9], [0, 2722, 1.15], [1, 2822, 1.15], [0, 2946, 1.15], [1, 3040, 1.15], [0, 3128, 1], [0, 3216, 0.9], [0, 3318, 1.1], [1, 3420, 1.1], [0, 3500, 1], [0, 3556, 1], [1, 3642, 1.1], [0, 640, 0.9], [1, 812, 0.9], [1, 1430, 0.9], [0, 2204, 0.9], [1, 2480, 0.9], [0, 60, 0.9],
];
/* How far past the edge of the tar the rail is, m, and more round the five
 * hairpins, where the bench was cut wider: it is what a tail needs. What else
 * stands there stands behind it. */
const RAIL = (s) => (s > 2690 ? 2.2 : 1.5);
const AMBER = 0xffc877;

export default {
  kerbs: GUTTER,
  /* where cars go sideways: ../rubber.js */
  slides: [
    { from: 282, to: 384, dir: -1, clip: 336, angle: 0.6, deep: 1, wide: 1.2, n: 60 },
    { from: 376, to: 436, dir: 1, clip: 410, angle: 0.55, deep: 0.9, wide: 1, n: 40 },
    { from: 436, to: 508, dir: -1, clip: 472, angle: 0.66, deep: 1, wide: 1, n: 60 },
    { from: 1016, to: 1112, dir: 1, clip: 1068, angle: 0.78, deep: 1, wide: 1, n: 80 },
    { from: 1916, to: 2012, dir: -1, clip: 1962, angle: 0.78, deep: 1, wide: 1, n: 80 },
    { from: 2160, to: 2250, dir: 1, clip: 2202, angle: 0.55, deep: 0.8, wide: 1, n: 50 },
    { from: 2262, to: 2360, dir: -1, clip: 2318, angle: 0.55, deep: 0.8, wide: 1, n: 50 },
    { from: 2672, to: 2768, dir: 1, clip: 2722, angle: 0.8, deep: 1, wide: 1.1, n: 110 },
    { from: 2770, to: 2872, dir: -1, clip: 2824, angle: 0.8, deep: 1, wide: 1.1, n: 110 },
    { from: 2892, to: 2990, dir: 1, clip: 2945, angle: 0.8, deep: 1, wide: 1.1, n: 110 },
    { from: 2990, to: 3090, dir: -1, clip: 3041, angle: 0.8, deep: 1, wide: 1.1, n: 110 },
    { from: 3266, to: 3364, dir: 1, clip: 3315, angle: 0.76, deep: 1, wide: 1, n: 90 },
    { from: 3364, to: 3476, dir: -1, clip: 3415, angle: 0.72, deep: 1, wide: 1.1, n: 90 },
    { from: 3590, to: 3692, dir: -1, clip: 3644, angle: 0.6, deep: 0.9, wide: 1, n: 60 },
  ],
  start: 'white',
  picture: 2048,
  patches: [[150, 172, -3.2, 0], [604, 626, -3.4, 3.4], [1246, 1282, -3.2, 0], [1770, 1784, -3.4, 3.4], [2420, 2452, 0, 3.4], [3096, 3108, -4, 4], [3702, 3736, -3.2, 0]],
  areas: [
    /* the lookout's car park, and the foot of the deck past it */
    ['tar', 50, 395, 60.5, 396.8, 73.5, 395.4, 81.9, 402.4, 86.4, 410.6, 90.6, 417.1, 90.6, 425.5, 82.4, 435.8, 77, 443, 70, 430, 70, 410],
    ['new', 160, -443, 158, -452, 118, -436, 92, -400, 76, -412, 64, -428, 96, -455, 130, -452],
    /* the road goes on at either end of what is driven here */
    ['tar', -209.6, 568, -204.2, 574.4, -248, 611, -253.6, 604.6],
    ['tar', 60.6, -514.8, 63.4, -508.2, 10, -496, 8, -502.6],
    /* the clearing by the fifth corner of the hairpins, and the way to it */
    ['dust', -36, -248, -12, -252, 2, -244, 0, -236, -14, -238, -34, -240],
  ],
  lines: [],
  trees: [],
  clear: [[-228, 590, 13], [-246, 606, 12], [40, -504, 13], [18, -500, 12], [-58.6, -322, 17], [84, 414, 12], [84, 428, 10], [96, 416, 14], [104, 420, 16], [98, 404, 12]],
  build(K) {
    const { B, R, C, G } = K;
    const { dress } = K.set.data;
    const half = (s) => C.half[Math.min(C.n - 1, Math.max(0, Math.round(s / C.step)))];
    const spot = (s, side, off, o = {}) => K.pointAt(s, (side ? 1 : -1) * (half(s) + off), o);
    /* a line along the road from one place to another, `off` past its edge */
    const run = (side, a, b, off, each = 4) => {
      const at = [];
      const n = Math.max(1, Math.round((b - a) / each));
      for (let k = 0; k <= n; k += 1) {
        const p = spot(a + ((b - a) * k) / n, side, off);
        at.push(p.x, p.z);
      }
      return at;
    };
    B.glow = [];
    B.town = [];

    /* ---------------- the road's own furniture ---------------- */
    for (const [side, a, b] of RAILS) {
      K.line({ kind: 'armco', at: run(side, a, b, RAIL(a)), face: side ? -1 : 1, every: 4.4, colour: 0xe8e6de, name: 'guard rail' });
    }
    /* THE GLASS EYES: in the hollow of every rail, on every post and along the
     * foot of every wall, so the road can be read as far on as it is seen.
     * They are points in the one mesh the town is (../venuenight.js). */
    const eye = (F, y, v, hex, k = 1) => {
      const p = F.p(0, y, v);
      B.town.push({ x: p[0], y: p[1], z: p[2], hex, k, wide: -0.2 });
    };
    for (const [list, off, high, hex] of [[RAILS, RAIL, 0.62, 0xffd9a0], [WALLS, () => 1.42, 0.7, 0xdfe8ff]]) {
      for (const [side, a, b] of list) {
        for (let s = a + 3; s < b; s += 8.8) {
          const F = K.lap(s, (side ? 1 : -1) * (half(s) + off(a) - 0.12));
          eye(F, G.floor(F.x, F.z) - F.y + high, 0, hex);
        }
      }
    }
    /* and tonight's banners on the walls, two and then a gap, sold as every
     * board of ours is (../swept.js) */
    const TONIGHT = ['tengu', 'fly', null, null, null, 'shiden', 'raiko', null, null, null, null];
    for (const [side, a, b] of WALLS) {
      K.line({ kind: 'concrete', at: run(side, a, b, 1.5), high: 1.7, plain: true, colour: 0xaaa697, prints: TONIGHT, each: 4, band: [0.5, 1.4], face: side ? -1 : 1, name: 'retaining wall' });
    }
    for (const [side, a, b, way] of PINS) {
      /* which way it goes, in arrows, behind the rail where a car looks */
      K.line({ kind: 'boards', at: run(side, a, b, RAIL(a) + 0.6, 3.6), high: 1.62, band: [0.98, 1.54], prints: [way > 0 ? 'chevR' : 'chevL'], each: 3.6, face: side ? -1 : 1, name: 'arrow boards' });
    }
    /* the line down the middle: yellow, for nobody passes here */
    for (const [a, b] of [[4, 282], [282, 1040], [1040, 1932], [1932, 2690], [2690, 3280], [3280, 3798]]) {
      const at = [];
      for (let s = a; s <= b; s += 1.5) {
        const p = K.pointAt(s, 0, {});
        at.push(p.x, p.z);
      }
      dress.lines.push(['yellow', 0.14, ...at]);
    }
    /* posts with a glass eye, a walk apart on the side with no rail */
    const railed = (side, s) => RAILS.some(([g, a, b]) => g === side && s > a - 3 && s < b + 3);
    for (let s = 14; s < 3790; s += 26) {
      for (const side of [0, 1]) {
        if (!railed(side, s) && !(side && s > 282 && s < 432)) {
          const F = K.lap(s, (side ? 1 : -1) * (half(s) + 0.95));
          const y = G.floor(F.x, F.z) - F.y;
          F.box('dhWhite', -0.045, y - 0.2, -0.045, 0.045, y + 0.86, 0.045, { solid: false, fine: true });
          F.box('dhOrange', -0.05, y + 0.66, -0.05, 0.05, y + 0.78, 0.05, { solid: false, fine: true });
          eye(F, y + 0.72, 0, 0xffa040);
        }
      }
    }
    LAMPS.forEach(([side, s, k]) => lamp(K, s, side, k, half));
    for (const [s, side] of [[1074, 0], [1970, 1], [2728, 0], [2828, 1], [2950, 0], [3046, 1], [3322, 0], [3424, 1], [478, 1], [3648, 1], [806, 1]]) {
      mirror(K, s, side, half);
    }
    for (const [s, side, m] of [[86, 0, 'dhYellow'], [236, 1, 'dhYellow'], [2620, 0, 'dhYellow'], [1000, 0, 'dhYellow'], [1900, 0, 'dhYellow'], [3260, 0, 'dhYellow']]) {
      sign(K, s, side, m, half);
    }
    overhead(K, half);

    lookout(K, dress);
    shelter(K, dress);
    pad(K, dress);
    lodge(K);
    shut(K, 1, -1);
    shut(K, C.end - 1, 1);
    poles(K, half);
    town(K);

    /* ---------------- who has come up tonight ---------------- */
    const stand = (x, z, cheer = 0.3) => {
      if (K.free(x, z, 0.3) && K.beyond(x, z) > -1.4) {
        K.person(x, G.floor(x, z), z, R.chance(cheer));
      }
    };
    /* on the outside behind the rail, and on the grass in the crook of it */
    for (const [side, a, b] of PINS.slice(0, 8)) {
      for (let s = a - 8; s < b + 8; s += R.range(1.3, 3.4)) {
        const p = spot(s, side, RAIL(s) + R.range(1.1, 1.9));
        stand(p.x, p.z, 0.45);
      }
      const m = spot((a + b) / 2, 1 - side, R.range(4.6, 5));
      for (let k = 0; k < 9; k += 1) {
        stand(m.x + R.range(-2.6, 2.6), m.z + R.range(-2.6, 2.6), 0.5);
      }
    }
    for (let k = 0; k < 24; k += 1) {
      const t = R.range(0, 1);
      stand(82.8 + 4.4 * t + R.range(-0.6, 0.6), 404.6 + 8.6 * t + R.range(-0.5, 0.5), 0.3);
    }
    for (let k = 0; k < 12; k += 1) {
      stand(R.range(74, 84), R.range(402, 432), 0.1);
    }
    return { x: 73.6, z: 424.2, deg: 104 };
  },
};

/* A street lamp: a post behind the rail, an arm over the road's edge, and
 * the light it throws (../venuenight.js). */
function lamp(K, s, side, k, half) {
  const g = side ? 1 : -1;
  const F = K.lap(s, g * (half(s) + RAIL(s) + 0.5));
  const y = K.G.floor(F.x, F.z) - F.y;
  const H = y + 7.4;
  F.post('dhMetal', 0, 0, y - 0.5, H, 0.085, { name: 'lamp post' });
  F.bar('dhMetal', [0, H - 0.05, 0], [0, H + 0.35, -g * 2.6], 0.05, { solid: true, name: 'lamp arm' });
  F.box('dhMetal', -0.17, H + 0.3, -g * 2.6 - 0.34, 0.17, H + 0.46, -g * 2.6 + 0.34, { solid: false, foot: false });
  F.box('dhWindowLit', -0.14, H + 0.24, -g * 2.6 - 0.3, 0.14, H + 0.31, -g * 2.6 + 0.3, { solid: false, foot: true });
  const p = F.p(0, H + 0.24, -g * 2.6);
  K.B.glow.push({ x: p[0], y: p[1], z: p[2], r: 9.5, hex: AMBER, k });
}

/* The round mirror on an orange post that says who is coming up. */
function mirror(K, s, side, half) {
  const g = side ? 1 : -1;
  const F = K.lap(s, g * (half(s) + RAIL(s) + 0.45));
  const y = K.G.floor(F.x, F.z) - F.y;
  F.post('dhOrange', 0, 0, y - 0.5, y + 2.9, 0.045, { name: 'mirror post' });
  const disc = (m, r, v) => {
    const pts = [];
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * 6.28318;
      pts.push([Math.cos(a) * r, y + 2.55 + Math.sin(a) * r, -g * v]);
    }
    F.sheet(m, pts);
  };
  disc('dhOrange', 0.46, 0.05);
  disc('dhWindow', 0.38, 0.08);
}

/* A square stood on its corner, yellow, for what is coming. */
function sign(K, s, side, m, half) {
  const g = side ? 1 : -1;
  const F = K.lap(s, g * (half(s) + 1.8));
  const y = K.G.floor(F.x, F.z) - F.y;
  F.post('dhMetal', 0, 0, y - 0.5, y + 2.7, 0.04, { name: 'sign post' });
  F.sheet(m, [[-0.05, y + 1.7, 0], [-0.05, y + 2.2, 0.5], [-0.05, y + 2.7, 0], [-0.05, y + 2.2, -0.5]]);
  F.sheet('dhIron', [[-0.07, y + 1.92, -0.05], [-0.07, y + 1.92, 0.05], [-0.07, y + 2.4, 0.16], [-0.07, y + 2.4, 0.04]]);
}

/* The blue board over the road that says which way the town is. */
function overhead(K, half) {
  const F = K.lap(2578, -(half(2578) + 1.9));
  const y = K.G.floor(F.x, F.z) - F.y;
  F.post('dhMetal', 0, 0, y - 0.6, 7.2, 0.13, { name: 'sign post' });
  F.bar('dhMetal', [0, 6.9, 0], [0, 6.9, 5.3], 0.07, { solid: true, name: 'sign arm' });
  F.bar('dhMetal', [0, 5.7, 0], [0, 5.7, 5.3], 0.07, { solid: true, name: 'sign arm' });
  F.box('dhShutterBlue', -0.14, 5.3, 1.9, -0.06, 7.2, 5.3, { name: 'road sign', foot: true });
  F.print('u-', -0.14, 3.6, 5.5, 3.1, 1.5, 'two');
  K.gap(F.sub(0, 0, 1), 3.3, 0, 3.2, 0.4, 5.2, 'Under the road sign');
}

/* THE LOOKOUT: a car park on the outside of the bend, a wall round it, and a
 * deck over the valley with the towns down there. */
function lookout(K, dress) {
  const { G } = K;
  K.line({ kind: 'armco', at: [58, 395.4, 66, 393.9, 74.6, 394.4, 80.6, 400], face: 1, colour: 0xe8e6de, name: 'guard rail' });
  K.line({ kind: 'armco', at: [91.8, 416.4, 91.8, 426, 83.4, 436.8, 77.6, 443.4, 72.6, 450], face: 1, colour: 0xe8e6de, name: 'guard rail' });
  /* bays round its edge */
  const bay = (x, z, dx, dz) => dress.lines.push(['white', 0.1, x, z, x + dx, z + dz]);
  for (let k = 0; k < 6; k += 1) {
    bay(80.4 + k * 1.52, 405.2 + k * 2.32, -4.2, 2.4);
  }
  for (let k = 0; k < 5; k += 1) {
    bay(90.4 - k * 0.1, 418.4 + k * 2.6, -4.8, 0.1);
  }
  for (let k = 0; k < 4; k += 1) {
    bay(88.4 - k * 1.7, 430 + k * 2.1, -3.7, -3.0);
  }
  K.row(78.6, 408.6, 85.6, 419.2, 0.86, -0.5, 2.74, 0.9);
  K.row(87.4, 421.4, 87.2, 427, 1, 0, 2.6, 1);
  /* the deck: concrete, a rail of steel round it, a roof over half of it, a
   * table of the view, and glasses to look with */
  const y0 = Math.max(G.floor(82.4, 403.2), G.floor(88, 413.6)) + 0.12;
  const F = K.at(81.8, 402.8, 88.6, 414.0, y0);
  const L = 13.1;
  K.take(80, 398, 97, 416);
  F.box('dhConcrete', 0, -3.6, -4.6, L, 0.02, 0.4, { name: 'lookout', top: 'dhStone' });
  F.box('dhConcreteDark', -0.12, -0.34, -4.74, L + 0.12, -0.08, 0.44, { solid: false });
  for (const [a, b] of [[[0.1, -4.5], [L - 0.1, -4.5]], [[0.1, -4.5], [0.1, 0.2]], [[L - 0.1, -4.5], [L - 0.1, 0.2]]]) {
    for (const h of [0.45, 0.8, 1.12]) {
      F.bar('dhWhite', [a[0], h, a[1]], [b[0], h, b[1]], h > 1 ? 0.045 : 0.025, { solid: h > 1, name: 'deck rail' });
    }
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6));
    for (let k = 0; k <= n; k += 1) {
      const u = a[0] + ((b[0] - a[0]) * k) / n;
      const v = a[1] + ((b[1] - a[1]) * k) / n;
      F.bar('dhWhite', [u, 0, v], [u, 1.12, v], 0.035);
    }
  }
  for (const u of [6.6, 12.2]) {
    for (const v of [-4.0, -0.4]) {
      F.box('dhTimberDark', u - 0.09, 0, v - 0.09, u + 0.09, 2.75, v + 0.09, { name: 'shelter post' });
    }
  }
  F.roof('gable', 'dhTileGrey', 6.2, -4.4, 12.6, 0, 2.75, 1.0, { over: 0.55, under: 'dhTimber', side: 'dhTimber' });
  F.box('dhTimber', 7.4, 0.42, -1.1, 11.4, 0.5, -0.65, { name: 'bench' });
  F.box('dhTimberDark', 7.6, 0, -1.0, 7.8, 0.42, -0.75, { solid: false });
  F.box('dhTimberDark', 11, 0, -1.0, 11.2, 0.42, -0.75, { solid: false });
  F.box('dhWindowLit', 9.2, 2.5, -2.3, 9.8, 2.6, -2.1, { solid: false, foot: true });
  const lit = F.p(9.5, 2.5, -2.2);
  K.B.glow.push({ x: lit[0], y: lit[1], z: lit[2], r: 4.4, hex: AMBER, k: 0.9, cone: false });
  for (const u of [1.6, 3.4]) {
    F.post('dhMetal', u, -4.1, 0, 1.2, 0.06);
    F.box('dhShutterBlue', u - 0.16, 1.16, -4.5, u + 0.16, 1.46, -3.8, { solid: false, foot: true });
  }
  /* its name on a stone, and two machines that sell something hot */
  F.box('dhStoneDark', 0.6, 0, 1.0, 3.6, 1.5, 1.35, { name: 'name stone' });
  F.print('v+', 1.35, 2.1, 0.35, 2.7, 0.62, 'ringS');
  const V = K.at(75.2, 398.2, 79.6, 401.8);
  machines(K, V);
  sheds(K);
}

/* Drinks, lit from inside: the brightest thing for a kilometre. */
function machines(K, V) {
  for (const [u, m] of [[0, 'dhRed'], [1.15, 'dhWhite'], [2.3, 'dhShutterBlue']]) {
    V.box(m, u, -0.1, -0.75, u + 1.02, 1.86, 0, { name: 'drinks machine' });
    V.box('dhWindowLit', u + 0.09, 0.86, 0, u + 0.93, 1.72, 0.03, { solid: false });
    for (let k = 0; k < 8; k += 1) {
      V.box(['dhTeal', 'dhOrange', 'dhRed', 'dhNavy'][k % 4], u + 0.15 + (k % 4) * 0.2, 1.36 - Math.floor(k / 4) * 0.38, 0.03, u + 0.26 + (k % 4) * 0.2, 1.6 - Math.floor(k / 4) * 0.38, 0.05, { solid: false, fine: true });
    }
  }
  const p = V.p(1.7, 1.3, 1.1);
  K.B.glow.push({ x: p[0], y: p[1], z: p[2], r: 4.2, hex: 0xfff0cc, k: 1.1, cone: false });
}

/* The lookout's wash house, at the lower end of the car park. */
function sheds(K) {
  const F = K.at(80.2, 443.4, 85.2, 437.4);
  K.take(78, 436, 92, 448);
  F.box('dhPlaster', 0, -2.4, 0, 6.4, 2.6, 3.4, { name: 'wash house' });
  F.roof('gable', 'dhTileGrey', 0, 0, 6.4, 3.4, 2.6, 1.0, { side: 'dhPlaster', over: 0.45 });
  F.door('v-', 0, 1.7, 0, 0.9, 2.0, 'dhShutterBlue');
  F.door('v-', 0, 4.7, 0, 0.9, 2.0, 'dhRed');
  F.box('dhWindowLit', 2.9, 2.15, -0.1, 3.5, 2.3, -0.02, { solid: false });
  const p = F.p(3.2, 2.2, -1.2);
  K.B.glow.push({ x: p[0], y: p[1], z: p[2], r: 4, hex: AMBER, k: 0.8, cone: false });
}

/* THE HAIRPINS' BUS STOP: a timber shelter by the clearing under them. */
function shelter(K) {
  const F = K.lap(3136, -(4.2 + 2.6));
  const y = K.G.floor(F.x, F.z) - F.y;
  K.take(F.x - 4, F.z - 4, F.x + 4, F.z + 4);
  F.box('dhConcrete', -2.6, y - 0.8, -2.4, 2.6, y + 0.12, 0.3, { name: 'bus stop' });
  F.box('dhTimber', -2.4, y + 0.1, -2.3, 2.4, y + 2.4, -2.16, { name: 'bus stop' });
  F.box('dhTimber', -2.4, y + 0.1, -2.2, -2.28, y + 2.4, -0.5, { name: 'bus stop' });
  F.box('dhTimber', 2.28, y + 0.1, -2.2, 2.4, y + 2.4, -0.5, { name: 'bus stop' });
  for (const u of [-2.34, 2.34]) {
    F.box('dhTimberDark', u - 0.07, y, -0.1, u + 0.07, y + 2.4, 0.04, { name: 'bus stop post' });
  }
  F.roof('shed', 'dhTileTerra', -2.5, 0.1, 2.5, -2.4, y + 2.4, 0.5, { over: 0.35, under: 'dhTimber', side: 'dhTimber' });
  F.box('dhTimberDark', -2.1, y + 0.5, -2.1, 2.1, y + 0.58, -1.7, { solid: false });
  F.box('dhWindowLit', -0.4, y + 2.18, -1.5, 0.4, y + 2.27, -1.3, { solid: false, foot: true });
  const p = F.p(0, y + 2.2, -1.0);
  K.B.glow.push({ x: p[0], y: p[1], z: p[2], r: 4.6, hex: AMBER, k: 1, cone: false });
  F.post('dhMetal', 3.6, -0.3, y - 0.3, y + 2.5, 0.04, { name: 'bus stop sign' });
  const disc = [];
  for (let i = 0; i < 10; i += 1) {
    disc.push([3.6 + Math.cos(i * 0.6283) * 0.28, y + 2.5 + Math.sin(i * 0.6283) * 0.28, -0.24]);
  }
  F.sheet('dhTeal', disc);
  const V = K.lap(3126, -(4.2 + 2.2));
  V.y = K.G.floor(V.x, V.z);
  machines(K, V);
}

/* The square of tar in the wood above them where a helicopter can come down. */
function pad(K, dress) {
  const [x, z] = [-58.6, -322];
  const o = (a, b) => [x + a * 0.83 + b * 0.56, z - a * 0.56 + b * 0.83];
  const L = (...p) => dress.lines.push(['yellow', 0.3, ...p.flatMap(([a, b]) => o(a, b))]);
  L([-7, -8.5], [-7, 8.5]);
  L([7, -8.5], [7, 8.5]);
  const ring = [];
  for (let k = 0; k <= 20; k += 1) {
    ring.push([Math.cos(k * 0.31416) * 3.6, Math.sin(k * 0.31416) * 3.6]);
  }
  L(...ring);
  L([-1.2, -1.8], [-1.2, 1.8]);
  L([1.2, -1.8], [1.2, 1.8]);
  L([-1.2, 0], [1.2, 0]);
  for (const [a, b] of [[-8, -9.5], [8, -9.5], [-8, 9.5], [8, 9.5]]) {
    const [px, pz] = o(a, b);
    const F = K.at(px, pz, px + 1, pz);
    F.box('dhConcrete', -0.14, -0.2, -0.14, 0.14, 0.16, 0.14, { solid: false });
    F.box('dhWindowLit', -0.1, 0.16, -0.1, 0.1, 0.32, 0.1, { solid: false });
    K.B.glow.push({ x: px, y: F.y + 0.3, z: pz, r: 2.4, hex: 0x9fe0ff, k: 0.8, cone: false });
  }
  K.take(x - 12, z - 12, x + 12, z + 12);
}

/* THE LODGE, on its own flat of tar above the last bends: two long houses
 * under red roofs. One is the survey's; the other is off the photograph. */
function lodge(K) {
  const long = (F, L, W, name) => {
    F.box('dhPlaster', 0, -1.4, 0, L, 5.6, W, { name });
    F.box('dhTimberDark', -0.04, 2.75, -0.04, L + 0.04, 2.98, W + 0.04, { solid: false });
    F.roof('gable', 'dhRed', 0, 0, L, W, 5.6, W * 0.3, { side: 'dhPlaster', over: 0.7 });
    const n = Math.floor(L / 4.2);
    for (let k = 0; k < n; k += 1) {
      const s = ((k + 0.5) * L) / n;
      for (const [w, off] of [['v-', 0], ['v+', W]]) {
        for (const y of [0.9, 3.6]) {
          const on = (k * 7 + (y > 2 ? 3 : 0) + (off ? 5 : 0)) % 5 < 2;
          F.inset(w, off, s, y, 1.9, 1.3, on ? 'dhWindowLit' : 'dhWindow', { bars: 1 });
        }
      }
    }
    for (let k = 0; k < Math.floor(L / 8); k += 1) {
      const u = ((k + 0.5) * L) / Math.floor(L / 8);
      F.box('dhPlaster', u - 0.8, 5.6 + W * 0.05, W * 0.18, u + 0.8, 5.6 + W * 0.2, W * 0.4, { solid: false });
      F.roof('shed', 'dhRed', u - 0.8, W * 0.18, u + 0.8, W * 0.42, 5.6 + W * 0.2, W * 0.05, { over: 0.2 });
    }
  };
  {
    const { F, L, W } = K.house(1107723513);
    long(F, L, W, 'lodge');
    F.door('v+', W, L * 0.5, 0, 1.8, 2.1, 'dhTimberDark');
    const p = F.p(L * 0.5, 2.5, W + 2);
    K.B.glow.push({ x: p[0], y: p[1], z: p[2], r: 6, hex: AMBER, k: 1, cone: false });
  }
  {
    const F = K.at(14.8, -451.5, 63.1, -437.4);
    K.take(8, -453, 66, -414);
    long(F, 50.3, 20.6, 'lodge');
    const p = F.p(48, 3, 24);
    K.B.glow.push({ x: p[0], y: p[1], z: p[2], r: 7, hex: AMBER, k: 0.9, cone: false });
  }
  K.row(104, -424, 122, -438, 0.6, 0.8, 2.8, 0.7);
  K.car(96, -404, 0.4, -0.9, 'truck', 0x2f4f8e);
}

/* Where the road is shut for the night: boards across it, lamps that wink,
 * and the van they came in. */
function shut(K, s, way) {
  const F = K.lap(s, 0);
  const u = way * 7;
  const y = (v) => {
    const p = F.p(u, 0, v);
    return K.G.floor(p[0], p[2]) - F.y;
  };
  for (const v of [-2.6, -0.1, 2.4]) {
    const h = y(v);
    F.box('dhYellow', u - 0.04, h + 0.55, v - 1.1, u + 0.04, h + 0.85, v + 1.1, { name: 'barrier', foot: true });
    F.box('dhIron', u - 0.05, h + 0.62, v - 0.7, u + 0.05, h + 0.78, v - 0.3, { solid: false });
    F.box('dhIron', u - 0.05, h + 0.62, v + 0.3, u + 0.05, h + 0.78, v + 0.7, { solid: false });
    for (const e of [-0.9, 0.9]) {
      F.bar('dhYellow', [u - 0.35, h - 0.1, v + e], [u, h + 0.9, v + e], 0.03);
      F.bar('dhYellow', [u + 0.35, h - 0.1, v + e], [u, h + 0.9, v + e], 0.03);
      F.box('dhWindowLit', u - 0.07, h + 0.9, v + e - 0.07, u + 0.07, h + 1.06, v + e + 0.07, { solid: false });
    }
  }
  const p = F.p(u, 1, 0);
  K.B.glow.push({ x: p[0], y: F.y + y(0) + 1, z: p[2], r: 5.5, hex: 0xffa040, k: 0.8, cone: false });
  const q = F.p(way * 13, 0, 0.8);
  K.car(q[0], q[2], F.hx * 0.3 - F.hz, F.hz * 0.3 + F.hx, 'van', 0xf2f0ea);
}

/* The wires that go down the hill with the road. */
function poles(K, half) {
  for (const [side, a, b] of [[1, 2150, 2226], [0, 2470, 2690], [0, 3120, 3290], [0, 3480, 3610], [1, 1180, 1500]]) {
    const at = [];
    for (let s = a; s <= b; s += 36) {
      const p = K.pointAt(s, (side ? 1 : -1) * (half(s) + 2.7), {});
      at.push(p.x, p.z);
    }
    K.poles(at, { high: 8.6 });
  }
}

/* WHAT SHINES A LONG WAY OFF: the hot spring town the road is on its way to,
 * the cities out on the plain behind it, and what is over them. */
function town(K) {
  const { G, R, B } = K;
  const HUES = [0xffc070, 0xffd9a0, 0xffb060, 0xfff0d8, 0xffc070, 0xcfe4ff, 0xff8a6a];
  const put = (x, y, z, k = 1) => B.town.push({ x, y, z, k, hex: HUES[Math.floor(R.next() * HUES.length)] });
  for (let k = 0; k < 420; k += 1) {
    const a = R.range(0, 6.283);
    const r = 40 + 560 * R.next() * R.next();
    const x = 1850 + Math.cos(a) * r * 0.8;
    const z = -160 + Math.sin(a) * r;
    put(x, G.beyond(x, z) + R.range(1, 12), z, R.range(0.6, 1));
  }
  /* farms and roads on the way down to it */
  for (let k = 0, n = 0; k < 9000 && n < 260; k += 1) {
    const x = R.range(900, 2950);
    const z = R.range(-2900, 2300);
    if (G.beyond(x, z) - G.floor(68, 420) < -330 - 160 * R.next()) {
      put(x, G.beyond(x, z) + R.range(1, 9), z, R.range(0.4, 0.8));
      n += 1;
    }
  }
  /* the plain, eight hundred metres below the lookout: cities, each thicker
   * in the middle, strung along the river to the south east */
  const PLAIN = -610;
  for (const [x, z, wide, n] of [[8200, 600, 1900, 420], [13500, 6200, 3200, 620], [11000, 11500, 2600, 380], [9800, -4200, 1500, 160], [17000, -1500, 2600, 260], [7000, 7600, 1700, 170], [20500, 14000, 3400, 300]]) {
    for (let k = 0; k < n; k += 1) {
      const a = R.range(0, 6.283);
      const r = wide * (0.08 + R.next() * R.next()) * 1.15;
      put(x + Math.cos(a) * r, PLAIN + R.range(0, 30), z + Math.sin(a) * r, R.range(0.35, 0.95));
    }
  }
  /* stars, and the moon where the light is from (../../downhill/light.js) */
  for (let k = 0; k < 420; k += 1) {
    const a = R.range(0, 6.283);
    const up = 0.09 + 0.8 * R.next();
    const flat = Math.sqrt(1 - up * up) * 3e4;
    B.town.push({ x: Math.cos(a) * flat, y: up * 3e4, z: Math.sin(a) * flat, k: 0.16 + 0.5 * R.next() * R.next(), hex: 0xdfe8ff });
  }
  B.town.push({ x: 23400, y: 17500, z: 18700, k: 1, hex: 0xe8efff, wide: 0.075 });
}
