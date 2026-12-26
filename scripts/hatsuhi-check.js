/*
 * hatsuhi-check.js: Hatsuhi Shrine (src/maps/hatsuhi/), the New Year map,
 * without a browser (npm run check:hatsuhi).
 *
 * What it holds, the owner's map rules among it (2026-11-01: "every gap
 * you can see is flyable, every solid collides"):
 *   - every named gap is air and clear for a five inch, and is in the
 *     map's document once, named, with points;
 *   - the torii tunnel is clear for the craft end to end, up the stair;
 *   - the stage's every lattice cell, between its posts and its nuki, is a
 *     window the craft fits through;
 *   - nothing solid sits over the start, and the start is on the ground;
 *   - every cedar's solid is inside its drawn tiers, every roof's solid
 *     inside its drawn roof, so a pilot never bounces off air;
 *   - every partner's mark hangs on a solid face, a few centimetres off it;
 *   - the registry lists it under its name, with a player's note, in
 *     season through January and leading the list then, before the North
 *     Pole while both are in season;
 *   - the solids fit well inside the world's shape limit.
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
  shrineLayout, shrineGaps, spawnAt, shrineMarkSpots, STAGE, T2, BRANDS, HIDDEN_KONEX,
} from '../src/maps/hatsuhi/plan.js';
import { hatsuhiDocument, HATSUHI_NAME } from '../src/maps/hatsuhi/yard.js';
import { MAPS, inSeason, seasonFirst, WORLD_ADDED } from '../src/maps/registry.js';

/* The five inch's sweep radius, as northpole-check.js has it. */
const CRAFT_R = 0.18;
const WORLD_MAX_SHAPES = 49152;

let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) {
    failed += 1;
  }
};

function segD2(px, py, pz, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 0 ? ((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return (a[0] + dx * t - px) ** 2 + (a[1] + dy * t - py) ** 2 + (a[2] + dz * t - pz) ** 2;
}

function hitter(solids) {
  return (x, y, z, r) => {
    for (const p of solids) {
      if (p.t === 'box') {
        const cx = Math.max(p.lo[0], Math.min(x, p.hi[0]));
        const cy = Math.max(p.lo[1], Math.min(y, p.hi[1]));
        const cz = Math.max(p.lo[2], Math.min(z, p.hi[2]));
        if ((cx - x) ** 2 + (cy - y) ** 2 + (cz - z) ** 2 < r * r) {
          return p;
        }
      } else if (p.t === 'cap') {
        if (segD2(x, y, z, p.a, p.b) < (p.r + r) ** 2) {
          return p;
        }
      } else {
        throw new Error(`a solid of a kind this check cannot test: ${p.t}`);
      }
    }
    return null;
  };
}

/* A window crossed along `along`, swept at a margin: a string naming the
 * first thing in it, or the number of points that were clear. */
function sweepWindow(hit, g, inset, r) {
  const hw = g.w / 2 - inset;
  const y0 = g.h0 + inset;
  const y1 = g.h1 - inset;
  let samples = 0;
  for (let s = -1; s <= 1 + 1e-9; s += 0.5) {
    for (let u = -hw; u <= hw + 1e-9; u += Math.min(0.25, Math.max(hw / 2, 0.01))) {
      for (let y = y0; y <= y1 + 1e-9; y += Math.min(0.25, (y1 - y0) / 4)) {
        const x = g.along === 'x' ? g.x + s : g.x + u;
        const z = g.along === 'x' ? g.z + u : g.z + s;
        samples += 1;
        const p = hit(x, y, z, r);
        if (p) {
          return `${p.name} at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;
        }
      }
    }
  }
  return samples;
}

console.log(`hatsuhi-check: ${HATSUHI_NAME}`);
const { parts, I } = shrineLayout();
const solids = parts.filter((p) => p.solid);
/* The gaps and lines are tested against everything solid near them; the
 * forest's thousands of capsules are far from all of them, so they are
 * filtered by a box round each test to keep the check quick. */
const near = (cx, cy, cz, R) => solids.filter((p) => {
  if (p.t === 'box') {
    return p.lo[0] - R < cx && p.hi[0] + R > cx && p.lo[1] - R < cy && p.hi[1] + R > cy && p.lo[2] - R < cz && p.hi[2] + R > cz;
  }
  const lo = [0, 1, 2].map((k) => Math.min(p.a[k], p.b[k]) - p.r);
  const hi = [0, 1, 2].map((k) => Math.max(p.a[k], p.b[k]) + p.r);
  return lo[0] - R < cx && hi[0] + R > cx && lo[1] - R < cy && hi[1] + R > cy && lo[2] - R < cz && hi[2] + R > cz;
});
console.log(`  parts ${parts.length}, solids ${solids.length}, roofs ${I.roofs.length}, cones ${I.cones.length}`);
say(solids.length < WORLD_MAX_SHAPES / 4, 'the solids fit well inside the world shape limit', `${solids.length} of ${WORLD_MAX_SHAPES}`);

/* THE REGISTRY AND THE SEASON. Local dates, as the menu reads them. */
const entry = MAPS.find((m) => m.id === 'hatsuhi');
say(Boolean(entry) && entry.name === HATSUHI_NAME, 'the registry lists it under its own name', entry ? entry.name : 'missing');
say(Boolean(entry) && entry.mode === 'freestyle' && entry.note && entry.note.length > 40, 'it is a freestyle world with a player note');
say(Boolean(entry) && !/\d\s?(m|mm|km|metres?)\b/.test(entry.note || '') && !/\d/.test(entry.note || ''), 'its note has no dev details');
say(Boolean(WORLD_ADDED.hatsuhi), 'it has the date it was added, for Newest');
const day = (m, d) => new Date(2027, m - 1, d, 12);
say(inSeason(entry, day(1, 1)) && inSeason(entry, day(1, 15)) && inSeason(entry, day(1, 31)), 'in season on 1, 15 and 31 January');
say(!inSeason(entry, new Date(2026, 11, 31, 12)) && !inSeason(entry, day(2, 1)) && !inSeason(entry, day(7, 1)), 'out of season on New Year\'s Eve, 1 February and in July');
const free = MAPS.filter((m) => m.mode === 'freestyle');
say(seasonFirst(free, day(1, 3))[0].id === 'hatsuhi' && seasonFirst(free, day(1, 3))[1].id === 'northpole', 'on 3 January it leads the freestyle list, the North Pole second');
say(seasonFirst(free, day(1, 20))[0].id === 'hatsuhi', 'on 20 January it leads alone');
say(seasonFirst(free, new Date(2026, 11, 20, 12))[0].id === 'northpole', 'before Christmas the North Pole still leads');

/* THE GAPS */
for (const g of shrineGaps()) {
  const hit = hitter(near(g.x, (g.h0 + g.h1) / 2, g.z, g.w / 2 + (g.h1 - g.h0) / 2 + 3));
  const air = sweepWindow(hit, g, 0, 0);
  say(typeof air === 'number', `${g.name}'s window is air, ${g.w.toFixed(2)} by ${(g.h1 - g.h0).toFixed(1)} m`, typeof air === 'number' ? `${air} points` : air);
  const flown = sweepWindow(hit, g, CRAFT_R, CRAFT_R);
  say(typeof flown === 'number' && g.w > 2 * CRAFT_R + 0.3 && g.h1 - g.h0 > 2 * CRAFT_R + 0.3, `${g.name} (${g.points}) is clear for the craft`, typeof flown === 'number' ? `${flown} points` : flown);
}
const doc = hatsuhiDocument();
const named = doc.elements.filter((e) => e.type === 'gap');
say(named.length === shrineGaps().length && named.every((e) => e.name && e.points > 0), 'every gap is in the document, named, with points', `${named.length}`);
say(new Set(named.map((e) => e.name)).size === named.length, 'no two gaps share a name');
say(JSON.stringify(doc) === JSON.stringify(hatsuhiDocument()), 'the document is the same every time it is made');
say(doc.elements.filter((e) => e.type === 'startPads').length === 1 && doc.elements.filter((e) => e.type === 'balloonChase').length === 1, 'one start and one balloon chase');

/* THE TUNNEL, end to end inside a tube */
for (const L of I.lines) {
  const mid = L.a.map((q, i) => (q + L.b[i]) / 2);
  const len = Math.hypot(L.b[0] - L.a[0], L.b[1] - L.a[1], L.b[2] - L.a[2]);
  const hit = hitter(near(mid[0], mid[1], mid[2], len / 2 + 3));
  let blocked = null;
  const steps = Math.ceil(len / 0.2);
  for (let i = 0; i <= steps && !blocked; i += 1) {
    const t = i / steps;
    const c = L.a.map((q, k) => q + (L.b[k] - q) * t);
    const off = L.r - CRAFT_R;
    for (const [dx, dy, dz] of [[0, 0, 0], [off, 0, 0], [-off, 0, 0], [0, off, 0], [0, -off, 0], [0, 0, off], [0, 0, -off]]) {
      const p = hit(c[0] + dx, c[1] + dy, c[2] + dz, CRAFT_R);
      if (p) {
        blocked = `${p.name} at ${(c[0] + dx).toFixed(1)}, ${(c[1] + dy).toFixed(1)}, ${(c[2] + dz).toFixed(1)}`;
        break;
      }
    }
  }
  say(!blocked, `${L.name} is clear for the craft end to end, ${len.toFixed(0)} m`, blocked || '');
}
say(I.lines.filter((l) => l.name.startsWith('TORII TUNNEL')).length === 3, 'the tunnel is measured in its three runs');

/* THE STAGE: every lattice cell a window */
{
  const s = STAGE;
  const hit = hitter(near((s.x0 + s.x1) / 2, T2 / 2, (s.z0 + s.z1) / 2, 30));
  const bands = [[0.6, s.levels[0]], ...s.levels.map((y, i) => [y + s.beam, i + 1 < s.levels.length ? s.levels[i + 1] : T2 - 0.6])];
  let cells = 0;
  let shut = '';
  for (let i = 0; i + 1 < s.cols.length; i += 1) {
    for (let j = 0; j + 1 < s.rows.length; j += 1) {
      for (const [y0, y1] of bands) {
        const x = (s.cols[i] + s.cols[i + 1]) / 2;
        const z = (s.rows[j] + s.rows[j + 1]) / 2;
        const p = hit(x, (y0 + y1) / 2, z, Math.min(0.9, (y1 - y0) / 2 - 0.05));
        cells += 1;
        if (p && !shut) {
          shut = `${p.name} at ${x}, ${((y0 + y1) / 2).toFixed(1)}, ${z}`;
        }
      }
    }
  }
  say(!shut, `every cell of the stage's lattice is open for the craft (${cells} cells)`, shut);
}

/* THE START */
{
  const sp = spawnAt();
  const hit = hitter(near(sp.x, 1, sp.z, 6));
  let over = null;
  for (let dx = -3; dx <= 3; dx += 0.5) {
    for (let dz = -3; dz <= 3; dz += 0.5) {
      for (const y of [0.3, 0.6, 1.5, 3]) {
        const p = hit(sp.x + dx, sp.y + y, sp.z + dz, CRAFT_R);
        if (p) {
          over = `${p.name} at ${dx}, ${dz}`;
        }
      }
    }
  }
  say(!over, 'nothing solid over the start', over || '');
  say(Math.abs(sp.y) < 0.1, 'the start is on the ground, where padBase 0 seats it');
  const src = readFileSync(new URL('../src/maps/hatsuhi/index.js', import.meta.url), 'utf8');
  say(/padBase: 0,/.test(src), 'index.js seats the pads at the ground');
  say(src.includes('houseInk(map.post)'), 'it draws with the house maps\' pen');
  say(src.includes('map.cardLens = CARD_LENS'), 'it has a lens for the board\'s picture');
}

/* SOLID INSIDE DRAWN: the cedars' and the sacred tree's crowns inside
 * their tiers (with the whorl's valleys allowed for), the roofs' steps
 * inside their slopes. */
{
  const cones = I.cones.filter((c) => c.h > 0);
  const inCone = (x, y, z) => cones.some((c) => {
    const t = (y - c.y) / c.h;
    return t >= 0 && t <= 1 && Math.hypot(x - c.x, z - c.z) <= c.r * (1 - t) * 0.8;
  });
  let loose = 0;
  let first = '';
  const crowns = solids.filter((p) => p.kind === 'canopy' && p.t === 'cap');
  for (const p of crowns) {
    const pts = [];
    for (const e of [p.a, p.b]) {
      for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        pts.push([e[0] + ox * p.r, e[1], e[2] + oz * p.r]);
      }
    }
    pts.push([p.b[0], p.b[1] + p.r, p.b[2]], [p.a[0], p.a[1] - p.r, p.a[2]]);
    const out = pts.filter((q) => !inCone(...q));
    if (out.length) {
      loose += 1;
      first = first || `${p.name} near ${out[0].map((v) => v.toFixed(1)).join(', ')}`;
    }
  }
  say(crowns.length > 300 && loose === 0, `every crown is solid only inside its drawn tiers (${crowns.length} crowns)`, loose ? `${loose} poke out, first ${first}` : '');
  let roofOut = 0;
  for (const o of I.roofs) {
    const surface = (dx, dz) => {
      const fx = o.ax > o.bx ? (o.ax - Math.abs(dx)) / (o.ax - o.bx) : 1;
      const fz = o.az > o.bz ? (o.az - Math.abs(dz)) / (o.az - o.bz) : 1;
      return o.y + o.rise * Math.max(0, Math.min(1, fx, fz));
    };
    const mine = solids.filter((p) => p.t === 'box' && p.name === (o.name || 'roof') && p.lo[1] >= o.y - o.t - 1e-6 && p.hi[1] <= o.y + o.rise + 1e-6
      && Math.abs((p.lo[0] + p.hi[0]) / 2 - o.x) < 1e-6 && Math.abs((p.lo[2] + p.hi[2]) / 2 - o.z) < 1e-6);
    for (const p of mine) {
      for (const dx of [p.lo[0] - o.x, p.hi[0] - o.x]) {
        for (const dz of [p.lo[2] - o.z, p.hi[2] - o.z]) {
          if (p.hi[1] > surface(dx, dz) + 1e-6 || Math.abs(dx) > o.ax + 1e-6 || Math.abs(dz) > o.az + 1e-6) {
            roofOut += 1;
          }
        }
      }
    }
    if (mine.length !== 5) {
      roofOut += 1;
    }
  }
  say(roofOut === 0, `every roof is solid only inside its drawn slopes (${I.roofs.length} roofs)`, roofOut ? `${roofOut} corners out` : '');
}

/* THE MARKS: each partner's on a donor board's face, Konex's hidden one on
 * the pagoda, each a few centimetres off a solid face it faces out of. */
{
  const spots = shrineMarkSpots();
  const brands = BRANDS.filter((b) => b.slug !== 'konexdrone');
  say(spots.filter((s) => !s.key).length === Math.min(4, brands.length), 'a donor board for each partner shown here, up to four', `${spots.length} spots`);
  let bad = '';
  for (const s of spots) {
    const back = s.p.map((v, k) => v - s.n[k] * 0.12);
    const hit = hitter(near(back[0], back[1], back[2], 2));
    const inFront = hitter(near(s.p[0], s.p[1], s.p[2], 2))(s.p[0], s.p[1], s.p[2], 0.01);
    if (!hit(back[0], back[1], back[2], 0.01) || inFront) {
      bad = bad || `${s.slug} at ${s.p.map((v) => v.toFixed(2)).join(', ')}`;
    }
  }
  say(!bad, 'every mark hangs just off a solid face, in the air in front of it', bad);
  const k = spots.find((s) => s.key);
  say(!BRANDS.some((b) => b.slug === 'konexdrone') || (k && k.key === 'hatsuhi#konexdrone~hidden' && k.p[0] === HIDDEN_KONEX.p[0]), 'Konex keys its hidden mark on the pagoda');
}

console.log(failed ? `hatsuhi-check: ${failed} FAILED` : 'hatsuhi-check: all pass');
process.exit(failed ? 1 : 0);
