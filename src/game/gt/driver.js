/*
 * driver.js: somebody at the wheel of a GT3 car who is not the player. It
 * has the pedals and the wheel of the very car the player drives
 * (src/car/carmodel.js) and nothing else: no rails, no extra grip, and no
 * catching up it did not earn.
 *
 * HOW IT DRIVES. It looks ahead down a path across the road and turns the
 * front tyres to the slip that bend wants, on top of the way the car is
 * already going, which is how a driver catches a slide without thinking
 * about it. It carries the speed ./line.js says the car has in it, less what
 * this driver is short of perfect, and brakes for the next corner as late as
 * it dares.
 *
 * WHO IT IS. A driver is five numbers: PACE, how much of the grip they use;
 * CRAFT, how tidily; NERVE, how small a gap they will go for and how late
 * they will brake into it; HEAD, how seldom they get it wrong with somebody
 * behind them; and START, how fast their hands are at the lights. Over a
 * race a driver has better minutes and worse ones, a slow swing either side
 * of their pace, because twelve cars that never vary never pass each other.
 *
 * WHAT IT DOES ABOUT OTHER CARS. It wants to be a place across the road, and
 * that is the racing line until somebody is in the way. Behind a slower car
 * it takes the tow, then picks the side the next corner is on if there is
 * room there and enough of a run, and holds that side until it is by or has
 * plainly not made it, and then leaves it for a while. With somebody coming
 * up on it, it may move across once, before the braking and never after, and
 * leaves a car's width to anybody whose nose is beside it. A car that is off
 * comes back slowly, and lets the others through first.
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
import { CarModel } from '../../car/carmodel.js';
import { ring, nearest, HALF } from '../../maps/gtring/course.js';
import { tyreGround } from '../../maps/gtring/ground.js';
import { racePath, speedsFor } from './line.js';

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));
const wrap = (d, L) => (d > L / 2 ? d - L : (d < -L / 2 ? d + L : d));

/* A driver's own numbers from a seed, the same every time. */
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* The names on the cars, and who they are: pace is laid on by the level. */
export const DRIVERS = [
  { name: 'Aoki', craft: 0.96, nerve: 0.55, head: 0.95, start: 0.8 },
  { name: 'Marlow', craft: 0.9, nerve: 0.9, head: 0.7, start: 0.9 },
  { name: 'Sable', craft: 0.93, nerve: 0.75, head: 0.85, start: 0.6 },
  { name: 'Kestrel', craft: 0.88, nerve: 0.95, head: 0.6, start: 0.95 },
  { name: 'Hinode', craft: 0.94, nerve: 0.4, head: 0.92, start: 0.7 },
  { name: 'Corvo', craft: 0.86, nerve: 0.8, head: 0.65, start: 0.75 },
  { name: 'Yuzu', craft: 0.92, nerve: 0.6, head: 0.8, start: 0.85 },
  { name: 'Brandt', craft: 0.9, nerve: 0.5, head: 0.9, start: 0.55 },
  { name: 'Sora', craft: 0.87, nerve: 0.7, head: 0.72, start: 0.65 },
  { name: 'Finch', craft: 0.84, nerve: 0.65, head: 0.7, start: 0.5 },
  { name: 'Tombo', craft: 0.82, nerve: 0.85, head: 0.55, start: 0.7 },
];

export class Driver {
  constructor(spec, who, pace, seed) {
    this.spec = spec;
    this.who = who;
    this.pace = pace;
    this.rand = mulberry(seed);
    this.ground = tyreGround();
    this.car = new CarModel(spec, { ground: this.ground });
    /* the front tyres are turned by this file and not by the pad's help */
    this.car.aids.steer = 0;
    this.car.aids.abs = 1;
    this.car.aids.tc = 1;
    this.car.aids.esc = 0.5;
    this.speeds = speedsFor(spec, 1);
    this.input = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    this.at = { s: 0, d: 0, i: 0, j: 0, t: 0, at: -1 };
    this.hint = -1;
    /* where across the road it is heading for: off the line, metres */
    this.want = 0;
    this.off = 0;
    this.phase = this.rand() * 6.28;
    this.clock = 0;
    this.pass = 0;
    this.passSide = 0;
    this.rest = 0;
    this.moved = 0;
    this.slip = 0;
    this.lost = 0;
    this.back = 0;
    this.stuck = 0;
    this.edge = 1;
  }

  put(s, d, speed = 0) {
    const R = ring();
    const P = racePath();
    const i = Math.floor((((s % R.length) + R.length) % R.length) / R.step) % R.n;
    const x = R.x[i] - R.hz[i] * d;
    const z = R.z[i] + R.hx[i] * d;
    void P;
    this.ground.forget();
    this.car.reset({
      x, z, hx: R.hx[i], hz: R.hz[i], speed,
    });
    this.hint = -1;
    nearest(x, z, -1, this.at);
    this.hint = this.at.at;
    this.off = d - R.lineD[i];
    this.want = this.off;
    this.pass = 0;
    this.back = 0;
    this.stuck = 0;
  }

  /* Thirty times a second: what to do about everybody. `cars` is every car
   * on the road, this one too, as { s, d, speed, len, on }. */
  think(dt, me, cars) {
    const R = ring();
    const L = R.length;
    this.clock += dt;
    this.rest = Math.max(0, this.rest - dt);
    const i = this.at.i;
    const lineD = R.lineD[i];
    const v = this.car.speed;
    const room = HALF - 1.05;
    /* how much of the car is used just now: the swing of a race, and, with
     * somebody close behind, the odd corner that goes wrong */
    const swing = Math.sin(this.clock * 0.062 + this.phase) * 0.006 + Math.sin(this.clock * 0.171 + this.phase * 2.3) * 0.004;
    let front = null;
    let gapF = 60;
    let behind = null;
    let gapB = 26;
    let left = false;
    let right = false;
    for (const c of cars) {
      if (c === me || !c.on) {
        continue;
      }
      const g = wrap(c.s - me.s, L);
      if (g > 0 && g < gapF && Math.abs(c.d - me.d) < 7) {
        front = c;
        gapF = g;
      } else if (g < 0 && -g < gapB) {
        behind = c;
        gapB = -g;
      }
      if (Math.abs(g) < 5.6) {
        const side = c.d - me.d;
        if (Math.abs(side) < 5.4) {
          if (side > 0) {
            right = true;
          } else {
            left = true;
          }
        }
      }
    }
    if (this.lost > 0) {
      this.lost -= dt;
    } else if (behind && gapB < 13 && v > 25 && this.rand() < dt * 0.034 * (1 - this.who.head)) {
      this.lost = 0.9 + this.rand() * 0.9;
    }
    this.edge = this.pace + swing - (this.lost > 0 ? -0.035 : 0);

    /* how far it is to the next real corner, and which way it goes */
    let toCorner = 400;
    let dir = 0;
    for (const c of R.corners) {
      const g = ((c.s0 - me.s + L) % L);
      if (g < toCorner && c.radius < 100) {
        toCorner = g;
        dir = c.dir;
      }
    }
    const bend = Math.abs(R.k[(i + 5) % R.n]);
    let want = 0;
    const abs = (d) => d - lineD;

    if (this.pass > 0) {
      this.pass -= dt;
      const c = this.target;
      const g = c && c.on ? wrap(c.s - me.s, L) : -99;
      if (g < -6.2) {
        this.pass = 0;
        this.rest = 0.8;
      } else if (this.pass <= 0 || (g > 5.5 && v < c.speed - 1.5 && toCorner > 30)) {
        this.pass = 0;
        this.rest = 2.5 + 3 * this.rand();
      } else {
        want = abs(clamp(c.d + this.passSide * 2.75, -room, room));
        if ((this.passSide > 0 ? room - c.d : room + c.d) < 2.2) {
          /* the door was shut */
          this.pass = 0;
          this.rest = 2 + 2 * this.rand();
          want = 0;
        }
      }
    }
    if (this.pass <= 0 && front) {
      const closing = v - front.speed;
      const time = gapF / Math.max(4, v);
      const run = closing > 0.6 || (time < 0.55 && this.pace > (front.pace || 0) + 0.004) || front.speed < 22;
      if (this.rest <= 0 && run && time < 0.5 + 0.9 * this.who.nerve && gapF > 4 && (bend < 0.009 || closing > 5)) {
        /* the inside of what comes next, unless they are already there */
        const inside = dir || 1;
        const roomIn = inside > 0 ? room - front.d : room + front.d;
        const roomOut = inside > 0 ? room + front.d : room - front.d;
        const need = 3.4 - 0.7 * this.who.nerve;
        let side = 0;
        if (roomIn > need) {
          side = inside;
        } else if (roomOut > need + 0.4 && toCorner > 90) {
          side = -inside;
        }
        if (side && !(side > 0 ? right : left)) {
          this.pass = 4.5;
          this.passSide = side;
          this.target = front;
          want = abs(clamp(front.d + side * 2.75, -room, room));
        }
      }
    } else if (this.pass <= 0 && behind && gapB < 16 && toCorner < 190 && toCorner > 70 && behind.speed > v - 1 && this.who.nerve > 0.5 && this.moved <= 0) {
      /* one move, to the inside, early */
      want = abs(clamp(lineD + dir * 2.6 * this.who.nerve, -room, room));
      this.cover = want;
      this.moved = 6;
    }
    if (this.moved > 0) {
      this.moved -= dt;
      if (this.moved > 3 && this.pass <= 0 && toCorner > 25) {
        want = this.cover;
      }
    }
    /* somebody beside: never across them */
    if (left || right) {
      let lo = -room;
      let hi = room;
      for (const c of cars) {
        if (c === me || !c.on || Math.abs(wrap(c.s - me.s, L)) > 5.8) {
          continue;
        }
        if (c.d > me.d) {
          hi = Math.min(hi, c.d - 2.3);
        } else {
          lo = Math.max(lo, c.d + 2.3);
        }
      }
      if (lo > hi) {
        lo = (lo + hi) / 2;
        hi = lo;
      }
      want = clamp(lineD + want, lo, hi) - lineD;
    }
    this.want = want;
    this.front = front;
    this.gapF = gapF;
    /* the tow: straight behind and close */
    const inTow = front && Math.abs(front.d - me.d) < 1.6 && v > 25;
    this.car.tow = inTow ? 1 - 0.3 * clamp(1 - gapF / 34, 0, 1) : 1;
  }

  /* One step of the car, with the hands and feet for it. `held` keeps the
   * brakes on: the lights are not out. */
  drive(dt, held) {
    const R = ring();
    const P = racePath();
    const { car, input } = this;
    const { n } = R;
    nearest(car.x, car.z, this.hint, this.at);
    this.hint = this.at.at;
    const v = car.speed;
    const { i } = this.at;
    /* across the road a little at a time, quicker when it is quick */
    const most = (1.2 + v * 0.075) * dt;
    this.off += clamp(this.want - this.off, -most, most);

    if (held) {
      input.brake = 1;
      input.throttle = 0.75;
      input.steer = 0;
      input.clutch = 1;
      car.step(dt, input);
      return;
    }
    input.clutch = 0;

    /* the place ahead it steers for */
    const ahead = 4.5 + v * 0.34;
    const q = Math.round(ahead / R.step);
    const a = (i + q) % n;
    const room = HALF - 0.85;
    const dA = clamp(R.lineD[a] + this.off, -room, room);
    const tx = R.x[a] - R.hz[a] * dA - car.x;
    const tz = R.z[a] + R.hx[a] * dA - car.z;
    const L2 = tx * tx + tz * tz;
    /* the bend that gets there from the way the car is moving */
    const mv = v > 3;
    const gx = mv ? car.vx / v : car.hx;
    const gz = mv ? car.vz / v : car.hz;
    const side = -tx * gz + tz * gx;
    const k = (2 * side) / Math.max(9, L2);
    const s = this.spec;
    const go = mv ? Math.atan2(car.v + car.yawRate * car.a, Math.max(2, car.u)) : 0;
    const need = k * v * v;
    /* the slip that much side force takes, most of the peak at the most */
    const hold = s.gripF * (9.81 + (0.61 * (s.downF + s.downR) * v * v) / s.mass);
    const f = clamp(need / hold, -0.98, 0.98);
    const slip = s.peakF * (0.72 * f + 0.25 * f * f * f);
    const path = v > 3 ? car.held / v : car.yawRate;
    let delta = go + slip + (path - car.yawRate) * 0.12;
    if (v < 6) {
      delta = clamp(k * s.wheelbase, -s.lock, s.lock) * (1 - v / 6) + delta * (v / 6);
    }
    input.steer = clamp(delta / s.lock, -1, 1);

    /* how fast: the line's own speed ahead of here, for what of the grip is
     * used, and off the line for the tighter bend that is */
    const e = Math.sqrt(this.edge);
    const V = this.speeds.v;
    const lead = Math.max(1, Math.round((v * 0.09) / R.step));
    let target = V[(i + lead) % n] * e;
    const kl = P.k[(i + 6) % n];
    if (this.off * kl > 0) {
      target *= 1 - Math.min(0.2, Math.abs(kl) * Math.abs(this.off) * 0.55);
    }
    if (this.off * kl < 0 && Math.abs(kl) > 0.004) {
      target *= 1 - Math.min(0.06, Math.abs(this.off) * 0.012);
    }
    if (this.front && this.pass <= 0 && this.gapF < 5 + v * 0.16 && Math.abs(this.front.d - this.at.d) < 2.2) {
      /* not into the back of them */
      target = Math.min(target, this.front.speed + (this.gapF - 5.4) * 1.1);
    }
    const wide = Math.abs(this.at.d) > HALF + 0.6;
    if (wide) {
      target = Math.min(target, 22 + Math.max(0, 30 - Math.abs(this.at.d)) * 0.4);
    }
    const err = target - v;
    let thr = clamp(0.35 + err * 0.7, 0, 1);
    let brk = err < -0.4 ? clamp((-err - 0.4) * 0.42, 0, 1) : 0;
    if (brk > 0) {
      thr = 0;
    }
    /* never more brake than leaves the tyres the bend */
    const used = Math.min(0.97, Math.max(Math.abs(car.accY), Math.abs(need)) / (hold * 0.92));
    brk *= Math.sqrt(1 - used * used);
    /* a right foot: less of it while the car is turning, or sliding */
    const slide = Math.abs(car.slip);
    if (slide > 0.09) {
      thr *= clamp(1 - (slide - 0.09) * 9, 0, 1);
    }
    thr = Math.min(thr, clamp(1.35 - used * used * (1.1 - this.who.craft * 0.35), 0.15, 1));
    if (wide) {
      thr = Math.min(thr, 0.6);
    }
    input.throttle += clamp(thr - input.throttle, -14 * dt, 7 * dt);
    input.brake += clamp(brk - input.brake, -9 * dt, 12 * dt);
    /* going nowhere, or round the wrong way: it gets itself pointed down the
     * road again, forwards on full lock if it is facing that way at all and
     * backwards if it is not, and after a while a marshal does it */
    const face = car.hx * R.hx[i] + car.hz * R.hz[i];
    if (this.back > 0 || v < 1.5 || face < 0.35) {
      this.recover(dt, v, face, i);
    } else if (v > 6) {
      this.stuck = 0;
      this.lost = Math.max(0, this.lost);
    }
    car.step(dt, input);
  }

  /* Getting going again. `stuck` is how long it has been about it. */
  recover(dt, v, face, i) {
    const R = ring();
    const { car, input } = this;
    this.stuck += dt;
    if (v > 7 && face < 0.35) {
      /* still sliding: both feet in until it is over */
      input.brake = 1;
      input.throttle = 0;
      input.clutch = 1;
      return;
    }
    const turn = car.hx * R.hz[i] - car.hz * R.hx[i];
    if (this.back > 0) {
      this.back -= dt;
      input.brake = car.gear > 0 && v > 1 ? 1 : 0;
      input.shift = car.gear > -1 && car.shiftT <= 0 ? -1 : 0;
      input.throttle = car.gear < 0 ? 0.5 : 0;
      input.steer = turn > 0 ? -1 : 1;
      if (this.back <= 0 || face > 0.8) {
        this.back = 0;
        car.shift(1);
        input.shift = 0;
      }
    } else if (this.stuck > 1.2) {
      if (car.gear < 1 && car.shiftT <= 0) {
        car.shift(1);
      }
      input.throttle = 0.45;
      input.brake = 0;
      input.steer = face > 0.5 ? input.steer : (turn > 0 ? 1 : -1);
      if (v < 0.8 && this.stuck > 2.4) {
        this.back = 1.8;
        this.stuck = 1.3;
        this.tries = (this.tries || 0) + 1;
      }
    }
    if (this.stuck > 9 || this.tries > 2) {
      this.rescue = true;
      this.tries = 0;
      this.stuck = 0;
    }
  }
}
