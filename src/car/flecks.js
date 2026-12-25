/*
 * flecks.js: the sparks two cars strike off one another and the flame out of a
 * pipe as a driver lifts, for a car that is flown over and has no smoke of its
 * own round it (./fx.js has all of that, for a race).
 *
 * NO DRAW OF ITS OWN. A car stands on a soft shade, one flat sheet with a
 * picture on it (./drawncar.js blob), and these are more corners of that sheet:
 * thin quads stood up out of it, that wear a strip of plain colours along the
 * picture's edge. At rest the sheet draws its six corners as it always did and
 * nothing here is looked at. While something is burning it draws the rest too,
 * and sends them: a hundred and eighty corners, for half a second.
 *
 * Where a spark is comes off how long ago it was struck and off nothing else,
 * so every page in a room sees the same ones, and a frame that is late is not
 * one that is missing.
 *
 *   const f = new Flecks(car)          a DrawnCar
 *   f.at(struck, spot, v, popped)      once a frame. ms since it was touched,
 *                                      and { x, z, nx, nz, hard } where, in the
 *                                      car's own metres; how fast it goes,
 *                                      m/s; ms since the pipe popped. -1 for
 *                                      neither
 *   f.rest()                           the sheet as it was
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
import * as THREE from 'three';

/* The colours of the strip, along the picture: ./drawncar.js paints them. */
export const STRIP = [[255, 250, 226], [255, 214, 74], [255, 122, 26], [255, 74, 40]];

const SPARKS = 20;
const TONGUES = 4;
/* each is two thin quads through one another, so that there is something of it
 * to see from wherever the lens is */
const CORNERS = 4 + (SPARKS + TONGUES) * 8;
/* ms: the last spark is out, and how long a pipe burns, twice */
export const STRUCK = 720;
export const POPPED = 230;

const hash = (i, k) => {
  const h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

export class Flecks {
  constructor(car) {
    const { shade, body } = car;
    this.shade = shade;
    const g = new THREE.BufferGeometry();
    const was = shade.geometry;
    this.pos = new Float32Array(CORNERS * 3);
    const uv = new Float32Array(CORNERS * 2);
    const nor = new Float32Array(CORNERS * 3);
    const ix = new Uint16Array(6 + (SPARKS + TONGUES) * 24);
    this.pos.set(was.attributes.position.array);
    uv.set(was.attributes.uv.array);
    nor.set(was.attributes.normal.array);
    ix.set(was.index.array);
    const v = shade.userData.strip;
    for (let q = 0; q < (SPARKS + TONGUES) * 2; q += 1) {
      const o = 4 + q * 4;
      const k = q >> 1;
      /* a spark is white, yellow or orange; a tongue is orange with a pale one
       * inside it */
      const c = k < SPARKS ? [0, 1, 0, 1, 2][k % 5] : (k % 2 ? 0 : 2);
      for (let i = 0; i < 4; i += 1) {
        uv[(o + i) * 2] = (c + 0.5) / STRIP.length;
        uv[(o + i) * 2 + 1] = v;
        nor[(o + i) * 3 + 2] = 1;
      }
      /* both ways round, since the sheet's paint is for the one side of it, and a
       * see through one for two is drawn twice */
      ix.set([o, o + 1, o + 2, o, o + 2, o + 3, o + 2, o + 1, o, o + 3, o + 2, o], 6 + q * 12);
    }
    this.at3 = new THREE.BufferAttribute(this.pos, 3);
    this.at3.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.at3);
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.2);
    g.setDrawRange(0, 6);
    was.dispose();
    shade.geometry = g;
    this.lit = false;
    this.pipes = body.pipes || [[body.tail - 0.04, 0.34, -0.1], [body.tail - 0.04, 0.34, 0.1]];
    this.dice = Float32Array.from({ length: SPARKS * 5 }, (_, i) => hash(i, 3));
  }

  rest() {
    if (this.lit) {
      this.lit = false;
      this.shade.geometry.setDrawRange(0, 6);
    }
  }

  /* The k'th of them from (x, y, z) to (x + a, y + b, z + c), in the car's own
   * metres, x ahead, y up and z to its right: `w` wide where it is widest,
   * which is `belly` of the way along. */
  put(k, x, y, z, a, b, c, w, belly) {
    const P = this.pos;
    let o = (4 + k * 8) * 3;
    const l = Math.sqrt(a * a + b * b + c * c) || 1;
    /* two ways across it, square to one another */
    const f = Math.sqrt(a * a + c * c) || 1;
    const sx = -c / f;
    const sz = a / f;
    const ux = -(b * a) / (f * l);
    const uy = f / l;
    const uz = -(b * c) / (f * l);
    const mx = x + a * belly;
    const my = y + b * belly;
    const mz = z + c * belly;
    for (let q = 0; q < 2; q += 1) {
      const dx = (q ? ux : sx) * w;
      const dy = (q ? uy : 0) * w;
      const dz = (q ? uz : sz) * w;
      for (let i = 0; i < 4; i += 1) {
        const px = i === 0 ? x : (i === 2 ? x + a : mx + (i === 1 ? dx : -dx));
        const py = i === 0 ? y : (i === 2 ? y + b : my + (i === 1 ? dy : -dy));
        const pz = i === 0 ? z : (i === 2 ? z + c : mz + (i === 1 ? dz : -dz));
        /* the sheet lies on its back */
        P[o] = px;
        P[o + 1] = -pz;
        P[o + 2] = py - 0.025;
        o += 3;
      }
    }
  }

  none(k) {
    const o = (4 + k * 8) * 3;
    this.pos.fill(0, o, o + 24);
  }

  at(struck, spot, v, popped) {
    const sparks = struck >= 0 && struck < STRUCK && spot !== null;
    const burns = popped >= 0 && popped < POPPED;
    if (!sparks && !burns) {
      this.rest();
      return;
    }
    const D = this.dice;
    const n = sparks ? Math.min(SPARKS, Math.round(7 + spot.hard * 5)) : 0;
    for (let i = 0; i < SPARKS; i += 1) {
      const h = i * 5;
      const t = i < n ? struck / 1000 - D[h] * 0.2 : -1;
      const life = 0.24 + D[h + 1] * 0.28;
      if (t < 0 || t > life) {
        this.none(i);
        continue;
      }
      /* it is thrown on the way the car goes and is slower than it, and out
       * from between the two of them and up */
      const vx = -v * (0.3 + 0.45 * D[h + 2]) - spot.nx * 2;
      const vy = 1.8 + 5 * D[h + 3];
      const vz = -spot.nz * (0.6 + 3.2 * D[h + 4]) + (D[h + 1] - 0.5) * 3;
      const y = Math.max(0.03, 0.42 + vy * t - 4.9 * t * t);
      const s = 0.05 * (1 - (0.7 * t) / life);
      this.put(i, spot.x + vx * t, y, spot.z + vz * t, -vx * s, -(vy - 9.8 * t) * s, -vz * s, 0.026 * (1 - (0.5 * t) / life), 0.25);
    }
    for (let i = 0; i < TONGUES; i += 1) {
      /* two short goes at it, the second the smaller */
      const second = popped > 130;
      const t = (second ? popped - 130 : popped) / 100;
      if (!burns || t > 1) {
        this.none(SPARKS + i);
        continue;
      }
      const [x, y, z] = this.pipes[i >> 1];
      const big = (second ? 0.6 : 1) * (t < 0.3 ? 0.5 + t * 1.7 : 1.2 - t * 0.9) * (i % 2 ? 0.55 : 1);
      this.put(SPARKS + i, x, y, z, -0.85 * big, 0.06 * big, 0, 0.13 * big, 0.38);
    }
    this.at3.needsUpdate = true;
    if (!this.lit) {
      this.lit = true;
      this.shade.geometry.setDrawRange(0, Infinity);
    }
  }
}
