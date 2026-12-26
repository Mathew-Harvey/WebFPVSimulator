/*
 * bodyhands.js: what a rider or a surfer asks for this frame, off the keys, a
 * pad or a joystick, wherever they have put each thing. And the pad's shake.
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
 * FOR THE LATENCY RULE. The pad is read here and now, in the frame the bike or
 * the board is drawn in, and nothing is eased. What each thing is on is a list
 * of one or two made when it was last changed (look()), so a frame is a walk
 * over a dozen short lists: no string is built, nothing is made, and the
 * browser is asked for its pads once, as it was before any of this could be
 * moved. `node scripts/rig-check.js` times it.
 *
 * AS IT CAME IT IS AS IT WAS. The bikes' stick and triggers and the surf's
 * were never quite the same, and a rider who has moved nothing has to find
 * them where they were: `ride` stretches a trigger over what is left of it
 * past its slack and believes it once it has been seen up, `surf` does
 * neither, and its stick gets to the end a little before the thumb does.
 */

import { holdPadRow, standardPad } from '../ui/padkeys.js';
import {
  bindName, isSony, padSources, steerOf, theRig, valueOf,
} from './rig.js';

/* The presses, and the bit each is in what take() answers. */
export const HIT = Object.freeze({
  view: 1, steady: 2, help: 4, ghost: 8, pause: 16,
});
const PRESSES = Object.keys(HIT);
const NOTHING = Object.freeze([]);
/* How far the right stick goes before it whips, and how long after a joystick
 * was not found it is looked for again, ms. */
const WHIPS = 0.25;
const LOOK_MS = 500;
/* What the surf has always called these, in a ring with room for no more. */
const SHORT = { 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT' };
const SHORT_SONY = { 4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2' };
const STICK_WAYS = { 0: ['Stick left', 'Stick right'], 2: ['Right stick left', 'Right stick right'] };

/* How far down the furthest of `list` is on a pad, nought to one. */
function level(p, list) {
  let v = 0;
  for (let i = 0; i < list.length; i += 1) {
    const b = list[i];
    let q = 0;
    if (b.button !== undefined) {
      const k = p.buttons[b.button];
      q = k ? k.value || (k.pressed ? 1 : 0) : 0;
    } else {
      const a = p.axes[b.axis];
      q = a === undefined || b.from === undefined ? 0 : (a - b.from) / (b.to - b.from);
      q = q > 1 ? 1 : q;
    }
    v = q > v ? q : v;
  }
  return v;
}

/* Whether any of `list` is among the keys that are down. */
function has(K, list) {
  for (let i = 0; i < list.length; i += 1) {
    if (K.has(list[i])) {
      return true;
    }
  }
  return false;
}

/* The same of a joystick's: one control, and one that goes both ways. */
function far(b, L) {
  const v = b ? valueOf(b, L) : 0;
  return v < 0.04 ? 0 : v;
}
function turn(b, L, c) {
  for (let i = 0; b && i < L.length; i += 1) {
    if (L[i].id === b.dev) {
      return steerOf(L[i].axes[b.axis], b, c.dead, c.curve);
    }
  }
  return 0;
}

export class BodyHands {
  constructor(game, rig = theRig(game)) {
    this.game = game;
    this.rig = rig;
    this.rev = -1;
    this.out = {
      x: 0, gas: 0, stop: 0, hand: false, whip: 0, again: false,
    };
    this.key = {
      up: false, down: false, left: false, right: false, whipL: false, whipR: false, hand: false, any: false,
    };
    /* the pad it was read off last, or null, and whose the last reading was:
     * 'pad', 'stick' or '' */
    this.at = null;
    this.from = '';
    /* whether a hand has been on it since the keys were, and how long it has
     * not been there, ms (pulled) */
    this.had = false;
    this.without = 0;
    this.rested = [false, false];
    this.was = PRESSES.map(() => false);
    this.hits = 0;
    this.slots = [];
    this.lookAt = 0;
    this.words = null;
    this.wordsOf = '';
    /* until when the pad is shaking, and whether it may be asked to */
    this.until = 0;
    this.live = true;
    /* the Controls page, while it is up */
    this.paging = null;
    this.hide = () => {
      if (document.hidden) {
        this.still();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.hide);
    }
  }

  dispose() {
    this.gone = true;
    this.shut();
    this.still();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.hide);
    }
  }

  /* What each thing is on, once after a change. */
  look() {
    const { rig } = this;
    if (this.rev === rig.rev) {
      return;
    }
    this.rev = rig.rev;
    const of = (kind) => {
      const on = (id) => rig.on(kind, id);
      return {
        left: on('left'), right: on('right'), gas: on('gas'), brake: on('brake'), hand: on('hand'), whipL: on('whipL'), whipR: on('whipR'), restart: on('restart'), steer: on('steer')[0] || null, whip: on('whip')[0] || null, press: PRESSES.map(on),
      };
    };
    this.keyOn = of('keys');
    this.padOn = of('pad');
    /* Start is the whole game's, which pauses and carries on everywhere with it
     * (padStartTick in main.js): said here as well it was two presses. */
    this.padOn.press[PRESSES.indexOf('pause')] = rig.padBinds('pause').filter((b) => b.button !== 9);
    /* A flick of the right stick is still the quad's to a surfer, until that
     * stick is given something to do. */
    this.rightOwn = this.padOn.steer === null || this.padOn.steer.axis !== 0
      || ['gas', 'brake', 'hand', 'restart', ...PRESSES].some((id) => rig.padBinds(id).some((b) => b.axis !== undefined));
    this.keysOwn = rig.changed('keys');
    this.lock = rig.cfg.only ? rig.cfg.use : '';
    const B = rig.cfg.stick.binds;
    this.stickOn = B;
    this.slots = B ? [...new Set(Object.values(B).map((b) => b.dev))].map((id) => ({
      id, axes: NOTHING, buttons: NOTHING, told: null, name: '', i: -1,
    })) : [];
    this.lookAt = 0;
    this.words = null;
  }

  /* The pad: the one that was picked on the Controls page, or the first. */
  pad() {
    return this.rig.cfg.pad.id ? this.rig.padNow() || standardPad() : standardPad();
  }

  /* What nothing else may drive while it is there, or ''. */
  locked() {
    this.look();
    if (!this.lock || this.lock === 'keys') {
      return this.lock;
    }
    return (this.lock === 'pad' ? this.pad() : this.stick()) ? this.lock : '';
  }

  /* Whether the quad's own channels are only an echo of keys that have been
   * moved: the arrows are its stick whatever a rider has put them on. */
  deaf(keyboard) {
    this.look();
    return (this.keysOwn || Boolean(this.lock)) && keyboard;
  }

  /* The keys that are down, of `K`, or null for none. */
  keys(K) {
    this.look();
    const o = this.key;
    const on = this.keyOn;
    const some = K !== null && K !== undefined && K.size > 0;
    o.up = some && has(K, on.gas);
    o.down = some && has(K, on.brake);
    o.left = some && has(K, on.left);
    o.right = some && has(K, on.right);
    o.whipL = some && has(K, on.whipL);
    o.whipR = some && has(K, on.whipR);
    o.hand = some && has(K, on.hand);
    o.any = o.up || o.down || o.left || o.right || o.whipL || o.whipR || o.hand;
    return o;
  }

  /* The joystick that was set up, if it is plugged in: its places are kept, so
   * a frame looks at them and nowhere else. */
  stick() {
    this.look();
    const { slots } = this;
    if (slots.length === 0) {
      return false;
    }
    const { nav } = this.rig;
    const pads = nav && nav.getGamepads ? nav.getGamepads() : null;
    if (!pads) {
      return false;
    }
    let lost = false;
    for (let i = 0; i < slots.length; i += 1) {
      const s = slots[i];
      const p = s.i < 0 ? null : pads[s.i];
      if (p && p.connected !== false && p.id === s.name) {
        s.axes = p.axes;
        s.buttons = p.buttons;
      } else {
        s.i = -1;
        s.axes = NOTHING;
        s.buttons = NOTHING;
        lost = true;
      }
    }
    if (lost && performance.now() > this.lookAt) {
      this.lookAt = performance.now() + LOOK_MS;
      const L = padSources(nav);
      for (const s of slots) {
        const q = L.find((n) => n.id === s.id);
        if (q) {
          s.i = pads.indexOf ? pads.indexOf(q.pad) : -1;
          s.name = q.pad.id;
          s.told = q.told;
          s.axes = q.axes;
          s.buttons = q.buttons;
        }
      }
    }
    const { steer } = this.stickOn;
    for (let i = 0; i < slots.length; i += 1) {
      if (slots[i].id === steer.dev) {
        return slots[i].axes !== NOTHING;
      }
    }
    return false;
  }

  /* A press since the last look. One that is down when a page goes is not one:
   * take() is asked while it is up too. */
  edge(i, on) {
    if (on && !this.was[i]) {
      this.hits |= 1 << i;
    }
    this.was[i] = on;
  }

  /* Somebody else has had the bike: what is down now was not pressed for it. */
  forget() {
    this.was.fill(true);
    this.hits = 0;
  }

  /* What has been pressed since this was last asked, as the bits of HIT. */
  take() {
    const h = this.hits;
    this.hits = 0;
    return h;
  }

  /* What the pad says, or the joystick, or null where there is neither. */
  read() {
    this.look();
    const p = this.pad();
    this.at = p;
    if ((!p || this.rig.cfg.use === 'stick') && this.stick()) {
      this.from = 'stick';
      return this.readStick();
    }
    this.from = p ? 'pad' : '';
    return p ? this.readPad(p) : null;
  }

  /*
   * PULLED OUT, once: the pad or joystick that was being used has not been
   * there for half a second. A battery run down left the bike rolling on with
   * nobody's hands on it and nobody told. Asked once a frame after read();
   * `keys` is whether the keys are what is used, and whoever takes them up
   * with the pad still plugged in has only changed their mind. A browser
   * leaves a pad out for a frame now and then, so one frame is nothing.
   */
  pulled(dt, keys) {
    if (keys) {
      this.had = this.had && !this.from;
    }
    if (this.from) {
      const o = this.out;
      this.had = this.had || (!keys && (o.gas > 0.1 || o.stop > 0.1 || o.hand || o.x > 0.3 || o.x < -0.3));
      this.without = 0;
      return false;
    }
    this.without = this.had ? this.without + dt : 0;
    if (this.without < 500) {
      return false;
    }
    this.had = false;
    this.without = 0;
    return true;
  }

  readPad(p) {
    const o = this.out;
    const on = this.padOn;
    const c = this.rig.cfg.pad;
    const ride = this.game === 'ride';
    let x = on.steer ? steerOf(p.axes[on.steer.axis], on.steer, c.dead, 0) : 0;
    const a = x < 0 ? -x : x;
    /* finer round the middle, all of it at the end */
    if (ride) {
      x *= 1 - c.curve + c.curve * a;
    } else {
      x = Math.sign(x) * Math.min(1, (1 - c.curve) * a + (c.curve + 0.05) * a * a);
    }
    o.x = x;
    let gas = level(p, on.gas);
    let stop = level(p, on.brake);
    if (ride) {
      /* a trigger is believed once it has been seen at rest */
      this.rested[0] = this.rested[0] || stop < 0.05;
      this.rested[1] = this.rested[1] || gas < 0.05;
      gas = this.rested[1] && gas >= c.slack ? (gas - c.slack) / (1 - c.slack) : 0;
      stop = this.rested[0] && stop >= c.slack ? (stop - c.slack) / (1 - c.slack) : 0;
    } else {
      gas = gas > c.slack ? gas : 0;
      stop = stop > c.slack ? stop : 0;
    }
    o.gas = gas;
    o.stop = stop;
    o.hand = level(p, on.hand) > 0.5;
    const w = on.whip ? (p.axes[on.whip.axis] || 0) * (on.whip.way || 1) : 0;
    const l = level(p, on.whipL) > 0.5;
    const r = level(p, on.whipR) > 0.5;
    o.whip = l || r ? (r ? 1 : 0) - (l ? 1 : 0) : (w > WHIPS || w < -WHIPS ? w : 0);
    o.again = level(p, on.restart) > 0.5;
    for (let i = 0; i < PRESSES.length; i += 1) {
      this.edge(i, level(p, on.press[i]) > 0.5);
    }
    return o;
  }

  readStick() {
    const o = this.out;
    const B = this.stickOn;
    const L = this.slots;
    const c = this.rig.cfg.stick;
    o.x = turn(B.steer, L, c);
    o.gas = far(B.gas, L);
    o.stop = far(B.brake, L);
    o.hand = far(B.hand, L) > 0.5;
    const l = far(B.whipL, L) > 0.5;
    const r = far(B.whipR, L) > 0.5;
    o.whip = l || r ? (r ? 1 : 0) - (l ? 1 : 0) : turn(B.whip, L, c);
    o.again = far(B.restart, L) > 0.5;
    for (let i = 0; i < PRESSES.length; i += 1) {
      this.edge(i, far(B[PRESSES[i]], L) > 0.5);
    }
    return o;
  }

  /* Somebody has a hand on it, and not only a thumb resting there. */
  moved() {
    this.look();
    const p = this.pad();
    if (p) {
      const on = this.padOn;
      const x = on.steer ? p.axes[on.steer.axis] || 0 : 0;
      if (x > 0.4 || x < -0.4 || level(p, on.gas) > 0.3 || level(p, on.brake) > 0.3 || level(p, on.hand) > 0.3) {
        return true;
      }
    }
    if (!this.stick()) {
      return false;
    }
    const { x, gas, stop, hand } = this.readStick();
    return x > 0.4 || x < -0.4 || gas > 0.3 || stop > 0.3 || hand;
  }

  /* ------------------------------------------------------ what it is called */

  /* Which hands a page is written for: the ones that were picked, if they are
   * there, or a pad, or the keys. */
  kind() {
    this.look();
    const { use } = this.rig.cfg;
    if (use === 'keys' || (use === 'pad' && this.pad()) || (use === 'stick' && this.stick())) {
      return use;
    }
    return this.pad() ? 'pad' : (this.stick() ? 'stick' : 'keys');
  }

  /* Whether those are on buttons of their own, which the words the game came
   * with know nothing of. */
  own(kind) {
    return this.rig.changed(kind);
  }

  /* What one thing is on, as short as it can be said, or ''. Kept, because the
   * surf's lesson asks every frame. */
  word(kind, id) {
    this.look();
    const pad = kind === 'pad' ? this.at || this.pad() : null;
    const whose = pad ? pad.id : '';
    if (!this.words || (pad && this.wordsOf !== whose)) {
      this.words = { keys: {}, pad: {}, stick: {} };
      this.wordsOf = pad ? whose : this.wordsOf;
    }
    const W = this.words[kind];
    if (W[id] === undefined) {
      W[id] = this.name(kind, id);
    }
    return W[id];
  }

  name(kind, id) {
    const { rig } = this;
    if (kind === 'keys') {
      return rig.word(id, kind);
    }
    const B = rig.cfg.stick.binds || {};
    const first = (k) => (kind === 'pad' ? rig.padBinds(k)[0] : B[k]);
    if (id === 'left' || id === 'right') {
      const b = first('steer');
      const ways = b && STICK_WAYS[kind === 'stick' ? 0 : b.axis];
      return ways ? ways[(id === 'right') === ((b.way || 1) > 0) ? 1 : 0] : rig.word('steer', kind);
    }
    const b = first(id);
    if (!b) {
      return '';
    }
    if (kind === 'pad') {
      return (isSony(this.wordsOf) ? SHORT_SONY : SHORT)[b.button] || rig.word(id, kind);
    }
    /* one lever for both, which is what nearly every joystick is */
    if (b.axis === 1 && b.hat === undefined) {
      return b.to < b.from ? 'Stick forward' : 'Stick back';
    }
    return bindName(b);
  }

  /* ----------------------------------------------------- where it is changed */

  /* The Controls page, over the set up page (`sheet`, which waits behind it out
   * of sight) or over the pause. `done` is told when it has gone, and when it
   * never came: the pause under it has let go of its keys till then. `still`
   * says whether it is still wanted: a page that is late on a slow line is
   * not, once the pause it was asked for on has gone. */
  async page(root, sheet, done, still = null) {
    if (this.paging) {
      return;
    }
    this.paging = true;
    const over = () => {
      this.paging = null;
      done();
    };
    try {
      const m = await import('../ui/controlspage.js');
      const el = sheet && sheet.el;
      if (this.gone || !this.paging || (sheet && !el) || (still && !still())) {
        over();
        return;
      }
      holdPadRow(() => {
        this.paging = m.openControls(root, {
          rig: this.rig,
          game: this.game,
          done: () => {
            holdPadRow(null);
            if (el) {
              el.style.visibility = '';
            }
            this.forget();
            over();
          },
        });
      });
      if (el) {
        el.style.visibility = 'hidden';
      }
    } catch (e) {
      console.warn('controls: the page did not load', e);
      over();
    }
  }

  /* It is put away by something that will not wait: a round, or getting off. */
  shut() {
    const p = this.paging;
    if (p && p.close) {
      p.close();
    } else {
      this.paging = null;
    }
  }

  /* ------------------------------------------------------------ the shake */

  /* A pad that can shake, does: asked for when something happens, and never
   * while nobody is riding (`live`) or nobody can see. How hard is the Controls
   * page's to say, for every game at once. */
  rumble(strong, weak, ms) {
    const k = this.rig.shake;
    if (!this.live || !(k > 0) || (typeof document !== 'undefined' && document.hidden)) {
      return;
    }
    const p = this.at || this.pad();
    const a = p && p.vibrationActuator;
    if (!a || !a.playEffect) {
      return;
    }
    this.until = performance.now() + ms;
    this.shook = a;
    const said = a.playEffect('dual-rumble', {
      startDelay: 0, duration: ms, weakMagnitude: Math.min(1, weak * k), strongMagnitude: Math.min(1, strong * k),
    });
    if (said && said.catch) {
      said.catch(() => {});
    }
  }

  /* Whether what was asked for last is over: the water under a board waits for
   * it, because a new shake cuts the last one short. */
  get calm() {
    return performance.now() >= this.until;
  }

  /* No more of it, now. */
  still() {
    const a = this.shook;
    if (!a || this.calm) {
      return;
    }
    this.until = 0;
    const said = a.reset ? a.reset() : a.playEffect('dual-rumble', {
      startDelay: 0, duration: 1, weakMagnitude: 0, strongMagnitude: 0,
    });
    if (said && said.catch) {
      said.catch(() => {});
    }
  }
}
