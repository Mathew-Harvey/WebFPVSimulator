/*
 * listpage.js: the Leaderboard page of the games on the ground, one for all
 * four. The owner, 2026-12-23: "leaderboards all work as expected". A list
 * could only be read on the results of a run just finished, of that one track
 * and that one way, so nobody could look at what there was to beat before
 * they went, or at any track but the one they were on.
 *
 * It opens over a game's set up page and over its results, from the one
 * Leaderboard button each has (src/ui/gamesheet.js, src/share/rides.js), and
 * closing it is where the player was. It is the set up page's own sheet with
 * a list beside it: rows turned with left and right, the yellow button, so a
 * pad, a keyboard and a finger work it as they work the page under it.
 *
 * EVERY TRACK IS THERE, the locked ones with "On Steam" beside them, because
 * what is on a list is a reason to want the track. The yellow button on one
 * of those is the Steam offer (src/share/steamlock.js).
 *
 * Where the rows come from is not its business: the web's board through
 * src/share/rides.js, or whatever setListSource was given (Steam's own, in
 * the Steam repository).
 *
 * It is fetched by the press that opens it, and nothing of it runs in play.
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

import { LIST_WAYS, listsOf } from '../maps/tracks.js';
import {
  bestOn, listById, listSource, sayValue, valueOf,
} from '../share/ridelists.js';
import {
  LOCKED_GO, locked, offer, offerOpen, slip, tracksOf,
} from '../share/steamlock.js';
import { SetupSheet, make, press } from './gamesheet.js';
import { closePadRow, holdPadRow, openPadKeys } from './padkeys.js';

const CSS = `
.gl { position: fixed; inset: 0; z-index: 2147481000; display: grid; place-items: center; padding: 14px; background: rgba(20,18,31,.78); --ri: #1d1a2b; }
.gl .gs { position: relative; left: auto; top: auto; transform: none; width: min(900px, 100%); max-height: calc(var(--vh) - 28px); max-height: calc(100dvh / var(--z) - 28px); padding: 20px 24px; }
/* a set up sheet on an upright phone sits 90px down, under the shell's
   buttons (gamesheet.js): this one is over them, so it does not */
body .gl .gs { top: auto; transform: none; }
.gl .gs.is-setup { display: grid; grid-template-columns: minmax(0, 350px) minmax(0, 1fr); grid-template-rows: auto auto auto auto minmax(0, 1fr); column-gap: 30px; }
.gl .gs.is-setup > * { grid-column: 1; } .gl .gs > .gs-tag { justify-self: start; }
.gl .gs-title { font-size: 38px; } .gl .gs-rows { display: block; }
.gl .gs-row { grid-template-columns: 58px 44px minmax(0, 1fr) 44px; } .gl .gs-row small { display: block; }
.gl .gs-row .sl-slip, .gl-head .sl-slip { padding: 4px 7px; font-size: 11px; border-width: 2px; } .gl .gs-row .sl-slip { margin: 4px 0 0 8px; }
.gl .gs.is-setup > .gl-body { grid-column: 2; grid-row: 1 / span 6; display: flex; flex-direction: column; min-height: 0; padding-left: 26px; border-left: 4px solid var(--ri); }
.gl-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-bottom: 8px; font: 900 italic 21px/1.15 var(--ui-font); }
.gl-rows { flex: 1 1 auto; min-height: 0; overflow: auto; font: 800 15px/1 var(--ui-font); font-variant-numeric: tabular-nums; overscroll-behavior: contain; }
.gl-rows > div { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto auto; gap: 10px; align-items: center; min-height: 31px; padding: 0 10px; border-top: 2px solid rgba(29,26,43,.16); }
.gl-rows > div:first-child { border-top: 0; } .gl-rows .is-me { background: var(--amber); } .gl-rows .is-far { margin-top: 8px; border-top: 2px dashed var(--ri); }
.gl-rows i { font: 900 italic 16px/1 var(--ui-font); } .gl-rows span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.3; } .gl-rows em { font-style: normal; font-size: 12px; opacity: .75; }
.gl-rows > .gs-acts { display: block; padding: 0; border: 0; } .gl-rows > .gs-acts button { width: auto; min-width: 160px; }
.gl-rows p { margin: 8px 0 0; font: 800 15px/1.45 var(--ui-font); }
.gl-foot { margin: 10px 0 0; font: 800 13px/1.4 var(--ui-font); min-height: 1.4em; }
.gl-flags { display: grid; grid-template-columns: repeat(auto-fill, minmax(172px, 1fr)); gap: 7px; min-height: 0; overflow: auto; padding: 6px; }
.gl .gs.is-flags { display: flex; flex-direction: column; } .gl-flags button { min-height: 44px; padding: 5px 9px; font: 800 14px/1.2 var(--ui-font); text-align: left; color: var(--ri); background: #fff; border: 3px solid var(--ri); cursor: pointer; }
.gl-flags button.is-on { background: var(--mint); } .gl-flags button.is-at { outline: 4px solid var(--sakura); }
/* two to a row on an upright phone: one was 12000 px of countries to thumb */
@media (max-width: 480px) { .gl-flags { grid-template-columns: repeat(2, minmax(0, 1fr)); } .gl-flags button { padding: 5px 7px; font-size: 13px; overflow-wrap: anywhere; } }
@media (max-width: 760px) and (min-height: 481px) {
  .gl { padding: 10px; } .gl .gs.is-setup { display: flex; flex-direction: column; height: calc(100vh - 20px); height: calc(100dvh - 20px); max-height: 760px; padding: 14px 16px; }
  .gl .gs.is-setup > .gl-body { order: 1; flex: 1 1 auto; padding: 10px 0 0; margin-top: 8px; border-left: 0; border-top: 4px solid var(--ri); } .gl .gs.is-setup > .gs-acts { order: 2; }
  .gl .gs-title { font-size: 30px; margin: 5px 0 2px; } .gl .gs-tag { align-self: flex-start; } .gl-head { font-size: 18px; margin-bottom: 4px; }
}
@media (max-height: 480px) {
  .gl { padding: 8px; } .gl .gs { padding: 10px 16px; max-height: calc(100vh - 16px); max-height: calc(100dvh - 16px); } .gl .gs.is-setup { width: 100%; grid-template-columns: minmax(0, 320px) minmax(0, 1fr); column-gap: 18px; }
  .gl .gs-title { font-size: 25px; } .gl .gs-row { min-height: 45px; grid-template-columns: 50px 44px minmax(0, 1fr) 44px; } .gl .gs-row small { font-size: 11px; margin-top: 0; }
  .gl .gs.is-setup > .gl-body { padding-left: 16px; } .gl-head { font-size: 17px; margin-bottom: 3px; } .gl-rows > div { min-height: 25px; font-size: 14px; } .gl-foot { margin-top: 5px; font-size: 12px; }
}
`;

const GAMES = {
  car: 'GT', drift: 'Drift', bike: 'Downhill', surf: 'Big wave',
};
const ROWS = 10;

function css() {
  if (!document.getElementById('gl-css')) {
    const s = make('style');
    s.id = 'gl-css';
    s.textContent = CSS;
    document.head.append(s);
  }
}

/* The public board, read through the results' own part: which row is the
 * player's, and which is only somebody with their name. */
const WEB = {
  async scopes() {
    const m = await import('../share/rides.js');
    const flag = m.readFlag();
    return [['world', 'World'], ...(flag ? [['flag', m.flagName(flag)]] : [])];
  },
  async read({ list, way }) {
    const m = await import('../share/rides.js');
    const got = await m.readList({ course: list.id, mode: way, best: bestOn(list, way) });
    m.sendOwed();
    const mine = got.mine;
    const say = (r, i) => ({
      rank: i + 1, name: r.name, flag: r.flag, value: valueOf(r), me: Boolean(mine && r.id === mine.id),
    });
    const of = (rows, total, rank) => ({
      rows: rows.map(say), total, me: mine && rank ? { ...say(mine, rank - 1), me: true } : null,
    });
    return {
      world: of(got.world || [], got.total || 0, mine && mine.rank),
      flag: of(got.local || [], got.flagTotal || 0, mine && mine.flagRank),
    };
  },
};

/* The set up sheet with a list beside it: everything a page of rows does is
 * SetupSheet's, and this one is laid out by its own rules and not fitted. */
class ListSheet extends SetupSheet {
  constructor(host, read, body, how) {
    super(host, read, how);
    this.body = body;
    this.draw();
  }

  draw() {
    const at = this.body ? this.body.rows.scrollTop : 0;
    super.draw();
    if (this.el && this.body) {
      this.el.append(this.body.el);
      this.body.rows.scrollTop = at;
      if (this.s.locked) {
        this.el.querySelector('.gs-row > b').append(slip());
      }
    }
  }

  fit() {}
}

/*
 * What lies over the page: the shade, the keyboard before anything under it
 * hears (a garage and a flight both listen on the document), and the pad.
 * `keys(code)` answers true for a key that is the page's; every other one is
 * swallowed too, because this page is what the player is looking at.
 */
function lay(label, open, keys, close) {
  css();
  const page = make('div', 'gl');
  page.setAttribute('role', 'dialog');
  page.setAttribute('aria-modal', 'true');
  page.setAttribute('aria-label', label);
  const was = document.activeElement;
  const hear = (e) => {
    /* the Steam offer, over this page, has the keyboard while it is up */
    if (e.ctrlKey || e.metaKey || e.altKey || offerOpen()) {
      return;
    }
    e.stopImmediatePropagation();
    if (e.type === 'keydown' && keys(e.key === 'Tab' ? (e.shiftKey ? 'ArrowUp' : 'ArrowDown') : e.code)) {
      e.preventDefault();
    } else if (e.key === 'Tab') {
      e.preventDefault();
    }
  };
  page.addEventListener('pointerdown', (e) => {
    if (e.target === page) {
      close();
    }
  });
  document.body.append(page);
  const deep = document.body.classList.contains('is-lists');
  document.body.classList.add('is-lists');
  window.addEventListener('keydown', hear, true);
  window.addEventListener('keyup', hear, true);
  holdPadRow(() => open(page));
  return () => {
    window.removeEventListener('keydown', hear, true);
    window.removeEventListener('keyup', hear, true);
    closePadRow();
    holdPadRow(null);
    page.remove();
    /* the next frame, not this one: the key that closed it is still going
     * round, and the game under it would hear its other half */
    requestAnimationFrame(() => {
      if (!deep && !document.querySelector('.gl')) {
        document.body.classList.remove('is-lists');
      }
    });
    if (was && was.isConnected && typeof was.focus === 'function' && was !== document.body) {
      was.focus({ preventScroll: true });
    }
  };
}

let up = null;

/*
 * THE PAGE. `list` is the one it opens on (src/maps/tracks.js, listsOf) and
 * `way` 'assist' or 'manual'. Resolves when it is closed, with the track
 * whose list was up.
 */
export function openLists({ list = '', way = 'assist' } = {}) {
  const from = listById(list) || listsOf('car')[0];
  const source = listSource(WEB);
  if (up || !source) {
    return Promise.resolve();
  }
  const { game } = from;
  const here = new Set(tracksOf(game).map((t) => t.id));
  const lists = listsOf(game).filter((l) => l.free || here.has(l.track));
  const at = { list: Math.max(0, lists.findIndex((l) => l.id === from.id)), way: way === 'manual' ? 1 : 0, scope: 0 };
  let scopes = [['world', 'World']];
  const known = new Map();
  const body = { el: make('div', 'gl-body'), rows: make('div', 'gl-rows') };
  const head = make('div', 'gl-head');
  const foot = make('p', 'gl-foot');
  body.el.append(head, body.rows, foot);
  body.el.setAttribute('aria-live', 'polite');

  return new Promise((resolve) => {
    let sheet = null;
    let off = null;
    const now = () => lists[at.list];
    const shut = () => {
      if (!off) {
        return;
      }
      sheet.close();
      off();
      off = null;
      up = null;
      resolve(now().track);
    };
    const keyOf = () => `${now().id}.${LIST_WAYS[at.way][0]}`;

    const line = (r, l, far) => {
      const d = make('div', `${r.me ? 'is-me' : ''}${far ? ' is-far' : ''}`);
      const name = make('span', '', r.name || '\u2026');
      const flag = make('em', '', r.flag || '');
      name.dataset.i18n = 'off';
      flag.dataset.i18n = 'off';
      d.append(make('i', '', String(r.rank)), name, flag, make('b', '', sayValue(l, r.value)));
      return d;
    };
    const paint = () => {
      const l = now();
      const got = known.get(keyOf());
      const best = bestOn(l, LIST_WAYS[at.way][0]);
      const part = got && got[scopes[at.scope][0]];
      head.replaceChildren(make('span', '', l.name));
      body.rows.replaceChildren();
      foot.replaceChildren();
      const say = (text) => body.rows.append(make('p', '', text));
      if (!got) {
        say('Reading the list');
      } else if (got.away) {
        say(got.away);
      } else if (!part || !part.rows.length) {
        say(scopes[at.scope][0] === 'friends' ? 'None of your friends is on this list yet.' : 'Nobody has posted here yet.');
        if (!locked(game, l.track)) {
          say('Be the first.');
        }
      } else {
        const shown = part.rows.slice(0, ROWS);
        body.rows.append(...shown.map((r) => line(r, l, false)));
        if (part.me && !shown.some((r) => r.me)) {
          body.rows.append(line(part.me, l, true));
        }
      }
      const says = [];
      if (part && part.me) {
        says.push(part.total ? `You are ${part.me.rank} of ${part.total}.` : `You are number ${part.me.rank}.`);
      } else if (part && part.total > ROWS) {
        says.push(`${part.total} on this list.`);
      }
      if (best && !(part && part.me && part.me.value === Math.round(valueOf(best)))) {
        says.push(`Your best here is ${sayValue(l, valueOf(best))}.`);
      }
      foot.append(...says.map((t) => make('span', '', `${t} `)));
    };
    const look = async () => {
      paint();
      const key = keyOf();
      if (known.has(key)) {
        return;
      }
      let got;
      try {
        got = await source.read({ list: now(), way: LIST_WAYS[at.way][0] });
      } catch (e) {
        got = { away: 'The board is not answering. Try again in a minute.' };
      }
      known.set(key, got);
      if (off && key === keyOf()) {
        /* the sheet's own buttons change with it (Try again) */
        sheet.draw();
        paint();
      }
    };
    const round = (n, d, of) => (n + d + of) % of;
    const says = () => {
      const l = now();
      const shut1 = locked(game, l.track);
      const back = { label: 'Back', act: shut };
      /* A board that did not answer can be asked again. It is a button of
       * the sheet's and not of the list's, so the arrows and a pad reach it:
       * one drawn inside the list was a mouse's alone. */
      const got = known.get(keyOf());
      const retry = got && got.away ? [{
        label: 'Try again',
        act: () => {
          known.delete(keyOf());
          sheet.draw();
          look();
        },
      }] : [];
      return {
        tag: GAMES[game],
        title: 'Leaderboard',
        /* Back is the only way off a list: see gamesheet.js `leave`. */
        leave: false,
        locked: shut1,
        rows: [
          {
            /* the surf picks a wave, as its track page says */
            name: game === 'surf' ? 'Wave' : 'Track', value: l.name, turn: (d) => { at.list = round(at.list, d, lists.length); },
          },
          {
            name: 'Assists', value: LIST_WAYS[at.way][1], turn: (d) => { at.way = round(at.way, d, LIST_WAYS.length); },
          },
          ...(scopes.length > 1 ? [{
            /* not "Show", which in German ran under the arrow beside it */
            name: 'List', value: scopes[at.scope][1], turn: (d) => { at.scope = round(at.scope, d, scopes.length); },
          }] : []),
        ],
        /* a board that did not answer is asked again by the big button,
         * with Back beside it */
        go: shut1 ? { label: LOCKED_GO, act: () => offer({ game, track: l.track, free: false }) } : retry[0] || back,
        more: shut1 ? [...retry, back] : (retry.length ? [back] : []),
      };
    };
    off = lay('Leaderboard', (page) => {
      sheet = new ListSheet(page, says, body, { back: shut, turned: look });
    }, (code) => sheet.key(code), shut);
    up = shut;
    /* the first press of up or down is on the track, which is what changes */
    sheet.at = 0;
    sheet.draw();
    look();
    Promise.resolve(source.scopes ? source.scopes() : scopes).then((s) => {
      if (off && s && s.length) {
        scopes = s;
        sheet.draw();
        paint();
      }
    }).catch(() => {});
  });
}
export const listsOpen = () => Boolean(up);

/*
 * THE FLAG beside a rider's name, on a page of its own: every country as a
 * button, so a pad can pick one. It was the browser's own drop down, which a
 * pad walks past and cannot open. A letter goes to the first country with it.
 * Resolves to two letters, '' for none, or null for leaving it as it was.
 */
export async function pickFlag(now = '') {
  const { flags } = await import('../share/rides.js');
  return new Promise((resolve) => {
    const all = [['', 'No flag'], ...flags()];
    const grid = make('div', 'gl-flags');
    const cells = all.map(([code, name]) => {
      const b = press(name, () => done(code), code === now ? 'is-on' : '');
      if (code) {
        b.dataset.i18n = 'off';
      }
      b.tabIndex = -1;
      return b;
    });
    grid.append(...cells);
    let at = Math.max(0, all.findIndex(([code]) => code === now));
    let off = null;
    const done = (v) => {
      if (off) {
        off();
        off = null;
        resolve(v);
      }
    };
    const mark = (n) => {
      at = Math.max(0, Math.min(cells.length - 1, n));
      cells.forEach((b, i) => b.classList.toggle('is-at', i === at));
      cells[at].scrollIntoView({ block: 'nearest' });
    };
    const key = (code) => {
      const wide = cells.findIndex((b, i) => i && b.offsetTop > cells[0].offsetTop + 4);
      const step = {
        ArrowLeft: -1, ArrowRight: 1, ArrowUp: wide > 0 ? -wide : -1, ArrowDown: wide > 0 ? wide : 1,
      }[code];
      const letter = /^Key([A-Z])$/.exec(code);
      if (step) {
        mark(at + step);
      } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
        done(all[at][0]);
      } else if (code === 'Escape' || code === 'Backspace') {
        done(null);
      } else if (letter) {
        const n = all.findIndex(([, name], i) => i && name.normalize('NFD').toUpperCase().startsWith(letter[1]));
        if (n > 0) {
          mark(n);
        }
      } else {
        return false;
      }
      return true;
    };
    off = lay('Your flag', (page) => {
      const box = make('div', 'gs is-flags');
      const back = make('div', 'gs-acts');
      back.append(press('Back', () => done(null)));
      const title = make('h2', 'gs-title', 'Your flag');
      box.append(title, grid, back);
      page.append(box);
      openPadKeys(box, key);
    }, key, () => done(null));
    mark(at);
  });
}
