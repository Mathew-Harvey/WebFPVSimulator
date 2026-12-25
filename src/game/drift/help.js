/*
 * help.js: Assisted, the help a drift car gives somebody new to it. A slide is
 * the hardest thing there is to learn in a car, and a key is all or nothing,
 * so on plain hands a first run is a wall or a spin.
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
 *
 * The other seat has a driver in it: a Rookie of ./bot.js, who knows the road.
 * What the hands ask for is still what happens, and what they leave out is
 * filled in:
 *
 *   the gas held is the gas they would give, and the brake where a bend wants
 *   it; let go of, the car slows like any other;
 *   steering into a bend is the slide: thrown in, held and brought back by
 *   them for as long as it is asked for;
 *   steering nowhere follows the road, gripping, for few points;
 *   steering where there is no slide to be had is where on the road the car
 *   goes, as far as its edge. It was the driver's own, all of it in three
 *   seconds, and whoever turned in early for a bend, as they are told to, was
 *   let go of and in the wall. A free drive has it so still (`free`): there a
 *   doughnut on the straight is a thing to want.
 *
 * It asks for a Rookie's angle, about half of what the judges want, so the
 * Angle marks are for whoever turns it off.
 *
 * ON A REAL WHEEL too, which it was picked for and did nothing on: somebody new
 * to one spun four times on a road the same hands got round on a pad. All the
 * help makes the rim an arcade cabinet's (CABINET): how far it is turned is what
 * is asked for, and the front wheels are the help's. Halfway leaves the rim
 * bolted to the front wheels, as Manual has it, and works the pedals beside the
 * driver's feet.
 *
 * IN A CHASE the other seat has somebody to chase: it is given the car ahead
 * as a bot is (`lead` in ./bot.js), and drives up to that car's own pace, or
 * nobody on Assisted could have stayed with the slowest rival there is.
 *
 * HALFWAY, half(), is the step from all of that to none of it, which was a
 * fall from forty marks to nothing. The angle and the line are the driver's.
 * It brakes for a bend that is being gone into far too fast, and when the car
 * is on its way round it takes the gas off and winds the wheels against it.
 * A car that is not sliding and is on its way off the road is steered back on.
 */

import { DriftBot, HELPER, planOf } from './bot.js';
import { at } from './course.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* how far ahead a car running wide is seen, s, and how near the edge, m */
const RUN = 0.5;
const EDGE = 0.6;
/* how long a bend stays asked for after a key is let up, s: keys are tapped */
const LINGER = 0.55;
/* how long the other way is pressed in a slide before it is meant, s */
const OTHER = 0.5;
/* IN A SLIDE WHOSE BEND GOES ON the other way is what everybody does, looking at
 * where the nose points: it was the end of the slide half way round. It is a
 * shallower one now, by TRIM of it, till it has been held for ENDS, s. SLID is
 * how far round is a slide, rad, and ONWARD how far ahead the bend has to go on, s */
const TRIM = 0.45;
const ENDS = 1.5;
const SLID = 0.2;
const ONWARD = 0.6;
/* on a road that asks for nothing, what steering is worth beside the help's,
 * and what it takes off it */
const GIVE = 0.1;
const PULL = 0.2;
/* and with no bend for OPEN s, m of road to spare on that side and all of the
 * car's grip in hand, it is worth YOURS: a key held down a straight moved the car
 * half a metre in a second, and somebody steering for something painted there
 * had gone by it before they were across */
const OPEN = 0.9;
const YOURS = 0.42;
/* on a drive that nobody marks, how long the other way is held before it is
 * all the driver's, s */
const OWN = 3;
/* on one that is, steering is where on the road the car is: how near its edge
 * a whole stick puts it, m, and how quickly it is meant, m/s */
const KERB = 2;
const ASIDE = 6;
/* how much further round than a Rookie a whole stick hangs it out, a share, how
 * much of the stick is only a slide, and how fast what was once asked for goes
 * again, a second: somebody new taps, and looks, and taps */
const FULLER = 0.25;
const ASKS = 0.1;
const EASES = 0.15;
/* THAT IS WHERE THERE IS SOMEWHERE TO GO. The further round, the wider it runs,
 * and with a wall close behind the road's outside edge a heavy car leaned on it
 * lap after lap: there it is shallower by WALLED, however hard it is asked for,
 * and all of it with ROOMY more metres between edge and wall than the CLOSE
 * there are at the tightest. How far ahead that is looked for, m */
const WALLED = 0.16;
const CLOSE = 3.4;
const ROOMY = 3;
const AHEAD = 45;
/* and in a chase, where the slide it starts from is as deep as the car ahead's */
const CHASED = [0.5, 0.9];
/* how much of the gas is held back with wheels off the road and no slide on */
const OVERRUN = 0.7;
/* Halfway: how much too fast for the bend is left to the driver before the gas
 * is eased and before it is braked for, m/s; and the angle at which a slide
 * that is still going round is a spin, rad */
const EASY = 0;
const HOT = 0.6;
const GOING = 0.98;
/* what a bend is slid at down the middle of the road, and what is braked for
 * it, m/s2: a judge pays for no more than the first, and who has no line yet
 * cannot use the room a quicker one needs */
const MIDDLE = 7;
const BRAKES = 5;
/* how far ahead a car running wide is seen, s, and further ahead on Halfway,
 * how much of the road's edge it is kept off, m, and how much further round
 * going wide hangs it out, and less cutting in, rad */
const SOON = 0.6;
const LATER = 1;
const ROOM = 2.6;
const MORE = 0.3;
const LESS = 0.35;
/* Halfway: how far round is not a slide yet, rad */
const GRIPS = 0.4;
/* Halfway on a real wheel (catches): how much of the way to where the car is
 * going the front wheels are taken for the hands, how much of its coming round
 * is steered against, s, and how far they are turned back on to the road, rad */
const CATCH = 0.45;
const CALMS = 0.2;
const BRINGS = 0.7;
/* with all of the help, how far inside the road's edge going over it is seen, m,
 * and how much brake that is worth; and going out over it by as much again, how
 * far round is not much of a slide yet, rad */
const VERGE = 1.2;
const LATE = 0.36;
const SAVES = 0.3;
/* how long a bend is asked for before it is thrown in for them, s, and how
 * long the lever is pulled */
const ASKED = 0.22;
const PULLED = 0.5;

/* THE LEVER AND THE STICK, wherever it is done: how far round it is hung, rad;
 * how much of that it has come when the lever is let go for it, and how far
 * round is enough to leave a bend's to the other seat; how long it is given to,
 * s; and how long letting go of the stick may be a finger slipping, s */
const FLING = 0.67;
const COMES = 0.7;
const ENOUGH = 0.55;
const THROWN = 0.7;
const SLIPS = 0.12;
/* swung from side to side: how far round it has to be to be swung back, and how
 * far round each is, rad */
const SWINGS = 0.2;
const SWAY = 0.62;
/* when it is brought home: how near the edge of the road is the edge, m, how
 * long that takes, s, and what more of the road it wants for how fast the road
 * is going by sideways and for how far round it is; how soon the road goes the
 * other way, s, and what is a road that does, m/s2 */
const BRINK = 0.45;
const TAKES = 0.72;
const HURRY = 0.013;
const ROUND = 0.95;
const TILL = 1;
const TURNS = 4.4;
const EARLY = 1.5;
/* a slide begun before its bend is the other seat's once the bend will be there
 * to meet it: how far ahead that is looked at, s, and what a slide turns in by,
 * m/s2 */
const MEETS = 1.5;
const INWARD = 7;
/* and how: how far over the other way, rad, and on how much brake */
const OVER = 0.26;
const DRAGS = 0.3;
/* how far ahead the room there is is shared out, s */
const SHARED = 1.44;

/*
 * What a whole key, or a thumb on glass, means to a wheel with this beside it:
 * less at speed, and less the further round the tail already is. What the hands
 * ask for is asked for through this; a driver without the help holds an angle
 * instead (./hold.js).
 */
export function eased(car, ask) {
  const out = ask > 0 ? -car.slip : car.slip;
  return ask * (1 - 0.3 * clamp((car.speed - 14) / 26, 0, 1)) * (1 - 0.6 * clamp((out - 0.5) / 0.4, 0, 1));
}

/*
 * A real wheel asks for all there is this far round from straight, rad, with
 * help: half of what a cabinet's turns, lock to lock. A car's own two and a half
 * turns are for whoever has to find the angle themselves.
 */
export const CABINET = (135 * Math.PI) / 180;
export const rimAsks = (angle) => clamp(angle / CABINET, -1, 1);

/*
 * What such a rim gives back: home to the middle, more of it the faster the
 * road goes by and less with the tail out, N m, and `k` how that changes, N m
 * a radian. A third of what the car's own has at its heaviest: these hands are
 * asking and not holding. The front tyres are the help's to feel.
 */
const SPRING = [1.2, 1.6];
const SPRING_MOST = 3.2;
const pull = { nm: 0, k: 0 };
export function cabinetPull(angle, speed, slip) {
  const k = -(SPRING[0] + SPRING[1] * Math.min(1, speed / 22)) * (1 - 0.35 * clamp((Math.abs(slip) - 0.1) / 0.4, 0, 1));
  const nm = k * angle;
  pull.nm = clamp(nm, -SPRING_MOST, SPRING_MOST);
  pull.k = nm === pull.nm ? k : 0;
  return pull;
}

/* Where the rim's stop is, degrees from straight, on its way to where it should
 * be: help turned on in a bend, with the rim half a turn over, would have the
 * stop come up under the driver's hands all at once. `dt` in ms. */
export function stopAt(at, to, dt) {
  return at === undefined ? to : at + clamp(to - at, -0.4 * dt, 0.4 * dt);
}

export class Help {
  constructor(C) {
    this.C = C;
    this.w = {};
    this.plan = planOf(C, HELPER);
    this.bot = new DriftBot(C, this.plan, 1);
    this.behind = null;
    this.after = null;
    /* a drive that nobody marks */
    this.free = false;
    this.reset();
  }

  reset() {
    this.bot.reset();
    /* which way was asked for last, and how long ago */
    this.dir = 0;
    this.since = 9;
    this.other = 0;
    this.own = 0;
    /* Halfway: how long a bend has been asked for with nothing come of it, what
     * is left of a pull on the lever, and until the next */
    this.asked = 0;
    this.pulled = 0;
    this.rest = 0;
    /* a slide of the driver's own: which way it is hung out, for how long, and
     * how long the stick has been let go; and whether
     * the lever has been down since the last */
    this.flung = 0;
    this.flungT = 0;
    this.loose = 0;
    this.ready = true;
    this.deep = 0;
    this.trim = 0;
    this.home = false;
    this.sways = false;
    this.spent = false;
    this.lent = 0;
    /* what the car was last given, for the page and the checks */
    this.out = { throttle: 0, brake: 0, steer: 0, hand: 0, rim: null };
  }

  /* The car ahead is a rival of this plan: null for a run on its own. */
  chase(plan) {
    const H = this.bot.plan.skill;
    if (!plan) {
      this.bot.plan = this.plan;
    } else if (this.behind !== plan) {
      this.behind = plan;
      this.after = planOf(this.C, {
        ...H, angle: clamp(plan.skill.angle, 0.46, 0.72), least: 0, pace: Math.min(0.95, plan.skill.pace + 0.15), top: plan.skill.top + 7, gap: 1.6, wander: 0.2,
      });
    }
    if (plan) {
      this.bot.plan = this.after;
    }
  }

  /* How much of FULLER a slide may be hung out by at each metre of the road, 0 to
   * 1, by the room outside the bend from there on. */
  fuller() {
    if (!this.more) {
      const { C } = this;
      const { n } = C;
      const far = Math.round(AHEAD / C.ds);
      this.more = new Float32Array(n).fill(1);
      for (let i = 0; C.roomL && i < n; i += 1) {
        let out = 99;
        for (let q = 0; q <= far; q += 1) {
          const j = C.wrap(i + q);
          if (Math.abs(C.k[j]) > 0.004) {
            out = Math.min(out, C.k[j] > 0 ? C.roomL[j] : C.roomR[j]);
          }
        }
        this.more[i] = clamp((out - C.half - CLOSE) / ROOMY, 0, 1);
      }
    }
    return this.more;
  }

  /* The speed each metre of the road can be slid at down the middle of it. */
  safe() {
    if (!this.speeds) {
      const { C } = this;
      const { n, ds } = C;
      const w = Math.max(1, Math.round(5 / ds));
      const v = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        let k = 0;
        for (let q = -w; q <= w; q += 1) {
          k += C.k[C.wrap(i + q)] / (2 * w + 1);
        }
        const bank = C.lean ? Math.max(0, 9.81 * C.lean[i] * Math.sign(k)) * 0.8 : 0;
        v[i] = Math.min(40, Math.sqrt((MIDDLE - clamp(4.5 - C.half, 0, 1) + bank) / Math.max(0.001, Math.abs(k))));
      }
      for (let q = (C.closed ? 2 : 1) * n - 2; q >= 0; q -= 1) {
        const i = q % n;
        const slow = Math.max(1.5, BRAKES + (C.rise ? 9.81 * C.rise[i] : 0));
        v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * slow * ds));
      }
      this.speeds = v;
    }
    return this.speeds;
  }

  /* `ask` is what the hands ask for, `hold` what holds an angle for them
   * (./hold.js) and `whole` that they are keys. */
  half(dt, car, ask, hold, whole) {
    const { bot, C, out } = this;
    const speed = this.safe();
    const bend = bot.bendAt(car);
    const { on } = bot;
    const v = car.speed;
    const ahead = C.wrap(Math.round((on.s + v * 0.35) / C.ds));
    const w = at(C, on.s, 0, this.w);
    const along = car.vx * w.hx + car.vz * w.hz;
    const over = along > 0 ? v - speed[ahead] : 0;
    const a = Math.abs(car.slip);
    const angle = -car.slip * bend;
    /* where it is going to be, how far past the last of the road */
    const to = on.d + (-car.vx * w.hz + car.vz * w.hx) * LATER;
    const past = clamp((Math.abs(to) - C.half + ROOM) / ROOM, 0, 1) * (v > 7 ? 1 : 0);
    const wide = -Math.sign(to) * bend > 0;
    const lane = bend && a > 0.15 ? bend * past * (wide ? MORE : -LESS) : 0;
    /* the other way, in a bend that goes on and is not being cut across, is
     * less of it and not the end of it (TRIM in ./hold.js) */
    const next = bot.plan.want[C.wrap(Math.round((on.s + 4 + v * 0.5) / C.ds))];
    const stays = bend !== 0 && next * bend > 0.1 && to * bend < C.half * 0.2;
    /* running wide, the other way would only send it wider: not listened to
     * until it is back on the road, for a nose that looks too far round is what
     * somebody new steers away from, and here it is what is saving them */
    const hands = wide && past > 0.3 && ask.steer * bend < 0 ? { ...ask, steer: 0 } : ask;
    const steer = hold.step(dt, car, hands, whole, stays ? bend : 0, lane);
    /* not sliding, and on its way off the road: it is steered back on. Slower
     * was not enough. Somebody new holds the key down until the nose looks
     * right, and by then it was in the wall, on a straight as often as not */
    const back = this.free ? 0 : past * clamp((GRIPS - a) / 0.2, 0, 1);
    out.steer = steer + (-Math.sign(to) - steer) * back;
    out.hand = ask.hand;
    /* HELD INTO A BEND AND NOT COMING ROUND, it is thrown in for them: a car
     * that is only steered at a bend this fast goes straight on */
    const into = ask.steer * bend > 0.4;
    this.asked = into && angle < 0.2 ? this.asked + dt : 0;
    this.rest -= dt;
    if (this.asked > ASKED && this.rest <= 0 && v > 8 && over < 4) {
      this.pulled = PULLED;
      this.rest = PULLED + 0.9;
    }
    this.pulled = into && angle < 0.34 ? this.pulled - dt : 0;
    const pull = this.pulled > 0;
    if (pull) {
      out.hand = 1;
    }
    /* on its way off the road: some brake, while there is road, but not where
     * hanging out further does it, or the wheels are asked for both */
    const stop = Math.max(clamp((over - HOT) * 0.22, 0, 0.7), past * (angle > 0.2 ? 0.1 : 0.6));
    out.brake = pull ? 0 : Math.max(ask.brake, stop);
    out.throttle = out.brake > 0.2 && ask.brake < 0.05 ? Math.min(ask.throttle, 0.25) : ask.throttle * (1 - 0.6 * Math.max(clamp((over - EASY) / 2, 0, 1), wide ? past : 0));
    /* further round than it can be held, or on its way there */
    const going = -car.slip * car.yawRate > 0 ? Math.abs(car.yawRate) - Math.abs(car.held) / Math.max(v, 4) : 0;
    const gone = clamp((a + Math.max(0, going) * 0.16 - GOING) / 0.2, 0, 1);
    if (gone > 0 && v > 4 && a < 2.2) {
      out.throttle *= 1 - gone;
      out.hand *= 1 - gone;
      out.steer += (Math.sign(car.slip) - out.steer) * gone;
    }
    out.rim = typeof ask.rim === 'number' ? this.catches(car, ask.rim, a, v, -Math.sign(to) * back) : null;
    return out;
  }

  /* A REAL WHEEL ON HALFWAY is the driver's own, and that was all it was: the
   * pedals were helped, and somebody new to one spun it at every bend, where on
   * a pad or on keys an angle is held for them (./hold.js). So the front wheels
   * go near half the way from where the hands have them to where the car is going,
   * less what it is coming round too fast: caught late, it is caught. The rim's
   * own pull is what the front tyres say, and it says the same thing. `back` is
   * the steering back on to the road, which the hands have none of. */
  catches(car, rim, a, v, back) {
    const rack = car.rack();
    const { lock } = car.spec;
    const mine = clamp(rim / rack, -lock, lock);
    const s = CATCH * clamp((a - 0.1) / 0.15, 0, 1) * clamp((v - 4) / 3, 0, 1) * (car.u > 0 ? 1 : 0);
    const goes = Math.atan2(car.v + car.yawRate * car.a, Math.max(car.u, 1.5));
    const to = clamp(goes - (car.yawRate - car.held / Math.max(v, 4)) * CALMS, -lock, lock);
    const f = mine + (to - mine) * s;
    return (f + (Math.sign(back) * BRINGS - f) * Math.abs(back)) * rack;
  }

  /* How long till the road turns the other way than `dir`, s, 2.4 at most. */
  till(dir, v) {
    const { C, bot } = this;
    let far = 0;
    while (far < v * 2.4 && -dir * C.k[C.wrap(Math.round((bot.on.s + far) / C.ds))] * v * v < TURNS) {
      far += 3 * C.ds;
    }
    return far / v;
  }

  /*
   * PULLED BY HAND. The first thing anybody does in a drift game is hold the
   * stick over and pull the lever, and the help drove on up the road with it: a
   * kick of thirteen degrees that came to nothing, wherever there was no bend
   * the same way. It is the big slide now, for as long as it is asked for and
   * there is road for it, and the help's part is to bring it home.
   *
   * A slide goes round towards where its nose points, and a road is ten metres
   * wide. So the pedals are what the room there is wants of them: the gas takes
   * it round, and the back wheels held on the lever take it straight on.
   * Tells whether it is on.
   */
  fling(dt, car, I, bend) {
    const { bot, C, out } = this;
    const { on } = bot;
    /* one pull is one slide: a key for the stick is still on its way over when
     * the lever is up already */
    this.ready = this.ready || I.hand <= 0.5;
    const ask = I.steer;
    const size = Math.abs(ask);
    const way = Math.sign(ask);
    const v = car.speed;
    const w = at(C, on.s, 0, this.w);
    const along = car.vx * w.hx + car.vz * w.hz;
    const across = -car.vx * w.hz + car.vz * w.hx;
    if (I.hand > 0.5 && this.ready && !this.flung && size > 0.4 && v > 8 && along > v * 0.7) {
      this.ready = false;
      /* a bend the other way that is nearly here is slid into its own way */
      this.lent = bend || (this.till(way, v) < EARLY ? -way : 0);
      this.flung = this.lent || way;
      this.flungT = 0;
      this.loose = 0;
      this.home = false;
    }
    /* AND PRESSED THE OTHER WAY OUT OF ONE, with the gas down, it goes over: the
     * weight coming back throws it, and there is no lever in it. Left and right
     * and left again is how a straight is driven sideways. */
    if (this.flung && way === -this.flung && size > 0.4 && I.throttle > 0.3 && v > 9 && along > v * 0.6 && (!bend || bend === way) && -car.slip * this.flung > SWINGS && this.till(way, v) > TILL) {
      this.flung = way;
      this.flungT = 0;
      this.loose = 0;
      this.lent = 0;
      this.home = false;
      this.sways = true;
    }
    const dir = this.flung;
    if (!dir) {
      this.sways = false;
      return false;
    }
    /* what is left of the road on that side, and how fast it is being used up:
     * where it turns, it turns away */
    const a = -car.slip * dir;
    const left = C.half - BRINK - dir * on.d;
    const i = C.wrap(Math.round((on.s + v * 0.3) / C.ds));
    const round = dir * C.k[i] * v * v;
    const u = dir * across;
    /* come to a bend its own way, it is the slide of that bend */
    if (bend === dir && !this.home) {
      this.lent = bend;
      const wide = -dir * (on.d + across * RUN) - C.half + VERGE > 0;
      if ((left - u * MEETS - ((INWARD - round) * MEETS * MEETS) / 2 > 0.3 && (a > ENOUGH || this.flungT > THROWN)) || wide || (this.loose > SLIPS && this.lent === way)) {
        this.flung = 0;
        return false;
      }
    }
    this.flungT += dt;
    this.loose = ask * dir > 0.25 || (this.lent && size > 0.25) ? 0 : this.loose + dt;
    if (this.loose > SLIPS || (!this.lent && this.till(dir, v) < TILL) || v < 6 || along < v * 0.3 || left < Math.max(0, u) * (TAKES + HURRY * Math.max(0, u)) - round * 0.1 + a * ROUND) {
      this.home = true;
      this.lent = 0;
    }
    let want = (this.sways ? SWAY : FLING) * clamp(0.4 + 0.6 * size, 0, 1);
    let come = 2.8;
    if (this.sways) {
      /* less of it as the road runs out on the side it is going to */
      want *= clamp((left - Math.max(0, u) * (0.8 + v * 0.01)) / 2.6, 0.25, 1);
    }
    if (this.home) {
      /* brought back across, and only then let go of */
      want = -clamp(u * 0.135 - left * 0.01 - round * 0.02, -0.1, OVER);
      come = 7;
      if ((Math.abs(a) < 0.14 && u < 0.5) || this.flungT > 6 || v < 4) {
        this.flung = 0;
        return false;
      }
    }
    const rate = (dir * car.held) / Math.max(v, 4) + clamp(want - a, -0.6, 0.6) * come;
    const held = clamp(0.16 + (rate - dir * car.yawRate) * 0.66 + (want - a) * 1.1, -1, 1);
    const coming = !this.home && !this.sways && a < want * COMES && this.flungT < THROWN;
    out.steer = dir * held;
    /* what it may turn in by, m/s2, to be at the edge by and by */
    const need = round + (2 * (left - u * SHARED)) / (SHARED * SHARED);
    const push = clamp((need - 1.5) / 5, 0, 1);
    out.throttle = coming ? 0.3 : (this.home ? 0 : I.throttle * (0.15 + 0.85 * push));
    out.hand = coming ? 1 : (this.home ? 0 : clamp(1 - need / 2.5, 0, 1) * clamp((a - 0.25) / 0.15, 0, 1));
    out.brake = Math.max(I.brake, this.home ? DRAGS : 0);
    return true;
  }

  /* `I` is what the hands ask for, written over with what the car is given,
   * and `lead`, in a chase, the car ahead as ./bot.js is told of it. */
  step(dt, car, I, lead = null) {
    const { bot, C, out } = this;
    const ask = I.steer;
    const way = ask > 0.15 ? 1 : (ask < -0.15 ? -1 : 0);
    const bend = bot.bendAt(car);
    if (this.fling(dt, car, I, bend)) {
      /* and the other seat's hands are where the car is when it is done */
      bot.aside = 0;
      this.dir = this.flung;
      this.since = 9;
      this.other = 0;
      this.own = 0;
      this.spent = !this.lent && !this.free;
      return out;
    }
    /* THE LEVER IN A BEND is that bend's slide, whichever way the stick is */
    if (this.lent) {
      if (bend === this.lent && way && I.throttle > 0.1) {
        this.dir = bend;
        this.since = 0;
        this.other = 0;
        this.spent = false;
      } else {
        this.lent = 0;
        this.spent = !this.free;
      }
    }
    if (this.spent) {
      /* and it has the car to itself till the stick is let go, or it is back
       * where a road is driven: a stick still held over would have it off */
      const r = at(C, bot.on.s, 0, this.w);
      const by = Math.abs(bot.on.d + (-car.vx * r.hz + car.vz * r.hx) * 0.5);
      this.spent = this.flungT < 9 && (by > C.half - 1.5 || Math.abs(car.slip) > 0.1);
      this.flungT += dt;
      if (this.spent) {
        bot.grip = true;
        bot.aside = 0;
        bot.more = 0;
        const q = bot.drive(dt, car, lead);
        out.steer = q.steer;
        out.hand = 0;
        out.brake = Math.max(I.brake, q.brake);
        out.throttle = out.brake > 0.3 ? 0 : I.throttle * q.throttle;
        return out;
      }
    }
    /* asked for once, a slide is kept to the end of its bend: only the other
     * way, held and not tapped, or no gas, is the end of it */
    this.since = way || (bend !== 0 && bend === this.dir) ? 0 : this.since + dt;
    this.other = way && way !== this.dir ? this.other + dt : 0;
    const on = bend !== 0 && this.dir === bend && -car.slip * bend > SLID && bot.plan.want[C.wrap(Math.round((bot.on.s + car.speed * ONWARD) / C.ds))] * bend > 0.1;
    if (way && !this.lent && (this.other > (on ? ENDS : OTHER) || bend === way || bend === 0)) {
      this.dir = way;
      this.other = 0;
    }
    const into = bend !== 0 && this.dir === bend && this.since < LINGER && I.throttle > 0.1;
    /* not sideways yet and already running in over the inside of it: that is
     * steered like a car, or the slide starts against the wall */
    const w = at(C, bot.on.s, 0, this.w);
    const run = bend * (bot.on.d + (-car.vx * w.hz + car.vz * w.hx) * RUN);
    /* and so is one that is hardly sideways and already going out over the
     * outside: thrown in late out of the bend before, a car hung out turns in by
     * less than one that is not, and the heavy one slid off the road with it */
    const wide = into && ((-bend * car.slip < 0.3 && run > C.half - EDGE) || (-bend * car.slip < LATE && -run > C.half + VERGE));
    bot.grip = !into || wide;
    /* where on the road, by the hands, when it is not a slide they ask for */
    const to = into || this.free ? 0 : ask * Math.max(0, C.half - KERB);
    bot.aside += clamp(to - bot.aside, -ASIDE * dt, ASIDE * dt);
    /* and how far round, by how hard they ask */
    const full = this.lent ? 1 : clamp((Math.abs(ask) - ASKS) / (1 - ASKS), 0, 1) * (way === bend ? 1 : 0);
    this.deep = into ? Math.max(full, this.deep - EASES * dt) : 0;
    this.trim += clamp((into && way === -bend ? Math.abs(ask) : 0) - this.trim, -4 * dt, 4 * dt);
    const room = into ? this.fuller()[C.wrap(Math.round(bot.on.s / C.ds))] : 0;
    const more = bot.plan === this.plan
      ? FULLER * room * this.deep - (into ? WALLED * (1 - room) : 0)
      : (CHASED[0] + (CHASED[1] - CHASED[0]) * room) * this.deep;
    bot.more = more * (1 - this.trim) - TRIM * this.trim;
    const q = bot.drive(dt, car, lead);
    const off = Math.abs(bot.on.d) - C.half;
    /* facing back up the road, or off it, it is the driver's to sort out */
    const lost = car.hx * bot.p.hx + car.hz * bot.p.hz < -0.1 && Math.abs(car.slip) < 1.2;
    const against = way !== 0 && !into;
    this.own = clamp(this.own + (against ? dt / OWN : -dt / 0.4), 0, 1);
    const theirs = lost ? 1 : clamp((off - 2) / 3, this.free ? this.own : 0, 1);
    let give = GIVE;
    let less = PULL;
    if (way && !into && !bend) {
      const v = car.speed;
      const spare = clamp((C.half - 1.3 - way * (bot.on.d + (-car.vx * w.hz + car.vz * w.hx) * 0.55)) / 1.4, 0, 1);
      const open = clamp((Math.min(this.till(1, v), this.till(-1, v)) - OPEN) / 0.7, 0, 1) * spare * clamp((0.12 - Math.abs(car.slip)) / 0.05, 0, 1);
      /* less of the wheel the faster it goes, or it is a lane at a touch */
      give += (YOURS - GIVE) * open * Math.min(1, 20 / Math.max(1, v));
      less += (0.75 - PULL) * open;
    }
    out.steer = into ? q.steer : q.steer * (1 - theirs) * (1 - less * Math.abs(ask)) + ask * (give + (1 - give) * theirs);
    out.hand = Math.max(I.hand, into && I.throttle > 0.1 ? q.hand : 0);
    out.brake = Math.max(I.brake, q.brake * (1 - theirs) * (I.throttle > 0.1 ? 1 : 0.5));
    let gas = I.throttle * (q.throttle + (1 - q.throttle) * theirs);
    /* thrown in late out of the bend before, it is on its way over the outside
     * of this one: off the gas and on the brake while there is road, or three
     * laps of asking for every bend is three walls at the one place */
    const past = into ? clamp((-bend * (bot.on.d + (-car.vx * w.hz + car.vz * w.hx) * SOON) - C.half + VERGE) / 2, 0, 1) * clamp((car.speed - this.safe()[C.wrap(Math.round((bot.on.s + car.speed * 0.35) / C.ds))]) / 1.5, 0, 1) : 0;
    gas *= 1 - past;
    out.brake = Math.max(out.brake, past * SAVES);
    /* wheels over the edge on the way out of a bend: less gas till they are
     * back. With all of it the car ran on along the verge, half on the grass,
     * until there was a wall beside it to lean on */
    if (!into) {
      gas *= 1 - OVERRUN * clamp((off + 0.2) / 0.7, 0, 1) * (1 - theirs);
    }
    /* past what a slide can be held at, less of what is turning it */
    gas *= 1 - 0.85 * clamp((Math.abs(car.slip) - 0.85) / 0.3, 0, 1);
    out.throttle = out.brake > 0.3 ? 0 : gas;
    return out;
  }
}
