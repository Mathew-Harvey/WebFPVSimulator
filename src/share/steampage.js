/*
 * steampage.js: "Browser or Steam?", one magazine page in the menus.
 *
 * The Steam edition went on sale on 2026-11-27. Until this page, every
 * Steam button threw a pilot straight at the store with no reason given.
 * The owner's plan of 2026-11-28 ("ensure we drive sales", then "The whole
 * list" on its card) puts the reason first: what the Steam edition adds to
 * the game a pilot is already flying, as ink panels, with the store's
 * button at the foot.
 *
 * WHAT IT MAY SAY. Only what the Steam build does today: it flies offline,
 * saves go to Steam Cloud, it has the PC to itself and can run with vsync
 * off, it hosts race nights on a LAN, it has an Ultra preset and a music
 * player, it flies in the same rooms as the browser, and it asks for
 * nothing after a flight, it is in nine languages besides English
 * (src/i18n/, in the Steam build only), and its hangar has ten quads. Achievements and the Steam times tables are a
 * later patch (the owner, 2026-11-28) and are not named here until they
 * are live. And it says, first, that everything a pilot can fly stays free
 * in the browser, because that is true and it is why they are here.
 *
 * COST. Nothing until it is opened: ui.js imports this module on the press,
 * and the two pictures are asked for when the page is built, not before.
 * It is a menu page. It is never opened from a flight, and nothing in it
 * runs in a frame.
 *
 * NEVER IN THE STEAM EDITION: openSteamPage answers null where
 * wishlistAllowed() is false, as every Steam button does.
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

import { wishlistAllowed } from '../steam/edition.js';
import { browserSteamLanguage, wishlistAnchor } from './patreon.js';
import { LANGUAGES } from '../i18n/i18n.js';
import { closePadRow, holdPadRow, openPadKeys } from '../ui/padkeys.js';

/* The panels, in the order they are read. A heading a pilot can take in at
 * a glance, then one plain sentence. */
export const STEAM_PANELS = [
  /* The four games on the ground are watched here and kept there (the owner,
   * 2026-12-22: "after watching it back, you should ge ta prompt to buy it o
   * steam to save your films and export them"). */
  ['Keep your films', 'Every ride, wave, drift and race is filmed. Save yours as a video, ready to share.'],
  ['Flies offline', 'No internet needed once it is installed. Fly at the field, on a plane, anywhere.'],
  ['Your career is safe', 'Your career, tunes and builds save to Steam Cloud and follow your account.'],
  ['Lower latency', 'It has the whole PC to itself: no other tabs, no extensions, and vsync off if you want it.'],
  ['From Ultra to Low', 'Ultra for a strong gaming PC, and Low and Medium tuned light for older ones. A music player too.'],
  ['Fly together', 'Steam and browser pilots share the same rooms. At the club, one PC hosts a race night on a LAN with no internet.'],
];

/* The strip under the panels (the owner, 2026-11-28: the languages are the
 * Steam edition's calling card). The names are LANGUAGES' own, in their
 * own scripts, so the strip is legible to exactly the people it is for. */
export const STEAM_LANGS_HEAD = 'In your language';
export const STEAM_LANGS_WORDS = 'English and nine more. It follows your Steam or Windows language, and Settings changes it.';

/* The hangar's strip (the owner, 2026-11-30: the Steam edition's quads are
 * the update's third calling card, beside the languages and the lighter
 * town). Ten quads, the eight the browser lacks named as the hangar names them, and
 * no number a pilot would read as a spec. */
export const STEAM_HANGAR_HEAD = 'The hangar: ten quads';
export const STEAM_HANGAR_WORDS = 'Eight more than you have here: a five inch freestyle, a big whoop, a toothpick, a tiny trainer, a three and a half inch, a dead cat, a six inch and a long range. Turn each one round before you take it up.';

export const STEAM_PAGE_TITLE = 'Browser or Steam?';
export const STEAM_PAGE_DECK = 'Everything you can fly is free in your browser, and it stays free. The Steam edition is the same game, made to own.';
export const STEAM_PAGE_FOOT = 'One payment. It backs the sim, and the Steam edition never asks again.';

/* Two pictures of the Steam edition, teasers for its hangar and its languages. */
const SHOTS = [
  ['hangar.jpg', 'The Steam edition\'s hangar: ten quads to pick from, the toothpick turned live in 3D beside its Speed, Punch, Float and Size'],
  ['languages.jpg', 'The Steam edition\'s title page in Japanese, Korean, Hindi and Russian'],
];

let open = null;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) {
    n.className = cls;
  }
  if (text) {
    n.textContent = text;
  }
  return n;
}

export function closeSteamPage() {
  if (!open) {
    return false;
  }
  const { page, onKey, back } = open;
  open = null;
  document.removeEventListener('keydown', onKey, true);
  closePadRow(page);
  holdPadRow(null);
  page.remove();
  if (back && typeof back.focus === 'function') {
    back.focus();
  }
  return true;
}

export function steamPageOpen() {
  return Boolean(open);
}

/*
 * Open the page. `from` is the button that opened it (a word from
 * STEAM_PLACES in patreon.js), and the store's button at the foot carries
 * it, so a press is counted against the place that brought the pilot here.
 * Returns the page, or null where it may not show.
 */
export function openSteamPage(from = 'about') {
  if (!wishlistAllowed() || !document.body) {
    return null;
  }
  if (open) {
    return open.page;
  }
  const page = el('div', 'steam-page');
  page.setAttribute('role', 'dialog');
  page.setAttribute('aria-modal', 'true');
  page.setAttribute('aria-label', STEAM_PAGE_TITLE);

  const sheet = el('div', 'steam-page-sheet');
  const close = el('button', 'steam-page-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', closeSteamPage);

  const head = el('div', 'steam-page-head');
  head.append(el('span', 'steam-page-kicker', 'Out now on Steam'), el('h2', 'steam-page-title', STEAM_PAGE_TITLE), el('p', 'steam-page-deck', STEAM_PAGE_DECK));

  const shots = el('div', 'steam-page-shots');
  for (const [file, alt] of SHOTS) {
    const img = el('img', 'steam-page-shot');
    img.alt = alt;
    img.width = 720;
    img.height = 405;
    img.decoding = 'async';
    img.src = new URL(`../../assets/steam/${file}`, import.meta.url).href;
    shots.append(img);
  }

  const grid = el('div', 'steam-page-grid');
  STEAM_PANELS.forEach(([name, words], i) => {
    const panel = el('div', 'steam-page-panel');
    panel.append(el('span', 'steam-page-no', String(i + 1).padStart(2, '0')), el('h3', 'steam-page-name', name), el('p', 'steam-page-words', words));
    grid.append(panel);
  });

  /* The languages, as one strip under the panels: each name in its own
   * script and its own system font, the visitor's own one inked. */
  const langs = el('div', 'steam-page-langs');
  const names = el('ul', 'steam-page-langs-list');
  const yours = browserSteamLanguage();
  for (const l of LANGUAGES) {
    if (l.code === 'en') {
      continue;
    }
    const li = el('li', l.code === yours ? 'is-yours' : '', l.name);
    li.lang = l.tag;
    if (l.font) {
      li.style.fontFamily = `var(--ui-font), ${l.font}`;
    }
    names.append(li);
  }
  langs.append(el('h3', 'steam-page-name', STEAM_LANGS_HEAD), names, el('p', 'steam-page-words', STEAM_LANGS_WORDS));

  const hangar = el('div', 'steam-page-langs steam-page-hangar');
  hangar.append(el('h3', 'steam-page-name', STEAM_HANGAR_HEAD), el('p', 'steam-page-words', STEAM_HANGAR_WORDS));

  const foot = el('div', 'steam-page-foot');
  const buy = wishlistAnchor(from, 'steam-page-buy');
  const stay = el('button', 'steam-page-stay', 'Keep flying free');
  stay.type = 'button';
  stay.addEventListener('click', closeSteamPage);
  foot.append(el('p', 'steam-page-note', STEAM_PAGE_FOOT), buy, stay);

  sheet.append(close, head, shots, grid, langs, hangar, foot);
  page.append(sheet);
  /* A press on the dark round the sheet closes it, as it does a dialog. */
  page.addEventListener('click', (e) => {
    if (e.target === page) {
      closeSteamPage();
    }
  });

  /* While the page is up it owns the keyboard: Escape closes it, Tab stays
   * inside it, and no key reaches the menu underneath, which would
   * otherwise step its cursor behind the page. */
  const onKey = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSteamPage();
      return;
    }
    if (e.key === 'Tab') {
      const stops = [close, buy, stay];
      const at = stops.indexOf(document.activeElement);
      e.preventDefault();
      stops[(at + (e.shiftKey ? stops.length - 1 : 1) + stops.length) % stops.length].focus();
    }
  };
  document.addEventListener('keydown', onKey, true);

  open = { page, onKey, back: document.activeElement };
  document.body.append(page);
  buy.focus();
  /* A pad walks its three, the cross, the store's button and Keep flying
   * free, and A presses the one it is on: A did nothing here, and the D-pad
   * walked the menu behind the page (src/ui/ui.js pollPad asks for this
   * row while the page is up). */
  const stops = [close, buy, stay];
  holdPadRow(() => openPadKeys(page, (code) => {
    const at = stops.indexOf(document.activeElement);
    if (code === 'Escape') {
      closeSteamPage();
    } else if (code === 'Enter') {
      (stops[at] || buy).click();
    } else {
      const d = code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : 1;
      stops[(at + d + stops.length) % stops.length].focus();
    }
    return true;
  }));
  return page;
}
