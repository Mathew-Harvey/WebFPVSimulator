/*
 * earth-check.js: the real places (src/maps/earth/), without a browser.
 *
 * What it holds: every building a recipe was written for is in the place's
 * own data; nothing drawn has a number missing; the solids fit the world's
 * shape limit; the start is clear and High Street can be flown end to end;
 * a pilot can fly under a verandah and into a loggia; what is drawn of the
 * walls, roofs and verandahs has a solid behind it, so nobody flies through
 * a building; and the same place comes out the same twice.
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
import { layout } from '../src/maps/earth/plan.js';
import { LOOKS } from '../src/maps/earth/looks/fremantle.js';
import { MAPS } from '../src/maps/registry.js';

/* The five inch's sweep radius, as squad-check.js has it. */
const CRAFT_R = 0.18;
const WORLD_MAX_SHAPES = 49152;
const CELL = 4;

let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) {
    failed += 1;
  }
};

const place = JSON.parse(readFileSync(new URL('../src/maps/earth/places/fremantle.json', import.meta.url)));
const { S, I } = layout(place, LOOKS);
const solids = I.P.list;

const cells = new Map();
for (const p of solids) {
  const lo = p.t === 'box' ? p.lo : p.a.map((v, i) => Math.min(v, p.b[i]) - p.r);
  const hi = p.t === 'box' ? p.hi : p.a.map((v, i) => Math.max(v, p.b[i]) + p.r);
  for (let i = Math.floor(lo[0] / CELL); i <= Math.floor(hi[0] / CELL); i += 1) {
    for (let k = Math.floor(lo[2] / CELL); k <= Math.floor(hi[2] / CELL); k += 1) {
      const key = `${i},${k}`;
      (cells.get(key) || cells.set(key, []).get(key)).push(p);
    }
  }
}

function dist(p, q) {
  if (p.t === 'box') {
    return Math.hypot(...q.map((v, i) => Math.max(p.lo[i] - v, 0, v - p.hi[i])));
  }
  const d = p.b.map((v, i) => v - p.a[i]);
  const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = l2 ? Math.max(0, Math.min(1, d.reduce((s, v, i) => s + v * (q[i] - p.a[i]), 0) / l2)) : 0;
  return Math.max(0, Math.hypot(...q.map((v, i) => p.a[i] + d[i] * t - v)) - p.r);
}

function near(q, r) {
  for (let i = Math.floor((q[0] - r) / CELL); i <= Math.floor((q[0] + r) / CELL); i += 1) {
    for (let k = Math.floor((q[2] - r) / CELL); k <= Math.floor((q[2] + r) / CELL); k += 1) {
      for (const p of cells.get(`${i},${k}`) || []) {
        if (dist(p, q) < r) {
          return p;
        }
      }
    }
  }
  return null;
}

/* The first thing a five inch meets on a straight line, or null. */
function flies(a, b) {
  const n = Math.ceil(Math.hypot(...a.map((v, i) => b[i] - v)) / 0.1);
  for (let i = 0; i <= n; i += 1) {
    const q = a.map((v, j) => v + ((b[j] - v) * i) / n);
    if (near(q, CRAFT_R)) {
      return q.map((v) => v.toFixed(1)).join(', ');
    }
  }
  return null;
}

say(MAPS.some((m) => m.id === 'earth'), 'the place is in the registry');
const ids = new Set(place.buildings.map((b) => b.id));
const lost = Object.keys(LOOKS).filter((id) => !ids.has(id));
say(!lost.length, 'every recipe has its building', lost.join(' ') || `${Object.keys(LOOKS).length} of ${ids.size}`);
let bad = 0;
for (const b of S.bins.values()) {
  bad += b.pos.reduce((n, v) => n + !Number.isFinite(v), 0);
}
say(!bad, 'every drawn corner is a number', `${bad} are not`);
say(solids.length < WORLD_MAX_SHAPES, 'the solids fit the world', `${solids.length}`);
const upside = solids.filter((p) => p.t === 'box' && p.lo.some((v, i) => !(p.hi[i] > v)));
say(!upside.length, 'every box has a size', upside.slice(0, 3).map((p) => JSON.stringify([p.lo, p.hi])).join(' '));

say(!flies([-48, 0.3, -3], [-48, 40, -3]), 'the start is clear to the sky', flies([-48, 0.3, -3], [-48, 40, -3]) || '');
const line = flies([-125, 2.5, -4], [200, 2.5, -4]);
say(!line, 'High Street is clear from end to end at 2.5 m', line || '');

const LINES = [
  { name: 'under the P&O Hotel verandah', a: [-60, 2, 2], b: [-30, 2, 2] },
  { name: 'along the P&O Hotel balcony', a: [-60, 5.2, 2], b: [-30, 5.2, 2] },
  { name: 'into the Cleopatra Hotel, ground floor', a: [-30, 1.5, -6], b: [-30, 1.5, -13] },
  { name: 'along inside it', a: [-32, 1.5, -13.2], b: [-27, 1.5, -13.2] },
  { name: 'out of its middle arch upstairs', a: [-30, 6.3, -13], b: [-30, 6.3, -6] },
];
for (const l of LINES) {
  const hit = flies(l.a, l.b);
  say(!hit, l.name, hit || '');
}

/* Walls, roofs and floors: a thing drawn as big as a window has a solid
 * within a hand of it, or is the ground. Glazing bars and mouldings are `fine`
 * and left out, and so are the fronts that stand in from far off. */
let seen = 0;
const holes = [];
for (const b of S.bins.values()) {
  if (b.fine || b.far) {
    continue;
  }
  for (let t = 0; t < b.pos.length; t += 9) {
    const [a, c, d] = [0, 3, 6].map((o) => b.pos.slice(t + o, t + o + 3));
    const u = c.map((v, i) => v - a[i]);
    const w = d.map((v, i) => v - a[i]);
    if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2 < 0.5) {
      continue;
    }
    seen += 1;
    const q = a.map((v, i) => (v + c[i] + d[i]) / 3);
    if (q[1] > 0.3 && !near(q, 0.3)) {
      holes.push([b.mat, ...q.map((v) => v.toFixed(1))].join(' '));
    }
  }
}
say(!holes.length, 'what is drawn is solid', `${holes.length} of ${seen} are not${holes.length ? `: ${holes.filter((h, i) => i % Math.ceil(holes.length / 12) === 0).join(' | ')}` : ''}`);

const again = layout(place, LOOKS);
say(JSON.stringify(again.I.P.list) === JSON.stringify(solids) && again.S.count() === S.count(), 'the same place twice is the same place');

console.log(failed ? `${failed} failed` : 'all pass');
process.exit(failed ? 1 : 0);
