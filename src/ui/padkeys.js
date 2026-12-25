/*
 * padkeys.js: a game pad on the pages that lie over a game while it is being
 * played: the film screen (src/ui/filmscreen.js) and the results of the
 * games on the ground. The menus have their own way with a pad (pollPad in
 * src/ui/ui.js), and it stands down in flight, which is where these are, so
 * a rider with a pad finished a run and had to reach for the mouse.
 *
 * A pad the browser knows the layout of (`mapping` is "standard": an Xbox,
 * a PlayStation, the Steam Deck) is read by its own buttons. A radio is
 * read by the shell's menu intent (padNav in src/main.js), which the shell
 * hands over once with setPadSource.
 *
 * THE KEYBOARD WALKS THE SAME ROW (padRowKey, told every key by the shell
 * before the game is): the arrows, or W, A, S and D, move the light the way
 * they point, Tab goes on to the next, Enter and Space press what is lit, and
 * nothing else is ever pressed. So a page over a game needs no keys of its
 * own, and the results of the four of them cannot answer in four ways again.
 *
 * NOTHING HELD IS A PRESS. The first look only learns what is down, because
 * the pedal or the stick that ended the run is still held when the page
 * comes up, and the button that closed one page is down when the next opens.
 * A key held across it is the same: it counts once it has been let go.
 *
 * It costs nothing in flight: with no row open pollPadRow is one comparison.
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

import { padDown, padExtras } from '../steam/pad.js';

/* What the pages over a game ask of the shell, which hands it over once:
 *   leave()  the way out: the page the game was picked on, and out of its
 *            room if it is in one
 *   pause()  the pause, as Escape and Start have it
 *   room()   whether friends are in it too
 *   sound(k) the menus' own click, 'move', 'adjust', 'select' or 'back':
 *            the pages over a game were silent where the title's clicked. */
export const pageShell = {
  leave: null, pause: null, room: () => false, sound: () => {},
};

let source = null;
/* The shell's menu intent: a function that answers what padNav does. */
export function setPadSource(fn) {
  source = fn;
}

/* The buttons of the standard layout, by what they do on a page. */
const STD = {
  a: 0, b: 1, x: 2, y: 3, start: 9, up: 12, down: 13, left: 14, right: 15,
};
/* How far a stick is pushed before it is a direction. */
const PUSHED = 0.6;
/* A direction held down goes again after the first, then at the second. */
const AGAIN_MS = 420;
const REPEAT_MS = 160;
/* and only once it has been seen down this many times: at ten pictures a
 * second a tap lasts past AGAIN_MS, and one tap is one step */
const AGAIN_LOOKS = 5;

/* A radio that a browser calls a standard pad is not one: padExtras knows
 * them by name, here as in every other place that asks. */
export function standardPad() {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) {
    return null;
  }
  for (const g of navigator.getGamepads()) {
    if (g && g.connected && padExtras(g).gamepad) {
      return g;
    }
  }
  return null;
}

/* What is down now. `pad` is the standard pad it was read from, or null for
 * a radio, which has two buttons and a stick. `sticks` false leaves the
 * sticks, and a radio, to a page that reads them itself. */
export function readPad(sticks = true) {
  const g = standardPad();
  if (g) {
    const on = (i) => padDown(g, i);
    /* either stick: the one pushed further */
    const far = (a, b) => (Math.abs(g.axes[a] || 0) >= Math.abs(g.axes[b] || 0) ? g.axes[a] : g.axes[b]) || 0;
    const x = sticks ? far(0, 2) : 0;
    const y = sticks ? far(1, 3) : 0;
    return {
      pad: g,
      a: on(STD.a),
      b: on(STD.b),
      x: on(STD.x),
      y: on(STD.y),
      start: on(STD.start),
      up: on(STD.up) || y < -PUSHED,
      down: on(STD.down) || y > PUSHED,
      left: on(STD.left) || x < -PUSHED,
      right: on(STD.right) || x > PUSHED,
    };
  }
  const n = source && sticks ? source() : null;
  if (!n) {
    return null;
  }
  return {
    pad: null, a: n.select, b: n.back, x: false, y: false, start: false, up: n.up, down: n.down, left: n.left, right: n.right,
  };
}

/* The four arrows of a pad whose layout is known, and with `sticks` either of
 * its sticks as well. For the shell's menus, which have the sticks their own
 * way: a stick is only asked for on a page that wants both. */
const NONE = Object.freeze({
  up: false, down: false, left: false, right: false,
});
export function padArrows(sticks = false) {
  return standardPad() ? readPad(sticks) : NONE;
}

const NAMES = ['a', 'b', 'x', 'y', 'start', 'up', 'down', 'left', 'right'];
const HELD = new Set(['up', 'down', 'left', 'right']);

/* Presses out of levels. poll() answers what was pressed since the last
 * look, or null when there is nothing there to press. */
export class PadPresses {
  constructor(sticks = true) {
    this.sticks = sticks;
    this.was = null;
    this.pad = null;
    this.next = {};
    this.looks = {};
  }

  poll(now = performance.now()) {
    const p = readPad(this.sticks);
    if (!p) {
      this.was = null;
      return null;
    }
    this.pad = p.pad;
    const out = {};
    let any = false;
    for (const k of NAMES) {
      const on = Boolean(p[k]);
      if (this.was && on && !this.was[k]) {
        out[k] = true;
        any = true;
        this.next[k] = now + AGAIN_MS;
        this.looks[k] = 0;
      } else if (this.was && on && HELD.has(k) && this.next[k] && (this.looks[k] += 1) >= AGAIN_LOOKS && now >= this.next[k]) {
        out[k] = true;
        any = true;
        this.next[k] = now + REPEAT_MS;
      } else if (!on) {
        this.next[k] = 0;
      }
    }
    this.was = p;
    return any ? out : null;
  }
}

/* What is printed on the four buttons of this pad. */
export function padFaces(pad) {
  return pad && /054c|playstation|dualshock|dualsense|sony/i.test(pad.id || '')
    ? { a: '\u2715', b: '\u25cb', x: '\u25a1', y: '\u25b3' }
    : { a: 'A', b: 'B', x: 'X', y: 'Y' };
}

/*
 * A ROW: the buttons of one page, walked with the pad and the keys. The one
 * it is on has a class the page can paint, and A, Enter and Space click it.
 * `back` is what B and Escape do, if anything; `cls` the class, where the page
 * has its own; `onto` is told each button it comes to; `sticks` as readPad;
 * `keys` a button for each key that is one's own ({ KeyF: button }); `pedal`
 * a page whose game has a radio's pitch for its pedal, which presses here: its
 * roll alone walks, through every button in turn.
 */
let row = null;
/* Whose hands the last press was from: the page says the buttons of those. */
let padded = false;
function hands(pad) {
  if (padded !== pad || (row && row.panel.classList.contains('is-padded') !== pad)) {
    padded = pad;
    if (row) {
      row.panel.classList.toggle('is-padded', pad);
    }
  }
}

/* When a page came up, for QUIET_MS below. A page in place of another, the set
 * up page from the results or the results after their film, has nothing to be
 * quiet about: whoever pressed was on a page already. */
let leftAt = -Infinity;
/* and a film that was over the page has gone, which has its own hands */
export function pageLeft() {
  leftAt = performance.now();
}
const openedNow = () => (row || under.length || performance.now() - leftAt < 500 ? -Infinity : performance.now());

const watched = new WeakSet();
export function openPadRow(panel, {
  back = null, first = null, cls = 'is-pad', onto = null, sticks = true, keys = null, pedal = false,
} = {}) {
  row = {
    panel, back, pedal, cls, onto, at: first, own: keys, presses: new PadPresses(sticks), down: new Set(), openedAt: openedNow(),
  };
  if (first) {
    light(panel, first, cls);
  }
  /* a button that is given the focus, by a click or a reader, is the one that
   * is lit: there is never one that has the focus and another the light */
  if (!watched.has(panel)) {
    watched.add(panel);
    panel.addEventListener('focusin', (e) => {
      if (row && row.panel === panel && e.target.tagName === 'BUTTON' && e.target !== row.at) {
        lightNow(e.target);
      }
    });
  }
  panel.classList.toggle('is-padded', padded);
  document.body.classList.toggle('is-results', panel.classList.contains('gs'));
}

/* A page that knows its own keys, as the set up sheet does: a press is told
 * to it as the key it stands for, B as Escape. */
const KEYS = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'Enter', b: 'Escape',
};
export function openPadKeys(panel, keys, sticks = true) {
  row = {
    panel, keys, cls: 'is-pad', presses: new PadPresses(sticks), down: new Set(), openedAt: -Infinity,
  };
}

/* The button the light is on, for a hand the pages do not read: a radio's
 * throttle, a wheel's paddle. */
export function litNow() {
  return row && row.at && row.at.isConnected && usable(row.at) ? row.at : null;
}

/* The light put on a button of the page that is up. */
export function lightNow(at) {
  if (row) {
    row.at = light(row.panel, at, row.cls);
    if (row.onto) {
      row.onto(at);
    }
  }
}

/* The page moved its own mark, by a stick or a key: the row goes with it. */
export function setPadRow(at) {
  if (row) {
    row.at = at;
  }
}

export function closePadRow(panel) {
  if (row && (!panel || row.panel === panel)) {
    row.panel.querySelectorAll(`.${row.cls}`).forEach((b) => b.classList.remove(row.cls));
    row = null;
    leftAt = performance.now();
    document.body.classList.remove('is-results');
  }
}

/* A page over a page, and one over that (the shop's over the track page over a
 * garage): the row under it is kept while `open` puts its own
 * there, and holdPadRow(null) gives it back, reading from fresh so the press
 * that closed the one is not heard by the other. */
const under = [];
export function holdPadRow(open) {
  if (open) {
    under.push(row);
    row = null;
    open();
    return;
  }
  /* a page over a page over a page: the lists, and the Steam offer on them */
  const was = under.pop() || null;
  row = was && was.panel.isConnected ? was : null;
  if (row) {
    row.presses.was = null;
  }
}

const usable = (b) => !b.disabled && b.offsetParent !== null;
const FIELDS = 'button, select, input';

function light(panel, at, cls) {
  panel.querySelectorAll(`.${cls}`).forEach((b) => b !== at && b.classList.remove(cls));
  at.classList.add(cls);
  if (at.scrollIntoView) {
    at.scrollIntoView({ block: 'nearest' });
  }
  return at;
}

/* The next button of the page in the order they are written. */
export function walkRow(panel, at, step, cls = 'is-pad') {
  const all = [...panel.querySelectorAll('button')].filter(usable);
  if (!all.length) {
    return null;
  }
  const i = all.indexOf(at);
  return light(panel, i < 0 ? all[0] : all[Math.max(0, Math.min(all.length - 1, i + step))], cls);
}

/*
 * THE NEXT ONE THE WAY THE EYE LOOKS: of the ones that lie that way from
 * where the light is, the nearest, with what is off to the side counted
 * double. Where there is none it stays: a row's end is an end, and a light
 * that comes round on the far side of the page is a light that was lost.
 */
const WAYS = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
export function nextThatWay(all, at, way) {
  const [dx, dy] = WAYS[way];
  const a = at.getBoundingClientRect();
  let best = null;
  let least = Infinity;
  for (const b of all) {
    if (b === at) {
      continue;
    }
    const r = b.getBoundingClientRect();
    /* past the near edge of this one, and how far to the side of it: nothing
     * at all while the two overlap */
    const on = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : (dy > 0 ? r.top - a.bottom : a.top - r.bottom);
    if (on < -Math.min(12, (dx ? r.width : r.height) / 2)) {
      continue;
    }
    const lap = dx ? Math.min(r.bottom, a.bottom) - Math.max(r.top, a.top) : Math.min(r.right, a.right) - Math.max(r.left, a.left);
    const mid = dx ? Math.abs((r.top + r.bottom - a.top - a.bottom) / 2) : Math.abs((r.left + r.right - a.left - a.right) / 2);
    if (dx && lap <= 0) {
      continue;
    }
    const far = Math.max(0, on) + (lap > 0 ? 0 : 2 * -lap) + mid * 0.05;
    if (far < least) {
      least = far;
      best = b;
    }
  }
  return best;
}

export function walkWay(panel, at, way, cls = 'is-pad') {
  const all = [...panel.querySelectorAll('button')].filter(usable);
  if (!all.length) {
    return null;
  }
  const from = all.includes(at) ? at : null;
  if (!from) {
    return light(panel, all[0], cls);
  }
  let to = nextThatWay(all, from, way);
  /* At the end of a row, or on a wide button alone in one, right is the next
   * one as they are read and left the one before: right pressed over and over
   * comes to every button on the page. */
  if (!to && (way === 'left' || way === 'right')) {
    to = all[all.indexOf(from) + (way === 'right' ? 1 : -1)];
  }
  return light(panel, to || from, cls);
}

function step(way) {
  const was = row.at;
  row.at = walkWay(row.panel, row.at, way, row.cls);
  if (row.at !== was) {
    pageShell.sound('move');
  }
  if (row.onto && row.at) {
    row.onto(row.at);
  }
}

function pressLit() {
  if (!row.at || !row.at.isConnected || !usable(row.at)) {
    /* what was lit has gone: the light first, and a second press for it */
    row.at = walkRow(row.panel, null, 0, row.cls);
    return;
  }
  row.at.click();
}

/*
 * A key, from the shell, before the game or the pause has it. True if it was
 * the page's. `shift` is for Tab.
 */
const POINTS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
const QUIET_MS = 300;
/* and a hand still steering when a page comes up under it is not walking it:
 * a tap of an arrow after the line put the light on Film it, and the Enter
 * meant for another go took the player off to fly the quad. Longer than the
 * above, because steering goes on until the page has been seen. */
const STEER_MS = 700;
const steering = (now = performance.now()) => now - row.openedAt < STEER_MS;
export function padRowKey(code, repeat = false, shift = false) {
  if (row === null) {
    return false;
  }
  const { panel } = row;
  if (!panel.isConnected || panel.hidden) {
    return false;
  }
  if (repeat && !row.down.has(code)) {
    return true;
  }
  hands(false);
  row.down.add(code);
  const way = POINTS[code];
  if (repeat && !way) {
    return true;
  }
  const go = code === 'Enter' || code === 'NumpadEnter' || code === 'Space';
  /* a jump or an Escape hit in the last strides of a run is not an answer to
   * the page that came up under it */
  if ((go || code === 'Escape') && performance.now() - row.openedAt < QUIET_MS) {
    return true;
  }
  if (row.keys) {
    return row.keys(code) !== false;
  }
  if (way) {
    if (!steering()) {
      step(way);
    }
  } else if (code === 'Tab') {
    /* every button in turn, and the boxes to fill in between them, which
     * take the browser's own focus and give it back */
    const all = [...panel.querySelectorAll(FIELDS)].filter(usable);
    const on = document.activeElement;
    const i = all.indexOf(all.includes(on) && on.tagName !== 'BUTTON' ? on : row.at);
    const next = all[(i + (shift ? -1 : 1) + all.length) % all.length];
    if (next && next.tagName === 'BUTTON') {
      if (on && on !== document.body && on.blur) {
        on.blur();
      }
      row.at = light(panel, next, row.cls);
      if (row.onto) {
        row.onto(next);
      }
    } else if (next) {
      panel.querySelectorAll(`.${row.cls}`).forEach((b) => b.classList.remove(row.cls));
      next.focus();
    }
  } else if (go) {
    pressLit();
  } else if (code === 'Escape' && row.back) {
    pageShell.sound('back');
    row.back();
  } else if (row.own && row.own[code] && usable(row.own[code])) {
    row.own[code].click();
  } else {
    return false;
  }
  return true;
}

export function pollPadRow(now) {
  if (row === null) {
    return;
  }
  const { panel } = row;
  if (!panel.isConnected) {
    row = null;
    return;
  }
  /* put away for now, by a film over it */
  if (panel.hidden) {
    row.presses.was = null;
    return;
  }
  const p = row.presses.poll(now);
  if (!p) {
    return;
  }
  hands(true);
  if (row.keys) {
    const { keys } = row;
    for (const k of Object.keys(KEYS)) {
      if (p[k]) {
        if (keys(KEYS[k]) === false && k === 'b' && pageShell.pause) {
          pageShell.pause();
        }
        break;
      }
    }
    return;
  }
  const way = Object.keys(WAYS).find((k) => p[k]);
  if ((way && steering()) || ((p.a || p.b) && performance.now() - row.openedAt < QUIET_MS)) {
    return;
  }
  if (row.pedal && !row.presses.pad && way) {
    if (way === 'left' || way === 'right') {
      row.at = walkRow(panel, row.at, way === 'right' ? 1 : -1, row.cls);
    }
  } else if (way) {
    step(way);
  } else if (p.a) {
    pressLit();
  } else if (p.b && row.back) {
    pageShell.sound('back');
    row.back();
  }
}
