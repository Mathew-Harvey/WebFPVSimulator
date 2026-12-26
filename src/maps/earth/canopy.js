/*
 * canopy.js: where the trees really are.
 *
 * The street map draws woods and parks, and hardly ever a tree. Meta and the
 * World Resources Institute have measured the height of the tree canopy all
 * over the Earth, a step of about a metre, from pictures taken from above
 * (CC BY 4.0). It is kept as one big picture for each square of zoom 10,
 * laid out so that a piece can be read out of the middle of it, and this
 * reads the four pieces under one tile of the map, at a step of two pixels,
 * and finds the crowns in them: 200 KB for two kilometres each way.
 *
 * Any failure is no answer, and the trees are dealt as they were before.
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

const FILE = 'https://data.source.coop/tge-labs/meta-chm-v2/chm/';
const ZOOM = 14;
/* Nothing waits for them, so a slow line has time to bring them. */
const PATIENCE = 25000;
/* Pixels to a side: of a piece, and of a tile of the map at half size. */
const PIECE = 512;
export const SIDE = 1024;
/* The start of a picture, with its lists of where the pieces are. */
const HEAD = 98304;

const part = async (url, from, size) => {
  const r = await fetch(url, { headers: { range: `bytes=${from}-${from + size - 1}` }, signal: AbortSignal.timeout(PATIENCE) });
  if (r.status !== 206) {
    r.body?.cancel();
    throw Object.assign(new Error(`the trees answered ${r.status}`), { none: r.status === 404 });
  }
  return r.arrayBuffer();
};

/* Where the pieces of the half size picture are: { across, at, size }, each
 * a place in the file of a list of numbers. */
export function layoutOf(buffer) {
  const v = new DataView(buffer);
  const tiny = v.getUint16(0) === 0x4949;
  if (v.getUint16(2, tiny) !== 42) {
    return null;
  }
  for (let o = v.getUint32(4, tiny); o && o + 2 < v.byteLength;) {
    const n = v.getUint16(o, tiny);
    if (o + 6 + n * 12 > v.byteLength) {
      return null;
    }
    const tag = {};
    for (let k = 0; k < n; k += 1) {
      const p = o + 2 + k * 12;
      const short = v.getUint16(p + 2, tiny) === 3;
      tag[v.getUint16(p, tiny)] = short ? v.getUint16(p + 8, tiny) : v.getUint32(p + 8, tiny);
    }
    /* sixteen tiles of the map across, eight bits a height, squeezed plainly */
    if (tag[256] === SIDE * 16 && tag[258] === 8 && tag[259] === 8 && tag[322] === PIECE && (tag[317] || 1) === 1) {
      return { tiny, across: tag[256] / PIECE, at: tag[324], size: tag[325] };
    }
    o = v.getUint32(o + 2 + n * 12, tiny);
  }
  return null;
}

const books = new Map();
/* The lists of one picture. One that is not there, the open sea, is null. */
function bookOf(x, y) {
  let q = '';
  for (let k = ZOOM - 5; k >= 0; k -= 1) {
    q += ((x >> k) & 1) + 2 * ((y >> k) & 1);
  }
  if (!books.has(q)) {
    const url = `${FILE}${q}.tif`;
    books.set(q, (async () => {
      const head = await part(url, 0, HEAD);
      const l = layoutOf(head);
      if (!l) {
        return null;
      }
      const list = async (from) => {
        const bytes = l.across * l.across * 4;
        const [b, o] = from + bytes <= head.byteLength ? [head, from] : [await part(url, from, bytes), 0];
        const v = new DataView(b, o, bytes);
        return Uint32Array.from({ length: bytes / 4 }, (_, i) => v.getUint32(i * 4, l.tiny));
      };
      const [at, size] = await Promise.all([list(l.at), list(l.size)]);
      return { url, across: l.across, at, size };
    })().catch((e) => {
      if (e.none) {
        return null;
      }
      books.delete(q);
      throw e;
    }));
  }
  return books.get(q);
}

/*
 * The crowns in a square of heights, `side` pixels of `m` metres: a pixel no
 * lower than any within a crown's reach of it is the top of a tree. Three
 * numbers each: across and down as a part of the square, and its height.
 */
export function crownsOf(high, side, m) {
  const out = [];
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      const i = y * side + x;
      const h = high[i];
      if (h < 3) {
        continue;
      }
      const k = Math.max(1, Math.round((2 + h * 0.12) / m));
      let top = true;
      for (let b = Math.max(0, y - k); top && b <= Math.min(side - 1, y + k); b += 1) {
        for (let a = Math.max(0, x - k); a <= Math.min(side - 1, x + k); a += 1) {
          const o = high[b * side + a];
          /* of two the same the first has it */
          if (o > h || (o === h && b * side + a < i)) {
            top = false;
            break;
          }
        }
      }
      if (top) {
        out.push((x + 0.5) / side, (y + 0.5) / side, h);
      }
    }
  }
  return Float32Array.from(out);
}

/* The trees in a tile of the map, or null where that cannot be known. */
export async function canopy(i, j) {
  try {
    const n = 2 ** ZOOM;
    const a = ((i % n) + n) % n;
    const book = await bookOf(a >> 4, j >> 4);
    if (!book) {
      return null;
    }
    const high = new Uint8Array(SIDE * SIDE);
    const put = async (c, r, bytes) => {
      const zip = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
      const u = new Uint8Array(await new Response(zip).arrayBuffer());
      for (let y = 0; y < PIECE; y += 1) {
        high.set(u.subarray(y * PIECE, (y + 1) * PIECE), (r * PIECE + y) * SIDE + c * PIECE);
      }
    };
    await Promise.all([0, 1].map(async (r) => {
      const k = ((j & 15) * 2 + r) * book.across + (a & 15) * 2;
      const has = [0, 1].filter((c) => book.size[k + c]);
      if (!has.length) {
        return;
      }
      /* two side by side lie one after the other in the file: one question
       * for both, since a browser has only a few open to a server at once */
      const [from, to] = [Math.min(...has.map((c) => book.at[k + c])), Math.max(...has.map((c) => book.at[k + c] + book.size[k + c]))];
      const near = to - from < book.size[k] + book.size[k + 1] + 4096;
      const both = near ? await part(book.url, from, to - from) : null;
      await Promise.all(has.map(async (c) => {
        const [o, l] = [book.at[k + c], book.size[k + c]];
        await put(c, r, both ? both.slice(o - from, o - from + l) : await part(book.url, o, l));
      }));
    }));
    const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + 0.5)) / n)));
    return crownsOf(high, SIDE, (40075017 / n / SIDE) * Math.cos(lat));
  } catch {
    return null;
  }
}
