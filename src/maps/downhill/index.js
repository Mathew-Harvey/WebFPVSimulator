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
import { GUESTS, buildRiders } from './bikes.js';
import { downhillDocument } from './yard.js';
import { skinOf } from './skin.js';
import { cel } from '../city/vendored/core/toon.js';
import { drawBalls, drawHill, drawPanes, drawPines, drawRocks, paintNoise } from './nature.js';
import { drawBarriers } from './barriers.js';
import { sightOf } from './sight.js';
import { buildConfetti } from './confetti.js';
import { buildCrowd } from './crowd.js';

/* The judge's slot for this page's own rider; the guests' follow it. */
const SELF = 32;

const NEAR_R = { medium: 55, high: 75 };

/* What each course paints its ground and its slab with. */
const PAINT = {
  dhsteps: {
    hill: {
      fields: (slope, h, x, z) => [slope + (paintNoise(x, z, 11, 2) - 0.5) * 0.3, paintNoise(x, z, 34, 6) - 0.72],
      bands: [[0.85, ['dhConcrete', 'dhCobble']], [Infinity, 'dhWallStone']],
      trench: (t) => (t === 'water' ? 'dhWater' : 'dhAsphalt'),
    },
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
    hill: {
      /* how steep, with the scree wandering out onto the flat, and whether
       * it is meadow or the forest's floor: lower down, and in clearings */
      fields: (slope, h, x, z) => [slope + (paintNoise(x, z, 13, 2) - 0.5) * 0.5, (h - 30) / 40 + (paintNoise(x, z, 27, 6) - 0.5) * 1.5],
      bands: [[0.72, ['dhGrass', 'dhNeedles']], [1.02, 'dhRockDark'], [Infinity, 'dhRock']],
      trench: (t) => (t === 'water' ? 'dhWater' : 'dhDirt'),
    },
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
  /*
   * THE LINE EVERYBODY RIDES, worn into the surface: a band down the course
   * wandering as a pack's wheels do, wide to the outside of a corner and
   * tight across its middle, and what the wheels throw lying along both
   * edges, with a rut down the middle of it in dirt. The same slab cut
   * across in seven and coloured, so it cannot flicker against the surface
   * and it is no draw call.
   */
  const WEAR = {
    dhDirt: ['dhDirtLoose', 'dhDirt', 'dhDirtLine', 'dhDirtDark', 'dhDirtLine', 'dhDirt', 'dhDirtLoose'],
    dhCobble: ['dhCobbleEdge', 'dhCobble', 'dhCobbleLine', 'dhCobbleLine', 'dhCobbleLine', 'dhCobble', 'dhCobbleEdge'],
  };
  const turn = (s) => {
    const a = pointAt(course, Math.max(0, s - 5), {});
    const b = pointAt(course, Math.min(course.length, s + 5), {});
    return a.hx * b.hz - a.hz * b.hx;
  };
  const cuts = (s, half) => {
    const n = (cell, salt) => paintNoise(s, 0.5, cell, salt) - 0.5;
    const mid = half * (0.5 * n(17, 31) + 0.75 * Math.max(-0.6, Math.min(0.6, turn(s))));
    const w = Math.max(0.28, half * (0.24 + 0.16 * n(5, 33)));
    const e = (salt) => half - half * (0.16 + 0.2 * n(3.1, salt) + 0.14 * n(1.3, salt + 1));
    const lo = Math.max(-half + 0.5, mid - w);
    const hi = Math.min(half - 0.5, mid + w);
    const r = mid + 0.7 * w * n(7, 39);
    const t = 0.05 + 0.12 * Math.max(0, n(2.3, 41) + 0.35);
    return [-half, Math.min(-e(35), lo - 0.1), lo, r - t, r + t, hi, Math.max(e(37), hi + 0.1), half];
  };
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
      half,
      lx,
      lz,
      at: [P.x, P.z],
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
    /* A lip's, a landing's or a drop's sheer face has a box standing in it
     * (build.js, THE FACES), its own face in the same plane: the box is what
     * is seen, and the slab draws only the hand's breadth over its top. */
    const sheer = cur.s - prev.s < 1e-6 && Math.abs(cur.h - prev.h) > 0.6;
    const ph = sheer ? Math.max(prev.h, cur.h - 0.05) : prev.h;
    const qh = sheer ? Math.max(cur.h, prev.h - 0.05) : cur.h;
    const a1 = [prev.L[0], ph, prev.L[1]];
    const b1 = [prev.R[0], ph, prev.R[1]];
    const c1 = [cur.R[0], qh, cur.R[1]];
    const d1 = [cur.L[0], qh, cur.L[1]];
    const wear = cur.s - prev.s < 1e-6 ? null : WEAR[m];
    if (wear) {
      const u = cuts(prev.s, prev.half);
      const v = cuts(cur.s, cur.half);
      for (let q = 0; q < wear.length; q += 1) {
        const into = bin(chunk, wear[q]);
        const on = (e, o) => [e.at[0] - e.lx * o, e.h, e.at[1] - e.lz * o];
        const a2 = on(prev, u[q]);
        const b2 = on(prev, u[q + 1]);
        const c2 = on(cur, v[q + 1]);
        const d2 = on(cur, v[q]);
        into.pos.push(...a2, ...b2, ...c2, ...a2, ...c2, ...d2);
      }
    } else if (cur.s - prev.s < 1e-6 && cur.h > prev.h) {
      /* a riser faces back up the course, a tread up */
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

/* Where the crowd is heard from: its people counted in 12 m squares. */
function heardAt(people) {
  const cells = new Map();
  for (const p of people) {
    const k = `${Math.floor(p.x / 12)},${Math.floor(p.z / 12)}`;
    const c = cells.get(k) || { x: 0, z: 0, n: 0 };
    c.x += p.x;
    c.z += p.z;
    c.n += 1;
    cells.set(k, c);
  }
  return [...cells.values()].map((c) => ({ x: c.x / c.n, z: c.z / c.n, n: c.n }));
}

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
      const from = pointAt(course, 0, {});
      const to = pointAt(course, course.length, {});
      drawHill(kit, ground, paint.hill, [{ x: from.x, z: from.z, hx: -from.hx, hz: -from.hz }, to]);
      drawSlab(kit, course, ground, paint);
      drawIsle(kit, Object.assign(Object.create(I), { balls: [] }), low);
      drawBalls(kit, I.balls, low, cellOf);
      drawPines(kit, I.pines, low);
      drawRocks(kit, I.rocks, low);
      drawPanes(kit, I.panes);
    },
    floor: ground.floor,
    padBase: C.spawn.y,
    chunkOf: (x, z, p) => cellOf(p, x, z),
  };
  const doc = downhillDocument(docId, name, C.spawn, C.gaps);
  const map = await buildBuilt(shell, onProgress, {
    ...(options || {}), document: doc, extra, sponsorMarks: false, markSpots: [], inkFacets: false,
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
  /* the marks on every surface, before the programs are built */
  const skin = props ? skinOf(props, {
    low, anisotropy: qid === 'high' || qid === 'ultra' ? 4 : (low ? 1 : 2),
  }) : null;
  const near = props && !low ? nearCull(props, NEAR_R[qid] || NEAR_R.high) : null;
  const focus = map.updateShadowFocus;
  map.updateShadowFocus = (target) => {
    focus(target);
    if (near) {
      near.to(shell.camera.position);
    }
    crowdFrame();
  };
  if (near) {
    near.to(shell.camera.position);
  }
  if (I.wires.length) {
    map.scene.add(wireLines(I));
  }

  /* THE BARRIERS' VINYL, one mesh, and THE CROWD near the camera. */
  const vinyl = drawBarriers(THREE, cel, I, id, low);
  map.scene.add(vinyl.mesh);
  const crowd = I.people.length ? buildCrowd(I.people, course, low) : null;
  if (crowd) {
    map.scene.add(crowd.group);
  }

  /* THE RIDERS, in the place of the built map's cars. */
  const R = ridersOf(id);
  const riders = buildRiders(map.look || null, R, low);
  map.scene.add(riders.group);
  map.traffic = R.traffic;
  map.restKeepOut = null;
  map.uploadTraffic = (sim) => uploadTraffic(sim, R.traffic);
  map.chaseCars = () => [];
  map.poseCars = (prev, curr, alpha, now) => riders.place(prev, curr, alpha, now);
  /* paper off the finish arch's feet when a rider, or the pilot, comes in */
  const end = pointAt(C.course, C.course.finishS, {});
  const reach = legAt(C.course, C.course.finishS).half;
  const confetti = buildConfetti([1, -1].map((sd) => ({
    x: end.x + end.hz * reach * sd, y: C.course.surf(C.course.finishS) + 0.6, z: end.z - end.hx * reach * sd,
  })), low ? 60 : 220);
  map.scene.add(confetti.mesh);
  const crowdFrame = () => {
    const now = performance.now();
    if (crowd) {
      crowd.frame(shell.camera.position, riders.bikes, now);
    }
    for (let k = 0; k < riders.bikes.length; k += 1) {
      const b = riders.bikes[k];
      const along = b.on ? (b.x - end.x) * end.hx + (b.z - end.z) * end.hz : -9;
      const near = b.on && Math.abs((b.x - end.x) * end.hz - (b.z - end.z) * end.hx) < reach + 1;
      /* seven metres short, so it is up in front of a rider's own eyes */
      if (near && along >= -7 && along < 4 && b.coming) {
        confetti.fire(now);
      }
      b.coming = near && along < -7 && along > -14;
    }
    confetti.frame(now);
  };
  map.carTick = (step, poses) => riders.emit(step, poses);
  map.clearSmoke = () => riders.clear();
  map.carGap = (x, y, z, reach) => riders.gapAt(x, y, z, reach);
  const baseDispose = map.dispose;
  map.dispose = () => {
    riders.dispose();
    if (skin) {
      skin.dispose();
    }
    vinyl.dispose();
    confetti.dispose();
    if (crowd) {
      crowd.dispose();
    }
    baseDispose();
  };
  const stats = map.stats;
  map.stats = () => ({
    ...(stats ? stats() : {}), palette, near: near ? near.stats() : null, riders: riders.stats(), barriers: vinyl.triangles, crowd: crowd ? crowd.stats() : null,
  });

  /* THE GAME, for the shell (filmFeed in src/main.js): the judge, which
   * mover slot is which rider, and the course's features as its zones. */
  const film = new Film();
  /* The room's riders, and this page's own, are riders to the judge too, in
   * slots of their own over the movers': SELF, then a guest each. */
  film.setCars([...R.riders.map((r) => ({
    slot: r.slot, group: r.slot, height: 1.7, label: r.name.toUpperCase(),
  })), ...Array.from({ length: GUESTS + 1 }, (_, i) => ({
    slot: SELF + i, group: R.riders.length + i, height: 1.7, label: 'RIDER', friend: true,
  }))]);
  film.setGroups([...R.riders, ...Array.from({ length: GUESTS + 1 })].map(() => ({ name: 'Rider', size: 1 })));
  const people = Array.from({ length: GUESTS + 1 }, () => ({
    on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, tx: 1, tz: 0, vx: 0, vy: 0, vz: 0, speed: 0, distance: 0, yawRate: 0, curvature: 0, slip: 0,
  }));
  const asPose = (p, on, g) => {
    p.on = on;
    if (on) {
      p.x = g.x;
      p.y = g.y;
      p.z = g.z;
      p.hx = g.hx;
      p.hz = g.hz;
      p.tx = g.hx;
      p.tz = g.hz;
      p.vx = g.vx;
      p.vy = g.vy;
      p.vz = g.vz;
      p.speed = Math.sqrt(g.vx * g.vx + g.vz * g.vz);
    }
  };
  /* `self` is the ride mode's { on, x, y, z, hx, hz, vx, vy, vz }. */
  const self = {
    on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vy: 0, vz: 0,
  };
  const posed = (poses) => {
    const out = R.posed(poses);
    /* This page's own rider has the course to themselves, so nothing the
     * page flies films a rider nobody can see. */
    if (self.on) {
      for (const r of R.riders) {
        if (out[r.slot]) {
          out[r.slot].on = false;
        }
      }
    }
    asPose(people[0], self.on, self);
    for (let i = 0; i < GUESTS; i += 1) {
      const g = riders.guests[i];
      asPose(people[i + 1], Boolean(g && g.on), g);
    }
    for (let i = 0; i <= GUESTS; i += 1) {
      out[SELF + i] = people[i];
    }
    return out;
  };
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
    posed,
    kicker: name,
    words: WORDS,
    riders: R.riders,
    ride: R.rideOf,
  };
  map.downhill = {
    /* one of a room's riders this frame, and the frame's end */
    guest(id2, pose, handle, now) {
      riders.guestPut(id2, pose, handle, now);
      const i = riders.guests.findIndex((g) => g.id === id2);
      if (i >= 0) {
        film.groups[R.riders.length + 1 + i].name = handle || 'Rider';
      }
    },
    sweep: riders.guestSweep,
    id, course, ground, riders: R, bikes: riders, self, playerBike: riders.playerBike, spawn: C.spawn, crowds: heardAt(I.people), clear: sightOf(C.parts, ground),
  };
  map.attract = {
    path: courseTour(course), speed: 9, lookAhead: 20, aimDrop: 4,
  };
  map.cardLens = cardLens;
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  return map;
}
