/*
 * surf.js: the big wave, surfed. The owner's ask of 2026-12-22: "make a big
 * wave surfing mini game, where i can chase and film or surf".
 *
 * A HEAT IS THREE WAVES. A ski has the surfer on a rope; they let go, drop, and
 * ride until the wave is done with them or the other way round. A panel marks
 * each wave out of ten for what was done on it and how near the lip, and the
 * best two are the heat, against three riders whose own waves were surfed by
 * the same sums (src/maps/surf/takes.js). Then the film of it, cut as the bot
 * quad filmed it, or from the board.
 *
 * This is the game in the shell: the model (./surfmodel.js) and what it does to
 * the figure on the map (src/maps/surf/surfers.js), the lens, the sounds, the
 * screen and the edit. It is the shape src/game/ride.js is, so main.js drives
 * the two alike, and like it is only fetched when somebody surfs.
 *
 * THE SEA'S CLOCK IS THIS GAME'S while it is on: the wave asked for next is the
 * wave that comes, and a pause holds the sea. In a room it is everybody's, and
 * the next wave is the next there is.
 *
 * FOR THE LATENCY RULE. The sticks are read, the board stepped and the lens
 * placed in the frame they are drawn in; the lens is eased about the surfer and
 * never behind them; and a flight costs nothing for any of it.
 *
 * THE STICKS, as the quad's on any radio or pad:
 *   roll           the rail: right is up the face, left is down it
 *   pitch forward  weight on the front foot, faster     back  stall
 *   throttle       up is a crouch, let down it is a spring, and in the air up
 *                  again is a hand on the board
 * and on a keyboard A and D, W, S and Space.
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

import * as THREE from 'three';
import {
  SurfModel, SURF_STEP, TOW_FROM, TOW_Z, WHY, LAST_Z, keyHand,
} from './surfmodel.js';
import {
  COUNT, WAVES, WaveCard, heatOf, shoutOf,
} from './surfjudge.js';
import { GOALS, SurfGoals } from './surfgoals.js';
import { MOVES, SurfLesson } from './surflesson.js';
import { SurfSound } from './surfsound.js';
import { DOING, NAMES } from '../maps/surf/takes.js';
import { toWire } from '../maps/surf/wire.js';
import { C_FACE, SET, SIZES } from '../maps/surf/wave.js';
import { FilmScreen } from '../ui/filmscreen.js';

export const MODE_NAMES = { assist: 'Assisted', manual: 'Manual' };
const SIZE_IDS = Object.keys(SIZES);

/* What to do about each way of falling off, said once it has happened. */
const NEXT_TIME = {
  lip: 'Turn down before it lands, or get in deeper and let it go over you.',
  falls: 'You went up with the lip. Turn sooner under it.',
  shut: 'Go faster inside: weight forward, and aim for the light.',
  foam: 'The white water caught you. Stay ahead of it.',
  hard: 'Too high to land. Come down on the steep part of the face.',
  side: 'Straighten the board before it touches.',
  curtain: 'Stay behind the curtain until it opens in front of you.',
  grab: 'Let go of the board before you land.',
  over: 'Start the flip as soon as you leave the lip, and stop leaning back once you are round.',
};

const PREF_KEY = 'webfpv.surf.v1';
const BEST_KEY = 'webfpv.surf.best.v1';
function readJson(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch (e) {
    return {};
  }
}
function writeJson(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch (e) {
    /* private mode: it lasts the session */
  }
}

/* The lenses, vertical degrees, and where the bot quad hangs, metres off the
 * surfer: out from the face, up, and back down the line. */
const FOV = 70;
const FOV_FAST = 9;
const FOV_BOARD = 86;
const FOV_FRIEND = 78;
const LENS_AHEAD = 0.6;
/* How long the rope has them before the drop, in a room's round. */
const ROPE_S = 4;
const HANG = {
  tow: [7.5, 3.2, -7],
  ride: [5.2, 2.0, -6.8],
  tube: [1.5, 0.35, -4.4],
  air: [7.4, 1.2, -7.4],
  down: [9.5, 5, -8.5],
  out: [7, 3.4, -8],
};

/* A friend's lens, as src/game/ride.js has it. */
const FILM_TILT = (25 * Math.PI) / 180;
const FILM_NEAR = 1.5;
const FILM_FAR = 60;
const FILM_COS = 0.42;
const FILMER_GONE_MS = 600;
const AXIS_X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

/*
 * THE BOT QUAD'S SHOTS, by turns: metres off the surfer, how long a lens,
 * and how far ahead of them it looks. `ahead` flies backwards in front with
 * the lip coming down behind them; `boat` sits in the channel.
 */
const SHOTS = {
  chase: { at: [5.6, 2.3, -7.6], fov: 62, look: [0, 0.9, 2.5] },
  ahead: { at: [6.4, 1.7, 10.5], fov: 46, look: [0, 1.4, -2] },
  side: { at: [19, 4.2, 5], fov: 40, look: [-1, 1.4, 0] },
  high: { at: [9, 12, 7], fov: 50, look: [-1, 0, -2] },
  boat: { at: null, fov: 17, look: [0, 2.6, -3] },
  tube: { at: [1.2, 0.5, -4.6], fov: 84, look: [-0.4, 0.9, 5] },
  mouth: { at: [6.4, 0.2, 11], fov: 50, look: [1.2, 1.2, -1] },
};
const TURNS = ['chase', 'ahead', 'side', 'chase', 'high', 'boat', 'ahead'];
const SHOT_S = 2.9;
const TAKE_EVERY = 1 / 30;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const mark = (n) => n.toFixed(1);

export class Surf {
  constructor(at, root, env = {}) {
    this.at = at;
    this.env = env;
    this.course = at.course;
    this.prefs = { mode: 'assist', size: 'heavy', cam: 'chase', heats: 0, ...readJson(PREF_KEY) };
    if (!SIZES[this.prefs.size]) {
      this.prefs.size = 'heavy';
    }
    this.mode = this.prefs.mode === 'manual' ? 'manual' : 'assist';
    this.camMode = this.prefs.cam === 'board' ? 'board' : 'chase';
    this.bests = readJson(BEST_KEY);
    this.goals = new SurfGoals();
    this.lesson = new SurfLesson(this.prefs.learnt);
    this.did = [];
    this.pumpMs = 0;
    this.still = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.shake = 0;
    /* everybody in a room is on the one sea, and it is the middle one */
    this.shared = at.clock.share || null;
    at.setSize(this.shared ? 'heavy' : this.prefs.size);
    this.model = new SurfModel(at.brk, this.mode);
    this.people = at.bikes;
    this.sticks = {
      steer: 0, drive: 0, stall: 0, pop: false,
    };
    this.touch = {
      steer: 0, drive: false, stall: false, pop: false,
    };
    this.cam = [0, 5, 0, 0, 0, 1];
    this.off = null;
    this.look = null;
    this.quat = new THREE.Quaternion();
    this.useQuat = false;
    this.fov = FOV;
    this.filmers = new Map();
    this.friend = 0;
    this.sent = {
      x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, air: false, down: false,
    };
    this.fq = new THREE.Quaternion();
    this.fl = new THREE.Quaternion();
    this.fv = new THREE.Vector3();
    this.v3 = new THREE.Vector3();
    this.fm = new THREE.Matrix4();
    this.acc = 0;
    this.t = this.shared ? this.shared() : at.clock.t;
    this.flash = '';
    this.flashMs = 0;
    this.note = '';
    this.noteMs = 0;
    this.card = new WaveCard();
    this.edit = null;
    this.take = [];
    this.gateUntil = 0;
    this.keyWay = 0;
    this.toldLast = -1;
    this.keyFrom = 0;
    this.gateSaid = 0;
    this.k = this.shared ? 0 : Math.floor(this.t / at.brk.period) + 1;
    this.k -= ((this.k % SET.length) + SET.length) % SET.length;
    at.clock.from = () => this.t;
    this.sound = env.audio ? new SurfSound(env.audio) : null;
    this.hud = root ? this.mountHud(root) : null;
    this.newHeat();
    this.lens(0, true);
    this.paint();
  }

  /* ---------------------------------------------------------------- */
  /* The screen                                                        */
  /* ---------------------------------------------------------------- */

  mountHud(root) {
    const box = el('div', 'ride-hud surf-hud');
    const wipe = el('div', 'surf-wipe');
    wipe.append(el('i'), el('i'), el('i'));
    const top = el('div', 'ride-top');
    const time = el('div', 'ride-time', '0.0');
    const best = el('div', 'ride-best', '');
    const split = el('div', 'ride-split', '');
    /* flow: fills with each move and runs out between them */
    const flow = el('div', 'surf-flow');
    const fill = el('i');
    const times = el('b', '', '');
    flow.append(fill, el('span', '', 'Flow'), times);
    top.append(best, time, flow, split);
    const gauge = el('div', 'ride-gauge');
    const speed = el('b', '', '0');
    const unit = el('span', '', 'km/h');
    const style = el('em', '', '');
    gauge.append(speed, unit, style);
    /* where the lip is, against the surfer: the one thing to steer by */
    const meter = el('div', 'surf-meter');
    for (const w of ['Shoulder', 'Pocket', 'Lip']) {
      meter.append(el('span', '', w));
    }
    const dot = el('i', 'ride-dot');
    meter.append(dot);
    const flash = el('div', 'ride-flash', '');
    const note = el('div', 'surf-note', '');
    const tip = el('div', 'ride-tip', '');
    /* one move to learn, its key in a ring that fills as it is made */
    const learn = el('div', 'surf-learn');
    learn.hidden = true;
    const ring = el('div', 'surf-ring');
    const cap = el('b', '', '');
    ring.append(cap);
    const words = el('div', 'surf-learn-says', '');
    const dots = el('div', 'surf-dots');
    for (const m of MOVES) {
      dots.append(el('i', this.lesson.done.has(m.id) ? 'is-done' : ''));
    }
    const skip = el('button', 'surf-skip', 'Skip');
    skip.type = 'button';
    skip.addEventListener('click', () => {
      this.lesson.skip();
      this.learnt();
    });
    const col = el('div');
    col.append(words, dots);
    learn.append(ring, col, skip);
    const heat = el('div', 'surf-heat');
    const panel = el('div', 'ride-panel');
    panel.hidden = true;
    heat.hidden = true;
    const credit = el('div', 'ride-credit', '');
    box.append(top, gauge, meter, heat, flash, note, credit, tip, learn, wipe, panel);
    const H = {
      box, flow, fill, times, credit, time, best, split, speed, style, dot, meter, flash, note, tip, learn, ring, cap, words, dots, heat, wipe, panel, last: {},
    };
    this.mountTouch(box);
    root.append(box);
    return H;
  }

  mountTouch(box) {
    if (typeof window === 'undefined' || !window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    const pad = el('div', 'ride-touch');
    const steer = el('div', 'ride-steer');
    const nub = el('i');
    steer.append(nub);
    let id = null;
    let x0 = 0;
    const up = (e) => {
      if (e.pointerId === id) {
        id = null;
        this.touch.steer = 0;
        nub.style.transform = '';
      }
    };
    steer.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      x0 = e.clientX;
      steer.setPointerCapture(id);
      e.preventDefault();
    });
    steer.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) {
        const u = clamp((e.clientX - x0) / 70, -1, 1);
        this.touch.steer = u;
        nub.style.transform = `translateX(${u * 48}px)`;
      }
    });
    steer.addEventListener('pointerup', up);
    steer.addEventListener('pointercancel', up);
    const hold = (cls, text, key) => {
      const b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => {
        this.touch[key] = true;
        b.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      const off = () => {
        this.touch[key] = false;
      };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      return b;
    };
    const again = el('button', 'ride-t-again', 'Restart');
    again.type = 'button';
    again.addEventListener('click', () => this.restart());
    pad.append(steer, hold('ride-t-pedal', 'Speed', 'drive'), hold('ride-t-brake', 'Stall', 'stall'), hold('ride-t-hop', 'Pop', 'pop'), again);
    box.append(pad);
    this.hasTouch = true;
  }

  /* The pilot's own word for a hand: a key, a button or a stick. */
  hand(key) {
    const way = this.hasTouch ? 0 : (this.keyHands || !this.stickSeen ? 1 : 2);
    return {
      go: ['Speed', 'W', 'Stick forward'],
      back: ['Stall', 'S', 'Stick back'],
      left: ['Left', 'A', 'Stick left'],
      right: ['Right', 'D', 'Stick right'],
      crouch: ['Pop', 'Space', 'Throttle up'],
    }[key][way];
  }

  learnt() {
    this.prefs.learnt = [...this.lesson.done];
    this.savePrefs();
    if (this.hud) {
      MOVES.forEach((m, i) => this.hud.dots.children[i].classList.toggle('is-done', this.lesson.done.has(m.id)));
    }
  }

  /*
   * TAUGHT BY DOING IT: the moves by the card (surflesson.js), and here the
   * one line for where the surfer is now that a card is too slow for.
   */
  coach() {
    const m = this.model;
    if (this.state === 'over') {
      return this.overMs > 600 && this.wave + 1 < WAVES && !this.shared ? `${this.hand('go')} for the next wave` : '';
    }
    if (this.state !== 'ride' || this.prefs.heats >= 5) {
      return '';
    }
    if (m.state === 'air') {
      return m.gripped ? 'Let go before you land.' : (m.airMs > 250 && m.vy > -3 && this.lesson.done.has('air') && m.over === 0 ? `${this.hand('crouch')} to grab the board. ${this.hand('back')} to flip.` : '');
    }
    if (this.prefs.heats >= 3 || this.mode !== 'assist' || m.state !== 'ride') {
      return '';
    }
    if (m.tube > 0) {
      return `You are in the barrel. ${this.hand('go')} if it closes in, ${this.hand('back')} if you are getting out in front.`;
    }
    if (m.ph > 0.2) {
      return `The lip is right behind you. ${this.hand('go')}, and keep going.`;
    }
    if (this.lesson.now) {
      return '';
    }
    if (m.ph < -3) {
      return `You are out ahead of it. Hold ${this.hand('left')} to turn back to the lip.`;
    }
    return this.at.brk.lineAt(m.k, m.z + 24)[2] > 0.7 ? `A barrel is coming. Hold ${this.hand('back')} and let it cover you.` : '';
  }

  say(text, ms = 1300, gain = '') {
    this.flash = text;
    this.flashMs = ms;
    this.gain = gain;
  }

  /* ---------------------------------------------------------------- */
  /* The heat                                                          */
  /* ---------------------------------------------------------------- */

  newHeat() {
    this.wave = 0;
    this.marks = [];
    this.notes = [];
    this.falls = 0;
    this.got = [];
    this.fresh = [];
    this.take = [];
    this.edit = null;
    this.result = null;
    /* three riders, a wave of the set each by turns, marked as this heat is:
     * the easier the hands, the kinder the draw */
    const T = this.people.learn();
    const kind = this.mode === 'assist' ? 0.66 : 0.95;
    const first = Math.floor(Math.random() * NAMES.length);
    this.rivals = [0, 1, 2].map((i) => {
      const who = (first + i * 2) % NAMES.length;
      return {
        name: NAMES[who],
        marks: Array.from({ length: WAVES }, (_, n) => {
          const m = T[(who + n * 2 + i) % T.length].mark * kind + (Math.random() - 0.5) * 1.8;
          return Math.round(clamp(Math.random() < 0.16 ? m * 0.3 : m, 0.4, 9.9) * 10) / 10;
        }),
      };
    });
    if (this.hud) {
      this.hud.panel.hidden = true;
      this.hud.heat.hidden = true;
      this.hud.credit.textContent = '';
      this.hud.last.credit = '';
    }
    this.people.alone(false);
    this.nextWave(true);
  }

  /* The wave after this one, or in a room the next to come. */
  nextWave(first = false) {
    const B = this.at.brk;
    const lead = (k) => k * B.period + B.lineAt(k, TOW_Z)[0] + TOW_FROM * B.fall;
    if (this.shared) {
      let k = Math.floor(this.t / B.period) - 1;
      /* a round's first wave: on the rope through the count, up at GO */
      const go = (this.gateUntil - performance.now()) / 1000 - ROPE_S;
      while (lead(k) < this.t + Math.max(0.4, go)) {
        k += 1;
      }
      this.k = k;
      this.startAt = lead(k);
    } else {
      this.k += first ? 0 : 1;
      this.startAt = lead(this.k);
      this.t = this.startAt;
    }
    this.people.keep(this.k);
    this.model.brk = B;
    this.model.reset(this.k, this.startAt);
    this.model.mode = this.mode;
    this.card.reset();
    this.filled = false;
    this.shake = 0;
    this.state = this.t < this.startAt - 0.01 ? 'sit' : 'tow';
    this.acc = 0;
    this.off = null;
    this.look = null;
    this.goAt = 0;
    this.goZ = undefined;
    this.overMs = 0;
    this.held = true;
    this.heldKeys = true;
    this.lastTake = -1;
    if (!first && this.hud) {
      this.hud.heat.hidden = true;
    }
    this.say(`${SET[((this.k % SET.length) + SET.length) % SET.length].name}`, 1700, `Wave ${this.wave + 1} of ${WAVES}`);
  }

  /* The wave is over: what the panel gave it. */
  waveOver() {
    const m = this.model;
    const v = this.card.mark();
    this.marks.push(v);
    this.falls = (this.falls || 0) + (m.state === 'down' ? 1 : 0);
    const best = this.card.best();
    this.notes.push(best ? best.name : 'Nothing yet');
    this.state = 'over';
    this.overMs = 0;
    const fell = m.state === 'down';
    this.fell = fell;
    if (this.sound) {
      this.sound.event('mark');
      if (v >= 6) {
        this.sound.cheer(v >= 8);
      }
    }
    const early = !fell && m.z < 60;
    if (fell || early) {
      this.note = fell ? NEXT_TIME[m.why] || '' : (m.u > 76 ? 'You went over the back. Turn down before the top.' : 'It ran away from you. Stay near the lip, where it is steep.');
      this.noteMs = 3600;
    }
    this.won('on', {
      list: this.card.list, mark: v, tube: this.card.tube, fell, made: m.made, full: this.filled, size: this.at.brk.size.id, mode: this.mode,
    });
    this.showHeat();
  }

  /* Goals done by that, kept for the panel and said under the marks. */
  won(kind, what) {
    const got = this.goals.tell(kind, what);
    this.got.push(...got);
    this.fresh = got;
    return got;
  }

  /* The heat as it stands, after each wave. */
  standings() {
    const n = this.marks.length;
    const rows = [{ name: 'You', me: true, marks: this.marks }, ...(this.shared ? [] : this.rivals.map((r) => ({ name: r.name, marks: r.marks.slice(0, n) })))];
    for (const r of rows) {
      const h = heatOf(r.marks);
      r.total = h.total;
      r.counted = h.counted;
    }
    return rows.sort((a, b) => b.total - a.total || (a.me ? -1 : 1));
  }

  table(host) {
    this.standings().forEach((r, i) => {
      const row = el('div', r.me ? 'is-me' : '');
      row.append(el('b', '', String(i + 1)), el('span', '', r.name));
      for (let k = 0; k < WAVES; k += 1) {
        row.append(el('i', r.counted.includes(k) ? 'is-in' : '', r.marks[k] === undefined ? '' : mark(r.marks[k])));
      }
      row.append(el('em', '', mark(r.total)));
      host.append(row);
    });
  }

  showHeat() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const v = this.marks[this.marks.length - 1];
    H.heat.replaceChildren();
    const big = el('div', 'surf-mark');
    big.append(el('b', '', mark(v)), el('span', '', this.fell ? 'WIPEOUT' : shoutOf(v)));
    const rows = el('div', 'surf-rows');
    this.table(rows);
    const right = el('div');
    right.append(rows);
    for (const g of this.fresh.slice(0, 2)) {
      right.append(el('div', 'surf-goal is-done', g.says));
    }
    H.heat.append(big, right);
    H.heat.hidden = false;
  }

  finish() {
    const h = heatOf(this.marks);
    const key = `${this.at.brk.size.id}.${this.mode}`;
    const was = this.bests[key] || 0;
    const pb = h.total > was;
    if (pb) {
      this.bests[key] = h.total;
      writeJson(BEST_KEY, this.bests);
    }
    this.prefs.heats += 1;
    this.savePrefs();
    const place = this.standings().findIndex((r) => r.me) + 1;
    this.result = {
      total: h.total, counted: h.counted, was, pb, place, mode: this.mode, best: this.bests[key] || 0, sizeId: this.at.brk.size.id, size: this.at.brk.size.name, top: this.top || 0, tube: this.tubeS || 0,
    };
    this.won('heat', {
      total: h.total, place, alone: !this.shared, falls: this.falls, size: this.at.brk.size.id, mode: this.mode,
    });
    this.top = 0;
    this.tubeS = 0;
    this.state = 'done';
    this.flashMs = 0;
    this.noteMs = 0;
    if (this.hud) {
      this.hud.heat.hidden = true;
    }
    this.startEdit();
    this.showPanel();
    if (this.sound && place === 1 && !this.shared) {
      this.sound.cheer(true);
    }
  }

  showPanel() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const r = this.result;
    const P = H.panel;
    P.replaceChildren();
    P.append(el('div', 'ride-p-kick', `${this.course.name}, ${r.size}, ${MODE_NAMES[r.mode]}`));
    const big = el('div', 'ride-p-time', mark(r.total));
    const place = ['', 'You won the heat', 'Second in the heat', 'Third in the heat', 'Fourth in the heat'][r.place];
    big.append(el('span', 'ride-p-pb', r.pb && r.was ? `New best, up from ${mark(r.was)}` : (this.shared ? (r.pb ? 'New best' : `Your best ${mark(r.was)}`) : place)));
    P.append(big);
    const rows = el('div', 'surf-rows');
    this.table(rows);
    P.append(rows);
    const row = el('div', 'ride-p-row');
    const cell = (k, v) => {
      const c = el('div');
      c.append(el('b', '', v), el('span', '', k));
      row.append(c);
    };
    cell('Top speed', `${Math.round(r.top * 3.6)} km/h`);
    cell('In the barrel', `${r.tube.toFixed(1)} s`);
    cell('Best move', this.notes[r.counted[0]] || '');
    P.append(row);
    /* what this heat did, then what there is to do next */
    const goals = el('div', 'surf-goals');
    goals.append(el('b', '', `Goals, ${this.goals.done.size} of ${GOALS.length}`));
    const did = this.got.slice(-2);
    for (const g of did) {
      goals.append(el('div', 'surf-goal is-done', g.says));
    }
    for (const g of this.goals.up().slice(0, 3 - Math.min(1, did.length))) {
      goals.append(el('div', 'surf-goal', g.says));
    }
    P.append(goals);
    const acts = el('div', 'ride-p-acts');
    const act = (text, fn, first) => {
      const b = el('button', first ? 'is-first' : '', text);
      b.type = 'button';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        b.blur();
        fn();
      });
      acts.append(b);
    };
    act('Surf again', () => this.restart(), true);
    if (!this.shared) {
      const next = SIZES[SIZE_IDS[(SIZE_IDS.indexOf(this.at.brk.size.id) + 1) % SIZE_IDS.length]];
      act(`${next.name} waves`, () => this.setSize(next.id));
    }
    act(this.mode === 'assist' ? 'Try Manual' : 'Try Assisted', () => this.toggleMode());
    act('Watch your film', () => this.watch());
    if (this.edit && this.edit.by.size) {
      const names = [...this.edit.by];
      P.append(el('div', 'ride-p-by', `Filmed by ${names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ')}`));
    }
    if (this.env.onFilm) {
      act('Fly and film', () => this.env.onFilm());
    }
    P.append(acts, el('div', 'ride-p-board', ''));
    P.hidden = false;
    /* The panel's best heats, kept where the bikes' times are: in points, a
     * tenth of a mark each, and more of them is better. */
    if (this.env.board && r.best > 0) {
      this.env.board({
        host: P.lastChild, splits: rows, course: `surf-${r.sizeId}`, mode: r.mode, best: { points: Math.round(r.best * 10), crashes: 0 }, fmt: (p) => mark(p / 10),
      });
    }
  }

  /* ---------------------------------------------------------------- */
  /* What the surfer can change                                        */
  /* ---------------------------------------------------------------- */

  savePrefs() {
    writeJson(PREF_KEY, {
      mode: this.mode, size: this.prefs.size, cam: this.camMode === 'board' ? 'board' : 'chase', heats: this.prefs.heats, learnt: this.prefs.learnt || [],
    });
  }

  setSize(id) {
    if (this.shared || !SIZES[id]) {
      return;
    }
    this.prefs.size = id;
    this.at.setSize(id);
    this.savePrefs();
    this.k += SET.length;
    this.restart();
  }

  nextSize() {
    this.setSize(SIZE_IDS[(SIZE_IDS.indexOf(this.at.brk.size.id) + 1) % SIZE_IDS.length]);
  }

  setMode(mode) {
    this.mode = mode === 'manual' ? 'manual' : 'assist';
    this.savePrefs();
    this.restart();
    this.say(MODE_NAMES[this.mode], 1200);
  }

  toggleMode() {
    this.setMode(this.mode === 'assist' ? 'manual' : 'assist');
  }

  /* The bot quad, the board, then in a room each filmer's own camera. */
  toggleCam() {
    const live = this.live();
    if (this.camMode === 'chase') {
      this.camMode = 'board';
    } else {
      const i = this.camMode === 'friend' ? live.findIndex((f) => f.id === this.friend) + 1 : 0;
      if (i < live.length) {
        this.camMode = 'friend';
        this.friend = live[i].id;
        this.say(`${live[i].name}'s camera`, 900);
        return;
      }
      this.camMode = 'chase';
    }
    this.off = null;
    this.look = null;
    this.savePrefs();
    this.say(this.camMode === 'chase' ? 'Bot quad cam' : 'Board cam', 800);
  }

  toggleSteady() {}

  toggleGhost() {}

  busy() {
    const at = typeof document === 'undefined' ? null : document.activeElement;
    return Boolean((at && /^(INPUT|SELECT|TEXTAREA)$/.test(at.tagName)) || (this.env.busy && this.env.busy()));
  }

  key(code) {
    if (this.busy()) {
      return true;
    }
    switch (code) {
      case 'KeyR':
        this.restart();
        return true;
      case 'Enter':
      case 'NumpadEnter':
        if (this.state === 'done' && !this.screen) {
          this.restart();
        }
        return true;
      case 'KeyV':
        this.toggleCam();
        return true;
      case 'KeyM':
        this.toggleMode();
        return true;
      default:
        return false;
    }
  }

  restart() {
    if (this.screen) {
      this.screen.dispose();
      this.screen = null;
    }
    if (this.shared) {
      this.t = this.shared();
    } else {
      this.k += 1;
    }
    this.people.filmCut();
    this.newHeat();
  }

  /* ---------------------------------------------------------------- */
  /* The hands                                                         */
  /* ---------------------------------------------------------------- */

  read(ch) {
    const st = this.sticks;
    const K = this.env.keys ? this.env.keys() : null;
    const has = (a, b) => Boolean(K && (K.has(a) || K.has(b)));
    const up = has('KeyW', 'ArrowUp');
    const dn = has('KeyS', 'ArrowDown');
    const lf = has('KeyA', 'ArrowLeft');
    const rt = has('KeyD', 'ArrowRight');
    const sp = Boolean(K && K.has('Space'));
    if (up || dn || lf || rt || sp || this.keyHands) {
      /* the keyboard's hands until a stick is moved: the quad's channels
       * follow the same keys and would answer twice */
      this.keyHands = true;
      const way = (rt ? 1 : 0) - (lf ? 1 : 0);
      if (way !== this.keyWay) {
        this.keyWay = way;
        this.keyFrom = this.t;
      }
      st.steer = this.mode === 'manual' ? keyHand(way, this.t - this.keyFrom) : way;
      st.drive = up ? 1 : 0;
      st.stall = dn ? 1 : 0;
      st.pop = sp;
      if (!(up || dn || lf || rt || sp) && this.env.keyboard && !this.env.keyboard()) {
        this.keyHands = false;
      }
    } else {
      st.steer = Math.abs(ch.roll) > 0.04 ? clamp(ch.roll, -1, 1) : 0;
      this.stickSeen = this.stickSeen || Math.abs(ch.roll) > 0.3 || Math.abs(ch.pitch) > 0.3;
      st.drive = ch.pitch < -0.12 ? Math.min(1, -ch.pitch * 1.15) : 0;
      st.stall = ch.pitch > 0.12 ? Math.min(1, ch.pitch * 1.15) : 0;
      if (ch.throttle < 0.55) {
        this.legs = true;
      }
      st.pop = Boolean(this.legs) && ch.throttle > 0.7;
    }
    if (this.hasTouch) {
      const T = this.touch;
      if (T.steer || T.drive || T.stall || T.pop) {
        st.steer = T.steer;
        st.drive = T.drive ? 1 : 0;
        st.stall = T.stall ? 1 : 0;
        st.pop = T.pop;
      }
    }
    /* a key still down from the last wave does not let go of the next rope */
    if (this.held) {
      if (st.drive > 0 || st.pop) {
        st.drive = 0;
        st.pop = false;
      } else {
        this.held = false;
      }
    }
    return st;
  }

  /* ---------------------------------------------------------------- */
  /* Who is filming                                                    */
  /* ---------------------------------------------------------------- */

  filmer(id, name, bot, x, y, z, qx, qy, qz, qw, now) {
    let f = this.filmers.get(id);
    if (!f) {
      f = { id, q: new THREE.Quaternion() };
      this.filmers.set(id, f);
    }
    f.name = name || 'A friend';
    f.bot = bot;
    f.x = x;
    f.y = y;
    f.z = z;
    f.q.set(qx, qy, qz, qw);
    f.at = now;
  }

  live() {
    const now = performance.now();
    const out = [];
    for (const f of this.filmers.values()) {
      if (now - f.at < FILMER_GONE_MS) {
        out.push(f);
      } else {
        this.filmers.delete(f.id);
      }
    }
    return out.sort((a, b) => (a.bot - b.bot) || (a.id - b.id));
  }

  /* Whose lens has the surfer, a person's before a bot's, or null. */
  inFrame(x, y, z) {
    let best = null;
    let most = Infinity;
    for (const f of this.filmers.values()) {
      const dx = x - f.x;
      const dy = y - f.y;
      const dz = z - f.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < FILM_NEAR || d > FILM_FAR) {
        continue;
      }
      this.fv.set(0, 0, -1).applyQuaternion(this.fq.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(f.q));
      if ((this.fv.x * dx + this.fv.y * dy + this.fv.z * dz) / d < FILM_COS) {
        continue;
      }
      const w = d + (f.bot ? 1000 : 0);
      if (w < most) {
        most = w;
        best = f;
      }
    }
    return best;
  }

  /* Through a filmer's own lens, brought most of the way round to them. */
  through(x, y, z, q, bot, tx, ty, tz) {
    const cam = this.cam;
    cam[0] = x;
    cam[1] = y;
    cam[2] = z;
    cam[3] = tx;
    cam[4] = ty;
    cam[5] = tz;
    this.useQuat = true;
    this.fov = FOV_FRIEND;
    this.quat.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(q);
    this.fm.lookAt(this.v3.set(x, y, z), this.fv.set(tx, ty, tz), UP);
    this.fl.setFromRotationMatrix(this.fm);
    const off = this.quat.angleTo(this.fl);
    this.quat.slerp(this.fl, bot ? 1 : (off < 1.25 ? 0.6 : 0));
    /* the glass is on the front of their quad: from its middle the picture
     * had its own frame and props in it */
    this.v3.set(0, 0, -LENS_AHEAD).applyQuaternion(this.quat);
    cam[0] += this.v3.x;
    cam[1] += this.v3.y;
    cam[2] += this.v3.z;
  }

  /* As the room is told of it: a place on a wave (src/maps/surf/wire.js). */
  wire() {
    const m = this.model;
    const w = this.sent;
    if (!this.edit) {
      w.x = toWire(this.at.brk, m.k, m.x, this.t);
      w.y = m.y;
      w.z = m.z;
      this.fm.fromArray(this.basis(m));
      this.fq.setFromRotationMatrix(this.fm);
      w.qx = this.fq.x;
      w.qy = this.fq.y;
      w.qz = this.fq.z;
      w.qw = this.fq.w;
      w.air = m.state === 'air';
      w.down = m.state === 'down';
    }
    return w;
  }

  basis(m) {
    const E = this.els || (this.els = new Float64Array(16));
    const zx = m.fy * m.nz - m.fz * m.ny;
    const zy = m.fz * m.nx - m.fx * m.nz;
    const zz = m.fx * m.ny - m.fy * m.nx;
    E.set([m.fx, m.fy, m.fz, 0, m.nx, m.ny, m.nz, 0, zx, zy, zz, 0, 0, 0, 0, 1]);
    return E;
  }

  /* A room's round: a fresh heat, off the next wave after GO. */
  gate(at) {
    this.gateUntil = at;
    this.restart();
  }

  /* ---------------------------------------------------------------- */
  /* The frame                                                         */
  /* ---------------------------------------------------------------- */

  frame(dtMs, ch, paused) {
    const st = this.read(ch);
    const dt = Math.min(100, dtMs) / 1000;
    if (this.hud) {
      this.hud.box.classList.toggle('is-paused', paused);
    }
    if (this.edit) {
      if (!paused && st.drive > 0.4 && !this.screen && !this.busy()) {
        this.restart();
      } else {
        this.playEdit(paused ? 0 : dt);
        this.hear(dtMs, paused || this.edit.rate === 0);
        this.paint();
        return;
      }
    }
    if (!paused || this.shared) {
      this.advance(dt, st);
      this.flashMs -= dtMs;
      this.pumpMs -= dtMs;
      if (!this.lesson.over) {
        const m = this.model;
        if (this.lesson.look(dt, m, this.at.brk.lineAt(m.k, m.z + 24)[2], this.did)) {
          this.learnt();
          if (this.sound) {
            this.sound.event('tick');
          }
        }
      }
      this.did.length = 0;
      this.noteMs -= dtMs;
    }
    this.show();
    this.lens(paused ? 0 : dt, false);
    this.hear(dtMs, paused);
    this.paint();
  }

  /* The sea goes on by dt, and the surfer with it. */
  advance(dt, st) {
    if (this.shared) {
      /* on the room's clock: nudged and never jumped, unless it is far out */
      const off = this.shared() - (this.t + dt);
      if (Math.abs(off) > 0.5) {
        this.t += off;
        if (this.state !== 'over' && this.state !== 'done') {
          this.nextWave(true);
        }
      } else {
        dt += off * 0.04;
      }
    }
    const m = this.model;
    const from = this.t;
    this.t += dt;
    if (this.state === 'sit') {
      if (this.t < this.startAt) {
        return;
      }
      this.state = 'tow';
      this.acc = this.t - this.startAt;
    } else {
      this.acc += dt;
    }
    let at = Math.max(from, this.t - this.acc);
    while (this.acc >= SURF_STEP) {
      this.acc -= SURF_STEP;
      m.step(SURF_STEP, st, at);
      at += SURF_STEP;
      if (m.event) {
        this.happen(m.event, at);
      }
      if (m.tricks.length) {
        this.scored(m.tricks);
        m.tricks.length = 0;
      }
      if (this.state === 'tow' && m.state !== 'tow') {
        this.state = 'ride';
      }
      if (this.state === 'ride') {
        this.top = Math.max(this.top || 0, m.speed);
        const c = this.card;
        if (m.tube > 0 || m.state === 'air') {
          c.hold(m.ride);
        }
        if (m.tube > 0) {
          this.tubeS = (this.tubeS || 0) + SURF_STEP;
        }
        /* the end of the line, said to anybody it could shut on */
        if (this.toldLast !== m.k && m.z > LAST_Z && m.ph > -1.2) {
          this.toldLast = m.k;
          this.say('Shutting down!', 1200, 'Get out in front');
        }
      }
    }
    this.record(at);
    if (this.state === 'ride' && (m.state === 'down' || m.state === 'out') && m.downMs > 500) {
      this.waveOver();
    }
    if (this.state === 'over') {
      this.overMs += dt * 1000;
      /* after a fall, straight back out: nobody wants to read about it */
      const hurry = this.overMs > (this.fell ? 600 : 1300) && st.drive > 0.4;
      if (this.overMs > (this.fell ? 3000 : 4200) || hurry) {
        this.wave += 1;
        if (this.wave >= WAVES) {
          this.finish();
        } else {
          this.nextWave();
        }
      }
    }
  }

  /* The figure, a part of a step on from the model's last. */
  show() {
    const m = this.model;
    const S = this.people.self;
    const a = this.acc;
    S.on = this.state !== 'sit';
    S.k = m.k;
    S.x = m.x + m.vx * a;
    S.y = m.y + m.vy * a;
    S.z = m.z + m.vz * a;
    for (const k of ['fx', 'fy', 'fz', 'nx', 'ny', 'nz', 'vx', 'vy', 'vz', 'crouch', 'lean', 'yaw', 'rel', 'u']) {
      S[k] = m[k];
    }
    if (m.state === 'ride' || m.state === 'tow') {
      /* on the face as it is now, and not where a straight line has it */
      const P = this.at.brk.point(this.P || (this.P = {}), m.k, m.u, S.z, this.t);
      S.x = P.x;
      S.y = P.y;
    }
    S.state = DOING[m.state];
    S.tube = m.tube > 0;
    S.grab = m.state === 'air' && m.gripped ? 1 : 0;
    S.claim = m.state === 'out' && this.card.score > 5.5;
    S.since = this.goAt ? this.t - this.goAt : -1;
    S.z0 = this.goZ;
    if (this.camMode === 'board' && !this.edit) {
      this.nearly = true;
    }
  }

  record(at) {
    const T = this.take;
    if (at - this.lastTake < TAKE_EVERY || T.length > 30 * 240) {
      return;
    }
    this.lastTake = at;
    const m = this.model;
    T.push({
      t: at, w: this.wave, k: m.k, x: m.x - this.at.brk.crestX(m.k, at), y: m.y, z: m.z, fx: m.fx, fy: m.fy, fz: m.fz, nx: m.nx, ny: m.ny, nz: m.nz, vx: m.vx, vy: m.vy, vz: m.vz, crouch: m.crouch, lean: m.lean, yaw: m.yaw || 0, rel: m.rel, u: m.u, ph: m.ph, h: m.h, state: DOING[m.state], tube: m.tube > 0, grab: m.state === 'air' && m.gripped ? 1 : 0, claim: m.state === 'out' && this.card.score > 5.5, since: this.goAt ? at - this.goAt : -1, z0: this.goZ, f: this.filmers.size ? this.shotOf(m) : null,
    });
  }

  shotOf(m) {
    const f = this.inFrame(m.x, m.y + 1, m.z);
    return f ? {
      id: f.id, name: f.name, bot: f.bot, x: f.x, y: f.y, z: f.z, q: [f.q.x, f.q.y, f.q.z, f.q.w],
    } : null;
  }

  happen(what, at) {
    const m = this.model;
    const S = this.sound;
    if (what === 'go') {
      this.did.push('rope');
      this.goAt = at;
      this.goZ = m.z;
      this.say('Go!', 700);
    } else if (what === 'wipe') {
      this.say(`${WHY[m.why]}!`, 1900);
      this.rumble(1, 0.9, 520);
      this.shake = 1;
    } else if (what === 'land') {
      this.rumble(clamp(m.hit / 12, 0.2, 1), 0.4, 160);
      this.shake = Math.max(this.shake, clamp(m.hit / 16, 0, 0.8));
    } else if (what === 'pump') {
      this.did.push('pump');
      this.pumpMs = 700;
      this.rumble(0.2, 0.5, 90);
    } else if (what === 'carve') {
      this.rumble(0.25, 0.4, 110);
    }
    if (S) {
      const hard = what === 'land' ? clamp(m.hit / 12, 0, 1) : clamp(m.rel / 20, 0, 1);
      S.event(what, hard);
    }
  }

  /* Judged as it happens: the word for it, and what it put on the wave. */
  scored(list) {
    let top = null;
    let plus = 0;
    for (const q of list) {
      const row = this.card.add(q);
      if (row.kind === 'turn' || row.kind === 'air') {
        this.did.push(row.kind);
      }
      if (row.flips) {
        this.did.push('flip');
      }
      plus += row.plus;
      if (!top || row.plus > top.plus) {
        top = row;
      }
    }
    if (!this.filled && this.card.full >= 1) {
      this.filled = true;
      this.say('In the flow!', 1100, 'Every move is worth more');
      if (this.sound) {
        this.sound.cheer(true);
      }
      return;
    }
    if (top && top.kind !== 'base' && plus >= 0.05) {
      this.say(top.kind === 'tube' ? `${top.name}! ${top.secs.toFixed(1)} s` : `${top.name}!`, 950, `+${plus.toFixed(1)}${top.neat ? ', clean landing' : ''}`);
      if (this.sound && plus > 1.4) {
        this.sound.cheer(plus > 2.4);
      }
    }
  }

  rumble(strong, weak, ms) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads || this.keyHands) {
      return;
    }
    for (const pad of navigator.getGamepads()) {
      const a = pad && pad.vibrationActuator;
      if (a && a.playEffect) {
        a.playEffect('dual-rumble', {
          startDelay: 0, duration: ms, weakMagnitude: Math.min(1, weak), strongMagnitude: Math.min(1, strong),
        }).catch(() => {});
      }
    }
  }

  hear(dtMs, quiet) {
    if (!this.sound) {
      return;
    }
    const S = this.people.self;
    const H = this.hearing || (this.hearing = {});
    const q = this.edit ? this.edit.q : this.model;
    const cam = this.cam;
    H.v = q.rel || 0;
    H.high = q.h || 8;
    H.near = clamp(1.15 - Math.abs((q.ph === undefined ? -3 : q.ph) - 0.6) * 0.24, 0, 1) * (this.edit ? 0.7 : 1);
    H.lean = q.lean;
    H.tube = S.tube;
    H.air = S.state === DOING.air;
    H.down = S.state === DOING.down;
    let c = 0;
    for (const p of this.at.crowds) {
      const dx = p.x - cam[0];
      const dz = p.z - cam[2];
      c += p.n / (200 + dx * dx + dz * dz);
    }
    H.crowd = Math.min(1, c);
    this.sound.frame(dtMs, H, quiet);
  }

  /* ---------------------------------------------------------------- */
  /* The lens                                                          */
  /* ---------------------------------------------------------------- */

  lens(dt, first) {
    const S = this.people.self;
    if (this.camMode === 'friend' && !first) {
      const f = this.filmers.get(this.friend);
      if (f && performance.now() - f.at < FILMER_GONE_MS) {
        this.through(f.x, f.y, f.z, f.q, f.bot, S.x, S.y + 1, S.z);
        return;
      }
      this.camMode = 'chase';
      this.off = null;
    }
    if (this.camMode === 'board' && S.on && S.state !== DOING.down && S.state !== DOING.tow) {
      this.board(dt, S);
      return;
    }
    this.chase(dt, S);
  }

  /*
   * THE BOT QUAD. It hangs off the surfer and not off the world: what is
   * eased is where it hangs, so it is never behind them and never swings.
   * Out from the face and back down the line, so the lip is over one
   * shoulder and what is coming is over the other. In a barrel it is in
   * there too, behind them, looking out at the light.
   */
  chase(dt, S) {
    const B = this.at.brk;
    const kind = S.tube ? 'tube' : (S.state === DOING.tow ? 'tow' : (S.state === DOING.air ? 'air' : (S.state === DOING.down ? 'down' : (S.state === DOING.out ? 'out' : 'ride'))));
    const H = HANG[kind];
    const m = this.model;
    this.useQuat = false;
    const big = 0.82 + B.size.h * 0.014;
    /* the nose has a little of the say in where it looks from */
    const w = kind === 'ride' ? clamp((1 - S.fz) * 0.5, 0, 0.75) : 0;
    const tx = H[0] * big + w * 2.5;
    const ty = H[1] * big + (kind === 'ride' ? 1.6 * clamp(0.45 - m.high, -0.5, 0.45) : 0);
    const tz = H[2] * big + w * 2.8;
    if (!this.off) {
      this.off = [tx, ty, tz];
      this.look = [0, 1, 3.2];
    }
    const k = 1 - Math.exp(-dt * (kind === 'tube' ? 4.2 : 2.6));
    this.off[0] += (tx - this.off[0]) * k;
    this.off[1] += (ty - this.off[1]) * k;
    this.off[2] += (tz - this.off[2]) * k;
    const cam = this.cam;
    cam[0] = S.x + this.off[0];
    cam[1] = S.y + this.off[1];
    cam[2] = S.z + this.off[2];
    this.dry(cam, S, kind === 'tube');
    /* looking past them down the line: at the shoulder in the open, at the
     * way out in a barrel */
    const lx = kind === 'tube' ? -0.2 : -0.5 - 0.6 * w;
    const ly = kind === 'tube' ? 0.95 : 1.15;
    const lz = kind === 'tube' ? 5 : (kind === 'down' ? 0 : 3.4);
    const j = 1 - Math.exp(-dt * 5);
    this.look[0] += (lx - this.look[0]) * j;
    this.look[1] += (ly - this.look[1]) * j;
    this.look[2] += (lz - this.look[2]) * j;
    cam[3] = S.x + this.look[0];
    cam[4] = S.y + this.look[1];
    cam[5] = S.z + this.look[2];
    const fast = clamp((m.rel - 10) / 14, 0, 1);
    const want = FOV + FOV_FAST * fast + (kind === 'tube' ? 9 : 0);
    this.fov += (want - this.fov) * (1 - Math.exp(-dt * 4));
    this.jolt(dt, cam, S.tube ? clamp((m.ph - 1) / 1.2, 0, 1) * 0.35 : 0);
  }

  /* A landing, a wipeout and a barrel closing are felt in the lens: where it
   * looks is knocked a hand's breadth about, and never when it is seen. */
  jolt(dt, cam, always) {
    this.shake *= Math.exp(-dt * 4.5);
    const a = Math.max(this.shake, always);
    if (this.still || a < 0.02) {
      return;
    }
    const t = this.t * 31;
    cam[3] += Math.sin(t * 1.3) * 0.16 * a;
    cam[4] += (Math.sin(t) + Math.sin(t * 2.17)) * 0.13 * a;
    cam[5] += Math.sin(t * 0.83 + 1) * 0.12 * a;
  }

  /* Never under the water, or in it: up out of the face, or in a barrel in
   * toward the surfer until there is room. */
  dry(cam, S, inside) {
    const B = this.at.brk;
    const D = B.depth(cam[0], cam[1], cam[2], this.t);
    if (inside) {
      for (let u = 0.86; D.wet && u > 0.3; u -= 0.14) {
        cam[0] = S.x + (cam[0] - S.x) * u;
        cam[1] = S.y + 0.9 + (cam[1] - S.y - 0.9) * u;
        cam[2] = S.z + (cam[2] - S.z) * u;
        B.depth(cam[0], cam[1], cam[2], this.t);
      }
      return;
    }
    const under = D.wet ? D.top : D.under;
    if (cam[1] < under + 0.9) {
      cam[1] = under + 0.9;
    }
  }

  /*
   * THE BOARD: the surfer's own eyes. The head goes where the board goes and
   * looks where it is pointed, held up a little toward level.
   */
  board(dt, S) {
    const L = this.head || (this.head = { f: new THREE.Vector3(), n: new THREE.Vector3(), ready: false });
    const k = L.ready && dt > 0 ? 1 - Math.exp(-dt * 9) : (L.ready ? 0 : 1);
    L.ready = true;
    /* the eyes go down the line, where the wave is going, more than the board
     * does: in the barrel that is the way out of it */
    this.v3.set(S.fx + (S.tube ? 0.35 : 0), S.fy * (S.tube ? 0.15 : 0.5), S.fz + (S.tube ? 1.6 : 0.55)).normalize();
    L.f.lerp(this.v3, k).normalize();
    this.v3.set(S.nx * 0.45, S.ny * 0.45 + 0.55, S.nz * 0.45).normalize();
    L.n.lerp(this.v3, k).normalize();
    const tall = 1.8 - 0.5 * this.people.all[this.people.SELF].s[0];
    const cam = this.cam;
    cam[0] = S.x + S.nx * tall + S.fx * 0.3;
    cam[1] = S.y + S.ny * tall + S.fy * 0.3;
    cam[2] = S.z + S.nz * tall + S.fz * 0.3;
    this.v3.copy(L.f).multiplyScalar(8);
    this.fv.set(cam[0], cam[1], cam[2]);
    this.v3.add(this.fv).addScaledVector(L.n, S.tube ? 0.3 : -1.9);
    cam[3] = this.v3.x;
    cam[4] = this.v3.y;
    cam[5] = this.v3.z;
    this.fm.lookAt(this.fv, this.v3, L.n);
    this.quat.setFromRotationMatrix(this.fm);
    this.useQuat = true;
    this.fov = FOV_BOARD;
  }

  aim(camera) {
    if (this.useQuat) {
      camera.quaternion.copy(this.quat);
    }
    if (this.edit && this.hud && !this.hud.panel.hidden && camera.aspect > 1.2) {
      /* the results are on the left: the surfer goes in the right of it */
      camera.rotateY(Math.atan(Math.tan((this.fov * Math.PI) / 360) * camera.aspect * 0.42));
    }
    if (Math.abs(camera.fov - this.fov) > 0.02) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }

  /* ---------------------------------------------------------------- */
  /* The film                                                          */
  /* ---------------------------------------------------------------- */

  /*
   * THE EDIT: the heat's waves one after another on the film's own clock,
   * seconds, `at` a moment of it. A friend's footage where they had the
   * surfer in frame, and the bot quad's shots by turns between.
   */
  startEdit() {
    const T = this.take;
    if (T.length < 20) {
      return;
    }
    this.people.alone(true);
    /* each wave from a moment before the rope is let go */
    const keep = [];
    let clock = 0;
    let was = null;
    for (let i = 0; i < T.length; i += 1) {
      const q = T[i];
      const soon = T[i + 45];
      if (q.since < 0 && !(soon && soon.w === q.w && soon.since >= 0)) {
        continue;
      }
      if (q.since >= 0 && q.state >= DOING.down && q.over === undefined) {
        q.over = was && was.w === q.w && was.over !== undefined ? was.over + (q.t - was.t) : 0;
      }
      if (q.over > 2.4) {
        continue;
      }
      clock += was && was.w === q.w ? q.t - was.t : (was ? 0.001 : 0);
      q.at = clock;
      q.cutIn = !was || was.w !== q.w;
      keep.push(q);
      was = q;
    }
    if (keep.length < 20) {
      return;
    }
    this.film = keep;
    this.edit = {
      t: 0, end: clock, i: 0, rate: 1, view: 0, set: -1, by: new Set(), q: {},
    };
    this.plan();
    this.held = true;
    this.off = null;
  }

  plan() {
    const F = this.film;
    let set = 0;
    let turn = 0;
    let from = 0;
    let was = '';
    for (let i = 0; i < F.length; i += 1) {
      const q = F[i];
      const friend = q.f ? `f${q.f.id}` : '';
      const what = friend || (q.tube ? 'tube' : 'run');
      if (q.cutIn || what !== was || q.at - from > (friend ? 6.5 : SHOT_S)) {
        /* a change too soon to be a shot is not one */
        if (!q.cutIn && q.at - from < 0.9 && what !== was && !friend) {
          q.set = set;
          q.shot = F[i - 1].shot;
          q.cut = F[i - 1].cut;
          continue;
        }
        set += 1;
        turn += 1;
        from = q.at;
        was = what;
      }
      q.set = set;
      q.cut = Boolean(friend);
      q.shot = friend ? '' : (was === 'tube' ? (turn % 2 ? 'tube' : 'mouth') : TURNS[turn % TURNS.length]);
      if (q.shot === 'boat' && F.slice(i, i + Math.ceil(SHOT_S * 30)).some((f) => f.u > 73)) {
        /* over the back or off the lip, and the ski in front would see only
         * the wall */
        q.shot = 'high';
      }
      if (friend) {
        this.edit.by.add(q.f.name);
      }
    }
  }

  playEdit(dt) {
    const e = this.edit;
    const F = this.film;
    e.t = this.screen ? Math.min(e.end, e.t + dt * e.rate) : e.t + dt * e.rate;
    if (F[e.i].at > e.t) {
      e.i = 0;
    }
    while (e.i + 1 < F.length && F[e.i + 1].at <= e.t) {
      e.i += 1;
    }
    const a = F[e.i];
    const b = F[Math.min(F.length - 1, e.i + 1)];
    const jump = b.w !== a.w;
    const u = jump || b.at <= a.at ? 0 : clamp((e.t - a.at) / (b.at - a.at), 0, 1);
    const mix = (k) => a[k] + (b[k] - a[k]) * u;
    const S = this.people.self;
    this.t = mix('t');
    S.on = true;
    S.k = a.k;
    S.x = mix('x') + this.at.brk.crestX(a.k, this.t);
    const flip = a.fx * b.fx + a.fy * b.fy + a.fz * b.fz < 0;
    for (const k of ['fx', 'fy', 'fz']) {
      S[k] = flip ? a[k] : mix(k);
    }
    for (const k of ['y', 'z', 'nx', 'ny', 'nz', 'vx', 'vy', 'vz', 'crouch', 'lean', 'yaw', 'rel', 'u']) {
      S[k] = mix(k);
    }
    S.state = a.state;
    S.tube = a.tube;
    S.grab = a.grab;
    S.claim = a.claim;
    S.since = a.since;
    S.z0 = a.z0;
    Object.assign(e.q, {
      rel: S.rel, h: a.h, ph: a.ph, lean: S.lean,
    });
    const head = e.view === 1;
    const credit = a.cut && !head ? `Filmed by ${a.f.name}` : '';
    if (this.hud && this.hud.last.credit !== credit) {
      this.hud.last.credit = credit;
      this.hud.credit.textContent = credit;
    }
    if (head && a.state !== DOING.down) {
      this.board(dt, S);
    } else if (a.cut && !head) {
      const g = a.f;
      const h = b.cut && b.set === a.set ? b.f : g;
      const v = h === g ? 0 : u;
      this.fq.fromArray(g.q).slerp(this.fl.fromArray(h.q), v);
      this.through(g.x + (h.x - g.x) * v, g.y + (h.y - g.y) * v, g.z + (h.z - g.z) * v, this.fq, g.bot, S.x, S.y + 1, S.z);
    } else {
      this.shoot(SHOTS[head ? 'chase' : a.shot] || SHOTS.chase, a, S, dt, e);
    }
    if (this.screen) {
      this.screen.frame(e.t * 1000, credit || (head ? 'Board cam' : 'Filmed by the bot quad'));
      if (e.t >= e.end && e.rate > 0) {
        this.screen.over();
      }
    } else if (e.t >= e.end + 1) {
      e.t = 0;
      e.i = 0;
    }
  }

  /* One of the bot quad's: hung off the surfer, drifting in a little. */
  shoot(W, a, S, dt, e) {
    const B = this.at.brk;
    const cam = this.cam;
    this.useQuat = false;
    this.fov = W.fov;
    const fresh = e.set !== a.set;
    if (fresh) {
      e.set = a.set;
      e.from = a.at;
      this.off = null;
    }
    if (!W.at) {
      /* a ski out on the shoulder with a long lens, on the swell: it keeps
       * its distance, and the lens keeps the wave's height in the frame */
      cam[1] = 4.5 + 0.5 * Math.sin(this.t * 0.9);
      cam[2] = Math.min(240, S.z + 64);
      /* clear of the same wave's front further down the line, which bows */
      cam[0] = S.x + 34 + Math.max(0, B.bow(S.z) - B.bow(cam[2]));
      const far = Math.hypot(cam[0] - S.x, cam[2] - S.z);
      this.fov = (360 / Math.PI) * Math.atan((B.size.h * 0.62) / far);
    } else {
      const drift = 1 - 0.05 * clamp((e.t - e.from) / SHOT_S, 0, 1.4);
      const big = 0.82 + B.size.h * 0.014;
      const o = W.at.map((v) => v * drift * big);
      if (!this.off) {
        this.off = o;
      }
      cam[0] = S.x + o[0];
      cam[1] = S.y + o[1];
      cam[2] = S.z + o[2];
    }
    this.dry(cam, S, W === SHOTS.tube);
    cam[3] = S.x + W.look[0];
    cam[4] = S.y + W.look[1];
    cam[5] = S.z + W.look[2];
  }

  watch() {
    if (!this.edit || this.screen || typeof document === 'undefined') {
      return;
    }
    const H = this.hud;
    const e = this.edit;
    H.panel.hidden = true;
    const top = () => {
      e.i = 0;
      e.set = -1;
      this.off = null;
      if (this.head) {
        this.head.ready = false;
      }
      this.people.filmCut();
    };
    e.t = 0;
    e.view = 0;
    e.rate = 1;
    top();
    const F = this.film;
    const by = [...e.by];
    this.screen = new FilmScreen(this.env.root || H.box.parentNode, {
      kicker: 'Your heat',
      title: this.course.name,
      line: by.length ? `Filmed by ${by.length > 1 ? `${by.slice(0, -1).join(', ')} and ${by[by.length - 1]}` : by[0]}` : `${this.result.size}, ${mark(this.result.total)}`,
      ms: e.end * 1000,
      cuts: F.filter((q, i) => i > 0 && q.set !== F[i - 1].set).map((q) => q.at * 1000),
      views: ['The edit', 'Board cam'],
      canvas: this.env.canvas,
      audio: this.env.audio,
      file: `webFPV ${this.course.name} ${mark(this.result.total)}`,
    }, {
      seek: (t) => {
        e.t = t / 1000;
        top();
      },
      play: (on) => {
        e.rate = on ? 1 : 0;
      },
      view: (i) => {
        e.view = i;
        e.set = -1;
        if (this.head) {
          this.head.ready = false;
        }
      },
      close: () => this.unwatch(),
    });
  }

  unwatch() {
    if (!this.screen) {
      return;
    }
    this.screen.dispose();
    this.screen = null;
    this.held = true;
    if (this.edit) {
      this.edit.rate = 1;
      this.edit.view = 0;
      this.edit.set = -1;
      this.showPanel();
    }
  }

  /* ---------------------------------------------------------------- */

  paint() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const m = this.model;
    const L = H.last;
    const put = (k, node, text) => {
      if (L[k] !== text) {
        L[k] = text;
        node.textContent = text;
      }
    };
    const flag = (k, node, cls, on) => {
      if (L[k] !== on) {
        L[k] = on;
        node.classList.toggle(cls, on);
      }
    };
    flag('replay', H.box, 'is-edit', Boolean(this.edit));
    flag('over', H.box, 'is-over', this.state === 'over');
    if (this.edit) {
      H.wipe.hidden = true;
      L.wipe = -1;
      return;
    }
    put('best', H.best, `Wave ${Math.min(WAVES, this.wave + 1)} of ${WAVES}, ${SET[((m.k % SET.length) + SET.length) % SET.length].name}`);
    put('time', H.time, mark(this.state === 'over' ? this.marks[this.marks.length - 1] : this.card.with(m.tube > 0.45 ? m.tubeWorth() : 0, m.ride)));
    const h = heatOf(this.marks);
    put('split', H.split, this.marks.length ? `Best ${COUNT} so far: ${mark(h.total)}` : `${this.at.brk.size.name}, ${MODE_NAMES[this.mode]}`);
    put('speed', H.speed, String(Math.round(m.speed * 3.6)));
    put('style', H.style, m.tube > 0 ? `Barrel ${m.tube.toFixed(1)}` : (this.pumpMs > 0 ? 'Pump' : ''));
    const fl = Math.round(this.card.flow(m.ride) * 40) / 40;
    if (L.fl !== fl) {
      L.fl = fl;
      H.fill.style.transform = `scaleX(${fl})`;
      put('times', H.times, fl > 0 ? `x${this.card.times(m.ride).toFixed(1)}` : '');
    }
    flag('full', H.flow, 'is-full', fl > 0.95);
    /* the meter: five phases of shoulder, then the lip is on them */
    const u = Math.round(clamp((m.ph + 4.2) / 5.6, 0, 1) * 100);
    if (L.u !== u) {
      L.u = u;
      H.dot.style.left = `${u}%`;
    }
    flag('hot', H.meter, 'is-hot', m.ph > -1.3 && m.ph < 0.25);
    flag('now', H.meter, 'is-now', m.ph >= 0.25 && m.tube === 0);
    /* the white water that wipes one wave off and the next one on */
    const w = this.state === 'over' ? clamp((this.overMs - (this.fell ? 2300 : 3500)) / 600, 0, 1) : clamp(1 - (this.t - this.startAt) / 0.5, 0, 1);
    const wipe = Math.round(w * 40) / 40;
    if (L.wipe !== wipe) {
      L.wipe = wipe;
      H.wipe.style.setProperty('--w', String(wipe));
      H.wipe.hidden = wipe <= 0;
    }
    const sit = this.state === 'sit' ? `The next wave is coming: ${Math.max(1, Math.ceil(this.startAt - this.t))}` : this.coach();
    if (L.tip !== sit) {
      L.tip = sit;
      H.tip.textContent = sit;
      H.tip.hidden = !sit;
    }
    const Q = this.lesson;
    const move = this.state === 'tow' || this.state === 'ride' ? Q.now : null;
    if (L.move !== move) {
      L.move = move;
      const w = MOVES.find((x) => x.id === move);
      H.learn.hidden = !w;
      if (w) {
        H.cap.textContent = this.hand(w.key) + (w.then ? ` + ${this.hand(w.then)}` : '');
        H.words.textContent = w.says;
      }
    }
    if (move) {
      const ring = Math.round(Q.ring * 48) / 48;
      if (L.ring !== ring) {
        L.ring = ring;
        H.ring.style.setProperty('--r', `${ring * 360}deg`);
      }
      flag('ticked', H.learn, 'is-done', Q.tick > 0);
    }
    put('note', H.note, this.noteMs > 0 ? this.note : '');
    const show = this.flashMs > 0 ? this.flash : '';
    if (L.flash !== show) {
      L.flash = show;
      H.flash.textContent = show;
      H.flash.classList.toggle('is-on', Boolean(show));
      if (show && this.gain) {
        H.flash.append(el('small', '', this.gain));
      }
      this.gain = '';
    }
  }

  dispose() {
    if (this.screen) {
      this.screen.dispose();
      this.screen = null;
    }
    const P = this.people;
    P.self.on = false;
    P.keep(null);
    P.alone(false);
    P.filmCut();
    this.at.clock.from = null;
    this.at.clock.t = this.t;
    if (this.sound) {
      this.sound.dispose();
    }
    if (this.hud) {
      this.hud.box.remove();
    }
    void C_FACE;
  }
}
