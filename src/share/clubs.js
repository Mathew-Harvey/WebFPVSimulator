/*
 * clubs.js: the simulator's side of a club on the board.
 *
 * WHY THIS EXISTS. A pilot asked on 2026-12-09 for a group board their club
 * can race on without everybody being Steam friends. The board keeps the
 * club (its src/clubs.js); this keeps which clubs this browser joined, and
 * talks to the board for it. A club is reached by its code alone, typed or
 * from a link, because nobody is ever put in anything.
 *
 * WHAT GOES OVER THE WIRE. The per browser key the ratings and rooms already
 * use (rating.js raterKey), which the board hashes before it reads it, a
 * name, and a lap: the track's board id, the lap in milliseconds, the best
 * three in a row if there was one, and which edition flew it. Nothing is
 * sent until the pilot joins a club, and a lap is sent only on one of that
 * club's tracks, from an idle turn after the lap was filed, never from the
 * flight frame.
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

import { boardOrigin } from './board.js';
import { raterKey } from './rating.js';
import { DESKTOP, STEAM_EDITION, allowReach } from '../steam/edition.js';
import { PICK_A, PICK_B } from '../net/picks.js';

const STORE_KEY = 'webfpv.clubs.v1';
const MAX_HELD = 12;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{8}$`);

let memory = [];

/* What a person typed, folded the way the board folds it. */
export function readClubCode(raw) {
  const code = String(raw ?? '').toUpperCase().replace(/[\s-]/g, '');
  return CODE_RE.test(code) ? code : null;
}

export function showCode(code) {
  return code ? `${code.slice(0, 4)} ${code.slice(4)}` : '';
}

/* The clubs this browser joined: [{ code, name, organiserKey?, tracks:
 * [{ id, name }], safe }]. The track list is the last one the board gave,
 * so the lap hook can tell a club track without asking. */
export function myClubs() {
  try {
    const held = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(held) ? held.filter((c) => c && readClubCode(c.code)) : [];
  } catch (e) {
    return memory;
  }
}

function keepClubs(list) {
  const out = list.slice(0, MAX_HELD);
  memory = out;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(out));
  } catch (e) {
    /* Private mode: held for this visit. */
  }
}

/* Remember a club, or refresh what is known about it, newest first. */
export function rememberClub(club, organiserKey = null) {
  const held = myClubs();
  const old = held.find((c) => c.code === club.code) || {};
  const row = {
    code: club.code,
    name: club.name,
    safe: Boolean(club.safe),
    tracks: (club.tracks || []).map((t) => ({ id: t.id, name: t.name })),
    you: club.you ? club.you.name : (old.you || ''),
    organiserKey: organiserKey || old.organiserKey || null,
  };
  keepClubs([row, ...held.filter((c) => c.code !== club.code)]);
  return row;
}

export function forgetClub(code) {
  keepClubs(myClubs().filter((c) => c.code !== code));
}

/* The clubs a lap on this board track counts for. */
export function clubsRacing(trackId) {
  if (!trackId) {
    return [];
  }
  return myClubs().filter((c) => c.you && c.tracks.some((t) => t.id === trackId));
}

/*
 * Why a lap stays off a club's board, or '' when it goes. A club compares
 * like with like, so Arcade, a tune, a changed weight and 3D stay off it.
 * Realistic physics is the club's own call and is not in this list: the
 * caller must not hand a Tuned tag that only Realistic physics earned
 * (offStock counts that switch as Tuned off the quad's default, which kept
 * every lap of a pilot who turned it on a whoop off the board, 2026-12-19).
 */
export function clubLapRefusal({ arcade = false, tune = false, weight = false, is3d = false } = {}) {
  if (arcade) {
    return 'flown on Arcade';
  }
  if (tune) {
    return 'flown with a custom tune';
  }
  if (weight) {
    return 'flown at a changed weight';
  }
  return is3d ? 'flown in 3D' : '';
}

/* A fresh picked handle: three numbers, never text, the same lists the
 * rooms use, for a school safe club. */
export function randomPick() {
  const r = (n) => Math.floor(Math.random() * n);
  return [r(PICK_A.length), r(PICK_B.length), 10 + r(90)];
}

/*
 * THE STEAM EDITION IS OFFLINE until the pilot says yes (its PLAN.md B7).
 * Joining or starting a club is that yes, for the board's clubs routes and
 * nothing else, the way Fly together's is for rooms: each call asks the
 * desktop to open them, which it does only while the content profile
 * allows community features, and the page's own guard is told the same.
 * Nothing here runs until the pilot opens Clubs or has joined one. On the
 * web this is nothing.
 */
async function openClubs(origin) {
  if (!STEAM_EDITION) {
    return true;
  }
  let ok = false;
  try {
    ok = Boolean(DESKTOP && DESKTOP.app && typeof DESKTOP.app.community === 'function' && await DESKTOP.app.community(true));
  } catch (e) {
    ok = false;
  }
  allowReach(`${origin}/api/clubs`, ok);
  return ok;
}

async function call(path, body = null, origin = boardOrigin()) {
  if (!(await openClubs(origin))) {
    throw new Error('Clubs need the game online, and it could not go online.');
  }
  const res = await fetch(`${origin}/api/clubs${path}`, body ? {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  } : { cache: 'no-store' });
  let json = {};
  try {
    json = await res.json();
  } catch (e) {
    json = {};
  }
  if (!res.ok) {
    const err = new Error(json.error || 'The board did not answer.');
    err.status = res.status;
    err.code = json.code || '';
    throw err;
  }
  return json;
}

export async function createClub({ name, safe, scoring, tracks }) {
  const out = await call('', { name, safe, scoring, tracks });
  rememberClub(out.club, out.organiserKey);
  return out;
}

export async function readClub(code) {
  const out = await call(`/${code}/me`, { key: raterKey() });
  if (myClubs().some((c) => c.code === code)) {
    rememberClub(out.club);
  }
  return out.club;
}

export async function joinClub(code, { name = null, pick = null } = {}) {
  const out = await call(`/${code}/join`, pick ? { key: raterKey(), pick } : { key: raterKey(), name });
  rememberClub(out.club);
  return out.club;
}

export async function manageClub(code, body) {
  const held = myClubs().find((c) => c.code === code);
  if (!held || !held.organiserKey) {
    throw new Error('Only the club\'s organiser can change it.');
  }
  const out = await call(`/${code}/manage`, { ...body, organiserKey: held.organiserKey });
  rememberClub(out.club);
  return out.club;
}

/* A lap on a board track, sent to every joined club that races it. Called
 * from an idle turn. Answers the names of the clubs where it was a best,
 * with `failed`: [{ name, why }] for each club that refused it or did not
 * answer, so the pilot is told (2026-12-19: a refusal used to vanish here).
 * In whole milliseconds, which is all a board took: a lap's clock falls
 * between two of them, so until 2026-12-24 every lap was refused. */
export async function postClubLap({ trackId, lapMs, threeMs = null, edition = 'web' }) {
  const clubs = clubsRacing(trackId);
  const bests = [];
  bests.failed = [];
  for (const c of clubs) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const out = await call(`/${c.code}/times`, {
        key: raterKey(), track: trackId, lapMs: Math.round(lapMs), threeMs: threeMs ? Math.round(threeMs) : undefined, edition,
      });
      if (out.improved) {
        bests.push(c.name);
      }
    } catch (e) {
      if (e.status === 404 || e.code === 'NOT_MEMBER') {
        forgetClub(c.code);
      }
      bests.failed.push({ name: c.name, why: (e && e.message) || 'The board did not answer.' });
    }
  }
  return bests;
}

/* The club's page on the board, for a screen at the field. */
export function clubPageUrl(code) {
  return `${boardOrigin()}/club/${code}`;
}
