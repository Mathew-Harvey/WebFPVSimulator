/*
 * drfuta.js: how Futamine Circuit is dressed: what stands there, what is
 * painted there and where its cars slide. x runs east, z south, metres, as
 * the survey has them (../real/drfuta.js); places on the lap are metres round
 * it. Read off the survey's photograph: which is which is in
 * docs/venues-drfuta.md.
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

/* The middles of its two neighbours, off the map they were surveyed from: the
 * big oval beside the moat, and the short track past the back straight, which
 * is two roads. */
const OVAL = [21, -309, 6, -272, -8, -234, -18, -194, -9, -156, 19, -128, 59, -123, 95, -139, 115, -174, 129, -212, 141, -251, 145, -291, 125, -324, 89, -341, 50, -336];
const SHORT = [303, -111, 299, -93, 293, -76, 287, -59, 279, -43, 271, -27, 263, -11, 254, 5, 246, 21, 237, 37, 225, 50, 207, 51, 190, 47, 173, 40, 158, 30, 147, 15, 141, -2, 140, -20, 145, -37, 155, -52, 165, -67, 176, -82, 186, -97, 196, -111, 207, -126, 218, -140, 229, -155, 240, -169, 250, -184, 260, -199, 273, -211, 291, -212, 309, -211, 321, -199, 321, -181, 317, -163, 312, -146, 308, -128];
const INNER = [204, -122, 216, -129, 229, -124, 232, -111, 229, -98, 225, -85, 220, -72, 212, -60, 202, -51, 192, -41, 184, -30, 180, -17, 181, -4, 189, 8, 201, 13, 215, 13, 223, 2, 228, -11, 233, -24, 238, -36, 244, -49, 249, -62, 254, -75, 259, -88, 264, -101, 266, -114, 266, -128, 263, -142, 257, -154, 251, -167, 248, -180];
/* round the outside of the last right, where the wall stands a long way back
 * behind a slope of dry grass */
const FAR_WALL = [-68, 183, -84, 196, -98, 200, -130, 197, -160, 188, -186, 170, -205, 144, -216, 114, -221, 86];
/* The pit wall, from where the pit lane parts from the last right to where it
 * joins the straight. */
const PIT = [2064, 2292];

/* Rows across a place: the line `off` metres to the right of a middle, bent
 * through its points. */
function beside(at, off, closed, fine = 4) {
  const n = at.length / 2;
  const P = (k, a) => at[2 * (closed ? (k + n) % n : Math.max(0, Math.min(n - 1, k))) + a];
  const mid = [];
  for (let k = 0; k < (closed ? n : n - 1); k += 1) {
    for (let q = 0; q < fine; q += 1) {
      const t = q / fine;
      mid.push([0, 1].map((a) => {
        const [p0, p1, p2, p3] = [P(k - 1, a), P(k, a), P(k + 1, a), P(k + 2, a)];
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      }));
    }
  }
  if (closed) {
    mid.push(mid[0]);
  }
  const m = mid.length;
  const out = [];
  mid.forEach((p, k) => {
    const a = mid[k ? k - 1 : (closed ? m - 2 : 0)];
    const b = mid[k < m - 1 ? k + 1 : (closed ? 1 : m - 1)];
    const l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) || 1;
    out.push(p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off);
  });
  return out;
}

/* bays: n lines from x0, z0 stepping dx, dz, each vx, vz long */
const bays = (n, x0, z0, dx, dz, vx, vz) => Array.from({ length: n }, (_, k) => ['white', 0.12, x0 + dx * k, z0 + dz * k, x0 + dx * k + vx, z0 + dz * k + vz]);

export default {
  kerbs: [
    [1, 214, 326, 1.2, 0.09],
    [0, 332, 392, 1.0, 0.07],
    [0, 446, 500, 1.0, 0.07],
    [1, 532, 588, 1.0, 0.08],
    [0, 636, 742, 1.2, 0.09],
    [1, 742, 806, 1.0, 0.06],
    [1, 838, 916, 1.1, 0.08],
    [0, 928, 990, 1.0, 0.06],
    [0, 1000, 1052, 1.1, 0.08],
    [1, 1056, 1098, 1.0, 0.05],
    [1, 1258, 1366, 1.2, 0.09],
    [0, 1372, 1424, 1.0, 0.06],
    [1, 1846, 2002, 1.1, 0.07],
    [0, 2016, 2094, 1.0, 0.05],
  ],
  slides: [
    { from: 176, to: 350, dir: 1, clip: 286, angle: 0.62, deep: 1, wide: 1.8, n: 120 },
    { from: 400, to: 520, dir: -1, clip: 480, angle: 0.36, deep: 0.7, wide: 1.2, n: 60 },
    { from: 506, to: 612, dir: 1, clip: 560, angle: 0.42, deep: 0.8, wide: 1.2, n: 80 },
    { from: 602, to: 764, dir: -1, clip: 694, angle: 0.74, deep: 1, wide: 1.6, n: 140 },
    { from: 804, to: 936, dir: 1, clip: 872, angle: 0.62, deep: 0.9, wide: 1.3, n: 90 },
    { from: 948, to: 1080, dir: -1, clip: 1022, angle: 0.5, deep: 0.8, wide: 1.4, n: 70 },
    { from: 1216, to: 1400, dir: 1, clip: 1314, angle: 0.7, deep: 0.9, wide: 1.5, n: 100 },
    { from: 1800, to: 2060, dir: 1, clip: 1940, angle: 0.5, deep: 0.8, wide: 1.8, n: 90 },
  ],
  picture: 2048,
  patches: [[96, 122, -7.4, 7.4], [402, 424, -5, 5], [1476, 1530, -4.6, 4.6]],
  areas: [
    ['tar', -138, -128, -126, -128, -108, -108, -113, -70, -116, -36, -112, 10, -124, 44, -136, 60, -142, 100, -156, 112, -160, 74, -176, 68, -168, 30, -158, -30, -148, -84],
    ['tar', -120, -214, -98, -228, -92, -210, -104, -150, -116, -128, -132, -128, -130, -160],
    ['tar', -84, -160, -58, -160, -40, -120, -10, -98, -30, -92, -56, -74, -68, -46, -76, -4, -88, -4, -92, -46, -86, -90],
    ['tar', 196, 96, 262, -4, 292, -26, 324, 20, 262, 92, 236, 146, 210, 140],
    ['tar', -36, 168, 4, 142, 110, 224, 86, 282, 12, 288, -36, 210],
    ['dust', -104, 84, -96, 62, -106, 60, -112, 84],
    ['swept', -206, -130, -186, -130, -204, 40, -240, 44],
  ],
  lines: [
    ['white', 0.24, ...beside(OVAL, -20.4, true, 5)],
    ['yellow', 0.24, ...beside(OVAL, -4, true, 5)],
    ['white', 0.24, ...beside(OVAL, 20.4, true, 5)],
    ['white', 0.18, ...beside(SHORT, -5.6, true)],
    ['white', 0.18, ...beside(SHORT, 5.6, true)],
    ['white', 0.18, ...beside(INNER, -5.4, false)],
    ['white', 0.18, ...beside(INNER, 5.4, false)],
    ['red', 0.8, ...beside(SHORT.slice(14, 30), 6.1, false)],
    ['red', 0.8, ...beside(SHORT.slice(66, 84), 6.1, false)],
    ['red', 0.8, ...beside(SHORT.slice(30, 42), 6.1, false)],
    /* the pad in the oval, where a helicopter may come down */
    ['yellow', 0.7, ...Array.from({ length: 17 }, (_, k) => [36.5 + 6 * Math.cos(k * Math.PI / 8), -200.5 + 6 * Math.sin(k * Math.PI / 8)]).flat()],
    ['yellow', 0.8, 34.4, -203.6, 34.4, -197.4], ['yellow', 0.8, 38.6, -203.6, 38.6, -197.4], ['yellow', 0.8, 34.4, -200.5, 38.6, -200.5],
    /* a broad green band outside the exit of the last right and along the
     * grandstand, and another inside the hairpin by the moat */
    [0x46b49a, 2.6, -210.4, 92, -207.4, 62, -201.6, 32, -195.6, 2, -189.6, -24],
    [0x46b49a, 1.6, -117.4, 74, -119.2, 86, -118, 97, -112.6, 105.4, -105, 109.4, -97, 109.6],
    [0x46b49a, 2.4, 10, -74, 26, -73.4, 40, -73.6],
    /* the pit lane's own edge, and the bays of the paddocks */
    ['white', 0.14, -133.6, -132, -142, -100, -150.6, -62, -157, -34],
    ...bays(16, -131.4, -112, -1.2, 5.2, 9.4, 2.2),
    ...bays(9, -152.6, 2, -1.1, 4.6, 9, 2.1),
    ...bays(22, -188.4, -112, -1.35, 5.4, -7, -1.6),
    ...bays(12, -240, 14, -0.7, 3.4, 8, 1.8),
    ...bays(20, 310, -106, -2.2, 5.2, 12, 5),
    ...bays(18, 34, 258, 3.2, -3.4, 8, 7),
  ],
  trees: [
    ['round', -164, 112, 6.5], ['round', -266, 66, 9], ['round', -254, 54, 8], ['round', -246, 72, 7.4], ['round', -100, 236, 7], ['round', -140, 250, 9], ['round', -168, 214, 7],
    ['round', 102, 268, 9], ['round', -112, 286, 7.4], ['round', -31, 6, 6], ['round', -34, 24, 5.6], ['round', 24, 12, 5.8], ['round', 12, 34, 6.4], ['round', 180, -262, 8], ['round', 178, -240, 7], ['round', 184, -286, 8.4], ['round', 276, -250, 8], ['round', -170, -290, 8],
  ],
  clear: [[-12, 12, 26]],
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
    const WHITE = 0xf4f1e8;
    const wall = (at, o = {}) => K.line({ kind: 'concrete', at, high: 0.95, plain: true, colour: WHITE, name: 'track wall', ...o });

    /* ---------------- the walls: low, white, and all the way round ---------- */
    const ADS = ['tengu', null, 'fly', 'shiden', null, 'raiko', 'okami', 'bolt'];
    wall(run(0, 2106, 2262, 7.4), { prints: ADS, each: 5, band: [0.14, 0.82], face: 1 });
    K.line({ kind: 'fence', at: run(0, 2060, 2262, 8), high: 2.8, name: 'catch fence' });
    wall([...run(0, 144, 212, 7.6), ...run(0, 218, 330, 7.4), ...run(0, 336, 446, 7.2)], { prints: [null, null, 'stripe'], each: 5, band: [0.16, 0.8], face: 1 });
    K.line({ kind: 'tyres', at: run(0, 226, 316, 6.4) });
    wall(run(0, 452, 600, 6.8));
    wall(run(1, 176, 246, 7.2));
    wall(run(1, 336, 590, 7), { prints: [null, null, 'fly', null, 'wave'], each: 5, band: [0.16, 0.8], face: -1 });
    /* round the hairpin by the moat, tyres before it */
    wall(run(1, 596, 896, 7.4), { prints: ADS, each: 5, band: [0.14, 0.82], face: -1 });
    K.line({ kind: 'tyres', at: run(1, 640, 742, 6.4) });
    K.line({ kind: 'fence', at: run(1, 762, 896, 8), high: 2.2 });
    wall(run(0, 768, 836, 6.8));
    wall(run(0, 842, 1000, 8), { prints: ADS, each: 5, band: [0.14, 0.82], face: 1 });
    wall(run(0, 1006, 1236, 7));
    K.line({ kind: 'fence', at: run(0, 850, 1236, 7.7), high: 1.9 });
    wall(run(0, 1244, 1392, 7.4));
    K.line({ kind: 'tyres', at: run(0, 1262, 1360, 6.5) });
    wall(run(0, 1398, 1690, 6), { prints: [null, null, null, 'fly'], each: 5, band: [0.16, 0.8], face: 1 });
    K.line({ kind: 'fence', at: run(0, 1398, 1690, 6.6), high: 2 });
    /* under the wood, a rail and then the wall again */
    K.line({ kind: 'armco', at: run(0, 1694, 1796, 4.4), face: 1 });
    wall([...run(0, 1800, 1846, 6), ...FAR_WALL, ...run(0, 2070, 2100, 7.6)]);
    wall(run(1, 1640, 1836, 5.8), { prints: [null, 'stripe', null, null], each: 5, band: [0.16, 0.8], face: -1 });
    K.line({ kind: 'armco', at: run(1, 1842, 2030, 7), face: -1 });
    /* THE RAIL BETWEEN THE TWO ROADS, which run the other way beside each
     * other for a hundred and fifty metres with one strip of grass between */
    const strip = [];
    for (let s = 1424; s <= 1566; s += 6) {
      const a = spot(1, s, 0);
      let best = Infinity;
      let at = null;
      for (let q = 1030; q <= 1230; q += 2) {
        const b = spot(1, q, 0);
        const d = (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z);
        if (d < best) {
          best = d;
          at = b;
        }
      }
      if (best > 5 && best < 700) {
        strip.push((a.x + at.x) / 2, (a.z + at.z) / 2);
      }
    }
    K.line({ kind: 'armco', at: strip, face: 1 });
    K.line({ kind: 'armco', at: strip.map((v, k) => v + (k % 2 ? 0.2 : 0.26)), face: -1 });

    /* the pit wall, with a gap for nobody */
    const pit = run(1, PIT[0], PIT[1], 1.6);
    wall(pit, { high: 1.05, prints: ['tengu', 'fly', 'shiden', null, 'ringS', 'raiko', 'okami', null], each: 4, band: [0.16, 0.92], face: -1, name: 'pit wall' });
    K.line({ kind: 'fence', at: pit, high: 1.5, up: 1.05, name: 'pit fence' });

    gantry(K);
    tower(K);
    pits(K);
    stands(K);
    bridge(K);
    restaurant(K);
    sheds(K);
    vinyl(K);
    islands(K, spot);
    posts(K);
    mountain(K);
    for (const w of K.set.data.water) {
      K.flat('dhWater', w.at, w.y);
    }

    /* ---------------- the cars that wait ---------------- */
    K.row(-127, -110, -145.4, -30, 0.97, 0.22, 5.2, 0.62);
    K.row(-118.6, -104, -124.6, -70, 0.97, 0.22, 5, 0.5);
    K.row(-148.6, 4.4, -157.2, 40, 0.97, 0.22, 4.7, 0.8);
    K.row(-191.6, -108, -217.8, -4, -0.97, -0.23, 5.4, 0.5);
    K.row(-6, -9, 14, 2.4, 0.5, -0.87, 3.1, 0.9);
    K.row(12, 22, 3, 40, 0.9, 0.44, 3.4, 0.7);
    K.row(-40, 80, -52, 108, 0.42, -0.9, 9.4, 0.7);
    K.row(316, -100, 282, -20, 0.92, 0.38, 6, 0.5);
    K.row(40, 254, 86, 206, 0.7, 0.72, 5.2, 0.6);
    K.lorry(-86.8, -34, -86.2, -42, { print: 'okami', cab: 'dhNavy' });
    K.lorry(-79.6, -20, -78, -28, { print: 'tengu', cab: 'dhRed' });
    K.lorry(-106.4, -188, -104.6, -196, { print: 'raiko', cab: 'dhTeal' });
    for (let k = 0; k < 6; k += 1) {
      const x = -119.6 - k * 1.5;
      const z = -60 + k * 6;
      K.tent(x, z, x - 0.24, z + 1, { l: 4, w: 3.4, m: ['dhTentRed', 'dhTent', 'dhBannerYellow'][k % 3], trim: ['dhWhite', 'dhTeal', 'dhNavy'][k % 3] });
    }
    for (let k = 0; k < 9; k += 1) {
      const s = 2116 + k * 17;
      const p = spot(0, s, 8.8);
      if (K.free(p.x, p.z, 0.3)) {
        K.flag(p.x, p.z, 6, ['dhTeal', 'dhBannerYellow', 'dhWhite'][k % 3]);
      }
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
    along(-136, -122, -158, -34, 14, 0.6, 0.2);
    along(-160, 0, -172, 44, 14, 0.6, 0.2);
    along(-44, 104, -68, 130, 16, 0.8, 0.5);
    along(-56, -96, -14, -96, 12, 0.8, 0.3);
    along(-30, 60, -52, 116, 10, 0.8, 0.3);
    return { x: -112, z: -20, deg: 104 };
  },
};

/* THE LIGHTS: a deep white lattice over the straight from the grandstand's
 * foot to the tower, with the name on it and five lamps under it. */
function gantry(K) {
  const F = K.lap(2108, 0);
  const L = 11.6;
  for (const v of [-L - 2.6, L]) {
    F.box('dhWhite', -0.35, -0.6, v - 0.35, 0.35, 8.4, v + 0.35, { name: 'gantry post' });
    F.box('dhConcrete', -0.8, -0.6, v - 0.8, 0.8, 0.5, v + 0.8, { name: 'gantry foot' });
  }
  F.truss('dhWhite', [0, 6.9, -L - 2.6], [0, 6.9, L], 1.1, { r: 0.07, brace: 'dhWhite', name: 'gantry' });
  F.box('dhNavy', -0.62, 7.5, -8, -0.5, 9.3, 8, { name: 'gantry board' });
  F.box('dhNavy', 0.5, 7.5, -8, 0.62, 9.3, 8, { name: 'gantry board' });
  F.print('u-', -0.62, 0, 8.4, 15, 1.45, 'ring');
  F.print('u+', 0.62, 0, 8.4, 15, 1.45, 'ring');
  F.box('dhIron', -0.75, 5.7, -2.6, -0.45, 6.3, 2.6, { solid: false, foot: true });
  for (let k = 0; k < 5; k += 1) {
    F.box('dhRed', -0.82, 5.8, -2.3 + k, -0.74, 6.2, -1.7 + k, { solid: false });
  }
  K.gap(K.lap(2108, -1), 0, 0, 18, 0.4, 5.4, 'Under the lights');
}

/* THE TOWER: three floors, each wider than the one under it, glass on every
 * side, and the timing room's roof in pale blue. */
function tower(K) {
  const { F, L, W } = K.house(815813107);
  const T = [[0.6, 0, 3.4, 'dhWhite'], [0, 3.4, 6.9, 'dhWhite'], [-0.7, 6.9, 10.6, 'dhPlasterBlue']];
  for (const [i, y0, y1, m] of T) {
    F.box(m, i, y0 ? y0 : -0.6, i, L - i, y1, W - i, { name: 'control tower', foot: true, top: 'dhConcrete' });
    F.box('dhTeal', i - 0.12, y1 - 0.5, i - 0.12, L - i + 0.12, y1 - 0.12, W - i + 0.12, { solid: false, foot: true });
    for (const [w, off, len, a] of [['v-', i, L - 2 * i, L / 2], ['v+', W - i, L - 2 * i, L / 2], ['u-', i, W - 2 * i, W / 2], ['u+', L - i, W - 2 * i, W / 2]]) {
      F.window(w, off, a, y0 + 1.05, len - 1.2, y0 > 6 ? 1.9 : 1.4, { deep: 0.1 });
    }
  }
  F.box('dhWhite', -1.1, 10.6, -1.1, L + 1.1, 10.95, W + 1.1, { name: 'control tower', foot: true });
  for (const [w, off, a] of [['v-', -1.1, L / 2], ['v+', W + 1.1, L / 2]]) {
    F.box('dhNavy', L / 2 - 5, 10.95, off - 0.08, L / 2 + 5, 12.5, off + 0.08, { solid: false });
    F.print(w, off + (w === 'v-' ? -0.09 : 0.09), a, 11.72, 9.4, 1.3, 'ring');
  }
  F.bar('dhWhite', [L * 0.7, 10.9, W * 0.5], [L * 0.7, 17, W * 0.5], 0.06, { solid: true, name: 'aerial' });
  F.bar('dhWhite', [L * 0.7 - 1.2, 15.6, W * 0.5], [L * 0.7 + 1.2, 15.6, W * 0.5], 0.03, { fine: true });
}

/* THE PITS: the long garages south of the tower, a white building with
 * eighteen shutters, and north of it nothing but a roof, teal, a hundred metres
 * of it on white posts. */
function pits(K) {
  {
    const { F, L, W } = K.house(116929401);
    F.box('dhWhite', 0, -0.6, 0, L, 5.6, W, { name: 'pit garages', top: 'dhMetal' });
    F.box('dhTeal', -0.25, 5.0, -0.25, L + 0.25, 5.9, W + 0.25, { name: 'pit garages', foot: true, top: 'dhMetal' });
    const n = 12;
    for (let k = 0; k < n; k += 1) {
      const u = ((k + 0.5) * L) / n;
      for (const [w, off] of [['v-', 0], ['v+', W]]) {
        F.door(w, off, u, 0, L / n - 0.7, 3.1, k % 5 === 2 ? 'dhIron' : 'dhShutter');
        F.window(w, off, u, 3.7, L / n - 1.6, 0.8);
      }
    }
  }
  {
    const { F, L, W } = K.house(815813108);
    F.box('dhTeal', -0.4, 3.5, -0.8, L + 0.4, 3.75, W + 0.8, { name: 'pit roof', foot: true });
    F.box('dhWhite', -0.45, 3.32, -0.9, L + 0.45, 3.82, -0.76, { solid: false, foot: true });
    F.box('dhWhite', -0.45, 3.32, W + 0.76, L + 0.45, 3.82, W + 0.9, { solid: false, foot: true });
    for (let k = 0; k <= 16; k += 1) {
      const u = (L * k) / 16;
      F.post('dhWhite', u, W * 0.25, -0.4, 3.5, 0.09);
      F.post('dhWhite', u, W * 0.8, -0.4, 3.5, 0.09);
    }
  }
}

/* THE STANDS, all of them low: the big one with its roof by the lights, the
 * open one on along the straight, two that bend round the corners they look at
 * and a blue one that sees the bridge. */
function stands(K) {
  const seats = { m: 'dhConcrete', back: 'dhShutterBlue' };
  K.house(116929406);
  K.stand(-190.3, -39.6, -198.9, -4.4, { ...seats, rows: 10, deep: 1, rise: 0.62, full: 0.75, roof: true });
  K.house(382610355);
  K.stand(-176.3, -105.8, -187.4, -55, { ...seats, rows: 6, deep: 1, rise: 0.55, full: 0.6 });
  K.house(382598289);
  K.stand(-26, -87, -40.6, -82.2, { back: 'dhTeal', rows: 5, deep: 1, rise: 0.6, full: 0.85, cheer: 0.5 });
  K.stand(-41.8, -81.6, -54.8, -71.2, { back: 'dhTeal', rows: 5, deep: 1, rise: 0.6, full: 0.85, cheer: 0.5 });
  K.house(382613702);
  K.stand(6.6, -32.6, 48, -12.9, { ...seats, rows: 8, deep: 1, rise: 0.55, full: 0.6, roof: true });
  K.house(382616575);
  K.stand(-110.8, 135.6, -100.6, 137, { back: 'dhRed', rows: 5, deep: 1, rise: 0.6, full: 0.9, cheer: 0.5 });
  K.stand(-99.6, 137, -88.6, 134.8, { back: 'dhRed', rows: 5, deep: 1, rise: 0.6, full: 0.9, cheer: 0.5 });
  K.stand(-87.6, 134.6, -77.2, 130.8, { back: 'dhRed', rows: 5, deep: 1, rise: 0.6, full: 0.9, cheer: 0.5 });
  K.house(382599990);
  K.stand(-152.4, 201, -139.4, 206.6, { back: 'dhNavy', rows: 5, deep: 1, rise: 0.6, full: 0.55 });
  K.stand(-138, 207, -121, 208.8, { back: 'dhNavy', rows: 5, deep: 1, rise: 0.6, full: 0.55 });
  K.stand(-119.6, 208.8, -102.4, 208.8, { back: 'dhNavy', rows: 5, deep: 1, rise: 0.6, full: 0.55 });
}

/* THE BRIDGE people walk over the track by, and the one thing everybody
 * remembers of the place: yellow, bowed like a drum bridge, its name on both
 * its sides. */
function bridge(K) {
  const F = K.at(-8.6, -91.6, -3.4, -50);
  const L = 41.9;
  const rise = (t) => 5.7 + 1.5 * (1 - (2 * t - 1) * (2 * t - 1));
  const n = 10;
  for (let k = 0; k < n; k += 1) {
    const [a, b] = [k / n, (k + 1) / n];
    const [u0, u1, y0, y1] = [a * L, b * L, rise(a), rise(b)];
    for (const v of [-1.6, 1.6]) {
      const g = v < 0 ? [[u0, y0 - 0.5, v], [u1, y1 - 0.5, v], [u1, y1 + 1.35, v], [u0, y0 + 1.35, v]] : [[u1, y1 - 0.5, v], [u0, y0 - 0.5, v], [u0, y0 + 1.35, v], [u1, y1 + 1.35, v]];
      F.face('dhYellow', g);
      F.face('dhYellow', g.map(([u, y]) => [u, y, v * 0.93]).reverse());
      F.face('dhIron', [[u0, y0 + 1.35, -1.6], [u1, y1 + 1.35, -1.6], [u1, y1 + 1.35, -1.48], [u0, y0 + 1.35, -1.48]].map(([u, y, w]) => [u, y, v < 0 ? w : -w])[v < 0 ? 'slice' : 'reverse']());
      F.sheet('dhIron', [[u0, y0 - 0.5, v * 1.012], [u1, y1 - 0.5, v * 1.012], [u1, y1 - 0.28, v * 1.012], [u0, y0 - 0.28, v * 1.012]]);
    }
    F.face('dhConcrete', [[u0, y0, -1.6], [u1, y1, -1.6], [u1, y1, 1.6], [u0, y0, 1.6]]);
    F.face('dhConcreteDark', [[u0, y0 - 0.5, 1.6], [u1, y1 - 0.5, 1.6], [u1, y1 - 0.5, -1.6], [u0, y0 - 0.5, -1.6]]);
    F.solid(u0, Math.min(y0, y1) - 0.5, -1.65, u1, Math.max(y0, y1), 1.65, 'bridge');
    for (const v of [-1.6, 1.6]) {
      F.solid(u0, Math.min(y0, y1), v - 0.06, u1, Math.max(y0, y1) + 1.35, v + 0.06, 'bridge');
    }
  }
  /* its name, on boards that stand proud of the bow */
  for (const [w, v] of [['v-', -1.78], ['v+', 1.78]]) {
    F.box('dhYellow', L / 2 - 9.6, 6.75, v - 0.06, L / 2 + 9.6, 9.35, v + 0.06, { name: 'bridge', foot: true, top: 'dhIron' });
    F.print(w, v + (w === 'v-' ? -0.07 : 0.07), L / 2, 8.05, 18.4, 2.2, 'one');
  }
  /* a tower at each end, with a stair up it */
  for (const [u, g] of [[-0.2, -1], [L + 0.2, 1]]) {
    for (const v of [-1.5, 1.5]) {
      F.box('dhYellow', u - 0.22, -0.6, v - 0.22, u + 0.22, 6.2, v + 0.22, { name: 'bridge leg' });
      F.box('dhYellow', u + g * 3.4 - 0.18, -0.6, v - 0.18, u + g * 3.4 + 0.18, 6, v + 0.18, { name: 'bridge leg' });
    }
    F.box('dhConcrete', Math.min(u, u + g * 3.6), 5.4, -1.7, Math.max(u, u + g * 3.6), 5.7, 1.7, { name: 'bridge', foot: true });
    for (let k = 0; k < 16; k += 1) {
      F.box('dhMetal', Math.min(u + g * (0.5 + 0), u + g * 1.7), 5.35 - k * 0.35, 1.75 + k * 0.32, Math.max(u + g * 0.5, u + g * 1.7), 5.42 - k * 0.35, 2.1 + k * 0.32, { name: 'stair', solid: k % 2 === 0, foot: true });
    }
    for (const q of [0.5, 1.7]) {
      F.bar('dhWhite', [u + g * q, 6.4, 1.75], [u + g * q, 1.1, 6.9], 0.04);
    }
  }
  const [x, , z] = F.p(L / 2, 0, 0);
  K.take(x - 5, z - 24, x + 5, z + 24);
  K.gap(F, L / 2, 0, 22, 0.4, 6, 'Under the bridge');
}

/* THE RESTAURANT behind the pits, under the one green roof. */
function restaurant(K) {
  const { F, L, W } = K.house(815813106);
  F.box('dhPlaster', 0, -0.6, 0, L, 4.2, W, { name: 'restaurant' });
  F.roof('hip', 'dhTeal', 0, 0, L, W, 4.2, 2.2, { over: 0.9, under: 'dhTimber' });
  for (const [w, off, len] of [['v-', 0, L], ['v+', W, L], ['u-', 0, W], ['u+', L, W]]) {
    const n = Math.floor(len / 4);
    for (let k = 0; k < n; k += 1) {
      F[k === 1 ? 'door' : 'window'](w, off, ((k + 0.5) * len) / n, k === 1 ? 0 : 0.8, k === 1 ? 1.8 : 2.8, k === 1 ? 2.3 : 1.8);
    }
  }
  for (const [u, m] of [[2, 'dhBannerYellow'], [4.2, 'dhTentRed'], [6.4, 'dhLaundryBlue']]) {
    F.bar('dhMetal', [u, 0, -2], [u, 3, -2], 0.03, { solid: true, name: 'banner' });
    F.sheet(m, [[u, 0.9, -2], [u + 0.65, 0.9, -1.95], [u + 0.65, 2.9, -2.02], [u, 2.9, -2]]);
  }
}

/* THE LANE OF WORKSHOPS behind the grandstand, where the tuners are: not on
 * the open map, so off the photograph. [x, z, tx, tz, long, deep, high, walls,
 * roof] from the corner nearest the track's north. */
const LANE = [
  [-220, -230, -176, -212, 44, 8, 4.4, 'dhPlasterBlue', 'dhMetal'], [-219, -213, -176, -197, 45, 9, 4.8, 'dhWhite', 'dhMetal'], [-196, -250, -168, -238, 28, 20, 6.4, 'dhPlaster', 'dhTileBlue'],
  [-226, -176, -190, -162, 38, 6, 4, 'dhPlasterBlue', 'dhTeal'], [-222, -162, -204, -156, 19, 11, 5, 'dhWhite', 'dhMetal'], [-200, -142, -209, -112, 32, 6, 4.4, 'dhPlasterOchre', 'dhMetal'],
  [-221, -146, -211, -143, 11, 24, 5, 'dhPlaster', 'dhTileGrey'], [-210, -113, -218, -92, 22, 9, 4.6, 'dhWhite', 'dhTeal'],
  [-232, -80, -243, -26, 54, 7.6, 3.6, 'dhPlaster', 'dhTileTerra'], [-222, -64, -233, -17, 46, 7.6, 3.6, 'dhPlaster', 'dhTileTerra'],
  [-46, 206, -26, 254, 52, 22, 6.4, 'dhWhite', 'dhTileBlue'], [-20, 244, 8, 306, 60, 24, 7, 'dhPlaster', 'dhMetal'], [-122, 300, -70, 282, 56, 30, 7.4, 'dhWhite', 'dhMetal'],
  [22, 284, 68, 282, 46, 12, 5, 'dhPlasterBlue', 'dhTeal'], [-268, 120, -238, 110, 30, 18, 5.4, 'dhPlaster', 'dhTileGrey'],
];
function sheds(K) {
  LANE.forEach(([x, z, tx, tz, L, W, H, wall, roof], n) => {
    const F = K.at(x, z, tx, tz);
    F.box(wall, 0, -0.8, 0, L, H, W, { name: 'workshop' });
    F.box('dhConcreteDark', -0.06, -0.8, -0.06, L + 0.06, 0.4, W + 0.06, { solid: false });
    F.roof(W > 16 ? 'shed' : 'gable', roof, 0, 0, L, W, H, W > 16 ? 1.4 : W * 0.18, { side: wall, over: 0.4 });
    const bays = Math.max(2, Math.round(L / 5.4));
    for (let k = 0; k < bays; k += 1) {
      const u = ((k + 0.5) * L) / bays;
      for (const [w, off] of [['v-', 0], ['v+', W]]) {
        if ((k + n) % 3) {
          F.door(w, off, u, 0, 3.4, 3, (k + n) % 4 ? 'dhShutter' : 'dhShutterBlue');
        } else {
          F.window(w, off, u, 1.1, 2.4, 1.2);
        }
      }
    }
    F.print('v-', 0, L * 0.5, H - 0.55, 4.4, 0.8, ['tengu', 'shiden', 'okami', 'raiko', 'bolt'][n % 5]);
    const p = F.p(L / 2, 0, W / 2);
    K.take(p[0] - W / 2, p[2] - L / 2, p[0] + W / 2, p[2] + L / 2);
  });
}

/* HOUSES OF FILM: rows of them, white in the sun, half round, as every plain
 * like this one has. [x, z of the first, the way they run, how long, the step
 * to the next, how many]. */
function vinyl(K) {
  const house = (x, z, hx, hz, L) => {
    const F = K.at(x, z, x + hx, z + hz);
    const A = [[-2.6, 0], [-2.4, 1.3], [-1.5, 2.4], [0, 2.85], [1.5, 2.4], [2.4, 1.3], [2.6, 0]];
    for (let k = 0; k + 1 < A.length; k += 1) {
      const [a, b] = [A[k], A[k + 1]];
      F.face('dhTent', [[0, a[1] - (a[1] ? 0 : 0.4), a[0]], [L, a[1] - (a[1] ? 0 : 0.4), a[0]], [L, b[1] - (b[1] ? 0 : 0.4), b[0]], [0, b[1] - (b[1] ? 0 : 0.4), b[0]]]);
    }
    for (const [u, turn] of [[0, 0], [L, 1]]) {
      const P = A.map(([v, y]) => [u, y, v]);
      F.face('dhTent', turn ? P.reverse() : P);
      F.box('dhShutterBlue', u - 0.05, 0, -0.7, u + 0.05, 1.9, 0.7, { solid: false });
    }
    F.solid(0, 0, -2.4, L, 1.4, 2.4, 'film house');
    F.solid(0, 1.4, -1.6, L, 2.7, 1.6, 'film house');
  };
  for (let k = 0; k < 9; k += 1) {
    house(206 + k * 5.2, 176 + k * 2.1, -0.56, 0.83, 62);
  }
  for (let k = 0; k < 6; k += 1) {
    house(-366 + k * 6.4, -262 + k * -2.4, 0.42, 0.91, 48);
  }
  for (let k = 0; k < 5; k += 1) {
    house(-258 - k * 1, -88 + k * 6.6, -0.98, -0.1, 40);
  }
}

/* What stands inside the hairpins and on the finger of grass between the
 * pits and the bridge: walls of tyres, white blocks, boards at the clips. */
function islands(K, spot) {
  K.line({ kind: 'concrete', at: [-104.6, 56.6, -95.4, 59.4], high: 0.9, plain: true, colour: 0xf4f1e8 });
  K.line({ kind: 'concrete', at: [-93.6, 57.4, -96.6, 68, -98.4, 82], high: 0.9, plain: true, colour: 0xf4f1e8 });
  K.line({ kind: 'tyres', at: [-108, 90, -101, 88, -95.4, 85] });
  K.line({ kind: 'boards', at: [-106, 93, -99, 91, -93, 87.4], prints: ['fly', 'tengu', 'bolt'], each: 3.6 });
  K.line({ kind: 'concrete', at: [205, -204, 212, -226, 214, -236], high: 0.9, plain: true, colour: 0xf4f1e8 });
  K.line({ kind: 'boards', at: [216, -246, 224, -250, 230, -246], prints: ['fly', 'okami'], each: 4 });
  /* boards that bend, at the clips of the judged bends */
  for (const [side, s, m] of [[1, 286, 'dhOrange'], [0, 694, 'dhOrange'], [1, 872, 'dhYellow'], [1, 1314, 'dhOrange']]) {
    const p = spot(side, s, 1.9);
    const q = spot(side, s + 1, 1.9);
    const F = K.at(p.x, p.z, q.x, q.z);
    F.box(m, -0.55, -0.1, -0.05, 0.55, 1.9, 0.05, { solid: false });
    F.box('dhWhite', -0.56, 0.7, -0.06, 0.56, 1.15, 0.06, { solid: false });
  }
}

/* Lamps over the paddock and a line of poles down the lane, wires and all. */
function posts(K) {
  K.poles([-226, -250, -224, -214, -232, -168, -230, -128, -228, -90, -246, -4, -262, 40, -254, 92], { high: 9.4, arms: 2 });
  K.poles([-44, -248, -46, -208, -47, -170], { high: 8 });
  K.poles([352, -170, 348, -120, 340, -70], { high: 9, arms: 1 });
  for (const [x, z, tx, tz] of [[-96, 96, -110, 60], [-8, 14, 10, 20], [-78, -60, -60, -90], [-122, 48, -140, 30], [330, -70, 300, -60]]) {
    if (!K.free(x, z, 0.4)) {
      continue;
    }
    const F = K.at(x, z, tx, tz);
    K.B.post('dhConcrete', x, z, F.y - 0.4, F.y + 13, 0.14, { name: 'lamp post' });
    F.box('dhMetal', 0.1, 12.2, -1.3, 0.35, 12.9, 1.3, { solid: false, foot: true });
  }
}

/* THE MOUNTAIN WITH TWO TOPS, alone at the edge of the plain, and the low
 * blue line of hills it stands at the end of. It stands no further off than
 * this because the sky's own hills go round whoever looks, and from the far
 * side of the map a mountain past them would be cut off by them. Nought is east, a quarter turn
 * less is north: from the back straight it is behind whoever drives, and from
 * the run out to the far hairpin it is dead ahead. */
function mountain(K) {
  const { B, R } = K;
  const hue = { hue: 0x7f9cd0, shade: 0x5d7cbc, foot: 0xaac6e6 };
  B.peaks = [{
    far: 640, ...hue, crest: [[-1.06, 5], [-0.98, 12], [-0.9, 18], [-0.84, 28], [-0.79, 38], [-0.745, 55], [-0.71, 72], [-0.685, 89], [-0.668, 98], [-0.648, 88], [-0.63, 85], [-0.608, 95], [-0.592, 102], [-0.57, 91], [-0.54, 71], [-0.505, 55], [-0.46, 43], [-0.42, 46], [-0.37, 33], [-0.3, 28], [-0.24, 30], [-0.17, 19], [-0.08, 15], [0.02, 6]],
  }];
  const low = [];
  for (let k = 0; k <= 26; k += 1) {
    low.push([-2.7 + k * 0.066, k % 26 ? R.range(8, 19) : 2]);
  }
  B.peaks.push({ far: 636, hue: 0x9db8de, shade: 0x86a4d2, foot: 0xb8d0ec, crest: low });
}
