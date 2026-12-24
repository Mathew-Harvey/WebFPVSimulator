/*
 * drbowl.js: what stands at Palmera Speedway (../venues.js): two banked ovals
 * with a wall round each, the grandstand on the straight, the island in the
 * infield, light poles, palms and the mountains behind. Where each thing is was
 * read off the photograph from the air; a place on the lap is metres round it
 * and a side, 0 the left and 1 the right. docs/drift-venues.md says what was
 * seen and what is a guess.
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

/* The wall round the big oval as the photograph has it, in the order it is
 * driven past, and the low one round the small oval's two ends. The part a lap
 * runs along is off the road itself. */
const WALL = [70.0, -66.0, 32.0, -80.0, 10.0, -89.0, -20.0, -101.0, -50.0, -110.0, -78.0, -112.4, -102.0, -111.0, -124.0, -104.0, -142.0, -91.0, -155.0, -74.0, -163.0, -54.0, -165.6, -32.0, -163.0, -12.0, -156.0, 8.0, -144.0, 28.0, -128.0, 45.0, -104.0, 58.0, -70.0, 69.4, -20.0, 92.0, 17.0, 107.0, 36.0, 111.6];
const EAST = [48.0, 79.0, 62.0, 74.4, 72.0, 66.6, 80.4, 56.0, 86.8, 45.6, 90.8, 34.0, 93.0, 21.0, 93.4, 6.0, 91.6, -5.0, 88.4, -14.4, 82.4, -23.6, 75.0, -32.0];
/* light poles, on the small oval's wall and round the outside: [x, z, how
 * tall, how wide its light, where it looks] */
const POLES = [
  [-86.0, -69.4, 15, 21, -78.0, -52.0], [-105.2, -44.4, 15, 21, -86.0, -38.0], [-109.6, -15.0, 15, 21, -90.0, -15.0], [-105.2, 12.4, 15, 19, -84.0, 6.0], [95.6, 11.0, 15, 20, 122.0, 11.0], [90.8, 43.2, 15, 20, 118.0, 54.0], [73.2, 68.4, 15, 20, 84.0, 94.0], [78.0, -35.6, 15, 20, 98.0, -48.0],
  [157.0, 11.0, 27, 25, 138.0, 10.0], [141.0, -32.0, 27, 25, 118.0, -22.0], [128.0, 104.0, 27, 25, 110.0, 84.0], [-4.0, 108.0, 27, 24, 0.0, 84.0], [-36.0, -116.4, 27, 25, -10.0, -76.0], [-172.0, -58.0, 27, 25, -152.0, -50.0], [-136.0, 56.0, 27, 25, -114.0, 36.0], [-130.0, -112.0, 27, 25, -114.0, -92.0],
];
const FLOOD = 0xfff4e0;
const PALMS = [
  170.0, -65.0, 166.0, -50.0, 163.0, -33.0, 165.0, -18.0, 167.0, -3.0, 169.0, 11.0, 171.0, 27.0, 182.0, -60.0, 181.0, -44.4, 180.0, -30.0, 181.0, -7.0, 183.0, 9.0, 185.0, 27.0, 201.0, -61.0, 202.0, -47.6, 201.0, -32.0, 203.0, -20.0, 204.0, -4.0, 130.4, -104.0, 123.6, -91.6, 119.6, -82.0, 116.4, -70.0, 76.0, -129.0, 56.0, -129.0, 36.0, -127.0, -180.0, -97.0, -152.0, -133.6, -102.0, -136.0, 190.0, 50.0, 186.0, 70.0, 180.0, 90.0, 174.0, 110.0, 168.0, 130.0,
];

/* A line by the points it was read at, bent through them: what a machine
 * painted round an oval has no corners. */
function bent([ink, w, ...at]) {
  const n = at.length / 2;
  const shut = at[0] === at[at.length - 2] && at[1] === at[at.length - 1];
  const P = (k, a) => at[2 * (shut ? (k + n - 1) % (n - 1) : Math.max(0, Math.min(n - 1, k))) + a];
  const out = [ink, w];
  for (let k = 0; k + 1 < n; k += 1) {
    for (let q = 0; q < 6; q += 1) {
      const t = q / 6;
      for (const a of [0, 1]) {
        const [p0, p1, p2, p3] = [P(k - 1, a), P(k, a), P(k + 1, a), P(k + 2, a)];
        out.push(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t));
      }
    }
  }
  out.push(at[at.length - 2], at[at.length - 1]);
  return out;
}

export default {
  kerbs: [],
  /* red is where the photograph has it: along the wall, over the straight in
   * front of the stand, along the small oval's wall and round the island */
  slides: [
    { from: 44, to: 268, dir: -1, clip: 262, angle: 0.62, deep: 1, wide: 1.6, n: 150 },
    { from: 268, to: 372, dir: 1, clip: 330, angle: 0.3, deep: 0.6, wide: 1, n: 40 },
    { from: 372, to: 542, dir: -1, clip: 536, angle: 0.66, deep: 1, wide: 1.4, n: 130 },
    { from: 556, to: 668, dir: 1, clip: 622, angle: 0.7, deep: 1, wide: 1.2, n: 110 },
    { from: 660, to: 712, dir: -1, clip: 686, angle: 0.72, deep: 1, wide: 1, n: 70 },
  ],
  noline: true,
  start: 'white',
  picture: 2048,
  areas: [
    /* all of the site is tar, and the two crescents between the ovals green */
    ['tar', -202, -182, -78, -182, 58, -196, 202, -142, 270, -110, 350, -74, 350, 170, 274, 202, 150, 168, 30, 110, -78, 66, -178, 38, -250, 10, -250, -150],
    ['green', -45, -82, -52, -86, -78, -89, -104, -84, -126, -68, -138, -42, -136, -22, -128, -2, -114, 14, -92, 30, -102, 12, -107, -2, -108, -18, -104, -35, -96, -53, -82, -67, -62, -78],
    ['green', 74, -32, 92, -22, 110, -6, 119, 16, 120, 40, 114, 60, 98, 76, 78, 82, 50, 82, 72, 67, 87, 46, 93, 24, 94, 6, 89, -14],
    ['new', 34.0, 104.4, 270.0, 206.0, 270.0, 213.0, 32.0, 111.0],
    ['new', 120.0, -158.0, 210.0, -120.0, 210.0, -178.0, 110.0, -178.0],
    /* the paddock in the middle is newer tar than what is round it, and so is
     * the way in to it and where the next pairs wait */
    ['new', 31, 1, 72, 1, 73, 20, 72, 42, 66, 55, 40, 57, 31, 48],
    ['new', 58, 1, 64, 1, 63, -22, 56, -30, 50, -27, 57, -18],
    ['new', -88, 34, -30, 52, -33, 66, -92, 48],
    ['swept', -62.0, -58.0, 46.0, -22.0, 68.0, 10.0, 56.0, 54.0, 18.0, 60.0, 22.0, 10.0, -10.0, -16.0, -62.0, -6.0, -82.0, -18.0],
  ],
  lines: [
    /* the big oval's own: yellow round the inside of its apron, white under
     * the lanes, and the lanes dashed */
    ['yellow', 0.16, 46.0, 81.0, 76.0, 82.4, 100.0, 74.0, 114.0, 58.0, 120.4, 40.0, 120.4, 18.0, 115.0, 0.0, 104.0, -15.0, 90.0, -25.0, 72.0, -35.6, 46.0, -47.6, 22.0, -61.0, -10.0, -74.4, -46.0, -84.4, -66.0, -89.6, -82.0, -89.6, -102.0, -85.0, -124.0, -70.0, -134.4, -52.0, -138.4, -34.0, -136.0, -16.0, -127.6, 0.0, -114.0, 15.0, -92.0, 29.0, -78.0, 39.0, -50.0, 52.0, -20.0, 63.0, 6.0, 75.0, 26.0, 80.0, 46.0, 81.0],
    ['white', 0.18, -52.0, 55.6, -104.0, 27.0, -124.0, 8.0, -137.6, -14.0, -142.0, -32.0, -141.0, -50.0, -133.0, -70.0, -116.0, -85.0, -94.0, -93.0, -74.0, -94.8, -50.0, -92.4, -20.0, -84.0, 10.0, -69.0, 26.0, -62.0],
    ['white', -0.12, -62.0, 62.0, -110.0, 37.0, -136.0, 12.0, -148.0, -10.0, -152.4, -30.0, -150.8, -52.0, -142.8, -74.0, -124.0, -93.0, -102.0, -102.0, -78.0, -104.4, -52.0, -101.6, -20.0, -91.6, 8.0, -79.0, 30.0, -70.0],
    ['white', 0.15, 16.4, -43.6, -10.0, -55.6, -34.0, -61.8, -52.0, -61.6, -66.0, -56.0, -79.0, -42.0, -86.0, -26.0, -88.4, -12.0, -86.8, 0.0],
    ['white', 0.15, 30.0, -37.0, 46.0, -29.0, 60.0, -17.0, 70.0, -2.0, 75.0, 14.0, 74.4, 30.0, 68.0, 45.0, 56.0, 56.0, 40.0, 61.6, 22.0, 62.0, 2.0, 56.0],
    /* painted ground: the paddock's edge in red and white, its bays, the
     * dashed road down its middle, the lanes the pairs wait in, and a ring
     * round the box of tyres that every lap goes about */
    ['red', 1.1, 31.6, 3, 31.6, 47, 40.4, 56, 65.6, 54, 71.6, 41.6, 72.4, 20, 71.6, 3],
    ['white', 0.22, 32.8, 3, 32.8, 46.6, 41, 55, 65, 53, 70.4, 41.2, 71.2, 20, 70.4, 3],
    ['white', -0.14, 60.6, -26, 60.6, 0, 60.6, 52],
    ['white', 0.12, 57.8, 1, 57.8, 53],
    ['white', 0.12, 63.4, 1, 63.4, 53],
    ['yellow', 0.16, -90, 41, -31, 59.4],
    ['white', 0.14, -88, 35.4, -30.4, 53.4],
    ['white', 0.14, -91.6, 46.6, -33, 65],
    ['red', 0.9, -30, 21, -17.4, 11.6, -0.6, 20, -2.6, 38, -15.6, 47.4, -31, 40, -30, 21],
    ['white', 0.3, -28.6, 21.6, -17.2, 13, -2, 20.6, -4, 37.4, -15.8, 45.8, -29.6, 39.2, -28.6, 21.6],
    ['white', 0.14, -30.0, -103.0, -34.4, -88.4],
    ['white', 0.14, 110.0, -34.0, 99.6, -22.4],
  ].map(bent),
  trees: [
    ...[-86.0, -140.0, -78.0, -138.0, -70.0, -134.4, -60.0, -130.0, -50.0, -125.6, -41.0, -122.0, -32.0, -117.6, -24.0, -114.0, -15.0, -111.6, 10.0, 114.0, 22.0, 119.6, 34.0, 125.6, 46.0, 132.0, 58.0, 138.0, 70.0, 144.4, 82.0, 150.4, 94.0, 156.8, 106.0, 163.2, 192.0, -106.0, 196.0, -122.0, 190.0, -98.0, 185.0, -76.0, 58.0, -172.0, 70.0, -167.0, 94.0, -159.0, 114.0, -151.0].reduce((out, v, k, all) => {
      if (k % 2) {
        out.push(['round', all[k - 1], v, 4.4 + ((k * 7) % 5) * 0.5]);
      }
      return out;
    }, []),
  ],
  clear: [],
  build(K) {
    const { B, R, C, G } = K;
    const half = (s) => C.half[((Math.round(s / C.step) % C.n) + C.n) % C.n];
    const run = (side, a, b, off, each = 4) => {
      const at = [];
      const n = Math.max(1, Math.round((b - a) / each));
      for (let k = 0; k <= n; k += 1) {
        const s = a + ((b - a) * k) / n;
        const p = K.pointAt(s, (side ? 1 : -1) * (half(s) + off), {});
        at.push(p.x, p.z);
      }
      return at;
    };
    B.glow = [];
    B.town = [];

    /* ---------------- the walls ---------------- */
    const bank = run(1, 34, 262, 0.6);
    K.line({ kind: 'concrete', at: bank, high: 1.15, colour: 0xf2f0ea, prints: ['tengu', 'fly', 'shiden', 'stripe', 'okami', 'raiko', 'fly', 'wave'], each: 6.4, band: [0.16, 0.98], face: -1, name: 'speedway wall' });
    K.line({ kind: 'fence', at: bank, up: 1.15, high: 3, name: 'catch fence' });
    K.line({ kind: 'concrete', at: [bank[bank.length - 2], bank[bank.length - 1], ...WALL.slice(2), bank[0], bank[1]], high: 1.15, colour: 0xf2f0ea, plain: true, name: 'speedway wall' });
    K.line({ kind: 'fence', at: [bank[bank.length - 2], bank[bank.length - 1], ...WALL.slice(2, 12)], up: 1.15, high: 3, name: 'catch fence' });
    const small = run(1, 394, 498, 0.6);
    K.line({ kind: 'concrete', at: small, high: 0.86, colour: 0xf6f4ee, prints: ['check', 'fly', 'petal', 'bolt'], each: 5.2, band: [0.12, 0.74], face: -1, name: 'small oval wall' });
    K.line({ kind: 'concrete', at: EAST, high: 0.86, colour: 0xf6f4ee, plain: true, name: 'small oval wall' });

    for (const p of POLES) {
      flood(K, p);
    }
    for (let k = 0; k < PALMS.length; k += 2) {
      K.palm(PALMS[k], PALMS[k + 1]);
    }
    stand(K);
    halls(K);
    island(K);
    infield(K);
    arch(K);
    pits(K);
    clips(K, half);
    lots(K);
    peaks(B, R);

    /* who has come: along the fence at both ends of the stand */
    for (let k = 0; k < 46; k += 1) {
      const t = R.next();
      const [x, z] = t < 0.5 ? [-50.0, -117.6].map((v, q) => v + ([-24.0, -106.4][q] - v) * t * 2) : [89.0, -63.0].map((v, q) => v + ([114.0, -48.0][q] - v) * (t - 0.5) * 2);
      const [px, pz] = [x + R.range(-2, 2), z + R.range(-2, 1)];
      if (K.free(px, pz, 0.3)) {
        K.person(px, G.floor(px, pz), pz, R.chance(0.3));
      }
    }
    return { x: 46.0, z: -10.0, deg: 128 };
  },
};

/* A pole with a rack of lamps at its head, and the light it throws where it
 * looks. */
function flood(K, [x, z, tall, wide, tx, tz]) {
  const F = K.at(x, z, tx, tz);
  K.B.post('dhMetal', x, z, F.y - 0.5, F.y + tall, tall > 20 ? 0.24 : 0.13, { name: 'light pole' });
  const n = tall > 20 ? 3 : 2;
  const w = tall > 20 ? 2.3 : 1.5;
  for (let q = 0; q < n; q += 1) {
    const y = tall - 0.4 - q * 0.95;
    F.box('dhIron', 0.08, y - 0.08, -w, 0.24, y + 0.08, w, { solid: false });
    F.box('dhIron', 0.2, y - 0.3, -w, 0.42, y + 0.34, w, { solid: q === 0, foot: true, name: 'lamps' });
    F.box('dhWindowLit', 0.42, y - 0.24, -w + 0.1, 0.5, y + 0.28, w - 0.1, { solid: false, foot: true });
  }
  K.B.glow.push({ x: tx, y: F.y + tall, z: tz, r: wide, hex: FLOOD, k: tall > 20 ? 0.24 : 0.3, cone: false });
}

/* THE GRANDSTAND: nine tiers in six blocks over the straight, the suites
 * along the top of them, and the name over it all. */
function stand(K) {
  const { R } = K;
  const F = K.at(82.0, -63.0, 2.0, -100.0);
  const L = 88;
  K.take(-4, -138, 100, -60);
  const SEAT = ['dhShutterBlue', 'dhRed', 'dhShutterBlue', 'dhWhite', 'dhShutterBlue', 'dhRed'];
  F.box('dhWhite', 0, -0.6, 0, L, 2.1, 2.2, { name: 'grandstand' });
  F.box('dhRed', -0.03, 1.55, -0.05, L + 0.03, 1.95, 2.2, { solid: false });
  for (let q = 0; q < 5; q += 1) {
    F.print('v-', 0, 10 + q * 17, 0.86, 9, 1.2, ['tengu', 'fly', 'okami', 'fly', 'shiden'][q]);
  }
  for (let j = 0; j < 9; j += 1) {
    const v = 2.2 + j * 2.35;
    const y = 2.1 + j * 1.42;
    F.box('dhConcrete', 0, j ? y - 2.6 : -0.6, v, L, y, v + 2.35, { name: 'grandstand' });
    for (let b = 0; b < 6; b += 1) {
      const u0 = 1 + (b * L) / 6;
      const u1 = ((b + 1) * L) / 6 - 1;
      F.box(SEAT[b], u0, y, v + 1.1, u1, y + 0.4, v + 1.66, { solid: false });
      F.box(SEAT[b], u0, y + 0.4, v + 1.52, u1, y + 0.86, v + 1.66, { solid: false });
      /* race night, and nearly every seat sold: the two front tiers are
       * people, and those behind them strips of the drawn sheet (../fans.js),
       * two triangles for as many as sit together */
      for (let u = u0 + 0.5; u < u1; u += R.range(0.9, 6.5)) {
        const cheer = R.chance(0.35);
        if (j < 2) {
          K.person(...F.p(u, y, v + 0.75), cheer);
        }
      }
      for (let u = u0 + R.range(0.1, 0.8); u < u1 - 1.4;) {
        const seats = Math.min(Math.floor((u1 - u) / 0.66), 3 + Math.floor(R.range(0, 9)));
        const [x0, , z0] = F.p(u, 0, v + (j < 2 ? 1.3 : 1));
        const [x1, , z1] = F.p(u + seats * 0.66, 0, v + (j < 2 ? 1.3 : 1));
        K.B.fans.push({ x0, z: z0, x1, z1, y: F.y + y + 0.02 });
        u += seats * 0.66 + R.range(0.2, 1.9);
      }
    }
  }
  /* the back of it, and what holds the suites up */
  F.box('dhPlaster', 0, -0.6, 23.4, L, 14.8, 34, { name: 'suites' });
  F.box('dhWhite', -1.2, 14.8, 21.8, L + 1.2, 15.4, 35, { name: 'suites' });
  F.box('dhPlaster', 0, 15.4, 24.2, L, 21.6, 34, { name: 'suites' });
  F.box('dhWhite', -1.2, 21.6, 21.6, L + 1.2, 22.5, 35.2, { name: 'suites' });
  F.box('dhRed', -1.24, 21.85, 21.5, L + 1.24, 22.2, 21.62, { solid: false });
  for (let k = 0; k < 10; k += 1) {
    const u = ((k + 0.5) * L) / 10;
    F.box(k % 4 === 2 ? 'dhWindow' : 'dhWindowLit', u - 3.7, 16.3, 24.06, u + 3.7, 19.6, 24.2, { solid: false });
    F.box('dhFrame', u - 0.07, 16.3, 23.98, u + 0.07, 19.6, 24.08, { solid: false });
    F.box('dhFrame', u - 4.4, 15.4, 23.9, u - 4.1, 21.6, 24.2, { solid: false });
  }
  F.box('dhIron', L / 2 - 17.4, 22.5, 22.6, L / 2 + 17.4, 27.6, 23.2, { name: 'name board' });
  F.print('v-', 22.6, L / 2, 25.05, 33.6, 4.4, 'ring');
  for (const u of [3, 24, 44, 64, L - 3]) {
    F.box('dhIron', u - 1.4, 22.5, 21.9, u + 1.4, 23.4, 22.2, { solid: false });
    F.box('dhWindowLit', u - 1.3, 22.6, 21.82, u + 1.3, 23.3, 21.9, { solid: false });
  }
  /* the flagman's nest over the wall */
  const N = K.at(27.6, -77.6, 21.6, -64.0);
  N.box('dhWhite', -1.6, 3.4, -1.4, 1.3, 3.6, 1.4, { name: 'flag stand', foot: true });
  for (const v of [-1.3, 1.3]) {
    N.box('dhMetal', -1.6, -0.3, v - 0.06, -1.48, 3.4, v + 0.06, { name: 'flag stand' });
    N.bar('dhWhite', [-1.5, 4.6, v], [1.2, 4.6, v], 0.04);
  }
  N.bar('dhWhite', [1.2, 4.6, -1.3], [1.2, 4.6, 1.3], 0.04);
  N.box('dhRed', 1.2, 3.5, -1.3, 1.26, 4.5, 1.3, { solid: false });
  const p = N.p(-0.2, 3.6, 0);
  K.person(p[0], p[1], p[2], true);
}

/* The two halls behind it, the office with the blue roof outside the big
 * bank, and the sheds of the pits. */
function halls(K) {
  const hall = (x, z, tx, tz, L, W, H, wall, roof, name) => {
    const F = K.at(x, z, tx, tz);
    const m = F.p(L / 2, 0, W / 2);
    K.take(m[0] - 9, m[2] - 9, m[0] + 9, m[2] + 9);
    F.box(wall, 0, -0.8, 0, L, H, W, { name, top: roof });
    F.box(roof, -0.4, H, -0.4, L + 0.4, H + 0.5, W + 0.4, { name });
    const n = Math.floor(L / 4);
    for (let k = 0; k < n; k += 1) {
      const u = ((k + 0.5) * L) / n;
      F.window('v-', 0, u, 1.0, 2.2, 1.5, { m: k % 3 ? 'dhWindowLit' : 'dhWindow' });
      F.window('v+', W, u, 1.0, 2.2, 1.5);
    }
    F.box('dhRed', -0.05, H * 0.72, -0.05, L + 0.05, H * 0.72 + 0.35, W + 0.05, { solid: false });
  };
  hall(11.0, -155.6, 43.0, -141.4, 35, 13, 5.2, 'dhPlaster', 'dhConcrete', 'hall');
  hall(87.0, -123.6, 118.0, -110.0, 34, 13, 5.2, 'dhPlaster', 'dhConcrete', 'hall');
  hall(143.6, 78.0, 154.4, 52.4, 27, 11.6, 4.8, 'dhPlaster', 'dhTileBlue', 'office');
  hall(139.0, 90.0, 148.0, 93.6, 9, 6, 3, 'dhWhite', 'dhConcrete', 'office');
  hall(-112.4, -120.0, -99.0, -124.8, 14, 8, 3.6, 'dhWhite', 'dhTileBlue', 'tech shed');
  /* where the lap is called from: a tower on the infield's edge */
}

/* THE ISLAND the last right hander goes round: a wall of tyres and barrels,
 * and a tower of boards with the score on it. */
function island(K) {
  const ring = [-20.8, 22.4, -8.4, 26.8, -12.0, 37.2, -24.8, 32.4, -20.8, 22.4];
  K.line({ kind: 'tyres', at: ring, high: 3, name: 'island' });
  const F = K.at(-16.8, 29.6, -4.0, 34.4);
  for (const [u, v] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
    F.box('dhMetal', u - 0.09, -0.3, v - 0.09, u + 0.09, 9.2, v + 0.09, { name: 'score tower' });
  }
  for (let q = 0; q < 3; q += 1) {
    const y = 3 + q * 2.1;
    F.box(['dhIron', 'dhRed', 'dhIron'][q], -1.75, y, -1.75, 1.75, y + 1.9, 1.75, { name: 'score tower', foot: true });
    for (const [w, off] of [['u-', -1.75], ['u+', 1.75], ['v-', -1.75], ['v+', 1.75]]) {
      F.print(w, off, 0, y + 0.95, 3.3, 1.3, ['fly', 'ringS', 'tengu'][q]);
    }
  }
  F.box('dhWindowLit', -1.5, 9.2, -1.5, 1.5, 9.5, 1.5, { solid: false });
  for (const [x, z] of [[-20.8, 22.4], [-8.4, 26.8], [-12.0, 37.2], [-24.8, 32.4]]) {
    const Q = K.at(x, z, x + 1, z);
    Q.box('dhRed', -0.42, -0.1, -0.42, 0.42, 1.0, 0.42, { name: 'barrel' });
    Q.box('dhWhite', -0.44, 0.34, -0.44, 0.44, 0.66, 0.44, { solid: false });
  }
}

/*
 * THE MIDDLE, where the teams are: a paddock on newer tar inside the small
 * oval, two rows of awnings with a car under each and the lorries they came in
 * between them, a road down the middle, a mast of lamps over it all, a tower
 * the judges sit in, and on the far side of the flat the next pairs in their
 * lanes. Nothing of it is nearer the lap than thirteen metres, and what is
 * nearest is a low wall.
 */
const TEAMS = ['dhRed', 'dhShutterBlue', 'dhYellow', 'dhTeal', 'dhWhite', 'dhPurple', 'dhOrange'];
const COATS = [0xd23c3a, 0xf4f0e6, 0x2a6fd0, 0xf2c43a, 0x2aa49a, 0xe86aa0, 0x26242e];
function infield(K) {
  const { R, G } = K;
  const boards = ['fly', 'tengu', 'stripe', 'okami', 'fly', 'raiko', 'wave', 'shiden'];
  for (const at of [[30, 4, 30, 24], [30, 28.4, 30, 48, 38.6, 57.4], [43, 58.6, 66.4, 56.6, 73.4, 43]]) {
    K.line({ kind: 'concrete', at, high: 0.86, colour: 0xf6f4ee, prints: boards, each: 4.9, band: [0.12, 0.76], name: 'paddock wall' });
  }
  const team = (x, z, way, k) => {
    const L = 6.4;
    const W = 5.2;
    const F = K.tent(way > 0 ? x : x + L, way > 0 ? z : z + W, x + (way > 0 ? 9 : -9), way > 0 ? z : z + W, {
      l: L, w: W, m: TEAMS[k % 7], trim: k % 2 ? 'dhWhite' : 'dhIron', high: 2.7,
    });
    /* the back of it is a wall with a name on, and the car looks out */
    F.box('dhIron', L - 0.1, 0, 0.1, L, 2.4, W - 0.1, { name: 'awning', foot: true });
    F.print('u-', L - 0.1, W / 2, 1.5, 4, 1, ['tengu', 'shiden', 'raiko', 'okami'][k % 4]);
    const c = F.p(2.5, 0, W / 2);
    K.car(c[0], c[2], -F.hx, -F.hz, 'coupe', COATS[k % 7]);
    /* tyres by the post, a chest of tools, and who looks after it */
    const t = [F.p(-0.5, 0, 0.5), F.p(-0.5, 0, 1.9)];
    K.line({ kind: 'tyres', at: [t[0][0], t[0][2], t[1][0], t[1][2]], high: 1.2, name: 'tyres' });
    F.box(k % 2 ? 'dhRed' : 'dhShutterBlue', L - 0.8, 0, 0.5, L - 0.2, 1.0, 1.7, { name: 'tool chest' });
    for (let q = 0; q < 3; q += 1) {
      const p = F.p(R.range(-1.6, 4.6), 0, q ? W + R.range(0.2, 0.7) : R.range(-0.6, -0.2));
      K.person(p[0], G.floor(p[0], p[2]), p[2], false);
    }
    const g = F.p(2.2, 2.4, W / 2);
    K.B.glow.push({ x: g[0], y: g[1], z: g[2], r: 5.2, hex: 0xffe2b0, k: 0.55, cone: false });
  };
  [6, 13.6, 21.2, 31, 38.6].forEach((z, k) => team(35.4, z, 1, k));
  [5, 12.6, 21.4, 29, 36.6].forEach((z, k) => team(64.6, z, 1, k + 5));
  [[7.6, 'tengu', 'dhWhite', 'dhRed'], [12.4, 'okami', 'dhShutterBlue', 'dhWhite'], [20, 'shiden', 'dhWhite', 'dhYellow'], [31.6, 'fly', 'dhRed', 'dhWhite'], [36.4, 'raiko', 'dhWhite', 'dhTeal'], [44, 'fly', 'dhPurple', 'dhWhite']].forEach(([z, print, m, cab]) => {
    K.lorry(46.4, z, 60, z, { m, cab, print, l: 9.6 });
  });
  /* the mast in the middle of it: a rack of lamps to each side */
  const mast = K.at(52, 26, 53, 26);
  K.B.post('dhMetal', 52, 26, mast.y - 0.5, mast.y + 25, 0.26, { name: 'light mast' });
  mast.box('dhConcrete', -0.7, -0.2, -0.7, 0.7, 0.7, 0.7, { name: 'light mast' });
  for (const g of [1, -1]) {
    for (const y of [22.6, 23.8]) {
      mast.box('dhIron', 0.3 * g - 0.15, y - 0.4, -2.4, 0.3 * g + 0.15, y + 0.42, 2.4, { solid: false, foot: true });
      mast.box('dhWindowLit', 0.5 * g - 0.05, y - 0.32, -2.3, 0.5 * g + 0.05, y + 0.36, 2.3, { solid: false, foot: true });
    }
    K.B.glow.push({ x: 52 + g * 12, y: mast.y + 24, z: 26 + g * 6, r: 25, hex: FLOOD, k: 0.34, cone: false });
  }
  /* a row of flags where the road comes in */
  [[56, -3], [66, -3], [28.6, 2], [28.6, 50]].forEach(([x, z], k) => K.flag(x, z, 6.4, ['dhRed', 'dhYellow', 'dhShutterBlue', 'dhRed'][k]));

  /* THE JUDGES: a tower of scaffold with a deck and an awning on it, in the
   * middle of the west half, from where both banks can be seen */
  const J = K.at(-22, -31, -40, -62);
  for (const [u, v] of [[-2.4, -3], [2.4, -3], [-2.4, 3], [2.4, 3]]) {
    J.box('dhMetal', u - 0.08, -0.3, v - 0.08, u + 0.08, 7.6, v + 0.08, { name: 'judges' });
  }
  for (const v of [-3, 3]) {
    J.bar('dhMetal', [-2.4, 0.2, v], [2.4, 3.6, v], 0.05);
    J.bar('dhMetal', [2.4, 0.2, v], [-2.4, 3.6, v], 0.05);
  }
  J.box('dhTimber', -2.7, 3.7, -3.3, 2.7, 3.95, 3.3, { name: 'judges', foot: true });
  J.box('dhRed', 2.62, 3.95, -3.3, 2.74, 5.05, 3.3, { name: 'judges', foot: true });
  J.print('u+', 2.74, 0, 4.5, 4, 1, 'fly');
  J.box('dhIron', -2.74, 3.95, -3.3, -2.62, 5.05, 3.3, { name: 'judges', foot: true });
  J.print('u-', -2.74, 0, 4.5, 4, 1, 'wave');
  J.roof('hip', 'dhWhite', -2.7, -3.3, 2.7, 3.3, 7.5, 1.1, { over: 0.3, name: 'judges' });
  J.box('dhWindowLit', -0.3, 7.3, -1.6, 0.3, 7.42, 1.6, { solid: false, foot: true });
  for (const v of [-2, 0, 2]) {
    const p = J.p(1.6, 3.95, v);
    K.person(p[0], p[1], p[2], false);
  }
  const jg = J.p(0, 6, 0);
  K.B.glow.push({ x: jg[0], y: jg[1], z: jg[2], r: 8, hex: 0xffe2b0, k: 0.5, cone: false });
  K.take(-29, -38, -15, -24);
  K.line({ kind: 'tyres', at: [-29, -38, -19, -40.6, -14, -34], high: 1.2, name: 'tyres' });

  /* THE NEXT PAIRS, two abreast, noses to the start, a marshal at the head
   * of them and their people along the barrier */
  const [hx, hz] = [0.955, 0.297];
  for (let k = 0; k < 5; k += 1) {
    for (const g of [0, 1]) {
      const x = -36 - k * 8.6 - g * 1.6;
      const z = 55.8 - k * 2.68 + (g ? 3 : -3);
      K.car(x, z, hx, hz, 'coupe', COATS[(k * 2 + g + 1) % 7]);
      if ((k + g) % 2) {
        const p = [x - 0.6, z + (g ? 1.9 : -1.9)];
        K.person(p[0], G.floor(p[0], p[1]), p[1], false);
      }
    }
  }
  K.line({ kind: 'concrete', at: [-86, 31.8, -46, 44.2], high: 0.86, colour: 0xf6f4ee, prints: boards, each: 5.2, band: [0.12, 0.76], name: 'paddock wall' });
  for (let k = 0; k < 14; k += 1) {
    const t = R.next();
    const [x, z] = [-84 + 36 * t, 33.6 + 11.2 * t + R.range(0, 0.9)];
    if (K.free(x, z, 0.3)) {
      K.person(x, G.floor(x, z), z, R.chance(0.3));
    }
  }
  K.B.glow.push({ x: -58, y: mast.y + 20, z: 48, r: 22, hex: FLOOD, k: 0.26, cone: false });
}

/* The arch over the straight in front of the stand, which a quad goes
 * under. */
function arch(K) {
  const F = K.lap(334, 0);
  for (const v of [-8.4, 8.4]) {
    F.truss('dhMetal', [0, -0.2, v], [0, 6.4, v], 0.5);
    F.solid(-0.3, -0.2, v - 0.3, 0.3, 6.4, v + 0.3, 'arch', 'wall');
  }
  F.box('dhIron', -0.32, 5.6, -8.7, 0.32, 7.5, 8.7, { name: 'arch', foot: true });
  F.print('u-', -0.32, 0, 6.55, 14.6, 1.6, 'one');
  F.print('u+', 0.32, 0, 6.55, 14.6, 1.6, 'one');
  K.gap(F, 0, 0, 13, 0.4, 5.3, 'Through the arch');
}

/* The hot pits, on the end of the big oval that nobody drives: a row of tents
 * with a car under each, and the lorries they came in outside the wall. */
function pits(K) {
  const { R } = K;
  const T = [-134.8, -58.0, -137.6, -42.0, -137.6, -25.6, -132.8, -10.0, -124.0, 4.0, -111.6, 18.0];
  for (let k = 0; k < T.length; k += 2) {
    const [x, z] = [T[k], T[k + 1]];
    const F = K.at(x, z, -96.0, -16.0);
    const hue = ['dhRed', 'dhWhite', 'dhShutterBlue', 'dhYellow', 'dhWhite', 'dhTeal'][k / 2];
    for (const [u, v] of [[-2.8, -2.6], [2.8, -2.6], [-2.8, 2.6], [2.8, 2.6]]) {
      const p = F.p(u, 0, v);
      const y = K.G.floor(p[0], p[2]) - F.y;
      F.box('dhMetal', u - 0.04, y - 0.1, v - 0.04, u + 0.04, 2.7, v + 0.04, { name: 'tent' });
    }
    F.roof('hip', hue, -2.9, -2.7, 2.9, 2.7, 2.6, 1.1, { over: 0.1 });
    K.car(x, z, F.hx, F.hz, 'coupe', [0xd23c3a, 0xf4f0e6, 0x2a6fd0, 0xf2c43a, 0x2aa49a, 0x26242e][k / 2]);
    for (let q = 0; q < 3; q += 1) {
      const p = F.p(R.range(2.4, 4.4), 0, R.range(-3, 3));
      K.person(p[0], K.G.floor(p[0], p[2]), p[2], false);
    }
    const g = F.p(0, 2.4, 0);
    K.B.glow.push({ x: g[0], y: g[1], z: g[2], r: 4.6, hex: FLOOD, k: 0.6, cone: false });
  }
  const V = [[-171.0, 11.0, -164.4, 27.0], [-164.4, 8.0, -158.4, 23.0], [-156.4, 11.0, -160.0, 27.0], [-149.0, 17.0, -153.0, 32.0], [-178.0, -30.0, -177.2, -15.0], [-172.0, -30.0, -171.2, -15.0], [-164.0, -123.0, -138.0, -140.0], [-78.0, -156.0, -62.0, -150.0], [-70.0, -162.0, -54.0, -155.6], [188.0, 104.0, 182.0, 118.0]];
  V.forEach(([x, z, tx, tz], k) => {
    const F = K.at(x, z, tx, tz);
    const m = ['dhRed', 'dhShutterBlue', 'dhWhite', 'dhTeal', 'dhNavy', 'dhWhite', 'dhYellow', 'dhWhite', 'dhPurple', 'dhWhite'][k];
    F.box(m, 0, 1.05, -1.28, 12.6, 3.95, 1.28, { name: 'lorry', foot: true });
    F.box('dhWhite', 1, 2.0, -1.3, 11.6, 2.5, 1.3, { solid: false });
    F.box('dhIron', 0.4, 0.35, -1.1, 12.4, 1.05, 1.1, { name: 'lorry', foot: true });
    F.box('dhWhite', 13.1, 0.5, -1.2, 15.4, 3.1, 1.2, { name: 'lorry', foot: true });
    F.box('dhWindow', 15.3, 1.8, -1.05, 15.44, 2.7, 1.05, { solid: false });
    for (const u of [1.6, 2.9, 11.2, 14.4]) {
      F.box('dhIron', u - 0.5, 0, -1.24, u + 0.5, 1.0, 1.24, { solid: false });
    }
  });
}

/* What the judges look for: a bendy board at each place a nose has to go. */
function clips(K, half) {
  for (const [s, side] of [[214, 0], [248, 0], [452, 0], [500, 0], [598, 1], [626, 1], [684, 0]]) {
    const F = K.lap(s, (side ? 1 : -1) * (half(s) + 0.7));
    F.box('dhOrange', -0.05, 0, -0.2, 0.05, 1.5, 0.2, { solid: false });
    F.box('dhWhite', -0.06, 0.95, -0.21, 0.06, 1.2, 0.21, { solid: false });
    F.box('dhIron', -0.3, 0, -0.3, 0.3, 0.07, 0.3, { solid: false });
  }
}

/* Whoever came by car. */
function lots(K) {
  for (const [a, b, c, d] of [[138.0, -88.0, 130.0, -58.0], [148.0, -91.0, 139.0, -54.0], [62.4, -158.0, 106.0, -140.0], [70.0, -174.0, 122.0, -153.0], [18.0, -178.0, 56.0, -162.0], [222.0, -58.0, 220.0, 10.0], [236.0, -58.0, 234.0, 10.0], [150.0, 114.0, 142.0, 138.0]]) {
    const l = Math.sqrt((c - a) * (c - a) + (d - b) * (d - b));
    K.row(a, b, c, d, -(d - b) / l, (c - a) / l, 2.8, 0.72);
  }
}

/* THE MOUNTAINS north of the city, a mile high and six miles off, as they are
 * from the seats: (../venuenight.js peaksMesh). */
function peaks(B, R) {
  const range = (from, to, far, low, high, hue, shade, foot) => {
    const crest = [];
    /* no two tops as far from each other as the next two */
    const ways = [from];
    while (ways[ways.length - 1] < to) {
      ways.push(ways[ways.length - 1] + R.range(0.018, 0.075));
    }
    const n = ways.length - 1;
    let h = 0.6;
    for (let k = 0; k <= n; k += 1) {
      /* the long rise and fall of the range, and a top or a saddle on it */
      h += R.range(-0.2, 0.2);
      h = h < 0.25 ? 0.36 : (h > 0.9 ? 0.78 : h);
      const top = k % 2 ? R.range(0.02, 0.2) : -R.range(0.02, 0.16);
      const ends = Math.min(1, (3 * k) / n, (3 * (n - k)) / n);
      crest.push([ways[k], (low + (high - low) * (h + top)) * (0.3 + 0.7 * ends)]);
    }
    B.peaks.push({ crest, far, hue, shade, foot });
  };
  B.peaks = [];
  /* nought is east and a quarter turn less than that is north */
  range(-3.05, -0.2, 880, 84, 196, 0x8a72b0, 0x5a50a0, 0xb48ab4);
  range(-2.8, -0.42, 830, 34, 78, 0x6a5a9c, 0x443e84, 0x8c74a8);
}
