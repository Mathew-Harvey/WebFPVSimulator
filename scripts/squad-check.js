/*
 * squad-check.js: the Squadding Quads Bando and Field (src/maps/sqbando/,
 * src/maps/sqtrees/), without a browser.
 *
 * What it holds: every named gap is air and clear for a five inch, and is
 * in the map's document once; nothing solid sits over the start; the solids
 * fit the world's shape limit; every crown is solid inside what is drawn
 * (each canopy solid lies within the drawn ball it stands in), so a pilot
 * never bounces off air; and the two maps draw their crowns as the town's
 * clumps on Medium and High, the owner's "cell shading and manga rather
 * than poly world" of 2026-12-15.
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
import { bandoLayout, bandoGaps, spawnAt as bandoSpawn } from '../src/maps/sqbando/plan.js';
import { treesLayout, treeGaps, spawnAt as treesSpawn } from '../src/maps/sqtrees/plan.js';
import { sqbandoDocument, SQBANDO_NAME } from '../src/maps/sqbando/yard.js';
import { sqtreesDocument, SQTREES_NAME } from '../src/maps/sqtrees/yard.js';
import { MAPS } from '../src/maps/registry.js';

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

function checkMap(id, name, layout, gaps, doc, spawn) {
  console.log(`squad-check: ${name}`);
  const { parts, I } = layout;
  const solids = parts.filter((p) => p.solid);
  const hit = hitter(solids);
  console.log(`  parts ${parts.length}, solids ${solids.length}, balls ${I.balls.length}`);
  say(solids.length < WORLD_MAX_SHAPES / 4, 'the solids fit well inside the world shape limit', `${solids.length} of ${WORLD_MAX_SHAPES}`);
  const entry = MAPS.find((m) => m.id === id);
  say(Boolean(entry) && entry.name === name, 'the registry lists it under its own name', entry ? entry.name : 'missing');
  say(Boolean(entry) && entry.mode === 'freestyle' && !/mock/i.test(entry.note || ''), 'it is a freestyle world with a player note');
  say(Boolean(entry) && !/\d\s?(m|mm|metres?)\b/.test(entry.note || ''), 'its note has no dev details');

  for (const g of gaps) {
    const sweep = (inset, r) => {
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
    };
    const air = sweep(0, 0);
    say(typeof air === 'number', `${g.name}'s window is air, ${g.w.toFixed(2)} by ${(g.h1 - g.h0).toFixed(1)} m`, typeof air === 'number' ? `${air} points` : air);
    const flown = sweep(CRAFT_R, CRAFT_R);
    say(typeof flown === 'number', `${g.name} (${g.points}) is clear for the craft`, typeof flown === 'number' ? `${flown} points` : flown);
  }
  /* Every building's every doorway is open through the wall, a metre
   * either side, for the craft: the owner's "fly through every building". */
  const ways = I.ways || [];
  if (id === 'sqbando') {
    const per = new Map();
    for (const w of ways) {
      per.set(w.name, (per.get(w.name) || 0) + 1);
    }
    const one = [...per].filter(([, n]) => n < 2).map(([k]) => k);
    say(per.size >= 22 && !one.length, 'every roofed building has a way in and a way out', `${per.size} buildings${one.length ? `, one door only: ${one.join(', ')}` : ''}`);
  }
  let shut = 0;
  let firstShut = '';
  for (const g of ways) {
    const hw = g.w / 2 - CRAFT_R - 0.02;
    for (let s = -1; s <= 1 + 1e-9 && hw > 0; s += 0.5) {
      for (let u = -hw; u <= hw + 1e-9; u += Math.max(hw / 2, 0.05)) {
        for (let y = g.h0 + CRAFT_R + 0.05; y <= g.h1 - CRAFT_R + 1e-9; y += 0.5) {
          const x = g.along === 'x' ? g.x + s : g.x + u;
          const z = g.along === 'x' ? g.z + u : g.z + s;
          const p = hit(x, y, z, CRAFT_R);
          if (p) {
            shut += 1;
            firstShut = firstShut || `${g.name} at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}: ${p.name}`;
            s = u = y = Infinity;
          }
        }
      }
    }
  }
  if (ways.length) {
    say(shut === 0, `every doorway is clear for the craft (${ways.length} doorways)`, shut ? `${shut} blocked, first ${firstShut}` : '');
  }
  /* A sloped line (the Bando's conveyor): its middle clear for the craft
   * end to end, inside a tube of radius r. */
  for (const L of I.lines || []) {
    let blocked = null;
    for (let t = 0; t <= 1 + 1e-9 && !blocked; t += 0.01) {
      const c = L.a.map((q, i) => q + (L.b[i] - q) * t);
      for (const [dx, dy, dz] of [[0, 0, 0], ...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((d) => [d, d.map((q) => -q)]).map((d) => d.map((q) => q * (L.r - CRAFT_R)))]) {
        const p = hit(c[0] + dx, c[1] + dy, c[2] + dz, CRAFT_R);
        if (p) {
          blocked = `${p.name} at ${(c[0] + dx).toFixed(1)}, ${(c[1] + dy).toFixed(1)}, ${(c[2] + dz).toFixed(1)}`;
          break;
        }
      }
    }
    say(!blocked, `${L.name} is clear for the craft end to end`, blocked || '');
  }
  const named = doc.elements.filter((e) => e.type === 'gap');
  say(named.length === gaps.length && named.every((e) => e.name && e.points > 0), 'every gap is in the document, named, with points', `${named.length}`);
  say(new Set(named.map((e) => e.name)).size === named.length, 'no two gaps share a name');
  say(JSON.stringify(doc) === JSON.stringify(id === 'sqbando' ? sqbandoDocument() : sqtreesDocument()), 'the document is the same every time it is made');

  let over = null;
  for (let dx = -3; dx <= 3; dx += 0.5) {
    for (let dz = -3; dz <= 3; dz += 0.5) {
      for (const y of [0.3, 0.6, 1.5]) {
        const p = hit(spawn.x + dx, spawn.y + y, spawn.z + dz, CRAFT_R);
        if (p) {
          over = `${p.name} at ${dx}, ${dz}`;
        }
      }
    }
  }
  say(!over, 'nothing solid over the start', over || '');

  /* Solid inside drawn: every canopy solid's two ends and its girth sit
   * inside some drawn crown ball (an ellipsoid), with the clump's valleys
   * allowed for (0.92 of the radius, as the round blob reached). */
  const balls = I.balls.filter((b) => b.r >= 0.5);
  const inside = (x, y, z) => balls.some((b) => ((x - b.x) / (b.r * 0.92)) ** 2 + ((y - b.y) / (b.r * b.sy * 0.92)) ** 2 + ((z - b.z) / (b.r * 0.92)) ** 2 <= 1);
  let loose = 0;
  let first = '';
  const crowns = solids.filter((p) => p.kind === 'canopy' && p.t === 'cap');
  for (const p of crowns) {
    const pts = [];
    for (const e of [p.a, p.b]) {
      for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        pts.push([e[0] + ox * p.r, e[1], e[2] + oz * p.r]);
      }
      pts.push([e[0], e[1] + p.r * (e === p.b ? 1 : -1), e[2]]);
    }
    const out = pts.filter((q) => !inside(...q));
    if (out.length) {
      loose += 1;
      first = first || `${p.name} near ${out[0].map((v) => v.toFixed(1)).join(', ')}`;
    }
  }
  say(loose === 0, `every crown is solid only inside what is drawn (${crowns.length} crown solids)`, loose ? `${loose} poke out, first ${first}` : '');
}

checkMap('sqbando', SQBANDO_NAME, bandoLayout(), bandoGaps(), sqbandoDocument(), bandoSpawn());
checkMap('sqtrees', SQTREES_NAME, treesLayout(), treeGaps(), sqtreesDocument(), treesSpawn());

console.log('squad-check: the start stands on the raised ground');
{
  const { G } = await import('../src/maps/sqbando/plan.js');
  const { H } = await import('../src/maps/sqtrees/plan.js');
  for (const [f, name, val, y] of [['sqbando', 'G', G, bandoSpawn().y], ['sqtrees', 'H', H, treesSpawn().y]]) {
    const src = readFileSync(new URL(`../src/maps/${f}/index.js`, import.meta.url), 'utf8');
    /* buildBuilt seats the pads with topUnder from padBase, which reaches
     * only PLATFORM_REACH above it: padBase must be the plateau's top or
     * the craft starts inside the hidden plateau box and cannot take off. */
    say(new RegExp(`padBase: ${name}( \\+ 0\\.04)?,`).test(src) && Math.abs(val - y) < 0.1, `${f} seats its pads on the plateau (padBase ${name} = ${val})`, `spawn y ${y}`);
  }
}

console.log('squad-check: the pen');
const draw = readFileSync(new URL('../src/maps/sqbando/draw.js', import.meta.url), 'utf8');
say(/kit\.add\(b\.m, crownLump\(b\.far \? LOW_BALL : CLUMPS\[/.test(draw) && /if \(low\) \{\s*kit\.add\(b\.m, LOW_BALL/.test(draw), 'crown balls are the town\'s clumps on Medium and High, shaded as one crown');
for (const f of ['sqbando', 'sqtrees']) {
  const src = readFileSync(new URL(`../src/maps/${f}/index.js`, import.meta.url), 'utf8');
  say(src.includes('houseInk(map.post)'), `${f} draws with the house maps' pen`);
}
const squad = readFileSync(new URL('../src/props/squad.js', import.meta.url), 'utf8');
say(/bands\s*=\s*2|bands:\s*2/.test(squad), 'every Squadding Quads material is two band (cel) shaded');

console.log(failed ? `squad-check: ${failed} FAILED` : 'squad-check: all pass');
process.exit(failed ? 1 : 0);
