/*
 * take.js: the film of a run. What was driven is written down as it happens,
 * thirty times a second, as poses and not as pictures, and played back
 * through other lenses: by the road with a long lens, off the nose, low
 * behind, from overhead, and through the cameras of any friend who had the
 * car in frame while it was being driven.
 *
 * It is the run itself and nothing else. The cars in it are where they were
 * to the centimetre, and the smoke is made again from what the tyres were
 * doing, so there is no file to hand round and nothing to download: a film
 * is kept by recording it, which the Steam edition does (src/share/filmsave.js).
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

import { tr, trf } from '../../i18n/i18n.js';
import {
  P, POSE, lerpPose, poseOf,
} from '../../car/drawncar.js';
import { FilmScreen } from '../../ui/filmscreen.js';
import { at, find } from './course.js';

const EVERY_MS = 33;
/* A free drive keeps this much of itself. */
const ROLL_MS = 90000;
const SHOT_MIN = 1700;
const SHOT_MAX = 4300;
const FRIEND_MIN = 1200;
const FRIEND_MAX = 6000;
const CORNER = ['stand', 'nose', 'stand', 'door', 'stand', 'high'];
const ROAD = ['low', 'high', 'nose', 'chase'];
/* WHAT THE RESULTS OPEN ON: the finest slide of the run, this long, this much
 * slowed, and this much of what came before it driven unseen, so that its
 * smoke is there when it is. */
const FINE_MS = 2500;
const FINE_RATE = 0.4;
const FINE_LEAD = 1500;
const VIEWS = ['The edit', 'Chase cam', 'In car'];

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export class Take {
  constructor(D) {
    this.D = D;
    this.by = new Set();
    this.a = new Float32Array(POSE);
    this.b = new Float32Array(POSE);
    this.screen = null;
    this.clear();
  }

  clear() {
    this.D.dh.guests.hold(false);
    this.n = 0;
    this.t = [];
    this.me = [];
    this.them = [];
    this.f = [];
    /* the friends in cars who were there, each look at it */
    this.g = [];
    this.shots = [];
    this.by.clear();
    this.edit = null;
  }

  /* One look at the run, at `ms` into it. */
  put(ms, me, them) {
    if (this.n && ms - this.t[this.n - 1] < EVERY_MS) {
      return;
    }
    const p = new Float32Array(POSE);
    poseOf(me.car, me.input, p);
    this.t.push(ms);
    this.me.push(p);
    if (them) {
      const q = new Float32Array(POSE);
      poseOf(them.car, them.input, q);
      this.them.push(q);
    }
    const f = this.D.filmers.size ? this.D.inFrame(p) : null;
    this.g.push(this.D.dh.guests.save());
    this.f.push(f ? {
      id: f.id, name: f.name, bot: f.bot, x: f.x, y: f.y, z: f.z, q: f.q.clone(),
    } : null);
    this.n += 1;
    if (this.D.mode === 'free' && ms - this.t[0] > ROLL_MS * 1.25) {
      const k = this.t.findIndex((t) => ms - t < ROLL_MS);
      for (const list of [this.t, this.me, this.f, this.g]) {
        list.splice(0, k);
      }
      this.n = this.t.length;
    }
  }

  /* The best run, as small as a ghost can be drawn from. */
  ghost(key, total) {
    const out = [];
    for (let i = 0; i < this.n; i += 3) {
      const p = this.me[i];
      out.push(
        Math.round(this.t[i]), Math.round(p[0] * 100), Math.round(p[2] * 100), Math.round(p[3] * 1000), Math.round(p[4] * 1000), Math.round(p[P.roll] * 1000), Math.round(p[P.steer] * 100),
      );
    }
    try {
      localStorage.setItem(key, JSON.stringify({
        at: out, total, car: this.D.prefs.car, livery: this.D.prefs.livery,
      }));
    } catch (e) {
      /* no room for one: no ghost */
    }
  }

  get ready() {
    return this.n > 45;
  }

  /* ---------------------------------------------------------------- */
  /* The edit                                                          */
  /* ---------------------------------------------------------------- */

  start() {
    if (!this.ready) {
      this.edit = null;
      return;
    }
    this.D.dh.guests.hold(true);
    const t0 = this.t[0];
    this.edit = {
      t: 0, t0, end: this.t[this.n - 1] - t0, i: 0, shot: null, view: 0, rate: 1,
    };
    this.plan();
    this.D.crashes.mend();
    this.edit.fine = this.finest();
    this.top();
  }

  /* From the beginning: of the finest slide, behind the results, and then of
   * all of it. */
  top() {
    const e = this.edit;
    e.fined = !e.fine;
    this.seek(e.fine ? e.fine.t0 : 0);
    if (!e.fine) {
      return;
    }
    /* the smoke of the second and a half before, made and not looked at */
    const { D } = this;
    for (let i = e.fine.lead; i < e.i; i += 1) {
      const s = Math.min(0.05, (this.t[i + 1] - this.t[i]) / 1000);
      D.fx.from(0, this.me[i], D.drawn.me.body, s, D.dye);
      if (this.them.length) {
        D.fx.from(1, this.them[i], D.drawn.them.body, s);
      }
      D.clock += s * 1000;
      D.fx.frame(D.clock);
    }
  }

  seek(t) {
    const e = this.edit;
    e.t = t;
    e.i = 0;
    while (e.i + 1 < this.n && this.t[e.i + 1] <= e.t0 + t) {
      e.i += 1;
    }
    e.shot = null;
    this.cut();
    this.D.fx.clear();
  }

  /* The slide to look at again: how far round, how fast, and in a battle how
   * near to the other, over as long as it is shown. Null where there was
   * nothing to call one. */
  finest() {
    const worth = this.me.map((p, i) => {
      const slip = Math.abs(p[P.slip]);
      if (slip < 0.25 || slip > 1.25 || p[P.speed] < 6) {
        return 0;
      }
      const q = this.them[i];
      const near = q ? clamp(1.6 - Math.hypot(q[0] - p[0], q[2] - p[2]) / 16, 0.6, 1.4) : 1;
      return Math.min(0.9, slip) * (0.5 + Math.min(1, p[P.speed] / 24)) * near;
    });
    const T = this.t;
    let most = 0;
    let at0 = -1;
    let at1 = -1;
    let sum = 0;
    let j = 0;
    for (let i = 0; i < this.n; i += 1) {
      while (j < this.n && T[j] - T[i] < FINE_MS) {
        sum += worth[j];
        j += 1;
      }
      if (j >= this.n) {
        break;
      }
      if (sum / (j - i) > most) {
        most = sum / (j - i);
        at0 = i;
        at1 = j;
      }
      sum -= worth[i];
    }
    if (most < 0.2) {
      return null;
    }
    let lead = at0;
    while (lead > 0 && T[at0] - T[lead] < FINE_LEAD) {
      lead -= 1;
    }
    const S = { kind: 'round', i0: at0, i1: at1 };
    if (this.crowded(S)) {
      S.kind = 'high';
      S.ahead = true;
    }
    return { t0: T[at0] - T[0], t1: T[at1] - T[0], lead, shot: S };
  }

  cut() {
    this.D.cams.cut();
    this.eye = null;
  }

  /* The film cut into shots: a friend's wherever they had the car, and the
   * rest between lenses that stand by the road and lenses that move. */
  plan() {
    const T = this.t;
    const { C } = this.D;
    const { clear } = this.D.dh;
    const on = { i: -1, s: 0, d: 0 };
    const seen = (i) => {
      const f = this.f[i];
      const p = this.me[i];
      return f && clear([f.x, f.y, f.z], [p[0], p[1] + 1, p[2]]);
    };
    const shots = [];
    let turn = 0;
    let road = 0;
    let rest = 0;
    let i = 0;
    while (i < this.n - 1) {
      const f = this.f[i];
      if (f && !f.bot && T[i] >= rest && seen(i)) {
        let j = i + 1;
        while (j < this.n && this.f[j] && this.f[j].id === f.id && T[j] - T[i] < FRIEND_MAX && (j % 3 || seen(j))) {
          j += 1;
        }
        if (T[j - 1] - T[i] >= FRIEND_MIN) {
          shots.push({ kind: 'friend', i0: i, i1: j, name: f.name });
          this.by.add(f.name);
          rest = T[Math.min(j, this.n - 1)] + 2200;
          i = j;
          continue;
        }
      }
      const p = this.me[i];
      find(C, p[0], p[2], on, true);
      const corner = this.cornerNear(on.s);
      const want = corner ? CORNER[turn % CORNER.length] : ROAD[road % ROAD.length];
      if (corner) {
        turn += 1;
      } else {
        road += 1;
      }
      let j = i + 1;
      while (j < this.n && T[j] - T[i] < SHOT_MAX) {
        const q = this.me[j];
        if (T[j] - T[i] > SHOT_MIN) {
          const s = { i: -1, s: 0, d: 0 };
          find(C, q[0], q[2], s, true);
          if (this.cornerNear(s.s) !== corner) {
            break;
          }
          if (this.f[j] && !this.f[j].bot && T[j] >= rest) {
            break;
          }
        }
        j += 1;
      }
      if (T[this.n - 1] - T[Math.min(j, this.n - 1)] < 900) {
        j = this.n;
      }
      const S = { kind: want, i0: i, i1: j };
      if (want === 'stand') {
        const spot = this.spot(i, j, on.s);
        if (spot) {
          S.at = spot;
        } else {
          S.kind = shots.length && shots[shots.length - 1].kind === 'nose' ? 'low' : 'nose';
        }
      }
      if (this.crowded(S)) {
        S.kind = 'high';
      }
      /* two from above in a row are one long one: the second is from ahead */
      const last = shots[shots.length - 1];
      S.ahead = S.kind === 'high' && Boolean(last) && last.kind === 'high' && !last.ahead;
      shots.push(S);
      i = j;
    }
    this.shots = shots;
  }

  /* A friend's car as it was at one look, or null. */
  friendAt(i, k) {
    const G = this.g[i];
    if (G) {
      for (const q of G) {
        if (q.k === k) {
          return q.p;
        }
      }
    }
    return null;
  }

  friends(i, k, u, s) {
    const { D } = this;
    const { list } = D.dh.guests;
    for (let n = 0; n < list.length; n += 1) {
      const { car } = list[n];
      const a = this.friendAt(i, n);
      car.visible = Boolean(a);
      if (!a) {
        continue;
      }
      const b = this.friendAt(k, n) || a;
      const far = Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) > 6;
      const q = lerpPose(a, b, far ? 0 : u, this.b);
      car.put(q, 1);
      if (s > 0) {
        D.fx.from(20 + n, q, car.body, s);
      }
    }
  }

  /* Would another car drive through this lens? */
  crowded(S) {
    if (S.kind === 'friend' || S.kind === 'high') {
      return false;
    }
    for (let k = S.i0; k < S.i1; k += 4) {
      const p = this.me[k];
      const go = p[P.speed] > 3 ? Math.atan2(p[P.vz], p[P.vx]) : Math.atan2(p[P.hz], p[P.hx]);
      let [x, z] = [p[0], p[2]];
      if (S.at) {
        [x, , z] = S.at;
      } else {
        const a = go + (S.kind === 'nose' ? 0 : (S.kind === 'door' || S.kind === 'round' ? (p[P.slip] < 0 ? 1.15 : -1.15) : Math.PI));
        const r = S.kind === 'nose' || S.kind === 'round' ? 6.2 : 5.4;
        x += Math.cos(a) * r;
        z += Math.sin(a) * r;
      }
      const near = (q) => (q[0] - x) ** 2 + (q[2] - z) ** 2 < (S.at ? 6 : 12.5);
      if ((this.them[k] && near(this.them[k])) || (this.g[k] && this.g[k].some((q) => near(q.p)))) {
        return true;
      }
    }
    return false;
  }

  cornerNear(s) {
    const { corners, closed, length } = this.D.C;
    for (const c of corners) {
      let t = s - c.s0;
      if (closed) {
        t -= Math.round(t / length) * length;
      }
      if (t > -12 && t < c.length + 4) {
        return c;
      }
    }
    return null;
  }

  /*
   * Somewhere to stand with a long lens for the shot from i to j: a few steps
   * off either edge of the road, kneeling or on a box, wherever the car is
   * in plain sight the whole way and comes toward the lens for most of it.
   */
  spot(i, j, s) {
    const { C, dh } = this.D;
    const looks = [0, 0.12, 0.25, 0.37, 0.5, 0.62, 0.75, 0.87, 1].map((u) => this.me[Math.min(this.n - 1, Math.round(i + (j - 1 - i) * u))]);
    const p = {};
    let best = null;
    let most = 0;
    for (const ds of [10, 20, 32, 46]) {
      for (const side of [-1, 1]) {
        for (const off of [1.4, 3.4, 6.5]) {
          at(C, s + ds, side * (C.half + off), p);
          for (const up of [0.62, 1.7, 3.6]) {
            const e = [p.x, up + this.D.floor(p.x, p.z), p.z];
            let score = 0;
            let near = 1e9;
            for (const q of looks) {
              const dx = e[0] - q[0];
              const dz = e[2] - q[2];
              const d = Math.sqrt(dx * dx + dz * dz);
              near = Math.min(near, d);
              /* the car and a step to each side of it: a post beside the
               * line is a post across the picture a moment later */
              const wx = (-dz / (d || 1)) * 1.3;
              const wz = (dx / (d || 1)) * 1.3;
              if (!dh.clear(e, [q[0], q[1] + 0.8, q[2]])) {
                score -= 1.6;
              } else if (!dh.clear(e, [q[0] + wx, q[1] + 0.8, q[2] + wz]) || !dh.clear(e, [q[0] - wx, q[1] + 0.8, q[2] - wz])) {
                score -= 0.4;
              } else {
                const face = (dx * q[P.hx] + dz * q[P.hz]) / (d || 1);
                score += (1 + 0.5 * face - Math.max(0, d - 34) / 30) * 0.56;
              }
            }
            if (near < 3) {
              continue;
            }
            score += up < 1 ? 0.35 : 0;
            if (score > most) {
              most = score;
              best = e;
            }
          }
        }
      }
    }
    return most > 3 ? best : null;
  }

  /* ---------------------------------------------------------------- */
  /* Playing it                                                        */
  /* ---------------------------------------------------------------- */

  /* Once a frame while the run is over: behind the verdict, and on its own
   * screen when it is watched. */
  play(dtMs) {
    const e = this.edit;
    const { D } = this;
    if (!e) {
      /* too short to be a film: the car stands where it stopped */
      D.show(dtMs / 1000, true);
      return;
    }
    const fine = !this.screen && !e.fined;
    const dt = dtMs * e.rate * (fine ? FINE_RATE : 1);
    e.t = Math.min(e.end + (this.screen ? 0 : 900), e.t + dt);
    const now = e.t0 + e.t;
    while (e.i + 1 < this.n && this.t[e.i + 1] <= now) {
      e.i += 1;
    }
    const i = e.i;
    const k = Math.min(this.n - 1, i + 1);
    const span = this.t[k] - this.t[i];
    const jump = Math.abs(this.me[k][0] - this.me[i][0]) + Math.abs(this.me[k][2] - this.me[i][2]) > 6;
    const u = span > 0 && !jump ? clamp((now - this.t[i]) / span, 0, 1) : 0;
    const p = lerpPose(this.me[i], this.me[k], u, this.a);
    D.drawn.me.put(p, D.sway);
    const s = dt / 1000;
    if (s > 0) {
      D.fx.from(0, p, D.drawn.me.body, s, D.dye);
    }
    if (this.them.length) {
      const a = this.them[i];
      const b = this.them[k];
      const far = Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) > 6;
      const q = lerpPose(a, b, far ? 0 : u, this.b);
      D.drawn.them.put(q, D.sway);
      if (s > 0) {
        D.fx.from(1, q, D.drawn.them.body, s);
      }
    }
    this.friends(i, k, u, s);
    D.clock += dt;
    D.posts.frame(s);
    D.crashes.play(now);
    D.loose.frame(s);
    D.tell(p);
    const by = this.shoot(p, i, k, u, s);
    /* after the lens: at a cut it is this lens's smoke and not the last's */
    D.fx.frame(D.clock);
    this.hear(dtMs, p);
    if (this.screen) {
      this.screen.frame(e.t, by);
      if (e.t >= e.end && e.rate > 0) {
        this.screen.over();
      }
    } else {
      if (D.hud) {
        D.hud.text('credit', D.hud.credit, fine ? 'Best slide' : (by.startsWith('Filmed by') ? by : ''));
      }
      if (fine && e.t >= e.fine.t1) {
        e.fined = true;
        this.seek(0);
      } else if (e.t >= e.end + 900) {
        this.top();
      }
    }
  }

  shoot(p, i, k, u, dt) {
    const e = this.edit;
    const { D } = this;
    const { cams } = D;
    D.inside(e.view === 2, p, dt);
    if (e.view === 1) {
      cams.drive('chase', p, dt);
      this.thin(p);
      return VIEWS[1];
    }
    if (e.view === 2) {
      cams.drive('seat', p, dt);
      return VIEWS[2];
    }
    const S = !this.screen && !e.fined ? e.fine.shot : this.shots.find((q) => i >= q.i0 && i < q.i1) || this.shots[this.shots.length - 1];
    if (e.shot !== S) {
      e.shot = S;
      this.cut();
    }
    if (S.kind === 'friend') {
      const a = this.f[i];
      const b = this.f[k] && a && this.f[k].id === a.id && k < S.i1 ? this.f[k] : a;
      if (a) {
        const q = D.fq.copy(a.q).slerp(b.q, u);
        D.through(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u, q, a.bot, p);
        this.thin(p);
      }
      return `Filmed by ${S.name}`;
    }
    if (S.kind === 'stand') {
      cams.stand(S.at[0], S.at[1], S.at[2], p, this.them.length ? 7.4 : 5.6);
    } else if (S.kind === 'low' || S.kind === 'chase') {
      cams.drive(S.kind, p, dt);
    } else {
      this.move(S, p, dt);
    }
    this.thin(p);
    return 'Filmed by the bot quad';
  }

  /* A lens behind the car looks at it through its smoke, and one beside the
   * road through the other car's: what is between them is put aside, as it
   * is for the driver, or half a corner is a picture of a cloud and no car.
   * What is past the car is where it was. */
  thin(p) {
    const { fx, dh, cams } = this.D;
    const c = cams.cam;
    fx.clearOf(p[P.x], p[P.y], p[P.z], p[P.hx], p[P.hz], c, p[P.roll], p[P.pitch]);
    if (dh.guests && dh.guests.fx) {
      dh.guests.fx.clearOf(p[P.x], p[P.y], p[P.z], p[P.hx], p[P.hz], c, p[P.roll], p[P.pitch]);
    }
  }

  /* The lenses that move with the car and are not behind it. */
  move(S, p, dt) {
    const { kind } = S;
    const { cams, dh, C } = this.D;
    const go = p[P.speed] > 3 ? Math.atan2(p[P.vz], p[P.vx]) : Math.atan2(p[P.hz], p[P.hx]);
    const out = p[P.slip] < 0 ? 1 : -1;
    let a = go;
    let r = 6.2;
    let y = 0.85;
    let fov = 48;
    if (kind === 'door') {
      a = go + out * 1.15;
      r = 5.2;
      y = 1.15;
      fov = 52;
    } else if (kind === 'round') {
      /* from in front of it to beside its door, near the road */
      const w = clamp((this.edit.t - this.edit.fine.t0) / FINE_MS, 0, 1);
      a = go + out * (0.3 + 1.15 * w);
      r = 7 - 1.2 * w;
      y = 0.6 + 0.35 * w;
      fov = 46;
    } else if (kind === 'high') {
      a = go + Math.PI + out * 0.5;
      r = 7.5;
      y = 7.8;
      fov = 50;
      if (S.ahead) {
        a = go + out * 0.65;
        r = 8.6;
        y = 5.4;
      }
    }
    const x = p[0] + Math.cos(a) * r;
    const z = p[2] + Math.sin(a) * r;
    if (!this.eye) {
      this.eye = { x, y: p[1] + y, z, a };
    }
    const E = this.eye;
    /* round the car on a spring, its distance never */
    let d = a - E.a;
    d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
    E.a += d * (1 - Math.exp(-dt * 3.4));
    const cam = cams.cam;
    const from = [p[0], p[1] + 1.1, p[2]];
    const to = [0, 0, 0];
    for (let q = 1; q > 0.4; q -= 0.12) {
      to[0] = p[0] + Math.cos(E.a) * r * q;
      to[1] = p[1] + 1.1 + (y - 1.1) * q;
      to[2] = p[2] + Math.sin(E.a) * r * q;
      if (dh.clear(from, to)) {
        break;
      }
    }
    [cam[0], cam[1], cam[2]] = to;
    cam[3] = p[0];
    cam[4] = p[1] + 0.62;
    cam[5] = p[2];
    cams.useQuat = false;
    cams.roll = kind === 'high' ? 0.05 * out : 0;
    cams.fov = fov;
    return C;
  }

  hear(dtMs, p) {
    const { sound, me } = this.D;
    if (!sound) {
      return;
    }
    const H = this.hears || (this.hears = {});
    H.rpm = p[P.revs] * me.car.spec.redline;
    H.load = p[P.throttle];
    H.boost = p[P.throttle] * clamp(p[P.revs] * 1.4 - 0.4, 0, 1);
    H.blow = 0;
    H.cut = 0;
    H.gear = Math.round(p[P.gear]);
    H.v = p[P.speed];
    const smoke = Math.max(p[P.smokeL], p[P.smokeR]);
    H.howl = smoke > 0.02 ? 2.2 + 8 * smoke : 0;
    H.loose = 0;
    H.scrape = 0;
    H.pop = false;
    const still = !this.screen || this.edit.rate === 0;
    this.D.stands.frame(dtMs, this.D.cam, null, this.D.dh.self.show, false, still);
    H.crowd = this.D.stands.ready ? 0 : 0.25;
    H.inside = this.edit && this.edit.view === 2 ? 1 : 0;
    sound.frame(dtMs, H, still);
  }

  /* On its own screen, from the top. */
  watch() {
    const { D } = this;
    if (this.screen || typeof document === 'undefined') {
      return;
    }
    if (!this.edit) {
      this.start();
    }
    const e = this.edit;
    if (!e) {
      return;
    }
    const seek = (t) => this.seek(t);
    seek(0);
    e.view = 0;
    e.rate = 1;
    if (D.hud) {
      D.hud.panel.hidden = true;
      D.hud.text('credit', D.hud.credit, '');
      D.hud.box.classList.add('is-film');
    }
    const by = [...this.by];
    const names = by.length > 1 ? trf('{0} and {1}', by.slice(0, -1).join(', '), by[by.length - 1]) : by[0];
    this.screen = new FilmScreen(D.env.root || D.root, {
      kicker: 'Your run',
      title: tr(D.C.name).replace(' · ', ', '),
      line: by.length ? `Filmed by ${names}` : this.line(),
      ms: e.end,
      cuts: this.shots.slice(1).map((s) => this.t[s.i0] - e.t0),
      views: VIEWS,
      canvas: D.env.canvas,
      audio: D.env.audio,
      /* the mark, as the other games' films have their time or their place */
      file: `webFPV ${D.C.name.replace(' · ', ' ')} ${D.mode === 'run' && D.result ? D.result.v.total : mmss(e.end).replace(':', '.')}`,
    }, {
      seek,
      play: (on) => {
        e.rate = on ? 1 : 0;
      },
      view: (i) => {
        e.view = i;
        e.shot = null;
        this.cut();
      },
      close: () => {
        this.close();
        D.filmOver();
      },
    });
  }

  line() {
    const { D } = this;
    if (D.mode === 'run' && D.result) {
      return `Judged run, ${D.result.v.total} out of 100`;
    }
    return D.mode === 'battle' ? 'Tandem battle' : 'Free drive';
  }

  close() {
    if (!this.screen) {
      return;
    }
    this.screen.dispose();
    this.screen = null;
    if (this.D.hud) {
      this.D.hud.box.classList.remove('is-film');
    }
    if (this.edit) {
      this.edit.rate = 1;
      this.edit.view = 0;
      this.edit.shot = null;
      this.cut();
    }
  }

  dispose() {
    this.close();
    this.D.dh.guests.hold(false);
  }
}
