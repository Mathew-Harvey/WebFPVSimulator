/*
 * minipage.js: the Achievements page of the games on the ground and of
 * filming them: every one, earned or not, by game, with how far a counted
 * one has got and the day an earned one was. Paper and ink, as the track page
 * is. Opened from the track page's Achievements button; Esc or Back shuts it.
 *
 * On the web, an achievement that asks for a track the web keeps behind
 * Steam says so (steam: true in src/game/minilist.js): it can only be earned
 * in the Steam edition, and it is drawn quiet, not hidden, so a player sees
 * what is there.
 *
 * Fetched by the press that opens it. Nothing here runs in play.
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

import { tr, translating, trf } from '../i18n/i18n.js';

/* How many of how many. A template of its own: "{0} of {1}" is also how a
 * turn of so much about an axis is said, and in half the languages that
 * reads as one number run into the other. */
const count = (n, m) => (translating() ? trf('{0} of {1}, done', n, m) : `${n} of ${m}`);
import { MINI_GROUPS } from '../game/minilist.js';
import { keeper } from '../share/minikeep.js';
import { TRACKS_UNLOCKED } from '../steam/edition.js';
import { miniSvg } from './miniart.js';

const CSS = `
.mp-wrap { position: fixed; inset: 0; z-index: 80; display: grid; grid-template-rows: minmax(0, 1fr); place-items: center; padding: 16px; background: rgba(11,17,22,.72); font-family: var(--ui-font, system-ui, sans-serif); }
.mp-page { --i: var(--ink-line, #0b1116); display: grid; grid-template-rows: auto auto minmax(0, 1fr); width: min(1180px, 100%); height: min(860px, 100%); background: #fffdf4; border: 5px solid var(--i); box-shadow: 8px 8px 0 var(--i); color: var(--i); }
.mp-head { display: flex; align-items: end; gap: 14px; padding: 14px 20px 10px; border-bottom: 5px solid var(--i); background: var(--sakura, #f39ab8); }
.mp-title { margin: 0; flex: 1; font: 900 italic clamp(26px, 4vw, 46px)/1 var(--ui-font, system-ui, sans-serif); color: var(--cream, #fff6dc); -webkit-text-stroke: 7px var(--i); paint-order: stroke fill; text-shadow: 4px 5px 0 var(--i); }
.mp-count { padding: 6px 11px; font: 900 italic 18px/1 var(--ui-font, system-ui, sans-serif); background: var(--mint, #7fd3b4); border: 3px solid var(--i); transform: rotate(-2deg); }
.mp-back { min-height: 44px; padding: 8px 16px; font: 900 16px/1 var(--ui-font, system-ui, sans-serif); color: var(--i); background: #fff; border: 4px solid var(--i); box-shadow: 4px 4px 0 var(--i); cursor: pointer; }
.mp-tabs { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 20px; border-bottom: 3px solid var(--i); }
.mp-tab { min-height: 40px; padding: 6px 12px; font: 900 15px/1 var(--ui-font, system-ui, sans-serif); color: var(--i); background: #fff; border: 3px solid var(--i); cursor: pointer; }
.mp-tab.is-on { background: var(--amber, #ffb03a); box-shadow: 3px 3px 0 var(--i); }
.mp-list { overflow: auto; padding: 16px 20px 22px; display: grid; gap: 22px; align-content: start; }
.mp-group h3 { margin: 0 0 10px; font: 900 italic 24px/1 var(--ui-font, system-ui, sans-serif); }
.mp-group h3 small { margin-left: 10px; font: 800 14px/1 var(--ui-font, system-ui, sans-serif); color: #5a6470; }
.mp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.mp-card { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; align-items: center; padding: 9px 12px 9px 9px; background: #fff; border: 3px solid var(--i); }
.mp-card.is-got { background: #eafff3; box-shadow: 4px 4px 0 var(--i); }
.mp-card.is-steam { opacity: .72; }
.mp-icon { width: 64px; height: 64px; border: 3px solid var(--i); overflow: hidden; }
.mp-icon svg { display: block; width: 100%; height: 100%; }
.mp-name { font: 900 italic 17px/1.1 var(--ui-font, system-ui, sans-serif); }
.mp-desc { margin-top: 3px; font: 700 13px/1.3 var(--ui-font, system-ui, sans-serif); color: #37414d; }
.mp-note { margin-top: 5px; font: 800 12px/1.2 var(--ui-font, system-ui, sans-serif); color: #5a6470; }
.mp-card.is-got .mp-note { color: #11633a; }
.mp-bar { height: 8px; margin-top: 6px; background: #e6e2d2; border: 2px solid var(--i); }
.mp-bar > i { display: block; height: 100%; background: var(--mint, #7fd3b4); }
.mp-tab:focus, .mp-back:focus { outline: 5px solid var(--sakura, #f39ab8); outline-offset: 2px; }
@media (max-width: 700px) { .mp-grid { grid-template-columns: 1fr; } .mp-head { flex-wrap: wrap; } }
/* an upright phone: Back beside the title and smaller tabs, so more of the
   list is on the screen */
@media (max-width: 480px) { .mp-wrap { padding: 9px; } .mp-head { align-items: center; gap: 8px; padding: 10px 12px; } .mp-title { font-size: 25px; -webkit-text-stroke-width: 5px; } .mp-count { padding: 5px 8px; font-size: 14px; } .mp-back { padding: 6px 10px; font-size: 14px; } .mp-tabs { gap: 6px; padding: 8px 12px; } .mp-tab { padding: 5px 8px; font-size: 13.5px; } .mp-list { padding: 12px 12px 18px; } }
.mp-page { zoom: var(--ui-k, 1); }
@media (hover: hover) { .mp-back:hover, .mp-tab:not(.is-on):hover { background: var(--sakura, #f39ab8); } }
/* arrives as the track page does */
.mp-page { animation: mp-in .18s cubic-bezier(.2,1.4,.4,1); }
@keyframes mp-in { from { scale: .96; translate: 0 10px; } }
@media (prefers-reduced-motion: reduce) { .mp-page { animation: none; } }
`;

let up = null;

export const miniPageOpen = () => Boolean(up);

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

/* `group` is the game whose tab opens first ('' for all of them). */
export function openMiniPage({ group = '', onClose = null } = {}) {
  if (up) {
    return;
  }
  const keep = keeper();
  const list = keep.list();
  const counts = keep.counts();
  const style = el('style');
  style.textContent = CSS;
  const wrap = el('div', 'mp-wrap');
  const page = el('div', 'mp-page');
  page.setAttribute('role', 'dialog');
  page.setAttribute('aria-modal', 'true');
  page.setAttribute('aria-label', tr('Achievements'));
  const head = el('div', 'mp-head');
  const back = el('button', 'mp-back', tr('Back'));
  back.type = 'button';
  head.append(el('h2', 'mp-title', tr('Achievements')), el('div', 'mp-count', count(counts.got, counts.all)), back);
  const tabs = el('div', 'mp-tabs');
  tabs.setAttribute('role', 'tablist');
  const body = el('div', 'mp-list');
  page.append(head, tabs, body);
  wrap.append(page);

  let on = MINI_GROUPS.some(([g]) => g === group) ? group : '';
  const paint = () => {
    tabs.replaceChildren();
    for (const [g, label] of [['', 'All'], ...MINI_GROUPS]) {
      const b = el('button', `mp-tab${g === on ? ' is-on' : ''}`, tr(label));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(g === on));
      b.addEventListener('click', (e) => {
        on = g;
        paint();
        /* a key or a pad (no click count) stays on the tab it chose */
        if (!e.detail) {
          tabs.querySelector('.is-on').focus({ preventScroll: true });
        }
      });
      tabs.append(b);
    }
    body.replaceChildren();
    for (const [g, label] of MINI_GROUPS) {
      const rows = list.filter((a) => a.group === g);
      if ((on && on !== g) || !rows.length) {
        continue;
      }
      const sec = el('section', 'mp-group');
      /* and how far through this game, beside its name: the count at the
       * top is of all of them */
      const h = el('h3', '', tr(label));
      h.append(el('small', '', count(rows.filter((a) => a.got).length, rows.length)));
      sec.append(h);
      const grid = el('div', 'mp-grid');
      for (const a of rows) {
        /* only the Steam edition has the tracks these ask for */
        const steam = Boolean(a.steam) && !TRACKS_UNLOCKED && !a.got;
        const c = el('div', `mp-card${a.got ? ' is-got' : ''}${steam ? ' is-steam' : ''}`);
        const icon = el('div', 'mp-icon');
        icon.innerHTML = miniSvg(a, a.got);
        const words = el('div');
        words.append(el('div', 'mp-name', tr(a.name)), el('div', 'mp-desc', tr(a.desc)));
        if (a.value !== null && !a.got) {
          const bar = el('div', 'mp-bar');
          bar.append(el('i'));
          bar.firstChild.style.width = `${Math.round((100 * a.value) / a.max)}%`;
          words.append(bar, el('div', 'mp-note', count(a.value, a.max)));
        } else {
          words.append(el('div', 'mp-note', a.got ? trf('Earned {0}', a.day) : tr('Not yet')));
        }
        if (steam) {
          words.append(el('div', 'mp-note', tr('Steam edition only: it asks for tracks that are on Steam')));
        }
        c.append(icon, words);
        grid.append(c);
      }
      sec.append(grid);
      body.append(sec);
    }
  };
  paint();

  const close = () => {
    if (!up) {
      return;
    }
    window.removeEventListener('keydown', key, true);
    wrap.remove();
    style.remove();
    up = null;
    if (onClose) {
      onClose();
    }
  };
  /* On the window, in the capture phase, before anything, and every key
   * stops here: the page under this one takes Enter as drive and the arrows
   * as its own, and a pad's presses arrive as those keys. Left and right
   * walk Back and the tabs, up and down turn the pages. */
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key || '')) {
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    const stops = [back, ...tabs.children];
    const at = stops.indexOf(document.activeElement);
    const step = { ArrowLeft: -1, ArrowRight: 1, Tab: e.shiftKey ? -1 : 1 }[e.key];
    const turn = { ArrowUp: -0.6, ArrowDown: 0.6, PageUp: -0.9, PageDown: 0.9 }[e.key];
    if (e.key === 'Escape') {
      close();
    } else if (step) {
      stops[at < 0 ? 0 : (at + step + stops.length) % stops.length].focus({ preventScroll: true });
    } else if (turn) {
      body.scrollTop += turn * body.clientHeight;
    } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && at >= 0) {
      stops[at].click();
    }
  }
  back.addEventListener('click', close);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) {
      close();
    }
  });
  window.addEventListener('keydown', key, true);
  document.head.append(style);
  document.body.append(wrap);
  up = { close };
  back.focus({ preventScroll: true });
}
