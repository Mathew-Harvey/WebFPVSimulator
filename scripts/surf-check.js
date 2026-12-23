/*
 * surf-check.js: the big wave (src/maps/surf/wave.js), the surfer on it
 * (src/game/surfmodel.js), the panel (surfjudge.js), the bots (surfbot.js)
 * and what a room is told (wire.js), with no browser.
 *
 * What it holds: the wave is the same wave to anybody who asks at the same
 * second; the barrel has room for a surfer and for a quad, all the way down
 * the line; a person who sees late and presses keys rides in on Assisted at
 * every size, and can on Manual; the same hands give the same wave twice; a
 * stick let go of never throws anybody; and a surfer sent to a room comes
 * out of the wire where they were.
 *
 * Run: npm run check:surf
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
import {
  makeBreak, SIZES, PERIOD, SET, Z_IN, Z_OUT, X_IN, C_FACE, C_WALL, C_ROOF, C_TIP,
} from '../src/maps/surf/wave.js';
import { toWire, unwire } from '../src/maps/surf/wire.js';
import {
  SurfModel, SURF_STEP, TOW_FROM, WHY, keyHand,
} from '../src/game/surfmodel.js';
import { SurfBot } from '../src/game/surfbot.js';
import { SHOUTS, WaveCard, heatOf } from '../src/game/surfjudge.js';
import { GOALS, SurfGoals } from '../src/game/surfgoals.js';
import { SHOTS, planEdit } from '../src/game/surfedit.js';
import { MOVES, SurfLesson } from '../src/game/surflesson.js';
import { fold, keyOf } from '../src/i18n/i18n.js';

let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

/*
 * A PERSON. They see the screen late and act on what they saw.
 *   keys   a quarter of a second late, on keys, and never changing their mind
 *          more than eight times a second: up at the bottom, down at the
 *          top, faster when it is catching them
 *   brave  the same, but drawing a line a third of the way up, where the
 *          barrel is, and slowing down for it
 *   stick  a fifth of a second late, and their thumb goes as far as it needs
 */
function person(kind, mode) {
  const seen = [];
  const stick = kind === 'stick';
  let keys = { steer: 0, drive: 0, stall: 0, pop: false };
  let next = 0;
  let up = true;
  let way = 0;
  let from = 0;
  const think = (m, t) => {
    seen.push([t, m.high, m.ph, Math.atan2(m.fx * m.S.tx + m.fy * m.S.ty, m.fz), m.rel, m.climb]);
    while (seen.length > 1 && seen[1][0] <= t - (stick ? 0.2 : 0.25)) seen.shift();
    if (t < next) return keys;
    next = t + (stick ? 0.03 : 0.12);
    const [, high, ph, tip, rel, climb] = seen[0];
    keys = { steer: 0, drive: 0, stall: 0, pop: false };
    if (m.state === 'air') return keys;
    if (high < 0.3) up = true;
    if (high > 0.62) up = false;
    /* somebody on their way down who sees that they are not going down turns
     * further: the water carries a board up the wall whichever way it points */
    const more = !stick && climb > -2 && (kind === 'keys' ? !up : high > 0.45) ? -0.4 : 0;
    const want = kind === 'keys' ? (up ? 0.75 : -0.55) + more : Math.max(-1, Math.min(1, (0.4 - high) * 2 + 0.12)) + more;
    const off = want - tip;
    keys.steer = stick ? Math.max(-1, Math.min(1, off)) : (off > 0.22 ? 1 : (off < -0.22 ? -1 : 0));
    const bold = kind !== 'keys';
    if (m.ride < 1.2 || ph > (bold ? 0.9 : 0.2) || rel < 9) keys.drive = 1;
    else if (ph < (bold ? 0.3 : -1.2) && high < 0.55 && rel > 12) keys.stall = 1;
    return keys;
  };
  if (stick || mode !== 'manual') return think;
  return (m, t) => {
    const k = think(m, t);
    if (k.steer !== way) {
      way = k.steer;
      from = t;
    }
    return { ...k, steer: keyHand(way, t - from) };
  };
}
const ROPE = { steer: 0, drive: 0, stall: 0, pop: false };
const LET_GO = { steer: 0, drive: 1, stall: 0, pop: false };

/* One wave, start to end, by whoever `think` is. */
function surf(brk, mode, k, think, trail = null) {
  const m = new SurfModel(brk, mode);
  const card = new WaveCard();
  let t = k * brk.period + TOW_FROM * brk.fall + brk.lineAt(k, -185)[0];
  m.reset(k, t);
  let tube = 0;
  let flow = 0;
  let bad = 0;
  for (let i = 0; i < 240 * 70 && m.state !== 'down' && m.state !== 'out'; i += 1) {
    const s = m.state === 'tow' ? (m.ph > -1.9 ? LET_GO : ROPE) : think(m, t);
    m.step(SURF_STEP, s, t);
    t += SURF_STEP;
    if (m.tube > 0) tube += SURF_STEP;
    if (m.tube > 0 || m.state === 'air') card.hold(m.ride);
    flow = Math.max(flow, card.flow(m.ride));
    for (const q of m.tricks) card.add(q);
    m.tricks.length = 0;
    if (!Number.isFinite(m.x + m.y + m.z + m.speed)) bad += 1;
    if (trail && i % 24 === 0) trail.push(m.x, m.y, m.z);
  }
  return {
    made: m.state === 'out', why: m.why, mark: card.mark(), tube, ride: m.ride, bad, flow,
  };
}

console.log('the wave');
for (const size of Object.keys(SIZES)) {
  const B = makeBreak(size);
  const again = makeBreak(size);
  let same = true;
  let finite = true;
  const p = {};
  const q = {};
  for (let i = 0; i < 400; i += 1) {
    const k = i % SET.length;
    const t = k * PERIOD + (i % 23);
    const z = Z_IN + ((i * 37) % (Z_OUT - Z_IN));
    B.point(p, k, 10 + (i % 70), z, t);
    again.point(q, k, 10 + (i % 70), z, t);
    same = same && p.x === q.x && p.y === q.y;
    finite = finite && Number.isFinite(p.x + p.y);
  }
  check(`${size}: the same wave to anybody who asks`, same && finite);
  /* The barrel, down the line: across from the wall to the curtain, and up
   * from its floor to the roof, where it is most open. */
  const wide = [];
  const face = {};
  const wall = {};
  const tip = {};
  const roof = {};
  for (let k = 0; k < SET.length; k += 1) {
    for (let z = -100; z <= 60; z += 10) {
      if (B.lineAt(k, z)[2] < 0.75) continue;
      let best = 0;
      for (let ph = 0.4; ph <= 1.6; ph += 0.1) {
        const t = k * PERIOD + B.lineAt(k, z)[0] + ph * B.fall;
        B.point(face, k, C_FACE, z, t);
        B.point(wall, k, C_WALL, z, t);
        B.point(tip, k, C_TIP, z, t);
        B.point(roof, k, C_ROOF, z, t);
        best = Math.max(best, Math.min(tip.x - wall.x, roof.y - face.y));
      }
      wide.push(best);
    }
  }
  wide.sort((a, b) => a - b);
  check(`${size}: a barrel a surfer and a quad both fit in`, wide.length > 12 && wide[0] > 2.4, `${wide.length} places, ${wide[0].toFixed(1)} to ${wide[wide.length - 1].toFixed(1)} m clear`);
  /* It peels: later the further down the line, everywhere it is ridden,
   * which is from past the peak, where the rope lets go. */
  let peels = true;
  for (let k = 0; k < SET.length; k += 1) {
    for (let z = Z_IN + 6; z <= Z_OUT; z += 2) peels = peels && B.lineAt(k, z)[0] > B.lineAt(k, z - 2)[0];
  }
  check(`${size}: it peels one way, all the way`, peels);
  /* A quad is in the water under the face and out of it in the barrel. */
  const t = B.lineAt(0, -20)[0] + 0.9 * B.fall;
  B.point(face, 0, C_FACE, -20, t);
  B.point(wall, 0, C_WALL, -20, t);
  B.point(tip, 0, C_TIP, -20, t);
  B.point(roof, 0, C_ROOF, -20, t);
  const midX = (wall.x + tip.x) / 2;
  const midY = (face.y + roof.y) / 2;
  check(`${size}: dry in the middle of the barrel, wet inside the wave`, !B.depth(midX, midY, -20, t).wet && B.depth(wall.x - 3, wall.y, -20, t).wet && B.depth(midX, -1.5, -20, t).wet);
}

console.log('the surfer');
for (const size of Object.keys(SIZES)) {
  const B = makeBreak(size);
  for (const [mode, kind, says, ok] of [
    ['assist', 'keys', 'on keys, rides in', (r) => r.made >= 8],
    /* they stay in the barrel to the end of the wave, where it shuts */
    ['assist', 'brave', 'on keys and after the barrel, gets the length of the wave and in it', (r) => r.long >= 7 && r.tubes >= 3],
    ['manual', 'stick', 'on a stick, rides in', (r) => r.made >= 8],
    ['manual', 'keys', 'on keys, has a ride and not a fall', (r) => r.mean > 9 && r.mark > 3],
  ]) {
    const runs = [];
    for (let k = 0; k < 9; k += 1) runs.push(surf(B, mode, k, person(kind, mode)));
    const n = {
      made: runs.filter((r) => r.made).length,
      long: runs.filter((r) => r.ride > 20).length,
      tubes: runs.filter((r) => r.tube > 1).length,
      mean: runs.reduce((a, r) => a + r.ride, 0) / 9,
      mark: runs.reduce((a, r) => a + r.mark, 0) / 9,
    };
    check(`${size}, ${mode === 'assist' ? 'Assisted' : 'Manual'}: a person ${says}`, ok(n) && runs.every((r) => !r.bad), `${n.made} of 9 made, ${n.tubes} with a barrel, ${n.mean.toFixed(0)} s and ${n.mark.toFixed(1)} a wave`);
  }
  /* Hands off: Assisted holds a line, and nothing throws them at once. */
  const idle = [];
  for (let k = 0; k < 3; k += 1) idle.push(surf(B, 'assist', k, () => ROPE));
  check(`${size}: hands off, nobody is thrown in the first seconds`, idle.every((r) => r.made || r.ride > 4), idle.map((r) => `${r.ride.toFixed(0)}s${r.made ? '' : ` ${r.why}`}`).join(', '));
  /* And the bots, who the player is up against and films. */
  const bots = [];
  for (let k = 0; k < 9; k += 1) {
    const b = new SurfBot(0.8, 11 + k);
    bots.push(surf(B, 'manual', k, (m, t) => b.think(m, SURF_STEP, t)));
  }
  check(`${size}: the bots surf it and get in it`, bots.filter((r) => r.made).length >= 5 && bots.filter((r) => r.tube > 1).length >= 3, `${bots.filter((r) => r.made).length} of 9, ${bots.filter((r) => r.tube > 1).length} barrels, best ${Math.max(...bots.map((r) => r.mark))}`);
}
{
  const a = [];
  const b = [];
  surf(makeBreak('heavy'), 'manual', 4, person('stick', 'manual'), a);
  surf(makeBreak('heavy'), 'manual', 4, person('stick', 'manual'), b);
  check('the same hands are the same wave, to the bit', a.length > 60 && a.every((v, i) => v === b[i]) && a.length === b.length, `${a.length / 3} places`);
}

console.log('the panel');
{
  const c = new WaveCard();
  const one = c.add({ name: 'Carve', kind: 'turn', pts: 1 }).plus;
  const two = c.add({ name: 'Carve', kind: 'turn', pts: 1 }).plus;
  const other = c.add({ name: 'Barrel', kind: 'tube', pts: 1 }).plus;
  check('the same trick again is worth less, and a new one more', two < one * 0.8 && other > two);
  for (let i = 0; i < 60; i += 1) c.add({ name: `T${i}`, kind: `k${i}`, pts: 3 });
  check('no wave is worth more than ten', c.mark() <= 10 && c.mark() > 9.8, String(c.mark()));
  /* Flow: the same five moves, back to back and with a rest between. */
  const five = (gap) => {
    const w = new WaveCard();
    ['a', 'b', 'c', 'd', 'e'].forEach((name, i) => w.add({ name, kind: 'turn', pts: 0.8, at: i * gap }));
    return [w.score, w.flow(4 * gap), w.flow(4 * gap + 20)];
  };
  const [quick, full, gone] = five(2);
  const [slow] = five(8);
  check('one move straight into the next is worth more', quick > slow * 1.15 && full > 0.8 && gone === 0, `${quick.toFixed(2)} against ${slow.toFixed(2)}`);
  const h = heatOf([4.2, 9.1, 6.3]);
  check('a heat is its best two', h.total === 15.4 && h.counted.join() === '1,2', JSON.stringify(h));
}

console.log('a hand on the board');
/* Somebody who goes up, springs off the lip and holds the board for as long
 * as `until` says, in either mode. */
function flyer(mode, until) {
  const B = makeBreak('heavy');
  const m = new SurfModel(B, mode);
  let t = TOW_FROM * B.fall + B.lineAt(0, -185)[0];
  m.reset(0, t);
  let up = true;
  let best = null;
  for (let i = 0; i < 240 * 30 && m.state !== 'down' && m.state !== 'out' && !best; i += 1) {
    const s = { steer: 0, drive: 0, stall: 0, pop: false };
    if (m.state === 'tow') {
      s.drive = m.ph > -1.9 ? 1 : 0;
    } else if (m.state === 'air') {
      s.pop = m.airMs > 150 && until(m);
    } else {
      up = m.high < 0.25 || (up && m.high < 0.9);
      s.steer = up ? m.trim(1.6, 0.1) : m.trim(0.05, 0);
      s.pop = up && m.high < 0.72 && m.high > 0.3;
      s.drive = up ? 0 : 1;
    }
    m.step(SURF_STEP, s, t);
    t += SURF_STEP;
    best = m.tricks.find((q) => q.kind === 'air' && q.secs === 0 && q.pts > 1.2) || null;
    m.tricks.length = 0;
  }
  return { best, why: m.why };
}
{
  const none = flyer('manual', () => false);
  const some = flyer('manual', (m) => m.vy > -4);
  const late = flyer('manual', () => true);
  const helped = flyer('assist', () => true);
  check('held and let go is worth more than an air without', none.best && some.best && some.best.held > 0.4 && some.best.pts > none.best.pts + 0.4, `${none.best && none.best.pts.toFixed(1)} and ${some.best && some.best.pts.toFixed(1)}`);
  check('held into the water it throws them, in Manual', !late.best && late.why === 'grab', late.why);
  check('and Assisted lets go for them', Boolean(helped.best && helped.best.held > 0.4), helped.why);
}

console.log('the moves');
/* On the heavy wave, by a rule for the hands, until `stop` has what it came
 * for. `seen` gets every trick and event. */
function until(mode, hands, stop, k = 0, top = 0.68) {
  const B = makeBreak('heavy');
  const m = new SurfModel(B, mode);
  let t = k * B.period + TOW_FROM * B.fall + B.lineAt(k, -185)[0];
  m.reset(k, t);
  const seen = [];
  let up = false;
  for (let i = 0; i < 240 * 40 && m.state !== 'down' && m.state !== 'out'; i += 1) {
    const s = { steer: 0, drive: 0, stall: 0, pop: false };
    if (m.state === 'tow') {
      s.drive = m.ph > -1.9 ? 1 : 0;
    } else {
      up = m.high < 0.22 || (up && m.high < top);
      hands(m, s, up);
    }
    m.step(SURF_STEP, s, t);
    t += SURF_STEP;
    if (m.event) seen.push(m.event);
    for (const q of m.tricks) seen.push(q);
    m.tricks.length = 0;
    if (stop(m, seen)) break;
  }
  return { m, seen };
}
{
  /* A bottom turn: right over at the bottom of the drop, and how much of the
   * speed is left when the board is pointing up the face again. */
  let into = 0;
  let out = 0;
  until('manual', (m, s, up) => {
    s.steer = up ? 1 : m.trim(0.02, 0);
    if (up && !into) into = m.rel;
    if (into && !out && m.high > 0.25 && m.climb > 3) out = m.rel;
  }, () => out > 0);
  check('a bottom turn keeps its speed', out > into * 0.72, `${into.toFixed(1)} in, ${out.toFixed(1)} out`);

  /* The same line with the legs and without: a pump is worth having. */
  const fast = (legs) => {
    let top = 0;
    until('assist', (m, s, up) => {
      s.steer = up ? 1 : -1;
      s.pop = legs && !up && m.high < 0.5;
      if (up && m.high < 0.4) top = Math.max(top, m.rel);
    }, (m) => m.ride > 8);
    return top;
  };
  const a = fast(false);
  const b = fast(true);
  check('letting go of a crouch at the bottom is speed', b > a + 1, `${a.toFixed(1)} and ${b.toFixed(1)}`);
  const hop = until('assist', (m, s, up) => {
    s.steer = up ? 1 : -1;
    s.pop = !up && m.high < 0.5;
  }, (m, seen) => seen.includes('pump'));
  check('and it stays on the water', hop.seen.includes('pump') && hop.m.state === 'ride');

  const flip = (mode, stop) => until(mode, (m, s, up) => {
    if (m.state === 'air') {
      s.stall = stop(m) ? 0 : 1;
      return;
    }
    s.steer = mode === 'assist' ? (up ? 1 : -1) : m.trim(up ? 1.6 : 0.05, 0);
    s.pop = up && m.high < 0.74 && m.high > 0.35;
  }, (m, seen) => seen.some((q) => q.flips), 1, 0.9);
  const done = flip('assist', (m) => m.over > 1);
  check('Assisted sees a flip through once it is begun', done.seen.some((q) => q.flips === 1 && /flip/.test(q.name)), done.m.why);
  const half = flip('manual', (m) => m.over > 2.6);
  check('and in Manual half of one is a fall', half.m.why === 'over', half.m.why || half.m.state);
  const slid = until('assist', (m, s, up) => {
    s.steer = up ? 1 : -1;
    s.stall = !up && m.high > 0.5 ? 1 : 0;
  }, (m, seen) => seen.some((q) => q.name === 'Tail slide'));
  check('weight back in a turn off the top is a tail slide', slid.seen.some((q) => q.name === 'Tail slide'));
}
{
  /* What the page says of a barrel is true: in Assisted, somebody who holds
   * the key when it says one is coming, and does no more, is in one. */
  let had = 0;
  let of = 0;
  for (const size of ['clean', 'heavy', 'giant']) {
    const B = makeBreak(size);
    for (let k = 0; k < SET.length; k += 1) {
      const m = new SurfModel(B, 'assist');
      let t = k * B.period + TOW_FROM * B.fall + B.lineAt(k, -185)[0];
      m.reset(k, t);
      let tube = 0;
      while (m.state !== 'down' && m.state !== 'out' && m.z < 200) {
        const s = { steer: 0, drive: 0, stall: 0, pop: false };
        const said = m.state === 'ride' && m.ph >= -3 && m.ph <= 0.2 && m.tube === 0 && B.lineAt(k, m.z + 24)[2] > 0.7;
        if (m.state === 'tow') s.drive = m.ph > -1.9 ? 1 : 0;
        else if (m.tube > 0) {
          s.drive = m.ph > 1 ? 1 : 0;
          s.stall = m.ph < 0.2 ? 1 : 0;
        } else if (said) s.stall = 1;
        else if (m.ph > 0.2) s.drive = 1;
        else if (m.ph < -3) s.steer = -1;
        m.step(SURF_STEP, s, t);
        t += SURF_STEP;
        tube = Math.max(tube, m.tube);
        m.tricks.length = 0;
      }
      of += 1;
      had += tube > 0.6 && m.state !== 'down' ? 1 : 0;
    }
  }
  check('a hand that only does what the tip says gets a barrel on every wave, and out of it', had === of, `${had} of ${of}`);
}
{
  /* The lesson: nothing in it is passed by waiting, and hands that make the
   * moves are through it. */
  const L = new SurfLesson();
  const idle = new SurfModel(makeBreak('heavy'), 'assist');
  for (let i = 0; i < 600; i += 1) L.look(1 / 60, idle, 0, []);
  const waited = L.done.size;
  const B = makeBreak('heavy');
  for (let k = 0; k < 9 && !L.over; k += 1) {
    const m = new SurfModel(B, 'assist');
    let t = k * B.period + TOW_FROM * B.fall + B.lineAt(k, -185)[0];
    m.reset(k, t);
    let up = false;
    for (let i = 0; i < 240 * 40 && m.state !== 'down' && m.state !== 'out'; i += 1) {
      const s = { steer: 0, drive: 0, stall: 0, pop: false };
      const now = L.now;
      if (m.state === 'tow') {
        s.drive = m.ph > -1.9 ? 1 : 0;
      } else if (m.state === 'air') {
        s.stall = now === 'flip' && m.over < 1 ? 1 : 0;
      } else if (now === 'tube') {
        s.stall = m.ph < 0.4 ? 1 : 0;
      } else {
        const fly = now === 'air' || now === 'flip';
        up = m.high < 0.25 || (up && m.high < (fly ? 0.9 : 0.68));
        s.steer = up ? 1 : -1;
        s.pop = now === 'pump' ? !up && m.high < 0.5 : fly && up && m.high > 0.35 && m.high < 0.74;
      }
      m.step(SURF_STEP, s, t);
      t += SURF_STEP;
      const did = [];
      if (m.event === 'go') did.push('rope');
      if (m.event === 'pump') did.push('pump');
      for (const q of m.tricks) {
        if (q.kind === 'turn' || q.kind === 'air') did.push(q.kind);
        if (q.flips) did.push('flip');
      }
      m.tricks.length = 0;
      L.look(SURF_STEP, m, B.lineAt(k, m.z + 24)[2], did);
    }
  }
  /*
   * SOMEBODY WHO HAS NEVER PLAYED. They read a card for half a second to a
   * second and a half, hold the key it says and nothing else, hit another one
   * time in ten, and let go when it is ticked. And hands that know nothing
   * and hit everything. Neither was tried until 2026-12-22: the first card's
   * own key, held, turned the first of them back into the white water in five
   * seconds, and the second outscored people surfing it.
   */
  const dice = (n) => {
    let a = n * 7919 + 3;
    return () => {
      a = (a * 1103515245 + 12345) & 0x7fffffff;
      return a / 0x7fffffff;
    };
  };
  const NONE = { steer: 0, drive: 0, stall: 0, pop: false };
  const reader = (r) => {
    let seen = null;
    let from = 0;
    let until = 0;
    let act = NONE;
    return (m, t, card) => {
      const all = MOVES.find((x) => x.id === card.now);
      const mv = all && all.first && m.state !== 'air' ? all.first : all;
      if (mv !== seen) {
        seen = mv;
        from = t + 0.55 + r();
      }
      if (t < until) return act;
      if (t < from || !mv || card.tick > 0) return NONE;
      until = t + 0.3 + r() * 0.35;
      let key = mv.then && mv.key === 'crouch' && m.high > 0.8 ? mv.then : mv.key;
      if (r() < 0.1) key = ['left', 'right', 'crouch'][Math.floor(r() * 3)];
      act = {
        steer: key === 'left' ? -1 : (key === 'right' || (key === 'crouch' && mv.then && m.high > 0.3) ? 1 : 0),
        drive: key === 'go' ? 1 : 0,
        stall: key === 'back' ? 1 : 0,
        pop: key === 'crouch',
      };
      return act;
    };
  };
  const wild = (r) => {
    let until = 0;
    let act = NONE;
    return (m, t) => {
      if (m.state === 'tow') return { ...NONE, drive: 1 };
      if (t < until) return act;
      until = t + 0.2 + r() * 0.5;
      const q = r();
      act = { steer: q < 0.35 ? -1 : (q < 0.7 ? 1 : 0), drive: r() < 0.4 ? 1 : 0, stall: r() < 0.15 ? 1 : 0, pop: r() < 0.2 };
      return act;
    };
  };
  for (const size of Object.keys(SIZES)) {
    const Z = makeBreak(size);
    const go = (hands, k, card) => {
      const m = new SurfModel(Z, 'assist');
      const c = new WaveCard();
      let t = k * Z.period + TOW_FROM * Z.fall + Z.lineAt(k, -185)[0];
      m.reset(k, t);
      let did = [];
      let s = NONE;
      for (let i = 0; i < 240 * 70 && m.state !== 'down' && m.state !== 'out'; i += 1) {
        if (i % 4 === 0) {
          s = hands(m, t, card);
          card.look(1 / 60, m, Z.lineAt(k, m.z + 24)[2], did);
          did = [];
        }
        m.step(SURF_STEP, s, t);
        t += SURF_STEP;
        if (m.event === 'go') did.push('rope');
        if (m.event === 'pump') did.push('pump');
        for (const q of m.tricks) {
          c.add(q);
          did.push(q.kind);
          if (q.flips) did.push('flip');
        }
        m.tricks.length = 0;
      }
      return { ride: m.ride, mark: c.mark() };
    };
    const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    const heats = Array.from({ length: 18 }, (_, n) => {
      const card = new SurfLesson();
      const hands = reader(dice(n));
      return [0, 1, 2].map((w) => go(hands, n + w, card));
    });
    const rides = [0, 1, 2].map((w) => mid(heats.map((q) => q[w].ride)));
    const best = mid(heats.map((q) => Math.max(...q.map((x) => x.mark))));
    const mad = Array.from({ length: 54 }, (_, n) => go(wild(dice(n)), n, new SurfLesson()).mark);
    const mean = mad.reduce((a, b) => a + b, 0) / mad.length;
    /* the giants are not where anybody starts, and are allowed to win */
    const all = size === 'giant' ? 1 : 3;
    check(`${size}: a first heat, doing what the cards say, ${all === 3 ? 'is three real rides' : 'starts with a real ride'}`, rides.slice(0, all).every((q) => q > 20), rides.map((q) => `${q.toFixed(0)} s`).join(', '));
    check(`${size}: and is worth more than hitting every key`, best > mean + 1.5, `${best.toFixed(1)} and ${mean.toFixed(1)}`);
  }
  check('no move is learnt by waiting', waited === 0, String(waited));
  check('and hands that do what the card says learn them all', L.done.size === MOVES.length, `${L.done.size} of ${MOVES.length}: ${MOVES.filter((m) => !L.done.has(m.id)).map((m) => m.id).join()}`);
  check('what is kept of it is only its own words', new SurfLesson(['rope', 'x', 4]).done.size === 1 && new SurfLesson('no').done.size === 0);
}

console.log('the film');
{
  /* A heat of three as the page records it, by a bot that jumps. */
  const B = makeBreak('heavy');
  const film = (filmed) => {
    const F = [];
    let clock = 0;
    for (let k = 0; k < 3; k += 1) {
      const m = new SurfModel(B, 'assist');
      const bot = new SurfBot(0.95, 40 + k);
      const from = k * B.period + TOW_FROM * B.fall + B.lineAt(k, -185)[0];
      let t = from;
      m.reset(k, t);
      for (let i = 0; i < 240 * 45 && m.state !== 'down' && m.state !== 'out'; i += 1) {
        m.step(SURF_STEP, bot.think(m, SURF_STEP, t), t);
        t += SURF_STEP;
        if (i % 8 === 0) {
          F.push({
            t, w: k, at: clock + t - from, x: m.x - B.crestX(k, t), y: m.y, z: m.z, fy: m.fy, lean: m.lean, rel: m.rel, u: m.u, state: { tow: 0, ride: 1, air: 2, down: 3, out: 4 }[m.state], tube: m.tube > 0, f: filmed && filmed(t - from) ? { id: 7, name: 'Kaia' } : null,
          });
        }
      }
      clock += t - from;
    }
    return { F, long: clock };
  };
  const { F, long } = film();
  const end = planEdit(F);
  const cuts = [];
  F.forEach((q, i) => {
    if (!i || q.set !== F[i - 1].set) cuts.push(i);
  });
  let split = 0;
  let jumps = 0;
  F.forEach((q, i) => {
    if (q.state === 2 && F[i - 1].state !== 2) {
      let j = i;
      while (F[j + 1] && F[j + 1].state === 2 && F[j + 1].w === q.w) j += 1;
      if (F[j].at - q.at > 0.9) {
        jumps += 1;
        split += F[i - 5].set === F[j].set ? 0 : 1;
      }
    }
  });
  check('a jump is all in the one shot, leaving and landing', jumps > 0 && split === 0, `${split} cut of ${jumps}`);
  const lens = cuts.map((c, n) => F[(cuts[n + 1] || F.length) - 1].at - F[c].at);
  check('no shot is a flash and none is a wait', Math.min(...lens) > 0.75 && Math.max(...lens) < 14, `${Math.min(...lens).toFixed(1)} to ${Math.max(...lens).toFixed(1)} s, ${cuts.length} shots`);
  check('the same shot is not used twice running', cuts.every((c, n) => !n || F[c].shot !== F[cuts[n - 1]].shot || F[c].state !== 1 || F[c - 1].w !== F[c].w));
  check('every moment has a shot there is', F.every((q) => SHOTS[q.shot] && Number.isFinite(q.cx + q.cy)));
  check('the film clock only goes forward, and is longer for the slow parts', F.every((q, i) => !i || q.at >= F[i - 1].at) && end > long + 1 && end < long * 1.6, `${long.toFixed(0)} s ridden, ${end.toFixed(0)} s of film`);
  const inside = F.filter((q, i) => q.tube && F[i - 20] && F[i - 20].tube && F[i + 20] && F[i + 20].tube);
  check('a barrel is seen from the barrel or its mouth', inside.every((q) => q.shot === 'tube' || q.shot === 'mouth'), String(inside.length));

  const by = new Set();
  const G = film((s) => (s > 6 && s < 12) || (s > 12.3 && s < 14) || (s > 20 && s < 20.4)).F;
  planEdit(G, by);
  const mine = G.filter((q) => q.cut);
  check('a friend who had them in shot is used, through a blink, and named', by.has('Kaia') && mine.length > 3 * 7 * 30 * 0.9 && mine.every((q) => q.f), String(mine.length));
  check('and not for a glance', !G.some((q) => q.cut && q.t - G.find((g) => g.w === q.w).t > 19 && q.t - G.find((g) => g.w === q.w).t < 21));
}

console.log('the goals');
{
  const kept = new Map();
  const store = { getItem: (k) => kept.get(k) || null, setItem: (k, v) => kept.set(k, v) };
  const G = new SurfGoals(store);
  const wave = (o) => ({ list: [], mark: 0, tube: 0, fell: false, made: false, full: false, size: 'heavy', mode: 'assist', ...o });
  const first = G.up().map((g) => g.id).join();
  const got = G.tell('on', wave({ made: true, mark: 6.4, list: [{ kind: 'tube', name: 'Barrel', secs: 3.2 }] })).map((g) => g.id).join();
  const again = G.tell('on', wave({ made: true, mark: 6.4 })).length;
  const back = new SurfGoals(store);
  check('a wave does what it did, once, and it is kept', got === 'ride,tube,six,deep' && again === 0 && back.done.size === 4 && back.up().map((g) => g.id).join() !== first, got);
  const all = wave({
    list: [
      { kind: 'turn', name: 'Off the lip' }, { kind: 'turn', name: 'Cutback' }, { kind: 'drop', name: 'Late drop' },
      { kind: 'air', name: 'Air 360, rail grab', spins: 2, held: 1 }, { kind: 'air', name: 'Backflip', flips: 1 }, { kind: 'turn', name: 'Tail slide' }, { kind: 'tube', name: 'Deep barrel', secs: 6 }, { kind: 'tube', name: 'Barrel', secs: 1 },
    ],
    mark: 9.4, made: true, full: true, size: 'giant', mode: 'manual',
  });
  G.tell('on', all);
  G.tell('heat', { total: 18, place: 1, alone: true, falls: 0, size: 'giant', mode: 'manual' });
  check('every one of them can be done', G.done.size === GOALS.length && !G.up().length, `${G.done.size} of ${GOALS.length}`);
  kept.set('webfpv.surf.goals.v1', '{"a":1');
  check('and what is not a list is none done', new SurfGoals(store).done.size === 0);
}

console.log('the wire');
{
  const B = makeBreak('heavy');
  let worst = 0;
  let wrong = 0;
  for (let i = 0; i < 3000; i += 1) {
    const k = Math.floor(i / 3);
    const at = B.lineAt(k, -190)[0];
    const t = k * PERIOD + at + (i % 3) * 14;
    const x = B.crestX(k, t) - 4 + (i % 22);
    const p = unwire({ px: Math.round(toWire(B, k, x, t) * 50) / 50 }, B, t + 0.08);
    worst = Math.max(worst, Math.abs(p.px - x - B.speed * 0.08));
    if (p.wave !== k) wrong += 1;
  }
  check('a surfer comes out of it where they were, on their own wave', worst < 0.011 && !wrong, `${(worst * 1000).toFixed(0)} mm at worst, ${wrong} on another`);
  /* 5400 s is where a room's sea goes round: a whole number of sets. */
  check('and the sea goes round on a whole set', (5400 / PERIOD) % SET.length === 0 && X_IN < 0);
}

console.log('the picture');
{
  /* High's contact shade drew faint level stripes on the water until it said
   * which texel it was reading. A join with another branch took that away
   * from every map but two on 2026-12-22, and no check could see it. */
  const read = (f) => readFileSync(new URL(`../src/maps/${f}`, import.meta.url), 'utf8');
  const asks = /shadePipeline\(pipeline, \{ texel: [^}]*options\.sky/.test(read('built/index.js'));
  const bring = [['surf', 'build'], ['downhill', 'index'], ['gtring', 'index']].filter(([m, at]) => /buildBuilt\([\s\S]{0,400}?\bsky\b/.test(read(`${m}/${at}.js`))).map(([m]) => m);
  check('a map with a sky of its own has its shade read one texel, so no stripes', asks && bring.length === 3, bring.join(', '));
}

console.log('the words');
{
  /* The Steam edition speaks nine more languages, and a line with nothing
   * written for it is English in the middle of a page of Japanese. Nothing
   * breaks, so nobody hears of it: this is what says so. */
  const at = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const source = JSON.parse(at('scripts/i18n/source.json'));
  const has = (w) => [w, w.replace(/\d+(\.\d+)?/g, '{0}'), w.replace(/[.:!]$/, '')].some((x) => source[keyOf(fold(x))] !== undefined);
  const surf = at('src/game/surf.js');
  const strings = (code) => [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map((m) => (m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
  /* What stands between a call's own brackets, however many are in it. */
  const calls = [...surf.matchAll(/\btrf?\(/g)].flatMap((m) => {
    let deep = 1;
    let i = m.index + m[0].length;
    for (const from = i; i < surf.length; i += 1) {
      if (surf[i] === '(') deep += 1;
      if (surf[i] === ')') deep -= 1;
      if (!deep) return strings(surf.slice(from, i));
    }
    return [];
  });
  const tables = ['MODE_NAMES', 'CAM_NAMES', 'KIT_NAMES', 'SIZE_SAYS', 'NEXT_TIME'].map((n) => strings(new RegExp(`const ${n} = ([\\[{][\\s\\S]*?\\n?[\\]}]);`).exec(surf)[1]));
  const words = new Set([
    ...calls, ...tables.flat(), ...Object.values(SIZES).map((s) => s.name), ...SET.map((s) => s.name),
    ...SHOUTS.map((s) => s[1]), ...MOVES.flatMap((m) => [m.says, m.first ? m.first.says : m.says]), ...GOALS.map((g) => g.says), ...Object.values(WHY).map((w) => `${w}!`),
  ].filter((w) => /[A-Z][a-z]|^[A-Z]+$|\{\d\} [a-z]/.test(w)));
  const bare = [...words].filter((w) => !has(w));
  check('every word of the surfing is written in the Steam languages', words.size > 90 && tables.every((t) => t.length > 1) && !bare.length, bare.length ? bare.join(' | ') : `${words.size} of them`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
