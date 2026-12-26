/*
 * trim.js: THE EDGE OF THE ROAD of a drift map that was there before anybody
 * drove on it (src/maps/drift, dock, ekimae): the painted line, the kerbs
 * where a car runs wide, the worn ground beside the tar and the marks cars
 * have left on the walls.
 *
 * It is there while somebody drives and not before. Those maps are flown over
 * by quads that count every frame, and from the air none of it is missed, so
 * a pilot's picture has not one triangle more for it. One mesh, one draw, and
 * nothing on Low. Paint only: the road, its walls and its edges stay where
 * they are, and nothing here can be hit.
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
import { nearShade } from '../../car/nearshade.js';
import { cel } from '../../maps/city/vendored/core/toon.js';
import { markGround } from '../../render/comic.js';
import { at } from './course.js';

const LINE = new THREE.Color(0xf3efe6);
const RED = new THREE.Color(0xd9463c);
const DUST = [new THREE.Color(0xb9a98c), new THREE.Color(0xa99a7c)];
const RUB = new THREE.Color(0x3a3446);
const INDIGO = new THREE.Color(0x3b4a86);

const YELLOW = new THREE.Color(0xf0b43a);

/*
 * What each road has. `line` is its edge line's paint, `dust` the ground
 * beside it when that is grass, and `walls()` the map's barriers, in its plan:
 * `out` and `band` are where the face of a plain one is and what of it is
 * painted, m, and `coat` in what, block after block, null for bare concrete.
 */
const ROADS = {
  drift: {
    line: LINE,
    dust: true,
    walls: () => import('../../maps/drift/circuit.js').then((m) => {
      const L = m.circuitLayout();
      return {
        list: L.walls, kerbs: L.kerbs.map((k) => m.w(k.x, k.y)), w: m.w, out: 0.43, band: [0.3, 0.78], coat: [INDIGO, LINE, RED, LINE],
      };
    }),
  },
  /* on the open concrete of a port a road is what is painted on it */
  dock: { line: YELLOW },
  ekimae: {
    line: LINE,
    walls: () => Promise.all([import('../../maps/ekimae/plan.js'), import('../../maps/ekimae/frame.js')]).then(([m, f]) => ({
      list: m.ekimaeLayout().walls, kerbs: [], w: f.w, out: 0.275, band: [0.36, 0.74], coat: [INDIGO, INDIGO, null, LINE, null, RED, RED, null, LINE, null],
    })),
  },
};

/* How sharply the road bends within a car's length of i, right positive. */
const bend = (C, i) => {
  let k = 0;
  for (let q = -4; q <= 4; q += 2) {
    const v = C.k[C.wrap(i + q)];
    k = Math.abs(v) > Math.abs(k) ? v : k;
  }
  return k;
};
const BENDS = 0.024;

class Trim {
  constructor(C, road, walls) {
    const pos = [];
    const nor = [];
    const col = [];
    const p = {};
    const quad = (a, b, c, d, k, n = [0, 1, 0]) => {
      pos.push(...a, ...b, ...c, ...b, ...d, ...c);
      for (let q = 0; q < 6; q += 1) {
        nor.push(...n);
        col.push(k.r, k.g, k.b);
      }
    };
    const on = (s, d, y) => {
      at(C, s, d, p);
      return [p.x, y, p.z];
    };
    /* from s to s in steps, between two distances across that may wander */
    const strip = (d0, d1, y, step, colour) => {
      const rows = Math.max(2, Math.round(C.length / step));
      let a = null;
      for (let r = 0; r <= rows; r += 1) {
        const s = (r * C.length) / rows;
        const u = d0(s % C.length);
        const v = d1(s % C.length);
        const b = [on(s, Math.min(u, v), y), on(s, Math.max(u, v), y)];
        const k = a && colour(s - 0.5 * step);
        if (k) {
          quad(a[0], a[1], b[0], b[1], k);
        }
        a = b;
      }
    };
    const h = C.half;
    const of = (s) => C.wrap(Math.round(s / C.ds));
    for (const side of [-1, 1]) {
      /* the map's own edge line, as wide as a circuit paints one */
      strip(() => side * (h - 0.42), () => side * (h - 0.18), 0.028, 2, () => road.line);
      {
        /* red and white inside every bend, and outside it from the middle to
         * where the road is straight again and a car has run out to */
        const stone = (s) => {
          const near = side * bend(C, of(s));
          at(C, s, side * h, p);
          if (walls && walls.kerbs.some((k) => (k[0] - p.x) ** 2 + (k[2] - p.z) ** 2 < 1.6)) {
            /* the map has its own there */
            return null;
          }
          let cut = near > BENDS;
          for (let q = 0; q <= 22 && !cut; q += 2) {
            cut = side * bend(C, of(s - q)) < -BENDS && Math.abs(bend(C, of(s))) < BENDS;
          }
          return cut ? (Math.floor(s / 1.5) % 2 ? RED : LINE) : null;
        };
        strip(() => side * (h - 0.16), () => side * (h + 0.62), 0.03, 1.5, stone);
      }
      if (road.dust) {
        /* wheels have been off here: wider where they go off, and its far
         * edge never straight */
        const wide = (s) => {
          const off = side * bend(C, of(s - 6)) < -BENDS ? 1.3 : 0;
          return 1.1 + off + 0.45 * Math.sin(s * 0.41 + side) + 0.35 * Math.sin(s * 1.13 + 2 * side);
        };
        strip(() => side * (h + 0.3), (s) => side * (h + 0.3 + Math.max(0.35, wide(s))), 0.012, 2, (s) => DUST[Math.sin(s * 0.19 + side) > 0.2 ? 0 : 1]);
      }
    }
    /* THE WALLS: what bumpers have left low on every one, and colour on what
     * was bare concrete from end to end. */
    (walls ? walls.list : []).forEach((q, i) => {
      if (q.look === 'tyres') {
        return;
      }
      const a = walls.w(q.a[0], q.a[1]);
      const b = walls.w(q.b[0], q.b[1]);
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[2] + b[2]) / 2;
      let least = Infinity;
      let to = 0;
      for (let j = 0; j < C.n; j += 2) {
        const d = (C.x[j] - mx) ** 2 + (C.z[j] - mz) ** 2;
        if (d < least) {
          least = d;
          to = j;
        }
      }
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const L = Math.sqrt(dx * dx + dz * dz) || 1;
      let n = [-dz / L, 0, dx / L];
      if ((C.x[to] - mx) * n[0] + (C.z[to] - mz) * n[2] < 0) {
        n = [-n[0], 0, -n[2]];
      }
      const face = (u0, u1, y0, y1, k, out) => {
        const e = (u, y) => [a[0] + dx * u + n[0] * out, y, a[2] + dz * u + n[2] * out];
        quad(e(u0, y0), e(u1, y0), e(u0, y1), e(u1, y1), k, n);
      };
      face(0, 1, 0, 0.2 + 0.07 * Math.sin(i * 2.3), RUB, 0.425);
      const paint = q.look === 'wall' && walls.coat[q.i % walls.coat.length];
      if (paint) {
        face(0.03, 0.97, walls.band[0], walls.band[1], paint, walls.out);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    this.mat = cel({
      color: 0xffffff, vertexColors: true, bands: 3, tint: 0x6a608f, cache: false,
    });
    this.mat.side = THREE.DoubleSide;
    this.mat.polygonOffset = true;
    this.mat.polygonOffsetFactor = -3;
    this.mat.polygonOffsetUnits = -6;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.name = 'driftTrim';
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = -3;
    markGround(this.mesh);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

/* The drift game with the edge of the road on it, for a map's `play`. */
export async function dressed(Drive, id) {
  const road = ROADS[id] || null;
  const walls = road && road.walls ? await road.walls() : null;
  return class extends Drive {
    constructor(dh, root, env) {
      super(dh, root, env);
      this.shade = nearShade(dh.map.scene);
      this.shade(true);
    }

    lay() {
      super.lay();
      if (this.trim) {
        this.trim.dispose();
      }
      this.trim = road && !this.lite ? new Trim(this.C, road, walls) : null;
      if (this.trim) {
        this.group.add(this.trim.mesh);
      }
    }

    dispose() {
      this.shade(false);
      if (this.trim) {
        this.trim.dispose();
      }
      super.dispose();
    }
  };
}
