/*
 * cedar-check.js: Kodama Onsen (src/maps/cedar/), proved buildable and
 * flyable in plain Node, the way scripts/sunny-check.js proves Sunnyfield,
 * whose sweeps and gap rule these are.
 *
 *   1. layout     every part finite, every colour one of the place's family
 *                 (src/props/cedar.js) and every one of the family drawn,
 *                 the forest dense, and two builds the same to the bit
 *   2. placed     the document normalizes with no repairs, the place goes
 *                 in as the built map puts it in, the start is seated on
 *                 the car park and a ball a metre across over it is clear,
 *                 and the shapes are under the module's limits
 *   3. lines      lines a pilot flies, swept with a ball twice the craft's
 *                 radius: up the approach through every torii and the
 *                 tunnel, under the red bridge, down the stream, along the
 *                 guest corridor, under the watari, through the kura
 *   4. gaps       every named gap's window clear of every solid by the
 *                 craft's radius, and its opening wider and taller than
 *                 the gap rule
 *   5. slots      the gap rule inside the place's own boxes
 *   6. crowns     under every cedar's crown, beside the trunk where a craft
 *                 fits, nothing solid hangs below the needles drawn: the
 *                 whorl rebuilt from src/props/kit.js's own numbers, placed
 *                 as src/maps/cedar/index.js draws it (bug-813cc0f4)
 *
 * Usage: node scripts/cedar-check.js
 *
 * A threshold here is never widened to make a line pass (CLAUDE.md); the
 * argument goes in PROGRESS.md.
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

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cedarLayout, cedarGaps, worldAt, SPAWN, W, D } from '../src/maps/cedar/plan.js';
import { cedarDocument } from '../src/maps/cedar/yard.js';
import { SANDO, GREAT, LINE, TUNNEL, STREAM, RED_BRIDGE } from '../src/maps/cedar/shrine.js';
import { MAIN, CORRIDOR, WATARI, KURA } from '../src/maps/cedar/ryokan.js';
import { MATERIALS } from '../src/props/cedar.js';
import { GAP_MIN } from '../src/props/parts.js';
import { placeSolids } from '../src/props/solids.js';
import { normalize } from '../src/trackbuilder/model.js';
import { seatDocument, indexTops, topUnder } from '../src/maps/built/place.js';
import { CRAFT_WORLD_R } from '../src/game/collide.js';
import { sincos } from '../src/props/trig.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
let failures = 0;

function check(name, ok, detail = '') {
  if (!ok) {
    failures += 1;
  }
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const r3 = (v) => Math.round(v * 1000) / 1000;
/* The swept ball: twice the craft's radius. */
const BALL = 2 * CRAFT_WORLD_R;
/* The inset cedarGaps() takes off every side of an opening (its M). */
const INSET = 0.3;
/* Trees the forest must hold for its gaps to be the flight lines: the
 * owner's "much more trees". Pinned below the first cut's count so a
 * later clearing that thins it shows up here. */
const TREES_MIN = 2000;

/* ------------------------------------------------------------------ */
/* Geometry, as sunny-check.js has it                                  */
/* ------------------------------------------------------------------ */

function boxDist(b, p) {
  const dx = Math.max(b[0] - p[0], 0, p[0] - b[3]);
  const dy = Math.max(b[1] - p[1], 0, p[1] - b[4]);
  const dz = Math.max(b[2] - p[2], 0, p[2] - b[5]);
  return Math.hypot(dx, dy, dz);
}

function segDist(c, p) {
  const ab = [c[3] - c[0], c[4] - c[1], c[5] - c[2]];
  const ap = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  const L = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  const t = L > 0 ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L)) : 0;
  return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - c[6];
}

function hitAt(solids, p, r) {
  for (const s of solids) {
    const d = s.box ? boxDist(s.box, p) : segDist(s.cap, p);
    if (d < r) {
      return s;
    }
  }
  return null;
}

function gridOf(solids, cell = 4) {
  const map = new Map();
  const key = (i, k) => `${i},${k}`;
  for (const s of solids) {
    const b = s.box ?? [
      Math.min(s.cap[0], s.cap[3]) - s.cap[6], 0, Math.min(s.cap[2], s.cap[5]) - s.cap[6],
      Math.max(s.cap[0], s.cap[3]) + s.cap[6], 0, Math.max(s.cap[2], s.cap[5]) + s.cap[6],
    ];
    for (let i = Math.floor(b[0] / cell); i <= Math.floor(b[3] / cell); i += 1) {
      for (let k = Math.floor(b[2] / cell); k <= Math.floor(b[5] / cell); k += 1) {
        const kk = key(i, k);
        if (!map.has(kk)) {
          map.set(kk, []);
        }
        map.get(kk).push(s);
      }
    }
  }
  return (p) => {
    const out = new Set();
    for (let i = Math.floor((p[0] - 2) / cell); i <= Math.floor((p[0] + 2) / cell); i += 1) {
      for (let k = Math.floor((p[2] - 2) / cell); k <= Math.floor((p[2] + 2) / cell); k += 1) {
        for (const s of map.get(key(i, k)) ?? []) {
          out.add(s);
        }
      }
    }
    return [...out];
  };
}

/* ------------------------------------------------------------------ */
/* 1. The layout                                                       */
/* ------------------------------------------------------------------ */

function hashOf(L) {
  const h = createHash('sha256');
  const buf = new Float64Array(1);
  const num = (v) => {
    buf[0] = v;
    h.update(Buffer.from(buf.buffer));
  };
  for (const p of L.parts) {
    h.update(`${p.t}|${p.m}|${p.solid}|${p.draw}|${p.kind}`);
    for (const v of p.t === 'box' ? [...p.lo, ...p.hi] : [...p.a, ...p.b, p.r]) {
      num(v);
    }
  }
  for (const q of L.T.prisms) {
    h.update(`${q.m}|${q.axis}`);
    for (const v of [...q.profile.flat(), q.e0, q.e1]) {
      num(v);
    }
  }
  for (const t of L.T.trees) {
    for (const v of [t.px, t.py, t.H, t.r]) {
      num(v);
    }
  }
  return h.digest('hex');
}

function layoutBlock() {
  console.log('\n1. layout');
  const L = cedarLayout();
  const { parts, T } = L;
  const nums = (p) => (p.t === 'box' ? [...p.lo, ...p.hi] : [...p.a, ...p.b, p.r]);
  const bad = parts.filter((p) => nums(p).some((v) => !Number.isFinite(v)));
  const badDrawn = [
    ...T.prisms.map((q) => [...q.profile.flat(), q.e0, q.e1]),
    ...T.cyls.map((c) => [...c.a, ...c.b, c.r]),
    ...T.wires.map((w) => [...w.a, ...w.b, w.sag, w.r]),
    ...T.trees.map((t) => [t.px, t.py, t.H, t.r]),
  ].filter((v) => v.some((x) => !Number.isFinite(x)));
  check('every part and every drawn shape is finite', bad.length + badDrawn.length === 0,
    `${parts.length} parts, ${bad.length + badDrawn.length} with a non-finite number`);
  const lists = [parts.filter((p) => p.draw), T.cyls, T.prisms, T.discs, T.balls, T.cones, T.tori, T.frusta, T.wires];
  const colours = new Set(lists.flatMap((l) => l.map((x) => x.m)));
  const foreign = [...colours].filter((m) => !MATERIALS[m]);
  check('every colour the place draws is one of src/props/cedar.js', foreign.length === 0, foreign.join(', ') || `${colours.size} colours`);
  const unused = Object.keys(MATERIALS).filter((m) => !colours.has(m));
  check('every colour of the family is drawn', unused.length === 0, unused.join(', ') || 'all drawn');
  check(`the forest holds at least ${TREES_MIN} cedars`, T.trees.length >= TREES_MIN, `${T.trees.length}`);
  const a = hashOf(L);
  const b = hashOf(cedarLayout());
  check('two builds are the same to the bit', a === b, a.slice(0, 16));
  console.log(`        ${parts.filter((p) => p.solid).length} solids, ${parts.filter((p) => p.draw).length} drawn parts, ${T.trees.length} trees, ${T.wires.length} wires`);
  return L;
}

/* ------------------------------------------------------------------ */
/* 2. Placed as the built map places it                                */
/* ------------------------------------------------------------------ */

async function worldLimits() {
  const src = await readFile(join(root, 'src/native/world.c'), 'utf8');
  const def = (name) => {
    const m = src.match(new RegExp(`#define ${name} \\(?([0-9.]+)(?: << ([0-9]+))?`));
    if (!m) {
      throw new Error(`src/native/world.c has no ${name}`);
    }
    return m[2] ? Number(m[1]) * 2 ** Number(m[2]) : Number(m[1]);
  };
  return { shapes: def('WORLD_MAX_SHAPES') };
}

async function placedBlock(L) {
  console.log('\n2. placed');
  const { doc, repairs } = normalize(cedarDocument());
  check('the document normalizes with no repairs', repairs.length === 0, repairs.join(' | ') || `${doc.elements.length} elements`);
  const { placed } = seatDocument(doc);
  /* addExtra in src/maps/built/index.js, restated. */
  const first = placed.solids.length;
  placeSolids(L.parts, 0, 0, 0, 0, 'quarter', placed.solids, placed.stats);
  const own = placed.solids.slice(first);
  placed.tops = indexTops(placed.solids);
  const sp = placed.spawn;
  sp.y = topUnder(placed.tops, sp.x, sp.z, sp.base);
  check('the start is the pads', sp.from === 'pads', sp.from);
  check('the start is seated on the car park', Math.abs(sp.y - SPAWN.h) < 0.05, `${r3(sp.y)} m`);
  check('nothing inflated', (placed.stats.inflated || 0) === 0, `${placed.stats.inflated || 0}`);
  const near = gridOf(placed.solids);
  const over = [sp.x, sp.y + 0.6, sp.z];
  const hit = hitAt(near(over), over, 0.5);
  check('a ball a metre across over the start is clear', !hit, hit ? hit.name : 'clear');
  const lim = await worldLimits();
  check(`the map's ${placed.solids.length} shapes are under world.c's WORLD_MAX_SHAPES`, placed.solids.length < lim.shapes, `${lim.shapes}`);
  return { placed, near, own };
}

/* ------------------------------------------------------------------ */
/* 3. Lines                                                            */
/* ------------------------------------------------------------------ */

const LINES = [
  ['up the approach at 1.2 m: the great torii, the line, the tunnel', [[SANDO.px, GREAT.py - 6, 1.2], [SANDO.px, TUNNEL.y0 + TUNNEL.n * TUNNEL.step + 2, 1.2]]],
  ['up the line at the nuki\'s height less a metre', [[SANDO.px, LINE.y0 - 4, LINE.H * 0.64 - 1], [SANDO.px, LINE.y0 + LINE.n * LINE.step, LINE.H * 0.64 - 1]]],
  ['under the red bridge, along the stream', [[SANDO.px - 12, (STREAM.y0 + STREAM.y1) / 2, (STREAM.bed + RED_BRIDGE.h0) / 2 - 0.1], [SANDO.px + 12, (STREAM.y0 + STREAM.y1) / 2, (STREAM.bed + RED_BRIDGE.h0) / 2 - 0.1]]],
  ['along the guest corridor, end to end', [[MAIN.x0 - 3, (CORRIDOR.w0 + CORRIDOR.w1) / 2, (CORRIDOR.h0 + CORRIDOR.h1) / 2], [MAIN.x1 + 3, (CORRIDOR.w0 + CORRIDOR.w1) / 2, (CORRIDOR.h0 + CORRIDOR.h1) / 2]]],
  ['under the watari, west to east', [[WATARI.x0 - 4, (WATARI.posts[0] + WATARI.posts[1]) / 2, 1.5], [WATARI.x1 + 4, (WATARI.posts[0] + WATARI.posts[1]) / 2, 1.5]]],
  ['in at the kura\'s window', [[(KURA.win.x0 + KURA.win.x1) / 2, KURA.y0 - 4, (KURA.win.h0 + KURA.win.h1) / 2], [(KURA.win.x0 + KURA.win.x1) / 2, KURA.y0 + 1, (KURA.win.h0 + KURA.win.h1) / 2]]],
];

function linesBlock(near) {
  console.log(`\n3. lines, swept with a ball of ${r3(BALL)} m`);
  const step = 0.05;
  for (const [name, pts] of LINES) {
    let hit = null;
    let at = null;
    for (let i = 0; i + 1 < pts.length && !hit; i += 1) {
      const a = worldAt(...pts[i]);
      const b = worldAt(...pts[i + 1]);
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step));
      for (let k = 0; k <= n && !hit; k += 1) {
        const t = k / n;
        const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        hit = hitAt(near(p), p, BALL);
        if (hit) {
          at = pts[i].map((v, j) => r3(v + (pts[i + 1][j] - v) * t));
        }
      }
    }
    check(name, !hit, hit ? `${hit.name || hit.kind} at plan ${JSON.stringify(at)}` : 'clear');
  }
}

/* ------------------------------------------------------------------ */
/* 4. The named gaps                                                   */
/* ------------------------------------------------------------------ */

function gapsBlock(placed, near) {
  console.log('\n4. gaps');
  const named = cedarGaps();
  check('every named gap is in the document', placed.zones.length === named.length, `${placed.zones.length} of ${named.length}`);
  for (const z of placed.zones) {
    const sc = sincos(z.yaw, { s: 0, c: 0 });
    const across = [-sc.s, 0, -sc.c];
    let hit = null;
    for (let i = 0; i <= 8 && !hit; i += 1) {
      for (let j = 0; j <= 8 && !hit; j += 1) {
        const u = (i / 8 - 0.5) * z.w;
        const v = (j / 8) * z.h;
        const p = [z.x + across[0] * u, z.y + v, z.z + across[2] * u];
        hit = hitAt(near(p), p, CRAFT_WORLD_R);
      }
    }
    check(`${z.name} is clear by the craft's radius`, !hit, hit ? hit.name || hit.kind : `${r3(z.w)} by ${r3(z.h)} m`);
    const ow = z.w + 2 * INSET;
    const oh = z.h + 2 * INSET;
    check(`${z.name}'s opening is wider and taller than the gap rule`, ow >= GAP_MIN && oh >= GAP_MIN, `${r3(ow)} by ${r3(oh)} m, the rule ${GAP_MIN}`);
  }
}

/* ------------------------------------------------------------------ */
/* 5. Slots                                                            */
/* ------------------------------------------------------------------ */

/*
 * Two of the place's boxes facing each other: apart along one axis by less
 * than the gap rule and more than the craft is wide, overlapping along the
 * other two by at least twice the craft's width, and nothing solid at the
 * middle of the space between them: a slot a pilot would try and could
 * not pass. bardwell-check.js's rule, without its allowances.
 */
function slotsOf(solids) {
  const boxes = solids.filter((s) => s.box);
  const near = gridOf(solids);
  const inside = (p, skip) => near(p).some((q) => q !== skip[0] && q !== skip[1]
    && (q.box ? boxDist(q.box, p) === 0 : segDist(q.cap, p) <= 0));
  const grid = gridOf(boxes, 8);
  const out = [];
  boxes.forEach((A, i) => {
    const a = A.box;
    const c = [(a[0] + a[3]) / 2, 0, (a[2] + a[5]) / 2];
    for (const B of grid(c)) {
      if (boxes.indexOf(B) <= i) {
        continue;
      }
      const b = B.box;
      const sep = [0, 1, 2].map((k) => Math.max(0, b[k] - a[k + 3], a[k] - b[k + 3]));
      if (sep.filter((v) => v > 1e-6).length !== 1) {
        continue;
      }
      const k = sep.findIndex((v) => v > 1e-6);
      if (sep[k] < 2 * CRAFT_WORLD_R || sep[k] >= GAP_MIN) {
        continue;
      }
      const others = [0, 1, 2].filter((m) => m !== k);
      if (others.some((m) => Math.min(a[m + 3], b[m + 3]) - Math.max(a[m], b[m]) < 4 * CRAFT_WORLD_R)) {
        continue;
      }
      const mid = [0, 1, 2].map((m) => (m === k
        ? (a[m + 3] < b[m] ? (a[m + 3] + b[m]) / 2 : (b[m + 3] + a[m]) / 2)
        : (Math.max(a[m], b[m]) + Math.min(a[m + 3], b[m + 3])) / 2));
      if (inside(mid, [A, B])) {
        continue;
      }
      out.push({ a: A.name, b: B.name, w: sep[k], axis: ['x', 'up', 'z'][k], mid });
    }
  });
  return out;
}

function slotsBlock(own) {
  console.log('\n5. slots');
  const found = slotsOf(own);
  const at = (p) => `plan ${JSON.stringify([r3(p[0] + W / 2), r3(D / 2 - p[2]), r3(p[1])])}`;
  check(`no slot between ${r3(2 * CRAFT_WORLD_R)} and ${GAP_MIN} m between two of the place's boxes`, found.length === 0,
    found.length ? `${found.length}: ${found.slice(0, 60).map((f) => `${f.a} and ${f.b}, ${r3(f.w)} m ${f.axis}, ${at(f.mid)}`).join('; ')}` : `${own.filter((s) => s.box).length} boxes`);
}

/* ------------------------------------------------------------------ */
/* 6. Crowns                                                           */
/* ------------------------------------------------------------------ */

/*
 * THE NEEDLES ARE WHERE THE SOLID IS. bug-813cc0f4, on this map, a pilot on
 * the keys: "these trees are broken", "ended up bailing on the leaves".
 *
 * Each tier of a cedar is solid as a capsule up its axis (crownSolid in
 * src/maps/cedar/forest.js, the town's cone rule), and the capsule's foot
 * reaches the tier's base at the axis, as it did in the flat bottomed cone
 * it was sized in. Since 2026-11-01 the tier is drawn as the kit's whorl
 * (whorlGeometry in src/props/kit.js), whose underside is a fan from the
 * rim to a centre at UNDER_Y of the tier's height. That centre stood at
 * 0.24, so under every crown the needles were drawn 0.9 to 2.3 m above
 * where the solid began: a craft climbing beside a trunk hit a ceiling of
 * air a body length under the branches it could see. Measured on all 2190
 * trees, and in the real shell, where the frame loop's own query answered
 * `canopy` 0.9 to 1.7 m under the first thing drawn.
 *
 * The whorl is rebuilt here from the kit's own numbers, read off its
 * source because the kit imports three.js, which plain Node does not have
 * (scripts/towers-check.js reads its colours the same way), and placed as
 * drawTrees places it: at the tier's height on the tree's axis, turned by
 * its spin, scaled by its radius, height and ellipse. A guard throws if
 * either file stops saying what is restated here, so the rebuild cannot
 * drift from the drawing without this check noticing.
 *
 * The test is under each tree's lowest crown, from the trunk's solid plus
 * the craft's radius (nearer the axis than that the trunk is what a craft
 * meets) out to the canopy's radius, every centimetre and every five
 * degrees: the underside drawn there is at or below the solid's bottom.
 */
async function whorlNumbers() {
  const kit = await readFile(join(root, 'src/props/kit.js'), 'utf8');
  const num = (name) => {
    const m = kit.match(new RegExp(`^const ${name} = (-?[0-9.]+);`, 'm'));
    if (!m) {
      throw new Error(`src/props/kit.js has no const ${name}: restate the whorl in scripts/cedar-check.js`);
    }
    return Number(m[1]);
  };
  if (!/export function coniferPoints\(seg\) \{\s*return Math\.max\(3, Math\.floor\(seg \/ 2\)\);/.test(kit)
    || !/const rimR = \(i\) => \(i % 2 \? tip \* NOTCH_K : tip\);/.test(kit)
    || !/const rimY = \(i\) => \(i % 2 \? NOTCH_Y : 0\);/.test(kit)
    || !/pos\.push\(0, UNDER_Y, 0\);/.test(kit)) {
    throw new Error('src/props/kit.js builds its whorl differently: restate it in scripts/cedar-check.js');
  }
  const index = await readFile(join(root, 'src/maps/cedar/index.js'), 'utf8');
  const seg = index.match(/whorlGeometry\(coniferPoints\((\d+)\)\)/);
  if (!seg || !/_s\.set\(w\.r, w\.h, w\.r \* w\.ell\);/.test(index) || !/_q\.setFromAxisAngle\(_up, w\.spin\);/.test(index)) {
    throw new Error('src/maps/cedar/index.js draws its whorls differently: restate it in scripts/cedar-check.js');
  }
  const points = Math.max(3, Math.floor(Number(seg[1]) / 2));
  const NOTCH_K = num('NOTCH_K');
  const NOTCH_Y = num('NOTCH_Y');
  const a = Math.PI / points;
  const f = (NOTCH_K * Math.sin(a)) / Math.hypot(1 - NOTCH_K * Math.cos(a), NOTCH_K * Math.sin(a));
  const tip = num('HOLD') / f;
  const rim = [];
  for (let i = 0; i < 2 * points; i += 1) {
    const ang = (i / (2 * points)) * Math.PI * 2;
    const R = i % 2 ? tip * NOTCH_K : tip;
    rim.push([Math.cos(ang) * R, i % 2 ? NOTCH_Y : 0, Math.sin(ang) * R]);
  }
  return { rim, under: num('UNDER_Y') };
}

/* The unit whorl's underside at plan (u, w), as a share of its height, or
 * null outside its rim: the fan triangle from the centre to the two rim
 * points either side of the direction. */
function undersideOf(W, u, w) {
  const n = W.rim.length;
  for (let i = 0; i < n; i += 1) {
    const A = W.rim[i];
    const B = W.rim[(i + 1) % n];
    const det = A[0] * B[2] - A[2] * B[0];
    const al = (u * B[2] - w * B[0]) / det;
    const be = (A[0] * w - A[2] * u) / det;
    if (al >= -1e-9 && be >= -1e-9) {
      return al + be > 1 + 1e-9 ? null : W.under + al * (A[1] - W.under) + be * (B[1] - W.under);
    }
  }
  return null;
}

async function crownsBlock(L) {
  console.log('\n6. crowns');
  const W = await whorlNumbers();
  const key = (x, z) => `${x.toFixed(6)},${z.toFixed(6)}`;
  const byAxis = new Map();
  for (const p of L.parts) {
    if (p.t === 'cap' && (p.kind === 'canopy' || p.kind === 'tree') && p.a[0] === p.b[0] && p.a[2] === p.b[2]) {
      const k = key(p.a[0], p.a[2]);
      if (!byAxis.has(k)) {
        byAxis.set(k, []);
      }
      byAxis.get(k).push(p);
    }
  }
  let worst = -Infinity;
  let where = '';
  let under = 0;
  let missing = 0;
  for (const t of L.T.trees) {
    const [x, , z] = worldAt(t.px, t.py, 0);
    const caps = byAxis.get(key(x, z)) ?? [];
    const trunk = caps.find((p) => p.kind === 'tree');
    const crowns = caps.filter((p) => p.kind === 'canopy');
    if (!trunk || !crowns.length) {
      missing += 1;
      continue;
    }
    /* The lowest crown solid: its foot is the lower end's centre less its radius. */
    const low = crowns.reduce((m, p) => (Math.min(p.a[1], p.b[1]) < Math.min(m.a[1], m.b[1]) ? p : m));
    const c0 = Math.min(low.a[1], low.b[1]);
    const whorls = [...t.tiers, t.leader];
    let gap = -Infinity;
    let at = null;
    for (let d = trunk.r + CRAFT_WORLD_R; d < low.r; d += 0.01) {
      const solidBottom = c0 - Math.sqrt(low.r * low.r - d * d);
      for (let k = 0; k < 72; k += 1) {
        const th = (k / 72) * Math.PI * 2;
        const dx = d * Math.cos(th);
        const dz = d * Math.sin(th);
        let drawn = Infinity;
        for (const w of whorls) {
          const c = Math.cos(w.spin);
          const s = Math.sin(w.spin);
          const v = undersideOf(W, (c * dx - s * dz) / w.r, (s * dx + c * dz) / (w.r * w.ell));
          if (v !== null && w.y + v * w.h < drawn) {
            drawn = w.y + v * w.h;
          }
        }
        if (drawn - solidBottom > gap) {
          gap = drawn - solidBottom;
          at = { d, y: solidBottom };
        }
      }
    }
    if (gap > 1e-6) {
      under += 1;
    }
    if (gap > worst) {
      worst = gap;
      where = `plan ${JSON.stringify([r3(t.px), r3(t.py)])}, ${r3(at.d)} m from the axis at ${r3(at.y)} m`;
    }
  }
  check('every cedar has a trunk and a crown solid on its axis', missing === 0, `${L.T.trees.length - missing} of ${L.T.trees.length}`);
  check('under every crown, beside the trunk where a craft fits, nothing solid hangs below the needles drawn', under === 0,
    `${under} of ${L.T.trees.length} trees hang under, the most ${r3(worst)} m (${where}); the kit's UNDER_Y ${W.under}`);
}

async function main() {
  console.log('Kodama Onsen');
  const L = layoutBlock();
  const { placed, near, own } = await placedBlock(L);
  linesBlock(near);
  gapsBlock(placed, near);
  slotsBlock(own);
  await crownsBlock(L);
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exitCode = failures ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
