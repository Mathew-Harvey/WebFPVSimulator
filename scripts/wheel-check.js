/*
 * wheel-check.js: the steering wheel, against one made of numbers.
 *
 *   npm run check:wheel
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
 * No real wheel is on the machine this runs on, so what it holds to is what
 * can be held to without one: the bytes that go to each make, that the force
 * is the car's and turns the right way, that it holds still where a wheel
 * driven once a frame would shake, and above all that it lets go: on a
 * pause, a blur, a page that stops, a game that says nothing and a browser
 * that dies. What a driver's hands say is for a driver.
 */

import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { CABINET, cabinetPull, rimAsks, stopAt } from '../src/game/drift/help.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { Wheel, speaker, layout } from '../src/input/wheel.js';
import { Learn, LearnTurn } from '../src/input/learn.js';
import { rigPad } from '../src/input/input.js';
import { FakeBase, fakeNavigator } from './fakewheel.js';

const DEG = 180 / Math.PI;
let bad = 0;
let good = 0;
const ok = (name, pass, said = '') => {
  if (pass) {
    good += 1;
  } else {
    bad += 1;
  }
  console.log(`  ${pass ? 'ok   ' : 'FAIL '} ${name}${said ? `: ${said}` : ''}`);
};
const rest = () => new Promise((r) => {
  setImmediate(r);
});

const BINDS = {
  steer: { dev: 'hid:3670:501', axis: 0, way: 1 },
  gas: { dev: 'hid:3670:501', axis: 1, from: 0.97, to: -0.97 },
  brake: { dev: 'hid:3670:501', axis: 2, from: 0.97, to: -0.97 },
  clutch: { dev: 'hid:3670:501', axis: 5, from: 0.97, to: -0.97 },
  up: { dev: 'hid:3670:501', button: 4 },
  down: { dev: 'hid:3670:501', button: 5 },
};

/* A page that can be hidden and left, and a clock that is turned by hand. */
function rig(kind = 'simagic', opt = {}, cfg = {}) {
  const base = new FakeBase(kind, opt);
  const key = `hid:${base.vendorId.toString(16)}:${base.productId.toString(16)}`;
  const binds = JSON.parse(JSON.stringify(BINDS));
  for (const b of Object.values(binds)) {
    b.dev = key;
  }
  const on = {};
  const page = {
    addEventListener: (k, fn) => {
      on[k] = fn;
    },
    removeEventListener: () => {},
    document: { hidden: false, addEventListener: (k, fn) => {
      on[k] = fn;
    }, removeEventListener: () => {} },
  };
  const time = { t: 1000 };
  let kept = { binds, strength: 1, ...cfg };
  const store = {
    get: () => kept,
    set: (o) => {
      kept = JSON.parse(JSON.stringify(o));
    },
  };
  const nav = fakeNavigator([base], opt);
  const wheel = new Wheel(store, { navigator: nav, now: () => time.t, page });
  return {
    base, wheel, time, page, nav, store, fire: (k) => on[k] && on[k]({ type: k }),
  };
}

/* `ms` of a game at `fps`: the base ticks each ms, the car is stepped in a
 * bundle each frame, and what is sent is sent when it would be. */
async function play(R, car, ms, each, fps = 60) {
  const I = {
    throttle: 0, brake: 0, hand: 0, clutch: 0, steer: 0, shift: 0, rim: 0,
  };
  let acc = 0;
  let next = 0;
  let was = 0;
  const out = [];
  for (let t = 0; t < ms; t += 1) {
    R.time.t += 1;
    R.base.tick();
    await null;
    await null;
    if (t >= next) {
      next += 1000 / fps;
      const W = R.wheel.read();
      I.rim = W.steer * car.rack() * car.spec.lock;
      I.throttle = W.gas;
      I.brake = W.brake;
      if (each) {
        each(t, I, W);
      }
      acc += (t - was) / 1000;
      was = t;
      while (acc >= CAR_STEP) {
        acc -= CAR_STEP;
        car.step(CAR_STEP, I);
      }
      R.wheel.setLock(car.rack() * car.spec.lock * DEG);
      R.wheel.push(car.rim, car.rimK);
      out.push([t, R.base.angle * DEG, car.rim, R.base.force * R.base.nm, car.slip * DEG]);
    }
  }
  return out;
}

console.log('the bytes');
{
  const s = rig('simagic');
  ok('a Simagic EVO is woken without a press', await s.wheel.wake() && s.wheel.name === 'Simagic EVO', s.wheel.name);
  ok('and spoken to in its own way', s.wheel.speak && s.wheel.speak.constructor.name === 'Simagic');
  await s.wheel.speak.start();
  const L = s.base.log.map((r) => r.slice(1, 15).join(' '));
  ok('its gain', L[0].startsWith('64 255'), L[0]);
  ok('its effect lasts two seconds and not for ever', L[1] === '1 1 1 208 7 0 0 0 0 255 255 4 63 0', L[1]);
  await s.wheel.speak.send(-0.5);
  ok('half to the left is -5000', s.base.log.at(-1).slice(1, 5).join(' ') === '5 1 120 236', s.base.log.at(-1).slice(1, 5).join(' '));
  ok('each report is as long as the base says', s.base.log.every((r) => r.length === 64 && r[0] === 0x80));

  const p = rig('pid');
  await p.wheel.wake();
  ok('a base that describes the standard is spoken to by it', p.wheel.speak.constructor.name === 'Pid', p.wheel.name);
  await p.wheel.speak.start();
  const set = p.base.set;
  ok('a constant force, two seconds, all of its gain, along the wheel', set[0] === 3 && set[1] === 1 && (set[2] | (set[3] << 8)) === 2000 && set[8] === 255 && (set[10] & 7) === 5 && set[11] === 64, Array.from(set).join(' '));
  await p.wheel.speak.send(-0.25);
  ok('a quarter to the left', Math.abs(p.base.force + 0.25) < 0.001, String(p.base.force));
  ok('with the number the base gave it', p.base.log.at(-1)[1] === 3);

  const g = rig('logitech');
  await g.wheel.wake();
  await g.wheel.speak.start();
  await g.wheel.speak.send(1);
  ok('a Logitech G29 in its own seven bytes', g.base.log.at(-1).join(' ') === '0 17 8 255 128 0 0 0', g.base.log.at(-1).join(' '));

  g.wheel.live = true;
  g.wheel.lights(0.86);
  await rest();
  ok('and its rev lamps: four pairs of five near the red', g.base.log.at(-1).join(' ') === '0 248 18 15 0 0 0 0', g.base.log.at(-1).join(' '));
  const n = g.base.log.length;
  g.wheel.lights(0.86);
  await rest();
  ok('said once, and out when it is let go of', g.base.log.length === n);
  await g.wheel.calm();
  ok('with the force', g.base.log.at(-2)[3] === 0 && g.base.log.at(-1)[1] === 19);
  s.wheel.live = true;
  s.wheel.lights(0.9);
  ok('a base whose lamps are not known is told nothing', s.base.log.at(-1)[1] === 5);

  const m = new FakeBase('mute');
  ok('one nobody can push is still read', speaker(m) === null && layout(m).size === 1);

  /* the same report told whole at the top and in part inside */
  const twice = new FakeBase('pid');
  const inner = twice.collections[0].children[0].outputReports[0];
  twice.collections[0].outputReports.push(inner);
  twice.collections[0].children[0].outputReports = [{ reportId: 1, items: inner.items.slice(0, 1) }];
  ok('the fullest telling of a report is the one filled', speaker(twice).fill(speaker(twice).set, {}).length === 13);
}

console.log('reading');
{
  const R = rig('simagic');
  await R.wheel.wake();
  R.base.angle = 90 / DEG;
  R.base.pedals = [1, 0.5, 0];
  R.base.buttons = 1 << 4;
  R.base.say();
  R.wheel.setLock(450);
  const o = R.wheel.read();
  ok('a quarter right of 900 is a fifth of a car with 450 each way', Math.abs(o.steer - 0.2) < 0.001, o.steer.toFixed(4));
  ok('gas down, brake half way and curved', o.gas === 1 && o.brake > 0.25 && o.brake < 0.4, `${o.gas} ${o.brake.toFixed(2)}`);
  ok('a paddle', o.up && !o.down);
  R.wheel.setLock(270);
  ok('a car with a quicker rack takes it all sooner', Math.abs(R.wheel.read().steer - 1 / 3) < 0.001);
  R.wheel.setLock(700);
  R.base.angle = 450 / DEG;
  R.base.say();
  ok('a wheel that turns less far than the car still gives all of the lock', R.wheel.read().steer > 0.999);
  R.nav.hid.gone(R.base);
  ok('pulled out, it is not on', R.wheel.read().on === false);
}

console.log('driving');
{
  const R = rig('simagic', { nm: 12, lag: 1 });
  await R.wheel.wake();
  const car = new CarModel(DRIFT_CARS.r32);
  car.reset({ speed: 25 });
  /* hands that hold a corner */
  R.base.hands = (b) => (15 / DEG - b.angle) * 60 - b.rate * 2;
  let out = await play(R, car, 1500, (t, I) => {
    I.throttle = car.speed < 25 ? 0.5 : 0;
  });
  const [, a, nm, got] = out.at(-1);
  ok('turned right it pulls to the left', nm < -3 && got < -3, `${a.toFixed(0)} degrees, ${nm.toFixed(1)} Nm asked, ${got.toFixed(1)} given`);
  ok('and what is given is the car\'s', Math.abs(got - nm) < 0.6);
  ok('it came in from nothing', Math.abs(out[1][3]) < 0.3 && Math.abs(out[8][3]) < Math.abs(out[8][2]) * 0.35, `${out[1][3].toFixed(2)}, ${out[8][3].toFixed(2)} of ${out[8][2].toFixed(2)}`);
  /* let go of it at speed, in a straight line but a few degrees off it */
  R.base.hands = null;
  R.base.log.length = 0;
  out = await play(R, car, 2500);
  const late = out.slice(-40).map((r) => r[1]);
  const swing = Math.max(...late) - Math.min(...late);
  ok('let go, it comes back straight and does not shake', swing < 3 && Math.abs(late.at(-1)) < 4, `${swing.toFixed(2)} degrees of swing, ${late.at(-1).toFixed(1)} off`);
  const sent = R.base.log.filter((r) => r[1] === 5).length;
  ok('sent often, and never more than 500 a second', sent > 2.5 * 200 && sent <= 2.5 * 500 + 2, `${Math.round(sent / 2.5)} a second`);
}
for (const fps of [30, 60, 144]) {
  const R = rig('simagic', { nm: 12 });
  await R.wheel.wake();
  const car = new CarModel(DRIFT_CARS.r32);
  car.auto = false;
  car.reset({ speed: 20, gear: 3 });
  /* sideways already, in a right hander, with nobody's hands on it */
  const s = 35 / DEG;
  car.vx = Math.cos(-s) * 20;
  car.vz = Math.sin(-s) * 20;
  car.yawRate = 0.5;
  const out = await play(R, car, 3000, null, fps);
  const least = Math.min(...out.map((r) => r[1]));
  const fast = Math.max(...out.slice(1).map((r, i) => Math.abs(r[1] - out[i][1]) / ((r[0] - out[i][0]) / 1000)));
  ok(`${fps} a second: let go in a slide, the rim runs round into it by itself`, least < -150, `${least.toFixed(0)} degrees, ${fast.toFixed(0)} a second`);
  ok(`${fps} a second: and the car is caught and straight again`, Math.abs(out.at(-1)[4]) < 4 && Math.abs(out.at(-1)[1]) < 25, `slip ${out.at(-1)[4].toFixed(1)}, rim ${out.at(-1)[1].toFixed(0)}`);
}
{
  /* the tyre's own arm: lighter in the hands before the front lets go */
  const car = new CarModel(DRIFT_CARS.r32);
  car.reset({ speed: 25 });
  let most = 0;
  let at = 0;
  let grip = 0;
  let gripAt = 0;
  for (let a = 0; a < 60; a += 0.02) {
    car.step(CAR_STEP, { throttle: 0.2, rim: a / DEG });
    const f = Math.abs(car.wheels[0].fy + car.wheels[1].fy);
    if (-car.rim > most) {
      most = -car.rim;
      at = car.wheels[0].push;
    }
    if (f > grip) {
      grip = f;
      gripAt = car.wheels[0].push;
    }
  }
  ok('the rim is heaviest before the tyre gives its best', at < gripAt * 0.85, `${most.toFixed(1)} Nm at ${at.toFixed(2)} of the peak, grip at ${gripAt.toFixed(2)}`);
  ok('and it is a real car\'s weight', most > 5 && most < 16);
  car.reset({ speed: 25 });
  for (let i = 0; i < 480; i += 1) {
    car.step(CAR_STEP, { throttle: 0.1, rim: 0 });
  }
  ok('straight on, there is nothing in it', Math.abs(car.rim) < 0.05, car.rim.toFixed(3));
  const a = car.rim;
  /* over a hundredth of a second and a bit, which is what it is told for: the
   * tyres roll that long before they have answered */
  for (let i = 0; i < 6; i += 1) {
    car.step(CAR_STEP, { rim: 0.02 });
  }
  const k = (car.rim - a) / 0.02;
  ok('how it changes with the angle is told right', k < 0 && Math.abs(k / car.rimK - 1) < 0.35, `${k.toFixed(0)} against ${car.rimK.toFixed(0)}`);
}

console.log('with all the help: a cabinet');
for (const fps of [30, 60, 144]) {
  const R = rig('simagic', { nm: 12 });
  await R.wheel.wake();
  let lock = 700;
  const go = async (ms) => {
    const seen = [];
    let next = 0;
    for (let t = 0; t < ms; t += 1) {
      R.time.t += 1;
      R.base.tick();
      await null;
      await null;
      if (t >= next) {
        next += 1000 / fps;
        lock = stopAt(lock, CABINET * DEG, 1000 / fps);
        R.wheel.setLock(lock);
        const { angle } = R.wheel.read();
        const o = cabinetPull(angle, 20, 0);
        R.wheel.push(o.nm, o.k, 0.5);
        seen.push([R.base.angle * DEG, Math.abs(R.base.force * R.base.nm)]);
      }
    }
    return seen;
  };
  /* 300 degrees over when the help is turned on: carried home, not thrown */
  R.base.angle = 300 / DEG;
  R.base.hands = (b) => (300 / DEG - b.angle) * 60 - b.rate * 2;
  await go(400);
  R.base.hands = null;
  const back = await go(3000);
  const quick = Math.max(...back.slice(1).map(([a], i) => Math.abs(a - back[i][0]) * fps));
  ok(`${fps} a second: turned on with the rim most of a turn over, it is carried home and not thrown`, quick < 900 && Math.abs(back.at(-1)[0]) < 4, `${quick.toFixed(0)} degrees a second, ${Math.max(...back.map((r) => r[1])).toFixed(1)} Nm`);
  R.base.hands = (b) => (90 / DEG - b.angle) * 60 - b.rate * 2;
  const [a, held] = (await go(1200)).at(-1);
  ok(`${fps} a second: a quarter round is held with a light hand`, held > 0.8 && held < 3.4 && rimAsks(a / DEG) > 0.6, `${held.toFixed(1)} Nm, asks ${rimAsks(a / DEG).toFixed(2)}`);
  R.base.hands = null;
  const home = (await go(1500)).map((r) => r[0]);
  const late = home.slice(-Math.round(fps * 0.5));
  ok(`${fps} a second: let go, it comes home and does not shake`, Math.max(...late) - Math.min(...late) < 3 && Math.abs(late.at(-1)) < 4 && Math.min(...home) > -25, `${late.at(-1).toFixed(1)} degrees, ${Math.min(...home).toFixed(0)} past`);
}

console.log('letting go');
{
  const started = async () => {
    const R = rig('simagic');
    await R.wheel.wake();
    const car = new CarModel(DRIFT_CARS.r32);
    car.reset({ speed: 25 });
    R.base.hands = (b) => (20 / DEG - b.angle) * 60 - b.rate * 2;
    await play(R, car, 1200);
    return R;
  };
  const quiet = (R) => R.base.force === 0 && !R.base.playing;
  {
    /* a kerb between two pictures: one push, and 100 ms of the wheel's own
     * reports, at a rate no picture comes at */
    const R = await started();
    const swings = async (buzz) => {
      R.wheel.push(0, 0, 0, buzz, 170);
      const seen = [];
      for (let t = 0; t < 100; t += 1) {
        R.time.t += 1;
        R.base.tick();
        await null;
        await null;
        seen.push(R.base.force);
      }
      return seen.filter((f, k) => k && f * seen[k - 1] < 0).length;
    };
    const still = await swings(0);
    const kerb = await swings(1);
    ok('a kerb trembles in the rim between one picture and the next', kerb >= 4 && still <= 1, `${kerb} swings, ${still} without`);
    await R.wheel.close();
  }
  for (const k of ['blur', 'pagehide']) {
    const R = await started();
    const before = R.base.force;
    R.fire(k);
    await rest();
    ok(`${k}: at once`, before !== 0 && quiet(R));
    R.wheel.push(-8, 0);
    R.time.t += 20;
    R.wheel.push(-8, 0);
    await rest();
    ok(`${k}: and stays so, whatever the game says`, quiet(R));
    R.fire('focus');
    R.wheel.push(-8, 0);
    await rest();
    ok(`${k}: back again, from nothing`, R.wheel.fade < 0.05 && Math.abs(R.base.force) < 0.05);
    await R.wheel.close();
  }
  {
    const R = await started();
    R.page.document.hidden = true;
    R.fire('visibilitychange');
    await rest();
    ok('a hidden page', quiet(R));
    await R.wheel.close();
  }
  {
    const R = await started();
    R.wheel.calm();
    await rest();
    ok('a pause', quiet(R));
    await R.wheel.close();
  }
  {
    const R = await started();
    for (let i = 0; i < 180; i += 1) {
      R.time.t += 1;
      R.base.tick();
      await null;
      await null;
      await null;
    }
    await rest();
    ok('a game that has stopped, while the base goes on talking', quiet(R));
    /* it was the machine, for a moment: back sooner, and still from nothing */
    R.wheel.push(-8, 0);
    const first = R.wheel.fade;
    for (let i = 0; i < 12; i += 1) {
      R.time.t += 16;
      R.wheel.push(-8, 0);
    }
    ok('and after a stutter it is back in a fifth of a second', first === 0 && R.wheel.fade === 1);
    await R.wheel.close();
  }
  {
    const R = await started();
    R.time.t += 200;
    await new Promise((r) => {
      setTimeout(r, 190);
    });
    ok('a game that has stopped, and a base that says nothing', quiet(R));
    await R.wheel.close();
  }
  {
    const R = await started();
    /* the browser is gone: nothing is sent, ever again */
    R.base.on.clear();
    clearTimeout(R.wheel.guard);
    R.base.hands = null;
    for (let i = 0; i < 2100; i += 1) {
      R.base.tick();
    }
    ok('a browser that died: the base lets go by itself', R.base.left <= 0);
    await R.wheel.close();
  }
  {
    const R = await started();
    R.base.dead = true;
    R.time.t += 5;
    R.wheel.push(-8, 0);
    await rest();
    R.time.t += 5;
    R.wheel.push(-8, 0);
    await rest();
    ok('a base that stops answering is said to be lost, and nothing is thrown', R.wheel.why === 'lost' && !R.wheel.speak);
    await R.wheel.close();
  }
  {
    const R = await started();
    R.time.t += 5;
    R.wheel.push(NaN, NaN);
    await rest();
    ok('a number that is not one', quiet(R));
    await R.wheel.close();
  }
  {
    const R = await started();
    R.wheel.setLock(100);
    R.base.hands = null;
    R.base.angle = 120 / DEG;
    R.base.rate = 0;
    R.time.t += 30;
    R.base.say();
    R.wheel.push(0, 0);
    R.time.t += 30;
    R.base.say();
    await rest();
    ok('past the car\'s lock it is stopped', R.base.force < -0.5, (R.base.force * 12).toFixed(1));
    ok('and never by more than the base has', Math.abs(R.base.force) <= 1);
    await R.wheel.close();
  }
}

console.log('a rig on a pilot\'s desk');
{
  const chrome = (n, v, p) => `${n} (Vendor: ${v} Product: ${p})`;
  ok('a Simagic base, its pedals and a Moza are not radios', rigPad(chrome('Simagic Alpha', '0483', '0522')) && rigPad(chrome('SIMAGIC P1000', '3670', '0905')) && rigPad(chrome('MOZA R9 Base', '346E', '0002')) && rigPad('046d-c24f-Logitech G29'));
  ok('a radio, a pad and a flight stick are', ![chrome('OpenTX TX16S Joystick', '1209', '4f54'), chrome('Radiomaster Boxer Joystick', '0483', '5710'), 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)', chrome('Logitech Extreme 3D', '046d', 'c215'), chrome('T.16000M', '044f', 'b10a'), '1209-4f54-EdgeTX'].some(rigPad));
}

console.log('being shown');
{
  const base = { id: 'hid', axes: [0, 1, 1], buttons: [0, 0, 1] };
  const pad = { id: 'pad', axes: [0, 1, 0], buttons: [{ value: 0, pressed: false }] };
  const list = [base, pad];
  const T = new LearnTurn();
  T.look(list);
  for (let i = 1; i <= 20; i += 1) {
    base.axes[0] = i * 0.01;
    pad.axes[0] = i * 0.01;
    T.look(list);
  }
  ok('a quarter turn is the wheel, and 900 degrees', T.best.dev === 'hid' && T.best.axis === 0 && T.range() === 900, `${T.range()}`);
  ok('the browser\'s own list of the same wheel is known for it', T.twins().length === 1 && T.twins()[0].dev === 'pad');
  const not = [{ dev: 'hid', axis: 0 }, ...T.twins()];
  const L = new Learn({ not });
  let got = null;
  const tell = (n, fn) => {
    for (let i = 0; i < n && !got; i += 1) {
      if (fn) {
        fn(i / (n - 1));
      }
      got = L.look(list, 16);
    }
  };
  tell(10);
  /* the wheel let run back while the pedal is waited for */
  tell(20, (k) => {
    base.axes[0] = 0.2 * (1 - k);
    pad.axes[0] = 0.2 * (1 - k);
  });
  tell(30);
  ok('a wheel let go of is not a pedal', got === null);
  tell(20, (k) => {
    base.axes[1] = 1 - 2 * k;
  });
  tell(30);
  ok('a pedal held down is not one yet', got === null);
  tell(20, (k) => {
    base.axes[1] = -1 + 2 * k;
  });
  tell(40);
  ok('let up, it is', got && got.dev === 'hid' && got.axis === 1 && got.from > 0.9 && got.to < -0.9, JSON.stringify(got));
  /* a pedal the browser says 0 for until it is touched */
  const late = new Learn({ not });
  got = null;
  const p2 = { id: 'pedals', axes: [0], buttons: [] };
  const say = (n, fn) => {
    for (let i = 0; i < n && !got; i += 1) {
      fn(i / (n - 1));
      got = late.look([p2], 16);
    }
  };
  say(10, () => {});
  say(20, (k) => {
    p2.axes[0] = -1 + 2 * k;
  });
  say(20, (k) => {
    p2.axes[0] = 1 - 2 * k;
  });
  say(40, () => {});
  ok('nor is a pedal\'s nothing where the browser first said it was', got && got.from < -0.9 && got.to > 0.9, JSON.stringify(got));
  const B = new Learn({ press: true, not });
  B.look(list, 16);
  ok('a switch that is on already is not the answer', B.look(list, 16) === null);
  base.buttons[1] = 1;
  const b = B.look(list, 16);
  ok('the one that is pressed is', b && b.button === 1);
}

console.log(`\nwheel: ${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
