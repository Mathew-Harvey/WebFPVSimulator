/*
 * ground.js: the ground of the circuit, which is the ground the quad's
 * plant is given and the ground the cars drive on. Pure and arithmetic
 * only, as ./course.js is and for its reason.
 *
 * TWO GROUNDS, ONE FLOOR.
 *   the circuit  from wall to wall the ground is the road's own section
 *                (roadHeight in ./course.js), kerbs in it, and the run off
 *                lies level with it: what the cars drive on to the
 *                millimetre, and what ./index.js draws
 *   the land     everywhere else, a grid of heights STEP metres apart, and
 *                between its nodes the grid's own triangles, split along the
 *                diagonal ./index.js draws them with. Far from the circuit a
 *                BLOCK of cells is one pair of triangles, and its nodes lie
 *                in them, so what is drawn there cheaply is still what is hit
 *
 * THE LAND is the lap's own heights spread out: between two parts of the lap
 * it goes from one to the other. North of the lap it goes on up into the
 * mountain, south of it down over the harbour wall into the sea, whose top
 * is SEA. A real circuit's is the world's own, off its national survey.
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
import {
  acrossAt, circuit, INKS, nearest, perRing, pointAt, pressed, ring, roadHeight, unpack,
} from './course.js';
import { venueGround, venueTyres } from './venueground.js';

export const SEA = 0;
/* The circuit's own ground reaches this far past its walls. */
export const PAST = 1.6;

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

/* The harbour wall: south of this line the land is the sea's bed. */
export const quayZ = (x) => (x < -300 ? 312 - (-300 - x) * 0.25 : (x > 350 ? 312 - (x - 350) * 0.5 : 312));

const smooth = (t) => (t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t)));

/*
 * WOOD, on a real circuit. A wood a kilometre deep is not drawn a tree at a
 * time: past its first rows its ground IS its crown, lifted as high as the
 * trees at its edge stand (./woods.js), and painted as leaves from above. So
 * what a pilot sees from over it is what they land on, and what is under it
 * is nobody's business. How much of a wood stands at x, z, 0 to 1: none on
 * the pads, none by the road, and clearings where the noise says.
 */
const EDGE = 27;
/* Where the map says forest: its runs of open land and wood in turn, laid
 * out a square to a number, and read as a slope from the one to the other. */
const MAPPED = new WeakMap();
function mapped(wood, x, z) {
  let M = MAPPED.get(wood);
  if (!M) {
    M = new Uint8Array(wood.nx * wood.nz);
    let at = 0;
    wood.runs.split(' ').forEach((run, i) => {
      const to = at + Number(run);
      if (i % 2) {
        M.fill(1, at, to);
      }
      at = to;
    });
    MAPPED.set(wood, M);
  }
  const u = Math.max(0, Math.min(wood.nx - 1.001, (x - wood.x0) / wood.step));
  const v = Math.max(0, Math.min(wood.nz - 1.001, (z - wood.z0) / wood.step));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const p = j * wood.nx + i;
  const a = M[p] + (M[p + 1] - M[p]) * (u - i);
  const b = M[p + wood.nx] + (M[p + wood.nx + 1] - M[p + wood.nx]) * (u - i);
  return a + (b - a) * (v - j);
}
export function woodAt(C, x, z, past) {
  if (!C.woods || past < EDGE) {
    return 0;
  }
  let pad = 0;
  for (const p of C.pads || []) {
    const d = Math.max(p.x0 - x, x - p.x1, p.z0 - z, z - p.z1, 0);
    pad = Math.max(pad, 1 - (d - p.soft * 0.4) / 30);
  }
  if (pad >= 1) {
    return 0;
  }
  let open = 0;
  if (C.data && C.data.wood) {
    open = smooth((mapped(C.data.wood, x, z) - 0.5 + (noise(x, z, 19, 43) - 0.5) * 0.4) / 0.24 + 0.5);
    if (C.woods.wild && past > 70) {
      /* the map counts what is a wood by name; behind that the country round
       * some circuits is trees all the same, with fields let into it */
      const v = noise(x, z, 210, 41) * 0.62 + noise(x, z, 70, 43) * 0.38;
      open = Math.max(open, smooth((v - (0.76 - 0.56 * C.woods.wild)) / 0.05 + 0.5) * smooth((past - 70) / 16));
    }
  } else {
    const v = noise(x, z, 340, 41) * 0.62 + noise(x, z, 120, 43) * 0.38;
    open = smooth((v - (0.76 - 0.56 * C.woods.share)) / 0.05 + 0.5);
  }
  return open * smooth((past - EDGE - 9 * noise(x, z, 23, 45)) / 7) * (1 - Math.max(0, pad));
}

/* A real circuit's land: its heights off a grid of the world's own, DEM
 * metres apart, with a curve through each four, and a little of our own
 * unevenness in it, `rough` of it. */
function surveyed(dem, rough) {
  const h = unpack(dem.h, 2);
  const at = (i, j) => h[Math.max(0, Math.min(dem.nz - 1, j)) * dem.nx + Math.max(0, Math.min(dem.nx - 1, i))];
  const four = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return (x, z) => {
    const u = (x - dem.x0) / dem.step;
    const v = (z - dem.z0) / dem.step;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const row = (q) => four(at(i - 1, q), at(i, q), at(i + 1, q), at(i + 2, q), u - i);
    return four(row(j - 1), row(j), row(j + 1), row(j + 2), v - j) + ((noise(x, z, 41, 3) - 0.5) * 2.4 + (noise(x, z, 17, 5) - 0.5) * 1.1) * rough;
  };
}

/* The squares of the land with something built on them, or within a tree's
 * height of it. */
function standing(R, grid) {
  const out = new Uint8Array(grid.nx * grid.nz);
  for (const [kind, x, z, hx, hz, along, across] of R.things) {
    if (kind === 'tree') {
      continue;
    }
    const far = Math.sqrt(along * along + across * across) + 14;
    const i1 = Math.min(grid.nx - 1, Math.floor((x + far - grid.x0) / grid.step));
    const j1 = Math.min(grid.nz - 1, Math.floor((z + far - grid.z0) / grid.step));
    for (let j = Math.max(0, Math.ceil((z - far - grid.z0) / grid.step)); j <= j1; j += 1) {
      for (let i = Math.max(0, Math.ceil((x - far - grid.x0) / grid.step)); i <= i1; i += 1) {
        const dx = grid.x0 + i * grid.step - x;
        const dz = grid.z0 + j * grid.step - z;
        if (Math.abs(dx * hx + dz * hz) < along + 14 && Math.abs(dz * hx - dx * hz) < across + 14) {
          out[j * grid.nx + i] = 1;
        }
      }
    }
  }
  /* and where there is tarmac no survey counts, or a road nobody drives now */
  const open = (x, z, r) => {
    const i1 = Math.min(grid.nx - 1, Math.floor((x + r - grid.x0) / grid.step));
    const j1 = Math.min(grid.nz - 1, Math.floor((z + r - grid.z0) / grid.step));
    for (let j = Math.max(0, Math.ceil((z - r - grid.z0) / grid.step)); j <= j1; j += 1) {
      for (let i = Math.max(0, Math.ceil((x - r - grid.x0) / grid.step)); i <= i1; i += 1) {
        out[j * grid.nx + i] = 1;
      }
    }
  };
  for (const [s, d, along, across] of circuit().aprons || []) {
    for (let u = -along; u <= along; u += 16) {
      const p = pointAt(s, d, {});
      open(p.x + p.hx * u, p.z + p.hz * u, across + 14);
    }
  }
  const { old } = R.marks || {};
  for (let k = 0; old && k + 1 < old.length; k += 1) {
    for (let q = 0; q < 1; q += 0.125) {
      open(old[k][0] + (old[k + 1][0] - old[k][0]) * q, old[k][1] + (old[k + 1][1] - old[k][1]) * q, 17);
    }
  }
  return out;
}

export const circuitGround = perRing((R) => {
  const C = circuit();
  if (C.venue) {
    return venueGround(R, C);
  }
  const PADS = R.pads || C.pads;
  const { x0: X0, z0: Z0, nx: NX, nz: NZ, step: STEP, block: BLOCK } = C.land;
  const rim = [0, 1].map((side) => R.edge[side].map((e, i) => (R.open[side][i] ? e : e + PAST)));

  const samples = [];
  for (let i = 0; i < R.n; i += 4) {
    samples.push([R.x[i], R.z[i], R.y[i], Math.max(rim[0][i], rim[1][i])]);
  }

  function padded(x, z, was) {
    let h = was;
    for (let i = 0; i < PADS.length; i += 1) {
      const p = PADS[i];
      const dx = Math.max(p.x0 - x, x - p.x1, 0);
      const dz = Math.max(p.z0 - z, z - p.z1, 0);
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < p.soft) {
        const level = p.g ? p.h + p.g * (Math.max(p.x0, Math.min(p.x1, x)) - p.x0) : p.h;
        h += (level - h) * smooth(1 - d / p.soft);
      }
    }
    return h;
  }

  /* 1: the land with nothing pressed into it */
  const hills = C.data ? surveyed(C.data.dem, R.measured ? 0.3 : 1) : null;
  function natural(x, z) {
    if (hills) {
      return padded(x, z, hills(x, z));
    }
    let ws = 0;
    let hs = 0;
    let d2min = Infinity;
    let at = 0;
    for (let q = 0; q < samples.length; q += 1) {
      const p = samples[q];
      const dx = x - p[0];
      const dz = z - p[1];
      const d2 = dx * dx + dz * dz;
      if (d2 < d2min) {
        d2min = d2;
        at = q;
      }
      const w = 1 / ((d2 + 60) * (d2 + 60));
      ws += w;
      hs += w * p[2];
    }
    let h = hs / ws;
    const away = Math.max(0, Math.sqrt(d2min) - samples[at][3]);
    const free = smooth((away - 4) / 45);
    h += free * ((noise(x, z, 58, 3) - 0.45) * 9 + (noise(x, z, 21, 5) - 0.5) * 2.6);
    /* the mountain: steps and buttresses, north and east of the lap */
    const north = -z - 268 + 26 * noise(x, z, 90, 11);
    const east = x - 468 + 24 * noise(x, z, 80, 13) - Math.max(0, z - 60) * 0.9;
    const west = -x - 452 + 30 * noise(x, z, 85, 15) - Math.max(0, z - 0) * 0.8;
    for (const [out, most] of [[north, 150], [east, 78], [west, 84]]) {
      if (out > 0) {
        const cleft = 1 - Math.abs(2 * noise(x, z, 52, 21) - 1);
        const u = Math.min(1.3, out / 190);
        h += free * most * u * (0.55 + 0.5 * cleft) + free * (noise(x, z, 17, 23) - 0.5) * 7 * Math.min(1, u * 4);
      }
    }
    h = padded(x, z, h);
    /* the sea: the land comes to the quay at its own height and stops */
    const q = z - quayZ(x);
    if (q > -24) {
      const t = smooth((q + 24) / 22);
      const top = Math.min(h, 5.5);
      h += (top - h) * t;
      if (q > 0) {
        h = -4;
      }
    }
    return h;
  }

  /* 2: the blocks a long way from the circuit, two triangles each: those with
   * no point of the line within `fine`, which each point says of the few
   * round it */
  const bx = (NX - 1) / BLOCK;
  const bz = (NZ - 1) / BLOCK;
  const coarse = new Uint8Array(bx * bz).fill(1);
  const fine = C.data ? 96 : 78;
  const wide = BLOCK * STEP;
  for (let q = 0; q < samples.length; q += 1) {
    const px = samples[q][0];
    const pz = samples[q][1];
    const a1 = Math.min(bx - 1, Math.ceil((px + fine - X0) / wide));
    const b1 = Math.min(bz - 1, Math.ceil((pz + fine - Z0) / wide));
    for (let b = Math.max(0, Math.floor((pz - fine - Z0) / wide) - 1); b <= b1; b += 1) {
      for (let a = Math.max(0, Math.floor((px - fine - X0) / wide) - 1); a <= a1; a += 1) {
        const dx = X0 + (a + 0.5) * BLOCK * STEP - px;
        const dz = Z0 + (b + 0.5) * BLOCK * STEP - pz;
        if (dx * dx + dz * dz <= fine * fine) {
          coarse[b * bx + a] = 0;
        }
      }
    }
  }
  for (let b = 0; b < bz; b += 1) {
    for (let a = 0; a < bx; a += 1) {
      const cx = X0 + (a + 0.5) * BLOCK * STEP;
      const cz = Z0 + (b + 0.5) * BLOCK * STEP;
      let own = C.sea && Math.abs(cz - quayZ(cx)) < BLOCK * STEP;
      for (const p of PADS) {
        own = own || (cx > p.x0 - 40 && cx < p.x1 + 40 && cz > p.z0 - 40 && cz < p.z1 + 40);
      }
      if (own) {
        coarse[b * bx + a] = 0;
      }
    }
  }
  /* a node of one of them that is not its corner is given its height last,
   * from the corners: its own is not worked out */
  const given = new Uint8Array(NX * NZ);
  for (let b = 0; b < bz; b += 1) {
    for (let a = 0; a < bx; a += 1) {
      for (let j = 0; coarse[b * bx + a] && j <= BLOCK; j += 1) {
        for (let i = 0; i <= BLOCK; i += 1) {
          given[(b * BLOCK + j) * NX + a * BLOCK + i] = i % BLOCK || j % BLOCK ? 1 : 0;
        }
      }
    }
  }

  /* 3: the grid, and the nodes the circuit covers kept under it */
  const H = new Float64Array(NX * NZ);
  const near = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };
  /* how far past the wall each node is, metres; negative inside */
  const past = new Float64Array(NX * NZ).fill(99);
  /* how high the wood's crown is over the ground there */
  const crown = new Float64Array(NX * NZ);
  const reach = C.data ? 24 : 16;
  /* no crown on top of what stands by a surveyed one, and none against it */
  const bare = R.measured ? standing(R, C.land) : null;
  for (let j = 0; j < NZ; j += 1) {
    for (let i = 0; i < NX; i += 1) {
      const x = X0 + i * STEP;
      const z = Z0 + j * STEP;
      let h = given[j * NX + i] ? 0 : natural(x, z);
      if (nearest(x, z, -1, near)) {
        const side = near.d < 0 ? 0 : 1;
        const e = rim[side][near.i];
        const a = near.d < 0 ? -near.d : near.d;
        past[j * NX + i] = a - e;
        const road = roadHeight(R, near.i, near.j, near.t, near.d);
        /* under it, a step down, and then up or down to the land's own */
        h = road - 0.4 + (h - road + 0.4) * smooth((a - e - STEP * (C.data ? 1 : 1.5)) / reach);
      }
      let from = past[j * NX + i];
      if (R.measured && from < 99) {
        /* and 24 metres behind where its first trees stand, or where they
         * would be seen from the road if there were any */
        const t = R.tree[near.d < 0 ? 0 : 1][near.i];
        from = Math.min(from, (near.d < 0 ? -near.d : near.d) - R.half[near.i] - Math.min(100, t) + EDGE - 24);
      }
      const wood = bare && bare[j * NX + i] ? 0 : woodAt(C, x, z, from);
      if (wood > 0) {
        const tall = C.woods.tall[0] + (C.woods.tall[1] - C.woods.tall[0]) * noise(x, z, 90, 47);
        crown[j * NX + i] = wood * tall * (0.6 + 0.24 * noise(x, z, 14, 49));
      }
      H[j * NX + i] = h + crown[j * NX + i];
    }
  }

  /* a wood of a few trees is a crag of leaves standing in a field and not a
   * wood: what has none on most sides of it has none itself, and then what
   * is left that is not twenty squares together has none either */
  if (C.data) {
    const was = Float64Array.from(crown);
    const cut = (k) => {
      H[k] -= crown[k];
      crown[k] = 0;
    };
    for (let j = 1; j < NZ - 1; j += 1) {
      for (let i = 1; i < NX - 1; i += 1) {
        const k = j * NX + i;
        let by = 0;
        for (let v = -NX; was[k] > 0 && v <= NX; v += NX) {
          by += (was[k + v - 1] > 1 ? 1 : 0) + (v !== 0 && was[k + v] > 1 ? 1 : 0) + (was[k + v + 1] > 1 ? 1 : 0);
        }
        if (was[k] > 0 && by < 4) {
          cut(k);
        }
      }
    }
    const seen = new Uint8Array(NX * NZ);
    for (let k = 0; k < NX * NZ; k += 1) {
      if (seen[k] || crown[k] === 0) {
        continue;
      }
      const all = [k];
      seen[k] = 1;
      for (let q = 0; q < all.length; q += 1) {
        const i = all[q] % NX;
        for (const [n, ok] of [[all[q] - 1, i > 0], [all[q] + 1, i < NX - 1], [all[q] - NX, true], [all[q] + NX, true]]) {
          if (ok && n >= 0 && n < NX * NZ && !seen[n] && crown[n] > 0) {
            seen[n] = 1;
            all.push(n);
          }
        }
      }
      if (all.length < 20) {
        all.forEach(cut);
      }
    }
  }

  /* 4: those blocks laid flat from their corners */
  const at = (i, j) => H[j * NX + i];
  for (let b = 0; b < bz; b += 1) {
    for (let a = 0; a < bx; a += 1) {
      if (!coarse[b * bx + a]) {
        continue;
      }
      const i0 = a * BLOCK;
      const j0 = b * BLOCK;
      const p = at(i0, j0);
      const q = at(i0 + BLOCK, j0);
      const r = at(i0, j0 + BLOCK);
      const s = at(i0 + BLOCK, j0 + BLOCK);
      for (let j = 0; j <= BLOCK; j += 1) {
        for (let i = 0; i <= BLOCK; i += 1) {
          const fu = i / BLOCK;
          const fv = j / BLOCK;
          H[(j0 + j) * NX + i0 + i] = fu >= fv ? p + (q - p) * fu + (s - q) * fv : p + (s - r) * fu + (r - p) * fv;
        }
      }
    }
  }

  function land(x, z) {
    const u = (x - X0) / STEP;
    const v = (z - Z0) / STEP;
    let i = Math.floor(u);
    let j = Math.floor(v);
    i = i < 0 ? 0 : (i > NX - 2 ? NX - 2 : i);
    j = j < 0 ? 0 : (j > NZ - 2 ? NZ - 2 : j);
    let fu = u - i;
    let fv = v - j;
    fu = fu < 0 ? 0 : (fu > 1 ? 1 : fu);
    fv = fv < 0 ? 0 : (fv > 1 ? 1 : fv);
    const a = H[j * NX + i];
    const b = H[j * NX + i + 1];
    const c = H[(j + 1) * NX + i];
    const d = H[(j + 1) * NX + i + 1];
    return fu >= fv ? a + (b - a) * fu + (d - b) * fv : a + (d - c) * fu + (c - a) * fv;
  }

  /* Between the walls, or a hand past them: near is filled in then. */
  function inside(x, z, hint, out) {
    if (!nearest(x, z, hint, out)) {
      return false;
    }
    const e = out.d < 0 ? rim[0][out.i] : rim[1][out.i];
    return (out.d < 0 ? -out.d : out.d) <= e;
  }

  const scratch = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };
  function floor(x, z) {
    if (inside(x, z, -1, scratch)) {
      return roadHeight(R, scratch.i, scratch.j, scratch.t, scratch.d);
    }
    const h = land(x, z);
    return C.sea && h < SEA ? SEA : h;
  }

  return {
    R, rim, land, inside, floor, past, coarse, crown, bx, bz, grid: { x0: X0, z0: Z0, step: STEP, nx: NX, nz: NZ, H }, name: R.name,
  };
});

/*
 * WHAT A TYRE STANDS ON, for one car: a function (x, z, out) the car model
 * asks four times a step. It remembers where on the lap the car was, so it
 * looks at nine points of the line and not at all of them; `forget` is for a
 * car that has been picked up and put down somewhere else.
 *   the road     grips best where the cars have laid rubber, and a little
 *                less on the dust either side
 *   the kerbs    are ribbed, painted concrete
 *   the grass    holds half as much and is wet with the sea's air
 *   the gravel   stops a car, which is what it is for
 * and beside a surveyed one, as well:
 *   the run off  tarmac nobody drives on: dusty, and slippery where it is
 *                painted
 *   a sausage    throws a car up, and holds little
 */
const BLADES = INKS.indexOf('g');
const WORN = INKS.indexOf('d');
function besideRoad(R, i, side, out, o) {
  const kerb = R.kerb[side][i];
  const gap = R.kerbGap[side][i];
  if (kerb > 0.3 && out < gap + kerb) {
    if (out < gap) {
      o.grip = 0.98;
      return;
    }
    o.grip = 0.96;
    o.rough = 0.34;
    o.kind = 'kerb';
    return;
  }
  const H = R.hump[side];
  if (H.wide[i] > 0 && out > H.from[i] && out < H.from[i] + H.wide[i]) {
    o.grip = 0.86;
    o.rough = 0.9;
    o.kind = 'kerb';
    return;
  }
  for (let q = 0; q < 2; q += 1) {
    const B = (q ? R.band2 : R.band)[side];
    if (B.ink[i] && out >= B.from[i] && out < B.to[i]) {
      const first = B.ink[i] % 16;
      if (first === BLADES || first === WORN) {
        o.grip = 0.8;
        o.rough = 0.2;
        o.kind = 'grass';
      } else {
        o.grip = 0.93;
      }
      return;
    }
  }
  if (out < R.pave[side][i]) {
    o.grip = 0.97;
    return;
  }
  const trap = R.trap[side][i];
  if (trap > 0 && out > trap) {
    o.grip = 0.62;
    o.rough = 0.7;
    o.drag = 5.2;
    o.kind = 'gravel';
    return;
  }
  o.grip = 0.56;
  o.rough = 0.4;
  o.drag = 1;
  o.kind = 'grass';
}
export function tyreGround() {
  if (circuit().tyres) {
    return circuit().tyres();
  }
  const G = circuitGround();
  const { R } = G;
  if (R.venue) {
    return venueTyres(G);
  }
  const at = { s: 0, d: 0, i: 0, j: 0, t: 0, at: -1 };
  const look = { s: 0, d: 0, i: 0, j: 0, t: 0, at: -1 };
  let hint = -1;
  /* the bend a few metres either side of here, the tightest of it */
  const tight = (i) => {
    let k = 0;
    for (let q = -16; q <= 16; q += 4) {
      const v = R.k[(i + q + R.n) % R.n];
      k = v * v > k * k ? v : k;
    }
    return k;
  };
  const ask = (x, z, o) => {
    if (!nearest(x, z, hint, at)) {
      hint = -1;
      o.y = G.land(x, z);
      o.grip = 0.5;
      o.rough = 1;
      o.drag = 3;
      o.kind = 'grass';
      return;
    }
    if (hint >= 0 && (at.d < 0 ? -at.d : at.d) > R.half[at.i] + 1 && tight(at.at) * (at.d < 0 ? -1 : 1) > 0.03) {
      /* off the road by where it was a moment ago. Over the point a hairpin
       * turns about, both legs of it are as near, and a wheel that went on
       * down the one was still being asked after on the other, further from
       * it by the metre: so it is looked for afresh, and that is believed
       * where it is plainly nearer. */
      const was = at.d < 0 ? -at.d : at.d;
      if (nearest(x, z, -1, look) && (look.d < 0 ? -look.d : look.d) < was - 3) {
        at.s = look.s;
        at.d = look.d;
        at.i = look.i;
        at.j = look.j;
        at.t = look.t;
        at.at = look.at;
      }
    }
    hint = at.at;
    const { i, j, t, d } = at;
    const a = d < 0 ? -d : d;
    const side = d < 0 ? 0 : 1;
    o.y = roadHeight(R, i, j, t, d);
    /* the slope along the road, and the fall across it */
    const g = (R.y[j] - R.y[i]) / R.step;
    const b = R.measured ? -acrossAt(R, i, j, t, d) : (a < 9 ? R.bank[i] + (R.bank[j] - R.bank[i]) * t : 0);
    const hx = R.hx[i];
    const hz = R.hz[i];
    let nx = -g * hx - b * hz;
    let nz = -g * hz + b * hx;
    const l = 1 / Math.sqrt(1 + nx * nx + nz * nz);
    nx *= l;
    nz *= l;
    o.nx = nx;
    o.nz = nz;
    o.ny = l;
    const half = R.half[i];
    if (a <= half) {
      const off = d - R.lineD[i];
      const o1 = (off < 0 ? -off : off) - 2;
      o.grip = o1 > 0 ? 1.01 - 0.035 * (o1 > 3 ? 1 : o1 / 3) : 1.01;
      if (R.dip) {
        o.grip *= pressed(R, i, d);
      }
      return;
    }
    if (R.measured) {
      besideRoad(R, i, side, a - half, o);
      return;
    }
    const kerb = R.kerb[side][i];
    if (kerb > 0.3 && a < half + kerb) {
      o.grip = 0.96;
      o.rough = 0.34;
      o.kind = 'kerb';
      return;
    }
    if (a < half + kerb + 0.9 && kerb > 0.3) {
      /* the strip of green carpet behind a kerb */
      o.grip = 0.82;
      o.rough = 0.2;
      o.kind = 'grass';
      return;
    }
    const trap = R.trap[side][i];
    if (trap > 0 && a > half + trap) {
      o.grip = 0.62;
      o.rough = 0.7;
      o.drag = 5.2;
      o.kind = 'gravel';
      return;
    }
    o.grip = 0.56;
    o.rough = 0.4;
    o.drag = 1;
    o.kind = 'grass';
  };
  ask.at = at;
  ask.forget = () => {
    hint = -1;
  };
  return ask;
}
