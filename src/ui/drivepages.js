/*
 * drivepages.js: the way in to the drift game from the Mini games page: which
 * road, and who with. It is a page of the same magazine as the others
 * (dogfightpages.js), fetched when it is first asked for.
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

import { onRing } from '../maps/registry.js';
import {
  btn, el, page, show,
} from './dogfightpages.js';
import { nextThatWay } from './padkeys.js';

/* The circuit the drift cars were last on, which is the one that card is of:
 * the others are a row of the set up page there. */
function ring() {
  try {
    const v = JSON.parse(globalThis.localStorage.getItem('webfpv.drive.prefs.v1') || '{}').ring;
    return onRing(v) ? v : 'gtring';
  } catch (e) {
    return 'gtring';
  }
}

/* The roads with drift cars on them, each with the map's own picture; the one
 * with no map to its name is the circuits, which the race cars share. A map
 * a pilot built with drift cars on it has the same way in from its pause. */
const ROADS = [
  {
    map: 'drift', name: 'Drift Matsuri', line: 'Wide and fast, under the cherry trees. Start here.', art: 'assets/gate/road-drift.jpg', bends: 'Easy',
  },
  {
    map: 'dock', name: 'Kamome Wharf', line: 'Long slides between the containers, right by the water.', art: 'assets/gate/road-dock.jpg', bends: 'Medium',
  },
  {
    map: 'ekimae', name: 'Ekimae Drift', line: 'City streets with the walls close on both sides.', art: 'assets/gate/road-ekimae.jpg', bends: 'Hard',
  },
  {
    map: '', name: 'Race circuits', line: 'Five of them. Take their best bends, or slide the whole lap.', art: 'assets/gate/road-ring.jpg', bends: 'Fast',
  },
];
const SKILLS = ['Rookie', 'Pro', 'Legend'];

const CSS = `
.dp-roads { padding: 26px 26px 30px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); min-height: 0; overflow: auto; gap: 16px; }
.dp-road { position: relative; display: flex; flex-direction: column; justify-content: flex-start; padding: 0; text-align: left; background: var(--cream, #fff6e0); color: #1d1a2b; border: 5px solid #1d1a2b; box-shadow: 6px 6px 0 #1d1a2b; cursor: pointer; transform: rotate(-.6deg); font: inherit; }
.dp-road:nth-child(2) { transform: rotate(.5deg); }
.dp-road.is-at { outline: 6px solid var(--sakura, #f39ab8); outline-offset: 1px; transform: rotate(0) scale(1.02); }
.dp-pic { flex: none; align-self: stretch; height: clamp(96px, 23vh, 190px); background-size: cover; background-position: 50% 60%; border-bottom: 5px solid #1d1a2b; }
.dp-road b { display: block; margin: 10px 12px 2px; font: 900 italic 25px/1.05 var(--ui-font); }
.dp-road p { margin: 0 12px 10px; font: 800 14px/1.4 var(--ui-font); }
.dp-road em { position: absolute; left: -9px; top: 12px; padding: 5px 11px; background: var(--mint, #7fd3b4); border: 4px solid #1d1a2b; font: 900 italic 14px/1 var(--ui-font); transform: rotate(-5deg); }
.dp-road i { position: absolute; right: -8px; top: -12px; min-width: 40px; padding: 7px 9px; text-align: center; background: var(--amber, #ffb03a); border: 4px solid #1d1a2b; font: 900 italic 23px/1 var(--ui-font); transform: rotate(6deg); }
.dp-road small { display: block; margin: 0 12px 12px; font: 900 12px/1.3 var(--ui-font); color: #7b3156; }
@media (max-width: 1000px) { .dp-roads + .qp-caption { flex-wrap: wrap; } }
@media (max-width: 820px), (max-height: 480px) {
  .dp-roads { grid-template-columns: minmax(0, 1fr); grid-auto-rows: max-content; gap: 10px; }
  .dp-road { min-height: 92px; }
  .dp-pic { position: absolute; left: 0; top: 0; bottom: 0; width: 34%; height: auto; border-bottom: 0; border-right: 5px solid #1d1a2b; }
  .dp-road b, .dp-road p, .dp-road small { margin-left: 38%; }
  .dp-road i { top: auto; right: auto; left: calc(34% - 60px); bottom: -7px; font-size: 19px; }
}
@media (min-width: 640px) and (max-height: 480px) {
  .dp-roads { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 14px 20px 16px; }
  .dp-road b { margin-top: 6px; font-size: 20px; }
  .dp-road p { margin-bottom: 6px; font-size: 12px; line-height: 1.25; }
  .dp-road small { margin-bottom: 7px; }
}
`;

/* What has been done on a road, from the browser's own store: with the help
 * and without it are kept apart (src/game/drift/drive.js), and a card has room
 * for the better of the two. */
export function driveBest(map) {
  let best = null;
  for (const list of [map, `${map}.assist`]) {
    try {
      const v = JSON.parse(globalThis.localStorage.getItem(`webfpv.drive.best.v1.${list}`) || 'null');
      if (v && typeof v === 'object') {
        const beat = Math.max(...[v.beat, best && best.beat, -1].filter(Number.isFinite));
        best = { ...(best && !((v.total || 0) > (best.total || 0)) ? best : v), beat };
      }
    } catch (e) {
      /* no storage, or not a best: nothing to show */
    }
  }
  return best;
}

/* The best of everything done on the circuits, a stretch at a time. */
function ringBest() {
  const all = { beat: -1 };
  try {
    const st = globalThis.localStorage;
    for (let i = 0; i < st.length; i += 1) {
      const m = /^webfpv\.drive\.best\.v1\.((\w+):\w+)(\.assist)?$/.exec(st.key(i));
      const b = m && onRing(m[2]) ? driveBest(m[1]) : null;
      if (b) {
        all.beat = Math.max(all.beat, Number.isFinite(b.beat) ? b.beat : -1);
        if (b.total > (all.total || 0)) {
          all.total = b.total;
          all.grade = b.grade;
        }
      }
    }
  } catch (e) {
    /* no store: nothing done */
  }
  return all;
}

/* Resolves { map, how: 'solo' | 'friends' | 'film', wheels }, or null for
 * Back. */
export function askDrive(ui, kit, { rooms = true } = {}) {
  return new Promise((resolve) => {
    if (!document.getElementById('dp-css')) {
      const s = el('style');
      s.id = 'dp-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    const p = page(ui, 'Sideways', 'Pick', 'your road', 'Sideways: pick a road to drift');
    const body = el('div', 'dp-roads');
    let at = 0;
    /* down on the buttons under the roads, and not on a road */
    let under = false;
    const cards = ROADS.map((r, i) => {
      const c = el('button', 'dp-road');
      c.type = 'button';
      const pic = el('div', 'dp-pic');
      pic.style.backgroundImage = `url("${r.art}")`;
      c.append(pic, el('em', null, r.bends), el('b', null, r.name), el('p', null, r.line));
      const best = r.map ? driveBest(r.map) : ringBest();
      if (best && best.grade) {
        c.append(el('i', null, best.grade));
      }
      if (best && (best.total || best.beat >= 0)) {
        c.append(el('small', null, [best.total ? `Best run ${best.total}` : '', best.beat >= 0 ? `${SKILLS[best.beat]} beaten` : ''].filter(Boolean).join(', ')));
      }
      c.addEventListener('focus', () => {
        under = false;
        pick(i);
      });
      c.addEventListener('click', () => {
        pick(i);
        go('solo');
      });
      body.append(c);
      return c;
    });
    const pick = (i) => {
      at = i;
      cards.forEach((c, k) => c.classList.toggle('is-at', k === at));
      /* what a quad films on a circuit is the race, and it is asked for on
       * the race cars' own card */
      film.hidden = !ROADS[at].map;
    };
    const go = (how) => close({ map: ROADS[at].map || ring(), how, wheels: ROADS[at].map ? '' : 'drift' });
    const drive = btn('qp-btn qp-fly', 'Drive');
    const friends = btn('qp-btn', 'Drive with friends');
    const film = btn('qp-btn', 'Film from a quad');
    const back = btn('qp-btn', 'Back');
    const keys = el('span', 'qp-keys');
    keys.innerHTML = '<kbd>\u2190</kbd> <kbd>\u2192</kbd> pick \u00b7 <kbd>Enter</kbd> drive \u00b7 <kbd>Esc</kbd> back';
    p.caption.append(drive, ...(rooms ? [friends] : []), film, back, keys);
    const close = show(ui, kit, p, body, (e) => {
      const low = [drive, friends, film, back].filter((b) => b.isConnected && !b.hidden);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        /* down the roads, then on to the buttons under them, and up again */
        const down = e.key === 'ArrowDown';
        const to = under ? cards[at] : nextThatWay(cards, cards[at], down ? 'down' : 'up');
        if (down && (under || !to)) {
          if (!under) {
            under = true;
            drive.focus();
          }
        } else if (to) {
          to.focus();
        }
        return true;
      }
      if (under && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        low[Math.max(0, Math.min(low.length - 1, low.indexOf(document.activeElement) + (e.key === 'ArrowRight' ? 1 : -1)))].focus();
        return true;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        pick((at + (e.key === 'ArrowRight' ? 1 : ROADS.length - 1)) % ROADS.length);
        cards[at].focus();
        return true;
      }
      if (e.key === 'Escape') {
        close(null);
        return true;
      }
      return false;
    }, resolve);
    drive.addEventListener('click', () => go('solo'));
    friends.addEventListener('click', () => go('friends'));
    film.addEventListener('click', () => go('film'));
    back.addEventListener('click', () => close(null));
    pick(0);
    drive.focus();
  });
}
