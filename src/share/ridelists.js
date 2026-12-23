/*
 * ridelists.js: the player's own best on every list of the games on the
 * ground, and how each is written. It is the one place that knows where the
 * four games keep a best, so a card on the Mini games page, the Leaderboard
 * page (src/ui/listpage.js) and the results say one number the same way. They
 * used to be read three times over: a card said "121.3 s" for a run the
 * results had as 2:01.34, and one lap of 1:59.97 was "1:60.0".
 *
 * It reads and never writes: a best is the game's own to keep. It is loaded
 * at boot with the cards, so it imports the track list and nothing more.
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

import { ALL_LISTS, FREE, LIST_WAYS } from '../maps/tracks.js';

export const listById = (id) => ALL_LISTS.find((l) => l.id === id) || null;

/* A best's or a row's own number, and whether `a` is as good as `b`. */
export const valueOf = (r) => (r.points === undefined ? r.ms : r.points);
export const asGood = (a, b) => (b.points === undefined ? a.ms <= b.ms : a.points >= b.points);

/* 1:59.970, in thousandths, which is what the lists are ordered by: two rows
 * that read the same would look like a mistake. */
export function clock(ms) {
  const t = Math.max(0, Math.round(ms));
  const s = Math.floor(t / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${String(t % 1000).padStart(3, '0')}`;
}

/* What a list's number is read as: a time, or a mark kept in tenths, a heat's
 * out of 20 and a drift run's out of 100. */
export function sayValue(list, v) {
  if (!list.marks) {
    return clock(v);
  }
  return (v / 10).toFixed(1);
}

const read = (key) => {
  try {
    return JSON.parse(globalThis.localStorage.getItem(key) || 'null');
  } catch (e) {
    return null;
  }
};
const GT_CARS = ['shiden', 'tengu', 'raiko', 'okami'];
const YARD_DRIFT = 'm:trk-1b4a7d00';

/* Each game's own keys: src/game/gt/gt.js (listOf), src/game/ride.js,
 * src/game/drift/drive.js (list) and src/game/surf.js (bests). A circuit's
 * list is its quickest lap in any of the cars, as its results post it. */
const KEPT = {
  car(l, way) {
    let ms = 0;
    for (const car of GT_CARS) {
      const v = read(`webfpv.gt.best.v1.${l.id === 'gtring' ? '' : `${l.id}.`}${car}${way === 'manual' ? '.raw' : ''}`);
      if (v && v.t > 20 && v.t < 900 && (!ms || v.t * 1000 < ms)) {
        ms = v.t * 1000;
      }
    }
    return ms ? { ms: Math.round(ms), crashes: 0 } : null;
  },
  bike(l, way) {
    const v = read(`webfpv.downhill.best2.${l.id}.${way}`);
    return v && v.ms > 0 ? { ms: Math.round(v.ms), crashes: v.crashes || 0 } : null;
  },
  drift(l, way) {
    const v = read(`webfpv.drive.best.v1.${l.id === 'built' ? YARD_DRIFT : l.id}${way === 'assist' ? '.assist' : ''}`);
    return v && v.total > 0 ? { points: Math.round(v.total * 10), crashes: 0 } : null;
  },
  surf(l, way) {
    const all = read('webfpv.surf.best.v1') || {};
    if (l.id.startsWith('surf-')) {
      const v = all[`${l.id.slice(5)}.${way}`];
      return v > 0 ? { points: Math.round(v * 10), crashes: 0 } : null;
    }
    /* any other wave has one list, whatever the size of the day */
    const v = Math.max(0, ...Object.entries(all).filter(([k, n]) => k.startsWith(`${l.id}:`) && k.endsWith(`.${way}`) && Number.isFinite(n)).map(([, n]) => n));
    return v > 0 ? { points: Math.round(v * 10), crashes: 0 } : null;
  },
};

/* The player's best on a list, { ms, crashes } or { points, crashes }, or
 * null: what its results offer to post. */
export function bestOn(list, way) {
  return KEPT[list.game](list, way);
}

/* The best over both ways and over `lists`, or null. */
function bestOf(lists) {
  let out = null;
  for (const l of lists) {
    for (const [way] of LIST_WAYS) {
      const b = bestOn(l, way);
      if (b && (!out || !asGood(out.best, b))) {
        out = { list: l, best: b };
      }
    }
  }
  return out;
}

/*
 * What the cards on the Mini games page say, by the card's own id. A lap is
 * the circuit's the card opens on (`ring`), and says which: the quickest of
 * them all is the shortest circuit's and nothing more. A drift is the best on
 * any road there is a list for or the player's own.
 */
export function cardBests(ring = FREE.car) {
  const out = {};
  const put = (card, hit, says) => {
    if (hit) {
      out[card] = says(sayValue(hit.list, valueOf(hit.best)), hit.list);
    }
  };
  /* the free hill's, or the first with one: a time is of a hill, and the
   * quickest of all of them is only the shortest */
  const hills = ALL_LISTS.filter((l) => l.game === 'bike');
  put('mg-dhsteps', hills.map((l) => bestOf([l])).find(Boolean), (v, l) => `ride ${v}, ${l.name}`);
  put('mg-gtring', bestOf(ALL_LISTS.filter((l) => l.id === ring)), (v, l) => `lap ${v}, ${l.name}`);
  /* and so is a heat: of the first spot there is one at */
  put('mg-surf', ALL_LISTS.filter((l) => l.game === 'surf').map((l) => bestOf([l])).find(Boolean), (v, l) => `heat ${v}, ${l.name}`);
  let run = bestOf(ALL_LISTS.filter((l) => l.game === 'drift'));
  try {
    const st = globalThis.localStorage;
    for (let i = 0; i < st.length; i += 1) {
      const key = st.key(i) || '';
      const v = key.startsWith('webfpv.drive.best.v1.') ? read(key) : null;
      if (v && v.total > 0 && (!run || v.total * 10 > run.best.points)) {
        run = { list: listById('drift'), best: { points: Math.round(v.total * 10) } };
      }
    }
  } catch (e) {
    /* No storage: no bests to show. */
  }
  put('mg-drive', run, (v) => `run ${v}`);
  return out;
}

/*
 * WHERE THE LISTS ARE READ FROM. The web's is the public board
 * (src/share/rides.js) and needs nothing said. The Steam edition has Steam's
 * own and hands them over once, at boot, as { scopes(): [[id, name]],
 * read({ list, way }) }: read answers every scope's list at once, { [id]:
 * { rows: [{ rank, name, flag, value, me }], total, me } }, or { away: 'why,
 * in words' }. With neither there is no Leaderboard button.
 */
let source = null;
let made = false;
export function setListSource(s) {
  source = s;
  made = true;
}
export function listSource(web) {
  return made ? source : web;
}
export const hasLists = (steam) => (made ? Boolean(source) : !steam);
