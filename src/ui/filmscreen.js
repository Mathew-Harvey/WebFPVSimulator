/*
 * filmscreen.js: the screen a film is watched on, over the live world: the
 * two black bars, the name lettered in at the start, the credit of whoever
 * holds the camera, the strip along the bottom, and what comes up at the
 * end. src/game/reel.js puts the take of a pilot who filmed behind it and
 * src/game/ride.js the run of a rider who was filmed.
 *
 * THERE IS NO VIDEO IN HERE, and on the web that is the protection the owner
 * asked for (2026-12-22, "on web we should protectr the film so a user can't
 * easily download it"): a film is the moves of a camera and of the riders,
 * kept in this page's memory and drawn again by the game, so there is no
 * file, no address and no element to save. The screen lies over the canvas
 * and takes the right click, the web's name is on the picture, and the one
 * thing that can make a video of it, src/share/filmsave.js, is not fetched
 * unless this is the Steam edition. There the film goes into the player's own
 * Videos folder and the screen says where, with a button that opens it.
 *
 * A PAD WORKS IT TOO: A plays and pauses, B closes, left and right wind, X
 * saves on Steam and Y changes the camera, each printed on its button while a
 * pad is in hand. The keys are said in a line at the top, as every page's are.
 *
 * AT THE END ONE BUTTON IS LIT and it is the one that Enter, Space and A
 * press: the arrows, Tab and the D-pad move it. The card used to light the
 * Steam button and play the film again.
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

import { STEAM_EDITION, wishlistAllowed } from '../steam/edition.js';
import { openWishlist, STEAM_LABEL } from '../share/patreon.js';
import {
  PadPresses, padFaces, pageLeft, pageShell, walkRow, walkWay,
} from './padkeys.js';
import { tr } from '../i18n/i18n.js';

const CSS = `
.fs { --i: #14121f; --bar: max(10.5vh, 58px); --low: var(--bar); position: fixed; pointer-events: auto; inset: 0; z-index: 40; overflow: hidden; color: #fff6e0; font-family: var(--ui-font); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; }
.fs-bar { position: absolute; left: 0; right: 0; height: var(--bar); background: #0b0a12; transition: transform .5s cubic-bezier(.2,.9,.2,1); }
.fs-bar.is-top { top: 0; transform: translateY(-100%); } .fs-bar.is-low { bottom: 0; height: var(--low); transform: translateY(100%); }
.fs.is-in .fs-bar { transform: none; }
.fs-head { position: absolute; left: max(3.4vw, env(safe-area-inset-left)); right: max(3.4vw, env(safe-area-inset-right)); top: 0; height: var(--bar); display: flex; align-items: center; gap: 16px; }
.fs-kick { font: 900 italic 15px/1 var(--ui-font); letter-spacing: .05em; padding: 7px 11px; color: #fff6e0; background: #e8433f; transform: skewX(-8deg); white-space: nowrap; }
.fs-name { font: 900 italic 20px/1.1 var(--ui-font); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fs-x { margin-left: auto; flex: none; }
.fs-keys { margin-left: auto; font: 800 13px/1.2 var(--ui-font); white-space: nowrap; opacity: .82; } .fs-keys:not(:empty) + .fs-x { margin-left: 0; }
.fs button { min-height: 44px; font: 900 14px/1 var(--ui-font); color: var(--i); background: #fff6e0; border: 3px solid var(--i); padding: 10px 14px; cursor: pointer; }
.fs button:hover, .fs button:focus-visible { background: var(--sakura); outline: none; }
.fs-foot { position: absolute; left: max(3.4vw, env(safe-area-inset-left)); right: max(3.4vw, env(safe-area-inset-right)); bottom: 0; height: var(--low); display: flex; align-items: center; gap: 14px; transition: opacity .25s; }
.fs-foot .fs-play { min-width: 84px; }
.fs-time { font: 800 14px/1 var(--ui-font); font-variant-numeric: tabular-nums; white-space: nowrap; }
.fs-cam { margin-right: -6px; font: 900 11px/1 var(--ui-font); letter-spacing: .12em; text-transform: uppercase; color: #fff6e0; opacity: .7; white-space: nowrap; }
.fs-strip { position: relative; flex: 1; height: 34px; cursor: pointer; touch-action: none; }
.fs-strip::before { content: ''; position: absolute; left: 0; right: 0; top: 13px; height: 8px; background: #fff6e044; }
.fs-strip i { position: absolute; left: 0; top: 13px; height: 8px; width: 100%; background: var(--amber); transform-origin: 0 50%; transform: scaleX(0); }
.fs-strip u { position: absolute; top: 9px; width: 3px; height: 16px; background: #fff6e0; }
.fs-strip b { position: absolute; left: 0; top: 7px; width: 14px; height: 20px; margin-left: -7px; background: #fff6e0; border: 3px solid var(--i); }
.fs-by { position: absolute; right: max(3.4vw, env(safe-area-inset-right)); bottom: calc(var(--low) + 18px); font: 900 italic 20px/1.2 var(--ui-font); -webkit-text-stroke: 6px var(--i); paint-order: stroke fill; }
.fs-mark { position: absolute; left: max(3.4vw, env(safe-area-inset-left)); bottom: calc(var(--low) + 18px); font: 900 italic 17px/1 var(--ui-font); opacity: .8; -webkit-text-stroke: 5px var(--i); paint-order: stroke fill; }
.fs-mark span { display: block; margin-top: 7px; font-size: 13px; }
/* the last card says it, and on a phone lay across it */
.fs-end:not([hidden]) ~ .fs-mark { visibility: hidden; }
.fs button.is-pad { background: var(--sakura); outline: 4px solid var(--sakura); } .fs-row button.is-go.is-pad { background: var(--amber); }
.fs button kbd { display: inline-block; min-width: 1.5em; margin-right: 8px; padding: 2px 0; font: 900 12px/1.2 var(--ui-font); text-align: center; color: #fff6e0; background: var(--i); border-radius: 1em; }
.fs-saving { position: absolute; left: 50%; bottom: calc(var(--low) + 18px); width: min(420px, 80vw); margin-left: calc(max(-210px, -40vw)); font: 900 italic 18px/1.2 var(--ui-font); text-align: center; -webkit-text-stroke: 6px var(--i); paint-order: stroke fill; }
.fs-saving i { display: block; height: 10px; margin-top: 10px; background: #14121fcc; border: 3px solid var(--i); }
.fs-saving i::before { content: ''; display: block; height: 100%; width: 100%; background: var(--amber); transform-origin: 0 50%; transform: scaleX(var(--u, 0)); }
.fs-where { overflow-wrap: anywhere; font-size: 14px !important; opacity: .8; }
.fs-title { position: absolute; left: 0; right: 0; top: 50%; text-align: center; pointer-events: none; transform: translateY(-50%) rotate(-3deg) scale(.9); opacity: 0; transition: opacity .3s, transform .3s cubic-bezier(.2,1.6,.4,1); }
.fs-title.is-on { opacity: 1; transform: translateY(-50%) rotate(-3deg); }
.fs-title b { display: block; font: 900 italic clamp(44px, 8vw, 124px)/.95 var(--ui-font); -webkit-text-stroke: 16px var(--i); paint-order: stroke fill; text-shadow: 8px 8px 0 var(--i); }
.fs-title span { display: inline-block; margin-top: 14px; padding: 8px 14px; background: var(--i); font: 900 italic 18px/1.1 var(--ui-font); }
.fs-end { box-sizing: border-box; position: absolute; left: 50%; top: 50%; width: min(620px, calc(100vw - 36px)); max-height: 86vh; overflow: auto; transform: translate(-50%, -50%) rotate(-1deg); padding: 24px 28px; color: var(--i); background: var(--cream); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); }
.fs-end[hidden], .fs [hidden] { display: none; }
/* the card lands, as the results sheet does (its own transform is the start
 * point: a scale of its own would slide it in from a corner) */
.fs-end { animation: fs-in .2s cubic-bezier(.2,1.4,.4,1); }
@keyframes fs-in { from { transform: translate(-50%, -50%) rotate(-1deg) scale(.92); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .fs-end { animation: none; } }
.fs-end h2 { margin: 0 0 4px; font: 900 italic 42px/1 var(--ui-font); }
.fs-end p { margin: 8px 0 0; font: 800 16px/1.45 var(--ui-font); }
.fs-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.fs-row button { padding: 13px 18px; font-size: 16px; box-shadow: 4px 4px 0 var(--i); }
.fs-row .is-go { background: var(--amber); }
.fs-steam { margin-top: 18px; order: 2; padding: 14px 16px 16px; background: #fff; border: 4px solid var(--i); }
.fs-steam b { display: block; font: 900 italic 23px/1.1 var(--ui-font); }
.fs-rec :is(.fs-foot, .fs-by, .fs-x) { opacity: 0; pointer-events: none; }
.is-film :is(.osd, .banner, .film-hud, .touch-fly, .df-hud, .mp-chip, .mp-box, .bug-chip, .music-dock) { display: none !important; }
@media (max-width: 1180px) { .fs-keys { white-space: normal; max-width: 350px; text-align: right; } }
@media (max-width: 760px), (max-height: 480px), (pointer: coarse) { .fs-keys { display: none; } .fs-x { margin-left: auto !important; } }
@media (max-width: 760px), (max-height: 480px) {
  .fs { --bar: 58px; } .fs-name, .fs-time, .fs-cam { display: none; } .fs button { padding: 6px 10px; font-size: 13px; } .fs-foot { gap: 9px; } .fs-foot .fs-play { min-width: 68px; }
  .fs-by { font-size: 16px; } .fs-mark { font-size: 15px; } .fs-title b { -webkit-text-stroke-width: 10px; }
  .fs-end h2 { font-size: 30px; } .fs-end { padding: 14px 18px; } .fs-end p { font-size: 14px; } .fs-row { margin-top: 12px; }
  .fs-steam { margin-top: 14px; padding: 10px 12px 12px; } .fs-steam b { font-size: 19px; } .fs-steam p { margin-top: 4px; }
}
/* a phone held upright: who filmed it stands over the address, not on it, and
 * the strip has a line of its own, where beside three buttons it was a stub
 * that nothing could be wound with */
@media (max-width: 480px) {
  .fs { --low: 104px; } .fs-by { bottom: calc(var(--low) + 62px); }
  .fs-foot { flex-wrap: wrap; align-content: center; justify-content: space-between; row-gap: 4px; }
  .fs-foot .fs-strip { order: -1; flex: 1 0 100%; }
}
/* a phone on its side: the offer beside the buttons, so neither is under the fold */
@media (max-height: 480px) and (min-width: 600px) {
  .fs-end { width: min(720px, 92vw); max-height: 92vh; }
  .fs-end:has(.fs-steam) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); column-gap: 18px; align-content: start; }
  .fs-end:has(.fs-steam) > .fs-steam { grid-column: 2; grid-row: 1 / span 6; margin: 0; } .fs-end > .fs-row { flex-direction: column; align-items: stretch; }
}
/* and a big screen is a big page */
@media (min-width: 1700px) and (min-height: 950px) { .fs-end { zoom: calc(1.3 * var(--ui-k, 1)); } .fs :is(.fs-head, .fs-foot) { zoom: calc(1.2 * var(--ui-k, 1)); height: calc(var(--bar) / (1.2 * var(--ui-k, 1))); } }
@media (min-width: 2300px) and (min-height: 1250px) { .fs-end { zoom: max(1.7, 1.3 * var(--ui-k, 1)); } .fs :is(.fs-head, .fs-foot) { zoom: max(1.5, 1.2 * var(--ui-k, 1)); height: calc(var(--bar) / max(1.5, 1.2 * var(--ui-k, 1))); } }
@media (prefers-reduced-motion: reduce) { .fs-bar, .fs-title { transition: none; } }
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
const mmss = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/* On the last card these move the light, and wind nothing. */
const END_KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
/* The name over the picture stands this long. */
const TITLE_MS = 2300;

export class FilmScreen {
  /*
   * film: { kicker, title, line, ms, cuts, views, view, canvas, audio,
   * file }, cuts being the moments the picture changes and views the names
   * of the cameras there are. on: { seek(ms), play(on), view(i), close() }.
   */
  constructor(root, film, on) {
    if (!document.getElementById('filmscreen-css')) {
      const s = el('style');
      s.id = 'filmscreen-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.film = film;
    this.on = on;
    this.playing = true;
    this.t = 0;
    this.last = {};
    this.view = film.view || 0;
    const box = el('div', 'fs');
    box.tabIndex = -1;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', film.title);
    this.box = box;
    const head = el('div', 'fs-head');
    head.append(el('span', 'fs-kick', film.kicker), el('span', 'fs-name', film.title));
    this.x = this.button('Close', () => this.close(), 'fs-x');
    this.tells = el('span', 'fs-keys', '');
    head.append(this.tells, this.x);
    const foot = el('div', 'fs-foot');
    this.play = this.button('Pause', () => this.toggle(), 'fs-play');
    this.strip = el('div', 'fs-strip');
    this.fill = el('i');
    this.knob = el('b');
    this.strip.append(this.fill);
    for (const c of film.cuts || []) {
      const u = el('u');
      u.style.left = `${(100 * c) / film.ms}%`;
      this.strip.append(u);
    }
    this.strip.append(this.knob);
    this.time = el('span', 'fs-time', '');
    foot.append(this.play, this.strip, this.time);
    if (film.views && film.views.length > 1) {
      /* named for what pressing it changes: the camera's own name on a
       * button by the clock did not say it was one */
      this.viewBtn = this.button(film.views[this.view], () => this.nextView());
      foot.append(el('span', 'fs-cam', 'Camera'), this.viewBtn);
    }
    if (STEAM_EDITION && film.canvas) {
      this.saveBtn = this.button('Save film', () => this.save());
      foot.append(this.saveBtn);
    }
    this.by = el('div', 'fs-by', '');
    this.name = el('div', 'fs-title');
    this.name.append(el('b', '', film.title), el('span', '', film.line || ''));
    this.end = el('div', 'fs-end');
    this.end.hidden = true;
    box.append(el('div', 'fs-bar is-top'), el('div', 'fs-bar is-low'), head, foot, this.by, this.name, this.end);
    if (!STEAM_EDITION) {
      const mark = el('div', 'fs-mark', 'webfpv.org');
      if (wishlistAllowed()) {
        mark.append(el('span', '', 'Save your films on Steam'));
      }
      /* under the last card, which on a phone reaches down to it */
      this.end.before(mark);
    }
    this.presses = new PadPresses();
    this.faces = null;
    this.tellKeys();
    box.addEventListener('contextmenu', (e) => e.preventDefault());
    box.addEventListener('dragstart', (e) => e.preventDefault());
    for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'wheel']) {
      box.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    }
    this.scrub();
    /* Its keys before the game's: capture, on the window, and nothing goes
     * on to the quad or the bike that is parked behind it. */
    this.keys = (e) => this.key(e);
    window.addEventListener('keydown', this.keys, true);
    root.append(box);
    document.body.classList.add('is-film');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      box.classList.add('is-in');
      this.name.classList.add('is-on');
    }));
    box.focus({ preventScroll: true });
  }

  button(text, fn, cls) {
    const b = el('button', cls || '', text);
    b.type = 'button';
    b.addEventListener('click', () => {
      b.blur();
      pageShell.sound(b === this.x ? 'back' : 'select');
      fn();
    });
    return b;
  }

  /* The pad's own letters on the buttons, while there is a pad to read. */
  letter(pad) {
    const f = pad ? padFaces(pad) : null;
    if (this.faces === (f && f.a)) {
      return;
    }
    this.faces = f && f.a;
    for (const [b, k] of [[this.play, 'a'], [this.x, 'b'], [this.saveBtn, 'x'], [this.viewBtn, 'y']]) {
      if (b) {
        b.querySelectorAll('kbd').forEach((q) => q.remove());
        if (f) {
          b.prepend(el('kbd', '', f[k]));
        }
      }
    }
    this.tellKeys();
  }

  /* What works it, for the hands there are: a pad's letters are on the
   * buttons, so only what has no button is left to say. */
  tellKeys() {
    const lines = this.faces ? [tr('Left and right wind it.')]
      : [tr('Space plays and pauses.'), tr('Left and right wind it.'), ...(this.viewBtn ? [tr('V is the camera.')] : []), tr('R starts it again.'), tr('Escape closes.')];
    this.tells.textContent = lines.join(' ');
  }

  /* New words on a button that may have a letter on it. */
  word(b, text) {
    const k = b.querySelector('kbd');
    b.textContent = text;
    if (k) {
      b.prepend(k);
    }
  }

  pad() {
    const p = this.presses.poll();
    this.letter(this.presses.was && this.presses.pad);
    if (!p) {
      return;
    }
    if (this.saving) {
      if (p.b) {
        this.saving.abort();
      }
    } else if (!this.end.hidden) {
      const way = ['left', 'right', 'up', 'down'].find((k) => p[k]);
      if (way) {
        this.walk(way);
      } else if (p.a) {
        this.pressLit();
      } else if (p.b) {
        this.close();
      } else if (p.x && this.saveBtn && !this.kept) {
        this.save();
      }
    } else if (p.a || p.start) {
      this.toggle();
    } else if (p.b) {
      this.close();
    } else if (p.left) {
      this.seek(this.t - 3000);
    } else if (p.right) {
      this.seek(this.t + 3000);
    } else if (p.x && this.saveBtn) {
      this.save();
    } else if (p.y) {
      this.nextView();
    }
  }

  /* The one that is lit, and no other. */
  pressLit() {
    if (this.at && this.at.isConnected) {
      this.at.click();
    } else {
      this.at = walkRow(this.end, null, 0);
    }
  }

  scrub() {
    let held = false;
    const at = (e) => {
      const r = this.strip.getBoundingClientRect();
      this.seek(this.film.ms * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
    };
    this.strip.addEventListener('pointerdown', (e) => {
      held = true;
      this.strip.setPointerCapture(e.pointerId);
      at(e);
    });
    this.strip.addEventListener('pointermove', (e) => held && at(e));
    const off = () => {
      held = false;
    };
    this.strip.addEventListener('pointerup', off);
    this.strip.addEventListener('pointercancel', off);
  }

  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (/^Key[SP]$/.test(e.code) && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      return;
    }
    const ended = !this.end.hidden && !this.saving;
    if (/^F\d+$/.test(e.code) || (e.code === 'Tab' && !ended)) {
      return;
    }
    if (ended && (END_KEYS[e.code] || e.code === 'Tab' || /^(Enter|NumpadEnter|Space)$/.test(e.code))) {
      e.stopImmediatePropagation();
      e.preventDefault();
      if (END_KEYS[e.code]) {
        this.walk(END_KEYS[e.code]);
      } else if (e.code === 'Tab') {
        const all = [...this.end.querySelectorAll('button')];
        this.at = walkRow(this.end, all[(all.indexOf(this.at) + (e.shiftKey ? -1 : 1) + all.length) % all.length], 0);
      } else if (!e.repeat) {
        this.pressLit();
      }
      return;
    }
    const inBtn = document.activeElement && document.activeElement.tagName === 'BUTTON' && this.box.contains(document.activeElement);
    if (inBtn && (e.code === 'Enter' || e.code === 'Space')) {
      e.stopImmediatePropagation();
      return;
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    if (this.saving) {
      if (e.code === 'Escape') {
        this.saving.abort();
      }
      return;
    }
    switch (e.code) {
      case 'Escape':
      case 'Backspace':
        this.close();
        break;
      case 'Space':
      case 'Enter':
      case 'KeyK':
        this.toggle();
        break;
      case 'ArrowLeft':
      case 'KeyA':
        this.seek(this.t - 3000);
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.seek(this.t + 3000);
        break;
      case 'KeyR':
      case 'Home':
        this.again();
        break;
      case 'KeyV':
        this.nextView();
        break;
      default:
    }
  }

  /* The light moved on the film's last page, with the click a move has. */
  walk(way) {
    const was = this.at;
    this.at = walkWay(this.end, this.at, way);
    if (this.at !== was) {
      pageShell.sound('move');
    }
  }

  /* A press on a rim or a joystick, by the key it stands for. A pad is read
   * here (pad(), below), but those two are the game's to read, and it sends
   * them on: with nobody listening, a player with only a wheel had no way out
   * of their own film. */
  press(code) {
    if (this.box.contains(document.activeElement)) {
      this.box.focus({ preventScroll: true });
    }
    this.key({ code, preventDefault() {}, stopImmediatePropagation() {} });
  }

  nextView() {
    if (!this.viewBtn) {
      return;
    }
    this.view = (this.view + 1) % this.film.views.length;
    this.word(this.viewBtn, this.film.views[this.view]);
    this.on.view(this.view);
  }

  toggle() {
    if (!this.end.hidden) {
      this.again();
      return;
    }
    this.setPlaying(!this.playing);
  }

  setPlaying(on) {
    this.playing = on;
    this.word(this.play, on ? 'Pause' : 'Play');
    this.on.play(on);
  }

  seek(ms) {
    const t = Math.max(0, Math.min(this.film.ms - 1, ms));
    this.end.hidden = true;
    this.on.seek(t);
  }

  again() {
    this.seek(0);
    this.setPlaying(true);
  }

  /* Once a frame from whoever draws the film: where it is, and whose
   * camera this is. */
  frame(t, by) {
    const L = this.last;
    this.t = t;
    this.pad();
    if (!this.box.isConnected) {
      return;
    }
    const u = Math.round(2000 * Math.min(1, t / this.film.ms)) / 2000;
    if (L.u !== u) {
      L.u = u;
      this.fill.style.transform = `scaleX(${u})`;
      this.knob.style.left = `${u * 100}%`;
    }
    const time = `${mmss(t)} / ${mmss(this.film.ms)}`;
    if (L.time !== time) {
      L.time = time;
      this.time.textContent = time;
    }
    if (L.by !== by) {
      L.by = by;
      this.by.textContent = by || '';
    }
    const named = t < TITLE_MS && this.end.hidden;
    if (L.named !== named) {
      L.named = named;
      this.name.classList.toggle('is-on', named);
    }
  }

  /*
   * The film ran out: again, or away, and on the web how it is kept. After a
   * save `saved` is what came of it: { head, words, path }.
   */
  over(saved = null) {
    if ((!this.end.hidden && !saved) || this.saving) {
      return;
    }
    this.setPlaying(false);
    this.kept = Boolean(saved && saved.done);
    const P = this.end;
    const offer = wishlistAllowed();
    P.replaceChildren(el('h2', '', saved ? saved.head : 'Cut!'));
    if (saved && saved.words) {
      P.append(el('p', '', saved.words));
    }
    if (saved && saved.path) {
      P.append(el('p', 'fs-where', saved.path));
    }
    const row = el('div', 'fs-row');
    const app = window.webfpvDesktop && window.webfpvDesktop.app;
    if (saved && saved.path && app && app.showFile) {
      row.append(this.button('Show in folder', () => app.showFile(saved.path), 'is-go'));
    }
    /* one yellow button on the card, and it is the lit one to begin with */
    const yellow = () => (row.querySelector('.is-go') ? '' : 'is-go');
    if (this.saveBtn && !this.kept) {
      row.append(this.button(saved ? 'Try again' : 'Save film', () => this.save(), yellow()));
    }
    row.append(this.button('Watch it again', () => this.again(), yellow()), this.button('Close', () => this.close()));
    P.append(row);
    if (offer) {
      const s = el('div', 'fs-steam');
      s.append(el('b', '', 'Keep this film'), el('p', '', 'Get webFPV on Steam to save your films and export them as videos to share.'));
      const r = el('div', 'fs-row');
      r.append(this.button(STEAM_LABEL, () => openWishlist('film')));
      s.append(r);
      P.append(s);
    }
    P.hidden = false;
    this.at = walkRow(P, row.querySelector('.is-go'), 0);
    P.scrollTop = 0;
    this.box.focus({ preventScroll: true });
  }

  /* STEAM ONLY: the film played once from the top while it is recorded. */
  async save() {
    if (!STEAM_EDITION || this.saving) {
      return;
    }
    const stop = new AbortController();
    this.saving = stop;
    this.end.hidden = true;
    this.box.classList.add('fs-rec');
    const note = el('div', 'fs-saving', '');
    const words = el('span', '', 'Saving');
    const bar = el('i');
    note.append(words, bar);
    this.box.append(note);
    let pct = -1;
    const tell = (u) => {
      const n = Math.floor(u * 100);
      if (n !== pct) {
        pct = n;
        words.textContent = `Saving ${n}%. ${this.faces ? `${this.faces === 'A' ? 'B' : '\u25cb'} stops` : 'Escape stops'}`;
        bar.style.setProperty('--u', String(u));
      }
    };
    tell(0);
    let said = null;
    try {
      const { saveFilm } = await import('../share/filmsave.js');
      const r = await saveFilm({
        canvas: this.film.canvas,
        audio: this.film.audio,
        ms: this.film.ms,
        name: this.film.file,
        signal: stop.signal,
        at: () => this.t,
        cue: () => {
          this.seek(0);
          this.setPlaying(false);
        },
        play: () => this.setPlaying(true),
        tell,
      });
      said = { head: 'Film saved', words: r.path ? 'It is in your Videos, ready to share.' : '', path: r.path, done: true };
    } catch (e) {
      if (stop.signal.aborted) {
        said = { head: 'Not saved', words: '' };
      } else {
        console.warn('film: not saved', e);
        said = { head: 'Not saved', words: e.full ? 'There is no room left on the disk. Clear some and try again.' : 'The film could not be written. Try again.' };
      }
    }
    this.saving = null;
    note.remove();
    if (!this.box.isConnected) {
      return;
    }
    this.box.classList.remove('fs-rec');
    this.over(said);
  }

  close() {
    if (this.saving) {
      this.saving.abort();
    }
    this.on.close();
  }

  dispose() {
    if (this.saving) {
      this.saving.abort();
    }
    window.removeEventListener('keydown', this.keys, true);
    document.body.classList.remove('is-film');
    this.box.remove();
    pageLeft();
  }
}
