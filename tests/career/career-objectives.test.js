/*
 * career-objectives.test.js: the lesson judges, driven with made up flights.
 *
 * Each case builds the frames a pilot would produce and checks the run says
 * what a pilot would expect: done when done, not before, and failed when the
 * lesson says a crash fails it.
 *
 * This file is part of WebFPV.
 *
 * WebFPV is free software: you can redistribute it and/or modify it under
 * the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version.
 *
 * WebFPV is distributed in the hope that it will be useful, but WITHOUT ANY
 * WARRANTY, without even the implied warranty of MERCHANTABILITY or FITNESS
 * FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
 * details.
 *
 * You should have received a copy of the GNU General Public License along
 * with WebFPV. If not, see <https://www.gnu.org/licenses/>.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createRun, matchesNeed, medalFor } from '../../src/career/objectives.js';
import { docToWorld, crossesDisc, attitude, v3 } from '../../src/career/geometry.js';
import { lessonById } from '../../src/career/curriculum.js';
import { Counter } from '../../src/game/score.js';

const W = 160;
const D = 160;
const LEVEL = { fwd: v3(0, 0, -1), up: v3(0, 1, 0) };

/* A frame at a document point, heading north, level. */
function frame(t, doc, { landed = false, grounded, height, vel = v3(), prev, fwd, up, gate = null, lap = null, score = 0 } = {}) {
  const pos = docToWorld(W, D, doc[0], doc[1], doc[2] ?? 0);
  return {
    /* Only when a case says so: the Node rig's frames carry no such field,
     * and every case written before it must read exactly as it did. */
    ...(grounded === undefined ? {} : { grounded }),
    simMs: t,
    prev: prev ? docToWorld(W, D, prev[0], prev[1], prev[2] ?? 0) : pos,
    pos,
    vel,
    fwd: fwd || LEVEL.fwd,
    up: up || LEVEL.up,
    speed: Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z),
    height: height ?? (doc[2] ?? 0),
    landed,
    gate,
    lap,
    score,
  };
}

/* Feed a run frames every 16 ms from t0 for ms, at a fixed place. */
function hover(run, t0, ms, doc, extra = {}) {
  let t = t0;
  for (; t < t0 + ms; t += 16) {
    run.frame(frame(t, doc, extra));
  }
  return t;
}

test('geometry: a segment through a disc is seen, and its direction', () => {
  const c = v3(0, 3, 0);
  const n = v3(0, 0, -1);
  assert.equal(crossesDisc(v3(0, 3, 1), v3(0, 3, -1), c, n, 2), 1);
  assert.equal(crossesDisc(v3(0, 3, -1), v3(0, 3, 1), c, n, 2), -1);
  assert.equal(crossesDisc(v3(3, 3, 1), v3(3, 3, -1), c, n, 2), 0, 'outside the radius');
  assert.equal(crossesDisc(v3(0, 3, 1), v3(0, 3, 0.5), c, n, 2), 0, 'short of the plane');
});

test('geometry: attitude names level, knife edge and inverted', () => {
  const level = attitude(v3(0, 0, -1), v3(0, 1, 0));
  assert.ok(Math.abs(level.pitch) < 1e-9 && Math.abs(level.roll) < 1e-9 && Math.abs(level.tilt) < 1e-9);
  const knifeRight = attitude(v3(0, 0, -1), v3(1, 0, 0));
  assert.ok(Math.abs(knifeRight.roll - 90) < 1e-6, `right knife edge rolls +90, got ${knifeRight.roll}`);
  const inverted = attitude(v3(0, 0, -1), v3(0, -1, 0));
  assert.ok(Math.abs(inverted.tilt - 180) < 1e-6);
  const noseDown = attitude(v3(0, -0.5, -Math.sqrt(0.75)), v3(0, Math.sqrt(0.75), -0.5));
  assert.ok(Math.abs(noseDown.pitch + 30) < 1e-6);
});

test('1-1 Lift Off: takeoff, five seconds in the band, then a gentle landing', () => {
  const run = createRun(lessonById('1-1'), { W, D });
  let t = hover(run, 0, 500, [80, 25, 0], { landed: true, height: 0 });
  assert.equal(run.status().phase, 'ready', 'sitting on the pad is not flying yet');
  t = hover(run, t, 200, [80, 25, 0.8], { height: 0.8 });
  assert.equal(run.status().index, 1, 'took off');
  t = hover(run, t, 2000, [80, 25, 2], { height: 2 });
  assert.equal(run.status().index, 1, 'two seconds is not five');
  t = hover(run, t, 3200, [80, 25, 2], { height: 2 });
  assert.equal(run.status().index, 2, 'five seconds in the band');
  t = hover(run, t, 300, [80, 25, 0.5], { height: 0.5, vel: v3(0, -0.8, 0) });
  t = hover(run, t, 800, [80, 25, 0], { landed: true, height: 0 });
  const st = run.status();
  assert.equal(st.phase, 'complete');
  assert.ok(st.result.ms > 5000 && st.result.ms < 7000, `timed from takeoff, ${st.result.ms}`);
  assert.equal(st.medal, 'gold');
});

test('land: a hard touch does not count, a gentle one on the pad does', () => {
  const lesson = {
    id: 't-land',
    objectives: [{ kind: 'land', text: 'Land', pad: { at: [80, 40], r: 2 }, maxDescent: 1.5 }],
  };
  const run = createRun(lesson, { W, D });
  let t = hover(run, 0, 200, [80, 40, 3], { height: 3 });
  t = hover(run, t, 50, [80, 40, 0.3], { height: 0.3, vel: v3(0, -4, 0) });
  t = hover(run, t, 1000, [80, 40, 0], { landed: true, height: 0 });
  assert.equal(run.status().phase, 'flying', 'a 4 m/s touch is a crash landing');
  assert.equal(run.status().current.detail, 'hard');
  t = hover(run, t, 400, [80, 40, 2], { height: 2 });
  t = hover(run, t, 50, [86, 40, 0.3], { height: 0.3, vel: v3(0, -0.7, 0) });
  t = hover(run, t, 1000, [86, 40, 0], { landed: true, height: 0 });
  assert.equal(run.status().current.detail, 'offpad');
  t = hover(run, t, 400, [80, 40, 2], { height: 2 });
  t = hover(run, t, 50, [80, 40, 0.3], { height: 0.3, vel: v3(0, -0.7, 0) });
  hover(run, t, 1000, [80, 40, 0], { landed: true, height: 0 });
  assert.equal(run.status().phase, 'complete');
});

/*
 * bug-ab2ede66, "the mission is not completing after i do the objective". The
 * shell parks a craft (`landed`) only once the throttle is back under its
 * takeoff latch, so a pilot who touched down a little under hover and held
 * the stick there sat on the pad unparked, and the Land objective waited for
 * a landing it would never see. The shell now says `grounded` for a craft at
 * rest on the ground with the motors turning, and the land judge counts it.
 */
test('land: resting on the ground with the throttle up is a landing (bug-ab2ede66)', () => {
  const toLand = () => {
    const run = createRun(lessonById('1-1'), { W, D });
    let t = hover(run, 0, 300, [80, 25, 0], { landed: true, height: 0 });
    t = hover(run, t, 200, [80, 25, 0.8], { height: 0.8 });
    t = hover(run, t, 5300, [80, 25, 2], { height: 2 });
    assert.equal(run.status().current.kind, 'land', 'at the Land objective');
    t = hover(run, t, 300, [80, 25, 0.5], { height: 0.5, vel: v3(0, -0.6, 0) });
    return { run, t };
  };
  /* What the shell fed before: on the pad, never parked, nothing else said. */
  const before = toLand();
  hover(before.run, before.t, 3000, [80, 25, 0], { height: 0 });
  assert.equal(before.run.status().phase, 'flying', 'unparked and unsaid, the old feed waits for ever');
  /* What it feeds now. */
  const now = toLand();
  let t = hover(now.run, now.t, 400, [80, 25, 0], { height: 0, grounded: true });
  assert.equal(now.run.status().phase, 'flying', 'not before the settle');
  assert.equal(now.run.status().current.state.good, true, 'the touch was judged gentle');
  t = hover(now.run, t, 400, [80, 25, 0], { height: 0, grounded: true });
  const st = now.run.status();
  assert.equal(st.phase, 'complete', 'sat still on the ground for the settle');
  assert.equal(st.medal, 'gold');
  /* And parked afterwards changes nothing: the run is over. */
  hover(now.run, t, 400, [80, 25, 0], { landed: true, height: 0 });
  assert.equal(now.run.status().phase, 'complete');
});

test('land: grounded is judged as a perch is, hard, off the pad, and on it', () => {
  const lesson = {
    id: 't-ground',
    objectives: [{ kind: 'land', text: 'Land', pad: { at: [80, 40], r: 2 }, maxDescent: 1.5 }],
  };
  const run = createRun(lesson, { W, D });
  let t = hover(run, 0, 200, [80, 40, 3], { height: 3 });
  t = hover(run, t, 50, [80, 40, 0.3], { height: 0.3, vel: v3(0, -4, 0) });
  t = hover(run, t, 1000, [80, 40, 0], { height: 0, grounded: true });
  assert.equal(run.status().phase, 'flying', 'a 4 m/s touch is a crash landing, throttle or not');
  assert.equal(run.status().current.detail, 'hard');
  t = hover(run, t, 400, [80, 40, 2], { height: 2 });
  t = hover(run, t, 50, [86, 40, 0.3], { height: 0.3, vel: v3(0, -0.7, 0) });
  t = hover(run, t, 1000, [86, 40, 0], { height: 0, grounded: true });
  assert.equal(run.status().current.detail, 'offpad');
  t = hover(run, t, 400, [80, 40, 2], { height: 2 });
  t = hover(run, t, 50, [80, 40, 0.3], { height: 0.3, vel: v3(0, -0.7, 0) });
  /* Touched down with the motors turning, then the throttle comes down and
   * the shell parks it: one landing, not two, and it counts. */
  t = hover(run, t, 300, [80, 40, 0], { height: 0, grounded: true });
  hover(run, t, 700, [80, 40, 0], { landed: true, height: 0 });
  assert.equal(run.status().phase, 'complete');
});

test('land: sitting on the start pad with the throttle up is not a landing until it has flown', () => {
  /* 1-5 Touchdown opens on its Land objective, on the start pad. A pilot
   * raising the throttle past the latch and not yet off the ground is
   * grounded from the first frame, and must not land on anything. */
  const lesson = {
    id: 't-start',
    objectives: [{ kind: 'land', text: 'Land', pad: { at: [80, 25], r: 3 }, maxDescent: 2 }],
  };
  const run = createRun(lesson, { W, D });
  let t = hover(run, 0, 300, [80, 25, 0], { landed: true, height: 0 });
  t = hover(run, t, 1500, [80, 25, 0], { height: 0, grounded: true });
  assert.equal(run.status().current.state.index, 0, 'never left the pad, so never landed on it');
  assert.notEqual(run.status().phase, 'complete');
  t = hover(run, t, 400, [80, 25, 1.5], { height: 1.5 });
  t = hover(run, t, 50, [80, 25, 0.3], { height: 0.3, vel: v3(0, -0.5, 0) });
  hover(run, t, 800, [80, 25, 0], { height: 0, grounded: true });
  assert.equal(run.status().phase, 'complete');
});

test('rings: in order, and a ring flown backwards does not count', () => {
  const lesson = {
    id: 't-rings',
    objectives: [{
      kind: 'rings', text: 'Rings',
      rings: [{ at: [80, 50, 3], yaw: Math.PI / 2, r: 2 }, { at: [80, 70, 3], yaw: Math.PI / 2, r: 2 }],
    }],
  };
  const run = createRun(lesson, { W, D });
  run.frame(frame(0, [80, 30, 3], { height: 3 }));
  /* Backwards through the first ring. */
  run.frame(frame(16, [80, 49, 3], { prev: [80, 51, 3], height: 3 }));
  assert.equal(run.status().current.state.index, 0);
  /* The second ring first does nothing either. */
  run.frame(frame(32, [80, 71, 3], { prev: [80, 69, 3], height: 3 }));
  assert.equal(run.status().current.state.index, 0);
  run.frame(frame(48, [80, 51, 3], { prev: [80, 49, 3], height: 3 }));
  run.frame(frame(64, [80, 71, 3], { prev: [80, 69, 3], height: 3 }));
  assert.equal(run.status().phase, 'complete');
});

test('face: four headings in turn, held', () => {
  const lesson = lessonById('1-3');
  const run = createRun(lesson, { W, D });
  let t = hover(run, 0, 100, [80, 25, 1.5], { height: 1.5 });
  const facing = (yawDeg) => {
    const y = (yawDeg * Math.PI) / 180;
    return v3(Math.cos(y), 0, -Math.sin(y));
  };
  for (const h of [0, -90, 180, 90]) {
    t = hover(run, t, 900, [80, 25, 1.5], { height: 1.5, fwd: facing(h) });
  }
  assert.equal(run.status().phase, 'complete');
});

/*
 * bug-47398013, "giving the same commands and not completeing the mission",
 * on Into the Goggles. The zone is over the pad from 0.4 m to 6 m and the
 * detail was 'outside' for every way out of it, so the coach said "Stay low,
 * over the pad." to a pilot hovering at 0.3 m over the pad, and nothing
 * counted however they turned. The detail now says which way out: on the
 * base each of these reads 'outside'.
 */
test('face: says why it is not counting, under the floor, over the top, off the pad, on the ground', () => {
  const lesson = lessonById('1-3');
  const run = createRun(lesson, { W, D });
  const east = v3(1, 0, 0);
  let t = hover(run, 0, 100, [80, 25, 1.5], { height: 1.5 });
  assert.equal(run.status().current.kind, 'face', 'taken off, on to the turns');
  const look = (doc, extra) => {
    t = hover(run, t, 1500, doc, { fwd: east, ...extra });
    const cur = run.status().current;
    return { detail: cur.detail, index: cur.state.index, progress: cur.progress };
  };
  const low = look([80, 25, 0.3], { height: 0.3 });
  assert.deepEqual(low, { detail: 'low', index: 0, progress: 0 }, '0.3 m over the pad, facing the first flag: under the floor');
  const high = look([80, 25, 7], { height: 7 });
  assert.deepEqual(high, { detail: 'high', index: 0, progress: 0 }, '7 m over the pad: over the top');
  const off = look([80, 40, 1.5], { height: 1.5 });
  assert.deepEqual(off, { detail: 'outside', index: 0, progress: 0 }, '15 m off the pad at a good height: off it');
  const down = look([80, 25, 0], { height: 0, landed: true });
  assert.deepEqual(down, { detail: 'airborne', index: 0, progress: 0 }, 'parked on the pad: take off again');
  /* And none of those words is a dead end: back inside, the flag counts. */
  const back = look([80, 25, 1.5], { height: 1.5 });
  assert.equal(back.index, 1, 'back at 1.5 m over the pad facing the first flag, it counts');
});

test('a crash fails a lesson that says so, and only that one', () => {
  const strict = createRun({ id: 's', failOn: { crash: true }, objectives: [{ kind: 'speed', text: 'go', min: 10 }] }, { W, D });
  strict.frame(frame(0, [80, 40, 2], { height: 2 }));
  strict.crash();
  assert.equal(strict.status().phase, 'failed');
  assert.equal(strict.status().failReason, 'crash');
  const kind = createRun({ id: 'k', objectives: [{ kind: 'speed', text: 'go', min: 10 }] }, { W, D });
  kind.frame(frame(0, [80, 40, 2], { height: 2 }));
  kind.crash();
  assert.equal(kind.status().phase, 'flying');
  assert.equal(kind.status().crashes, 1);
});

test('tricks: direction and turns from the recogniser parts', () => {
  /* The signs the rig reads back off the real plant (tests/rig): a front
   * flip, pitch stick forward, is +1; a back flip is -1. */
  const backFlip = { name: 'Flip', axis: 'pitch', turns: 1, parts: [{ kind: 'rot', axis: 'pitch', dir: -1, turns: 1 }] };
  const frontFlip = { name: 'Flip', axis: 'pitch', turns: 1, parts: [{ kind: 'rot', axis: 'pitch', dir: 1, turns: 1 }] };
  const doubleRoll = { name: 'Double Roll', axis: 'roll', turns: 2, parts: [{ kind: 'rot', axis: 'roll', dir: 1, turns: 2 }] };
  assert.ok(matchesNeed({ axis: 'pitch', minTurns: 1, dir: 'back' }, backFlip));
  assert.ok(!matchesNeed({ axis: 'pitch', minTurns: 1, dir: 'back' }, frontFlip));
  assert.ok(matchesNeed({ axis: 'pitch', minTurns: 1, dir: 'forward' }, frontFlip));
  assert.ok(matchesNeed({ axes: ['pitch', 'roll'], minTurns: 2 }, doubleRoll));
  assert.ok(!matchesNeed({ axes: ['pitch', 'roll'], minTurns: 2 }, backFlip));
  assert.ok(matchesNeed({ names: ['Segmented Flips/Rolls'], axis: 'roll' }, { name: 'Segmented Flips/Rolls', axis: 'roll', parts: [{ axis: 'roll', dir: 1, turns: 0.5 }, { axis: 'roll', dir: 1, turns: 0.5 }] }));

  const run = createRun(lessonById('5-4'), { W, D });
  let t = hover(run, 0, 300, [80, 60, 8], { height: 8 });
  assert.equal(run.status().index, 1);
  run.trick({ name: 'Roll', axis: 'roll', turns: 1, parts: [{ kind: 'rot', axis: 'roll', dir: 1, turns: 1 }] });
  t = hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'flying', 'one way is half of both ways');
  run.trick({ name: 'Roll', axis: 'roll', turns: 1, parts: [{ kind: 'rot', axis: 'roll', dir: 1, turns: 1 }] });
  hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'flying', 'the same way twice is still one way');
  run.trick({ name: 'Roll', axis: 'roll', turns: 1, parts: [{ kind: 'rot', axis: 'roll', dir: -1, turns: 1 }] });
  hover(run, t + 100, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'complete');
});

/* Halves of a roll as the recogniser reports them (tests/rig prints the real
 * ones): kind, axis, direction, turns and when each started and ended. */
const half = (dir, startMs, endMs) => ({ kind: 'rot', axis: 'roll', dir, turns: 0.5, startMs, endMs });
const named = (name, ...parts) => ({ name, axis: 'roll', turns: parts.length * 0.5, startMs: parts[0].startMs, parts });

function segmentedRun(lessonId) {
  const run = createRun(lessonById(lessonId), { W, D });
  /* High enough for the take off and the lesson's minimum height. */
  const t = hover(run, 0, 400, [80, 60, 8], { height: 8 });
  return { run, t };
}

test('segmented: half, a stop, then the other half (two separate tricks) is a segmented roll', () => {
  const { run, t } = segmentedRun('6-3');
  run.trick(named('1/2 Roll', half(1, 9022, 9399)));
  run.trick(named('1/2 Roll', half(1, 10038, 10402)));
  hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'complete');
});

test('segmented: the second half rolled out of, as the recogniser reports it, still counts', () => {
  /* What a pilot flies: half, a stop, half, then the roll back to level. The
   * recogniser calls the first "1/2 Roll" and pairs the second with the roll
   * out, "Invert Rewind". These are the rig's real numbers for lesson 6-3. */
  const { run, t } = segmentedRun('6-3');
  run.trick(named('1/2 Roll', half(1, 9022, 9399)));
  run.trick(named('Invert Rewind', half(1, 10038, 10402), half(-1, 10879, 10990)));
  hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'complete');
});

test('segmented: the recogniser\'s own pair, the same way round', () => {
  const { run, t } = segmentedRun('6-3');
  run.trick(named('Segmented Flips/Rolls', half(1, 9022, 9399), half(1, 10038, 10402)));
  hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'complete');
});

test('segmented: a half back the way it came is not a segmented roll', () => {
  const { run, t } = segmentedRun('6-3');
  run.trick(named('1/2 Roll', half(1, 9022, 9399)));
  run.trick(named('1/2 Roll', half(-1, 10038, 10402)));
  hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'flying');
});

test('segmented: no stop between the halves is not a segmented roll', () => {
  const { run, t } = segmentedRun('6-3');
  run.trick(named('1/2 Roll', half(1, 9022, 9399)));
  run.trick(named('1/2 Roll', half(1, 9450, 9800)));
  hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'flying');
});

test('segmented: an invert rewind is the second half back the way it came', () => {
  const { run, t } = segmentedRun('6-5');
  run.trick(named('Invert Rewind', half(1, 9022, 9399), half(-1, 10038, 10400)));
  hover(run, t, 50, [80, 60, 8], { height: 8 });
  assert.equal(run.status().phase, 'complete');
  const same = segmentedRun('6-5');
  same.run.trick(named('Segmented Flips/Rolls', half(1, 9022, 9399), half(1, 10038, 10400)));
  hover(same.run, same.t, 50, [80, 60, 8], { height: 8 });
  assert.equal(same.run.status().phase, 'flying');
});

test('orbit: two turns inside the band, not outside it', () => {
  const run = createRun(lessonById('3-4'), { W, D });
  const c = [80, 86];
  let t = 0;
  for (let i = 0; i <= 2 * 360; i += 3) {
    const a = (i * Math.PI) / 180;
    const p = [c[0] + 10 * Math.cos(a), c[1] + 10 * Math.sin(a), 4];
    run.frame(frame(t, p, { height: 4 }));
    t += 16;
  }
  assert.equal(run.status().phase, 'complete');
});

test('gaps: in order when the lesson says so', () => {
  const run = createRun(lessonById('4-3'), { W, D });
  hover(run, 0, 100, [80, 30, 3], { height: 3 });
  run.gap({ name: 'SIX METRE GAP' });
  hover(run, 200, 50, [80, 30, 3], { height: 3 });
  assert.equal(run.status().current.state.seen.length, 0, 'out of order');
  for (const n of ['WIDE GAP', 'SIX METRE GAP', 'FOUR METRE GAP']) {
    run.gap({ name: n });
  }
  hover(run, 300, 50, [80, 30, 3], { height: 3 });
  assert.equal(run.status().phase, 'complete');
});

test('medals: time thresholds, bronze for finishing', () => {
  const lesson = { medals: { gold: 10000, silver: 20000 } };
  assert.equal(medalFor(lesson, { complete: true, ms: 9000 }), 'gold');
  assert.equal(medalFor(lesson, { complete: true, ms: 15000 }), 'silver');
  assert.equal(medalFor(lesson, { complete: true, ms: 50000 }), 'bronze');
  assert.equal(medalFor(lesson, null), null);
  assert.equal(medalFor({ medals: { metric: 'score', gold: 3000, silver: 2000 } }, { complete: true, score: 2500 }), 'silver');
});

/* ---------------- the newer parts' judges ---------------- */

const speedFrame = (t, doc, prev, speed) => frame(t, doc, { prev, height: 3, vel: v3(0, 0, -speed) });

test('rings: a ring with a speed counts only inside it, and says which way it missed', () => {
  const lesson = {
    id: 't-speed',
    objectives: [{
      kind: 'rings', text: 'Fast, then brake',
      rings: [{ at: [80, 50, 3], yaw: Math.PI / 2, r: 2, minSpeed: 13 }, { at: [80, 70, 3], yaw: Math.PI / 2, r: 2, maxSpeed: 9 }],
    }],
  };
  const run = createRun(lesson, { W, D });
  run.frame(speedFrame(0, [80, 30, 3], [80, 30, 3], 5));
  run.frame(speedFrame(16, [80, 51, 3], [80, 49, 3], 10));
  assert.equal(run.status().current.state.index, 0, 'too slow through the fast ring');
  assert.equal(run.status().current.detail, 'slow');
  run.frame(speedFrame(32, [80, 51, 3], [80, 49, 3], 14));
  assert.equal(run.status().current.state.index, 1);
  run.frame(speedFrame(48, [80, 71, 3], [80, 69, 3], 12));
  assert.equal(run.status().current.detail, 'fast', 'too fast through the brake ring');
  assert.equal(run.status().phase, 'flying');
  run.frame(speedFrame(64, [80, 71, 3], [80, 69, 3], 8));
  assert.equal(run.status().phase, 'complete');
});

/* A run on a track, fed gates and laps at a hover. */
function trackRun(objective, lesson = {}) {
  const run = createRun({ id: 't-gates', objectives: [objective], ...lesson }, { W, D, gatesPerLap: 6 });
  let t = 0;
  const at = [80, 30, 3];
  const step = (extra = {}) => {
    t += 16;
    return run.frame(frame(t, at, { height: 3, ...extra }));
  };
  const wait = (ms) => {
    const end = t + ms;
    while (t < end) {
      step();
    }
  };
  step();
  return { run, step, wait, now: () => t };
}

test('gates count: the start is done at the third gate, and fails slow past its time', () => {
  const ok = trackRun({ kind: 'gates', text: 'Start', count: 3, withinMs: 15000 }, { clock: 'start' });
  for (let g = 0; g < 3; g += 1) {
    ok.wait(1000);
    ok.step({ gate: g });
  }
  assert.equal(ok.run.status().phase, 'complete');
  assert.ok(ok.run.status().result.ms < 4000);
  const late = trackRun({ kind: 'gates', text: 'Start', count: 3, withinMs: 15000 }, { clock: 'start' });
  late.step({ gate: 0 });
  late.wait(15100);
  assert.equal(late.run.status().phase, 'failed');
  assert.equal(late.run.status().failReason, 'slow');
});

test('gates beat: a lap that beats every earlier one by enough, inside the laps allowed', () => {
  const r = trackRun({ kind: 'gates', text: 'Beat', beat: 250, maxLaps: 3 });
  r.step({ lap: { ms: 20000 } });
  assert.equal(r.run.status().phase, 'flying', 'the first lap is the ghost');
  r.step({ lap: { ms: 19900 } });
  assert.equal(r.run.status().current.detail, 'ghost', 'a tenth faster is not a quarter');
  assert.equal(r.run.status().current.state.gain, 100);
  r.step({ lap: { ms: 19600 } });
  assert.equal(r.run.status().phase, 'complete', '300 ms under the best of the two before');
  const out = trackRun({ kind: 'gates', text: 'Beat', beat: 250, maxLaps: 3 });
  out.step({ lap: { ms: 20000 } });
  out.step({ lap: { ms: 21000 } });
  out.step({ lap: { ms: 19900 } });
  assert.equal(out.run.status().phase, 'failed');
  assert.equal(out.run.status().failReason, 'laps');
});

test('gates steady: the last laps inside the spread, and a wild one starts it again', () => {
  const r = trackRun({ kind: 'gates', text: 'Steady', laps: 3, steady: 800, maxLaps: 6 });
  for (const ms of [10000, 12000, 10200]) {
    r.step({ lap: { ms } });
  }
  assert.equal(r.run.status().phase, 'flying');
  assert.equal(r.run.status().current.detail, 'spread');
  r.step({ lap: { ms: 10500 } });
  assert.equal(r.run.status().phase, 'flying', '12.0, 10.2 and 10.5 are 1.8 apart');
  r.step({ lap: { ms: 10400 } });
  assert.equal(r.run.status().phase, 'complete', '10.2, 10.5 and 10.4 are inside 0.8');
});

test('close: only a paid close call of a kind the lesson names counts, by count or by points', () => {
  const lesson = lessonById('px-1');
  const run = createRun(lesson, { W, D });
  hover(run, 0, 100, [80, 30, 3], { height: 3 });
  assert.equal(run.counter([{ kind: 'under', name: 'Under', points: 150 }]), false, 'not a skim');
  assert.equal(run.counter([{ kind: 'skim', name: 'Wall skim', points: 0 }]), false, 'paid nothing');
  assert.equal(run.counter([{ kind: 'bank', points: 900, names: ['Wall skim'] }]), false);
  run.counter([{ kind: 'skim', name: 'Wall skim', points: 120 }, { kind: 'skim', name: 'Roof skim', points: 80 }]);
  hover(run, 200, 50, [80, 30, 3], { height: 3 });
  assert.equal(run.status().phase, 'flying');
  run.counter([{ kind: 'skim', name: 'Wall skim', points: 60 }]);
  hover(run, 300, 50, [80, 30, 3], { height: 3 });
  assert.equal(run.status().phase, 'complete');
  const pts = createRun({
    id: 't-close', objectives: [{ kind: 'close', text: 'Points', kinds: ['skim', 'thread', 'under'], points: 600 }],
  }, { W, D });
  hover(pts, 0, 50, [80, 30, 3], { height: 3 });
  pts.counter([{ kind: 'thread', points: 400 }, { kind: 'lowpass', points: 400 }]);
  hover(pts, 100, 50, [80, 30, 3], { height: 3 });
  assert.equal(pts.status().current.progress, 400 / 600, 'a low pass is not one of them');
  pts.counter([{ kind: 'under', points: 200 }]);
  hover(pts, 200, 50, [80, 30, 3], { height: 3 });
  assert.equal(pts.status().phase, 'complete');
});

test('combo: one banked combo long enough, with every kind it needs', () => {
  const run = createRun(lessonById('ln-2'), { W, D });
  hover(run, 0, 100, [80, 30, 3], { height: 3 });
  run.counter([{ kind: 'bank', points: 500, names: ['Flip', 'Roll'], kinds: ['trick', 'trick'] }]);
  hover(run, 200, 50, [80, 30, 3], { height: 3 });
  assert.equal(run.status().current.detail, 'need', 'two tricks are not a gap and a trick');
  run.counter([{ kind: 'bail', points: 900, names: ['BILLBOARD GAP', 'Flip'] }]);
  hover(run, 300, 50, [80, 30, 3], { height: 3 });
  assert.equal(run.status().phase, 'flying', 'a combo lost to a crash is never banked');
  run.counter([{ kind: 'bank', points: 900, names: ['BILLBOARD GAP', 'Flip'], kinds: ['gap', 'trick'] }]);
  hover(run, 400, 50, [80, 30, 3], { height: 3 });
  assert.equal(run.status().phase, 'complete');
  const three = createRun(lessonById('ln-1'), { W, D });
  hover(three, 0, 100, [80, 30, 3], { height: 3 });
  three.counter([{ kind: 'bank', points: 300, names: ['A', 'B'], kinds: ['skim', 'gap'] }]);
  hover(three, 200, 50, [80, 30, 3], { height: 3 });
  assert.equal(three.status().current.detail, 'short');
  assert.equal(three.status().current.state.best, 2);
});

/*
 * THE BAR FILLS ONLY FOR WHAT THE OBJECTIVE ASKS (bug-8ca5dd72, 2026-12-28,
 * Gap to Trick: "I got all the combos correct and the bar is full.. But not
 * Completion"). The report's run was flying with the bar at 0.99 and the
 * last combo short. The bar was the best combo's LENGTH, so any two things
 * banked together filled it, and a Thread through an opening, which a pilot
 * reads as a gap, is not a named gap. Fed here by the game's own Counter
 * (src/game/score.js), so the kinds are the ones a flight banks.
 */
test('combo: the bar is what Gap to Trick asks for, not how long the combo was', () => {
  const run = createRun(lessonById('ln-2'), { W, D });
  let t = hover(run, 0, 200, [80, 30, 3], { height: 3 });
  const score = new Counter({ timed: false, tricks: true });
  const bank = (ms) => {
    score.tick(ms);
    const ev = score.drainEvents() || [];
    run.counter(ev);
    t = hover(run, t, 50, [80, 30, 3], { height: 3 });
    return ev.filter((e) => e.kind === 'bank').map((e) => e.kinds);
  };
  /* A Thread and a Flip: two things, linked, and no gap among them. */
  score.closeCall({ kind: 'thread', name: 'Thread', value: 300, clearance: 0.4, paidStep: 1000 });
  score.land({ name: 'Flip', execution: 'CLEAN', endMs: 2000 });
  assert.deepEqual(bank(5100), [['thread', 'trick']]);
  let cur = run.status().current;
  assert.equal(run.status().phase, 'flying');
  assert.equal(cur.detail, 'need');
  assert.equal(cur.progress, 0.5, 'a trick and no gap is half of a gap and a trick, not a full bar');
  /* Two tricks: the second is not the gap either. */
  score.land({ name: 'Flip', execution: 'CLEAN', endMs: 7000 });
  score.land({ name: 'Roll', execution: 'CLEAN', endMs: 8000 });
  assert.deepEqual(bank(11100), [['trick', 'trick']]);
  assert.equal(run.status().current.progress, 0.5);
  /* A lone Roll: the coach is told how long THAT combo was. */
  score.land({ name: 'Roll', execution: 'CLEAN', endMs: 13000 });
  assert.deepEqual(bank(16100), [['trick']]);
  cur = run.status().current;
  assert.equal(cur.detail, 'short');
  assert.equal(cur.state.last, 1, 'the combo that banked last was one long');
  assert.equal(cur.state.best, 2);
  const coach = readFileSync(new URL('../../src/career/controller.js', import.meta.url), 'utf8');
  assert.match(coach, /That combo banked \$\{cur\.state\.last\} long\./, 'the coach quotes the combo that banked, not the best one');
  assert.equal(cur.progress, 0.5, 'a short combo takes nothing off the bar');
  /* A named gap and a trick: done. */
  score.gap('BILLBOARD GAP', 250, 20000, 'BILLBOARD GAP');
  score.land({ name: 'Flip', execution: 'CLEAN', endMs: 21200 });
  assert.deepEqual(bank(24300), [['gap', 'trick']]);
  assert.equal(run.status().phase, 'complete');
  /* A gap on its own is half as well, and the bar never reads full until
   * the lesson is done. */
  const half = createRun(lessonById('ln-2'), { W, D });
  hover(half, 0, 200, [80, 30, 3], { height: 3 });
  half.counter([{ kind: 'bank', points: 250, names: ['BILLBOARD GAP'], kinds: ['gap'] }]);
  hover(half, 300, 50, [80, 30, 3], { height: 3 });
  assert.equal(half.status().current.progress, 0.5);
  half.counter([{ kind: 'bank', points: 900, names: ['FOOTBRIDGE', 'Wall skim', 'Low pass'], kinds: ['gap', 'skim', 'lowpass'] }]);
  hover(half, 400, 50, [80, 30, 3], { height: 3 });
  assert.equal(half.status().current.progress, 0.5, 'more things are not the trick');
  /* A lesson with no `need` reads as it did: its length over `links`. */
  const three = createRun(lessonById('ln-1'), { W, D });
  hover(three, 0, 200, [80, 30, 3], { height: 3 });
  three.counter([{ kind: 'bank', points: 300, names: ['A', 'B'], kinds: ['skim', 'gap'] }]);
  hover(three, 300, 50, [80, 30, 3], { height: 3 });
  assert.equal(three.status().current.progress, 2 / 3);
  three.counter([{ kind: 'bank', points: 300, names: ['A', 'B', 'C', 'D'], kinds: ['skim', 'gap', 'trick', 'trick'] }]);
  hover(three, 400, 50, [80, 30, 3], { height: 3 });
  assert.equal(three.status().phase, 'complete');
});

test('the counter is heard only while flying, and only by a judge that listens', () => {
  const run = createRun(lessonById('rc-1'), { W, D });
  assert.equal(run.counter([{ kind: 'skim', points: 100 }]), false, 'not flying yet');
  const gaps = createRun(lessonById('9-1'), { W, D });
  hover(gaps, 0, 100, [80, 30, 3], { height: 3 });
  assert.equal(gaps.counter([{ kind: 'skim', points: 100 }]), false, 'a gap lesson does not count skims');
});

/*
 * 10-3 FREESTYLE FINAL TAKES ITS TWO TRICKS IN EITHER ORDER. A pilot's report
 * pasted by the owner on 2026-12-06: the Powerloop and the Split-S each
 * passed in their own lessons, and the final, which wants both, never did.
 * They were two objectives judged one at a time, so a Split-S flown first
 * went to the Powerloop's objective and was thrown away.
 */
test('10-3 Freestyle Final: a Split-S before the Powerloop counts', () => {
  const lap = (name) => ({ name, axis: 'pitch', turns: 1, parts: [{ kind: 'path', obstacle: 'bar', turns: 1, dir: 1 }] });
  for (const order of [['Split-S', 'Powerloop'], ['Powerloop', 'Split-S']]) {
    const run = createRun(lessonById('10-3'), { W, D });
    let t = hover(run, 0, 300, [80, 60, 6], { height: 6 });
    assert.equal(run.status().index, 0);
    assert.equal(run.trick(lap(order[0])), true, `${order[0]} first counts`);
    t = hover(run, t, 50, [80, 60, 6], { height: 6 });
    assert.equal(run.status().index, 0, 'one of the two is not both');
    assert.equal(run.trick(lap(order[0])), false, `a second ${order[0]} is not the other trick`);
    assert.equal(run.trick(lap(order[1])), true, `then ${order[1]} counts`);
    hover(run, t, 50, [80, 60, 6], { height: 6 });
    assert.equal(run.status().index, 1, `${order.join(' then ')}: on to the container tunnel`);
  }
});
