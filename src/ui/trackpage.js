/*
 * trackpage.js: the one page where a player picks a track, for the four games
 * on the ground: 'car' (GT racing), 'drift' (Sideways), 'bike' (Downhill) and
 * 'surf' (Big wave). The owner, 2026-12-23: "ensure track selection is
 * perfect", "in a perfect ui, much like all other race sims".
 *
 * Every track is a card. The one the cursor is on stands large over them: its
 * picture, its outline with the line it starts from, how long it is, what it
 * is like and what this player has done there. Under them is how to play it,
 * by the game's own words. The Mini games card of each game opens it (ui.js
 * trackDoor), and so does the Track row of a garage, which only wants a
 * track back.
 *
 * WHAT IS IN IT is src/maps/tracks.js, and what the web leaves to the Steam
 * edition is src/share/steamlock.js: a locked track keeps its card and its
 * picture, and its yellow button is the shop's. What only a game knows (a
 * best, an outline, the stretches of a road) is asked of GAMES below, and a
 * new game is one more entry there: docs/mini-games-pattern.md.
 *
 * NOTHING IS WAITED FOR. The page is up in the frame it is asked for. The
 * cards' pictures arrive in boxes of their own size, the large one is a card's
 * own picture so it is there already, and nothing of a track but its picture
 * is fetched until somebody goes to it.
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

import { PLANS } from '../game/gt/plans.js';
import { MEDALS, medalsOf } from '../game/ridegoals.js';
import { tr, trf } from '../i18n/i18n.js';
import { lockedMap, onRing, onVenue } from '../maps/registry.js';
import { takePastedLink } from '../net/roomlinks.js';
import { FREE, listsOf } from '../maps/tracks.js';
import { hasLists } from '../share/ridelists.js';
import { STEAM_EDITION } from '../steam/edition.js';
import {
  LOCKED_GO, artOf, locked, offer, slip, tracksOf,
} from '../share/steamlock.js';
import {
  btn, el, page, sayHands, show,
} from './dogfightpages.js';
import {
  closePadRow, holdPadRow, openPadKeys, pageShell,
} from './padkeys.js';
import { TRACK_PLANS } from './trackplans.js';

/* ------------------------------------------------- what each game knows */

const read = (key, or = null) => {
  try {
    return JSON.parse(globalThis.localStorage.getItem(key) || 'null') ?? or;
  } catch (e) {
    return or;
  }
};
const write = (key, v) => {
  try {
    globalThis.localStorage.setItem(key, JSON.stringify(v));
  } catch (e) {
    /* full, or private: it lasts the session */
  }
};
const keysWith = (head) => {
  try {
    const st = globalThis.localStorage;
    return Array.from({ length: st.length }, (q, i) => st.key(i)).filter((k) => k && k.startsWith(head));
  } catch (e) {
    return [];
  }
};
const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

/* The fastest lap round a circuit in any of the cars, with help or without
 * (src/game/gt/gt.js keeps them apart, and the first circuit has no name). */
const GT_BEST = 'webfpv.gt.best.v1.';
/* The medal is the one gt.js kept with the lap, the best of any car's: a
 * lap from before it was kept shows its time until its set up page is next
 * opened. */
function gtBest(t) {
  let least = Infinity;
  let medals = 0;
  for (const k of keysWith(GT_BEST)) {
    const [a, b] = k.slice(GT_BEST.length).split('.');
    if ((b && b !== 'raw' ? a : FREE.car) === t.id) {
      const v = read(k);
      if (v && v.t > 20 && v.t < 900) {
        least = Math.min(least, v.t);
        medals = Math.max(medals, Math.min(MEDALS.length, v.m | 0));
      }
    }
  }
  return least < Infinity ? { medal: medals ? tr(MEDALS[medals - 1]) : '', tier: medals, text: trf('Best lap {0}', clock(least)), short: clock(least) } : null;
}

/* The better of a road's two, with the help and without it, and the hardest
 * driver beaten there (src/game/drift/drive.js). */
const DRIFT_BEST = 'webfpv.drive.best.v1.';
const DRIFT_PREFS = 'webfpv.drive.prefs.v1';
const RIVALS = ['Rookie', 'Pro', 'Legend'];
let fitting = null; /* what sizes the names of the page that is up */
/* each card's medal as the page last had it, by game and track, for as long
 * as the tab is up */
const medalsSeen = new Map();
function driftBest(...lists) {
  let top = null;
  let beat = -1;
  for (const v of lists.flatMap((k) => [read(DRIFT_BEST + k), read(`${DRIFT_BEST}${k}.assist`)])) {
    if (v && typeof v === 'object') {
      top = v.total > (top ? top.total : 0) ? v : top;
      beat = Math.max(beat, Number.isFinite(v.beat) ? v.beat : -1);
    }
  }
  if (!top && beat < 0) {
    return null;
  }
  return {
    medal: (top && top.grade) || '',
    short: top ? String(top.total) : '',
    text: [top ? trf('Best run {0}', top.total) : '', beat >= 0 ? trf('{0} beaten', tr(RIVALS[beat])) : ''].filter(Boolean).join(', '),
  };
}
const driftPart = (id) => Math.max(0, Math.round((read(DRIFT_PREFS, {}).part || {})[id]) || 0);

/* The stretch that was picked is the one the garage there opens on. */
function keepPart(id, i) {
  const f = read(DRIFT_PREFS, {}) || {};
  write(DRIFT_PREFS, { ...f, part: { ...f.part, [id]: i } });
}

const BIKE_BEST = 'webfpv.downhill.best2.';
function bikeBest(t) {
  let least = 0;
  let medals = 0;
  for (const mode of ['assist', 'manual']) {
    const v = read(`${BIKE_BEST}${t.id}.${mode}`);
    if (v && v.ms > 0) {
      least = least ? Math.min(least, v.ms) : v.ms;
      medals = Math.max(medals, medalsOf(t.id, mode, v.ms));
    }
  }
  return least ? { medal: medals ? tr(MEDALS[medals - 1]) : '', tier: medals, short: clock(least / 1000), text: trf('Best run {0}', clock(least / 1000)) } : null;
}

/* A wave's heats, by its size and its help. The first wave's have no name of
 * a place in front of them, and one that comes after it says which it is. */
const SURF_BEST = 'webfpv.surf.best.v1';
function surfBest(t) {
  const all = Object.entries(read(SURF_BEST, {})).filter(([k]) => k.startsWith(`${t.id === 'surf' ? '' : `${t.id}:`}heavy.`)).map(([, v]) => Number(v) || 0);
  const top = Math.max(0, ...all);
  return top > 0 ? { text: trf('Best heat {0}', top.toFixed(1)), short: top.toFixed(1) } : null;
}

/*
 * ONE GAME:
 *   name      over the title
 *   title     what is being picked, in two halves
 *   doors     the words on the ways to play it: `self`, `friends`, `film`
 *   pick      the button where only a track is wanted, if not "Pick this track"
 *   made      the way onto maps and tracks players made, `wheels` as the
 *             shell's driveHere takes them; left out where there is none
 *   last()    the track last played, if the game keeps that itself
 *   plan(t)   its outline: { d, w, h, km or m, turns, drop, from }, a wave's
 *             { d, w, h, wave, land, reef, boats }, or null
 *   best(t, i) { text, medal, tier, short } of this player's, or null; `i`
 *             the stretch, `short` the figure for a small card, `tier` 1 to 3
 *             for bronze, silver and gold
 *   stretches(t)  a promise of [{ id, name, from, to }], `id` what its best is
 *             kept by and the rest metres round the lap, or
 *             null where a road is driven whole
 *   wheels(t) which cars, where a map has two kinds
 */
export const GAMES = {
  car: {
    name: 'GT racing',
    title: ['Pick your', 'track'],
    doors: { self: 'Race it yourself', friends: 'Race with friends', film: 'Film it' },
    made: { wheels: 'race', line: 'Race on any map or track a player made: yours, or one off the board. The cars find the way round it.' },
    last: () => (read('webfpv.gt.prefs.v1', {}) || {}).track,
    plan: (t) => PLANS[t.id] || null,
    best: gtBest,
  },
  drift: {
    name: 'Sideways',
    title: ['Pick your', 'track'],
    doors: { self: 'Drive it yourself', friends: 'Drive with friends', film: 'Film it' },
    made: { wheels: '', line: 'Slide round any map or track a player made: yours, or one off the board. Drive all of it, there are no edges.' },
    /* the race circuits are driven sideways too: one card for the lot */
    rings: { name: 'Race circuits', level: 'Hard', line: 'Take their best bends sideways, or slide the whole lap.', art: 'assets/gate/road-ring.jpg' },
    plan: (t) => PLANS[t.id] || TRACK_PLANS[t.id] || null,
    best: (t, i, parts) => (onRing(t.map) || onVenue(t.map)
      ? driftBest(...(parts ? [parts[i].id] : keysWith(`${DRIFT_BEST}${t.id}:`).map((k) => k.slice(DRIFT_BEST.length).replace(/\.assist$/, ''))))
      : driftBest(t.id)),
    stretches: (t) => (onRing(t.map) || onVenue(t.map)
      ? import('../game/drift/stretches.js').then((m) => (m.STRETCHES[t.id] || []).map((S) => ({ id: m.stretchId(t.id, S), name: S[0], from: S[1], to: S[2] })))
      : null),
    wheels: (t) => (onRing(t.map) ? 'drift' : ''),
  },
  bike: {
    name: 'Downhill',
    title: ['Pick your', 'track'],
    doors: { self: 'Ride it yourself', friends: 'Ride with friends', film: 'Film it' },
    plan: (t) => TRACK_PLANS[t.id] || null,
    best: bikeBest,
  },
  surf: {
    name: 'Big wave',
    title: ['Pick your', 'wave'],
    pick: 'Pick this wave',
    doors: { self: 'Surf it yourself', friends: 'Surf with friends', film: 'Film it' },
    last: () => (read('webfpv.surf.v1', {}) || {}).spot,
    plan: (t) => TRACK_PLANS[t.id] || null,
    best: surfBest,
  },
};

const LAST = 'webfpv.tracks.last.v1';
/* The track this player was last on, in a game. */
export function lastTrack(game) {
  const own = GAMES[game].last ? GAMES[game].last() : '';
  return own || read(LAST, {})[game] || FREE[game];
}
export function rememberTrack(game, id) {
  write(LAST, { ...read(LAST, {}), [game]: id });
}

/* ------------------------------------------------------------- the look */

const CSS = `
.name-dialog-box.qp-page.df-page.tp-page { --i: var(--ink-line); width: min(1560px, calc(100vw - 32px)); height: min(960px, calc(100vh - 32px)); max-height: none; }
.tp-page button { font-family: var(--ui-font); }
.name-dialog-box.qp-page.df-page.tp-page { animation: tp-in .18s cubic-bezier(.2,1.4,.4,1); }
@keyframes tp-in { from { scale: .96; translate: 0 10px; } }
@media (prefers-reduced-motion: reduce) { .name-dialog-box.qp-page.df-page.tp-page { animation: none; } }
.tp-page [hidden] { display: none !important; }
.tp-page .qp-head { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: end; column-gap: 22px; }
.tp-tops { grid-column: 3; grid-row: 1 / 3; align-self: center; display: flex; gap: 10px; } .tp-page .tp-tops .qp-btn { flex: none; min-height: 0; padding: 7px 13px; font-size: 14px; box-shadow: none; }
.tp-page .qp-kicker, .tp-page .qp-title { grid-column: 1; }
.tp-tips { grid-column: 2; grid-row: 1 / 3; font: 800 12px/1.5 var(--ui-font); color: var(--cream); text-align: right; }
.tp-tips kbd { padding: 0 5px; font: 800 11px var(--ui-font); color: var(--i); background: #fff; border: 2px solid var(--i); }
:lang(ja) .tp-page { word-break: auto-phrase; } :lang(ko) .tp-page { word-break: keep-all; overflow-wrap: break-word; }
.tp { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: 18px; padding: 18px 20px 20px; min-height: 0; }
.tp-stage { display: grid; grid-template-columns: minmax(0, 1.62fr) minmax(300px, 1fr); min-height: 0; background: #fff; border: 5px solid var(--i); box-shadow: 7px 7px 0 var(--i); }
.tp-pic { position: relative; min-height: 0; overflow: hidden; background: #2b2740; border-right: 5px solid var(--i); }
.tp-pic > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 58%; }
.tp-pic::after { content: ''; position: absolute; inset: auto 0 0; height: 46%; background: linear-gradient(transparent, rgba(20,18,31,.72)); pointer-events: none; }
.tp-pic h3 { position: absolute; z-index: 1; left: 20px; right: 20px; bottom: 15px; margin: 0; font: 900 italic clamp(27px, 4vw, 54px)/.98 var(--ui-font); letter-spacing: -.01em; color: var(--cream); -webkit-text-stroke: 7px var(--i); paint-order: stroke fill; text-shadow: 4px 5px 0 var(--i); }
.tp-level { display: inline-block; padding: 6px 11px; font: 900 italic 15px/1 var(--ui-font); color: var(--i); background: var(--mint, #7fd3b4); border: 3px solid var(--i); }
.tp-level.is-medium { background: var(--amber, #ffb03a); } .tp-level.is-hard { background: #ff7d96; }
.tp-pic .tp-level { position: absolute; z-index: 1; left: 16px; top: 15px; transform: rotate(-3deg); font-size: 18px; }
.tp-pic .sl-slip { position: absolute; z-index: 1; right: 16px; top: 15px; font-size: 17px; transform: rotate(3deg); }
.tp-medal { position: absolute; z-index: 1; right: 18px; bottom: 17px; min-width: 30px; padding: 9px 13px; text-align: center; font: 900 italic 30px/1 var(--ui-font); color: var(--i); background: var(--amber, #ffb03a); border: 4px solid var(--i); box-shadow: 4px 4px 0 var(--i); transform: rotate(4deg); }
.tp-info { display: grid; grid-template-rows: minmax(0, 1fr) auto auto auto auto; align-content: end; gap: 11px; min-height: 0; padding: 15px 18px 16px; }
.tp-info.is-plain { grid-template-rows: none; align-content: center; } .tp-info.is-plain .tp-plan { display: none; } .tp-info.is-plain p { font-size: 19px; }
.tp-plan { display: block; width: 100%; height: 100%; min-height: 0; overflow: visible; }
.tp-plan path { fill: none; stroke-linejoin: round; stroke-linecap: round; }
.tp-plan .tp-sea { overflow: hidden; } .tp-plan .tp-reef { fill: #b3e0d6; } .tp-plan .tp-land { fill: #efdfae; } .tp-plan .tp-boat { fill: #fff; }
.tp-plan text { font: 900 italic 10px var(--ui-font); fill: #d9302c; }
.tp-facts { display: flex; flex-wrap: wrap; gap: 4px 22px; }
.tp-facts b { font: 900 italic 25px/1.05 var(--ui-font); font-variant-numeric: tabular-nums; }
.tp-info p { margin: 0; font: 800 16px/1.38 var(--ui-font); }
.tp-best { justify-self: start; padding: 7px 11px; font: 900 italic 16px/1.1 var(--ui-font); background: var(--mint, #7fd3b4); border: 3px solid var(--i); transform: rotate(-1deg); }
.tp-best.is-none { margin-left: -3px; padding-left: 0; font-style: normal; font-weight: 800; font-size: 14px; background: none; border-color: transparent; transform: none; }
.tp-rows { display: grid; gap: 7px; }
.tp-row { display: grid; grid-template-columns: minmax(74px, max-content) 44px minmax(0, 1fr) 44px; align-items: center; gap: 7px; min-height: 46px; padding: 2px 4px; background: var(--qp-paper); border: 3px solid var(--i); font: 900 14px/1.1 var(--ui-font); }
.tp-row > span { padding-left: 7px; } .tp-row > b { font: 900 italic 17px/1.1 var(--ui-font); text-align: center; }
.tp-row button { height: 36px; padding: 0; font: 900 20px/1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); border-radius: 0; cursor: pointer; }
.tp-cards { display: grid; grid-template-columns: repeat(var(--n, 5), minmax(0, 1fr)); gap: 12px; }
.tp-card { position: relative; display: block; min-width: 0; height: clamp(74px, 11.8vh, 112px); padding: 0; overflow: visible; text-align: left; color: var(--cream); background: #2b2740; border: 4px solid var(--i); border-radius: 0; box-shadow: 4px 4px 0 var(--i); cursor: pointer; }
.tp-cards.is-few .tp-card { height: clamp(90px, 16vh, 150px); }
.tp-card > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 58%; }
.tp-card::after { content: ''; position: absolute; inset: 38% 0 0; background: linear-gradient(transparent, rgba(20,18,31,.86)); }
.tp-card > b { position: absolute; z-index: 1; left: 9px; right: 7px; bottom: 7px; font: 900 italic 18px/1.02 var(--ui-font); -webkit-text-stroke: 4px var(--i); paint-order: stroke fill; }
.tp-card .tp-level { position: absolute; z-index: 1; left: -7px; top: -8px; padding: 3px 7px; font-size: 12px; transform: rotate(-3deg); }
.tp-card .sl-slip { position: absolute; z-index: 1; right: -7px; top: -8px; padding: 4px 7px; font-size: 11px; border-width: 3px; }
.tp-card .tp-medal { right: -7px; top: -8px; bottom: auto; min-width: 16px; padding: 4px 7px; font-size: 13px; border-width: 3px; box-shadow: none; }
.tp-card .tp-medal.is-time { background: var(--mint, #7fd3b4); }
/* bronze, silver and gold in their own colours, read across a row of cards */
.tp-medal.is-t1 { background: #d89a62; }
.tp-medal.is-t2 { background: #dde3ee; }
.tp-medal.is-t3 { background: #ffc83d; }
/* won since the page was last looked at: stamped on, once */
@keyframes tp-stamp { 0% { transform: rotate(-9deg) scale(3); opacity: 0; } 65% { transform: rotate(6deg) scale(.9); opacity: 1; } 100% { transform: rotate(4deg) scale(1); opacity: 1; } }
.tp-medal.is-fresh { animation: tp-stamp .55s cubic-bezier(.3,.9,.4,1) .3s both; }
@media (prefers-reduced-motion: reduce) { .tp-medal.is-fresh { animation: none; } }
.tp-card.is-at { border-color: var(--amber, #ffb03a); box-shadow: 0 0 0 4px var(--i), 6px 6px 0 4px var(--i); }
/* a mouse over a track, its row or the trophies says they can be pressed */
.tp-card { transition: transform .1s ease-out; }
@media (hover: hover) { .tp-card:hover { transform: translate(-2px, -2px); } .tp-card:not(.is-at):hover { border-color: var(--sakura, #f39ab8); } .tp-row button:hover { background: var(--sakura, #f39ab8); } }
.tp-page :is(.tp-card, .tp-row, .qp-btn, .tp-row button, .tp-code):focus { outline: 5px solid var(--sakura, #f39ab8); outline-offset: 2px; }
.tp-card.is-at:focus { outline-offset: 4px; }
.tp-page .qp-caption { flex-wrap: wrap; gap: 12px 13px; }
.tp-ask { font: 900 italic 17px/1.05 var(--ui-font); max-width: 116px; }
.tp-page .qp-btn { padding: 12px 17px; letter-spacing: .03em; font-size: 15px; text-transform: none; font-style: italic; }
.tp-page .qp-btn.qp-fly { min-width: 226px; padding: 14px 24px; font-size: 21px; text-align: center; }
.tp-page .qp-btn.is-off { visibility: hidden; }
.tp-join { display: flex; margin-left: auto; }
.tp-code { box-sizing: border-box; width: 142px; padding: 0 7px; font: 900 17px/1 ui-monospace, Menlo, Consolas, monospace; letter-spacing: .06em; text-transform: uppercase; color: var(--i); background: #fff; border: 3px solid var(--i); border-right: 0; border-radius: 0; }
.tp-code::placeholder { font: 800 12px/1 var(--ui-font); letter-spacing: 0; text-transform: none; color: var(--qp-quiet); opacity: 1; }
.tp-code.is-bad { background: #ffe4e0; } .tp-page .tp-join .qp-btn { padding: 12px 14px; }
@media (min-width: 641px) { .tp-cards.is-odd .tp-card:last-child { grid-column: span 2; } }
@media (max-width: 1180px) { .tp-tips, .tp-ask { display: none; } .tp-page .qp-btn.qp-fly { min-width: 200px; } }
@media (max-height: 760px) { .tp { gap: 14px; padding: 13px 16px 16px; } .tp-info { gap: 7px; padding: 10px 14px 12px; } .tp-facts b { font-size: 21px; } .tp-info p { font-size: 14px; } .tp-page .qp-caption { padding-block: 9px; } }
/* a short window: the plan goes beside the words, where over them it was a smudge */
@media (max-height: 760px) and (min-width: 641px) { .tp-info:not(.is-plain) { grid-template-columns: minmax(84px, 34%) minmax(0, 1fr); grid-template-rows: repeat(3, auto); align-content: center; gap: 6px 14px; } .tp-plan { grid-row: 1 / 4; } .tp-info:not(.is-plain) > :not(.tp-plan) { grid-column: 2; } .tp-info:not(.is-plain) > .tp-rows { grid-column: 1 / -1; } }
@media (max-width: 1000px) { .tp-stage { grid-template-columns: minmax(0, 1.3fr) minmax(270px, 1fr); } .tp-card > b { font-size: 15px; } .tp-page .qp-btn { padding: 12px 12px; font-size: 14px; } .tp-page .qp-btn.qp-fly { min-width: 170px; font-size: 18px; padding: 13px 14px; } .tp-code { width: 116px; } }
@media (max-height: 800px) { .tp-info.is-two p { display: none; } }
/* a phone on its side: small cards, and the words that matter */
@media (max-height: 520px) {
  .name-dialog-box.qp-page.df-page.tp-page { width: calc(100vw - 12px); height: calc(100vh - 12px); box-shadow: none; }
  .tp-page .qp-head { padding: 5px 14px 4px; border-bottom-width: 0; } .tp-page .qp-title { font-size: 21px; } .tp-page .tp-tops .qp-btn { min-height: 30px; padding: 3px 10px; font-size: 12.5px; }
  .tp { gap: 11px; padding: 9px max(12px, env(safe-area-inset-right) - 6px) 11px max(12px, env(safe-area-inset-left) - 6px); } .tp-stage { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); border-width: 4px; box-shadow: 4px 4px 0 var(--i); } .tp-pic { border-right-width: 4px; }
  .tp-pic h3 { left: 11px; right: 11px; bottom: 9px; font-size: 24px; -webkit-text-stroke-width: 5px; text-shadow: 3px 3px 0 var(--i); } .tp-pic .tp-level { left: 9px; top: 8px; font-size: 13px; padding: 4px 8px; } .tp-pic .sl-slip { right: 9px; top: 8px; font-size: 12px; padding: 4px 8px; } .tp-pic .tp-medal { right: 9px; bottom: 9px; font-size: 18px; padding: 5px 9px; }
  .tp-info.is-plain p { font-size: 13px; } .tp-info:not(.is-plain) { grid-template-columns: 88px minmax(0, 1fr); grid-template-rows: repeat(3, auto); align-content: center; gap: 4px 12px; padding: 7px 10px; } .tp-plan { grid-row: 1 / 4; } .tp-info:not(.is-plain) > :not(.tp-plan) { grid-column: 2; }
  .tp-facts { gap: 0 14px; } .tp-facts b { font-size: 17px; } .tp-info p { font-size: 12.5px; line-height: 1.25; } .tp-best { padding: 3px 8px; font-size: 13px; border-width: 2px; } .tp-best.is-none { font-size: 12px; }
  .tp-rows { grid-column: 1 / -1 !important; } .tp-row { grid-template-columns: minmax(58px, max-content) 44px minmax(0, 1fr) 44px; min-height: 40px; padding: 0 3px; border-width: 2px; font-size: 12px; } .tp-row > b { font-size: 14px; } .tp-row button { height: 34px; }
  .tp-info.is-two .tp-rows { grid-template-columns: 1fr 1fr; } .tp-info.is-two .tp-row { grid-template-columns: 40px minmax(0, 1fr) 40px; gap: 4px; } .tp-info.is-two .tp-row > span { display: none; } .tp-info.is-two .tp-row > b { font-size: 12.5px; }
  .tp-cards { gap: 9px; } .tp-card, .tp-cards.is-few .tp-card { height: 44px; border-width: 3px; box-shadow: 3px 3px 0 var(--i); } .tp-card > b { left: 6px; right: 4px; bottom: 4px; font-size: 13px; } .tp-card .tp-level { display: none; } .tp-card .sl-slip { top: -8px; right: -4px; padding: 1px 4px; font-size: 9px; border-width: 2px; } .tp-card .tp-medal { top: -8px; right: -4px; padding: 0 4px; font-size: 9.5px; line-height: 1.25; border-width: 2px; }
  .tp-page .qp-caption { flex-wrap: nowrap; gap: 9px; padding: 6px 12px; } .tp-page .qp-btn { min-height: 40px; padding: 6px 10px; font-size: 13px; border-width: 3px; box-shadow: 3px 3px 0 var(--i); } .tp-page .qp-btn.qp-fly { min-width: 0; flex: 1 1 150px; padding: 6px 10px; font-size: 16px; } .tp-code { width: 118px; } .tp-page .tp-join .qp-btn { padding: 6px 9px; }
}
/* and one held upright */
@media (max-width: 640px) {
  .tp-page .qp-head { padding: 9px 12px 7px 14px; column-gap: 8px; } .tp-page .qp-title { font-size: clamp(18px, 5.6vw, 25px); } 
  /* the title wants the width of a phone held upright: a cup says it there */
  .tp-tops { gap: 6px; } .tp-page .tp-tops .qp-btn { width: 44px; height: 44px; min-height: 44px; padding: 0; font-size: 0; } .tp-tops .qp-btn::before { content: ''; display: block; width: 28px; height: 28px; margin: auto; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2319171e' stroke-width='2.6' stroke-linejoin='round'%3E%3Cpath d='M7 3h10v7a5 5 0 0 1-10 0z' fill='%23ffc53d'/%3E%3Cpath d='M7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4M12 15v4M7.5 21h9'/%3E%3C/svg%3E") center / contain no-repeat; } .tp-tops .tp-board::before { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' stroke='%2319171e' stroke-width='2.2' stroke-linejoin='round'%3E%3Cpath d='M2.5 12.5h6V21h-6z' fill='%23fff'/%3E%3Cpath d='M15.5 15h6v6h-6z' fill='%23fff'/%3E%3Cpath d='M8.5 5h7v16h-7z' fill='%23ffc53d'/%3E%3C/svg%3E"); }
  .tp { gap: 13px; padding: 12px 12px 15px; } .tp-stage { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(90px, 1fr) auto; border-width: 4px; box-shadow: 4px 4px 0 var(--i); } .tp-pic { border-right: 0; border-bottom: 4px solid var(--i); }
  .tp-pic h3 { left: 12px; right: 12px; bottom: 10px; font-size: clamp(21px, 6.6vw, 30px); -webkit-text-stroke-width: 6px; } .tp-pic .tp-level { font-size: 14px; } .tp-pic .sl-slip { font-size: 13px; }
  /* on a narrow picture the medal lay over the track's name: up in the other corner */
  .tp-pic .tp-medal { top: 8px; right: 9px; bottom: auto; font-size: 18px; padding: 5px 9px; }
  .tp-info { padding: 9px 12px 10px; } .tp-info.is-plain p { font-size: 15px; } .tp-info:not(.is-plain) { grid-template-columns: 96px minmax(0, 1fr); grid-template-rows: repeat(3, auto); align-content: center; gap: 6px 13px; padding: 9px 12px 10px; } .tp-plan { grid-row: 1 / 4; height: 88px; align-self: center; } .tp-info:not(.is-plain) > :not(.tp-plan) { grid-column: 2; }
  .tp-facts { gap: 0 14px; } .tp-facts b { font-size: 19px; } .tp-info p { font-size: 13.5px; line-height: 1.28; } .tp-best { padding: 4px 8px; font-size: 14px; } .tp-best.is-none { margin-left: 0; padding: 0; border: 0; font-size: 13px; }
  .tp-rows { grid-column: 1 / -1 !important; } .tp-row { grid-template-columns: minmax(62px, max-content) 44px minmax(0, 1fr) 44px; min-height: 44px; } .tp-row > b { font-size: 15px; } .tp-row button { height: 40px; }
  .tp-info.is-two p { display: none; }
  /* a page with a row to turn gives the words' room to the picture, which
   * was a strip with its badge under the name */
  .tp-info:has(.tp-row) p { display: none; }
  .tp-cards { grid-template-columns: repeat(var(--up, 3), minmax(0, 1fr)); gap: 10px; } .tp-card, .tp-cards.is-few .tp-card { height: 58px; border-width: 3px; box-shadow: 3px 3px 0 var(--i); } .tp-card > b { left: 6px; right: 4px; bottom: 5px; font-size: 12.5px; } .tp-card .tp-level { display: none; } .tp-card .sl-slip { padding: 3px 5px; font-size: 9px; border-width: 2px; } .tp-card .tp-medal { padding: 3px 5px; font-size: 10px; border-width: 2px; }
  .tp-page .qp-caption { gap: 9px; padding: 10px 12px; } .tp-page .qp-btn { flex: 1 1 40%; min-height: 44px; padding: 8px 6px; text-align: center; } .tp-page .qp-btn.qp-fly { flex: 1 1 100%; min-height: 52px; font-size: 21px; } .tp-join { flex: 1 1 55%; margin: 0; } .tp-page .tp-join .qp-btn { flex: 0 0 auto; padding: 8px 12px; } .tp-code { flex: 1; width: 40px; } .tp-page .qp-btn.tp-back { flex: 1 1 20%; }
  .tp-page .qp-btn.is-off { display: none; }
}
@media (max-width: 640px) { .tp-cards.is-many .tp-card.is-made { grid-column: span 2; } }
/* Taller than 1080 it grows with the window (src/ui/uiscale.js). */
.name-dialog-box.qp-page.df-page.tp-page { zoom: var(--ui-k, 1); }
/* a chart is wide, and is read by its words and its boats */
@media (min-height: 521px) and (max-height: 760px) and (min-width: 1000px) { .tp-info.is-chart:not(.is-plain) { grid-template-columns: minmax(84px, 45%) minmax(0, 1fr); } }
@media (max-height: 520px) { .tp-info.is-chart:not(.is-plain) { grid-template-columns: 138px minmax(0, 1fr); } }
@media (max-width: 640px) { .tp-info.is-chart:not(.is-plain) { grid-template-columns: 112px minmax(0, 1fr); } }
@media (max-width: 640px), (max-height: 520px) { .tp-best.is-none { margin-left: 0; } .tp-plan.is-wave text { font-size: 15px; } .tp-plan.is-wave .tp-boat { stroke-width: 2.4; } }
@media (max-width: 420px) { .tp-card > b { font-size: 11px; letter-spacing: -.02em; } }
/* a tall phone has room for three across, which is room for a long name */
@media (max-width: 640px) and (min-height: 780px) { .tp-cards.is-many:not(:has(.is-made)) { grid-template-columns: repeat(3, minmax(0, 1fr)); } .tp-cards.is-many:not(:has(.is-made)) .tp-card > b { font-size: 13px; letter-spacing: 0; } }
@media (max-width: 790px) and (min-width: 641px) and (max-height: 520px) { .tp-page .qp-btn { padding: 6px 7px; font-size: 12px; } .tp-page .qp-btn.qp-fly { flex-basis: 120px; font-size: 14px; } .tp-code { width: 102px; padding: 0 4px; font-size: 14px; } .tp-code::placeholder { font-size: 11px; } .tp-page .qp-caption { gap: 7px; } }
/* the shortest phones on their side: the line about the track goes, or the
 * panel is taller than its room and its top row is cut in half */
@media (min-width: 641px) and (max-height: 380px) { .tp-info p { display: none; } }
@media (max-width: 640px) and (max-height: 700px) {
  .tp-page .qp-kicker { display: none; } .tp-card, .tp-cards.is-few .tp-card { height: 44px; } .tp { gap: 11px; padding: 10px 11px 12px; }
  .tp-info p { display: none; } .tp-plan { height: 64px; } .tp-info:not(.is-plain) { gap: 3px 12px; padding: 6px 10px 7px; } .tp-facts b { font-size: 16px; }
  /* a wave's facts are words, not two short numbers: its chart gives up room */
  .tp-info.is-chart:not(.is-plain) { grid-template-columns: 84px minmax(0, 1fr); }
  .tp-pic h3 { font-size: 23px; bottom: 7px; -webkit-text-stroke-width: 5px; } .tp-pic .tp-level { left: 9px; top: 8px; font-size: 12px; padding: 4px 8px; } .tp-pic .sl-slip { right: 9px; top: 8px; }
  .tp-page .qp-caption { gap: 8px; padding: 8px 11px; } .tp-page .qp-btn.qp-fly { min-height: 46px; } .tp-page .qp-btn { min-height: 42px; padding-block: 5px; }
}
`;

/* ------------------------------------------------------------- drawings */

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, at) => {
  const e = document.createElementNS(NS, tag);
  for (const k of Object.keys(at)) {
    e.setAttribute(k, at[k]);
  }
  return e;
};

/* The outline in ink, the start across it in red with its name, and the
 * stretch that is picked over it. */
function drawPlan(host, p, part) {
  host.replaceChildren();
  host.parentNode.classList.toggle('is-plain', !p);
  host.classList.toggle('is-wave', Boolean(p && p.wave));
  host.parentNode.classList.toggle('is-chart', Boolean(p && p.wave));
  if (!p) {
    return;
  }
  if (p.wave) {
    drawWave(host, p);
    return;
  }
  host.setAttribute('viewBox', `-9 -13 ${p.w + 18} ${p.h + 24}`);
  const big = Math.max(p.w / 200, p.h / 130);
  const wide = (v) => v * Math.max(0.72, big);
  host.append(svg('path', { d: p.d, stroke: '#1d1a2b', 'stroke-width': wide(6.4) }), svg('path', { d: p.d, stroke: '#fff6e0', 'stroke-width': wide(1.7) }));
  const long = p.m || p.km * 1000;
  let from = 0;
  if (part) {
    from = (((part.from - (p.from || 0)) / long) % 1 + 1) % 1;
    const share = Math.min(1, (part.to - part.from) / long);
    for (const [a, l] of from + share > 1 ? [[from, 1 - from], [0, from + share - 1]] : [[from, share]]) {
      host.append(svg('path', {
        d: p.d, pathLength: 1000, stroke: '#f0567f', 'stroke-width': wide(4.4), 'stroke-dasharray': `${l * 1000} 2000`, 'stroke-dashoffset': -a * 1000,
      }));
    }
  }
  const line = host.firstChild;
  const all = line.getTotalLength ? line.getTotalLength() : 0;
  const a = line.getPointAtLength(from * all);
  const b = line.getPointAtLength(Math.min(all, from * all + 2));
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = (-(b.y - a.y) / l) * wide(8);
  const ny = ((b.x - a.x) / l) * wide(8);
  host.append(svg('path', { d: `M${a.x - nx} ${a.y - ny}L${a.x + nx} ${a.y + ny}`, stroke: '#d9302c', 'stroke-width': wide(4) }));
  /* and which way round it goes */
  const on = Math.min(all - 2, from * all + wide(15));
  const c = line.getPointAtLength(on);
  const e = line.getPointAtLength(on + 2);
  const far = Math.hypot(e.x - c.x, e.y - c.y) || 1;
  const ux = (e.x - c.x) / far;
  const uy = (e.y - c.y) / far;
  const w = wide(6);
  host.append(svg('path', { d: `M${c.x - ux * w - uy * w} ${c.y - uy * w + ux * w}L${c.x} ${c.y}L${c.x - ux * w + uy * w} ${c.y - uy * w - ux * w}`, stroke: '#d9302c', 'stroke-width': wide(3.4) }));
  /* the word goes on the side with room for it */
  const up = a.y > p.h / 2;
  const t = svg('text', { x: Math.max(12, Math.min(p.w - 12, a.x)), y: a.y + (up ? -wide(9) : wide(17)), 'text-anchor': 'middle', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke' });
  t.textContent = tr('Start');
  host.append(t);
}

/*
 * A WAVE AS A CHART HAS IT: the coast, the reef that stands the wave up, the
 * boats in the channel, where a quad films from, and the line of a surfer who
 * made it, in the ink the roads are drawn in. The swell comes from the foot of
 * the picture, so it goes the way whoever rides it goes. Whole from the start
 * line to the arrow at its end, which is the way it breaks.
 */
function drawWave(host, p) {
  const ink = '#1d1a2b';
  host.setAttribute('viewBox', `-2 -2 ${p.w + 4} ${p.h + 4}`);
  const box = { width: p.w, height: p.h };
  /* what is past the edge is cut off by a picture of its own */
  const sea = svg('svg', { ...box, viewBox: `0.6 0.6 ${p.w - 1.2} ${p.h - 1.2}`, class: 'tp-sea' });
  sea.append(svg('path', { d: p.reef, class: 'tp-reef' }));
  if (p.land) {
    sea.append(svg('path', { d: p.land, class: 'tp-land', stroke: ink, 'stroke-width': 2 }));
  }
  for (const [x, y] of p.boats) {
    /* a boat: a hull, and something on it for the light */
    sea.append(svg('path', { d: `M${x - 6} ${y}h12l-2.6 4.6h-7zM${x - 1.6} ${y}v-4.4h4.4V${y}`, class: 'tp-boat', stroke: ink, 'stroke-width': 1.5 }));
  }
  host.append(svg('rect', { ...box, fill: '#e9f5f7' }), sea, svg('rect', { ...box, fill: 'none', stroke: ink, 'stroke-width': 3 }));
  host.append(svg('path', { d: p.d, stroke: ink, 'stroke-width': 5.6 }), svg('path', { d: p.d, stroke: '#fff6e0', 'stroke-width': 1.6 }));
  const line = host.lastChild;
  const all = line.getTotalLength ? line.getTotalLength() : 0;
  const a = line.getPointAtLength(0);
  const b = line.getPointAtLength(8);
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [nx, ny] = [(-(b.y - a.y) / l) * 6.5, ((b.x - a.x) / l) * 6.5];
  host.append(svg('path', { d: `M${a.x - nx} ${a.y - ny}L${a.x + nx} ${a.y + ny}`, stroke: '#d9302c', 'stroke-width': 3.6 }));
  const c = line.getPointAtLength(all);
  const e = line.getPointAtLength(Math.max(0, all - 9));
  const far = Math.hypot(c.x - e.x, c.y - e.y) || 1;
  const [ux, uy] = [(c.x - e.x) / far, (c.y - e.y) / far];
  const tip = [c.x + ux * 5, c.y + uy * 5];
  const w = 7;
  host.append(svg('path', { d: `M${tip[0] - ux * w - uy * w} ${tip[1] - uy * w + ux * w}L${tip[0]} ${tip[1]}L${tip[0] - ux * w + uy * w} ${tip[1] - uy * w - ux * w}`, stroke: '#d9302c', 'stroke-width': 4 }));
  /* beside the start, on the side the wave does not go to */
  const t = svg('text', { x: a.x - p.wave * 8, y: Math.min(p.h - 5, a.y + 4), 'text-anchor': p.wave > 0 ? 'end' : 'start', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke' });
  t.textContent = tr('Start');
  host.append(t);
}

/* What a card says of a track in two or three short words: its own facts,
 * and where it has none, what its outline knows. */
function factsOf(t, p) {
  const out = (t.facts || []).map((f) => tr(f));
  if (!p || p.wave || /\d/.test((t.facts || []).join(''))) {
    return out;
  }
  const m = p.m || p.km * 1000;
  return [
    m >= 2000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`,
    ...(p.turns ? [trf('{0} corners', p.turns)] : []),
    ...(p.drop ? [trf('{0} m down', p.drop)] : []),
    ...out,
  ];
}

const say = (tag, cls, text) => el(tag, cls, text ? tr(text) : text);

/* ------------------------------------------------------------- the page */

/*
 * Resolves null for Back, or
 *   { how, track, map, wheels, part, code }
 *     how   'self', 'friends', 'film', 'made' (the players' maps), or 'join'
 *           with the `code` that was typed
 *     part  the stretch of a road, by its place in the list, where it has any
 *
 * `at` is the track to open on, `rooms` whether there is anybody to play with.
 * `only` asks for a track and nothing else from the pause menu (Change
 * track): the same page as the garage's, with its keys its own.
 *
 * `riding` is a garage asking for a track and nothing else, by its own set up
 * sheet, which passes its keys on while this is over it: `at` is the track it
 * has, and how is 'self'.
 */
export function askTrack(ui, kit, game, { at: first = '', rooms = true, riding = null, only = false } = {}) {
  const G = GAMES[game];
  const trackOnly = Boolean(riding) || only;
  return new Promise((resolve) => {
    if (!document.getElementById('tp-css')) {
      const s = el('style');
      s.id = 'tp-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    const p = page(ui, tr(G.name), tr(G.title[0]), tr(G.title[1]), `${tr(G.name)}: ${tr(G.title[0])} ${tr(G.title[1])}`);
    p.box.classList.add('tp-page');
    const tips = el('span', 'tp-tips');
    p.head.append(tips);

    /* every card: the tracks, then the circuits for the drift cars, then what
     * players made */
    const all = tracksOf(game).map((t) => ({ t, kind: 'track' }));
    const rings = G.rings ? tracksOf('car') : [];
    if (rings.length) {
      all.push({ t: { ...G.rings, id: 'rings' }, kind: 'rings' });
    }
    if (G.made && !trackOnly) {
      all.push({ t: { id: 'made', name: 'Your maps and tracks', line: G.made.line, facts: ['No limits'], art: 'assets/gate/pilots-map.jpg' }, kind: 'made' });
    }
    const wanted = first || lastTrack(game);
    let ringAt = Math.max(0, rings.findIndex((r) => r.id === (wanted || '') || (!rings.some((q) => q.id === wanted) && r.id === (read(DRIFT_PREFS, {}) || {}).ring)));
    let at = all.findIndex((c) => c.t.id === wanted || (c.kind === 'rings' && rings.some((r) => r.id === wanted)));
    at = at < 0 ? 0 : at;
    const parts = new Map();
    const partAt = new Map();

    /* what is picked: the track itself, a circuit for the circuits' card */
    const now = () => (all[at].kind === 'rings' ? rings[ringAt] : all[at].t);
    const shut = () => all[at].kind !== 'made' && locked(game, now().id);
    const partNow = () => {
      const list = parts.get(now().id);
      return list && list.length ? Math.min(list.length - 1, partAt.has(now().id) ? partAt.get(now().id) : driftPart(now().id)) : -1;
    };

    const body = el('div', 'tp');
    const stage = el('div', 'tp-stage');
    const pic = el('div', 'tp-pic');
    const img = el('img');
    img.alt = '';
    img.decoding = 'async';
    /* THE NEXT TRACK ARRIVES, rather than being there: its picture settles in
     * once it has loaded and its name slides to its place. Not the first,
     * which comes with the page, and neither for a pilot who asked for less
     * movement. Transform and opacity alone, so nothing is laid out again. */
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const arrive = (e, from, ms) => !still && e.animate && e.animate([from, { opacity: 1, transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)' });
    let pictured = false;
    img.addEventListener('load', () => {
      if (pictured) {
        arrive(img, { opacity: 0.35, transform: 'scale(1.07)' }, 220);
      }
      pictured = true;
    });
    let named = '';
    const level = el('span', 'tp-level');
    const name = el('h3');
    const medal = el('span', 'tp-medal');
    const steam = slip();
    pic.append(img, level, name, medal, steam);
    const info = el('div', 'tp-info');
    const plan = svg('svg', { class: 'tp-plan', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid meet' });
    const facts = el('div', 'tp-facts');
    const line = el('p');
    const best = el('span', 'tp-best');
    const rowBox = el('div', 'tp-rows');
    info.append(plan, facts, line, best, rowBox);
    stage.append(pic, info);

    const cards = el('div', 'tp-cards');
    /* the cards with a medal new since the page was last up */
    const stamped = new Set();
    const n = all.length;
    cards.style.setProperty('--n', String(n <= 6 ? Math.max(4, n) : Math.ceil(n / 2)));
    cards.style.setProperty('--up', n <= 4 ? '2' : (n <= 6 ? '3' : '4'));
    cards.classList.toggle('is-few', n <= 5);
    cards.classList.toggle('is-many', n > 6);
    /* two rows of an odd number leave a hole at the end: the last one fills it */
    cards.classList.toggle('is-odd', n > 6 && n % 2 === 1);
    /* one track is its own large picture, with nothing to compare it to */
    cards.hidden = n === 1;
    const tiles = all.map(({ t, kind }, i) => {
      const c = btn(`tp-card is-${kind}`, '');
      const im = el('img');
      im.alt = '';
      im.loading = 'lazy';
      im.decoding = 'async';
      /* no picture is a dark card, never the browser's torn one */
      im.addEventListener('error', () => im.remove(), { once: true });
      im.src = artOf(t);
      c.append(im, say('b', '', t.name));
      if (t.level) {
        c.append(levelOf(el('span', 'tp-level'), t.level));
      }
      const off = kind === 'rings' ? rings.every((r) => locked(game, r.id)) : kind === 'track' && locked(game, t.id);
      if (off) {
        c.append(slip());
      } else if (kind === 'track') {
        const b = G.best(t);
        /* the medal where there is one, else the figure to beat: which
         * tracks have been done is read off the cards at a glance. A medal
         * that was not there last time the page was up is stamped on */
        const key = `${game}:${t.id}`;
        const got = (b && b.medal) || '';
        const fresh = got && medalsSeen.has(key) && medalsSeen.get(key) !== got;
        medalsSeen.set(key, got);
        if (fresh) {
          stamped.add(i);
        }
        if (b && (b.medal || b.short)) {
          c.append(el('span', b.medal ? `tp-medal is-t${b.tier || 0}${fresh ? ' is-fresh' : ''}` : 'tp-medal is-time', b.medal || b.short));
        }
      }
      c.addEventListener('focus', () => pick(i));
      /* a click does not put the focus on a button in Safari */
      c.addEventListener('click', () => c.focus());
      c.addEventListener('dblclick', () => go('self'));
      cards.append(c);
      return c;
    });
    body.append(stage, cards);

    const bar = p.caption;
    const goBtn = btn('qp-btn qp-fly', '');
    const friends = btn('qp-btn', tr(G.doors.friends));
    const film = btn('qp-btn', tr(G.doors.film));
    const prizes = btn('qp-btn tp-prizes', tr('Achievements'));
    const back = btn('qp-btn tp-back', tr('Back'));
    /* The Leaderboard from the door itself: what there is to beat is a reason
     * to pick a track, and it used to open only over a set up page or the
     * results, after a run had been started. Where the page has no source
     * (Steam without one) the row is not there, as it is not on the sheets. */
    const board = btn('qp-btn tp-board', tr('Leaderboard'));
    const join = el('div', 'tp-join');
    const code = el('input', 'tp-code');
    code.maxLength = 7;
    code.placeholder = tr("Friend's code");
    code.setAttribute('aria-label', tr("A friend's game code"));
    code.autocomplete = 'off';
    code.spellcheck = false;
    code.dataset.osk = 'code';
    takePastedLink(code);
    const joinBtn = btn('qp-btn', tr('Join'));
    join.append(code, joinBtn);
    bar.append(...(trackOnly ? [] : [say('span', 'tp-ask', 'How do you want to play?')]), goBtn, ...(trackOnly ? [] : [...(rooms ? [friends] : []), film, ...(rooms ? [join] : [])]), back);
    /* what there is to beat and to win is not a way to play: it is up beside the title,
     * where a phone has room for it, and not there for whoever is only
     * changing the track in the garage */
    prizes.setAttribute('aria-label', tr('Achievements'));
    board.setAttribute('aria-label', tr('Leaderboard'));
    if (!trackOnly) {
      const tops = el('div', 'tp-tops');
      tops.append(...(hasLists(STEAM_EDITION) ? [board] : []), prizes);
      p.head.append(tops);
    }
    if (trackOnly || !rooms) {
      back.style.marginLeft = 'auto';
    }
    tips.innerHTML = `<kbd>\u2190</kbd> <kbd>\u2191</kbd> <kbd>\u2193</kbd> <kbd>\u2192</kbd> ${tr('pick')} \u00b7 <kbd>Enter</kbd> ${tr('go')} \u00b7 <kbd>Esc</kbd> ${tr('back')}`;

    /* ---- what is on the stage */
    function paint() {
      const { kind, t: card } = all[at];
      const t = now();
      const off = shut();
      tiles.forEach((c, i) => {
        c.classList.toggle('is-at', i === at);
        c.setAttribute('aria-pressed', String(i === at));
      });
      const src = artOf(kind === 'rings' ? t : card);
      if (img.src !== src) {
        img.src = src;
      }
      name.textContent = tr(t.name);
      if (named && named !== t.id) {
        arrive(name, { opacity: 0, transform: 'translateX(26px)' }, 200);
      }
      named = t.id;
      level.hidden = !card.level;
      levelOf(level, card.level || '');
      steam.hidden = !off;
      const list = parts.get(t.id);
      const i = partNow();
      const has = kind === 'made' || off ? null : G.best(t, Math.max(0, i), list && list.length ? list : null);
      medal.hidden = !(has && has.medal);
      medal.textContent = (has && has.medal) || '';
      medal.className = `tp-medal is-t${(has && has.tier) || 0}${stamped.has(at) ? ' is-fresh' : ''}`;
      const P = kind === 'made' ? null : G.plan(t);
      drawPlan(plan, P, i >= 0 ? list[i] : null);
      facts.replaceChildren(...factsOf(t, P).map((f) => el('b', '', f)));
      line.textContent = tr(kind === 'rings' ? card.line : t.line);
      best.hidden = kind === 'made';
      best.classList.toggle('is-none', !has);
      best.textContent = off ? tr('In webFPV on Steam') : (has ? has.text : tr('Not tried yet'));
      paintRows(kind, t, list, i);
      goBtn.textContent = off ? tr(LOCKED_GO) : tr(kind === 'made' ? 'Choose a map' : (trackOnly ? G.pick || 'Pick this track' : G.doors.self));
      friends.classList.toggle('is-off', off || kind === 'made');
      /* a map anybody may fly is filmed whoever may drive on it */
      film.classList.toggle('is-off', kind !== 'track' || Boolean(lockedMap(t.map)));
      board.classList.toggle('is-off', kind === 'made');
    }

    /* The rows under the words: which circuit, and which stretch of a road. */
    function paintRows(kind, t, list, i) {
      const was = rowBox.contains(document.activeElement) ? document.activeElement.dataset.row : '';
      const rows = [];
      if (kind === 'rings') {
        rows.push(['Track', tr(t.name), (d) => {
          ringAt = (ringAt + d + rings.length) % rings.length;
        }]);
      }
      if (i >= 0) {
        rows.push(['Stretch', tr(list[i].name), (d) => {
          partAt.set(t.id, (i + d + list.length) % list.length);
        }]);
      } else if (G.stretches && !(list && list.length) && kind !== 'made' && !shut()) {
        const asked = G.stretches(t);
        if (asked) {
          asked.then((l) => {
            parts.set(t.id, l);
            if (p.box.isConnected && now().id === t.id) {
              paint();
            }
          }).catch(() => {});
          /* its row is there from the start, so nothing moves when it lands */
          rows.push(['Stretch', '\u2026', () => {}]);
        }
      }
      info.classList.toggle('is-two', rows.length > 1);
      rowBox.replaceChildren(...rows.map(([label, value, turn]) => {
        const r = el('div', 'tp-row');
        r.tabIndex = 0;
        r.dataset.row = label;
        r.setAttribute('role', 'group');
        r.setAttribute('aria-label', `${tr(label)}: ${value}`);
        r.turn = (d) => {
          pageShell.sound('adjust');
          turn(d);
          paint();
        };
        const arrow = (d, text, says) => {
          const b = btn('', text);
          b.tabIndex = -1;
          b.setAttribute('aria-label', trf(says, tr(label)));
          b.addEventListener('click', () => {
            r.focus({ preventScroll: true });
            r.turn(d);
          });
          return b;
        };
        r.append(el('span', '', tr(label)), arrow(-1, '\u2039', '{0}, the one before'), el('b', '', value), arrow(1, '\u203a', '{0}, the next'));
        return r;
      }));
      if (was) {
        const r = [...rowBox.children].find((q) => q.dataset.row === was) || tiles[at];
        r.focus({ preventScroll: true });
      }
    }

    function pick(i) {
      if (i !== at) {
        at = i;
        paint();
      }
    }

    /* ---- away */
    let asking = false;
    const done = (v) => {
      if (close(v) && riding) {
        riding.over = null;
        closePadRow(p.box);
        holdPadRow(null);
      }
    };
    const leave = (how, t, part = -1) => {
      /* another piece of the same road, asked before it is kept */
      const restretched = part >= 0 && part !== driftPart(t.id);
      if (!riding) {
        rememberTrack(game, t.id);
        if (part >= 0) {
          keepPart(t.id, part);
        }
      }
      done({
        how, track: t.id, map: t.map, wheels: G.wheels ? G.wheels(t) : '', part, restretched, code: '',
      });
    };
    function go(how) {
      if (asking) {
        return;
      }
      if (all[at].kind === 'made') {
        done({ how: 'made', track: '', map: '', wheels: G.made.wheels, part: -1, code: '' });
        return;
      }
      if (shut() && how !== 'film') {
        asking = true;
        offer({ game, track: now().id }).then((v) => {
          asking = false;
          if (v === 'free') {
            const own = all.findIndex((c) => c.t.id === FREE[game]);
            pick(own);
            leave('self', all[own].t);
          }
        });
        return;
      }
      leave(how, now(), partNow());
    }
    const joinIt = () => {
      const v = code.value.trim();
      if (/^[A-Za-z0-9-]{4,7}$/.test(v)) {
        done({ how: 'join', code: v, track: now().id, map: '', wheels: '', part: -1 });
        return;
      }
      /* A pad has no keys to type a code with: none typed is the rooms' own
       * page for one, which has a keyboard a pad can work. */
      if (!v && ui.lastInput === 'pad') {
        done({ how: 'join', code: '', track: now().id, map: '', wheels: '', part: -1 });
        return;
      }
      code.classList.toggle('is-bad', Boolean(v));
      code.focus();
    };
    goBtn.addEventListener('click', () => go('self'));
    friends.addEventListener('click', () => go('friends'));
    film.addEventListener('click', () => go('film'));
    prizes.addEventListener('click', () => import('./minipage.js').then((m) => prizes.isConnected && m.openMiniPage({ group: game, onClose: () => prizes.focus({ preventScroll: true }) })).catch(() => {}));
    back.addEventListener('click', () => done(null));
    /* The track whose times were looked at last is the one picked when the
     * lists close, with the go button lit, so going at them is one press. */
    const seeTimes = (l, seen) => {
      const ring = rings.findIndex((r) => r.id === seen);
      const i = all.findIndex((c) => (ring >= 0 ? c.kind === 'rings' : c.t.id === seen));
      if (!l || seen === l.track || i < 0) {
        board.focus({ preventScroll: true });
        return;
      }
      if (ring >= 0) {
        ringAt = ring;
      }
      at = i;
      paint();
      goBtn.focus({ preventScroll: true });
    };
    board.addEventListener('click', () => {
      const l = listsOf(game).find((q) => q.track === now().id);
      import('./listpage.js').then((m) => board.isConnected && m.openLists({ list: l ? l.id : '' }).then((seen) => seeTimes(l, seen))).catch((e) => console.warn('lists: the page did not load', e));
    });
    joinBtn.addEventListener('click', joinIt);
    code.addEventListener('input', () => {
      code.value = code.value.toUpperCase();
      code.classList.remove('is-bad');
    });

    /* ---- the keys, and a pad by the keys it stands for */
    const ways = () => [goBtn, friends, film, code, joinBtn, back, board, prizes].filter((b) => b.isConnected && b.offsetParent && !b.classList.contains('is-off'));
    const box = (e) => e.getBoundingClientRect();
    const focus = (e) => {
      if (e) {
        e.focus({ preventScroll: true });
      }
    };
    /* The nearest of `list` straight up or down from `e`, or null. */
    const nextRow = (list, e, d) => {
      const a = box(e);
      const mid = (r) => (r.left + r.right) / 2;
      let least = Infinity;
      let to = null;
      for (const q of list) {
        const b = box(q);
        const far = d > 0 ? b.top - a.bottom : a.top - b.bottom;
        if (q !== e && far > -6) {
          const cost = far * 6 + Math.abs(mid(b) - mid(a));
          if (cost < least) {
            least = cost;
            to = q;
          }
        }
      }
      return to;
    };
    function move(dx, dy) {
      const on = document.activeElement;
      const rows = [...rowBox.children];
      const w = ways();
      const tops = w.filter((b) => b === board || b === prizes);
      const up = tops[0] || null;
      if (tops.includes(on) && dy) {
        focus(dy > 0 ? rows[0] || tiles[at] : null);
        return;
      }
      if (rows.includes(on)) {
        if (dx) {
          on.turn(dx);
        } else {
          focus(rows[rows.indexOf(on) + dy] || (dy > 0 ? tiles[at] : up));
        }
      } else if (w.includes(on)) {
        if (dx) {
          focus(w[w.indexOf(on) + dx]);
        } else {
          focus(nextRow(w.filter((b) => !tops.includes(b)), on, dy) || (dy < 0 ? tiles[at] : null));
        }
      } else if (dx) {
        focus(tiles[Math.max(0, Math.min(n - 1, at + dx))]);
      } else {
        focus(nextRow(tiles, tiles[at], dy) || (dy > 0 ? goBtn : rows[rows.length - 1] || up) || tiles[at]);
      }
    }
    const ARROWS = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    const LETTERS = {
      KeyA: 'ArrowLeft', KeyD: 'ArrowRight', KeyW: 'ArrowUp', KeyS: 'ArrowDown',
    };
    function key(e) {
      if (asking || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key || '')) {
        return false;
      }
      const on = document.activeElement;
      const typing = on === code;
      const k = riding && LETTERS[e.code] ? LETTERS[e.code] : e.key;
      if (ARROWS[k]) {
        /* inside a code being typed, left and right are the text's */
        const [dx, dy] = ARROWS[k];
        if (typing && dx && code.value && !(dx > 0 ? code.selectionStart === code.value.length : code.selectionEnd === 0)) {
          return false;
        }
        move(dx, dy);
        if (document.activeElement !== on) {
          pageShell.sound('move');
        }
        return true;
      }
      if (k === 'Escape') {
        pageShell.sound('back');
        if (typing && code.value) {
          code.value = '';
          code.classList.remove('is-bad');
          focus(tiles[at]);
        } else {
          done(null);
        }
        return true;
      }
      if (k === 'Enter' || (k === ' ' && !typing)) {
        if (!e.repeat) {
          if (typing) {
            pageShell.sound('select');
            joinIt();
          } else if (ways().includes(on)) {
            on.click();
          } else {
            pageShell.sound('select');
            go('self');
          }
        }
        return true;
      }
      if (typing || k === 'Tab') {
        return false;
      }
      /* A letter or a number typed anywhere is a friend's code being typed. */
      if (!trackOnly && rooms && k && k.length === 1 && /[A-Za-z0-9]/.test(k)) {
        code.focus();
        return false;
      }
      /* and over a garage or the pause nothing goes through to what is under it */
      return trackOnly;
    }
    const close = show(ui, kit, p, body, key, resolve);
    /* a click says what the title's menu says for one; a row's own arrows
     * say it where the row turns */
    p.box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && !b.closest('.tp-row')) {
        pageShell.sound(b === back ? 'back' : (b.classList.contains('tp-card') ? 'move' : 'select'));
      }
    }, true);
    if (riding) {
      const told = (k) => {
        sayHands(p.box, p.box.classList.contains('is-padded'));
        return key({ key: k === 'NumpadEnter' ? 'Enter' : k, code: k });
      };
      riding.over = told;
      sayHands(p.box, Boolean(document.querySelector('.gs.is-padded')));
      holdPadRow(() => openPadKeys(p.box, told));
    }
    paint();
    focus(n > 1 ? tiles[at] : goBtn);
    /* A name its tile has no room for is set smaller until it has: it ran out
     * over the tile's edge (Rennstrecken on an upright phone), or a medal lay
     * across it (a small phone on its side). Measured after the page's
     * translator has had it. */
    const fitNames = () => {
      if (!p.box.isConnected) {
        window.removeEventListener('resize', fitNames);
        return;
      }
      for (const name of cards.querySelectorAll('.tp-card > b')) {
        name.style.fontSize = '';
        let px = parseFloat(getComputedStyle(name).fontSize);
        const tags = [...name.parentElement.querySelectorAll('.tp-medal, .sl-slip')].filter((t) => t.offsetParent);
        const words = document.createRange();
        words.selectNodeContents(name);
        const crowded = () => name.scrollWidth > name.clientWidth || tags.some((t) => {
          const a = t.getBoundingClientRect();
          return [...words.getClientRects()].some((k) => Math.min(k.right, a.right) - Math.max(k.left, a.left) > 2
            && Math.min(k.bottom, a.bottom) - Math.max(k.top, a.top) > 2);
        });
        while (px > 9 && crowded()) {
          px -= 0.5;
          name.style.fontSize = `${px}px`;
        }
      }
    };
    requestAnimationFrame(fitNames);
    /* one page listens at a time, or the window keeps every one there was */
    window.removeEventListener('resize', fitting);
    fitting = fitNames;
    window.addEventListener('resize', fitting);
  });
}

function levelOf(e, level) {
  e.textContent = tr(level);
  e.classList.toggle('is-medium', level === 'Medium');
  e.classList.toggle('is-hard', level === 'Hard');
  return e;
}
