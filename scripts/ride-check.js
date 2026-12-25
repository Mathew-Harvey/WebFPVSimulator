/*
 * ride-check.js: how the downhill bike rides (src/game/ridemodel.js), in
 * Node and in seconds. Both courses, both modes, with sticks a person would
 * hold: that a hop goes when it is let go, that a flip comes round and a
 * greedy one does not, that a brake is not a flip, that style is speed, that
 * keys steer without sliding, how it handles in numbers, that hands like a
 * person's get down it in the time a track is meant to take, that every gap
 * has room in it, that the bike is drawn where it is between the steps, that
 * no way of holding the sticks breaks it, what a medal takes, and that a
 * room's riders go one at a time.
 *
 *   node scripts/ride-check.js        npm run check:ride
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

import { readFileSync } from 'node:fs';
import { fold, keyOf } from '../src/i18n/i18n.js';
import { Lesson, RIDE_MOVES } from '../src/game/lesson.js';
import { RIDE_MODES, RideModel, RIDE_STEP, riderSticks, surfaceOf } from '../src/game/ridemodel.js';
import { courseOf as drawnCourse, legAt, pointAt } from '../src/maps/downhill/course.js';
import { realCourse } from '../src/maps/downhill/real/course.js';
import { HILL_IDS } from '../src/maps/registry.js';
import { paceOf } from '../src/game/ridepace.js';
import { Turns } from '../src/game/rideturns.js';
import { KEEPS, Shocks, beneath, primed } from '../src/maps/downhill/shocks.js';
import { ANKLE, BONES, FORE, REST, SHIN, THIGH, UPPER, WRIST, jointNow, jointsNow, pose } from '../src/maps/downhill/rig.js';
import { ANKR, BODY_N, ELBR, HANR, HIPR, KNER, SHOR, Tumble } from '../src/maps/downhill/tumble.js';
import { WHO } from '../src/maps/downhill/riders.js';
import { fieldOf, leadOf, placeAt, quickest, rowsOf, tableOf } from '../src/game/raceday.js';
import { coach, medalTimes, medalsOf, mostToFind, nextMedal } from '../src/game/ridegoals.js';
import { ghostAt, ghostOn, tapeOfTake } from '../src/share/rideghosts.js';
import { TAPE_CHARS, tapeWrong } from '../src/share/ridetape.js';

/* Every track, the two that were drawn and the ones measured from real ones,
 * each built once. --only=dhkaiser is one of them. */
const ONE = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const HILLS_ASKED = ONE ? [ONE] : HILL_IDS;
const COURSES = new Map();
for (const id of HILL_IDS) {
  COURSES.set(id, id === 'dhsteps' || id === 'dhridge' ? drawnCourse(id) : realCourse((await import(`../src/maps/downhill/real/${id}.js`)).SPEC));
}
const courseOf = (id) => COURSES.get(id);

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

/* A run from the gate to the line. hands(m, st, t) may change what a decent
 * rider holds. */
function run(id, mode, hands = null, skill = 0.8) {
  const m = new RideModel(courseOf(id), mode);
  const st = {};
  const out = { crashes: [], tricks: [], ms: 0, m };
  let t = 0;
  while (m.s < m.course.finishS && t < 900) {
    riderSticks(m, skill, st);
    st.hop = false;
    st.flip = 0;
    if (hands) {
      hands(m, st, t, out);
    }
    m.step(st);
    t += RIDE_STEP;
    if (m.event === 'crash') {
      out.crashes.push(`${m.why} at ${m.s.toFixed(0)}`);
    }
    if (m.event === 'wobble' && m.why === 'Not back on yet') {
      out.wobbles = (out.wobbles || 0) + 1;
    }
    for (const q of m.tricks) {
      out.tricks.push(q.name);
    }
    m.tricks.length = 0;
  }
  out.ms = Math.round(t * 1000);
  return out;
}

const flipAll = (m, st) => {
  st.flip = m.air && m.airMs > 90 && m.airLeft() > 0.4 ? 1 : 0;
};
/* A hand that lets go in time: the flip has a third of a turn to go. */
const flipByHand = (m, st) => {
  /* what is left over of the last one is not one begun */
  const go = m.air && m.airMs > 60 && (m.flip > 0.5 || m.airLeft() > 1.1);
  st.flip = go && m.flip < Math.PI * 2 * 0.86 ? 1 : 0;
};

/* On a real hill, the place where a bike left alone keeps its wheels down the
 * longest and has nothing to pump off. */
const calm = (c, m) => {
  let best = null;
  for (let s = 5; s < c.finishS - 40; s += 1) {
    let most = 0;
    for (let u = s; u < s + 14; u += 0.5) {
      most = Math.max(most, Math.abs(m.hollow(u)), Math.abs(c.bendAt(u)));
    }
    best = !best || most < best.most ? { s0: s, most } : best;
  }
  return best;
};

for (const id of HILLS_ASKED) {
  console.log(id);
  const c = courseOf(id);
  /* the dust and the mud on the rider are this, and no colour at all is white */
  const soil = c.spec && c.spec.look;
  check('the dust has the soil\'s own colour', !soil || (soil.dirt > 0 && soil.loose > 0), soil && `${soil.dirt} ${soil.loose}`);
  const plain = {};
  for (const mode of ['assist', 'manual']) {
    const a = run(id, mode);
    plain[mode] = a;
    /* THE OWNER'S LENGTH, 2026-12-23: "tracks should be 1.5 - 3.5 mins long" */
    /* A hill copied from a real one is as long as that one is: what has to be
     * inside three and a half minutes is the ride it is won with, and a rider
     * who leaves everything on the table is not half a minute past it. */
    const most = c.open ? 210000 + 27000 : 210000;
    check(`a decent rider gets down it, ${mode}, in a minute and a half to three and a half${c.open ? ', or won in that' : ''}`, a.crashes.length === 0 && a.ms > 90000 && a.ms < most && medalTimes(id, mode)[2] < 210000, `${(a.ms / 1000).toFixed(2)} s ${a.crashes.join(', ')}`);
  }

  /* THE HOP */
  const m = new RideModel(c, 'assist');
  const flat = c.open ? calm(c, m) : c.legs.find((l) => !l.f && !l.turn && l.s1 - l.s0 > 19);
  const rise = (hold) => {
    m.reset(flat.s0 + 2);
    m.v = 8;
    let high = 0;
    let first = -1;
    for (let i = 0; i < 400; i += 1) {
      m.step({ pedal: 0, brake: 0, steer: 0, whip: 0, hop: i < hold, flip: 0 });
      if (m.air && first < 0) {
        first = i - hold;
      }
      high = Math.max(high, m.y - m.ground(m.s));
    }
    return { high, first };
  };
  const tap = rise(2);
  const full = rise(90);
  check('a hop goes the step it is let go', tap.first === 0 && full.first === 0, `${tap.first} and ${full.first} steps after`);
  check('and a loaded one goes higher', tap.high > 0.08 && full.high > tap.high * 2, `${tap.high.toFixed(2)} m and ${full.high.toFixed(2)} m`);
  const hopped = run(id, 'assist', (q, st) => {
    /* held up every ramp and through the lip */
    st.hop = !q.air && q.lips.some((f) => f.s > q.s && f.s - q.s < 5);
  });
  check('a hop held through every lip lands', hopped.crashes.length === 0 && (c.open || hopped.tricks.includes('Good pop')), hopped.crashes.join(', '));

  /* THE FLIP */
  const flips = run(id, 'assist', flipAll);
  const n = flips.tricks.filter((q) => q === 'Backflip').length;
  check('assist brings a flip round on every big jump', flips.crashes.length === 0 && n >= (c.open ? 1 : 3), `${n} flips ${flips.crashes.join(', ')}`);
  const hand = run(id, 'manual', flipByHand);
  const nh = hand.tricks.filter((q) => q === 'Backflip').length;
  check('by hand it comes round when let go in time', !hand.crashes.some((w) => /rotated/.test(w)) && nh >= (c.open ? 0 : 3), `${nh} flips ${hand.crashes.join(', ')}`);
  let greedy = 0;
  const greed = run(id, 'manual', (q, st) => {
    st.flip = q.air && q.airMs > 60 && greedy < 3 ? 1 : 0;
    if (q.event === 'crash') {
      greedy += 1;
    }
  });
  check('and a flip never let go is a crash', greed.crashes.some((w) => /rotated/.test(w)), greed.crashes.slice(0, 3).join(', '));
  const drag = run(id, 'manual', (q, st) => {
    /* a brake held from before the lip to the ground */
    const late = q.lips.some((f) => f.s > q.s && f.s - q.s < 0.5);
    st.brake = late || q.air ? 1 : st.brake;
    st.flip = st.brake;
  });
  check('a brake held off a lip is not a flip', !drag.crashes.some((w) => /rotated/.test(w)) && !drag.tricks.includes('Backflip'), drag.crashes.join(', '));

  /* HANDS OFF, AND A FOOT: held in the air, afresh, by a person */
  const off = (m, st) => {
    st.trick = m.air && m.airMs > 60;
  };
  const free = run(id, 'assist', off);
  const nf = free.tricks.filter((q) => q === 'No hander').length;
  check('hands off is a trick on Assisted, and they are back on by the ground', free.crashes.length === 0 && free.m.falls === 0 && nf >= (c.open ? 1 : 3) && !free.wobbles, `${nf} of them, ${free.wobbles || 0} wobbles`);
  const foot = run(id, 'assist', (m, st) => {
    off(m, st);
    st.whip = m.air && m.airMs < 500 ? 0.8 : 0;
    st.trick = st.trick && m.airMs > 160;
  });
  check('and with the bike sideways it is a foot', foot.tricks.includes('One footer'), `${foot.tricks.filter((q) => q === 'One footer').length}`);
  const never = run(id, 'manual', off);
  check('by hand, never let go, it is a wobble and pays nothing', never.wobbles > 0 && !never.crashes.some((w) => /back on/.test(w)) && !never.tricks.includes('No hander'), `${never.wobbles} wobbles`);
  const still = run(id, 'assist', (m, st) => {
    st.trick = true;
    st.hop = m.air ? st.hop : false;
  });
  check('and a button held since before the lip does nothing', !still.tricks.includes('No hander') && still.ms === plain.assist.ms, `${still.ms} and ${plain.assist.ms}`);

  /* STYLE IS SPEED */
  check('a run with flips in it is a faster one', flips.ms < plain.assist.ms, `${((plain.assist.ms - flips.ms) / 1000).toFixed(2)} s`);
  check('and is worth more', flips.m.style > plain.assist.m.style + 1000, `${flips.m.style} and ${plain.assist.m.style}`);

  /* THE KEYS: full over round every bend at a speed it holds */
  let slid = 0;
  const bend = c.legs.filter((l) => l.turn && Math.abs(l.turn) >= 90);
  for (const l of bend) {
    m.mode = 'manual';
    m.reset(l.s0 + 0.5);
    m.v = Math.min(9, m.cornerSpeed(l.s0 + 0.5, 1, 0.7));
    for (let i = 0; i < 120 && !m.down; i += 1) {
      m.step({ pedal: 0, brake: 0, steer: Math.sign(l.turn), whip: 0, keys: true });
      slid = Math.max(slid, m.slip);
    }
  }
  check('a key held over in a corner does not break the tyres loose', slid < 0.12, slid.toFixed(3));
  m.mode = 'assist';

  /* BETWEEN THE STEPS: drawn a step on is where the next step is */
  let worst = 0;
  {
    const q = new RideModel(c, 'assist');
    const st = {};
    const a = {};
    const b = {};
    while (q.s < c.finishS) {
      riderSticks(q, 0.8, st);
      q.pose(a, RIDE_STEP);
      const x = a.x;
      const y = a.y;
      const z = a.z;
      q.step(st);
      q.pose(b);
      if (!q.event) {
        worst = Math.max(worst, Math.hypot(x - b.x, y - b.y, z - b.z));
      }
    }
  }
  /* rolling on out of the finish, By hand looks further than there is hill */
  const past = new RideModel(c, 'manual');
  check('a look ahead past the end of the hill is let have', [c.finishS, c.length, c.length + 60, 1e5].every((q) => past.cornerSpeed(q || c.finishS, 32, 0.8, 5.5) > 0), String(past.cornerSpeed(1e5, 32, 0.8, 5.5)));
  check('the bike is drawn where it is between the steps', worst < 0.012, `${(worst * 1000).toFixed(1)} mm at worst`);

  /* THE RIDER'S EYES, a metre and a half up a bike that pitches and leans:
   * how much their way through the air changes from one frame to the next.
   * A step in the ground the wheels are told of, or a lean that is there at
   * once, is a jump of the whole picture. */
  for (const mode of ['assist', 'manual']) {
    const q = new RideModel(c, mode);
    const st = {};
    const o = {};
    let was = null;
    let went = null;
    let most = 0;
    let where = 0;
    let tip = 0;
    for (let i = 0; q.s < c.finishS && i < 60 * 240; i += 1) {
      riderSticks(q, 0.7, st);
      const leant = q.lean;
      q.step(st);
      if (!q.air && !(q.down > 0) && !q.event) {
        tip = Math.max(tip, Math.abs(q.lean - leant) * 240);
      }
      if (i % 4) {
        continue;
      }
      q.pose(o);
      const up = 1.5 * Math.cos(o.roll) * Math.cos(o.pitch);
      const on = -1.5 * Math.sin(o.pitch);
      const over = -1.5 * Math.sin(o.roll);
      const eye = [o.x + o.hx * on + o.hz * over, o.y + up, o.z + o.hz * on - o.hx * over];
      const way = was && eye.map((x, k) => x - was[k]);
      const jump = went ? Math.hypot(...way.map((x, k) => x - went[k])) : 0;
      if (jump > most) {
        most = jump;
        where = q.s;
      }
      was = eye;
      went = way;
    }
    check(`the picture never jumps, ${mode}`, most < 0.3, `${most.toFixed(2)} m at ${where.toFixed(0)}`);
    /* a rider throws a bike over at 300 degrees a second at the very most */
    check(`and the bike leans no quicker than a rider can throw it, ${mode}`, tip > 0.3 && tip < 5.3, `${(tip * 57.3).toFixed(0)} degrees a second at most`);
  }

  /* ANY HANDS AT ALL: a repeatable mess of them, for four minutes each */
  let bad = '';
  for (const mode of ['assist', 'manual']) {
    const q = new RideModel(c, mode);
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const st = { pedal: 1, brake: 0, steer: 0, whip: 0 };
    const out = {};
    let still = 0;
    for (let i = 0; i < 240 * 240 && !bad; i += 1) {
      if (i % 60 === 0) {
        st.pedal = rnd() > 0.2 ? 1 : 0;
        st.brake = rnd() > 0.75 ? rnd() : 0;
        st.steer = rnd() * 2 - 1;
        st.whip = rnd() > 0.7 ? rnd() * 2 - 1 : 0;
        st.hop = rnd() > 0.6;
        st.flip = rnd() > 0.6 ? rnd() : 0;
        st.keys = rnd() > 0.5;
      }
      const half = q.halfAt(q.s, legAt(c, q.s)) + (c.open ? 0.5 : 0);
      q.step(st);
      q.pose(out);
      q.tricks.length = 0;
        if (![q.s, q.d, q.v, q.y, q.psi, q.flip, out.x, out.y, out.z, out.pitch, out.roll, out.yaw, out.flip].every(Number.isFinite)) {
        bad = `${mode}: not a number at ${q.s}`;
      } else if (Math.abs(q.d) > half + 0.8) {
        bad = `${mode}: off the course at ${q.s.toFixed(1)}`;
      } else if (q.y < q.ground(q.s) - 1.2 && !q.down) {
        bad = `${mode}: under the ground at ${q.s.toFixed(1)}`;
      }
      still = q.v < 0.05 && !q.down && st.pedal > 0 && st.brake < 0.1 ? still + 1 : 0;
      if (still > 900) {
        bad = `${mode}: stuck at ${q.s.toFixed(1)}`;
      }
      if (q.s > c.finishS) {
        q.reset(0.5);
      }
    }
  }
  check('no way of holding the sticks breaks it', !bad, bad);
}

/*
 * HOW IT HANDLES, off the hill: a flat straight as wide as is asked for,
 * the speed held, so each of these is the bike alone. The numbers are what a
 * rider can feel: how soon it answers, how hard it stops, how it shares its
 * grip, how long it takes to be on the other side of the trail.
 */
function onFlat(mode, v, half = 60) {
  const m = new RideModel({
    id: 'dhridge', legs: [{ s0: 0, s1: 4000, half }], faces: [], flights: [], surf: () => 0, finishS: 3999,
  }, mode);
  m.reset(10);
  m.v = v;
  return m;
}
const hands = (o) => ({
  pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false, ...o,
});
console.log('how it handles');
{
  /* the steering answers the hand on the next step, and is most of the way
   * there before a rider could blink */
  const soon = (keys) => {
    const m = onFlat('manual', 11);
    const tr = [];
    for (let i = 0; i < 240; i += 1) {
      m.v = 11;
      m.psi = 0;
      m.step(hands({ steer: 1, keys }));
      tr.push([m.turnRate, m.lean]);
    }
    const ms = (k) => Math.round(tr.findIndex((q) => q[k] >= tr[239][k] * 0.9) * RIDE_STEP * 1000);
    return { first: tr[0][0], turn: ms(0), lean: ms(1), g: (tr[239][0] * 11) / 9.81, deg: tr[239][1] * 57.3 };
  };
  const stick = soon(false);
  const key = soon(true);
  check('the bars answer on the very next step', stick.first > 0 && key.first > 0);
  check('a stick is nine tenths of a turn inside a tenth of a second, a key inside a quarter', stick.turn < 100 && key.turn < 250, `${stick.turn} and ${key.turn} ms`);
  check('and the lean comes with the turn, not after it', stick.lean < 200 && key.lean < 320, `${stick.lean} and ${key.lean} ms`);
  check('a flat corner holds about a g, leaned over as far as that takes', stick.g > 0.85 && stick.g < 1.05 && stick.deg > 38 && stick.deg < 46, `${stick.g.toFixed(2)} g at ${stick.deg.toFixed(0)} degrees`);

  /* the brakes: dirt, not a disc on a dry road */
  const m = onFlat('manual', 12.5);
  let far = 0;
  let t = 0;
  while (m.v > 0.3 && t < 5) {
    m.step(hands({ brake: 1 }));
    far += m.v * RIDE_STEP;
    t += RIDE_STEP;
  }
  check('45 km/h stops in ten metres or so', far > 8.5 && far < 13, `${far.toFixed(1)} m, ${(12.5 / t / 9.81).toFixed(2)} g`);

  /* one grip, shared */
  const share = (o) => {
    const q = onFlat('manual', 11);
    let a = 0;
    for (let i = 0; i < 120; i += 1) {
      const v0 = q.v;
      q.step(hands(o));
      a = (v0 - q.v) / RIDE_STEP;
    }
    return { turn: (q.turnRate * q.v) / 9.81, all: Math.hypot(q.turnRate * q.v, a) / 9.81 };
  };
  const only = share({ steer: 0.85 });
  const both = share({ steer: 0.85, brake: 0.9 });
  check('the brakes take from the corner: it cannot do all of both', both.turn < only.turn && both.all < 1.2, `${only.turn.toFixed(2)} g of turn, ${both.turn.toFixed(2)} with the brakes on, ${both.all.toFixed(2)} in all`);

  /* with a key held over: on the flat, because on a hill the bend's own
   * radius is a floor to how tight the back can bring it */
  const radius = (brake) => {
    const q = onFlat('manual', 9.5);
    let turned = 0;
    let went = 0;
    for (let i = 0; i < 110; i += 1) {
      q.step(hands({ steer: 1, brake, keys: true }));
      if (i > 45) {
        turned += Math.abs(q.turnRate) * RIDE_STEP;
        went += q.v * RIDE_STEP;
      }
    }
    return went / turned;
  };
  const grip = radius(0);
  const loose = radius(0.4);
  check('and a little brake with the bars over brings the back round tighter', loose < grip * 0.93, `${grip.toFixed(1)} m and ${loose.toFixed(1)} m`);

  /* the line, on assist: across, settled, and the same at any speed */
  const across = [6, 10, 15].map((v) => {
    const q = onFlat('assist', v, 2);
    const w = (2 - 0.42) * 0.92;
    let at = -1;
    let most = 0;
    for (let i = 0; i < 720; i += 1) {
      q.v = v;
      q.step(hands({ steer: 1 }));
      at = at < 0 && -q.d > w * 0.9 ? i * RIDE_STEP : at;
      most = Math.max(most, -q.d);
    }
    return { at, past: most - w, slip: q.slip };
  });
  check('assisted, the other side of the trail is under a second away at any speed', across.every((q) => q.at > 0.4 && q.at < 0.95), across.map((q) => q.at.toFixed(2)).join(', '));
  /*
   * AND IN BETWEEN. The owner, 2026-12-24: "the steering is too binary, either
   * leaning or not leaning, its should scale better with the stick movement
   * ton the crottroller or key board length of time the key is held down". On
   * Assisted a sixth of a stick had been all of the lean there was. So: how far
   * over the bike has been, degrees, for a stick held at each of these, and for
   * a key held as long as each of those, seconds.
   */
  const over = (mode, how, keys) => {
    const q = onFlat(mode, 10, 2);
    let most = 0;
    let first = -1;
    for (let i = 0; i < 200 && q.down <= 0 && Math.abs(q.d) < 1.5; i += 1) {
      q.v = 10;
      q.step(hands({ steer: how(i * RIDE_STEP), keys }));
      first = first < 0 && q.turnRate > 0 ? i : first;
      most = Math.max(most, q.lean * 57.3);
    }
    return { most, first };
  };
  for (const mode of ['assist', 'manual']) {
    const sticks = [0.1, 0.25, 0.5, 0.75, 1].map((f) => over(mode, () => f, false));
    const L = sticks.map((q) => q.most);
    check(`${mode}: a stick further over is a bike further over, a quarter, a half and all of it each its own lean`, L.every((v, i) => !i || v > L[i - 1] * 1.12) && L[1] > L[4] * 0.12 && L[1] < L[4] * 0.45 && L[2] > L[4] * 0.35 && L[2] < L[4] * 0.75, `${L.map((v) => v.toFixed(0)).join(', ')} degrees at 10, 25, 50, 75 and 100%`);
    const held = [0.05, 0.1, 0.2, 1].map((f) => over(mode, (t) => (t < f ? 1 : 0), true));
    const K = held.map((q) => q.most);
    check(`${mode}: a key held longer is a bike further over, and a tap is a nudge`, K.every((v, i) => !i || v > K[i - 1] * 1.12) && K[0] < K[3] * 0.4 && K[2] < K[3] * 0.85, `${K.map((v) => v.toFixed(0)).join(', ')} degrees at 50, 100 and 200 ms and held`);
    check(`${mode}: and the least of them answers on the very next step`, sticks.concat(held).every((q) => q.first === 0));
  }
  check('and it settles there, with no weave', across.every((q) => q.past < 0.06), across.map((q) => q.past.toFixed(3)).join(', '));
}

/*
 * HANDS LIKE A PERSON'S: what the decent rider would do, a fifth of a second
 * late, a tenth wrong, and for the keys all or nothing. If this rider cannot
 * get down it, the fault is not the player's.
 */
function person(late, wrong, keys, seed) {
  let n = 0;
  const was = [];
  return (m, st) => {
    if (was.length % 24 === 0) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      n = (seed / 1073741824 - 1) * wrong;
    }
    was.push([st.steer, st.brake, st.pedal]);
    const [s, b, p] = was[Math.max(0, was.length - 1 - Math.round(late / RIDE_STEP))];
    const u = s + n;
    st.pedal = p;
    st.brake = keys ? Number(b > 0.3) : b;
    st.steer = keys ? Number(Math.abs(u) > (st.on ? 0.22 : 0.42)) * Math.sign(u) : Math.max(-1, Math.min(1, u));
    st.on = Boolean(st.steer);
    st.keys = keys;
  };
}
for (const id of HILLS_ASKED) {
  console.log(`${id}, by a person`);
  /* A dozen of them, for one is luck: whichever wrong it was that came at the
   * tightest corner decided it, and the hill had not changed. These hands do
   * nothing before they see it, which a person learns to, so some come off at
   * the worst corner there is: most of them never do. (Of the bike before
   * 2026-12-24, that passed with the one, five of the twelve on Plan du Loup.) */
  for (const keys of [false, true]) {
    const all = [11, 12, 13, 14].flatMap((seed) => [0.18, 0.2, 0.22].map((late) => run(id, 'manual', person(late, 0.1, keys, seed), 0.6)));
    const fell = all.filter((a) => a.crashes.length);
    const most = courseOf(id).open ? medalTimes(id, 'manual')[0] * 1.1 : 114 * courseOf(id).finishS;
    check(`by hand on ${keys ? 'the keyboard' : 'a stick'}, a fifth of a second late, most of a dozen riders never crash`, fell.length < 6 && all.every((a) => a.crashes.length || a.ms < most), `${12 - fell.length} of 12, ${(all[1].ms / 1000).toFixed(1)} s ${fell.flatMap((a) => a.crashes).join(', ')}`);
  }
  const weave = run(id, 'assist', (m, st, t) => {
    Object.assign(st, { pedal: 1, brake: 0, steer: Math.floor(t * 0.7) % 2 ? 1 : -1, keys: true, pop: false });
  });
  check('assisted, W held and weaving from side to side the whole way, no crash', weave.crashes.length === 0, `${(weave.ms / 1000).toFixed(1)} s ${weave.crashes.join(', ')}`);

  /* NOBODY IS STUCK: a rider who never touches the bars, by hand, is thrown
   * at every corner there is, and still sees the bottom of the hill. */
  const lost = run(id, 'manual', (m, st) => {
    Object.assign(st, { pedal: 1, brake: 0, steer: 0, pop: false });
  });
  check('by hand with only W held, thrown at every corner, the bottom is still reached', lost.m.s >= lost.m.course.finishS && lost.ms < 400 * lost.m.course.finishS && lost.crashes.length > 8, `${(lost.ms / 1000).toFixed(0)} s, ${lost.crashes.length} crashes`);
  const hands0 = new RideModel(courseOf(id), 'manual');
  const stuck = hands0.checks.filter((q) => q.v > 0).filter((q) => {
    /* put back there, and nothing but the pedal: over what it is for? */
    const l = hands0.course.legs.find((x) => q.s >= x.s0 && q.s < x.s1);
    if (!l.f || l.f.kind !== 'gap') {
      return false;
    }
    hands0.fresh();
    hands0.reset(q.s);
    hands0.v = q.v;
    while (!hands0.down && hands0.s < l.s1) {
      hands0.step(hands({ pedal: 1 }));
    }
    return hands0.down > 0;
  });
  check('and whoever is put back at a gap can clear it, by hand and with no hop', stuck.length === 0, stuck.map((q) => q.s.toFixed(0)).join(', '));
  /* A FALL COSTS SECONDS: at two hills it was a minute, back over half a
   * kilometre of trail with no straight in it. And from every place there is a
   * decent rider goes on from it, over whatever comes next. */
  {
    const hill = hands0.course;
    const backs = [...hands0.checks.map((q) => q.s), hill.finishS];
    const way = Math.max(...backs.slice(1).map((s, k) => s - backs[k]));
    check('and nobody is put back further than a few seconds of riding', way < (hill.open ? 80 : 200), `${way.toFixed(0)} m at the most, ${backs.length - 1} places`);
    const st = {};
    const again = RIDE_MODES.flatMap((mode) => {
      const m = new RideModel(hill, mode);
      return m.checks.map((q, k) => {
        m.fresh();
        m.check = k;
        m.respawn();
        const end = Math.min(q.s + 70, hill.finishS - 2);
        for (let n = 0; n < 240 * 40 && !m.down && m.s < end; n += 1) {
          riderSticks(m, 0.6, st);
          st.pop = false;
          m.step(st);
        }
        return m.down || m.s < end ? `${mode} ${q.s.toFixed(0)} ${m.why}` : '';
      }).filter(Boolean);
    });
    check('and from every one of those places a decent rider goes on', again.length === 0, again.join(', '));
  }

  /* EVERY GAP HAS ROOM IN IT: a rider an eighth slower than the assist
   * brings to it still clears it. */
  const c = courseOf(id);
  const gaps = c.legs.filter((l) => l.f && l.f.kind === 'gap');
  const came = gaps.map(() => 0);
  run(id, 'assist', (m, st) => {
    st.pop = false;
    gaps.forEach((l, i) => {
      if (!came[i] && m.s >= l.s0 + 0.2) {
        came[i] = m.v;
      }
    });
  });
  const room = gaps.map((l, i) => {
    for (const k of [0.7, 0.75, 0.8, 0.85, 0.875, 0.9, 0.95, 1]) {
      const m = new RideModel(c, 'assist');
      m.reset(l.s0 + 0.2);
      m.v = came[i] * k;
      while (!m.down && m.s < l.s1) {
        m.step(hands({ pedal: 1 }));
      }
      if (!m.down) {
        return k;
      }
    }
    return 2;
  });
  check('every gap clears with an eighth of the speed gone', room.every((k) => k <= 0.875), gaps.map((l, i) => `${l.name} ${Math.round(room[i] * 100)}%`).join(', '));
}

/*
 * WHAT IT IS RIDDEN FOR. Holding the pedal down and nothing else gets a
 * rider down on Assisted, with no medal for it: the corners and the jumps
 * each have to be worth one, and both of them gold.
 */
/*
 * A WHIP. The owner, 2026-12-24: "there should be a way to whip a jump but
 * turning hard just before the lip like iRL". So every hill's six longest
 * jumps, come to straight, and the bars over in the last third of a second;
 * and whichever of them is thrown furthest, every other way there is.
 */
console.log('\nwhips');
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  const plain = new RideModel(c, 'assist');
  const all = [];
  let from = null;
  while (plain.s < c.finishS) {
    const was = plain.air;
    const v = plain.v;
    plain.step(hands({ pedal: 1 }));
    if (!was && plain.air) {
      from = { s: plain.s, v };
    } else if (was && !plain.air && from) {
      all.push({ ...from, ms: plain.landed });
    }
  }
  let best = null;
  const go = (mode, when, steer) => {
    const m = new RideModel(c, mode);
    const st = {};
    m.reset(Math.max(0.5, best.s - 40));
    m.v = best.v * 0.95;
    let out = 0;
    let left = false;
    for (let t = 0; t < 12 && m.s < best.s + 70 && m.down <= 0; t += RIDE_STEP) {
      const lead = (best.s - m.s) / best.v;
      /* there as fast as the pedal alone was, and by hand by the same hands */
      m.v = left ? m.v : Math.min(m.v, best.v);
      Object.assign(st, hands({ pedal: 1 }));
      if (mode === 'manual' && !left && lead > when[0]) {
        riderSticks(m, 0.8, st);
        Object.assign(st, { hop: false, flip: 0, pop: false });
      }
      if (!left && lead < when[0] && lead > when[1]) {
        st.steer = steer;
      }
      const was = m.air;
      m.step(st);
      if (!was && m.air && m.s > best.s - 1.5 && !left) {
        left = true;
        out = 0;
      }
      out = left && Math.abs(m.whip) > Math.abs(out) ? m.whip : out;
      if (left && was && !m.air) {
        /* a skip over a stone is not the jump */
        if (m.landed >= 280) {
          break;
        }
        left = false;
      }
    }
    return { out: out * 57.3, land: m.whip * 57.3, why: m.down > 0 ? m.why : '' };
  };
  const last = [0.3, -1];
  const six = all.sort((a, b) => b.ms - a.ms).slice(0, 6).map((j) => {
    best = j;
    return { j, out: Math.abs(go('assist', last, 1).out) };
  }).sort((a, b) => b.out - a.out);
  best = six[0].j;
  const hard = go('assist', last, 1);
  const other = go('assist', last, -1);
  const half = go('assist', last, 0.5);
  const soon = go('assist', [0.9, 0.55], 1);
  const none = go('assist', last, 0);
  const own = go('manual', last, 1);
  const say = `${hard.out.toFixed(0)}, ${other.out.toFixed(0)}, half ${half.out.toFixed(0)}, soon ${soon.out.toFixed(0)}, landed ${hard.land.toFixed(1)}, by hand ${own.out.toFixed(0)} and landed ${own.land.toFixed(0)} ${hard.why}`;
  check(`${id}: turned hard at the lip the back comes round, whichever way it was turned`, Math.abs(hard.out) > 25 && hard.out * other.out < 0 && Math.abs(other.out) > 25, say);
  check(`${id}: and there is more than one jump to do it off`, six.filter((q) => q.out > 15).length >= 2, six.map((q) => q.out.toFixed(0)).join(', '));
  check(`${id}: half the turn is a small one, and none, or one long before the lip, is nothing`, Math.abs(half.out) < Math.abs(hard.out) * 0.6 && Math.abs(none.out) < 2 && Math.abs(soon.out) < Math.abs(hard.out) * 0.4);
  check(`${id}: on Assisted it is straight again to land, and by hand that is the rider's to do`, !hard.why && Math.abs(hard.land) < 4 && Math.abs(own.land) > Math.abs(hard.land) + 2);
}

/* HELD OUT BY HAND over a jump of any size the back goes to one side and comes
 * home. On one of about half a second it went from side to side every few steps
 * till the ground, and the rider with it. */
console.log('\na whip held by hand');
for (const id of HILLS_ASKED) {
  const m = new RideModel(courseOf(id), 'assist');
  const st = {};
  let was = 0;
  let snaps = 0;
  let held = 0;
  let jumps = 0;
  let side = 1;
  let quick = 0;
  for (let t = 0; t < 300 && m.s < m.course.finishS; t += RIDE_STEP) {
    riderSticks(m, 0.8, st);
    Object.assign(st, { hop: false, flip: 0, pop: false, whip: m.air ? side : 0 });
    const flew = m.air;
    m.step(st);
    if (!flew && m.air) {
      jumps += 1;
      side = -side;
      held = 0;
    }
    if (m.air && flew) {
      quick = Math.max(quick, Math.abs(m.whip - was) / RIDE_STEP);
      snaps += Math.abs(m.whip) > 0.2 && Math.sign(m.whip) === -Math.sign(held) ? 1 : 0;
      held = Math.abs(m.whip) > 0.2 ? m.whip : held;
    }
    was = m.whip;
  }
  check(`${id}: it goes out to one side and comes home, on every jump there is`, jumps > 5 && snaps === 0 && quick < 14, `${jumps} jumps, ${snaps} times across, ${quick.toFixed(1)} rad/s at the most`);
}

/* A GHOST is the run it was made of, small enough to send, and nothing that is
 * not a run is one: the board asks with the same file. */
console.log('\nghosts');
for (const id of HILLS_ASKED) {
  const take = [];
  let k = 0;
  const p = {};
  const { m, ms } = run(id, 'assist', (q, st, t) => {
    if (k % 4 === 0) {
      q.pose(p);
      take.push({ t: Math.round(t * 1000), s: p.s, d: p.d, y: p.y, pitch: p.pitch, roll: p.roll, yaw: p.yaw, whip: p.whip, flip: p.flip, tuck: p.tuck, air: p.air, down: q.down });
    }
    k += 1;
  });
  const tape = tapeOfTake(take, m.course, ms);
  const g = ghostOn(tape, m.course);
  const at = {};
  let far = 0;
  for (const q of take) {
    if (g && q.t > 200 && q.t < ms - 400 && ghostAt(g, q.t, at)) {
      far = Math.max(far, Math.hypot(at.s - q.s, at.d - q.d, at.y - q.y));
    }
  }
  check(`${id}: a run is a ghost, and rides where the run did`, Boolean(g) && tapeWrong(tape, ms) === '' && far < 0.35 && tape.length < TAPE_CHARS, `${far.toFixed(2)} m out at the most, ${(tape.length / 1024).toFixed(0)} KB`);
  check(`${id}: and not of another time, nor of half the track, nor on another one`, tapeWrong(tape, ms - 4000) !== '' && tapeWrong(tapeOfTake(take.slice(0, take.length >> 1), m.course, ms / 2), ms / 2) !== '' && tapeWrong(`${tape}!`, ms) !== '' && ghostOn(tape, { finishS: m.course.finishS + 30 }) === null);
}

/* A BEND IS THE RIDER'S. Nothing done about it on Assisted, the bike is on the
 * outside of it by the way out and still on the trail; leaned into, it is on
 * the inside. By hand nobody is taken round. */
console.log('\na bend left alone');
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  const ride = (mode, steer) => {
    const m = new RideModel(c, mode);
    m.fresh();
    const st = { pedal: 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: true };
    let out = 0;
    let n = 0;
    let fell = 0;
    for (let q = 0; q < 240 * 110 && m.s < c.finishS; q += 1) {
      const b = m.bendAbout(m.s, 1);
      const past = m.bendAbout(m.s - m.v * 0.4, 1);
      st.steer = steer && Math.abs(b) > 0.02 ? Math.sign(b) * steer : 0;
      const was = m.down > 0;
      m.step(st);
      fell += m.down > 0 && !was ? 1 : 0;
      /* on the way out of one that was worth leaning for, which is where a
       * bike is that ran wide */
      if (!m.air && !(m.down > 0) && Math.abs(past) * m.v * m.v > 5 && Math.abs(b) < Math.abs(past)) {
        out += (m.d * Math.sign(past)) / m.halfAt(m.s, legAt(c, m.s));
        n += 1;
      }
    }
    return { out: out / Math.max(1, n), n, fell };
  };
  const none = ride('assist', 0);
  const half = ride('assist', 0.3);
  const lean = ride('assist', 0.8);
  const hand = ride('manual', 0);
  check(`${id}: left alone a bend runs wide on Assisted and stays on, a little lean holds the middle and more has the inside`, none.n > 200 && none.out > 0.1 && none.out < 0.6 && half.out < none.out - 0.1 && lean.out < half.out - 0.1 && !none.fell && !lean.fell, `${none.out.toFixed(2)}, ${half.out.toFixed(2)}, ${lean.out.toFixed(2)} of the way out, ${none.fell} falls`);
  check(`${id}: and by hand it goes straight on, and off`, hand.fell > 2, String(hand.fell));
}

/* THE GROUND IS THE GROUND THAT IS THERE: what a rider hears, is shaken by and
 * throws up went by where the bend began, and boards gave dust. */
console.log('\nthe ground under the wheels');
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  if (c.open) {
    const wrong = [];
    const kinds = new Set();
    for (let s = 1; s < c.finishS; s += 1) {
      const k = surfaceOf(c, legAt(c, s), false, s).kind;
      kinds.add(k);
      if (k !== c.groundAt(s)) {
        wrong.push(s);
      }
    }
    check(`${id}: what is ridden on is what is there, every metre of it`, wrong.length === 0 && kinds.size > 1, `${wrong.length} wrong, ${[...kinds].join(' ')}`);
  }
}

/* THE LESSON KEEPS OUT OF THE WAY (src/game/lesson.js): the first card waits
 * for whoever is reading it, and one that nobody does what it says goes, the
 * hill is clear for a moment, and the next has its turn. */
{
  console.log('\nthe lesson, by somebody who does none of it');
  const g = { state: 'wait', model: { v: 0, air: false, down: 0, load: 0, turnRate: 0, bend: 0, s: 0, cornerSpeed: () => 99 } };
  const P = { lesson: 0 };
  const L = new Lesson(RIDE_MOVES, P, 8);
  const go = (secs, each = () => {}) => {
    for (let q = 0; q < secs * 60; q += 1) {
      L.look(g, 1 / 60);
      each(L.now ? L.now.id : '');
    }
  };
  go(30);
  const first = L.now && L.now.id;
  g.state = 'run';
  g.model.v = 9;
  L.gas = 1;
  const up = {};
  let clear = 0;
  go(90, (id) => {
    up[id] = (up[id] || 0) + 1 / 60;
    clear += id ? 0 : 1 / 60;
  });
  check('the first card waits, and no other is up for more than eight seconds of a ride', first === 'go' && ['steer', 'brake', 'jump', 'pump'].every((id) => up[id] > 7 && up[id] < 9) && up.view < 10, JSON.stringify(up));
  check('and when each has had its turn the hill is clear, with nothing learnt that was not done', clear > 40 && !L.now && !L.over && !L.done.has('steer') && !L.done.has('jump'), `${clear.toFixed(0)} s clear, ${[...L.done].join(' ')}`);
  L.ran();
  L.again();
  go(4);
  check('on the next run it asks for the same again', L.now && L.now.id === 'steer', String(L.now && L.now.id));
  const M = new Lesson(RIDE_MOVES, { lesson: 0 });
  M.did('go');
  for (let q = 0; q < 60 * 30; q += 1) {
    M.look(g, 1 / 60);
  }
  check('and in a car, which did not ask for that, it stays until it is done', M.now && M.now.id === 'steer', String(M.now && M.now.id));
}

console.log('\nmedals, tight lines and flow');
const pedalOnly = (m, st) => {
  Object.assign(st, { pedal: 1, brake: 0, steer: 0, whip: 0, pop: false, keys: true });
};
const inside = (m, st) => {
  const near = legAt(m.course, m.s + m.v * 0.5).turn || legAt(m.course, m.s).turn || 0;
  st.steer = Math.sign(near) * 0.9;
};
const jumps = (m, st) => {
  const f = m.lips.find((q) => q.s > m.s);
  const d = f ? f.s - m.s : 1e9;
  st.hop = !m.air && d < m.v * 0.45 && d > 1.2;
  st.flip = m.air && m.airMs > 30 && m.airLeft() > 0.72 ? 1 : 0;
};
for (const id of HILLS_ASKED) {
  const T = (...h) => run(id, 'assist', (m, st) => {
    pedalOnly(m, st);
    h.forEach((k) => k(m, st));
  });
  const c = courseOf(id);
  const n = (r) => medalsOf(id, 'assist', r.ms);
  const plain = T();
  const lines = T(inside);
  const air = T(jumps);
  const both = T(inside, jumps);
  check(`${id}: the pedal and nothing else gets down, and is no medal`, n(plain) === 0 && plain.crashes.length === 0, String(plain.ms));
  check(`${id}: the corners alone, or the jumps alone, are one`, n(lines) >= 1 && (c.open ? air.ms < plain.ms : n(air) >= 1) && n(lines) < 3 && n(air) < 3, `${lines.ms} ${air.ms}`);
  check(`${id}: the two together are gold, with something in hand`, n(both) === 3 && both.ms < medalTimes(id, 'assist')[2] - 200, String(both.ms));
  check(`${id}: a corner held on the inside is paid as one`, lines.tricks.filter((q) => q === 'Tight line').length >= 5 && !plain.tricks.includes('Tight line'), lines.tricks.join(', '));
  check(`${id}: linked, the same things are worth far more`, both.m.style > 3 * plain.m.style && both.m.flowTop === 5 && plain.m.flowTop === 1, `${plain.m.style} ${both.m.style}, ${plain.m.flowTop} and ${both.m.flowTop} deep`);
  const slow = run(id, 'manual', null, 0.3);
  const quick = run(id, 'manual', null, 0.8);
  check(`${id}: by hand, careful is bronze or better and quick is silver`, medalsOf(id, 'manual', slow.ms) >= 1 && medalsOf(id, 'manual', quick.ms) === 2, `${slow.ms} ${quick.ms}`);
}
/*
 * WHAT A FIRST TIMER DOES: holds the key over at the boards, and then the
 * brake and the key to a standstill. Nothing was felt of the first, on
 * Assisted, and the second was paid as a drift.
 */
for (const mode of ['assist', 'manual']) {
  const at = (keys, from, secs) => {
    const m = new RideModel(courseOf('dhsteps'), mode);
    m.reset(from);
    m.v = 12;
    const out = { m, hits: 0, rub: 0, paid: [], v: 12 };
    for (let t = 0; t < secs && !(m.down > 0); t += RIDE_STEP) {
      m.step(hands({ keys: true, ...(typeof keys === 'function' ? keys(m, t) : keys) }));
      out.hits += m.event === 'brush' || m.event === 'wobble' || m.event === 'crash' ? 1 : 0;
      out.rub += m.scrape ? RIDE_STEP : 0;
      out.paid.push(...m.tricks.map((q) => q.name));
      m.tricks.length = 0;
    }
    return out;
  };
  const free = at((m) => {
    const st = {};
    riderSticks(m, 0.6, st);
    return st;
  }, 60, 1.28);
  const into = [1, -1].map((steer) => at({ pedal: 1, steer }, 60, 1.28));
  check(`${mode}: held over at the boards, they are felt, and cost speed`, free.hits === 0 && into.every((q) => q.hits >= 1 && q.hits < 4 && (q.rub > 0.05 || q.m.down > 0) && q.m.v < free.m.v - 0.8), into.map((q) => `${q.hits} knocks, ${q.rub.toFixed(2)} s along them, ${q.m.v.toFixed(1)} of ${free.m.v.toFixed(1)} m/s`).join('; '));
  const skid = at({ brake: 1, steer: -1 }, 60, 5);
  const slide = at((m, t) => ({ pedal: t > 0.8 ? 1 : 0, brake: t < 0.8 ? 1 : 0, steer: t < 0.8 ? -0.6 : 0 }), 60, 2.5);
  check(`${mode}: a slide held to a standstill is a skid and is paid nothing, one ridden out of is a drift`, skid.m.v < 0.5 && !skid.paid.includes('Drift') && slide.paid.includes('Drift'), `${skid.paid.join(' ') || 'nothing'} and ${slide.paid.join(' ')}`);
}
/* WHAT THE SPLITS ARE AGAINST: the medal's own time, spread down the hill as
 * somebody rode it and not evenly. Nobody is drawn on it. */
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  const marks = c.zones.filter((z) => z.s0 > 20 && z.s0 < c.finishS - 10).map((z) => ({ s: z.s0 }));
  const all = ['assist', 'manual'].flatMap((mode) => [0, 1, 2].map((n) => paceOf(c, mode, n, marks)));
  check(`${id}: every medal can be ridden, near its own time and not stretched to it by more than a twentieth or so`, all.every((r) => r && Math.abs(r.ms / r.rode - 1) < 0.07), all.map((r) => (r.ms / r.rode).toFixed(3)).join(' '));
  check(`${id}: its splits come in order, the better medal sooner at the last of them`, all.every((r, i) => r.splits.length === marks.length && r.splits.every((v, k) => v > (k ? r.splits[k - 1] : 0)) && r.splits[marks.length - 1] < r.ms && (i % 3 === 0 || r.splits[marks.length - 1] < all[i - 1].splits[marks.length - 1])));
  check(`${id}: one is made once, and there is no fourth medal`, paceOf(c, 'assist', 1, marks) === all[1] && paceOf(c, 'assist', 3, marks) === null);
  /* A RACE DAY (src/game/raceday.js): two hundred of them on every track, for
   * somebody new, somebody in the middle and somebody past gold. */
  const { default: film } = await import(`../src/maps/downhill/film/${id}.js`);
  const field = fieldOf(paceOf(c, 'assist', 2, marks), { gold: 1, bronze: 2, seed: 3 });
  check(`${id}: all five who are filmed are at a race day, and each has a run down it with no fall, to be seen in`, [...field.down, ...field.coming].filter((r) => r.star).map((r) => r.name).sort().join() === WHO.map((w) => w[0]).sort().join()
    && WHO.every((w, n) => film.some((r) => r.who === n && !r.falls.length)));
  for (const mode of ['assist', 'manual']) {
    const pace = paceOf(c, mode, 2, marks);
    const [bronze, , gold] = medalTimes(id, mode);
    const bad = [];
    let leads = 0;
    let after = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const best = [0, bronze * 1.04, (bronze + gold) / 2, gold * 0.99][seed % 4];
      const F = fieldOf(pace, { gold, bronze, best, seed });
      const every = [...F.down, ...F.coming];
      const T = tableOf(F, best || bronze, 2);
      const lead = leadOf(F.down);
      const first = Math.min(...every.map((r) => r.ms));
      if (F.down.length !== 9 || F.coming.length !== 2 || new Set(every.map((r) => r.name)).size !== 11) {
        bad.push(`${seed} who`);
      }
      if (every.some((r) => r.splits.length !== marks.length || r.splits.some((t, i) => t <= (i ? r.splits[i - 1] : 0)) || r.splits[r.splits.length - 1] >= r.ms)) {
        bad.push(`${seed} splits`);
      }
      /* won by a good run and never out of reach: nobody is quicker than a
       * fiftieth under what this rider has done, or than bronze for one who
       * has done nothing, and the last is no walk */
      if (first < (best || bronze) * 0.98 - 1 || Math.max(...every.map((r) => r.ms)) > first * 1.09) {
        bad.push(`${seed} times ${(first / 1000).toFixed(1)}`);
      }
      if (T.length !== 12 || T.some((r, i) => i && r.ms < T[i - 1].ms) || T.filter((r) => r.you).length !== 1 || !rowsOf(T, 6).some((r) => r.you) || rowsOf(T, 6).length !== 6
        || T.find((r) => r.you).place !== placeAt(every, marks.length, best || bronze)) {
        bad.push(`${seed} table`);
      }
      const at = every.map((r) => r.splits[Math.floor(marks.length / 2)]);
      leads += at.indexOf(Math.min(...at)) !== every.findIndex((r) => r.ms === first) ? 1 : 0;
      after += F.coming.some((r) => r.ms < lead.ms) ? 1 : 0;
    }
    const twice = JSON.stringify(fieldOf(pace, { gold, bronze, seed: 5 })) === JSON.stringify(fieldOf(pace, { gold, bronze, seed: 5 }));
    check(`${id}, ${mode}: a race day has nine down and two to come, in times this rider can beat`, bad.length === 0 && twice, bad.slice(0, 4).join(', '));
    check(`${id}, ${mode}: and it is open: who leads half way does not always win, and the hot seat is not always safe`, leads > 20 && leads < 160 && after > 60 && after < 190, `${leads} and ${after} of 200`);
  }
}

/*
 * ONE ON THE TRACK AT A TIME, in a room (src/game/rideturns.js): the owner,
 * 2026-12-23, "one rider at a time only, its a time trial". Every page looks
 * at the others' bikes and decides for itself, so what is run here is two and
 * three of those pages against each other, a tenth of a second late as the
 * wire is, each with its foot on the pedal the whole time.
 */
console.log('\nthe springs, the body and the skeleton');
/*
 * What the bike looks like over the ground (shocks.js, rig.js): the whole of a
 * run ridden with it, and asked at every step what a picture would show.
 * Nothing in the ride reads any of it, so this is the only thing that would
 * notice a wheel in the ground or a leg that got longer.
 */
/* from the ankle to the pedal and from the wrist to the grip */
const SOLE = Math.hypot(...ANKLE);
const PALM = Math.hypot(...WRIST);
const STILL = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  const m = new RideModel(c, 'manual');
  const S = new Shocks();
  const st = {};
  const u = {};
  const bones = new Float32Array(BONES.length * 16);
  const seen = {
    fork: 0, shock: 0, deep: 0, body: 0, sunk: 0, limb: 0, wheel: 0, odd: 0, jump: 0, twitch: 0,
  };
  const AT = new Float32Array(39);
  const kept = [];
  const fell = [];
  let down = 0;
  let was = 0;
  let n = 0;
  let before = null;
  const drop = [];
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let t = 0; m.s < c.finishS && t < 420; t += RIDE_STEP) {
    riderSticks(m, 0.8, st);
    m.step(st);
    n += 1;
    if (m.down > 0) {
      S.reset();
      before = null;
      kept.length = 0;
      was = m.v;
      continue;
    }
    beneath(c, m.s, m.d, m.y + m.rise, m.pitch, u);
    S.go(RIDE_STEP, {
      v: m.v, vy: m.vy, ax: (m.v - was) / RIDE_STEP, front: u.front, rear: u.rear, air: m.air, down: m.air ? m.y - c.surf(m.s) : 0, roll: -m.lean, yaw: 0, pitch: m.pitch, steer: -m.bar * 0.3, bend: m.bend || 0, brake: m.braking, pedal: m.pedalling, load: m.load, flip: 0,
    });
    S.turn(RIDE_STEP, m.v * RIDE_STEP, m.pedalling > 0);
    was = m.v;
    seen.odd += KEEPS.some((k) => !Number.isFinite(S[k])) ? 1 : 0;
    seen.fork = Math.max(seen.fork, S.fork);
    seen.shock = Math.max(seen.shock, S.shock);
    seen.deep += S.fork > 0.97 ? 1 : 0;
    seen.body = Math.max(seen.body, Math.abs(S.heave), Math.abs(S.hipY), Math.abs(S.chestY));
    if (!m.air) {
      seen.sunk = Math.max(seen.sunk, Math.min(0.26, u.front) - S.front, Math.min(0.26, u.rear) - S.rear);
    }
    if (n % 4 === 0) {
      /* NOTHING TWITCHES: what a knee or a foot does from one picture to the
       * next is what it did before that, give or take. A leg let go dead
       * straight and a foot sent home when the pedals stopped each went ten
       * centimetres in one picture (2026-12-25). */
      pose(bones, S, -m.bar * 0.3, 0);
      jointsNow(AT, STILL);
      /* (a landing is meant to be felt, and so is the foot of a wall: a leg
       * folds as fast as it fell) */
      fell.push(m.vy);
      down = m.air || m.vy - fell[Math.max(0, fell.length - 10)] > 4 ? n : down;
      if (kept.length === 2) {
        for (let i = 27; i < 39; i += 3) {
          const by = Math.hypot(...[0, 1, 2].map((k) => AT[i + k] - 2 * kept[1][i + k] + kept[0][i + k]));
          if (by > seen.twitch && n - down > 45) {
            seen.twitch = by;
            seen.where = `${m.s.toFixed(1)} ${i / 3}${m.air ? ' air' : ''}`;
          }
        }
        kept.shift();
      }
      kept.push(Float32Array.from(AT));
    }
    if (n % 40 === 0) {
      const p = { ...REST };
      KEEPS.forEach((k) => {
        p[k] = S[k];
      });
      pose(bones, p, -m.bar * 0.3, 0);
      for (const s of ['R', 'L']) {
        seen.limb = Math.max(seen.limb, Math.abs(far(jointNow(`thigh${s}`), jointNow(`shin${s}`)) - THIGH), Math.abs(far(jointNow(`upper${s}`), jointNow(`fore${s}`)) - UPPER), far(jointNow(`shin${s}`), jointNow(`foot${s}`)) - SHIN - SOLE, far(jointNow(`fore${s}`), jointNow(`hand${s}`)) - FORE - PALM);
      }
      for (const s of ['R', 'L']) {
        drop.push(Math.asin(Math.max(-1, Math.min(1, (jointNow(`upper${s}`)[1] - jointNow(`fore${s}`)[1]) / UPPER))) * 57.3);
      }
      seen.wheel = Math.max(seen.wheel, Math.abs(jointNow('wheelF')[1] - 0.37 - S.front), Math.abs(jointNow('wheelR')[1] - 0.37 - S.rear));
      seen.odd += bones.some((v) => !Number.isFinite(v)) ? 1 : 0;
      const head = jointNow('head');
      seen.jump = before ? Math.max(seen.jump, far(head, before) * 6) : seen.jump;
      before = head;
    }
  }
  const say = Object.entries(seen).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k} ${v.toFixed(3)}`).join(', ');
  check(`${id}: both ends use what travel they have, and are not on their stops`, seen.fork > 0.8 && seen.shock > 0.8 && seen.deep / n < 0.02, `${say} in ${n}`);
  check(`${id}: a wheel on the ground is never in it, and is drawn where it is`, seen.sunk < 1e-6 && seen.wheel < 0.03);
  check(`${id}: the body stays on the bike, and no arm or leg changes length`, seen.body < 0.7 && seen.limb < 0.02 && seen.jump < 6 && seen.odd === 0);
  check(`${id}: and no knee or foot goes anywhere all at once`, seen.twitch < 0.075, `${(seen.twitch * 100).toFixed(1)} cm at ${seen.where}`);
  /* the elbows were out level with the shoulders, which is a scarecrow */
  drop.sort((a, b) => a - b);
  const hangs = [0.05, 0.5].map((q) => drop[Math.floor(q * drop.length)]);
  check(`${id}: the arms hang from the shoulders to the bars, and never stand out from them`, hangs[0] > 2 && hangs[1] > 20, `an upper arm ${hangs[1].toFixed(0)} degrees under level, ${hangs[0].toFixed(0)} at the least`);
}
{
  /*
   * THE BODY IN A CORNER AND IN A WHIP. The owner, 2026-12-24: "the riders
   * body and bike is not moving naturally". A bike is leaned under its rider,
   * who stays the more upright of the two and looks round the corner before
   * there is any of it: the head, then the shoulders, then the hips. And in a
   * whip the bike goes round and the chest and the head do not. `o` as
   * Shocks.go has it: roll and bend right positive, yaw and steer left.
   */
  const o = {
    v: 11, vy: 0, ax: 0, front: 0, rear: 0, air: false, down: 0, roll: 0, yaw: 0, pitch: 0, steer: 0, bend: 0, ahead: 0, brake: 0, pedal: 0, load: 0, flip: 0,
  };
  for (const side of [1, -1]) {
    const S = new Shocks();
    const at = { head: 0, chest: 0, hips: 0 };
    for (let i = 0; i < 180; i += 1) {
      const t = i / 60;
      const lean = Math.min(1, Math.max(0, (t - 0.5) / 0.35));
      S.go(1 / 60, { ...o, roll: side * lean * 0.75, bend: side * lean * 0.12, ahead: side * (t > 0.1 ? 0.12 : 0) });
      at.head = at.head || (-side * S.lookYaw > 0.35 ? t : 0);
      at.chest = at.chest || (-side * S.twist > 0.2 ? t : 0);
      at.hips = at.hips || (-side * S.hips > 0.12 ? t : 0);
    }
    const name = side > 0 ? 'right' : 'left';
    check(`into a ${name} hander the head turns first, then the shoulders, then the hips, and the head before the bike leans`, at.head > 0 && at.head < 0.5 && at.head < at.chest && at.chest < at.hips, `${at.head.toFixed(2)}, ${at.chest.toFixed(2)} and ${at.hips.toFixed(2)} s, leaned from 0.50`);
    /* how far over the line from the hips to the shoulders is, of the world */
    const p = { ...REST };
    KEEPS.forEach((k) => {
      p[k] = S[k];
    });
    pose(new Float32Array(BONES.length * 16), p, 0, 0);
    const h = jointNow('pelvis');
    const q = jointNow('chest');
    const mid = [(h[1] + q[1]) / 2, (h[2] + q[2]) / 2];
    /* the middle of the body, off the bike's own middle, is to the outside */
    check(`and leaned over to the ${name} the body is to the outside of the bike, and the more upright`, side * mid[1] < -0.06 && side * S.roll2 < -0.2 && -side * S.lookRoll > 0.4 && side * S.knees > 0.6, `${(mid[1] * 100).toFixed(0)} cm`);
    const W = new Shocks();
    for (let i = 0; i < 40; i += 1) {
      W.go(1 / 60, { ...o, air: true, down: 2, yaw: side * 1.1, roll: -side * 0.8 });
    }
    check(`in a whip the bike goes round to the ${side > 0 ? 'left' : 'right'}, and the chest half as far and the head hardly`, -side * (W.twist + W.hips * 0) > 0.55 && -side * W.lookYaw > 0.9 && Math.abs(1.1 + side * W.lookYaw) < 0.25, `${(W.twist * 57.3).toFixed(0)} and ${(W.lookYaw * 57.3).toFixed(0)} of ${(side * 63).toFixed(0)} degrees`);
  }
}
{
  /*
   * NOBODY HOLDS STILL. Seen from behind on the first straight of Sakamichi,
   * a rider with level feet was a statue on wheels: over any second and a half
   * of it the bike goes over and back under them, the hips the other way and
   * the knees give and take, and for eyes in that helmet hardly any of it.
   */
  const go = (inside) => {
    const S = new Shocks();
    S.inside = inside;
    const o = {
      v: 12.5, vy: 0, ax: 0, front: 0, rear: 0, air: false, down: 0, roll: 0, yaw: 0, pitch: -0.1, steer: 0, bend: 0, ahead: 0, brake: 0, pedal: 0, load: 0, flip: 0, stunt: 0,
    };
    const rows = [];
    for (let i = 0; i < 720; i += 1) {
      S.go(1 / 60, o);
      if (i >= 120) {
        rows.push([S.rock, S.hipZ, S.chestZ, S.hipY - S.heave]);
      }
    }
    const least = [9, 9, 9, 9];
    const most = [0, 0, 0, 0];
    for (let a = 0; a + 90 <= rows.length; a += 15) {
      for (let k = 0; k < 4; k += 1) {
        const q = rows.slice(a, a + 90).map((r) => r[k]);
        const w = Math.max(...q) - Math.min(...q);
        least[k] = Math.min(least[k], w);
        most[k] = Math.max(most[k], w);
      }
    }
    return { least, most };
  };
  const out = go(false);
  const eyes = go(true);
  check('on a straight with level feet they never hold still: the bike works under them, and the hips, the shoulders and the knees with it', out.least[0] > 0.08 && out.least[1] > 0.04 && out.least[2] > 0.02 && out.least[3] > 0.015 && out.most[0] < 0.4 && out.most[1] < 0.3, `${out.least.map((q) => q.toFixed(3)).join(', ')} at the least, ${out.most.map((q) => q.toFixed(3)).join(', ')} at the most`);
  check('and hardly any of it for eyes that are in that helmet', eyes.most[0] < 0.1, eyes.most[0].toFixed(3));
}
{
  /*
   * A JUMP WITH THE WHOLE BODY. The owner, 2026-12-24: "keep refining the
   * animation and movement". Down on the bike before the lip and up off it,
   * long legs as it leaves, the bike pulled up under them on the way over,
   * the legs out again for the ground, and folded by it. It was one held
   * pose from the lip to the landing.
   */
  const jump = (hz) => {
    const S = new Shocks();
    const out = {};
    const flight = 1.2;
    const lip = [{ a: 0, b: 13 }];
    let low = 0;
    for (let i = 0; i < hz * 3.4; i += 1) {
      const t = i / hz - 1.2;
      const air = t >= 0 && t < flight;
      const vy = air ? 5 - 9.81 * t : (t < 0 ? 2.2 : -3.4);
      const y = 5 * t - 4.905 * t * t;
      const ready = t < 0 ? primed(lip, t * 11, 11) : -1;
      S.go(1 / hz, {
        v: 11, vy, ax: 0, front: 0, rear: 0, air, down: air ? Math.max(0, y + 1.1 * t) : 0, roll: 0, yaw: 0, pitch: Math.max(-0.4, Math.min(0.3, vy / 15)), steer: 0, bend: 0, ahead: 0, brake: 0, pedal: 0, load: Math.max(0, ready) * 0.8, flip: 0,
      });
      const legs = S.hipY - S.heave;
      out.load = t < 0 ? Math.min(out.load || 0, legs) : out.load;
      out.off = t > 0 && t < 0.25 ? Math.max(out.off ?? -1, legs) : out.off;
      out.over = air ? Math.min(out.over || 0, legs) : out.over;
      out.meet = air ? legs : out.meet;
      low = t >= flight ? Math.min(low, legs) : low;
      const before = S.crank;
      S.turn(1 / hz, 11 / hz, !air);
      out.early = t > flight && t < flight + 0.35 ? Math.max(out.early || 0, Math.abs(S.crank - before)) : (out.early || 0);
    }
    out.land = low;
    out.after = S.hipY - S.heave;
    return out;
  };
  const by = [30, 60, 144].map(jump);
  const said = by.map((q) => ['load', 'off', 'over', 'meet', 'land', 'after'].map((k) => (q[k] * 100).toFixed(0)).join(' ')).join(' | ');
  check('into a lip they get down on the bike, and are up off it as it leaves', by.every((q) => q.load < -0.09 && q.off > q.load + 0.08), `legs, cm: ${said}`);
  check('over the top the bike is up under them, and their legs are out again for the ground', by.every((q) => q.over < q.off - 0.12 && q.meet > q.over + 0.12), said);
  check('and the landing folds them and they stand up out of it', by.every((q) => q.land < q.meet - 0.15 && q.after > q.land + 0.1), said);
  check('and nobody pedals while they are down in it', by.every((q) => q.early < 0.06), by.map((q) => q.early.toFixed(3)).join(' '));
  check('and it is one jump at thirty pictures a second or a hundred and forty four', ['load', 'off', 'over', 'land'].every((k) => Math.max(...by.map((q) => q[k])) - Math.min(...by.map((q) => q[k])) < 0.05), said);
  check('a hop, a lip still far off and the end of the course are no reason to get ready', primed([{ a: 10, b: 12 }], 5, 11) === -1 && primed([{ a: 60, b: 80 }], 5, 11) === -1 && primed([], 5, 11) === -1);
}
{
  /* let alone it stands still, at the height it was built at */
  const S = new Shocks();
  const o = {
    v: 0, vy: 0, ax: 0, front: 0, rear: 0, air: false, down: 0, roll: 0, yaw: 0, pitch: 0, steer: 0, bend: 0, brake: 0, pedal: 0, load: 0, flip: 0,
  };
  S.go(1 / 60, o);
  S.heave = -0.1;
  S.tilt = 0.1;
  S.hipY = -0.25;
  for (let i = 0; i < 240; i += 1) {
    S.go(1 / 60, o);
  }
  const off = Math.max(...KEEPS.filter((k) => k !== 'crank' && k !== 'elbows').map((k) => Math.abs(S[k])));
  check('pushed down and let go, the bike and its rider come back up and stop', off < 0.004, off.toFixed(4));
  /* and a frame rate is no part of it */
  const ride = (hz) => {
    const q = new Shocks();
    let top = 0;
    for (let i = 0; i < hz * 2; i += 1) {
      const x = (i / hz) * 8;
      q.go(1 / hz, { ...o, v: 8, front: 0.06 * Math.max(0, Math.sin(x + 0.8)), rear: 0.06 * Math.max(0, Math.sin(x - 0.45)) });
      top = Math.max(top, Math.abs(q.heave));
    }
    return top;
  };
  const [slow, fast] = [ride(40), ride(144)];
  check('forty pictures a second and a hundred and forty four ride alike', Math.abs(slow - fast) < 0.012, `${slow.toFixed(4)} ${fast.toFixed(4)}`);
}
{
  /* THE WEIGHT ON THE TYRES: the same bend holds more in a hollow and less
   * over a crest, and level ground is what it was */
  const m = new RideModel(courseOf(HILLS_ASKED[0]), 'manual');
  const over = (curve) => {
    m.reset(40);
    m.v = 11;
    m.hollow = () => curve;
    for (let i = 0; i < 60; i += 1) {
      m.v = 11;
      m.air = false;
      m.step({ pedal: 0, brake: 0, steer: 0, whip: 0 });
    }
    return m.heft;
  };
  const [dip, flat, crest] = [over(0.06), over(0), over(-0.06)];
  check('the tyres hold more in a hollow and less over a crest', dip > 1.15 && Math.abs(flat - 1) < 1e-6 && crest < 0.97, `${dip.toFixed(2)} ${flat.toFixed(2)} ${crest.toFixed(2)}`);
}

console.log('\nturns');
{
  const c = courseOf('dhsteps');
  /* one page: its bike, what it knows of the others, and its gate */
  const page = (id, name) => ({
    id, name, T: new Turns(c), state: 'wait', s: 0.5, t: 0, runs: 0, sentBack: 0,
  });
  const bike = (p) => {
    const q = pointAt(c, Math.min(p.s, c.length - 0.1), {});
    return {
      id: p.id, on: true, name: p.name, x: q.x, y: c.rideH(p.s), z: q.z, hx: q.hx, hz: q.hz,
    };
  };
  const simulate = (pages, secs, wants = () => true) => {
    const wire = [];
    const log = { most: 0, over: 0, order: [], idle: 0, idleMost: 0 };
    for (let ms = 0; ms < secs * 1000; ms += 20) {
      wire.push(pages.map(bike));
      const seen = wire[Math.max(0, wire.length - 6)];
      for (const p of pages) {
        p.T.look(20, seen.filter((g) => g.id !== p.id), p.id, { wait: p.state === 'wait', run: p.state === 'run', s: p.s });
        if (p.T.yield && p.state === 'run') {
          p.state = 'wait';
          p.s = 0.5;
          p.sentBack += 1;
          p.T.yield = '';
          log.order.pop();
        } else if (p.state === 'wait' && !p.T.held && wants(p, ms)) {
          p.state = 'run';
          log.order.push(p.id);
        } else if (p.state === 'run') {
          p.s += 0.02 * 12;
          if (p.s >= c.finishS) {
            p.state = 'done';
            p.t = ms;
            p.runs += 1;
          }
        } else if (p.state === 'done') {
          /* on over the line, and back to the gate when the film is seen */
          p.s = Math.min(c.finishS + 9, p.s + 0.02 * 7);
          if (ms - p.t > 4000) {
            p.state = 'wait';
            p.s = 0.5;
          }
        }
      }
      const out = pages.filter((p) => p.state === 'run').length;
      log.most = Math.max(log.most, out);
      log.over += out > 1 ? 20 : 0;
      log.idle = out ? 0 : log.idle + 20;
      log.idleMost = Math.max(log.idleMost, log.idle);
    }
    return log;
  };
  /* both feet down in the same breath, the worst there is */
  const two = [page(1, 'Moss'), page(2, 'Kiri')];
  const L2 = simulate(two, 900);
  check('two on the pedal together: the one whose seat is first goes, and the other is sent back within a second', two[0].sentBack === 0 && two[1].sentBack === 1 && L2.over < 1000, `${L2.over} ms of two on the hill, sent back ${two.map((p) => p.sentBack)}`);
  check('then they take turns', L2.order.length >= 6 && L2.order.every((v, i) => i === 0 || v !== L2.order[i - 1]), L2.order.join(' '));
  check('and nobody stands at an empty track for long', L2.idleMost < 6000, `${L2.idleMost} ms at most`);
  const three = [page(1, 'Moss'), page(2, 'Kiri'), page(3, 'Cy')];
  const L3 = simulate(three, 1500);
  const runs = three.map((p) => p.runs);
  check('three share the hill: nobody is left at the gate', L3.over < 2500 && Math.min(...runs) >= 2 && Math.max(...runs) - Math.min(...runs) <= 2, `${runs} runs, order ${L3.order.join(' ')}`);
  /* somebody stood at the gate who never goes must not hold it for ever */
  const shy = [page(1, 'Moss'), page(2, 'Kiri')];
  const L1 = simulate(shy, 600, (p) => p.id === 1);
  check('somebody who will not drop in holds nobody up for more than a quarter of a minute', L1.order.length >= 3 && L1.idleMost < 22000, `${L1.order.length} runs, ${L1.idleMost} ms at most between them`);
  /* and somebody who got off half way down */
  const T = new Turns(c);
  const p = page(2, 'Kiri');
  p.s = 300;
  let held = 0;
  for (let ms = 0; ms < 30000; ms += 20) {
    T.look(20, [bike(p)], 1, { wait: true, run: false, s: 0.5 });
    held = T.held ? ms : held;
  }
  check('a bike left lying half way down gives the track back', held > 8000 && held < 16000, `${held} ms`);
  T.clear();
  T.look(200, [], 1, { wait: true, run: false, s: 0.5 });
  check('and alone the gate is never held', T.held === '' && T.out === null && T.beside === 0);
}
{
  const m = new RideModel(courseOf('dhsteps'), 'assist');
  m.paid('Drift', 100);
  m.link();
  m.paid('Drift', 100);
  m.link();
  const pushed = m.push;
  check('the second in a row counts twice, and pushes no harder', m.style === 300 && Math.abs(pushed - 200 / 420) < 1e-9, `${m.style} ${pushed}`);
  m.v = 8;
  const st = { pedal: 0, brake: 1, steer: 0, whip: 0 };
  for (let i = 0; i < 240 * 5.2; i += 1) {
    m.step(st);
  }
  check('five seconds of nothing and the flow is gone', m.flow === 1);
  m.link();
  m.crash('Too deep');
  check('and a crash takes it at once', m.flow === 1 && m.style === 300);
  m.fresh();
  check('a new run starts from none of it', m.style === 0 && m.flowTop === 1 && m.tight === 0 && m.stunts === 0);
  const r = (o) => coach('dhsteps', { ms: 117250, crashes: 0, mode: 'assist', tight: 0, stunts: 0, corners: 7, ...o });
  check('the tip after a run is about that run', /^0\.25 s to Silver\. Hold the inside/.test(r({})) && /Stay on the bike/.test(r({ crashes: 1 })) && /pick Assisted/.test(r({ crashes: 4, mode: 'manual' })) && /Hold Hop/.test(r({ tight: 5 })) && /Link them/.test(r({ tight: 5, stunts: 4 })) && /^Gold/.test(r({ ms: 111000 })), r({}));
  /* against 10, 20 and 30 s: the second stretch took 1.4 s too long, and the
   * third made some of it up */
  const marks = [{ name: 'One' }, { name: 'Two' }, { name: 'Three' }];
  const find = mostToFind([10400, 21800, 31500], [10000, 20000, 30000], marks);
  check('the results know which stretch has the most to find, and say it', find.i === 1 && Math.abs(find.s - 1.4) < 1e-9 && /^0\.25 s to Silver\. Most to find: Two, 1\.4 s$/.test(r({ find })) && /Stay on the bike/.test(r({ find, crashes: 1 })), r({ find }));
  check('and are quiet where there is nothing in it', mostToFind([10100, 20300, 30500], [10000, 20000, 30000], marks) === null && mostToFind([10400], null, marks) === null);
  check('no time yet is a rider with the first medal to win', nextMedal('dhridge', 'manual', 0).name === 'Bronze' && nextMedal('dhridge', 'manual', 30000) === null && medalsOf('nowhere', 'assist', 1000) === 0);
}

/* THROWN BY TWO PLACES BY TURNS: the count goes on till they are past the
 * further one, or a rider who falls at one, then at the one before it, then at
 * the first again is never put past either. Hands that press anything found it (scripts/ride-fuzz.js): twenty
 * falls and more at one place, on five hills. */
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  const m = new RideModel(c, 'manual');
  const legs = c.legs.filter((l) => l.s0 > 60 && l.s1 < c.finishS - 60);
  const two = [legs[2], legs[3]];
  let n = 0;
  let past = false;
  for (; n < 20 && !past; n += 1) {
    m.s = (two[n % 2].s0 + two[n % 2].s1) / 2;
    m.crash('Off the line');
    m.respawn();
    past = m.past;
  }
  check(`${id}: two places that throw a rider by turns are got past`, past && n <= 5 && m.s > two[1].s1, `after ${n} falls`);
  m.fresh();
  m.s = (two[0].s0 + two[0].s1) / 2;
  m.crash('Off the line');
  m.respawn();
  check(`${id}: and a new run has none of them against it`, !m.past && m.falls === 1);
}

/* SHORT OF A GAP. Every one of them left at every speed from a walk: what does
 * not reach the far side is a crash, or with the back wheel at the edge a hard
 * knock, and nobody is lifted up the wall of it. (2026-12-25: a rider who came to
 * the waterfall slowly was on the floor of it one moment and seven metres up on
 * the other side the next.) */
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  const seen = { gaps: 0, tries: 0, over: 0, short: 0, crash: 0, most: 0, at: '' };
  for (const mode of ['assist', 'manual']) {
    const m = new RideModel(c, mode);
    for (const hole of m.holes) {
      seen.gaps += 1;
      for (let v = 2; v <= 16; v += 0.25) {
        m.reset(hole.a - 0.6);
        m.v = v;
        const st = { pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false };
        let over = false;
        let cased = false;
        for (let i = 0; i < 240 * 4 && !m.down && !over; i += 1) {
          const y = m.y;
          m.step(st);
          cased = cased || (m.event === 'wobble' && m.why === 'Cased it');
          const up = m.y - y;
          if (up > seen.most) {
            seen.most = up;
            seen.at = `${hole.b.toFixed(0)} at ${v}`;
          }
          over = m.s > hole.b + 0.2;
        }
        seen.tries += 1;
        seen.over += over ? 1 : 0;
        seen.short += cased ? 1 : 0;
        seen.crash += m.down > 0 ? 1 : 0;
      }
    }
  }
  if (seen.gaps) {
    check(`${id}: a gap come to too slowly is a crash and nobody is lifted up the far wall of it`,
      seen.most < 1.4 && seen.crash > 0 && seen.over > 0, JSON.stringify(seen));
  }
}

/*
 * OFF IT (src/maps/downhill/tumble.js): every cause there is, slow and fast,
 * at places all down the track, on the ground that is there. A rider and a bike
 * that part, keep their lengths, lie on the ground and not in it, and fall the
 * same way for whoever draws it.
 */
for (const id of HILLS_ASKED) {
  const c = courseOf(id);
  const WHYS = ['Hit the lip', 'Into the wall', 'Off the line', 'Cased it', 'Too early', 'Too deep', 'Landed sideways', 'Under rotated', 'Over rotated', ''];
  const m = new RideModel(c, 'manual');
  const seen = {
    falls: 0, odd: 0, limb: 0, bike: 0, sunk: 0, apart: 99, slow: 0, on: 99, back: 0, twice: 0, fast: 0,
  };
  /* what each fall took to work out, ms a frame */
  const took = [];
  /* the ground beside the line, by the nearest metre of it */
  const floorBy = (s0) => (x, z) => {
    let best = Infinity;
    let at = null;
    for (let i = Math.max(0, Math.floor(s0) - 12); i < Math.min(c.points.length, s0 + 60); i += 1) {
      const p = c.points[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) {
        best = d;
        at = p;
      }
    }
    const s = at.s + (x - at.x) * at.hx + (z - at.z) * at.hz;
    const d = Math.max(-6, Math.min(6, (x - at.x) * at.hz - (z - at.z) * at.hx));
    return c.surf(s) + (c.open ? c.riseAt(s, d) : 0);
  };
  const far = (p, a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
  const J = new Float64Array(BODY_N * 3);
  WHYS.forEach((why, w) => {
    for (const v of [3, 8, 14]) {
      m.reset(40 + ((c.finishS - 120) * (w * 3 + (v > 3 ? 1 : 0) + (v > 8 ? 1 : 0))) / 32);
      m.v = v;
      /* as the model has it when it says so */
      if (w > 2 && w < 9) {
        m.air = true;
        m.vy = why === 'Too deep' ? -17 : -8;
        m.whip = why === 'Landed sideways' ? 1.15 : 0.1;
        m.whipV = 1;
        m.flip = why === 'Over rotated' ? 1.3 : (why === 'Under rotated' ? -1.3 : 0);
        m.flipV = m.flip ? 5 : 0;
      } else {
        m.psi = w % 2 ? 0.6 : -0.6;
      }
      m.crash(why);
      const f = m.fell1;
      const a = f.at;
      /* stood as it was: turned to the side, and over about its middle */
      const yaw = Math.atan2(-a.hz, a.hx) + a.yaw;
      const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(a.pitch + a.flip), Math.sin(a.pitch + a.flip)];
      const M = [cy * cp, sp, -sy * cp, 0, -cy * sp, cp, sy * sp, 0, sy, 0, cy, 0, a.x, a.y, a.z, 1];
      if (a.flip) {
        M[12] -= 0.85 * M[4];
        M[13] += 0.85 - 0.85 * M[5];
        M[14] -= 0.85 * M[6];
      }
      const go = Math.atan2(a.hz, a.hx) + f.psi;
      const [gx, gz] = [Math.cos(go), Math.sin(go)];
      f.spin = [-gz * f.over, f.turn, gx * f.over];
      pose(new Float32Array(BONES.length * 16), { ...REST }, 0, 0);
      jointsNow(J, M);
      const floor = floorBy(m.s);
      const T = new Tumble();
      /* this program's own time, not the clock's: it is the same on a machine
       * with ten others at work */
      const t0 = process.cpuUsage();
      T.start(M, J, f, gx, gz, floor, []);
      const long = f.ms / 1000;
      const from = [...T.middle()];
      for (let t = 1 / 60; t < long; t += 1 / 60) {
        T.to(t);
        const p = T.now;
        seen.odd += p.some((q) => !Number.isFinite(q)) ? 1 : 0;
        for (const [q, r, l] of [[HIPR, KNER, THIGH], [HIPR + 1, KNER + 1, THIGH], [KNER, ANKR, SHIN], [KNER + 1, ANKR + 1, SHIN], [SHOR, ELBR, UPPER], [SHOR + 1, ELBR + 1, UPPER], [ELBR, HANR, FORE], [ELBR + 1, HANR + 1, FORE]]) {
          seen.limb = Math.max(seen.limb, Math.abs(far(p, q, r) - l));
        }
        seen.bike = Math.max(seen.bike, Math.abs(far(p, BODY_N, BODY_N + 1) - 1.24));
        for (let i = 0; i < p.length / 3; i += 1) {
          /* what it had and what it has fallen since, and an arm's own swing */
          const most = Math.sqrt(v * v + f.vy * f.vy + 19.62 * Math.max(0, a.y + 1.6 - p[i * 3 + 1]));
          seen.fast = Math.max(seen.fast, Math.hypot(T.v[i * 3], T.v[i * 3 + 1], T.v[i * 3 + 2]) - most);
        }
      }
      T.to(long);
      took.push(process.cpuUsage(t0).user / 1000 / (long * 60));
      const p = T.now;
      const mid = T.middle();
      seen.falls += 1;
      for (let i = 0; i < BODY_N; i += 1) {
        seen.sunk = Math.max(seen.sunk, floor(p[i * 3], p[i * 3 + 2]) - p[i * 3 + 1]);
      }
      const gap = Math.hypot(mid[0] - T.bike[12], mid[2] - T.bike[14]);
      seen.apart = Math.min(seen.apart, gap);
      /* where there is no wall of a gap or a drop to be stopped by */
      if (!c.faces.some((q) => q.s > m.s - 4 && q.s < m.s + 26)) {
        const went = (mid[0] - from[0]) * gx + (mid[2] - from[2]) * gz;
        /* one at a walk may as well sit down backwards */
        seen.on = Math.min(seen.on, v > 3 ? went : 99);
        seen.back = Math.max(seen.back, v - went);
      }
      /* another picture rate, wound back and gone to the end of */
      const U = new Tumble();
      U.start(M, J, f, gx, gz, floor, []);
      for (let t = 1 / 23; t < long; t += 1 / 23) {
        U.to(t);
      }
      U.to(long);
      seen.twice = Math.max(seen.twice, ...U.now.map((q, i) => Math.abs(q - p[i])));
    }
  });
  const d = (k) => seen[k].toFixed(2);
  check(`${id}: off it for any reason at any speed, nobody comes apart`, seen.falls === 30 && seen.odd === 0 && seen.limb < 0.14 && seen.bike < 0.1, `a limb out by ${d('limb')} m at most, the bike by ${d('bike')}`);
  check('and nobody goes into the ground, or is shot out of it', seen.sunk < 0.12 && seen.fast < 12, `${d('sunk')} m deep, ${d('fast')} m/s over what they came with and fell`);
  check('they are thrown the way they were going, and part from the bike', seen.on > 0.8 && seen.back < 11.5, `${d('on')} m on at the least, the nearest bike ${d('apart')} m away`);
  check('it is one fall, however often it is drawn', seen.twice < 1e-9, `${seen.twice}`);
  /* The middle one of the thirty. The worst was the first, always: ten times
   * the rest, and it is the engine reading the code for the first time. */
  const mid = took.sort((a, b) => a - b)[took.length >> 1];
  check('and is worked out in a thirtieth of a frame', mid < 0.5, `${mid.toFixed(2)} ms a frame, ${took[took.length - 1].toFixed(2)} the worst`);
}
{
  const down = (v, hold) => {
    const m = new RideModel(courseOf('dhsteps'), 'manual');
    m.reset(30);
    m.v = v;
    m.crash('Too deep');
    const st = {
      pedal: 1, brake: 0, steer: 0, whip: 0,
    };
    let n = 0;
    while (m.down > 0 && n < 2000) {
      st.pedal = hold(n * RIDE_STEP * 1000);
      m.step(st);
      n += 1;
    }
    return n * RIDE_STEP * 1000;
  };
  const slow = down(3, () => 1);
  const fast = down(14, () => 1);
  const again = down(14, (ms) => (ms > 300 && ms < 500 ? 0 : 1));
  check('a slow fall is over sooner than a fast one, and a fresh push on the pedals ends that one too', Math.abs(slow - 1150) < 10 && fast > 1900 && fast < 2200 && Math.abs(again - 1150) < 10, `${slow.toFixed(0)}, ${fast.toFixed(0)} and ${again.toFixed(0)} ms`);
}

/*
 * THE WORDS, in every language Steam sells. The page's own translator stands
 * down in flight, so a word the ride writes in English and nobody put in
 * scripts/i18n/source.json stays English for good, and nothing else says so.
 * (npm run lint:i18n holds every language to that list.)
 */
{
  const src = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
  const known = new Set(Object.keys(JSON.parse(src('scripts/i18n/source.json'))));
  const quoted = (code) => [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
  const ride = src('src/game/ride.js');
  const said = new Set([
    ...quoted(ride.slice(ride.indexOf('export const MODE_NAMES'))),
    ...quoted(src('src/game/ridegoals.js')),
    ...src('src/game/ridemodel.js').split('\n').filter((l) => /this\.(crash|paid)\(/.test(l)).flatMap(quoted),
    ...HILL_IDS.flatMap((id) => courseOf(id).zones.map((z) => z.name)),
    ...src('src/maps/downhill/bikes.js').split('\n').filter((l) => /^ {2}\['[A-Z]/.test(l) && /Marigold/.test(l)).flatMap(quoted),
    ...src('src/maps/downhill/index.js').split('\n').filter((l) => /await step\(|find: '/.test(l)).flatMap(quoted),
    ...quoted(src('src/ui/ridecover.js').split('const SURF_KEYS')[0].split('const TIPS_KEYS')[1]),
  ].flatMap((s) => s.split('\\n')).map(fold)
    /* a word on the screen starts with a capital or has a hole in it: the
     * rest are class names, and a key's code is one word with two capitals */
    .filter((s) => (/^[A-Z][a-z]|^[A-Z] /.test(s) || /\{0\}/.test(s)) && !/^[A-Z][a-z]+[A-Z]/.test(s) && !/^(Space|Enter|Escape|INPUT)/.test(s)));
  /* what the ride never paints: 'Air' is called Clean */
  said.delete('Air');
  /* and the names of keys, which are on the keyboard as they are */
  ['A / D', 'Q / E', 'Esc'].forEach((k) => said.delete(k));
  const lost = [...said].filter((s) => !known.has(keyOf(s)));
  check('every word a rider reads is in the list the languages are held to', said.size > 150 && lost.length === 0, lost.length ? lost.join(' | ') : `${said.size} of them`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
