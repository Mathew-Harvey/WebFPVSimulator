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
import { sendAll } from '../../render/sendall.js';
import { warmPrograms } from '../../render/warm.js';
import { qualityFor } from '../../render/quality.js';
import { mergeProps } from '../sunny/palette.js';
import { chunkOf, cellOf } from '../northpole/frame.js';
import { drawIsle, wireLines, nearCull, houseInk } from '../sqbando/draw.js';
import { Film } from '../../game/film.js';
import { pointAt, legAt, rampsOf } from './course.js';
import { buildCourse } from './build.js';
import { ridersOf } from './riders.js';
import { MOVER_SLOTS } from '../../game/plantworld.js';
import { GUESTS, buildRiders } from './bikes.js';
import { downhillDocument } from './yard.js';
import { skinOf, wornOf } from './skin.js';
import { cel } from '../city/vendored/core/toon.js';
import { drawBalls, drawHill, drawLedges, drawRocks, paintNoise } from './nature.js';
import { boardArt, boardPartners } from '../../art/partnerboard.js';
import { drawBarriers } from './barriers.js';
import { liftOver, sightOf } from './sight.js';
import { buildConfetti } from './confetti.js';
import { buildPodium, podiumAt } from './podium.js';
import { buildCrowd } from './crowd.js';
import { buildRunner } from './runners.js';
import { buildHerd } from './herd.js';
import { RidePast } from '../../game/ridesound.js';
import { buildGrowth } from './growth.js';
import { buildHours } from './hours.js';
import { buildNight } from './night.js';
import { drawWindows } from './windows.js';
import { forestMeshes } from './real/forest.js';
import { LandBins, landPaint } from './land.js';
import { skyInView } from '../../render/inview.js';
import { depthFirst } from './first.js';
import {
  GRASS_CODE, SKIES, gradeOf, heapsLast, lightOf,
} from './light.js';

/* The ten runs to be filmed at each, when it is loaded. */
const FILMS = {
  dhsteps: () => import('./film/dhsteps.js'),
  dhridge: () => import('./film/dhridge.js'),
  dhstein: () => import('./film/dhstein.js'),
  dhboreal: () => import('./film/dhboreal.js'),
  dhkaiser: () => import('./film/dhkaiser.js'),
  dhedel: () => import('./film/dhedel.js'),
  dhloup: () => import('./film/dhloup.js'),
  dhours: () => import('./film/dhours.js'),
  dhrenard: () => import('./film/dhrenard.js'),
  dhhollow: () => import('./film/dhhollow.js'),
};

/* The judge's slot for this page's own rider; the guests' follow it. */
const SELF = 32;

const NEAR_R = { medium: 55, high: 75 };

/* What each course paints its ground and its slab with. */
const PAINT = {
  dhsteps: {
    hill: {
      fields: (slope, h, x, z) => [slope, paintNoise(x, z, 34, 6) - 0.6],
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
      if (leg.alley || leg.arcade || leg.hall) {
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
      /* how steep, and whether it is meadow or the forest's floor: lower
       * down, and in clearings */
      fields: (slope, h, x, z) => [slope, (h - 118) / 105 + (paintNoise(x, z, 27, 6) - 0.5) * 1.5],
      trench: (t) => (t === 'water' ? 'dhWater' : 'dhDirt'),
    },
    top: (leg, kind) => {
      if (kind === 'ramp') {
        return 'dhTimber';
      }
      if (leg.slab) {
        return leg.slab === true ? 'dhRock' : leg.slab;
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
function drawSlab(kit, course, ground, paint, trail) {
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
  const ramps = rampsOf(course);
  /*
   * THE LINE EVERYBODY RIDES wanders as a pack's wheels do, wide to the
   * outside of a corner and tight across its middle. Where it is, is all the
   * mesh says: ./land.js wears it into the surface.
   */
  const LAND = new Set(['dhDirt', 'dhCobble']);
  const turn = (s) => {
    const a = pointAt(course, Math.max(0, s - 5), {});
    const b = pointAt(course, Math.min(course.length, s + 5), {});
    return a.hx * b.hz - a.hz * b.hx;
  };
  const line = (s, half) => half * (0.5 * (paintNoise(s, 0.5, 17, 31) - 0.5) + 0.75 * Math.max(-0.6, Math.min(0.6, turn(s))));
  const wet = course.legs.filter((l) => l.f && l.f.water).map((l) => [l.s0 + l.f.at + l.f.ramp, l.s0 + l.f.at + l.f.ramp + l.f.gap]);
  const inWater = (s) => wet.some(([a, b]) => s > a && s < b);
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
    const m = cur.s - prev.s < 1e-6 ? paint.side : (inWater(mid) ? 'dhWater' : paint.top(legAt(course, mid), kind));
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
    if (cur.s - prev.s > 1e-6 && LAND.has(m)) {
      /* which way the tread faces at each station, met with the one before
       * and after it unless there is an edge there */
      const n = (cur.h - prev.h) / (cur.s - prev.s);
      const n0 = k > 1 && Math.abs(st[k - 1].s - st[k - 2].s) > 1e-6 ? (st[k - 1].h - st[k - 2].h) / (st[k - 1].s - st[k - 2].s) : n;
      const n1 = k + 1 < st.length && Math.abs(st[k + 1].s - st[k].s) > 1e-6 ? (st[k + 1].h - st[k].h) / (st[k + 1].s - st[k].s) : n;
      const face = (q, e) => {
        const g = Math.abs(q - n) < 0.4 ? (q + n) / 2 : n;
        const l = Math.sqrt(1 + g * g);
        return [(e.lz * g) / l, 1 / l, (-e.lx * g) / l];
      };
      const na = face(n0, prev);
      const nb = face(n1, cur);
      const ma = line(prev.s, prev.half);
      const mb = line(cur.s, cur.half);
      const A = { p: a1, n: na, a: [prev.half, prev.half, ma, prev.s] };
      const B = { p: b1, n: na, a: [-prev.half, prev.half, ma, prev.s] };
      const C = { p: c1, n: nb, a: [-cur.half, cur.half, mb, cur.s] };
      const D = { p: d1, n: nb, a: [cur.half, cur.half, mb, cur.s] };
      trail.tri(A, B, C, Q.x, Q.z);
      trail.tri(A, C, D, Q.x, Q.z);
    } else if (cur.s - prev.s < 1e-6 && cur.h > prev.h) {
      /* a riser faces back up the course, a tread up */
      b.pos.push(...a1, ...c1, ...b1, ...a1, ...d1, ...c1);
    } else {
      /* a tread seen from above, a riser seen from down the course */
      b.pos.push(...a1, ...b1, ...c1, ...a1, ...c1, ...d1);
    }
    /* the sides, down into the hill */
    const under = legAt(course, mid);
    const sb = bin(chunk, under.f && under.f.crib ? 'dhTimberDark' : paint.side);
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

/*
 * Down the course, seven metres over it, every six metres, and back up the
 * hill to the gate, because the camera's line is a closed one. It used to be
 * left to close itself, straight through the town. What stands in the way is
 * gone over (./sight.js liftOver). The way back bows out to one side, so that
 * both ends are a turn and not a stop.
 */
function courseTour(course, ground, clear) {
  const out = [];
  const P = {};
  for (let s = 0; s < course.length; s += 6) {
    pointAt(course, s, P);
    out.push({ x: P.x, y: course.rideH(s) + 7, z: P.z });
  }
  const a = out[out.length - 1];
  const b = out[0];
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.ceil(far / 6);
  for (let i = 1; i < n; i += 1) {
    const t = i / n;
    const side = 24 * Math.min(1, Math.sin(Math.PI * t) * far * 0.02);
    const x = a.x + (b.x - a.x) * t + ((b.z - a.z) / far) * side;
    const z = a.z + (b.z - a.z) * t - ((b.x - a.x) / far) * side;
    out.push({ x, y: Math.max(a.y + (b.y - a.y) * t, ground.floor(x, z) + 9), z });
  }
  return liftOver(out, clear);
}

/* The words the film HUD uses on these maps. */
const WORDS = {
  find: 'The rider drops in now', smoke: 'Send it!', inShot: 'Rider in shot', smokeLabel: 'In the air', lost: 'Find the rider', tip: '\nYou are the camera. Follow the rider from the gate to the finish.',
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

/*
 * THE COURSE WALKED BEFORE ANYBODY RIDES IT. A program that is linked still
 * has its textures, its buffers and its shadow pass to be sent to the GPU the
 * first time a frame draws them, and that is a hitch on the way into every
 * new corner. So the frames that would have paid are drawn here, under the
 * loading screen, from a rider's own eyes at places down the hill: two at
 * least, and then as many of the rest as fit in WALK_MS, because on a slow
 * machine a long wait is worse than a late texture.
 */
const WALK = [0.02, 0.5, 0.25, 0.75, 0.93, 0.12, 0.38, 0.62, 0.85];
const WALK_MS = 1500;
async function walk(map, shell, course, step) {
  const cam = shell.camera;
  const from = cam.position.clone();
  const turned = cam.quaternion.clone();
  const p = {};
  const q = {};
  const t0 = performance.now();
  try {
    map.downhill.bikes.ghostReady();
    sendAll(shell.renderer, map.scene, cam, map.post.rtScene);
    for (let i = 0; i < WALK.length; i += 1) {
      if (i > 1 && performance.now() - t0 > WALK_MS) {
        break;
      }
      const s = WALK[i] * course.finishS;
      pointAt(course, s, p);
      pointAt(course, Math.min(course.length, s + 12), q);
      cam.position.set(p.x, course.rideH(s) + 1.5, p.z);
      cam.lookAt(q.x, course.rideH(Math.min(course.length, s + 12)) + 0.8, q.z);
      cam.updateMatrixWorld(true);
      map.updateShadowFocus(cam.position);
      shell.renderer.shadowMap.needsUpdate = true;
      map.post.render();
      await step(0.9 + (0.1 * (i + 1)) / WALK.length, 'Walking the track');
    }
  } catch (e) {
    console.warn('downhill: the first frames will do their own warming', e);
  }
  cam.position.copy(from);
  cam.quaternion.copy(turned);
  cam.updateMatrixWorld(true);
}

/*
 * `real` is what ./real/index.js hands over for a track copied from a real
 * one: { C, sky, earth, stands, greens, draw, chunkOf, frame, ... }, each in
 * place of what is made up here.
 */
export async function buildDownhill(id, name, docId, cardLens, shell, onProgress, options, real = null) {
  const qid = qualityFor(options && options.quality).id;
  const low = qid === 'low';
  const C = real ? real.C : buildCourse(id, { low });
  const sky = real ? real.sky : SKIES[id];
  const { parts, I, course, ground } = C;
  const paint = PAINT[id];
  const hillBins = new LandBins(150);
  const trailBins = new LandBins(150);
  const extra = {
    el: { id, type: id },
    parts: low ? parts.filter((p) => !(p.fine && !p.solid)) : parts,
    draw: (kit) => {
      const from = pointAt(course, 0, {});
      const to = pointAt(course, course.length, {});
      if (real) {
        real.draw(kit, low);
      } else {
        drawHill(kit, ground, paint.hill, [{ x: from.x, z: from.z, hx: -from.hx, hz: -from.hz }, to], hillBins);
        drawSlab(kit, course, ground, paint, trailBins);
        drawLedges(I.ledges, ground, paint.hill, qid, hillBins);
      }
      drawIsle(kit, Object.assign(Object.create(I), { balls: [] }), low);
      drawBalls(kit, I.balls, low, cellOf);
      drawRocks(kit, I.rocks, low, real && ((r) => Math.max(low ? 0 : 1, (r > 1.4 ? 3 : (r > 0.7 ? 2 : 1)) - (low ? 2 : (qid === 'medium' ? 1 : 0)))));
    },
    floor: ground.floor,
    padBase: C.spawn.y,
    chunkOf: real ? real.chunkOf : (x, z, p) => cellOf(p, x, z),
  };
  const doc = downhillDocument(docId, name, C.spawn, C.gaps);
  /* What is being done, in words, for the loading screen, with a moment for
   * it to be drawn before the thread is busy again. A hidden tab draws
   * nothing and is not waited for. */
  const step = (f, doing) => new Promise((go) => {
    if (onProgress) {
      onProgress(f, doing);
    }
    const t = setTimeout(go, 120);
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      clearTimeout(t);
      go();
    }, 0)));
  });
  const town = id === 'dhsteps';
  const doing = real ? real.doing : (town ? ['Building the houses', 'Laying the cobbles', 'Hanging the banners'] : ['Raising the mountain', 'Digging the trail', 'Planting the hillside']);
  /* who has the boards, whose pictures come while the rest is built */
  const sellers = boardPartners(id);
  const logos = boardArt(sellers);
  await step(0.02, doing[0]);
  const map = await buildBuilt(shell, (f) => onProgress && onProgress(0.02 + f * 0.55), {
    ...(options || {}), document: doc, extra, sponsorMarks: false, markSpots: [], inkFacets: false, sky,
  });
  houseInk(map.post);
  gradeOf(map.post, sky);
  map.id = id;
  map.source = id;
  for (const nm of ['plot', 'kerb', 'verge', 'terrain', 'ruts', 'roads', ...(real ? ['backdrop'] : [])]) {
    const m = map.scene.getObjectByName(nm);
    if (m) {
      m.visible = false;
    }
  }
  await step(0.6, doing[1]);
  const props = map.scene.getObjectByName('props');
  const palette = props ? mergeProps(props, map, shell) : { from: 0, to: 0 };
  /* the marks on every surface, before the programs are built */
  const skin = props ? skinOf(props, {
    low, anisotropy: qid === 'high' || qid === 'ultra' ? 4 : (low ? 1 : 2),
  }) : null;
  /* THE GROUND, painted: the hill and the trail, a mesh a square of each */
  const anisotropy = qid === 'high' || qid === 'ultra' ? 4 : (low ? 1 : 2);
  const tier = low ? 'low' : (qid === 'medium' ? 'medium' : 'high');
  const ownEarth = real ? real.earth({ low, qid, anisotropy, sky }) : null;
  const land = ownEarth ? ownEarth.land : landPaint({ id, low, sun: sky.sun.at, anisotropy });
  const earth = new THREE.Group();
  earth.name = 'land';
  earth.add(...(ownEarth ? ownEarth.meshes : [...hillBins.meshes(land.hill, 'hill', !low), ...trailBins.meshes(land.trail, 'trail', false)]));
  map.scene.add(earth);
  /* a real one plants its own, as they were measured */
  const woods = !real && I.trees.length ? forestMeshes(I.trees, {
    low, tier, near: 0.75,
  }) : null;
  const stands = real ? real.stands({ low, tier, anisotropy }) : { still: woods ? [woods.group] : [], near: [], wear: woods ? woods.wear : null, trees: woods };
  if (stands.still.length) {
    map.scene.add(...stands.still, ...stands.near);
    /* the trees cast before anything else does, because the holes in a wood's
     * shadow are put back over them (fleckMesh, ./light.js) */
    const { children } = map.scene;
    children.unshift(children.splice(children.indexOf(stands.still[0]), 1)[0]);
  }
  if (real) {
    map.setCullRadius(real.seen[tier]);
  }
  const glass = I.panes.length ? drawWindows(I.panes, low) : null;
  if (glass) {
    map.scene.add(glass.mesh);
  }
  /* THE LIGHT every surface of these maps is drawn in, light.js */
  let lowest = Infinity;
  let highest = -Infinity;
  const down = [];
  for (let s = 0; s <= course.length; s += 6) {
    const p = pointAt(course, s, {});
    down.push({ x: p.x, y: course.rideH(s), z: p.z });
  }
  for (const p of down) {
    lowest = Math.min(lowest, p.y);
    highest = Math.max(highest, p.y);
  }
  const light = lightOf(map, shell.renderer, {
    tier,
    shadows: qualityFor(qid).shadows,
    points: down,
    low: lowest - 6,
    high: lowest + (highest - lowest) * 0.6 + 14,
    mist: real ? sky.mist || 0.12 : (town ? 0.16 : 0.34),
    sunAir: sky.air,
    follow: real ? real.follow : 0,
    soft: true,
  });
  heapsLast(map.scene, shell.camera, sky.turn || 0);
  /* and only the heaps the lens is on: they stand all the way round the sky */
  map.scene.updateMatrixWorld(true);
  skyInView(shell.renderer, map.scene);
  /* the ridge on Low has little in front of anything, and is as well without */
  const first = real || (low && !town) ? null : depthFirst(map.scene, props ? [props, earth] : [earth],
    (o) => o.material.isMeshToonMaterial && !o.material.transparent && !o.parent.name.startsWith('props:nn'));
  const near = props && (real || !low) ? nearCull(props, NEAR_R[qid] || (low ? 45 : NEAR_R.high)) : null;
  const focus = map.updateShadowFocus;
  const seen = new THREE.Vector3();
  map.updateShadowFocus = (target) => {
    focus(light.aim(target, shell.camera, seen));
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

  await step(0.7, doing[2]);
  /* THE BARRIERS' VINYL, one mesh, and THE CROWD near the camera. */
  const vinyl = drawBarriers(THREE, cel, wornOf, I, id, low, qid === 'medium' ? 1.5 : 2, real ? name : '', { list: sellers, art: await logos });
  map.scene.add(vinyl.mesh);
  /* everybody there is, for whoever wants to see over them or hear them */
  const heads = I.people.concat(...(I.throng || []).map((q) => q.at));
  const crowd = I.people.length ? buildCrowd(I.people, course, low, real && tier === 'medium' ? 110 : undefined, Boolean(real && course.spec.rain), I.throng) : null;
  if (crowd) {
    map.scene.add(crowd.group);
  }
  /* and one of them may run along: not in the rain, under a cape */
  const runner = crowd && !(real && course.spec.rain) ? buildRunner(crowd, course, ground, C.parts, low) : null;
  if (runner) {
    map.scene.add(runner.group);
  }

  /* WHAT GROWS, near the camera; nothing through a wall or a prop */
  const boards = real ? [] : rampsOf(course);
  const growth = buildGrowth({
    id, course, ground, quality: qid,
    bare: (s) => boards.some(([a, b]) => s > a - 0.3 && s < b + 0.3) || Boolean(legAt(course, s).slab),
    greens: real ? real.greens : null,
    spots: parts.filter((p) => p.t === 'box').map((p) => ({
      x: (p.lo[0] + p.hi[0]) / 2, z: (p.lo[2] + p.hi[2]) / 2, hx: (p.hi[0] - p.lo[0]) / 2, hz: (p.hi[2] - p.lo[2]) / 2,
    })).filter((p) => p.hx > 0.2 && p.hz > 0.2),
  });
  map.scene.add(growth.group);

  await step(0.78, 'Letting the crowd in');
  /* THE RIDERS, in the place of the built map's cars. */
  const R = ridersOf(id, (await FILMS[id]()).default, MOVER_SLOTS);
  /* THE HILL'S OWN TIME, ms: the page's, but for while a film of a run is let
   * run slowly (src/game/ride.js), when the people beside the track, the
   * leaves and the springs go as slowly as the rider does. */
  const time = { pace: 1, behind: 0, last: performance.now() };
  const clock = () => performance.now() - time.behind;
  const riders = buildRiders(map.look || null, R, low, { clock, fine: low ? 0.5 : (tier === 'medium' ? 0.72 : 1), sky: sky.hemi.sky, under: sky.hemi.ground, sun: sky.sun.color, near: ground.near });
  map.scene.add(riders.group);
  map.traffic = R.traffic;
  map.restKeepOut = null;
  /* and they are played here, not driven by the physics module: the craft meets
   * them as it meets a windmill's sails (src/main.js pushSails) */
  map.driven = R.driven;
  map.sails = R.driven;
  map.uploadTraffic = () => ({ vehicles: R.driven.count, problems: [] });
  map.chaseCars = () => [];
  map.poseCars = (prev, curr, alpha, now) => riders.place(prev, curr, alpha, now, shell.camera.position);
  /* paper off the finish arch's feet when a rider, or the pilot, comes in */
  const end = pointAt(C.course, C.course.finishS, {});
  const reach = legAt(C.course, C.course.finishS).half;
  const confetti = buildConfetti([1, -1].map((sd) => ({
    x: end.x + end.hz * reach * sd, y: C.course.surf(C.course.finishS) + 0.6, z: end.z - end.hx * reach * sd,
  })), low ? 60 : 220);
  map.scene.add(confetti.mesh);
  /* and what there is on the hill once the sun is down */
  const night = buildNight({
    people: heads, course, ground, low, grass: Boolean(real) || !town,
  });
  map.scene.add(night.group);
  /* and whose meadow it is */
  const herd = I.beasts && I.beasts.length ? buildHerd(I.beasts, course, ground, C.parts, low, heads) : null;
  if (herd) {
    map.scene.add(herd.mesh);
  }
  const ahead = new THREE.Vector3();
  const dome = real ? map.scene.children.filter((o) => o.material && o.material.isShaderMaterial && o.material.uniforms.uTop) : [];
  let hours = null;
  const crowdFrame = () => {
    const t = performance.now();
    time.behind += (t - time.last) * (1 - time.pace);
    time.last = t;
    const now = t - time.behind;
    light.drift(now);
    const eye = shell.camera.position;
    if (woods) {
      woods.frame(eye, now);
    }
    if (real) {
      real.frame(eye, now);
      /* the sky goes with the eye: there are four hundred metres of hill
       * under it */
      for (const o of dome) {
        o.position.copy(eye);
      }
    }
    shell.camera.getWorldDirection(ahead);
    growth.frame(shell.camera.position, now, ahead);
    if (hours) {
      hours.frame(shell.camera);
    }
    if (runner) {
      /* a rider who stands at the gate or on the set up page: who could run
       * beside them, and how that is drawn, a millisecond a frame */
      if (self.on && self.vx * self.vx + self.vz * self.vz < 0.01) {
        runner.look(1);
      }
      runner.frame(self.on ? riders.bikes[riders.playerBike] : null, now);
    }
    if (herd) {
      herd.frame(shell.camera.position, ahead, self.on ? riders.bikes[riders.playerBike] : null, now);
    }
    if (crowd) {
      crowd.frame(shell.camera.position, riders.bikes, now, ahead);
    }
    for (let k = 0; k < riders.bikes.length; k += 1) {
      const b = riders.bikes[k];
      const along = b.on ? (b.x - end.x) * end.hx + (b.z - end.z) * end.hz : -9;
      const near = b.on && Math.abs((b.x - end.x) * end.hz - (b.z - end.z) * end.hx) < reach + 1;
      /* seven metres short, so it is up in front of a rider's own eyes */
      if (near && along >= -7 && along < 4 && b.coming) {
        confetti.fire(now);
        night.fire(now);
      }
      b.coming = near && along < -7 && along > -14;
    }
    confetti.frame(now);
    night.frame(now, hours && hours.lamps);
  };
  map.carTick = (step, poses) => riders.emit(step, poses);
  map.clearSmoke = () => riders.clear();
  map.carGap = (x, y, z, reach) => riders.gapAt(x, y, z, reach);
  const baseDispose = map.dispose;
  map.dispose = () => {
    map.downhill.past.dispose();
    riders.dispose();
    if (skin) {
      skin.dispose();
    }
    vinyl.dispose();
    map.downhill.podium(null);
    light.dispose();
    if (first) {
      first.dispose();
    }
    unworn.forEach((f) => f());
    land.dispose();
    growth.dispose();
    if (glass) {
      glass.dispose();
    }
    for (const m of earth.children) {
      m.geometry.dispose();
    }
    confetti.dispose();
    night.dispose();
    if (herd) {
      herd.dispose();
    }
    if (woods) {
      woods.dispose();
    }
    if (real) {
      real.dispose();
    }
    if (runner) {
      runner.dispose();
    }
    if (crowd) {
      crowd.dispose();
    }
    baseDispose();
  };
  const stats = map.stats;
  map.stats = () => ({
    ...(stats ? stats() : {}), palette, sold: vinyl.sold, near: near ? near.stats() : null, riders: riders.stats(), barriers: vinyl.triangles, growth: growth.stats(), crowd: crowd ? crowd.stats() : null, ...(real ? real.stats() : {}),
  });

  /* THE GAME, for the shell (filmFeed in src/main.js): the judge, which
   * mover slot is which rider, and the course's features as its zones. */
  const film = new Film();
  /* The room's riders, and this page's own, are riders to the judge too, in
   * slots of their own over the movers': SELF, then a guest each. */
  film.setCars([...R.riders.map((r) => ({
    slot: r.slot, group: 0, height: 1.7, label: 'RIDER',
  })), ...Array.from({ length: GUESTS + 1 }, (_, i) => ({
    slot: SELF + i, group: 1 + i, height: 1.7, label: 'RIDER', friend: true,
  }))]);
  film.setGroups(Array.from({ length: GUESTS + 2 }, () => ({ name: 'Rider', size: 1 })));
  /* One rider at a time, so there is never a second in the picture: the shot
   * that counts is the one rider over a gap or a drop. And a take is a run,
   * from the gate to the line, however long this hill is. */
  film.setAlone(true);
  film.setTake(R.takeMs(), R.longestMs);
  /* and the next take is the next rider's: in a room by its own count of them,
   * so that everybody in it films the same one */
  film.onTurn = (n) => {
    R.turn(n);
    film.setTake(R.takeMs(), R.longestMs);
  };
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
    /* Somebody real on a bike has the course to themselves, so nothing the
     * page flies films a rider nobody can see. */
    if (self.on || riders.friendOut()) {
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
    ride: R.ride,
    /* The rider stands at the gate until the take rolls (src/main.js
     * carClock), and for as long as somebody real is on a bike. */
    waits: () => self.on || riders.friendOut(),
  };
  const clear = sightOf(C.parts, ground);
  map.waterAt = C.waterAt || null;
  map.waters = (ground.trenches || []).filter((t) => t.water).map((t) => ({
    ring: [[t.x0, t.z0], [t.x1, t.z0], [t.x1, t.z1], [t.x0, t.z1]], y: t.floor, hue: 0x3e8a86,
  }));
  riders.fallOn(ground.floor, clear.around);
  map.downhill = {
    /* what an opaque thing writes in this pipeline's alpha */
    code: GRASS_CODE,
    /* one of a room's riders this frame, and the frame's end */
    guest(id2, pose, handle, now) {
      riders.guestPut(id2, pose, handle, now);
      const i = riders.guests.findIndex((g) => g.id === id2);
      if (i >= 0) {
        film.groups[2 + i].name = handle || 'Rider';
      }
    },
    sweep: riders.guestSweep,
    id, course, ground, parts: C.parts, riders: R, bikes: riders, time, self, playerBike: riders.playerBike, spawn: C.spawn, crowds: heardAt(heads), heads, runner, banners: (I.barriers || []).map((q) => q.pts), people: crowd ? crowd.list : [], clear,
  };
  map.downhill.past = new RidePast(map.downhill);
  map.attract = {
    path: courseTour(course, ground, clear), speed: 9, lookAhead: 20, aimDrop: 4,
  };
  map.cardLens = cardLens;
  const unworn = [];
  if (stands.wear) {
    stands.wear(light, map.scene);
  }
  light.wear(riders.group, 0.9, 0, 0.9);
  riders.lit(light.uniforms);
  riders.wearWith((mesh) => light.wear(mesh, 0.9, 0, 0.9));
  /* THE STEPS, made when they are first wanted and shown for as long as they
   * are; and paper off the arch, by the hill's own clock */
  let podium = null;
  map.downhill.podiumAt = (s) => podiumAt(course, ground, s);
  map.downhill.podium = (at) => {
    if (podium && (!at || podium.for !== at)) {
      podium.dispose();
      podium = null;
    }
    if (at && !podium) {
      podium = buildPodium(at);
      podium.for = at;
      light.wear(podium.mesh, 0.5);
      map.scene.add(podium.mesh);
    }
  };
  map.downhill.paper = () => {
    confetti.fire(performance.now() - time.behind);
    night.fire(performance.now() - time.behind);
  };
  map.downhill.night = night;
  map.downhill.herd = herd;
  if (crowd) {
    light.wear(crowd.group, 0.6, 0, 0.9);
  }
  if (herd) {
    light.wear(herd.mesh, 0.6, 0, 0.9);
  }
  light.wear(vinyl.mesh, 0.35);
  light.wear(earth, 0);
  light.wear(growth.group, 0);
  light.wear(map.scene, 0.55);
  /* what the ride hangs in front of the lens: scratched, then lit */
  map.wearLight = (root, rim, gloss) => {
    const mats = new Set();
    root.traverse((o) => o.material && mats.add(o.material));
    for (const m of mats) {
      unworn.push(wornOf(m, 'gear', 0.8));
    }
    light.wear(root, rim, gloss, 0.9);
    /* Its program and its buffers go now, behind the page before the ride.
     * The bars are hidden until Ride is pressed, so the first frame of every
     * first ride used to link their program: one late frame at the gate. */
    try {
      sendAll(shell.renderer, map.scene, shell.camera, map.post.rtScene, root);
    } catch (e) {
      console.warn('downhill: the bars will be made on the first frame of the ride', e);
    }
  };
  await step(0.84, 'Setting the sun');
  const still = [props, vinyl.mesh, earth, ...stands.still].filter(Boolean);
  light.bake(still);
  /* and the other hours it can be ridden at, picked on the set up page */
  hours = buildHours({
    map, light, tier, base: sky, roots: still, glass, riders, range: stands.range, pools: stands.pools, trees: stands.trees ? [stands.trees] : [],
    night: (b) => night.on(b, shell.renderer),
  });
  map.downhill.hours = hours;
  await step(0.88, 'Mixing the inks');
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  await walk(map, shell, course, step);
  return map;
}
