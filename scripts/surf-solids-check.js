/*
 * surf-solids-check.js: what stops a quad at the big waves (src/maps/surf/),
 * and what does not.
 *
 * Every solid you can see collides, and every gap you can see can be flown.
 * At each spot this asks the page for what is DRAWN, which the solids know
 * nothing of, and sends the real aircraft (scripts/lib/flightrig.js) at it:
 *
 *   things  forty walls, roofs, cliffs, rocks, towers and boats' castles, taken
 *           by how much of them there is. The quad is flown at each and past
 *           it, and has to be stopped at what is seen
 *   ways    twenty places a quad's width and height wide with nothing drawn in
 *           them and something drawn beside them. It has to come out the far
 *           side with nothing touched
 *   the sea, a boat, a surfer  are not in the plant: the shell asks the map
 *           (wetTick), so the craft is put in each and has to be sent home
 *   the take off  is on level ground with room round it, looks at the wave,
 *           and a throttle opened there climbs
 *
 * Leaves are soft here, as on every map, and are neither.
 *
 * Run: npm run check:surfsolids [-- --only=surfforte --all --verbose]
 *   --all  counts every ray and not only those flown, with where they are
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

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openPage } from '../tests/lib/page.js';
import { Colliders } from '../src/game/collide.js';
import { SPOTS } from '../src/maps/surf/spots.js';
import {
  V, linePath, makeRig, add, mul, sub, dot, len,
} from './lib/flightrig.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1];
const ONLY = arg('only') ? arg('only').split(',') : ['surf', ...Object.keys(SPOTS).filter((k) => k !== 'surf')];
const ALL = process.argv.includes('--all');
const VERBOSE = process.argv.includes('--verbose');
const THINGS = 40;
const WAYS = 20;
/* What a solid may stand inside what it stands for. They are boxes under
 * things that are turned, so that a gap between two of them stays a gap. */
const DEEP = 1.5;
/* And how many of them may be worse: the corner of a hipped roof, the lip of a
 * stone that lies on its side, the edge of a wood. */
const MOST = 0.1;

let failed = 0;
const check = (name, ok, detail = '') => {
  failed += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const say = (p) => p.map((c) => c.toFixed(1)).join('/');
const vec = ([x, y, z]) => V(x, y, z);

/*
 * IN THE PAGE: every triangle that is drawn and stands still, a ray a quad's
 * way at `want` of them, and how far past what is seen the first solid is.
 * Then `want` ways past things that look open, and whether they are.
 */
async function survey(want) {
  const { Colliders } = await import('/src/game/collide.js');
  /* the map's own solids: the harness prints them and does not hand them over */
  const { stats } = Colliders.prototype;
  let C = null;
  Colliders.prototype.stats = function hand() {
    C = this;
    return stats.call(this);
  };
  window.__colliders();
  Colliders.prototype.stats = stats;
  const T = window.__three;
  const scene = window.__mapScene();
  scene.updateMatrixWorld(true);
  const floor = (x, z) => window.__surface(x, z, 1e4, 1e4);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const P = [];
  /* 0 a thing, 1 the land, 2 leaves: green, or dry grass */
  const kinds = [];
  /* and what it is painted with, to say which it was */
  const paint = [];
  /* the leaves that are not green: a larch that has turned, and a cherry */
  const { MATERIALS } = await import('/src/props/downhill.js');
  const LEAVES = new Set(['dhLarch', 'dhLarchDeep', 'dhSakura'].map((k) => `#${[16, 8, 0].map((c) => Math.round(255 * (((MATERIALS[k].c >> c) & 255) / 255) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('')}`));
  const v = new T.Vector3();
  scene.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.userData.shadowProxy || m.material.name === 'shadowProxy') {
      return;
    }
    const path = [];
    for (let o = m; o && o !== scene; o = o.parent) {
      path.unshift(o.name || o.type);
    }
    const land = path[0] === 'land';
    if (!land && path[0] !== 'props') {
      return;
    }
    const A = m.geometry.attributes;
    const I = m.geometry.index;
    const K = A.color;
    const n = (I ? I.count : A.position.count) / 3;
    const top = !K || !K.normalized ? 1 : (K.array.BYTES_PER_ELEMENT === 1 ? 255 : 65535);
    for (let i = 0; i < n; i += 1) {
      const o = P.length;
      const q = (c) => (I ? I.getX(i * 3 + c) : i * 3 + c);
      for (let c = 0; c < 3; c += 1) {
        v.fromBufferAttribute(A.position, q(c)).applyMatrix4(m.matrixWorld);
        P.push(v.x, v.y, v.z);
      }
      const [r, g, b] = K ? [0, 1, 2].map((c) => 255 * (K.array[q(0) * K.itemSize + c] / top) ** (1 / 2.2)) : [0, 255, 0];
      const hex = `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
      kinds.push(land ? 1 : ((g > r + 6 && g > b + 6) || (Math.abs(r - g) < 8 && g > b + 30) || LEAVES.has(hex) ? 2 : 0));
      paint.push(K ? hex : m.material.name || m.name);
      const e = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2], P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]];
      if (Math.hypot(e[1] * e[5] - e[2] * e[4], e[2] * e[3] - e[0] * e[5], e[0] * e[4] - e[1] * e[3]) < 2e-5) {
        P.length = o;
        kinds.pop();
        paint.pop();
      }
    }
  });
  const N = kinds.length;
  const S = 6;
  const grid = new Map();
  const cell = (i, j) => i * 100003 + j;
  for (let i = 0; i < N; i += 1) {
    const o = i * 9;
    const at = (c, f) => Math.floor(f(P[o + c], P[o + 3 + c], P[o + 6 + c]) / S);
    for (let a = at(0, Math.min); a <= at(0, Math.max); a += 1) {
      for (let b = at(2, Math.min); b <= at(2, Math.max); b += 1) {
        const k = cell(a, b);
        if (!grid.has(k)) {
          grid.set(k, []);
        }
        grid.get(k).push(i);
      }
    }
  }
  const stamp = new Int32Array(N);
  let tick = 0;
  /* the first thing drawn from (ox, oy, oz) along d within L: [how far, which] */
  const cast = (ox, oy, oz, [dx, dy, dz], L) => {
    tick += 1;
    let best = L;
    let who = -1;
    let last = null;
    for (let t = 0; t <= L + 0.5; t += 0.5) {
      const k0 = cell(Math.floor((ox + dx * t) / S), Math.floor((oz + dz * t) / S));
      if (k0 === last) {
        continue;
      }
      last = k0;
      for (const i of grid.get(k0) || []) {
        if (stamp[i] === tick) {
          continue;
        }
        stamp[i] = tick;
        const o = i * 9;
        const e1 = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]];
        const e2 = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]];
        const p = [dy * e2[2] - dz * e2[1], dz * e2[0] - dx * e2[2], dx * e2[1] - dy * e2[0]];
        const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
        if (Math.abs(det) < 1e-9) {
          continue;
        }
        const s = [ox - P[o], oy - P[o + 1], oz - P[o + 2]];
        const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
        const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
        const w = (dx * q[0] + dy * q[1] + dz * q[2]) / det;
        const far = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
        if (u >= 0 && w >= 0 && u + w <= 1 && far > 0.001 && far < best) {
          best = far;
          who = i;
        }
      }
    }
    return who < 0 ? null : [best, who];
  };
  const stop = ([ox, oy, oz], d, L) => {
    for (let t = 0; t <= L; t += 0.1) {
      const [x, y, z] = [ox + d[0] * t, oy + d[1] * t, oz + d[2] * t];
      if (y < floor(x, z)) {
        return [t, 'land'];
      }
      if (C.gapAt(x, y, z, 1) <= 0.02) {
        return [t, 'solid'];
      }
    }
    return null;
  };
  /* what there is more of is asked more, and nothing bigger than a wall is */
  const sum = new Float64Array(N);
  const nor = (i) => {
    const o = i * 9;
    const e = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2], P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]];
    const n = [e[1] * e[5] - e[2] * e[4], e[2] * e[3] - e[0] * e[5], e[0] * e[4] - e[1] * e[3]];
    const l = Math.hypot(...n);
    return [n.map((c) => c / l), l / 2, e];
  };
  let all = 0;
  for (let i = 0; i < N; i += 1) {
    const [n, area] = nor(i);
    const o = i * 9;
    let a = Math.max(P[o + 1], P[o + 4], P[o + 7]) > 0.8 && kinds[i] !== 2 ? Math.min(6, area) : 0;
    if (kinds[i] === 1) {
      a *= Math.abs(n[1]) < 0.7 ? 0.2 : 0;
    }
    all += a;
    sum[i] = all;
  }
  const pick = () => {
    const r = rnd() * all;
    let [a, b] = [0, N - 1];
    while (a < b) {
      const m = (a + b) >> 1;
      if (sum[m] < r) {
        a = m + 1;
      } else {
        b = m;
      }
    }
    return a;
  };
  const side = (d) => {
    const h = Math.hypot(d[0], d[2]);
    return [-d[2] / h, d[0] / h];
  };
  const FAR = 8;
  const things = [];
  for (let guard = 0; things.length < want && guard < want * 80; guard += 1) {
    const i = pick();
    const o = i * 9;
    const [n, , e] = nor(i);
    let [a, b] = [rnd(), rnd()];
    if (a + b > 1) {
      [a, b] = [1 - a, 1 - b];
    }
    const q = [0, 1, 2].map((c) => P[o + c] + e[c] * a + e[c + 3] * b);
    if (q[1] < 0.8 || q[1] < floor(q[0], q[2]) + (kinds[i] ? -0.5 : 0.7)) {
      continue;
    }
    for (const s of [1, -1]) {
      /* a way in that is a quad's: no steeper than half way down */
      let d = [-n[0] * s, Math.max(-0.75, Math.min(0.25, -n[1] * s)), -n[2] * s];
      if (Math.hypot(d[0], d[2]) < 0.35) {
        const w = rnd() * 6.283;
        d = [Math.cos(w), -n[1] * s < 0 ? -0.9 : 0.3, Math.sin(w)];
      }
      const l = Math.hypot(...d);
      d = d.map((c) => c / l);
      const from = q.map((c, k) => c - d[k] * FAR);
      if (from[1] < Math.max(0.6, floor(from[0], from[2]) + 0.6) || C.gapAt(...from, 1) < 0.5) {
        continue;
      }
      /* a thing is a metre across at least: not a flag, not the lip of an eave */
      const [sx, sz] = side(d);
      const thick = [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.5], [0, -0.5]].every(([u, h]) => {
        const c = cast(from[0] + sx * u, from[1] + h, from[2] + sz * u, d, FAR + 1.6);
        return c && kinds[c[1]] !== 2 && (u || h ? c[0] > FAR - 1.6 : Math.abs(c[0] - FAR) < 0.04);
      });
      /* and a stream is water: it sends a quad home, and stops nothing */
      if (thick && !window.__downhill().wet(q[0], q[1] - 1, q[2])) {
        const g = stop(from, d, FAR + 5);
        things.push({ from, d, land: kinds[i] === 1, over: g ? g[0] - FAR : 99, by: g ? g[1] : 'nothing', at: q, foot: floor(q[0], q[2]), paint: paint[i] });
        break;
      }
    }
  }
  const ways = [];
  for (let guard = 0; ways.length < want && guard < want * 200; guard += 1) {
    const i = pick();
    if (kinds[i]) {
      continue;
    }
    const w = rnd() * 6.283;
    let d = [Math.cos(w), (rnd() - 0.5) * 0.3, Math.sin(w)];
    const l = Math.hypot(...d);
    d = d.map((c) => c / l);
    const L = 10;
    const from = [0, 1, 2].map((c) => P[i * 9 + c] + (rnd() - (c === 1 ? 0.4 : 0.5)) * 3 - (d[c] * L) / 2);
    let ok = C.gapAt(...from, 1) > 0.4;
    for (let t = 0; ok && t <= L; t += 0.5) {
      ok = from[1] + d[1] * t > Math.max(0.6, floor(from[0] + d[0] * t, from[2] + d[2] * t) + 0.6);
    }
    const [sx, sz] = side(d);
    const see = (u, h) => cast(from[0] + sx * u, from[1] + h, from[2] + sz * u, d, L);
    for (const [u, h] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.4], [0, -0.4], [0.45, 0.35], [-0.45, 0.35], [0.45, -0.35], [-0.45, -0.35]]) {
      ok = ok && !see(u, h);
    }
    if (!ok || ![[1.7, 0], [-1.7, 0], [0, 1.6]].some(([u, h]) => {
      const c = see(u, h);
      return c && !kinds[c[1]];
    })) {
      continue;
    }
    const g = stop(from, d, L);
    ways.push({ from, d, shut: g ? g[0] : null, by: g ? g[1] : null });
  }
  /* the spawn: on the ground, level, clear of things, looking at the wave */
  const { spawn } = window.__map();
  const near = [];
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2;
    near.push(floor(spawn.x + Math.cos(a) * 0.8, spawn.z + Math.sin(a) * 0.8));
  }
  const look = [-Math.sin(spawn.yaw), -Math.cos(spawn.yaw)];
  const far = Math.hypot(spawn.x, spawn.z);
  const fields = {};
  for (const k of ['fax', 'fay', 'faz', 'fbx', 'fby', 'fbz', 'fr', 'fbox', 'fkind']) {
    fields[k] = Array.from(C[k]).slice(0, C.count);
  }
  return {
    things, ways, fields, kinds: fields.fkind.length ? Array.from({ length: Math.max(...fields.fkind) + 1 }, (_, k) => C.kindName(k)) : [],
    spawn: {
      ...spawn, level: Math.max(...near) - Math.min(...near), clear: Math.min(6, C.gapAt(spawn.x, spawn.y + 1.3, spawn.z, 6)), over: Math.min(4, C.gapAt(spawn.x, spawn.y + 3, spawn.z, 4)), facing: (look[0] * -spawn.x + look[1] * -spawn.z) / far,
    },
  };
}

/* The solids within `r` of the way from a along d, as the map had them. */
function round(m, a, d, L, r = 12) {
  const c = new Colliders();
  const f = m.fields;
  for (let i = 0; i < f.fr.length; i += 1) {
    let near = true;
    for (const [lo, hi, k] of [[f.fax[i], f.fbx[i], 0], [f.fay[i], f.fby[i], 1], [f.faz[i], f.fbz[i], 2]]) {
      const [p, q] = [a[k], a[k] + d[k] * L];
      near = near && Math.min(lo, hi) - f.fr[i] < Math.max(p, q) + r && Math.max(lo, hi) + f.fr[i] > Math.min(p, q) - r;
    }
    if (!near) {
      continue;
    }
    const kind = m.kinds[f.fkind[i]];
    const e = [f.fax[i], f.fay[i], f.faz[i], f.fbx[i], f.fby[i], f.fbz[i]];
    if (f.fbox[i]) {
      c.addBox(kind, ...e);
    } else {
      c.add(kind, ...e, f.fr[i]);
    }
  }
  c.build();
  return c;
}

/* Fly from a along d for L at `speed` and say how far along it something was
 * first touched, the ground at `groundY` being something, and how wide of the
 * line the pilot was `at` metres along it. */
async function fly(m, a, d, L, speed, groundY = a[1] - 200, at = L) {
  const rig = await makeRig({
    wasmBytes: m.wasm, diffText: m.diff, colliders: round(m, a, d, L), spawn: vec(a), spawnYaw: Math.atan2(-d[0], -d[2]), groundY,
  });
  const [from, way] = [vec(a), vec(d)];
  const heading = Math.atan2(d[0], d[2]);
  rig.fly(linePath(from, from, 1), { heading });
  let touch = null;
  let wide = 9;
  let by = 9;
  const was = rig.stats.contacts;
  rig.fly(linePath(from, add(from, mul(way, L)), (L / speed) * 1.5), {
    heading,
    watch: (c) => {
      const u = dot(sub(c.p, from), way);
      if (Math.abs(u - at) < by) {
        by = Math.abs(u - at);
        wide = len(sub(c.p, add(from, mul(way, u))));
      }
      if (touch === null && (rig.stats.contacts > was || c.p.y < groundY + 0.12)) {
        touch = u;
      }
    },
  });
  return { touch, wide };
}

const wasm = await readFile(join(ROOT, 'dist/sim.wasm'));
const diff = await readFile(join(ROOT, 'configs/betaflight-default.diff'), 'utf8');

for (const spot of ONLY) {
  console.log(`\n${spot}`);
  const page = await openPage({
    root: ROOT,
    width: 320,
    height: 180,
    url: `/index.html?unlock=1&map=${spot}`,
    seed: [`localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'high', graphicsAuto: false, airframeAsked: true, map: '${spot}' }));`],
  });
  await page.until(`window.__shellReady === true && window.__map && window.__map().ready && window.__map().id === '${spot}'`, 240000);
  await page.evaluate('window.__drawOff(true)');
  const m = await page.evaluate(`(${survey.toString()})(${ALL ? 1500 : 400})`);
  Object.assign(m, { wasm, diff });

  /* ---- things ---- */
  const props = m.things.filter((t) => !t.land);
  if (ALL) {
    const deep = props.filter((t) => t.over > DEEP);
    console.log(`  of ${props.length} rays at things, ${deep.length} go deeper than ${DEEP} m; of ${m.ways.length} ways that look open, ${m.ways.filter((w) => w.shut !== null).length} are not; ${m.fields.fr.length} solids`);
    for (const t of deep.slice(0, VERBOSE ? undefined : 30)) {
      console.log(`     ${say(t.at)}  ${t.over > 90 ? 'through' : t.over.toFixed(1)}  ${t.paint}, ${(t.at[1] - t.foot).toFixed(1)} m up`);
    }
  }
  const land = m.things.filter((t) => t.land);
  const soft = land.filter((t) => t.over > DEEP);
  check('the land is where it is drawn', soft.length <= land.length * MOST, `${land.length} cliffs and banks, ${soft.length} deeper`);
  const missed = [];
  const depth = [];
  for (const t of props) {
    if (depth.length === THINGS) {
      break;
    }
    const f = await fly(m, t.from, t.d, 13, 5, t.foot, 8);
    if (f.touch === null && f.wide > 0.3) {
      /* the pilot missed it, which says nothing of it */
      continue;
    }
    /* the hull's own half width is in front of the middle of it */
    const past = f.touch === null ? 99 : f.touch - 8;
    depth.push(past);
    if (past > DEEP) {
      missed.push(`${say(t.at)} ${past > 90 ? 'through' : past.toFixed(1)}`);
      if (VERBOSE) {
        console.log(`     ${JSON.stringify([...t.from, ...t.at].map((c) => +c.toFixed(1)))} ${t.paint}, ${(t.at[1] - t.foot).toFixed(1)} m up`);
      }
    }
  }
  depth.sort((a, b) => a - b);
  check('a quad is stopped by what it can see', missed.length <= depth.length * MOST, `${depth.length - missed.length} of ${depth.length}, half of them within ${(depth[depth.length >> 1] ?? 0).toFixed(2)} m of it${missed.length ? `; not by ${missed.join(', ')}` : ''}`);

  /* ---- ways ---- */
  const shut = [];
  const ways = m.ways.filter((_, i) => i % Math.max(1, Math.floor(m.ways.length / WAYS)) === 0).slice(0, WAYS);
  for (const w of ways) {
    const f = await fly(m, w.from, w.d, 10, 3);
    if (f.touch !== null) {
      shut.push(`${say(w.from.map((c, k) => c + w.d[k] * f.touch))}`);
    }
  }
  check('and goes through what it can see through', shut.length <= ways.length * MOST, `${ways.length - shut.length} of ${ways.length}${shut.length ? `; not at ${shut.join(', ')}` : ''}`);

  /* ---- the take off ---- */
  const s = m.spawn;
  check('the take off is level, with room round it and over it', s.level < 0.12 && s.clear > 1 && s.over > 2.5, `level to ${s.level.toFixed(2)} m, ${s.clear.toFixed(1)} m to the nearest thing, ${s.over.toFixed(1)} m over it`);
  check('and looks at the wave', s.facing > 0.7, `${Math.round((Math.acos(Math.min(1, s.facing)) * 180) / Math.PI)} degrees off it`);
  const up = await page.evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const s = ${JSON.stringify(s)};
    window.__placeCraft(s.x, s.y + 0.06, s.z);
    window.__stick(0, 0, 0, 0);
    await wait(900);
    const g = window.__ground();
    window.__stick(0, 0, 0, 0.7);
    let top = g.y;
    for (let i = 0; i < 30 && top < g.y + 3; i += 1) { await wait(100); top = Math.max(top, window.__craftState().worldY); }
    return { above: g.above, up: top - g.y };
  })()`);
  check('a quad stands on it and climbs off it', Math.abs(up.above) < 0.3 && up.up > 3, `${up.above.toFixed(2)} m over the ground, then up ${up.up.toFixed(1)} m`);

  /* ---- the sea, a boat, a surfer: put in it, and sent home by the shell ---- */
  const wet = await page.evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const d = window.__downhill();
    const s = ${JSON.stringify(s)};
    window.__stick(0, 0, 0, 0.35);
    const put = async (at) => {
      for (let i = 0; i < 6; i += 1) {
        const [x, y, z] = at();
        window.__placeCraft(x, y, z);
        await wait(120);
        /* (what goes in the sea is in it for a second and a half first) */
        for (let j = 0; j < 80 && window.__dunk(); j += 1) await wait(150);
        const c = window.__craftState();
        if (Math.hypot(c.worldX - s.x, c.worldZ - s.z) < 6) return true;
      }
      return false;
    };
    const out = { sea: await put(() => [-40, -1.5, 0]) };
    const boat = (d.fleet ? d.fleet.boats : []).find((b) => b.at[1] < 30);
    if (boat) out.boat = await put(() => [boat.at[0], boat.at[1], boat.at[2]]);
    for (let i = 0; i < 200 && !out.rider; i += 1) {
      const f = d.bikes.all.find((q) => q && q.on && d.hit(q.x + q.nx * 0.8, q.y + q.ny * 0.8, q.z + q.nz * 0.8) === q);
      if (f) out.rider = await put(() => [f.x + f.nx * 0.8, f.y + f.ny * 0.8, f.z + f.nz * 0.8]);
      else await wait(200);
    }
    out.air = true;
    window.__placeCraft(-60, 60, 0);
    await wait(150);
    const c = window.__craftState();
    out.air = Math.hypot(c.worldX + 60, c.worldZ) < 6;
    return out;
  })()`);
  check('the sea sends it home', wet.sea === true && wet.air === true, wet.air ? 'and the air over it does not' : 'and so does the air over it');
  if (wet.boat !== undefined) {
    check('so does a boat', wet.boat === true);
  }
  check('and a surfer', wet.rider === true, wet.rider === undefined ? 'nobody was up in forty seconds' : '');
  /* ---- a partner's near mark: solid and standing for a quad beside it, and
   * down out of the way of the surf game's own lens (SHY in
   * ../src/maps/surf/fleet.js) ---- */
  const shy = await page.evaluate(`(() => {
    const d = window.__downhill();
    const m = (d.fleet ? d.fleet.boats : []).find((b) => b.close);
    if (!m) return null;
    const look = (on, off, fov = 70) => {
      d.fleet.keepClear(on);
      for (let i = 0; i < 30; i += 1) d.fleet.frame(d.brk, 1, { fov, position: { x: m.at[0] + off, y: 4, z: m.at[2] } });
      return m.at[1];
    };
    const out = { quad: look(false, 9), far: look(true, 40), near: look(true, 9), long: look(true, 40, 22), back: look(false, 9), high: m.size[2] * 1.4 };
    return out;
  })()`);
  if (shy) {
    check('a near mark stands for a quad beside it, and is under the water for the surf camera, a long lens too',
      Math.abs(shy.quad - shy.far) < 0.5 && Math.abs(shy.back - shy.quad) < 0.5 && shy.quad - shy.near > shy.high && shy.quad - shy.long > shy.high,
      `${shy.quad.toFixed(1)}, ${shy.near.toFixed(1)}, ${shy.back.toFixed(1)} m`);
  }
  /* ---- what is left where it stands (leaveStill in ../src/maps/surf/build.js):
   * worked out again by force after the spot has run a while, none of it is
   * anywhere else, or something moves that is no longer looked at. And the
   * scene's own place is not worked out, which would undo the lot. ---- */
  const left = await page.evaluate(`(() => {
    const s = window.__mapScene();
    const was = [];
    s.traverse((o) => { if (o.userData.still) was.push([o, o.matrixWorld.elements.slice()]); });
    const off = [];
    for (const [o] of was) o.updateMatrix();
    s.updateMatrixWorld(true);
    for (const [o, m] of was) if (o.matrixWorld.elements.some((v, k) => Math.abs(v - m[k]) > 1e-5)) off.push(o.name || o.type);
    let lost = 0;
    s.traverse((o) => { if (o.parent && o.parent.userData.still && !o.userData.still && o.matrixAutoUpdate) lost += 1; });
    let live = 0;
    for (const nm of ['props', 'land']) {
      const g = s.getObjectByName(nm);
      if (g) g.traverse((o) => { let turns = false; o.traverse((c) => { turns = turns || Boolean(c.userData.turning); }); for (let p = o; p && !turns; p = p.parent) turns = Boolean(p.userData.turning); if (!turns && o.matrixWorldAutoUpdate) live += 1; });
    }
    return { still: was.length, off, lost, live, scene: s.matrixAutoUpdate };
  })()`);
  check('what stands still is where it was left', left.still > 0 && !left.live && !left.off.length && !left.lost && !left.scene, `${left.still} parts${left.live ? `; ${left.live} of the houses and the land are not left` : ''}${left.off.length ? `; moved: ${left.off.slice(0, 5).join(', ')}` : ''}${left.lost ? `; ${left.lost} stood in them since` : ''}${left.scene ? '; the scene is worked out again' : ''}`);
  const errors = page.errors.filter((e) => !/Failed to load resource|ERR_|404/.test(e));
  check('no console errors', !errors.length, errors.slice(0, 2).join(' | '));
  await page.close();
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
