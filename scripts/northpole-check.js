/*
 * northpole-check.js: the North Pole Workshop's layout, checked in Node with
 * no browser (npm run check:northpole). It reads the same pure modules the
 * map builds from (src/maps/northpole/plan.js and yard.js) and asks the
 * questions a pilot would otherwise answer by crashing, the way
 * arctic-check.js does for Hyoura Island:
 *
 *   - every named gap's window is air all through, and a five inch's
 *     centre anywhere in it at least its radius in from the edges clears
 *     every solid by that radius; each stands on or above the snow;
 *   - nothing solid stands over the start pads in the square, and the
 *     whoop's start inside the toy hall is clear all round;
 *   - the map's solids fit the world's shape limit;
 *   - every partner sign is on the face of a notice board, with a solid
 *     behind it and air in front, and the hidden Konex Drone sign is on the
 *     hall's west wall inside, facing the aisle;
 *   - the Steam edition, which shows no partner, places no mark;
 *   - under every tree's branches, here and on Hyoura Island, whose firs
 *     are the same fir, nothing solid hangs below the needles drawn
 *     (bug-46355ba7, "stuck under a tree");
 *   - the document is the same every time it is made;
 *   - it leads the freestyle list from 1 December to 6 January and keeps
 *     its own place the rest of the year.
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
  poleLayout, poleGaps, poleMarkSpots, hallAt, HALL, SPAWN, WHOOP_SPAWN, HIDDEN_KONEX, S,
} from '../src/maps/northpole/plan.js';
import { northpoleDocument } from '../src/maps/northpole/yard.js';
import { MAPS, inSeason, seasonFirst } from '../src/maps/registry.js';

/* The five inch's sweep radius, as the shell reports it (__craft().sweepM),
 * rounded up. The whoop's is smaller, so a window clear for the five inch
 * is clear for the whoop. */
const CRAFT_R = 0.18;
const WORLD_MAX_SHAPES = 49152;

let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) {
    failed += 1;
  }
};

const { parts } = poleLayout();
const solids = parts.filter((p) => p.solid);

/* Distance from point to segment, squared. */
function segD2(px, py, pz, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 0 ? ((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const ex = a[0] + dx * t - px;
  const ey = a[1] + dy * t - py;
  const ez = a[2] + dz * t - pz;
  return ex * ex + ey * ey + ez * ez;
}

/* The first solid within r of the point, or null. */
function hit(x, y, z, r) {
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
}

console.log('northpole-check: North Pole Workshop');
console.log(`  parts ${parts.length}, solids ${solids.length}`);

say(solids.length < WORLD_MAX_SHAPES / 4, 'the solids fit well inside the world shape limit', `${solids.length} of ${WORLD_MAX_SHAPES}`);

/*
 * THE GAPS. Their windows sampled every 25 cm (finer in a small one), on
 * the plane through the gap's foot and a metre either side along its axis
 * (half a metre in the hall, where a metre reaches the next piece).
 *
 * A window here is the opening as the gap's row states it, which
 * poleGaps takes as the hole less 17.5 cm a side, so two questions and
 * not arctic-check's one: is every point of the window air, and does a
 * craft whose centre is anywhere at least its radius in from the window's
 * edges touch nothing. arctic-check asks the second over the whole window
 * because Hyoura Island's windows are stated a craft's radius or more
 * inside their holes; these are stated 0.5 cm less than that, and a round
 * arch or hoop has corners a square window does not.
 */
const [hx0, , hz0] = hallAt(-HALL.lx, 0, -HALL.lz);
const [hx1, , hz1] = hallAt(HALL.lx, 0, HALL.lz);
const inHall = (g) => g.x >= Math.min(hx0, hx1) - 0.5 && g.x <= Math.max(hx0, hx1) + 0.5
  && g.z >= Math.min(hz0, hz1) - 0.5 && g.z <= Math.max(hz0, hz1) + 0.5;
const gaps = poleGaps();
for (const g of gaps) {
  const reach = inHall(g) ? 0.5 : 1;
  const sweep = (inset, r) => {
    const hw = g.w / 2 - inset;
    const y0 = g.h0 + inset;
    const y1 = g.h1 - inset;
    let samples = 0;
    for (let s = -reach; s <= reach + 1e-9; s += reach / 2) {
      for (let u = -hw; u <= hw + 1e-9; u += Math.min(0.25, hw / 2)) {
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
  say(typeof air === 'number', `${g.name}'s window is air, ${g.w.toFixed(1)} by ${(g.h1 - g.h0).toFixed(1)} m`, typeof air === 'number' ? `${air} points` : air);
  const flown = sweep(CRAFT_R, CRAFT_R);
  say(typeof flown === 'number', `${g.name} (${g.points}) is clear for the craft`, typeof flown === 'number' ? `${flown} points` : flown);
  say(g.h0 >= 0 && g.h1 > g.h0, `${g.name} stands on or above the snow`, `sill ${g.h0.toFixed(2)}`);
}

/* The document names them all, with points, and is the same every time. */
const doc = northpoleDocument();
const named = doc.elements.filter((e) => e.type === 'gap');
say(named.length === gaps.length && named.every((e) => e.name && e.points > 0), 'every gap is in the document, named, with points', `${named.length}`);
say(new Set(named.map((e) => e.name)).size === named.length, 'no two gaps share a name');
say(JSON.stringify(northpoleDocument()) === JSON.stringify(doc), 'the document is the same every time it is made');
say(doc.elements.filter((e) => e.type === 'balloonChase').length === 1, 'the Santa chase is in the document, once');

/* THE STARTS. */
let overPads = null;
for (let dx = -3; dx <= 3; dx += 0.5) {
  for (let dz = -3; dz <= 3; dz += 0.5) {
    for (const y of [0.3, 0.6, 1.5]) {
      const p = hit(SPAWN.x + dx, SPAWN.y + y, SPAWN.z + dz, CRAFT_R);
      if (p) {
        overPads = `${p.name} at ${dx}, ${dz}`;
      }
    }
  }
}
say(!overPads, 'nothing solid over the start pads', overPads || '');
const [wx, , wz] = hallAt(WHOOP_SPAWN.at[0], 0, WHOOP_SPAWN.at[2]);
let overWhoop = null;
for (let dx = -1; dx <= 1; dx += 0.25) {
  for (let dz = -1; dz <= 1; dz += 0.25) {
    for (const y of [0.2, 0.5, 1.0, 2.0]) {
      const p = hit(wx + dx, y, wz + dz, 0.05);
      if (p) {
        overWhoop = `${p.name} at ${dx}, ${y}, ${dz}`;
      }
    }
  }
}
say(!overWhoop, 'the whoop\'s start inside the hall is clear for a metre all round', overWhoop || `${wx.toFixed(1)}, ${wz.toFixed(1)}`);
say(inHall({ x: wx, z: wz }), 'the whoop starts inside the hall');

/* THE SIGNS. Each sits on a face: a solid 15 cm behind it, air 40 cm in
 * front of it at its middle and its two ends. */
const spots = poleMarkSpots();
const boardSpots = spots.filter((s) => s.slug !== 'konexdrone');
say(boardSpots.length > 0, 'the partner signs are placed', `${boardSpots.length}`);
for (const s of spots) {
  const behind = hit(s.p[0] - s.n[0] * 0.15, s.p[1], s.p[2] - s.n[2] * 0.15, 0.01);
  const side = [s.n[2], 0, -s.n[0]];
  let front = null;
  for (const k of [-0.45, 0, 0.45]) {
    const q = [s.p[0] + s.n[0] * 0.4 + side[0] * s.w * k, s.p[1], s.p[2] + s.n[2] * 0.4 + side[2] * s.w * k];
    front = front || hit(q[0], q[1], q[2], 0.01);
  }
  say(Boolean(behind) && !front, `${s.key || s.slug}'s sign is on a face`, front ? `${front.name} in front` : (behind ? behind.name : 'nothing behind it'));
}
const k = spots.find((s) => s.slug === 'konexdrone');
say(Boolean(k), 'the hidden Konex Drone sign is placed');
if (k) {
  say(k.key === 'northpole#konexdrone~hidden', 'it keys as a hidden mark', k.key);
  say(k.chunk === 'npHallIn', 'it is drawn with the hall\'s inside', k.chunk);
  say(k.n[0] === 1 && k.p[0] === HIDDEN_KONEX.p[0] && inHall({ x: k.p[0], z: k.p[2] }), 'it is on the hall\'s west wall inside, facing in', k.p.map((v) => v.toFixed(2)).join(', '));
  say(k.p[1] > 0.5 && k.p[1] < HALL.wall * S, 'it is under the hall\'s eaves', `${k.p[1].toFixed(2)} m up`);
}
say(poleMarkSpots(() => false).length === 0, 'with no partner allowed (the Steam edition), no mark is placed');

/*
 * THE TREES: UNDER THE BRANCHES IS AIR. bug-46355ba7, 2026-12-09, on this
 * map: "I was stuck under a tree, even x didnt let me out". Every fir's
 * canopy was a capsule from 1.6 m up, so its round foot hung 0.4 to 1.6 m
 * under the lowest tier's base, through the snow on the big ones: round the
 * trunk, under branches drawn at 1.1 m, a dome of solid air from the ground.
 * The square's tree and the hall's hung the same way, 3.6 and 1.7 m. The
 * report's craft was parked 1.92 m from a trunk with eight set downs in two
 * minutes, the last the stuck rule's: in the shell a takeoff from there met
 * the dome at 0.7 m and was set down beside it again, X included, every
 * time. Hyoura Island's firs are the same fir (../src/maps/arctic/cape.js),
 * 497 of them, and are held here too.
 *
 * The test is scripts/cedar-check.js's block 6 (bug-813cc0f4, Kodama
 * Onsen): the whorl rebuilt from src/props/kit.js's own numbers, read off
 * its source because the kit imports three.js, placed as crownCone places
 * it (on the tier's base, scaled by its radius and height, turned by the
 * hash of where it stands), with a guard that throws if the kit or either
 * map stops drawing a tier that way. Under each tree's lowest canopy, from
 * the trunk's solid plus the craft's radius out to the canopy's radius,
 * every centimetre and every five degrees, the underside drawn is at or
 * below the solid's bottom.
 */
{
  const { readFileSync } = await import('node:fs');
  const { arcticLayout } = await import('../src/maps/arctic/plan.js');
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const kit = read('src/props/kit.js');
  const num = (name) => {
    const m = kit.match(new RegExp(`^const ${name} = (-?[0-9.]+);`, 'm'));
    if (!m) {
      throw new Error(`src/props/kit.js has no const ${name}: restate the whorl in scripts/northpole-check.js`);
    }
    return Number(m[1]);
  };
  const MIX32 = 'function mix32(a, b, c) {\n'
    + '  let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca77) ^ Math.imul(c, 0xc2b2ae3d);\n'
    + '  h ^= h >>> 16;\n  h = Math.imul(h, 0x85ebca6b);\n  h ^= h >>> 13;\n  h = Math.imul(h, 0xc2b2ae35);\n'
    + '  h ^= h >>> 16;\n  return h >>> 0;\n}';
  if (!/export function coniferPoints\(seg\) \{\s*return Math\.max\(3, Math\.floor\(seg \/ 2\)\);/.test(kit)
    || !/const rimR = \(i\) => \(i % 2 \? tip \* NOTCH_K : tip\);/.test(kit)
    || !/const rimY = \(i\) => \(i % 2 \? NOTCH_Y : 0\);/.test(kit)
    || !/pos\.push\(0, UNDER_Y, 0\);/.test(kit)
    || !kit.includes(MIX32)
    || !kit.includes('const k = mix32(Math.round(base[0] * 16), Math.round(base[1] * 16), Math.round(base[2] * 16));\n'
      + '      this.whorl(mat, base, r, h, seg, (k / 4294967296) * Math.PI * 2);')
    || !kit.includes('_s.set(r, h, r);\n    _q.setFromAxisAngle(_up, spin);')) {
    throw new Error('src/props/kit.js builds or places its whorl differently: restate it in scripts/northpole-check.js');
  }
  for (const f of ['src/maps/northpole/index.js', 'src/maps/arctic/index.js']) {
    if (!read(f).includes('kit.crownCone(c.m, [c.x, c.y, c.z], c.r, c.h, c.seg);')) {
      throw new Error(`${f} draws its cones differently: restate it in scripts/northpole-check.js`);
    }
  }
  const tones = new Set(kit.match(/CONIFER_TONES = new Set\(\[([^\]]*)\]/)[1].match(/'[^']+'/g).map((s) => s.slice(1, -1)));
  // eslint-disable-next-line no-new-func
  const mix32 = new Function(`${MIX32}; return mix32;`)();
  const NOTCH_K = num('NOTCH_K');
  const NOTCH_Y = num('NOTCH_Y');
  const UNDER_Y = num('UNDER_Y');
  const HOLD = num('HOLD');
  const unit = new Map();
  const whorl = (points) => {
    if (!unit.has(points)) {
      const a = Math.PI / points;
      const f = (NOTCH_K * Math.sin(a)) / Math.hypot(1 - NOTCH_K * Math.cos(a), NOTCH_K * Math.sin(a));
      const tip = HOLD / f;
      const rim = [];
      for (let i = 0; i < 2 * points; i += 1) {
        const ang = (i / (2 * points)) * Math.PI * 2;
        const R = i % 2 ? tip * NOTCH_K : tip;
        rim.push([Math.cos(ang) * R, i % 2 ? NOTCH_Y : 0, Math.sin(ang) * R]);
      }
      unit.set(points, rim);
    }
    return unit.get(points);
  };
  /* The unit whorl's underside at plan (u, w), a share of its height, or
   * null outside its rim. */
  const underside = (rim, u, w) => {
    for (let i = 0; i < rim.length; i += 1) {
      const A = rim[i];
      const B = rim[(i + 1) % rim.length];
      const det = A[0] * B[2] - A[2] * B[0];
      const al = (u * B[2] - w * B[0]) / det;
      const be = (A[0] * w - A[2] * u) / det;
      if (al >= -1e-9 && be >= -1e-9) {
        return al + be > 1 + 1e-9 ? null : UNDER_Y + al * (A[1] - UNDER_Y) + be * (B[1] - UNDER_Y);
      }
    }
    return null;
  };
  const key = (x, z) => `${x.toFixed(4)},${z.toFixed(4)}`;
  for (const [map, L] of [['North Pole Workshop', poleLayout()], ['Hyoura Island', arcticLayout()]]) {
    const axes = new Map();
    const on = (x, z) => {
      const k2 = key(x, z);
      if (!axes.has(k2)) {
        axes.set(k2, { caps: [], tiers: [] });
      }
      return axes.get(k2);
    };
    for (const p of L.parts) {
      if (p.solid && p.t === 'cap' && (p.kind === 'canopy' || p.kind === 'tree')
        && p.a[0] === p.b[0] && p.a[2] === p.b[2]) {
        on(p.a[0], p.a[2]).caps.push(p);
      }
    }
    for (const c of L.I.cones) {
      if (tones.has(c.m) && c.r > 0 && c.h > 0) {
        on(c.x, c.z).tiers.push({
          y: c.y, h: c.h, r: c.r, rim: whorl(Math.max(3, Math.floor(c.seg / 2))),
          spin: (mix32(Math.round(c.x * 16), Math.round(c.y * 16), Math.round(c.z * 16)) / 4294967296) * Math.PI * 2,
        });
      }
    }
    const byName = new Map();
    let bare = 0;
    for (const { caps, tiers } of axes.values()) {
      const crowns = caps.filter((p) => p.kind === 'canopy');
      if (!crowns.length) {
        continue;
      }
      if (!tiers.length) {
        bare += 1;
        continue;
      }
      const trunk = caps.find((p) => p.kind === 'tree');
      const low = crowns.reduce((m, p) => (Math.min(p.a[1], p.b[1]) < Math.min(m.a[1], m.b[1]) ? p : m));
      const c0 = Math.min(low.a[1], low.b[1]);
      let gap = -Infinity;
      let at = null;
      for (let d = (trunk ? trunk.r : 0) + CRAFT_R; d < low.r; d += 0.01) {
        const bottom = c0 - Math.sqrt(low.r * low.r - d * d);
        for (let q = 0; q < 72; q += 1) {
          const th = (q / 72) * Math.PI * 2;
          const dx = d * Math.cos(th);
          const dz = d * Math.sin(th);
          let drawn = Infinity;
          for (const w of tiers) {
            const c = Math.cos(w.spin);
            const s = Math.sin(w.spin);
            const v = underside(w.rim, (c * dx - s * dz) / w.r, (s * dx + c * dz) / w.r);
            if (v !== null && w.y + v * w.h < drawn) {
              drawn = w.y + v * w.h;
            }
          }
          if (drawn - bottom > gap) {
            gap = drawn - bottom;
            at = { d, y: bottom };
          }
        }
      }
      if (!byName.has(low.name)) {
        byName.set(low.name, { n: 0, under: 0, worst: -Infinity, where: '' });
      }
      const e = byName.get(low.name);
      e.n += 1;
      if (gap > 1e-6) {
        e.under += 1;
      }
      if (gap > e.worst) {
        e.worst = gap;
        e.where = `${low.a[0].toFixed(1)}, ${low.a[2].toFixed(1)}, ${at.d.toFixed(2)} m from the axis at ${at.y.toFixed(2)} m`;
      }
    }
    say(bare === 0 && byName.size > 0, `${map}: every tree's canopy has its tiers drawn on its axis`,
      `${[...byName.values()].reduce((s, e) => s + e.n, 0)} trees, ${bare} without`);
    for (const [name, e] of byName) {
      say(e.under === 0, `${map}: under every ${name}'s branches, beside the trunk, nothing solid hangs below the needles drawn`,
        `${e.under} of ${e.n} hang under, the most ${e.worst.toFixed(3)} m (${e.where})`);
    }
  }
}

/* THE SEASON. Local dates, as the menu reads them. */
const day = (m, d) => new Date(2026 + (m === 1 ? 1 : 0), m - 1, d, 12);
const pole = MAPS.find((m) => m.id === 'northpole');
say(Boolean(pole && pole.whoopYard), 'the registry lists it, at the whoop\'s scale');
say(inSeason(pole, day(12, 1)) && inSeason(pole, day(12, 25)) && inSeason(pole, day(1, 6)), 'in season on 1 December, Christmas Day and 6 January');
say(!inSeason(pole, day(11, 30)) && !inSeason(pole, day(1, 7)) && !inSeason(pole, day(7, 1)), 'out of season on 30 November, 7 January and in July');
const free = MAPS.filter((m) => m.mode === 'freestyle');
say(seasonFirst(free, day(12, 6))[0].id === 'northpole', 'it leads the freestyle list in season');
say(seasonFirst(free, day(7, 1)).map((m) => m.id).join() === free.map((m) => m.id).join(), 'out of season the list is the registry\'s own order');

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
