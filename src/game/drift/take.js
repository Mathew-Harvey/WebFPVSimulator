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
import { PARTNER_CELLS, cellOf } from '../../maps/gtring/prints.js';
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
/* and then it all stands still, smoke and all, and the lens goes up over what
 * was drawn on the road: so many ms of that, the last of them at the top */
const RISE_MS = 4200;
const RISE_UP = 0.55;
const VIEWS = ['The edit', 'Chase cam', 'In car'];

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/* Where something is in a lens's picture, from its middle, by its height: or
 * null for what is behind it. */
function lens(eye, at, fov) {
  const f = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]];
  const l = Math.hypot(...f);
  const [fx, fy, fz] = f.map((v) => v / l);
  const n = Math.hypot(fx, fz) || 1;
  const wide = 2 * Math.tan((fov * Math.PI) / 360);
  return (x, y, z) => {
    const a = x - eye[0];
    const b = y - eye[1];
    const c = z - eye[2];
    const deep = (a * fx + b * fy + c * fz) * wide;
    return deep > 0.5 ? [(-a * fz + c * fx) / n / deep, -(-a * fx * fy / n + b * n - c * fz * fy / n) / deep] : null;
  };
}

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
    this.cars(null);
    /* a cup won: the win after it, whose end is the first picture of its page */
    this.stand = null;
    this.n = 0;
    this.t = [];
    this.me = [];
    this.them = [];
    this.f = [];
    /* the friends in cars who were there, each look at it */
    this.g = [];
    /* and the map's own traffic */
    this.r = [];
    this.cutUp = [];
    this.cutting = null;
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
    if (this.D.traffic) {
      this.r.push(this.D.traffic.save());
    }
    this.f.push(f ? {
      id: f.id, name: f.name, bot: f.bot, x: f.x, y: f.y, z: f.z, q: f.q.clone(),
    } : null);
    this.n += 1;
    if (this.D.mode === 'free' && ms - this.t[0] > ROLL_MS * 1.25) {
      const k = this.t.findIndex((t) => ms - t < ROLL_MS);
      for (const list of [this.t, this.me, this.f, this.g, this.r]) {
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
    this.cutting = this.planned();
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
        D.fx.from(1, this.them[i], D.drawn.them.body, s, D.theirs);
      }
      D.clock += s * 1000;
      D.fx.frame(D.clock);
    }
  }

  seek(t) {
    const e = this.edit;
    e.t = t;
    e.i = 0;
    e.rise = 0;
    e.from = null;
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

  /* ---------------------------------------------------------------- */
  /* Its page (../../ui/runpage.js)                                     */
  /* ---------------------------------------------------------------- */

  /* Three looks worth a picture: the finest there is, and the two best that
   * are not of the same slide; in a battle the last is of the two cars at
   * their nearest. */
  looks() {
    const T = this.t;
    const good = this.me.map((p) => {
      const slip = Math.abs(p[P.slip]);
      return p[P.speed] < 5 ? 0 : Math.min(0.95, slip) * (0.5 + Math.min(1, p[P.speed] / 24)) * (0.6 + 0.4 * Math.max(p[P.smokeL], p[P.smokeR]));
    });
    const f = this.edit && this.edit.fine;
    const got = [];
    const best = (worth, from = 0, to = this.n) => {
      let k = -1;
      for (let i = from; i < to; i += 1) {
        if ((k < 0 || worth[i] > worth[k]) && got.every((g) => Math.abs(T[g] - T[i]) > 3500)) {
          k = i;
        }
      }
      if (k >= 0) {
        got.push(k);
      }
      return k;
    };
    const a = f ? best(good, f.shot.i0, f.shot.i1) : best(good);
    let c = -1;
    if (this.them.length) {
      c = best(good.map((g, i) => (g > 0.15 ? 1 / (4 + Math.hypot(this.them[i][0] - this.me[i][0], this.them[i][2] - this.me[i][2])) : 0)));
    }
    const b = best(good);
    if (!this.them.length) {
      c = best(good);
    }
    return [a, b < 0 ? a : b, c < 0 ? a : c];
  }

  /* how far round the first of them is, degrees */
  most() {
    if (!this.edit) {
      return 0;
    }
    this.stills = this.looks();
    return Math.round(Math.abs(this.me[this.stills[0]][P.slip]) * 57.3);
  }

  /* One of them, `k`, as a canvas: the cars put there, a second and a half of
   * their smoke made unseen, a lens for it, and the frame that is drawn next. */
  still(k, grab) {
    if (!this.edit) {
      return Promise.resolve(null);
    }
    if (!this.stills) {
      this.stills = this.looks();
    }
    return new Promise((done) => {
      this.snap = { k, i: this.stills[this.stand && k === 1 ? 0 : k], done, grab };
    });
  }

  snapped() {
    const { snap, D } = this;
    this.snap = null;
    const { i, k } = snap;
    if (this.stand && k === 0) {
      this.podium(snap);
      return;
    }
    let from = i;
    while (from > 0 && this.t[i] - this.t[from] < FINE_LEAD) {
      from -= 1;
    }
    const e = this.edit;
    this.seek(this.t[i] - e.t0);
    for (let q = from; q < i; q += 1) {
      const s = Math.min(0.05, (this.t[q + 1] - this.t[q]) / 1000);
      D.fx.from(0, this.me[q], D.drawn.me.body, s, D.dye);
      if (this.them.length) {
        D.fx.from(1, this.them[q], D.drawn.them.body, s, D.theirs);
      }
      D.clock += s * 1000;
      D.fx.frame(D.clock);
    }
    const p = this.me[i];
    D.drawn.me.put(p, D.sway);
    if (this.them.length) {
      D.drawn.them.put(this.them[i], D.sway);
    }
    this.friends(i, i, 0, 0);
    D.posts.frame(0);
    D.crashes.play(this.t[i]);
    D.tell(p);
    D.inside(false, p, 0);
    const mark = this.frameOf(k, p, this.them[i]);
    if (k === 2) {
      this.thin(p);
    }
    /* a post at the side of the bend is as wide as the car from here */
    const { mesh } = D.posts;
    const was = mesh.visible;
    mesh.visible = false;
    D.fx.frame(D.clock);
    /* it is drawn when this frame's work is done, and still there after it */
    queueMicrotask(() => {
      mesh.visible = was;
      const from2 = D.env.canvas;
      const c = snap.grab(from2);
      if (mark) {
        /* where the other car is in it and where this one is, 0 to 1 across
         * and down */
        c.marks = mark.map((m) => m && [0.5 + (m[0] * c.height) / c.width, 0.5 + m[1]]);
      }
      snap.done(c);
    });
  }

  /* A phone held upright has the height and not the width: a panel is as wide
   * all the same, and is cut from the middle of it. */
  across(fov, wide) {
    const shape = this.D.env.canvas.width / this.D.env.canvas.height;
    if (shape >= wide) {
      return fov;
    }
    return Math.min(112, (Math.atan(Math.tan((fov * Math.PI) / 360) * (wide / shape)) * 360) / Math.PI);
  }

  /* A cup won: the car where it stopped, the cup on its roof, whoever it beat
   * behind it, and four fireworks open over them. */
  podium(snap) {
    const { D, stand } = this;
    const [p, q] = stand.rest();
    this.seek(0);
    D.drawn.me.put(p, D.sway);
    D.drawn.them.put(q, D.sway);
    D.crown(D.cupWon);
    D.posts.frame(0);
    D.tell(p);
    D.inside(false, p, 0);
    const { cams, dh } = D;
    const { cam } = cams;
    const go = Math.atan2(p[P.hz], p[P.hx]);
    const at = [p[0], p[1] + 1.55, p[2]];
    const eye = (a) => [p[0] + Math.cos(a) * 6.4, p[1] + 0.7, p[2] + Math.sin(a) * 6.4];
    /* off its nose, with the other car clear of it and well inside the frame */
    let a = go + 0.55;
    let least = Infinity;
    for (let k = -8; k <= 8; k += 1) {
      const v = go + k * 0.13;
      const e = eye(v);
      const o = Math.atan2(q[2] - e[2], q[0] - e[0]) - v - Math.PI;
      const off = Math.abs(Math.atan2(Math.sin(o), Math.cos(o)));
      const cost = Math.abs(off - 0.38) * 2 + Math.abs(Math.abs(k * 0.13) - 0.55)
        + (dh.clear([p[0], p[1] + 1, p[2]], e) ? 0 : 9);
      if (cost < least) {
        least = cost;
        a = v;
      }
    }
    cam[0] = p[0] + Math.cos(a) * 6.4;
    cam[2] = p[2] + Math.sin(a) * 6.4;
    cam[1] = Math.max(D.floor(cam[0], cam[2]), p[1] - 0.6) + 0.55;
    [cam[3], cam[4], cam[5]] = at;
    cams.useQuat = false;
    cams.roll = 0;
    cams.fov = this.across(50, 1.9);
    const wait = (s) => {
      for (let t = 0; t < s - 1e-6; t += 0.05) {
        D.clock += 50;
        D.fx.frame(D.clock);
        D.paper.frame(0.05, cam);
      }
    };
    D.paper.rain(p[0], p[1], p[2]);
    wait(0.5);
    stand.sky().still([p[0], p[1], p[2]], a + Math.PI, wait);
    const mesh = D.posts.mesh;
    const was = mesh.visible;
    mesh.visible = false;
    queueMicrotask(() => {
      const c = snap.grab(D.env.canvas);
      mesh.visible = was;
      D.paper.clear();
      D.fx.clear();
      D.crown(0);
      snap.done(c);
    });
  }

  /* The lens of a panel: near and low before the car, at the back wheel that
   * is doing the work, and from over the road. */
  frameOf(k, p, q) {
    const { cams, dh } = this.D;
    const { cam } = cams;
    const go = p[P.speed] > 3 ? Math.atan2(p[P.vz], p[P.vx]) : Math.atan2(p[P.hz], p[P.hx]);
    const out = p[P.slip] < 0 ? 1 : -1;
    const hx = p[P.hx];
    const hz = p[P.hz];
    const at = [p[0], p[1] + 0.55, p[2]];
    let tries;
    let fov = 40;
    if (k === 1 && !this.stand) {
      /* the wheel on the side it is going to */
      const s = -out;
      at[0] += -hx * 0.95 - hz * s * 0.6;
      at[1] = p[1] + 0.42;
      at[2] += -hz * 0.95 + hx * s * 0.6;
      const h = Math.atan2(hz, hx);
      tries = [[0.95, 3], [1.3, 3], [0.6, 3.4], [-0.95, 3]].map(([a, r]) => [h + s * a, r, 0.12]);
      fov = 44;
    } else if (k === 2) {
      if (q && Math.hypot(q[0] - p[0], q[2] - p[2]) < 14) {
        at[0] = (p[0] + q[0]) / 2;
        at[2] = (p[2] + q[2]) / 2;
        const r = 6.5 + 0.7 * Math.hypot(q[0] - p[0], q[2] - p[2]);
        const h = 2 + 0.12 * r;
        tries = [[go + out * 0.55, r, 2], [go - out * 0.55, r, 2], [go, r, 2.4], [go + out * 0.55, r, h + 2], [go - out * 0.55, r, h + 2], [go + Math.PI, r, h + 1]];
      } else {
        tries = [[go + Math.PI + out * 0.95, 6.4, 2.5], [go + Math.PI - out * 0.95, 6.4, 2.5], [go, 6.6, 3.2]];
      }
      fov = 44;
    } else {
      /* (and after a cup it is the small one, the car stood where it won) */
      const r = k === 1 ? 7 : 5.4;
      tries = [[go + out * 0.5, r, 0.25], [go + out * 0.95, r - 0.2, 0.35], [go - out * 0.5, r, 0.35], [go + out * 0.3, r + 0.2, 1.6]];
    }
    const wide = [1.9, 1.15, 1.6][k];
    fov = this.across(fov, wide);
    /* the first that sees them, and that cuts nobody's board in two at its
     * edge, or the one that cuts the least */
    let eye = null;
    let least = Infinity;
    for (const [a, r, y] of tries.flatMap(([u, v, w]) => [[u, v, w], [u + 0.14, v, w], [u - 0.14, v, w]])) {
      const to = [at[0] + Math.cos(a) * r, at[1] + y, at[2] + Math.sin(a) * r];
      eye = eye || to;
      /* (low on the doors: a rail lets a roof be seen over it) */
      const both = k === 2 && q && tries.length > 3 ? [p, q] : [null];
      if (both.every((c) => dh.clear(c ? [c[0], c[1] + 0.45, c[2]] : [at[0], at[1] + 0.6, at[2]], to))) {
        const cut = this.cuts(to, at, fov, wide / 2.36);
        if (cut < least) {
          least = cut;
          eye = to;
        }
        if (!cut) {
          break;
        }
      }
    }
    [cam[0], cam[1], cam[2]] = eye;
    [cam[3], cam[4], cam[5]] = at;
    cams.useQuat = false;
    cams.roll = k === 2 ? 0 : 0.07 * out;
    cams.fov = fov;
    if (k !== 2 || !q) {
      return null;
    }
    const see = lens(eye, at, fov);
    return [see(q[0], q[1] + 1, q[2]), see(p[0], p[1] + 1, p[2])];
  }

  /* How much of the partners' boards round a road is cut in two by the sides
   * of a panel, `half` of its height each way. Found once, from what is drawn. */
  cuts(eye, at, fov, half) {
    if (!this.boards) {
      this.boards = [];
      const cells = Array.from({ length: PARTNER_CELLS }, (_, i) => cellOf(`p${i}`));
      this.D.dh.map.scene.traverse((m) => {
        if (m.name !== 'walls' || !m.geometry || !m.geometry.attributes.uv || !m.geometry.attributes.position.array) {
          return;
        }
        const { uv, position: o } = m.geometry.attributes;
        for (let i = 0; i + 3 < uv.count; i += 4) {
          const u = (uv.getX(i) + uv.getX(i + 2)) / 2;
          const v = (uv.getY(i) + uv.getY(i + 2)) / 2;
          if (cells.some((c) => u > c.u0 && u < c.u1 && v > c.v0 && v < c.v1)) {
            this.boards.push([0, 1, 2].flatMap((k) => [o.getX(i + k) + m.position.x, o.getY(i + k) + m.position.y, o.getZ(i + k) + m.position.z]));
          }
        }
      });
    }
    const see = lens(eye, at, fov);
    let cut = 0;
    for (const [x0, y0, z0, x1, , z1, , y1] of this.boards) {
      if (Math.hypot(x0 - eye[0], z0 - eye[2]) > 45) {
        continue;
      }
      const mid = (y0 + y1) / 2;
      const a = see(x0, mid, z0);
      const b = see(x1, mid, z1);
      if (!a && !b) {
        continue;
      }
      const tall = Math.abs(y1 - y0) / 2;
      const inside = [a, b].map((q) => (q && Math.abs(q[0]) < half && Math.abs(q[1]) < 0.5 ? 1 : 0));
      const [up, down] = [see(x0, mid + tall, z0), see(x0, mid - tall, z0)];
      const size = up && down ? Math.abs(up[1] - down[1]) : 0.2;
      if (inside[0] !== inside[1] && size > 0.03) {
        cut += size;
      }
    }
    return cut;
  }

  cut() {
    this.D.cams.cut();
    this.eye = null;
  }

  /* The film cut into shots, or what there is of it once somebody asks. */
  get shots() {
    if (this.cutting) {
      this.plan(Infinity);
    }
    return this.cutUp;
  }

  /* So many ms of the cutting. Places to stand are looked for by the hundred,
   * and all of them at once was a late picture of forty ms as the results
   * opened, for a film nobody had asked for yet. */
  plan(ms) {
    const till = performance.now() + ms;
    while (this.cutting && performance.now() < till) {
      if (this.cutting.next().done) {
        this.cutting = null;
      }
    }
  }

  /* A friend's wherever they had the car, and the rest between lenses that
   * stand by the road and lenses that move. */
  * planned() {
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
    this.cutUp = shots;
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
        const spot = yield* this.spot(i, j, on.s);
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
      yield;
    }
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

  /* The map's traffic as it was: at look i, `u` of the way to look k. */
  cars(i, k = i, u = 0) {
    const { traffic } = this.D;
    if (traffic) {
      traffic.show(i === null ? null : this.r[i], this.r && this.r[k], u);
    }
  }

  friends(i, k, u, s) {
    const { D } = this;
    this.cars(i, k, u);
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
        D.fx.from(20 + n, q, car.body, s, list[n].dye);
      }
    }
  }

  /* Would another car drive through this lens? */
  crowded(S) {
    const { D } = this;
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
      if ((this.them[k] && near(this.them[k])) || (this.g[k] && this.g[k].some((q) => near(q.p))) || (this.r[k] && D.traffic && D.traffic.near(this.r[k], x, z, 3.4))) {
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
  * spot(i, j, s) {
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
            score -= this.behindPost(e, looks);
            score += up < 1 ? 0.35 : 0;
            if (score > most) {
              most = score;
              best = e;
            }
          }
        }
        yield;
      }
    }
    return most > 3 ? best : null;
  }

  /* What is taken from a lens for the posts at the clips, which nothing in the
   * way of a look knows of: one beside the lens is as tall as the picture, and
   * one between it and the car stands on the car. */
  behindPost(e, looks) {
    let less = 0;
    for (const { m } of this.D.posts.lean) {
      const dx = m.x - e[0];
      const dz = m.z - e[2];
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > 60) {
        continue;
      }
      less += d < 6 ? 3 : 0;
      for (const q of looks) {
        const cx = q[0] - e[0];
        const cz = q[2] - e[2];
        const l = Math.sqrt(cx * cx + cz * cz) || 1;
        const along = (dx * cx + dz * cz) / l;
        if (along > 0 && along < l * 0.75 && Math.abs(dx * cz - dz * cx) / l < 1.4 * (along / l) + 0.5) {
          less += 0.7;
        }
      }
    }
    return less;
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
    if (this.paged) {
      /* its page is over everything: the film stands but for its pictures */
      if (this.snap) {
        this.snapped();
      }
      return;
    }
    /* (a cup won is on the roof behind the results, and not in the film) */
    D.crown(this.screen ? 0 : D.cupWon);
    this.plan(2);
    const fine = !this.screen && !e.fined;
    if (fine && e.t >= e.fine.t1) {
      e.rise += dtMs;
    }
    const dt = e.rise ? 0 : dtMs * e.rate * (fine ? FINE_RATE : 1);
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
        D.fx.from(1, q, D.drawn.them.body, s, D.theirs);
      }
    }
    this.friends(i, k, u, s);
    D.clock += dt;
    D.posts.frame(s);
    D.crashes.play(now);
    D.loose.frame(s);
    D.bulbs.frame(s, p, D.dh.self.show, D.dh.light.night > 0.5, D.cam);
    D.fx.fall(s, D.cam, 0);
    D.tell(p);
    const by = this.shoot(p, i, k, u, s);
    /* after the lens: at a cut it is this lens's smoke and not the last's */
    D.fx.frame(D.clock);
    this.hear(dtMs, p);
    if (this.screen) {
      this.screen.frame(e.t, by);
      /* a pad's B or Close is heard inside frame, and takes the screen */
      if (this.screen && e.t >= e.end && e.rate > 0) {
        this.screen.over();
      }
    } else {
      if (D.hud) {
        D.hud.text('credit', D.hud.credit, fine ? 'Best slide' : (by.startsWith('Filmed by') ? by : ''));
      }
      if (fine && e.t >= e.fine.t1 && (e.rise > RISE_MS || !this.over(e.fine))) {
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
    if (e.rise && !this.screen) {
      this.rise();
      this.thin(p);
      return '';
    }
    e.from = null;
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

  /* Where the lens goes up to: ahead of the car and over it, looking back at all
   * it has drawn, as high as that is long. Null where something is in the way of
   * it from everywhere tried. */
  over(f) {
    if (f.over === undefined) {
      const { dh, cams } = this.D;
      const { i0, i1 } = f.shot;
      const a = this.me[i0];
      const b = this.me[Math.min(i1, this.n - 1)];
      const m = this.me[(i0 + i1) >> 1];
      const c = [(a[0] + 2 * m[0] + 3 * b[0]) / 6, (m[1] + b[1]) / 2, (a[2] + 2 * m[2] + 3 * b[2]) / 6];
      const long = Math.max(16, Math.hypot(b[0] - a[0], b[2] - a[2]));
      const go = Math.atan2(b[2] - a[2], b[0] - a[0]);
      const high = Math.min(34, long * 0.62) + 4;
      f.over = null;
      for (const off of [0.25, -0.25, 0.8, -0.8]) {
        const eye = [b[0] + Math.cos(go + off) * high * 0.5, b[1] + high, b[2] + Math.sin(go + off) * high * 0.5];
        if ([a, m, b].every((q) => dh.clear([q[0], q[1] + 1, q[2]], eye))) {
          f.over = { eye, c };
          break;
        }
      }
    }
    return f.over;
  }

  /* From where it stood beside the car to up there, the car held still. */
  rise() {
    const { edit: e } = this;
    const { cam } = this.D.cams;
    const O = this.over(e.fine);
    if (!O) {
      return;
    }
    const { cams } = this.D;
    e.from = e.from || [cam[0], cam[1], cam[2], cam[3], cam[4], cam[5], cams.fov];
    const w = clamp(e.rise / (RISE_MS * RISE_UP), 0, 1);
    const k = w * w * (3 - 2 * w);
    const F = e.from;
    for (let i = 0; i < 3; i += 1) {
      cam[i] = F[i] + (O.eye[i] - F[i]) * k;
      cam[i + 3] = F[i + 3] + (O.c[i] - F[i + 3]) * k;
    }
    /* up first and across after, or it goes through what is beside the road */
    cam[1] = F[1] + (O.eye[1] - F[1]) * Math.sin((k * Math.PI) / 2);
    cams.useQuat = false;
    cams.roll = 0;
    cams.fov = F[6] + (46 - F[6]) * k;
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

  /* The run as a page of manga, over the results. */
  page(words, file, back) {
    if (this.paged || this.screen || !this.edit) {
      return;
    }
    const { D } = this;
    this.paged = true;
    const over = () => {
      if (!this.paged) {
        return; /* put away with the game */
      }
      this.paged = null;
      this.snap = null;
      if (this.edit) {
        this.top();
      }
      back();
    };
    import('../../ui/runpage.js').then((m) => {
      if (this.paged !== true) {
        return;
      }
      this.paged = m.openPage(D.env.root || D.root, {
        take: (k, grab) => this.still(k, grab), words, file, back: over,
      });
    }).catch((e) => {
      console.warn('drift: the page did not load', e);
      over();
    });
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
    /* all of it cut, and so all who had a hand in it known */
    this.plan(Infinity);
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
    /* and one still on its way does not come up over the menu: it did, with
     * a Back that did nothing (2026-12-25) */
    const page = this.paged;
    this.paged = null;
    if (page && page.close) {
      page.close();
    }
    this.close();
    this.D.dh.guests.hold(false);
    this.cars(null);
  }
}
