/*
 * frame.js: the North Pole Workshop's plot, its chunks and its builder.
 *
 * THE BUILDER IS HYOURA ISLAND'S (../arctic/frame.js), the world frame
 * Isle that writes parts (drawn and solid from the same six numbers) and
 * the shapes only drawn, with one thing added: `chunk`. Everything written
 * while it is set is filed under that chunk rather than the ground cell it
 * stands in, which is how the toy hall's inside is one cell of its own and
 * can be left out of the frame when the camera cannot see in.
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

import { Isle, rng } from '../arctic/frame.js';

export { rng };

/* The plot, metres, centred on the origin. */
export const W = 440;
export const D = 440;

/* A world point as the document's plan [px, py]. */
export function planOf(x, z) {
  return [x + W / 2, D / 2 - z];
}

/* The chunk a world point is filed under: four by four, 110 m each. */
const CHUNK = 110;
export function chunkOf(x, z) {
  const c = Math.min(3, Math.max(0, Math.floor((x + W / 2) / CHUNK)));
  const r = Math.min(3, Math.max(0, Math.floor((z + D / 2) / CHUNK)));
  return `np${c}${r}`;
}

/* The near cell a piece of set dressing is filed under, 60 m across. */
const NEAR = 60;
export function nearOf(x, z) {
  const c = Math.floor((x + W / 2) / NEAR);
  const r = Math.floor((z + D / 2) / NEAR);
  return `nn${c}_${r}`;
}

/* The cell a drawn thing or a part is filed under. */
export function cellOf(thing, x, z) {
  if (thing && thing.chunk) {
    return thing.chunk;
  }
  return thing && thing.near ? nearOf(x, z) : chunkOf(x, z);
}

export class Pole extends Isle {
  constructor() {
    super();
    this.chunk = null;
  }

  /* Everything fn writes is filed under `chunk`. */
  inChunk(chunk, fn) {
    const was = this.chunk;
    this.chunk = chunk;
    try {
      fn();
    } finally {
      this.chunk = was;
    }
  }

  tag(p) {
    if (p && this.chunk) {
      p.chunk = this.chunk;
    }
    return p;
  }

  flags(fine) {
    const f = super.flags(fine);
    if (this.chunk) {
      f.chunk = this.chunk;
    }
    return f;
  }

  box(m, x0, y0, z0, x1, y1, z1, opts = {}) {
    return this.tag(super.box(m, x0, y0, z0, x1, y1, z1, opts));
  }

  hidden(x0, y0, z0, x1, y1, z1, kind = 'wall', name = 'hidden') {
    return this.tag(this.P.box('npTimber', x0, y0, z0, x1, y1, z1, { draw: false, kind, name }));
  }

  cap(m, a, b, r, opts = {}) {
    return this.tag(super.cap(m, a, b, r, opts));
  }

  wall(m, spec, opts = {}) {
    for (const p of this.P.wall(m, spec, opts)) {
      this.tag(p);
    }
  }

  wire(m, a, b, sag, r = 0.03) {
    this.wires.push({ m, a, b, sag, r, chunk: this.chunk });
  }
}
