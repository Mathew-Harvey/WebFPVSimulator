/*
 * surfbot.js: a surfer who is not you. It has the four sticks a pilot has
 * (surfmodel.js) and nothing else: it cannot be put on a wave, only surf
 * one, so what it does in front of the camera is what the wave let it do.
 *
 * It reads the line the way a person does, a little way ahead: where the
 * wave is about to throw it slows down and gets under the lip, where it is
 * about to run it goes, and where there is a wall it goes up and down it.
 * `skill` 0 to 1 is how near the lip it dares to be and how often it gets
 * the moment wrong; `seed` is who it is.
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

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/*
 * HOW A WAVE IS SURFED, where nothing is said of it. A spot has its own where
 * its wave wants another line (`bots` in ../maps/surf/spots.js): what is a
 * long look ahead at a point is past the end of a slab.
 *   look    how far down the line it reads, metres: a barrel worth waiting for
 *           is one there is this much of
 *   end     how much of the wave is the end of it, and `last` where the last
 *           move is made
 *   jump    how often it goes off the lip
 *   deep    how far back under it sits, on top of what its skill dares
 *   slow    how slow it lets the board go waiting for the lip, of the wave's
 *           own speed: slower than the water comes up it and it is carried
 *           over the falls
 *   lead    how long before the top it starts to come round, seconds. Without
 *           it is a height, which on a wave the size of a block of flats was
 *           the bottom of it: they went up and down in the one breath
 *   clear   how far ahead of the lip it has to be to go over the back
 *   turn    how far ahead of the lip it lets itself get before it cuts back
 *   top     how high it takes a turn
 *   run     how often it stops turning and runs in front of the white water,
 *           where the wave crumbles, and `close` how near to it
 *   late    how much later it lets go of the rope
 *   drop    how long it gives itself to get to the bottom, seconds. Under one
 *           is not going there at all: where the barrel is at the take off the
 *           weight goes back as they stand up, and they pull straight in. Sent
 *           to the bottom first they came up in front of it, and rode most of a
 *           wave that is all barrel waiting for one
 */
const WAY = {
  look: 44, end: 40, last: 62, jump: 0.34, deep: 0, slow: 0, lead: 0, clear: 9, turn: -2.2, top: 0, late: 0, drop: 2.2, run: 0.3, close: 0,
};

/*
 * AND WHO IS SURFING IT. Six of them on one wave went up and down it like six
 * of the same: to the same tenth of the wall, off the same foot of it. And with
 * a way of standing each they still SURFED it alike (2026-12-25, measured over
 * nine spots): the one who was there for the barrels had as long in them as
 * everybody else, and the one who was there for the air had fewer than the one
 * who was not. So what somebody has of their own is what they WANT, and the
 * wave is read for it. Each of the lineup (NAMES in ../maps/surf/takes.js, in
 * that order) has theirs; nobody in particular has PLAIN.
 *   aim    how straight up it they go, and `rail` how hard they lean on it to
 *   top    how much higher they take a turn, of the wall
 *   foot   how low they go for one
 *   pock   where they like to turn, seconds of the lip ahead of it
 *   out    how far out in front they let it get before they come back to it
 *   tube   how long a barrel has to be to be worth it to them, of what is worth
 *          it there
 *   sit    how far out in front of a barrel they will stand and wait for it,
 *          seconds of the lip: somebody else has done a turn by then
 *   deep   how much further back in one they sit
 *   late   how much later off the rope
 *   likes  what they would sooner do with a wall, of the moves there are
 */
const MOVES = ['snap', 'carve', 'slide', 'round', 'air', 'run'];
const PLAIN = {
  aim: 1, rail: 1, top: 0, foot: 0.28, sit: 1.8, pock: -0.45, out: -9, tube: 1, deep: 0, late: 0,
  likes: { snap: 1, carve: 0.8, slide: 0.5, round: 0.8, air: 0.5, run: 0.7 },
};
export const STYLES = [
  /* long lines drawn slowly, and never the top of it when the middle will do */
  { ...PLAIN, aim: 0.8, rail: 0.75, top: -0.12, foot: 0.24, pock: -0.6, out: -2.2, likes: { snap: 0.2, carve: 1.7, slide: 0, round: 1.3, air: 0.05, run: 1.1 } },
  /* power: all the way down, all of the rail, and straight up at the lip */
  { ...PLAIN, aim: 1.35, top: 0.05, foot: 0.13, pock: -0.35, tube: 1.6, likes: { snap: 2, carve: 0.7, slide: 0.35, round: 1.2, air: 0.04, run: 0.35 } },
  /* there for the barrels, and saving themselves for the next one */
  { ...PLAIN, aim: 0.85, rail: 0.85, top: -0.05, foot: 0.34, pock: -0.4, tube: 0.45, sit: 1.9, deep: 0.08, late: 0.35, likes: { snap: 0.5, carve: 0.8, slide: 0.05, round: 0.5, air: 0.05, run: 1.3 } },
  /* there for the air */
  { ...PLAIN, aim: 1.2, top: 0.03, foot: 0.26, pock: -0.65, tube: 1.4, likes: { snap: 0.6, carve: 0.2, slide: 0.9, round: 0.35, air: 3.2, run: 0.3 } },
  /* out on the shoulder and all the way back again */
  { ...PLAIN, aim: 0.9, rail: 0.95, foot: 0.22, pock: -0.8, out: -1.5, tube: 1.1, likes: { snap: 0.5, carve: 0.9, slide: 0.15, round: 2.6, air: 0.15, run: 0.5 } },
  /* quick, high on the wall, and the tail let go at the top of it */
  { ...PLAIN, aim: 1.1, top: 0.03, foot: 0.4, pock: -0.4, tube: 1.2, likes: { snap: 0.8, carve: 0.15, slide: 2.4, round: 0.3, air: 1.1, run: 0.4 } },
];

/* How far ahead of where it will be a hand is, seconds. */
const AHEAD = 0.7;
/* and how long before the top of the wall they think of where the lip will be
 * by the time they are there. */
const RISE = 0.7;
/* How far down the line anybody reads a wave, m: the worst of them and the
 * best. What is past it comes as a surprise. */
const SIGHT = [30, 105];
const STEP = 3;
/* How much of the rail they give for being early or late to it. */
const TILT = 0.45;
/* When a board in the air is thrown round, seconds before the water. */
const SPIN_AT = 0.8;
/* What somebody with no eye for it at all is wrong by, about when the lip goes,
 * phases of it; and how much too far back in a barrel the greediest go. */
const OFF = 3;
const GREED = 1.8;
/* The same move again is worth less to a panel, and is duller to do. */
const STALE = 0.5;
/* and what can go wrong, which somebody taking no chances leaves alone */
const CHANCY = { air: 1, slide: 1, round: 1 };
/* How high up it each is done, of the wall. */
const TOPS = { snap: 0.9, slide: 0.88, carve: 0.74, round: 0.8 };

export class SurfBot {
  /* `push`, 0 to 1, is how much they want from this wave: half is a wave like
   * any other to somebody who is out there to surf, 1 is one they win the heat
   * on or lose it, and with none of it nobody is trying anything: they surf it
   * and come in, which is what says whether a wave can be surfed at all. */
  constructor(skill = 0.8, seed = 1, style = PLAIN, push = 0) {
    this.skill = skill;
    this.style = style;
    this.push = push;
    this.seed = (seed * 2654435761) >>> 0 || 1;
    this.st = {
      steer: 0, drive: 0, stall: 0, pop: false,
    };
    this.reset();
  }

  rnd() {
    this.seed = (Math.imul(this.seed ^ (this.seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return this.seed / 4294967296;
  }

  /* How wrong somebody is about something, -1 to 1 and mostly little; a good
   * eye is less wrong. */
  wrong() {
    return ((this.rnd() + this.rnd() + this.rnd()) / 1.5 - 1) * Math.max(0, 1.05 - this.skill) ** 1.5 * Math.min(1, 2 * this.push);
  }

  reset() {
    this.what = 'go';
    this.for = 0;
    this.goAt = -2.4 + 0.7 * this.rnd() * this.skill;
    this.flair = this.rnd();
    this.wait = 0;
    this.bored = 0;
    this.was = -3;
    this.gain = 0;
    /* what they have done on it, and what they are about to */
    this.done = {};
    this.move = 'carve';
    this.sent = false;
    /* how they are today, a little: nobody has the one ride in them */
    this.mood = {};
    for (const q of MOVES) {
      this.mood[q] = 0.65 + 0.7 * this.rnd();
    }
    this.eye = 1 + this.wrong();
    this.off = this.wrong();
    this.dare = this.greed();
    this.next = 1e3;
    this.long = 0;
    this.seen = 0;
  }

  /* How much further back in this barrel than can be got out of: as a rule no
   * further, and now and then a lot. That is how somebody good falls, and
   * somebody who has misread how much of it there is. */
  greed() {
    return (1 + GREED * 2 * this.push * this.rnd() ** 4) * (1 + 2 * Math.max(0, this.eye - 1.1));
  }

  /* How this wave is surfed. */
  way(bots) {
    if (this.bots !== bots || !this.W) {
      this.bots = bots;
      this.W = { ...WAY, ...bots };
    }
    return this.W;
  }

  to(what) {
    if (what === 'tube') {
      this.dare = this.greed();
    }
    this.what = what;
    this.for = 0;
    this.flair = this.rnd();
  }

  /*
   * WHAT IS COMING, down the line and as far as they can see: how far off the
   * next of it that will throw is, and how much of that there is, which is a
   * guess and theirs.
   */
  read(m) {
    const B = m.brk;
    const far = Math.min(SIGHT[0] + (SIGHT[1] - SIGHT[0]) * this.skill, B.zOut - m.z);
    let d = STEP;
    while (d < far && B.lineAt(m.k, m.z + d)[2] < 0.6) {
      d += STEP;
    }
    this.next = d < far ? d : 1e3;
    const from = d;
    while (d < far && B.lineAt(m.k, m.z + d)[2] >= 0.6) {
      d += STEP;
    }
    this.long = d < far ? (d - from) * this.eye : 1e3;
  }

  /*
   * AT THE FOOT OF IT, WITH A WALL IN FRONT: what to do with it. A move wants
   * the lip where it is good (a snap right under it, an air a moment before, a
   * cutback with room to come round in), a panel wants another than the last,
   * and they have what they would sooner do. The best of those is done.
   */
  choose(m, W, ph, pit) {
    const { style, skill } = this;
    const lead = ph + clamp(this.gain, -0.6, 0.6) * RISE;
    const near = Math.exp(-(((lead + 0.4) / 0.6) ** 2));
    const end = m.z > m.brk.zOut - W.last;
    const last = end && !this.sent && skill > 0.5;
    const good = {
      snap: 0.25 + 0.9 * near,
      carve: 0.75,
      slide: skill > 0.45 ? 0.15 + near : 0,
      round: lead < -0.75 ? 1.25 : 0.12,
      air: skill > 0.4 && pit < 0.55 && m.rel > 12 ? 1.5 * Math.sqrt(W.jump) * (last ? 1.6 : 1) * Math.exp(-(((lead + 0.75) / 0.45) ** 2)) : 0,
      run: pit < 0.4 && this.next > 24 && lead > -1.5 && !end ? W.run * 2.4 : 0,
    };
    let best = 'carve';
    let most = 0;
    for (const q of MOVES) {
      const v = good[q] * style.likes[q] * this.mood[q] * STALE ** (this.done[q] || 0) * (0.75 + 0.5 * this.rnd()) * (CHANCY[q] ? 2 * this.push : 1);
      if (v > most) {
        most = v;
        best = q;
      }
    }
    this.done[best] = (this.done[best] || 0) + 1;
    this.sent = this.sent || (best === 'air' && last);
    return best;
  }

  /* The rail that points the board the way it is going over the water it will
   * come down on, or with `way` -1 the other way round. */
  along(m, way) {
    const { S } = m;
    const ax = way * (m.vx - m.brk.speed - S.q * S.tx);
    const ay = way * (m.vy - S.q * S.ty - 3);
    const az = way * m.vz;
    const rx = m.fy * m.nz - m.fz * m.ny;
    const ry = m.fz * m.nx - m.fx * m.nz;
    const rz = m.fx * m.ny - m.fy * m.nx;
    return clamp(1.5 * Math.atan2(ax * rx + ay * ry + az * rz, ax * m.fx + ay * m.fy + az * m.fz), -1, 1);
  }

  /* The sticks, for a model at sea time t. */
  think(m, dt, t) {
    const { st, skill, style } = this;
    const B = m.brk;
    const W = this.way(B.spot.bots);
    this.for += dt;
    /* how fast the lip is catching them, or they it */
    this.gain += ((m.ph - this.was) / dt - this.gain) * Math.min(1, dt * 5);
    this.was = m.ph;
    st.steer = 0;
    st.drive = 0;
    st.stall = 0;
    st.pop = false;
    if (m.state === 'tow') {
      st.drive = m.ph > this.goAt + W.late + style.late + 0.5 * Math.max(0, this.push - 0.5) ? 1 : 0;
      this.what = 'drop';
      this.for = 0;
      this.gain = 0;
      return st;
    }
    if (m.state === 'air' && m.thrown) {
      return st;
    }
    if (m.state === 'air') {
      /* What there is time for, which is known as they leave the lip: over
       * once, round once, or a hand on the board and nothing else. Somebody
       * with less of an eye for it goes for one there is not the time for. */
      if (!this.up) {
        this.up = true;
        const left = m.airLeft() * (1 + 0.5 * this.wrong()) + 0.2 * (this.push - 0.5);
        const try_ = this.what === 'air' && skill > 0.5;
        this.over = try_ && this.flair > 0.7 && left > 1.15;
        this.spinTo = try_ && !this.over && this.flair > 0.3 && left > 0.95 ? Math.PI : 0;
        this.touch = 1 + 0.35 * this.wrong();
        this.hold = left > 0.8 && !this.over && this.flair < 0.85;
      }
      st.pop = this.hold && m.airMs > 160 && m.airLeft() > (this.spinTo ? SPIN_AT : 0.36);
      /* A board let go of half way round comes back to the way it is going, so
       * it is thrown late, to be round as the water gets there, and from half
       * way on it is steered: tail first down the hill it will land on. */
      if (this.spinTo && m.airLeft() < SPIN_AT * this.touch) {
        st.steer = Math.abs(m.spun) < 1.7 ? -1 : this.along(m, -1);
      } else if (!this.spinTo && !this.hold && !this.over && m.airLeft() < 0.6) {
        st.steer = this.along(m, 1);
      }
      if (this.over) {
        /* and the weight off it as the board comes round */
        st.stall = m.over < 6.285 ? 1 : 0;
        st.steer = st.stall ? 0 : this.along(m, 1);
      }
      return st;
    }
    this.up = false;
    if (m.state !== 'ride') {
      return st;
    }
    const pit = B.lineAt(m.k, m.z + 9)[2];
    this.seen -= dt;
    if (this.seen <= 0) {
      this.seen = 0.12;
      this.read(m);
    }
    /* a barrel there is enough of to be worth it, to them */
    const open = this.next < 12 && this.long > W.look * style.tube;
    /* where the lip is, as they see it */
    const ph = m.ph + OFF * this.off;
    const end = m.z > B.zOut - W.end;
    /* somewhere to be: how near the lip, for what it is doing */
    if (this.what === 'drop' && (m.high < 0.16 || this.for > W.drop)) {
      this.to('up');
    }
    if (this.what !== 'tube' && this.what !== 'drop' && pit > 0.62 && open && ph > -style.sit && !end && this.bored <= 0) {
      this.to('tube');
    }
    if ((this.what === 'up' || this.what === 'down') && pit > 0.62 && open && ph <= -style.sit && ph > -3.2 && m.high > 0.3 && !end) {
      /* a barrel behind it and not over it: turned back to, and not waited
       * for standing still */
      this.to('cut');
    }
    if (this.what === 'tube' && (m.left * this.eye < 9 || (!open && m.tube === 0))) {
      this.to('out');
    }
    /* a barrel that has not come is let go, and the face used, for a bit */
    this.bored -= dt;
    this.wait = this.what === 'tube' && m.tube === 0 ? this.wait + dt : 0;
    if (this.wait > 7 && ph < -0.3) {
      this.bored = 5;
      this.to('down');
    }
    if (this.what === 'run' && (pit > 0.45 || this.for > 4 + 7 * W.run * style.likes.run || end)) {
      this.to('away');
    }
    if (this.what === 'away' && (ph < -0.45 || (this.for > 1 && ph < 0.25))) {
      /* clear of it, and a turn is worth making */
      this.to('down');
    }
    if (this.what === 'out' && ph < 0.05) {
      this.to('down');
    }
    if ((this.what === 'up' || this.what === 'down') && ph < Math.max(W.turn, style.out) && m.fz > 0) {
      this.to('cut');
    }
    switch (this.what) {
      case 'drop':
        st.steer = m.trim(0.02, 0);
        st[W.drop < 1 ? 'stall' : 'drive'] = 1;
        break;
      case 'up': {
        const top = ph > 0.05 ? 0.6 : TOPS[this.move] - 0.06 * (1 - skill) + W.top + style.top + 0.04 * (this.push - 0.5);
        /* out in front they go up it steeper, which lets the wave come, and
         * with it on them flatter, which is quicker along it */
        const late = clamp((style.pock - ph - clamp(this.gain, -0.6, 0.6) * RISE) * TILT, -0.3, 0.55);
        st.steer = style.rail * m.trim(1.3 * style.aim, late);
        st.drive = late < -0.1 ? 1 : 0;
        if (m.high > top - m.climb * (W.lead ? Math.min(0.045, 0.82 * W.lead / m.h) : 0.045)) {
          this.to(this.move === 'round' ? 'cut' : 'down');
        }
        break;
      }
      case 'air':
        /* off the lip: up, crouched, and let go where it is steepest */
        st.steer = m.trim(1.6, 0.1);
        st.pop = m.high < 0.74;
        if (this.for > 1.8 || m.high > 0.82) {
          this.to('down');
        }
        break;
      case 'down':
        /* the turn at the top is all of the rail or as much as they care for,
         * and with the back foot down the tail goes. Down a mountain it is a
         * line across it: straight down one is thirty metres a second at the
         * foot, and nobody turns a board at that */
        st.steer = m.trim(0.05, 0.3 * clamp((m.h - 17) / 5, 0, 1)) * (this.move === 'carve' && m.high > 0.5 ? 0.8 : 1);
        st.drive = ph > 0 ? 1 : 0;
        if (this.move === 'slide' && this.for < 0.8 && m.high > 0.5) {
          st.steer = -1;
          st.stall = m.lean < -0.35 ? 1 : 0;
          st.drive = 0;
        }
        /* down in a crouch, and out of it along the wave at the bottom,
         * and not on the way up, where letting go of one is a jump */
        st.pop = skill > 0.55 && ph > -1.1 && m.rel < 17 && m.high < 0.52 && m.climb < 3;
        if (m.high < style.foot || (this.for > 1.6 && m.high < style.foot + 0.15)) {
          /* with the white water at its back there is no going up */
          if (ph > 0.25 && pit < 0.5) {
            this.to('away');
          } else {
            this.off = this.wrong();
            this.move = this.choose(m, W, ph, pit);
            this.to(this.move === 'air' || this.move === 'run' ? this.move : 'up');
          }
        }
        break;
      case 'cut':
        st.steer = -1;
        if (m.fz < -0.35 || ph > -0.6 || (this.for > 0.5 && m.high < 0.2)) {
          this.to('back');
        }
        break;
      case 'back':
        st.steer = ph > -1.5 || this.for > 1.4 ? 1 : 0;
        if (m.fz > 0.5) {
          this.to('down');
        }
        break;
      case 'tube': {
        /*
         * How deep: as deep as they dare, and no deeper than they can get out
         * of before it ends, which is a long way on from the back of a barrel.
         * And not where they are but where they will be: nobody drives when the
         * lip is over them who has not seen it coming. (`safe` is what somebody
         * who has to be told gets out of, and the good ones dare a bit more:
         * kept to it, they sat in the mouth of a big barrel and a clock that
         * looked at nothing got deeper. Where a spot is already surfed from far
         * back there is little further to go, and nobody got out of it.)
         */
        const deep = Math.min(0.7 + 0.65 * skill + W.deep + style.deep * (W.deep > 0 ? 0.3 : 1) + 0.2 * (this.push - 0.5), m.safe * (0.9 + 0.35 * skill) * this.dare);
        const at = m.ph + clamp(this.gain, -0.6, 0.6) * AHEAD;
        /* a small wave is waited for by all but stopping; a big one runs over
         * anybody who does */
        const big = B.size.h > 14;
        const least = W.slow * B.speed || 11.5;
        const slow = W.slow || big ? least : 6;
        const want = clamp((deep - at) * 0.9, -1, 1);
        st.stall = m.rel > (ph < -0.6 ? slow : least) ? clamp(want * (big ? 1.6 : 2), 0, 1) : 0;
        st.drive = clamp(-want * 3, 0, 1);
        st.steer = m.trim(ph > 0 ? 0.3 : 0.4, 0);
        /* (come to it from the top of the wall, down first: slowing down up
         * there is over the back of it with the barrel still to come) */
        if (m.high > 0.72 && m.tube === 0) {
          st.stall = 0;
          st.steer = m.trim(0.1, 0);
        }
        break;
      }
      case 'run': {
        /* right in front of it: back on the tail to let it come, and forward
         * as it does */
        const want = clamp((W.close + 0.1 + 0.22 * skill - ph - clamp(this.gain, -0.6, 0.6) * AHEAD) * 1.2, -1, 1);
        st.stall = m.rel > 0.85 * B.speed ? clamp(want, 0, 1) : 0;
        st.drive = clamp(-want * 2, 0, 1);
        st.steer = m.trim(0.4, 0);
        break;
      }
      case 'away':
        /* low and fast, with the legs, till there is wall in front of it */
        st.drive = 1;
        st.steer = m.trim(m.high < 0.3 ? 0.5 : 0.2, 0);
        st.pop = skill > 0.4 && m.high > 0.24 && m.rel < 24;
        break;
      default:
        st.drive = 1;
        st.steer = m.trim(0.36, 0);
    }
    const top = m.high > 0.85 && pit < 0.5 && m.z > B.zOut - 34;
    if (end && this.what !== 'tube' && (top || (m.z > B.zOut - 18 && ph < W.clear))) {
      /* the end of it: up, and over the back. From the top of it at once, for
       * there is no coming down from there before it shuts */
      st.steer = 1;
      st.stall = m.high > 0.7 ? 1 : 0;
    }
    return st;
  }
}
