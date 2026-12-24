/*
 * trap-selftest.js: Quad Trap's pure game (src/game/quadtrap.js) driven in
 * Node with no browser: the count in, a call and a throw, a shotgun that
 * breaks what it is aimed at and not what it is not, the pump and the
 * reload, a dodge, a whole round of aimed shots, a round in FLY with gunners,
 * and the same seed twice.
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
  QuadTrap, normaliseTrapRules, TRAP_STATE, TRAP_EVERY, COUNT_MS, QUADS, GUN, RANGE, ROUNDS, LIVES,
} from '../src/game/quadtrap.js';
import { TrapRound } from '../src/game/trapround.js';

let failed = 0;
let passed = 0;
function check(ok, what, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`  ok    ${what}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${what}${detail ? `: ${detail}` : ''}`);
  }
}

const EYE = { x: 0, y: RANGE.eye, z: 0 };
const IDLE = {
  ox: EYE.x, oy: EYE.y, oz: EYE.z, dx: 0, dy: 0, dz: 1, fire: 0, pump: 0, reload: 0,
};

function stepMs(g, ms, aim = IDLE, me = null) {
  const n = Math.round(ms / TRAP_EVERY);
  for (let i = 0; i < n; i += 1) {
    g.step(aim, me);
  }
}

function pointAt(x, y, z, fire = 0) {
  return {
    ox: EYE.x, oy: EYE.y, oz: EYE.z, dx: x - EYE.x, dy: y - EYE.y, dz: z - EYE.z, fire, pump: 0, reload: 0,
  };
}

/* Shoot the quad a barrel's worth ahead of where it is going: the way a
 * pilot leads it, found from the game's own numbers. */
function leadAim(g, q, fire) {
  const t = Math.hypot(q.x, q.y - EYE.y, q.z) / (GUN.speed * 0.45);
  return pointAt(q.x + q.vx * t, q.y + q.vy * t + 0.5 * 9.81 * t * t * 0.25, q.z + q.vz * t, fire);
}

console.log('rules');
{
  const r = normaliseTrapRules({ mode: 'bad', skill: 'x', round: 3, quads: 'nope' });
  check(r.mode === 'shoot' && r.skill === 'pilot' && r.round === 'full' && r.quads === 'mixed', 'bad rules fall back to the defaults');
  check(normaliseTrapRules({ mode: 'fly', quads: 'whoop' }).quads === 'whoop', 'a good quad kind is kept');
  check(normaliseTrapRules(null).game === 'trap', 'null rules make a trap');
}

console.log('count in and the first call');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'short' }, 7);
  check(g.state === TRAP_STATE.COUNT, 'it starts counting in');
  stepMs(g, COUNT_MS - 100);
  check(g.state === TRAP_STATE.COUNT && g.liveQuads() === 0, 'nothing is thrown during the count');
  g.step(pointAt(0, 5, 30, 1));
  stepMs(g, 200);
  check(g.shots === 0, 'the trigger does nothing in the count');
  let pulled = false;
  let launched = 0;
  for (let i = 0; i < 400; i += 1) {
    g.step(IDLE);
    for (let e = 0; e < g.eventCount; e += 1) {
      if (g.events[e].type === 'pull') {
        pulled = true;
      }
      if (g.events[e].type === 'launch') {
        launched += 1;
      }
    }
    g.drain();
  }
  check(pulled, 'the trap calls Pull');
  check(launched >= 1 && g.thrown === launched, `quads are thrown after the call (${launched})`);
}

console.log('a quad flies off and counts as missed when it gets away');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'short', quads: 'five' }, 11);
  stepMs(g, 12000);
  check(g.thrown >= 1 && g.missed >= 1, `unshot quads escape (${g.missed} of ${g.thrown})`);
  check(g.broken === 0 && g.score === 0, 'and pay nothing');
}

console.log('a shot breaks a quad it is aimed at');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'short', quads: 'cine', skill: 'rookie' }, 3);
  stepMs(g, COUNT_MS + 200);
  let q = null;
  for (let i = 0; i < 600 && !q; i += 1) {
    g.step(IDLE);
    q = g.quads.find((c) => c.live && !c.down) || null;
  }
  check(Boolean(q), 'a cinewhoop comes out');
  stepMs(g, 900);
  check(q.live && !q.down, 'it is still flying a second on');
  /* Sit the quad where a shot can reach: pin it, aim straight at it. */
  q.x = 0;
  q.y = 8;
  q.z = 30;
  q.vx = 0;
  q.vy = 0;
  q.vz = 0;
  q.hx = 0;
  q.hz = 0;
  q.jwx = 0;
  q.jwz = 0;
  q.wobbleAt = 1e9;
  const aim = pointAt(0, 8, 30, 1);
  let broke = 0;
  for (let n = 0; n < 4 && !broke; n += 1) {
    stepMs(g, 500, pointAt(0, 8, 30, 0));
    q.x = 0; q.y = 8; q.z = 30; q.vx = 0; q.vy = 0; q.vz = 0; q.wobbleAt = 1e9;
    g.step(aim);
    g.step(pointAt(0, 8, 30, 0));
    stepMs(g, 200, pointAt(0, 8, 30, 0), null);
    broke = g.broken;
  }
  check(g.shots >= 1, 'the shot was fired');
  check(g.broken === 1 && q.down, 'a cinewhoop dead ahead at 30 m is broken');
  check(g.score >= QUADS.cine.pts, `and pays (${g.score})`);
  check(g.pelletsHit >= QUADS.cine.hp, `with at least its hp in pellets (${g.pelletsHit})`);
}

console.log('a shot at empty sky breaks nothing, and a long shot falls short');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'short', quads: 'five' }, 5);
  stepMs(g, COUNT_MS + 100);
  let q = null;
  for (let i = 0; i < 600 && !q; i += 1) {
    g.step(IDLE);
    q = g.quads.find((c) => c.live && !c.down) || null;
  }
  /* A quad a long way off, shot at straight. */
  q.x = 0; q.y = 10; q.z = 140; q.vx = 0; q.vy = 0; q.vz = 0; q.hx = 0; q.hz = 0; q.wobbleAt = 1e9;
  g.step(pointAt(0, 10, 140, 1));
  stepMs(g, 900, pointAt(0, 10, 140, 0));
  check(g.broken === 0, 'a quad 140 m out is beyond a shotgun');
  const g2 = new QuadTrap({ mode: 'shoot', round: 'short' }, 6);
  stepMs(g2, COUNT_MS + 50);
  g2.step(pointAt(0, 30, 10, 1));
  stepMs(g2, 700, pointAt(0, 30, 10, 0));
  check(g2.broken === 0 && g2.shots === 1, 'a shot into the sky counts as a shot and nothing else');
  check(g2.pellets.alive.every((a) => a === 0), 'every pellet is gone within its life');
}

console.log('the pump and the reload');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'full' }, 9);
  stepMs(g, COUNT_MS + 50);
  let shots = 0;
  for (let i = 0; i < GUN.tube; i += 1) {
    g.step(pointAt(0, 30, 10, 1));
    g.step(pointAt(0, 30, 10, 0));
    stepMs(g, GUN.cycleMs + 20, pointAt(0, 30, 10, 0));
    shots = g.shots;
  }
  check(shots === GUN.tube && g.tube === 0, `six presses fire six shells (${shots})`);
  g.step(pointAt(0, 30, 10, 1));
  check(g.shots === GUN.tube && g.reloadAt >= 0, 'the empty gun clicks and starts to reload');
  g.step(pointAt(0, 30, 10, 0));
  stepMs(g, GUN.reloadMs + 50, pointAt(0, 30, 10, 0));
  check(g.tube === GUN.tube, 'and is full again when the shells are in');
  /* A held trigger is one shell. */
  const n0 = g.shots;
  stepMs(g, 1500, pointAt(0, 30, 10, 1));
  check(g.shots === n0 + 1, 'a held trigger fires once, not a stream');
  /* Reloading early. */
  g.step(pointAt(0, 30, 10, 0));
  stepMs(g, 500, pointAt(0, 30, 10, 0));
  const a = pointAt(0, 30, 10, 0);
  a.reload = 1;
  g.step(a);
  a.reload = 0;
  stepMs(g, GUN.reloadMs + 50, a);
  check(g.tube === GUN.tube, 'a reload press tops it up');
}

console.log('a freestyle quad flinches');
{
  let dodged = 0;
  let tries = 0;
  for (let s = 1; s <= 12; s += 1) {
    const g = new QuadTrap({ mode: 'shoot', round: 'short', quads: 'free', skill: 'ace' }, s);
    stepMs(g, COUNT_MS + 100);
    let q = null;
    for (let i = 0; i < 600 && !q; i += 1) {
      g.step(IDLE);
      q = g.quads.find((c) => c.live && !c.down) || null;
    }
    if (!q) {
      continue;
    }
    stepMs(g, 1400);
    const aim = pointAt(q.x, q.y, q.z, 1);
    g.step(aim);
    tries += 1;
    if (q.jinkAt >= 0) {
      dodged += 1;
    }
  }
  check(tries >= 8, `twelve freestyle quads were thrown (${tries})`);
  check(dodged >= 4 && dodged < tries + 1, `a barrel on a freestyle quad often makes it jink (${dodged} of ${tries})`);
  const g = new QuadTrap({ mode: 'shoot', round: 'short', quads: 'five' }, 1);
  stepMs(g, COUNT_MS + 100);
  let q = null;
  for (let i = 0; i < 600 && !q; i += 1) {
    g.step(IDLE);
    q = g.quads.find((c) => c.live && !c.down) || null;
  }
  stepMs(g, 1400);
  g.step(pointAt(q.x, q.y, q.z, 1));
  check(q.jinkAt < 0, 'a five inch has no dodge in it');
}

console.log('a whole round with a gunner who leads their shots');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'short', skill: 'rookie' }, 21);
  let guard = 0;
  while (g.state !== TRAP_STATE.OVER && guard < 200000) {
    guard += 1;
    const q = g.quads.find((c) => c.live && !c.down && c.y > 3);
    if (q && g.state === TRAP_STATE.RUN) {
      /* Fire when it is within 55 m and rising or level, in a press. */
      const near = Math.hypot(q.x, q.z) < 55 && g.now - q.born > 700;
      g.step(leadAim(g, q, near && (g.now % 700 < 10) ? 1 : 0));
    } else {
      g.step(IDLE);
    }
  }
  check(g.state === TRAP_STATE.OVER, `the round ends by itself (${(g.now / 1000).toFixed(0)} s)`);
  check(g.thrown >= ROUNDS.short.calls, `every call threw at least one (${g.thrown} thrown)`);
  check(g.broken > 0 && g.broken <= g.thrown, `a leading shooter breaks some (${g.broken} of ${g.thrown})`);
  check(g.broken + g.missed === g.thrown, 'every quad is broken or got away');
  check('SABCD'.includes(g.grade), `it grades (${g.grade})`);
  check(g.accuracy() >= 0 && g.accuracy() <= 1, 'accuracy is a share');
  const shape = [];
  for (let i = 0; i < g.thrown; i += 1) { shape.push(i); }
  check(g.bestStreak >= 0 && g.bestStreak <= g.broken, 'the best streak is within the breaks');
}

console.log('pairs and trios come later in a round');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'full' }, 4);
  const sizes = [];
  let guard = 0;
  while (g.state !== TRAP_STATE.OVER && guard < 400000) {
    guard += 1;
    g.step(IDLE);
    for (let e = 0; e < g.eventCount; e += 1) {
      if (g.events[e].type === 'pull') {
        sizes.push(g.events[e].n);
      }
    }
    g.drain();
  }
  check(sizes.length === ROUNDS.full.calls, `a full round is ${ROUNDS.full.calls} calls (${sizes.length})`);
  check(sizes.slice(0, 7).every((n) => n === 1), 'it opens on singles');
  check(sizes.some((n) => n === 2) && sizes.some((n) => n === 3), 'pairs and trios come');
  check(sizes.slice(-7).some((n) => n >= 2), 'and the end is not all singles');
}

console.log('a double pays more');
{
  const g = new QuadTrap({ mode: 'shoot', round: 'full' }, 2);
  stepMs(g, COUNT_MS + 50);
  const a = g.quads[0];
  const b = g.quads[1];
  for (const q of [a, b]) {
    q.live = true; q.down = false; q.kind = 'whoop'; q.hp = 1; q.call = 5; q.x = 0; q.y = 8; q.z = 20; q.born = g.now;
  }
  g.breakQuad(0);
  const first = g.score;
  g.breakQuad(1);
  const second = g.score - first;
  check(second > first, `the second of a pair pays more than the first (${first} then ${second})`);
  check(g.doubles === 1, 'and is counted as a double');
}

console.log('FLY: the gunners shoot at you');
{
  const g = new QuadTrap({ mode: 'fly', round: 'short', skill: 'ace' }, 8);
  const me = {
    x: 0, y: 3, z: 12, vx: 0, vy: 0, vz: 0,
  };
  stepMs(g, COUNT_MS + 100, IDLE, me);
  check(g.state === TRAP_STATE.RUN && g.me.alive, 'the round runs and the pilot is in it');
  /* Hover in front of the line, in plain sight: they should pop it. */
  let pops = 0;
  for (let i = 0; i < 4000 && g.state !== TRAP_STATE.OVER; i += 1) {
    g.step(IDLE, me);
    if (!g.me.alive) {
      pops += 1;
      break;
    }
  }
  check(pops === 1 || g.lives < LIVES, `a quad that hangs in the open is popped (${g.lives} lives left)`);
  /* Flying away fast is worth points. */
  const g2 = new QuadTrap({ mode: 'fly', round: 'short', skill: 'rookie' }, 8);
  const m2 = {
    x: 0, y: 8, z: 24, vx: 0, vy: 0, vz: 30,
  };
  stepMs(g2, COUNT_MS + 2500, IDLE, m2);
  for (let i = 0; i < 500; i += 1) {
    m2.z += 30 * (TRAP_EVERY / 1000);
    g2.step(IDLE, m2);
  }
  check(g2.score > 500, `progress down the range pays (${g2.score})`);
  check(g2.laps >= 1, `crossing the finish line is a lap (${g2.laps})`);
  /* Running out of lives ends it. */
  const g3 = new QuadTrap({ mode: 'fly', round: 'full', skill: 'ace' }, 13);
  const m3 = {
    x: 0, y: 3, z: 12, vx: 0, vy: 0, vz: 0,
  };
  let guard = 0;
  while (g3.state !== TRAP_STATE.OVER && guard < 60000) {
    guard += 1;
    g3.step(IDLE, m3);
  }
  check(g3.state === TRAP_STATE.OVER && g3.lives <= 0, `three pops end the round (${g3.lives} lives, ${(g3.now / 1000).toFixed(0)} s)`);
  check(g3.popped === LIVES, `and it counts them (${g3.popped})`);
}

console.log('the game can be won: a pilot who knows where it is going');
{
  /* The time a pellet takes to cover d metres through the air's drag, and
   * where a quad will be by then: what a good shooter does by eye. */
  const flight = (d) => -Math.log(Math.max(1e-6, 1 - (GUN.drag * d) / GUN.speed)) / GUN.drag;
  const oracle = (q, fire) => {
    let t = flight(Math.hypot(q.x, q.y - EYE.y, q.z));
    for (let i = 0; i < 3; i += 1) {
      t = flight(Math.hypot(q.x + q.vx * t, q.y + q.vy * t - EYE.y, q.z + q.vz * t));
    }
    return pointAt(q.x + q.vx * t, q.y + q.vy * t + 0.5 * 9.81 * t * t, q.z + q.vz * t, fire);
  };
  let broke = 0;
  let thrown = 0;
  for (const kind of ['five', 'cine', 'whoop']) {
    const g = new QuadTrap({ mode: 'shoot', round: 'short', quads: kind, skill: 'pilot' }, 31);
    let guard = 0;
    let press = 0;
    while (g.state !== TRAP_STATE.OVER && guard < 200000) {
      guard += 1;
      const q = g.quads.find((c) => c.live && !c.down && g.now - c.born > 600);
      /* Shoot a quad once it is 18 to 62 m out, two presses at most. */
      const d = q ? Math.hypot(q.x, q.z) : 0;
      if (q && d > 18 && d < 62 && g.now >= press) {
        g.step(oracle(q, 1));
        press = g.now + 520;
      } else {
        g.step(q ? oracle(q, 0) : IDLE);
      }
    }
    console.log("   ", kind, g.broken, "of", g.thrown, "shots", g.shots);
    broke += g.broken;
    thrown += g.thrown;
  }
  check(thrown > 20 && broke / thrown >= 0.6, `a sure aim breaks most of what comes (${broke} of ${thrown})`);
}

console.log('FLY in the shell: the adapter, on a map that is not the range');
{
  /* A flat world in world units, 3.5 to a metre, the spawn well off the
   * origin, and an optional wall across x = wallX (world). */
  const mk = (wallX = null) => ({
    k: 3.5,
    cx: 120,
    cy: 10,
    cz: -80,
    radius: 150,
    floorAt: () => 10,
    inside: () => false,
    blocked: (ax, ay, az, bx, by, bz) => {
      if (wallX === null || (ax - wallX) * (bx - wallX) >= 0) {
        return -1;
      }
      return (wallX - ax) / (bx - ax);
    },
  });
  const pilot = (world, dx, dy, dz, flying = true) => ({
    x: world.cx + dx * world.k, y: world.cy + dy * world.k, z: world.cz + dz * world.k, flying,
  });
  const w = mk();
  const r = new TrapRound(w, { game: 'trap', skill: 'ace' }, 3);
  check(r.rules.mode === 'fly' && r.k === 3.5, 'it is a FLY round at the world scale');
  check(r.gunners.length === 3 && r.gunners.every((g) => Math.abs(g.y - 1.7) < 0.01), 'three gunners stand on the ground');
  for (let i = 0; i < 400; i += 1) {
    r.step(pilot(w, 0, 0, 0, false));
  }
  check(!r.started && r.inner.now === 0, 'a quad on the ground does not start the round');
  const hover = pilot(w, 4, 4, 6);
  let pops = 0;
  let tos = -9;
  for (let i = 0; i < 9000 && !r.over; i += 1) {
    r.step(hover);
    for (let e = 0; e < r.eventCount; e += 1) {
      if (r.events[e].type === 'pop') {
        pops += 1;
        tos = r.events[e].to;
        check(Math.abs(r.events[e].x - hover.x) < 0.01, 'a pop is where the quad is, in world units');
      }
    }
    r.eventCount = 0;
  }
  check(pops === LIVES && tos === 0, `a hovering quad is popped, three times (${pops}), to the pilot`);
  check(r.over && r.pops[0] === r.score, 'then the round is over and the score is what is kept');
  /* A wall between them and the gunners. */
  const wall = mk(120 + 18 * 3.5);
  const rw = new TrapRound(wall, { game: 'trap', skill: 'ace' }, 3);
  const far = pilot(wall, 20, 4, 0);
  for (let i = 0; i < 4000; i += 1) {
    rw.step(far);
    rw.eventCount = 0;
  }
  check(rw.inner.shots === 0 && rw.lives === LIVES, 'gunners with a wall between them and the quad do not shoot');
  const open = new TrapRound(mk(), { game: 'trap', skill: 'ace' }, 3);
  for (let i = 0; i < 4000; i += 1) {
    open.step(pilot(mk(), 20, 4, 0));
    open.eventCount = 0;
  }
  check(open.inner.shots > 0, 'and with no wall the same quad is shot at');
  r.reset(1);
  check(!r.over && !r.started && r.score === 0 && r.lives === LIVES, 'reset gives a fresh round');
}

console.log('determinism');
{
  function run(seed) {
    const g = new QuadTrap({ mode: 'shoot', round: 'short', skill: 'pilot' }, seed);
    let sig = 0;
    for (let i = 0; i < 6000; i += 1) {
      const q = g.quads.find((c) => c.live && !c.down);
      g.step(q ? leadAim(g, q, i % 70 === 0 ? 1 : 0) : IDLE);
      if (q) {
        sig = (sig * 31 + Math.round(q.x * 1000) + Math.round(q.y * 1000) + Math.round(q.z * 1000)) | 0;
      }
    }
    return `${g.score}:${g.broken}:${g.shots}:${sig}`;
  }
  check(run(5) === run(5), 'the same seed and aims give the same round');
  check(run(5) !== run(6), 'another seed gives another one');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
