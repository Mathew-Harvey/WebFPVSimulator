/*
 * posts.js: the course's marks, drawn: a bending post at each inside clip,
 * and the outside zones painted on the road. Up only while somebody drives.
 *
 * Two draws for a whole course: the posts are one batch, each with its own
 * lean, so a car that clips one lays it over and it springs back, and the
 * paint, with the start line in it, is the other.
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
import { cel } from '../../maps/city/vendored/core/toon.js';
import { at } from './course.js';

const PINK = '#f0709c';
const CREAM = '#fff6e0';
const INK = '#1d1a2b';

const AMBER = '#ffb03a';

/* The paint, one sheet: the zone's chevrons, the start line's squares, and the
 * boxes down a straight. SHEET is how many rows of it there are, and `row` is
 * where one of them is, from its top to its foot. */
const SHEET = 3;
const row = (k) => [1 - (k + 0.01) / SHEET, 1 - (k + 0.99) / SHEET];
function sheet() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128 * SHEET;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 128 * SHEET);
  /* across: along the road; down: across it */
  for (const [y, thin, full] of [[0, 'rgba(240, 112, 156, 0.30)', PINK], [256, 'rgba(255, 176, 58, 0.34)', AMBER]]) {
    g.fillStyle = thin;
    g.fillRect(0, y, 256, 128);
    g.fillStyle = full;
    g.fillRect(0, y, 256, 9);
    g.fillRect(0, y + 119, 256, 9);
    g.fillStyle = 'rgba(255, 246, 224, 0.92)';
    for (let i = 0; i < 2; i += 1) {
      const x = i * 128;
      g.beginPath();
      g.moveTo(x + 24, y + 26);
      g.lineTo(x + 62, y + 26);
      g.lineTo(x + 100, y + 64);
      g.lineTo(x + 62, y + 102);
      g.lineTo(x + 24, y + 102);
      g.lineTo(x + 62, y + 64);
      g.closePath();
      g.fill();
    }
  }
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 8; j += 1) {
      g.fillStyle = (i + j) % 2 ? CREAM : INK;
      g.fillRect(j * 32, 128 + i * 32, 32, 32);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/* A post: a slim cone on a base, banded, a little flag of a panel on it. */
function postGeometry() {
  const pos = [];
  const nor = [];
  const col = [];
  const C = new THREE.Color();
  const ring = (y0, r0, y1, r1, hex) => {
    C.set(hex);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const b = ((i + 1) / 10) * Math.PI * 2;
      const q = [[a, y0, r0], [a, y1, r1], [b, y1, r1], [a, y0, r0], [b, y1, r1], [b, y0, r0]];
      for (const [t, y, r] of q) {
        pos.push(Math.cos(t) * r, y, Math.sin(t) * r);
        nor.push(Math.cos(t), 0.12, Math.sin(t));
        col.push(C.r, C.g, C.b);
      }
    }
  };
  ring(0, 0.2, 0.05, 0.17, INK);
  ring(0.05, 0.085, 0.3, 0.078, '#f0567f');
  ring(0.3, 0.078, 0.48, 0.072, CREAM);
  ring(0.48, 0.072, 0.72, 0.066, '#f0567f');
  ring(0.72, 0.066, 0.9, 0.06, CREAM);
  ring(0.9, 0.06, 1.14, 0.052, '#f0567f');
  ring(1.14, 0.052, 1.17, 0.001, INK);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const M = new THREE.Matrix4();
const R = new THREE.Matrix4();
const AX = new THREE.Vector3();

export class Posts {
  constructor(C, y = () => 0) {
    this.C = C;
    this.group = new THREE.Group();
    this.group.name = 'driftMarks';
    this.clips = C.marks.filter((m) => m.kind === 'clip');
    this.geo = postGeometry();
    this.mat = cel({
      color: 0xffffff, vertexColors: true, bands: 3, tint: 0x5d5488, cache: false,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, Math.max(1, this.clips.length));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.lean = this.clips.map((m) => {
      M.makeTranslation(m.x, y(m.x, m.z), m.z);
      this.mesh.setMatrixAt(this.clips.indexOf(m), M);
      return {
        m, y: y(m.x, m.z), a: 0, v: 0, ax: 1, az: 0,
      };
    });
    this.group.add(this.mesh);
    this.tex = sheet();
    this.paint = this.road(C, y);
    this.group.add(this.paint);
    this.live = false;
  }

  road(C, y) {
    const pos = [];
    const uv = [];
    const p = {};
    const strip = (s0, len, d0, d1, v0, v1, per) => {
      const n = Math.max(1, Math.ceil(len / 1.2));
      const row = [];
      for (let i = 0; i <= n; i += 1) {
        const s = s0 + (len * i) / n;
        at(C, s, d0, p);
        const a = [p.x, y(p.x, p.z) + 0.022, p.z];
        at(C, s, d1, p);
        const b = [p.x, y(p.x, p.z) + 0.022, p.z];
        row.push([a, b, (len * i) / n / per]);
      }
      for (let i = 0; i < n; i += 1) {
        const [a, b, u] = row[i];
        const [c, d, w] = row[i + 1];
        pos.push(...a, ...b, ...c, ...c, ...b, ...d);
        uv.push(u, v0, u, v1, w, v0, w, v0, u, v1, w, v1);
      }
    };
    for (const m of C.marks) {
      if (m.kind === 'zone') {
        strip(m.s0, m.len, m.d - m.wide / 2, m.d + m.wide / 2, ...row(0), 5.2);
      }
    }
    for (const m of C.sways || []) {
      strip(m.s0, m.len, m.d - m.wide / 2, m.d + m.wide / 2, ...row(2), 5.2);
    }
    /* the line everything is run from: squares, across the whole road */
    const n = Math.round(C.half * 2 / 1.7);
    for (let i = 0; i < n; i += 1) {
      const d0 = -C.half + (2 * C.half * i) / n;
      strip(C.startS + 2.6, 1.7, d0, d0 + (2 * C.half) / n, ...row(1), 3.4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.pMat = new THREE.MeshBasicMaterial({
      map: this.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: 0.9,
    });
    const mesh = new THREE.Mesh(g, this.pMat);
    mesh.name = 'driftPaint';
    mesh.renderOrder = -1;
    return mesh;
  }

  /* A car over them: a post inside its box is knocked the way it goes.
   * Returns true when one was. */
  touch(car) {
    let any = false;
    const hl = car.spec.length / 2 + 0.05;
    const hw = car.spec.width / 2 + 0.05;
    for (const L of this.lean) {
      const dx = L.m.x - car.x;
      const dz = L.m.z - car.z;
      if (dx * dx + dz * dz > 9) {
        continue;
      }
      const f = dx * car.hx + dz * car.hz;
      const s = -dx * car.hz + dz * car.hx;
      if (Math.abs(f) < hl && Math.abs(s) < hw) {
        const v = Math.max(1, car.speed);
        any = any || L.a < 0.4;
        L.ax = car.vx / v;
        L.az = car.vz / v;
        L.a = Math.max(L.a, 1.35);
        L.v = 0;
        this.live = true;
      }
    }
    return any;
  }

  frame(dt) {
    if (!this.live) {
      return;
    }
    let going = false;
    for (let i = 0; i < this.lean.length; i += 1) {
      const L = this.lean[i];
      if (L.a === 0 && L.v === 0) {
        continue;
      }
      const h = Math.min(0.05, dt);
      L.v += (-L.a * 95 - L.v * 4.5) * h;
      L.a += L.v * h;
      if (Math.abs(L.a) < 0.004 && Math.abs(L.v) < 0.05) {
        L.a = 0;
        L.v = 0;
      } else {
        going = true;
      }
      /* it falls the way it was hit: about the line across that */
      AX.set(L.az, 0, -L.ax);
      R.makeRotationAxis(AX, Math.max(-1.45, Math.min(1.45, L.a)));
      M.makeTranslation(L.m.x, L.y, L.m.z).multiply(R);
      this.mesh.setMatrixAt(i, M);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.live = going;
  }

  dispose() {
    this.group.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
    this.mesh.dispose();
    this.paint.geometry.dispose();
    this.pMat.dispose();
    this.tex.dispose();
  }
}
