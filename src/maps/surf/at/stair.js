/*
 * at/stair.js: Devil's Stair. The bottom of the world: a bluff as sheer as the
 * side of a house, seventy metres of dark mudstone in beds with nothing under it
 * but a shelf the sea has planed flat, and the wave going over in front of it
 * so close that the white water runs in to the foot. No road, no town, no
 * jetty. It is an hour and a half on foot from the gate, or a morning in a boat.
 *
 * The bluff, the shelf, the bay behind it and the long cape across the water
 * are where they are (../real/stair.js). The survey that says so looks every
 * thirty metres and has the cliffs as slopes, so what is here first is the
 * cliff stood up again (../shore.js strata): then the shelf in its joints, the
 * blocks that have come down on it, and who has walked in to watch.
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

import { Pole } from '../../northpole/frame.js';
import { SURF_SPOTS } from '../../registry.js';
import { buildBreak } from '../build.js';
import { KIND, sheet, wash } from '../ground.js';
import real from '../real/stair.js';
import {
  Shore, contour, cushion, fallen, offLine, strata,
} from '../shore.js';
import { SPOTS } from '../spots.js';

const ID = 'surfstair';

const ramp = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/*
 * A WINTER AFTERNOON BETWEEN TWO SHOWERS. The sun is in the north west, as it
 * is down here, a hand over the sea and shining past the bluff: the west face
 * has it across its beds, its end is in shade, and from the channel the lip
 * is thrown with the light behind it. The sky is what a front leaves: slate
 * overhead, a long pale gap under it.
 */
const SKY = {
  sun: { color: 0xfff0d2, intensity: 3.4, at: [-40, 25, -46], soft: 1 },
  fill: { color: 0x8aa6cc, intensity: 0.95, at: [30, 30, 46] },
  bounce: { color: 0x9cb8b4, intensity: 0.45, at: [-20, -16, 20] },
  hemi: { sky: 0xb4c8dc, ground: 0x7c8a88, intensity: 1.25 },
  fog: { color: 0xb4c2c8, near: 2, far: 2.6 },
  sky: {
    top: 0x3f5563, mid: 0x86a0ac, haze: 0xebe9d6, bands: 26,
    cloud: 0xe6e8e4, cloudOpacity: 0.95, cloudShade: 0x7d8a8e, cloudShadeOpacity: 0.85,
  },
  hills: { far: 0x93a6b0, near: 0x708690 },
  grade: { shadowTint: 0xb0bcc8, lightTint: 0xfff6e6, saturation: 1.02, lift: 0.002, vignette: 0.22, warmth: 0.02 },
  air: 0xfff2d6,
};

const LOOK = {
  near: {
    grassLit: 0x8c9058, grass: 0x6d784a, grassDeep: 0x536244, leafLit: 0x6c7a50, leaf: 0x465a44, leafDeep: 0x2f423a, sand: 0xb3aa9a, sandDeep: 0x958c80, rockLit: 0x8a7f70, rock: 0x6b6764, road: 0x8f7c60, roadEdge: 0x6d684c,
  },
  far: {
    low: 0x68744c, lowDeep: 0x525f44, leafLit: 0x5a6848, leaf: 0x3d4f42, high: 0x5f6a4c, highDeep: 0x465443, rockLit: 0x6c645e, rock: 0x575158,
  },
  bare: 3.4,
  band: 6,
  banded: 0.5,
  wet: 2.2,
  shade: 0x33304a,
  woods: [4, 900],
  tops: 900,
  crag: 0.6,
  patch: 620,
  /* the columns of the cape, and the light on their heads */
  town: [0x4d4750, 0x77705f],
};

/* THE SQUALLS, a long way out over the sea: a low dark cloud with its top lit,
 * and what is coming out of it drawn as a brush would, in three pulls that lean
 * with the wind and come to nothing in the haze. */
const SQUALLS = [[1.93, 0.5, 0.105], [-2.92, 0.36, 0.088]].flatMap(([way, wide, tall]) => {
  const n = 96;
  const puffs = (up, k, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => {
    const u = from + ((to - from) * i) / n;
    const end = Math.min(1, Math.min(u, 1 - u) * 7) ** 0.5;
    const swell = Math.abs(Math.sin(u * 17 + way)) * 0.6 + Math.abs(Math.sin(u * 41 + way * 3)) * 0.4;
    return [way + wide * u, tall * (1 - 0.1 * end), tall + end * (up + k * swell * (0.5 + 0.5 * Math.sin(u * 3.1)))];
  });
  const pull = (from, much, colour, out) => ({
    out,
    colour,
    line: Array.from({ length: 7 }, (_, k) => {
      const u = from + (much * k) / 6;
      return [way + wide * u - 0.035, -0.02, tall * 1.02, 0.05];
    }),
  });
  return [
    { line: puffs(0.02, 0.05), colour: 0xdadcd4, out: 0 },
    { line: puffs(0.011, 0.043), colour: [0x707e86, 0x8b989d], out: -5 },
    pull(0.1, 0.78, [0xdcdccb, 0xa3aeb0], -8),
    pull(0.17, 0.4, [0xcdd1c5, 0x909da2], -11),
    pull(0.63, 0.16, [0xcdd1c5, 0x909da2], -11),
    pull(0.25, 0.17, [0xbfc6be, 0x7f8d94], -14),
  ];
});

/* The slab the quads go from: the biggest thing on the shelf, dry on any day
 * that anybody is here. */
export const SLAB = { x: 66, z: -101 };

/* Its caves: [x, z, how far across]. */
const CAVES = [[24, -178, 13], [104, -152, 10], [-14, -318, 14]];

/* The rockfall: a piece of the end came away one winter and landed where
 * everybody used to sit. [x, z] of the heap, and of the pale place it left. */
const FALL = [98, -141];
const SCAR = [101, -154];

/*
 * The beds of the bluff from the foot up: what stands out, what is eaten back
 * under it, and iron in all of it from `tan` metres. A hard pale one comes
 * round seldom, or the whole thing is a wall somebody built.
 */
function beds(R, low, tan) {
  const out = [{ y0: -4, y1: 2.8, out: -1.5, m: 'dhShaleDeep', lid: 'dhShaleDeep' }];
  let y = 2.8;
  let i = 0;
  const put = (m, a, b, o, lid = m) => {
    const h = R.range(a, b) * (low ? 1.7 : 1);
    out.push({ y0: y, y1: y + h, out: o + R.range(-0.15, 0.2), m, lid });
    y += h;
  };
  while (y < 130) {
    const k = i % 4;
    if (y < tan) {
      put('dhShale', 2.6, 5.6, 0.1);
      put('dhShaleDeep', 0.6, 1.5, -0.5);
      if (k === 1) {
        put('dhShalePale', 0.7, 1.2, 0.8);
      } else if (k === 3) {
        put('dhShaleTan', 0.8, 1.7, 0.55);
      }
    } else {
      put(k % 2 ? 'dhShale' : 'dhShaleTan', 1.8, 4.2, 0.15);
      if (k !== 2) {
        put('dhShaleDeep', 0.5, 1, -0.45);
      }
      if (k === 2) {
        put('dhShalePale', 0.6, 1.1, 0.75);
      }
    }
    i += 1;
  }
  return out;
}

function place({ low, coast }) {
  const B = new Pole();
  B.people = [];
  B.rocks = [];
  const S = new Shore(coast, B, { low, seed: 4312 });
  const { R } = S;

  /* ---- the ground as it was surveyed, kept, because it is about to move ---- */
  const keep = (g) => Object.assign(Object.create(Object.getPrototypeOf(g)), g, { H: g.H.slice() });
  const [fine, mid] = [keep(coast.fine), keep(coast.mid)];
  const h0 = (x, z) => (fine.has(x, z) ? fine.at(x, z) : mid.at(x, z));

  /* THE FOOT OF THE CLIFF is where the survey goes past this height. On the
   * bay side of the bluff there is a bank of scrub under it, which the track
   * comes down. */
  const bank = (x) => ramp(x, 112, 150) * (1 - ramp(x, 232, 262));
  const foot = (x) => 14 + 13 * bank(x);
  const over = (x, z) => h0(x, z) - foot(x) - 7 * wash(x, z, 37, 7) - 4 * wash(x, z, 15, 8);
  const own = (x) => 1 - ramp(x, 226, 300);
  /* what the top of it is: the bluff is flat and the coast beside it is low
   * yellow cliffs with the hill going on up behind */
  const top = (x, z) => {
    const h = h0(x, z);
    return mix(25 + 0.86 * h, 69 + 0.2 * h, own(x)) + 2.2 * wash(x, z, 46, 3);
  };
  /* where the sea has been at the foot of it longest */
  const bite = (x, z) => 6.5 * Math.max(...CAVES.map(([a, b, r]) => 1 - ramp(Math.hypot(x - a, z - b), r * 0.55, r)));
  const lines = contour(over, [-240, 1180, -1140, 920], 5).filter((l) => l.length > 24);

  /* the shelf: planed off in steps, each at a bed */
  const step = (h) => (h < 0.2 ? null : (h < 0.6 ? 0.7 : (h < 2.8 ? 1.25 : (h < 6 ? 2.7 : (h < 9.5 ? 4.5 : 6.4)))));
  const ragged = (x, z) => {
    const h = h0(x, z);
    return Math.max(h > 0.6 ? 0.7 : -9, h + 1.1 * wash(x, z, 17, 5));
  };
  for (const g of [coast.fine, coast.mid]) {
    const was = g === coast.fine ? fine : mid;
    const far = offLine(was, lines, 170);
    const back = g === coast.fine ? 5.5 : 16;
    for (let j = 1; j < g.nz - 1; j += 1) {
      for (let i = 1; i < g.nx - 1; i += 1) {
        const o = j * g.nx + i;
        const h = was.H[o];
        const x = g.x0 + i * g.step;
        const z = g.z0 + j * g.step;
        if (h <= 0.2 && h > -3 && g === coast.fine && x < 240 && z < -60) {
          /* a joint the sea has opened right down is full of it */
          g.H[o] = Math.min(h, -1.5);
        }
        if (h <= 0.2 || (g === coast.mid && fine.has(x, z) && x < 440)) {
          continue;
        }
        const d = far[o] * (over(x, z) > 0 ? 1 : -1);
        if (d > back + bite(x, z)) {
          g.H[o] = mix(top(x, z), h, ramp(d, 40, 170));
        } else if (d > 0) {
          g.H[o] = Math.min(h, foot(x) * 0.5);
        } else if (g === coast.fine && x < 240) {
          let low4 = 99;
          for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
            low4 = Math.min(low4, step(ragged(x + a, z + b)) || -0.9);
          }
          g.H[o] = mix(low4 - 0.5, h, bank(x) * ramp(h, 4, 9));
        }
      }
    }
  }

  /* the map has everything within sight of the sea as bare rock: scrub holds
   * wherever the cliff does not */
  {
    const C = coast.kinds;
    for (let j = 0; j < C.nz; j += 1) {
      for (let i = 0; i < C.nx; i += 1) {
        const x = C.x0 + (i + 0.5) * C.step;
        const z = C.z0 + (j + 0.5) * C.step;
        const o = j * C.nx + i;
        if (C.k[o] === KIND.rock && h0(x, z) > 5.5 && (over(x, z) > 0 || bank(x) > 0.25)) {
          C.k[o] = KIND.wood;
        }
      }
    }
  }

  /* ---- the bluff, bed by bed ---- */
  const BEDS = beds(R, low, 47);
  const LOWER = beds(R, low, 27);
  const FAR = beds(R, true, 21);
  const base = (x, z) => Math.min(coast.floor(x, z), step(ragged(x, z)) || 0, foot(x)) - 0.5;
  const cliffs = [];
  const warp = (x, z) => 1.6 * wash(x, z, 120, 21);
  /* it stands in storeys, each cut on its own, and the joints of one are not
   * the joints of the next */
  const STOREY = low ? [[-9, 30, 1.2], [30, 140, 0]] : [[-9, 15, 1.5], [15, 31, 0.5], [31, 45, 0.9], [45, 59, -0.5], [59, 140, -1.5]];
  const inner = (x, z) => x < 290 && z > -508;
  const scar = (x, z) => 4.6 * (1 - ramp(Math.hypot(x - SCAR[0], z - SCAR[1]), 6, 14));
  for (const line of lines) {
    STOREY.forEach(([y0, y1, by], k) => {
      cliffs.push(...strata(S, line, {
        near: k === 0,
        rim: k === STOREY.length - 1,
        beds: BEDS.map((q) => ({ ...q, out: q.out + by })),
        foot: k ? () => y0 + 1.4 : base,
        top: (x, z) => Math.min(y1, top(x, z) + R.range(-2.6, 1.6)),
        wide: low ? [9, 19] : [4, 15],
        deep: 11,
        jut: 1.7,
        sway: 1.5,
        lean: 0.03,
        lid: 'dhShalePale',
        warp,
        bite: k ? scar : (x, z) => Math.max(bite(x, z), scar(x, z)),
        dark: k ? 'dhShaleTan' : 'dhShaleDeep',
        keep: inner,
      }));
    });
    /* along the bay it is lower and older: no two blocks of it stand level,
     * and every so often a gully brings the bush down to the water */
    const gully = (x, z) => wash(x, z, 46, 61) > -0.42;
    const worn = (x, z) => 9 * wash(x, z, 58, 29) + 4.5 * wash(x, z, 19, 31);
    cliffs.push(...strata(S, line, {
      rim: true, beds: LOWER, foot: base, top: (x, z) => top(x, z) - 1 + worn(x, z), wide: low ? [12, 24] : [3.5, 13], deep: 16, jut: 3.4, sway: 4.2, lean: 0.14, lid: 'dhGumDeep', warp, keep: (x, z) => !inner(x, z) && fine.has(x, z) && gully(x, z),
    }));
    cliffs.push(...strata(S, line, {
      rim: true, beds: FAR, foot: base, top: (x, z) => top(x, z) - 1 + 1.3 * worn(x, z), wide: low ? [26, 50] : [8, 26], deep: 34, jut: 5, sway: 6, lean: 0.18, lid: 'dhGumDeep', warp, keep: (x, z) => !fine.has(x, z) && gully(x, z),
    }));
  }

  /* ---- the shelf, in its joints: every slab a little off the next. Its rows
   * run with the cliff and no two are cut alike ---- */
  const ZS = [-514];
  while (ZS[ZS.length - 1] < -58) {
    ZS.push(ZS[ZS.length - 1] + R.range(3.4, 8.2) * (low ? 1.7 : 1));
  }
  const seam = (j, x) => ZS[j] + 1.9 * wash(x, j * 31, 21, 13);
  const slabs = [];
  const edge = [];
  const flat = [];
  for (let j = 0; j + 1 < ZS.length; j += 1) {
    const row = [];
    let run = null;
    let x0 = -80 + R.range(0, 5);
    let a0 = 0;
    while (x0 < 240) {
      const x1 = x0 + R.range(3.2, 11) * (low ? 1.5 : 1);
      const a1 = R.range(-1.3, 1.3);
      const x = (x0 + x1) / 2;
      const z = (ZS[j] + ZS[j + 1]) / 2;
      const lev = step(ragged(x, z));
      if (lev === null || over(x, z) > 9 || (bank(x) > 0.3 && h0(x, z) > 6.5)) {
        run = null;
      } else {
        const y = lev + R.range(-0.17, 0.05) + (lev > 1 && R.chance(0.07) ? 0.4 : 0);
        const g = 0.07;
        const c = [[x0 + a0 + g, seam(j, x0) + g], [x0 - a0 + g, seam(j + 1, x0) - g], [x1 - a1 - g, seam(j + 1, x1) - g], [x1 + a1 - g, seam(j, x1) + g]];
        const tone = wash(x, z, 26, 17) + R.range(-0.3, 0.3);
        const m = lev < 1 || tone < -0.25 ? 'dhShaleDeep' : (tone > 0.52 ? 'dhShalePale' : 'dhShale');
        const T = S.turned(0, 0, 0, 0);
        T.x = x;
        T.z = z;
        const p = c.map(([u, v]) => [u - x, y, v - z]);
        T.face(m, ...p);
        for (let i = 0; i < 4; i += 1) {
          const [q, r] = [p[i], p[(i + 1) % 4]];
          T.face(lev < 2 ? 'dhShaleDeep' : 'dhShale', [q[0], y - 3.6, q[2]], [r[0], y - 3.6, r[2]], r, q);
        }
        /* one box under as many of a row as lie level */
        if (run && Math.abs(run.y - y) < 0.3) {
          run.p.hi[0] = x1;
        } else {
          run = { y, p: B.hidden(x0, y - 3, ZS[j], x1, y, ZS[j + 1], 'wall', 'shelf') };
        }
        row.push([x0, x1, y]);
        if (step(ragged(x - 8, z)) === null) {
          edge.push([x0, z, y, -1, 0]);
        }
        if (step(ragged(x, z + 8)) === null) {
          edge.push([x, seam(j + 1, x), y, 0, 1]);
        }
        if (lev < 3 && [[4, 0], [-4, 0], [0, 4], [0, -4]].every(([u, v]) => step(ragged(x + u, z + v)) === lev)) {
          flat.push([x, z, lev]);
        }
      }
      x0 = x1;
      a0 = a1;
    }
    slabs.push(row);
  }
  /* what is underfoot: the slab there, or the ground */
  const shelf = (x, z) => {
    let j = 0;
    while (j + 1 < ZS.length && seam(j + 1, x) <= z) {
      j += 1;
    }
    const s = (slabs[j] || []).find(([a, b]) => x >= a && x < b);
    return s ? s[2] : coast.floor(x, z);
  };
  /* what the last big one left lying in the hollows */
  for (let i = 0; i < flat.length; i += 1) {
    if (!R.chance(0.11)) {
      continue;
    }
    const [x, z, lev] = flat[i];
    const r = R.range(1.6, 4.2);
    const T = S.turned(x, lev + 0.07, z, R.range(0, 3));
    const rim = Array.from({ length: 11 }, (_, k) => {
      const a = (-k / 11) * Math.PI * 2;
      const q = r * R.range(0.72, 1.15);
      return [Math.cos(a) * q * 1.5, 0, Math.sin(a) * q];
    });
    T.face('dhPool', ...rim);
  }

  /* ---- what has come down. The foot of it is a bank of blocks the size of
   * huts, biggest at the back, in steps to the shelf: it is where everybody
   * sits, because it is dry and it looks straight into the wave ---- */
  const DARK = ['dhShale', 'dhShale', 'dhShaleDeep', 'dhShale', 'dhShalePale'];
  /* where they stand on the shelf, which the blocks keep off */
  const GATHER = [[132, -128, 't'], [135, -130, 'stand'], [129, -131, 'sit'], [142, -134, 'stand'], [145, -133, 't'], [150, -138, 'sit'], [152, -139, 'sit'], [155, -141, 'cheer'], [58, -124, 'stand'], [54, -123, 't'], [50, -126, 'sit'], [47, -127, 'stand'], [160, -148, 'stand'], [163, -150, 'stand'], [86, -121, 'look'], [139, -142, 'stand'], [118, -126, 'cheer'], [120, -127, 'stand'], [83, -120, 't'], [122, -125, 'stand']];
  const seats = [];
  const open = (x, z, r) => Math.hypot(x - SLAB.x, z - SLAB.z) > 15 + r && !GATHER.some(([u, v]) => Math.hypot(u - x, v - z) < r + 1.6) && !(x > 122 && x < 150 && z < -138 && z > -160);
  const block = (x, z, y, r, h, m, o) => {
    const w = r * R.range(0.95, 1.4);
    const top = fallen(S, x, y, z, w, h, r, R.range(0, 6), m, { square: 0.74, tilt: 0.1, ...o });
    if (r > 1.35 && h < 6.5) {
      seats.push({ x, z, y: top - h * 0.03, r });
    }
  };
  /* [how far out, half across, how high, how many of them there are] */
  const BANK = low ? [[1.6, 4, 6, 0.8], [8, 3, 3.6, 0.6]] : [[1, 3.1, 5.6, 0.92], [5.6, 2.7, 4, 0.85], [10.4, 2.2, 2.7, 0.6], [15.5, 1.7, 1.8, 0.36]];
  for (const c of cliffs) {
    if (!c.near || c.z < -430 || c.x > 128) {
      continue;
    }
    for (const [off, r, h, much] of BANK) {
      for (let u = -c.w / 2 + r * 0.6; u < c.w / 2; u += r * R.range(1.7, 2.3)) {
        const k = R.range(0.68, 1.2);
        const o = c.out + off + R.range(-0.8, 1.2);
        const x = c.x + c.nx * o - c.nz * u;
        const z = c.z + c.nz * o + c.nx * u;
        const y = shelf(x, z);
        if (y < 0.6 || !R.chance(much) || !open(x, z, r * k)) {
          continue;
        }
        block(x, z, y - 0.3, r * k, h * k * R.range(0.8, 1.25) + 0.3, R.pick(DARK), { lid: R.chance(0.35) ? 'dhShalePale' : null });
      }
    }
  }
  /* and the winter it all came down at once: a heap of it still pale, the big
   * ones furthest out because they roll */
  {
    const [x0, z0] = FALL;
    const FRESH = ['dhShaleTan', 'dhShaleTan', 'dhShalePale', 'dhShale'];
    fallen(S, x0, shelf(x0, z0) - 0.5, z0 - 3, 8.4, 8.4, 6.2, 0.3, 'dhShale', { square: 0.3, tilt: 0.05, sides: 9 });
    fallen(S, x0 + 5, shelf(x0 + 5, z0) - 0.5, z0 + 1, 6.6, 5, 5.4, 1.1, 'dhShaleTan', { square: 0.35, tilt: 0.05, sides: 8 });
    for (let i = 0; i < (low ? 16 : 54); i += 1) {
      const a = R.range(0, Math.PI * 2);
      const d = 15 * R.range(0.12, 1) ** 0.62;
      const x = x0 + Math.cos(a) * d * 1.25;
      const z = z0 + Math.sin(a) * d * 0.85;
      const r = R.range(0.7, 1.5) + (d > 9 && R.chance(0.4) ? R.range(0.8, 1.9) : 0);
      const y = shelf(x, z);
      if (y < 0.6 || !open(x, z, r)) {
        continue;
      }
      const lie = Math.max(0, 8.2 * (1 - d / 12.5) - r * 0.7);
      block(x, z, y + lie - 0.3, r, r * R.range(0.95, 1.5), R.pick(FRESH), { square: 0.8, tilt: 0.3, lid: R.chance(0.3) ? 'dhShalePale' : null });
    }
  }
  /* what is left of the biggest seas: blocks thrown up on the open shelf */
  for (let i = 0; i < (low ? 14 : 46); i += 1) {
    const x = R.range(-24, 128);
    const z = R.range(-330, -100);
    const r = R.range(0.6, 1.5) + (R.chance(0.2) ? 1.1 : 0);
    const y = shelf(x, z);
    if (y > 0.6 && y < 5 && over(x, z) < -3 && open(x, z, r)) {
      block(x, z, y - 0.2, r, r * R.range(0.8, 1.3), R.pick(DARK), { square: 0.6, tilt: 0.25 });
    }
  }

  /* ---- the face of it close to: joints the frost has opened and pieces about
   * to go, or a bed the height of a house is a sheet of card ---- */
  if (!low) {
    for (const c of cliffs) {
      if (c.x > 200 || c.z < -400 || !inner(c.x, c.z) || c.y0 > 60) {
        continue;
      }
      const T = S.turned(c.x, 0, c.z, c.yaw);
      for (const q of c.beds) {
        const tall = q.y1 - q.y0;
        if (tall < 2 || q.y1 < 3) {
          continue;
        }
        const n = Math.round(c.w / 5 + R.range(-0.6, 0.7));
        for (let i = 0; i < n; i += 1) {
          const u = R.range(-c.w / 2 + 0.6, c.w / 2 - 0.6);
          if (R.chance(0.5)) {
            /* a piece of the bed that has started, and it starts from an edge */
            const w = R.range(0.6, 1.9);
            const h = Math.min(tall * 0.75, R.range(0.5, 1.9));
            const side = R.chance(0.45) ? (c.w / 2 - w) * R.pick([-1, 1]) : u * (1 - w / c.w);
            const [y, d] = R.chance(0.6) ? [q.y0, h] : [q.y1, -h];
            const e = R.range(0.16, 0.5);
            const rim = [[side - w, y], [side + w, y], [side + w * R.range(0.4, 0.95), y + d * R.range(0.7, 1)], [side - w * R.range(0.1, 0.9), y + d]];
            if (d < 0) {
              rim.reverse();
            }
            const f = -q.out - e;
            T.face(q.m, ...rim.map(([a, b]) => [a, b, f]).reverse());
            for (let k = 0; k < 4; k += 1) {
              const [[a, b], [g, j]] = [rim[k], rim[(k + 1) % 4]];
              T.face(q.m, [a, b, f], [g, j, f], [g, j, -q.out + 0.2], [a, b, -q.out + 0.2]);
            }
          } else {
            /* a crack: down the bed, a step aside, and on */
            let [a, y] = [u, q.y1 - 0.02];
            while (y > q.y0 + 0.2) {
              const y2 = Math.max(q.y0 + 0.02, y - R.range(0.6, 1.8));
              const b = Math.max(-c.w / 2, Math.min(c.w / 2, a + R.range(-0.5, 0.5)));
              const w = R.range(0.03, 0.075);
              T.face('dhShaleDeep', [a + w, y, -q.out - 0.03], [a - w, y, -q.out - 0.03], [b - w, y2, -q.out - 0.03], [b + w, y2, -q.out - 0.03]);
              [a, y] = [b, y2];
              if (R.chance(0.25)) {
                break;
              }
            }
          }
        }
      }
    }
  }

  /* the beach in the bay: round red stones out of the hill, thrown up in a
   * bank by every winter there has been */
  for (const [x, z, y] of S.scatter(low ? 110 : 330, [205, 440, -262, -120], 2.6, (px, pz, y) => y > -0.9 && y < 9 && over(px, pz) < 1)) {
    const r = R.range(0.7, 1.5) + (R.chance(0.12) ? 1.6 : 0);
    fallen(S, x, y - 0.25, z, r, r * R.range(0.75, 1.05), r * R.range(0.8, 1.1), R.range(0, 6), R.pick(['dhRockGrey', 'dhShale', 'dhPole', 'dhShaleDeep', 'dhBasalt']), { square: 0.2, tilt: 0.2 });
  }

  /* ---- the slab: a piece of the bluff on its back, and nobody moved it ---- */
  {
    const { x, z } = SLAB;
    const T = S.turned(x, 0, z, 0);
    const y0 = Math.min(shelf(x - 5, z), shelf(x + 5, z), shelf(x, z - 4), shelf(x, z + 4)) - 1;
    const rim = [[-7.6, -2], [-5.6, -5.6], [0.4, -6.2], [5.4, -5], [7.4, -0.8], [6, 4.4], [1.2, 5.8], [-4.8, 5], [-7.2, 2.2]];
    const at = (k, y) => rim.map(([u, v], i) => [u * k + 0.12 * Math.sin(i * 5 + y), y, v * k + 0.12 * Math.sin(i * 3 + y)]);
    const LAY = [[y0, 2.9, 'dhShaleDeep', 0.86], [2.9, 4.9, 'dhShale', 0.96], [4.9, 5.4, 'dhShaleDeep', 0.9], [5.4, 7.3, 'dhShale', 1]];
    LAY.forEach(([a, b, m, k], n) => {
      const [p, q] = [at(k, a), at(k, b)];
      for (let i = 0; i < rim.length; i += 1) {
        const j = (i + 1) % rim.length;
        T.face(m, p[j], p[i], q[i], q[j]);
      }
      if (n === 3 || LAY[n + 1][3] < k) {
        T.face(m, ...[...q].reverse());
      }
      if (n && LAY[n - 1][3] < k) {
        T.face('dhShaleDeep', ...p);
      }
    });
    /* what the frost has started, and what grows on anything here that is let
     * lie for a hundred years */
    for (const line of [[[-6.6, 1.4], [-3.6, 0.9], [-1.2, 1.8], [1.6, 1.1], [3.4, 2.4], [6.2, 2.2]], [[-1.2, 1.8], [-2, 3.6], [-1.4, 5.2]], [[1.6, 1.1], [2.6, -1.6], [1.8, -3.4], [2.6, -5.4]], [[-5, -3.8], [-3, -2.8], [-1.4, -3.6]]]) {
      for (let i = 0; i + 1 < line.length; i += 1) {
        const [[u0, v0], [u1, v1]] = [line[i], line[i + 1]];
        const l = Math.hypot(u1 - u0, v1 - v0);
        const [nu, nv] = [(-(v1 - v0) / l) * 0.045, ((u1 - u0) / l) * 0.045];
        T.face('dhShaleDeep', [u0 - nu, 7.312, v0 - nv], [u0 + nu, 7.312, v0 + nv], [u1 + nu, 7.312, v1 + nv], [u1 - nu, 7.312, v1 - nv]);
      }
    }
    for (let i = 0; i < (low ? 5 : 13); i += 1) {
      const [u, v, r] = [R.range(-5, 5), R.range(-4, 4), R.range(0.12, 0.55)];
      T.face(i % 3 ? 'dhShalePale' : 'dhShaleTan', ...Array.from({ length: 8 }, (_, k) => {
        const a = (-k / 8) * Math.PI * 2;
        const q = r * R.range(0.65, 1.15);
        return [u + Math.cos(a) * q, 7.318, v + Math.sin(a) * q];
      }));
    }
    B.hidden(x - 7, y0, z - 3.4, x + 6.8, 7.3, z + 3.2, 'wall', 'slab');
    B.hidden(x - 5.2, y0, z - 5.6, x + 5, 7.3, z + 5, 'wall', 'slab');
    /* the way up it: three broken steps on the side away from the sea */
    [[9, 5.3, 2.1], [11, 3.6, 1.9], [12.6, 2, 1.7]].forEach(([u, h, w]) => {
      const y = shelf(x + u, z - 1) - 0.3;
      if (h - y > 0.6) {
        fallen(S, x + u, y, z - 1.5, w, h - y, 2.2, 0.1, 'dhShale', { square: 0.9, tilt: 0.03, lid: 'dhShalePale' });
      }
    });
    B.spawn = { x: x + 0.6, y: 7.3, z: z + 0.4, deg: 240 };
  }

  /* ---- the hill behind: where the mudstone stops the black rock starts, and
   * it stands in columns ---- */
  for (const line of contour((x, z) => mid.at(x, z) - 208, [620, 1284, -300, 930], 10)) {
    let on = 0;
    for (let k = 0; k + 1 < line.length; k += 1) {
      const [a, b] = [line[k], line[k + 1]];
      on += Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (on < (low ? 11 : 5)) {
        continue;
      }
      const r = R.range(3.6, 6.4) * (low ? 1.7 : 1);
      on = 0;
      const x = b[0] + R.range(-3, 3);
      const z = b[1] + R.range(-3, 3);
      const y0 = coast.floor(x, z) - 16;
      const y1 = y0 + 31 + 5 * Math.sin(k * 0.05) + R.range(-4, 4);
      const m = R.pick(['dhBasalt', 'dhShaleDeep', 'dhShale']);
      const q = S.bins.of(x, z, m);
      const spin = R.range(0, 1);
      for (let i = 0; i < 6; i += 1) {
        const c = [spin + (i / 6) * Math.PI * 2, spin + ((i + 1) / 6) * Math.PI * 2].map((t) => [x + Math.cos(t) * r, z + Math.sin(t) * r]);
        const n = spin + ((i + 0.5) / 6) * Math.PI * 2;
        for (const [e, y] of [[0, y0], [0, y1], [1, y1], [0, y0], [1, y1], [1, y0]]) {
          q.pos.push(c[e][0], y, c[e][1]);
          q.nor.push(Math.cos(n), 0, Math.sin(n));
        }
        q.pos.push(x, y1 + 0.6, z, c[1][0], y1, c[1][1], c[0][0], y1, c[0][1]);
        q.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      }
      B.hidden(x - r * 0.8, y0, z - r * 0.8, x + r * 0.8, y1, z + r * 0.8, 'wall', 'column');
    }
  }

  /* ---- the long cape across the water: the same black rock, two hundred
   * metres of it straight out of the sea in columns, with the ones at the very
   * end stood on their own like the pipes of an organ ---- */
  {
    const F = real.far;
    const H = sheet(F.h, F.nx, F.nz, F.unit);
    const high = (x, z) => {
      const [u, v] = [(x - F.x0) / F.step, (z - F.z0) / F.step];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const at = (a, b) => H[(j + b) * F.nx + i + a];
      const [a, b] = [u - i, v - j];
      return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
    };
    coast.town = [];
    for (const line of contour((x, z) => high(x, z) - 96, [-60, 1500, 1500, 5000], 40)) {
      let on = 0;
      for (let k = 0; k + 1 < line.length; k += 1) {
        const [a, b] = [line[k], line[k + 1]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (; on < l; on += R.range(15, 30) * (low ? 2 : 1)) {
          const t = on / l;
          const x = a[0] + (b[0] - a[0]) * t + R.range(-9, 9);
          const z = a[1] + (b[1] - a[1]) * t + R.range(-9, 9);
          if (x > 1350 || (x > 700 && z > 3300)) {
            continue;
          }
          const w = R.range(9, 17) * (low ? 1.6 : 1);
          coast.town.push({
            x, z, w, d: w * R.range(0.7, 1), yaw: R.range(0, 3), h: R.range(34, 96), sunk: 110, bare: true,
          });
        }
        on -= l;
      }
    }
    /* the end of it, going down into the sea in steps */
    for (let i = 0; i < 16; i += 1) {
      const t = i / 15;
      const w = R.range(10, 17);
      coast.town.push({
        x: 560 - 90 * t + R.range(-26, 26), z: 4660 + 330 * t, w, d: w * 0.8, yaw: R.range(0, 3), h: 190 - 150 * t + R.range(-26, 26), sunk: 12, bare: true, sea: true,
      });
    }
  }

  /* ---- what grows: a mat of heath to the very edge, combed over by the
   * wind; gums where there is any shelter from it, and then a forest ---- */
  const SCRUB = [
    { leaf: ['dhGumDeep', 'dhPlantDark'], spread: 0.62, bare: 0.02, clumps: 4, flat: 0.7 },
    { leaf: ['dhGum', 'dhGumDeep'], spread: 0.66, bare: 0.02, clumps: 4, flat: 0.62 },
    { leaf: ['dhGrassDry', 'dhGum'], spread: 0.6, bare: 0.02, clumps: 3, flat: 0.6 },
  ];
  const GUM = { leaf: ['dhGum', 'dhGumDeep'], trunk: 'dhGumTrunk', spread: 0.34, bare: 0.4, clumps: 4, flat: 0.66, out: 0.62, lump: 0.64 };
  const inland = (x, z) => over(x, z) > 0;
  const HEATH = ['dhGumDeep', 'dhGumDeep', 'dhGum', 'dhPlantDark', 'dhGumDeep', 'dhGum'];
  const WOOD = ['dhGumDeep', 'dhGum', 'dhPlantDark', 'dhGumDeep', 'dhGumDeep'];
  /* a patch of it: cushions run together, and a tussock or two */
  const heath = (x, z, r, y0) => {
    const n = low ? 1 : R.int(2, 3);
    for (let i = 0; i < n; i += 1) {
      const a = R.range(0, 6.28);
      const o = i ? r * R.range(0.5, 0.95) : 0;
      const q = (i ? 0.7 : 1) * r * R.range(0.75, 1.1);
      const [u, v] = [x + Math.cos(a) * o, z + Math.sin(a) * o];
      const y = y0 === undefined ? coast.floor(u, v) : y0;
      cushion(S, u, y - 0.15, v, q, q * R.range(0.55, 0.9), R.pick(HEATH), low ? 5 : (v > -290 && u < 190 ? 7 : 6));
    }
    if (!low && R.chance(0.55)) {
      const [u, v] = [x + R.range(-1, 1) * r * 1.3, z + R.range(-1, 1) * r * 1.3];
      const y = y0 === undefined ? coast.floor(u, v) : y0;
      const q = S.bins.of(u, v, 'dhGrassDry');
      for (let i = 0; i < 11; i += 1) {
        const a = i * 0.571 + R.range(-0.2, 0.2);
        const [c, n1] = [Math.cos(a), Math.sin(a)];
        const h = R.range(0.6, 1.15);
        const l = R.range(0.3, 0.75);
        const w = 0.09;
        const p = [[u - n1 * w, y - 0.1, v + c * w], [u + n1 * w, y - 0.1, v - c * w], [u + c * l, y + h, v + n1 * l]];
        for (const f of [0, 1, 2, 0, 2, 1]) {
          q.pos.push(...p[f]);
          q.nor.push(c * 0.4, 0.9, n1 * 0.4);
        }
      }
    }
  };
  for (const c of cliffs) {
    if (!c.rim || Math.hypot(c.x, c.z) > 900) {
      continue;
    }
    const n = low ? 1 : Math.max(1, Math.round(c.w / 3.4));
    for (let i = 0; i < n; i += 1) {
      const u = R.range(-c.w / 2, c.w / 2);
      const back = R.range(-0.4, 7) - c.out;
      const x = c.x - c.nx * back - c.nz * u;
      const z = c.z - c.nz * back + c.nx * u;
      if (inner(c.x, c.z)) {
        heath(x, z, R.range(0.9, 2.3), c.y1);
      } else {
        cushion(S, x, c.y1 - 0.4, z, R.range(1.8, 4.4), R.range(1.6, 4.4), R.pick(WOOD));
      }
    }
  }
  /* the top of the bluff, which is where a quad will go first */
  for (const [x, z] of S.scatter(low ? 60 : 250, [-20, 180, -310, -140], 3.6, (px, pz, y) => y > 20 && inland(px, pz) && coast.kind(px, pz) !== KIND.road)) {
    heath(x, z, R.range(1, 2.4));
  }
  for (const [x, z] of S.scatter(low ? 40 : 230, [-20, 300, -515, -290], 6, (px, pz, y) => y > 20 && inland(px, pz) && coast.kind(px, pz) !== KIND.road)) {
    heath(x, z, R.range(1.2, 2.8));
  }
  for (const [x, z] of S.scatter(low ? 50 : 170, [40, 440, -515, -190], 9, (px, pz, y) => y > 30 && inland(px, pz) && h0(px, pz) > 62 && coast.kind(px, pz) !== KIND.road)) {
    S.tree(x, z, R.range(6, 13), GUM, x < 140 && z > -250);
  }
  for (const [x, z] of S.scatter(low ? 60 : 190, [112, 262, -262, -112], 3, (px, pz, y) => y > 5.4 && !inland(px, pz) && coast.kind(px, pz) !== KIND.road && shelf(px, pz) === y)) {
    if (!low && z > -176 && x < 176 && R.chance(0.5)) {
      S.tree(x, z, R.range(1.3, 3), R.pick(SCRUB), true);
    } else {
      heath(x, z, R.range(0.8, 2));
    }
  }
  /* the forest on the hill: a round crown each, and a trunk only where it
   * stands against the sky or somebody might fly between them */
  for (const [x, z, y] of S.scatter(low ? 260 : 1500, [240, 1270, -900, 900], 11, (px, pz, y) => y > 22 && inland(px, pz) && Math.hypot(px, pz) < 1450)) {
    const h = R.range(6, 13);
    const r = h * R.range(0.42, 0.62);
    cushion(S, x, y + h * 0.3, z, r, h * 0.62, R.pick(WOOD), 5);
    if (Math.hypot(x, z) < 760) {
      B.cap('dhBark', [x, y + h * 0.4, z], [x, y + h * 0.6, z], r * 0.6, { draw: false });
    }
  }
  for (const [x, z] of S.scatter(low ? 40 : 170, [440, 1100, -700, 700], 24, (px, pz, y) => y > 26 && inland(px, pz))) {
    S.tree(x, z, R.range(11, 19), GUM, false);
  }

  /* ---- the weed, where the shelf goes under ---- */
  for (const [x, z, y, dx, dz] of edge) {
    if (R.chance(low ? 0.6 : 0.25)) {
      continue;
    }
    for (let i = 0; i < (low ? 3 : 6); i += 1) {
      const a = Math.atan2(dz, dx) + R.range(-0.8, 0.8);
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const w = R.range(0.2, 0.5);
      const l = R.range(2.4, 6.4);
      const o = R.range(-2.4, 2.4);
      const p = (t) => [x - dz * o + c * l * t, mix(y + 0.05, 0.12, Math.min(1, t * 2.6)) + 0.07 * Math.sin(t * 9 + o), z + dx * o + n * l * t];
      const q = S.bins.of(x, z, 'dhKelp');
      for (let k = 0; k < 4; k += 1) {
        const [s, e] = [p(k / 4), p((k + 1) / 4)];
        const [g, h] = [k ? w * (1 - 0.45 * (k / 4) ** 2) : w * 0.35, w * (1 - 0.45 * ((k + 1) / 4) ** 2)];
        const v = [[s[0] - n * g, s[1], s[2] + c * g], [s[0] + n * g, s[1], s[2] - c * g], [e[0] + n * h, e[1], e[2] - c * h], [e[0] - n * h, e[1], e[2] + c * h]];
        for (const f of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
          q.pos.push(...v[f]);
          q.nor.push(0, 1, 0);
        }
      }
    }
  }

  /* ---- blocks along the lip of it, where the sea works at them ---- */
  for (const [x, z, , dx, dz] of edge) {
    if (R.chance(low ? 0.75 : 0.55)) {
      continue;
    }
    const r = R.range(0.8, 2.1);
    fallen(S, x + dx * R.range(-1, 2.6) + dz * R.range(-2, 2), -0.6, z + dz * R.range(-1, 2.6) + dx * R.range(-2, 2), r * 1.2, r + 0.7, r, R.range(0, 6), R.pick(['dhShaleDeep', 'dhShaleDeep', 'dhShale']), { square: 0.6, tilt: 0.25 });
  }

  /* ---- who walked in: an hour and a half with a pack and a long lens. They
   * keep to the high side of the shelf and to the bank ---- */
  const COATS = ['dhIron', 'dhNavy', 'dhOrange', 'dhRed', 'dhTeal', 'dhYellow', 'dhIron', 'dhShaleDeep'];
  const LEGGED = ['dhIron', 'dhNavy', 'dhIron', 'dhBark'];
  const look = (x, z) => Math.atan2(20 - z, 10 - x) + R.range(-0.25, 0.25);
  const stood = (x, z, how, y = shelf(x, z), far = false) => S.folk(x, z, look(x, z), how, {
    y, far, tops: COATS, legs: LEGGED, cold: true, hats: 0.2,
  });
  const tripod = (x, z, y = shelf(x, z)) => {
    const a = look(x, z);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i < 3; i += 1) {
      const t = a + 1 + (i * Math.PI * 2) / 3;
      B.cyl('dhIron', [x + Math.cos(t) * 0.46, y, z + Math.sin(t) * 0.46], [x, y + 1.36, z], 0.022, 4);
    }
    B.cyl('dhIron', [x - c * 0.12, y + 1.48, z - s * 0.12], [x + c * 0.1, y + 1.48, z + s * 0.1], 0.085, 6);
    B.cyl('dhWhite', [x + c * 0.1, y + 1.48, z + s * 0.1], [x + c * 0.52, y + 1.5, z + s * 0.52], 0.06, 7, 0.075);
    B.cyl('dhIron', [x + c * 0.52, y + 1.5, z + s * 0.52], [x + c * 0.62, y + 1.505, z + s * 0.62], 0.082, 7);
    stood(x - c * 0.55, z - s * 0.55, 'look', y);
  };
  const on = SLAB;
  tripod(on.x - 4.2, on.z + 2.6, 7.3);
  stood(on.x - 5.4, on.z - 0.6, 'sit', 7.3);
  stood(on.x - 4.6, on.z - 2.6, 'sit', 7.3);
  stood(on.x + 4.6, on.z - 3.6, 'stand', 7.3);
  for (const [x, z, how] of GATHER) {
    if (shelf(x, z) > 1.6) {
      if (how === 't') {
        tripod(x, z);
      } else {
        stood(x, z, how);
      }
    }
  }
  /* and on the blocks, wherever there is a dry one that looks at it */
  let full = low ? 16 : 44;
  for (const p of seats) {
    if (full > 0 && p.x > 24 && p.z > -168 && p.y > 3.4 && p.y < 12 && R.chance(0.55)) {
      const n = p.r > 2.2 ? R.int(1, 3) : 1;
      for (let i = 0; i < n; i += 1) {
        const a = look(p.x, p.z) + Math.PI / 2;
        const o = (i - (n - 1) / 2) * 0.85;
        const [x, z] = [p.x + Math.cos(a) * o, p.z + Math.sin(a) * o];
        stood(x, z, R.pick(['sit', 'sit', 'sit', 'stand', 'lean', 'look']), p.y, p.z < -146 || p.x < 44);
        full -= 1;
      }
    }
  }
  /* boards stood against the rock while their owners look at it and think */
  const THICK = 0.035;
  [[128.6, -134.4, 'dhYellow'], [129.5, -134.8, 'dhWhite'], [130.3, -135, 'dhOrange'], [59.6, -127.6, 'dhWhite'], [60.6, -127.9, 'dhTeal']].forEach(([x, z, m], i) => {
    const y = shelf(x, z);
    const T = S.turned(x, y, z, 0.35 + i * 0.12);
    const rim = [[0, 0], [0.17, 0.16], [0.26, 0.6], [0.28, 1.2], [0.22, 1.75], [0.1, 2.12], [0, 2.22], [-0.1, 2.12], [-0.22, 1.75], [-0.28, 1.2], [-0.26, 0.6], [-0.17, 0.16]];
    const at = (o) => rim.map(([u, h]) => [u, h, o - h * 0.24]);
    T.face(m, ...at(THICK));
    T.face(m, ...at(-THICK).reverse());
    const [f, g] = [at(THICK), at(-THICK)];
    for (let k = 0; k < rim.length; k += 1) {
      const j = (k + 1) % rim.length;
      T.face(m, g[k], g[j], f[j], f[k]);
    }
    /* what it leans on */
    fallen(S, x + 0.12, y - 0.2, z - 1.15, 0.9, 1.9, 0.8, 0.4, 'dhShale', { square: 0.8, tilt: 0.04 });
  });
  /* where the track comes out: seats made of a board on a basket of stones,
   * and what they have carried in */
  for (const [x, z, a] of [[139, -150, 0.7], [145, -156, 0.5], [131, -147, 0.9]]) {
    const y = coast.floor(x, z);
    const T = S.turned(x, y, z, a);
    T.box('dhStoneDark', -0.95, -0.4, -0.24, 0.95, 0.46, 0.24);
    T.face('dhWhite', ...[[1.75, 0], [1.2, 0.27], [0.2, 0.36], [-0.9, 0.31], [-1.35, 0.16], [-1.35, -0.16], [-0.9, -0.31], [0.2, -0.36], [1.2, -0.27]].map(([u, v]) => [u, 0.56, v]));
    T.box('dhWhite', -1.3, 0.47, -0.2, 1.3, 0.555, 0.2);
    B.hidden(x - 1, y - 0.3, z - 0.7, x + 1, y + 0.56, z + 0.7, 'wall', 'seat');
  }
  for (const [x, z, m] of [[127, -127, 'dhOrange'], [127.7, -126.4, 'dhNavy'], [137, -131.4, 'dhRed'], [98, -134.6, 'dhYellow'], [on.x + 2.6, on.z - 4.6, 'dhTeal'], [on.x + 1.8, on.z - 5, 'dhIron']]) {
    const y = Math.hypot(x - on.x, z - on.z) < 6 ? 7.3 : shelf(x, z);
    B.box(m, x - 0.2, y, z - 0.15, x + 0.2, y + 0.52, z + 0.15);
    B.ball(m, x, y + 0.52, z, 0.19, 0.6);
  }
  const watch = [];
  for (let z = -60; z < 100; z += 14) {
    watch.push({ x: 20, z, hx: 0, hz: 0 });
  }

  const fleet = [
    /* two on the way (../fleet.js CLOSE), lifted over the shoulder ahead of whoever is on it */
    { kind: 'mark', x: -41, z: 3, yaw: 0.6, close: true },
    { kind: 'mark', x: 57, z: 86, yaw: 0.6, close: true },
    { kind: 'mark', x: 90, z: 214, yaw: 0.4 },
    { kind: 'mark', x: 30, z: 220, yaw: 1.2 },
    { kind: 'cruiser', x: 138, z: 226, yaw: 3.7, paint: 0 },
    { kind: 'rib', x: 60, z: 206, yaw: 4.5, paint: 0 },
    { kind: 'rib', x: 118, z: 178, yaw: 3.9, paint: 1 },
    { kind: 'cruiser', x: 60, z: 252, yaw: 4.6, paint: 2 },
    { kind: 'ski', x: 70, z: 178, roam: { r: 24, speed: 5 } },
    { kind: 'ski', x: 128, z: 168, roam: { r: 18, speed: 4 } },
    { kind: 'sitter', x: -30, z: 176, yaw: 4.4, paint: 1 },
    { kind: 'sitter', x: -38, z: 186, yaw: 4.8, paint: 3 },
    { kind: 'sitter', x: -22, z: 190, yaw: 4.2, paint: 5 },
  ];
  return {
    B, parts: B.P.list, ground: coast, spawn: B.spawn, watch, people: B.people, fleet, draw: (kit) => S.draw(kit, low),
  };
}

const STAIR = {
  id: ID,
  name: 'Devil\u2019s Stair',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real,
  place,
  look: LOOK,
  ribs: 2.1,
  rough: { face: 0.3, roll: 0.5 },
  rim: Object.assign([0x7f939e, 0x93a5ae, 0xa9b8be], { hang: SQUALLS }),
  air: { near: 700, far: 13000 },
  cull: 1500,
  sea: {
    sky: { sunColor: 0xfff3d6, low: 0xb9c6c4, high: 0x51707f, mist: 0.07, near: 600, far: 12000 },
    ink: { deep: 0x0a1d2c, navy: 0x12344a, blue: 0x19525f, teal: 0x1d766c, green: 0x58b692, glow: 0xdcf0b4, foam: 0xfbf8ea, foamShade: 0x9db4c6, line: 0x0a1826 },
    bed: { dye: 0.3, surge: 0.9, edge: 1.6, foam: 0.5, shoal: 0x1b5f68, shoalLit: 0x2f8a80, coral: 0x25423c, floor: 0x5c8272 },
  },
  light: {
    points: [[110, 8, -106], [60, 6, -120], [150, 12, -150], [0, 6, -200]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 34, mist: 0.05,
  },
  cardLens: { eye: [112, 9, 92], at: [20, 12, -60] },
  attract: { at: [60, 24, 130], wide: 120, deep: 90 },
};

export const CARD_LENS = STAIR.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(STAIR, shell, onProgress, options);
