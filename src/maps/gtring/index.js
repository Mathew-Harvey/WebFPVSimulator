/*
 * index.js: Ryusei Ring as a map, the owner's ask of 22 December 2026:
 * "create a gt3 race track where i can race the cars vs bots or real people
 * or chase all the same as the bikes but make a solid car racing sim mini
 * game".
 *
 * BUILT ON THE DOWNHILL MAPS' PIPELINE (../downhill/index.js): the built
 * map does the sky, the ink, the colliders, the cull and the named gaps;
 * the light, the drawn surfaces, the crowd, the pines and the rocks are the
 * downhill maps' own. What is this map's is the circuit (./course.js), the
 * ground (./ground.js), what stands on it (./layout.js), what is swept
 * along it (./swept.js) and its paint (./paint.js), and the cars
 * (./cars.js).
 *
 * TWO GAMES ON IT. A pilot films the cars that the physics module drives
 * (./movers.js) with Drift Matsuri's judge, or gets in one and races
 * (../../game/gt/gt.js), which is fetched only then.
 *
 * FOR THE LATENCY RULE: this file loads only when the map is chosen.
 * Everything that stands is baked at load into squares of 175 m, small
 * dressing is drawn near the camera only and not at all on Low, the ground
 * is three materials, and a frame's work on the CPU is the built map's own
 * cull, the crowd's and the cars' matrices. Nothing is allocated a frame.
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
import { warmPrograms } from '../../render/warm.js';
import { sendAll } from '../../render/sendall.js';
import { applyLook } from '../../render/look.js';
import { qualityFor } from '../../render/quality.js';
import { mergeProps } from '../sunny/palette.js';
import { FAMILY_MATERIALS } from '../../props/catalog.js';
import { drawIsle, nearCull, houseInk } from '../sqbando/draw.js';
import { cel } from '../city/vendored/core/toon.js';
import { Film } from '../../game/film.js';
import { GTRING_DOC_ID } from '../registry.js';
import { drawBalls, drawRocks } from '../downhill/nature.js';
import { skinOf, wornOf } from '../downhill/skin.js';
import { drawWindows } from '../downhill/windows.js';
import { buildCrowd } from '../downhill/crowd.js';
import { Flypast, PassingCar } from '../../car/passing.js';
import { Flyby } from './flyby.js';
import { GT3_CARS, GT3_VOICE } from '../../car/specs-gt3.js';
import { veilInk } from '../../car/veil.js';
import { fansMesh } from './fans.js';
import {
  fabricMeshes, keepMesh, paneOf, peakMesh, turnPanes, turning, wireMesh,
} from './fabric.js';
import { HORIZONS, horizonMesh, skyOver } from './horizon.js';
import { wheelParts } from './sights.js';
import { liftOver, sightOf } from '../downhill/sight.js';
import { lensOf } from './lensline.js';
import { hourOf, hoursOf } from './hours.js';
import { SKIES, gradeOf, lightOf } from '../downhill/light.js';
import { skyInView } from '../../render/inview.js';
import { boardArt, boardPartners } from '../../art/partnerboard.js';
import { circuit, pick, pointAt } from './course.js';
import { CIRCUITS } from './circuits.js';
import { circuitDocument } from './document.js';
import { buildLayout, fileUnder } from './layout.js';
import { circuitPaint } from './paint.js';
import {
  fenceLines, flagMesh, landMeshes, roadMeshes, seaMesh, spanMeshes, startLights, tyreArch, tyreMeshes, wallMeshes, wordMeshes,
} from './swept.js';
import { treeMeshes } from './trees.js';
import { woodMeshes } from './woods.js';
import { moversOf } from './movers.js';
import { drivenOf } from './driven.js';
import { filmedOf } from './filmed.js';
import { PAIR_CAR } from './pairs.js';
import { venueWorks } from './venue.js';
import { litCars } from './venuenight.js';
import { MOVER_SLOTS } from '../../game/plantworld.js';
import { LapWire } from '../../net/lapwire.js';
import { GUESTS, buildCars } from './cars.js';

/* The judge's slot for this page's own car; the guests' follow it. */
const SELF = 32;
const NEAR_R = { low: 230, medium: 90, high: 130 };
export const CARD_LENS = CIRCUITS.gtring.lens;

/* The words the film HUD uses here. */
const WORDS = {
  find: 'Find a car', smoke: 'Flat out!', inShot: 'Car in shot', tandem: 'Cars in frame', smokeLabel: 'At speed', lost: 'Find a car', tip: '\nYou are the camera. Chase the cars round the ring for a minute.',
};

/* The places a shot is worth more, for the judge: on Ryusei Ring by hand,
 * and on a real one the seven tightest bends that are not neighbours. */
const ZONES = [1, 5, 7, 8, 10, 12, 14];
function zonesOf(C, real) {
  if (!real) {
    return ZONES.map((no) => C.corners.find((k) => k.no === no));
  }
  const out = [];
  for (const c of [...C.corners].sort((a, b) => a.radius - b.radius)) {
    if (out.length < 7 && out.every((o) => Math.abs(o.apex - c.apex) > C.length / 14)) {
      out.push(c);
    }
  }
  return out;
}

/* The lap six metres up, for the title behind the menu. */
function lapTour(R) {
  const out = [];
  const p = {};
  for (let s = 0; s < R.length; s += 9) {
    pointAt(s, 0, p);
    out.push({ x: p.x, y: p.y + 5, z: p.z });
  }
  return out;
}

/* Where the crowd is heard from: its people counted in 24 m squares. */
function heardAt(people) {
  const cells = new Map();
  for (const p of people) {
    const k = `${Math.floor(p.x / 24)},${Math.floor(p.z / 24)}`;
    const c = cells.get(k) || { x: 0, z: 0, n: 0 };
    c.x += p.x;
    c.z += p.z;
    c.n += 1;
    cells.set(k, c);
  }
  return [...cells.values()].map((c) => ({ x: c.x / c.n, z: c.z / c.n, n: c.n }));
}

/* And where each of them would hold a camera up: x, y, z of everybody. */
function seatsOf(people, rows) {
  const out = [];
  for (const p of people) {
    out.push(p.x, p.y + 1.6, p.z);
  }
  for (const f of rows) {
    const z0 = f.z0 ?? f.z;
    const z1 = f.z1 ?? f.z;
    const n = Math.round(Math.hypot(f.x1 - f.x0, z1 - z0) / 2);
    for (let i = 0; i < n; i += 1) {
      out.push(f.x0 + (i + 0.5) * (f.x1 - f.x0) / n, f.y + 1.6, z0 + (i + 0.5) * (z1 - z0) / n);
    }
  }
  return Float32Array.from(out);
}

/* The lap walked before anybody drives it, so what a first frame would
 * upload is uploaded under the loading screen: as ../downhill/index.js. */
const WALK = [0.16, 0.6, 0.35, 0.8, 0.02, 0.48, 0.92];
const WALK_MS = 1500;
async function walk(map, shell, R, step) {
  const cam = shell.camera;
  const from = cam.position.clone();
  const turned = cam.quaternion.clone();
  const p = {};
  const q = {};
  const t0 = performance.now();
  try {
    /* seven looks at a lap of twenty kilometres leave most of it unsent: all
     * of its shapes go first, and the walk is for what a look makes. The tone
     * the shell lays over every world (../../main.js) is laid now, once as
     * ever: laid after, every shape that has colours would be sent again */
    applyLook(map.scene, shell.quad);
    /* a tree has two shapes, for near and for nearer, and is wearing one */
    const trees = [];
    map.scene.traverse((o) => {
      const l = o.userData.looks;
      if (l && l[0] && l[1] && l[0] !== l[1]) {
        trees.push(o);
      }
    });
    const other = () => {
      for (const o of trees) {
        o.geometry = o.userData.looks[o.geometry === o.userData.looks[0] ? 1 : 0];
      }
    };
    if (trees.length) {
      other();
      sendAll(shell.renderer, map.scene, cam, map.post.rtScene, trees[0].parent);
      other();
    }
    sendAll(shell.renderer, map.scene, cam, map.post.rtScene);
    for (let i = 0; i < WALK.length; i += 1) {
      if (i > 1 && performance.now() - t0 > WALK_MS) {
        break;
      }
      const s = WALK[i] * R.length;
      pointAt(s, 1, p);
      pointAt(s + 30, 0, q);
      cam.position.set(p.x, p.y + 1.2, p.z);
      cam.lookAt(q.x, q.y + 1, q.z);
      cam.updateMatrixWorld(true);
      map.updateShadowFocus(cam.position);
      shell.renderer.shadowMap.needsUpdate = true;
      map.post.render();
      await step(0.92 + (0.08 * (i + 1)) / WALK.length, 'The warm up lap');
    }
  } catch (e) {
    console.warn('gt: the first frames will do their own warming', e);
  }
  cam.position.copy(from);
  cam.quaternion.copy(turned);
  cam.updateMatrixWorld(true);
}

export function buildMap(shell, onProgress, options) {
  return buildCircuit('gtring', GTRING_DOC_ID, shell, onProgress, options);
}

/* Any of ./circuits.js's, by its id. */
export async function buildCircuit(ID, docId, shell, onProgress, options) {
  const qid = qualityFor(options && options.quality).id;
  const low = qid === 'low';
  const tier = low ? 'low' : (qid === 'medium' ? 'medium' : 'high');
  const set = CIRCUITS[ID];
  /* a place may bring a sky of its own */
  const sky = typeof set.sky === 'string' ? SKIES[set.sky] : set.sky;
  /* What is being done, in words, and a moment for it to be drawn. */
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
  /* who has the boards, whose pictures come while the rest is built */
  const sellers = boardPartners(ID);
  const logos = boardArt(sellers);
  await step(0.02, 'Surveying the hillside');
  pick(ID, set.real ? (await set.real()).default : null);
  /* who is there to be filmed, and where they went: their marks are on the
   * road (./rubber.js) */
  const played = set.film ? (await set.film()).default : null;
  circuit().played = played;
  const L = buildLayout();
  const { B, parts, G, C } = L;
  /* and what a small drift place has that a circuit has not */
  const dark = set.venue && set.hour ? hourOf(sky, set.hour) : null;
  const V = set.venue ? venueWorks(set, L, {
    low, tier, sky, dark,
  }) : null;
  const file = V ? V.file : fileUnder;
  await step(0.08, 'Raising the grandstands');
  const extra = {
    el: { id: ID, type: ID },
    parts: low ? parts.filter((p) => !(p.fine && !p.solid)) : parts,
    draw: (kit) => {
      drawIsle(kit, Object.assign(Object.create(B), { balls: [] }), low);
      drawBalls(kit, B.balls, low, file);
      drawRocks(kit, B.rocks, low);
      if (V) {
        V.draw(kit, file);
      }
    },
    floor: G.floor,
    padBase: L.spawn.y,
    chunkOf: (x, z, p) => file(p, x, z),
  };
  const map = await buildBuilt(shell, (f) => onProgress && onProgress(0.08 + f * 0.5), {
    ...(options || {}), document: circuitDocument(docId, set.name, L.spawn, L.gaps), extra, sponsorMarks: false, markSpots: [], inkFacets: false, sky,
  });
  houseInk(map.post);
  gradeOf(map.post, sky);
  if (V) {
    V.pen(map.post);
  }
  /* the ponds and the pools, and at a small place its lagoon: ../../game/water.js */
  map.waters = [...(B.waters || []), ...[...(B.raws || new Map()).values()].filter((q) => q.m === 'dhWater')];
  map.id = ID;
  map.source = ID;
  for (const nm of ['plot', 'kerb', 'verge', 'terrain', 'ruts', 'roads']) {
    const m = map.scene.getObjectByName(nm);
    if (m) {
      m.visible = false;
    }
  }
  if (V) {
    /* the builder's own paint between its gates, which here lies out in the
     * open and not under a road */
    map.scene.getObjectsByProperty('name', 'groundPaint').forEach((m) => {
      m.visible = false;
    });
  }

  await step(0.6, 'Laying the tarmac');
  const props = map.scene.getObjectByName('props');
  const palette = props ? mergeProps(props, map, shell) : { from: 0, to: 0 };
  const anisotropy = tier === 'high' ? 8 : (low ? 2 : 4);
  /* who has a light on in a window after dark, at a place built by its own kit */
  const rooms = V ? { value: 0 } : null;
  const skin = props ? skinOf(props, { low, anisotropy: tier === 'high' ? 4 : (low ? 1 : 2), night: rooms }) : null;
  const paint = V ? V.paint({ low, anisotropy, sun: sky.sun.at }) : circuitPaint({ low, anisotropy, sun: sky.sun.at });
  const earth = new THREE.Group();
  earth.name = 'land';
  earth.add(...(V ? V.earth(paint) : [...landMeshes(paint.land), ...roadMeshes(paint.road, low)]));
  if (set.sea) {
    const sea = seaMesh(paint.sea);
    sea.userData.water = { hue: 0x3f7fa8 };
    earth.add(sea);
  }
  map.scene.add(earth);

  await step(0.68, 'Bolting down the barriers');
  const coat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x4c4868, cache: false,
  });
  const walls = wallMeshes(B, C, cel, wornOf, low, tier === 'high' ? 2 : 1, { list: sellers, art: await logos });
  const tyres = tyreMeshes(B, coat, low);
  const arch = B.tyreArch ? [tyreArch(B.tyreArch, coat)] : spanMeshes(B.spans, coat, low);
  const words = set.real ? wordMeshes(B, cel, low) : null;
  const own = V ? V.stand(cel, coat) : null;
  const fabric = fabricMeshes(B.fab, cel, { low, anisotropy });
  const dressed = new THREE.Group();
  dressed.name = 'trackside';
  dressed.add(...walls.meshes, ...tyres, ...arch, ...(words ? words.meshes : []), ...fabric.meshes, ...(own ? own.meshes : []));
  const wheel = turning(B.moving, fabric.material, wheelParts, low);
  /* What is too small to see from far off is not drawn there: a stack of
   * tyres a metre high, the lettering on a wall. By the square, asked again
   * every few metres; past the haze of a long straight nobody sees it go. */
  const small = [];
  const far = { low: 420, medium: 650, high: 900 }[tier];
  for (const m of dressed.children) {
    const k = { tyres: 1, chalk: 0.8, boards: 0.9, walls: 2.2, fabric: 3, parked: 0.6 }[m.name];
    if (m.name === 'fabric near') {
      small.push({ m, c: m.geometry.boundingSphere.center, d: NEAR_R[tier] + 30 + m.geometry.boundingSphere.radius });
    } else if (k && m.geometry.boundingSphere) {
      small.push({ m, c: m.geometry.boundingSphere.center, d: far * k + m.geometry.boundingSphere.radius });
    }
  }
  let sx = Infinity;
  let sz = Infinity;
  const thin = (at) => {
    if ((at.x - sx) * (at.x - sx) + (at.z - sz) * (at.z - sz) < 64) {
      return;
    }
    sx = at.x;
    sz = at.z;
    for (let i = 0; i < small.length; i += 1) {
      const q = small[i];
      const dx = q.c.x - sx;
      const dz = q.c.z - sz;
      q.m.visible = dx * dx + dz * dz < q.d * q.d;
    }
  };
  /* a wood that is wet through is darker and bluer than one that is not */
  const leafy = () => cel({
    color: set.woods?.wet || 0xffffff, vertexColors: true, bands: 2, tint: 0x46507c, cache: false,
  });
  const leaves = leafy();
  const leavesFar = leafy();
  const wood = set.real ? woodMeshes(B.trees, leaves, leavesFar, { low, tier, pictures: V && low ? null : shell.renderer, ...(V ? { square: V.square, ...set.woods.reach?.[tier], tops: B.tops } : {}) }) : null;
  const woods = wood ? wood.group : new THREE.Group();
  woods.name = 'woods';
  if (!wood) {
    woods.add(...treeMeshes(B.trees, leaves, low));
  }
  map.scene.add(woods);
  map.scene.add(dressed);
  const flags = flagMesh(B.pennants, cel, (m) => FAMILY_MATERIALS[m].c, low, B.panels);
  const fence = fenceLines(B.fences);
  const lamps = startLights(B.lamps);
  if (C.east) {
    /* they look back at the cars on the grid, whichever way it faces */
    lamps.mesh.geometry.rotateY(Math.PI);
  }
  const wire = wireMesh(B.wire);
  map.scene.add(flags.mesh, fence.mesh, lamps.mesh, wire.mesh, ...wheel.meshes);
  const glass = drawWindows([...B.panes.map((p) => ({
    m: 'dhWindow', f: { n: p.face[0], sign: p.face[1] === '+' ? 1 : -1, at: p.face[0] === 'z' ? p.z : p.x }, d: 0, u0: (p.face[0] === 'z' ? p.x : p.z) - p.w / 2, u1: (p.face[0] === 'z' ? p.x : p.z) + p.w / 2, y0: p.y - p.h / 2, y1: p.y + p.h / 2,
  })), ...B.lights.map(paneOf)]);
  turnPanes(glass.mesh, B.panes.length, B.lights);
  map.scene.add(glass.mesh);

  /* THE LIGHT (../downhill/light.js), its near shadow box wide enough for a
   * car's length of road at a car's speed. */
  const down = [];
  const at = {};
  let lowest = Infinity;
  let highest = -Infinity;
  for (let s = 0; s < C.length; s += 14) {
    pointAt(s, 0, at);
    down.push({ x: at.x, y: at.y, z: at.z });
    lowest = Math.min(lowest, at.y);
    highest = Math.max(highest, at.y);
  }
  const light = lightOf(map, shell.renderer, {
    tier,
    shadows: qualityFor(qid).shadows,
    points: down,
    low: lowest - 8,
    high: lowest + (highest - lowest) * 0.7 + 10,
    mist: sky.mist ?? (set.real ? 0.2 : 0.14),
    follow: set.real ? 520 : 0,
    sunAir: sky.air,
    soft: true,
    nearHalf: 30,
    nearAhead: 23,
    floor: G.floor,
  });
  skyOver(map.scene, shell.camera, { turn: ([...ID].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 628, 7) / 100) });
  /* and only the heaps the lens is on: they are all the way round the sky,
   * one triangle in six of a race on Low */
  map.scene.updateMatrixWorld(true);
  skyInView(shell.renderer, map.scene);
  /* at a place kilometres long (./venues.js `wide`) Low has a few squares like
   * that too, further out: ./venue.js draw */
  const near = props && (!low || set.wide) ? nearCull(props, NEAR_R[tier]) : null;

  await step(0.76, 'Opening the gates');
  const people = low ? B.people.filter((p, i) => i % 2 === 0) : B.people;
  /* `self` is the race mode's { on, x, y, z, hx, hz, vx, vy, vz }, and in the
   * drift `show`, how much of one it is putting on. */
  const self = {
    on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vy: 0, vz: 0, show: V ? 0 : undefined,
  };
  /* which way the crowd looks is off the nearest of these */
  const facing = [];
  for (let i = 0; i < C.n; i += 3) {
    facing.push({ x: C.x[i], z: C.z[i], hx: C.hx[i], hz: C.hz[i] });
  }
  const crowd = buildCrowd(people, { points: facing }, low);
  const fans = fansMesh(B.fans, cel, { low, anisotropy });
  map.scene.add(crowd.group, fans.mesh);

  await step(0.82, 'Rolling out the cars');
  const M = V ? V.movers() : moversOf();
  /* what is drawn at the horizon goes with the eye where the place is
   * bigger than its sky */
  const horizon = set.real ? map.scene.children.filter((o) => o.name === 'backdrop' || (o.material && o.material.isShaderMaterial && o.material.uniforms.uTop)) : [];
  const rings = map.scene.getObjectByName('backdrop');
  const ringAt = (k) => rings.children[k].geometry.attributes.position.getX(0);
  let peak = null;
  if (rings && HORIZONS[ID]) {
    /* its own ridges stand where the two plain ones did */
    peak = horizonMesh(HORIZONS[ID], [ringAt(0), ringAt(1)], sky, low);
    rings.visible = false;
  } else if (rings && B.far.length) {
    peak = peakMesh(B.far[0], ringAt(0) + 14, sky.sun.at);
  }
  if (peak) {
    map.scene.add(peak.mesh);
    horizon.push(peak.mesh);
  }
  const keep = B.keep ? keepMesh(B.keep, sky) : null;
  if (keep) {
    map.scene.add(keep.mesh);
  }
  const cars = V ? V.cars(M, (fx) => veilInk(map.post, fx), () => (map.downhill && map.downhill.drifters ? map.downhill.drifters.guests.list : [])) : buildCars({ look: map.look || null, movers: M, parked: B.parked, low, tier });
  map.scene.add(cars.group);
  map.traffic = M.traffic;
  map.restKeepOut = null;
  /* placed here by the clock, and not by the physics module: the race that was
   * run for the camera, or the pairs that were driven for it (./filmed.js); a
   * place with no film of its own has them on two lines (./driven.js) */
  map.driven = played ? filmedOf(played, MOVER_SLOTS, V ? PAIR_CAR : undefined) : drivenOf(M.traffic, MOVER_SLOTS);
  if (!V) {
    cars.touching(map.driven.knocked, map.driven.marks);
  }
  map.sails = map.driven;
  map.uploadTraffic = () => ({ vehicles: map.driven.count, problems: [] });
  map.chaseCars = () => [];
  map.poseCars = (prev, curr, alpha, now) => cars.place(prev, curr, alpha, now);
  map.carTick = (n, poses) => cars.emit(n, poses);
  map.clearSmoke = () => cars.clear();
  map.carGap = (x, y, z, reach) => cars.gapAt(x, y, z, reach);

  const afterDark = own ? own.meshes.filter((o) => o.name === 'lampPools' || o.name === 'town') : [];
  const peaked = own ? own.meshes.filter((o) => o.name === 'peaks') : [];
  let hours = null;
  let lit = null;
  const ahead = new THREE.Vector3();
  const seen = new THREE.Vector3();
  const focus = map.updateShadowFocus;
  /*
   * A LONG LENS BRINGS THE AIR NEAR. The haze goes by how far a place is, and
   * a camera on a pole a hundred and fifty metres off with a lens of ten
   * degrees shows it as if it were twenty: so the car, the pines and the road
   * were all laid over with cream. Seen through a long lens the air is as much
   * clearer as the lens is longer, and a tree has its leaves by how large it is
   * on the screen.
   */
  const fog = map.scene.fog;
  const plain = { near: fog ? fog.near : 0, far: fog ? fog.far : 0, valley: light.uniforms.uDhAir.value.z, most: light.uniforms.uDhAir.value.w };
  let reach = 1;
  const lens = (fov) => {
    const z = fov < 46 ? Math.min(5, 50 / fov) : 1;
    if (z === reach || !fog || (z > 1 && Math.abs(z - reach) < 0.02)) {
      return;
    }
    reach = z;
    fog.near = plain.near * z;
    fog.far = plain.far * z;
    const air = light.uniforms.uDhAir.value;
    air.z = plain.valley / z;
    air.w = plain.most / Math.sqrt(z);
  };
  /* who the people by the fence jump for: whoever is driven too */
  const watched = [...cars.bikes, self];
  /* and the stands, which are one picture that hops: for whoever is driven, or
   * for the car the lens is near */
  const showing = () => {
    const e = shell.camera.position;
    let most = self.on ? self.show : 0;
    for (const b of cars.bikes) {
      most = b.on && b.show > most && (b.x - e.x) ** 2 + (b.z - e.z) ** 2 < 4900 ? b.show : most;
    }
    return most;
  };
  const frame = () => {
    const now = performance.now();
    lens(shell.camera.fov);
    light.drift(now);
    thin(shell.camera.position);
    if (keep) {
      keep.from(shell.camera.position.x, shell.camera.position.y, shell.camera.position.z);
    }
    if (wood) {
      const eye = shell.camera.position;
      wood.frame(eye, reach);
      for (const o of horizon) {
        o.position.x = eye.x;
        o.position.z = eye.z;
        /* and up and down three hundred metres of hills with it, or from the
         * top of them there is sky under the mountains */
        o.position.y = eye.y - 12;
      }
    }
    paint.time.value = (now / 1000) % 3600;
    flags.time.value = (now / 1000) % 3600;
    shell.camera.getWorldDirection(ahead);
    cars.frame(shell.camera.position, reach, ahead);
    if (hours) {
      hours.frame(shell.camera);
      if (hours.sky !== lit) {
        /* who has a light on in a window, and how the mountain stands */
        lit = hours.sky;
        fabric.night.value = lit.beam > 0 ? lit.night || 1 : 0;
        flags.panels.dusk(fabric.night.value);
        if (rooms) {
          rooms.value = fabric.night.value;
        }
        /* the lamps' light on the ground and the stars, where there are any */
        for (const o of afterDark) {
          o.visible = lit.beam > 0;
        }
        /* a drift place's mountain is painted in its own hour, and by night it
         * was as blue as by day */
        for (const o of peaked) {
          const own = (dark || sky).hills;
          if (lit.hills && own) {
            const a = new THREE.Color(lit.hills.far);
            const b = new THREE.Color(own.far);
            o.material.color.setRGB(Math.min(1.1, a.r / b.r), Math.min(1.1, a.g / b.g), Math.min(1.1, a.b / b.b));
          }
        }
        if (keep && lit.hills) {
          keep.tone(sky.hills.near, lit.hills.near);
        }
        if (peak && lit.hills) {
          peak.tone(sky.hills.far, lit.hills.far);
        }
      }
    }
    fans.time.value = (now / 1000) % 3600;
    wheel.frame(now);
    crowd.frame(shell.camera.position, watched, now, ahead);
    if (V) {
      fans.heat.value += (0.25 + 0.75 * showing() - fans.heat.value) * 0.06;
    }
    if (map.downhill && map.downhill.drifters) {
      map.downhill.drifters.frame(now);
    }
  };
  map.updateShadowFocus = (target) => {
    focus(light.aim(target, shell.camera, seen));
    if (near) {
      near.to(shell.camera.position);
    }
    frame();
  };
  if (near) {
    near.to(shell.camera.position);
  }

  const baseDispose = map.dispose;
  map.dispose = () => {
    gone = true;
    map.downhill.past.dispose();
    if (map.downhill.drifters) {
      map.downhill.drifters.dispose();
    }
    cars.dispose();
    if (skin) {
      skin.dispose();
    }
    walls.dispose();
    if (own) {
      own.dispose();
    }
    for (const m of [...tyres, ...arch, ...earth.children]) {
      m.geometry.dispose();
    }
    coat.dispose();
    leaves.dispose();
    leavesFar.dispose();
    if (wood) {
      wood.dispose();
    }
    if (words) {
      words.dispose();
    }
    flags.dispose();
    fence.dispose();
    wire.dispose();
    fabric.dispose();
    wheel.dispose();
    if (keep) {
      keep.dispose();
    }
    if (peak) {
      peak.dispose();
    }
    lamps.dispose();
    glass.dispose();
    light.dispose();
    paint.dispose();
    crowd.dispose();
    fans.dispose();
    baseDispose();
  };
  const stats = map.stats;
  map.stats = () => ({
    ...(stats ? stats() : {}), palette, sold: walls.sold, near: near ? near.stats() : null, cars: cars.stats(), crowd: crowd.stats(),
  });

  /* THE FILMING GAME, for the shell (filmFeed in src/main.js). */
  const film = new Film();
  const ours = V ? M.groups.length : 3;
  film.setCars([...M.riders.map((r) => ({
    slot: r.slot, group: r.group, height: 1.25, label: r.name.toUpperCase(),
  })), ...Array.from({ length: GUESTS + 1 }, (_, i) => ({
    slot: SELF + i, group: ours + i, height: 1.25, label: 'RACER', friend: true,
  }))]);
  film.setGroups([
    ...(V ? M.groups : [{ name: 'The leaders', size: 4 }, { name: 'The chasers', size: 3 }, { name: 'The back markers', size: 3 }]),
    ...Array.from({ length: GUESTS + 1 }, () => ({ name: 'Racer', size: 1 })),
  ]);
  const zones = zonesOf(C, set.real).map((c) => {
    pointAt(c.apex, 0, at);
    return { name: (c.name || `Turn ${c.no}`).toUpperCase(), x: at.x, z: at.z, r: 34 };
  });
  film.setZones(zones);
  map.filmGame = {
    film,
    zones,
    posed: (poses) => cars.posed(poses, self, SELF),
    kicker: set.name,
    words: V ? V.words : WORDS,
    riders: M.riders,
    ride: cars.rideOf,
  };
  /* what the drift cars need of the map */
  const road = {
    name: set.name, sky: sky.sky, scene: map.scene, colliders: map.colliders, light: V && dark ? V.light : null,
  };
  let asked = false;
  let gone = false;
  let busyAt = -1e9;
  const clear = sightOf(parts, G);
  map.downhill = {
    /* which cars are driven here: the race's, or the drift cars
     * (../../game/drift/circuit.js) when the set up page is asked for them */
    wheels: V ? undefined : '',
    only: Boolean(V),
    /* how far the sharp shadows go: ../downhill/light.js `reach` */
    shadows: light.reach,
    get kind() {
      return V || this.wheels === 'drift' ? 'drift' : undefined;
    },
    play() {
      return V || this.wheels === 'drift'
        ? import('../../game/drift/circuit.js').then((m) => m.circuitDrive(road))
        : import('../../game/gt/gt.js').then((m) => m.GtGame);
    },
    /* A friend in a car, and whether they are drawn: a room may hold more
     * drivers than there are cars, and a name with no car under it is a name
     * in the air. The bit that is a surfer's hand is a drift car's
     * here (src/net/pose.js), and theirs is fetched when the first one comes. */
    guest(id, pose, handle, now, kit) {
      if (pose.spinning || V) {
        if (this.drifters) {
          return this.drifters.put(id, pose, handle, now, kit);
        }
        if (!asked) {
          asked = true;
          import('../../game/drift/attach.js').then((m) => {
            if (!gone) {
              m.driftersOf(map.downhill, road);
            }
          }).catch(() => {
            asked = false;
          });
        }
        return false;
      }
      const i = cars.guestPut(id, pose, handle, now, ((pose.ride >> 6) & 1) | ((pose.ride >> 6) & 2), kit, shell.camera.position);
      if (i >= 0 && i < GUESTS) {
        film.groups[3 + 1 + i].name = handle || 'Racer';
      }
      /* false for one there is no car left to draw as */
      return i < 0 || cars.guests[i].k >= 0;
    },
    /* where somebody is, for a room, on a circuit longer than a pose is
     * wide: src/net/lapwire.js */
    wire: set.real ? new LapWire(C) : null,
    sweep(now) {
      cars.guestSweep(now);
      if (this.drifters) {
        this.drifters.sweep(now);
      }
      if (!V) {
        /* a friend has the road: the race that is filmed is put away, and for
         * a few seconds after, for one who is only changing cars */
        if (cars.guests.some((g) => g.on) || (this.drifters && this.drifters.guests.list.some((g) => g.on))) {
          busyAt = now;
        }
        map.driven.away = now - busyAt < 4000;
      }
    },
    drifters: null,
    /* a film of them is heard as well as seen (../../game/reel.js) */
    passing: (audio, level) => new PassingCar(audio, (k) => {
      if (V) {
        return cars.voiceOf(k);
      }
      const spec = GT3_CARS[cars.entries[k].car];
      return { voice: GT3_VOICE[spec.engine], redline: spec.redline };
    }, level),
    /* whoever else in the room is at the wheel, for the race */
    guests: cars.guests,
    /* what a room tells whoever comes in on a quad (src/main.js rideRoom) */
    words: V ? V.told : 'Fly and film the race, or press B to get in a car\nand race your friends.',
    veil: (fx) => veilInk(map.post, fx), id: ID, course: C, laps: set.laps, ground: G, riders: M, bikes: V ? cars.film : cars, self, spawn: L.spawn, crowds: heardAt([...people, ...B.fans.flatMap((f) => Array.from({ length: 6 }, (_, i) => ({ x: f.x0 + (i + 0.5) * (f.x1 - f.x0) / 6, y: f.y, z: (f.z0 ?? f.z) + (i + 0.5) * ((f.z1 ?? f.z) - (f.z0 ?? f.z)) / 6 })))]), people: crowd.list, seats: seatsOf(people, B.fans), clear, lens: () => lensOf(B, clear), lamps, panels: flags.panels, quality: tier, sun: sky.sun.at, stand: set.stand || 0,
  };
  /* and heard by whoever is filming them, while they do */
  map.downhill.past = new (V ? Flypast : Flyby)(map.downhill);
  map.attract = {
    path: liftOver(lapTour(C), clear), speed: V ? 17 : 24, lookAhead: 42, aimDrop: 2.5,
  };
  map.cardLens = set.lens;
  cars.wear(light);
  light.wear(crowd.group, 0.6, 0, 0.9);
  light.wear(fans.mesh, 0.2, 0, 0);
  light.wear(dressed, 0.3);
  light.wear(woods, 0.8, 0, 0.6);
  light.wear(earth, 0);
  light.wear(map.scene, 0.5);
  /* what the race hangs in front of the lens */
  map.wearLight = (root, rim, gloss) => {
    light.wear(root, rim, gloss, 0.5);
  };
  await step(0.87, 'Setting the sun');
  const still = [props, dressed, woods, earth].filter(Boolean);
  light.bake(still);
  /* and the other hours it can be driven at, for the garage (./hours.js). A
   * drift place that is only ever driven after dark is turned to its own here,
   * once, under the loading screen. */
  hours = hoursOf({
    map, light, cars: litCars(cars, () => map.downhill.wheel && map.downhill.wheel.drawn, () => map.downhill.drifters && map.downhill.drifters.guests.list), tier, base: sky, roots: still, windows: glass.mesh,
  });
  map.downhill.hours = hours;
  if (dark) {
    hours.set(set.hour);
  }
  await step(0.9, 'Mixing the inks');
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  /* and again for what a game has hung in the world since, with its pictures:
   * asked for on the grid, so none of it is made in a corner */
  map.downhill.link = () => warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  map.downhill.warm = (mine = null) => {
    const send = (t) => {
      if (t && t.isTexture && t.image && !t.isRenderTargetTexture) {
        shell.renderer.initTexture(t);
      }
    };
    map.scene.traverse((o) => {
      for (const m of o.material ? [o.material].flat() : []) {
        send(m.map);
        send(m.alphaMap);
        for (const u of Object.values(m.uniforms || {})) {
          send(u.value);
        }
      }
    });
    /* the programs asked for first, all of them side by side, and then the
     * shapes: drawn first, each is made alone and waited for */
    const made = warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
    if (mine) {
      sendAll(shell.renderer, map.scene, shell.camera, map.post.rtScene, mine);
    }
    return made;
  };
  await walk(map, shell, C, step);
  /* WHAT STANDS STILL IS LEFT ALONE. Some three hundred and ninety places were
   * worked out again for every picture, and all but forty of them had not
   * moved since the map was made: a scene that recomposes makes every thing in
   * it do so (freezeStill, ../city/bake.js, says why). What moves, which is the
   * cars, the sky that goes with the lens and the lights, is not in this list,
   * and scripts/minigames-check.js --only=drivecircuit,gt looks for one that is */
  for (const root of [...still, crowd.group, fans.mesh, glass.mesh, flags.mesh, fence.mesh, lamps.mesh, wire.mesh, map.scene.getObjectByName('ground')].filter(Boolean)) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      o.matrixAutoUpdate = false;
      o.matrixWorldAutoUpdate = false;
      o.userData.still = true;
    });
  }
  map.scene.matrixAutoUpdate = false;
  return map;
}
