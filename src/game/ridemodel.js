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
 * THE HANDS HAVE MORE THAN A LINE TO PICK. A hop is loaded by holding it and
 * let go where the rider wants it: anywhere on the flat, or at a lip, where
 * the last few metres pay the most. The brake held into a corner with the
 * bars over breaks the back wheel loose, and the bike turns in tighter than
 * it grips. In the air the yaw throws a whip and the bars pulled back turn a
 * flip: on assist the bike is turned to come round in the air there is, by
 * hand the rider lets go in time or does not. What is landed is worth points
 * and a second or two of push, so a run ridden with style is a faster one.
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
/* Both brakes, hard: three quarters of a g, which is what a rider with their
 * weight right back gets out of dry dirt before the front pushes. */
const BRAKE = 7.4;
const DRAG = 0.0056;
const ROLLING = 0.14;
/* The tightest the bars turn, a metre, and what the tyres hold, m/s2: on
 * the flat, up a berm, and on stairs, where the wheels skip. */
const BAR_MAX = 0.34;
const GRIP = 9.5;
const BERM = 7.5;
const GRIP_STAIRS = 6;
/* THE TYRES HAVE ONE GRIP and share it: what the brakes are using is not
 * there to turn with. How far ahead a berm is felt coming, s, and how fast
 * the hold changes from one ground to the next, so a corner is leaned into
 * and does not begin like a switch. */
const GRIP_AHEAD = 0.14;
const GRIP_RATE = 13;
/* THE LINE, on assist: how fast the bike goes across for a line, a second
 * and m/s, how sharply it sets off and settles, and how much of what the
 * corner leaves the tyres it may use on the way. */
const LINE_K = 3.4;
const LINE_V = 3.4;
const LINE_A = 9;
const LINE_HOLD = 0.72;
/* And how long before a bend it begins to lean for it, and after one it is
 * still coming up, s: from one corner over into the next is a movement. */
const TURN_IN = 0.15;
/* By hand on a straight, with the bars let go: how fast the bike runs out
 * true with the trail, a second. A wheel does this by itself. */
const TRUE_K = 0.7;
/* A KEY IS NOT A STICK, it is over or it is not, so by hand a keyboard gets
 * what a thumb would have given: held into a bend it holds the bend and a
 * bit more, it stops turning in once the bike is crossing the trail at
 * KEY_V, m/s, which is short of a crash, and let go it straightens sooner. */
const KEY_BEND = 1.25;
const KEY_V = 3;
const KEY_TRUE_K = 2.4;
const POP = 3;
const LAND_HARD = 15.5;
const LAND_LEAN = 0.6;
/* How square a wall has to be met to stop the run, m/s into it. */
const WALL_HARD = 3.4;
const DOWN_MS = 1500;
/* Thrown by the same place this many times running, a rider is put down on
 * the far side of it: it has cost them far more than it takes to ride. */
const FALLS_MOST = 4;
/* A hop: how long it takes to load, s, what it is worth let go at once and
 * loaded full, m/s, and how near a lip it has to be let go to be a good one. */
const LOAD_S = 0.3;
const HOP = 1.5;
const HOP_FULL = 1.9;
const HOP_LIP_M = 2.6;
/* The back wheel loose: how much tighter it turns, how much more it holds,
 * and the slowest it breaks away. */
const DRIFT_TURN = 0.4;
const DRIFT_HOLD = 0.2;
const DRIFT_V = 5;
/* The flip by hand, rad/s, the least air assist will start one in, s, and
 * how far off level the wheels may come down. */
const FLIP_RATE = 6.6;
const FLIP_AIR = 0.7;
const FLIP_OFF = 0.85;
/* The push a trick pays: seconds of it a point, the most there can be, m/s2
 * and how far over the pedals' own top it carries. */
const PUSH_A_POINT = 1 / 420;
const PUSH_MOST = 2.2;
const PUSH = 3.2;
const PUSH_TOP = 3.5;
/* FLOW: a trick, a drift or a tight line inside FLOW_MS of wheels on the
 * ground since the last one is worth once more than it was, up to FLOW_MOST
 * times. It is points and never speed. */
const FLOW_MS = 5000;
const FLOW_MOST = 5;
/* A tight line: how far over to the inside a corner was ridden on the whole,
 * of the room there was, and the slowest it is one, m/s. */
const TIGHT = 0.5;
const TIGHT_V = 5;
const TAU = Math.PI * 2;
/* How close to a wall the bars' ends let the wheels get. */
const BAR_HALF = 0.42;

/*
 * The course's ground as a wheel meets it: the surface, with every flight
 * of stairs smoothed into a ramp over the nosings, as a bike rolls them, and
 * eased off the last one onto the flat. The foot of a flight was a step down
 * of a hand once, taken in no time at all, and the bike dipped and the
 * rider's eyes jumped a metre with it.
 */
const NOSE = 0.08;
function wheelGround(course) {
  const stairs = course.legs.filter((l) => l.f && l.f.kind === 'stairs').map((l) => {
    const top = course.surf(l.s0);
    const foot = course.surf(l.s1 - 1e-6);
    const over = foot + NOSE - course.surf(l.s1 + 1e-6);
    const fall = (top - foot) / (l.s1 - l.s0);
    return { s0: l.s0, s1: l.s1, top, fall, over, run: (2 * over) / fall };
  });
  return (s) => {
    for (const f of stairs) {
      if (s > f.s0 && s < f.s1) {
        const u = s - f.s0;
        return f.top - f.fall * u + NOSE * (u < 1 ? u * u * (3 - 2 * u) : 1);
      }
      if (s >= f.s1 && s < f.s1 + f.run) {
        const u = 1 - (s - f.s1) / f.run;
        return course.surf(s) + f.over * u * u;
      }
    }
    return course.surf(s);
  };
}

/* An angle as the shortest way round, -PI to PI. */
const wrap = (a) => a - Math.round(a / TAU) * TAU;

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
  return leg.alley || leg.arcade || leg.hall ? { rough: 0.16, kind: 'stone' } : { rough: 0.34, kind: 'cobble' };
}

/*
 * step(sticks) advances one RIDE_STEP. sticks { pedal, brake, steer, whip,
 * hop, flip, keys }, the first two 0..1, steer and whip -1..1 with right
 * positive, hop true while a hop is being loaded, flip 0..1 the bars pulled
 * back, keys true when the hands are a keyboard's. `pop` is for a rider who
 * is not a person: off every lip as a decent one would.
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
      } else if (l.f && l.f.crib) {
        this.ramps.push([l.s0, l.s1]);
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
    this.fresh();
  }

  /* A run from the top, with nothing remembered of the last one. */
  fresh() {
    this.fell = -1;
    this.falls = 0;
    this.back = null;
    this.reset();
    this.style = 0;
    this.flow = 1;
    this.flowMs = 0;
    this.flowTop = 1;
    this.tight = 0;
    this.stunts = 0;
  }

  /* The speed at a gap's run up that clears it with a pedal and nothing
   * else, and a little over: a rider put back short of it would be put back
   * for ever, so nothing here is anything they have to know to do. */
  clearing(leg) {
    const st = { pedal: 1, brake: 0, steer: 0, whip: 0 };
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
    this.pitch = Math.atan(this.slope);
    this.slip = 0;
    this.grip = this.gripAt(s);
    this.scrape = 0;
    this.braking = 0;
    this.pedalling = 0;
    this.load = 0;
    this.drift = 0;
    this.driftMs = 0;
    this.push = 0;
    this.corner = null;
    this.inside = 0;
    this.flip = 0;
    this.flipV = 0;
    this.flipArm = false;
    this.flipAuto = false;
    this.tricks = this.tricks || [];
    this.tricks.length = 0;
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

  /* Back to the last checkpoint passed, rolling, or past what keeps
   * throwing them. */
  respawn() {
    let c = this.checks[this.check];
    this.why0 = this.why;
    this.past = this.falls >= FALLS_MOST;
    if (this.past) {
      c = { s: Math.min(this.fellTo + 0.5, this.course.finishS - 6), v: 8 };
      this.falls = 0;
      this.fell = -1;
      /* and from here on, not back in front of it */
      this.back = c;
    } else if (this.back && this.back.s > c.s) {
      c = this.back;
    }
    this.reset(c.s);
    this.v = Math.min(c.v, this.cornerSpeed(c.s, 12));
  }

  crash(why) {
    this.down = DOWN_MS;
    this.why = why;
    const leg = legAt(this.course, this.s);
    this.falls = this.fell === leg.s0 ? this.falls + 1 : 1;
    this.fell = leg.s0;
    this.fellTo = leg.s1;
    this.event = 'crash';
    this.hit = this.v;
    this.air = false;
    this.load = 0;
    this.push = 0;
    this.driftMs = 0;
    this.flow = 1;
    this.flowMs = 0;
    this.corner = null;
    this.tricks.length = 0;
    /* over the bars at speed, or stopped by what was hit */
    this.tumble = this.v > 7 ? 1 : 0;
    if (why === 'Hit the lip' || why === 'Into the wall') {
      this.v *= 0.2;
    }
    this.flipFrom = wrap(this.flip);
    this.flip = 0;
  }

  /* A trick landed: its points, as many times over as the flow is, and the
   * push it is worth, which the flow has no part in. */
  paid(name, pts) {
    const worth = pts * this.flow;
    this.tricks.push({ name, pts: worth, flow: this.flow });
    this.style += worth;
    this.push = Math.min(PUSH_MOST, this.push + pts * PUSH_A_POINT);
  }

  /* One more in the chain, once for a landing whatever was in it. */
  link() {
    this.flow = Math.min(FLOW_MOST, this.flow + 1);
    this.flowTop = Math.max(this.flowTop, this.flow);
    this.flowMs = FLOW_MS;
  }

  /*
   * THE TIGHT LINE: how far inside a corner was ridden, taken over the whole
   * of it, and paid on the way out. The inside is the shorter way round, and
   * a rider who puts the bike there and holds it comes out with a push, so a
   * corner is something to do and not something to wait for.
   */
  cornered(leg, half, ds) {
    if (leg !== this.corner) {
      const was = this.corner;
      if (was && this.inside / (was.s1 - was.s0) > TIGHT && this.v > TIGHT_V) {
        this.tight += 1;
        this.paid('Tight line', Math.round(40 + 40 * Math.min(1, Math.abs(was.turn) / 90)));
        this.link();
      }
      this.corner = leg.turn ? leg : null;
      this.inside = 0;
    }
    if (this.corner) {
      this.inside += (-this.d * Math.sign(leg.turn) / half) * ds;
    }
  }

  /* How long until these wheels are down again, s, nothing touched. */
  airLeft() {
    let { s, y, vy } = this;
    const v = this.v * Math.cos(this.psi);
    const dt = 1 / 60;
    for (let t = 0; t < 4; t += dt) {
      vy -= G * dt;
      y += vy * dt;
      s += v * dt;
      if (y <= this.ground(s)) {
        return t;
      }
    }
    return 4;
  }

  /* Off the ground by the rider's own legs. */
  hop(k, near) {
    this.air = true;
    this.airMs = 0;
    this.vy = this.v * k + HOP + HOP_FULL * this.load + (near ? 0.5 : 0);
    this.goodPop = near && this.load > 0.6;
    this.load = 0;
    this.whip = 0;
    this.whipPeak = 0;
    this.flipArm = false;
    this.flipAuto = false;
    this.y = this.ground(this.s) + 0.01;
    this.event = 'lip';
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

  /* What the ground at s holds. */
  gripAt(s) {
    const l = legAt(this.course, s);
    return gripOf(l, l.turn ? Math.sign(l.turn) : 0);
  }

  /* The line's bend, taken over w metres either side of s. */
  bendAbout(s, w) {
    const a = legAt(this.course, s - w);
    const b = legAt(this.course, s + w);
    if (a === b || w <= 0) {
      return bendOf(b);
    }
    const u = Math.max(0, Math.min(1, (s + w - b.s0) / (2 * w)));
    return bendOf(a) * (1 - u) + bendOf(b) * u;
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
  cornerSpeed(s, reach = 45, share = 0.86, decel = 5) {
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
      /* on along the ground it fell on, to the first sheer edge at most */
      this.v = Math.max(0, this.v - 11 * h);
      const s1 = this.s + this.v * h;
      const inHole = this.holes.some((o) => s1 > o.a - 0.6 && s1 < o.b + 0.2);
      if (inHole || this.course.faces.some((f) => f.s > this.s - 0.01 && f.s < s1 + 0.6)) {
        this.v = 0;
      } else {
        this.s = s1;
        this.y += (this.ground(s1) - this.y) * Math.min(1, h * 14);
      }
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
    /* A stick is already where the hand put it, and only needs its noise
     * taken off. A key is all or nothing: it goes over at the pace a rider
     * leans in and comes back faster, and short of what breaks the tyres
     * loose unless the brake asks for that. */
    const to = st.keys && !this.air && this.mode !== 'assist' && st.brake < 0.25 ? st.steer * 0.86 : st.steer;
    const over1 = Math.abs(to) > Math.abs(this.bar) && to * this.bar >= 0;
    this.bar += (to - this.bar) * Math.min(1, h * (st.keys ? (over1 ? 12 : 18) : 24));
    let brake = st.brake;
    if (this.push > 0) {
      this.push = Math.max(0, this.push - h);
    }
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
      if (this.push > 0 && brake < 0.1) {
        a += PUSH * Math.min(1, this.push * 3) * Math.max(0, Math.min(1, (PEDAL_TOP + PUSH_TOP - this.v) / 4));
      }
      /* THE BACK WHEEL LOOSE: the rider's own brake, the bars well over */
      const loose = st.brake > 0.25 && Math.abs(this.bar) > 0.45 && this.v > DRIFT_V && !(leg.f && leg.f.kind === 'stairs');
      this.drift += ((loose ? 1 : 0) - this.drift) * Math.min(1, h * (loose ? 9 : 5));
      if (loose) {
        this.driftMs += h * 1000;
      } else if (this.driftMs > 0 && this.drift < 0.3) {
        if (this.driftMs > 420) {
          this.paid('Drift', Math.round(Math.min(1600, this.driftMs) * 0.16));
          this.stunts += 1;
          this.link();
        }
        this.driftMs = 0;
      }
      a -= brake * BRAKE * (1 - 0.5 * this.drift) * (this.v > 0.2 ? 1 : 0);
      /* THE BARS: the curvature asked for, and what the tyres give of it */
      const v2 = Math.max(4, this.v * this.v);
      const here = gripOf(leg, bend !== 0 ? Math.sign(bend) : 0);
      const next = this.gripAt(this.s + this.v * GRIP_AHEAD);
      this.grip += ((next > here ? next : here) - this.grip) * Math.min(1, h * GRIP_RATE);
      const all = this.grip * (1 + DRIFT_HOLD * this.drift);
      const used = (brake * BRAKE) / all;
      const hold = (all * Math.sqrt(Math.max(0.2, 1 - used * used))) / v2;
      let ask;
      if (assist) {
        /* across at a rider's pace and settled there, whatever the speed:
         * how fast to be crossing now, and the lean that gets it there */
        const want = -this.bar * half * 0.92;
        let vd = (want - this.d) * LINE_K;
        vd = vd > LINE_V ? LINE_V : (vd < -LINE_V ? -LINE_V : vd);
        let k1 = (-(vd + this.v * sinp) * LINE_A) / v2;
        const most = hold * LINE_HOLD;
        k1 = k1 > most ? most : (k1 < -most ? -most : k1);
        ask = this.bendAbout(this.s, this.v * TURN_IN) * along * cosp + k1;
        /* never asked for a slide: the line gives way before the corner */
        ask = ask > hold ? hold : (ask < -hold ? -hold : ask);
      } else {
        const b = this.bar;
        ask = (0.5 * b + 0.5 * b * b * b) * Math.min(BAR_MAX, 1.35 * hold) * (1 + DRIFT_TURN * this.drift);
        if (st.keys) {
          const side = b < 0 ? -1 : 1;
          const bends = bend * side > 0 ? bend * side : 0;
          const w = b * side;
          if (bends > 0 && ask * side < bends * KEY_BEND * w) {
            ask = side * Math.min(bends * KEY_BEND * w, Math.max(hold, ask * side));
          }
          /* over the trail as fast as it should go: only the bend is left */
          const room = Math.max(0, Math.min(1, (KEY_V - this.v * sinp * side) / 1.2));
          const rest = bends * along;
          if (ask * side > rest) {
            ask = side * (rest + (ask * side - rest) * room);
          }
        }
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
      if (!assist && bend === 0 && this.bar < 0.06 && this.bar > -0.06) {
        this.psi -= this.psi * (st.keys ? KEY_TRUE_K : TRUE_K) * h;
      }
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
      this.cornered(leg, half, ds);
      if (this.flowMs > 0) {
        this.flowMs -= h * 1000;
        if (this.flowMs <= 0) {
          this.flow = 1;
        }
      }
      const s1 = this.s + ds;
      /* off the ground at a lip or a drop, and only there: a rider's legs
       * soak up every other fold in the ground, the top of a stair or the
       * start of a chute, or the whole course would be one long flight */
      const lip = this.lips.find((f) => this.s <= f.s && s1 > f.s);
      if (st.hop) {
        this.load = Math.min(1, this.load + h / LOAD_S);
      }
      const near = this.v > 1.5 && this.load > 0 && this.lips.some((f) => f.s >= s1 && f.s - s1 < HOP_LIP_M);
      if (!lip && this.load > 0 && !st.hop) {
        this.s = s1;
        this.hop(k, near);
      } else if (lip && this.v > 1.5) {
        const kl = (this.ground(lip.s - 0.05) - this.ground(lip.s - 0.65)) / 0.6;
        const gap = this.holes.some((o) => Math.abs(o.a - lip.s) < 0.01);
        this.air = true;
        this.airMs = 0;
        const legs = this.load > 0 ? HOP + HOP_FULL * this.load : 0;
        this.vy = this.v * kl + Math.max(legs, st.pop || gap ? POP : 0);
        this.goodPop = this.load > 0.6;
        this.load = 0;
        this.flipArm = false;
        this.flipAuto = false;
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
      /* the lean the corner asks for, and it arrives with the turn: a bike
       * that turns first and leans after is a car */
      let lean = Math.atan((this.v * this.v * give) / G) * 0.94;
      lean = lean > 0.92 ? 0.92 : (lean < -0.92 ? -0.92 : lean);
      this.lean += (lean - this.lean) * Math.min(1, h * 15);
      this.whip += (0 - this.whip) * Math.min(1, h * 10);
      this.flip += (0 - this.flip) * Math.min(1, h * 12);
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
      /* THE FLIP: the bars pulled back, afresh since the wheels left, so a
       * brake still held off a drop is only a brake */
      const pull = st.flip || 0;
      if (pull < 0.3) {
        this.flipArm = true;
      }
      if (this.mode === 'assist') {
        if (this.flipArm && pull > 0.6 && !this.flipAuto && this.flip === 0) {
          const left = this.airLeft();
          if (left > FLIP_AIR) {
            this.flipAuto = true;
            this.flipV = TAU / (left * 0.86);
          }
        }
        if (this.flipAuto) {
          this.flip = Math.min(TAU, this.flip + this.flipV * h);
        }
      } else {
        const want = this.flipArm || this.flip > 0 ? (pull > 0.3 ? pull * FLIP_RATE : 0) : 0;
        this.flipV += (want - this.flipV) * Math.min(1, h * (want ? 14 : 9));
        this.flip += this.flipV * h;
        if (want === 0) {
          /* let go near level, the rider brings the wheels the rest */
          const off = wrap(this.flip);
          if (Math.abs(off) < FLIP_OFF * 1.3) {
            this.flip -= off * Math.min(1, h * 3.2);
          }
        }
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
        const off = wrap(this.flip);
        if (Math.abs(off) > FLIP_OFF) {
          this.y = under;
          this.crash(off < 0 ? 'Under rotated' : 'Over rotated');
          return;
        }
        const turns = Math.round(this.flip / TAU);
        this.flip = off;
        this.flipV = 0;
        this.air = false;
        this.y = g1;
        this.slope = k;
        this.vy = this.v * k;
        this.hit = -vn > 0 ? -vn : 0;
        /* a landing soaks up some speed, more the harder it is */
        this.v *= 1 - Math.min(0.25, this.hit * 0.015);
        this.landed = this.airMs;
        this.event = this.airMs > 280 ? 'land' : 'touch';
        if (this.airMs > 280) {
          const pts = Math.round(this.airMs / 10);
          if (turns > 0) {
            this.paid(turns > 1 ? `${turns} flips` : 'Backflip', turns * 500 + pts);
          }
          if (this.whipPeak > 0.35) {
            this.paid('Whip', Math.round(this.whipPeak * 250) + (turns > 0 ? 0 : pts));
          }
          if (!turns && this.whipPeak <= 0.35) {
            this.paid(this.landed > 900 ? 'Sent it' : 'Air', pts);
          }
          if (this.goodPop) {
            this.paid('Good pop', 60);
          }
          if (turns > 0 || this.whipPeak > 0.35 || this.goodPop) {
            this.stunts += 1;
            this.link();
          }
        }
        this.goodPop = false;
      } else {
        this.y = y1;
      }
    }
    /* The frame's own angle, up and down. The wheels meet a landing at once
     * and the bike takes it over the length of its forks. */
    const tilt = this.air ? Math.atan2(this.vy, Math.max(1, this.v)) * 0.6 : Math.atan(this.slope);
    this.pitch += (tilt - this.pitch) * Math.min(1, h * (this.air ? 9 : 11));
    this.distance += this.v * h;
    while (this.check + 1 < this.checks.length && this.s >= this.checks[this.check + 1].s) {
      this.check += 1;
    }
  }

  /* Where the rider is in the world, into out { x, z, hx, hz, y, pitch,
   * roll, yaw, air, steer, flip, tuck }, in the riders' own signs
   * (../maps/downhill/riders.js): a lean, a yaw and a turn of the bars are
   * positive to the left, where the model's are positive to the right.
   * `lead` is how much of a step the frame is past the last one, s: the bike
   * is drawn where it is by then, so a screen that is no multiple of the
   * steps shows no beat between them, and nothing is drawn late for it. */
  pose(out, lead = 0) {
    let { s, d, y } = this;
    if (lead > 0 && !(this.down > 0)) {
      const on = this.v * Math.cos(this.psi) * lead;
      const lip = this.lips.find((f) => s <= f.s && s + on > f.s);
      s = lip && !this.air ? lip.s : s + on;
      d -= this.v * Math.sin(this.psi) * lead;
      y = this.air ? Math.max(y + this.vy * lead, this.ground(s)) : (lip ? lip.top : this.ground(s));
    }
    const p = pointAt(this.course, s, out);
    out.x = p.x + p.hz * d;
    out.z = p.z - p.hx * d;
    out.y = y;
    out.flip = this.flip + (this.air ? this.flipV * lead * (this.flip > 0 && this.flip < TAU ? 1 : 0) : 0);
    out.tuck = this.air ? 0 : Math.max(this.load, this.push > 0 ? 0.45 : 0);
    out.steer = -this.bar * 0.32 * (this.v < 4 ? 1.4 : 1) + (this.air ? this.whip * 0.5 : 0) - (this.air ? 0 : Math.min(0.2, Math.max(-0.2, (this.bend || 0) * 0.9)));
    if (this.down > 0) {
      const t = 1 - this.down / DOWN_MS;
      const u = Math.min(1, t * 4);
      /* over the bars once, with a bounce in it, and then on its side */
      const w = Math.min(1, t * 2.6);
      const e = w * (2 - w);
      out.flip = this.tumble ? this.flipFrom * (1 - e) - TAU * e : this.flipFrom * (1 - u);
      out.y += this.tumble ? 0.9 * Math.abs(Math.sin(e * TAU)) * (1 - e) : 0;
      out.tuck = 0;
      out.pitch = 0;
      out.roll = 1.35 * u;
      out.yaw = 0.6 * u - this.psi;
      out.air = 0;
      return out;
    }
    out.pitch = this.pitch;
    out.roll = -this.lean - this.whip * 0.45;
    out.yaw = -this.whip * 0.6 - this.psi - (this.slip * 0.35 + this.drift * 0.5) * Math.sign(this.drift > 0.1 ? this.bar : (this.lean || 1));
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
