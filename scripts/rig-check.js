/*
 * rig-check.js: what a car is driven with, and which button does what,
 * without a page (src/input/rig.js, learn.js and the reading half of
 * wheel.js).
 *
 *   node scripts/rig-check.js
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
 *
 * The controllers are numbers in here, laid out as browsers tell them, so
 * what this proves is what can be got wrong without one: that a button has
 * one job, in both games; that what was kept is read whatever it is; that a
 * thing pulled out, asleep or plugged in twice does what a driver expects;
 * and that nothing presses a pedal nobody has touched. The page itself is
 * the mini games' check (minigames-check.js, part controls, and keys-ride and
 * keys-surf for the bikes and the surf).
 */

import {
  ACTIONS, FRESH_RIG, MENU, Rig, actionOf, actionsFor, bindName, cleanBinds, drivenWith, isSony, keyName, kindOf, kindsFor, menuPress, padSources, plainName, putOn, steerOf, usualStick, valueOf,
} from '../src/input/rig.js';
import { BodyHands, HIT } from '../src/input/bodyhands.js';
import { Learn, LearnRange, LearnTurn } from '../src/input/learn.js';
import { FRESH, Wheel } from '../src/input/wheel.js';
import { FakeBase, fakeNavigator } from './fakewheel.js';

let bad = 0;
let good = 0;
const ok = (name, pass, said = '') => {
  if (pass) {
    good += 1;
  } else {
    bad += 1;
  }
  console.log(`  ${pass ? 'ok   ' : 'FAIL '} ${name}${said !== '' ? `: ${said}` : ''}`);
};

const XBOX = 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)';
const SONY = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
const FLIGHT = 'T.16000M (Vendor: 044f Product: b10a)';

const thing = (id, axes, buttons, mapping = '') => ({
  id, connected: true, mapping, axes: Array(axes).fill(0), buttons: Array.from({ length: buttons }, () => ({ pressed: false, value: 0 })),
});
const xbox = (id = XBOX) => thing(id, 4, 17, 'standard');
const set = (p, i, v = 1) => {
  p.buttons[i] = { pressed: v > 0.5, value: v };
};
const nav = (...pads) => ({ pads, getGamepads() { return this.pads; } });
const shelf = (kept = null) => ({
  kept, get() { return this.kept; }, set(o) { this.kept = JSON.parse(JSON.stringify(o)); },
});
const rigOf = (n = nav(), kept = null, more = {}) => new Rig(shelf(kept), { navigator: n, page: null, now: () => 0, ...more });
const down = (...c) => new Set(c);

console.log('what comes on what');
for (const game of ['drift', 'gt']) {
  const R = rigOf();
  R.game = game;
  for (const kind of ['keys', 'mouse', 'pad']) {
    R.cfg.use = kind;
    const on = new Map();
    const twice = [];
    for (const a of actionsFor(kind, game)) {
      for (const b of R.on(kind, a.id)) {
        const k = JSON.stringify(b);
        if (on.has(k)) {
          twice.push(`${k} is ${on.get(k)} and ${a.id}`);
        }
        on.set(k, a.id);
      }
    }
    ok(`${game}, ${kind}: no button has two jobs as it comes`, twice.length === 0, twice.join(', '));
    const need = actionsFor(kind, game).filter((a) => a.group === 'Driving' || a.group === 'Gears' || ['view', 'restart'].includes(a.id));
    ok(`${game}, ${kind}: and everything needed to drive is on something`, need.every((a) => R.on(kind, a.id).length > 0), need.filter((a) => !R.on(kind, a.id).length).map((a) => a.id).join());
  }
}
{
  const R = rigOf();
  ok('start again is View in a drift car, and up on the pad in a race', R.padBinds('restart')[0].button === 8);
  R.game = 'gt';
  ok('which is what the race has', R.padBinds('restart')[0].button === 12);
  const u = usualStick('x');
  const seen = {};
  const two = Object.entries(u).filter(([id, b]) => {
    const k = JSON.stringify(b);
    const was = seen[k];
    seen[k] = id;
    /* the clutch is the drift cars' and looking back the race's */
    return was && !(actionOf(was).only && actionOf(id).only);
  });
  ok('nor on the usual joystick', two.length === 0, JSON.stringify(two));
  const none = ACTIONS.filter((a) => a.code && new Set(ACTIONS.filter((q) => q.code === a.code)).size > 1);
  ok('and no two things are the same key to the games', none.length === 0);
}

console.log('one button, one job');
{
  const R = rigOf();
  const lost = R.bind('pad', 'clutch', { button: 0 });
  ok('a button given to another is off what it did, and that is said', lost && lost.id === 'hand' && R.padBinds('hand').length === 0 && R.padBinds('clutch')[0].button === 0);
  R.bind('pad', 'hand', { button: 1 });
  ok('and can be given something else', R.padBinds('hand')[0].button === 1);
  ok('it is kept', R.store.kept.pad.binds.clutch[0].button === 0);
}
{
  /* X is the clutch of a drift car, and looks back in a race */
  const R = rigOf();
  const lost = R.bind('pad', 'hand', { button: 2 });
  ok('X to the hand brake in a drift car takes it off the clutch', lost.id === 'clutch' && R.padBinds('clutch').length === 0);
  R.game = 'gt';
  ok('and off looking back in the race, which has it from the start', R.padBinds('hand')[0].button === 2 && R.padBinds('back').length === 0);
  R.bind('pad', 'back', { button: 1 });
  R.game = 'drift';
  const l2 = R.bind('pad', 'hand', { button: 1 });
  ok('one the driver gave the race is taken off it from the drift page too', l2 && l2.id === 'back');
  R.game = 'gt';
  ok('so it is one thing there as well', R.padBinds('back').length === 0 && R.padBinds('hand')[0].button === 1);
  /* the other way: a thing of its own in each */
  const Q = rigOf();
  Q.bind('pad', 'clutch', { button: 1 });
  Q.game = 'gt';
  ok('the clutch and looking back may share one: no game has both', Q.bind('pad', 'back', { button: 1 }) === null && Q.padBinds('back')[0].button === 1);
  Q.game = 'drift';
  ok('each in its own', Q.padBinds('clutch')[0].button === 1);
}
{
  const R = rigOf();
  R.bind('keys', 'gas', 'ShiftRight', 1);
  R.game = 'gt';
  ok('right shift to the gas is off the race\'s gear up, which keeps E', R.codes('up').join() === 'KeyE' && R.codes('gas').join() === 'KeyW,ShiftRight', `${R.codes('up')} and ${R.codes('gas')}`);
  R.bind('keys', 'gas', null, 1);
  ok('and is back on it once the gas gives it up', R.codes('up').join() === 'KeyE,ShiftRight');
  R.bind('keys', 'gas', 'KeyW', 1);
  ok('the same key twice on one thing is once', R.codes('gas').join() === 'KeyW');
  R.cfg.keys.binds = {};
  R.save();
  ok('all put back is all back', R.codes('gas').join() === 'KeyW,ArrowUp' && !R.changed('keys'));
}
{
  let q = putOn(usualStick('s'), 'view', { dev: 's', button: 0 }, 'stick');
  ok('a joystick\'s too', q.lost.id === 'hand' && !q.binds.hand && q.binds.view.button === 0);
  q = putOn(q.binds, 'mOk', { dev: 's', button: 0 }, 'stick');
  ok('but one on the road may also choose in the menus', q.lost === null && q.binds.view.button === 0 && q.binds.mOk.button === 0);
  q = putOn(q.binds, 'mBack', { dev: 's', button: 0 }, 'stick');
  ok('and there one is one', q.lost.id === 'mOk');
  q = putOn(q.binds, 'hand', { dev: 'other', button: 0 }, 'stick');
  ok('the same number on another device is another button', q.lost === null && q.binds.view.button === 0);
  q = putOn(usualStick('s'), 'clutch', { dev: 's', axis: 1, from: 0, to: 1 }, 'stick');
  ok('one half of a lever is not the other half', q.lost.id === 'brake' && q.binds.gas.to === -1);
  q = putOn(q.binds, 'clutch', null);
  ok('cleared is on nothing', q.binds.clutch === undefined && q.lost === null);
}

console.log('keys');
{
  const R = rigOf();
  R.bind('keys', 'restart', 'KeyT');
  ok('a key moved to does what it did', R.canon('KeyT') === 'KeyR');
  ok('and the one it was on does nothing', R.canon('KeyR') === '');
  ok('a pedal\'s key is no press', R.canon('KeyW') === '');
  ok('one that was never anything is itself', R.canon('KeyF') === 'KeyF' && R.canon('BracketLeft') === 'BracketLeft');
  R.bind('keys', 'hand', 'BracketLeft');
  ok('until it is given a job', R.canon('BracketLeft') === '');
  for (const g of ['drift', 'gt']) {
    R.game = g;
    ok(`${g}: minus and equals are the seat's view`, R.canon('Minus') === 'Minus' && R.canon('NumpadAdd') === 'Equal');
  }
  R.game = 'drift';
  ok('the shell leaves the driver\'s own keys be, and only those', R.mine('KeyT', true) && !R.mine('KeyV', true) && R.mine('KeyV'));
  R.read(down('KeyD', 'KeyW', 'Space'));
  ok('held down they drive', R.keys.x === 1 && R.keys.gas === 1 && R.keys.hand === 0 && R.keys.moved, `${R.keys.hand}`);
  R.read(down('KeyA', 'KeyD', 'BracketLeft'));
  ok('both ways at once is straight on, and the hand brake is where it was put', R.keys.x === 0 && R.keys.hand === 1);
  R.read(null);
  ok('no keys is no keys', !R.keys.moved);
  ok('the words are what is on the keyboard', R.words('gas', 'keys') === 'W / \u2191' && R.words('restart', 'keys') === 'T' && keyName('Digit4') === '4' && keyName('Numpad4') === 'Pad 4');
}

console.log('a pad');
{
  const p = xbox();
  const R = rigOf(nav(null, p));
  R.read(null);
  ok('at rest it asks for nothing', R.pad.on && !R.pad.moved && R.pad.x === 0 && R.pad.gas === 0);
  p.axes[0] = 0.07;
  R.read(null);
  ok('a thumb off a worn stick is straight on', R.pad.x === 0);
  p.axes[0] = 1;
  set(p, 7, 0.5);
  R.read(null);
  ok('all the way is all of the lock, and half a trigger half the gas', R.pad.x === 1 && Math.abs(R.pad.gas - 0.485) < 0.01, `${R.pad.x} ${R.pad.gas.toFixed(3)}`);
  p.axes[0] = 0.5;
  R.read(null);
  const half = R.pad.x;
  R.cfg.pad.curve = 0;
  R.read(null);
  ok('finer round the middle is less at half, and none is a straight line', half < 0.4 && Math.abs(R.pad.x - (0.5 - 0.08) / 0.92) < 1e-6, `${half.toFixed(2)} and ${R.pad.x.toFixed(2)}`);
  R.cfg.pad.slack = 0.2;
  set(p, 7, 0.19);
  R.read(null);
  ok('slack in a trigger is nothing yet', R.pad.gas === 0);
  set(p, 7, 1);
  R.read(null);
  ok('and all of it is still all of it', R.pad.gas === 1);
  R.takeHits();
  set(p, 3);
  R.read(null);
  R.read(null);
  const h = R.takeHits();
  ok('a press is one press however long it is held', h.join() === 'view', h.join());
}
{
  /* a trigger that a browser says is down before it has been touched */
  const p = xbox();
  set(p, 7, 1);
  const R = rigOf(nav(p));
  R.read(null);
  ok('a trigger down when it is plugged in is not the gas', R.pad.gas === 0);
  set(p, 7, 0);
  R.read(null);
  set(p, 7, 1);
  R.read(null);
  ok('until it has been let go once', R.pad.gas === 1);
}
{
  const p = xbox();
  const N = nav(p);
  const R = rigOf(N);
  R.pick('pad');
  set(p, 7, 0);
  R.read(null);
  set(p, 7, 1);
  R.read(null);
  let who = R.whose('', null, false);
  ok('the gas pressed, the car is the pad\'s', who === 'pad');
  N.pads = [null];
  R.read(null);
  who = R.whose(who, null, false);
  ok('asleep, or pulled out with the gas down, it is not left on the gas', who === 'keys' && !R.pad.on);
  R.read(down('KeyW'));
  ok('and the keys drive it', R.whose(who, null, false) === 'keys');
  const q = xbox();
  N.pads = [null, null, q];
  R.read(null);
  who = R.whose(who, null, false);
  ok('awake again in another place it is known, and nothing is pressed', R.pad.on && who === 'keys');
  set(q, 7, 1);
  R.read(null);
  ok('and touched, it has the car again', R.whose(who, null, false) === 'pad');
}
{
  const a = xbox();
  const b = xbox();
  const c = xbox(SONY);
  const N = nav(a, b, c);
  const R = rigOf(N);
  ok('the first there is, where none was picked', R.padNow() === a);
  R.cfg.pad.id = SONY;
  ok('or the one that was', R.padNow() === c);
  R.cfg.pad.id = `${XBOX}#2`;
  ok('or the second of two the same', R.padNow() === b);
  N.pads = [a, null, null];
  ok('or, with that one gone, the one there is', R.padNow() === a);
  ok('what is printed on them is their own', R.words('view', 'pad') === 'Y' && isSony(SONY));
  N.pads = [c];
  ok('on either', R.words('view', 'pad') === '\u25b3' && R.words('gas', 'pad') === 'Right trigger');
}
{
  const p = xbox();
  const R = rigOf(nav(p));
  R.bind('pad', 'gas', { axis: 3, from: 0, to: -1 });
  R.bind('pad', 'brake', { axis: 3, from: 0, to: 1 });
  p.axes[3] = 0;
  R.read(null);
  p.axes[3] = -1;
  R.read(null);
  ok('a stick for both pedals: up is the gas', R.pad.gas === 1 && R.pad.brake === 0);
  p.axes[3] = 1;
  R.read(null);
  ok('and down the brake', R.pad.gas === 0 && R.pad.brake === 1);
}

console.log('a joystick');
{
  const s = thing(FLIGHT, 6, 16);
  const R = rigOf(nav(s));
  ok('it is a stick, and a pad is a pad', kindOf(s) === 'stick' && kindOf(xbox()) === 'pad' && kindOf(thing('Radiomaster TX16S (Vendor: 1209)', 8, 24, 'standard')) === 'stick');
  ok('and a box of pedals is a rig', kindOf(thing('Heusinkveld Pedals', 3, 0)) === 'wheel');
  R.read(null);
  ok('not set up it does not drive', !R.stick.on);
  R.cfg.stick.binds = usualStick(FLIGHT);
  R.save();
  s.axes[0] = -1;
  s.axes[1] = -1;
  set(s, 0);
  R.read(null);
  ok('laid out as usual: over, forward and the trigger', R.stick.on && R.stick.x === -1 && R.stick.gas === 1 && R.stick.brake === 0 && R.stick.hand === 1);
  s.axes[1] = 1;
  R.read(null);
  ok('one lever in two halves: back is the brake', R.stick.gas === 0 && R.stick.brake === 1);
  R.takeHits();
  set(s, 4);
  R.read(null);
  ok('its buttons are pressed', R.takeHits().join() === 'view');
  /* a hat: one axis of eight places, and past its end when let go */
  R.cfg.stick.binds.mUp = { dev: FLIGHT, axis: 5, hat: -1 };
  R.cfg.stick.binds.mRight = { dev: FLIGHT, axis: 5, hat: -0.429 };
  s.axes[5] = 9 / 7;
  R.read(null);
  R.takeHits();
  s.axes[5] = -1;
  R.read(null);
  ok('a direction pad told as an axis', R.takeHits().join() === 'mUp');
  s.axes[5] = 9 / 7;
  R.read(null);
  s.axes[5] = -5 / 7;
  R.read(null);
  ok('and the corner between two is both', R.takeHits().sort().join() === 'mRight,mUp');
  s.axes[5] = 9 / 7;
  R.read(null);
  s.axes[5] = 1;
  R.read(null);
  ok('up left is up as well', R.takeHits().join() === 'mUp');
}
{
  const b = { axis: 0, mid: 0.2, lo: -0.9, hi: 0.95, way: 1 };
  ok('a stick that lies off its middle is straight there, and full at each of its ends', steerOf(0.2, b, 0.04, 0) === 0 && steerOf(0.95, b, 0.04, 0) === 1 && steerOf(-0.9, b, 0.04, 0) === -1);
  ok('and the other way round', steerOf(0.95, { ...b, way: -1 }, 0, 0) === -1);
  const L = [{ id: 'a', axes: [0.5], buttons: [0.3] }];
  ok('slack and a whole pedal, trimmed', Math.abs(valueOf({ dev: 'a', axis: 0, from: 0, to: 1, lo: 0.2, hi: 0.8 }, L) - 0.5) < 1e-9);
  ok('a paddle that is not a switch has a middle', valueOf({ dev: 'a', button: 0 }, L) === 0.3);
}

console.log('pedals, levers and boxes on their own cables');
{
  const pedals = thing('Pedals P1000 (Vendor: 3670 Product: 0905)', 3, 0);
  const lever = thing('SHH Shifter (Vendor: 1001 Product: 0001)', 1, 16);
  const hand = thing('SHH Shifter (Vendor: 1001 Product: 0001)', 1, 16);
  const N = nav(pedals, lever, hand);
  const ids = padSources(N).map((s) => s.id);
  ok('two of the same are two', ids[1] !== ids[2] && ids[2] === `${ids[1]}#2`);
  N.pads = [pedals, null, hand];
  ok('and pulling the first out does not make the second into it', padSources(N)[1].id === ids[2]);
  N.pads = [pedals, lever, hand];
  ok('back in, each is what it was', padSources(N).map((s) => s.id).join() === ids.join());
  N.pads = [pedals, hand, lever];
  /* the browser's own places are all that tells two of the same apart */
  const base = new FakeBase('simagic');
  const F = fakeNavigator([base], { pads: N.pads });
  const dev = 'hid:3670:501';
  const G = { dev: pedals.id, axis: 0, from: 1, to: -1 };
  const W = new Wheel(shelf({
    binds: {
      steer: { dev, axis: 0, way: 1 }, gas: G, brake: { ...G, axis: 1 }, clutch: { ...G, axis: 2 }, g1: { dev: ids[1], button: 0 }, g2: { dev: ids[1], button: 1 }, gr: { dev: ids[1], button: 7 }, hand: { dev: ids[2], axis: 0, from: 0, to: 1 },
    },
  }), { navigator: F, page: null, now: () => 0 });
  await W.wake();
  base.say();
  let o = W.read();
  ok('a pedal nobody has touched since it was plugged in is up, whatever a browser says it is', o.on && o.gas === 0 && o.brake === 0 && o.clutch === 0, `${o.gas} ${o.brake} ${o.clutch}`);
  pedals.axes[0] = 1;
  pedals.axes[1] = 1;
  pedals.axes[2] = 1;
  W.read();
  pedals.axes[0] = 0;
  o = W.read();
  ok('and once it has spoken, half way is half way', Math.abs(o.gas - 0.5) < 0.01);
  ok('a lever in no gate is out of gear', o.gear === 0);
  set(N.pads[1], 1);
  o = W.read();
  ok('in second', o.gear === 2);
  set(N.pads[1], 1, 0);
  set(N.pads[1], 7);
  ok('in reverse', W.read().gear === -1);
  N.pads[2].axes[0] = 0.8;
  ok('the hand brake on the other one of the two', Math.abs(W.read().hand - 0.8) < 0.01);
  N.pads.splice(1, 1, null);
  ok('the lever pulled out, the car has its gears and not no gear', W.read().gear === null);
  N.pads.splice(0, 1, null);
  o = W.read();
  ok('the pedals pulled out, nothing is pressed and it still steers', o.on && o.gas === 0 && o.brake === 0);
  F.hid.gone(base);
  ok('and the base pulled out, it is not on', !W.read().on);
  await W.close();
}
{
  /* the same by the wheel's own road: two handbrakes of one make added */
  const base = new FakeBase('simagic');
  const one = new FakeBase('mute');
  const two = new FakeBase('mute');
  const F = fakeNavigator([base, one, two]);
  const S = shelf({ binds: { steer: { dev: 'hid:3670:501', axis: 0 } }, more: ['hid:1234:1'] });
  const W = new Wheel(S, { navigator: F, page: null, now: () => 0 });
  await W.wake();
  ok('two of one make by their own road are two as well', W.more.map((m) => m.key).join() === 'hid:1234:1,hid:1234:1#2', W.more.map((m) => m.key).join());
  one.buttons = 0;
  two.buttons = 1;
  one.say();
  two.say();
  const L = W.sources();
  ok('and each has its own buttons', valueOf({ dev: 'hid:1234:1', button: 0 }, L) === 0 && valueOf({ dev: 'hid:1234:1#2', button: 0 }, L) === 1);
  W.forget('hid:1234:1#2');
  ok('one taken off leaves the other', W.more.length === 1 && W.cfg.more.join() === 'hid:1234:1');
  W.forget('hid:1234:1');
  ok('and then there is none, and none looked for', W.more.length === 0 && W.cfg.more.length === 0);
  /* a dial's click is over before the next frame */
  const D = { t: 100 };
  W.now = () => D.t;
  base.buttons = 1 << 9;
  base.say();
  base.buttons = 0;
  base.say();
  const hot = () => valueOf({ dev: 'hid:3670:501', button: 9 }, W.sources());
  ok('a dial\'s click, gone in a thousandth, is there for the next frame', hot() === 1);
  D.t = 150;
  ok('and is let go of after', hot() === 0);
  D.t = 160;
  base.buttons = 1 << 9;
  base.say();
  ok('and again for the next click', hot() === 1);
  await W.close();
}
{
  /* the rim's own buttons in the pages */
  const was = {};
  const W = { menu: { mUp: false, mOk: false, restart: false }, up: false, down: false };
  menuPress(W, was, true);
  W.menu.mUp = true;
  ok('up on a rim is up on the page, once', menuPress(W, was, true) === MENU.mUp && menuPress(W, was, true) === '');
  W.up = true;
  ok('a gear up goes', menuPress(W, was, true) === 'Enter');
  W.down = true;
  ok('and a gear down walks the rows', menuPress(W, was, true) === 'ArrowDown');
}

console.log('whose hands');
{
  const p = xbox();
  const s = thing(FLIGHT, 6, 16);
  const R = rigOf(nav(p, s));
  R.cfg.stick.binds = usualStick(FLIGHT);
  R.pick('pad');
  R.cfg.only = true;
  s.axes[1] = -1;
  R.read(down('KeyW'));
  ok('only this one drives: keys and a joystick leave it be', R.whose('pad', { on: true }, true) === 'pad');
  R.cfg.only = false;
  R.read(down('KeyW'));
  ok('and without it, whatever is touched has it', R.whose('pad', null, false) === 'keys');
  R.read(null);
  ok('a joystick too', R.whose('keys', null, false) === 'stick');
  s.axes[1] = 0;
  R.read(null);
  ok('a wheel turned takes it', R.whose('stick', { on: true }, true) === 'wheel');
  ok('and nobody touching anything leaves it where it was', R.whose('wheel', { on: true }, false) === 'wheel' && R.whose('touch', null, false) === 'touch' && R.whose('radio', null, false) === 'radio');
  R.cfg.only = true;
  R.nav.pads = [null, s];
  R.read(down('KeyW'));
  ok('the only one unplugged, the keys can still stop the car', R.whose('pad', null, false) === 'keys');
}
{
  const ears = {};
  const w = {
    innerWidth: 1000, addEventListener: (k, fn) => { ears[k] = fn; }, removeEventListener: (k) => { delete ears[k]; },
  };
  const T = { t: 0 };
  const R = rigOf(nav(), null, { page: w, now: () => T.t });
  R.pick('mouse');
  ears.mousemove({ clientX: 500 });
  ok('the middle of the window is straight on', R.aim() === 0);
  ears.mousemove({ clientX: 800 });
  ok('and the reach is the whole lock', R.aim() === 1);
  ears.mousedown({ button: 0, target: null });
  R.read(null);
  ok('the left button is the gas', R.keys.gas === 1 && R.whose('', null, false) === 'mouse');
  ears.mousedown({ button: 2, target: { closest: () => true } });
  R.read(null);
  ok('one on a button of the page is the page\'s', R.keys.brake === 0);
  ears.wheel({ deltaY: -3, target: null });
  ears.wheel({ deltaY: -3, target: null });
  R.read(null);
  ok('a notch of its wheel is one gear', R.takeHits().join() === 'up' && R.keys.up);
  T.t = 100;
  R.read(null);
  ok('and is not held', !R.keys.up);
  ears.blur();
  R.read(null);
  ok('a window left has nothing held down', R.keys.gas === 0);
  R.pick('keys');
  ok('picked something else, the mouse is not listened to', Object.keys(ears).length === 0);
}
{
  const p = xbox();
  const N = nav(p);
  const R = rigOf(N);
  ok('nobody has said: a pad that is there is what it is driven with', drivenWith(R, null) === 'pad');
  ok('or a wheel that is set up', drivenWith(R, { ready: true }) === 'wheel');
  R.pick('keys');
  ok('until somebody says', drivenWith(R, { ready: true }) === 'keys');
}

console.log('what was kept');
{
  const usual = JSON.stringify(FRESH_RIG);
  for (const [name, k] of [
    ['nothing', null], ['a word', 'hello'], ['a number', 7], ['a list', [1, 2]], ['half of one', { pad: null, stick: 4, keys: { binds: null } }],
    ['nonsense', { use: 'spoon', only: 'yes', pad: { dead: 'x', curve: null, slack: NaN, shake: Infinity, binds: { gas: 'KeyW', brake: [{}], hand: [null], nope: [{ button: 1 }] }, id: 4 }, mouse: { reach: 0, binds: [] }, stick: { binds: { gas: { dev: 'a', axis: 1 } } } }],
  ]) {
    let said = '';
    try {
      const R = rigOf(nav(xbox()), JSON.parse(JSON.stringify(k)));
      R.read(down('KeyW'));
      R.whose('', null, false);
      R.words('gas', 'pad');
      if (!(R.keys.gas === 1 && Number.isFinite(R.pad.x) && R.cfg.mouse.reach > 0 && R.cfg.use === '')) {
        said = JSON.stringify(R.cfg);
      }
    } catch (e) {
      said = String(e);
    }
    ok(`${name} is read, and drives`, said === '', said);
  }
  ok('and what a set up is before anybody has touched it is as it was', JSON.stringify(FRESH_RIG) === usual);
  const R = rigOf(nav(), { use: 'stick', stick: { binds: usualStick('a'), dead: 0.1, name: 'A' }, keys: { binds: { gas: ['KeyI'] }, speed: 9 } });
  ok('what is good in one is kept', R.cfg.use === 'stick' && R.cfg.stick.binds.gas.to === -1 && R.cfg.stick.dead === 0.1 && R.codes('gas', 'keys').join() === 'KeyI' && R.cfg.keys.speed === 2);
  ok('a pedal with no ends is not one', Object.keys(cleanBinds({ gas: { dev: 'a', axis: 1 }, brake: { dev: 'a', axis: 1, from: 0, to: 1 }, steer: { dev: 'a', button: 1 } })).join() === 'brake');
  for (const k of [null, 'x', { more: null, binds: 'x', range: 'wide', strength: null }, { binds: { steer: { button: 3 } }, twins: 4 }]) {
    const W = new Wheel(shelf(k), { navigator: {}, page: null, now: () => 0 });
    ok(`a wheel's too: ${JSON.stringify(k)}`, !W.ready && !W.read().on && W.cfg.range === FRESH.range && Array.isArray(W.cfg.more));
  }
  const full = { get: () => null, set: () => { throw new Error('full'); } };
  let threw = false;
  try {
    new Rig({ get: () => null, set() {} }, { navigator: null, page: null }).save();
    new Rig(null, { navigator: null, page: null }).save();
  } catch (e) {
    threw = true;
  }
  ok('and with nowhere to keep it, it lasts the session', !threw && Boolean(full));
}

console.log('being shown, by moving it');
{
  const told = (list, steps, L) => {
    let got = null;
    for (const fn of steps) {
      fn();
      got = got || L.look(list, 16);
    }
    return got;
  };
  const sweep = (p, i, from, to, n = 12) => Array.from({ length: n }, (_, k) => () => {
    p.axes[i] = from + ((to - from) * k) / (n - 1);
  });
  const still = (n) => Array.from({ length: n }, () => () => {});
  {
    /* everything is nought until the first report, and that is the wheel's */
    const p = thing('Wheel and pedals', 4, 10);
    const T = new LearnTurn();
    const L = [p];
    T.look(L);
    p.axes = [0.01, 1, 1, 1];
    T.look(L);
    for (let i = 1; i <= 25; i += 1) {
      p.axes[0] = i * 0.01;
      T.look(L);
    }
    ok('pedals that wake with the wheel are not the wheel', T.best.axis === 0 && T.range() === 720 && T.twins().length === 0, `axis ${T.best.axis}, ${T.range()}`);
  }
  {
    const p = thing('hat', 8, 4);
    const got = told([p], [...still(3), () => { p.axes[6] = 1; }, ...still(3), () => { p.axes[6] = 0; }, ...still(2)], new Learn({ press: true }));
    ok('a direction pad told as two axes is a press of one way of it', got && got.axis === 6 && got.from === 0 && got.to === 1, JSON.stringify(got));
    const q = thing('hat', 8, 4);
    q.axes[7] = 9 / 7;
    const g2 = told([q], [...still(3), () => { q.axes[7] = 0.143; }, ...still(3)], new Learn({ press: true }));
    ok('and told as one, the place on it', g2 && g2.axis === 7 && Math.abs(g2.hat - 0.143) < 0.001);
  }
  {
    const p = thing('paddles', 6, 2);
    p.axes = [0, -1, -1, 0, 0, 0];
    const got = told([p], [...still(3), ...sweep(p, 1, -1, 1)], new Learn({ press: true }));
    ok('a clutch paddle that rests at one end is a press before it is let go', got && got.axis === 1 && got.from === -1 && got.to > -0.3 && valueOf({ ...got }, [{ ...p, axes: [0, 1] }]) === 1, JSON.stringify(got));
  }
  {
    const p = thing('pedals', 3, 0);
    const got = told([p], [...still(3), ...sweep(p, 0, 1, -1), ...still(3), ...sweep(p, 0, -1, 1), ...still(20)], new Learn({}));
    ok('and one a browser first called half way', got && got.from > 0.9 && got.to < -0.9, JSON.stringify(got));
    const g2 = told([p], [...still(3), ...sweep(p, 1, 0, -1), ...sweep(p, 1, -1, 0), ...still(20)], new Learn({ not: [{ dev: 'pedals', axis: 1, from: 0, to: 1 }] }));
    ok('two pedals on one axis: the other half of it is the other pedal', g2 && g2.axis === 1 && g2.to < -0.9, JSON.stringify(g2));
  }
  {
    const R = new LearnRange();
    for (const v of [0, 0.98, 0.98, 0.2, -0.9, 0.97]) {
      R.look(v);
    }
    const e = R.end();
    ok('a pedal\'s two ends, and which of them is up', e.from > 0.9 && e.to < -0.8, JSON.stringify(e));
    const S = new LearnRange();
    for (const v of [0.02, -0.8, 0.9, 0.03]) {
      S.look(v);
    }
    ok('and a stick\'s, and its middle', S.mid().mid === 0.03 && S.mid().lo === -0.8);
    ok('one that has not moved is not learnt', new LearnRange().end() === null);
  }
}

console.log('a bike and a board');
/* What the two of them did with a pad before anything on it could be moved,
 * written out as it was, buttons by their numbers. */
const past = (v, d) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));
const WAS = {
  ride: (p) => {
    const x = past(p.axes[0], 0.07);
    return {
      x: x * (0.6 + 0.4 * Math.abs(x)), gas: past(p.buttons[7].value, 0.03), stop: past(p.buttons[6].value, 0.03), hand: p.buttons[0].value > 0.5, whip: Math.abs(p.axes[2]) > 0.25 ? p.axes[2] : 0,
    };
  },
  surf: (p) => {
    const a = Math.max(0, Math.abs(p.axes[0]) - 0.12) / 0.88;
    const v = (i) => (p.buttons[i].value > 0.08 ? p.buttons[i].value : 0);
    return {
      x: Math.sign(p.axes[0]) * Math.min(1, 0.6 * a + 0.45 * a * a), gas: v(7), stop: v(6), hand: p.buttons[0].value > 0.5, whip: 0,
    };
  },
};
/* The page's own navigator is what the hands ask for a pad that nobody picked. */
const plug = (n) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: n });
const bodyOf = (game, n = nav(), kept = null) => {
  plug(n);
  const cars = { cfg: { pad: { shake: 1 } }, save() {} };
  const R = new Rig(shelf(kept), {
    navigator: n, page: null, now: () => 0, game, shaken: cars,
  });
  return { R, H: new BodyHands(game, R), cars };
};
for (const game of ['ride', 'surf']) {
  const p = xbox();
  const { H } = bodyOf(game, nav(p));
  H.read();
  let far = 0;
  let where = '';
  for (let i = 0; i <= 200; i += 1) {
    const v = i / 100 - 1;
    p.axes[0] = v;
    p.axes[2] = -v;
    set(p, 7, Math.abs(v));
    set(p, 6, 1 - Math.abs(v));
    set(p, 0, i % 2);
    const was = WAS[game](p);
    const is = H.read();
    for (const k of Object.keys(was)) {
      const d = Math.abs(Number(was[k]) - Number(is[k]));
      if (d > far) {
        far = d;
        where = `${k} at ${v}: ${was[k]} was, ${is[k]} is`;
      }
    }
  }
  ok(`${game}: a pad nobody has set up is what it was, all the way across`, far < 1e-9, where);
  const said = [];
  for (const [i, bit] of [[5, HIT.view], [3, 0], [1, 0], [2, 0], [4, 0], [9, 0]]) {
    set(p, i);
    H.read();
    said.push(H.take() === bit);
    set(p, i, 0);
    H.read();
  }
  ok(`${game}: the right shoulder is the camera, and Start is left to the game's own pause`, said.every(Boolean), said.join());
  set(p, 3);
  ok(`${game}: and Y is start again`, H.read().again === true);
  const on = (...c) => ({ ...H.keys(down(...c)) });
  const both = (id, ...c) => c.every((k) => on(k)[id]) && Object.values(on(c[0])).filter(Boolean).length === 2;
  ok(`${game}: the keys are the ones they were`, both('up', 'KeyW', 'ArrowUp') && both('down', 'KeyS', 'ArrowDown') && both('left', 'KeyA', 'ArrowLeft') && both('right', 'KeyD', 'ArrowRight') && both('hand', 'Space') && (game === 'surf' || (both('whipL', 'KeyQ') && both('whipR', 'KeyE'))) && !on('KeyX').any && !H.keys(null).any);
  const { R } = bodyOf(game);
  ok(`${game}: and so are the letters`, ['KeyV', 'KeyR', 'KeyM', ...(game === 'ride' ? ['KeyC', 'KeyG'] : [])].every((c) => R.canon(c) === c) && R.pauseKeys() === null);
  const twice = [];
  for (const kind of ['keys', 'pad']) {
    const seen = new Set();
    for (const a of actionsFor(kind, game)) {
      for (const b of R.on(kind, a.id)) {
        const k = kind + JSON.stringify(b);
        if (seen.has(k)) {
          twice.push(k);
        }
        seen.add(k);
      }
    }
  }
  const u = Object.values(usualStick('x', game)).map((b) => JSON.stringify(b));
  ok(`${game}: nothing has two jobs as it comes, on a joystick either`, twice.length === 0 && new Set(u).size === u.length, twice.join());
  ok(`${game}: no wheel to turn and no mouse`, kindsFor(game).map((k) => k.id).join() === 'pad,stick,keys');
}
for (const game of ['ride', 'surf']) {
  const p = xbox();
  const { R, H } = bodyOf(game, nav(p));
  R.bind('keys', 'hand', 'KeyF', 0);
  ok(`${game}: a key moved does it, the next time it is looked at`, H.keys(down('KeyF')).hand && !H.keys(down('Space')).hand);
  ok(`${game}: and is said`, H.word('keys', 'hand') === 'F' && H.own('keys') && !H.own('pad'), H.word('keys', 'hand'));
  const lost = R.bind('keys', 'view', 'KeyW', 0);
  ok(`${game}: a key that had a job has the new one and not the old, and that is said`, lost && lost.id === 'gas' && R.canon('KeyW') === 'KeyV' && !H.keys(down('KeyW')).up && H.keys(down('ArrowUp')).up && R.pauseKeys() !== null, JSON.stringify(lost));
  R.bind('pad', 'hand', { button: 2 }, 0);
  set(p, 0);
  const a = H.read().hand;
  set(p, 0, 0);
  set(p, 2);
  ok(`${game}: a button moved does it, and the old one does not`, H.read().hand && !a);
  set(p, 2, 0);
  R.bind('pad', 'gas', { axis: 3, from: 0, to: -1 }, 0);
  p.axes[3] = -1;
  set(p, 7);
  H.read();
  p.axes[3] = 0;
  const idle = H.read().gas;
  p.axes[3] = -1;
  ok(`${game}: a stick pushed forward can be the trigger`, H.read().gas === 1 && idle === 0);
  p.axes[3] = 0;
  const { H: H2, R: R2 } = bodyOf(game, nav(p), R.store.kept);
  set(p, 2);
  ok(`${game}: it is there the next time`, H2.keys(down('KeyF')).hand && H2.read().hand && R2.canon('KeyW') === 'KeyV');
  R2.cfg.keys.binds = {};
  R2.cfg.pad.binds = {};
  R2.save();
  set(p, 2, 0);
  set(p, 0);
  ok(`${game}: and put back it is as it came`, H2.keys(down('Space')).hand && !H2.keys(down('KeyF')).hand && H2.read().hand && !R2.changed('keys') && !R2.changed('pad'));
  for (const k of [null, 5, 'no', [], { use: 'wheel' }, { use: 'mouse' }, { keys: { binds: { hand: 'KeyF', gas: [7], no: ['KeyP'] } }, pad: { binds: { hand: [{ button: 'x' }], steer: 3 }, dead: 'x' }, stick: { binds: { steer: null } } }]) {
    const { R: Q, H: J } = bodyOf(game, nav(xbox()), k);
    ok(`${game}: whatever was kept can be read: ${JSON.stringify(k)}`, Q.cfg.use === '' && J.keys(down('KeyA')).left && Number.isFinite(J.read().x));
  }
}
{
  const { R } = bodyOf('ride');
  const { R: S } = bodyOf('surf');
  R.bind('keys', 'hand', 'KeyF', 0);
  ok('what a bike is ridden with is not what a board is', S.codes('hand')[0] === 'Space');
  const q = bodyOf('surf');
  q.R.shake = 0;
  ok('but how hard a pad shakes is one thing for every game', q.cars.cfg.pad.shake === 0 && q.R.shake === 0);
}
{
  /* the lever is the pedal and the brake, and nothing drives until it is set up */
  const p = thing(FLIGHT, 6, 16);
  const { R, H } = bodyOf('ride', nav(p));
  ok('a joystick nobody has set up is nobody\'s', H.read() === null && H.kind() === 'keys');
  R.cfg.stick.binds = usualStick(FLIGHT, 'ride');
  R.save();
  p.axes[0] = 1;
  p.axes[1] = -1;
  set(p, 0);
  const o = { ...H.read() };
  ok('and one set up rides', H.from === 'stick' && o.x === 1 && o.gas === 1 && o.stop === 0 && o.hand, JSON.stringify(o));
  R.cfg.stick.binds = putOn(R.cfg.stick.binds, 'whip', { dev: FLIGHT, axis: 5, way: 1, mid: 0 }, 'stick', 'ride').binds;
  R.save();
  p.axes[5] = -1;
  ok('with a twist of it for the whip', H.read().whip === -1);
  p.connected = false;
  ok('pulled out, it lets go', H.read() === null);
}
{
  const p = xbox();
  const { R, H } = bodyOf('surf', nav(p));
  let asked = [];
  p.vibrationActuator = { playEffect: (n, o) => { asked.push(o); return Promise.resolve(); }, reset: () => { asked.push('stop'); return Promise.resolve(); } };
  H.read();
  H.rumble(0.8, 0.5, 4000);
  ok('a pad that can shake does', asked.length === 1 && asked[0].strongMagnitude === 0.8 && !H.calm);
  H.still();
  ok('and stops when it is told to', asked[1] === 'stop' && H.calm);
  asked = [];
  H.live = false;
  H.rumble(1, 1, 100);
  H.live = true;
  R.shake = 0;
  H.rumble(1, 1, 100);
  R.shake = 1;
  p.vibrationActuator = null;
  H.rumble(1, 1, 100);
  ok('and is never asked while nobody rides, with it off, or where it cannot', asked.length === 0);
}
{
  /* WHAT A FRAME OF IT COSTS. Said and not judged: a machine with three other
   * things to do is no measure of anything. That nothing is made is judged. */
  const p = xbox();
  const { R, H } = bodyOf('ride', nav(p));
  R.bind('keys', 'hand', 'KeyF', 0);
  R.bind('pad', 'hand', { button: 2 }, 0);
  const K = down('KeyW', 'KeyA');
  const pads = globalThis.navigator.getGamepads;
  let looks = 0;
  globalThis.navigator.getGamepads = function () {
    looks += 1;
    return pads.call(this);
  };
  H.keys(K);
  H.read();
  ok('a frame asks the browser for its pads once', looks === 1, String(looks));
  const run = (n) => {
    const at = performance.now();
    for (let i = 0; i < n; i += 1) {
      p.axes[0] = (i % 100) / 100;
      H.keys(K);
      H.read();
      H.take();
    }
    return ((performance.now() - at) * 1e3) / n;
  };
  run(2e5);
  const us = run(2e5);
  const slot = [H.keys(K), H.read()];
  ok('and what it answers is the same two things every time', slot[0] === H.keys(K) && slot[1] === H.read());
  console.log(`        ${us.toFixed(2)} microseconds a frame, keys and pad`);
}

console.log('what it is called');
{
  ok('a thing by the name on its box', plainName(XBOX) === 'Xbox 360 Controller' && plainName('Xbox 360 Controller (XInput STANDARD GAMEPAD)') === 'Xbox 360 Controller' && plainName('046d-c24f-Logitech G29') === 'Logitech G29' && plainName(`${FLIGHT}#2`) === 'T.16000M' && plainName('') === 'USB device');
  ok('a button by its number, or its letter on a pad', bindName({ button: 3 }) === 'Button 4' && bindName({ button: 3 }, { pad: true }) === 'Y' && bindName({ axis: 5, hat: -1 }) === 'Direction pad up' && bindName(null) === '');
}

console.log(`\nrig: ${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
