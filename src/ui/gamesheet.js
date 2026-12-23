/*
 * gamesheet.js: the paper sheet of the games on the ground, one for all of
 * them. The owner, 2026-12-22: "the uiux is consistent across all mini
 * games". Two of the games had a garage each, drawn twice, and two had no
 * page at all before the ride, so what a player learned in one game was no
 * use in the next.
 *
 * It is two things.
 *
 * THE LOOK, as classes any page of a game can use: `gs` the sheet, `gs-tag`
 * the red tag with the place on it, `gs-title`, `gs-line` a line of plain
 * words, `gs-badge` the mint slip, `gs-facts` the numbers, `gs-acts` the
 * buttons with `gs-go` the yellow one, and `gs-keys` the controls. A results
 * page is built from them: tag, title, facts, the list, the buttons.
 *
 * THE PAGE BEFORE THE RIDE, SetupSheet: what is picked in rows, turned with
 * left and right, the yellow button under the finger from the start, so
 * Enter, A or a tap is away. A game gives it what to say and does what it
 * asks, and never draws one.
 *
 * It is only loaded with a game, and nothing of it runs while one is played.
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

import { translating } from '../i18n/i18n.js';
import { closePadRow, openPadKeys } from './padkeys.js';

const CSS = `
.gs { --i: var(--ri, #1d1a2b); position: absolute; left: clamp(18px, 4.6vw, 68px); top: 50%; transform: translateY(-50%) rotate(-1deg); box-sizing: border-box; width: min(480px, calc(100vw - 36px)); max-height: 92vh; overflow: auto; scrollbar-width: none; padding: 20px 24px; color: var(--i); background: var(--cream); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); pointer-events: auto; }
.gs.is-wide { width: min(620px, calc(100vw - 36px)); }
.gs::-webkit-scrollbar { display: none; }
.gs[hidden], .gs [hidden] { display: none; }
.gs-tag { display: inline-block; padding: 6px 11px; font: 900 italic 14px/1 var(--ui-font); letter-spacing: .03em; color: var(--cream); background: #d9302c; transform: skewX(-8deg); }
.gs-title { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; margin: 8px 0 4px; font: 900 italic 44px/1 var(--ui-font); letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
.gs-title.is-big { font-size: 62px; }
.gs-badge { padding: 7px 10px; font: 900 italic 16px/1 var(--ui-font); letter-spacing: 0; background: var(--mint); border: 3px solid var(--i); transform: rotate(2deg); }
.gs-line { margin: 0 0 10px; font: 800 14px/1.4 var(--ui-font); }
.gs-facts { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 8px 0 12px; font: 800 12px/1.25 var(--ui-font); }
.gs-facts b { display: block; font: 900 italic 21px/1.1 var(--ui-font); font-variant-numeric: tabular-nums; }
.gs-bars { display: grid; grid-template-columns: auto 1fr; gap: 5px 12px; align-items: center; margin: 0 0 12px; font: 900 12px/1 var(--ui-font); }
.gs-bars i { height: 11px; border: 3px solid var(--i); background: linear-gradient(var(--c), var(--c)) no-repeat 0 0 / var(--w) 100%, #fff; }
.gs-row { display: grid; grid-template-columns: 82px 44px minmax(0, 1fr) 44px; align-items: center; gap: 6px; min-height: 48px; margin: 0 -10px; padding: 2px 7px; border: 3px solid transparent; }
.gs-row.is-on { background: #fff; border-color: var(--i); }
.gs-row > span { font: 900 14px/1.1 var(--ui-font); }
.gs-row > b { text-align: center; font: 900 italic 19px/1.1 var(--ui-font); }
.gs-row small { display: block; margin-top: 2px; font: 800 12px/1.3 var(--ui-font); font-style: normal; }
.gs-row button { height: 38px; padding: 0; font: 900 19px/1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); box-shadow: 3px 3px 0 var(--i); cursor: pointer; }
.gs-row button.gs-open { width: 100%; height: auto; min-height: 38px; padding: 5px 8px; font: 900 italic 19px/1.1 var(--ui-font); }
/* a row with a page behind it and nothing to turn is one wide button, its
   small words on it: two arrows would promise a next one */
.gs-row > b.is-page { grid-column: 2 / -1; margin: 3px 3px 5px 0; }
.gs-row > b.is-page small { margin-top: 3px; }
.gs-paints { display: flex; justify-content: center; gap: 7px; margin-top: 5px; }
.gs-paints i { flex: 0 1 34px; box-sizing: border-box; min-width: 0; height: 23px; border: 3px solid var(--i); transform: skewX(-14deg); }
.gs-paints i.is-on { outline: 3px solid var(--sakura); outline-offset: 1px; }
.gs-acts { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; margin-top: 14px; }
.gs-acts button { min-height: 44px; padding: 8px 6px; font: 900 15px/1.1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); box-shadow: 4px 4px 0 var(--i); cursor: pointer; }
.gs-acts button.gs-go { grid-column: 1 / -1; min-height: 56px; font: 900 italic 24px/1 var(--ui-font); background: var(--amber); border-width: 4px; }
.gs-acts + .gs-acts { margin-top: 10px; }
.gs-acts button { position: relative; } .gs-acts .sl-slip { position: absolute; right: -8px; top: -13px; padding: 3px 6px; border-width: 2px; font-size: 11px; transform: rotate(4deg); }
.gs button:hover { background: var(--sakura); }
.gs button:focus { outline: none; }
.gs-acts button.is-on, .gs button:is(.is-pick, :focus-visible) { outline: 4px solid var(--sakura); outline-offset: 0; }
.gs-keys { margin: 12px 0 0; font: 800 12.5px/1.5 var(--ui-font); white-space: pre-line; }
@media (max-height: 760px) { .gs { padding: 14px 22px; } .gs-title { font-size: 36px; margin: 6px 0 2px; } .gs-title.is-big { font-size: 50px; } .gs-row { min-height: 42px; } .gs-row button { height: 34px; } .gs-acts { margin-top: 10px; } }
@media (max-height: 640px) { .gs-bars, .gs-keys { display: none; } .gs-acts button.gs-go { min-height: 46px; font-size: 20px; } }
/* a page with more rows than the window has room for: closer first, then two
   and two (fit() below) */
.gs.is-tight { padding-block: 12px; } .gs.is-tight :is(.gs-keys, .gs-bars) { display: none; }
.gs.is-tight .gs-title { margin: 5px 0 2px; } .gs.is-tight .gs-line { margin-bottom: 5px; } .gs.is-tight .gs-acts { margin-top: 10px; }
.gs.is-tight .gs-row { min-height: 40px; padding-block: 0; } .gs.is-tight .gs-row button { height: 32px; } .gs.is-tight .gs-row button.gs-open { height: auto; min-height: 32px; padding-block: 2px; font-size: 17px; } .gs.is-tight .gs-row small { margin-top: 0; }
.gs.is-tight .gs-paints { margin-top: 2px; } .gs.is-tight .gs-paints i { height: 12px; }
.gs.is-two { width: min(720px, calc(100vw - 36px)); } .gs.is-two .gs-row small { display: none; }
.gs.is-two .gs-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 26px; }
@media (max-width: 480px) { .gs-paints { gap: 3px; } .gs-paints i { border-width: 2px; } }
@media (max-width: 400px) { .gs-row { grid-template-columns: 76px 42px minmax(0, 1fr) 42px; gap: 5px; } .gs-row > b { font-size: 16px; } }
/* a phone held upright: under the two buttons the shell keeps in the corner,
   which lay over the name of the place */
@media (max-width: 640px) and (min-height: 481px) {
  .gs.is-setup { top: 90px; max-height: calc(100vh - 108px); transform: rotate(-.6deg); }
  .gs.is-setup.is-low .gs-title { font-size: 30px; } .gs.is-setup.is-low .gs-line { display: none; }
}
/* a phone on its side: the rows go two and two, so the button that starts it
   is never under the fold */
@media (max-height: 480px) {
  .gs { left: 18px; max-height: 95vh; padding: 10px 16px 12px; }
  .gs.is-setup { width: min(600px, calc(100vw - 130px)); }
  .gs-title, .gs-title.is-big { font-size: 27px; margin: 4px 0 1px; }
  .gs-line { margin: 0 0 4px; font-size: 13px; }
  .gs-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 26px; }
  .gs-row { grid-template-columns: 68px 40px minmax(0, 1fr) 40px; gap: 5px; min-height: 44px; padding: 0 5px; margin: 0 -8px; }
  .gs-row > span { font-size: 12.5px; } .gs-row > b { font-size: 15px; } .gs .gs-row button.gs-open { height: auto; min-height: 34px; font-size: 14px; padding: 2px 3px; } .gs-row small { display: none; }
  .gs-paints { margin-top: 3px; gap: 4px; } .gs-paints i { flex-basis: 24px; height: 17px; border-width: 2px; }
  .gs-acts { margin-top: 8px; } .gs-acts button { min-height: 40px; }
  .gs.is-two { width: min(600px, calc(100vw - 130px)); padding-block: 7px 9px; } .gs.is-two .gs-row { min-height: 42px; } .gs.is-two .gs-line { display: none; }
  .gs.is-two .gs-acts { display: inline-grid; vertical-align: top; width: calc(38% - 6px); margin-top: 5px; } .gs.is-two .gs-acts + .gs-acts { width: calc(62% - 6px); margin-left: 12px; }
  .gs.is-two .gs-acts button { min-height: 44px; padding: 4px; font-size: 14px; } .gs.is-two .gs-acts button.gs-go { font-size: 20px; }
  .gs.is-low .gs-title { display: inline-flex; margin: 0 0 0 12px; font-size: 21px; vertical-align: middle; } .gs.is-low .gs-row { min-height: 39px; }
}
/* and where that is still too much, a phone smaller again or one held
   upright, the rows scroll and the buttons do not: they lie over the foot */
.gs.is-low { scroll-padding: 8px 0 calc(var(--more, 0px) + 66px); }
.gs.is-low .gs-acts { position: sticky; bottom: 0; z-index: 2; background: var(--cream); box-shadow: 0 0 0 7px var(--cream), 0 14px 0 4px var(--cream); }
.gs.is-low .gs-acts:has(+ .gs-acts) { bottom: var(--more, 0px); z-index: 1; }
`;

/* The look, once a page. */
export function sheetLook() {
  if (!document.getElementById('gs-css')) {
    const s = document.createElement('style');
    s.id = 'gs-css';
    s.textContent = CSS;
    document.head.append(s);
  }
}

export function make(tag, cls = '', text = '') {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) {
    e.textContent = text;
  }
  return e;
}

export function press(text, act, cls = '') {
  const b = make('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    b.blur();
    act();
  });
  return b;
}

/*
 * `read` answers what the page says now, and is asked again after every
 * press, so a row that changes another row needs nothing said about it:
 *
 *   tag    the place: 'Raijin Ridge'
 *   title  what is being picked: the car's name, or 'Set up'
 *   line   one line about it, or nothing
 *   bars   [[name, 0 to 1, colour]], or nothing
 *   best   the player's best here, in words, or nothing
 *   rows   [{ name, value, small, paints: [css], paint: index, turn(d), open }]
 *          `open` is what pressing the value does, where there is a page of
 *          them to look at: the arrows still turn the row, and a row with
 *          `open` and no `turn` has none and is the button alone
 *   go     { label, act }: the yellow button
 *   more   [{ label, act, mark }]: the white ones under it, `mark` an element
 *          laid on the button's corner (the "On Steam" slip)
 *   keys   the controls, for the hands this player has
 *
 * `back` is what Escape and B do, or nothing. `turned` is told each time a
 * row is turned, after it has: the click, the saving, the car changed.
 */
export class SetupSheet {
  constructor(host, read, { back = null, turned = null } = {}) {
    sheetLook();
    this.read = read;
    this.back = back;
    this.turned = turned;
    this.el = make('div', 'gs is-setup');
    host.append(this.el);
    this.at = null;
    this.fitted = () => this.fit();
    window.addEventListener('resize', this.fitted);
    document.body.classList.add('is-setup');
    this.draw();
    openPadKeys(this.el, (code) => this.key(code));
  }

  get open() {
    return Boolean(this.el);
  }

  draw() {
    if (!this.el) {
      return;
    }
    const s = this.read();
    const more = s.more || [];
    this.s = s;
    /* the rows, then the yellow button, then the white ones */
    this.n = s.rows.length + 1 + more.length;
    if (this.at === null || this.at >= this.n) {
      this.at = s.rows.length;
    }
    const top = this.el.scrollTop;
    const out = [make('span', 'gs-tag', s.tag), make('h2', 'gs-title', s.title)];
    if (s.line) {
      out.push(make('p', 'gs-line', s.line));
    }
    if (s.bars) {
      const bars = make('div', 'gs-bars');
      for (const [name, v, c] of s.bars) {
        const i = make('i');
        i.style.setProperty('--w', `${Math.round(v * 100)}%`);
        i.style.setProperty('--c', c);
        bars.append(make('span', '', name), i);
      }
      out.push(bars);
    }
    if (s.best) {
      out.push(make('p', 'gs-line', s.best));
    }
    const rows = make('div', 'gs-rows');
    s.rows.forEach((r, i) => {
      const row = make('div', `gs-row${i === this.at ? ' is-on' : ''}`);
      const v = make('b', '', r.open ? '' : r.value);
      const page = Boolean(r.open) && !r.turn;
      if (r.open) {
        const o = press(r.value, () => {
          this.at = i;
          r.open();
        }, 'gs-open');
        o.setAttribute('aria-label', `${r.name}: ${r.value}`);
        v.append(o);
      }
      if (r.small) {
        (page ? v.firstElementChild : v).append(make('small', '', r.small));
      }
      if (r.paints) {
        const p = make('div', 'gs-paints');
        r.paints.forEach((css, k) => {
          const c = make('i', k === r.paint ? 'is-on' : '');
          c.style.background = css;
          p.append(c);
        });
        v.append(p);
      }
      if (page) {
        v.classList.add('is-page');
        row.append(make('span', '', r.name), v);
        rows.append(row);
        return;
      }
      const l = press('\u2039', () => this.turn(i, -1));
      const n = press('\u203a', () => this.turn(i, 1));
      l.setAttribute('aria-label', `${r.name}, the one before`);
      n.setAttribute('aria-label', `${r.name}, the next`);
      if (!r.turn) {
        /* the only one there is */
        l.style.visibility = 'hidden';
        n.style.visibility = 'hidden';
      }
      row.append(make('span', '', r.name), l, v, n);
      rows.append(row);
    });
    out.push(rows);
    const g = s.rows.length;
    const go = make('div', 'gs-acts');
    go.append(press(s.go.label, s.go.act, `gs-go${this.at === g ? ' is-on' : ''}`));
    out.push(go);
    if (more.length) {
      const m = make('div', 'gs-acts');
      more.forEach((b, i) => {
        const w = press(b.label, b.act, this.at === g + 1 + i ? 'is-on' : '');
        if (b.mark) {
          w.append(b.mark);
        }
        m.append(w);
      });
      out.push(m);
    }
    if (s.keys) {
      out.push(make('p', 'gs-keys', s.keys));
    }
    this.el.replaceChildren(...out);
    this.settle(top);
    if (translating()) {
      /* the page's own translator goes over it once this is done, and other
       * words are other lengths: measured again when it has */
      queueMicrotask(() => this.el && this.settle(top));
    }
  }

  settle(top) {
    this.fit();
    this.el.scrollTop = top;
    const on = this.el.querySelector('.gs-row.is-on');
    if (on && this.el.classList.contains('is-low')) {
      on.scrollIntoView({ block: 'nearest' });
    }
  }

  /* The buttons are never under the fold. How many rows there are is the
   * game's, and how tall the window is the player's, so it is measured: as
   * drawn if it fits, closer together if not, then the rows two and two (a
   * narrow phone held upright has no second column), and last the rows scroll
   * under the buttons. */
  fit() {
    const e = this.el;
    if (!e) {
      return;
    }
    e.classList.remove('is-tight', 'is-two', 'is-low');
    const over = () => e.scrollHeight > e.clientHeight + 1;
    if (over()) {
      e.classList.add('is-tight');
      if (window.innerWidth > 640 && over()) {
        e.classList.add('is-two');
      }
      if (over()) {
        e.classList.add('is-low');
        /* one bar of buttons over the other, or both on the one line */
        const [a, b] = e.querySelectorAll('.gs-acts');
        e.style.setProperty('--more', b && b.offsetTop > a.offsetTop + 4 ? `${b.offsetHeight + 10}px` : '0px');
      }
    }
  }

  turn(i, d) {
    this.at = i;
    if (!this.s.rows[i].turn) {
      this.draw();
      return;
    }
    this.s.rows[i].turn(d);
    if (this.turned) {
      this.turned();
    }
    this.draw();
  }

  /* A key, or a pad's press by the key it stands for. True if it was one of
   * the page's. Enter on a row starts too: a row is turned, not chosen,
   * but for one with a page of its own, which it opens. */
  key(code) {
    if (!this.el) {
      return false;
    }
    /* a page over this one has the keys: a wheel's and a stick's come here */
    if (this.over) {
      this.over(code);
      return true;
    }
    const g = this.s.rows.length;
    const down = code === 'ArrowDown' || code === 'KeyS';
    const right = code === 'ArrowRight' || code === 'KeyD';
    if (down || code === 'ArrowUp' || code === 'KeyW') {
      this.at = (this.at + (down ? 1 : this.n - 1)) % this.n;
      this.draw();
      const on = this.el.querySelector('.is-on');
      if (on) {
        on.scrollIntoView({ block: 'nearest' });
      }
    } else if (right || code === 'ArrowLeft' || code === 'KeyA') {
      if (this.at < g) {
        this.turn(this.at, right ? 1 : -1);
      } else if (this.at > g) {
        this.at = Math.max(g + 1, Math.min(this.n - 1, this.at + (right ? 1 : -1)));
        this.draw();
      }
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      const row = this.s.rows[this.at];
      if (row && row.open) {
        row.open();
      } else {
        (this.at > g ? this.s.more[this.at - g - 1] : this.s.go).act();
      }
    } else if (code === 'Escape' && this.back) {
      this.back();
    } else {
      return false;
    }
    return true;
  }

  close() {
    if (this.el) {
      closePadRow(this.el);
      window.removeEventListener('resize', this.fitted);
      document.body.classList.remove('is-setup');
      this.el.remove();
      this.el = null;
    }
  }
}
