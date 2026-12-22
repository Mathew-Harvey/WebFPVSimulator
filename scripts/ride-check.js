/*
 * ride-check.js: how the downhill bike rides (src/game/ridemodel.js), in
 * Node and in seconds. Both courses, both modes, with sticks a person would
 * hold: that a hop goes when it is let go, that a flip comes round and a
 * greedy one does not, that a brake is not a flip, that style is speed, that
 * keys steer without sliding, that the bike is drawn where it is between the
 * steps, and that no way of holding the sticks breaks it.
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

import { RideModel, RIDE_STEP, riderSticks } from '../src/game/ridemodel.js';
import { courseOf, legAt } from '../src/maps/downhill/course.js';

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
  while (m.s < m.course.finishS && t < 200) {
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
  const go = m.air && m.airMs > 60 && (m.flip > 0 || m.airLeft() > 1.1);
  st.flip = go && m.flip < Math.PI * 2 * 0.86 ? 1 : 0;
};

for (const id of ['dhsteps', 'dhridge']) {
  console.log(id);
  const c = courseOf(id);
  const plain = {};
  for (const mode of ['assist', 'manual']) {
    const a = run(id, mode);
    plain[mode] = a;
    check(`a decent rider gets down it, ${mode}`, a.crashes.length === 0 && a.ms > 25000 && a.ms < 60000, `${(a.ms / 1000).toFixed(2)} s ${a.crashes.join(', ')}`);
  }

  /* THE HOP */
  const flat = c.legs.find((l) => !l.f && !l.turn && l.s1 - l.s0 > 19);
  const m = new RideModel(c, 'assist');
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
  check('a hop held through every lip lands', hopped.crashes.length === 0 && hopped.tricks.includes('Good pop'), hopped.crashes.join(', '));

  /* THE FLIP */
  const flips = run(id, 'assist', flipAll);
  const n = flips.tricks.filter((q) => q === 'Backflip').length;
  check('assist brings a flip round on every big jump', flips.crashes.length === 0 && n >= 3, `${n} flips ${flips.crashes.join(', ')}`);
  const hand = run(id, 'manual', flipByHand);
  const nh = hand.tricks.filter((q) => q === 'Backflip').length;
  check('by hand it comes round when let go in time', hand.crashes.length === 0 && nh >= 3, `${nh} flips ${hand.crashes.join(', ')}`);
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
  const radius = (brake) => {
    const l = bend[0];
    m.mode = 'manual';
    m.reset(l.s0 + 0.5);
    m.v = 9.5;
    let turned = 0;
    let went = 0;
    for (let i = 0; i < 110 && !m.down; i += 1) {
      m.step({ pedal: 0, brake, steer: Math.sign(l.turn), whip: 0, keys: true });
      if (i > 45) {
        turned += Math.abs(m.turnRate) * RIDE_STEP;
        went += m.v * RIDE_STEP;
      }
    }
    return went / turned;
  };
  const grip = radius(0);
  const loose = radius(0.4);
  check('and with the brake on, the back comes round tighter', loose < grip * 0.93, `${grip.toFixed(1)} m and ${loose.toFixed(1)} m`);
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
  check('the bike is drawn where it is between the steps', worst < 0.012, `${(worst * 1000).toFixed(1)} mm at worst`);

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
      q.step(st);
      q.pose(out);
      q.tricks.length = 0;
      const half = legAt(c, q.s).half;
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
