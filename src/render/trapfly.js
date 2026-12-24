/*
 * trapfly.js: Quad Trap's FLY half as the flying shell draws it: three
 * gunners on the ground round where you took off, their pellets, a flash
 * and smoke at each muzzle, and the burst when you are popped. It reads
 * src/game/trapround.js and decides nothing.
 *
 * The shell's view contract, as render/dogfight.js keeps it: constructor
 * ({ whoop, slots }), attach(scene, renderer, camera, target), event(e, g,
 * nowMs), frame(g, t, camPos, dtMs, nowMs), dispose().
 *
 * LATENCY. Built only when the game is chosen. About twelve meshes of figures,
 * one instanced mesh for pellets and one for debris and smoke, no shadows.
 * Every program is linked at attach (warmPrograms), so the first shot costs
 * no compile. Nothing allocates in frame().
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
import { celMaterial, outlineHull } from './celmat.js';
import { warmPrograms } from './warm.js';
import { mergeStatic } from './trapmerge.js';
import { limb } from './trapgun.js';

const PELLETS = 256;
const BITS = 160;
const PUFFS = 24;
const INK = 0x141a24;
const VESTS = [0xe0574f, 0xf2b84a, 0x4f86e0];
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class TrapFlyView {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'trap-fly';
    this.scene = null;
    this.layout = -1;
    this.figures = [];
    this.flash = new Float64Array(3).fill(-1e9);
    this.mats = {
      skin: celMaterial({ color: 0xf0c8a0 }),
      dark: celMaterial({ color: 0x2a3140 }),
      steel: celMaterial({ color: 0x59606e }),
      wood: celMaterial({ color: 0x8a5a38 }),
      pants: celMaterial({ color: 0x3f5f9a }),
      glove: celMaterial({ color: 0xd9a066 }),
      cream: celMaterial({ color: 0xfff1d6 }),
    };
    this.vests = VESTS.map((c) => celMaterial({ color: c }));
    const pm = new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: true });
    this.pellets = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.5), pm, PELLETS);
    this.bitMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), this.bitMat, BITS);
    this.puffMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, fog: true, depthWrite: false });
    this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.puffMat, PUFFS);
    for (const m of [this.pellets, this.bits, this.puffs]) {
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      this.group.add(m);
    }
    this.bitP = new Float32Array(BITS * 3);
    this.bitV = new Float32Array(BITS * 3);
    this.bitBorn = new Float64Array(BITS).fill(-1e9);
    this.bitNext = 0;
    this.puffP = new Float32Array(PUFFS * 3);
    this.puffBorn = new Float64Array(PUFFS).fill(-1e9);
    this.puffSize = new Float32Array(PUFFS);
    this.puffNext = 0;
    const c = new THREE.Color(0xffc24a);
    for (let i = 0; i < BITS; i += 1) {
      this.bits.setMatrixAt(i, ZERO);
      this.bits.setColorAt(i, c);
    }
    this.bits.instanceColor.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PUFFS; i += 1) {
      this.puffs.setMatrixAt(i, ZERO);
    }
    this.m4 = new THREE.Matrix4();
    this.q4 = new THREE.Quaternion();
    this.v3 = new THREE.Vector3();
    this.s3 = new THREE.Vector3();
    this.z = new THREE.Vector3(0, 0, 1);
    this.col = new THREE.Color();
  }

  attach(scene, renderer, camera, target) {
    this.detach();
    this.scene = scene;
    scene.add(this.group);
    if (renderer && camera) {
      for (const m of [this.pellets, this.bits, this.puffs]) {
        m.count = 1;
      }
      warmPrograms(renderer, scene, camera, target || null).finally(() => {
        for (const m of [this.pellets, this.bits, this.puffs]) {
          m.count = 0;
        }
      });
    }
  }

  detach() {
    if (this.scene) {
      this.scene.remove(this.group);
      this.scene = null;
    }
  }

  dispose() {
    this.detach();
    for (const f of this.figures) {
      f.traverse((o) => {
        if (o.geometry) {
          o.geometry.dispose();
        }
      });
    }
    for (const m of [this.pellets, this.bits, this.puffs]) {
      m.geometry.dispose();
      m.material.dispose();
      m.dispose();
    }
  }

  /* A gunner, drawn like the comic draws a bystander: a big head, a wide
   * brim hat with a feather, a scarf in the vest's colour, boots, a pump
   * gun held across the chest. Facing +Z, about a metre eighty. The parts
   * are joined into one mesh a material, so a gunner is a handful of draw
   * calls and not forty. */
  figure(i) {
    const m = this.mats;
    const vest = this.vests[i % this.vests.length];
    const g = new THREE.Group();
    const part = (geo, mat, x, y, z, hull = 1.08) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      if (hull) {
        outlineHull(mesh, hull, INK);
      }
      g.add(mesh);
      return mesh;
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const L = (mat, a, b, r, hull = 1.14) => limb(g, mat, a, b, r, hull);
    /* Legs in a stance, back leg straight, front leg bent to the knee, boots
     * with a toe cap. */
    L(m.pants, V(-0.14, 0.95, -0.04), V(-0.18, 0.5, -0.1), 0.095);
    L(m.pants, V(-0.18, 0.5, -0.1), V(-0.2, 0.1, -0.06), 0.08);
    L(m.pants, V(0.14, 0.95, 0.02), V(0.2, 0.56, 0.26), 0.1);
    L(m.pants, V(0.2, 0.56, 0.26), V(0.2, 0.1, 0.2), 0.08);
    part(new THREE.BoxGeometry(0.17, 0.13, 0.34), m.dark, -0.2, 0.07, -0.02, 1.12);
    part(new THREE.BoxGeometry(0.17, 0.13, 0.34), m.dark, 0.2, 0.07, 0.26, 1.12);
    /* A belt and a vest over a tapering body, a scarf at the neck. */
    L(m.dark, V(-0.2, 0.98, 0.0), V(0.2, 0.98, 0.0), 0.13, 1.1);
    L(vest, V(0, 1.12, 0), V(0, 1.42, 0.02), 0.22, 1.08);
    part(new THREE.TorusGeometry(0.2, 0.06, 6, 12), m.cream, 0, 1.58, 0.02, 1.12).rotation.x = Math.PI / 2;
    /* Arms, gun up: the right to the grip at the shoulder, the left out to
     * the forend; sleeves rolled, gloved hands. */
    L(vest, V(-0.27, 1.5, 0.0), V(-0.4, 1.28, -0.04), 0.075);
    L(m.skin, V(-0.4, 1.28, -0.04), V(-0.2, 1.44, 0.3), 0.06);
    L(vest, V(0.27, 1.5, 0.0), V(0.36, 1.32, 0.3), 0.075);
    L(m.skin, V(0.36, 1.32, 0.3), V(0.1, 1.52, 0.68), 0.06);
    part(new THREE.SphereGeometry(0.075, 8, 6), m.glove, -0.2, 1.44, 0.3, 1.14);
    part(new THREE.SphereGeometry(0.08, 8, 6), m.glove, 0.1, 1.52, 0.68, 1.14);
    /* A big round head turned to the stock, a big hat with a feather. */
    part(new THREE.SphereGeometry(0.28, 12, 10), m.skin, -0.06, 1.8, 0.04, 1.08);
    part(new THREE.CylinderGeometry(0.47, 0.51, 0.05, 14), m.dark, -0.06, 1.97, 0.04, 1.1);
    part(new THREE.CylinderGeometry(0.26, 0.3, 0.22, 12), m.dark, -0.06, 2.09, 0.04, 1.1);
    part(new THREE.BoxGeometry(0.04, 0.3, 0.14), vest, 0.18, 2.15, -0.01, 1.12);
    part(new THREE.BoxGeometry(0.06, 0.09, 0.03), m.dark, -0.16, 1.84, 0.3, 0);
    part(new THREE.BoxGeometry(0.06, 0.09, 0.03), m.dark, 0.04, 1.84, 0.3, 0);
    /* The shotgun, shouldered: butt at the cheek, muzzle ahead and a little
     * up, so a gunner reads as aiming at you. */
    const gun = new THREE.Group();
    gun.position.set(-0.12, 1.52, 0.02);
    gun.rotation.x = -0.1;
    g.add(gun);
    const gp = (geo, mat, x, y, z, hull = 1.14) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      outlineHull(mesh, hull, INK);
      gun.add(mesh);
    };
    const barrel = new THREE.CylinderGeometry(0.022, 0.022, 0.95, 8);
    barrel.rotateX(Math.PI / 2);
    gp(barrel, m.steel, 0, 0, 0.62);
    const mag = new THREE.CylinderGeometry(0.018, 0.018, 0.7, 8);
    mag.rotateX(Math.PI / 2);
    gp(mag, m.steel, 0, -0.05, 0.5);
    gp(new THREE.BoxGeometry(0.07, 0.11, 0.3), m.steel, 0, -0.02, 0.1);
    gp(new THREE.BoxGeometry(0.075, 0.14, 0.4), m.wood, 0, -0.04, -0.25);
    gp(new THREE.BoxGeometry(0.08, 0.07, 0.24), m.wood, 0, -0.07, 0.55, 1.12);
    mergeStatic(g, { cast: true });
    const holder = new THREE.Group();
    holder.add(g);
    g.name = 'body';
    return holder;
  }

  layoutFor(g) {
    for (const f of this.figures) {
      this.group.remove(f);
    }
    this.figures.length = 0;
    const k = g.k;
    g.gunners.forEach((p, i) => {
      const f = this.figure(i);
      f.scale.setScalar(k);
      f.position.set(g.wx(p.x), g.wy(p.y - 1.7), g.wz(p.z));
      this.figures.push(f);
      this.group.add(f);
    });
    this.layout = g.layout;
  }

  puff(x, y, z, size, nowMs) {
    const k = this.puffNext;
    this.puffNext = (k + 1) % PUFFS;
    this.puffP[k * 3] = x;
    this.puffP[k * 3 + 1] = y;
    this.puffP[k * 3 + 2] = z;
    this.puffBorn[k] = nowMs;
    this.puffSize[k] = size;
  }

  event(e, g, nowMs) {
    const k = g.k;
    if (e.type === 'shot') {
      if (e.gunner >= 0 && e.gunner < this.flash.length) {
        this.flash[e.gunner] = nowMs;
      }
      this.puff(e.x, e.y, e.z, 0.5 * k, nowMs);
    } else if (e.type === 'pop') {
      this.puff(e.x, e.y, e.z, 1.0 * k, nowMs);
      this.puff(e.x, e.y + 0.3 * k, e.z, 0.7 * k, nowMs);
      const cols = [0xf4a6c0, 0xffc24a, 0xffffff];
      for (let i = 0; i < 40; i += 1) {
        const b = this.bitNext;
        this.bitNext = (b + 1) % BITS;
        this.bitP[b * 3] = e.x;
        this.bitP[b * 3 + 1] = e.y;
        this.bitP[b * 3 + 2] = e.z;
        /* A burst on a fixed pattern of integers: no random in a view. */
        const a = (((i + 1) * 2654435761) >>> 0) / 4294967296 - 0.5;
        const c = (((i + 7) * 40503) % 1000) / 1000;
        const d = (((i + 3) * 977) % 1000) / 1000 - 0.5;
        this.bitV[b * 3] = a * 9 * k;
        this.bitV[b * 3 + 1] = (c * 7 + 1) * k;
        this.bitV[b * 3 + 2] = d * 9 * k;
        this.bitBorn[b] = nowMs;
        this.bits.setColorAt(b, this.col.setHex(cols[i % 3]));
      }
      this.bits.instanceColor.needsUpdate = true;
    }
  }

  frame(g, t, camPos, dtMs, nowMs) {
    if (this.layout !== g.layout) {
      this.layoutFor(g);
    }
    const k = g.k;
    const { m4, q4, v3, s3 } = this;
    /* The gunners turn to the quad. */
    const me = g.me;
    for (let i = 0; i < this.figures.length; i += 1) {
      const f = this.figures[i];
      const dx = g.wx(me.x) - f.position.x;
      const dz = g.wz(me.z) - f.position.z;
      f.rotation.y = Math.atan2(dx, dz);
      /* A kick of the shoulders at a shot. */
      const since = nowMs - this.flash[i];
      f.children[0].rotation.x = since >= 0 && since < 160 ? -0.18 * (1 - since / 160) : 0;
    }
    /* Pellets as short streaks along their flight. */
    const p = g.inner.pellets;
    let n = 0;
    for (let i = 0; i < PELLETS; i += 1) {
      if (!p.alive[i]) {
        continue;
      }
      v3.set(g.wx(p.x[i]), g.wy(p.y[i]), g.wz(p.z[i]));
      s3.set(p.vx[i], p.vy[i], p.vz[i]).normalize();
      q4.setFromUnitVectors(this.z, s3);
      m4.compose(v3, q4, s3.set(k, k, k));
      this.pellets.setMatrixAt(n, m4);
      n += 1;
    }
    this.pellets.count = n;
    this.pellets.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < BITS; i += 1) {
      const age = (nowMs - this.bitBorn[i]) / 1000;
      if (age < 0 || age > 1.2) {
        this.bits.setMatrixAt(i, ZERO);
        continue;
      }
      const x = this.bitP[i * 3] + this.bitV[i * 3] * age;
      const y = this.bitP[i * 3 + 1] + this.bitV[i * 3 + 1] * age - 4.9 * k * age * age;
      const z = this.bitP[i * 3 + 2] + this.bitV[i * 3 + 2] * age;
      const sc = (1 - age / 1.2) * k;
      m4.compose(v3.set(x, y, z), q4.identity(), s3.set(sc, sc, sc));
      this.bits.setMatrixAt(i, m4);
    }
    this.bits.instanceMatrix.needsUpdate = true;
    this.bits.count = BITS;
    for (let i = 0; i < PUFFS; i += 1) {
      const age = (nowMs - this.puffBorn[i]) / 1000;
      if (age < 0 || age > 0.8) {
        this.puffs.setMatrixAt(i, ZERO);
        continue;
      }
      const sc = this.puffSize[i] * (0.4 + age * 1.6);
      m4.compose(v3.set(this.puffP[i * 3], this.puffP[i * 3 + 1] + age * 1.2 * k, this.puffP[i * 3 + 2]), q4.identity(), s3.set(sc, sc, sc));
      this.puffs.setMatrixAt(i, m4);
    }
    this.puffs.instanceMatrix.needsUpdate = true;
    this.puffs.count = PUFFS;
  }
}
