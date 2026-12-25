/*
 * horn.js: the horn, and whoever sounds theirs back. Everybody who has sat in
 * a car with a horn in it presses it to see what happens, and here nothing
 * did. A rival who is near enough to have heard answers, each manner with a
 * horn of its own (./wits.js), and the people beside the road like it.
 *
 *   H = new Horn()
 *   H.toot(sound)                yours, on a ../../car/carsound.js or null. False when the last is not over
 *   H.ask(sound)                 they sound theirs, unasked
 *   H.frame(ms, near, manner)    once a frame: how far off a rival is, m, or
 *                                Infinity. True while theirs is sounding
 *
 * Two notes at once through a tin trumpet: made as it is pressed, gone when it
 * is over, and nothing at all of it between.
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

/* what each has: two notes, Hz, how dull, Hz, and its toots, from and for, s */
const MINE = { notes: [415, 523], dull: 2400, toots: [[0, 0.1], [0.16, 0.3]] };
const THEIRS = {
  bold: { notes: [349, 440], dull: 3200, toots: [[0, 0.09], [0.13, 0.09], [0.26, 0.5]] },
  tidy: { notes: [523, 659], dull: 2200, toots: [[0, 0.13]] },
  late: { notes: [466, 587], dull: 2600, toots: [[0, 0.34], [0.42, 0.1]] },
  cool: { notes: [233, 294], dull: 1300, toots: [[0, 0.75]] },
};
/* a car's length off it is as loud as yours; past this nobody hears it, m */
const HEARD = 45;
/* how long until they answer, and until they would again, ms */
const THINKS = 520;
const RESTS = 4200;

const long = (h) => {
  const [at, on] = h.toots[h.toots.length - 1];
  return (at + on) * 1000;
};

export class Horn {
  constructor() {
    this.sound = null; // the last asked for: a car changes its own
    this.mine = 0; // ms left of yours
    this.due = 0; // ms until theirs
    this.theirs = 0; // ms left of it
    this.rest = 0;
    this.asked = false;
    this.n = 0;
  }

  blow({ notes, dull, toots }, level) {
    const S = this.sound;
    if (!S || !S.on || S.ctx.state !== 'running') {
      return;
    }
    const c = S.ctx;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = dull;
    f.Q.value = 2.5;
    const g = c.createGain();
    const t = c.currentTime + 0.005;
    g.gain.setValueAtTime(0, t);
    for (const [at, on] of toots) {
      g.gain.setTargetAtTime(level, t + at, 0.008);
      g.gain.setTargetAtTime(0, t + at + on, 0.018);
    }
    f.connect(g);
    g.connect(S.out);
    const [at, on] = toots[toots.length - 1];
    const all = notes.map((hz) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz;
      o.connect(f);
      o.start(t);
      o.stop(t + at + on + 0.15);
      return o;
    });
    all[0].onended = () => {
      all.forEach((o) => o.disconnect());
      f.disconnect();
      g.disconnect();
    };
  }

  toot(sound) {
    if (this.mine > 0) {
      return false;
    }
    this.mine = long(MINE);
    this.asked = true;
    this.sound = sound;
    this.blow(MINE, 0.16);
    return true;
  }

  /* From beside the road, with nobody driving: they want you. */
  call(sound, manner) {
    this.sound = sound;
    this.blow(THEIRS[manner], 0.09);
  }

  /* A friend's, each their own, from as far off as they are. */
  friend(sound, id, far) {
    if (far < HEARD * 2) {
      this.sound = sound;
      const all = Object.values(THEIRS);
      this.blow(all[Math.abs(id) % all.length], 0.16 / (1 + far / 14));
    }
  }

  /* They sound it with nobody having asked: you are past them. */
  ask(sound) {
    this.sound = sound;
    this.asked = true;
  }

  frame(ms, near, manner) {
    this.mine -= ms;
    this.rest -= ms;
    this.theirs -= ms;
    if (this.asked) {
      this.asked = false;
      if (near < HEARD && this.rest <= 0 && this.due <= 0) {
        this.due = THINKS;
      }
    }
    if (this.due > 0) {
      this.due -= ms;
      if (this.due <= 0 && near < HEARD) {
        const h = THEIRS[manner] || THEIRS.bold;
        this.n += 1;
        this.rest = RESTS;
        this.theirs = long(h) + 500;
        this.blow(h, 0.15 / (1 + near / 14));
      }
    }
    return this.theirs > 0;
  }
}
