/*
 * shape.js: round things for a cel shaded world. A tube swept along a curve
 * with its ends rounded shut and its normals smooth, a block with its edges
 * taken off, and a list of such parts baked into one vertex coloured mesh.
 * What reads as low polygon in a cel world is a flat facet the light and the
 * pen both find, so the bars and hands of the ride (../../game/ridebars.js),
 * the riders (./bikes.js) and the crowd (./crowd.js) are made of these.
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
import { bake } from '../city/vendored/core/util.js';

export function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    col[3 * i] = c.r;
    col[3 * i + 1] = c.g;
    col[3 * i + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/*
 * A tube swept along a curve through `pts`, its radius read from `rad` (one
 * number, or one a point), its ends rounded shut, its normals smooth. `flat`
 * squashes it across the curve's side, for a palm or a plate.
 */
export function sweep(pts, rad, {
  along = 12, round = 10, flat = 1, caps = 3, hex,
} = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const frames = curve.computeFrenetFrames(along, false);
  const pos = [];
  const nor = [];
  const idx = [];
  const at = (t) => {
    if (typeof rad === 'number') {
      return rad;
    }
    const u = t * (rad.length - 1);
    const i = Math.min(rad.length - 2, Math.floor(u));
    return rad[i] + (rad[i + 1] - rad[i]) * (u - i);
  };
  const ring = (p, n, b, tan, r, lean) => {
    for (let j = 0; j <= round; j += 1) {
      const a = (j / round) * Math.PI * 2;
      const x = Math.cos(a);
      const y = Math.sin(a) * flat;
      pos.push(p.x + (n.x * x + b.x * y) * r, p.y + (n.y * x + b.y * y) * r, p.z + (n.z * x + b.z * y) * r);
      const ny = Math.sin(a) / flat;
      const v = new THREE.Vector3(n.x * x + b.x * ny, n.y * x + b.y * ny, n.z * x + b.z * ny).normalize().multiplyScalar(Math.cos(lean)).addScaledVector(tan, Math.sin(lean));
      nor.push(v.x, v.y, v.z);
    }
  };
  let rings = 0;
  const p = new THREE.Vector3();
  const cap = (i, dir) => {
    const t = i / along;
    curve.getPointAt(t, p);
    const r = at(t);
    for (let q = 0; q < caps; q += 1) {
      const a = (dir < 0 ? (q / caps) : (1 - (q + 1) / caps)) * (Math.PI / 2);
      const e = p.clone().addScaledVector(frames.tangents[i], dir * r * flat * Math.cos(a));
      ring(e, frames.normals[i], frames.binormals[i], frames.tangents[i], Math.max(1e-4, r * Math.sin(a)), dir * (Math.PI / 2 - a));
      rings += 1;
    }
  };
  cap(0, -1);
  for (let i = 0; i <= along; i += 1) {
    const t = i / along;
    curve.getPointAt(t, p);
    ring(p, frames.normals[i], frames.binormals[i], frames.tangents[i], at(t), 0);
    rings += 1;
  }
  cap(along, 1);
  for (let i = 0; i + 1 < rings; i += 1) {
    for (let j = 0; j < round; j += 1) {
      const a = i * (round + 1) + j;
      const b = a + round + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return paint(g, hex);
}

/* A box with its edges taken off, for a stem, a clamp or a pad. */
export function block(w, h, d, bevel, hex) {
  const x = w / 2 - bevel;
  const y = h / 2 - bevel;
  const s = new THREE.Shape();
  s.moveTo(-x, -h / 2);
  s.lineTo(x, -h / 2);
  s.lineTo(w / 2, -y);
  s.lineTo(w / 2, y);
  s.lineTo(x, h / 2);
  s.lineTo(-x, h / 2);
  s.lineTo(-w / 2, y);
  s.lineTo(-w / 2, -y);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelOffset: -bevel * 0.6, bevelSegments: 1, steps: 1,
  });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return paint(g, hex);
}

export class Parts {
  /* `fine` under one leaves out rings and sides, for a computer on Low. A
   * tube keeps enough sides that its outline still reads as round. */
  constructor(fine = 1) {
    this.out = [];
    this.fine = fine;
  }

  add(geometry, at = null, rot = null) {
    const matrix = new THREE.Matrix4();
    if (at || rot) {
      matrix.compose(
        new THREE.Vector3(...(at || [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))),
        new THREE.Vector3(1, 1, 1),
      );
    }
    this.out.push({ geometry, matrix });
  }

  tube(hex, pts, rad, opts = {}) {
    const f = this.fine;
    const o = { along: 12, round: 10, caps: 3, ...opts, hex };
    if (f < 1) {
      o.along = Math.max(Math.min(o.along, pts.length - 1), Math.ceil(o.along * f));
      o.round = Math.max(Math.min(o.round, 8), Math.ceil(o.round * f));
      o.caps = 2;
    }
    this.add(sweep(pts, rad, o));
  }

  bake() {
    const g = bake(this.out);
    for (const p of this.out) {
      p.geometry.dispose();
    }
    g.computeBoundingSphere();
    return g;
  }
}
