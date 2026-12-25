/*
 * A CAR GOING BY, in its own engine's voice and with its own tyres howling,
 * louder and to the side it is on, its note up as it comes and down as it
 * goes. For the film a pilot made of them (../game/reel.js), where it is the
 * nearest one, and for the pilot while they make it (Flypast), where it is the
 * nearest two.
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
import { CarSound, ready } from './carsound.js';
import { P } from './drawncar.js';

/* Where it is half as loud as beside it, metres: a car is a clear thing to
 * hear from sixty, its engine more than its tyres (./carsound.js). */
const HALF = 22;

export class PassingCar {
  /* `who(k)`: { voice, redline } of the kth car. */
  constructor(audio, who, level = 0.5) {
    this.level = level;
    this.audio = audio;
    this.who = who;
    /* one for each engine there is, made once, and what it was last told of
     * whoever has it: the pair that goes by is two of them, and the nearer
     * changes from bend to bend */
    this.sounds = new Map();
    this.sound = null;
  }

  /* The engine of the kth car. */
  of(k) {
    const { voice, redline } = this.who(k);
    let s = this.sounds.get(voice);
    if (!s) {
      s = new CarSound(this.audio, {
        voice, redline, lite: true, level: this.level,
      });
      s.of = {
        k: -1, d: 0, rpm: 900, load: 0, v: 0, howl: 0, cut: 0, near: 0, side: 0, closing: 0,
      };
      this.sounds.set(voice, s);
    }
    return s;
  }

  /* One of them told where its car is, and the others let be. `near`: { k,
   * d metres, v m/s, revs 0 to 1, throttle 0 to 1, side, and slide 0 to 1 for
   * one that drifts }, and `much` how much of it is let through. */
  tell(sound, dtMs, near, quiet, much = 1) {
    const H = sound.of;
    if (H.k !== near.k) {
      /* another car: how fast it comes is asked of it from here on */
      H.k = near.k;
      H.d = near.d;
    }
    const to = dtMs > 0 ? ((H.d - near.d) * 1000) / dtMs : 0;
    H.closing += (Math.max(-60, Math.min(60, to)) - H.closing) * (dtMs / (dtMs + 90));
    H.rpm = near.revs * sound.redline;
    H.load = near.throttle;
    H.v = near.v;
    H.howl = near.slide > 0 ? 2 + 8 * near.slide : 0;
    H.d = near.d;
    H.near = much / (1 + (near.d / HALF) ** 1.2);
    H.side = near.side || 0;
    sound.frame(dtMs, H, quiet || near.d > 220);
  }

  hush(sound, dtMs) {
    sound.of.k = -1;
    sound.frame(dtMs, sound.of, true);
  }

  /* The one car there is to hear. */
  frame(dtMs, near, quiet) {
    const sound = near.k < 0 ? null : this.of(near.k);
    if (this.sound && sound !== this.sound) {
      this.hush(this.sound, dtMs);
    }
    this.sound = sound;
    if (sound) {
      this.tell(sound, dtMs, near, quiet);
    }
  }

  dispose() {
    for (const s of this.sounds.values()) {
      s.dispose();
    }
    this.sounds.clear();
    this.sound = null;
  }
}

/* As far as one is heard over the quad's own motors, and how often it is asked
 * where it is: eight or nine times a second, and every sound glides from one to the
 * next (./carsound.js). It is the asking that costs, on a machine that
 * is drawing: a function run so seldom is a slow one each time. */
const HEARD = 140;
const EVERY = 117;
/* The further of the two that are heard is asked every third time, in the
 * nearer one's place, and every fifth while that one is right here and is all
 * there is to hear: it moves the less, and two cost what one did. One car
 * at a time was a hole in the sound of a pack whenever the nearest changed,
 * with ten of them on the road and nothing heard of nine. */
const SECOND = 3;
const HERE = 25;
/* And it is under the nearer one, or two side by side are over full scale. */
const UNDER = 0.65;

/*
 * The cars a map drives round, heard from the quad that films them. `dh` is the
 * map's `downhill`: its cars (`bikes`, the drift cars' film or the race's) and
 * whose voice is whose (`passing`). Main calls it once a frame and it answers
 * most of them with one comparison.
 */
export class Flypast {
  constructor(dh) {
    this.dh = dh;
    this.car = null;
    this.cars = [];
    this.wait = 0;
    this.seen = 0;
    this.todo = null;
    this.made = false;
    this.near = {
      k: -1, d: 0, v: 0, revs: 0, throttle: 0, side: 0, slide: 0,
    };
    /* the two that are heard, as { sound, i the car, wait ms since
     * it was asked, hx and hz the way it pointed then } */
    this.ears = [0, 1].map(() => ({
      sound: null, i: -1, wait: 0, hx: 1, hz: 0,
    }));
    this.turn = 0;
    this.voices = [];
    this.fresh = 0;
  }

  /* Everything on the road, as { on, pose }: friends' cars too, and there are
   * more of those when somebody comes. */
  cast() {
    const { set, guests, bikes } = this.dh.bikes;
    const n = set ? set.drawn.length + guests.list.length : bikes.length;
    if (n !== this.cars.length) {
      this.voices.length = 0;
      this.cars = set ? [...set.drawn.map((c) => ({ is: c, pose: c.drawn.pose })), ...guests.list.map((g) => ({ is: g, pose: g.car.pose }))]
        : bikes.map((b) => ({ is: b, pose: b.pose }));
    }
    return this.cars;
  }

  hear(audio, dtMs, camera, quiet) {
    this.wait += dtMs;
    if (this.wait < (this.made ? EVERY : 33) || !audio || !audio.ctx || !audio.preMaster) {
      return;
    }
    const dt = this.wait;
    this.wait = 0;
    const cars = this.cast();
    if (!this.car) {
      this.car = this.dh.passing(audio, 0.8);
      this.todo = cars.map((c, k) => k);
    }
    if (this.todo.length) {
      /* the engines are made before one is heard, a piece at a time: all at
       * once is a frame or two, and somebody may be flying by then */
      if (!ready(audio.ctx, this.car.who(this.todo[0]).voice)) {
        this.car.of(this.todo.shift());
        this.made = !this.todo.length;
      }
      return;
    }
    if (audio.ctx.state !== 'running') {
      return;
    }
    const [A, B] = this.ears;
    if (quiet) {
      this.drop(A, dt);
      this.drop(B, dt);
      return;
    }
    A.wait += dt;
    B.wait += dt;
    const e = camera.matrixWorld.elements;
    /* the nearest, and every third time the nearest of those with another
     * engine than that one has, in its place */
    const first = this.pick(cars, e, null, A);
    if (first < 0) {
      this.drop(A, dt);
      this.drop(B, dt);
      return;
    }
    const a = this.voice(first);
    if (B.sound === a) {
      /* they have changed places, and neither is heard to */
      this.ears.reverse();
    }
    const [N, F] = this.ears;
    if (N.sound !== a) {
      this.drop(N, dt);
      N.sound = a;
    }
    this.turn += 1;
    if (this.turn >= (this.near.d < HERE ? SECOND + 2 : SECOND)) {
      this.turn = 0;
      /* (a friend may have got into another car) */
      this.voices[this.fresh] = null;
      this.fresh = (this.fresh + 1) % cars.length;
      const second = this.pick(cars, e, a, F);
      const b = second < 0 ? null : this.voice(second);
      if (F.sound !== b) {
        this.drop(F, dt);
        F.sound = b;
      }
      if (b) {
        this.ask(F, second, cars[second], e, UNDER);
        return;
      }
    }
    this.ask(N, first, cars[first], e);
  }

  voice(i) {
    let s = this.voices[i];
    if (!s) {
      s = this.car.of(i);
      this.voices[i] = s;
    }
    return s;
  }

  /* The nearest car, of those with another engine than `not`. The one that is
   * heard stays it till another is well nearer: a pair side by side is not
   * two engines taking turns. */
  pick(cars, e, not, ear) {
    let best = HEARD * HEARD;
    let k = -1;
    for (let i = 0; i < cars.length; i += 1) {
      if (cars[i].is.on && !(not && this.voice(i) === not)) {
        const { pose } = cars[i];
        const x = pose[P.x] - e[12];
        const y = pose[P.y] - e[13];
        const z = pose[P.z] - e[14];
        const d = (x * x + y * y + z * z) * (i === ear.i ? 0.6 : 1);
        if (d < best) {
          best = d;
          k = i;
        }
      }
    }
    return k;
  }

  drop(ear, dt) {
    if (ear.sound) {
      this.car.hush(ear.sound, dt);
      ear.sound = null;
    }
    ear.i = -1;
    ear.wait = 0;
  }

  ask(ear, i, car, e, much = 1) {
    const { pose } = car;
    const N = this.near;
    const x = pose[P.x] - e[12];
    const y = pose[P.y] - e[13];
    const z = pose[P.z] - e[14];
    const fresh = ear.i !== i;
    const dt = Math.min(400, ear.wait);
    ear.i = i;
    ear.wait = 0;
    N.k = i;
    N.d = Math.sqrt(x * x + y * y + z * z);
    N.v = pose[P.speed];
    N.revs = pose[P.revs];
    N.throttle = pose[P.throttle];
    N.slide = this.dh.kind === 'drift' ? Math.max(pose[P.smokeL], pose[P.smokeR]) : this.lean(ear, pose, fresh, dt);
    N.side = (x * e[0] + y * e[1] + z * e[2]) / (N.d || 1);
    this.car.tell(ear.sound, dt, N, false, much);
  }

  /* What the tyres of a race car say in a bend, 0 to 1. A film has no tyres,
   * only where the car was: how fast it comes round at the speed it does is
   * how hard it leans on them, and past a little more than its own weight
   * they are heard. */
  lean(ear, pose, fresh, dtMs) {
    const turn = Math.abs(pose[P.hx] * ear.hz - pose[P.hz] * ear.hx);
    ear.hx = pose[P.hx];
    ear.hz = pose[P.hz];
    if (fresh || !(dtMs > 0)) {
      return 0;
    }
    const g = (pose[P.speed] * turn * 1000) / dtMs / 9.81;
    return g > 1.15 ? Math.min(0.45, (g - 1.15) * 0.5) : 0;
  }

  dispose() {
    if (this.car) {
      this.car.dispose();
      this.car = null;
    }
    this.voices.length = 0;
    for (const ear of this.ears) {
      ear.sound = null;
      ear.i = -1;
    }
  }
}
