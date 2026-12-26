/*
 * towns.js: every town on the globe, a square at a time.
 *
 * scripts/world-towns.py writes the files: big.json has the largest towns in
 * the world and the names of the squares, and each ten degree square has all
 * of its own. Nothing is fetched until the globe page asks. A square that is
 * here answers for its ground, and the big list answers for the rest. names/
 * has them all again by their first two letters, for typing. The list is
 * GeoNames' (CC BY 4.0).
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

const FROM = new URL('../../assets/towns/', import.meta.url);
const RAD = Math.PI / 180;
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* the first two letters, as scripts/world-towns.py names its files */
const lettersOf = (words) => plain(words.trim()).slice(0, 2).padEnd(2).replace(/[^a-z]/g, '_');
const squareOf = (lat, lon) => `${Math.min(17, Math.floor((lat + 90) / 10))}_${Math.floor(((((lon + 180) % 360) + 360) % 360) / 10)}`;

async function read(name) {
  const r = await fetch(new URL(`${name}.json`, FROM));
  if (!r.ok) {
    throw new Error(`towns ${name}: ${r.status}`);
  }
  return r.json();
}

function unpack(data, lat, lon) {
  const out = [];
  const t = data.towns;
  for (let i = 0; i < t.length; i += 5) {
    out.push({ name: t[i], where: data.where[t[i + 1]], lat: lat + t[i + 2] / 1000, lon: lon + t[i + 3] / 1000, size: t[i + 4] });
  }
  return out;
}

export class Towns {
  constructor() {
    this.squares = new Map();
    this.big = [];
    this.known = null;
    this.asked = new Map();
    this.names = new Map();
  }

  /* Every town whose name starts as `words` does. Two letters that start no
   * town have no file, which is an answer too. */
  called(words) {
    const k = lettersOf(words);
    return this.once(`names/${k}`, async () => {
      this.names.set(k, await read(`names/${k}`).then((d) => unpack(d, 0, 0), (err) => {
        if (/404/.test(err.message)) {
          return [];
        }
        throw err;
      }));
    });
  }

  /* One file, once. A failure is forgotten, so the next look asks again. */
  once(key, make) {
    if (!this.asked.has(key)) {
      this.asked.set(key, make().then(() => true, () => {
        this.asked.delete(key);
        return false;
      }));
    }
    return this.asked.get(key);
  }

  world() {
    return this.once('big', async () => {
      const data = await read('big');
      this.big = unpack(data, 0, 0);
      this.known = new Set(data.squares);
    });
  }

  /* Every town of the squares within `reach` degrees of a place. */
  async around(lat, lon, reach) {
    if (!await this.world()) {
      return false;
    }
    const wide = Math.min(60, reach / Math.max(0.2, Math.cos(lat * RAD)));
    const keys = new Set();
    for (const a of [-1, 0, 1]) {
      for (const b of [-1, 0, 1]) {
        keys.add(squareOf(Math.max(-90, Math.min(89.9, lat + a * reach)), lon + b * wide));
      }
    }
    const all = await Promise.all([...keys].filter((k) => this.known.has(k)).map((k) => this.once(k, async () => {
      const [a, b] = k.split('_').map(Number);
      this.squares.set(k, unpack(await read(k), a * 10 - 90, b * 10 - 180));
    })));
    return all.every(Boolean);
  }

  /* Every town that is here, each once. */
  * here() {
    for (const t of this.big) {
      if (!this.squares.has(squareOf(t.lat, t.lon))) {
        yield t;
      }
    }
    for (const list of this.squares.values()) {
      yield* list;
    }
  }

  /* The nearest few to a place, with how far each is in kilometres. */
  nearest(lat, lon, many) {
    const c = Math.cos(lat * RAD);
    const out = [];
    for (const t of this.here()) {
      const away = Math.hypot(t.lat - lat, ((((t.lon - lon) % 360) + 540) % 360 - 180) * c) * 111.2;
      if (out.length < many || away < out[out.length - 1].away) {
        out.push({ ...t, away });
        out.sort((a, b) => a.away - b.away);
        out.length = Math.min(out.length, many);
      }
    }
    return out;
  }

  /* By name: those that start with it first, the largest of them first. */
  find(words, many) {
    const [q, ...rest] = plain(words).split(',').map((w) => w.trim());
    const hits = [];
    for (const t of q ? this.names.get(lettersOf(q)) || this.here() : []) {
      t.plain ||= plain(t.name);
      const at = t.plain.indexOf(q);
      if ((at === 0 || (at > 0 && t.plain[at - 1] === ' ')) && rest.every((w) => plain(t.where).includes(w))) {
        hits.push([t.size + (t.plain === q ? 2 : 0) + (at ? 0 : 3), t]);
      }
    }
    return hits.sort((a, b) => b[0] - a[0]).slice(0, many).map(([, t]) => t);
  }
}
