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

export class SurfBot {
  constructor(skill = 0.8, seed = 1) {
    this.skill = skill;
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
    this.wait = 0;
    this.bored = 0;
  }

  to(what) {
    this.what = what;
    this.for = 0;
    this.flair = this.rnd();
  }

  /* The sticks, for a model at sea time t. */
  think(m, dt, t) {
    const { st, skill } = this;
    const B = m.brk;
    this.for += dt;
    st.steer = 0;
    st.drive = 0;
    st.stall = 0;
    st.pop = false;
    if (m.state === 'tow') {
      st.drive = m.ph > this.goAt ? 1 : 0;
      this.what = 'drop';
      this.for = 0;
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
    const pit2 = B.lineAt(m.k, m.z + 26)[2];
    const far = B.lineAt(m.k, m.z + 44)[2];
    const { ph } = m;
    const end = m.z > B.zOut - 40;
    /* somewhere to be: how near the lip, for what it is doing */
    if (this.what === 'drop' && (m.high < 0.16 || this.for > 2.2)) {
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
    if (this.what === 'tube' && (far < 0.6 || end)) {
      this.to('out');
    }
    /* a barrel that has not come is let go, and the face used, for a bit */
    this.bored -= dt;
    this.wait = this.what === 'tube' && m.tube === 0 ? this.wait + dt : 0;
    if (this.wait > 7) {
      this.bored = 5;
      this.to('down');
    }
    if (this.what === 'out' && ph < 0.05) {
      this.to('down');
    }
    if ((this.what === 'up' || this.what === 'down') && ph < -2.2 && m.fz > 0) {
      this.to('cut');
    }
    switch (this.what) {
      case 'drop':
        st.steer = m.trim(0.02, 0);
        st.drive = 1;
        break;
      case 'up': {
        const top = ph > 0.05 ? 0.6 : 0.84 + 0.08 * skill;
        st.steer = m.trim(1.3, 0);
        if (m.high > top - m.climb * 0.045) {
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
        /* down in a crouch, and out of it along the wave at the bottom */
        st.pop = skill > 0.55 && ph > -1.1 && m.rel < 17 && m.high < 0.52;
        if (m.high < 0.3 || (this.for > 1.6 && m.high < 0.45)) {
          /* the last of the wave is there to be hit */
          const last = m.z > B.zOut - 62 && !this.sent && skill > 0.5;
          const jump = ph < -0.7 && pit < 0.5 && skill > 0.4 && (last || this.rnd() < 0.34);
          this.sent = this.sent || (jump && last);
          this.to(jump ? 'air' : 'up');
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
        const deep = 0.55 + 0.6 * skill;
        /* a small wave is waited for by all but stopping; a big one runs over
         * anybody who does */
        const big = B.size.h > 14;
        const slow = big ? 11.5 : 6;
        const want = clamp((deep - ph) * 0.9, -1, 1);
        st.stall = m.rel > (ph < -0.6 ? slow : 11.5) ? clamp(want * (big ? 1 : 2), 0, 1) : 0;
        st.drive = clamp(-want * 2, 0, 1);
        st.steer = m.trim(ph > 0 ? 0.3 : 0.4, 0);
        break;
      }
      default:
        st.drive = 1;
        st.steer = m.trim(0.36, 0);
    }
    if (end && m.z > B.zOut - 18 && this.what !== 'tube') {
      /* the end of it: up, and over the back */
      st.steer = 1;
      st.stall = m.high > 0.7 ? 1 : 0;
    }
    return st;
  }
}
