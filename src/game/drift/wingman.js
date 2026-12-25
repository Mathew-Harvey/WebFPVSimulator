/*
 * wingman.js: the camera quad that flies with you. This is a game of quads and
 * nobody was up while you drove: one comes out to the start, waits, and goes
 * when you go, films the car from beside it, from in front and from the other
 * side, never from where the road is, and rolls right over when the stands do.
 *
 * It is flown and not moved along a line. It has a place it wants to be, pushes
 * for it as hard as a quad can and no harder, and leans the way it pushes and
 * against the air it goes through, so it is late when you are quick, and is
 * seen to work for it. It is a thing to look at and nothing is ever near it.
 *
 * ONE DRAW of the posts' own paint (./posts.js), and where it flies something
 * else gave one up for it: the fences' wire and what is strung between poles
 * are one thing now (src/maps/gtring/venuemesh.js), and a place with no start
 * lights no longer sets the card up for none (swept.js). On other maps it stays
 * at home. It is not drawn while a friend films with a quad of their own,
 * nor when the picture is the bot quad's.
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
import { P } from '../../car/pose.js';

const { sin, cos, PI, hypot, min, max, exp, abs } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const G = 9.81;
/* m/s2: what the motors have to spare, and the lean that the air costs, by
 * how fast it goes */
const PUSH = 34;
const AIR = 0.3;
/* and how far over it goes, as so much along for so much up: further than
 * this it is seen edge on and is a line */
const LEAN = 1.05;
/* s: a roll, all the way round, and how long one shot is held */
const ROLL = 0.62;
const HOLD = 4.6;
/* Where it films from, m: along the way the car goes, out of the bend, and
 * over the road. All of them over a car's roof and off the line of sight. */
const SHOTS = [
  [0.8, 3.3, 2.2],
  [4.8, 2.5, 2.3],
  [1.6, -3.3, 2.4],
  [3.2, 3.5, 2.9],
];
/* on a straight it is off ahead, to be there first */
const AWAY = [6.4, 3, 2.7];
/* m: from the seat or the bonnet it is as much further on, and lower, or it is
 * over the roof and nobody sees it */
const INSIDE = [4.6, -0.35];
/* and at the lights, by the front wing and no higher, looking at who drives:
 * at the height of the lens it is seen edge on and is a line */
const WAITS = [1.7, 2.9, 0.95];

const INK = '#2b2338';
const DARK = '#473c5c';
const CREAM = '#fbf3e2';
const PINK = '#ff5fa2';
const AMBER = '#ffc52e';
/* and where the trees are amber themselves */
const LIME = '#4df0c8';
const AUTUMN = new Set(['drmomi', 'drclay']);
const MINT = '#5ff0c0';
const GLASS = '#8fd6ff';

/* half of the way across it from motor to motor, m, and a prop */
const ARM = 0.2;
const PROP = 0.155;
const MOTORS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [x * ARM * 0.92, z * ARM]);
/* a prop is two swept strokes, as one that turns is drawn */
const STROKES = 2;
const BITS = 3;
const BIT = 0.5;
/* and it is one picture in three that finds it further round: a prop is seen in
 * jumps anyway, and each is a message to the card */
const EVERY = 3;
/* a stroke's corners, inner and outer at one end and the other, and the two
 * triangles of it seen from each side */
const CORNER = new Float64Array(8);
const ORDER = [0, 1, 3, 0, 3, 2, 0, 2, 3, 0, 3, 1];
/* and the hoop round it: how many sides, how far out, how thick, from and to */
const HOOP = 12;
const RIM = 0.178;
const LIP = 0.018;
const LOW = 0.012;
const TOP = 0.078;

/* The whole of it in its own metres: nose along x, up y. Returns the shape and
 * where in it the props begin, which are turned by hand. */
function shape(front) {
  const pos = [];
  const nor = [];
  const col = [];
  const c = new THREE.Color();
  const tri = (a, b, d, n, hex, k = 1) => {
    c.set(hex);
    pos.push(...a, ...b, ...d);
    for (let i = 0; i < 3; i += 1) {
      nor.push(...n);
      col.push(c.r * k, c.g * k, c.b * k);
    }
  };
  /* a box about `o`, `s` half as large, turned `a` about up */
  const box = (o, s, hex, a = 0, k = 1) => {
    const ca = cos(a);
    const sa = sin(a);
    const at = (x, y, z) => [o[0] + (x * s[0] * ca - z * s[2] * sa), o[1] + y * s[1], o[2] + (x * s[0] * sa + z * s[2] * ca)];
    for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
      const q = (i, j) => at(n[0] + u[0] * i + v[0] * j, n[1] + u[1] * i + v[1] * j, n[2] + u[2] * i + v[2] * j);
      const m = [n[0] * ca - n[2] * sa, n[1], n[0] * sa + n[2] * ca];
      tri(q(-1, -1), q(1, -1), q(1, 1), m, hex, k);
      tri(q(-1, -1), q(1, 1), q(-1, 1), m, hex, k);
    }
  };
  for (const [x, z] of MOTORS) {
    const a = Math.atan2(z, x);
    box([x * 0.5, 0, z * 0.5], [hypot(x, z) * 0.5, 0.013, 0.02], INK, a);
    /* the hoop round the prop: amber in front, or green, and cream behind, so which way it
     * is pointing is told from across a bend */
    for (let i = 0; i < HOOP; i += 1) {
      const b = (i / HOOP) * PI * 2;
      const d = ((i + 1) / HOOP) * PI * 2;
      const e = (b + d) / 2;
      const w = (t, rad, y) => [x + cos(t) * rad, y, z + sin(t) * rad];
      const flat = (q, n, hex) => {
        tri(q[0], q[1], q[2], n, hex);
        tri(q[0], q[2], q[3], n, hex);
      };
      const hue = x > 0 ? front : CREAM;
      flat([w(b, RIM, LOW), w(b, RIM, TOP), w(d, RIM, TOP), w(d, RIM, LOW)], [cos(e), 0, sin(e)], hue);
      flat([w(b, RIM - LIP, LOW), w(d, RIM - LIP, LOW), w(d, RIM - LIP, TOP), w(b, RIM - LIP, TOP)], [-cos(e), 0, -sin(e)], DARK);
      flat([w(b, RIM, TOP), w(b, RIM - LIP, TOP), w(d, RIM - LIP, TOP), w(d, RIM, TOP)], [0, 1, 0], '#ffffff');
      flat([w(b, RIM, LOW), w(d, RIM, LOW), w(d, RIM - LIP, LOW), w(b, RIM - LIP, LOW)], [0, -1, 0], hue);
    }
    box([x, 0.018, z], [0.024, 0.026, 0.024], x > 0 ? PINK : CREAM, a);
    /* a lamp under each, of the car's own kind: it is seen from below */
    box([x * 0.72, -0.014, z * 0.72], [0.034, 0.006, 0.013], x > 0 ? MINT : PINK, a, 2.4);
  }
  /* two plates and what is between them, the battery on top in its strap, and
   * the camera out in front, looking up a little as they do */
  box([0, 0.004, 0], [0.13, 0.014, 0.055], DARK);
  box([-0.01, 0.034, 0], [0.1, 0.02, 0.04], CREAM);
  box([-0.02, 0.078, 0], [0.085, 0.026, 0.034], PINK);
  box([-0.02, 0.08, 0], [0.016, 0.029, 0.037], INK);
  box([0.125, 0.046, 0], [0.03, 0.034, 0.036], INK);
  box([0.16, 0.05, 0], [0.009, 0.021, 0.021], GLASS, 0, 1.5);
  box([-0.135, 0.085, 0], [0.006, 0.06, 0.006], INK);
  box([-0.137, 0.15, 0], [0.013, 0.013, 0.013], MINT, 0, 2);
  const from = pos.length / 3;
  for (let m = 0; m < 4; m += 1) {
    for (let i = 0; i < STROKES * BITS; i += 1) {
      for (const n of [[0, 1, 0], [0, -1, 0]]) {
        tri([0, 0, 0], [0, 0, 0], [0, 0, 0], n, i % BITS > BITS - 2 ? CREAM : '#cfc6e6');
        tri([0, 0, 0], [0, 0, 0], [0, 0, 0], n, i % BITS > BITS - 2 ? CREAM : '#cfc6e6');
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return { g, from };
}

export class Wingman {
  /* `floor(x, z)` how high the ground is, `clear(a, b)` whether anything
   * stands between two places. */
  constructor(mat, floor, clear, id = '') {
    const { g, from } = shape(AUTUMN.has(id) ? LIME : AMBER);
    this.from = from;
    this.lit = 1;
    this.due = 0;
    this.floor = floor;
    this.clear = clear;
    /* one of a kind, and instanced as the posts are: ./paper.js says why */
    this.mesh = new THREE.InstancedMesh(g, mat, 1);
    this.mesh.setMatrixAt(0, new THREE.Matrix4());
    this.mesh.name = 'wingman';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.scale.setScalar(1.9);
    this.at = new Float64Array(3);
    this.v = new Float64Array(3);
    this.up = new THREE.Vector3(0, 1, 0);
    this.nose = new THREE.Vector3(1, 0, 0);
    this.side = new THREE.Vector3();
    this.v3 = new THREE.Vector3();
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.home();
  }

  /* Home, and out of the picture: where it is next seen it is in its place. */
  home() {
    this.mesh.visible = false;
    this.on = false;
    this.t = 0;
    this.turn = 0;
    this.shot = 0;
    this.shotT = 0;
    this.roll = 0;
    this.rolls = 1;
    this.out = [0, 0];
    this.near = 0;
    this.lookT = 0;
    this.busy = 0;
  }

  /* `night` as the light has it, 0 by day. It has lamps of its own for when the
   * sun is down: without them it was a dark thing against dark trees. */
  glow(night = 0) {
    const lit = 1 + 1.5 * clamp(night * 1.6, 0, 1);
    if (abs(lit - this.lit) < 0.02) {
      return;
    }
    const { color } = this.mesh.geometry.attributes;
    for (let i = 0; i < color.array.length; i += 1) {
      color.array[i] *= lit / this.lit;
    }
    color.needsUpdate = true;
    this.lit = lit;
  }

  /* The stands are on their feet: so is it. */
  flip(big) {
    if (this.on && !this.roll) {
      this.roll = 1e-6;
      this.rolls = (this.rolls > 0 ? -1 : 1) * (big ? 2 : 1);
    }
  }

  /* `p` the car's pose, `wait` before the lights go, `show` whether it is to
   * be seen at all, `inside` for a lens that is in the car or on it. */
  frame(dt, p, wait, show, inside = false) {
    this.mesh.visible = show;
    if (!show) {
      this.on = false;
      return;
    }
    dt = min(dt, 0.05);
    this.t += dt;
    const speed = hypot(p[P.vx], p[P.vz]);
    const go = speed > 3;
    const fx = go ? p[P.vx] / speed : p[P.hx];
    const fz = go ? p[P.vz] / speed : p[P.hz];
    /* the car's nose points into the bend: out of it is the other way */
    const across = -(fx * p[P.hz] - fz * p[P.hx]);
    const slide = go ? clamp((abs(across) - 0.1) / 0.3, 0, 1) : 0;
    this.busy += (slide - this.busy) * (1 - exp(-dt * (slide > this.busy ? 3 : 0.9)));
    if (!this.out[0] && !this.out[1]) {
      this.out[0] = 1;
    }
    this.out[0] += (clamp(across * 5, -1, 1) - this.out[0]) * (1 - exp(-dt * 2.2 * slide));
    const S = wait ? WAITS : SHOTS[this.shot];
    this.shotT += dt;
    if (!wait && this.shotT > HOLD && this.busy > 0.5) {
      this.shotT = 0;
      this.shot = (this.shot + 1) % SHOTS.length;
    }
    const k = wait ? 1 : this.busy;
    const mix = (i) => (AWAY[i] + (S[i] - AWAY[i]) * k) * (i === 2 ? 1 : 1 - 0.75 * this.near);
    const on = mix(0) + (inside ? INSIDE[0] : 0);
    /* it hangs in the air as one does, never quite still, and at the lights it
     * can hardly wait */
    const off = mix(1) * (this.out[0] < 0 ? -1 : 1) * max(0.35, abs(this.out[0])) + (wait ? 0.42 * sin(this.t * 2.3) : 0.22 * sin(this.t * 1.1));
    const high = mix(2) + (inside ? INSIDE[1] : 0) + 0.12 * sin(this.t * 1.7);
    const wantX = p[0] + fx * on - fz * off;
    const wantZ = p[2] + fz * on + fx * off;
    const wantY = max(p[1], this.floor && !wait ? this.floor(wantX, wantZ) : p[1]) + high;
    if (!this.on || hypot(wantX - this.at[0], wantZ - this.at[2]) > 45) {
      this.on = true;
      this.at.set([wantX, wantY, wantZ]);
      this.v.set([p[P.vx], 0, p[P.vz]]);
    }
    /* what is in the way of the shot: it comes in over the roof till it is by */
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = 0.12;
      const s = 0.25;
      this.shut = Boolean(this.clear) && !this.clear([p[0], p[1] + 1.6, p[2]], [this.at[0] + this.v[0] * s, this.at[1], this.at[2] + this.v[2] * s]);
    }
    this.near += ((this.shut ? 1 : 0) - this.near) * (1 - exp(-dt * (this.shut ? 7 : 0.8)));

    /* pushed for where it wants to be, as hard as it can and no harder */
    const { at, v } = this;
    let ax = (wantX - at[0]) * 11 + (p[P.vx] - v[0]) * 5.4;
    let ay = (wantY - at[1]) * 16 - v[1] * 7;
    let az = (wantZ - at[2]) * 11 + (p[P.vz] - v[2]) * 5.4;
    const a = hypot(ax, ay, az);
    if (a > PUSH) {
      ax *= PUSH / a;
      ay *= PUSH / a;
      az *= PUSH / a;
    }
    v[0] += ax * dt;
    v[1] += ay * dt;
    v[2] += az * dt;
    at[0] += v[0] * dt;
    at[1] += v[1] * dt;
    at[2] += v[2] * dt;

    /* its lean is where it pushes, and its nose is where the car is */
    const { up, nose, side } = this;
    let lx = ax + v[0] * AIR;
    let lz = az + v[2] * AIR;
    const l = hypot(lx, lz);
    const most = LEAN * max(4, ay + G);
    if (l > most) {
      lx *= most / l;
      lz *= most / l;
    }
    side.set(lx, max(4, ay + G), lz).normalize();
    up.lerp(side, 1 - exp(-dt * 13)).normalize();
    side.set(p[0] - at[0], 0, p[2] - at[2]).normalize();
    nose.lerp(side, 1 - exp(-dt * 7));
    nose.y = 0;
    if (nose.lengthSq() < 0.05) {
      nose.copy(side);
    }
    nose.normalize();
    side.crossVectors(nose, up).normalize();
    const X = this.mesh.position;
    this.v3.crossVectors(up, side);
    this.m.makeBasis(this.v3, up, side);
    this.mesh.quaternion.setFromRotationMatrix(this.m);
    if (this.roll) {
      this.roll = min(1, this.roll + dt / (ROLL * abs(this.rolls)));
      const r = this.roll;
      this.q.setFromAxisAngle(this.v3.set(1, 0, 0), r * r * (3 - 2 * r) * PI * 2 * this.rolls);
      this.mesh.quaternion.multiply(this.q);
      if (r >= 1) {
        this.roll = 0;
      }
    }
    /* thrown up a little as it goes round */
    X.set(at[0], at[1] + 0.7 * sin(this.roll * PI), at[2]);
    this.mesh.updateMatrix();
    this.spin(dt);
  }

  /* The props, turned by hand: two swept strokes each, thin at the tail. Nothing
   * is made anew for it: a stroke's four corners are
   * worked out once in CORNER and laid down in ORDER, a side each. */
  spin(dt) {
    this.turn = (this.turn + dt * 47) % (PI * 2);
    this.due = (this.due + 1) % EVERY;
    if (this.due !== 1) {
      return;
    }
    const A = this.mesh.geometry.attributes.position;
    const { array } = A;
    let o = this.from * 3;
    for (let m = 0; m < 4; m += 1) {
      const x = MOTORS[m][0];
      const z = MOTORS[m][1];
      const way = m === 0 || m === 3 ? 1 : -1;
      for (let s = 0; s < STROKES; s += 1) {
        const from = this.turn * way + m * 1.3 + (s * PI * 2) / STROKES;
        for (let i = 0; i < BITS; i += 1) {
          for (let e = 0; e < 2; e += 1) {
            const a = from + way * (i + e) * BIT;
            const c = cos(a);
            const n = sin(a);
            const r = PROP * (0.96 - 0.8 * ((i + e) / BITS));
            CORNER[e * 4] = x + c * r;
            CORNER[e * 4 + 1] = z + n * r;
            CORNER[e * 4 + 2] = x + c * PROP;
            CORNER[e * 4 + 3] = z + n * PROP;
          }
          const turned = way < 0 ? 0 : 6;
          for (let k = 0; k < 12; k += 1) {
            const q = ORDER[(k + turned) % 12] * 2;
            array[o] = CORNER[q];
            array[o + 1] = 0.052;
            array[o + 2] = CORNER[q + 1];
            o += 3;
          }
        }
      }
    }
    A.clearUpdateRanges();
    A.addUpdateRange(this.from * 3, array.length - this.from * 3);
    A.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
