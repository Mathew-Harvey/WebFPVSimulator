/*
 * takes.js: the surfers already out there. One rides each wave of the set,
 * over and over, for a quad to chase, and they are the rivals of a heat.
 *
 * Each ride is surfed once, when the sea is made, by src/game/surfbot.js on
 * the board src/game/surfmodel.js gives the pilot, and kept as a row of
 * numbers thirty times a second against the wave's own clock. So a surfer is
 * where they are because of the sea's time and nothing else: the same in a
 * film run backwards, and on every page of a room.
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

import { STYLES, SurfBot } from '../../game/surfbot.js';
import { SurfModel, SURF_STEP, TOW_FROM } from '../../game/surfmodel.js';
import { WaveCard } from '../../game/surfjudge.js';

export const HZ = 30;
const STEPS = Math.round(1 / (HZ * SURF_STEP));
/* How long before the board their shoulders go into a turn, in moments: a
 * seventh of a second, as they do for a hand on the stick. */
const AHEAD = 4;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
/* A moment: x off the crest, y, z, the nose, the way up, how low, over on
 * the rail, how fast it comes round, what it is doing, in a barrel or not,
 * how fast over the water, sprung or not, and a hand on the board; and, once
 * they are off it, where the board is, x off the crest, its nose and its deck. */
export const WIDE = 26;
export const DOING = { tow: 0, ride: 1, air: 2, down: 3, out: 4 };
/* How long a surfer is seen after it is over, seconds. */
const AFTER = 5;
/* The one of them that does not make it, a wave in six: a sea nobody ever falls
 * in is a sea nobody is afraid of. It is a ride like the rest, of somebody going
 * for all of it, and the first of so many tries that came to grief. Where none
 * of them did they stay in it too long, from this many seconds into it: that was
 * how all of them fell until 2026-12-25, at the same place, for no reason. */
const FALLS = 4;
const TRIES = 7;
const TOO_LONG = 6;
/* The bot with the board held back and the lip coming. */
const LATE = {
  steer: 0, drive: 0, stall: 1, pop: false,
};

/* The riders, a wave of the set each. */
export const NAMES = ['Kaia', 'Tama', 'Noa', 'Ren', 'Isla', 'Bodhi'];
export const SKILLS = [0.7, 0.6, 0.95, 0.8, 0.65, 0.9];

/*
 * WHAT A WAVE LOOKS LIKE COMING, to whoever is sitting there with `style`
 * (../../game/surfbot.js): 0 is one to let go by and 1 is the one they came
 * for. The longest barrel in it is most of what a wave is worth to anybody,
 * and all of it to some; the rest is the wall there is to turn on, and how
 * tall it stands up.
 */
export function promise(brk, k, style) {
  const B = brk.raw;
  const n = B.set.length;
  const of = (j) => {
    let run = 0;
    let most = 0;
    let wall = 0;
    let tall = 0;
    let all = 0;
    for (let z = B.towZ + 20; z < B.last + 10; z += 6) {
      const L = B.lineAt(j, z);
      run = L[2] >= 0.6 ? run + 6 : 0;
      most = Math.max(most, run);
      wall += L[2] < 0.6 ? 6 : 0;
      tall += L[1] * 6;
      all += 6;
    }
    return [most, wall / all, tall / all / B.size.h];
  };
  const [most, wall, tall] = of(k);
  let best = 0;
  for (let j = 0; j < n; j += 1) {
    best = Math.max(best, of(j)[0]);
  }
  const keen = clamp(0.75 / style.tube, 0.4, 0.9);
  const open = best > 40 ? most / best : 0.5;
  return clamp(keen * open + (1 - keen) * (0.6 * wall + 0.4 * tall), 0, 1);
}

/*
 * WHO TAKES WHICH, wave by wave of the set: the best of them has the first pick
 * of it, and so on down. Each used to have the wave that came at their own
 * number, so the one who is there for the barrels was seen on the wave that is
 * all wall. Out: for each wave, which of NAMES.
 */
export function lineupOf(brk) {
  const n = brk.set.length;
  const who = Array.from({ length: n }, () => -1);
  const order = SKILLS.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  for (const i of order) {
    let best = -1;
    let most = -1;
    for (let k = 0; k < n; k += 1) {
      const v = who[k] < 0 ? promise(brk, k, STYLES[i]) : -1;
      if (v > most) {
        most = v;
        best = k;
      }
    }
    who[best] = i;
  }
  return who;
}

/* A pose of the model's as the world has it, where the spot is a left: what
 * points down the line points the other way, and right is left. */
export function turned(q) {
  q.z = -q.z;
  q.fz = -q.fz;
  q.nz = -q.nz;
  q.vz = -q.vz;
  q.lean = -q.lean;
  q.yaw = -q.yaw;
  if (q.board) {
    q.board[2] = -q.board[2];
    q.board[5] = -q.board[5];
    q.board[8] = -q.board[8];
  }
  return q;
}

/* One ride of wave k by the one of NAMES who `who` is, start to finish, and
 * how much they want of it (`push`, surfbot.js). It stops for breath: a ride is
 * a few hundredths of a second of work, and a page that is up cannot be still
 * for that. */
export function* rideSteps(sea, k, who, skill, seed, push = 0.5, trip = false) {
  const brk = sea.raw;
  const m = new SurfModel(brk, 'manual');
  const bot = new SurfBot(skill, seed, STYLES[who], push);
  const card = new WaveCard();
  const start = k * brk.period + startOf(brk, k);
  m.reset(k, start);
  bot.reset();
  const rows = [];
  let over = 0;
  let go = 0;
  let sprung = 0;
  for (let n = 0; n < 240 * 60 && over < AFTER; n += 1) {
    const t = start + n * SURF_STEP;
    if (n % 15 === 14) {
      yield;
    }
    if (n % STEPS === 0) {
      rows.push(
        m.x - brk.crestX(k, t), m.y, m.z, m.fx, m.fy, m.fz, m.nx, m.ny, m.nz,
        m.crouch, m.lean, m.yaw || 0, DOING[m.state], m.tube > 0 ? 1 : 0, m.rel, sprung, m.state === 'air' && m.gripped ? 1 : 0,
      );
      for (let j = 0; j < 9; j += 1) {
        rows.push(m.state === 'down' ? m.fall.at[j] - (j === 0 ? brk.crestX(k, t) : 0) : 0);
      }
      sprung = 0;
    }
    const s = bot.think(m, SURF_STEP, t);
    m.step(SURF_STEP, trip && m.state === 'ride' && m.ride > TOO_LONG && m.ph > -1.6 ? LATE : s, t);
    if (m.event === 'go') {
      go = t;
    }
    if (m.event === 'land' || m.event === 'carve' || m.event === 'pump') {
      sprung = 1;
    }
    if (m.tube > 0 || m.state === 'air') {
      card.hold(m.ride);
    }
    for (const q of m.tricks) {
      card.add(q);
    }
    m.tricks.length = 0;
    if (m.state === 'down' || m.state === 'out') {
      over += SURF_STEP;
    }
  }
  return {
    k, who, from: start - k * brk.period, n: rows.length / WIDE, rows: new Float32Array(rows), go: go - k * brk.period, mark: card.mark(), best: card.best(), made: m.state === 'out', why: m.why, list: card.list,
  };
}

/* The rope of wave k is taken here, seconds into the wave's own time. */
/* (kept, for the few waves that are about: it was worked out again for every
 * rider of every picture, and it is the same till the swell is another) */
const starts = new Map();
let startsOf = null;
let startsIn = null;
export const startOf = (brk, k) => {
  if (startsOf !== brk.raw || startsIn !== brk.size || starts.size > 64) {
    starts.clear();
    startsOf = brk.raw;
    startsIn = brk.size;
  }
  let v = starts.get(k);
  if (v === undefined) {
    v = brk.raw.lineAt(k, brk.towZ)[0] + TOW_FROM * brk.fall;
    starts.set(k, v);
  }
  return v;
};

/*
 * A ride for each wave of the set: the first of a few tries that is worth
 * watching, since nobody films a surfer who falls at the start. `out[k]` is
 * there as soon as it is known, in the order they are wanted.
 */
export function* takeSteps(brk, out, order = brk.set.map((w, k) => k)) {
  const lineup = lineupOf(brk);
  for (const k of order) {
    const who = lineup[k];
    const falls = k === FALLS;
    let best = null;
    for (let i = 0; i < TRIES; i += 1) {
      const r = yield* rideSteps(brk, k, who, SKILLS[who], 11 + k * 7 + i * 31, falls ? 1 : 0.5 - 0.08 * i, falls && i === TRIES - 1);
      /* (and nobody sees a fall that is over before it was a ride) */
      const ok = falls ? !r.made && r.n > 7 * HZ + AFTER * HZ : r.made;
      if (!best || r.n + (ok ? 1e4 : 0) > best.n + (best.ok ? 1e4 : 0)) {
        best = r;
        best.ok = ok;
      }
      if (ok) {
        break;
      }
    }
    out[k] = best;
  }
}

export function takesOf(brk) {
  const out = [];
  for (const step of takeSteps(brk, out)) {
    void step;
  }
  return out;
}

/* How much of a fist is up, `s` after they came out of a barrel; and for one
 * that has been ridden, when they did, moments of it. */
const PROUD_S = 2.2;
export const proud = (s) => (s > 0.12 && s < 2 ? Math.min(1, (s - 0.12) / 0.18, (2 - s) / 0.4) : 0);
export const earns = (secs) => secs >= PROUD_S;
function outsOf(T) {
  if (!T.outs) {
    T.outs = [];
    let run = 0;
    for (let i = 0; i < T.n; i += 1) {
      const a = i * WIDE;
      if (T.rows[a + 13] > 0) {
        run += 1;
      } else if (run) {
        if (T.rows[a + 12] === DOING.ride && earns(run / HZ)) {
          T.outs.push(i);
        }
        run = 0;
      }
    }
  }
  return T.outs;
}

/*
 * Take `T` at sea time t on wave k into `out`, or out.on false. The turns
 * between two moments are slid; a wipeout is not a jump, so nothing is cut.
 */
export function takeAt(T, brk, k, t, out) {
  const s = (t - k * brk.period - T.from) * HZ;
  out.on = s >= 0 && s < T.n - 1;
  if (!out.on) {
    return out;
  }
  const i = Math.floor(s);
  const u = s - i;
  const D = T.rows;
  const a = i * WIDE;
  const b = a + WIDE;
  const at = (j) => D[a + j] + (D[b + j] - D[a + j]) * u;
  out.x = at(0) + brk.crestX(k, t);
  out.y = at(1);
  out.z = at(2);
  /* turned round in the air to land the other way is a flip of the nose */
  const flip = D[a + 3] * D[b + 3] + D[a + 4] * D[b + 4] + D[a + 5] * D[b + 5] < 0;
  const v = flip ? 0 : u;
  out.fx = D[a + 3] + (D[b + 3] - D[a + 3]) * v;
  out.fy = D[a + 4] + (D[b + 4] - D[a + 4]) * v;
  out.fz = D[a + 5] + (D[b + 5] - D[a + 5]) * v;
  out.nx = at(6);
  out.ny = at(7);
  out.nz = at(8);
  out.crouch = at(9);
  out.lean = at(10);
  out.yaw = at(11);
  out.state = D[a + 12];
  out.tube = D[a + 13] > 0;
  out.rel = at(14);
  out.grab = D[a + 16];
  out.claim = D[a + 12] === DOING.out && T.mark > 5.5;
  out.proud = 0;
  for (const o of outsOf(T)) {
    out.proud = Math.max(out.proud, proud((s - o) / HZ));
  }
  out.vx = brk.speed + (D[b] - D[a]) * HZ;
  out.vy = (D[b + 1] - D[a + 1]) * HZ;
  out.vz = (D[b + 2] - D[a + 2]) * HZ;
  out.board = null;
  if (out.state === DOING.down) {
    /* (their own, and the moment they came off has the one before it bare) */
    out.loose = out.loose || new Float64Array(9);
    const w = D[b + 12] === DOING.down ? u : 0;
    for (let j = 0; j < 9; j += 1) {
      out.loose[j] = D[a + 17 + j] + (D[b + 17 + j] - D[a + 17 + j]) * w;
    }
    out.loose[0] += brk.crestX(k, t);
    out.board = out.loose;
  }
  /* and no ski on its way to them: whoever was looked at last may have had one,
   * and it sat under a rival in the middle of their best wave */
  out.pick = -1;
  out.k = k;
  out.since = t - k * brk.period - T.go;
  /* and where they are about to lean, which their shoulders know already */
  const c = Math.min(T.n - 2, i + AHEAD) * WIDE + 10;
  out.want = (D[c] + (D[c + WIDE] - D[c]) * u) * brk.dir;
  return brk.dir < 0 ? turned(out) : out;
}
