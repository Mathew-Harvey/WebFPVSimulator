/*
 * reel.js: the film a pilot shot on a downhill course, watched back. The
 * owner, 2026-12-22: "you should be able to view the film that was taken
 * either by you orof you", "the film should be of your actual run".
 *
 * So it is the take itself and not a new one: while the judge's take runs,
 * the Tape keeps the lens the pilot saw through and every rider on the hill
 * as they were drawn, sixty times a second, and the Reel puts both back. A
 * rider's own film is src/game/ride.js; the screen both are watched on is
 * src/ui/filmscreen.js.
 *
 * The tape is one block of numbers made when the round is, a few megabytes,
 * so keeping it asks nothing of the garbage collector in flight: a frame
 * copies a couple of hundred numbers and is done.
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

import * as THREE from 'three';
import { RideSound, hearAt } from './ridesound.js';
import { earOf } from './ridecrowd.js';
import { TAKE_MS } from './film.js';
import { FilmScreen } from '../ui/filmscreen.js';

/* The least time between two moments kept, and room for a take at that,
 * with a second over. */
const EVERY_MS = 15;
/* t, the lens's place, its turn, its angle. */
const HEAD = 9;

export class Tape {
  constructor(bikes, takeMs = TAKE_MS) {
    this.bikes = bikes;
    this.stride = HEAD + bikes.FILM_MOST * bikes.FILM_STRIDE + (bikes.FILM_MORE || 0);
    this.room = Math.ceil((takeMs + 1000) / EVERY_MS);
    this.data = new Float32Array(this.room * this.stride);
    this.n = 0;
    this.from = 0;
  }

  clear() {
    this.n = 0;
  }

  get ms() {
    return this.n > 1 ? this.data[(this.n - 1) * this.stride] : 0;
  }

  /* This frame, as it is about to be drawn. */
  put(now, camera) {
    if (this.n >= this.room) {
      return;
    }
    if (this.n === 0) {
      this.from = now;
    }
    const D = this.data;
    const t = now - this.from;
    if (this.n > 0 && t - D[(this.n - 1) * this.stride] < EVERY_MS) {
      return;
    }
    let o = this.n * this.stride;
    const p = camera.position;
    const q = camera.quaternion;
    D[o] = t;
    D[o + 1] = p.x;
    D[o + 2] = p.y;
    D[o + 3] = p.z;
    D[o + 4] = q.x;
    D[o + 5] = q.y;
    D[o + 6] = q.z;
    D[o + 7] = q.w;
    D[o + 8] = camera.fov;
    o += HEAD;
    this.bikes.filmSave(D, o);
    this.n += 1;
  }

  /* The moment kept at or before t, from the one last asked for. */
  find(t, i) {
    const D = this.data;
    const w = this.stride;
    let k = i < this.n && D[i * w] <= t ? i : 0;
    while (k + 1 < this.n && D[(k + 1) * w] <= t) {
      k += 1;
    }
    return k;
  }
}

/*
 * The film, in the shape the shell drives a ride by (src/main.js rideTick):
 * frame, cam, quat, aim, key, and nothing of the others.
 */
export class Reel {
  constructor(tape, dh, root, env) {
    this.film = true;
    this.tape = tape;
    this.bikes = dh.bikes;
    this.dh = dh;
    this.env = env;
    this.t = 0;
    this.i = 0;
    this.rate = 1;
    this.cam = [0, 0, 0, 0, 0, 1];
    this.useQuat = true;
    this.quat = new THREE.Quaternion();
    this.q2 = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.fov = 90;
    this.hearing = {
      v: 0, air: false, surface: dh.id === 'dhsteps' ? 'cobble' : 'dirt', braking: 0, pedalling: 1, scrape: 0, slip: 0, down: false, crowd: 0, near: 0, side: 0, wind: 0.05, lean: 0, ear: { x: 0, z: 0, rx: 1, rz: 0 },
    };
    this.lens = new THREE.Matrix4();
    /* what goes by is the map's to say: `passing` gives a car's voice
     * (../car/passing.js), and without one it is a bike */
    this.car = env.audio && dh.passing ? dh.passing(env.audio) : null;
    this.sound = env.audio && !this.car && dh.kind !== 'drift' ? new RideSound(env.audio, dh.crowds, true) : null;
    this.bikes.filmOn(true);
    this.screen = new FilmScreen(root, {
      kicker: 'Your film', title: dh.course.name, line: env.line, ms: tape.ms, canvas: env.canvas, audio: env.audio, file: `webFPV ${dh.course.name}`,
    }, {
      seek: (t) => {
        this.t = t;
        this.bikes.filmCut();
      },
      play: (on) => {
        this.rate = on ? 1 : 0;
      },
      view() {},
      close: () => env.close(),
    });
    this.frame(0, null, false);
  }

  frame(dtMs, ch, paused) {
    const T = this.tape;
    const dt = paused ? 0 : Math.min(100, dtMs) * this.rate;
    this.t = Math.min(T.ms, this.t + dt);
    this.i = T.find(this.t, this.i);
    const D = T.data;
    const w = T.stride;
    const a = this.i * w;
    const b = Math.min(T.n - 1, this.i + 1) * w;
    let u = D[b] > D[a] ? (this.t - D[a]) / (D[b] - D[a]) : 0;
    const cx = D[b + 1] - D[a + 1];
    const cy = D[b + 2] - D[a + 2];
    const cz = D[b + 3] - D[a + 3];
    /* a reset in the middle of a take is a cut, never a slide */
    if (cx * cx + cy * cy + cz * cz > 9) {
      u = 0;
    }
    const cam = this.cam;
    cam[0] = D[a + 1] + cx * u;
    cam[1] = D[a + 2] + cy * u;
    cam[2] = D[a + 3] + cz * u;
    this.quat.fromArray(D, a + 4).slerp(this.q2.fromArray(D, b + 4), u);
    this.fov = D[a + 8];
    this.v.set(0, 0, -1).applyQuaternion(this.quat);
    cam[3] = cam[0] + this.v.x;
    cam[4] = cam[1] + this.v.y;
    cam[5] = cam[2] + this.v.z;
    const near = this.bikes.filmShow(D, a + HEAD, b + HEAD, u, this.t, cam, D[b] - D[a]);
    if (this.car) {
      this.car.frame(dt, near, paused || this.rate === 0);
    }
    if (this.sound) {
      const H = this.hearing;
      H.v = near.v;
      H.air = near.air;
      H.near = 0;
      if (near.k >= 0) {
        const b = this.bikes.bikes[near.k];
        this.lens.makeRotationFromQuaternion(this.quat).setPosition(cam[0], cam[1], cam[2]);
        hearAt(H, b.x, b.y, b.z, this.lens.elements);
        H.surface = this.bikes.under(near.k);
        H.pedalling = b.springs.spins ? 1 : 0;
      }
      earOf(H.ear, cam, null);
      this.sound.frame(dt, H, paused || this.rate === 0);
    }
    this.screen.frame(this.t, 'Filmed by you');
    if (this.t >= T.ms && this.rate > 0) {
      this.screen.over();
    }
  }

  aim(camera) {
    camera.quaternion.copy(this.quat);
    if (Math.abs(camera.fov - this.fov) > 0.02) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }

  /* What the shell asks of a ride and a film has no answer to. */
  busy() {
    return true;
  }

  key() {
    return true;
  }

  filmer() {}

  restart() {}

  toggleCam() {}

  toggleMode() {}

  toggleSteady() {}

  toggleGhost() {}

  /* A room's next round is counting in: the film is over. */
  gate() {
    this.env.close();
  }

  dispose() {
    this.screen.dispose();
    if (this.car) {
      this.car.dispose();
    }
    if (this.sound) {
      this.sound.dispose();
    }
    this.bikes.filmOn(false);
  }
}
