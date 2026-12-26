/*
 * gt-hands.js: people of two kinds driving a race car with four kinds of
 * thing in their hands. `drive()` is what scripts/gt-check.js asks its
 * questions of; on its own this prints the table.
 *
 *   node scripts/gt-hands.js --map=gtreiho [--on=pad,wheel] [--help=0,1] [--heavy=2]
 *
 * EVERY ONE GOES THROUGH THE GAME'S OWN HANDS, src/game/gt/hands.js and
 * src/input/rig.js: a pad here is a stick and two triggers with a dead place
 * in the middle and a curve, a mouse is a place across a window, a wheel is
 * an angle of a rim that a pair of arms can only turn so fast. What a person
 * does with them is the same for all four, as near as it can be.
 *
 * `new` is somebody's first evening: sees the road as it was over a third of
 * a second ago, looks again three or four times a second and holds what they
 * have until then, turns too much or not at all, brakes when the arrows go
 * red and with all of it, and is as often a car's width off the line as on it.
 * `able` is somebody who has the hang of it: a fifth of a second, a steady
 * hand, and half a car's width.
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

import { fileURLToPath } from 'node:url';
import { pick, ring } from '../src/maps/gtring/course.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { GT3_CARS } from '../src/car/specs-gt3.js';
import { Race } from '../src/game/gt/race.js';
import { Hands } from '../src/game/gt/hands.js';
import {
  AIDS, MANUAL, Nowhere, assist, mind, Wheel,
} from '../src/game/gt/help.js';
import { speedsFor } from '../src/game/gt/line.js';
import { Rig } from '../src/input/rig.js';

export const DEVICES = ['keys', 'pad', 'mouse', 'wheel'];
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));
const HZ = 60;
/* How fast an arm turns a rim, radians a second, and a thumb or a wrist goes
 * across what it has, of the whole of it. */
const ARMS = 9;
const THUMB = 9;
const WRIST = 5;

export const KINDS = {
  new: {
    late: 22, look: [0.2, 0.2], off: 0.6, pace: 0.86, gain: 9, steps: 3, foot: 1.5, feel: 0.8, near: 0.15,
  },
  able: {
    late: 12, look: [0.04, 0.02], off: 0.35, pace: 0.95, gain: 7, steps: 0, foot: 4, feel: 0.75, near: 0.03,
  },
};

/* The four, as something `Hands` can read. `put(steer, rim, gas, brake)`. */
function deviceOf(on, m) {
  const pad = {
    id: 'Pad (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
  };
  const page = null;
  const rig = new Rig(null, { navigator: { getGamepads: () => (on === 'pad' ? [pad] : []) }, page, now: () => 0 });
  const h = new Hands(rig);
  h.car = m;
  const keys = new Set();
  const W = {
    on: true, angle: 0, steer: 0, gas: 0, brake: 0, clutch: 0, hand: 0, up: false, down: false, gear: null, menu: {}, full: 0,
  };
  const set = (b, v) => {
    pad.buttons[b].value = v;
    pad.buttons[b].pressed = v > 0.5;
  };
  const key = (k, down) => (down ? keys.add(k) : keys.delete(k));
  let thumb = 0;
  if (on === 'mouse') {
    rig.cfg.use = 'mouse';
    rig.watching = true;
  }
  if (on === 'wheel') {
    h.device = { ready: true, read: () => W };
  }
  return {
    h,
    keys,
    put(steer, rim, gas, brake) {
      if (on === 'keys') {
        key('KeyD', steer > 0);
        key('KeyA', steer < 0);
        key('KeyW', gas > 0.5);
        key('KeyS', brake > 0.3);
      } else if (on === 'pad') {
        thumb += clamp(steer - thumb, -THUMB / HZ, THUMB / HZ);
        pad.axes[0] = thumb;
        set(7, gas);
        set(6, brake);
      } else if (on === 'mouse') {
        thumb += clamp(steer - thumb, -WRIST / HZ, WRIST / HZ);
        rig.mouseX = thumb * rig.cfg.mouse.reach;
        rig.mouseKeys[gas > 0.5 ? 'add' : 'delete']('Mouse0');
        rig.mouseKeys[brake > 0.3 ? 'add' : 'delete']('Mouse2');
      } else {
        const full = m.rack() * m.spec.lock;
        W.angle += clamp(clamp(rim, -full, full) - W.angle, -ARMS / HZ, ARMS / HZ);
        W.steer = W.angle / full;
        W.gas += clamp(gas - W.gas, -8 / HZ, 5 / HZ);
        W.brake += clamp(brake - W.brake, -10 / HZ, 7 / HZ);
      }
    },
  };
}

/* One of them, round `laps` of the circuit that is up. */
export function drive({
  on = 'pad', kind = 'new', help = 0, car = 'shiden', laps = 2, practice = true, bots = 0, level = 0, seed = 4, habit = 0, heavy = 1,
}) {
  const R = ring();
  const race = new Race({
    laps, practice, bots, level, seed, player: { car },
  });
  const c = race.player;
  const m = c.model;
  const P = KINDS[kind];
  const D = deviceOf(on, m);
  const { h } = D;
  const W = new Wheel();
  const lost = new Nowhere();
  Object.assign(m.aids, AIDS[help]);
  c.easy = help === 0;
  c.tyres.steady = c.easy;
  m.auto = true;
  /* (and nobody hurls a car with little help down twenty kilometres of road
   * eight metres wide the way they do round a lap they know) */
  const S = speedsFor(m.spec, R.length > 9000 && help > 0 ? 0.84 : 0.94);
  const full = m.rack() * m.spec.lock;
  const past = [];
  let r = seed * 31 + 7;
  const rnd = () => {
    r = (r * 16807) % 2147483647;
    return r / 2147483647 - 0.5;
  };
  const out = {
    on, kind, help, laps: [], offs: 0, spins: 0, walls: 0, backs: 0, saw: 0, off: 0, bumps: 0, place: 0, race, at: [],
  };
  let think = 0;
  let noise = 0;
  let steer = 0;
  let rim = 0;
  let gas = 0;
  let brake = 0;
  let spun = false;
  let over = false;
  let way = 0;
  let stuck = 0;
  const far = R.length / 1000;
  for (let f = 0; f < HZ * 80 * far * laps && !over; f += 1) {
    past.push([m.x, m.z, m.hx, m.hz, m.speed, c.at.i, m.yawRate]);
    if (past.length > 40) {
      past.shift();
    }
    const o = past[Math.max(0, past.length - 1 - P.late)];
    think -= 1 / HZ;
    if (think <= 0) {
      think = P.look[0] + (rnd() + 0.5) * P.look[1];
      const hold = Math.min(1, think * 3);
      noise += rnd() * 2 * P.off * Math.sqrt(hold) * 1.4 - noise * hold * 0.8;
      const v = o[4];
      const j = (o[5] + Math.round((7 + v * (0.5 + P.late / 80)) / R.step)) % R.n;
      let l = clamp(R.lineD[j] + noise, 1 - R.half[j], R.half[j] - 1);
      for (const q of race.cars) {
        const g = q.s - c.s;
        if (q !== c && g > 3 && g < 22 && c.speed > q.speed - 1 && Math.abs(q.d - c.d) < 3) {
          l = clamp(q.d + (q.d > 0 ? -2.8 : 2.8), 1.2 - R.half[j], R.half[j] - 1.2);
        }
      }
      const tx = R.x[j] - R.hz[j] * l - o[0];
      const tz = R.z[j] + R.hx[j] * l - o[1];
      const away = Math.atan2(o[2] * tz - o[3] * tx, o[2] * tx + o[3] * tz);
      const a = away - o[6] * (0.1 + P.late / 200);
      const k = (2 * Math.sin(clamp(away, -1.2, 1.2))) / Math.max(6, Math.hypot(tx, tz));
      const cap = m.spec.gripF * (9.81 + (0.61 * (m.spec.downF + m.spec.downR) * v * v) / m.spec.mass);
      const ask = clamp((k * v * v) / cap, -1.15, 1.15);
      /* `heavy` is a thumb that does that many times as much as it needs;
       * `habit` is who turns into a bend because it is one, whatever the
       * help is already doing about it, by that much of all there is */
      const lean = Math.abs(ask) > 0.25 ? ask * habit : 0;
      steer = clamp((Math.abs(a) < P.near ? 0 : a * P.gain * heavy) + lean, -1, 1);
      if (on === 'keys') {
        const dz = kind === 'new' ? 0.07 : 0.022 + (h.steer * a > 0 ? -0.008 : 0.008);
        steer = Math.abs(a) > dz ? Math.sign(a) : Math.sign(lean) * (rnd() + 0.5 < habit ? 1 : 0);
      } else if (P.steps) {
        steer = Math.round(steer * P.steps) / P.steps;
      }
      /* a rim: the bend the road wants of the car, what the front tyres slip
       * for it */
      rim = (k * m.spec.wheelbase) * (1 - P.feel) + m.spec.peakF * (0.75 * ask + 0.25 * ask ** 3);
      /* the feet: by the arrows on the road, unless all of it is done */
      const vw = S.v[(o[5] + Math.round((v * (0.2 + P.late / 60)) / R.step)) % R.n] * P.pace;
      const red = help < MANUAL || kind === 'able' ? v - vw : v - vw * 1.05;
      brake = help > 0 && red > (kind === 'new' ? 1.5 : 0.5) ? clamp(red / P.foot, 0.3, 1) : 0;
      gas = brake > 0 || (help > 0 && red > 0) ? 0 : 1;
      if (help === 0) {
        gas = 1;
      }
      const w = Math.abs(steer) > 0.3 ? Math.sign(steer) : 0;
      out.saw += w && way && w !== way ? 1 : 0;
      way = w || way;
    }
    /* (round to where the front of the car is going it goes by itself: that
     * is the pull in it, and nobody has to see anything first) */
    const go = Math.atan2(m.v + m.yawRate * m.a, Math.max(3, m.u));
    D.put(steer, clamp((rim + go * P.feel) * m.rack(), -full, full), f < 6 ? 0 : gas, brake);
    const I = h.read(1 / HZ, D.keys, null, true, m.speed);
    if (help === 0 && race.phase === 'race') {
      assist(I, m, c.at.i, S1(m), R.n, R.step, c.d - R.lineD[c.at.i], I.rim === null ? W.alone : 0);
      mind(I, c, race.cars, race.L);
      if (lost.step(I, m, 1 / HZ)) {
        race.bringBack(c);
        out.backs += 1;
      }
    }
    W.hold(h.who, help, I, m, c, R, 1 / HZ);
    race.step(1 / HZ, I);
    /* turned about or up against something: the button for it is pressed */
    stuck = race.phase === 'race' && (m.speed < 2 || m.hx * R.hx[c.at.i] + m.hz * R.hz[c.at.i] < 0) ? stuck + 1 / HZ : 0;
    if (stuck > 3) {
      stuck = 0;
      race.bringBack(c);
      out.backs += 1;
    }
    const slip = Math.abs(m.slip);
    if (m.speed > 5 && slip > 0.6) {
      if (!spun) {
        out.spins += 1;
        out.at.push(`s${Math.round(c.s)}`);
      }
      spun = true;
    } else if (slip < 0.2) {
      spun = false;
    }
    out.off += Math.abs(c.d) > R.half[c.at.i] ? 1 / HZ : 0;
    for (const e of race.events) {
      out.bumps += e.kind === 'hit' && e.other && (e.car === c || e.other === c) && e.hard > 6 ? 1 : 0;
      if (e.car !== c) {
        continue;
      }
      if (e.kind === 'lap') {
        out.laps.push(e.time);
        over = practice && out.laps.length >= laps;
      }
      if (e.kind === 'off') {
        out.offs += 1;
        out.at.push(Math.round(c.s));
      }
      if (e.kind === 'hit' && !e.other && e.hard > 3) {
        out.walls += 1;
        out.at.push(`w${Math.round(c.s)}`);
      }
      over = over || e.kind === 'finish';
    }
    race.events.length = 0;
  }
  out.place = c.place;
  return out;
}
/* what the help brakes by is the game's own table: gt.js */
const S1 = (m) => m.said || (m.said = speedsFor(m.spec, 0.94));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (k, or) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${or}`).slice(k.length + 3);
  const C = CIRCUITS[arg('map', 'gtring')];
  pick(C.id, C.real ? (await C.real()).default : null);
  const T = speedsFor(GT3_CARS.shiden, 1).time;
  const seeds = arg('seeds', '4,9').split(',').map(Number);
  const km = ring().length / 1000;
  console.log(`${ring().name}, ${km.toFixed(1)} km, ${T.toFixed(1)} s if nothing went wrong. A lap: how much longer, offs, spins, walls, put back, seconds off the road, turns of the wheel each way a km`);
  for (const kind of arg('kind', 'new,able').split(',')) {
    for (const help of arg('help', '0,1,2,3').split(',').map(Number)) {
      for (const on of arg('on', DEVICES.join()).split(',')) {
        const L = seeds.map((seed) => drive({
          on, kind, help, seed, habit: Number(arg('habit', '0')), heavy: Number(arg('heavy', '1')), laps: km > 9 ? 1 : 2, car: arg('car', 'shiden'),
        }));
        const n = L.reduce((q, o) => q + Math.max(1, o.laps.length), 0);
        const per = (k) => (L.reduce((q, o) => q + o[k], 0) / n).toFixed(1);
        const best = L.map((o) => (o.laps.length ? Math.min(...o.laps) : NaN));
        console.log(`${kind.padEnd(5)}help ${help} ${on.padEnd(6)}${best.map((b) => `+${(((b / T) - 1) * 100).toFixed(0)}%`).join(' ').padEnd(12)} off ${per('offs')} spin ${per('spins')} wall ${per('walls')} back ${per('backs')} grass ${per('off')} s, saw ${(per('saw') / km).toFixed(1)} ${arg('where', '') ? L.map((o) => o.at.join()).join(' | ') : ''}`);
      }
    }
  }
}
