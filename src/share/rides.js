/*
 * rides.js: the results of the games on the ground on the public board (its
 * src/rides.js is the copy of record, and names every list there is): the
 * downhill times, the GT laps, the drift marks and the surf heats, and the
 * part of each game's results that shows them: the splits, the world, and
 * the player's own flag.
 *
 *   Read   GET  {board}/api/rides?hill=&mode=&flag=&name=
 *   Post   POST {board}/api/rides { hill: course, mode, name, flag, ms or points, crashes }
 *
 * A TIME OR A MARK. A best with `ms` is a time, less is better; one with
 * `points` is a mark, whole points, more is better. Nothing else about the
 * two is different here.
 *
 * NOTHING IS SENT UNTIL THE RIDER SAYS SO. The list is read when a run
 * ends, because that is when it is shown. A result goes up when Post is
 * pressed, or on its own if the pilot has already turned that on for laps
 * (Settings, autoPost) and has a name. The flag is picked from the list
 * beside the button and may be left at none: it starts at none, and is
 * never guessed from where the browser is.
 *
 * Fetched with the first finish and never before (src/game/ride.js), so a
 * flight and a boot cost nothing for it. A board that is down leaves the
 * splits, which is what the panel showed before there was a board.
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

import { boardOrigin, BOARD_READ_TIMEOUT_MS } from './board.js';
import { readPilotName } from './pilot.js';

const FLAG_KEY = 'webfpv.ride.flag.v1';

/* Every flag there is a list for: the two letter codes of ISO 3166, named
 * by the browser in the pilot's own language. */
const CODES = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');

export function readFlag() {
  try {
    const f = localStorage.getItem(FLAG_KEY) || '';
    return CODES.includes(f) ? f : '';
  } catch (e) {
    return '';
  }
}

function writeFlag(f) {
  try {
    localStorage.setItem(FLAG_KEY, f);
  } catch (e) {
    /* private mode: the pick lasts the page */
  }
}

/* What a player is told when the board does not answer or answers nonsense:
 * never the browser's own words for it, and never a status code. */
const AWAY = 'The board is not answering. Your best is kept here, so post it another time.';
const POST_TIMEOUT_MS = 12000;

async function ask(url, init) {
  let res;
  let body = null;
  try {
    res = await fetch(url, init);
    body = await res.json();
  } catch (e) {
    body = null;
  }
  if (res && res.ok && body) {
    return body;
  }
  if (body && body.code === 'WORDS') {
    throw new Error('That name is not allowed. Pick another.');
  }
  /* A refusal is written for whoever posted; anything else is not. A 404 is a
   * board from before it kept these, which is one that is not answering. */
  throw new Error(res && res.status >= 400 && res.status < 500 && res.status !== 404 && body && body.error ? body.error : AWAY);
}

export async function fetchRides({ course, mode, flag = '', name = '' }, origin = boardOrigin()) {
  const q = new URLSearchParams({ hill: course, mode });
  if (flag) {
    q.set('flag', flag);
  }
  if (name) {
    q.set('name', name);
  }
  return ask(`${origin}/api/rides?${q}`, { signal: AbortSignal.timeout(BOARD_READ_TIMEOUT_MS) });
}

export async function postRide(ride, origin = boardOrigin()) {
  return ask(`${origin}/api/rides`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ride), signal: AbortSignal.timeout(POST_TIMEOUT_MS),
  });
}

/* A best's or a row's own number, and whether `a` is as good as `b`. */
export const valueOf = (r) => (r.points === undefined ? r.ms : r.points);
export const asGood = (a, b) => (b.points === undefined ? a.ms <= b.ms : a.points >= b.points);

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (text !== undefined) {
    e.textContent = text;
  }
  return e;
};

let names = null;
function flagName(code) {
  try {
    names = names || new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'region' });
    return names.of(code) || code;
  } catch (e) {
    return code;
  }
}

/*
 * The board in the results: `host` is the panel's empty slot, `splits` the
 * list already in it. `best` is the player's best on this list, { ms, crashes }
 * or { points, crashes }, or null. `own` is what the page's own list is
 * called on its tab. `ask()` resolves to a name or null.
 */
export function mountRideBoard({
  host, splits, course, mode, best, fmt, ask: askName, auto = false, hidden = false, own = 'Splits',
}) {
  if (hidden) {
    return;
  }
  let flag = readFlag();
  let list = null;
  let tab = 'splits';
  let busy = false;
  let note = '';
  const tabs = el('div', 'ride-b-tabs');
  tabs.setAttribute('role', 'tablist');
  const rows = el('div', 'ride-b-rows');
  const foot = el('div', 'ride-b-foot');
  splits.before(tabs);
  host.append(rows, foot);
  const gone = () => !host.isConnected;

  const line = (at, r, me) => {
    const d = el('div', me ? 'is-me' : '');
    d.append(el('i', '', String(at)), el('span', '', r.name), el('em', '', r.flag), el('b', '', fmt(valueOf(r))));
    return d;
  };
  const paint = () => {
    const name = readPilotName() || '';
    tabs.replaceChildren();
    for (const [id, text] of [['splits', own], ['world', 'World'], ...(flag ? [['flag', flag]] : [])]) {
      const b = el('button', id === tab ? 'is-on' : '', text);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === tab));
      if (id === 'flag') {
        b.title = flagName(flag);
      }
      b.addEventListener('click', () => {
        tab = id;
        b.blur();
        paint();
      });
      tabs.append(b);
    }
    splits.hidden = tab !== 'splits';
    rows.hidden = tab === 'splits';
    rows.replaceChildren();
    if (tab !== 'splits') {
      const all = list ? (tab === 'flag' ? list.local : list.world) : [];
      const me = list && list.me;
      const at = me ? (tab === 'flag' ? me.flagRank : me.rank) : 0;
      const shown = all.slice(0, 5);
      shown.forEach((r, i) => rows.append(line(i + 1, r, Boolean(me && r.id === me.id))));
      if (me && at > shown.length) {
        rows.append(line(at, me, true));
      }
      if (!shown.length) {
        rows.append(el('p', '', list ? 'Nobody has posted here yet. Be the first.' : 'The board is not answering.'));
      }
    }
    foot.replaceChildren();
    /* a post is offered while the rider's best is not the one up there */
    const owed = Boolean(best && list && !(list.me && asGood(list.me, best)));
    if (owed) {
      const post = el('button', 'ride-b-post', busy ? 'Posting' : `Post ${fmt(valueOf(best))}`);
      post.type = 'button';
      post.disabled = busy;
      post.addEventListener('click', () => {
        post.blur();
        send();
      });
      const pick = el('select', 'ride-b-flag');
      pick.setAttribute('aria-label', 'Your flag');
      pick.append(new Option('No flag', ''));
      for (const [c, n] of CODES.map((k) => [k, flagName(k)]).sort((a, b) => a[1].localeCompare(b[1]))) {
        pick.append(new Option(n, c));
      }
      pick.value = flag;
      pick.addEventListener('change', () => {
        flag = pick.value;
        writeFlag(flag);
        pick.blur();
        read();
      });
      foot.append(pick, post);
    }
    if (note) {
      foot.append(el('p', '', note));
    } else if (list && list.me && !owed) {
      foot.append(el('p', '', list.me.flagRank
        ? `You are ${list.me.rank} of ${list.total} in the world and ${list.me.flagRank} of ${list.flagTotal} for ${flagName(flag)}.`
        : `You are ${list.me.rank} of ${list.total} in the world.`));
    }
  };
  const read = async () => {
    try {
      list = await fetchRides({
        course, mode, flag, name: readPilotName() || '',
      });
    } catch (e) {
      list = null;
    }
    if (!gone()) {
      paint();
    }
  };
  const send = async () => {
    if (busy) {
      return;
    }
    const name = readPilotName() || await askName();
    if (!name || gone()) {
      return;
    }
    busy = true;
    note = '';
    paint();
    try {
      list = await postRide({
        hill: course, mode, name, flag, [best.points === undefined ? 'ms' : 'points']: Math.round(valueOf(best)), crashes: best.crashes || 0,
      });
      tab = flag && list.me && list.me.rank > 5 ? 'flag' : 'world';
    } catch (e) {
      note = e.message;
    }
    busy = false;
    if (!gone()) {
      paint();
    }
  };
  paint();
  read().then(() => {
    if (gone() || !list) {
      return;
    }
    if (tab === 'splits' && list.total) {
      tab = 'world';
      paint();
    }
    if (auto && readPilotName() && best && !(list.me && asGood(list.me, best))) {
      send();
    }
  });
}
