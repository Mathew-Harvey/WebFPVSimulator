/*
 * surflesson.js: how to surf, taught by doing it. One move at a time, the key
 * for it with a ring round it, and the ring fills only as the move is really
 * made; nothing here is passed by reading. Which move comes next is up to the
 * wave: the barrel is asked for when there is one coming, the jump when there
 * is a lip to go off. A move once made is never asked for again.
 *
 * Manual has its own words for the moves the rail makes (`hand`): with nobody
 * trimming the board, the key Assisted has held down is a tap there, and
 * held it is a ride of three seconds.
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

const clamp = (v) => (v < 0 ? 0 : (v > 1 ? 1 : v));

/* `key` is what does it: go, back, left, right or crouch, which the page
 * writes as the pilot's own keys, stick or buttons. `then` is a second one,
 * and `hand` what is said of it in Manual. */
export const MOVES = [
  { id: 'rope', key: 'go', says: 'Let go of the rope' },
  {
    id: 'down', key: 'left', says: 'Drop down the face', hand: 'Tap it to drop down the face, then level out',
  },
  {
    id: 'up', key: 'right', says: 'Turn hard, back up to the lip', hand: 'Hold it to turn up, and let go before the top',
  },
  {
    id: 'turn', key: 'left', says: 'Throw it round at the top', hand: 'Throw it round at the top, then level out',
  },
  { id: 'pump', key: 'crouch', says: 'Hold it down the face, let go at the bottom: a pump' },
  {
    id: 'tube', key: 'back', says: 'Slow down, and let the barrel cover you', hand: 'Slow down, and let go once you are covered',
  },
  { id: 'air', key: 'crouch', then: 'right', says: 'Hold it on the way up, let go at the lip' },
  /* Asked for on the water it is a jump that is wanted first: the key for the
   * flip alone, held down there, only slowed them until the lip shut. */
  {
    id: 'flip', key: 'back', says: 'In the air: lean back and flip it', first: { key: 'crouch', then: 'right', says: 'Jump off the lip again, then lean back in the air' },
  },
  /* Only where the wave crumbles, and there it is what is scored: nobody finds
   * out by themselves that being chased is what the marks are for. */
  {
    id: 'run', key: 'go', says: 'Now stay just ahead of it', runs: true, far: { key: 'back', says: 'Slow down, and let the white water chase you' },
  },
];
const FIRST = ['rope', 'down', 'up', 'turn'];
/* How long a move stays up, ticked, before the next. */
const SHOWN = 1.1;
/* How long in front of the white water is having done it, s. */
const RUN_S = 2;
/* A card that has been up this long and not been done is in the way: it goes,
 * and is not back for a good part of a wave, s. The bikes and the cars have
 * the same rule (./lesson.js). */
const ASKED = 9;
const LET_BE = 25;
/* The other way held for this long is the wrong key, and the card shakes its
 * head at it once. Till then nothing said so to somebody who had the two mixed
 * up, s. */
const MIXED = 0.3;

export class SurfLesson {
  constructor(done = []) {
    this.done = new Set((Array.isArray(done) ? done : []).filter((id) => MOVES.some((m) => m.id === id)));
    this.now = null;
    this.ring = 0;
    this.tick = 0;
    this.asked = 0;
    this.most = 0;
    this.rest = new Map();
    /* whether these waves are ones to run ahead of, and whether the white water
     * is still too far behind for that */
    this.runs = false;
    this.far = true;
    this.mixed = 0;
  }

  get wrong() {
    return this.mixed > MIXED;
  }

  get over() {
    return this.tick <= 0 && MOVES.every((m) => this.done.has(m.id) || (m.runs && !this.runs));
  }

  skip() {
    for (const m of MOVES) {
      this.done.add(m.id);
    }
    this.now = null;
    this.tick = 0;
  }

  /* What to ask for, where the surfer is now. */
  next(m, pit) {
    const left = (id) => !this.done.has(id) && !this.rest.has(id);
    if (m.state === 'tow') {
      return left('rope') ? 'rope' : null;
    }
    if (m.state === 'air') {
      /* off a step in the face, or thrown at the drop: that is no jump they
       * made, and the card went from the drop to one about jumping and back */
      if (FIRST.some((id) => id !== 'rope' && left(id))) {
        return this.now === 'rope' ? null : this.now;
      }
      return left('air') ? 'air' : (left('flip') ? 'flip' : null);
    }
    if (m.state !== 'ride') {
      return null;
    }
    if (m.tube > 0) {
      /* in there is no place to be told about anything else, a turn at the
       * top least of all */
      return left('tube') ? 'tube' : null;
    }
    const first = FIRST.find((id) => id !== 'rope' && left(id));
    if (first) {
      return first;
    }
    if (left('tube') && (m.tube > 0 || (pit > 0.6 && m.ph > -3.5))) {
      return 'tube';
    }
    if (this.runs && left('run') && !(pit > 0.6)) {
      return 'run';
    }
    /* a jump is asked for where the lip throws anybody that far, and a flip
     * where there is time for one: on a mountain neither, and somebody told to
     * went over the back of it, wave after wave */
    const lift = m.lift || 9;
    return ['pump', 'air', 'flip', 'tube'].find((id) => left(id) && (id !== 'tube' || pit > 0.6) && (id !== 'air' || lift > 7) && (id !== 'flip' || lift >= 8)) || null;
  }

  /*
   * Once a frame, `dt` in seconds. `did` is what happened in it: the names of
   * the moves the model says were made, and `st` their hands, right up the
   * wave. True when something was learnt.
   */
  look(dt, m, pit, did, st = null) {
    let learnt = false;
    const ask = this.tick <= 0 && st && m.state === 'ride' && this.now;
    const other = ask && ((ask === 'down' && st.steer > 0.5) || (ask === 'up' && st.steer < -0.5)
      || ((ask === 'tube' || (ask === 'run' && this.far)) && m.tube === 0 && st.drive > 0.5 && st.stall < 0.2));
    this.mixed = other ? this.mixed + dt : 0;
    for (const id of did) {
      if (!this.done.has(id)) {
        this.done.add(id);
        learnt = true;
        if (id === this.now) {
          this.tick = SHOWN;
          this.ring = 1;
        }
      }
    }
    if (this.tick > 0) {
      this.tick -= dt;
      if (this.tick > 0) {
        return learnt;
      }
    }
    for (const [k, s] of this.rest) {
      if (s > dt) {
        this.rest.set(k, s - dt);
      } else {
        this.rest.delete(k);
      }
    }
    const id = this.next(m, pit);
    if (id !== this.now) {
      this.now = id;
      this.ring = 0;
      this.asked = 0;
      this.most = 0;
    }
    if (!id) {
      return learnt;
    }
    /* how much of it is done */
    let r = 0;
    if (id === 'rope') {
      r = clamp((m.ph + 5.4) / 3.4) * 0.5;
    } else if (id === 'down') {
      r = clamp((0.62 - m.high) / 0.34);
    } else if (id === 'up') {
      r = clamp((m.high - 0.12) / 0.5);
    } else if (id === 'turn') {
      r = m.climb < 2 && m.high > 0.4 ? clamp(Math.abs(m.turn.yaw) / 1.1) * 0.8 : 0;
    } else if (id === 'pump') {
      r = m.high < 0.55 ? 0.85 * m.load : 0;
    } else if (id === 'tube') {
      r = m.tube > 0 ? 0.6 + 0.4 * clamp(m.tube) : 0.6 * clamp((m.ph + 3.2) / 3.6);
    } else if (id === 'air') {
      r = m.state === 'air' ? 0.8 : 0.7 * m.load;
    } else if (id === 'run') {
      /* let it come, and then go: told only to go they went, and for the whole
       * of the wave there was nothing behind them */
      this.far = this.far ? m.ph < 0.05 : m.ph < -0.6;
      r = this.far ? 0.4 * clamp((m.ph + 3) / 3) : 0.4 + 0.6 * clamp(m.run / RUN_S);
    } else if (id === 'flip') {
      r = 0.9 * clamp(m.over / 6.28);
    }
    /* It is waited for while they are getting on with it: a barrel takes ten
     * seconds to come to somebody who has slowed down for one, and to be told
     * nothing half way there was to be told they had it wrong. The rope has its
     * own end, and what is half done is not taken away. */
    this.asked += r > this.most ? 0 : dt;
    this.most = Math.max(this.most, r);
    if (id !== 'rope' && this.asked > ASKED && this.ring < 0.5) {
      this.rest.set(id, LET_BE);
    }
    this.ring = r > this.ring ? r : this.ring + (r - this.ring) * Math.min(1, dt * 5);
    if ((id === 'down' && m.high < 0.28) || (id === 'up' && m.high > 0.6) || (id === 'tube' && m.tube > 0.9) || (id === 'run' && m.run > RUN_S)) {
      this.done.add(id);
      this.tick = SHOWN;
      this.ring = 1;
      return true;
    }
    return learnt;
  }
}
