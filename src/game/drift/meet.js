/*
 * meet.js: who you are up against, before the first lights of a battle.
 *
 * A battle began on the back of your own car with a name in a corner, and
 * whoever it was against was not looked at till they were a speck or a pair of
 * lights in the mirror. So each is met first: the rival's car from low in front
 * with its name across the page and what they have to say about the last time
 * (./rivalry.js), then yours, and then the lens is behind you and the count
 * begins. It is the start of a chapter, and about as long as a page is looked at.
 *
 * A track is met the same way before the first run on it: from where its picture
 * was taken, over its name and the shape of it. The first sight of a place that
 * is a hundred kilometres round to build was the back of a car on a grey road.
 *
 * Only when somebody presses Drive for a rival or on a track they have not just
 * met, never between the two halves or on the way back to the line, and a pedal,
 * the hand brake (Space, a pad's A) or a press on the card ends it at once:
 * whoever wants to drive is not made to watch.
 *
 * Nothing is loaded and nothing more is drawn: the two cars stand there anyway.
 *
 *   M = new Meet(box, clear, floor)     the page's box, and what is in the way
 *   M.rival({ hat, name, says, tally }, { name, says })
 *   M.track({ eye, at }, map, { kicker, name, says, tally })
 *   M.frame(ms, gas, hand)              whether it is still on
 *   M.lens(cams, mine, theirs)          places the lens; `who` is whose shot it is
 *   M.stop()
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
import { tr } from '../../i18n/i18n.js';

const THEIRS = 2300;
const YOURS = 1500;
const PLACE = 3200;
/* a pedal that was down as the page was pressed is not an answer to it */
const DEAF = 250;
/* how far off the nose it stands, how far round from straight ahead it begins
 * and where it gets to, and how high */
const FAR = 4.9;
const ROUND = [0.95, 0.5];
const UP = 0.62;
const FOV = 40;
/* and how much of the picture's width a car takes at that, as a share of how
 * far off it is: a page held upright stands back and looks wider for it */
const WIDE = 0.37;

export const MEET_CSS = `
.dr.is-meet > :not(.dr-meet, .dr-panel, .dr-credit) { opacity: 0; }
.dr-meet { --hat: #e8483f; position: absolute; left: -4%; right: -4%; bottom: 8%; height: clamp(104px, 25vh, 290px); box-sizing: border-box; display: flex; align-items: center; gap: 3vw; padding: 0 9% 0 5%; background: var(--cream); border: solid var(--i); border-width: 7px 0; box-shadow: 0 12px 0 var(--i); transform: rotate(-2.6deg); animation: dr-meet .26s cubic-bezier(.16,1,.3,1); }
.dr-meet { z-index: 3; pointer-events: auto; cursor: pointer; }
.dr-meet .dr-skip { position: absolute; z-index: 1; right: 7%; bottom: -.9em; margin: 0; padding: .35em 1em; font: 900 italic clamp(13px, 2.4vh, 19px)/1.2 var(--ui-font); color: var(--i); background: var(--cream); border: 4px solid var(--i); transform: skewX(-10deg); cursor: pointer; }
.dr-meet::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 25%; background: var(--hat); border-right: 7px solid var(--i); clip-path: polygon(0 0, 100% 0, 84% 100%, 0 100%); }
.dr-meet > * { position: relative; }
.dr-meet svg { flex: none; box-sizing: border-box; width: 17%; height: 72%; padding: 0 1%; margin: 0 3vw 0 0; }
.dr-meet div { min-width: 0; }
.dr-meet em { display: inline-block; font: 900 italic clamp(12px, min(1.4vw, 2.4vh), 24px)/1.2 var(--ui-font); background: var(--i); color: var(--cream); padding: .15em .7em; transform: skewX(-10deg); }
.dr-meet b { display: block; font: 900 italic clamp(34px, min(11vw, 11.4vh), 124px)/1.12 var(--ui-font); letter-spacing: -.02em; margin: -.06em 0 -.04em; }
.dr-meet p { margin: .15em 0 0; font: 800 clamp(13px, min(3.4vw, 2.7vh), 29px)/1.2 var(--ui-font); text-wrap: balance; }
.dr-meet small { margin-left: auto; flex: none; font: 900 italic clamp(15px, min(3.4vw, 3.4vh), 36px)/1.1 var(--ui-font); background: var(--amber); border: 4px solid var(--i); padding: .35em .6em; transform: rotate(3deg); }
.dr-meet small:empty { display: none; }
.dr-meet canvas { flex: none; width: 17% !important; height: 86% !important; object-fit: contain; margin: 0 3vw 0 0; }
.dr-meet.is-place b { font-size: clamp(28px, min(8.4vw, 5.1vw + 1.4vh, 9.4vh), 104px); }
.dr-meet.is-place p { font-size: clamp(12px, min(3.2vw, 2.4vh), 26px); }
.dr-meet.is-you { animation-name: dr-meet-you; transform: rotate(2.2deg); }
.dr-meet.is-you::before { background: var(--sakura); }
@keyframes dr-meet { 0% { transform: rotate(-2.6deg) translateX(-105%); } }
@keyframes dr-meet-you { 0% { transform: rotate(2.2deg) translateX(105%); } }
@media (min-width: 701px) { .dr-meet b { white-space: nowrap; } }
@media (max-width: 700px) { .dr-meet { gap: 10px; padding: 0 6%; } .dr-meet::before { width: 32%; } .dr-meet :is(svg, canvas) { width: 24% !important; margin: 0 4vw 0 0; } .dr-meet small { position: absolute; right: 7%; top: -.9em; } }
@media (prefers-reduced-motion: reduce) { .dr-meet { animation: none !important; } }
`;

/* A helmet, from the side: `hat` its paint. */
export const helmet = (hat) => `<svg viewBox="0 0 58 54" aria-hidden="true"><g stroke="#1d1a2b" stroke-width="4" stroke-linejoin="round"><path d="M55 30C55 12 43 3 29 3 13 3 4 14 4 28v13c0 5 3 8 8 9l26 1c9 0 17-9 17-21z" fill="${hat}"/><path d="M3 24c10-4 24-4 33-1l2 12c-11 3-23 3-33 0z" fill="#2b2640"/></g><path d="M26 5c8 4 13 10 15 18l12 2C51 14 43 6 33 5z" fill="#fff6e0"/><path d="M9 27l8-2-3 8-6-1z" fill="#8fd8ff"/></svg>`;

const card = (cls, hat, kicker, name, says, tally = '', map = null) => {
  const box = document.createElement('div');
  box.className = `dr-meet ${cls}`;
  box.style.setProperty('--hat', hat);
  if (map) {
    box.append(map);
  } else {
    box.innerHTML = helmet(hat);
  }
  const words = document.createElement('div');
  for (const [tag, text] of [['em', kicker], ['b', name], ['p', says]]) {
    const n = document.createElement(tag);
    n.textContent = tr(text);
    words.append(n);
  }
  const n = document.createElement('small');
  n.textContent = tally;
  /* a phone's pedals are not drawn while this is up: the way past it is said */
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'dr-skip';
  skip.textContent = tr('Skip');
  box.append(words, n, skip);
  return box;
};

export class Meet {
  constructor(box, clear = null, floor = () => -1e9) {
    this.box = box;
    this.clear = clear;
    this.floor = floor;
    this.shots = [];
    this.shot = null;
    this.heard = 0;
    this.ms = -1;
    this.who = '';
    this.a = [0, 0, 0];
    this.b = [0, 0, 0];
    this.at = [0, 0];
  }

  rival(them, me) {
    this.start([
      ['them', THEIRS, card('', them.hat, 'Rival', them.name, them.says, them.tally)],
      ['me', YOURS, card('is-you', '#ff9ecb', 'You', me.name, me.says)],
    ]);
  }

  track(view, map, words) {
    this.view = view;
    this.start([['place', PLACE, card('is-place', '#7fd3b4', words.kicker, words.name, words.says, words.tally, map)]]);
  }

  start(shots) {
    this.stop();
    this.shots = shots;
    this.was = true;
    this.pulled = true;
    this.next();
  }

  next() {
    if (this.shot) {
      this.shot[2].remove();
    }
    this.shot = this.shots.shift() || null;
    this.who = this.shot ? this.shot[0] : '';
    this.ms = this.shot ? 0 : -1;
    this.side = 0;
    this.box.classList.toggle('is-meet', Boolean(this.shot));
    if (this.shot) {
      this.shot[2].addEventListener('click', () => {
        this.skipped = true;
      });
      this.box.append(this.shot[2]);
    }
  }

  get on() {
    return this.ms >= 0;
  }

  frame(ms, pedal, hand = 0) {
    if (!this.on) {
      return false;
    }
    this.ms += ms;
    this.heard += ms;
    const now = pedal > 0.3;
    /* each on its own edge: a car held on the hand brake at the line must
     * still be let off by the gas */
    const pull = hand > 0.3;
    if (this.skipped || (this.heard > DEAF && ((now && !this.was) || (pull && !this.pulled)))) {
      this.stop();
      return false;
    }
    this.was = now;
    this.pulled = pull;
    if (this.ms > this.shot[1]) {
      this.next();
    }
    return this.on;
  }

  /* From in front of whichever it is and low, coming round towards its nose,
   * on the side with nothing in the way. */
  lens(cams, mine, theirs) {
    const them = this.who === 'them';
    const p = them ? theirs : mine;
    const u = this.ms / this.shot[1];
    if (this.who === 'place') {
      this.over(cams, u);
      return;
    }
    const go = Math.atan2(p[4], p[3]);
    const { a, b } = this;
    if (!this.side) {
      b[0] = p[0];
      b[1] = p[1] + 1;
      b[2] = p[2];
      const free = (k) => {
        a[0] = p[0] + Math.cos(go + k * ROUND[0]) * (FAR + 0.4);
        a[1] = p[1] + UP;
        a[2] = p[2] + Math.sin(go + k * ROUND[0]) * (FAR + 0.4);
        return !this.clear || this.clear(b, a);
      };
      const first = them ? 1 : -1;
      this.side = !free(first) && free(-first) ? -first : first;
    }
    const w = 1 - (1 - u) * (1 - u);
    const see = Math.tan((FOV * Math.PI) / 360);
    const need = Math.max(see, WIDE / Math.max(0.3, cams.shape || 1.6));
    const back = Math.min(1.5, need / see);
    const r = go + this.side * (ROUND[0] + (ROUND[1] - ROUND[0]) * w);
    const C = cams.cam;
    C[0] = p[0] + Math.cos(r) * (FAR - 0.5 * w) * back;
    C[2] = p[2] + Math.sin(r) * (FAR - 0.5 * w) * back;
    C[1] = Math.max(this.floor(C[0], C[2]) + 0.35, p[1] + UP);
    /* a little under the car, whose card takes the foot of the picture */
    C[3] = p[0];
    C[4] = p[1] + 0.12;
    C[5] = p[2];
    cams.useQuat = false;
    cams.roll = this.side * 0.045;
    cams.fov = (Math.atan(need / back) * 360) / Math.PI;
  }

  /* In from where the place's own picture is taken, slowly, and a little
   * across, so that what is near goes by what is far. */
  over(cams, u) {
    const { eye, at } = this.view;
    const C = cams.cam;
    const x = at[0] - eye[0];
    const z = at[2] - eye[2];
    const far = Math.hypot(x, z) || 1;
    const on = Math.min(26, far * 0.22) * u;
    const by = Math.min(9, far * 0.08) * (0.5 - u);
    C[0] = eye[0] + (x / far) * on - (z / far) * by;
    C[1] = Math.max(eye[1] - on * 0.12, this.floor(eye[0], eye[2]) + 2);
    C[2] = eye[2] + (z / far) * on + (x / far) * by;
    /* the card has the foot of the picture */
    C[3] = at[0];
    C[4] = at[1] - far * 0.07;
    C[5] = at[2];
    cams.useQuat = false;
    cams.roll = 0;
    cams.fov = 60;
  }

  stop() {
    this.shots.length = 0;
    this.heard = 0;
    this.skipped = false;
    if (this.shot) {
      this.next();
    }
  }
}
