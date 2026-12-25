/*
 * surfmine.js: a player's own best wave at a spot, kept, and surfed again by
 * them behind the Set up page.
 *
 * The page has always had somebody surfing behind it, in the player's own
 * colours. Once there is a wave of theirs worth looking at, it is that. It is
 * the heat's own tape (`record` in ./surf.js) made into a ride like the
 * lineup's (../maps/surf/takes.js), thirty moments a second in small numbers:
 * about thirty kilobytes, one for each spot, on this machine and nowhere else.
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

import { DOING, HZ, WIDE } from '../maps/surf/takes.js';

/* What is kept of a moment, and how small a step of it is written down. The
 * numbers are where each is in a moment of takes.js: x off the crest, y, z, the
 * nose, the way up, how low, over on the rail, how fast round, what it is
 * doing, in a barrel, how fast over the water, and a hand on the board. */
const KEEP = [
  [0, 0.004], [1, 0.004], [2, 0.0125],
  [3, 1 / 30000], [4, 1 / 30000], [5, 1 / 30000], [6, 1 / 30000], [7, 1 / 30000], [8, 1 / 30000],
  [9, 0.0002], [10, 0.0002], [11, 0.0002], [12, 1], [13, 1], [14, 0.004], [16, 1],
];
/* A wave worth coming back to: a mark, and how long it was, s. */
export const WORTH_KEEPING = 3;
const SHORT = 5;
const LONG = 60;
/* How much of them sat behind the wave afterwards is kept, s. */
const AFTER = 3;
const keyOf = (spot) => `webfpv.surf.mine.v1.${spot}`;

/* What the wave was, in a word: another day's version of the game may have made
 * it another, and there a board would be ridden through the air. */
export function waveWord(brk, k) {
  const B = brk.raw;
  const out = [B.speed, B.period];
  for (const u of [0.2, 0.5, 0.8]) {
    const L = B.lineAt(k, B.zIn + (B.zOut - B.zIn) * u);
    out.push(L[0], L[1], L[2]);
  }
  return out.map((v) => v.toFixed(2)).join();
}

/* The tape of one wave, `T` (moments in the world, x off the crest), as a ride
 * to keep, or null where there is not one. */
export function packWave(T, brk, mark) {
  const on = T.filter((q) => q.state !== DOING.down);
  const end = on.findIndex((q) => q.state === DOING.out);
  if (on.length !== T.length || T.length < SHORT * HZ || end < 0) {
    return null;
  }
  const n = brk.set.length;
  const { k } = T[0];
  /* (the page comes in on somebody who is up, a second after the rope) */
  const up = T.find((q) => q.state === DOING.ride);
  const t0 = up ? Math.max(T[0].t, up.t - 0.2) : T[0].t;
  const last = Math.min(T[T.length - 1].t, T[end].t + AFTER, t0 + LONG);
  const many = Math.floor((last - t0) * HZ);
  const d = brk.dir;
  const row = (q) => [q.x, q.y, q.z * d, q.fx, q.fy, q.fz * d, q.nx, q.ny, q.nz * d, q.crouch, q.lean * d, q.yaw * d, q.state, q.tube ? 1 : 0, q.rel, q.grab || 0];
  const D = new Int16Array(many * KEEP.length);
  for (let i = 0, j = 0; i < many; i += 1) {
    const t = t0 + i / HZ;
    while (j < T.length - 2 && T[j + 1].t <= t) {
      j += 1;
    }
    const a = row(T[j]);
    const b = row(T[j + 1]);
    const u = Math.min(1, Math.max(0, (t - T[j].t) / Math.max(1e-6, T[j + 1].t - T[j].t)));
    /* a board that has gone about has not been half way, and neither is anybody
     * half in a barrel */
    const about = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] < 0;
    for (let c = 0; c < KEEP.length; c += 1) {
      const step = KEEP[c][1];
      const v = step === 1 || (about && c > 2 && c < 6) ? a[c] : a[c] + (b[c] - a[c]) * u;
      D[i * KEEP.length + c] = Math.max(-32767, Math.min(32767, Math.round((v || 0) / step)));
    }
  }
  let text = '';
  const bytes = new Uint8Array(D.buffer);
  for (let i = 0; i < bytes.length; i += 4096) {
    text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  }
  return {
    size: brk.size.id, k: ((k % n) + n) % n, mark, from: t0 - k * brk.period, go: (up ? up.t : t0) - k * brk.period, n: many, word: waveWord(brk, ((k % n) + n) % n), d: btoa(text),
  };
}

/* And back, as takes.js has one, or null if this is not that wave any more. */
export function unpackWave(o, brk) {
  if (!o || typeof o.d !== 'string' || o.size !== brk.size.id || !Number.isInteger(o.k) || !brk.set[o.k] || o.word !== waveWord(brk, o.k)) {
    return null;
  }
  let D;
  try {
    const text = atob(o.d);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i += 1) {
      bytes[i] = text.charCodeAt(i);
    }
    D = new Int16Array(bytes.buffer);
  } catch (e) {
    return null;
  }
  const n = Math.floor(D.length / KEEP.length);
  if (n !== o.n || n < SHORT * HZ) {
    return null;
  }
  const rows = new Float32Array(n * WIDE);
  for (let i = 0; i < n; i += 1) {
    for (let c = 0; c < KEEP.length; c += 1) {
      rows[i * WIDE + KEEP[c][0]] = D[i * KEEP.length + c] * KEEP[c][1];
    }
  }
  return {
    k: o.k, from: o.from, go: o.go, n, rows, mark: o.mark, made: true, list: [], mine: true,
  };
}

/* The one there is at a spot, as it is kept, or null. */
export function myWave(spot) {
  try {
    return JSON.parse(localStorage.getItem(keyOf(spot)) || 'null');
  } catch (e) {
    return null;
  }
}

/* A wave of theirs that is over: kept if it is the best of them there. */
export function keepMine(spot, T, brk, mark) {
  if (!(mark >= WORTH_KEEPING)) {
    return false;
  }
  const was = myWave(spot);
  if (was && was.mark >= mark && unpackable(was, brk)) {
    return false;
  }
  const o = packWave(T, brk, mark);
  if (!o) {
    return false;
  }
  try {
    localStorage.setItem(keyOf(spot), JSON.stringify(o));
  } catch (e) {
    /* no room, or private mode: the lineup surfs behind the page */
    return false;
  }
  return true;
}

/* One on another size of wave still counts as theirs; one on a wave that is
 * gone does not. */
function unpackable(o, brk) {
  return o.size !== brk.size.id || (Number.isInteger(o.k) && Boolean(brk.set[o.k]) && o.word === waveWord(brk, o.k));
}
