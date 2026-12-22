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
 * unless this is the Steam edition.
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

const CSS = `
.fs { --i: #14121f; position: fixed; pointer-events: auto; inset: 0; z-index: 40; overflow: hidden; color: #fff6e0; font-family: var(--ui-font); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; }
.fs-bar { position: absolute; left: 0; right: 0; height: 10.5vh; background: #0b0a12; transition: transform .5s cubic-bezier(.2,.9,.2,1); }
.fs-bar.is-top { top: 0; transform: translateY(-100%); } .fs-bar.is-low { bottom: 0; transform: translateY(100%); }
.fs.is-in .fs-bar { transform: none; }
.fs-head { position: absolute; left: 3.4vw; right: 3.4vw; top: 0; height: 10.5vh; display: flex; align-items: center; gap: 16px; }
.fs-kick { font: 900 italic 15px/1 var(--ui-font); letter-spacing: .05em; padding: 7px 11px; color: #fff6e0; background: #e8433f; transform: skewX(-8deg); white-space: nowrap; }
.fs-name { font: 900 italic 20px/1.1 var(--ui-font); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fs-x { margin-left: auto; }
.fs button { font: 900 14px/1 var(--ui-font); color: var(--i); background: #fff6e0; border: 3px solid var(--i); padding: 10px 14px; cursor: pointer; }
.fs button:hover, .fs button:focus-visible { background: var(--sakura); outline: none; }
.fs-foot { position: absolute; left: 3.4vw; right: 3.4vw; bottom: 0; height: 10.5vh; display: flex; align-items: center; gap: 14px; transition: opacity .25s; }
.fs-foot .fs-play { min-width: 84px; }
.fs-time { font: 800 14px/1 var(--ui-font); font-variant-numeric: tabular-nums; white-space: nowrap; }
.fs-strip { position: relative; flex: 1; height: 34px; cursor: pointer; touch-action: none; }
.fs-strip::before { content: ''; position: absolute; left: 0; right: 0; top: 13px; height: 8px; background: #fff6e044; }
.fs-strip i { position: absolute; left: 0; top: 13px; height: 8px; width: 100%; background: var(--amber); transform-origin: 0 50%; transform: scaleX(0); }
.fs-strip u { position: absolute; top: 9px; width: 3px; height: 16px; background: #fff6e0; }
.fs-strip b { position: absolute; left: 0; top: 7px; width: 14px; height: 20px; margin-left: -7px; background: #fff6e0; border: 3px solid var(--i); }
.fs-by { position: absolute; right: 3.4vw; bottom: calc(10.5vh + 18px); font: 900 italic 20px/1.2 var(--ui-font); -webkit-text-stroke: 6px var(--i); paint-order: stroke fill; }
.fs-mark { position: absolute; left: 3.4vw; bottom: calc(10.5vh + 18px); font: 900 italic 17px/1 var(--ui-font); opacity: .8; -webkit-text-stroke: 5px var(--i); paint-order: stroke fill; }
.fs-title { position: absolute; left: 0; right: 0; top: 50%; text-align: center; pointer-events: none; transform: translateY(-50%) rotate(-3deg) scale(.9); opacity: 0; transition: opacity .3s, transform .3s cubic-bezier(.2,1.6,.4,1); }
.fs-title.is-on { opacity: 1; transform: translateY(-50%) rotate(-3deg); }
.fs-title b { display: block; font: 900 italic clamp(44px, 8vw, 124px)/.95 var(--ui-font); -webkit-text-stroke: 16px var(--i); paint-order: stroke fill; text-shadow: 8px 8px 0 var(--i); }
.fs-title span { display: inline-block; margin-top: 14px; padding: 8px 14px; background: var(--i); font: 900 italic 18px/1.1 var(--ui-font); }
.fs-end { position: absolute; left: 50%; top: 50%; width: min(560px, 90vw); max-height: 86vh; overflow: auto; transform: translate(-50%, -50%) rotate(-1deg); padding: 24px 28px; color: var(--i); background: var(--cream); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); }
.fs-end[hidden], .fs [hidden] { display: none; }
.fs-end h2 { margin: 0 0 4px; font: 900 italic 42px/1 var(--ui-font); }
.fs-end p { margin: 8px 0 0; font: 800 16px/1.45 var(--ui-font); }
.fs-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.fs-row button { padding: 13px 18px; font-size: 16px; box-shadow: 4px 4px 0 var(--i); }
.fs-row .is-go { background: var(--amber); }
.fs-steam { margin-top: 18px; padding: 14px 16px 16px; background: #fff; border: 4px solid var(--i); }
.fs-steam b { display: block; font: 900 italic 23px/1.1 var(--ui-font); }
.fs-rec .fs-foot { opacity: 0; pointer-events: none; }
.is-film :is(.osd, .banner, .film-hud, .touch-fly, .df-hud, .mp-chip, .mp-box, .bug-chip, .music-dock) { display: none !important; }
@media (max-width: 760px), (max-height: 480px) { .fs-name, .fs-time { display: none; } .fs button { padding: 9px 9px; font-size: 13px; } .fs-foot { gap: 7px; } .fs-end h2 { font-size: 30px; } .fs-end { padding: 14px 18px; } }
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
    const x = this.button('Close', () => this.close(), 'fs-x');
    head.append(x);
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
      this.viewBtn = this.button(film.views[this.view], () => this.nextView());
      foot.append(this.viewBtn);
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
      box.append(el('div', 'fs-mark', 'webfpv.org'));
    }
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
      fn();
    });
    return b;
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
    if (e.code === 'Tab' || /^F\d+$/.test(e.code)) {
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

  nextView() {
    if (!this.viewBtn) {
      return;
    }
    this.view = (this.view + 1) % this.film.views.length;
    this.viewBtn.textContent = this.film.views[this.view];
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
    this.play.textContent = on ? 'Pause' : 'Play';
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

  /* The film ran out: again, or away, and on the web how it is kept. */
  over() {
    if (!this.end.hidden || this.saving) {
      return;
    }
    this.setPlaying(false);
    const P = this.end;
    P.replaceChildren(el('h2', '', 'Cut!'));
    const row = el('div', 'fs-row');
    const again = this.button('Watch it again', () => this.again(), wishlistAllowed() ? '' : 'is-go');
    row.append(again);
    if (this.saveBtn) {
      row.append(this.button('Save film', () => this.save(), 'is-go'));
    }
    row.append(this.button('Close', () => this.close()));
    if (wishlistAllowed()) {
      const s = el('div', 'fs-steam');
      s.append(el('b', '', 'Keep this film'), el('p', '', 'Get webFPV on Steam to save your films and export them as videos to share.'));
      const r = el('div', 'fs-row');
      r.append(this.button(STEAM_LABEL, () => openWishlist('film'), 'is-go'));
      s.append(r);
      P.append(s);
    }
    P.append(row);
    P.hidden = false;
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
    const tell = (text) => {
      this.name.classList.remove('is-on');
      this.by.textContent = text;
      this.last.by = null;
    };
    let said = '';
    try {
      const { saveFilm } = await import('../share/filmsave.js');
      this.seek(0);
      this.setPlaying(true);
      said = await saveFilm({
        canvas: this.film.canvas, audio: this.film.audio, ms: this.film.ms, name: this.film.file, signal: stop.signal, at: () => this.t,
      });
    } catch (e) {
      said = stop.signal.aborted ? 'Not saved' : 'The film could not be saved';
      if (!stop.signal.aborted) {
        console.warn('film: not saved', e);
      }
    }
    this.saving = null;
    if (!this.box.isConnected) {
      return;
    }
    this.box.classList.remove('fs-rec');
    this.setPlaying(false);
    this.over();
    this.end.querySelector('h2').textContent = said;
    tell('');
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
  }
}
