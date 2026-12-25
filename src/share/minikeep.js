/*
 * minikeep.js: the keeper of the games' own achievements: what is earned, and
 * how far each counted one has got, kept on this machine and nowhere else.
 *
 * It listens to src/game/minievents.js (the four games on the ground and the
 * films of them), has src/game/minigoals.js judge each event, writes what
 * changed, and tells whoever asked (the toast, the page, and one day Steam).
 * Nothing leaves the machine and nothing in it says when something was done
 * but the day, or where, or with whom: the kept record is a day for each
 * unlock, a count for each stat and lists of track ids and game names.
 *
 * It is the game's own list and not Steam's. The owner, 2026-12-24: "in game
 * achievements only for now". To put them on Steam later: add each to the
 * Steam edition's list (src/steam/achievements.js there), and call its unlock
 * from `onUnlock`, which is told every unlock including one that was kept
 * before the listener came.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import { onMini } from '../game/minievents.js';
import { joinMem, judge, tidyMem } from '../game/minigoals.js';
import { MINI_IDS, MINI_LIST, MINI_STATS, miniById } from '../game/minilist.js';

export const KEEP_KEY = 'webfpv.mini.v1';
/* Every achievement but the one that asks for the rest. */
const REST = MINI_IDS.filter((id) => id !== 'MINI_EVERYTHING');

function read(storage) {
  try {
    const raw = storage ? storage.getItem(KEEP_KEY) : null;
    const s = raw ? JSON.parse(raw) : null;
    if (s && s.v === 1 && s.unlocked && typeof s.unlocked === 'object') {
      return { ...s, stats: s.stats && typeof s.stats === 'object' ? s.stats : {} };
    }
  } catch (e) {
    /* a record that does not read is begun again, not mended */
  }
  return { v: 1, unlocked: {}, stats: {}, mem: null };
}

/* A browser told to keep nothing throws at the very asking for its storage,
 * and this is asked for as the page starts: the whole game did not open there
 * (2026-12-25). It plays, and what is earned lasts the session. */
function store() {
  try {
    return globalThis.localStorage || null;
  } catch (e) {
    return null;
  }
}

/*
 * A keeper made from a storage, so the Node checks can drive one with a fake.
 * `toast` is told each new unlock, once, as the list's entry.
 */
export function createKeeper({
  storage = store(), toast = null, now = () => Date.now(),
} = {}) {
  const rec = read(storage);
  const listeners = new Set();
  let timer = null;
  const day = () => new Date(now()).toISOString().slice(0, 10);

  const save = () => {
    if (timer) {
      return;
    }
    /* once, after the frame the run ended in */
    timer = setTimeout(() => {
      timer = null;
      /* what another tab earned since this one read is kept with it */
      const other = read(storage);
      rec.unlocked = { ...rec.unlocked, ...other.unlocked };
      for (const id of Object.keys(other.stats)) {
        setStat(id, Number(other.stats[id]) || 0);
      }
      rec.mem = joinMem(rec.mem, other.mem);
      try {
        storage.setItem(KEEP_KEY, JSON.stringify(rec));
      } catch (e) {
        /* a full or private storage keeps it for the session */
      }
    }, 0);
    if (timer && typeof timer.unref === 'function') {
      timer.unref();
    }
  };
  const unlocked = (id) => Boolean(rec.unlocked[id]);
  const stat = (id) => Math.max(0, Math.floor(Number(rec.stats[id]) || 0));
  const setStat = (id, v) => {
    if (Math.floor(v) > stat(id)) {
      rec.stats[id] = Math.floor(v);
    }
  };

  function unlock(id) {
    const a = miniById(id);
    if (!a || unlocked(id)) {
      return false;
    }
    rec.unlocked[id] = day();
    for (const fn of listeners) {
      try {
        fn(a);
      } catch (e) {
        /* a listener is not the game's to stop */
      }
    }
    if (toast) {
      try {
        toast(a);
      } catch (e) {
        /* nor is a toast */
      }
    }
    return true;
  }

  /* Achievements that are a counted stat reaching its number. */
  function sweep() {
    for (const a of MINI_LIST) {
      if (a.stat && !unlocked(a.id) && stat(a.stat.id) >= a.stat.max) {
        unlock(a.id);
      }
    }
    if (!unlocked('MINI_EVERYTHING') && REST.every(unlocked)) {
      unlock('MINI_EVERYTHING');
    }
  }

  function mini(ev) {
    rec.mem = tidyMem(rec.mem);
    const r = judge(ev, rec.mem);
    for (const [id, n] of Object.entries(r.add)) {
      setStat(id, stat(id) + n);
    }
    for (const [id, n] of Object.entries(r.set)) {
      setStat(id, n);
    }
    for (const id of r.unlock) {
      unlock(id);
    }
    sweep();
    save();
  }

  return {
    mini,
    unlocked,
    stat,
    /* every achievement, with whether it is earned and the day, and for a
     * counted one how far it has got */
    list: () => MINI_LIST.map((a) => ({
      ...a, got: unlocked(a.id), day: rec.unlocked[a.id] || '', value: a.stat ? Math.min(a.stat.max, stat(a.stat.id)) : null, max: a.stat ? a.stat.max : null,
    })),
    counts: () => ({ got: MINI_IDS.filter(unlocked).length, all: MINI_IDS.length }),
    /* told each unlock from now on, and each earned before: how Steam would
     * be given them */
    onUnlock: (fn) => {
      listeners.add(fn);
      for (const id of MINI_IDS.filter(unlocked)) {
        fn(miniById(id));
      }
      return () => listeners.delete(fn);
    },
    stats: () => MINI_STATS.map((s) => ({ ...s, value: stat(s.id) })),
  };
}

/* The game's own: listening from the first import, with its toast loaded
 * only when there is something to say. */
let own = null;
export function keeper() {
  if (!own) {
    own = createKeeper({
      toast: (a) => import('../ui/minitoast.js').then((m) => m.showMiniToast(a)).catch(() => {}),
    });
    onMini((ev) => own.mini(ev));
  }
  return own;
}
