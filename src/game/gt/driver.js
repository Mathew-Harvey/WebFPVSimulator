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
 * WHO IT IS. A driver is eight numbers: PACE, how much of the grip they use;
 * CRAFT, how tidily; NERVE, how small a gap they will go for and how late
 * they will brake into it; HEAD, how seldom they get it wrong with somebody
 * behind them; START, how fast their hands are at the lights; HOLD, how often
 * they shut the door; LATE, whether their foot goes to the brake after
 * everybody's or before; and CUT, whether a shut door sends them round the
 * outside. Over a race a driver has better minutes and worse ones, a slow
 * swing either side of their pace, because twelve cars that never vary never
 * pass each other. WITS are the level's and not the driver's: how much of a
 * chance is seen and taken, and how close they dare sit. The car is the same
 * car at every level, and so is what the road will take.
 *
 * WHAT IT DOES ABOUT OTHER CARS. It wants to be a place across the road, and
 * that is the racing line until somebody is in the way. Behind a slower car
 * it takes the tow, then picks the side the next corner is on if there is
 * room there and enough of a run, and holds that side until it is by or has
 * plainly not made it, and then leaves it for a while. With somebody coming
 * up on it, it may move across once for a bend, before the braking and never
 * after, and never on somebody who is there already.
 *   a crowd  into a slow bend with others in front it takes one half of the
 *           road or the other, the emptier, and the line drawn in that half:
 *           two go round abreast, and nobody stands in a queue
 *   beside  each car alongside has a lane of the road kept for it, from the
 *           braking to the exit, and the line is driven in what is left: the
 *           bend is measured again in that, and slowed for
 *   behind  into a bend it is the one behind that gives it up
 *   in front  it watches the other's brake lights and not only the gap, and
 *           brakes no harder than the bend it is in leaves the tyres
 *   later   one that is not in the way now may be where the two of them meet
 * A car that is off comes back slowly, and lets the others through first.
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
import {
  circuit, leanAt, nearest, perRing, pressed, ring,
} from '../../maps/gtring/course.js';
import { tyreGround } from '../../maps/gtring/ground.js';
import { GT3_CARS, GT3_ORDER } from '../../car/specs-gt3.js';
import { racePath, speedsFor } from './line.js';

/* THE HANDS: how far ahead of the car it aims, metres and seconds; how much of
 * its own swing it takes back out; and how many tenths early the feet are. The
 * hands' numbers were found together, by the lap, over every circuit. */
const AIM = 5.23;
const AIM_T = 0.437;
const CALM = 0.051;

/*
 * The part of the wheel that settles a car, held to what a car on its own can
 * ask for, radians. It reads how far the way the tyres are pushing is from
 * the way the car is turning, and another car leaning on a back corner in a
 * bend turns that round: the hands answered with half the lock they had on,
 * the wheel came straight, and the car went off with whoever leaned on it. A
 * slide is worth more of it.
 */
export function settle(x, slip) {
  const most = 0.03 + Math.max(0, Math.abs(slip) - 0.06) * 1.5;
  return Math.max(-most, Math.min(most, x));
}
const EARLY = 0.16;
/* And how much later than that the latest of them are, seconds. */
const LATE = 0.09;
/* Of the grip there is, the most a bend is steered for before it is slowed
 * for, and the most the brakes reckon a bend is using. */
const MUST = 0.983;
const HOLD = 0.972;
/* m/s over what it should be doing that a lifted foot is enough for. */
const LIFTED = 0.47;
/* A foot is not a switch. Told thirty times a second how fast it may go behind
 * somebody, it was on the brake and off it and on it again up to forty eight
 * times a minute, and a whole pack's lamps with it. So it stays down for DOWN
 * seconds, with LIGHT of the pedal if there is no need of more, and once up
 * for UP seconds it waits for DABBED m/s behind somebody, and for less than
 * that where it is the road that asks. */
const DOWN = 0.5;
const UP = 0.4;
const LIGHT = 0.04;
const DABBED = 1.5;
/* The slip angle the throttle starts to come up at, radians, and how far past
 * its peak the back axle may go under brakes. */
const SLIDE = 0.055;
const TAIL = 1.1;
/* What can be shed off the line, where there is a bend to be held too, m/s2. */
const SHED = 9.6;
/* The gap kept to the car in front, metres a metre a second: more of it on the
 * first lap, when there are ten of them in one corner. */
const GAP = 0.025;
const GAP_FIRST = 0.12;
/* And what somebody new to it leaves over that. */
const WARY = 0.03;
/* How far into a race, metres, before they get on with it. */
const SETTLED = 3000;
/* Of what somebody comes up on it by, on the brakes and too late, how much a
 * driver lets off for them. */
const GIVEN = 0.5;
/* and how much more of the tyres it goes round a bend on than it was going to */
const EASED = 1.25;
/* How far behind a car beside it, metres, is far enough to be the one that
 * gives the bend up: going round the outside of it, and on the inside, where
 * it takes most of two car lengths because the other one can see it there. */
const BEHIND_OUT = 3;
const BEHIND_IN = 9;
/* The middle of the road to the furthest across it a car can be, metres, where
 * two abreast have no bend left between them. */
const NARROW = 3.4;
/* Behind one that has stopped: how far back it goes to have the room to turn
 * out, from its middle to the other's, metres. */
const ROOM = 11;
/* How tight, metres, a bend is that two do not go round nose to tail. */
const TIGHT = 14.5;
/* And the gap they go round it at, middle to middle, metres. */
const TAILED = 6.8;
/* Of the bends taken with somebody right behind, how many go wrong for the
 * driver with no head at all. */
const SLIPS = 0.6;
/* And with nobody there at all. */
const ALONE = 0.03;
/* And of those, how many stand on it: the front wheels stop, there is smoke off
 * them, and it goes on the way it was going till the foot comes up. Of the
 * others, how many are too soon on the gas and use the kerb on the way out and
 * the road past it; the rest have the back of the car step out, and catch it. */
const LOCKS = 0.5;
const WIDES = 0.6;
/* m past the edge of the road that is */
const SPILL = 1.5;
/* TWICE BITTEN. The field watches the one person in it. A bend where they have
 * gone by two of them is known for it, and this is how often whoever they come
 * to there next shuts that door, from who has no wits to who has all of them;
 * and into a bend somebody was held up at behind them, how much further back
 * the next goes for the inside from, metres: it was seen where they brake. */
const TWICE = 2;
const KNOWS = [0.2, 0.75];
const SEEN = 3.5;
/* How many were passed at each bend, by where it begins; and the bends braked
 * early for, with the lap that was seen on. */
export const nothingKnown = () => ({ stung: new Map(), seen: new Map() });
const NOTHING = nothingKnown();
/* What more of the car the one with no fear at all uses to get by. */
const DARE = 0.07;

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
  {
    name: 'Aoki', craft: 0.96, nerve: 0.55, head: 0.95, start: 0.8, hold: 0.5, late: 0, cut: 0.5,
  },
  {
    name: 'Marlow', craft: 0.9, nerve: 0.9, head: 0.7, start: 0.9, hold: 0.35, late: 0.7, cut: 0.2,
  },
  {
    name: 'Sable', craft: 0.93, nerve: 0.75, head: 0.85, start: 0.6, hold: 0.95, late: 0.2, cut: 0.4,
  },
  {
    name: 'Kestrel', craft: 0.88, nerve: 0.95, head: 0.6, start: 0.95, hold: 0.6, late: 1, cut: 0.1,
  },
  {
    name: 'Hinode', craft: 0.94, nerve: 0.4, head: 0.92, start: 0.7, hold: 0.1, late: -0.8, cut: 0.7,
  },
  {
    name: 'Corvo', craft: 0.86, nerve: 0.8, head: 0.65, start: 0.75, hold: 0.9, late: 0.4, cut: 0.2,
  },
  {
    name: 'Yuzu', craft: 0.92, nerve: 0.6, head: 0.8, start: 0.85, hold: 0.4, late: -0.3, cut: 1,
  },
  {
    name: 'Brandt', craft: 0.9, nerve: 0.5, head: 0.9, start: 0.55, hold: 0.7, late: -0.5, cut: 0.6,
  },
  {
    name: 'Sora', craft: 0.87, nerve: 0.7, head: 0.72, start: 0.65, hold: 0.3, late: 0.3, cut: 0.8,
  },
  {
    name: 'Finch', craft: 0.84, nerve: 0.65, head: 0.7, start: 0.5, hold: 0.15, late: -1, cut: 0.3,
  },
  {
    name: 'Tombo', craft: 0.82, nerve: 0.85, head: 0.55, start: 0.7, hold: 0.75, late: 0.8, cut: 0.3,
  },
];

/* What there is to know about a rival, off the same numbers they are driven by
 * (DRIVERS, above): what to do about one who is in front, or about one
 * who is behind. '' where there is nothing much to say. */
export function habitOf(who, ahead) {
  const n = who.name;
  if (ahead) {
    if (who.hold >= 0.9) {
      return `${n} shuts the inside: go round, or cut back under`;
    }
    if (who.hold <= 0.15) {
      return `${n} leaves the inside open: go for it`;
    }
    return who.head <= 0.72 ? `${n} slips up when hurried: stay close` : '';
  }
  if (who.late >= 0.7) {
    return `${n} brakes late: cover the inside`;
  }
  if (who.cut >= 0.7) {
    return `${n} cuts back under out of slow bends: early on the power`;
  }
  return who.nerve >= 0.75 ? `${n} is bold: leave them room beside you` : '';
}

/* How quickly a rival comes round to being quicker or slower, in pace a second:
 * race.js, settle. */
const SETTLES = 0.01;

/* And of one the player has driven into. */
export const soreOf = (q) => (q.bot.bold ? `${q.name} has not forgotten that: no door will be open` : `${q.name} wants none of that: go by on the inside`);

/* And of one in front that has shut the door where the player went by the others. */
const REMEMBERS = 1.2;
export function rememberedBy(q) {
  return q.bot && q.bot.clock - q.bot.knew < REMEMBERS ? `${q.name} knows your move here: go round, or cut back under` : '';
}

/* How far behind a car the hole it leaves in the air can be felt, metres. */
export const TOW = 55;
const SOFT = 1.6;
/* A place across the road kept between two others, coming up to either of
 * them along a curve: a car that ran along the edge and then turned off it at
 * once would want a corner there that nobody could drive. */
function within(x, a, b) {
  const w = Math.min(SOFT, (b - a) / 4);
  if (x < a + w) {
    return x <= a - w ? a : a + ((x - a + w) * (x - a + w)) / (4 * w);
  }
  if (x > b - w) {
    return x >= b + w ? b : b - ((b - x + w) * (b - x + w)) / (4 * w);
  }
  return x;
}

/* From the middle of one car to the middle of the next beside it, metres:
 * two halves and a hand between the mirrors. */
const WIDE = 2.45;

/* WHERE THERE IS A CROWD. The bends that are slow enough for everybody to
 * arrive at together, as { s0, s1, dir, wide }: linked ones, where the way out
 * of one is the way into the next, are one place with one way round it. `wide`
 * is the lane a car wants there, standing across it as it does. And `all`: every
 * bend two can be beside each other in. */
const SLOW = 34;
const LINKED = 55;
export const laned = perRing((R) => {
  const V = speedsFor(GT3_CARS[GT3_ORDER[0]], 1).v;
  const slow = [];
  const all = [];
  for (const c of R.corners) {
    let low = 99;
    let room = 99;
    for (let s = c.s0; s < c.s1; s += R.step) {
      const i = Math.floor(s / R.step) % R.n;
      low = Math.min(low, V[i]);
      room = Math.min(room, R.half[i] - 1.05);
    }
    const wide = WIDE + Math.min(1.2, 16 / c.radius);
    if (room * 2 < wide + 1.4) {
      continue;
    }
    all.push({
      s0: c.s0, s1: c.s1, dir: c.dir, wide,
    });
    if (low < SLOW) {
      const last = slow[slow.length - 1];
      if (last && c.s0 - last.s1 < LINKED) {
        last.s1 = c.s1;
        last.wide = Math.max(last.wide, wide);
      } else {
        slow.push({
          s0: c.s0, s1: c.s1, dir: c.dir, wide,
        });
      }
    }
  }
  return { slow, all };
});

/* The slow bend that a pass made at `s` was made for: in it, or on the way
 * down to it; or null, for one in a tow. */
export function bendOf(s) {
  const L = ring().length;
  return laned().slow.find((c) => ((s - c.s0 + 140 + L) % L) < c.s1 - c.s0 + 180) || null;
}

/* The gas that keeps an engine out of gear at what it is let go from the grid
 * at, `much` of it 0 to 1, whatever the engine. */
export function revsFor(car, much) {
  const s = car.spec;
  return clamp((s.idle + (s.launch * 0.98 - s.idle) * Math.min(1, much) - car.rpm) / 900 + 0.06, 0, 0.7) * (much > 0 ? 1 : 0);
}

/* Standing on the road, and not only slow to get off the grid. */
const stopped = (c) => !(c.bot && c.bot.queue) && ((c.speed < 1.2 && (c.still || 0) > 1.5) || (c.speed < 2.5 && (c.still || 0) > 4));

/* How much more of the road one that is standing takes for the way it lies:
 * across it, a car is its length wide and not its width. The rivals left it
 * the width of one that points down the road, so whoever's line went by half
 * a metre clear of that was into the end of it at full speed. */
const LIES = 1.35;
const lying = (c) => {
  if (c.speed > 8) {
    return 0;
  }
  const R = ring();
  const j = c.at.i;
  const more = 2.45 * Math.abs(c.hz * R.hx[j] - c.hx * R.hz[j]) + Math.abs(c.hx * R.hx[j] + c.hz * R.hz[j]) - 1;
  /* (and a corner of a car is worse to find than a side of one) */
  return more * LIES;
};

export class Driver {
  constructor(spec, who, pace, seed, wits = 0.6) {
    this.spec = spec;
    this.who = who;
    this.wits = wits;
    /* what it has done of each, for whoever is counting */
    this.tally = {
      runs: 0, dives: 0, covers: 0, cuts: 0, slips: 0,
    };
    this.foe = null;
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
    this.shy = null;
    this.shySide = 0;
    this.shyD = 0;
    this.shyWas = null;
    this.jam = 0;
    this.queue = false;
    /* for how long yet it minds being driven into, seconds: race.js, cross */
    this.sore = 0;
    this.bold = who.nerve >= 0.7;
    this.phase = this.rand() * 6.28;
    this.clock = 0;
    /* a good few corners and a bad few: where its form is, where it is going,
     * how long till it goes somewhere else, and what of its pace the best of
     * it is worth, which the race says for the circuit (./race.js) */
    this.form = this.rand() * 2 - 1;
    this.formTo = this.rand() * 2 - 1;
    this.formT = 12 + this.rand() * 24;
    this.swing = 0.01;
    this.keep = 0;
    /* and what it is coming round to be worth, or nothing: race.js, settle */
    this.paceTo = 0;
    this.turn = -1;
    this.dived = -1;
    /* what is known of the player on this road, which the race has for all of
     * them (./race.js); and when this one last shut a door because of it */
    this.known = NOTHING;
    this.knew = -99;
    this.pass = 0;
    this.passSide = 0;
    this.rest = 0;
    this.spare = 0;
    this.near = 0;
    this.downT = 0;
    this.upT = 0;
    /* the bend it has made its one move for, and the one it is letting the one
     * in front get wrong */
    this.held = -1;
    this.cut = -1;
    this.cutT = 0;
    this.last = false;
    this.toLock = false;
    this.lock = 0;
    this.wide = 0;
    this.wideT = 0;
    this.snap = 0;
    this.snapping = false;
    this.slip = 0;
    this.lost = 0;
    this.lostTo = 0;
    this.target = null;
    this.boxed = false;
    this.shut = false;
    this.round = false;
    this.rescue = false;
    this.tries = 0;
    this.back = 0;
    this.stuck = 0;
    this.edge = 1;
    this.used = 0;
    this.keepL = 0;
    this.keepR = 0;
    this.limit = 999;
    /* which half of the road it takes a slow bend in, -1 left and 1 right, 0
     * for all of it, and the bend that is for */
    this.lane = 0;
    this.laneAt = null;
    /* and how much of the road that leaves the other one, metres */
    this.laneW = 0;
    /* metres to run straight from the grid, and the row it stands in */
    this.away = 0;
    this.row = 0;
  }

  put(s, d, speed = 0) {
    const R = ring();
    const P = racePath();
    const i = Math.floor((((s % R.length) + R.length) % R.length) / R.step) % R.n;
    const x = R.x[i] - R.hz[i] * d;
    const z = R.z[i] + R.hx[i] * d;
    void P;
    this.ground.forget(R.y[i]);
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
    this.boxed = false;
    this.lane = 0;
    this.laneAt = null;
    this.laneW = 0;
  }

  /*
   * THE LINE IT HAS at the ring's point `j`: all of it, or its half of the
   * road's. Two cars round a bend beside each other are on the one line, drawn
   * twice as close across the road and one of them a lane over from the other:
   * so they are as far apart in the middle of the bend as they were into it,
   * and neither has a corner in its way that is not in the road.
   */
  line(j) {
    const R = ring();
    const d = R.lineD[j];
    if (this.laneW <= 0) {
      return d;
    }
    const m = R.half[j] - 1.05;
    const less = Math.max(0, 1 - this.laneW / (2 * m));
    return this.lane >= 0 ? m - (m - d) * less : (d + m) * less - m;
  }

  /* Where across the road it will be at the ring's point `j`, going on as it
   * is: its line, in what of the road it has. */
  pathAt(j) {
    const R = ring();
    const most = R.half[j] - 1.05;
    return this.keepL + this.keepR === 0 ? clamp(this.line(j) + this.off, -most, most) : within(this.line(j) + this.off, this.keepL - most, most - this.keepR);
  }

  /*
   * WHICH WAY ROUND. A dozen cars that all want the one line go round a slow
   * bend one after another, and the last of them stands there: so with cars
   * in front of it a driver takes the half of the road with fewer of them in
   * it, early, and keeps to it till they are all out the other side. The two
   * halves are the line itself with a lane kept free on one hand, so both are
   * as good a way round as there is with somebody beside.
   */
  halves(me, cars, v, crowd) {
    const R = ring();
    const L = R.length;
    /* who is there already, on each hand */
    let l = 0;
    let r = 0;
    for (const o of cars) {
      if (o !== me && o.on) {
        const gap = wrap(o.s - me.s, L);
        const across = o.d - me.d;
        const reach = 5.4 + Math.min(4, Math.max(0, gap > 0 ? v - o.speed : o.speed - v) * 0.5);
        if (gap < reach && gap > -reach && Math.abs(across) < 7) {
          if (across > 0.8) {
            r += 1;
          } else if (across < -0.8) {
            l += 1;
          }
        }
      }
    }
    if (this.laneAt) {
      const c = this.laneAt;
      const into = wrap(me.s - c.s0, L);
      if (into > c.s1 - c.s0 + 12 || into < -400) {
        /* out of it, and nobody is come across at */
        if ((this.lane > 0 ? l : r) > 0) {
          return;
        }
        this.side(0, null);
      } else if (into > -(6 + v * 0.7)) {
        return;
      }
    }
    let at = null;
    let g = 40 + v * 3.4;
    const B = laned();
    for (const c of B.slow) {
      const to = ((c.s0 - me.s + L) % L);
      if (to < g) {
        g = to;
        at = c;
      }
    }
    if (!at || g < 6 + v * 0.35) {
      /* any bend at all, with somebody there: a lane each */
      if (!this.laneAt && (l > 0) !== (r > 0)) {
        for (const c of B.all) {
          const to = wrap(c.s0 - me.s, L);
          if (to < 20 + v * 1.4 && to > c.s0 - c.s1) {
            this.side(l > 0 ? 1 : -1, c);
            break;
          }
        }
      }
      return;
    }
    let left = 0;
    let right = 0;
    let ahead = 0;
    for (const o of cars) {
      if (o === me || !o.on) {
        continue;
      }
      const gap = wrap(o.s - me.s, L);
      if (gap < -5.5 || gap > 55) {
        continue;
      }
      ahead += 1;
      const near = 1.2 - gap / 110;
      const his = o.bot ? o.bot.lane : 0;
      if (his > 0) {
        right += near;
      } else if (his < 0) {
        left += near;
      } else {
        right += near * (at.dir > 0 ? 0.7 : 0.5);
        left += near * (at.dir > 0 ? 0.5 : 0.7);
      }
    }
    if (ahead < crowd) {
      if (this.laneAt) {
        this.side(0, null);
      }
      return;
    }
    const { who } = this;
    const inside = 0.3 * (0.5 - who.nerve);
    const outside = 0.3 * (0.88 - who.craft);
    right += r * 3;
    left += l * 3;
    right += (at.dir > 0 ? inside : outside) - me.d * 0.05 - (this.lane > 0 ? 0.5 : 0);
    left += (at.dir > 0 ? outside : inside) + me.d * 0.05 - (this.lane < 0 ? 0.5 : 0);
    const lane = right < left ? 1 : -1;
    if (lane !== this.lane || at !== this.laneAt) {
      this.side(lane, at);
    }
  }

  /* The slow bend it is coming to, if it is near enough to think about. */
  slowAhead(me, v) {
    const { length } = ring();
    for (const c of laned().slow) {
      const to = ((c.s0 - me.s + length) % length);
      if (to < 60 + v * 3) {
        return c;
      }
    }
    return null;
  }

  /* That half of the road, for the bend `at`. */
  side(lane, at) {
    /* where it is is where it starts from: the way across is `off`, and that
     * is let go of a little at a time */
    const { i } = this.at;
    const was = this.line(i) + this.off;
    this.lane = lane;
    this.laneAt = at;
    this.laneW = at ? at.wide : 0;
    this.off = was - this.line(i);
  }

  /*
   * Thirty times a second: what to do about everybody. `cars` is every car
   * on the road, this one too, as { s, d, speed, on, pace }.
   *
   * It comes down to two numbers for drive(): `want`, how far off the racing
   * line to be, and `limit`, how fast it may go for the sake of whoever is
   * in front and of the bend it has left itself.
   */
  think(dt, me, cars) {
    const R = ring();
    const L = R.length;
    const { n } = R;
    const { who } = this;
    this.clock += dt;
    this.sore = Math.max(0, this.sore - dt);
    this.rest = Math.max(0, this.rest - dt);
    this.cutT = Math.max(0, this.cutT - dt);
    const i = this.at.i;
    const v = this.car.speed;
    const room = R.half[i] - 1.05;
    /* round a tight bend a car stands across its lane */
    const wide = WIDE + Math.min(1.2, 16 * Math.max(Math.abs(R.k[i]), Math.abs(R.k[(i + 6) % n])));

    /* at first there are ten others on cold tyres, and they know it. Not for
     * all of a first lap: where a race is one lap that was all of the race */
    const calm = me.lap !== undefined && me.lap <= 1 && me.dist < SETTLED && cars.length > 3;

    /* how far it is to the next real corner, and which way it goes */
    let toCorner = 400;
    let dir = 0;
    let turn = -1;
    let tight = 0;
    for (let q = 0; q < R.corners.length; q += 1) {
      const c = R.corners[q];
      const g = ((c.s0 - me.s + L) % L);
      if (c.radius < TIGHT && (g < 12 || g > L - (c.s1 - c.s0) - 6)) {
        tight = TIGHT - c.radius;
      }
      if (g < toCorner && c.radius < 100) {
        toCorner = g;
        dir = c.dir;
        turn = q;
      }
    }

    this.halves(me, cars, v, calm ? 1 : 3);
    const lineD = this.line(i);

    /* WHO IS WHERE. In front, on the piece of road this car is going to be
     * on; behind, near enough to matter; and beside, on each hand. */
    const path = this.pathAt(i);
    let front = null;
    let gapF = 70;
    /* one that has stopped is seen from further off: it takes the braking */
    let gapS = 230;
    let behind = null;
    let gapB = 26;
    let lo = -room;
    let hi = room;
    let beside = false;
    let limit = 999;
    let onL = 0;
    let onR = 0;
    /* and whoever is coming the other way, round after a spin or for the fun
     * of it. All that was read of them was how fast, and at eighteen metres a
     * second towards this one that was somebody driving off */
    let coming = null;
    let gapC = 190;
    for (const c of cars) {
      if (c === me || !c.on) {
        continue;
      }
      let g = wrap(c.s - me.s, L);
      if (g > 4 && g < gapC && c.speed > 3 && c.vx * R.hx[c.at.i] + c.vz * R.hz[c.at.i] < -3) {
        coming = c;
        gapC = g;
        continue;
      }
      if (g < 40 && g > -26) {
        /* metres round the lap are shorter than metres on the inside of a
         * bend, and a car is as long there as anywhere: inside a hairpin of
         * twelve metres on a road of twenty, a quarter */
        const j = (i + n + Math.round((g * 0.5) / R.step)) % n;
        g *= clamp(1 - R.k[j] * (c.d + me.d) * 0.5, 0.2, 1.5);
      }
      if ((g > 75 && !(g < 230 && c.speed < 12 && v > 30)) || g < -26) {
        continue;
      }
      const dv = v - c.speed;
      /* one that has all but stopped is met where the line goes by it, and
       * not where this car is across the road now */
      const slow = c.speed < 12 && g > 12;
      const across = c.d - (slow ? clamp(this.line((i + Math.round(g / R.step)) % R.n) + this.off, -room, room) : me.d);
      /* (off the lights everybody is slow and a little crooked, and gone by
       * the time this one is there) */
      const lies = calm && !stopped(c) ? 0 : lying(c);
      const his = c.bot ? c.bot.lane : 0;
      const apart = this.lane !== 0 && his === -this.lane && this.laneAt !== null && c.bot.laneAt !== null && across * his > 1.9;
      /* beside, and for a moment before and after: longer when the two are
       * at different speeds */
      const reach = 6.4 + Math.min(5, Math.abs(dv) * 0.35);
      if (g < reach && g > -reach && Math.abs(across) < 6.5 && !(g > 4.7 && Math.abs(across) < 1.7) && !(g < -4.7 && Math.abs(across) < 1.7)) {
        beside = beside || Math.abs(g) < 6;
        if (apart) {
          /* each in its own half already */
        } else if (across > 0) {
          hi = Math.min(hi, c.d - wide);
          onR += 1;
        } else {
          lo = Math.max(lo, c.d + wide);
          onL += 1;
        }
        /* and into a bend it is the one behind that gives the road up, and
         * who is behind is who has less to show for it: on the inside a nose
         * by the other's back wheel is enough, round the outside it is not.
         * Where the road is two cars wide and no more, nobody goes round a
         * bend with anybody */
        if (!apart && g > (room < NARROW ? 0 : ((me.d - c.d) * dir > 0 ? BEHIND_IN : BEHIND_OUT)) && toCorner < 30 + v * 1.2 && Math.abs(across) < 3.2) {
          limit = Math.min(limit, c.speed + (room < NARROW ? -2 : (g > 3.4 ? -1 : 0.2)));
        }
      }
      if (!apart && g > 1.8 && g < 6 && v > 6 && Math.abs(across) < 2.6) {
        /* a nose by its back wheel and it is coming across, a player as
         * likely as not, who has been given no half of the road and has the
         * right to the corner: leant on there it is turned round */
        const j = c.at.i;
        const come = ((me.vz * R.hx[i] - me.vx * R.hz[i]) - (c.vz * R.hx[j] - c.vx * R.hz[j])) * Math.sign(across);
        if (come > 0.6) {
          limit = Math.min(limit, c.speed - 2.5);
        }
      }
      if (tight > 0 && !apart && g > 1.5 && g < 12 && Math.abs(across) < 4 && c.speed > 5) {
        /* round a hairpin a car is as good as sideways on the road, and the
         * tail of the one in front swings over where this one's nose is: who
         * is behind stays behind till it is out of it, and the more the
         * tighter it is */
        limit = Math.min(limit, c.speed + (g - TAILED - tight * 0.1) * 0.9);
      }
      if (g > 0.5 && g < 24 && dv > 1 && !(this.away > 0) && !stopped(c)) {
        limit = Math.min(limit, this.clear(me, c, v));
      }
      if (g > 0) {
        /* (coming up on one fast, half beside it is behind it, unless this one
         * is on its way by) */
        let mine = Math.abs(across) < (dv > 4 && g > 6 && c.speed > 12 && !(this.pass > 0 && c === this.target) ? 3.1 : 2.15 + lies) || (!slow && Math.abs(c.d - path) < 2 && Math.abs(across) < 4.5);
        /* a lot slower, on a road with no more than room for the two: it has
         * been in trouble, and wherever it is now it may be anywhere by then */
        mine = mine || (room < 3.8 && dv > 8 && g > 8 && !(this.pass > 0 && c === this.target));
        /* and one that has stopped, by where the line itself goes: how far off
         * it this one is just now is over by then, and it was seen as clear of
         * the car till thirty metres from it */
        mine = mine || (slow && stopped(c) && !(this.pass > 0 && c === this.target && Math.abs(this.off - this.want) < 0.6)
          && Math.abs(c.d - clamp(this.line((i + Math.round(g / R.step)) % n), -room, room)) < 2.15 + lies);
        if (!mine && g > 8 && dv > 1) {
          /* not in the way now, and it may be where the two of them meet:
           * the line crosses the road and so does everybody on it */
          const m = Math.round((c.speed * Math.min(2.5, (g - 5) / dv)) / R.step);
          const q = (c.at.i + m) % n;
          const most = R.half[q] - 1.05;
          mine = Math.abs((c.bot ? c.bot.pathAt(q) : clamp(R.lineD[q] + c.d - R.lineD[c.at.i], -most, most)) - this.pathAt(q)) < 2.15;
        }
        if (!mine && g > 4.2 && dv > 2) {
          /* or it is coming across, off its line or out of shape: where it
           * will be when this one is there, both going on as they are */
          const j = c.at.i;
          const his = c.vz * R.hx[j] - c.vx * R.hz[j];
          const own = me.vz * R.hx[i] - me.vx * R.hz[i];
          mine = Math.abs(across + (his - own) * Math.min(1.2, Math.max(0, g - 4.7) / dv)) < 2;
        }
        const by = Math.abs(across);
        if (mine && lies > 0 && stopped(c) && c === this.target && this.pass > 0 && by > 1.9 + lies / LIES && by > (across > 0 ? room + c.d : room - c.d) - 0.3) {
          /* there is just the road for it, and it is on all of that: by it at
           * a walk. It stood there, waiting for more than there was */
          limit = Math.min(limit, Math.max(5, Math.sqrt(25 + 12 * Math.max(0, g - 14))));
        } else if (mine && stopped(c) && c === this.target && this.pass > 0 && g > 5.4 && Math.abs(c.d - path) > 2.1 + lies) {
          /* round a car that has stopped, at a walk by the time it is there
           * (it was at a walk from seventy metres off) until it is clear, and
           * slower than that while its own nose is not past the other's side */
          limit = Math.min(limit, (g < 10 && Math.abs(across) < 2.1 + lies ? 3 : Math.sqrt(49 + 12 * Math.max(0, g - 16))) + c.speed);
        } else if (mine && stopped(c) && c === this.target && this.pass > 0 && g > 7) {
          /* turning out from behind it, at a walk: creeping, it comes out by
           * a hand's breadth at a time with ten more waiting behind */
          limit = Math.min(limit, 4);
        } else if (mine && stopped(c) && g > 3.6) {
          /* and behind one, back far enough to turn out from */
          limit = Math.min(limit, g > 13.5 ? Math.sqrt(16 * (g - 13.5)) + 0.5 : c.speed);
        } else if (mine && g > 3.6) {
          /* not into the back of it: a car's length and a bit, and the
           * room it takes to lose what is being gained */
          const space = g - 5.2 - v * (calm ? GAP_FIRST : GAP + WARY * (1 - this.wits));
          /* what it will be doing by the time this one's foot has moved, and
           * no more brake than the bend leaves. (Coming up on one fast that is
           * on its own brakes, less of it is worth anything: both are slowing) */
          const soon = c.speed + (c.model ? Math.min(0, c.model.accX) * 0.3 : 0);
          const left = Math.max(3, 10 * (1.1 - this.used * 0.7) + (dv > 4 && c.model ? Math.min(0, c.model.accX) * 0.4 : 0));
          const safe = Math.max(0, soon) + (space > 0 ? Math.min(space * 0.9, Math.sqrt(left * space)) : space * 2.4);
          limit = Math.min(limit, safe);
        }
        if (g < (c.speed < 12 ? Math.max(gapF, gapS) : gapF) && Math.abs(across) < 4.4 + lies) {
          gapS = 0;
          front = c;
          gapF = g;
        }
      } else if (-g < gapB) {
        behind = c;
        gapB = -g;
      }
    }

    /* HOW MUCH OF THE CAR is used just now: the form it is in, and, with
     * somebody close behind into a bend, the odd one that goes wrong: in too
     * deep, two metres wide of the line and late on the gas */
    this.formT -= dt;
    if (this.formT <= 0) {
      this.formT = 14 + this.rand() * 26;
      this.formTo = this.rand() * 2 - 1;
    }
    /* (and whose minutes those are: ./race.js, company) */
    const { keep } = this;
    if (this.paceTo && this.pace !== this.paceTo) {
      this.pace += clamp(this.paceTo - this.pace, -SETTLES * dt, SETTLES * dt);
    }
    this.form += (this.formTo * (1 - Math.abs(keep)) + keep - this.form) * dt * 0.25;
    if (this.lost > 0) {
      this.lost -= dt;
    } else if (turn >= 0 && turn !== this.turn && toCorner < 6 + v * 0.5) {
      this.turn = turn;
      const push = behind && gapB < 13 ? SLIPS : ALONE;
      if (v > 14 && !calm && !beside && this.rand() < push * (1 - who.head)) {
        this.tally.slips += 1;
        const how = this.rand();
        if (how < LOCKS) {
          this.lost = 3;
          this.lostTo = -dir * 2.2;
          this.toLock = true;
        } else if (how < LOCKS + (1 - LOCKS) * WIDES) {
          this.wide = -dir;
        } else {
          this.snap = 0.45;
        }
      }
    }
    if (this.wide) {
      /* out of the bend: as far as it goes, and then a lift */
      const past = turn !== this.turn;
      this.wideT = past ? this.wideT + dt : 0;
      if (this.wideT > 2.4 || beside) {
        this.wide = 0;
        this.wideT = 0;
      }
    }
    const W = this.car.wheels;
    const warm = Math.min(1, (W[0].warm + W[1].warm + W[2].warm + W[3].warm) / 4 + 0.004);
    this.edge = Math.min(1, this.pace + this.form * this.swing - (this.lost > 0 ? 0.07 : 0) + (this.pass > 0 || this.cutT > 0 ? DARE * who.nerve : 0) + (this.last && !calm ? 0.012 * who.nerve : 0)) * warm * (calm ? 0.985 : 1);

    const bend = Math.abs(R.k[(i + 5) % R.n]);
    let want = 0;

    /* THE MIRROR, on the brakes: somebody who is not going to stop in time
     * is let have a little of the room there is, as anybody would. (To the
     * side as well was tried, and it was hit as often.) */
    this.near = 0;
    if (behind && behind.player && gapB < 16 && Math.abs(behind.d - me.d) < 2.2) {
      const by = behind.speed - v;
      this.near = by > 1.5 && gapB - 4.7 < by * 0.9 ? by : 0;
    }
    /* nose to tail with it there is no turning out: it backs off first */
    this.boxed = Boolean(front && stopped(front) && front.speed < 1.5 && gapF < (this.back > 0 ? ROOM : 8) && Math.abs(front.d - me.d) < 2.3 + lying(front) && v < 2.5);
    this.shut = gapB < 6.2;
    const parked = front && stopped(front) && gapF < 40 + v * 2.4;
    /* IN THE QUEUE to go round one that stands there, and not one that stands
     * there itself: it was gone round in its turn, by the other side, and
     * what was one car across the road was three. (For five seconds without
     * getting anywhere, and then it is.) */
    this.jam = v > 1.5 ? 0 : this.jam + dt;
    if (this.jam > 9) {
      this.jam = 0;
    }
    this.queue = Boolean(front && this.jam < 5 && !this.boxed && !(this.back > 0) && ((stopped(front) && gapF < 34) || (front.bot && front.bot.queue && gapF < 16)));
    if (parked && this.pass > 0 && this.target && this.target !== front && !stopped(this.target)) {
      /* the one it was on its way round has gone on, and there stands what
       * that one was waiting for: it is that it has to go round now */
      this.pass = 0;
    }
    /* round one that stands there, near enough to have to turn for it */
    this.round = Boolean(parked && gapF < 16 && v < 10);
    if (this.away > 0 && !parked && !(this.pass > 0 && this.target && stopped(this.target))) {
      /* off the line: straight on in the row it stood in, for a while */
      this.away -= v * dt;
      want = this.row - lineD;
    } else if (this.pass > 0) {
      const c = this.target;
      const g = c && c.on ? wrap(c.s - me.s, L) : -99;
      /* (nobody gives it up half way by) */
      this.pass -= (parked && v < 8) || (g < 4 && this.pass < 1) ? 0 : dt;
      const left = c ? (this.passSide > 0 ? room - c.d : room + c.d) : 0;
      if (g < -6.5) {
        this.pass = 0;
        this.rest = 0.6;
      } else if (this.pass <= 0 || g > 45 || (g > 5 && left < 2) || (g > (this.passSide * dir > 0 ? 7 : 5.2) && !parked && (bend > 0.012 || racePath().grade[(i + 12) % R.n] < -0.12))) {
        /* the door was shut, or the corner came first */
        this.pass = 0;
        this.rest = 1.6 + 2.4 * this.rand();
      } else {
        want = this.beside(c, this.passSide, room, lineD, me, cars);
      }
    } else if (front && (this.rest <= 0 || parked)) {
      const closing = v - front.speed;
      const steep = racePath().grade[(i + 12) % R.n] < -0.1;
      const braking = front.model ? front.model.accX < -4 : false;
      /* A RUN AT IT: out of the tow with enough road left to be beside it
       * before the bend. Behind one that is only braking for the corner
       * first, everybody is closing, and that is no run. */
      const run = !braking && closing > 0.7 && gapF < 7 + 4 * who.nerve + closing * 3 && toCorner > v * 0.9 && (toCorner / v) * closing > gapF - 4;
      /* OR ONE IN HAND: sat in the tow with its foot half up, for being as
       * near as it dares, and a long way to the bend. It is not closing, and
       * out from behind it would be. */
      const held = !braking && gapF < 11 && this.spare > 0.3 - 0.2 * who.nerve && toCorner > v * 3;
      /* OR A DIVE: close enough at the brakes to be there with them */
      /* OR THE LONG WAY ROUND. It has shut the door, and is on a tighter way
       * round for it: so the outside, beside it all the way and with more road
       * to be quick in, and that is the inside of whatever comes after */
      if (this.cut !== turn && this.dived !== turn && !this.laneAt && !calm && !beside && toCorner < v * 3 && toCorner > v * 0.7 && gapF < 15) {
        const at = this.slowAhead(me, v);
        if (at && (front.bot ? front.bot.lane === dir : (front.d - R.lineD[front.at.i]) * dir > 2.2)) {
          this.cut = turn;
          if (this.rand() < 0.35 + 0.65 * who.cut) {
            this.cutT = 7;
            this.tally.cuts += 1;
            this.foe = front;
            this.dived = turn;
            this.side(-dir, at);
          }
        }
      }
      const { seen } = this.known;
      const early = front.player && seen.has(turn) && seen.get(turn) < me.lap;
      if (front.player && !seen.has(turn) && !calm && closing > 2.5 && gapF < 16 && toCorner > v * 0.4 && toCorner < v * 3) {
        seen.set(turn, me.lap);
      }
      const dive = toCorner > v * 0.5 && toCorner < v * 2.6 && gapF < 5 + (2 + 4 * this.wits) * who.nerve + (early ? SEEN * this.wits : 0) && closing > -0.6 && turn !== this.dived;
      if (parked || (!steep && !(calm && me.dist < 420) && gapF > 4 && (((run || held) && bend < 0.0075) || (dive && bend < 0.01) || (front.speed < 12 && v > 22 && bend < 0.0075)))) {
        /* the inside of what comes next, unless they are already there */
        const inside = dir || 1;
        const roomIn = inside > 0 ? room - front.d : room + front.d;
        const roomOut = inside > 0 ? room + front.d : room - front.d;
        let need = 2.9 - 0.5 * who.nerve + (parked ? lying(front) : 0);
        if (parked && Math.max(roomIn, roomOut) <= need) {
          /* on a narrow road there may be no more than just enough */
          need = 1.9 + lying(front) / LIES;
        }
        let side = 0;
        if (parked && Math.max(roomIn, roomOut) > need) {
          /* round one that has stopped it is the side with the more road, but
           * for whoever's own line goes by on the other with room for it: that
           * one was across the front of the car at full speed to get there */
          side = roomIn >= roomOut ? inside : -inside;
          const by = clamp(this.line(front.at.i), -room, room) - front.d;
          if (by * side < -1.2 && (by > 0 ? room - front.d : room + front.d) > need) {
            side = -side;
          }
        } else if (roomIn > need) {
          side = inside;
        } else if (roomOut > need && toCorner > v * 1.8) {
          side = -inside;
        }
        /* two abreast in front and that side of them is not a way through at
         * the brakes: three into one bend was the hardest knock there was */
        if (side && !parked && closing > 3 && toCorner < v * 2.6) {
          for (const o of cars) {
            if (o !== me && o !== front && o.on && Math.abs(wrap(o.s - front.s, L)) < 8 && (o.d - front.d) * side > 1) {
              side = 0;
              break;
            }
          }
        }
        if (side && dive && !parked && front.bot && front.bot.laneAt && side === front.bot.lane) {
          side = 0;
        }
        if (side) {
          this.tally[dive ? 'dives' : 'runs'] += 1;
          this.foe = front;
          this.pass = 7;
          this.dived = turn;
          this.passSide = side;
          this.target = front;
          if (!parked) {
            for (const c of laned().all) {
              const to = wrap(c.s0 - me.s, L);
              if (to < 20 + v * 1.4 && to > c.s0 - c.s1) {
                this.side(side, c);
                break;
              }
            }
          }
          want = this.laneAt ? 0 : this.beside(front, side, room, lineD, me, cars);
        }
      }
    }
    /* THE DOOR. Somebody close enough to go for the inside of a slow bend, and
     * coming: one move, to that half of the road, early, before anybody is on
     * the brakes and while there is nobody beside to be moved across at; and
     * it is kept to, so the other half is the other one's. It costs a tighter
     * way round, and who is behind can have that back on the way out. */
    if (behind && this.held !== turn && !this.laneAt && this.pass <= 0 && !calm && !beside && toCorner < 60 + v * 2.6 && toCorner > 15 + v * 1.7) {
      const at = this.slowAhead(me, v);
      if (at && behind.dist - me.dist < L / 2 && gapB > 6.5 && gapB < 9 + v * 0.16 && behind.speed > v - 0.6) {
        this.held = turn;
        const knows = behind.player && this.known.stung.get(at.s0) >= TWICE;
        /* (one the player has driven into has made up their mind already) */
        const mind = this.sore > 0 && behind.player ? (this.bold ? 0.95 : 0) : 1;
        if (this.rand() < (mind < 1 ? mind : Math.max(who.hold * (0.2 + this.wits), knows ? KNOWS[0] + (KNOWS[1] - KNOWS[0]) * this.wits : 0))) {
          this.knew = knows ? this.clock : -99;
          this.tally.covers += 1;
          this.foe = behind;
          this.side(at.dir, at);
        }
      }
    }
    if (behind && behind.dist - me.dist > L / 2 && this.pass <= 0 && !beside && toCorner > v * 1.5 && bend < 0.006) {
      /* a lap down, and it is let by: off the line, and a breath */
      want = lineD > 0 ? -2.6 : 2.6;
      limit = Math.min(limit, v - 0.5);
    }
    if (this.lost > 0 && this.pass <= 0) {
      want = this.lostTo;
    } else if (this.wideT > 0 && this.pass <= 0) {
      want = this.wide * (0.6 + SPILL);
    }
    if (this.queue && front.bot && front.bot.queue && this.pass <= 0) {
      /* in the queue it stays behind the one in front, and does not go back
       * to its line and across the one that stands there */
      want = front.d - lineD;
    } else if (this.laneAt && !parked) {
      /* its half of the road is its place in it */
      want = this.lost > 0 ? this.lostTo * 0.2 : 0;
    }

    if (coming) {
      /* Where they will meet, and which side of them this car's own line is
       * there: the line goes from one side of the road to the other in a bend
       * quicker than `off` does, so a side taken from the line here is no
       * side at all by then. */
      const c = coming;
      const j = c.at.i;
      const over = c.vz * R.hx[j] - c.vx * R.hz[j];
      const t = gapC / Math.max(6, v + c.speed);
      const at = (i + Math.round((v * t) / R.step)) % n;
      const wide = R.half[at] - 1.05;
      const his = clamp(c.d + over * Math.min(0.8, t), -wide, wide);
      const line = this.line(at);
      /* one side, the one it is on if there is road there, and kept to for
       * as long as there is */
      if (this.shy !== c) {
        this.shySide = line + this.off > his ? 1 : -1;
      }
      if (wide - this.shySide * his < 2.8 && t > 0.7) {
        this.shySide = his > 0 ? -1 : 1;
      }
      /* and no nearer to them than it is already: somebody the wrong way
       * round may do anything */
      this.shyD = clamp(this.shySide * Math.max(this.shySide * his + 3.6, this.shySide * me.d), -wide, wide);
      want = this.shyD - lineD;
      /* and no faster than leaves it time to be there */
      const left = Math.max(0, 2.7 - (me.d - c.d) * this.shySide);
      if (left > 0) {
        limit = Math.min(limit, Math.max(2.5, ((gapC - 6) * 2.2) / left - c.speed));
      }
      limit = Math.min(limit, 18 + gapC * 0.16);
      this.pass = 0;
    }
    this.shy = coming;

    /* never across somebody who is there */
    let to = clamp(lineD + want, -room, room);
    if (lo > -room || hi < room) {
      if (lo > hi) {
        lo = (lo + hi) / 2;
        hi = lo;
      }
      to = clamp(to, clamp(lo, -room, room), clamp(hi, -room, room));
    } else if (this.wideT > 0) {
      to = clamp(lineD + want, -room - SPILL, room + SPILL);
    }
    this.want = to - lineD;
    /* A SIDE, AND IT IS KEPT. The road is as wide as it is, so with a car
     * each side of it all the way round a bend each has its own lane of it:
     * the line comes across to the inside kerb and there may be somebody on
     * it. drive() keeps this much of the road's edge for them. */
    const lanes = Math.max(0.1, room * 2 - 0.4);
    const share = Math.min(1, lanes / (wide * (onL + onR) + 0.01));
    this.keepL = onL * wide * share;
    this.keepR = onR * wide * share;

    /* THE BEND IT HAS LEFT ITSELF. Off the racing line the corner is
     * another corner, so its own is measured: at places down the road, how
     * tight the path it is on is, what speed that holds, and so what speed
     * can be shed by then. */
    if (Math.abs(this.off) > 0.5 || Math.abs(this.want) > 0.5 || beside || this.laneW > 0.5) {
      const s = this.spec;
      const mu = s.gripF * 0.88 * (this.near > 0 ? Math.min(1, this.edge * EASED) : this.edge);
      const q = 4;
      const { grade } = racePath();
      for (let m = 2; m < 12 + v * 0.75; m += 4) {
        const j = (i + m) % n;
        /* it will have come back toward where it wants to be by then */
        const t = Math.min(1, (m * R.step) / (v * 1.6 + 6));
        const o = this.off + (this.want - this.off) * t;
        const a = (j + n - q) % n;
        const b = (j + q) % n;
        const nl = this.keepL - room;
        const nr = room - this.keepR;
        const da = within(this.line(a) + o, nl, nr);
        const dj = within(this.line(j) + o, nl, nr);
        const db = within(this.line(b) + o, nl, nr);
        const x1 = R.x[j] - R.hz[j] * dj - R.x[a] + R.hz[a] * da;
        const z1 = R.z[j] + R.hx[j] * dj - R.z[a] - R.hx[a] * da;
        const x2 = R.x[b] - R.hz[b] * db - R.x[j] + R.hz[j] * dj;
        const z2 = R.z[b] + R.hx[b] * db - R.z[j] - R.hx[j] * dj;
        const l1 = Math.sqrt(x1 * x1 + z1 * z1);
        const l2 = Math.sqrt(x2 * x2 + z2 * z2);
        const k = Math.abs(x1 * z2 - z1 * x2) / (l1 * l2 * ((l1 + l2) / 2));
        const down = (0.61 * (s.downF + s.downR)) / s.mass;
        const lift = k - mu * down;
        const v2 = lift > 1e-4 ? (mu * 9.81) / lift : 9000;
        limit = Math.min(limit, Math.sqrt(v2 + 2 * (SHED * this.edge + 9.81 * grade[(i + (m >> 1)) % n]) * Math.max(0, m * R.step - v * 0.12)));
      }
    }
    this.limit = limit;
    /* the tow: straight behind and close */
    const inTow = front && Math.abs(front.d - me.d) < 1.6 && v > 25;
    this.car.tow = inTow ? 1 - 0.3 * clamp(1 - gapF / TOW, 0, 1) : 1;
  }

  /* How far off the line is beside `c`. Off the line where IT is, for one that
   * has stopped: the line crosses the whole road out of a bend, and a place
   * that was beside it from forty metres back was on top of it. And beside
   * all of them that stand there: beside the last of a queue is behind the
   * one it is queueing for. */
  beside(c, side, room, lineD, me, cars) {
    const R = ring();
    let to = stopped(c) ? -Infinity : side * (clamp(c.d + side * 2.7, -room, room) - lineD);
    for (const o of cars) {
      if (o === me || !o.on || !stopped(o)) {
        continue;
      }
      const g = wrap(o.s - me.s, R.length);
      if (g > 0 && (o === c || (g < 40 && wrap(o.s - c.s, R.length) > 0))) {
        const most = R.half[o.at.i] - 1.05;
        /* (and well wide of it to begin with: a path that comes level just as
         * the road does is still half behind it when it gets there) */
        const by = (g > 3 && g < 16 && (me.d - o.d) * side < 2.2 + lying(o) ? 3.6 : 2.7) + lying(o);
        to = Math.max(to, side * (clamp(o.d + side * by, -most, most) - R.lineD[o.at.i]));
      }
    }
    return to > -Infinity ? side * to : this.want;
  }

  /*
   * WHERE THE TWO OF THEM WILL BE, on the ground and not on the lap: in a
   * hairpin the inside of the road is half as long as its middle, and two
   * cars with a length of road between them by the lap are nose to door.
   * Each goes on round the bend it is in. How fast this one may go for not
   * being where the other is, as it gets there: it is the one behind.
   */
  clear(me, c, v) {
    const m = this.car;
    const o = c.model;
    const dx = c.x - me.x;
    const dz = c.z - me.z;
    const ahead = dx * me.hx + dz * me.hz;
    if (ahead < 1 || v < 4) {
      return 999;
    }
    const mine = m.held * 0.5;
    const his = o ? o.held * 0.5 : 0;
    /* what one sheds the other will have to */
    const ax = -c.hz * his + mine * me.hz + (o ? Math.min(0, o.accX) * c.hx * 0.5 : 0);
    const az = c.hx * his - mine * me.hx + (o ? Math.min(0, o.accX) * c.hz * 0.5 : 0);
    const ux = c.vx - me.vx;
    const uz = c.vz - me.vz;
    for (let t = 0.12; t < 1.1; t += 0.16) {
      const x = dx + (ux + ax * t) * t;
      const z = dz + (uz + az * t) * t;
      const along = x * c.hx + z * c.hz;
      const over = z * c.hx - x * c.hz;
      if (Math.abs(along) < 5 && Math.abs(over) < 2.15) {
        return Math.max(2, c.vx * me.hx + c.vz * me.hz - 0.6 + t * 3);
      }
    }
    return 999;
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
    const most = (this.round ? 2.6 : (this.shy ? 1.4 + v * 0.13 : 0.7 + v * 0.055)) * dt;
    if (this.shy) {
      /* a place on the road to be, and not one beside the line: the line is
       * off to the other side of it at the next bend, and took it along */
      const at = this.line(i + Math.round((AIM + v * AIM_T) / R.step));
      const was = this.shyWas === null ? this.off : this.shyWas - at;
      this.off = was + clamp(this.shyD - at - was, -most, most);
      this.shyWas = this.off + at;
    } else {
      this.shyWas = null;
      this.off += clamp(this.want - this.off, -most, most);
    }

    if (held) {
      input.brake = 1;
      input.throttle = revsFor(car, 1);
      input.steer = 0;
      input.clutch = 1;
      car.step(dt, input);
      return;
    }
    input.clutch = 0;

    /* the place ahead it steers for */
    const ahead = this.round ? Math.min(AIM + v * AIM_T, 5 + v * 0.3) : AIM + v * AIM_T;
    const q = Math.round(ahead / R.step);
    const a = (i + q) % n;
    const room = R.half[a] - 0.85 + (this.wideT > 0 ? SPILL : 0);
    const dA = Math.abs(this.off) < 0.2 && this.keepL + this.keepR === 0 ? clamp(this.line(a) + this.off, -room, room) : within(this.line(a) + this.off, this.keepL - room, room - this.keepR);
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
    /* what a trough round the inside of a bend does for it */
    const lean = R.dip && R.dip.on[i] > 0 ? leanAt(R, i, this.at.d) : 0;
    const need = k * v * v - lean * 9.81;
    /* the slip that much side force takes, most of the peak at the most */
    const stick = Math.min(pressed(R, i, this.at.d), (car.wheels[0].grip + car.wheels[1].grip) / 2 + 0.02);
    const hold = stick * s.gripF * (9.81 + (0.61 * (s.downF + s.downR) * v * v) / s.mass);
    const f = clamp(need / hold, -0.98, 0.98);
    const slip = s.peakF * (0.795 * f + 0.25 * f * f * f);
    const path = v > 3 ? car.held / v : car.yawRate;
    let delta = go + slip + settle((path - car.yawRate) * CALM, car.slip);
    if (v < 6) {
      delta = clamp(k * s.wheelbase, -s.lock, s.lock) * (1 - v / 6) + delta * (v / 6);
    }
    input.steer = clamp(delta / s.lock, -1, 1);

    /* how fast: the line's own speed ahead of here, for what of the grip is
     * used, and off the line for the tighter bend that is */
    const e = Math.sqrt(this.edge);
    const V = this.speeds.v;
    const lead = Math.max(1, Math.round((v * EARLY) / R.step));
    /* on the brakes it is as late as it is, or as early, and a bend come into
     * late is a bend that is not all there to be had */
    const go2 = (i + lead) % n;
    const { late } = this.who;
    let target = V[go2] * e;
    if (late && V[(go2 + 2) % n] < V[go2] - 0.2) {
      target = V[(go2 + n - Math.round((late * v * LATE) / R.step)) % n] * e;
    }
    target *= 1 - late * 0.004;
    if (this.near > 0) {
      /* never past what the bend holds, so this is only for whoever was not
       * using all of it */
      target = Math.max(target, Math.min(V[go2], target + this.near * GIVEN));
    }
    target = Math.min(target, this.limit);
    if (R.dip) {
      /* round the outside of a trough, not in it, where the line is quick */
      const f1 = (i + lead) % n;
      target *= Math.sqrt(pressed(R, f1, R.lineD[f1] + this.off) / pressed(R, f1, R.lineD[f1]));
    }
    const wide = Math.abs(this.at.d) > R.half[i] + 0.6;
    if (wide) {
      /* on the grass: no quicker than it can be turned back at */
      target = Math.min(target, Math.max(11, Math.min(26, Math.sqrt((0.55 * hold) / Math.max(0.01, Math.abs(k))))));
    }
    /* and no quicker than the bend it is in the middle of can be made at */
    if (Math.abs(need) > hold * MUST) {
      target = Math.min(target, v * Math.sqrt((hold * MUST) / Math.abs(need)));
    }
    const err = target - v;
    let thr = clamp(0.35 + err * 1.42, 0, 1);
    /* never more brake than leaves the tyres the bend */
    const used = Math.min(0.97, Math.max(Math.abs(car.accY), Math.abs(need)) / (hold * HOLD));
    this.used = used;
    let brk = 0;
    const down = input.brake > 0.02;
    if (err < (down ? 0 : (this.upT > 0 ? -(this.limit <= target ? DABBED : LIFTED * 1.7) : -LIFTED))) {
      /* the foot goes down for what the road ahead asks to be shed, and a
       * little more or less for being quicker or slower than that */
      const drop = Math.max(0, (V[(i + lead) % n] - V[(i + lead + 3) % n]) / (3 * R.step)) * v * this.edge;
      const pedal = (s.brake * car.wheels[0].bite) / (s.tyreR * s.mass);
      const air = (0.61 * s.cda * v * v) / s.mass;
      const most = (hold * s.stopX * Math.sqrt(1 - used * used)) / pedal;
      brk = clamp((drop * 0.9 - air) / pedal + (-LIFTED - err) * 0.2, 0, Math.min(1, most));
      thr = 0;
    }
    if (brk > 0) {
      this.downT = down ? this.downT - dt : DOWN;
      this.upT = UP;
      brk = Math.max(brk, LIGHT);
    } else if (this.downT > 0 && err < 0.8) {
      this.downT -= dt;
      brk = LIGHT;
      thr = 0;
    } else {
      this.downT = 0;
      this.upT -= dt;
    }
    /* a right foot: less of it while the car is turning, or sliding */
    const slide = Math.abs(car.slip);
    if (slide > SLIDE) {
      thr *= clamp(1 - (slide - SLIDE) * 9, 0, 1);
    }
    thr = Math.min(thr, clamp(1.6 - used * used * (1.165 - this.who.craft * 0.35), 0.15, 1));
    /* the back tyres past their best: off the brake, before it is a slide */
    const tail = (car.wheels[2].push * car.wheels[2].load + car.wheels[3].push * car.wheels[3].load) / (car.wheels[2].load + car.wheels[3].load + 1);
    if (tail > TAIL) {
      brk *= clamp(1 - (tail - TAIL) * 2, 0, 1);
    }
    if (wide) {
      thr = Math.min(thr, 0.6);
    }
    if (this.lost > 0) {
      thr = Math.min(thr, 0.8);
    }
    /* how much of its foot is kept back for whoever is in front */
    const free = V[(i + lead) % n] * e - v > 1 && this.limit < v + 1 && brk === 0 ? 1 - thr : 0;
    this.spare += (free - this.spare) * Math.min(1, dt * 2);
    /* (behind somebody the right foot follows too, and does not twitch) */
    if (brk === 0 && this.limit <= target) {
      input.throttle += (thr - input.throttle) * Math.min(1, dt * 9);
    } else {
      input.throttle += clamp(thr - input.throttle, -14 * dt, 7 * dt);
    }
    input.brake += clamp(brk - input.brake, -7.4 * dt, 7.4 * dt);
    if (this.snap > 0 && v > 12) {
      /* on the way out, on more gas than the back of it holds, with nothing
       * helping; and then off it, and it is caught with the wheel */
      if (used > 0.55 && thr > 0.3 && v < 45) {
        this.snapping = true;
      }
      if (this.snapping) {
        this.snap -= dt;
        input.throttle = 1;
      }
      const wild = this.snapping && this.snap > 0;
      car.aids.tc = wild ? 0 : 1;
      car.aids.esc = wild ? 0 : 0.5;
      this.snapping = wild;
    }
    if (this.toLock && brk > 0.5 && v > 18) {
      /* the bend was nearer than it thought */
      this.toLock = false;
      this.lock = 0.5 + (1 - this.who.head) * 1.1;
    }
    if (this.lock > 0) {
      this.lock -= dt;
      if (v < 13 || wide) {
        this.lock = 0;
      }
      car.aids.abs = this.lock > 0 ? 0 : 1;
      input.brake = this.lock > 0 ? 1 : input.brake;
      input.throttle = 0;
    }
    /* going nowhere, or round the wrong way: it gets itself pointed down the
     * road again, forwards on full lock if it is facing that way at all and
     * backwards if it is not, and after a while a marshal does it */
    const face = car.hx * R.hx[i] + car.hz * R.hz[i];
    if (circuit().touch && Math.abs(this.at.d) > R.half[i] + 16) {
      /* no rail, and it has gone for a drive */
      this.rescue = true;
    }
    if (this.back > 0 || v < 1.5 || face < 0.35) {
      this.recover(dt, v, face, i);
    } else if (car.u < -0.5) {
      /* still rolling back from having backed up: it is stopped first. It
       * used to be steered like a car going forwards, out of gear, till it
       * had rolled over the road and off the far side of it */
      input.brake = 1;
      input.throttle = 0;
      if (car.gear < 1 && car.shiftT <= 0) {
        car.shift(1);
      }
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
      input.steer = this.boxed ? 0 : (turn > 0 ? -1 : 1);
      if (this.back <= 0 || (face > 0.8 && !this.boxed) || (this.boxed && this.shut)) {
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
      if (v < 0.8 && this.stuck > (this.boxed ? 1.3 : 2.4)) {
        this.back = this.boxed ? 3.6 : 1.8;
        this.stuck = 1.3;
        this.tries = (this.tries || 0) + 1;
      }
    }
    /* bogged in the gravel it is not getting out of there: sooner */
    /* (and sooner still where there is no rail to have kept it near; one
     * waiting its turn round a car that stands there is not stuck at all) */
    if (this.stuck > (Math.abs(this.at.d) > R.half[i] + 3 ? (circuit().touch ? 2.5 : 5) : (this.round ? 24 : 9)) || this.tries > 2) {
      this.rescue = true;
      this.tries = 0;
      this.stuck = 0;
    }
  }
}
