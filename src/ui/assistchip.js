/*
 * assistchip.js: how much of the driving is done for you, on the screen while
 * you drive, with the two keys that turn it up and down on it.
 *
 * It was one key, M, in a line at the foot of the set up page, and "in both
 * car games i should be more obviouse how to turn assits up or down" (the
 * owner, 2026-12-24). So it is said where it matters: as many bars as there
 * are amounts of it, the ones that are on filled, and a minus and a plus which
 * are the keys on a keyboard, the D-pad on a pad, and buttons under a finger.
 *
 * It is written when it changes and at no other time: nothing of it is asked
 * for in a frame.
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

import { tr } from '../i18n/i18n.js';
import { byDesk } from '../game/lesson.js';

const CSS = `
.ac { --i: var(--ri, #1d1a2b); position: absolute; z-index: 2; right: 26px; top: 96px; display: grid; grid-template-columns: auto auto auto; align-items: center; gap: 4px 8px; padding: 7px 10px 8px; color: var(--i); background: var(--cream, #fbf3e2); border: 4px solid var(--i); box-shadow: 5px 5px 0 var(--i); transform: rotate(.8deg); font: 900 13px/1.1 var(--ui-font); text-align: center; pointer-events: none; }
.ac .ac-all { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 5px 8px; font-size: 14px; letter-spacing: .02em; }
.ac .ac-all em { display: inline-block; font: 900 italic 15px/1 var(--ui-font); padding: 2px 7px; color: var(--i); background: #fff; transform: skewX(-9deg); }
.ac.is-on .ac-all em { background: var(--mint, #58e6a8); }
.ac .ac-all small { opacity: .8; }
.ac small { display: block; font-size: 13px; }
.ac b { min-width: 100px; font: 900 italic 17px/1.1 var(--ui-font); }
.ac i { display: flex; justify-content: center; gap: 3px; margin-top: 4px; }
.ac i u { width: 17px; height: 7px; border: 2px solid var(--i); background: #fff; transform: skewX(-14deg); }
.ac i u.is-on { background: var(--mint, #58e6a8); }
.ac button { min-width: 30px; padding: 4px 6px; font: 900 12px/1.1 var(--ui-font); color: var(--cream, #fbf3e2); background: var(--i); border: 0; border-radius: 0; cursor: pointer; pointer-events: auto; white-space: nowrap; }
.ac button em { display: block; font: 900 15px/.9 var(--ui-font); }
.ac button:disabled { opacity: .32; cursor: default; }
.ac.is-new { animation: ac-new .5s; }
@keyframes ac-new { 30% { transform: rotate(-1.4deg) scale(1.13); background: var(--mint, #58e6a8); } }
/* a big screen at its own size, 4K among them: as large as on any other */
@media (prefers-reduced-motion: reduce) { .ac.is-new { animation: none; } }
/* a finger wants more to press; and there Pause has two buttons beside it */
@media (pointer: coarse) { .ac { top: 66px; right: max(12px, env(safe-area-inset-right)); } .ac button { min-width: 44px; min-height: 44px; } .ac button em { font-size: 22px; } .ac small { display: none; } }
@media (max-height: 480px) { .ac { padding: 3px 6px 4px; } .ac .ac-all { font-size: 12px; padding: 3px 6px; } .ac b { min-width: 78px; font-size: 13px; } }
/* on a phone, or any glass held upright, there is no room for two rows: the
 * switch stands between the two buttons, with how much of it there is along
 * its foot. It lay over the start lights, the tips and the gap to the best. */
@media (pointer: coarse) and (max-height: 480px), (pointer: coarse) and (orientation: portrait) {
  .ac { padding: 3px 5px 4px; gap: 4px; }
  .ac .ac-all { grid-area: 1 / 2; align-items: flex-start; gap: 4px; min-width: 80px; padding: 7px 4px 0; font-size: 11px; letter-spacing: 0; }
  .ac .ac-all em { font-size: 12px; padding: 1px 4px; }
  .ac .ac-all + button { grid-area: 1 / 1; }
  .ac .ac-all ~ div { grid-area: 1 / 2; align-self: end; padding-bottom: 6px; }
  .ac .ac-all ~ div + button { grid-area: 1 / 3; }
  .ac b { display: none; }
}
/* in a room the room's chip has this corner (src/net/together.js): under it */
.has-roomchip .ac { top: 152px; }
/* a narrow window beside something else: over the dial, clear of the score */
@media (max-width: 700px) and (orientation: portrait) { .ac, .has-roomchip .ac { top: auto; bottom: 262px; } }
@media (max-width: 700px) and (orientation: portrait) and (pointer: coarse) { /* over the thumb that steers: at the top there is no room left */ .ac { top: auto; right: auto; left: 12px; bottom: 190px; padding: 3px 6px 4px; } .ac b { min-width: 74px; font-size: 13px; } }
`;

const el = (tag, cls = '', text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) {
    e.textContent = text;
  }
  return e;
};

export class AssistChip {
  /* `turn(d)` is one more of it for 1 and one fewer for -1, `flip()` all of
   * it off or on again. */
  constructor(host, turn, flip) {
    if (!document.getElementById('ac-css')) {
      const s = el('style');
      s.id = 'ac-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.box = el('div', 'ac');
    const button = (sign, d, name) => {
      const b = el('button');
      b.type = 'button';
      /* no key may find it: Space is the hand brake */
      b.tabIndex = -1;
      b.setAttribute('aria-label', tr(name));
      b.key = el('small');
      b.append(el('em', '', sign), b.key);
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!b.disabled) {
          turn(d);
        }
      });
      return b;
    };
    this.less = button('\u2212', -1, 'Fewer assists');
    this.more = button('+', 1, 'More assists');
    const mid = el('div');
    this.name = el('b');
    this.bars = el('i');
    mid.append(this.name, this.bars);
    this.all = el('button', 'ac-all');
    this.all.type = 'button';
    this.all.tabIndex = -1;
    this.all.isOn = el('em');
    this.all.key = el('small');
    this.all.append(el('span', '', tr('Assists')), this.all.isOn, this.all.key);
    this.all.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      flip();
    });
    this.box.append(this.all, this.less, mid, this.more);
    host.append(this.box);
    this.was = '';
    this.desk = false;
    this.padAt = -Infinity;
  }

  /* Whose buttons to name, `who` being what is driven with: not a pad's, for
   * somebody who came in by the keys and has not touched the pad. */
  hands(who, rig) {
    if (rig.pad.moved) {
      this.desk = false;
      this.padAt = performance.now();
    } else if (byDesk(this.padAt)) {
      this.desk = true;
    }
    return who === 'pad' && this.desk ? 'keys' : who;
  }

  /* `at` of `of` amounts, 0 for none of it; `keys` what the three are on. */
  set(at, of, name, keys) {
    const now = [at, of, name, ...keys].join('|');
    if (now === this.was) {
      return;
    }
    const turned = this.was && Number(this.was.split('|')[0]) !== at;
    this.was = now;
    this.name.textContent = tr(name);
    this.bars.replaceChildren(...Array.from({ length: of }, (_, k) => el('u', k < at ? 'is-on' : '')));
    this.less.disabled = at <= 0;
    this.more.disabled = at >= of;
    [this.less.key.textContent, this.more.key.textContent, this.all.key.textContent] = keys;
    this.all.isOn.textContent = tr(at > 0 ? 'On' : 'Off');
    this.all.setAttribute('aria-pressed', String(at > 0));
    this.box.classList.toggle('is-on', at > 0);
    if (turned) {
      this.box.classList.remove('is-new');
      requestAnimationFrame(() => this.box.classList.add('is-new'));
    }
  }
}
