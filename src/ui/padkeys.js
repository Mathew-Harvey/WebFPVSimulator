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
 * NOTHING HELD IS A PRESS. The first look only learns what is down, because
 * the pedal or the stick that ended the run is still held when the page
 * comes up, and the button that closed one page is down when the next opens.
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

let source = null;
/* The shell's menu intent: a function that answers what padNav does. */
export function setPadSource(fn) {
  source = fn;
}

/* The buttons of the standard layout, by what they do on a page. */
const STD = {
  a: 0, b: 1, x: 2, y: 3, up: 12, down: 13, left: 14, right: 15,
};
/* How far a stick is pushed before it is a direction. */
const PUSHED = 0.6;
/* A direction held down goes again after the first, then at the second. */
const AGAIN_MS = 420;
const REPEAT_MS = 160;

export function standardPad() {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) {
    return null;
  }
  for (const g of navigator.getGamepads()) {
    if (g && g.connected && g.mapping === 'standard' && g.buttons.length >= 16) {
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
    const on = (i) => Boolean(g.buttons[i] && g.buttons[i].pressed);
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
    pad: null, a: n.select, b: n.back, x: false, y: false, up: n.up, down: n.down, left: n.left, right: n.right,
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

const NAMES = ['a', 'b', 'x', 'y', 'up', 'down', 'left', 'right'];
const HELD = new Set(['up', 'down', 'left', 'right']);

/* Presses out of levels. poll() answers what was pressed since the last
 * look, or null when there is nothing there to press. */
export class PadPresses {
  constructor(sticks = true) {
    this.sticks = sticks;
    this.was = null;
    this.pad = null;
    this.next = {};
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
      } else if (this.was && on && HELD.has(k) && this.next[k] && now >= this.next[k]) {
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
 * A ROW: the buttons of one page, walked with the pad. The one it is on
 * takes the page's own focus, with a class the page can paint, and A clicks
 * it. `back` is what B does, if anything; `cls` the class, where the page
 * has its own; `onto` is told each button it comes to; `sticks` as readPad.
 */
let row = null;

export function openPadRow(panel, {
  back = null, first = null, cls = 'is-pad', onto = null, sticks = true,
} = {}) {
  row = {
    panel, back, cls, onto, at: first, presses: new PadPresses(sticks),
  };
}

/* A page that knows its own keys, as the set up sheet does: a press is told
 * to it as the key it stands for, B as Escape. */
const KEYS = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'Enter', b: 'Escape',
};
export function openPadKeys(panel, keys, sticks = true) {
  row = {
    panel, keys, cls: 'is-pad', presses: new PadPresses(sticks),
  };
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
  const last = under.pop();
  row = last && last.panel.isConnected ? last : null;
  if (row) {
    row.presses.was = null;
  }
}

const usable = (b) => !b.disabled && b.offsetParent !== null;

export function walkRow(panel, at, step, cls = 'is-pad') {
  const all = [...panel.querySelectorAll('button')].filter(usable);
  if (!all.length) {
    return null;
  }
  const i = all.indexOf(at);
  const next = i < 0 ? all[0] : all[Math.max(0, Math.min(all.length - 1, i + step))];
  all.forEach((b) => b.classList.toggle(cls, b === next));
  if (next.scrollIntoView) {
    next.scrollIntoView({ block: 'nearest' });
  }
  return next;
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
  if (row.keys) {
    const { keys } = row;
    for (const k of Object.keys(KEYS)) {
      if (p[k]) {
        keys(KEYS[k]);
        break;
      }
    }
    return;
  }
  const go = (step) => {
    row.at = walkRow(panel, row.at, step, row.cls);
    if (row.onto && row.at) {
      row.onto(row.at);
    }
  };
  if (p.left || p.up) {
    go(-1);
  } else if (p.right || p.down) {
    go(1);
  } else if (p.a) {
    if (!row.at || !row.at.isConnected || !usable(row.at)) {
      go(0);
    }
    if (row.at) {
      row.at.click();
    }
  } else if (p.b && row.back) {
    row.back();
  }
}
