/*
 * mytimes.js: the pilot's own lap times, one row per track, kept in this
 * browser.
 *
 * WHY THIS EXISTS. A Steam pilot wrote, on 2026-12-09, "shows no times saved
 * on all the courses despite me setting times in each". They were right.
 * Every card read the public board's record and nothing else: in the Steam
 * game the board's copy has no times at all, and on the web a lap reaches
 * the board only when the pilot presses Post and types a name. The laps were
 * kept, but under one key per quad setup (recordKey in src/main.js), with no
 * track in it, so nothing could say "your best on THIS track".
 *
 * This is that answer. One row per track and aircraft class: the best lap,
 * the best three in a row, how many laps, when, the best of each day for the
 * little graph on the times page, and the setup the best was flown on as
 * words a pilot reads ("Arcade", "Weight 120%") rather than as a separate
 * hidden record. The board stays the fair, stock-only list; this is the
 * pilot's own book, and a lap on any setup belongs in it.
 *
 * WRITTEN OFF THE FLIGHT FRAME. main.js hands a finished lap here from an
 * idle turn, never inside the frame that counted it, so a lap costs the
 * flight loop nothing (the project's latency rule). Reading is a menu's job.
 *
 * A KEY NAMES A TRACK, NOT A LAYOUT VERSION. `share:<board id>` for a track
 * on the board (the Steam game's own copy uses the same ids),
 * `local:<document id>` for one in this browser's library, `world:<map id>`
 * for a world with its own gates. A local track the pilot edits keeps its
 * row: they are still racing their track.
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

export const MYTIMES_KEY = 'webfpv.mytimes.v1';

/* Enough for every track a keen pilot flies in a year; the oldest by last
 * flight goes first past it, so the store can never grow without end. */
const MAX_TRACKS = 400;
/* Days kept per track for the "your best over time" line. */
const MAX_DAYS = 30;
/* A lap shorter than this is a timing fault, longer is a pilot who went to
 * make tea. Neither is a lap anybody wants on a card. */
const MIN_MS = 500;
const MAX_MS = 30 * 60 * 1000;

function storage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch (e) {
    return null;
  }
}

function clsOf(cls) {
  return cls === 'micro' ? 'micro' : 'full';
}

/* The row's key: the class first, so a whoop lap and a five inch lap on the
 * same board track are two rows, as they are two records everywhere else. */
function rowKey(key, cls) {
  return `${clsOf(cls)}|${key}`;
}

/*
 * The key for a track, from whatever the caller holds. `share` wins: a board
 * track flown from the library is still the board's track. Null when there
 * is nothing to name, which every caller reads as "keep no row".
 */
export function trackTimesKey({ shareId = null, docId = null, worldId = null } = {}) {
  if (shareId) {
    return `share:${String(shareId)}`;
  }
  if (docId) {
    return `local:${String(docId)}`;
  }
  if (worldId) {
    return `world:${String(worldId)}`;
  }
  return null;
}

export function readMyTimes() {
  const s = storage();
  if (!s) {
    return {};
  }
  try {
    const raw = JSON.parse(s.getItem(MYTIMES_KEY) || '{}');
    return raw && typeof raw === 'object' && raw.tracks && typeof raw.tracks === 'object' ? raw.tracks : {};
  } catch (e) {
    return {};
  }
}

function writeMyTimes(tracks) {
  const s = storage();
  if (!s) {
    return false;
  }
  try {
    s.setItem(MYTIMES_KEY, JSON.stringify({ v: 1, tracks }));
    return true;
  } catch (e) {
    return false;
  }
}

function okMs(ms) {
  return Number.isFinite(ms) && ms >= MIN_MS && ms <= MAX_MS;
}

function dayOf(utc) {
  return String(utc || '').slice(0, 10);
}

/*
 * One finished lap. Returns what it did to the row: { first, best, three }
 * (each a boolean: the first lap ever kept here, a new best lap, a new best
 * three) so the results screen can say so, or null when nothing was kept.
 *
 *   key, cls  the track (trackTimesKey) and the aircraft class
 *   name      the track's name as the pilot saw it, for the times page
 *   docId     the document's own id, when there is one, so the pilot's
 *             library card finds a row filed under the board's id: a track
 *             this browser published is flown from the share seat
 *   ms        the lap
 *   threeMs   the best three in a row this run, when it has one
 *   tags      words for a setup off stock, kept with the best they set
 *   utc       when, as an ISO string (the caller's clock, for tests)
 */
export function recordMyLap({
  key, cls, name = '', docId = null, ms, threeMs = null, tags = [], utc = new Date().toISOString(),
} = {}) {
  if (!key || !okMs(ms)) {
    return null;
  }
  const tracks = readMyTimes();
  const k = rowKey(key, cls);
  const prev = tracks[k] && typeof tracks[k] === 'object' ? tracks[k] : null;
  const row = prev ? { ...prev } : {
    key, cls: clsOf(cls), name: '', best: null, bestUtc: '', tags: [], three: null, threeUtc: '', laps: 0, firstUtc: utc, lastUtc: utc, days: [],
  };
  if (name) {
    row.name = String(name).slice(0, 80);
  }
  if (docId) {
    row.docId = String(docId).slice(0, 80);
  }
  const best = !okMs(row.best) || ms < row.best;
  if (best) {
    row.best = Math.round(ms);
    row.bestUtc = utc;
    row.tags = Array.isArray(tags) ? tags.filter((t) => typeof t === 'string' && t).slice(0, 6) : [];
  }
  const three = okMs(threeMs) && (!okMs(row.three) || threeMs < row.three);
  if (three) {
    row.three = Math.round(threeMs);
    row.threeUtc = utc;
  }
  row.laps = (Number(row.laps) || 0) + 1;
  row.lastUtc = utc;
  /* The best of each day, newest last, for the line on the times page. */
  const days = Array.isArray(row.days) ? row.days.filter((d) => d && okMs(d.ms)) : [];
  const day = dayOf(utc);
  const last = days[days.length - 1];
  if (last && last.d === day) {
    last.ms = Math.min(last.ms, Math.round(ms));
  } else {
    days.push({ d: day, ms: Math.round(ms) });
  }
  row.days = days.slice(-MAX_DAYS);
  tracks[k] = row;
  /* Past the cap, the row flown longest ago goes. */
  const keys = Object.keys(tracks);
  if (keys.length > MAX_TRACKS) {
    keys.sort((a, b) => String(tracks[a].lastUtc).localeCompare(String(tracks[b].lastUtc)));
    for (const old of keys.slice(0, keys.length - MAX_TRACKS)) {
      delete tracks[old];
    }
  }
  if (!writeMyTimes(tracks)) {
    return null;
  }
  return { first: !prev, best, three };
}

/* The row for one track, or null. */
export function myTimeFor(key, cls) {
  if (!key) {
    return null;
  }
  const row = readMyTimes()[rowKey(key, cls)];
  return row && okMs(row.best) ? row : null;
}

/* A reader that holds one copy of the store, for a menu painting fifty
 * cards: one parse, not fifty. */
export function myTimesReader() {
  const tracks = readMyTimes();
  const byDoc = new Map();
  for (const r of Object.values(tracks)) {
    if (r && r.docId && okMs(r.best)) {
      const k = `${r.cls}|${r.docId}`;
      const had = byDoc.get(k);
      if (!had || r.best < had.best) {
        byDoc.set(k, r);
      }
    }
  }
  /* By key, then by the document's id when the caller has one. */
  return (key, cls, docId = null) => {
    const row = key ? tracks[rowKey(key, cls)] : null;
    if (row && okMs(row.best)) {
      return row;
    }
    return docId ? byDoc.get(`${clsOf(cls)}|${docId}`) || null : null;
  };
}

/* Every row for one class, the one flown most recently first. */
export function listMyTimes(cls) {
  const want = clsOf(cls);
  return Object.values(readMyTimes())
    .filter((r) => r && r.cls === want && okMs(r.best))
    .sort((a, b) => String(b.lastUtc).localeCompare(String(a.lastUtc)));
}

/* Take one track off the book (the times page's Forget). */
export function forgetMyTime(key, cls) {
  const tracks = readMyTimes();
  const k = rowKey(key, cls);
  if (!tracks[k]) {
    return false;
  }
  delete tracks[k];
  return writeMyTimes(tracks);
}

/* The setup words a best was set on, as one short line, or ''. */
export function myTagsText(row) {
  return row && Array.isArray(row.tags) && row.tags.length ? row.tags.join(', ') : '';
}
