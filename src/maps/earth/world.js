/*
 * world.js: the whole Earth as one place, asked for a square at a time.
 *
 * A flight has one frame: its middle is where it began, its scale is that
 * latitude's, and it is turned so the walls round the start lie on the axes.
 * Everything here answers for any square of that frame, and two squares
 * asked for an hour apart agree where they touch: a building belongs to the
 * square its middle is in, a tree to the grid it was dealt from, the height
 * of the ground to one lattice over everything. So the world has no edge
 * and no seams, and a pilot who comes back finds what they left.
 *
 * Pure: tiles and heights are handed in (./builder.js fetches them), so a
 * check can hand in its own.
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

import { LUSH, lab, paintFor } from './above.js';
import { ACRE, cropsOf, fieldsOf, fill } from './fields.js';
import { AROUND, CELL, snowLine } from './land.js';
import { COURT, Z, WIDE, area2, grain, inRing, ribbon, tidy } from './live.js';
import { settle, Taken } from './yards.js';
import { lotsOf, polesOf } from './gardens.js';
import { regionOf, reach, risen, ruined, tiled } from './books.js';
import { climateOf } from './climate.js';
import { seeded } from './styles.js';
import { lieOf } from './plan.js';
import { RANK, useOf } from './uses.js';
import { rocksOf } from './rocks.js';
import { marksOf, offSpan, onSpan } from './landmarks.js';

const RAD = Math.PI / 180;
/* How high a tree is that only a picture shows, in metres. */
const LEAFY = 5.5;
/* A leaf of the world: the smallest square, and how many times it doubles. */
export const LEAF = 120;
export const LEVELS = 4;
/* A tile's own measure, and how much it has over its edge. */
const GRID = 4096;
const MARGIN = 64;
/* Houses nobody has mapped are settled a block at a time. */
export const BLOCK = 480;
/* A block of towers, by its bulk: measured, Lyon's houses are 3, Barcelona
 * and the West Village 6 to 12, Manhattan and Chicago's Loop 30 to 56. */
const TOWERS = 14;
const CHUNK = 64;
/* The start stands on a level pad this wide. */
const PAD = CELL * 1.7;

const boxOf = (p) => {
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of p) {
    a = Math.min(a, x);
    b = Math.min(b, y);
    c = Math.max(c, x);
    d = Math.max(d, y);
  }
  return [a, b, c, d];
};
const meet = (p, q) => p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1];
const grown = (b, by) => [b[0] - by, b[1] - by, b[2] + by, b[3] + by];
const holds = (b, x, y) => x >= b[0] && x < b[2] && y >= b[1] && y < b[3];

/*
 * Which of some buildings a point is in, in the order they came: a function
 * of (x, y). A city's tile has nine thousand of them and as many shops to
 * put in one, and asking each of all of them took half a second a tile.
 */
const PLOT = 40;
function under(list) {
  const plots = new Map();
  for (const b of list) {
    const [x0, y0, x1, y1] = b.box.map((v) => Math.floor(v / PLOT));
    for (let i = x0; i <= x1; i += 1) {
      for (let j = y0; j <= y1; j += 1) {
        const key = i * 65536 + j;
        const had = plots.get(key);
        if (had) {
          had.push(b);
        } else {
          plots.set(key, [b]);
        }
      }
    }
  }
  return (x, y) => (plots.get(Math.floor(x / PLOT) * 65536 + Math.floor(y / PLOT)) || []).filter((b) => holds(b.box, x, y) && inRing(b.p, x, y));
}

/* A ring drawn in by so much, its corners kept. */
function within(p, by) {
  return p.map((c, k) => {
    const [a, b] = [p[(k + p.length - 1) % p.length], p[(k + 1) % p.length]];
    const [l, m] = [Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, Math.hypot(b[0] - c[0], b[1] - c[1]) || 1];
    const [u, v] = [[(a[1] - c[1]) / l, (c[0] - a[0]) / l], [(c[1] - b[1]) / m, (b[0] - c[0]) / m]];
    const t = by / Math.max(0.5, 1 + u[0] * v[0] + u[1] * v[1]);
    return [c[0] + (u[0] + v[0]) * t, c[1] + (u[1] + v[1]) * t];
  });
}

/* The part of a ring inside a box (Sutherland, Hodgman). */
export function clipTo(ring, b) {
  let p = ring;
  for (const [k, s, v] of [[0, 1, b[2]], [0, -1, -b[0]], [1, 1, b[3]], [1, -1, -b[1]]]) {
    const q = [];
    for (let i = 0; i < p.length; i += 1) {
      const a = p[i];
      const c = p[(i + 1) % p.length];
      const da = v - s * a[k];
      const dc = v - s * c[k];
      if (da >= 0) {
        q.push(a);
      }
      if (da >= 0 !== dc >= 0) {
        const t = da / (da - dc);
        q.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]);
      }
    }
    p = q;
  }
  return p;
}

/* The dry land that lies far under the sea: the Caspian's shore, the Dead
 * Sea's, Death Valley, the Salton Sea, Turpan, the Danakil, Qattara, Lake
 * Eyre and Patagonia's. Anywhere else what a survey says is under nought is
 * the bed of the sea, and a pilot flies over the top of that. */
const DEEP = [[36, 48.5, 46, 55], [29.5, 33.5, 35, 36], [35.5, 37, -117.5, -116], [32.5, 34, -116.6, -115], [42, 43.5, 88, 91], [11, 15, 39.8, 42.5], [28, 31, 25, 30], [-29.7, -27, 136, 138.5], [-50, -48.5, -69, -67.5]];
export const isDeep = ([lat, lon]) => DEEP.some(([a, b, c, d]) => lat > a && lat < b && lon > c && lon < d);

/* A tile in this many, a side, to tell the town in it from the country. */
const TOWNS = 16;
const TOWN = 0.1;
/* The trees of a tile are kept in squares of this many metres. */
const CROWNS = 40;
/* Where a tree may stand that the picture has on a road or a roof. */
const NUDGE = [[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4], [3.4, 3.4], [-3.4, 3.4], [3.4, -3.4], [-3.4, -3.4]];
/* The squares two about a square. */
const ROUND = Array.from({ length: 25 }, (_, k) => [(k % 5) - 2, Math.floor(k / 5) - 2]);
const GREEN = { wood: 'wood', grass: 'grass', farmland: 'farm', sand: 'sand', wetland: 'grass', ice: 'ice', rock: 'rock' };
/* A parking bay: how far from the middle of its lane it begins and ends,
 * and how wide it is. */
export const BAY = [2.9, 7.8, 2.6];
/* Metres of lane to a square metre of an old quarter. */
const CLOSE = 0.02;
/* How far a roof speaks for the next, in metres. */
const ALIKE = 60;
const STREAM = { river: 16, canal: 9, stream: 3 };

/* What somebody has written down of how a house looks: its roof's shape and
 * paint, and its walls'. Few houses have it, and it is worth having. */
const ROOFS = { roof_tiles: 'ewTile', slate: 'ewSlate', metal: 'ewIronRoof', copper: 'ewGreenRoof', tar_paper: 'ewSlate', concrete: 'ewGrey', thatch: 'ewBuff', wood: 'ewBrown' };
const FACES = { brick: '#b2402f', wood: '#9a6248', stone: '#d8c8a6', cement_block: '#b9bcc0', concrete: '#b9bcc0', plaster: '' };
function saidOf(tags) {
  const out = {};
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(tags.roof_color || '');
  const top = hex ? paintFor(lab(...hex.slice(1).map((v) => parseInt(v, 16)))) : ROOFS[tags.roof_material];
  const tint = tags.facade_color || FACES[tags.facade_material];
  const shape = { flat: 'flat', gabled: 'gabled', saltbox: 'gabled', gambrel: 'gabled', hipped: 'hipped', half_hipped: 'hipped', pyramidal: 'hipped', mansard: 'hipped' }[tags.roof_shape];
  Object.entries({ top, tint, shape }).forEach(([k, v]) => v && (out[k] = v));
  return Object.keys(out).length ? out : null;
}

export class World {
  constructor(lat, lon) {
    this.at = [lat, lon];
    this.n = 2 ** Z;
    this.X = ((lon + 180) / 360) * this.n;
    this.Y = ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * this.n;
    this.m = (AROUND * Math.cos(lat * RAD)) / this.n;
    this.turn = 0;
    this.c = 1;
    this.s = 0;
    this.seed = `${lat.toFixed(4)},${lon.toFixed(4)}`;
    this.sea = 0;
    this.spawn = null;
    /* boxes of the plan a pilot built something in: nothing made up, and no
     * tree or parked car, stands in one */
    this.kept = [];
    this.raw = new Map();
    this.tiles = new Map();
    this.chunks = new Map();
    this.blocks = new Map();
    /* metres over the sea at (east, north) of the start; the fetcher's */
    this.tall = () => 0;
  }

  /* The frame, turned so most walls near the start lie on its axes. */
  face(turn) {
    this.turn = turn;
    this.c = Math.cos(turn * RAD);
    this.s = Math.sin(turn * RAD);
  }

  east(x, y) {
    return [x * this.c - y * this.s, x * this.s + y * this.c];
  }

  site(e, n) {
    return [e * this.c + n * this.s, n * this.c - e * this.s];
  }

  /* Where on Earth a point of the plan is: [latitude, longitude]. */
  where(x, y) {
    const [e, n] = this.east(x, y);
    const v = (this.Y - n / this.m) / this.n;
    const lon = ((this.X + e / this.m) / this.n) * 360 - 180;
    return [Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) / RAD, ((((lon + 180) % 360) + 360) % 360) - 180];
  }

  /* The other way about: a place on Earth as a point of the plan. */
  plan(lat, lon) {
    let x = ((lon + 180) / 360) * this.n - this.X;
    x -= Math.round(x / this.n) * this.n;
    const y = ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * this.n;
    return this.site(x * this.m, (this.Y - y) * this.m);
  }

  /* The tile a point is in, by number, not yet wrapped round the Earth. */
  tileAt(x, y) {
    const [e, n] = this.east(x, y);
    return [Math.floor(this.X + e / this.m), Math.floor(this.Y - n / this.m)];
  }

  /* The tiles a box of the plan touches: a turned square's own box. */
  tilesOf(b) {
    const P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map((p) => this.tileAt(...p));
    const out = [];
    for (let i = Math.min(...P.map((p) => p[0])); i <= Math.max(...P.map((p) => p[0])); i += 1) {
      for (let j = Math.max(0, Math.min(...P.map((p) => p[1]))); j <= Math.min(this.n - 1, Math.max(...P.map((p) => p[1]))); j += 1) {
        out.push([i, j]);
      }
    }
    return out;
  }

  /* A line of a tile as [east, north] of the start, in metres. */
  flat(i, j, line) {
    return line.map(([x, y]) => [(i + x - this.X) * this.m, (this.Y - j - y) * this.m]);
  }

  /* The way the walls round the start run, from raw tiles [i, j, layers]. */
  grainOf(list) {
    const rings = [];
    for (const [i, j, layers] of list) {
      for (const f of [...(layers.building || []), ...(layers.traced || [])]) {
        for (const l of f.lines) {
          const p = this.flat(i, j, l);
          if (Math.hypot(...p[0]) < 330 && area2(p) < 0) {
            rings.push(p);
          }
        }
      }
    }
    return rings.length ? grain(rings) : 0;
  }

  /* Has a raw tile streets with nothing on them? Every 45 m of a street is
   * looked at, both sides, against the 25 m squares that hold a building,
   * and one bare corner of the tile is enough: it is somebody's street. */
  bare(i, j, layers) {
    const S = 25 / this.m;
    const held = new Set();
    const drawn = (layers.building || []).flatMap((f) => f.lines);
    /* or next to nothing drawn at all, on land: a village can have neither
     * its houses nor its streets on the map */
    if (drawn.length < 40 && ['transportation', 'landcover', 'landuse', 'waterway'].some((k) => layers[k]?.length)) {
      return true;
    }
    for (const l of drawn) {
      const b = boxOf(l);
      for (let x = Math.floor(b[0] / S); x <= b[2] / S; x += 1) {
        for (let y = Math.floor(b[1] / S); y <= b[3] / S; y += 1) {
          held.add(x * 4096 + y);
        }
      }
    }
    const at = (x, y) => {
      for (let a = Math.floor(x / S - 0.5); a <= x / S + 0.5; a += 1) {
        for (let b = Math.floor(y / S - 0.5); b <= y / S + 0.5; b += 1) {
          if (held.has(a * 4096 + b)) {
            return true;
          }
        }
      }
      return false;
    };
    const none = new Uint16Array(25);
    const all = new Uint16Array(25);
    for (const f of layers.transportation || []) {
      for (const l of f.type === 2 && ['minor', 'tertiary'].includes(f.tags.class) ? f.lines : []) {
        let run = 0;
        for (let k = 0; k + 1 < l.length; k += 1) {
          const [a, b] = [l[k], l[k + 1]];
          const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
          for (; run < long; run += 45 / this.m) {
            for (const s of [18 / this.m, -18 / this.m]) {
              const [x, y] = [a[0] + u * run - v * s, a[1] + v * run + u * s];
              if (x > 0 && x < 1 && y > 0 && y < 1) {
                const k5 = Math.floor(x * 5) * 5 + Math.floor(y * 5);
                all[k5] += 1;
                none[k5] += at(x, y) ? 0 : 1;
              }
            }
          }
          run -= long || 0;
        }
      }
    }
    return none.some((v, k) => v > 7 && v > all[k] * 0.3);
  }

  /* The outlines traced from the air, where nobody has drawn a building and
   * no street runs; and how high those that were drawn are, where the map
   * did not say. */
  trace(T, list, marks, roofs) {
    const drawn = new Taken();
    const roads = new Taken();
    T.buildings.forEach((b) => drawn.add(b.p));
    [...T.ways, ...T.rails].forEach((w) => ribbon(w.line, w.w).forEach((q) => roads.add(q)));
    const untold = T.buildings.filter((b) => !b.h && !b.low);
    for (const f of list) {
      const l = f.lines[0];
      if (f.type !== 3 || !l || f.tags.is_underground) {
        continue;
      }
      const raw = this.flat(T.i, T.j, l);
      const area = Math.abs(area2(raw)) / 2;
      const p = tidy((area2(raw) < 0 ? raw.reverse() : raw).map(([e, n]) => this.site(e, n).map((v) => Math.round(v * 100) / 100)));
      if (area < 18 || p.length < 3) {
        continue;
      }
      const box = boxOf(p);
      const [x, y] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      /* a height is to the ridge, and a wall stops short of it */
      const top = f.tags.height > 2 ? Math.max(3, f.tags.height - (area < 450 ? 1.4 : 0)) : f.tags.num_floors > 0 ? Math.min(90, f.tags.num_floors) * 3 + 0.4 : 0;
      const said = saidOf(f.tags);
      const small = p.map((q) => [x + (q[0] - x) * 0.82, y + (q[1] - y) * 0.82]);
      if (drawn.hits(small)) {
        const b = top && untold.find((o) => !o.h && holds(o.box, x, y) && inRing(o.p, x, y));
        if (b) {
          b.h = top;
        }
        const same = said && T.buildings.find((o) => holds(o.box, x, y) && inRing(o.p, x, y));
        if (same) {
          Object.assign(same, said, { tint: same.tint || said.tint });
        }
        continue;
      }
      if (roads.hits(small) || marks.some((m) => Math.hypot(m.c[0] - x, m.c[1] - y) < m.reach) || onSpan(marks, p)) {
        continue;
      }
      drawn.add(p);
      T.buildings.push({ id: `t${f.tags.id}`, p, holes: [], h: top, low: 0, tint: '', area, box, ...(roofs?.(l, `t${f.tags.id}`) || { top: '' }), ...said });
    }
    T.traced = true;
  }

  /*
   * Houses of a street were built together: what is written of one roof says
   * most of what there is to know of the next. `near` is how far the roofs
   * told of close by are on a slope, 1 for all and -1 for none, and `gables`
   * whether those slopes end in gables.
   */
  alike(T) {
    const told = new Map();
    const middle = ({ box }) => [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const at = (x, y) => `${Math.floor(x / ALIKE)},${Math.floor(y / ALIKE)}`;
    for (const b of T.buildings) {
      if (b.shape && !b.low) {
        const [x, y] = middle(b);
        const key = at(x, y);
        told.has(key) || told.set(key, []);
        told.get(key).push([x, y, b.shape]);
      }
    }
    for (const b of told.size ? T.buildings : []) {
      if (b.shape || b.low) {
        continue;
      }
      const [x, y] = middle(b);
      let [all, up, gables] = [0, 0, 0];
      for (let k = 0; k < 9; k += 1) {
        for (const [u, v, shape] of told.get(at(x + ((k % 3) - 1) * ALIKE, y + (Math.floor(k / 3) - 1) * ALIKE)) || []) {
          const w = Math.exp(-((u - x) ** 2 + (v - y) ** 2) / 900);
          all += w;
          up += shape === 'flat' ? -w : w;
          gables += shape === 'gabled' ? w : shape === 'hipped' ? -w : 0;
        }
      }
      if (all > 0.05) {
        Object.assign(b, { near: up / (all + 0.5), gables });
      }
    }
  }

  /* What the map says the buildings are for (./uses.js). A point belongs to
   * the least building round it, and one that is mapped part by part, a
   * cathedral, is left as it is drawn. */
  told(T, list) {
    const at = list.length ? under(T.buildings) : null;
    const gone = new Set();
    for (const f of list) {
      const use = f.type === 1 && f.lines[0] ? useOf(f.tags) : '';
      if (!use) {
        continue;
      }
      const [x, y] = this.site(...this.flat(T.i, T.j, f.lines[0].slice(0, 1))[0]);
      if (!this.mine(T, x, y)) {
        continue;
      }
      const round = at(x, y).filter((b) => !gone.has(b));
      if (use === 'fuel') {
        const b = round.length === 1 && round[0].area < 700 ? round[0] : null;
        if (b) {
          gone.add(b);
        }
        if (b || !round.length) {
          T.pumps.push({ x, y, p: b ? b.p : null, area: b ? b.area : 0, box: b ? b.box : [x - 9, y - 9, x + 9, y + 9], name: `f${Math.round(x)}.${Math.round(y)}` });
        }
        continue;
      }
      const b = round.length === 1 && round[0].work !== 'tank' ? round[0] : null;
      if (b && RANK.indexOf(use) > RANK.indexOf(b.use || '') && (RANK.indexOf(use) > 3 ? b.area > 50 && b.h < 40 : use !== 'store' || b.area > 350)) {
        b.use = use;
        /* a shop on a trading estate is a shop, and not a shed */
        b.work = undefined;
      }
    }
    if (gone.size) {
      T.buildings = T.buildings.filter((b) => !gone.has(b));
    }
  }

  /* The forecourts whose middle is in the box, each with its lie: its own
   * roof's, or along the nearest street where only a point is mapped. */
  forecourts(box) {
    return this.find('pumps', box).filter((f) => holds(box, f.x, f.y)).map((f) => {
      if (!f.lie) {
        if (f.p) {
          f.lie = { ...lieOf(f.p, f.area), name: f.name };
        } else {
          const near8 = [f.x - 40, f.y - 40, f.x + 40, f.y + 40];
          let [d, u] = [Infinity, [1, 0]];
          for (const w of this.find('ways', near8)) {
            for (let k = 0; k + 1 < w.line.length; k += 1) {
              const [a, b] = [w.line[k], w.line[k + 1]];
              const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
              const t = Math.max(0, Math.min(1, ((f.x - a[0]) * (b[0] - a[0]) + (f.y - a[1]) * (b[1] - a[1])) / (l * l)));
              const e = Math.hypot(a[0] + (b[0] - a[0]) * t - f.x, a[1] + (b[1] - a[1]) * t - f.y);
              if (e < d) {
                [d, u] = [e, [(b[0] - a[0]) / l, (b[1] - a[1]) / l]];
              }
            }
          }
          const lie = { c: [f.x, f.y], u, a: 7, b: 3.6, name: f.name };
          const at = (a, b) => [lie.c[0] + u[0] * a - u[1] * b, lie.c[1] + u[1] * a + u[0] * b];
          /* nothing where a wall or a road already is */
          const free = this.buildings(near8).every((h) => ![[0, 0], [-7, -3.6], [7, -3.6], [7, 3.6], [-7, 3.6]].some((q) => holds(grown(h.box, 0.5), ...at(...q))));
          f.lie = free && d > 6 ? lie : { none: true };
        }
      }
      return f.lie;
    }).filter((l) => !l.none && this.off(...l.c, 14));
  }

  /* A tile's layers, read into the frame once. */
  give(i, j, layers) {
    const site = (p) => p.map(([e, n]) => this.site(e, n));
    const cm = (p) => p.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    const T = { i, j, buildings: [], ways: [], paths: [], rails: [], streams: [], water: [], green: [], lived: [], works: [], squares: [], bridges: [], jetties: [], strips: [], aprons: [], shores: [], pumps: [], brim: new Map(), over: [] };
    T.lush = layers.above?.green || null;
    T.land = layers.above?.land || null;
    /* how high the street stands, for who has no height: (lat, lon) to m */
    T.rise = layers.rise || null;
    const marks = marksOf(this);
    (layers.building || []).forEach((f) => {
      if (f.tags.hide_3d || f.type !== 3) {
        return;
      }
      const top = f.tags.render_height || 0;
      const low = f.tags.render_min_height || 0;
      let into = null;
      f.lines.forEach((l) => {
        /* y runs down in a tile, so an outline is the one way round and a
         * courtyard the other */
        const p = this.flat(i, j, l);
        const a = area2(p);
        if (a >= 0) {
          if (into && a > 2 * COURT) {
            into.holes.push(tidy(cm(site(p.reverse()))));
          }
          return;
        }
        into = null;
        if (top - low < 0.8 || top <= 0 || -a / 2 < (low > 1.5 ? 3 : 24)) {
          return;
        }
        const ring = tidy(cm(site(p.reverse())));
        const near = boxOf(ring);
        const [mx, my] = [(near[0] + near[2]) / 2, (near[1] + near[3]) / 2];
        if (marks.some((m) => Math.abs(m.c[0] - mx) < m.reach && Math.hypot(m.c[0] - mx, m.c[1] - my) < m.reach) || onSpan(marks, ring)) {
          /* one the game builds itself (./landmarks.js) */
          return;
        }
        if (ring.length > 2) {
          /* five metres to the digit is the tile's way of saying nobody
           * knows */
          const raw = this.corners(i, j, l);
          const [x0, y0] = boxOf(raw);
          into = { id: `o${x0}.${y0}.${Math.abs(area2(raw))}.${low}`, p: ring, holes: [], h: top === 5 && low <= 1.5 ? 0 : top, low: low > 1.5 ? low : 0, tint: f.tags.colour || '', area: -a / 2, box: boxOf(ring) };
          this.brim(T, into, raw, `${low},${top}`);
          Object.assign(into, layers.above?.roof(l, into.id) || { top: '' });
          T.buildings.push(into);
        }
      });
    });
    /* a tile's own part of a shape: the rest is the next one's to say */
    const jetty = (ring) => {
      const p = tidy(cm(clipTo(ring, [0, 0, 1, 1]).map(([x, y]) => this.site(...this.flat(i, j, [[x, y]])[0]))));
      const a = p.length > 2 ? area2(p) / 2 : 0;
      if (Math.abs(a) > 4) {
        T.jetties.push({ ring: a > 0 ? p : p.reverse(), area: Math.abs(a), box: boxOf(p) });
      }
    };
    for (const f of layers.transportation || []) {
      const cls = f.tags.class;
      if (cls === 'pier' && f.type === 3) {
        f.lines.filter((l) => l.length > 2 && area2(l) > 0).forEach(jetty);
        continue;
      }
      if (cls === 'pier' && f.type === 2) {
        /* in the tile's own measure: a deck three metres wide */
        f.lines.flatMap((l) => ribbon(l, 3 / this.m)).forEach(jetty);
        continue;
      }
      if (f.type !== 2 || f.tags.brunnel === 'tunnel') {
        continue;
      }
      const w = WIDE[cls];
      const [into, o] = w ? [T.ways, { w: f.tags.ramp ? 6 : w, cls, ...(f.tags.service === 'parking_aisle' ? { bays: true, clear: BAY[1] } : {}) }] : cls === 'path' ? [T.paths, { w: f.tags.subclass === 'pedestrian' ? 6 : 2 }] : cls === 'rail' || cls === 'transit' ? [T.rails, { w: 3 }] : [null];
      for (const l of into ? f.lines : []) {
        if (f.tags.brunnel === 'bridge' && this.bridge(T, l, { ...o, rail: into === T.rails, over: f.tags.layer || 1 }, marks)) {
          continue;
        }
        const line = cm(site(this.flat(i, j, l)));
        if (line.length > 1) {
          into.push({ ...o, line, box: grown(boxOf(line), o.bays ? BAY[1] : o.w / 2 + 2) });
        }
      }
    }
    this.joined(T);
    if (layers.traced) {
      this.trace(T, layers.traced, marks, layers.above?.roof);
      this.alike(T);
    }
    T.buildings.filter((b) => !b.h && !b.low).forEach((b) => {
      b.h = reach(b, this.where(b.box[0], b.box[1]));
    });
    /* the trees that are there, by squares: a tile has thousands */
    T.crowns = layers.crowns ? new Map() : null;
    const crown = (u, v, h, room) => {
      const [x, y] = this.site(...this.flat(i, j, [[u, v]])[0]);
      const [a, b] = [Math.floor(x / CROWNS), Math.floor(y / CROWNS)];
      for (let k = 0; room && k < 9; k += 1) {
        if (T.crowns.get(`${a + (k % 3) - 1},${b + Math.floor(k / 3) - 1}`)?.some((c) => Math.hypot(c[0] - x, c[1] - y) < room)) {
          return;
        }
      }
      const key = `${a},${b}`;
      if (!T.crowns.has(key)) {
        T.crowns.set(key, []);
      }
      T.crowns.get(key).push([x, y, h]);
    };
    for (let k = 0; layers.crowns && k < layers.crowns.length; k += 3) {
      crown(layers.crowns[k], layers.crowns[k + 1], layers.crowns[k + 2], 0);
    }
    /* and those in the picture that the heights have nothing of */
    const leaf = (layers.crowns && layers.above?.leaves) || [];
    for (let k = 0; k < leaf.length; k += 2) {
      crown(leaf[k], leaf[k + 1], LEAFY, 8);
    }
    this.told(T, layers.poi || []);
    for (const f of layers.aeroway || []) {
      const w = { runway: 45, taxiway: 16 }[f.tags.class];
      for (const l of w && f.type === 2 ? f.lines : []) {
        const line = cm(site(this.flat(i, j, l)));
        if (line.length > 1) {
          T.strips.push({ w, line, runway: w === 45, clear: 70, box: grown(boxOf(line), w + 60) });
        }
      }
    }
    for (const f of layers.waterway || []) {
      const w = STREAM[f.tags.class];
      for (const l of w && f.type === 2 && f.tags.brunnel !== 'tunnel' ? f.lines : []) {
        const line = cm(site(this.flat(i, j, l)));
        if (line.length > 1) {
          T.streams.push({ w, line, box: grown(boxOf(line), w) });
        }
      }
    }
    const fields = (layer, pick, into) => {
      for (const f of layers[layer] || []) {
        const kind = f.type === 3 && pick(f.tags);
        let last = null;
        for (const l of kind ? f.lines : []) {
          const p = this.flat(i, j, l);
          if (p.length < 3) {
            continue;
          }
          if (area2(p) < 0) {
            const ring = site(p.reverse());
            last = { kind, rings: [ring], box: boxOf(ring), park: f.tags.subclass === 'park' };
            into.push(last);
          } else if (last) {
            last.rings.push(site(p));
          }
        }
      }
    };
    fields('water', (t) => t.brunnel !== 'tunnel' && (t.class === 'river' ? 'river' : 'water'), T.water);
    this.shore(T);
    /* hay is a crop: a meadow's edges are in the picture as a field's are */
    fields('landcover', (t) => (t.subclass === 'meadow' ? 'farm' : GREEN[t.class]), T.green);
    fields('landuse', (t) => (['cemetery', 'pitch', 'playground', 'stadium'].includes(t.class) ? 'grass' : ''), T.green);
    /* a town's square. The map's own `park` layer is not asked: it is what the
     * law protects, and that is every old town of the World Heritage. */
    fields('transportation', (t) => (t.class === 'path' && t.subclass !== 'platform' && !t.brunnel ? 'square' : ''), T.squares);
    fields('landuse', (t) => (['residential', 'suburb', 'neighbourhood'].includes(t.class) ? 'home' : ''), T.lived);
    fields('landuse', (t) => (t.class === 'industrial' ? 'work' : ''), T.works);
    fields('aeroway', (t) => (['runway', 'taxiway', 'apron'].includes(t.class) ? 'apron' : ''), T.aprons);
    for (const b of T.buildings) {
      const [x, y] = [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2];
      const [w, d] = [b.box[2] - b.box[0], b.box[3] - b.box[1]];
      /* a circle: a tank, a silo or a gasholder, if a works is round it */
      const round = b.p.length > 7 && Math.abs(w - d) < 0.12 * w && Math.abs(b.area / (w * d) - 0.77) < 0.05;
      if (T.works.some((f) => holds(f.box, x, y) && inRing(f.rings[0], x, y))) {
        b.work = round ? 'tank' : b.use ? undefined : 'shed';
      }
      /* a survey from space takes a steep mountain for a high building: the
       * huts on top of Fuji came out as a block of twenty five floors */
      if (T.rise && !b.h && !b.low && this.urban(x, y, T)) {
        b.h = risen(b, T.rise(...this.where(x, y)));
      }
    }
    this.stacked(T);
    T.rocks = T.water.length ? rocksOf(T, this.where((T.water[0].box[0] + T.water[0].box[2]) / 2, (T.water[0].box[1] + T.water[0].box[3]) / 2), inRing, area2) : [];
    this.tiles.set(`${i},${j}`, T);
    return T;
  }

  /*
   * What is mapped part by part: a bell tower is a shaft, a belfry and a
   * spire, each its own outline. A part knows what it stands on (`stem`, for
   * its paint), whether anything stands on it (`under`), and the last of a
   * thin one is its spire. And a palace whose outline holds a tower as high
   * as itself was given the tower's height: its own is not known.
   */
  stacked(T) {
    const all = under(T.buildings);
    /* a drum drawn from the ground through the roof it stands on begins there */
    for (const b of T.buildings) {
      if (!b.low && b.h > 12 && b.p.length > 10 && b.area > 60 && b.area < 2000) {
        const [x, y] = [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2];
        const o = all(x, y).find((c) => c.h > 3 && c.h < b.h - 3 && c.area > b.area * 1.5);
        b.low = o && Math.abs(b.area / ((b.box[2] - b.box[0]) * (b.box[3] - b.box[1])) - 0.77) < 0.06 ? o.h : 0;
      }
    }
    const parts = T.buildings.filter((b) => b.low).sort((a, b) => a.low - b.low);
    const thin = T.buildings.filter((b) => b.h > 25 && b.area < 260);
    const mid = (b) => [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2];
    const on = (b, [x, y]) => holds(b.box, x, y) && inRing(b.p, x, y);
    for (const b of parts) {
      const at = mid(b);
      const round = all(...at).filter((o) => o !== b && o.h < b.h);
      const slender = b.area < 260 && b.h > 25;
      if (slender) {
        /* what the tile left out between two parts, or under them all: it
         * rests on the last one, or on the ground. A bridge between two
         * roofs is long and no tower, and hangs where it is. */
        const [w, d] = [b.box[2] - b.box[0], b.box[3] - b.box[1]];
        const top = Math.max(0, ...round.filter((o) => o.area < 400).map((o) => o.h));
        if (top > 8 ? top < b.low : !round.length && b.h > 2.5 * Math.sqrt(b.area) && Math.min(w, d) > 0.6 * Math.max(w, d)) {
          b.low = top > 8 ? top : 0;
        }
      }
      b.stem = round.filter((o) => !o.low && o.area > b.area * 0.5).sort((c, d) => c.area - d.area)[0];
      for (const o of round) {
        o.under = o.under || (o.h > b.low - 1.5 && b.area > o.area * 0.3);
      }
    }
    for (const b of parts) {
      b.spire = Boolean(b.low) && !b.under && b.h > 25 && b.area < 260 && b.stem?.area < 400;
      if (b.spire) {
        /* the ring of a crown, filled in */
        b.holes = [];
      }
      /* the last part of all, a circle and no higher than a dome would be */
      const [w, d] = [b.box[2] - b.box[0], b.box[3] - b.box[1]];
      const tall = (b.h - b.low) / (w / 2);
      b.domed = Boolean(b.low) && !b.under && !b.spire && b.p.length > 10 && b.area > 60 && tall > 0.35 && tall < 2.2 && Math.abs(w - d) < 0.15 * w && Math.abs(b.area / (w * d) - 0.77) < 0.06;
    }
    /* a great church is all that is joined to a high spire: one stone */
    for (const s of thin.sort((a, b) => b.h - a.h)) {
      if (s.h < 55 || s.minster) {
        continue;
      }
      const near = T.buildings.filter((b) => !b.minster && Math.hypot(mid(b)[0] - mid(s)[0], mid(b)[1] - mid(s)[1]) < 110);
      const joined = [s];
      for (const a of joined) {
        a.minster = s.id;
        for (const b of near) {
          if (!b.minster && (b.low || b.h > 14) && meet(grown(a.box, 0.3), b.box) && (a.p.some((p) => on(b, p)) || b.p.some((p) => on(a, p)))) {
            b.minster = s.id;
            joined.push(b);
          }
        }
      }
    }
    for (const b of T.buildings) {
      if (b.h > 30 && b.area > 600 && !b.low && thin.some((o) => o.h > b.h * 0.75 && o.area < b.area / 5 && on(b, mid(o)))) {
        b.h = 0;
      }
    }
    this.apart(T, all);
  }

  /*
   * A tower and the hall it stands in are two outlines with one wall, or
   * three, and what is drawn twice in one place flickers. The lesser of them
   * stands a hand's breadth inside the other, which hides it. One that is
   * all inside another, and no higher, is not there at all.
   */
  apart(T, all) {
    const order = new Map(T.buildings.map((b, k) => [b, k]));
    const steps = new Map();
    const lost = new Set();
    const shares = (b, c) => c !== b && (c.area > b.area || (c.area === b.area && order.get(c) < order.get(b))) && Math.min(b.h || 99, c.h || 99) - Math.max(b.low, c.low) > 1;
    for (const b of [...T.buildings].sort((c, d) => d.area - c.area || order.get(c) - order.get(d))) {
      if (Math.min(b.box[2] - b.box[0], b.box[3] - b.box[1]) < 3) {
        continue;
      }
      let step = 0;
      const inside = new Map();
      let asked = 0;
      for (let k = 0; k < b.p.length; k += 1) {
        const [p, q] = [b.p[k], b.p[(k + 1) % b.p.length]];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const [nx, ny] = [((p[1] - q[1]) / l) * 0.3, ((q[0] - p[0]) / l) * 0.3];
        for (const t of l < 1.5 ? [] : [0.2, 0.5, 0.8]) {
          const [mx, my] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
          asked += 1;
          for (const c of all(mx + nx, my + ny)) {
            if (shares(b, c)) {
              inside.set(c, (inside.get(c) || 0) + 1);
              if (!inRing(c.p, mx - nx, my - ny)) {
                step = Math.max(step, (steps.get(c) || 0) + 1);
              }
            }
          }
        }
      }
      if (b.h && [...inside].some(([c, n]) => n === asked && c.h >= b.h && c.low <= b.low && !c.holes.length)) {
        lost.add(b);
      } else if (step) {
        steps.set(b, step);
      }
    }
    if (lost.size) {
      T.buildings = T.buildings.filter((b) => !lost.has(b));
    }
    for (const [b, step] of steps) {
      b.p = within(b.p, Math.min(6, step) * 0.2);
      b.box = boxOf(b.p);
    }
  }

  /* A tile given again with more in it: what was worked out from it is
   * forgotten, and the box that has to be drawn again is the answer. */
  again(i, j, layers) {
    const T = this.give(i, j, layers);
    const box = boxOf([[0, 0], [1, 0], [1, 1], [0, 1]].map((p) => this.site(...this.flat(i, j, [p])[0])));
    for (const key of [...this.blocks.keys()]) {
      const [a, b] = key.split(',').map((v) => v * BLOCK);
      if (meet([a - 60, b - 60, a + BLOCK + 60, b + BLOCK + 60], box)) {
        this.blocks.delete(key);
      }
    }
    return T && box;
  }

  /* Where the water ends at land, and not at a tile's edge or at more
   * water: lines with the water on their left. */
  shore(T) {
    const sheets = T.water.filter((f) => Math.abs(area2(f.rings[0])) > 3000);
    for (const f of sheets) {
      f.rings.forEach((ring, k) => {
        const r = k && area2(ring) > 0 ? [...ring].reverse() : ring;
        let run = null;
        for (let i = 0; i < r.length; i += 1) {
          const [a, b] = [r[i], r[(i + 1) % r.length]];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const out = [(a[0] + b[0]) / 2 + ((b[1] - a[1]) / l) * 1.5, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l) * 1.5];
          const more = !this.mine(T, ...out) || sheets.some((o) => o !== f && holds(o.box, ...out) && inRing(o.rings[0], ...out) && !o.rings.slice(1).some((h) => inRing(h, ...out)));
          if (more) {
            run = null;
          } else if (run) {
            run.push(b);
          } else {
            run = [a, b];
            T.shores.push({ line: run });
          }
        }
      });
    }
    for (const s of T.shores) {
      s.box = grown(boxOf(s.line), 20);
    }
  }

  /* A bridge, if the line is one long enough to stand clear of anything. */
  bridge(T, l, o, marks) {
    const inside = ([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
    /* cut to the tile, so both sides of the cut agree where it is */
    const runs = [];
    let run = null;
    for (let k = 0; k + 1 < l.length; k += 1) {
      const [p, q] = [l[k], l[k + 1]];
      let [t0, t1] = [0, 1];
      for (const c of [0, 1]) {
        const d = q[c] - p[c];
        const [a, b] = [(0 - p[c]) / d, (1 - p[c]) / d];
        if (d) {
          [t0, t1] = [Math.max(t0, Math.min(a, b)), Math.min(t1, Math.max(a, b))];
        } else if (p[c] < 0 || p[c] > 1) {
          t1 = -1;
        }
      }
      const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      if (t0 >= t1) {
        run = null;
        continue;
      }
      if (!run || t0 > 0) {
        run = { line: [at(t0)], ends: [t0 > 0 || !inside(p) ? 'cut' : '', ''] };
        runs.push(run);
      }
      run.line.push(at(t1));
      if (t1 < 1) {
        run.ends[1] = 'cut';
        run = null;
      }
    }
    const long = l.reduce((t, p, k) => t + (k ? Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) * this.m : 0), 0);
    if (long < 14) {
      return false;
    }
    for (const r of runs) {
      const line = this.flat(T.i, T.j, r.line).map((p) => this.site(...p)).filter((p, k, a) => !k || Math.hypot(p[0] - a[k - 1][0], p[1] - a[k - 1][1]) > 0.3);
      if (line.length < 2) {
        continue;
      }
      for (const p of offSpan(marks, line, r.ends)) {
        T.bridges.push({ ...o, line: p.line, ends: p.ends, box: grown(boxOf(p.line), o.w / 2 + 2) });
      }
    }
    return true;
  }

  /* Where one bridge ends on another neither comes down to the ground. */
  joined(T) {
    const all = T.bridges;
    for (const b of all) {
      b.ends = b.ends.map((e, k) => {
        const p = k ? b.line[b.line.length - 1] : b.line[0];
        const on = !e && all.some((o) => o !== b && holds(grown(o.box, 1), ...p) && near({ line: o.line, w: 0 }, ...p, 0.8));
        return on ? 'join' : e;
      });
    }
  }

  /* Tiles a flight has left behind. */
  forget(x, y, far) {
    const keep = (a, b) => Math.hypot(a - x, b - y) < far;
    for (const [k, T] of this.tiles) {
      const [a, b] = this.site((T.i + 0.5 - this.X) * this.m, (this.Y - T.j - 0.5) * this.m);
      if (!keep(a, b)) {
        this.tiles.delete(k);
      }
    }
    for (const k of this.chunks.keys()) {
      const [i, j] = k.split(',').map(Number);
      if (!keep((i + 0.5) * CHUNK * CELL, (j + 0.5) * CHUNK * CELL)) {
        this.chunks.delete(k);
      }
    }
    for (const k of this.blocks.keys()) {
      const [i, j] = k.split(',').map(Number);
      if (!keep((i + 0.5) * BLOCK, (j + 0.5) * BLOCK)) {
        this.blocks.delete(k);
      }
    }
  }

  /* What a layer has in a box. A line or a field cut by a tile's edge runs
   * a little into the next, so some comes twice, and lies on itself. */
  /* The rocks in the sea near a box, but for one a pilot was put down on. */
  rocks(box) {
    const s = this.spawn;
    return this.find('rocks', box).filter((q) => !s || !inRing(q.ring, s.x, s.y));
  }

  find(layer, box) {
    const out = [];
    for (const [i, j] of this.tilesOf(box)) {
      const T = this.tiles.get(`${i},${j}`);
      for (const f of T ? T[layer] : []) {
        if (meet(f.box, box)) {
          out.push(f);
        }
      }
    }
    return out;
  }

  /*
   * The farmland in a box, a field at a time, small ones first: [{ crop,
   * rings, box }]. A tile's are worked out off its picture the first time
   * one of its squares is drawn. There are none without a road: that is
   * wild country, whatever colours it has.
   */
  fields(box) {
    return this.tilesOf(box).flatMap(([i, j]) => {
      const T = this.tiles.get(`${i},${j}`);
      if (!T) {
        return [];
      }
      T.fields ??= this.farmed(T);
      return T.fields.filter((f) => meet(f.box, box));
    });
  }

  /* How much of the ground is roof, for some 400 m round every piece of a
   * tile: a tenth of it is a town, with its squares and its avenues in it. */
  towns(T) {
    if (!T.towns) {
      const roofs = new Float32Array(TOWNS * TOWNS);
      const cell = this.m / TOWNS;
      for (const b of T.buildings) {
        const [e, n] = this.east((b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2);
        const [u, v] = [Math.floor((e / this.m + this.X - T.i) * TOWNS), Math.floor((this.Y - T.j - n / this.m) * TOWNS)];
        if (u >= 0 && v >= 0 && u < TOWNS && v < TOWNS && !b.low) {
          roofs[v * TOWNS + u] += b.area / (cell * cell);
        }
      }
      /* a great square has nothing round it for further than that, so a tile
       * a fifth of which is roof is city to its edges */
      const whole = roofs.reduce((t, v) => t + v, 0) / roofs.length / 2;
      T.towns = roofs.map((_, k) => {
        const [u, v] = [k % TOWNS, Math.floor(k / TOWNS)];
        let [sum, n] = [0, 0];
        for (let y = Math.max(0, v - 2); y <= Math.min(TOWNS - 1, v + 2); y += 1) {
          for (let x = Math.max(0, u - 2); x <= Math.min(TOWNS - 1, u + 2); x += 1) {
            sum += roofs[y * TOWNS + x];
            n += 1;
          }
        }
        return Math.max(whole, sum / n);
      });
    }
    return T.towns;
  }

  /* Is a point of the plan in a town? */
  urban(x, y, own) {
    const [e, n] = this.east(x, y);
    const [u, v] = [e / this.m + this.X, this.Y - n / this.m];
    const T = own || this.tiles.get(`${Math.floor(u)},${Math.floor(v)}`);
    /* a building over the edge of its own tile is by the edge */
    const at = (c) => Math.max(0, Math.min(TOWNS - 1, Math.floor(c * TOWNS)));
    return Boolean(T) && this.towns(T)[at(v - T.j) * TOWNS + at(u - T.i)] > TOWN;
  }

  farmed(T, seen) {
    const land = T.land;
    T.land = null;
    const mid = this.flat(T.i, T.j, [[0.5, 0.5]]).map((p) => this.site(...p))[0];
    const [lat, lon] = this.where(...mid);
    /* the rice countries have a dry season, and are green in it */
    const climate = lat < 28 && lat > -11 && lon > 88 && lon < 127 ? 'rain' : climateOf([lat, lon]);
    const farm = T.green.some((f) => f.kind === 'farm');
    const roads = T.ways.reduce((t, w) => t + (w.bays ? 0 : Math.hypot(w.box[2] - w.box[0], w.box[3] - w.box[1])), 0);
    if (!land || climate === 'ice' || climate === 'tundra' || (!farm && roads < 1500)) {
      return [];
    }
    const out = new Uint8Array(ACRE * ACRE);
    const at = ([x, y]) => {
      const [e, n] = this.east(x, y);
      return [(e / this.m + this.X - T.i) * ACRE, (this.Y - T.j - n / this.m) * ACRE];
    };
    const mark = (f) => fill(out, f.rings.map((r) => r.map(at)));
    [T.water, T.lived, T.works, T.aprons, T.squares, T.green.filter((f) => f.kind !== 'farm')].flat().forEach(mark);
    for (const b of T.buildings) {
      const [x0, y0, x1, y1] = grown(b.box, 18);
      mark({ rings: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]] });
    }
    /* nobody ploughs a city, and from the air its paving is the colour of
     * wheat: in one only what is mapped as a farm is a field */
    const towns = this.towns(T);
    const kept = new Uint8Array(ACRE * ACRE);
    T.green.filter((f) => f.kind === 'farm').forEach((f) => fill(kept, f.rings.map((r) => r.map(at))));
    for (let k = 0; k < out.length; k += 1) {
      if (towns[Math.floor((Math.floor(k / ACRE) / ACRE) * TOWNS) * TOWNS + Math.floor(((k % ACRE) / ACRE) * TOWNS)] > TOWN && !kept[k]) {
        out[k] = 1;
      }
    }
    seen?.(out);
    return fieldsOf(cropsOf(land, out, climate)).reverse().map((f) => {
      const rings = f.rings.map((r) => this.flat(T.i, T.j, r.map(([x, y]) => [x / ACRE, y / ACRE])).map((p) => this.site(...p)));
      return { crop: f.crop, rings: rings.map((r, k) => ((area2(r) > 0) === !k ? r : r.reverse())), box: boxOf(rings[0]) };
    });
  }

  /* Is a point of the plan this tile's own, and not its margin's? */
  mine(T, x, y) {
    const [i, j] = this.tileAt(x, y);
    return T.i === i && T.j === j;
  }

  wet(x, y) {
    return Boolean(this.waterAt(x, y));
  }

  /* How high a sheet of water lies, over the sea, or null for a river that
   * runs down a hill. A survey reads a harbour's ships and waves, so a
   * sheet is as high as the low part of it is, and all of it is. */
  level(f) {
    if (f.level === undefined) {
      const b = f.box;
      const at = [];
      for (let i = 0; i < 12; i += 1) {
        for (let j = 0; j < 12; j += 1) {
          const [x, y] = [b[0] + ((i + 0.5) / 12) * (b[2] - b[0]), b[1] + ((j + 0.5) / 12) * (b[3] - b[1])];
          if (inRing(f.rings[0], x, y) && !f.rings.slice(1).some((r) => inRing(r, x, y))) {
            at.push(this.tall(...this.east(x, y)));
          }
        }
      }
      if (at.length < 4) {
        f.rings[0].forEach((p) => at.push(this.tall(...this.east(...p))));
      }
      at.sort((p, q) => p - q);
      const low = at[Math.floor(at.length * 0.2)];
      f.level = low < 4 && !isDeep(this.where((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)) ? 0 : f.kind === 'river' ? null : low;
    }
    return f.level;
  }

  waterAt(x, y) {
    const [i, j] = this.tileAt(x, y);
    const T = this.tiles.get(`${i},${j}`);
    return T && T.water.find((f) => holds(f.box, x, y) && inRing(f.rings[0], x, y) && !f.rings.slice(1).some((r) => inRing(r, x, y)));
  }

  /*
   * THE LATTICE: metres over the sea at node i, j, CELL apart over the whole
   * Earth. The survey eased over two nodes each way, so the seams between
   * its own squares are not in the land.
   */
  node(i, j) {
    const [a, b] = [Math.floor(i / CHUNK), Math.floor(j / CHUNK)];
    const key = `${a},${b}`;
    let c = this.chunks.get(key);
    if (!c) {
      c = { h: this.eased(a * CHUNK, b * CHUNK), dry: new Uint8Array(CHUNK * CHUNK) };
      this.chunks.set(key, c);
    }
    const k = (j - b * CHUNK) * CHUNK + i - a * CHUNK;
    if (!c.dry[k]) {
      c.dry[k] = 1;
      const at = (a, b) => {
        const sheet = this.waterAt((i + a) * CELL, (j + b) * CELL);
        return sheet ? this.level(sheet) : null;
      };
      const level = at(0, 0);
      if (level !== null) {
        /* the survey's sea is not quite level where it meets the shore */
        c.h[k] = level;
      } else {
        /* and the shore is low, or the water would climb the cliff */
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
          const by = at(a, b);
          if (by !== null && c.h[k] > by + 1.2) {
            c.h[k] = by + 1.2;
          }
        }
      }
    }
    return c.h[k];
  }

  eased(i0, j0) {
    const n = CHUNK + 4;
    const raw = new Float64Array(n * n);
    const least = isDeep(this.where(i0 * CELL, j0 * CELL)) ? -430 : 0;
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const v = this.tall(...this.east((i0 + i - 2) * CELL, (j0 + j - 2) * CELL));
        raw[j * n + i] = Math.max(least, v);
      }
    }
    const W = [1, 4, 6, 4, 1];
    const mid = new Float64Array(n * CHUNK);
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < CHUNK; i += 1) {
        mid[j * CHUNK + i] = W.reduce((t, w, k) => t + w * raw[j * n + i + k], 0) / 16;
      }
    }
    const h = new Float64Array(CHUNK * CHUNK);
    for (let j = 0; j < CHUNK; j += 1) {
      for (let i = 0; i < CHUNK; i += 1) {
        h[j * CHUNK + i] = W.reduce((t, w, k) => t + w * mid[(j + k) * CHUNK + i], 0) / 16;
      }
    }
    return h;
  }

  /* The same from the start, which stands at 0 on a level pad. */
  high(i, j) {
    const s = this.spawn;
    if (s && Math.hypot(i * CELL - s.x, j * CELL - s.y) < PAD) {
      return 0;
    }
    return this.node(i, j) - this.sea;
  }

  /* The ground at a point of the plan, on the lattice's own triangles: a
   * cell is cut from its low corner to its high one. */
  ground(x, y) {
    const i = Math.floor(x / CELL);
    const j = Math.floor(y / CELL);
    const s = x / CELL - i;
    const t = y / CELL - j;
    const a = this.high(i, j);
    const c = this.high(i + 1, j + 1);
    if (s > t) {
      const b = this.high(i + 1, j);
      return a + (b - a) * s + (c - b) * t;
    }
    const d = this.high(i, j + 1);
    return a + (d - a) * t + (c - d) * s;
  }

  slope(x, y) {
    const d = CELL / 2;
    const a = (this.ground(x - d, y) - this.ground(x + d, y)) / CELL;
    const b = (this.ground(x, y - d) - this.ground(x, y + d)) / CELL;
    return 1 / Math.hypot(a, b, 1);
  }

  /*
   * A BUILDING ON THE EDGE OF A TILE. Each tile has what lies up to MARGIN
   * over its edge, so a building there comes with two of them, or with four,
   * and the number a tile gives it is only its place in a heap of a
   * thousand: it says nothing of which it is. Taken for two, both were drawn
   * in one place, each with its own windows, and flickered through each
   * other. So a building is known by where its corners are, which both tiles
   * have on the one grid, and that is its name and the seed of its looks too.
   *
   * The outline on the grid of the whole Earth.
   */
  corners(i, j, l) {
    const at = ((i % this.n) + this.n) % this.n;
    return l.map(([x, y]) => [at * GRID + Math.round(x * GRID), j * GRID + Math.round(y * GRID)]);
  }

  /* Notes a building near the edge by its walls. Two that share a wall run
   * along it opposite ways, and one that is two runs the same way. `cut` is
   * one that goes on past what this tile has of it. */
  brim(T, b, raw, high) {
    const at = [((T.i % this.n) + this.n) % this.n, T.j].map((v) => v * GRID);
    const [x0, y0, x1, y1] = boxOf(raw).map((v, k) => v - at[k % 2]);
    if (Math.min(x0, y0) >= MARGIN && Math.max(x1, y1) <= GRID - MARGIN) {
      return;
    }
    const over = ([x, y], [u, v]) => [[x - at[0], u - at[0]], [y - at[1], v - at[1]]].some(([p, q]) => p === q && (p <= -MARGIN || p >= GRID + MARGIN));
    b.walls = [];
    b.corners = [];
    raw.forEach((p, k) => {
      const q = raw[(k + 1) % raw.length];
      if (over(p, q)) {
        b.cut = true;
      } else if (p[0] !== q[0] || p[1] !== q[1]) {
        const wall = `${p},${q},${high}`;
        b.walls.push(wall);
        T.brim.set(wall, b);
      }
      /* and by its corners, for one with no wall that is all there */
      const o = raw[(k + raw.length - 1) % raw.length];
      if (!over(p, q) && !over(o, p)) {
        const corner = { key: `${p},${high}`, b, turns: [Math.atan2(p[1] - o[1], p[0] - o[0]), Math.atan2(q[1] - p[1], q[0] - p[0])] };
        b.corners.push(corner);
        T.brim.set(corner.key, [...(T.brim.get(corner.key) || []), corner]);
      }
    });
    if (b.cut) {
      b.raw = raw;
      /* a long hall has no corner that both have: where it goes over the
       * edge is what they share, to a digit of the grid or two */
      b.over = [0, 1].flatMap((k) => [at[k], at[k] + GRID].map((edge) => {
        const on = raw.flatMap((p, m) => {
          const q = raw[(m + 1) % raw.length];
          return p[k] < edge !== q[k] < edge ? [p[1 - k] + ((q[1 - k] - p[1 - k]) * (edge - p[k])) / (q[k] - p[k])] : [];
        });
        return on.length && { k, edge, on: on.sort((x, y) => x - y), high };
      })).filter(Boolean);
      T.over.push(b);
    }
  }

  /* What a building near an edge is, of all that the tiles have of it: this
   * one, null if another tile's is the one to draw, or the two halves of a
   * great one, joined on the edge. */
  whole(T, b) {
    const others = new Map();
    for (let k = 0; k < 9; k += 1) {
      const o = k === 4 ? null : this.tiles.get(`${T.i + (k % 3) - 1},${T.j + Math.floor(k / 3) - 1}`);
      const same = o && o.brim.size && (b.walls.map((w) => o.brim.get(w)).find(Boolean)
        || b.corners.flatMap((c) => (o.brim.get(c.key) || []).filter((d) => c.turns.every((v, m) => Math.cos(v - d.turns[m]) > 0.94))).map((c) => c.b)[0]
        || (b.cut && o.over.find((h) => h.over.some((p) => b.over.some((q) => p.k === q.k && p.edge === q.edge && p.high === q.high && p.on.length === q.on.length && p.on.every((v, m) => Math.abs(v - q.on[m]) < 3))))));
      if (same) {
        others.set(o, same);
      }
    }
    if (!others.size) {
      return b;
    }
    const mine = (t, h) => this.mine(t, (h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2);
    /* the one that is all there, then the one whose tile it stands on, then
     * the larger: the same whichever of them asks */
    const first = ([t, h], [u, g]) => !h.cut - !g.cut || mine(t, h) - mine(u, g) || h.area - g.area || u.i - t.i || u.j - t.j;
    const all = [[T, b], ...others];
    const [t, best] = all.reduce((p, q) => (first(q, p) > 0 ? q : p));
    if (best.cut && all.length === 2) {
      const [[u, other]] = all.filter(([o]) => o !== t);
      if (best.half !== other) {
        best.half = other;
        best.joined = this.join(t, best, u, other);
      }
      if (best.joined) {
        return best.joined;
      }
    }
    return best === b ? b : null;
  }

  /* Two halves of one building made one, if the edge between their tiles
   * crosses it once. */
  join(T, a, O, b) {
    const k = T.j === O.j ? 0 : 1;
    if (T.i !== O.i && T.j !== O.j) {
      return null;
    }
    const n = this.n * GRID;
    const seam = (k ? Math.max(T.j, O.j) : ((Math.max(T.i, O.i) % this.n) + this.n) % this.n) * GRID;
    const up = (k ? T.j < O.j : T.i < O.i) ? 1 : -1;
    const side = (raw, s) => {
      const p = clipTo(raw, k ? [-1, s > 0 ? -1 : seam, n * 2, s > 0 ? seam : n * 2] : [s > 0 ? -1 : seam, -1, s > 0 ? seam : n * 2, n * 2]);
      const on = p.flatMap((c, m) => (c[k] === seam && p[(m + 1) % p.length][k] === seam ? [m] : []));
      /* from the seam round to the seam again */
      return on.length === 1 && p.filter((c) => c[k] === seam).length === 2 ? [...p.slice(on[0] + 1), ...p.slice(0, on[0] + 1)] : null;
    };
    const [p, q] = [side(a.raw, up), side(b.raw, -up)];
    if (!p || !q) {
      return null;
    }
    const ring = [...p, ...q.slice(1, -1)].map(([x, y]) => [x / GRID - T.i, y / GRID - T.j]);
    const flat = this.flat(T.i, T.j, ring).reverse();
    const line = tidy(flat.map((c) => this.site(...c)).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]));
    const area = area2(line) / 2;
    return area > a.area && line.length > 2 ? { ...a, p: line, area, box: boxOf(line), holes: [...a.holes, ...b.holes.filter((h) => !a.holes.some((g) => inRing(g, ...h[0]) || inRing(h, ...g[0])))] } : null;
  }

  /* A machine that looks for roofs in pictures of the whole Earth finds some
   * in the snow and the scree of a mountain, and one on Fuji's crater stood
   * seventy metres high to have its floor level. Nobody builds a great hall
   * where the ground falls so far under it. */
  scree(b) {
    if (b.fall === undefined) {
      const at = b.p.map(([x, y]) => this.tall(...this.east(x, y)));
      b.fall = Math.max(...at) - Math.min(...at);
    }
    return b.fall > Math.max(10, 0.45 * Math.sqrt(b.area));
  }

  /* The mapped buildings whose middle is in the box. */
  mapped(box, slack = 0) {
    const seen = new Map();
    const round = grown(box, 60);
    for (const [i, j] of this.tilesOf(round)) {
      const T = this.tiles.get(`${i},${j}`);
      for (const one of T ? T.buildings : []) {
        const b = meet(one.box, round) && (one.walls ? this.whole(T, one) : one.area > 300 && one.id[0] === 't' && this.scree(one) ? null : one);
        const was = b && seen.get(b.id);
        /* one outline drawn twice in one tile is as high as the higher */
        if (b && (!was || b.area > was.area || (b.area === was.area && b.h > was.h))) {
          seen.set(b.id, b);
        }
      }
    }
    const B = grown(box, slack);
    return [...seen.values()].filter((b) => holds(B, (b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2));
  }

  /* May a block have houses that nobody has seen? Not where the pictures
   * from the air were looked at and show some: a gap there is a real one. An
   * estate with streets and next to no houses is newer than its picture. */
  unseen(box) {
    const near = this.tilesOf(box).map(([i, j]) => this.tiles.get(`${i},${j}`));
    if (!near.every((T) => T?.traced)) {
      return true;
    }
    return this.mapped(box).length < this.street(box) / 90;
  }

  /* How long the streets in a box are, put end to end, and with `alleys` the
   * ways too narrow to be called one, or with `paths` all there is. */
  street(box, alleys = false, paths = false) {
    return this.tilesOf(box).map(([i, j]) => this.tiles.get(`${i},${j}`)).filter(Boolean)
      .flatMap((T) => [...T.ways.filter((w) => ['minor', 'tertiary'].includes(w.cls) || (alleys && w.cls === 'service' && !w.bays)), ...(paths ? T.paths : [])].filter((w) => meet(w.box, box)).flatMap((w) => w.line.slice(1).map((q, k) => [w.line[k], q])))
      .filter(([a, b]) => holds(box, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)).reduce((t, [a, b]) => t + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
  }

  /*
   * An old quarter where the houses touch, in the countries whose houses are
   * on the map only where a machine could tell them apart from the air: it
   * cannot where they touch, and Cairo came out as sand with lanes through
   * it. Lanes every fifty metres and hardly a house between them say it.
   */
  close(box, buildings, lived) {
    if (!['desert', 'india', 'africa'].includes(regionOf(this.where((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)))) {
      return false;
    }
    const wide = grown(box, 60);
    const size = (wide[2] - wide[0]) * (wide[3] - wide[1]);
    const built = buildings.reduce((t, h) => t + (holds(box, h.box[0], h.box[1]) ? h.area : 0), 0) / ((box[2] - box[0]) * (box[3] - box[1]));
    const lanes = this.street(wide, true) / size;
    /* most of these countries' towns nobody has marked as lived in. In a
     * medina the lanes are footpaths, and so they are in a park */
    return built < 0.3 && ((lanes > CLOSE && (lived || built > 0.1 || lanes > CLOSE * 1.5)) || (built > 0.06 && this.street(wide, true, true) > size * CLOSE * 1.3));
  }

  /* A block's houses that nobody has mapped, and what is round them. */
  block(i, j) {
    const key = `${i},${j}`;
    let b = this.blocks.get(key);
    if (!b) {
      const box = [i * BLOCK, j * BLOCK, (i + 1) * BLOCK, (j + 1) * BLOCK];
      const wide = grown(box, 40);
      const lived = this.find('lived', box).map((f) => f.rings[0]);
      const works = this.find('works', box).map((f) => f.rings[0]);
      const buildings = this.mapped(box, 60);
      const close = this.close(box, buildings, lived.length > 0);
      /* nobody's house is made up on the Registan, or in Pompeii */
      const mid = this.where((i + 0.5) * BLOCK, (j + 0.5) * BLOCK);
      const kept = tiled(mid) || ruined(mid);
      b = !kept && (close || (this.unseen(box) && (lived.length || works.length))) ? settle({
        close: close ? box : null,
        region: regionOf(this.where((i + 0.5) * BLOCK, (j + 0.5) * BLOCK)), seed: 'w', ways: this.find('ways', wide), paths: this.find('paths', wide), rails: this.find('rails', wide), buildings,
        water: this.find('water', wide).map((f) => f.rings), green: this.find('green', wide), lived, works, most: Infinity, ribbon, inside: (p) => holds(box, ...p),
      }) : { houses: [], fences: [], sheds: [], pools: [], trees: [], cars: [] };
      const squares = this.find('squares', wide);
      b.houses = b.houses.filter((h) => !squares.some((f) => inRing(f.rings[0], (h.p[0][0] + h.p[2][0]) / 2, (h.p[0][1] + h.p[2][1]) / 2)));
      const rise = this.tiles.get(this.tileAt((i + 0.5) * BLOCK, (j + 0.5) * BLOCK).join())?.rise;
      for (const h of b.houses) {
        h.box = boxOf(h.p);
        h.area = Math.abs(area2(h.p)) / 2;
        h.h ||= reach(h, this.where((i + 0.5) * BLOCK, (j + 0.5) * BLOCK)) || risen(h, rise ? rise(...this.where((h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2)) : 0);
      }
      /* how much of the block is house: a town centre is paved */
      const stand = [...buildings.filter((h) => holds(box, h.box[0], h.box[1]) && !h.low), ...b.houses];
      b.built = stand.reduce((t, h) => t + h.area, 0) / (BLOCK * BLOCK);
      /* and how high it would stand spread over the whole of it, in metres */
      b.bulk = stand.reduce((t, h) => t + h.area * (h.h || 6), 0) / (BLOCK * BLOCK);
      const lane = this.find('ways', wide);
      const taken = new Taken();
      const streets = new Taken();
      [...buildings, ...b.houses].forEach((h) => taken.add(h.p));
      b.pools.forEach((q) => taken.add(q));
      b.sheds.forEach((h) => taken.add(h.p));
      [...lane, ...this.find('rails', wide)].forEach((w) => ribbon(w.line, w.w + 1).forEach((q) => streets.add(q)));
      const region = regionOf(this.where((i + 0.5) * BLOCK, (j + 0.5) * BLOCK));
      const made = new Set(b.houses);
      const own = [...buildings, ...b.houses].filter((h) => holds(box, (h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2));
      b.lots = lotsOf({ region, houses: own, made, ways: lane, lived, inRing, taken, streets, out: b });
      /* nobody fences a lane off that people walk down */
      const walks = new Taken();
      this.find('paths', wide).forEach((w) => ribbon(w.line, w.w).forEach((q) => walks.add(q)));
      b.fences = b.fences.filter((f) => !walks.hits(ribbon([f.a, f.b], 0.3)[0]));
      /* most of it houses with ground round them: gardens and no paving */
      b.green = !close && own.filter((h) => h.home).length > own.length * 0.4;
      b.close = close;
      b.poles = b.built < 0.02 ? [] : polesOf({
        region, name: key, ways: lane.filter((w) => meet(w.box, box)),
        free: (p, w) => holds(box, ...p) && !taken.hits([[p[0] - 0.4, p[1] - 0.4], [p[0] + 0.4, p[1] - 0.4], [p[0] + 0.4, p[1] + 0.4], [p[0] - 0.4, p[1] + 0.4]]) && !lane.some((o) => o !== w && holds(grown(o.box, 2), ...p) && near(o, ...p, 0.4)),
      });
      this.blocks.set(key, b);
    }
    return b;
  }

  blocksOf(box) {
    const out = [];
    for (let i = Math.floor(box[0] / BLOCK); i * BLOCK < box[2]; i += 1) {
      for (let j = Math.floor(box[1] / BLOCK); j * BLOCK < box[3]; j += 1) {
        out.push(this.block(i, j));
      }
    }
    return out;
  }

  buildings(box, slack = 0) {
    const B = grown(box, slack);
    return [...this.mapped(box, slack), ...this.blocksOf(B).flatMap((b) => b.houses.filter((h) => holds(B, (h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2)))];
  }

  built(x, y) {
    return this.block(Math.floor(x / BLOCK), Math.floor(y / BLOCK)).built;
  }

  /* How green the ground is from the air, 0 to 1, or null: nobody knows. */
  lush(x, y) {
    const [e, n] = this.east(x, y);
    const [u, v] = [e / this.m + this.X, this.Y - n / this.m];
    const T = this.tiles.get(`${Math.floor(u)},${Math.floor(v)}`);
    return T?.lush ? T.lush[Math.floor((v - Math.floor(v)) * LUSH) * LUSH + Math.floor((u - Math.floor(u)) * LUSH)] : null;
  }

  /* The ground between the houses of a town: 'paved' from wall to wall, or
   * 'green', watered gardens whatever the country round it is like, or ''. */
  yard(x, y) {
    const b = this.block(Math.floor(x / BLOCK), Math.floor(y / BLOCK));
    const lush = this.lush(x, y);
    if (lush === null) {
      /* close built, or built high with room between, as on the avenues of
       * Ulaanbaatar and Minsk: suburbs come to 1 or 2 */
      return b.close || ((b.built > 0.24 || (b.built > 0.12 && b.bulk > 2.5)) && !b.green) ? 'paved' : '';
    }
    if (b.bulk > TOWERS && b.built > 0.3 && !b.green) {
      /* from the air their glass and their shade are green: no lawns, then,
       * but the parks the map draws. Towers in a park cover less than this. */
      return 'paved';
    }
    /* of what is neither roof nor road, how much is green */
    const share = lush / Math.max(0.25, 0.8 - b.built);
    /* and an avenue or a square of a city, with no house on it, is paved too */
    return (b.built > 0.06 || (share < 0.08 && this.urban(x, y))) && share < (b.built > 0.24 ? 0.22 : 0.08) ? 'paved' : b.built > 0.03 && share > 0.2 ? 'green' : '';
  }

  /* What is asked of a box before anything is put down in it by hand. */
  open(box, reach) {
    const wide = grown(box, reach);
    const has = (l) => l.map((f) => [f.box, f.rings[0]]);
    const homes = [...has(this.find('lived', wide)), ...has(this.find('works', wide))];
    const water = this.find('water', wide);
    const lines = [...this.find('ways', wide), ...this.find('paths', wide), ...this.find('rails', wide), ...this.find('streams', wide), ...this.find('strips', wide), ...this.find('bridges', wide)];
    const houses = this.buildings(box, 30).map((b) => grown(b.box, 2.2));
    /* and the ground a landmark stands on: nothing grows in an arena */
    const marks = marksOf(this).filter((m) => !m.span && holds(grown(wide, m.reach), ...m.c));
    const rocks = this.rocks(wide);
    const inside = (f, x, y) => holds(f.box, x, y) && inRing(f.rings[0], x, y) && !f.rings.slice(1).some((r) => inRing(r, x, y));
    return {
      green: this.find('green', wide),
      wet: (x, y) => water.some((f) => inside(f, x, y)),
      homes: (x, y) => homes.some(([b, r]) => holds(b, x, y) && inRing(r, x, y)),
      taken: (x, y, more = 0) => rocks.some((q) => holds(q.box, x, y) && inRing(q.ring, x, y)) || marks.some((m) => Math.hypot(m.c[0] - x, m.c[1] - y) < m.reach + more) || houses.some((b) => holds(more ? grown(b, more) : b, x, y)) || lines.some((w) => holds(more ? grown(w.box, more) : w.box, x, y) && near(w, x, y, (w.clear ?? 1.6) + more)),
    };
  }

  /*
   * THE WILDS: spots of one grid over the Earth where nobody has built or
   * planted, [x, y, a number of its own, its name], for what lies about.
   * `clear` is how far from a road or a wall it has to be, and `most` the
   * highest number worth asking about.
   */
  wild(box, step, what, clear, most) {
    const key = `${box}|${this.tiles.size}`;
    const { green, wet, taken, homes } = this.opened?.box === key ? this.opened : (this.opened = { box: key, ...this.open(box, 20) });
    const out = [];
    for (let i = Math.floor(box[0] / step); i * step < box[2]; i += 1) {
      for (let j = Math.floor(box[1] / step); j * step < box[3]; j += 1) {
        const name = `${what}${i}.${j}`;
        const k = seeded(name, 3);
        if (k > most) {
          continue;
        }
        const x = (i + 0.05 + seeded(name, 1) * 0.9) * step;
        const y = (j + 0.05 + seeded(name, 2) * 0.9) * step;
        if (!holds(box, x, y) || this.built(x, y) > 0.06 || wet(x, y) || homes(x, y) || taken(x, y, clear)) {
          continue;
        }
        const on = green.filter((f) => holds(f.box, x, y) && inRing(f.rings[0], x, y)).map((f) => f.kind);
        /* nobody leaves a boulder in a field */
        if (this.fields(box).some((f) => holds(f.box, x, y) && inRing(f.rings[0], x, y) && !f.rings.slice(1).some((r) => inRing(r, x, y)))) {
          continue;
        }
        if (!on.some((o) => o === 'farm' || o === 'ice') && Math.hypot(x - this.spawn.x, y - this.spawn.y) > 12) {
          out.push([x, y, k, name]);
        }
      }
    }
    return out;
  }

  /*
   * THE WOODS: trees dealt from one grid over the Earth, `step` apart, in
   * the box: [x, y, a number of its own]. A wood is full of them, a park
   * has a few, and where nobody has mapped anything there are as many as
   * the climate grows.
   */
  woods(box, step, thin = 1) {
    const real = this.planted(box, step, step > 20);
    if (real) {
      return real;
    }
    const mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const wild = { rain: 0.8, boreal: 0.45, temperate: 0.05, dry: 0.05, savanna: 0.1, red: 0.03, steppe: 0.02 }[climateOf(this.where(...mid))] || 0;
    const squares = this.find('squares', box);
    const { green, wet, taken, homes } = this.open(box, step);
    if (!green.length && !wild) {
      return [];
    }
    const inside = (f, x, y) => holds(f.box, x, y) && inRing(f.rings[0], x, y) && !f.rings.slice(1).some((r) => inRing(r, x, y));
    const out = [];
    for (let i = Math.floor(box[0] / step); i * step < box[2]; i += 1) {
      for (let j = Math.floor(box[1] / step); j * step < box[3]; j += 1) {
        const name = `t${step}.${i}.${j}`;
        const x = (i + 0.1 + seeded(name, 1) * 0.8) * step;
        const y = (j + 0.1 + seeded(name, 2) * 0.8) * step;
        const chance = seeded(name, 3);
        if (!holds(box, x, y) || chance > thin) {
          continue;
        }
        const on = green.filter((f) => inside(f, x, y)).map((f) => f.kind);
        const high = this.ground(x, y) + this.sea > this.snow(x, y) - 700;
        const much = high || on.some((k) => k === 'sand' || k === 'ice' || k === 'rock') ? 0
          : on.includes('wood') ? 0.95
            : on.includes('farm') ? 0.004
              : on.length ? 0.09
                : homes(x, y) ? 0 : wild;
        /* nobody guesses a tree into the middle of a square */
        if (chance > much * thin || wet(x, y) || taken(x, y) || squares.some((f) => inside(f, x, y))) {
          continue;
        }
        out.push([x, y, seeded(name, 4)]);
      }
    }
    return out;
  }

  /*
   * THE TREES THAT ARE THERE (./canopy.js): the tallest in each step of the
   * same grid, [x, y, a number of its own, its height], or null where nobody
   * could say. A crown over a road is moved to the kerb, since the pictures
   * and the map are a step or two out from one another. With `full`, only
   * where there is a wood of them.
   */
  planted(box, step, full = false) {
    const tiles = this.tilesOf(grown(box, 4)).map(([i, j]) => this.tiles.get(`${i},${j}`));
    if (!tiles.length || tiles.some((T) => !T || !T.crowns)) {
      return null;
    }
    const best = new Map();
    for (const T of tiles) {
      for (let a = Math.floor((box[0] - 4) / CROWNS); a * CROWNS < box[2] + 4; a += 1) {
        for (let b = Math.floor((box[1] - 4) / CROWNS); b * CROWNS < box[3] + 4; b += 1) {
          for (const c of T.crowns.get(`${a},${b}`) || []) {
            if (holds(box, c[0], c[1])) {
              const key = Math.floor(c[0] / step) * 65536 + Math.floor(c[1] / step);
              const old = best.get(key);
              if (!old) {
                best.set(key, { c, n: 1 });
              } else {
                old.n += 1;
                old.c = c[2] > old.c[2] || (c[2] === old.c[2] && c[0] < old.c[0]) ? c : old.c;
              }
            }
          }
        }
      }
    }
    if (!best.size) {
      return [];
    }
    const { wet } = this.open(box, step);
    const lines = ['ways', 'paths', 'rails', 'strips'].flatMap((k) => this.find(k, grown(box, 8)));
    const houses = this.buildings(box, 30);
    const marks = marksOf(this).filter((m) => !m.span && holds(grown(box, m.reach), ...m.c));
    const walled = (x, y) => houses.some((b) => holds(grown(b.box, 1), x, y) && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => inRing(b.p, x + p, y + q)));
    const rocks = this.rocks(box);
    const free = (x, y) => !walled(x, y) && !rocks.some((q) => holds(q.box, x, y) && inRing(q.ring, x, y)) && !lines.some((w) => holds(w.box, x, y) && near(w, x, y, w.clear ?? 0.9)) && !marks.some((m) => Math.hypot(m.c[0] - x, m.c[1] - y) < m.reach);
    const crops = this.fields(box);
    const out = [];
    let none = 0;
    for (const { c: [x, y, h], n } of best.values()) {
      /* a tree of a wood has some hundred square metres to itself */
      if (full && n * 110 < step * step * 0.3) {
        continue;
      }
      const name = `c${Math.round(x)}.${Math.round(y)}`;
      if (this.block(Math.floor(x / BLOCK), Math.floor(y / BLOCK)).close && seeded(name, 5) > 0.15) {
        /* roofs crowded together are taken for leaves: Lahore came out as a
         * forest */
        continue;
      }
      if (h === LEAFY && crops.some((f) => holds(f.box, x, y) && inRing(f.rings[0], x, y) && !f.rings.slice(1).some((r) => inRing(r, x, y)))) {
        /* a dark green crop is taken for leaves too, in a picture: a field in
         * Kansas was an orchard. What was measured to be a tree is one. */
        none += 1;
        continue;
      }
      const spot = (full ? [[0, 0]] : NUDGE).map(([p, q]) => [x + p, y + q]).find((p) => holds(box, ...p) && free(...p) && !wet(...p));
      if (spot) {
        out.push([...spot, seeded(name, 4), h]);
      }
    }
    if (!full && (best.size - none) * step * step > (box[2] - box[0]) * (box[3] - box[1]) * 0.24) {
      /* A deep wood: only its tallest show from above, so between them stand
       * the ones they hide. */
      for (let i = Math.floor(box[0] / step); i * step < box[2]; i += 1) {
        for (let j = Math.floor(box[1] / step); j * step < box[3]; j += 1) {
          const name = `u${i}.${j}`;
          const [x, y] = [(i + 0.1 + seeded(name, 1) * 0.8) * step, (j + 0.1 + seeded(name, 2) * 0.8) * step];
          const key = (a, b) => (i + a) * 65536 + j + b;
          if (best.has(key(0, 0)) || !holds(box, x, y) || this.block(Math.floor(x / BLOCK), Math.floor(y / BLOCK)).close) {
            continue;
          }
          const by = ROUND.map(([a, b]) => best.get(key(a, b))).filter(Boolean);
          if (by.length > 3 && free(x, y) && !wet(x, y)) {
            out.push([x, y, seeded(name, 4), Math.max(5, by[0].c[2] * (0.55 + seeded(name, 3) * 0.3))]);
          }
        }
      }
    }
    return out;
  }

  /* The bays each side of a car park's lanes: { p, the middle; a, b, the line
   * down its near side; d, the way the lane runs; name }. None on a wall or
   * across another lane. */
  bays(box) {
    const wide = grown(box, BAY[1]);
    const ways = this.find('ways', wide);
    if (!ways.some((w) => w.bays)) {
      return [];
    }
    const houses = this.buildings(box, 30).map((b) => grown(b.box, 1));
    const out = [];
    for (const [i, j] of this.tilesOf(wide)) {
      const T = this.tiles.get(`${i},${j}`);
      for (const w of T ? T.ways : []) {
        if (!w.bays || !meet(w.box, wide)) {
          continue;
        }
        for (let k = 0; k + 1 < w.line.length; k += 1) {
          const [a, b] = [w.line[k], w.line[k + 1]];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
          for (let run = 2; run + BAY[2] < l - 1; run += BAY[2]) {
            for (const s of [1, -1]) {
              const at = (t, r) => [a[0] + d[0] * r - d[1] * s * t, a[1] + d[1] * r + d[0] * s * t];
              const p = at((BAY[0] + BAY[1]) / 2, run + BAY[2] / 2);
              if (holds(box, ...p) && this.mine(T, ...p) && this.off(...p) && !houses.some((h) => holds(h, ...p)) && !ways.some((o) => o !== w && holds(o.box, ...p) && near(o, ...p, o.bays ? 3.4 : 2.4))) {
                out.push({ p, a: at(BAY[0], run), b: at(BAY[1], run), d, name: `p${Math.round(p[0] * 2)}.${Math.round(p[1] * 2)}` });
              }
            }
          }
        }
      }
    }
    return out;
  }

  /* What stands along the streets in the box: trees, lamps, parked cars. */
  kerbs(box) {
    const out = { trees: [], lamps: [], cars: [] };
    const houses = this.buildings(box, 30).map((b) => grown(b.box, 1.6));
    const ways = this.find('ways', box);
    const free = (x, y) => !houses.some((b) => holds(b, x, y));
    const open = (x, y) => free(x, y) && !ways.some((w) => holds(grown(w.box, 1), x, y) && near(w, x, y, 1));
    const home = this.block(Math.floor(box[0] / BLOCK), Math.floor(box[1] / BLOCK)).built > 0.015;
    /* a third full, and nose in */
    for (const b of this.bays(box)) {
      if (seeded(b.name, 1) < 0.32 && this.slope(...b.p) > 0.985) {
        out.cars.push({ x: b.p[0], y: b.p[1], deg: Math.atan2(b.d[0], -b.d[1]) / RAD + (seeded(b.name, 2) < 0.3 ? 180 : 0) });
      }
    }
    if (!home) {
      return out;
    }
    for (const [i, j] of this.tilesOf(box)) {
      const T = this.tiles.get(`${i},${j}`);
      for (const w of T ? T.ways : []) {
        if (!meet(w.box, box) || w.w < 6 || w.cls === 'motorway' || w.cls === 'trunk') {
          continue;
        }
        let run = 7;
        for (let k = 0; k + 1 < w.line.length; k += 1) {
          const [a, b] = [w.line[k], w.line[k + 1]];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
          for (; run < l; run += 13) {
            const o = [a[0] + d[0] * run, a[1] + d[1] * run];
            if (!holds(grown(box, 12), ...o) || !this.mine(T, ...o)) {
              continue;
            }
            const name = `k${Math.round(o[0])}.${Math.round(o[1])}`;
            const side = seeded(name, 1) < 0.5 ? 1 : -1;
            const what = seeded(name, 2);
            const spot = (q) => [o[0] - d[1] * side * q, o[1] + d[0] * side * q];
            const p = spot(what > 0.8 ? w.w / 2 - 1.1 : w.w / 2 + 1.5);
            if (!holds(box, ...p) || !this.off(...p)) {
              continue;
            }
            if (what < 0.3 && open(...p)) {
              out.trees.push([...p, seeded(name, 3)]);
            } else if (what < 0.42 && open(...p)) {
              out.lamps.push(p);
            } else if (what > 0.8 && w.w > 6 && free(...p) && this.slope(...p) > 0.99) {
              out.cars.push({ x: p[0], y: p[1], deg: Math.atan2(d[1], d[0]) / RAD });
            }
          }
          run -= l;
        }
      }
    }
    return out;
  }

  /* Clear of the start. */
  off(x, y, by = 9) {
    return (!this.spawn || Math.hypot(x - this.spawn.x, y - this.spawn.y) > by) && !this.kept.some((b) => holds(b, x, y));
  }

  /*
   * THE START: on the nearest open bit of street to the middle, looking
   * along it; where there is no street, on the nearest level dry ground;
   * and at sea, on a raft (`raft`). It faces `look`, [lat, lon], or the
   * nearest famous thing, where no house stands close in front of it. The way
   * round the back of a block is taken only where no street is near.
   */
  begin(look = null, seat = null) {
    if (seat) {
      /* a map's own start pads say where */
      this.sea = this.node(Math.round(seat.x / CELL), Math.round(seat.y / CELL));
      this.spawn = { x: seat.x, y: seat.y, deg: seat.deg, raft: false };
      return this.spawn;
    }
    const box = [-420, -420, 420, 420];
    const about = this.buildings([-190, -190, 190, 190], 60);
    const houses = about.map((b) => grown(b.box, 2));
    /* a long house askew has a box far wider than itself, so what stands in
     * the way of a view is asked of its walls */
    const walled = (x, y) => about.some((b) => holds(b.box, x, y) && inRing(b.p, x, y));
    const rocks = this.find('rocks', box);
    const free = (x, y) => !houses.some((b) => holds(b, x, y)) && !this.wet(x, y) && !rocks.some((q) => holds(grown(q.box, 4), x, y));
    const marks = marksOf(this).filter((m) => Math.hypot(...m.c) < 2500).sort((a, b) => Math.hypot(...a.c) - Math.hypot(...b.c));
    const to = look ? this.plan(...look) : marks.length ? marks[0].c : null;
    const seen = (x, y) => {
      const l = to ? Math.hypot(to[0] - x, to[1] - y) : 0;
      return l > 20 && Array.from({ length: 12 }, (_, k) => 4 + k * 5).every((k) => k > l || !walled(x + ((to[0] - x) * k) / l, y + ((to[1] - y) * k) / l));
    };
    let least = Infinity;
    let spawn = null;
    for (const w of [...this.find('ways', box), ...this.find('paths', box)]) {
      for (let i = 0; i + 1 < w.line.length; i += 1) {
        const [a, b] = [w.line[i], w.line[i + 1]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let k = 3; l >= 6 && k < l - 2; k += 4) {
          const x = a[0] + ((b[0] - a[0]) * k) / l;
          const y = a[1] + ((b[1] - a[1]) * k) / l;
          if (Math.abs(x) > 180 || Math.abs(y) > 180) {
            continue;
          }
          const cost = Math.hypot(x, y) + (w.cls === 'service' ? 80 : w.w < 5 ? 40 : 0) + (l < 30 ? 15 : 0) + (1 - this.slope(x, y)) * 4000 + (to && !seen(x, y) ? 70 : 0);
          if (cost < least && free(x, y)) {
            /* the way that goes past what was asked for, and nobody starts
             * with his nose to a wall if the other way is open */
            const [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
            const past = u * x + v * y;
            const open = (s) => { let d = 4; while (d < 40 && !walled(x + u * s * d, y + v * s * d)) { d += 4; } return d; };
            const to1 = past > 0 ? -1 : 1;
            const [on, off] = [open(to1), open(-to1)];
            const turn = on < 40 && off > on && Math.abs(past) < 60 ? -to1 : to1;
            const shut = (40 - (turn === to1 ? on : off)) * 2;
            if (cost + shut < least) {
              least = cost + shut;
              spawn = { x, y, deg: Math.atan2(v, u) / RAD + (turn < 0 ? 180 : 0) };
            }
          }
        }
      }
    }
    for (let k = 0; !spawn && k < 400; k += 1) {
      const [x, y] = [Math.cos(k * 2.4) * k * 1.2, Math.sin(k * 2.4) * k * 1.2];
      if (free(x, y) && this.slope(x, y) > (k < 200 ? 0.97 : 0.8)) {
        spawn = { x, y, deg: 90 };
      }
    }
    spawn = spawn || { x: 0, y: 0, deg: 90 };
    spawn.raft = this.wet(spawn.x, spawn.y);
    if (to && seen(spawn.x, spawn.y)) {
      spawn.deg = Math.atan2(to[1] - spawn.y, to[0] - spawn.x) / RAD;
    }
    this.sea = this.node(Math.round(spawn.x / CELL), Math.round(spawn.y / CELL));
    this.spawn = spawn;
    return spawn;
  }

  /* How low the snow comes, over the sea. */
  snow(x, y) {
    const at = this.where(x, y);
    /* everybody's picture of Fuji has its white cap */
    if (Math.hypot(at[0] - 35.3625, at[1] - 138.731) < 0.12) {
      return 3150;
    }
    return climateOf(at) === 'ice' ? -1000 : snowLine(at[0], this.sea);
  }
}

/* Is a point on a line as wide as it is, and `by` more? */
function near(w, x, y, by = 1.6) {
  const r2 = (w.w / 2 + by) ** 2;
  for (let i = 0; i + 1 < w.line.length; i += 1) {
    const [p, q] = [w.line[i], w.line[i + 1]];
    const l2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / l2));
    if ((p[0] + (q[0] - p[0]) * t - x) ** 2 + (p[1] + (q[1] - p[1]) * t - y) ** 2 < r2) {
      return true;
    }
  }
  return false;
}
