/*
 * surfers.js: everybody on a board. The pilot's own figure, the three waves'
 * worth of riders already out there (./takes.js), and a room's others, posed
 * from a few numbers each; the ski ahead of whoever is still on the rope; and
 * the marks they all leave on the water.
 *
 * It answers to the names src/maps/downhill/bikes.js answers to (guestPut,
 * filmSave, filmShow and the rest), so the film of a flight and a room's
 * riders work here as they do on the hills.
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
import { cel } from '../city/vendored/core/toon.js';
import { wornOf } from '../downhill/skin.js';
import {
  KITS, ownEyes, SHAPES, skiGeometry, surferGeometry,
} from './surfer.js';
import {
  DOING, NAMES, startOf, takeAt, takeSteps,
} from './takes.js';
import { C_CREST, C_TIP } from './wave.js';
import { OFF_SEA } from './wire.js';

/* The riders out there at once, and how many of a room's. */
export const RIDERS = 3;
export const GUESTS = 8;
/* The rope from the ski, metres down the line. */
const ROPE = 11;

/* A surfer is drawn a size up, as a comic draws its hero against a sea. */
const FIGURE = 1.18;
const BIG = new THREE.Vector3(FIGURE, FIGURE, FIGURE);

const ease = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* A figure turned over left to right, about its board's own line: its points,
 * the way each faces, and the way round its triangles go. */
function inMirror(g) {
  const flip = (a) => {
    for (let i = 0; i < a.count; i += 1) {
      a.setZ(i, -a.getZ(i));
    }
  };
  for (const a of [g.attributes.position, g.attributes.normal, ...(g.morphAttributes.position || []), ...(g.morphAttributes.normal || [])]) {
    if (a) {
      flip(a);
    }
  }
  if (g.index) {
    const x = g.index;
    for (let i = 0; i < x.count; i += 3) {
      const b = x.getX(i + 1);
      x.setX(i + 1, x.getX(i + 2));
      x.setX(i + 2, b);
    }
    return;
  }
  const swap = (a) => {
    for (let i = 0; i < a.count; i += 3) {
      for (let j = 0; j < a.itemSize; j += 1) {
        const o = i * a.itemSize + j;
        const b = a.array[o + a.itemSize];
        a.array[o + a.itemSize] = a.array[o + 2 * a.itemSize];
        a.array[o + 2 * a.itemSize] = b;
      }
    }
  };
  for (const a of [...Object.values(g.attributes), ...Object.values(g.morphAttributes).flat()]) {
    swap(a);
  }
}

/* `at` is { get brk(), spray, now(), eye() }, the last where the lens is. */
export function buildSurfers(at, low = false) {
  const group = new THREE.Group();
  group.name = 'surfers';
  const paint = () => cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  const mat = paint();
  /* The skis' own, though it is the same paint: a material on one drawn
   * thing and on many at once is two programs, and the renderer works out
   * which from nothing twice a frame. */
  const skiMat = paint();
  const unworn = [mat, skiMat].map((m) => wornOf(m));
  const geos = KITS.map(() => null);
  /* A left is surfed the other foot forward, so that the chest is to the
   * wave there too: the figure in a mirror, and its shapes with it. */
  const { dir } = at.brk;
  const kitOf = (i) => {
    const k = i % KITS.length;
    if (!geos[k]) {
      geos[k] = surferGeometry(KITS[k], low);
      if (dir < 0) {
        inMirror(geos[k]);
      }
    }
    return geos[k];
  };
  /* what the pilot sees of their own figure, made the first time they look
   * out of its eyes */
  const bare = KITS.map(() => null);
  const bareOf = (i) => {
    const k = i % KITS.length;
    bare[k] = bare[k] || ownEyes(kitOf(k));
    return bare[k];
  };
  const make = (kit, name) => {
    const mesh = new THREE.Mesh(kitOf(kit), mat);
    mesh.name = `surfer:${name}`;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.visible = false;
    group.add(mesh);
    return {
      mesh, kit, name, on: false, x: 0, y: 0, z: 0, hx: 0, hz: 1, vx: 0, vy: 0, vz: 0, air: 0, k: -1, u: 40, at: 0, dig: 0, fan: 0, was: 1, s: new Float32Array(SHAPES.length), vs: 0,
    };
  };
  /* [0, RIDERS) the ones out there, RIDERS the pilot, then the room's. */
  const all = [];
  for (let i = 0; i < RIDERS; i += 1) {
    all.push(make(i + 1, NAMES[i]));
  }
  const SELF = RIDERS;
  all.push(make(0, 'You'));

  const skiGeo = skiGeometry(low);
  const MOST = RIDERS + 1;
  const skis = new THREE.InstancedMesh(skiGeo, skiMat, MOST);
  skis.name = 'skis';
  skis.frustumCulled = false;
  skis.castShadow = true;
  skis.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skis.visible = false;
  const rope = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x1b1926 }));
  const ropeAt = new THREE.BufferAttribute(new Float32Array(MOST * 6), 3);
  ropeAt.setUsage(THREE.DynamicDrawUsage);
  rope.geometry.setAttribute('position', ropeAt);
  rope.frustumCulled = false;
  rope.visible = false;
  group.add(skis, rope);

  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const M = new THREE.Matrix4();
  const P = new THREE.Vector3();
  const S = {};
  const seen = new Set();
  let towed = 0;
  let filming = false;
  let alone = false;

  const hide = (i) => {
    const f = all[i];
    if (f && f.on) {
      f.on = false;
      f.mesh.visible = false;
    }
  };

  /*
   * Figure i, from a pose: { x y z, fx fy fz, nx ny nz, vx vy vz, crouch,
   * lean, yaw, state, tube, rel, k }. The body goes to its shape on springs
   * of the sea's own time, for the eye only.
   */
  function pose(i, q, t) {
    const f = all[i];
    const dt = f.on ? clamp(t - f.at, 0, 0.1) : 1;
    f.at = t;
    f.on = true;
    f.x = q.x;
    f.y = q.y;
    f.z = q.z;
    f.vx = q.vx;
    f.vy = q.vy;
    f.vz = q.vz;
    f.nx = q.nx;
    f.ny = q.ny;
    f.nz = q.nz;
    f.k = q.k;
    const air = q.state === DOING.air;
    const down = q.state === DOING.down;
    const tow = q.state === DOING.tow;
    f.air = air ? 1 : 0;
    f.state = q.state;
    /* laid over on its rail: the board more than the deck of the wave has
     * it, and the body with it */
    const lean = clamp(q.lean || 0, -1, 1);
    const fast = clamp((q.rel || 0) / 14, 0.25, 1);
    X.set(q.fx, q.fy, q.fz).normalize();
    Y.set(q.nx, q.ny, q.nz);
    Z.crossVectors(X, Y).normalize();
    Y.crossVectors(Z, X);
    f.vs = ease(f.vs, lean, 14, dt);
    const roll = (air ? 0.5 : 0.62) * f.vs * fast;
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    /* right rail down is +: up tips toward the right */
    P.copy(Y).multiplyScalar(c).addScaledVector(Z, s);
    Z.multiplyScalar(c).addScaledVector(Y, -s);
    Y.copy(P);
    const up = air ? 0.05 : 0.09;
    M.makeBasis(X, Y, Z).scale(BIG);
    M.setPosition(q.x + Y.x * up, q.y + Y.y * up + (q.state === DOING.out ? 0.02 : 0), q.z + Y.z * up);
    f.mesh.matrix.copy(M);
    f.mesh.matrixWorldNeedsUpdate = true;
    f.mesh.visible = true;
    const hl = Math.hypot(X.x, X.z) || 1;
    f.hx = X.x / hl;
    f.hz = X.z / hl;
    const w = f.s;
    /* a landing is taken in the knees */
    if (!air && f.was === 1) {
      f.dig = 1;
    }
    f.was = f.air;
    f.dig = ease(f.dig, 0, 3.4, dt);
    const lowTo = clamp(q.grab ? 0.1 : Math.max(q.crouch || 0, q.tube ? 1 : 0, f.dig * 1.1, 0.12 + 0.3 * Math.abs(lean) * fast, down ? 0.7 : 0), 0, 1.15);
    w[0] = ease(w[0], lowTo, 11, dt);
    w[1] = ease(w[1], q.tube ? 0.45 : clamp((q.grab ? 0.3 : 1) * lean * dir * 1.15, -1.1, 1.1) * fast, 9, dt);
    /* the shoulders go first, then the board */
    w[2] = ease(w[2], clamp((lean * 0.9 - (q.yaw || 0) * 0.12) * dir, -1, 1), 7, dt);
    /* up in the air, or both arms to the crowd after a good one */
    w[3] = ease(w[3], air ? (q.grab ? 0 : 1) : (q.claim ? 1.1 : 0), air ? (q.grab ? 14 : 7) : (q.claim ? 5 : 13), dt);
    w[4] = ease(w[4], tow ? 1 : 0, 6, dt);
    w[5] = ease(w[5], down ? 1 : 0, 9, dt);
    w[6] = ease(w[6], air && q.grab ? 1 : 0, 13, dt);
    const m = f.mesh.morphTargetInfluences;
    for (let j = 0; j < w.length; j += 1) {
      m[j] = w[j];
    }
  }

  /* What figure i leaves on the water and throws off it, at t. */
  const T2 = {};
  function wet(i, q, t) {
    const f = all[i];
    const { brk, spray } = at;
    if (!spray) {
      return;
    }
    const riding = q.state === DOING.ride || q.state === DOING.tow;
    if (riding && q.k >= -1e6) {
      /* the tail's own column, for the line it draws */
      const tx = q.x - q.fx * 0.8;
      const ty = q.y - q.fy * 0.8;
      const tz = q.z - q.fz * 0.8;
      f.u = brk.nearest(q.k, tx, ty, tz, t, q.u === undefined ? f.u : q.u, 1, C_CREST + 6);
      /* a rail laid over ploughs, and a board let go straight down a face
       * lays the whole of its bottom on the water: the widest track there is */
      spray.mark(i, q.k, f.u, tz, t, 0.25 + 0.3 * Math.abs(q.lean || 0) + 0.5 * clamp(-q.fy - 0.3, 0, 0.6), true, q.rel || 14);
    } else {
      spray.mark(i, q.k, f.u, q.z, t, 0.2, false);
    }
    if (t - f.fan < (low ? 0.05 : 0.022) && t >= f.fan) {
      return;
    }
    f.fan = t;
    const lean = q.lean || 0;
    const hard = riding ? clamp((Math.abs(q.yaw || 0) * (q.rel || 0) - 5) / 20, 0, 1) : 0;
    /* right of the nose */
    const rx = q.fy * q.nz - q.fz * q.ny;
    const ry = q.fz * q.nx - q.fx * q.nz;
    const rz = q.fx * q.ny - q.fy * q.nx;
    const r = Math.random;
    const throwOne = (side, back, out, up, size, life, streak) => {
      const j = (r() - 0.5) * 0.9;
      const b = back + j;
      spray.put(t, q.x - q.fx * b + rx * side * 0.26, q.y - q.fy * b + ry * side * 0.26 + 0.05, q.z - q.fz * b + rz * side * 0.26,
        q.vx * 0.72 + rx * side * out + q.nx * up, q.vy * 0.5 + ry * side * out + q.ny * up + 0.6, q.vz * 0.62 + rz * side * out + q.nz * up, size, life, streak);
    };
    if (hard > 0.04) {
      /* the fan is thrown off the outside of the turn, from the buried rail
       * and the tail round behind it: a sheet of drops, and heavier water
       * heaped along the foot of it */
      const side = lean > 0 ? -1 : 1;
      const n = low ? 1 : (hard > 0.6 ? 5 : (hard > 0.3 ? 4 : 2));
      for (let k = 0; k < n; k += 1) {
        const heap = r() < 0.4;
        throwOne(side, 0.35 + 0.5 * r(), 3 + 9 * hard * (0.45 + 0.75 * r()), 2 + (heap ? 3.4 : 7.5) * hard * r(), (heap ? 0.2 : 0.12) + (heap ? 0.62 : 0.4) * hard * r(), 0.45 + 0.6 * hard, !heap);
      }
    } else if (riding && (q.rel || 0) > 7) {
      /* running straight it peels off both rails and stands up off the tail,
       * the more the faster */
      const run = clamp((q.rel - 7) / 15, 0, 1);
      if (r() < 0.4 + 0.6 * run) {
        throwOne(r() < 0.5 ? 1 : -1, 0.25 + 0.5 * r() * run, 1.6 + r() * (1.6 + 1.8 * run), 0.8 + r() * (1 + 2.4 * run), 0.07 + 0.11 * r() * (1 + run), 0.3 + 0.2 * run, r() < 0.75);
      }
    }
    if (q.state === DOING.down && f.last !== DOING.down) {
      for (let k = 0; k < (low ? 8 : 22); k += 1) {
        const a = r() * 6.283;
        spray.put(t, q.x, q.y + 0.2, q.z, q.vx * 0.6 + Math.cos(a) * 5 * r(), 3 + 7 * r(), q.vz * 0.4 + Math.sin(a) * 5 * r(), 0.3 + 0.7 * r(), 0.7 + 0.6 * r(), r() < 0.35);
      }
    }
    if (riding && f.last === DOING.air) {
      for (let k = 0; k < (low ? 5 : 14); k += 1) {
        throwOne(r() < 0.5 ? 1 : -1, 0, 2 + 4 * r(), 1.5 + 3 * r(), 0.18 + 0.4 * r(), 0.5 + 0.4 * r(), r() < 0.5);
      }
    }
    f.last = q.state;
  }

  /*
   * THE SKI, for a surfer on the rope or not long off it. Ahead of them down
   * the line and higher on the swell; let go, it runs on over the back.
   */
  function ski(q, t) {
    const { brk } = at;
    const since = q.since;
    if (towed >= MOST || !(since < 3.4)) {
      return;
    }
    const gone = Math.max(0, since);
    const z = q.z0 === undefined || since < 0 ? q.z + dir * ROPE : q.z0 + dir * (ROPE + 13 * gone);
    const u = 50 + 16 * clamp(gone / 1.3, 0, 1) + 13 * clamp((gone - 0.8) / 2.2, 0, 1);
    brk.point(S, q.k, u, z, t);
    if (S.ph > -0.9 && gone > 0 && u < C_CREST) {
      return;
    }
    Y.set(S.nx, S.ny, S.nz);
    X.set(0.35 + (gone > 0 ? -0.5 * Math.min(1, gone) : 0), 0, dir);
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    Z.crossVectors(X, Y).normalize();
    M.makeBasis(X, Y, Z);
    const bob = Math.sin(t * 7 + q.k) * 0.05;
    M.setPosition(S.x + Y.x * 0.08, S.y + Y.y * 0.08 + bob, S.z + Y.z * 0.08);
    skis.setMatrixAt(towed, M);
    if (at.spray && Math.random() < (low ? 0.25 : 0.7)) {
      const r = Math.random;
      at.spray.put(t, S.x - X.x * 2, S.y + 0.2, S.z - X.z * 2, brk.speed * 0.75 + (r() - 0.5) * 2, 2.5 + 3.5 * r(), dir * (2 + 3 * r()), 0.16 + 0.34 * r(), 0.7, r() < 0.5);
    }
    if (since < 0) {
      /* from the handle, in both hands, to the ski's tail */
      ropeAt.setXYZ(towed * 2, q.x + q.fx * 0.5 + q.nx * 1.36, q.y + q.fy * 0.5 + q.ny * 1.36, q.z + q.fz * 0.5 + q.nz * 1.36);
      ropeAt.setXYZ(towed * 2 + 1, S.x - X.x * 1.3 + Y.x * 0.6, S.y - X.y * 1.3 + Y.y * 0.6, S.z - X.z * 1.3 + Y.z * 0.6);
    } else {
      ropeAt.setXYZ(towed * 2, 0, -60, 0);
      ropeAt.setXYZ(towed * 2 + 1, 0, -60, 0);
    }
    towed += 1;
  }

  /* THE ONES OUT THERE */
  /* The rides of each size of wave, kept: the same swell makes the same ones. */
  const known = new Map();
  const now = Array.from({ length: RIDERS }, () => ({ on: false }));
  function book() {
    const { id } = at.brk.size;
    let b = known.get(id);
    if (!b) {
      b = { takes: [], done: false };
      /* the best to look at first, for whoever is waiting to look at one */
      b.work = takeSteps(at.brk, b.takes, [2, 1, 3, 5, 0, 4]);
      known.set(id, b);
    }
    return b;
  }
  /* All of them, now. */
  function learn() {
    return learnSome(Infinity);
  }
  /* A few milliseconds more of them, and those there are so far. */
  function learnSome(ms) {
    const b = book();
    const until = ms === Infinity || b.done ? Infinity : performance.now() + ms;
    while (!b.done && (until === Infinity || performance.now() < until)) {
      b.done = b.work.next().done;
    }
    return b.takes;
  }
  /* Which wave rider slot i is on at t: each wave of the set has one, and a
   * ride is under three waves long, so three of them never meet. */
  function waveOf(i, t) {
    const k = Math.floor((t - startOf(at.brk, 0)) / at.brk.period);
    return k - ((((k - i) % RIDERS) + RIDERS) % RIDERS);
  }
  /* The rider in slot i at t, into its own pose; `mine` is a wave nobody
   * else is on. */
  let mine = null;
  function rider(i, t) {
    const q = now[i];
    const k = waveOf(i, t);
    const n = at.brk.set.length;
    const T = book().takes[((k % n) + n) % n];
    if (k === mine || alone || !T) {
      q.on = false;
      return q;
    }
    takeAt(T, at.brk, k, t, q);
    q.who = ((k % n) + n) % n;
    q.name = NAMES[q.who];
    return q;
  }

  /* A frame of the sea's clock: whoever is out there, where they are. */
  const G = {};
  function frame(t) {
    if (filming) {
      return;
    }
    if (seen.size) {
      seen.clear();
    }
    towed = 0;
    for (let i = 0; i < RIDERS; i += 1) {
      const q = rider(i, t);
      if (!q.on) {
        hide(i);
        continue;
      }
      /* the kit goes with the rider and not with the slot */
      const g = kitOf(1 + (q.who % (KITS.length - 1)));
      if (all[i].mesh.geometry !== g) {
        all[i].mesh.geometry = g;
        all[i].mesh.updateMorphTargets();
      }
      all[i].name = q.name;
      q.z0 = q.since < 0 ? undefined : (all[i].let === undefined || all[i].letK !== q.k ? q.z - q.vz * q.since : all[i].let);
      if (q.since >= 0 && all[i].letK !== q.k) {
        all[i].let = q.z0;
        all[i].letK = q.k;
      }
      pose(i, q, t);
      wet(i, q, t);
      ski(q, t);
    }
    if (self.on) {
      pose(SELF, self, t);
      wet(SELF, self, t);
      ski(self, t);
    } else {
      hide(SELF);
    }
    skis.count = towed;
    skis.visible = towed > 0;
    rope.visible = towed > 0;
    if (towed) {
      skis.instanceMatrix.needsUpdate = true;
      for (let i = towed; i < MOST; i += 1) {
        ropeAt.setXYZ(i * 2, 0, -60, 0);
        ropeAt.setXYZ(i * 2 + 1, 0, -60, 0);
      }
      ropeAt.needsUpdate = true;
    }
    void G;
    void T2;
    void C_TIP;
  }

  /* The pilot's own, filled by src/game/surf.js; `on` says it is drawn. */
  const self = {
    on: false, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1, nx: 0, ny: 1, nz: 0, vx: 0, vy: 0, vz: 0, crouch: 0, lean: 0, yaw: 0, state: DOING.tow, tube: false, grab: 0, claim: false, rel: 0, k: 0, since: -1, z0: undefined, u: 45,
  };

  /*
   * A ROOM'S OTHERS. What the wire carries is a place on a wave and not in
   * the sea: x is metres off the crest, and which wave of the set, so a
   * surfer heard a tenth of a second late is still on the face and not a
   * metre and a half behind it (src/game/surf.js wire()).
   */
  const guests = [];
  const GQ = new THREE.Quaternion();
  const gp = {};
  /* The furthest of those drawn, for somebody nearer to have the place of. */
  const furthest = () => guests.reduce((a, g) => (!a || g.far > a.far ? g : a), null);
  /* A room holds more than there are figures for, so the nearest are drawn:
   * a new one has the furthest one's figure once they are a good deal nearer
   * than it, and never by a step, which had two of them turn and turn about.
   * True when they are drawn, for the tag over them: a name in the air with
   * nobody under it is worse than nobody. */
  function guestPut(id, p, name, when, kit = -1) {
    if (filming) {
      return false;
    }
    let g = guests.find((q) => q.id === id);
    if (p.py < OFF_SEA / 2) {
      /* not in the water: at their results or their set up page */
      if (g) {
        g.on = false;
        g.id = -1;
        hide(g.i);
      }
      return false;
    }
    const eye = at.eye ? at.eye() : self;
    const far = (p.px - eye.x) ** 2 + (p.py - eye.y) ** 2 + (p.pz - eye.z) ** 2;
    g = g || guests.find((q) => q.id < 0);
    if (!g && guests.length >= GUESTS) {
      g = furthest();
      if (!(far * 1.6 < g.far)) {
        return false;
      }
    }
    if (!g) {
      g = {
        id: -1, i: all.length, on: false, seen: 0, at: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, hx: 0, hz: 1, yaw: 0, name: '',
      };
      all.push(make(2 + guests.length, name));
      guests.push(g);
    }
    const f = all[g.i];
    const t = at.now();
    const dt = (when - g.at) / 1000;
    const fresh = g.id !== id || !g.on || !(dt > 0) || dt > 0.5;
    g.far = far;
    g.id = id;
    g.name = name;
    f.name = name;
    /* the suit they picked, once they have said */
    if (kit >= 0 && kit < KITS.length && f.kit !== kit) {
      f.kit = kit;
      f.mesh.geometry = kitOf(kit);
      f.mesh.updateMorphTargets();
    }
    g.seen = when;
    g.on = true;
    GQ.set(p.qx, p.qy, p.qz, p.qw);
    X.set(1, 0, 0).applyQuaternion(GQ);
    Y.set(0, 1, 0).applyQuaternion(GQ);
    const turn = fresh ? 0 : clamp((Math.atan2(-X.z, X.x) - g.yaw), -0.6, 0.6) / dt;
    g.yaw = Math.atan2(-X.z, X.x);
    const a = fresh ? 1 : 1 - Math.exp(-dt * 12);
    const vx = fresh ? at.brk.speed : (p.px - g.x) / dt;
    const vy = fresh ? 0 : (p.py - g.y) / dt;
    const vz = fresh ? 0 : (p.pz - g.z) / dt;
    g.x = p.px;
    g.y = p.py;
    g.z = p.pz;
    g.vx += (clamp(vx, -40, 40) - g.vx) * a;
    g.vy += (clamp(vy, -40, 40) - g.vy) * a;
    g.vz += (clamp(vz, -40, 40) - g.vz) * a;
    g.turn = fresh ? 0 : g.turn + (clamp(turn, -4, 4) - g.turn) * a;
    g.at = when;
    g.hx = X.x;
    g.hz = X.z;
    g.air = Boolean(p.ride & 0x40);
    g.down = Boolean(p.ride & 0x80);
    Object.assign(gp, {
      x: g.x, y: g.y, z: g.z, fx: X.x, fy: X.y, fz: X.z, nx: Y.x, ny: Y.y, nz: Y.z, vx: g.vx, vy: g.vy, vz: g.vz, crouch: 0.3, lean: clamp(-g.turn / 2.2, -1, 1), yaw: -g.turn, state: g.down ? DOING.down : (g.air ? DOING.air : DOING.ride), tube: false, grab: g.air && p.spinning ? 1 : 0, rel: 12, k: p.wave === undefined ? 0 : p.wave, u: undefined,
    });
    pose(g.i, gp, t);
    if (p.wave !== undefined) {
      wet(g.i, gp, t);
    }
    return true;
  }
  function guestSweep(when) {
    if (filming) {
      return;
    }
    for (const g of guests) {
      if (g.on && g.seen !== when) {
        g.on = false;
        g.id = -1;
        hide(g.i);
      }
    }
  }

  /*
   * A FILM OF THEM (src/game/reel.js), a row of numbers a moment: the sea's
   * clock first, then everybody as they are drawn.
   */
  const FILM_STRIDE = 20;
  const FILM_MOST = 1 + RIDERS + 1 + GUESTS;
  function filmSave(out, o0) {
    out.fill(0, o0, o0 + FILM_STRIDE);
    /* a number of seconds that fits in thirty two bits with its thousandths */
    const t = at.now();
    out[o0] = Math.floor(t / 64);
    out[o0 + 1] = t - Math.floor(t / 64) * 64;
    for (let i = 0; i < FILM_MOST - 1; i += 1) {
      const o = o0 + (i + 1) * FILM_STRIDE;
      const f = all[i];
      if (!f || !f.on) {
        out[o] = 0;
        continue;
      }
      const m = f.mesh.matrix.elements;
      out[o] = 1 + f.state;
      out[o + 1] = m[12] - at.brk.crestX(f.k, t);
      out[o + 2] = m[13];
      out[o + 3] = m[14];
      for (let j = 0; j < 3; j += 1) {
        out[o + 4 + j] = m[j] / FIGURE;
        out[o + 7 + j] = m[4 + j] / FIGURE;
      }
      for (let j = 0; j < 6; j += 1) {
        out[o + 10 + j] = f.s[j];
      }
      out[o + 19] = f.s[6];
      out[o + 16] = f.k - Math.floor(t / at.brk.period);
      out[o + 17] = f.kit;
      out[o + 18] = f.vs;
    }
  }
  const near = { d: 0, v: 0, air: false };
  const fq = {};
  let filmAt = null;
  function filmShow(D, a, b, u, tMs, eye) {
    const ta = D[a] * 64 + D[a + 1];
    const tb = D[b] * 64 + D[b + 1];
    const t = tb > ta && tb - ta < 0.5 ? ta + (tb - ta) * u : ta;
    filmAt = t;
    near.d = 99;
    near.v = 0;
    near.air = false;
    towed = 0;
    for (let i = 0; i < all.length; i += 1) {
      const o = a + (i + 1) * FILM_STRIDE;
      const e = b + (i + 1) * FILM_STRIDE;
      if (i >= FILM_MOST - 1 || !D[o]) {
        hide(i);
        continue;
      }
      const same = D[e] && Math.abs(D[e + 1] - D[o + 1]) < 4 && Math.abs(D[e + 3] - D[o + 3]) < 4;
      const w = same ? u : 0;
      const at2 = (j) => D[o + j] + (D[e + j] - D[o + j]) * w;
      const f = all[i];
      f.on = true;
      f.k = D[o + 16] + Math.floor(ta / at.brk.period);
      X.set(at2(4), at2(5), at2(6)).normalize();
      Y.set(at2(7), at2(8), at2(9));
      Z.crossVectors(X, Y).normalize();
      Y.crossVectors(Z, X);
      M.makeBasis(X, Y, Z).scale(BIG);
      f.x = at2(1) + at.brk.crestX(f.k, t);
      f.y = at2(2);
      f.z = at2(3);
      f.state = D[o] - 1;
      M.setPosition(f.x, f.y, f.z);
      f.mesh.matrix.copy(M);
      f.mesh.matrixWorldNeedsUpdate = true;
      f.mesh.visible = true;
      for (let j = 0; j < 6; j += 1) {
        f.mesh.morphTargetInfluences[j] = at2(10 + j);
      }
      f.mesh.morphTargetInfluences[6] = at2(19);
      const gap = tb - ta;
      const vz = same && gap > 0.002 ? (D[e + 3] - D[o + 3]) / gap : 8 * dir;
      const vr = same && gap > 0.002 ? (D[e + 1] - D[o + 1]) / gap : 0;
      const vy = same && gap > 0.002 ? (D[e + 2] - D[o + 2]) / gap : 0;
      const v = Math.hypot(vz, vr + at.brk.speed);
      Object.assign(fq, {
        x: f.x, y: f.y, z: f.z, fx: X.x, fy: X.y, fz: X.z, nx: Y.x, ny: Y.y, nz: Y.z, vx: vr + at.brk.speed, vy, vz, lean: at2(18), yaw: at2(18) * 1.9, state: f.state, tube: false, rel: 13, k: f.k, u: undefined,
      });
      wet(i, fq, t);
      const d = Math.hypot(f.x - eye[0], f.y - eye[1], f.z - eye[2]);
      if (d < near.d) {
        near.d = d;
        near.v = v;
        near.air = f.state === DOING.air;
      }
    }
    skis.visible = false;
    rope.visible = false;
    void tMs;
    return near;
  }

  return {
    group,
    all,
    SELF,
    self,
    now,
    guests,
    guestPut,
    guestSweep,
    FILM_STRIDE,
    FILM_MOST,
    filmSave,
    filmShow,
    filmCut() {
      if (at.spray) {
        at.spray.clear();
      }
    },
    filmOn(on) {
      filming = on;
      filmAt = null;
      if (at.spray) {
        at.spray.clear();
      }
      for (let i = 0; i < all.length; i += 1) {
        hide(i);
      }
    },
    /* the sea's clock while a film has it, or null */
    get filmAt() {
      return filming ? filmAt : null;
    },
    get filming() {
      return filming;
    },
    /*
     * The sun is behind the wave, so a surfer on its face is lit by the
     * water and the sky and never by it. After the map's own light has been
     * put on: whatever is in the shade is still its own colour.
     */
    lift() {
      for (const m of [mat, skiMat]) {
        const was = m.onBeforeCompile;
        const key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
        m.onBeforeCompile = (sh, r) => {
          was.call(m, sh, r);
          sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `/* a head the lens is inside of is not drawn over it */
if ( dot( vViewPosition, vViewPosition ) < 0.4 ) discard;
outgoingLight = max( outgoingLight, diffuseColor.rgb * vec3( 0.74, 0.8, 0.88 ) + vec3( 0.01, 0.014, 0.03 ) );
#include <opaque_fragment>`);
        };
        m.customProgramCacheKey = () => `${key}|surfer`;
        m.needsUpdate = true;
      }
    },
    frame,
    hide,
    learn,
    learnSome,
    rider,
    waveOf,
    /* the wave the pilot has to themselves, or null; and nobody else at all */
    keep(k) {
      mine = k;
    },
    alone(on) {
      alone = on;
    },
    /* the lens is in the pilot's own head, or it is not */
    inside(on) {
      const f = all[SELF];
      const g = on ? bareOf(f.kit) : kitOf(f.kit);
      if (f.mesh.geometry !== g) {
        f.mesh.geometry = g;
      }
    },
    /* the pilot's figure, in another of the kits */
    wear(i) {
      all[SELF].kit = i;
      all[SELF].mesh.geometry = kitOf(i);
      all[SELF].mesh.updateMorphTargets();
    },
    stats() {
      let tris = 0;
      for (const g of [...geos, skiGeo]) {
        if (g) {
          tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
        }
      }
      return { figures: all.length, triangles: Math.round(tris) };
    },
    dispose() {
      for (const g of [...geos, ...bare, skiGeo, rope.geometry]) {
        if (g) {
          g.dispose();
        }
      }
      rope.material.dispose();
      unworn.forEach((f) => f());
      mat.dispose();
      skiMat.dispose();
      skis.dispose();
      group.clear();
    },
  };
}
