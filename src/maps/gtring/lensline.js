/*
 * WHAT A LENS SEES OF THE ROAD. ../downhill/sight.js knows what is solid, and
 * that is what a chase camera and a crowd ask. A film camera is stood by the
 * road for good, and what it must not have in front of it is anything that is
 * DRAWN: a flag has no solid but its pole, and one that hung a hand from the
 * lens at one corner made the whole of that shot one flat red.
 *
 *   lensOf(B, solid)   B a layout's lists (./layout.js), solid(a, b) the
 *                      other one. Returns
 *     open(a, b)       whether anything drawn or solid is between the two
 *     room(a)          whether a lens can stand there: nothing within a step
 *                      of it, and no flag within four metres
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

const CELL = 12;
const FLAG = 4;
const KEY = (i, j) => (i + 2048) * 4096 + j + 2048;
/* A tree by how it is drawn (./woods.js, ./trees.js): the crown from this
 * share of its height, and how wide it is of the same. */
const CROWN = {
  sugi: [0.12, 0.16], matsu: [0.42, 0.28], sakura: [0.3, 0.36], oak: [0.2, 0.46], gum: [0.45, 0.26],
};

/* How far point p is from a box, squared. */
function away(b, p) {
  const x = p[0] < b[0] ? b[0] - p[0] : (p[0] > b[3] ? p[0] - b[3] : 0);
  const y = p[1] < b[1] ? b[1] - p[1] : (p[1] > b[4] ? p[1] - b[4] : 0);
  const z = p[2] < b[2] ? b[2] - p[2] : (p[2] > b[5] ? p[2] - b[5] : 0);
  return x * x + y * y + z * z;
}

/* Whether a to a + d goes through a box. */
function through(b, a, d) {
  let t0 = 0;
  let t1 = 1;
  for (let k = 0; k < 3; k += 1) {
    if (d[k] < 1e-9 && d[k] > -1e-9) {
      if (a[k] < b[k] || a[k] > b[k + 3]) {
        return false;
      }
    } else {
      const u = (b[k] - a[k]) / d[k];
      const v = (b[k + 3] - a[k]) / d[k];
      t0 = Math.max(t0, u < v ? u : v);
      t1 = Math.min(t1, u < v ? v : u);
      if (t0 > t1) {
        return false;
      }
    }
  }
  return true;
}

/* And through a triangle, from either side of it. */
function cuts(p, q, r, a, d) {
  const ex = q[0] - p[0];
  const ey = q[1] - p[1];
  const ez = q[2] - p[2];
  const fx = r[0] - p[0];
  const fy = r[1] - p[1];
  const fz = r[2] - p[2];
  const hx = d[1] * fz - d[2] * fy;
  const hy = d[2] * fx - d[0] * fz;
  const hz = d[0] * fy - d[1] * fx;
  const det = ex * hx + ey * hy + ez * hz;
  if (det < 1e-9 && det > -1e-9) {
    return false;
  }
  const sx = a[0] - p[0];
  const sy = a[1] - p[1];
  const sz = a[2] - p[2];
  const u = (sx * hx + sy * hy + sz * hz) / det;
  if (u < 0 || u > 1) {
    return false;
  }
  const kx = sy * ez - sz * ey;
  const ky = sz * ex - sx * ez;
  const kz = sx * ey - sy * ex;
  const v = (d[0] * kx + d[1] * ky + d[2] * kz) / det;
  if (v < 0 || u + v > 1) {
    return false;
  }
  const t = (fx * kx + fy * ky + fz * kz) / det;
  return t > 0 && t < 1;
}

export function lensOf(B, solid) {
  const cells = new Map();
  /* { b: its box, q: its four corners if it is a flat thing, flag } */
  const put = (o) => {
    const { b } = o;
    for (let i = Math.floor(b[0] / CELL); i <= Math.floor(b[3] / CELL); i += 1) {
      for (let j = Math.floor(b[2] / CELL); j <= Math.floor(b[5] / CELL); j += 1) {
        const k = KEY(i, j);
        const c = cells.get(k);
        if (c) {
          c.push(o);
        } else {
          cells.set(k, [o]);
        }
      }
    }
  };
  const flat = (q) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of q) {
      for (let k = 0; k < 3; k += 1) {
        b[k] = Math.min(b[k], p[k]);
        b[k + 3] = Math.max(b[k + 3], p[k]);
      }
    }
    put({ b, q, flag: false });
  };
  const box = (x0, y0, z0, x1, y1, z1, flag = false) => put({ b: [x0, y0, z0, x1, y1, z1], q: null, flag });
  /* a board w wide and h high at x, y, z that faces hx, hz */
  const board = (x, y, z, w, h, hx, hz) => {
    const u = (w / 2) * hz;
    const v = (-w / 2) * hx;
    flat([[x - u, y - h / 2, z - v], [x + u, y - h / 2, z + v], [x + u, y + h / 2, z + v], [x - u, y + h / 2, z - v]]);
  };

  /* a flag, and all the air it flies in */
  for (const f of B.pennants || []) {
    box(f.x - 0.3, f.y - 1.7, f.z - 0.5, f.x + 2.3, f.y + 0.3, f.z + 1.3, true);
  }
  for (const f of B.fab || []) {
    flat(f.p);
  }
  for (const n of B.names || []) {
    board(n.x, n.y, n.z, n.w, n.h, n.hx, n.hz);
  }
  for (const n of B.prints || []) {
    const hx = n.face ? (n.face[0] === 'x' ? 1 : 0) : n.hx;
    const hz = n.face ? (n.face[0] === 'z' ? 1 : 0) : n.hz;
    board(n.x, n.y, n.z, n.w, n.h, hx, hz);
  }
  for (const s of B.spans || []) {
    const [ax, az] = [s.hx * s.along, s.hz * s.along];
    const [cx, cz] = [-s.hz * s.across, s.hx * s.across];
    const at = (u, v, y) => [s.x + ax * u + cx * v, y, s.z + az * u + cz * v];
    flat([at(-1, 0, s.y0), at(1, 0, s.y0), at(1, 0, s.y1), at(-1, 0, s.y1)]);
    flat([at(0, -1, s.y0), at(0, 1, s.y0), at(0, 1, s.y1), at(0, -1, s.y1)]);
    flat([at(-1, -1, s.y1), at(1, -1, s.y1), at(1, 1, s.y1), at(-1, 1, s.y1)]);
  }
  for (const f of B.fans || []) {
    const z0 = f.z0 ?? f.z;
    const z1 = f.z1 ?? f.z;
    flat([[f.x0, f.y, z0], [f.x1, f.y, z1], [f.x1, f.y + 1.75, z1], [f.x0, f.y + 1.75, z0]]);
  }
  for (const p of B.people || []) {
    box(p.x - 0.3, p.y, p.z - 0.3, p.x + 0.3, p.y + 1.95, p.z + 0.3);
  }
  for (const t of B.trees || []) {
    const [from, wide] = CROWN[t.kind] || [0.3, 0.34];
    const r = t.h * wide;
    box(t.x - 0.25, t.y - 1, t.z - 0.25, t.x + 0.25, t.y + t.h * 0.6, t.z + 0.25);
    /* two steps, the upper one narrower: a crown is not a box */
    box(t.x - r, t.y + t.h * from, t.z - r, t.x + r, t.y + t.h * 0.62, t.z + r);
    box(t.x - r * 0.6, t.y + t.h * 0.62, t.z - r * 0.6, t.x + r * 0.6, t.y + t.h * 0.97, t.z + r * 0.6);
  }

  const d = [0, 0, 0];
  const hit = (o, a) => through(o.b, a, d) && (!o.q || cuts(o.q[0], o.q[1], o.q[2], a, d) || cuts(o.q[0], o.q[2], o.q[3], a, d));
  const any = (i, j, a) => {
    const c = cells.get(KEY(i, j));
    if (c) {
      for (let k = 0; k < c.length; k += 1) {
        if (hit(c[k], a)) {
          return true;
        }
      }
    }
    return false;
  };
  return {
    open(a, b) {
      d[0] = b[0] - a[0];
      d[1] = b[1] - a[1];
      d[2] = b[2] - a[2];
      /* the squares the line goes over, in turn */
      let i = Math.floor(a[0] / CELL);
      let j = Math.floor(a[2] / CELL);
      const i1 = Math.floor(b[0] / CELL);
      const j1 = Math.floor(b[2] / CELL);
      const si = d[0] > 0 ? 1 : -1;
      const sj = d[2] > 0 ? 1 : -1;
      const ti = d[0] ? CELL / Math.abs(d[0]) : Infinity;
      const tj = d[2] ? CELL / Math.abs(d[2]) : Infinity;
      let ni = d[0] ? ((si > 0 ? (i + 1) * CELL - a[0] : a[0] - i * CELL) / Math.abs(d[0])) : Infinity;
      let nj = d[2] ? ((sj > 0 ? (j + 1) * CELL - a[2] : a[2] - j * CELL) / Math.abs(d[2])) : Infinity;
      for (let n = 0; n < 200; n += 1) {
        if (any(i, j, a)) {
          return false;
        }
        if (i === i1 && j === j1) {
          break;
        }
        if (ni < nj) {
          i += si;
          ni += ti;
        } else {
          j += sj;
          nj += tj;
        }
      }
      return !solid || solid(a, b);
    },
    room(a) {
      const i = Math.floor(a[0] / CELL);
      const j = Math.floor(a[2] / CELL);
      for (let p = i - 1; p <= i + 1; p += 1) {
        for (let q = j - 1; q <= j + 1; q += 1) {
          const c = cells.get(KEY(p, q));
          for (let k = 0; c && k < c.length; k += 1) {
            const near = c[k].flag ? FLAG : 1.1;
            if (away(c[k].b, a) < near * near) {
              return false;
            }
          }
        }
      }
      return true;
    },
  };
}
