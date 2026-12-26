/*
 * race.js: a GT3 race at Ryusei Ring, whole: the cars, the grid, the
 * lights, the laps, who is where, the walls, the bumps and the rules. Pure:
 * no Three.js, no DOM and no clock of its own, so a check runs a race in
 * Node in a second (scripts/gt-check.js) and ./gt.js runs the same one on a
 * page.
 *
 * WHO IS IN IT. The player's car if there is one, the bots, and whoever is
 * in it from somewhere else: a room's other drivers, whose cars are where
 * their own pages say they are (`guest`), so they are raced and leaned on
 * but never pushed from here.
 *
 * THE RULES, which are a real race's with the small print left out.
 *   the start   five red lights, one a second, then out. The brakes are held
 *               till they are: nobody can jump it
 *   the track   is what is between the outsides of the kerbs. All four
 *               wheels past them and the lap's time does not count; gain a
 *               place by it, or cut a corner, and there is a warning, and
 *               every third warning is five seconds
 *   the finish  when the winner has done the laps, everybody else finishes
 *               the lap they are on, and more laps are always in front of
 *               fewer
 *   put back    a car put back on the road is driven through for three
 *               seconds, by everybody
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
import { CarModel, CAR_STEP } from '../../car/carmodel.js';
import { hitWalls, hitCars, HIT } from '../../car/carcontact.js';
import { Tumble } from '../../car/tumble.js';
import { GT3_CARS, GT3_ORDER } from '../../car/specs-gt3.js';
import {
  circuit, ring, nearest, roadHeight,
} from '../../maps/gtring/course.js';
import { tyreGround } from '../../maps/gtring/ground.js';
import {
  Driver, DRIVERS, mulberry, revsFor, TOW, bendOf, nothingKnown,
} from './driver.js';
import { speedsFor } from './line.js';
import { Tyres } from './tyres.js';
import { Wear } from './wear.js';

/* A GT3 car from above, metres. */
/* s a car lies on its roof before it is put back, and the longest it can be
 * on its way over */
const LIES = 2.2;
const OVER_MOST = 9;
/* m past the wall with its middle, and s of that, before it is put back */
const OUTSIDE = 1;
const OUT_MOST = 1.6;
const WHERE = { d: 0, nx: 0, nz: 0, top: 0 };
export const SIZE = { long: 4.62, wide: 1.98 };
export const GRID_GAP = 8.4;
/* A ROLLING START: the pace of the two rows, m/s, how far from the line the
 * first of them begins, metres, and the seconds to GO, when it is not quite
 * there. Every circuit is straight for as far back as the last of twelve. */
export const ROLL = 23;
const ROLL_FROM = 128;
/* How much of the road after a light panel it speaks for, metres. */
const PAST = 330;
const ROLL_GO = 5.2;
/*
 * HOW QUICK THE OTHERS ARE, in nine steps, each as many parts in a hundred
 * quicker than the last as every other. What a step is measured in is a lap,
 * in laps of the best there is in the car: `mid` is what the middle of its
 * field does, `lap` the best of it and `last` the last of it. The first two
 * have a long tail, for whoever holds the gas down and lets the help do the
 * rest is a quarter of a lap slower than the best, and is to have somebody to
 * race. Below, a circuit says what pace a lap takes on it.
 */
const TOP = 1.026;
const STEP = 1.0147;
export const LEVELS = [
  ['beginner', 'Beginner', 0.044, 0.156], ['club', 'Club', 0.055, 0.085], ['regional', 'Regional', 0.035, 0.04], ['state', 'State', 0.03, 0.03], ['national', 'National', 0.024, 0.024],
  ['international', 'International', 0.018, 0.018], ['pro', 'Pro', 0.015, 0.015], ['elite', 'Elite', 0.0125, 0.0125], ['alien', 'Alien', 0.012, 0.01],
].map(([id, name, first, last], i, l) => {
  const mid = TOP * STEP ** (l.length - 1 - i);
  return {
    id, name, mid, lap: mid - first, last: mid + last,
  };
});
/* The lap of whoever is `u` of the way down a field, 0 the best of it. */
const lapAt = (l, u) => (u < 0.5 ? l.lap + (l.mid - l.lap) * u * 2 : l.mid + (l.last - l.mid) * (u * 2 - 1));
/* A driver's own best lap of a circuit is this much of the one worked out for
 * the car: 1.009 to 1.023 on four of them, driven alone at a pace of 1. */
const DRIVEN = 1.013;
/* The lap the one in place `i` of `n` has qualified with, as a share of that. */
export const gridLap = (level, n, i) => lapAt(LEVELS[level], (i + 0.5) / n) * DRIVEN;
/* Where a lap `share` of the one worked out for the car would stand on a grid
 * with `n` rivals of `level`: how many of them are quicker. */
export function gridOf(level, n, share) {
  let k = 0;
  for (let i = 0; i < n; i += 1) {
    k += gridLap(level, n, i) < share ? 1 : 0;
  }
  return k;
}
/* Where the four there used to be are now: by the laps they did, and not by
 * what they were called. */
export const LEVELS_WERE = [1, 4, 6, 7];

/*
 * WHAT A PACE IS WORTH. A pace is how much of the car's grip is used, and the
 * lap it makes depends on how much of the lap is bends: at the same pace
 * the drivers who were a race for somebody new on Ryusei Ring were seconds
 * quicker than them where it is mostly straights. So each circuit has its
 * own: a lap at pace p is 1 + a (1 - p) + b (1 - p)^2 of the best one. Off
 * laps driven alone at six paces from 1 to 0.71, in two of the cars; no lap
 * was further than 0.6 in a hundred from it.
 */
const WORTH = {
  gtring: [0.315, 0.903], gtreiho: [0.247, 1.056], gtparco: [0.216, 1.142], gteifelgp: [0.324, 0.872], gtardennes: [0.229, 1.094],
  gtmount: [0.212, 1.112], gtnuit: [0.267, 1.023], gteifel: [0.248, 0.968], gtridge: [0.301, 0.88],
};
/* And how far a lap swings either side of what a driver is worth with the
 * form they are in, in laps: enough that whoever is behind for one is not for
 * the whole race. */
const FORM = 0.018;
/* How much of it is kept for whoever is in the race, by how many places from
 * them, and the gaps in front of them and behind, seconds, where that begins
 * and how much further off it is all there: see company(). */
const KEEPS = [1, 1, 0.7];
const NEAR_AHEAD = 0.35;
const NEAR_BEHIND = 0.35;
const COMES = 0.5;
/* How hard the player has to drive into somebody for them to mind, m/s, and how
 * long they do, seconds. */
const CROSS = 2.4;
const SORE = 60;
/* And for how long, seconds, one the player has gone by has its best minutes
 * and wants the place back, with how much of them the least of them finds. */
const STIRS = 40;
const SPIRIT = 0.45;
/* MATCH ME, IN THE RACE: how much quicker the field gets in one go and how much
 * slower, in laps, and how far it goes either way altogether. See settle(). */
const FINDS = 0.04;
const GIVES = 0.015;
const MOST = [-0.12, 0.06];
/* And how much more than that while there is nobody near: the most of it, in
 * laps, and the seconds of empty road where it begins and is all there. And how
 * much of a long lap is looked at in one go, metres; and how far in front, seconds, somebody made
 * too quick has gone. */
const HUNT = 0.016;
const LEG = 1700;
const GONE = 3;
const ALONE = [1.5, 5];
/* Of where a driver stands on the grid, how much is luck. */
const LUCK = 0.6;
/* The pace of a lap `lap` of the best one, on the circuit `id`. */
export function paceFor(id, lap) {
  const [a, b] = WORTH[id] || WORTH.gtring;
  return 1 - (Math.sqrt(a * a + 4 * b * Math.max(0, lap - 1)) - a) / (2 * b);
}

/*
 * WHICH OF THEM TO RACE NEXT, from the race just done: the step whose field
 * has this pace a little up from the middle of it. `was` the step it was
 * raced at, `mine` and `best` the driver's time and that of the quickest of the
 * others. No more than two steps from it at once, one race being one race, but
 * for whoever was never seen again by anybody: that is three. And nobody goes up
 * from the back two thirds of a field: the first two have such tails that a
 * middle of theirs is not far from anybody.
 */
export function stepFor(was, mine, best) {
  const most = LEVELS.length - 1;
  const lap = LEVELS[was].lap * (mine / best);
  if (mine <= best) {
    /* whoever has won it has done with it, and with the next one too who won
     * by a mile */
    return Math.min(most, was + (mine < best * 0.94 ? 3 : (mine < best * 0.97 ? 2 : 1)));
  }
  let to = was;
  let least = 9;
  for (let i = Math.max(0, was - 2); i <= (lap < lapAt(LEVELS[was], 0.33) ? Math.min(most, was + 2) : was); i += 1) {
    const e = Math.abs(LEVELS[i].mid - 0.012 - lap);
    if (e < least - 1e-9) {
      least = e;
      to = i;
    }
  }
  return to;
}
/* And which step a field is that has come round to somebody (settle), `by` how
 * much of a lap from what step `was` is. */
export function stepAt(was, by) {
  const lap = LEVELS[was].mid * (1 + by);
  return LEVELS.reduce((to, l, i) => (Math.abs(l.mid - lap) < Math.abs(LEVELS[to].mid - lap) - 1e-9 ? i : to), was);
}
export const SECTORS = [0.3, 0.655];

/*
 * WHOSE PLACE IS WHOSE on a room's grid: `ids` everybody the board has in the
 * race, `you` who is asking, `n` which race of the room's it is. Bots, who are
 * numbered from 201 (src/net/roombots.js), have the front of it; the people
 * take turns at the places behind. One who is not on the list came too late to
 * be, and stands behind it.
 */
export function slotIn(ids, you, n) {
  const people = ids.filter((id) => id < 201).sort((a, b) => a - b);
  const i = people.indexOf(you);
  return i < 0 ? ids.length + (you % 6) : ids.length - people.length + ((i + n) % people.length);
}

/* How far inside the wall a place is, for the contact. */
const WALL_TOP = 1.15;
export function wallsOf() {
  const R = ring();
  const q = { s: 0, d: 0, i: 0, j: 0, t: 0, at: -1 };
  let hint = -1;
  let hx = 0;
  let hz = 0;
  const walls = (x, z, out) => {
    /* a car's own points are never far apart, and one that has been put
     * down somewhere else is looked for afresh */
    const near = hint >= 0 && (x - hx) * (x - hx) + (z - hz) * (z - hz) < 36;
    if (!nearest(x, z, near ? hint : -1, q)) {
      return false;
    }
    hint = q.at;
    hx = x;
    hz = z;
    const side = q.d < 0 ? 0 : 1;
    const e = R.edge[side][q.i] + (R.edge[side][q.j] - R.edge[side][q.i]) * q.t;
    out.d = e - (q.d < 0 ? -q.d : q.d);
    /* the wall is not square to the road where the run off opens out */
    const slope = (R.edge[side][q.j] - R.edge[side][q.i]) / R.step;
    const tx = R.hx[q.i];
    const tz = R.hz[q.i];
    const sg = side ? 1 : -1;
    /* inward is against the right hand on the right, and leans along it */
    let nx = -sg * -tz + tx * slope;
    let nz = -sg * tx + tz * slope;
    const l = 1 / Math.sqrt(nx * nx + nz * nz);
    nx *= l;
    nz *= l;
    out.d *= l;
    out.nx = nx;
    out.nz = nz;
    /* it stands on the ground where it is, which a run off can have taken a
     * metre up or down from the road; nobody asks until they are at it */
    out.top = out.d < 0.5 ? roadHeight(R, q.i, q.j, q.t, sg * e) + WALL_TOP : Infinity;
    return true;
  };
  return walls;
}

/* Nobody at the controls: it rolls. */
const NOBODY = {
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
};

/* Loose ground is ploughed through at speed and rolled over at a crawl. A
 * car that comes to rest in the gravel must be able to drive out of it, its
 * tyres cold and the hill against it. */
export function bog(v) {
  return 0.15 + 0.85 * Math.min(1, v / 14);
}

/*
 * THE START. With the clutch in, an engine goes to its stop on any gas at all,
 * so what holds the car on the grid holds the revs too, where the clutch wants
 * them: half a pedal is that, and so is no pedal while all five are lit, for
 * whoever has a key and means to press it when they go out. The rivals get
 * away the same way (./driver.js).
 *
 * A foot flat on the floor is not a start. The revs are at the stop, the
 * clutch comes in on all of them and the back tyres light up, with the
 * traction control no help: for SPIN seconds they hold SMOKE of what they do.
 * FLAT is how much gas is too much, and EAGER how many seconds of it before
 * the lights go out, so a key pressed a blink early is let off.
 */
const SPIN = 1.4;
const SMOKE = 0.72;
const FLAT = 0.85;
const EAGER = 0.35;
/* The most a page's race clock may be behind its room's, seconds: more than
 * the frame in hand, less than anybody's place. */
const SLIP = 0.15;
/* And how long ago a car another page drives may have crossed a line it is
 * seen beyond, seconds. */
const LATE = 4;
const MARK = 50;
/* How long a car put back on the road can be driven through, seconds, and the
 * most it is ever left so while somebody is in the same place. */
export const FREE = 3;
const FREE_MOST = 9;
/* What a finish time is said to in a room, seconds: ./tell.js has this much
 * of it to send, so it is what everybody's are put in order by. */
export const TICK = 0.005;
const wrap = (d, L) => (d > L / 2 ? d - L : (d < -L / 2 ? d + L : d));

/* The gaps down a running order, seconds, with `me` whose they are to: none
 * further from there is nearer than one between them, and one in front is in
 * front by something. Changed in place. */
export function inOrder(gaps, me) {
  for (let i = me - 1; i >= 0; i -= 1) {
    gaps[i] = Math.min(gaps[i], gaps[i + 1], -1e-3);
  }
  for (let i = me + 1; i < gaps.length; i += 1) {
    gaps[i] = Math.max(gaps[i], gaps[i - 1]);
  }
  return gaps;
}

export class Race {
  /*
   * { laps, level, player: { car, slot }, bots, seed, guests: [{ id, name,
   *   car }], field: [{ car, k }] the bots' cars, practice }: `player` null for a race nobody here drives in,
   * `practice` for one car and no race: laps until it is left. `goIn`, in
   * seconds, when the lights are somebody else's to put out: a room's, and
   * then `you` is what this page's driver is called in it. `known` is
   * what the race before on this road showed of the player (./driver.js).
   */
  constructor(o) {
    this.o = o;
    this.R = ring();
    this.L = this.R.length;
    this.rand = mulberry(o.seed || 1);
    this.laps = o.laps || 3;
    this.practice = Boolean(o.practice);
    this.you = o.you;
    this.t = 0;
    /* seconds since the lights went out; negative before it */
    this.lights = 0;
    this.phase = this.practice ? 'race' : 'grid';
    this.goAt = 5 + 0.4 + this.rand() * 1.4;
    this.litAt = 0;
    /* two by two and already moving, or stood on the grid */
    this.rolls = Boolean(o.rolling) && !this.practice;
    if (this.rolls) {
      this.goAt = ROLL_GO;
      this.litAt = ROLL_GO - 5.6;
    }
    if (o.goIn !== undefined && !this.rolls) {
      this.goAt = o.goIn;
      this.litAt = o.goIn - 5.6;
    }
    this.clock = this.practice ? 0 : -this.goAt;
    this.acc = 0;
    this.thinkT = 0;
    this.events = [];
    /* who else is on the road, on a map with traffic of its own */
    this.road = null;
    this.fastest = null;
    this.winner = null;
    this.cars = [];
    /* what there is to know of the player, from the race before too */
    this.known = o.known || nothingKnown();
    /* whether the rivals come round to the player's pace, how far they have, in
     * laps (less is quicker), and the last lap that says anything of it */
    this.match = Boolean(o.match) && !o.practice;
    /* (not a lap at a time but LEG of the road: a lap may be eight minutes, or
     * a race three of them) */
    this.leg = this.L / Math.max(1, Math.round(this.L / LEG));
    this.settled = 0;
    this.hunt = 0;
    this.settledOn = 0;
    this.known.seen.forEach((_, turn) => this.known.seen.set(turn, 0));
    const n = (o.bots || 0) + (o.guests ? o.guests.length : 0) + (o.player ? 1 : 0);
    const slots = [];
    for (let i = 0; i < n; i += 1) {
      slots.push(i);
    }
    const mine = o.player ? Math.min(n - 1, Math.max(0, o.player.slot === undefined ? n - 1 : o.player.slot)) : -1;
    if (o.player) {
      slots.splice(slots.indexOf(mine), 1);
      this.player = this.add({
        id: 'me', name: o.player.name || 'You', spec: GT3_CARS[o.player.car] || GT3_CARS.shiden, slot: mine, player: true, livery: o.player.livery || 0,
      });
    } else {
      this.player = null;
    }
    for (const g of o.guests || []) {
      this.add({
        id: g.id, name: g.name, spec: GT3_CARS[g.car] || GT3_CARS.shiden, slot: g.slot === undefined ? slots.shift() : g.slot, guest: true, livery: g.livery || 0, k: g.k,
      });
      if (g.slot !== undefined) {
        const k = slots.indexOf(g.slot);
        if (k >= 0) {
          slots.splice(k, 1);
        }
      }
    }
    const level = LEVELS[o.level === undefined ? 4 : o.level] || LEVELS[4];
    this.level = level;
    /* who is the quicker of them, by where each stands: the quickest at the
     * front, near enough, for a grid is a qualifying */
    const order = [];
    for (let i = 0; i < (o.bots || 0); i += 1) {
      const tidy = o.bots > 1 ? i / (o.bots - 1) : 0;
      /* and where a lap is a race, not so near: with the quickest gone from
       * the front there would be twenty kilometres and nobody to pass */
      const share = this.L > 9000 ? Math.max(0, Math.min(1, tidy + ((i * 5) % 11) / 11 - 0.5)) : tidy;
      /* and nobody's qualifying is exactly what they are worth, which is what
       * gives them each other to pass */
      order.push({ i, luck: share * (1 - LUCK) + this.rand() * LUCK });
    }
    order.sort((a, b) => a.luck - b.luck || a.i - b.i);
    /* the field itself is the same field every time, from its best to its
     * last: who has nobody slower than them has nobody to race */
    const worth = [];
    order.forEach((e, k) => {
      worth[e.i] = (k + 0.5) / order.length;
    });
    for (let i = 0; i < (o.bots || 0); i += 1) {
      const who = DRIVERS[(i + (o.shuffle || 0)) % DRIVERS.length];
      const own = o.field && o.field[i];
      const spec = GT3_CARS[own ? own.car : GT3_ORDER[(i * 3 + 1 + Math.floor(i / 4)) % GT3_ORDER.length]];
      const lap = lapAt(level, worth[i]);
      const pace = Math.min(1, paceFor(this.R.id, lap));
      const [a, b] = WORTH[this.R.id] || WORTH.gtring;
      const slot = slots.shift();
      const c = this.add({
        id: own && own.id ? own.id : `bot${i}`, name: own && own.name ? own.name : who.name, spec, slot, bot: new Driver(spec, who, pace, (o.seed || 1) * 77 + i, 0.15 + (0.85 * LEVELS.indexOf(level)) / (LEVELS.length - 1)), livery: i + 1, k: own ? own.k : i,
      });
      /* (in the tail of a field that has one it is more: from one to the next
       * there is further than anybody's form went, and somebody new to it is
       * further from the same twice than anybody) */
      const swing = Math.max(FORM, worth[i] > 0.5 ? (2.2 * (level.last - level.mid)) / order.length : 0);
      c.bot.known = this.known;
      c.worth = lap;
      c.bot.swing = Math.min(0.04, swing) / (a + 2 * b * (1 - pace));
      c.model = c.bot.car;
      c.tyres = new Tyres(c.model);
      c.wear = new Wear(c.model, c.tyres);
    }
    for (const c of this.cars) {
      if (!c.model && !c.guest) {
        const under = tyreGround();
        c.ground = under;
        const ground = (x, z, out) => {
          under(x, z, out);
          if (out.drag > 0) {
            out.drag *= bog(c.model ? c.model.speed : 0);
          }
        };
        ground.of = under.of;
        c.model = new CarModel(c.spec, { ground });
        c.tyres = new Tyres(c.model);
        c.wear = new Wear(c.model, c.tyres);
        c.heatT = 0;
      }
      if (c.model) {
        /* hit hard enough, or low enough, it goes over */
        c.model.tumble = new Tumble(c.model, c.walls || circuit().walls);
      }
      this.toGrid(c);
    }
    this.rules(Boolean(o.wear));
    this.rank();
  }

  /* Whether the race uses anything up, tyres, brakes and fuel, for everybody
   * in it that is driven from here: ./wear.js. */
  rules(wear) {
    this.wears = wear;
    const km = this.practice ? 0 : ((this.laps + 1) * this.L) / 1000;
    for (const c of this.cars) {
      if (c.wear) {
        c.wear.set(wear, km);
      }
    }
  }

  add(c) {
    const e = {
      /* (all there will ever be of it, from the start and in the one order: a
       * car that grew its fields one by one was a different thing to the
       * engine from the next, and everything read off twelve sorts of car
       * is slow and made anew) */
      id: '', name: '', spec: null, slot: 0, bot: null, player: false, guest: false, livery: 0, k: undefined, late: false,
      tyres: null, wear: null, ground: null, stand: null, col: 0, byHand: false, heatT: 0, still: 0, start: 0, finLap: 0, revs: 0, knockT: -9, inTow: false, isOff: false,
      offPlace: 0, offSpeed: 0, moved: false, seenBack: undefined, est: false, easy: false, stirred: -99,
      /* where it is on the lap, for everybody's eyes */
      s: 0, d: 0, speed: 0, on: true, lap: 0, dist: 0, place: 0, pace: c.bot ? c.bot.pace : 1,
      lapStart: 0, legs: 0, legT: 0, part: null, sector: 0, splits: [0, 0, 0], best: Infinity, last: 0, lapOk: true, warns: 0, penalty: 0, done: false, time: 0,
      off: 0, hits: 0, bumps: 0, wall: 0, walls: circuit().touch ? null : wallsOf(), hint: -1, model: null, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vz: 0, offT: 0, struck: -99, wrong: 0, free: 0, freeT: 0, backs: 0, told: false, slowAt: null,
      ...c,
    };
    /* when it went by each fifty metres of the race, the last 256 of them */
    e.mark = -1;
    e.marks = new Float32Array(256);
    e.at = { s: 0, d: 0, i: 0, j: 0, t: 0, at: -1 };
    this.cars.push(e);
    return e;
  }

  /* The place on the grid: two by two, staggered, the first on the side the
   * racing line is. */
  gridAt(slot) {
    const R = this.R;
    const s = R.startS - (this.rolls ? ROLL_FROM : 6) - slot * GRID_GAP;
    /* on a narrow road, each as far over as it goes */
    const w = Math.min(2.7, R.half[Math.floor((((s % R.length) + R.length) % R.length) / R.step) % R.n] - 1.25);
    return { s, d: slot % 2 ? -w : w };
  }

  toGrid(c) {
    const g = this.practice ? { s: this.R.startS - Math.min(160, this.L * 0.3), d: 0 } : this.gridAt(c.slot);
    this.placeCar(c, g.s, g.d, this.practice ? circuit().rolling || 38 : (this.rolls ? ROLL : 0));
    c.col = g.d;
    if (c.bot) {
      c.bot.away = 60 + (c.slot % 4) * 25;
      c.bot.row = g.d;
    }
    c.lap = 0;
    c.dist = wrap(((g.s % this.L) + this.L) % this.L - this.R.startS, this.L);
    c.start = c.dist;
  }

  placeCar(c, s, d, speed) {
    const R = this.R;
    if (c.bot) {
      c.bot.put(s, d, speed);
    } else if (c.model) {
      const i = Math.floor((((s % R.length) + R.length) % R.length) / R.step) % R.n;
      c.ground.forget(R.y[i]);
      c.model.reset({
        x: R.x[i] - R.hz[i] * d, z: R.z[i] + R.hx[i] * d, hx: R.hx[i], hz: R.hz[i], speed,
      });
    }
    c.hint = -1;
    this.read(c);
  }

  /* Where a car is, off its own numbers. */
  read(c) {
    const m = c.model;
    if (m) {
      c.x = m.x;
      c.y = m.y;
      c.z = m.z;
      c.hx = m.hx;
      c.hz = m.hz;
      c.vx = m.vx;
      c.vz = m.vz;
      c.speed = m.speed;
    }
    if (!nearest(c.x, c.z, c.hint, c.at) && !nearest(c.x, c.z, -1, c.at)) {
      return;
    }
    const far = (c.x - this.R.x[c.at.at]) * (c.x - this.R.x[c.at.at]) + (c.z - this.R.z[c.at.at]) * (c.z - this.R.z[c.at.at]);
    if (far > 1600) {
      c.hint = -1;
      nearest(c.x, c.z, -1, c.at);
    }
    c.hint = c.at.at;
    c.s = c.at.s;
    c.d = c.at.d;
  }

  say(kind, car, more) {
    this.events.push({ kind, car, t: this.clock, ...(more || {}) });
  }

  /* A step of everything, dt seconds of it, whatever dt is. `input` is the
   * player's, as the car model takes it. */
  step(dt, held) {
    const input = held || NOBODY;
    this.acc += Math.min(dt, 0.1);
    const h = CAR_STEP * 2;
    while (this.acc >= h) {
      this.acc -= h;
      this.tick(h, input);
    }
  }

  tick(h, input) {
    this.t += h;
    if (this.phase === 'grid') {
      const l = Math.max(0, Math.min(5, Math.floor(this.t - this.litAt)));
      if (l !== this.lights) {
        this.lights = l;
        this.say('light', null, { n: l });
      }
      this.clock = this.t - this.goAt;
      if (this.clock >= 0) {
        this.phase = 'race';
        this.lights = 0;
        this.say('go');
        this.apart();
        for (const c of this.cars) {
          if (c.byHand) {
            /* (their own gears again, in the one it is in) */
            c.byHand = false;
            c.model.auto = false;
          }
        }
      }
    } else {
      this.clock = this.practice ? this.t : this.t - this.goAt;
    }
    const held = this.phase === 'grid';
    this.thinkT -= h;
    const think = this.thinkT <= 0;
    if (think) {
      this.thinkT += 1 / 30;
      for (const c of this.cars) {
        /* how long it has been standing there, with a race going on */
        /* (one that has not gone when the lights did is seen for it at once:
         * the row behind is on it in two seconds) */
        c.still = !held && c.speed < 4 ? (c.still || 0) + (this.clock < 3 && !this.practice ? 1 / 12 : 1 / 30) : 0;
      }
    }
    for (let i = 0; i < this.cars.length; i += 1) {
      const c = this.cars[i];
      if (c.bot) {
        if (think) {
          c.bot.last = !this.practice && this.laps > 1 && c.lap >= this.laps;
          c.bot.think(1 / 30, c, this.cars);
          if (!held) {
            /* the rivals' tyres are the same tyres */
            c.tyres.step(1 / 30);
            c.wear.step(1 / 30);
          }
        }
        /* nobody has the same hands: a moment after the lights */
        const late = 0.16 + (1 - c.bot.who.start) * 0.32;
        if (held && this.rolls) {
          this.inRow(c, h);
        } else {
          c.bot.drive(h, held || (!this.practice && !this.rolls && this.clock < late));
        }
        if (c.bot.rescue) {
          c.bot.rescue = false;
          this.bringBack(c);
        }
      } else if (c.model) {
        c.model.tow = this.towFor(c);
        if (held && this.rolls) {
          this.inRow(c, h);
        } else if (held) {
          this.holdGrid(c, input, h);
        } else {
          const { aids } = c.model;
          const { tc } = aids;
          if (this.clock < SPIN && c.revs > EAGER && !this.practice) {
            aids.tc = 0;
            c.model.wheels[2].warm = SMOKE;
            c.model.wheels[3].warm = SMOKE;
          }
          c.model.step(h * 0.5, input);
          c.model.step(h * 0.5, input);
          aids.tc = tc;
          c.heatT -= h;
          if (c.heatT <= 0) {
            c.heatT += 1 / 60;
            c.tyres.step(1 / 60);
            c.wear.step(1 / 60);
          }
        }
      }
      if (held && c.model && !this.rolls) {
        this.stand(c);
      }
      if (c.model) {
        const hard = c.walls ? hitWalls(c.model, SIZE, c.walls) : circuit().touch(c.model);
        if (hard > 0) {
          if (!HIT.road) {
            c.wall = this.clock;
          }
          this.knock(c, null, hard);
        }
        this.lies(c, h);
      }
    }
    /* nobody leans on anybody before the lights are out: a friend who gets in
     * late, or whose page has not put them on their place yet, is no reason
     * to start facing the wrong way */
    for (let i = held ? this.cars.length : 0; i < this.cars.length; i += 1) {
      const a = this.cars[i];
      if (!a.on) {
        continue;
      }
      for (let j = i + 1; j < this.cars.length; j += 1) {
        const b = this.cars[j];
        if (!b.on || Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6) {
          continue;
        }
        if (a.free > 0 || b.free > 0) {
          this.inside(a, b);
          continue;
        }
        const hard = hitCars(this.bodyOf(a), this.bodyOf(b), SIZE);
        if (hard > 0) {
          this.knock(a, b, hard);
        }
      }
    }
    if (this.road) {
      /* a player's map has traffic of its own (../anywhere/race.js) */
      this.road(h);
    }
    for (let i = 0; i < this.cars.length; i += 1) {
      const c = this.cars[i];
      if (c.free > 0) {
        c.free -= h;
        c.freeT += h;
      }
      if (c.model || (c.moved && c.on)) {
        this.lapOf(c, h);
      }
    }
    this.rankT = (this.rankT || 0) - h;
    if (this.rankT <= 0) {
      this.rankT = 0.1;
      this.rank();
      this.company();
    }
  }

  /* Away, and two of them stood in the one place: nobody is thrown out of it,
   * they drive out through one another. */
  apart() {
    for (const a of this.cars) {
      for (const b of this.cars) {
        if (a !== b && a.on && b.on && Math.abs(a.x - b.x) < 4 && Math.abs(a.z - b.z) < 4 && Math.hypot(a.x - b.x, a.z - b.z) < 4) {
          a.free = 0.3;
          a.freeT = 0;
        }
      }
    }
  }

  /* Two in the same place, one of them just put back: it stays a car that can
   * be driven through till the other is out of it. */
  inside(a, b) {
    if (Math.abs(a.x - b.x) > 5 || Math.abs(a.z - b.z) > 5) {
      return;
    }
    if (a.free > 0 && a.freeT < FREE_MOST) {
      a.free = Math.max(a.free, 0.1);
    }
    if (b.free > 0 && b.freeT < FREE_MOST) {
      b.free = Math.max(b.free, 0.1);
    }
  }

  /* A car that has just been put down where cars are coming: for a moment
   * they go through it, on this page and, by the count of it, on others'. */
  letGo(c) {
    c.free = FREE;
    c.freeT = 0;
    c.backs += 1;
  }

  /* A tyre holds by slipping a little, so on a grid that is on a hill a car
   * with its brakes on goes down it by the centimetre. It stands where it was
   * put until the lights are out. */
  stand(c) {
    const m = c.model;
    m.x = c.x;
    m.z = c.z;
    m.vx = 0;
    m.vz = 0;
    m.yawRate = 0;
  }

  /* Up to a rolling start, everybody in their own of two columns and at the one
   * pace, the player as well: whoever drove that by hand would be into the one
   * in front, or late, before there was a race. The car is theirs at GO. */
  inRow(c, h) {
    const { R } = this;
    const m = c.model;
    const In = this.rowed || (this.rowed = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    });
    if (!m.auto) {
      m.auto = true;
      c.byHand = true;
    }
    const j = (c.at.i + Math.round(16 / R.step)) % R.n;
    const x = R.x[j] - R.hz[j] * c.col - m.x;
    const z = R.z[j] + R.hx[j] * c.col - m.z;
    /* (small angles, and this file has no trigonometry) */
    In.steer = Math.max(-0.5, Math.min(0.5, (3 * (z * m.hx - x * m.hz)) / Math.max(4, x * m.hx + z * m.hz)));
    In.throttle = Math.max(0, Math.min(0.8, 0.12 + (ROLL - m.speed) * 0.4));
    In.brake = m.speed > ROLL + 1 ? 0.2 : 0;
    m.step(h * 0.5, In);
    m.step(h * 0.5, In);
    if (c.bot) {
      c.bot.off = c.d - R.lineD[c.at.i];
      c.bot.want = c.bot.off;
    }
  }

  /* On the grid the brake is held for the player: what the right foot does
   * is rev it, and letting the clutch out early is not on offer. */
  holdGrid(c, input, h) {
    const hold = this.hold || (this.hold = {
      throttle: 0, brake: 1, steer: 0, hand: 0, clutch: 1, shift: 0,
    });
    const flat = input.throttle > FLAT && !c.easy;
    hold.throttle = flat ? input.throttle : revsFor(c.model, this.lights === 5 ? 1 : input.throttle * 2);
    /* how long the foot has been flat. Not for whoever has all the help */
    c.revs = flat ? (c.revs || 0) + h : 0;
    hold.steer = input.steer;
    c.model.step(h * 0.5, hold);
    c.model.step(h * 0.5, hold);
  }

  /* A car another page drives is as heavy as it is and does not move for
   * anybody here: its own page is told by our pose, as ours is by theirs. */
  bodyOf(c) {
    if (c.model) {
      return c.model;
    }
    if (!c.stand) {
      c.stand = {
        spec: {
          mass: 1e7, inertia: 1e7, inertiaP: 1e7, inertiaR: 1e7, cg: 0.39,
        },
        x: 0,
        y: 0,
        z: 0,
        hx: 1,
        hz: 0,
        vx: 0,
        vz: 0,
        yawRate: 0,
        push() {},
      };
    }
    const b = c.stand;
    b.x = c.x;
    b.y = c.y;
    b.z = c.z;
    b.vHeave = 0;
    b.vRoll = 0;
    b.vPitch = 0;
    b.yawRate = 0;
    b.hx = c.hx;
    b.hz = c.hz;
    b.vx = c.vx;
    b.vz = c.vz;
    return b;
  }

  /* The clock a room keeps, in seconds from its GO: a page that was slow to
   * start has its grid catch up. After GO nobody's car can be caught up, but
   * the time still went: a page that stood still for a while, or that draws
   * slower than its steps are allowed to make up, has it put on the race
   * clock. Without it a driver who looked at another window came home in
   * less time than it took, on their own page and nobody else's, and the
   * two pages had two different winners. */
  sync(clock) {
    if (this.phase === 'grid') {
      this.acc += Math.max(0, clock + this.goAt - this.t - this.acc);
    } else if (!this.practice && clock - this.clock > SLIP) {
      this.goAt = this.t - clock;
      this.clock = clock;
    }
  }

  /* Another page's car this frame: `p` { x, y, z, hx, hz, vx, vz, k, car,
   * name, back }, `back` a count that moves when it is put somewhere it did
   * not drive to. The first time, it is let in; one that arrives well after the
   * lights is on the road and not in the race. */
  guest(id, p) {
    let c = this.cars.find((e) => e.id === id && e.guest);
    const fresh = !c;
    if (!c) {
      c = this.add({
        id, name: p.name, spec: GT3_CARS[p.car] || GT3_CARS.shiden, slot: this.cars.length, guest: true, k: p.k, late: !this.practice && this.clock > 12,
      });
      this.order = null;
    }
    if (p.back !== undefined && c.seenBack !== undefined && p.back !== c.seenBack && this.phase === 'race') {
      this.letGo(c);
    }
    c.seenBack = p.back;
    c.k = p.k;
    c.x = p.x;
    c.y = p.y;
    c.z = p.z;
    c.hx = p.hx;
    c.hz = p.hz;
    c.vx = p.vx;
    c.vz = p.vz;
    c.speed = Math.hypot(p.vx, p.vz);
    c.moved = true;
    c.on = true;
    this.read(c);
    if (fresh || this.phase === 'grid') {
      c.dist = wrap(((c.s % this.L) + this.L) % this.L - this.R.startS, this.L);
      c.start = c.dist;
      /* and the marks it went by on the way to the grid are not this race's:
       * with them it was fifteen seconds up the road five seconds in */
      c.mark = Math.floor(c.dist / MARK);
    }
    return fresh;
  }

  /* They have gone: out of the car, or out of the room. */
  gone(id) {
    const c = this.cars.find((e) => e.id === id && e.guest);
    if (c && c.on) {
      c.on = false;
      c.speed = 0;
      this.say('gone', c);
    }
  }

  towFor(c) {
    let t = 1;
    for (const o of this.cars) {
      if (o === c || !o.on) {
        continue;
      }
      const g = wrap(o.s - c.s, this.L);
      if (g > 3 && g < TOW && Math.abs(o.d - c.d) < 1.7 && c.speed > 25) {
        t = Math.min(t, 1 - 0.3 * (1 - g / TOW));
      }
    }
    c.inTow = t < 1;
    return t;
  }

  knock(a, b, hard) {
    if (hard < 0.6) {
      return;
    }
    if (hard > 1) {
      a.struck = this.clock;
      if (b) {
        b.struck = this.clock;
      }
    }
    const last = a.knockT || -9;
    if (this.t - last < 0.12 && hard < 4) {
      return;
    }
    /* (a long lean on somebody is one, however often it is heard) */
    a.bumps += this.t - last > 1.2 ? 1 : 0;
    a.knockT = this.t;
    a.hits += 1;
    this.cross(a, b, hard);
    this.say('hit', a, {
      other: b, hard, x: HIT.x, y: HIT.y, z: HIT.z, scrape: HIT.scrape, push: HIT.push, nx: HIT.nx, nz: HIT.nz, road: HIT.road,
    });
  }

  /* PUT OUT BY IT. Whoever the player drove into raced on as if nothing had
   * been: anybody could be leant on, all race long, and come back to for more.
   * They have it in mind now for a while, each after their own nature
   * (Driver.sore): the bold want the place back and leave no door open, and
   * the rest would sooner have the player gone. */
  cross(a, b, hard) {
    const me = this.player;
    const o = a === me ? b : (b === me ? a : null);
    if (!me || hard < CROSS || !o || !o.bot || me.done || this.practice || this.phase !== 'race' || this.cars.some((c) => c.guest)) {
      return;
    }
    /* whose doing: into the back of them, or across the road at them */
    const g = wrap(o.s - me.s, this.L);
    const i = me.at.i;
    const j = o.at.i;
    const { R } = this;
    const come = ((me.vz * R.hx[i] - me.vx * R.hz[i]) - (o.vz * R.hx[j] - o.vx * R.hz[j])) * Math.sign(o.d - me.d);
    if (g > 2.5 ? me.speed > o.speed - 1 || o.speed < 1 : g > -2.5 && come > 1) {
      o.bot.sore = SORE;
      if (o.bot.bold) {
        o.stirred = Math.max(o.stirred, this.clock + SORE);
      }
    }
  }

  /* A car that went over is left where it ends for long enough to be seen,
   * and then it is put back; so is one still sliding down a hill on its roof
   * when everybody has seen enough of that. */
  lies(c, h) {
    /* and one that went over the wall is not coming back by itself */
    const T = c.model.tumble;
    const mid = !c.walls ? 0 : (T && T.on ? (c.walls(c.x, c.z, WHERE) ? WHERE.d : 0) : HIT.mid);
    c.outT = mid < -OUTSIDE ? (c.outT || 0) + h : 0;
    if (c.outT > OUT_MOST) {
      c.outT = 0;
      this.bringBack(c);
      return;
    }
    if (!T || !T.on) {
      c.overT = 0;
      c.liesT = 0;
      return;
    }
    c.overT = (c.overT || 0) + h;
    c.liesT = c.model.speed < 1.5 ? (c.liesT || 0) + h : 0;
    if (c.liesT > LIES || c.overT > OVER_MOST) {
      this.bringBack(c);
    }
  }

  /* Back on the road where it left it. Whoever is coming goes through it for
   * three seconds: a pack twenty metres behind has no way round. */
  bringBack(c) {
    const { i } = c.at;
    let d = this.R.lineD[i] * 0.6;
    if (c.bot) {
      /* and beside one that is standing there, not through the middle of it */
      const most = this.R.half[i] - 1.05;
      for (const o of this.cars) {
        const g = o === c || !o.on || o.speed > 2 ? 0 : wrap(o.s - c.s, this.L);
        if (g > 0 && g < 26 && Math.abs(o.d - d) < 2.6) {
          d = Math.max(-most, Math.min(most, o.d + (o.d > 0 ? -3 : 3)));
        }
      }
    }
    this.placeCar(c, c.s, d, 14);
    this.letGo(c);
    this.say('back', c);
  }

  /* Practice, from the run up to the line again: an out lap, so nothing of
   * the lap that was left counts, and the clock starts at the line. Or from
   * wherever `s` says, `v` fast. */
  outLap(c, s = this.R.startS - 160, d = 0, v = 38) {
    this.placeCar(c, s, d, v);
    if (c.wear) {
      c.wear.reset();
    }
    c.lap = 0;
    c.dist = wrap(((s % this.L) + this.L) % this.L - this.R.startS, this.L);
    c.dist -= c.dist > 0 ? this.L : 0;
    c.mark = Math.floor(c.dist / MARK);
    c.sector = 0;
    c.lapOk = false;
    c.isOff = false;
    c.offT = 0;
    c.lapStart = this.clock;
    this.say('back', c);
  }

  lapOf(c, h) {
    const { L, R } = this;
    const was = c.dist;
    const s0 = c.s;
    if (c.model) {
      this.read(c);
    }
    const from = ((c.s - R.startS) % L + L) % L;
    /* how far since the start, the laps in it: whichever is near to before */
    let d = Math.round((was - from) / L) * L + from;
    /* (not for a car another page drives: that is told where it is as often
     * as the room can, and one not heard of for a second has come further.
     * Held to this it stayed where it was last seen till it came round
     * again, and a lap of it was never counted) */
    if (c.model && Math.abs(d - was) > 60) {
      d = was + wrap(c.s - s0, L);
    }
    c.dist = d;
    const mark = Math.floor(d / MARK);
    while (c.mark < mark && !c.done) {
      c.mark += 1;
      c.marks[c.mark & 255] = this.clock;
    }
    if (c.done) {
      return;
    }
    const lapNow = Math.floor(d / L);
    const into = d - lapNow * L;

    /* off the road with all four wheels */
    const half = Math.abs(c.d);
    const kerb = R.kerb[c.d < 0 ? 0 : 1][c.at.i];
    const came = R.came ? R.came[c.d < 0 ? 0 : 1][c.at.i] : 0;
    const out = half - 0.84 > R.half[c.at.i] + came + kerb + 0.1;
    if (out) {
      c.offT += h;
      if (c.offT > 0.12 && !c.isOff) {
        c.isOff = true;
        const lost = c.lapOk && c.lap > 0;
        if (lost) {
          c.lapOk = false;
        }
        c.offPlace = c.place;
        c.offSpeed = c.speed;
        this.say('off', c, { lost });
      }
    } else if (c.isOff) {
      c.isOff = false;
      /* (nobody who was knocked off, or had the wall while they were there,
       * was cutting anything: the knock took the speed before the grass did) */
      const shoved = this.clock - c.struck < c.offT + 1.5;
      c.offT = 0;
      /* cut it and kept the speed: that is what is being warned about */
      if (!this.practice && !shoved && c.speed > 24 && (c.speed > c.offSpeed * 0.93 || c.place < c.offPlace)) {
        c.warns += 1;
        this.say('warn', c, { n: c.warns });
        if (c.warns % 3 === 0) {
          c.penalty += 5;
          this.say('penalty', c, { s: 5 });
        }
      }
    } else {
      c.offT = 0;
    }

    const m = c.model;
    if (m && c.player) {
      const face = m.hx * R.hx[c.at.i] + m.hz * R.hz[c.at.i];
      c.wrong = face < -0.3 && c.speed > 3 && (m.vx * R.hx[c.at.i] + m.vz * R.hz[c.at.i]) < 0 ? c.wrong + h : 0;
    }

    const tNow = this.clock;
    /* the sector lines, then the line itself */
    if (c.lap > 0) {
      while (c.sector < 2 && into >= SECTORS[c.sector] * L && lapNow === c.lap - 1) {
        c.splits[c.sector] = tNow - c.lapStart;
        this.say('sector', c, { n: c.sector, time: c.splits[c.sector] });
        c.sector += 1;
      }
    }
    if (this.match && c.dist >= c.legs * this.leg) {
      c.legs += 1;
      if (c.legs > 1) {
        this.settle(c, c.legs - 1, tNow - c.legT);
      }
      c.legT = tNow;
    }
    if (lapNow >= c.lap) {
      /* over the line; what is left of the step after it is taken off */
      const over = Math.max(0, into) / Math.max(5, c.speed);
      /* (a car another page drives may have been over it since before it was
       * last heard of, and its own page has the time it was) */
      const at = tNow - Math.min(c.model || !c.lap ? h : LATE, over);
      if (c.lap > 0) {
        c.last = at - c.lapStart;
        c.splits[2] = c.last;
        const ok = c.lapOk && c.sector >= 2;
        const pb = ok && c.last < c.best;
        if (pb) {
          c.best = c.last;
        }
        const fast = ok && (!this.fastest || c.last < this.fastest.time);
        if (fast) {
          this.fastest = { car: c, time: c.last };
        }
        this.say('lap', c, {
          n: c.lap, time: c.last, ok, pb, fast, splits: [c.splits[0], c.splits[1]],
        });
      } else {
        this.say('away', c);
      }
      c.lap = lapNow + 1;
      c.lapStart = at;
      c.sector = 0;
      c.lapOk = true;
      if (!this.practice && !c.late && (c.lap > this.laps || (this.winner && c.lap > 1))) {
        c.done = true;
        c.time = this.you === undefined ? at : Math.round(at / TICK) * TICK;
        c.finLap = c.lap - 1;
        if (!this.winner) {
          this.winner = c;
        }
        this.say('finish', c, { time: at });
      }
    }
  }

  /*
   * WHAT ANOTHER PAGE SAYS of a finish it has timed itself: `n` laps in
   * `time` seconds with `penalty` on it. This page saw the car over the line
   * by a tenth of a second or a quarter, off where the wire had it; the page
   * that drove it knows. So everybody's table has everybody's own time in it,
   * and there is one order and one winner.
   */
  told(id, n, time, penalty) {
    const c = this.cars.find((e) => e.guest && e.id === id);
    if (!c || c.late || this.practice || this.phase === 'grid') {
      return;
    }
    const first = !c.done;
    /* word of it is often here before the car is seen over the line, and then
     * its last lap was never counted: the table had none beside its name */
    const lap = time - c.lapStart;
    if (first && c.lap === n && n > 0 && c.lapOk && c.sector >= 2 && lap > 0) {
      c.last = lap;
      c.best = Math.min(c.best, lap);
      if (!this.fastest || lap < this.fastest.time) {
        this.fastest = { car: c, time: lap };
      }
    }
    c.told = true;
    c.done = true;
    c.finLap = n;
    c.time = time;
    c.penalty = penalty;
    if (!this.winner) {
      this.winner = c;
    }
    if (first) {
      this.say('finish', c, { time });
    }
    this.rank();
  }

  /* The ones still out, run home in their absence: the lap each is on, at the
   * pace it has, and not the laps the winner did. */
  runHome() {
    const { L } = this;
    for (const c of this.cars) {
      if (c.done || c.late || !c.on) {
        continue;
      }
      const n = this.winner ? Math.max(1, Math.min(this.laps, c.lap)) : this.laps;
      const v = c.bot && !c.player ? L / (speedsFor(c.spec, 1).time / Math.max(0.6, c.pace)) : 40;
      c.time = this.clock + Math.max(0, n * L - c.dist) / v;
      c.est = true;
      c.finLap = n;
    }
    return this.rank();
  }

  /* Who is where: the finished by the laps they did and the time they did
   * them in, their penalties on it, then the rest by how far they have come.
   * Level to the last figure, it is the lower number in the room. */
  rank() {
    const list = this.order || (this.order = this.cars.slice());
    list.sort((a, b) => {
      const home = Boolean(a.done || a.est);
      if (home && (b.done || b.est)) {
        const t = (a.time + a.penalty) - (b.time + b.penalty);
        return b.finLap - a.finLap || (Math.abs(t) < TICK / 2 && this.you !== undefined ? this.no(a) - this.no(b) : t);
      }
      if (home !== Boolean(b.done || b.est)) {
        /* (one still out who is on a later lap than the one home did will
         * have done more of them: home a lap down is not in front of them) */
        const h = home ? a : b;
        const o = home ? b : a;
        const more = o.on && !o.late && Math.min(this.laps, o.lap) > h.finLap;
        return home !== more ? -1 : 1;
      }
      const x = !a.on || Boolean(a.late);
      if (x !== (!b.on || Boolean(b.late))) {
        return x ? 1 : -1;
      }
      return b.dist - a.dist;
    });
    for (let i = 0; i < list.length; i += 1) {
      const c = list[i];
      if (c.place && c.place !== i + 1 && this.phase === 'race' && !c.done) {
        this.say('place', c, { from: c.place, to: i + 1 });
        /* and where the player does that is noted (./driver.js), though not
         * among friends, where it would be one of them that is watched */
        const q = c.player && c.place > i + 1 ? list[i + 1] : null;
        if (q && q.bot && q.on && c.lap > 0 && Math.abs(c.dist - q.dist) < 15 && !this.cars.some((e) => e.guest)) {
          q.stirred = this.clock + STIRS;
          const at = bendOf(q.s);
          if (at) {
            this.known.stung.set(at.s0, (this.known.stung.get(at.s0) || 0) + 1);
          }
        }
      }
      c.place = i + 1;
    }
    return list;
  }

  /*
   * SOMEBODY TO RACE. Every rival has better minutes and worse ones, FORM
   * either side of what they are worth, and when those come was the luck of
   * the draw. Spread out by what each is worth, a field of beginners is a
   * second and a half apart a lap, and whoever drove in the middle of it had
   * an empty road: nobody within forty metres in front for more than half of
   * the race. So the few nearest to the one person in it have their worse
   * minutes when they are getting away from them and their better ones when
   * they are being left. Nobody is any quicker or slower than their own best
   * and worst, it takes them seconds to come round to it, and close up there
   * is none of it: whoever is caught is raced. But for one: somebody who has
   * just been gone by wants the place back, and for STIRS seconds the one
   * right behind has the best minutes they have got. Without that a place won
   * was won for good: an even driver took three of them off the field after
   * the first lap and one in two races was taken back.
   */
  company() {
    const me = this.player;
    if (!me || this.practice || this.phase !== 'race') {
      return;
    }
    /* (among friends it is nobody's race more than anybody's) */
    const ours = !me.done && !this.cars.some((c) => c.guest);
    const at = this.order.indexOf(me);
    for (let i = 0; i < this.order.length; i += 1) {
      const c = this.order[i];
      if (c.bot && c !== me) {
        const n = Math.abs(i - at) - 1;
        const gap = Math.abs(c.dist - me.dist) / Math.max(18, me.speed);
        const far = (gap - (i < at ? NEAR_AHEAD : NEAR_BEHIND)) / COMES;
        c.bot.keep = ours && n < KEEPS.length ? KEEPS[n] * Math.max(0, Math.min(1, far)) * (i < at ? -1 : 1) : 0;
        if (ours && i === at + 1 && c.stirred > this.clock) {
          c.bot.keep = Math.max(c.bot.keep, SPIRIT + (1 - SPIRIT) * c.bot.wits);
        }
      }
    }
  }

  /*
   * MATCH ME, WHILE IT IS ON. Off the last race the next one is right, but the
   * first is a guess, and in a long one whoever had the place by lap three
   * drove the other seven alone: ten minutes with nobody nearer than nine
   * seconds. So for every LEG of the road but the first, where it is all queues,
   * the player's time over it is put beside the rivals'. Quicker than the best
   * of them, they all find what is missing, and the best is as quick as the
   * player; slower than the last few, they give it. Anywhere between is a race,
   * and nothing is done. And with seconds of empty road behind a leader, or in
   * front of the last, it is a shade more than that for as long as it is empty,
   * or a lead of seven seconds was seven seconds to the flag. It is what
   * they are worth that changes, over some seconds, as another step of How
   * quick would have, and never where they are.
   */
  settle(c, on, took) {
    const me = this.player;
    c.part = { n: on, t: took };
    if (!me || on < 2 || !me.part || me.part.n <= this.settledOn || me.done) {
      return;
    }
    const { n, t } = me.part;
    const times = [];
    let near = 1e9;
    let of = 0;
    for (const q of this.cars) {
      if (q.bot && q !== me && q.on) {
        of += 1;
        near = Math.min(near, Math.abs(q.dist - me.dist));
        if (q.part && q.part.n === n) {
          times.push(q.part.t);
        }
      }
    }
    const had = times.length;
    if (n < 2 || had < Math.min(3, of) || !of) {
      return;
    }
    /* (the first three to come are the quick ones) */
    times.sort((a, b) => a - b);
    const best = times[0];
    near /= this.leg / t;
    /* (as quick as the last of them is still nobody to race for whoever has
     * been left by them: as quick as the third from there is) */
    const last = times[near > ALONE[0] ? Math.max(0, had - 3) : had - 1];
    /* (what they are worth, without the shade there is on it) */
    const quick = 1 - (t * (1 + this.hunt)) / best;
    const slow = (t * (1 + this.hunt)) / last - 1;
    /* (a spin, or a while in the gravel, is no pace. Over the road's edge is
     * somebody's all the same: who does it every lap won alone every time) */
    if (slow > 0.2) {
      this.settledOn = n;
      return;
    }
    let by = 0;
    if (quick > 0.002) {
      by = -Math.min(FINDS, quick);
    } else if (this.settled < 0 && quick < -0.004 && (this.order[0].dist - me.dist) / this.leg * t > GONE) {
      /* they have been made too quick, and one is getting away: nobody is to
       * lose by driving well */
      by = Math.min(GIVES, -quick, -this.settled);
    } else if (had === of && slow > 0.002) {
      by = Math.min(GIVES, slow);
    } else if (had < of) {
      return;
    }
    this.settledOn = n;
    const at = this.order.filter((q) => q.on).indexOf(me);
    const shade = HUNT * Math.max(0, Math.min(1, (near - ALONE[0]) / (ALONE[1] - ALONE[0])));
    const hunt = at === 0 ? -shade : (at === of ? shade : 0);
    const to = Math.max(MOST[0], Math.min(MOST[1], this.settled + by));
    if (Math.abs(to + hunt - this.settled - this.hunt) < 1e-3) {
      return;
    }
    this.settled = to;
    this.hunt = hunt;
    /* those who are part of the way over this one already do it at two paces */
    this.settledOn = Math.max(n, ...this.cars.map((q) => (q.on && (q.bot || q === me) ? q.legs : 0)));
    for (const q of this.cars) {
      if (q.bot && q !== me) {
        q.bot.paceTo = Math.min(1, paceFor(this.R.id, q.worth * (1 + to + hunt)));
        q.pace = q.bot.paceTo;
      }
    }
  }

  /* How far a car got, metres: one that is home did no more than its laps,
   * however often it has rolled round since. */
  went(c) {
    return c.done ? c.finLap * this.L : c.dist;
  }

  /* How far `b` is behind `a`, seconds, and what it was on the line for two
   * who are home; ahead is less than none. As it is timed at a track: when
   * each went by the same place, which is the last
   * one the one behind has got to. And how long since the one in front was at
   * the next one, for as long as the one behind has not come to it: a car that
   * stands there went by its last before those who have since gone by it, and
   * was told they were behind. */
  gapOf(a, b) {
    if (a.done && b.done && a.finLap === b.finLap) {
      return b.time - a.time;
    }
    const m = Math.min(a.mark, b.mark);
    if (m < 0 || Math.max(a.mark, b.mark) - m > 255) {
      return (this.went(a) - this.went(b)) / 40;
    }
    const far = this.went(b) > this.went(a);
    const front = far ? b : a;
    let g = (far ? a : b).marks[m & 255] - front.marks[m & 255];
    if (front.mark > m) {
      g = Math.max(g, this.clock - front.marks[(m + 1) & 255]);
    }
    g = Math.max(0, g);
    return far ? -g : g;
  }

  /* What a car is called in a room: this page's own by who this page is. */
  no(c) {
    return c.player ? this.you : c.id;
  }

  finished() {
    return !this.practice && this.cars.every((c) => c.done || !c.on || c.late);
  }

  /* Whether a car is what a yellow flag is for: stopped, for a second and
   * more, or facing the wrong way, on the road or beside it. */
  stands(o) {
    const { R } = this;
    const e = o.at.i;
    if (o.speed >= 7) {
      o.slowAt = null;
    } else if (o.slowAt === null || o.slowAt > this.clock) {
      o.slowAt = this.clock;
    }
    const along = o.hx * R.hx[e] + o.hz * R.hz[e];
    return (along < 0.2 || (o.slowAt !== null && this.clock - o.slowAt > 1.2)) && Math.abs(o.d) < R.half[e] + 2.5;
  }

  /*
   * THE LIGHT PANELS by the road (src/maps/gtring/panels.js): what the one at
   * `s` shows. Yellow for a car standing anywhere in the PAST metres after it,
   * blue for whoever is at the wheel and has to let somebody by, green at the
   * off and for a while when a yellow is over. `lit` is when it was last
   * yellow, and is kept by whoever asks. Asked ten times a second.
   */
  panelFor(s, troubles, flag, lit) {
    const { L } = this;
    for (const at of troubles) {
      const g = wrap(at - s, L);
      if (g > -8 && g < PAST) {
        return this.clock % 0.8 < 0.45 ? 'yellow' : 'off';
      }
    }
    if (this.clock < 3.5 || (lit !== null && this.clock - lit < 4)) {
      return 'green';
    }
    if (flag === 'blue') {
      const g = wrap(s - this.player.s, L);
      return g > -10 && g < 240 && this.clock % 0.8 < 0.45 ? 'blue' : 'off';
    }
    return 'off';
  }

  /* and where they are standing now, metres round the lap */
  troubles(out) {
    out.length = 0;
    if (this.phase === 'race' && !this.practice && this.clock > 8) {
      for (const o of this.cars) {
        if (o.on && !o.late && !o.done && !(o.free > 0) && this.stands(o)) {
          out.push(o.s);
        }
      }
    }
    return out;
  }

  /*
   * THE FLAGS, for whoever is at the wheel: 'blue' when somebody a lap ahead
   * is close behind and wants by (nobody who is home does), 'yellow' when a car is stopped or facing the
   * wrong way on the road ahead, or nothing. Asked ten times a second. (Stopped
   * is for a second and more: twelve cars into a hairpin on the first lap are
   * as slow for a moment, one after another, and that is no yellow flag.)
   */
  flagFor(c) {
    if (this.practice || this.phase !== 'race' || c.done || !(this.clock > 8)) {
      return '';
    }
    const { L } = this;
    let blue = false;
    for (let i = 0; i < this.cars.length; i += 1) {
      const o = this.cars[i];
      if (o === c || !o.on || o.late || o.free > 0) {
        continue;
      }
      const g = wrap(o.s - c.s, L);
      if (g > 4 && g < 60 + c.speed * 3) {
        if (this.stands(o)) {
          return 'yellow';
        }
      } else if (g < 0 && g > -55 && !o.done && o.dist - c.dist > L * 0.5 && o.speed > c.speed - 6) {
        blue = true;
      }
    }
    return blue ? 'blue' : '';
  }
}
