/*
 * index.js: Ryujin Point (surf), the big wave break, the owner's ask of 22
 * December 2026: "make a big wave surfing mini game, where i can chase and
 * film or surf".
 *
 * BUILT ON THE NORTH POLE'S PIPELINE, as the downhill courses are
 * (../downhill/index.js): the built map does the sky, the ink, the shadows and
 * the colliders, this file hands it the document (./yard.js) and the land
 * (./place.js) and draws what parts cannot say. The water is ./sea.js, off the
 * sums in ./wave.js; the light is the downhill's (../downhill/light.js) with a
 * sky of its own.
 *
 * FOR THE LATENCY RULE: this file loads only when the map is chosen, and
 * nothing here is in the flight loop. A frame costs the CPU a handful of
 * numbers a wave and the surfers' poses; the sea is two draws.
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
import { qualityFor } from '../../render/quality.js';
import { mergeProps } from '../sunny/palette.js';
import { cellOf } from '../northpole/frame.js';
import { drawIsle, houseInk } from '../sqbando/draw.js';
import { drawBalls, drawPines, drawRocks } from '../downhill/nature.js';
import { LandBins, landPaint } from '../downhill/land.js';
import { skinOf } from '../downhill/skin.js';
import { buildCrowd } from '../downhill/crowd.js';
import { gradeOf, lightOf } from '../downhill/light.js';
import { uploadTraffic } from '../built/traffic.js';
import { Film } from '../../game/film.js';
import { unwire } from './wire.js';
import { buildSpray } from './spray.js';
import { GUESTS, RIDERS, buildSurfers } from './surfers.js';
import { DOING, NAMES } from './takes.js';
import { SURF_DOC_ID } from '../registry.js';
import { BED, buildPlace } from './place.js';
import { surfDocument } from './yard.js';
import { SIZES, makeBreak } from './wave.js';
import { buildSea } from './sea.js';

export const NAME = 'Ryujin Point';
export const CARD_LENS = { eye: [60, 7, 150], at: [-40, 9, 60] };

/*
 * THE LIGHT. The sun is low, out at sea and behind the wave, a little toward
 * the headland, so that a surfer has it through the lip, down the line and
 * on their shoulder, and the camera on the cliff has it across the water.
 */
const SKY = {
  sun: { color: 0xffd08c, intensity: 3.2, at: [-66, 25, 30], soft: 1 },
  fill: { color: 0x86a6f6, intensity: 0.95, at: [40, 34, -34] },
  bounce: { color: 0xf2bf9a, intensity: 0.42, at: [30, -16, 30] },
  hemi: { sky: 0xbcd2ff, ground: 0x7fa6b8, intensity: 1.4 },
  fog: { color: 0xa8c8e6, near: 2, far: 2.6 },
  sky: {
    top: 0x1f5fb8, mid: 0x6fb2e4, haze: 0xffd8a2, bands: 26,
    cloud: 0xfff1da, cloudOpacity: 0.9, cloudShade: 0xb3aed8, cloudShadeOpacity: 0.6,
  },
  hills: { far: 0x9dbbe0, near: 0x86a8d6 },
  grade: { shadowTint: 0xaab4e6, lightTint: 0xfff4de, saturation: 1.14, lift: 0.005, vignette: 0.18, warmth: 0.045 },
  air: 0xffcb86,
};

/* ------------------------------------------------------------------ */
/* The horizon                                                         */
/* ------------------------------------------------------------------ */

/*
 * WHAT STANDS PAST THE SEA: the great mountain over the bay and the islands
 * out in the haze, flat shapes in two tones each, as a print does them. They
 * ride with the lens, being further than anything here can go.
 */
function horizon(r) {
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const tri = (a, b, d, hex) => {
    c.set(hex);
    for (const p of [a, b, d]) {
      pos.push(...p);
      col.push(c.r, c.g, c.b);
    }
  };
  const at = (a, y, k = 1) => [Math.cos(a) * r * k, y, Math.sin(a) * r * k];
  /* a ridge from angle a0 to a1, h(u) its height, in `hex` with a lit side */
  const ridge = (a0, a1, n, h, hex, k) => {
    for (let i = 0; i < n; i += 1) {
      const u0 = i / n;
      const u1 = (i + 1) / n;
      const p0 = a0 + (a1 - a0) * u0;
      const p1 = a0 + (a1 - a0) * u1;
      tri(at(p0, -3, k), at(p0, h(u0), k), at(p1, h(u1), k), hex);
      tri(at(p0, -3, k), at(p1, h(u1), k), at(p1, -3, k), hex);
    }
  };
  const wob = (u, s) => Math.sin(u * 19 + s) * 0.5 + Math.sin(u * 43 + s * 2.1) * 0.28 + Math.sin(u * 7 + s * 0.7) * 0.6;
  /* the mountain: over the headland's shoulder, where a surfer looks */
  const M0 = 0.62;
  const M1 = 1.5;
  const mid = (M0 + M1) / 2;
  const peak = r * 0.235;
  const cone = (u) => {
    const d = Math.abs(u - 0.5) * 2;
    return peak * (Math.max(0, 1 - d) ** 1.75 * 0.93 + (d < 0.045 ? 0 : 0) + 0.02) - (d < 0.05 ? (0.05 - d) * peak * 0.4 : 0);
  };
  const N = 96;
  ridge(M0, M1, N, cone, 0x5f86bd, 1.02);
  /* its shaded side, away from the sun */
  for (let i = 0; i < N / 2; i += 1) {
    const u0 = i / N;
    const u1 = (i + 1) / N;
    const p0 = M0 + (M1 - M0) * u0;
    const p1 = M0 + (M1 - M0) * u1;
    const q = 0.72;
    const s = (u) => -3 + (cone(u) + 3) * (q + 0.14 * wob(u * 3, 1));
    tri(at(p0, -3, 1.015), at(p0, s(u0), 1.015), at(p1, s(u1), 1.015), 0x5078b2);
    tri(at(p0, -3, 1.015), at(p1, s(u1), 1.015), at(p1, -3, 1.015), 0x5078b2);
  }
  /* the snow, its hem torn down the gullies */
  const snow = (u) => peak * (0.6 + 0.09 * (Math.abs(((u * 26) % 2) - 1) - 0.4) + 0.05 * wob(u * 5, 2));
  for (let i = 0; i < N * 2; i += 1) {
    const u0 = i / (N * 2);
    const u1 = (i + 1) / (N * 2);
    const h0 = cone(u0);
    const h1 = cone(u1);
    const s0 = Math.min(h0, snow(u0));
    const s1 = Math.min(h1, snow(u1));
    if (h0 - s0 < 0.01 && h1 - s1 < 0.01) {
      continue;
    }
    const p0 = M0 + (M1 - M0) * u0;
    const p1 = M0 + (M1 - M0) * u1;
    const hex = p0 < mid ? 0xc4d2f0 : 0xfff3e2;
    tri(at(p0, s0, 1.01), at(p0, h0, 1.01), at(p1, h1, 1.01), hex);
    tri(at(p0, s0, 1.01), at(p1, h1, 1.01), at(p1, s1, 1.01), hex);
  }
  /* the hills round its foot, and the islands */
  ridge(0.3, 1.9, 90, (u) => 10 + 9 * wob(u * 1.4, 0.3) + 14 * Math.sin(u * Math.PI), 0x86a8d6, 0.99);
  ridge(3.72, 4.02, 30, (u) => Math.sin(u * Math.PI) ** 0.6 * (17 + 5 * wob(u, 1)), 0x9dbbe0, 1);
  ridge(3.62, 3.86, 24, (u) => Math.sin(u * Math.PI) ** 0.7 * (9 + 3 * wob(u, 4)), 0x86a8d6, 0.99);
  ridge(4.36, 4.7, 30, (u) => Math.sin(u * Math.PI) ** 0.8 * (12 + 4 * wob(u, 2.2)), 0xa8c2e4, 1);
  ridge(2.18, 2.42, 24, (u) => Math.sin(u * Math.PI) ** 0.7 * (11 + 4 * wob(u, 3.1)), 0xb2c4de, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'horizon';
  mesh.renderOrder = -7;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* The land                                                            */
/* ------------------------------------------------------------------ */

function drawLand(ground, into) {
  for (const g of ground.grids) {
    const { x0, z0, step, nx, nz } = g;
    /* one ground, whichever grid says it: the higher is what is there */
    const h = (i, j) => g.H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
    const node = (i, j) => {
      const gx = (h(i + 1, j) - h(i - 1, j)) / (2 * step);
      const gz = (h(i, j + 1) - h(i, j - 1)) / (2 * step);
      const l = Math.sqrt(gx * gx + gz * gz + 1);
      const x = x0 + i * step;
      const z = z0 + j * step;
      const y = h(i, j);
      return { p: [x, y, z], n: [-gx / l, 1 / l, -gz / l], a: [Math.sqrt(gx * gx + gz * gz), y] };
    };
    const other = ground.grids[g === ground.grids[0] ? 1 : 0];
    const tri = (a, b, c) => {
      if (Math.max(a.p[1], b.p[1], c.p[1]) < -5) {
        return;
      }
      const x = (a.p[0] + b.p[0] + c.p[0]) / 3;
      const z = (a.p[2] + b.p[2] + c.p[2]) / 3;
      const y = (a.p[1] + b.p[1] + c.p[1]) / 3;
      if (g !== ground.grids[0] && x > other.x0 && x < other.x1 && z > other.z0 + 8 && z < other.z1 && other.at(x, z) > y - 0.5) {
        return;
      }
      into.tri(a, c, b, x, z);
    };
    for (let j = 0; j + 1 < nz; j += 1) {
      for (let i = 0; i + 1 < nx; i += 1) {
        const a = node(i, j);
        const b = node(i + 1, j);
        const c = node(i, j + 1);
        const d = node(i + 1, j + 1);
        tri(a, b, d);
        tri(a, d, c);
      }
    }
  }
}

/* ------------------------------------------------------------------ */

const WORDS = {
  find: 'Find a surfer', smoke: 'What a turn!', inShot: 'Surfer in shot', tandem: 'Surfers in frame', smokeLabel: 'Throwing spray', lost: 'Find a surfer', tip: '\nYou are the camera. Chase the surfers down the wave for a minute.',
};

/* Where the crowd is heard from: its people counted in 12 m squares. */
function crowdsOf(people) {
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

/* Whether one place can be seen from another over the water between. */
function clearOf(brk, a, b, t) {
  for (let i = 1; i < 6; i += 1) {
    const u = i / 6;
    if (brk.depth(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, t).wet) {
      return false;
    }
  }
  return true;
}

export async function buildMap(shell, onProgress, options) {
  const qid = qualityFor(options && options.quality).id;
  const low = qid === 'low';
  const fine = qid === 'high' || qid === 'ultra';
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
  await step(0.02, 'Raising the headland');
  const place = buildPlace({ low });
  const { B, ground } = place;
  const landBins = new LandBins(170);
  const extra = {
    el: { id: 'surf', type: 'surf' },
    parts: low ? place.parts.filter((p) => !(p.fine && !p.solid)) : place.parts,
    draw: (kit) => {
      drawLand(ground, landBins);
      drawIsle(kit, Object.assign(Object.create(B), { balls: [] }), low);
      drawBalls(kit, B.balls, low, cellOf);
      drawPines(kit, B.pines, low);
      drawRocks(kit, B.rocks, low);
    },
    floor: ground.floor,
    padBase: place.spawn.y,
    chunkOf: (x, z) => `sf${Math.floor(x / 130)}_${Math.floor(z / 130)}`,
  };
  const map = await buildBuilt(shell, (f) => onProgress && onProgress(0.02 + f * 0.5), {
    ...(options || {}), document: surfDocument(SURF_DOC_ID, NAME, place.spawn), extra, sponsorMarks: false, markSpots: [], inkFacets: false, sky: SKY,
  });
  houseInk(map.post);
  gradeOf(map.post, SKY);
  map.id = 'surf';
  map.source = 'surf';
  for (const nm of ['plot', 'kerb', 'verge', 'terrain', 'ruts', 'roads', 'backdrop', 'groundPaint']) {
    const m = map.scene.getObjectByName(nm);
    if (m) {
      m.visible = false;
    }
  }
  await step(0.56, 'Painting the cliffs');
  const props = map.scene.getObjectByName('props');
  const palette = props ? mergeProps(props, map, shell) : { from: 0, to: 0 };
  const aniso = fine ? 4 : (low ? 1 : 2);
  const skin = props ? skinOf(props, { low, anisotropy: aniso }) : null;
  const land = landPaint({ id: 'surf', low, sun: SKY.sun.at, anisotropy: aniso });
  const earth = new THREE.Group();
  earth.name = 'land';
  earth.add(...landBins.meshes(land.hill, 'hill', !low));
  map.scene.add(earth);
  const light = lightOf(map, shell.renderer, {
    tier: low ? 'low' : (qid === 'medium' ? 'medium' : 'high'),
    shadows: qualityFor(qid).shadows,
    points: [-190, -130, -70, -10, 50, 110].map((x) => ({ x, y: 14, z: 290 })),
    low: -4,
    high: 26,
    mist: 0.12,
    sunAir: SKY.air,
  });

  await step(0.64, 'Bringing the swell in');
  let brk = makeBreak((options && options.surfSize) || 'heavy');
  const sun = new THREE.Vector3(...SKY.sun.at).normalize();
  const fog = map.scene.fog;
  const sky = {
    sun, sunColor: 0xffd490, low: 0xffd9a8, high: 0x5f9fdc, fog: SKY.fog.color, air: SKY.air, near: fog.near * 0.8, far: fog.far, mist: 0.2,
  };
  let sea = buildSea(brk, sky, { low, anisotropy: aniso });
  map.scene.add(sea.group);
  const far = horizon(map.scene.getObjectByName('backdrop') ? 560 : 500);
  map.scene.add(far);

  await step(0.74, 'Letting the crowd in');
  const crowd = place.people.length ? buildCrowd(place.people, { points: place.watch }, low) : null;
  if (crowd) {
    map.scene.add(crowd.group);
  }

  /* THE SEA'S CLOCK, seconds: every wave, surfer and drop of spray is where
   * it is because of this number. It stands still when `hold` says so. */
  const clock = {
    t: 60, last: -1, hold: false, from: null, share: null,
  };
  /* What the surfers read of the sea, whichever day it is. */
  const water = {
    get brk() { return brk; }, spray: null, now: () => clock.t,
  };
  water.spray = buildSpray(brk, sea, { low, fine });
  map.scene.add(water.spray.group);
  const surfers = buildSurfers(water, low);
  map.scene.add(surfers.group);
  await step(0.8, 'Sending the first surfers out');
  surfers.learn();
  const crowds = place.people.length ? crowdsOf(place.people) : [];

  const focus = map.updateShadowFocus;
  const seen = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  map.updateShadowFocus = (target) => {
    focus(light.aim(target, shell.camera, seen));
    const now = performance.now();
    if (surfers.filmAt !== null) {
      clock.t = surfers.filmAt;
    } else if (clock.from) {
      clock.t = clock.from();
    } else if (!clock.hold && clock.last >= 0) {
      clock.t += Math.min(0.1, Math.max(0, (now - clock.last) / 1000));
      if (clock.share) {
        /* nudged to the room's sea and never jumped, unless it is far out */
        const off = clock.share() - clock.t;
        clock.t += Math.abs(off) > 0.5 ? off : off * 0.05;
      }
    }
    clock.last = now;
    light.drift(now);
    sea.frame(clock.t);
    surfers.frame(clock.t);
    shell.camera.getWorldDirection(ahead);
    /* the sun across the picture: its way along the lens's right */
    const l = Math.hypot(ahead.x, ahead.z) || 1;
    water.spray.frame(clock.t, (-ahead.z * sun.x + ahead.x * sun.z) / l);
    for (let i = 0; i < 4; i += 1) {
      const f = surfers.all[i];
      sea.blob(i, f.x, f.y, f.z, f.on ? (f.air ? 0.9 : 1.25) : 0);
    }
    far.position.set(shell.camera.position.x, 0, shell.camera.position.z);
    if (crowd) {
      crowd.frame(shell.camera.position, surfers.all, now, ahead);
    }
  };
  const baseDispose = map.dispose;
  map.dispose = () => {
    if (skin) {
      skin.dispose();
    }
    light.dispose();
    land.dispose();
    surfers.dispose();
    water.spray.dispose();
    sea.dispose();
    far.geometry.dispose();
    far.material.dispose();
    for (const m of earth.children) {
      m.geometry.dispose();
    }
    if (crowd) {
      crowd.dispose();
    }
    baseDispose();
  };
  const stats = map.stats;
  map.stats = () => ({
    ...(stats ? stats() : {}), palette, sea: sea.triangles, crowd: crowd ? crowd.stats() : null,
  });
  /* The day's swell: 'clean', 'heavy' or 'giant'. The tables are made again
   * and nothing is compiled. */
  const setSize = (size) => {
    if (!SIZES[size] || size === brk.size.id) {
      return;
    }
    brk = makeBreak(size);
    sea.dispose();
    map.scene.remove(sea.group);
    water.spray.dispose();
    map.scene.remove(water.spray.group);
    sea = buildSea(brk, sky, { low, anisotropy: aniso });
    water.spray = buildSpray(brk, sea, { low, fine });
    map.scene.add(sea.group, water.spray.group);
    surfers.learn();
    sea.frame(clock.t);
  };

  /* FILMING THEM: the judge of Drift Matsuri (src/game/film.js), the riders
   * and a room's surfers its subjects. A barrel with somebody in it is worth
   * the most, and so is a turn that throws spray. */
  const film = new Film();
  const MOST = RIDERS + 1 + GUESTS;
  film.setCars(Array.from({ length: MOST }, (_, i) => ({
    slot: i, group: i, height: 1.6, label: i < RIDERS ? NAMES[i].toUpperCase() : 'SURFER', friend: i >= RIDERS,
  })));
  film.setGroups(Array.from({ length: MOST }, () => ({ name: 'Surfer', size: 1 })));
  film.setZones(Array.from({ length: RIDERS + 1 }, () => ({
    name: 'IN THE BARREL', x: 0, z: 9999, r: 7,
  })));
  const people = Array.from({ length: MOST }, () => ({
    on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, tx: 1, tz: 0, vx: 0, vy: 0, vz: 0, speed: 0, distance: 0, yawRate: 0, curvature: 0, slip: 0,
  }));
  const posed = () => {
    for (let i = 0; i < MOST; i += 1) {
      const f = surfers.all[i];
      const p = people[i];
      p.on = Boolean(f && f.on && f.state !== DOING.out);
      const Z = film.zones[i];
      if (Z) {
        Z.z = 9999;
      }
      if (!p.on) {
        continue;
      }
      p.x = f.x;
      p.y = f.y;
      p.z = f.z;
      /* the bots film from in front of the wave, never from inside it */
      p.side = f.hz >= 0 ? -1 : 1;
      p.hx = f.hx;
      p.hz = f.hz;
      p.tx = f.hx;
      p.tz = f.hz;
      p.vx = f.vx;
      p.vy = f.vy;
      p.vz = f.vz;
      p.speed = Math.hypot(f.vx, f.vz);
      p.slip = f.air || Math.abs(f.vs) > 0.75 ? 0.7 : 0;
      if (i < RIDERS && film.cars[i].label !== f.name) {
        film.cars[i].label = f.name;
        film.groups[i].name = f.name;
      }
      if (Z && i < RIDERS && surfers.now[i].tube) {
        Z.x = f.x;
        Z.z = f.z;
      }
    }
    return people;
  };
  /* How low a bot's camera may be: over the water, or in the barrel. */
  const floor = (x, y, z) => {
    if (y > brk.size.h * 1.4) {
      return 0.6;
    }
    const D = brk.depth(x, y, z, clock.t);
    return (D.wet ? D.top : D.under) + 0.6;
  };
  map.filmGame = {
    floor,
    film, zones: film.zones, posed, kicker: NAME, words: WORDS, riders: NAMES.slice(0, RIDERS).map((name, slot) => ({ slot, name })), ride: null,
  };
  const wire = {};
  /*
   * THE SHELL'S CAMERA GAME IS THE CARS' (src/main.js trafficOn): the judge is
   * fed where the module's vehicles are. A surfer is nobody's vehicle, the
   * wave they are on is a sum the plant has never heard of, so the module
   * is given the one it needs to have any, up and down a line sixty
   * metres under the sea where nothing flies, and who is filmed is `posed` above.
   */
  const keel = [0, 40].map((x) => ({ x, y: -60, z: 0 }));
  map.traffic = {
    roads: [{
      index: 0, points: keel, closed: false, element: 'surf-keel', lane: 0, reverse: false, length: 40, modulePoints: 2, line: null,
    }],
    vehicles: [{
      slot: 0, road: 0, offset: 0, topSpeed: 1, lateral: 1, drift: 0, length: 1, width: 0.5, height: 0.5, clearance: 0, kind: 'train', style: 'dh', variant: 1, seed: 1, element: 'surf-keel-0', name: '',
    }],
    problems: [],
    drawn: [],
    field: null,
  };
  map.restKeepOut = null;
  map.uploadTraffic = (sim) => uploadTraffic(sim, map.traffic);
  map.chaseCars = () => [];
  map.poseCars = () => {};
  map.carTick = () => {};
  map.downhill = {
    id: 'surf',
    /* the game there is to get on: surfing, and not a bike */
    play: () => import('../../game/surf.js').then((m) => m.Surf),
    rideTip: 'Fly and film the surfers, or press B to surf\nand let your friends film you.',
    /* flown alone, under the way to take off */
    flyTip: (touch) => (touch ? 'Chase the surfers, or pause and pick Surf it.' : 'Chase the surfers, or press B to surf.'),
    /* what the wire says of a surfer is a place on a wave */
    unwire: (pose) => unwire(pose, brk, clock.t),
    guest(id, pose, handle, now) {
      surfers.guestPut(id, pose, handle, now);
      const i = surfers.guests.findIndex((g) => g.id === id);
      if (i >= 0) {
        film.groups[RIDERS + 1 + i].name = handle || 'Surfer';
      }
    },
    sweep: surfers.guestSweep,
    course: { id: 'surf', name: NAME },
    ground,
    bikes: surfers,
    self: surfers.self,
    crowds,
    people: [],
    clear: (a, b) => clearOf(brk, a, b, clock.t),
    /* whether a place is under the water, for a quad */
    wet: (x, y, z) => y < brk.size.h * 1.35 && brk.depth(x, y, z, clock.t).wet,
    /* who a quad has flown into, or null: a surfer is solid too */
    hit(x, y, z) {
      for (const f of surfers.all) {
        if (f && f.on && f.state !== DOING.out && Math.abs(f.y - y) < 2.4) {
          const u = Math.max(0, Math.min(1.7, (x - f.x) * f.nx + (y - f.y) * f.ny + (z - f.z) * f.nz));
          if (Math.hypot(x - f.x - f.nx * u, y - f.y - f.ny * u, z - f.z - f.nz * u) < 0.5) {
            return f;
          }
        }
      }
      return null;
    },
    /* and what the sea does about one that is */
    splash(x, y, z) {
      const top = Math.max(y, brk.depth(x, y, z, clock.t).top);
      for (let i = 0; i < 26; i += 1) {
        const a = i * 2.4;
        const r = 1 + (i % 5) * 0.9;
        water.spray.put(clock.t, x + Math.cos(a) * 0.4, top, z + Math.sin(a) * 0.4, brk.speed * 0.4 + Math.cos(a) * r, 4 + (i % 7) * 1.5, Math.sin(a) * r, 0.22 + (i % 4) * 0.1, 0.9 + (i % 3) * 0.25, i % 2);
      }
    },
    clock,
    setSize,
    get brk() { return brk; },
    get spray() { return water.spray; },
    bed: BED,
  };
  void wire;
  /* for the harness, as window.__downhill is */
  window.__surf = map.downhill;
  map.attract = {
    path: [], speed: 9, lookAhead: 20, aimDrop: 2,
  };
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    map.attract.path.push({ x: -30 + 120 * Math.cos(a), y: 24 + 6 * Math.sin(a * 2), z: 150 + 90 * Math.sin(a) });
  }
  map.cardLens = CARD_LENS;
  if (crowd) {
    light.wear(crowd.group, 0.6, 0, 0.9);
  }
  light.wear(surfers.group, 0.95, 0.35, 0.9);
  surfers.lift();
  light.wear(earth, 0);
  light.wear(map.scene, 0.55);
  /* what the game hangs in front of the lens is lit as the surfers are */
  map.wearLight = (root, rim, gloss) => light.wear(root, rim, gloss, 0.9);
  await step(0.86, 'Setting the sun');
  light.bake([props, earth].filter(Boolean));
  await step(0.9, 'Mixing the inks');
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  return map;
}
