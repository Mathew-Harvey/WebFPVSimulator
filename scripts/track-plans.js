/*
 * track-plans.js: the outlines the track page draws (src/ui/trackpage.js) of
 * every track that is not a circuit, from the roads and the trails themselves,
 * and of every wave, from its coast, its reef and a ride somebody took on it.
 * The circuits have theirs already, src/game/gt/plans.js.
 *
 *   node scripts/track-plans.js            writes src/ui/trackplans.js
 *   node scripts/track-plans.js --check    says whether it is as it would be
 *
 * It is written beside and moved into place once every track is drawn, so a
 * run that fails leaves the page the plans it had. A new track: one more line
 * in DRAWN below, or in WAVES, and run it again. The waves are to be run again
 * when the way they ride is changed: the line on each is a ride.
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

import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { driftCourse } from '../src/game/drift/course.js';
import { courseOf } from '../src/maps/downhill/course.js';
import { realCourse } from '../src/maps/downhill/real/course.js';
import { HILL_IDS } from '../src/maps/registry.js';
import { trafficOf } from '../src/maps/built/traffic.js';
import { driftDocument } from '../src/maps/drift/yard.js';
import { ekimaeDocument } from '../src/maps/ekimae/yard.js';
import { dockDocument } from '../src/maps/dock/doc.js';
import { VENUES } from '../src/maps/gtring/venues.js';
import { realGround, sheet } from '../src/maps/surf/ground.js';
import { SPOTS } from '../src/maps/surf/spots.js';
import { takesOf } from '../src/maps/surf/takes.js';
import { RYUJIN, makeBreak } from '../src/maps/surf/wave.js';
import { planOf, thin } from './gt-plans.js';

/* A road of drift cars, begun where a run is. */
const road = (doc) => {
  const C = driftCourse(trafficOf(doc()), {});
  const from = Math.round((C.startS || 0) / C.ds);
  return {
    pts: Array.from({ length: C.n }, (q, i) => [C.x[(from + i) % C.n], C.z[(from + i) % C.n]]), closed: true, length: C.length, turns: C.corners.length,
  };
};
/* A trail down a hill, and what it falls. */
const trail = (C) => {
  const P = C.points;
  return {
    pts: P.map((p) => [p.x, p.z]), closed: false, length: C.finishS, turns: 0, drop: C.surf(0) - C.surf(C.finishS),
  };
};
const DRAWN = {
  drift: () => road(driftDocument),
  dock: () => road(dockDocument),
  ekimae: () => road(ekimaeDocument),
  dhsteps: () => trail(courseOf('dhsteps')),
  dhridge: () => trail(courseOf('dhridge')),
};

/*
 * A WAVE FROM ABOVE, the way a surfer comes in on it: the sea at the foot of
 * the picture and the land at the top, so a right goes to the right. `at` is
 * the middle of what is shown and `wide` how much of the coast that is, metres:
 * each its own, close enough to see the ride and far enough to know the shore.
 * A ride that would leave the picture moves it, by no more than it must.
 * `shoal` is how deep the water is over what stands the wave up.
 *
 * All of it is the game's own: the ground a quad lands on, the depths the sea
 * is painted by, the boats where they lie, and the line is one the surfers out
 * there take, turns and all, on the day that counts.
 */
const WAVES = {
  surf: { at: [15, -40], wide: 1240, shoal: 11 },
  surfcannon: { at: [55, 0], wide: 580, shoal: 5 },
  surfbank: { at: [100, 60], wide: 1680, shoal: 14 },
  surfforte: { at: [50, 60], wide: 1200, shoal: 9 },
  surffog: { at: [60, -130], wide: 1180, shoal: 11 },
  surfniho: { at: [140, 20], wide: 1300, shoal: 13 },
  surfbanshee: { at: [70, 0], wide: 800, shoal: 7 },
  surfmotu: { at: [420, 90], wide: 1960, shoal: 4 },
  surfstair: { at: [25, 0], wide: 740, shoal: 12 },
};
const W = 200;
const H = 116;
/* Ryujin Point's land is worked out by the file that builds what stands on it,
 * which asks for three.js and wants none of it to say where the ground is. */
const NAMES = 'ShaderChunk Euler CatmullRomCurve3 BufferGeometry Float32BufferAttribute BufferAttribute Matrix4 Vector3 Quaternion Color mergeGeometries mergeVertices';
const NOTHING = `const n = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : n), construct: () => n, apply: () => n, set: () => true });
export { ${NAMES.split(' ').map((k) => `n as ${k}`).join(', ')} };`;
registerHooks({
  resolve: (s, c, next) => (/^three(\/|$)/.test(s) ? { url: 'three:', format: 'module', shortCircuit: true } : next(s, c)),
  load: (u, c, next) => (u === 'three:' ? { format: 'module', source: NOTHING, shortCircuit: true } : next(u, c)),
});

/* The outlines of where `f(i, j)` is over nothing on a sheet of nx by nz, each
 * closed: round the edge of the sheet too, as if there were nothing past it. */
function outlines(f, nx, nz) {
  const v = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? -1e-3 : f(i, j) || -1e-6);
  const next = new Map();
  const cut = (a, b, c, d) => {
    const p = v(a, b);
    const q = v(c, d);
    const u = p / (p - q);
    return [a + (c - a) * u, b + (d - b) * u];
  };
  for (let j = -1; j < nz; j += 1) {
    for (let i = -1; i < nx; i += 1) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const on = c.map((q) => v(...q) > 0);
      const ins = [];
      const outs = [];
      for (let k = 0; k < 4; k += 1) {
        const a = c[k];
        const b = c[(k + 1) % 4];
        if (on[k] !== on[(k + 1) % 4]) {
          const [m, n] = a[0] + a[1] < b[0] + b[1] ? [a, b] : [b, a];
          (on[k] ? outs : ins).push({ key: `${m},${n}`, p: cut(...m, ...n) });
        }
      }
      ins.forEach((q, k) => next.set(q.key, { to: outs[k].key, p: q.p }));
    }
  }
  const out = [];
  while (next.size) {
    const [first] = next.keys();
    const P = [];
    for (let k = first; next.has(k);) {
      const q = next.get(k);
      next.delete(k);
      P.push(q.p);
      k = q.to;
    }
    out.push(P);
  }
  return out;
}
const areaOf = (P) => Math.abs(P.reduce((s, p, i) => s + p[0] * P[(i + 1) % P.length][1] - p[1] * P[(i + 1) % P.length][0], 0)) / 2;

async function wave(id) {
  /* THE LINE: of the six that are ridden, the longest that was made */
  const brk = makeBreak('heavy', SPOTS[id] || RYUJIN);
  const ride = takesOf(brk).filter((t) => t.made).map((t) => {
    const P = [];
    const wide1 = t.rows.length / t.n;
    for (let i = 0; i < t.n; i += 1) {
      const R = t.rows.subarray(i * wide1);
      const time = t.k * brk.period + t.from + i / 30;
      if (time >= t.k * brk.period + t.go && R[12] < 3) {
        P.push([R[0] + brk.raw.crestX(t.k, time), R[2] * brk.dir]);
      }
    }
    return P;
  }).sort((a, b) => Math.abs(b[b.length - 1][1] - b[0][1]) - Math.abs(a[a.length - 1][1] - a[0][1]))[0];
  const { at, wide, shoal } = WAVES[id];
  const k = W / wide;
  /* the ride and its arrow stay clear of the edge */
  const hold = (c, half, all) => {
    const [lo, hi] = [Math.min(...all), Math.max(...all)];
    if (hi - lo > 2 * half) {
      throw new Error(`${id}: the ride is longer than its picture, make \`wide\` more`);
    }
    return Math.max(hi - half, Math.min(lo + half, c));
  };
  const cx = hold(at[0], (H / 2 - 10) / k, ride.map((q) => q[0]));
  const cz = hold(at[1], (W / 2 - 10) / k, ride.map((q) => q[1]));
  /* the world's x is up the picture and its z is across it */
  const put = (x, z) => [(z - cz) * k + W / 2, H / 2 - (x - cx) * k];
  const from = (px, py) => [cx + (H / 2 - py) / k, cz + (px - W / 2) / k];
  let floor;
  let bed;
  let boats;
  if (SPOTS[id]) {
    const real = (await import(`../src/maps/surf/real/${id.slice(4)}.js`)).default;
    if (real.fine) {
      floor = realGround(real).floor;
    }
    bed = { ...real.bed, raw: sheet(real.bed.d, real.bed.n, real.bed.n, 1) };
    /* a place is drawn with the page's own three.js, which is not here: where
     * its boats lie is read as it is written */
    const text = readFileSync(new URL(`../src/maps/surf/at/${id.slice(4)}.js`, import.meta.url), 'utf8');
    boats = [...text.matchAll(/kind: '(\w+)', x: (-?\d+), z: (-?\d+)/g)].map((m) => ({ kind: m[1], x: Number(m[2]), z: Number(m[3]) }));
  } else {
    const P = (await import('../src/maps/surf/place.js')).buildPlace({ low: true });
    floor = P.ground.floor;
    bed = P.bed;
    boats = P.fleet;
  }
  const depth = (x, z) => {
    const i = Math.max(0, Math.min(bed.n - 1.001, ((x - bed.x0) / bed.size) * bed.n - 0.5));
    const j = Math.max(0, Math.min(bed.n - 1.001, ((z - bed.z0) / bed.size) * bed.n - 0.5));
    const a = Math.floor(i);
    const b = Math.floor(j);
    const g = (p, q) => 40 * (bed.raw[Math.min(bed.n - 1, q) * bed.n + Math.min(bed.n - 1, p)] / 255) ** 2;
    return (g(a, b) * (1 - i + a) + g(a + 1, b) * (i - a)) * (1 - j + b) + (g(a, b + 1) * (1 - i + a) + g(a + 1, b + 1) * (i - a)) * (j - b);
  };
  const STEP = 1;
  const nx = W / STEP + 1;
  const nz = H / STEP + 1;
  const shape = (f, least, far) => outlines((i, j) => f(...from(i * STEP, j * STEP)), nx, nz)
    .map((P) => P.map(([a, b]) => [Math.max(0, Math.min(W, a * STEP)), Math.max(0, Math.min(H, b * STEP))]))
    .filter((P) => areaOf(P) > least)
    .map((P) => thin([...P, P[0]], far).slice(0, -1))
    .filter((P) => P.length > 2)
    .map((P) => `M${P.map((q) => q.map((v) => String(Math.round(v * 2) / 2)).join(' ')).join('L')}Z`)
    .join('');
  const land = floor ? shape((x, z) => floor(x, z) - 0.2, 40, 0.6) : '';
  /* a reef as a chart has it, without every head of coral on its edge */
  const near = 3 / k;
  const over = [[0, 0], [near, 0], [-near, 0], [0, near], [0, -near], [near, near], [near, -near], [-near, near], [-near, -near]];
  const reef = shape((x, z) => shoal - over.reduce((s, [a, b]) => s + depth(x + a, z + b), 0) / 9, 60, 0.9);
  const line = thin(ride.map((q) => put(...q)), 0.5);
  /* THE CHANNEL is where the boats lie, or the skis where nobody has a boat */
  const some = (kinds) => boats.filter((b) => kinds.includes(b.kind)).map((b) => put(b.x, b.z)).filter(([a, b]) => a > 6 && a < W - 6 && b > 6 && b < H - 6);
  let lie = some(['launch', 'cruiser', 'rib', 'wasen']);
  lie = lie.length ? lie : some(['ski']);
  const apart = [];
  for (const q of lie) {
    /* clear of the arrow at the end of the line */
    if (apart.length < 3 && line.every((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 13) && apart.every((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 13)) {
      apart.push(q.map(Math.round));
    }
  }
  const q = (P) => P.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  return `  ${id}: {\n    wave: ${brk.dir}, w: ${W}, h: ${H}, boats: ${JSON.stringify(apart)},\n    land: '${land}',\n    reef: '${reef}',\n    d: 'M${q(line)}',\n  },`;
}

/* the hills measured from real ones, a file each */
for (const id of HILL_IDS.slice(2)) {
  const { SPEC } = await import(`../src/maps/downhill/real/${id}.js`);
  DRAWN[id] = () => trail(realCourse(SPEC));
}

const own = readFileSync(new URL(import.meta.url), 'utf8');
const licence = own.slice(own.indexOf(' * This file is part of'), own.indexOf('*/') + 2);
const out = [];
for (const [id, of] of Object.entries(DRAWN)) {
  const { pts, closed, length, turns, drop } = of();
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = Math.min(200 / (x1 - x0 || 1), 130 / (z1 - z0 || 1));
  const at = pts.map(([x, z]) => [(x - x0) * k, (z - z0) * k]);
  const P = thin(closed ? [...at, at[0]] : at, 0.35);
  const d = (closed ? P.slice(0, -1) : P).map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L');
  out.push(`  ${id}: {\n    m: ${Math.round(length)}, turns: ${turns},${drop ? ` drop: ${Math.round(drop)},` : ''} w: ${Math.round((x1 - x0) * k)}, h: ${Math.round((z1 - z0) * k)},\n    d: 'M${d}${closed ? 'Z' : ''}',\n  },`);
}
/* and the drift places, which are surveyed as the circuits are */
for (const id of Object.keys(VENUES)) {
  const p = await planOf(id);
  out.push(`  ${id}: {\n    m: ${Math.round(p.km * 1000)}, turns: ${p.turns}, from: ${p.from}, w: ${p.w}, h: ${p.h},\n    d: '${p.d}',\n  },`);
}
for (const id of Object.keys(WAVES)) {
  out.push(await wave(id));
}
const text = `/*\n * The tracks from above, for the page they are picked on: written by\n * scripts/track-plans.js from the roads themselves. Run it again and do not\n * edit it. \`m\` is how long one is, \`drop\` how far down it goes, metres. A\n * \`wave\` breaks right (1) or left (-1), over its \`reef\`, off its \`land\`. The\n * coasts are drawn from open surveys: see NOTICE.\n *\n${licence}\n\nexport const TRACK_PLANS = {\n${out.join('\n')}\n};\n`;
const file = fileURLToPath(new URL('../src/ui/trackplans.js', import.meta.url));
if (process.argv.includes('--check')) {
  const same = readFileSync(file, 'utf8') === text;
  console.log(same ? 'the plans are as the tracks are' : 'the tracks have moved: run node scripts/track-plans.js');
  process.exit(same ? 0 : 1);
}
writeFileSync(`${file}.new`, text);
renameSync(`${file}.new`, file);
