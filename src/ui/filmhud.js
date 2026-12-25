/*
 * filmhud.js: what the pilot sees of the filming game on Drift Matsuri
 * (src/game/film.js, src/maps/drift/). A camera's viewfinder over the FPV
 * picture, because the pilot is the camera:
 *
 *   - the corner brackets of a viewfinder, and a focus box that sits on
 *     the car being scored, so the pilot can see what the judge sees;
 *   - REC and the take's timecode, top left, the take's number under it;
 *   - the slate down the left: who is in the shot, the three things a shot
 *     is scored on as bars (Frame, Close, Steady), what it is worth right
 *     now (tandem, zone), and the take's points in mint;
 *   - lettered callouts down the right in the chase's hand and place
 *     (ACTION!, MONEY SHOT!, THROUGH THE SMOKE!, LOST THE SHOT, CUT!);
 *   - and when the take is cut, nothing in the middle: the pilot may want to
 *     fly on (the owner, 2026-12-24). The round's note at the edge and its
 *     table (src/ui/drifthud.js) say how the take went.
 *
 * Nothing here covers the centre third but the focus box, which is a thin
 * line round the car the pilot is already looking at. Every write is
 * guarded on a change, as the score's are, and the focus box moves by a
 * transform, so a frame costs a few comparisons.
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

import { TAKE_MS } from '../game/film.js';
import {
  INKS, callSize, letterCanvas, paintCall, sideRoom,
} from './lettering.js';
import { tr, translating } from '../i18n/i18n.js';
import { uiScale } from './uiscale.js';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) {
    n.className = cls;
  }
  if (text != null) {
    n.textContent = text;
  }
  return n;
}

/* How long a callout is up, ms: the chase-call keyframes in index.html. */
const CALL_MS = 1800;
const CALL_MAX = 3;
const COLUMN_RIGHT = 40;

/* The timecode: minutes, seconds and frames at 30 a second, as a camera's. */
function timecode(ms) {
  const t = Math.max(0, Math.floor(ms));
  const s = Math.floor(t / 1000);
  const f = Math.floor((t - s * 1000) * 30 / 1000);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  const two = (n) => (n < 10 ? `0${n}` : String(n));
  return `${two(m)}:${two(r)}:${two(f)}`;
}

/* What a callout says, and in which ink. */
export function filmCallText(e, words = null) {
  switch (e.type) {
    case 'action':
      return { word: 'Action!', line: words && words.find ? words.find : 'Find the battle', fill: INKS.amber };
    case 'money':
      return { word: 'Money shot!', line: `${e.zone}  +${e.points}`, fill: INKS.amber };
    case 'smoke':
      return { word: words && words.smoke ? words.smoke : 'In the smoke!', line: `+${e.points}`, fill: INKS.drift };
    case 'fell':
      return { word: 'What a wipeout!', line: `+${e.points}`, fill: INKS.drift };
    case 'hail':
      return { word: 'Hello, camera!', line: `${e.name}  +${e.points}`, fill: INKS.mint };
    case 'lost':
      if (e.over && words && words.over) {
        return { word: 'Got it all!', line: words.over, fill: INKS.mint };
      }
      return { word: 'Lost the shot', line: words && words.lost ? words.lost : 'Find a car', fill: INKS.bail, lost: true };
    case 'cut':
      return { word: 'Cut!', line: "That's a take", fill: INKS.cream };
    case 'crash':
      return { word: 'Cut!', line: 'Camera down', fill: INKS.bail, lost: true };
    default:
      return null;
  }
}

/* Two of the bars' words are also a quad's frame and a button that shuts a
 * page, and another language has another word for each: these are looked up
 * under names of their own. */
const SHOT = { Frame: 'Frame, of a shot', Close: 'Close, in a shot' };
const shotWord = (w) => (translating() && SHOT[w] ? tr(SHOT[w]) : w);

function bar(label) {
  const row = el('div', 'film-bar');
  row.append(el('span', 'film-bar-label', label));
  const track = el('span', 'film-bar-track');
  const fill = el('span', 'film-bar-fill');
  track.append(fill);
  row.append(track);
  return { row, fill, last: -1 };
}

export class FilmHud {
  constructor(root) {
    this.root = el('div', 'film-hud is-off');

    /* The viewfinder: four brackets and the focus box. */
    this.finder = el('div', 'film-finder');
    for (const k of ['tl', 'tr', 'bl', 'br']) {
      this.finder.append(el('span', `film-corner is-${k}`));
    }
    this.focus = el('div', 'film-focus is-off');
    this.finder.append(this.focus);

    /* REC and the timecode: the strip along the slate's head. */
    this.rec = el('div', 'film-rec');
    this.dot = el('span', 'film-rec-dot');
    this.recWord = el('span', 'film-rec-word', 'STBY');
    this.tc = el('span', 'film-tc', timecode(0));
    this.take = el('div', 'film-take', '');
    this.rec.append(this.dot, this.recWord, this.tc);

    /* The slate. */
    this.slate = el('div', 'film-slate');
    this.subject = el('div', 'film-subject', '');
    this.bars = [bar(shotWord('Frame')), bar(shotWord('Close')), bar('Steady')];
    const bars = el('div', 'film-bars');
    for (const b of this.bars) {
      bars.append(b.row);
    }
    this.chips = el('div', 'film-chips');
    this.tandem = el('span', 'film-chip is-tandem', '');
    this.zone = el('span', 'film-chip is-zone', '');
    this.chips.append(this.tandem, this.zone);
    this.points = el('div', 'film-points', '0');
    this.best = el('div', 'film-best', '');
    this.slate.append(this.rec, this.take, this.subject, bars, this.chips, this.points, this.best);

    this.calls = el('div', 'chase-calls film-calls');
    this.root.append(this.finder, this.slate, this.calls);
    root.append(this.root);
    this.visible = false;
    this.last = {};
    this.takeNo = 0;
    this.bestScore = 0;
  }

  setVisible(on) {
    if (on === this.visible) {
      return;
    }
    this.visible = on;
    this.root.classList.toggle('is-off', !on);
    if (!on) {
      this.calls.textContent = '';
    }
  }

  /* The words a map says its own way (Ridgeline MX's roost for Drift
   * Matsuri's smoke): { find, smoke, lost }, or null for the drift's. */
  setWords(words) {
    this.words = words || null;
  }

  reset() {
    this.calls.textContent = '';
    this.last = {};
  }

  setBest(score) {
    this.bestScore = score || 0;
    this.best.textContent = tr(this.bestScore > 0 ? `Best take ${this.bestScore}` : '');
  }

  /* v: film.view(). Once a frame. */
  update(v) {
    if (!this.visible) {
      return;
    }
    const L = this.last;
    const state = v.done ? 'done' : (v.running ? 'rec' : 'stby');
    if (state !== L.state) {
      L.state = state;
      this.recWord.textContent = tr(state === 'rec' ? 'REC' : (state === 'done' ? 'CUT' : 'STBY'));
      this.rec.classList.toggle('is-rec', state === 'rec');
      this.slate.classList.toggle('is-cut', state === 'done');
    }
    const frames = Math.floor(v.timeMs / (1000 / 30));
    if (frames !== L.frames) {
      L.frames = frames;
      this.tc.textContent = timecode(v.timeMs);
      this.tc.classList.toggle('is-late', v.running && (v.takeMs || TAKE_MS) - v.timeMs <= 10000);
    }
    const pts = Math.round(v.score);
    if (pts !== L.pts) {
      L.pts = pts;
      this.points.textContent = String(pts);
    }
    const subject = v.subject ? `${v.tandem >= 2 ? `${v.subject} in frame` : v.subject}` : (v.running ? 'No shot' : 'Take off to roll');
    if (subject !== L.subject) {
      L.subject = subject;
      this.subject.textContent = tr(subject);
      this.subject.classList.toggle('is-none', !v.subject);
    }
    const vals = [v.frame, v.close, v.smooth];
    for (let i = 0; i < 3; i += 1) {
      const q = Math.round(vals[i] * 20);
      const b = this.bars[i];
      if (q !== b.last) {
        b.last = q;
        b.fill.style.transform = `scaleX(${q / 20})`;
        b.fill.classList.toggle('is-low', q < 8);
      }
    }
    const tandem = v.tandem >= 3 ? 'Train x1.8' : (v.tandem === 2 ? 'Tandem x1.5' : '');
    if (tandem !== L.tandem) {
      L.tandem = tandem;
      this.tandem.textContent = tr(tandem);
      this.tandem.hidden = !tandem;
    }
    if (v.zone !== L.zone) {
      L.zone = v.zone;
      /* the name is put in the pilot's language by itself: the figure after
       * it is the same in all of them */
      this.zone.textContent = v.zone ? `${tr(v.zone)} x1.5` : '';
      this.zone.hidden = !v.zone;
    }
    /* The focus box on the subject, by a transform: sx and sy are -1 to 1
     * across the picture, sy up. */
    const on = Boolean(v.subject) && v.running;
    if (on !== L.focusOn) {
      L.focusOn = on;
      this.focus.classList.toggle('is-off', !on);
    }
    if (on) {
      const x = Math.round((v.sx * 0.5) * 1000) / 10;
      const y = Math.round((-v.sy * 0.5) * 1000) / 10;
      const good = v.frame * v.close > 0.6 ? 'is-good' : '';
      if (x !== L.fx || y !== L.fy) {
        L.fx = x;
        L.fy = y;
        this.focus.style.transform = `translate(${x}vw, ${y}vh)`;
      }
      if (good !== L.good) {
        L.good = good;
        this.focus.classList.toggle('is-good', Boolean(good));
      }
    }
  }

  /* The events of a frame: the callouts, and the take's number. */
  events(list) {
    if (!list) {
      return;
    }
    for (const e of list) {
      if (e.type === 'action') {
        this.takeNo += 1;
        this.take.textContent = tr(`Take ${this.takeNo}`);
      }
      this.call(e);
    }
  }

  call(e) {
    const t = filmCallText(e, this.words);
    if (!t || !this.visible) {
      return;
    }
    const call = el('div', `chase-call${t.lost ? ' is-lost' : ''}`);
    call.append(el('div', 'chase-call-burst'));
    const word = letterCanvas('lettering');
    paintCall(word, {
      word: t.word,
      fill: t.fill,
      line: t.line,
      lineFill: t.lost ? INKS.slate : INKS.mint,
      size: callSize(1.25 * uiScale()),
      align: 'right',
      maxW: sideRoom(COLUMN_RIGHT),
    });
    const row = el('div', 'chase-call-row');
    row.append(word);
    call.append(row);
    this.calls.append(call);
    while (this.calls.childElementCount > CALL_MAX) {
      this.calls.removeChild(this.calls.firstChild);
    }
    setTimeout(() => {
      if (call.parentNode === this.calls) {
        this.calls.removeChild(call);
      }
    }, CALL_MS + 200);
  }
}
