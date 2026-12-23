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
 * of the same: to the same tenth of the wall, off the same foot of it. Nobody
 * surfs like anybody else, and from a boat it is how they are told apart, so
 * each of the lineup (NAMES in ../maps/surf/takes.js, in that order) has their
 * own; nobody in particular has PLAIN.
 *   aim    how straight up it they go, and `rail` how hard they lean on it to
 *   top    how much higher they take a turn, of the wall
 *   foot   how low they go for one
 *   jump   how much oftener they go off the lip than the wave asks for, `run`
 *          how much oftener in front of the white water
 *   back   how much sooner they come back to it, seconds of the lip, once they
 *          are out in front
 *   deep   how much further back in a barrel they sit
 */
const PLAIN = {
  aim: 1, rail: 1, top: 0, foot: 0.3, jump: 1, run: 1, back: 0, deep: 0,
};
export const STYLES = [
  /* long lines drawn slowly, and never the top of it when the middle will do */
  { ...PLAIN, aim: 0.72, rail: 0.7, top: -0.13, foot: 0.24, jump: 0.3, run: 1.5 },
  /* all the way down and straight up at it */
  { ...PLAIN, aim: 1.35, top: 0.03, foot: 0.17, jump: 0.5, run: 0.6 },
  /* there for the barrels */
  { ...PLAIN, aim: 0.9, foot: 0.32, jump: 0.5, run: 0.5, back: 0.5, deep: 0.12 },
  /* there for the air */
  { ...PLAIN, aim: 1.2, top: 0.02, foot: 0.27, jump: 2.4, run: 0.7 },
  /* out on the shoulder and back again */
  { ...PLAIN, aim: 0.85, rail: 0.85, top: -0.05, back: 0.8, jump: 0.6 },
  /* quick, high on the wall, and never at the bottom of it */
  { ...PLAIN, aim: 1.1, top: 0.02, foot: 0.44, back: 0.2, jump: 1.3 },
];

/* How far ahead of where it will be a hand is, seconds. */
const AHEAD = 0.7;

export class SurfBot {
  constructor(skill = 0.8, seed = 1, style = PLAIN) {
    this.skill = skill;
    this.style = style;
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

  reset() {
    this.what = 'go';
    this.for = 0;
    this.goAt = -2.4 + 0.7 * this.rnd() * this.skill;
    this.flair = this.rnd();
    this.sent = false;
    this.puffed = false;
    this.wait = 0;
    this.bored = 0;
    this.was = -3;
    this.gain = 0;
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
    this.what = what;
    this.for = 0;
    this.flair = this.rnd();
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
      st.drive = m.ph > this.goAt + W.late ? 1 : 0;
      this.what = 'drop';
      this.for = 0;
      this.gain = 0;
      return st;
    }
    if (m.state === 'air' && m.thrown) {
      return st;
    }
    if (m.state === 'air') {
      /* a hand on the board while there is air under it */
      st.pop = this.flair > 0.35 && this.flair < 0.85 && m.airMs > 160 && m.airLeft() > 0.36;
      st.steer = this.spinTo && Math.abs(m.spun) < this.spinTo - 0.5 ? -1 : 0;
      if (m.airMs < 100) {
        this.over = this.flair > 0.8 && m.airLeft() > 1.05 && skill > 0.6;
      }
      if (this.over) {
        /* over once, and the weight off it as the board comes round */
        st.pop = false;
        st.steer = 0;
        st.stall = m.over < 5.9 ? 1 : 0;
      }
      return st;
    }
    if (m.state !== 'ride') {
      return st;
    }
    const pit = B.lineAt(m.k, m.z + 9)[2];
    const far = B.lineAt(m.k, m.z + W.look)[2];
    const { ph } = m;
    const end = m.z > B.zOut - W.end;
    /* somewhere to be: how near the lip, for what it is doing */
    if (this.what === 'drop' && (m.high < 0.16 || this.for > W.drop)) {
      this.to('up');
    }
    if (this.what !== 'tube' && this.what !== 'drop' && pit > 0.62 && far > 0.6 && ph > -1.8 && !end && this.bored <= 0) {
      this.to('tube');
    }
    if ((this.what === 'up' || this.what === 'down') && pit > 0.62 && far > 0.6 && ph <= -1.8 && ph > -3.2 && m.high > 0.3 && !end) {
      /* a barrel behind it and not over it: turned back to, and not waited
       * for standing still */
      this.to('cut');
    }
    if (this.what === 'tube' && (m.left < 9 || (far < 0.6 && m.tube === 0))) {
      this.to('out');
    }
    /* a barrel that has not come is let go, and the face used, for a bit */
    this.bored -= dt;
    this.wait = this.what === 'tube' && m.tube === 0 ? this.wait + dt : 0;
    if (this.wait > 7) {
      this.bored = 5;
      this.to('down');
    }
    if (this.what === 'run' && (pit > 0.45 || this.for > 6 || end)) {
      this.to('away');
    }
    if (this.what === 'away' && (ph < -0.45 || (this.for > 4 && ph < 0.25))) {
      /* clear of it, and a turn is worth making */
      this.to('down');
    }
    if (this.what === 'out' && ph < 0.05) {
      this.to('down');
    }
    if ((this.what === 'up' || this.what === 'down') && ph < W.turn + style.back && m.fz > 0) {
      this.to('cut');
    }
    switch (this.what) {
      case 'drop':
        st.steer = m.trim(0.02, 0);
        st[W.drop < 1 ? 'stall' : 'drive'] = 1;
        break;
      case 'up': {
        const top = ph > 0.05 ? 0.6 : 0.84 + 0.08 * skill + W.top + style.top;
        st.steer = style.rail * m.trim(1.3 * style.aim, 0);
        if (m.high > top - m.climb * (W.lead ? Math.min(0.045, W.lead / m.h) : 0.045)) {
          this.to('down');
        }
        break;
      }
      case 'air':
        /* off the lip: up, crouched, and let go where it is steepest */
        st.steer = m.trim(1.6, 0.1);
        st.pop = m.high < 0.74;
        this.spinTo = this.flair > 0.6 ? Math.PI : 0;
        if (this.for > 1.8 || m.high > 0.8) {
          this.to('down');
        }
        break;
      case 'down':
        st.steer = m.trim(0.05, 0);
        st.drive = ph > -1 ? 1 : 0.3;
        /* down in a crouch, and out of it along the wave at the bottom,
         * and not on the way up, where letting go of one is a jump */
        st.pop = skill > 0.55 && ph > -1.1 && m.rel < 17 && m.high < 0.52 && m.climb < 3;
        if (m.high < style.foot || (this.for > 1.6 && m.high < style.foot + 0.15)) {
          /* the last of the wave is there to be hit */
          const last = m.z > B.zOut - W.last && !this.sent && skill > 0.5;
          const jump = ph < -0.7 && pit < 0.5 && skill > 0.4 && (last || this.rnd() < W.jump * style.jump);
          this.sent = this.sent || (jump && last);
          /* one run and then a turn: running all the way is one thing done */
          const run = !jump && !this.puffed && pit < 0.4 && far < 0.5 && ph > -2 && this.rnd() < W.run * style.run;
          this.puffed = run;
          /* with the white water at its back there is no going up */
          const shut = !jump && !run && ph > 0.25 && pit < 0.5;
          this.to(jump ? 'air' : (run ? 'run' : (shut ? 'away' : 'up')));
        }
        break;
      case 'cut':
        st.steer = -1;
        if (m.fz < -0.35 || ph > -1.4) {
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
         * looked at nothing got deeper.)
         */
        const deep = Math.min(0.7 + 0.65 * skill + W.deep + style.deep, m.safe * (0.9 + 0.35 * skill));
        const at = ph + clamp(this.gain, -0.6, 0.6) * AHEAD;
        /* a small wave is waited for by all but stopping; a big one runs over
         * anybody who does */
        const big = B.size.h > 14;
        const least = W.slow * B.speed || 11.5;
        const slow = W.slow || big ? least : 6;
        const want = clamp((deep - at) * 0.9, -1, 1);
        st.stall = m.rel > (ph < -0.6 ? slow : least) ? clamp(want * (big ? 1.6 : 2), 0, 1) : 0;
        st.drive = clamp(-want * 3, 0, 1);
        st.steer = m.trim(ph > 0 ? 0.3 : 0.4, 0);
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
