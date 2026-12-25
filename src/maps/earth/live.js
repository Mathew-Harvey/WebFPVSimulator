/*
 * live.js: any place on Earth, read from open map data as it is asked for.
 *
 * OpenFreeMap serves OpenStreetMap as vector tiles, two kilometres to a
 * side, to any page and with no key. This reads one (they are protocol
 * buffers), and holds the plan geometry the world is cut with (./world.js);
 * ./builder.js fetches them.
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

export const CREDIT = '© OpenStreetMap contributors, OpenMapTiles, OpenFreeMap, Overture Maps, Mapterhorn, Meta and WRI';

export const Z = 14;

const RAD = Math.PI / 180;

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

/* ?at=lat,lon&place=name, and &look=lat,lon for what to face, or null. */
export function askedFor(search) {
  const q = new URLSearchParams(search || '');
  const [lat, lon] = (q.get('at') || '').split(',').map(Number);
  if (!q.get('at') || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 84 || Math.abs(lon) > 180) {
    return null;
  }
  const look = (q.get('look') || '').split(',').map(Number);
  return { lat, lon, look: look.length === 2 && look.every(Number.isFinite) ? look : null, name: (q.get('place') || 'Somewhere on Earth').slice(0, 60) };
}
