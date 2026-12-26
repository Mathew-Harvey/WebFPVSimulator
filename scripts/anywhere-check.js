#!/usr/bin/env node
/*
 * anywhere-check.js: both car games on maps and tracks nobody made for cars
 * (src/game/anywhere), driven in Node.
 *
 * On every map of ./player-maps.js: a car is put down where the game puts it
 * and stands there, on the ground and touching nothing; a bot drives every
 * way the map is said to have, all the way round; and somebody who does not
 * care drives into everything for a minute and a half. Through all of it the
 * car is on something, in nothing, and never under the world. Then the
 * promises: a race is promised only where a field of cars gets round, and
 * where there is less the pilot is told so in one plain line.
 *
 *   node scripts/anywhere-check.js              all of it
 *   node scripts/anywhere-check.js --only=town  one map, or a part: edges,
 *                                               pieces, traffic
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

import { playerMaps } from './player-maps.js';
import { seatDocument } from '../src/maps/built/place.js';
import { addSolids } from '../src/props/solids.js';
import { isRoomType, roomSolids } from '../src/props/room.js';
import { styleDims } from '../src/props/types.js';
import { ELEMENTS, FREESTYLE_PALETTE_ORDER, PALETTE_ORDER } from '../src/trackbuilder/elements.js';
import { createElement, createTrack, normalize } from '../src/trackbuilder/model.js';
import { trafficOf } from '../src/maps/built/traffic.js';
import { RoadCars } from '../src/car/roadcars.js';
import { Colliders } from '../src/game/collide.js';
import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { DRIFT_CARS } from '../src/car/specs-drift.js';
import { at, find } from '../src/game/drift/course.js';
import { bodied, newHit } from '../src/game/drift/contact.js';
import { DriftBot, planOf } from '../src/game/drift/bot.js';
import { Ground, Sides } from '../src/game/anywhere/world.js';
import { Back, Site } from '../src/game/anywhere/site.js';
import { circuitHere } from '../src/game/anywhere/circuit.js';
import { pick, ring } from '../src/maps/gtring/course.js';
import { Race } from '../src/game/gt/race.js';
import { driveOptions } from '../src/share/driveoptions.js';

const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const LOUD = process.argv.includes('--loud');
let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
  }
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const hands = () => ({
  throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
});

/* A document as the game has it once its map is up. */
function site(m) {
  const { doc } = normalize(m.doc);
  const { placed } = seatDocument(doc);
  const K = new Colliders();
  if (m.land) {
    /* what stands on a hill stands at its height, as src/render/scene.js
     * puts it there */
    for (const o of placed.solids) {
      const a = o.box || o.cap;
      const up = m.land((a[0] + a[3]) / 2, (a[2] + a[5]) / 2);
      a[1] += up;
      a[4] += up;
    }
  }
  addSolids(K, placed.solids);
  K.build();
  const t = performance.now();
  const S = new Site({
    id: `m:${doc.id}`, name: doc.name, doc, colliders: K, spawn: m.track ? null : placed.spawn, groundId: m.track ? 'grass' : ((doc.scene && doc.scene.ground) || 'concrete'), race: Boolean(m.track), land: m.land || null,
  });
  S.took = performance.now() - t;
  S.K = K;
  return S;
}

/* How deep a car's middle is inside a solid that stands over it, m: what no
 * car may ever be. */
function inside(S, car) {
  const { K } = S;
  for (let i = 0; i < K.fr.length; i += 1) {
    if (K.fbox[i] && car.x > K.fax[i] && car.x < K.fbx[i] && car.z > K.faz[i] && car.z < K.fbz[i] && K.fay[i] < car.y + 0.5 && K.fby[i] > car.y + 0.7) {
      return Math.min(car.x - K.fax[i], K.fbx[i] - car.x, car.z - K.faz[i], K.fbz[i] - car.z);
    }
  }
  return 0;
}

class Rig {
  constructor(S, id = 'r32') {
    this.S = S;
    this.world = S.tyres();
    this.car = new CarModel(DRIFT_CARS[id], this.world);
    this.car.auto = true;
    this.contact = bodied(this.car, S.sides);
    this.hit = newHit();
    this.n = 0;
    this.low = 9;
    this.deep = 0;
    this.hard = 0;
    this.bad = '';
  }

  seat(p, speed = 0, y = undefined) {
    this.world.ground.forget(y);
    this.car.reset({ ...p, speed });
  }

  step(I) {
    const { car } = this;
    car.step(CAR_STEP, I);
    this.n += 1;
    if (this.n % 2 === 0) {
      this.contact.car1(car, this.hit);
      this.hard = Math.max(this.hard, this.hit.v);
      this.hit.v = 0;
    }
    if (this.n % 24 === 0) {
      this.touching = this.hit.n > 0;
      this.hit.n = 0;
      if (!Number.isFinite(car.x + car.z + car.y + car.yawRate)) {
        this.bad = this.bad || 'it is not a number';
      }
      const g = this.S.ground.open(car.x, car.z);
      this.low = Math.min(this.low, car.y - g);
      this.deep = Math.max(this.deep, inside(this.S, car));
    }
  }
}

/* All the way along a way by a bot, `laps` times. */
function drive(S, i, skill, laps = 1) {
  const C = S.course(i);
  const R = new Rig(S);
  const bot = new DriftBot(C, planOf(C, skill), 3);
  const on = { i: -1, s: 0, d: 0 };
  R.seat(at(C, C.startS, 0, {}));
  find(C, R.car.x, R.car.z, on, true);
  let went = 0;
  let lost = 0;
  let wide = 0;
  let t = 0;
  const need = C.closed ? C.length * laps : C.length - C.startS - 8;
  while (went < need && t < 60 + need / 4) {
    for (let q = 0; q < 24; q += 1) {
      if (q % 2 === 0) {
        bot.drive(CAR_STEP * 2, R.car);
      }
      R.step(bot.input);
      t += CAR_STEP;
    }
    const was = on.s;
    find(C, R.car.x, R.car.z, on);
    let d = on.s - was;
    if (C.closed) {
      d -= Math.round(d / C.length) * C.length;
    }
    went += Math.abs(d) < 8 ? d : 0;
    wide = Math.max(wide, Math.abs(on.d));
    if (bot.lost) {
      lost += 1;
      R.seat(at(C, on.s + 2, 0, {}), 6);
      find(C, R.car.x, R.car.z, on, true);
      bot.stuck = 0;
      bot.t = 0;
    }
  }
  return {
    R, C, went, need, lost, wide, t, v: went / t,
  };
}

/* The race cars on the lap there is: a race with everybody there is room for,
 * or one alone against the clock. */
function race(S, laps = 2) {
  const C = circuitHere(S, S.trialAt);
  pick(C);
  const { length } = ring();
  const bots = C.race ? C.rivals[C.rivals.length - 1] + 1 : 1;
  const G = new Race({
    laps, level: 1, bots, seed: 11,
  });
  const n = { back: 0, hit: 0, wall: 0 };
  let deep = 0;
  let low = 9;
  let t = 0;
  const t0 = performance.now();
  while (!G.finished() && t < 30 + (laps * length) / 5) {
    G.step(1 / 30, null);
    t += 1 / 30;
    for (const c of G.cars) {
      deep = Math.max(deep, inside(S, c.model));
      low = Math.min(low, c.model.y - S.ground.open(c.model.x, c.model.z));
    }
    for (const e of G.events) {
      if (e.kind === 'back') {
        n.back += 1;
      } else if (e.kind === 'hit') {
        n[e.other ? 'hit' : 'wall'] += 1;
      }
    }
    G.events.length = 0;
  }
  const done = G.cars.filter((c) => c.done);
  return {
    C, G, n, deep, low, t, bots, done: done.length, best: Math.min(...G.cars.map((c) => c.best)), us: ((performance.now() - t0) * 1000) / (t * 60 * bots), length,
  };
}

/* Somebody with their foot down and no plan, put back when they are stuck. */
function mad(S, secs, seed) {
  const R = new Rig(S, ['r32', 'e82', 'v8'][seed % 3]);
  const back = new Back(S);
  const { start } = S;
  const home = start || at(S.course(0), 0, 0, {});
  const go = (p) => R.seat(p, 0, p.y);
  go({ ...home, y: undefined });
  const I = hands();
  let rnd = seed * 7919 + 1;
  const roll = () => {
    rnd = (Math.imul(rnd, 1103515245) + 12345) & 0x7fffffff;
    return rnd / 0x7fffffff;
  };
  let still = 0;
  let backs = 0;
  let far = 0;
  let clock = 0;
  let steer = 0;
  let high = 0;
  for (let n = 0; n < secs * 480; n += 1) {
    if (n % 360 === 0) {
      steer = (roll() * 2 - 1) * (roll() > 0.4 ? 1 : 0.2);
      I.throttle = roll() > 0.15 ? 1 : 0;
      I.brake = roll() > 0.9 ? 1 : 0;
      I.hand = roll() > 0.85 ? 1 : 0;
    }
    I.steer += clamp(steer - I.steer, -0.01, 0.01);
    R.step(I);
    clock += CAR_STEP * 1000;
    if (n % 24 === 0) {
      back.see(0.05, R.car, R.touching);
      far = Math.max(far, Math.hypot(R.car.x - home.x, R.car.z - home.z));
      high = Math.max(high, R.car.y - S.ground.open(R.car.x, R.car.z));
      still = R.car.speed < 0.6 ? still + 0.05 : 0;
      if (still > 2 || S.gone(R.car.x, R.car.y, R.car.z)) {
        backs += 1;
        still = 0;
        go(back.take(R.car, clock) || { ...home, y: undefined });
      }
    }
  }
  return {
    R, backs, far, high,
  };
}

const on = (name) => !ONLY.length || ONLY.includes(name);
const all = playerMaps();
const hill = (x, z) => 3 * Math.sin(x * 0.03) * Math.cos(z * 0.04) + 0.02 * x;
all.push({
  id: 'hills', doc: all.find((m) => m.track && !m.micro).doc, track: true, race: 'race', land: hill,
});

for (const m of all) {
  if (!on(m.id) || m.micro) {
    continue;
  }
  console.log(m.id);
  const S = site(m);
  const { ways, found } = S;
  console.log(`        ${ways.map((w) => `${w.name}, ${Math.round(w.long)} m, ${(w.half * 2).toFixed(1)} m wide${w.race ? ', a race' : (w.trial ? ', a lap' : '')}${w.of ? `, ${w.by} of ${w.of} gates` : ''}`).join('; ') || 'no way round it'}${S.why ? ` (${S.why})` : ''} [${S.took.toFixed(0)} ms]`);
  const got = !S.ok ? null : (found.race >= 0 ? 'race' : (found.trial >= 0 ? 'trial' : ''));
  if (m.race !== undefined) {
    check('it has what it should', got === m.race, got === null ? 'no car fits' : got || 'free drive');
  }
  if (m.way) {
    check('and the way it should', ways.length > 0 && ways[0].kind === m.way, ways.length ? ways[0].kind : 'none');
  }
  check('what it has not is said', got === 'race' ? !S.why : S.why.length > 20 && S.why.length < 110);
  const said = driveOptions(normalize(m.doc).doc);
  check('and what a list of maps says of it is so', said.drift === S.ok && (said.race === 'race' ? got === 'race' : (said.race !== 'trial' || S.raceable)), `drift cars ${said.drift ? 'yes' : 'no'}, race cars ${said.race || 'not promised'}`);
  if (!S.ok) {
    continue;
  }
  const spots = [];
  if (S.start) {
    spots.push(['the open', S.start]);
  }
  ways.forEach((w, i) => {
    const C = S.course(i);
    spots.push([w.name, at(C, C.startS, 0, {})]);
  });
  for (const [name, p] of spots) {
    const R = new Rig(S);
    R.seat(p);
    const { x, z } = R.car;
    const y = S.ground.floor(x, z);
    for (let n = 0; n < 480; n += 1) {
      R.step(hands());
    }
    check(`put down in ${name}, it stands there`, Math.hypot(R.car.x - x, R.car.z - z) < 0.6 && Math.abs(R.car.y - y) < 0.25 && !R.deep && R.hard < 0.2, `${Math.hypot(R.car.x - x, R.car.z - z).toFixed(2)} m, touched at ${R.hard.toFixed(1)}`);
  }
  for (let i = 0; i < ways.length; i += 1) {
    const r = drive(S, i, i % 2, 1);
    check(`a bot gets along ${ways[i].name.toLowerCase()}`, r.went >= r.need && r.lost <= Math.ceil(r.C.length / 100) && !r.R.bad && !r.R.deep && r.R.low > -0.4, `${Math.round(r.went)} of ${Math.round(r.need)} m in ${r.t.toFixed(0)} s, put back ${r.lost}, hit at ${r.R.hard.toFixed(1)} m/s${r.R.bad}`);
  }
  if (S.raceable) {
    const r = race(S);
    check(r.C.race ? 'a race is run on it' : 'a race car gets round it', r.done === r.bots && r.deep < 0.05 && r.low > -0.4 && r.n.back <= r.bots && Number.isFinite(r.best), `${r.done} of ${r.bots} home in ${r.t.toFixed(0)} s, a lap of ${Math.round(r.length)} m in ${r.best.toFixed(1)}, put back ${r.n.back}, touched ${r.n.hit}, walls ${r.n.wall}, ${r.us.toFixed(0)} us a car a frame`);
  }
  let low = 9;
  let deep = 0;
  let bad = '';
  let far = 0;
  let backs = 0;
  let high = 0;
  for (let q = 0; q < 3; q += 1) {
    const r = mad(S, 30, q + 1);
    low = Math.min(low, r.R.low);
    deep = Math.max(deep, r.R.deep);
    bad = bad || r.R.bad;
    far = Math.max(far, r.far);
    high = Math.max(high, r.high);
    backs += r.backs;
  }
  check('driven at everything, it is never under it or in it', low > -0.5 && deep < 0.05 && !bad, `lowest ${low.toFixed(2)}, in a solid ${deep.toFixed(2)} m, ${far.toFixed(0)} m off, up ${high.toFixed(1)} m, put back ${backs}${bad}`);
}

if (on('lists')) {
  console.log('lists');
  const m = all.find((q) => q.micro);
  const a = driveOptions(normalize(m.doc).doc);
  check('a whoop room is no place for a car, and says so', !a.drift && !a.race && a.why.length > 10, a.why);
  check('and nothing at all is no crash', !driveOptions(null).drift && !driveOptions({}).drift && driveOptions({ mode: 'freestyle', field: { width: 90, depth: 90 } }).race === 'race');
}

/* ---- edges, steps, ramps and decks ---- */
if (on('edges')) {
  console.log('edges');
  const box = (list) => {
    const K = new Colliders();
    for (const b of list) {
      K.addBox('wall', ...b);
    }
    K.build();
    const G = new Ground(K);
    return {
      ground: G, sides: new Sides(G, K), K, tyres: () => ({ ground: G.tyres() }),
    };
  };
  const run = (S, from, speed, secs, I = {}) => {
    const R = new Rig(S);
    R.seat(from, speed, from.y);
    const H = { ...hands(), ...I };
    let top = -9;
    for (let n = 0; n < secs * 480; n += 1) {
      R.step(H);
      top = Math.max(top, R.car.y);
    }
    R.top = top;
    return R;
  };
  const gas = { throttle: 0.6 };
  let r = run(box([[10, 0, -5, 30, 0.18, 5]]), { x: 0, z: 0, hx: 1, hz: 0 }, 8, 1.6, gas);
  check('up a kerb', r.car.x > 12 && Math.abs(r.car.y - 0.18) < 0.12 && r.hard === 0, `at ${r.car.x.toFixed(1)}, ${r.car.y.toFixed(2)} up`);
  r = run(box([[10, 0, -5, 30, 0.4, 5]]), { x: 0, z: 0, hx: 1, hz: 0 }, 8, 1.6, gas);
  check('and not up a wall', r.car.x < 9 && r.car.y < 0.1 && r.hard > 3, `at ${r.car.x.toFixed(1)}, hit at ${r.hard.toFixed(1)}`);
  /* a ramp as the builder makes one, a stack of thin boxes */
  const ramp = [];
  for (let i = 0; i < 30; i += 1) {
    ramp.push([10 + i * 0.5, 0, -4, 25, (i + 1) * 0.1, 4]);
  }
  ramp.push([25, 2.7, -4, 40, 3, 4]);
  const D = box(ramp);
  r = run(D, { x: 0, z: 0, hx: 1, hz: 0 }, 9, 3, gas);
  check('up a ramp of steps on to a deck', r.car.x > 26 && Math.abs(r.car.y - 3) < 0.25 && r.deep === 0, `at ${r.car.x.toFixed(1)}, ${r.car.y.toFixed(2)} up`);
  r = run(D, { x: 32, z: -14, hx: 0, hz: 1 }, 12, 2, gas);
  check('and under the deck across it', r.car.z > 6 && r.car.y < 0.2 && r.hard === 0, `at ${r.car.z.toFixed(1)}`);
  r = run(D, {
    x: 30, z: 0, hx: 1, hz: 0, y: 3,
  }, 12, 3, gas);
  check('off the end of it and on', r.car.x > 44 && Math.abs(r.car.y) < 0.2 && r.deep === 0 && r.low > -0.5, `at ${r.car.x.toFixed(1)}, ${r.car.y.toFixed(2)} up, lowest ${r.low.toFixed(2)}`);
  r = run(D, {
    x: 36, z: 0, hx: 1, hz: 0, y: 3,
  }, 2, 9, { throttle: 0.15 });
  /* three metres down at a walking pace is on to its nose, and there it stays
   * until it is put back: a car could not go over at all once, and slid down
   * the edge on to its wheels */
  check('slowly over the edge it goes down on its nose and lies there', r.car.tumble.down && r.car.pitch < -0.5 && r.car.x > 38 && r.car.y < 2.5 && r.low > -0.5, `at ${r.car.x.toFixed(1)}, ${r.car.y.toFixed(2)} up, hit at ${r.hard.toFixed(1)}`);
  r = run(D, {
    x: 36, z: 0, hx: 0, hz: 1, y: 3,
  }, 6, 3, gas);
  check('and off the side', r.car.z > 5 && Math.abs(r.car.y) < 0.2 && r.deep === 0, `at ${r.car.z.toFixed(1)}`);
  r = run(box([[-50, 28, -50, 50, 30, 50]]), {
    x: 45, z: 0, hx: 1, hz: 0, y: 30,
  }, 20, 14, gas);
  check('off a roof ten floors up, it comes down and to rest', (r.car.tumble.down || !r.car.tumble.on) && r.car.speed < 1 + 40 * !r.car.tumble.on && r.car.y < 1.5 && r.low > -0.8 && !r.bad, `lowest ${r.low.toFixed(2)}`);
  r = run(box([[20, 0, -30, 20.3, 3, 30]]), { x: 0, z: 0, hx: 1, hz: 0 }, 55, 3);
  check('never through a thin wall at 200 km/h', r.car.x < 20, `at ${r.car.x.toFixed(1)}`);
}

/* ---- every piece there is to place, driven into ---- */
/* How deep any of a car's outline is in a solid that stands in its way, m. */
function outline(solids, car) {
  let deep = 0;
  const hl = car.spec.length / 2 - 0.02;
  const hw = car.spec.width / 2 - 0.02;
  for (let i = -4; i <= 4; i += 1) {
    for (let j = -2; j <= 2; j += 1) {
      const x = car.x + (car.hx * hl * i) / 4 - (car.hz * hw * j) / 2;
      const z = car.z + (car.hz * hl * i) / 4 + (car.hx * hw * j) / 2;
      for (const o of solids) {
        if (o.box) {
          const b = o.box;
          if (b[1] < car.y + 1 && b[4] > car.y + 0.45 && x > b[0] && x < b[3] && z > b[2] && z < b[5]) {
            deep = Math.max(deep, Math.min(x - b[0], b[3] - x, z - b[2], b[5] - z));
          }
        } else {
          const a = o.cap;
          const e = [a[3] - a[0], a[4] - a[1], a[5] - a[2]];
          const l = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
          for (const up of [0.45, 0.7, 1]) {
            const d = [x - a[0], car.y + up - a[1], z - a[2]];
            const t = l ? clamp((d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / l, 0, 1) : 0;
            deep = Math.max(deep, a[6] - Math.hypot(d[0] - e[0] * t, d[1] - e[1] * t, d[2] - e[2] * t));
          }
        }
      }
    }
  }
  return deep;
}

if (on('pieces')) {
  console.log('pieces');
  /* what is air, paint, or alive and out of the way before anybody is there;
   * and a pipe that lies on the floor is driven over */
  const AIR = new Set(['gap', 'balloonChase', 'cat', 'waypoint']);
  const LOW = new Set(['horizontalPole']);
  const through = [];
  const never = [];
  const nothing = [];
  let kinds = 0;
  for (const mode of ['freestyle', 'race']) {
    for (const type of mode === 'race' ? PALETTE_ORDER : FREESTYLE_PALETTE_ORDER) {
      if (AIR.has(type)) {
        continue;
      }
      for (const style of ELEMENTS[type].styles || ['']) {
        const doc = createTrack('Piece', 'full', mode);
        doc.field.width = 160;
        doc.field.depth = 160;
        const el = createElement(doc, type, { x: 80, y: 80, z: 0 }, 0.6);
        if (style) {
          el.style = style;
          Object.assign(el.dims, styleDims(type, style) || {});
        }
        doc.elements.push(el);
        /* a letter's pipe and a track's own parked car are put up by the
         * world a track is flown in (src/render/scene.js) */
        const { placed } = seatDocument(normalize(doc).doc);
        const solids = isRoomType(type) ? roomSolids(type, el.dims, 0, 0, 0, 0.6) : placed.solids;
        if (type === 'letter') {
          continue;
        }
        kinds += 1;
        const name = `${mode} ${type} ${style}`.trim();
        if (!solids.length) {
          nothing.push(name);
          continue;
        }
        const K = new Colliders();
        addSolids(K, solids);
        K.build();
        const G = new Ground(K);
        const S = {
          ground: G, sides: new Sides(G, K), K, tyres: () => ({ ground: G.tyres() }),
        };
        let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
        for (const o of solids) {
          const a = o.box || o.cap;
          x0 = Math.min(x0, a[0], a[3]);
          x1 = Math.max(x1, a[0], a[3]);
          z0 = Math.min(z0, a[2], a[5]);
          z1 = Math.max(z1, a[2], a[5]);
        }
        const wide = Math.hypot(x1 - x0, z1 - z0) / 2;
        let deep = 0;
        let hit = 0;
        for (let k = 0; k < 4; k += 1) {
          for (const off of [-0.7, -0.2, 0, 0.45]) {
            const a = (k * TAU) / 4;
            const [hx, hz] = [Math.cos(a), Math.sin(a)];
            const R = new Rig(S);
            const aside = off * Math.min(wide, 14);
            const from = wide + 4;
            R.seat({
              x: (x0 + x1) / 2 - hx * from - hz * aside, z: (z0 + z1) / 2 - hz * from + hx * aside, hx, hz,
            }, 14);
            const I = { ...hands(), throttle: 0.5 };
            for (let n = 0; n < (480 * 2 * from) / 14; n += 1) {
              R.step(I);
              if (n % 24 === 0 && !R.car.tumble.on) {
                deep = Math.max(deep, outline(solids, R.car));
              }
            }
            hit += R.hard > 0.5 ? 1 : 0;
          }
        }
        if (deep > 0.3) {
          through.push(`${name} ${deep.toFixed(2)} m`);
        }
        if (!hit && !LOW.has(type)) {
          never.push(name);
        }
      }
    }
  }
  check('every piece of both builders is there to be hit', kinds > 60 && !nothing.length, nothing.join(', ') || `${kinds} of them`);
  check('and stops a car that is driven at it', !never.length, never.join(', '));
  check('with none of it inside', !through.length, through.join(', '));
}

/* ---- the cars that drive on a map's roads ---- */
if (on('traffic')) {
  console.log('traffic');
  const m = all.find((q) => q.id === 'traffic');
  const S = site(m);
  const T = trafficOf(normalize(m.doc).doc);
  /* the map's own drawing of them, without the drawing: each round its lane as
   * the module drives it, near enough */
  const lanes = T.roads.map((r) => {
    const s = [0];
    r.points.forEach((p, i) => {
      const q = r.points[(i + 1) % r.points.length];
      s.push(s[i] + Math.hypot(q.x - p.x, q.z - p.z));
    });
    return { P: r.points, s, length: s[s.length - 1] };
  });
  const set = {
    cars: T.vehicles.map((v) => ({
      slot: v.slot, style: v.style, length: v.length, width: v.width, height: v.height, wheelbase: v.length * 0.6, track: 1.4, on: true, x: 0, y: 0, z: 0, hx: 1, hz: 0, speed: 0, dist: v.offset,
    })),
    lead(ask) {
      this.ask = ask;
    },
    go(dt) {
      this.cars.forEach((c, k) => {
        const v = T.vehicles[k];
        const L = lanes[v.road];
        c.speed = v.topSpeed;
        c.dist += dt * c.speed;
        const s = c.dist % L.length;
        let i = L.s.findIndex((q) => q > s) - 1;
        i = i < 0 ? 0 : i;
        const a = L.P[i];
        const b = L.P[(i + 1) % L.P.length];
        const d = L.s[i + 1] - L.s[i];
        c.x = a.x + ((b.x - a.x) * (s - L.s[i])) / d;
        c.z = a.z + ((b.z - a.z) * (s - L.s[i])) / d;
        c.hx = (b.x - a.x) / d;
        c.hz = (b.z - a.z) / d;
      });
    },
  };
  set.go(0);
  const toots = [];
  const R = RoadCars.of(set, T, {
    tyres: () => S.tyres(), walls: S.sides, floor: (x, z, y) => S.ground.under(x, z, y + 0.4), toot: (k, far) => toots.push([k, far]),
  });
  check('all eleven of them are known', Boolean(R) && R.list.length === 11);
  const me = new Rig(S);
  const F = 1 / 60;
  const play = (secs, I, look = null) => {
    for (let n = 0; n < secs * 60; n += 1) {
      R.begin(F, [me.car]);
      for (let q = 0; q < 4; q += 1) {
        me.step(I);
        me.step(I);
        R.step(CAR_STEP * 2);
        R.meet(me.car, me.hit);
      }
      set.go(F);
      if (look) {
        look();
      }
    }
  };
  const over = (t) => {
    /* how far the two are into one another, by the way they are least so */
    let least = 99;
    const c = me.car;
    for (const [ux, uz] of [[c.hx, c.hz], [-c.hz, c.hx], [t.hx, t.hz], [-t.hz, t.hx]]) {
      const r = (q) => (q.spec.length / 2) * Math.abs(q.hx * ux + q.hz * uz) + (q.spec.width / 2) * Math.abs(-q.hz * ux + q.hx * uz);
      least = Math.min(least, r(c) + r(t) - Math.abs((c.x - t.x) * ux + (c.z - t.z) * uz));
    }
    return least;
  };
  const stop = { ...hands(), brake: 1 };
  const bad = [];
  const light = {};
  for (const t of R.list) {
    for (const [way, side, v] of [[1, 0, 30], [-1, 0, 16], [0, 1, 18], [0, -1, 18], [1, 0.45, 26]]) {
      R.back();
      play(0.1, stop);
      const hx = t.hx * way - t.hz * (way ? 0 : side);
      const hz = t.hz * way + t.hx * (way ? 0 : side);
      /* where the two will be together */
      const far = way ? (way > 0 ? 12 : 18) : 14;
      const on1 = way ? 0 : (t.speed * (far - 2)) / v;
      const off = way ? side * 2 : 0;
      me.seat({
        x: t.x + t.hx * on1 - hx * far - hz * off, z: t.z + t.hz * on1 - hz * far + hx * off, hx, hz,
      }, v);
      let deep = 0;
      const was = { x: t.x, z: t.z };
      play(1.6, stop, () => {
        deep = Math.max(deep, over(t));
      });
      if (deep > 0.4 || (side !== 0.45 && !t.car) || !Number.isFinite(t.x + t.y + t.yawRate + me.car.x)) {
        bad.push(`${t.c.style} ${way}/${side} ${deep.toFixed(2)}`);
      }
      if (way === 1 && !side) {
        light[t.c.style] = Math.hypot(t.x - was.x, t.z - was.z);
      }
    }
  }
  check('driven into from every side at speed, no car ends up in another', !bad.length, bad.join(', '));
  check('a small one is thrown further than a big one', light.kei - 1.6 * 7 > light.minibus - 1.6 * 9, `kei ${light.kei.toFixed(1)} m, minibus ${light.minibus.toFixed(1)} m`);

  /* hit and left to it: it drives on, down its own lane, on its wheels */
  R.back();
  play(0.1, stop);
  const kei = R.list[0];
  me.seat({
    x: kei.x - kei.hx * 9 - kei.hz * 1.1, z: kei.z - kei.hz * 9 + kei.hx * 1.1, hx: kei.hx, hz: kei.hz,
  }, 27);
  play(3, stop);
  const thrown = Boolean(kei.car);
  me.seat({ x: 0, z: 0, hx: 1, hz: 0 }, 0);
  let back = -1;
  const lane = lanes[T.vehicles[0].road];
  const off = () => Math.min(...lane.P.map((p) => Math.hypot(p.x - kei.x, p.z - kei.z)));
  let spent = 0;
  for (; spent < 40 && back < 0; spent += 0.5) {
    play(0.5, stop);
    if (off() < 0.9 && kei.speed > 5 && !(kei.car && kei.car.tumble.on)) {
      back = spent;
    }
  }
  check('one that was hit drives on down its own lane', thrown && back >= 0, `after ${back.toFixed(1)} s, ${off().toFixed(1)} m off it at ${kei.speed.toFixed(1)} m/s`);

  /* somebody stood in the lane */
  R.back();
  play(0.1, stop);
  const van = R.list[6];
  const L = lanes[T.vehicles[6].road];
  let i = L.P.reduce((k, p, q) => (Math.hypot(p.x - van.x, p.z - van.z) < Math.hypot(L.P[k].x - van.x, L.P[k].z - van.z) ? q : k), 0);
  for (let d = 0; d < 32; i = (i + 1) % L.P.length) {
    d += L.s[i + 1] - L.s[i];
  }
  const [a, b] = [L.P[i], L.P[(i + 1) % L.P.length]];
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  me.seat({ x: a.x, z: a.z, hx: (b.x - a.x) / l, hz: (b.z - a.z) / l }, 0);
  me.hard = 0;
  let most = 0;
  let near = 99;
  play(30, stop, () => {
    most = Math.max(most, me.car.speed);
    near = Math.min(near, Math.hypot(van.x - me.car.x, van.z - me.car.z) - (van.spec.length + me.car.spec.length) / 2);
  });
  check('somebody stood in the lane is stopped for and not touched', most < 0.3 && near > 0.8 && near < 4 && van.speed < 0.1, `${near.toFixed(1)} m short, moved at ${most.toFixed(2)}`);
  check('and told about it, not for ever', toots.length >= 2 && toots.length <= 6, String(toots.length));
  const close = R.list.filter((t, k) => R.list.some((q, j) => j > k && Math.hypot(q.x - t.x, q.z - t.z) < 2));
  check('with the ones behind stopped behind it', !close.length, close.map((t) => t.c.style).join(', '));

  /* a friend, who is only ever seen here, drives into one */
  R.back();
  play(0.1, stop);
  me.seat({
    x: van.x + van.hz * 14, z: van.z - van.hx * 14, hx: van.hx, hz: van.hz,
  }, 0);
  const g = {
    x: van.x - van.hx * 8, y: 0, z: van.z - van.hz * 8, hx: van.hx, hz: van.hz, vx: van.hx * 22, vz: van.hz * 22, yawRate: 0, spec: { length: 4.45, width: 1.8 },
  };
  R.putDown();
  const mode = van.mode;
  for (let n = 0; n < 60; n += 1) {
    R.begin(F, [me.car, g]);
    for (let q = 0; q < 4; q += 1) {
      R.step(CAR_STEP * 2);
      g.x += g.vx * CAR_STEP * 2;
      g.z += g.vz * CAR_STEP * 2;
      R.friend(g);
    }
    set.go(F);
  }
  check('one that a friend drives into is thrown here as well', van.mode !== mode && van.speed > 14, `${van.speed.toFixed(1)} m/s`);

  /* a battle has the road to itself, and after it they are where they were */
  R.back(true);
  check('a road that is raced on is shut to them', R.list.every((t) => set.ask(t.c) === false));
  R.back();
  R.show(R.save(), null, 0);
  R.show(null);
  check('and with nothing done to them they are the map\'s own', R.list.every((t) => set.ask(t.c) === null));
  const t0 = performance.now();
  me.seat({ x: 0, z: 0, hx: 1, hz: 0 }, 0);
  for (let n = 0; n < 6000; n += 1) {
    R.begin(F, [me.car]);
    for (let q = 0; q < 4; q += 1) {
      R.step(CAR_STEP * 2);
      R.meet(me.car, me.hit);
    }
    set.go(F);
  }
  console.log(`        eleven of them cost ${(((performance.now() - t0) * 1000) / 6000).toFixed(1)} us a frame, their own driving on the map's lanes with it`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
