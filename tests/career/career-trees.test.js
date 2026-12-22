/*
 * career-trees.test.js: Tree Line's "fly between two trees", the trunks it
 * reads from a map's solids (src/career/trees.js) and the judge that counts
 * a pass (between, src/career/objectives.js).
 *
 * bug-3828b4de: "I had to fly around forever trying to find out which
 * trees count as two trees to fly between". The lesson counted only a
 * thread, both sides of the hull within 1.25 m of a solid at once, so only
 * trunks about 2.85 m apart or less: 68 pairs on Bardwell. The owner,
 * 2026-12-12: "Yes for more leniency for the trees". These hold the new
 * rule: any two trunks up to 8 m apart face to face, flown between under
 * their branches, and a thread still counting as it did.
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

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  TREE_KIND, PAIR_STRIDE, crossedPair, treePairs, trunksOf,
} from '../../src/career/trees.js';
import { createRun } from '../../src/career/objectives.js';
import { lessonById } from '../../src/career/curriculum.js';
import { Colliders, KINDS } from '../../src/game/collide.js';
import { bardwellLayout } from '../../src/maps/bardwell/bardwell.js';
import { bardwellDocument } from '../../src/maps/bardwell/yard.js';
import { normalize } from '../../src/trackbuilder/model.js';
import { seatDocument } from '../../src/maps/built/place.js';
import { addSolids, placeSolids } from '../../src/props/solids.js';

const v = (x, y, z) => ({ x, y, z });

/* A frame record as the shell makes one (src/career/objectives.js). */
function frame(t, prev, pos, extra = {}) {
  return {
    simMs: t, prev, pos, vel: v(0, 0, 0), fwd: v(0, 0, -1), up: v(0, 1, 0), speed: 8,
    height: pos.y, landed: false, gate: null, lap: null, score: 0, ...extra,
  };
}

/* Two pine trunks, standing on the ground, `face` metres apart face to
 * face along x, 7 m tall, and a limb and a fence post beside them. */
function grove(face = 6) {
  const col = new Colliders();
  const r = 0.2;
  const half = face / 2 + r;
  col.add('tree', -half, 0, 0, -half, 7, 0, r);
  col.add('tree', half, 0, 0, half, 7, 0, r);
  col.add('tree', -half, 4, 0, -half + 3, 5.5, 0.4, 0.08);
  col.add('pole', 0, 0, 5, 0, 2, 5, 0.1);
  return col;
}

/* Tree Line's second objective alone, its trees from `col`. */
function treeRun(col) {
  const lesson = lessonById('px-3');
  return createRun({ ...lesson, objectives: [lesson.objectives[1]] }, {
    W: 160, D: 160, treePairs: (gap) => treePairs(trunksOf(col), gap),
  });
}

/* Fly from z = +4 to z = -4 across x = `x`, at height `y`, from `t0`. */
function across(run, t0, x = 0, y = 2) {
  let t = t0;
  let prev = v(x, y, 4);
  for (let z = 3.5; z >= -4; z -= 0.5) {
    const pos = v(x, y, z);
    run.frame(frame(t, prev, pos));
    prev = pos;
    t += 16;
  }
  return t;
}

test('trees: the tree kind is the colliders\' own', () => {
  assert.equal(TREE_KIND, KINDS.indexOf('tree'));
});

test('trees: a trunk stands, a limb leans and a post is not a tree', () => {
  const tr = trunksOf(grove());
  assert.equal(tr.length, 2, JSON.stringify(tr));
  assert.ok(tr.every((t) => t.y1 === 7 && t.r === 0.2));
  const split = new Colliders();
  split.add('tree', 1, 0, 1, 1, 3, 1, 0.2);
  split.add('tree', 1, 3, 1, 1, 6, 1, 0.18);
  assert.equal(trunksOf(split).length, 1, 'two pieces of one trunk are one trunk');
  assert.deepEqual(trunksOf(null), []);
});

test('trees: a pair is kept up to the gap, face to face', () => {
  assert.equal(treePairs(trunksOf(grove(6)), 8).length, PAIR_STRIDE);
  assert.equal(treePairs(trunksOf(grove(9)), 8).length, 0, 'nine metres apart is not a pair');
  assert.equal(treePairs(trunksOf(grove(0.2)), 8).length, 0, 'too tight to fly between');
});

test('trees: between the trunks counts; through the bark, over the top or short of the line does not', () => {
  const pairs = treePairs(trunksOf(grove(6)), 8);
  assert.equal(crossedPair(v(0, 2, 1), v(0, 2, -1), pairs), 0, 'through the middle');
  assert.equal(crossedPair(v(2.9, 2, 1), v(2.9, 2, -1), pairs), 0, 'beside one trunk, still between');
  assert.equal(crossedPair(v(3.2, 2, 1), v(3.2, 2, -1), pairs), -1, 'through the bark');
  assert.equal(crossedPair(v(5, 2, 1), v(5, 2, -1), pairs), -1, 'outside the pair');
  assert.equal(crossedPair(v(0, 7.5, 1), v(0, 7.5, -1), pairs), 0, 'just into the crown still counts');
  assert.equal(crossedPair(v(0, 9, 1), v(0, 9, -1), pairs), -1, 'over the trees');
  assert.equal(crossedPair(v(0, 2, 3), v(0, 2, 1), pairs), -1, 'short of the line');
  assert.equal(crossedPair(v(0, 2, 1), v(0, 2, 1), pairs), -1, 'not moving');
});

test('Tree Line: two trees six metres apart count, two separate passes complete it', () => {
  const run = treeRun(grove(6));
  let t = across(run, 0);
  assert.equal(run.status().current.state.n, 1, 'the bug: trunks wider than a thread\'s 2.85 m did not count');
  /* Straight back through inside a second is the same pass. */
  let prev = v(0, 2, -4);
  for (let z = -3.5; z <= 4; z += 0.5) {
    const pos = v(0, 2, z);
    run.frame(frame(t, prev, pos));
    prev = pos;
    t += 16;
    if (t > 900) break;
  }
  assert.equal(run.status().current.state.n, 1, 'inside a second is one pass');
  t = across(run, 2000);
  run.frame(frame(t, v(0, 2, -4), v(0, 2, -4.5)));
  assert.equal(run.status().phase, 'complete', JSON.stringify(run.status().current && run.status().current.state.n));
});

test('Tree Line: over the trees, or landed, is not between them', () => {
  const run = treeRun(grove(6));
  across(run, 0, 0, 9);
  assert.equal(run.status().current.state.n, 0, 'over the crowns');
  run.frame(frame(500, v(0, 0.1, 1), v(0, 0.1, -1), { landed: true }));
  assert.equal(run.status().current.state.n, 0, 'landed');
});

test('Tree Line: a thread still counts, and a run with no trees to read still judges', () => {
  const run = treeRun(null);
  run.frame(frame(0, v(0, 2, 1), v(0, 2, 0)));
  assert.equal(run.counter([{ kind: 'thread', name: 'Thread', points: 120 }]), true);
  assert.equal(run.status().current.state.n, 1);
  assert.equal(run.counter([{ kind: 'skim', name: 'Skim', points: 120 }]), false, 'a skim is not between two trees');
  run.frame(frame(1500, v(0, 2, 0), v(0, 2, -1)));
  run.counter([{ kind: 'thread', name: 'Thread', points: 90 }]);
  run.frame(frame(1516, v(0, 2, -1), v(0, 2, -2)));
  assert.equal(run.status().phase, 'complete');
});

test('Tree Line on Bardwell: the map\'s own trees, about six times the pairs, and one flown between', () => {
  /* The solids as the shell builds them: the document seated, and the
   * map's extra parts, the trees among them, at the origin
   * (src/maps/built/index.js). */
  const { doc } = normalize(bardwellDocument());
  const { placed } = seatDocument(doc);
  placeSolids(bardwellLayout().parts, 0, 0, 0, 0, 'quarter', placed.solids, placed.stats);
  const col = new Colliders();
  addSolids(col, placed.solids);
  const trunks = trunksOf(col);
  assert.ok(trunks.length >= 200, `${trunks.length} trunks`);
  const old = treePairs(trunks, 2.85).length / PAIR_STRIDE;
  const lesson = lessonById('px-3').objectives[1];
  const pairs = treePairs(trunks, lesson.gap);
  const now = pairs.length / PAIR_STRIDE;
  assert.ok(now >= 350 && now >= 5 * old, `${now} pairs at ${lesson.gap} m, ${old} at a thread's 2.85 m`);
  /* Across the middle of one real pair, a metre and a half up. */
  const i = 0;
  const mx = (pairs[i] + pairs[i + 3]) / 2;
  const mz = (pairs[i + 1] + pairs[i + 4]) / 2;
  const nx = -(pairs[i + 4] - pairs[i + 1]);
  const nz = pairs[i + 3] - pairs[i];
  const len = Math.hypot(nx, nz);
  const y = pairs[i + 6] + 1.5;
  const run = createRun({ ...lessonById('px-3'), objectives: [lesson] }, { W: 160, D: 160, treePairs: (gap) => treePairs(trunks, gap) });
  run.frame(frame(0, v(mx + (2 * nx) / len, y, mz + (2 * nz) / len), v(mx - (2 * nx) / len, y, mz - (2 * nz) / len)));
  assert.equal(run.status().current.state.n, 1);
});

/* bug-07b9a572. The shell builds its colliders before a flight
 * (src/maps/built/index.js and src/render/scene.js call build()), and the
 * build frees the construction arrays all but kind. trunksOf read them, so
 * on the shell's colliders Tree Line's second objective threw on its first
 * frame, "Cannot read properties of null (reading '1049')", and froze the
 * screen. Every test above reads colliders nobody built. */
test('trees: built colliders, the shell\'s, give the trunks unbuilt ones do', () => {
  const loose = trunksOf(grove(6));
  const built = grove(6).build();
  assert.equal(built.bx, null, 'the build frees the construction arrays (if it stops, this test still holds)');
  const frozen = trunksOf(built);
  assert.equal(frozen.length, loose.length);
  frozen.forEach((t, i) => {
    for (const k of ['x', 'z', 'r', 'y0', 'y1']) {
      assert.ok(Math.abs(t[k] - loose[i][k]) < 1e-5, `trunk ${i} ${k}: ${t[k]} built, ${loose[i][k]} unbuilt`);
    }
  });
  assert.equal(treePairs(frozen, 8).length, PAIR_STRIDE);
});

test('Tree Line on Bardwell, built as the shell builds it: no throw, the same pairs, and one flown between counts', () => {
  const { doc } = normalize(bardwellDocument());
  const { placed } = seatDocument(doc);
  placeSolids(bardwellLayout().parts, 0, 0, 0, 0, 'quarter', placed.solids, placed.stats);
  const loose = new Colliders();
  addSolids(loose, placed.solids);
  const col = new Colliders();
  addSolids(col, placed.solids);
  col.build();
  const lesson = lessonById('px-3').objectives[1];
  const want = treePairs(trunksOf(loose), lesson.gap).length / PAIR_STRIDE;
  /* The controller's own read (src/career/controller.js newRun): the
   * shell's colliders, through trunksOf, when the objective first asks. */
  const run = createRun({ ...lessonById('px-3'), objectives: [lesson] }, {
    W: 160, D: 160, treePairs: (gap) => treePairs(trunksOf(col), gap),
  });
  const pairs = treePairs(trunksOf(col), lesson.gap);
  assert.equal(pairs.length / PAIR_STRIDE, want, 'the built colliders hold the same pairs');
  assert.ok(want >= 350, `${want} pairs`);
  const i = 0;
  const mx = (pairs[i] + pairs[i + 3]) / 2;
  const mz = (pairs[i + 1] + pairs[i + 4]) / 2;
  const nx = -(pairs[i + 4] - pairs[i + 1]);
  const nz = pairs[i + 3] - pairs[i];
  const len = Math.hypot(nx, nz);
  const y = pairs[i + 6] + 1.5;
  assert.doesNotThrow(() => {
    run.frame(frame(0, v(mx + (2 * nx) / len, y, mz + (2 * nz) / len), v(mx - (2 * nx) / len, y, mz - (2 * nz) / len)));
  });
  assert.equal(run.status().current.state.n, 1);
});
