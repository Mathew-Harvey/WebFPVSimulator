/*
 * trapview.js: Quad Trap's range, its quads, its pellets and the gun in the
 * pilot's hands, drawn from the pure game (src/game/quadtrap.js).
 *
 * It only READS the game: poses, pellets and the events the shell hands it.
 * Nothing in here decides a hit. That is the join with the headset: a VR
 * page draws the same game with two cameras and a gun on a controller, and
 * this file's range, quads and effects are what it can reuse or replace.
 *
 * THE LOOK is the simulator's: toon ramp, a heavy outline on what has to
 * read, warm sun, cool shade, a sky that is a painted band and not a
 * physical one. Quads are drawn a little fatter than the game's hit radius
 * (FAT) so a whoop can be seen at 50 m, with a bright core and a tail of
 * where it has been, because a clay is only a game if it can be followed.
 * The hit is the game's, never the drawing's.
 *
 * LATENCY. Never built unless the game is chosen. Draw calls: about 30 for
 * the range (static, merged by the renderer's own batching of equal
 * materials is not relied on), 8 quads of 6 meshes, two instanced meshes
 * for pellets and debris, one for smoke. No shadow maps, no post pass.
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
import { celMaterial, outlineHull, updateCelTime } from './celmat.js';
import { QUADS, RANGE, rng } from '../game/quadtrap.js';

/* How much fatter than its hit radius a quad is drawn. */
const FAT = 2.2;
const MAX_Q = 8;
const PELLETS = 256;
const DEBRIS = 240;
const TAIL = 26;
const SMOKE = 48;

/* The palette is the simulator's: cream, sakura, amber, mint, slate. */
const INK = 0x141a24;
const KIND_COLOUR = {
  whoop: 0xff7fa8,
  five: 0xffc24a,
  cine: 0x8fe3c0,
  free: 0xb48bff,
};

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function sky() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5aa8ff');
  grad.addColorStop(0.55, '#a9d8ff');
  grad.addColorStop(0.82, '#fff0d2');
  grad.addColorStop(1, '#ffe2b4');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

export class TrapView {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = sky();
    this.scene.fog = new THREE.Fog(0xdde8d6, 160, 560);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
    this.camera.rotation.order = 'YXZ';
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.scene.add(this.camera);

    const sun = new THREE.DirectionalLight(0xfff0cf, 2.4);
    sun.position.set(-60, 90, -30);
    this.scene.add(sun);
    this.scene.add(new THREE.HemisphereLight(0xbfe0ff, 0x6d7f4c, 1.15));

    this.mats = {
      grass: celMaterial({ color: 0x86b25c, comic: 'ground' }),
      grass2: celMaterial({ color: 0x74a14e, comic: 'ground' }),
      pad: celMaterial({ color: 0xd8d2c4 }),
      line: celMaterial({ color: 0xfff7e6 }),
      wood: celMaterial({ color: 0xb5835a }),
      roofRed: celMaterial({ color: 0xe0574f }),
      roofBlue: celMaterial({ color: 0x4f86e0 }),
      roofAmber: celMaterial({ color: 0xf2b84a }),
      dark: celMaterial({ color: 0x2a3140 }),
      leaf: celMaterial({ color: 0x4f8f4a, comic: 'foliage' }),
      leaf2: celMaterial({ color: 0x3f7a42, comic: 'foliage' }),
      trunk: celMaterial({ color: 0x7a5238 }),
      hill: celMaterial({ color: 0x93b36a }),
      hill2: celMaterial({ color: 0x7e9e6b }),
      cloud: new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }),
      steel: celMaterial({ color: 0x59606e }),
      stock: celMaterial({ color: 0x8a5a38 }),
    };
    this.buildRange();
    this.buildQuads();
    this.buildPellets();
    this.buildGun();
    this.flash = 0;
    this.kick = 0;
    this.shake = 0;
    this.nextDebris = 0;
    this.nextSmoke = 0;
    this.time = 0;
  }

  buildRange() {
    const m = this.mats;
    const rand = rng(77);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(520, 40), m.grass);
    ground.rotation.x = -Math.PI / 2;
    this.group.add(ground);
    /* Mown stripes down the field, the way a range is kept. */
    for (let i = -4; i <= 4; i += 2) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 170), m.grass2);
      s.rotation.x = -Math.PI / 2;
      s.position.set(i * 6, 0.02, 90);
      this.group.add(s);
    }
    /* The firing line: a concrete pad, a painted line, and a bench. */
    this.group.add(box(14, 0.08, 6, m.pad, 0, 0.04, -1));
    this.group.add(box(14, 0.09, 0.22, m.line, 0, 0.05, 1.7));
    this.group.add(box(2.4, 0.5, 0.6, m.wood, -4.5, 0.3, -2.8));
    this.group.add(box(0.2, 1.6, 0.2, m.wood, 6.6, 0.8, -1));
    /* Trap houses. */
    const roofs = [m.roofRed, m.roofAmber, m.roofBlue];
    RANGE.houses.forEach((h, i) => {
      const g = new THREE.Group();
      g.position.set(h.x, 0, h.z);
      const body = outlineHull(box(3.2, 1.7, 3.2, m.wood, 0, 0.85, 0), 1.03, INK);
      g.add(body);
      const roof = outlineHull(box(3.6, 0.3, 3.6, roofs[i], 0, 1.85, 0), 1.04, INK);
      g.add(roof);
      /* The throwing slot, a dark mouth on the side facing the line. */
      g.add(box(1.5, 0.6, 0.12, m.dark, 0, 1.0, -1.62));
      /* A flag. */
      g.add(box(0.07, 2.4, 0.07, m.steel, 1.5, 2.7, 1.4));
      g.add(box(0.7, 0.4, 0.04, roofs[(i + 1) % 3], 1.85, 3.7, 1.4));
      this.group.add(g);
    });
    /* Trees in a ring, with a gap down the field where the quads fly. */
    for (let i = 0; i < 130; i += 1) {
      const ang = rand() * Math.PI * 2;
      const r = 150 + rand() * 120;
      const x = Math.sin(ang) * r;
      const z = Math.cos(ang) * r;
      if (z > 30 && Math.abs(x) < 50) {
        continue;
      }
      const h = 5 + rand() * 6;
      const t = new THREE.Group();
      t.position.set(x, 0, z);
      t.add(box(0.6, h * 0.35, 0.6, m.trunk, 0, h * 0.17, 0));
      const cone = new THREE.Mesh(new THREE.ConeGeometry(h * 0.38, h * 0.85, 7), rand() < 0.5 ? m.leaf : m.leaf2);
      cone.position.y = h * 0.6;
      t.add(outlineHull(cone, 1.06, INK));
      this.group.add(t);
    }
    /* Hills, far off, two tones. */
    for (let i = 0; i < 9; i += 1) {
      const ang = (i / 9) * Math.PI * 2 + 0.3;
      const r = 420;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(70 + rand() * 50, 14, 8), i % 2 ? m.hill : m.hill2);
      hill.scale.y = 0.45;
      hill.position.set(Math.sin(ang) * r, -6, Math.cos(ang) * r);
      this.group.add(hill);
    }
    /* Clouds: flat and white. */
    for (let i = 0; i < 12; i += 1) {
      const c = new THREE.Group();
      const ang = rand() * Math.PI * 2;
      c.position.set(Math.sin(ang) * 300, 90 + rand() * 40, Math.cos(ang) * 300);
      for (let k = 0; k < 4; k += 1) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(14 + rand() * 10, 10, 6), m.cloud);
        p.position.set(k * 16 - 24, rand() * 5, rand() * 8);
        p.scale.y = 0.55;
        c.add(p);
      }
      this.group.add(c);
    }
  }

  /* A quad: frame, four arms, four props and a core, built once. */
  buildQuads() {
    this.quadMeshes = [];
    for (let i = 0; i < MAX_Q; i += 1) {
      const g = new THREE.Group();
      g.visible = false;
      const body = new THREE.Group();
      g.add(body);
      const frame = outlineHull(box(0.5, 0.16, 0.7, this.mats.dark, 0, 0, 0), 1.12, INK);
      body.add(frame);
      const arm1 = box(1.7, 0.07, 0.12, this.mats.dark, 0, 0, 0);
      arm1.rotation.y = 0.78;
      const arm2 = arm1.clone();
      arm2.rotation.y = -0.78;
      body.add(arm1, arm2);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }));
      core.position.y = 0.16;
      body.add(core);
      /* A ring round it that always faces the lens: how a clay is followed
       * at 50 m. Drawn in the quad's colour, outside the hit, never part of it. */
      const halo = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, fog: false, depthTest: false }));
      halo.renderOrder = 5;
      g.add(halo);
      const props = [];
      const pm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: true });
      for (const [px, pz] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 14), pm);
        p.position.set(px, 0.08, pz);
        body.add(p);
        props.push(p);
      }
      /* Where it has been: a line, newest at the front. */
      const tailGeo = new THREE.BufferGeometry();
      tailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TAIL * 3), 3));
      const tailMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, fog: true });
      const tail = new THREE.Line(tailGeo, tailMat);
      tail.frustumCulled = false;
      this.group.add(tail);
      tail.visible = false;
      this.group.add(g);
      this.quadMeshes.push({
        g, body, core, halo, props, pm, tail, tailGeo, tailMat, kind: '', trail: new Float32Array(TAIL * 3), trailN: 0, spin: 0, tumble: 0, wasDown: false,
      });
    }
  }

  buildPellets() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: true });
    this.pelletMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), mat, PELLETS);
    this.pelletMesh.frustumCulled = false;
    this.pelletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pelletMesh.count = 0;
    this.group.add(this.pelletMesh);
    const dm = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), dm, DEBRIS);
    this.debris.frustumCulled = false;
    this.debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisP = new Float32Array(DEBRIS * 3);
    this.debrisV = new Float32Array(DEBRIS * 3);
    this.debrisBorn = new Float64Array(DEBRIS).fill(-1e9);
    this.debrisNext = 0;
    const c = new THREE.Color();
    for (let i = 0; i < DEBRIS; i += 1) {
      this.debris.setMatrixAt(i, ZERO);
      this.debris.setColorAt(i, c.setHex(0xffffff));
    }
    this.debris.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.debris);
    const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, fog: true, depthWrite: false });
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), sm, SMOKE);
    this.smoke.frustumCulled = false;
    this.smoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeP = new Float32Array(SMOKE * 3);
    this.smokeBorn = new Float64Array(SMOKE).fill(-1e9);
    this.smokeSize = new Float32Array(SMOKE);
    this.smokeNext = 0;
    for (let i = 0; i < SMOKE; i += 1) {
      this.smoke.setMatrixAt(i, ZERO);
    }
    this.group.add(this.smoke);
  }

  /* The gun, held low and to the right, on the camera. */
  buildGun() {
    const g = new THREE.Group();
    const barrel = outlineHull(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), this.mats.steel), 1.12, INK);
    barrel.position.set(0, 0, -0.45);
    const pump = outlineHull(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.28), this.mats.stock), 1.1, INK);
    pump.position.set(0, -0.06, -0.55);
    const stock = outlineHull(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.4), this.mats.stock), 1.08, INK);
    stock.position.set(0, -0.05, 0.1);
    g.add(barrel, pump, stock);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95, fog: false }));
    fl.position.set(0, 0, -1.0);
    fl.visible = false;
    g.add(fl);
    this.gunFlash = fl;
    this.gun = g;
    g.scale.setScalar(0.55);
    this.gunHome = new THREE.Vector3(0.16, -0.17, -0.42);
    g.position.copy(this.gunHome);
    this.camera.add(g);
    this.pumpMesh = pump;
  }

  resize(w, h) {
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /* The pilot's view: where they stand and where they look. yaw 0 looks
   * down +Z. */
  aimAt(x, y, z, yaw, pitch) {
    this.camera.position.set(x, y, z);
    this.camera.rotation.set(pitch + this.kick * 0.05, Math.PI + yaw, 0);
  }

  /* The game's events, in the order they came: effects and nothing else. */
  onEvent(e, nowMs) {
    if (e.type === 'shot' && e.id === 0) {
      this.flash = 1;
      this.kick = 1;
      this.shake = 1;
    } else if (e.type === 'break') {
      this.burst(e.x, e.y, e.z, e.kind, nowMs);
    } else if (e.type === 'peck') {
      this.puff(e.x, e.y, e.z, 0.25, nowMs);
    }
  }

  burst(x, y, z, kind, nowMs) {
    const c = new THREE.Color(KIND_COLOUR[kind] || 0xffffff);
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < 26; i += 1) {
      const k = this.debrisNext;
      this.debrisNext = (this.debrisNext + 1) % DEBRIS;
      this.debrisP[k * 3] = x;
      this.debrisP[k * 3 + 1] = y;
      this.debrisP[k * 3 + 2] = z;
      const a = ((i * 2654435761) >>> 0) / 4294967296;
      const b = ((i * 40503 + 17) >>> 0) % 1000 / 1000;
      this.debrisV[k * 3] = (a - 0.5) * 9;
      this.debrisV[k * 3 + 1] = b * 8 + 1;
      this.debrisV[k * 3 + 2] = (((i * 977) % 1000) / 1000 - 0.5) * 9;
      this.debrisBorn[k] = nowMs;
      this.debris.setColorAt(k, i % 3 === 0 ? white : c);
    }
    this.debris.instanceColor.needsUpdate = true;
    this.puff(x, y, z, 1.6, nowMs);
    this.puff(x, y + 0.3, z, 1.1, nowMs);
  }

  puff(x, y, z, size, nowMs) {
    const k = this.smokeNext;
    this.smokeNext = (this.smokeNext + 1) % SMOKE;
    this.smokeP[k * 3] = x;
    this.smokeP[k * 3 + 1] = y;
    this.smokeP[k * 3 + 2] = z;
    this.smokeBorn[k] = nowMs;
    this.smokeSize[k] = size;
  }

  /* Poses to the screen. game: the QuadTrap; nowMs: the game's clock;
   * dtS: the frame's seconds, used only for what is purely cosmetic (the
   * props, the tumble, the gun's recoil), never for a hit. */
  update(game, nowMs, dtS) {
    this.time += dtS;
    updateCelTime(this.time);
    const m4 = this.tmpM || (this.tmpM = new THREE.Matrix4());
    const q4 = this.tmpQ || (this.tmpQ = new THREE.Quaternion());
    const v3 = this.tmpV || (this.tmpV = new THREE.Vector3());
    const s3 = this.tmpS || (this.tmpS = new THREE.Vector3());
    /* Quads. */
    for (let i = 0; i < MAX_Q; i += 1) {
      const q = game.quads[i];
      const qm = this.quadMeshes[i];
      if (!q.live) {
        qm.g.visible = false;
        qm.tail.visible = false;
        qm.trailN = 0;
        qm.wasDown = false;
        continue;
      }
      const spec = QUADS[q.kind];
      if (qm.kind !== q.kind) {
        qm.kind = q.kind;
        const col = KIND_COLOUR[q.kind];
        qm.core.material.color.setHex(col);
        qm.tailMat.color.setHex(col);
        qm.pm.color.setHex(col);
        qm.halo.material.color.setHex(col);
        qm.g.scale.setScalar(spec.r * FAT * 1.2);
      }
      qm.g.visible = true;
      qm.g.position.set(q.x, q.y, q.z);
      const sp = Math.hypot(q.vx, q.vz);
      if (!q.down) {
        /* Nose along its heading, leaned into its speed. */
        qm.g.rotation.set(0, Math.atan2(q.vx, q.vz), 0);
        qm.body.rotation.set(Math.min(0.5, sp * 0.02), 0, 0);
        qm.spin += dtS * 90;
        qm.tumble = 0;
      } else {
        qm.tumble += dtS * 9;
        qm.g.rotation.x += dtS * 7;
        qm.g.rotation.z += dtS * 5;
        qm.spin += dtS * 20;
      }
      /* The halo faces the lens and dims when it is down. */
      qm.halo.quaternion.copy(qm.g.quaternion).invert().multiply(this.camera.quaternion);
      qm.halo.visible = !q.down;
      for (const p of qm.props) {
        p.rotation.y = qm.spin;
        p.visible = !q.down || qm.spin % 6 < 3;
      }
      /* Its tail. */
      const t = qm.trail;
      if (!q.down) {
        if (qm.trailN === 0) {
          for (let k = 0; k < TAIL; k += 1) {
            t[k * 3] = q.x;
            t[k * 3 + 1] = q.y;
            t[k * 3 + 2] = q.z;
          }
          qm.trailN = TAIL;
        }
        t.copyWithin(3, 0, (TAIL - 1) * 3);
        t[0] = q.x;
        t[1] = q.y;
        t[2] = q.z;
      }
      qm.tailGeo.attributes.position.array.set(t);
      qm.tailGeo.attributes.position.needsUpdate = true;
      qm.tail.visible = !q.down;
    }
    /* Pellets, as short streaks along their flight. */
    const p = game.pellets;
    let n = 0;
    for (let k = 0; k < PELLETS; k += 1) {
      if (!p.alive[k]) {
        continue;
      }
      v3.set(p.x[k], p.y[k], p.z[k]);
      q4.setFromUnitVectors(this.zAxis || (this.zAxis = new THREE.Vector3(0, 0, 1)), s3.set(p.vx[k], p.vy[k], p.vz[k]).normalize());
      m4.compose(v3, q4, this.one || (this.one = new THREE.Vector3(1, 1, 1)));
      this.pelletMesh.setMatrixAt(n, m4);
      n += 1;
    }
    this.pelletMesh.count = n;
    this.pelletMesh.instanceMatrix.needsUpdate = true;
    /* Debris and smoke age on the game's clock. */
    for (let k = 0; k < DEBRIS; k += 1) {
      const age = (nowMs - this.debrisBorn[k]) / 1000;
      if (age < 0 || age > 1.3) {
        this.debris.setMatrixAt(k, ZERO);
        continue;
      }
      const x = this.debrisP[k * 3] + this.debrisV[k * 3] * age;
      const y = Math.max(0.05, this.debrisP[k * 3 + 1] + this.debrisV[k * 3 + 1] * age - 4.9 * age * age);
      const z = this.debrisP[k * 3 + 2] + this.debrisV[k * 3 + 2] * age;
      const sc = 1 - age / 1.3;
      m4.compose(v3.set(x, y, z), q4.identity(), s3.set(sc, sc, sc));
      this.debris.setMatrixAt(k, m4);
    }
    this.debris.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < SMOKE; k += 1) {
      const age = (nowMs - this.smokeBorn[k]) / 1000;
      if (age < 0 || age > 0.9) {
        this.smoke.setMatrixAt(k, ZERO);
        continue;
      }
      const sc = this.smokeSize[k] * (0.4 + age * 1.4);
      m4.compose(v3.set(this.smokeP[k * 3], this.smokeP[k * 3 + 1] + age * 1.5, this.smokeP[k * 3 + 2]), q4.identity(), s3.set(sc, sc, sc));
      this.smoke.setMatrixAt(k, m4);
    }
    this.smoke.instanceMatrix.needsUpdate = true;
    /* The gun: kick back on a shot, settle, flash for two frames. */
    this.kick = Math.max(0, this.kick - dtS * 7);
    this.flash = Math.max(0, this.flash - dtS * 14);
    this.gunFlash.visible = this.flash > 0.4;
    this.gun.position.set(this.gunHome.x, this.gunHome.y - this.kick * 0.02, this.gunHome.z + this.kick * 0.08);
    this.gun.rotation.x = this.kick * 0.18;
    this.pumpMesh.position.z = -0.55 + (this.kick > 0.2 ? 0.0 : Math.min(0.12, (0.2 - this.kick) * 0.6));
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  /* The gun's own muzzle, in the range's frame: a little ahead of the eye,
   * so a pellet never starts inside the camera. */
  muzzle(out, yaw, pitch) {
    const cp = Math.cos(pitch);
    out.dx = Math.sin(yaw) * cp;
    out.dy = Math.sin(pitch);
    out.dz = Math.cos(yaw) * cp;
    out.ox = this.camera.position.x + out.dx * 0.6;
    out.oy = this.camera.position.y + out.dy * 0.6;
    out.oz = this.camera.position.z + out.dz * 0.6;
  }
}
