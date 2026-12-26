/*
 * gt-bench.js: the race cars and their circuits beside the real ones.
 *
 *   npm run bench:gt            the cars, the rim, and the lap of each circuit
 *   npm run bench:gt -- --fast  without the lap driven on a wheel
 *
 * A racing game is judged against the cars and the tracks that are there, so
 * the numbers they are known by are kept here and measured again whenever a
 * car or a road is touched. Each row says what it is, what this is, and the
 * band the real one is in; a row out of its band fails the run. Where the
 * bands come from:
 *
 *   laps    the quickest of a GT3 field on the road each circuit was
 *           surveyed from, as its series or its record book has printed it;
 *           REAL below has the seconds and says which lap each is. The long
 *           forest circuit is raced with the short one joined on, and nobody
 *           prints a GT3's lap of the old circuit alone: the best of the two
 *           together is 8:08.0 (2023), and less the 98 to 102 s that the
 *           short one's part of it takes, that is about 6:28. No place is
 *           named here.
 *   the rim 6 to 8 Nm at the wheel of a GT3 car, some drivers' 10 to 12
 *           (fanatec.com, "How realistic is Fanatec torque").
 *   the car a GT3's own rules: about 500 to 550 horsepower and 1300 kg with
 *           its driver, which is 100 km/h in 3 to 4 seconds and 280 to 290 at
 *           the end of a long straight.
 *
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


import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { GT3_CARS, GT3_ORDER } from '../src/car/specs-gt3.js';
import { Driver, DRIVERS } from '../src/game/gt/driver.js';
import { AIDS, Wheel as Helping, assist } from '../src/game/gt/help.js';
import { speedsFor } from '../src/game/gt/line.js';
import { Race } from '../src/game/gt/race.js';
import { Wheel } from '../src/input/wheel.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { pick, ring } from '../src/maps/gtring/course.js';
import { FakeBase, fakeNavigator } from './fakewheel.js';

const DEG = 180 / Math.PI;
const G = 9.81;
const fast = process.argv.includes('--fast');
let bad = 0;
let rows = 0;
/* `to` null for a number with only a floor. */
function row(name, v, from, to, unit = '', places = 1) {
  const ok = v >= from && (to === null || v <= to);
  rows += 1;
  bad += ok ? 0 : 1;
  console.log(`  ${ok ? 'ok  ' : 'OUT '} ${name.padEnd(44)} ${v.toFixed(places).padStart(8)} ${unit.padEnd(5)} ${to === null ? `over ${from}` : `${from} to ${to}`}`);
}
const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const flat = () => ({
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null, gear: null,
});

console.log('the cars, on a flat road');
for (const id of GT3_ORDER) {
  const spec = GT3_CARS[id];
  console.log(` ${spec.name}`);
  const m = new CarModel(spec);
  const I = flat();
  m.reset({ speed: 0 });
  I.throttle = 1;
  let t = 0;
  let hundred = 0;
  let two = 0;
  while (t < 70) {
    t += CAR_STEP;
    m.step(CAR_STEP, I);
    hundred = hundred || (m.speed > 100 / 3.6 ? t : 0);
    two = two || (m.speed > 200 / 3.6 ? t : 0);
  }
  row('0 to 100 km/h', hundred, 2.8, 4, 's', 2);
  row('0 to 200 km/h', two, 8.4, 10.4, 's', 2);
  row('flat out', m.speed * 3.6, 270, 295, 'km/h', 0);
  m.reset({ speed: 200 / 3.6 });
  I.throttle = 0;
  I.brake = 1;
  t = 0;
  let long = 0;
  while (m.speed > 0.4 && t < 20) {
    t += CAR_STEP;
    m.step(CAR_STEP, I);
    long += m.speed * CAR_STEP;
  }
  row('200 to nothing', long, 68, 95, 'm', 0);
  /* turned in, slowly, at a steady speed: what it holds, and what the rim
   * says on the way there */
  for (const [kmh, lo, hi] of [[80, 1.3, 1.65], [200, 1.75, 2.35]]) {
    const v = kmh / 3.6;
    const c = new CarModel(spec);
    const J = flat();
    c.reset({ speed: v });
    let hold = 0;
    let holdAt = 0;
    let most = 0;
    let mostAt = 0;
    let atHold = 0;
    for (t = 0; t < 5; t += CAR_STEP) {
      J.rim = Math.max(0, t - 0.4) * 0.56 * (80 / kmh);
      J.throttle = Math.max(0, Math.min(1, (v - c.speed) * 2));
      c.step(CAR_STEP, J);
      const g = Math.abs(c.accY) / G;
      if (t > 0.5 && g > hold) {
        hold = g;
        holdAt = J.rim;
        atHold = Math.abs(c.rim);
      }
      if (t > 0.5 && Math.abs(c.rim) > most) {
        most = Math.abs(c.rim);
        mostAt = J.rim;
      }
    }
    row(`held in a corner at ${kmh}`, hold, lo, hi, 'g', 2);
    row(`the rim at its heaviest, ${kmh}`, most, 5, 12, 'Nm');
    row('and that comes first, by', (holdAt - mostAt) * DEG, 4, null, 'deg', 0);
    row('it goes light before the front does, by', 100 * (1 - atHold / most), 12, 60, '%', 0);
  }
}

/* ------------------------------------------------ a wheel on a desk */

const BINDS = {
  steer: { dev: 'hid:3670:501', axis: 0, way: 1 },
  gas: { dev: 'hid:3670:501', axis: 1, from: 0.97, to: -0.97 },
  brake: { dev: 'hid:3670:501', axis: 2, from: 0.97, to: -0.97 },
};
async function desk() {
  const base = new FakeBase('simagic', { nm: 12 });
  const time = { t: 1000 };
  const wheel = new Wheel({ get: () => ({ binds: BINDS, strength: 1 }), set: () => {} }, { navigator: fakeNavigator([base], {}), now: () => time.t, page: null });
  await wheel.wake();
  return { base, wheel, time };
}
async function tick(D) {
  D.time.t += 1;
  D.base.tick();
  await null;
  await null;
}

console.log('\nlet go of at speed, on a 12 Nm Simagic base');
for (const fps of [30, 60, 144]) {
  const D = await desk();
  const m = new CarModel(GT3_CARS.shiden);
  m.reset({ speed: 55 });
  const I = flat();
  /* held four degrees off straight, and then nobody's */
  D.base.hands = (b) => (4 / DEG - b.angle) * 60 - b.rate * 2;
  let next = 0;
  const seen = [];
  for (let t = 0; t < 4000; t += 1) {
    if (t === 800) {
      D.base.hands = null;
    }
    await tick(D);
    if (t >= next) {
      next += 1000 / fps;
      const W = D.wheel.read();
      I.rim = W.steer * m.rack() * m.spec.lock;
      I.throttle = 0.4;
      for (let k = 0; k < Math.round(1 / fps / CAR_STEP); k += 1) {
        m.step(CAR_STEP, I);
      }
      D.wheel.setLock(m.rack() * m.spec.lock * DEG);
      D.wheel.push(m.rim, m.rimK, m.spec.oil * Math.min(1, m.speed / 40));
      if (t > 2800) {
        seen.push(D.base.angle * DEG);
      }
    }
  }
  row(`${fps} pictures a second: the rim's own shake`, Math.max(...seen) - Math.min(...seen), 0, 1.5, 'deg', 2);
  row(`${fps} pictures a second: off straight`, Math.abs(seen.at(-1)), 0, 2, 'deg', 2);
}

if (!fast) {
  /* A driver's hands on the rim itself, all round Ryusei Ring in the race car
   * only: nothing but what a person at a desk has. */
  console.log('\na lap with hands on a wheel, no help');
  pick('gtring');
  const D = await desk();
  const race = new Race({
    laps: 3, level: 0, practice: true, seed: 3, bots: 0, player: { car: 'shiden', slot: 0, livery: 0 },
  });
  const c = race.player;
  const m = c.model;
  Object.assign(m.aids, {
    abs: 0.9, tc: 0.55, esc: 0, steer: 0,
  });
  const who = new Driver(m.spec, DRIVERS[0], 0.93, 5);
  who.put(c.s, c.d, c.speed);
  /* it looks where the car is and says what its hands would do; the rim and
   * the race are what move it */
  who.car = Object.create(m);
  who.car.step = () => {};
  m.world.ground = who.ground;
  who.ground.forget();
  const I = flat();
  let to = 0;
  D.base.hands = (b) => Math.max(-22, Math.min(22, (to - b.angle) * 80 - b.rate * 3.4));
  let next = 0;
  let most = 0;
  let sum = 0;
  let n = 0;
  let lap = Infinity;
  let offs = 0;
  let frame = 0;
  let t = 0;
  const full = m.rack() * m.spec.lock;
  while (c.lap < 3 && t < 260000) {
    await tick(D);
    t += 1;
    if (t >= next) {
      next += 1000 / 60;
      const W = D.wheel.read();
      frame += 1;
      if (frame % 2) {
        who.think(1 / 30, c, race.cars);
      }
      who.drive(1 / 60);
      to = who.input.steer * full;
      Object.assign(I, { throttle: who.input.throttle, brake: who.input.brake, rim: W.steer * full });
      race.step(1 / 60, I);
      for (const e of race.events) {
        if (e.kind === 'lap') {
          lap = e.time;
        } else if (e.kind === 'off') {
          offs += 1;
        }
      }
      race.events.length = 0;
      D.wheel.setLock(full * DEG);
      D.wheel.push(m.rim, m.rimK, m.spec.oil * Math.min(1, m.speed / 40));
      const f = Math.abs(D.base.force * D.base.nm);
      most = Math.max(most, f);
      if (m.speed > 20) {
        sum += f * f;
        n += 1;
      }
    }
  }
  const ideal = speedsFor(m.spec, 1).time;
  row('the lap, against the quickest there is', lap / ideal, 1, 1.12, 'x', 3);
  row('all four wheels off the road', offs, 0, 1, '', 0);
  row('walls touched', c.hits, 0, 0, '', 0);
  row('through the arms, all the way round', Math.sqrt(sum / n), 2, 7, 'Nm');
  row('at its most', most, 6, 12, 'Nm');
}

/* ------------------------------------------------ the circuits */

console.log('\na lap of each, against the quickest of a real field');
const REAL = {
  gtreiho: 97.85, /* pole, 2026: 1:37.850, and in 2024 1:38.147 */
  gtparco: 105.09, /* pole, 2025: 1:45.086, and the tenth of them 1:45.502 */
  gteifelgp: 114.28, /* the record in a race: 1:54.284 */
  gtridge: 81.23, /* pole, 2026: 1:21.228 */
  gtardennes: 135.11, /* pole of the day's race, 2025: 2:15.113 */
  gtnuit: 232.79, /* pole of the class, 2025: 3:52.789 */
  gtmount: 121.28, /* pole, 2025: 2:01.276, and the best ever 2:00.882 */
  gteifel: 388, /* worked out, as above */
};
/* The lap the best driver there is does with the road to themselves, second
 * time round: the car's own best is what a line says, and this is hands. */
function driven(car, long) {
  const race = new Race({
    laps: 9, level: 0, bots: 1, seed: 5, field: [{ car, k: 0 }],
  });
  const c = race.cars[0];
  c.bot.pace = 1;
  c.bot.who = DRIVERS[0];
  c.bot.swing = 0;
  while (c.lap < (long ? 3 : 4) && race.t < 2000) {
    race.step(1 / 60);
    race.events.length = 0;
  }
  return c.best;
}
for (const id of Object.keys(REAL)) {
  const C = CIRCUITS[id];
  pick(id, (await C.real()).default);
  const all = GT3_ORDER.map((k) => speedsFor(GT3_CARS[k], 1).time);
  const real = REAL[id];
  console.log(` ${C.name}, ${(ring().length / 1000).toFixed(2)} km: ${all.map(mmss).join(', ')}. The real field: ${mmss(real)}`);
  row('the best of them over the real one', Math.min(...all) / real, 0.96, 1.05, 'x', 3);
  const did = GT3_ORDER.map((k) => driven(k, ring().length > 9000));
  console.log(`   driven by the best there is: ${did.map(mmss).join(', ')}`);
  row('the best driven lap over the real one', Math.min(...did) / real, 0.96, 1.03, 'x', 3);
  row('and the four of them apart by', 100 * (Math.max(...all) / Math.min(...all) - 1), 0, 1.6, '%', 2);
}

if (!fast) {
  /* And with help, on the same base: the motor shows the way round, softly,
   * and never sets the rim shaking. Nobody holds it at all, and then somebody
   * holds it straight with two fingers, who is not to be fought. */
  console.log('\nwith help, the rim shows the way');
  for (const [h, fps] of [[0, 30], [0, 60], [0, 144], [1, 60], [2, 60]]) {
    const D = await desk();
    const race = new Race({
      laps: 2, level: 0, practice: true, seed: 3, bots: 0, player: { car: 'shiden', slot: 0, livery: 0 },
    });
    const c = race.player;
    const m = c.model;
    Object.assign(m.aids, AIDS[h]);
    const help = new Helping();
    const R = ring();
    const S = speedsFor(m.spec, 0.94);
    const full = m.rack() * m.spec.lock;
    const I = flat();
    let next = 0;
    let turned = 0;
    let wrong = 0;
    let shook = 0;
    let way = 0;
    let most = 0;
    let bends = 0;
    let knocked = -1;
    /* (with nobody's hands on it and little help the first minute is nearly
     * all straight: it is watched until it has been round enough) */
    for (let t = 0; t < 60000 || (bends < 6 * fps && t < 150000); t += 1) {
      await tick(D);
      if (t < next) {
        continue;
      }
      next += 1000 / fps;
      const W = D.wheel.read();
      Object.assign(I, { throttle: m.speed < 38 ? 0.8 : 0.2, brake: 0, rim: W.steer * full });
      assist(I, m, c.at.i, S, R.n, R.step, c.d - R.lineD[c.at.i], 0);
      help.hold('wheel', h, I, m, c, R, 1 / fps);
      race.step(1 / fps, I);
      /* a turn that a wall gave it is not a bend: it is put back, and given
       * a second to be going again */
      if (race.events.some((e) => e.kind === 'hit')) {
        race.bringBack(c);
        knocked = t + 1000;
      }
      race.events.length = 0;
      D.wheel.setLock(full * DEG);
      D.wheel.push(m.rim * help.pull + help.show, m.rimK * help.pull, m.spec.oil * Math.min(1, m.speed / 40));
      const bend = m.yawRate;
      if (t > knocked && Math.abs(bend) > 0.25 && Math.abs(c.d) < R.half[c.at.i]) {
        bends += 1;
        turned += Math.sign(D.base.angle) === Math.sign(bend) ? 1 : 0;
        wrong += Math.sign(D.base.angle) !== Math.sign(bend) && Math.abs(D.base.angle) > 0.2 ? 1 : 0;
      }
      const w = Math.abs(D.base.rate) > 1.2 ? Math.sign(D.base.rate) : 0;
      shook += w && way && w !== way ? 1 : 0;
      way = w || way;
      most = Math.max(most, Math.abs(D.base.force * D.base.nm));
    }
    const name = `${['all of it', 'steering help', 'some'][h]}, ${fps} pictures a second`;
    row(`${name}: the rim turns with the bends`, (100 * turned) / bends, 70, 100, '%', 0);
    row('and against them', (100 * wrong) / bends, 0, 15, '%', 0);
    row('back and forth', shook / 60, 0, 1.2, 'a second', 2);
    row('at its most', most, 0.5, 9, 'Nm');
  }
}

console.log(`\n${rows - bad} of ${rows} in their band`);
process.exit(bad ? 1 : 0);
