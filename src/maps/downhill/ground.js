/*
 * ground.js: the ground of a downhill course, which is the ground the
 * plant is given. Pure, as ./course.js is, and arithmetic only, because
 * every height here reaches the physics: the built map hands `floor` to
 * groundUnder (../built/place.js) wherever no box top is under the craft,
 * and the shell samples it for the plane and the slope it gives the plant
 * every step (sampleGroundNormal in src/main.js), as it does over Momiji
 * Pass's mountain (../touge/terrain.js).
 *
 * TWO GROUNDS, ONE FLOOR.
 *
 *   the course   within the course's half width of its line, the ground is
 *                the course's own surface (course.surf at the nearest point
 *                of the line): every stair, every kicker's face, every
 *                landing, to the millimetre the riders and the bike ride
 *   the hill     everywhere else, a grid of heights STEP metres apart, and
 *                the ground between its nodes is the grid's own triangles,
 *                split along the same diagonal ./index.js draws them with,
 *                so the ground drawn is the ground hit
 *
 * THE HILL is the course's own fall spread out sideways: at each node, an
 * inverse distance mean of the line's heights near it, so between two legs
 * of a switchback the hill climbs from one to the other. The ridge course
 * then falls away on both sides of its line to the valley; the town's hill
 * does not, its streets are level across. Each gap's street, fire road or
 * canyon is cut across the hill as a trench to the gap's floor, as wide as
 * the course says. Under the course itself the grid sits a little below
 * the course's surface, so the course's slab (drawn by ./index.js with its
 * sides down into the hill) is what is seen and ridden.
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

import { courseOf, legAt } from './course.js';

/* The grid: STEP metres, from -extent to +extent (the style's) on both
 * axes. */
export const STEP = 4;

/* A fixed integer hash of two integers to [0, 1). */
export function hash2(i, j, salt = 0) {
  let h = Math.imul(i + 0x632be5ab, 0x9e3779b1) ^ Math.imul(j + 0x3c6ef372, 0x85ebca77) ^ Math.imul(salt + 7, 0xc2b2ae3d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/* Smooth value noise on a lattice `cell` metres across, in [0, 1). */
export function noise(x, z, cell, salt) {
  const u = x / cell;
  const v = z / cell;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const su = fu * fu * (3 - 2 * fu);
  const sv = fv * fv * (3 - 2 * fv);
  const a = hash2(i, j, salt);
  const b = hash2(i + 1, j, salt);
  const c = hash2(i, j + 1, salt);
  const d = hash2(i + 1, j + 1, salt);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}

/*
 * THE STYLES, what the hill does away from the line.
 *   fall     metres the ground drops a metre sideways from the line, past
 *            `shoulder` metres of level ground beside it
 *   valley   the lowest the hill goes
 *   rough    how much the ground wanders, metres
 *   cross    each gap's trench reaches this far either side of the line
 *   rim      peaks rise round the plot's edge, to this height over the
 *            course's start, and to `wall` over the line where it passes
 *            them: a hill that falls 245 m has a deep gorge for its last
 *            half if its peaks all stand as high as its summit, and no sun
 *   extent   how far the hill is drawn from the middle, metres
 *   plot     the place's own edge, metres from the middle up and down the
 *            map (z): houses and trees stop there, and the peaks start
 *   narrow   how many times nearer that edge is across it (x). A track
 *            that goes down the map in rows is longer than it is wide, and
 *            a ring of peaks round it would stand off its sides
 */
const STYLES = {
  dhsteps: {
    fall: 0, shoulder: 0, valley: -2, rough: 0.4, cross: [70, 120], rim: 0, wall: 0, extent: 300, plot: 205, narrow: 1,
  },
  dhridge: {
    fall: 0.42, shoulder: 3, valley: -8, rough: 2.2, cross: [130, 260], rim: 34, wall: 112, extent: 348, plot: 258, narrow: 1.36,
  },
};

/* The rock either side of a hole in the mountain (./build.js wallOf, drawn by
 * ./nature.js drawLedges): how far back from its face it goes, m, and */
export const LEDGE_DEEP = 4.8;
/* how high a piece is so far back from its face: level, or going up with the
 * mountain behind it, but never down into the hole */
export const ledgeTop = (q, d) => Math.max(Math.min(q.y1, q.y0 + 1.6), q.y1 - (q.climb || 0) * (LEDGE_DEEP - d));

/* How far out a point is, as the place's own edge counts it: at `plot` it is
 * on the edge. */
export function outOf(style, x, z) {
  const u = x * style.narrow;
  return Math.sqrt(u * u + z * z);
}

/* ------------------------------------------------------------------ */
/* The nearest point of the line                                       */
/* ------------------------------------------------------------------ */

/* Buckets of the line's segments, BUCKET metres square, each holding the
 * segments that pass within the widest half width of it. */
const BUCKET = 4;

function bucketKey(i, j) {
  return (i + 1000) * 4096 + (j + 1000);
}

function indexLine(course) {
  const P = course.points;
  const reach = Math.max(...course.legs.map((l) => l.half)) + 1;
  const map = new Map();
  for (let k = 0; k + 1 < P.length; k += 1) {
    const a = P[k];
    const b = P[k + 1];
    const x0 = Math.min(a.x, b.x) - reach;
    const x1 = Math.max(a.x, b.x) + reach;
    const z0 = Math.min(a.z, b.z) - reach;
    const z1 = Math.max(a.z, b.z) + reach;
    for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i += 1) {
      for (let j = Math.floor(z0 / BUCKET); j <= Math.floor(z1 / BUCKET); j += 1) {
        const key = bucketKey(i, j);
        let list = map.get(key);
        if (!list) {
          list = [];
          map.set(key, list);
        }
        list.push(k);
      }
    }
  }
  return map;
}

/* ------------------------------------------------------------------ */
/* The ground                                                          */
/* ------------------------------------------------------------------ */

const GROUNDS = new Map();

/* A ground made somewhere else, ./real/index.js, to be had by its id. */
export function takeGround(id, ground) {
  GROUNDS.set(id, ground);
}

/*
 * The ground of course `id`: {
 *   course, style,
 *   near(x, z, out)   the nearest point of the line within the course's
 *                     half width: out = { s, d (signed, left positive),
 *                     half, leg } and true, or false
 *   floor(x, z)       the ground's height
 *   hill(x, z)        the hill's alone, the grid's triangles
 *   grid              { x0, step, n, H (Float64Array n * n, row by z) }
 * }
 */
export function groundOf(id) {
  if (GROUNDS.has(id)) {
    return GROUNDS.get(id);
  }
  const course = courseOf(id);
  const style = STYLES[id];
  const N = Math.round((2 * style.extent) / STEP) + 1;
  const P = course.points;
  const buckets = indexLine(course);
  const legHalf = course.legs.map((l) => l.half);
  const legOf = new Int32Array(P.length);
  for (let k = 0; k < P.length; k += 1) {
    legOf[k] = P[k].leg;
  }

  function near(x, z, out) {
    const list = buckets.get(bucketKey(Math.floor(x / BUCKET), Math.floor(z / BUCKET)));
    if (!list) {
      return false;
    }
    let best = Infinity;
    let found = false;
    for (let q = 0; q < list.length; q += 1) {
      const k = list[q];
      const a = P[k];
      const b = P[k + 1];
      const ex = b.x - a.x;
      const ez = b.z - a.z;
      const L2 = ex * ex + ez * ez;
      let t = L2 > 0 ? ((x - a.x) * ex + (z - a.z) * ez) / L2 : 0;
      /* past the line's two ends there is no course */
      if ((k === 0 && t < 0) || (k + 2 === P.length && t > 1)) {
        continue;
      }
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      const px = a.x + ex * t;
      const pz = a.z + ez * t;
      const dx = x - px;
      const dz = z - pz;
      const d2 = dx * dx + dz * dz;
      const half = legHalf[legOf[k + 1]];
      if (d2 > half * half || d2 >= best) {
        continue;
      }
      best = d2;
      found = true;
      const L = Math.sqrt(L2) || 1;
      out.s = a.s + (b.s - a.s) * t;
      /* left of the line is +: the line's left is (hz, -hx) */
      out.d = (dx * (ez / L) - dz * (ex / L));
      out.half = half;
      out.leg = legOf[k + 1];
    }
    return found;
  }

  /* The line's heights for the hill: the surface with every hole filled
   * and every flight flown, every few metres. */
  const holes = course.flights.filter((f) => f.kind === 'gap');
  /* the line carried up over the hill, on a roof or a deck of logs: from
   * where it goes up to just past the drop it comes down by */
  const raised = course.legs.filter((l) => l.f && l.f.kind === 'roof').map((l) => {
    const down = course.legs.find((q) => q.index > l.index && q.f && q.f.kind === 'drop');
    return [l.s0, down.s0 + 3];
  });
  const hillLine = (s) => {
    for (const [s0, s1] of raised) {
      /* what holds it stands up off the hill, which goes on down under it */
      if (s > s0 && s < s1) {
        const a = course.surf(s0);
        return a + (course.surf(s1) - a) * ((s - s0) / (s1 - s0));
      }
    }
    for (const f of holes) {
      if (s > f.a - 6 && s < f.b + 2) {
        const t = (s - (f.a - 6)) / (f.b + 2 - (f.a - 6));
        return course.surf(f.a - 6) + (course.surf(f.b + 2) - course.surf(f.a - 6)) * t;
      }
    }
    return course.rideLine(s);
  };
  const samples = [];
  for (let s = 0; s <= course.length; s += 2) {
    const k = Math.min(P.length - 1, Math.round(s));
    samples.push({ x: P[k].x, z: P[k].z, s: P[k].s, h: hillLine(P[k].s), half: legHalf[legOf[k]] });
  }
  const top = course.start.h;
  const lowest = Math.min(...samples.map((q) => q.h));

  /* The trenches: each gap's hole carried across the hill, a rectangle
   * square to the leg's axis. */
  const trenches = holes.map((f, i) => {
    const leg = legAt(course, (f.a + f.b) / 2);
    const lip = course.faces.find((fc) => fc.kind === 'lip' && fc.leg === leg.index);
    const land = course.faces.find((fc) => fc.kind === 'landing' && fc.leg === leg.index);
    const pa = P[Math.round(lip.s)];
    const pb = P[Math.round(land.s)];
    const along = leg.axis[0];
    const reach = leg.f.reach || (f.depth > 8 ? style.cross[1] : style.cross[0]);
    const lo = (a, b) => (a < b ? a : b);
    const hi = (a, b) => (a > b ? a : b);
    return along === 'x'
      ? { x0: lo(pa.x, pb.x), x1: hi(pa.x, pb.x), z0: pa.z - reach, z1: pa.z + reach, floor: lip.bottom, i, along: 'z', water: Boolean(leg.f && leg.f.water), name: f.name }
      : { x0: pa.x - reach, x1: pa.x + reach, z0: lo(pa.z, pb.z), z1: hi(pa.z, pb.z), floor: lip.bottom, i, along: 'x', water: Boolean(leg.f && leg.f.water), name: f.name };
  });

  /* The hill at a node, before the course is pressed into it. */
  function natural(x, z) {
    let wsum = 0;
    let hsum = 0;
    let dmin2 = Infinity;
    for (let q = 0; q < samples.length; q += 1) {
      const p = samples[q];
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < dmin2) {
        dmin2 = d2;
      }
      const w = 1 / ((d2 + 9) * (d2 + 9));
      wsum += w;
      hsum += w * p.h;
    }
    let h = hsum / wsum;
    const beside = h;
    const dmin = Math.sqrt(dmin2);
    if (style.fall > 0) {
      const away = dmin - style.shoulder;
      if (away > 0) {
        h -= away * style.fall;
      }
    }
    h += (noise(x, z, 24, 3) - 0.5) * 2 * style.rough * (dmin > 12 ? 1 : dmin / 12);
    if (h < style.valley) {
      h = style.valley + (noise(x, z, 40, 5) - 0.5) * style.rough;
    }
    if (style.rim > 0) {
      /* THE WALL ROUND THE PLOT is broken country and not a bowl: great
       * buttresses stand out of it with clefts between, it goes up in
       * steps with a ledge on each, and its top is crags. */
      const r = outOf(style, x, z);
      const sharp = (n) => 1 - Math.abs(2 * n - 1);
      const cleft = sharp(noise(x, z, 46, 21)) * 0.7 + sharp(noise(x, z, 19, 23)) * 0.3;
      const out = r - style.plot - 34 * (1 - cleft);
      if (out > 0) {
        const crag = sharp(noise(x, z, 58, 9));
        const peak = Math.min(top + style.rim, beside + style.wall) * (0.5 + 0.42 * crag * crag + 0.14 * noise(x, z, 15, 25));
        const u = out / 44 > 1 ? 1 : out / 44;
        const tier = u * 3;
        const step = Math.floor(tier);
        const f = tier - step;
        const rise = f < 0.55 ? (f / 0.55) * 0.86 : 0.86 + ((f - 0.55) / 0.45) * 0.14;
        const t = (step + rise) / 3;
        h += (peak - h) * (t > 1 ? 1 : t) * (h < peak ? 1 : 0);
      }
    }
    for (let i = 0; i < trenches.length; i += 1) {
      const t = trenches[i];
      /* the cut stops at the foot of the peaks round the plot */
      if (x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1 && h > t.floor && (style.rim === 0 || outOf(style, x, z) < style.plot)) {
        h = t.floor + (noise(x, z, 9, 11 + i) - 0.5) * 0.3;
      }
    }
    void lowest;
    return h;
  }

  /*
   * THE GRID. Nodes under the course sit just under its surface, and so do
   * the nodes of every cell the course touches, or the triangle between a
   * node beside the line and one under it comes up through the slab in a
   * saw's edge.
   */
  const SHY = STEP * 1.25;
  const H = new Float64Array(N * N);
  const x0 = -style.extent;
  const nr = { s: 0, d: 0, half: 0, leg: 0 };
  for (let j = 0; j < N; j += 1) {
    for (let i = 0; i < N; i += 1) {
      const x = x0 + i * STEP;
      const z = x0 + j * STEP;
      let h = natural(x, z);
      if (near(x, z, nr)) {
        let m = Infinity;
        for (let ds = -3; ds <= 3; ds += 1) {
          const v = course.surf(nr.s + ds);
          if (v < m) {
            m = v;
          }
        }
        h = Math.min(h, m - 0.3);
      } else {
        for (let q = 0; q < samples.length; q += 1) {
          const p = samples[q];
          const dx = x - p.x;
          const dz = z - p.z;
          const w = p.half + SHY;
          if (dx * dx + dz * dz < w * w) {
            const v = course.surf(p.s) - 0.12;
            if (v < h) {
              h = v;
            }
          }
        }
      }
      H[j * N + i] = h;
    }
  }

  /* The grid's triangle under (x, z): each cell split along the diagonal
   * from its (i, j) corner to its (i + 1, j + 1) corner. */
  function hill(x, z) {
    const u = (x - x0) / STEP;
    const v = (z - x0) / STEP;
    let i = Math.floor(u);
    let j = Math.floor(v);
    if (i < 0) {
      i = 0;
    } else if (i > N - 2) {
      i = N - 2;
    }
    if (j < 0) {
      j = 0;
    } else if (j > N - 2) {
      j = N - 2;
    }
    let fu = u - i;
    let fv = v - j;
    fu = fu < 0 ? 0 : (fu > 1 ? 1 : fu);
    fv = fv < 0 ? 0 : (fv > 1 ? 1 : fv);
    const a = H[j * N + i];
    const b = H[j * N + i + 1];
    const c = H[(j + 1) * N + i];
    const d = H[(j + 1) * N + i + 1];
    if (fu >= fv) {
      return a + (b - a) * fu + (d - b) * fv;
    }
    return a + (d - c) * fu + (c - a) * fv;
  }

  const scratch = { s: 0, d: 0, half: 0, leg: 0 };
  function floor(x, z) {
    if (near(x, z, scratch)) {
      return course.surf(scratch.s);
    }
    return hill(x, z);
  }

  const g = {
    course,
    style,
    near,
    floor,
    hill,
    trenches,
    grid: {
      x0, step: STEP, n: N, H,
    },
  };
  GROUNDS.set(id, g);
  return g;
}
