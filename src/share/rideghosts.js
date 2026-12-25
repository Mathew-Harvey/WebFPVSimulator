/*
 * rideghosts.js: the runs a rider can have beside them on a bike track. Their
 * own best, kept in this browser, and the runs of whoever is on the track's
 * list and posted theirs with the time.
 *
 * A run is a tape (./ridetape.js): where the bike was and how it was held, ten
 * times a second, and nothing about who rode it. Whose it is is the name on
 * the row, which is on the list for everybody already.
 *
 * NOTHING IS FETCHED BEFORE IT IS ASKED FOR. The list is read when a rider
 * turns the set up row on past their own best, and one run when they pick it.
 * A board that is away leaves them with what they had, and says so.
 *
 * WHERE FROM is the public board on the web. The Steam edition has lists of
 * its own and hands over { list({ track, mode }), read(id) } at boot with
 * setGhostSource; list answers [{ id, name, ms }], best first, with only those
 * that have a run, and read answers its tape. Until it does there is only the
 * rider's own best there.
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

import {
  TAPE_HZ, ghostWrong, lapPath, lapRows, lapTape, tapeOf, tapeRows, tapeWrong,
} from './ridetape.js';

const KEY = 'webfpv.ride.ghost.v2.';
const keyOf = (track, mode) => `${KEY}${track}.${mode}`;
/* How long a list that was read is good for, ms. */
const FRESH_MS = 60000;

let source;
export function setGhostSource(s) {
  source = s;
  /* what the last one said is not this one's */
  lists.clear();
  tapes.clear();
}
const WEB = {
  async list({ track, mode }) {
    const { fetchRides } = await import('./rides.js');
    const got = await fetchRides({ course: track, mode });
    return got.world.filter((r) => r.ghost === true);
  },
  async read(id) {
    const { boardOrigin, BOARD_READ_TIMEOUT_MS } = await import('./board.js');
    const res = await fetch(`${boardOrigin()}/api/rides/${encodeURIComponent(id)}/ghost`, { signal: AbortSignal.timeout(BOARD_READ_TIMEOUT_MS) });
    if (!res.ok) {
      throw new Error('no ghost');
    }
    return (await res.json()).ghost;
  },
};
/* `web` is whether this is the edition the public board is for. */
const from = (web) => source || (web ? WEB : null);
export const hasGhostList = (web) => Boolean(from(web));

/* The take of a run (src/game/ride.js) as a tape: a row every tenth of a second,
 * between the two moments of the take it falls between. */
export function tapeOfTake(take, course, ms) {
  const rows = [];
  const step = 1000 / TAPE_HZ;
  let i = 0;
  for (let t = 0; t <= ms && take.length > 1; t += step) {
    while (i < take.length - 2 && take[i + 1].t <= t) {
      i += 1;
    }
    const a = take[i];
    const b = take[i + 1];
    /* put back after a fall, or a flip that has come round: not halfway */
    const cut = Math.abs(b.s - a.s) > 4 || Math.abs((b.flip || 0) - (a.flip || 0)) > 2;
    const u = b.t > a.t && !cut ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
    const at = (k) => (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * u;
    rows.push([at('s'), at('d'), at('y'), at('pitch'), at('roll'), at('yaw'), at('flip'), at('whip'), at('tuck'), a.down > 0 ? 2 : (a.air ? 1 : 0)]);
  }
  try {
    const tape = tapeOf(rows, course.finishS);
    return tape && !tapeWrong(tape, ms) ? tape : '';
  } catch (e) {
    /* somewhere no tape goes: a run without a ghost is still a run */
    return '';
  }
}

/* The rider's own best, for as long as it is their best. */
export function keepGhost(track, mode, ms, tape) {
  try {
    if (tape) {
      localStorage.setItem(keyOf(track, mode), JSON.stringify({ ms, tape }));
    } else {
      localStorage.removeItem(keyOf(track, mode));
    }
  } catch (e) {
    /* full or private: the ghost lasts the session */
  }
}
export function ownGhost(track, mode, ms) {
  try {
    const g = JSON.parse(localStorage.getItem(keyOf(track, mode)) || 'null');
    return g && g.ms === ms && !ghostWrong(g.tape, ms) ? g.tape : '';
  } catch (e) {
    return '';
  }
}

/* A lap of a race car as a tape, '' for what is none; and a tape as the game
 * keeps a lap, { path, ms } a place every `ms`, or null for one that is not of
 * this circuit as it is laid now. */
export function tapeOfLap(path, step, length, ms) {
  const tape = lapTape(path, step, length);
  return tape && !ghostWrong(tape, ms) ? tape : '';
}
export function lapOn(tape, length) {
  const g = tape ? lapRows(tape) : null;
  return g && Math.abs(g.length - length) < 1 ? { path: lapPath(g), ms: g.step } : null;
}

/* A tape as it is ridden beside, or null for one that is not of this track as
 * it is laid now. */
export function ghostOn(tape, course) {
  const g = tape ? tapeRows(tape) : null;
  return g && Math.abs(g.length - course.finishS) < 1 ? g : null;
}

/*
 * Where it is `ms` after the drop in, into `out`, or false when it is over the
 * line or lies beside its bike. The rows are a tenth of a second apart, which
 * at speed is a metre and a half, so between them it goes by a curve through
 * the four about it and not along a line.
 */
export function ghostAt(g, ms, out) {
  const { n, T } = g;
  const f = (ms * TAPE_HZ) / 1000;
  const i = Math.floor(f);
  if (i >= n - 1 || T[9][i] > 1.5) {
    return false;
  }
  const u = f - i;
  const b = i + 1;
  const cut = Math.abs(T[0][b] - T[0][i]) > 4 || T[9][b] > 1.5;
  const a = i && !(Math.abs(T[0][i] - T[0][i - 1]) > 4) ? i - 1 : i;
  const e = i + 2 < n && !(Math.abs(T[0][i + 2] - T[0][b]) > 4) ? i + 2 : b;
  const at = (V) => (cut ? V[i] : V[i] + 0.5 * u * (V[b] - V[a] + u * (2 * V[a] - 5 * V[i] + 4 * V[b] - V[e] + u * (3 * (V[i] - V[b]) + V[e] - V[a]))));
  out.s = at(T[0]);
  out.d = at(T[1]);
  out.y = at(T[2]);
  out.pitch = at(T[3]);
  out.roll = at(T[4]);
  out.yaw = at(T[5]);
  /* all the way round is where it began */
  out.flip = Math.abs(T[6][b] - T[6][i]) > 2 ? T[6][i] : T[6][i] + (T[6][b] - T[6][i]) * u;
  out.whip = at(T[7]);
  out.tuck = T[8][i] + (T[8][b] - T[8][i]) * u;
  out.air = T[9][i] > 0.5 ? 1 : 0;
  return true;
}

/* The list, as { rows: [{ id, name, ms }] } or { away: true }. */
const lists = new Map();
export async function ghostList({ track, mode, web }) {
  const key = keyOf(track, mode);
  const had = lists.get(key);
  if (had && Date.now() - had.at < FRESH_MS) {
    return had;
  }
  try {
    const rows = await from(web).list({ track, mode });
    const got = { at: Date.now(), rows: rows.map((r) => ({ id: r.id, name: String(r.name), ms: r.ms })) };
    lists.set(key, got);
    return got;
  } catch (e) {
    return { away: true, rows: [] };
  }
}

/* One of them, read once. Resolves to a tape, or '' when there is none to have. */
const tapes = new Map();
export function ghostRead(row, web) {
  if (!tapes.has(row.id)) {
    const got = (async () => from(web).read(row.id))().then((tape) => (ghostWrong(tape, row.ms) ? '' : tape)).catch(() => {
      tapes.delete(row.id);
      return '';
    });
    tapes.set(row.id, got);
    if (tapes.size > 12) {
      tapes.delete(tapes.keys().next().value);
    }
  }
  return tapes.get(row.id);
}
