/*
 * lesson.js: how to drive and how to ride, taught by doing it, the way the
 * surf teaches it (surflesson.js): one move at a time, the button for it with
 * a ring round it, and the ring fills only as the move is really made. The
 * race cars, the drift cars and the bikes put a page of keys on the screen
 * for seven seconds, and whoever had not learnt it by then had not learnt it.
 *
 * A move is asked of the GAME and never of the button: the brake is learnt
 * when a bend was slowed down for, not when the key went down. `made` says
 * how much of it is done, nought to one, and is asked once a frame of the one
 * move that is on the card and of no other. What is over in a moment (another
 * camera, back on the road, a landing) the game says itself: did(id).
 *
 * GETTING BACK is asked for when it is of use, which is once the car is stuck
 * or round, because it costs a run and nobody is asked to spend theirs. Who
 * never needed it is told of it at the end, on the card that says that is all.
 *
 * AND THEN IT GOES. A move that is not made is up for eight seconds and leaves
 * the top of the picture to the road; it is back as soon as it is begun, and
 * now and then until it is learnt.
 *
 * The card is the surf's own, by its own classes, and stands where the surf's
 * does. It is written to when the move, the hands or a step of the ring is
 * another, and with the lesson done there is none of it on the page.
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
import { KINDS, actionsFor, nameOf } from '../input/rig.js';

const clamp = (v) => (v < 0 ? 0 : (v > 1 ? 1 : v));

/* How long a move stays up, ticked, before the next, and how long the last
 * card does, s. */
const SHOWN = 1.1;
const BYE = 4.5;
/* How long a move that is not being made stays up, s, and then how long the
 * road has the top of the picture to itself before it is said again, and for
 * how long. It is back at once when the move is begun, for the ring to fill. */
const UP = 8;
const AWAY = 26;
const AGAIN = 6;
const BEGUN = 3;
/* How long one that asks for no driving stays up unanswered, s. */
const TOLD = 9;
/* How long whoever is stuck or round is offered the way back, s. */
const OFFER = 2.5;
/* The runs a lesson is carried on over, for whoever leaves some of it: after
 * that they are driving how they want to. */
const RUNS = 3;
/* and with one that is not left up, how long the road is clear between two */
const CLEAR = 2.5;
const OVER = -1;

/* A turn made with the player's own hands, rad, one way and all of it on the
 * road: this much is a bend and cannot be done on a straight. */
function turned(L, dt, steer, yaw, good) {
  const side = steer > 0.1 ? 1 : (steer < -0.1 ? -1 : 0);
  if (!good || (side && side !== L.side)) {
    L.side = side;
    L.sum = 0;
  }
  if (side && good) {
    L.sum += Math.abs(yaw) * dt;
  }
  return L.sum;
}

/* Slowed down by the player's own brake: how much of what it takes, from
 * where the brake went on. */
function slowed(L, brake, v, least, share) {
  if (brake > 0.15) {
    L.from = L.from || v;
  } else if (brake < 0.05) {
    L.from = 0;
  }
  return L.from ? (L.from - v) / Math.max(least, L.from * share) : 0;
}

/* A bend within `reach` metres of a race car, or the one it is in. */
function bendAhead(g, reach) {
  const { R } = g;
  const { i } = g.player.at;
  for (let q = 0; q * R.step < reach; q += 1) {
    const k = R.k[(i + q) % R.n];
    if (k > 0.0035 || k < -0.0035) {
      return true;
    }
  }
  return false;
}

/*
 * THE MOVES. `key` is what does it, which capOf writes as the player's own
 * key, button or stick. `says` is given the lesson, for the two or three that
 * are another thing with less help. `skip` where there is no such move with
 * what is picked, `after` while another has to come first, and `when` for one
 * that is only asked for in need.
 */
export const GT_MOVES = [
  {
    id: 'go',
    key: 'gas',
    says: (L) => (L.waiting ? 'Hold it when the lights go out' : 'Hold it to go'),
    made: (g, L, dt) => {
      L.sum += L.gas > 0.4 && g.race.phase === 'race' && g.player.speed > 12 ? dt : 0;
      return L.sum / 1.2;
    },
  },
  {
    id: 'brake',
    key: 'brake',
    /* a car that brakes by itself is steered first: it came to every bend with
     * this on the screen, had slowed for it, and nobody was shown how to turn */
    after: (L) => L.easy && !L.done.has('steer') && !L.left.has('steer'),
    says: (L) => (L.easy ? 'Brake before the bend. The car helps if you are late' : 'Brake before the bend, while you are still straight'),
    made: (g, L) => {
      const r = slowed(L, L.brake, g.player.speed, 4, 0.14);
      return r > 0 && !g.player.isOff && bendAhead(g, 140) ? r : 0;
    },
  },
  {
    id: 'steer',
    key: 'steer',
    says: () => 'Turn through the bend, and stay on the road',
    made: (g, L, dt) => turned(L, dt, L.steer, g.player.model.yawRate, !g.player.isOff && g.player.speed > 8) / 0.6,
  },
  {
    id: 'gears',
    key: 'gears',
    skip: (g) => !g.prefs.manual,
    says: () => 'Up a gear as it revs, down a gear for a bend',
    made: (g, L) => {
      const { gear } = g.player.model;
      if (L.gear && g.player.speed > 8) {
        L.up = L.up || gear > L.gear;
        L.down = L.down || gear < L.gear;
      }
      L.gear = gear;
      return (L.up ? 0.5 : 0) + (L.down ? 0.5 : 0);
    },
  },
  { id: 'view', key: 'view', says: () => 'See it from another camera' },
  {
    id: 'again',
    key: 'restart',
    when: (g) => g.player.isOff || g.player.wrong > 1.2 || (g.race.clock > 4 && g.player.speed < 1.5),
    says: () => 'Stuck? This puts you back on the road',
    bye: 'That is all of it. This puts you back on the road',
  },
];

const SLID = {
  id: 'slide',
  key: 'steer',
  says: (L) => (L.easy ? 'Keep the gas on and steer into the bend: it slides' : (L.who === 'wheel' ? 'Steer the way you slide, and hold it with the gas' : 'Steer further for more slide, and less for less')),
  made: (g, L) => {
    const j = g.me.judge;
    return j.sliding && j.under === 0 && (L.steer > 0.1 || L.steer < -0.1 || j.slideMs > 300) ? 0.3 + (0.7 * j.slideMs) / 400 : 0;
  },
};
const PULL = {
  id: 'hand',
  key: 'hand',
  says: () => 'Going into a bend, steer and tap it: the tail comes round',
  made: (g, L, dt) => {
    /* pulled with the car still going where it points, and then it slides.
     * Tapped, for one that is held only stops the car */
    const slip = Math.abs(g.me.car.slip);
    if (L.hand > 0.5 && slip < 0.26 && g.me.car.speed > 6) {
      L.sum = 1.8;
    }
    L.sum -= dt;
    return L.sum > 0 ? 0.4 + clamp((slip - 0.05) / 0.3) * 0.6 : 0;
  },
};
const HELD = {
  id: 'hold',
  key: 'gas',
  says: (L) => (L.waiting ? 'Hold it to set off' : 'Stay on the gas and keep it sliding for two seconds'),
  made: (g) => (g.me.judge.sliding && g.me.judge.under === 0 ? g.me.judge.slideMs / 2000 : 0),
};
const OFF_THE_LINE = {
  id: 'go',
  key: 'gas',
  says: () => 'Hold it to set off',
  made: (g, L) => (g.state === 'run' && L.gas > 0.2 ? g.me.car.speed / 8 : 0),
};
const DRIFT_VIEW = { id: 'view', key: 'view', says: () => 'See it from another camera' };
const DRIFT_AGAIN = {
  id: 'again',
  key: 'restart',
  when: (g) => g.state === 'run' && (g.me.judge.spun || (g.runMs > 3000 && g.me.car.speed < 1)),
  says: () => 'Round or stuck? This starts you again',
  bye: 'That is all of it. This starts you again, any time',
};
/* With the help that throws it in for them a slide is what comes first, and
 * without it nothing slides until the hand brake has been pulled. */
export const DRIFT_MOVES = [OFF_THE_LINE, SLID, HELD, PULL, DRIFT_VIEW, DRIFT_AGAIN];
export const DRIFT_OWN_MOVES = [OFF_THE_LINE, PULL, SLID, HELD, DRIFT_VIEW, DRIFT_AGAIN];

export const RIDE_MOVES = [
  {
    id: 'go',
    key: 'gas',
    says: () => 'Hold it to pedal, and drop in',
    made: (g, L) => (g.state === 'run' && L.gas > 0.2 ? g.model.v / 5 : 0),
  },
  {
    id: 'steer',
    key: 'steer',
    says: () => 'Lean into the bend, and hold it',
    made: (g, L, dt) => {
      const m = g.model;
      return turned(L, dt, L.steer, m.turnRate || 0, !m.air && !(m.down > 0) && m.v > 3 && (m.bend || 0) * L.steer > 0) / 0.5;
    },
  },
  {
    id: 'brake',
    key: 'brake',
    says: (L) => (L.easy ? 'Brake before a bend. The bike helps if you are late' : 'Brake before the bend, then lean in'),
    made: (g, L) => {
      const m = g.model;
      const r = m.air || m.down > 0 ? 0 : slowed(L, L.brake, m.v, 1.5, 0.22);
      return r > 0 && m.cornerSpeed(m.s, 40) < 40 ? r : 0;
    },
  },
  {
    id: 'jump',
    key: 'hand',
    says: () => 'Hold it, let go at the edge, and land it straight',
    made: (g, L) => (L.popped ? 0.75 : (g.model.air ? 0 : 0.5 * g.model.load)),
  },
  {
    id: 'pump',
    key: 'hand',
    says: () => 'Hold it, and let go in a dip: it pushes you on',
    made: (g) => (g.model.air ? 0 : 0.8 * g.model.load),
  },
  {
    id: 'stunt',
    key: 'hand',
    says: () => 'Hold it again in the air: hands off. Let go to land',
    made: (g) => g.model.stunt || 0,
  },
  { id: 'view', key: 'view', says: () => 'See it from another camera' },
  {
    id: 'again',
    key: 'restart',
    /* never asked for on a hill, only told of */
    when: () => false,
    bye: 'That is all of it. This starts you again from the top',
  },
];

export class Lesson {
  /* `P` is the game's prefs, where what is learnt is kept: `learnt` the ids,
   * and `lesson` how many runs it has been carried on over, OVER once there is
   * no more of it. `patience` is how long, s, a move nobody makes stays on the
   * screen: then the next has its turn, and this one its own again on the next
   * run. Left out, it stays until it is made. */
  constructor(moves, P, patience = Infinity) {
    this.moves = moves;
    this.patience = patience;
    this.left = new Set();
    this.clear = 0;
    this.P = P;
    this.done = new Set((Array.isArray(P.learnt) ? P.learnt : []).filter((id) => moves.some((m) => m.id === id)));
    this.now = null;
    this.ring = 0;
    this.tick = 0;
    this.bye = false;
    this.need = 0;
    /* what the player's own hands ask for, before any help has had it, and
     * how much help that is: the game's to say, each frame */
    this.gas = 0;
    this.brake = 0;
    this.steer = 0;
    this.hand = 0;
    this.who = 'keys';
    this.easy = false;
    this.waiting = false;
    /* whether a key has been pressed: until one is, a pad on the desk is what
     * they are holding */
    this.keyed = false;
    this.popped = false;
    this.fresh();
  }

  fresh() {
    this.sum = 0;
    this.side = 0;
    this.from = 0;
    this.gear = 0;
    this.told = 0;
    this.seen = UP;
    this.quiet = 0;
    this.up = false;
    this.down = false;
    this.ring = 0;
  }

  /* Another run: what was left on the last one is asked for again. */
  again() {
    this.left.clear();
    this.clear = 0;
  }

  /* Whether a move is one of this lesson's, with what is picked. */
  has(m, g) {
    return !(m.skip && m.skip(g)) && (!m.when || this.done.has(m.id) || this.now === m);
  }

  /* Whether there is a card to be read: a line that has been up for as long as
   * it takes to read it twice is in the way of the road. */
  get said() {
    return Boolean(this.now) && (this.seen > 0 || this.tick > 0);
  }

  get over() {
    return this.P.lesson === OVER;
  }

  finish() {
    this.P.lesson = OVER;
    this.P.learnt = this.moves.map((m) => m.id);
  }

  /* Said by the game as it happens. True if it is new. */
  did(id) {
    if (this.over || this.done.has(id) || !this.moves.some((m) => m.id === id)) {
      return false;
    }
    this.done.add(id);
    this.P.learnt = [...this.done];
    if (this.now && this.now.id === id) {
      this.tick = SHOWN;
      this.ring = 1;
    }
    this.heard = true;
    return true;
  }

  next(g, dt) {
    const M = this.moves;
    let first = null;
    for (let i = 0; i < M.length; i += 1) {
      const m = M[i];
      if (this.done.has(m.id) || this.left.has(m.id) || (m.skip && m.skip(g)) || (m.after && m.after(this))) {
        continue;
      }
      if (m.when) {
        /* not for one wheel on the grass: it has lasted */
        this.off = m.when(g) ? (this.off || 0) + dt : 0;
        this.need = this.off > 1.3 ? OFFER : this.need - dt;
        if (this.need > 0) {
          return m;
        }
      } else if (!first) {
        first = m;
      }
    }
    return first;
  }

  /* Once a frame, `dt` in seconds. True when something was learnt. */
  look(g, dt) {
    let learnt = Boolean(this.heard);
    if (this.patience < Infinity) {
      /* the clock that takes a car's card away and brings it back is not for a
       * lesson that moves on to the next instead */
      this.seen = Infinity;
    }
    this.heard = false;
    if (this.tick > 0) {
      this.tick -= dt;
      if (this.tick > 0) {
        return learnt;
      }
      if (this.bye) {
        this.now = null;
        this.finish();
        return true;
      }
      this.rest();
    }
    if (this.clear > 0) {
      this.clear -= dt;
      return learnt;
    }
    const m = this.next(g, dt);
    if (!m && this.left.size) {
      this.now = null;
      return learnt;
    }
    if (!m) {
      const last = this.moves[this.moves.length - 1];
      if (this.done.has(last.id)) {
        this.now = null;
        this.finish();
      } else {
        this.bye = true;
        this.now = last;
        this.ring = 1;
        this.tick = BYE;
      }
      return true;
    }
    if (m !== this.now) {
      this.now = m;
      this.fresh();
    }
    /* a thing that is only told, and not done with the car, has been read by
     * now: a run is a minute and a half and the card was over all of it */
    this.told += dt;
    if (!m.made && this.told > TOLD) {
      this.did(m.id);
      this.heard = false;
      return true;
    }
    const r = m.made ? clamp(m.made(g, this, dt)) : 0;
    if (r > this.ring + 0.01 && r > 0.06) {
      this.seen = Math.max(this.seen, BEGUN);
    }
    if (this.seen > 0) {
      this.seen -= dt;
      this.quiet = 0;
    } else {
      this.quiet += dt;
      if (this.quiet > AWAY) {
        this.seen = AGAIN;
      }
    }
    /* up at once, and back down as slowly as a hand has it again */
    this.ring = r > this.ring ? r : this.ring + (r - this.ring) * Math.min(1, dt * 5);
    if (r >= 1) {
      this.did(m.id);
      this.heard = false;
      learnt = true;
    } else if (this.told > this.patience && r < 0.5 && m !== this.moves[0]) {
      /* the first is what gets them going, and stays */
      this.left.add(m.id);
      this.rest();
    }
    return learnt;
  }

  /* Nothing on the screen for a moment, for a game that asked for that. */
  rest() {
    if (this.patience < Infinity) {
      this.now = null;
      this.clear = CLEAR;
    }
  }

  /* The end of a run with some of it still to learn. */
  ran() {
    this.seen = UP;
    this.P.lesson = (this.P.lesson || 0) + 1;
    if (this.P.lesson >= RUNS) {
      this.finish();
    }
  }
}

/* A lesson for this player, or none: `drove` is whether they were driving
 * here before there was one. */
export function lessonFor(moves, P, drove, patience) {
  if (P.lesson === undefined && drove()) {
    P.lesson = OVER;
  }
  return P.lesson === OVER ? null : new Lesson(moves, P, patience);
}

/* From the beginning again, for whoever asks to be shown. */
export function teachAgain(P) {
  P.learnt = [];
  P.lesson = 0;
}

/* Of what was kept, the two that are a lesson's. */
export const lessonPrefs = (p) => ({
  lesson: Number.isInteger(p.lesson) && p.lesson >= OVER && p.lesson < RUNS ? p.lesson : undefined,
  learnt: Array.isArray(p.learnt) ? p.learnt.filter((id) => typeof id === 'string').slice(0, 12) : [],
});

/* ------------------------------------------------ what is in the hands */

/* When a real key or a mouse's button was last pressed on this page. A pad
 * walks the menus by itself and leaves no such mark. */
let desk = -1e9;
const DESK_MS = 4000;
if (typeof window !== 'undefined' && window.addEventListener) {
  const at = (e) => {
    if (e.isTrusted && (e.type === 'keydown' || e.pointerType === 'mouse')) {
      desk = performance.now();
    }
  };
  window.addEventListener('keydown', at, { capture: true, passive: true });
  window.addEventListener('pointerdown', at, { capture: true, passive: true });
}

/* Whether whoever is here got here by the keys or the mouse, and that since
 * `at`. */
export const byDesk = (at = -Infinity) => desk > at && performance.now() - desk < DESK_MS;

/* What the player is holding, to be named on the card. A pad or a radio that
 * is there and a keyboard nobody has touched is the pad or the radio; whoever
 * pressed Drive with a key or the mouse is told the keys, though a pad is
 * plugged in too, until the pad is what moves. */
export function handsNow(L, who, rig, touch, keyboard) {
  if (rig.keys.moved) {
    L.keyed = true;
  }
  if (who === 'touch' || (touch && !L.keyed && (who === 'keys' || who === 'radio' || !who))) {
    return 'touch';
  }
  if ((!who || who === 'keys') && !L.keyed) {
    if (L.desk === undefined) {
      L.desk = byDesk();
    }
    return rig.pad.on ? (L.desk ? 'keys' : 'pad') : (keyboard ? 'keys' : 'radio');
  }
  return who || 'keys';
}

/* On glass and on a radio nothing can be moved, and each car has its own. */
const FIXED = {
  touch: {
    steer: 'Drag on the left', brake: 'Brake', hand: 'Hand', view: 'Camera', pause: 'Pause',
  },
  radio: {
    steer: 'Stick left and right', brake: 'Stick back',
  },
  gt: {
    touch: { gas: 'Go', restart: 'Reset' },
    radio: { gas: 'Stick forward', gears: 'Other stick left and right' },
  },
  drift: {
    touch: { gas: 'Gas', restart: 'Restart' },
    radio: { gas: 'Throttle up', hand: 'Stick forward', clutch: 'Other stick left and right' },
  },
  ride: {
    touch: { gas: 'Pedal', hand: 'Hop', restart: 'Restart' },
    radio: { gas: 'Stick forward', hand: 'Throttle up', whip: 'Other stick left and right' },
  },
  surf: {
    touch: { gas: 'Speed', brake: 'Stall', hand: 'Pop', restart: 'Restart' },
    radio: { gas: 'Stick forward', hand: 'Throttle up' },
  },
};
/* A thing bound to an axis has only a number: what it is, is said instead. */
const PLAIN = {
  wheel: { steer: 'Your wheel', gas: 'Gas pedal', brake: 'Brake pedal', gears: 'Paddles', hand: 'Hand brake' },
  stick: { steer: 'Your joystick' },
  mouse: { steer: 'Mouse' },
};

const wordsOf = (rig, id, who) => tr(rig.words(id, who === 'radio' ? 'keys' : who, { or: '|' }).split('|')[0]);

/* The word for a move's key in a car, as it is on what they are holding. */
export function capOf(rig, game, who, key) {
  const own = (FIXED[game][who] && FIXED[game][who][key]) || (FIXED[who] && FIXED[who][key]);
  if (own) {
    return tr(own);
  }
  const plain = PLAIN[who] && PLAIN[who][key];
  if (plain) {
    return tr(plain);
  }
  const keys = who === 'keys' || who === 'mouse' || who === 'radio';
  if (key === 'gears' || (key === 'steer' && keys)) {
    return (key === 'gears' ? ['down', 'up'] : ['left', 'right']).map((id) => wordsOf(rig, id, who)).filter(Boolean).join(' / ') || tr(key === 'gears' ? 'Gears' : 'Steering');
  }
  const a = actionsFor(keys ? 'keys' : who, game).find((q) => q.id === key);
  const w = wordsOf(rig, key, who);
  return /^Axis \d/.test(w) || !w ? tr(a ? nameOf(a, game) : 'Camera') : w;
}

/*
 * EVERY BUTTON OF A CAR, for the page behind the set up page: [what it does,
 * what it is on], where it is on anything, for what is in the hands. `kind` as
 * the rig has it, or 'touch' or 'radio'.
 */
export function carButtons(rig, game, kind, manual) {
  const gears = (id) => (id === 'up' || id === 'down' ? manual : true);
  if (kind === 'touch' || kind === 'radio') {
    const F = { ...FIXED[kind], ...FIXED[game][kind] };
    const rows = actionsFor('pad', game).filter((a) => gears(a.id)).map((a) => {
      const w = F[a.id] || (kind === 'radio' && a.id !== 'pause' ? rig.words(a.id, 'keys') : '');
      return [nameOf(a, game), w];
    }).filter(([, w]) => w);
    if (kind === 'radio') {
      if (manual && F.gears) {
        rows.push(['Gears', F.gears]);
      }
      rows.push(['Pause', 'Esc']);
    }
    return rows.map(([n, w]) => [tr(n), w.split(' / ').map(tr).join(' / ')]);
  }
  const P = PLAIN[kind] || {};
  const rows = [];
  for (const a of actionsFor(kind, game)) {
    if (!gears(a.id) || a.group === 'In the menus' || (kind === 'mouse' && (a.id === 'left' || a.id === 'right'))) {
      continue;
    }
    const w = rig.words(a.id, kind);
    const said = /^Axis \d/.test(w) || (!w && a.id === 'steer') ? (P[a.id] || nameOf(a, game)) : w;
    if (said) {
      rows.push([tr(nameOf(a, game)), said.split(' / ').map(tr).join(' / ')]);
    }
  }
  if (kind === 'mouse') {
    rows.unshift([tr('Steering'), tr('Mouse')]);
  }
  if (kind === 'keys' || kind === 'mouse') {
    rows.push([tr('Pause'), 'Esc']);
  }
  return rows;
}

/* The same on a bike or a board, whose list is their own. `own` is what one of
 * them is called here where its own name says too little, and how its button is
 * said where it is held. A row a pilot cannot do anything about is left out. */
export function bodyButtons(rig, game, kind, own = {}) {
  const F = kind === 'touch' || kind === 'radio' ? { ...FIXED[kind], ...FIXED[game][kind] } : null;
  const rows = [];
  for (const a of actionsFor(F ? 'pad' : kind, game)) {
    /* the two ways a stick goes are the one stick's, unless they are keys */
    const w = F ? F[a.id] || (kind === 'radio' && a.id !== 'pause' ? rig.words(a.id, 'keys') : '') : rig.words(a.id, kind);
    const said = a.id === 'restart' && w && own.restart ? own.restart : (/^Axis \d/.test(w) ? nameOf(a, game) : w).split(' / ').map(tr).join(' / ');
    if (said) {
      rows.push([tr(a.id === 'hand' && own.hand ? own.hand : nameOf(a, game)), said]);
    }
  }
  if (kind === 'keys' || kind === 'radio') {
    rows.push([tr('Pause'), 'Esc']);
  }
  return rows;
}

/* What is in the hands, in a word, for the top of that page. */
export const kindName = (kind) => (kind === 'touch' ? 'Touch screen' : (kind === 'radio' ? 'Radio' : (KINDS.find((k) => k.id === kind) || KINDS[3]).name));

/* ------------------------------------------------------------- the card */

/*
 * Where it stands, over what the surf's own rules in index.html say of the
 * same classes: at the top in the middle, and what is said up there on the
 * way comes under it for as long as it is there. On a phone held upright that is
 * the clock and the speed as well, and the list of who is where and the map
 * wait for the end of it.
 */
const CSS = `
.surf-learn.is-lesson { --ri: #1d1a2b; z-index: 2; box-sizing: border-box; }
.surf-learn.is-lesson .surf-ring b { max-width: 138px; text-wrap: balance; }
.surf-learn.is-lesson .surf-dots { gap: 6px; } .surf-learn.is-lesson .surf-dots i { width: 16px; height: 16px; border-width: 2px; } .surf-learn.is-lesson .surf-dots i.is-done::after { content: ''; display: block; box-sizing: border-box; width: 6px; height: 10px; margin: -1px auto 0; border: solid var(--ri); border-width: 0 3px 3px 0; transform: rotate(42deg); }
/* ("Drag left" is three words in Spanish and four in French, and they ran out of the ring over its line) */
@media (pointer: coarse) { .surf-learn.is-lesson.is-lesson .surf-ring.is-long b { padding: 0 3px; font-size: 11px; line-height: 1; letter-spacing: 0; } }
.gt.is-taught .gt-lights { top: max(15%, 134px); } .gt.is-taught .gt-note { top: 132px; } .gt.is-taught .gt-flag { top: 180px; } .gt.is-taught .gt-delta { top: 228px; } .gt.is-taught .gt-call { top: max(23%, 190px); }
.dr.is-taught .dr-slide { top: 126px; } .dr.is-taught .dr-flash { top: max(29%, 288px); }
.ride-hud.is-bike.is-taught .ride-flash:not(.is-aside) { top: 24%; }
@media (max-height: 480px) { .surf-learn.is-lesson { right: var(--lesson-right, 302px); max-width: calc(100vw - var(--lesson-right, 302px) - 222px); } .surf-learn.is-lesson .surf-ring b { max-width: 84px; }
  /* (Skip beside the dots and not beside the words: in Russian it ran out of the card and lay over Restart) */
  .surf-learn.is-lesson .surf-skip { position: absolute; right: 7px; bottom: 2px; padding: 6px 3px; font-size: 12px; } .surf-learn.is-lesson .surf-dots { gap: 3px; } .surf-learn.is-lesson .surf-dots i { width: 13px; height: 13px; } .surf-learn.is-lesson .surf-dots i.is-done::after { width: 5px; height: 8px; border-width: 0 2px 2px 0; } .ride-hud.is-bike .surf-learn.is-lesson .surf-learn-says { min-width: 200px; }
  /* (what a slide is worth, small between the card and the car: at its own size it lay on the car) */
  .dr.is-taught .dr-slide { top: 103px; transform: scale(.5); } .dr.is-taught .dr-flash { top: 168px; } .dr.is-taught .dr-deg { display: none; } }
/* a small phone has less than the words need between the score and Restart: they ran out over both buttons, and Skip lay under one of them */
@media (max-height: 480px) { .is-bike .ride-t-again:lang(fr) { padding: 9px 6px; font-size: 12px; } }
@media (max-height: 480px) and (max-width: 780px) { .surf-learn.is-lesson { gap: 8px; max-width: calc(100vw - 432px); padding: 4px 8px 4px 5px; } .surf-learn.is-lesson .surf-learn-says { font-size: 13px; line-height: 1.12; } .surf-learn.is-lesson .surf-ring b { max-width: 60px; font-size: 13px; } .surf-learn.is-lesson .surf-dots { gap: 3px; } .surf-learn.is-lesson .surf-dots i { width: 13px; height: 13px; } .surf-learn.is-lesson .surf-dots i.is-done::after { width: 5px; height: 8px; border-width: 0 2px 2px 0; } .surf-learn.is-lesson .surf-ring { min-width: 46px; height: 46px; padding: 4px; }
  .gt.is-taught .gt-tower { display: none; } .gt.is-taught .gt-slip { top: 92px; } .ride-hud.is-bike .surf-learn.is-lesson { max-width: calc(100vw - 324px); } .ride-hud.is-bike .surf-learn.is-lesson .surf-ring b { max-width: 84px; } .ride-hud.is-bike .surf-learn.is-lesson .surf-learn-says { min-width: 206px; } .ride-hud.is-bike.is-taught .ride-top { top: 82px; } .ride-hud.is-bike.is-taught .ride-flash.is-aside { top: 230px; } }
/* drift and GT on a phone on its side: room for the dots and Skip side by side. Where it is crowded (a narrow phone, or a long word
 * on Restart) the clock and the score come down under the card, which runs on to the edge (clearOfRestart) */
@media (max-height: 480px) { :is(.gt, .dr) .surf-learn.is-lesson { max-width: calc(100vw - var(--lesson-right, 302px) - 210px); } :is(.gt, .dr) .surf-learn.is-lesson .surf-learn-says { min-width: 176px; }
  :is(.gt, .dr) .surf-learn.is-lesson .surf-dots { gap: 2px; margin-top: 9px; } :is(.gt, .dr) .surf-learn.is-lesson .surf-dots i { width: 10px; height: 10px; } :is(.gt, .dr) .surf-learn.is-lesson .surf-dots i.is-done::after { width: 3px; height: 6px; }
  :is(.gt, .dr).is-crowded .surf-learn.is-lesson { max-width: calc(100vw - var(--lesson-right, 302px) - 16px); } .gt.is-taught.is-crowded .gt-tower, .dr.is-taught.is-crowded .dr-map { display: none; } .gt.is-taught.is-crowded .gt-slip { top: 92px; } .dr.is-taught.is-crowded .dr-score { top: 96px; } }
/* on a tablet the card runs on to the right edge (index.html's rule for the surf, the same class), so the Assists chip waits under it */
@media (pointer: coarse) and (min-width: 761px) and (max-width: 1100px) and (min-height: 481px) { :is(.gt, .dr).is-taught .ac { top: 186px; } }
@media not all and (pointer: coarse) { @media (max-width: 760px) and (min-height: 481px) { .gt.is-taught .gt-tower { display: none; } } @media (max-width: 560px) and (min-height: 700px) { .ride-hud.is-bike.is-taught .ride-strip { top: 310px; height: 32%; } } }
@media (pointer: coarse) and (orientation: portrait) and (max-width: 700px) {
  .surf-learn.is-lesson { top: 62px; left: 12px; right: 16px; transform: none; max-width: none; }
  .surf-learn.is-lesson .surf-ring b { max-width: 80px; padding: 0 4px; font-size: 14px; } .surf-learn.is-lesson .surf-skip { padding: 5px 2px; }
  .gt.is-taught .gt-tower, .dr.is-taught .dr-map { display: none; }
  /* (drift and GT: Skip beside the dots here too, or long German ran to four lines and lay on the clock) */
  :is(.gt, .dr) .surf-learn.is-lesson .surf-skip { position: absolute; right: 7px; bottom: 3px; padding: 6px 3px; font-size: 12px; } :is(.gt, .dr) .surf-learn.is-lesson .surf-dots { gap: 2px; margin-top: 9px; } :is(.gt, .dr) .surf-learn.is-lesson .surf-dots i { width: 10px; height: 10px; } :is(.gt, .dr) .surf-learn.is-lesson .surf-dots i.is-done::after { width: 3px; height: 6px; } :is(.gt, .dr) .surf-learn.is-lesson .surf-learn-says { min-width: 176px; }
  @media (max-width: 380px) { .surf-learn.is-lesson .surf-skip { position: absolute; right: 7px; bottom: 3px; padding: 6px 3px; font-size: 12px; } .surf-learn.is-lesson .surf-dots { gap: 3px; } .surf-learn.is-lesson .surf-dots i { width: 13px; height: 13px; } .surf-learn.is-lesson .surf-dots i.is-done::after { width: 5px; height: 8px; border-width: 0 2px 2px 0; } .surf-learn.is-lesson .surf-learn-says { min-width: 200px; } }
  .gt.has-touch.is-taught .gt-slip { top: 166px; } .gt.has-touch.is-taught .gt-lights { top: 324px; }
  .gt.is-taught .gt-note { top: 246px; } .gt.is-taught .gt-flag { top: 290px; } .gt.is-taught .gt-delta { top: 336px; } .gt.is-taught .gt-call { top: 300px; }
  .dr.is-taught .dr-score, .dr.is-taught .dr-dial { top: 166px; } .dr.is-taught .dr-slide { top: 278px; } .dr.is-taught .dr-flash { top: 382px; } .dr.is-taught .dr-deg { display: none; }
  .ride-hud.is-bike.is-taught .ride-top { top: 180px; } .ride-hud.is-bike.is-taught .ride-strip { top: 184px; height: 34%; } .ride-hud.is-bike.is-taught .ride-flash:not(.is-aside) { top: 46%; } .ride-hud.is-bike.is-taught .ride-flash.is-aside { top: 314px; }
}
`;

function node(tag, cls, text = '') {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) {
    e.textContent = text;
  }
  return e;
}

export class LessonCard {
  /* `box` is the game's own, which is told while the card is up; `host` what
   * the card lies in. */
  constructor(box, host, moves, onSkip) {
    if (!document.getElementById('lesson-css')) {
      const s = document.createElement('style');
      s.id = 'lesson-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.box = box;
    this.moves = moves;
    const e = node('div', 'surf-learn is-lesson');
    e.hidden = true;
    this.ring = node('div', 'surf-ring');
    this.cap = node('b', '');
    this.ring.append(this.cap);
    this.words = node('div', 'surf-learn-says');
    this.dots = node('div', 'surf-dots');
    for (const m of moves) {
      const i = node('i', '');
      i.dataset.move = m.id;
      this.dots.append(i);
    }
    const col = node('div', '');
    col.append(this.words, this.dots);
    const skip = node('button', 'surf-skip', tr('Skip'));
    skip.type = 'button';
    skip.addEventListener('click', () => {
      skip.blur();
      onSkip();
    });
    e.append(this.ring, col, skip);
    this.el = e;
    host.append(e);
    this.clear();
  }

  /* Written again the next time, whatever it was. */
  clear() {
    this.now = null;
    this.who = '';
    this.at = -1;
    this.easy = null;
    this.waiting = null;
    this.ticked = null;
    this.count = -1;
    this.up = null;
  }

  /* `cap(key)` names a key as it is on what they are holding. */
  show(L, g, cap, on = true) {
    const m = on && L.said ? L.now : null;
    const up = Boolean(m);
    if (this.up !== up) {
      this.up = up;
      this.el.hidden = !up;
      this.box.classList.toggle('is-taught', up);
    }
    if (!m) {
      return;
    }
    if (this.now !== m || this.who !== L.who || this.easy !== L.easy || this.waiting !== L.waiting || this.bye !== L.bye || this.wide !== window.innerWidth) {
      this.wide = window.innerWidth;
      this.now = m;
      this.who = L.who;
      this.easy = L.easy;
      this.waiting = L.waiting;
      this.bye = L.bye;
      this.count = -1;
      this.cap.textContent = cap(m.key);
      this.ring.classList.toggle('is-long', tr(this.cap.textContent).length > 13);
      this.words.textContent = tr(L.bye ? m.bye : m.says(L));
      this.el.dataset.move = L.bye ? 'bye' : m.id;
      this.clearOfRestart();
    }
    const r = Math.round(L.ring * 48);
    if (this.at !== r) {
      this.at = r;
      this.ring.style.setProperty('--r', `${r / 0.48}%`);
    }
    const t = L.tick > 0;
    if (this.ticked !== t) {
      this.ticked = t;
      this.el.classList.toggle('is-done', t);
    }
    if (this.count !== L.done.size) {
      this.count = L.done.size;
      this.moves.forEach((q, i) => {
        const d = this.dots.children[i];
        d.hidden = !L.has(q, g) || (L.bye && q === m);
        d.classList.toggle('is-done', L.done.has(q.id));
      });
    }
  }

  /* Restart and Reset are long words in some languages (Zurücksetzen), and on
   * a phone held sideways the card lay on the button and its Skip went under
   * it: the card ends where a car's button begins. */
  clearOfRestart() {
    this.el.style.removeProperty('--lesson-right');
    const b = this.box.querySelector('.gt-t-back, .dr-t-again');
    const r = b && window.innerHeight <= 480 ? b.getBoundingClientRect() : null;
    const need = r && r.width ? Math.ceil(window.innerWidth - r.left + 8) : 0;
    if (need > 302) {
      this.el.style.setProperty('--lesson-right', `${need}px`);
    }
    this.box.classList.toggle('is-crowded', need > 302 || window.innerWidth <= 830);
  }

  drop() {
    this.el.remove();
    this.box.classList.remove('is-taught');
  }
}
