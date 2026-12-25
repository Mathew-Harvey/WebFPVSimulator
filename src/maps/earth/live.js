/*
 * live.js: any place on Earth, read from open map data as it is asked for.
 *
 * OpenFreeMap serves OpenStreetMap as vector tiles, two kilometres to a
 * side, to any page and with no key. This fetches the one to four under a
 * point, reads them (they are protocol buffers, and the reader is the first
 * half of this file), and returns a place in the shape the place files
 * have (./places/), so ./plan.js builds it as it builds High Street.
 *
 * What the data knows is true: footprints, streets, water, green, and the
 * heights somebody has mapped. What it does not know (fronts, trees, lamps)
 * is dealt by a seed, so a place is the same place every time.
 *
 * Credit is owed on screen wherever this is flown: CREDIT, below.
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

import { settle } from './yards.js';
import { regionOf } from './books.js';
import { seeded } from './styles.js';
import { Land, landAt } from './land.js';

export const CREDIT = '© OpenStreetMap contributors, OpenMapTiles, OpenFreeMap, Mapterhorn';
const SOURCE = 'https://tiles.openfreemap.org/planet';
export const Z = 14;
const AROUND = 40075016.686;
const RAD = Math.PI / 180;

/* How far from the middle buildings stand, and streets run. */
export const REACH = 330;
const STREETS = 640;
/* The nearest this many are drawn whole, with a solid for every ledge. */
const WHOLE = 230;
const MOST = 900;

/* THE READER. A tile is layers of features; a feature is tags and a line of
 * moves on a square grid. */
class Bytes {
  constructor(b) {
    this.b = b;
    this.p = 0;
    this.end = b.length;
  }

  int() {
    let v = 0;
    let m = 1;
    for (;;) {
      const c = this.b[this.p];
      this.p += 1;
      v += (c & 127) * m;
      if (c < 128) {
        return v;
      }
      m *= 128;
    }
  }

  part() {
    const n = this.int();
    const r = new Bytes(this.b.subarray(this.p, this.p + n));
    this.p += n;
    return r;
  }

  /* fn(field) reads what it wants and returns true, or this steps over it */
  each(fn) {
    while (this.p < this.end) {
      const k = this.int();
      const wire = k & 7;
      if (!fn(Math.floor(k / 8), wire)) {
        if (wire === 0) {
          this.int();
        } else if (wire === 2) {
          this.part();
        } else {
          this.p += wire === 1 ? 8 : 4;
        }
      }
    }
  }
}

const text = new TextDecoder();
function valueOf(r) {
  let v = null;
  r.each((f, wire) => {
    if (f === 1) {
      v = text.decode(r.part().b);
    } else if (f === 2 || f === 3) {
      const at = new DataView(r.b.buffer, r.b.byteOffset + r.p);
      v = f === 2 ? at.getFloat32(0, true) : at.getFloat64(0, true);
      r.p += f === 2 ? 4 : 8;
    } else if (wire === 0) {
      const n = r.int();
      v = f === 6 ? (n % 2 ? -(n + 1) / 2 : n / 2) : f === 7 ? n > 0 : n;
    } else {
      return false;
    }
    return true;
  });
  return v;
}

const un = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);

/* { layer: [{ id, type, tags, lines: [[x, y], ...] }] }, 0 to 1 over the tile. */
export function readTile(bytes, want) {
  const out = {};
  const tile = new Bytes(bytes);
  tile.each((f) => {
    if (f !== 3) {
      return false;
    }
    const L = tile.part();
    let name = '';
    let extent = 4096;
    const keys = [];
    const values = [];
    const raw = [];
    L.each((k) => {
      if (k === 1) name = text.decode(L.part().b);
      else if (k === 2) raw.push(L.part());
      else if (k === 3) keys.push(text.decode(L.part().b));
      else if (k === 4) values.push(valueOf(L.part()));
      else if (k === 5) extent = L.int();
      else return false;
      return true;
    });
    if (!want.includes(name)) {
      return true;
    }
    out[name] = raw.map((r) => {
      const o = { id: 0, type: 0, tags: {}, lines: [] };
      r.each((k) => {
        if (k === 1) {
          o.id = r.int();
        } else if (k === 3) {
          o.type = r.int();
        } else if (k === 2) {
          const t = r.part();
          while (t.p < t.end) {
            const key = keys[t.int()];
            o.tags[key] = values[t.int()];
          }
        } else if (k === 4) {
          const g = r.part();
          let x = 0;
          let y = 0;
          let line = null;
          while (g.p < g.end) {
            const c = g.int();
            const n = c >> 3;
            if ((c & 7) === 7) {
              continue;
            }
            for (let i = 0; i < n; i += 1) {
              x += un(g.int());
              y += un(g.int());
              if ((c & 7) === 1) {
                line = [];
                o.lines.push(line);
              }
              line.push([x / extent, y / extent]);
            }
          }
        } else {
          return false;
        }
        return true;
      });
      return o;
    });
    return true;
  });
  return out;
}

export const area2 = (p) => p.reduce((t, a, i) => {
  const b = p[(i + 1) % p.length];
  return t + a[0] * b[1] - b[0] * a[1];
}, 0);

/* A ring without its doubled points and without its needless ones. */
export function tidy(ring) {
  let p = ring.filter((a, i) => {
    const b = ring[(i + 1) % ring.length];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.45;
  });
  for (let again = true; again && p.length > 4;) {
    again = false;
    for (let i = 0; i < p.length; i += 1) {
      const a = p[(i + p.length - 1) % p.length];
      const b = p[i];
      const c = p[(i + 1) % p.length];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      if (Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / l < 0.3) {
        p = p.filter((_, k) => k !== i);
        again = true;
        break;
      }
    }
  }
  return p;
}

/* The way most walls run, in degrees, 0 to 90: the place is turned by it,
 * so its walls lie on the axes and a solid box fits them. */
export function grain(rings) {
  const bins = new Float64Array(90);
  for (const r of rings) {
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD;
      bins[Math.floor((((d % 90) + 90) % 90)) % 90] += l;
    });
  }
  let best = 0;
  let most = -1;
  for (let i = 0; i < 90; i += 1) {
    const v = bins[i] + 0.7 * (bins[(i + 1) % 90] + bins[(i + 89) % 90]);
    if (v > most) {
      [most, best] = [v, i];
    }
  }
  return best + 0.5;
}

/* A courtyard smaller than this, in square metres, is a light well and is
 * roofed over: a quad could get in and not out. */
export const COURT = 14;

export const WIDE = { motorway: 15, trunk: 14, primary: 12, secondary: 10, tertiary: 8.5, minor: 6.5, service: 3.6, track: 3, busway: 7, raceway: 11 };

/* A line as a run of quads `w` wide, joined at its bends. */
export function ribbon(line, w) {
  const n = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l * (w / 2), (b[0] - a[0]) / l * (w / 2)];
  });
  const out = [];
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [a, b, na, nb] = [line[i], line[i + 1], n[i], n[i + 1]];
    out.push([[a[0] - na[0], a[1] - na[1]], [b[0] - nb[0], b[1] - nb[1]], [b[0] + nb[0], b[1] + nb[1]], [a[0] + na[0], a[1] + na[1]]]);
  }
  return out;
}

export const inRing = (ring, x, y) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [a, b] = [ring[i], ring[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) {
      c = !c;
    }
  }
  return c;
};

/* The part of a ring inside a square of half side r (Sutherland, Hodgman). */
function clip(ring, r) {
  let p = ring;
  for (const [k, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const q = [];
    for (let i = 0; i < p.length; i += 1) {
      const a = p[i];
      const b = p[(i + 1) % p.length];
      const da = r - s * a[k];
      const db = r - s * b[k];
      if (da >= 0) {
        q.push(a);
      }
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    p = q;
  }
  return p;
}

/* The place, from tiles already read: [{ x, y, layers }], and the height of
 * its ground if it is known, { near, far } of ./land.js. Pure. */
export function placeFrom(lat, lon, name, tiles, tall = null) {
  const n = 2 ** Z;
  const X = ((lon + 180) / 360) * n;
  const Y = ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * n;
  const m = (AROUND * Math.cos(lat * RAD)) / n;
  const flatOut = (t, line) => line.map(([x, y]) => [(t.x + x - X) * m, (Y - t.y - y) * m]);
  const seen = new Map();
  for (const t of tiles) {
    (t.layers.building || []).forEach((f, i) => {
      if (f.tags.hide_3d || f.type !== 3) {
        return;
      }
      const top = f.tags.render_height || 0;
      const low = f.tags.render_min_height || 0;
      let into = null;
      f.lines.forEach((l, k) => {
        /* y runs down in a tile, so an outline is the one way round and a
         * courtyard the other */
        const p = flatOut(t, l);
        if (area2(p) >= 0) {
          if (into && area2(p) > 2 * COURT) {
            into.holes.push(p.reverse());
          }
          return;
        }
        into = null;
        if (top - low < 0.8 || top <= 0) {
          return;
        }
        const mid = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
        const d = Math.hypot(...mid);
        if (d > REACH) {
          return;
        }
        const id = `o${f.id || `${t.x}.${t.y}.${i}`}.${k}`;
        const was = seen.get(id);
        if (!was || Math.abs(area2(p)) > Math.abs(area2(was.p))) {
          into = { id, p: p.reverse(), holes: [], d, h: top, low: low > 1.5 ? low : 0, tint: f.tags.colour || '' };
          seen.set(id, into);
        }
      });
    });
  }
  let found = [...seen.values()].filter((b) => Math.abs(area2(b.p)) > (b.low ? 3 : 24)).sort((a, b) => a.d - b.d).slice(0, MOST);
  const turn = found.length ? grain(found.map((b) => b.p)) : 0;
  const [c, s] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
  const site = ([x, y]) => [Math.round((x * c + y * s) * 100) / 100, Math.round((y * c - x * s) * 100) / 100];
  found = found.map((b) => ({ ...b, p: tidy(b.p.map(site)), holes: b.holes.map((q) => tidy(q.map(site))).filter((q) => q.length > 2) })).filter((b) => b.p.length > 2);
  found.forEach((b) => {
    /* five metres to the digit is the tile's way of saying nobody knows */
    b.h = b.h === 5 && !b.low ? 0 : b.h;
    delete b.d;
  });
  const within = (l, r) => l.some(([x, y]) => Math.abs(x) < r && Math.abs(y) < r);

  const ways = [];
  const paths = [];
  const rails = [];
  for (const t of tiles) {
    for (const f of t.layers.transportation || []) {
      if (f.type !== 2 || f.tags.brunnel === 'tunnel') {
        continue;
      }
      for (const l of f.lines) {
        const line = flatOut(t, l).map(site);
        if (!within(line, STREETS)) {
          continue;
        }
        const cls = f.tags.class;
        const w = WIDE[cls];
        if (w) {
          ways.push({ w: f.tags.ramp ? 6 : w, cls, line });
        } else if (cls === 'path') {
          paths.push({ w: f.tags.subclass === 'pedestrian' ? 6 : 2, line });
        } else if (cls === 'rail' || cls === 'transit') {
          rails.push({ w: 3, line });
        }
      }
    }
  }
  const fields = (layer, pick) => {
    const out = [];
    for (const t of tiles) {
      for (const f of t.layers[layer] || []) {
        const kind = f.type === 3 && pick(f.tags);
        if (!kind) {
          continue;
        }
        let rings = null;
        for (const l of f.lines) {
          const p = flatOut(t, l);
          const outer = area2(p) < 0;
          const q = clip(p.map(site), STREETS);
          if (outer) {
            rings = q.length > 2 ? [q] : null;
            if (rings) {
              out.push({ kind, rings });
            }
          } else if (rings && q.length > 2) {
            rings.push(q);
          }
        }
      }
    }
    return out;
  };
  const water = fields('water', (t) => t.brunnel !== 'tunnel' && 'water').map((f) => f.rings);
  const green = [
    ...fields('landcover', (t) => ({ wood: 'wood', grass: 'grass', farmland: 'farm', sand: 'sand', wetland: 'grass', ice: 'ice', rock: 'rock' })[t.class]),
    ...fields('landuse', (t) => ({ cemetery: 'grass', pitch: 'grass', playground: 'grass', stadium: 'grass' })[t.class]),
    ...fields('park', () => 'grass'),
  ];

  /* the houses nobody has mapped, and what is round them */
  const seed = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  const zones = (names) => {
    const out = [];
    for (const t of tiles) {
      for (const f of t.layers.landuse || []) {
        if (f.type === 3 && names.includes(f.tags.class)) {
          out.push(...f.lines.map((l) => flatOut(t, l)).filter((q) => area2(q) < 0).map((q) => clip(q.map(site), STREETS)).filter((q) => q.length > 2));
        }
      }
    }
    return out;
  };
  const yard = settle({
    region: regionOf([lat, lon]), seed, ways, paths, rails, buildings: found, water, green, lived: zones(['residential', 'suburb', 'neighbourhood']), works: zones(['industrial']), reach: REACH, most: MOST - found.length, ribbon,
  });
  found = [...found, ...yard.houses].map((b) => [Math.hypot(...b.p[0]), b]).sort((a, b) => a[0] - b[0]).map((b) => b[1]);
  found.forEach((b, i) => {
    b.far = i >= WHOLE;
  });

  /* the ground, turned as the place is; none where it is as good as flat */
  let land = tall && new Land((x, y) => tall.near(x * c - y * s, x * s + y * c));
  const range = land ? land.range : 0;
  const sea = land ? land.near.at(0, 0) : 0;
  land = land && !land.flat ? land : null;

  /* THE START: on the nearest open bit of street, looking along it. */
  const boxes = found.map((b) => [Math.min(...b.p.map((q) => q[0])) - 2, Math.min(...b.p.map((q) => q[1])) - 2, Math.max(...b.p.map((q) => q[0])) + 2, Math.max(...b.p.map((q) => q[1])) + 2]);
  const free = (x, y) => !boxes.some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]) && !water.some((r) => inRing(r[0], x, y));
  let spawn = null;
  let least = Infinity;
  for (const w of [...ways, ...paths]) {
    for (let i = 0; i + 1 < w.line.length; i += 1) {
      const [a, b] = [w.line[i], w.line[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 6) {
        continue;
      }
      for (let k = 3; k < l - 2; k += 4) {
        const x = a[0] + ((b[0] - a[0]) * k) / l;
        const y = a[1] + ((b[1] - a[1]) * k) / l;
        const steep = land ? 1 - land.near.up(x, y)[1] : 0;
        const cost = Math.hypot(x, y) + (w.w < 5 ? 40 : 0) + (l < 30 ? 15 : 0) + steep * 4000;
        if (cost < least && Math.abs(x) < 180 && Math.abs(y) < 180 && free(x, y)) {
          least = cost;
          const back = (b[0] - a[0]) * x + (b[1] - a[1]) * y > 0 ? 180 : 0;
          spawn = { x, y, deg: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD + back };
        }
      }
    }
  }
  spawn = spawn || { x: 0, y: 0, deg: 0 };
  if (land) {
    land.settle(spawn, (x, y) => water.some((r) => inRing(r[0], x, y)));
  }

  /* ZEBRAS where a footway crosses a road. */
  const zebras = [];
  for (const f of paths) {
    for (let i = 0; i + 1 < f.line.length && zebras.length < 160; i += 1) {
      const [p, q] = [f.line[i], f.line[i + 1]];
      if (Math.abs(p[0]) > REACH || Math.abs(p[1]) > REACH) {
        continue;
      }
      for (const w of ways) {
        for (let k = 0; w.w >= 6.5 && k + 1 < w.line.length; k += 1) {
          const [a, b] = [w.line[k], w.line[k + 1]];
          const [ux, uy, vx, vy] = [q[0] - p[0], q[1] - p[1], b[0] - a[0], b[1] - a[1]];
          const det = ux * vy - uy * vx;
          const long = Math.hypot(ux, uy) * Math.hypot(vx, vy);
          if (Math.abs(det) < long * 0.5 || !long) {
            continue;
          }
          const t = ((a[0] - p[0]) * vy - (a[1] - p[1]) * vx) / det;
          const v = ((a[0] - p[0]) * uy - (a[1] - p[1]) * ux) / det;
          if (t >= 0 && t <= 1 && v >= 0 && v <= 1) {
            const l = Math.hypot(vx, vy);
            const at = [p[0] + ux * t, p[1] + uy * t];
            if (!zebras.some((z) => Math.hypot(z.x - at[0], z.y - at[1]) < 5)) {
              zebras.push({ x: at[0], y: at[1], along: [vx / l, vy / l], w: w.w });
            }
          }
        }
      }
    }
  }

  /* TREES in the green and down the streets, lamps on the kerb, and cars. */
  const trees = yard.trees.filter((q) => free(...q) && Math.hypot(q[0] - spawn.x, q[1] - spawn.y) > 9).slice(0, 110);
  const open = (x, y) => free(x, y) && !ways.some((w) => w.line.some((p, i) => {
    const q = w.line[i + 1];
    if (!q) {
      return false;
    }
    const l2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / l2));
    return Math.hypot(p[0] + (q[0] - p[0]) * t - x, p[1] + (q[1] - p[1]) * t - y) < w.w / 2 + 1;
  }));
  const clearOfStart = (x, y) => Math.hypot(x - spawn.x, y - spawn.y) > 9;
  for (let i = 0; i < 1100 && trees.length < 190; i += 1) {
    const x = (seeded(seed, i) - 0.5) * 2 * 300;
    const y = (seeded(seed, i + 5000) - 0.5) * 2 * 300;
    const g = green.find((f) => inRing(f.rings[0], x, y));
    if (g && (g.kind === 'wood' || (g.kind === 'grass' && seeded(seed, i + 9000) < 0.35)) && clearOfStart(x, y) && open(x, y)) {
      trees.push([x, y]);
    }
  }
  const lamps = [];
  const cars = yard.cars.filter((c) => Math.hypot(c.x - spawn.x, c.y - spawn.y) < 170 && Math.hypot(c.x - spawn.x, c.y - spawn.y) > 9).slice(0, 14);
  const near = ways.filter((w) => w.w >= 6 && w.cls !== 'motorway' && w.cls !== 'trunk').map((w, i) => ({ ...w, i }));
  for (const w of near) {
    let run = seeded(seed, w.i + 77) * 14;
    for (let i = 0; i + 1 < w.line.length; i += 1) {
      const [a, b] = [w.line[i], w.line[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)];
      for (; run < l; run += 13) {
        const side = seeded(seed, w.i * 31 + i * 7 + Math.round(run)) < 0.5 ? 1 : -1;
        const spot = (o) => [a[0] + d[0] * run - d[1] * side * o, a[1] + d[1] * run + d[0] * side * o];
        const what = seeded(seed, w.i * 131 + i * 17 + Math.round(run * 3));
        const k = spot(w.w / 2 + 1.5);
        if (Math.hypot(...k) > 290 || !clearOfStart(...k)) {
          continue;
        }
        if (what < 0.3 && trees.length < 260 && open(...k)) {
          trees.push(k);
        } else if (what < 0.5 && lamps.length < 60 && open(...k)) {
          lamps.push(k);
        } else if (what > 0.8 && w.w > 6 && cars.length < 26) {
          const q = spot(w.w / 2 - 1.1);
          if (Math.abs(q[0]) < 200 && Math.abs(q[1]) < 200 && free(...q)) {
            cars.push({ x: q[0], y: q[1], deg: Math.atan2(d[1], d[0]) / RAD });
          }
        }
      }
      run -= l;
    }
  }
  return {
    id: 'live', live: true, name, at: [lat, lon], turn, radius: REACH, credit: CREDIT, buildings: found, spawn, land, range, sea: land ? land.sea : sea,
    horizon: tall && tall.far ? tall : null,
    fences: yard.fences, sheds: yard.sheds, pools: yard.pools, ways, paths, rails, water, green, trees, lamps, cars, zebras,
    road: ways.filter((w) => w.w >= 5).flatMap((w) => ribbon(w.line, w.w).map((q) => [q])), grass: [], streets: [],
  };
}

const LAYERS = ['building', 'transportation', 'water', 'landcover', 'landuse', 'park'];

/* Fetch the place. Throws in words a pilot can read. */
export async function livePlace(lat, lon, name) {
  const ask = async (url) => {
    const r = await fetch(url);
    if (!r.ok) {
      throw new Error(`the map service answered ${r.status}`);
    }
    return r;
  };
  const { tiles: [shape] } = await (await ask(SOURCE)).json();
  const n = 2 ** Z;
  const X = ((lon + 180) / 360) * n;
  const Y = ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * n;
  const r = STREETS / ((AROUND * Math.cos(lat * RAD)) / n);
  const jobs = [];
  const ground = landAt(lat, lon);
  for (let x = Math.floor(X - r); x <= Math.floor(X + r); x += 1) {
    for (let y = Math.floor(Y - r); y <= Math.floor(Y + r); y += 1) {
      const url = shape.replace('{z}', Z).replace('{x}', ((x % n) + n) % n).replace('{y}', y);
      jobs.push(ask(url).then((a) => a.arrayBuffer()).then((b) => ({ x, y, layers: readTile(new Uint8Array(b), LAYERS) })));
    }
  }
  return placeFrom(lat, lon, name, await Promise.all(jobs), await ground);
}

/* ?at=lat,lon&place=name, or null. */
export function askedFor(search) {
  const q = new URLSearchParams(search || '');
  const [lat, lon] = (q.get('at') || '').split(',').map(Number);
  if (!q.get('at') || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 84 || Math.abs(lon) > 180) {
    return null;
  }
  return { lat, lon, name: (q.get('place') || 'Somewhere on Earth').slice(0, 60) };
}
