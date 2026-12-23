/*
 * ground.js: the ground of a real coast, as ./real/ has it packed.
 *
 *   realGround(data, { rough })
 *     { floor(x, z), grids, level(...), kind(x, z), houses, walls, done() }
 *
 * Two grids of heights. The near one, five or six metres a cell, is cut twice
 * as fine as it was surveyed and given the roughness a survey has not: ribs
 * and ledges down a cliff, a little roll on a field. What is drawn is what a
 * quad hits, on every graphics level: the two are one set of numbers.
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

/* What the ground is, by scripts/surf-spots.py's numbers. */
export const KIND = {
  none: 0, wood: 1, plough: 2, pasture: 3, road: 4, sand: 5, rock: 6, paved: 7,
};
export const DEEP = -14;

const smooth = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* The numbers of a packed line: seven bits a byte, the sign in the lowest. */
export function unpack(text) {
  const b = atob(text);
  const out = [];
  let v = 0;
  let k = 1;
  for (let i = 0; i < b.length; i += 1) {
    const c = b.charCodeAt(i);
    v += (c & 127) * k;
    k *= 128;
    if (c < 128) {
      out.push(v % 2 ? -(v + 1) / 2 : v / 2);
      v = 0;
      k = 1;
    }
  }
  return out;
}

/* A sheet of them, each a step from the plane through the three before. */
export function sheet(text, nx, nz, unit) {
  const d = unpack(text);
  const q = new Float64Array(nx * nz);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = j * nx + i;
      const l = i ? q[o - 1] : 0;
      const u = j ? q[o - nx] : 0;
      q[o] = d[o] + (i && j ? l + u - q[o - nx - 1] : l + u);
    }
  }
  return Float32Array.from(q, (v) => v * unit);
}

export const hash = (i, j, s) => {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/* Smooth noise in the plane, minus one to one. */
export function wash(x, z, cell, salt) {
  const u = x / cell;
  const v = z / cell;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const a = u - i;
  const b = v - j;
  const p = a * a * (3 - 2 * a);
  const q = b * b * (3 - 2 * b);
  const n0 = hash(i, j, salt) * (1 - p) + hash(i + 1, j, salt) * p;
  const n1 = hash(i, j + 1, salt) * (1 - p) + hash(i + 1, j + 1, salt) * p;
  return (n0 * (1 - q) + n1 * q) * 2 - 1;
}

/* Heights over a box, and the floor of it: the same two triangles a cell
 * that are drawn. */
class Grid {
  constructor(x0, z0, step, nx, nz, H) {
    Object.assign(this, {
      x0, z0, step, nx, nz, H, x1: x0 + (nx - 1) * step, z1: z0 + (nz - 1) * step,
    });
  }

  has(x, z) {
    return x >= this.x0 && z >= this.z0 && x < this.x1 && z < this.z1;
  }

  at(x, z) {
    const u = (x - this.x0) / this.step;
    const v = (z - this.z0) / this.step;
    const i = Math.min(this.nx - 2, Math.max(0, Math.floor(u)));
    const j = Math.min(this.nz - 2, Math.max(0, Math.floor(v)));
    const a = u - i;
    const b = v - j;
    const o = j * this.nx + i;
    const { H, nx } = this;
    return a > b
      ? H[o] + (H[o + 1] - H[o]) * a + (H[o + nx + 1] - H[o + 1]) * b
      : H[o] + (H[o + nx + 1] - H[o + nx]) * a + (H[o + nx] - H[o]) * b;
  }

  /* how steep it is at a corner, looking `w` corners either way */
  slope(i, j, w = 1) {
    const { nx, nz, H, step } = this;
    const i0 = Math.max(0, i - w);
    const i1 = Math.min(nx - 1, i + w);
    const j0 = Math.max(0, j - w);
    const j1 = Math.min(nz - 1, j + w);
    return [(H[j * nx + i1] - H[j * nx + i0]) / ((i1 - i0) * step), (H[j1 * nx + i] - H[j0 * nx + i]) / ((j1 - j0) * step)];
  }
}

/* Twice as fine, on a curve through what there was; straight along the edge,
 * where it meets the grid outside it. */
function finer(g) {
  const nx = g.nx * 2 - 1;
  const nz = g.nz * 2 - 1;
  const H = new Float32Array(nx * nz);
  const get = (i, j) => g.H[Math.max(0, Math.min(g.nz - 1, j)) * g.nx + Math.max(0, Math.min(g.nx - 1, i))];
  const mid = (a, b, c, d, k) => (b + c) / 2 + k * ((b + c) - (a + d)) / 16;
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = i >> 1;
      const b = j >> 1;
      const k = Math.min(i, j, nx - 1 - i, nz - 1 - j) < 4 ? 0 : 1;
      let h;
      if (!(i & 1) && !(j & 1)) {
        h = get(a, b);
      } else if (!(j & 1)) {
        h = mid(get(a - 1, b), get(a, b), get(a + 1, b), get(a + 2, b), k);
      } else if (!(i & 1)) {
        h = mid(get(a, b - 1), get(a, b), get(a, b + 1), get(a, b + 2), k);
      } else {
        h = (mid(get(a - 1, b - 1), get(a, b), get(a + 1, b + 1), get(a + 2, b + 2), k) + mid(get(a + 2, b - 1), get(a + 1, b), get(a, b + 1), get(a - 1, b + 2), k)) / 2;
      }
      H[j * nx + i] = h;
    }
  }
  return new Grid(g.x0, g.z0, g.step / 2, nx, nz, H);
}

/*
 * `rough` is { face, rib, turn, roll }: how many metres a cliff is broken up
 * by, how far apart its ribs stand, which way along the shore they are
 * counted (radians, the way across them), and how much a field rolls.
 */
export function realGround(data, { rough = {} } = {}) {
  const grid = (d) => new Grid(d.x0, d.z0, d.step, d.nx, d.nz, sheet(d.h, d.nx, d.nz, d.unit));
  const mid = grid(data.mid);
  let fine = finer(grid(data.fine));
  const {
    face = 1.6, rib = 13, turn = 0, roll = 0.5,
  } = rough;
  {
    const was = new Grid(fine.x0, fine.z0, fine.step, fine.nx, fine.nz, fine.H.slice());
    const cs = Math.cos(turn);
    const sn = Math.sin(turn);
    for (let j = 2; j < fine.nz - 2; j += 1) {
      for (let i = 2; i < fine.nx - 2; i += 1) {
        const o = j * fine.nx + i;
        const h = was.H[o];
        if (h < -2) {
          continue;
        }
        const x = fine.x0 + i * fine.step;
        const z = fine.z0 + j * fine.step;
        const [gx, gz] = was.slope(i, j, 2);
        const s = Math.sqrt(gx * gx + gz * gz);
        const edge = smooth(Math.min(i, j, fine.nx - 1 - i, fine.nz - 1 - j), 2, 8);
        const steep = smooth(s, 0.55, 1.4);
        const across = x * cs + z * sn;
        /* ribs of hard rock with gullies between, and a crumble over them */
        const ribs = Math.abs(wash(across, (x * -sn + z * cs) * 0.22, rib, 5)) * 2 - 0.8;
        const lump = wash(x, z, rib * 0.45, 9) * 0.6 + wash(x, z, rib * 0.23, 11) * 0.4;
        const soft = h > 2.5 ? roll * (wash(x, z, 34, 3) + 0.4 * wash(x, z, 13, 7)) * (1 - steep) : 0;
        fine.H[o] = h + edge * (steep * face * (0.75 * ribs + 0.7 * lump) + soft);
      }
    }
  }
  /* what the ground is */
  const C = data.cover;
  const kinds = new Uint8Array(C.nx * C.nz);
  {
    const r = unpack(C.c);
    let at = 0;
    for (let i = 0; i < r.length; i += 2) {
      kinds.fill(r[i], at, at + r[i + 1]);
      at += r[i + 1];
    }
  }
  const kind = (x, z) => {
    const i = Math.floor((x - C.x0) / C.step);
    const j = Math.floor((z - C.z0) / C.step);
    return i < 0 || j < 0 || i >= C.nx || j >= C.nz ? KIND.none : kinds[j * C.nx + i];
  };
  const floor = (x, z) => {
    if (fine.has(x, z)) {
      return fine.at(x, z);
    }
    return mid.has(x, z) ? mid.at(x, z) : DEEP;
  };
  const houses = [];
  {
    const r = unpack(data.houses || '');
    for (let i = 0; i + 5 < r.length; i += 6) {
      houses.push({
        x: r[i] / 10, z: r[i + 1] / 10, w: r[i + 2] / 10, d: r[i + 3] / 10, yaw: r[i + 4] / 1000, levels: r[i + 5],
      });
    }
  }
  const walls = (data.walls || []).map((t) => {
    const r = unpack(t);
    const out = [];
    let x = 0;
    let z = 0;
    for (let i = 0; i + 1 < r.length; i += 2) {
      x += r[i];
      z += r[i + 1];
      out.push([x / 10, z / 10]);
    }
    return out;
  });
  return {
    fine,
    mid,
    grids: [fine, mid],
    floor,
    kind,
    kinds: { ...C, k: kinds },
    houses,
    walls,
    /* LEVELLED: what is built stands on flat ground. A box turned by `yaw`,
     * half `w` by half `d`, brought to `y` with a bank `soft` wide. */
    level(x, z, w, d, yaw, y, soft = 5) {
      const cs = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const r = Math.hypot(w, d) + soft;
      for (const g of [fine, mid]) {
        const i0 = Math.max(g === fine ? 1 : 0, Math.ceil((x - r - g.x0) / g.step));
        const i1 = Math.min(g.nx - 2, Math.floor((x + r - g.x0) / g.step));
        const j0 = Math.max(g === fine ? 1 : 0, Math.ceil((z - r - g.z0) / g.step));
        const j1 = Math.min(g.nz - 2, Math.floor((z + r - g.z0) / g.step));
        for (let j = j0; j <= j1; j += 1) {
          for (let i = i0; i <= i1; i += 1) {
            const dx = g.x0 + i * g.step - x;
            const dz = g.z0 + j * g.step - z;
            const off = Math.max(Math.abs(dx * cs + dz * sn) - w, Math.abs(-dx * sn + dz * cs) - d, 0);
            if (off < soft) {
              const o = j * g.nx + i;
              g.H[o] += (y - g.H[o]) * (1 - smooth(off, 0, soft));
            }
          }
        }
      }
    },
    /* The way down at a place, and how steep: [x, z, slope]. */
    down(x, z, r = 4) {
      const gx = (floor(x + r, z) - floor(x - r, z)) / (2 * r);
      const gz = (floor(x, z + r) - floor(x, z - r)) / (2 * r);
      const s = Math.sqrt(gx * gx + gz * gz);
      return s > 1e-5 ? [-gx / s, -gz / s, s] : [0, 0, 0];
    },
  };
}
