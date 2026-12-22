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

import {
  makeBreak, SIZES, PERIOD, SET, Z_IN, Z_OUT, X_IN, C_FACE, C_WALL, C_ROOF, C_TIP,
} from '../src/maps/surf/wave.js';
import { toWire, unwire } from '../src/maps/surf/wire.js';
import {
  SurfModel, SURF_STEP, TOW_FROM, keyHand,
} from '../src/game/surfmodel.js';
import { SurfBot } from '../src/game/surfbot.js';
import { WaveCard, heatOf } from '../src/game/surfjudge.js';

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
    seen.push([t, m.high, m.ph, Math.atan2(m.fx * m.S.tx + m.fy * m.S.ty, m.fz), m.rel]);
    while (seen.length > 1 && seen[1][0] <= t - (stick ? 0.2 : 0.25)) seen.shift();
    if (t < next) return keys;
    next = t + (stick ? 0.03 : 0.12);
    const [, high, ph, tip, rel] = seen[0];
    keys = { steer: 0, drive: 0, stall: 0, pop: false };
    if (m.state === 'air') return keys;
    if (high < 0.3) up = true;
    if (high > 0.62) up = false;
    const want = kind === 'keys' ? (up ? 0.75 : -0.55) : Math.max(-1, Math.min(1, (0.4 - high) * 2 + 0.12));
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
  let bad = 0;
  for (let i = 0; i < 240 * 70 && m.state !== 'down' && m.state !== 'out'; i += 1) {
    const s = m.state === 'tow' ? (m.ph > -1.9 ? LET_GO : ROPE) : think(m, t);
    m.step(SURF_STEP, s, t);
    t += SURF_STEP;
    if (m.tube > 0) tube += SURF_STEP;
    for (const q of m.tricks) card.add(q);
    m.tricks.length = 0;
    if (!Number.isFinite(m.x + m.y + m.z + m.speed)) bad += 1;
    if (trail && i % 24 === 0) trail.push(m.x, m.y, m.z);
  }
  return {
    made: m.state === 'out', why: m.why, mark: card.mark(), tube, ride: m.ride, bad,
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
  const h = heatOf([4.2, 9.1, 6.3]);
  check('a heat is its best two', h.total === 15.4 && h.counted.join() === '1,2', JSON.stringify(h));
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
