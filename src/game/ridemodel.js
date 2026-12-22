/*
 * ridemodel.js: the downhill bike a pilot rides, no browser in it, so the
 * checks can ride it in Node (scripts/downhill-check.js).
 *
 * THE BIKE IS NOT THE PLANT. The quad's plant is held where it stands while
 * a pilot rides, and nothing here reaches it, so nothing here touches the
 * flight's determinism.
 *
 * WHAT THE STATE IS. `s` down the line, `d` across it (left is +), `v` the
 * speed, and `psi`, the bike's heading off the line's own (right is +). The
 * bars set the curvature the tyres are asked for, the tyres give as much of
 * it as they grip, and the line's own bend is the difference: a rider who
 * does nothing in a corner rides straight into the outside of it. That is
 * the whole game, so it is the rider's to do in both modes.
 *
 *   manual  the bars and the brakes are the rider's, all of them
 *   assist  the bike brakes itself down to what the next corner will hold
 *           and follows the bend, and the stick picks a line across the lane
 *
 * THE AIR. The bike leaves the ground where the ground falls sheer away (a
 * lip, a drop), flies a ballistic path and lands where that path meets the
 * ground again. A gap cased, a face hit, a landing too deep or sideways is a
 * crash, and so is meeting a wall square on. A wall met at a glance scrubs.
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

import { pointAt, legAt } from '../maps/downhill/course.js';

export const RIDE_STEP = 1 / 240;
export const RIDE_MODES = ['assist', 'manual'];
const G = 9.81;
const PEDAL = 4.4;
const PEDAL_TOP = 16;
const BRAKE = 9;
const DRAG = 0.0056;
const ROLLING = 0.14;
/* The tightest the bars turn, a metre, and what the tyres hold, m/s2: on
 * the flat, up a berm, and on stairs, where the wheels skip. */
const BAR_MAX = 0.34;
const GRIP = 9.5;
const BERM = 7.5;
const GRIP_STAIRS = 6;
const POP = 3;
const LAND_HARD = 13;
const LAND_LEAN = 0.6;
/* How square a wall has to be met to stop the run, m/s into it. */
const WALL_HARD = 3.4;
const DOWN_MS = 1500;
/* How close to a wall the bars' ends let the wheels get. */
const BAR_HALF = 0.42;

/*
 * The course's ground as a wheel meets it: the surface, with every flight
 * of stairs smoothed into a ramp over the nosings, as a bike rolls them.
 */
function wheelGround(course) {
  const stairs = course.legs.filter((l) => l.f && l.f.kind === 'stairs');
  return (s) => {
    for (const l of stairs) {
      if (s > l.s0 && s < l.s1) {
        const t = (s - l.s0) / (l.s1 - l.s0);
        return course.surf(l.s0) + (course.surf(l.s1 - 1e-6) - course.surf(l.s0)) * t + 0.08;
      }
    }
    return course.surf(s);
  };
}

const bendOf = (l) => ((l.turn || 0) * Math.PI) / 180 / (l.s1 - l.s0);

/* What a leg's tyres hold, turned to `side` (+1 right, -1 left). */
function gripOf(leg, side) {
  if (leg.f && leg.f.kind === 'stairs') {
    return GRIP_STAIRS;
  }
  const berm = leg.turn && Math.sign(leg.turn) === side ? BERM : 0;
  return GRIP + berm;
}

/* How rough a leg rides, 0 to 1, for the camera's shake and the rumble,
 * and what it sounds of. */
export function surfaceOf(course, leg, ramp) {
  if (ramp) {
    return { rough: 0.12, kind: 'wood' };
  }
  if (leg.f && leg.f.kind === 'stairs') {
    return { rough: 1, kind: 'stairs' };
  }
  if (course.id === 'dhridge') {
    return leg.rocks ? { rough: 0.8, kind: 'rock' } : (leg.slab ? { rough: 0.25, kind: 'rock' } : { rough: 0.4, kind: 'dirt' });
  }
  if (leg.f && leg.f.kind === 'roof') {
    return { rough: 0.08, kind: 'stone' };
  }
  return leg.alley || leg.arcade ? { rough: 0.16, kind: 'stone' } : { rough: 0.34, kind: 'cobble' };
}

/*
 * step(sticks) advances one RIDE_STEP. sticks { pedal, brake, steer, whip,
 * pop }, the first two 0..1, steer and whip -1..1 with right positive, pop
 * true to pull the bike off a lip.
 */
export class RideModel {
  constructor(course, mode = 'assist') {
    this.course = course;
    this.mode = mode;
    this.ground = wheelGround(course);
    this.style = 0;
    this.holes = course.flights.filter((f) => f.kind === 'gap').map((f) => {
      /* the hole runs from the lip to the landing's sheer face */
      const land = course.faces.filter((fc) => fc.kind === 'landing' && fc.s > f.a).sort((a, b) => a.s - b.s)[0];
      return { a: f.a, b: land ? land.s : f.b, name: f.name };
    });
    /* every edge the ground falls sheer away from */
    this.lips = course.faces.filter((f) => f.face > 0);
    /* the timber: where a kicker or a landing ramp is */
    this.ramps = [];
    for (const l of course.legs) {
      if (l.f && (l.f.kind === 'gap' || l.f.kind === 'step')) {
        this.ramps.push([l.s0 + l.f.at, l.s0 + l.f.at + l.f.ramp]);
        if (l.f.kind === 'gap') {
          const g1 = l.s0 + l.f.at + l.f.ramp + l.f.gap;
          this.ramps.push([g1, g1 + l.f.land]);
        }
      }
    }
    /*
     * THE CHECKPOINTS, each { s, v }: the start of the leg before every
     * feature, where a respawn has room to pedal, or for a gap the foot of
     * its run up at a speed that is known to clear it, because a rider put
     * back too slow to make the jump they just missed is a rider stuck.
     */
    this.checks = [{ s: 0.5, v: 0 }];
    for (let i = 1; i < course.legs.length; i += 1) {
      const l = course.legs[i];
      if (!l.f || l.f.kind === 'finish') {
        continue;
      }
      const gap = l.f.kind === 'gap';
      const s = gap ? l.s0 + 0.2 : Math.max(0.5, course.legs[i - 1].s0 + 0.5);
      if (s > this.checks[this.checks.length - 1].s) {
        this.checks.push({ s, v: gap ? this.clearing(l) : 9 });
      }
    }
    this.reset();
    this.style = 0;
  }

  /* The speed at a gap's run up that clears it with a pedal and a pop, and
   * a little over. */
  clearing(leg) {
    const st = { pedal: 1, brake: 0, steer: 0, whip: 0, pop: true };
    for (let v = 6; v < 20; v += 0.5) {
      this.reset(leg.s0 + 0.2);
      this.v = v;
      let flew = false;
      for (let i = 0; i < 1600 && !this.down; i += 1) {
        this.step(st);
        flew = flew || this.air;
        if (flew && !this.air) {
          break;
        }
      }
      if (flew && !this.down && !this.air) {
        return v + 1.2;
      }
    }
    return 16;
  }

  reset(s = 0.5) {
    this.s = s;
    this.d = 0;
    this.v = 0;
    this.psi = 0;
    this.bar = 0;
    this.y = this.ground(s);
    this.vy = 0;
    this.air = false;
    this.airMs = 0;
    this.lean = 0;
    this.whip = 0;
    this.whipPeak = 0;
    this.slope = this.slopeAt(s);
    this.slip = 0;
    this.scrape = 0;
    this.braking = 0;
    this.pedalling = 0;
    this.down = 0;
    this.why = '';
    this.event = '';
    this.hit = 0;
    this.landed = 0;
    this.distance = 0;
    this.check = 0;
    for (let i = 0; i < this.checks.length; i += 1) {
      if (this.checks[i].s <= s + 1e-6) {
        this.check = i;
      }
    }
  }

  /* Back to the last checkpoint passed, rolling. */
  respawn() {
    const c = this.checks[this.check];
    this.reset(c.s);
    this.v = Math.min(c.v, this.cornerSpeed(c.s, 12));
  }

  crash(why) {
    this.down = DOWN_MS;
    this.why = why;
    this.event = 'crash';
    this.hit = this.v;
    this.air = false;
  }

  slopeAt(s) {
    /* never read across a sheer face: from behind it on this side */
    const f = this.course.faces.find((q) => s - 0.2 < q.s && s + 0.2 >= q.s);
    if (f) {
      return s <= f.s
        ? (this.ground(f.s - 0.02) - this.ground(f.s - 0.42)) / 0.4
        : (this.ground(f.s + 0.42) - this.ground(f.s + 0.02)) / 0.4;
    }
    return (this.ground(s + 0.2) - this.ground(s - 0.2)) / 0.4;
  }

  onRamp(s) {
    for (const r of this.ramps) {
      if (s > r[0] && s < r[1]) {
        return true;
      }
    }
    return false;
  }

  /*
   * The fastest a rider may be going now and still brake down to what every
   * corner within `reach` metres will hold: the assist brakes to it, the bot
   * rides to it, and the screen's corner board reads it.
   */
  cornerSpeed(s, reach = 45, share = 0.86, decel = 6) {
    let best = Infinity;
    for (const l of this.course.legs) {
      if (!l.turn || l.s1 <= s) {
        continue;
      }
      const dist = l.s0 - s;
      if (dist > reach) {
        break;
      }
      const k = Math.abs(bendOf(l));
      const hold = Math.sqrt((share * gripOf(l, Math.sign(l.turn))) / k);
      const v = dist > 0 ? Math.sqrt(hold * hold + 2 * decel * dist) : hold;
      if (v < best) {
        best = v;
      }
    }
    return best;
  }

  step(st) {
    const h = RIDE_STEP;
    const c = this.course;
    this.event = '';
    this.scrape = 0;
    if (this.down > 0) {
      this.down -= h * 1000;
      this.v *= 0.985;
      if (this.down <= 0) {
        this.respawn();
        this.event = 'respawn';
      }
      return;
    }
    const leg = legAt(c, this.s);
    const half = leg.half - BAR_HALF;
    const bend = bendOf(leg);
    this.bend = bend;
    this.bar += (st.steer - this.bar) * Math.min(1, h * 11);
    let brake = st.brake;
    const cosp = Math.cos(this.psi);
    const sinp = Math.sin(this.psi);
    /* along the line: the outside of a bend is the longer way round */
    const along = 1 / Math.max(0.4, 1 + bend * this.d);
    if (!this.air) {
      const assist = this.mode === 'assist';
      if (assist) {
        const vc = this.cornerSpeed(this.s);
        if (this.v > vc) {
          brake = Math.max(brake, Math.min(1, (this.v - vc) * 0.9));
        }
      }
      this.braking = brake;
      this.pedalling = brake > 0.1 ? 0 : st.pedal;
      const k = this.slopeAt(this.s);
      this.slope = k;
      const sin = k / Math.sqrt(1 + k * k);
      let a = -G * sin - DRAG * this.v * this.v - (this.v > 0.05 ? ROLLING : 0);
      a += this.pedalling * PEDAL * Math.max(0, 1 - this.v / PEDAL_TOP);
      a -= brake * BRAKE * (this.v > 0.2 ? 1 : 0);
      /* THE BARS: the curvature asked for, and what the tyres give of it */
      const v2 = Math.max(4, this.v * this.v);
      const hold = gripOf(leg, bend !== 0 ? Math.sign(bend) : 0) / v2;
      let ask;
      if (assist) {
        const want = -this.bar * half * 0.92;
        ask = bend + (this.d - want) * 0.055 - this.psi * 0.62;
      } else {
        const b = this.bar;
        ask = (0.5 * b + 0.5 * b * b * b) * Math.min(BAR_MAX, 1.35 * hold);
      }
      ask = ask > BAR_MAX ? BAR_MAX : (ask < -BAR_MAX ? -BAR_MAX : ask);
      const over = Math.abs(ask) - hold;
      const give = over > 0 ? Math.sign(ask) * hold : ask;
      /* asked for more than it holds, the bike slides and scrubs */
      const slip = over > 0 ? Math.min(1, over / hold) : 0;
      this.slip += (slip - this.slip) * Math.min(1, h * 10);
      a -= this.slip * 3.2;
      this.turnRate = this.v * give;
      this.v += a * h;
      if (this.v < 0) {
        this.v = 0;
      }
      const ds = this.v * cosp * along * h;
      this.psi += this.turnRate * h - bend * ds;
      this.psi = this.psi > 1.2 ? 1.2 : (this.psi < -1.2 ? -1.2 : this.psi);
      this.d -= this.v * sinp * h;
      if (this.d > half || this.d < -half) {
        const side = this.d > 0 ? 1 : -1;
        /* how fast into the wall: right is -d, so a heading to the left
         * (psi below 0) goes into the left wall */
        const into = -sinp * side * this.v;
        this.d = half * side;
        if (into > WALL_HARD) {
          this.crash(c.id === 'dhridge' ? 'Off the line' : 'Into the wall');
          return;
        }
        if (into > 0) {
          this.v -= Math.min(this.v, into * 0.35);
          this.psi *= 1 - Math.min(1, h * 30);
        }
        this.v -= Math.min(this.v, 3.5 * h);
        this.scrape = 1;
      }
      const s1 = this.s + ds;
      /* off the ground at a lip or a drop, and only there: a rider's legs
       * soak up every other fold in the ground, the top of a stair or the
       * start of a chute, or the whole course would be one long flight */
      const lip = this.lips.find((f) => this.s <= f.s && s1 > f.s);
      if (lip && this.v > 1.5) {
        const kl = (this.ground(lip.s - 0.05) - this.ground(lip.s - 0.65)) / 0.6;
        const gap = this.holes.some((o) => Math.abs(o.a - lip.s) < 0.01);
        this.air = true;
        this.airMs = 0;
        this.vy = this.v * kl + (st.pop || (assist && gap) ? POP : 0);
        this.whip = 0;
        this.whipPeak = 0;
        this.s = s1;
        this.y = lip.top;
        this.event = 'lip';
      } else {
        this.s = s1;
        this.y = this.ground(s1);
        this.vy = this.v * k;
      }
      let lean = Math.atan((this.v * this.v * give) / G) * 0.8;
      lean = lean > 0.85 ? 0.85 : (lean < -0.85 ? -0.85 : lean);
      this.lean += (lean - this.lean) * Math.min(1, h * 9);
      this.whip += (0 - this.whip) * Math.min(1, h * 10);
    } else {
      this.airMs += h * 1000;
      this.braking = 0;
      this.pedalling = 0;
      this.slip = 0;
      this.vy -= G * h;
      this.v -= DRAG * 0.5 * this.v * this.v * h;
      const ds = this.v * cosp * along * h;
      const s1 = this.s + ds;
      const y1 = this.y + this.vy * h;
      this.d -= this.v * sinp * h;
      /* a rider leans the bike a little in the air, and no more */
      this.psi += (this.bar * 0.1 - this.psi) * Math.min(1, h * 1.2);
      if (this.d > half) this.d = half;
      if (this.d < -half) this.d = -half;
      this.lean += (0 - this.lean) * Math.min(1, h * 3);
      /* the whip: the yaw stick throws the bike sideways, and it comes
       * back as the stick does */
      this.whip += (st.whip * 1.1 - this.whip) * Math.min(1, h * 6);
      const wa = this.whip < 0 ? -this.whip : this.whip;
      if (wa > this.whipPeak) {
        this.whipPeak = wa;
      }
      const surf = c.surf(s1);
      const g1 = this.ground(s1);
      const under = (surf > g1 ? surf : g1);
      this.s = s1;
      if (y1 <= under) {
        /* through a face in one step: hit it */
        if (under - y1 > 0.6) {
          this.y = y1;
          this.crash('Hit the lip');
          return;
        }
        for (const hole of this.holes) {
          if (s1 > hole.a && s1 < hole.b) {
            this.y = under;
            this.crash('Cased it');
            return;
          }
        }
        const k = this.slopeAt(s1);
        const vn = (this.vy - this.v * k) / Math.sqrt(1 + k * k);
        if (vn < -LAND_HARD) {
          this.y = under;
          this.crash('Too deep');
          return;
        }
        if (wa > LAND_LEAN) {
          this.y = under;
          this.crash('Landed sideways');
          return;
        }
        this.air = false;
        this.y = g1;
        this.slope = k;
        this.vy = this.v * k;
        this.hit = -vn > 0 ? -vn : 0;
        /* a landing soaks up some speed, more the harder it is */
        this.v *= 1 - Math.min(0.25, this.hit * 0.015);
        this.landed = this.airMs;
        this.event = this.airMs > 280 ? 'land' : 'touch';
        this.style += Math.round(this.airMs / 10 + this.whipPeak * 250);
      } else {
        this.y = y1;
      }
    }
    this.distance += this.v * h;
    while (this.check + 1 < this.checks.length && this.s >= this.checks[this.check + 1].s) {
      this.check += 1;
    }
  }

  /* Where the rider is in the world, into out { x, z, hx, hz, y, pitch,
   * roll, yaw, air, steer }, in the riders' own signs (../maps/downhill/
   * riders.js): a lean, a yaw and a turn of the bars are positive to the
   * left, where the model's are positive to the right. */
  pose(out) {
    const p = pointAt(this.course, this.s, out);
    out.x = p.x + p.hz * this.d;
    out.z = p.z - p.hx * this.d;
    out.y = this.y;
    out.steer = -this.bar * 0.32 * (this.v < 4 ? 1.4 : 1) + (this.air ? this.whip * 0.5 : 0) - (this.air ? 0 : Math.min(0.2, Math.max(-0.2, (this.bend || 0) * 0.9)));
    if (this.down > 0) {
      const t = 1 - this.down / DOWN_MS;
      const u = Math.min(1, t * 4);
      out.pitch = 0;
      out.roll = 1.35 * u;
      out.yaw = 0.6 * u - this.psi;
      out.air = 0;
      return out;
    }
    out.pitch = this.air ? Math.atan2(this.vy, Math.max(1, this.v)) * 0.6 : Math.atan(this.slope);
    out.roll = -this.lean - this.whip * 0.45;
    out.yaw = -this.whip * 0.6 - this.psi - this.slip * 0.35 * Math.sign(this.lean || 1);
    out.air = this.air ? 1 : 0;
    return out;
  }
}

/*
 * A RIDER WHO IS NOT A PERSON, for a room's empty saddle, the title and the
 * checks: into `out`, the sticks a decent rider would hold now. `skill` 0 to
 * 1 is how near the corner's limit they brake to.
 */
export function riderSticks(m, skill, out) {
  const c = m.course;
  const vc = m.cornerSpeed(m.s, 50, 0.6 + 0.24 * skill, 5 + 2.5 * skill);
  out.brake = m.v > vc ? Math.min(1, (m.v - vc) * 0.8) : 0;
  out.pedal = out.brake > 0 ? 0 : 1;
  out.whip = 0;
  out.pop = true;
  if (m.mode === 'assist') {
    out.steer = 0;
    return out;
  }
  /* a point ahead on the line, and the arc that goes through it */
  const look = 2.5 + m.v * 0.28;
  let ahead = 0;
  let turned = 0;
  let x = 0;
  /* the line's own shape ahead in this place's frame, three chords of it */
  for (let i = 0; i < 6; i += 1) {
    const ds = look / 6;
    const l = legAt(c, m.s + ahead);
    turned += bendOf(l) * ds;
    x += Math.sin(turned) * ds;
    ahead += ds;
  }
  const right = x + m.d;
  const k = (2 * (right * Math.cos(m.psi) - look * Math.sin(m.psi))) / (look * look);
  const l = legAt(c, m.s);
  const v2 = Math.max(4, m.v * m.v);
  const top = Math.min(BAR_MAX, 1.35 * (gripOf(l, l.turn ? Math.sign(l.turn) : 0) / v2));
  let b = k / top;
  b = b > 1 ? 1 : (b < -1 ? -1 : b);
  /* back through the bars' curve: b = 0.5 x + 0.5 x^3, two rounds of it */
  let u = b;
  for (let i = 0; i < 3; i += 1) {
    u -= (0.5 * u + 0.5 * u * u * u - b) / (0.5 + 1.5 * u * u);
  }
  out.steer = u > 1 ? 1 : (u < -1 ? -1 : u);
  return out;
}
