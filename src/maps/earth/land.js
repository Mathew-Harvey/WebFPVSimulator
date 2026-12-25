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

const AROUND = 40075016.686;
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
   * there, in convex pieces. */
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
