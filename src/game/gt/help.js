/*
 * THE HELP a driver can have: how much each of the car's own aids does, and,
 * with all of it on, a right foot that knows where the corners are.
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

/* What the car's aids are set to, by HELP's own places. */
export const AIDS = [
  {
    abs: 1, tc: 1, esc: 0.75, steer: 1,
  },
  {
    abs: 1, tc: 1, esc: 0.55, steer: 1,
  },
  {
    abs: 1, tc: 0.85, esc: 0.3, steer: 1,
  },
  {
    abs: 0.9, tc: 0.55, esc: 0, steer: 0.72,
  },
];

/* The first of HELP that is nobody's help: a lap from here on is on the
 * Manual list, and one before it on the Assisted. And where the three there
 * used to be are now. */
export const MANUAL = 3;
export const HELP_WERE = [0, 2, 3];

/*
 * WHAT THE DRIVER OF A RACE CAR SETS FOR THEMSELVES, on Race car only: how much
 * of the wheels' spin is caught, whether the pedal is let lock one, and which
 * pair does more of the stopping. As it comes is AIDS' last above, to the
 * digit, so a car nobody has touched is the car it was. On two of them, from
 * 200 km/h: with the pedal stamped on ABS is 16 m of the 88; a point of the
 * balance further back is half a degree more turned in a second and a half on
 * the brakes in a bend; and six further forward are three metres longer.
 */
export const SET = Object.freeze({
  tc: 5, abs: true, bias: 0, wing: 0,
});
export const TC_MOST = 9;
export const BIAS_MOST = 6;
/*
 * And the rear wing, set in the garage and not on the move: a step of it is so
 * much more of the push on the back axle, some on the front with it, and
 * what it costs in the air, near enough four of the one for one of the other as a
 * wing at that angle has it. So it is worth something on a road of quick
 * bends and costs on one of straights. The same driver, a lap each way: three
 * steps up is six tenths quicker round Golden Ridge and a quarter of a second at
 * Mount Banksia, three down is nine tenths at Grande Nuit and four at Parco Veloce.
 */
export const WING_MOST = 3;
const WING = { downR: 0.07, downF: 0.045, cda: 0.055 };
const WINGED = new Map();
export function winged(spec, n) {
  if (!n) {
    return spec;
  }
  const key = `${spec.id}:${n}`;
  if (!WINGED.has(key)) {
    const w = { ...spec };
    for (const k of Object.keys(WING)) {
      w[k] = spec[k] * (1 + WING[k] * n);
    }
    WINGED.set(key, w);
  }
  return WINGED.get(key);
}
export function setOf(q) {
  const whole = (v, a, b, or) => (Number.isInteger(v) && v >= a && v <= b ? v : or);
  return q && typeof q === 'object' ? { tc: whole(q.tc, 0, TC_MOST, SET.tc), abs: q.abs !== false, bias: whole(q.bias, -BIAS_MOST, BIAS_MOST, SET.bias), wing: whole(q.wing, -WING_MOST, WING_MOST, SET.wing) } : SET;
}
/* Onto the car: `q` one of these, or null for the car's own balance and the
 * aids it has been given. */
export function setCar(m, q) {
  m.bias = m.spec.bias + (q ? q.bias / 100 : 0);
  if (q) {
    m.aids.tc = q.tc * 0.11;
    m.aids.abs = q.abs ? AIDS[MANUAL].abs : 0;
  }
}

/* How much slower all the help goes through a bend for a driver who has
 * their hands in their lap. Without it the go key held down and nothing else
 * won a first race on the long circuits, since the help is never late on the
 * brakes and never off the line: steering has to be worth something. */
const CARE = 0.17;

import { settle } from './driver.js';

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/*
 * The brake worked for the corner ahead when the driver has not, off the
 * same table of speeds the arrows on the road are coloured by, and the
 * throttle eased where it would only push the car wide. `I` the hands'
 * input, changed in place; `m` the car; `i` where on the ring; `d` how far
 * off the racing line; `alone` how much of the driving nobody is doing
 * (Wheel below), 0 to 1, and it takes the bends that much easier. True while
 * it is braking.
 */
export function assist(I, m, i, speeds, n, step, d, alone = 0) {
  const v = m.speed;
  if (v < 12) {
    return false;
  }
  /* what the road wants a moment from now, and a little further on */
  const near = speeds.v[(i + 1 + Math.round((v * 0.1) / step)) % n];
  /* off its line a car goes round a tighter bend than the table knew */
  const off = Math.abs(d);
  const want = near * (1 - CARE * alone) * (0.985 - Math.min(0.09, Math.max(0, off - 1.2) * 0.022));
  const over = v - want;
  if (over > 0) {
    const b = clamp(over / 3.2, 0, 1);
    if (b > I.brake) {
      I.brake = b;
      I.throttle = 0;
      return true;
    }
  } else if (over > -2.5 && Math.abs(m.accY) > 8 && I.throttle > 0.6) {
    I.throttle = 0.6 + (0.4 * -over) / 2.5;
  }
  return false;
}

/*
 * And the brake worked for the car in front, when it is about to be driven
 * into: all the help only. `c` the driver's own, `cars` everybody, `L` the
 * lap. A car beside, or one being passed, is not in front.
 *
 * The one in front has a brake pedal too. Coming to a bend behind it there is
 * nothing between the two speeds and then, all at once, all there is: so near
 * behind it is braked with, and not after it. (It was after it, and somebody
 * on their first go was into the back of somebody at every bend.)
 */
const HARD = 15;
/* s behind it that its brake lights are this one's business, and how much of
 * what it sheds is: all of it is a place or two lost by the end of a race, for
 * somebody who brakes later than it does */
const LIGHTS = 0.45;
const PART = 0.7;
/* m/s faster than it a metre behind it may be: the last car's length is closed
 * at a walk. Two in three of the times somebody new was into a back were none
 * of the above, but a foot kept down behind a car no slower than all that. */
const NEARS = 0.9;
export function mind(I, c, cars, L) {
  const v = c.speed;
  let most = 0;
  let fast = 0;
  for (let i = 0; i < cars.length; i += 1) {
    const o = cars[i];
    if (o === c || !o.on) {
      continue;
    }
    let g = o.s - c.s;
    g -= Math.round(g / L) * L;
    const close = v - o.speed;
    if (g < 2 || g > 45 || v < 4 || close < -1) {
      continue;
    }
    const left = Math.max(0.5, g - 5.2);
    /* where it will be across the road from this one by the time they meet:
     * who is on the way out from behind it is on the way by */
    const t = Math.min(0.5, left / Math.max(1, close));
    const over = o.d - c.d + ((o.vz * c.vx - o.vx * c.vz) / v) * t;
    if (Math.abs(over) > 2.25 || Math.abs(o.d - c.d) > 3) {
      continue;
    }
    const slows = o.model && left < v * LIGHTS ? Math.max(0, -o.model.accX) * PART : 0;
    const much = close - left * NEARS;
    if (much > 0) {
      /* (what it is shedding itself, and the rest of the difference with it) */
      fast = Math.max(fast, much / 3 + slows / HARD);
    }
    most = Math.max(most, (close > 0 ? (close * close) / (2 * left) : 0) + (close > 1.5 || left < 3 ? slows : 0));
  }
  if (most > 0.55 * HARD) {
    I.throttle = 0;
    I.brake = Math.max(I.brake, Math.min(1, most / HARD));
    return true;
  }
  if (fast > 0) {
    I.throttle = 0;
    I.brake = Math.max(I.brake, Math.min(1, fast));
    return true;
  }
  return false;
}

/* How much of the way round is steered for whoever is on keys, on a stick or
 * a mouse, on a screen, or on a steering wheel, by HELP's places. */
export const LEAD = {
  keys: [0.85, 0.66, 0.45, 0], stick: [0.85, 0.6, 0.35, 0], touch: [0.75, 0.62, 0.35, 0], wheel: [0.85, 0.62, 0.5, 0],
};
/* And of what the front wheels do, how much is that and not the rim. None of
 * it with the race car only: there the rim is the wheels', to the bit. */
export const WITH = [0.7, 0.55, 0.45, 0];
/* How much further than the road asks for the rim is turned, radians of the
 * front wheels, when it is asking for all the car has. */
const SPAN = 0.09;
/* A hand that is doing something, of all it can ask. */
const IDLE = 0.06;
/* And one that is taking the car somewhere, and not only touching the wheel:
 * under it the car is still on its way back to the arrows. A thumb a little
 * off the middle all the way to a bend had the car keep where it was while
 * the arrows crossed the road, and it came to the bend three metres wide. */
const GENTLE = 0.3;
const KEY = 0.12;
/* From how much of it hands off the wheel is back to the line, and from how
 * much it brakes for whoever has come to a bend badly. */
const LINE = 0.6;
const STOP = 0.7;

/* How soon a car nobody is steering is back on the line, 1/s. */
const HOME = 0.9;

/* And how much of a key's pedal is eased for the bend. */
export const FEET = [1, 1, 1, 0.8];

/* How far the front tyres slip for that much of what they hold, of the slip
 * they hold most at. */
function slipAt(q) {
  const f = clamp(q, -1, 1);
  return 0.72 * f + 0.27 * f * f * f;
}

/* A rim is turned toward where the front wheels really are by the motor in
 * it, N m a radian and at the most: hands that have never held one are shown
 * the way round, and can say no to it with two fingers. */
const SHOW = 5;
const SHOW_MOST = 2.6;

/* How much of a crash the player's car is in, 0 to 1, for the arms that hold
 * its wheel (src/car/wheelhands.js): struck a moment ago, on its side, or so
 * far round that it is not being driven any more. */
export function wildOf(c, clock) {
  const m = c.model;
  const since = clock - Math.max(c.struck, c.wall > 0 ? c.wall : -99);
  if ((since >= 0 && since < 1.2) || (m.tumble && m.tumble.on)) {
    return 1;
  }
  return m.speed > 3 ? clamp((Math.abs(m.slip) - 0.5) / 0.3, 0, 1) : 0;
}

/*
 * THE WHEEL FOR A KEYBOARD. A key is all or nothing and a race car at its
 * limit wants a third of a turn, so a key held down asks here for a bend and
 * not for an angle: up to the tightest the tyres will hold at this speed,
 * with the hands that get the car round it, and out of a slide, the same as
 * the other drivers'. On top of it is the road: let go, and the car goes on
 * along it, as far from its edge as it was, for as much as `lead` says. What
 * a key does then is move the car across.
 */
export class Wheel {
  constructor() {
    this.keep = null;
    /* where the arrows were across the road when it was last asked, metres */
    this.line = 0;
    this.on = false;
    /* how long it has been left alone, 0 to 1 */
    this.idle = 0;
    /* and how much of the road's bends has gone by like that, radians: a
     * long straight is nobody's idleness */
    this.bent = 0;
    this.alone = 0;
    /* where the front wheels would be for the road and nothing else, radians */
    this.road = 0;
    /* what the motor in a rim adds for that, N m, and what of the tyres' own
     * pull is left */
    this.show = 0;
    this.pull = 1;
    this.touch(false);
  }

  /*
   * WHOEVER'S HANDS THEY ARE: `who` as src/input/rig.js has it, `h` which of
   * HELP. Works on the input in place, and tells the car whether its own
   * steering help is wanted. A pedal that is a button is eased for the bend
   * as much as FEET says, and with all the help so is one that is not: the
   * tyres are looked after for everybody there.
   */
  hold(who, h, I, m, c, R, dt) {
    const room = R.half[c.at.i] - 1.05;
    this.show = 0;
    this.pull = 1;
    m.aids.even = 0;
    if (who === 'wheel') {
      if (h < MANUAL) {
        this.touch(true);
        /* (with less than all of it, a rim held a little off is held there:
         * let go of on Steering help it stood still while the road turned) */
        this.gentle = h === 0 ? GENTLE : KEY;
        this.rim(I, m, c, R, h, room, dt);
      }
      return;
    }
    const keys = who === 'keys';
    this.touch(!keys);
    const lead = (LEAD[who] || LEAD.stick)[h];
    const on = (keys || h < MANUAL) && m.gear > 0 && this.steer(I, m, c, R, I.steer, lead, room, keys || who === 'touch' || who === 'mouse' || h === 0 ? FEET[h] : 0, dt);
    m.aids.steer = on ? 0 : AIDS[h].steer;
    /* and whoever has a stick has all of it for what the tyres can use */
    m.aids.even = keys || h < MANUAL ? 0 : 1;
    if (!on && (keys || h < MANUAL) && m.gear > 0 && m.speed < 7 && Math.abs(m.slip) < 0.5 && m.hx * R.hx[c.at.i] + m.hz * R.hz[c.at.i] > 0.3) {
      /* Too slow for that, a key or a thumb is all the lock there is, and tapped to
       * and fro off the grid held the car at 22 km/h with the throttle flat:
       * every bit of what the engine gave went into the front tyres, and the
       * speed where the help begins never came. Pointing down the road, it is
       * less than half of it by then, which is what the help begins with. */
      I.steer *= 1 - 0.58 * clamp((m.speed - 2) / 3, 0, 1);
    }
  }

  /* A key is all or nothing, and any of it is meant. */
  touch(fine) {
    this.idly = fine ? IDLE : KEY;
    this.gentle = fine ? GENTLE : KEY;
  }

  /* A real rim has the whole of the bend turned into it, where a key or a
   * stick has only what is wanted on top of the road. So what is asked here
   * is how far the rim is from where the road would have it, and the front
   * wheels go some of the way from the one to the other. */
  rim(I, m, c, R, h, room, dt) {
    const { lock } = m.spec;
    const own = clamp(I.rim / m.rack(), -lock, lock);
    const far = clamp((own - this.road) / SPAN, -1, 1);
    if (m.gear > 0 && this.steer(I, m, c, R, far, LEAD.wheel[h], room, h === 0 ? FEET[0] : 0, dt)) {
      /* (a little at a time as it gets going, and none of it far into a
       * slide, or the wheels are somewhere else from one frame to the next) */
      const some = clamp((m.speed - 7) / 6, 0, 1) * clamp((0.7 - Math.abs(m.slip)) / 0.25, 0, 1);
      const by = (I.steer * lock - own) * WITH[h] * some;
      I.rim = (own + by) * m.rack();
      this.show = clamp(by * m.rack() * SHOW, -SHOW_MOST, SHOW_MOST);
      this.pull = 1 - WITH[h] * some;
    } else {
      this.road = own;
    }
    I.steer = I.rim / m.rack() / lock;
  }

  /* `ask` -1 to 1; c the car on the road ({ at, d, s }), R the ring. False
   * where the plain wheel is the better one: slow, backwards, turned about. */
  steer(I, m, c, R, ask, lead, room, feet = 0, dt = 0) {
    const v = m.speed;
    const { i } = c.at;
    const face = m.hx * R.hx[i] + m.hz * R.hz[i];
    if (v < 7 || m.u < 3 || face < 0.3 || Math.abs(m.slip) > 0.7) {
      this.keep = null;
      this.on = false;
      return false;
    }
    this.on = true;
    this.bent = Math.abs(ask) > this.idly ? 0 : this.bent + Math.abs(m.yawRate) * dt;
    this.alone = clamp((this.bent - 0.9) / 0.7, 0, 1);
    const s = m.spec;
    const gx = m.vx / v;
    const gz = m.vz / v;
    const stick = Math.min(1, (m.wheels[0].grip + m.wheels[1].grip) / 2 + 0.02);
    const hold = stick * s.gripF * (9.81 + (0.61 * (s.downF + s.downR) * v * v) / s.mass);
    const most = (hold * 0.97) / (v * v);
    let wide = 0;
    if (lead > 0) {
      /* A key held toward the edge of the road does less and less as the car
       * gets there: where it will be across the road in most of a second,
       * going as it is, says how much. With all the help it does nothing by
       * the white line, so a key held a moment too long on a road eight
       * metres wide is not the wall. */
      const t = 0.7;
      const j = (i + Math.round((v * t) / R.step)) % R.n;
      const turn = 0.5 * m.held * t * t;
      const jx = m.x + gx * v * t - gz * turn - R.x[j];
      const jz = m.z + gz * v * t + gx * turn - R.z[j];
      const soon = -jx * R.hz[j] + jz * R.hx[j];
      if (soon * ask > 0) {
        ask *= 1 - Math.min(1, lead * 1.2) * clamp((Math.abs(soon) - room + 1.1) / 1.6, 0, 1);
      }
      /* (and where a wall stands nearer than the run off that allows, off the
       * road is the wall) */
      wide = Math.abs(soon) - Math.min(room + 2.6, R.edge[soon < 0 ? 0 : 1][j] - 0.9);
    }
    const mine = ask * Math.min(most, 0.09) * (1 - 0.42 * lead);
    let k = mine;
    if (lead > 0) {
      const over = -gx * R.hz[i] + gz * R.hx[i];
      if (Math.abs(ask) > this.gentle || this.keep === null) {
        this.keep = c.d + over * v * 0.3;
        this.idle = 0;
      } else if (lead > LINE) {
        /* with most of the help, hands off the wheel is back to the arrows,
         * a little at a time: the way round and not only along the road */
        /* (the place it keeps moves across with the arrows as they cross the
         * road, or it is into every quick bend early and out of it wide) */
        this.keep += (R.lineD[i] - this.line) * this.idle;
        this.keep += (R.lineD[i] - this.keep) * Math.min(1, dt * HOME);
        this.idle = Math.min(1, this.idle + dt * 2);
      }
      this.line = R.lineD[i];
      const a = (i + Math.round((6 + v * 0.42) / R.step)) % R.n;
      const to = Math.max(-room, Math.min(room, this.keep + (R.lineD[a] - R.lineD[i]) * this.idle));
      const tx = R.x[a] - R.hz[a] * to - m.x;
      const tz = R.z[a] + R.hx[a] * to - m.z;
      const side = -tx * gz + tz * gx;
      const need = (2 * side) / Math.max(9, tx * tx + tz * tz);
      k += (lead + (1 - lead) * this.idle) * Math.max(-most, Math.min(most, need));
      /* and where the road ahead asks for more than the tyres have, because
       * the car has come to it badly, all the help slows for it */
      const short = Math.abs(need) / most - 1.05;
      if (lead > STOP && short > 0) {
        I.throttle = 0;
        I.brake = Math.max(I.brake, Math.min(0.75, short * 1.6));
      }
      if (lead > STOP && wide > 0 && v > 18) {
        /* or where it is going off the road for any other reason */
        I.throttle = 0;
        I.brake = Math.max(I.brake, Math.min(0.8, wide * 0.5));
      }
    } else {
      this.keep = null;
    }
    const go = Math.atan2(m.v + m.yawRate * m.a, Math.max(2, m.u));
    const path = m.held / v;
    const calm = go + settle((path - m.yawRate) * 0.12, m.slip);
    const x = (calm + s.peakF * slipAt((k * v * v) / hold)) / s.lock;
    this.road = calm + s.peakF * slipAt(((k - mine) * v * v) / hold);
    I.steer = Math.max(-1, Math.min(1, x));
    if (feet > 0) {
      /* a key for a pedal is all of it too: no more of either than leaves
       * the tyres the bend they are in, and less while the car slides */
      const used = Math.min(0.97, Math.max(Math.abs(m.accY), Math.abs(k) * v * v) / (hold * 0.92));
      const slide = Math.max(0, Math.abs(m.slip) - 0.08);
      const b = Math.sqrt(1 - used * used);
      const g = Math.max(0.12, Math.min(1, 1.35 - used * used) * Math.max(0, 1 - slide * 8));
      I.brake *= 1 - feet + feet * b;
      I.throttle *= 1 - feet + feet * g;
    }
    return true;
  }
}

/*
 * The go key held and going nowhere, `t` seconds of it: less than `AWAY` metres
 * from where it began. Whoever has all the help is put back after `STUCK`: a
 * first time driver does not know there is a way back on the track, and a
 * small one cannot read what it says. The rest are told of it. By how far,
 * and not how fast: a car that digs itself along a fence through gravel does
 * six kilometres an hour, and for half a minute nobody told it anything.
 */
const STUCK = 5;
const AWAY = 9;
export class Nowhere {
  constructor() {
    this.t = 0;
    this.x = 0;
    this.z = 0;
  }

  /* True once it has been that long, and then it starts again. */
  step(I, m, dt) {
    if (!(m.gear > 0 && I.throttle > 0.5) || m.speed > 4) {
      this.t = 0;
    } else if (this.t > 0 && Math.hypot(m.x - this.x, m.z - this.z) > AWAY) {
      this.t = 0;
    } else {
      if (this.t === 0) {
        this.x = m.x;
        this.z = m.z;
      }
      this.t += dt;
    }
    if (this.t < STUCK) {
      return false;
    }
    this.t = 0;
    return true;
  }
}
