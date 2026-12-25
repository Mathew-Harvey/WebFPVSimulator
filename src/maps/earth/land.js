/*
 * land.js: the lie of the land under a live place (./live.js).
 *
 * Mapterhorn serves the height of the whole Earth's ground as picture
 * tiles, to any page and with no key: thirty metres apart everywhere, finer
 * where a country has flown its own. It is the ground and not the roofs.
 * This reads it, and holds a lattice of heights that does three jobs off
 * the one cut of triangles: the ground drawn, the ground a craft stands on
 * (Land.at), and the shape a street or a lawn is laid on it (Land.drape).
 * They cannot disagree, because there is one answer.
 *
 * Heights are from the start, which stands at 0. A place with no hill to
 * speak of has no Land at all and costs what it always did.
 *
 * Plain arithmetic in Land.at: it is on the physics path.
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

export const AROUND = 40075016.686;
const RAD = Math.PI / 180;
const TILES = 'https://tiles.mapterhorn.com';

/* The lattice: fine where there are streets, coarse out to where the air
 * has closed. HALF is a whole number of both. */
export const CELL = 15;
export const HALF = 660;
const COARSE = 60;
const OUT = 1080;
/* Less than this from the lowest to the highest is flat. */
const FLAT = 2.5;

const yOf = (lat) => (1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2;

class Lattice {
  constructor(cell, half) {
    this.cell = cell;
    this.half = half;
    this.n = Math.round((half * 2) / cell) + 1;
    this.h = new Float64Array(this.n * this.n);
  }

  each(fn) {
    for (let j = 0; j < this.n; j += 1) {
      for (let i = 0; i < this.n; i += 1) {
        const k = j * this.n + i;
        this.h[k] = fn(i * this.cell - this.half, j * this.cell - this.half, this.h[k]);
      }
    }
  }

  /* Every node the mean of itself and its neighbours: the seams between
   * the survey's own squares are not in the land. */
  ease() {
    const { n } = this;
    const was = this.h.slice();
    const at = (i, j) => was[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        this.h[j * n + i] = at(i, j) / 4 + (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 8
          + (at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) / 16;
      }
    }
  }

  /* On the triangles: a cell is cut from its low corner to its high one. */
  at(x, y) {
    const { n, h } = this;
    const u = Math.min(n - 1.000001, Math.max(0, (x + this.half) / this.cell));
    const v = Math.min(n - 1.000001, Math.max(0, (y + this.half) / this.cell));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const s = u - i;
    const t = v - j;
    const k = j * n + i;
    return s > t
      ? h[k] + (h[k + 1] - h[k]) * s + (h[k + n + 1] - h[k + 1]) * t
      : h[k] + (h[k + n] - h[k]) * t + (h[k + n + 1] - h[k + n]) * s;
  }

  /* The slope here, smoothed between nodes, as an up vector in the world. */
  up(x, y) {
    const d = this.cell / 2;
    const a = (this.at(x - d, y) - this.at(x + d, y)) / this.cell;
    const b = (this.at(x, y - d) - this.at(x, y + d)) / this.cell;
    const l = Math.hypot(a, b, 1);
    return [a / l, 1 / l, -b / l];
  }
}

/* The side of a line the polygon keeps: f(p) >= 0. */
function keep(poly, f) {
  const out = [];
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) {
      out.push(a);
    }
    if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/* Twice the area, and its sign the way round. */
const spin = (p) => p.reduce((t, a, i) => {
  const b = p[(i + 1) % p.length];
  return t + a[0] * b[1] - b[0] * a[1];
}, 0);
const areaOf = (p) => Math.abs(spin(p)) / 2;

/*
 * A square of the ground, `n` cells to a side of `cell` metres, its low
 * corner at x0, y0: heights off the world's one lattice (World.high), so
 * two squares agree along the edge they share. What is laid on it takes its
 * piece of the ground first and the rest get what is left, so no two sheets
 * lie one on the other.
 */
export class Patch {
  constructor(world, x0, y0, n, cell) {
    Object.assign(this, { x0, y0, n, cell });
    const k = cell / CELL;
    const [i0, j0] = [Math.round(x0 / CELL), Math.round(y0 / CELL)];
    /* one node more all round, for the slope at the edge */
    const w = n + 3;
    this.h = new Float64Array(w * w);
    for (let j = 0; j < w; j += 1) {
      for (let i = 0; i < w; i += 1) {
        this.h[j * w + i] = world.high(i0 + (i - 1) * k, j0 + (j - 1) * k);
      }
    }
    this.left = new Map();
    /* what lies on each triangle, [[material, piece], ...], and the most of
     * it that one thing has taken: its floor */
    this.laid = new Map();
    this.most = new Map();
  }

  at(x, y) {
    const w = this.n + 3;
    const u = Math.min(w - 1.000001, Math.max(0, (x - this.x0) / this.cell + 1));
    const v = Math.min(w - 1.000001, Math.max(0, (y - this.y0) / this.cell + 1));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const s = u - i;
    const t = v - j;
    const k = j * w + i;
    const { h } = this;
    return s > t
      ? h[k] + (h[k + 1] - h[k]) * s + (h[k + w + 1] - h[k + 1]) * t
      : h[k] + (h[k + w] - h[k]) * t + (h[k + w + 1] - h[k + w]) * s;
  }

  /* The slope here, smoothed between nodes, as an up vector in the world. */
  up(x, y) {
    const d = this.cell / 2;
    const a = (this.at(x - d, y) - this.at(x + d, y)) / this.cell;
    const b = (this.at(x, y - d) - this.at(x, y + d)) / this.cell;
    const l = Math.hypot(a, b, 1);
    return [a / l, 1 / l, -b / l];
  }

  /* Three corners, laid. Where the land is near level each triangle has its
   * own true normal, or the pen, which guesses the depth beside a dot from
   * the way it faces, finds an edge at every fold from low down. */
  put(pos, nor, [a, b, c], over) {
    const h = [a, b, c].map((p) => this.at(...p));
    const [ux, uz, uy] = [b[0] - a[0], b[1] - a[1], h[1] - h[0]];
    const [vx, vz, vy] = [c[0] - a[0], c[1] - a[1], h[2] - h[0]];
    /* the plan's y is the world's -z */
    const n = [uz * vy - uy * vz, ux * vz - uz * vx, ux * vy - uy * vx];
    const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1) || 1;
    const own = Math.abs(n[1] / l) > 0.965 ? [n[0] / l, n[1] / l, n[2] / l] : null;
    [a, b, c].forEach((p, k) => {
      pos.push(p[0], h[k] + over, -p[1]);
      nor.push(...(own || this.up(...p)));
    });
  }

  /* The heights at the square's own nodes, a row at a time. */
  nodes() {
    const m = this.n + 1;
    const out = new Float64Array(m * m);
    for (let j = 0; j < m; j += 1) {
      for (let i = 0; i < m; i += 1) {
        out[j * m + i] = this.h[(j + 1) * (this.n + 3) + i + 1];
      }
    }
    return out;
  }

  /*
   * What is left of the ground, as triangles in the world by what it is:
   * kind(up, x, y, height) names it. `sink` is how far under the pieces a
   * floor is laid, so no seam between two shows the sky: a floor of what
   * most of the triangle is, so a seam in the sea shows sea.
   */
  ground(kind, sink) {
    const out = new Map();
    const tri = (id, ...ps) => {
      const m = ps.reduce((t, p) => [t[0] + p[0] / 3, t[1] + p[1] / 3], [0, 0]);
      const mat = kind(this.up(...m)[1], ...m, this.at(...m));
      const put = (list, down, m2 = mat) => {
        if (!out.has(m2)) {
          out.set(m2, { pos: [], nor: [] });
        }
        const { pos, nor } = out.get(m2);
        this.put(pos, nor, list, -down);
      };
      const left = this.left.get(id);
      if (!left) {
        put(ps, 0);
        return;
      }
      const most = this.most.get(id);
      const all = (this.cell * this.cell) / 2;
      if (most.sum.get(most.mat) > all * 0.998) {
        /* all one thing, however many pieces it came in: open water has no
         * seams for the pen to find */
        put(ps, 0, most.mat);
        return;
      }
      for (const [m2, poly] of [...left.map((p) => [mat, p]), ...this.laid.get(id)]) {
        for (let k = 1; k + 1 < poly.length; k += 1) {
          const [a, b, c] = [poly[0], poly[k], poly[k + 1]];
          if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-5) {
            put([a, b, c], 0, m2);
          }
        }
      }
      const bare = left.reduce((t, p) => t + areaOf(p), 0);
      put(ps, sink, most.sum.get(most.mat) > bare ? most.mat : mat);
    };
    for (let j = 0; j < this.n; j += 1) {
      for (let i = 0; i < this.n; i += 1) {
        const [x, y] = [this.x0 + i * this.cell, this.y0 + j * this.cell];
        const [p, q] = [x + this.cell, y + this.cell];
        const id = (j * this.n + i) * 2;
        tri(id, [x, y], [p, y], [p, q]);
        tri(id + 1, [x, y], [p, q], [x, q]);
      }
    }
    return out;
  }

  /* A curtain hung from the four edges, faced out: where the next square
   * is cut coarser the two edges part, and this is what is seen between.
   * Painted as the ground it hangs from, or the sea has a dotted line in it
   * at every square's edge. */
  skirt(deep, kind) {
    const out = new Map();
    const { n, cell, x0, y0 } = this;
    const side = n * cell;
    const edges = [[0, 0, 1, 0, (k) => k * 2], [side, 0, 0, 1, (k) => (k * n + n - 1) * 2], [side, side, -1, 0, (k) => ((n - 1) * n + n - 1 - k) * 2 + 1], [0, side, 0, -1, (k) => (n - 1 - k) * n * 2 + 1]];
    for (const [ox, oy, dx, dy, id] of edges) {
      for (let k = 0; k < n; k += 1) {
        const at = (m) => [x0 + ox + dx * m * cell, y0 + oy + dy * m * cell];
        const [a, b] = [at(k), at(k + 1)];
        const [ha, hb] = [this.at(...a), this.at(...b)];
        const most = this.most.get(id(k));
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const mat = most && most.sum.get(most.mat) > (cell * cell) / 4 ? most.mat : kind(this.up(...m)[1], ...m, this.at(...m));
        if (!out.has(mat)) {
          out.set(mat, { pos: [], nor: [] });
        }
        const { pos, nor } = out.get(mat);
        const A = [a[0], ha, -a[1]];
        const B = [b[0], hb, -b[1]];
        const C = [b[0], hb - deep, -b[1]];
        const D = [a[0], ha - deep, -a[1]];
        for (const v of [A, D, C, A, C, B]) {
          pos.push(...v);
          /* lit as the ground is, so the curtain does not show */
          nor.push(0, 1, 0);
        }
      }
    }
    return out;
  }

  /*
   * Convex pieces of the plan ([[x, y], ...], any winding) laid in the
   * ground: each is cut along the lattice, so every piece lies flat on one
   * triangle of the land and none sinks into it or hangs off it. With
   * `lift` it takes nothing and lies that far over the rest: paint.
   */
  drape(tris, mat = '', lift = 0) {
    const { cell, n, x0, y0 } = this;
    const pos = [];
    const nor = [];
    const put = (poly) => {
      for (let k = 1; k + 1 < poly.length; k += 1) {
        const [a, b, c] = [poly[0], poly[k], poly[k + 1]];
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 1e-5) {
          continue;
        }
        this.put(pos, nor, [a, b, c], lift);
      }
    };
    const lim = (v) => Math.min(n - 1, Math.max(0, Math.floor(v / cell)));
    const side = n * cell;
    for (const tri of tris) {
      const turn = spin(tri);
      const xs = tri.map((p) => p[0] - x0);
      const yy = tri.map((p) => p[1] - y0);
      if (Math.abs(turn) < 1e-6 || Math.min(...xs) >= side || Math.max(...xs) <= 0 || Math.min(...yy) >= side || Math.max(...yy) <= 0) {
        continue;
      }
      const t = turn > 0 ? tri : [...tri].reverse();
      for (let i = lim(Math.min(...xs)); i <= lim(Math.max(...xs)); i += 1) {
        const x = x0 + i * cell;
        const col = keep(keep(t, (p) => p[0] - x), (p) => x + cell - p[0]);
        if (col.length < 3) {
          continue;
        }
        const ys = col.map((p) => p[1] - y0);
        for (let j = lim(Math.min(...ys)); j <= lim(Math.max(...ys)); j += 1) {
          const y = y0 + j * cell;
          const cut = keep(keep(col, (p) => p[1] - y), (p) => y + cell - p[1]);
          if (cut.length < 3) {
            continue;
          }
          const over = (p) => p[0] - x - (p[1] - y);
          for (const [up, half] of [keep(cut, over), keep(cut, (p) => -over(p))].entries()) {
            if (half.length < 3) {
              continue;
            }
            if (lift) {
              put(half);
            } else {
              this.take((j * n + i) * 2 + up, half, [x, y], mat);
            }
          }
        }
      }
    }
    return { pos, nor };
  }

  /* A convex piece out of a triangle of the ground: what of it was still
   * there, in convex pieces, is laid there. */
  take(id, piece, [x, y], mat) {
    const p = x + this.cell;
    const q = y + this.cell;
    const had = this.left.get(id) ?? [id % 2 ? [[x, y], [p, q], [x, q]] : [[x, y], [p, y], [p, q]]];
    const got = [];
    const left = [];
    for (const poly of had) {
      let rest = poly;
      for (let i = 0; i < piece.length && rest.length > 2; i += 1) {
        const a = piece[i];
        const b = piece[(i + 1) % piece.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) {
          continue;
        }
        const f = (c) => {
          const v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          return Math.abs(v) < 1e-7 ? 0 : v;
        };
        const out = keep(rest, (c) => -f(c));
        if (out.length > 2 && areaOf(out) > 1e-3) {
          left.push(out);
        }
        rest = keep(rest, f);
      }
      if (rest.length > 2 && areaOf(rest) > 1e-3) {
        got.push(rest);
      }
    }
    if (got.length) {
      this.left.set(id, left);
      const most = this.most.get(id) || { mat, sum: new Map() };
      most.sum.set(mat, (most.sum.get(mat) || 0) + got.reduce((t, a) => t + areaOf(a), 0));
      if (most.sum.get(mat) > most.sum.get(most.mat)) {
        most.mat = mat;
      }
      this.most.set(id, most);
      this.laid.set(id, [...(this.laid.get(id) || []), ...got.map((p) => [mat, p])]);
    }
  }
}

export class Land {
  /* rise(x, y): metres over the sea at a point of the site. */
  constructor(rise) {
    this.near = new Lattice(CELL, HALF);
    this.near.each(rise);
    this.near.ease();
    this.near.ease();
    this.far = new Lattice(COARSE, OUT);
    this.far.each(rise);
    let [lo, hi] = [Infinity, -Infinity];
    this.near.each((x, y, h) => {
      if (Math.abs(x) < 340 && Math.abs(y) < 340) {
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      return h;
    });
    this.range = hi - lo;
    this.flat = this.range < FLAT;
    /* what is left of a triangle of the ground, by its number */
    this.left = new Map();
  }

  /* The start stands at 0 on a level pad, and the two lattices meet. */
  settle({ x, y }, wet = () => false) {
    /* the survey's sea is not quite level where it meets the shore */
    this.near.each((a, b, h) => (Math.abs(h) < 4 && wet(a, b) ? 0 : h));
    this.sea = this.near.at(x, y);
    const pad = (a, b, h) => (Math.hypot(a - x, b - y) < CELL * 1.7 ? 0 : h - this.sea);
    this.near.each(pad);
    this.far.each((a, b, h) => h - this.sea);
    this.far.each((a, b, h) => (Math.abs(a) <= HALF && Math.abs(b) <= HALF ? this.near.at(a, b) : h));
    const e = HALF - 0.01;
    this.near.each((a, b, h) => (Math.abs(a) > e || Math.abs(b) > e ? this.far.at(a, b) : h));
    return this;
  }

  /* The ground at a point of the plan, y north. */
  at(x, y) {
    return (x > -HALF && x < HALF && y > -HALF && y < HALF ? this.near : this.far).at(x, y);
  }

  /*
   * The ground itself, as triangles in the world, sorted by what it is:
   * a Map of material to { pos, nor }. kind(up, metres over the sea, far)
   * names it. What a lawn or a lake has taken of a triangle is left out:
   * two sheets a centimetre apart are one sheet from three streets off, and
   * they flicker.
   */
  ground(kind) {
    const out = new Map();
    const lay = (L, skip) => {
      const tri = (...ps) => {
        const m = ps.reduce((t, p) => [t[0] + p[0] / 3, t[1] + p[1] / 3], [0, 0]);
        const mat = kind(L.up(...m)[1], L.at(...m) + this.sea, Math.hypot(...m) > 460);
        if (!out.has(mat)) {
          out.set(mat, { pos: [], nor: [] });
        }
        const { pos, nor } = out.get(mat);
        const put = (list, sink) => {
          for (const p of list) {
            pos.push(p[0], L.at(...p) - sink, -p[1]);
            nor.push(...L.up(...p));
          }
        };
        const left = L === this.near ? this.left.get(this.half(ps[0][0], ps[0][1]) + (ps[1][0] === ps[2][0] ? 0 : 1)) : null;
        if (!left) {
          put(ps, 0);
          return;
        }
        for (const poly of left) {
          for (let k = 1; k + 1 < poly.length; k += 1) {
            put([poly[0], poly[k], poly[k + 1]], 0);
          }
        }
        /* a floor under the pieces, so no seam between two shows the sky:
         * close under, or the ink finds an edge in every pinhole */
        put(ps, 0.015 + Math.min(0.2, Math.hypot(...m) / 1800));
      };
      for (let y = -L.half; y < L.half; y += L.cell) {
        for (let x = -L.half; x < L.half; x += L.cell) {
          if (skip(x, y)) {
            continue;
          }
          const [p, q] = [x + L.cell, y + L.cell];
          tri([x, y], [p, y], [p, q]);
          tri([x, y], [p, q], [x, q]);
        }
      }
    };
    lay(this.near, () => false);
    lay(this.far, (x, y) => x >= -HALF && x < HALF && y >= -HALF && y < HALF);
    return out;
  }

  /* The number of the lower triangle of the fine cell at x, y; its upper
   * one is the next. */
  half(x, y) {
    return (Math.round((y + HALF) / CELL) * this.near.n + Math.round((x + HALF) / CELL)) * 2;
  }

  /*
   * Convex pieces of the plan ([[x, y], ...], any winding) laid in the ground: each is
   * cut along the lattice, so every piece lies flat on one triangle of the
   * land and none sinks into it or hangs off it. It takes its piece out of
   * the ground, and gets only what nothing before it took.
   * With `lift` it takes nothing and lies that far over the rest: paint.
   */
  drape(tris, lift = 0) {
    const { near } = this;
    const pos = [];
    const nor = [];
    const put = (poly) => {
      for (let k = 1; k + 1 < poly.length; k += 1) {
        const [a, b, c] = [poly[0], poly[k], poly[k + 1]];
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 1e-5) {
          continue;
        }
        for (const p of [a, b, c]) {
          pos.push(p[0], near.at(...p) + lift, -p[1]);
          nor.push(...near.up(...p));
        }
      }
    };
    for (const tri of tris) {
      const turn = spin(tri);
      if (Math.abs(turn) < 1e-6) {
        continue;
      }
      const t = turn > 0 ? tri : [...tri].reverse();
      const lim = (v) => Math.min(near.n - 2, Math.max(0, Math.floor((v + HALF) / CELL)));
      const xs = t.map((p) => p[0]);
      for (let i = lim(Math.min(...xs)); i <= lim(Math.max(...xs)); i += 1) {
        const x = i * CELL - HALF;
        const col = keep(keep(t, (p) => p[0] - x), (p) => x + CELL - p[0]);
        if (col.length < 3) {
          continue;
        }
        const ys = col.map((p) => p[1]);
        for (let j = lim(Math.min(...ys)); j <= lim(Math.max(...ys)); j += 1) {
          const y = j * CELL - HALF;
          const cell = keep(keep(col, (p) => p[1] - y), (p) => y + CELL - p[1]);
          if (cell.length < 3) {
            continue;
          }
          const over = (p) => p[0] - x - (p[1] - y);
          for (const [side, half] of [keep(cell, over), keep(cell, (p) => -over(p))].entries()) {
            if (half.length < 3) {
              continue;
            }
            for (const poly of lift ? [half] : this.take(this.half(x, y) + side, half, [x, y])) {
              put(poly);
            }
          }
        }
      }
    }
    return { pos, nor };
  }

  /* A convex piece out of a triangle of the ground: what of it was still
   * there, in convex pieces, is laid there. */
  take(id, piece, [x, y]) {
    const p = x + CELL;
    const q = y + CELL;
    const had = this.left.get(id) ?? [id % 2 ? [[x, y], [p, q], [x, q]] : [[x, y], [p, y], [p, q]]];
    const got = [];
    const left = [];
    for (const poly of had) {
      let rest = poly;
      for (let i = 0; i < piece.length && rest.length > 2; i += 1) {
        const a = piece[i];
        const b = piece[(i + 1) % piece.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) {
          continue;
        }
        const f = (c) => {
          const v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
          return Math.abs(v) < 1e-7 ? 0 : v;
        };
        const out = keep(rest, (c) => -f(c));
        if (out.length > 2 && areaOf(out) > 1e-3) {
          left.push(out);
        }
        rest = keep(rest, f);
      }
      if (rest.length > 2 && areaOf(rest) > 1e-3) {
        got.push(rest);
      }
    }
    if (got.length) {
      this.left.set(id, left);
    }
    return got;
  }
}

/*
 * THE FAR LAND: the real ground from where the squares end out to forty
 * kilometres, as a fan of rings that open out as they go, round the point
 * [x, y] of the plan the craft was at. Three numbers a corner and three a
 * normal, true metres from that point; stream.js draws it on the horizon.
 */
const FAN_FROM = 700;
const FAN_TO = 40000;
export function fanIndex(steps, rings) {
  const out = [];
  for (let k = 0; k < rings; k += 1) {
    for (let i = 0; i < steps; i += 1) {
      const [v, w] = [k * steps + i, k * steps + ((i + 1) % steps)];
      out.push(v, v + steps, w + steps, v, w + steps, w);
    }
  }
  return out;
}
export function fan(world, tall, x0, y0, steps, rings) {
  const pos = new Float32Array(steps * (rings + 1) * 3);
  const nor = new Float32Array(pos.length);
  const up = (x, y) => Math.max(0, tall(...world.east(x0 + x, y0 + y)));
  let o = 0;
  for (let k = 0; k <= rings; k += 1) {
    const d = FAN_FROM * (FAN_TO / FAN_FROM) ** (k / rings);
    const e = d * 0.03;
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
      /* the Earth falls away under it */
      pos.set([x, up(x, y) - world.sea - (d * d) / 12742000, -y], o);
      const [p, q] = [(up(x - e, y) - up(x + e, y)) / (2 * e), (up(x, y - e) - up(x, y + e)) / (2 * e)];
      const l = Math.hypot(p, q, 1);
      nor.set([p / l, 1 / l, -q / l], o);
      o += 3;
    }
  }
  return { pos, nor };
}

/*
 * THE MOUNTAINS: the real land out to eighteen kilometres, as a fan of
 * rings round the start that open out as they go. Positions are true
 * metres; index.js draws them on the horizon.
 * `sea` is how high the start is.
 */
const FAR_FROM = 330;
const FAR_TO = 18000;
export function mountains({ near, far }, turn, sea, steps, rings) {
  const [c, s] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
  const up = (x, y) => Math.max(-430, (Math.hypot(x, y) < OUT * 1.4 ? near : far)(x * c - y * s, x * s + y * c));
  const pos = [];
  const nor = [];
  const index = [];
  for (let k = 0; k <= rings; k += 1) {
    const d = FAR_FROM * (FAR_TO / FAR_FROM) ** (k / rings);
    const e = d * 0.035;
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
      /* the Earth falls away under it */
      pos.push(x, up(x, y) - sea - (d * d) / 12742000, -y);
      const [p, q] = [(up(x - e, y) - up(x + e, y)) / (2 * e), (up(x, y - e) - up(x, y + e)) / (2 * e)];
      const l = Math.hypot(p, q, 1);
      nor.push(p / l, 1 / l, -q / l);
      if (k < rings) {
        /* faced up */
        const [v, w] = [k * steps + i, k * steps + ((i + 1) % steps)];
        index.push(v, v + steps, w + steps, v, w + steps, w);
      }
    }
  }
  return { pos, nor, index };
}

/* Where the snow lies all year, in metres over the sea. */
export const snowLine = (lat) => Math.max(300, 5300 - 55 * Math.abs(lat));

/*
 * One file from a map service: null where there is none, and it throws when
 * it will not come. A busy service or a dropped line is asked twice more, a
 * little later each time, and a line that hangs is let go: a request with no
 * end held its square, and every square that shares its tile, for ever.
 */
const PATIENCE = 12000;
export async function fetched(url, waits = [500, 1800]) {
  for (let i = 0; ; i += 1) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
      if (r.status === 404 || r.status === 204) {
        return null;
      }
      if (!r.ok) {
        throw new Error(`the map service answered ${r.status}`);
      }
      return await r.arrayBuffer();
    } catch (e) {
      if (i >= waits.length) {
        throw e;
      }
    }
    await new Promise((on) => setTimeout(on, waits[i]));
  }
}

/* One tile's heights, 512 to a side, or null where there are none. */
export async function heightsOf(z, x, y) {
  const n = 2 ** z;
  const file = await fetched(`${TILES}/${z}/${((x % n) + n) % n}/${y}.webp`);
  if (!file) {
    return null;
  }
  const im = await createImageBitmap(new Blob([file]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(im.width, im.height);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data;
  const h = new Float32Array(im.width * im.height);
  for (let i = 0; i < h.length; i += 1) {
    h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
  }
  return { w: im.width, h };
}

/*
 * The Earth's heights round a point, at one zoom, fetched as they are
 * needed: need(boxes) first, then at(east, north) in metres over the sea.
 * Where the service has none it is nought. What did not come throws, and is
 * asked for again another time: it was once nought as well, and a square
 * made in that moment stood at sea level in the middle of the hills.
 */
export class Relief {
  constructor(lat, lon, z, fetcher = heightsOf) {
    this.z = z;
    this.n = 2 ** z;
    this.X = ((lon + 180) / 360) * this.n;
    this.Y = yOf(lat) * this.n;
    this.m = (AROUND * Math.cos(lat * RAD)) / this.n;
    this.got = new Map();
    this.fetcher = fetcher;
  }

  /* Every tile a box of [east, north, east, north] metres touches. */
  need([e0, n0, e1, n1]) {
    const jobs = [];
    const pad = this.m / 256;
    for (let x = Math.floor(this.X + (e0 - pad) / this.m); x <= Math.floor(this.X + (e1 + pad) / this.m); x += 1) {
      for (let y = Math.max(0, Math.floor(this.Y - (n1 + pad) / this.m)); y <= Math.min(this.n - 1, Math.floor(this.Y - (n0 - pad) / this.m)); y += 1) {
        const key = `${x},${y}`;
        if (!this.got.has(key)) {
          this.got.set(key, this.fetcher(this.z, x, y).then((t) => {
            this.got.set(key, t);
          }, (e) => {
            this.got.delete(key);
            throw e;
          }));
        }
        if (this.got.get(key) instanceof Promise) {
          jobs.push(this.got.get(key));
        }
      }
    }
    return Promise.all(jobs);
  }

  forget(e, n, far) {
    for (const k of this.got.keys()) {
      const [x, y] = k.split(',').map(Number);
      if (Math.hypot((x + 0.5 - this.X) * this.m - e, (this.Y - y - 0.5) * this.m - n) > far + this.m) {
        this.got.delete(k);
      }
    }
  }

  dot(px, py, w) {
    const x = Math.floor(px / w);
    const y = Math.floor(py / w);
    const t = this.got.get(`${x},${y}`);
    return t && t.h ? t.h[(py - y * w) * w + (px - x * w)] : 0;
  }

  at(e, north) {
    const w = 512;
    const u = (this.X + e / this.m) * w - 0.5;
    const v = (this.Y - north / this.m) * w - 0.5;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const [s, t] = [u - i, v - j];
    return (this.dot(i, j, w) * (1 - s) + this.dot(i + 1, j, w) * s) * (1 - t) + (this.dot(i, j + 1, w) * (1 - s) + this.dot(i + 1, j + 1, w) * s) * t;
  }
}

/* One tile's heights, 512 to a side, or null where there are none. */
async function heights(z, x, y) {
  const n = 2 ** z;
  const r = await fetch(`${TILES}/${z}/${((x % n) + n) % n}/${y}.webp`);
  if (!r.ok) {
    return null;
  }
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data;
  const h = new Float32Array(im.width * im.height);
  for (let i = 0; i < h.length; i += 1) {
    h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
  }
  return { w: im.width, h };
}

/* tall(east, north) in metres from the point, over the sea, for `reach`. */
async function survey(lat, lon, z, reach) {
  const n = 2 ** z;
  const X = ((lon + 180) / 360) * n;
  const Y = yOf(lat) * n;
  const m = (AROUND * Math.cos(lat * RAD)) / n;
  const r = reach / m;
  const got = new Map();
  const jobs = [];
  for (let x = Math.floor(X - r); x <= Math.floor(X + r); x += 1) {
    for (let y = Math.max(0, Math.floor(Y - r)); y <= Math.min(n - 1, Math.floor(Y + r)); y += 1) {
      jobs.push(heights(z, x, y).then((t) => got.set(`${x},${y}`, t)));
    }
  }
  await Promise.all(jobs);
  const dot = (px, py, w) => {
    const x = Math.floor(px / w);
    const y = Math.floor(py / w);
    const t = got.get(`${x},${y}`);
    return t ? t.h[(py - y * w) * w + (px - x * w)] : 0;
  };
  const w = [...got.values()].find(Boolean)?.w;
  if (!w) {
    return null;
  }
  return (e, north) => {
    const u = (X + e / m) * w - 0.5;
    const v = (Y - north / m) * w - 0.5;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const [s, t] = [u - i, v - j];
    return (dot(i, j, w) * (1 - s) + dot(i + 1, j, w) * s) * (1 - t) + (dot(i, j + 1, w) * (1 - s) + dot(i + 1, j + 1, w) * s) * t;
  };
}

/* The land round a point: { near, far }, each tall(east, north), or null
 * when it cannot be had. A place is still a place when it comes out flat. */
export async function landAt(lat, lon) {
  try {
    const [near, far] = await Promise.all([survey(lat, lon, 12, OUT * 1.45), survey(lat, lon, 9, 18000)]);
    return near && { near, far };
  } catch {
    return null;
  }
}
