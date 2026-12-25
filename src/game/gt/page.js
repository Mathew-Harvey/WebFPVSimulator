/*
 * page.js: a race as a page of manga (../../ui/runpage.js, which draws it).
 * The film of the race is where every car was, twenty times a second
 * (./replay.js), so three moments of it are put back and looked at through
 * lenses of their own: the best pass, the hardest the car was thrown about,
 * and the nearest somebody else came. Whoever that was has something to say.
 *
 * It is all asked for by a press on the results, with nobody driving, and
 * this file is not fetched before that.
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

import { tr } from '../../i18n/i18n.js';
import { SFX } from '../../ui/lettering.js';
import { openPage } from '../../ui/runpage.js';
import { circuit } from '../../maps/gtring/course.js';
import { wallsOf } from './race.js';
import { HEAD, duelAt } from './replay.js';
import { cupTable } from './keep.js';
import { PLANS } from './plans.js';
import { drawCover } from './cover.js';

/* What the rival in the last picture has to say of it, off what there was
 * between the two of them: `f` is { ahead, whether they came home in front;
 * gap, the seconds there were in it; hit, the hardest the two met; passed, how
 * often you went by them; offs, how often you were off the road; up, the
 * places you made from the grid }, and `odd` one half of them or the other,
 * so that two of them do not say the one thing. */
export function remark(f, odd) {
  if (!f.ahead) {
    if (f.hit > 3) {
      return 'You owe me a new bumper';
    }
    if (f.gap < 1) {
      return 'One more lap and I had you';
    }
    if (f.passed > 0) {
      return odd ? 'That was my line' : 'I know where you brake now';
    }
    return f.gap > 10 ? 'Leave some road for the rest of us' : 'Next time I brake later';
  }
  if (f.hit > 3) {
    return 'I am not a brake, you know';
  }
  if (f.passed > 0) {
    return 'You had me. I had you back';
  }
  if (f.gap < 1.5) {
    return 'My mirrors were full of you';
  }
  if (f.offs > 1) {
    return 'Quick, when you were on the road';
  }
  if (f.up > 3) {
    return 'You came from a long way back';
  }
  return f.gap < 6 ? 'You were quick. I was quicker' : 'I looked for you in my mirrors';
}
/* the three are not to be of the same few seconds, ms */
const APART = 4000;
/* which lens a cover is taken through */
const COVER = 3;
/* how much is played unseen before a picture, for its smoke and its dust */
const LEAD = 1200;
/* and where else a cover looks, ms from the flag, if it cannot be seen there;
 * the flag again if it cannot anywhere */
const SHIFTS = [0, 700, -700, 1500, -1500, -2500, -4000, -6000, 0];
/* where a car's x, z, and the way it points are, in its share of a sample */
const [X, Z, HX, HZ] = [1, 3, 4, 5];

/* Three moments of the race: [{ t, k }] with `k` the other car in it. */
export function moments(log, me, stride, pass) {
  const D = log.data;
  const w = log.stride;
  const cars = Math.round((w - HEAD) / stride);
  const at = (i, k, j) => D[i * w + HEAD + k * stride + j];
  const near = [];
  const hard = [];
  for (let i = 0; i < log.n; i += 1) {
    const a = Math.max(0, i - 2);
    const b = Math.min(log.n - 1, i + 2);
    const s = Math.max(0.05, (D[b * w] - D[a * w]) / 1000);
    const v = Math.hypot(at(b, me, X) - at(a, me, X), at(b, me, Z) - at(a, me, Z)) / s;
    /* how quickly it is being turned, times how fast it goes */
    const turn = Math.abs(at(a, me, HX) * at(b, me, HZ) - at(a, me, HZ) * at(b, me, HX)) / s;
    hard.push(v > 12 && v < 95 ? Math.min(1.5, turn) * v : 0);
    let k = -1;
    let d = 30;
    for (let q = 0; q < cars; q += 1) {
      if (q !== me && at(i, q, 0)) {
        const e = Math.hypot(at(i, q, X) - at(i, me, X), at(i, q, Z) - at(i, me, Z));
        if (e < d) {
          d = e;
          k = q;
        }
      }
    }
    near.push(v > 12 && k >= 0 ? { k, d } : null);
  }
  const got = [];
  const best = (worth) => {
    let top = -1;
    let most = 0;
    for (let i = 0; i < log.n; i += 1) {
      const u = worth(i);
      if (u > most && got.every((g) => Math.abs(g.t - D[i * w]) > APART)) {
        most = u;
        top = i;
      }
    }
    return top;
  };
  const add = (i, k) => {
    got.push(i < 0 ? { t: got.length ? got[0].t : log.ms / 2, k: got.length ? got[0].k : -1 } : { t: D[i * w], k });
  };
  const close = (not) => best((i) => (near[i] ? (1 / (3 + near[i].d)) * (near[i].k === not ? 0.6 : 1) : 0));
  if (pass) {
    got.push({ t: pass.at + 250, k: pass.k });
  } else {
    const i = close(-1);
    add(i, i < 0 ? -1 : near[i].k);
  }
  const c = close(got[0].k);
  add(c, c < 0 ? -1 : near[c].k);
  add(best((i) => hard[i]), -1);
  /* (the page has the wheel second and the other car last) */
  return [got[0], got[2], got[1]];
}

/* Whether `e` is this side of the walls from the car at x, z, all the way to
 * it. What the map knows to be in the way of a lens leaves out its barriers,
 * which a film sees over: a picture a hand from a pit wall was all wall. */
const AT = { d: 0 };
function within(walls, e, x, z) {
  for (let t = 0; t < 1; t += 0.2) {
    if (walls(e[0] + (x - e[0]) * t, e[2] + (z - e[2]) * t, AT) && AT.d < (t ? 0.2 : 0.9)) {
      return false;
    }
  }
  return true;
}

/* Whether a car that is not in the picture for itself stands between a lens at
 * `e` and the one at p, or right in front of the lens. */
function hidden(G, e, p, q) {
  const dx = p[0] - e[0];
  const dz = p[2] - e[2];
  const l = Math.hypot(dx, dz) || 1;
  return G.race.cars.some((c) => {
    const o = G.cars.bikes[c.k] && G.cars.bikes[c.k].pose;
    if (!o || o === p || o === q) {
      return false;
    }
    const x = o[0] - e[0];
    const z = o[2] - e[2];
    const on = (x * dx + z * dz) / l;
    const off = Math.abs(x * dz - z * dx) / l;
    /* (as much as is in the way of all of the car and not only its middle) */
    return on > -2.6 && on < l - 1.5 && off < 2.4 + Math.max(0, on) * 0.3;
  });
}

/* The lens of panel `k`, or of a cover, which is the fourth: [eye, at, fov,
 * ok], nothing solid in the way, and `ok` if no other car is either. */
export function lensOf(G, k, p, q) {
  const [x, y, z, hx, hz] = p;
  const put = (u, o, h) => [x + hx * u - hz * o, y + h, z + hz * u + hx * o];
  let tries;
  let at;
  let fov;
  if (k === 1) {
    /* a back wheel at work, from beside it */
    at = put(-1.0, 0.5, 0.55);
    tries = [[-2.6, 3.3, 0.7], [-2.6, -3.3, 0.7], [0.8, 3.5, 0.8], [0.8, -3.5, 0.8]];
    fov = 42;
  } else if (k === COVER) {
    /* low in front of the car, with the sky over it for the title */
    at = put(0.2, 0, 1.3);
    tries = [[5.9, 3.1, 0.7], [5.9, -3.1, 0.7], [6.8, 1.3, 0.75], [6.8, -1.3, 0.75], [-7.5, 3, 1.1], [-7.5, -3, 1.1]];
    fov = 43;
  } else if (q && Math.hypot(q[0] - x, q[2] - z) < 26) {
    const [u, o, h] = duelAt(p, q);
    const m = k === 0 ? 0.35 : 0.5;
    at = [x + (q[0] - x) * m, y + (q[1] - y) * m + 0.75, z + (q[2] - z) * m];
    if (k === 0) {
      tries = [[u - 4, o * 1.3, 0.75], [u - 4, -o * 1.3, 0.75], [u - 3, o * 0.5, 0.75], [u - 2, 0, 1.6], [u, 0, 2.4]];
      fov = 31;
    } else {
      tries = [[u - 4, o * 2.4, 3], [u - 4, -o * 2.4, 3], [u - 1, o, h + 1.6], [-9, o, 3.2]];
      fov = 40;
    }
  } else {
    at = put(0, 0, 0.6);
    tries = [[5.4, 2.6, 0.9], [5.4, -2.6, 0.9], [-6, 2.4, 2.2]];
    fov = 42;
  }
  /* a phone held upright has the height and not the width: a panel is as wide
   * all the same, and is cut from the middle of it */
  const shape = G.env.canvas.width / G.env.canvas.height;
  const wide = [1.9, 1.15, 1.6, 1.09][k];
  if (shape < wide) {
    fov = Math.min(112, (Math.atan(Math.tan((fov * Math.PI) / 360) * (wide / shape)) * 360) / Math.PI);
  }
  const walls = circuit().touch ? null : wallsOf();
  const free = (e) => (!walls || within(walls, e, x, z)) && G.dh.clear(e, [x, y + 0.9, z]) && G.cars.gapAt(e[0], e[1], e[2], 0.7) >= 0.7 && e[1] > G.dh.ground.floor(e[0], e[2]) + 0.35;
  /* (round a tight bend what is far enough ahead of a car is off the road) */
  const eyes = [1, 0.75, 0.55].flatMap((near) => tries.map(([u, o, h]) => put(u * near, o * near, h)));
  const clear = eyes.find((e) => !hidden(G, e, p, q) && free(e));
  const eye = clear || eyes.find(free) || eyes.find((e) => !walls || within(walls, e, x, z)) || put(-5.5, 0, 2.2);
  /* (the front of a magazine is of the front of a car: from behind is for
   * when there is nowhere else) */
  return [eye, at, fov, Boolean(clear) && (k !== COVER || eyes.indexOf(clear) % tries.length < 4)];
}

/* Where `q` is in the picture, 0 to 1 across and down, or null. */
function placeOf(eye, at, fov, q, w, h) {
  const f = at.map((v, i) => v - eye[i]);
  const l = Math.hypot(...f);
  const [fx, fy, fz] = f.map((v) => v / l);
  const n = Math.hypot(fx, fz) || 1;
  const d = [q[0] - eye[0], q[1] + 1 - eye[1], q[2] - eye[2]];
  const deep = (d[0] * fx + d[1] * fy + d[2] * fz) * 2 * Math.tan((fov * Math.PI) / 360);
  if (deep < 0.5) {
    return null;
  }
  return [0.5 + (((-d[0] * fz + d[2] * fx) / n / deep) * h) / w, 0.5 - (-d[0] * fx * fy / n + d[1] * n - d[2] * fz * fy / n) / deep];
}

/* What there was between the player and `o`, for remark(). */
function between(G, o) {
  const me = G.player;
  const home = (c) => (c.done || c.est ? c.time + c.penalty : 0);
  const gap = home(o) && home(me) && o.finLap === me.finLap ? home(o) - home(me) : (o.place < me.place ? -99 : 99);
  return {
    ahead: o.place < me.place,
    gap: Math.abs(gap),
    hit: G.met.get(o) || 0,
    passed: G.passes.filter((q) => q.k === o.k).length,
    offs: G.offs,
    up: me.slot + 1 - me.place,
  };
}

/* The front of a magazine, for a cup that ended in the first three places:
 * what is on it, or null. */
export function coverOf(G) {
  const place = G.cupOver ? cupTable(G.cup).findIndex((q) => q.name === G.player.name) + 1 : 0;
  if (place < 1 || place > 3) {
    return null;
  }
  return {
    place,
    title: tr(G.titleOf()),
    line: [...G.raced().slice(1), G.player.spec.name].map(tr).join(' \u00b7 '),
    races: G.cup.races.map((r) => ({ name: PLANS[r.id].name, place: r.place, plan: PLANS[r.id] })),
  };
}

/* The page of `G`'s race, over its results; `back` when it is put away. */
export function racePage(G, back) {
  const cover = coverOf(G);
  const pass = G.finestPass();
  /* (a cover is of the car as it comes over the last line) */
  const flag = (G.player.time + 2.5) * 1000 + 200;
  const looks = cover ? [{ t: flag, k: -1 }] : moments(G.log, G.me, G.cars.FILM_STRIDE, pass);
  const { place } = G.result;
  const other = cover ? null : G.race.cars.find((c) => c.k === looks[2].k);
  const words = cover || {
    place: G.R.name,
    call: `${Math.round(G.top * 3.6)} km/h`,
    big: `P${place}`,
    badge: '',
    line: [...G.raced(), G.player.spec.name].map(tr).join(' \u00b7 '),
    said: other && other.bot ? tr(remark(between(G, other), other.name.charCodeAt(0) % 2)) : '',
    sound: SFX.tail,
  };
  const was = { ...G.reel };
  /* one of them: put there, a second of what the tyres made of it played
   * unseen, a lens for it, and the frame that is drawn next */
  G.shooting = null;
  const snapped = () => {
    const { k, done, grab } = G.shooting;
    const { k: them } = looks[k];
    const r = G.reel;
    const q = them >= 0 ? G.cars.bikes[them].pose : null;
    const p = G.cars.bikes[G.me].pose;
    let lens;
    /* (home in the middle of the pack there may be no place to see it from,
     * and it is taken a moment before, or after) */
    for (const by of cover ? SHIFTS : [0]) {
      const t = Math.max(LEAD, Math.min(looks[k].t + by, G.log.ms - 60));
      Object.assign(r, {
        t: Math.max(0, t - LEAD), i: 0, last: 0, rate: 1, pass: null, view: 0,
      });
      G.fx.clear();
      while (r.t < t - 1) {
        G.playReel(Math.min(0.04, (t - r.t) / 1000), true);
      }
      lens = lensOf(G, cover ? COVER : k, p, q);
      if (lens[3]) {
        break;
      }
    }
    const [eye, at, fov] = lens;
    for (let i = 0; i < 3; i += 1) {
      G.cam[i] = eye[i];
      G.cam[3 + i] = at[i];
    }
    G.fov = fov;
    G.useQuat = false;
    r.rate = 0;
    G.shooting = null;
    /* it is drawn when this frame's work is done, and still there after it */
    queueMicrotask(() => {
      const c = grab(G.env.canvas);
      if (k === 2 && q) {
        /* who says it, then the player: the balloon keeps off both */
        c.marks = [q, p].map((o) => placeOf(eye, at, fov, o, c.width, c.height));
      }
      done(c);
    });
  };
  return openPage(G.env.root || G.hud.root, {
    take: (k, grab) => new Promise((done) => {
      G.shooting = { k, done, grab, snapped };
    }),
    words,
    ...(cover ? { draw: drawCover, panels: 1 } : {}),
    file: cover ? `webfpv-cup-p${cover.place}` : `webfpv-${G.R.id}-p${place}`,
    back: () => {
      G.shooting = null;
      if (G.reel) {
        Object.assign(G.reel, was, { i: 0 });
        G.fx.clear();
      }
      back();
    },
  });
}
