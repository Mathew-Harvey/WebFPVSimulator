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
 * out of the wire where they were. And, at all nine spots and every size
 * ('the spots'), that each is the wave it is meant to be and that surfing it is
 * worth more than a key held, a key mashed or a beat kept with the eyes shut;
 * and ('what a mark is made of') what each thing done on a wave pays. And that
 * nobody is ever put anywhere ('how it moves'), nor drawn anywhere ('how it is
 * drawn'), but where they were going.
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
  makeBreak, SIZES, PERIOD, SET, Z_IN, Z_OUT, X_IN, RYUJIN, C_FACE, C_WALL, C_ROOF, C_TIP,
} from '../src/maps/surf/wave.js';
import { SPOTS } from '../src/maps/surf/spots.js';
import { DOING, rideSteps, promise, takeAt, takesOf } from '../src/maps/surf/takes.js';
import { toWire, unwire } from '../src/maps/surf/wire.js';
import {
  SurfModel, SURF_STEP, TOW_FROM, WHY, keyHand, seenOut,
} from '../src/game/surfmodel.js';
import { STYLES, SurfBot } from '../src/game/surfbot.js';
import { SHOUTS, WaveCard, heatOf, judgesOf } from '../src/game/surfjudge.js';
import { Field, RIVALS } from '../src/game/surfheat.js';
import { GOALS, SurfGoals } from '../src/game/surfgoals.js';
import { SHOTS, planEdit } from '../src/game/surfedit.js';
import { MOVES, SurfLesson } from '../src/game/surflesson.js';
import { HAND } from '../src/maps/surf/body.js';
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
    seen.push([t, m.high, m.ph, Math.atan2(m.fx * m.S.tx + m.fy * m.S.ty, m.fz), m.rel, m.climb, m.brk.lineAt(m.k, m.z + 24)[2]]);
    while (seen.length > 1 && seen[1][0] <= t - (stick ? 0.2 : 0.25)) seen.shift();
    if (t < next) return keys;
    next = t + (stick ? 0.03 : 0.12);
    const [, high, ph, tip, rel, climb, far] = seen[0];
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
    else if (ph < (bold ? 0.3 : -1.2) && (high < 0.55 || (kind === 'brave' && far > 0.7)) && rel > 12) keys.stall = 1;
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

/*
 * AND THE HANDS THAT ARE NOT A PERSON WHO CAN SURF, tried on every wave there
 * is. `reader` has never played: they do what the card says (the moves, below).
 * `wild` hits everything.
 */
const NONE = { steer: 0, drive: 0, stall: 0, pop: false };
const dice = (n) => {
  let a = n * 7919 + 3;
  return () => {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    return a / 0x7fffffff;
  };
};
const reader = (r) => {
  let seen = null;
  let from = 0;
  let until = 0;
  let was = 0;
  let act = NONE;
  return (m, t, card) => {
    const all = MOVES.find((x) => x.id === card.now);
    const mv = all && all.first && m.state !== 'air' ? all.first : (all && all.far && card.far ? all.far : all);
    /* a check gives them the wave behind the one they rode, which began before
     * they were off it: the key they had down then is not still down */
    if (t < was) until = 0;
    if (mv !== seen || t < was) {
      seen = mv;
      from = t + 0.55 + r();
    }
    was = t;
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

/*
 * When a wave is handed over: the page's own start of one (surf.js, `lead`) and
 * the bots' (takes.js). Until 2026-12-23 every wave in this file began as the
 * lip got to twenty nine metres further up the line than the board is, and so
 * three seconds before the game begins it, which nobody playing it can.
 */
const atRope = (brk, k) => k * brk.period + brk.raw.lineAt(k, brk.towZ)[0] + TOW_FROM * brk.fall;

/* One wave, start to end, by whoever `think` is. `own` is hands that let go of
 * the rope themselves, which the bots do: let go for them, a bot had not begun
 * its ride as far as it knew, and stood there for the length of the wave. */
function surf(brk, mode, k, think, trail = null, own = false, go = -1.9) {
  const m = new SurfModel(brk, mode);
  const card = new WaveCard();
  let t = atRope(brk, k);
  m.reset(k, t);
  let tube = 0;
  let flow = 0;
  let bad = 0;
  for (let i = 0; i < 240 * 70 && m.state !== 'down' && m.state !== 'out'; i += 1) {
    const s = m.state === 'tow' && !own ? (m.ph > go ? LET_GO : ROPE) : think(m, t);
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
    /* They look for it, and wait for one that is coming, as the page says to.
     * (Till 2026-12-23 they only slowed when they were low down, whatever was in
     * front of them, and three of nine was asked: it was luck which three.) */
    ['assist', 'brave', 'on keys and after the barrel, gets the length of the wave and in it', (r) => r.long >= 7 && r.tubes >= 6],
    ['manual', 'stick', 'on a stick, rides in', (r) => r.made >= 8],
    /* This was a mark over 3 till 2026-12-23. They go up at one height and down
     * at another, the same small turn from end to end, and never look at the
     * lip: a beat, but for where it is kept. Turning on a beat had been worth a
     * nine, and is not now, so what is asked of them is the ride. Somebody who
     * does look has their mark asked for in 'the spots'. */
    ['manual', 'keys', 'on keys, has a ride and not a fall', (r) => r.mean > 9 && r.mark > 1.2],
  ]) {
    const runs = [];
    /* Somebody on keys in Manual is a coin that is thrown: nine waves of it on a
     * giant are a mark of anything from under one to nearly two. So they have
     * every wave of the set seven times over, let go of the rope a little later
     * each time, and it is what they are asked for that is the same. */
    const throws = kind === 'keys' && mode === 'manual' ? [-2.5, -2.3, -2.1, -1.9, -1.7, -1.5, -1.3] : [-1.9];
    const waves = throws.length > 1 ? 6 : 9;
    for (const let1 of throws) {
      for (let k = 0; k < waves; k += 1) runs.push(surf(B, mode, k, person(kind, mode), null, false, let1));
    }
    const n = {
      made: runs.filter((r) => r.made).length,
      long: runs.filter((r) => r.ride > 20).length,
      tubes: runs.filter((r) => r.tube > 1).length,
      mean: runs.reduce((a, r) => a + r.ride, 0) / runs.length,
      mark: runs.reduce((a, r) => a + r.mark, 0) / runs.length,
    };
    check(`${size}, ${mode === 'assist' ? 'Assisted' : 'Manual'}: a person ${says}`, ok(n) && runs.every((r) => !r.bad), `${n.made} of ${runs.length} made, ${n.tubes} with a barrel, ${n.mean.toFixed(0)} s and ${n.mark.toFixed(1)} a wave`);
  }
  /* Hands off: Assisted holds a line, and nothing throws them at once. */
  const idle = [];
  for (let k = 0; k < 3; k += 1) idle.push(surf(B, 'assist', k, () => ROPE));
  check(`${size}: hands off, nobody is thrown in the first seconds`, idle.every((r) => r.made || r.ride > 4), idle.map((r) => `${r.ride.toFixed(0)}s${r.made ? '' : ` ${r.why}`}`).join(', '));
  /* And the bots, who the player is up against and films. */
  const bots = [];
  for (let k = 0; k < 9; k += 1) {
    const b = new SurfBot(0.8, 11 + k);
    bots.push(surf(B, 'manual', k, (m, t) => b.think(m, SURF_STEP, t), null, true));
  }
  check(`${size}: the bots surf it and get in it`, bots.filter((r) => r.made).length >= 7 && bots.filter((r) => r.tube > 1).length >= 7, `${bots.filter((r) => r.made).length} of 9, ${bots.filter((r) => r.tube > 1).length} barrels, best ${Math.max(...bots.map((r) => r.mark))}`);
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
    /* a turn to a part of the wave, for one part holds only so much turning */
    ['a', 'b', 'c', 'd', 'e'].forEach((name, i) => w.add({ name, kind: 'turn', pts: 0.8, at: i * gap, part: i }));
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
  let t = atRope(B, 0);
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
    best = m.tricks.find((q) => q.kind === 'air' && q.secs === 0 && q.pts > 0.05) || null;
    m.tricks.length = 0;
  }
  return { best, why: m.why };
}
{
  const none = flyer('manual', () => false);
  const some = flyer('manual', (m) => m.vy > -4);
  const late = flyer('manual', () => true);
  const helped = flyer('assist', () => true);
  /* A hop out on the shoulder, which was worth 1.8 for being a second long and
   * is a tenth of a point now: what is held to is what a hand adds to it. */
  check('held and let go is worth more than an air without', none.best && some.best && some.best.held > 0.4 && some.best.pts > none.best.pts * 1.5, `${none.best && none.best.pts.toFixed(2)} and ${some.best && some.best.pts.toFixed(2)}`);
  check('held into the water it throws them, in Manual', !late.best && late.why === 'grab', late.why);
  check('and Assisted lets go for them', Boolean(helped.best && helped.best.held > 0.4), helped.why);
}

console.log('the moves');
/* On the heavy wave, by a rule for the hands, until `stop` has what it came
 * for. `seen` gets every trick and event. */
function until(mode, hands, stop, k = 0, top = 0.68) {
  const B = makeBreak('heavy');
  const m = new SurfModel(B, mode);
  let t = atRope(B, k);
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
  /* From the first time they have been up it: with the weight back down the
   * drop as well, the white water has them before there is a top to turn off. */
  let been = false;
  const slid = until('assist', (m, s, up) => {
    s.steer = up ? 1 : -1;
    s.stall = !up && been && m.high > 0.5 ? 1 : 0;
    been = been || up;
  }, (m, seen) => seen.some((q) => q.name === 'Tail slide'));
  check('weight back in a turn off the top is a tail slide', slid.seen.some((q) => q.name === 'Tail slide'));
}
{
  /* What the page says of a barrel is true: in Assisted, somebody who holds
   * the key when it says one is coming, and goes when it says to go, is in one
   * and out of it. The lines are coach()'s in src/game/surf.js. */
  let had = 0;
  let of = 0;
  for (const size of ['clean', 'heavy', 'giant']) {
    const B = makeBreak(size);
    for (let k = 0; k < SET.length; k += 1) {
      const m = new SurfModel(B, 'assist');
      let t = atRope(B, k);
      m.reset(k, t);
      let tube = 0;
      while (m.state !== 'down' && m.state !== 'out' && m.z < 200) {
        const s = { steer: 0, drive: 0, stall: 0, pop: false };
        const said = m.state === 'ride' && m.ph >= -3 && m.ph <= 0.35 && m.tube === 0 && B.lineAt(k, m.z + 24)[2] > 0.7;
        if (m.state === 'tow') s.drive = m.ph > -1.9 ? 1 : 0;
        else if (m.tube > 0) {
          s.drive = m.due > 0.3 || m.ph > 1.4 ? 1 : 0;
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
  {
    /* told to drop, and going up: the card says no, and not to a tap of it */
    const Q = new SurfLesson(['rope']);
    const m = { state: 'ride', tube: 0, high: 0.7, climb: 0, load: 0, turn: { yaw: 0 }, ph: -1 };
    const up = { steer: 1, drive: 0, stall: 0 };
    for (let i = 0; i < 10; i += 1) Q.look(1 / 60, m, 0, [], up);
    const tap = Q.wrong;
    for (let i = 0; i < 20; i += 1) Q.look(1 / 60, m, 0, [], up);
    const held = Q.wrong;
    Q.look(1 / 60, m, 0, [], { ...up, steer: -1 });
    const right = Q.wrong;
    Q.look(1 / 60, m, 0, ['down'], up);
    check('the lesson says no to the other key held, not to a tap of it, and a drop called for is a drop done', !tap && held && !right && Q.done.has('down'));
    /* thrown off a step on the way down: no jump of theirs, so not the card for one */
    const S = new SurfLesson(['rope']);
    S.look(1 / 60, m, 0, []);
    S.look(1 / 60, { ...m, state: 'air' }, 0, []);
    check('off a step in the face, the lesson stays on what it had asked for', S.now === 'down', S.now);
    const c = new WaveCard();
    c.add({ kind: 'run', name: 'Long run', pts: 1, secs: 5, at: 9 });
    const none = c.tube;
    c.add({ kind: 'tube', name: 'Barrel', pts: 1, secs: 2, at: 19 });
    check('seconds in front of the white water are not seconds in a barrel', none === 0 && c.tube === 2, `${none} and ${c.tube}`);
  }
  const B = makeBreak('heavy');
  for (let k = 0; k < 9 && !L.over; k += 1) {
    const m = new SurfModel(B, 'assist');
    let t = atRope(B, k);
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
  for (const size of Object.keys(SIZES)) {
    const Z = makeBreak(size);
    const go = (hands, k, card) => {
      const m = new SurfModel(Z, 'assist');
      const c = new WaveCard();
      let t = atRope(Z, k);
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
  /* A card nobody follows is in the way of the wave, and goes for a while. One
   * somebody is doing is waited for: a barrel takes ten seconds to come to
   * whoever has slowed down for it. */
  {
    const asked = (done, over) => {
      const Q = new SurfLesson(done);
      const m = {
        state: 'ride', tube: 0, ph: -3, high: 0.9, climb: 0, load: 0, lift: 9, run: 0, over: 0, turn: { yaw: 0 },
      };
      Q.look(1 / 60, m, 0.9, []);
      const id = Q.now;
      let i = 0;
      for (; i < 60 * 14 && Q.now === id; i += 1) {
        over(m, i / 60);
        Q.look(1 / 60, m, 0.9, []);
      }
      return [id, i / 60];
    };
    const left = asked(['rope'], () => {});
    const kept = asked(['rope', 'down', 'up', 'turn', 'pump'], (m, t) => { m.ph = -3 + 0.24 * t; });
    check('a card nobody follows goes away, and one being done is waited for', left[0] === 'down' && left[1] > 7 && left[1] < 11 && kept[0] === 'tube' && kept[1] > 13, `${left[0]} ${left[1].toFixed(0)} s, ${kept[0]} ${kept[1].toFixed(0)} s and more`);
    const Z = makeBreak('heavy');
    const on = [0, 1, 2].map((k) => {
      const m = new SurfModel(Z, 'assist');
      const c = new WaveCard();
      let t = atRope(Z, k);
      m.reset(k, t);
      for (let i = 0; i < 240 * 70 && m.state !== 'down' && m.state !== 'out'; i += 1) {
        m.step(SURF_STEP, NONE, t);
        t += SURF_STEP;
        for (const q of m.tricks) c.add(q);
        m.tricks.length = 0;
      }
      return c.mark();
    });
    check('and somebody who only holds on, all the way in, has a mark for it, a small one', on.every((q) => q > 0.2 && q < 1), on.map((q) => q.toFixed(1)).join(', '));
  }
  /* All that are asked for there. Running ahead of the white water is taught
   * where that is what is scored, and so is asked of the same hands there. */
  const here = MOVES.filter((m) => !m.runs);
  check('and hands that do what the card says learn them all', L.over && here.every((m) => L.done.has(m.id)), `${here.filter((m) => L.done.has(m.id)).length} of ${here.length}: ${here.filter((m) => !L.done.has(m.id)).map((m) => m.id).join()}`);
  const ran = ['surfforte', 'surfbank'].map((id) => {
    const Z = makeBreak('clean', SPOTS[id]);
    let n = 0;
    let marks = 0;
    for (let q = 0; q < 12; q += 1) {
      const card = new SurfLesson(here.map((m) => m.id));
      card.runs = true;
      const r = ride(Z, 'assist', q % 6, reader(dice(q)), { card });
      n += card.done.has('run') ? 1 : 0;
      marks += r.by.run || 0;
    }
    return [SPOTS[id].name, n, marks / 12];
  });
  check('and to run ahead of the white water, where that is what is scored', ran.every(([, n, by]) => n >= 9 && by > 0.4), ran.map(([name, n, by]) => `${name}: ${n} of 12 first waves, ${by.toFixed(1)} a wave for it`).join('; '));
  check('what is kept of it is only its own words', new SurfLesson(['rope', 'x', 4]).done.size === 1 && new SurfLesson('no').done.size === 0);
}

/* ---- every spot, every size, every sort of hands ---- */

/* One wave at any spot, from the rope to the end of it. `rope` is the phase the
 * hands let go of it at, or null for hands that do that themselves. */
function ride(B, mode, k, hands, { rope = -1.9, net = 1, card = null, quiet = false } = {}) {
  const m = new SurfModel(B, mode);
  const c = new WaveCard();
  let t = atRope(B, k);
  m.net = net;
  m.reset(k, t);
  const r = {
    face: 0, top: 0, tube: 0, tubes: 0, steps: 0, low: 0, bad: 0, down: 0, first: 0, by: {}, list: [],
  };
  let s = NONE;
  let did = [];
  let from = m.z;
  let i = 0;
  for (; i < 240 * 90 && m.state !== 'down' && m.state !== 'out'; i += 1) {
    if (rope !== null && m.state === 'tow') {
      s = { ...NONE, drive: m.ph > rope ? 1 : 0 };
      if (card && i % 4 === 0) card.look(1 / 60, m, 0, []);
    } else if (!card) {
      s = hands(m, t);
    } else if (i % 4 === 0) {
      s = hands(m, t, card);
      card.look(1 / 60, m, B.lineAt(k, m.z + 24)[2], did);
      did = [];
    }
    m.step(SURF_STEP, s, t);
    t += SURF_STEP;
    if (m.event === 'go') {
      did.push('rope');
      from = m.z;
    }
    if (m.event === 'pump') did.push('pump');
    if (m.event === 'step') r.steps += 1;
    if (m.state === 'ride') r.face = Math.max(r.face, m.h);
    if (m.state === 'ride' || m.state === 'air') r.low = Math.min(r.low, m.y);
    if (m.tube > 0) {
      r.tube += SURF_STEP;
      r.tubes += m.tube <= SURF_STEP * 1.5 ? 1 : 0;
    }
    if (m.tube > 0 || m.state === 'air') c.hold(m.ride);
    for (const q of m.tricks) {
      c.add(q);
      did.push(q.kind);
      if (q.flips) did.push('flip');
      if (q.kind === 'tube' && !r.first) r.first = m.ride;
      r.by[q.kind] = (r.by[q.kind] || 0) + c.list[c.list.length - 1].plus;
      if (!quiet) r.list.push(q);
    }
    m.tricks.length = 0;
    r.bad += Number.isFinite(m.x + m.y + m.z + m.speed) ? 0 : 1;
  }
  return Object.assign(r, {
    made: m.state === 'out', rode: m.made, stuck: m.state !== 'out' && m.state !== 'down', why: m.why, ride: m.ride, top: m.top * 3.6, mark: c.mark(), down: m.z - from, card: c,
  });
}

/*
 * SOMEBODY WHO SURFS, on keys, in Assisted: a fifth of a second late, and they
 * look. Late off the rope, and to the bottom of it or straight in to a barrel
 * that is there already. Where one is coming they
 * wait for it, stay in it, and go when the page says go. Where there is a wall
 * they go up it by the lip and come round at the top. Where it crumbles and the
 * panel came for that they run in front of the white water. And over the back
 * at the end.
 */
function looks(seed, late = -1.2) {
  const r = dice(seed);
  const seen = [];
  let keys = NONE;
  let next = 0;
  let what = 'drop';
  let from = 0;
  let ran = 0;
  let turned = 0;
  let go = false;
  return (m, t) => {
    if (m.state === 'tow') return { ...NONE, drive: m.ph > late ? 1 : 0 };
    const B = m.brk;
    seen.push({
      t, high: m.high, ph: m.ph, climb: m.climb, rel: m.rel, tube: m.tube, air: m.state === 'air', far: B.lineAt(m.k, m.z + 24)[2], pit: B.lineAt(m.k, m.z + 8)[2], z: m.z, due: m.due,
    });
    while (seen.length > 1 && seen[1].t <= t - 0.22) seen.shift();
    if (t < next) return keys;
    next = t + 0.08 + r() * 0.05;
    const q = seen[0];
    const k = { ...NONE };
    keys = k;
    const to = (w) => {
      what = w;
      from = t;
    };
    if (q.air) return k;
    if (what === 'drop' && q.far > 0.8 && q.pit > 0.7) {
      /* where the barrel is there as they stand up, the page says so, and
       * nobody who has seen it goes to the bottom first */
      to('down');
    }
    if (what === 'drop') {
      k.steer = -1;
      k.drive = (m.panel.run || 1) > 2 ? 1 : 0;
      from = from || t;
      if (q.high < 0.2 || t - from > (B.size.h > 12 ? 6.5 : 4)) to('up');
      return k;
    }
    if (q.z > B.zOut - 10 && q.ph < 0) {
      k.steer = 1;
      k.stall = q.high > 0.7 ? 1 : 0;
      return k;
    }
    if (q.tube > 0) {
      if (q.due > 0.3 || q.ph > 1.4) go = true;
      else if (q.due < 0.05 && q.ph < 1.15) go = false;
      if (go) k.drive = 1;
      else if (q.ph < 0.85) k.stall = 1;
      what = 'down';
      return k;
    }
    go = false;
    const end = q.z > B.zOut - 75;
    if (q.far > 0.6 && q.z < B.last && q.pit > 0.5 && q.ph > -2.4) {
      k.stall = q.ph < 0.8 ? 1 : 0;
      what = 'down';
      return k;
    }
    const runs = (m.panel.run || 1) > 1.5;
    if (what === 'run') {
      if (t - from <= 7.5 && q.pit <= 0.5 && !end) {
        k.stall = q.ph < 0.2 && q.rel > 1.02 * B.speed ? 1 : 0;
        k.drive = q.ph > 0.2 ? 1 : 0;
        k.steer = q.high < 0.22 ? 1 : (q.high > 0.6 ? -1 : 0);
        return k;
      }
      what = 'down';
    }
    if (q.ph > 0.15) {
      k.drive = 1;
      if (what !== 'down') to('down');
      if (!runs || end || q.ph > 0.45) return k;
    }
    if (what === 'up') {
      k.steer = 1;
      if (q.high > 0.68 - Math.max(0, q.climb) * 0.02) {
        turned += 1;
        to('down');
      }
      if (t - from > 2.6) to('down');
      return k;
    }
    k.steer = -1;
    k.stall = q.ph < -0.75 && q.rel > 12 ? 1 : 0;
    k.drive = q.ph > -0.35 ? 1 : 0;
    if (q.high < 0.3 || t - from > 2.4) {
      if (runs && !end && ran < 1 + turned / 2 && q.far < 0.5) {
        ran += 1;
        to('run');
      } else {
        to('up');
      }
    }
    return k;
  };
}

/*
 * A BLIND CLOCK: keys on a beat that never looks. 'rope -1.2 A0.8 | D1.1 A1.1'
 * lets go of the rope at that phase, holds A for eight tenths, and then goes
 * round the rest of it for ever. A hand is not a quartz, so each is up to an
 * eighth long or short.
 */
const BEAT = {
  '-': {}, A: { steer: -1 }, D: { steer: 1 }, S: { stall: 1 }, W: { drive: 1 }, J: { pop: true },
};
function clockOf(says) {
  const w = says.split(/[ |]+/);
  const [first, ...beat] = w.slice(2).map((x) => {
    const [, keys, secs] = x.match(/^(-|[A-Z]+)([\d.]+)$/);
    return [Object.assign({ ...NONE }, ...[...keys].map((c) => BEAT[c])), Number(secs)];
  });
  return { rope: Number(w[1]), first, beat };
}
function blind({ rope, first, beat }, seed) {
  const r = dice(seed);
  let i = -1;
  let end = null;
  let key = NONE;
  return (m, t) => {
    if (m.state === 'tow') return { ...NONE, drive: m.ph > rope ? 1 : 0 };
    if (end === null || t >= end) {
      const [keys, secs] = i < 0 ? first : beat[i % beat.length];
      i += 1;
      end = (end ?? t) + secs * (0.875 + 0.25 * r());
      key = keys;
    }
    return key;
  };
}
/*
 * The best of each search over clocks: 2026-12-23, every spot, size and amount
 * of help, five hundred to two thousand waves each (a third of them clocks out
 * of the air and the rest changes to the ten best so far). Before it a clock was
 * worth 9.3 a wave at Ryujin Point. The last three of each are from a second
 * search the same day, on the slower seas: letting go of every key for two
 * seconds in three was worth 6.2 a wave in Manual on the giants, and is not.
 * On the slabs the last two or three are from a search of Manual alone the same
 * evening, once keys had been given a hand there: a foot forward and a tap up
 * now and then was an 8 on half of the waves at Cannon Reef, and had been before.
 */
const CLOCKS = {
  surf: [
    ['heavy', 'manual', 1, 'rope -1.2 AW1.50 | AW0.25 D1.51 AW0.39 S0.18'],
    ['clean', 'assist', 1, 'rope -1.8 -0.09 | A1.29 D0.27 DS0.60'],
    ['clean', 'assist', 0.35, 'rope -1.8 -0.03 | A1.72 D0.38 DS0.36'],
    ['giant', 'assist', 0.35, 'rope -1.0 A0.89 | DJ0.81 AJ3.32'],
    ['clean', 'manual', 1, 'rope -1.2 -0.56 | AW0.22 D1.01 AW0.30 AS0.22'],
    ['clean', 'assist', 0.35, 'rope -1.8 -0.09 | A1.77 D0.27 DS0.65'],
    ['heavy', 'manual', 1, 'rope -1.2 W0.87 | AW0.33 S0.39 -1.60 DW0.68'],
  ],
  surfmotu: [
    ['heavy', 'assist', 0.35, 'rope -1.2 A0.69 | DS0.46 DW0.44 A1.19'],
    ['heavy', 'assist', 0, 'rope -1.9 A0.08 | DS0.51 AW1.27 DJ0.46 J0.16'],
    ['giant', 'assist', 0.35, 'rope -1.0 A0.80 | DJ0.89 AJ2.16'],
    ['giant', 'manual', 1, 'rope -1.2 W0.72 | J1.29 DW2.34'],
    ['giant', 'assist', 0.35, 'rope -1.0 A0.80 | D0.82 A1.78'],
    ['clean', 'assist', 0, 'rope -1.2 A0.37 | D0.32 AW0.85 DS0.40'],
    ['heavy', 'assist', 0.35, 'rope -1.0 A0.80 | DJ0.51 AJ1.44'],
    ['heavy', 'manual', 1, 'rope -2.1 AW0.42 | -0.18 W1.08 D0.12'],
    ['giant', 'manual', 1, 'rope -1.0 W0.24 | -1.35 DW1.05 AW0.80'],
  ],
  surfforte: [
    ['clean', 'manual', 1, 'rope -1.0 AW0.33 | -0.85 W0.24 W1.23 DW0.77'],
    ['giant', 'manual', 1, 'rope -1.1 AW0.14 | AW0.85 W0.77 W1.42 DW1.57'],
    ['clean', 'assist', 1, 'rope -1.0 A0.80 | DJ0.77 AJ3.32'],
    ['clean', 'assist', 0.35, 'rope -2.5 W1.14 | DJ0.73 AJ3.22'],
    ['giant', 'manual', 1, 'rope -1.5 W0.92 | AW0.75 W0.81 W1.65 DW1.23'],
    ['heavy', 'assist', 0.35, 'rope -1.2 AW1.50 | J0.22 D1.72 AW0.56 S0.19'],
    ['heavy', 'assist', 1, 'rope -1.2 A0.80 | D1.06 A1.10'],
  ],
  surfniho: [
    ['heavy', 'assist', 1, 'rope -1.0 A0.80 | DJ0.88 AJ3.75'],
    ['clean', 'assist', 0.35, 'rope -1.0 A1.11 | DJ0.77 AJ3.70'],
    ['heavy', 'manual', 1, 'rope -1.4 AW0.78 | AW0.34 D1.59 AW0.29 AW0.16'],
    ['heavy', 'assist', 0.35, 'rope -1.0 A0.80 | DJ0.77 AJ3.30'],
    ['heavy', 'assist', 0, 'rope -1.1 AW1.22 | D1.05 AW1.24'],
    ['heavy', 'assist', 0.35, 'rope -1.7 AW1.22 | D0.94 A1.22'],
    ['heavy', 'assist', 1, 'rope -1.2 -0.26 | D1.28 A1.89'],
  ],
  surffog: [
    ['heavy', 'manual', 1, 'rope -1.2 AW0.91 | AW0.25 D1.63 AW0.48 AW0.12'],
    ['clean', 'assist', 0.35, 'rope -1.5 -0.09 | A1.29 D0.27 DS0.60'],
    ['heavy', 'assist', 1, 'rope -1.0 A0.80 | DJ0.69 AJ4.05'],
    ['heavy', 'assist', 0, 'rope -1.1 AW1.22 | D0.94 A1.89'],
    ['heavy', 'manual', 1, 'rope -1.2 -0.88 | AW0.19 S0.44 -2.02 DW0.68'],
    ['giant', 'assist', 1, 'rope -1.1 -1.12 | D1.00 A1.90'],
    ['clean', 'assist', 0, 'rope -1.2 -0.09 | A1.29 D0.36 DS0.45'],
  ],
  surfstair: [
    ['giant', 'manual', 1, 'rope -1.1 W0.67 | -0.89 W0.65 W1.23 DW1.78'],
    ['heavy', 'manual', 1, 'rope -1.2 AW0.04 | AW0.37 S0.46 -1.58 DW0.90'],
    ['heavy', 'assist', 1, 'rope -1.5 AW1.50 | AW0.41 DW2.28 AW0.37 DS0.34'],
    ['giant', 'assist', 0.35, 'rope -1.2 A1.59 | AW0.27 D1.94 AW0.52 S0.16'],
    ['giant', 'manual', 1, 'rope -1.5 -0.87 | AW0.44 -0.20 -1.97 DW0.83'],
    ['heavy', 'manual', 1, 'rope -1.3 A1.07 | AW0.47 -0.25 W1.49 DW0.68'],
    ['giant', 'assist', 1, 'rope -1.2 A1.17 | S0.18 S0.16 S0.22'],
    ['clean', 'manual', 1, 'rope -1.6 AW0.64 | AW0.34 W0.41 W1.49 DW0.85'],
    ['giant', 'manual', 1, 'rope -1.3 W0.67 | AW0.48 -0.41 W1.28 D1.02'],
  ],
  surfbank: [
    ['clean', 'assist', 1, 'rope -1.0 A0.80 | DJ0.77 AJ3.32'],
    ['giant', 'manual', 1, 'rope -1.2 AW0.02 | A0.77 W0.81 W1.53 DW1.19'],
    ['heavy', 'assist', 1, 'rope -1.1 W1.12 | DW1.01 A2.39'],
    ['heavy', 'assist', 0.35, 'rope -1.0 AW1.22 | DJ0.97 AJ1.99'],
    ['giant', 'manual', 1, 'rope -1.2 AW0.75 | AW0.22 AW0.43 W2.31 DW0.95'],
    ['clean', 'manual', 1, 'rope -1.1 AW1.22 | DW0.78 AW0.80'],
    ['heavy', 'assist', 0.35, 'rope -1.0 AW1.22 | DJ0.94 AJ1.99'],
  ],
  surfcannon: [
    ['heavy', 'assist', 1, 'rope -1.8 -0.09 | A0.79 D0.53 DS0.40'],
    ['giant', 'assist', 1, 'rope -1.1 A0.80 | D1.00 A0.87 AS0.72'],
    ['giant', 'assist', 0, 'rope -1.0 A0.80 | DW1.09 AJ2.03'],
    ['heavy', 'manual', 1, 'rope -1.0 W1.20 | DJ0.93 D0.96'],
    ['clean', 'assist', 0, 'rope -1.6 A0.53 | D0.83 AS0.68 -0.20'],
    ['heavy', 'assist', 0, 'rope -1.0 A0.74 | D0.93 A1.18'],
    ['clean', 'assist', 0.35, 'rope -1.2 A0.80 | D0.50 A1.56'],
    ['heavy', 'manual', 1, 'rope -1.9 -1.38 | -0.23 W0.98 D0.14'],
    ['giant', 'manual', 1, 'rope -1.2 AW0.33 | -0.36 W0.11 A0.08 -0.28'],
    ['giant', 'manual', 1, 'rope -1.2 AW0.06 | S0.94 A0.16 AS2.18 AW0.70'],
  ],
  surfbanshee: [
    ['giant', 'manual', 1, 'rope -1.2 AW0.26 | AW0.32 S0.41 -1.60 DW0.68'],
    ['heavy', 'assist', 1, 'rope -1.8 -0.09 | A0.94 D0.27 DS0.58'],
    ['heavy', 'assist', 0.35, 'rope -1.8 -0.09 | A1.25 D0.33 DS0.60'],
    ['giant', 'assist', 1, 'rope -1.2 A0.69 | DS0.48 DW0.59 A1.65'],
    ['giant', 'assist', 0.35, 'rope -1.1 AW0.04 | D0.94 A1.31'],
    ['giant', 'assist', 1, 'rope -1.1 AW1.03 | D1.06 A1.51'],
    ['giant', 'assist', 0, 'rope -1.1 A1.17 | D1.03 A1.40'],
    ['giant', 'manual', 1, 'rope -1.2 -0.96 | AS0.29 A0.32 -1.00 DW0.68'],
    ['heavy', 'manual', 1, 'rope -1.1 AW0.74 | J0.30 W0.66 W1.20 DW0.40'],
  ],
};

/* And a clock nobody has tried, so that this is a search every time it is run
 * and not only the ones that were best on the day. */
function anyClock(r) {
  const of = (l) => l[Math.floor(r() * l.length)];
  const says = [`rope ${of([-1.9, -1.2, -2.6])}`, `${of(['A', 'W', '-', 'AW'])}${(r() * 1.6).toFixed(2)} |`];
  const beats = 2 + Math.floor(r() * 3);
  for (let i = 0; i < beats; i += 1) says.push(`${of(['-', 'A', 'D', 'S', 'W', 'J', 'DJ', 'AJ', 'DS', 'AS', 'DW', 'AW'])}${(0.12 + r() * r() * 2.2).toFixed(2)}`);
  return says.join(' ');
}

console.log('how it moves');
{
  /*
   * NOBODY IS EVER SOMEWHERE ELSE. Whole rides at every spot, good hands and
   * bad, and in every step of the clock, falls and all, a board goes no further
   * than the way it is going takes it. Till 2026-12-23 one in every few waves
   * was put up to four metres off in the middle of a turn: whoever asks the
   * wave for the nearest place on it looked past a corner of it.
   */
  const spot = (id) => (id === 'surf' ? RYUJIN : SPOTS[id]);
  let far = 0;
  let where = '';
  let quick = 0;
  let falls = 0;
  let deep = 0;
  let up = 0;
  let spun = 0;
  const turns = { foot: [], top: [] };
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    for (const size of ['clean', 'heavy', 'giant']) {
      const B = makeBreak(size, spot(id));
      for (let k = 0; k < 6; k += 1) {
        const good = new SurfBot([0.7, 0.55, 0.95, 0.8, 0.6, 0.9][k], k + 1);
        const poor = person('keys', 'manual');
        for (const [who, think, own] of [['a bot', (m, t) => good.think(m, SURF_STEP, t), true], ['on keys', poor, false]]) {
          const m = new SurfModel(B, 'manual');
          let t = atRope(B, k);
          m.reset(k, t);
          let turn = null;
          let low = 0;
          let seen = false;
          for (let i = 0; i < 240 * 70 && !seenOut(m); i += 1) {
            const { x, y, z, vx, vy, vz, fx, fy, fz, state } = m;
            m.step(SURF_STEP, m.state === 'tow' && !own ? (m.ph > -1.9 ? LET_GO : ROPE) : think(m, t), t);
            t += SURF_STEP;
            if (state === 'tow') continue;
            const off = Math.hypot(m.x - x - ((vx + m.vx) / 2) * SURF_STEP, m.y - y - ((vy + m.vy) / 2) * SURF_STEP, m.z - z - ((vz + m.vz) / 2) * SURF_STEP);
            /* (off the foot of one step of the stair and on to the next is a
             * drop of the best part of a metre, and it is there to be seen) */
            if (off * (B.spot.step ? 0.6 : 1) > far) {
              far = off * (B.spot.step ? 0.6 : 1);
              where = `${spot(id).name}, ${size}, ${who}, ${m.ride.toFixed(0)} s in`;
            }
            if (m.state === 'ride') quick = Math.max(quick, m.speed);
            if (m.state === 'down') {
              if (state !== 'down') {
                falls += 1;
              } else {
                /* a fall: over, under, and up again, and no quicker over than
                 * a body goes */
                spun = Math.max(spun, Math.acos(Math.min(1, m.fx * fx + m.fy * fy + m.fz * fz)) / SURF_STEP);
              }
              if (m.wet) {
                /* (up again is their head: they are a body in the water, and
                 * their feet hang under them) */
                low = Math.max(low, m.sea - m.y);
                seen = seen || (m.wetS > 0.3 && m.fall.headUp() > 0);
              }
            }
            /* THE TURNS: how tight, and how hard they lean on it */
            const side = Math.sign(m.yaw);
            if (turn && (m.state !== 'ride' || side !== turn.side || Math.abs(m.yaw) < 0.25)) {
              if (turn.sum > 0.7 && turn.tube === 0 && (side > 0 ? turn.high < 0.45 : turn.high > 0.45)) {
                turns[turn.side > 0 ? 'foot' : 'top'].push([turn.v / turn.sum, (turn.g / turn.n) / 9.81, turn.v / turn.n / SURF_STEP]);
              }
              turn = null;
            }
            if (!turn && m.state === 'ride' && Math.abs(m.yaw) > 0.25) {
              turn = { side, high: m.high, sum: 0, v: 0, g: 0, n: 0, tube: 0 };
            }
            if (turn) {
              turn.sum += Math.abs(m.yaw) * SURF_STEP;
              turn.v += m.rel * SURF_STEP;
              turn.g += Math.abs(m.yaw) * m.rel;
              turn.n += 1;
              turn.tube += m.tube > 0 ? 1 : 0;
            }
          }
          if (m.state === 'down') {
            deep += low > 0.8 ? 1 : 0;
            up += seen ? 1 : 0;
          }
        }
      }
    }
  }
  check('nobody is ever put anywhere: in one step of the clock a board is where it was going', far < 0.6, `${(100 * far).toFixed(0)} cm at the most, at ${where}`);
  check('and nobody on the water goes faster than the biggest waves have been ridden', quick * 3.6 < 125, `${(quick * 3.6).toFixed(0)} km/h`);
  check('a fall is over, under and up again, and no quicker over than a body is thrown', falls > 40 && deep > 0.85 * falls && up > 0.75 * falls && spun < 9, `${falls} of them, ${deep} held under, ${up} up again before the picture goes, ${spun.toFixed(1)} rad/s`);
  /* Measured on real boards: 1.4 g round the foot and 2 off the top at half
   * these speeds, and a turn is as wide as the square of that. A board on rails
   * is what a turn of any size at any speed is. */
  const mid2 = (l, j) => l.map((q) => q[j]).sort((a, b) => a - b)[l.length >> 1];
  const [rf, gf] = [mid2(turns.foot, 0), mid2(turns.foot, 1)];
  const [rt, gt] = [mid2(turns.top, 0), mid2(turns.top, 1)];
  check('a turn is as wide as its speed makes it: wider round the foot of a wave than off the top, and near two g either way', rf > 9 && rf < 19 && rt > 4 && rt < 11 && rf > 1.15 * rt && gf > 1.5 && gf < 2.5 && gt > 1.5 && gt < 2.5, `${rf.toFixed(1)} m and ${gf.toFixed(1)} g, ${rt.toFixed(1)} m and ${gt.toFixed(1)} g, of ${turns.foot.length} and ${turns.top.length}`);
  /* THE ROPE. Under ten g on the arms, and not two hundred. */
  const m = new SurfModel(makeBreak('giant', SPOTS.surfforte), 'manual');
  let t = atRope(m.brk, 2);
  m.reset(2, t);
  let hard = 0;
  let from = 0;
  let to = 0;
  for (let i = 0; i < 240 * 30 && m.ride < 0.5 && m.state !== 'down'; i += 1) {
    const { vx, vy, vz, state } = m;
    m.step(SURF_STEP, m.ph > -1.9 ? LET_GO : ROPE, t);
    t += SURF_STEP;
    if (state === 'tow') from = m.speed;
    if (state !== 'tow' || m.state !== 'tow') hard = Math.max(hard, Math.hypot(m.vx - vx, m.vy - vy, m.vz - vz) / SURF_STEP / 9.81);
    to = Math.max(to, m.speed);
  }
  check('the ski whips them in, and it takes it a moment', hard < 12 && to > from + 4, `${hard.toFixed(1)} g at the most, ${(from * 3.6).toFixed(0)} to ${(to * 3.6).toFixed(0)} km/h`);
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/* The best two of three, over a whole list of waves. */
const heats = (runs) => Array.from({ length: Math.floor(runs.length / 3) }, (_, i) => heatOf(runs.slice(i * 3, i * 3 + 3).map((r) => r.mark)).total);

console.log('the spots');
/*
 * WHAT EACH OF THEM IS LIKE, on its Heavy, ridden by the bots: what the waves
 * they are after are known for. Metres of face, seconds, km/h, seconds of
 * barrel and what the marks were for. (Where a figure is written down of the
 * real ones: the tallest is ridden at 65 to 80 km/h over the ground, the famous
 * left by the beach is over in 5 to 10 seconds, and the bank in the ocean has
 * had rides of a kilometre and more.)
 *
 * Until 2026-12-23 the tallest was asked for more than 85 km/h here and the bank
 * for more than 90, which is what they were ridden at and not what is written
 * above: they were a quarter too fast. The seas are slower now and so are
 * these, with a most as well as a least, so that neither creeps back.
 */
const LIKE = {
  surf: ['a long point with a barrel you could live in', (r) => r.ride > 24 && r.ride < 40 && r.tube > 6 && r.by.tube > 4],
  surfmotu: ['short, and most of it barrel', (r) => r.face > 6 && r.face < 10 && r.ride > 9 && r.ride < 18 && r.tube > 0.35 * r.ride && r.by.tube > 4],
  surfforte: ['the tallest: a drop, a turn and a run, and no barrel', (r, all) => r.face === Math.max(...all.map((x) => x.face)) && r.tube < 1 && r.top > 70 && r.top < 85 && r.by.run + r.by.drop > 0.5 * r.mark],
  surfniho: ['a fast steep wall, and then the bowl', (r, all) => r.face > 16 && r.top > 76 && r.top >= Math.max(...all.map((x) => x.top)) - 4 && r.tube > 3.5 && r.first > 7 && r.ride < 30],
  surffog: ['a drop worth more than any other with a barrel after it, and a long way after it', (r, all) => r.first > 12 && r.by.drop === Math.max(...all.filter((x) => x.tube > 2).map((x) => x.by.drop))],
  surfstair: ['thrown down the steps, and then a barrel', (r) => r.steps >= 1.4 && r.tube > 3.5 && r.ride < 22],
  surfbank: ['the longest and the furthest, and fast all the way', (r, all) => r.ride > 32 && r.top > 74 && r.top < 90 && r.ride === Math.max(...all.map((x) => x.ride)) && r.down === Math.max(...all.map((x) => x.down))],
  surfcannon: ['small, and over before you know it', (r, all) => r.face < 8 && r.tube > 2 && r.ride < 13 && r.ride === Math.min(...all.map((x) => x.ride)) && r.down === Math.min(...all.map((x) => x.down))],
  surfbanshee: ['a wide barrel, and a shoulder after it', (r) => r.face > 11 && r.tube > 4 && r.first < 16 && r.ride - r.first > 3.5 && r.by.tube > 4],
};
{
  const ids = Object.keys(LIKE);
  const spot = (id) => (id === 'surf' ? RYUJIN : SPOTS[id]);
  const every = [];
  const go = (...a) => {
    const r = ride(...a);
    every.push(r);
    return r;
  };
  const six = [0, 1, 2, 3, 4, 5];
  const like = {};
  const best = [];
  const poor = [];
  const novice = [];
  const off = [];
  const held = [];
  const fresh = dice(1223);
  for (const id of ids) {
    const row = [];
    let made = 99;
    let least = 10;
    for (const size of ['clean', 'heavy', 'giant']) {
      const B = makeBreak(size, spot(id));
      const at = `${B.spot.name}, ${size}`;
      /* the bots, a good one and a fair one, who have no help */
      const bots = [0.95, 0.7].flatMap((skill) => six.map((k) => {
        const b = new SurfBot(skill, 11 + 7 * k + Math.round(skill * 100));
        return go(B, 'manual', k, (m, t) => b.think(m, SURF_STEP, t), { rope: null });
      }));
      const good = six.map((k) => go(B, 'assist', k, looks(k + 1), { rope: null }));
      made = Math.min(made, bots.filter((r) => r.made).length);
      least = Math.min(least, mean(bots.map((r) => r.mark)));
      const top = [...bots, ...good].map((r) => r.mark).sort((a, b) => b - a);
      best.push([at, top[0] + top[1]]);
      if (size === 'heavy') {
        const by = {};
        for (const kind of ['tube', 'drop', 'run', 'turn', 'air']) by[kind] = mean(bots.map((r) => r.by[kind] || 0));
        like[id] = {
          face: mid(bots.map((r) => r.face)), ride: mid(bots.map((r) => r.ride)), top: mid(bots.map((r) => r.top)), tube: mean(bots.map((r) => r.tube)), down: mid(bots.map((r) => r.down)), steps: mean(bots.map((r) => r.steps)), first: mid(bots.map((r) => r.first || r.ride)), mark: mean(bots.map((r) => r.mark)), by,
        };
      }
      /* and what is not surfing, in Assisted, where it is easiest to get away
       * with: a key held, nothing held, everything hit, and the clocks */
      const lazy = Object.entries({
        nothing: {}, A: { steer: -1 }, D: { steer: 1 }, W: { drive: 1 }, S: { stall: 1 },
      }).map(([name, key]) => [name, mean([1, 4].map((k) => go(B, 'assist', k, () => ({ ...NONE, ...key })).mark))]);
      lazy.push(['every key', mean(six.map((k) => go(B, 'assist', k, wild(dice(k + 3)), { rope: null }).mark))]);
      const tries = CLOCKS[id].filter(([z]) => z === size).map(([, ...c]) => c);
      const any = Array.from({ length: 32 }, (_, n) => {
        const c = [n % 4 === 3 ? 'manual' : 'assist', [1, 0.35, 0, 1][n % 4], anyClock(fresh)];
        return [c, go(B, c[0], n % 6, blind(clockOf(c[2]), n), { rope: null, net: c[1] }).mark];
      });
      any.sort((x, y) => y[1] - x[1]);
      tries.push(...any.slice(0, 3).map(([c]) => c));
      for (const [mode, net, says] of tries) {
        lazy.push([`${mode} ${net}: ${says}`, mean(six.map((k) => go(B, mode, k, blind(clockOf(says), 14 + k), { rope: null, net })).map((r) => r.mark))]);
      }
      const worst = lazy.reduce((a, b) => (b[1] > a[1] ? b : a));
      const looked = mean(good.map((r) => r.mark));
      const botted = mean(bots.map((r) => r.mark));
      poor.push(...lazy.map(([name, mark]) => [at, mark, name, looked, name.startsWith('manual') ? botted : looked]));
      row.push(`${looked.toFixed(1)}/${worst[1].toFixed(1)}`);
      off.push(...[0, 2, 4].map((k) => go(B, 'manual', k, () => NONE)));
      held.push(...[1, 3].map((k) => go(B, 'manual', k, () => ({ ...NONE, steer: -1 }))));
    }
    /* somebody who has never played, on the small one, by the cards */
    const Z = makeBreak('clean', spot(id));
    for (let n = 0; n < 6; n += 1) {
      const card = new SurfLesson();
      const hands = reader(dice(n));
      novice.push([id, ...[0, 1, 2].map((w) => go(Z, 'assist', n + w, hands, { rope: null, card }))]);
    }
    const L = like[id];
    check(`${spot(id).name}: a good surfer makes 7 of 10 at every size, in Manual, and is marked for it`, made >= 9 && least > 3, `${made} of 12 and ${least.toFixed(1)} a wave at worst; ${L.face.toFixed(0)} m, ${L.ride.toFixed(0)} s and ${L.down.toFixed(0)} m, ${L.top.toFixed(0)} km/h, ${L.tube.toFixed(1)} s of barrel; somebody who looks and the best of who does not: ${row.join(', ')}`);
  }
  const all = Object.values(like);
  for (const id of ids) check(`${spot(id).name}: ${LIKE[id][0]}`, LIKE[id][1](like[id], all), Object.entries(like[id].by).filter(([, v]) => v > 0.1).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
  const clock = poor.filter((p) => p[2].includes('rope')).reduce((a, b) => (b[1] > a[1] ? b : a));
  check('no blind clock is worth 5 a wave, anywhere', clock[1] < 5, `${27 * 32} new ones and the best of the old; ${clock[1].toFixed(1)} at ${clock[0]}: ${clock[2]}`);
  /* by the same help, a long way: and with help on, more than any of them gets
   * with it off, where a drop straight down is there for whoever dares */
  const near = poor.reduce((a, b) => (b[4] - b[1] < a[4] - a[1] ? b : a));
  check('and nothing that is not surfing is worth as much as surfing, anywhere', poor.every((p) => p[4] > p[1] + 1 && p[3] > p[1] + 0.5), `nearest at ${near[0]}: ${near[4].toFixed(1)} and ${near[1].toFixed(1)}, ${near[2]}`);
  const first = novice.map((n) => n[1]);
  const full = novice.flatMap(([id, ...w]) => w.map((r) => r.ride > 0.6 * mid(novice.filter((x) => x[0] === id).map((x) => x[2].ride))));
  check('somebody who has never played rides most waves in, on the small ones, by the cards', first.filter((r) => r.made).length >= 0.75 * first.length && full.filter(Boolean).length > 0.85 * full.length, `${first.filter((r) => r.made).length} of ${first.length} first waves, and ${full.filter(Boolean).length} of ${full.length} for the length of it`);
  const lows = best.map((b) => b[1]);
  check('the best heat there is comes to about the same everywhere', Math.min(...lows) > 15 && Math.max(...lows) - Math.min(...lows) < 5, `${Math.min(...lows).toFixed(1)} at ${best.find((b) => b[1] === Math.min(...lows))[0]}, to ${Math.max(...lows).toFixed(1)}`);
  check('in Manual, hands off, it is over and worth nothing', off.every((r) => r.mark === 0 && !r.made && r.ride < 16) && mean(off.map((r) => r.ride)) < 9, `${mean(off.map((r) => r.ride)).toFixed(1)} s, ${Math.max(...off.map((r) => r.ride)).toFixed(0)} at most`);
  check('and holding "down the face" there is not the end of the wave', mid(held.map((r) => r.ride)) > 9 && held.filter((r) => r.ride < 7).length < 0.1 * held.length, `${mid(held.map((r) => r.ride)).toFixed(0)} s, ${held.filter((r) => r.ride < 7).length} of ${held.length} under 7`);
  check('nobody is stuck, or through the reef, or on it for ever', every.every((r) => !r.stuck && !r.bad && r.low > -5 && r.ride < 60), `${every.length} waves, ${Math.max(...every.map((r) => r.ride)).toFixed(0)} s the longest, ${Math.min(...every.map((r) => r.low)).toFixed(1)} m the lowest`);
}
{
  /* The stair is felt, and is nowhere else: the step under a board is the step
   * in the picture (stepAt, stepOut), and a wave without one is the wave it
   * was before there were any. */
  const S = SPOTS.surfstair;
  const jolts = [];
  for (const size of ['clean', 'heavy', 'giant']) {
    const B = makeBreak(size, S);
    for (let k = 0; k < 6; k += 1) {
      const m = new SurfModel(B, 'assist');
      const hands = looks(k + 1);
      let t = atRope(B, k);
      m.reset(k, t);
      let n = 0;
      while (m.state !== 'down' && m.state !== 'out' && m.ride < 5) {
        m.step(SURF_STEP, hands(m, t), t);
        t += SURF_STEP;
        if (m.event === 'step') {
          n += 1;
          jolts.push(m.jolt);
        }
        m.tricks.length = 0;
      }
      jolts.push(n ? 9 : 0);
    }
  }
  check('nobody gets down the stair without being thrown off a step of it', jolts.every((j) => j > 1.5), `${jolts.filter((j) => j !== 9).length} throws in 18 drops`);
  const flat = makeBreak('heavy', { ...S, step: null });
  const none = makeBreak('heavy', { ...S, step: { ...S.step, out: 0 } });
  const with1 = makeBreak('heavy', S);
  const p = {};
  const q = {};
  let same = true;
  let other = 0;
  for (let i = 0; i < 2000; i += 1) {
    const k = i % 6;
    const z = S.zIn + 40 + ((i * 37) % 160);
    const t = flat.raw.lineAt(k, z)[0] + k * S.period + ((i % 29) / 10 - 2) * flat.fall;
    flat.point(p, k, 6 + (i % 80), z, t);
    none.point(q, k, 6 + (i % 80), z, t);
    same = same && p.x === q.x && p.y === q.y;
    with1.point(q, k, 6 + (i % 80), z, t);
    other = Math.max(other, Math.hypot(p.x - q.x, p.y - q.y));
  }
  check('a wave with no step in it is the same wave to the bit, and one with is not', same && other > 0.5, `${other.toFixed(1)} m of step`);
}

/*
 * SOMEBODY WHO CAN SURF, on keys, in Manual: they mean what a middling bot
 * means, and are a quarter of a second and more behind what they see, in four
 * keys that are down or up. They get out of a barrel when the page says to, a
 * third of a second after it does. How often they stay on it is how hard Manual
 * is, and it was never asked: one in three was what it came to.
 */
function onKeys(seed, skill, lag) {
  const b = new SurfBot(skill, seed);
  const own = b.way.bind(b);
  /* to the bottom of it first, and not at the last moment: straight in, late,
   * is for people who do not need asking */
  b.way = (bots) => {
    const W = own(bots);
    return { ...W, drop: Math.max(1.8, W.drop), late: Math.min(0.8, W.late) };
  };
  const r = dice(seed + 77);
  const grabs = r() < 0.5;
  const seen = [];
  let way = 0;
  let from = 0;
  let foot = 0;
  let next = 0;
  let told = 0;
  let k = NONE;
  return (m, t) => {
    const s = b.think(m, SURF_STEP, t);
    seen.push({ t, ...s, tube: m.tube, due: m.due });
    while (seen.length > 1 && seen[1].t <= t - lag) seen.shift();
    if (m.state === 'tow') return { ...NONE, drive: s.drive };
    if (m.state === 'air') {
      way = 0;
      return { ...NONE, pop: grabs && m.airMs > 250 && m.airLeft() > 0.4 };
    }
    if (t >= next) {
      next = t + 0.05 + r() * 0.03;
      const q = seen[0];
      const w = Math.abs(q.steer) > (way === 0 ? 0.35 : 0.15) ? Math.sign(q.steer) : 0;
      if (w !== way) {
        way = w;
        from = t;
      }
      k = { ...NONE, drive: q.drive > 0.45 ? 1 : 0, stall: q.stall > 0.45 ? 1 : 0, pop: q.pop };
      if (q.due > 0.3) told = told || t;
      else if (q.due < 0.05) told = 0;
      if (q.tube > 0 && told && t - told > 0.35) {
        k.drive = 1;
        k.stall = 0;
      }
    }
    if (!k.stall) foot = t;
    /* the page's own hands: a key is half a rail and then all of it */
    return { ...k, stall: k.stall * keyHand(1, t - foot), steer: keyHand(way, t - from) };
  };
}
{
  const spot = (id) => (id === 'surf' ? RYUJIN : SPOTS[id]);
  const share = {};
  const slabs = [];
  const least = [];
  const rope = [];
  for (const id of Object.keys(LIKE)) {
    for (const size of ['clean', 'heavy', 'giant']) {
      const B = makeBreak(size, spot(id));
      const runs = [[0.7, 0.26], [0.6, 0.3]].flatMap(([skill, lag]) => [0, 1, 2, 3, 4, 5].flatMap((k) => [5, 6].map((n) => ride(B, 'manual', k, onKeys(n + k * 7, skill, lag), { rope: null }))));
      /* ridden to the end of it. Until 2026-12-23 anybody who was not knocked
       * off counted, and that was everybody who stopped dead at the foot of
       * Devil's Stair and went out over the back of it in four seconds */
      const n = runs.filter((r) => r.rode).length;
      share[size] = (share[size] || 0) + n / runs.length / 9;
      if (spot(id).hand) slabs.push([mean(runs.map((r) => r.tube)), `${B.spot.name}, ${size}`]);
      least.push([n, `${B.spot.name}, ${size}`]);
      /* and how long the ski has them, from where it is taken to a late drop */
      const m = new SurfModel(B, 'manual');
      let t = atRope(B, 0);
      m.reset(0, t);
      let secs = 0;
      for (; m.state === 'tow' && secs < 30; secs += SURF_STEP) {
        m.step(SURF_STEP, { ...NONE, drive: m.ph > -1.2 ? 1 : 0 }, t);
        t += SURF_STEP;
      }
      rope.push([secs, `${B.spot.name}, ${size}`]);
    }
  }
  const worst = least.reduce((a, b) => (b[0] < a[0] ? b : a));
  check('somebody who can surf it, on keys, in Manual: most small ones ridden, about half of the rest, and nowhere none', share.clean > 0.55 && share.clean < 0.85 && share.heavy > 0.38 && share.heavy < share.clean && share.giant > 0.35 && share.giant < share.clean && worst[0] >= 3, `${Object.entries(share).map(([z, v]) => `${z} ${(10 * v).toFixed(1)}`).join(', ')} of 10; hardest at ${worst[1]}, ${worst[0]} of 24`);
  /* and on a slab they are in the barrel, which is what it is for: it was a
   * second and a half of one, and under the lip or stopped dead before that */
  const thin = slabs.reduce((a, b) => (b[0] < a[0] ? b : a));
  check('and on the slabs they get their seconds in the barrel', slabs.length === 12 && thin[0] > 2 && mean(slabs.map((q) => q[0])) > 4.5, `${mean(slabs.map((q) => q[0])).toFixed(1)} s, least ${thin[0].toFixed(1)} s at ${thin[1]}`);
  const long = rope.reduce((a, b) => (b[0] > a[0] ? b : a));
  check('and nobody is long on the rope', long[0] < 7.5 && mean(rope.map((q) => q[0])) < 5, `${mean(rope.map((q) => q[0])).toFixed(1)} s, and ${long[0].toFixed(1)} s at ${long[1]}`);

  /* THE OTHERS IN THE HEAT: five of the set ridden in and one that is not, so
   * that it is a sea people fall in and a heat somebody can lose. */
  const takes = Object.keys(LIKE).map((id) => [id, takesOf(makeBreak('heavy', spot(id)))]);
  check('one of the others in six falls, everywhere, and the rest ride in', takes.every(([, l]) => l.length === 6 && l.filter((q) => !q.made).length === 1), takes.map(([id, l]) => `${spot(id).name} ${l.filter((q) => !q.made).map((q) => q.why).join()}`).join(', '));
}
{
  /* Told to get out of a barrel, and getting out, is not a foot put wrong; the
   * same key with the barrel still coming is. */
  const calm = (due) => {
    const m = new SurfModel(makeBreak('heavy'), 'assist');
    m.reset(0, 0);
    Object.assign(m, { calm: 1, due, hasten: 1, stamp: 1, lean: 0, want: 0, idle: 0 });
    for (let i = 0; i < 240; i += 1) m.inside(0.6);
    return m.calm;
  };
  check('getting out when the page says to costs nothing, and before it does is a foot put wrong', calm(1) > 0.95 && calm(0) < 0.2, `${calm(1).toFixed(2)} and ${calm(0).toFixed(2)}`);
}

console.log('what a mark is made of');
{
  const B = makeBreak('heavy');
  const m = new SurfModel(B, 'manual');
  /* a barrel of so many seconds as deep as it pays, and still in it; and out of
   * the end of it, going */
  const barrel = (secs, out = false) => {
    m.reset(0, 0);
    m.deepS = secs;
    const c = new WaveCard();
    c.add({ kind: 'tube', name: 'Deep barrel', pts: m.tubeWorth() * (out ? 1.4 : 1), at: secs });
    return c.score;
  };
  const b = [1, 3, 5, 7, 10].map((s) => barrel(s));
  check('a barrel pays for as long as they are in it, and slower past five seconds', b.every((v, i) => !i || v > b[i - 1] + 0.3) && (b[4] - b[2]) / 5 < (b[2] - b[1]) / 2, `1, 3, 5, 7 and 10 s: ${b.map((v) => v.toFixed(1)).join(', ')}`);
  check('ten seconds is a nine before they are out of it, and out of it clean is the last point', b[4] >= 8.8 && b[4] < 9.7 && barrel(10, true) > b[4] + 0.4 && barrel(3, true) > b[1] + 1, `${b[4].toFixed(1)}, then ${barrel(10, true).toFixed(1)}; three seconds and out is ${barrel(3, true).toFixed(1)}`);

  /* THE DROP. Paid at the bottom of it, on the way up again, for how far, how
   * steep and how late; not for letting go, and not to anybody it threw. */
  const drops = (size, id, hands, mode, rope) => [0, 1, 2, 3].map((k) => ride(makeBreak(size, id === 'surf' ? RYUJIN : SPOTS[id]), mode, k, hands(k), { rope }).list.find((q) => q.kind === 'drop'));
  const down = () => {
    let turned = false;
    return (h) => {
      turned = turned || h.high < 0.16;
      return { ...NONE, steer: turned ? h.trim(1.3, 0) : h.trim(0.02, 0), drive: turned ? 0 : 1 };
    };
  };
  const pts = (l) => mean(l.map((q) => (q ? q.pts : 0)));
  const late = drops('heavy', 'surf', down, 'manual', -1.2);
  const early = drops('heavy', 'surf', down, 'manual', -2.6);
  const small = drops('clean', 'surf', down, 'manual', -1.2);
  const big = drops('giant', 'surf', down, 'manual', -1.2);
  const tall = drops('giant', 'surfforte', down, 'manual', -1.2);
  const none = drops('heavy', 'surf', () => () => ({ ...NONE, drive: 1 }), 'assist', -1.2);
  check('a drop pays for how late and how far', pts(late) > 1.3 * pts(early) && pts(big) > 1.25 * pts(small), `${pts(early).toFixed(1)} early and ${pts(late).toFixed(1)} late; ${pts(small).toFixed(1)}, ${pts(late).toFixed(1)} and ${pts(big).toFixed(1)} on the three sizes, and ${pts(tall).toFixed(1)} down the tallest there is`);
  check('and letting go of the rope is not one', none.every((q) => !q || q.pts < 0.1), pts(none).toFixed(2));
  check('it is paid at the bottom, still standing', [...late, ...tall].every((q) => q && q.at > 1.5 && q.fell > 0.35 * q.h), late.map((q) => `${q.fell.toFixed(0)} m by ${q.at.toFixed(1)} s`).join(', '));

  /* TURNS AND AIRS. */
  const card = (list) => {
    const c = new WaveCard();
    list.forEach((q) => c.add(q));
    return c;
  };
  const turn = (name, part = 0, p = 1.2) => ({ kind: 'turn', name, pts: p, part });
  const air = (name, part = 0) => ({ kind: 'air', name, pts: 1.4, part });
  const two = card([turn('Cutback'), turn('Off the lip')]).score;
  const same = card(Array.from({ length: 12 }, (_, i) => turn('Carve', Math.floor(i / 4)))).score;
  const mixed = card(Array.from({ length: 12 }, (_, i) => turn(['Carve', 'Cutback', 'Off the lip', 'Tail slide'][i % 4], Math.floor(i / 4)))).score;
  check('turns are worth having, and more for not being the same one', two > 0.8 && mixed > 1.8 * same && mixed < 7, `two ${two.toFixed(1)}, twelve the same ${same.toFixed(1)}, twelve of four sorts ${mixed.toFixed(1)}`);
  const plus = (list) => card(list).list.filter((q) => q.kind === 'air').map((q) => q.plus);
  const cold = plus([air('Air')]);
  const pair = plus([turn('Carve'), air('Air'), air('Backflip')]);
  const three = plus([turn('Carve'), air('Air'), turn('Cutback'), air('Backflip'), turn('Tail slide'), air('Air 360'), turn('Off the lip'), air('Air reverse')]);
  check('airs are the one family, each half the last and less, with a turn between them', cold[0] === 0 && pair[1] === 0 && pair[0] > 0.5 && three[1] < 0.75 * three[0] && three[2] < 0.6 * three[1] && three[3] === 0, `${three.map((v) => v.toFixed(2)).join(', ')}; the second with nothing between, ${pair[1].toFixed(2)}`);
  /* The drop as anywhere would score it: the judges at the tallest of them are
   * there for what comes after it as well, and count it for a little less. (Its
   * mark with theirs in was asked for here till 2026-12-23.) */
  const F = SPOTS.surfforte.panel;
  const deep = pts(tall) / ({ ...F, ...F.giant }.drop || 1);
  const drop = card([{ kind: 'drop', name: 'Late drop', pts: deep }]).score;
  const off = card([turn('Off the lip', 0, 1.4)]).score;
  check('and a barrel is worth more than a drop, a drop than a turn, and a turn than an air is after them', barrel(3, true) > drop && drop > 1.5 * off && deep > 1.4, `${barrel(3, true).toFixed(1)}, ${drop.toFixed(1)}, ${off.toFixed(1)}`);

  /* EACH PART OF A WAVE PAYS FRESH: the half of it, and all of it. */
  const half = [turn('Carve'), turn('Off the lip'), { kind: 'tube', name: 'Barrel', pts: 2.5 }];
  const whole = [...half, ...half.map((q) => ({ ...q, part: 1 }))];
  const again = [...half, ...half];
  check('a whole wave surfed is worth more than the half of it, or than the half twice', card(whole).score > 1.4 * card(half).score && card(whole).score > card(again).score + 0.4, `${card(half).score.toFixed(1)}, ${card(whole).score.toFixed(1)}, ${card(again).score.toFixed(1)}`);

  /* THE NET: thinner is less help, and the least there is of it is more than
   * none. By how long hands that only ever point it down the face last. */
  const last = (mode, net) => mean([0, 1, 2, 3, 4, 5].map((k) => ride(B, mode, k, person('keys', 'assist'), { net }).ride));
  const stays = (mode, net) => mean([0, 1, 2, 3, 4, 5].map((k) => ride(B, mode, k, () => ({ ...NONE, steer: -1 }), { net }).ride));
  const [full, thin, hand] = [stays('assist', 1), stays('assist', 0), stays('manual', 1)];
  check('Assisted at its thinnest is not Manual', thin > hand * 1.5 && full >= thin - 1 && last('assist', 0) > 20, `${full.toFixed(0)}, ${thin.toFixed(0)} and ${hand.toFixed(0)} s on the one key`);
}

console.log('the other three');
{
  /* A heat against people about as good as you, at all nine and at a few sizes
   * of good. `mine` is a player who does what they do as a rule. */
  const spot = (id) => (id === 'surf' ? RYUJIN : SPOTS[id]);
  const of = [];
  const three = (each, seed, mine, id = 'surf', slow = false) => {
    const f = new Field(makeBreak('heavy', spot(id)), [seed % 6, (seed + 2) % 6, (seed + 3) % 6], each, RIVALS, seed);
    for (let n = 1; n <= 3; n += 1) {
      while (!f.learn(n, mine.slice(0, n - 1), slow ? 0 : Infinity));
    }
    return f;
  };
  Object.keys(LIKE).forEach((id, i) => [3, 5, 7].forEach((each) => {
    of.push([each, three(each, 31 + i * 5 + each, [each, each, each], id)]);
  }));
  const all = of.flatMap(([each, f]) => f.all.map((R) => ({ ...R, each, brk: f.brk })));
  /* THE MARK IS FOR THE RIDE, which till 2026-12-25 was somebody else's */
  check('each is marked for the ride there is of them, by the panel that marks the player', all.every((R) => R.rides.every((r, n) => r.who === R.who && r.mark === R.marks[n] && Math.abs(r.list.reduce((v, q) => v + q.plus, 0) - r.mark) < 0.051 && r.n > 60)), `${all.length * 3} rides`);
  const best = (R) => heatOf(R.marks).total / 2;
  const by = [3, 5, 7].map((e) => all.filter((R) => R.each === e));
  const got = by.map((l) => mean(l.map(best)));
  check('they are about as good as whoever they are up against, the less and the more', got.every((v, i) => Math.abs(v - mean(RIVALS) * [3, 5, 7][i]) < 0.8) && got[0] < got[1] - 1 && got[1] < got[2] - 1, got.map((v, i) => `${v.toFixed(1)} beside ${[3, 5, 7][i]}`).join(', '));
  /* AND THEIR WAVES ARE WAVES. A third of those beside somebody new came to
   * nothing much, six of nine in one heat that was watched (2026-12-25): one
   * in six stands as it fell, and the rest have had another go. */
  const poor = by.map((l) => l.flatMap((R) => R.marks).filter((v) => v < 1.5).length / (l.length * 3));
  check('and a wave of theirs that comes to nothing is one in a few beside the least of them, and hardly ever beside the rest', poor[0] < 0.25 && poor[1] < 0.1 && poor[2] < 0.06, poor.map((v) => `${Math.round(100 * v)}%`).join(', '));
  /* NOR ANYBODY IN ANOTHER HEAT ALTOGETHER. Beside somebody on their first wave
   * one of them had a 9.7 now and then, by luck, and that was that (2026-12-25). */
  const luck = Object.keys(LIKE).flatMap((id) => [1, 2, 3, 4].flatMap((n) => three(2, 90 + n * 31, [2, 2, 2], id).all.flatMap((R, i) => R.marks.map((v) => v - 2 * 2 * RIVALS[i]))));
  check('and nobody new is up against a nine that somebody fell into', luck.filter((v) => v > 1.5).length <= 0.01 * luck.length, `${luck.filter((v) => v > 1.5).length} of ${luck.length} waves`);
  /* AND AS GOOD AT ONE SPOT AS AT THE NEXT. At Cannon Reef they came in with a
   * two each beside somebody worth a four, and Forte Grande's with half as much
   * again as they were meant to (`COMES_TO` in surfheat.js). */
  const there = Object.keys(LIKE).map((id) => mean([4, 6].flatMap((each) => [1, 2, 3, 4].flatMap((n) => three(each, 400 + n * 77, [each * 0.7, each, each * 1.25], id).all.map((R, i) => best(R) / (each * RIVALS[i]))))));
  check('and as good as that at every one of the nine', there.every((v) => v > 0.78 && v < 1.25), Object.keys(LIKE).map((id, i) => `${id.slice(4) || id} ${there[i].toFixed(2)}`).join(', '));
  const lets = all.flatMap((R) => R.let);
  check('they come in on the waves they came for, and let the others go by', lets.every((v) => v >= 0) && lets.filter((v) => v > 0).length > 0.25 * lets.length && all.every((R) => R.at < R.brk.set.length), `${lets.filter((v) => v > 0).length} of ${lets.length} waited for`);
  const eyed = all.filter((R) => R.skill > 0.3);
  const gain = eyed.flatMap((R) => R.rides.map((r) => promise(R.brk, r.k, STYLES[R.who])));
  const any = eyed.flatMap((R) => R.brk.set.map((w, k) => promise(R.brk, k, STYLES[R.who])));
  check('and those are better waves than the set is, to somebody who can tell', mean(gain) > mean(any) * 1.05, `${mean(gain).toFixed(2)} against ${mean(any).toFixed(2)}`);
  /* WHAT THEY NEED: the same three, and a player out in front or nowhere */
  const need = [1, 9.5].map((v) => mean(Array.from({ length: 12 }, (_, i) => three(6, 200 + i, [v, v, v])).flatMap((f) => f.all.map((R) => R.push[2]))));
  check('with one wave left they go for it as much as they have to', need[1] > need[0] + 0.12, `${need.map((v) => v.toFixed(2)).join(' in front, ')} behind`);
  const same = [false, true].map((slow) => three(5, 77, [4, 5, 6], 'surf', slow).all.map((R) => [R.marks, R.let, R.rides.map((r) => r.n)]));
  check('and worked out a little at a time it is the same heat', JSON.stringify(same[0]) === JSON.stringify(same[1]));
}

console.log('the film');
{
  /* A heat of three as the page records it, by a bot that jumps: the flyer,
   * going for it, since somebody with nothing to win stays on the face. */
  const B = makeBreak('heavy');
  const film = (filmed) => {
    const F = [];
    let clock = 0;
    for (let k = 0; k < 3; k += 1) {
      const m = new SurfModel(B, 'assist');
      const bot = new SurfBot(0.95, 40 + k, STYLES[3], 0.7);
      const from = atRope(B, k);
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
  const real = [...F];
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
  /* It was the whole of all three waves till 2026-12-23, and longer than them for
   * the slow parts: a minute and a half, most of it somebody standing on a
   * board. It is a cut now, so what is asked is that the dull goes and the rest
   * is not hurried: a jump and the way out of a barrel are slower than life. */
  const shown = real.filter((q) => !q.out);
  const gone = real.length - shown.length;
  const rate = (a, b) => (b.at - a.at) / (b.t - a.t);
  const next = shown.map((q, i) => [q, shown[i + 1]]).filter(([a, b]) => b && b.w === a.w && b.t - a.t < 0.05);
  const jump = next.filter(([a, b]) => a.state === 2 && b.state === 2).map(([a, b]) => rate(a, b));
  check('the film clock only goes forward', F.every((q, i) => !i || q.at >= F[i - 1].at) && next.every(([a, b]) => rate(a, b) > 0.95), `${long.toFixed(0)} s ridden, ${end.toFixed(0)} s of film`);
  check('what nothing happened in is left out, and what did is slower than life', gone > 0.15 * real.length && end > 0.4 * long && end < 0.9 * long && Math.max(...jump) > 1.8, `${((100 * gone) / real.length).toFixed(0)}% left out, a jump at ${(1 / Math.max(...jump)).toFixed(2)} of its speed`);
  /* the longest of any of those that is not shown, s: a skip is not a jump */
  const cut = { barrel: 0, air: 0, fall: 0 };
  let run = 0;
  real.forEach((q, i) => {
    const what = q.tube ? 'barrel' : { 2: 'air', 3: 'fall' }[q.state];
    run = q.out && what && i && real[i - 1].out ? run + q.t - real[i - 1].t : 0;
    if (what) cut[what] = Math.max(cut[what], run);
  });
  check('nobody is left out of it in a barrel, in the air or as they fall', Object.values(cut).every((v) => v < 0.5), Object.entries(cut).map(([k, v]) => `${k} ${v.toFixed(2)} s`).join(', '));
  const last = F.filter((q) => q.again);
  check('and it ends on the best wave of it, over again', last.length > 40 && F[F.length - 1].again && last.every((q) => q.w === 2), `${(last[last.length - 1].at - last[0].at).toFixed(1)} s of wave ${last[0].w + 1}`);
  const inside = F.filter((q, i) => q.tube && F[i - 20] && F[i - 20].tube && F[i + 20] && F[i + 20].tube);
  check('a barrel is seen from the barrel or its mouth', inside.every((q) => q.shot === 'tube' || q.shot === 'mouth'), String(inside.length));

  const by = new Set();
  const G = film((s) => (s > 6 && s < 12) || (s > 12.3 && s < 14) || (s > 20 && s < 20.4)).F;
  planEdit(G, by);
  const mine = G.filter((q) => q.cut);
  check('a friend who had them in shot is used, through a blink, and named', by.has('Kaia') && mine.length > 3 * 7 * 30 * 0.9 && mine.every((q) => q.f), String(mine.length));
  check('and not for a glance', !G.some((q) => q.cut && q.t - G.find((g) => g.w === q.w).t > 19 && q.t - G.find((g) => g.w === q.w).t < 21));

  /* Off a jump out over the back of it, and a second of the sea after that: the lens is in
   * front, and what it had was the wave they left (2026-12-25). */
  const over = film().F;
  const away = over.filter((q) => q.w === 0);
  const off = away[away.length - 1];
  /* (off the top of a jump, which is a shot that is held to its end) */
  for (const q of away.slice(-24)) q.state = 2;
  away.push(...Array.from({ length: 36 }, (_, i) => ({ ...off, state: 4, u: 80, t: off.t + (i + 1) / 30, at: off.at + (i + 1) / 30 })));
  away.push(...over.filter((q) => q.w === 1).map((q) => ({ ...q, at: q.at + 1.3 })));
  planEdit(away);
  const empty = away.filter((q) => !q.out && !q.again && q.w === 0 && q.state === 4 && q.u > 73).length / 30;
  check('and whoever goes out over the back is not waited for', empty > 0 && empty < 0.6, `${empty.toFixed(2)} s of the wave they left`);

  /* Whoever won it goes off the back with both arms up, and for a second and a
   * half of that the film was the wall they had gone behind (2026-12-25). */
  const won = over.filter((q) => q.w === 0).map((q) => ({ ...q }));
  const top = won[won.length - 1];
  won.push(...Array.from({ length: 78 }, (_, i) => ({ ...top, state: 4, claim: true, hid: i >= 36, t: top.t + (i + 1) / 30, at: top.at + (i + 1) / 30 })));
  planEdit(won, new Set(), () => false, (q) => !q.hid);
  const arms = won.filter((q) => !q.again && q.claim && !q.hid).length / 30;
  const wall = won.filter((q) => !q.again && q.claim && q.hid).length / 30;
  check('whoever won it is seen with both arms up, and not the wave they went behind', arms > 1 && wall < 0.1, `${arms.toFixed(2)} s of them, ${wall.toFixed(2)} s of the wave`);

  /* A wave cut short, by the set up page in a room or a setting changed on the
   * pause, is a film all the same: one with a single moment in it stopped the
   * results from coming up. */
  const all = film().F;
  const waves = [0, 1, 2].map((w) => all.filter((q) => q.w === w));
  const odd = [];
  for (const n of [1, 2, 3, 7, 25, 60, 140, 400]) {
    for (const [i, W] of waves.entries()) {
      for (const from of [0, Math.floor(W.length / 3), W.length - n]) {
        const H = [...waves[(i + 1) % 3].slice(0, 200), ...W.slice(Math.max(0, from), Math.max(0, from) + n)].map((q) => ({ ...q }));
        try {
          H.reduce((t, q, k) => { q.at = k ? t + (q.w === H[k - 1].w ? 1 / 30 : 0.001) : 0; return q.at; }, 0);
          const long = planEdit(H);
          if (!(long > 0) || !H.every((q) => SHOTS[q.shot] && Number.isFinite(q.at) && Number.isFinite(q.cx))) {
            odd.push(`${n} from ${from} of wave ${i + 1}`);
          }
        } catch (e) {
          odd.push(`${n} from ${from} of wave ${i + 1}: ${e.message}`);
        }
      }
    }
  }
  check('and a wave cut short anywhere is still a film', odd.length === 0, `${odd.length}: ${odd.slice(0, 3).join(', ')}`);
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

console.log('the judges');
{
  /* Five cards for a big wave, the highest and the lowest struck out: what is
   * left of them is the mark, for every mark there is, or the sum on the card
   * is wrong in front of everybody. */
  let wrong = 0;
  let same = 0;
  for (let v = 60; v <= 100; v += 1) {
    for (let n = 0; n < 60; n += 1) {
      const { marks, out } = judgesOf(v / 10, n * 1.37);
      const left = marks.filter((q, i) => !out.includes(i));
      const sum = left.reduce((a, b) => a + Math.round(b * 10), 0);
      const fair = marks[out[0]] === Math.min(...marks) && marks[out[1]] === Math.max(...marks);
      wrong += marks.length !== 5 || left.length !== 3 || sum !== 3 * v || !fair || Math.max(...marks) > 10 ? 1 : 0;
      same += new Set(marks).size === 1 ? 1 : 0;
    }
  }
  check('five cards less the best and the worst come to the mark, whatever it is', !wrong && !same, `${wrong} of 2460 do not, ${same} all alike`);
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

console.log('how it is drawn');
{
  /*
   * WHAT IS SEEN OF ALL THAT, sixty pictures a second of it: the figure as
   * src/maps/surf/surfers.js puts it and the lens as src/game/surf.js does,
   * over whole rides. A figure that was somewhere else in the next picture, a
   * nose that came right round in one, a lens that was thrown twenty metres by
   * the white water: each of them was one picture long, and a whole wave is
   * spoiled by one.
   */
  const { register } = await import('node:module');
  register(`data:text/javascript,${encodeURIComponent(`export async function resolve(name, context, next) {
    return name === 'three' || name.startsWith('three/') ? { url: ${JSON.stringify(new URL('./lib/threemaths.js', import.meta.url).href)}, shortCircuit: true } : next(name, context);
  }`)}`);
  const still = () => ({ style: {}, classList: { add() {}, toggle() {} }, append() {}, setAttribute() {}, getContext: () => null });
  globalThis.window = globalThis.window || { innerWidth: 1280, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  globalThis.document = globalThis.document || { createElement: still, addEventListener() {}, documentElement: { style: {} }, head: still() };
  const { buildSurfers } = await import('../src/maps/surf/surfers.js');
  const { Surf } = await import('../src/game/surf.js');
  {
    /*
     * A PLAYER'S OWN BEST WAVE, put by and surfed again behind the Set up page:
     * the same line to a hand's breadth, on the wave it was ridden on, and not
     * at all on a wave that has been changed since.
     */
    const { keepMine, myWave, unpackWave } = await import('../src/game/surfmine.js');
    const box = new Map();
    const had = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => (box.has(k) ? box.get(k) : null), setItem: (k, v) => box.set(k, v) } });
    let off = 0;
    let looked = 0;
    let big = 0;
    let wrong = 0;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
      const T = takesOf(B).find((q) => q.made);
      const k = 2 * B.set.length + T.k;
      const tape = [];
      const q = {};
      for (let t = k * B.period + T.from + 0.01; ; t += 1 / 29.6) {
        if (!takeAt(T, B, k, t, q).on) break;
        tape.push({ ...q, x: q.x - B.crestX(k, t), t, k });
      }
      const kept = keepMine(id, tape, B, 7.2);
      const less = keepMine(id, tape, B, 5);
      big = Math.max(big, (box.get(`webfpv.surf.mine.v1.${id}`) || '').length);
      const M = unpackWave(myWave(id), B);
      wrong += !kept || less || !M || M.mark !== 7.2 || unpackWave(myWave(id), makeBreak('giant', id === 'surf' ? RYUJIN : SPOTS[id])) || unpackWave({ ...myWave(id), word: 'another' }, B) ? 1 : 0;
      const a = {};
      for (let s = T.go + 1; M && s < T.go + 12; s += 0.21) {
        const t = k * B.period + s;
        if (takeAt(T, B, k, t, q).on && takeAt(M, B, k, t, a).on) {
          looked += 1;
          off = Math.max(off, Math.hypot(a.x - q.x, a.y - q.y, a.z - q.z), 2 * Math.hypot(a.lean - q.lean, a.crouch - q.crouch));
        }
      }
    }
    globalThis.localStorage = had;
    check('a player\'s best wave at every spot is kept and surfed again as it was', !wrong && looked > 300 && off < 0.25 && big < 60000, `${(off * 100).toFixed(0)} cm out at the most in ${looked} looks, ${(big / 1000).toFixed(0)} KB the biggest${wrong ? `, ${wrong} not kept` : ''}`);
  }
  {
    /* A PAD PULLED OUT IN THE MIDDLE OF A WAVE: the board went on with nobody's
     * hands on it and nobody told (2026-12-25). */
    const seat = (more = {}) => {
      const q = Object.assign(Object.create(Surf.prototype), {
        hands: { from: 'pad' }, env: { keyboard: () => true, pause: () => { q.stopped += 1; } }, stopped: 0, state: 'ride', shared: null, keyHands: false, withWhat: '', withoutMs: 0, unplugged: false, lead: 'You lead by 1.2', note: '', noteMs: 0, ...more,
      });
      q.go = (n, paused = false) => { for (let i = 0; i < n; i += 1) q.leadOut(16, paused); return q; };
      return q;
    };
    const out = (q) => { q.go(10).hands.from = ''; return q; };
    const blink = out(seat()).go(8);
    blink.hands.from = 'pad';
    blink.go(8).hands.from = '';
    blink.go(20);
    const gone = out(seat()).go(32);
    const early = gone.note;
    gone.go(30, true).go(2);
    const room = out(seat({ shared: () => 0 })).go(60);
    const keys = seat().go(10);
    keys.keyHands = true;
    keys.go(20).hands.from = '';
    keys.keyHands = false;
    keys.go(60);
    /* (and the line about who leads the heat is another matter: for an hour the
     * two had one name, and each second wave stopped for nothing) */
    const none = seat({ hands: { from: '' } }).go(100);
    check('a pad pulled out on a wave stops it once and says who surfs now', gone.stopped === 1 && !early && gone.noteMs > 0 && gone.keyHands && gone.go(200).stopped === 1);
    check('a room is only told, and a pad that blinks or was put down is nothing', !room.stopped && room.noteMs > 0 && !blink.stopped && !blink.noteMs && !keys.stopped && !keys.noteMs && !none.stopped && !none.noteMs && none.lead);
  }
  const { Matrix4, Quaternion, Vector3 } = await import('./lib/threemaths.js');

  /* A wave of B's, k, drawn: `hands(m, t)` on the sticks and `see(e, s, cam, m,
   * t, game)` every picture of it, till `see` says so or it is over. */
  const drawn = (B, k, hands, see, camMode = 'chase', on = 2.5) => {
    let t = atRope(B, k);
    const at = { brk: B, spray: null, now: () => t, eye: null };
    const people = buildSurfers(at, true);
    people.alone(true);
    at.bikes = people;
    const m = new SurfModel(B, 'manual');
    m.reset(k, t);
    const G = Object.assign(Object.create(Surf.prototype), {
      at, people, model: m, cam: [0, 0, 0, 0, 0, 0], W: {}, state: 'tow', camMode, acc: 0, t, off: null, give: 0, pull: 1, shake: 0, fov: 70, still: true, card: { score: 0 }, goAt: 0, goZ: 0, sent: {}, v3: new Vector3(), fv: new Vector3(), fm: new Matrix4(), quat: new Quaternion(), fq: new Quaternion(),
    });
    const me = people.all[people.SELF];
    let left = on * 60;
    for (let i = 0; i < 60 * 70 && left > 0; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        m.step(SURF_STEP, hands(m, t), t);
        t += SURF_STEP;
        if (m.event === 'go') {
          G.goAt = t;
          G.goZ = m.z * m.dir;
        }
        m.tricks.length = 0;
      }
      G.t = t;
      left -= m.state === 'down' || m.state === 'out' ? 1 : 0;
      G.show();
      G.lens(i ? 1 / 60 : 0, false);
      people.frame(t);
      if (see(me.mesh.matrix.elements, me.moves, G.cam, m, t, G)) break;
    }
    people.dispose();
  };
  {
    /*
     * SAT OUT THERE, before the first wave of a visit alone and before every
     * one in a room: on the water where the rope will be, up and over whatever
     * comes, with no rope and no ski; their eyes out of the water till the page
     * is across; and taken off to the rope from where they were sat. In a room
     * it was eleven seconds of a sea with nobody in it (2026-12-25).
     */
    let worst = 0;
    let far = 0;
    let wet = '';
    let odd = '';
    let nowhere = '';
    let jumps = 0;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      for (const size of ['clean', 'heavy', 'giant']) {
        for (const shared of [null, () => 0]) {
          const B = makeBreak(size, id === 'surf' ? RYUJIN : SPOTS[id]);
          const k = B.set.length;
          const from = atRope(B, k);
          const people = buildSurfers({ brk: B, spray: null, now: () => G.t, eye: null }, true);
          people.alone(true);
          const m = new SurfModel(B, 'manual');
          m.reset(k, from);
          const G = Object.assign(Object.create(Surf.prototype), {
            at: { brk: B }, people, model: m, cam: [0, 0, 0, 0, 0, 0], W: {}, state: 'sit', camMode: 'chase', acc: 0, startAt: from, t: from, off: null, give: 0, pull: 1, shake: 0, fov: 70, still: true, card: { score: 0 }, goAt: 0, goZ: 0, sent: {}, v3: new Vector3(), fv: new Vector3(), fm: new Matrix4(), quat: new Quaternion(), fq: new Quaternion(), shared,
          });
          if (shared) {
            G.t -= 11;
          } else {
            G.opens();
          }
          const S = people.self;
          const was = [0, 0, 0];
          for (let i = 0; G.t < from; i += 1) {
            G.show();
            /* (here and not after the figure is drawn: it rides on a spring) */
            worst = Math.max(worst, Math.abs(S.y - B.depth(S.x, 0, S.z, G.t).top));
            G.lens(i ? 1 / 60 : 0, false);
            people.frame(G.t);
            if (!S.on || !S.sat || people.tug.t === G.t) {
              odd = `${id} ${size}`;
            }
            const c = G.cam;
            if (!shared && from - G.t > 0.5) {
              if (B.depth(c[0], c[1], c[2], G.t).wet || c[3] - c[0] > 0) {
                wet = `${id} ${size} ${(from - G.t).toFixed(1)}`;
              }
              if (G.t > from - 4.7) {
                jumps = Math.max(jumps, Math.hypot(c[0] - was[0], c[1] - was[1], c[2] - was[2]));
              }
            }
            was[0] = c[0];
            was[1] = c[1];
            was[2] = c[2];
            G.t += 1 / 60;
          }
          const { x, z } = S;
          G.state = 'tow';
          G.t = from;
          G.show();
          far = Math.max(far, Math.hypot(S.x - x, S.z - z));
          if (!shared) {
            /* straight from their own eyes to somebody coming off */
            G.off = null;
            m.state = 'down';
            S.state = DOING.down;
            G.chase(1 / 60, S);
            G.chase(1 / 60, S);
            nowhere = G.cam.every(Number.isFinite) ? nowhere : `${id} ${size}`;
          }
          people.dispose();
        }
      }
    }
    check('whoever waits for a wave is sat on the water where its rope will be', !odd && worst < 0.01 && far < 0.5, `${odd}${worst.toFixed(3)} m off it, ${far.toFixed(2)} m from the rope's place`);
    /* THE FILM'S SHOTS OF THE DROP, at every spot: at Forte Grande the one from
     * low in front was a second and a half of plain water (2026-12-25) */
    let missed = '';
    let looks = 0;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      for (const size of ['clean', 'heavy', 'giant']) {
        for (const shot of ['under', 'boat', 'ahead']) {
          const B = makeBreak(size, id === 'surf' ? RYUJIN : SPOTS[id]);
          const m = new SurfModel(B, 'assist');
          const from = atRope(B, 0);
          m.reset(0, from);
          const G = Object.assign(Object.create(Surf.prototype), {
            at: { brk: B }, people: { out: 0 }, cam: [0, 0, 0, 0, 0, 0], off: null, give: 0, pull: 1, fov: 70, t: from,
          });
          const e = { set: 0, t: 0, from: 0, q: {} };
          for (let i = 0; i < 60 && m.state === 'tow'; i += 1) {
            for (let j = 0; j < 8; j += 1) {
              m.step(SURF_STEP, ROPE, G.t);
              G.t += SURF_STEP;
            }
            e.t += 1 / 30;
            G.shoot(SHOTS[shot], { set: 1, at: 0, h: m.h }, m, 1 / 30, e, 0, m.y);
            const c = G.cam;
            const f = [c[3] - c[0], c[4] - c[1], c[5] - c[2]];
            const d = [m.x - c[0], m.y + 0.9 - c[1], m.z - c[2]];
            const flat = Math.hypot(f[0], f[2]);
            const on = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
            const up = (d[1] * flat - ((d[0] * f[0] + d[2] * f[2]) / flat) * f[1]) / on / Math.tan((G.fov * Math.PI) / 360);
            looks += 1;
            if (!(on > 0) || Math.abs(up) > 0.95) {
              missed = `${id} ${size} ${shot} ${up.toFixed(2)}`;
            }
          }
        }
      }
    }
    check('in the film whoever is on the rope is in the picture, from every shot there is of it', !missed && looks > 2000, `${missed} ${looks} looks`);
    check('and a fall that is the first thing there is to see is seen from somewhere', !nowhere, nowhere);
    check('and alone their eyes are on the sea, out of the water and on no spring', !wet && jumps < 0.4, `${wet} ${jumps.toFixed(2)} m in one picture at the most`);
    /* and the friends of whoever waits in a room see them sat there too, beside
     * them and not in them: they were stood on their next wave, far out */
    let lost = '';
    let apart = 9;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
      const k = B.set.length + 1;
      const from = atRope(B, k);
      let t = from - 11;
      const people = buildSurfers({ brk: B, spray: null, now: () => t, eye: null }, true);
      people.alone(true);
      const m = new SurfModel(B, 'manual');
      m.reset(k, from);
      const W = Object.assign(Object.create(Surf.prototype), {
        at: { brk: B }, people, model: m, W: {}, state: 'sit', acc: 0, startAt: from, t, shared: () => 0, sent: {}, fm: new Matrix4(), fq: new Quaternion(),
      });
      for (; t < from; t += 1 / 30) {
        W.t = t;
        W.show();
        const w = W.wire();
        const at = [];
        for (const who of [7, 8, 9]) {
          const p = unwire({ px: Math.round(w.x * 50) / 50, py: w.y, pz: w.z, qx: w.qx, qy: w.qy, qz: w.qz, qw: w.qw, ride: 0x20 }, B, t);
          const drawn = people.guestPut(who, p, 'Kiri', t * 1000);
          at.push([p.px, p.pz]);
          if (!drawn || Math.abs(p.px - people.self.x) > 2 || Math.abs(p.py - B.depth(p.px, 0, p.pz, t).top) > 0.01) {
            lost = `${id} ${(from - t).toFixed(1)} s before, ${(p.px - people.self.x).toFixed(1)} m off`;
          }
        }
        at.push([people.self.x, people.self.z]);
        for (let i = 0; i < 4; i += 1) {
          for (let j = 0; j < i; j += 1) {
            apart = Math.min(apart, Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]));
          }
        }
      }
      if (!people.all.slice(-3).every((f) => f.on)) {
        lost = lost || `${id}: not drawn`;
      }
      people.dispose();
    }
    check('and friends see them sat there, a board\'s length from one another', !lost && apart > 2, `${lost} ${apart.toFixed(1)} m apart at the least`);
    const G = Object.assign(Object.create(Surf.prototype), { shared: null, state: 'tow', startAt: 100, t: 100 });
    G.opens();
    const first = [G.state, G.t < 96, G.held].join();
    Object.assign(G, { state: 'tow', t: 100 });
    G.opens();
    const room = Object.assign(Object.create(Surf.prototype), { shared: () => 0, state: 'tow', startAt: 100, t: 100 });
    room.opens();
    check('it opens a visit once, and never moves a room\'s sea', first === 'sit,true,true' && G.state === 'tow' && G.t === 100 && room.state === 'tow' && room.t === 100);
  }
  const BIG = Math.hypot(...(() => {
    let e = null;
    drawn(makeBreak('clean'), 0, () => ROPE, (q) => {
      e = [q[0], q[1], q[2]];
      return true;
    });
    return e;
  })());
  const turned = (a, b, i) => Math.acos(Math.min(1, Math.max(-1, (a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2]) / (BIG * BIG)))) * (180 / Math.PI);
  const at = (l, q) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * q)];

  let put = 0;
  let nose = 0;
  let kick = 0;
  let where = '';
  let wet = 0;
  let seen = 0;
  let cropped = 0;
  /* how far up a sixteen by nine picture a place is: -1 its bottom, 1 its top */
  const high = (cam, fov, x, y, z) => {
    const f = [cam[3] - cam[0], cam[4] - cam[1], cam[5] - cam[2]];
    const d = [x - cam[0], y - cam[1], z - cam[2]];
    const flat = Math.hypot(f[0], f[2]);
    const on = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    return (d[1] * flat - ((d[0] * f[0] + d[2] * f[2]) / flat) * f[1]) / on / Math.tan((fov * Math.PI) / 360);
  };
  const gaps = [[], [], []];
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    for (let k = 0; k < 6; k += 1) {
      const good = new SurfBot([0.7, 0.55, 0.95, 0.8, 0.6, 0.9][k], k + 1);
      const poor = person('keys', 'manual');
      const none = (m) => ({ steer: 0, drive: 0, stall: 0, pop: false, ...(m.state === 'tow' && m.ph > -1.9 ? LET_GO : {}) });
      const hands = [(m, t) => good.think(m, SURF_STEP, t), (m, t) => (m.state === 'tow' ? (m.ph > -1.9 ? LET_GO : ROPE) : poor(m, t)), none][k % 3];
      let a = null;
      let b = null;
      /* The cuts there are: to the water in front, for a fall the lens has lost
       * them in, under with them, once the water has their head, and then out the
       * back. A lens that is somewhere else at any other time
       * is thrown. */
      let shot = 'front';
      let cut = 0;
      drawn(B, k, hands, (e, s, cam, m, t, G) => {
        const is = G.lensLevel !== null ? 'under' : (G.behind ? 'behind' : (G.front ? 'ahead' : 'front'));
        if (is !== shot && m.state === 'down' && (m.wet || is === 'ahead') && is !== 'front') {
          cut = 2;
        }
        shot = is;
        const c = [...e.slice(0, 7), 0, 0, 0, 0, 0, e[12], e[13], e[14], cam[0], cam[1], cam[2]];
        /* (what it is now against how it was going) */
        const off = (i) => Math.hypot(...[0, 1, 2].map((j) => c[i + j] - 2 * b[i + j] + a[i + j]));
        if (a) {
          /* (and in front they come down the outside of it) */
          if (cut === 0 && off(12) > put) {
            put = off(12);
            where = `${id}, wave ${k + 1}, ${m.ride.toFixed(1)} s in`;
          }
          if (cut > 0) {
            cut -= 1;
          } else {
            kick = Math.max(kick, off(15));
          }
          nose = Math.max(nose, turned(b, c, 0));
        }
        a = b;
        b = c;
        if (m.state === 'ride') {
          seen += 1;
          wet += B.depth(cam[0], cam[1], cam[2], t).wet ? 1 : 0;
          const S = G.people.self;
          /* (under what is written along the top of it, which is a tenth) */
          const E = G.people.eyes([0, 0, 0]);
          cropped += high(cam, G.fov, S.x, S.y, S.z) < -0.98 || high(cam, G.fov, S.x + E[0], S.y + E[1] + 0.2, S.z + E[2]) > 0.8 ? 1 : 0;
          /* the bottom of the board under the nose, the feet and the tail, and
           * the water that is nearest to each */
          [0.82, 0, -0.82].forEach((l, i) => {
            const up = (l > 0 ? 0.18 * l ** 3 : 0.05 * l * l) - 0.068;
            const [x, y, z] = [0, 1, 2].map((j) => e[12 + j] + e[j] * l * 1.16 + e[4 + j] * up);
            const S = B.point({}, k, B.nearest(k, x, y, z, t, m.u, 1, 92), z, t);
            gaps[i].push(Math.abs((x - S.x) * S.nx + (y - S.y) * S.ny) * 100);
          });
        }
        return false;
      });
    }
  }
  check('nobody is drawn anywhere but where they were going', put < 0.75, `${(100 * put).toFixed(0)} cm in a picture at the most, at ${where}`);
  check('nor turned further in one than anybody can see', nose < 60, `${nose.toFixed(0)} degrees`);
  check('and the lens is never thrown, and is as good as never in the water', kick < 2 && wet < 0.01 * seen, `${kick.toFixed(1)} m, and ${wet} of ${seen} pictures`);
  check('the whole of them is in the picture, from the board to the hair', cropped < 0.004 * seen, `cut off in ${cropped} of ${seen}`);
  /*
   * GOING OVER IS SEEN. The lip was between them and the lens from the moment it
   * took them till the water had them, for more than half of all of it: so there
   * is a cut to the water in front of the wave, and how much of a fall they are
   * in the picture for, with no water between, is counted. Sixty-odd falls, by
   * somebody who turns up into the lip or down in front of it.
   */
  {
    let fall = 0;
    let has = 0;
    let least = 9;
    let from = 0;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
      for (let n = 0; n < 12; n += 1) {
        const bot = new SurfBot(0.8, n + 3, STYLES[n % STYLES.length], 0.7);
        const hands = (m, t) => {
          const o = bot.think(m, SURF_STEP, t);
          if (m.state === 'ride' && m.ride > 2 + (n % 5)) {
            return n % 2 ? { steer: -1, drive: 1, stall: 0, pop: true } : { steer: 1, drive: 1, stall: 0, pop: m.high < 0.8 };
          }
          return o;
        };
        let ahead = 0;
        drawn(B, n % 6, hands, (e, s, cam, m, t, G) => {
          if (m.state !== 'down') return false;
          if (G.lensLevel !== null || G.behind || (m.why !== 'falls' && m.why !== 'over')) return true;
          const S = G.people.self;
          const Q = G.people.middle ? G.people.middle([0, 0, 0]) : [S.x + S.nx, S.y + S.ny, S.z + S.nz];
          const way = Q.map((v, i) => v - cam[i]);
          const to = [0, 1, 2].map((i) => cam[3 + i] - cam[i]);
          let clear = way.reduce((q, v, i) => q + v * to[i], 0) / (Math.hypot(...way) * Math.hypot(...to)) > 0.88;
          let water = 0;
          for (let i = 1; i < 20; i += 1) {
            water += B.depth(cam[0] + (way[0] * i) / 20, cam[1] + (way[1] * i) / 20, cam[2] + (way[2] * i) / 20, t).wet ? 1 : 0;
          }
          clear = clear && water < 3;
          fall += 1;
          has += clear ? 1 : 0;
          ahead += G.front ? 1 : 0;
          return false;
        });
        if (ahead) {
          from += 1;
          least = Math.min(least, ahead / 60);
        }
      }
    }
    check('whoever goes over the falls is seen to, for most of it', fall > 1000 && has > 0.7 * fall, `${Math.round((100 * has) / fall)}% of ${(fall / 60).toFixed(0)} s, ${from} of them from in front, ${least.toFixed(2)} s at the least`);
  }
  /*
   * AND IN THE FILM OF IT, with their board. Nobody had written down where that
   * went, so whoever fell in the film had none, or was tied to the one the heat
   * ended with, half a bay away; and the lip was over them, with a second and a
   * half of nothing but foam after it.
   */
  {
    let fall = 0;
    let has = 0;
    let far = 0;
    let bare = 0;
    let films = 0;
    let live = 0;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
      for (let n = 0; n < 2; n += 1) {
        const bot = new SurfBot(0.8, n + 3, STYLES[n % STYLES.length], 0.7);
        const hands = (m, t) => {
          const o = bot.think(m, SURF_STEP, t);
          return m.state === 'ride' && m.ride > 5 + n ? { steer: n ? 1 : -1, drive: 1, stall: 0, pop: !n || m.high < 0.8 } : o;
        };
        let downS = 0;
        drawn(B, n, hands, (e, s, cam, m, t, G) => {
          if (!G.take) {
            Object.assign(G, {
              take: [], lastTake: -9, wave: 0, filmers: new Map(), marks: [0], result: null, fl: new Quaternion(),
            });
          }
          G.record(t);
          if (m.state === 'down') {
            const L = m.fall.board;
            live = Math.max(live, Math.hypot(L.x - m.x, L.y - m.y, L.z - m.z));
          }
          downS += m.state === 'down' ? 1 / 60 : 0;
          if (downS < 2.4) return false;
          G.startEdit();
          films += 1;
          const P = G.people;
          const f = P.all[P.SELF];
          for (let i = 0; i < 60 * 60 && G.edit.t < G.edit.end - 0.05; i += 1) {
            G.playEdit(1 / 60);
            P.frame(G.t);
            if (P.self.state !== 3) continue;
            const Q = P.middle([0, 0, 0]);
            const b = f.loose.matrix.elements;
            bare += f.loose.visible ? 0 : 1;
            far = Math.max(far, Math.hypot(b[12] - Q[0], b[13] - Q[1], b[14] - Q[2]));
            const way = Q.map((v, j) => v - G.cam[j]);
            const to = [0, 1, 2].map((j) => G.cam[3 + j] - G.cam[j]);
            let clear = way.reduce((q, v, j) => q + v * to[j], 0) / (Math.hypot(...way) * Math.hypot(...to)) > 0.88;
            let water = 0;
            for (let j = 1; j < 20; j += 1) {
              water += B.depth(G.cam[0] + (way[0] * j) / 20, G.cam[1] + (way[1] * j) / 20, G.cam[2] + (way[2] * j) / 20, G.t).wet ? 1 : 0;
            }
            clear = clear && water < 3;
            fall += 1;
            has += clear ? 1 : 0;
          }
          return true;
        });
      }
    }
    check('and in the film of it, with their board on its leash', films > 12 && fall > 600 && bare === 0 && far < live + 2 && has > 0.7 * fall, `${films} films, ${(fall / 60).toFixed(0)} s of falling, in sight for ${Math.round((100 * has) / fall)}%, the board ${far.toFixed(1)} m off at the most (${live.toFixed(1)} m on the day)${bare ? `, none in ${bare} pictures` : ''}`);
  }
  /*
   * AND SOMEBODY ELSE'S, from whatever is out in front of the wave with a
   * camera on them: the ones on the other waves were drawn where the sum had
   * them, which is in under the foam, and a quad that was filming one was left
   * with the foam. A minute and a half of each spot, from well out and a little over them.
   */
  {
    let fall = 0;
    let has = 0;
    let had = 0;
    let jump = 0;
    let lost = 0;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
      let t = 3 * B.period;
      const E = { x: 0, y: 6, z: 0 };
      const at = { brk: B, spray: null, now: () => t, eye: () => E };
      const people = buildSurfers(at, true);
      people.self.on = false;
      people.learn();
      const was = new Map();
      for (let i = 0; i < 60 * 90; i += 1, t += 1 / 60) {
        const one = people.all.find((f, n) => n < people.SELF && f && f.on && f.state === 3);
        if (one) {
          E.x = one.x + 24;
          E.z = one.z;
        }
        people.frame(t);
        for (const [n, f] of people.all.entries()) {
          if (!f || n >= people.SELF || !f.on || f.state !== 3 || f.far) {
            was.delete(n);
            continue;
          }
          const e = f.mesh.matrix.elements;
          const Q = [e[12], e[13] + 0.4, e[14]];
          const clear = (x) => {
            let water = 0;
            for (let j = 1; j < 20; j += 1) {
              water += B.depth(E.x + ((x - E.x) * j) / 20, Q[1] + 4 - (4 * j) / 20, Q[2], t).wet ? 1 : 0;
            }
            return water < 3;
          };
          /* (under the flat of it there is nothing to be in front of) */
          if (B.depth(E.x, Q[1] - 0.4 - f.heap[0].up, Q[2], t).wet) {
            was.delete(n);
            continue;
          }
          fall += 1;
          has += clear(Q[0]) ? 1 : 0;
          had += clear(Q[0] - f.heap[0].x) ? 1 : 0;
          lost += f.loose.visible ? 0 : 1;
          const w = was.get(n);
          if (w) {
            jump = Math.max(jump, Math.abs(Q[0] - w - B.speed / 60));
          }
          was.set(n, Q[0]);
        }
      }
      people.dispose();
    }
    check('and somebody else going over is seen from in front, and walks out to there', fall > 900 && has > 0.6 * fall && has > had + 0.05 * fall && !lost && jump < 0.75, `${(fall / 60).toFixed(0)} s of it, in sight for ${Math.round((100 * has) / fall)}% (${Math.round((100 * had) / fall)}% where the sum has them), ${jump.toFixed(2)} m in a picture at the most${lost ? `, no board in ${lost}` : ''}`);
  }
  /*
   * AND THE SKI COMES FOR THEM, after a wave ridden out and after a fall: from
   * a good way off, up beside them and never over them, before the picture goes;
   * and there is none of it while they are riding.
   */
  {
    let came = 0;
    let of = 0;
    let over = 99;
    let from = 99;
    let early = 0;
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
      for (const falls of [false, true]) {
        const bot = new SurfBot(0.9, 3);
        const hands = (m, t) => (falls && m.state === 'ride' && m.ride > 4 ? { steer: -1, drive: 1, stall: 0, pop: true } : bot.think(m, SURF_STEP, t));
        let far = -1;
        let near = 99;
        drawn(B, 1, hands, (e, s, cam, m, t, G) => {
          const T = G.people.tug;
          if (m.state !== 'down' && m.state !== 'out') {
            early += G.people.self.pick >= 0 ? 1 : 0;
            return false;
          }
          if (G.people.self.pick >= 0) {
            const d = Math.hypot(T.x - G.people.self.x, T.z - G.people.self.z);
            far = far < 0 ? d : far;
            near = d;
            over = Math.min(over, d);
          }
          return seenOut(m);
        }, 'chase', 9);
        of += 1;
        came += near < 6 ? 1 : 0;
        from = Math.min(from, far);
      }
    }
    check('and the ski comes for whoever is done, ridden out or fallen', came === of && over > 2.5 && from > 25 && !early, `${came} of ${of}, from ${from.toFixed(0)} m, to ${over.toFixed(1)} m at the nearest, ${early} pictures of it while riding`);
  }
  /*
   * AND A RIDE THAT IS OVER ENDS ON TOP OF THE WATER. The wave goes by under
   * whoever has ridden it out, arms up, while the judges are holding up their
   * cards: it went through them, three metres of it over their heads, and the
   * lens was on the wrong side of it for most of a second.
   */
  {
    let after = 0;
    let has = 0;
    let deep = 0;
    let high2 = 0;
    for (const size of ['heavy', 'giant']) {
      for (const id of ['surf', ...Object.keys(SPOTS)]) {
        const B = makeBreak(size, id === 'surf' ? RYUJIN : SPOTS[id]);
        for (let n = 0; n < 4; n += 1) {
          const bot = new SurfBot(0.9, n + 3, STYLES[n % STYLES.length], 0.7);
          drawn(B, n, (m, t) => bot.think(m, SURF_STEP, t), (e, s, cam, m, t, G) => {
            if (m.state !== 'out') return m.state === 'down';
            const S = G.people.self;
            const Q = [S.x + S.nx, S.y + S.ny, S.z + S.nz];
            const D = B.depth(...Q, t);
            deep = Math.max(deep, D.wet ? D.top - Q[1] : 0);
            high2 = Math.max(high2, D.wet ? 0 : Q[1] - D.under);
            let water = 0;
            for (let i = 0; i < 18; i += 1) {
              water += B.depth(...cam.slice(0, 3).map((v, j) => v + ((Q[j] - v) * i) / 20), t).wet ? 1 : 0;
            }
            after += 1;
            has += water < 2 ? 1 : 0;
            return false;
          }, 'chase', 3);
        }
      }
    }
    check('a wave that has been ridden goes by under them, and they are seen to celebrate', after > 6000 && deep < 1.2 && has > 0.985 * after, `${deep.toFixed(1)} m of it over them at the most, ${high2.toFixed(1)} m up in the air, in sight for ${((100 * has) / after).toFixed(1)}%`);
  }
  /*
   * COMING UP IS SEEN. The lens stayed in front of the wave, and all there was
   * of a wipeout was the white of it, with whoever had fallen behind that until
   * the picture went. So: somewhere before it goes, they are on top of the
   * water, in the picture, with no water between.
   */
  let fell = 0;
  let shown = 0;
  let dives = 0;
  let shows = 0;
  let longest = 0;
  const lost = [];
  let [over, sunk, gazes, finds] = [0, 0, 0, 0];
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    for (let k = 0; k < 6; k += 1) {
      const stop = (m) => ({ steer: 0, drive: 0, stall: m.state === 'ride' && m.ride > 2 + k ? 1 : 0, pop: false, ...(m.state === 'tow' && m.ph > -1.9 ? LET_GO : {}) });
      let saw = 0;
      let going = 0;
      let dark = 0;
      let out = false;
      let down = false;
      drawn(B, k, stop, (e, s, cam, m, t, G) => {
        down = down || m.state === 'down';
        /* (for who has asked for less movement they do not look about) */
        G.still = G.lensLevel === null;
        if (G.lensLevel !== null) {
          dark += 1 / 60;
          longest = Math.max(longest, dark);
          const Q = m.fall && m.fall.board;
          if (dark > 0.7 && Q && !m.fall.snapped) {
            /* the middle of their board, from where their eyes are */
            const o = [Q.x - cam[0], Q.y - cam[1], Q.z - cam[2]];
            const l = [0, 1, 2].map((i) => cam[3 + i] - cam[i]);
            gazes += 1;
            finds += o.reduce((n, v, i) => n + v * l[i], 0) / (Math.hypot(...o) * Math.hypot(...l)) > Math.cos(0.75) ? 1 : 0;
          }
        } else if (m.state === 'down' && !G.behind) {
          const D = B.depth(cam[0], cam[1], cam[2], t);
          over += 1;
          sunk += D.wet && D.top - cam[1] < 2 ? 1 : 0;
        }
        out = out || Boolean(G.behind);
        /* (it is wiped off over the last six tenths) */
        going += seenOut(m) ? 1 : 0;
        if (going > 36) return true;
        if (m.state !== 'down' || !m.wet || m.wetS < 0.6) return false;
        const S = G.people.self;
        /* their chest */
        const way = [S.x + S.nx * 1.5 - cam[0], S.y + S.ny * 1.5 + 0.2 - cam[1], S.z + S.nz * 1.5 - cam[2]];
        const to = [cam[3] - cam[0], cam[4] - cam[1], cam[5] - cam[2]];
        const dot = way.reduce((n, v, i) => n + v * to[i], 0) / (Math.hypot(...way) * Math.hypot(...to));
        let clear = dot > Math.cos(0.42);
        for (let i = 1; i < 12 && clear; i += 1) {
          clear = !B.depth(cam[0] + (way[0] * i) / 12, cam[1] + (way[1] * i) / 12, cam[2] + (way[2] * i) / 12, t).wet;
        }
        saw += clear ? 1 : 0;
        return false;
      }, 'chase', 7.5);
      if (down) {
        fell += 1;
        shown += saw > 25 ? 1 : 0;
        dives += dark > 0 ? 1 : 0;
        shows += dark > 0 && out ? 1 : 0;
        if (saw <= 25) lost.push(`${id} ${k + 1}: ${saw}`);
      }
    }
  }
  /* the sea from under it is nothing at all, and for a third of a second as they
   * went down that was the lower half of the picture (2026-12-25) */
  check('till then the lens stays on top of the water they go down through', over > 300 && sunk < 0.06 * over, `${sunk} of ${over} pictures`);
  check('and down there they look for their board, at the other end of the leash', gazes > 60 && finds > 0.75 * gazes, `${finds} of ${gazes}`);
  check('a wipeout is gone down into, for a second and no more, and then seen from outside', dives > 20 && shows === dives && longest < 1.3, `${dives} times under, ${longest.toFixed(1)} s at the most, ${shows} from outside`);
  check('whoever comes off is seen to come up, for most of half a second at the least', fell > 20 && shown > 0.9 * fell, `${shown} of ${fell}${lost.length ? `, not ${lost.join(', ')}` : ''}`);
  /*
   * AND A RIVAL WHO COMES OFF, shown between two waves for that and nothing
   * else, was shown a white wall: the lens went up as they went down. The page
   * plays it slowly over the moment itself; here every picture of it from a
   * second before to half a second after is asked whether they are in it, over
   * the card, with no water between.
   */
  let hidden = 0;
  let shownFor = 0;
  let deep = 0;
  let deepFor = 0;
  /* (and there they were stood through the roof of it: 281 pictures of 303) */
  let inThere = 0;
  let inRoof = 0;
  const eyes = [0, 0, 0];
  const blind = [];
  const heard = [];
  let offs = 0;
  let spoilt = 0;
  let sawIt = 0;
  let skied = 0;
  const missed = [];
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    /* a dozen who cannot surf it, for the falls, and the three of a heat with
     * somebody who can, for the barrels */
    const takes = [];
    for (let n = 0; n < 12; n += 1) {
      const go = rideSteps(B, n % 6, n % 6, 0.05, 60 + n, 1);
      let got = go.next();
      while (!got.done) got = go.next();
      if (!got.value.made) takes.push([n % 6, got.value]);
    }
    for (const [i, who] of [[0, 2, 4], [1, 3, 5]].entries()) {
      const F = new Field(B, who, 6, RIVALS, 7 + i);
      for (let n = 1; n <= 3; n += 1) while (!F.learn(n, [6, 6, 6].slice(0, n - 1)));
      for (const r of F.all) takes.push(...r.rides.map((take) => [take.k, take]));
    }
    /* AND TWO IN THERE AS DEEP AS THERE IS, at the spot whose wall leans out over
     * them, counted by themselves: the wave shuts on both, so there is white at
     * the end of either and it is what comes before it that is asked for */
    for (const [who, each, seed, by, k] of id === 'surffog' ? [[[3, 5, 0], 2, 3, 0, 1], [[1, 3, 4], 4, 7, 1, 3]] : []) {
      const F = new Field(B, who, each, RIVALS, seed);
      for (let n = 1; n <= 3; n += 1) while (!F.learn(n, [each, each, each].slice(0, n - 1)));
      const take = F.all.find((r) => r.who === by).rides.find((r) => r.k === k);
      takes.push([k, take, true]);
    }
    for (const [k, take, far] of takes) {
      let t = 0;
      const sea = { brk: B, spray: null, now: () => t, eye: null };
      const people = buildSurfers(sea, true);
      people.alone(true);
      sea.bikes = people;
      const G = Object.assign(Object.create(Surf.prototype), {
        at: sea, people, cam: [0, 0, 0, 0, 0, 0], state: 'rival', off: null, give: 0, pull: 1, shake: 0, fov: 48, sound: null, hud: null, k, marks: [1], field: { all: [] }, rivals: [{ name: 'Isla', kit: 2, marks: [take.mark], rides: [take], let: [0], push: [0], needs: [0] }], prefs: { kit: 0 }, wave: 0, nextWave() { this.done = true; },
      });
      /* (the player's ski was on its way when the page was turned, and it was
       * drawn coming for the rival, on the face of their wave, until 2026-12-25) */
      people.self.pick = 3;
      G.showRival();
      let all = 0;
      let ok = 0;
      let shut = 0;
      let most = 0;
      /* WHAT THEY ARE GIVEN FOR IT IS SAID WHEN THEY HAVE DONE IT: the table
       * under their wave had them in front of the player before they had got up */
      const theirs = () => G.standings().find((r) => r.name === 'Isla').marks.length;
      let told = theirs() ? -1 : 0;
      const wave = G.rival;
      for (let i = 0; i < 900 && !G.done; i += 1) {
        G.playRival(1 / 60, { drive: 0, pop: false });
        if (!told && theirs()) told = wave.end - G.t;
        t = G.t;
        skied += people.self.pick >= 0 && !G.done ? 1 : 0;
        const since = G.t - (G.rival.falls || 1e9);
        if (since < 0) {
          /* AND BEFORE THAT, their best few seconds: the lens was outside of the
           * curtain of the barrel they were in, and that was two seconds of
           * white with a mark of 6.1 on it (Foghorn Ledge, 2026-12-25) */
          const S = people.self;
          let water = 0;
          for (let j = 1; j < 40; j += 1) {
            water += B.depth(...[S.x + S.nx * 0.9, S.y + S.ny * 0.9, S.z + S.nz * 0.9].map((q, h) => G.cam[h] + ((q - G.cam[h]) * j) / 41), t).wet ? 1 : 0;
          }
          if (far) {
            deepFor += 1;
            deep += water ? 1 : 0;
            if (S.tube) {
              people.frame(t);
              people.eyes(eyes);
              inThere += 1;
              inRoof += B.depth(S.x + eyes[0], S.y + eyes[1], S.z + eyes[2], t).wet ? 1 : 0;
            }
            continue;
          }
          shownFor += 1;
          hidden += water ? 1 : 0;
          shut = water ? shut + 1 : 0;
          most = Math.max(most, shut);
        }
        if (since > -1 && since < 0.5) {
          const S = people.self;
          const { cam } = G;
          const c = [S.x + S.nx * 0.9, S.y + S.ny * 0.9, S.z + S.nz * 0.9];
          const v = high(cam, G.fov, ...c);
          let clear = v < 0.95 && v > -0.3;
          for (let j = 1; j < 11 && clear; j += 1) {
            clear = !B.depth(...cam.slice(0, 3).map((q, h) => q + ((c[h] - q) * j) / 12), t).wet;
          }
          all += 1;
          ok += clear ? 1 : 0;
        }
      }
      heard.push(told);
      people.dispose();
      if (most > 45) blind.push(`${id} ${k + 1}: ${(most / 60).toFixed(1)} s`);
      /* (and a nine that ended in a fall is shown for the nine) */
      spoilt += wave.falls && take.mark >= 5 ? 1 : 0;
      if (!wave.falls || far) continue;
      offs += 1;
      sawIt += all > 60 && ok > 0.7 * all ? 1 : 0;
      if (!(all > 60 && ok > 0.7 * all)) missed.push(`${id} ${k + 1}: ${ok} of ${all}`);
    }
  }
  check('a rival who comes off is seen to', offs > 10 && sawIt > 0.85 * offs && !spoilt, `${sawIt} of ${offs}${missed.length ? `, not ${missed.join(', ')}` : ''}`);
  check('and nobody is told their mark before they have surfed for it, nor too late to read it', heard.length > 10 && heard.every((q) => q > 1.1 && q < 2.2), `${Math.min(...heard).toFixed(1)} to ${Math.max(...heard).toFixed(1)} s from the end`);
  check('and is seen through what they did before that, barrels and all', shownFor > 5000 && hidden < 0.05 * shownFor && blind.length < 4, `behind water in ${hidden} of ${shownFor} pictures${blind.length ? `, longest ${blind.join(', ')}` : ''}`);
  {
    /* THE FIRST PICTURE OF A WAVE IS OF SOMEWHERE ELSE, now and then: a page
     * still being turned. They came in from two hundred metres off after it,
     * over a third of a second, behind their own wave (2026-12-25). */
    const B = makeBreak('heavy', RYUJIN);
    const people = buildSurfers({ brk: B, spray: null, now: () => 0, eye: null }, true);
    const S = people.self;
    let off = 0;
    for (let i = 0; i < 30; i += 1) {
      Object.assign(S, { on: true, k: 7, state: 1, x: i ? -99 + i * 0.15 : 96, y: 6, z: 50, vx: 9, vy: 0, vz: 0, fx: 1, fy: 0, fz: 0, nx: 0, ny: 1, nz: 0 });
      const { x } = S;
      people.steady(S, 100 + i / 60);
      off = Math.max(off, Math.abs(S.x - x));
      if (i === 0) people.frame(100);
    }
    people.dispose();
    check('nobody comes flying in to the start of a wave', off < 0.5, `${off.toFixed(2)} m from where they are at the most`);
  }
  {
    /* ANOTHER SIZE OF WAVE PICKED, AND STRAIGHT OUT WITH THE QUAD: there was
     * nobody on it for the whole round (2026-12-25). */
    const at = { brk: makeBreak('heavy', RYUJIN), spray: null, now: () => 0, eye: null };
    const people = buildSurfers(at, true);
    people.self.on = false;
    people.learn();
    at.brk = makeBreak('giant', RYUJIN);
    const out = () => {
      let n = 0;
      for (let i = 0; i < 40; i += 1) {
        people.frame(100 + i);
        n += people.all.some((f, j) => j < people.SELF && f && f.on) ? 1 : 0;
      }
      return n;
    };
    const none = out();
    people.learnRest();
    for (let i = 0; i < 2000 && !people.learnt(); i += 1) await new Promise((go) => { setTimeout(go, 2); });
    const some = out();
    people.dispose();
    check('a new size of wave has surfers on it for whoever films it', none === 0 && some > 30, `somebody up in ${some} of 40 seconds, ${none} before they had learnt it`);
  }
  {
    /*
     * A GULL LANDS ON WHOEVER HAS RIDDEN ONE, while the ski comes: on their
     * head and nowhere near it, for long enough to be laughed at, and gone when
     * the ski is; and not on somebody in white water, who is under it.
     */
    const B = makeBreak('heavy', RYUJIN);
    const people = buildSurfers({ brk: B, spray: null, now: () => 0, eye: null }, true);
    const S = people.self;
    const eyes = [0, 0, 0];
    const sat = (state) => {
      let on = 0;
      let off = 0;
      const said = people.gull.said;
      S.gull = true;
      for (let i = 0; i < 400; i += 1) {
        const t = 100 + i / 60;
        const y = B.depth(60, 60, 200, t).under;
        Object.assign(S, { on: true, k: 7, state, x: 60, y, z: 200, vx: 0, vy: 0, vz: 0, fx: 0, fy: 0, fz: 1, nx: 0, ny: 1, nz: 0, pick: i < 330 ? i / 60 : -1, since: 30, board: null });
        people.frame(t);
        if (people.gull.on) {
          people.eyes(eyes);
          on += 1;
          off = Math.max(off, Math.hypot(people.gull.seen[0] - 60 - eyes[0], people.gull.seen[1] - y - eyes[1] - 0.17, people.gull.seen[2] - 200 - eyes[2]));
        }
      }
      return [on, off, people.gull.said - said, people.gull.out];
    };
    const rode = sat(DOING.out);
    const fell = sat(DOING.down);
    people.dispose();
    check('a gull lands on the head of whoever has ridden one, and goes', rode[0] > 90 && rode[1] < 0.02 && rode[2] === 2 && !rode[3] && !fell[0], `on it for ${(rode[0] / 60).toFixed(1)} s, ${(rode[1] * 100).toFixed(1)} cm off at the most, ${rode[2]} calls; after a fall ${fell[0]}`);
  }
  check('and the deepest of them until the wave shuts on them', deepFor > 250 && deep < 0.4 * deepFor, `behind water in ${deep} of ${deepFor} pictures`);
  check('and whoever is as far in as that lies out from the wall, under its roof', inThere > 250 && inRoof < 0.5 * inThere, `their head in the water in ${inRoof} of ${inThere} pictures`);
  check('and no ski comes for them in the middle of it', offs > 10 && !skied, `${skied} pictures of one`);
  check('the board is on the water, the whole length of it', at(gaps[1], 0.5) < 5 && at(gaps[0], 0.5) < 5 && at(gaps[2], 0.5) < 5.5 && Math.max(at(gaps[0], 0.9), at(gaps[2], 0.9)) < 9, `${gaps.map((g) => `${at(g, 0.5).toFixed(1)} (${at(g, 0.9).toFixed(1)})`).join(', ')} cm of nose, feet and tail, and nine pictures in ten`);

  /*
   * THE OTHER THREE ARE IN THE WATER, and are seen to be: sat out on the
   * shoulder of the player's own wave, up the face in front of them and over
   * the back. On most waves at every spot at least one is in the picture, near
   * enough to be somebody, with no water between; nobody is surfed through;
   * and there are never more drawn than the three figures there always were.
   *
   * AND THE SURFER THEY WATCH DOES NOT STAND THERE LIKE A SIGN. Off a turn the
   * arms were out in every picture. So of all the pictures of a ride that are
   * no turn and no barrel, no one way to hold both hands has half.
   */
  let rides = 0;
  let met = 0;
  let through = 0;
  let most = 0;
  const alone = [];
  const ways = new Map();
  let easy = 0;
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    for (let k = 0; k < 3; k += 1) {
      const good = new SurfBot([0.7, 0.9, 0.5][k], k + 1);
      let saw = 0;
      let rode = 0;
      drawn(B, k, (m, t) => good.think(m, SURF_STEP, t), (e, s, cam, m, t, G) => {
        const P = G.people;
        P.alone(false);
        P.with([1, 2, 3]);
        rode += m.state === 'ride' ? 1 : 0;
        let up = 0;
        for (let i = 0; i < 3; i += 1) {
          const q = P.mate(i);
          if (!q.on) continue;
          up += 1;
          const by = Math.hypot(q.x - P.self.x, q.y - P.self.y, q.z - P.self.z);
          through += m.state === 'ride' && q.duck < 0.6 && by < 2 ? 1 : 0;
          const c = [q.x, q.y + 0.8, q.z];
          const d = c.map((v, j) => v - cam[j]);
          const f = [cam[3] - cam[0], cam[4] - cam[1], cam[5] - cam[2]];
          const flat = Math.hypot(f[0], f[2]);
          const on = (d[0] * f[0] + d[2] * f[2]) / flat;
          const over = Math.abs(d[2] * f[0] - d[0] * f[2]) / flat / on / Math.tan((G.fov * Math.PI) / 360) / 1.78;
          if (m.state === 'ride' && q.duck < 0.3 && on > 0 && on < 45 && over < 0.92 && Math.abs(high(cam, G.fov, ...c)) < 0.9) {
            let clear = true;
            for (let j = 1; j < 11 && clear; j += 1) {
              clear = !B.depth(cam[0] + (d[0] * j) / 12, cam[1] + (d[1] * j) / 12, cam[2] + (d[2] * j) / 12, t).wet;
            }
            saw += clear ? 1 : 0;
          }
        }
        most = Math.max(most, up);
        if (m.state === 'ride' && !m.tube && Math.abs(m.lean) < 0.25 && m.ride > 1.5) {
          const { v } = s;
          const key = [0, 1, 3, 4].map((j) => Math.round(v[HAND + j] / 0.4)).join();
          ways.set(key, (ways.get(key) || 0) + 1);
          easy += 1;
        }
        return false;
      });
      if (rode < 360) continue;
      rides += 1;
      met += saw > 30 ? 1 : 0;
      if (saw <= 30) alone.push(`${id} ${k + 1}: ${saw}`);
    }
  }
  const usual = Math.max(...ways.values());
  check('the other three are met out in the water, on nearly every ride', rides > 15 && met > 0.8 * rides, `${met} of ${rides}${alone.length ? `, not ${alone.join(', ')}` : ''}`);
  check('nobody is surfed through, and they are no more than there were', through === 0 && most <= 3, `${through} pictures, ${most} at once`);
  check('and off a turn there is no one way to stand', easy > 2000 && usual < 0.5 * easy, `${ways.size} ways in ${easy} pictures, the usual one ${((100 * usual) / easy).toFixed(0)} in a hundred`);

  /*
   * THE DOLPHINS, once a heat, at every spot: seen for a good second, never in
   * the surfer's way, and never in one picture with whoever sits out there,
   * whose turn they have: that is why they cost a frame nothing it had not
   * been asked for before.
   */
  const pods = [];
  let crowd = 0;
  let nearest = 99;
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    const good = new SurfBot(0.7, 2);
    let saw = 0;
    let asked = false;
    drawn(B, 1, (m, t) => good.think(m, SURF_STEP, t), (e, s, cam, m, t, G) => {
      const P = G.people;
      if (!asked) {
        asked = true;
        P.alone(false);
        P.with([1, 2, 3], true);
      }
      const { many } = P.pod;
      if (!many) return false;
      crowd += [0, 1, 2].some((i) => P.mate(i).on) ? 1 : 0;
      let any = false;
      for (let i = 0; i < many; i += 1) {
        const c = P.pod.seen[i];
        nearest = Math.min(nearest, m.state === 'ride' ? Math.hypot(c[0] - P.self.x, c[1] - P.self.y, c[2] - P.self.z) : 99);
        const d = c.map((v, j) => v - cam[j]);
        const f = [cam[3] - cam[0], cam[4] - cam[1], cam[5] - cam[2]];
        const flat = Math.hypot(f[0], f[2]);
        const on = (d[0] * f[0] + d[2] * f[2]) / flat;
        const over = Math.abs(d[2] * f[0] - d[0] * f[2]) / flat / on / Math.tan((G.fov * Math.PI) / 360) / 1.78;
        any = any || (on > 0 && over < 0.95 && Math.abs(high(cam, G.fov, ...c)) < 0.95 && !B.depth(...cam.slice(0, 3).map((q, j) => q + d[j] * 0.8), t).wet);
      }
      saw += any ? 1 : 0;
      return false;
    });
    pods.push(`${id} ${saw}`);
  }
  check('dolphins come once a heat at every spot, and are seen', pods.every((q) => Number(q.split(' ')[1]) > 60), pods.join(', '));
  check('never with anybody else out there, and never in the way', crowd === 0 && nearest > 3.5, `${crowd} pictures of both, ${nearest.toFixed(1)} m at the nearest`);

  /*
   * WHAT A BARREL WAS IS LEFT UP. The end of the line has a word of its own, and
   * it went over "Deep barrel!" a moment after it was said, which is the one line
   * of the wave a player would have liked to read.
   */
  {
    const G = Object.assign(Object.create(Surf.prototype), {});
    G.say('Deep barrel!', 1300, '3.1 s');
    G.gain = '';
    const kept = G.given;
    G.say('One more!', 1300);
    check('and words with a prize to them are known for it after the prize is written up', kept === true && G.given === false, `${kept}, ${G.given}`);
  }

  /*
   * AND A RIVAL WHO GOES BY IS SHOWN DOING IT, on that wave and not on the best
   * they had: the table said it, and what was played was somebody else's.
   */
  {
    const with_ = (marks, all) => Object.assign(Object.create(Surf.prototype), {
      marks, shared: false, rivals: all.map(([m, seen = false]) => ({ marks: m, seen, rides: m.map(() => ({ made: true })) })),
    });
    /* three waves in: the first of them had the best wave, the second passes */
    const G = with_([5, 5, 1], [[[9, 0.2, 0.2]], [[4, 5, 7]], [[1, 1, 1]]]);
    const a = G.nextRival();
    G.rivals[1].seen = 2;
    const b = G.nextRival();
    const H = with_([5, 5, 6], [[[9, 0.2, 0.2]], [[4, 5, 5.5]], [[1, 1, 1]]]).nextRival();
    /* and seen before, for another wave, is no reason not to be shown this one */
    const S = with_([5, 5, 1], [[[9, 0.2, 0.2]], [[4, 5, 7], 0], [[1, 1, 1]]]).nextRival();
    check('and a rival who goes past you is the one shown, on the wave that did it', a.who === G.rivals[1] && a.on === 2 && b.who === G.rivals[0] && b.on === 0 && H.on === 0 && S.on === 2, `wave ${a.on + 1}, then ${b.on + 1}, and ${H.on + 1} when nobody did`);
  }

  /*
   * THE WHALE, on the rope for the last wave of every other heat: over the
   * shoulder of the wave behind the ski, where the lens is, at every spot, for
   * a good second and with nobody sat out there while it is up. And what a
   * barrel blows out after whoever has been in one, round them and on ahead,
   * and none of it between them and the lens. This is Low, three lines a go.
   */
  const whales = [];
  let beside2 = 0;
  let close = 99;
  const spat = [];
  let faced = 0;
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    const good = new SurfBot(0.95, 5, STYLES[1], 0.7);
    let saw = 0;
    let asked = false;
    let blown = 0;
    let late = 0;
    let tube = 0;
    let out = -9;
    drawn(B, 1, (m, t) => good.think(m, SURF_STEP, t), (e, s, cam, m, t, G) => {
      const P = G.people;
      if (!asked) {
        asked = true;
        P.alone(false);
        P.with([1, 2, 3], false, true);
        G.at.spray = {
          mark() {}, throws() {}, along() {},
          put(at, x, y, z, vx, vy, vz, size, life, kind) {
            if (kind !== 2) return;
            blown += 1;
            late += m.tube > 0 || (out > 0 && at - out > 0.7) ? 1 : 0;
            /* how far off the line from the lens to them it is */
            const S = P.self;
            const to = [S.x - G.cam[0], S.y + 0.9 - G.cam[1], S.z - G.cam[2]];
            const of = [x - G.cam[0], y - G.cam[1], z - G.cam[2]];
            const l = Math.hypot(...to);
            const on = to.reduce((q, v, j) => q + v * of[j], 0) / l;
            faced += on > 0 && on < l && Math.hypot(...of.map((v, j) => v - (to[j] / l) * on)) < 0.45 ? 1 : 0;
          },
        };
      }
      if (tube > 1.1 && !m.tube && m.state === 'ride') out = t;
      tube = m.tube;
      if (P.whale.out) {
        beside2 += [0, 1, 2].some((i) => P.mate(i).on) ? 1 : 0;
        const c = P.whale.seen;
        close = Math.min(close, Math.hypot(c[0] - P.self.x, c[2] - P.self.z));
        const d = c.map((v, j) => v - cam[j]);
        const f = [cam[3] - cam[0], cam[4] - cam[1], cam[5] - cam[2]];
        const flat = Math.hypot(f[0], f[2]);
        const on = (d[0] * f[0] + d[2] * f[2]) / flat;
        const over = Math.abs(d[2] * f[0] - d[0] * f[2]) / flat / on / Math.tan((G.fov * Math.PI) / 360) / 1.78;
        saw += on > 0 && over < 0.92 && c[1] > B.depth(c[0], 60, c[2], t).under ? 1 : 0;
      }
      return false;
    }, 'chase', 0.2);
    whales.push(`${id} ${saw}`);
    if (out > 0) spat.push([id, blown, late]);
  }
  check('a whale is seen over the shoulder from the rope, at every spot', whales.every((q) => Number(q.split(' ')[1]) > 60) && !beside2 && close > 35, `${whales.join(', ')}, ${close.toFixed(0)} m at the nearest`);
  check('and a barrel spits, once they are out of it, and never in the way of them', spat.length > 5 && spat.every(([, n, l]) => n >= 12 && !l) && faced < 0.06 * spat.reduce((q, [, n]) => q + n, 0), `${spat.map(([id, n, l]) => `${id} ${n}${l ? ` (${l} of them early or late)` : ''}`).join(', ')}, ${faced} in the way`);

  /*
   * A CAMERA IS SEEN. A quad that has kept beside a surfer for a second is
   * waved at, once a wave, and one that is thirty metres off is not. And what
   * happens to them in the picture is on film: the wave of a hand, a fall, and
   * a ride that is over is not a shot that was lost.
   */
  const waved = [];
  let twice = 0;
  let shouted = 0;
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    let n = 0;
    for (const off of id === 'surf' ? [6, 30] : [6]) {
      let t = 3 * B.period;
      const E = { x: 0, y: 0, z: 0 };
      const people = buildSurfers({ brk: B, spray: null, now: () => t, eye: () => E }, true);
      people.self.on = false;
      people.learn();
      const was = new Map();
      for (let i = 0; i < 60 * 40; i += 1, t += 1 / 60) {
        const one = people.all.find((f, j) => j < people.SELF && f.on && f.state === 1);
        if (one) {
          E.x = one.x + off;
          E.y = one.y + 2;
          E.z = one.z;
        }
        people.frame(t);
        people.all.forEach((f, j) => {
          const up = j < people.SELF && f.hail > 0 && was.get(j) !== f.k;
          if (up) {
            was.set(j, f.k);
            if (off === 6) n += 1;
            else shouted += 1;
          }
          twice += j >= people.SELF && f && f.hail > 0 ? 1 : 0;
        });
      }
    }
    waved.push(`${id} ${n}`);
  }
  check('a surfer waves at a quad beside them, at every spot, and at none that is not', waved.every((q) => Number(q.split(' ')[1]) > 0) && !shouted && !twice, `${waved.join(', ')}, ${shouted} from thirty metres`);
  {
    const { FELL_POINTS, FILM_EVERY, Film, HAIL_POINTS } = await import('../src/game/film.js');
    const shoot = (does, away, sees = null) => {
      const f = new Film();
      f.setSight(sees);
      f.setLens(1, 1.78);
      f.setCars([{ slot: 0, group: 0, height: 1.6, label: 'Tama' }]);
      f.setGroups([{ name: 'Tama', size: 1 }]);
      const cam = { x: -6, y: 1, z: 0, fx: away ? -1 : 1, fy: 0, fz: 0, ux: 0, uy: 1, uz: 0, rx: 0, ry: 0, rz: away ? -1 : 1, p: 0, q: 0, r: 0 };
      const got = [];
      for (let ms = 0; ms <= 9000; ms += FILM_EVERY) {
        const p = { on: true, x: 0, y: 0, z: 0, hx: 1, hz: 0, slip: 0, fell: false, hail: false };
        does(p, ms);
        f.step(ms, cam, [p], false);
        got.push(...(f.drainEvents() || []).filter((e) => e.type !== 'action'));
      }
      return { got, score: f.score };
    };
    const plain = shoot(() => {});
    const fall = (p, ms) => { p.fell = ms > 4000 && ms < 6000; };
    const wave = (p, ms) => { p.hail = ms > 4000 && ms < 5500; };
    const fell = shoot(fall);
    const hail = shoot(wave);
    const missed = shoot((p, ms) => { fall(p, ms); wave(p, ms); }, true);
    const gone = shoot((p, ms) => { p.on = ms < 5000; });
    const only = (q, type) => q.got.length === 1 && q.got[0].type === type;
    check('a fall and a wave of the hand are caught on film, once, by whoever has them in the picture', only(fell, 'fell') && only(hail, 'hail') && hail.got[0].name === 'Tama' && Math.abs(fell.score - plain.score - FELL_POINTS) < 1 && Math.abs(hail.score - plain.score - HAIL_POINTS) < 1 && !missed.got.length && !missed.score, `${(fell.score - plain.score).toFixed(0)} and ${(hail.score - plain.score).toFixed(0)} points`);
    const wall = shoot((p, ms) => { fall(p, ms); wave(p, ms); }, false, () => false);
    check('and nothing is filmed of somebody with the wave in the way', !wall.got.length && wall.score === 0);
    /* A LIP IN THE WAY IS A WALL, and an open shoulder is not: a quad outside a
     * barrel made four hundred points of paint (2026-12-25). */
    {
      const { sees } = await import('../src/maps/surf/wave.js');
      const { takeAt, takeSteps } = await import('../src/maps/surf/takes.js');
      let open = 0;
      let openOf = 0;
      let shut = 0;
      let shutOf = 0;
      for (const id of ['surf', ...Object.keys(SPOTS)]) {
        const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
        const T = [];
        for (const step of takeSteps(B, T, [0, 1, 2, 3, 4, 5])) void step;
        const q = {};
        for (let k = 0; k < 6; k += 1) {
          for (let s = 0; s < 22; s += 0.25) {
            const at = k * B.period + T[k].go + s;
            takeAt(T[k], B, k, at, q);
            if (!q.on || q.state === 3 || q.state === 4) continue;
            const by = { x: q.x + 6, y: q.y + 2, z: q.z + 6 * B.dir };
            openOf += 1;
            open += sees(B, by, q, at) ? 1 : 0;
            const over = { x: q.x - 9, y: q.y + 8, z: q.z };
            if (q.tube && !B.depth(over.x, over.y, over.z, at).wet) {
              shutOf += 1;
              shut += sees(B, over, q, at) ? 1 : 0;
            }
          }
        }
      }
      check('a lens sees them from the shoulder, and not through the roof of a barrel', open > 0.98 * openOf && shutOf > 300 && shut < 0.02 * shutOf, `${open} of ${openOf} from beside them, ${shut} of ${shutOf} through the roof`);
    }
    check('and a ride that is over is not a shot that was lost', only(gone, 'lost') && gone.got[0].over === true);
  }

  /* AND FROM ON THE BOARD, where the picture is a head and heads go round only
   * so fast: a board coming down tail first turned the lot about in one, and so
   * did a nose that went straight up a wall. */
  let round = 0;
  let from = '';
  let under = 0;
  let looks = 0;
  /* and in a barrel, how many pictures there are of them with their own head in
   * the wall of it, which goes on round over them */
  let inside = 0;
  let roofed = 0;
  const head = [0, 0, 0];
  for (const id of ['surf', ...Object.keys(SPOTS)]) {
    const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
    for (let k = 0; k < 6; k += 1) {
      const good = new SurfBot([0.7, 0.55, 0.95, 0.8, 0.6, 0.9][k], k + 1);
      const poor = person('keys', 'manual');
      const hands = k % 2 ? (m, t) => (m.state === 'tow' ? (m.ph > -1.9 ? LET_GO : ROPE) : poor(m, t)) : (m, t) => good.think(m, SURF_STEP, t);
      let a = null;
      drawn(B, k, hands, (e, s, cam, m, t, G) => {
        const { x, y, z, w } = G.quat;
        const by = a && G.useQuat ? 2 * Math.acos(Math.min(1, Math.abs(a[0] * x + a[1] * y + a[2] * z + a[3] * w))) * (180 / Math.PI) : 0;
        if (by > round) {
          round = by;
          from = `${id}, wave ${k + 1}, ${m.ride.toFixed(1)} s in`;
        }
        a = G.useQuat ? [x, y, z, w] : null;
        if (G.useQuat && m.state === 'ride') {
          looks += 1;
          under += B.depth(cam[0], cam[1], cam[2], t).wet ? 1 : 0;
        }
        const S = G.people.self;
        if (S.tube && m.state === 'ride') {
          G.people.eyes(head);
          inside += 1;
          roofed += B.depth(S.x + head[0], S.y + head[1], S.z + head[2], t).wet ? 1 : 0;
        }
        return m.state === 'down' || m.state === 'out';
      }, 'board');
    }
  }
  check('and from on the board the picture goes round no faster than a head does', round > 1 && round < 12, `${round.toFixed(1)} degrees in a picture at the most, at ${from}`);
  check('and whoever is in a barrel has their head in it and not in its roof', inside > 1000 && roofed < 0.01 * inside, `in the water in ${roofed} of ${inside} pictures`);
  check('nor are their eyes in the wall they lean on', looks > 5000 && under < 0.01 * looks, `${under} of ${looks} pictures`);

  /*
   * FROM A STICK TO A PICTURE. The body is asked first and shows it first, and
   * in the order anybody turns in: the eyes and the shoulders go, the hips come
   * after them, and the board last of all. So each is timed from the stick to
   * half of what it has gone in a quarter of a second, against the same ride
   * with nobody asking. A board that would not have it, or was going that way
   * already, is not a turn and is not counted; and a picture is as near as a
   * picture can say.
   */
  const { HIPS, LOOK, TURN } = await import('../src/maps/surf/body.js');
  const LONG = 16;
  let n = 0;
  let turns = 0;
  let first = 0;
  let led = 0;
  const went = [0, 0];
  const half = [[], [], [], []];
  for (const size of ['heavy', 'giant']) {
    const B = makeBreak(size);
    for (const k of [0, 2, 4]) {
      for (const from of [1.5, 2.5, 3.5]) {
        const [none, left, right] = [0, -1, 1].map((steer) => {
          const bot = new SurfBot(0.9, 3);
          const out = [];
          drawn(B, k, (m, t) => {
            const own = bot.think(m, SURF_STEP, t);
            return m.state === 'ride' && m.ride > from ? { steer, drive: 0, stall: 0, pop: false } : own;
          }, (e, s, cam, m) => {
            if (m.ride > from) {
              out.push({ e: e.slice(0, 7), eyes: Math.atan2(s.v[LOOK + 2], s.v[LOOK]), shoulders: s.v[TURN], hips: s.v[HIPS] });
            }
            return out.length >= LONG;
          });
          return out;
        });
        for (const l of [left, right]) {
          if (l.length < LONG || none.length < LONG) continue;
          n += 1;
          const by = (f) => [...['eyes', 'shoulders', 'hips'].map((p) => Math.abs(l[f][p] - none[f][p]) * (180 / Math.PI)), turned(none[f].e, l[f].e, 4)];
          went[0] += by(2)[1];
          went[1] += by(5)[3];
          const all = by(LONG - 1);
          const at50 = all.map((v, i) => none.findIndex((q, f) => by(f)[i] >= v / 2));
          if (all[3] >= 15) {
            turns += 1;
            at50.forEach((f, i) => half[i].push(f));
            first += at50[1] <= at50[2] && at50[1] <= at50[3] ? 1 : 0;
            led += at50[1] <= at50[2] && at50[2] <= at50[3] + 1 ? 1 : 0;
          }
        }
      }
    }
  }
  check('and a stick is seen in it at once: in the shoulders in a twentieth of a second, and in the board in a tenth', n > 20 && went[0] / n > 4 && went[1] / n > 8.5, `${(went[0] / n).toFixed(0)} degrees of shoulder, and ${(went[1] / n).toFixed(0)} of deck`);
  const ms = half.map((l) => l.reduce((a, v) => a + v, 0) / l.length / 0.06);
  check('the shoulders lead a turn, with the hips after them and the board last', turns > 20 && first > 0.9 * turns && led > 0.8 * turns && ms[0] < ms[1] && ms[1] < ms[2] && ms[2] < ms[3], `${first} of ${turns} led by them, ${led} in order, at ${ms.map((v) => v.toFixed(0)).join(', ')} ms: eyes, shoulders, hips, board`);

  /*
   * NOR ARE THEIR ARMS CROSSED (Mat, 2026-12-26: "in surfing the surfers arms
   * are crossed up when carving"). Each arm and each leg was joined on at the
   * other one's shoulder and hip. So: the front of each is the one nearer the
   * way they lead with, in every picture of whole rides at every spot, each way
   * and from one rail to the other; no hand is over the middle of the chest,
   * and no forearm near the other arm or in the body.
   */
  {
    const { FORES, FW, HANDS, PELVIS, RIBS, THIGHS, UPPERS } = await import('../src/maps/surf/body.js');
    const apart = (a, b, c, d) => {
      let most = 9;
      for (let i = 0; i <= 8; i += 1) {
        for (let j = 0; j <= 8; j += 1) {
          most = Math.min(most, Math.hypot(...[0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * i) / 8 - c[k] - ((d[k] - c[k]) * j) / 8)));
        }
      }
      return most;
    };
    let seen = 0;
    let carved = 0;
    let swapped = 0;
    let across = 9;
    let touch = 0;
    let wide = 9;
    let body = 9;
    let worst = '';
    const ways = [0, 0];
    for (const id of ['surf', ...Object.keys(SPOTS)]) {
      const B = makeBreak('heavy', id === 'surf' ? RYUJIN : SPOTS[id]);
      for (const [how, rate] of [['a bot', 0], ['rail to rail', 0.9], ['rail to rail', 2.2]]) {
        const bot = new SurfBot(0.9, 5, STYLES[1], 0.7);
        drawn(B, 1, (m, t) => {
          const own = bot.think(m, SURF_STEP, t);
          return rate && m.state === 'ride' && m.ride > 2 ? { ...own, steer: Math.floor(m.ride / rate) % 2 ? 1 : -1, pop: false } : own;
        }, (e, s, cam, m) => {
          if (m.state !== 'ride' && m.state !== 'air') return m.state === 'down' || m.state === 'out';
          const F = s.F;
          const at = (i) => [F[i * FW], F[i * FW + 1], F[i * FW + 2]];
          /* how far out to its own side of the chest a thing is: the front one's
           * is the left */
          const out = (p, i, r) => (i ? 1 : -1) * [0, 1, 2].reduce((n, k) => n + (p[k] - F[r * FW + k]) * F[r * FW + 3 + k], 0);
          const [w, el, sh, th] = [HANDS, FORES, UPPERS, THIGHS].map((b) => [at(b), at(b + 1)]);
          seen += 1;
          swapped += [0, 1].some((i) => out(sh[i], i, RIBS) < 0.1 || out(th[i], i, PELVIS) < 0.05) ? 1 : 0;
          const hand = Math.min(out(w[0], 0, RIBS), out(w[1], 1, RIBS));
          const arms = Math.min(apart(el[0], w[0], el[1], w[1]), apart(sh[0], el[0], el[1], w[1]), apart(el[0], w[0], sh[1], el[1]));
          across = Math.min(across, hand);
          /* (an arm is a hand's breadth through) */
          touch += arms < 0.1 ? 1 : 0;
          const hips = at(PELVIS);
          const chest = at(RIBS);
          for (const i of [0, 1]) {
            const half = [0, 1, 2].map((k) => (el[i][k] + w[i][k]) / 2);
            body = Math.min(body, apart(half, w[i], hips, chest));
          }
          if (Math.abs(m.lean) > 0.5 && !(m.tube > 0)) {
            carved += 1;
            ways[m.lean > 0 ? 1 : 0] += 1;
            if (arms < wide) {
              wide = arms;
              worst = `${id}, ${how}`;
            }
          }
          return false;
        }, 'chase', 0.1);
      }
    }
    check('each arm and leg of a surfer is on its own side of them', seen > 10000 && !swapped, `${swapped} of ${seen} pictures`);
    /* (they may pass by each other for a blink, as the shoulders are thrown right
     * round from one rail to the other) */
    check('no hand is past the middle of the chest, and no arm on the other or in the body', across > -0.03 && touch < 0.001 * seen && body > 0.08, `${across.toFixed(2)} m to its own side and ${body.toFixed(2)} m from the back at the least, the arms on each other in ${touch} of ${seen} pictures`);
    check('and in a carve, either way and from rail to rail, they are held open', Math.min(ways[0], ways[1]) > 1000 && wide > 0.2, `${wide.toFixed(2)} m from arm to arm at the least (${worst}), in ${ways[0]} and ${ways[1]} pictures`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
