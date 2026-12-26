/*
 * gt-check.js: the race cars at Ryusei Ring, in Node and in under a minute.
 * What a person would notice if it broke: that the road is whole and nothing
 * stands on it, that every car goes round at a race car's pace and stops and
 * holds as one, that the help helps, that keys and a radio get you round,
 * that the other drivers race and get home, and that the race is scored by
 * its own rules, alone and with friends.
 *
 *   node scripts/gt-check.js                    npm run check:gt
 *   node scripts/gt-check.js --only=rules,room  some of it
 *
 * The parts do not lean on one another, so each has a process of its own.
 * What needs a page (the garage, the bests kept, the film) is in
 * scripts/minigames-check.js --only=gt, and a room of two browsers in
 * scripts/together-shots.js --only=gt.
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

import { execFileSync, spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pw from '../src/game/plantworld.js';
import { CRAFT_WORLD_R } from '../src/game/collide.js';
import { pick, ring, pointAt, nearest, roadHeight } from '../src/maps/gtring/course.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { circuitGround, tyreGround } from '../src/maps/gtring/ground.js';
import { buildLayout } from '../src/maps/gtring/layout.js';
import { lensOf } from '../src/maps/gtring/lensline.js';
import { sightOf } from '../src/maps/downhill/sight.js';
import { moversOf } from '../src/maps/gtring/movers.js';
import { filmedOf } from '../src/maps/gtring/filmed.js';
import { inOneAnother } from './gt-film.js';
import { lapPath, lapRows, lapWrong, tapeWrong } from '../src/share/ridetape.js';
import { lapOn, tapeOfLap } from '../src/share/rideghosts.js';
import { GT3_CARS, GT3_ORDER, GT3_VOICE } from '../src/car/specs-gt3.js';
import { CarModel, CAR_STEP } from '../src/car/carmodel.js';
import { Arms } from '../src/car/wheelhands.js';
import { Rig, steerOf } from '../src/input/rig.js';
import { VOICES } from '../src/car/carsound.js';
import {
  Race, LEVELS, LEVELS_WERE, inOrder, slotIn, wallsOf, paceFor, stepAt, stepFor, gridOf, ROLL, GRID_GAP,
} from '../src/game/gt/race.js';
import { CUP_RACES, FLOOR, POINTS, TARGETS, Night, cupFoe, cupNeeds, cupNow, cupRun, cupTable, cupWon, newCup, ordinal, reached, targetsFor } from '../src/game/gt/keep.js';
import { EVERY_MS, Heard, Teller, pairsOf } from '../src/game/gt/tell.js';
import { LapWire } from '../src/net/lapwire.js';
import { createRoomBots } from '../src/net/roombots.js';
import { Driver, DRIVERS, bendOf, habitOf, laned, nothingKnown, rememberedBy, soreOf } from '../src/game/gt/driver.js';
import { Hands, padFeel } from '../src/game/gt/hands.js';
import {
  AIDS, BIAS_MOST, SET, WING_MOST, setCar, winged, HELP_WERE, MANUAL, Nowhere, assist, mind, wildOf, Wheel, LEAD, FEET,
} from '../src/game/gt/help.js';
import { racePath, speedsFor } from '../src/game/gt/line.js';
import { ADVICE, Coach } from '../src/game/gt/coach.js';
import { Drill, bendsOf } from '../src/game/gt/drill.js';
import { pacer } from '../src/game/gt/pacer.js';
import { COLOURS, NUMBERS, PATTERNS, heardPaint, markOf, nextNumber, saidPaint } from '../src/car/ownpaint.js';
import { DEVICES, drive } from './gt-hands.js';
import { fmt, signed } from '../src/game/gt/hud.js';
import { Tyres, warmOf } from '../src/game/gt/tyres.js';
import { Wear, biteOf, leftOf } from '../src/game/gt/wear.js';
import { Log, cutsOf, Director, overWalls, RIDES } from '../src/game/gt/replay.js';

const here = fileURLToPath(import.meta.url);
const root = join(dirname(here), '..');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const part = arg('part');
/* which circuit: Ryusei Ring unless --map says */
const MAP = CIRCUITS[arg('map') || 'gtring'];
if (!MAP) {
  throw new Error(`--map is one of ${Object.keys(CIRCUITS).join(', ')}`);
}
pick(MAP.id, MAP.real ? (await MAP.real()).default : null);
/* half the road's width at s */
const halfAt = (s) => {
  const R = ring();
  const u = (((s % R.length) + R.length) % R.length) / R.step;
  const i = Math.floor(u) % R.n;
  return R.half[i] + (R.half[(i + 1) % R.n] - R.half[i]) * (u - Math.floor(u));
};
/* how much longer a lap is here than on Ryusei Ring, for how long to wait,
 * and how many laps a test of a race is */
const LONG = MAP.real ? ring().length / 2560 : 1;
const RACE = MAP.real ? (LONG > 5 ? 1 : 2) : 3;
let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
  }
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}
const two = (v) => Math.round(v * 100) / 100;

/* ------------------------------------------------------------------ */
/* The road                                                            */
/* ------------------------------------------------------------------ */

async function road() {
  const R = ring();
  check(`${R.name} is a lap`, R.length > 2200 && R.length < (MAP.real ? 21000 : 3200) && R.corners.length >= 8, `${R.length.toFixed(0)} m, ${R.corners.length} corners`);
  /* the plant meets this floor, so it is only what is exact everywhere */
  for (const f of ['course.js', 'ground.js', 'movers.js']) {
    const src = await readFile(join(root, 'src/maps/gtring', f), 'utf8');
    const bad = src.split('\n').filter((l) => /Math\.(sin|cos|pow|tan|atan2?|exp|log|hypot)\b/.test(l) && !/^\s*(\*|\/\/|\/\*)/.test(l));
    check(`${f} uses no engine trigonometry`, bad.length === 0, bad.slice(0, 2).join(' | '));
  }
  let bad = 0;
  let turn = 0;
  let step = 0;
  for (let i = 0; i < R.n; i += 1) {
    const j = (i + 1) % R.n;
    for (const col of [R.x, R.y, R.z, R.hx, R.hz, R.k, R.bank, R.lineD, R.edge[0], R.edge[1]]) {
      bad += Number.isFinite(col[i]) ? 0 : 1;
    }
    turn += Math.atan2(R.hx[i] * R.hz[j] - R.hz[i] * R.hx[j], R.hx[i] * R.hx[j] + R.hz[i] * R.hz[j]);
    step = Math.max(step, Math.abs(Math.hypot(R.x[j] - R.x[i], R.z[j] - R.z[i]) - R.step));
  }
  check('every number of it is one', bad === 0, `${bad}`);
  check('it joins up, and goes round once', Math.abs(Math.abs(turn) - 2 * Math.PI) < 1e-3 && step < 0.05, `${two(Math.abs(turn) / 2 / Math.PI)} turns, the longest step ${step.toFixed(3)} m out`);

  /* a wheel's height, a hand at a time, all the way round on seven lines */
  const g = tyreGround();
  const o = {};
  const p = {};
  let jump = 0;
  let steep = 0;
  let where = '';
  let lost = 0;
  const q = {};
  for (const share of [-1, -0.6, -0.2, 0, 0.2, 0.6, 1]) {
    g.forget();
    let was = null;
    let up = null;
    for (let s = 0; s < R.length; s += 0.12) {
      const d = share * halfAt(s);
      pointAt(s, d, p);
      g(p.x, p.z, o);
      /* the hill is the hill: a step is where the climb changes at once */
      if (up !== null && Math.abs(o.y - was - up) > jump) {
        jump = Math.abs(o.y - was - up);
        where = `${s.toFixed(0)} m, ${two(d)} right`;
      }
      up = was === null ? null : o.y - was;
      steep = Math.max(steep, Math.abs(up || 0) / 0.12);
      was = o.y;
      if (nearest(p.x, p.z, -1, q)) {
        lost = Math.max(lost, Math.abs(q.d - d), Math.min(Math.abs(q.s - s), R.length - Math.abs(q.s - s)));
      } else {
        lost = 99;
      }
    }
  }
  /* what the hill is, off the road's own middle: a surveyed one may be as
   * flat as a park, and then the wheels have to say so too */
  let hill = 0;
  for (let i = 0; i < R.n; i += 1) {
    hill = Math.max(hill, Math.abs(R.y[(i + 1) % R.n] - R.y[i]) / R.step);
  }
  check('it is a hill a car can climb', (MAP.real ? steep > hill * 0.9 && steep < hill + 0.06 : steep > 0.05) && steep < (MAP.real ? 0.24 : 0.2), `${(steep * 100).toFixed(1)} in a hundred at the steepest under a wheel, ${(hill * 100).toFixed(1)} along the middle of the road`);
  check('no step in the road a tyre could feel', jump < 0.003, `${(jump * 1000).toFixed(1)} mm at worst, at ${where}`);
  check('a place on it is found again where it was put', lost < 0.15, `${lost.toFixed(3)} m at worst`);

  /* off the road onto what is round it */
  let ledge = 0;
  for (let s = 0; s < R.length; s += 4) {
    for (const side of [-1, 1]) {
      let was = null;
      const e = R.edge[side > 0 ? 1 : 0][Math.floor(s / R.step) % R.n];
      for (let d = halfAt(s) - 0.5; d < e - 0.3; d += 0.1) {
        pointAt(s, side * d, p);
        g(p.x, p.z, o);
        if (was !== null && Math.abs(o.y - was) > ledge) {
          ledge = Math.abs(o.y - was);
          where = `${s} m, ${two(side * d)} right`;
        }
        was = o.y;
      }
    }
  }
  check('nor a ledge between it and the wall', ledge < 0.12, `${(ledge * 100).toFixed(1)} cm in ten at ${where}`);

  /* the quad's floor is the car's */
  const G = circuitGround();
  let apart = 0;
  for (let s = 0; s < R.length; s += 3) {
    for (const d of [-5, 0, 5]) {
      pointAt(s, d, p);
      apart = Math.max(apart, Math.abs(G.floor(p.x, p.z) - p.y));
    }
  }
  check('a quad lands on the road the cars are on', apart < 0.3, `${(apart * 100).toFixed(1)} cm apart at worst`);
}

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

/* How far a point is outside a solid part; under nothing is in it. */
function outside(p, x, y, z) {
  if (p.t === 'box') {
    const dx = Math.max(p.lo[0] - x, 0, x - p.hi[0]);
    const dy = Math.max(p.lo[1] - y, 0, y - p.hi[1]);
    const dz = Math.max(p.lo[2] - z, 0, z - p.hi[2]);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  const a = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]];
  const l2 = a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - p.a[0]) * a[0] + (y - p.a[1]) * a[1] + (z - p.a[2]) * a[2]) / l2)) : 0;
  return Math.hypot(x - p.a[0] - a[0] * t, y - p.a[1] - a[1] * t, z - p.a[2] - a[2] * t) - p.r;
}

/* The cars of ./filmed.js: one clock is one place, no jump from one tick to
 * the next, the lap closes, and the boxes a quad meets are where they are. */
function filmed(D, riders) {
  const a = pw.makeVehiclePoses();
  const b = pw.makeVehiclePoses();
  let jump = 0;
  let turn = 0;
  let fast = 0;
  let slow = 1e9;
  /* (over the join, where the race begins again, and from there on) */
  for (let t = D.loop - 20000; t < D.loop + 40000; t += 37) {
    D.poses(t, a);
    D.poses(t + 1, b);
    for (const v of riders) {
      const p = a[v.slot];
      const q = b[v.slot];
      const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      jump = Math.max(jump, Math.abs(d - (p.speed + q.speed) * 0.0005));
      turn = Math.max(turn, 1 - (p.hx * q.hx + p.hz * q.hz));
      fast = Math.max(fast, p.speed);
      slow = Math.min(slow, p.speed);
    }
  }
  check('a filmed car goes at the speed it says', jump < 0.004 && turn < 1e-4, `${(jump * 1000).toFixed(2)} mm out at worst, ${two(slow)} to ${two(fast)} m/s`);
  D.poses(123456, a);
  D.poses(9, b);
  D.poses(123456, b);
  check('and one clock is one place', riders.every((v) => a[v.slot].x === b[v.slot].x && a[v.slot].qy === b[v.slot].qy));
  const B = new Float64Array(D.slots * D.doubles);
  const v = riders[4];
  const p = a[v.slot];
  const n = D.seat(123456, p.x, p.y + 1, p.z, B);
  let inside = false;
  for (let k = 0; k < n; k += 1) {
    const o = k * D.doubles;
    inside = inside || [p.x, p.y + 0.6, p.z].every((c, i) => Math.abs(c - B[o + i]) <= B[o + 3 + i]);
  }
  check('a quad meets it where it is', n >= 3 && inside && D.seat(123456, p.x, p.y + 60, p.z, B) === 0 && D.base + D.slots === pw.MOVER_SLOTS, `${n} boxes`);
}

async function place() {
  const L = buildLayout();
  const solids = L.parts.filter((p) => p.solid);
  let bad = 0;
  for (const p of L.parts) {
    for (const v of p.t === 'box' ? [...p.lo, ...p.hi] : [...p.a, ...p.b, p.r]) {
      bad += Number.isFinite(v) ? 0 : 1;
    }
  }
  check('every part of the circuit is somewhere', bad === 0 && solids.length > 100, `${L.parts.length} parts, ${solids.length} solid`);
  /* boxes by where they are, so a point asks only what is near it */
  const cell = new Map();
  for (const p of solids) {
    const lo = p.t === 'box' ? p.lo : p.a.map((v, i) => Math.min(v, p.b[i]) - p.r);
    const hi = p.t === 'box' ? p.hi : p.a.map((v, i) => Math.max(v, p.b[i]) + p.r);
    for (let a = Math.floor((lo[0] - 1) / 20); a <= Math.floor((hi[0] + 1) / 20); a += 1) {
      for (let b = Math.floor((lo[2] - 1) / 20); b <= Math.floor((hi[2] + 1) / 20); b += 1) {
        const k = `${a},${b}`;
        if (!cell.has(k)) {
          cell.set(k, []);
        }
        cell.get(k).push(p);
      }
    }
  }
  const hitAt = (x, y, z, r) => (cell.get(`${Math.floor(x / 20)},${Math.floor(z / 20)}`) || []).find((p) => outside(p, x, y, z) < r) || null;

  /* the road and its run off, wall to wall, as high as a car */
  const R = ring();
  const p = {};
  let hit = '';
  for (let s = 0; s < R.length && !hit; s += 1) {
    const i = Math.floor(s / R.step) % R.n;
    const t = s / R.step - Math.floor(s / R.step);
    const e = [0, 1].map((k) => R.edge[k][i] + (R.edge[k][(i + 1) % R.n] - R.edge[k][i]) * t - 0.7);
    for (let d = -e[0]; d <= e[1] && !hit; d += 0.7) {
      pointAt(s, d, p);
      for (const h of [0.45, 1.1]) {
        const b = hitAt(p.x, p.y + h, p.z, 0.25);
        if (b) {
          hit = `${b.name || b.t} at ${s} m, ${two(d)} right`;
        }
      }
    }
  }
  check('nothing solid stands where a car can go', hit === '', hit);
  /* and the wall a car meets is there for a quad too */
  let open = 0;
  let asked = 0;
  for (let s = 0; s < R.length; s += 10) {
    /* (where the wall is at s, and not where it was at the place measured
     * before it: where it runs in steeply the two are metres apart) */
    const i = Math.floor(s / R.step) % R.n;
    const t = s / R.step - Math.floor(s / R.step);
    for (const side of [0, 1]) {
      const e = R.edge[side][i] + (R.edge[side][(i + 1) % R.n] - R.edge[side][i]) * t;
      asked += 1;
      let met = false;
      for (let d = e - 0.3; d < e + 2.4 && !met; d += 0.15) {
        pointAt(s, side ? d : -d, p);
        met = Boolean(hitAt(p.x, p.y + 0.5, p.z, 0.2));
      }
      open += met ? 0 : 1;
    }
  }
  check('the wall that stops a car stops a quad', open <= asked * 0.02, `${open} of ${asked} places open`);

  const S = L.spawn;
  const b0 = hitAt(S.x, S.y + 0.6, S.z, 0.5);
  check('the start is clear', !b0, b0 ? b0.name || b0.t : `${two(S.x)}, ${two(S.y)}, ${two(S.z)}`);
  check('there are gaps to fly', L.gaps.length >= 8 && new Set(L.gaps.map((g) => g.name)).size === L.gaps.length, `${L.gaps.length}, every one with its own name`);
  const shut = [];
  for (const g of L.gaps) {
    let blocked = null;
    for (let i = 0; i <= 8 && !blocked; i += 1) {
      for (let j = 0; j <= 6 && !blocked; j += 1) {
        const u = (i / 8 - 0.5) * (g.w - 0.7);
        const y = g.h0 + 0.35 + (j / 6) * (g.h1 - g.h0 - 0.7);
        blocked = hitAt(g.x + (g.along === 'x' ? u : 0), y, g.z + (g.along === 'x' ? 0 : u), CRAFT_WORLD_R);
      }
    }
    if (blocked || g.w < 1.2 || g.h1 - g.h0 < 1.2) {
      shut.push(`${g.name}: ${blocked ? blocked.name || blocked.t : 'small'}`);
    }
  }
  check('and every one is open all the way across', shut.length === 0, shut.join(', '));

  /* the cars a quad films: the race that was run for it */
  const { riders, under } = moversOf();
  const D = filmedOf((await MAP.film()).default, pw.MOVER_SLOTS);
  check('every car that is filmed is in the race', D.count === riders.length && riders.length === 10, `${D.count} of ${riders.length}`);
  filmed(D, riders);
  /* and a touch is seen: both of them rock on their springs from that moment,
   * as the hit was hard, and are still again; nobody else does */
  {
    let bad = '';
    let most = 0;
    for (const [t, a, b, hard] of D.hits) {
      let before = 0;
      let peak = 0;
      const seen = (slot, at) => {
        const k = D.knocked(slot, at, 1, 0);
        return Math.abs(k.sway) + Math.abs(k.nod);
      };
      for (let u = 0; u < 700; u += 10) {
        peak = Math.max(peak, seen(a, t + u));
      }
      const other = b < 0 || D.knocked(b, t + 60, 1, 0).hard > 0;
      const alone = !D.hits.some((h) => h !== undefined && h[0] !== t && Math.abs(h[0] - t) < 1600 && (h[1] === a || h[2] === a));
      before = alone ? seen(a, t - 1) : 0;
      const after = alone ? seen(a, t + 1500) : 0;
      most = Math.max(most, peak);
      if (before || after || !other || peak < hard * 0.004 || peak > 0.16) {
        bad = `${t}: ${before} ${peak} ${after} ${other}`;
      }
      if (D.knocked(a, t + 90, 1, 0).sway !== D.knocked(a, t + 90 + D.loop * 3, 1, 0).sway) {
        bad = `${t} is not the same on the next time round`;
      }
    }
    check('two filmed cars that touch are rocked by it, and only then', !bad && D.hits.length > 0, bad || `${D.hits.length} touches, ${(most * 57.3).toFixed(1)} degrees at most`);
    /* (a look up the browser's compiler gave up on again and again, and every
     * car in the race cost seven times what it does: see setSpec) */
    check('the blower is not looked up through the spec in every step of a car', !/\.boost\s*\.\w/.test(CarModel.prototype.step.toString()));
  }
  const poses = pw.makeVehiclePoses();
  const o = {};
  let off = 0;
  let high = 0;
  const seen = riders.map(() => new Set());
  /* THEY ARE RACED: nobody goes through anybody, and it is a race: the order
   * changes, and now and then two of them lean on one another. (Mat, 24
   * December: "they are cliping through each other and overlapping not
   * colliding or crashing as they should".) */
  let deep = 0;
  let through = '';
  const order = new Map();
  let swaps = 0;
  let near = 0;
  let looks = 0;
  for (let t = 0; t <= D.loop; t += 100) {
    D.poses(t, poses);
    looks += 1;
    let close = false;
    for (const r of riders) {
      for (const q of riders) {
        const a = poses[r.slot];
        const b = poses[q.slot];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (q.slot <= r.slot || d2 > 900 || Math.abs(a.y - b.y) > 3) {
          continue;
        }
        close = true;
        const m = d2 < 36 ? inOneAnother(a, b) : 0;
        if (m > deep) {
          deep = m;
          through = `${r.name} and ${q.name} at ${(t / 1000).toFixed(1)} s`;
        }
        const ahead = dx * a.hx + dz * a.hz;
        const now = ahead > 2.5 ? 1 : (ahead < -2.5 ? -1 : 0);
        const key = r.slot * 10 + q.slot;
        if (now && order.get(key) && order.get(key) !== now) {
          swaps += 1;
        }
        if (now) {
          order.set(key, now);
        }
      }
    }
    near += close ? 1 : 0;
  }
  const km = (R.length * Math.round((D.loop / 1000) * 34 / R.length)) / 1000;
  check('no filmed car goes through another, all the way round and over the join', deep < 0.12, `${two(deep)} m in one another at worst${deep > 0 ? `, ${through}` : ''}`);
  check('and it is a race: they pass, and there is always a pack', swaps >= km && near > looks * 0.9, `${swaps} times somebody went by in ${two(km)} km, two or more within thirty metres ${Math.round((near / looks) * 100)}% of the time`);
  D.away = true;
  D.poses(1000, poses);
  check('they are put away while a friend drives there', poses.every((q) => !q.on) && D.seat(1000, 0, 0, 0, new Float64Array(D.slots * D.doubles)) === 0);
  D.away = false;
  for (let t = 0; t <= D.loop; t += 200) {
    D.poses(t, poses);
    for (const r of riders) {
      const q = poses[r.slot];
      under(r.slot, q.x, q.z, o);
      off = Math.max(off, Math.abs(o.d) + 1 - halfAt(o.s));
      high = Math.max(high, Math.abs(q.y - o.y));
      seen[r.slot].add(Math.floor(o.s / 200));
    }
  }
  /* a race uses the kerbs. What no racing car may do is have all four wheels
   * over the edge, which is its near side two metres in from its far one */
  check('nobody has all four wheels off the road', off < 2, `the far side ${two(off)} m over the edge at worst`);
  check('on it, not over it', high < 1.2, `${two(high)} m between the box and the road at worst`);
  check('and go all the way round', seen.every((s) => s.size >= Math.floor(R.length / 200)));
  /* put away while somebody races and brought back a minute on: it stands at
   * the height of the road it is on, and not of the road it was on */
  const fresh = {};
  let wrong = 0;
  let leg = 0;
  for (let a = 0; a < R.n; a += 37) {
    for (let b = 0; b < R.n; b += 53) {
      if (Math.abs(R.x[a] - R.x[b]) + Math.abs(R.z[a] - R.z[b]) > 40) {
        under(0, R.x[a], R.z[a], o);
        under(0, R.x[b], R.z[b], o);
        if (nearest(R.x[b], R.z[b], -1, fresh)) {
          wrong = Math.max(wrong, Math.abs(o.y - roadHeight(R, fresh.i, fresh.j, fresh.t, fresh.d)));
          leg = Math.max(leg, Math.abs(o.s - fresh.s));
        }
      }
    }
  }
  check('one that jumps along the lap lands on the road it jumps to', wrong < 0.02 && leg < 0.5, `${two(wrong)} m over or under it at worst, ${two(leg)} m along`);
}

/* ------------------------------------------------------------------ */
/* The cars                                                            */
/* ------------------------------------------------------------------ */

const flat = (x, z, o) => {
  o.y = 0;
  o.nx = 0;
  o.ny = 1;
  o.nz = 0;
  o.grip = 1.01;
  o.rough = 0;
  o.drag = 0;
  o.kind = 'road';
};
flat.forget = () => {};

async function cars() {
  const R = ring();
  const times = [];
  for (const id of GT3_ORDER) {
    const spec = GT3_CARS[id];
    const m = new CarModel(spec, { ground: flat });
    m.reset({ x: 0, z: 0, hx: 1, hz: 0, speed: 0 });
    Object.assign(m.aids, AIDS[2]);
    m.auto = true;
    const I = {
      throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    let t = 0;
    let hundred = 0;
    let two00 = 0;
    while (t < 45) {
      m.step(CAR_STEP, I);
      t += CAR_STEP;
      hundred = hundred || (m.speed > 27.78 ? t : 0);
      two00 = two00 || (m.speed > 55.56 ? t : 0);
    }
    const top = m.speed * 3.6;
    /* down to a stop from 200 */
    m.reset({ x: 0, z: 0, hx: 1, hz: 0, speed: 55.56 });
    I.throttle = 0;
    I.brake = 1;
    const x0 = m.x;
    t = 0;
    while (m.speed > 0.5 && t < 12) {
      m.step(CAR_STEP, I);
      t += CAR_STEP;
    }
    const stop = m.x - x0;
    /* the most it holds in a corner, slow and fast */
    const mostAt = (v) => {
      m.reset({ x: 0, z: 0, hx: 1, hz: 0, speed: v });
      I.brake = 0;
      let most = 0;
      for (t = 0; t < 4; t += CAR_STEP) {
        I.throttle = m.speed < v ? 0.6 : 0.05;
        I.steer = Math.min(1, t * 0.25) * (v > 30 ? 0.6 : 1);
        m.step(CAR_STEP, I);
        most = Math.max(most, m.speed > v * 0.8 ? Math.abs(m.speed * m.yawRate) / 9.81 : 0);
      }
      return most;
    };
    const holds = [20, 50].map(mostAt);
    /* its wing: nothing till it is moved, and then a bargain */
    const wings = [-WING_MOST, WING_MOST].map((n) => {
      m.spec = winged(spec, n);
      const held = mostAt(50);
      m.reset({ x: 0, z: 0, hx: 1, hz: 0, speed: 66 });
      I.steer = 0;
      I.throttle = 1;
      for (t = 0; t < 40; t += CAR_STEP) {
        m.step(CAR_STEP, I);
      }
      return [held, m.speed * 3.6];
    });
    m.spec = spec;
    check(`${spec.name} with more wing holds more in a quick bend and is slower flat out`, winged(spec, 0) === spec && wings[1][0] > wings[0][0] + 0.06 && wings[0][1] > wings[1][1] + 8,
      `${wings.map(([g, v]) => `${two(g)} g and ${v.toFixed(0)} km/h`).join(' down, up ')}`);
    /* what its driver sets for themselves on Race car only, and that a car
     * nobody has set is the car it was, to the last digit */
    const stopWith = (q, turned = 0) => {
      m.reset({ x: 0, z: 0, hx: 1, hz: 0, speed: 55.56 });
      Object.assign(m.aids, AIDS[MANUAL]);
      setCar(m, q);
      Object.assign(I, { throttle: turned ? 0.35 : 0, brake: 0, steer: turned });
      for (let k = 0; turned && k * CAR_STEP < 1.2; k += 1) {
        m.step(CAR_STEP, I);
      }
      Object.assign(I, { throttle: 0, brake: turned ? 0.6 : 1 });
      let far = 0;
      let yaw = 0;
      for (let k = 0; m.speed > 0.5 && k * CAR_STEP < 12; k += 1) {
        m.step(CAR_STEP, I);
        far += m.speed * CAR_STEP;
        yaw += k * CAR_STEP < 1.5 ? m.yawRate * CAR_STEP * 57.3 : 0;
      }
      return [far, Math.abs(yaw)];
    };
    const own = stopWith(null);
    const locked = stopWith({ ...SET, abs: false });
    const back = stopWith({ ...SET, bias: -BIAS_MOST }, 0.25);
    const front = stopWith({ ...SET, bias: BIAS_MOST }, 0.25);
    check(`${spec.name} as it comes is what its driver's settings start from`, stopWith(SET)[0] === own[0], `${own[0].toFixed(2)} m`);
    check('with no ABS a stamp on the pedal locks it up and is longer', locked[0] > own[0] * 1.08, `${locked[0].toFixed(0)} m against ${own[0].toFixed(0)}`);
    check('and the brakes further back turn it in more', back[1] > front[1] + 3, `${back[1].toFixed(1)} degrees in a second and a half, ${front[1].toFixed(1)} with them forward`);
    setCar(m, null);
    Object.assign(m.aids, AIDS[2]);
    check(`${spec.name} goes and stops like a race car`, hundred > 2.6 && hundred < 4.6 && two00 > 7.5 && two00 < 13 && top > 235 && top < 300 && stop > 70 && stop < 110,
      `0 to 100 in ${hundred.toFixed(2)} s, 200 in ${two00.toFixed(1)}, ${top.toFixed(0)} km/h flat out, ${stop.toFixed(0)} m from 200 to a stop`);
    check(`${spec.name} holds more the faster it goes`, holds[0] > 1.2 && holds[0] < 1.9 && holds[1] > holds[0] + 0.15 && holds[1] < 2.7, `${holds.map(two).join(' g, then ')} g`);
    times.push(speedsFor(spec, 1).time);
    check(`${spec.name} has a voice`, Boolean(VOICES[GT3_VOICE[spec.engine]]), GT3_VOICE[spec.engine]);
  }
  check('no car is the one to have', Math.max(...times) - Math.min(...times) < (MAP.real ? 0.023 * times[0] : 1.6), `perfect laps ${times.map(two).join(', ')} s`);

  /* a wall is a wall: at speed, square on and along it */
  const walls = wallsOf();
  for (const [name, turn, v] of [['square on', 1.2, 38], ['along it', 0.2, 55]]) {
    const race = new Race({ practice: true, seed: 1, player: { car: 'shiden' } });
    const c = race.player;
    race.placeCar(c, R.startS + 40, 0, 0);
    const m = c.model;
    const [hx, hz] = [m.hx * Math.cos(turn) - m.hz * Math.sin(turn), m.hx * Math.sin(turn) + m.hz * Math.cos(turn)];
    m.reset({ x: m.x, z: m.z, hx, hz, speed: v });
    let past = 9;
    let fast = 0;
    let hits = 0;
    const out = {};
    for (let t = 0; t < 4; t += 1 / 60) {
      race.step(1 / 60, null);
      if (walls(m.x, m.z, out)) {
        past = Math.min(past, out.d);
      }
      fast = Math.max(fast, m.speed);
      hits += race.events.filter((e) => e.kind === 'hit').length;
      race.events.length = 0;
    }
    check(`into the wall ${name}, it stops there`, past > 0.2 && fast < v + 3 && hits > 0 && Number.isFinite(m.x + m.y + m.z + m.yawRate), `the middle of the car ${two(past)} m from it at the nearest, never over ${fast.toFixed(0)} m/s`);
  }

  /* no way of holding the controls breaks it, at any rate a page runs at */
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let broke = '';
  for (const id of GT3_ORDER) {
    const race = new Race({ laps: 9, bots: 3, level: 8, seed: 5, player: { car: id, slot: 0 } });
    const I = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    Object.assign(race.player.model.aids, AIDS[MANUAL]);
    race.player.model.auto = false;
    let next = 0;
    for (let t = 0; t < 60 && !broke; ) {
      const dt = [1 / 240, 1 / 60, 1 / 30, 0.1, 0.4][Math.floor(rnd() * 5)];
      t += dt;
      if (t > next) {
        next = t + rnd() * 0.8;
        I.throttle = rnd() < 0.7 ? 1 : 0;
        I.brake = rnd() < 0.25 ? 1 : 0;
        I.steer = rnd() * 2 - 1;
        I.hand = rnd() < 0.15 ? 1 : 0;
      }
      I.shift = rnd() < 0.1 ? 1 : (rnd() < 0.1 ? -1 : 0);
      race.step(dt, I);
      race.events.length = 0;
      for (const c of race.cars) {
        const m = c.model;
        const w = Math.max(R.edge[0][c.at.i], R.edge[1][c.at.i]);
        if (!Number.isFinite(m.x + m.y + m.z + m.vx + m.vz + m.yawRate + m.rpm + c.dist) || m.speed > 95 || Math.abs(c.d) > w + 1) {
          broke = `${id} at ${two(t)} s: ${c.name} ${[m.x, m.y, m.z, m.speed, c.d].map(two).join(', ')}`;
        }
      }
    }
  }
  check('no way of holding it breaks it, and nobody leaves the circuit', broke === '', broke);

  /* the same hands are the same lap */
  const lap = () => {
    const race = new Race({ laps: 2, bots: 6, level: 4, seed: 21 });
    for (let i = 0; i < 60 * 60; i += 1) {
      race.step(1 / 60);
      race.events.length = 0;
    }
    return race.cars.map((c) => `${c.x},${c.z},${c.dist}`).join(';');
  };
  check('one seed is one race', lap() === lap());
}

/* ------------------------------------------------------------------ */
/* A person's hands                                                    */
/* ------------------------------------------------------------------ */

const WARY = 0.98;
/* Somebody who has the hang of it: sees the road ahead as it was a fifth of
 * a second ago, is never quite on the line, and has keys or a stick. */
function person({
  help, who, car, laps = 2, practice = true, bots = 0, level = 0, seed = 4, asleep = false, first = false,
}) {
  const R = ring();
  const race = new Race({
    laps, practice, bots, level, seed, player: { car },
  });
  const c = race.player;
  const m = c.model;
  const h = new Hands();
  const W = new Wheel();
  const lost = new Nowhere();
  Object.assign(m.aids, AIDS[help]);
  c.easy = help === 0;
  c.tyres.steady = c.easy;
  m.auto = true;
  /* and nobody hurls a car with little help down twenty kilometres of road
   * eight metres wide the way they do round a lap they know */
  const S = speedsFor(m.spec, LONG > 5 && help > 0 ? 0.84 : 0.94);
  const past = [];
  let keys = new Set();
  let stick = null;
  let think = 0;
  let noise = 0;
  let r = seed * 31 + 7;
  const rnd = () => {
    r = (r * 16807) % 2147483647;
    return r / 2147483647 - 0.5;
  };
  const out = {
    laps: [], offs: 0, spins: 0, walls: 0, backs: 0, place: 0, race,
  };
  let spun = false;
  let over = false;
  let wary = 1;
  let struck = -9;
  for (let f = 0; f < 60 * 420 * LONG && !over; f += 1) {
    past.push([m.x, m.z, m.hx, m.hz, m.speed, c.at.i, m.yawRate]);
    const o = past[Math.max(0, past.length - 12)];
    think -= 1 / 60;
    if (think <= 0) {
      think = who === 'keys' ? 0.085 : 0.03;
      noise += rnd() * 0.35 - noise * 0.06;
      const j = (o[5] + Math.round((7 + o[4] * 0.52) / R.step)) % R.n;
      /* round whoever is in the way, on the side with the room */
      let l = R.lineD[j] + noise;
      for (const q of race.cars) {
        const g = q.s - c.s;
        if (q !== c && g > 3 && g < 22 && c.speed > q.speed - 1 && Math.abs(q.d - c.d) < 3) {
          l = Math.max(1.2 - R.half[j], Math.min(R.half[j] - 1.2, q.d + (q.d > 0 ? -2.8 : 2.8)));
        }
      }
      const tx = R.x[j] - R.hz[j] * l - o[0];
      const tz = R.z[j] + R.hx[j] * l - o[1];
      const a = Math.atan2(o[2] * tz - o[3] * tx, o[2] * tx + o[3] * tz) - o[6] * 0.16;
      const v = o[4];
      /* (whoever has been in a wall goes a little slower after it) */
      const vw = S.v[(o[5] + Math.round((v * 0.33) / R.step)) % R.n] * wary;
      const go = asleep || help === 0 || v < vw;
      if (who === 'keys') {
        keys = new Set(asleep ? ['KeyW'] : []);
        const dz = 0.022 + (h.steer * a > 0 ? -0.008 : 0.008);
        if (!asleep && Math.abs(a) > dz) {
          keys.add(a > 0 ? 'KeyD' : 'KeyA');
        }
        if (go) {
          keys.add('KeyW');
        } else if (v > vw * 1.03) {
          keys.add('KeyS');
        }
        if (first) {
          /* somebody's first go: sees the bend half a second late, holds a
           * key for as long as it takes to look again, never lets go of the
           * throttle, and one time in twelve has the wrong key */
          think = 0.25 + (rnd() + 0.5) * 0.4;
          const w = past[Math.max(0, past.length - 26)];
          const k = (w[5] + Math.round((9 + w[4] * 0.7) / R.step)) % R.n;
          const x = R.x[k] - w[0];
          const z = R.z[k] - w[1];
          const b = Math.atan2(w[2] * z - w[3] * x, w[2] * x + w[3] * z);
          keys = new Set(['KeyW']);
          if (Math.abs(b) > 0.07) {
            keys.add((b > 0) !== (rnd() > 0.42) ? 'KeyD' : 'KeyA');
          }
        }
      } else {
        h.who = 'radio';
        const b = help > 0 && v > vw * 1.02 ? Math.min(1, (v - vw) / 4) : 0;
        stick = { roll: Math.max(-1, Math.min(1, a * 7)), pitch: b || (go ? -1 : 0), yaw: 0 };
      }
    }
    const I = h.read(1 / 60, keys, stick, who === 'keys', m.speed);
    if (help === 0 && race.phase === 'race') {
      assist(I, m, c.at.i, S, R.n, R.step, c.d - R.lineD[c.at.i], W.alone);
      mind(I, c, race.cars, race.L);
      if (lost.step(I, m, 1 / 60)) {
        race.bringBack(c);
        out.backs += 1;
      }
    }
    W.hold(who, help, I, m, c, R, 1 / 60);
    race.step(1 / 60, I);
    const slip = Math.abs(m.slip);
    if (m.speed > 5 && slip > 0.6) {
      out.spins += spun ? 0 : 1;
      spun = true;
    } else if (slip < 0.2) {
      spun = false;
    }
    for (const e of race.events) {
      if (e.car !== c) {
        continue;
      }
      if (e.kind === 'lap') {
        out.laps.push(e.time);
        over = practice && out.laps.length >= laps;
      }
      out.offs += e.kind === 'off' ? 1 : 0;
      if (e.kind === 'hit' && !e.other && e.hard > 3) {
        /* the nose and then the side of the car, a tenth of a second after
         * it, are the one time that it hit the wall */
        out.walls += race.clock - struck > 0.5 ? 1 : 0;
        struck = race.clock;
        wary = Math.max(0.8, wary * WARY);
      }
      over = over || e.kind === 'finish';
    }
    race.events.length = 0;
  }
  out.place = c.place;
  return out;
}

const told = (o) => `${o.laps.map((t) => t.toFixed(1)).join(', ')} s, ${o.offs} off, ${o.spins} spun, ${o.walls} walls`;

/* Another car on a back corner in a bend, the tyres pushing the wrong way for
 * it: whoever holds the key into the bend keeps their lock on. */
function leaned() {
  const R = ring();
  const m = new CarModel(GT3_CARS[GT3_ORDER[0]], { ground: tyreGround });
  const k = (j) => R.hx[j] * R.hz[(j + 2) % R.n] - R.hz[j] * R.hx[(j + 2) % R.n];
  let i = 0;
  for (let j = 0; j < R.n; j += 1) {
    i = Math.abs(k(j)) > Math.abs(k(i)) ? j : i;
  }
  const turn = Math.sign(k(i));
  m.reset({ x: R.x[i] - R.hz[i] * R.lineD[i], z: R.z[i] + R.hx[i] * R.lineD[i], hx: R.hx[i], hz: R.hz[i], speed: 14 });
  const c = { at: { i }, d: R.lineD[i], s: i * R.step };
  const wheel = (held) => {
    const I = { steer: turn, throttle: 1, brake: 0 };
    m.held = held;
    m.yawRate = 0;
    new Wheel().steer(I, m, c, R, turn, LEAD.keys[0], R.half[i] - 1.05, 0, 1 / 60);
    return I.steer * turn;
  };
  const free = wheel(0);
  const shoved = wheel(-10 * turn);
  check('leaned on in a bend, the wheel stays turned in', shoved > free * 0.55 && shoved > 0.12, `${shoved.toFixed(2)} of a lock, ${free.toFixed(2)} alone`);
}

/* With the race car only, a rim is the wheels' own: what the arms do is what
 * the car gets and what the tyres do is what the arms get, to the bit. */
function own() {
  const R = ring();
  const m = new CarModel(GT3_CARS.shiden, { ground: tyreGround });
  const W = new Wheel();
  let same = true;
  let moved = 0;
  for (let i = 0; i < R.n; i += 7) {
    m.reset({ x: R.x[i], z: R.z[i], hx: R.hx[i], hz: R.hz[i], speed: 9 + (i % 60) });
    const c = { at: { i }, d: 0, s: i * R.step };
    for (const h of [MANUAL, 0]) {
      const I = { steer: 0.1, rim: 0.4 - (i % 9) / 11, throttle: 0.7, brake: 0.2 };
      const was = { ...I };
      W.hold('wheel', h, I, m, c, R, 1 / 60);
      if (h === MANUAL) {
        same = same && Object.keys(was).every((k) => Object.is(was[k], I[k])) && W.pull === 1 && W.show === 0;
      } else {
        moved += I.rim === was.rim ? 0 : 1;
      }
    }
  }
  check('a wheel with the race car only is nobody else\'s', same);
  check('and with all the help it is helped', moved > 0);
}

/* Somebody's first evening and somebody who has the hang of it, with each of
 * the things there are to drive with: scripts/gt-hands.js. With all the help
 * the first of them stays on the road whatever is in their hands. */
function anybody() {
  const km = ring().length / 1000;
  const laps = km > 9 ? 1 : 2;
  const T = speedsFor(GT3_CARS.shiden, 1).time;
  const line = (o) => `${o.laps.map((t) => t.toFixed(1)).join(', ')} s, ${o.offs} off, ${o.spins} spun, ${o.walls} walls, ${o.backs} put back`;
  for (const on of DEVICES) {
    const a = drive({ on, kind: 'new', help: 0, laps, habit: 0.4 });
    const n = Math.ceil((km * laps) / 5);
    check(`a first go on ${on} with all the help stays on the road`, a.laps.length === laps && a.offs <= n && a.spins === 0 && a.backs === 0 && a.walls <= 2 * n, line(a));
    check('and is not slow', a.laps.every((t) => t < T * 1.2), line(a));
    const b = drive({ on, kind: 'new', help: 1, laps, habit: 0.4 });
    check('with Steering help they get round, and are not spun', b.laps.length === laps && b.spins <= n && b.backs <= n && b.laps.every((t) => t < T * 1.45), line(b));
    const c = [1, 2].map((help) => drive({ on, kind: 'able', help, laps, habit: 0.4 }));
    check('somebody with the hang of it is quick with less', c.every((o) => o.laps.length === laps && o.spins === 0 && o.offs <= n && o.laps.every((t) => t < T * 1.16)), c.map(line).join('; '));
  }
}

async function hands() {
  leaned();
  own();
  anybody();
  const R = ring();
  const lapsOf = MAP.real && LONG > 5 ? 1 : 2;
  for (const car of GT3_ORDER) {
    const n = GT3_CARS[car].name;
    const a = person({ help: 0, who: 'keys', car, laps: lapsOf });
    if (MAP.real) {
      /* against what the car could do here, with the slack a longer lap is */
      const T = speedsFor(GT3_CARS[car], 1).time;
      const m = Math.ceil(LONG / 2);
      const quick = (o, most) => o.laps.length === lapsOf && o.laps[lapsOf - 1] < T * most && o.laps[lapsOf - 1] > T;
      check(`keys and Full help get round in ${n}`, quick(a, 1.2) && a.spins === 0 && a.walls <= 1 && a.offs <= 2 * m, told(a));
      const s = person({ help: 1, who: 'keys', car, laps: lapsOf });
      check('keys and Steering help too', quick(s, 1.3) && s.spins <= m && s.walls <= 2 * m, told(s));
      const b = person({ help: 2, who: 'keys', car, laps: lapsOf });
      check('keys and Some help too', quick(b, 1.4) && b.spins <= 2 * m && b.walls <= 2 * m, told(b));
      const c = person({ help: MANUAL, who: 'radio', car, laps: lapsOf });
      /* nothing helps this one, on a road it has seen once: a wall every
       * kilometre and a half of it, at the most */
      check('and a radio with none', quick(c, 1.3) && c.spins <= 2 * m && c.walls <= Math.max(4, Math.ceil((R.length * lapsOf) / 1500)), told(c));
      continue;
    }
    check(`keys and Full help get round in ${n}`, a.laps.length === 2 && a.laps[1] < 74 && a.laps[1] > 62 && a.spins === 0 && a.walls === 0 && a.offs <= 2, told(a));
    const s = person({ help: 1, who: 'keys', car });
    check('keys and Steering help too', s.laps.length === 2 && s.laps[1] < 77 && s.spins === 0 && s.walls <= 1, told(s));
    const b = person({ help: 2, who: 'keys', car });
    check(`keys and Some help too`, b.laps.length === 2 && b.laps[1] < 80 && b.spins <= 1 && b.walls <= 1, told(b));
    const c = person({ help: MANUAL, who: 'radio', car });
    check(`and a radio with none`, c.laps.length === 2 && c.laps[1] < 74 && c.spins <= 1 && c.walls <= 1, told(c));
  }
  /* the least a person can do: hold the throttle and nothing else */
  const z = person({
    help: 0, who: 'keys', car: 'shiden', laps: 1, asleep: true,
  });
  check('Full help and only the throttle held is a lap', z.laps.length === 1 && z.laps[0] < (MAP.real ? speedsFor(GT3_CARS.shiden, 1).time * 1.9 : 110) && z.spins === 0, told(z));
}

async function pad() {
  /* what a pad says of the car: it buzzed through nine tenths of a clean lap */
  const race = new Race({ laps: 9, bots: 1, level: 5, seed: 3, goIn: 0.3 });
  const him = race.cars[0];
  let felt = 0;
  let all = 0;
  while (race.clock < 100) {
    race.step(1 / 60, null);
    const F = padFeel(him.model, him.bot.input.brake, him.bot.input.throttle);
    all += race.clock > 8 ? 1 : 0;
    felt += race.clock > 8 && F.strong + F.weak + F.left + F.right > 0.05 ? 1 : 0;
  }
  check('a clean lap is quiet in a pad', felt / all < 0.25, `${((felt / all) * 100).toFixed(0)}% of it`);
  const most = (aids, brake, throttle, steer, v) => {
    const m = new CarModel(GT3_CARS.shiden, {});
    Object.assign(m.aids, aids);
    m.vx = v;
    m.gear = v > 40 ? 5 : 1;
    for (const w of m.wheels) {
      w.omega = v / m.spec.tyreR;
    }
    const S = { strong: 0, weak: 0, left: 0, right: 0 };
    for (let k = 0; k < 480; k += 1) {
      m.step(CAR_STEP, {
        throttle, brake, steer, hand: 0, clutch: 0, shift: 0,
      });
      const F = padFeel(m, brake, throttle);
      /* (once its engine is at the speed of its wheels) */
      for (const q of k < 96 ? [] : Object.keys(S)) {
        S[q] = Math.max(S[q], F[q]);
      }
    }
    return S;
  };
  const stop = most({ abs: 0, steer: 0 }, 1, 0, 0, 55);
  const go = most({ tc: 0, steer: 0 }, 0, 1, 0.35, 12);
  const wide = most({ steer: 0 }, 0, 0.2, 0.6, 40);
  const easy = most({ abs: 1, steer: 0 }, 0.2, 0, 0, 55);
  check('a locked wheel is in the left trigger, a spinning one in the right, and a front that is going in the light side', stop.left > 0.5 && stop.right === 0 && go.right > 0.3 && go.left === 0 && wide.weak > 0.3 && easy.left + easy.weak + easy.strong === 0, JSON.stringify([stop, go, wide, easy].map((o) => Object.values(o).map((x) => +x.toFixed(2)))));
}

/*
 * A STICK WITH NOTHING TO HELP IT (the owner, 2026-12-26: "on controller with
 * assists turn off the stick has too much expo sensitivy and thte wheel
 * animaiton turns ttoo fast in a crash , its a bit crazy"). Through the game's
 * own rig and hands: how much of what the front tyres have is asked for by how
 * much of the stick, whether a heavy thumb gets round, and how fast the wheel
 * is turned while nobody is turning it.
 */
function stick() {
  const flat = {
    ground: (x, z, o) => {
      o.grip = 1;
      o.rough = 0;
      o.drag = 0;
      o.kind = 'tarmac';
    },
  };
  const { pad: cfg } = new Rig(null, {}).cfg;
  const R = ring();
  const held = (car, v, much) => {
    const m = new CarModel(GT3_CARS[car], flat);
    Object.assign(m.aids, AIDS[MANUAL]);
    m.reset({ speed: v });
    const I = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null,
    };
    const W = new Wheel();
    const c = { at: { i: 0 }, d: 0 };
    let g = 0;
    let n = 0;
    let past = 0;
    let round = 0;
    for (let t = 0; t < 2.4; t += CAR_STEP) {
      I.steer = steerOf(much, false, cfg.dead, cfg.curve);
      I.throttle = Math.max(0, Math.min(1, (v - m.speed) * 0.6 + 0.2));
      W.hold('pad', MANUAL, I, m, c, R, CAR_STEP);
      m.step(CAR_STEP, I);
      round = Math.max(round, Math.abs(m.slip));
      if (t > 1.6) {
        g += Math.abs(m.accY);
        past += Math.max(Math.abs(m.wheels[0].slipA), Math.abs(m.wheels[1].slipA)) / m.spec.peakF;
        n += 1;
      }
    }
    return { g: g / n, past: past / n, round };
  };
  for (const car of ['tengu', 'raiko']) {
    for (const kmh of [60, 120, 200]) {
      const on = [0.25, 0.5, 0.75, 1].map((q) => held(car, kmh / 3.6, q));
      const top = Math.max(...on.map((o) => o.g));
      const s = on.map((o) => o.g / top);
      const said = `${s.map((q) => `${Math.round(q * 100)}%`).join(', ')} of the bend it has, front tyres at ${on[3].past.toFixed(2)} of their best at the end`;
      check(`${car} at ${kmh}: calm round the middle, and even from there to the end of the stick`, s[0] < 0.3 && s[1] > 0.35 && s[1] < 0.72 && s[2] > s[1] + 0.12 && s[2] < 0.97 && s[3] > 0.97, said);
      check('and all of it is what the front tyres can use, and nobody is thrown round', on[3].past < 1.45 && on.every((o) => o.round < 0.2), said);
    }
  }
  /* as much again as it needs on the stick, which is most people's thumb */
  const [a, b] = [1, 2.2].map((heavy) => drive({
    on: 'pad', kind: 'able', help: MANUAL, heavy, laps: MAP.real ? 1 : 2,
  }));
  const [ta, tb] = [a, b].map((o) => Math.min(...o.laps));
  check('a heavy thumb is round in a tenth more than a light one, on the road', tb < ta * 1.1 && b.spins === 0 && b.off < (R.length / 1000) * 5, `${ta.toFixed(1)} and ${tb.toFixed(1)} s, ${b.off.toFixed(1)} s on the grass`);
  /* The wheel as it is drawn, in a car thrown at the walls with the stick
   * going slowly from side to side, and on the grass */
  let whips = 0;
  let top = 0;
  let own = 0;
  const race = new Race({
    laps: 2, practice: true, bots: 0, level: 0, seed: 4, player: { car: 'shiden' },
  });
  const c = race.player;
  const m = c.model;
  const I = {
    throttle: 0.6, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null,
  };
  const rack = m.rack();
  Object.assign(m.aids, AIDS[MANUAL]);
  while (race.phase === 'grid') {
    race.step(1 / 60, I);
  }
  const W = new Wheel();
  for (let k = 0; k < 12; k += 1) {
    const i = Math.floor((k * R.n) / 12);
    const q = Math.atan2(R.hz[i], R.hx[i]) + (k % 2 ? 1 : -1) * [0.35, 0.7, 1.1, 1.5][k % 4];
    m.reset({
      x: R.x[i], z: R.z[i], hx: Math.cos(q), hz: Math.sin(q), speed: [30, 45, 60][k % 3],
    });
    c.struck = -99;
    c.wall = 0;
    const arms = new Arms();
    let was = 0;
    let way = 0;
    let raw = 0;
    let n = 0;
    for (let f = 0; f < 240; f += 1) {
      I.steer = 0.6 * Math.sin(f / 20);
      W.hold('pad', MANUAL, I, m, c, R, 1 / 60);
      race.step(1 / 60, I);
      race.events.length = 0;
      const wild = wildOf(c, race.clock);
      const at = arms.turn(m.steerAt * rack, 1 / 60, wild);
      const v = (at - was) * 60;
      was = at;
      if (wild === 1) {
        top = Math.max(top, Math.abs(v));
        own = Math.max(own, Math.abs(m.steerAt * rack - raw) * 60);
      }
      raw = m.steerAt * rack;
      const s = Math.abs(v) > 6 ? Math.sign(v) : 0;
      n += s && way && s !== way ? 1 : 0;
      way = s || way;
    }
    whips = Math.max(whips, n);
  }
  check('in a crash the wheel is turned no faster than arms turn one, nor to and fro', top < 9 && own > 30 && whips <= 12, `${((top * 180) / Math.PI).toFixed(0)} degrees a second, where the car's own is ${((own * 180) / Math.PI).toFixed(0)}, and ${whips} times to and fro in four seconds`);
  const calm = new Arms();
  let far = 0;
  for (let f = 0; f < 200; f += 1) {
    const x = 3 * Math.sin(f * 0.7);
    far = Math.max(far, Math.abs(calm.turn(x, 1 / 60, 0) - x));
  }
  check('and with nothing wrong it is where the car has it, that frame', far === 0);
  let shook = 0;
  for (const v of [12, 35]) {
    const i = 20;
    const d = R.half[i] + 2.2;
    m.reset({
      x: R.x[i] - R.hz[i] * d, z: R.z[i] + R.hx[i] * d, hx: R.hx[i], hz: R.hz[i], speed: v,
    });
    let x = 0;
    let y = 0;
    let q = 0;
    for (let f = 0; f < 90; f += 1) {
      I.steer = 0.15;
      I.throttle = 0.35;
      W.hold('pad', MANUAL, I, m, c, R, 1 / 60);
      race.step(1 / 60, I);
      race.events.length = 0;
      const z = (m.steerAt * rack * 180) / Math.PI;
      q += f > 20 ? (z - 2 * x + y) ** 2 / 69 : 0;
      y = x;
      x = z;
    }
    shook = Math.max(shook, Math.sqrt(q));
  }
  check('on the grass it does not shake', MAP.real || shook < 18, `${shook.toFixed(0)} degrees from one frame to the next`);
}

/* The rivals and the one person in the race: whoever is gone by wants the place
 * back, and where they have been gone by twice is known to all of them. */
async function learnt() {
  const slow = laned().slow;
  const run = (seed, secs) => {
    const race = new Race({
      laps: 9, level: 6, bots: 7, seed, goIn: 0.3, player: { car: 'shiden', slot: 6 },
    });
    const p = race.player;
    const d = new Driver(p.spec, { ...DRIVERS[1], name: 'x', hold: 0 }, 1, seed, 1);
    d.put(p.s, p.d, p.speed);
    p.model = d.car;
    p.bot = d;
    const got = { stirred: 0, keep: 0, wits: race.cars.find((c) => c !== p).bot.wits };
    let passed = 0;
    while (race.clock < secs) {
      race.step(1 / 60);
      passed += race.events.filter((e) => e.kind === 'place' && e.car === p && e.to < e.from && p.lap > 0).length;
      race.events.length = 0;
      const after = race.order[race.order.indexOf(p) + 1];
      if (after && after.stirred > race.clock) {
        got.stirred += 1;
        got.keep = Math.max(got.keep, after.bot.keep);
      }
    }
    return { ...got, passed, race };
  };
  const a = [1, 2, 3].map((k) => run(k, 100));
  check('whoever the player goes by has their best minutes to come back with', a.some((q) => q.stirred > 60) && a.every((q) => q.stirred === 0 || q.keep >= q.wits), a.map((q) => `${q.stirred} ${q.keep.toFixed(2)}`).join(', '));
  const stung = a.flatMap((q) => [...q.race.known.stung]);
  check('and what is noted is bends there are, and no more than there were passes', stung.every(([s0, n]) => n > 0 && slow.some((c) => c.s0 === s0)) && a.every((q) => [...q.race.known.stung.values()].reduce((m, n) => m + n, 0) <= q.passed), `${stung.reduce((m, [, n]) => m + n, 0)} of ${a.reduce((m, q) => m + q.passed, 0)} passes`);
  check('a pass is for the bend it was made into', bendOf(slow[0].s0 - 60) === slow[0] && bendOf(slow[0].s0 + 1) === slow[0]);
  /* one of them coming to a slow bend with the player close behind, forty
   * times, with nothing known and with that bend known for it */
  const R = ring();
  const at = slow.find((c) => c.s1 - c.s0 > 20) || slow[0];
  const doors = (n) => {
    const known = nothingKnown();
    known.stung.set(at.s0, n);
    let shut = 0;
    let said = '';
    for (let k = 1; k <= 40; k += 1) {
      const race = new Race({
        laps: 9, level: 5, bots: 1, shuffle: 4, seed: k, goIn: 0.05, player: { car: 'shiden', slot: 1 }, known,
      });
      const c = race.cars.find((q) => q.bot);
      const v = 40;
      const s = at.s0 - 60 - v * 1.6;
      const d = (u) => R.lineD[Math.floor((((u % R.length) + R.length) % R.length) / R.step) % R.n];
      race.step(0.1);
      race.placeCar(c, s, d(s), v);
      race.placeCar(race.player, s - 13, d(s - 13), v + 0.5);
      for (let q = 0; q < 30; q += 1) {
        race.step(1 / 60);
      }
      shut += c.bot.tally.covers;
      said = said || rememberedBy(c);
    }
    return { shut, said };
  };
  const [none, once, twice] = [0, 1, 2].map(doors);
  check('and a bend it has been done at twice is a door that is shut', once.shut === none.shut && twice.shut >= none.shut + 12 && !once.said && /knows your move here/.test(twice.said), `${none.shut}, ${once.shut} and ${twice.shut} times in 40`);
  const all = nothingKnown();
  check('what is known goes on into the next race', new Race({ laps: 3, bots: 2, seed: 1, known: all }).cars[0].bot.known === all);
}

/* A lap written down, for whoever is one below it on the list to race. */
async function tape() {
  const spec = GT3_CARS.shiden;
  const R = ring();
  const { ideal } = new Coach(spec);
  const step = R.length > 9000 ? 250 : 100;
  const T = targetsFor(ideal);
  let far = 0;
  let turn = 0;
  let long = 0;
  let bad = '';
  let same = true;
  for (const q of T) {
    const { path } = pacer(spec, q.share, 0, R.length, q.t, step);
    const ms = Math.round(q.t * 1000);
    const text = tapeOfLap(path, step, R.length, ms);
    long = Math.max(long, text.length);
    bad = bad || lapWrong(text, ms);
    const back = lapOn(text, R.length);
    same = same && back && back.ms === step && back.path.length === path.length;
    for (let i = 0; same && i < path.length; i += 4) {
      far = Math.max(far, Math.hypot(back.path[i] - path[i], back.path[i + 1] - path[i + 1]));
      turn = Math.max(turn, Math.hypot(back.path[i + 2] - path[i + 2], back.path[i + 3] - path[i + 3]));
    }
  }
  check('a lap is written down and read again as it was driven', same && bad === '' && far <= 5 && turn < 14, `${bad} ${far.toFixed(1)} cm, ${turn.toFixed(0)} thousandths out, ${(long / 1024).toFixed(1)} KB`);
  const { path } = pacer(spec, T[0].share, 0, R.length, T[0].t, step);
  const ms = Math.round(T[0].t * 1000);
  const text = tapeOfLap(path, step, R.length, ms);
  const half = tapeOfLap(path.slice(0, Math.floor(path.length / 8) * 4), step, R.length, ms / 2);
  const hop = path.slice();
  for (let i = 400; i < 800; i += 4) {
    hop[i] += 6000;
  }
  check('and one that is of another time, half of one, one with a hop in it or a bike\'s is not', text !== '' && lapWrong(text, ms - 4000) !== '' && half === '' && tapeOfLap(hop, step, R.length, ms) === '' && lapWrong(`${text}!`, ms) !== '' && tapeWrong(text, ms) !== '' && lapOn(text, R.length + 30) === null && lapPath(lapRows(text)).length === path.length);
}

/* A player's own paint and number, and how a friend is told of it. */
async function shop() {
  let off = 0;
  let loud = 0;
  let count = 0;
  for (let a = 0; a < COLOURS.length; a += 1) {
    for (let b = 0; b < COLOURS.length; b += 1) {
      for (let style = 0; style < PATTERNS.length; style += 1) {
        for (const [livery, num] of [[0, 1], [1, 99], [2, 50], [3, 0], [3, NUMBERS], [3, (a * 31 + b * 7 + style) % 100]]) {
          const own = { a, b, style, num };
          const said = saidPaint(livery, own);
          const got = heardPaint(said);
          count += 1;
          loud += said.length === 3 && said.every((q) => Number.isInteger(q) && q >= 0 && q <= 100) ? 0 : 1;
          off += got && got.livery === livery && markOf(3, got.own, got.own.num) === markOf(3, own, num) ? 0 : 1;
        }
      }
    }
  }
  check('any paint of a player\'s own goes over to a friend in three marks the board lets through', !off && !loud, `${off} came out another, ${loud} it would not, of ${count}`);
  check('one of the three as it comes has nothing to say, and nonsense is no paint', saidPaint(2, { a: 1, b: 1, style: 1, num: 0 }).length === 0 && heardPaint([100, 100, 100]) === null);
  const taken = new Set([12, 13, 99, 1]);
  const row = [];
  for (let i = 0, n = 97; i < 6; i += 1) {
    n = nextNumber(n, i < 4 ? 1 : -1, taken);
    row.push(n);
  }
  check('a number of your own steps over the ones the rivals have, and round the end', row.join() === '98,2,3,4,3,2', row.join());
  const own = { a: 2, b: 13, style: 4, num: 0 };
  const sent = [];
  const T = new Teller((m) => sent.push(m.join()));
  for (let t = 0; t < 14000; t += 16) {
    T.frame(16, 3, t < 7000 ? saidPaint(3, own) : saidPaint(3, { ...own, num: 9 }));
  }
  check('it is said when it changes, and again for whoever has just come', sent[0] === saidPaint(3, own).join() && sent.at(-1) === saidPaint(3, { ...own, num: 9 }).join() && sent.length >= 3, `${sent.length} times`);
}

/* A car on the time of each medal, to chase. */
async function pace() {
  const spec = GT3_CARS.shiden;
  const { ideal } = new Coach(spec);
  const R = ring();
  const seen = (P, ms) => {
    let far = 0;
    let top = 0;
    let least = 1e9;
    let out = 0;
    const at = {};
    for (let i = 0; i < P.path.length; i += 4) {
      const [x, z] = [P.path[i] / 100, P.path[i + 1] / 100];
      if (i) {
        const v = (Math.hypot(x - P.path[i - 4] / 100, z - P.path[i - 3] / 100) * 1000) / ms;
        top = Math.max(top, v);
        least = Math.min(least, v);
        far += (v * ms) / 1000;
      }
      out = nearest(x, z, -1, at) ? Math.max(out, Math.abs(at.d) - R.half[at.i]) : 99;
    }
    return { far, top, least, out };
  };
  const T = targetsFor(ideal);
  const laps = T.map((q) => pacer(spec, q.share, 0, R.length, q.t, 100, 100));
  const looks = laps.map((P) => seen(P, 100));
  check('there is a car on the time of every medal', laps.every((P, i) => Math.abs((P.path.length / 4 - 1) / 10 - T[i].t) <= 0.11 && Math.abs(P.by[P.by.length - 1] - T[i].t) < 4), T.map((q) => q.t).join());
  check('on the road all the way round, and home where it began', looks.every((q) => q.out < 0.6) && laps.every((P) => Math.hypot(P.path[0] - P.path[P.path.length - 4], P.path[1] - P.path[P.path.length - 3]) < 1500), looks.map((q) => q.out.toFixed(1)).join());
  check('as quick as a car can be on the straights, and slower where it is the bends that make it so', looks.every((q, i) => q.top < 92 && q.top > speedsFor(spec, 1).v.reduce((m, v) => Math.max(m, v), 0) * (0.86 + i * 0.03) && q.least > 5) && looks[0].least < looks[2].least, looks.map((q) => `${(q.top * 3.6).toFixed(0)}/${(q.least * 3.6).toFixed(0)}`).join());
  check('and gone by each hundred metres later than the last', laps.every((P) => P.by.every((t, i) => !i || t > P.by[i - 1])));
  const bends = bendsOf(spec).flatMap((b) => targetsFor(b.ideal).map((q) => ({ q, P: pacer(spec, q.share, b.from, b.end, q.t, 60) })));
  check('and one for every bend that is driven by itself', bends.every(({ q, P }) => Math.abs((P.path.length / 4 - 1) * 0.06 - q.t) <= 0.07 && seen(P, 60).out < 0.6), `${bends.length}`);
}

/* One bend, over and over: every one of them, by somebody slow and by
 * somebody quick. */
async function drill() {
  const spec = GT3_CARS.shiden;
  const list = bendsOf(spec);
  const names = new Coach(spec).S.map((q) => q.name);
  check('every bend time is lost in can be driven by itself', list.map((q) => q.name).join() === names.filter((q, i) => q !== names[i - 1]).join() && new Set(names).size === list.length, `${list.length} bends`);
  check('and each is long enough to be one and short enough to do again', list.every((q) => q.end > q.low && q.ideal > 4 && q.ideal < 40), list.map((q) => q.ideal.toFixed(0)).join());
  const race = new Race({
    laps: 9, practice: true, seed: 1, player: { car: 'shiden', slot: 0 },
  });
  const p = race.player;
  const own = p.model;
  const drive = (D, pace) => {
    p.model = own;
    p.bot = null;
    D.put(race, p);
    const R = ring();
    const d = new Driver(p.spec, { ...DRIVERS[1], name: 'x' }, pace, 1, 1);
    d.put(D.bend.s, R.lineD[Math.round(D.bend.s / R.step) % R.n], D.bend.v);
    p.model = d.car;
    p.bot = d;
    race.read(p);
    const said = [];
    let laps = 0;
    let wait = 0;
    for (let i = 0; i < 9000 && said[said.length - 1] !== 'again'; i += 1) {
      race.step(1 / 60);
      laps += race.events.filter((e) => e.kind === 'lap').length;
      race.events.length = 0;
      const w = D.frame(race, p);
      if (w) {
        said.push(w);
      }
      wait = w === 'go' ? race.clock - D.began : wait;
    }
    return {
      said: said.join(), time: D.time, ok: D.ok, laps, wait,
    };
  };
  const slow = [];
  const quick = [];
  for (const b of list) {
    slow.push(drive(new Drill(b), 0.8));
    quick.push(drive(new Drill(b), 0.97));
  }
  const all = [...slow, ...quick];
  const not = all.filter((q) => q.said !== 'go,done,again' || !q.ok || q.laps).length;
  const waits = all.map((q) => q.wait);
  check('from a run up of a couple of seconds', waits.every((t) => t > 1.2 && t < 4.5), `${Math.min(...waits).toFixed(1)} to ${Math.max(...waits).toFixed(1)} s`);
  check('each is begun, timed and gone back to, and none of it is a lap', !not, `${not} of ${all.length} not`);
  check('the quicker driver is quicker through every one, and nobody beats a perfect lap', list.every((b, i) => quick[i].time < slow[i].time && quick[i].time > b.ideal * 0.98), list.map((b, i) => `${(slow[i].time / b.ideal).toFixed(2)}/${(quick[i].time / b.ideal).toFixed(2)}`).join(' '));
  const medals = (L) => L.map((q, i) => reached(q.time, list[i].ideal));
  const some = (L, ok) => medals(L).filter(ok).length >= list.length * 0.8;
  check('and the medals are what those of a lap are: gold for the one, not for the other', some(quick, (n) => n === 3) && some(slow, (n) => n > 0) && medals(slow).every((n) => n < 3), `${medals(quick).join('')}, ${medals(slow).join('')}`);
  p.model = own;
  p.bot = null;
  const D = new Drill(list[0]);
  D.put(race, p);
  let w = '';
  for (let i = 0; i < 9000 && w !== 'lost'; i += 1) {
    race.step(1 / 60, {
      steer: 0, throttle: 0, brake: 1, clutch: 0, hand: 0,
    });
    race.events.length = 0;
    w = D.frame(race, p) || w;
  }
  check('a car that stops on the way is put back too, and nothing is counted', w === 'lost' && !D.ok);
}

async function plans() {
  if (MAP.real) {
    return;
  }
  const now = execFileSync(process.execPath, [fileURLToPath(new URL('./gt-plans.js', import.meta.url))], { maxBuffer: 1e7 }).toString();
  const was = await readFile(new URL('../src/game/gt/plans.js', import.meta.url), 'utf8');
  check('the drawings of the circuits are of the circuits', now.trim() === was.trim(), 'node scripts/gt-plans.js > src/game/gt/plans.js');
}

async function parked() {
  /* a car that has stopped, on the grid and out on the road, is driven
   * round: nobody sits behind it and nobody goes into it at speed. Out on
   * the road they come at it at fifty metres a second in a bunch, and one
   * run into from behind as it slows may be pushed on: a knock, no more */
  const R = ring();
  for (const [name, slot, at] of [['on the grid', 2, 0], ['on the grid further back', 6, 0], ['out on the road', 9, R.length * 0.26]]) {
    const race = new Race({ laps: 9, level: 6, bots: 11, seed: 3, player: { car: 'shiden', slot } });
    const p = race.player;
    let hard = 0;
    let through = 0;
    let put = at === 0;
    while (race.t < 66) {
      race.step(1 / 60);
      for (const c of race.cars) {
        const x = c.x - p.x;
        const z = c.z - p.z;
        if (put && c !== p && Math.abs(x * p.hx + z * p.hz) < 3.2 && Math.abs(z * p.hx - x * p.hz) < 1.3) {
          through += 1;
        }
      }
      if (!put && race.t > 7) {
        put = true;
        race.placeCar(p, at, R.lineD[Math.round(at / R.step)], 0);
      }
      for (const e of race.events) {
        if (e.kind === 'hit' && e.other && (e.car === p || e.other === p)) {
          hard = Math.max(hard, e.hard);
        }
      }
      race.events.length = 0;
    }
    const waiting = race.cars.filter((c) => c !== p && c.speed < 3 && Math.abs(c.s - p.s) < 40).length;
    check(`nobody is timed behind it who is in front, ${name}`, race.cars.every((c) => c === p || (race.gapOf(p, c) < 0) === (c.dist > p.dist)) && race.gapOf(p, race.order[0]) < -30, `${race.gapOf(p, race.order[0]).toFixed(1)} s to the first`);
    check(`and nobody goes through it, ${name}`, through === 0, `${through} did`);
    check(`a car stopped ${name} is driven round`, hard < (at ? 18 : 8) && waiting === 0, `hardest touch ${hard.toFixed(1)} m/s, ${waiting} waiting behind it`);
  }
}

/* A rolling start: straight road for all of it, two rows that keep their
 * places at one pace, nobody touched, and a first bend no worse than from the
 * lights. */
function rolls() {
  const go = (rolling, seed) => {
    const race = new Race({ laps: 3, level: 3, bots: 11, seed, rolling, player: { car: 'shiden', slot: 11 } });
    let early = 0;
    let hard = 0;
    let apart = 0;
    let at = null;
    while (race.clock < 40) {
      race.step(1 / 60, { throttle: 0.55, brake: 0, steer: 0, clutch: 0, hand: 0, shift: 0 });
      const held = race.phase === 'grid';
      if (held) {
        apart = Math.max(apart, ...race.cars.map((c) => Math.abs(c.d - c.col)), ...race.cars.map((c) => (rolling ? Math.abs(c.speed - ROLL) / 4 : 0)));
      } else if (!at) {
        at = { v: Math.min(...race.cars.map((c) => c.speed)), first: Math.max(...race.cars.map((c) => c.dist)), gap: Math.max(...race.cars.map((c) => c.dist)) - Math.min(...race.cars.map((c) => c.dist)) };
        race.cars.splice(race.cars.indexOf(race.player), 1);
        race.order = null;
        race.player = null;
        race.rank();
      }
      for (const e of race.events) {
        early += e.kind === 'hit' && held ? 1 : 0;
        hard += e.kind === 'hit' && !held && e.hard > 4 ? 1 : 0;
      }
      race.events.length = 0;
    }
    return { early, hard, apart, at };
  };
  const all = [3, 4, 5, 6].map((seed) => go(true, seed));
  const stood = [3, 4, 5, 6].map((seed) => go(false, seed));
  const worst = Math.max(...all.map((q) => q.apart));
  check('a rolling start keeps its two rows and its pace', worst < 0.3 && all.every((q) => !q.early && Math.abs(q.at.v - ROLL) < 1 && q.at.first < -4 && q.at.first > -25 && Math.abs(q.at.gap - 11 * GRID_GAP) < 2), `${worst.toFixed(2)} out at the most, the first ${(-all[0].at.first).toFixed(0)} m from the line at GO`);
  const knocks = (list) => list.reduce((n, q) => n + q.hard, 0);
  check('and the first bends after it are no worse than after the lights', knocks(all) <= knocks(stood) + 1, `${knocks(all)} hard knocks in four races, ${knocks(stood)} from the lights`);
}

/* Match me, while the race is on: a driver much too quick for the rivals picked,
 * or much too slow, has somebody to race before the end of a long one; and
 * without it the rivals are who they were. */
async function settle() {
  /* (a lap of the long ones is minutes) */
  const laps = ring().length > 9000 ? 4 : 7;
  const run = (pace, level, match) => {
    const race = new Race({ laps, level, bots: 11, seed: 11, goIn: 0.1, match, player: { car: 'shiden', slot: 8 } });
    const c = race.player;
    const d = new Driver(c.spec, { ...DRIVERS[1], name: 'x' }, pace, 5);
    d.put(c.s, c.d, c.speed);
    c.model = d.car;
    c.bot = d;
    const was = race.cars.filter((q) => q !== c).map((q) => q.bot.pace);
    let alone = 0;
    let of = 0;
    while (!c.done && race.clock < 3600) {
      race.step(1 / 60);
      race.events.length = 0;
      if (c.lap === laps) {
        of += 1;
        alone += Math.min(...race.cars.map((q) => (q === c ? 1e9 : Math.abs(q.dist - c.dist)))) / Math.max(20, c.speed);
      }
    }
    const now = race.cars.filter((q) => q !== c).map((q) => q.bot.pace);
    return { by: race.settled, alone: alone / of, change: now.map((p, i) => p - was[i]), pace: d.pace };
  };
  const say = (q) => `${(q.by * 100).toFixed(1)} in a hundred of a lap, the nearest ${q.alone.toFixed(1)} s off on the last lap`;
  const quick = run(0.93, 3, true);
  const left = run(0.93, 3, false);
  check('a driver too quick for them has somebody to race by the end', quick.by < -0.02 && quick.change.every((p) => p > 0) && quick.alone < Math.max(1.5, left.alone * 0.35), `${say(quick)}; and rivals who stay as they are: ${say(left)}`);
  check('who are the same all race without Match me', left.by === 0 && left.change.every((p) => p === 0));
  const slow = run(0.7, 4, true);
  check('and rivals too quick for the driver ease off', slow.by > 0.01 && slow.change.every((p) => p < 0), say(slow));
  check('and the driver is never made quicker or slower themselves', quick.pace === 0.93 && slow.pace === 0.7);
  check('a step of rivals that has come round is known for the step it is', LEVELS.every((l, i) => stepAt(i, 0) === i && (!i || stepAt(i - 1, l.mid / LEVELS[i - 1].mid - 1) === i)));
}

/* Driven into, a rival has it in mind for a while, after their own nature; and
 * it is whoever did the driving into that is minded. */
async function sore() {
  const R = ring();
  const s0 = Math.floor(R.startS + 60);
  const met = (name, ahead, mine, theirs) => {
    const race = new Race({ laps: 9, level: 4, bots: 11, seed: 5, goIn: 0.1, player: { car: 'shiden', slot: 11 } });
    while (race.phase !== 'race') {
      race.step(1 / 60);
    }
    const o = race.cars.find((c) => c.name === name);
    race.cars.forEach((c) => {
      c.on = c === o || c === race.player;
    });
    const p = race.player;
    race.placeCar(p, s0, 0, mine);
    race.placeCar(o, s0 + ahead, 0, theirs);
    for (let i = 0; i < 50 && !o.bot.sore && p.hits + o.hits === 0; i += 1) {
      race.step(1 / 60, {
        steer: 0, throttle: mine > theirs ? 1 : 0, brake: mine > theirs ? 0 : 1, clutch: 0, hand: 0, shift: 0,
      });
    }
    return { race, o, sore: o.bot.sore, hits: p.hits + o.hits };
  };
  const bold = met('Kestrel', 6.5, 36, 24);
  const mild = met('Finch', 6.5, 36, 24);
  const them = met('Kestrel', -6.5, 24, 36);
  check('a rival driven into minds it, and one that did the driving into does not', bold.sore > 50 && mild.sore > 50 && them.hits > 0 && them.sore === 0, [bold, mild, them].map((q) => `${q.hits} hits, ${q.sore.toFixed(0)} s`).join('; '));
  check('the bold are out for it and the others are not', bold.o.bot.bold && !mild.o.bot.bold && bold.o.stirred > bold.race.clock + 50 && mild.o.stirred < 0 && /no door/.test(soreOf(bold.o)) && /go by/.test(soreOf(mild.o)));
  const { bot } = bold.o;
  bot.sore = 0.01;
  bold.race.step(1 / 20);
  check('and it is over in the end', bot.sore === 0);
  /* the filmed races and a watched one have nobody driving: the first knock
   * in one of those stopped it dead */
  const none = new Race({ laps: 1, level: 3, bots: 3, seed: 2, goIn: 0.1 });
  while (none.phase !== 'race') {
    none.step(1 / 60);
  }
  none.cross(none.cars[0], none.cars[1], 9);
  none.cross(none.cars[0], null, 9);
  check('with nobody driving, nobody minds', !none.player && none.cars.every((c) => !c.bot.sore));
}

/* The light panels before the bends: beside the road and not on it, one to a
 * stretch, and lit for what has happened after them and for nothing else. */
async function lit() {
  const { Panels, SHOWS } = await import('../src/maps/gtring/panels.js');
  const R = ring();
  const { panels } = buildLayout().B;
  const near = {};
  const over = panels.filter((p) => nearest(p.x, p.z, -1, near) && Math.abs(near.d) < R.edge[near.d < 0 ? 0 : 1][near.i] + 0.2);
  const gaps = panels.map((p, k) => (panels[(k + 1) % panels.length].s - p.s + R.length) % R.length);
  check('light panels stand before the bends, off the road, one to a stretch', panels.length >= 5 && !over.length && Math.min(...gaps) > 120, `${panels.length} for ${R.corners.length} bends`);
  const race = new Race({ laps: 9, level: 2, bots: 3, seed: 5, goIn: 0.1, player: { car: 'shiden', slot: 3 } });
  const list = [];
  const quiet = [race.troubles(list).length, race.panelFor(100, [], '', null)];
  while (race.phase !== 'race' || race.clock < 9) {
    race.step(1 / 60);
  }
  const o = race.cars.find((c) => c.bot);
  race.cars.forEach((c) => {
    c.on = c === o || c === race.player;
  });
  race.placeCar(o, 700, 0, 0);
  race.placeCar(race.player, 200, 0, 30);
  o.on = true;
  o.free = 0;
  const first = race.troubles(list).length;
  race.clock += 1.6;
  o.speed = 0;
  const then = race.troubles(list).slice();
  const at = (s, flag, was = null, phase = 0.1) => {
    race.clock = Math.ceil(race.clock / 0.8) * 0.8 + phase;
    return race.panelFor((s + R.length) % R.length, then, flag, was === null ? null : race.clock - was);
  };
  check('a car that has stopped is yellow on the ones before it, on and off, and nowhere else', first === 0 && then.length === 1 && at(500, '') === 'yellow' && at(500, '', null, 0.6) === 'off' && at(300, '') === 'off' && at(720, '') === 'off', `${quiet[0]} ${first} ${then.map((v) => v.toFixed(0))}`);
  then.length = 0;
  check('and green for a moment when it is over, and at the off', at(500, '', 2) === 'green' && at(500, '', 6) === 'off' && quiet[0] === 0 && quiet[1] === 'green');
  check('blue is for who is to let somebody by, on the ones they come to', at(300, 'blue') === 'blue' && at(700, 'blue') === 'off' && at(100, 'blue') === 'off');
  const sent = [];
  const P = new Panels([{}, {}], [0, 4], { setXYZ: (i, r) => sent.push([i, r]) });
  P.show(1, 'yellow');
  P.show(1, 'yellow');
  const once = sent.length;
  P.dusk(1);
  P.show(1, 'yellow');
  check('a colour is sent when it changes and not again, and is a lamp in the dark', once === 4 && sent[0][0] === 4 && P.now.join() === 'off,yellow' && sent[sent.length - 1][1] > SHOWS.yellow[0] * 3);
}

/* The mirror: a rival on the brakes with somebody coming up on it who will not
 * stop in time lets off for them, no further than its bend holds, and brakes
 * as ever when nobody is there. */
function mirror() {
  const R = ring();
  const go = (gap) => {
    const race = new Race({ laps: 9, level: 1, bots: 11, seed: 5, goIn: 0.1, player: { car: 'shiden', slot: 11 } });
    while (race.phase !== 'race') {
      race.step(1 / 60);
    }
    const o = race.cars.find((c) => c.bot);
    const p = race.player;
    race.cars.forEach((c) => {
      c.on = c === o || c === p;
    });
    const V = o.bot.speeds.v;
    /* the bend that asks for the most */
    let i = 0;
    for (let k = 0, most = 0; k < R.n; k += 1) {
      const d = V[k] - V[(k + Math.round(40 / R.step)) % R.n];
      if (d > most) {
        most = d;
        i = k;
      }
    }
    const e = Math.sqrt(o.bot.edge);
    const s0 = (R.s ? R.s[i] : i * R.step) - 12;
    const s = ((s0 % race.L) + race.L) % race.L;
    race.placeCar(o, s, R.lineD[i], V[i] * e);
    race.placeCar(p, (s - gap + race.L) % race.L, R.lineD[i], V[i] * e + 4);
    const v = [];
    let eased = 0;
    let past = 0;
    for (let k = 0; k < 45; k += 1) {
      race.step(1 / 60, {
        steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0, shift: 0,
      });
      if (p.hits + o.hits) {
        break;
      }
      eased += o.bot.near > 0 ? 1 : 0;
      past = Math.max(past, o.speed - V[o.at.i]);
      v.push(o.speed);
    }
    return { v, eased, past };
  };
  const alone = go(200);
  const seen = go(11);
  /* (sampled where the two are furthest apart: alone it is done braking
   * sooner, and comes back to the same speed) */
  const more = Math.max(...seen.v.map((v, k) => v - alone.v[k]));
  check('a rival about to be run into on the brakes lets off a little', alone.eased === 0 && seen.eased > 5 && more > 0.3 && more < 6, `${more.toFixed(1)} m/s`);
  check('and no more than its bend holds', seen.past < Math.max(1.5, alone.past + 1.5), `${seen.past.toFixed(1)}, ${alone.past.toFixed(1)}`);
}

/* Somebody in the wrong place altogether, as anybody is who has just spun:
 * standing across the road, and then coming back along it the wrong way at
 * sixty odd km/h on everybody's own line. The rivals took the one for as wide
 * as a car that points down the road, and the other for somebody driving off
 * at that speed, and were into both of them flat out, more than once a race. */
async function astray() {
  const R = ring();
  const seen = { across: [], back: [] };
  let through = 0;
  const seeds = [1, 2, 3, 4, 5, 6];
  for (const kind of ['across', 'back']) {
    for (const seed of seeds) {
      const race = new Race({ laps: 9, level: 3, bots: 11, seed: seed * 37, goIn: 0.3, player: { car: 'shiden', slot: 4 } });
      const p = race.player;
      const m = p.model;
      const input = { steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0, shift: 0 };
      m.auto = true;
      Object.assign(m.aids, AIDS[0]);
      const last = new Map();
      const by = new Set();
      let put = false;
      while (race.t < (kind === 'across' ? 100 : 62)) {
        if (!put && race.t > 12) {
          put = true;
          const s = (p.s + 300 + seed * 170) % R.length;
          const k = Math.floor(s / R.step) % R.n;
          race.placeCar(p, s, kind === 'back' ? R.lineD[k] : 0, 0);
          m.reset({
            x: m.x, z: m.z, hx: kind === 'back' ? -R.hx[k] : -R.hz[k], hz: kind === 'back' ? -R.hz[k] : R.hx[k], speed: kind === 'back' ? 15 : 0,
          });
        }
        /* it follows the road at a car's pace, on the line, whichever way */
        const way = put && kind === 'back' ? -1 : 1;
        const j = (p.at.i + way * Math.round(Math.max(8, m.speed * 0.6) / R.step) + R.n) % R.n;
        const x = R.x[j] - R.hz[j] * R.lineD[j] - m.x;
        const z = R.z[j] + R.hx[j] * R.lineD[j] - m.z;
        input.steer = Math.max(-1, Math.min(1, ((z * m.hx - x * m.hz) / Math.sqrt(x * x + z * z)) * 3));
        const stand = put && kind === 'across';
        input.throttle = !stand && m.speed < (put ? 18 : 30) ? 0.7 : 0;
        input.brake = stand ? 1 : 0;
        race.step(1 / 60, input);
        for (const e of race.events) {
          if (put && e.kind === 'hit' && e.other && (e.car === p || e.other === p)) {
            const o = e.car === p ? e.other : e.car;
            if (e.hard > 9 && race.t - (last.get(o) || -9) > 1.2) {
              seen[kind].push(e.hard);
              last.set(o, race.t);
            }
          }
        }
        race.events.length = 0;
        if (put) {
          for (const c of race.cars) {
            const g = c.s - p.s - Math.round((c.s - p.s) / R.length) * R.length;
            if (c !== p && g > 6 && g < 200) {
              by.add(c);
            }
          }
        }
      }
      through += kind === 'across' && by.size < 9 ? 1 : 0;
    }
  }
  const told = (a) => `${a.length} hard knocks in ${seeds.length} races, ${a.map((h) => h.toFixed(0)).join(' ')} m/s`;
  check('a car standing across the road is not driven into at speed', seen.across.length <= 2, told(seen.across));
  check('and they all get by it', through === 0, `not in ${through} of them`);
  check('somebody coming the wrong way is given a side of the road', seen.back.length <= 9, told(seen.back));
}

/* A driver under pressure asks too much of the brakes now and then: the front
 * wheels stop, the car runs on past where it meant to turn, and there is a
 * place for whoever was behind. A slip, and not an accident. */
async function locks() {
  const R = ring();
  const seen = [];
  let left = 0;
  for (const seed of [1, 2, 3]) {
    const race = new Race({ laps: 9, level: 4, bots: 11, seed, player: { car: 'shiden', slot: 11 } });
    race.player.on = false;
    const now = new Map();
    while (race.t < 260) {
      race.step(1 / 60);
      race.events.length = 0;
      for (const c of race.cars) {
        if (!c.bot) {
          continue;
        }
        if (c.bot.lock > 0 && !now.has(c)) {
          now.set(c, { t: race.t, front: 1, wide: 0, out: -99 });
        }
        const e = now.get(c);
        if (e) {
          const [a, b] = c.model.wheels;
          e.front = Math.min(e.front, (Math.min(a.omega, b.omega) * c.spec.tyreR) / Math.max(5, c.speed));
          e.wide = Math.max(e.wide, Math.abs(c.d - R.lineD[c.at.i]));
          e.out = Math.max(e.out, Math.abs(c.d) - R.half[c.at.i]);
          if (race.t > e.t + 4) {
            /* (one that has done it again since is in the middle of it) */
            left += c.model.aids.abs === 1 || c.bot.lock > 0 ? 0 : 1;
            seen.push(e);
            now.delete(c);
          }
        }
      }
    }
  }
  const off = seen.filter((e) => e.out > 4).length;
  check('now and then one under pressure locks up, and not in every bend', seen.length >= 1 && seen.length < 60, `${seen.length} in three races of four minutes and a bit`);
  check('and its front wheels do stop, and are its own again after', seen.every((e) => e.front < 0.35) && left === 0, `${seen.map((e) => e.front.toFixed(2)).join(' ')}; ${left} still without their help`);
  check('it runs wide, and hardly ever off', off <= Math.ceil(seen.length * 0.25), `${seen.map((e) => e.wide.toFixed(1)).join(' ')} m from the line; ${off} well off the road`);
}

async function duel() {
  /* a first race, from where the garage puts you on the grid */
  const places = [];
  /* (twice as many as it was: two of them were as often luck as not) */
  for (const seed of MAP.real ? [4, 9, 12, 17] : [4, 9, 12, 17, 20, 24, 13, 21]) {
    const o = person({
      help: 0, who: 'keys', car: GT3_ORDER[seed % 4], practice: false, bots: 11, level: 1, laps: RACE, seed,
    });
    places.push(o.place);
    check(`a race against the Club finishes`, o.laps.length === RACE && o.race.player.done, `P${o.place} of 12, ${told(o)}`);
  }
  check('and somebody with the hang of it is near the front, not alone there', places.every((p) => p <= 7), `P${places.join(', P')}`);
}

/* A first race, by people who cannot drive: all the help and the slowest of
 * the rivals, which is what the garage opens on. Holding the go key and nothing else used to
 * win it on the long circuits. */
async function first() {
  /* off the lights with the throttle flat and the car aimed at the line on two
   * keys, a quarter of a second late, as somebody new does: to and fro at full
   * lock it stayed at 22 km/h for as long as they did that. With no help at
   * all it may slide and touch somebody on the way, which is what that
   * setting is, so there it is asked whether it gets up to speed and not when. */
  {
    const taps = [0, 1, 2, MANUAL].map((help) => [12, 15, 18].map((late) => {
      const race = new Race({ laps: 2, bots: 11, level: 0, seed: 3, goIn: 0.3, player: { car: 'shiden', slot: 7 } });
      const c = race.player;
      const m = c.model;
      const h = new Hands();
      const W = new Wheel();
      Object.assign(m.aids, AIDS[help]);
      c.easy = help === 0;
      c.tyres.steady = c.easy;
      m.auto = true;
      h.first = false;
      const R = ring();
      const seen = [];
      let top = 0;
      while (race.clock < (help === MANUAL ? 14 : 8)) {
        const j = (c.at.i + Math.round(Math.max(9, m.speed * 0.8) / R.step)) % R.n;
        const x = R.x[j] - R.hz[j] * R.lineD[j] - m.x;
        const z = R.z[j] + R.hx[j] * R.lineD[j] - m.z;
        seen.push(Math.atan2(z * m.hx - x * m.hz, x * m.hx + z * m.hz) - m.yawRate * 0.12);
        const a = seen[Math.max(0, seen.length - late)];
        const keys = race.phase === 'race' ? ['KeyW', ...(Math.abs(a) > 0.02 ? [a > 0 ? 'KeyD' : 'KeyA'] : [])] : [];
        const I = h.read(1 / 60, new Set(keys), null, true, m.speed);
        W.hold('keys', help, I, m, c, R, 1 / 60);
        race.step(1 / 60, I);
        race.events.length = 0;
        top = Math.max(top, m.speed);
      }
      return (help === MANUAL ? top : m.speed) * 3.6;
    }));
    check('somebody a little late on two keys gets away from the start', taps.slice(0, 3).flat().every((v) => v > 75) && taps[3].every((v) => v > 100), taps.map((t) => t.map((v) => v.toFixed(0)).join(' ')).join(', '));
  }
  const seeds = LONG > 5 ? [4] : [4, 9];
  const go = (o) => seeds.map((seed) => person({
    help: 0, who: 'keys', car: GT3_ORDER[seed % 4], practice: false, bots: 11, level: 0, laps: RACE, seed, ...o,
  }));
  const say = (l) => l.map((o) => `P${o.place}, ${told(o)}`).join('; ');
  const idle = go({ asleep: true });
  check('the go key held and nothing else gets home', idle.every((o) => o.race.player.done), say(idle));
  /* the twenty kilometres are one lap, and the field is well strung out */
  check('and is nowhere near winning', idle.every((o) => o.place >= (LONG > 5 ? 4 : 6)), idle.map((o) => `P${o.place}`).join(', '));
  const some = go({ first: true });
  check('somebody on their first go gets home, and without a wall every lap', some.every((o) => o.race.player.done && o.walls <= RACE * Math.max(1, Math.ceil(LONG))), say(some));
  if (LONG < 5) {
    check('and does not win either, or come last', some.every((o) => o.place > 2 && o.place < 12), some.map((o) => `P${o.place}`).join(', '));
  }
  /* nose first at the wall with the go key held, in five places: some slide
   * along it and go on, and whoever does not is found */
  const R = ring();
  const backs = [];
  let left = 0;
  for (const u of [0.08, 0.25, 0.4, 0.6, 0.8]) {
    const race = new Race({ laps: 2, practice: true, bots: 0, level: 0, seed: 4, player: { car: 'shiden' } });
    const m = race.player.model;
    const lost = new Nowhere();
    const I = {
      throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    m.auto = true;
    const i = Math.round((R.length * u) / R.step) % R.n;
    race.player.ground.forget();
    m.reset({
      x: R.x[i], z: R.z[i], hx: -R.hz[i], hz: R.hx[i], speed: 0,
    });
    let back = 0;
    /* (one still slow at the end is watched on: it may be only turning about
     * in the gravel, and that is no wall) */
    for (let f = 0; f < 60 * (m.speed < 1.5 ? 34 : 25) && !back; f += 1) {
      race.step(1 / 60, I);
      back = lost.step(I, m, 1 / 60) ? f / 60 : 0;
    }
    if (back) {
      backs.push(back);
    } else if (m.speed < 1.5) {
      left += 1;
    }
  }
  check('stuck on a wall with the go key held, they are put back', backs.length > 0 && left === 0 && Math.min(...backs) > 5, `${backs.length} of five stuck, back after ${backs.map((t) => t.toFixed(1)).join(', ')} s`);
  const slow = new Nowhere();
  let early = false;
  for (let f = 0; f < 60 * 20; f += 1) {
    early = slow.step({ throttle: f % 200 ? 1 : 0 }, { gear: 1, speed: 0.4 }, 1 / 60) || slow.step({ throttle: 1 }, { gear: -1, speed: 0.4 }, 1 / 60) || early;
  }
  check('and nobody who is working their own way out is', !early);
}

/* ------------------------------------------------------------------ */
/* The other drivers                                                   */
/* ------------------------------------------------------------------ */

/* One step of rival, over a few races: the same seeds and the same names at
 * every step, so what is between two of them is the step and not the draw. */
async function bots(level, seeds = SEEDS) {
  let passes = 0;
  let walls = 0;
  let backs = 0;
  let home = 0;
  const spans = [];
  const laps = [];
  let best = Infinity;
  for (const seed of seeds) {
    const race = new Race({
      laps: RACE, level, bots: 11, seed: seed * 13, shuffle: seed * 3,
    });
    while (!race.finished() && race.t < 400 * LONG) {
      race.step(1 / 60);
      for (const e of race.events) {
        passes += e.kind === 'place' && race.clock > 20 && e.to < e.from ? 1 : 0;
        walls += e.kind === 'hit' && !e.other && e.hard > 4 ? 1 : 0;
        backs += e.kind === 'back' ? 1 : 0;
      }
      race.events.length = 0;
    }
    const done = race.cars.filter((c) => c.done).map((c) => c.time);
    home += done.length;
    spans.push(Math.max(...done) - Math.min(...done));
    for (const c of race.cars) {
      best = Math.min(best, c.best);
      /* (a lap of the longest is all there is of a race there) */
      laps.push(Number.isFinite(c.best) ? c.best : c.last);
    }
  }
  const n = seeds.length;
  const { name } = LEVELS[level];
  laps.sort((a, b) => a - b);
  check(`${name}: all eleven get home`, home === 11 * n, `${home} of ${11 * n}, ${backs} put back`);
  check(`${name}: they pass one another`, passes / n >= 3, `${two(passes / n)} a race after the first twenty seconds`);
  check(`${name}: and not into the walls`, walls <= 6 * n * Math.max(1, LONG / 2), `${walls} hard ones`);
  check(`${name}: the field is a race and not a queue of one`, spans.every((s) => s > 3 && s < 50 * Math.max(1, LONG / 2)), `${spans.map((s) => s.toFixed(1)).join(', ')} s from first to last`);
  return { best, mid: laps[laps.length >> 1] };
}
const SEEDS = [2, 3, 4, 5, 6, 7, 8, 9];
/* The quickest are the most alike, and one of their races has ten passes and
 * the next has none: twice as many of them are counted. (Over 32 at Golden
 * Ridge it is 5.2 a race; the eight above alone are 2.6 of it.) */
const MANY = [...SEEDS, 10, 11, 12, 13, 14, 15, 16, 17];

async function rivals() {
  const all = [];
  for (let l = 0; l < LEVELS.length; l += 1) {
    all.push(await bots(l, l === LEVELS.length - 1 ? MANY : SEEDS));
  }
  const mid = all.map((a) => a.mid);
  const best = all.map((a) => a.best);
  check('each level is quicker than the last', mid.every((b, i) => !i || b < mid[i - 1]), mid.map((b) => b.toFixed(1)).join(', '));
  /* Each step is as far from the last as every other. In a race a lap is half
   * the traffic it met, and the middle of six fields still wandered by half a
   * part in a hundred from one six to the next; so the driver in the middle
   * of each step's field does it alone, in each of the cars. */
  const alone = LEVELS.map((l) => {
    let sum = 0;
    for (const car of GT3_ORDER) {
      const race = new Race({
        laps: 9, level: 0, bots: 1, seed: 5, field: [{ car, k: 0 }],
      });
      const c = race.cars[0];
      c.bot.pace = paceFor(R0().id, l.mid);
      c.bot.who = DRIVERS[0];
      c.bot.swing = 0;
      while (!Number.isFinite(c.best) || c.lap < 3) {
        race.step(1 / 60);
        race.events.length = 0;
      }
      sum += c.best;
    }
    return sum / GT3_ORDER.length;
  });
  const gaps = alone.slice(1).map((b, i) => (alone[i] / b - 1) * 100);
  check('and by as much each time', Math.min(...gaps) >= 1 && Math.max(...gaps) <= 1.8, `${gaps.map((g) => g.toFixed(2)).join(', ')} in a hundred, for the middle of each field`);
  check('and the quickest is no quicker than the car', best.at(-1) > Math.min(...GT3_ORDER.map((id) => speedsFor(GT3_CARS[id], 1).time)) - 0.5, `${best.at(-1).toFixed(2)} s`);
}

/* A field of twelve is a race and not a crash: who touches whom, how hard, and
 * whether a quick driver at the back of it gets to the front all the same. */
async function pack() {
  const hits = [];
  let hardest = 0;
  let passes = 0;
  for (const level of [1, 4, 8]) {
    for (const seed of LONG > 5 ? [4] : [4, 5]) {
      const race = new Race({
        laps: RACE, level, bots: 11, seed: seed * 7 + level, shuffle: seed * 3 + level,
      });
      let n = 0;
      while (!race.finished() && race.t < 400 * LONG) {
        race.step(1 / 60);
        for (const e of race.events) {
          if (e.kind === 'hit' && e.other && e.hard > 1.5) {
            n += 1;
            hardest = Math.max(hardest, e.hard);
          }
          passes += e.kind === 'place' && race.clock > 20 && e.to < e.from ? 1 : 0;
        }
        race.events.length = 0;
      }
      hits.push(n);
    }
  }
  const mean = hits.reduce((a, b) => a + b, 0) / hits.length;
  check('a race goes by with hardly a touch', mean < 5, `${hits.join(', ')} knocks over a metre and a half a second, ${mean.toFixed(1)} a race`);
  check('and none of them a crash', hardest < 9, `${hardest.toFixed(1)} m/s the hardest`);
  check('and they still pass one another', passes >= hits.length * 2, `${(passes / hits.length).toFixed(1)} a race after the first twenty seconds`);
  if (LONG > 5) {
    return;
  }
  /* somebody as good as the best of them, ninth on the Club's grid */
  const ends = [];
  for (const seed of [3, 8]) {
    const race = new Race({
      laps: 4, level: 1, bots: 11, seed,
    });
    const c = race.cars.find((q) => q.slot === 8);
    c.bot.pace = paceFor(R0().id, 1.01);
    c.pace = c.bot.pace;
    while (!c.done && race.t < 900) {
      race.step(1 / 60);
      race.events.length = 0;
    }
    ends.push(c.place);
  }
  check('a much quicker driver gets through them from ninth', ends.every((p) => p <= 3), `P${ends.join(', P')} after four laps`);
}
const R0 = () => ring();

/* The pedals and the back tyres, by themselves on a flat road. */
function grip() {
  if (MAP.real) {
    return;
  }
  for (const id of GT3_ORDER) {
    const spec = GT3_CARS[id];
    const m = new CarModel(spec, { ground: flat });
    const I = {
      throttle: 0, brake: 1, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    m.reset({ speed: 78 });
    m.auto = true;
    const at = {};
    while (m.speed > 12) {
      m.step(CAR_STEP, I);
      for (const v of [250, 100]) {
        if (!at[v] && m.speed <= v / 3.6) {
          at[v] = -m.accX / 9.81;
        }
      }
    }
    /* What a GT3 car on slicks and iron discs is said to pull: two to two and
     * a half g from high speed with the wing on it, and one and a half to one
     * point seven once it is slow and there is none (the owner's own brief).
     * The other end of it is measured: 200 to a stop in 68 to 95 m,
     * scripts/gt-bench.js. It was over three. */
    check(`${spec.name} brakes like one`, at[250] > 2 && at[250] < 2.5 && at[100] > 1.5 && at[100] < 1.7, `${two(at[250])} g at 250, ${two(at[100])} g at 100`);
    /* the front goes first, and with the ABS off it does go */
    m.reset({ speed: 40 });
    m.aids.abs = 0;
    let front = 0;
    let back = 0;
    for (let t = 0; t < 1; t += CAR_STEP) {
      m.step(CAR_STEP, I);
      front = front || (m.wheels[0].omega < 1 ? t : 0);
      back = back || (m.wheels[2].omega < 1 ? t : 0);
    }
    check('and with no ABS the front locks, and first', front > 0 && (!back || front < back), `front at ${two(front)} s, back ${back ? `at ${two(back)}` : 'never'}`);

    /* a bend at ninety, and then all the gas there is: what the car does
     * sideways, with each of the helps and with none */
    const thrown = (aids, g, v = 25) => {
      m.reset({ speed: v });
      Object.assign(m.aids, aids);
      I.brake = 0;
      let st = 0;
      for (let t = 0; t < 4; t += CAR_STEP) {
        st = Math.max(0, Math.min(1, st + (g * 9.81 - Math.abs(m.accY)) * 0.06 * CAR_STEP));
        I.steer = st;
        I.throttle = Math.max(0, Math.min(1, (v - m.speed) * 0.8 + 0.15));
        m.step(CAR_STEP, I);
      }
      I.throttle = 1;
      let most = 0;
      for (let t = 0; t < 3; t += CAR_STEP) {
        m.step(CAR_STEP, I);
        most = Math.max(most, m.speed > 4 ? Math.abs(m.slip) * (180 / Math.PI) : 0);
      }
      I.throttle = 0;
      I.brake = 1;
      return most;
    };
    const bare = { ...AIDS[MANUAL], steer: 0 };
    const weak = Math.max(thrown(bare, 1.25), thrown(bare, 1.4), thrown(bare, 1.25, 17));
    const strong = Math.max(thrown({ ...AIDS[2], steer: 0 }, 1.25), thrown({ ...AIDS[0], steer: 0 }, 1.25));
    const none = thrown({ ...bare, tc: 0 }, 1.25, 17);
    check('flat out in a bend, traction control holds it', weak < 20 && strong < 8 && strong < weak, `${weak.toFixed(0)} degrees with the car's own, ${strong.toFixed(0)} with more`);
    check('and without it, it goes round', none > 60, `${none.toFixed(0)} degrees`);
  }
}

/* The lights: a foot that was flat before they went out, one that was ready,
 * and one that waited for them. */
function start() {
  if (MAP.real) {
    return;
  }
  const away = (car, before, easy) => {
    const race = new Race({
      laps: 2, bots: 0, level: 0, seed: 3, player: { car, slot: 0 },
    });
    const c = race.player;
    const m = c.model;
    Object.assign(m.aids, AIDS[easy ? 0 : MANUAL]);
    c.easy = easy;
    c.tyres.steady = easy;
    const I = {
      throttle: before, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    while (race.phase === 'grid') {
      race.step(1 / 120, I);
    }
    const { x, z } = m;
    while (race.clock < 3) {
      I.throttle = race.clock > 0.2 ? 1 : before;
      race.step(1 / 120, I);
    }
    return Math.hypot(m.x - x, m.z - z);
  };
  for (const car of GT3_ORDER) {
    const flatOut = away(car, 1, false);
    const ready = away(car, 0.6, false);
    const waited = away(car, 0, false);
    const helped = away(car, 1, true);
    check(`${GT3_CARS[car].name}: flat before the lights go out is a bad start`, flatOut < ready - 6 && flatOut < waited - 4 && flatOut > 15, `${flatOut.toFixed(0)} m in three seconds, ${ready.toFixed(0)} off half a pedal, ${waited.toFixed(0)} for a key pressed when they went`);
    check('and not with Full help', helped > ready - 4, `${helped.toFixed(0)} m`);
  }
}

/* The steps of rival and of help, as lists: what was picked before there were
 * as many still means what it did, and a race says which to try next. */
function steps() {
  check('eight to ten steps of rival, by names of their own', LEVELS.length >= 8 && LEVELS.length <= 10 && new Set(LEVELS.map((l) => l.id)).size === LEVELS.length && new Set(LEVELS.map((l) => l.name)).size === LEVELS.length, LEVELS.map((l) => l.name).join(', '));
  const by = LEVELS.slice(1).map((l, i) => LEVELS[i].mid / l.mid - 1);
  check('as far apart as one another', Math.max(...by) - Math.min(...by) < 1e-9, `${(by[0] * 100).toFixed(1)} in a hundred of a lap`);
  check('and the four there were are four of them, in order', LEVELS_WERE.length === 4 && LEVELS_WERE.every((l, i) => LEVELS[l] && (!i || l > LEVELS_WERE[i - 1])));
  check('and the three helps are three of the four', HELP_WERE.join() === `0,2,${MANUAL}` && AIDS.length === MANUAL + 1 && FEET.length === AIDS.length && Object.values(LEAD).every((l) => l.length === AIDS.length && l.every((k, i) => !i || k <= l[i - 1])));
  const worst = Math.max(...LEVELS.map((l) => Math.abs(1 - paceFor('gtring', 1 + (l.lap - 1)) - (1 - paceFor('gtring', l.lap)))));
  check('a pace is a pace', worst === 0 && paceFor('gtring', 1) === 1 && paceFor('somewhere else', 1.1) < 1);
  check('winning is the next step up', stepFor(2, 100, 100) === 3 && stepFor(LEVELS.length - 1, 100, 100) === LEVELS.length - 1);
  check('winning by a mile is two, and by the length of a straight three', stepFor(2, 95, 100) === 4 && stepFor(2, 92, 100) === 5);
  check('a place in the middle is the right step', stepFor(3, 101.4, 100) === 3, String(stepFor(3, 101.4, 100)));
  {
    /* a lap no rival of the field does is the front of its grid and one they
     * all do is the back, and slower is never further up it */
    const laps = Array.from({ length: 40 }, (_, i) => 0.98 + i * 0.012);
    const at = LEVELS.map((_, l) => laps.map((x) => gridOf(l, 11, x)));
    check('a lap of your own puts you on the grid where it belongs', at.every((g) => g[0] === 0 && g[39] === 11 && g.every((v, i) => !i || v >= g[i - 1])), JSON.stringify(at.map((g) => [g[0], g[39]])));
    check('and the same lap is further up a slower field', laps.every((x, i) => at.every((g, l) => !l || g[i] >= at[l - 1][i])));
    check('a middling lap is the middle of the field it is middling in', [2, 4, 7].every((l) => Math.abs(gridOf(l, 11, LEVELS[l].mid * 1.013) - 5.5) <= 1), [2, 4, 7].map((l) => gridOf(l, 11, LEVELS[l].mid * 1.013)).join());
  }
  check('and being left behind is a step or two down, and never off the end', stepFor(5, 108, 100) === 3 && stepFor(0, 130, 100) === 0);
  /* the garage runs a race that nobody sees, to have the code quick by the
   * time the lights go out: no race may know of another */
  const alone = (beside) => {
    const r = new Race({ laps: 3, bots: 5, level: 5, seed: 4, goIn: 0.3 });
    const o = beside ? new Race({ laps: 3, bots: 11, level: 7, seed: 1, goIn: 0.3 }) : null;
    let h = 0;
    for (let k = 0; k < 60 * 14; k += 1) {
      r.step(1 / 60, null);
      if (o) {
        o.step(1 / 60, null);
      }
      for (const c of r.cars) {
        h = (Math.imul(h, 31) + Math.round(c.s * 1e6) + Math.round(c.d * 1e6)) | 0;
      }
    }
    return h;
  };
  check('a race with another beside it is the race it would have been', alone(false) === alone(true));
}

/* ------------------------------------------------------------------ */
/* The rules                                                           */
/* ------------------------------------------------------------------ */

/* A race where the cars are carried and not driven, so what the scoring
 * makes of where they are is all there is to it. */
function carried(o, n = 1) {
  const race = new Race({ level: 0, seed: 3, goIn: 6, ...o });
  const ids = [];
  for (let i = 0; i < n; i += 1) {
    ids.push(`g${i}`);
  }
  const p = {};
  const at = ids.map((id, i) => race.gridAt(i).s);
  const move = (speeds, dt = 1 / 30, sides = []) => {
    ids.forEach((id, i) => {
      at[i] += speeds[i] * dt;
      pointAt(at[i], sides[i] || 0, p);
      race.guest(id, {
        x: p.x, y: p.y, z: p.z, hx: p.hx, hz: p.hz, vx: p.hx * speeds[i], vz: p.hz * speeds[i], car: 'shiden', k: i, name: ids[i],
      });
    });
    race.step(dt);
    const ev = race.events.slice();
    race.events.length = 0;
    return ev;
  };
  return { race, at, move, ids };
}

async function rules() {
  check('a time reads as one', fmt(65.4321) === '1:05.432' && fmt(5.5).endsWith('5.500'), `${fmt(65.4321)}, ${fmt(5.5)}`);
  /* the lights */
  {
    const race = new Race({ laps: 1, bots: 2, seed: 8, player: { car: 'shiden', slot: 0 } });
    const c = race.player;
    const x = c.x;
    const lit = [];
    let go = 0;
    const I = {
      throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    Object.assign(c.model.aids, AIDS[0]);
    c.model.auto = true;
    let moved = 0;
    while (!go && race.t < 12) {
      race.step(1 / 60, I);
      for (const e of race.events) {
        if (e.kind === 'light') {
          lit.push(e.n);
        } else if (e.kind === 'go') {
          go = race.t;
        }
      }
      race.events.length = 0;
      moved = go ? moved : Math.max(moved, Math.abs(c.x - x));
    }
    check('five lights, one a second, then away', lit.join('') === '12345' && go > 5.4 && go < 6.9, `${lit.join(' ')}, out at ${go.toFixed(2)} s`);
    check('nobody creeps off the grid before it', moved < 0.05 && race.cars.every((q) => q.speed < 1.5), `${(moved * 100).toFixed(1)} cm`);
    for (let t = 0; t < 3; t += 1 / 60) {
      race.step(1 / 60, I);
    }
    check('and everybody goes when they are out', race.cars.every((q) => q.speed > 12), race.cars.map((q) => q.speed.toFixed(0)).join(', '));
  }
  /* the grid */
  {
    const race = new Race({ laps: 1, bots: 11, seed: 8, player: { car: 'okami', slot: 7 } });
    const cars = race.cars;
    let near = 99;
    for (const a of cars) {
      for (const b of cars) {
        near = a === b ? near : Math.min(near, Math.hypot(a.x - b.x, a.z - b.z));
      }
    }
    check('twelve on the grid with room between them, and you eighth', near > 6 && race.player.place === 8 && new Set(cars.map((c) => c.place)).size === 12, `${two(near)} m, P${race.player.place}`);
  }
  /* laps, places, gaps, and the end */
  {
    const { race, move } = carried({ laps: 2 }, 3);
    const laps = [];
    const done = [];
    let sectors = 0;
    let t = 0;
    while (race.phase === 'grid') {
      move([0, 0, 0]);
    }
    /* the second is quicker and starts behind; the third is lapped */
    while (!race.finished() && t < 400 * LONG) {
      for (const e of move([48, 50, 22])) {
        if (e.kind === 'lap') {
          laps.push([e.car.id, e.n, e.time, e.ok]);
        } else if (e.kind === 'finish') {
          done.push(e.car.id);
        } else if (e.kind === 'sector') {
          sectors += e.car.id === 'g1' ? 1 : 0;
        }
      }
      t += 1 / 30;
    }
    const L = race.L;
    const apart = race.gapOf(race.cars[0], race.cars[1]);
    check('the gap between two is when each went by', Math.abs(apart - (race.cars[1].time - race.cars[0].time)) < 1.2 * Math.max(1, LONG / 2) && apart < 0 && race.gapOf(race.cars[1], race.cars[0]) === -apart, `${two(apart)} s, home ${two(race.cars[1].time - race.cars[0].time)} apart`);
    check('and no car further up the order is shown as nearer', inOrder([-3.2, -0.4, -0.5, 0, 0.3, 0.2, 1], 3).join() === '-3.2,-0.5,-0.5,0,0.3,0.3,1' && inOrder([0, 0.2], 0).join() === '0,0.2' && signed(inOrder([0, 0], 1)[0], 1) === '-0.0');
    /* Full help's brake for the car in front: with it and not after it, and
     * never for one that is being gone by */
    const told = (gap, d, his, drift, own = 50) => {
      const I = { throttle: 1, brake: 0 };
      const me = { s: 5, d: 0, speed: own, vx: own, vz: 0, on: true };
      const it = { s: 5 + gap, d, speed: his[0], vx: his[0], vz: drift, on: true, model: { accX: his[1] } };
      mind(I, me, [me, it], 4000);
      return I.brake;
    };
    check('Full help brakes with the car in front, and not after it', told(14, 0, [48, -13], 0) > 0.55 && told(14, 0, [50, 0], 0) === 0 && told(40, 0, [48, -12], 0) === 0 && told(30, 0, [12, 0], 0) > 0.9);
    check('and not for one it is on the way by', told(9, 1.9, [46, -3], 1.5) === 0 && told(9, 3.2, [40, -12], 0) === 0 && told(9, 1.7, [44, -12], 4) === 0);
    const g1 = laps.filter((l) => l[0] === 'g1');
    check('a lap is the road\'s length at the car\'s speed', g1.length === 2 && g1.every((l) => Math.abs(l[2] - L / 50) < 0.05 && l[3]), g1.map((l) => l[2].toFixed(3)).join(', '));
    check('with two sector times in each', sectors === 4, `${sectors}`);
    check('the quicker car wins, and the lapped one finishes the lap it is on', done.join() === 'g1,g0,g2' && race.order.map((c) => c.finLap).join() === '2,2,1', `${done.join()}, laps ${race.order.map((c) => c.finLap).join()}`);
    check('the quickest lap is the quickest car\'s', race.fastest && race.fastest.car.id === 'g1');
    check('and the winner\'s time is two laps and a grid slot', Math.abs(race.winner.time - (2 * L + 14.4) / 50) < 0.1, race.winner.time.toFixed(2));
  }
  /* off the road */
  {
    const R = ring();
    const { race, move, at } = carried({ laps: 5 }, 2);
    while (race.phase === 'grid') {
      move([0, 0]);
    }
    const seen = { off: 0, warn: 0, penalty: 0, bad: 0, good: 0 };
    let from = -1;
    let offs = 0;
    for (let t = 0; t < 280 * LONG; t += 1 / 30) {
      /* off for a second three times on the second lap, and never slowing */
      const lap = race.cars[0].lap;
      const into = (at[0] - R.startS) % race.L;
      const out = lap === 2 && ((into > 300 && into < 350) || (into > 900 && into < 950) || (into > 2000 && into < 2050));
      for (const e of move([50, 46], 1 / 30, [out ? halfAt(at[0]) + 4.2 : 0, 0])) {
        if (e.car && e.car.id === 'g0') {
          if (e.kind === 'lap') {
            seen[e.ok ? 'good' : 'bad'] += 1;
            from = e.ok ? from : e.n;
          } else if (e.kind in seen) {
            seen[e.kind] += 1;
          }
        }
      }
      offs = seen.off;
      if (race.cars[0].done) {
        break;
      }
    }
    check('off with all four is seen, and that lap does not count', offs === 3 && seen.bad === 1 && from === 2, `${offs} off, lap ${from}`);
    check('three warnings are five seconds', seen.warn === 3 && seen.penalty === 1 && race.cars[0].penalty === 5, `${seen.warn} warnings, ${race.cars[0].penalty} s`);
    {
      /* put there by somebody else, and by nobody */
      const told = [true, false].map((shoved) => {
        const { race: r, move: go, at: where } = carried({ laps: 5 }, 2);
        while (r.phase === 'grid') {
          go([0, 0]);
        }
        let warned = 0;
        for (let t = 0; t < 14; t += 1 / 30) {
          const into = (where[0] - R.startS) % r.L;
          const out = into > 300 && into < 350;
          if (shoved && into > 270 && into < 300) {
            r.knock(r.cars[1], r.cars[0], 3);
          }
          warned += go([50, 46], 1 / 30, [out ? halfAt(where[0]) + 4.2 : 0, 0]).filter((e) => e.kind === 'warn' && e.car.id === 'g0').length;
        }
        return warned;
      });
      check('and nobody is warned for where they were pushed', told.join() === '0,1', told.join());
    }
    {
      /* whose good minutes come when: ten of them, a player in the middle, and
       * a second between each */
      const r = new Race({ laps: 3, bots: 10, level: 1, seed: 6, player: { car: 'shiden' } });
      r.phase = 'race';
      const me = r.player;
      const bots = r.cars.filter((c) => c.bot);
      const spread = (gap) => {
        me.speed = 40;
        me.dist = 4000;
        bots.forEach((c, i) => {
          c.dist = 4000 + (i < 5 ? 5 - i : 4 - i) * gap * 40;
        });
        r.rank();
        r.company();
        return bots.map((c) => c.bot.keep);
      };
      const apart = spread(1.5);
      const close = spread(0.1);
      const only = apart.map((k, i) => (i < 5 ? k <= 0 : k >= 0) && Math.abs(k) <= 1).every(Boolean);
      spread(1.5);
      r.cars[1].guest = true;
      r.company();
      const room = bots.map((c) => c.bot.keep);
      check('the rivals nearest to you wait for a fight, and the others and a room do not', only && apart[4] === -1 && apart[5] === 1 && apart[0] === 0 && apart[9] === 0 && close[4] === 0 && close[5] === 0 && room.every((k) => k === 0), apart.map((k) => k.toFixed(1)).join());
    }
    {
      const { remark } = await import('../src/game/gt/page.js');
      const race = (o) => remark({ ahead: false, gap: 4, hit: 0, passed: 0, offs: 0, up: 0, ...o }, 0);
      const each = [{ hit: 5 }, { gap: 0.4 }, { passed: 1 }, { gap: 20 }, {}, { ahead: true, hit: 5 }, { ahead: true, passed: 2 }, { ahead: true, gap: 0.4 }, { ahead: true, offs: 3 }, { ahead: true, up: 6 }, { ahead: true }, { ahead: true, gap: 20 }];
      check('what a rival says on the page of the race is of the race', new Set(each.map(race)).size === each.length && race({ gap: 0.4 }) === 'One more lap and I had you' && race({ ahead: true, gap: 0.4 }) === 'My mirrors were full of you');
    }
    check('a lap that did not count is nobody\'s best', race.cars[0].best >= race.L / 50 - 0.05 && seen.good === 4);
  }
  {
    /* five seconds on somebody three seconds ahead */
    const { race, move } = carried({ laps: 1 }, 2);
    while (race.phase === 'grid') {
      move([0, 0]);
    }
    race.cars[0].penalty = 5;
    let t = 0;
    const behind = MAP.real ? (50 * race.L) / (race.L + 170) : 48.5;
    while (!race.finished() && t < 100 * LONG) {
      move([50, behind]);
      t += 1 / 30;
    }
    race.rank();
    check('a penalty costs the place it should', race.order[0].id === 'g1' && race.winner.id === 'g0', race.order.map((c) => `${c.id} ${two(c.time + c.penalty)}`).join(', '));
  }
  {
    /* over the line and back over it, and over it again */
    const { race, move } = carried({ laps: 3 }, 1);
    while (race.phase === 'grid') {
      move([0]);
    }
    let laps = 0;
    for (const v of [30, -30, 30, -30, 30]) {
      for (let t = 0; t < 1.5; t += 1 / 30) {
        laps += move([v]).filter((e) => e.kind === 'lap').length;
      }
    }
    check('to and fro over the line is not a lap', laps === 0 && race.cars[0].lap === 1, `${laps} laps, on lap ${race.cars[0].lap}`);
  }
  {
    /* a page that stopped for a breath is not a lap short */
    const race = new Race({ practice: true, seed: 3, player: { car: 'raiko' } });
    let laps = 0;
    check('practice has no lights and no finish', race.phase === 'race' && !race.finished());
    for (let t = 0; t < 25; t += 0.25) {
      race.step(0.25, null);
      laps += race.events.filter((e) => e.kind === 'away').length;
      race.events.length = 0;
    }
    check('and a slow page still sees the line go by', laps === 1);
  }
}

/* ------------------------------------------------------------------ */
/* What counts                                                         */
/* ------------------------------------------------------------------ */

const FLAT = {
  throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
};

/* A driver at the wheel of the player's car. */
function atWheel(race, pace = 0.95) {
  const c = race.player;
  const D = new Driver(c.spec, { ...DRIVERS[0] }, pace, 5);
  D.put(c.s, c.d, 0);
  c.model = D.car;
  c.bot = D;
  return c;
}

async function counts() {
  /* R in practice: the run up to the line, and a lap that starts there */
  {
    const race = new Race({ practice: true, laps: 99, bots: 0, player: { car: 'shiden', slot: 0 } });
    const c = race.player;
    /* the third lap begun, and R in it */
    race.placeCar(c, race.R.startS - 20, 0, 60);
    c.dist = 2 * race.R.length - 20;
    c.lap = 2;
    let laps = [];
    const run = (secs) => {
      for (let t = 0; t < secs; t += 1 / 60) {
        race.step(1 / 60, FLAT);
        laps = laps.concat(race.events.filter((e) => e.kind === 'lap'));
        race.events.length = 0;
      }
    };
    run(1.5);
    const begun = c.lap === 3;
    laps.length = 0;
    race.outLap(c);
    const out = c.lap === 0 && !c.lapOk;
    /* when it goes over the line, by its own distance */
    let line = 0;
    let ok = false;
    for (let k = 0; k < 480; k += 1) {
      const was = c.dist;
      const then = race.clock;
      run(1 / 60);
      if (was < 0 && c.dist >= 0) {
        line = then + ((race.clock - then) * -was) / (c.dist - was);
        ok = c.lapOk;
      }
    }
    check('R in practice is an out lap, and the line it crosses is no lap', begun && out && laps.length === 0 && c.lap === 1, `${laps.map((e) => e.time.toFixed(2)).join() || 'none'}, on lap ${c.lap}`);
    check('and the clock of the lap starts at the line', ok && line > 0 && Math.abs(c.lapStart - line) < 0.02, `over it at ${line.toFixed(3)} s, and the lap's clock from ${c.lapStart.toFixed(3)}`);
  }
  /* the laps there are to beat, and the ones no car could have done */
  {
    const ideal = GT3_ORDER.map((id) => speedsFor(GT3_CARS[id], 1).time);
    const T = targetsFor(ideal[0]);
    check('three laps to beat, each quicker than the last, and all of them slower than perfect', T.length === 3 && T[0].t > T[1].t && T[1].t > T[2].t && T[2].t > ideal[0] * 1.03, `${T.map((q) => `${q.name} ${fmt(q.t, 1)}`).join(', ')} on ${fmt(ideal[0])}`);
    check('a lap is worth the ones it is as quick as', reached(T[0].t + 0.1, ideal[0]) === 0 && reached(T[0].t, ideal[0]) === 1 && reached(T[2].t, ideal[0]) === 3);
    check('and the least a lap can be is under perfect, and far over a reset', FLOOR < 1 && FLOOR > 0.9 && TARGETS.every((q) => q.share > 1));
  }
  /* a lap down is behind, whatever the clock says */
  {
    const { race, move } = carried({ laps: 2 }, 3);
    while (race.phase === 'grid') {
      move([0, 0, 0]);
    }
    for (let t = 0; t < 400 * LONG && !race.cars.some((c) => c.done); t += 1 / 30) {
      move([25, 60, 46]);
    }
    /* the winner is home: what the results are worked out from is this */
    const list = race.runHome();
    check('a lap down is behind one who did them all, though it was home sooner', list.map((c) => c.id).join() === 'g1,g2,g0' && list[2].time < list[1].time, list.map((c) => `${c.id} lap ${c.finLap} ${c.time.toFixed(1)}`).join(', '));
    const down = list[0].finLap - list[2].finLap;
    check('and the place of one who is lapped is the table\'s', list.every((c, i) => c.place === i + 1) && down === 1 && list[1].finLap === 2, `${down} lap down`);
  }
  /* a friend who drove about while the others were getting in, and then came to
   * the grid: they are where they stand, and not up the road by the time since */
  {
    const { race, move, at } = carried({ laps: 1 }, 2);
    const slot = at[0];
    at[0] += 650;
    for (let i = 0; i < 60; i += 1) {
      move([20, 0]);
    }
    at[0] = slot;
    while (race.phase === 'grid') {
      move([0, 0]);
    }
    for (let i = 0; i < 90; i += 1) {
      move([40, 40]);
    }
    const [a, b] = ['g0', 'g1'].map((id) => race.cars.find((c) => c.id === id));
    const gap = race.gapOf(b, a);
    check('the gap to a friend who drove about before the race is the one there is on the road', Math.abs(gap) < 1, `${gap.toFixed(2)} s, ${(a.dist - b.dist).toFixed(0)} m`);
    /* and word of the flag from their page, here before they are seen over it */
    for (let i = 0; i < 30 * 600 * LONG && a.dist < race.L - 30; i += 1) {
      move([55, 40]);
    }
    const t = race.clock + 0.5;
    race.told('g0', 1, t, 0);
    check('and their last lap has a time, though they were told home before they were seen there', a.done && Math.abs(a.best - (t - a.lapStart)) < 1e-6 && race.fastest && race.fastest.car === a, `${a.best.toFixed(2)} s`);
  }
  /* nobody touches before GO */
  {
    const race = new Race({ laps: 1, bots: 0, seed: 3, goIn: 3, player: { car: 'shiden', slot: 4 }, you: 7 });
    const c = race.player;
    const at = { hx: c.hx, hz: c.hz };
    const q = {
      x: c.x + at.hx * 1.5, y: c.y, z: c.z + at.hz * 1.5, hx: at.hz, hz: -at.hx, vx: 0, vz: 0, car: 'okami', k: 3, name: 'late',
    };
    let hits = 0;
    let turned = 0;
    let far = 0;
    const [x, z] = [c.x, c.z];
    while (race.phase === 'grid' || race.clock < 0.4) {
      race.guest(9, q);
      const held = race.phase === 'grid';
      race.step(1 / 60, FLAT);
      hits += race.events.filter((e) => e.kind === 'hit').length;
      race.events.length = 0;
      turned = Math.max(turned, 1 - (c.hx * at.hx + c.hz * at.hz));
      far = held ? Math.max(far, Math.hypot(c.x - x, c.z - z)) : far;
    }
    check('a friend stood across your nose turns nobody round before the lights go out', hits === 0 && turned < 1e-4 && far < 0.05 && Math.hypot(q.x - x, q.z - z) < 3, `${hits} contacts, moved ${(far * 100).toFixed(1)} cm`);
  }
  /* put back with a pack behind */
  {
    const race = new Race({ laps: 3, bots: 7, seed: 4, level: 3, player: { car: 'shiden', slot: 0 } });
    const c = atWheel(race, 0.5);
    let hits = 0;
    let put = 0;
    const run = (secs) => {
      for (let t = 0; t < secs; t += 1 / 60) {
        race.step(1 / 60, null);
        hits += race.events.filter((e) => e.kind === 'hit' && e.other && (e.car === c || e.other === c)).length;
        race.events.length = 0;
      }
    };
    run(14);
    /* the next of them is twenty metres off when it is put down */
    const next = race.cars.filter((o) => o !== c).map((o) => ((o.s - c.s) % race.L + race.L) % race.L).sort((a, b) => a - b)[0];
    for (const o of race.cars) {
      if (o !== c) {
        put += 1;
        o.bot.put(c.s - 14 - put * 9, (put % 2 ? 1 : -1) * 0.8, 58);
        race.lapOf(o, 0);
      }
    }
    race.bringBack(c);
    hits = 0;
    const free = c.free;
    run(2.6);
    const [least, fine] = [hits, c.model.speed];
    check('put back in front of seven cars, none of them runs into you', free > 2 && least === 0 && put === 7, `${least} contacts, ${two(fine)} m/s, ${two(next)} m before`);
    run(12);
    check('and a moment after you are a car again', c.free <= 0 && c.backs === 1, `${two(c.free)}`);
    /* another's page hears it by the count */
    const B = new Race({ laps: 1, bots: 0, seed: 1, goIn: 0.1, player: { car: 'okami', slot: 0 } });
    const q = {
      x: c.x, y: c.y, z: c.z, hx: c.hx, hz: c.hz, vx: 0, vz: 0, car: 'shiden', k: 0, name: 'a', back: 0,
    };
    B.guest('a', q);
    for (let t = 0; t < 1; t += 1 / 60) {
      B.step(1 / 60, null);
    }
    q.back = 1;
    B.guest('a', q);
    check('a friend put back is the same on your page', B.cars.find((o) => o.id === 'a').free > 2);
  }
  /* flags */
  {
    const race = new Race({ laps: 5, bots: 0, seed: 4, player: { car: 'shiden', slot: 0 }, goIn: 0.1 });
    const c = atWheel(race, 0.8);
    const p = {};
    const at = (id, s, v, down) => {
      pointAt(s, 0.5, p);
      race.guest(id, {
        x: p.x, y: p.y, z: p.z, hx: p.hx, hz: p.hz, vx: p.hx * v, vz: p.hz * v, car: 'okami', k: 1, name: id,
      });
      const o = race.cars.find((q) => q.id === id);
      race.lapOf(o, 0);
      o.speed = v;
      if (down) {
        o.dist = c.dist + down;
      }
      return o;
    };
    for (let t = 0; t < 12; t += 1 / 60) {
      race.step(1 / 60, null);
    }
    race.events.length = 0;
    const none = race.flagFor(c);
    const o = at('x', c.s + 60, 0);
    const slow = race.flagFor(c);
    race.clock += 1.5;
    const yellow = race.flagFor(c);
    at('x', c.s + 60, 55);
    const quick = race.flagFor(c);
    at('x', c.s - 30, c.speed + 4, race.L - 30);
    const blue = race.flagFor(c);
    /* everybody else is home, and rolls round and round behind somebody slow:
     * they were all waved by, and sixteen laps up in a race of three */
    race.lapOf(c, 0);
    Object.assign(o, { done: true, finLap: 3, time: 100, lap: 4 });
    const home = race.flagFor(c);
    const was = race.gapOf(c, o);
    o.dist += race.L * 13;
    race.lapOf(o, 0);
    const laps = Math.trunc((race.went(o) - race.went(c)) / race.L);
    const later = race.gapOf(c, o);
    Object.assign(o, { done: false, finLap: 0, time: 0 });
    check('nobody who is home is waved by, nor gets any further ahead by rolling round', home === '' && laps === 2 && Math.abs(later - was) < 1e-6, [home || '-', laps, was.toFixed(1), later.toFixed(1)].join(' '));
    o.dist = c.dist - 30;
    const same = race.flagFor(c);
    check('nor for one that is slow for a moment, as every car is in a hairpin full of them', slow === '', slow || '-');
    check('yellow for a car stopped ahead, blue for one a lap up behind, and neither for a race', none === '' && yellow === 'yellow' && quick === '' && blue === 'blue' && same === '', [none || '-', yellow, quick || '-', blue, same || '-'].join(' '));
  }
  /* off with all four in a race says the lap is gone, once */
  {
    const { race, move } = carried({ laps: 3 }, 1);
    while (race.phase === 'grid') {
      move([0]);
    }
    const said = [];
    for (let t = 0; t < 40; t += 1 / 30) {
      const wide = t % 9 > 6 ? halfAt(race.cars[0].s) + 4 : 0;
      for (const e of move([40], 1 / 30, [wide])) {
        if (e.kind === 'off') {
          said.push(`${e.lost}:${race.cars[0].lap}`);
        }
      }
    }
    const first = said.filter((q) => q.startsWith('true'));
    check('the first time off in a lap is the one that loses it', said.length > 2 && first.length >= 1 && new Set(first).size === first.length && first.length <= race.cars[0].lap, said.join(' '));
  }
  /* the cup */
  {
    const ids = ['gtring', 'gtridge', 'gtparco', 'gtreiho', 'gtardennes', 'gteifel'];
    const cup = newCup(ids, (id) => (id === 'gteifel' ? 20.8 : 5), { level: 1, rivals: 3, seed: 5 });
    check('five races, on five circuits, about as long as one another', cup.races.length === CUP_RACES && new Set(cup.races.map((r) => r.id)).size === 5 && cup.races.every((r) => r.laps >= 1 && r.laps <= 3 && r.id !== 'gteifel'), cup.races.map((r) => `${r.id} ${r.laps}`).join(', '));
    const few = newCup(ids.slice(0, 3), () => 5, { level: 1, rivals: 3, seed: 5 });
    check('and with three it goes round them again', few.races.length === 5 && few.races[3].id === few.races[0].id);
    const runs = [['me', 'a', 'b'], ['a', 'me', 'b'], ['b', 'me', 'a'], ['me', 'b', 'a'], ['a', 'me', 'b']];
    const over = runs.map((r) => cupRun(cup, r));
    const T = cupTable(cup);
    check('points for places, the most of them first, and the last race ends it', over.join() === 'false,false,false,false,true' && T[0].name === 'me' && T[0].points === 2 * POINTS[0] + 3 * POINTS[1] && T[1].name === 'a' && T[0].got === POINTS[1], T.map((q) => `${q.name} ${q.points}`).join(', '));
    const tie = newCup(ids, () => 5, { level: 1, rivals: 1, seed: 5 });
    cupRun(tie, ['a', 'me']);
    cupRun(tie, ['me', 'a']);
    check('level on points and wins, whoever was in front last is', cupTable(tie)[0].name === 'me' && cupTable(tie)[0].points === cupTable(tie)[1].points);
    /* and what it says before the last race and during it is so: every way
     * four cups of four could end, against the table that comes of it */
    {
      const all = ['me', 'a', 'b', 'c'];
      const ends = all.flatMap((p) => all.filter((q) => q !== p).flatMap((q) => all.filter((r) => r !== p && r !== q).map((r) => [p, q, r, all.find((s) => ![p, q, r].includes(s))])));
      const mine = (c) => cupTable(c).findIndex((q) => q.name === 'me') + 1;
      const odd = [];
      const needs = [];
      const foes = [];
      let won = 0;
      for (const four of [[0, 0, 0, 0], [2, 7, 13, 20], [9, 9, 3, 9], [23, 18, 1, 14]]) {
        const so = newCup(ids, () => 5, { level: 1, rivals: 3, seed: 5 });
        four.forEach((i) => cupRun(so, ends[i]));
        const n = cupNeeds(so, 'me', 4);
        const f = cupFoe(so, 'me');
        needs.push(n);
        foes.push(f && `${f.place} ${f.name} ${f.by}`);
        let sure = 4;
        for (const end of ends) {
          const c = JSON.parse(JSON.stringify(so));
          cupRun(c, end);
          const cars = end.map((name) => ({ name }));
          if (cupNow(so, cars, cars[end.indexOf('me')]) !== mine(c)) {
            odd.push(end.join(''));
          }
          /* over the line, with those behind still to come */
          for (let i = 0; i < 4; i += 1) {
            const mark = cars.map((q, k) => ({ ...q, place: k + 1, done: k <= i }));
            const m = mark.find((q) => q.name === 'me');
            if (m.done && cupWon(so, mark, m) && mine(c) !== 1) {
              odd.push(`won ${end.join('')}`);
            }
            won += m.done && cupWon(so, mark, m) ? 1 : 0;
          }
          sure = mine(c) > 1 ? Math.min(sure, end.indexOf('me')) : sure;
        }
        /* (level on points it does not promise) */
        if (n > sure) {
          odd.push(`needs ${n}, sure to ${sure}`);
        }
      }
      check('the place that is said to win the cup wins it, however the others end', odd.length === 0 && new Set(needs).size > 1 && won > 20, `${needs.join(' ')}, ${foes.join(', ')}, told at the line ${won} times ${odd.slice(0, 4).join(' ')}`);
      check('and before there are points there is nobody to beat', cupFoe(newCup(ids, () => 5, { level: 1, rivals: 3, seed: 5 }), 'me') === null);
    }
    const night = new Night();
    const [r1, r2] = [{}, {}];
    const home = (...n) => n.map((name) => ({ key: name, name, me: name === 'me' }));
    night.run('AB12', r1, home('a'));
    night.run('AB12', r1, home('a', 'me', 'b'));
    night.run('AB12', r2, home('me', 'b', 'a'));
    const N = night.table().map((q) => `${q.name} ${q.points}`).join(', ');
    check('a room\'s own points: a race told twice is one race, and the most of them is first', night.races.length === 2 && N === `me ${POINTS[0] + POINTS[1]}, a ${POINTS[0] + POINTS[2]}, b ${POINTS[1] + POINTS[2]}`, N);
    night.run('CD34', {}, home('b'));
    check('and another room starts afresh', night.races.length === 1 && night.table().length === 1);
    check('a place reads as one', [1, 2, 3, 4, 11, 12, 13, 21, 22, 63].map(ordinal).join(' ') === '1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 63rd');
  }
  /* paints in every language */
  {
    const said = new Set(Object.values(JSON.parse(await readFile(join(root, 'scripts/i18n/source.json'), 'utf8'))));
    const paints = [...(await readFile(join(root, 'src/car/cars-gt3.js'), 'utf8')).matchAll(/^\s+name: '([^']+)', body: 0x/gm)].map((m) => m[1]);
    const none = paints.filter((n) => !said.has(n));
    check('every paint has its name in the other languages', paints.length === 12 && none.length === 0, none.join(', ') || `${paints.length}`);
  }
}

/* ------------------------------------------------------------------ */
/* What goes over the wire                                             */
/* ------------------------------------------------------------------ */

async function wire() {
  /* places */
  {
    const ids = [3, 9, 1, 202, 201, 14];
    let ok = true;
    const seen = [];
    for (let n = 1; n < 6; n += 1) {
      const at = [3, 9, 1, 14].map((you) => slotIn(ids.slice().sort(() => (you % 2 ? 1 : -1)), you, n));
      ok = ok && new Set(at).size === 4 && Math.min(...at) === 2 && Math.max(...at) === 5;
      seen.push(at.join(''));
    }
    check('four friends and two bots: a place each, whichever page works it out, and not the same one twice running', ok && new Set(seen).size > 3, seen.join(' '));
    check('and one who came after the list was made is behind it', slotIn(ids, 77, 2) >= ids.length);
  }
  /* where a car is */
  {
    const R = ring();
    const W = new LapWire(R);
    const out = new Uint8Array(16);
    const v = new DataView(out.buffer);
    const o = {};
    let rnd = 7;
    const rand = () => {
      rnd = (rnd * 16807) % 2147483647;
      return rnd / 2147483647;
    };
    let worst = 0;
    let turn = 0;
    let high = 0;
    let off = 0;
    for (let i = 0; i < 30000; i += 1) {
      const k = Math.floor(rand() * R.n);
      const d = (rand() * 2 - 1) * (i % 3 ? 14 : 120);
      const up = i % 5 ? rand() * 1.2 : (rand() * 2 - 1) * 200;
      const x = R.x[k] - R.hz[k] * d + R.hx[k] * rand() * R.step;
      const z = R.z[k] + R.hx[k] * d + R.hz[k] * rand() * R.step;
      const y = R.y[k] + up;
      const a = rand() * 6.283;
      const [qx, qy, qz, qw] = [0.03 * rand(), Math.sin(a / 2), -0.03 * rand(), Math.cos(a / 2)];
      const l = Math.hypot(qx, qy, qz, qw);
      W.encode(out, 50, i & 0xffff, 0x20, x, y, z, qx / l, qy / l, qz / l, qw / l, 1);
      W.decode(v, 1, 50, o);
      const e = Math.hypot(o.px - x, o.py - y, o.pz - z);
      worst = Math.max(worst, e);
      if (i % 5 === 0) {
        high = Math.max(high, e);
      }
      off = Math.max(off, Math.hypot(R.x[k], R.z[k]));
      const dot = Math.min(1, Math.abs((qx * o.qx + qy * o.qy + qz * o.qz + qw * o.qw) / l));
      turn = Math.max(turn, 2 * Math.acos(dot) * 57.3);
    }
    check('a car anywhere on the lap is where it is on a friend\'s page', worst < 0.04, `${(worst * 100).toFixed(1)} cm at worst, ${off.toFixed(0)} m from the middle at most`);
    check('two hundred metres up or down as well', high < 0.04, `${(high * 100).toFixed(1)} cm`);
    check('and faces the way it faces', turn < 0.25, `${turn.toFixed(2)} degrees`);
    /* the board sends the nearest most often, by these three numbers alone.
     * (Two either side of the point opposite the line are the two ends of the
     * first of them, so there it is wrong for as long as they are.) */
    let wrong = 0;
    const put = (s) => {
      const p = pointAt(s, 0, {});
      W.encode(out, 50, 1, 0x20, p.x, p.y, p.z, 0, 0, 0, 1, s);
      return [v.getInt16(4, true), v.getInt16(6, true), v.getInt16(8, true)];
    };
    for (let i = 0; i < 400; i += 1) {
      const half = i % 2 ? 0 : R.length / 2;
      const s = R.startS + half + 20 + rand() * (R.length / 2 - 460);
      const a = put(s);
      const b = put(s + 30);
      const c = put(s + 400);
      const from = (q) => (q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2 + (q[2] - a[2]) ** 2;
      wrong += from(b) < from(c) ? 0 : 1;
    }
    check('who the board takes for the nearest is the nearest on the road', wrong === 0, `${wrong} of 400`);
  }
  /* the host's bots */
  {
    const flags = [];
    const session = {
      inRoom: true, you: 1, link: { hostId: 1, sendPose: () => true }, now: () => 1000, encode: (up, ms, f) => flags.push(f),
    };
    const B = createRoomBots(session);
    B.heard([{ id: 201, name: 'Bot', skill: 'pilot' }]);
    B.pose(201, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0x60);
    B.pose(201, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0);
    session.now = () => 2000;
    B.pose(201, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0);
    /* (the bit that is a quad's props turning is a drift car's on a track) */
    check('a bot at the wheel is sent as a race car, and one in the air as a quad', flags.join() === '96,4', flags.join());
  }
  /* one order for everybody: two pages, each a little late with the other */
  {
    const order = (told) => {
      const pages = [1, 2].map((you) => {
        const r = new Race({ laps: 1, bots: 0, seed: 3, goIn: 1, you, player: { car: 'shiden', slot: you - 1 } });
        const other = 3 - you;
        const p = r.gridAt(other - 1);
        r.guest(other, {
          x: p.x, y: p.y, z: p.z, hx: p.hx, hz: p.hz, vx: 0, vz: 0, car: 'okami', k: 1, name: `p${other}`,
        });
        for (let t = 0; t < 1.5; t += 1 / 60) {
          r.step(1 / 60, null);
        }
        /* they crossed four hundredths apart, and each saw the other late */
        const [me, them] = [r.player, r.cars.find((c) => c.guest)];
        me.done = true;
        me.finLap = 1;
        me.time = you === 1 ? 61.24 : 61.2;
        them.done = true;
        them.finLap = 1;
        them.time = (you === 1 ? 61.2 : 61.24) + 0.09;
        return r;
      });
      const heard = [new Heard(), new Heard()];
      if (told) {
        pages.forEach((r, i) => {
          for (const m of pairsOf(4, 0, 1, r.player)) {
            const f = heard[1 - i].hear(i + 1, m, 4);
            if (f) {
              pages[1 - i].told(i + 1, 1 - f.down, f.time, f.penalty);
            }
          }
        });
      }
      return pages.map((r, i) => r.rank().map((c) => (c.player ? i + 1 : c.id)).join(''));
    };
    const [before, after] = [order(false), order(true)];
    check('a close finish has one winner, the same on both pages', before[0] !== before[1] && after[0] === '21' && after[1] === '21', `${before.join(' and ')}, then ${after.join(' and ')}`);
    /* and every word of it is one the board lets through */
    let bad = 0;
    let wrong = 0;
    for (const [n, who, laps, c] of [[1, 0, 3, { time: 61.235, penalty: 0, finLap: 3 }], [2, 7, 9, { time: 1799.995, penalty: 20, finLap: 7 }], [31, 3, 1, { time: 0.4, penalty: 5, finLap: 1 }]]) {
      const h = new Heard();
      let f = null;
      const words = pairsOf(n, who, laps, c);
      for (const m of words.concat(words)) {
        bad += m.length === 2 && m.every((q) => Number.isInteger(q) && q >= 0 && q <= 100) ? 0 : 1;
        f = h.hear(5, m, n) || f;
      }
      wrong += f && f.who === who && laps - f.down === c.finLap && f.penalty === c.penalty && Math.abs(f.time - c.time) < 1e-6 ? 0 : 1;
      wrong += h.hear(5, words[0], n + 1) === null ? 0 : 1;
    }
    check('a finish goes over in words the board lets through, and comes out the same', bad === 0 && wrong === 0, `${bad} it would not, ${wrong} wrong`);
    const sent = [];
    let t = 0;
    const T = new Teller((m, kit) => sent.push([t, m.length, kit]));
    T.finish(1, 0, 1, { time: 60, penalty: 0, finLap: 1 });
    for (; t < 15000; t += 16) {
      T.frame(16, 7);
    }
    const gap = Math.min(...sent.slice(1).map((q, i) => q[0] - sent[i][0]));
    /* the driver over the line while the bots' are still being said */
    {
      const heard = new Heard();
      const got = [];
      let ms = 0;
      const Q = new Teller((m) => {
        const f = heard.hear(1, m, 2);
        if (f && !got.some((g) => g[0] === f.who)) {
          got.push([f.who, ms]);
        }
      });
      for (let i = 1; i < 6; i += 1) {
        Q.finish(2, i, 1, { time: 60 + i, penalty: 0, finLap: 1 });
      }
      for (; ms < 12000; ms += 16) {
        if (ms === 1600) {
          Q.finish(2, 0, 1, { time: 62, penalty: 0, finLap: 1 });
        }
        Q.frame(16, 7);
      }
      const own = got.find((g) => g[0] === 0);
      check('a driver\'s own finish is over inside two and a half seconds, and all of the bots\' inside ten', own && own[1] - 1600 < 2500 && got.length === 6 && got[5][1] < 10500, got.map((g) => `${g[0]} at ${(g[1] / 1000).toFixed(1)}`).join(', '));
    }
    check('none of them sooner than it hears', gap >= Math.min(EVERY_MS, 400) && sent.some((q) => q[1] === 2) && sent.every((q) => q[2] === 7), `${gap} ms, ${sent.length} in fifteen seconds`);
  }
}

/* ------------------------------------------------------------------ */
/* With friends                                                        */
/* ------------------------------------------------------------------ */

async function room() {
  /* two pages: one drives five of the bots, each shows the other its cars */
  const A = new Race({
    laps: 1, level: 4, bots: 5, seed: 3, goIn: 6, player: { car: 'shiden', slot: 6 },
  });
  A.player.slot = 6;
  A.toGrid(A.player);
  const B = new Race({
    laps: 1, level: 4, bots: 0, seed: 3, goIn: 6, player: { car: 'okami', slot: 0 },
  });
  B.player.slot = 5;
  B.toGrid(B.player);
  for (const [r, pace] of [[A, 0.95], [B, 0.93]]) {
    const c = r.player;
    const D = new Driver(c.spec, { ...DRIVERS[0] }, pace, 5);
    D.put(c.s, c.d, 0);
    c.model = D.car;
    c.bot = D;
  }
  const show = (from, id, to) => {
    for (const c of from.cars) {
      if (c.model) {
        to.guest(c.player ? id : c.id, {
          x: c.x, y: c.y, z: c.z, hx: c.hx, hz: c.hz, vx: c.vx, vz: c.vz, car: c.spec.id, k: c.k || 0, name: c.name,
        });
      }
    }
  };
  let t = 0;
  for (; t < 130 * LONG && !(A.finished() && B.finished()); t += 1 / 60) {
    A.step(1 / 60, null);
    /* the other page draws half as often */
    if (Math.round(t * 60) % 2) {
      B.step(1 / 30, null);
    }
    if (Math.round(t * 60) % 3 === 0) {
      show(A, 'a', B);
      show(B, 'b', A);
    }
    A.events.length = 0;
    B.events.length = 0;
  }
  const names = (r, me) => r.rank().map((c) => (c.player ? me : c.id)).join(' ');
  check('seven on both pages, and all of them home', A.cars.length === 7 && B.cars.length === 7 && A.finished() && B.finished(), `${t.toFixed(0)} s`);
  check('in the same order on both', names(A, 'a') === names(B, 'b'), `${names(A, 'a')} | ${names(B, 'b')}`);
  const T = (r, me) => new Map(r.cars.map((c) => [c.player ? me : c.id, c]));
  const [ta, tb] = [T(A, 'a'), T(B, 'b')];
  let apart = 0;
  let none = 0;
  for (const [id, c] of ta) {
    apart = Math.max(apart, Math.abs(c.time - tb.get(id).time));
    none += Number.isFinite(c.best) === Number.isFinite(tb.get(id).best) && c.last > 60 ? 0 : 1;
  }
  check('to within a tenth of a second', apart < 0.12, `${apart.toFixed(3)} s apart at most`);
  check('and a lap that counts on one counts on the other', none === 0, `${none} do not`);

  /* one who comes late is on the road and not in the race, and one who goes
   * does not hold the finish up */
  const { race, move, ids } = carried({ laps: 1 }, 2);
  while (race.clock < 20) {
    move([40, 38]);
  }
  const p = pointAt(500, 0, {});
  race.guest('late', {
    ...p, vx: 0, vz: 0, car: 'raiko', k: 5, name: 'late',
  });
  const late = race.cars.find((c) => c.id === 'late');
  check('somebody who comes once it is on is not in it', late.late === true && race.rank().at(-1) === late, `P${late.place} of ${race.cars.length}`);
  race.gone(ids[1]);
  let left = 0;
  while (!race.finished() && left < 90 * LONG) {
    const c = race.cars[1];
    move([40, 0]);
    c.on = false;
    left += 1 / 30;
  }
  check('and one who has gone does not hold up the finish', race.finished() && race.order[0].id === ids[0], race.order.map((c) => c.id).join(' '));

  /* a page slow to start: its grid catches up with the room's clock */
  const S = new Race({
    laps: 1, bots: 0, seed: 1, goIn: 6, player: { car: 'tengu', slot: 0 },
  });
  for (let i = 0; i < 60; i += 1) {
    S.step(1 / 60, null);
  }
  S.sync(-2);
  for (let i = 0; i < 40; i += 1) {
    S.step(0.05, null);
  }
  check('a page that was slow to start is on the room\'s clock', Math.abs(S.clock - 0) < 0.25, `${S.clock.toFixed(2)} s when the room says 0`);

  /* and one that stood still in the middle, its window behind another: the
   * time went, though the car did not. A page that keeps up is not touched. */
  const race1 = () => {
    const r = new Race({
      laps: 1, bots: 0, seed: 1, goIn: 6, player: { car: 'tengu', slot: 0 },
    });
    let room = -6;
    return {
      r,
      frame(dt) {
        r.sync(room);
        r.step(dt, null);
        room += dt;
        return room;
      },
      still(dt) {
        room += dt;
      },
    };
  };
  const steady = race1();
  let off = 0;
  for (let i = 0; i < 60 * 20; i += 1) {
    const room = steady.frame(1 / 60);
    off = Math.max(off, Math.abs(steady.r.clock - room));
  }
  check('a page that keeps up keeps its own clock, to the frame', steady.r.goAt === 6 && off < 0.02, `${off.toFixed(3)} s at most`);
  const slow = race1();
  for (let i = 0; i < 60 * 10; i += 1) {
    slow.frame(1 / 60);
  }
  slow.still(5);
  slow.frame(1 / 60);
  const after = slow.frame(1 / 60);
  check('five seconds behind another window are five seconds of the race', Math.abs(slow.r.clock - after) < 0.02, `${slow.r.clock.toFixed(2)} s when the room says ${after.toFixed(2)}`);
  let worst = 0;
  for (let i = 0; i < 50; i += 1) {
    /* four frames a second, and a step that makes up a tenth of one */
    slow.r.sync(after + i * 0.25);
    slow.r.step(0.25, null);
    worst = Math.max(worst, after + i * 0.25 - slow.r.clock);
  }
  check('and one too slow to keep up is never a place behind', worst < 0.3, `${worst.toFixed(2)} s at most`);

  /* a page that hears nothing of the others for a while, once in the middle
   * of the lap and once as they come over the line */
  const away = (gaps) => {
    const seen = carried({ laps: 1 }, 2);
    let room = -6;
    while (room < 1 || (!seen.race.finished() && room < 120 * LONG)) {
      const gap = gaps.find((g) => !g.had && seen.at[0] - seen.race.gridAt(0).s > g.at);
      const dt = gap ? gap.for : 1 / 30;
      if (gap) {
        gap.had = true;
      }
      seen.race.sync(room + dt - 1 / 30);
      seen.move(room > 0 ? [62, 58] : [0, 0], dt);
      room += dt;
    }
    return seen.race;
  };
  const L = away([]).L;
  const whole = away([]);
  const holes = away([{ at: L * 0.4, for: 3 }, { at: L - 40, for: 2 }]);
  const timed = (r) => r.rank().map((c) => `${c.id} ${c.time.toFixed(2)}`).join(', ');
  check('a friend not heard of for three seconds has still done the lap', holes.finished() && holes.cars.length === 2 && holes.cars.every((c, i) => Math.abs(c.time - whole.cars[i].time) < 0.15), `${timed(holes)}, and ${timed(whole)} when they were`);
}

/* ------------------------------------------------------------------ */
/* The film                                                            */
/* ------------------------------------------------------------------ */

async function film() {
  /* a lap of three cars kept as the film keeps them */
  const at = [];
  const fake = {
    FILM_MOST: 3,
    FILM_STRIDE: 6,
    filmSave(D, o) {
      at.forEach((c, k) => {
        D.set([1, c.x, c.y, c.z, c.hx, c.hz], o + k * 6);
      });
    },
  };
  const race = new Race({
    laps: 1, bots: 3, level: 4, seed: 6,
  });
  at.push(...race.cars);
  const log = new Log(fake, 120);
  let t = 0;
  while (!race.finished() && t < 110) {
    race.step(1 / 60);
    race.events.length = 0;
    t += 1 / 60;
    log.put(t * 1000, null);
  }
  check('the race is kept, twenty a second', log.n > t * 19 && log.n <= t * 21 && Math.abs(log.ms - t * 1000) < 60, `${log.n} for ${t.toFixed(0)} s`);
  const i = log.find(30000, 0);
  check('and a moment of it is found again', Math.abs(log.data[i * log.stride] - 30000) < 51 && log.find(1000, i) < i);
  let cuts = null;
  let why = '';
  try {
    cuts = cutsOf(log, 0, new Director(() => true));
  } catch (e) {
    why = e.message;
  }
  check('it is cut like a broadcast', Boolean(cuts) && cuts.length >= 6 && cuts.length < 60, cuts ? `${cuts.length} shots` : why);
  /* and nobody goes to sleep on one: from the first cut to the last, no shot
   * is held for twelve seconds (one was, for fifteen and more) */
  const held = (cuts || []).slice(1).map((c, n) => (c - cuts[n]) / 1000);
  check('and no shot of it is held too long', held.length > 4 && Math.max(...held) < 12, `the longest ${Math.max(...held).toFixed(1)} s, ${(held.reduce((a, b) => a + b, 0) / held.length).toFixed(1)} on the whole`);
  /* a lens on a pole sees over the hoardings, from both ends of its shot */
  const { rigs } = new Director(() => true);
  const q = {};
  const near2 = {};
  const blind = rigs.filter((r) => {
    let seen = 0;
    const n = 8;
    for (let k = 0; k <= n; k += 1) {
      pointAt(r.from + ((r.to - r.from) * k) / n, 0, q);
      seen += overWalls(r.eye, [q.x, q.y + 1, q.z]) ? 1 : 0;
    }
    return seen < 7;
  });
  /* and as the page stands them, by what is drawn there and what is solid: from
   * end to end of its shot, every two metres, there is nothing in front of a
   * pole's lens, and nothing hung by it. A flag once was, and the shot was red. */
  const W = buildLayout();
  const lens = lensOf(W.B, sightOf(W.parts, W.G));
  const D = new Director(null, W.G.floor, () => lens);
  /* one kind of shot is not cut to another of its own kind */
  let same = 0;
  let before = null;
  for (let s = 0; s < ring().length; s += 5) {
    const S = D.shot(s, 0);
    if (before && S.key !== before.key && S.kind === before.kind && S.kind !== 'pole') {
      same += 1;
    }
    before = { key: S.key, kind: S.kind };
  }
  check('and it never cuts from a shot to the same shot', same === 0, `${same}`);
  /* a lens that rides beside the car lets a rival by from over them both, and
   * not from inside of it: one is beside the back wheel from half a second in */
  {
    let there = 9;
    const E = new Director(null, null, null, (x, y, z, reach) => Math.min(reach, there));
    const P = new Float32Array(40);
    const stood = (d, s = 0) => {
      pointAt(s, d, q);
      P.set([q.x, 0, q.z, q.hx, q.hz]);
    };
    stood(0);
    E.shot = () => ({ kind: 'flank', key: 'm1' });
    const eye = () => E.frame(P, 0, 0, 1 / 60).slice(0, 3);
    const beside = eye();
    there = 0.2;
    const over = eye();
    there = 9;
    const after = eye();
    E.shot = () => ({ kind: 'flank', key: 'm2' });
    const next = eye();
    /* and not inside of the wall, with the car along it: flank is on the right
     * of the car and low on its left */
    const hug = [['flank', 1], ['low', 0]].map(([kind, side]) => {
      /* (where the wall runs as the road does) */
      const { edge, n, step } = ring();
      const k = Math.ceil(8 / step);
      const at = edge[side].findIndex((e, i) => i > k && i < n - k && edge[side].slice(i - k, i + k).every((v) => Math.abs(v - e) < 0.1));
      stood((side ? 1 : -1) * (edge[side][at] - 1.2), at * step);
      E.shot = () => ({ kind, key: `w${kind}` });
      return E.frame(P, at * step, 0, 1 / 60)[1];
    });
    check('or in a wall the car is along', hug.every((y) => y > 2.4), hug.map((y) => y.toFixed(2)).join(', '));
    /* (its own height is read from the shot, so raising the camera is not taken
     * for a rival) */
    const at = (v) => Math.abs(v[1] - RIDES.flank[2]) < 0.05;
    check('no lens of the film ends up inside a rival', at(beside) && over[1] > 2.4 && after[1] > 2.4 && at(next), [beside, over, after, next].map((v) => v[1].toFixed(2)).join(', '));
  }
  /* and none that goes with the car is ever under the road, or the bank beside
   * it: the low one behind was, for seconds, down the hill of every circuit
   * that has one */
  {
    const F = new Director(null, W.G.floor);
    const P = new Float32Array(40);
    const R = ring();
    const under = [];
    P[21] = 40;
    for (const kind of ['low', 'flank', 'back', 'quad', 'sky']) {
      let least = 9;
      let where = 0;
      for (let s = 0; s < R.length; s += 5) {
        for (const d of [-R.half[Math.round(s / R.step) % R.n] + 1, 0, R.half[Math.round(s / R.step) % R.n] - 1]) {
          pointAt(s, d, q);
          pointAt(s + 2, d, near2);
          P.set([q.x, W.G.floor(q.x, q.z), q.z, q.hx, q.hz, (W.G.floor(near2.x, near2.z) - W.G.floor(q.x, q.z)) / 2]);
          F.shot = () => ({ kind, key: `${kind}${s}${d}` });
          F.key = '';
          const eye = F.frame(P, s, 0, 1 / 60);
          const up = eye[1] - W.G.floor(eye[0], eye[2]);
          if (up < least) {
            least = up;
            where = s;
          }
        }
      }
      if (least < 0.25) {
        under.push(`${kind} ${least.toFixed(2)} m at ${where}`);
      }
    }
    check('and no lens that goes with the car is under the road', !under.length, under.join(', '));
  }
  const shut = [];
  for (const r of D.rigs) {
    let hid = 0;
    let n = 0;
    for (let s = r.from; s <= r.to; s += 2) {
      pointAt(s, 0, q);
      n += 1;
      hid += overWalls(r.eye, [q.x, q.y + 1, q.z]) && lens.open(r.eye, [q.x, q.y + 1, q.z]) ? 0 : 1;
    }
    if (hid > n * 0.06 || !lens.room(r.eye)) {
      shut.push(`${r.name || Math.round(r.from)} ${hid} of ${n}`);
    }
  }
  const flags = W.B.pennants || [];
  const nigh = Math.min(...D.rigs.map((r) => Math.min(...flags.map((f) => Math.hypot(f.x + 1 - r.eye[0], f.y - 0.7 - r.eye[1], f.z + 0.4 - r.eye[2])))));
  check('every pole camera has a clear line to the road it films', D.rigs.length > ring().corners.length * 0.5 && !shut.length, `${D.rigs.length} of ${ring().corners.length} corners, ${Math.round((100 * D.rigs.reduce((a, r) => a + r.to - r.from, 0)) / ring().length)}% of the lap${shut.length ? `, not: ${shut.join(', ')}` : ''}`);
  check('and no flag flies by its lens', !flags.length || nigh > 4, `${flags.length} flags, the nearest ${nigh.toFixed(1)} m from one`);
  check('and no corner is filmed from behind a hoarding', rigs.length > ring().corners.length * 0.5 && !blind.length, `${rigs.length} poles for ${ring().corners.length} corners${blind.length ? `, blind: ${blind.map((r) => r.name || r.i).join(', ')}` : ''}`);
}

/* ------------------------------------------------------------------ */
/* The tyres' heat                                                     */
/* ------------------------------------------------------------------ */

function tyres() {
  for (const car of GT3_ORDER) {
    /* a lap and a bit at a rival's pace, on this circuit's own bends */
    const race = new Race({
      laps: 2, practice: true, bots: 0, level: 8, seed: 4, player: { car },
    });
    const c = race.player;
    const d = new Driver(c.spec, { ...DRIVERS[0], name: 'x' }, 0.97, 5);
    d.put(c.s, c.d, c.speed);
    c.model = d.car;
    c.bot = d;
    const heat = new Tyres(c.model);
    let most = 0;
    let least = 1;
    const cold = c.model.wheels[2].warm;
    const said = heat.state(2);
    let right = 0;
    for (let f = 0; f < 60 * 160; f += 1) {
      race.step(1 / 60, null);
      race.events.length = 0;
      heat.step(1 / 60);
      const now = Math.min(...c.model.wheels.map((w) => w.warm));
      right = right || (now > 0.985 ? f / 60 : 0);
      most = Math.max(most, ...heat.at);
      /* from the second lap on */
      least = f > 60 * 100 ? Math.min(least, now) : 1;
    }
    check(`${car}: it starts cold, says so, and is felt`, said === -1 && cold < 0.97 && cold > 0.93 && right > 15 && right < 110, `${((1 - cold) * 100).toFixed(1)}% of the grip missing on the grid, right after ${right.toFixed(0)} s`);
    check(`${car}: driven well, its tyres stay where they hold`, least > 0.985 && most > 78 && most < 125, `${(least * 100).toFixed(1)}% of the grip at the least, ${most.toFixed(0)} degrees at the most`);
  }
  /* and thrown at a long bend for half a minute, they do not */
  const m = new CarModel(GT3_CARS.tengu);
  m.reset({ speed: 38 });
  const heat = new Tyres(m);
  const go = (seconds, push, v) => {
    let st = 0.3;
    let g = 0;
    for (let i = 0; i < seconds / CAR_STEP; i += 1) {
      st = Math.max(push ? 0.02 : 0, Math.min(1, st + (push - (m.wheels[0].push + m.wheels[1].push) / 2) * 0.8 * CAR_STEP));
      m.step(CAR_STEP, {
        throttle: Math.max(0, Math.min(1, (v - m.speed) * 0.6)), brake: 0, hand: 0, clutch: 0, shift: 0, steer: st,
      });
      if (i % 8 === 0) {
        heat.step(CAR_STEP * 8);
      }
      g = Math.abs(m.accY) / 9.81;
    }
    return g;
  };
  /* from a set that is right, and not one off the rack */
  heat.at.fill(85);
  heat.in.fill(85);
  const fresh = go(4, 1.6, 36);
  const worn = go(30, 1.6, 36);
  check('slid round one long bend they go off', heat.state(0) === 2 && m.wheels[0].warm < 0.97 && worn < fresh, `${heat.at[0].toFixed(0)} degrees, ${fresh.toFixed(3)} g then ${worn.toFixed(3)}`);
  check('by a few parts in a hundred and never by a cliff', warmOf(400) > 0.9299 && warmOf(-20) > 0.9399);
  go(14, 0, 50);
  check('and they come back when they are let be', heat.state(0) <= 0 && m.wheels[0].warm > 0.995, `${heat.at[0].toFixed(0)} degrees after fourteen seconds`);
  heat.at.fill(NaN);
  heat.reset();
  check('and a new race is a new set', heat.at.every((t) => t === heat.at[0]) && m.wheels.every((w) => w.warm === warmOf(heat.at[0])));
  /* a rival's are the same tyres, and all the help's are always right */
  const race = new Race({ laps: 1, level: 4, bots: 2, seed: 4, player: { car: 'shiden', slot: 2 } });
  const b = race.cars.find((c) => c.bot);
  check('the rivals start on cold ones too', b.model.wheels[0].warm === warmOf(b.tyres.at[0]) && b.model.wheels[0].warm < 0.97 && b.model.wheels[0].warm === race.player.model.wheels[0].warm);
  const was = b.tyres.at[2];
  while (race.clock < 30) {
    race.step(1 / 60);
    race.events.length = 0;
  }
  check('and theirs warm as they go', b.tyres.at[2] > was + 5, `${was.toFixed(0)} degrees, then ${b.tyres.at[2].toFixed(0)}`);
  heat.steady = true;
  heat.reset();
  check('and with Full help they are at their best from the first', m.wheels.every((w) => w.warm === 1));
}

/* ------------------------------------------------------------------ */
/* Out of the gravel                                                   */
/* ------------------------------------------------------------------ */

/* The gravel stops a car that comes in fast, and lets one that has stopped
 * drive out: the front engined car once sat in it on full throttle, wheels
 * turning, for half a minute. */
function gravel() {
  const R = ring();
  const spots = [];
  const g = tyreGround();
  const p = {};
  const o = {};
  /* how far across the road a car is that has gone `far` straight on */
  const ahead = (i, d, far) => {
    pointAt(i * R.step, d, p);
    return nearest(p.x + R.hx[i] * far, p.z + R.hz[i] * far, -1, o) ? o.d : 0;
  };
  /* gravel under all four wheels of a car there: a trap may have a road of
   * tarmac laid through it, and that is no trap */
  const deep = (i, side, d) => {
    const u = i % R.n;
    if (!(R.trap[side][u] > 0 && R.edge[side][u] > d + 2)) {
      return false;
    }
    return [-1, 1].every((w) => {
      pointAt(u * R.step, (side ? 1 : -1) * d + w, p);
      g.forget();
      g(p.x, p.z, o);
      return o.kind === 'gravel';
    });
  };
  for (let i = 0; i < R.n; i += 1) {
    for (const side of [0, 1]) {
      const from = R.half[i] + R.trap[side][i];
      if (!(R.trap[side][i] > 0)) {
        continue;
      }
      /* straight on from there, which is how a car goes that nobody steers */
      const d = from + 2.5;
      let long = 0;
      while (long < 44 / R.step && deep(i + long, side, Math.abs(ahead(i, (side ? 1 : -1) * d, long * R.step)))) {
        long += 1;
      }
      if (long >= 44 / R.step) {
        spots.push({ i, side, d: (side ? 1 : -1) * d, up: R.y[(i + 6) % R.n] - R.y[i] });
      }
    }
  }
  /* the steepest way up out of it that this circuit has */
  spots.sort((a, b) => b.up - a.up);
  const q = spots[0];
  if (!q) {
    /* the long one is barrier from end to end and has none */
    check('no gravel here to sit in', LONG > 5);
    return;
  }
  for (const car of GT3_ORDER) {
    const race = new Race({ laps: 2, practice: true, bots: 0, level: 0, seed: 4, player: { car } });
    const m = race.player.model;
    const put = (speed) => {
      race.player.ground.forget();
      m.reset({
        x: R.x[q.i] - R.hz[q.i] * q.d, z: R.z[q.i] + R.hx[q.i] * q.d, hx: R.hx[q.i], hz: R.hz[q.i], speed,
      });
      m.auto = true;
      Object.assign(m.aids, AIDS[MANUAL]);
      for (const w of m.wheels) {
        w.warm = 0.935;
      }
    };
    const go = (seconds, throttle) => {
      let far = 0;
      for (let k = 0; k < seconds / CAR_STEP; k += 1) {
        m.step(CAR_STEP, { throttle, brake: 0, hand: 0, clutch: 0, shift: 0, steer: 0 });
        far += m.speed * CAR_STEP;
      }
      return far;
    };
    put(0);
    const out = go(4, 1);
    put(35);
    go(1, 0);
    const lost = 35 - m.speed;
    check(`${car}: gravel lets a stopped car out and stops a quick one`, out > 6 && lost > 6, `${out.toFixed(1)} m in four seconds from rest up ${((q.up / (6 * R.step)) * 100).toFixed(0)} in 100, ${lost.toFixed(1)} m/s gone in the first second at 35`);
  }
}

/* Into the walls all the way round, at every angle and as fast as a car goes:
 * some go over. A wall is as high as it stands on the ground where it is and
 * not over the road, which on a run off that climbs was no wall at all: a car
 * went through one there and drove off across the fields for ever. Whoever
 * does clear one, or lies on their roof, is put back. */
function thrown() {
  const R = ring();
  const race = new Race({
    laps: 2, practice: true, bots: 0, level: 0, seed: 4, player: { car: 'shiden' },
  });
  const c = race.player;
  const m = c.model;
  const walls = wallsOf();
  const at = {};
  const I = {
    throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
  };
  const n = 60;
  let over = 0;
  let lost = 0;
  let longest = 0;
  let lying = 0;
  let bad = 0;
  let steady = 0;
  for (let k = 0; k < n; k += 1) {
    const i = Math.floor((k * R.n) / n);
    const a = Math.atan2(R.hz[i], R.hx[i]) + (k % 2 ? 1 : -1) * [0.35, 0.7, 1.1, 1.5][k % 4];
    c.ground.forget();
    m.reset({
      x: R.x[i], z: R.z[i], hx: Math.cos(a), hz: Math.sin(a), speed: [30, 45, 60][k % 3],
    });
    let out = 0;
    let lie = 0;
    let went = false;
    for (let f = 0; f < 60 * 12; f += 1) {
      race.step(1 / 60, I);
      race.events.length = 0;
      went = went || m.tumble.on;
      out = walls(m.x, m.z, at) && at.d < -1 ? out + 1 / 60 : 0;
      lie = m.tumble.on ? lie + 1 / 60 : 0;
      longest = Math.max(longest, out);
      lying = Math.max(lying, lie);
      bad += Number.isFinite(m.x + m.y + m.z + m.roll + m.pitch) ? 0 : 1;
    }
    over += went ? 1 : 0;
    lost += out > 0 ? 1 : 0;
    steady += m.tumble.on ? 1 : 0;
  }
  check(`thrown at the walls in ${n} places, some go over and most do not`, over > 0 && over < n / 3, `${over} of ${n}`);
  check('nobody is left on the wrong side of one', lost === 0 && longest < 2, `${longest.toFixed(1)} s at the longest`);
  check('or on their roof', steady === 0 && lying < 9.5, `${lying.toFixed(1)} s at the longest`);
  check('and every number is a number', bad === 0);
}

/* ------------------------------------------------------------------ */

/* The word on which bend the time is in: laps with one thing wrong with them,
 * and whether that is the thing said. */
async function coach() {
  const R = ring();
  const L = R.length;
  const spec = GT3_CARS.shiden;
  const V = speedsFor(spec, 1);
  const C = new Coach(spec);
  const { S } = C;
  check('the lap is cut into stretches with a named bend in each', S.length >= 5 && S.every((c, i) => c.name && c.low > c.from && c.to > c.low && (i + 1 === S.length ? c.to === L : c.to === S[i + 1].from)) && S[0].from === 0, `${S.length} of them`);
  const whole = S.reduce((a, c) => a + c.tIn + c.tOut, 0);
  check('which are all of it', Math.abs(whole - V.time) < 0.02 * V.time, `${whole.toFixed(2)} s of ${V.time.toFixed(2)}`);
  const v = (s) => V.v[Math.floor((((s + R.startS) % L) + L) % L / R.step) % R.n];
  /* a lap at `how(s)` of the speed there ought to be, a frame at a time: the
   * racing line is shorter than the road's middle in a bend, by `ds` */
  const { ds } = racePath();
  const lap = (how, hz = 60) => {
    const K = new Coach(spec);
    let s = 0;
    let t = 0;
    K.begin();
    while (s < L) {
      const q = how(s);
      s += (q / hz) * (R.step / ds[Math.floor((((s + R.startS) % L) + L) % L / R.step) % R.n]);
      t += 1 / hz;
      K.frame(Math.min(s, L), q, t);
    }
    K.lap(t, t, true, false);
    return { K, t };
  };
  const plain = lap(v);
  check('a perfect lap has nothing to be found in it', plain.K.say(V.time).length === 0, plain.K.say(V.time).map((e) => `${e.name} ${e.s.toFixed(2)}`).join(', '));
  const wrong = [];
  let tried = 0;
  S.forEach((c, i) => {
    /* one with a braking zone and a way out to be wrong in, and nothing before
     * it or after it that is half a bend itself */
    const reach = 45;
    if (c.low - c.from < reach * 2.5 || c.to - c.low < reach * 2.5) {
      return;
    }
    const slow = v(c.low);
    for (const [want, how] of [
      ['late', (s) => (s < c.low && s > c.from ? Math.min(v(s), Math.max(slow, v(Math.min(c.low, s + reach)))) : v(s))],
      ['power', (s) => (s > c.low && s < c.to ? Math.min(v(s), Math.max(slow, v(Math.max(c.low, s - reach)))) : v(s))],
      ['middle', (s) => (Math.abs(s - c.low) < reach ? Math.min(v(s), slow * 0.8) : v(s))],
      ['early', (s) => (s < c.low && s > c.low - 90 ? v(s) * 1.12 : (s >= c.low && s < c.low + 60 ? Math.min(v(s), slow * 0.75) : v(s)))],
    ]) {
      const { K, t } = lap(how, i % 2 ? 60 : 144);
      const said = K.say(Math.max(V.time, t * 0.9))[0];
      tried += 1;
      const lost = t - plain.t;
      if (lost > 0.3 && !(said && said.name === c.name && said.do === want && Math.abs(said.s - lost) < 0.12 + lost * 0.1)) {
        wrong.push(`${c.name}, ${want}, ${lost.toFixed(2)} s: ${said ? `${said.name} ${said.do} ${said.s.toFixed(2)}` : 'nothing'}`);
      }
    }
  });
  check('a bend got wrong is the bend that is named, and what was wrong with it is what is said', tried >= 8 && wrong.length === 0, `${tried} tried; ${wrong.slice(0, 6).join('; ')}`);
  const half = S.reduce((a, c) => (c.to - c.low > a.to - a.low ? c : a));
  const { K } = lap((s) => (s > half.from && s < half.low ? v(s) * 0.85 : v(s)));
  check('and nobody is told about brakes that were worked for them', K.say(V.time, true).every((e) => !e.do || e.do === 'power') && Object.keys(ADVICE).length === 4);
  const first = lap((s) => (s < S[0].to ? v(s) * 0.7 : v(s)));
  first.K.best.first = true;
  check('nor about getting away from the grid', !first.K.say(V.time).some((e) => e.name === S[0].name));
}

/* ------------------------------------------------------------------ */

/* The rivals in a race of their own: whether a dozen of them get round the
 * first slow bend, whether a door is shut the once and on nobody, and whether
 * you could tell one of them from another. */
async function wits() {
  const R = ring();
  const L = R.length;
  check('every driver has a manner, and no two the same', new Set(DRIVERS.map((w) => `${w.hold} ${w.late} ${w.cut}`)).size === DRIVERS.length && DRIVERS.every((w) => [w.hold, w.late, w.cut].every(Number.isFinite)));
  /* what a player is told of them is what they are driven by */
  const lines = DRIVERS.flatMap((w) => [habitOf(w, true), habitOf(w, false)].filter(Boolean).map((t) => ({ w, t })));
  const mean = (key) => DRIVERS.reduce((a, w) => a + w[key], 0) / DRIVERS.length;
  const TRUE = [[/shuts the inside/, 'hold', 1], [/leaves the inside open/, 'hold', -1], [/slips up/, 'head', -1], [/brakes late/, 'late', 1], [/cuts back under/, 'cut', 1], [/is bold/, 'nerve', 1]];
  const wrong = lines.filter(({ w, t }) => !t.startsWith(`${w.name} `) || !TRUE.some(([re, key, way]) => re.test(t) && (w[key] - mean(key)) * way > 0));
  check('what is said of a rival is so', wrong.length === 0, wrong.map((e) => e.t).join('; '));
  check('and there is something to say of most of them', new Set(lines.map((e) => e.w.name)).size >= 8, `${new Set(lines.map((e) => e.w.name)).size} of ${DRIVERS.length}`);
  const slow = R.corners.map((c) => ({ c, g: ((c.s0 - R.startS) % L + L) % L })).filter((e) => e.c.radius < 45 && e.g > 60).sort((a, b) => a.g - b.g)[0];
  /* the slowest each goes in there, one by itself and twelve at once */
  const through = (bots, seed) => {
    const race = new Race({
      laps: 9, level: 4, bots, seed: seed * 13, shuffle: seed * 3,
    });
    const low = race.cars.map(() => 999);
    const long = slow.c.s1 - slow.c.s0;
    const shut = race.cars.map(() => ({ at: -1, n: 0 }));
    const o = { twice: 0, squeezed: 0, covers: 0, out: 0 };
    const was = race.cars.map(() => 0);
    const until = slow.g + long + 60;
    while (race.t < 400 && (race.cars.some((c) => c.dist < until) || (bots > 1 && race.t < 200))) {
      race.step(1 / 60);
      race.events.length = 0;
      race.cars.forEach((c, i) => {
        const into = c.dist - slow.g;
        if (into > -25 && into < long + 10) {
          low[i] = Math.min(low[i], c.speed);
        }
        if (c.bot.tally.covers !== was[i]) {
          was[i] = c.bot.tally.covers;
          o.covers += 1;
          const s = shut[i];
          const turn = R.corners.findIndex((q) => ((q.s0 - c.s) % L + L) % L < 330 && q.radius < 100);
          o.twice += s.at === turn && race.clock - s.n < 8 ? 1 : 0;
          s.at = turn;
          s.n = race.clock;
          o.squeezed += race.cars.some((q) => q !== c && Math.abs(q.s - c.s) < 4.4 && Math.abs(q.d - c.d) < 5) ? 1 : 0;
        }
      });
    }
    return { ...o, low: low.sort((a, b) => a - b)[low.length >> 1] * 3.6 };
  };
  if (slow && slow.g < 6000) {
    const one = through(1, 5).low;
    const all = [31, 32, 33, 34].map((k) => through(11, k));
    const mid = all.map((o) => o.low).sort((a, b) => a - b);
    check('a dozen of them go round the first slow bend and do not queue in it', (mid[1] + mid[2]) / 2 > one * 0.52, `${mid.map((v) => v.toFixed(0)).join(', ')} km/h, ${one.toFixed(0)} for one by itself`);
    const n = all.reduce((a, o) => a + o.covers, 0);
    check('a door is shut now and then, once for a bend and on nobody beside', n > 0 && all.every((o) => o.twice === 0 && o.squeezed === 0), `${n} in four races`);
  }
  /* the two halves of the road */
  const race = new Race({ laps: 2, level: 4, bots: 2, seed: 5 });
  const [a, b] = race.cars.map((c) => c.bot);
  let least = 99;
  let most = 0;
  let off = 0;
  for (const c of laned().all) {
    a.side(1, c);
    b.side(-1, c);
    for (let j = 0; j < R.n; j += 1) {
      const into = ((j * R.step - c.s0) % L + L) % L;
      if (into < c.s1 - c.s0) {
        const w = a.line(j) - b.line(j) - c.wide;
        least = Math.min(least, w);
        most = Math.max(most, w);
        /* (no further over than the line itself is) */
        off = Math.max(off, Math.abs(a.line(j)) - Math.max(R.half[j] - 1.05, Math.abs(R.lineD[j])), Math.abs(b.line(j)) - Math.max(R.half[j] - 1.05, Math.abs(R.lineD[j])));
      }
    }
  }
  check('two abreast have a car and room between them all the way round every bend, and are on the road', least > -0.01 && most < 0.01 && off < 0.01, `${least.toFixed(3)} to ${most.toFixed(3)} m over, ${off.toFixed(3)} m off it`);
}

/* What a race uses up (../src/game/gt/wear.js). */
async function wear() {
  const go = (on, laps, bots = 3) => {
    const race = new Race({
      laps, level: 6, bots, seed: 7, wear: on,
    });
    const o = { race, hot: 0, last: [] };
    while (!race.finished() && race.t < 1500) {
      race.step(1 / 60);
      for (const e of race.events) {
        if (e.kind === 'lap') {
          o.last[race.cars.indexOf(e.car)] = e.time;
        }
      }
      race.events.length = 0;
      o.hot = Math.max(o.hot, ...race.cars.map((c) => c.wear.disc[0]));
    }
    return o;
  };
  const laps = LONG > 5 ? 1 : (MAP.real ? 3 : 5);
  const A = go(true, laps);
  const B = go(false, laps);
  const left = A.race.cars.map((c) => Math.min(...[0, 1, 2, 3].map((i) => c.wear.tread(i))));
  check('a race with the race car only takes some of everybody\'s tyres, and leaves enough', left.every((t) => t < 0.93 && t > 0.35), left.map((t) => `${(t * 100).toFixed(0)}%`).join(' '));
  check('and leaves them slower at the end than fresh ones would have', LONG > 5 || A.last.reduce((x, y) => x + y, 0) > B.last.reduce((x, y) => x + y, 0), `${A.last.map((t) => t.toFixed(1)).join(' ')} s, ${B.last.map((t) => t.toFixed(1)).join(' ')} fresh`);
  check('their brakes are used and not cooked', A.hot > 380 && A.hot < 760, `${A.hot.toFixed(0)} degrees`);
  check('nobody runs out of fuel or carries much home', A.race.cars.every((c) => c.wear.fuel > 1.5 && c.wear.fuel < 1.5 + 0.6 * (A.race.L / 1000) + 6), A.race.cars.map((c) => `${c.wear.litres.toFixed(1)} L`).join(' '));
  check('with any help on none of it is there', B.race.cars.every((c) => c.wear.used.every((u) => u === 0) && c.model.wheels.every((w) => w.bite === 1) && c.model.spec === c.spec));
  const m = new CarModel(GT3_CARS[GT3_ORDER[0]], { ground: tyreGround });
  const w = new Wear(m, null);
  const { mass } = m.spec;
  w.set(true, 20);
  check('fuel is only ever weight on top', m.spec.mass > mass + 5 && m.spec !== GT3_CARS[GT3_ORDER[0]], `${(m.spec.mass - mass).toFixed(1)} kg for twenty kilometres`);
  w.set(false, 20);
  check('and is off the car with the help back on', m.spec.mass === mass);
  let up = true;
  for (let t = 20; t < 1000; t += 10) {
    up = up && biteOf(t) <= 1 && biteOf(t) >= 0.6 && leftOf(t / 1000) <= 1;
  }
  check('and no tyre or brake is ever better than new', up);
}

const PARTS = {
  coach, wits, wear, thrown, gravel, tyres, road, place, cars, pad, stick, learnt, drill, pace, tape, shop, hands, plans, parked, sore, mirror, lit, rolls, settle, astray, locks, duel, first, rivals, pack, grip, start, steps, rules, counts, wire, room, film,
};

if (part) {
  await PARTS[part]();
  console.log(`#${passed},${failed}`);
  process.exit(failed ? 1 : 0);
}

const only = arg('only');
const want = Object.keys(PARTS).filter((k) => !only || only.split(',').includes(k));
const run = (k) => new Promise((done) => {
  const p = spawn(process.execPath, [here, `--part=${k}`, `--map=${MAP.id}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let text = '';
  p.stdout.on('data', (d) => {
    text += d;
  });
  p.stderr.on('data', (d) => {
    text += d;
  });
  p.on('close', () => done(text));
});
let all = [0, 0];
for (const [k, job] of want.map((q) => [q, run(q)])) {
  const text = await job;
  const m = /#(\d+),(\d+)\s*$/.exec(text);
  console.log(`\n${k}\n${text.replace(/#\d+,\d+\s*$/, '').trimEnd()}`);
  all = [all[0] + (m ? +m[1] : 0), all[1] + (m ? +m[2] : 1)];
  if (!m) {
    console.log(`  FAIL  ${k} did not finish`);
  }
}
console.log(`\n${all[0]} passed, ${all[1]} failed`);
process.exit(all[1] ? 1 : 0);
