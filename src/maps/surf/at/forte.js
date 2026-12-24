/*
 * at/forte.js: Forte Grande. A long pale beach ends in a headland of golden
 * rock, and on the last of the headland, over the sea, there is an old fort
 * with a red light on its roof. The water in front of it is the tallest there
 * is. A town of white walls stands on the high cliff behind, another on the
 * sand under the far side of it, and on a winter's day with a swell on
 * everybody who lives in either is stood along the edge, looking down.
 *
 * The beach, the roads, the houses and the hills are where they are
 * (../real/forte.js). A satellite does not see a tongue of rock ninety metres
 * wide, so the headland is raised here, off the map's own line of its edge;
 * and what is on it: the fort, the light, the road down and the people.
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

import * as THREE from 'three';
import { sweep } from '../../downhill/shape.js';
import { Pole } from '../../northpole/frame.js';
import { SURF_SPOTS } from '../../registry.js';
import { buildBreak } from '../build.js';
import { WORN } from '../coast.js';
import { KIND, sheet, wash } from '../ground.js';
import real from '../real/forte.js';
import { Shore, cellAt } from '../shore.js';
import { SPOTS } from '../spots.js';

const ID = 'surfforte';

/*
 * A WINTER AFTERNOON. The sun is low over the sea on the fort's side, so it
 * comes along the wall from where the wave is running to, looks through the
 * top of it, and lays every ledge of the cliff out in light and shade. The
 * air over the sand is full of salt.
 */
const SKY = {
  sun: { color: 0xffe2b4, intensity: 3.3, at: [-46, 27, 41], soft: 1 },
  fill: { color: 0x9db8e6, intensity: 1.05, at: [30, 34, -40] },
  bounce: { color: 0xc8ccc0, intensity: 0.35, at: [20, -16, 20] },
  hemi: { sky: 0xc4d8f2, ground: 0x968f86, intensity: 1.35 },
  fog: { color: 0xc6d6de, near: 2, far: 2.6 },
  sky: {
    top: 0x3570a6, mid: 0x8cb8d0, haze: 0xe8eae2, bands: 26,
    cloud: 0xfdfaf4, cloudOpacity: 0.95, cloudShade: 0x94a6c6, cloudShadeOpacity: 0.85,
  },
  hills: { far: 0xa4b8c6, near: 0x88a2ae },
  grade: { shadowTint: 0xb4c2e2, lightTint: 0xfffcf4, saturation: 1.14, lift: 0.001, vignette: 0.18, warmth: 0.004 },
  air: 0xfff2dc,
};

const LOOK = {
  near: {
    grassLit: 0xada266, grass: 0x848a52, grassDeep: 0x5a6e4a, leafLit: 0x64884c, leaf: 0x3a6246, leafDeep: 0x24443c, sand: 0xe8dcc4, sandDeep: 0xdccdb0, rockLit: 0xd2ae7a, rock: 0xb08a5c, road: 0x96959a, roadEdge: 0xb99a6c,
  },
  far: {
    low: 0x8a985a, lowDeep: 0x647f4c, leafLit: 0x4a7446, leaf: 0x2b5440, high: 0x748754, highDeep: 0x506c4c, rockLit: 0xc89e6a, rock: 0x9c7a50,
  },
  bare: 0.95,
  wet: 1.3,
  sandWet: 0.8,
  strand: 6,
  band: 6.4,
  banded: 0,
  beds: 3.1,
  lanes: 1.5,
  scrub: 0.3,
  shade: 0x4a4a74,
  woods: [26, 260],
  tops: 900,
  crag: 0.9,
  patch: 620,
  farSand: 7,
  town: [0xfff8ec, 0xc06a48],
};

/* The height the fort stands at, and its roof. */
const FORT = 33.5;
const ROOF = FORT + 8;

/*
 * THE EDGE OF THE HEADLAND, as it is on the map, from the sand on its north
 * side round the point and back up under the town: [x, z, how high]. It is
 * twenty five metres of rock at the fort and near fifty where the road comes
 * down.
 */
const EDGE = [
  [500, 66, 4], [504, 73, 5.5], [511, 83, 8], [518, 89, 11], [527, 94, 14], [539, 98, 17], [542, 104, 18], [538, 112, 20], [537, 125, 22], [537, 136, 24], [529, 144, 25], [527, 152, 26], [530, 160, 27], [529, 178, 28.5], [528, 196, 29.5], [526, 205, 30], [520, 224, 31], [513, 241, 32], [506, 251, 32.5], [500, 275, 33], [490, 293, 32.5], [485, 305, 32], [486, 317, 32], [490, 327, 32], [491, 340, 31], [499, 345, 31], [504, 344, 31.5], [511, 338, 32.5], [524, 329, 33], [538, 318, 33], [549, 310, 33], [555, 303, 33.5], [565, 288, 34], [578, 272, 34.5], [584, 263, 35], [590, 248, 36], [600, 238, 38], [616, 220, 42], [631, 208, 45], [645, 198, 47], [660, 192, 49], [678, 189, 49], [703, 191, 48], [721, 188, 48], [737, 183, 48], [755, 171, 49], [771, 158, 51], [788, 149, 52], [810, 149, 52], [835, 147, 52],
];
/* The road down to it, and the track that leaves it for the sand. */
const ROAD = [[763, 93, 66], [747, 93, 66], [735, 95, 65], [723, 97, 64], [710, 102, 62], [702, 106, 61], [691, 113, 59], [670, 128, 55], [649, 142, 51.5], [633, 152, 48.5], [622, 164, 46], [610, 181, 43], [600, 199, 40.5], [591, 219, 38], [583, 234, 36.6], [570, 253, 35.2], [555, 268, 34.2], [546, 273, 33.8], [534, 276, 33.5]];
const TRACK = [[600, 78, 32], [590, 96, 31], [581, 110, 30], [588, 122, 31.5], [591, 138, 33], [590, 153, 33.4], [586, 166, 33], [580, 180, 33], [576, 193, 33], [573, 211, 33.2], [564, 230, 33.4], [556, 247, 33.5], [551, 260, 33.6], [546, 273, 33.8]];
/* Where what the satellite saw is right, and the two are brought together. */
const INLAND = [[835, 60], [760, 40], [690, 30], [640, 20], [596, 26], [566, 40], [535, 52], [500, 66]];

/* The fort's plan, off the map: a block on the land side, and a battery a
 * step down from it over the rocks. */
const PLAN = [[515, 283], [505, 304], [499, 309], [492, 318], [501, 322], [508, 313], [516, 302], [527, 310], [535, 302], [539, 299], [525, 298], [521, 295]];
const BATTERY = [[516, 302], [508, 313], [501, 322], [507, 329], [521, 319], [527, 310]];

const smooth = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const within = (pts, x, z) => {
  let on = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[j];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) {
      on = !on;
    }
  }
  return on;
};
/* How far from a line, and how high the line is there: [d, h]. */
const NEAREST = [0, 0];
const offLine = (pts, x, z) => {
  let best = Infinity;
  let h = 0;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [ax, az, ay] = pts[i];
    const [bx, bz, by] = pts[i + 1];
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

const offFort = (x, z) => (within(PLAN, x, z) || within(BATTERY, x, z) ? 0 : Math.min(offLine([...PLAN, PLAN[0]], x, z)[0], offLine([...BATTERY, BATTERY[0]], x, z)[0]));

/* How high the top of the headland is, off the three lines that say. */
const topOf = (x, z) => {
  let s = 0;
  let w = 0;
  for (const pts of [EDGE, ROAD, TRACK]) {
    const [d, h] = offLine(pts, x, z);
    const k = 1 / (d * d + 40);
    s += h * k;
    w += k;
  }
  return s / w;
};

/* Where the ropes run along the drop: the seaward one, where the map has a
 * fence, and the one over the far side. */
const FENCE = [[543, 80], [553, 101], [563, 105], [576, 111], [581, 120], [573, 128], [561, 146], [552, 164], [547, 178], [550, 192], [552, 210], [554, 227], [546, 233], [544, 243], [549, 251], [545, 261], [532, 267], [522, 270], [514, 275]];
const SEASIDE = [[600, 236], [586, 256], [578, 268], [564, 284], [552, 302]];

/*
 * HOW FAR THE ROCK STANDS OUT from the line the map draws, in metres. Hard
 * ribs with a gully cut sharp between each and the next, and smaller ones on
 * those: a headland that has stood in this sea since there was one is all
 * bones. Under the fort, and where people walk, it is not let back in.
 */
const crag = (x, z, all = false) => {
  const u = x + 0.35 * z;
  const v = z - 0.35 * x;
  const out = 8.4 * (Math.abs(wash(u, v, 26, 5)) * 2 - 0.62) + 3.2 * (Math.abs(wash(u, v, 11, 11)) * 2 - 0.6);
  if (all) {
    return out;
  }
  const kept = Math.min(offFort(x, z) - 5, offLine(FENCE, x, z)[0] - 1.5, offLine(SEASIDE, x, z)[0] - 1.5, offLine(ROAD, x, z)[0] - 5);
  const safe = 1 - smooth(kept, 0, 7);
  return out + (Math.max(0.8, out) - out) * safe;
};

/*
 * THE HEADLAND RAISED. Inside the edge the ground runs between the heights of
 * the edge, the road and the track. Outside it falls to the rocks in ledges,
 * for it is laid down in beds and the soft ones have gone.
 */
function headland(coast) {
  const g = coast.fine;
  const shape = [...EDGE, ...INLAND];
  const K = coast.kinds;
  const i0 = Math.max(1, Math.ceil((326 - g.x0) / g.step));
  const i1 = Math.min(g.nx - 2, Math.floor((828 - g.x0) / g.step));
  const j0 = Math.max(1, Math.ceil((30 - g.z0) / g.step));
  const j1 = Math.min(g.nz - 2, Math.floor((396 - g.z0) / g.step));
  for (let j = j0; j <= j1; j += 1) {
    for (let i = i0; i <= i1; i += 1) {
      const o = j * g.nx + i;
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      const was = g.H[o];
      const inn = within(shape, x, z);
      const cliff = offLine(EDGE, x, z)[0];
      const land = offLine(INLAND, x, z)[0];
      /* how much of this is ours: all of it by the sea and none of it where
       * the two meet, or by the edge of the fine ground */
      const ours = (inn ? smooth(land, 0, 46) : smooth(x - 0.47 * (z - 200), 330, 384) * smooth(z, 30, 66) * (1 - smooth(cliff - land, 0, 12))) * (1 - smooth(x, 770, 818));
      /* how far out past the lip of it, as the sea has left the lip */
      const d = (inn ? -cliff : cliff) - (cliff < 16 ? crag(x, z) : 0);
      const [rd, rh] = offLine(ROAD, x, z);
      const [td, th] = offLine(TRACK, x, z);
      const flat = 1 - smooth(rd, 3.6, 9);
      let h;
      if (d <= 0) {
        const flat2 = 1 - smooth(td, 2.4, 6);
        h = topOf(x, z) + (0.7 * wash(x, z, 17, 3) + 0.35 * wash(x, z, 7, 8)) * smooth(-d, 2, 9);
        h += (th - h) * flat2;
        h += (rh - h) * flat;
        /* the low end of it goes down into the sand in steps */
        const low = (1 - smooth(z, 92, 124)) * (1 - smooth(-d, 5, 12)) * (1 - flat2) * (1 - flat);
        const y = h / 1.9 + 0.7 * wash(x, z, 13, 27);
        h += ((Math.floor(y) + smooth(y - Math.floor(y), 0.2, 0.55)) * 1.9 - h) * low;
        /* the lip of it is worn round */
        h -= 1.1 * (1 - smooth(-d, 0, 4.5)) * (1 - flat);
      } else {
        const north = z < 300 && x < 545;
        /* boulders and sand at the foot, falling to the sea: the satellite
         * smeared the cliff out over the beach, and the beach is flat */
        const foot = Math.min(was, north ? Math.max(-1.6, 0.1 + 0.03 * (x - 302 - 0.47 * z) + 1.1 * smooth(x - 0.47 * z, 330, 380)) + 1.2 * Math.exp(-d / 16) : 0.8 + 2.4 * Math.exp(-d / 14));
        const tall = Math.max(0, topOf(x, z) - foot);
        const run = 3.4 + tall * 0.42;
        /* where the lip is kept in, the face under it is not */
        const t = (cliff < 26 ? Math.max(0.01, d + (crag(x, z) - crag(x, z, true)) * smooth(d, 0, 9)) : d) / run;
        if (t < 1) {
          const bed = 7.4 + 1.8 * wash(x, z, 60, 23);
          const y = (tall * (1 - t)) / bed + 0.55 * wash(x, z, 24, 29);
          const k = Math.floor(y);
          h = foot + Math.max(0, Math.min(tall, (k + smooth(y - k, 0.12, 0.66)) * bed)) - 0.6 + 1.1 * wash(x, z, 6, 13) * smooth(t, 0.1, 0.4);
        } else {
          h = foot;
        }
        /* and what has come off it, in a slope against it */
        h = Math.max(h, foot + Math.min(4.5, tall * 0.2) * Math.exp(-Math.max(0, d - run * 0.8) / 5) - 0.3);
        /* the floor of the shore is the same rock, planed: ribs of it stand
         * up through the wash with the sea in between */
        const reef = smooth(d - run, 0, 6) * (1 - smooth(d - run, 14, 46));
        h += reef * 2.3 * (Math.abs(wash(x + 0.6 * z, z - 0.6 * x, 13, 19)) * 1.9 - 0.62) * (z > 170 || !north ? 1 : 0.35);
      }
      g.H[o] = was + (h - was) * ours;
      /* and what the ground is, for its paint */
      if (ours > (d > 0 ? 0.05 : 0.4)) {
        const a = Math.floor((x - K.x0) / K.step);
        const b = Math.floor((z - K.z0) / K.step);
        const q = b * K.nx + a;
        if (d > 0) {
          /* stones against the cliff and off the point, and then the sand */
          K.k[q] = (d < 24 + 14 * wash(x, z, 24, 37) && d < (z - 92) * 0.7) || z > 232 + 26 * wash(x, z, 40, 39) || x > 560 ? KIND.rock : KIND.sand;
        } else if (offFort(x, z) < 5.5) {
          K.k[q] = KIND.paved;
        } else if (K.k[q] !== KIND.road) {
          /* the wind off the sea keeps the front of it bare, feet the edge of
           * it, and what is left is thin winter grass and scrub */
          const w = 0.46 * wash(x, z, 27, 61) + 0.34 * wash(x, z, 10, 62) + 0.4 * wash(x, z, 5, 64) + 0.42 * smooth(z, 110, 280) - 0.3;
          const feet = Math.min(offLine(FENCE, x, z)[0], offLine(SEASIDE, x, z)[0], rd - 2, td);
          K.k[q] = d > -2 - 2 * wash(x, z, 8, 63) ? KIND.rock : (w > 0.05 || feet < 3.4 || d > -6 ? WORN : KIND.pasture);
        }
      }
    }
  }
}

/*
 * THE GULLET. Halfway along the cliff the sea has cut in along a crack: a
 * slot with sheer sides that runs from the beach up to the grass, and one
 * span of the roof there used to be is still over it. The slot is dug here
 * and the span is laid across it in place().
 */
const GULLET = {
  mouth: [521, 151], head: [551, 129], wide: 6.2, floor: 2.6, from: 6, to: 14.5,
};
const GULL = Math.hypot(GULLET.head[0] - GULLET.mouth[0], GULLET.head[1] - GULLET.mouth[1]);
const GULL_U = [(GULLET.head[0] - GULLET.mouth[0]) / GULL, (GULLET.head[1] - GULLET.mouth[1]) / GULL];
/* how far up it a place is, how far across, and how wide it is there */
const inGullet = (x, z) => {
  const [mx, mz] = GULLET.mouth;
  const s = (x - mx) * GULL_U[0] + (z - mz) * GULL_U[1];
  return [s, -(x - mx) * GULL_U[1] + (z - mz) * GULL_U[0] + 1.6 * Math.sin(s * 0.2), GULLET.wide * (1 - 0.5 * smooth(s, 14, GULL)) + 1.2 * wash(x, z, 9, 47)];
};
function gullet(coast) {
  const g = coast.fine;
  const K = coast.kinds;
  const { mouth: [mx, mz], head: [hx, hz], floor } = GULLET;
  for (let j = Math.ceil((hz - 20 - g.z0) / g.step); j < (mz + 26 - g.z0) / g.step; j += 1) {
    for (let i = Math.ceil((mx - 26 - g.x0) / g.step); i < (hx + 20 - g.x0) / g.step; i += 1) {
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      const [s, v, w] = inGullet(x, z);
      const o = j * g.nx + i;
      const d = Math.max(Math.abs(v) - w, s - GULL, -13 - s);
      if (d < 3) {
        const was = g.H[o];
        /* sand at the mouth, then stones, then up to the grass in steps */
        const up = smooth(s, GULL * 0.42, GULL + 1);
        const h = floor + 0.05 * Math.max(0, s) + 0.7 * wash(x, z, 6, 51) + (was - floor) * (up * 0.7 + 0.3 * Math.floor(up * 4) / 4);
        g.H[o] = Math.min(was, h + (was - h) * smooth(d, 0, 3));
      }
      if (d < 2.2) {
        K.k[Math.floor((z - K.z0) / K.step) * K.nx + Math.floor((x - K.x0) / K.step)] = s < 4 && d < 0 ? KIND.sand : KIND.rock;
      }
    }
  }
}

/*
 * WHERE THE SAND MEETS THE LAND, which the map has as a ruled line and the
 * satellite as one long slope. It is a low cliff of the same gold rock in some
 * places, eaten back, and in others a dune that has blown up over it with
 * grass on it; and the paths down across the beach are gone with every tide.
 */
function dunes(coast) {
  const g = coast.fine;
  const K = coast.kinds;
  const bluff = (x, z) => smooth(wash(x * 0.4, z, 95, 81) + 0.4 * wash(x, z, 40, 82), -0.45, 0.1) * smooth(-z, -70, -30) * (1 - smooth(-z, 372, 425));
  for (let j = 1; j < g.nz - 1; j += 1) {
    for (let i = 1; i < g.nx - 1; i += 1) {
      const o = j * g.nx + i;
      const h = g.H[o];
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      if (h > 6 && h < 36 && z < 76 && x > 280) {
        const n = 2.6 * wash(x, z, 31, 83) + 1.6 * wash(x, z, 12, 84);
        const y = h + n;
        /* all of the climb in a few metres of the way, with a ledge in it */
        const to = y < 13 ? 6.6 + (y - 6) * 0.35 : (y < 18.5 ? 9.05 + (y - 13) * 2.95 + 0.9 * Math.sin((y - 13) * 2.3) : 25.3 + (y - 18.5) * 0.62);
        g.H[o] = h + (Math.max(h - 6, Math.min(h + 9, to)) - h) * bluff(x, z) * smooth(h, 6, 9) * (1 - smooth(h, 27, 36));
      }
    }
  }
  for (let j = 0; j < K.nz; j += 1) {
    for (let i = 0; i < K.nx; i += 1) {
      const q = j * K.nx + i;
      const x = K.x0 + (i + 0.5) * K.step;
      const z = K.z0 + (j + 0.5) * K.step;
      const k = K.k[q];
      if (z > 90 || x < 60 || (k !== KIND.sand && k !== KIND.road && k !== KIND.pasture)) {
        continue;
      }
      const h = coast.floor(x, z);
      const grass = smooth(h, 7, 24) * 1.5 + 0.75 * wash(x, z, 44, 71) + 0.5 * wash(x, z, 15, 72);
      if (k === KIND.pasture) {
        if (x < 720 && z < 66 && h < 13 && grass < 1.02) {
          K.k[q] = KIND.sand;
        }
      } else if (k === KIND.sand && grass > 0.95) {
        K.k[q] = KIND.pasture;
      } else if (k === KIND.road && h < 9) {
        K.k[q] = KIND.sand;
      }
    }
  }
}

/*
 * THE HIGH CLIFF UNDER THE TOWN. The satellite's squares are thirty metres
 * wide and a cliff is not, so it has the drop as a hillside. What falls is
 * brought together again: every place is asked how high it is between the
 * highest and the lowest near it, and sent most of the way to one or the
 * other.
 */
function sheer(coast) {
  const g = coast.mid;
  const was = g.H.slice();
  const r = 3;
  for (let j = r; j < g.nz - r; j += 1) {
    for (let i = r; i < g.nx - r; i += 1) {
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      const ours = smooth(x, 836, 900) * smooth(z, -330, -270) * (1 - smooth(z, 190, 240));
      if (ours <= 0) {
        continue;
      }
      let lo = Infinity;
      let hi = -Infinity;
      for (let b = -r; b <= r; b += 1) {
        for (let a = -r; a <= r; a += 1) {
          if (a * a + b * b <= r * r + 1) {
            const v = was[(j + b) * g.nx + i + a];
            lo = Math.min(lo, v);
            hi = Math.max(hi, v);
          }
        }
      }
      const o = j * g.nx + i;
      const k = smooth(hi - lo, 26, 48) * ours;
      const low = Math.max(-1, lo);
      const u = (Math.max(low, was[o]) - low) / Math.max(1, hi - low);
      const to = low + (hi - low) * (0.12 * u + 0.88 * smooth(u + 0.12 * wash(x, z, 70, 91), 0.36, 0.64));
      g.H[o] = was[o] + (to - was[o]) * k * 0.9;
    }
  }
}

/* A rock standing in the sea off the point: up out of it steeply to a broken
 * top. [x, z, how far across, how high] */
const STACKS = [[466, 375, 15, 13], [458, 331, 7, 5], [421, 417, 5, 2.6], [447, 352, 6, 2.4], [480, 366, 6, 3]];
function stacks(coast) {
  const g = coast.fine;
  for (const [x, z, r, y] of STACKS) {
    const n = Math.ceil((r * 1.5) / g.step);
    const ci = Math.round((x - g.x0) / g.step);
    const cj = Math.round((z - g.z0) / g.step);
    for (let j = Math.max(1, cj - n); j <= Math.min(g.nz - 2, cj + n); j += 1) {
      for (let i = Math.max(1, ci - n); i <= Math.min(g.nx - 2, ci + n); i += 1) {
        const px = g.x0 + i * g.step;
        const pz = g.z0 + j * g.step;
        const d = Math.hypot((px - x) * 1.2, pz - z) / r + 0.34 * (Math.abs(wash(px, pz, 9, 41)) * 2 - 0.6);
        if (d < 1.15) {
          const o = j * g.nx + i;
          /* what is left of the same beds, in the same steps */
          const u = ((y + 3) * (1 - smooth(d, 0.12, 1.12))) / 3.4 + 0.3 * wash(px, pz, 8, 43);
          g.H[o] = Math.max(g.H[o], -3 + (Math.floor(u) + smooth(u - Math.floor(u), 0.1, 0.6)) * 3.4);
        }
      }
    }
  }
}

/* The beach on the far side, under the town: sand, where the satellite saw a
 * step at the water. */
function cove(coast) {
  const g = coast.mid;
  const K = coast.kinds;
  for (let j = 0; j < g.nz; j += 1) {
    for (let i = 0; i < g.nx; i += 1) {
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      const o = j * g.nx + i;
      if (x > 1150 && z > -30 && z < 240 && g.H[o] > 0 && g.H[o] < 9) {
        g.H[o] *= 0.42;
        /* and it ends where the far land's own beach takes it up */
        g.H[o] -= 5 * smooth(x, 1340, 1410) * smooth(z, 112, 158);
        const a = Math.floor((x - K.x0) / K.step);
        const b = Math.floor((z - K.z0) / K.step);
        for (let q = -4; q <= 4; q += 1) {
          for (let p = -4; p <= 4; p += 1) {
            const c = a + p;
            const d = b + q;
            if (z > 10 && c >= 0 && c < K.nx && d >= 0 && d < K.nz && K.k[d * K.nx + c] !== KIND.road) {
              K.k[d * K.nx + c] = KIND.sand;
            }
          }
        }
      }
    }
  }
}

function place({ low, coast }) {
  sheer(coast);
  dunes(coast);
  headland(coast);
  stacks(coast);
  gullet(coast);
  cove(coast);
  const B = new Pole();
  B.people = [];
  B.pines = [];
  B.rocks = [];
  const S = new Shore(coast, B, { low, seed: 1577 });
  const { R } = S;

  /* a face through points of the world, turned to look the way `out` says */
  const at = S.turned(515, 0, 305, 0);
  const face = (m, out, ...pts) => {
    const [a, b, c] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const q = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [...pts].reverse() : pts;
    at.face(m, ...q.map(([x, y, z]) => [x - 515, y, z - 305]));
  };
  /* a plan drawn in or out by `by` */
  const grow = (pts, by) => {
    let area = 0;
    pts.forEach(([x, z], i) => {
      const [p, q] = pts[(i + 1) % pts.length];
      area += x * q - p * z;
    });
    const s = area > 0 ? 1 : -1;
    return pts.map(([x, z], i) => {
      const [ax, az] = pts[(i + pts.length - 1) % pts.length];
      const [bx, bz] = pts[(i + 1) % pts.length];
      const l0 = Math.hypot(x - ax, z - az);
      const l1 = Math.hypot(bx - x, bz - z);
      const n0 = [((z - az) / l0) * s, (-(x - ax) / l0) * s];
      const n1 = [((bz - z) / l1) * s, (-(bx - x) / l1) * s];
      const k = Math.max(0.35, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
      return [x + ((n0[0] + n1[0]) * by) / k, z + ((n0[1] + n1[1]) * by) / k];
    });
  };
  const flat = (m, pts, y) => {
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      face(m, [0, 1, 0], ...[a, b, c].map((i) => [pts[i][0], y, pts[i][1]]));
    }
  };
  /* solid from y0 to y1 under a plan: a box a strip of it */
  const fill = (pts, y0, y1) => {
    const zs = pts.map((p) => p[1]);
    for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.2) {
      const m = z + 0.6;
      const xs = [];
      pts.forEach(([ax, az], i) => {
        const [bx, bz] = pts[(i + 1) % pts.length];
        if ((az > m) !== (bz > m)) {
          xs.push(ax + ((bx - ax) * (m - az)) / (bz - az));
        }
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        B.hidden(xs[i], y0, z, xs[i + 1], y1, z + 1.2, 'wall', 'fort');
      }
    }
  };
  /*
   * A WORK OF THE FORT: walls that lean in as they go up, a cord of stone
   * round them at the deck, and a parapet over it with a notch every few
   * metres where a gun looked out.
   */
  const work = (pts, foot, deck, open = () => false) => {
    const lean = 0.95;
    const o = grow(pts, 1.1);
    const w = grow(pts, 1.1 - lean);
    const cord = grow(pts, 0.42);
    const inner = grow(pts, -0.62);
    const n = pts.length;
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      const l = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
      const ox = o[i][0] - inner[i][0] + o[j][0] - inner[j][0];
      const oz = o[i][1] - inner[i][1] + o[j][1] - inner[j][1];
      /* the wall's own way out, square to it */
      let nx = -(pts[j][1] - pts[i][1]) / l;
      let nz = (pts[j][0] - pts[i][0]) / l;
      if (nx * ox + nz * oz < 0) {
        nx = -nx;
        nz = -nz;
      }
      const out = [nx, 0.1, nz];
      const go = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const P = ([x, z], y) => [x, y, z];
      /* a foot of bare stone, then the lime wash */
      const k = (2.2 - 0) / (deck - foot);
      const mi = go(o[i], w[i], k + 0.1);
      const mj = go(o[j], w[j], k + 0.1);
      const ym = foot + (deck - foot) * (k + 0.1);
      face('dhWallStone', out, P(o[i], foot - 7), P(o[j], foot - 7), P(o[j], foot), P(o[i], foot));
      face('dhWallStone', out, P(o[i], foot), P(o[j], foot), P(mj, ym), P(mi, ym));
      face('dhPlaster', out, P(mi, ym), P(mj, ym), P(w[j], deck - 0.25), P(w[i], deck - 0.25));
      /* quoins up the corner, long and short */
      for (const [end, other] of [[0, 1], [1, 0]]) {
        for (let q = 0; ym + q * 0.62 < deck - 0.6; q += 1) {
          const y0 = ym + q * 0.62;
          const y1 = Math.min(deck - 0.25, y0 + 0.62);
          const t0 = (y0 - ym) / (deck - 0.25 - ym);
          const t1 = (y1 - ym) / (deck - 0.25 - ym);
          const wide = Math.min(0.45, ((q % 2 ? 0.62 : 1.05)) / l);
          const e0 = [go(mi, w[i], t0), go(mj, w[j], t0)];
          const e1 = [go(mi, w[i], t1), go(mj, w[j], t1)];
          const pt = (e, a, y) => {
            const [x, z] = go(e[end], e[other], a);
            return [x + nx * 0.035, y, z + nz * 0.035];
          };
          face('dhStone', out, pt(e0, 0, y0), pt(e0, wide, y0), pt(e1, wide, y1), pt(e1, 0, y1));
        }
      }
      if (open(i)) {
        continue;
      }
      /* the cord */
      face('dhStone', out, P(cord[i], deck - 0.25), P(cord[j], deck - 0.25), P(cord[j], deck + 0.08), P(cord[i], deck + 0.08));
      face('dhStone', [0, 1, 0], P(cord[i], deck + 0.08), P(cord[j], deck + 0.08), P(w[j], deck + 0.08), P(w[i], deck + 0.08));
      face('dhStoneDark', [0, -1, 0], P(cord[i], deck - 0.25), P(cord[j], deck - 0.25), P(w[j], deck - 0.25), P(w[i], deck - 0.25));
      /* the parapet, in lengths with a notch between */
      const count = l > 9 ? Math.max(1, Math.round(l / 4.6)) : 1;
      const cut = count > 1 ? 0.42 / l : 0;
      for (let q = 0; q < count; q += 1) {
        const a = q / count + (q ? cut : 0);
        const b = (q + 1) / count - (q + 1 < count ? cut : 0);
        const wa = go(w[i], w[j], a);
        const wb = go(w[i], w[j], b);
        const ia = go(inner[i], inner[j], a);
        const ib = go(inner[i], inner[j], b);
        const y1 = deck + 1.05;
        face('dhPlaster', out, P(wa, deck), P(wb, deck), P(wb, y1), P(wa, y1));
        face('dhPlaster', [-nx, 0, -nz], P(ia, deck), P(ib, deck), P(ib, y1), P(ia, y1));
        face('dhStone', [0, 1, 0], P(wa, y1), P(wb, y1), P(ib, y1), P(ia, y1));
        if (count > 1) {
          const along = [(wb[0] - wa[0]) / l, 0, (wb[1] - wa[1]) / l];
          if (q) {
            face('dhPlaster', along.map((v) => -v), P(wa, deck), P(ia, deck), P(ia, y1), P(wa, y1));
          }
          if (q + 1 < count) {
            face('dhPlaster', along, P(wb, deck), P(ib, deck), P(ib, y1), P(wb, y1));
            const sa = go(w[i], w[j], b);
            const sb = go(w[i], w[j], (q + 1) / count + cut);
            const ta = go(inner[i], inner[j], b);
            const tb = go(inner[i], inner[j], (q + 1) / count + cut);
            face('dhStone', [0, 1, 0], P(sa, deck + 0.42), P(sb, deck + 0.42), P(tb, deck + 0.42), P(ta, deck + 0.42));
            face('dhPlaster', out, P(sa, deck), P(sb, deck), P(sb, deck + 0.42), P(sa, deck + 0.42));
            face('dhPlaster', [-nx, 0, -nz], P(ta, deck), P(tb, deck), P(tb, deck + 0.42), P(ta, deck + 0.42));
          }
        }
        const ca = go(wa, ia, 0.5);
        const cb = go(wb, ib, 0.5);
        B.cap('dhPlaster', [ca[0], deck + 0.3, ca[1]], [cb[0], deck + 0.3, cb[1]], 0.36, { draw: false });
        B.cap('dhPlaster', [ca[0], y1 - 0.36, ca[1]], [cb[0], y1 - 0.36, cb[1]], 0.36, { draw: false });
      }
    }
    flat('dhConcrete', w, deck);
    fill(grow(pts, 0.5), foot - 6, deck);
  };

  /* something round, through points of the world: a limb, a horn */
  const round = (m, pts, rad, opts = {}) => {
    const q = sweep(pts, rad, { along: low ? 4 : 8, round: low ? 6 : 12, caps: 2, hex: 0xffffff, ...opts }).toNonIndexed();
    const b = S.bins.of(pts[0][0], pts[0][2], m);
    for (const v of q.attributes.position.array) {
      b.pos.push(v);
    }
    for (const v of q.attributes.normal.array) {
      b.nor.push(v);
    }
    q.dispose();
  };

  /* ---- what is left of the roof of the gullet: one span of the cliff ---- */
  {
    const { mouth: [mx, mz], wide, floor, from, to } = GULLET;
    const yaw = Math.atan2(GULL_U[1], GULL_U[0]);
    const rows = 5;
    const cols = 12;
    const p = (i, j, up) => {
      const a = (j / cols) * 2 - 1;
      const w = a * (wide + 4.2);
      /* thinner in the middle, as such a thing is the day before it goes */
      const s = from + ((to - from) * i) / rows + (i === 0 ? 2.2 * (1 - a * a) - 1.4 : (i === rows ? -2.2 * (1 - a * a) + 1.4 : 0)) + (i === 0 || i === rows ? wash(a * 9, i, 2, 61) : 0);
      const v = w - 1.6 * Math.sin(s * 0.2);
      const x = mx + GULL_U[0] * s - GULL_U[1] * v;
      const z = mz + GULL_U[1] * s + GULL_U[0] * v;
      /* as high as the ground is on either hand, and a little sunk between */
      const hand = (q) => {
        const e = q * (wide + 5.4) - 1.6 * Math.sin(s * 0.2);
        return coast.floor(mx + GULL_U[0] * (s + 2) - GULL_U[1] * e, mz + GULL_U[1] * (s + 2) + GULL_U[0] * e);
      };
      const top = hand(-1) + ((hand(1) - hand(-1)) * (a + 1)) / 2 - 1.3 * (1 - a * a) + 0.6 * wash(x, z, 4, 69) - (i === 0 || i === rows ? 0.7 : 0);
      const bend = 1 - (w / (wide + 1.4)) ** 2;
      const arch = bend > 0 ? Math.max(floor + 6, top - 4.6 - 1.2 * a * a) - (1 - bend ** 0.42) * 9 + 0.6 * wash(x, z, 3, 67) : floor - 1.4;
      return [x, up ? top : Math.min(arch, top - 1.9), z];
    };
    for (let i = 0; i < rows; i += 1) {
      for (let j = 0; j < cols; j += 1) {
        for (const up of [1, 0]) {
          face('dhRockSand', [0, up ? 1 : -1, 0], p(i, j, up), p(i + 1, j, up), p(i + 1, j + 1, up));
          face('dhRockSand', [0, up ? 1 : -1, 0], p(i, j, up), p(i + 1, j + 1, up), p(i, j + 1, up));
        }
        const q = [p(i, j, 0), p(i + 1, j, 0), p(i, j + 1, 0), p(i + 1, j + 1, 0)];
        const t = [p(i, j, 1), p(i + 1, j, 1), p(i, j + 1, 1), p(i + 1, j + 1, 1)];
        const mid = (k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4;
        S.solid(mid(0), mid(2), (to - from) / rows / 2, (wide + 4.2) / cols, yaw, Math.max(...q.map((e) => e[1])), Math.min(...t.map((e) => e[1])), 'arch');
      }
    }
    for (let j = 0; j < cols; j += 1) {
      face('dhRockSand', [-GULL_U[0], 0, -GULL_U[1]], p(0, j, 0), p(0, j + 1, 0), p(0, j + 1, 1), p(0, j, 1));
      face('dhRockSand', [GULL_U[0], 0, GULL_U[1]], p(rows, j, 0), p(rows, j + 1, 0), p(rows, j + 1, 1), p(rows, j, 1));
    }
  }

  /* ---- the fort ---- */
  const LOWER = ROOF - 2.6;
  work(BATTERY, FORT, LOWER, (i) => i === 0 || i === 1 || i === 5);
  work(PLAN, FORT, ROOF);
  /* a doorway on the land side, with a saint in a niche over it */
  {
    const [a, b] = [[525, 298], [539, 299]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const n = [u[1], -u[0]];
    const p = (s, y, off) => [a[0] + u[0] * s + n[0] * off, y, a[1] + u[1] * s + n[1] * off];
    const slab = (m, s0, y0, s1, y1, o0, o1) => {
      face(m, [n[0], 0, n[1]], p(s0, y0, o1), p(s1, y0, o1), p(s1, y1, o1), p(s0, y1, o1));
      face(m, [0, 1, 0], p(s0, y1, o0), p(s1, y1, o0), p(s1, y1, o1), p(s0, y1, o1));
      face(m, [-u[0], 0, -u[1]], p(s0, y0, o0), p(s0, y0, o1), p(s0, y1, o1), p(s0, y1, o0));
      face(m, [u[0], 0, u[1]], p(s1, y0, o0), p(s1, y0, o1), p(s1, y1, o1), p(s1, y1, o0));
    };
    const m = 7;
    slab('dhStone', m - 1.75, FORT - 0.4, m - 1.15, FORT + 3.5, 0, 1.42);
    slab('dhStone', m + 1.15, FORT - 0.4, m + 1.75, FORT + 3.5, 0, 1.42);
    slab('dhStone', m - 2, FORT + 3.5, m + 2, FORT + 4.05, 0, 1.5);
    slab('dhCedarDark', m - 1.15, FORT - 0.2, m + 1.15, FORT + 3.5, 0, 1.22);
    slab('dhStone', m - 0.95, FORT + 4.05, m + 0.95, FORT + 6.1, 0, 0.72);
    slab('dhStoneDark', m - 0.6, FORT + 4.3, m + 0.6, FORT + 5.8, 0, 0.76);
    slab('dhWhite', m - 0.24, FORT + 4.35, m + 0.24, FORT + 5.6, 0, 0.98);
    B.hidden(530, FORT - 1, 296.2, 535.2, FORT + 4, 299, 'wall', 'fort');
    /* small windows deep in the wall, all round */
    const holes = [[[515, 283], [521, 295]], [[525, 298], [539, 299]], [[505, 304], [515, 283]], [[492, 318], [499, 309]], [[501, 322], [492, 318]], [[527, 310], [535, 302]]];
    for (const [q, r] of holes) {
      const L = Math.hypot(r[0] - q[0], r[1] - q[1]);
      const v = [(r[0] - q[0]) / L, (r[1] - q[1]) / L];
      let k = [v[1], -v[0]];
      if (within(PLAN, (q[0] + r[0]) / 2 + k[0], (q[1] + r[1]) / 2 + k[1])) {
        k = [-k[0], -k[1]];
      }
      const count = Math.max(1, Math.floor(L / 4.4));
      for (let i = 0; i < count; i += 1) {
        const s = ((i + 0.5) * L) / count;
        if (q[0] === 525 && Math.abs(s - 7) < 2.6) {
          continue;
        }
        const y = FORT + 3.9;
        const c = (ds, dy, off) => [q[0] + v[0] * (s + ds) + k[0] * off, y + dy, q[1] + v[1] * (s + ds) + k[1] * off];
        const lean = 1.1 - 0.95 * (3.9 / 7) + 0.03;
        const up = 0.95 / 7;
        face('dhStone', [k[0], 0, k[1]], c(-0.62, -0.72, lean + 0.72 * up), c(0.62, -0.72, lean + 0.72 * up), c(0.62, 0.72, lean - 0.72 * up), c(-0.62, 0.72, lean - 0.72 * up));
        face('dhWindow', [k[0], 0, k[1]], c(-0.38, -0.48, lean + 0.48 * up + 0.04), c(0.38, -0.48, lean + 0.48 * up + 0.04), c(0.38, 0.48, lean - 0.48 * up + 0.04), c(-0.38, 0.48, lean - 0.48 * up + 0.04));
      }
    }
  }
  /*
   * THE LIGHT: a red iron drum on the corner of the roof that is nearest the
   * sea, a gallery round it, and a lantern with a red cap.
   */
  const LIGHT = { x: 502.8, z: 315.4 };
  {
    const { x, z } = LIGHT;
    const k = 1.24;
    const n = low ? 12 : 24;
    const drum = (m, y0, y1, r, top = r) => B.cyl(m, [x, ROOF + y0 * k, z], [x, ROOF + y1 * k, z], r * k, n, top * k);
    const bar = (a, r, y0, b, q, y1, w) => B.cyl('dhRed', [x + Math.cos(a) * r * k, ROOF + y0 * k, z + Math.sin(a) * r * k], [x + Math.cos(b) * q * k, ROOF + y1 * k, z + Math.sin(b) * q * k], w, 5);
    drum('dhWhite', -0.1, 0.7, 1.72);
    drum('dhRed', 0.7, 3.7, 1.3, 1.2);
    drum('dhRed', 2.1, 2.24, 1.32);
    drum('dhRed', 3.5, 3.7, 1.4, 2);
    drum('dhWhite', 3.7, 3.86, 2.05);
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const b = ((i + 1) / 16) * Math.PI * 2;
      bar(a, 1.92, 3.8, a, 1.92, 4.75, 0.035);
      bar(a, 1.92, 4.3, b, 1.92, 4.3, 0.035);
      bar(a, 1.92, 4.75, b, 1.92, 4.75, 0.045);
    }
    drum('dhRed', 3.86, 4.45, 1.12);
    drum('dhWindowLit', 4.45, 6, 0.98);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      bar(a, 1.03, 4.4, a, 1.03, 6.05, 0.06);
    }
    drum('dhRed', 5.98, 6.18, 1.36, 1.28);
    drum('dhRed', 6.18, 6.75, 1.24, 0.86);
    drum('dhRed', 6.75, 7.1, 0.86, 0.3);
    B.ball('dhRed', x, ROOF + 7.25 * k, z, 0.32);
    B.cyl('dhIron', [x, ROOF + 7.3 * k, z], [x, ROOF + 8.6 * k, z], 0.045, 5);
    B.cyl('dhIron', [x - 0.55, ROOF + 8 * k, z], [x + 0.55, ROOF + 8 * k, z], 0.035, 5);
    /* its door, on the side of the stair */
    B.box('dhWhite', x + 1.3, ROOF, z - 0.6, x + 1.8, ROOF + 2.7, z + 0.6);
    B.box('dhCedarDark', x + 1.76, ROOF + 0.2, z - 0.42, x + 1.86, ROOF + 2.4, z + 0.42, { solid: false });
    B.cap('dhRed', [x, ROOF + 1, z], [x, ROOF + 3.2, z], 1.62, { draw: false });
    B.cap('dhRed', [x, ROOF + 5.4, z], [x, ROOF + 7.6, z], 1.35, { draw: false });
    B.hidden(x - 1.85, ROOF + 4.4, z - 1.85, x + 1.85, ROOF + 5.9, z + 1.85, 'wall', 'light');
  }
  /* the head of the stair, whose flat roof is where a quad goes from */
  {
    const T = S.turned(514.4, ROOF, 293.2, 0);
    T.box('dhPlaster', -2.4, -0.2, -2.4, 2.4, 2.5, 2.4);
    T.box('dhStone', -2.55, 2.5, -2.55, 2.55, 2.7, 2.55);
    T.pane('dhStone', '+v', 2.4, -0.75, 0, 0.75, 2.25, 0.03);
    T.pane('dhCedarDark', '+v', 2.4, -0.55, 0, 0.55, 2.08, 0.06);
    B.hidden(511.85, ROOF - 0.2, 290.65, 516.95, ROOF + 2.7, 295.75, 'wall', 'stair');
    B.spawn = { x: 514.4, y: ROOF + 2.7, z: 293.2, deg: 150 };
  }
  /* two flags on the landward corners */
  for (const [x, z, m] of [[537, 300.2, 'dhTentRed'], [516, 285.4, 'dhBannerYellow']]) {
    B.post('dhWhite', x, z, ROOF, ROOF + 7.5, 0.06);
    for (let i = 0; i < 4; i += 1) {
      const y = ROOF + 5.6 + 0.1 * Math.sin(i * 1.6);
      B.deco(m, x + 0.06 + i * 0.62, y, z - 0.03 + 0.09 * Math.sin(i * 1.9), x + 0.7 + i * 0.62, y + 1.6, z + 0.03 + 0.09 * Math.sin(i * 1.9));
    }
  }
  /* who is on the roof: along every wall that looks at the water */
  const stand = (x, z, y, cheer) => B.people.push({ x, y, z, cheer });
  {
    const inner = grow(PLAN, -1.25);
    const second = grow(PLAN, -2.05);
    const line = (a, b, gap, y, chance) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0.4; s < l - 0.3; s += gap * R.range(0.85, 1.3)) {
        if (R.chance(chance)) {
          const x = a[0] + ((b[0] - a[0]) * s) / l;
          const z = a[1] + ((b[1] - a[1]) * s) / l;
          if (Math.hypot(x - LIGHT.x, z - LIGHT.z) > 2.5 && Math.max(Math.abs(x - 514.4), Math.abs(z - 293.2)) > 3.1) {
            stand(x, z, y, R.chance(0.35));
          }
        }
      }
    };
    for (const i of [0, 1, 2, 3]) {
      line(inner[i], inner[i + 1], 0.74, ROOF, 0.86);
      line(second[i], second[i + 1], 0.86, ROOF, 0.55);
    }
    const under = grow(BATTERY, -1.3);
    for (const i of [2, 3]) {
      line(under[i], under[i + 1], 0.9, LOWER, 0.7);
    }
  }
  /* the long lenses, on their legs, along the same wall */
  const lens = (x, z, y, yaw) => B.dress(() => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let i = 0; i < 3; i += 1) {
      const a = yaw + i * 2.094 + 0.4;
      B.cyl('dhIron', [x + Math.cos(a) * 0.42, y, z + Math.sin(a) * 0.42], [x, y + 1.32, z], 0.022, 5);
    }
    B.cyl('dhWhite', [x, y + 1.44, z], [x + c * 0.62, y + 1.47, z + s * 0.62], 0.075, 9, 0.11);
    B.cyl('dhIron', [x - c * 0.22, y + 1.43, z - s * 0.22], [x, y + 1.44, z], 0.085, 8);
  });
  for (const [x, z] of [[509.6, 297.4], [507.6, 301.6], [504.3, 306.6], [498.4, 311.6], [496.2, 314.2]]) {
    lens(x, z, ROOF, Math.atan2(150 - z, 150 - x));
  }

  /*
   * THE STEPS: from the bend of the road straight down the bank to the fort,
   * and from the road again to the low viewpoint, for nobody who has come for
   * this walks round by the road. A tread is laid on the highest of the
   * ground under it, and never lower than the one it leads down to.
   */
  const STEPS = [[[599, 201], [575, 212], 1.5], [[646, 145], [594, 141], 1.3]];
  for (const [[ax, az], [bx, bz], w] of STEPS) {
    const l = Math.hypot(bx - ax, bz - az);
    const u = [(bx - ax) / l, (bz - az) / l];
    const yaw = Math.atan2(u[1], u[0]);
    const n = Math.round(l / 0.62);
    const tread = l / n;
    let y = -Infinity;
    for (let i = n + 5; i >= 0; i -= 1) {
      const s = (i + 0.5) * tread;
      const x = ax + u[0] * s;
      const z = az + u[1] * s;
      let g = -Infinity;
      for (const q of [-w, 0, w]) {
        for (const e of [-0.5, 0.5]) {
          g = Math.max(g, coast.floor(x + u[0] * e * tread - u[1] * q, z + u[1] * e * tread + u[0] * q));
        }
      }
      /* the last few go on down until they meet the path */
      if (i >= n) {
        const end = coast.floor(bx, bz) + 0.05 - (i - n) * 0.16;
        if (end < g - 0.1) {
          continue;
        }
        y = end;
      } else {
        y = Math.max(y, g + 0.05);
      }
      const T = S.turned(x, y, z, yaw);
      T.box('dhStone', -tread / 2 - 0.03, -1.3, -w, tread / 2, 0, w);
      for (const q of [-1, 1]) {
        T.box('dhWhite', -tread / 2, -1.3, q * (w + 0.16) - 0.16, tread / 2, 0.42, q * (w + 0.16) + 0.16);
      }
      if (i % 3 === 1) {
        S.solid(x, z, tread * 1.5, w + 0.3, yaw, y - 1.6, y, 'steps');
      }
      if (R.chance(0.3)) {
        B.people.push({ x: x - u[1] * w * R.range(-0.7, 0.7), y, z: z + u[0] * w * R.range(-0.7, 0.7), cheer: false });
      }
    }
  }
  const offSteps = (x, z) => STEPS.every(([a, b, w]) => offLine([[...a, 0], [...b, 0]], x, z)[0] > w + 0.9);

  /* ---- everybody else: down the fence, along the road and on the grass ---- */
  /* posts and a rope along the edge, where the map has a fence */
  const post = (x, z) => B.post('dhTimber', x, z, coast.floor(x, z) - 0.4, coast.floor(x, z) + 1.05, 0.07);
  const rope = (pts, gap) => {
    let was = null;
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      const n = Math.max(1, Math.round(l / gap));
      for (let k = i ? 1 : 0; k <= n; k += 1) {
        const x = pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * k) / n;
        const z = pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * k) / n;
        post(x, z);
        const y = coast.floor(x, z);
        if (was) {
          for (const h of [0.92, 0.5]) {
            B.cyl('dhTimberDark', [was[0], was[1] + h, was[2]], [x, y + h, z], 0.035, 5);
          }
          B.cap('dhTimber', [was[0], was[1] + 0.7, was[2]], [x, y + 0.7, z], 0.1, { draw: false });
        }
        was = [x, y, z];
      }
    }
  };
  rope(FENCE, 3.2);
  rope(SEASIDE, 3.4);

  const level = (x, z) => offSteps(x, z) && Math.abs(coast.floor(x + 0.45, z) - coast.floor(x - 0.45, z)) < 0.62 && Math.abs(coast.floor(x, z + 0.45) - coast.floor(x, z - 0.45)) < 0.62;
  /* behind a line, on its landward side, `rows` deep */
  const along = (pts, rows, full, back) => {
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const [a, b] = [pts[i], pts[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      if (n[0] * back[0] + n[1] * back[1] < 0) {
        n = [-n[0], -n[1]];
      }
      for (let r = 0; r < rows; r += 1) {
        for (let s = 0.4; s < l; s += R.range(0.6, 1.2)) {
          /* they stand in knots, thick here and thin there, and never in ranks */
          if (R.chance(full * (1 - r * 0.13) * (0.85 + 0.7 * wash(a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l + r * 2, 11, 97)))) {
            const off = 0.75 + r * 0.9 + R.range(-0.2, 0.2) * (r ? 2.2 : 0.6);
            const x = a[0] + ((b[0] - a[0]) * s) / l + n[0] * off;
            const z = a[1] + ((b[1] - a[1]) * s) / l + n[1] * off;
            if (level(x, z)) {
              stand(x, z, coast.floor(x, z), R.chance(0.3));
            }
          }
        }
      }
    }
  };
  along(FENCE.slice(5, 17), low ? 3 : 5, 0.74, [1, 0]);
  along(FENCE.slice(0, 5), 2, 0.5, [1, 0.4]);
  /* and under the rope, out to where the grass stops, whatever the sign says */
  for (const [x, z, y] of S.scatter(low ? 40 : 210, [498, 566, 120, 276], 1.05, (x, z, y) => {
    const lip = offLine(EDGE, x, z)[0] + crag(x, z);
    return y > 18 && lip > 2.6 && lip < 9 && wash(x, z, 17, 99) + 0.6 * smooth(z, 150, 250) > 0.12 && level(x, z);
  })) {
    stand(x, z, y, R.chance(0.3));
  }
  along([[507, 268], [499, 282], [495, 296]], 2, 0.7, [1, 0.3]);
  along([[600, 204], [612, 184], [624, 167], [636, 156]], 1, 0.5, [-1, -0.4]);
  /* the bank between the track and the road is a grandstand */
  const sat = S.scatter(low ? 70 : 300, [566, 640, 112, 262], 1.9, (x, z, y) => y > 30 && offLine(ROAD, x, z)[0] > 5 && offLine(TRACK, x, z)[0] > 2.4 && offLine(EDGE, x, z)[0] > 8 && level(x, z));
  for (const [x, z, y] of sat) {
    stand(x, z, y, R.chance(0.2));
  }
  /* and those still coming down the road */
  for (let i = 0; i < 90; i += 1) {
    const k = R.int(4, ROAD.length - 3);
    const t = R.range(0, 1);
    const x = ROAD[k][0] + (ROAD[k + 1][0] - ROAD[k][0]) * t + R.range(-2.6, 2.6);
    const z = ROAD[k][1] + (ROAD[k + 1][1] - ROAD[k][1]) * t + R.range(-2.6, 2.6);
    if (offSteps(x, z)) {
      stand(x, z, coast.floor(x, z), false);
    }
  }
  /* feather flags down the road, for the day it is */
  const FLAGS = ['dhTeal', 'dhOrange', 'dhWhite', 'dhYellow', 'dhRed'];
  [[641, 151], [626, 164], [614, 180], [604, 197], [595, 215], [587, 232], [576, 249], [562, 266]].forEach(([x, z], i) => {
    const y = coast.floor(x, z);
    B.post('dhWhite', x, z, y - 0.3, y + 3.6, 0.035);
    /* a sail on a bent pole: straight down the front and round at the top */
    const T = S.turned(x, y, z, R.range(0.2, 0.9));
    const sail = [[0.03, 1.0], [0.72, 1.25], [0.86, 2.6], [0.8, 3.7], [0.52, 4.3], [0.22, 4.42], [0.05, 4.1], [0.03, 3.2]];
    for (let k = 1; k + 1 < sail.length; k += 1) {
      const p = [sail[0], sail[k], sail[k + 1]].map(([u, v]) => [u, v, 0]);
      T.face(k === 1 ? 'dhWhite' : FLAGS[i % 5], ...p);
      T.face(k === 1 ? 'dhWhite' : FLAGS[i % 5], p[0], p[2], p[1]);
    }
  });
  S.car(541, 281.5, 0.9, 'dhWhite', true);
  S.car(545.5, 284.5, 0.9, 'dhNavy', true);
  S.car(533, 286.5, -0.3, 'dhRed', false);

  /* ---- on the sand: who fetches them out of it ---- */
  {
    const beach = [440, -34];
    const [bx, bz] = beach;
    const T = S.turned(bx + 26, coast.floor(bx + 26, bz + 6), bz + 6, -0.5);
    /* the lifeguards' hut on its legs, its flag up and red */
    for (const u of [-1.5, 1.5]) {
      for (const v of [-1.3, 1.3]) {
        T.box('dhTimber', u - 0.1, -0.6, v - 0.1, u + 0.1, 2.2, v + 0.1);
      }
    }
    T.box('dhTimber', -2.6, 2.1, -2, 2, 2.3, 2, true);
    T.box('dhWhite', -1.5, 2.3, -1.5, 1.5, 4.6, 1.5);
    T.box('dhRed', -1.52, 2.9, -1.52, 1.52, 3.25, 1.52);
    T.box('dhRed', -2.4, 4.6, -1.9, 1.9, 4.78, 1.9, true);
    T.pane('dhWindow', '-u', 1.5, -1, 3.35, 1, 4.3, 0.04);
    for (let i = 0; i < 5; i += 1) {
      T.box('dhTimber', -4.4 + i * 0.36, i * 0.44 - 0.1, -0.5, -4.1 + i * 0.36, i * 0.44 + 0.02, 0.5);
    }
    S.solid(bx + 26, bz + 6, 2.2, 1.9, -0.5, coast.floor(bx + 26, bz + 6) + 2, coast.floor(bx + 26, bz + 6) + 4.8, 'hut');
    const flag = (x, z, m, h = 4.6) => {
      const y = coast.floor(x, z);
      B.post('dhWhite', x, z, y - 0.4, y + h, 0.045);
      B.deco(m, x + 0.04, y + h - 0.95, z - 0.02, x + 1.3, y + h - 0.05, z + 0.02);
    };
    flag(bx + 21, bz + 9, 'dhTentRed', 6);
    flag(bx - 14, bz - 26, 'dhTentRed');
    flag(bx + 2, bz + 34, 'dhTentRed');
    S.car(bx + 14, bz - 6, 2.6, 'dhRed', true);
    S.car(bx + 20, bz - 14, 2.2, 'dhWhite', true);
    S.car(bx + 9, bz + 14, 2.9, 'dhNavy', true);
    /* two skis on their trailers, and boards in a rack */
    for (const [x, z, yaw, m] of [[bx + 3, bz - 1, 2.6, 'dhYellow'], [bx - 1, bz + 11, 2.9, 'dhTeal']]) {
      const y = coast.floor(x, z);
      const Q = S.turned(x, y, z, yaw);
      Q.box('dhMetal', -1.5, 0.36, -0.7, 1.5, 0.46, 0.7, true);
      Q.box('dhMetal', 1.4, 0.36, -0.06, 3, 0.46, 0.06, true);
      Q.box('dhWhite', -1.3, 0.5, -0.5, 1.2, 0.9, 0.5);
      Q.box(m, -1.1, 0.9, -0.36, 0.9, 1.2, 0.36);
      Q.box('dhIron', -1, 1.2, -0.22, 0.1, 1.42, 0.22);
      Q.box(m, 0.4, 1.2, -0.3, 0.75, 1.62, 0.3);
      for (const v of [-0.8, 0.8]) {
        Q.box('dhIron', -0.35, 0, v - 0.1, 0.25, 0.6, v + 0.1);
      }
      S.solid(x, z, 1.5, 0.75, yaw, y, y + 1.5, 'ski');
    }
    for (let i = 0; i < 6; i += 1) {
      const Q = S.turned(bx + 10 + i * 0.7, coast.floor(bx + 10, bz + 22), bz + 22, 0.2);
      Q.box(['dhWhite', 'dhYellow', 'dhRed', 'dhWhite', 'dhTeal', 'dhOrange'][i], -0.05, 0, -0.24, 0.05, 2.7, 0.24);
    }
    for (const [x, z] of S.scatter(low ? 16 : 46, [bx - 40, bx + 40, bz - 60, bz + 90], 2.4, (x, z, y) => y > 0.9 && y < 5 && level(x, z))) {
      stand(x, z, coast.floor(x, z), R.chance(0.2));
    }
  }

  /* ---- the man with a stag's head, who stands by the road with a board ---- */
  {
    const [x, z] = [882, 27];
    const y = coast.floor(x, z);
    const m = 'dhPlaster';
    B.box('dhStone', x - 1.7, y - 1.4, z - 1.7, x + 1.7, y + 0.5, z + 1.7);
    B.box('dhStone', x - 1.3, y + 0.5, z - 1.3, x + 1.3, y + 1.3, z + 1.3);
    const g = y + 1.3;
    /* he looks at the sea, which is the way x falls */
    const p = (f, h, v) => [x - f, g + h, z + v];
    for (const q of [-1, 1]) {
      round(m, [p(0.55, 0.1, q * 0.5), p(-0.05, 0.12, q * 0.46)], [0.17, 0.22]);
      round(m, [p(0.05, 0.1, q * 0.46), p(0.02, 1.0, q * 0.46), p(0.16, 1.5, q * 0.44), p(0.1, 2.3, q * 0.36), p(0, 2.9, q * 0.24)], [0.2, 0.32, 0.27, 0.42, 0.44]);
      round(m, [p(0.05, 5.95, q * 0.2), p(-0.1, 6.5, q * 0.62), p(0.05, 7.1, q * 0.86), p(0.2, 7.75, q * 0.66)], [0.12, 0.1, 0.08, 0.03]);
      round(m, [p(-0.02, 6.3, q * 0.45), p(0.4, 6.8, q * 0.5)], [0.08, 0.03]);
      round(m, [p(0.05, 7.05, q * 0.84), p(-0.2, 7.5, q * 1.15)], [0.07, 0.03]);
      round(m, [p(-0.05, 5.85, q * 0.3), p(-0.15, 5.98, q * 0.72)], [0.13, 0.05]);
    }
    round(m, [p(0, 2.7, 0), p(0.02, 3.3, 0), p(0.1, 4.1, 0), p(0.02, 4.75, 0)], [0.5, 0.48, 0.68, 0.42], { flat: 0.74 });
    round(m, [p(0, 4.6, 0), p(0.12, 5.2, 0), p(0.1, 5.6, 0)], [0.32, 0.3, 0.32]);
    round(m, [p(-0.05, 5.68, 0), p(0.4, 5.62, 0), p(0.95, 5.36, 0)], [0.36, 0.3, 0.17]);
    round(m, [p(0.02, 4.5, -0.6), p(0.05, 3.7, -0.92), p(0.35, 3.1, -0.8)], [0.24, 0.2, 0.15]);
    round(m, [p(0.02, 4.5, 0.6), p(0.1, 4.0, 1.0), p(0.3, 4.4, 1.28)], [0.24, 0.2, 0.15]);
    round('dhWhite', [p(0.32, 0.05, 1.42), p(0.28, 1.4, 1.42), p(0.28, 3.4, 1.42), p(0.3, 5.0, 1.42), p(0.3, 6.1, 1.42)], [0.3, 0.52, 0.58, 0.44, 0.06], { flat: 0.16 });
    B.hidden(x - 0.8, g, z - 1.1, x + 0.6, g + 6.2, z + 1.55, 'wall', 'statue');
  }

  /* ---- the town: white walls and red tile, all the way along the top ---- */
  const WALLS = ['dhWhite', 'dhWhite', 'dhPlaster', 'dhWhite', 'dhPlaster', 'dhWhite', 'dhPlasterOchre'];
  coast.houses.forEach((h, i) => {
    /* the fort is built above, the church and its square below */
    if ((h.x > 480 && h.x < 560 && h.z > 240) || (h.x > 1030 && h.x < 1112 && h.z > -182 && h.z < -108) || Math.hypot(h.x - 1174, h.z + 94) < 6) {
      return;
    }
    const big = Math.max(h.w, h.d) > 14;
    /* the ground here is a point every twenty metres, and a street on a hill
     * is a stair of flat places: each house has its own */
    const cs = Math.cos(h.yaw);
    const sn = Math.sin(h.yaw);
    const ys = [[-h.w, -h.d], [h.w, -h.d], [h.w, h.d], [-h.w, h.d]].map(([u, v]) => coast.floor(h.x + u * cs - v * sn, h.z + u * sn + v * cs));
    const drop = Math.max(...ys) - Math.min(...ys);
    if (drop > 2) {
      coast.level(h.x, h.z, h.w + 1, h.d + 1, h.yaw, Math.min(...ys) + drop * 0.5, Math.max(9, drop * 2.2));
    }
    S.house(h.x, h.z, h.w, h.d, h.yaw, {
      floors: h.levels || (big ? 2 : 1 + ((i * 5) % 3 ? 1 : 0)), wall: WALLS[(i * 5) % 7], roof: 'dhTileTerra', trim: i % 5 === 2 ? 'dhPlasterOchre' : 'dhWhite', top: big && Math.min(h.w, h.d) > 12 ? 'flat' : (i % 3 ? 'gable' : 'hip'), pitch: 0.42, eave: 0.4, near: false, chimney: i % 3 === 0 ? 1 : 0, blank: 0.2,
    });
  });
  /* the big white church over the square, two towers on the front of it */
  {
    const [x, z] = [1072, -138];
    const yaw = -0.48;
    const y = coast.floor(x, z);
    const T = S.turned(x, y, z, yaw);
    T.box('dhWhite', -26, -3, -9, 22, 11, 9);
    const roof = (u0, u1, v, y0, y1) => {
      T.face('dhTileTerra', [u0, y0, v], [u1, y0, v], [u1, y1, 0], [u0, y1, 0]);
      T.face('dhTileTerra', [u1, y0, -v], [u0, y0, -v], [u0, y1, 0], [u1, y1, 0]);
    };
    roof(-26.5, 20, 9.6, 10.8, 15.4);
    T.face('dhWhite', [-26, 11, -9], [-26, 11, 9], [-26, 15.2, 0]);
    T.box('dhWhite', 6, -3, -15, 16, 10, 15);
    T.box('dhStone', 21.9, -1, -9.4, 23, 14, 9.4);
    T.box('dhWhite', 22.1, -1, -8.6, 23.4, 13.4, 8.6);
    T.box('dhStone', 23.3, 0, -1.6, 23.9, 4.6, 1.6);
    T.box('dhCedarDark', 23.5, 0, -1.1, 24.1, 4, 1.1);
    T.box('dhWindow', 23.3, 6.6, -1, 23.6, 9.4, 1);
    for (const s of [-1, 1]) {
      const v = s * 11.4;
      T.box('dhWhite', 18.4, -3, v - 2.9, 24.2, 19, v + 2.9);
      for (const q of [6.6, 13.6, 19]) {
        T.box('dhStone', 18.1, q, v - 3.2, 24.5, q + 0.4, v + 3.2);
      }
      T.box('dhWindow', 24.15, 14.8, v - 0.8, 24.3, 18, v + 0.8);
      T.box('dhWindow', 20.5, 14.8, v + s * 2.85 - 0.08, 22.1, 18, v + s * 2.85 + 0.08);
      /* the cap: a bell of stone with a point on it */
      const ring = [[2.7, 19.4], [2.9, 20.4], [2.2, 22.2], [1.0, 24], [0.5, 25.6], [0.05, 28.4]];
      for (let k = 0; k + 1 < ring.length; k += 1) {
        for (let i = 0; i < 8; i += 1) {
          const [a, b] = [(i / 8) * 6.2832 + 0.39, ((i + 1) / 8) * 6.2832 + 0.39];
          const p = (r, an, yy) => [21.3 + Math.cos(an) * r, yy, v + Math.sin(an) * r];
          T.face('dhStone', p(ring[k][0], b, ring[k][1]), p(ring[k][0], a, ring[k][1]), p(ring[k + 1][0], a, ring[k + 1][1]), p(ring[k + 1][0], b, ring[k + 1][1]));
        }
      }
      S.solid(x + 21.3 * Math.cos(yaw) - v * Math.sin(yaw), z + 21.3 * Math.sin(yaw) + v * Math.cos(yaw), 2.9, 2.9, yaw, y - 3, y + 24, 'church');
    }
    S.solid(x - 2 * Math.cos(yaw), z - 2 * Math.sin(yaw), 24, 9, yaw, y - 3, y + 13, 'church');
  }
  /* and the little chapel on the edge of the drop, with a point to its roof */
  {
    const T = S.turned(1174, coast.floor(1174, -94), -94, 0.3);
    T.box('dhWhite', -2.2, -3, -2.2, 2.2, 3.4, 2.2);
    for (const [a, b] of [[[-2.5, 2.5], [2.5, 2.5]], [[2.5, 2.5], [2.5, -2.5]], [[2.5, -2.5], [-2.5, -2.5]], [[-2.5, -2.5], [-2.5, 2.5]]]) {
      T.face('dhTileBlue', [a[0], 3.3, a[1]], [b[0], 3.3, b[1]], [0, 6.6, 0]);
    }
    S.solid(1174, -94, 2.2, 2.2, 0.3, coast.floor(1174, -94) - 1, coast.floor(1174, -94) + 5, 'chapel');
  }

  /* the town on the sand, on the far side of all this: past the near ground,
   * so it is the far land's own (../coast.js farTown) */
  {
    const F = real.far;
    const H = sheet(F.h, F.nx, F.nz, F.unit);
    const high = (x, z) => H[Math.round((z - F.z0) / F.step) * F.nx + Math.round((x - F.x0) / F.step)];
    /* the line of its beach: [z, x] */
    const line = [[60, 1420], [100, 1470], [190, 1570], [370, 1665], [550, 1760], [730, 1880], [910, 1945], [1090, 1985], [1300, 2010]];
    const front = (z) => {
      for (let i = 0; i + 1 < line.length; i += 1) {
        if (z <= line[i + 1][0]) {
          const t = Math.max(0, (z - line[i][0]) / (line[i + 1][0] - line[i][0]));
          return [line[i][1] + (line[i + 1][1] - line[i][1]) * t, Math.atan2(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1])];
        }
      }
      return [2010, 1.4];
    };
    coast.town = [];
    for (let r = 0; r < (low ? 14 : 24); r += 1) {
      for (let z = 70; z < 1240; z += 19) {
        const [x0, yaw] = front(z);
        const x = x0 + 24 + r * (low ? 30 : 19) + R.range(-3, 3);
        const y = high(x, z);
        if (x < 1424 || y < 1.5 || y > 62 || R.chance(low ? 0.5 : 0.2 + r * 0.016)) {
          continue;
        }
        coast.town.push({ x, z: z + R.range(-2, 2), w: R.range(6.5, 9.5), d: R.range(4.5, 6), yaw: yaw + (R.chance(0.3) ? Math.PI / 2 : 0), h: r < 2 ? R.range(9, 13) : R.range(5, 10) });
      }
    }
  }

  /* ---- what has fallen off the cliff ---- */
  const rock = (x, z, r, h, y = coast.floor(x, z) - r * 0.12, m = 'dhRockSand') => {
    B.rocks.push({ x, y, z, r, h, m, spin: R.range(0, 6.28), chunk: cellAt(x, z) });
    B.hidden(x - r * 0.7, y - 1, z - r * 0.64, x + r * 0.7, y + h * 0.68, z + r * 0.64, 'wall', 'rock');
    B.hidden(x - r * 0.44, y + h * 0.6, z - r * 0.42, x + r * 0.44, y + h * 0.92, z + r * 0.42, 'wall', 'rock');
  };
  const foot = (x, z) => {
    const d = offLine(EDGE, x, z)[0];
    return !within([...EDGE, ...INLAND], x, z) && d > 8 && d < 26 + 22 * wash(x, z, 19, 53) && Math.hypot(x - GULLET.mouth[0], z - GULLET.mouth[1]) > 14;
  };
  for (const [x, z] of S.scatter(low ? 34 : 96, [410, 660, 116, 372], 3.4, (x, z, y) => y > -1.2 && y < 5 && foot(x, z))) {
    const r = 0.8 + 2.6 * R.range(0, 1) ** 2;
    rock(x, z, r, r * R.range(0.7, 1.25));
  }

  /* ---- pines over the sand, and the scrub that is all that grows on top ---- */
  const clear = (x, z, r) => !coast.houses.some((h) => Math.abs(h.x - x) < h.w + r && Math.abs(h.z - z) < h.w + r);
  const PINE = { leaf: ['dhPine', 'dhPineDeep'], spread: 0.4, bare: 0.52, clumps: 6, flat: 0.62 };
  for (const [x, z] of S.scatter(low ? 90 : 320, [130, 1100, -960, -300], 7, (x, z, y) => y > 6 && coast.kind(x, z) === KIND.wood && clear(x, z, 4))) {
    S.tree(x, z, R.range(7, 13), PINE, false);
  }
  for (const [x, z] of S.scatter(low ? 40 : 130, [560, 1300, -900, 60], 22, (x, z, y) => y > 20 && coast.kind(x, z) === KIND.pasture && clear(x, z, 6))) {
    S.tree(x, z, R.range(5, 10), PINE, false);
  }
  /* the scrub: low, dark and round, in drifts where the wind lets it be, so
   * that a hill has a grain to it from the water */
  const SCRUB = { leaf: ['dhGumDeep', 'dhGum'], trunk: 'dhGumDeep', spread: 0.66, bare: 0, clumps: 1 };
  for (const [x, z] of S.scatter(low ? 170 : 900, [430, 1290, -420, 250], 3.1, (x, z, y) => y > 9 && coast.kind(x, z) === KIND.pasture && wash(x, z, 52, 95) + 0.7 * wash(x, z, 14, 96) > 0.3 && clear(x, z, 3) && offLine(ROAD, x, z)[0] > 7 && offLine(FENCE, x, z)[0] > 6 && offLine(TRACK, x, z)[0] > 5 && offSteps(x, z) && coast.down(x, z, 4)[2] < 0.9)) {
    const h = 1.2 + 2 * R.range(0, 1) ** 2;
    S.tree(x, z, h, SCRUB, false, coast.floor(x, z) - h * 0.24);
  }

  /* ---- who is in the water ---- */
  const fleet = [
    { kind: 'mark', x: 142, z: 320, yaw: 0.6 },
    { kind: 'mark', x: 200, z: 300, yaw: 1.5 },
    { kind: 'folk', people: B.people, at: [120, 100] },
    { kind: 'ski', x: 232, z: 214, roam: { r: 26, speed: 6 } },
    { kind: 'ski', x: 286, z: 252, roam: { r: 18, speed: 4 } },
    { kind: 'ski', x: 176, z: 246, roam: { r: 34, speed: 8 } },
    { kind: 'ski', x: 330, z: 300, yaw: 2.4 },
    { kind: 'ski', x: 338, z: 311, yaw: 2.9 },
    { kind: 'ski', x: -196, z: 40, roam: { r: 40, speed: 7 } },
    { kind: 'ski', x: -250, z: 96, roam: { r: 30, speed: 6 } },
    { kind: 'ski', x: 40, z: 290, roam: { r: 44, speed: 9 } },
    { kind: 'cruiser', x: -60, z: 372, yaw: 0.4, paint: 1 },
    { kind: 'launch', x: 24, z: 398, yaw: 0.9, paint: 0 },
    { kind: 'rib', x: 118, z: 336, yaw: 3.4, paint: 1 },
    ...[[470, 250, 30, 38], [440, 210, 22, 26], [505, 330, 40, 52], [540, 180, 34, 48], [400, 300, 26, 18], [560, 120, 28, 44]].map(([x, z, r, fly], i) => ({
      kind: 'gull', x, z, fly, paint: i % 2, roam: { r, speed: 7 },
    })),
  ];
  const watch = [];
  for (let z = -140; z < 200; z += 20) {
    watch.push({ x: 60, z, hx: 0, hz: 0 });
  }
  return {
    B, parts: B.P.list || B.P.parts || [], ground: coast, spawn: B.spawn, watch, people: B.people, fleet, draw: (kit) => S.draw(kit, low),
  };
}

const FORTE = {
  id: ID,
  name: 'Forte Grande',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real,
  place,
  look: LOOK,
  ribs: 0.5,
  rough: { face: 1.2, rib: 11, roll: 0.45 },
  rim: [0x8ea6b4, 0xa4b8c4, 0xbccad2],
  air: { near: 300, far: 8000 },
  cull: 1400,
  sea: {
    sky: { sunColor: 0xfff4dc, low: 0xc4d6da, high: 0x5f94b4, mist: 0.08, near: 380, far: 8000 },
    ink: { deep: 0x0e3340, navy: 0x174a56, blue: 0x24646c, teal: 0x37827f, green: 0x6cb49c, glow: 0xc8e6b8, foam: 0xfcfcf8, foamShade: 0xa4bcc6 },
    bed: { dye: 0.2, surge: 2.2, edge: 3, foam: 0.42, shoal: 0x3f7c7a, shoalLit: 0x6fa596, coral: 0x74845f, floor: 0xb0a888 },
  },
  light: {
    points: [[514, 40, 300], [560, 34, 220], [360, 2, 0], [640, 50, 140]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 13, mist: 0.5,
  },
  cardLens: { eye: [508, 41, 202], at: [446, 31, 268] },
  attract: { at: [430, 60, 250], wide: 150, deep: 120 },
};

export const CARD_LENS = FORTE.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(FORTE, shell, onProgress, options);
