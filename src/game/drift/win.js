/*
 * win.js: a battle won, and what a driver does about it.
 *
 * Behind the results of any other run is its best slide. Behind a battle won the
 * car goes round and round on the road by the line, in its own smoke, with the
 * rival parked and looking on, and then the slide. Behind one lost it is the
 * rival who goes round, and the player's own car that has to look on.
 *
 * IT IS DRIVEN. A car of its own, on this road and against its walls, by the
 * hands that do it for a player in free drive (./donut.js). It is not of the run,
 * and so it is not in the run's film. Where the road has no room for it within
 * reach, as a mountain pass has not, there is none and the slide is first.
 *
 *   W = new Win(D, mine)        whose it was: the player's, or the rival's
 *   W.ok                        whether there is somewhere to do it
 *   W.play(ms)                  a picture's worth of it, false once it is over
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

import { CAR_STEP } from '../../car/carmodel.js';
import { P } from '../../car/drawncar.js';
import { at, wrapS } from './course.js';
import { Donut } from './donut.js';
import { MOST } from './hold.js';

/* the room it wants, m, from the middle of the road to whatever stands beside
 * it, and that much of it along the road too; how straight, 1/m */
const NEEDS = 6.3;
const ALONG = 9;
const STRAIGHT = 1 / 90;
/* where in the road it begins, from the middle, against the way it turns, m:
 * from there the ring comes to lie in the middle */
const FROM = 3.2;
/* how long before it is looked at, so that it is going round in smoke by then,
 * and how long it is looked at, s */
const LEAD = 3.4;
const LASTS = 10;
/* the lens: how far off, how high, and how fast it goes round the other way */
const FAR = 9.5;
const HIGH = 1.5;
const GOES = 0.09;

export class Win {
  constructor(D, mine = true) {
    this.D = D;
    this.mine = mine;
    this.t = 0;
    this.n = 0;
    this.acc = 0;
    this.ok = false;
    const s = this.place();
    if (s === null) {
      return;
    }
    const { C } = D;
    const r = at(C, s, 0, {});
    this.dir = 1;
    this.car = D.spare(mine ? D.prefs.car : D.them.id);
    this.car.seat(s - ALONG * 0.3, -FROM * this.dir);
    this.car.car.auto = true;
    this.car.car.aids.abs = 1;
    this.ask = {
      throttle: 1, brake: 0, steer: this.dir, hand: 1,
    };
    this.donut = new Donut();
    /* whoever lost, on the far side of it, with its nose this way */
    const other = D.spare(mine ? D.them.id : D.prefs.car);
    other.seat(s + ALONG * 1.35, C.half * 0.55);
    const o = other.car;
    const l = Math.hypot(r.x - o.x, r.z - o.z) || 1;
    other.seat(0, 0, 0, {
      x: o.x, y: o.y, z: o.z, hx: (r.x - o.x) / l, hz: (r.z - o.z) / l,
    });
    for (let k = 0; k < 240; k += 1) {
      other.input.brake = 1;
      other.car.step(CAR_STEP, other.input);
    }
    this.other = other;
    other.posed();
    /* the lens looks along the road, which is where there is room for one */
    this.mid = [r.x, r.y ?? this.car.car.y, r.z];
    this.a = Math.atan2(-r.hz, -r.hx) + 0.42;
    D.fx.clear();
    for (let k = 0; k < LEAD * 30; k += 1) {
      this.go(1 / 30);
      this.smoke(1 / 30);
    }
    this.ok = this.donut.on && this.donut.turned > 2;
    if (this.ok && mine) {
      D.paper.rain(...this.mid);
    }
    this.t = 0;
  }

  /* The nearest metre to the line with the room for it, or null. */
  place() {
    const { C } = this.D;
    const { ds } = C;
    const far = Math.min(C.length * (C.closed ? 0.5 : 1), 700);
    for (let k = 0; k < far; k += 6) {
      for (const way of [1, -1]) {
        const s = C.startS + way * k;
        if (!C.closed && (s < ALONG * 2 || s > C.length - ALONG * 2)) {
          continue;
        }
        let good = C.half > 4.4;
        for (let q = -ALONG; good && q <= ALONG * 1.6; q += 2) {
          const i = C.wrap(Math.round(wrapS(C, s + q) / ds));
          good = Math.abs(C.k[i]) < STRAIGHT && (!C.roomL || (C.roomL[i] > NEEDS && C.roomR[i] > NEEDS));
        }
        if (good) {
          return wrapS(C, s);
        }
      }
    }
    return null;
  }

  go(dt) {
    const { car: e, donut, ask } = this;
    this.acc += dt;
    while (this.acc >= CAR_STEP) {
      this.acc -= CAR_STEP;
      this.n += 1;
      if (this.n % 2 === 0) {
        ask.hand = this.n < 300 ? 1 : 0;
        e.input.most = MOST;
        donut.step(CAR_STEP * 2, e.car, ask, e.input);
      }
      e.car.step(CAR_STEP, e.input);
      if (this.n % 2 === 0) {
        e.contact.car1(e.car, e.hit);
      }
    }
    e.posed();
  }

  smoke(s) {
    const { D, mine } = this;
    const [me, them] = mine ? [this.car, this.other] : [this.other, this.car];
    D.fx.from(0, me.pose, D.drawn.me.body, s, D.dye);
    D.fx.from(1, them.pose, D.drawn.them.body, s, D.theirs);
    const p = this.car.pose;
    D.fx.leans(p[P.hx], p[P.hz], p[P.roll], p[P.pitch]);
    D.clock += s * 1000;
    D.fx.frame(D.clock);
  }

  play(ms) {
    const { D, car, other } = this;
    const dt = Math.min(0.05, ms / 1000);
    this.t += dt;
    if (!this.ok || !this.donut.on || this.t > LASTS) {
      return false;
    }
    this.go(dt);
    const p = car.pose;
    const { mid } = this;
    mid[0] += (p[0] - mid[0]) * dt * 0.5;
    mid[1] += (p[1] - mid[1]) * dt * 0.5;
    mid[2] += (p[2] - mid[2]) * dt * 0.5;
    const me = this.mine ? p : other.pose;
    D.drawn.me.put(me, D.sway);
    D.drawn.them.put(this.mine ? other.pose : p, D.sway);
    D.crown(D.cupWon);
    D.posts.frame(dt);
    D.paper.frame(dt, D.cams.cam);
    D.tell(me);
    D.inside(false, me, dt);
    const { cams } = D;
    const { cam } = cams;
    const a = this.a + this.t * GOES;
    cam[0] = mid[0] + Math.cos(a) * FAR;
    cam[1] = mid[1] + HIGH;
    cam[2] = mid[2] + Math.sin(a) * FAR;
    cam[3] = mid[0];
    cam[4] = mid[1] + 0.75;
    cam[5] = mid[2];
    cams.useQuat = false;
    cams.roll = 0;
    cams.fov = 46;
    D.take.plan(2);
    D.take.thin(p);
    this.smoke(dt);
    /* (its sound is a car's of the player's kind, whoever's it is) */
    D.take.hear(ms, p);
    return true;
  }
}
