/*
 * dhkaiser.js: KAISERHANG, what a person has to say about the track that
 * dhkaiser.data.js measures and dhkaiser.place.js furnishes: what each
 * stretch of it is made of, what was built on it after the survey, who
 * stands where.
 *
 * An Austrian one, ridden as an evening race: out of a larch hut and straight
 * off the edge, through wet black spruce from one forest road to the next, a
 * leap up over a gully under the gondola, thirteen bends on a mat of roots;
 * then out on to an open ski run with the last sun lying across it, and down
 * into a stadium with its lamps lit.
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

import data from './dhkaiser.data.js';
import surveyed from './dhkaiser.place.js';
import flights from './dhkaiser.run.js';
import { gable } from './gable.js';

const left = ([x, z]) => [z, -x];
const back = ([x, z]) => [-x, -z];
const spot = (x, z, way, u, v) => [x + way[0] * u + way[1] * v, z + way[1] * u - way[0] * v];
const unit = (x, z) => {
  const l = Math.sqrt(x * x + z * z) || 1;
  return [x / l, z / l];
};

/* The maps' own list, with the drag lift that stood here in the race's year:
 * its four towers were surveyed and its rope was not. The floodlights are
 * built below, with their lamps lit, all but the one that stands in front of
 * the arch from wherever it is looked at. */
const LAMPS = surveyed.towers.filter((t) => t[0] === 2 && t[2] !== -4690).map(([, , x, z]) => [x / 10, z / 10]);
const place = {
  ...surveyed,
  towers: surveyed.towers.filter((t) => t[0] !== 2),
  lifts: [...surveyed.lifts, [2, 4790, 6120, 4020, 5470, 2690, 4370, 2040, 3830]],
};

/* A box on to a list of triangles, its six faces turned outward: what the
 * people far off are made of. `way` is along w. `lean` leaves out what nobody
 * can see of somebody in a stand: their back, and what they have under. */
function block(pos, x, y, z, way, w, h, d, lean = false, lid = true) {
  const P = (u, v, t) => {
    const [a, b] = spot(x, z, way, u * w / 2, v * d / 2);
    return [a, y + t * h, b];
  };
  const quad = (a, b, c, e) => pos.push(...a, ...b, ...c, ...a, ...c, ...e);
  if (!lean) {
    quad(P(-1, -1, 0), P(1, -1, 0), P(1, -1, 1), P(-1, -1, 1));
  }
  quad(P(1, 1, 0), P(-1, 1, 0), P(-1, 1, 1), P(1, 1, 1));
  quad(P(1, -1, 0), P(1, 1, 0), P(1, 1, 1), P(1, -1, 1));
  quad(P(-1, 1, 0), P(-1, -1, 0), P(-1, -1, 1), P(-1, 1, 1));
  if (!lean || lid) {
    quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
  }
}

/* A CROWD TOO FAR OFF TO HAVE FACES: `at` is [x, y, z, way] each, way across
 * them. Legs, a shirt, a head, and arms up where they feel like it, all of
 * one colour in one piece, so that a full stand costs a handful of draws. */
const SHIRTS = ['dhRed', 'dhWhite', 'dhOrange', 'dhTeal', 'dhYellow', 'dhRed', 'dhNavy', 'dhShutterBlue', 'dhWhite', 'dhLime'];
function mob(B, R, at, lean = false) {
  const lots = {};
  const lot = (m) => {
    lots[m] = lots[m] || [];
    return lots[m];
  };
  for (const [x, y, z, way] of at) {
    const m = R.pick(SHIRTS);
    const tall = R.range(0.92, 1.06);
    block(lot(R.chance(0.6) ? 'dhIron' : 'dhShutterBlue'), x, y, z, way, 0.34, 0.8 * tall, 0.22, lean, false);
    block(lot(m), x, y + 0.78 * tall, z, way, 0.46, 0.66 * tall, 0.27, lean);
    block(lot('dhSkin'), x, y + 1.46 * tall, z, way, 0.2, 0.24, 0.2, lean, false);
    if (R.chance(0.4)) {
      for (const u of [0.27, -0.27]) {
        const [a, b] = spot(x, z, way, u, 0);
        block(lot(m), a, y + 1.3 * tall, b, way, 0.1, 0.52, 0.12, lean, false);
      }
    } else {
      block(lot(R.pick(['dhBark', 'dhIron', 'dhCedar', 'dhRed', 'dhWhite'])), x, y + 1.66 * tall, z, way, 0.23, 0.1, 0.24, lean);
    }
  }
  for (const [m, pos] of Object.entries(lots)) {
    B.raw(m, pos);
  }
}

/* A FLOODLIGHT, lit: a steel mast, a rack of eight lamps leaned over what it
 * lights, a box at its foot. `to` is a unit step the way it shines. */
function flood(B, K, x, z, to, h = 20, { n = 4, rows = 2 } = {}) {
  const y = K.ground.land(x, z);
  const across = left(to);
  B.cap('dhMetal', [x, y - 0.6, z], [x, y + h, z], 0.2, { name: 'floodlight', rTop: 0.12, seg: 8 });
  B.slab('dhConcrete', x, y - 0.5, z, to, 0.9, 1, 0.9, { name: 'floodlight' });
  const wide = n * 0.86;
  for (let r = 0; r < rows; r += 1) {
    const f = spot(x, z, to, 0.22 - r * 0.2, 0);
    const up = y + h - 0.2 + r * 0.78;
    B.slab('dhIron', f[0], up, f[1], across, wide, 0.7, 0.26, { name: 'floodlight' });
    for (let k = 0; k < n; k += 1) {
      const c = spot(f[0] + to[0] * 0.15, f[1] + to[1] * 0.15, across, (k - (n - 1) / 2) * 0.86, 0);
      B.slab('dhWindowLit', c[0], up + 0.07, c[1], across, 0.7, 0.56, 0.08, { solid: false });
    }
  }
  B.clearing(x, z, 2);
}

/* A FLAG of three level bands on a pole, out on the wind. */
function flag(B, x, z, y, h, wind, bands = ['dhRed', 'dhWhite', 'dhRed'], w = 1.9, tall = 1.25) {
  B.post('dhWhite', x, z, y - 0.3, y + h, 0.035, { name: 'flag' });
  const [ax, az] = wind;
  const n = 5;
  bands.forEach((m, i) => {
    const pos = [];
    const at = (k, up) => {
      const u = (w * k) / n;
      const v = [0, 0.1, 0.02, -0.1, -0.03, 0.08][k];
      return [x + ax * u + az * v, y + h - 0.08 - (tall * (i + up)) / 3 - 0.05 * k, z + az * u - ax * v];
    };
    for (let k = 0; k < n; k += 1) {
      const [a, b, c, d] = [at(k, 1), at(k + 1, 1), at(k + 1, 0), at(k, 0)];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d, ...b, ...a, ...c, ...c, ...a, ...d);
    }
    B.raw(m, pos);
  });
}

/* A HOUSE OF THE TOWN: white below, dark larch above, a big quiet roof and a
 * balcony of flowers on the end that looks the way `way` points, somebody
 * home behind most of its windows. */
function inn(B, K, x, z, way, len = 14, wide = 11, floors = 2, { wall = 'dhCedarDark', base = 'dhPlaster', roof = 'dhTileGrey', bloom = 'dhRed' } = {}) {
  const { R } = K;
  const g = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].map(([u, v]) => K.ground.land(...spot(x, z, way, (u * len) / 2, (v * wide) / 2)));
  const lo = Math.min(...g);
  const y = Math.max(...g) + 0.3;
  const top = y + 2.8 * floors;
  const mid = y + 2.8 * (floors - 1);
  B.slab(base, x, lo - 0.8, z, way, len, mid - lo + 0.8, wide, { name: 'house' });
  B.slab(wall, x, mid, z, way, len + 0.24, top - mid + 0.1, wide + 0.24, { name: 'house' });
  gable(B, roof, wall, [x, z], way, len + 2.6, wide + 2.8, top + 0.1, 0.44, 0.26, 1.2);
  const c = spot(x, z, way, len * 0.15, wide * 0.18);
  B.slab('dhStone', c[0], top, c[1], way, 0.9, wide * 0.22 + 1.8, 0.8, { name: 'chimney' });
  const across = left(way);
  const b = spot(x, z, way, len / 2 + 0.7, 0);
  B.slab('dhTimberDark', b[0], mid - 0.05, b[1], across, wide * 0.92, 0.15, 1.2, { name: 'balcony' });
  const r = spot(x, z, way, len / 2 + 1.25, 0);
  B.slab('dhCedar', r[0], mid + 0.1, r[1], across, wide * 0.92, 0.8, 0.08, { name: 'balcony' });
  B.slab(bloom, r[0], mid + 0.78, r[1], across, wide * 0.88, 0.26, 0.26, { solid: false });
  const pane = (face, p, v) => B.panes.push({
    m: R.chance(0.62) ? 'dhWindowLit' : 'dhWindow', f: { face, c: p }, d: 0.17, u0: -0.5, u1: 0.5, y0: v, y1: v + 1.15, bare: { trim: 'dhFrame', shutter: R.chance(0.5) ? 'dhShutter' : 'dhNorenRed', built: false },
  });
  for (let f = 0; f < floors; f += 1) {
    for (const e of [1, -1]) {
      for (let v = -wide / 2 + 1.7; v < wide / 2 - 1; v += 2.6) {
        pane(e > 0 ? way : back(way), spot(x, z, way, (e * len) / 2, v), y + 0.95 + f * 2.8);
      }
      for (let u = -len / 2 + 1.8; u < len / 2 - 1; u += 3) {
        pane(e > 0 ? across : back(across), spot(x, z, way, u, (e * wide) / 2), y + 0.95 + f * 2.8);
      }
    }
  }
  B.clearing(x, z, Math.max(len, wide) * 0.75);
}

/* LOGS, stacked where a forest road is wide enough to load them. */
function logs(B, K, s, d, l, rows = 3) {
  const p = K.at(s, d);
  const way = [p.hx, p.hz];
  for (let r = 0; r < rows; r += 1) {
    for (let k = 0; k <= rows - r; k += 1) {
      const v = (k - (rows - r) / 2) * 0.6;
      const [a, b] = [spot(p.x, p.z, way, -l / 2, v), spot(p.x, p.z, way, l / 2, v)];
      B.cap(r % 2 ? 'dhBark' : 'dhCedar', [a[0], K.ground.land(...a) + 0.26 + r * 0.5, a[1]], [b[0], K.ground.land(...b) + 0.26 + r * 0.5, b[1]], 0.29, { name: 'logs', seg: 8 });
    }
  }
  B.clearing(p.x, p.z, l * 0.6);
}

/* A SNOW GUN put by for the summer beside the piste. */
function gun(B, K, s, d) {
  const p = K.at(s, d);
  const y = K.ground.land(p.x, p.z);
  const w = [p.hx, p.hz];
  B.post('dhMetal', p.x, p.z, y - 0.5, y + 2.9, 0.1, { name: 'snow gun' });
  B.cap('dhYellow', [p.x, y - 0.1, p.z], [p.x, y + 1.4, p.z], 0.28, { name: 'snow gun', seg: 9 });
  B.cap('dhWhite', [p.x - w[0] * 0.5, y + 3.0, p.z - w[1] * 0.5], [p.x + w[0] * 0.5, y + 3.35, p.z + w[1] * 0.5], 0.42, { name: 'snow gun', seg: 10 });
  B.dress(() => B.cyl('dhIron', [p.x + w[0] * 0.78, y + 3.42, p.z + w[1] * 0.78], [p.x + w[0] * 1.0, y + 3.52, p.z + w[1] * 1.0], 0.44, 12));
  B.clearing(p.x, p.z, 1.4);
}

/* A STRING OF BULBS from a to b, hung in a curve and lit. */
function bulbs(B, a, b, sag = 1, step = 1.5) {
  B.wire('dhWire', a, b, sag / 2, 0.02);
  const l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[2] - a[2]) * (b[2] - a[2]));
  const pos = [];
  for (let u = step / 2; u < l; u += step) {
    const t = u / l;
    block(pos, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 2 * t * (1 - t) - 0.2, a[2] + (b[2] - a[2]) * t, [1, 0], 0.13, 0.18, 0.13);
  }
  B.raw('dhWindowLit', pos);
}

/* THE LIMESTONE WALL over the far side of the valley, with the last of the
 * sun on it: not peaks but one long battlement, sheer to the south, its top
 * broken into blocks, two horns at the left of it, and pale screes under it.
 * [along, how high of 1], from its left. It stands nearer than it does and as
 * much smaller, so that it takes the piece of sky it takes in life. */
const SKYLINE = [[-2.2, 0], [-1.95, 0.24], [-1.7, 0.36], [-1.5, 0.32], [-1.34, 0.5], [-1.22, 0.47], [-1.12, 0.66], [-1.05, 0.88], [-1.0, 0.8], [-0.94, 0.62], [-0.88, 0.74], [-0.83, 0.93], [-0.78, 0.84], [-0.72, 0.68], [-0.64, 0.72], [-0.6, 0.9], [-0.46, 0.95], [-0.4, 0.89], [-0.34, 0.99], [-0.2, 1.0], [-0.14, 0.92], [-0.06, 0.94], [0.04, 0.985], [0.16, 0.93], [0.21, 0.84], [0.28, 0.88], [0.44, 0.9], [0.5, 0.8], [0.56, 0.66], [0.62, 0.74], [0.78, 0.76], [0.86, 0.62], [0.94, 0.5], [1.08, 0.58], [1.2, 0.46], [1.36, 0.36], [1.6, 0.42], [1.85, 0.26], [2.2, 0]];
function massif(B, K) {
  const { R } = K;
  const eye = K.at(0, 0);
  const aim = unit(-0.4, -0.916);
  const across = left(aim);
  const far = 6400;
  const c = [eye.x + aim[0] * far, eye.z + aim[1] * far];
  const span = 2050;
  const foot = -300;
  const top = 1720;
  const tall = (u) => {
    let k = 0;
    while (k + 2 < SKYLINE.length && SKYLINE[k + 1][0] < u) {
      k += 1;
    }
    const [a, b] = [SKYLINE[k], SKYLINE[k + 1]];
    return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  };
  const cols = 132;
  /* how far up the wall each row is and how far out it stands: screes to the
   * middle, then nearly sheer, a ledge, and sheer again */
  const rows = [[0, 1], [0.22, 0.62], [0.42, 0.34], [0.53, 0.2], [0.68, 0.15], [0.74, 0.09], [0.88, 0.055], [1, 0]];
  const pts = rows.map(([t, o], j) => {
    const line = [];
    for (let i = 0; i <= cols; i += 1) {
      const u = -2.2 + (4.4 * i) / cols;
      const h = tall(u);
      const edge = j === 0 || j === rows.length - 1;
      const rib = [0.5, -0.35, 0.1, 0.45, -0.5, 0.2, -0.15][i % 7];
      const up = Math.max(0, h * (t + (edge ? 0 : R.range(-0.025, 0.025))));
      const out = o * 1700 * (0.4 + h * 0.6) + (edge ? 0 : rib * 48);
      const w = -(u * span) + (edge ? 0 : R.range(-8, 8));
      line.push([c[0] + across[0] * w - aim[0] * out, foot + (top - foot) * up, c[1] + across[1] * w - aim[1] * out, t]);
    }
    return line;
  });
  const lots = { dhPlasterPink: [], dhPlaster: [], dhStone: [], dhPineDeep: [] };
  const face = (a, b, d) => {
    const t = (a[3] + b[3] + d[3]) / 3 + R.range(-0.05, 0.05);
    const m = t < 0.24 ? 'dhPineDeep' : (t < 0.48 ? 'dhStone' : (R.chance(0.55) ? 'dhPlasterPink' : 'dhPlaster'));
    lots[m].push(...a.slice(0, 3), ...b.slice(0, 3), ...d.slice(0, 3));
  };
  for (let j = 0; j + 1 < rows.length; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const [a, b, d, e] = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
      if ((i + j) % 2) {
        face(a, b, d);
        face(a, d, e);
      } else {
        face(a, b, e);
        face(b, d, e);
      }
    }
  }
  /* near is measured to the box round the whole of it, so a pebble lies deep
   * under either end of the track: it is seen from all of it */
  for (const [x, z] of [[-1100, -900], [1100, 900]]) {
    lots.dhStone.push(x, foot, z, x + 1, foot, z, x, foot, z + 1);
  }
  for (const [m, pos] of Object.entries(lots)) {
    B.raws.push({ m, pos, chunk: 'np-massif', fine: false });
  }
}

/* The lips: of the kicker in the first woods, the jump under the cables,
 * the road on the piste, the last. */
const LIP = 1012.5;
const KICK = 369;
const EDGE = 1649;
const LAST = 2121;

/* The dug bends, by the bank the survey found round each. */
const BANKS = [
  [104, 124], [146, 169], [261, 276], [448, 476], [541, 558], [665, 691], [905, 917], [946, 964], [1180, 1191], [1192, 1235], [1236, 1286],
  [1345, 1361], [1361, 1374], [1379, 1408], [1434, 1452], [1490, 1529], [1563, 1578], [1709, 1724], [1739, 1756], [1759, 1774], [1872, 1887], [1892, 1911],
];

export const SPEC = {
  id: 'dhkaiser',
  name: 'Kaiserhang',
  doc: 'trk-0b92fbe8',
  card: { eye: [-420, 42, -583], at: [-484, 18, -606] },
  data,
  place,
  /* a hole starts where its leap does: a flight is written down a hand
   * before the lip */
  flights: flights.map(([a, b, h]) => [[KICK, LIP, EDGE, LAST].find((q) => a > q - 3 && a < q + 1) || a, b, h]),
  seed: 43,
  finish: 2146,

  ground: [
    { s0: -1, s1: 1.5, kind: 'wood', rough: 0.05 },
    { s0: 1.5, s1: 22, kind: 'hard', rough: 0.12 },
    { s0: 22, s1: 92, kind: 'dirt', rough: 0.4 },
    { s0: 92, s1: 99, kind: 'hard', rough: 0.12 },
    { s0: 99, s1: 123, kind: 'hard', rough: 0.2 },
    { s0: 123, s1: 288, kind: 'loam', hold: 0.95, rough: 0.7 },
    { s0: 288, s1: 338, kind: 'rock', hold: 0.97, rough: 0.8 },
    { s0: 338, s1: 427, kind: 'hard', hold: 1.03, rough: 0.18 },
    { s0: 427, s1: 522, kind: 'loam', hold: 0.97, rough: 0.6 },
    { s0: 522, s1: 529, kind: 'hard', rough: 0.12 },
    { s0: 529, s1: 566, kind: 'loam', hold: 1.06, rough: 0.5 },
    { s0: 566, s1: 574, kind: 'hard', rough: 0.12 },
    { s0: 574, s1: 612, kind: 'dirt', rough: 0.35 },
    { s0: 612, s1: 626, kind: 'hard', rough: 0.12 },
    { s0: 626, s1: 666, kind: 'hard', rough: 0.2 },
    { s0: 666, s1: 690, kind: 'dirt', hold: 1.12, rough: 0.3 },
    { s0: 690, s1: 787, kind: 'loam', hold: 0.97, rough: 0.6 },
    { s0: 787, s1: 832, kind: 'grass', hold: 1.0, rough: 0.25 },
    { s0: 832, s1: 876, kind: 'hard', hold: 1.08, rough: 0.05 },
    { s0: 876, s1: 940, kind: 'loam', hold: 1.0, rough: 0.5 },
    { s0: 940, s1: 949, kind: 'hard', rough: 0.05 },
    { s0: 949, s1: 1004, kind: 'hard', hold: 1.06, rough: 0.15 },
    { s0: 1004, s1: LIP, kind: 'wood', rough: 0.05 },
    { s0: LIP, s1: 1110, kind: 'hard', hold: 1.04, rough: 0.18 },
    { s0: 1110, s1: 1181, kind: 'loam', hold: 0.98, rough: 0.6 },
    { s0: 1181, s1: 1462, kind: 'loam', hold: 0.98, rough: 0.8 },
    { s0: 1462, s1: 1531, kind: 'dirt', hold: 1.05, rough: 0.3 },
    { s0: 1531, s1: 1641, kind: 'grass', rough: 0.15 },
    { s0: 1564, s1: 1580, kind: 'dirt', hold: 1.08, rough: 0.2 },
    { s0: 1641, s1: 1649, kind: 'hard', rough: 0.12 },
    { s0: EDGE, s1: 1682, kind: 'grass', rough: 0.15 },
    { s0: 1682, s1: 1776, kind: 'dirt', hold: 1.08, rough: 0.2 },
    { s0: 1776, s1: 1858, kind: 'hard', hold: 1.02, rough: 0.12 },
    { s0: 1858, s1: 1996, kind: 'dirt', hold: 1.06, rough: 0.2 },
    { s0: 1996, s1: 2112, kind: 'hard', hold: 1.05, rough: 0.1 },
    { s0: 2112, s1: LAST, kind: 'wood', rough: 0.05 },
    { s0: LAST, s1: 2170, kind: 'hard', hold: 1.05, rough: 0.08 },
    /* and wherever a bend was dug it has a bank thrown up round the outside
     * of it, packed by four days of wheels, which is what lets a bike be laid
     * over in wet ground that holds nothing between one and the next */
    ...BANKS.map(([s0, s1]) => ({ s0, s1, hold: 1.22, rough: 0.3 })),
  ],
  gaps: [
    /* the kicker that was dug across the trail at the edge of the ski run,
     * with the hill falling away behind it */
    { s0: KICK, s1: 373, lip: 0.3, ramp: 4, deep: 0.9, name: 'Slope kicker' },
    /* THE STEP UP under the cables: a timber ramp off the end of a run in
     * without a brake, a gully with water in it, and the far bank higher than
     * where the bike left. The survey only knew it filled in */
    { s0: LIP, s1: 1021, lip: 1.45, ramp: 7, deep: 3.0, name: 'Cable leap' },
    /* the far edge of the gravel road across the piste, which throws a bike
     * down the grass: a survey a metre apart rounds it off */
    { s0: EDGE, s1: 1652.5, lip: 0.45, ramp: 6, deep: 0.7, name: 'Road edge' },
    /* and the box that is only there for race week, on the brow of the bank
     * that goes down into the arena */
    { s0: LAST, s1: 2126, lip: 0.6, ramp: 6, deep: 1.3, name: 'Last leap' },
  ],
  decks: [
    { s0: 0, s1: 1.5, flat: 0 },
    { s0: 1004, s1: LIP, flat: 0 },
    { s0: 2113, s1: LAST, flat: 0 },
  ],
  zones: [
    { name: 'Straight down', s0: 20, s1: 44 },
    { name: 'Twin scoops', s0: 104, s1: 124 },
    { name: 'Rubble run', s0: 288, s1: 338 },
    { name: 'New road', s0: 612, s1: 640 },
    { name: 'Cable leap', s0: 1000, s1: 1034 },
    { name: 'Spruce maze', s0: 1181, s1: 1286 },
    { name: 'Wet roots', s0: 1346, s1: 1462 },
    { name: 'Golden slope', s0: 1532, s1: 1660 },
    { name: 'Long tilt', s0: 1776, s1: 1870 },
    { name: 'Under lights', s0: 1998, s1: 2146 },
  ],

  /* spruce and more spruce, a larch here and there at the top that has
   * begun to turn, ash and birch round the town */
  woods: (t, roll) => {
    if (t.y < 90) {
      return roll < 0.4 ? 'birch' : (roll < 0.7 ? 'beech' : 'spruce');
    }
    if (t.y > 440 && roll < 0.2) {
      return 'larch';
    }
    return roll < 0.95 ? 'spruce' : 'fir';
  },
  /* THE LAST HALF HOUR OF SUN, late in September: gold and nearly level
   * across the piste from the west, the woods already in blue shade, the
   * valley full of rose haze and the lamps on */
  sky: {
    sun: { color: 0xffb456, intensity: 4.2, at: [-64, 31, 27] },
    fill: { color: 0x8c96f0, intensity: 1.25, at: [46, 34, -26] },
    bounce: { color: 0xf09a6a, intensity: 0.42, at: [-12, -18, 26] },
    hemi: { sky: 0xc4c6f4, ground: 0xb89c8c, intensity: 1.85 },
    fog: { color: 0xd6a4b4, near: 1, far: 22 },
    sky: {
      top: 0x27459e, mid: 0xb08cc0, haze: 0xffb266, bands: 26,
      cloud: 0xffc79a, cloudOpacity: 0.92, cloudShade: 0x9a76b0, cloudShadeOpacity: 0.7,
    },
    hills: { far: 0xc08fae, near: 0x7a6496 },
    grade: { shadowTint: 0xbcbcf0, lightTint: 0xfff0d6, saturation: 1.12, lift: 0.008, vignette: 0.15, warmth: 0.035 },
    air: 0xffa850,
    mist: 0.14,
  },
  look: {
    grass: [0x6d9040, 0x97a044], dry: 0xc8a850,
    floor: [0x4e3a28, 0x465c30], moss: 0x688a3c,
    rock: [0x84868c, 0xa8a8a8],
    dirt: 0xaa9070, loose: 0xc8b08c, worn: 0x866a4c, loam: 0x5e4b38,
    stone: 0xa6a49e, slab: 0x8e9094, gravel: 0xbab2a2, tar: 0x62606c,
    wood: 0xb88a52,
    leaf: [0x2c5c44, 0x5c7c3e, 0x1a3c3a],
    flower: [0xf6d860, 0xc89ae0], flowers: 0.35,
    pebbles: [0x9c9c9a, 0x84868a, 0xb4b0a6, 0x74747a],
    boulder: 'dhStone',
    line: 1050, bare: 1250, snow: 2100, stones: 0.5, ruts: 1.2,
  },
  dressed: { wall: 'dhTimber', trim: 'dhTimberDark', post: 'dhCedar', roof: 'dhTimberDark', arch: 'dhRed', band: 'dhWhite' },
  stripes: [0xe03a34, 0xfaf6ee],
  cabins: ['dhRed', 'dhWhite'],
  pads: 'dhRed',
  tower: [13, 9.5],
  stony: 0.9,

  houses: { wall: 'dhCedarDark', base: 'dhPlaster', roof: 'dhTileGrey', trim: 'dhFrame', shutter: 'dhShutter' },
  house: {
    /* the hall the arena stand leans on, the glass station, the one at the
     * top, and the long bar beside the finish */
    0: { level: true, wall: 'dhWhite', base: 'dhConcrete', flat: 'dhConcreteDark', shutter: null },
    1: { level: true, wall: 'dhTileBlue', base: 'dhConcrete', flat: 'dhTileBlue', shutter: null },
    2: { level: true, wall: 'dhConcrete', base: 'dhConcrete', flat: 'dhTileGrey', shutter: null },
    3: { level: true, wall: 'dhCedar', base: 'dhPlaster', flat: 'dhTileGrey' },
    5: { roof: 'dhTileTerra' },
    7: { roof: 'dhTileTerra', shutter: 'dhNorenRed' },
    13: { wall: 'dhTimberDark', base: 'dhConcrete' },
    14: { wall: 'dhCedar', shutter: 'dhNorenRed' },
    16: { level: true, wall: 'dhConcrete', base: 'dhConcrete', flat: 'dhTileGrey', shutter: null },
  },

  vinyl: [
    [4, 20, 0], [90, 100, 1], [612, 624, -1], [990, 1002, 0], [1036, 1056, -1], [1545, 1563, -1], [1640, 1650, 0],
    [1862, 1870, -1], [2000, 2040, 0], [2050, 2110, 1], [2050, 2110, -1], [2128, 2159, 0],
  ],
  crowd: [
    [4, 22, 0, 0.26, 1], [84, 126, 0, 0.38, 2], [146, 170, 0, 0.26, 1], [288, 338, 0, 0.26, 1], [360, 382, 0, 0.22, 1],
    [450, 476, 0, 0.22, 1], [518, 560, 0, 0.22, 1], [604, 642, 0, 0.54, 2], [664, 692, 0, 0.26, 1], [806, 880, 0, 0.22, 1],
    [938, 966, 0, 0.26, 1], [992, 1060, 0, 0.59, 2], [1181, 1286, 0, 0.22, 1], [1310, 1330, 0, 0.19, 1], [1346, 1410, 0, 0.26, 1], [1434, 1464, 0, 0.26, 1],
    [1528, 1582, 0, 0.34, 2], [1630, 1662, 0, 0.34, 1], [1680, 1776, 0, 0.22, 1], [1776, 1850, 1, 0.09, 1], [1856, 1914, 0, 0.34, 2],
    [1936, 1996, 0, 0.26, 1], [1996, 2060, 0, 0.63, 2], [2060, 2126, 0, 0.72, 3], [2126, 2158, 0, 0.77, 3],
  ],
  /* what the diggers rolled out of the way in the rubble, and the stones of
   * the gully */
  boulders: [
    [290, 3.4, 0.7, 0.7], [294, -3.6, 0.9, 0.8], [299, 3.7, 0.9, 0.8], [304, -3.5, 0.7, 0.6], [309, 3.8, 1.1, 0.9], [314, -4.0, 1.0, 1.0],
    [320, 3.4, 0.6, 0.6], [325, -3.5, 0.8, 0.7], [331, 3.6, 0.9, 0.8], [336, -3.4, 0.7, 0.6],
    [226, -4, 0.8, 0.7], [230, 4, 0.7, 0.6], [1014, 3.6, 0.9, 1.0], [1017, 4.2, 1.1, 1.1], [1014.5, -4, 1.0, 1.0], [1018, -4.4, 1.2, 1.0],
  ],
  yards: [
    [0, 468, 621, 480, 600, 496, 596, 501, 611, 497, 634, 484, 631],
    [0, -506, -561, -490, -588, -483, -603, -483, -633, -493, -654, -534, -654, -546, -638, -540, -612, -516, -580],
  ],
  /* the water in the gully under the step up; the fat tyre track of the
   * arena, bend under bend and a line of doubles */
  streams: [[1.6, -26, 38, -19, 30.4, -12.5, 22.6, -8.6, 18, -5, 9, -8, -5, -14, -28, -16, -44]],
  roads: [
    [2, 6, -470, -452, -446, -452, -434, -462, -440, -474, -458, -482, -466, -492, -458, -506, -448, -512],
    [2, 6, -424, -548, -410, -560, -398, -578, -396, -598, -406, -612, -424, -618],
  ],

  dress(B, K, F) {
    const { ground, R, course } = K;
    massif(B, K);

    /* SOMEBODY IS HOME: lamps on behind most of the glass the map put in */
    for (const p of B.panes) {
      if (R.chance(0.6)) {
        p.m = 'dhWindowLit';
      }
    }
    /* THE GLASS STATION at the edge of the arena and the big halls: the
     * upper storeys of a house stand out a hundredth of its size, which on
     * one of these is over the panes. They are set out past it; and the
     * station's are the whole wall, in steel */
    for (const i of [0, 1, 2, 3]) {
      const q = surveyed.buildings[i];
      const ring = [];
      for (let k = 2; k + 1 < q.length; k += 2) {
        ring.push([q[k] / 10, q[k + 1] / 10]);
      }
      const c = [0, 1].map((k) => (Math.min(...ring.map((p) => p[k])) + Math.max(...ring.map((p) => p[k]))) / 2);
      const on = (x, z) => ring.some(([ax, az], k) => {
        const [bx, bz] = ring[(k + 1) % ring.length];
        const l = unit(bx - ax, bz - az);
        const off = (x - ax) * l[1] - (z - az) * l[0];
        const by = (x - ax) * l[0] + (z - az) * l[1];
        return off * off < 0.01 && by > 0 && by < (bx - ax) * l[0] + (bz - az) * l[1];
      });
      for (const p of B.panes) {
        const [x, z] = p.f.c;
        if (on(x, z)) {
          p.d = Math.max(0.09, 0.016 * ((x - c[0]) * p.f.face[0] + (z - c[1]) * p.f.face[1])) + 0.12;
          if (i === 1) {
            p.u0 = -1.38;
            p.u1 = 1.38;
            p.y0 -= 0.55;
            p.y1 = p.y0 + 2.45;
            p.bare = { trim: 'dhMetal', shutter: null, built: false };
          }
        }
      }
    }

    /* THE TOP: tents by the hut, flags down both sides of the apron, and a
     * bench of larch in the evening sun */
    for (const [s, d, m] of [[-9, 8.6, 'dhRed'], [-9, 12.6, 'dhTent']]) {
      const p = K.at(s, d);
      F.tent(B, K, p.x, p.z, [p.hx, p.hz], 3, 3, m, m === 'dhRed' ? 'dhWhite' : 'dhRed');
    }
    const wind = unit(0.86, -0.5);
    for (const [s, d] of [[3, 5.4], [3, -5.4], [20, 5], [20, -5]]) {
      const p = K.at(s, d);
      flag(B, p.x, p.z, ground.floor(p.x, p.z), 4.8, wind);
    }

    /* THE FOREST ROADS and what is left beside them */
    logs(B, K, 95, 9, 6);
    logs(B, K, 526, 9.5, 5.5);
    logs(B, K, 570, -8.5, 5);
    logs(B, K, 623, 10, 6, 4);
    /* a hay barn on the meadow, and a hide on legs at its edge */
    {
      const p = K.at(650, 15);
      F.shed(B, K, p.x, p.z, [p.hx, p.hz], 7, 5, 3, { wall: 'dhTimberDark', roof: 'dhCedarDark', base: 'dhWallStone' });
      const q = K.at(664, 11);
      const y = ground.land(q.x, q.z);
      const w = [q.hx, q.hz];
      for (const [u, v] of [[0.8, 0.8], [0.8, -0.8], [-0.8, 0.8], [-0.8, -0.8]]) {
        const [a, b] = spot(q.x, q.z, w, u, v);
        B.post('dhTimberDark', a, b, ground.land(a, b) - 0.5, y + 4.4, 0.08, { name: 'hide' });
      }
      B.slab('dhTimberDark', q.x, y + 4.3, q.z, w, 1.9, 1.1, 1.9, { name: 'hide' });
      gable(B, 'dhCedarDark', 'dhTimberDark', [q.x, q.z], w, 2.5, 2.5, y + 6.5, 0.4, 0.1, 0.3);
      for (const [u, v] of [[0.85, 0.85], [0.85, -0.85], [-0.85, 0.85], [-0.85, -0.85]]) {
        const [a, b] = spot(q.x, q.z, w, u, v);
        B.post('dhTimberDark', a, b, y + 5.3, y + 6.5, 0.06, { name: 'hide' });
      }
      B.clearing(q.x, q.z, 2.5);
    }

    /* THE MAIN ROAD: a steel rail on its low side */
    {
      let was = null;
      for (let s = 838; s <= 866; s += 2) {
        const p = F.beside(K, s, 1, 0.9);
        B.post('dhMetal', p.x, p.z, p.y - 0.4, p.y + 0.75, 0.06, { name: 'road rail' });
        if (was) {
          B.bar('dhMetal', [was.x, was.y + 0.62, was.z], [p.x, p.y + 0.62, p.z], 0.13, { name: 'road rail' });
        }
        was = p;
      }
    }

    /* THE STEP UP: the end of the ramp in timber, logs that hold the far
     * bank up, nets either side */
    {
      const up = course.surf(LIP - 1e-4);
      const w = course.halfAt(LIP) + 0.35;
      const [l, r] = [K.at(LIP + 0.1, w), K.at(LIP + 0.1, -w)];
      for (let k = 0; k < 8; k += 1) {
        B.bar(k % 2 ? 'dhTimberDark' : 'dhTimber', [l.x, up - 0.18 - k * 0.33, l.z], [r.x, up - 0.18 - k * 0.33, r.z], 0.16, { name: 'ramp' });
      }
      const far = course.surf(1021 + 1e-4);
      /* the whole of the bank, out past what is ridden */
      const [a, b] = [K.at(1020.85, ground.wideAt(1021, 1) + 0.3), K.at(1020.85, -w)];
      for (let k = 0; k < 10; k += 1) {
        B.bar(k % 2 ? 'dhBark' : 'dhTimberDark', [a.x, far - 0.2 - k * 0.33, a.z], [b.x, far - 0.2 - k * 0.33, b.z], 0.16, { name: 'log wall' });
      }
      F.fence(B, K, 1022, 1034, -1, 0.7, { net: true, h: 1.3, rails: 1 });
      F.fence(B, K, 1058, 1082, -1, 0.75, { net: true, h: 1.3, rails: 1 });
    }

    /* THE ROOT WOODS: roots over the roots, and nets on the low side of the
     * bends, orange, as they are on a race hill */
    for (let s = 1182; s < 1461; s += 1.2) {
      const q = K.at(s, R.range(-0.8, 0.8) * course.halfAt(s));
      const l = R.range(1.2, 2.8);
      B.litter.push({
        kind: 'root', x: q.x, y: ground.floor(q.x, q.z), z: q.z, sx: l, sy: R.range(0.9, 1.5), sz: l * 0.8, spin: Math.atan2(-q.hx, -q.hz) + R.range(-0.8, 0.8), lean: 0, tone: R.pick([0x8a6a50, 0x9a7a5a, 0x745642]),
      });
    }
    for (const [s0, s1, side] of [[1188, 1198, 1], [1207, 1218, -1], [1228, 1240, 1], [1246, 1262, -1], [1276, 1286, -1], [1350, 1360, 1], [1382, 1392, 1], [1438, 1450, 1]]) {
      F.fence(B, K, s0, s1, side, 0.75, { rails: 4, h: 1.2, m: 'dhOrange' });
    }

    /* THE PISTE: snow guns, race fence below the turns, lamps down one edge */
    for (const [s, d] of [[1556, 9], [1606, 8], [1636, -9], [1704, 9], [1790, 8], [1836, 8], [1928, -10], [1972, 11]]) {
      gun(B, K, s, d);
    }
    for (const [s0, s1, side] of [[1546, 1562, 1], [1684, 1698, -1], [1728, 1742, 1], [1760, 1774, -1], [1874, 1884, 1], [1900, 1912, -1]]) {
      F.fence(B, K, s0, s1, side, 0.8, { rails: 4, h: 1.25, m: 'dhOrange' });
    }
    for (const [s, d] of [[1586, 13], [1650, 13], [1722, 14], [1800, 14], [1862, 15]]) {
      const p = K.at(s, d);
      flood(B, K, p.x, p.z, unit(p.hz * -d, p.hx * d), 17);
    }

    /* THE ARENA. Its own lamps, ten of them, each turned to the line */
    for (const [x, z] of LAMPS) {
      let best = 1e9;
      let to = [0, -1];
      for (let s = 1930; s < 2146; s += 4) {
        const p = K.at(s, 0);
        const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
        if (d < best) {
          best = d;
          to = unit(p.x - x, p.z - z);
        }
      }
      flood(B, K, x, z, to, 20, { n: 5 });
    }

    /* the great stand, all along the hall's wall: sixteen steps of people
     * under a roof of glass that hangs out over them from the hall's */
    {
      const [p0, p1] = [[-533, -541.6], [-499.6, -504.6]];
      const way = unit(p1[0] - p0[0], p1[1] - p0[1]);
      const len = 49;
      const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      const rows = 15;
      const deep = 0.76;
      const front = rows * deep + 0.6;
      const at = (u, v) => spot(m[0], m[1], way, u, v);
      const y = Math.max(...[-24, -12, 0, 12, 24].map((u) => ground.land(...at(u, front))));
      const seats = [];
      for (let r = 0; r < rows; r += 1) {
        const c = at(0, front - r * deep);
        const top = y + 0.7 + r * 0.56;
        B.slab(r % 5 === 4 ? 'dhConcrete' : 'dhConcreteDark', c[0], y - 3, c[1], way, len, top - y + 3, deep + 0.02, { name: 'arena stand' });
        for (let u = -len / 2 + 0.7; u < len / 2 - 0.5; u += 0.76) {
          const aisle = Math.abs((((u + len / 2) % 12.25) - 6.1)) < 0.6;
          if (!aisle && R.chance(0.82)) {
            const q = at(u + R.range(-0.1, 0.1), front - r * deep + R.range(-0.1, 0.1));
            seats.push([q[0], top, q[1], way]);
          }
        }
        B.slab(null, c[0], top, c[1], way, len, 1.5, 0.5, { name: 'crowd' });
      }
      mob(B, R, seats, true);
      const roof = y + 0.7 + rows * 0.56 + 4.6;
      const c = at(0, front / 2 + 0.6);
      B.slab('dhShutterBlue', c[0], roof, c[1], way, len + 2, 0.16, front + 1.6, { name: 'stand roof' });
      for (let u = -len / 2; u <= len / 2 + 0.1; u += len / 6) {
        const [a, b, e] = [at(u, 0.4), at(u, front + 1.2), at(u, 0.4)];
        B.bar('dhMetal', [a[0], roof - 0.25, a[1]], [b[0], roof - 0.1, b[1]], 0.16, { name: 'stand roof' });
        B.bar('dhMetal', [e[0], roof - 4.2, e[1]], [...at(u, front * 0.6)].flatMap((q, i) => (i ? [roof - 0.3, q] : [q])), 0.12, { name: 'stand roof' });
        B.post('dhMetal', a[0], a[1], y - 1, roof, 0.2, { name: 'stand roof' });
      }
      const edge = at(0, front + 1.35);
      B.slab('dhRed', edge[0], roof - 0.5, edge[1], way, len + 2, 0.8, 0.16, { name: 'stand roof' });
      for (let u = -len / 2 + 1; u < len / 2; u += 2.4) {
        const q = at(u, front + 1.1);
        B.slab('dhWindowLit', q[0], roof - 0.72, q[1], way, 1.1, 0.22, 0.3, { solid: false });
      }
      const wall = at(0, front + 0.75);
      const low = Math.min(...[-24, -12, 0, 12, 24].map((u) => ground.land(...at(u, front + 1))));
      B.slab('dhConcrete', wall[0], low - 0.6, wall[1], way, len, y + 0.6 - low, 0.2, { name: 'arena stand' });
      /* the wall it stands on, with piers up it and long flags let down
       * between them */
      for (let k = 0; k <= 7; k += 1) {
        const q = at((k - 3.5) * (len / 7.2), front + 1.05);
        B.slab('dhConcreteDark', q[0], low - 0.6, q[1], way, 0.8, y + 0.1 - low, 0.5, { name: 'arena stand' });
        if (k < 7) {
          const g = at((k - 3) * (len / 7.2), front + 0.9);
          const foot = ground.land(...at((k - 3) * (len / 7.2), front + 1.4)) + 0.9;
          if (y - 0.7 - foot > 1.6) {
            for (const [v, m] of [[-1.1, 'dhRed'], [0, 'dhWhite'], [1.1, 'dhRed']]) {
              const e = spot(g[0], g[1], way, v, 0);
              B.slab(m, e[0], foot, e[1], way, 1.1, y - 0.7 - foot, 0.06, { solid: false });
            }
          }
        }
      }
      /* its front hung with the race's boards, a red one and a white */
      const out = at(0, front + 2);
      const face = unit(out[0] - wall[0], out[1] - wall[1]);
      for (let k = 0; k < 8; k += 1) {
        const q = at((k - 3.5) * (len / 8), front + 0.92);
        const tint = ['dhRed', 'dhBanner', 'dhNavy', 'dhBanner'][k % 4];
        B.slab(tint, q[0], y - 0.35, q[1], way, len / 8 - 0.08, 1.35, 0.12, { name: 'arena stand' });
        if (k % 2) {
          B.prints.push({ c: q, face, print: 'word', y: y + 0.32, w: 5.2, h: 1.3, d: 0.075 });
        }
      }
      for (let u = -21; u <= 21; u += 7) {
        const q = at(u, front + 9);
        B.clearing(q[0], q[1], 8);
      }
      for (let u = -len / 2 + 0.2; u <= len / 2; u += len / 5 - 0.1) {
        const q = at(u, 1);
        flag(B, q[0], q[1], roof + 0.2, 4, wind);
      }
      for (let u = -20; u <= 20; u += 8) {
        const q = at(u, front / 2);
        B.clearing(q[0], q[1], front * 0.8);
      }
    }

    /* the bank between it and the line, thick with people as well */
    {
      const seats = [];
      for (let r = 0; r < 7; r += 1) {
        for (let s = 2020; s < 2076; s += 0.9) {
          if (R.chance(0.48)) {
            const p = K.at(s + R.range(-0.3, 0.3), 5.2 + r * 1.15 + R.range(-0.2, 0.2));
            const w = [p.hx, p.hz];
            if (!B.kept(p.x, p.z, 0.2)) {
              seats.push([p.x, ground.land(p.x, p.z), p.z, w]);
            }
          }
        }
      }
      mob(B, R, seats);
      for (const [x, y, z] of seats) {
        B.cap('dhNavy', [x, y + 0.24, z], [x, y + 1.5, z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
      }
    }
    const s1 = F.beside(K, 2098, -1, 4.6);
    F.stand(B, K, s1.x, s1.z, s1.way, 16, 5, 0.85);

    /* THE GREAT ARCH of steel and glass, from the bank to the far side of the
     * square, over the line and everybody on it */
    {
      const [a, b] = [[-461, -581], [-494.5, -640]];
      const way = unit(b[0] - a[0], b[1] - a[1]);
      const l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
      const [ya, yb] = [ground.land(...a), ground.land(...b)];
      const n = 30;
      const tall = 27;
      const P = (k, v, down = 0) => {
        const t = k / n;
        const u = 2 * t - 1;
        const q = u * u;
        const h = (tall - down) * (1 - 0.35 * q - 0.65 * q * q);
        const p = spot(a[0], a[1], way, down + (l - 2 * down) * t, v);
        return [p[0], ya + (yb - ya) * t - 0.4 + h, p[1]];
      };
      const glass = [];
      for (let k = 0; k < n; k += 1) {
        for (const v of [1.7, -1.7]) {
          B.bar('dhWhite', P(k, v), P(k + 1, v), 0.3, { name: 'great arch' });
        }
        B.bar('dhMetal', P(k, 0, 1.6), P(k + 1, 0, 1.6), 0.2, { name: 'great arch' });
        B.dress(() => {
          B.cyl('dhMetal', P(k, 1.7), P(k, -1.7), 0.1, 6);
          B.cyl('dhMetal', P(k, 1.7), P(k + 0.5, 0, 1.6), 0.07, 5);
          B.cyl('dhMetal', P(k, -1.7), P(k + 0.5, 0, 1.6), 0.07, 5);
        });
        if (k > 2 && k < n - 3) {
          const [e, f, g, h] = [P(k + 0.06, 1.4), P(k + 0.94, 1.4), P(k + 0.94, -1.4), P(k + 0.06, -1.4)];
          glass.push(...e, ...f, ...g, ...e, ...g, ...h, ...f, ...e, ...g, ...g, ...e, ...h);
        }
        if (k > 3 && k < n - 3 && k % 2) {
          const q = P(k, 0, 2);
          B.slab('dhWindowLit', q[0], q[1] - 0.3, q[2], way, 1.2, 0.26, 0.5, { solid: false });
        }
      }
      B.raw('dhShutterBlue', glass);
      for (const [q, y] of [[a, ya], [b, yb]]) {
        B.slab('dhConcrete', q[0], y - 1.5, q[1], way, 3, 2.6, 5, { name: 'great arch' });
        B.clearing(q[0], q[1], 4);
      }
      /* its board, hung under the crown and read from the hill */
      const c = P(n / 2, 0, 1.6);
      B.slab('dhBanner', c[0], c[1] - 3.9, c[2], way, 12.3, 3.2, 0.3, { name: 'great arch' });
      for (const e of [1, -1]) {
        B.prints.push({ c: [c[0], c[2]], face: e > 0 ? left(way) : back(left(way)), print: 'word', y: c[1] - 2.3, w: 12, h: 3, d: 0.17 });
        const q = spot(c[0], c[2], way, e * 5.4, 0);
        B.post('dhMetal', q[0], q[1], c[1] - 0.8, c[1] + 0.2, 0.07, { name: 'great arch' });
      }
    }

    /* the one tree that grows in front of it, since */
    B.clearing(-468.4, -598.4, 1);

    /* THE SQUARE: boards in a half circle that stop whoever cannot, tents, a
     * screen, the winners' steps, bulbs on wires over all of it */
    {
      const o = K.at(2159, 0);
      const w = [o.hx, o.hz];
      const colours = ['dhWhite', 'dhShutter', 'dhOrange', 'dhWhite', 'dhShutter', 'dhWhite', 'dhOrange', 'dhShutter', 'dhWhite'];
      for (let k = 0; k < 9; k += 1) {
        const t = unit(1.15 - Math.abs(k - 4) * 0.26, (k - 4) * 0.36);
        const p = spot(o.x, o.z, w, t[0] * 12, t[1] * 12);
        const f = [w[0] * t[0] + w[1] * t[1], w[1] * t[0] - w[0] * t[1]];
        B.slab(colours[k], p[0], ground.land(p[0], p[1]) - 0.2, p[1], left(f), 4, 1.4, 0.16, { name: 'run out board' });
      }
      const seats = [];
      for (let k = 0; k < 90; k += 1) {
        const t = unit(R.range(0.1, 1), R.range(-1, 1));
        const q = R.range(13.4, 18);
        const p = spot(o.x, o.z, w, t[0] * q, t[1] * q);
        const f = [w[0] * t[0] + w[1] * t[1], w[1] * t[0] - w[0] * t[1]];
        if (!B.kept(p[0], p[1], 0.3)) {
          seats.push([p[0], ground.land(p[0], p[1]), p[1], left(f)]);
        }
      }
      mob(B, R, seats);
    }
    for (const [x, z, m] of [[-520, -648, 'dhTent'], [-515, -648, 'dhRed'], [-510, -648, 'dhTent'], [-505, -648, 'dhYellow'], [-497, -575, 'dhTent'], [-500.5, -571.5, 'dhRed']]) {
      F.tent(B, K, x, z, x < -502 ? [1, 0] : unit(0.7, -0.7), 4, 4, m, m === 'dhTent' ? 'dhRed' : 'dhWhite');
    }
    const big = F.beside(K, 2132, -1, 9);
    F.screen(B, K, big.x, big.z, big.way, 8);
    {
      const hung = [[-484, -590], [-506, -586], [-526, -606], [-528, -636], [-502, -652], [-484, -628]].map(([x, z]) => {
        const y = ground.land(x, z);
        B.post('dhTimberDark', x, z, y - 0.4, y + 6.2, 0.08, { name: 'light pole' });
        return [x, y + 6.1, z];
      });
      for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 4], [0, 3], [2, 5]]) {
        bulbs(B, hung[i], hung[j], 1.2, 1.7);
      }
    }
    for (const [s, d] of [[2002, 6], [2016, -6.5], [2030, -6.5], [2044, -6.5], [2058, -6.5], [2072, -6.8], [2118, 6.6], [2134, 6.8]]) {
      const p = K.at(s, d);
      flag(B, p.x, p.z, ground.land(p.x, p.z), 5, wind);
    }
    /* the doubles of the arena's own track */
    for (const [x, z, a, b] of [[-411, -559, 0.75, -0.66], [-403, -570, 0.56, -0.83], [-397, -584, 0.14, -0.99]]) {
      const w = unit(a, b);
      const y = ground.land(x, z);
      const pos = [];
      const Q = (u, v, h) => {
        const p = spot(x, z, w, u, v);
        return [p[0], h > 0 ? y + h : ground.land(p[0], p[1]) - 0.1, p[1]];
      };
      const [c, d, e, f, g, h, i, j] = [Q(-3.4, 3, 0), Q(-3.4, -3, 0), Q(-0.5, 2.5, 1.3), Q(-0.5, -2.5, 1.3), Q(0.5, 2.5, 1.3), Q(0.5, -2.5, 1.3), Q(3.4, 3, 0), Q(3.4, -3, 0)];
      for (const [p, q, r, s] of [[c, e, f, d], [e, g, h, f], [g, i, j, h], [c, i, g, e], [d, f, h, j]]) {
        pos.push(...p, ...q, ...r, ...p, ...r, ...s, ...q, ...p, ...r, ...r, ...p, ...s);
      }
      B.raw('dhDirtLoose', pos);
      B.slab(null, x, y - 0.5, z, w, 2.6, 1.5, 5, { name: 'double' });
      B.clearing(x, z, 3.5);
    }

    /* THE TOWN beyond the square, its lamps coming on, and its church */
    for (const [x, z, a, b, l, w, f, o] of [
      [-596, -668, 0.3, 0.95, 15, 12, 3, {}], [-572, -700, 0.2, 0.98, 14, 12, 3, { roof: 'dhTileTerra', base: 'dhPlasterOchre', wall: 'dhPlasterOchre' }],
      [-545, -688, 0.1, 1, 13, 11, 3, { base: 'dhPlasterPink', wall: 'dhPlasterPink' }], [-517, -700, -0.1, 1, 14, 12, 2, {}],
      [-600, -724, 0.3, 0.95, 16, 12, 3, { base: 'dhPlasterGreen', wall: 'dhPlasterGreen' }], [-528, -734, 0, 1, 15, 12, 3, { roof: 'dhTileTerra' }], [-494, -722, -0.2, 0.98, 13, 11, 2, { bloom: 'dhBougain' }],
      [-462, -742, -0.3, 0.95, 15, 12, 3, { base: 'dhPlasterOchre', wall: 'dhPlasterOchre' }], [-420, -728, -0.4, 0.9, 14, 12, 2, {}], [-372, -712, -0.6, 0.8, 13, 11, 2, { roof: 'dhTileTerra' }],
      [-612, -560, 0.98, -0.2, 14, 12, 3, { base: 'dhPlasterPink', wall: 'dhPlasterPink' }], [-614, -604, 1, 0, 14, 12, 3, { roof: 'dhTileTerra' }],
    ]) {
      inn(B, K, x, z, unit(a, b), l, w, f, o);
    }
    {
      const [x, z] = [-566, -738];
      const y = ground.land(x, z);
      B.box('dhPlaster', x - 3.2, y - 1, z - 3.2, x + 3.2, y + 24, z + 3.2, { name: 'church' });
      B.box('dhStone', x - 3.5, y + 23.6, z - 3.5, x + 3.5, y + 24.2, z + 3.5, { name: 'church' });
      const pos = [];
      const ring = [[1, 0.41], [0.41, 1], [-0.41, 1], [-1, 0.41], [-1, -0.41], [-0.41, -1], [0.41, -1], [1, -0.41]];
      const tier = [[24.2, 3.3], [27.5, 2.2], [36, 0.7], [41, 0.05]];
      for (let t = 0; t + 1 < tier.length; t += 1) {
        for (let i = 0; i < 8; i += 1) {
          const [p, q] = [ring[i], ring[(i + 1) % 8]];
          const V = ([u, v], [h, r]) => [x + u * r, y + h, z + v * r];
          const [e, f, g, h] = [V(p, tier[t]), V(q, tier[t]), V(q, tier[t + 1]), V(p, tier[t + 1])];
          pos.push(...e, ...h, ...g, ...e, ...g, ...f);
        }
      }
      B.raw('dhNorenRed', pos);
      B.hidden(x - 1.2, y + 24, z - 1.2, x + 1.2, y + 38, z + 1.2, 'wall', 'church');
      for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        B.panes.push({ m: 'dhWindowLit', f: { face: [fx, fz], c: [x + fx * 3.2, z + fz * 3.2] }, d: 0.06, u0: -0.6, u1: 0.6, y0: y + 19, y1: y + 21.6, bare: { trim: 'dhStone', shutter: null, built: false } });
        B.slab('dhWhite', x + fx * 3.26, y + 15, z + fz * 3.26, [fz, fx], 2.4, 2.4, 0.1, { solid: false });
      }
      const nave = unit(0.94, -0.34);
      B.slab('dhPlaster', x + nave[0] * 14, y - 1, z + nave[1] * 14, nave, 22, 9, 10, { name: 'church' });
      gable(B, 'dhTileTerra', 'dhPlaster', [x + nave[0] * 14, z + nave[1] * 14], nave, 23, 11.4, y + 8, 1.1, 0.25, 0.5);
      B.clearing(x, z, 6);
      B.clearing(x + nave[0] * 14, z + nave[1] * 14, 13);
    }

    /* the cameras, and boards at the turns */
    for (const [s, side, out, h] of [[126, 1, 3.4, 3.6], [634, 1, 4, 3.6], [1036, 1, 3.6, 4], [1574, 1, 5, 4], [1884, -1, 5, 3.6], [2086, -1, 4.4, 4.6]]) {
      const q = F.beside(K, s, side, out);
      F.mast(B, K, q.x, q.z, side > 0 ? q.way : back(q.way), h);
    }
    for (const [s, side, out] of [[172, -1, 2.4], [396, -1, 2.4], [702, 1, 2.4], [1112, 1, 2.6], [1474, 1, 2.6], [1716, 1, 3.4], [1846, 1, 3]]) {
      F.board(B, K, s, side, out, 'word', 4);
    }
  },
};
