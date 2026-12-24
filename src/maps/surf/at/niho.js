/*
 * at/niho.js: Niho Nui. A bay under dark red cliffs on the windward side of a
 * great volcano. The wave stands up in deep blue water straight out from the
 * highest of them, runs across the bay and shuts like a mouth; and on the edge
 * over it, at the end of a dirt road through red fields, there are trucks and
 * tents and everybody who heard it was on.
 *
 * The cliffs, the gulch with its stream, the fields and the roads round them
 * are where they are (../real/niho.js). A satellite sees a cliff as a hillside,
 * so what falls to the sea is stood up again here, the stream is cut down to
 * its bed, and what is on the edge is built: the crowd, their trucks, the
 * judges, the trees that break the wind, the stones of the beach.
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

import { Pole, rng } from '../../northpole/frame.js';
import { SURF_SPOTS } from '../../registry.js';
import { buildBreak } from '../build.js';
import { WORN } from '../coast.js';
import { KIND, unpack, wash } from '../ground.js';
import real from '../real/niho.js';
import {
  Shore, cushion, fallen, rig,
} from '../shore.js';
import { SPOTS } from '../spots.js';

const ID = 'surfniho';
/* the rig the quads go from: between the boats and the wave's shoulder, clear of
 * the biggest set */
const RIG = {
  x: -20, z: 246, y: 8.6, deg: 92, hull: 'dhTeal', rings: 'dhOrange',
};

/*
 * PAST NOON, WITH THE TRADES UP. A high hard sun off the channel's side: it
 * comes down the line of the wave, so every rib of the cliff has a lit side
 * and a dark one and the lip has light through it. The sea is the blue it is
 * over deep water, the clouds are heaped and going past, and the wind blows
 * the top off every wave back out to sea.
 */
const SKY = {
  sun: { color: 0xfff0cc, intensity: 3.4, at: [-15, 36, 44], soft: 1 },
  fill: { color: 0x86aef2, intensity: 1.05, at: [30, 34, -40] },
  bounce: { color: 0xd8a080, intensity: 0.4, at: [-24, -14, 20] },
  hemi: { sky: 0xbcd8ff, ground: 0xa87c66, intensity: 1.35 },
  fog: { color: 0xa4c8e6, near: 2, far: 2.6 },
  sky: {
    top: 0x1450ac, mid: 0x4f9fe0, haze: 0xdceef4, bands: 26,
    cloud: 0xffffff, cloudOpacity: 0.97, cloudShade: 0x9db4de, cloudShadeOpacity: 0.75,
  },
  hills: { far: 0x8fb4d2, near: 0x6f9cba },
  grade: { shadowTint: 0xaebfec, lightTint: 0xfffaf0, saturation: 1.13, lift: 0.001, vignette: 0.16, warmth: 0.012 },
  air: 0xf4f6ff,
};

/* which way the rows of the fields run, and how wide a field of them is */
const ROW = 1.42;
const PLOT = 52;

const LOOK = {
  near: {
    grassLit: 0xbab264, grass: 0x8c9e50, grassDeep: 0x577a42, leafLit: 0x63a046, leaf: 0x2f6f40, leafDeep: 0x1a4438, fieldLit: 0xa8523a, field: 0x85402e, sand: 0x67626a, sandDeep: 0x524e5a, rockLit: 0x96503c, rock: 0x70443a, road: 0xc98a64, roadEdge: 0xa4543c,
  },
  far: {
    low: 0x8a9a50, lowDeep: 0x5c8046, leafLit: 0x4c8f4c, leaf: 0x27644a, high: 0x6f8a58, highDeep: 0x4b6c56, rockLit: 0x80604e, rock: 0x5f4a46,
  },
  bare: 0.86,
  wet: 4.4,
  /* what a low shore has here is not sand: it is stones, wet and black */
  sandWet: 0.7,
  strand: 5.6,
  band: 8,
  banded: 0,
  beds: 4.6,
  scars: 1.5,
  lanes: 1.7,
  crops: PLOT,
  crop: [0xa3b88e, 0x668c6c],
  row: ROW,
  shade: 0x3a3a6c,
  woods: [150, 620],
  tops: 900,
  crag: 1.7,
  patch: 700,
};

const smooth = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/* How far from a line, and how high the line is there: [d, h]. */
const NEAREST = [0, 0];
const offLine = (pts, x, z) => {
  let best = Infinity;
  let h = 0;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [ax, az, ay = 0] = pts[i];
    const [bx, bz, by = 0] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
    if (d < best) {
      best = d;
      h = ay + (by - ay) * t;
    }
  }
  NEAREST[0] = Math.sqrt(best);
  NEAREST[1] = h;
  return NEAREST;
};

/* ------------------------------------------------------------------ */
/* The volcano                                                         */
/* ------------------------------------------------------------------ */

/*
 * WHAT STANDS BEHIND IT ALL. It is three thousand metres high and twenty five
 * kilometres off, and in a lens as wide as a quad's that is a low hill. A
 * photograph of this place is taken with a long lens and has it over
 * everything, so it is drawn as many times higher as TALL says, the far land
 * with it from where that starts to climb.
 */
const TALL = 2.1;
const FROM = 110;
const pack = (list) => {
  let was = 0;
  let s = '';
  for (const q of list) {
    const d = q - was;
    was = q;
    let v = d < 0 ? -d * 2 - 1 : d * 2;
    while (v > 127) {
      s += String.fromCharCode((v % 128) + 128);
      v = Math.floor(v / 128);
    }
    s += String.fromCharCode(v);
  }
  return btoa(s);
};
const rimOf = (text, k) => {
  let v = 0;
  return pack(unpack(text).map((q) => {
    v += q;
    return Math.round(v * k);
  }));
};

/*
 * AND THE CLOUD ROUND ITS WAIST. The trades pile up on the side of it every
 * day by noon, at one height, flat underneath; the top is out in the sun over
 * the lot. Three heaps deep, each a line of rounds.
 */
function belt() {
  const out = [];
  const D = Math.PI / 180;
  const R = rng(311);
  for (const [from, to, foot, head, some, colour, off] of [
    [-36, 78, 0.112, 0.06, 20, [0xa9bee4, 0xf4f8ff], 11],
    [-46, 92, 0.092, 0.05, 26, [0x9cb4de, 0xffffff], 5],
    [-12, 50, 0.084, 0.024, 9, [0x8ca9d6, 0xe6effc], 3],
  ]) {
    /* big ones and small ones, some on each other's backs and a gap here
     * and there where the slope shows */
    const heaps = [];
    for (let i = 0; i < some; i += 1) {
      const at = R.range(from, to);
      const mid = 1 - Math.abs((at - 12) / (to - from)) * 1.3;
      const wide = R.range(2.2, 7.5) * (0.5 + 0.5 * mid);
      heaps.push([at, wide, head * R.range(0.35, 1) * (0.35 + 0.65 * mid)]);
      for (let k = 0; k < 2; k += 1) {
        heaps.push([at + wide * R.range(-0.5, 0.5), wide * R.range(0.3, 0.55), head * R.range(0.7, 1.25) * (0.35 + 0.65 * mid)]);
      }
    }
    const line = [];
    for (let a = from - 8; a <= to + 8; a += 0.25) {
      let top = 0;
      for (const [at, wide, tall] of heaps) {
        const u = (a - at) / wide;
        if (u > -1 && u < 1) {
          top = Math.max(top, tall * Math.sqrt(1 - u * u));
        }
      }
      const base = foot + 0.003 * wash(a, 0, 11, 7);
      line.push([a * D, base - Math.min(0.006, top * 0.2), base + top]);
    }
    out.push({ line, colour, out: off });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The ground                                                          */
/* ------------------------------------------------------------------ */

/* The stream, from up the gulch to the sea: [x, z, its bed]. */
const STREAM = [[546, 336, 15], [536, 318, 11.5], [531, 303, 9.4], [538, 286, 8], [551, 274, 7.1], [563, 260, 6.4], [566, 244, 5.6], [564, 228, 4.8], [554, 212, 4], [538, 200, 3.2], [518, 194, 2.6], [496, 191, 2.1], [476, 190, 1.7], [462, 188, 1.3], [450, 184, 0.7], [440, 180, -0.6]];
/* The way down from the lookout, which is for those with a board. */
const TRAIL = [[470, 47, 50], [480, 57, 49.6], [494, 69, 47], [500, 82, 41], [496, 96, 34.5], [504, 110, 28.4], [512, 126, 24.6], [505, 142, 22.4], [494, 156, 19.6], [484, 166, 14], [474, 172, 8], [464, 172, 4.4]];

const spread = (H, nx, nz, r, pick) => {
  const a = new Float32Array(H.length);
  const b = new Float32Array(H.length);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      let v = H[j * nx + i];
      for (let k = Math.max(0, i - r); k <= Math.min(nx - 1, i + r); k += 1) {
        v = pick(v, H[j * nx + k]);
      }
      a[j * nx + i] = v;
    }
  }
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      let v = a[j * nx + i];
      for (let k = Math.max(0, j - r); k <= Math.min(nz - 1, j + r); k += 1) {
        v = pick(v, a[k * nx + i]);
      }
      b[j * nx + i] = v;
    }
  }
  return b;
};
const soften = (H, nx, nz, r) => {
  const go = (src, di, dj) => {
    const out = new Float32Array(src.length);
    for (let j = 0; j < nz; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        let s = 0;
        for (let k = -r; k <= r; k += 1) {
          s += src[Math.max(0, Math.min(nz - 1, j + k * dj)) * nx + Math.max(0, Math.min(nx - 1, i + k * di))];
        }
        out[j * nx + i] = s / (2 * r + 1);
      }
    }
    return out;
  };
  return go(go(H, 1, 0), 0, 1);
};

/*
 * THE CLIFFS STOOD UP. The map has forty five metres of drop as forty five
 * metres of slope. Every place on it is sent to the highest or the lowest it
 * has beside it, over and over, whichever side of the middle of the fall it
 * is on, so the top runs out flat to an edge and the rest goes straight down;
 * and some of the old slope is left under it for what has come off. Before
 * that the line of it is pushed in and out: hard ribs of old lava with a
 * gully cut between each and the next. `own` is how much of it is ours at a
 * place, `rib` how far the ribs stand out.
 */
function sheer(g, {
  reach, times, small, wide, own, rib, bed,
}) {
  const { nx, nz, step } = g;
  const was = g.H.slice();
  const lo = spread(was, nx, nz, reach, Math.min);
  const hi = spread(was, nx, nz, reach, Math.max);
  const M = new Float32Array(was.length);
  const W = was.slice();
  const read = (x, z) => {
    const u = Math.max(0, Math.min(nx - 1.001, (x - g.x0) / step));
    const v = Math.max(0, Math.min(nz - 1.001, (z - g.z0) / step));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = u - i;
    const b = v - j;
    const o = j * nx + i;
    return (was[o] * (1 - a) + was[o + 1] * a) * (1 - b) + (was[o + nx] * (1 - a) + was[o + nx + 1] * a) * b;
  };
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = j * nx + i;
      const x = g.x0 + i * step;
      const z = g.z0 + j * step;
      M[o] = own(x, z) * smooth(hi[o] - lo[o], 9, 19) * (1 - smooth(lo[o], 3.4, 7.5));
      if (M[o] > 0) {
        const k = rib(x, z);
        const out = k * (10 * (Math.abs(wash(x * 0.3, z, 27, 5)) * 2 - 0.55) + 3.4 * (Math.abs(wash(x * 0.5, z, 11.5, 11)) * 2 - 0.6));
        const side = k * 5 * (Math.abs(wash(x, z * 0.3, 21, 15)) * 2 - 0.6);
        W[o] = was[o] + (read(x + out, z + side * smooth(z, 60, 110)) - was[o]) * M[o];
      }
    }
  }
  const near = soften(W, nx, nz, small);
  const far = soften(W, nx, nz, wide);
  let H = W.slice();
  for (let n = 0; n < times; n += 1) {
    const next = H.slice();
    for (let j = 1; j < nz - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const o = j * nx + i;
        if (M[o] > 0) {
          const up = near[o] > far[o];
          let v = H[o];
          for (const q of [o - 1, o + 1, o - nx, o + nx, o - nx - 1, o - nx + 1, o + nx - 1, o + nx + 1]) {
            v = up ? Math.max(v, H[q]) : Math.min(v, H[q]);
          }
          next[o] = v;
        }
      }
    }
    H = next;
  }
  for (let o = 0; o < H.length; o += 1) {
    if (M[o] <= 0) {
      continue;
    }
    const x = g.x0 + (o % nx) * step;
    const z = g.z0 + Math.floor(o / nx) * step;
    const u = (W[o] - lo[o]) / Math.max(1, hi[o] - lo[o]);
    let h = H[o] + (W[o] - H[o]) * (0.66 - 0.5 * smooth(u, 0.44, 0.78));
    if (bed) {
      /* it came down as one flow on another, and each has its own ledge */
      const w = 0.6 * wash(x, z, 30, 29);
      const y = h / bed + w;
      const k = Math.floor(y);
      const to = (k + smooth(y - k, 0.16, 0.7) - w) * bed;
      h += (to - h) * 0.92 * smooth(u, 0.06, 0.2) * (1 - smooth(u, 0.74, 0.92));
      h += 1.3 * wash(x, z, 7, 13) * smooth(u, 0.05, 0.3) * (1 - smooth(u, 0.6, 0.85));
    }
    g.H[o] = was[o] + (h - was[o]) * M[o];
  }
  return { M, lo, hi };
}

function cliffs(coast) {
  const f = coast.fine;
  const inside = (x, z) => Math.min(x - f.x0, f.x1 - x, z - f.z0, f.z1 - z);
  sheer(coast.mid, {
    reach: 2, times: 1, small: 0, wide: 1, bed: 0, rib: () => 1.4, own: (x, z) => smooth(-inside(x, z), 10, 50) * smooth(Math.min(x - coast.mid.x0, coast.mid.x1 - x, z - coast.mid.z0, coast.mid.z1 - z), 0, 60),
  });
  const { M, lo, hi } = sheer(f, {
    reach: 11,
    times: 9,
    small: 2,
    wide: 5,
    bed: 7.4,
    own: (x, z) => smooth(inside(x, z), 6, 34),
    /* where they all stand it runs straighter, so there is room to */
    rib: (x, z) => 1 - 0.62 * smooth(z, -40, -14) * (1 - smooth(z, 34, 60)),
  });
  /* and what is on it */
  const K = coast.kinds;
  for (let j = 0; j < K.nz; j += 1) {
    for (let i = 0; i < K.nx; i += 1) {
      const q = j * K.nx + i;
      const x = K.x0 + (i + 0.5) * K.step;
      const z = K.z0 + (j + 0.5) * K.step;
      if (K.k[q] === KIND.paved) {
        K.k[q] = KIND.rock;
      }
      if (inside(x, z) < 6) {
        continue;
      }
      const o = Math.round((z - f.z0) / f.step) * f.nx + Math.round((x - f.x0) / f.step);
      if (M[o] < 0.3) {
        continue;
      }
      const h = coast.floor(x, z);
      const w = wash(x, z, 23, 61) + 0.6 * wash(x, z, 9, 62);
      if (h < 4.6 + 2 * w) {
        K.k[q] = z > 86 && z < 250 && h > 3.4 && x > 466 ? KIND.wood : KIND.rock;
        continue;
      }
      if (K.k[q] === KIND.road || (K.k[q] === KIND.plough && h > hi[o] - 3)) {
        continue;
      }
      /* the earth on top is as deep as a house and as red as the field, and
       * where it has let go it has run down over the rock in a slip */
      const up = (h - lo[o]) / Math.max(1, hi[o] - lo[o]);
      const slip = wash(z * 0.9 + x * 0.45, h * 0.3, 12, 66) + 0.4 * wash(x, z, 6, 67) + 0.5 * up;
      const lee = 0.4 * smooth(z, 40, 110) - 0.7 * (1 - smooth(Math.hypot(x - 436, z + 200), 40, 80));
      /* green hangs on it wherever there is a ledge, thickest where it is out
       * of the wind, and the point is bare to the bone */
      if (up > 0.84 + 0.1 * w || slip > 0.72) {
        K.k[q] = WORN;
      } else {
        K.k[q] = w + lee > -0.02 ? KIND.wood : (w + lee > -0.5 ? KIND.pasture : KIND.rock);
      }
    }
  }
}

/*
 * THE BEACH AT THE MOUTH OF IT, which is stones: a bank of them thrown up by
 * every winter there has been, from the water to the foot of the slope.
 */
function beach(coast) {
  const g = coast.fine;
  for (let j = Math.ceil((78 - g.z0) / g.step); j < (250 - g.z0) / g.step; j += 1) {
    const z = g.z0 + j * g.step;
    let i0 = Math.ceil((396 - g.x0) / g.step);
    while (g.H[j * g.nx + i0] < 0.1 && i0 < g.nx - 20) {
      i0 += 1;
    }
    const ends = smooth(z, 80, 96) * (1 - smooth(z, 232, 248));
    for (let i = i0 - 2; i < i0 + 24; i += 1) {
      const o = j * g.nx + i;
      const d = (i - i0) * g.step;
      const x = g.x0 + i * g.step;
      const most = 0.3 + 0.16 * d + 0.5 * wash(x, z, 9, 87) + 1.9 * Math.max(0, d - 22 - 5 * wash(x, z, 21, 88));
      const least = d > 1 ? 0.3 + 0.1 * d : -3;
      g.H[o] += (Math.max(least, Math.min(most, g.H[o])) - g.H[o]) * ends;
    }
  }
  const K = coast.kinds;
  for (let j = 0; j < K.nz; j += 1) {
    for (let i = 0; i < K.nx; i += 1) {
      const x = K.x0 + (i + 0.5) * K.step;
      const z = K.z0 + (j + 0.5) * K.step;
      if (x > 400 && x < 490 && z > 86 && z < 246 && coast.floor(x, z) < 5) {
        K.k[j * K.nx + i] = KIND.none;
      }
    }
  }
}

/* The stream cut down to its bed, stones either side of it. */
function gulch(coast) {
  const g = coast.fine;
  const K = coast.kinds;
  for (let j = Math.ceil((160 - g.z0) / g.step); j < (346 - g.z0) / g.step; j += 1) {
    for (let i = Math.ceil((432 - g.x0) / g.step); i < (584 - g.x0) / g.step; i += 1) {
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      const [d, y] = offLine(STREAM, x, z);
      if (d < 12) {
        const o = j * g.nx + i;
        const w = 3.2 + 1.2 * wash(x, z, 15, 71);
        const h = y + 0.09 * d + 0.5 * wash(x, z, 6, 72) * smooth(d, 1.5, 4) - 0.7 * (1 - smooth(d, 1, 3.4));
        g.H[o] = d < w ? h : h + (g.H[o] - h) * smooth(d, w, 11);
      }
    }
  }
  for (let j = 0; j < K.nz; j += 1) {
    for (let i = 0; i < K.nx; i += 1) {
      const x = K.x0 + (i + 0.5) * K.step;
      const z = K.z0 + (j + 0.5) * K.step;
      if (x > 432 && x < 584 && z > 160 && z < 346 && offLine(STREAM, x, z)[0] < 5 + 1.6 * wash(x, z, 11, 73)) {
        K.k[j * K.nx + i] = KIND.rock;
      }
    }
  }
}

/* Where the land stops, going in from the sea at `z`. */
const lipOf = (coast, z) => {
  for (let x = 396; x < 560; x += 0.5) {
    const h = coast.floor(x, z);
    if (h > 24 && h > coast.floor(x + 14, z) - 2.6) {
      return x;
    }
  }
  return 560;
};

/* THE LOOKOUT: the end of the field, driven and walked on until there is
 * nothing left of it but the ground, red as it is. */
function lookout(coast) {
  const g = coast.fine;
  const K = coast.kinds;
  /* the way down is dug out of the slope */
  for (let j = Math.ceil((36 - g.z0) / g.step); j < (184 - g.z0) / g.step; j += 1) {
    for (let i = Math.ceil((452 - g.x0) / g.step); i < (530 - g.x0) / g.step; i += 1) {
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      const [d, y] = offLine(TRAIL, x, z);
      if (d < 7) {
        const o = j * g.nx + i;
        g.H[o] = y + (g.H[o] - y) * smooth(d, 1.8, 7);
      }
    }
  }
  for (let j = 0; j < K.nz; j += 1) {
    for (let i = 0; i < K.nx; i += 1) {
      const x = K.x0 + (i + 0.5) * K.step;
      const z = K.z0 + (j + 0.5) * K.step;
      if (x < 420 || x > 540 || z < -190 || z > 190) {
        continue;
      }
      const q = j * K.nx + i;
      const h = coast.floor(x, z);
      const w = 5 * wash(x, z, 17, 81) + 3 * wash(x, z, 7, 82);
      const trail = offLine(TRAIL, x, z)[0];
      if (trail < 2.2) {
        K.k[q] = WORN;
      } else if (h > 40 && z > -54 + w && z < 58 + w && x < 503 + w && K.k[q] !== KIND.road) {
        K.k[q] = WORN;
      } else if (h > 40 && K.k[q] !== KIND.road && z < 70 && x < lipOf(coast, z) + 27 + w * 0.6) {
        /* the strip between the road and the drop is where the late ones
         * leave their trucks, and what grew there has given up */
        K.k[q] = w > -2.6 ? WORN : KIND.pasture;
      }
    }
  }
}

/* What the paint grows on a plot (../coast.js PLOTS): bare, a crop or grass. */
const plotOf = (x, z) => {
  const c = Math.cos(ROW);
  const s = Math.sin(ROW);
  let u = (x * c + z * s) / PLOT;
  const v = (-x * s + z * c) / (PLOT * 1.7);
  const b = Math.floor(v);
  u += 0.5 * b;
  const a = Math.floor(u);
  const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  const edge = Math.min(Math.min(u - a, 1 - u + a) * PLOT, Math.min(v - b, 1 - v + b) * PLOT * 1.7);
  return [n - Math.floor(n), edge];
};

/* ------------------------------------------------------------------ */
/* What is built on it                                                 */
/* ------------------------------------------------------------------ */

function place({ low, coast }) {
  cliffs(coast);
  beach(coast);
  gulch(coast);
  lookout(coast);
  const B = new Pole();
  B.people = [];
  B.pines = [];
  B.rocks = [];
  const S = new Shore(coast, B, { low, seed: 1903 });
  const { R } = S;
  /* what nobody stands in: [x, z, how far off] */
  const taken = [];
  const free = (x, z, r = 0) => taken.every(([a, b, q]) => (x - a) ** 2 + (z - b) ** 2 > (q + r) ** 2);
  const lips = new Map();
  const lip = (z) => {
    const k = Math.round(z);
    if (!lips.has(k)) {
      lips.set(k, lipOf(coast, k));
    }
    return lips.get(k);
  };

  /* ---- a nose of the edge, right over it, with nothing in front of it but the
   * bay, and nobody parked on it ---- */
  {
    const z = 6;
    const x = lip(z) + 1.4;
    const y = Math.max(coast.floor(x + 3, z) - 0.2, coast.floor(x, z));
    coast.level(x + 1.2, z, 3.4, 2.7, 0, y, 1.3);
    taken.push([x, z, 2.9], [x - 3, z, 2.6]);
  }

  /* ---- trucks ---- */
  const board = (T, u, y, v, turn, pitch, m) => {
    /* a gun: long, thin and pointed at both ends */
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const ring = [[-1.55, 0], [-1.2, 0.2], [-0.4, 0.27], [0.5, 0.25], [1.2, 0.15], [1.6, 0], [1.2, -0.15], [0.5, -0.25], [-0.4, -0.27], [-1.2, -0.2]];
    const at = (q, up) => ring.map(([a, b]) => [u + a * c - b * s, y + a * pitch + up, v + a * s + b * c]);
    const top = at(ring, 0.07);
    const foot = at(ring, 0);
    T.face(m, ...[...top].reverse());
    T.face(m, ...foot);
    for (let i = 0; i < ring.length; i += 1) {
      const j = (i + 1) % ring.length;
      T.face(m, foot[j], foot[i], top[i], top[j]);
    }
  };
  const BOARDS = ['dhYellow', 'dhWhite', 'dhRed', 'dhTeal', 'dhOrange', 'dhLime', 'dhPlasterPink'];
  const truck = (x, z, yaw, m, load = 0) => {
    const y0 = coast.floor(x, z);
    coast.level(x, z, 2.2, 1.3, yaw, y0, 3.6);
    const y = coast.floor(x, z);
    const T = S.turned(x, y, z, yaw);
    const w = 0.96;
    /* the bed, open, then the cab, then the bonnet */
    T.box(m, -2.7, 0.62, -w, 2.55, 0.98, w);
    T.box('dhIron', -2.6, 0.4, -w + 0.12, 2.4, 0.62, w - 0.12);
    for (const s of [-1, 1]) {
      T.box(m, -2.7, 0.98, s > 0 ? w - 0.1 : -w, -0.35, 1.32, s > 0 ? w : -w + 0.1);
    }
    T.box(m, -2.7, 0.98, -w, -2.6, 1.32, w);
    T.box(m, -0.35, 0.98, -w, 2.5, 1.24, w);
    const [n, q] = [w - 0.05, w - 0.2];
    const [a0, a1, b1, b0] = [-0.32, -0.24, 0.72, 1.36];
    T.face('dhWindow', [a0, 1.24, n], [b0, 1.24, n], [b1, 1.94, q], [a1, 1.94, q]);
    T.face('dhWindow', [b0, 1.24, -n], [a0, 1.24, -n], [a1, 1.94, -q], [b1, 1.94, -q]);
    T.face('dhWindow', [b0, 1.24, n], [b0, 1.24, -n], [b1, 1.94, -q], [b1, 1.94, q]);
    T.face('dhWindow', [a0, 1.24, -n], [a0, 1.24, n], [a1, 1.94, q], [a1, 1.94, -q]);
    T.box(m, a1 - 0.05, 1.92, -q - 0.04, b1 + 0.05, 2.03, q + 0.04);
    for (const s of [-1, 1]) {
      const [k, j] = [s * (n - 0.02), s * (q + 0.02)];
      const p = [[0.42, 1.24, k], [0.54, 1.24, k], [0.5, 1.94, j], [0.38, 1.94, j]];
      T.face(m, ...(s > 0 ? p : p.reverse()));
      T.pane('dhYellow', '+u', 2.55, s * 0.66 - 0.2, 0.86, s * 0.66 + 0.2, 1.08, 0.02);
      T.pane('dhRed', '-u', 2.7, s * 0.8 - 0.1, 0.8, s * 0.8 + 0.1, 1.12, 0.02);
    }
    T.box('dhIron', 2.5, 0.5, -w, 2.66, 0.78, w);
    T.box('dhMetal', -2.82, 0.5, -w, -2.68, 0.72, w);
    const sides = low ? 6 : 12;
    for (const u of [-1.62, 1.62]) {
      for (const s of [-1, 1]) {
        const v = s * (w + 0.05);
        const rim = Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * Math.PI * 2 * s;
          return [u + Math.cos(a) * 0.44, 0.43 + Math.sin(a) * 0.44, v];
        });
        T.face('dhIron', ...rim);
        T.face('dhMetal', ...rim.map(([a, b]) => [u + (a - u) * 0.5, 0.43 + (b - 0.43) * 0.5, v + s * 0.02]));
      }
    }
    for (let i = 0; i < load; i += 1) {
      board(T, -1.35, 1.34 + i * 0.12, -0.5 + i * 0.45, R.range(-0.1, 0.1), 0.24, R.pick(BOARDS));
    }
    S.solid(x, z, 2.6, w, yaw, y, y + 1.3, 'truck');
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    S.solid(x + 0.4 * c, z + 0.4 * s, 0.75, w - 0.12, yaw, y + 1.2, y + 2, 'truck');
    taken.push([x + 1.4 * c, z + 1.4 * s, 1.5], [x - 1.4 * c, z - 1.4 * s, 1.5]);
    /* and who sits on the back of it, legs over the tail */
    if (!load && R.chance(0.75)) {
      for (const v of R.chance(0.5) ? [-0.45, 0.4] : [0]) {
        S.folk(x - 2.45 * c - v * s, z - 2.45 * s + v * c, yaw + Math.PI, 'sit', { y: y + 1.32 });
      }
    }
  };
  const PAINT = ['dhWhite', 'dhRed', 'dhNavy', 'dhWhite', 'dhMetal', 'dhIron', 'dhTeal', 'dhWhite', 'dhYellow', 'dhRoofTin'];
  let n = 0;
  /* tails to the sea along the back of the lookout, a second line behind */
  for (let z = -46; z < 48; z += 3.5) {
    if (Math.abs(z - 6) < 4 || R.chance(0.14)) {
      continue;
    }
    truck(lip(z) + 31 + R.range(-0.8, 0.8), z, R.range(-0.09, 0.09), PAINT[(n * 7) % 10], n % 3 === 1 ? 2 : 0);
    n += 1;
  }
  for (let z = -40; z < 44; z += 3.7) {
    if (Math.abs(z - 6) < 4 || R.chance(0.3)) {
      continue;
    }
    if (R.chance(0.6)) {
      truck(lip(z) + 43 + R.range(-1, 1), z, Math.PI + R.range(-0.1, 0.1), PAINT[(n * 3) % 10], n % 4 === 2 ? 1 : 0);
    } else {
      const x = lip(z) + 43;
      coast.level(x, z, 2, 1.2, 0, coast.floor(x, z), 2.6);
      S.car(x, z, Math.PI + R.range(-0.1, 0.1), PAINT[(n * 3) % 10], R.chance(0.6));
      taken.push([x + 1.3, z, 1.4], [x - 1.3, z, 1.4]);
    }
    n += 1;
  }
  /* and nose to tail down the road round the field */
  for (let z = -152; z < -56; z += 7.2) {
    if (R.chance(0.3)) {
      continue;
    }
    truck(lip(z) + 21 + R.range(-0.5, 0.5), z, (R.chance(0.7) ? 1 : -1) * (Math.PI / 2) + R.range(-0.12, 0.12), PAINT[(n * 7) % 10], n % 5 === 0 ? 1 : 0);
    n += 1;
  }

  /* ---- shade: a roof on four legs, a dozen of them ---- */
  const tent = (x, z, yaw, m, r = 1.55) => {
    const y = coast.floor(x, z);
    const T = S.turned(x, y, z, yaw);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const [u, v] of [[-r, -r], [r, -r], [r, r], [-r, r]]) {
      T.box('dhMetal', u - 0.04, -0.5, v - 0.04, u + 0.04, 2.3, v + 0.04);
      const [px, pz] = [x + u * c - v * s, z + u * s + v * c];
      B.hidden(px - 0.07, y - 0.3, pz - 0.07, px + 0.07, y + 2.3, pz + 0.07, 'wall', 'tent');
    }
    const e = r + 0.12;
    const k = [[-e, -e], [-e, e], [e, e], [e, -e]];
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = [k[i], k[(i + 1) % 4]];
      T.face(m, [a[0], 2.35, a[1]], [b[0], 2.35, b[1]], [0, 3.35, 0]);
      T.face('dhIron', [b[0], 2.33, b[1]], [a[0], 2.33, a[1]], [0, 3.28, 0]);
      T.face(m, [a[0], 2.08, a[1]], [b[0], 2.08, b[1]], [b[0], 2.35, b[1]], [a[0], 2.35, a[1]]);
      T.face(m, [b[0], 2.08, b[1]], [a[0], 2.08, a[1]], [a[0], 2.35, a[1]], [b[0], 2.35, b[1]]);
    }
    S.solid(x, z, e, e, yaw, y + 2.1, y + 2.75, 'tent');
    S.solid(x, z, e * 0.5, e * 0.5, yaw, y + 2.7, y + 3.2, 'tent');
    /* a table under it, and what they brought in the shade beside that */
    T.box('dhWhite', -0.9, 0.7, 0.5, 0.9, 0.76, 1.15, true);
    for (const u of [-0.8, 0.8]) {
      T.box('dhMetal', u - 0.03, 0, 0.55, u + 0.03, 0.7, 1.1);
    }
    T.box(R.chance(0.5) ? 'dhRed' : 'dhTeal', -0.4, 0, -1.2, 0.3, 0.42, -0.8);
    T.box('dhWhite', -0.43, 0.42, -1.23, 0.33, 0.5, -0.77);
    taken.push([x, z, 1.25]);
  };
  const SHADE = ['dhTent', 'dhShutterBlue', 'dhTent', 'dhTentRed', 'dhTent', 'dhTeal', 'dhYellow'];
  [[-43, 19], [-37.6, 20.5], [-28, 18], [-22.8, 19], [-13, 21], [-7.6, 19.5], [15, 20], [20.2, 21], [26, 18.6], [43, 22]].forEach(([z, off], i) => {
    tent(lip(z) + off, z, R.range(-0.2, 0.2), SHADE[i % 7], i % 3 === 1 ? 1.9 : 1.55);
  });

  /* ---- the judges: two decks of scaffold at the end of the edge ---- */
  {
    const z = 33;
    const x = Math.max(lip(z - 4), lip(z), lip(z + 4)) + 6.4;
    const y = coast.floor(x, z);
    coast.level(x, z, 3.4, 4.6, 0, y, 4);
    const [hx, hz] = [2.3, 3.9];
    taken.push([x, z - 2, 3.5], [x, z + 2, 3.5]);
    const pipe = (a, b, r = 0.05) => B.cyl('dhMetal', a, b, r, 6);
    for (const u of [-hx, hx]) {
      for (const v of [-hz, 0, hz]) {
        B.post('dhMetal', x + u, z + v, y - 0.4, y + 8.1, 0.06);
      }
      for (const h of [2.4, 5.2]) {
        for (const s of [-1, 1]) {
          pipe([x + u, y + h - 2.2, z], [x + u, y + h, z + s * hz], 0.035);
        }
        /* a rail at the front and the back of each deck */
        pipe([x + u, y + h + 1.1, z - hz], [x + u, y + h + 1.1, z + hz]);
        pipe([x + u, y + h + 0.6, z - hz], [x + u, y + h + 0.6, z + hz], 0.035);
      }
    }
    for (const v of [-hz, hz]) {
      for (const h of [2.4, 5.2]) {
        pipe([x - hx, y + h + 1.1, z + v], [x + hx, y + h + 1.1, z + v]);
        pipe([x - hx, y + h - 2.2, z + v], [x + hx, y + h, z + v], 0.035);
      }
    }
    for (const h of [2.4, 5.2]) {
      B.box('dhTimber', x - hx - 0.2, y + h - 0.14, z - hz - 0.2, x + hx + 0.2, y + h, z + hz + 0.2);
      B.box('dhTimber', x - hx + 0.3, y + h + 0.72, z - hz + 0.3, x - hx + 0.9, y + h + 0.8, z + hz - 0.3);
      B.dress(() => {
        for (let i = 0; i < 6; i += 1) {
          B.people.push({ x: x - hx + 1.4 + (i % 2) * 0.5, y: y + h, z: z - hz + 0.8 + i * 1.25, cheer: false });
        }
      });
    }
    /* cloth down the front of it, and one roof over the top */
    B.box('dhBanner', x - hx - 0.26, y + 4.2, z - hz - 0.1, x - hx - 0.2, y + 5.1, z + hz + 0.1);
    B.box('dhBannerYellow', x - hx - 0.26, y + 1.5, z - hz - 0.1, x - hx - 0.2, y + 2.3, z + hz + 0.1);
    B.box('dhTeal', x - hx, y + 1.5, z - hz - 0.26, x + hx, y + 2.3, z - hz - 0.2);
    B.prism('dhTent', 'z', [[x - hx - 0.6, y + 7.9], [x, y + 9.1], [x + hx + 0.6, y + 7.9], [x, y + 8.95]], z - hz - 0.6, z + hz + 0.6);
    /* solid in steps, up to the ridge */
    for (const [half, h0, h1] of [[hx + 0.5, 7.92, 8.2], [1.9, 8.2, 8.5], [1, 8.5, 8.95]]) {
      B.hidden(x - half, y + h0, z - hz - 0.5, x + half, y + h1, z + hz + 0.5, 'wall', 'roof');
    }
    for (let i = 0; i < 16; i += 1) {
      B.cyl('dhMetal', [x + hx + 0.3, y + 0.35 + i * 0.34, z + 1.2], [x + hx + 0.3, y + 0.35 + i * 0.34, z + 1.8], 0.025, 4);
    }
  }

  /* ---- flags, out straight down the wind ---- */
  const FLAGS = ['dhRed', 'dhYellow', 'dhWhite', 'dhTeal', 'dhOrange'];
  [-50, -34, -18, -3, 13, 24, 45].forEach((z, i) => {
    const x = lip(z) + 2.2;
    const y = coast.floor(x, z);
    B.post('dhWhite', x, z, y - 0.3, y + 3.7, 0.035);
    const T = S.turned(x, y, z, Math.PI / 2 + R.range(-0.15, 0.15));
    const sail = [[0.03, 1.0], [0.82, 1.25], [0.96, 2.6], [0.88, 3.7], [0.56, 4.35], [0.22, 4.48], [0.05, 4.1], [0.03, 3.2]];
    for (let k = 1; k + 1 < sail.length; k += 1) {
      const p = [sail[0], sail[k], sail[k + 1]].map(([u, v]) => [u, v, 0]);
      const m = k === 1 ? 'dhWhite' : FLAGS[i % 5];
      T.face(m, ...p);
      T.face(m, p[0], p[2], p[1]);
    }
    taken.push([x, z, 0.5]);
  });

  /* ---- everybody ---- */
  const flat = (x, z) => Math.abs(coast.floor(x + 0.45, z) - coast.floor(x - 0.45, z)) < 0.5 && Math.abs(coast.floor(x, z + 0.45) - coast.floor(x, z - 0.45)) < 0.5;
  const stand = (x, z, cheer = false) => B.people.push({ x, y: coast.floor(x, z), z, cheer });
  /* the ones with the long lenses have the front row */
  const shooter = (x, z) => {
    const y = coast.floor(x, z);
    const T = S.turned(x, y, z, Math.PI + R.range(-0.16, 0.3));
    for (const a of [0.4, 2.5, 4.6]) {
      B.cyl('dhIron', [x + Math.cos(a) * 0.46, y, z + Math.sin(a) * 0.46], [x, y + 1.36, z], 0.025, 4);
    }
    T.box('dhIron', -0.26, 1.36, -0.09, 0.06, 1.58, 0.09, true);
    T.box('dhWhite', 0.06, 1.38, -0.08, 0.5, 1.56, 0.08, true);
    T.box('dhWhite', 0.5, 1.34, -0.12, 0.86, 1.6, 0.12, true);
    T.box('dhIron', 0.86, 1.33, -0.13, 0.94, 1.61, 0.13, true);
    S.folk(x + 0.56, z, Math.PI, 'look', { hats: 0.8 });
    taken.push([x, z, 1.1]);
  };
  for (const z of low ? [-24, -1, 11, 17] : [-39, -30, -24.4, -14, -9, -1, 11, 14.4, 17.6, 21]) {
    const x = lip(z) + 2.5;
    if (flat(x, z) && free(x, z, 0.6)) {
      shooter(x, z);
    }
  }
  /* legs over it */
  for (let z = -56; z < 50; z += low ? 3.4 : 1.15) {
    const q = z + R.range(-0.3, 0.3);
    const x = lip(q) + R.range(0.9, 1.7);
    if (free(x, q, 0.4) && flat(x, q) && R.chance(0.6 + 0.5 * wash(0, q, 9, 91))) {
      S.folk(x, q, Math.PI + R.range(-0.35, 0.35), R.chance(0.75) ? 'sit' : 'lean');
      taken.push([x, q, 0.4]);
    }
  }
  /* and the rest of them stood behind, in knots, thinner as it goes back */
  for (const [x, z] of S.scatter(low ? 130 : 470, [432, 500, -58, 52], 0.92, (x, z, y) => {
    const d = x - lip(z);
    return y > 40 && d > 2.6 && d < 40 && free(x, z, 0.4) && flat(x, z) && R.chance((1.15 - d / 34) * (0.55 + 0.9 * wash(x, z, 8, 93)) * (1 - 0.6 * smooth(d, 13, 18)));
  })) {
    stand(x, z, R.chance(0.3));
  }
  for (const [x, z] of S.scatter(low ? 20 : 60, [440, 500, -170, -58], 2.2, (x, z, y) => {
    const d = x - lip(z);
    return y > 40 && d > 1.6 && d < 24 && free(x, z, 0.4) && flat(x, z) && wash(x, z, 24, 95) > 0;
  })) {
    stand(x, z, false);
  }

  /* ---- the way down, and who is going out from the stones ---- */
  for (let i = 1; i + 1 < TRAIL.length; i += 1) {
    const [x, z] = TRAIL[i];
    const [a, b] = TRAIL[i + 1];
    const y = coast.floor(x + 1.7, z);
    const w = coast.floor(a + 1.7, b);
    B.post('dhTimber', x + 1.7, z, y - 0.5, y + 1, 0.07);
    B.cyl('dhPlasterOchre', [x + 1.7, y + 0.9, z], [a + 1.7, w + 0.9, b], 0.03, 4);
    if (i % 2) {
      const t = R.range(0.2, 0.8);
      stand(x + (a - x) * t, z + (b - z) * t);
    }
  }
  const under = (i, x, z, yaw) => {
    /* stood with a board under one arm */
    const y = coast.floor(x, z);
    S.folk(x, z, yaw, 'stand', { tops: ['dhIron', 'dhNavy', 'dhRed'], legs: ['dhIron'], hats: 0 });
    const T = S.turned(x, y, z, yaw);
    board(T, 0.05, 0.86, 0.36, 0, 0.05, BOARDS[i % 7]);
  };

  /* ---- the stones: black and round, as big as a van where they came off ---- */
  const STONE = ['dhBasalt', 'dhShale', 'dhBasalt', 'dhShaleDeep', 'dhShale', 'dhBasalt'];
  const shore = (x, z, y) => y > -1.6 && y < 6 && (coast.kind(x, z) === KIND.rock || coast.kind(x, z) === KIND.none);
  for (const [x, z, y] of S.scatter(low ? 46 : 150, [396, 476, -190, 262], 4.6, (x, z, y) => shore(x, z, y) && offLine(STREAM, x, z)[0] > 4)) {
    const r = 1.1 + 2.5 * R.range(0, 1) ** 2.4;
    fallen(S, x, y - r * 0.3, z, r, r * R.range(1.2, 1.7), r * R.range(0.7, 1), R.range(0, 6.28), R.pick(STONE), { square: 0.25, tilt: 0.16 });
  }
  for (const [x, z, y] of S.scatter(low ? 170 : 640, [404, 472, 84, 252], 1.35, (x, z, y) => shore(x, z, y) && offLine(STREAM, x, z)[0] > 2.4)) {
    const r = 0.42 + 0.8 * R.range(0, 1) ** 1.6;
    fallen(S, x, y - r * 0.3, z, r, r * R.range(1, 1.4), r * R.range(0.75, 1), R.range(0, 6.28), R.pick(STONE), { square: 0.12, tilt: 0.12, sides: 5, solid: r > 0.6 });
  }
  /* down the stream as well, up to where the trees shut over it */
  for (const [x, z, y] of S.scatter(low ? 24 : 90, [456, 580, 176, 330], 2.2, (x, z) => {
    const d = offLine(STREAM, x, z)[0];
    return d > 1.7 && d < 5.4;
  })) {
    const r = 0.4 + 1.2 * R.range(0, 1) ** 2;
    fallen(S, x, y - r * 0.3, z, r, r * R.range(1, 1.5), r * R.range(0.75, 1), R.range(0, 6.28), R.pick(STONE), { square: 0.15, sides: 5, solid: r > 0.7 });
  }
  for (const [x, z, y] of S.scatter(low ? 40 : 170, [456, 584, 168, 336], 2, (x, z, y) => {
    const d = offLine(STREAM, x, z)[0];
    return y > 1.6 && d > 3.2 && d < 11 && coast.down(x, z, 2)[2] < 1.2;
  })) {
    const r = R.range(0.6, 1.6);
    cushion(S, x, y - 0.25, z, r, r * R.range(0.8, 1.2), R.pick(['dhJungle', 'dhJungleLit', 'dhPalm', 'dhJungleDeep']), low ? 6 : 11);
  }
  let going = 0;
  for (const [x, z] of S.scatter(9, [444, 466, 140, 178], 2.6, (x, z, y) => y > 1.1 && y < 6 && flat(x, z) && offLine(STREAM, x, z)[0] > 4)) {
    under(going, x, z, Math.PI + R.range(-0.5, 0.5));
    going += 1;
  }

  /* ---- the stream itself: pools, and a run of white where one falls to
   * the next ---- */
  {
    const pts = [];
    for (let i = 0; i + 1 < STREAM.length; i += 1) {
      const q = [-1, 0, 1, 2].map((k) => STREAM[Math.max(0, Math.min(STREAM.length - 1, i + k))]);
      const n = low ? 3 : 6;
      for (let k = 0; k < n; k += 1) {
        const t = k / n;
        const on = (c) => q[1][c] + 0.5 * t * (q[2][c] - q[0][c] + t * (2 * q[0][c] - 5 * q[1][c] + 4 * q[2][c] - q[3][c] + t * (3 * (q[1][c] - q[2][c]) + q[3][c] - q[0][c])));
        /* never far off the bed, which falls evenly: held up any longer it
         * is a sheet of glass in the air */
        pts.push([on(0), on(1), q[1][2] + (q[2][2] - q[1][2]) * smooth(t, 0, 1) - 0.06]);
      }
    }
    for (let i = 1; i + 2 < pts.length; i += 1) {
      const edge = (k) => {
        const [p, q] = [pts[k - 1], pts[k + 1]];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        /* wider than its bed, so that the bed is what cuts its edge */
        const w = 3.1 + 0.8 * wash(k * 2.5, 0, 9, 77);
        return [-((q[1] - p[1]) / l) * w, ((q[0] - p[0]) / l) * w];
      };
      const [a, b] = [pts[i], pts[i + 1]];
      const [u, v] = [edge(i), edge(i + 1)];
      const T = S.turned(a[0], 0, a[1], 0);
      const at = (p, e, k, up) => [p[0] + e[0] * k - a[0], p[2] + up, p[1] + e[1] * k - a[1]];
      T.face('dhWater', at(a, u, -1, 0), at(a, u, 1, 0), at(b, v, 1, 0), at(b, v, -1, 0));
      for (let n = a[2] - b[2] > 0.16 ? 7 : (R.chance(0.3) ? 1 : 0); n > 0; n -= 1) {
        /* a lick of it, pointed at both ends */
        const c = R.range(-0.6, 0.6);
        /* thin, because a pilot can fly up the stream and a fat one is a white
         * diamond from a metre off */
        const w = R.range(0.008, 0.03);
        const slide = R.range(-0.09, 0.09);
        const [t0, t1] = [R.range(0, 0.35), R.range(0.65, 1)];
        const on = (t, k) => {
          const [p, q] = [at(a, u, k, 0.03), at(b, v, k, 0.03)];
          return p.map((e, o) => e + (q[o] - e) * t);
        };
        T.face('dhWhite', on(t0, c), on((t0 + t1) / 2, c + slide * 0.5 + w), on(t1, c + slide), on((t0 + t1) / 2 + 0.1, c + slide * 0.5 - w));
      }
    }
  }

  /* ---- what grows: the trees that keep the wind off the fields, in rows ---- */
  const IRON = { leaf: ['dhPineDeep', 'dhPine'], spread: 0.2, bare: 0.09, clumps: 5, flat: 2.1, lump: 0.52, out: 0.46 };
  const row = (pts, gap, chance) => {
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const l = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < l; s += gap * R.range(0.8, 1.25)) {
        const x = ax + ((bx - ax) * s) / l + R.range(-0.8, 0.8);
        const z = az + ((bz - az) * s) / l + R.range(-0.8, 0.8);
        if (R.chance(chance)) {
          S.tree(x, z, R.range(9, 17), IRON, x < 545 && z > 0);
        }
      }
    }
  };
  row([[512, 60], [560, 64], [604, 72], [640, 84]], low ? 8 : 4.6, 0.92);
  row([[508, -168], [548, -152], [590, -134]], low ? 8 : 5, 0.85);
  row([[356, 384], [352, 430], [350, 480]], low ? 9 : 5.4, 0.8);

  /* the gulches: everything that will grow, on top of everything else */
  const GREEN = { leaf: ['dhJungle', 'dhJungleLit'], spread: 0.46, bare: 0.12, clumps: 6, flat: 0.86, out: 0.62 };
  const DARK = { leaf: ['dhJungleDeep', 'dhJungle'], spread: 0.43, bare: 0.14, clumps: 6, flat: 0.9, out: 0.6 };
  const PALE = { leaf: ['dhJungleLit', 'dhPalm'], spread: 0.44, bare: 0.2, clumps: 6, flat: 0.8, out: 0.64 };
  /* and across the gulch, where a crown is two brush strokes */
  const FAR = { leaf: ['dhJungle', 'dhJungleDeep'], spread: 0.44, bare: 0.14, clumps: 2, flat: 0.9, out: 0.5 };
  const wild = (x, z, y) => y > 4.5 && coast.kind(x, z) === KIND.wood && offLine(STREAM, x, z)[0] > 5 && offLine(TRAIL, x, z)[0] > 3.4 && coast.down(x, z, 3)[2] < 1.5;
  for (const [x, z] of S.scatter(low ? 130 : 620, [452, 700, 84, 352], 5, wild)) {
    S.tree(x, z, R.range(5, 10), R.pick(x > 570 ? [FAR, FAR, PALE] : [DARK, GREEN, DARK, PALE]), offLine(TRAIL, x, z)[0] < 9 || (x < 545 && offLine(STREAM, x, z)[0] < 9));
  }
  for (const [x, z] of S.scatter(low ? 70 : 260, [480, 900, -420, 60], 8.5, wild)) {
    S.tree(x, z, R.range(6, 12), FAR, false);
  }
  for (const [x, z] of S.scatter(low ? 10 : 26, [464, 580, 168, 330], 7, (x, z, y) => {
    const d = offLine(STREAM, x, z)[0];
    return y > 2.6 && d > 5 && d < 15 && coast.down(x, z, 3)[2] < 0.7;
  })) {
    S.palm(x, z, R.range(8, 14), x < 520);
  }
  /* and what holds on to the face: round and low on every ledge that has a
   * hand of earth on it */
  for (const [x, z, y] of S.scatter(low ? 130 : 620, [402, 520, -215, 330], 2.6, (x, z, y) => y > 6 && coast.kind(x, z) !== KIND.rock && coast.kind(x, z) !== WORN && coast.kind(x, z) !== KIND.plough && coast.kind(x, z) !== KIND.road && free(x, z, 1) && offLine(TRAIL, x, z)[0] > 2.6 && x - lip(z) < 5 && coast.down(x, z, 2)[2] < 1.9 && wash(x, z, 19, 97) > -0.2)) {
    const r = R.range(0.9, 2.1);
    cushion(S, x, y - 0.3, z, r, r * R.range(0.6, 0.95), R.pick(['dhJungle', 'dhJungleLit', 'dhGrass', 'dhJungleDeep', 'dhGum']), low ? 6 : 8);
  }

  /* the nearest of the crop, plant by plant: a crown of stiff grey leaves */
  if (!low) {
    const c = Math.cos(ROW);
    const s = Math.sin(ROW);
    let left = 1500;
    for (let k = Math.floor((-60) / 1.7); k < 80 && left > 0; k += 1) {
      const u = (k + 0.5) * 1.7 + 500 * c;
      for (let v = -600; v < -430 && left > 0; v += 1.05) {
        const x = u * c - v * s + R.range(-0.1, 0.1);
        const z = u * s + v * c + R.range(-0.1, 0.1);
        if (x < 506 || x > 572 || z < -60 || z > 54 || coast.kind(x, z) !== KIND.plough) {
          continue;
        }
        const [h, edge] = plotOf(x, z);
        if (h < 0.45 || h > 0.83 || edge < 2.4) {
          continue;
        }
        left -= 1;
        const y = coast.floor(x, z);
        const b = S.bins.of(x, z, R.chance(0.6) ? 'dhGum' : 'dhJungleLit');
        const spin = R.range(0, 6.28);
        for (let i = 0; i < 6; i += 1) {
          const a = spin + i * 1.047;
          const [p, q] = [Math.cos(a), Math.sin(a)];
          const tri = [[-q * 0.09, 0.02, p * 0.09], [p * 0.62, 0.5 + (i % 2) * 0.22, q * 0.62], [q * 0.09, 0.02, -p * 0.09]];
          for (const t of [tri, [tri[0], tri[2], tri[1]]]) {
            for (const [e, f, g] of t) {
              b.pos.push(x + e, y + f, z + g);
              b.nor.push(p * 0.5, 0.8, q * 0.5);
            }
          }
        }
      }
    }
  }

  /* ---- a shed with a tin roof and the tank beside it, for the fields ---- */
  {
    const [x, z] = [596, 26];
    const y = coast.floor(x, z);
    coast.level(x, z, 11, 6, 0, y, 6);
    const shed = S.house(x, z, 8, 4.6, 0, { floors: 1, wall: 'dhRoofTin', roof: 'dhRoofRed', trim: 'dhTimberDark', pitch: 0.36, eave: 0.8, near: true, blank: 0.6, storey: 3.6, door: 'dhCedarDark' });
    /* its eaves are as wide as a door */
    for (const v of [-4.95, 4.95]) {
      S.solid(x, z + v, 8.7, 0.4, 0, shed.y + 3.6, shed.y + 3.95, 'eave');
    }
    const [tx, tz] = [x + 13, z + 2];
    const ty = coast.floor(tx, tz);
    B.cyl('dhTimber', [tx, ty - 0.6, tz], [tx, ty + 3.4, tz], 2.2, low ? 10 : 18);
    B.cyl('dhRoofTin', [tx, ty + 3.4, tz], [tx, ty + 3.7, tz], 2.35, low ? 10 : 18);
    for (const [u, v] of [[2.1, 0.9], [1.6, 1.6], [0.9, 2.1]]) {
      B.hidden(tx - u, ty - 0.6, tz - v, tx + u, ty + 3.7, tz + v, 'wall', 'tank');
    }
    truck(x - 11, z - 8, 0.6, 'dhRed');
  }

  /* ---- where a quad goes from: the edge is two hundred metres behind the wave
   * and its people have the best of it, so there is a rig stood in the channel,
   * between the boats and the shoulder, and the wave comes down the line at it ---- */
  B.spawn = rig(S, RIG, (x, z, how, y) => S.folk(x, z, Math.atan2(20 - z, 40 - x), how, { y, hats: 0.8 }));

  /* ---- the channel: whoever could get hold of anything that floats ---- */
  const at = [40, 60];
  const fleet = [
    { kind: 'mark', x: 100, z: 262, yaw: 0.7 },
    { kind: 'mark', x: 150, z: 262, yaw: 1.6 },
    { kind: 'folk', people: B.people, at },
    { kind: 'ski', x: 92, z: 206, roam: { r: 22, speed: 5 } },
    { kind: 'ski', x: 152, z: 200, roam: { r: 18, speed: 4 } },
    { kind: 'ski', x: 30, z: 226, roam: { r: 30, speed: 7 } },
    { kind: 'ski', x: 206, z: 224, roam: { r: 20, speed: 5 } },
    { kind: 'ski', x: -108, z: 236, roam: { r: 36, speed: 8 } },
    { kind: 'ski', x: -214, z: 30, roam: { r: 40, speed: 7 } },
    { kind: 'ski', x: -252, z: -40, roam: { r: 30, speed: 6 } },
    { kind: 'ski', x: 168, z: 232, yaw: 2.9 },
    { kind: 'ski', x: 176, z: 238, yaw: 3.3 },
    { kind: 'ski', x: 118, z: 226, yaw: 3.7 },
    { kind: 'launch', x: 124, z: 246, yaw: 3.9, paint: 0 },
    { kind: 'launch', x: 184, z: 258, yaw: 3.5, paint: 1 },
    { kind: 'launch', x: 78, z: 250, yaw: 4.3, paint: 2 },
    { kind: 'launch', x: 22, z: 262, yaw: 4.8, paint: 0 },
    { kind: 'launch', x: 216, z: 276, yaw: 3.2, paint: 2 },
    { kind: 'launch', x: -36, z: 276, yaw: 5.2, paint: 1 },
    { kind: 'launch', x: 104, z: 292, yaw: 4, paint: 1 },
    { kind: 'cruiser', x: 150, z: 282, yaw: 3.8, paint: 1 },
    { kind: 'cruiser', x: 52, z: 296, yaw: 4.4, paint: 0 },
    { kind: 'cruiser', x: -84, z: 318, yaw: 5.4, paint: 2 },
    { kind: 'cruiser', x: 206, z: 322, yaw: 3.4, paint: 0 },
    { kind: 'rib', x: 142, z: 218, yaw: 3.6, paint: 0 },
    { kind: 'rib', x: 54, z: 218, yaw: 4.4, paint: 1 },
    ...[[20, 192], [28, 199], [40, 193], [12, 203], [50, 201], [34, 208], [64, 196], [4, 196]].map(([x, z], i) => ({ kind: 'sitter', x, z, yaw: 4.2 + i * 0.23, paint: i % 6 })),
    { kind: 'heli', x: 262, z: -30, fly: 44, still: true, yaw: 2.77, paint: 0 },
    { kind: 'rotor', x: 262, z: -30, fly: 44, still: true, spin: 21 },
    ...[[404, 40, 26, 44], [420, -110, 30, 40], [436, 190, 24, 30], [380, 120, 36, 52]].map(([x, z, r, fly], i) => ({
      kind: 'gull', x, z, fly, paint: i % 2, roam: { r, speed: 7 },
    })),
  ];
  const watch = [];
  for (let z = -140; z < 180; z += 20) {
    watch.push({ x: 60, z, hx: 0, hz: 0 });
  }
  return {
    B, parts: B.P.list || B.P.parts || [], ground: coast, spawn: B.spawn, watch, people: B.people, fleet, draw: (kit) => S.draw(kit, low),
    /* the stream, for a quad that goes into it */
    wet: (x, y, z) => {
      if (y > 16 || x < 432 || x > 584 || z < 160 || z > 346) {
        return false;
      }
      const [d, bed] = offLine(STREAM, x, z);
      return d < 3.9 && y < bed - 0.1;
    },
  };
}

const NIHO = {
  id: ID,
  name: 'Niho Nui',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real: { ...real, far: { ...real.far, tall: [FROM, TALL] }, rim: real.rim.map((t, k) => rimOf(t, k ? TALL : 1.6)) },
  place,
  look: LOOK,
  ribs: 0.9,
  rough: { face: 0.9, rib: 10, roll: 0.3 },
  rim: Object.assign([0x5f8f88, 0x587aa4, 0x6c8ab6], { calm: 4, hang: belt() }),
  air: { near: 700, far: 13000 },
  cull: 1500,
  sea: {
    sky: { sunColor: 0xfff6e0, low: 0x9fd0ee, high: 0x2f78d0, mist: 0.04, near: 700, far: 13000 },
    ink: { deep: 0x071f58, navy: 0x0b3480, blue: 0x1156a8, teal: 0x1a86b8, green: 0x48c4bc, glow: 0xc4f4dc, foam: 0xffffff, foamShade: 0x9cc0ea },
    bed: { dye: 0.16, surge: 1.2, edge: 3, foam: 0.6, shoal: 0x12609c, shoalLit: 0x2f90bc, coral: 0x2c5a6c, floor: 0x6f9aa4 },
  },
  light: {
    points: [[452, 48, 6], [486, 49, -20], [470, 6, 190], [540, 52, 0]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 16, mist: 0.12,
  },
  cardLens: { eye: [165, 14, 180], at: [172, 9, 60] },
  attract: { at: [380, 60, 60], wide: 150, deep: 120 },
};

export const CARD_LENS = NIHO.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(NIHO, shell, onProgress, options);
