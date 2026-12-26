/*
 * rises.js: how high a city stands where nobody has written it down.
 *
 * The street map has the outline of a tower long before it has its height,
 * and in most of the world's cities it never gets one: Medellin was a suburb
 * of two floors. The European Commission's Global Human Settlement Layer has
 * the mean height of the buildings in every ninety metres of the Earth,
 * worked out from the radar heights of 2000 and pictures since (GHS-BUILT-H
 * R2023A, JRC, CC BY 4.0: NOTICE). It is no use for one house and right for a
 * street of them, which is what World.risen asks of it.
 *
 * It is one BigTIFF of 6 GB that answers for any piece of itself. A piece is
 * 512 samples a side, some 50 km, and a hundred to seven hundred kilobytes,
 * so a flight asks once. Where the lists of pieces are is written here and
 * not read from the file, whose own header is as good as fixed: it is a
 * dated release. Nothing here may stop a flight: what does not come is null.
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

const FILE = 'https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-built-h-anbh/r2023a/4326/3asec/2018/GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_4326_3ss_V1_0.tif';
const PATIENCE = 20000;
/* the corner it starts at, west and north, and samples to a degree */
const [WEST, NORTH, TO] = [-180.00041593133, 89.09208317767352, 1200];
const SIDE = 512;
const ACROSS = 844;
const [ROWS, COLS] = [213822, 432002];
/* the two lists, eight bytes to a place and four to a length */
const [PLACES, SIZES] = [4416, 2826752];

const part = async (from, size) => {
  const r = await fetch(FILE, { headers: { range: `bytes=${from}-${from + size - 1}` }, signal: AbortSignal.timeout(PATIENCE) });
  if (r.status !== 206) {
    /* the whole of it is on its way: let go of it */
    r.body?.cancel();
    throw new Error(`the heights of cities answered ${r.status}`);
  }
  return r.arrayBuffer();
};

/* Where a place is in the file: samples from its corner, whole and part. */
export const sampleOf = (lat, lon) => [(lon - WEST) * TO, (NORTH - lat) * TO];

const pieces = new Map();
/* One piece, in thirds of a metre: the sea's are all nought. */
function piece(i, j) {
  const k = j * ACROSS + i;
  if (!pieces.has(k)) {
    if (pieces.size > 5) {
      pieces.delete(pieces.keys().next().value);
    }
    const job = (async () => {
      const [a, b] = await Promise.all([part(PLACES + k * 8, 8), part(SIZES + k * 4, 4)]);
      const [at, size] = [Number(new DataView(a).getBigUint64(0, true)), new DataView(b).getUint32(0, true)];
      if (!size) {
        return new Uint8Array(SIDE * SIDE);
      }
      const zip = new Blob([await part(at, size)]).stream().pipeThrough(new DecompressionStream('deflate'));
      const v = new Float32Array(await new Response(zip).arrayBuffer());
      return Uint8Array.from(v, (h) => (h > 0 ? Math.min(255, h * 3) : 0));
    })();
    pieces.set(k, job);
    job.catch(() => pieces.delete(k));
  }
  return pieces.get(k);
}

/* The heights round a box of the Earth, [south, west, north, east], as a
 * question: (lat, lon) to metres, between the samples. */
export async function rises([south, west, north, east]) {
  const [x0, y0] = sampleOf(north, west).map((v) => Math.max(0, Math.floor(v - 1.5)));
  const [x1, y1] = [Math.min(COLS - 1, Math.ceil(sampleOf(south, east)[0] + 1.5)), Math.min(ROWS - 1, Math.ceil(sampleOf(south, east)[1] + 1.5))];
  const w = x1 - x0 + 1;
  if (w < 2 || y1 <= y0) {
    return null;
  }
  const grid = new Uint8Array(w * (y1 - y0 + 1));
  const jobs = [];
  for (let i = Math.floor(x0 / SIDE); i <= Math.floor(x1 / SIDE); i += 1) {
    for (let j = Math.floor(y0 / SIDE); j <= Math.floor(y1 / SIDE); j += 1) {
      jobs.push(piece(i, j).then((v) => {
        for (let y = Math.max(y0, j * SIDE); y <= Math.min(y1, j * SIDE + SIDE - 1); y += 1) {
          for (let x = Math.max(x0, i * SIDE); x <= Math.min(x1, i * SIDE + SIDE - 1); x += 1) {
            grid[(y - y0) * w + x - x0] = v[(y - j * SIDE) * SIDE + x - i * SIDE];
          }
        }
      }));
    }
  }
  await Promise.all(jobs);
  return riseOf(grid, w, x0, y0);
}

export function riseOf(grid, w, x0, y0) {
  if (!grid.some((v) => v)) {
    return null;
  }
  const rows = grid.length / w;
  return (lat, lon) => {
    const [x, y] = sampleOf(lat, lon);
    /* a sample is the middle of its square */
    const u = Math.max(0, Math.min(w - 1.001, x - x0 - 0.5));
    const v = Math.max(0, Math.min(rows - 1.001, y - y0 - 0.5));
    const k = Math.floor(v) * w + Math.floor(u);
    const [f, g] = [u % 1, v % 1];
    return ((grid[k] * (1 - f) + grid[k + 1] * f) * (1 - g) + (grid[k + w] * (1 - f) + grid[k + w + 1] * f) * g) / 3;
  };
}
