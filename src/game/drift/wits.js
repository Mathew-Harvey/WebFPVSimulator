/*
 * wits.js: what a rival makes of the other car. Pure: no Three.js, no DOM.
 *
 * ./bot.js can drive a road. That was all there was to a battle: it chased by
 * its own plan with a gap to keep, and measured (scripts/tandem-check.js) it
 * hung out as far as it would have with nobody there, whatever the car ahead
 * did, went over the other way when the road did, drove into the side of a car
 * that had spun, and never once put a wheel wrong. Two cars on one road are
 * not a battle. This is the rest of it, and it is only ever asked for by a
 * rival: the help in the player's own seat (./help.js) is a bot with none.
 *
 * BEHIND, it drives the car ahead and not the road. It sees that car as late
 * as somebody would, by its level, and takes its angle from it: hung out as
 * far, let in when it lets in, over the other way as it goes over. It sits
 * back on a straight and closes up in the slide, which is where being close is
 * worth anything, gives room the moment the car ahead slows or straightens,
 * and goes round one that has spun.
 *
 * IN FRONT, it drives its own run and not the gap. Watched on a real screen
 * the one ahead sat between six and twelve metres off however it was chased,
 * as if on a rope: so now it is quick in one bend and careful in the next, and
 * somebody slow is left. It knows who is on its door, and what it does about it
 * is its manner. It throws the car away from a bend before it throws it in, its
 * hands work at the wheel all the way round, and it runs a wheel off the edge
 * of the road now and then.
 *
 * IT MAKES MISTAKES, as many as its level and its manner have it, more with
 * somebody on its door, and it gets out of them by driving: too far round and
 * gathered up, thrown in late and wide, the gas let go for a moment. Each is
 * something asked of the car and never something done to it. None is made where
 * there is a wall to make it into. And each is paid for: for a second or two
 * after it the one in front is slower, and that is when they are caught.
 *
 * MANNER is how it is told apart from another as good as it is:
 *   bold    a long way round and close, and gets it wrong for it
 *   tidy    on every mark, little angle to spare, next to no mistakes
 *   late    throws it in at the last of the road, hard, and catches up there
 *   cool    hangs back on the straights, is on the door by the exit, and does
 *           not mind being followed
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
 *
 *
 *   new Wits(C, skill, manner, seed)
 *     reset()
 *     chase(dt, car, on, lead, m, plan)   behind `lead`: m is what the bot was
 *             about to do, { want, pace, gain, d, shy }, written over
 *     front(dt, car, on, back, m, plan)   ahead of `back`, or of nobody
 *     hands(input)                        and what a mistake does to the pedals
 *     slips, caught   how many mistakes, and how many of them it drove out of
 *   MANNERS, mannered(S, manner)          what a manner does to a level; says is
 *           what a player is told of it on the line; end what they say
 *           themselves after half a battle, when they lost it and when they won
 *           it, from under a helmet as `hat`
 */

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/*
 * By level. late: from seeing to doing, s. copy: how much of the other car's
 * angle is taken for its own. far, close: from its nose to that tail on a
 * straight and in a slide, m. slip: the chance of a mistake in a
 * bend, and slips: in front. gives:
 * how much sooner than it has to it gives way, s. mood: how far one bend's pace
 * is from the next. saw: how much the hands work in a slide, of a whole turn;
 * breathes: and how much the angle goes in and out with it. show: how much
 * further than its level it hangs out in front of somebody. flick: how often a
 * bend is flicked into, by its manner, that it does, and sways: a straight
 * driven sideways. costs: what a mistake takes
 * of its pace after it.
 */
const LEVEL = [
  {
    late: 0.34, copy: 0.6, far: 5.5, close: 3.4, slip: 0.18, slips: 0.34, gives: 0.55, mood: 0.08, saw: 0.2, breathes: 0.12, sways: 0.6, show: 1.16, flick: 1, costs: 0.3,
  },
  {
    late: 0.22, copy: 0.8, far: 2.8, close: 1.2, slip: 0.16, slips: 0.28, gives: 0.4, mood: 0.06, saw: 0.17, breathes: 0.09, sways: 0.8, show: 1.06, flick: 0.9, costs: 0.28,
  },
  {
    late: 0.1, copy: 0.95, far: 1.6, close: 0.7, slip: 0.07, slips: 0.08, gives: 0.3, mood: 0.01, saw: 0.11, breathes: 0.04, sways: 1, show: 0.78, flick: 0.35, costs: 0.16,
  },
];

export const MANNERS = [
  {
    id: 'bold', angle: 1.08, line: 0, gap: 0.75, slip: 1.6, minds: 1.3, push: 0.07, late: 0, show: 1.28, flick: 0.75, sways: 0.9,
    says: 'This rival is bold: close, and a little wild.',
    hat: '#e8483f',
    end: ['I will not lift. Will you?', 'Good fight! Next time I bring more tyres.', 'Told you I would be on your door.'],
  },
  {
    id: 'tidy', angle: 0.97, line: 0.1, gap: 1, slip: 0.35, minds: 1, push: 0, late: 0, show: 1, flick: 0.15, sways: 0,
    says: 'This rival is tidy: hardly ever wrong.',
    hat: '#7ff0c0',
    end: ['I counted two mistakes. One was mine.', 'Not a wheel wrong. I have to give you that.', 'Tidy beats loud. Every time.'],
  },
  {
    id: 'late', angle: 1.03, line: 0, gap: 0.95, slip: 1.1, minds: 1.2, push: 0.03, late: 0.16, show: 1.12, flick: 0.6, sways: 0.6,
    says: 'This rival throws it in late.',
    hat: '#ffcf5a',
    end: ['Wait until you see how late I go next time.', 'Later than me? Nobody goes in later than me!', 'You blinked first.'],
  },
  {
    id: 'cool', angle: 1, line: 0, gap: 1.25, slip: 0.7, minds: 0.4, push: 0, late: 0, show: 1.06, flick: 0.4, sways: 0.3,
    says: 'This rival hangs back, then pounces.',
    hat: '#7f86e0',
    end: ['No hurry. I am right behind you.', 'I waited for your mistake. It never came.', 'I only needed one mistake. Thank you.'],
  },
];

/* A level, driven in a manner of its own. */
export const mannered = (S, manner) => ({
  ...S, angle: Math.min(0.94, S.angle * MANNERS[manner].angle), line: S.line + MANNERS[manner].line,
});

/* sixty looks a second, and as many kept as the slowest of them needs */

const LOOK = 1 / 60;
const KEPT = 32;

/* The angle a car is let hang out at that is copied from another, rad. */
const MOST = 0.94;
/* And while theirs is still on its way out, how much further than they hang it
 * as a rule is asked for: asked for the angle itself, it was there half a
 * second after them. */
const THROW = 1.7;
/* what a mistake lasts, s */
const HOW_LONG = {
  late: 0.4, deep: 0.36, lift: 0.4, edge: 1.1,
};
/* how long the one in front pays for one, s */
const PAID = 2.2;
/* away from a bend before it: how long, s, and how much of a whole turn */
const FLICK = 0.38;
const FLUNG = 0.58;
/* and how long before it, s */
const SOON = 0.95;
/* DOWN A STRAIGHT, SIDE TO SIDE, for whoever is there to see it: how far round,
 * rad; how fast across the road it is let get before it is thrown back, m/s,
 * and how much sooner for each metre it is over already; how much of a straight
 * it takes, s of it and m, and how far before the next bend it is done with */
const SWAY = 0.72;
const ACROSS = 2.6;
const NEARER = 0.55;
const TAKES = 3.4;
const LEAVES = 1.5;
/* A car this far round has lost it, rad; and one this slow is in the way. */
const GONE = 1.2;
const CRAWL = 4.5;

export class Wits {
  constructor(C, skill, manner = 0, seed = 1) {
    this.C = C;
    this.L = LEVEL[skill];
    this.M = MANNERS[manner];
    this.seed = seed;
    this.slipSeen = new Float32Array(KEPT);
    this.speedSeen = new Float32Array(KEPT);
    this.reset();
  }

  reset() {
    this.dice = (this.seed * 48271 + 7) >>> 0;
    this.look = 0;
    this.k = 0;
    this.n = 0;
    /* the car ahead, as it is known: its angle, right turning positive, its
     * speed and what each is changing by, and the side it was last hung out */
    this.angle = 0;
    this.rate = 0;
    this.slid = 0;
    this.held = 0;
    this.known = 0;
    /* where across the road the two were, a look ago */
    this.stop = 0;
    this.wasD = 0;
    this.hadD = 0;
    this.v = 0;
    this.acc = 0;
    this.side = 0;
    /* on its door for how long, 0 to 1 */
    this.press = 0;
    this.kind = '';
    this.left = 0;
    this.wait = 0;
    this.after = 0;
    this.bend = 0;
    this.inFor = 0;
    this.slips = 0;
    this.caught = 0;
    /* in front: this bend's pace, as it is and as it is going to be; how long
     * a mistake has still to be paid for; the way it is being flicked, and for
     * how long; and how much its hands are working */
    this.leads = false;
    this.mood = 0;
    this.moods = 0;
    this.owes = 0;
    this.flick = 0;
    this.flickT = 0;
    this.asked = 0;
    this.flicks = 0;
    this.t = 0;
    this.work = 0;
    /* side to side: which side, how long on it, whether this straight is one,
     * and when that is looked at again; what of the speed there is to have */
    this.swing = 0;
    this.swungT = 0;
    this.may = false;
    this.eyes = 0;
    this.lots = 0;
    this.swings = 0;
    /* and how many there have been of them, for a script that looks for the
     * ones to film */
    this.sways = 0;
    this.sways = 0;
  }

  roll() {
    this.dice = (this.dice + 0x6d2b79f5) >>> 0;
    let q = Math.imul(this.dice ^ (this.dice >>> 15), 1 | this.dice);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  }

  /* The other car, as late as it is seen. */
  see(dt, slip, speed) {
    const { L, slipSeen, speedSeen } = this;
    this.look -= dt;
    while (this.look <= 0) {
      this.look += LOOK;
      this.k = (this.k + 1) % KEPT;
      slipSeen[this.k] = slip;
      speedSeen[this.k] = speed;
      this.n = Math.min(KEPT, this.n + 1);
      const back = Math.min(this.n - 1, Math.round(L.late / LOOK));
      const j = (this.k - back + KEPT) % KEPT;
      this.rate += ((-slipSeen[j] - this.angle) / LOOK - this.rate) * 0.2;
      this.angle = -slipSeen[j];
      const v = speedSeen[j];
      /* brake lights are seen sooner than a speed is judged */
      this.acc += ((v - this.v) / LOOK - this.acc) * 0.16;
      this.v = v;
    }
  }

  chase(dt, car, on, lead, m, plan) {
    const { C, L, M } = this;
    const lv = Math.sqrt(lead.vx * lead.vx + lead.vz * lead.vz);
    if (!this.n) {
      this.v = lv;
    }
    this.see(dt, lead.slip, lv);
    let gap = lead.s - on.s;
    if (C.closed) {
      gap = ((gap % C.length) + C.length * 1.5) % C.length - C.length / 2;
    }
    gap += m.short;
    const v = car.speed;
    const sees = 1 - clamp((gap - 34) / 14, 0, 1);
    const own = m.want;
    const near = clamp((26 - gap) / 18, 0, 1);
    /* further back than this it is the road that is driven, and the car hung
     * out less, which is how a gap is closed */
    m.want *= 1 - 0.75 * clamp((gap - 11) / 9, 0, 1) * sees;

    /* ROUND, OR STOPPED: there is a car across the road and it is gone round.
     * On the inside, as a rule: a car that has let go of a bend goes on the way
     * it was going, which is out of it. And slowed for as if it will go on
     * slowing, because it will. */
    const gone = (Math.abs(this.angle) > GONE || Math.abs(this.angle + this.rate * 0.35) > GONE + 0.25 || lv < CRAWL) && gap > -2 && gap < 34 && m.pace > CRAWL + 2;
    if (gone) {
      const t = clamp((gap - 4) / Math.max(3, v - lv * 0.5), 0.2, 1.2);
      const there = clamp(lead.d + clamp((lead.d - this.wasD) / dt, -8, 8) * t, -C.half, C.half);
      if (!this.side) {
        const here = on.d + clamp((on.d - this.hadD) / dt, -6, 6) * t * 0.7;
        /* what each side has of road, and how much of the way there it is */
        const right = Math.min(3.4, C.half - 0.4 - there) - Math.max(0, there + 3 - here) * 0.7;
        const left = Math.min(3.4, C.half - 0.4 + there) - Math.max(0, here - there + 3) * 0.7;
        this.side = right > left ? 1 : -1;
      }
      const clear = this.side * (on.d - lead.d) - 2.5;
      m.d = there + this.side * 3.4;
      m.want *= 0.25;
      const stop = Math.sqrt(Math.max(1, lv * lv * 0.9 + 12 * (gap - 6.5)));
      m.pace = Math.min(m.pace, clear > 0 ? Math.max(11, lv + 1) : stop);
      this.stop = m.pace;
      m.gain = Math.min(m.gain, 0);
      m.shy = clear > 0 ? 0 : 1;
      this.wasD = lead.d;
      this.hadD = on.d;
      this.mistake(dt, car, on, m, plan, 0);
      return gap;
    }
    this.side = 0;
    this.wasD = lead.d;
    this.hadD = on.d;
    /* PAST IT, after a spin or a bump: out of its way and slower, till it has
     * come by. It is their road. */
    if (gap < -1.5) {
      m.d = (lead.d > 0 ? -1 : 1) * (C.half - 1.7);
      m.want *= 0.3;
      m.pace = Math.min(m.pace, Math.max(5, lv - 3.5));
      m.gain = Math.min(m.gain, 0);
      return gap;
    }

    /* ITS ANGLE IS THE OTHER CAR'S, near enough to be judged beside it. When
     * to throw it in is the road's to say, as it is for anybody: somebody who
     * waits to see it done is a car late at every bend. How far round is the
     * car ahead's, where that has been seen, and none of it where they have
     * let go; and over the other way when they go, whatever the road says. */
    const by = L.copy * clamp((18 - gap) / 7, 0, 1);
    const theirs = clamp(this.angle + this.rate * L.late * 0.7, -MOST, MOST);
    const size = Math.abs(theirs);
    const dir = Math.sign(own);
    if (size > 0.17) {
      this.slid = Math.sign(theirs);
      this.held = 0.7;
    } else {
      this.held -= dt;
    }
    /* as far as they hang it out as a rule, which is what to throw in to while
     * theirs is still on its way out */
    const goes = Math.sign(theirs) * this.rate;
    if (size > 0.2 && Math.abs(goes) < 0.7) {
      this.known += (size - this.known) * Math.min(1, dt / 0.7);
    }
    if (!this.known) {
      this.known = Math.max(0.3, Math.abs(own));
    }
    if (size > 0.17 && (Math.sign(theirs) === dir || (goes > -0.2 && gap < 14))) {
      const to = goes > 0.4 ? Math.max(size, this.known * THROW) : size;
      m.want += (Math.sign(theirs) * to - m.want) * by;
    } else if (dir && (this.slid !== dir || size > 0.17)) {
      /* first in, by the road, and as far round as they will be */
      m.want += (dir * this.known * THROW - m.want) * by * 0.8;
    } else if (dir && this.slid === dir && this.held > 0) {
      /* round this bend with it, and it has just straightened up */
      m.want *= 1 - 0.7 * by;
    }

    /* WHERE: their line, half a car inside it */
    const turn = Math.sign(m.want) || dir;
    m.d += (clamp(lead.d + turn * 0.9, -C.half + 1.6, C.half - 1.6) - m.d) * near * 0.3;

    /* HOW NEAR: closer the further round they both are, and room given to one
     * that slows where the road does not ask it to */
    const slide = clamp((Math.min(size, Math.abs(car.slip) + 0.2) - 0.15) / 0.3, 0, 1);
    const sits = (L.far + (L.close - L.far) * slide) * M.gap;
    const room = gap - car.spec.length - sits;
    const road = Math.min(0, plan.gain[C.wrap(Math.round(lead.s / C.ds))]);
    const slows = Math.min(0, this.acc - road + 2.5);
    const left = room - Math.max(0, v - lv) * 0.9 + slows * L.gives;
    const follow = Math.max(4, lv + clamp(left * (left < 0 ? 2.5 : 0.75), -7, 9));
    const keeps = clamp((C.half - 2.6) / 1.4, 0.3, 1) * (1 - clamp((-turn * (on.d - m.d) - 1) / 1.4, 0, 1));
    m.pace *= 1 + keeps * (0.1 + 0.06 * clamp((gap - 9) / 12, 0, 1) + 0.16 * clamp((gap - 18) / 14, 0, 1)) * sees;
    if (follow < m.pace) {
      m.gain = Math.min(m.gain, 0) * clamp(1 - (m.pace - follow) / 3, 0, 1);
      m.pace = follow;
      m.shy = clamp((v - follow) / 1.5, 0, 1) * near;
    }
    this.mistake(dt, car, on, m, plan, gap < 9 ? 0.5 : 0);
    this.straight(dt, car, on, m, plan, gap > 8 && gap < 34 && size < 0.12);
    return gap;
  }

  /* Ahead of somebody: `back` is them, as a chase is told of the car ahead. */
  front(dt, car, on, back, m, plan) {
    const { C, M } = this;
    let gap = 99;
    if (back) {
      gap = on.s - back.s;
      if (C.closed) {
        gap = ((gap % C.length) + C.length * 1.5) % C.length - C.length / 2;
      }
    }
    const on1 = gap > 0 && gap < 9;
    this.press = clamp(this.press + (on1 ? dt / 2.5 : -dt / 1.5), 0, 1);
    this.leads = true;
    this.t += dt;
    const { L } = this;
    /* the bold hang it out further, and more with somebody there to see it; and
     * nobody holds one angle all the way round */
    const show = Math.max(1, M.show * L.show);
    m.want = clamp(m.want * show * (1 + M.push * this.press + L.breathes * Math.sin(this.t * 2.3 + this.seed)), -MOST, MOST);
    const was = this.bend;
    this.mistake(dt, car, on, m, plan, this.press);
    if (this.bend !== was) {
      this.moods = L.mood * (this.roll() * 2 - 1);
    }
    this.mood += (this.moods - this.mood) * Math.min(1, dt / 0.5);
    this.owes = Math.max(0, this.owes - dt);
    m.pace *= 1 + this.mood;
    /* (it is the gas that is missing: nobody brakes for it, with a car on
     * their door) */
    const less = m.pace * (1 - L.costs * clamp(this.owes / 0.5, 0, 1) * clamp((PAID - this.owes) / 0.8, 0, 1));
    m.pace = Math.max(less, Math.min(m.pace, car.speed - 1.2));

    this.straight(dt, car, on, m, plan, gap > 6);

    /* AWAY FROM IT FIRST: a straight car, a bend on its way, and room on the
     * side it is flung to. The weight coming back is half of the throw. */
    const v = car.speed;
    const w = plan.want[C.wrap(Math.round((on.s + 4 + v * SOON) / C.ds))];
    const next = w > 0.2 ? 1 : (w < -0.2 ? -1 : 0);
    if (next !== this.asked) {
      this.asked = next;
      if (next && !this.bend && v > 11 && Math.abs(car.slip) < 0.1 && !this.kind && C.half > 3.3 && next * on.d > 2.2 - C.half && this.roll() < M.flick * L.flick) {
        this.flick = -next;
        this.flickT = FLICK;
        this.flicks += 1;
      }
    }
    this.flickT -= dt;
    /* and hands that are never still in a slide, in bursts */
    this.work = L.saw * clamp((Math.abs(car.slip) - 0.12) / 0.2, 0, 1) * clamp((1 - Math.abs(car.slip)) / 0.35, 0, 1)
      * Math.sin(this.t * 13 + this.seed) * (0.45 + 0.55 * Math.sin(this.t * 2.9 + this.seed * 1.7));
  }

  /*
   * A BEND IS ROLLED FOR once, on the way in. What comes of it is asked of the
   * car for the third of a second or so somebody's hands are wrong for, and
   * then they are right again and the car is not.
   *
   *   late   thrown in after the bend has begun, and wide for it
   *   deep   too much gas in the middle, and it goes a long way round
   *   lift   the foot comes off, and it stands up and has to be thrown again
   *   edge   let run wide, till a back wheel is off the road and throwing it up
   *
   * The last three are made in a slide or not at all, and the edge is only for
   * one with nobody ahead of them.
   */
  mistake(dt, car, on, m, plan, press) {
    const { C, L, M } = this;
    const w = plan.want[C.wrap(Math.round((on.s + 3 + car.speed * 0.2) / C.ds))];
    const dir = w > 0.12 ? 1 : (w < -0.12 ? -1 : 0);
    const out = Math.abs(car.slip);
    if (dir !== this.bend) {
      this.bend = dir;
      this.inFor = 0;
      if (dir && car.speed > 9 && !this.kind && out < 0.8) {
        const i = C.wrap(Math.round((on.s + car.speed * 0.8) / C.ds));
        const wide = dir > 0 ? (C.roomL ? C.roomL[i] : 9) : (C.roomR ? C.roomR[i] : 9);
        const free = clamp((wide - C.half) / 3, 0, 1);
        if (this.roll() < (this.leads ? L.slips : L.slip) * M.slip * (1 + press * M.minds) * free) {
          const r = this.roll();
          this.kind = r < 0.25 ? 'late' : (r < 0.65 ? 'deep' : 'lift');
          if (this.leads && r > 0.5 && wide - C.half > 2) {
            this.kind = 'edge';
          }
          this.wait = this.kind === 'late' ? 0 : 0.3 + 0.7 * this.roll();
          this.left = HOW_LONG[this.kind];
          this.after = 0;
        }
      }
    }
    this.inFor += dir ? dt : 0;
    if (!this.kind) {
      /* thrown in late, by the manner of it */
      if (M.late && this.inFor < M.late && out < 0.2) {
        m.want *= 0.3;
      }
      return;
    }
    if (this.wait > 0) {
      if (out > 0.22 && dir) {
        this.wait -= dt;
      } else if (this.inFor > 3 || !dir) {
        this.kind = '';
      }
      return;
    }
    if (this.left > 0) {
      if (this.left === HOW_LONG[this.kind]) {
        this.slips += 1;
        this.owes = PAID;
      }
      this.left -= dt;
      if (this.kind === 'deep') {
        m.want = clamp(m.want * 1.6, -1.15, 1.15);
      } else if (this.kind === 'late') {
        m.want = 0;
      } else if (this.kind === 'edge') {
        m.loose = 2;
        m.d = -(dir || Math.sign(m.want) || 1) * (C.half + 0.1);
      }
      return;
    }
    /* and gathered up: less of it for a moment, and it is over when the car is
     * back in hand, or it was not caught */
    this.after += dt;
    if (this.kind === 'deep' && this.after < 0.5) {
      m.want *= 0.65;
    }
    if (this.after > 1.4) {
      this.caught += out < 1.1 && car.speed > 4 ? 1 : 0;
      this.kind = '';
    }
  }

  /* How far it is to the next bend, as far as `far`, m. */
  clear(on, plan, far) {
    const { C } = this;
    const from = Math.round(on.s / C.ds);
    const n = Math.round(far / C.ds);
    for (let k = 0; k < n; k += 4) {
      const i = C.wrap(from + k);
      if (Math.abs(plan.want[i]) > 0.05 || Math.abs(C.k[i]) > 0.005 || (C.roomL && Math.min(C.roomL[i], C.roomR[i]) < C.half + 1)) {
        return k * C.ds;
      }
    }
    return far;
  }

  /* A straight, and somebody to see it: `ok` is that they are where they should
   * be, neither on its door nor a long way off. */
  straight(dt, car, on, m, plan, ok) {
    const { C, L, M } = this;
    const v = car.speed;
    this.eyes -= dt;
    if (this.swing) {
      this.lots = Math.min(m.pace, 30) - v;
      if (this.eyes <= 0) {
        this.eyes = 0.1;
        if (!ok || this.swings < 0 || v < 9 || v > m.pace + 4 || this.clear(on, plan, v * LEAVES + 14) < v * LEAVES + 10) {
          this.swing = 0;
          this.eyes = 1;
        }
      }
      return;
    }
    if (this.eyes > 0) {
      return;
    }
    this.eyes = 0.4;
    if (this.bend || Math.abs(car.slip) > 0.1 || this.kind) {
      this.may = this.roll() < M.sways * L.sways;
      return;
    }
    if (this.may && ok && v > 13 && v < 32 && C.half > 4 && Math.abs(on.d) < C.half - 2 && this.clear(on, plan, v * TAKES + 20) > v * TAKES + 15) {
      this.may = false;
      this.swing = on.d > 0 ? -1 : 1;
      this.swungT = 0;
      this.sways += 1;
      this.swings = 3 + Math.floor(6 * this.roll());
      this.lots = Math.min(m.pace, 30) - v;
    }
  }

  /* What goes past the plan and straight to the pedals. */
  hands(input, v, car, on, o) {
    if (this.swing) {
      this.swungT += 1 / 240;
      const across = -car.vx * o.hz + car.vz * o.hx;
      if ((this.swungT > 0.3 && this.swing * across > ACROSS - this.swing * on.d * NEARER) || this.swungT > 1.8) {
        this.swing = -this.swing;
        this.swungT = 0.0001;
        this.flung = true;
        this.swings -= 1;
        this.sways += 1;
      }
      const dir = this.swing;
      const out = -car.slip * dir;
      const rate = clamp(SWAY - out, -0.6, 0.6) * 2.8;
      input.steer = dir * clamp(0.1 + (rate - dir * car.yawRate) * 0.75 + (SWAY - out) * 0.5, -1, 1);
      input.hand = !this.flung && this.swungT < 0.4 ? 1 : 0;
      input.brake = 0;
      input.throttle = Math.abs(car.slip) > 1.1 ? 0 : (this.lots > 0 ? 1 : 0.55);
      return;
    }
    this.flung = false;
    /* somebody is sideways across the road: both feet */
    const over = this.side ? v - this.stop : 0;
    if (over > 0.5) {
      input.throttle = 0;
      input.hand = 0;
      input.brake = Math.max(input.brake, clamp(0.25 + over * 0.12, 0, 0.95));
    }
    if (this.leads) {
      if (this.flickT > 0) {
        input.steer = this.flick * FLUNG * clamp(14 / v, 0.7, 1);
        input.hand = 0;
        input.throttle = Math.min(input.throttle, 0.3);
      } else if (!input.hand) {
        input.steer = clamp(input.steer + this.work, -1, 1);
      }
    }
    if (this.wait <= 0 && this.left > 0) {
      if (this.kind === 'lift') {
        input.throttle = 0;
        input.hand = 0;
      } else if (this.kind === 'deep') {
        input.throttle = Math.max(input.throttle, 0.95);
        input.steer *= 0.6;
      }
    }
  }
}
