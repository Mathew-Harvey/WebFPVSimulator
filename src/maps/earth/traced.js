/*
 * traced.js: the houses nobody has mapped by hand, as they were traced from
 * pictures taken from the air.
 *
 * The street map is drawn by people, and most of the world's suburbs have
 * their streets on it and not their houses. Overture Maps publishes one open
 * set of outlines that adds those Microsoft and Google traced from aerial and
 * satellite pictures, many with a height (ODbL, and CC BY 4.0 for Google's:
 * NOTICE). It is one file of 180 GB that answers for any piece of itself, so
 * a square costs its own few hundred kilobytes, and only the squares whose
 * streets have gaps ask (World.bare).
 *
 * The file is a PMTiles v3 archive: a root directory in its first 16 kB,
 * leaf directories after it, tiles numbered along a Hilbert curve. Nothing
 * here may stop a flight: whatever does not come, or not in time, is null,
 * and the square is settled with made up houses as it was before.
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

import { readTile } from './live.js';

/* The newest releases only are kept, so which there are is asked first. */
const LIST = 'https://stac.overturemaps.org/catalog.json';
const FILE = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/RELEASE/buildings.pmtiles';
const ZOOM = 14;
/* No square waits this long for its houses: they are put in when they come. */
const PATIENCE = 20000;

const part = async (url, from, size) => {
  const r = await fetch(url, { headers: { range: `bytes=${from}-${from + size - 1}` }, signal: AbortSignal.timeout(PATIENCE) });
  if (r.status !== 206) {
    /* the whole of it is on its way: let go of it */
    r.body?.cancel();
    throw new Error(`the houses answered ${r.status}`);
  }
  return r.arrayBuffer();
};

const unzip = async (buffer) => new Uint8Array(await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());

/* A directory: tile numbers, runs, lengths and offsets, each in its column. */
export function directory(bytes) {
  let p = 0;
  const int = () => {
    let v = 0;
    let m = 1;
    let c;
    do {
      c = bytes[p];
      p += 1;
      v += (c & 127) * m;
      m *= 128;
    } while (c > 127);
    return v;
  };
  const n = int();
  const [id, run, size, at] = [0, 1, 2, 3].map(() => new Float64Array(n));
  for (let i = 0; i < n; i += 1) {
    id[i] = int() + (i ? id[i - 1] : 0);
  }
  for (let i = 0; i < n; i += 1) {
    run[i] = int();
  }
  for (let i = 0; i < n; i += 1) {
    size[i] = int();
  }
  for (let i = 0; i < n; i += 1) {
    const v = int();
    at[i] = v ? v - 1 : at[i - 1] + size[i - 1];
  }
  return { id, run, size, at };
}

/* Where a tile comes along the curve that numbers them all. */
export function number(z, x, y) {
  let v = (4 ** z - 1) / 3;
  for (let s = 2 ** (z - 1); s >= 1; s /= 2) {
    const right = (x & s) > 0 ? 1 : 0;
    const down = (y & s) > 0 ? 1 : 0;
    v += s * s * ((3 * right) ^ down);
    if (!down) {
      if (right) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      [x, y] = [y, x];
    }
  }
  return v;
}

/* The entry a tile is under, or -1: the last that starts at or before it. */
export function entry(d, v) {
  let [a, b] = [0, d.id.length];
  while (a < b) {
    const m = (a + b) >> 1;
    if (d.id[m] <= v) {
      a = m + 1;
    } else {
      b = m;
    }
  }
  return a - 1;
}

let archive = null;
/* Open the newest file there is. A failure is not kept: the next asks. */
export function opened() {
  archive ||= (async () => {
    const r = await fetch(LIST, { signal: AbortSignal.timeout(PATIENCE) });
    const all = (await r.json()).links.filter((l) => l.rel === 'child').map((l) => l.href.split('/').at(-2)).sort().reverse();
    for (const release of all.slice(0, 2)) {
      const url = FILE.replace('RELEASE', release);
      const head = await part(url, 0, 16384).catch(() => null);
      if (head) {
        const v = new DataView(head);
        const at = (o) => Number(v.getBigUint64(o, true));
        return { url, root: directory(await unzip(head.slice(at(8), at(8) + at(16)))), leaves: at(40), tiles: at(56), kept: new Map() };
      }
    }
    throw new Error('no houses to be had');
  })().catch((e) => {
    archive = null;
    throw e;
  });
  return archive;
}

/* The outlines in a tile of the map, [{ id, tags, lines }], or null. */
export async function traced(i, j) {
  try {
    const A = await opened();
    const n = 2 ** ZOOM;
    const v = number(ZOOM, ((i % n) + n) % n, j);
    let d = A.root;
    for (let k = entry(d, v); k >= 0; k = entry(d, v)) {
      if (d.run[k]) {
        return v < d.id[k] + d.run[k] ? readTile(await unzip(await part(A.url, A.tiles + d.at[k], d.size[k])), ['building']).building || [] : [];
      }
      const from = A.leaves + d.at[k];
      if (!A.kept.has(from)) {
        A.kept.set(from, part(A.url, from, d.size[k]).then(unzip).then(directory).catch((e) => {
          A.kept.delete(from);
          throw e;
        }));
      }
      d = await A.kept.get(from);
    }
    return [];
  } catch {
    return null;
  }
}
