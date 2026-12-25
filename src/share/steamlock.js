/*
 * steamlock.js: the tracks the web leaves to the Steam edition, asked in one
 * place, and the one page that says so.
 *
 * The owner, 2026-12-23: "ensure the car racing games have at least 8
 * famouse tracks to try, with all but one locked behind steam same for bikes
 * and surf spots". Which one is free is FREE in src/maps/tracks.js. Every
 * picker, garage and room asks `locked`, and what a press on a locked one
 * opens is `offer`, so the four games say the same thing the same way.
 *
 * WHAT IS NEVER LOCKED: flying a map that was free to fly before (the wharf
 * and the station are locked to the drift cars and not to a quad), a map or a
 * track a player made, and anything at all in the Steam edition.
 *
 * THE LOCK IS NOT HERE for a map of its own. The registry takes those out of
 * the web's list before anything has read it, so no way in that this file has
 * not heard of can fetch one. This is the words and the manners.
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

import { ALL_MAPS, lockedMap, mapById } from '../maps/registry.js';
import { FREE, TRACKS } from '../maps/tracks.js';
import { TRACKS_UNLOCKED, wishlistAllowed } from '../steam/edition.js';
import { closePadRow, holdPadRow, openPadRow, pageShell } from '../ui/padkeys.js';
import { STEAM_LABEL, openWishlist } from './patreon.js';

const rowOf = (game, track) => (TRACKS[game] || []).find((t) => t.id === track || t.map === track) || null;

/* May this copy play `game` on `track`? A stretch of a circuit ('gtring:2')
 * is asked about as its circuit. A name in no list is a player's own. */
export function locked(game, track) {
  if (TRACKS_UNLOCKED) {
    return false;
  }
  const id = String(track || '').split(':')[0];
  if (id === FREE[game]) {
    return false;
  }
  return Boolean(rowOf(game, id)) || Boolean(lockedMap(id)) || (game === 'drift' && Boolean(rowOf('car', id)));
}

/* Every track of a game this copy can name, the locked ones among them. The
 * Steam edition leaves out one its content profile keeps back. */
export function tracksOf(game) {
  return (TRACKS[game] || []).filter((t) => mapById(t.map).id === t.map || lockedMap(t.map));
}

/* The game a locked map is, and its track there: what a link or a room that
 * names one is told. Null for any other map. */
export function lockedPlace(map) {
  if (!lockedMap(map)) {
    return null;
  }
  for (const game of Object.keys(TRACKS)) {
    const t = rowOf(game, map);
    if (t) {
      return { game, track: t };
    }
  }
  return { game: '', track: { id: map, map, name: (ALL_MAPS.find((m) => m.id === map) || {}).name || '', line: '' } };
}

export const artOf = (t) => new URL(`../../${t.art || `assets/thumbs/${t.map}.jpg`}`, import.meta.url).href;

const WORDS = {
  car: ['track', 'tracks', 'Race'],
  drift: ['track', 'tracks', 'Drive'],
  bike: ['track', 'tracks', 'Ride'],
  surf: ['wave', 'waves', 'Surf'],
};

const CSS = `
.sl { position: fixed; inset: 0; z-index: 2147482000; display: grid; place-items: center; padding: 16px; background: rgba(20,18,31,.78); --i: #1d1a2b; }
.sl-box { animation: sl-in .18s cubic-bezier(.2, 1.2, .4, 1); box-sizing: border-box; width: min(780px, 100%, calc((100vh - 250px) * 1.78)); min-width: min(100%, 440px); max-height: 100%; overflow: auto; color: var(--i); background: var(--cream, #fff6e0); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); zoom: var(--ui-k, 1); }
.sl-pic { position: relative; aspect-ratio: 16 / 9; background: #2b2740 center / cover; border-bottom: 5px solid var(--i); overflow: hidden; }
.sl-pic video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .25s; }
.sl-pic video.is-on { opacity: 1; }
.sl-tag, .sl-slip { display: inline-block; padding: 6px 11px; color: #fff; background: #1b2838; border: 3px solid var(--i, #1d1a2b); font: 900 italic 14px/1 var(--ui-font); white-space: nowrap; }
.sl-tag { position: absolute; z-index: 1; left: 14px; top: 14px; transform: rotate(-4deg); font-size: 17px; }
.sl-say { display: grid; grid-template-columns: minmax(0, 1fr) minmax(210px, auto); gap: 6px 26px; align-items: center; padding: 18px 22px 22px; }
.sl-say h2 { margin: 0; font: 900 italic 36px/1 var(--ui-font); }
.sl-say p { margin: 9px 0 0; font: 800 16px/1.4 var(--ui-font); }
.sl-row { display: grid; gap: 10px; }
.sl-row button { cursor: pointer; padding: 11px 14px; font: 900 italic 16px/1.1 var(--ui-font); color: var(--i); background: #fff; border: 4px solid var(--i); border-radius: 0; box-shadow: 4px 4px 0 var(--i); }
.sl-row .is-go { background: var(--amber, #ffb03a); font-size: 20px; }
.sl-row button.is-pad, .sl-row button:focus-visible { outline: 5px solid var(--sakura, #f39ab8); outline-offset: 1px; }
@media (max-width: 620px) { .sl-box { width: 100%; } .sl-say { grid-template-columns: minmax(0, 1fr); } .sl-row { margin-top: 12px; } }
@media (max-height: 480px) and (min-width: 560px) {
  .sl-box { width: min(860px, 100%); display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: center; }
  .sl-pic { border-bottom: 0; border-right: 5px solid var(--i); align-self: stretch; aspect-ratio: auto; min-height: 200px; }
  .sl-say { grid-template-columns: minmax(0, 1fr); padding: 12px 16px 14px; } .sl-say h2 { font-size: 26px; } .sl-say p { margin-top: 5px; font-size: 14px; } .sl-row { gap: 8px; margin-top: 8px; } .sl-row button { padding: 8px 12px; font-size: 15px; }
}
@keyframes sl-in { from { opacity: 0; transform: translateY(10px) scale(.94); } }
@media (prefers-reduced-motion: reduce) { .sl-pic video { transition: none; } .sl-box { animation: none; } }
`;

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

/*
 * THE TEASER: eight silent seconds of the track being raced, ridden or
 * surfed, in the offer's own frame (the owner, 2026-12-23: "our extra tracks
 * when we select them on web shows a teaser video and prompts people to get
 * the track on the steam game"). assets/teasers/<id>.mp4, made by
 * scripts/teaser.js. Nothing of one is asked for until its track is picked,
 * and the picture the card had stands there until the first frame does, and
 * for good where there is no video to be had. A visitor who saves data or
 * asked for less movement starts it themselves.
 */
function teaser(t) {
  const v = document.createElement('video');
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  v.disablePictureInPicture = true;
  v.setAttribute('aria-hidden', 'true');
  v.addEventListener('playing', () => v.classList.add('is-on'), { once: true });
  v.addEventListener('error', () => { if (v.getAttribute('src')) { v.remove(); } }, { once: true });
  let calm = false;
  try {
    calm = Boolean((navigator.connection && navigator.connection.saveData) || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {
    /* Neither is known here: it plays. */
  }
  v.preload = calm ? 'none' : 'auto';
  v.controls = calm;
  v.classList.toggle('is-on', calm);
  v.poster = calm ? artOf(t) : '';
  v.src = new URL(`../../assets/teasers/${t.id}.mp4`, import.meta.url).href;
  if (!calm) {
    const p = v.play();
    if (p && p.catch) {
      p.catch(() => {});
    }
  }
  return v;
}

function css() {
  if (!document.getElementById('steamlock-css')) {
    const s = el('style');
    s.id = 'steamlock-css';
    s.textContent = CSS;
    document.head.append(s);
  }
}

/* The mark on a locked card. */
export function slip() {
  css();
  return el('span', 'sl-slip', 'On Steam');
}

/* The words on the yellow button of a page that stands on a locked track. */
export const LOCKED_GO = STEAM_LABEL;

let up = null;
export const offerOpen = () => Boolean(up);

/*
 * THE OFFER. `game` and `track` as `locked` takes them; `free` false where
 * the free track cannot be gone to from here (in a room). Resolves 'free'
 * when the player asks for the free one, and '' for Back. Going to the store
 * leaves the page up: it opens in a tab beside the game.
 */
export function offer({ game, track, free = true } = {}) {
  const id = String(track || '').split(':')[0];
  const t = rowOf(game, id) || rowOf('car', id) || (lockedPlace(id) || {}).track;
  if (up || !t || !wishlistAllowed() || !document.body) {
    return Promise.resolve('');
  }
  css();
  return new Promise((resolve) => {
    const words = WORDS[game] || WORDS.bike;
    const all = tracksOf(game);
    const own = rowOf(game, FREE[game]);
    const page = el('div', 'sl');
    page.setAttribute('role', 'dialog');
    page.setAttribute('aria-modal', 'true');
    page.setAttribute('aria-label', `${t.name} is on Steam`);
    const box = el('div', 'sl-box');
    const pic = el('div', 'sl-pic');
    /* The drift cars asked for on a race circuit: the circuit may be one this
     * player has just been round, so what is said to be on Steam is the car
     * on it. The one that is free to race has no teaser to ask for. */
    const lent = game === 'drift' && !rowOf('drift', id) && Boolean(rowOf('car', id));
    pic.style.backgroundImage = `url("${artOf(lent ? { art: 'assets/gate/road-ring.jpg' } : t)}")`;
    const film = lent && id === FREE.car ? null : teaser(t);
    pic.append(...(film ? [film] : []), el('span', 'sl-tag', 'On Steam'));
    const say = el('div', 'sl-say');
    const tell = el('div');
    const row = el('div', 'sl-row');
    const was = document.activeElement;
    let shut = false;
    const close = (v) => {
      if (shut) {
        return;
      }
      shut = true;
      up = null;
      window.removeEventListener('keydown', onKey, true);
      closePadRow(row);
      holdPadRow(null);
      /* let go of what is still on its way */
      if (film) {
        film.pause();
        film.removeAttribute('src');
        film.load();
      }
      page.remove();
      if (was && was.isConnected && typeof was.focus === 'function') {
        was.focus({ preventScroll: true });
      }
      resolve(v);
    };
    const put = (cls, text, press) => {
      const b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('click', press);
      row.append(b);
      return b;
    };
    /* It clicks as the other pages of the games do. */
    const go = put('is-go', STEAM_LABEL, () => { pageShell.sound('select'); openWishlist('track'); });
    if (free && own) {
      put('', `${words[2]} ${own.name}`, () => { pageShell.sound('select'); close('free'); });
    }
    const out = () => { pageShell.sound('back'); close(''); };
    put('', 'Back', out);
    tell.append(el('h2', '', lent ? 'Drift the circuits' : t.name), el('p', '', lent ? 'Slide a drift car round the race circuits, bend by bend or the whole lap.' : t.line));
    if (all.length > 2) {
      tell.append(el('p', '', `Get webFPV on Steam and all ${all.length} ${words[1]} are yours.`));
    } else {
      tell.append(el('p', '', `This ${words[0]} is in webFPV on Steam.`));
    }
    say.append(tell, row);
    box.append(pic, say);
    page.append(box);
    page.addEventListener('pointerdown', (e) => {
      if (e.target === page) {
        out();
      }
    });
    /* It owns the keyboard while it is up, before anything under it hears:
     * a garage and a flight both listen on the document. */
    function onKey(e) {
      e.stopImmediatePropagation();
      const keys = [...row.children];
      const at = keys.indexOf(document.activeElement);
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key] || (e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0);
      if (step) {
        e.preventDefault();
        keys[(at + step + keys.length) % keys.length].focus();
        pageShell.sound('move');
      } else if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        out();
      } else if ((e.key === 'Enter' || e.key === ' ') && at < 0) {
        e.preventDefault();
        go.focus();
      }
    }
    window.addEventListener('keydown', onKey, true);
    up = page;
    document.body.append(page);
    /* The pad is read for this page alone: the row under it, a garage's or a
     * result's, is held and given back as it was. */
    holdPadRow(() => openPadRow(row, { first: go, back: () => close(''), onto: (b) => b.focus({ preventScroll: true }) }));
    go.focus({ preventScroll: true });
  });
}
