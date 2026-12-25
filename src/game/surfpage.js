/*
 * surfpage.js: a heat as a page of manga (../ui/runpage.js): the barrel, the
 * turn, and how it ended, out of the film behind the results, each by a lens
 * of its own. It is asked for by a press on the results, with nobody surfing,
 * and not before.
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

import { tr } from '../i18n/i18n.js';
import { DOING } from '../maps/surf/takes.js';
import { openPage } from '../ui/runpage.js';

/* What they say in the last of them, by how it went. */
export const SAID = {
  won: 'Did you see that one?', fell: 'The wave started it', else: 'One more wave. Just one',
};
/* No two of the three are of the same few seconds of a wave, s of the film. */
const APART = 1.6;
/* How much is played unseen before a picture, for its spray, s. */
const LEAD = 1.3;

/* Metres off the surfer: out from the wave, up, and on down the line; how long
 * a lens; and how far over the middle of them it looks. The first with no water in the
 * way is the one. */
const LENSES = {
  tube: [[[4.4, 0.7, 7.6], 37, 0.5], [[2.6, 0.9, 6.4], 43, 0.5], [[6.4, 1.6, 9], 33, 0.6], [[1.4, 0.9, 5], 56, 0.3]],
  drop: [[[13, 1.2, 9], 36, 1.5], [[15, 3, 10], 36, 1.6], [[10, 5, 9], 42, 0.8]],
  turn: [[[7, 0.7, 5.4], 26, 0.1], [[8, 2, 3], 27, 0.1], [[6, 3.4, 7], 28, 0.1], [[4, 4.6, 7], 32, 0]],
  end: [[[5, 0.5, 7.4], 25, 0.45], [[6.6, 1.5, 5], 27, 0.45], [[4, 4, 7], 30, 0.35]],
  fall: [[[9, 1.2, 5], 25, 0.2], [[10, 3.4, 4], 25, 0.2], [[8, 6, 6], 28, 0]],
};

/* Three moments of a film: [{ i, lens }], the rows of it by number. */
export function moments(F) {
  const n = F.length;
  const got = [];
  const free = (i) => got.every((g) => Math.abs(F[g.i].at - F[i].at) > APART);
  const best = (worth) => {
    let top = -1;
    let most = 0;
    for (let i = 0; i < n; i += 1) {
      const v = worth(F[i], i);
      if (v > most && free(i)) {
        most = v;
        top = i;
      }
    }
    return top;
  };
  /* the longest barrel, past the middle of it, or the foot of the drop down the
   * biggest there was */
  let a = -1;
  let long = 0.6;
  for (let i = 0; i < n; i += 1) {
    if (F[i].tube) {
      let j = i;
      while (j + 1 < n && F[j + 1].tube && F[j + 1].w === F[i].w) {
        j += 1;
      }
      if (F[j].t - F[i].t > long) {
        long = F[j].t - F[i].t;
        a = Math.round(i + (j - i) * 0.6);
      }
      i = j;
    }
  }
  if (a >= 0) {
    got.push({ i: a, lens: 'tube' });
  } else {
    a = best((q) => (q.state === DOING.ride && q.since > 0.5 && q.since < 6 ? q.h * (1 + Math.max(0, -q.vy) * 0.08) : 0));
    got.push({ i: Math.max(0, a), lens: 'drop' });
  }
  /* off the ground, or the hardest they had it over */
  /* (with the wave behind them: whoever has gone off the back of it is somebody
   * low over flat water, and the whole of the picture is that) */
  let b = best((q) => (q.state === DOING.air && q.x > -1.5 ? 5 + q.vy * -Math.sign(q.vy) * 0.2 : 0));
  if (b < 0) {
    b = best((q) => (q.state === DOING.ride && !q.tube && q.since > 1 ? Math.abs(q.lean) * q.rel * (q.fy < 0 ? 1.2 : 1) : 0));
  }
  got.push({ i: b < 0 ? got[0].i : b, lens: 'turn' });
  /* and how it ended: arms up, or off it, or the last of the best of them */
  let c = best((q, i) => {
    const o = F[Math.max(0, i - 24)];
    return q.claim && o.claim && o.w === q.w && i && !(q.over > 1.6) ? i : 0;
  });
  let lens = 'end';
  if (c < 0) {
    /* one while the rope is still about them only when there is no other */
    c = best((q) => (q.state === DOING.down && q.over > 0.2 && q.over < 0.5 ? q.h * (q.since > 3.5 ? 1 : 0.2) : 0));
    lens = c < 0 ? 'end' : 'fall';
  }
  if (c < 0) {
    c = best((q, i) => (q.state === DOING.ride && !q.tube ? i : 0));
  }
  got.push({ i: c < 0 ? n - 1 : c, lens });
  return got;
}

/* The page of game `G`'s heat, over its results; `back` when it is put away. */
export function heatPage(G, back) {
  const F = G.film;
  const looks = moments(F);
  const B = G.at.brk;
  const r = G.result;
  const was = { ...G.edit };
  const end = looks[2];
  const words = {
    place: tr(G.course.name),
    call: r.tube > 0.6 ? `${tr('Barrel')} ${r.tube.toFixed(1)} s` : `${Math.round(r.top * 3.6)} km/h`,
    big: r.total.toFixed(1),
    badge: r.place ? `P${r.place}` : '',
    line: [r.size, G.modeName(r.mode)].concat(G.bestMove() || []).map(tr).join(' \u00b7 '),
    said: tr(end.lens === 'fall' ? SAID.fell : (r.place === 1 ? SAID.won : SAID.else)),
    sound: '\u30b4\u30b4\u30b4\u30b4',
  };
  const dry = (e, p) => {
    for (let j = 0; j < 12; j += 1) {
      const u = j / 13;
      if (B.depth(e[0] + (p[0] - e[0]) * u, e[1] + (p[1] - e[1]) * u, e[2] + (p[2] - e[2]) * u, G.t).wet) {
        return false;
      }
    }
    return e[1] > 0.5;
  };
  const snapped = () => {
    const { k, done } = G.snap;
    G.snap = null;
    const { i, lens } = looks[k];
    const e = G.edit;
    const to = F[i].at;
    /* from the same wave, and no further back than the film has it in one */
    let a = i;
    while (a > 0 && F[a - 1].w === F[i].w && F[a].t - F[a - 1].t < 0.2 && to - F[a - 1].at < LEAD) {
      a -= 1;
    }
    Object.assign(e, { t: F[a].at, i: a, set: -1, rate: 1, view: 0 });
    G.off = null;
    G.people.filmCut();
    for (let s = 0; s < 60 && e.t < to - 1e-4; s += 1) {
      G.playEdit(Math.min(1 / 30, to - e.t));
      /* (no rope across it that they let go of two seconds ago) */
      G.people.self.since = 9;
      G.people.frame(G.t);
    }
    e.rate = 0;
    /* the middle of them, between the board and their eyes as they were drawn:
     * nobody low on a wave stands the way the water does */
    const S = G.people.self;
    const h = B.size.h;
    const head = G.people.eyes([0, 0, 0]);
    /* (and whoever falls is drawn out in front of what has them) */
    const out = S.board ? G.people.out : 0;
    const p = [S.x + out + (head[0] - out) * 0.55, S.y + head[1] * 0.55, S.z + head[2] * 0.55];
    const tries = LENSES[lens].map(([[x, y, z], fov, up]) => [[S.x + out + x, Math.max(1, S.y + y), S.z + z * B.dir], fov, up]);
    const [eye, fov, up] = tries.find((q) => dry(q[0], p)) || tries[tries.length - 1];
    const at = [p[0], p[1] + up * (lens === 'drop' ? Math.min(1.2, h / 12) : 1), p[2]];
    if (k === 2) {
      /* to one side in the last, away from the curl, for what they say */
      const far = 0.75 / Math.hypot(eye[0] - at[0], eye[2] - at[2]);
      const [x, z] = [eye[0] - at[0], eye[2] - at[2]];
      at[0] += z * far * B.dir;
      at[2] -= x * far * B.dir;
    }
    G.cam.splice(0, 6, ...eye, ...at);
    G.useQuat = false;
    G.eyes = false;
    /* a phone held upright has the height and not the width: a panel is as wide
     * all the same, and is cut from the middle of it */
    const from = G.env.canvas;
    const shape = from.width / from.height;
    const wide = [1.7, 1.15, 1.5][k];
    G.fov = shape < wide ? Math.min(110, (Math.atan(Math.tan((fov * Math.PI) / 360) * (wide / shape)) * 360) / Math.PI) : fov;
    /* it is drawn when this frame's work is done, and still there after it */
    queueMicrotask(() => {
      const tall = from.height;
      const w = Math.min(from.width, Math.round(tall * 2));
      const u = Math.min(1, 1300 / w);
      const c = document.createElement('canvas');
      c.width = Math.round(w * u);
      c.height = Math.round(tall * u);
      c.getContext('2d').drawImage(from, (from.width - w) / 2, 0, w, tall, 0, 0, c.width, c.height);
      if (k === 2) {
        /* who says it, and the rest of them, which it keeps off */
        c.marks = [1, 0.3].map((v) => placeOf(eye, at, G.fov, [S.x + out + (head[0] - out) * v, S.y + head[1] * v + 0.25, S.z + head[2] * v], w / tall));
      }
      done(c);
    });
  };
  return openPage(G.env.root || G.hud.box.parentNode, {
    take: (k) => new Promise((done) => {
      G.snap = { k, done, snapped };
    }),
    words,
    file: `webfpv-${G.course.id}-${r.total.toFixed(1)}`,
    back: () => {
      G.snap = null;
      if (G.edit) {
        Object.assign(G.edit, { t: was.t, i: 0, set: -1, rate: 1, view: 0 });
        G.off = null;
        G.people.filmCut();
      }
      back();
    },
  });
}

/* Where `q` is in a picture `wide` times as wide as it is high, 0 to 1 across
 * and down, or null. */
function placeOf(eye, at, fov, q, wide) {
  const f = at.map((v, i) => v - eye[i]);
  const l = Math.hypot(...f);
  const [fx, fy, fz] = f.map((v) => v / l);
  const n = Math.hypot(fx, fz) || 1;
  const d = q.map((v, i) => v - eye[i]);
  const deep = (d[0] * fx + d[1] * fy + d[2] * fz) * 2 * Math.tan((fov * Math.PI) / 360);
  if (deep < 0.5) {
    return null;
  }
  return [0.5 + (-d[0] * fz + d[2] * fx) / n / deep / wide, 0.5 - ((-d[0] * fx * fy) / n + d[1] * n - (d[2] * fz * fy) / n) / deep];
}
