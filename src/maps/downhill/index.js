/*
 * index.js: a downhill bike course as a map, Sakamichi Steps (dhsteps) or
 * Raijin Ridge (dhridge), the owner's ask of 22 December 2026: "build ...
 * 2 maps - urban downhill and hardline. your job is to chase and film the
 * riders with quads... or... you can ride and be filmed".
 *
 * BUILT ON THE NORTH POLE'S PIPELINE (../northpole/index.js, ../hatsuhi/):
 * the built map's pipeline does the sky, the ink, the shadows, the
 * colliders, the cull, the named gaps and the marks; this file hands it the
 * document (./yard.js) and the course's structure (./build.js), with the
 * course's ground (./ground.js) as its floor, and draws what parts cannot
 * say: the hill, the course's own slab of stone, cobble, dirt and timber
 * with every stair and lip in it, and the riders (./bikes.js).
 *
 * THE RIDERS are Ridgeline MX's way (../moto/index.js): the physics module
 * drives each down the course and back round under the hill (./riders.js),
 * the shell hands their poses to poseCars, and the camera judge
 * (src/game/film.js) scores the pilot's take on them, the flights over the
 * gaps and drops counting as its zones.
 *
 * FOR THE LATENCY RULE: this file loads only when the map is chosen.
 * Everything is baked at load into the built map's batches and merged one
 * batch a look per chunk (../sunny/palette.js); the dressing is drawn near
 * the camera only and not at all on Low. Per frame on the CPU: the built
 * map's own cull and the riders' poses, a few matrices, nothing allocated.
 * The riders are five or six draw calls and one for all their wheels.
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

import * as THREE from 'three';
import { buildMap as buildBuilt } from '../built/index.js';
import { uploadTraffic } from '../built/traffic.js';
import { warmPrograms } from '../../render/warm.js';
import { qualityFor } from '../../render/quality.js';
import { mergeProps } from '../sunny/palette.js';
import { chunkOf, cellOf } from '../northpole/frame.js';
import { drawIsle, wireLines, nearCull, houseInk } from '../sqbando/draw.js';
import { Film } from '../../game/film.js';
import { pointAt, legAt } from './course.js';
import { buildCourse } from './build.js';
import { ridersOf } from './riders.js';
import { buildRiders } from './bikes.js';
import { downhillDocument } from './yard.js';

const NEAR_R = { medium: 55, high: 75 };

/* What each course paints its ground and its slab with. */
const PAINT = {
  dhsteps: {
    hill: (slope, h, trench) => (trench === 'water' ? 'dhWater' : (trench ? 'dhAsphalt' : (slope > 0.9 ? 'dhStoneDark' : 'dhConcrete'))),
    top: (leg, kind) => {
      if (kind === 'ramp') {
        return 'dhTimber';
      }
      if (leg.f && leg.f.kind === 'stairs') {
        return 'dhStone';
      }
      if (leg.f && leg.f.kind === 'roof') {
        return 'dhConcrete';
      }
      if (leg.alley || leg.arcade) {
        return 'dhConcreteDark';
      }
      if (leg.f && leg.f.kind === 'finish') {
        return 'dhStone';
      }
      return 'dhCobble';
    },
    side: 'dhStoneDark',
  },
  dhridge: {
    hill: (slope, h, trench) => (trench === 'water' ? 'dhWater' : (trench ? 'dhDirt' : (slope > 1.1 ? 'dhRock' : (slope > 0.6 ? 'dhRockDark' : (h < 6 ? 'dhGrass' : (slope > 0.3 ? 'dhNeedles' : 'dhGrassDry')))))),
    top: (leg, kind) => {
      if (kind === 'ramp') {
        return 'dhTimber';
      }
      if (leg.slab) {
        return 'dhRock';
      }
      return 'dhDirt';
    },
    side: 'dhDirtDark',
  },
};

/* ------------------------------------------------------------------ */
/* The hill                                                            */
/* ------------------------------------------------------------------ */

/*
 * THE HILL is the ground grid's own triangles, split along the same
 * diagonal ./ground.js reads them on, coloured by how steep each is and
 * what it is, one geometry a colour a chunk. Triangles wholly under the
 * course's slab are left out.
 */
function drawHill(kit, ground, paint) {
  const { x0, step, n, H } = ground.grid;
  const bins = new Map();
  const bin = (chunk, m) => {
    const key = `${chunk}|${m}`;
    let b = bins.get(key);
    if (!b) {
      b = { chunk, m, pos: [] };
      bins.set(key, b);
    }
    return b;
  };
  const nr = { s: 0, d: 0, half: 0, leg: 0 };
  const trenchOf = (x, z, h) => {
    for (const t of ground.trenches) {
      if (x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1 && h < t.floor + 0.5) {
        return t.water ? 'water' : 'road';
      }
    }
    return null;
  };
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const mx = (ax + bx + cx) / 3;
    const mz = (az + bz + cz) / 3;
    if (ground.near(ax, az, nr) && ground.near(bx, bz, nr) && ground.near(cx, cz, nr)) {
      return;
    }
    /* slope: the triangle's rise over its run */
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const flat = Math.sqrt(nx * nx + nz * nz);
    ny = ny < 0 ? -ny : ny;
    const slope = ny > 1e-9 ? flat / ny : 9;
    const my = (ay + by + cy) / 3;
    const m = paint.hill(slope, my, trenchOf(mx, mz, my));
    const b = bin(chunkOf(mx, mz), m);
    /* faced up: seen from above, counter clockwise */
    b.pos.push(ax, ay, az, cx, cy, cz, bx, by, bz);
  };
  for (let j = 0; j + 1 < n; j += 1) {
    for (let i = 0; i + 1 < n; i += 1) {
      const xa = x0 + i * step;
      const xb = xa + step;
      const za = x0 + j * step;
      const zb = za + step;
      const a = H[j * n + i];
      const b = H[j * n + i + 1];
      const c = H[(j + 1) * n + i];
      const d = H[(j + 1) * n + i + 1];
      /* the cell's two triangles, either side of the (i, j) to (i + 1,
       * j + 1) diagonal, as ./ground.js hill() reads them */
      tri(xa, a, za, xb, b, za, xb, d, zb);
      tri(xa, a, za, xb, d, zb, xa, c, zb);
    }
  }
  for (const b of bins.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.computeVertexNormals();
    kit.begin(0, 0, 0, 0, b.chunk);
    kit.add(b.m, g);
  }
}

/* ------------------------------------------------------------------ */
/* The course's slab                                                   */
/* ------------------------------------------------------------------ */

/*
 * THE SLAB is the course's surface drawn as the riders ride it: across
 * from one side of the line to the other at every station down it, the
 * stations a metre apart and at every point of the profile, so a riser is
 * a riser and a lip's face is sheer. Its sides go down into the hill.
 * Coloured by leg, and timber where a kicker or a landing ramp is.
 */
function drawSlab(kit, course, ground, paint) {
  const { S, H } = course.profile;
  /* the stations: every profile point, and a metre apart between */
  const st = [];
  for (let k = 0; k < S.length; k += 1) {
    if (k > 0) {
      const gap = S[k] - S[k - 1];
      const m = Math.floor(gap / 1);
      for (let q = 1; q < m; q += 1) {
        const s = S[k - 1] + (gap * q) / m;
        st.push({ s, h: H[k - 1] + ((H[k] - H[k - 1]) * q) / m });
      }
    }
    st.push({ s: S[k], h: H[k] });
  }
  const ramps = [];
  for (const fl of course.flights) {
    const leg = legAt(course, fl.a - 0.01);
    if (leg.f && (leg.f.kind === 'gap' || leg.f.kind === 'step')) {
      ramps.push([leg.s0 + leg.f.at, leg.s0 + leg.f.at + leg.f.ramp]);
      if (leg.f.kind === 'gap') {
        const g1 = leg.s0 + leg.f.at + leg.f.ramp + leg.f.gap;
        ramps.push([g1, g1 + leg.f.land]);
      }
    }
  }
  const inRamp = (s) => ramps.some(([a, b]) => s > a + 0.01 && s < b - 0.01);
  const bins = new Map();
  const bin = (chunk, m) => {
    const key = `${chunk}|${m}`;
    let b = bins.get(key);
    if (!b) {
      b = { chunk, m, pos: [] };
      bins.set(key, b);
    }
    return b;
  };
  const P = {};
  const Q = {};
  const edge = (station) => {
    const s = station.s;
    const leg = legAt(course, s);
    pointAt(course, s, P);
    const half = leg.half;
    const lx = P.hz;
    const lz = -P.hx;
    return {
      s,
      h: station.h,
      leg,
      L: [P.x + lx * half, P.z + lz * half],
      R: [P.x - lx * half, P.z - lz * half],
    };
  };
  let prev = edge(st[0]);
  for (let k = 1; k < st.length; k += 1) {
    const cur = edge(st[k]);
    const mid = (prev.s + cur.s) / 2;
    pointAt(course, mid, Q);
    const chunk = chunkOf(Q.x, Q.z);
    const kind = inRamp(mid) ? 'ramp' : 'top';
    const m = cur.s - prev.s < 1e-6 ? paint.side : paint.top(legAt(course, mid), kind);
    const b = bin(chunk, m);
    const a1 = [prev.L[0], prev.h, prev.L[1]];
    const b1 = [prev.R[0], prev.h, prev.R[1]];
    const c1 = [cur.R[0], cur.h, cur.R[1]];
    const d1 = [cur.L[0], cur.h, cur.L[1]];
    /* a riser faces back up the course, a tread up */
    if (cur.s - prev.s < 1e-6 && cur.h > prev.h) {
      b.pos.push(...a1, ...c1, ...b1, ...a1, ...d1, ...c1);
    } else {
      /* a tread seen from above, a riser seen from down the course */
      b.pos.push(...a1, ...b1, ...c1, ...a1, ...c1, ...d1);
    }
    /* the sides, down into the hill */
    const sb = bin(chunk, paint.side);
    for (const side of ['L', 'R']) {
      const p0 = prev[side];
      const p1 = cur[side];
      const y0 = Math.min(prev.h, ground.hill(p0[0], p0[1])) - 1.5;
      const y1 = Math.min(cur.h, ground.hill(p1[0], p1[1])) - 1.5;
      const A = [p0[0], prev.h, p0[1]];
      const Bq = [p1[0], cur.h, p1[1]];
      const C = [p1[0], y1, p1[1]];
      const D = [p0[0], y0, p0[1]];
      if (side === 'L') {
        sb.pos.push(...A, ...C, ...D, ...A, ...Bq, ...C);
      } else {
        sb.pos.push(...A, ...D, ...C, ...A, ...C, ...Bq);
      }
    }
    prev = cur;
  }
  for (const b of bins.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.computeVertexNormals();
    kit.begin(0, 0, 0, 0, b.chunk);
    kit.add(b.m, g);
  }
}

/* ------------------------------------------------------------------ */
/* The title flight                                                    */
/* ------------------------------------------------------------------ */

/* Down the course, seven metres over it, every six metres. */
function courseTour(course) {
  const out = [];
  const P = {};
  for (let s = 0; s < course.length; s += 6) {
    pointAt(course, s, P);
    out.push({ x: P.x, y: course.rideH(s) + 7, z: P.z });
  }
  return out;
}

/* The words the film HUD uses on these maps. */
const WORDS = {
  find: 'Find a rider', smoke: 'Send it!', inShot: 'Rider in shot', tandem: 'Riders in frame', smokeLabel: 'In the air', lost: 'Find a rider', tip: '\nYou are the camera. Chase the riders down the hill for a minute.',
};

export async function buildDownhill(id, name, docId, cardLens, shell, onProgress, options) {
  const qid = qualityFor(options && options.quality).id;
  const low = qid === 'low';
  const C = buildCourse(id, { low });
  const { parts, I, course, ground } = C;
  const paint = PAINT[id];
  const extra = {
    el: { id, type: id },
    parts: low ? parts.filter((p) => !(p.fine && !p.solid)) : parts,
    draw: (kit) => {
      drawHill(kit, ground, paint);
      drawSlab(kit, course, ground, paint);
      drawIsle(kit, I, low);
    },
    floor: ground.floor,
    padBase: C.spawn.y,
    chunkOf: (x, z, p) => cellOf(p, x, z),
  };
  const doc = downhillDocument(docId, name, C.spawn, C.gaps);
  const map = await buildBuilt(shell, onProgress, {
    ...(options || {}), document: doc, extra, sponsorMarks: false, markSpots: [],
  });
  houseInk(map.post);
  map.id = id;
  map.source = id;
  for (const nm of ['plot', 'kerb', 'verge', 'terrain', 'ruts', 'roads']) {
    const m = map.scene.getObjectByName(nm);
    if (m) {
      m.visible = false;
    }
  }
  const props = map.scene.getObjectByName('props');
  const palette = props ? mergeProps(props, map, shell) : { from: 0, to: 0 };
  const near = props && !low ? nearCull(props, NEAR_R[qid] || NEAR_R.high) : null;
  const focus = map.updateShadowFocus;
  map.updateShadowFocus = (target) => {
    focus(target);
    if (near) {
      near.to(shell.camera.position);
    }
  };
  if (near) {
    near.to(shell.camera.position);
  }
  if (I.wires.length) {
    map.scene.add(wireLines(I));
  }

  /* THE RIDERS, in the place of the built map's cars. */
  const R = ridersOf(id);
  const riders = buildRiders(map.look || null, R);
  map.scene.add(riders.group);
  map.traffic = R.traffic;
  map.restKeepOut = null;
  map.uploadTraffic = (sim) => uploadTraffic(sim, R.traffic);
  map.chaseCars = () => [];
  map.poseCars = (prev, curr, alpha, now) => riders.place(prev, curr, alpha, now);
  map.carTick = (step, poses) => riders.emit(step, poses);
  map.clearSmoke = () => riders.clear();
  map.carGap = (x, y, z, reach) => riders.gapAt(x, y, z, reach);
  const baseDispose = map.dispose;
  map.dispose = () => {
    riders.dispose();
    baseDispose();
  };
  const stats = map.stats;
  map.stats = () => ({
    ...(stats ? stats() : {}), palette, near: near ? near.stats() : null, riders: riders.stats(),
  });

  /* THE GAME, for the shell (filmFeed in src/main.js): the judge, which
   * mover slot is which rider, and the course's features as its zones. */
  const film = new Film();
  film.setCars(R.riders.map((r) => ({
    slot: r.slot, group: r.slot, height: 1.7, label: r.name.toUpperCase(),
  })));
  film.setGroups(R.riders.map(() => ({ name: 'Rider', size: 1 })));
  const zones = [];
  const Z = {};
  for (const z of course.zones) {
    if (z.kind === 'stairs' || z.kind === 'roof') {
      continue;
    }
    const mid = (z.s0 + z.s1) / 2;
    pointAt(course, mid, Z);
    zones.push({
      name: z.name.toUpperCase(), x: Z.x, z: Z.z, r: Math.max(6, (z.s1 - z.s0) / 2 + 2),
    });
  }
  film.setZones(zones);
  map.filmGame = {
    film,
    zones,
    posed: R.posed,
    kicker: name,
    words: WORDS,
    riders: R.riders,
    ride: R.rideOf,
  };
  map.downhill = {
    id, course, ground, riders: R, spawn: C.spawn,
  };
  map.attract = {
    path: courseTour(course), speed: 9, lookAhead: 20, aimDrop: 4,
  };
  map.cardLens = cardLens;
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  return map;
}
