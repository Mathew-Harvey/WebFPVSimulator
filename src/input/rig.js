/*
 * rig.js: what a car is driven with, and which button does what. One set up
 * for every game in here with a car in it, and one each for the bikes and the
 * surf.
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

/*
 * FIVE WAYS TO DRIVE: a steering wheel with its pedals (./wheel.js, which is
 * fetched only once somebody has one), a game pad, a joystick or a flight
 * stick, the keyboard, and the mouse with the keyboard. The driver picks one
 * on the Controls page (src/ui/controlspage.js), and unless told to keep to
 * it the car is anybody's who touches something else.
 *
 *   const rig = theRig()
 *   rig.game = 'drift'                  or 'gt': the two do not have the
 *                                       same buttons
 *   rig.read(keys)                      once a frame: rig.keys, rig.pad,
 *                                       rig.stick, each what is asked of the
 *                                       car, and rig.hits, what was pressed
 *   rig.canon('KeyJ')                   the key a pressed key stands for
 *   rig.words(action)                   what it is on, to be printed
 *
 * WHAT IS KEPT is only what was changed, by action, so a button nobody has
 * touched is still the one the game would give it.
 *
 * THE BIKES AND THE SURF have a rig of their own each, theRig('ride') and
 * theRig('surf'): their own list of what there is to press, the same page, and
 * kept apart, because a driver who puts the gas somewhere has said nothing of
 * where a pedal is. A frame of theirs is read by ./bodyhands.js and not by
 * read(), which is what a car wants of its hands.
 */

import { tr } from '../i18n/i18n.js';

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

export const KEPT_RIG = 'fpv.drive.v1';
const KEPT = { ride: 'fpv.ride.v1', surf: 'fpv.surf.v1' };

/*
 * EVERYTHING THERE IS TO PRESS. `code` is the key the games know it by, `keys`
 * and `mouse` what it is on for a keyboard and with the mouse, `pad` on the
 * standard pad, `usual` on a joystick. `only` where one game has it and the
 * other does not; `names` where they call it by different names.
 */
const SETS = ['tcDown', 'tcUp', 'bbBack', 'bbFront'];
export const ACTIONS = [
  {
    id: 'left', group: 'Driving', name: 'Steer left', keys: ['KeyA', 'ArrowLeft'], for: ['keys', 'mouse'],
  },
  {
    id: 'right', group: 'Driving', name: 'Steer right', keys: ['KeyD', 'ArrowRight'], for: ['keys', 'mouse'],
  },
  {
    id: 'steer', group: 'Driving', name: 'Steering', axis: true, pad: [{ axis: 0 }], usual: { axis: 0 }, for: ['wheel', 'pad', 'stick'],
  },
  {
    id: 'gas', group: 'Driving', name: 'Gas', axis: true, keys: ['KeyW', 'ArrowUp'], mouse: ['Mouse0', 'KeyW'], pad: [{ button: 7 }], usual: { axis: 1, from: 0, to: -1 },
  },
  {
    id: 'brake', group: 'Driving', name: 'Brake', axis: true, keys: ['KeyS', 'ArrowDown'], mouse: ['Mouse2', 'KeyS'], pad: [{ button: 6 }], usual: { axis: 1, from: 0, to: 1 },
  },
  {
    id: 'hand', group: 'Driving', name: 'Hand brake', axis: true, keys: ['Space'], pad: [{ button: 0 }], usual: { button: 0 },
  },
  {
    id: 'clutch', group: 'Driving', name: 'Clutch', axis: true, keys: ['ShiftLeft', 'ShiftRight'], pad: [{ button: 2 }], usual: { button: 1 }, only: 'drift', wheel: true,
  },
  {
    id: 'up', group: 'Gears', name: 'Gear up', code: 'KeyE', keys: ['KeyE'], gt: ['KeyE', 'ShiftRight'], mouse: ['WheelUp', 'KeyE'], pad: [{ button: 5 }], usual: { button: 3 },
  },
  {
    id: 'down', group: 'Gears', name: 'Gear down', code: 'KeyQ', keys: ['KeyQ'], gt: ['KeyQ', 'ControlRight'], mouse: ['WheelDown', 'KeyQ'], pad: [{ button: 4 }], usual: { button: 2 },
  },
  {
    id: 'view', group: 'On the road', name: 'Camera', code: 'KeyV', keys: ['KeyV'], mouse: ['KeyV', 'Mouse1'], pad: [{ button: 3 }], usual: { button: 4 },
  },
  {
    id: 'back', group: 'On the road', name: 'Look back', code: 'KeyC', keys: ['KeyC'], pad: [{ button: 2 }], usual: { button: 1 }, only: 'gt',
  },
  {
    id: 'horn', group: 'On the road', name: 'Horn', code: 'KeyH', keys: ['KeyH'], pad: [{ button: 12 }], only: 'drift',
  },
  {
    id: 'restart', group: 'On the road', name: 'Start again', names: { gt: 'Back on the track' }, code: 'KeyR', keys: ['KeyR'], pad: [{ button: 8 }], padGt: [{ button: 12 }], usual: { button: 5 },
  },
  /* (the owner, 2026-12-26, off the road: "it should be easier to turn the
   * driver assists on or off". One button for it, and the two under it for how
   * much) */
  {
    id: 'assists', group: 'On the road', name: 'Assists on and off', code: 'KeyX', keys: ['KeyX'], pad: [{ button: 13 }],
  },
  {
    id: 'help', group: 'On the road', name: 'More assists', code: 'KeyM', keys: ['KeyM'], pad: [{ button: 15 }],
  },
  {
    id: 'less', group: 'On the road', name: 'Fewer assists', code: 'KeyN', keys: ['KeyN'], pad: [{ button: 14 }],
  },
  {
    id: 'steady', group: 'On the road', name: 'Automatic gears', names: { gt: 'Racing line' }, code: 'KeyL', keys: ['KeyL'],
  },
  {
    id: 'ghost', group: 'On the road', name: 'Ghost', code: 'KeyG', keys: ['KeyG'],
  },
  {
    id: 'wide', group: 'On the road', name: 'See more from the seat', code: 'Equal', keys: ['Equal', 'NumpadAdd'],
  },
  {
    id: 'near', group: 'On the road', name: 'See less from the seat', code: 'Minus', keys: ['Minus', 'NumpadSubtract'],
  },
  /* what a race car's driver sets while driving, on the car as it is */
  ...[['tcDown', 'Less traction control', 'Digit1'], ['tcUp', 'More traction control', 'Digit2'], ['bbBack', 'Brake balance back', 'Digit3'], ['bbFront', 'Brake balance forward', 'Digit4']].map(([id, name, code]) => ({
    id, group: 'Race car only', name, code, keys: [code], only: 'gt',
  })),
  {
    id: 'pause', group: 'On the road', name: 'Pause', for: ['wheel', 'pad', 'stick'], pad: [{ button: 9 }], usual: { button: 6 },
  },
  ...['1', '2', '3', '4', '5', '6', '7', 'r'].map((g) => ({
    id: `g${g}`, group: 'Gear lever', name: g === 'r' ? 'Reverse' : `Gear ${g}`, for: ['wheel'],
  })),
  ...[['mUp', 'Up'], ['mDown', 'Down'], ['mLeft', 'Left'], ['mRight', 'Right'], ['mOk', 'Choose'], ['mBack', 'Back']].map(([id, name]) => ({
    id, group: 'In the menus', name, for: ['wheel', 'stick'],
  })),
];

/*
 * THE SAME FOR A BIKE AND FOR A BOARD. What they share with a car has a car's
 * name for it here (the pedal is `gas`, the hop and the pop are `hand`), so the
 * page and the bars on it are the one page. `turn` is a stick that goes both
 * ways. Every one of these is where it was before there was a page to move it.
 */
const TURN = {
  id: 'steer', name: 'Steering', axis: true, turn: true, pad: [{ axis: 0 }], usual: { axis: 0 }, for: ['pad', 'stick'],
};
const LEFT = { id: 'left', name: 'Steer left', keys: ['KeyA', 'ArrowLeft'], for: ['keys'] };
const RIGHT = { id: 'right', name: 'Steer right', keys: ['KeyD', 'ArrowRight'], for: ['keys'] };
const GO = {
  id: 'gas', axis: true, keys: ['KeyW', 'ArrowUp'], pad: [{ button: 7 }], usual: { axis: 1, from: 0, to: -1 },
};
const SLOW = {
  id: 'brake', axis: true, keys: ['KeyS', 'ArrowDown'], pad: [{ button: 6 }], usual: { axis: 1, from: 0, to: 1 },
};
const LEGS = {
  id: 'hand', keys: ['Space'], pad: [{ button: 0 }], usual: { button: 0 },
};
const VIEW = {
  id: 'view', name: 'Camera', code: 'KeyV', keys: ['KeyV'], pad: [{ button: 5 }], usual: { button: 1 },
};
const AGAIN = {
  id: 'restart', name: 'Start again', code: 'KeyR', keys: ['KeyR'], pad: [{ button: 3 }], usual: { button: 2 },
};
const EASY = { id: 'help', name: 'Assists on and off', code: 'KeyM', keys: ['KeyM'] };
const HALT = {
  id: 'pause', name: 'Pause', for: ['pad', 'stick'], pad: [{ button: 9 }], usual: { button: 3 },
};
const grouped = (group, ...list) => list.map((a) => ({ group, ...a }));
const OTHERS = {
  ride: [
    ...grouped('Riding', LEFT, RIGHT, TURN, { ...GO, name: 'Pedal' }, { ...SLOW, name: 'Brake' }, { ...LEGS, name: 'Hop' }, {
      id: 'whip', name: 'Whip', axis: true, turn: true, pad: [{ axis: 2 }], for: ['pad', 'stick'],
    }, { id: 'whipL', name: 'Whip left', keys: ['KeyQ'] }, { id: 'whipR', name: 'Whip right', keys: ['KeyE'] }),
    ...grouped('While you play', VIEW, AGAIN, EASY, {
      id: 'steady', name: 'Steady cam', code: 'KeyC', keys: ['KeyC'],
    }, {
      id: 'ghost', name: 'Your best beside you', code: 'KeyG', keys: ['KeyG'],
    }, HALT),
  ],
  surf: [
    ...grouped('Surfing', LEFT, RIGHT, TURN, { ...GO, name: 'Speed' }, { ...SLOW, name: 'Stall' }, { ...LEGS, name: 'Pop' }),
    ...grouped('While you play', VIEW, AGAIN, EASY, HALT),
  ],
};
/* What a pad's stick and triggers are until somebody says otherwise: what each
 * of these has always had (./bodyhands.js). */
const FEEL = {
  ride: { dead: 0.07, curve: 0.4, slack: 0.03 }, surf: { dead: 0.12, curve: 0.4, slack: 0.08 },
};
const BODY_KINDS = ['pad', 'stick', 'keys'];

const mapOf = (list) => new Map(list.map((a) => [a.id, a]));
const BY = mapOf(ACTIONS);
const BYS = { ride: mapOf(OTHERS.ride), surf: mapOf(OTHERS.surf) };
/* `game` only where it is not a car's. */
export const actionOf = (id, game = '') => (BYS[game] || BY).get(id);
const listOf = (game) => OTHERS[game] || ACTIONS;
/* A bike or a board, and not a car. */
export const isBody = (game) => Boolean(OTHERS[game]);

/* What can be asked of a kind of controller in a game, in order. */
export function actionsFor(kind, game) {
  return listOf(game).filter((a) => (!a.for || a.for.includes(kind)) && (!a.only || a.only === game || (a.wheel && kind === 'wheel')));
}

export const nameOf = (a, game) => (a.names && a.names[game]) || a.name;

/* Two things that are never both asked for may be on one button: one of them
 * is the other game's, or one is only for the pages and the other only for the
 * road. */
const PAGES = 'In the menus';
const meet = (a, b, kind) => (a.group === PAGES) === (b.group === PAGES)
  && ['drift', 'gt'].some((g) => [a, b].every((x) => !x.only || x.only === g || (x.wheel && kind === 'wheel')));
/* The same button, or the same half of the same axis. A stick that goes both
 * ways is on both halves of its own. */
const half = (b) => Math.sign(b.to - b.from || 0);
export const sameOne = (p, q) => (typeof p === 'string' || typeof q === 'string' ? p === q
  : p.dev === q.dev && p.button === q.button && p.axis === q.axis && p.hat === q.hat && (half(p) === half(q) || (p.hat === undefined && !(half(p) && half(q)))));

/* One button, one job, for a wheel's or a joystick's `B`: `b` is on `id` now,
 * null for nothing. Answers the new ones, and what lost it. */
export function putOn(B, id, b, kind = 'wheel', game = '') {
  const binds = { ...B };
  const me = actionOf(id, game);
  let lost = null;
  if (!b) {
    delete binds[id];
    return { binds, lost };
  }
  for (const a of listOf(game)) {
    if (a !== me && binds[a.id] && meet(a, me, kind) && sameOne(binds[a.id], b)) {
      delete binds[a.id];
      lost = a;
    }
  }
  binds[id] = b;
  return { binds, lost };
}

/* ------------------------------------------------- what is plugged in */

const RADIO = /radiomaster|edgetx|opentx|jumper|frsky|taranis|betafpv|flysky|tbs|tango/i;

/*
 * The browser's pads, each by its name, and two of the same by a number after
 * it. The number stays with the one it was given to for as long as that is
 * plugged in, so pulling one of two button boxes out does not turn the other
 * into it. Added to `L`.
 */
const PLACES = new WeakMap();
export function padSources(nav, L = []) {
  const pads = nav && nav.getGamepads ? nav.getGamepads() : null;
  if (!pads) {
    return L;
  }
  let at = PLACES.get(nav);
  if (!at) {
    at = [];
    PLACES.set(nav, at);
  }
  for (let i = 0; i < Math.max(at.length, pads.length); i += 1) {
    const p = pads[i];
    if (at[i] && !(p && p.connected !== false && p.id === at[i].name)) {
      at[i] = null;
    }
  }
  for (let i = 0; i < pads.length; i += 1) {
    const p = pads[i];
    if (p && p.connected !== false) {
      if (!at[i]) {
        let n = 1;
        while (at.some((q) => q && q.name === p.id && q.n === n)) {
          n += 1;
        }
        at[i] = {
          name: p.id, n, id: n > 1 ? `${p.id}#${n}` : p.id, told: [],
        };
      }
      L.push({
        id: at[i].id, axes: p.axes, buttons: p.buttons, pad: p, told: at[i].told,
      });
    }
  }
  return L;
}

const HAT = 2 / 7;

/* What one control says, nought to one. */
export function valueOf(b, L) {
  if (!b) {
    return 0;
  }
  for (const s of L) {
    if (s.id === b.dev || (b.dev === undefined && L.length === 1)) {
      if (b.button !== undefined) {
        const v = s.buttons[b.button];
        const q = v === undefined ? 0 : (typeof v === 'number' ? v : v.value || (v.pressed ? 1 : 0));
        return b.lo || b.hi ? clamp((q - (b.lo || 0)) / ((b.hi || 1) - (b.lo || 0)), 0, 1) : q;
      }
      const v = s.axes[b.axis];
      if (v === undefined) {
        return 0;
      }
      /* a browser says a nought for a pedal that has not been touched since it
       * was plugged in, which on one that rests at an end of its axis is half
       * way down: it is up until it has said anything else */
      if (v !== 0) {
        if (s.told) {
          s.told[b.axis] = true;
        }
      } else if (s.told && !s.told[b.axis]) {
        return 0;
      }
      if (b.hat !== undefined) {
        /* one of eight ways round, and the two beside it are partly it */
        if (v > 1.05) {
          return 0;
        }
        const k = Math.abs(Math.round((v + 1) / HAT) - Math.round((b.hat + 1) / HAT)) % 8;
        return k <= 1 || k === 7 ? 1 : 0;
      }
      const q = clamp((v - b.from) / (b.to - b.from), 0, 1);
      return b.lo || b.hi ? clamp((q - (b.lo || 0)) / ((b.hi || 1) - (b.lo || 0)), 0, 1) : q;
    }
  }
  return 0;
}

/* A stick, minus one to one, right positive: from its own middle to each of
 * its own ends, less its slack, and finer round the middle by `curve`. */
export function steerOf(v, b, dead, curve) {
  if (v === undefined) {
    return 0;
  }
  const mid = b.mid || 0;
  const lo = b.lo === undefined ? -1 : b.lo;
  const hi = b.hi === undefined ? 1 : b.hi;
  let x = v >= mid ? (v - mid) / Math.max(0.05, hi - mid) : (v - mid) / Math.max(0.05, mid - lo);
  x = clamp(x * (b.way || 1), -1, 1);
  const a = Math.max(0, Math.abs(x) - dead) / (1 - dead);
  return Math.sign(x) * a * (1 - curve + curve * a);
}

/* The name a player would know a thing by, out of what a browser calls it. */
export function plainName(id) {
  const s = String(id || '')
    .replace(/#\d+$/, '')
    .replace(/\(?\s*(XInput\s+)?(STANDARD GAMEPAD|Vendor:).*$/i, '')
    .replace(/^[0-9a-f]{3,4}-[0-9a-f]{3,4}-/i, '')
    .replace(/[()]+$/, '')
    .trim();
  return s.length > 34 ? `${s.slice(0, 33)}\u2026` : (s || 'USB device');
}

/* What kind of a thing it is: 'pad', 'stick', or 'wheel' where `rig` says its
 * maker makes only those. */
export function kindOf(p, rig = () => false) {
  if (rig(p.id) || /wheel|pedal|racing|shifter|hand ?brake/i.test(p.id)) {
    return 'wheel';
  }
  return p.mapping === 'standard' && p.buttons.length >= 12 && !RADIO.test(p.id) ? 'pad' : 'stick';
}

/* ------------------------------------------------------- what it is called */

const KEYS = {
  Space: 'Space', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', CapsLock: 'Caps', Minus: '-', Equal: '=', NumpadAdd: 'Pad +', NumpadSubtract: 'Pad -', NumpadEnter: 'Pad Enter', NumpadMultiply: 'Pad *', NumpadDivide: 'Pad /', NumpadDecimal: 'Pad .', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', Backslash: '\\', IntlBackslash: '\\', Comma: ',', Period: '.', Slash: '/', Mouse0: 'Left button', Mouse1: 'Middle button', Mouse2: 'Right button', Mouse3: 'Side button', Mouse4: 'Other side button', WheelUp: 'Wheel up', WheelDown: 'Wheel down',
};

export function keyName(code) {
  return KEYS[code] || (/^(Key|Digit)/.test(code) ? code.replace(/^(Key|Digit)/, '') : code.replace(/^Numpad/, 'Pad '));
}

const PAD = ['A', 'B', 'X', 'Y', 'Left bumper', 'Right bumper', 'Left trigger', 'Right trigger', 'View', 'Menu', 'Left stick press', 'Right stick press', 'Pad up', 'Pad down', 'Pad left', 'Pad right', 'Home'];
const SONY = { 0: '\u2715', 1: '\u25cb', 2: '\u25a1', 3: '\u25b3' };
const AXES = ['Left stick', 'Left stick up and down', 'Right stick', 'Right stick up and down'];
export const isSony = (id) => /054c|playstation|dualshock|dualsense|sony/i.test(id || '');

const WAYS = ['up', 'up right', 'right', 'down right', 'down', 'down left', 'left', 'up left'];

/* `sony` for what is printed on those; `pad` false for anything that is not
 * the standard pad, whose buttons have only numbers. */
export function bindName(b, { pad = false, sony = false } = {}) {
  if (!b) {
    return '';
  }
  if (b.button !== undefined) {
    return pad ? ((sony && SONY[b.button]) || PAD[b.button] || `Button ${b.button + 1}`) : `Button ${b.button + 1}`;
  }
  if (b.hat !== undefined) {
    return `Direction pad ${WAYS[Math.round((b.hat + 1) / HAT) % 8]}`;
  }
  return pad ? (AXES[b.axis] || `Axis ${b.axis + 1}`) : `Axis ${b.axis + 1}`;
}

/* ------------------------------------------------------------- the rig */

export const FRESH_RIG = {
  use: '',
  only: false,
  keys: { binds: {}, speed: 1 },
  mouse: { binds: {}, reach: 0.6, curve: 0.35 },
  pad: {
    binds: {}, dead: 0.08, curve: 0.45, slack: 0.03, shake: 1, id: '',
  },
  stick: {
    binds: null, dead: 0.04, curve: 0.4, name: '',
  },
};

/* What was kept, with anything in it that is not what it should be left out:
 * an older version's, another program's, or half of one. */
const LIMIT = {
  speed: [0.3, 2], reach: [0.2, 1], curve: [0, 0.95], dead: [0, 0.5], slack: [0, 0.5], shake: [0, 2],
};
const isOne = (b) => Boolean(b && typeof b === 'object' && (Number.isInteger(b.button) || Number.isInteger(b.axis)));

/* A wheel's or a joystick's binds, only those that can be read. */
export function cleanBinds(B, game = '') {
  const out = {};
  for (const [k, b] of Object.entries(B && typeof B === 'object' && !Array.isArray(B) ? B : {})) {
    const a = actionOf(k, game);
    const turn = Boolean(a) && (k === 'steer' || Boolean(a.turn));
    const pedal = turn || !isOne(b) || b.axis === undefined || b.hat !== undefined || (Number.isFinite(b.from) && Number.isFinite(b.to) && b.from !== b.to);
    if (a && isOne(b) && pedal && (!turn || b.axis !== undefined)) {
      out[k] = { ...b };
    }
  }
  return out;
}

function cleanRig(k, game) {
  const from = k && typeof k === 'object' ? k : {};
  const c = {
    use: kindsFor(game).some((q) => q.id === from.use) ? from.use : '',
    only: from.only === true,
  };
  for (const n of ['keys', 'mouse', 'pad', 'stick']) {
    const was = from[n] && typeof from[n] === 'object' ? from[n] : {};
    c[n] = { ...FRESH_RIG[n], ...(n === 'pad' ? FEEL[game] : null) };
    for (const [f, usual] of Object.entries(FRESH_RIG[n])) {
      if (typeof usual === 'number' && Number.isFinite(was[f])) {
        c[n][f] = clamp(was[f], ...LIMIT[f]);
      } else if (typeof usual === 'string' && typeof was[f] === 'string') {
        c[n][f] = was[f];
      }
    }
    if (n === 'stick') {
      const B = was.binds ? cleanBinds(was.binds, game) : null;
      c.stick.binds = B && B.steer ? B : null;
      continue;
    }
    c[n].binds = {};
    for (const [id, L] of Object.entries(was.binds && typeof was.binds === 'object' ? was.binds : {})) {
      if (actionOf(id, game) && Array.isArray(L)) {
        c[n].binds[id] = L.filter((b) => (n === 'pad' ? isOne(b) : typeof b === 'string' && b));
      }
    }
  }
  return c;
}

const asks = () => ({
  on: false, moved: false, x: 0, gas: 0, brake: 0, hand: 0, clutch: 0, up: false, down: false, back: false,
});
const ROLLS = ['WheelUp', 'WheelDown'];

export class Rig {
  constructor(store = null, env = {}) {
    this.store = store;
    this.nav = env.navigator || (typeof navigator === 'undefined' ? null : navigator);
    this.page = env.page || (typeof window === 'undefined' ? null : window);
    this.now = env.now || (() => performance.now());
    this.kind = env.game || 'drift';
    this.cfg = cleanRig(store && store.get(), this.kind);
    /* how hard a pad shakes is one answer for every game: the cars' rig has it */
    this.shaken = env.shaken || this;
    /* what each action is on, made when it is asked for after a change, and
     * how many changes there have been, for whoever keeps something made of it */
    this.lists = {};
    this.rev = 0;
    this.keys = asks();
    this.pad = asks();
    /* what was being driven with, and how long it has not been there: gone() */
    this.had = '';
    this.without = 0;
    this.stick = asks();
    this.wheel = null;
    this.hits = [];
    this.was = {};
    this.list = [];
    this.one = [];
    /* a trigger is believed once it has been seen at rest */
    this.rested = {};
    this.mouseKeys = new Set();
    this.mouseX = 0;
    this.table = null;
    this.watching = false;
  }

  get game() {
    return this.kind;
  }

  set game(g) {
    if (g !== this.kind) {
      this.kind = g;
      this.table = null;
      this.lists = {};
      this.rev += 1;
    }
  }

  /* Whether it is a car's: a wheel can be on it, and the quad's own question
   * about a joystick waits till the driver is out. */
  get drives() {
    return !isBody(this.kind);
  }

  /* How hard a pad shakes, nothing for not at all. */
  get shake() {
    return this.shaken.cfg.pad.shake;
  }

  set shake(v) {
    this.shaken.cfg.pad.shake = v;
    this.shaken.save();
  }

  save() {
    this.table = null;
    this.lists = {};
    this.rev += 1;
    if (this.store) {
      this.store.set(this.cfg);
    }
  }

  /* `kind` is what is driven with from now on. */
  pick(kind) {
    this.cfg.use = kind;
    this.save();
    this.watchMouse(kind === 'mouse');
  }

  /* ---------------------------------------------- which button is it */

  /* Everything an action is on. What the driver put somewhere is there and
   * nowhere else: what it came with in this game steps aside for it. */
  on(kind, id) {
    const L = this.lists[kind] || (this.lists[kind] = {});
    if (!L[id]) {
      const put = this.cfg[kind].binds;
      const a = actionOf(id, this.kind);
      if (!a) {
        /* not a thing in this game */
        L[id] = [];
        return L[id];
      }
      const usual = kind === 'pad' ? (this.kind === 'gt' && a.padGt) || a.pad : (kind === 'mouse' && a.mouse) || a[this.kind] || a.keys;
      L[id] = put[id] || (usual || []).filter((q) => !Object.keys(put).some((o) => o !== id && meet(actionOf(o, this.kind), a, kind) && put[o].some((p) => sameOne(p, q))));
    }
    return L[id];
  }

  /* The keys, or the mouse and the keys, an action is on. */
  codes(id, kind = this.cfg.use === 'mouse' ? 'mouse' : 'keys') {
    return this.on(kind, id);
  }

  padBinds(id) {
    return this.on('pad', id);
  }

  /* What is on each key, made when it is first asked for after a change. */
  tables() {
    if (!this.table) {
      const canon = new Map();
      const kind = this.cfg.use === 'mouse' ? 'mouse' : 'keys';
      const mine = actionsFor(kind, this.kind);
      const taken = new Set();
      const put = this.cfg[kind].binds;
      this.owned = new Set();
      this.held = {};
      for (const a of mine) {
        const c = this.codes(a.id, kind);
        this.held[a.id] = c;
        for (const k of c) {
          taken.add(k);
          canon.set(k, a.code || '');
          if (put[a.id]) {
            this.owned.add(k);
          }
        }
      }
      /* a key moved off a thing no longer does it */
      for (const a of mine) {
        for (const k of [a.code, ...(a[this.kind] || a.keys || [])]) {
          if (k && !taken.has(k)) {
            canon.set(k, '');
          }
        }
      }
      this.taken = taken;
      this.table = canon;
    }
    return this.table;
  }

  /* The key the games know a pressed key by; '' where it is a pedal's or was
   * moved off what it did. A key that was never anything here is itself. */
  canon(code) {
    const t = this.tables();
    return t.has(code) ? t.get(code) : code;
  }

  /* Whether a key is one of the car's, for the shell to leave it be. `own` for
   * only those the driver put there. */
  mine(code, own = false) {
    this.tables();
    return (own ? this.owned : this.taken).has(code);
  }

  /* Whether anything is on another button than it came with. */
  changed(kind = this.cfg.use || 'keys') {
    const c = this.cfg[kind];
    return Boolean(c && c.binds && Object.keys(c.binds).length);
  }

  /* What an action is on for this kind of hands, in words, or ''. */
  words(id, kind = this.cfg.use || 'keys', opt = {}) {
    if (kind === 'keys' || kind === 'mouse') {
      return this.codes(id, kind).map(keyName).join(opt.or || ' / ');
    }
    if (kind === 'pad') {
      const g = this.padNow();
      return this.padBinds(id).map((b) => bindName(b, { pad: true, sony: isSony(g && g.id) })).join(opt.or || ' / ');
    }
    const B = kind === 'stick' ? this.cfg.stick.binds : (this.wheel && this.wheel.cfg.binds);
    return bindName(B && B[id]);
  }

  /* A line that says what these are on: 'Y: Camera, View: Start again', in the
   * words printed on what is in the hands, wherever they have been put. What
   * is on nothing is left out. */
  hints(kind, ...ids) {
    return ids.map((id) => {
      const a = actionOf(id, this.kind);
      const mine = !a.only || a.only === this.kind || (a.wheel && kind === 'wheel');
      const [w] = mine ? this.words(id, kind, { or: '|' }).split('|') : [''];
      return w ? `${tr(w)}: ${tr(nameOf(a, this.kind))}` : '';
    }).filter(Boolean).join(', ');
  }

  /* The first thing an action is on, in words, or ''. */
  word(id, kind) {
    return this.words(id, kind, { or: '|' }).split('|')[0];
  }

  /* What each row of the pause is on, for the line under it that says so, or
   * null while the keys are the ones it was written with. */
  pauseKeys() {
    const kind = this.cfg.use === 'mouse' ? 'mouse' : 'keys';
    const at = (id) => (actionOf(id, this.kind) ? this.word(id, kind) : '');
    return this.changed(kind) ? {
      'ride-restart': at('restart'), 'ride-cam': at('view'), 'ride-assists': at('assists'), 'ride-mode': at('help'), 'ride-steady': at('steady'), 'ride-ghost': at('ghost'),
    } : null;
  }

  /* `at` which of the two an action may have. Whatever else was on it loses
   * it, and is answered. */
  bind(kind, id, b, at = 0) {
    const put = this.cfg[kind].binds;
    const now = this.on(kind, id).filter((q, i) => i !== at && !(b && sameOne(q, b)));
    let lost = null;
    if (b) {
      for (const a of listOf(this.kind)) {
        if (a.id === id || !meet(a, actionOf(id, this.kind), kind) || (a.for && !a.for.includes(kind)) || !this.on(kind, a.id).some((q) => sameOne(q, b))) {
          continue;
        }
        if (put[a.id]) {
          put[a.id] = put[a.id].filter((q) => !sameOne(q, b));
        }
        /* the other game's, if it is not on this page */
        if (!lost || !a.only || a.only === this.kind) {
          lost = a;
        }
      }
      now.splice(Math.min(at, now.length), 0, b);
    }
    put[id] = now;
    this.save();
    return lost;
  }

  /* ------------------------------------------------------- the devices */

  /* The pad: the one that was picked, or the first there is. */
  padNow() {
    const all = this.nav && this.nav.getGamepads ? this.nav.getGamepads() : null;
    if (!all) {
      return null;
    }
    const want = this.cfg.pad.id;
    let first = null;
    let n = 0;
    for (const p of all) {
      if (p && p.connected && p.mapping === 'standard' && p.buttons.length >= 12 && !RADIO.test(p.id)) {
        if (!want || p.id === want) {
          return p;
        }
        first = first || p;
        n += 1;
      }
    }
    /* two of the same: the one of the two that was picked */
    if (n > 1 && /#\d+$/.test(want)) {
      const s = padSources(this.nav).find((q) => q.id === want);
      return s ? s.pad : first;
    }
    return first;
  }

  value(list, L) {
    let v = 0;
    for (const b of list) {
      v = Math.max(v, valueOf(b, L));
    }
    return v;
  }

  /* A press since the last look, of anything that is one: rig.hits. */
  edge(kind, id, on) {
    const k = `${kind}:${id}`;
    if (on && !this.was[k]) {
      this.hits.push(id);
    }
    this.was[k] = on;
  }

  takeHits() {
    const h = this.hits;
    this.hits = [];
    return h;
  }

  readPad(p) {
    const o = this.pad;
    o.on = Boolean(p);
    o.moved = false;
    if (!p) {
      return;
    }
    const c = this.cfg.pad;
    const L = this.one;
    L.length = 1;
    L[0] = p;
    const s = this.padBinds('steer')[0];
    o.x = s ? (s.axis !== undefined ? steerOf(p.axes[s.axis], s, c.dead, c.curve) : 0) : 0;
    let any = Math.abs(o.x) > 0.2;
    for (const id of ['gas', 'brake', 'hand', 'clutch']) {
      let v = this.value(this.padBinds(id), L);
      if (id === 'gas' || id === 'brake') {
        this.rested[id] = this.rested[id] || v < 0.05;
        v = this.rested[id] && v > c.slack ? (v - c.slack) / (1 - c.slack) : 0;
      }
      o[id] = v;
      any = any || v > 0.1;
    }
    if (this.kind === 'gt') {
      o.clutch = 0;
    }
    for (const id of ['up', 'down', 'back']) {
      o[id] = this.value(this.padBinds(id), L) > 0.5;
      any = any || o[id];
    }
    for (const id of ['up', 'down', 'view', 'restart', 'assists', 'help', 'less', 'steady', 'ghost', 'wide', 'near', ...SETS, 'pause']) {
      const on = this.value(this.padBinds(id), L) > 0.5;
      if (id === 'view') {
        o.view = on;
      }
      /* Start is the whole game's, which pauses and carries on every map and
       * every game with it (padStartTick in main.js). Said here as well it
       * was two presses, and a race paused and went on again in one frame. */
      if (id !== 'pause' || !this.padBinds(id).some((b) => b.button === 9)) {
        this.edge('pad', id, on);
      }
      any = any || on;
    }
    o.moved = any;
  }

  readStick() {
    const o = this.stick;
    const B = this.cfg.stick.binds;
    o.on = false;
    o.moved = false;
    if (!B || !B.steer) {
      return;
    }
    const L = this.list;
    L.length = 0;
    padSources(this.nav, L);
    const s = L.find((q) => q.id === B.steer.dev);
    if (!s) {
      return;
    }
    const c = this.cfg.stick;
    o.on = true;
    o.x = steerOf(s.axes[B.steer.axis], B.steer, c.dead, c.curve);
    let any = Math.abs(o.x) > 0.2;
    for (const id of ['gas', 'brake', 'hand', 'clutch']) {
      const v = valueOf(B[id], L);
      o[id] = v < 0.04 ? 0 : v;
      any = any || v > 0.15;
    }
    for (const id of ['up', 'down', 'back']) {
      o[id] = valueOf(B[id], L) > 0.5;
      any = any || o[id];
    }
    for (const id of ['up', 'down', 'view', 'restart', 'assists', 'help', 'less', 'steady', 'ghost', 'wide', 'near', ...SETS, 'pause', 'mUp', 'mDown', 'mLeft', 'mRight', 'mOk', 'mBack']) {
      this.edge('stick', id, valueOf(B[id], L) > 0.5);
    }
    o.moved = any;
  }

  readKeys(K) {
    const o = this.keys;
    this.tables();
    const mouse = this.cfg.use === 'mouse';
    const M = this.mouseKeys;
    const H = this.held;
    const has = (id) => {
      const c = H[id];
      if (c) {
        for (let i = 0; i < c.length; i += 1) {
          if ((K && K.has(c[i])) || (mouse && M.has(c[i]))) {
            return true;
          }
        }
      }
      return false;
    };
    if (mouse) {
      /* a turn of the mouse's wheel is a press and not a hold */
      for (const k of ROLLS) {
        if (M.has(k) && this.now() > this.wheelEnds) {
          M.delete(k);
        }
      }
    }
    const l = has('left');
    const r = has('right');
    o.on = true;
    o.x = (r ? 1 : 0) - (l ? 1 : 0);
    o.gas = has('gas') ? 1 : 0;
    o.brake = has('brake') ? 1 : 0;
    o.hand = has('hand') ? 1 : 0;
    o.clutch = has('clutch') ? 1 : 0;
    o.up = has('up');
    o.down = has('down');
    o.back = has('back');
    o.moved = l || r || o.gas > 0 || o.brake > 0 || o.hand > 0 || o.clutch > 0;
    o.turns = l || r;
  }

  /* Once a frame. `K` the keys that are down, or null. */
  read(K) {
    this.readKeys(K);
    this.readPad(this.padNow());
    this.readStick();
    return this;
  }

  /*
   * WHOSE HANDS. `was` whose they were, `W` what the wheel says or null, and
   * the turn of it that counts as taking hold is the game's to have seen
   * (`grab`). Answers 'wheel', 'keys', 'mouse', 'pad', 'stick', or `was`,
   * which is where a radio and a thumb on glass are left alone.
   */
  whose(was, W, grab) {
    const { use, only } = this.cfg;
    const on = {
      wheel: Boolean(W && W.on), pad: this.pad.on, stick: this.stick.on, keys: true, mouse: this.watching,
    };
    if (only && on[use]) {
      return use;
    }
    const keys = use === 'mouse' ? 'mouse' : 'keys';
    if (on.wheel && grab && !this.keys.moved) {
      return 'wheel';
    }
    if (this.keys.moved) {
      return keys;
    }
    if (this.pad.moved) {
      return 'pad';
    }
    if (this.stick.moved) {
      return 'stick';
    }
    if (!was && on[use]) {
      return use;
    }
    /* unplugged: the car is anybody's */
    if (on[was] === false || (was === 'keys' && use === 'mouse')) {
      return on[use] ? use : keys;
    }
    return was;
  }

  /*
   * GONE, once: the pad, joystick or wheel that was being driven with has not
   * been there for half a second. A lead pulled out or a battery run down used
   * to leave the car rolling on with nobody's hands on it and nobody told.
   * `who` as whose() has just said it; whoever takes up the keys while it is
   * still plugged in has only changed their mind. A browser leaves a pad out
   * for a frame now and then, so one frame is nothing.
   */
  gone(who, W, dt) {
    const on = { wheel: Boolean(W && W.on), pad: this.pad.on, stick: this.stick.on };
    if (who in on && on[who]) {
      this.had = who;
    } else if (this.had && on[this.had]) {
      this.had = '';
    }
    this.without = this.had && !on[this.had] ? this.without + dt : 0;
    if (this.without < 0.5) {
      return false;
    }
    this.had = '';
    this.without = 0;
    return true;
  }

  /* ---------------------------------------------------------- the mouse */

  /* Where the mouse is across the window is how far the wheel is turned. Only
   * listened to while it is what is driven with. */
  watchMouse(on) {
    const w = this.page;
    if (!w || !w.addEventListener || on === this.watching) {
      return;
    }
    this.watching = on;
    if (!this.ears) {
      const held = (e) => !(e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, [role=button], [role=dialog]'));
      this.ears = {
        mousemove: (e) => {
          this.mouseX = clamp((e.clientX / Math.max(1, w.innerWidth)) * 2 - 1, -1, 1);
        },
        mousedown: (e) => {
          if (held(e)) {
            const k = `Mouse${e.button}`;
            this.mouseKeys.add(k);
            this.press(k);
          }
        },
        mouseup: (e) => this.mouseKeys.delete(`Mouse${e.button}`),
        wheel: (e) => {
          const k = e.deltaY < 0 ? 'WheelUp' : 'WheelDown';
          if (!held(e) || !e.deltaY || this.mouseKeys.has(k)) {
            return;
          }
          this.mouseKeys.add(k);
          this.wheelEnds = this.now() + 60;
          this.press(k);
        },
        contextmenu: (e) => {
          if (held(e)) {
            e.preventDefault();
          }
        },
        blur: () => this.mouseKeys.clear(),
      };
    }
    for (const [k, fn] of Object.entries(this.ears)) {
      w[on ? 'addEventListener' : 'removeEventListener'](k, fn, k === 'wheel' ? { passive: true } : undefined);
    }
    this.mouseKeys.clear();
  }

  press(k) {
    for (const a of actionsFor('mouse', this.kind)) {
      if (a.code && this.codes(a.id, 'mouse').includes(k)) {
        this.hits.push(a.id);
      }
    }
  }

  /* What the mouse steers. */
  aim() {
    const c = this.cfg.mouse;
    return steerOf(clamp(this.mouseX / c.reach, -1, 1), STRAIGHT, 0.02, c.curve);
  }
}
const STRAIGHT = {};

const ones = new Map();

/* The driver's, for every car there is, and with 'ride' or 'surf' the rider's
 * and the surfer's: kept in this browser. */
export function theRig(game = '') {
  const own = isBody(game) ? game : '';
  if (!ones.has(own)) {
    const key = KEPT[own] || KEPT_RIG;
    ones.set(own, new Rig({
      get() {
        try {
          return JSON.parse(localStorage.getItem(key) || 'null');
        } catch (e) {
          return null;
        }
      },
      set(o) {
        try {
          localStorage.setItem(key, JSON.stringify(o));
        } catch (e) {
          /* private, or full, or none: it lasts the session. (A browser told
           * to keep nothing throws at the very name of it, `typeof` too.) */
        }
      },
    }, own ? { game: own, shaken: theRig() } : {}));
  }
  return ones.get(own);
}

/* A joystick nobody has set up, as most of them are laid out. */
export function usualStick(id, game = '') {
  const out = {};
  for (const a of isBody(game) ? actionsFor('stick', game) : actionsFor('stick', 'gt').concat(actionsFor('stick', 'drift'))) {
    if (a.usual) {
      out[a.id] = { dev: id, ...a.usual };
    }
  }
  return out;
}

/* ------------------------------------------------------ and on the pages */

/* What a car's page says of hands that are on buttons of their own. */
export const OWN = {
  keys: 'Your own keys drive it. They are on the Controls page.',
  mouse: 'Your own buttons drive it. They are on the Controls page.',
  pad: 'Your own buttons drive it. They are on the Controls page.',
  stick: 'Your joystick drives it. Its buttons are on the Controls page.',
};
export const MOUSE_SAYS = 'The mouse steers. Left button gas, right button brake, and its wheel changes gear.';

/* A press of a joystick or a rim in a page, as the key it stands for. */
export const MENU = {
  mUp: 'ArrowUp', mDown: 'ArrowDown', mLeft: 'ArrowLeft', mRight: 'ArrowRight', mOk: 'Enter', mBack: 'Escape',
};

/* A rim in a page: its own menu buttons where it has been given them, and the
 * paddles where it has not: the one for a gear up goes, the other walks the
 * rows, or what stands side by side where `rows` is the key for that. `was` is
 * kept by whoever asks. */
export function menuPress(W, was, rows) {
  const M = W.menu;
  let k = '';
  /* what is down already when a page is first looked at was pressed on
   * whatever was there before it */
  const first = !was.seen;
  was.seen = true;
  for (const id of Object.keys(MENU)) {
    if (M[id] && !was[id] && !first) {
      k = MENU[id];
    }
    was[id] = M[id];
  }
  if (first) {
    was.up = W.up;
    was.down = W.down;
    was.restart = M.restart;
    return '';
  }
  if (!k && ((W.up && !was.up) || (M.restart && !was.restart))) {
    k = 'Enter';
  } else if (!k && W.down && !was.down && rows) {
    k = rows === true ? 'ArrowDown' : rows;
  }
  was.up = W.up;
  was.down = W.down;
  was.restart = M.restart;
  return k;
}

/* What was pressed on a rim, a joystick or a pad while the shell's pause is up,
 * as the keys that walk it: the button that paused goes on again. `W` what
 * the wheel says or null, `was` as in menuPress, fresh for each pause. The
 * shell reads a pad's own way about it, so only the pause is its here. */
export function pausePress(rig, W, was) {
  rig.read(null);
  const out = rig.takeHits().map((h) => (h === 'pause' ? 'Escape' : MENU[h])).filter(Boolean);
  if (W && W.on) {
    const seen = was.seen;
    const k = menuPress(W, was, true);
    if (k) {
      out.push(k);
    }
    if (W.menu.pause && !was.pause && seen) {
      out.push('Escape');
    }
    was.pause = W.menu.pause;
  }
  return out;
}

export const KINDS = [
  { id: 'wheel', name: 'Steering wheel' },
  { id: 'pad', name: 'Controller' },
  { id: 'stick', name: 'Joystick' },
  { id: 'keys', name: 'Keyboard' },
  { id: 'mouse', name: 'Mouse and keyboard' },
];
/* Nobody steers a bike with a wheel, or a board with a mouse. */
export const kindsFor = (game) => (isBody(game) ? KINDS.filter((k) => BODY_KINDS.includes(k.id)) : KINDS);

/* What it is driven with, as far as anybody can tell before it is. */
export function drivenWith(rig, wheel) {
  const { use } = rig.cfg;
  if (use === 'keys' || use === 'mouse' || (use === 'pad' && rig.padNow()) || (use === 'stick' && rig.cfg.stick.binds) || (use === 'wheel' && wheel && wheel.ready)) {
    return use;
  }
  if (wheel && wheel.ready) {
    return 'wheel';
  }
  return rig.padNow() ? 'pad' : 'keys';
}

/* The set up page's row for them, in every game. `open` is the page, and
 * `radio` that what is in the hands is the radio they fly with. */
export function controlsRow(rig, wheel, open, radio = false) {
  if (!rig.drives) {
    return {
      name: 'Controls', value: radio ? 'Radio' : KINDS.find((k) => k.id === drivenWith(rig, null)).name, small: 'Pad, joystick or keys. Set it up here', open,
    };
  }
  const kind = drivenWith(rig, wheel);
  const set = kind === 'wheel';
  return {
    name: 'Controls',
    value: set ? (wheel.name || 'Steering wheel') : KINDS.find((k) => k.id === kind).name,
    small: set ? (wheel.speak ? 'Force feedback on' : 'No force feedback') : 'Wheel, pad, joystick or keys. Set it up here',
    open,
  };
}
