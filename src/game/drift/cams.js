/*
 * cams.js: where the drift mode looks from. A slide is a car going one way
 * and pointing another, so a lens has to choose, and each of these chooses
 * for a reason.
 *
 *   chase    behind the way it is GOING more than the way it points, so the
 *            whole flank is seen and the road ahead is where the eye is
 *   low      the same, closer and lower: the show
 *   bonnet   on the car, turned part of the way to where it is going, as a
 *            driver looks through the side glass
 *   quad     a drone pilot on the outside of the bend, banking
 *
 * NO LENS LAGS IN PLACE. A chase camera that trails on a spring puts the
 * car a different distance away at every speed and every frame rate, and
 * what a driver feels of that is late steering. So the lens is placed from
 * the car the frame it is drawn, and only its turn round the car is eased.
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
import { seatView, eyeAt } from '../../car/seatview.js';
import { POSE, isOver, standOf } from '../../car/drawncar.js';

/* a car's middle, m over the road it stands on */
const MIDDLE = 0.46;
/* how far up the lens goes when a wall leaves no room behind, m: over a car on
 * its wheels, and over one that is rolling */
const ABOVE = 0.9;
const OVER = 2.3;

/* a driver's neck: how much of the car's change of speed the head is left
 * behind by, its spring and what stops it, each by the head's own weight, and
 * how far it goes, m: two centimetres to a g, twice a second */
const NECK = { gives: 0.35, stiff: 170, damp: 11, most: 0.05 };

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

export const CAMS = ['chase', 'low', 'bonnet', 'seat', 'quad'];
export const CAM_NAMES = {
  chase: 'Chase camera', low: 'Low camera', bonnet: 'Bonnet camera', seat: 'Driver\u2019s seat', quad: 'Bot quad camera',
};
export const RIG = {
  chase: { back: 5.7, up: 1.72, look: 1.02, ahead: 2.6, fov: 58, wide: 13, share: 0.96, inside: 0.24, ease: 7.5 },
  low: { back: 4.7, up: 0.95, look: 0.9, ahead: 1.6, fov: 64, wide: 15, share: 0.96, inside: 0.2, ease: 8.5 },
};

/* how much further back the lens hangs in a whole slide, m */
const SWEEP = 1.1;

/* A CAR RIGHT BEHIND: the lens hung where its bonnet was, and a chaser's red
 * roof was the bottom of the picture for as long as it did its job. The lens
 * comes in to be ahead of its nose, NOSE m before its middle, and never nearer
 * than CLOSEST to the middle of the car it follows. */
const NOSE = 2.7;
const CLOSEST = 4.5;

export class Cams {
  constructor(clear, floor = () => 0, hills = false) {
    this.clear = clear;
    this.floor = floor;
    /* the road's own rise, for a lens that hangs behind on it */
    this.hills = hills;
    this.hill = 0;
    this.cam = [0, 0, 0, 0, 0, 1];
    this.orbit = { on: false, from: 0, turn: 0, far: 6, up: 2, pull: 1 };
    this.quat = new THREE.Quaternion();
    this.useQuat = false;
    this.fov = 60;
    this.roll = 0;
    this.yaw = null;
    this.pull = 1;
    /* how far the lens has gone up for want of room behind, metres */
    this.lift = 0;
    this.top = [0, 0, 0];
    this.eye = [0, 0, 0];
    this.rise = 0;
    /* how far out in a slide it is, 0 to 1: the lens lets it have the room */
    this.slide = 0;
    /* how far it has come in for a car right behind, m */
    this.crowd = 0;
    /* going round on the spot: whether it is, how far the lens has settled to
     * that, 0 to 1, the middle of the ring, and the car put there */
    this.still = false;
    this.calm = 0;
    this.mid = [0, 0];
    this.ringed = new Float32Array(POSE);
    this.over = 0;
    this.turn = 0;
    this.shake = 0;
    this.t = 0;
    this.q = null;
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.a = [0, 0, 0];
    this.b = [0, 0, 0];
    /* the seat: whose cabin it is, how wide it sees, and how much of the way
     * to where the car is going the driver looks */
    this.cabin = null;
    this.wide = 64;
    this.glance = 0.5;
    this.turn = 0;
    this.fore = 0;
    this.side = 0;
    this.was = [0, 0, false];
    this.neck = [0, 0, 0, 0, 0, 0];
    this.neckWas = [0, 0, 0, 0, false];
    this.v3 = new THREE.Vector3();
    this.held = new Float32Array(POSE);
    this.stands = new THREE.Quaternion();
    this.hx = 1;
    this.hz = 0;
    this.gone = false;
  }

  cut() {
    this.still = false;
    this.calm = 0;
    this.orbit.on = false;
    this.yaw = null;
    this.q = null;
    this.pull = 1;
    this.lift = 0;
    this.turn = 0;
    this.fore = 0;
    this.side = 0;
    this.was[2] = false;
    this.neck.fill(0);
    this.neckWas[4] = false;
  }

  bump(k) {
    this.shake = Math.min(1, this.shake + k);
  }

  /* `p` a pose of src/car/drawncar.js; dt in s, 0 when paused; `rival` the car
   * that is chased, and `behind` the one that chases. */
  drive(kind, was, dt, rival = null, behind = null) {
    this.behind = behind;
    const p = this.steady(was);
    /* the car being chased, wherever it is ahead: the lens goes up to see
     * it over the roof, and turns a little its way */
    let near = 0;
    this.over = 0;
    if (rival) {
      const dx = rival[0] - p[0];
      const dz = rival[2] - p[2];
      const d = Math.sqrt(dx * dx + dz * dz);
      const off = wrap(Math.atan2(dz, dx) - this.way(p, 0.52));
      near = clamp((34 - d) / 12, 0, 1) * clamp((1.5 - Math.abs(off)) / 0.6, 0, 1);
      this.over = clamp(off, -0.6, 0.6) * 0.3 * near;
    }
    this.rise += (near - this.rise) * (1 - Math.exp(-dt * 2.2));
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const v = p[21];
    if (kind === 'bonnet') {
      this.bonnet(p, dt);
    } else if (kind === 'seat' && this.cabin) {
      this.seat(p, dt);
    } else if (kind === 'quad') {
      this.quad(p, dt);
    } else {
      this.chase(RIG[kind] || RIG.chase, p, dt, v);
    }
  }

  /* A car that is over (../../car/tumble.js) points every way there is, and a
   * lens that went by that would be thrown about with it: it goes by the way
   * the car pointed when it went, and by the height it lies at. The lenses
   * that are in the car go over with it. */
  steady(p) {
    if (!isOver(p)) {
      this.hx = p[3];
      this.hz = p[4];
      this.gone = false;
      return p;
    }
    this.gone = true;
    const o = this.held;
    o.set(p);
    o[1] = p[1] + MIDDLE * (Math.cos(p[5]) * Math.cos(p[6]) - 1);
    o[3] = this.hx;
    o[4] = this.hz;
    o[5] = 0;
    o[6] = 0;
    standOf(p, this.stands);
    return o;
  }

  /* In the car as it goes over: the eye at (x, y, z) of the body. */
  within(p, x, y, z, tilt) {
    const C = this.cam;
    /* (steady() put the height at the car's middle, which is where it turns) */
    this.v3.set(x, y - MIDDLE, z).applyQuaternion(this.stands);
    C[0] = p[0] + this.v3.x;
    C[1] = p[1] + MIDDLE + this.v3.y;
    C[2] = p[2] + this.v3.z;
    this.e.set(tilt, -Math.PI / 2, 0, 'YXZ');
    this.quat.setFromEuler(this.e).premultiply(this.stands);
    this.useQuat = true;
    this.roll = 0;
    this.v3.set(8, 0, 0).applyQuaternion(this.stands);
    C[3] = C[0] + this.v3.x;
    C[4] = C[1] + this.v3.y;
    C[5] = C[2] + this.v3.z;
  }

  /* The heading a lens goes by: the car's, turned `share` of the way to the
   * way it is going. */
  way(p, share) {
    const head = Math.atan2(p[4], p[3]);
    const v = p[21];
    if (v < 2.5) {
      return head;
    }
    const go = Math.atan2(p[28], p[27]);
    let off = wrap(go - head);
    /* going backwards is still looked at from behind */
    off = clamp(off, -1.9, 1.9);
    return head + off * share * clamp((v - 2.5) / 4, 0, 1);
  }

  /* What the seat pushes with, in g, from how the speed changes. */
  pushed(p, dt) {
    const W = this.was;
    if (dt <= 0) {
      return;
    }
    if (W[2]) {
      const ax = clamp((p[27] - W[0]) / dt, -20, 20) / 9.81;
      const az = clamp((p[28] - W[1]) / dt, -20, 20) / 9.81;
      const k = 1 - Math.exp(-dt * 6);
      this.fore += (ax * p[3] + az * p[4] - this.fore) * k;
      this.side += (-ax * p[4] + az * p[3] - this.side) * k;
    }
    W[0] = p[27];
    W[1] = p[28];
    W[2] = true;
  }

  /* THE DRIVER'S HEAD, on its neck: a weight on a spring, thrown by what the
   * car really does and by nothing else. The change in the car's speed since
   * the last frame, forward, up and to the side, is taken from the head's own,
   * and the neck brings it back, a little late and a little too far: into the
   * belts on the brakes, over to the door when the tail lets go and across to
   * the other one as it changes sides, up over a kerb. In metres. */
  nod(p, dt) {
    const N = this.neck;
    const W = this.neckWas;
    if (dt <= 0) {
      return N;
    }
    const vy = W[4] ? (p[1] - W[2]) / dt : 0;
    if (W[4]) {
      const dx = p[27] - W[0];
      const dz = p[28] - W[1];
      const dy = vy - W[3];
      /* put back on the road, or knocked: a knock is felt, but not off it */
      if (Math.abs(p[1] - W[2]) < 1 && dx * dx + dz * dz < 100) {
        N[3] -= clamp(dx * p[3] + dz * p[4], -2, 2) * NECK.gives;
        N[4] -= clamp(dy, -1, 1) * NECK.gives * 0.6;
        N[5] -= clamp(-dx * p[4] + dz * p[3], -2, 2) * NECK.gives;
      }
    }
    W[0] = p[27];
    W[1] = p[28];
    W[2] = p[1];
    W[3] = W[4] ? vy : 0;
    W[4] = true;
    const n = Math.max(1, Math.min(6, Math.ceil(dt * 120)));
    const h = Math.min(dt, 0.05) / n;
    for (let i = 0; i < n; i += 1) {
      for (let k = 0; k < 3; k += 1) {
        N[k + 3] -= (N[k] * NECK.stiff + N[k + 3] * NECK.damp) * h;
        N[k] = clamp(N[k] + N[k + 3] * h, -NECK.most, NECK.most);
      }
    }
    return N;
  }

  chase(R, was, dt, v) {
    const p = this.spinning(was, dt);
    const { calm } = this;
    const to = this.way(p, R.share) + this.over;
    if (this.yaw === null) {
      this.yaw = to;
    }
    this.yaw += this.still ? dt * 0.16 * calm : wrap(to - this.yaw) * (1 - Math.exp(-dt * R.ease * (1 - 0.7 * calm)));
    const cx = Math.cos(this.yaw);
    const cz = Math.sin(this.yaw);
    const fast = clamp(v / 34, 0, 1);
    /* the car pulls away from the lens as the gas goes down and comes back to
     * it on the brakes, a hand's breadth or two */
    this.pushed(p, dt);
    this.slide += (clamp((Math.abs(p[20]) - 0.15) / 0.5, 0, 1) - this.slide) * (1 - Math.exp(-dt * 2.6));
    const back = R.back * (1 - 0.1 * fast) + 0.7 * this.rise + clamp(this.fore, -1, 0.7) * 0.4 + SWEEP * this.slide + 2.4 * calm - this.crowded(p, cx, cz, R, dt);
    if (this.hills) {
      this.hill += (clamp(p[5], -0.25, 0.25) - this.hill) * (this.pull === 1 && this.t < 0.1 ? 1 : 1 - Math.exp(-dt * 5));
    }
    const at = this.a;
    at[0] = p[0] + cx * 0.4;
    at[1] = p[1] + 1.25;
    at[2] = p[2] + cz * 0.4;
    const to2 = this.b;
    to2[0] = p[0] - cx * back;
    to2[1] = p[1] + R.up + 1.1 * calm + SWEEP * 0.22 * this.slide + 1.05 * this.rise + 0.3 * this.crowd - this.hill * back;
    to2[2] = p[2] - cz * back;
    /* never through a wall: in close, and out again slowly */
    let u = 1;
    let blind = false;
    if (this.clear) {
      /* seen from the car's own middle: a point ahead of it is in the wall
       * when it has gone in nose first, and then nothing is ever clear */
      const eye = this.eye;
      eye[0] = p[0];
      eye[1] = at[1];
      eye[2] = p[2];
      const e = this.top;
      for (; u > 0.35; u -= 0.16) {
        for (let k = 0; k < 3; k += 1) {
          e[k] = at[k] + (to2[k] - at[k]) * (u + 0.07);
        }
        if (this.clear(eye, e)) {
          break;
        }
      }
      /* What stands along a road is kept as upright boxes, and a slanting rail's
       * is far fatter than the rail. From inside one nothing is clear and that
       * says nothing, so the lens stays as it was. */
      if (u <= 0.35 && !this.clear(eye, eye)) {
        u = this.pull;
        blind = true;
      }
    }
    this.pull = u < this.pull ? u : this.pull + (u - this.pull) * (1 - Math.exp(-dt * 2.4));
    /* no room behind: up and over the car, looking down on it, and never
     * inside it. A car on its side or its nose stands taller than its roof,
     * so then it is further up. Under a roof it stays where it was. */
    let want = clamp((0.62 - this.pull) / 0.4, 0, 1);
    if (want > 0 && this.clear && !blind) {
      const k = this.pull;
      this.top[0] = at[0] + (to2[0] - at[0]) * k;
      this.top[1] = at[1] + (to2[1] - at[1]) * k + (this.gone ? OVER : ABOVE) + 0.3;
      this.top[2] = at[2] + (to2[2] - at[2]) * k;
      if (!this.clear(this.eye, this.top)) {
        want = 0;
      }
    }
    const high = blind ? this.lift : want * (this.gone ? OVER : ABOVE);
    /* with a car rolling under it, it goes up as it comes in, all at once */
    this.lift += (high - this.lift) * (high > this.lift ? (this.gone ? 1 : 1 - Math.exp(-dt * 16)) : 1 - Math.exp(-dt * 2.4));
    const ahead = R.ahead * (1 - 0.85 * clamp(this.lift / OVER, 0, 1));
    const C = this.cam;
    const s = this.shake * this.shake;
    const n = this.t * 31;
    C[0] = at[0] + (to2[0] - at[0]) * this.pull + Math.sin(n) * 0.09 * s;
    C[1] = Math.max(this.floor(to2[0], to2[2]) + 0.35, at[1] + (to2[1] - at[1]) * this.pull + this.lift + Math.sin(n * 1.3 + 2) * 0.1 * s);
    C[2] = at[2] + (to2[2] - at[2]) * this.pull + Math.cos(n * 0.9) * 0.09 * s;
    /* It hangs behind where the car is GOING, so that a car forty degrees
     * round is seen forty degrees round, and looks a little to where the nose
     * points, which is where the road goes next. */
    const nose = clamp(wrap(Math.atan2(p[4], p[3]) - this.yaw), -1, 1) * R.inside * this.slide * (1 - calm);
    this.turn += (nose - this.turn) * (1 - Math.exp(-dt * 5));
    const lx = p[0] + cx * ahead - C[0];
    const lz = p[2] + cz * ahead - C[2];
    const ct = Math.cos(this.turn);
    const st = Math.sin(this.turn);
    C[3] = C[0] + lx * ct - lz * st;
    C[4] = p[1] + R.look + 0.3 * this.rise + this.hill * ahead;
    C[5] = C[2] + lx * st + lz * ct;
    this.useQuat = false;
    this.fov = R.fov + R.wide * fast;
    this.roll = clamp(p[6] * 0.35, -0.03, 0.03);
  }

  /* GOING ROUND ON THE SPOT (./donut.js, `still`): behind the car the lens went
   * round with it, and what there was to see was a car standing still and the
   * world going by. It stops where it is and looks at the middle of the ring. */
  spinning(p, dt) {
    this.calm += ((this.still ? 1 : 0) - this.calm) * (1 - Math.exp(-dt * 3));
    if (!this.still && this.calm < 0.01) {
      this.calm = 0;
      this.mid[0] = p[0];
      this.mid[1] = p[2];
      return p;
    }
    const k = 1 - Math.exp(-dt * 0.9);
    this.mid[0] += (p[0] - this.mid[0]) * k;
    this.mid[1] += (p[2] - this.mid[1]) * k;
    const q = this.ringed;
    q.set(p);
    q[0] += (this.mid[0] - p[0]) * this.calm;
    q[2] += (this.mid[1] - p[2]) * this.calm;
    return q;
  }

  /* THE LINE IS CROSSED: from wherever it was, the lens goes round the car as
   * time is slowed (`slowed` in ./drive.js), down to the road and in front of
   * it, on the side it is sliding towards. `u` is how much of that is done, 0
   * to 1, and `other` a second car that is not to be stood in. */
  round(p, dt, u, other = null) {
    const go = Math.atan2(p[4], p[3]);
    const O = this.orbit;
    if (!O.on) {
      const x = this.cam[0] - p[0];
      const z = this.cam[2] - p[2];
      O.on = true;
      /* out of the car's own seat it begins right behind */
      const far = Math.hypot(x, z);
      O.from = far > 3 ? Math.atan2(z, x) : go + Math.PI;
      O.far = clamp(far, 5, 7);
      O.up = clamp(this.cam[1] - p[1], 1, 2.6);
      O.pull = 1;
      /* round the side there is more to see from: away from the other car,
       * and else the flank that leads */
      let side = p[20] < 0 ? 1 : -1;
      if (other) {
        const across = -(other[0] - p[0]) * p[4] + (other[2] - p[2]) * p[3];
        side = across > 0 ? -1 : 1;
      }
      const free = (k) => {
        const a = go + k * 0.62;
        this.a[0] = p[0] + Math.cos(a) * 5;
        this.a[1] = p[1] + 0.9;
        this.a[2] = p[2] + Math.sin(a) * 5;
        this.b[0] = p[0];
        this.b[1] = p[1] + 1;
        this.b[2] = p[2];
        return !this.clear || this.clear(this.b, this.a);
      };
      side = !free(side) && free(-side) ? -side : side;
      const all = Math.PI * 2;
      O.turn = side > 0 ? -((((O.from - go - 0.62) % all) + all) % all) : (((go - 0.62 - O.from) % all) + all) % all;
    }
    const w = u * u * (3 - 2 * u);
    const a = O.from + O.turn * w;
    let far = O.far + (5.9 - O.far) * w;
    const up = O.up + (0.62 - O.up) * w;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    if (this.clear) {
      const eye = this.eye;
      eye[0] = p[0];
      eye[1] = p[1] + 1;
      eye[2] = p[2];
      let k = 1;
      for (; k > 0.55; k -= 0.15) {
        this.top[0] = p[0] + cx * (far * k + 0.4);
        this.top[1] = p[1] + up;
        this.top[2] = p[2] + cz * (far * k + 0.4);
        if (this.clear(eye, this.top)) {
          break;
        }
      }
      O.pull = k < O.pull ? k : O.pull + (k - O.pull) * (1 - Math.exp(-dt * 3));
      far *= O.pull;
    }
    const C = this.cam;
    C[0] = p[0] + cx * far;
    C[2] = p[2] + cz * far;
    /* over a car that is in the way of it, and never in one */
    const by = other ? Math.hypot(C[0] - other[0], C[2] - other[2]) : 9;
    C[1] = Math.max(this.floor(C[0], C[2]) + 0.4, p[1] + up + 1.9 * clamp((4 - by) / 1.4, 0, 1));
    C[3] = p[0];
    C[4] = p[1] + 0.72;
    C[5] = p[2];
    this.useQuat = false;
    this.roll = 0;
    this.fov += (50 - this.fov) * (1 - Math.exp(-dt * 5));
  }

  /* How far in the lens has come, m, for the car that is on their bumper. */
  crowded(p, cx, cz, R, dt) {
    let want = 0;
    if (this.behind) {
      const dx = p[0] - this.behind[0];
      const dz = p[2] - this.behind[2];
      const back = dx * cx + dz * cz;
      const aside = Math.abs(dz * cx - dx * cz);
      const out = R.back + SWEEP * this.slide;
      if (back > 0) {
        want = clamp(out - Math.max(back - NOSE, CLOSEST), 0, 3) * clamp((3 - aside) / 0.8, 0, 1);
      }
    }
    this.crowd += (want - this.crowd) * (1 - Math.exp(-dt * 5));
    return this.crowd;
  }

  bonnet(p, dt) {
    const to = this.way(p, 0.3);
    if (this.yaw === null) {
      this.yaw = to;
    }
    this.yaw += wrap(to - this.yaw) * (1 - Math.exp(-dt * 14));
    const hx = p[3];
    const hz = p[4];
    const C = this.cam;
    /* far enough on that it is a road with a bonnet under it and not a
     * bonnet with a road over it */
    const x = 0.95;
    const up = 1.2;
    C[0] = p[0] + hx * x;
    C[1] = p[1] + up + p[5] * x + Math.sin(this.t * 40) * 0.012 * this.shake;
    C[2] = p[2] + hz * x;
    this.useQuat = true;
    this.e.set(-0.03 + p[5] * 0.7, -this.yaw - Math.PI / 2, -p[6] * 0.7);
    this.quat.setFromEuler(this.e);
    C[3] = C[0] + Math.cos(this.yaw) * 8;
    C[4] = C[1];
    C[5] = C[2] + Math.sin(this.yaw) * 8;
    this.fov = 66 + 12 * clamp(p[21] / 34, 0, 1);
    if (this.gone) {
      this.within(p, x, up, 0, -0.03);
    }
  }

  /*
   * From the driver's seat. The eye is fixed in the car, where the cabin is
   * drawn, and what moves is the head on its neck: it turns toward where the
   * car is going, which in a slide is out of the side window and is the whole
   * of how a drift is driven; it is pushed a little by the corner and by the
   * pedals; and it keeps half of the horizon's level for itself.
   */
  seat(p, dt) {
    const v = p[21];
    const head = Math.atan2(p[4], p[3]);
    const to = clamp(wrap(this.way(p, 1) - head) * this.glance, -0.72, 0.72);
    this.turn += (to - this.turn) * (1 - Math.exp(-dt * 7));
    const N = this.nod(p, dt);
    const C = this.cam;
    const S = seatView();
    const E = eyeAt(this.v3, this.cabin.eye);
    const n = this.t * 47;
    const s = this.shake * this.shake;
    E.x += N[0];
    E.y += N[1] + Math.sin(n) * 0.008 * s;
    E.z += N[2];
    const lean = this.cabin.car.lean.rotation;
    this.e.set(lean.x, -head, lean.z, 'YXZ');
    E.applyEuler(this.e);
    C[0] = p[0] + E.x;
    C[1] = p[1] + this.cabin.car.lean.position.y + E.y;
    C[2] = p[2] + E.z;
    const a = head + this.turn;
    /* the lean of the car as it is seen along the way the head is turned */
    const nod = lean.z * Math.cos(this.turn) - lean.x * Math.sin(this.turn);
    const tip = lean.x * Math.cos(this.turn) + lean.z * Math.sin(this.turn);
    this.e.set(-0.06 + (S.tilt * Math.PI) / 180 + nod * 0.5 - N[0] * 0.5, -a - Math.PI / 2, -tip * 0.5 - N[2] * 0.7 + Math.cos(n * 0.8) * 0.01 * s, 'YXZ');
    this.quat.setFromEuler(this.e);
    this.useQuat = true;
    this.roll = 0;
    C[3] = C[0] + Math.cos(a) * 8;
    C[4] = C[1];
    C[5] = C[2] + Math.sin(a) * 8;
    this.fov = this.wide + 5 * clamp(v / 34, 0, 1);
    if (this.gone) {
      eyeAt(this.v3, this.cabin.eye);
      this.within(p, this.v3.x, this.v3.y, this.v3.z, -0.06 + (S.tilt * Math.PI) / 180);
    }
  }

  /* A pilot chasing: behind and outside, higher the faster, and it does lag,
   * because that is what a quad does; for watching more than for driving. */
  quad(p, dt) {
    const go = this.way(p, 0.9);
    const out = clamp(p[20], -0.7, 0.7);
    const a = go + Math.PI + out * 0.75;
    const back = 6.2;
    const x = p[0] + Math.cos(a) * back;
    const y = p[1] + 2.5;
    const z = p[2] + Math.sin(a) * back;
    if (!this.q) {
      this.q = { x, y, z };
    }
    const k = 1 - Math.exp(-dt * 5.5);
    this.q.x += (x - this.q.x) * k;
    this.q.y += (y - this.q.y) * k;
    this.q.z += (z - this.q.z) * k;
    const C = this.cam;
    C[0] = this.q.x;
    C[1] = Math.max(this.floor(this.q.x, this.q.z) + 0.6, this.q.y);
    C[2] = this.q.z;
    C[3] = p[0] + p[27] * 0.06;
    C[4] = p[1] + 0.7;
    C[5] = p[2] + p[28] * 0.06;
    if (this.clear) {
      const at = [p[0], p[1] + 1.2, p[2]];
      for (let u = 1; u > 0.35 && !this.clear(at, [C[0], C[1], C[2]]); u -= 0.16) {
        for (let i = 0; i < 3; i += 1) {
          C[i] = at[i] + (C[i] - at[i]) * 0.82;
        }
      }
    }
    this.useQuat = false;
    this.fov = 74;
    this.roll = clamp(-out * 0.22, -0.16, 0.16);
  }

  /* A lens that stands still by the road and follows, its zoom with it. */
  stand(x, y, z, p, tight = 5.2) {
    const C = this.cam;
    C[0] = x;
    C[1] = y;
    C[2] = z;
    C[3] = p[0] + p[27] * 0.05;
    C[4] = p[1] + 0.62;
    C[5] = p[2] + p[28] * 0.05;
    const d = Math.hypot(C[3] - x, C[4] - y, C[5] - z);
    this.useQuat = false;
    this.roll = 0;
    this.fov = clamp((2 * Math.atan(tight / 2 / Math.max(1, d)) * 180) / Math.PI, 13, 62);
  }

  aim(camera) {
    if (this.useQuat) {
      camera.quaternion.copy(this.quat);
    } else if (this.roll) {
      camera.rotateZ(this.roll);
    }
    /* A phone held upright is half as wide as it is tall, and the same lens on
     * it is a telephoto: the car was three quarters of the road's width, and
     * the bend it was going into was off the side. As much wider as that. */
    const tall = this.useQuat ? 1 : clamp(0.8 / camera.aspect, 1, 1.42);
    const fov = tall > 1 ? (Math.atan(Math.tan((this.fov * Math.PI) / 360) * tall) * 360) / Math.PI : this.fov;
    if (Math.abs(camera.fov - fov) > 0.02) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}
