/*
 * at/fog.js: Foghorn Ledge. A flat topped bluff of soft tan rock with a
 * tracking station on it, one enormous white ball and a field of dishes, and
 * half a mile of cold water in front of it with a ledge at the end. Inside the
 * break the reef stands out of the sea in teeth. Round the corner is a harbour
 * behind long arms of tipped stone, then a flat green shelf and the hills. The
 * fog lies on the sea all day a mile or two out and thinks about coming in.
 *
 * The bluff, the reef, the arms of the harbour, the station's own fence and
 * the footprints of its buildings are where they are (../real/fog.js). The
 * survey has the cliffs as banks, so they are stood up again here, by a face
 * that is all gullies: this rock is not strong enough to be sheer.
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
import { WORN } from '../coast.js';
import { KIND, sheet, wash } from '../ground.js';
import real from '../real/fog.js';
import {
  Shore, contour, cushion, fallen, rig,
} from '../shore.js';
import { SPOTS } from '../spots.js';
import { PRINTS } from '../cloth.js';

const ID = 'surffog';
/* the rig the quads go from: beside where the wave runs out, near enough for the
 * drop to be the first picture and far enough for the biggest set to pass */
const RIG = { x: 74, z: 240, y: 8.2, deg: 104 };

const ramp = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/*
 * NINE O'CLOCK ON A WINTER MORNING. The heats start early because the wind gets
 * up at noon. The sun is over the harbour, behind the boats: it is on the face
 * of the wave, which is how anybody has ever seen it, on the cliff, and full on
 * the front of the fog.
 */
const SKY = {
  sun: { color: 0xffeccc, intensity: 3.2, at: [38, 23, 40], soft: 1 },
  fill: { color: 0x9ab4d6, intensity: 0.95, at: [-34, 30, -30] },
  bounce: { color: 0xa8c4b8, intensity: 0.4, at: [20, -16, -20] },
  hemi: { sky: 0xc6d8e4, ground: 0x93a08e, intensity: 1.35 },
  fog: { color: 0xcfd9da, near: 2, far: 2.6 },
  sky: {
    top: 0x3d7ba6, mid: 0x8fbccc, haze: 0xcfe0de, bands: 26,
    cloud: 0xfffaf0, cloudOpacity: 0.8, cloudShade: 0xb8c4d4, cloudShadeOpacity: 0.6,
  },
  hills: { far: 0xb4c4c4, near: 0x9aaea6 },
  grade: { shadowTint: 0xb4c2dc, lightTint: 0xfff4de, saturation: 1.02, lift: 0.004, vignette: 0.17, warmth: 0.012 },
  air: 0xfff2d8,
};

const LOOK = {
  near: {
    grassLit: 0xaaa870, grass: 0x8a9a60, grassDeep: 0x6a8252, leafLit: 0x6f8a56, leaf: 0x456a48, leafDeep: 0x2e4c3e, fieldLit: 0x9aa45a, field: 0x7c8c4c, sand: 0xcfc6b0, sandDeep: 0xb8ac94, rockLit: 0x8f8872, rock: 0x6b6757, road: 0xb8a684, roadEdge: 0xa89c80,
  },
  far: {
    low: 0xaca868, lowDeep: 0x84925a, leafLit: 0x6d8450, leaf: 0x4c6a48, high: 0x98985e, highDeep: 0x647a50, rockLit: 0xa89870, rock: 0x7e7a62,
  },
  bare: 1.5,
  band: 9,
  banded: 0.2,
  wet: 1.7,
  sandWet: 0.7,
  /* nothing grows between the beach and the rock shelf: it was a green line */
  strand: 3.4,
  shade: 0x4a4668,
  woods: [330, 500],
  tops: 900,
  lanes: 1.3,
  crag: 1.9,
  patch: 760,
  /* the little town behind the harbour: clapboard and grey shingle */
  town: [0xf2e8d8, 0x8a7c78],
};

/* THE FOG: sheets of it lying on the sea from the south round to the north,
 * the furthest the tallest, each lit along its top and lost in the haze at its
 * foot. [from, to, how high, how lumpy, its seed, its foot, its head, how far]. */
const BANKS = [
  [1.36, 4.74, 0.118, 0.034, 1, 0xb9cad2, 0xfffbf0, 20],
  [1.6, 4.52, 0.088, 0.028, 2, 0xb3c4ce, 0xf6f4ec, 6],
  [1.9, 4.34, 0.056, 0.022, 3, 0xaec0ca, 0xe8ece8, -6],
  [2.3, 4.12, 0.03, 0.013, 4, 0xabbdc8, 0xd8e1e2, -14],
  /* and what has got in behind the hills and is looking over them */
  [4.55, 5.8, 0.094, 0.026, 5, 0xc6d2d2, 0xfffbf2, 30],
].map(([from, to, tall, lump, seed, foot, head, out]) => {
  const n = Math.round((to - from) * 90);
  return {
    out,
    colour: [foot, head],
    line: Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n;
      const a = from + (to - from) * u;
      const end = Math.min(1, Math.min(u, 1 - u) * 6) ** 0.6;
      const swell = Math.abs(Math.sin(a * 9.1 + seed)) * 0.55 + Math.abs(Math.sin(a * 23 + seed * 2.3)) * 0.3 + Math.abs(Math.sin(a * 57 + seed * 5)) * 0.15;
      const roll = 0.82 + 0.18 * Math.sin(a * 2.7 + seed * 1.7);
      return [a, -0.03, end * (tall * roll + lump * (swell - 0.5))];
    }),
  };
});

/*
 * THE HARBOUR IS STILL. The sea draws white water on any shoal, which is right
 * for the reef and wrong behind two miles of stone, and it knows one from the
 * other by nothing but how deep they are. So the chart it is handed has the
 * harbour dredged. The ground itself, and what a hull or a quad finds there,
 * are not touched.
 */
const ARM = [[703, -540], [718, -512], [737, -474], [756, -434], [775, -398], [794, -359], [813, -321], [834, -285], [852, -270], [872, -272], [966, -306], [1076, -346], [1185, -386], [1294, -424], [1400, -404], [1500, -386], [1600, -368]];
function stilled(bed) {
  const { n, x0, z0, size } = bed;
  const q = sheet(bed.d, n, n, 1);
  const inside = (x, z) => {
    if (x < 566 || z > -270) {
      return false;
    }
    let k = 0;
    while (k + 2 < ARM.length && ARM[k + 1][0] < x) {
      k += 1;
    }
    const [[ax, az], [bx, bz]] = [ARM[k], ARM[k + 1]];
    return z < (x < ARM[0][0] ? -560 : az + ((bz - az) * (x - ax)) / (bx - ax) - 6);
  };
  const deep = Math.round(255 * Math.sqrt(8 / 40));
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const o = j * n + i;
      if (q[o] > 8 && inside(x0 + ((i + 0.5) * size) / n, z0 + ((j + 0.5) * size) / n)) {
        q[o] = Math.max(q[o], deep);
      }
    }
  }
  /* and back into the text it came as (ground.js's unpack, the other way) */
  const out = [];
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const o = j * n + i;
      const [l, u] = [i ? q[o - 1] : 0, j ? q[o - n] : 0];
      const d = q[o] - (i && j ? l + u - q[o - n - 1] : l + u);
      let v = d < 0 ? -2 * d - 1 : 2 * d;
      do {
        out.push(String.fromCharCode((v & 127) | (v > 127 ? 128 : 0)));
        v >>= 7;
      } while (v);
    }
  }
  return btoa(out.join(''));
}

/* ------------------------------------------------------------------ */

/*
 * A SOFT CLIFF. A sheet along `edge` (below: places along the edge, each with
 * its way out, its foot and its top) from the foot to the top: gullies cut by
 * the rain from the top down, the buttresses it has not got to yet between
 * them, a fan of what came down at the foot of each, and its beds running
 * through all of it, sagging a little. A bed is painted along its whole length
 * and the back of a gully is painted dark, and nothing else is, or it is a
 * quilt. All of the relief stands OUT from the line, because the ground is
 * behind it and would show through.
 */
function crumble(S, edge, o) {
  const { R, low } = S;
  const LV = low ? [0, 0.2, 0.5, 0.84, 1] : [0, 0.09, 0.18, 0.27, 0.3, 0.41, 0.53, 0.575, 0.7, 0.81, 0.86, 1];
  const PAINT = low ? ['dhCliffTan', 'dhCliffTan', 'dhCliffPale', 'dhCliffSoil'] : ['dhCliffTan', 'dhCliffTan', 'dhCliffTan', 'dhCliffDeep', 'dhCliffTan', 'dhCliffTan', 'dhCliffPale', 'dhCliffTan', 'dhCliffTan', 'dhCliffDeep', 'dhCliffSoil'];
  const HARD = low ? -1 : 6;
  const SOFT = low ? -1 : 9;
  const last = LV.length - 1;
  const cols = edge.filter((e, i) => !low || i % 4 === 0).map(({
    x, z, s, nx, nz, lo, hi, q, near,
  }) => {
    if (q < 0.02) {
      return null;
    }
    const y0 = Math.min(lo + 0.6, S.coast.floor(x, z)) - 1.2;
    const n1 = Math.abs(wash(s, 1, 12, 5) + 0.3 * wash(s, 1, 5, 6));
    const n2 = Math.abs(wash(s, 1, 5.2, 15));
    /* nought at the back of a gully and one on the nose of a buttress */
    const rib = Math.min(1, n1 * 3.4) ** 0.7;
    const rill = Math.min(1, n2 * 3) ** 0.8;
    const nose = 0.6 + 0.4 * wash(s, 2, 38, 3);
    /* the lip is let down at the head of a gully, and is nowhere level */
    const y1 = mix(y0 - 1, hi - 0.3 + 0.3 * wash(s, 1, 7, 41) - Math.max(0, 0.9 * wash(s, 1, 31, 43)) - 1.5 * (1 - rib), q);
    const tall = y1 - y0;
    const pts = LV.map((v0, j) => {
      const v = j && j < last ? v0 + 0.05 * wash(s, j < 5 ? j * 0.2 : 5, 44, 17) : v0;
      const full = 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.12));
      const face = (2 + 3 * nose) * rib * full + 1.5 * rill * (0.35 + 0.65 * v) * (0.4 + 0.6 * rib);
      const fan = v < 0.34 ? (1 - v / 0.34) ** 1.4 * (2 + 4.4 * (1 - rib)) : 0;
      const bed = j === HARD || j === HARD + 1 ? 0.4 : (j === SOFT || j === SOFT + 1 ? -0.35 : 0);
      const out = 3.4 * (1 - v) ** 1.3 - 4.3 * v ** 1.1 + face + fan + 0.7 * wash(s, v * 30, 8, 9) * (v < 1 ? 1 : 0.3) + bed + (v < 1 ? R.range(-0.24, 0.24) : 0);
      return [x + nx * out, y0 + tall * v, z + nz * out];
    });
    /* over the edge, and back along the top until the ground has come up to it */
    const D = near ? [4.9, 6.1, 7.6, 9.8, 12] : [12, 24, 36, 48];
    const g = (d) => S.coast.floor(x - nx * d, z - nz * d);
    /* and over all of it that is between this and the next of these */
    const high = (d) => Math.max(...[-1.4, 0, 1.4].flatMap((w) => [-0.7, 0, 0.8, 1.6, 2.4].map((e) => S.coast.floor(x - nx * (d + e) - nz * w, z - nz * (d + e) + nx * w))));
    D.forEach((d, k) => pts.push([x - nx * d, k === D.length - 1 ? g(d) - 0.35 : mix(y0 - 1, near ? high(d) + 0.16 : Math.max(hi - 0.6, o.was(x - nx * d, z - nz * d)), q), z - nz * d]));
    return {
      x, z, s, nx, nz, y0, y1, pts, rib, near, q, lip: pts[last],
    };
  });
  /* the turf on top is rolled out along it, and never down through what is
   * under it: a fold there is a line of ink across the grass */
  for (let n = 0; n < 8; n += 1) {
    for (let i = 1; i + 1 < cols.length; i += 1) {
      const [a, b, c] = [cols[i - 1], cols[i], cols[i + 1]];
      if (a && b && c && a.near && b.near && c.near) {
        for (let j = last + 1; j + 1 < b.pts.length; j += 1) {
          b.pts[j][1] = Math.max(b.pts[j][1], (a.pts[j][1] + b.pts[j][1] + c.pts[j][1]) / 3);
        }
      }
    }
  }
  const st = low ? 6 : 1.5;
  const tri = (m, a, b, c, n) => {
    const q = S.bins.of(a[0], a[2], m);
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const k = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const w = k[0] * n[0] + k[1] * 0.4 + k[2] * n[1] < 0 ? -1 : 1;
    const l = (Math.hypot(...k) || 1) * w;
    for (const p of w > 0 ? [a, b, c] : [a, c, b]) {
      q.pos.push(p[0], p[1], p[2]);
      /* the turf on top is one field, and no fold in it is a line of ink */
      if (m === 'dhGrass') {
        q.nor.push(0, 1, 0);
      } else {
        q.nor.push(k[0] / l, k[1] / l, k[2] / l);
      }
    }
  };
  for (let i = 0; i + 1 < cols.length; i += 1) {
    const [a, b] = [cols[i], cols[i + 1]];
    if (!a || !b) {
      continue;
    }
    const wide = wash(a.s, 3, 70, 31);
    for (let j = 0; j + 1 < Math.min(a.pts.length, b.pts.length); j += 1) {
      /* the paint of a corner of it, `v` up and `g` of a buttress: a gully is
       * painted by the triangle, so that its shade comes down to a point */
      const paint = (v, g) => {
        if (j >= last) {
          return 'dhGrass';
        }
        if (a.pts[j][1] < 1 || (j > 1 && j < last - 1 && g < 0.08 + 0.36 * v)) {
          return 'dhCliffDeep';
        }
        /* the thin dark bed low down comes and goes */
        if (j === 3 && !low) {
          return wide + 0.5 * wash(a.s, 9, 19, 33) > -0.05 ? 'dhCliffDeep' : 'dhCliffTan';
        }
        return (j === HARD + 1 || j === HARD + 2) && wide > 0.1 ? 'dhCliffPale' : PAINT[j];
      };
      const [v0, v1] = [LV[j], LV[j + 1] || 1];
      const [p, q, r, t] = [a.pts[j], b.pts[j], b.pts[j + 1], a.pts[j + 1]];
      const nn = [a.nx, a.nz];
      const third = (x, y, z) => (x + y + z) / 3;
      if (Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) < Math.hypot(q[0] - t[0], q[1] - t[1], q[2] - t[2])) {
        tri(paint(third(v0, v0, v1), third(a.rib, b.rib, b.rib)), p, q, r, nn);
        tri(paint(third(v0, v1, v1), third(a.rib, a.rib, b.rib)), p, r, t, nn);
      } else {
        tri(paint(third(v0, v0, v1), third(a.rib, a.rib, b.rib)), p, q, t, nn);
        tri(paint(third(v0, v1, v1), third(a.rib, b.rib, b.rib)), q, r, t, nn);
      }
    }
    /* solid: three steps of it, each inside what is drawn, and the top where
     * the ground under it has not come up yet */
    if (i % (low ? 1 : 3) === 0) {
      const w = low ? st * 0.55 : st * 1.6;
      for (const [v0, v1] of low ? [[0, 0.2], [0.2, 0.5], [0.5, 0.84], [0.84, 1]] : [[0, 0.09], [0.09, 0.18], [0.18, 0.3], [0.3, 0.53], [0.53, 0.7], [0.7, 0.86], [0.86, 1]]) {
        /* as far out as the face is in the middle of the step */
        const [u, o2] = [a.pts[LV.findIndex((v) => v >= v0 - 0.01)], a.pts[LV.findIndex((v) => v >= v1 - 0.01)]];
        const p = [(u[0] + o2[0]) / 2, 0, (u[2] + o2[2]) / 2];
        const c = 2.4;
        S.B.hidden(p[0] - a.nx * c - (Math.abs(a.nz) * w + Math.abs(a.nx) * c), mix(a.y0, a.y1, v0), p[2] - a.nz * c - (Math.abs(a.nx) * w + Math.abs(a.nz) * c), p[0] - a.nx * c + (Math.abs(a.nz) * w + Math.abs(a.nx) * c), mix(a.y0, a.y1, v1) - 0.15, p[2] - a.nz * c + (Math.abs(a.nx) * w + Math.abs(a.nz) * c), 'wall', 'cliff');
      }
      if (!a.near && a.q > 0.4) {
        for (let j = last; j + 2 < a.pts.length; j += 1) {
          const [p, q] = [a.pts[j], a.pts[j + 1]];
          S.B.hidden(Math.min(p[0], q[0]) - Math.abs(a.nz) * w, Math.min(p[1], q[1]) - 6, Math.min(p[2], q[2]) - Math.abs(a.nx) * w, Math.max(p[0], q[0]) + Math.abs(a.nz) * w, (p[1] + q[1]) / 2, Math.max(p[2], q[2]) + Math.abs(a.nx) * w, 'wall', 'cliff');
        }
      }
    }
  }
  return cols.filter((c, i) => c && c.q > 0.6 && (low || i % 2 === 0));
}

/*
 * THE BEDS OF THE REEF. The whole floor in there is one pile of rock tipped on
 * its edge and planed off by the sea, so what is left is ridge after ridge,
 * all one way and all bending together, steep on the side they broke from.
 */
function ledges(S, [x0, x1, z0, z1], ok) {
  const { R, low } = S;
  const [ux, uz] = [0.5, 0.866];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const st = low ? 9 : 4;
  for (let v = -150; v < 150; v += low ? 11 : R.range(3.6, 7)) {
    let run = [];
    const end = () => {
      if (run.length > 2) {
        const n = run.length;
        const rows = run.map(([x, z, y, h, w, nx, nz], i) => {
          const k = Math.min(1, Math.min(i, n - 1 - i) / 1.5);
          const t = h * k * R.range(0.55, 1.35);
          return [[x + nx * w, y - 0.35, z + nz * w], [x + nx * w * 0.25, y + t, z + nz * w * 0.25], [x - nx * w * 0.2, y + t * 0.8, z - nz * w * 0.2], [x - nx * w * 0.5, y - 0.35, z - nz * w * 0.5]];
        });
        const m = R.pick(['dhShale', 'dhShale', 'dhShaleDeep']);
        for (let i = 0; i + 1 < n; i += 1) {
          for (let k = 0; k < 3; k += 1) {
            const [a, b, c, d] = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]];
            const q = S.bins.of(a[0], a[2], k === 2 ? 'dhShaleDeep' : m);
            const w = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
            const f = w[1] < 0 ? -1 : 1;
            const l = (Math.hypot(...w) || 1) * f;
            for (const p of f > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
              q.pos.push(...p);
              q.nor.push(w[0] / l, w[1] / l, w[2] / l);
            }
          }
        }
      }
      run = [];
    };
    const tall = R.range(0.35, 1.15);
    for (let u = -170; u < 170; u += st) {
      const bend = v + 0.0011 * u * u + 3 * wash(u, v, 60, 71);
      const [x, z] = [cx + ux * u + uz * bend, cz + uz * u - ux * bend];
      const y = S.coast.floor(x, z);
      if (x < x0 || x > x1 || z < z0 || z > z1 || !ok(x, z, y) || wash(u, v * 9, 13, 73) < 0.02) {
        end();
        continue;
      }
      run.push([x, z, y, tall * (0.7 + 0.5 * wash(u, v * 3, 9, 74)), R.range(1.1, 1.7) + tall, uz, -ux]);
    }
    end();
  }
}

/* A TOOTH OF THE REEF, `w` through and `h` out of the water, all of them leaning
 * the one way because it is one bed of rock tipped on its edge. */
function fang(S, x, z, w, h, m, top = null) {
  const { R, low } = S;
  const n = low ? 5 : 6;
  const y0 = Math.min(S.coast.floor(x, z), 0) - 1.6;
  const tip = [x + h * 0.3 + R.range(-0.2, 0.2) * w, h, z - h * 0.12 + R.range(-0.2, 0.2) * w];
  const spin = R.range(0, 1);
  const arm = Array.from({ length: n }, (_, i) => {
    const a = spin + (i / n) * Math.PI * 2;
    const r = w * R.range(0.6, 1.25);
    /* long the way the bed runs */
    const [u, v] = [Math.cos(a) * r * 0.72, Math.sin(a) * r * 1.35];
    return [u * 0.86 + v * 0.5, v * 0.86 - u * 0.5];
  });
  const RING = [[0, 1.25], [0.42, 1], [0.72, 0.62], [0.9, 0.3]];
  const rows = RING.map(([v, k]) => arm.map(([u, t]) => {
    const e = v ** 1.4 * R.range(0.86, 1.1);
    const j = k * R.range(0.72, 1.22);
    return [x + u * j + (tip[0] - x) * e, mix(y0, h, v) + R.range(-0.09, 0.09) * h, z + t * j + (tip[2] - z) * e];
  }));
  const put = (mat, ...p) => {
    const q = S.bins.of(x, z, mat);
    const [a, b, c] = p;
    const k = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const mid = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3);
    const w1 = k[0] * (mid[0] - x - (tip[0] - x) * 0.4) + k[1] * 0.5 + k[2] * (mid[2] - z) < 0 ? -1 : 1;
    const l = (Math.hypot(...k) || 1) * w1;
    for (const v of w1 > 0 ? p : [a, c, b]) {
      q.pos.push(...v);
      q.nor.push(k[0] / l, k[1] / l, k[2] / l);
    }
  };
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    for (let k = 0; k + 1 < rows.length; k += 1) {
      const mat = k === 0 ? 'dhShaleDeep' : m;
      put(mat, rows[k][i], rows[k][j], rows[k + 1][j]);
      put(mat, rows[k][i], rows[k + 1][j], rows[k + 1][i]);
    }
    put(top || m, rows[3][i], rows[3][j], tip);
  }
  for (const [v0, v1, k] of [[0, 0.5, 0.74], [0.5, 0.9, 0.42]]) {
    const u = (v0 + v1) / 2;
    const [px, pz] = [mix(x, tip[0], u ** 1.4), mix(z, tip[2], u ** 1.4)];
    S.B.hidden(px - w * k, mix(y0, h, v0), pz - w * k * 1.1, px + w * k, mix(y0, h, v1), pz + w * k * 1.1, 'wall', 'rock');
  }
}

/* Flat faces filed under where they stand, each turned to look away from `mid`. */
function shell(S, m, mid, faces) {
  const b = S.bins.of(mid[0], mid[2], m);
  for (const f of faces) {
    const [p, q, r] = f;
    const k = [(q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])];
    const w = k[0] * (p[0] - mid[0]) + k[1] * (p[1] - mid[1]) + k[2] * (p[2] - mid[2]) < 0 ? -1 : 1;
    const l = (Math.hypot(...k) || 1) * w;
    const g = w > 0 ? f : [...f].reverse();
    for (let i = 1; i + 1 < g.length; i += 1) {
      for (const v of [g[0], g[i], g[i + 1]]) {
        b.pos.push(...v);
        b.nor.push(k[0] / l, k[1] / l, k[2] / l);
      }
    }
  }
}

/* A STONE OFF A LORRY, `r` or so half through: six rough faces, less the one
 * it lies on, because there are two miles of them. */
function stone(S, x, y, z, r, m) {
  const { R } = S;
  const a = R.range(0, 6.28);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const [w, h, d] = [r * R.range(0.95, 1.4), r * R.range(0.6, 0.95), r * R.range(0.75, 1.05)];
  const [tx, tz] = [R.range(-0.4, 0.4), R.range(-0.4, 0.4)];
  const v = [];
  for (const j of [-1, 1]) {
    for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [p, q] = [i * w * R.range(0.72, 1.08), k * d * R.range(0.72, 1.08)];
      const e = j * h * R.range(0.8, 1.1);
      v.push([x + p * c - q * s + e * tx, y + e + p * tx * 0.8 + q * tz * 0.8, z + p * s + q * c + e * tz]);
    }
  }
  shell(S, m, [x, y, z], [[v[4], v[5], v[6], v[7]], ...[0, 1, 2, 3].map((i) => [v[i], v[(i + 1) % 4], v[4 + ((i + 1) % 4)], v[4 + i]])]);
  const [ex, ez] = [(Math.abs(c) * w + Math.abs(s) * d) * 0.8, (Math.abs(s) * w + Math.abs(c) * d) * 0.8];
  S.B.hidden(x - ex, y - h, z - ez, x + ex, y + h * 0.9, z + ez, 'wall', 'stone');
}

/* A pad of leaves with an underside, for a tree somebody can fly under. */
function tuft(S, x, y, z, r, h, m, n = 8) {
  const { R } = S;
  const b = S.bins.of(x, z, m);
  const spin = R.range(0, 6.28);
  const lump = Array.from({ length: n }, () => R.range(0.84, 1.14));
  const at = (i, k, v) => {
    const a = spin + ((i % n) / n) * Math.PI * 2;
    const q = r * k * lump[i % n];
    return [Math.cos(a) * q, h * v, Math.sin(a) * q];
  };
  const put = (p) => {
    b.pos.push(x + p[0], y + p[1], z + p[2]);
    const v = [p[0] / r, p[1] / h - 0.1, p[2] / r];
    const l = Math.hypot(...v) || 1;
    b.nor.push(v[0] / l, v[1] / l, v[2] / l);
  };
  const [lo, hi] = [[0, -0.42 * h, 0], [0, h, 0]];
  const RING = [[0.78, -0.34], [1, 0.12], [0.7, 0.72]];
  for (let i = 0; i < n; i += 1) {
    [lo, at(i, ...RING[0]), at(i + 1, ...RING[0]), at(i, ...RING[2]), hi, at(i + 1, ...RING[2])].forEach(put);
    for (const k of [0, 1]) {
      const [a, c, d, e] = [at(i, ...RING[k]), at(i + 1, ...RING[k]), at(i, ...RING[k + 1]), at(i + 1, ...RING[k + 1])];
      [a, d, c, c, d, e].forEach(put);
    }
  }
}

/* A CYPRESS that has had the wind off the sea all its life: a bare leg or two,
 * leaning, and its leaves in flat pads streaming away from it. */
function cypress(S, x, z, h, near) {
  const { R, B, low } = S;
  const y = S.coast.floor(x, z);
  const [lx, lz] = [0.26 + R.range(0, 0.14), 0.12 + R.range(-0.1, 0.12)];
  const at = (v, o = 0, p = 0) => [x + h * (lx * v * v + o), y + h * v, z + h * (lz * v * v + p)];
  B.cyl('dhBark', [x, y - 0.6, z], at(0.4), 0.1 + h * 0.022, near && !low ? 7 : 5, 0.07 + h * 0.016);
  B.cyl('dhBark', at(0.38), at(0.82), 0.07 + h * 0.016, 5, 0.05);
  const m = R.pick(['dhPlantDark', 'dhGumDeep', 'dhGumDeep']);
  const n = low ? 3 : (near ? 7 : 5);
  for (let i = 0; i < n; i += 1) {
    const v = 0.5 + 0.46 * (i / (n - 1));
    const w = (0.2 + 0.16 * Math.sin((Math.PI * (i + 0.8)) / n)) * R.range(0.8, 1.12);
    const a = i * 2.4 + R.range(-0.4, 0.4);
    const p = at(v, Math.cos(a) * 0.24 * (1.2 - v) + 0.07 * i * (4 / n), Math.sin(a) * 0.3 * (1.15 - v));
    if (near && !low && i < n - 1) {
      B.cyl('dhBark', at(v - 0.14), p, 0.035 + h * 0.006, 4);
    }
    tuft(S, ...p, h * w, h * w * 0.5, i % 3 === 2 ? 'dhPlantDark' : m, near && !low ? 9 : 7);
  }
  B.cap('dhBark', [x, y - 0.5, z], at(0.55), 0.12 + h * 0.02, { draw: false });
  B.cap('dhBark', at(0.62, 0.03), at(0.88, 0.03), h * 0.22, { draw: false });
}

/* A BOWL that listens, `r` across from its middle, on a post: it looks along
 * `az` (as a house is turned) and `el` up. */
function dish(S, x, y, z, r, az, el, post = r * 1.1) {
  const n = S.low ? 9 : 20;
  const T = S.turned(x, y, z, az);
  const [c, s] = [Math.cos(el), Math.sin(el)];
  const up = post + r * 0.25;
  /* its own frame: `f` out along the way it looks, `a` across, `b` up it */
  const at = (f, a, b) => [f * c - b * s, up + f * s + b * c, a];
  const w = r * 0.12;
  T.box('dhConcrete', -r * 0.36, -0.6, -r * 0.36, r * 0.36, post * 0.35, r * 0.36);
  T.box('dhWhite', -r * 0.2, post * 0.35, -r * 0.2, r * 0.2, up - r * 0.1, r * 0.2);
  T.box('dhMetal', -r * 0.3, up - r * 0.22, -r * 0.42, r * 0.22, up + r * 0.18, r * 0.42, true);
  const ring = (k) => Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return at(r * 0.2 + 0.42 * r * k * k, Math.cos(t) * r * k, Math.sin(t) * r * k);
  });
  const K = S.low ? [0.12, 0.6, 1] : [0.1, 0.4, 0.72, 1];
  const rings = K.map(ring);
  for (let k = 0; k + 1 < K.length; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      const [p, q, g, h] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      T.face('dhWhite', p, q, g, h);
      T.face(k === 0 ? 'dhMetal' : 'dhWhite', q, p, h, g);
    }
  }
  /* the three legs and what they hold where it all comes to a point */
  const f = at(r * 1.02, 0, 0);
  for (let i = 0; i < 3; i += 1) {
    const t = Math.PI / 2 + (i * Math.PI * 2) / 3;
    S.B.cyl('dhMetal', T.at(...at(r * 0.56, Math.cos(t) * r * 0.9, Math.sin(t) * r * 0.9)), T.at(...f), Math.max(0.05, w * 0.3), 4);
  }
  S.B.ball('dhMetal', ...T.at(...f), Math.max(0.16, r * 0.075), 1);
  for (const q of S.low ? [0.8] : [0.55, 0.82]) {
    const rim = (i) => T.at(...at(r * 0.2 + 0.42 * r * q * q, Math.cos((i * Math.PI) / 4) * r * q, Math.sin((i * Math.PI) / 4) * r * q));
    for (let i = 0; i < 8; i += 1) {
      S.B.cap('dhMetal', rim(i), rim(i + 1), r * 0.15, { draw: false });
    }
  }
  const o = T.at(...at(r * 0.36, 0, 0));
  S.B.hidden(x - r * 0.4, y - 0.4, z - r * 0.4, x + r * 0.4, y + up - r * 0.2, z + r * 0.4, 'wall', 'dish');
  S.B.hidden(o[0] - r * 0.62, o[1] - r * 0.6, o[2] - r * 0.62, o[0] + r * 0.62, o[1] + r * 0.6, o[2] + r * 0.62, 'wall', 'dish');
}

/* THE BALL: white panels bolted edge to edge round a dish nobody ever sees. The
 * panels are triangles and the seams between them are what says how big it is. */
function radome(S, x, y, z, r) {
  const { low } = S;
  const g = (1 + Math.sqrt(5)) / 2;
  const P = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const unit = (v) => {
    const l = Math.hypot(...v);
    return v.map((q) => q / l);
  };
  const mid = (a, b) => unit(a.map((q, i) => q + b[i]));
  let T = F.map((f) => f.map((i) => unit(P[i])));
  const split = (all) => all.flatMap(([a, b, c]) => {
    const [d, e, f] = [mid(a, b), mid(b, c), mid(c, a)];
    return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]];
  });
  T = split(T);
  const seams = new Map();
  for (const t of T) {
    for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const k = [a, b].map((v) => v.map((q) => q.toFixed(3)).join()).sort().join('|');
      seams.set(k, [a, b]);
    }
  }
  T = low ? T : split(split(T));
  const q = S.bins.of(x, z, 'dhWhite');
  for (const t of T) {
    for (const v of t) {
      q.pos.push(x + v[0] * r, y + v[1] * r, z + v[2] * r);
      q.nor.push(...v);
    }
  }
  if (!low) {
    const s = S.bins.of(x, z, 'dhConcrete');
    for (const [a, b] of seams.values()) {
      const line = [a, mid(a, mid(a, b)), mid(a, b), mid(mid(a, b), b), b];
      for (let i = 0; i + 1 < line.length; i += 1) {
        const [u, v] = [line[i], line[i + 1]];
        const n = mid(u, v);
        const d = v.map((k, j) => k - u[j]);
        const w = unit([n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]]).map((k) => k * 0.045);
        const p = (e, sgn) => [x + e[0] * (r + 0.03) + w[0] * sgn, y + e[1] * (r + 0.03) + w[1] * sgn, z + e[2] * (r + 0.03) + w[2] * sgn];
        for (const c of [p(u, 1), p(u, -1), p(v, -1), p(u, 1), p(v, -1), p(v, 1)]) {
          s.pos.push(...c);
          s.nor.push(...n);
        }
      }
    }
  }
  for (const [k, a, b] of [[0.66, -0.75, -0.5], [0.86, -0.5, -0.2], [0.97, -0.2, 0.2], [0.9, 0.2, 0.44], [0.76, 0.44, 0.66], [0.55, 0.66, 0.85], [0.3, 0.85, 0.97]]) {
    S.B.hidden(x - r * k * 0.8, y + r * a, z - r * k * 0.8, x + r * k * 0.8, y + r * b, z + r * k * 0.8, 'wall', 'radome');
    S.B.hidden(x - r * k, y + r * a, z - r * k * 0.42, x + r * k, y + r * b, z + r * k * 0.42, 'wall', 'radome');
    S.B.hidden(x - r * k * 0.42, y + r * a, z - r * k, x + r * k * 0.42, y + r * b, z + r * k, 'wall', 'radome');
  }
}

/* A boat lying to her anchor in still water: `sail` for one with a mast and a
 * sail rolled along the boom, or a wheelhouse and two long poles for fishing. */
function moored(S, x, z, l, yaw, m, band, sail) {
  const T = S.turned(x, 0, z, yaw);
  const b = l * (sail ? 0.15 : 0.18);
  const h = l * 0.085 + 0.35;
  const ST = [[-0.5, 0.78, 1], [-0.2, 1, 0.94], [0.15, 0.94, 1], [0.38, 0.5, 1.12], [0.52, 0.02, 1.26]];
  for (let i = 0; i + 1 < ST.length; i += 1) {
    const [[u0, k0, h0], [u1, k1, h1]] = [ST[i], ST[i + 1]];
    for (const s of [1, -1]) {
      const p = (u, k, y) => [u * l, y, s * b * k];
      const f = (mat, ...q) => T.face(mat, ...(s > 0 ? q : q.reverse()));
      f(m, p(u0, k0 * 0.7, -0.4), p(u1, k1 * 0.6, -0.4), p(u1, k1, h * h1 * 0.72), p(u0, k0, h * h0 * 0.72));
      f(band, p(u0, k0, h * h0 * 0.72), p(u1, k1, h * h1 * 0.72), p(u1, k1, h * h1), p(u0, k0, h * h0));
      f('dhFrame', p(u0, k0, h * h0), p(u1, k1, h * h1), [u1 * l, h * h1, 0], [u0 * l, h * h0, 0]);
    }
  }
  T.face(m, [-0.5 * l, -0.4, -b * 0.55], [-0.5 * l, -0.4, b * 0.55], [-0.5 * l, h, b * 0.78], [-0.5 * l, h, -b * 0.78]);
  const pole = (a, c, r) => S.B.cyl('dhMetal', T.at(...a), T.at(...c), r, 4);
  if (sail) {
    T.box('dhWhite', -0.22 * l, h, -b * 0.5, 0.14 * l, h + 0.55, b * 0.5);
    const top = l * 1.28 + h;
    pole([0.08 * l, h, 0], [0.08 * l, top, 0], 0.07);
    pole([0.08 * l, h + 1.3, 0], [-0.36 * l, h + 1.2, 0], 0.05);
    T.box(band, -0.35 * l, h + 1.28, -0.16, 0.05 * l, h + 1.6, 0.16, true);
    for (const s of [-1, 1]) {
      pole([0.08 * l, h + top * 0.55, 0], [0.08 * l, h + top * 0.53, s * b * 0.7], 0.03);
    }
    for (const u of [-0.49, 0.51]) {
      S.B.wire('dhWire', T.at(0.08 * l, top - 0.1, 0), T.at(u * l, h * 1.1, 0), 0, 0.025);
    }
    S.B.cap('dhMetal', T.at(0.08 * l, h, 0), T.at(0.08 * l, top, 0), 0.12, { draw: false });
  } else {
    T.box('dhWhite', 0.02 * l, h, -b * 0.62, 0.3 * l, h + 2, b * 0.62);
    T.box('dhWindow', 0.015 * l, h + 1.15, -b * 0.63, 0.305 * l, h + 1.7, b * 0.63);
    T.box(band, 0, h + 2, -b * 0.7, 0.33 * l, h + 2.16, b * 0.7, true);
    pole([0.05 * l, h + 2, 0], [0.05 * l, h + l * 0.62, 0], 0.08);
    for (const s of [-1, 1]) {
      pole([0.02 * l, h + 0.6, s * b * 0.8], [-0.04 * l, h + l * 0.72, s * b * (1.3 + (l % 1))], 0.06);
    }
    T.box('dhMetal', -0.42 * l, h, -b * 0.3, -0.28 * l, h + 0.9, b * 0.3);
  }
  S.solid(x, z, l * 0.46, b * 0.9, yaw, -0.5, h + (sail ? 0.6 : 2.1), 'boat');
}

function place({ low, coast }) {
  const B = new Pole();
  B.people = [];
  B.rocks = [];
  const S = new Shore(coast, B, { low, seed: 1975 });
  const { R } = S;

  /* ---- the ground as it was surveyed, kept, because it is about to move ---- */
  const keep = (g) => Object.assign(Object.create(Object.getPrototypeOf(g)), g, { H: g.H.slice() });
  /* the coarse half of the survey cuts a corner off the bluff under the biggest
   * block the station has, and the block is there: so is what it stands on */
  for (const q of coast.houses) {
    if (q.x < 300 && q.z < -800 && q.z > -900 && Math.max(q.w, q.d) > 7) {
      const g = coast.mid;
      for (let o = 0; o < g.H.length; o += 1) {
        const d = Math.hypot(g.x0 + (o % g.nx) * g.step - q.x, g.z0 + Math.floor(o / g.nx) * g.step - q.z);
        if (d < 34) {
          g.H[o] = Math.max(g.H[o], 34 - 10 * ramp(d, 24, 34));
        }
      }
    }
  }
  const [fine, mid] = [keep(coast.fine), keep(coast.mid)];
  const h0 = (x, z) => (fine.has(x, z) ? fine.at(x, z) : mid.at(x, z));
  const over = (x, z) => h0(x, z) - 14 - 3 * wash(x, z, 40, 7);
  /*
   * THE EDGE, as places a stride apart along the contour that runs halfway up
   * the survey's bank: which way is out, what is at the foot and what is on
   * top, and how much of a cliff it is. It is all of one to the south and the
   * west, where the sea is at it, and none round on the harbour side, which is
   * a bank with bushes on it. The ground and the face both take their numbers
   * from here, or one of them comes through the other.
   */
  const lines = contour(over, [174, 700, -1040, -470], 4);
  const EDGES = lines.map((line) => {
    const V = [];
    let [want, gone] = [0, 0];
    for (let k = 0; k + 1 < line.length; k += 1) {
      const [a, b] = [line[k], line[k + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
      for (; gone + l >= want; want += 1.5) {
        const t = (want - gone) / l;
        V.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, s: want });
      }
      gone += l;
    }
    V.forEach((v, i) => {
      const [p, q] = [V[Math.max(0, i - 5)], V[Math.min(V.length - 1, i + 5)]];
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      [v.nx, v.nz] = [(q.z - p.z) / l, -(q.x - p.x) / l];
      v.near = fine.has(v.x, v.z);
      const h = (d) => h0(v.x + v.nx * d, v.z + v.nz * d);
      /* as far each way as the bank goes on being one */
      const go = (d, way, step) => {
        let [at, most] = [d, v.near ? 26 : 44];
        while (at < most && (h(way * at) - h(way * (at + step))) * way > 0.42 * step) {
          at += step / 2;
        }
        return at;
      };
      const k = v.near ? 4 : 16;
      v.out = go(k * 1.5, 1, k);
      v.lo = Math.max(-0.8, h(v.out));
      v.in = go(k * 1.5, -1, k);
      v.hi = h(-v.in);
      v.q = ramp(v.hi - v.lo, 9, 15) * (1 - ramp(v.x, 500, 548) * ramp(-v.z, 612, 650)) * (1 - ramp(-v.z, 960, 1010));
    });
    /* its numbers change along it as a hill's do, and not as a survey's */
    for (const k of ['lo', 'hi', 'q', 'in', 'out']) {
      const was = V.map((v) => v[k]);
      V.forEach((v, i) => {
        let [sum, n] = [0, 0];
        for (let j = Math.max(0, i - 5); j <= Math.min(V.length - 1, i + 5); j += 1) {
          sum += was[j];
          n += 1;
        }
        v[k] = sum / n;
      });
    }
    return V;
  }).filter((V) => V.length > 40 && V.some((v) => v.q > 0.8));
  /* the nearest of it to every place on a grid, and how far */
  const by = (g, most) => {
    const D = new Float32Array(g.nx * g.nz).fill(1e3);
    const E = [];
    for (const V of EDGES) {
      for (const v of V) {
        for (let j = Math.max(0, Math.ceil((v.z - most - g.z0) / g.step)); j <= Math.min(g.nz - 1, (v.z + most - g.z0) / g.step); j += 1) {
          for (let i = Math.max(0, Math.ceil((v.x - most - g.x0) / g.step)); i <= Math.min(g.nx - 1, (v.x + most - g.x0) / g.step); i += 1) {
            const o = j * g.nx + i;
            const d = Math.hypot(g.x0 + i * g.step - v.x, g.z0 + j * g.step - v.z);
            if (d < D[o]) {
              D[o] = d;
              E[o] = v;
            }
          }
        }
      }
    }
    return [D, E];
  };
  /* Where the quads go from: hard up behind the edge, over the beach, because
   * a yard further back there is only grass in front of them. */
  const LEDGE = EDGES.flat().filter((v) => v.nz > 0.9 && v.q > 0.9).reduce((a, v) => (Math.abs(v.x - 424) < Math.abs(a.x - 424) ? v : a), { x: 1e4 });
  [LEDGE.px, LEDGE.pz] = [LEDGE.x - LEDGE.nx * 9.6, LEDGE.z - LEDGE.nz * 9.6];
  for (const g of [coast.fine, coast.mid]) {
    const was = g === coast.fine ? fine : mid;
    const [far, at] = by(g, 42);
    for (let j = 1; j < g.nz - 1; j += 1) {
      for (let i = 1; i < g.nx - 1; i += 1) {
        const o = j * g.nx + i;
        const x = g.x0 + i * g.step;
        const z = g.z0 + j * g.step;
        const e = at[o];
        if (!e || e.q < 0.02 || (g === coast.mid && fine.has(x, z))) {
          continue;
        }
        const h = was.H[o];
        const d = far[o] * ((x - e.x) * e.nx + (z - e.z) * e.nz > 0 ? -1 : 1);
        let to = h;
        if (d > (g === coast.fine ? 4 : 14)) {
          to = mix(Math.max(h, e.hi - 0.5), h, ramp(d, e.in + 2, e.in + 14));
        } else if (d > 0) {
          to = Math.min(h, mix(e.lo, e.hi, 0.22));
        } else {
          to = mix(Math.min(h, e.lo + 0.5), h, ramp(-d, e.out + 1, e.out + 12));
        }
        g.H[o] = mix(h, to, e.q);
      }
    }
    /* what has been cut and filled is rubbed down on top, or every seam in it
     * is a line of ink across the grass */
    for (let n = 0; n < 6; n += 1) {
      const H = g.H.slice();
      for (let o = g.nx + 1; o < H.length - g.nx - 1; o += 1) {
        const e = at[o];
        if (!e || e.q < 0.02 || far[o] < (g === coast.fine ? 7.4 : 24) || (g === coast.fine ? 0 : far[o] > 40)) {
          continue;
        }
        if (over(g.x0 + (o % g.nx) * g.step, g.z0 + Math.floor(o / g.nx) * g.step) > 0) {
          const low4 = [o - 1, o + 1, o - g.nx, o + g.nx].map((q) => (far[q] < (g === coast.fine ? 4.1 : 15) ? H[o] : H[q]));
          g.H[o] = H[o] * 0.4 + (low4[0] + low4[1] + low4[2] + low4[3]) * 0.15;
        }
      }
    }
  }

  /* what the ground is: sand under the cliff, and the reef past it bare; grass
   * on top, with the path along the edge that everybody who comes here has had
   * a hand in, and tarmac only round what the station has built */
  {
    const C = coast.kinds;
    const [edge, at] = by({ x0: C.x0 + C.step / 2, z0: C.z0 + C.step / 2, step: C.step, nx: C.nx, nz: C.nz }, 24);
    for (let j = 0; j < C.nz; j += 1) {
      for (let i = 0; i < C.nx; i += 1) {
        const x = C.x0 + (i + 0.5) * C.step;
        const z = C.z0 + (j + 0.5) * C.step;
        const o = j * C.nx + i;
        const h = coast.floor(x, z);
        const top = over(x, z) > 0;
        if (z > -556 && z < -462 + 9 * wash(x, z, 30, 2) && x > 336 && x < 742 && h < 9) {
          C.k[o] = KIND.sand;
        } else if (z >= -478 && x < 860) {
          /* sand, a hand's breadth of trodden grit, rock: the map blends one
           * kind into the next and what is halfway from sand to rock is grass */
          C.k[o] = z < -462 + 9 * wash(x, z, 30, 2) + 2.2 * C.step ? WORN : KIND.rock;
        } else if (top) {
          const built = coast.houses.some((q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(q.w, q.d) + 4);
          const off = edge[o] - 11.5 - 1.6 * wash(x, z, 25, 61);
          const lane = off > 0 && off < C.step * 1.05 && at[o].q > 0.4;
          if (C.k[o] === KIND.paved && !built) {
            C.k[o] = KIND.pasture;
          }
          if (lane) {
            C.k[o] = KIND.road;
          } else if (C.k[o] === KIND.rock || C.k[o] === KIND.sand || C.k[o] === KIND.plough) {
            C.k[o] = KIND.pasture;
          }
        } else if (h < 2.4 && z < -560 && x < 700) {
          C.k[o] = x > 560 ? KIND.sand : KIND.rock;
        } else if (C.k[o] === KIND.paved && h > 5) {
          C.k[o] = KIND.none;
        }
      }
    }
  }

  /* a path for feet, but for the track the station's own trucks go round on */
  coast.lane = (x, z) => (x > 300 && x < 500 && z < -738 ? 2.1 : 1.3);


  /* ---- the cliff ---- */
  const rim = EDGES.flatMap((V) => crumble(S, V, { was: h0 }));
  /* what it dropped last winter, in heaps at the foot */
  for (const c of rim) {
    if (!R.chance(low ? 0.12 : 0.34) || c.y1 - c.y0 < 14) {
      continue;
    }
    const n = low ? 1 : R.int(2, 5);
    for (let i = 0; i < n; i += 1) {
      const o = 6.5 + R.range(0, 5) * (i ? 1 : 0.4);
      const [x, z] = [c.x + c.nx * o - c.nz * R.range(-2, 2), c.z + c.nz * o + c.nx * R.range(-2, 2)];
      const y = coast.floor(x, z);
      const r = R.range(0.35, 1) + (R.chance(0.12) && !(x > 436 && x < 586) ? 1.1 : 0);
      if (y > 0.2) {
        fallen(S, x, y - 0.3, z, r * 1.1, r * R.range(0.9, 1.4), r, R.range(0, 6), R.pick(['dhCliffTan', 'dhCliffPale', 'dhCliffPale', 'dhCliffDeep']), { square: 0.7, tilt: 0.3, sides: low ? 0 : 5 });
      }
    }
  }

  /* ---- the reef: the beds of it, and teeth all through the inside, and one a
   * long way out that the birds have painted ---- */
  ledges(S, [300, 446, -446, -214], (x, z, y) => y > -0.1 && y < 1.6);
  fang(S, 220, -250, 4.2, 12.5, 'dhShaleTan', 'dhWhite');
  fang(S, 227, -259, 3, 6.8, 'dhShaleTan', 'dhShalePale');
  fang(S, 212, -241, 2.2, 4.4, 'dhShale');
  fang(S, 232, -250, 1.8, 3, 'dhShale');
  const TEETH = ['dhShale', 'dhShale', 'dhShaleTan', 'dhShaleTan', 'dhShaleDeep'];
  const water = [];
  const clump = (x, z, h) => {
    const m = R.pick(TEETH);
    fang(S, x, z, h * R.range(0.3, 0.46), h, m, h > 3.4 && R.chance(0.5) ? 'dhShalePale' : null);
    for (let i = low ? 0 : R.int(0, 3); i > 0; i -= 1) {
      const a = R.range(-0.5, 0.5) + (R.chance(0.5) ? 1.05 : 4.19);
      const r = h * R.range(0.5, 1);
      const k = h * R.range(0.3, 0.66);
      fang(S, x + Math.cos(a) * r, z + Math.sin(a) * r, k * R.range(0.34, 0.5), k, m);
    }
    water.push([x, z, h]);
  };
  for (const [x, z, y] of S.scatter(low ? 40 : 84, [196, 446, -462, -206], 9, (px, pz, y) => y > -2.7 && y < 1.3 && wash(px * 0.86 + pz * 0.5, pz * 0.2 - px * 0.1, 15, 51) > -0.12)) {
    clump(x, z, (R.chance(0.2) ? R.range(3.8, 7) : R.range(1.3, 3.2)) + Math.max(0, y) * 0.6);
  }
  for (const [x, z] of S.scatter(low ? 6 : 16, [150, 330, -330, -205], 21, (px, pz, y) => y < -0.4 && y > -4.4)) {
    clump(x, z, R.range(1.8, 5));
  }
  /* weed made fast to the feet of them, all of it lying the way the water is
   * going */
  const WEED = [];
  for (const [x, z, h] of water) {
    if (R.chance(low ? 0.2 : 0.4) && coast.floor(x, z) < -1) {
      WEED.push([x, z, low ? 3 : 6, h * 0.4]);
    }
  }
  /* and beds of it lying on top over the deeper holes */
  for (const [x, z, n] of [[190, -392, 34], [262, -352, 26], [246, -420, 30], [214, -470, 24], [500, -330, 24]]) {
    WEED.push([x, z, low ? n >> 2 : n, 0]);
  }
  for (const [x0, z0, many, foot] of WEED) {
    for (let i = 0; i < many; i += 1) {
      const a = -0.7 + R.range(-0.24, 0.24);
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const spread = foot || 3.6 * many ** 0.5;
      const [x, z] = [x0 + R.range(-1, 1) * spread, z0 + R.range(-0.6, 0.6) * spread];
      const r = foot * R.range(1.2, 3);
      const l = R.range(2.2, 5.4);
      const w = R.range(0.14, 0.32);
      const q = S.bins.of(x, z, 'dhKelp');
      const bow = R.range(-0.5, 0.5) * l;
      const p = (t, k) => [x + c * (r + l * t) - n * (w * k + bow * t * t), 0.07 + 0.04 * Math.sin(t * 9 + i), z + n * (r + l * t) + c * (w * k + bow * t * t)];
      for (let k = 0; k < 3; k += 1) {
        const [s, e] = [k / 3, (k + 1) / 3];
        const v = [p(s, 1), p(s, -1), p(e, k === 2 ? -0.3 : -1), p(e, k === 2 ? 0.3 : 1)];
        for (const f of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
          q.pos.push(...v[f]);
          q.nor.push(0, 1, 0);
        }
      }
    }
  }

  /* ---- the arms of the harbour: stone tipped off a lorry, every block its own
   * way up, along the ridge of it that the survey found ---- */
  const STONE = ['dhRockGrey', 'dhShalePale', 'dhShale', 'dhShaleTan', 'dhRockGrey'];
  {
    let go = 0;
    for (let k = 0; k + 1 < ARM.length; k += 1) {
      const [a, b] = [ARM[k], ARM[k + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [tx, tz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const T = S.turned((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(tz, tx));
      /* what is under the stones, so that no sea shows between them */
      const [w, h] = [l / 2 + 1, 4];
      T.face('dhShaleDeep', [-w, -2, 8.5], [w, -2, 8.5], [w, h, 1.6], [-w, h, 1.6]);
      T.face('dhShaleDeep', [w, -2, -8.5], [-w, -2, -8.5], [-w, h, -1.6], [w, h, -1.6]);
      T.face('dhShaleDeep', [-w, h, -1.6], [-w, h, 1.6], [w, h, 1.6], [w, h, -1.6]);
      const near = Math.min(Math.hypot(a[0] - 420, a[1] + 500), Math.hypot(b[0] - 420, b[1] + 500));
      const r0 = (near > 620 ? 2.6 : (near > 420 ? 2.1 : 1.75)) * (low ? 1.45 : 1);
      for (; go < l; go += r0 * 1.6) {
        const [x, z] = [a[0] + tx * go, a[1] + tz * go];
        for (const way of [-1, 1]) {
          /* down each side as far as the water */
          for (let o = way < 0 ? 0 : r0 * 1.7; o < 19; o += r0 * 1.7) {
            const [u, v] = [x - tz * o * way, z + tx * o * way];
            const g = coast.floor(u, v);
            const y = Math.max(3.4 - o * 0.52, g + r0 * 0.2, -0.8);
            if (o > r0 && g < -1.2 && y < -0.3) {
              break;
            }
            stone(S, u + R.range(-0.6, 0.6), y - r0 * 0.1 + R.range(-0.3, 0.3), v + R.range(-0.6, 0.6), r0 * R.range(0.8, 1.2), R.pick(STONE));
          }
        }
      }
      go -= l;
      S.solid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2, 6.4, Math.atan2(tz, tx), -2, 2.2, 'stones');
      S.solid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2, 2.6, Math.atan2(tz, tx), 2, 5.2, 'stones');
    }
    /* the light at the end of it, and the horn that the place is named for on
     * the elbow */
    for (const [x, z, h] of [[1596, -368, 9], [838, -276, 7]]) {
      B.cyl('dhConcrete', [x, 3, z], [x, 5.6, z], 1.9, 10);
      B.cyl('dhWhite', [x, 5.6, z], [x, 5.6 + h, z], 0.75, 10);
      B.cap('dhWhite', [x, 3, z], [x, 5, z], 1.7, { draw: false });
      B.cap('dhWhite', [x, 5.6, z], [x, 5.6 + h, z], 0.72, { draw: false });
      B.cyl('dhTorii', [x, 5.6 + h * 0.42, z], [x, 5.6 + h * 0.66, z], 0.78, 10);
      B.cyl('dhMetal', [x, 5.6 + h, z], [x, 5.75 + h, z], 1.2, 10);
      B.cyl('dhWindowLit', [x, 5.75 + h, z], [x, 6.7 + h, z], 0.46, 8);
      B.cyl('dhTorii', [x, 6.7 + h, z], [x, 7.2 + h, z], 0.62, 8, 0.12);
    }
    for (const a of [0.5, 0, -0.5]) {
      const [c, s] = [Math.cos(2.5 + a), Math.sin(2.5 + a)];
      B.cyl('dhRed', [838 + c * 0.7, 9.4, -276 + s * 0.7], [838 + c * 2.2, 9.5, -276 + s * 2.2], 0.16, 8, 0.52);
    }
  }

  /* ---- the harbour: whoever is lying to an anchor behind the stones ---- */
  const HULL = ['dhWhite', 'dhWhite', 'dhNavy', 'dhFrame', 'dhTeal', 'dhWhite', 'dhRed'];
  const TRIM = ['dhNavy', 'dhRed', 'dhWhite', 'dhTeal', 'dhShutterBlue', 'dhNavy'];
  for (const [x, z] of S.scatter(low ? 26 : 62, [770, 1420, -1080, -480], 34, (px, pz, y) => y < -0.7 && pz < -430 - (px - 830) * 0.05 && Math.abs(coast.floor(px + 12, pz) - y) < 4)) {
    const sail = R.chance(0.66);
    moored(S, x, z, sail ? R.range(8, 13) : R.range(10, 16), 1.15 + R.range(-0.25, 0.25), R.pick(HULL), R.pick(TRIM), sail);
  }

  /* ---- the station ---- */
  const FLATS = ['dhPlaster', 'dhWhite', 'dhSiding', 'dhConcrete', 'dhFrame'];
  const TOWER = { x: 363, z: -862, r: 9.7 };
  coast.houses.forEach((h, i) => {
    if (Math.hypot(h.x - TOWER.x, h.z - TOWER.z) < 3 || h.z < -1000 || h.w < 2.2) {
      return;
    }
    const y = Math.max(coast.floor(h.x, h.z), h.z < -816 && h.x < 340 ? 33 : 0);
    coast.level(h.x, h.z, h.w + 1, h.d + 1, h.yaw, y, 7);
    S.house(h.x, h.z, h.w, h.d, h.yaw, {
      floors: Math.max(h.w, h.d) > 11 ? 2 : 1, storey: 3.4, wall: FLATS[i % 5], roof: 'dhConcreteDark', trim: 'dhFrame', top: 'flat', near: h.z > -850, bay: 4.4, blank: 0.45, door: 'dhShutterBlue', eave: 0,
    });
  });
  {
    const y = 35;
    coast.level(TOWER.x, TOWER.z, 11, 11, 0, y, 8);
    B.cyl('dhConcrete', [TOWER.x, y - 1, TOWER.z], [TOWER.x, y + 7.4, TOWER.z], TOWER.r * 0.86, low ? 12 : 28);
    B.cyl('dhFrame', [TOWER.x, y + 7.4, TOWER.z], [TOWER.x, y + 8.1, TOWER.z], TOWER.r * 0.98, low ? 12 : 28);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const T = S.turned(TOWER.x + Math.cos(a) * TOWER.r * 0.86, y, TOWER.z + Math.sin(a) * TOWER.r * 0.86, a);
      T.box(i % 4 ? 'dhWindow' : 'dhShutterBlue', -0.3, i % 4 ? 4 : 0, -0.8, 0.12, i % 4 ? 5.6 : 2.6, 0.8);
    }
    radome(S, TOWER.x, y + 8 + TOWER.r * 0.86, TOWER.z, TOWER.r * 1.12);
    /* the walk round it */
    for (let i = 0; i < 20 && !low; i += 1) {
      const [a, b] = [(i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2];
      const p = (t, h) => [TOWER.x + Math.cos(t) * TOWER.r * 1.0, y + h, TOWER.z + Math.sin(t) * TOWER.r * 1.0];
      B.cyl('dhMetal', p(a, 9), p(b, 9), 0.05, 4);
      B.cyl('dhMetal', p(a, 8), p(a, 9), 0.045, 4);
    }
  }
  /* THE BALL on the highest place there is, on a drum of its own beside the
   * block that runs it. Bigger than the one it stands for: that one is seen
   * down a long lens and this one is not. */
  {
    const [x, z, r] = [384, -786, 13];
    const y = coast.floor(x, z);
    coast.level(x, z, r + 2, r + 2, 0, y, 8);
    B.cyl('dhConcrete', [x, y - 1.5, z], [x, y + 5.4, z], r * 0.8, low ? 12 : 30);
    B.cyl('dhFrame', [x, y + 5.4, z], [x, y + 6.1, z], r * 0.88, low ? 12 : 30);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const T = S.turned(x + Math.cos(a) * r * 0.8, y, z + Math.sin(a) * r * 0.8, a);
      T.box(i % 5 ? 'dhConcreteDark' : 'dhShutterBlue', -0.3, 0, i % 5 ? -0.3 : -1, 0.24, i % 5 ? 5.4 : 2.7, i % 5 ? 0.3 : 1);
    }
    radome(S, x, y + 6 + r * 0.8, z, r);
  }
  const pad = (x, z, r) => {
    const y = coast.floor(x, z);
    coast.level(x, z, r, r, 0, y, 5);
    B.cyl('dhConcrete', [x, y - 1, z], [x, y + 0.12, z], r, low ? 10 : 20);
    return y;
  };
  for (const [x, z, r, az, el] of [[322, -716, 7.4, 2.2, 0.62], [366, -636, 5.4, 1.9, 0.5], [440, -664, 3.2, 2.2, 0.35], [474, -744, 4.4, 2.5, 0.5], [398, -690, 2.2, 2.7, 0.7], [540, -690, 2.6, 0.6, 0.6]]) {
    dish(S, x, pad(x, z, r * 0.7), z, r, az, el);
  }
  {
    const [x, z] = [436, -742];
    const y = coast.floor(x, z);
    const [w, h] = [0.55, 26];
    for (const [a, b] of [[-w, -w], [w, -w], [w, w], [-w, w]]) {
      for (let i = 0; i < 4; i += 1) {
        B.cyl(i % 2 ? 'dhWhite' : 'dhTorii', [x + a, y + (i * h) / 4, z + b], [x + a, y + ((i + 1) * h) / 4, z + b], 0.07, 4);
      }
    }
    for (let i = 0; i < (low ? 8 : 20); i += 1) {
      const q = h / (low ? 8 : 20);
      const [a, b, c, d] = i % 2 ? [-w, -w, w, -w] : [w, -w, -w, -w];
      B.cyl('dhMetal', [x + a, y + i * q, z + b], [x + c, y + (i + 1) * q, z + d], 0.04, 4);
      B.cyl('dhMetal', [x + b, y + i * q, z + a], [x + d, y + (i + 1) * q, z + c], 0.04, 4);
      B.cyl('dhMetal', [x - a, y + i * q, z + w], [x - c, y + (i + 1) * q, z + w], 0.04, 4);
    }
    B.hidden(x - 0.65, y, z - 0.65, x + 0.65, y + h, z + 0.65, 'wall', 'mast');
    for (const [a, b] of [[14, 8], [-14, 8], [0, -16]]) {
      B.wire('dhWire', [x, y + h * 0.92, z], [x + a, coast.floor(x + a, z + b), z + b], 0.4, 0.03);
    }
    B.ball('dhRed', x, y + h + 0.35, z, 0.3, 1);
  }
  /* its fence, with the sign on it that everybody has a picture of */
  const FENCE = coast.walls[0] || [];
  for (let i = 0; i + 1 < FENCE.length; i += 1) {
    const [a, b] = [FENCE[i], FENCE[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (a[1] < -920 || l < 1) {
      continue;
    }
    const n = Math.max(1, Math.round(l / (low ? 9 : 3.2)));
    for (let k = 0; k < n; k += 1) {
      const p = (t) => {
        const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        return [x, coast.floor(x, z), z];
      };
      const [u, v] = [p(k / n), p((k + 1) / n)];
      B.post('dhMetal', u[0], u[2], u[1] - 0.4, u[1] + 2.66, 0.035);
      const T = S.turned(0, 0, 0, 0);
      T.x = u[0];
      T.z = u[2];
      for (const [h, w] of low ? [[2.3, 0.08]] : [[0.25, 0.036], [1.28, 0.036], [2.28, 0.075], [2.62, 0.036]]) {
        const q = [[0, u[1] + h, 0], [v[0] - u[0], v[1] + h, v[2] - u[2]], [v[0] - u[0], v[1] + h + w, v[2] - u[2]], [0, u[1] + h + w, 0]];
        T.face('dhMetal', ...q);
        T.face('dhMetal', ...[...q].reverse());
      }
      if (k % 2 === 0) {
        const w = p(Math.min(1, (k + 2) / n));
        B.cap('dhMetal', [u[0], u[1] + 0.6, u[2]], [w[0], w[1] + 0.6, w[2]], 0.35, { draw: false });
        B.cap('dhMetal', [u[0], u[1] + 1.8, u[2]], [w[0], w[1] + 1.8, w[2]], 0.35, { draw: false });
      }
    }
  }

  /* ---- what grows: mats of ice plant hanging over the edge, coyote brush cut
   * flat by the wind, and cypresses leaning away from the sea ---- */
  const BRUSH = ['dhGumDeep', 'dhGum', 'dhPlantDark', 'dhGrassDry', 'dhGumDeep'];
  const inland = (x, z) => over(x, z) > 0;
  const open = (x, z, r) => Math.hypot(x - LEDGE.px, z - LEDGE.pz) > 13 + r;
  const free = (x, z, r) => open(x, z, r) && coast.kind(x, z) !== KIND.road && coast.kind(x, z) !== KIND.paved && !coast.houses.some((h) => Math.hypot(h.x - x, h.z - z) < Math.hypot(h.w, h.d) + r + 1);
  for (const c of rim) {
    if (!R.chance(low ? 0.2 : 0.5) || c.y1 < 12) {
      continue;
    }
    /* a mat of it over the edge, more of it back from the edge than hanging */
    const e = c.lip;
    const o = R.range(-3.4, 0.1);
    const [x, z] = [e[0] + c.nx * o, e[2] + c.nz * o];
    if (open(x, z, 2)) {
      const h = R.range(0.6, 1.1);
      cushion(S, x, e[1] - (o > -0.8 ? h * 0.75 : 0.25), z, R.range(0.8, 1.7), h, R.pick(['dhGrass', 'dhGrass', 'dhGum']), 9);
    }
  }
  /* a bush is three or four of them leaning on each other, the tallest inland */
  const bush = (x, z, r, m) => {
    for (let i = low ? 0 : R.int(1, 3); i >= 0; i -= 1) {
      const a = R.range(0, 6.28);
      const k = i ? R.range(0.45, 0.75) : 1;
      const [u, v] = i ? [x + Math.cos(a) * r * 0.8, z + Math.sin(a) * r * 0.8] : [x, z];
      cushion(S, u, coast.floor(u, v) - 0.2, v, r * k, r * k * R.range(0.55, 0.85), m, low ? 6 : 9);
    }
  };
  for (const [x, z] of S.scatter(low ? 80 : 210, [220, 700, -1000, -545], 7.5, (px, pz, y) => y > 6 && free(px, pz, 2.6) && (inland(px, pz) || px > 548) && coast.kind(px, pz) !== WORN && wash(px, pz, 46, 23) > -0.2)) {
    const bank = x > 548 && z < -640;
    bush(x, z, R.range(1, bank ? 3.6 : 2.4), R.pick(BRUSH));
  }
  for (const [x, z] of S.scatter(low ? 26 : 64, [545, 628, -1106, -930], 9, (px, pz, y) => y > 1.5)) {
    cypress(S, x, z, R.range(9, 15), false);
  }
  for (const [x, z, h] of [[452, -650, 7.5], [459, -656, 6], [556, -640, 8.5], [563, -646, 7], [570, -640, 6.2], [606, -640, 7], [398, -640, 5.6], [492, -676, 8], [500, -684, 6.4], [612, -664, 6], [600, -690, 7.4]]) {
    cypress(S, x, z, h, true);
  }
  /* and round the head of the harbour, where they are a dark line and no more */
  for (const [x, z] of S.scatter(low ? 60 : 190, [560, 1280, -1296, -1090], 13, (px, pz, y) => y > 2 && coast.kind(px, pz) !== KIND.road)) {
    const h = R.range(4, 9);
    cushion(S, x, coast.floor(x, z), z, h * R.range(0.55, 0.8), h, R.pick(['dhPlantDark', 'dhGumDeep', 'dhGum']), 7);
  }

  /* ---- everybody ---- */
  const ZIP = ['dhNavy', 'dhIron', 'dhOrange', 'dhRed', 'dhTeal', 'dhYellow', 'dhWhite', 'dhRockGrey', 'dhShutterBlue', 'dhPurple'];
  const JEANS = ['dhNavy', 'dhShutterBlue', 'dhIron', 'dhPole', 'dhShutterBlue'];
  const facing = (x, z) => Math.atan2(20 - z, 40 - x) + R.range(-0.3, 0.3);
  const stood = (x, z, how, far = false, y = undefined) => S.folk(x, z, facing(x, z), how, {
    ...(y === undefined ? {} : { y }), far, tops: ZIP, legs: JEANS, cold: true, hats: 0.35,
  });
  const lens = (x, z, on = undefined) => {
    const y = on === undefined ? coast.floor(x, z) : on;
    const a = Math.atan2(20 - z, 40 - x);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i < 3; i += 1) {
      const t = a + 1 + (i * Math.PI * 2) / 3;
      B.cyl('dhIron', [x + Math.cos(t) * 0.46, y, z + Math.sin(t) * 0.46], [x, y + 1.36, z], 0.022, 4);
    }
    B.cyl('dhIron', [x - c * 0.12, y + 1.48, z - s * 0.12], [x + c * 0.1, y + 1.48, z + s * 0.1], 0.085, 6);
    B.cyl('dhWhite', [x + c * 0.1, y + 1.48, z + s * 0.1], [x + c * 0.55, y + 1.5, z + s * 0.55], 0.06, 7, 0.08);
    stood(x - c * 0.55, z - s * 0.55, 'look', false, on);
  };
  /* along the edge of the bluff, two and three deep behind a line of tape */
  const south = rim.filter((c) => c.nz > 0.5 && c.x > 345 && c.x < 640 && c.y1 > 20);
  let count = 0;
  const hop = low ? 2 : 3;
  for (let i = 0; i + hop < south.length; i += hop) {
    const [a, b] = [south[i], south[i + hop]];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 14) {
      continue;
    }
    const at = (c, o) => [c.x - c.nx * (o + 7), c.z - c.nz * (o + 7)];
    const [p, q] = [at(a, 2.4), at(b, 2.4)];
    const mx = (p[0] + q[0]) / 2;
    count += 1;
    /* they stand in knots, with room to walk through to the edge between */
    if (Math.abs(mx - LEDGE.px) < 12 || count % (mx > 380 && mx < 560 ? 4 : 3) === 0) {
      continue;
    }
    S.rail(p, q, !low && mx > 396 && mx < 520 ? 2 : 1, { back: 1, barrier: 'dhTape' });
    if (count % 4 === 1) {
      const [x, z] = at(a, 6.5 + R.range(0, 4));
      lens(x, z);
    } else {
      for (let k = 0; k < (low ? 1 : 3); k += 1) {
        const [x, z] = at(a, R.range(5.5, 15));
        if (open(x, z, 0) && free(x, z, 0)) {
          stood(x, z, R.pick(['stand', 'sit', 'look', 'sit', 'cheer', 'lean']));
        }
      }
    }
  }
  /* the beach: the contest has its tents here, out of the wind */
  const tent = (x, z, w, d, yaw, m) => {
    const y = coast.floor(x, z);
    const T = S.turned(x, y, z, yaw);
    for (const [u, v] of [[-w, -d], [w, -d], [w, d], [-w, d]]) {
      T.box('dhMetal', u - 0.05, -0.4, v - 0.05, u + 0.05, 2.5, v + 0.05);
    }
    const p = [[-w, 2.4, -d], [w, 2.4, -d], [w, 2.4, d], [-w, 2.4, d]];
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const at = ([u, h, v]) => [x + u * c - v * s, y + h, z + u * s + v * c];
    S.cloth.roof(p.map(at), at([0, 3.7, 0]), m, 0.35);
    S.solid(x, z, w, d, yaw, y + 2.1, y + 3.3, 'tent');
    T.box('dhTimber', -w * 0.7, 0.72, -d * 0.5, w * 0.7, 0.8, -d * 0.1, true);
  };
  [[452, -503, 'tentTeal'], [461, -503.4, 'tentSun'], [470, -503, 'tentNavy'], [479, -502.6, 'tentTeal'], [489, -502, 'tentRed'], [560, -502, 'tentRed'], [569, -502, 'tentNavy']].forEach(([x, z, m], i) => tent(x, z, 3.4, 2.4, 0.04 * ((i % 3) - 1), m));
  /* the tower they call it from */
  {
    const [x, z] = [514, -497];
    const y = coast.floor(x, z);
    for (const a of [-2, 2]) {
      for (const b of [-1.5, 1.5]) {
        B.post('dhMetal', x + a, z + b, y - 0.5, y + 7.4, 0.06);
      }
    }
    for (const h of [3, 5]) {
      B.box('dhTimber', x - 2.2, y + h, z - 1.7, x + 2.2, y + h + 0.12, z + 1.7);
      for (const b of [-1.6, 1.6]) {
        B.cyl('dhMetal', [x - 2, y + h - 3, z + b], [x + 2, y + h, z + b], 0.04, 4);
      }
      B.cyl('dhMetal', [x - 2.1, y + h + 1.1, z + 1.65], [x + 2.1, y + h + 1.1, z + 1.65], 0.045, 4);
    }
    B.box('dhBanner', x - 2.2, y + 3.12, z + 1.7, x + 2.2, y + 4.1, z + 1.76);
    B.box('dhBannerYellow', x - 2.2, y + 5.12, z + 1.7, x + 2.2, y + 5.9, z + 1.76);
    S.cloth.banner([x - 2.2, z + 1.79], [x + 2.2, z + 1.79], y + 3.12, y + 4.1, PRINTS.waves);
    S.cloth.banner([x - 2.2, z + 1.79], [x + 2.2, z + 1.79], y + 5.12, y + 5.9);
    B.box('dhTent', x - 2.5, y + 7.3, z - 2, x + 2.5, y + 7.5, z + 2);
    for (const a of [-1.2, 0, 1.3]) {
      stood(x + a, z + 0.7, a ? 'stand' : 'look', false, y + 5.12);
    }
    stood(x - 0.8, z + 0.8, 'look', false, y + 3.12);
    for (const a of [-1.4, 1.4]) {
      B.box('dhIron', x + a * 2.2 - 0.4, y, z + 1.4, x + a * 2.2 + 0.4, y + 2, z + 2.1);
    }
  }
  /* flags down the sand */
  for (let i = 0; i < 11; i += 1) {
    const [x, z] = [430 + i * 16.5, -483 + 4 * Math.sin(i * 1.9)];
    const y = coast.floor(x, z);
    if (y < 0.7) {
      continue;
    }
    B.cyl('dhMetal', [x, y - 0.3, z], [x, y + 4.4, z], 0.035, 4);
    S.cloth.feather(x, y, z, -0.5, 4.4, i * 3);
  }
  /* what they came in and what they get to the water on */
  for (const [x, z, yaw, m, van] of [[596, -500, 0.2, 'dhRed', true], [604, -506, 0.1, 'dhYellow', true], [612, -499, 0.4, 'dhWhite', false]]) {
    S.car(x, z, yaw, m, van);
  }
  for (const [x, z] of S.scatter(low ? 40 : 105, [360, 690, -510, -468], 2.6, (px, pz, y) => y > 0.75 && y < 4 && wash(px, pz, 24, 77) > -0.3 && !(px > 446 && px < 496 && pz < -499) && !(px > 552 && px < 620 && pz < -495) && Math.hypot(px - 514, pz + 497) > 5)) {
    stood(x, z, R.pick(['stand', 'look', 'sit', 'stand', 'sit', 'cheer']), z < -496 || R.chance(0.5));
  }
  for (let i = 0; i < 9; i += 1) {
    /* guns: ten feet of board each, stood in the sand in a row */
    const [x, z] = [437 + i * 1.1, -494 + (i % 2) * 0.3];
    const y = coast.floor(x, z);
    const T = S.turned(x, y - 0.25, z, 0.5 + 0.1 * (i % 3));
    const o = [[0, 0], [0.13, 0.25], [0.24, 1], [0.26, 1.7], [0.18, 2.5], [0.07, 3], [0, 3.15], [-0.07, 3], [-0.18, 2.5], [-0.26, 1.7], [-0.24, 1], [-0.13, 0.25]].map(([u, h]) => [u, h, h * 0.04]);
    const m = ['dhYellow', 'dhRed', 'dhWhite', 'dhTeal', 'dhOrange'][i % 5];
    T.face(m, ...o);
    T.face(m, ...o.map(([a, b, c]) => [a, b, c - 0.06]).reverse());
  }

  /* a deck on the edge, a step up off the grass so that it looks over, and the
   * two who would sooner watch from here */
  {
    const [x, z] = [LEDGE.px, LEDGE.pz];
    const y = coast.floor(x, z);
    const yaw = Math.atan2(LEDGE.nz, LEDGE.nx);
    const T = S.turned(x, y, z, yaw);
    for (let i = -4; i < 4; i += 1) {
      T.box(i % 2 ? 'dhTimber' : 'dhCedar', -1.5, 0.78, i * 0.6 + 0.02, 1.5, 0.9, i * 0.6 + 0.58, true);
    }
    for (const u of [-1.3, 0, 1.3]) {
      T.box('dhTimberDark', u - 0.08, 0.6, -2.4, u + 0.08, 0.78, 2.4, true);
      for (const v of [-2.2, 0, 2.2]) {
        T.box('dhTimberDark', u - 0.08, -1.2, v - 0.08, u + 0.08, 0.62, v + 0.08);
      }
    }
    S.solid(x, z, 1.5, 2.4, yaw, y + 0.6, y + 0.9, 'deck');
    T.box('dhTimber', -2.1, 0.32, -0.7, -1.5, 0.42, 0.7, true);
    for (const v of [-3.6, 3.7]) {
      const [a, , b] = T.at(-1.2, 0, v);
      stood(a, b, v < 0 ? 'look' : 'stand');
    }
    B.cyl('dhMetal', T.at(-1.4, 0, -2.7), T.at(-1.4, 4.2, -2.7), 0.04, 5);
    const [a, h, b] = T.at(-1.4, 4, -2.7);
    B.cyl('dhOrange', [a, h, b], [a + 1.5, h - 0.35, b + 0.9], 0.24, 8, 0.13);
  }
  const watch = [];
  for (let z = -90; z < 130; z += 18) {
    watch.push({ x: 20, z, hx: 0, hz: 0 });
  }

  /* ---- the little town: wooden houses down its half a dozen streets ---- */
  {
    const STREETS = [
      [[850, -1337], [985, -1415], [1191, -1477], [1372, -1518]], [[995, -1508], [1175, -1550], [1347, -1589]], [[828, -1505], [964, -1578], [1159, -1624]], [[1143, -1696], [1016, -1669], [897, -1628]], [[897, -1628], [855, -1562], [787, -1424]], [[1205, -1424], [1159, -1624]], [[1382, -1478], [1364, -1563]], [[1376, -1569], [1461, -1610]], [[1604, -1450], [1710, -1453], [1777, -1482]], [[1524, -1956], [1660, -2163], [1772, -2379]], [[1656, -1833], [1780, -1690], [1960, -1560]], [[2265, -1564], [2134, -1802], [2050, -1915], [1616, -1959]], [[2300, -1700], [2420, -1500], [2600, -1300]], [[2150, -2000], [2420, -2050], [2600, -2300]], [[1700, -2050], [1900, -2130], [2200, -2230]], [[218, -2026], [318, -2171]], [[337, -1788], [421, -1979]], [[267, -1939], [388, -2098]],
    ];
    coast.town = [];
    for (const st of STREETS) {
      for (let k = 0; k + 1 < st.length; k += 1) {
        const [a, b] = [st[k], st[k + 1]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [tx, tz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        for (let u = 14; u < l - 8; u += R.range(19, 30) * (low ? 1.7 : 1)) {
          for (const s of [-1, 1]) {
            if (R.chance(0.24)) {
              continue;
            }
            const o = s * R.range(15, 22);
            coast.town.push({
              x: a[0] + tx * u - tz * o, z: a[1] + tz * u + tx * o, w: R.range(5.5, 9.5), d: R.range(4.4, 6.2), yaw: Math.atan2(tz, tx) + (R.chance(0.35) ? Math.PI / 2 : 0), h: R.range(3.4, 6.8), bare: a[0] > 1560 || a[1] < -1700,
            });
          }
        }
      }
    }
  }

  /* ---- who is in the channel ---- */
  const fleet = [
    /* two on the way (../fleet.js CLOSE), lifted over the shoulder ahead of whoever is on it */
    { kind: 'mark', x: -44, z: 2, yaw: 0.6, close: true },
    { kind: 'mark', x: 88, z: 84, yaw: 0.6, close: true },
    { kind: 'mark', x: 196, z: 250, yaw: 0.9 },
    { kind: 'mark', x: 240, z: 250, yaw: 0.1 },
    { kind: 'cruiser', x: 262, z: 262, yaw: 3.9, paint: 0 },
    { kind: 'cruiser', x: 318, z: 236, yaw: 3.7, paint: 2 },
    { kind: 'launch', x: 226, z: 288, yaw: 4.2, paint: 0 },
    { kind: 'launch', x: 292, z: 300, yaw: 4.0, paint: 0 },
    { kind: 'cruiser', x: 350, z: 286, yaw: 3.8, paint: 0 },
    { kind: 'ship', x: 470, z: 372, yaw: 3.5, paint: 0 },
    { kind: 'rib', x: 214, z: 236, yaw: 3.6, paint: 1 },
    { kind: 'rib', x: 282, z: 206, yaw: 3.4, paint: 1 },
    { kind: 'ski', x: 236, z: 204, roam: { r: 26, speed: 6 } },
    { kind: 'ski', x: 180, z: 262, roam: { r: 20, speed: 5 } },
    { kind: 'ski', x: 300, z: 150, roam: { r: 24, speed: 6 } },
    { kind: 'buoy', x: 396, z: 172, yaw: 0, paint: 0 },
    { kind: 'sitter', x: -40, z: 216, yaw: 3.2, paint: 0 },
    { kind: 'sitter', x: -50, z: 226, yaw: 3.5, paint: 1 },
    { kind: 'sitter', x: -28, z: 230, yaw: 3.0, paint: 2 },
    { kind: 'sitter', x: -58, z: 238, yaw: 3.3, paint: 4 },
    { kind: 'folk', people: B.people, at: [40, 20] },
  ];

  /* ---- where a quad goes from: half a mile is a battery there and back, so
   * the harbour has lent the rig it sounds the bottom from ---- */
  B.spawn = rig(S, RIG, (x, z, how, y) => stood(x, z, how, false, y));
  lens(RIG.x + 7.8, RIG.z - 2.4, RIG.y + 0.03);

  return {
    B, parts: B.P.list, ground: coast, spawn: B.spawn, watch, people: B.people, fleet, draw: (kit) => S.draw(kit, low),
  };
}

const FOG = {
  id: ID,
  name: 'Foghorn Ledge',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real,
  place,
  look: LOOK,
  ribs: 1.5,
  rough: { face: 0.5, roll: 0.35 },
  rim: Object.assign([0x8fa8a6, 0xa4b8b4, 0xb8c8c4], { calm: 9, hang: BANKS }),
  air: { near: 500, far: 9500 },
  cull: 1500,
  sea: {
    sky: { sunColor: 0xfff0d0, low: 0xc6d6d4, high: 0x7aa3b2, mist: 0.07, near: 600, far: 9000 },
    ink: { deep: 0x132e33, navy: 0x20464b, blue: 0x31605e, teal: 0x437c6c, green: 0x82b48e, glow: 0xdcebbe, foam: 0xfbf8ef, foamShade: 0xa9bcc4, line: 0x0e2026 },
    bed: {
      get d() {
        return stilled(real.bed);
      },
      dye: 0.28, surge: 0.55, edge: 2, foam: 0.7, shoal: 0x2f6460, shoalLit: 0x4b8678, coral: 0x37503e, floor: 0x86977a,
    },
  },
  light: {
    points: [[424, 34, -532], [480, 5, -503], [384, 72, -786], [560, 5, -503]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 34, mist: 0.08,
  },
  cardLens: { eye: [206, 7, 150], at: [60, 16, -30] },
  attract: { at: [120, 26, 190], wide: 150, deep: 100 },
};

export const CARD_LENS = FOG.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(FOG, shell, onProgress, options);
