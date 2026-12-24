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

import { tr, trf } from '../i18n/i18n.js';
import { MINI_GROUPS } from '../game/minilist.js';
import { keeper } from '../share/minikeep.js';
import { TRACKS_UNLOCKED } from '../steam/edition.js';
import { miniSvg } from './miniart.js';
import {
  closePadRow, holdPadRow, nextThatWay, openPadKeys,
} from './padkeys.js';

const CSS = `
.mp-wrap { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: 16px; background: rgba(11,17,22,.72); font-family: var(--ui-font, system-ui, sans-serif); }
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
  head.append(el('h2', 'mp-title', tr('Achievements')), el('div', 'mp-count', trf('{0} of {1}', counts.got, counts.all)), back);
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
      b.dataset.tab = g;
      b.addEventListener('click', () => {
        on = g;
        paint();
        body.scrollTop = 0;
        /* painted again: the light stays on the tab that was pressed */
        tabs.querySelector(`[data-tab="${g}"]`).focus({ preventScroll: true });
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
      sec.append(el('h3', '', tr(label)));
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
          words.append(bar, el('div', 'mp-note', trf('{0} of {1}', a.value, a.max)));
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
    closePadRow(page);
    holdPadRow(null);
    wrap.remove();
    style.remove();
    up = null;
    if (onClose) {
      onClose();
    }
  };
  /*
   * A key, or a pad's press as the key it stands for. All of them are this
   * page's while it is up: the track page under it hears keys on the document,
   * and an Enter on Back here started the game there. Left and right walk the
   * buttons, up and down turn the list once there is no button that way.
   */
  const WAY = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  };
  function press(k) {
    const all = [...page.querySelectorAll('button')];
    const at = all.includes(document.activeElement) ? document.activeElement : null;
    if (k === 'Escape' || k === 'Backspace') {
      close();
    } else if (k === 'Enter' || k === 'NumpadEnter' || k === ' ') {
      (at || back).click();
    } else if (k === 'Tab' || k === 'TabBack') {
      all[(all.indexOf(at) + (k === 'Tab' ? 1 : -1) + all.length) % all.length].focus();
    } else if (WAY[k]) {
      const step = k === 'ArrowDown' ? 1 : (k === 'ArrowUp' ? -1 : 0);
      if (step < 0 && body.scrollTop > 0) {
        body.scrollBy(0, -160);
        return;
      }
      const to = nextThatWay(all, at || back, WAY[k]);
      if (to) {
        to.focus({ preventScroll: true });
      } else if (step) {
        body.scrollBy(0, 160 * step);
      }
    }
  }
  /* on the window, in the capture phase, before anything */
  function key(e) {
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d|^Page|^Home$|^End$/.test(e.key || '')) {
      return;
    }
    e.preventDefault();
    if (!e.repeat || WAY[e.key]) {
      press(e.key === 'Tab' && e.shiftKey ? 'TabBack' : e.key);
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
  /* and the pad over a garage, which is not read as keys (pollPadRow) */
  holdPadRow(() => openPadKeys(page, press));
  back.focus({ preventScroll: true });
}
