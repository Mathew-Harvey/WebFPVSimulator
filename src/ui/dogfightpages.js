/*
 * dogfightpages.js: the two manga pages between picking an arena and
 * flying a dogfight, as drawn in the owner's mockups of 2026-10-29
 * (/mnt/project-files/dogfight/shots/setup.png and arm.png).
 *
 *   SET THE FIGHT   how many bots, how good, how long the round, and how
 *                   hard a hit lands. Remembered in this browser.
 *   ARM UP          which button or switch fires the gun and which the
 *                   missile, with a lamp that lights when it is pressed so
 *                   the pilot sees it works before taking off. Shown the
 *                   first time a pilot fights, and from Set the fight's
 *                   Buttons after that.
 *
 * Both sit on the overlay askQuad uses (ui.nameDialog), with its quiet
 * start, its keys on the document and its radio routing (ui.quadDialog):
 * up and down move between rows, left and right change one, the menu
 * switch is Fight, back is Back. Fetched only when a pilot picks Dogfight.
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

import { onHill, onRing, onVenue, onWave } from '../maps/registry.js';
import { padFaces, standardPad } from './padkeys.js';
import { normaliseRules, MAX_BOTS } from '../game/dogfight.js';
import { normaliseRibbonRules } from '../game/ribbons.js';
import { normaliseGoatRules } from '../game/goatround.js';
import { normaliseDriftRules } from '../game/driftround.js';
import { normaliseBallRules } from '../game/quadball.js';
import {
  normaliseInfectedRules, INFECT_NAMES, MAX_BOTS as INFECT_MAX_BOTS, SKILLS as INFECT_SKILLS,
} from '../game/infectrules.js';

const RULES_KEY = 'webfpv.dogfight.rules.v1';
const RIBBON_KEY = 'webfpv.ribbons.rules.v1';
const GOATS_KEY = 'webfpv.goats.rules.v1';
const DRIFT_KEY = 'webfpv.drift.rules.v1';
const BALL_KEY = 'webfpv.ball.rules.v1';
const INFECTED_KEY = 'webfpv.infected.rules.v1';
const ARMED_KEY = 'webfpv.dogfight.armed.v1';
/* The overlay's quiet start, as askConfirm's: input already queued when
 * the page opened is not an answer. */
const DEAF_MS = 300;

const CSS = `
.name-dialog-box.qp-page.df-page { height: auto; max-height: calc(100vh / var(--ui-k, 1) - 32px); zoom: var(--ui-k, 1); }
.df-page .df-body { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 18px; padding: 14px 18px; min-height: 0; overflow: auto; }
.df-rows { display: grid; gap: 10px; align-content: start; }
.df-row { display: grid; grid-template-columns: 150px minmax(0, 1fr); align-items: center; gap: 12px; padding: 10px 12px; background: #fff; border: 3px solid var(--ink-line); cursor: pointer; }
.df-row.is-at { box-shadow: 0 0 0 4px var(--amber), 6px 6px 0 4px var(--ink-line); }
.df-row-name { font: 900 15px/1.1 var(--ui-font); letter-spacing: .1em; text-transform: uppercase; }
.df-row-name small { display: block; margin-top: 3px; font: 700 12px/1.2 var(--ui-font); letter-spacing: 0; text-transform: none; color: var(--qp-quiet); }
.df-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.df-chip { appearance: none; cursor: pointer; min-width: 40px; padding: 8px 12px; font: 900 14px/1 var(--ui-font); letter-spacing: .06em; text-transform: uppercase; color: var(--ink-line); background: var(--qp-paper); border: 3px solid var(--ink-line); border-radius: 0; }
.df-chip.is-on { background: var(--amber); box-shadow: 3px 3px 0 var(--ink-line); }
.df-chip:focus-visible { outline: 3px solid var(--sakura); outline-offset: 2px; }
.df-side { position: relative; display: grid; align-content: start; gap: 10px; }
.df-says { position: relative; padding: 12px 16px; background: #fff; border: 3px solid var(--ink-line); border-radius: 22px; font: 700 16px/1.25 "Comic Sans MS", "Chalkboard SE", "Comic Neue", var(--ui-font); }
.df-says::after { content: ""; position: absolute; left: 30px; bottom: -14px; border: 9px solid transparent; border-top: 14px solid var(--ink-line); border-bottom: 0; }
.df-card { padding: 10px 12px; background: var(--qp-paper-2); border: 3px solid var(--ink-line); font: 700 13px/1.35 var(--ui-font); }
.df-card b { display: block; font: 900 11px/1 var(--ui-font); letter-spacing: .14em; text-transform: uppercase; margin-bottom: 5px; }
.df-arm { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; padding: 14px 18px; min-height: 0; overflow: auto; }
.df-weapon { display: grid; grid-template-rows: auto auto 1fr auto; gap: 10px; padding: 12px 14px; background: #fff; border: 4px solid var(--ink-line); }
.df-weapon.is-at { box-shadow: 0 0 0 5px var(--amber), 8px 8px 0 5px var(--ink-line); }
.df-weapon h3 { margin: 0; font: 900 30px/1 var(--ui-font); font-style: italic; letter-spacing: .04em; color: var(--amber); -webkit-text-stroke: 1.5px var(--ink-line); }
.df-weapon.is-missile h3 { color: var(--sakura); }
.df-weapon p { margin: 0; font: 600 14px/1.35 var(--ui-font); color: var(--qp-quiet); }
.df-binds { display: grid; gap: 6px; align-content: start; }
.df-bind { display: flex; justify-content: space-between; gap: 10px; padding: 7px 10px; background: var(--qp-paper); border: 2px solid var(--ink-line); font: 800 14px/1.2 var(--ui-font); }
.df-bind span { color: var(--qp-quiet); font-weight: 700; }
.df-bind.is-live { background: #fff6cf; }
.df-test { display: flex; align-items: center; gap: 12px; }
.df-lamp { width: 30px; height: 30px; border-radius: 50%; border: 3px solid var(--ink-line); background: #d8d0bb; flex: none; }
.df-lamp.is-on { background: var(--mint); box-shadow: 0 0 14px var(--mint); }
.df-listen { padding: 10px 12px; background: var(--ink-line); color: var(--amber); font: 900 15px/1.3 var(--ui-font); letter-spacing: .04em; }
.df-door { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; padding: 16px 20px; min-height: 0; overflow: auto; }
.df-doorcard { position: relative; display: flex; flex-direction: column; justify-content: flex-end; gap: 8px; min-height: 250px; padding: 14px; background: var(--qp-paper-2); border-top-width: 14px; border: 4px solid var(--ink-line); box-shadow: 6px 6px 0 var(--ink-line); cursor: pointer; }
.df-doorcard:nth-child(1) { border-top-color: #8fe0ff; }
.df-doorcard:nth-child(2) { border-top-color: var(--amber); }
.df-doorcard:nth-child(3) { border-top-color: var(--bail, #ff7d96); }
.df-doorcard.is-at { box-shadow: 0 0 0 5px var(--amber), 8px 8px 0 5px var(--ink-line); }
.df-doorcard h3 { margin: 0; font: 900 28px/1 var(--ui-font); font-style: italic; letter-spacing: .03em; color: var(--ink-line); }
.df-doorcard p { margin: 0; padding: 8px 10px; background: #fff; border: 3px solid var(--ink-line); font: 700 14px/1.3 var(--ui-font); }
.df-doorcard .df-tag { margin-bottom: auto; align-self: flex-start; padding: 5px 8px; font: 800 11px/1 var(--ui-font); letter-spacing: .14em; text-transform: uppercase; background: var(--ink-line); color: var(--sakura); }
.df-doorcard .df-chips { gap: 8px; }
.df-doorpic { flex: 1 1 96px; min-height: 64px; margin: -14px -14px 0; background: var(--ink-line) center / cover; border-bottom: 4px solid var(--ink-line); }
.df-doorpic + .df-tag { position: absolute; left: 12px; top: 10px; }
.df-door.df-door-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.df-doorcard .df-sfx { position: absolute; right: 14px; top: 8px; transform: rotate(-6deg); font: 900 italic 36px/1 var(--ui-font); letter-spacing: .02em; color: var(--amber); -webkit-text-stroke: 2px var(--ink-line); paint-order: stroke fill; text-shadow: 4px 4px 0 var(--ink-line); pointer-events: none; }
.df-doorcard:nth-child(1) .df-sfx { color: #8fe0ff; }
.df-doorcard:nth-child(3) .df-sfx { color: var(--bail, #ff7d96); }
.df-code { box-sizing: border-box; width: 100%; padding: 9px 10px; font: 900 22px/1 ui-monospace, Menlo, Consolas, monospace; letter-spacing: .18em; text-transform: uppercase; border: 3px solid var(--ink-line); background: #fff; color: var(--ink-line); }
.df-code.is-bad { background: #ffe4e0; }
/* Three cards in a window about 1024 wide: the lettering lay over the label
 * in the other corner, so it is drawn to the card and not to one size. */
@media (max-width: 1180px) {
  .df-doorcard .df-sfx { font-size: clamp(17px, 2.4vw, 28px); -webkit-text-stroke-width: 1.5px; text-shadow: 3px 3px 0 var(--ink-line); }
}
/* A phone upright: one card under another, each as tall as its words
 * (max-content, or the column squeezes them over each other). A phone on
 * its side: three short cards in a row, the words smaller. */
@media (max-width: 600px) {
  .df-door, .df-door.df-door-two { grid-template-columns: 1fr; grid-auto-rows: max-content; gap: 12px; padding: 12px; }
  .df-doorcard { min-height: 0; }
  .df-doorcard .df-sfx { display: none; }
}
@media (max-height: 520px) and (min-width: 601px) {
  .df-door { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: max-content; gap: 10px; padding: 10px 12px; }
  .df-doorcard { min-height: 0; padding: 8px 10px; gap: 6px; border-top-width: 8px; }
  .df-doorcard .df-tag, .df-doorcard .df-sfx { display: none; }
  .df-doorpic { flex-basis: 40px; min-height: 40px; margin: -8px -10px 0; }
  .df-door.df-door-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .df-doorcard h3 { font-size: 19px; }
  .df-doorcard p { padding: 5px 7px; font-size: 12px; line-height: 1.25; }
  .df-doorcard .df-chip { padding: 6px 8px; font-size: 12px; }
  .df-code { padding: 5px 8px; font-size: 16px; }
}
/* a finger's 44 px, on anything held in the hand */
@media (pointer: coarse), (max-width: 600px), (max-height: 520px) {
  .df-door .df-chip, .df-door .df-code { min-height: 44px; }
  .df-page .qp-btn { min-height: 44px; }
}
.if-wait { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 16px; padding: 12px 18px; min-height: 0; overflow: auto; }
.if-seats { display: grid; gap: 6px; align-content: start; }
.if-seats-head { font: 900 12px/1.2 var(--ui-font); letter-spacing: .12em; text-transform: uppercase; }
.if-seat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
.if-seat { display: flex; align-items: center; gap: 6px; min-height: 34px; padding: 3px 6px; background: #fff; border: 3px solid var(--ink-line); font: 900 13px/1 var(--ui-font); letter-spacing: .04em; cursor: default; }
.if-seat.is-me { background: #fff6cf; }
.if-seat.is-bot { background: #e9eef2; }
.if-seat.is-at { box-shadow: 0 0 0 3px var(--amber); }
.if-seat.is-empty { justify-content: center; color: var(--qp-quiet); background: transparent; border-style: dashed; cursor: pointer; font-weight: 800; }
.if-seat small { font: 800 9px/1 var(--ui-font); letter-spacing: .12em; color: var(--qp-quiet); }
.if-seat [hidden] { display: none !important; }
.if-seat .if-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.if-sk { display: flex; gap: 2px; flex: none; }
.if-sk button { appearance: none; cursor: pointer; width: 22px; height: 22px; padding: 0; font: 900 11px/1 var(--ui-font); color: var(--ink-line); background: var(--qp-paper); border: 2px solid var(--ink-line); border-radius: 0; }
.if-sk button.is-on.is-easy { background: #8fe0ff; }
.if-sk button.is-on.is-medium { background: var(--amber); }
.if-sk button.is-on.is-hard { background: var(--bail, #ff7d96); }
.if-wait .df-rows { gap: 8px; }
.if-wait .df-row { grid-template-columns: 120px minmax(0, 1fr); padding: 8px 10px; }
.if-step { display: inline-grid; grid-template-columns: 34px 46px 34px; align-items: stretch; border: 3px solid var(--ink-line); background: #fff; }
.if-step button { appearance: none; cursor: pointer; padding: 0; font: 900 18px/1 var(--ui-font); color: var(--ink-line); background: var(--qp-paper); border: 0; border-radius: 0; }
.if-step span { display: grid; place-items: center; font: 900 18px/1 var(--ui-font); border-left: 3px solid var(--ink-line); border-right: 3px solid var(--ink-line); }
.if-wait .df-says { font-size: 14px; }
@media (max-width: 860px) {
  .if-wait { grid-template-columns: 1fr; }
  .df-page .df-body { grid-template-columns: 1fr; }
  .df-side { display: none; }
  .df-row { grid-template-columns: 1fr; }
  .df-arm { grid-template-columns: 1fr; }
}
`;

export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) {
    n.className = cls;
  }
  if (text != null) {
    n.textContent = text;
  }
  return n;
}

export function btn(cls, text) {
  const n = el('button', cls, text);
  n.type = 'button';
  return n;
}

function css() {
  if (!document.getElementById('df-page-css')) {
    const st = document.createElement('style');
    st.id = 'df-page-css';
    st.textContent = CSS;
    document.head.append(st);
  }
}

export function loadRules(key = RULES_KEY, normalise = normaliseRules) {
  try {
    return normalise(JSON.parse(localStorage.getItem(key) || 'null'));
  } catch (e) {
    return normalise(null);
  }
}

function saveRules(r, key = RULES_KEY) {
  try {
    localStorage.setItem(key, JSON.stringify(r));
  } catch (e) {
    /* Private window: the rules last the session. */
  }
}

/* Whether this browser has been through Arm up. */
export function armed() {
  try {
    return localStorage.getItem(ARMED_KEY) === '1';
  } catch (e) {
    return false;
  }
}

function markArmed() {
  try {
    localStorage.setItem(ARMED_KEY, '1');
  } catch (e) {
    /* As above. */
  }
}

/* The page's frame: a lettered head, a body, the caption's buttons. */
export function page(ui, kicker, titleWords, alt, label) {
  css();
  const box = el('div', 'name-dialog-box qp-page df-page');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', label);
  const head = el('div', 'qp-head');
  const title = el('h2', 'qp-title');
  title.append(document.createTextNode(titleWords));
  if (alt) {
    title.append(document.createTextNode(' '), el('span', 'qp-alt', alt));
  }
  head.append(el('div', 'qp-kicker', kicker), title);
  const caption = el('div', 'qp-caption');
  return { box, head, title, caption };
}

/* The keys a page names, in the hands it is read with. A player holding a pad,
 * on a Steam Deck above all, was told to press Enter and Esc. The arrows stay
 * as they are: a D-pad has the same four on it. */
const PAD_SAYS = { Enter: 'a', Esc: 'b' };
export function sayHands(box, pad) {
  const g = pad ? standardPad() : null;
  const f = g && padFaces(g);
  for (const k of box.querySelectorAll('kbd')) {
    const key = k.dataset.key || k.textContent;
    if (PAD_SAYS[key]) {
      k.dataset.key = key;
      const says = f ? f[PAD_SAYS[key]] : key;
      if (k.textContent !== says) {
        k.textContent = says;
      }
    }
  }
}

/* Show a page on the overlay and wire the keys, the resize lettering and
 * the quiet start. `keys(e)` returns true when it took the key. */
export function show(ui, kit, p, body, keys, resolve) {
  p.box.append(p.head, body, p.caption);
  ui.nameWait = resolve;
  ui.quadDialog = true;
  ui.nameDialog.textContent = '';
  ui.nameDialog.append(p.box);
  ui.nameDialog.hidden = false;
  const letter = () => {
    if (!p.box.isConnected) {
      window.removeEventListener('resize', letter);
      return;
    }
    kit.letterHeading(p.title);
  };
  letter();
  window.addEventListener('resize', letter);
  sayHands(p.box, ui.lastInput === 'pad');
  const openedAt = performance.now();
  const onKey = (e) => {
    if (!p.box.isConnected) {
      document.removeEventListener('keydown', onKey, true);
      return;
    }
    /* a pad's press comes here as a key the page made up */
    sayHands(p.box, !e.isTrusted);
    if (keys(e)) {
      e.preventDefault();
      e.stopPropagation();
    } else if (e.key === 'Enter' && !e.isTrusted) {
      /* a pad's A comes here as Enter, and no browser presses the button that
       * has the focus for that one */
      const b = document.activeElement;
      if (b && b.tagName === 'BUTTON' && p.box.contains(b)) {
        e.stopPropagation();
        b.click();
      }
    }
  };
  document.addEventListener('keydown', onKey, true);
  return (v) => {
    if (performance.now() - openedAt < DEAF_MS) {
      return false;
    }
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', letter);
    ui.closeNameDialog(v);
    return true;
  };
}

const ROWS = [
  {
    id: 'bots',
    name: 'Bots',
    small: 'Quads that fly and fight on their own',
    options: Array.from({ length: MAX_BOTS + 1 }, (_, n) => ({ v: n, label: n ? String(n) : 'None' })),
  },
  {
    id: 'skill',
    name: 'Bot skill',
    small: 'How well they fly and aim',
    options: [{ v: 'rookie', label: 'Rookie' }, { v: 'pilot', label: 'Pilot' }, { v: 'ace', label: 'Ace' }],
  },
  {
    id: 'round',
    name: 'Round',
    small: 'When the fight ends',
    options: [
      { v: '3m', label: '3 minutes' }, { v: '5m', label: '5 minutes' },
      { v: 'first10', label: 'First to 10' }, { v: 'none', label: 'No end' },
    ],
  },
  {
    id: 'hits',
    name: 'Hits',
    small: 'How much a quad can take',
    options: [{ v: 'arcade', label: 'Arcade' }, { v: 'hard', label: 'Hard' }],
  },
];

/* Ribbon cutting's round (src/game/ribbons.js): the bots as the fight's,
 * the round's clock, and how long everybody's ribbon is. */
const RIBBON_ROWS = [
  {
    id: 'bots',
    name: 'Bots',
    small: 'Quads with ribbons that fly on their own',
    options: ROWS[0].options,
  },
  {
    id: 'skill',
    name: 'Bot skill',
    small: 'How well they chase a ribbon',
    options: ROWS[1].options,
  },
  {
    id: 'length',
    name: 'Ribbons',
    small: 'Long ones are easier to cut',
    options: [{ v: 'short', label: 'Short' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Long' }],
  },
  {
    id: 'round',
    name: 'Round',
    small: 'When the clock runs out',
    options: [{ v: '2m', label: '2 minutes' }, { v: '4m', label: '4 minutes' }, { v: 'none', label: 'No clock' }],
  },
];

/* Goat herding's round (src/game/goatround.js): the bots, how well they
 * herd, and the round's clock. */
const GOAT_ROWS = [
  {
    id: 'bots',
    name: 'Bots',
    small: 'Quads that herd goats too',
    options: ROWS[0].options,
  },
  {
    id: 'skill',
    name: 'Bot skill',
    small: 'How well they herd',
    options: ROWS[1].options,
  },
  {
    id: 'round',
    name: 'Round',
    small: 'When it ends',
    options: [{ v: '3m', label: '3 minutes' }, { v: '5m', label: '5 minutes' }, { v: 'all', label: 'All home' }],
  },
];

/* Drift Matsuri's round (src/game/driftround.js): the bots that film too,
 * and how well. The take is the map's own, a minute long. */
const DRIFT_ROWS = [
  {
    id: 'bots',
    name: 'Bots',
    small: 'Camera quads filming too',
    options: ROWS[0].options,
  },
  {
    id: 'skill',
    name: 'Bot skill',
    small: 'How well they film',
    options: ROWS[1].options,
  },
];

/* Quad Ball's match (src/game/quadball.js): how many a side, how well the
 * bots play, and when it ends. The pilot and the bots they are given fill
 * the first side. */
const BALL_ROWS = [
  {
    id: 'size',
    name: 'A side',
    small: 'You and bots against bots',
    options: [{ v: 1, label: '1 v 1' }, { v: 2, label: '2 v 2' }, { v: 3, label: '3 v 3' }],
  },
  {
    id: 'skill',
    name: 'Bot skill',
    small: 'How well they play',
    options: ROWS[1].options,
  },
  {
    id: 'round',
    name: 'Match',
    small: 'When it ends',
    options: [{ v: '3m', label: '3 minutes' }, { v: '5m', label: '5 minutes' }, { v: 'first5', label: 'First to 5' }],
  },
];

function saysForBall(r) {
  const side = r.size === 1 ? 'One on one' : `${r.size} a side`;
  const lvl = r.skill === 'rookie' ? 'rookie' : (r.skill === 'ace' ? 'ace' : 'pilot');
  const end = { '3m': 'Most goals in three minutes wins.', '5m': 'Most goals in five minutes wins.', first5: 'First to five goals wins.' }[r.round];
  const tie = r.round === 'first5' ? '' : ' Level at the whistle is a golden goal.';
  return `${side}, you and the bots at ${lvl} level. Push the ball into the other goal. ${end}${tie}`;
}

function saysForDrift(r) {
  const who = r.bots === 0 ? 'Just you and the cars: a take to beat your best.'
    : `${r.bots === 1 ? 'One bot' : `${r.bots} bots`} at ${r.skill === 'rookie' ? 'rookie' : (r.skill === 'ace' ? 'ace' : 'pilot')} level, filming too.`;
  return `${who} Everybody films one minute. The best reel wins.`;
}

function saysForGoats(r) {
  const who = r.bots === 0 ? 'Just you and the goats.'
    : `${r.bots === 1 ? 'One bot' : `${r.bots} bots`} at ${r.skill === 'rookie' ? 'rookie' : (r.skill === 'ace' ? 'ace' : 'pilot')} level, herding too.`;
  const end = { '3m': 'Most goats home in three minutes wins.', '5m': 'Most goats home in five minutes wins.', all: 'The round ends when every goat is home. Most goats wins.' }[r.round];
  return `${who} ${end}`;
}

function saysForRibbon(r) {
  const who = r.bots === 0 ? 'Nobody else is flying yet, so this is a practice flight with your ribbon.'
    : `${r.bots === 1 ? 'One bot' : `${r.bots} bots`} at ${r.skill === 'rookie' ? 'rookie' : (r.skill === 'ace' ? 'ace' : 'pilot')} level, each with a ribbon.`;
  const end = r.bots === 0 ? ''
    : { '2m': 'Last with a ribbon wins. If the clock runs out first, the longest ribbon wins.', '4m': 'Last with a ribbon wins. If the clock runs out first, the longest ribbon wins.', none: 'No clock: the last with a ribbon wins.' }[r.round];
  return `${who} ${end}`.trim();
}

/* What the balloon says about the rules picked. */
function saysFor(r) {
  const who = r.bots === 0 ? 'Nobody else is flying yet, so this is target practice.'
    : `${r.bots === 1 ? 'One bot' : `${r.bots} bots`} at ${r.skill === 'rookie' ? 'rookie' : (r.skill === 'ace' ? 'ace' : 'pilot')} level.`;
  const end = { '3m': 'Most pops in three minutes wins.', '5m': 'Most pops in five minutes wins.', first10: 'First to pop ten quads wins.', none: 'No clock: fight until you leave.' }[r.round];
  const hit = r.hits === 'hard' ? 'Hard hits: fewer hits pop you and you wait longer to come back.' : 'Popped is not out: you are back in three seconds.';
  return `${who} ${end} ${hit}`;
}

/*
 * SET THE FIGHT. Resolves { rules, buttons } or null for Back. `buttons`
 * says Buttons was pressed, so Arm up comes next.
 */
export function askFight(ui, kit, mapName) {
  return askRules(ui, kit, mapName, {
    kicker: 'Dogfight',
    words: ['Set the', 'fight'],
    label: `Set the fight on ${mapName}`,
    rows: ROWS,
    key: RULES_KEY,
    normalise: normaliseRules,
    says: saysFor,
    how: 'Hit a quad to take its health. Empty is a pop, with confetti. Each pop is a point. A missile follows a quad once the box goes red.',
    go: 'Fight!',
    buttons: true,
  });
}

/*
 * SET THE RIBBONS, ribbon cutting's page, the same page with its own rows
 * and no buttons to pick: nothing is fired. Resolves { rules } or null.
 */
export function askRibbon(ui, kit, mapName) {
  return askRules(ui, kit, mapName, {
    kicker: 'Ribbon cutting',
    words: ['Set the', 'ribbons'],
    label: `Set the ribbons on ${mapName}`,
    rows: RIBBON_ROWS,
    key: RIBBON_KEY,
    normalise: normaliseRibbonRules,
    says: saysForRibbon,
    how: 'Every quad trails a ribbon. Fly through somebody else\'s to cut it. Keep yours away from them. Cut short, a ribbon is gone and so is its pilot. The last with a ribbon wins.',
    go: 'Fly!',
    buttons: false,
  });
}

/*
 * SET THE HERD, goat herding's page: the same page with its own rows and
 * no buttons to pick. Resolves { rules } or null.
 */
export function askGoats(ui, kit, mapName) {
  return askRules(ui, kit, mapName, {
    kicker: 'Goat herding',
    words: ['Set the', 'herd'],
    label: `Set the herd on ${mapName}`,
    rows: GOAT_ROWS,
    key: GOATS_KEY,
    normalise: normaliseGoatRules,
    says: saysForGoats,
    how: "Fly low behind a goat and it runs away from you. Push it into Heads' garage. Every goat is whoever pushed it in last, so steal them at the door.",
    go: 'Herd!',
    buttons: false,
  });
}

/*
 * QUAD BALL'S DOOR, drawn in the owner's mockup of 2026-10-30
 * (/mnt/project-files/quad-ball/setup-mockup): three ways in, before any
 * setting. Bots only plays at once. With friends makes a private game
 * (Set the match, then the room's code) or joins one by its code. Quick
 * match kicks off with bots and lets real pilots take a bot's seat. Only
 * the first one is offered without rooms. `at` is the card it opens on.
 * Resolves { how: 'bots' | 'make' | 'join' | 'quick' | 'ride', code } or null.
 */
export function askBallHow(ui, kit, mapName, { rooms = false, at = 0 } = {}) {
  return askPlayHow(ui, kit, {
    rooms, at, quick: true, game: 'Quad Ball', label: `Quad Ball on ${mapName}`,
    bots: 'Pick your side and the bots fill every other seat. Starts in seconds, nobody to wait for.',
  });
}

/*
 * The games on the ground ask it in one order (docs/mini-games-pattern.md):
 * play it yourself, which is what the game is and so where the cursor is,
 * then with friends, then from behind the camera. Each has its verb, its
 * word lettered over the picture, what it is and what filming it is.
 */
const GROUND = {
  bike: ['Ride it', 'SEND IT!', 'Get on the bike and ride the track yourself while a bot quad films you. Then watch your film.', 'Ride together, or film each other.', 'Chase the riders down the hill with your quad against bot pilots. Best reel wins.'],
  surf: ['Surf it', 'DROP IN!', 'Get towed into a set of three and surf them yourself while a bot quad films you. Then watch your film.', 'Surf together, or film each other.', 'Chase the surfers down the wave and into the barrel with your quad against bot pilots. Best reel wins.'],
  car: ['Race it', 'LIGHTS OUT!', 'Pick a car, line up on the grid and race the field to the flag. Then watch your film.', 'Race each other, or film each other.', 'Chase the race cars round the track with your quad against bot pilots. Best reel wins.'],
};

/*
 * EVERY MINI GAME'S DOOR, the owner's ask of 2026-10-31 ("i click on mini
 * games and i go to maps ... hard to know if double clicking on a map is
 * for single player or multi"). The Mini games page used to carry a small
 * Just me / With friends switch across its top, and the panel took the
 * pilot straight to a map picker in whichever way the switch happened to
 * say. Now each panel asks this one question first, in big cards, and
 * nothing behind it changes until it is answered: Back is the Mini games
 * page, as it was. Quad Ball adds its quick match. Resolves
 * { how: 'bots' | 'make' | 'join' | 'quick' | 'ride', code } or null.
 */
export function askPlayHow(ui, kit, {
  rooms = true, at: first = 0, quick = false, ride = '', game = 'Mini game', label = '', bots: botsLine = '', art = '', thumb = '',
} = {}) {
  if (!rooms && !ride) {
    return Promise.resolve({ how: 'bots' });
  }
  return new Promise((resolve) => {
    const p = page(ui, game, 'How do you', 'want to play?', label || `${game}: how do you want to play?`);
    const body = el('div', (quick || ride) && rooms ? 'df-door' : 'df-door df-door-two');
    const code = el('input', 'df-code');
    code.maxLength = 7;
    code.placeholder = 'CODE';
    code.setAttribute('aria-label', 'A friend\'s game code');
    code.autocomplete = 'off';
    code.spellcheck = false;
    code.dataset.osk = 'code';
    /* `sfx` is the panel's sound effect, lettered where the mockup had
     * its picture: words, so it costs nothing to fetch. */
    const mk = (tag, sfx, name, line, ...extra) => {
      const c = el('div', 'df-doorcard');
      const pic = extra.length ? '' : (ride && !body.children.length ? art : thumb);
      if (ride && pic) {
        const i = el('div', 'df-doorpic');
        i.style.backgroundImage = `url("${pic}")`;
        c.append(i);
      }
      c.tabIndex = 0;
      c.setAttribute('role', 'button');
      const fx = el('span', 'df-sfx', sfx);
      fx.setAttribute('aria-hidden', 'true');
      c.append(el('span', 'df-tag', tag), fx, el('h3', null, name), el('p', null, line), ...extra);
      body.append(c);
      return c;
    };
    const go = (how) => close({ how, code: code.value.trim() });
    const G = GROUND[ride] || null;
    const solo = G
      ? mk('Just you', G[1], G[0], G[2])
      : mk('Just you', 'VS BOTS!', 'Play with bots', botsLine || 'You and as many bots as you like. Starts in seconds, nobody to wait for.');
    const row = el('div', 'df-chips');
    const make = btn('df-chip is-on', 'Make a game');
    const join = btn('df-chip', 'Join');
    row.append(make, join);
    const friends = rooms && mk('With friends', 'GG!', G ? `${G[0].split(' ')[0]} with friends` : 'Play with friends', G
      ? `${G[3]} Make a private game and send its code, or type a friend's code.`
      : 'Make a private game and send its code, or type a friend\'s code. Bots keep the empty seats, and a friend who joins takes one.', row, code);
    const third = G
      ? mk('From your quad', 'ACTION!', 'Film it', G[4])
      : quick && mk('Real pilots', 'GO!', 'Quick match', 'Kick off now with bots. Another pilot who picks Quick match takes a bot\'s seat. Preset chat only.');
    /* what each card answers, and what the big button says on it */
    const ways = [
      { card: solo, how: G ? 'ride' : 'bots', says: G ? G[0] : 'Play with bots' },
      ...(friends ? [{ card: friends, how: 'friends' }] : []),
      ...(third ? [{ card: third, how: G ? 'bots' : 'quick', says: G ? 'Film it' : 'Quick match' }] : []),
    ];
    const cards = ways.map((w) => w.card);
    const n = cards.length;
    const goBtn = btn('qp-btn qp-fly', '');
    const back = btn('qp-btn', 'Back');
    let at = Math.max(0, Math.min(n - 1, first | 0));
    /* The big button says what it will do, so Enter is never a guess. */
    const paint = () => {
      cards.forEach((c, i) => c.classList.toggle('is-at', i === at));
      goBtn.textContent = ways[at].says || (code.value.trim() ? 'Join' : 'Make a game');
    };
    const pick = (i) => {
      at = i;
      paint();
    };
    const joinIt = () => {
      if (!/^[A-Za-z0-9-]{4,7}$/.test(code.value.trim())) {
        /* A pad has no keys to type a code with: none typed is the rooms'
         * own page for one, which has a keyboard a pad can work, as the
         * track door does (trackpage.js joinIt). */
        if (!code.value.trim() && ui.lastInput === 'pad') {
          go('join');
          return;
        }
        code.classList.add('is-bad');
        pick(1);
        code.focus();
        return;
      }
      go('join');
    };
    const choose = () => {
      if (ways[at].says) {
        go(ways[at].how);
      } else if (code.value.trim()) {
        joinIt();
      } else {
        go('make');
      }
    };
    cards.forEach((c, i) => c.addEventListener('focus', () => pick(i)));
    ways.forEach((w, i) => w.card.addEventListener('click', () => (w.says ? go(w.how) : pick(i))));
    make.addEventListener('click', (e) => {
      e.stopPropagation();
      code.value = '';
      go('make');
    });
    join.addEventListener('click', (e) => {
      e.stopPropagation();
      if (code.value.trim() || ui.lastInput === 'pad') {
        joinIt();
      } else {
        pick(1);
        code.focus();
      }
    });
    code.addEventListener('input', () => {
      code.value = code.value.toUpperCase();
      code.classList.remove('is-bad');
      paint();
    });
    code.addEventListener('focus', () => pick(1));
    code.addEventListener('click', (e) => e.stopPropagation());
    const keys = el('span', 'qp-keys');
    keys.innerHTML = '<kbd>\u2190</kbd> <kbd>\u2192</kbd> pick \u00b7 <kbd>Enter</kbd> choose \u00b7 ' + (friends ? 'type a code to join \u00b7 ' : '') + '<kbd>Esc</kbd> back';
    p.caption.append(goBtn, back, keys);
    const close = show(ui, kit, p, body, (e) => {
      if (document.activeElement === code) {
        if (e.key === 'Enter') {
          joinIt();
          return true;
        }
        if (e.key === 'Escape') {
          code.blur();
          goBtn.focus();
          return true;
        }
        return false;
      }
      /* A pad has no Tab: down from the friends' card is its Join, and up is
       * back to the big button. Without this a pad could make a game here and
       * never join one. The keyboard's arrows are as they were. */
      if (friends && !e.isTrusted) {
        if (e.key === 'ArrowDown' && at === 1 && document.activeElement !== join) {
          join.focus();
          return true;
        }
        if (document.activeElement === join && (e.key === 'ArrowUp' || e.key === 'Enter')) {
          if (e.key === 'Enter') {
            join.click();
          } else {
            goBtn.focus();
          }
          return true;
        }
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        pick((at + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : n - 1)) % n);
        goBtn.focus();
        return true;
      }
      /* A letter or a number typed anywhere is a code being typed. */
      if (friends && e.key.length === 1 && /[A-Za-z0-9]/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        pick(1);
        code.focus();
        return false;
      }
      if (e.key === 'Enter') {
        if (e.target === back) {
          return false;
        }
        if (e.target === make) {
          code.value = '';
          go('make');
        } else if (e.target === join) {
          join.click();
        } else {
          choose();
        }
        return true;
      }
      if (e.key === 'Escape') {
        close(null);
        return true;
      }
      return false;
    }, resolve);
    goBtn.addEventListener('click', choose);
    back.addEventListener('click', () => close(null));
    paint();
    goBtn.focus();
  });
}

/*
 * SET THE MATCH, Quad Ball's page: the same page with its own rows and no
 * buttons to pick. Resolves { rules } or null.
 */
export function askBall(ui, kit, mapName, action = '', how = 'bots') {
  return askRules(ui, kit, mapName, {
    kicker: how === 'make' ? 'Quad Ball, private game' : (how === 'quick' ? 'Quad Ball, quick match' : 'Quad Ball'),
    words: ['Set the', 'match'],
    label: `Set the match on ${mapName}`,
    rows: BALL_ROWS,
    key: BALL_KEY,
    normalise: normaliseBallRules,
    says: saysForBall,
    how: 'Fly into the ball to hit it. The harder you fly at it the harder it goes. Pink defends the west goal and attacks the east one; mint is the other way round. After a goal everybody gets a few seconds to fly back for the kickoff.',
    go: how === 'make' ? 'Make the game' : 'Kick off!',
    buttons: false,
  });
}

/*
 * SET THE SHOOT, Drift Matsuri's page: the same page with its own rows and
 * no buttons to pick. Resolves { rules } or null.
 */
export function askDrift(ui, kit, mapName, action = '') {
  const moto = action === 'map:moto';
  const at = action.slice(4);
  const downhill = onHill(at);
  const surf = onWave(at);
  const ring = onRing(at);
  return askRules(ui, kit, mapName, {
    kicker: moto ? 'Ridgeline MX' : (downhill ? 'Downhill' : (surf ? 'Big wave' : ring || onVenue(at) ? mapName : 'Drift Matsuri')),
    words: moto ? ['Set the', 'chase'] : ['Set the', 'shoot'],
    label: moto ? `Set the chase on ${mapName}` : `Set the shoot on ${mapName}`,
    rows: DRIFT_ROWS,
    key: DRIFT_KEY,
    normalise: normaliseDriftRules,
    says: saysForDrift,
    how: moto
      ? 'Chase the riders for one minute. Close, smooth, the bike in the middle of the picture, a whip or a big jump, and the clipping zones all score. The best reel wins.'
      : downhill
        ? 'Chase the riders down the hill for one minute. Close, smooth, the rider in the middle of the picture, a rider in the air over a gap, and the stairs, drops and jumps all score. The best reel wins.'
        : surf
        ? 'Film the surfers for one minute. Close, smooth, the surfer in the middle of the picture, an air over the lip, and the barrel, from in front of it or inside it, all score. The best reel wins.'
        : ring
          ? 'Chase the race cars for one minute. Close, smooth, the car in the middle of the picture, a fight for a place, and the big corners all score. The best reel wins.'
        : 'Film the drift battles for one minute. Close, smooth, the car in the middle of the picture, both cars of a battle, and the clipping zones all score. The best reel wins.',
    go: 'Roll!',
    buttons: false,
  });
}

/*
 * INFECTED'S WAITING ROOM, drawn in the owner's mock-up of 2026-11-08
 * (/mnt/project-files/infection/mockup, "WAITING ROOM"): the seats on the
 * left, the pilot and the bots, each bot with its own Easy, Medium or Hard,
 * and the round's settings on the right. The owner's words: "when you fill
 * a lobby, you can add bots for any player ... any ratio of bots to humans,
 * the bots should play well, easy, med or hard", and "each mini game
 * should have their own waiting room". Solo it is the pilot and up to
 * fifteen bots. Remembered in this browser. Resolves { rules } or null.
 */
const INFECTED_ROWS = [
  { id: 'bots', name: 'Bots', small: 'Any number, up to fifteen' },
  {
    id: 'all',
    name: 'Bot skill',
    small: 'Or tap E, M or H on a seat',
    options: [{ v: 'easy', label: 'All easy' }, { v: 'medium', label: 'All medium' }, { v: 'hard', label: 'All hard' }, { v: 'mixed', label: 'Each their own' }],
  },
  {
    id: 'round',
    name: 'Round',
    small: 'Three rounds a match',
    options: [{ v: '2m', label: '2 min' }, { v: '3m', label: '3 min' }, { v: '5m', label: '5 min' }],
  },
  {
    id: 'head',
    name: 'Head start',
    small: 'Before the first infected gets out',
    options: [{ v: 5, label: '5 s' }, { v: 10, label: '10 s' }, { v: 15, label: '15 s' }],
  },
  {
    id: 'first',
    name: 'First infected',
    small: 'Who starts in the glass tank',
    options: [{ v: 'random', label: 'Random' }, { v: 'me', label: 'Me' }, { v: 'bot', label: 'A bot' }],
  },
];
const SKILL_WORD = { easy: 'easy', medium: 'medium', hard: 'hard' };

function saysForInfected(r) {
  const n = r.bots;
  const count = { easy: 0, medium: 0, hard: 0 };
  for (let s = 0; s < n; s += 1) count[r.skills[s]] += 1;
  const mix = INFECT_SKILLS.filter((k) => count[k]).map((k) => `${count[k]} ${SKILL_WORD[k]}`);
  const bots = `${n === 1 ? 'one bot' : `${n} bots`}${mix.length > 1 ? `: ${mix.join(', ')}` : `, all ${mix[0].split(' ')[1]}`}`;
  const len = { '2m': 'two', '3m': 'three', '5m': 'five' }[r.round];
  const first = { random: 'A random pilot starts infected', me: 'You start infected', bot: 'A bot starts infected' }[r.first];
  return `You and ${bots}. Three rounds of ${len} minutes. ${first}, and everybody else gets ${r.head} s to hide.`;
}

export function askInfected(ui, kit, mapName) {
  /* The round being flown, when there is one, else this browser's last. */
  const now = ui && ui.dogfight && ui.dogfight.game === 'infected' ? ui.dogfight : null;
  const rules = now ? normaliseInfectedRules(now) : loadRules(INFECTED_KEY, normaliseInfectedRules);
  return new Promise((resolve) => {
    const p = page(ui, `Infected · ${mapName}`, 'Waiting', 'room', `Infected waiting room on ${mapName}`);
    const body = el('div', 'if-wait');
    const seats = el('div', 'if-seats');
    const seatsHead = el('div', 'if-seats-head', '');
    const grid = el('div', 'if-seat-grid');
    seats.append(seatsHead, grid);
    const how = el('div', 'df-card');
    how.append(el('b', null, 'How it works'), document.createTextNode(
      'One pilot starts infected in the glass tank in the science lab. Fly into a white quad to tag it: it turns green and hunts with you. Stay white to the bell, or be the last one left, for the big points.',
    ));
    seats.append(how);
    const right = el('div', 'df-rows');
    const says = el('div', 'df-says');
    let at = 0;
    const rowEls = INFECTED_ROWS.map((row, ri) => {
      const r = el('div', 'df-row');
      const name = el('div', 'df-row-name', row.name);
      name.append(el('small', null, row.small));
      const chips = el('div', 'df-chips');
      let chipEls = [];
      if (row.id === 'bots') {
        const stepper = el('div', 'if-step');
        const less = btn('', '−');
        const n = el('span', null, '');
        const more = btn('', '+');
        less.setAttribute('aria-label', 'One bot fewer');
        more.setAttribute('aria-label', 'One bot more');
        less.addEventListener('click', () => { setBots(rules.bots - 1); });
        more.addEventListener('click', () => { setBots(rules.bots + 1); });
        stepper.append(less, n, more);
        const fill = btn('df-chip', 'Fill every seat');
        fill.addEventListener('click', () => { setBots(INFECT_MAX_BOTS); });
        chips.append(stepper, fill);
        chipEls = [n, fill];
      } else {
        chips.setAttribute('role', 'radiogroup');
        chips.setAttribute('aria-label', row.name);
        chipEls = row.options.map((o) => {
          const c = btn('df-chip', o.label);
          c.setAttribute('role', 'radio');
          c.addEventListener('click', () => {
            at = ri;
            pick(row, o.v);
          });
          chips.append(c);
          return c;
        });
      }
      r.addEventListener('click', () => {
        at = ri;
        paint();
      });
      r.append(name, chips);
      right.append(r);
      return { r, chipEls };
    });
    right.append(says);
    body.append(seats, right);
    const allOf = () => {
      const first = rules.skills[0];
      for (let s = 1; s < rules.bots; s += 1) {
        if (rules.skills[s] !== first) return 'mixed';
      }
      return first;
    };
    const setBots = (n) => {
      rules.bots = Math.max(1, Math.min(INFECT_MAX_BOTS, n));
      at = Math.min(at, INFECTED_ROWS.length + rules.bots - 1);
      paint();
    };
    const pick = (row, v) => {
      if (row.id === 'all') {
        if (v !== 'mixed') {
          for (let s = 0; s < INFECT_MAX_BOTS; s += 1) rules.skills[s] = v;
        }
      } else {
        rules[row.id] = v;
      }
      paint();
    };
    /* The seats: the pilot, the bots with their skill, the empty ones. */
    const seatEls = [];
    const me = el('div', 'if-seat is-me');
    me.append(el('span', 'if-name', 'YOU'), el('small', null, 'PILOT'));
    grid.append(me);
    for (let s = 0; s < INFECT_MAX_BOTS; s += 1) {
      const seat = el('div', 'if-seat');
      const name = el('span', 'if-name', INFECT_NAMES[s]);
      const tag = el('small', null, 'BOT');
      const sk = el('div', 'if-sk');
      const skEls = INFECT_SKILLS.map((k) => {
        const b = btn(`is-${k}`, k[0].toUpperCase());
        b.setAttribute('aria-label', `${INFECT_NAMES[s]}: ${k}`);
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          rules.skills[s] = k;
          at = INFECTED_ROWS.length + s;
          paint();
        });
        sk.append(b);
        return b;
      });
      const empty = el('span', null, '+ add a bot');
      seat.append(name, tag, sk, empty);
      seat.addEventListener('click', () => {
        if (s >= rules.bots) {
          setBots(s + 1);
        } else {
          at = INFECTED_ROWS.length + s;
          paint();
        }
      });
      grid.append(seat);
      seatEls.push({
        seat, name, tag, sk, skEls, empty,
      });
    }
    const paint = () => {
      INFECTED_ROWS.forEach((row, ri) => {
        const { r, chipEls } = rowEls[ri];
        r.classList.toggle('is-at', ri === at);
        if (row.id === 'bots') {
          chipEls[0].textContent = String(rules.bots);
          chipEls[1].classList.toggle('is-on', rules.bots === INFECT_MAX_BOTS);
          return;
        }
        const now = row.id === 'all' ? allOf() : rules[row.id];
        row.options.forEach((o, oi) => {
          const on = now === o.v;
          chipEls[oi].classList.toggle('is-on', on);
          chipEls[oi].setAttribute('aria-checked', on ? 'true' : 'false');
        });
      });
      seatEls.forEach((x, s) => {
        const filled = s < rules.bots;
        x.seat.className = `if-seat${filled ? ' is-bot' : ' is-empty'}${at === INFECTED_ROWS.length + s ? ' is-at' : ''}`;
        x.name.hidden = !filled;
        x.tag.hidden = !filled;
        x.sk.hidden = !filled;
        x.empty.hidden = filled;
        x.skEls.forEach((b, i) => b.classList.toggle('is-on', rules.skills[s] === INFECT_SKILLS[i]));
      });
      const open = INFECT_MAX_BOTS - rules.bots;
      seatsHead.textContent = `Pilots · you and ${rules.bots} ${rules.bots === 1 ? 'bot' : 'bots'}${open ? ` · ${open} ${open === 1 ? 'seat' : 'seats'} open` : ' · full'}`;
      says.textContent = saysForInfected(rules);
    };
    const go = btn('qp-btn qp-fly', 'Play!');
    const back = btn('qp-btn', 'Back');
    const keys = el('span', 'qp-keys');
    keys.innerHTML = '<kbd>↑</kbd> <kbd>↓</kbd> row · <kbd>←</kbd> <kbd>→</kbd> change · <kbd>Enter</kbd> play · <kbd>Esc</kbd> back';
    p.caption.append(go, back, keys);
    const rowsN = () => INFECTED_ROWS.length + rules.bots;
    const step = (d) => {
      if (at >= INFECTED_ROWS.length) {
        const s = at - INFECTED_ROWS.length;
        const i = INFECT_SKILLS.indexOf(rules.skills[s]);
        rules.skills[s] = INFECT_SKILLS[(i + d + INFECT_SKILLS.length) % INFECT_SKILLS.length];
        paint();
        return;
      }
      const row = INFECTED_ROWS[at];
      if (row.id === 'bots') {
        setBots(rules.bots + d);
        return;
      }
      const now = row.id === 'all' ? allOf() : rules[row.id];
      /* Each their own is what the seats say, not a pick: stepping skips it. */
      const opts = row.id === 'all' ? row.options.filter((o) => o.v !== 'mixed') : row.options;
      let i = opts.findIndex((o) => o.v === now);
      if (i < 0) {
        i = d > 0 ? -1 : 0;
      }
      const n = opts.length;
      pick(row, opts[(((i + d) % n) + n) % n].v);
    };
    let close = null;
    const answer = () => {
      const r = normaliseInfectedRules(rules);
      saveRules(r, INFECTED_KEY);
      close({ rules: r, buttons: false });
    };
    close = show(ui, kit, p, body, (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        at = (at + (e.key === 'ArrowDown' ? 1 : rowsN() - 1)) % rowsN();
        paint();
        const target = at < INFECTED_ROWS.length ? rowEls[at].r : seatEls[at - INFECTED_ROWS.length].seat;
        target.scrollIntoView({ block: 'nearest' });
        return true;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        step(e.key === 'ArrowRight' ? 1 : -1);
        return true;
      }
      if (e.key === 'Enter') {
        if (e.target === back || (e.target && e.target.closest && e.target.closest('.if-wait'))) {
          return false;
        }
        answer();
        return true;
      }
      if (e.key === 'Escape') {
        close(null);
        return true;
      }
      return false;
    }, resolve);
    go.addEventListener('click', () => answer());
    back.addEventListener('click', () => close(null));
    paint();
    go.focus();
  });
}

/* The setup page both games share: rows of chips, a balloon that says what
 * they add up to, and Go, Back and, for the dogfight, Buttons. */
function askRules(ui, kit, mapName, spec) {
  const ROWS = spec.rows;
  const rules = loadRules(spec.key, spec.normalise);
  return new Promise((resolve) => {
    const p = page(ui, spec.kicker, spec.words[0], spec.words[1], spec.label);
    const body = el('div', 'df-body');
    const rowsEl = el('div', 'df-rows');
    const side = el('div', 'df-side');
    const says = el('div', 'df-says');
    const arena = el('div', 'df-card');
    arena.append(el('b', null, 'Arena'), document.createTextNode(mapName));
    const how = el('div', 'df-card');
    how.append(el('b', null, 'How it works'), document.createTextNode(spec.how));
    side.append(says, arena, how);
    let at = 0;
    const rowEls = ROWS.map((row, ri) => {
      const r = el('div', 'df-row');
      const name = el('div', 'df-row-name', row.name);
      name.append(el('small', null, row.small));
      const chips = el('div', 'df-chips');
      chips.setAttribute('role', 'radiogroup');
      chips.setAttribute('aria-label', row.name);
      const chipEls = row.options.map((o) => {
        const c = btn('df-chip', o.label);
        c.setAttribute('role', 'radio');
        c.addEventListener('click', () => {
          rules[row.id] = o.v;
          at = ri;
          paint();
        });
        chips.append(c);
        return c;
      });
      r.addEventListener('click', () => {
        at = ri;
        paint();
      });
      r.append(name, chips);
      rowsEl.append(r);
      return { r, chipEls };
    });
    const hasBotsRow = ROWS.some((x) => x.id === 'bots');
    const paint = () => {
      ROWS.forEach((row, ri) => {
        const { r, chipEls } = rowEls[ri];
        r.classList.toggle('is-at', ri === at);
        row.options.forEach((o, oi) => {
          const on = rules[row.id] === o.v;
          chipEls[oi].classList.toggle('is-on', on);
          chipEls[oi].setAttribute('aria-checked', on ? 'true' : 'false');
        });
        /* Skill means nothing with no bots, on a page whose bots are a
         * row. Quad Ball always has bots (its rows have a side's size and
         * no bots row), and its skill row was greyed in every match. */
        if (row.id === 'skill') {
          r.style.opacity = hasBotsRow && !rules.bots ? '0.5' : '';
        }
      });
      says.textContent = spec.says(rules);
    };
    body.append(rowsEl, side);
    const go = btn('qp-btn qp-fly', spec.go);
    const buttons = btn('qp-btn', 'Buttons');
    const back = btn('qp-btn', 'Back');
    const keys = el('span', 'qp-keys');
    keys.innerHTML = `<kbd>↑</kbd> <kbd>↓</kbd> row · <kbd>←</kbd> <kbd>→</kbd> change · <kbd>Enter</kbd> ${spec.buttons ? 'fight' : 'fly'} · <kbd>Esc</kbd> back`;
    p.caption.append(go);
    if (spec.buttons) {
      p.caption.append(buttons);
    }
    p.caption.append(back, keys);
    const step = (d) => {
      const row = ROWS[at];
      const i = row.options.findIndex((o) => o.v === rules[row.id]);
      const n = row.options.length;
      rules[row.id] = row.options[(Math.max(0, i) + d + n) % n].v;
      paint();
    };
    let close = null;
    const answer = (wantButtons) => {
      const r = spec.normalise(rules);
      saveRules(r, spec.key);
      close({ rules: r, buttons: wantButtons });
    };
    close = show(ui, kit, p, body, (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        at = (at + (e.key === 'ArrowDown' ? 1 : ROWS.length - 1)) % ROWS.length;
        paint();
        rowEls[at].r.scrollIntoView({ block: 'nearest' });
        return true;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        step(e.key === 'ArrowRight' ? 1 : -1);
        return true;
      }
      if (e.key === 'Enter') {
        if (e.target === buttons || e.target === back) {
          return false;
        }
        answer(false);
        return true;
      }
      if (e.key === 'Escape') {
        close(null);
        return true;
      }
      return false;
    }, resolve);
    go.addEventListener('click', () => answer(false));
    buttons.addEventListener('click', () => answer(true));
    back.addEventListener('click', () => close(null));
    paint();
    go.focus();
  });
}

/*
 * ARM UP. Resolves true for Ready, false for Back. While it is up the
 * weapons are live in the input manager so the lamps can light; they go
 * back to how they were when it closes.
 */
export function askArm(ui, kit, input) {
  return new Promise((resolve) => {
    const p = page(ui, 'Dogfight', 'Arm', 'up', 'Pick your gun and missile buttons');
    const body = el('div', 'df-arm');
    const wasLive = input.weaponsLive;
    input.weaponsLive = true;
    const W = [
      { id: 'gun', name: 'GUN', says: 'Hold it to fire. It gets hot if you hold it too long, so fire in bursts.' },
      { id: 'missile', name: 'MISSILE', says: 'Press once to fire. Keep a quad in the box until it goes red, and the missile follows it.' },
    ];
    let at = 0;
    const panels = W.map((w, wi) => {
      const d = el('div', `df-weapon is-${w.id}`);
      d.tabIndex = -1;
      const h = el('h3', null, w.name);
      const sp = el('p', null, w.says);
      const binds = el('div', 'df-binds');
      const test = el('div', 'df-test');
      const lamp = el('span', 'df-lamp');
      const pick = btn('qp-btn', 'Pick a button or switch');
      test.append(lamp, pick);
      d.append(h, sp, binds, test);
      d.addEventListener('click', () => {
        at = wi;
        paintAt();
      });
      pick.addEventListener('click', (e) => {
        e.stopPropagation();
        at = wi;
        listen(w.id);
      });
      body.append(d);
      return { d, binds, lamp, pick, w };
    });
    let listening = null;
    let flashUntil = 0;
    const padNow = () => (typeof input.firstGamepad === 'function' ? input.firstGamepad() : null);
    const paintBinds = () => {
      const gp = padNow();
      const labels = input.weaponLabels(gp);
      for (const pn of panels) {
        const L = labels[pn.w.id];
        pn.binds.textContent = '';
        if (listening === pn.w.id) {
          pn.binds.append(el('div', 'df-listen', 'Flick the switch, press the button or press a key now. Esc to stop.'));
          continue;
        }
        const row = (where, what, live) => {
          const r = el('div', `df-bind${live ? ' is-live' : ''}`);
          r.append(el('span', null, where), document.createTextNode(what));
          pn.binds.append(r);
        };
        const kind = gp ? (gp.mapping === 'standard' ? 'Gamepad' : 'Radio') : null;
        if (kind) {
          row(kind, L.pad || 'Not picked yet', true);
        }
        row('Keyboard', L.key, !kind);
        row('Phone or tablet', 'The button on the screen', false);
      }
    };
    const paintAt = () => {
      panels.forEach((pn, i) => pn.d.classList.toggle('is-at', i === at));
    };
    const listen = (which) => {
      listening = which;
      input.beginWeaponCapture(which);
      /* The radio's switch is the answer here, not a menu press. */
      ui.quadDialog = false;
      ui.padListening = true;
      paintBinds();
    };
    const stopListening = () => {
      if (listening) {
        input.cancelWeaponCapture();
        listening = null;
        ui.quadDialog = true;
        ui.padListening = false;
        paintBinds();
      }
    };
    /* The lamps and the pick's answer, a frame at a time while the page
     * is up. Polled here because the input manager polls the pad in the
     * frame loop, which runs under every menu. */
    let raf = 0;
    const tick = () => {
      if (!p.box.isConnected) {
        /* Closed by another route, a dialog opened over it. */
        input.cancelWeaponCapture();
        ui.padListening = false;
        input.weaponsLive = wasLive;
        input.touchGun = false;
        return;
      }
      const res = input.takeWeaponResult();
      if (res) {
        listening = null;
        ui.quadDialog = true;
        ui.padListening = false;
        paintBinds();
      }
      panels[0].lamp.classList.toggle('is-on', !listening && input.gunHeld());
      if (!listening && input.takeMissile()) {
        flashUntil = performance.now() + 400;
      }
      panels[1].lamp.classList.toggle('is-on', performance.now() < flashUntil);
      raf = requestAnimationFrame(tick);
    };
    const ready = btn('qp-btn qp-fly', 'Ready');
    const back = btn('qp-btn', 'Back');
    const keys = el('span', 'qp-keys');
    keys.innerHTML = '<kbd>←</kbd> <kbd>→</kbd> gun or missile · <kbd>P</kbd> pick · <kbd>Enter</kbd> ready · <kbd>Esc</kbd> back';
    p.caption.append(ready, back, keys);
    const done = (v) => {
      stopListening();
      if (close(v)) {
        cancelAnimationFrame(raf);
        input.weaponsLive = wasLive;
        input.touchGun = false;
        input.missileFired = false;
        if (v) {
          markArmed();
        }
      }
    };
    const close = show(ui, kit, p, body, (e) => {
      if (listening) {
        if (e.key === 'Escape') {
          stopListening();
          return true;
        }
        return false;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        at = 1 - at;
        paintAt();
        return true;
      }
      if (e.code === 'KeyP') {
        listen(panels[at].w.id);
        return true;
      }
      if (e.key === 'Enter') {
        if (e.target === back || panels.some((pn) => pn.pick === e.target)) {
          return false;
        }
        done(true);
        return true;
      }
      if (e.key === 'Escape') {
        done(false);
        return true;
      }
      return false;
    }, (v) => {
      resolve(v);
    });
    ready.addEventListener('click', () => done(true));
    back.addEventListener('click', () => done(false));
    paintBinds();
    paintAt();
    raf = requestAnimationFrame(tick);
    ready.focus();
  });
}
