/*
 * threemaths.js: what of three.js a figure's place is worked out with, for a
 * check that has no browser. Vectors, turns and matrices are real and say what
 * three.js says; everything else that is asked for makes nothing at all.
 *
 * three.js is the page's and comes from its own address, and Node has none of
 * it. scripts/downhill-check.js gives its builders names that make nothing,
 * which will do for what is only painted. How a surfer is drawn is turns of
 * turns, and the check has to be told where the board really is.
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

const N = new Proxy(function nothing() {}, {
  get: (t, k) => {
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === Symbol.iterator) return function* none() {};
    return k === 'prototype' ? t.prototype : N;
  },
  set: () => true,
  apply: () => N,
  construct: () => N,
});

export class Vector3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  copy(v) {
    return this.set(v.x, v.y, v.z);
  }

  clone() {
    return new Vector3(this.x, this.y, this.z);
  }

  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  lengthSq() {
    return this.dot(this);
  }

  length() {
    return Math.sqrt(this.dot(this));
  }

  multiplyScalar(s) {
    return this.set(this.x * s, this.y * s, this.z * s);
  }

  normalize() {
    return this.multiplyScalar(1 / (this.length() || 1));
  }

  add(v) {
    return this.addScaledVector(v, 1);
  }

  sub(v) {
    return this.addScaledVector(v, -1);
  }

  addScaledVector(v, s) {
    return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s);
  }

  lerp(v, a) {
    return this.set(this.x + (v.x - this.x) * a, this.y + (v.y - this.y) * a, this.z + (v.z - this.z) * a);
  }

  crossVectors(a, b) {
    return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  }

  cross(v) {
    return this.crossVectors(this, v);
  }

  distanceTo(v) {
    return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
  }

  applyQuaternion(q) {
    const tx = 2 * (q.y * this.z - q.z * this.y);
    const ty = 2 * (q.z * this.x - q.x * this.z);
    const tz = 2 * (q.x * this.y - q.y * this.x);
    return this.set(
      this.x + q.w * tx + q.y * tz - q.z * ty,
      this.y + q.w * ty + q.z * tx - q.x * tz,
      this.z + q.w * tz + q.x * ty - q.y * tx,
    );
  }

  applyMatrix4(m) {
    const e = m.elements;
    const { x, y, z } = this;
    return this.set(
      e[0] * x + e[4] * y + e[8] * z + e[12],
      e[1] * x + e[5] * y + e[9] * z + e[13],
      e[2] * x + e[6] * y + e[10] * z + e[14],
    );
  }
}

export class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.set(x, y, z, w);
  }

  set(x, y, z, w) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
    return this;
  }

  copy(q) {
    return this.set(q.x, q.y, q.z, q.w);
  }

  invert() {
    return this.set(-this.x, -this.y, -this.z, this.w);
  }

  times(a, b) {
    return this.set(
      a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y,
      a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z,
      a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x,
      a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    );
  }

  multiply(q) {
    return this.times(this, q);
  }

  premultiply(q) {
    return this.times(q, this);
  }

  setFromAxisAngle(v, a) {
    const s = Math.sin(a / 2);
    return this.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2));
  }

  setFromRotationMatrix(m) {
    const [a, b, c, , d, e, f, , g, h, i] = m.elements;
    const n = a + e + i;
    if (n > 0) {
      const s = 0.5 / Math.sqrt(n + 1);
      return this.set((f - h) * s, (g - c) * s, (b - d) * s, 0.25 / s);
    }
    if (a > e && a > i) {
      const s = 2 * Math.sqrt(1 + a - e - i);
      return this.set(0.25 * s, (d + b) / s, (g + c) / s, (f - h) / s);
    }
    if (e > i) {
      const s = 2 * Math.sqrt(1 + e - a - i);
      return this.set((d + b) / s, 0.25 * s, (h + f) / s, (g - c) / s);
    }
    const s = 2 * Math.sqrt(1 + i - a - e);
    return this.set((g + c) / s, (h + f) / s, 0.25 * s, (b - d) / s);
  }
}

export class Matrix4 {
  constructor() {
    this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }

  fromArray(a) {
    for (let i = 0; i < 16; i += 1) {
      this.elements[i] = a[i];
    }
    return this;
  }

  copy(m) {
    this.elements = [...m.elements];
    return this;
  }

  makeBasis(a, b, c) {
    this.elements = [a.x, a.y, a.z, 0, b.x, b.y, b.z, 0, c.x, c.y, c.z, 0, 0, 0, 0, 1];
    return this;
  }

  /* a lens at `eye`, which looks along its own -z */
  lookAt(eye, to, up) {
    const z = new Vector3().copy(eye).sub(to).normalize();
    const x = new Vector3().crossVectors(up, z).normalize();
    return this.makeBasis(x, new Vector3().crossVectors(z, x), z);
  }

  setPosition(x, y, z) {
    const e = this.elements;
    [e[12], e[13], e[14]] = x instanceof Vector3 ? [x.x, x.y, x.z] : [x, y, z];
    return this;
  }

  toArray(out, at = 0) {
    this.elements.forEach((v, i) => {
      out[at + i] = v;
    });
    return out;
  }

  scale(v) {
    const e = this.elements;
    for (let i = 0; i < 4; i += 1) {
      e[i] *= v.x;
      e[4 + i] *= v.y;
      e[8 + i] *= v.z;
    }
    return this;
  }
}

/* A figure is somewhere, on bones of its own. */
export class Mesh {
  constructor() {
    this.matrix = new Matrix4();
  }
}
export class SkinnedMesh extends Mesh {
  bind(skeleton) {
    this.skeleton = skeleton;
  }
}
export class Skeleton {
  constructor(bones) {
    this.boneMatrices = new Float32Array(bones.length * 16);
    this.boneTexture = {};
  }

  computeBoneTexture() {
    return this;
  }

  dispose() {
    this.boneTexture = null;
  }
}

export {
  N as Bone, N as BoxGeometry, N as BufferAttribute, N as BufferGeometry, N as CatmullRomCurve3, N as Color, N as CylinderGeometry, N as DetachedBindMode,
  N as DataTexture, N as DynamicDrawUsage, N as Euler, N as ExtrudeGeometry, N as Float32BufferAttribute,
  N as FrontSide, N as Group, N as InstancedMesh, N as MeshBasicMaterial, N as MeshToonMaterial, N as NearestFilter,
  N as PlaneGeometry, N as RGBAFormat, N as ShaderChunk, N as Shape, N as Sphere, N as mergeGeometries,
};
