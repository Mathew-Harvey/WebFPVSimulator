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

import { pointAt, legAt, wheelGround } from '../maps/downhill/course.js';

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
/* THE WEIGHT ON THEM. A hollow taken fast presses the bike into the ground and
 * a crest lets it float, and the tyres hold by what is on them: how much of
 * that the rider's legs let through to the grip, the least and the most it
 * comes to, and how fast. */
const HEFT = 0.55;
const HEFT_LEAST = 0.94;
const HEFT_MOST = 1.25;
const HEFT_RATE = 14;
/* THE LINE, on assist: how fast the bike goes across for a line, a second
 * and m/s, how sharply it sets off and settles, and how much of what the
 * corner leaves the tyres it may use on the way with the bars right over. */
const LINE_K = 3.4;
const LINE_V = 3.4;
const LINE_A = 9;
const LINE_HOLD = 0.72;
/* That much of it goes by how far the bars are over: a quarter of the stick is
 * a quarter of the lean. It is brought upright again on the line with this
 * share of what set it off, which is longer and softer, and let go it wanders
 * back to the middle on no more than LINE_BACK of it. Before this, a tenth of a
 * stick was already most of the lean there was, and letting go threw the bike
 * just as far over the other way. */
const LINE_EASE = 0.45;
const LINE_BACK = 0.24;
/* and how far out a bend takes who does nothing about it, of that */
const RUN_WIDE = 0.4;
/* And how long before a bend it begins to lean for it, and after one it is
 * still coming up, s: from one corner over into the next is a movement. */
const TURN_IN = 0.15;
/* By hand on a straight, with the bars let go: how fast the bike runs out
 * true with the trail, a second. A wheel does this by itself. */
const TRUE_K = 0.7;
/* A stick's noise is taken off it at this rate, a second. It was half this
 * while a tenth of a stick was already most of the lean, and every tremble of
 * a thumb with it. */
const STICK = 40;
/* A KEY SAYS HOW FAR BY HOW LONG. Pressed, the bars go to KEY_FIRST as fast as
 * a stick would take them, on the same step, and from there the longer it is
 * held the further over they go, all the way in KEY_FULL, s, or on Manual, where
 * nobody else is steering, in KEY_HAND. A tap is a nudge.
 * Let go, or over to the other side, they come back at KEY_LET, a second. */
const KEY_FIRST = 0.36;
const KEY_FULL = 0.32;
const KEY_HAND = 0.24;
const KEY_LET = 16;
/* And by hand a keyboard gets what a thumb would have given: held into a bend
 * it holds the bend and a bit more, it stops turning in once the bike is
 * crossing the trail at KEY_V, m/s, which is short of a crash, and let go it
 * straightens sooner. */
const KEY_BEND = 1.25;
const KEY_V = 3;
const KEY_TRUE_K = 2.4;
const POP = 3;
const LAND_HARD = 15.5;
const LAND_LEAN = 0.6;
/* How long a landing is taken with the legs before the lean is all there, s. */
const SETTLE_S = 0.22;
/* The quickest a rider throws a bike from one side to the other, rad/s: a
 * hard flick, 300 degrees a second. How soon it starts is not held back. */
const TIP_MOST = 5.2;
/* How far a rider tips the bike under them with the bars right over, rad: only
 * drawn, for a body that stays over the tyres turns nothing. */
const TIPPED = 0.13;
/* How square a wall has to be met to stop the run, m/s into it. */
const WALL_HARD = 3.4;
/* How long a fall is, ms, and how much longer a fast one, which has further to
 * go before it lies still. A rider who has seen enough of it lets go of the
 * pedals and presses again, and is up as soon as from a slow one. */
const DOWN_MS = 1150;
const DOWN_MORE = 1000;
/* No further back up an open hill than this after a fall, m. */
const BACK_MOST = 72;
/* A brush with the wall, a landing a little crooked or a hand short: the bike
 * wobbles for this long, s, and has lost this share of its speed. Only a real
 * hit is a fall: one fall cost more than all the skill in a run did. */
const WOBBLE_S = 0.7;
/* How long a rider pedals without moving before they are put back, s. */
const STUCK_S = 1.6;
const BRUSH = 0.16;
/* The bars' end along the boards: what the first of it takes, a share of the
 * speed, what leaning on them goes on taking, m/s2, and how long clear of them
 * before the next is a knock again, s. */
const KNOCK = 0.09;
const LEANT = 2.6;
const CLEAR_S = 0.5;
const CROOKED = 0.95;
const SHORT_M = 1.3;
/* OPEN GROUND (../maps/downhill/real/course.js). A rider's legs take up this
 * much of a fall away under the wheels, metres, before the bike is in the air,
 * read this far ahead, s, near and further. */
const LEAVE = [[0.16, 0.1], [0.4, 0.6]];
const LEAVE_V = 4;
/* How far past the trail's edge the rough grass goes before the tape, metres,
 * and what riding on it costs, m/s2. */
const VERGE = 0.5;
const VERGE_DRAG = 3.2;
/* What a bank is worth to a tyre: the most of it, and of a slope the wrong
 * way, as a rise a metre. What rough ground takes off the speed, m/s2. */
const BANK_MOST = 0.75;
const BANK_LEAST = -0.42;
const ROUGH_DRAG = 0.55;
/* THE PUMP: the bars held down and let go in a hollow or down the back of a
 * roller push the bike on, m/s for a full load, and how hollow the ground has
 * to be there, a rise a metre a metre. */
const PUMP = 0.34;
const PUMP_BEND = 0.05;
/* THE ASSIST'S BRAKE is careful with a rider who only pedals, and leaves the
 * corner to one who leans into it: the share of the hold it brakes down to. */
const SHARE_PEDAL = 0.66;
const SHARE_LEAN = 0.92;
/* Thrown this many times without getting past the furthest place that has done
 * it, a rider is put down on the far side of it: it has cost them far more than it takes to ride. */
const FALLS_MOST = 4;
/* and sooner on a real hill, which has fifty corners where a drawn one has
 * eight: four falls at each was a quarter of an hour to the bottom */
const FALLS_OPEN = 2;
/* Hands or a foot off it in the air: how fast they go and come back, 1/s, how
 * long the flight has to have left to begin, s, how long they are out before it
 * is a trick, ms, and how far off is not back on. */
const STUNT_V = 5.5;
const STUNT_AIR = 0.42;
const STUNT_MS = 60;
const STUNT_OFF = 0.35;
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
/* THE WHIP: how much faster the bike comes round in the air than it was being
 * turned off the lip, the fastest it does, rad/s, how far over the bars have to
 * be for it to be meant, how hard they bring it back by hand, rad/s2, and the
 * furthest round it goes, rad. */
const WHIP_CARVE = 6;
const WHIP_MOST = 4.6;
const WHIP_BAR = 0.25;
const WHIP_BACK = 15;
const WHIP_FAR = 1.3;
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
/* FLAT OUT: this fast and off the brakes for this long is something done, or
 * the straights of a real track, a quarter of a minute with nothing in them to
 * jump, were time in which nobody could do anything. Points and no push: it
 * is speed already. */
const FLAT_V = 13;
const FLAT_MS = 4000;
const FLAT_PTS = 40;
const FLOW_MOST = 5;
/* A tight line: how far over to the inside a corner was ridden on the whole,
 * of the room there was, and the slowest it is one, m/s. */
const TIGHT = 0.5;
const TIGHT_V = 5;
const TAU = Math.PI * 2;
/* How close to a wall the bars' ends let the wheels get. */
const BAR_HALF = 0.42;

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

const ROUGH = {
  rock: 0.42, cobble: 0.34, dirt: 0.24, loam: 0.2, grass: 0.18, hard: 0.14, wood: 0.1,
};
/* How rough it rides at s, 0 to 1, for the camera's shake and the rumble,
 * and what it sounds of. On a hill copied from a real one the ground changes
 * where it does and not where a bend begins, so there it is asked at s: by
 * the leg, a wall of boards was the loam before it and gave dust. */
export function surfaceOf(course, leg, ramp, s) {
  if (ramp) {
    return { rough: 0.12, kind: 'wood' };
  }
  if (leg.f && leg.f.kind === 'stairs') {
    return { rough: 1, kind: 'stairs' };
  }
  if (course.open) {
    const k = course.groundAt(s === undefined ? leg.s0 : s);
    return { rough: ROUGH[k] || 0.22, kind: k };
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
 * back, keys true when the hands are a keyboard's, trick true while hop is
 * held by a person, for what is done with it in the air. `pop` is for a rider who
 * is not a person: off every lip as a decent one would.
 */
export class RideModel {
  constructor(course, mode = 'assist') {
    this.course = course;
    this.mode = mode;
    /* the jumps already paid for this run */
    this.sent = new Set();
    this.ground = wheelGround(course);
    this.style = 0;
    /* a real hill says where its gaps are itself: read off the flights
     * ridden over them, a hole would move each time it was ridden */
    this.holes = course.open ? course.gaps.map((g) => ({ a: g.s0, b: g.s1, name: g.name })) : course.flights.filter((f) => f.kind === 'gap').map((f) => {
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
    if (course.open) {
      this.openHill();
      this.fresh();
      return;
    }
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
    /* and between two features that are far apart, on whatever straight there is */
    for (const l of course.legs) {
      const s = l.s0 + 0.5;
      const k = this.checks.findIndex((q) => q.s > s);
      if (!l.f && !l.turn && k > 0 && s - this.checks[k - 1].s > 36 && this.checks[k].s - s > 24) {
        this.checks.splice(k, 0, { s, v: 9 });
      }
    }
    this.fresh();
  }

  /*
   * OFF THE GROUND, and whatever turn was in it goes too. A bike carved hard up
   * a lip leaves it still coming round. In the air the rider stops turning
   * and looks where it lands, and the turn that was in the both of them is all
   * the bike's, which is a third of it: so it comes round three times as fast,
   * and the hips throw it on from there. That is a whip, and nothing in the air
   * begins one so well. Only a turn that was asked for counts, over and above
   * the trail's own, and a little of the bars is a rider keeping to the line.
   */
  wound() {
    const side = this.carve < 0 ? -1 : 1;
    const asked = Math.max(0, Math.min(1, (this.bar * side - WHIP_BAR) / 0.35));
    this.whip = 0;
    this.whipPeak = 0;
    /* the same lean is less of a turn the faster it is ridden, and it is what
     * is leaned on that throws it */
    const w = asked * Math.min(WHIP_MOST, this.carve * side * WHIP_CARVE * Math.max(1, this.v / 11));
    this.whipV = side * w;
    this.flung = w;
    this.arced(0);
  }

  /* How the whip is spread over the time there is until the ground. */
  arced(gone) {
    const w = this.flung;
    /* how far round it goes and how long it takes about it: out on what it was
     * thrown with, and back in time for the ground, or by hand most of the way */
    this.arc = Math.max(0.35, gone + this.airLeft());
    const arc = this.arc * 0.94;
    const far = Math.min(WHIP_FAR, (w * arc) / Math.PI);
    this.out = w > 0.01 ? w / far : 3;
    /* never less than half of it: one held out by hand and not thrown had next
     * to none left on a jump of half a second, and came home so hard that it
     * went from one side to the other every few steps till the ground */
    const back = Math.max(arc / 2, arc - Math.PI / (2 * this.out));
    this.home = Math.PI / (2 * back * (this.mode === 'assist' ? 1 : 1.35));
  }

  /* The bike under the rider in the air, a step of it. */
  sideways(st, h) {
    const u = st.whip || 0;
    let push;
    const gone = this.airMs / 1000;
    /* Off a lip with the ground still close behind it nobody can say yet how
     * long it will be: a stone at the edge looked like the landing, and the
     * whip was brought home from it before it had begun. */
    if (gone < 0.2 && this.flung > 0 && gone + this.airLeft() > this.arc + 0.05) {
      this.arced(gone);
    }
    if (this.mode === 'assist' && gone > 0.2 && this.airLeft() < 0.3) {
      /* the assist has it straight again for the ground */
      push = -this.whip * 260 - this.whipV * 32;
    } else if (u > 0.08 || u < -0.08) {
      /* thrown and held by hand, as far as the hand goes */
      push = (u * 1.15 - this.whip) * 60 - this.whipV * 12;
    } else {
      /* the arms and the legs swing it out, and back under */
      const w = this.whip * this.whipV > 0 || this.whip === 0 ? this.out : this.home;
      push = -this.whip * w * w;
      if (this.mode !== 'assist') {
        /* the bars the other way bring it back, and the same way hold it out */
        push += this.bar * WHIP_BACK * (this.bar * this.whip < 0 ? 1 : 0.35) * Math.min(1, Math.abs(this.whip) * 4);
      }
    }
    const was = this.whip;
    this.whipV += push * h;
    this.whip += this.whipV * h;
    if (was * this.whip < 0 && !u) {
      /* straight again, and caught there */
      this.whipV *= 0.15;
    }
    if (this.whip > WHIP_FAR || this.whip < -WHIP_FAR) {
      /* as far as a rider's legs reach */
      this.whip = this.whip > 0 ? WHIP_FAR : -WHIP_FAR;
      this.whipV = 0;
    }
  }

  /* The bars under a key: at once to a first part of the way, and on from
   * there by how long it is held. */
  keyed(st, h) {
    const side = st.steer;
    const top = !this.air && this.mode !== 'assist' && st.brake < 0.25 ? 0.86 : 1;
    const on = this.bar * side;
    if (side === 0) {
      this.held = 0;
      this.bar -= this.bar * Math.min(1, h * KEY_LET);
    } else if (on < 0) {
      /* from the one key to the other: through the middle first */
      this.held = 0;
      this.bar += (side * KEY_FIRST - this.bar) * Math.min(1, h * KEY_LET * 1.5);
    } else {
      this.held = Math.min(1, this.held + h / (this.mode === 'assist' ? KEY_FULL : KEY_HAND));
      const to = top * (KEY_FIRST + (1 - KEY_FIRST) * this.held);
      this.bar = side * (on < to ? to : on + (to - on) * Math.min(1, h * KEY_LET));
    }
  }

  /*
   * OPEN GROUND, read once: how fast each metre can be cornered, squared and
   * before anybody's share of it, off the bend and the bank that are there.
   * And somewhere to be put back every forty metres or so: on a straight,
   * and for a gap far enough up from it to clear it.
   */
  openHill() {
    const c = this.course;
    const n = c.bend.length;
    this.holdV2 = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      const k = Math.abs(c.bendAt(i));
      this.holdV2[i] = k > 1 / 160 ? this.gripOn(i, 0, Math.sign(c.bendAt(i))) / k : 1e6;
    }
    let last = 0;
    for (const l of c.legs) {
      const s = l.s0 + 1;
      if (l.turn || s - last < 36 || s > c.finishS - 12) {
        continue;
      }
      this.checks.push({ s, v: this.runUp(s) });
      last = s;
    }
    /* A HILL THAT WINDS HAS NO STRAIGHT for half a kilometre, and a rider who
     * fell at the end of that was put back to the start of it, a minute up the
     * hill. So where the next one is far off there are others on the way to it,
     * each at the easiest metre of the stretch: they are put back at what that
     * can be cornered at. */
    const gaps = c.gaps || [];
    for (let k = 0; k < this.checks.length; k += 1) {
      const from = this.checks[k].s;
      const to = k + 1 < this.checks.length ? this.checks[k + 1].s : c.finishS;
      if (to - from < BACK_MOST) {
        continue;
      }
      let best = -1;
      let least = Infinity;
      for (let s = Math.ceil(from) + 36; s < Math.min(from + BACK_MOST, to - 12); s += 1) {
        if (gaps.some((g) => s > g.s0 - 3 && s < g.s1 + 6)) {
          continue;
        }
        let bend = 0;
        for (let i = s; i < s + 8; i += 1) {
          bend = Math.max(bend, Math.abs(c.bendAt(i)));
        }
        if (bend < least) {
          least = bend;
          best = s;
        }
      }
      if (best > 0) {
        this.checks.splice(k + 1, 0, { s: best, v: this.runUp(best) });
      }
    }
  }

  /* How fast a rider is put back at s: enough for the gap that comes next. */
  runUp(s) {
    const gap = (this.course.gaps || []).find((g) => g.s0 > s && g.s0 - s < 24);
    return gap ? Math.sqrt((G * (gap.s1 - gap.s0 + 2)) / 0.9) : 9;
  }

  /* What the tyres hold at s, d metres off the middle, turned to `side`. */
  gripOn(s, d, side) {
    const c = this.course;
    let bank = side ? c.bankAt(s, d) * side : 0;
    bank = bank > BANK_MOST ? BANK_MOST : (bank < BANK_LEAST ? BANK_LEAST : bank);
    return GRIP * c.holdAt(s) + G * bank;
  }

  halfAt(s, leg) {
    return this.course.open ? this.course.halfAt(s) : leg.half;
  }

  bendAt(s, leg) {
    return this.course.open ? this.course.bendAt(s) : bendOf(leg);
  }

  /* A run from the top, with nothing remembered of the last one. */
  fresh() {
    this.sent = new Set();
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
    this.tipped = 0;
    this.tail = 0;
    this.whip = 0;
    this.whipV = 0;
    /* the turn there is in it, rad/s, and how quick a whip goes out and home */
    this.carve = 0;
    this.flung = 0;
    this.arc = 0;
    this.out = 3;
    this.home = 3;
    this.turnRate = 0;
    this.whipPeak = 0;
    this.wobble = 0;
    this.still = 0;
    this.trust = 0;
    this.wide = 0;
    this.carry = 0;
    this.from = s;
    this.early = false;
    this.pumped = 0;
    this.rise = this.course.open ? this.course.riseAt(s, 0) : 0;
    this.slope = this.slopeAt(s);
    this.pitch = Math.atan(this.slope);
    this.slip = 0;
    this.heft = 1;
    this.counter = 0;
    /* how much of KEY_FULL a key has been held over */
    this.held = 0;
    this.grip = this.gripAt(s);
    this.scrape = 0;
    this.boards = 0;
    this.braking = 0;
    this.pedalling = 0;
    this.load = 0;
    this.drift = 0;
    this.driftMs = 0;
    this.flatMs = 0;
    this.push = 0;
    this.corner = null;
    this.inside = 0;
    this.flip = 0;
    this.flipV = 0;
    this.flipArm = false;
    this.flipAuto = false;
    this.stunt = 0;
    this.stuntKind = 1;
    this.stuntArm = false;
    this.stuntMs = 0;
    this.stuntLeft = 0;
    this.tricks = this.tricks || [];
    this.tricks.length = 0;
    this.down = 0;
    this.why = '';
    this.event = '';
    this.hit = 0;
    this.landed = 0;
    this.settle = 0;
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
    this.past = this.falls >= (this.course.open ? FALLS_OPEN : FALLS_MOST);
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

  /* One more, at this leg. The count begins again only at a leg further on:
   * one that began again at every other leg never got there for a rider who
   * fell at two of them by turns. */
  thrown(leg) {
    if (leg.s0 > this.fell) {
      this.falls = 0;
      this.fell = leg.s0;
      this.fellTo = leg.s1;
    }
    this.falls += 1;
  }

  /* Not down, but not clean either: some speed gone and the bars shaking. */
  shaken(share, why) {
    this.v *= 1 - share;
    this.wobble = WOBBLE_S;
    this.push = 0;
    this.flow = 1;
    this.flowMs = 0;
    this.event = 'wobble';
    this.why = why;
  }

  crash(why) {
    /* ONE FALL, whole, for whoever draws it (../maps/downhill/tumble.js): how
     * the bike stood, and how it was moving */
    this.down = 0;
    const at = { ...this.pose({}) };
    const ms = DOWN_MS + DOWN_MORE * Math.max(0, Math.min(1, (this.v - 4) / 9));
    this.fell1 = {
      why, v: this.v, vy: this.air ? this.vy : this.v * (this.slope || 0), psi: this.psi, ms, least: DOWN_MS, at,
      /* how fast it was coming round and over, rad/s: to the left and nose up */
      turn: this.air ? -this.whipV : -this.turnRate, over: this.air ? this.flipV : 0,
      dug: why === 'Off the line',
    };
    this.up1 = false;
    this.down = ms;
    this.why = why;
    const leg = legAt(this.course, this.s);
    this.thrown(leg);
    this.event = 'crash';
    this.hit = this.v;
    this.air = false;
    this.load = 0;
    this.push = 0;
    this.driftMs = 0;
    this.flatMs = 0;
    this.flow = 1;
    this.flowMs = 0;
    this.corner = null;
    this.tricks.length = 0;
    if (why === 'Hit the lip' || why === 'Into the wall') {
      this.v *= 0.2;
    }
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

  /* Whether it is flat out, asked at every step. */
  flatOut(ms, brake) {
    if (this.v < FLAT_V || brake > 0.05 || this.wobble > 0 || this.down > 0) {
      this.flatMs = 0;
      return;
    }
    this.flatMs += ms;
    if (this.flatMs >= FLAT_MS && !this.air) {
      this.flatMs = 0;
      const push = this.push;
      this.paid('Flat out', FLAT_PTS);
      this.push = push;
      /* it keeps a chain going and is no link of one: a hand held still */
      this.flowMs = this.flow > 1 ? FLOW_MS : 0;
    }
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

  /*
   * LET GO OF IT: hop pressed again in the air, afresh, and the hands come off
   * the bars, or a foot off its pedal if the bike is being whipped by then, for
   * as long as it is held. They have to be back on before the ground is. The
   * assist sees to that, and by hand a landing without is a wobble and nothing
   * paid. Pressed too near the ground it is the next hop being thought of, and
   * nothing comes off.
   */
  letGo(st, h) {
    const asks = Boolean(st.trick);
    if (!asks) {
      this.stuntArm = true;
    }
    let out = asks && this.stuntArm;
    if (out) {
      this.stuntLeft = this.stunt === 0 ? this.airLeft() : this.stuntLeft - h;
      if (this.stunt === 0) {
        out = this.stuntLeft > STUNT_AIR;
        if (out) {
          this.stuntKind = this.whip > 0.12 || this.whip < -0.12 || st.whip > 0.3 || st.whip < -0.3 ? -1 : 1;
        }
      } else if (this.mode === 'assist') {
        out = this.stuntLeft > 1 / STUNT_V + 0.05;
      }
    }
    if (out) {
      this.stunt = Math.min(1, this.stunt + h * STUNT_V);
      this.stuntMs += this.stunt > 0.8 ? h * 1000 : 0;
    } else {
      this.stunt = Math.max(0, this.stunt - h * STUNT_V);
    }
  }

  /* Off the ground by the rider's own legs. */
  hop(k, near) {
    this.air = true;
    this.airMs = 0;
    this.vy = this.v * k + HOP + HOP_FULL * this.load + (near ? 0.5 : 0);
    this.goodPop = near && this.load > 0.6;
    this.load = 0;
    this.flipArm = false;
    this.flipAuto = false;
    this.y = this.ground(this.s) + 0.01;
    this.wound();
    this.from = this.s;
    this.early = !near && this.lips.some((f) => f.s > this.s && f.s - this.s < this.v * 0.7);
    this.flat = !near;
    this.event = 'lip';
  }

  /* Whether the bars let go here push the bike on: in a hollow, or where the
   * ground turns up from falling away. */
  hollow(s) {
    const a = this.slopeAt(s - 0.7);
    const b = this.slopeAt(s + 0.9);
    return (b - a) / 1.6;
  }

  /* Whether the bike is about to leave the ground, within half a second. */
  coming(s) {
    if (!this.course.open) {
      return this.lips.some((f) => f.s >= s && f.s - s < this.v * 0.55);
    }
    for (let u = s + 0.5; u < s + this.v * 0.55; u += 0.5) {
      if (this.leaves(u, this.slopeAt(u - 0.25))) {
        return true;
      }
    }
    return false;
  }

  /* Whether the ground has fallen away from under a bike going this fast. */
  leaves(s, k) {
    if (this.v < LEAVE_V) {
      return false;
    }
    const y = this.ground(s);
    for (const [t, take] of LEAVE) {
      const on = s + this.v * t;
      if (on > this.course.length - 1 || y + this.v * k * t - 0.5 * G * t * t - this.ground(on) < take) {
        return false;
      }
    }
    return true;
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
    if (this.course.open) {
      return this.gripOn(s, this.d, Math.sign(this.course.bendAt(s)));
    }
    const l = legAt(this.course, s);
    return gripOf(l, l.turn ? Math.sign(l.turn) : 0);
  }

  /* The line's bend, taken over w metres either side of s. */
  bendAbout(s, w) {
    if (this.course.open) {
      const c = this.course;
      return (c.bendAt(s - w) + 2 * c.bendAt(s) + c.bendAt(s + w)) / 4;
    }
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
    if (this.course.open) {
      /* a look ahead can be past the end of the hill: rolling on out of the
       * finish it was, and the game stopped (the monkey's find) */
      const end = this.holdV2.length - 1;
      const i0 = Math.max(0, Math.min(end, Math.floor(s)));
      const i1 = Math.min(end, i0 + Math.ceil(reach));
      const h0 = this.course.points[i0].base;
      for (let i = i0; i <= i1; i += 1) {
        /* what the brakes can take off by there, less what the hill gives
         * back: on a steep pitch that is most of it */
        const on = i > s ? i - s : 0;
        const take = 2 * ((decel + 1.2) * on - G * (h0 - this.course.points[i].base));
        const q = share * this.holdV2[i] + (take > 2 * on ? take : 2 * on);
        best = q < best ? q : best;
      }
      return Math.sqrt(best);
    }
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
      this.up1 = this.up1 || st.pedal < 0.2;
      if (this.down <= 0 || (this.up1 && st.pedal > 0.5 && this.fell1.ms - this.down >= DOWN_MS)) {
        this.down = 0;
        this.respawn();
        this.event = 'respawn';
      }
      return;
    }
    const leg = legAt(c, this.s);
    const open = Boolean(c.open);
    const trail = this.halfAt(this.s, leg) - BAR_HALF;
    const half = open ? trail + VERGE : trail;
    const bend = this.bendAt(this.s, leg);
    if (this.wobble > 0) {
      this.wobble -= h;
    }
    this.bend = bend;
    /* A stick is already where the hand put it, and only needs its noise
     * taken off. A key goes over by how long it is held, and short of what
     * breaks the tyres loose unless the brake asks for that. */
    if (st.keys) {
      this.keyed(st, h);
    } else {
      this.held = 0;
      this.bar += (st.steer - this.bar) * Math.min(1, h * STICK);
    }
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
        /* leaned into it, now or for the one that is coming */
        const to0 = Math.sign(this.bendAbout(this.s + this.v * 0.35, 2));
        const sure = (this.bar * to0 - 0.15) / (0.55 - 0.15);
        this.trust += ((sure > 1 ? 1 : (sure > 0 ? sure : 0)) - this.trust) * Math.min(1, h * 5);
        const vc = this.cornerSpeed(this.s, 45, SHARE_PEDAL + (SHARE_LEAN - SHARE_PEDAL) * this.trust, 5);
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
      if (open) {
        a -= this.v > 1 ? c.roughAt(this.s) * ROUGH_DRAG : 0;
        const past = Math.abs(this.d) - trail;
        a -= past > 0 && this.v > 2 ? VERGE_DRAG * Math.min(1, past / VERGE) : 0;
      }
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
        /* ridden out of: one held to a standstill is a skid, and was paid */
        if (this.driftMs > 420 && this.v > DRIFT_V - 0.6) {
          this.paid('Drift', Math.round(Math.min(1600, this.driftMs) * 0.16));
          this.stunts += 1;
          this.link();
        }
        this.driftMs = 0;
      }
      this.flatOut(h * 1000, brake);
      /* THE BARS: the curvature asked for, and what the tyres give of it */
      const v2 = Math.max(4, this.v * this.v);
      const here = open ? this.gripAt(this.s) : gripOf(leg, bend !== 0 ? Math.sign(bend) : 0);
      const next = this.gripAt(this.s + this.v * GRIP_AHEAD);
      this.grip += ((next > here ? next : here) - this.grip) * Math.min(1, h * GRIP_RATE);
      let press = 1 + (HEFT * this.v * this.v * this.hollow(this.s)) / G;
      press = press > HEFT_MOST ? HEFT_MOST : (press < HEFT_LEAST ? HEFT_LEAST : press);
      this.heft += (press - this.heft) * Math.min(1, h * HEFT_RATE);
      const all = this.grip * this.heft * (1 + DRIFT_HOLD * this.drift);
      a -= brake * BRAKE * (1 - 0.5 * this.drift) * (this.v > 0.2 ? 1 : 0);
      const used = (brake * BRAKE) / all;
      const hold = (all * Math.sqrt(Math.max(0.2, 1 - used * used))) / v2;
      let ask;
      if (assist) {
        /* across and settled there, leaned as far as the bars are over and
         * the same at any speed: how fast to be crossing now, and the lean
         * that gets it there */
        const wide = (open ? trail : half) * 0.92;
        const most = hold * LINE_HOLD;
        const crossing = -this.v * sinp;
        const turn = this.bendAbout(this.s, this.v * TURN_IN);
        /* LEFT ALONE IN A BEND IT RUNS WIDE, as a bike does, and not over the
         * edge: the bars say how tight, from the first of them on. With the
         * middle kept for nothing a hairpin was ridden for the rider. */
        const held = this.bar < 0 ? -this.bar : this.bar;
        const load = ((turn < 0 ? -turn : turn) * v2) / G;
        let slack = Math.max(0, 1 - held * 2) * Math.min(1, Math.max(0, (load - 0.25) / 0.35));
        if (slack > 0 && this.lips.some((f) => f.s > this.s && f.s - this.s < this.v)) {
          /* and squared up for a jump that is at the end of one */
          slack = 0;
        }
        this.wide += ((turn < 0 ? -slack : slack) * RUN_WIDE - this.wide) * Math.min(1, h * (3 + 24 * held));
        const aim = this.wide - this.bar;
        const to = aim * wide - this.d;
        const far = to < 0 ? -to : to;
        const asked = aim < 0 ? -aim : aim;
        /* wider of the middle than the bars ask for: on the way back in */
        const past = (this.d < 0 ? -this.d : this.d) / wide - asked;
        let part = Math.max(asked, Math.min(LINE_BACK, past * 2));
        /* and never too little to be straight again before the edge is there */
        const room = Math.max(0.05, wide + 0.1 - (crossing > 0 ? this.d : -this.d));
        part = Math.min(1, Math.max(part, (0.55 * crossing * crossing) / (room * most * v2)));
        const fast = Math.min(LINE_V, far * LINE_K, Math.sqrt(2 * LINE_EASE * part * most * v2 * far));
        let k1 = (((to < 0 ? -fast : fast) - crossing) * -LINE_A) / v2;
        k1 = k1 > most * part ? most * part : (k1 < -most * part ? -most * part : k1);
        ask = turn * along * cosp + k1;
        /* never asked for a slide: the line gives way before the corner */
        ask = ask > hold ? hold : (ask < -hold ? -hold : ask);
      } else {
        const b = this.bar;
        ask = (0.5 * b + 0.5 * b * b * b) * Math.min(BAR_MAX, (1.35 * hold) / this.heft) * (1 + DRIFT_TURN * this.drift);
        if (st.keys) {
          const side = b < 0 ? -1 : 1;
          const bends = bend * side > 0 ? bend * side : 0;
          /* the bend itself comes with the first of the key, or a tap in a
           * corner would let the corner go: the rest is what is built up */
          const w = Math.min(1, b * side * 2);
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
      /* how hard it is being turned, past what the trail turns, remembered for
       * about as long as a lip is ridden up. On Assisted the bars are only
       * ever over because the rider has put them there, so all of a turn that
       * goes their way is meant; by hand they are over for the bend as well. */
      const own = this.mode === 'assist' && give * bend > 0 && give * this.bar > 0;
      const turning = this.v * (own ? give : give - bend * along);
      const less = this.carve * (1 - h * 2.6);
      this.carve = turning * this.bar > 0 && Math.abs(turning) > Math.abs(less) ? turning : less;
      this.v += a * h;
      /* STUCK: pedalling and going nowhere, at the foot of something too
       * steep to start on or against a wall. Put back, as after a fall. */
      this.still = this.v < 0.6 && st.pedal > 0.3 && st.brake < 0.2 ? this.still + h : 0;
      if (this.still > STUCK_S) {
        this.still = 0;
        this.why = '';
        this.thrown(leg);
        this.respawn();
        this.event = 'respawn';
        return;
      }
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
        if (into > WALL_HARD + 1.8) {
          this.crash(open || c.id === 'dhridge' ? 'Off the line' : 'Into the wall');
          return;
        }
        if (into > 1.6 && this.wobble <= 0) {
          this.shaken(BRUSH + into * 0.03, open || c.id === 'dhridge' ? 'Off the line' : 'Into the wall');
          this.psi = 0;
        } else if (into > 0) {
          this.v -= Math.min(this.v, into * 0.35);
          this.psi *= 1 - Math.min(1, h * 30);
        }
        this.v -= Math.min(this.v, 3.5 * h);
        this.scrape = 1;
      }
      /* ALONG THE BOARDS. By hand at a glance; and on Assisted, whose line
       * never quite reaches them, with the bars held over at them where no
       * corner asks for it: they slid by a hand away and nothing was felt. */
      let rub = !open && this.scrape > 0;
      let shoved = false;
      if (assist && !open && c.id !== 'dhridge' && !rub && this.v > 3 && this.d * this.bar < 0 && Math.abs(this.bar) > 0.6 && Math.abs(this.d) > half * 0.84) {
        /* none there, none coming and none just behind */
        shoved = !(bend * this.bar > 0) && !(this.bendAbout(this.s + this.v * 0.1, this.v * 0.9) * this.bar > 0.004);
        rub = shoved;
        this.scrape = rub ? 1 : 0;
      }
      if (rub) {
        if (this.boards <= 0 && this.wobble <= 0 && this.v > 3) {
          this.v *= shoved ? 1 - KNOCK : 1;
          this.event = 'brush';
          this.hit = this.v;
          this.flow = shoved ? 1 : this.flow;
          this.flowMs = shoved ? 0 : this.flowMs;
        }
        this.boards = CLEAR_S;
        this.v -= Math.min(this.v, shoved ? LEANT * h : 0);
      } else if (this.boards > 0) {
        this.boards -= h;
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
      const near = this.v > 1.5 && this.load > 0 && !open && this.lips.some((f) => f.s >= s1 && f.s - s1 < HOP_LIP_M);
      /* let go a little before the lip, the assist keeps it for the lip */
      if (assist && this.load > 0 && !st.hop && !lip && !this.carry && this.coming(s1)) {
        this.carry = this.load;
      }
      if (this.carry) {
        this.load = this.carry;
      }
      const leaving = open && !lip && this.leaves(s1, this.slopeAt(s1 - 0.25));
      if (!lip && this.load > 0 && !st.hop && !this.carry && !leaving) {
        const dip = this.v > 3 ? this.hollow(s1) : 0;
        this.s = s1;
        if (dip > PUMP_BEND) {
          /* THE PUMP */
          const got = PUMP * this.load * Math.min(1, 0.4 + dip * 4);
          this.v += this.v < PEDAL_TOP + PUSH_TOP ? got : 0;
          this.pumped += 1;
          this.y = this.ground(s1);
          this.vy = this.v * k;
          this.load = 0;
          this.event = 'pump';
        } else {
          this.hop(k, near);
          this.goodPop = this.goodPop && !open;
        }
      } else if (leaving) {
        const kl = this.slopeAt(s1 - 0.25);
        this.air = true;
        this.airMs = 0;
        this.vy = this.v * kl + (this.load > 0 ? HOP + HOP_FULL * this.load : (st.pop ? 0.8 : 0));
        this.goodPop = this.load > 0.6;
        this.load = 0;
        this.carry = 0;
        this.flipArm = false;
        this.flipAuto = false;
        this.s = s1;
        this.y = this.ground(s1);
        this.wound();
        this.from = s1;
        this.early = false;
        this.flat = false;
        this.event = 'lip';
      } else if (lip && this.v > 1.5) {
        const kl = (this.ground(lip.s - 0.05) - this.ground(lip.s - 0.65)) / 0.6;
        const gap = this.holes.some((o) => Math.abs(o.a - lip.s) < 0.01);
        this.air = true;
        this.airMs = 0;
        const legs = this.load > 0 ? HOP + HOP_FULL * this.load : 0;
        this.carry = 0;
        this.from = lip.s;
        this.early = false;
        this.flat = false;
        this.vy = this.v * kl + Math.max(legs, st.pop || gap ? POP : 0);
        this.goodPop = this.load > 0.6;
        this.load = 0;
        this.flipArm = false;
        this.flipAuto = false;
        this.s = s1;
        this.y = lip.top;
        this.wound();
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
      /* just down off a jump the legs come first and the lean after them */
      this.settle = this.settle > h ? this.settle - h : 0;
      const leant = this.lean;
      let tip = (lean - this.lean) * Math.min(1, h * 15 * (1 - (0.6 * this.settle) / SETTLE_S));
      const most = TIP_MOST * h;
      tip = tip > most ? most : (tip < -most ? -most : tip);
      this.lean += tip;
      /* a bike is leaned by turning the bars the other way first */
      this.counter += ((this.lean - leant) / h - this.counter) * Math.min(1, h * 30);
      this.whip += (0 - this.whip) * Math.min(1, h * 9);
      this.stuntArm = false;
      this.stuntMs = 0;
      this.stunt = this.stunt > h * STUNT_V ? this.stunt - h * STUNT_V : 0;
      /* and all the way back: a flip begins from nought, and what was left of
       * one that came down short never quite got there, so on Assisted there
       * was not another for the rest of the run */
      this.flip = this.flip > 0.002 || this.flip < -0.002 ? this.flip + (0 - this.flip) * Math.min(1, h * 12) : 0;
    } else {
      this.airMs += h * 1000;
      this.braking = 0;
      this.pedalling = 0;
      this.slip = 0;
      this.vy -= G * h;
      this.v -= DRAG * 0.5 * this.v * this.v * h;
      const ds = this.v * cosp * along * h;
      let s1 = this.s + ds;
      const y1 = this.y + this.vy * h;
      this.d -= this.v * sinp * h;
      /* a rider leans the bike a little in the air, and no more */
      this.psi += ((this.mode === 'assist' ? 0 : this.bar * 0.1) - this.psi) * Math.min(1, h * (this.mode === 'assist' ? 4 : 1.2));
      if (this.d > half) this.d = half;
      if (this.d < -half) this.d = -half;
      this.lean += (0 - this.lean) * Math.min(1, h * 3);
      this.sideways(st, h);
      const wa = this.whip < 0 ? -this.whip : this.whip;
      if (wa > this.whipPeak) {
        this.whipPeak = wa;
      }
      this.letGo(st, h);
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
      let g1 = this.ground(s1);
      const under = (surf > g1 ? surf : g1);
      this.s = s1;
      if (y1 <= under) {
        /* the face of a landing met this step, and how far below its edge */
        const edge = this.holes.find((q) => s1 >= q.b && s1 < q.b + 0.5);
        /* a hand short: the back wheel catches the landing's edge. By how far
         * under it they are, and not only by how far off: that was asked on the
         * floor of the gap, and lifted a rider the whole height of the far wall */
        if (under - y1 > 0.6) {
          if (!edge || this.early || under - y1 > SHORT_M) {
            /* through a face in one step: hit it */
            this.y = y1;
            this.crash(!edge ? 'Hit the lip' : this.early ? 'Too early' : 'Cased it');
            return;
          }
          this.shaken(0.38, 'Cased it');
        }
        for (const hole of this.holes) {
          if (s1 > hole.a && s1 < hole.b) {
            if (hole.b - s1 < SHORT_M && !this.early && c.surf(hole.b + 0.05) - under < SHORT_M) {
              this.s = hole.b + 0.05;
              this.shaken(0.38, 'Cased it');
              break;
            }
            this.y = under;
            this.crash(this.early ? 'Too early' : 'Cased it');
            return;
          }
        }
        s1 = this.s;
        g1 = this.ground(s1);
        const k = this.slopeAt(s1);
        const vn = (this.vy - this.v * k) / Math.sqrt(1 + k * k);
        if (vn < -LAND_HARD) {
          this.y = under;
          this.crash('Too deep');
          return;
        }
        if (wa > CROOKED) {
          this.y = under;
          this.crash('Landed sideways');
          return;
        }
        if (wa > LAND_LEAN) {
          this.shaken(0.22, 'Landed sideways');
        }
        if (this.stunt > STUNT_OFF) {
          this.shaken(0.26, 'Not back on yet');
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
        this.settle = this.airMs > 280 ? SETTLE_S : 0;
        this.carve = this.airMs > 280 ? 0 : this.carve;
        this.event = this.wobble === WOBBLE_S ? 'wobble' : (this.airMs > 280 ? 'land' : 'touch');
        /* each jump of the track pays once a run, by the speed it was hit at,
         * and a hop off flat ground pays nothing */
        const place = Math.floor(this.from / 7);
        const fresh = !this.flat && !this.sent.has(place) && !this.sent.has(place - 1);
        if (this.airMs > 280 && fresh && this.event !== 'wobble') {
          this.sent.add(place);
          const pts = Math.round((this.airMs / 10) * Math.min(1.3, this.v / 11));
          if (turns > 0) {
            this.paid(turns > 1 ? `${turns} flips` : 'Backflip', turns * 500 + pts);
          }
          if (this.whipPeak > 0.35) {
            this.paid('Whip', Math.round(this.whipPeak * 250) + (turns > 0 ? 0 : pts));
          }
          const trick = this.stuntMs > STUNT_MS;
          if (trick) {
            this.paid(this.stuntKind > 0 ? 'No hander' : 'One footer', Math.round(90 + Math.min(260, this.stuntMs * 0.45)) + (turns > 0 || this.whipPeak > 0.35 ? 0 : pts));
          }
          if (!turns && this.whipPeak <= 0.35 && !trick) {
            this.paid(this.landed > 900 ? 'Sent it' : 'Air', pts);
          }
          if (this.goodPop) {
            this.paid('Good pop', 60);
          }
          if (turns > 0 || trick || this.whipPeak > 0.35 || this.goodPop) {
            this.stunts += 1;
            this.link();
          }
        }
        this.goodPop = false;
      } else {
        this.y = y1;
      }
    }
    this.tipped += ((this.air ? 0 : this.bar * TIPPED * Math.min(1, this.v / 6)) - this.tipped) * Math.min(1, h * 14);
    /* how far the tail is out in a slide, which swings over and does not jump:
     * from one corner into the next it was on the other side in one step */
    const out = this.air ? 0 : (this.slip * 0.35 + this.drift * 0.5) * Math.sign(this.drift > 0.1 ? this.bar : (this.lean || 1));
    this.tail += (out - this.tail) * Math.min(1, h * 13);
    /* The frame's own angle, up and down. The wheels meet a landing at once
     * and the bike takes it over the length of its forks. */
    const tilt = this.air ? Math.atan2(this.vy, Math.max(1, this.v)) * 0.6 : Math.atan(this.slope);
    this.pitch += (tilt - this.pitch) * Math.min(1, h * (this.air ? 9 : 11));
    if (c.open) {
      /* up a bank with the wheels on it, and across to one in the air */
      this.rise += (c.riseAt(this.s, this.d) - this.rise) * Math.min(1, h * (this.air ? 3 : 16));
    }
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
    out.y = y + this.rise;
    /* what ../maps/downhill/shocks.js moves the springs and the body by */
    out.s = s;
    out.d = d;
    out.v = this.v;
    out.down = this.down > 0 ? Math.max(0.01, this.down - lead * 1000) : 0;
    out.fell = this.down > 0 ? this.fell1 : null;
    out.load = this.load;
    out.brake = this.braking || 0;
    out.pedal = this.pedalling > 0;
    out.stunt = this.stunt * this.stuntKind;
    out.flip = this.flip + (this.air ? this.flipV * lead * (this.flip > 0 && this.flip < TAU ? 1 : 0) : 0);
    out.tuck = this.air ? 0 : Math.max(this.load, this.push > 0 ? 0.45 : 0);
    out.steer = -this.bar * 0.32 * (this.v < 4 ? 1.4 : 1) + (this.air ? this.whip * 0.5 : 0) - (this.air ? 0 : Math.min(0.2, Math.max(-0.2, (this.bend || 0) * 0.9)) - Math.min(0.2, Math.max(-0.2, this.counter * 0.05)));
    if (this.down > 0) {
      /* where on the trail the run is: what is drawn is the fall's own */
      out.tuck = 0;
      out.stunt = 0;
      out.flip = 0;
      out.pitch = 0;
      out.roll = 0;
      out.yaw = -this.psi;
      out.air = 0;
      return out;
    }
    out.pitch = this.pitch;
    /* the bike tipped under its rider toward where the bars are, on top of
     * what the corner leans it: it goes with the hand and stays as long */
    const upright = this.lean < 0 ? 1 + this.lean : 1 - this.lean;
    out.roll = -this.lean - this.whip * 0.72 - this.tipped * Math.max(0, upright);
    /* that much of it is the bike under a rider who goes straight on */
    out.lay = this.air ? -this.whip * 0.72 : 0;
    out.whip = this.whip;
    out.yaw = -this.whip - this.psi - this.tail;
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
  if (m.air) {
    /* the bars the other way, and it is straight for the ground */
    const back = -m.whip * 2 - m.whipV * 0.4;
    out.steer = back > 1 ? 1 : (back < -1 ? -1 : back);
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
    turned += m.bendAt(m.s + ahead, l) * ds;
    x += Math.sin(turned) * ds;
    ahead += ds;
  }
  const right = x + m.d;
  const k = (2 * (right * Math.cos(m.psi) - look * Math.sin(m.psi))) / (look * look);
  const l = legAt(c, m.s);
  const v2 = Math.max(4, m.v * m.v);
  const top = Math.min(BAR_MAX, 1.35 * ((c.open ? m.gripAt(m.s) : gripOf(l, l.turn ? Math.sign(l.turn) : 0)) / v2));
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
