/*
 * rides.js: the results of the games on the ground on the public board (its
 * src/rides.js is the copy of record, and names every list there is): the
 * downhill times, the GT laps, the drift marks and the surf heats, and the
 * part of each game's results that shows them: the splits, the world, and
 * the player's own flag. The page with every list on it is
 * src/ui/listpage.js, and it reads them through here.
 *
 *   Read   GET  {board}/api/rides?hill=&mode=&flag=&name=&id=
 *   Post   POST {board}/api/rides { hill: list, mode, name, flag, ms or points, crashes }
 *
 * A TIME OR A MARK. A best with `ms` is a time, less is better; one with
 * `points` is a mark, whole points, more is better. Nothing else about the
 * two is different here.
 *
 * NOTHING IS SENT UNTIL THE RIDER SAYS SO. The list is read when a run
 * ends, because that is when it is shown. A result goes up when Post is
 * pressed, or on its own if the pilot has already turned that on for laps
 * (Settings, autoPost) and has a name. The flag is picked beside the button
 * and may be left at none: it starts at none, and is never guessed from where
 * the browser is.
 *
 * WHOSE ROW IT IS is told by the row's own id, kept here from the answer to
 * the post (MINE_KEY), and never by the name: two riders called Sam were each
 * shown the other's time as theirs. The board is sent nothing new for it. A
 * row with this rider's name that is not one of theirs is said to be somebody
 * else's, and is never written over without asking.
 *
 * A BOARD THAT IS DOWN loses nothing: the best is kept by the game, and a
 * post that was asked for is kept too (OWED_KEY) and goes up once, when the
 * board next answers. The panel says so, in the result's own place.
 *
 * NOTHING MOVES UNDER THE FINGER. The panel is as tall before the board
 * answers as after, and it stays on the tab the player is on: the world used
 * to arrive a second late, take the place of the result that was being read
 * and push the buttons down as they were pressed.
 *
 * Fetched with the first finish and never before (src/game/ride.js), so a
 * flight and a boot cost nothing for it.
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
import { ownGhost } from './rideghosts.js';
import { asGood, listById, valueOf } from './ridelists.js';

export { asGood, valueOf };

const FLAG_KEY = 'webfpv.ride.flag.v1';
/* The rows this browser has put up, by list and way: { id, v }, and `off`,
 * the number of one an admin took down. */
const MINE_KEY = 'webfpv.ride.mine.v1';
/* The posts the rider asked for while the board was away, by list and way. */
const OWED_KEY = 'webfpv.ride.owed.v1';

const readMap = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch (e) {
    return {};
  }
};
const writeMap = (key, map) => {
  try {
    if (Object.keys(map).length) {
      localStorage.setItem(key, JSON.stringify(map));
    } else {
      localStorage.removeItem(key);
    }
  } catch (e) {
    /* private mode: it lasts the page, which is where it is shown */
  }
};
const keyOf = (course, mode) => `${course}.${mode}`;
export const mineOn = (course, mode) => readMap(MINE_KEY)[keyOf(course, mode)] || null;
function keepMine(course, mode, now) {
  const all = readMap(MINE_KEY);
  all[keyOf(course, mode)] = { ...all[keyOf(course, mode)], ...now };
  writeMap(MINE_KEY, all);
}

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

export function writeFlag(f) {
  try {
    localStorage.setItem(FLAG_KEY, f);
  } catch (e) {
    /* private mode: the pick lasts the page */
  }
}

/* What a player is told when the board does not answer or answers nonsense:
 * never the browser's own words for it, and never a status code. */
const AWAY = 'The board is not answering. Your best is saved here.';
const POST_TIMEOUT_MS = 12000;

/* A refusal, with what to do about it: `code` 'NAME' is a name to change,
 * 'REMOVED' a result that was taken off, 'AWAY' a board to try again. */
class Refused extends Error {
  constructor(message, code = '') {
    super(message);
    this.code = code;
  }
}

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
    throw new Refused('That name has a word in it that cannot go on the board. Pick another.', 'NAME');
  }
  /* A refusal is written for whoever posted; anything else is not. A 404 is a
   * board from before it kept these, which is one that is not answering. */
  if (res && res.status >= 400 && res.status < 500 && res.status !== 404 && body && body.error) {
    throw new Refused(body.error, body.code || '');
  }
  throw new Refused(AWAY, 'AWAY');
}

export async function fetchRides({
  course, mode, flag = '', name = '', id = '',
}, origin = boardOrigin()) {
  const q = new URLSearchParams({ hill: course, mode });
  if (flag) {
    q.set('flag', flag);
  }
  if (name) {
    q.set('name', name);
  }
  if (id) {
    q.set('id', id);
  }
  const list = await ask(`${origin}/api/rides?${q}`, { signal: AbortSignal.timeout(BOARD_READ_TIMEOUT_MS) });
  /* An answer with no list in it is no answer (a proxy's page, a board halfway
   * through a deploy). Handed on, it stopped the results card in the middle of
   * painting itself, with "Reading the list" on it for good. */
  if (!Array.isArray(list.world)) {
    throw new Refused(AWAY, 'AWAY');
  }
  return { ...list, local: Array.isArray(list.local) ? list.local : [] };
}

export async function postRide(ride, origin = boardOrigin()) {
  return ask(`${origin}/api/rides`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ride), signal: AbortSignal.timeout(POST_TIMEOUT_MS),
  });
}

/*
 * A list as this rider sees it: the board's answer, with `mine` their own row
 * or null, and `other` a row that has their name and is not theirs. A row put
 * up before ids were kept is known by its number being this browser's best,
 * once, and by its id from then on.
 */
export async function readList({ course, mode, best = null }) {
  const flag = readFlag();
  const had = mineOn(course, mode);
  const list = await fetchRides({
    course, mode, flag, name: readPilotName() || '', id: (had && had.id) || '',
  });
  return sorted(list, { course, mode, best });
}

function sorted(list, { course, mode, best = null }) {
  const had = mineOn(course, mode);
  const me = list.me || null;
  let own = Boolean(me && had && had.id === me.id);
  if (me && !own && !(had && had.id) && best && valueOf(me) === Math.round(valueOf(best))) {
    keepMine(course, mode, { id: me.id, v: valueOf(me) });
    own = true;
  }
  return { ...list, mine: own ? me : null, other: me && !own ? me : null };
}

/* A bike's time and a car's go up with the run they were, for others to race
 * (./rideghosts.js), and a board from before it kept those has the time alone. */
async function sent(ride) {
  const run = ride.ms ? ownGhost(ride.hill, ride.mode, ride.ms) : '';
  if (run) {
    try {
      return await postRide({ ...ride, ghost: run });
    } catch (e) {
      if (e.code) {
        throw e;
      }
    }
  }
  return postRide(ride);
}

/* One result up, kept as this browser's own when it is. */
async function put(ride) {
  const course = ride.hill;
  try {
    const list = await sent(ride);
    const v = valueOf(ride);
    if (list.me && (list.improved || (valueOf(list.me) === v && list.me.name === ride.name))) {
      keepMine(course, ride.mode, { id: list.me.id, v });
    }
    return sorted(list, { course, mode: ride.mode });
  } catch (e) {
    if (e.code === 'REMOVED') {
      keepMine(course, ride.mode, { off: valueOf(ride) });
    }
    throw e;
  }
}

/*
 * WHAT IS OWED. Each goes once: it is taken off the list before it is sent
 * and put back only if the board was still away. Asked for whenever the board
 * has just answered something, a while after a post that failed, when the
 * browser is back on line, and at a boot that finds any (src/main.js).
 */
const AGAIN_MS = [30000, 120000, 600000];
let tries = 0;
let timer = 0;
let sending = false;
/* How the last list drawn hears of it. Held by the list's own element and only
 * lent to this file, because it reaches the whole game that list is of: held
 * here, the car, its paint and its sounds stayed for as long as the page did. */
let whenSent = null;

export function owe(ride) {
  const all = readMap(OWED_KEY);
  const key = keyOf(ride.hill, ride.mode);
  /* never the worse of two: one that comes back from a board still away found
   * a better run waiting, and took its place */
  if (!(all[key] && all[key].name === ride.name && asGood(all[key], ride))) {
    all[key] = ride;
  }
  writeMap(OWED_KEY, all);
  if (!timer && tries < AGAIN_MS.length) {
    timer = setTimeout(() => {
      timer = 0;
      sendOwed();
    }, AGAIN_MS[tries]);
    tries += 1;
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', sendOwed, { once: true });
  }
}
export const owedOn = (course, mode) => readMap(OWED_KEY)[keyOf(course, mode)] || null;

export async function sendOwed() {
  if (sending) {
    return;
  }
  sending = true;
  try {
    for (const [key, ride] of Object.entries(readMap(OWED_KEY))) {
      const left = readMap(OWED_KEY);
      delete left[key];
      writeMap(OWED_KEY, left);
      try {
        const list = await put(ride);
        tries = 0;
        const say = whenSent && whenSent.deref();
        if (say) {
          say(ride, list);
        }
      } catch (e) {
        if (e.code === 'AWAY') {
          owe(ride);
          break;
        }
        /* refused for good: the results say why when it is next offered */
      }
    }
  } finally {
    sending = false;
  }
}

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
export function flagName(code) {
  try {
    names = names || new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'region' });
    return names.of(code) || code;
  } catch (e) {
    return code;
  }
}
export const flags = () => CODES.map((k) => [k, flagName(k)]).sort((a, b) => a[1].localeCompare(b[1]));

/* A rider's name is never put into the player's language: a pilot called
 * Rider is called that in Japan. */
export function nameCell(name) {
  const e = el('span', '', name);
  e.dataset.i18n = 'off';
  return e;
}

/* The panel's own, beside what index.html has for its rows: the list and the
 * world in one place, so the taller of the two is the height of both. */
const CSS = `
.ride-b-stage { display: grid; grid-template-columns: minmax(0, 1fr); } .ride-b-stage > * { grid-area: 1 / 1; min-width: 0; }
.ride-b-stage > .is-off { visibility: hidden; pointer-events: none; }
.ride-b-stage > .ride-b-rows { min-height: 8.5em; } .ride-b-tabs + .ride-b-stage > .ride-p-splits { border-top: 0; }
.ride-b-tabs .ride-b-all { margin-left: auto; text-decoration: underline; text-underline-offset: 3px; }
.ride-b-foot { min-height: 38px; align-items: center; } .ride-b-foot p.is-line { flex: 1 1 0; }
.ride-b-foot .ride-b-flag { flex: 0 1 auto; max-width: 42%; background: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ride-b-foot button.is-plain { background: #fff; }
/* The post, and where it put the player, over the buttons and always in sight:
   on a phone the list is longer than the page, so what had to be pressed lay
   under the fold of a page nothing said could be scrolled. */
.gs .ride-b-host { display: contents; } .gs .ride-b-foot { position: sticky; bottom: var(--acts, 0px); z-index: 1; padding-block: 4px; margin-top: 4px; background: var(--cream); }
@media (max-width: 480px) { .ride-b-tabs { gap: 0; } .ride-b-tabs button { padding: 6px 8px; font-size: 12px; } }
@media (max-height: 660px) { .ride-b-stage > .ride-b-rows { min-height: 80px; font-size: 12px; line-height: 16px; } .ride-b-foot { min-height: 34px; } }
/* (beside the tabs, and not in the corner the shell's Pause has) */
@media (max-height: 480px) and (max-width: 760px) { .ride-b-tabs .ride-b-all { margin-left: 4px; } }
@media (max-height: 480px) { .ride-b-stage > .ride-b-rows { min-height: 0; } .ride-b-tabs { gap: 0; } .ride-b-tabs button { padding: 5px 7px; font-size: 11px; white-space: nowrap; } }
`;
function css() {
  if (!document.getElementById('ride-b-css')) {
    const s = el('style');
    s.id = 'ride-b-css';
    s.textContent = CSS;
    document.head.append(s);
  }
}

const ROWS = 5;

/* The Leaderboard page, loaded when it is asked for: its own module, so a run
 * nobody looks a list up after never fetches it. Whoever has left by the time
 * it is here is not shown it over the menu. */
const openLists = (list, way, gone) => import('../ui/listpage.js').then((m) => !gone() && m.openLists({ list, way }));

/*
 * The board in the results: `host` is the panel's empty slot, `splits` the
 * list already in it. `best` is the player's best on this list, { ms, crashes }
 * or { points, crashes }, or null, and `run` the number the results are of,
 * so what is offered can say it is another one. `own` is what the page's own
 * list is called on its tab. `ask(why)` resolves to a name or null, and says
 * `why` the last one would not do. `open` opens the Leaderboard page.
 */
export function mountRideBoard({
  host, splits, course, mode, best, run = 0, fmt, ask: askName, auto = false, hidden = false, own = 'Splits', open = openLists,
}) {
  if (hidden) {
    return;
  }
  css();
  let list = null;
  let state = 'reading';
  let tab = 'splits';
  let busy = false;
  let note = '';
  /* the name the board would not have, till there is another */
  let refused = '';
  let why = '';
  /* somebody else has this name here, and the rider has not said it is them */
  let sure = false;
  let alone = false;
  const tabs = el('div', 'ride-b-tabs');
  tabs.setAttribute('role', 'tablist');
  const stage = el('div', 'ride-b-stage');
  const rows = el('div', 'ride-b-rows');
  const foot = el('div', 'ride-b-foot');
  splits.before(tabs, stage);
  stage.append(splits, rows);
  host.append(foot);
  host.classList.add('ride-b-host');
  const gone = () => !host.isConnected;
  /* and off the screen, which it is from the press of another go: a page asked
   * for just before that and come late lay over the ride. (By the tabs: the
   * host itself is display: contents, which has no box of its own.) */
  const over = () => gone() || !tabs.getClientRects().length;
  /* as far up as the page's own buttons are tall, however the phone is held */
  const page = host.closest('.gs');
  const acts = page && page.querySelector('.gs-foot');
  if (acts) {
    new ResizeObserver(() => page.style.setProperty('--acts', `${acts.offsetHeight}px`)).observe(acts);
  }

  const rideOf = (up, name) => ({
    hill: course, mode, name, flag: readFlag(), [up.points === undefined ? 'ms' : 'points']: Math.round(valueOf(up)), crashes: up.crashes || 0,
  });
  /* What there is to post: the best, or the run just done when the best was
   * taken off by an admin and can never go up again. */
  const offer = () => {
    const m = mineOn(course, mode);
    if (best && m && m.off === Math.round(valueOf(best))) {
      return run > 0 && Math.round(run) !== m.off ? { [best.points === undefined ? 'ms' : 'points']: run, crashes: 0 } : null;
    }
    return best;
  };
  const line = (at, r, me) => {
    const d = el('div', me ? 'is-me' : '');
    const flag = el('em', '', r.flag);
    flag.dataset.i18n = 'off';
    d.append(el('i', '', String(at)), nameCell(r.name), flag, el('b', '', fmt(valueOf(r))));
    return d;
  };
  const button = (cls, text, act) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', () => {
      b.blur();
      act();
    });
    return b;
  };

  const paintTabs = () => {
    const flag = readFlag();
    tabs.replaceChildren();
    for (const [id, text] of [['splits', own], ['world', 'World'], ...(flag ? [['flag', flag]] : [])]) {
      const b = button(id === tab ? 'is-on' : '', text, () => {
        tab = id;
        paint();
      });
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === tab));
      if (id === 'flag') {
        b.title = flagName(flag);
      }
      tabs.append(b);
    }
    if (open && listById(course)) {
      tabs.append(button('ride-b-all', 'Leaderboard', () => open(course, mode, over)));
    }
  };
  const paintRows = () => {
    splits.classList.toggle('is-off', tab !== 'splits');
    rows.classList.toggle('is-off', tab === 'splits');
    rows.replaceChildren();
    const all = list ? (tab === 'flag' ? list.local : list.world) : [];
    const me = list && list.mine;
    const at = me ? (tab === 'flag' ? me.flagRank : me.rank) : 0;
    /* five lines and never six: the rider's own is the last of them when it
     * is further down than that */
    const shown = all.slice(0, me && at > ROWS ? ROWS - 1 : ROWS);
    shown.forEach((r, i) => rows.append(line(i + 1, r, Boolean(me && r.id === me.id))));
    if (me && at > shown.length) {
      rows.append(line(at, me, true));
    }
    if (!shown.length) {
      rows.append(el('p', '', state === 'reading' ? 'Reading the list' : list ? 'Nobody has posted here yet. Be the first.' : 'The board is not answering.'));
    }
  };
  const flagButton = () => {
    const flag = readFlag();
    const b = button('ride-b-flag', flag ? flagName(flag) : 'Add your flag', pickFlag);
    b.setAttribute('aria-label', `Your flag: ${flag ? flagName(flag) : 'None'}`);
    return b;
  };
  const say = (text) => foot.append(el('p', 'is-line', text));
  const paintFoot = () => {
    foot.replaceChildren();
    const up = offer();
    const owed = owedOn(course, mode);
    if (state === 'reading') {
      say('Reading the list');
      return;
    }
    if (busy) {
      foot.append(flagButton());
      say('Posting');
      return;
    }
    if (why) {
      foot.append(el('p', '', why), button('ride-b-post', 'Change name', () => send()), button('is-plain', 'Leave it', () => {
        why = '';
        paint();
      }));
      return;
    }
    if (owed) {
      say(list ? 'Posting' : 'The board is not answering. Your best is saved here and goes up by itself when it does.');
      return;
    }
    if (!list) {
      if (up) {
        foot.append(flagButton(), button('ride-b-post', 'Post when it answers', () => send()), el('p', '', AWAY));
      } else {
        say('The board is not answering.');
      }
      return;
    }
    const better = Boolean(up && !(list.mine && asGood(list.mine, up)));
    if (better && list.other && !sure) {
      const theirs = el('p', '', `There is already a rider with your name here, with ${fmt(valueOf(list.other))}. Is that you?`);
      if (asGood(list.other, up)) {
        theirs.textContent = `Another rider with your name has ${fmt(valueOf(list.other))} here. Pick another name to post yours.`;
        foot.append(theirs, button('ride-b-post', 'Change name', () => rename()));
      } else {
        foot.append(theirs, button('is-plain', 'Yes, post mine', () => {
          sure = true;
          send();
        }), button('ride-b-post', 'Change name', () => rename()));
      }
      return;
    }
    if (better) {
      const same = Math.round(valueOf(up)) === Math.round(run);
      foot.append(flagButton(), button('ride-b-post', same ? `Post ${fmt(valueOf(up))}` : `Post your best, ${fmt(valueOf(up))}`, () => send()));
      if (note) {
        foot.append(el('p', '', note));
      }
      return;
    }
    if (list.mine) {
      foot.append(flagButton());
      const flag = readFlag();
      const place = list.mine.flagRank
        ? `You are ${list.mine.rank} of ${list.total} in the world and ${list.mine.flagRank} of ${list.flagTotal} for ${flagName(flag)}.`
        : `You are ${list.mine.rank} of ${list.total} in the world.`;
      say(note ? `${note} ${place}` : alone ? `Posted by itself. ${place}` : place);
    } else if (note) {
      say(note);
    } else if (list.total) {
      say(`${list.total} on this list.`);
    }
  };
  const paint = () => {
    paintTabs();
    paintRows();
    paintFoot();
  };

  const read = async () => {
    try {
      list = await readList({ course, mode, best });
      state = 'here';
      sendOwed();
    } catch (e) {
      list = null;
      state = 'away';
    }
    if (!gone()) {
      paint();
    }
  };
  /* The flag, picked on a page of its own (src/ui/listpage.js): a list with
   * every country in it was a box a pad could not open. The row that is up
   * changes with it, the same result under the other flag. */
  async function pickFlag() {
    const was = readFlag();
    const m = await import('../ui/listpage.js');
    if (over()) {
      return;
    }
    const next = await m.pickFlag(was);
    if (next === null || next === was || gone()) {
      return;
    }
    writeFlag(next);
    if (!list) {
      paint();
      return;
    }
    busy = Boolean(list.mine);
    paint();
    if (list.mine) {
      try {
        list = await put({
          hill: course, mode, name: list.mine.name, flag: next, ...(list.mine.points === undefined ? { ms: list.mine.ms } : { points: list.mine.points }), crashes: list.mine.crashes || 0,
        });
      } catch (e) {
        note = e.message;
      }
      busy = false;
      if (!gone()) {
        paint();
      }
      return;
    }
    read();
  }
  const rename = async () => {
    const name = await askName('Another rider has this name here. Pick another.');
    if (name && !gone()) {
      sure = false;
      note = '';
      await read();
    }
  };
  /*
   * The post. A name the board will not have is said why and asked for again,
   * with the result still in hand: it used to end there, with the refused
   * name kept, so every press after it was refused the same way and nothing
   * on the page changed one.
   */
  const send = async (self = false) => {
    const up = offer();
    if (busy || !up) {
      return;
    }
    let name = readPilotName();
    if (!name || name === refused) {
      name = self ? null : await askName(name ? why || 'That name cannot go on the board. Pick another.' : '');
    }
    if (!name || gone()) {
      return;
    }
    const ride = rideOf(up, name);
    busy = true;
    note = '';
    why = '';
    paint();
    let again = false;
    try {
      list = await put(ride);
      state = 'here';
      sure = false;
      alone = self;
      /* the rider pressed for it, so the world is what they want to see */
      if (!self) {
        tab = readFlag() && list.mine && list.mine.rank > ROWS ? 'flag' : 'world';
      }
      if (!list.improved && !self) {
        note = 'Your row was already as good.';
      }
    } catch (e) {
      if (e.code === 'AWAY') {
        owe(ride);
      } else if (e.code === 'NAME') {
        refused = name;
        why = e.message;
        again = !self;
      } else {
        note = e.message;
      }
    }
    busy = false;
    if (gone()) {
      return;
    }
    paint();
    if (again) {
      send();
    }
  };
  /* A post that waited for the board has gone up while this is on screen. */
  host.whenSent = (ride, now) => {
    if (!gone() && ride.hill === course && ride.mode === mode) {
      list = now;
      state = 'here';
      alone = true;
      paint();
    }
  };
  whenSent = new WeakRef(host.whenSent);
  /* A better run while one waits is the one that goes up: the line under it
   * says the best does, and what waited was the run before. */
  const waits = owedOn(course, mode);
  const now = waits && offer();
  if (now && !asGood(waits, now)) {
    owe(rideOf(now, waits.name));
  }
  paint();
  read().then(() => {
    if (gone() || !auto || !readPilotName() || owedOn(course, mode)) {
      return;
    }
    const up = offer();
    if (!list) {
      if (up && !mineAsGood(up)) {
        owe(rideOf(up, readPilotName()));
        paint();
      }
    } else if (up && !(list.mine && asGood(list.mine, up)) && !list.other) {
      send(true);
    }
  });
  function mineAsGood(up) {
    const m = mineOn(course, mode);
    return Boolean(m && m.v !== undefined && (up.points === undefined ? m.v <= up.ms : m.v >= up.points));
  }
}
