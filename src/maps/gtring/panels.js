/*
 * panels.js: THE LIGHT PANELS, one on the wall before each bend, as every
 * circuit GT cars race on has them now. Yellow, on and off, when a car has
 * stopped or is the wrong way round somewhere past them; blue for whoever is
 * to be let by; green when it is over, and at the off. They are what a driver
 * looks at a hundred metres before there is anything else to see.
 *
 * Where each stands is pure data (./layout.js asks). What is drawn is four
 * more triangles each in the mesh that has the flags in it already
 * (./swept.js, flagMesh), which do not wave: no draw call, and a colour is
 * sent only when one of them changes.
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

import { pointAt, squarely } from './course.js';

/* No two of them nearer than this, metres of road. */
const APART = 130;
/* How far short of a bend, the best first. */
const SHORT = [30, 40, 22, 52, 14, 66, 80];
/* The face, metres, and the black it is set in. */
const FACE = [1.5, 1.05];
const RIM = 0.16;

/* What each shows, and black. Past one, because they shine. */
export const SHOWS = {
  off: [0.035, 0.033, 0.045], yellow: [1.9, 0.78, 0.02], blue: [0.05, 0.22, 1.7], green: [0.06, 1.3, 0.3],
};

/* The mesh they are in is lit as anything is, and a lamp is not: how much more
 * of red, green and blue one is given in the dark, which is blue. */
const DARK = [7, 8, 3];

/* A place for each, in B.panels, in the order of the lap. */
export function lightPanels(B, C, free, offRoad) {
  const p = {};
  const out = [];
  const others = [...(B.prints || []).filter((q) => q.post), ...(B.names || [])];
  const clear = (x, z) => others.every((o) => Math.hypot(o.x - x, o.z - z) > (o.text ? 3.9 : 2.4)) && free(x, z, 0.8);
  const stands = (c) => {
    const first = c.dir > 0 ? 0 : 1;
    for (const short of SHORT) {
      const s = (((c.s0 - short) % C.length) + C.length) % C.length;
      const i = Math.floor(s / C.step) % C.n;
      for (const side of [first, 1 - first]) {
        for (const past of [1.1, 1.7]) {
          pointAt(s, (side ? 1 : -1) * (C.edge[side][i] + past), p);
          const ends = [-0.9, 0.9].map((o) => [p.x - p.hz * o, p.z + p.hx * o]);
          if (clear(p.x, p.z) && ends.every(([x, z]) => offRoad(C, x, z, 0.25) && squarely(C, x, z))) {
            return {
              s, x: p.x, y: p.y + 2.35, z: p.z, hx: p.hx, hz: p.hz,
            };
          }
        }
      }
    }
    return null;
  };
  for (const c of C.corners) {
    const at = stands(c);
    if (at && out.every((o) => {
      const g = Math.abs(o.s - at.s);
      return Math.min(g, C.length - g) > APART;
    })) {
      out.push(at);
      B.post('dhMetal', at.x + at.hx * 0.09, at.z + at.hz * 0.09, at.y - 2.8, at.y + 0.4, 0.06, { name: 'light panel' });
    }
  }
  B.panels = out;
}

/* Their corners, on the end of the flags': the rim and the face in it, turned
 * to who is coming and a little in to the road. */
export function panelMesh(list, { pos, nor, col, at, idx }) {
  const faces = [];
  const quad = (q, w, h, off, c) => {
    const base = pos.length / 3;
    for (const [u, v] of [[-1, 1], [-1, -1], [1, 1], [1, -1]]) {
      pos.push(q.x - q.hz * u * w * 0.5 - q.hx * off, q.y + v * h * 0.5, q.z + q.hx * u * w * 0.5 - q.hz * off);
      nor.push(-q.hx, 0, -q.hz);
      col.push(...c);
      at.push(0, 0);
    }
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
    return base;
  };
  for (const q of list) {
    quad(q, FACE[0] + RIM * 2, FACE[1] + RIM * 2, 0, [0.02, 0.02, 0.026]);
    faces.push(quad(q, FACE[0], FACE[1], 0.03, SHOWS.off));
  }
  return faces;
}

/* What they show, by number: only what is new is written, and sent. */
export class Panels {
  constructor(list, faces, colour) {
    this.list = list;
    this.faces = faces;
    this.colour = colour;
    this.now = list.map(() => 'off');
    this.night = 0;
  }

  /* how dark it is, 0 to 1 */
  dusk(k) {
    this.night = k;
    this.rest();
  }

  show(k, what) {
    if (this.now[k] === what || !this.colour) {
      return;
    }
    this.now[k] = what;
    const k3 = what === 'off' ? 0 : this.night;
    const c = SHOWS[what].map((x, i) => x * (1 + (DARK[i] - 1) * k3));
    for (let v = 0; v < 4; v += 1) {
      this.colour.setXYZ(this.faces[k] + v, c[0], c[1], c[2]);
    }
    this.colour.needsUpdate = true;
  }

  rest() {
    for (let k = 0; k < this.now.length; k += 1) {
      this.show(k, 'off');
    }
  }
}
