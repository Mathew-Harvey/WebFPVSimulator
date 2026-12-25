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
import { buildDolphins, STAY } from './dolphins.js';
import { buildWhale, UP_S } from './whale.js';
import { buildGull } from './gull.js';
import {
  KITS, ropeGeometry, skiGeometry, surferGeometry,
} from './surfer.js';
import {
  BONES, FEET, FORES, SHINS, THIGHS, UPPERS, WIDE as POSE, WRISTS,
  FW, HANDS as HANDS_AT, HEAD,
} from './body.js';
import { asks, Moves } from './moves.js';
import {
  DOING, NAMES, startOf, takeAt, takeSteps,
} from './takes.js';
import { C_CREST } from './wave.js';
import {
  Fall, LEASH_AT, WAIST, Waters,
} from '../../game/surffall.js';
import { OFF_SEA, isSat, satAt } from './wire.js';

/* The riders out there at once, and how many of a room's. */
export const RIDERS = 3;
/* a lens this near a surfer, m, for this long, s, is seen and waved at */
const HELLO_M = 16;
const HELLO_S = 1;
export const GUESTS = 8;
/* The rope from the ski, metres down the line. */
const ROPE = 11;
/* Where both hands have it, on the board. */
const HANDS = [0.275, 0.985, 0.02];

/* A surfer is drawn a size up, as a comic draws its hero against a sea. */
const FIGURE = 1.18;
const BIG = new THREE.Vector3(FIGURE, FIGURE, FIGURE);
/* somebody's eyes from where they are, while a figure is being drawn */
const H0 = [0, 0, 0];
const H1 = [0, 0, 0];

/*
 * WHAT IS DRAWN NEVER JUMPS. Where a surfer is comes from the model, and there
 * are moments when it is somewhere else at once: a landing, a landing the wrong
 * way round, where the tail is the nose from then on, somebody coming off. So
 * whatever is left over between where they were going and where they are now is
 * kept and let go of, in SOFT seconds; and until it is there, nothing is added,
 * least of all time: a push on the stick is drawn when it was. JERK is as hard
 * as anybody is thrown about in one piece, m/s2 and with SLOP m for the clock's
 * own unevenness, and WHIRL as fast as a board is ever turned, rad/s.
 */
const SOFT = 0.17;
const SOFT_TURN = 0.26;
const JERK = 55;
const SLOP = 0.012;
const WHIRL = 8.2;
/* As much as a landing, or a throw, changes how fast they go, m/s. */
const THROWN = 14;
/* The deepest a landing puts the board, m. */
/* nobody goes faster than this, m/s, whatever a first picture says */
const FASTEST = 90;
const SINKS = 0.12;
/* The board on the water: how far fore and aft it is felt, m, how much the
 * rocker lifts each of those clear of a flat, and how far it is lifted at most
 * by a face that is hollower than it is. */
const FEEL = 1.1;
/* and how far back the water leaves it, m */
const TAIL = 1;
const NOSE_UP = 0.109;
/* The bones a pilot's own eyes are kept clear of, from one's end to another's,
 * and how far from the middle of it, m. */
const CLEAR = [0, 1].flatMap((i) => [[THIGHS + i, SHINS + i, 0.36], [SHINS + i, FEET + i, 0.34], [UPPERS + i, FORES + i, 0.3], [FORES + i, WRISTS + i, 0.28]]).flat();
const TAIL_UP = 0.038;
const SPAN = 0.12;
/* from how near, m. */
const SEEN = 70;
const GRAVITY = 9.81;
/* The furthest a board is rolled over into a wall and out from one, rad. */
const ROLL_IN = 1.45;
const ROLL_OUT = 0.95;
/* and how fast at most, rad/s: from one rail to the other in a third of a
 * second, which is as quick as anybody does it. */
const ROLLS = 4.4;

/* A fraction of the way there, `rate` a second, whole numbers up to 63. Every
 * figure asks for a dozen of them in the one picture and it is the same dozen,
 * so each is worked out once a picture. */
const PART = new Float64Array(64);
let partOf = -1;
function ease(v, to, rate, dt) {
  if (dt !== partOf) {
    PART.fill(-1);
    partOf = dt;
  }
  let k = PART[rate];
  if (k < 0) {
    k = 1 - Math.exp(-rate * dt);
    PART[rate] = k;
  }
  return v + (to - v) * k;
}
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* What is remembered of a figure for that: when it was, the wave it was on, its
 * place, how it was moving, its nose and deck; and what is left over of each. */
/* How long there has to be a lip over somebody for it to breathe out after
 * them, and for how long it does, s. */
const SPIT_FROM = 1.1;
const SPIT_S = 0.55;
/* How fast somebody else is walked out to where they are seen, m/s. */
const WALK = 24;
/* and how far through is looked, in lots of 0.75 m: a multiple of four. */
const THROUGH = 24;
/* How far out of where the sum has them somebody is drawn (`heaped`), and
 * their board: nowhere, and asked for the first time. */
const stand = () => ({ up: 0, x: 0, t: NaN, to: 0, out: 0, wets: 0, next: 1, turn: false, far: false, other: false });
/* And stood where they are at t, for whoever is walked out from there. */
const stood = (H, t) => {
  H.up = 0;
  H.x = 0;
  H.to = 0;
  H.out = 0;
  H.wets = 0;
  H.next = 1;
  H.t = t;
};
const fresh = () => ({
  t: -1e9, k: NaN, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fx: 1, fy: 0, fz: 0, nx: 0, ny: 1, nz: 0, moved: 0, o: new Float64Array(3), ov: new Float64Array(3), r: new Float64Array(3), rv: new Float64Array(3), left: 0,
});
/* v[i] to nought in about `T` seconds, setting off as gently as it arrives. */
function settle(v, r, i, T, dt) {
  const w = 3.4 / T;
  const e = Math.exp(-w * dt);
  const c = r[i] + w * v[i];
  r[i] = (r[i] - w * c * dt) * e;
  v[i] = (v[i] + c * dt) * e;
}

/*
 * THE BONES A FIGURE HANGS ON. They are worked out by ./moves.js as numbers, and
 * there is nothing of them in the scene for the renderer to walk: only the
 * little picture of them the card reads.
 */
class Bones extends THREE.Skeleton {
  constructor() {
    super(Array.from({ length: BONES }, () => new THREE.Bone()), Array.from({ length: BONES }, () => new THREE.Matrix4()));
    for (let i = 0; i < BONES; i += 1) {
      new THREE.Matrix4().toArray(this.boneMatrices, i * 16);
    }
    this.computeBoneTexture();
  }

  /* (what a skeleton does for bones that are things in a scene) */
  update() {
    void this;
  }
}
const hung = (geometry, mat, skeleton) => {
  const mesh = new THREE.SkinnedMesh(geometry, mat);
  mesh.bindMode = THREE.DetachedBindMode;
  mesh.bind(skeleton, new THREE.Matrix4());
  /* or it is worked out from every corner of them, the first time they are
   * drawn */
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.4);
  return mesh;
};
const STATES = ['tow', 'ride', 'air', 'down', 'out'];

/* A pose in a film is two numbers in each: a millimetre is near enough. */
const PACKED = Math.ceil(POSE / 2);
const FINE = 1000;
const HALF = 2048;
const packs = (v) => Math.max(0, Math.min(4095, Math.round(v * FINE / 2) + HALF));
const unpacks = (n) => ((n - HALF) * 2) / FINE;

/* `at` is { get brk(), spray, now(), eye() }, the last where the lens is.
 * `inked` is for a machine with room for what is on the pilot's own hands. */
export function buildSurfers(at, low = false, inked = false) {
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
  const geos = KITS.map(() => null);
  /* A left is surfed the other foot forward, so that the chest is to the
   * wave there too: the figure in a mirror. */
  const { dir } = at.brk;
  const kitOf = (i) => {
    const k = i % KITS.length;
    geos[k] = geos[k] || surferGeometry(KITS[k], low, dir < 0);
    return geos[k];
  };
  /* On Low everybody is the plain figure, and seen from its own eyes the hand
   * of that is a mitten the size of the screen. So for that view alone, which
   * is of an arm and a knee, the pilot's own is the fine one. It is made with
   * the suit it wears, and not when the view is asked for. */
  let fine = null;
  let fineOf = -1;
  /* a board by itself is as it was made */
  const still = new Bones();
  const make = (kit, name) => {
    const bones = new Bones();
    const mesh = hung(kitOf(kit), mat, bones);
    mesh.name = `surfer:${name}`;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.visible = false;
    group.add(mesh);
    /* THE BOARD BY ITSELF, once they are off it: the same figure again, of
     * which only the board is drawn, and the figure is then drawn without. */
    const loose = hung(mesh.geometry, mat, still);
    loose.name = `board:${name}`;
    loose.matrixAutoUpdate = false;
    loose.frustumCulled = false;
    loose.castShadow = true;
    loose.visible = false;
    const only = (r, scene, camera, g) => g.setDrawRange(g.userData.eyes.from, g.userData.eyes.board - g.userData.eyes.from);
    const all_ = (r, scene, camera, g) => g.setDrawRange(g.userData.eyes.from, Infinity);
    loose.onBeforeRender = only;
    loose.onAfterRender = all_;
    loose.onBeforeShadow = (r, o, camera, shadow, g) => only(r, null, camera, g);
    loose.onAfterShadow = (r, o, camera, shadow, g) => all_(r, null, camera, g);
    const less = (r, scene, camera, g) => {
      if (loose.visible) {
        g.setDrawRange(g.userData.eyes.board, Infinity);
      }
    };
    mesh.onBeforeRender = less;
    mesh.onAfterRender = all_;
    mesh.onBeforeShadow = (r, o, camera, shadow, g) => less(r, null, camera, g);
    mesh.onAfterShadow = (r, o, camera, shadow, g) => all_(r, null, camera, g);
    group.add(loose);
    return {
      mesh, loose, bones, moves: new Moves(), ask: asks(), hung: { m: null, v: [0, 0, 0], side: dir < 0 ? -1 : 1 }, heap: [stand(), stand()], fall: null, from: [0, 0, 0], kit, name, on: false, x: 0, y: 0, z: 0, hx: 0, hz: 1, vx: 0, vy: 0, vz: 0, air: 0, k: -1, tubed: 0, tubeAt: 0, spit: -9, u: 40, at: 0, dig: 0, fan: 0, was: 1, vs: 0, roll: 0, dips: 0.42, grip: 1, wait: 0, turn: 0, hail: 0, met: NaN, hello: 0, free: 1, room: 1, state0: 0, want: 0, up: 0, ext: 0, on2: 0, over: 0, still: fresh(), end: { k: NaN, u: 0, x: 0, y: 0, z: 0, off: 0, t: 0, go: false },
    };
  };
  /* [0, RIDERS) the ones out there, RIDERS the pilot, then the room's. */
  const all = [];
  for (let i = 0; i < RIDERS; i += 1) {
    all.push(make(i + 1, NAMES[i]));
  }
  const SELF = RIDERS;
  all.push(make(0, 'You'));
  /*
   * WHAT THE PILOT SEES OF THEIR OWN FIGURE is the front of the same list of
   * triangles, so the card has the one figure and is only told to stop sooner.
   * It is told for that one draw and put back after it: somebody else in the
   * room may be in the same suit, and the shadow is all of them.
   */
  let peek = false;
  const less = all[SELF].mesh.onBeforeRender;
  all[SELF].mesh.onBeforeRender = (r, scene, camera, g) => {
    if (peek) {
      const { from, own } = g.userData.eyes;
      g.setDrawRange(inked ? 0 : from, inked ? own : own - from);
    } else {
      less(r, scene, camera, g);
    }
  };

  const skiGeo = skiGeometry(low);
  const MOST = RIDERS + 1;
  const skis = new THREE.InstancedMesh(skiGeo, skiMat, MOST);
  skis.name = 'skis';
  skis.frustumCulled = false;
  skis.castShadow = true;
  skis.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skis.visible = false;
  /* a metre of rope and its handle, drawn out to whatever length it is: in
   * the ski's own paint, and there for as long as the ski is */
  const rope = new THREE.InstancedMesh(ropeGeometry(low), skiMat, MOST);
  rope.name = 'ropes';
  rope.frustumCulled = false;
  rope.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rope.visible = false;
  /* and the same with no bar on it is a leash, for whoever is off their board */
  const LEASHES = MOST + GUESTS;
  const leash = new THREE.InstancedMesh(ropeGeometry(low, false), skiMat, LEASHES);
  leash.name = 'leashes';
  leash.frustumCulled = false;
  leash.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  leash.count = 0;
  leash.visible = false;
  /* and once a heat, in the place of whoever is out there to be passed */
  const pod = buildDolphins(at, skiMat, low);
  /* and of whoever would be there while the rope is out */
  const whale = buildWhale(at, skiMat, low);
  /* and for whoever is sat waiting when it is over */
  const gull = buildGull(skiMat, low);
  group.add(skis, rope, leash, pod.mesh, whale.mesh, gull.body, gull.wings);

  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const M = new THREE.Matrix4();
  const P = new THREE.Vector3();
  const S = {};
  const E = {};
  const seen = new Set();
  let towed = 0;
  let held = 0;
  let filming = false;
  let alone = false;

  const hide = (i) => {
    const f = all[i];
    if (f && f.on) {
      f.on = false;
      f.moves.reset();
      f.mesh.visible = false;
      f.loose.visible = false;
    }
  };

  /*
   * THE BOARD OF WHOEVER IS OFF IT, at `b` (its middle, its nose, its deck: see
   * ../../game/surffall.js), and the leash from its tail to their ankle, with
   * what is over of it hanging. `b` is null for anybody still on theirs.
   */
  const LX = new THREE.Vector3();
  const LY = new THREE.Vector3();
  const LZ = new THREE.Vector3();
  const LA = new THREE.Vector3();
  const LB = new THREE.Vector3();
  const LM = new THREE.Matrix4();
  let tied = 0;
  /*
   * ON TOP OF THE WHITE WATER, as it is drawn: that is heaped up, and somebody
   * who floats in it goes up and down with the heaps. All of it at the top of
   * the water, none of it well under or well over. It is eased, and it is only
   * drawn: who is where is the sum's.
   */
  const WS = new Waters();
  const WO = {};
  /*
   * AND ON THE FACE OF IT, where that is a wall coming down: whoever goes over
   * with the lip was drawn in the middle of it, or behind the two metres of
   * foam that stand out from the front of it, and there was nobody in the
   * picture of a fall. On anything that faces out they are out on it, a hand
   * proud of the foam, if they are within a body's length or two of that.
   * `H.x` and `H.up` are how much, out and up. With `H.far` it is all the way
   * through to the outside of whatever is in front of them (`outside`).
   */
  /* (eased there, and somebody else no faster than anything goes down there:
   * a wall that was ten metres through from one picture to the next had them
   * a metre and a half on in one) */
  const walked = (H, dt) => {
    const by = ease(H.x, H.out, 7, dt) - H.x;
    H.up = ease(H.up, H.to, 7, dt);
    H.x += H.other ? clamp(by, -WALK * dt, WALK * dt) : by;
    return H.up;
  };
  const heaped = (H, x, y, z, t) => {
    const dt = t - H.t;
    const on = dt >= 0 && dt < 0.2;
    H.t = t;
    /* SOMEBODY ELSE is out through all of it for as long as they fall, for
     * there is somebody in front of it with a camera on them. Asked every other
     * time, and of a sixth of the way through at a time, and it comes to no more than
     * it did: how far through is a bit for each place that is wet. */
    if (H.other && on && (H.turn = !H.turn)) {
      return walked(H, dt);
    }
    WS.k = NaN;
    WS.at(at.brk.raw, x, y, z * dir, t, WO);
    const off = WO.top - y;
    const near = off > 0 ? 1 - off / 2.5 : 1 + off / 1.2;
    let to = near > 0 && at.heap ? near * at.heap(WS.P, WS.k, WS.u, z, t) : 0;
    let out = 0;
    const wall = clamp((WS.P.nx - 0.12) / 0.25, 0, 1);
    if (wall > 0) {
      const deep = (WS.P.x - x) * WS.P.nx + (WS.P.y - y) * WS.P.ny;
      const by = clamp((5 - deep) / 2, 0, 1) * wall * Math.max(0, deep + 0.4 + (at.proud ? at.proud(WS.P, WS.k, WS.u, z, t) : 0));
      out = by * WS.P.nx;
      to = to * (1 - wall) + by * WS.P.ny;
    }
    if (H.far) {
      const whole = !H.other || !on;
      const from = whole ? 1 : H.next;
      for (let i = from; i < from + (whole ? THROUGH : 4); i += 1) {
        /* (and what they are lying behind the edge of) */
        const wet1 = at.brk.depth(x + i * 0.75, y, z, t).wet || at.brk.depth(x + i * 0.75, y - 0.7, z, t).wet;
        H.wets = wet1 ? H.wets | (1 << i) : H.wets & ~(1 << i);
      }
      H.next = whole || from + 4 > THROUGH ? 1 : from + 4;
      const far = Math.max(0, 31 - Math.clz32(H.wets));
      /* (wet all the way is somebody under the flat in front of it) */
      if (far > 0 && far < THROUGH) {
        WS.k = NaN;
        WS.at(at.brk.raw, x + far * 0.75 + 0.4, y, z * dir, t, WO);
        out = Math.max(out, far * 0.75 + 0.9 + Math.max(0, at.proud ? at.proud(WS.P, WS.k, WS.u, z, t) : 0));
      }
    }
    H.to = to;
    H.out = out;
    if (on) {
      return walked(H, dt);
    }
    H.up = to;
    H.x = out;
    return to;
  };
  function apart(f, b, t) {
    f.loose.visible = Boolean(b);
    if (!b) {
      return;
    }
    if (f.loose.geometry !== f.mesh.geometry) {
      f.loose.geometry = f.mesh.geometry;
    }
    LX.set(b[3], b[4], b[5]).normalize();
    LY.set(b[6], b[7], b[8]);
    LZ.crossVectors(LX, LY).normalize();
    LY.crossVectors(LZ, LX);
    LM.makeBasis(LX, LY, LZ).scale(BIG);
    /* (it is drawn from its deck, which is over the middle of it; and a hand's
     * breadth of help up, for the sea is drawn in flat pieces, and what floats
     * as low as a board does was under half of them) */
    const up = heaped(f.heap[1], b[0], b[1], b[2], t);
    LM.setPosition(b[0] + LY.x * 0.035 + f.heap[1].x, b[1] + LY.y * 0.035 + 0.05 + up, b[2] + LY.z * 0.035);
    f.loose.matrix.copy(LM);
    f.loose.matrixWorldNeedsUpdate = true;
    if (tied >= LEASHES) {
      return;
    }
    /* the back ankle, wherever that leg has got to */
    const A = f.moves.F;
    const a = (FEET + 1) * 12;
    LA.set(A[a] + A[a + 6] * 0.09, A[a + 1] + A[a + 7] * 0.09, (A[a + 2] + A[a + 8] * 0.09) * f.hung.side).applyMatrix4(f.mesh.matrix);
    LB.set(LEASH_AT.tail[0] / FIGURE, LEASH_AT.tail[1] / FIGURE, 0).applyMatrix4(LM);
    LX.set(LB.x - LA.x, LB.y - LA.y, LB.z - LA.z);
    const l = LX.length();
    LZ.set(-LX.z, 0, LX.x);
    if (LX.x * LX.x + LX.z * LX.z < 1e-6) {
      LZ.set(1, 0, 0);
    }
    LZ.normalize();
    LY.crossVectors(LZ, LX).normalize().multiplyScalar(1 + 2 * clamp(LEASH_AT.long - l, 0, 1));
    LM.makeBasis(LX, LY, LZ);
    LM.setPosition(LA);
    leash.setMatrixAt(tied, LM);
    tied += 1;
  }
  /* As many leashes as there were people to tie to a board this picture. */
  function tieUp() {
    leash.count = tied;
    leash.visible = tied > 0;
    if (tied) {
      leash.instanceMatrix.needsUpdate = true;
    }
    tied = 0;
  }

  const F1 = {};
  /*
   * THE BOARD ON THE WATER. A face is hollow, and a board is two and a half
   * metres of nearly straight: laid along the slope under its middle, its nose
   * was a hand's breadth in the water on a wall and its tail out of it. It is
   * felt for under both ends, what the rocker takes up is taken off, and it is
   * tipped till they are as near as each other.
   */
  function lie(q, f, t) {
    const { brk } = at;
    const u = q.u === undefined ? f.u : q.u;
    const ax = q.x - q.fx * FEEL;
    const ay = q.y - q.fy * FEEL;
    const az = q.z - q.fz * FEEL;
    f.tail = brk.nearest(q.k, ax, ay, az, t, u - 1, 1, C_CREST + 6);
    brk.raw.drift(F1, q.k, f.tail, az * dir, t);
    const aft = (F1.x - q.x) * q.nx + (F1.y - q.y) * q.ny + (az - q.z) * q.nz - TAIL_UP;
    const bx = q.x + q.fx * FEEL;
    const by = q.y + q.fy * FEEL;
    const bz = q.z + q.fz * FEEL;
    f.nose = brk.nearest(q.k, bx, by, bz, t, f.nose === undefined || Math.abs(f.nose - u) > 6 ? u : f.nose, 1, C_CREST + 6);
    brk.raw.drift(F1, q.k, f.nose, bz * dir, t);
    const fore = (F1.x - q.x) * q.nx + (F1.y - q.y) * q.ny + (bz - q.z) * q.nz - NOSE_UP;
    /* over the edge of a lip one of them is on nothing that holds it up */
    const tip = clamp((clamp(fore, -0.5, 0.5) - clamp(aft, -0.5, 0.5)) / (2 * FEEL), -0.3, 0.3);
    const up = clamp(0.35 * (fore + aft), 0, SPAN);
    f.tip = ease(f.tip === undefined ? tip : f.tip, tip, 30, clamp(t - f.still.t, 0, 0.1));
    f.up = ease(f.up, up, 30, clamp(t - f.still.t, 0, 0.1));
    const { fx, fy, fz } = q;
    const c = Math.cos(f.tip);
    const s = Math.sin(f.tip);
    q.fx = fx * c + q.nx * s;
    q.fy = fy * c + q.ny * s;
    q.fz = fz * c + q.nz * s;
    q.nx = q.nx * c - fx * s;
    q.ny = q.ny * c - fy * s;
    q.nz = q.nz * c - fz * s;
    q.x += q.nx * f.up;
    q.y += q.ny * f.up;
    q.z += q.nz * f.up;
  }

  function isNear(q) {
    const e = at.eye ? at.eye() : self;
    return (q.x - e.x) ** 2 + (q.z - e.z) ** 2 < SEEN * SEEN;
  }

  const Q0 = new THREE.Quaternion();
  const Q1 = new THREE.Quaternion();
  const basis = (Q, fx, fy, fz, nx, ny, nz) => {
    X.set(fx, fy, fz).normalize();
    Y.set(nx, ny, nz);
    Z.crossVectors(X, Y).normalize();
    Y.crossVectors(Z, X);
    return Q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  };
  /*
   * Figure i's pose q at t, as it is to be drawn: on the water, and following on
   * from the last. Whoever puts a lens on it asks first, and it is only done the
   * once for a moment.
   */
  function steady(i, q, t) {
    const f = all[i];
    const H = f.still;
    if (H.q === q && H.t === t) {
      return q;
    }
    f.far = i !== SELF && !isNear(q);
    if (f.far) {
      /* nobody sees a hand's breadth from the far end of the wave */
      H.k = NaN;
      f.tail = undefined;
      return q;
    }
    const dt = t - H.t;
    const on = f.on && H.k === q.k && dt >= 0 && dt < 0.12;
    if (!f.on) {
      f.u = 40;
      f.tip = undefined;
      f.nose = undefined;
    }
    if (q.state === DOING.ride || q.state === DOING.tow) {
      lie(q, f, t);
    } else {
      f.tip = 0;
      f.up = 0;
      f.tail = undefined;
    }
    if (!on) {
      H.left = 0;
      H.o.fill(0);
      H.ov.fill(0);
      H.r.fill(0);
      H.rv.fill(0);
      H.moved = 0;
    } else if (dt > 0) {
      const px = H.x + H.vx * dt;
      const py = H.y + H.vy * dt;
      const pz = H.z + H.vz * dt;
      const ex = px - q.x;
      const ey = py - q.y;
      const ez = pz - q.z;
      /* How fast they go after a jump is for the next picture to say, and there
       * is a whole landing to allow for in that; but where the next is one too,
       * it is that and not how fast they go, or they were drawn going on up at
       * thirty metres a second from it. (Twice and no more: a third is them.) */
      const most = SLOP + (H.moved === 1 ? JERK * dt : THROWN) * dt;
      if ((H.moved === 1 || H.moved === 2) && ex * ex + ey * ey + ez * ez > most * most) {
        H.o[0] += ex;
        H.o[1] += ey;
        H.o[2] += ez;
        H.left = 1;
        H.moved += 1;
      } else if (H.moved === 0 && ex * ex + ey * ey + ez * ez > (SLOP + FASTEST * dt) ** 2) {
        /* THE FIRST PICTURE OF A WAVE WAS OF SOMEWHERE ELSE, a page still being
         * turned: that is not how fast they go. It was six thousand metres a
         * second once, and they came in from two hundred metres off, over a third
         * of a second, on the wrong side of their own wave (2026-12-25). */
        H.vx = q.vx;
        H.vy = q.vy;
        H.vz = q.vz;
      } else {
        H.vx = (q.x - H.x) / dt;
        H.vy = (q.y - H.y) / dt;
        H.vz = (q.z - H.z) / dt;
        H.moved = 1;
      }
      const c = Math.cos(Math.min(1.5, WHIRL * dt + 0.02));
      if (q.fx * H.fx + q.fy * H.fy + q.fz * H.fz < c || q.nx * H.nx + q.ny * H.ny + q.nz * H.nz < c) {
        /* from how it is to how it was drawn, the short way round */
        basis(Q0, H.fx, H.fy, H.fz, H.nx, H.ny, H.nz);
        const a = Math.hypot(H.r[0], H.r[1], H.r[2]);
        if (a > 1e-4) {
          Q0.premultiply(Q1.setFromAxisAngle(P.set(H.r[0] / a, H.r[1] / a, H.r[2] / a), a));
        }
        basis(Q1, q.fx, q.fy, q.fz, q.nx, q.ny, q.nz).invert();
        Q0.multiply(Q1);
        const s = Q0.w < 0 ? -1 : 1;
        const l = Math.hypot(Q0.x, Q0.y, Q0.z);
        const by = l > 1e-5 ? (s * 2 * Math.atan2(l, Math.abs(Q0.w))) / l : 0;
        H.r[0] = Q0.x * by;
        H.r[1] = Q0.y * by;
        H.r[2] = Q0.z * by;
        H.rv.fill(0);
        H.left = 1;
      }
    }
    H.q = q;
    H.t = t;
    H.k = q.k;
    H.x = q.x;
    H.y = q.y;
    H.z = q.z;
    H.fx = q.fx;
    H.fy = q.fy;
    H.fz = q.fz;
    H.nx = q.nx;
    H.ny = q.ny;
    H.nz = q.nz;
    if (H.left) {
      for (let j = 0; j < 3; j += 1) {
        settle(H.o, H.ov, j, SOFT, dt);
        settle(H.r, H.rv, j, SOFT_TURN, dt);
      }
      q.x += H.o[0];
      q.y += H.o[1];
      q.z += H.o[2];
      const deep = H.o[0] * q.nx + H.o[1] * q.ny + H.o[2] * q.nz;
      if (deep < 0 && q.state === DOING.ride) {
        /* and a landing goes in to the ankles and not to the knees: carried on
         * down as they were going, the board was gone for a picture or two */
        const back = -deep - SINKS * Math.tanh(-deep / SINKS);
        q.x += q.nx * back;
        q.y += q.ny * back;
        q.z += q.nz * back;
      }
      const a = Math.sqrt(H.r[0] * H.r[0] + H.r[1] * H.r[1] + H.r[2] * H.r[2]);
      if (a > 1e-3) {
        Q0.setFromAxisAngle(P.set(H.r[0] / a, H.r[1] / a, H.r[2] / a), a);
        P.set(q.fx, q.fy, q.fz).applyQuaternion(Q0);
        q.fx = P.x;
        q.fy = P.y;
        q.fz = P.z;
        P.set(q.nx, q.ny, q.nz).applyQuaternion(Q0);
        q.nx = P.x;
        q.ny = P.y;
        q.nz = P.z;
      }
      if (a < 2e-3 && Math.hypot(H.o[0], H.o[1], H.o[2]) < 2e-3) {
        H.left = 0;
      }
    }
    return q;
  }

  /*
   * Figure i, from a pose: { x y z, fx fy fz, nx ny nz, vx vy vz, crouch,
   * lean, yaw, state, tube, rel, k }, and what is asked of it: want, stall,
   * drive. The body moves in the sea's own time, for the eye only.
   */
  function pose(i, q, t) {
    const f = all[i];
    steady(i, q, t);
    const dt = f.on ? clamp(t - f.at, 0, 0.1) : 1;
    const anew = !f.on || !(dt > 0);
    f.at = t;
    f.on = true;
    f.x = q.x;
    f.y = q.y;
    f.z = q.z;
    /* what is coming up at them through the board, m/s2 */
    if (dt > 0 && dt < 0.1 && f.k === q.k && !f.air && !f.far) {
      const ax = (q.vx - f.vx) / dt;
      const ay = (q.vy - f.vy) / dt;
      const az = (q.vz - f.vz) / dt;
      f.ext = ease(f.ext, clamp(ax * q.nx + ay * q.ny + az * q.nz, -20, 30), 9, dt);
      /* and on along the board, and over it to the right */
      f.on2 = ease(f.on2, clamp(ax * q.fx + ay * q.fy + az * q.fz, -25, 25), 9, dt);
      const over = ax * (q.fy * q.nz - q.fz * q.ny) + ay * (q.fz * q.nx - q.fx * q.nz) + az * (q.fx * q.ny - q.fy * q.nx);
      f.over = ease(f.over, clamp(over, -30, 30), 9, dt);
    } else if (dt > 0) {
      f.ext = 0;
      f.on2 = 0;
      f.over = 0;
    }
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
    /* A board held on a wall points well down it, because that is its way
     * through water that is going up. Seen from behind it was somebody hung by
     * their feet over their own nose: so the steeper it is there the more it
     * is drawn along the line, the way they are getting to, and never more
     * than a quarter of a right angle or so under it, and in a barrel all but
     * level, as anybody is who means to see the end of one. */
    f.dips = ease(f.dips, q.tube ? 0.16 : 0.42, 5, dt);
    /* (and none of it all at once, down out of an air or off it into the water) */
    f.grip = ease(f.grip, q.state === DOING.ride || q.state === DOING.tow ? 1 : 0, 9, dt);
    const flat = Math.sqrt(q.nx * q.nx + q.nz * q.nz);
    if (f.grip > 0.01 && !air && q.fy < 0 && q.ny < 0.6 && flat > 0.1) {
      P.set(-q.nz, 0, q.nx).multiplyScalar(dir / flat);
      const along = clamp(X.dot(P), -1, 1);
      const dip = Math.acos(along);
      const steep = f.grip * clamp((0.6 - q.ny) * 2, 0, 1) * clamp(along * 4 + 0.2, 0, 1);
      const to = dip + (f.dips * Math.tanh(dip / f.dips) - dip) * steep;
      if (dip > 0.02) {
        X.addScaledVector(P, -along).normalize().multiplyScalar(Math.sin(to)).addScaledVector(P, Math.cos(to));
      }
    }
    Z.crossVectors(X, Y).normalize();
    Y.crossVectors(Z, X);
    f.vs = ease(f.vs, lean, 24, dt);
    /*
     * HOW FAR OVER IS PHYSICS. What the water pushes on is the bottom of a board,
     * so a board in a turn is laid over till that push both holds them up and
     * brings them round: it stands along what the rider feels as down, which is
     * gravity and the turn together. At the foot of a wave that is right over
     * into it; running along a wall it is nearly upright, with the rail under
     * the wall buried in it; and in a hard one off the top they lie right out
     * from it, and no lower than level. It used to be so much for so much stick,
     * and a turn that pulls two g was stood through like a bus.
     */
    const riding = q.state === DOING.ride || tow;
    const wall = riding ? clamp(Z.y, -0.9, 0.9) : 0;
    /*
     * ROOM FOR THEIR HEAD. The wall of a barrel goes on round over whoever is on
     * it, and somebody stood upright on the side of one had their head in it, up
     * to the chest where it leans out (2026-12-25). So in there where their head
     * was drawn is asked for: while that is water they are laid out from the
     * wall, where the hole is, and they come up again as there is room.
     */
    if (riding && q.tube && f.state0 === 1) {
      headOf(f, H0);
      const [hx, hy, hz] = [q.x + H0[0], q.y + H0[1], q.z + H0[2]];
      const { brk } = at;
      const n = brk.depth(hx - q.nx * 0.12, hy - q.ny * 0.12 + 0.12, hz - q.nz * 0.12, t).wet ? -5 : (brk.depth(hx - q.nx * 0.4, hy - q.ny * 0.4 + 0.25, hz - q.nz * 0.4, t).wet ? 0 : 1.5);
      f.room = clamp(f.room + n * dt, 0, 1);
    } else {
      f.room = Math.min(1, f.room + 2 * dt);
    }
    f.state0 = riding ? 1 : 0;
    /* the rope let go of, the first of it is a drop, square over the board */
    f.free = tow ? 0 : Math.min(1, f.free + dt / 0.8);
    let to = 0;
    if (air) {
      to = 0.5 * f.vs * fast;
    } else if (riding) {
      const side = GRAVITY * Z.y + (q.yaw || 0) * (q.rel || 0) * (tow ? 0 : 1);
      const down = GRAVITY * Math.max(side * dir > 0 ? -0.3 : 0.3, Y.y);
      to = Math.atan2(side, down);
      /* its own rail's worth of it before there is any turn to see */
      const into = to * dir > 0;
      to = (into ? 0.9 : 0.8 * (tow ? 1 : f.free)) * to + 0.16 * f.vs * fast;
      /* (under the lip the wall hangs over, and whoever is on it is stood on
       * a rail in the side of it and not hung out from it by their feet) */
      const most = into ? ROLL_IN + 1.1 * clamp(0.5 - Y.y, 0, 1) : ROLL_OUT;
      to = most * Math.tanh(to / most);
      if (into && f.room < 1) {
        /* (and no lower than level, their head no lower than their feet) */
        to = dir * Math.max(Math.abs(to) * f.room, Math.min(Math.abs(to), 0.12 - Math.atan2(Y.y, Math.abs(Z.y) + 1e-3)));
      }
      if (!into) {
        /* the lowest they lie is not quite level */
        const flat2 = Math.atan2(Math.max(0, Y.y - 0.27), Math.abs(Z.y) + 1e-3);
        to = -dir * Math.min(Math.abs(to), flat2);
      }
    }
    f.roll += clamp(ease(f.roll, to, riding ? 26 : 12, dt) - f.roll, -ROLLS * dt, ROLLS * dt);
    /* and a board at speed is never still: the chop on the face is in the nose
     * of it and in its rails, a degree or so, the quicker the more */
    const chat = riding && !tow && !q.tube ? 0.024 * clamp(((q.rel || 0) - 8) / 14, 0, 1) : 0;
    const roll = f.roll + chat * Math.sin(t * 17.3 + 2 * i) * Math.sin(t * 5.9 + i);
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    /* right rail down is +: up tips toward the right */
    P.copy(Y).multiplyScalar(c).addScaledVector(Z, s);
    Z.multiplyScalar(c).addScaledVector(Y, -s);
    Y.copy(P);
    if (chat > 0) {
      const nod = chat * (Math.sin(t * 21.1 + i) * Math.sin(t * 7.7) + 0.4 * Math.sin(t * 12.7 + 2 * i));
      P.copy(X);
      X.addScaledVector(Y, nod).normalize();
      Y.addScaledVector(P, -nod).normalize();
    }
    /* a planing board is a finger's breadth in the water and not on it */
    const up = air ? 0.05 : 0.06;
    /* it is swung round about its tail, where its water comes off it, and laid
     * over with its rail in the wall and not beside it */
    /* (a wall straight up beside them is another thing: a rail in the side of
     * it, and the rest of the board out here, with room for their knees) */
    const sheer = clamp((0.6 - q.ny) * 2.2, 0, 1);
    const bury = roll * dir > 0 ? f.grip * (0.09 - 0.14 * sheer) * Math.sin(Math.min(1.57, Math.abs(roll))) : 0;
    /* (with the roof on them it is swung about where they are: about its tail it
     * was half a metre further up into it) */
    const swing = 0.8 * f.grip * f.room;
    M.makeBasis(X, Y, Z).scale(BIG);
    M.setPosition(
      q.x + Y.x * up - q.nx * bury + (X.x - q.fx) * swing,
      q.y + Y.y * up - q.ny * bury + (X.y - q.fy) * swing + (q.state === DOING.out ? 0.02 - 0.09 * f.moves.sat : 0),
      q.z + Y.z * up - q.nz * bury + (X.z - q.fz) * swing,
    );
    if (i !== SELF) {
      for (const H of f.heap) {
        H.far = true;
        H.other = true;
        if (!down) {
          stood(H, t);
        }
      }
    }
    if (down && !f.far) {
      M.elements[13] += heaped(f.heap[0], q.x + Y.x * WAIST, q.y + Y.y * WAIST, q.z + Y.z * WAIST, t);
      M.elements[12] += f.heap[0].x;
    }
    /* (what is worked out for the lens is from where they are, and they are
     * drawn swung round from there by up to a metre) */
    f.from[0] = M.elements[12] - q.x;
    f.from[1] = M.elements[13] - q.y;
    f.from[2] = M.elements[14] - q.z;
    f.mesh.matrix.copy(M);
    f.mesh.matrixWorldNeedsUpdate = true;
    f.mesh.visible = true;
    const hl = Math.sqrt(X.x * X.x + X.z * X.z) || 1;
    f.hx = X.x / hl;
    f.hz = X.z / hl;
    /* a landing is taken in the knees */
    if (!air && f.was === 1) {
      f.dig = 1;
    }
    f.was = f.air;
    f.dig = ease(f.dig, 0, 3, dt);
    /*
     * AND THE BODY ON IT (./moves.js): what is asked of the board, which their
     * shoulders have at once, and what the board and the wave are doing. Which
     * way is which goes by the wave, that is always on the side they face.
     */
    const A = f.ask;
    A.state = STATES[q.state];
    A.want = clamp(q.want === undefined ? lean : q.want, -1, 1) * dir;
    A.sent = clamp(q.sent === undefined ? A.want * dir : q.sent, -1, 1) * dir;
    A.lean = lean * dir;
    /* the way up, on the board: a head is held level over whatever that does */
    A.sky[0] = X.y;
    A.sky[1] = Y.y;
    A.sky[2] = Z.y * dir;
    A.yaw = (q.yaw || 0) * dir;
    A.fast = fast;
    A.free = f.free;
    A.rise = riding && !tow ? q.vy / Math.max(6, q.rel || 0) : 0;
    A.wall = wall * dir;
    /* how far over the board is from the water it is on, over to the wave + */
    A.bank = riding ? roll * dir : 0;
    A.out = up * Math.cos(roll) - bury;
    A.ext = f.ext;
    A.on = f.on2;
    A.over = f.over * dir;
    A.crouch = Math.max(q.crouch || 0, 1 - f.room);
    A.dig = f.dig;
    A.stall = q.stall || 0;
    A.drive = q.drive || 0;
    A.room = f.room;
    A.tube = Boolean(q.tube) && riding;
    A.grab = q.grab || 0;
    A.claim = Boolean(q.claim);
    A.proud = q.proud || 0;
    A.sat = Boolean(q.sat);
    A.hoot = q.hoot || 0;
    A.who = i;
    hello(i, f, q, dt, riding, lean);
    A.at = f.hung;
    f.hung.m = M.elements;
    f.hung.v[0] = q.vx;
    f.hung.v[1] = q.vy;
    f.hung.v[2] = q.vz;
    /*
     * SOMEBODY FORTY METRES OFF is sixty pixels high, and their body is moved
     * on every other picture, and every fourth a hundred metres off: the board
     * under them is where it is in all of them. Whoever flies is always whole.
     */
    f.wait += dt;
    let every = 1;
    if (i !== SELF && !down && !anew && f.wait < 0.09) {
      const e = at.eye ? at.eye() : self;
      const far = (q.x - e.x) ** 2 + (q.y - e.y) ** 2 + (q.z - e.z) ** 2;
      every = far > 12100 ? 4 : (far > 1800 ? 2 : 1);
    }
    f.turn = (f.turn + 1) & 3;
    if ((f.turn + i) % every === 0) {
      f.moves.step(A, f.wait, t);
      f.wait = 0;
      dress(f);
    }
    apart(f, down ? q.board : null, t);
  }

  /* Where somebody's eyes are from where they are, as they were last drawn. */
  function headOf({ mesh, moves, from }, out) {
    const e = mesh.matrix.elements;
    const o = HEAD * FW;
    const { F } = moves;
    const x = F[o] + 0.09 * F[o + 9] + 0.02 * F[o + 6];
    const y = F[o + 1] + 0.09 * F[o + 10] + 0.02 * F[o + 7];
    const z = (F[o + 2] + 0.09 * F[o + 11] + 0.02 * F[o + 8]) * (dir < 0 ? -1 : 1);
    for (let i = 0; i < 3; i += 1) {
      out[i] = from[i] + e[i] * x + e[4 + i] * y + e[8 + i] * z;
    }
    return out;
  }

  /* And the hand behind them. */
  function handOf({ mesh, moves, from }, out) {
    const e = mesh.matrix.elements;
    const o = (HANDS_AT + 1) * FW;
    const { F } = moves;
    const z = F[o + 2] * (dir < 0 ? -1 : 1);
    for (let i = 0; i < 3; i += 1) {
      out[i] = from[i] + e[i] * F[o] + e[4 + i] * F[o + 1] + e[8 + i] * z;
    }
    return out;
  }

  /*
   * THEY SEE THE CAMERA. Somebody who has had a lens beside them for a second,
   * with a hand to spare, looks round at it and waves: once a wave, and whoever
   * is flying it knows they were seen. Theirs is the only body it is done to: a
   * pilot's own, and a friend's, do what they do.
   */
  function hello(i, f, q, dt, riding, lean) {
    const A = f.ask;
    if (i >= RIDERS || !at.eye) {
      return;
    }
    const e = at.eye();
    const dx = e.x - q.x;
    const dy = e.y - q.y - 1.3;
    const dz = e.z - q.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const able = riding && q.state === DOING.ride && !q.tube && !q.stall && Math.abs(lean) < 0.45 && f.free > 0.9;
    if (f.hail > 0) {
      f.hail = able || f.hail < 0.4 ? f.hail - dt : Math.min(f.hail, 0.2);
    } else if (f.met !== q.k) {
      f.hello = d < HELLO_M ? f.hello + dt : 0;
      if (f.hello > HELLO_S && able && d > 1.5) {
        f.met = q.k;
        f.hello = 0;
        f.hail = 1.7;
        f.moves.hand = (dx * X.x + dy * X.y + dz * X.z) > 0 ? 0 : 1;
      }
    }
    A.hail = clamp(f.hail * 3, 0, 1) * clamp(2.6 - 4 * Math.abs(lean), 0, 1);
    if (A.hail > 0) {
      A.to[0] = (dx * X.x + dy * X.y + dz * X.z) / d;
      A.to[1] = (dx * Y.x + dy * Y.y + dz * Y.z) / d;
      A.to[2] = (dx * Z.x + dy * Z.y + dz * Z.z) / d * dir;
    }
  }

  /* A figure's bones, off to the card. */
  function dress(f) {
    f.moves.bones(f.bones.boneMatrices, dir < 0);
    f.bones.boneTexture.needsUpdate = true;
  }

  /*
   * A BARREL SPITS. The lip shuts behind somebody who has come out of it, and
   * the air that was in there goes out of the one end there is with the spray
   * in it: past them on every side and on down the line ahead. It leaves in a
   * ring round the way they are going, for what went between them and the lens
   * would be all there was to see of the best moment there is.
   */
  function spits(f, q, t) {
    const r = Math.random;
    const left = f.much * (1 - 0.85 * ((t - f.spit) / SPIT_S));
    for (let k = 0; k < (low ? 3 : 14); k += 1) {
      const a = 6.283 * r();
      const wide = 1 + 2.4 * r();
      const x = q.x + q.nx * 1.6 + Math.cos(a) * wide;
      const y = q.y + q.ny * 1.6 + 0.9 + Math.sin(a) * wide;
      if (y < 0.3 || (k > 0 && r() > left)) {
        continue;
      }
      /* the air in front of it takes a third of how fast it goes, and it is
       * going where the wave is */
      at.spray.put(t, x, y, q.z - dir * (0.5 + 4.5 * r()), q.vx * 1.32 + Math.cos(a) * 3.2, Math.max(0, q.vy) + 1.5 + Math.sin(a) * 3.2, q.vz * 1.32 + dir * (10 + 16 * r()),
        0.28 + 0.75 * r() * r(), 0.4 + 0.35 * r(), 2);
    }
  }

  /* What figure i leaves on the water and throws off it, at t. */
  function wet(i, q, t) {
    const f = all[i];
    const { brk, spray } = at;
    if (!spray) {
      return;
    }
    const riding = q.state === DOING.ride || q.state === DOING.tow;
    if (riding && q.k >= -1e6) {
      /* the tail's own column, for the line it draws */
      const tz = q.z - q.fz * TAIL;
      if (f.tail !== undefined && q.u !== undefined && Math.abs(f.tail - q.u) < 4) {
        /* it was felt for a hand's breadth further back, in `lie` */
        f.u = q.u + (f.tail - q.u) * (TAIL / FEEL);
      } else {
        f.u = brk.nearest(q.k, q.x - q.fx * TAIL, q.y - q.fy * TAIL, tz, t, f.tail === undefined ? (q.u === undefined ? f.u : q.u) : f.tail, 1, C_CREST + 6);
      }
      /* a rail laid over ploughs, and a board let go straight down a face
       * lays the whole of its bottom on the water: the widest track there is */
      spray.mark(i, q.k, f.u, tz, t, 0.25 + 0.3 * Math.abs(q.lean || 0) + 0.5 * clamp(-q.fy - 0.3, 0, 0.6), true, q.rel || 14, Boolean(q.tube));
    } else {
      spray.mark(i, q.k, f.u, q.z, t, 0.2, false);
    }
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
    /* (straight along it, off the rail that is down the face) */
    const run = riding && q.state !== DOING.tow ? clamp(((q.rel || 0) - 9) / 13, 0, 1) : 0;
    const side = hard > 0.04 ? (lean > 0 ? -1 : 1) : (ry > 0 ? -1 : 1);
    const up = lean * dir > 0 ? 3.4 : 6.5;
    {
      /* the water a turn throws is one sheet of it off the outside rail
       * (./spray.js), out, up, and on a little the way the board is going */
      /* (and in a barrel there is no room for one: it was a flat white fin
       * from the tail to the edge of the picture) */
      const much = Math.max(hard > 0.04 ? Math.min(1, hard * 3) : 0, 0.3 * run) * (q.tube ? 0.35 : 1);
      const o = side * (2.2 + 7 * hard) * much;
      const v = (1.2 + up * hard) * much;
      const on = 0.22 * (q.rel || 0) * much;
      spray.throws(i, t, rx * o + q.nx * v + q.fx * on, ry * o + q.ny * v + q.fy * on, rz * o + q.nz * v + q.fz * on, much);
    }
    /* how long the lip has been over them, and the moment it is not */
    const step = t - f.tubeAt;
    f.tubeAt = t;
    if (!(step >= 0 && step < 0.25) || q.state !== DOING.ride) {
      f.tubed = 0;
    } else if (q.tube) {
      f.tubed += step;
    } else if (f.tubed > 0) {
      f.spit = f.tubed > SPIT_FROM ? t : -9;
      f.much = clamp((f.tubed - SPIT_FROM) / 3, 0.35, 1);
      f.tubed = 0;
    }
    if (t - f.fan < (low ? 0.05 : 0.022) && t >= f.fan) {
      return;
    }
    f.fan = t;
    if (i === SELF || !self.on) {
      spray.along(q.vx * 0.9, q.vy * 0.5, q.vz * 0.9);
    }
    if (t - f.spit < SPIT_S && t >= f.spit && !f.far) {
      spits(f, q, t);
    }
    if (q.tube && q.state === DOING.ride && !f.far) {
      /* THE HAND IN THE WALL. It is held where the water is (`tube` in
       * ./moves.js), and nothing came of it: what it cuts comes off the wall in
       * a feather, out over the board and back past them. */
      handOf(f, H1);
      const n = low ? 2 : 6;
      for (let k = 0; k < n; k += 1) {
        /* (spread over the time since the last of it, or it goes by in puffs; and
         * the wave comes on as fast as they do, so it is thrown ahead of that and
         * left behind down the line alone, or the wall had it back at once) */
        const a = ((k + r()) / n) * 0.03;
        const sheet = k % 3 === 0;
        const out = sheet ? 1.2 + 1.2 * r() : 1.6 + 3 * r();
        spray.put(t, q.x + H1[0] - q.nx * 0.12 - q.vx * a, q.y + H1[1] - q.ny * 0.12 - q.vy * a, q.z + H1[2] - q.nz * 0.12 - q.vz * a,
          Math.max(q.vx, brk.speed) * 1.18 + q.nx * out, q.vy * 0.7 + q.ny * out + 1.4 + 1.8 * r(), q.vz * (0.55 + 0.3 * r()) + q.nz * out, sheet ? 0.22 + 0.16 * r() : 0.09 + 0.08 * r(), sheet ? 0.3 + 0.12 * r() : 0.3 + 0.25 * r(), !sheet);
      }
    }
    if (hard > 0.04) {
      /* and the drops that come off the top of it */
      const n = low ? 1 : (hard > 0.45 ? 4 : 2);
      for (let k = 0; k < n; k += 1) {
        const far = r();
        throwOne(side, 0.3 + 0.62 * r(), 2.4 + 8 * hard * (0.5 + 0.8 * far), 1.4 + up * hard * (0.5 + 0.7 * r()), 0.05 + 0.09 * r() * (0.5 + hard), 0.3 + 0.3 * hard + 0.2 * r(), true);
      }
    } else if (riding && (q.rel || 0) > 7) {
      /* running straight it peels off both rails and stands up off the tail,
       * the more the faster: drops, all of it */
      const run = clamp((q.rel - 7) / 15, 0, 1);
      if (r() < 0.4 + 0.6 * run) {
        throwOne(r() < 0.5 ? 1 : -1, 0.25 + 0.5 * r() * run, 1.6 + r() * (1.6 + 1.8 * run), 0.8 + r() * (1 + 2.4 * run), 0.05 + 0.1 * r(), 0.3 + 0.2 * run, true);
      }
    }
    if (q.state !== DOING.down) {
      f.dunked = false;
    } else if (!f.dunked) {
      /* GOING IN, where they do and not where they came off: as wide and as
       * high as they are quick, for that is all the water has to go up on, and
       * on the way they were going. */
      const x = q.x + q.nx * WAIST;
      const y = q.y + q.ny * WAIST;
      const z = q.z + q.nz * WAIST;
      const D = brk.depth(x, y - 0.3, z, t);
      if (D.wet) {
        f.dunked = true;
        const v = Math.min(26, Math.hypot(q.vx - 0.5 * brk.speed, q.vy, q.vz));
        const top = Math.min(D.top, y + 1);
        const n = Math.round((low ? 0.7 : 1.5) * v) + 5;
        for (let k = 0; k < n; k += 1) {
          /* a ring of it, each a sheet with claws to it leaning out the way it
           * went, and a few drops higher: in puffs it was a small cloud */
          const a = (k * 6.283) / n + 0.8 * r();
          const sheet = k % 4 > 0;
          const out = v * (sheet ? 0.2 + 0.12 * r() : 0.1 + 0.25 * r());
          const wide = 0.5 + 0.035 * v;
          spray.put(t, x + Math.cos(a) * wide, top, z + Math.sin(a) * wide, q.vx * 0.45 + Math.cos(a) * out, 1.5 + v * (sheet ? 0.24 + 0.22 * r() : 0.4 + 0.4 * r()), q.vz * 0.35 + Math.sin(a) * out,
            sheet ? 0.45 + 0.06 * v * (0.4 + 0.6 * r()) : 0.07 + 0.09 * r(), 0.7 + 0.03 * v + 0.4 * r(), true);
        }
      }
    }
    if (riding && f.last === DOING.air) {
      for (let k = 0; k < (low ? 5 : 14); k += 1) {
        throwOne(r() < 0.5 ? 1 : -1, 0, 2 + 4 * r(), 1.5 + 3 * r(), 0.18 + 0.4 * r(), 0.5 + 0.4 * r(), r() < 0.5);
      }
    }
    f.last = q.state;
  }

  /* where the pilot's own ski was last, and when: for whoever hears it */
  const tug = { x: 0, y: 0, z: 0, t: -1 };

  /*
   * THE SKI, for a surfer on the rope or not long off it. Ahead of them down
   * the line and higher on the swell; let go, it runs on over the back.
   */
  function ski(q, t, f) {
    const { brk } = at;

    const { since } = q;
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
    if (q === self) {
      tug.x = S.x;
      tug.y = S.y;
      tug.z = S.z;
      tug.t = t;
    }
    if (at.spray && Math.random() < (low ? 0.25 : 0.7)) {
      const r = Math.random;
      at.spray.put(t, S.x - X.x * 2, S.y + 0.2, S.z - X.z * 2, brk.speed * 0.75 + (r() - 0.5) * 2, 2.5 + 3.5 * r(), dir * (2 + 3 * r()), 0.16 + 0.34 * r(), 0.7, r() < 0.5);
    }
    /* the ski's tail, where it is made fast */
    const tx = S.x - X.x * 1.3 + Y.x * 0.6;
    const ty = S.y - X.y * 1.3 + Y.y * 0.6;
    const tz = S.z - X.z * 1.3 + Y.z * 0.6;
    const h = f.end;
    let slack = 1;
    if (since < 0) {
      /* in both hands */
      P.set(HANDS[0], HANDS[1], HANDS[2]).applyMatrix4(f.mesh.matrix);
      h.k = q.k;
      h.u = f.u;
      h.x = P.x;
      h.y = P.y;
      h.z = P.z;
      h.off = P.z - S.z;
      h.t = t;
      h.go = true;
    } else if (h.k === q.k) {
      /* LET GO OF, it does not go anywhere: it drops to the water and skips
       * off after the ski with a belly in it, on up the wave and over. What was
       * between where it was and there is let out as it falls. */
      const hu = h.u + (u - h.u) * (1 - Math.exp(-1.5 * gone));
      brk.point(E, q.k, Math.min(hu, C_CREST), S.z + h.off, t);
      const high = Math.max(0.07, 1 + gone - 4.9 * gone * gone) + 0.16 * Math.abs(Math.sin(gone * 9)) * Math.exp(-gone);
      P.set(E.x + E.nx * high, E.y + E.ny * high, S.z + h.off);
      if (h.go) {
        const dt = t - h.t;
        h.go = false;
        h.x += q.vx * dt - P.x;
        h.y += q.vy * dt - P.y;
      }
      const left = Math.exp(-3.5 * gone);
      P.x += h.x * left;
      P.y += h.y * left;
      slack = 1 + 4 * Math.min(1, gone * 3) * Math.exp(-0.7 * gone);
    } else {
      towed += 1;
      return;
    }
    X.set(tx - P.x, ty - P.y, tz - P.z);
    Z.set(-X.z, 0, X.x).normalize();
    Y.crossVectors(Z, X).normalize().multiplyScalar(slack);
    M.makeBasis(X, Y, Z);
    M.setPosition(P);
    rope.setMatrixAt(held, M);
    held += 1;
    towed += 1;
  }

  /*
   * AND IT COMES BACK FOR THEM, `self.pick` seconds after somebody saw they
   * were done: in from the channel with its rail in the water, round the back
   * of them, and off the gas beside them. It was a picture of somebody floating
   * about, till that cut to the next wave: nobody ever came. The sled behind it
   * is for whoever has fallen. The same ski, the same draw.
   */
  const BACK_S = 2.4;
  const BACK_M = 44;
  const whereSki = (o, s, q, t) => {
    const left = 1 - Math.min(s, BACK_S) / BACK_S;
    const far = 3.7 + BACK_M * left ** 2.1;
    /* (whoever fell is looked at from out the back of them, and it goes on past
     * between them and the wave; whoever rode in, from the land) */
    const a = q.state === DOING.down ? 0.75 - 1.5 * left : 0.12 - 0.95 * left;
    o.x = q.x + Math.sin(a) * far;
    o.z = q.z + dir * Math.cos(a) * far;
    o.y = at.brk.depth(o.x, 60, o.z, t).under;
    return o;
  };
  const K0 = {};
  const K1 = {};
  function fetch(q, t) {
    if (towed >= MOST) {
      return;
    }
    const s = Math.min(q.pick, BACK_S);
    whereSki(K0, s, q, t);
    /* the way it goes: at the end of it, the way it was going */
    const s0 = Math.min(s, BACK_S - 0.3);
    whereSki(K1, s0 + 0.04, q, t);
    X.set(K1.x, 0, K1.z);
    whereSki(K1, s0, q, t);
    X.x -= K1.x;
    X.z -= K1.z;
    const v = X.length() / 0.04;
    X.normalize();
    /* over the water it is on, nose up on the gas and down as it comes off it,
     * and over into the turn */
    const nose = at.brk.depth(K0.x + X.x * 1.3, 60, K0.z + X.z * 1.3, t).under;
    const tail = at.brk.depth(K0.x - X.x * 1.3, 60, K0.z - X.z * 1.3, t).under;
    const gas = clamp(v / 26, 0, 1);
    const ended = q.pick - BACK_S;
    X.y = (nose - tail) / 2.6 + 0.2 * gas - (ended > -0.5 ? 0.09 * Math.exp(-3 * Math.abs(ended)) : 0);
    X.normalize();
    Y.set(0, 1, 0);
    Z.set(-X.z, 0, X.x).normalize();
    const heel = 0.55 * Math.min(1, v / 14) * dir;
    Y.addScaledVector(Z, -heel).addScaledVector(X, -X.dot(Y)).normalize();
    Z.crossVectors(X, Y).normalize();
    M.makeBasis(X, Y, Z);
    const y = (nose + tail) / 2 + 0.1 + 0.22 * gas + 0.05 * Math.sin(t * 3.1);
    M.setPosition(K0.x, y, K0.z);
    skis.setMatrixAt(towed, M);
    towed += 1;
    tug.x = K0.x;
    tug.y = y;
    tug.z = K0.z;
    tug.t = t;
    if (at.spray && v > 3) {
      const n = low ? 1 : 3;
      for (let i = 0; i < n; i += 1) {
        /* a sheet of it off the outside of the turn */
        const w = Math.random();
        const out = -dir * (2 + 5 * w) * gas;
        at.spray.put(t, K0.x - X.x * (0.6 + 1.6 * w), y + 0.1, K0.z - X.z * (0.6 + 1.6 * w), Z.x * out + X.x * v * 0.25, (2 + 4.5 * Math.random()) * gas, Z.z * out + X.z * v * 0.25, 0.14 + 0.4 * Math.random(), 0.8, Math.random() < 0.5);
      }
    }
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
  /* All of them known, for whoever is learning them a little at a time. */
  const learnt = () => book().done;
  /*
   * THE REST OF THEM, a breath at a time, for whoever comes next. The page
   * learns a new size of wave while somebody is looking at it, so a pilot who
   * picked Giant and pressed Film it inside a second flew out over a sea with
   * nobody on it, and there was nobody on it for the whole round.
   */
  let going = false;
  function learnRest() {
    if (going || learnt()) {
      return;
    }
    going = true;
    const some = () => {
      learnSome(6);
      going = !learnt();
      if (going) {
        setTimeout(some, 0);
      }
    };
    setTimeout(some, 0);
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
    q.who = T.who;
    q.name = NAMES[q.who];
    return q;
  }

  /*
   * THE OTHERS OF A HEAT, while one of them is on a wave: sat on their boards on
   * the shoulder of it. Whoever is surfing comes at them down the line, they go
   * up the face a few metres in front with both arms in the air, and over the
   * back of it. One at a time, and then the next. They are the figures of the
   * ones on the other waves, whom nobody on this one ever sees, so there are as
   * many drawn as there were, or fewer.
   *
   * Where one is waiting is settled COMES s before the wave has them, by where
   * the surfer will be by then if they go on with the lip as they are; and they
   * come up from under it, as anybody does who has just gone through a wave.
   */
  const COMES = 3.2;
  const CLEARS = 7;
  let mates = null;
  const mateOf = Array.from({ length: RIDERS }, () => ({
    on: false, k: NaN, at: 0, sat: true, state: DOING.out, since: 99, tube: false, hoot: 0, duck: 0, t: 0, x: 0, y: 0, z: 0, u: 0, lean: 0, crouch: 0, vx: 0, vy: 0, vz: 0, rel: 0,
  }));
  /* the wave they are out on, whose turn it is, when, and when it was last */
  const turn = { k: NaN, i: 0, at: 0, t: 0 };
  /* whether the dolphins are to come on this wave */
  let treat = false;
  let met = false;
  /* and whether something bigger is, before it */
  let huge = false;
  function comes(t) {
    const { raw } = at.brk;
    const { k } = self;
    if (turn.k !== k || t < turn.t || t > turn.t + 0.5) {
      turn.k = k;
      turn.at = t + 0.6;
      for (const q of mateOf) {
        q.k = NaN;
      }
    }
    turn.t = t;
    const tow = self.state === DOING.tow;
    if (t < turn.at || !(tow || self.state === DOING.ride || self.state === DOING.air)) {
      return;
    }
    const { zOut } = raw;
    if (huge) {
      huge = false;
      if (tow) {
        whale.come(self, t);
        turn.at = t + UP_S;
        return;
      }
    }
    if (treat && !tow) {
      /* one or the other: they come when the last of the others has gone, and
       * nobody is out there till they have, so that a picture never has more
       * in it for them */
      if (zOut - self.z * dir < 4.5 * Math.abs(self.vz)) {
        treat = false;
      } else {
        if (self.since > 2.5 && !mateOf.some((m) => m.k === self.k && t < m.at + 1.4)) {
          treat = false;
          met = true;
          pod.come(self, t);
          turn.at = t + STAY;
        }
        return;
      }
    }
    const q = mateOf[turn.i];
    const then = t + COMES;
    const lip = Math.min(-0.2, raw.phaseAt(k, self.z * dir, t));
    const z = Math.max(raw.peelZ(k, then - lip * raw.fall) + CLEARS + (tow ? ROPE + 4 : 0), raw.peelZ(k, then + 1.3 * raw.fall));
    if (z > raw.zOut - 4) {
      return;
    }
    q.k = k;
    q.at = then;
    q.z = z * dir;
    q.x = raw.crestX(k, then) - raw.bow(z);
    q.duck = 1;
    q.on = false;
    turn.i = (turn.i + 1) % RIDERS;
    turn.at = then + 0.4;
  }
  function mate(i, t) {
    const { brk } = at;
    const q = mateOf[i];
    const was = q.on;
    q.on = false;
    /* (over the back of it, and gone) */
    if (q.k !== self.k || t > q.at + 1.4) {
      return q;
    }
    /* which column of the slice they are on: it only ever goes up, and from
     * one picture to the next mostly by a few of them at most */
    const top = C_CREST + 16;
    let a = was && t >= q.t && t - q.t < 0.06 ? q.u : 0;
    let b = a ? Math.min(top, a + 5) : top;
    const most = b;
    for (let n = a ? 5 : 0; n < 10; n += 1) {
      const u = 0.5 * (a + b);
      brk.point(S, q.k, u, q.z, t);
      if (S.x > q.x) {
        a = u;
      } else {
        b = u;
      }
      if (n === 9 && b === most && most < top) {
        /* over the top of it, where they are close together */
        b = top;
        n = 0;
      }
    }
    q.on = true;
    q.u = a;
    /* and nobody is run into: whoever is about to be goes under it */
    const near = self.state !== DOING.tow && (self.x - q.x) ** 2 + (self.z - q.z) ** 2 < 30;
    const dt = was ? clamp(t - q.t, 0, 0.1) : 0;
    q.duck = clamp(q.duck + (near ? 5 : -1.4) * dt, 0, 1);
    const y = S.y - 1.7 * q.duck * q.duck + (1 - q.duck) * 0.05 * Math.sin(1.3 * t + 2 * i);
    q.vy = dt > 0 ? (y - q.y) / dt : 0;
    q.y = y;
    q.t = t;
    q.nx = S.nx;
    q.ny = S.ny;
    q.nz = S.nz;
    /* the nose out to sea, over what is coming, and round to the wave a bit */
    const l = Math.hypot(1, 0.35);
    const n = (-S.nx - 0.35 * dir * S.nz) / l;
    q.fx = -1 / l - n * S.nx;
    q.fy = -n * S.ny;
    q.fz = (-0.35 * dir) / l - n * S.nz;
    q.hoot = self.state === DOING.ride || self.state === DOING.air ? clamp((t - q.at + 1.9) * 3, 0, 1) : 0;
    return q;
  }

  /* A frame of the sea's clock: whoever is out there, where they are. */
  function frame(t) {
    if (filming) {
      return;
    }
    if (seen.size) {
      seen.clear();
    }
    towed = 0;
    held = 0;
    const heat = mates && self.on && !alone;
    if (heat) {
      comes(t);
    }
    if (pod.out && !(heat && self.state !== DOING.down && pod.frame(self, t))) {
      pod.gone();
    }
    if (whale.out && !(heat && whale.frame(t))) {
      whale.gone();
    }
    for (let i = 0; i < RIDERS; i += 1) {
      const q = heat ? mate(i, t) : rider(i, t);
      if (!q.on) {
        hide(i);
        continue;
      }
      if (q.sat) {
        const g = kitOf(mates[i]);
        if (all[i].mesh.geometry !== g) {
          all[i].mesh.geometry = g;
        }
        pose(i, q, t);
        continue;
      }
      /* the kit goes with the rider and not with the slot */
      const g = kitOf(1 + (q.who % (KITS.length - 1)));
      if (all[i].mesh.geometry !== g) {
        all[i].mesh.geometry = g;
      }
      all[i].name = q.name;
      q.z0 = q.since < 0 ? undefined : (all[i].let === undefined || all[i].letK !== q.k ? q.z - q.vz * q.since : all[i].let);
      if (q.since >= 0 && all[i].letK !== q.k) {
        all[i].let = q.z0;
        all[i].letK = q.k;
      }
      pose(i, q, t);
      wet(i, q, t);
      ski(q, t, all[i]);
    }
    if (self.on) {
      pose(SELF, self, t);
      wet(SELF, self, t);
      ski(self, t, all[SELF]);
      if (self.pick >= 0) {
        fetch(self, t);
      }
    } else {
      hide(SELF);
    }
    /* (whoever fell has their head in white water, and is nowhere to land) */
    if ((self.gull || gull.out) && self.on && self.pick > 0.25 && self.state !== DOING.down && !peek) {
      if (self.gull) {
        /* from the side the ski does not come from */
        self.gull = false;
        gull.come(t, Math.atan2(-dir, 0.35));
      }
      headOf(all[SELF], H0);
      gull.frame(H0[0] + self.x, H0[1] + self.y, H0[2] + self.z, t);
    } else if (gull.out) {
      gull.gone();
    }
    tieUp();
    skis.count = towed;
    skis.visible = towed > 0;
    rope.count = held;
    rope.visible = held > 0;
    if (towed) {
      skis.instanceMatrix.needsUpdate = true;
      rope.instanceMatrix.needsUpdate = held > 0;
    }
  }

  /* The pilot's own, filled by src/game/surf.js; `on` says it is drawn. */
  const self = {
    on: false, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1, nx: 0, ny: 1, nz: 0, vx: 0, vy: 0, vz: 0, crouch: 0, lean: 0, yaw: 0, state: DOING.tow, tube: false, grab: 0, claim: false, rel: 0, k: 0, since: -1, z0: undefined, u: 45, pick: -1,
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
    const was = g.turn;
    g.turn = fresh ? 0 : g.turn + (clamp(turn, -4, 4) - g.turn) * a;
    /* nobody sends what is asked of a board, but it is where its turn is going */
    g.more = fresh ? 0 : g.more + (clamp((g.turn - was) / dt, -12, 12) - g.more) * a;
    g.at = when;
    g.hx = X.x;
    g.hz = X.z;
    g.air = Boolean(p.ride & 0x40);
    g.down = Boolean(p.ride & 0x80);
    Object.assign(gp, {
      x: g.x, y: g.y, z: g.z, fx: X.x, fy: X.y, fz: X.z, nx: Y.x, ny: Y.y, nz: Y.z, vx: g.vx, vy: g.vy, vz: g.vz, crouch: 0.3, lean: clamp(-g.turn / 2.2, -1, 1), want: clamp(-(g.turn + 0.18 * g.more) / 2.2, -1, 1), yaw: -g.turn, state: g.down ? DOING.down : (g.air ? DOING.air : DOING.ride), tube: false, grab: g.air && p.spinning ? 1 : 0, rel: 12, k: p.wave === undefined ? 0 : p.wave, u: undefined,
    });
    /* WAITING FOR THEIR WAVE, sat on the board (./wire.js satWire()). Everybody
     * waits where the ropes are, so each is moved along from the last, or a room
     * of eight was one surfer with sixteen arms. And whoever only happens to
     * point that way as they turn is where they were for a picture. */
    const out = !g.down && !g.air && p.wave !== undefined && isSat(X.x, X.z);
    g.still = out ? (g.still || 0) + 1 : 0;
    if (out && !fresh && !g.sat && g.still < 3) {
      return true;
    }
    g.sat = out;
    gp.sat = out;
    if (out) {
      const n = guests.indexOf(g);
      p.px = satAt(p, at.brk, t);
      p.pz += (n % 2 ? -1 : 1) * 2.6 * (1 + Math.floor(n / 2));
      p.py = at.brk.depth(p.px, 0, p.pz, t).top;
      Object.assign(gp, {
        x: p.px, y: p.py, z: p.pz, vx: 0, vy: 0, vz: 0, crouch: 0, lean: 0, want: 0, yaw: 0, state: DOING.out, rel: 0,
      });
    }
    pose(g.i, gp, t);
    if (p.wave !== undefined && !gp.sat) {
      wet(g.i, gp, t);
    }
    return true;
  }
  /* Nobody sends where their board has got to: it is on a leash to somebody who
   * is heard of, in a sea that is the same for everybody. */
  const GF = {};
  function boardOfGuest(f, q, t) {
    const { raw } = at.brk;
    Object.assign(GF, q);
    GF.z *= dir;
    GF.fz *= dir;
    GF.nz *= dir;
    GF.vz *= dir;
    GF.yaw = 0;
    if (!f.fall) {
      f.fall = new Fall();
      f.fall.start(GF, raw, t);
    } else {
      f.fall.follow(GF, clamp(t - f.fall.t, 0, 0.1), t);
    }
    f.boardAt = f.boardAt || new Float64Array(9);
    f.boardAt.set(f.fall.at);
    for (let i = 2; i < 9; i += 3) {
      f.boardAt[i] *= dir;
    }
    return f.boardAt;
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
  const FILM_POSE = 13;
  const FILM_BOARD = FILM_POSE + PACKED;
  const FILM_STRIDE = FILM_BOARD + 9;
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
      out[o + 10] = f.k - Math.floor(t / at.brk.period);
      out[o + 11] = f.kit;
      out[o + 12] = f.vs;
      const { v } = f.moves;
      for (let j = 0; j < PACKED; j += 1) {
        out[o + FILM_POSE + j] = packs(v[2 * j]) * 4096 + packs(2 * j + 1 < POSE ? v[2 * j + 1] : 0);
      }
      if (f.loose.visible) {
        const b = f.loose.matrix.elements;
        out[o + FILM_BOARD] = b[12] - at.brk.crestX(f.k, t);
        out[o + FILM_BOARD + 1] = b[13];
        out[o + FILM_BOARD + 2] = b[14];
        for (let j = 0; j < 3; j += 1) {
          out[o + FILM_BOARD + 3 + j] = b[j] / FIGURE;
          out[o + FILM_BOARD + 6 + j] = b[4 + j] / FIGURE;
        }
      }
    }
  }
  const near = { d: 0, v: 0, air: false };
  const fq = {};
  const filmBoard = new Float64Array(9);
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
      f.k = D[o + 10] + Math.floor(ta / at.brk.period);
      X.set(at2(4), at2(5), at2(6)).normalize();
      Y.set(at2(7), at2(8), at2(9));
      Z.crossVectors(X, Y).normalize();
      Y.crossVectors(Z, X);
      M.makeBasis(X, Y, Z).scale(BIG);
      f.x = at2(1) + at.brk.crestX(f.k, t);
      f.y = at2(2);
      f.z = at2(3);
      f.state = D[o] - 1;
      /* a film is taken from in front for the most part, and so whoever falls
       * comes down the outside of it here too (`outside`): walked there from
       * where they are when they go, for there is no cut to put them there on */
      for (const H of f.heap) {
        H.far = true;
        if (f.state !== DOING.down) {
          stood(H, t);
        }
      }
      const up = f.state === DOING.down ? heaped(f.heap[0], f.x + Y.x * WAIST, f.y + Y.y * WAIST, f.z + Y.z * WAIST, t) : 0;
      M.setPosition(f.x + (f.state === DOING.down ? f.heap[0].x : 0), f.y + up, f.z);
      f.mesh.matrix.copy(M);
      f.mesh.matrixWorldNeedsUpdate = true;
      f.mesh.visible = true;
      const { v: pose1 } = f.moves;
      for (let j = 0; j < PACKED; j += 1) {
        const p0 = D[o + FILM_POSE + j];
        const p1 = same ? D[e + FILM_POSE + j] : p0;
        const h0 = Math.floor(p0 / 4096);
        const h1 = Math.floor(p1 / 4096);
        pose1[2 * j] = unpacks(h0 + (h1 - h0) * w);
        if (2 * j + 1 < POSE) {
          const l0 = p0 - h0 * 4096;
          pose1[2 * j + 1] = unpacks(l0 + (p1 - h1 * 4096 - l0) * w);
        }
      }
      dress(f);
      /* the board, if it was off: a deck of no length is nobody's */
      const off = f.state === DOING.down && (D[o + FILM_BOARD + 6] || D[o + FILM_BOARD + 7] || D[o + FILM_BOARD + 8]);
      if (off) {
        const v = same && D[e] - 1 === DOING.down ? u : 0;
        for (let j = 0; j < 9; j += 1) {
          filmBoard[j] = D[o + FILM_BOARD + j] + (D[e + FILM_BOARD + j] - D[o + FILM_BOARD + j]) * v;
        }
        filmBoard[0] += at.brk.crestX(f.k, t);
      }
      apart(f, off ? filmBoard : null, t);
      const gap = tb - ta;
      const vz = same && gap > 0.002 ? (D[e + 3] - D[o + 3]) / gap : 8 * dir;
      const vr = same && gap > 0.002 ? (D[e + 1] - D[o + 1]) / gap : 0;
      const vy = same && gap > 0.002 ? (D[e + 2] - D[o + 2]) / gap : 0;
      const v = Math.hypot(vz, vr + at.brk.speed);
      Object.assign(fq, {
        x: f.x, y: f.y, z: f.z, fx: X.x, fy: X.y, fz: X.z, nx: Y.x, ny: Y.y, nz: Y.z, vx: vr + at.brk.speed, vy, vz, lean: at2(12), yaw: at2(12) * 1.9, state: f.state, tube: false, rel: 13, k: f.k, u: undefined,
      });
      wet(i, fq, t);
      const d = Math.hypot(f.x - eye[0], f.y - eye[1], f.z - eye[2]);
      if (d < near.d) {
        near.d = d;
        near.v = v;
        near.air = f.state === DOING.air;
      }
    }
    tieUp();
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
    tug,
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
      /* and nobody is brought from where they were in the last one to where
       * they are in this (steady) */
      for (const f of all) {
        f.still.k = NaN;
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
     * HOW A SURFER IS INKED. The sun is behind the wave, so a surfer on its
     * face is lit by the sky over them and the water round them and hardly
     * ever by it: whatever is in the shade is two flat tones of its own
     * colour, the brighter one up and out to the light, with a hard edge
     * between. It goes under the pen, the rim and the shine of the map's own
     * light and not over them (it lay on top of all three once, and there was
     * no line on anybody). And the pen here is as many pixels wide near as
     * far, which is what makes somebody in front of a wave of the same red as
     * their suit read as somebody.
     */
    lift() {
      for (const m of [mat, skiMat]) {
        const was = m.onBeforeCompile;
        const key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
        m.onBeforeCompile = (sh, r) => {
          was.call(m, sh, r);
          /* nor is a knee cut open by coming too near it: what is nearer than
           * the lens begins is drawn where it begins */
          sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  gl_Position.z = max( gl_Position.z, -0.999 * gl_Position.w );`);
          sh.fragmentShader = sh.fragmentShader.replace('vec3 dhVd = normalize( vViewPosition );', `/* a head the lens is inside of is not drawn over it */
    if ( dot( vViewPosition, vViewPosition ) < 0.02 ) discard;
    vec3 dhVd = normalize( vViewPosition );
    vec3 sfN = inverseTransformDirection( normal, viewMatrix );
    float sfUp = dot( sfN, normalize( uDhSun * vec3( 0.8, 0.0, 0.8 ) + vec3( 0.0, 0.75, 0.0 ) ) );
    float sfE = max( 0.02, fwidth( sfUp ) );
    outgoingLight = max( outgoingLight, diffuseColor.rgb * mix( vec3( 0.6, 0.61, 0.76 ), vec3( 0.98, 0.98, 0.97 ), smoothstep( 0.12 - sfE, 0.12 + sfE, sfUp ) ) + vec3( 0.012, 0.016, 0.034 ) );
    {
      float n = clamp( dot( normal, dhVd ), 0.0, 1.0 );
      float w = max( 0.0001, fwidth( n ) );
      float wide = min( 0.42, w * 1.7 );
      /* what comes through the wave from behind them, along the edge */
      outgoingLight += ( 1.0 - smoothstep( wide + w * 2.0, wide + w * 3.0, n ) ) * smoothstep( 0.05, 0.3, dot( sfN, uDhSun ) ) * ( diffuseColor.rgb * 0.5 + 0.16 ) * vec3( 1.0, 0.86, 0.6 );
      outgoingLight *= 1.0 - 0.88 * ( 1.0 - smoothstep( wide, wide + w, n ) );
    }`);
        };
        m.customProgramCacheKey = () => `${key}|surfer`;
        m.needsUpdate = true;
      }
    },
    frame,
    steady: (q, t) => steady(SELF, q, t),
    hide,
    learn,
    learnSome,
    learnRest,
    learnt,
    rider,
    mate: (i) => mateOf[i],
    waveOf,
    /* the wave the pilot has to themselves, or null; and nobody else at all */
    keep(k) {
      mine = k;
    },
    alone(on) {
      alone = on;
    },
    /* the suits of whoever sits out on the shoulder and watches, or null */
    with(kits, dolphins = false, big = false) {
      mates = kits;
      huge = big;
      treat = dolphins;
      met = met && dolphins;
    },
    /* whether they have been since they were first asked for */
    get met() {
      return met;
    },
    pod,
    whale,
    gull,
    /* the lens is in the pilot's own head, or it is not */
    inside(on) {
      if (low && on !== peek) {
        all[SELF].mesh.geometry = on && fine ? fine : kitOf(all[SELF].kit);
      }
      peek = on;
    },
    /* Where the pilot's own eyes are from where they are, in the world's own
     * directions, as they were last drawn; into `out` (three numbers). */
    eyes(out) {
      return headOf(all[SELF], out);
    },
    /* What the pilot's own surfer has on, and is on. */
    get wearing() {
      return KITS[all[SELF].kit % KITS.length];
    },
    /*
     * WHAT THEY SEE OVER THEM, held under: into `out` three places in the world,
     * as drawn, the ankle with the leash on it and the board's tail and nose at
     * the other end of that. The picture is the shell's (../../render/splash.js).
     */
    /*
     * SEEN FROM IN FRONT, whoever is going over comes down the outside of it,
     * them and their board, however far in it the sum has them: there is a
     * fall of white water between them and the lens for all of it, and what is
     * seen of anybody it has is what comes to the face of it. Put there at
     * once, and back at once, so it is only for a cut; but with a clock,
     * walked there from where they are after it (a film, before they go).
     */
    outside(on, t) {
      for (const H of all[SELF].heap) {
        if (t !== undefined) {
          H.far = on;
          stood(H, t);
          continue;
        }
        if (Boolean(H.far) !== on) {
          H.far = on;
          H.t = NaN;
        }
      }
    },
    /* how far out from where the sum has them they are drawn */
    get out() {
      return all[SELF].heap[0].x;
    },
    /* the middle of them, as they are drawn */
    middle(out) {
      const e = all[SELF].mesh.matrix.elements;
      const big = WAIST / Math.hypot(e[4], e[5], e[6]);
      for (let i = 0; i < 3; i += 1) {
        out[i] = e[12 + i] + e[4 + i] * big;
      }
      return out;
    },
    leash(out) {
      const f = all[SELF];
      const { F } = f.moves;
      const a = (FEET + 1) * FW;
      const M = f.loose.visible ? f.loose.matrix : f.mesh.matrix;
      P.set(F[a] + F[a + 6] * 0.09, F[a + 1] + F[a + 7] * 0.09, (F[a + 2] + F[a + 8] * 0.09) * f.hung.side).applyMatrix4(f.mesh.matrix).toArray(out, 0);
      P.set(-1.1, 0, 0).applyMatrix4(M).toArray(out, 3);
      P.set(1.1, 0, 0).applyMatrix4(M).toArray(out, 6);
      return out;
    },
    /*
     * AND KEPT OUT OF THEIR OWN LIMBS. Crouched as far as they go they have a
     * knee by each ear, and a lens in there is in a sleeve or has a shin cut
     * open across it. So `p`, from them as `eyes` has it, is moved clear
     * of every bone of an arm and a leg, over it sooner than round it.
     */
    clear(p) {
      const { mesh, moves, from } = all[SELF];
      const e = mesh.matrix.elements;
      const { F } = moves;
      const side = dir < 0 ? -1 : 1;
      const big = e[4] * e[4] + e[5] * e[5] + e[6] * e[6];
      const px = p[0] - from[0];
      const py = p[1] - from[1];
      const pz = p[2] - from[2];
      let x = (e[0] * px + e[1] * py + e[2] * pz) / big;
      let y = (e[4] * px + e[5] * py + e[6] * pz) / big;
      let z = ((e[8] * px + e[9] * py + e[10] * pz) / big) * side;
      for (let turn = 0; turn < 3; turn += 1) {
        for (let i = 0; i < CLEAR.length; i += 3) {
          const a = CLEAR[i] * FW;
          const b = CLEAR[i + 1] * FW;
          const ux = F[b] - F[a];
          const uy = F[b + 1] - F[a + 1];
          const uz = F[b + 2] - F[a + 2];
          const k = Math.max(0, Math.min(1, ((x - F[a]) * ux + (y - F[a + 1]) * uy + (z - F[a + 2]) * uz) / (ux * ux + uy * uy + uz * uz || 1)));
          const dx = x - F[a] - ux * k;
          const dy = y - F[a + 1] - uy * k;
          const dz = z - F[a + 2] - uz * k;
          const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const off = CLEAR[i + 2] - l;
          if (off > 0) {
            const up = dy + 0.5 * CLEAR[i + 2];
            const m = off / (Math.sqrt(dx * dx + up * up + dz * dz) || 1);
            x += dx * m;
            y += up * m;
            z += dz * m;
          }
        }
      }
      z *= side;
      for (let i = 0; i < 3; i += 1) {
        p[i] = from[i] + e[i] * x + e[4 + i] * y + e[8 + i] * z;
      }
      return p;
    },
    /* the pilot's figure, in another of the kits */
    wear(i) {
      all[SELF].kit = i;
      if (low && fineOf !== i) {
        if (fine) {
          fine.dispose();
        }
        fine = surferGeometry(KITS[i % KITS.length], false, dir < 0);
        fineOf = i;
      }
      all[SELF].mesh.geometry = low && peek ? fine : kitOf(i);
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
      for (const g of [...geos, fine, skiGeo, rope.geometry]) {
        if (g) {
          g.dispose();
        }
      }
      for (const f of all) {
        f.bones.dispose();
      }
      still.dispose();
      mat.dispose();
      skiMat.dispose();
      skis.dispose();
      rope.dispose();
      pod.dispose();
      whale.dispose();
      gull.dispose();
      group.clear();
    },
  };
}
