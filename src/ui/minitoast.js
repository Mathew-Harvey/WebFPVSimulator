/*
 * minitoast.js: the game's word that an achievement of the games on the
 * ground or of filming them was earned. A small ink panel at the top right,
 * one at a time, a few seconds each, under reduced motion without sliding.
 * Loaded by the keeper (src/share/minikeep.js) only when there is one to say,
 * and built after the frame the run ended in, so no flight is made to wait
 * for it.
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

import { tr } from '../i18n/i18n.js';
import { miniSvg } from './miniart.js';

const SHOW_MS = 4600;

const CSS = `
#mini-toasts { position: fixed; top: 92px; right: clamp(12px, 1.6vw, 28px); z-index: 70; pointer-events: none;
  display: flex; flex-direction: column; gap: 10px; font-family: var(--ui-font, system-ui, sans-serif); zoom: var(--ui-k, 1); }
.mini-toast { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 12px; align-items: center;
  width: min(360px, 80vw); padding: 10px 14px 10px 10px; background: #fffdf4; border: 4px solid #0b1116; box-shadow: 5px 5px 0 #0b1116;
  color: #0b1116; transform: translateX(26px) rotate(1.5deg); opacity: 0; transition: transform .28s cubic-bezier(.2,1.4,.4,1), opacity .2s ease; }
.mini-toast.show { transform: rotate(-.6deg); opacity: 1; }
.mini-toast .mt-icon { width: 56px; height: 56px; overflow: hidden; border: 3px solid #0b1116; }
.mini-toast .mt-icon svg { width: 100%; height: 100%; display: block; }
.mini-toast .mt-kicker { font: 900 italic 11px/1 var(--ui-font, system-ui, sans-serif); letter-spacing: .14em; text-transform: uppercase; color: #c2410c; }
.mini-toast .mt-name { margin-top: 3px; font: 900 italic 19px/1.1 var(--ui-font, system-ui, sans-serif); }
.mini-toast .mt-desc { margin-top: 2px; font: 700 13px/1.3 var(--ui-font, system-ui, sans-serif); color: #37414d; }
@media (prefers-reduced-motion: reduce) { .mini-toast { transition: opacity .2s ease; transform: none; } .mini-toast.show { transform: none; } }
/* A phone held upright: the results card starts 90 px down and the full panel
   lay over its headline, so it is a slim strip in the room above the card,
   left of Pause, with the name and no line under it. */
@media (max-width: 640px) and (orientation: portrait) {
  #mini-toasts { top: 46px; left: 8px; right: auto; }
  .mini-toast { grid-template-columns: 34px minmax(0, 1fr); gap: 8px; width: min(288px, calc(100vw - 96px)); padding: 2px 8px 2px 3px; border-width: 3px; box-shadow: 3px 3px 0 #0b1116; }
  .mini-toast .mt-icon { width: 30px; height: 30px; border-width: 2px; }
  .mini-toast .mt-desc { display: none; }
  .mini-toast .mt-kicker { font-size: 9px; }
  .mini-toast .mt-name { margin-top: 1px; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
}
/* In a small window or on a phone on its side the full panel lay over the
   standings and the pause menu, so there it is a narrow card in the strip to
   the right of them, with the picture and the name. */
@media (max-width: 1210px) and (orientation: landscape), (max-height: 480px) and (orientation: landscape) {
  #mini-toasts { right: 4px; top: 50px; }
  .mini-toast { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 5px; width: 124px; padding: 6px; border-width: 3px; box-shadow: 3px 3px 0 #0b1116; text-align: center; }
  .mini-toast .mt-icon { width: 46px; height: 46px; border-width: 2px; }
  .mini-toast :is(.mt-kicker, .mt-desc) { display: none; }
  .mini-toast .mt-name { margin: 0; font-size: 13px; overflow-wrap: anywhere; }
}
@media (max-height: 480px) and (orientation: landscape) {
  .mini-toast { width: 82px; padding: 4px; }
  .mini-toast .mt-name { font-size: 11px; }
}
/* and on the smallest, where the card starts higher, right at the top */
@media (max-width: 385px) and (max-height: 700px) and (orientation: portrait) { #mini-toasts { top: 2px; } }
`;

let host = null;
const queue = [];
let showing = false;

function ensureHost() {
  if (host) {
    return host;
  }
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  host = document.createElement('div');
  host.id = 'mini-toasts';
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  document.body.append(host);
  return host;
}

/* The first film anybody makes earns one or two of these as its round ends,
 * and what the round came to is on a card in the same corner: under that, or
 * it is ten seconds before there is a button to be seen. Upright on a phone it
 * is a strip above all that already. No wider than that card is, on a screen
 * where there is not a lot of room: what is said about a crash that ended the
 * round is in the middle of it, and this lay over the end of that. */
function under(at, box) {
  const card = document.querySelector('.df-note:not(.is-off)');
  const c = card && card.getBoundingClientRect();
  if (!c || !c.height || window.matchMedia('(max-width: 640px) and (orientation: portrait)').matches) {
    return '';
  }
  const k = Number(getComputedStyle(at).zoom) || 1;
  if (window.innerWidth > 1210 && window.innerWidth < 1500) {
    box.style.width = `${Math.round(c.width / k)}px`;
  }
  return `${Math.round((c.bottom + 14) / k)}px`;
}

function next() {
  if (showing || !queue.length) {
    return;
  }
  showing = true;
  put();
}

/* Not over the advice to somebody in the middle of a wave: "Get out now" was
 * under a picture of the barrel they were in. It is said with the wave's mark. */
function put() {
  if (document.querySelector('.surf-hud.is-busy')) {
    setTimeout(put, 250);
    return;
  }
  const a = queue.shift();
  const box = document.createElement('div');
  box.className = 'mini-toast';
  const icon = document.createElement('div');
  icon.className = 'mt-icon';
  icon.innerHTML = miniSvg(a, true);
  const words = document.createElement('div');
  const kicker = document.createElement('div');
  kicker.className = 'mt-kicker';
  kicker.textContent = tr('Achievement');
  const name = document.createElement('div');
  name.className = 'mt-name';
  name.textContent = tr(a.name);
  const desc = document.createElement('div');
  desc.className = 'mt-desc';
  desc.textContent = tr(a.desc);
  words.append(kicker, name, desc);
  box.append(icon, words);
  const at = ensureHost();
  at.append(box);
  /* two pictures on, for the card is put up by the picture after the one the
   * round ended in */
  requestAnimationFrame(() => requestAnimationFrame(() => {
    at.style.top = under(at, box);
    box.classList.add('show');
  }));
  setTimeout(() => {
    box.classList.remove('show');
    setTimeout(() => {
      box.remove();
      showing = false;
      next();
    }, 320);
  }, SHOW_MS);
}

export function showMiniToast(a) {
  if (!a || typeof document === 'undefined') {
    return;
  }
  queue.push(a);
  next();
}
