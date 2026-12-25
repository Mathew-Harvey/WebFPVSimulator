/*
 * build.js: a big wave break, any of them, from what says where it is.
 *
 * BUILT ON THE NORTH POLE'S PIPELINE, as the downhill courses are
 * (../downhill/index.js): the built map does the sky, the ink, the shadows and
 * the colliders, this file hands it the document (./yard.js) and the land and
 * draws what parts cannot say. The water is ./sea.js, off the sums in
 * ./wave.js; the light is the downhill's (../downhill/light.js) with a sky of
 * the place's own.
 *
 * Ryujin Point (./index.js) hands it a place that was made up. The others
 * hand it a real one: a coast, its reef and what stands on it, packed in
 * ./real/ by scripts/surf-spots.py and drawn by ./coast.js.
 *
 * FOR THE LATENCY RULE: this file loads only when a break is chosen, and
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
import { skyInView } from '../../render/inview.js';
import { buildMap as buildBuilt } from '../built/index.js';
import { warmPrograms } from '../../render/warm.js';
import { qualityFor } from '../../render/quality.js';
import { shadowOnly } from '../../render/shadowrate.js';
import { mergeProps } from '../sunny/palette.js';
import { cellOf } from '../northpole/frame.js';
import { drawIsle, houseInk } from '../sqbando/draw.js';
import { drawBalls, drawRocks } from '../downhill/nature.js';
import { forestMeshes } from '../downhill/real/forest.js';
import { LandBins, landPaint } from '../downhill/land.js';
import { skinOf } from '../downhill/skin.js';
import { GRASS_CODE, gradeOf, lightOf } from '../downhill/light.js';
import { uploadTraffic } from '../built/traffic.js';
import { Film } from '../../game/film.js';
import { Waters } from '../../game/surffall.js';
import {
  RIM, coastPaint, farMesh, landMeshes, reliefOf, rimMesh,
} from './coast.js';
import { boardArt, boardPartners } from '../../art/partnerboard.js';
import { buildCloth } from './cloth.js';
import { buildFleet } from './fleet.js';
import { buildFolk } from './folk.js';
import { realGround } from './ground.js';
import { cellAt } from './shore.js';
import { unwire } from './wire.js';
import { buildSpray } from './spray.js';
import { SeaPast } from '../../game/surfsound.js';
import { GUESTS, RIDERS, buildSurfers } from './surfers.js';
import { DOING, NAMES } from './takes.js';
import { BED } from './place.js';
import { surfDocument } from './yard.js';
import { SIZES, Z_LINE, makeBreak } from './wave.js';
import { buildSea } from './sea.js';

const WORDS = {
  find: 'Find a surfer', smoke: 'What a turn!', inShot: 'Surfer in shot', tandem: 'Surfers in frame', smokeLabel: 'Throwing spray', lost: 'Find a surfer', over: 'Find the next one', tip: '\nYou are the camera. Chase the surfers down the wave for a minute.',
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

/*
 * THE HEAPED CLOUDS, IN FRONT OF THE SKY. The light has the dome painted after
 * everything that stands in front of it, and the clouds write no depth, so it
 * went over them. They go after it, and as far off as it, so that every hill
 * there is stands in front of them. A place turns the ring of them round by
 * `turn`, presses them down to `flat` of their height and lifts them by `lift`,
 * once, here, so that no two places have the one sky.
 */
function cloudsLast(scene, camera, { turn = 0, flat = 1, lift = 0 } = {}) {
  scene.traverse((o) => {
    if (o.name === 'comicCumulus') {
      const far = (camera.far / 1.8) * 0.985;
      o.renderOrder = 4;
      o.material.vertexShader = o.material.vertexShader.replace(/gl_Position = projectionMatrix \* (\w+);/, `gl_Position = projectionMatrix * vec4( $1.xyz * ( ${far.toFixed(1)} / length( $1.xyz ) ), 1.0 );`);
      o.material.needsUpdate = true;
      o.parent.rotation.y = turn;
      o.parent.scale.y = flat;
      o.position.y = lift;
    }
  });
}

/*
 * WHAT STANDS STILL IS LEFT WHERE IT IS. three works out where every part of a
 * scene is before each picture, and two thirds of a spot's parts are ground,
 * houses, trees and the places people stand, which never move: the people move
 * in their own lists. So those are placed here once and passed over from then
 * on, and so is the scene's own place, which if it is worked out again has
 * every part under it worked out again too. The town does the same for its
 * thousands (freezeStill in ../city/bake.js). A square with a thing that turns
 * in it is left as it was. Whoever moves one of these after this has to call
 * updateMatrixWorld(true) on it; check:surfsolids looks for anything that moved
 * and was not.
 */
function leaveStill(scene, roots) {
  scene.updateMatrixWorld(true);
  const still = (o) => {
    if (o.userData.turning) {
      return false;
    }
    let all = true;
    for (const c of o.children) {
      all = still(c) && all;
    }
    if (all) {
      /* read by scripts/surf-solids-check.js, and by nothing else */
      o.userData.still = o.matrixAutoUpdate;
      o.matrixAutoUpdate = false;
      o.matrixWorldAutoUpdate = false;
    }
    return all;
  };
  for (const g of roots) {
    if (g) {
      still(g);
    }
  }
  /* the plain clouds the heaped ones stand in for are hidden for good, and go
   * where the lens goes all the same, so they are told not to */
  const heaped = scene.getObjectByName('comicCumulus');
  for (const card of heaped ? heaped.parent.children : []) {
    if (!card.visible) {
      card.updateMatrixWorld = () => {};
    }
  }
  scene.matrixAutoUpdate = false;
}

/*
 * ONE MESH A SQUARE, AND THREE PICTURES OF IT. The square's people and trees
 * come twice (./shore.js LAYER), each part a group of its own. Here they are put
 * end to end in the square's one mesh, near people and trees, what there is one
 * of, far people and trees, so which of them is drawn is where the draw starts
 * and stops. The shadows are the near ones': only what is by the lens has one.
 * What was built with the polar kit was filed by that map's squares, which are
 * not these, so a place had two sets of squares lying over one another and a
 * draw for each: those go in to the square here their middle is in.
 * Returns the squares that have a choice.
 */
function layered(props) {
  const groups = new Map();
  const guest = new Set();
  const middle = new THREE.Vector3();
  for (const g of [...props.children]) {
    const first = /^props:n/.test(g.name) && g.children.find((m) => m.geometry && !m.userData.shadowProxy);
    if (!first) {
      continue;
    }
    if (!first.geometry.boundingSphere) {
      first.geometry.computeBoundingSphere();
    }
    middle.copy(first.geometry.boundingSphere.center);
    const name = `props:${cellAt(middle.x, middle.z)}`;
    const home = props.children.find((q) => q.name === name);
    if (home) {
      home.add(...g.children);
      props.remove(g);
    } else {
      g.name = name;
    }
    guest.add(name.slice(6));
  }
  for (const g of [...props.children]) {
    const [, key, n] = /^props:([^~]*)(?:~(\d))?$/.exec(g.name) || [];
    if (!key || !key.startsWith('sf')) {
      continue;
    }
    if (!groups.has(key)) {
      groups.set(key, [null, null, null, null, null]);
    }
    /* 1 2 are drawn before what there is one of, 3 4 after */
    groups.get(key)[n === undefined ? 2 : { 1: 0, 2: 1, 3: 3, 4: 4 }[n]] = g;
  }
  const out = [];
  const one = (list) => {
    const g = new THREE.BufferGeometry();
    const parts = list.filter(Boolean).map((m) => m.geometry);
    for (const [name, a] of Object.entries(parts[0].attributes)) {
      const all = parts.map((p) => p.attributes[name]);
      if (all.some((q) => !q)) {
        continue;
      }
      const data = new a.array.constructor(all.reduce((n, q) => n + q.array.length, 0));
      let o = 0;
      for (const q of all) {
        data.set(q.array, o);
        o += q.array.length;
      }
      g.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize, a.normalized));
    }
    const idx = new Uint32Array(parts.reduce((n, p) => n + (p.index || p.attributes.position).count, 0));
    const at = [];
    let o = 0;
    let base = 0;
    for (const m of list) {
      at.push(o);
      if (!m) {
        continue;
      }
      const p = m.geometry;
      const n = (p.index || p.attributes.position).count;
      for (let i = 0; i < n; i += 1) {
        idx[o + i] = base + (p.index ? p.index.getX(i) : i);
      }
      o += n;
      base += p.attributes.position.count;
    }
    at.push(o);
    g.setIndex(new THREE.BufferAttribute(base < 65536 ? Uint16Array.from(idx) : idx, 1));
    g.userData = { ...parts[0].userData };
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return [g, at];
  };
  for (const [key, five] of groups) {
    if (!guest.has(key) && !five.some((g, i) => g && i !== 2)) {
      continue;
    }
    const home = five[2] || five.find(Boolean);
    const looks = new Map();
    const shades = [];
    five.forEach((g, i) => {
      for (const m of g ? [...g.children] : []) {
        g.remove(m);
        if (m.userData.shadowProxy) {
          if (i < 3) {
            shades.push(m);
          } else {
            m.geometry.dispose();
          }
          continue;
        }
        if (i === 0) {
          /* the people here are drawn by ./folk.js, one by one: this was for
           * their shadows */
          m.geometry.dispose();
          continue;
        }
        const k = `${m.material.uuid}|${m.renderOrder}|${m.receiveShadow}`;
        if (!looks.has(k)) {
          looks.set(k, [null, null, null, null, null]);
        }
        const row = looks.get(k);
        row[i] = row[i] ? new THREE.Mesh(one([row[i], m])[0], m.material) : m;
      }
      if (g && g !== home) {
        props.remove(g);
      }
    });
    home.name = home.name.replace(/~\d$/, '');
    if (shades.length > 1 && shades.every((m) => m.material === shades[0].material)) {
      shades[0].geometry = one(shades)[0];
      shades.length = 1;
      /* the hook that keeps it out of the picture holds on to its geometry */
      shadowOnly(shades[0]);
    }
    if (shades.length) {
      home.add(...shades);
    }
    for (const row of looks.values()) {
      const first = row.find(Boolean);
      const [geo, at] = one(row);
      for (const m of row) {
        if (m) {
          m.geometry.dispose();
        }
      }
      const m = new THREE.Mesh(geo, first.material);
      m.name = first.name;
      m.receiveShadow = first.receiveShadow;
      m.castShadow = first.castShadow;
      m.renderOrder = first.renderOrder;
      m.matrixAutoUpdate = false;
      home.add(m);
      if (at[2] > at[0] || at[5] > at[3]) {
        geo.setDrawRange(at[0], at[3] - at[0]);
        out.push({
          key, geo, at, box: geo.boundingBox, folk: true, trees: true,
        });
      }
    }
  }
  return out;
}

/* How far off a square of people, and of trees, goes over to the far ones. */
const PLAIN = { low: [50, 110], high: [90, 170] };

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

/*
 * A solid that is under the ground all over, and is drawn by nothing. A cliff
 * is laid along a line without asking where the hill has come up over it, so a
 * third of the boxes at the tallest of these places were inside the hill: no
 * quad can touch them, and every one was looked at when it flew by.
 */
function buried(p, floor) {
  if (p.t !== 'box' || p.draw || !p.solid) {
    return false;
  }
  const top = p.hi[1] + 0.3;
  const [w, d] = [p.hi[0] - p.lo[0], p.hi[2] - p.lo[2]];
  const nx = Math.max(2, Math.ceil(w));
  const nz = Math.max(2, Math.ceil(d));
  for (let i = 0; i <= nx; i += 1) {
    for (let j = 0; j <= nz; j += 1) {
      if (floor(p.lo[0] + (w * i) / nx, p.lo[2] + (d * j) / nz) < top) {
        return false;
      }
    }
  }
  return true;
}

/*
 * `def` is a break: { id, name, docId, spot (./wave.js's), sky, place(opts)
 * (./place.js's), cardLens, attract { at, wide, deep, speed }, light { points,
 * low, high, mist } }, and either `drawLand(ground, bins)` with a `horizon(r)`
 * of its own, or `real`, the packed ground of a real coast, with `look`
 * (./coast.js LOOK), `rim` its far colours, `rough` (./ground.js), `air` { near,
 * far } in metres, `cull` how far off its buildings are drawn, `clouds` how the
 * heaped ones hang (cloudsLast), `sea` what ./sea.js is told of its colour, its
 * bottom and how far down the line its waves go (`end`).
 */
export async function buildBreak(def, shell, onProgress, options) {
  /* the far land and the sea with it are drawn as far off as RIM, and the sky
   * past them, or from the air the sea stops at a ring where the dome is */
  const SKY = { ...def.sky, out: RIM + 110 };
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
  /* who is on the contest's marks, whose pictures come while the rest is built */
  const sellers = boardPartners(def.id);
  const logos = boardArt(sellers);
  await step(0.02, def.real ? 'Raising the coast' : 'Raising the headland');
  const coast = def.real && def.real.mid ? realGround(def.real, { rough: def.rough }) : null;
  const place = def.place({ low, fine, coast });
  const { B, ground } = place;
  /* few triangles to a square, so the squares are large: a draw costs more */
  const landBins = new LandBins(340);
  const extra = {
    el: { id: 'surf', type: 'surf' },
    parts: place.parts.filter((p) => !(low && p.fine && !p.solid) && !buried(p, ground.floor)),
    draw: (kit) => {
      if (def.drawLand) {
        def.drawLand(ground, landBins);
      }
      drawIsle(kit, Object.assign(Object.create(B), { balls: [] }), low);
      drawBalls(kit, B.balls, low, cellOf);
      drawRocks(kit, B.rocks, low);
      if (place.draw) {
        place.draw(kit, low);
      }
    },
    floor: ground.floor,
    padBase: place.spawn.y,
    chunkOf: cellAt,
  };
  const map = await buildBuilt(shell, (f) => onProgress && onProgress(0.02 + f * 0.5), {
    ...(options || {}), document: surfDocument(def.docId, def.name, place.spawn), extra, sponsorMarks: false, markSpots: [], inkFacets: false, sky: SKY,
  });
  houseInk(map.post);
  gradeOf(map.post, SKY);
  map.id = def.id;
  map.source = def.id;
  for (const nm of ['plot', 'kerb', 'verge', 'terrain', 'ruts', 'roads', 'backdrop', 'groundPaint']) {
    const m = map.scene.getObjectByName(nm);
    if (m) {
      m.visible = false;
    }
  }
  cloudsLast(map.scene, shell.camera, def.clouds);
  /* and only the heaps the lens is on: they are all the way round the sky, and
   * were four in ten of all the triangles there are on Low */
  map.scene.updateMatrixWorld(true);
  skyInView(shell.renderer, map.scene);
  await step(0.56, 'Painting the cliffs');
  const props = map.scene.getObjectByName('props');
  const palette = props ? mergeProps(props, map, shell) : { from: 0, to: 0 };
  const squares = props ? layered(props) : [];
  const aniso = fine ? 4 : (low ? 1 : 2);
  const skin = props ? skinOf(props, {
    low,
    anisotropy: aniso,
    /* a boulder here is seen across the bay: a stone's own marks on it were
     * courses of brick */
    over: { rock: [21, 0.8] },
  }) : null;
  let land = null;
  let earth = null;
  let away = null;
  if (coast) {
    const relief = reliefOf(def.real.far, SKY.sun.at, { low, ribs: def.ribs });
    land = coastPaint(coast, def.look, {
      low, sun: SKY.sun.at, anisotropy: aniso, relief,
    });
    earth = landMeshes(coast, land.hill, { low, cast: !low });
    away = farMesh(def.real, coast, land.away, low, relief);
  } else {
    earth = new THREE.Group();
    earth.name = 'land';
    if (def.drawLand) {
      land = landPaint({ id: 'surf', low, sun: SKY.sun.at, anisotropy: aniso });
      earth.add(...landBins.meshes(land.hill, 'hill', !low));
    }
  }
  map.scene.add(earth);
  if (away) {
    map.scene.add(away);
  }
  /* WHAT GROWS: a list from the place, drawn as the bikes' woods are */
  const tier = low ? 'low' : (qid === 'medium' ? 'medium' : 'high');
  const woods = B.woods && B.woods.length ? forestMeshes(B.woods, { low, tier, near: 0.75 }) : null;
  if (woods) {
    map.scene.add(woods.group);
  }
  const cloth = B.cloth && B.cloth.idx.length ? buildCloth(B.cloth, def.name, low) : null;
  if (cloth) {
    map.scene.add(cloth.mesh);
  }
  const light = lightOf(map, shell.renderer, {
    tier,
    shadows: qualityFor(qid).shadows,
    points: def.light.points,
    low: def.light.low,
    high: def.light.high,
    mist: def.light.mist,
    sunAir: SKY.air,
  });

  await step(0.64, 'Bringing the swell in');
  let brk = makeBreak((options && options.surfSize) || 'heavy', def.spot);
  const sun = new THREE.Vector3(...SKY.sun.at).normalize();
  const fog = map.scene.fog;
  /* a real coast is seen through as much air as there is, however near the
   * dome behind it stands */
  if (def.air) {
    fog.near = def.air.near;
    fog.far = def.air.far;
  }
  if (def.cull) {
    map.setCullRadius(def.cull);
  }
  const water0 = def.sea || {};
  const sky = {
    sun, sunColor: 0xffd490, low: 0xffd9a8, high: 0x5f9fdc, fog: SKY.fog.color, air: SKY.air, near: fog.near * 0.8, far: fog.far, mist: 0.2, ...water0.sky,
  };
  /* a wave's cloth stops where its numbers do, still as high as a man, and from
   * the air that was a ruled end lying on the sea: it is let down over the next
   * hundred and sixty metres */
  const wet = {
    low, anisotropy: aniso, end: water0.end || Z_LINE + 160, ink: water0.ink || null, bed: def.real ? { ...def.real.bed, ...water0.bed } : (place.bed ? { ...place.bed, ...water0.bed } : null),
  };
  let sea = buildSea(brk, sky, wet);
  map.scene.add(sea.group);
  const far = def.horizon ? def.horizon(map.scene.getObjectByName('backdrop') ? 560 : 500) : rimMesh(def.real, def.rim, SKY.sun.at);
  if (far) {
    map.scene.add(far);
  }
  const fleet = place.fleet && place.fleet.length ? buildFleet(place.fleet, low, { list: sellers, art: await logos }) : null;
  if (fleet) {
    map.scene.add(fleet.group);
  }

  await step(0.74, 'Letting the crowd in');
  /* whoever the place stood about, near the lens and nowhere else, and whoever
   * is of the shore, for as long as their square has its near picture up */
  const state = new Map(squares.map((q) => [q.key, q]));
  const about = [...place.people, ...(B.ashore || [])];
  const crowd = about.length ? buildFolk(about, place.watch, (p, d) => {
    if (!p.square) {
      return d < (low ? 34 : 66);
    }
    const q = state.get(p.square);
    return q ? q.folk : d < 90;
  }, { low, cold: Boolean(B.cold) }) : null;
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
    heap: (P, k, u, z, t) => sea.heap(P, k, u, z, t),
    proud: (P, k, u, z, t) => sea.proud(P, k, u, z, t),
    get brk() { return brk; }, spray: null, now: () => clock.t, eye: () => shell.camera.position,
  };
  water.spray = buildSpray(brk, sea, { low, fine });
  map.scene.add(water.spray.group);
  const surfers = buildSurfers(water, low, fine);
  map.scene.add(surfers.group);
  await step(0.8, 'Sending the first surfers out');
  /* half a second of rides to work out, and the page breathes between: all in
   * one go the bar stopped, and so did whatever else the page was at */
  while (!surfers.learnt()) {
    surfers.learnSome(14);
    await new Promise((go) => {
      setTimeout(go, 0);
    });
  }
  const crowds = place.people.length ? crowdsOf(place.people) : [];

  /* WHAT THE LENS SEES OF THE WAVES, THE BOATS AND THE FAR LAND. three asks it
   * of a mesh, and these are one mesh each to be one draw each: so it is asked
   * here of each wave and each boat, once a picture, and what is behind the
   * lens is not sent. Asked as the scene is drawn and not in the frame below,
   * because the shell moves the lens after that. */
  const cone = new THREE.Frustum();
  const lens = new THREE.Matrix4();
  map.scene.onBeforeRender = (r, s, camera) => {
    cone.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = shell.camera.position;
    sea.cull(cone, eye, camera);
    const [few, plain] = PLAIN[low ? 'low' : 'high'];
    for (const q of squares) {
      const d = q.box.distanceToPoint(eye);
      const folk = d < (q.folk ? few + 8 : few);
      const trees = d < (q.trees ? plain + 8 : plain);
      if (folk !== q.folk || trees !== q.trees) {
        q.folk = folk;
        q.trees = trees;
        const { at } = q;
        const from = folk ? at[0] : (trees ? at[1] : at[2]);
        q.geo.setDrawRange(from, (trees ? (folk ? at[3] : at[4]) : at[5]) - from);
      }
    }
    if (fleet) {
      fleet.cull(cone, eye);
    }
    if (away) {
      away.userData.cull(cone);
    }
  };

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
      /* a room's sea goes on while a slow page draws, so all of it counts */
      const dt = Math.min(clock.share ? 2 : 0.1, Math.max(0, (now - clock.last) / 1000));
      clock.t += dt;
      if (clock.share) {
        /* nudged to the room's sea and never jumped, unless it is far out: as
         * much a second however many pictures that second has */
        const off = clock.share() - clock.t;
        clock.t += Math.abs(off) > 0.5 ? off : off * Math.min(1, dt * 3);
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
    if (far) {
      /* what is past the coast is a bearing and an angle: it goes up with the
       * lens as well, or from the air the mountain stands in the sea. A horizon
       * that has the swell lying in it stays down (at/bank.js) */
      far.position.set(shell.camera.position.x, def.horizon && !far.userData.rides ? 0 : shell.camera.position.y, shell.camera.position.z);
    }
    if (fleet) {
      fleet.frame(brk, clock.t, shell.camera);
    }
    if (place.frame) {
      place.frame(map, clock.t, shell.camera);
    }
    if (cloth) {
      cloth.frame(now / 1000);
    }
    if (woods) {
      woods.frame(shell.camera.position, now);
    }
    if (crowd) {
      crowd.frame(shell.camera.position, surfers.all, now, ahead);
    }
  };
  const baseDispose = map.dispose;
  map.dispose = () => {
    map.downhill.past.dispose();
    if (skin) {
      skin.dispose();
    }
    light.dispose();
    if (land) {
      land.dispose();
    }
    surfers.dispose();
    water.spray.dispose();
    sea.dispose();
    if (far) {
      far.geometry.dispose();
      far.material.dispose();
    }
    if (away) {
      away.geometry.dispose();
    }
    if (fleet) {
      fleet.dispose();
    }
    for (const m of earth.children) {
      m.geometry.dispose();
    }
    if (cloth) {
      cloth.dispose();
    }
    if (woods) {
      woods.dispose();
    }
    if (crowd) {
      crowd.dispose();
    }
    baseDispose();
  };
  const stats = map.stats;
  map.stats = () => ({
    ...(stats ? stats() : {}), palette, sold: fleet && fleet.sold, sea: sea.triangles, crowd: crowd ? crowd.stats() : null, woods: woods ? woods.stats() : null,
  });
  /* The day's swell: 'clean', 'heavy' or 'giant'. The tables are made again
   * and nothing is compiled. */
  const setSize = (size) => {
    if (!SIZES[size] || size === brk.size.id) {
      return;
    }
    brk = makeBreak(size, def.spot);
    sea.dispose();
    map.scene.remove(sea.group);
    water.spray.dispose();
    map.scene.remove(water.spray.group);
    sea = buildSea(brk, sky, wet);
    water.spray = buildSpray(brk, sea, { low, fine });
    map.scene.add(sea.group, water.spray.group);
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
  /* how much water there is between a lens and somebody: a lip is looked
   * through, and round, and the wave is not */
  film.setSight((cam, p) => {
    const d = Math.hypot(p.x - cam.x, p.y + 0.8 - cam.y, p.z - cam.z);
    let wet = 0;
    for (let j = 1; j < 10; j += 1) {
      const k = j / 10;
      wet += brk.depth(cam.x + (p.x - cam.x) * k, cam.y + (p.y + 0.8 - cam.y) * k, cam.z + (p.z - cam.z) * k, clock.t).wet ? 1 : 0;
    }
    return wet * d < 22;
  });
  const people = Array.from({ length: MOST }, () => ({
    on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, tx: 1, tz: 0, vx: 0, vy: 0, vz: 0, speed: 0, distance: 0, yawRate: 0, curvature: 0, slip: 0, fell: false, hail: false,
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
      /* where they are drawn, which in a fall is out in front of the foam that
       * has them: the marks are for who can be seen */
      const out = f.state === DOING.down && !f.far;
      p.x = f.x + (out ? f.heap[0].x : 0);
      p.y = f.y + (out ? f.heap[0].up : 0);
      p.z = f.z;
      if (!out && i < RIDERS) {
        /* the middle of whoever is on the board, and not of the board: they
         * stand out from the wall it is on, and the box round them was beside
         * them (the judge looks 0.8 m over the place it is given) */
        const e = f.mesh.matrix.elements;
        p.x = e[12] + e[4] * 0.75;
        p.y = e[13] + e[5] * 0.75 - 0.8;
        p.z = e[14] + e[6] * 0.75;
      }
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
      p.fell = f.state === DOING.down;
      p.hail = f.hail > 0;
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
    film, zones: film.zones, posed, kicker: def.name, words: WORDS, riders: NAMES.slice(0, RIDERS).map((name, slot) => ({ slot, name })), ride: null,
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
    id: def.id,
    /* the game there is to get on: surfing, and not a bike */
    play: () => import('../../game/surf.js').then((m) => m.Surf),
    rideTip: 'Fly and film the surfers, or press B to surf\nand let your friends film you.',
    /* flown alone, under the way to take off */
    flyTip: (touch) => (touch ? 'Chase the surfers, or pause and pick Surf it yourself.' : 'Chase the surfers, or press B to surf.'),
    /* what the wire says of a surfer is a place on a wave */
    unwire: (pose) => unwire(pose, brk, clock.t),
    /* true when they are drawn, which the nearest are */
    guest(id, pose, handle, now, kit) {
      const drawn = surfers.guestPut(id, pose, handle, now, kit);
      const i = surfers.guests.findIndex((g) => g.id === id);
      if (i >= 0) {
        film.groups[RIDERS + 1 + i].name = handle || 'Surfer';
      }
      return drawn;
    },
    sweep: surfers.guestSweep,
    course: { id: def.id, name: def.name },
    ground,
    bikes: surfers,
    self: surfers.self,
    crowds,
    people: [],
    clear: (a, b) => clearOf(brk, a, b, clock.t),
    /* whether a place is under the water, for a quad */
    wet: (x, y, z) => (y < brk.size.h * 1.35 && brk.depth(x, y, z, clock.t).wet) || Boolean(place.wet && place.wet(x, y, z)),
    /* and how high it stands under one, for the height on its screen */
    waterTop: (x, y, z) => brk.depth(x, y, z, clock.t).under,
    /* and how the water goes, for one that is in it: asked where, into `out`
     * (../../game/water.js, Dunk) */
    flow() {
      const W = new Waters();
      return (x, y, z, out) => {
        W.at(brk.raw, x, y, z * brk.dir, clock.t, out);
        out.vz *= brk.dir;
      };
    },
    code: GRASS_CODE,
    fleet,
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
      return fleet ? fleet.hit(x, y, z) : null;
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
    /* the sea, for a quad */
    past: new SeaPast(() => brk, clock),
    /* where a quad takes off, which is where the film's long lens stands */
    spawn: place.spawn,
    setSize,
    get brk() { return brk; },
    get spray() { return water.spray; },
    bed: BED,
  };
  void wire;
  const loop = def.attract || { at: [-30, 24, 150], wide: 120, deep: 90 };
  map.attract = {
    path: [], speed: loop.speed || 9, lookAhead: 20, aimDrop: 2,
  };
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    map.attract.path.push({ x: loop.at[0] + loop.wide * Math.cos(a), y: loop.at[1] + 6 * Math.sin(a * 2), z: loop.at[2] + loop.deep * Math.sin(a) });
  }
  map.cardLens = def.cardLens;
  if (crowd) {
    light.wear(crowd.group, 0.6, 0, 0.9);
  }
  light.wear(surfers.group, 0.95, 0.35, 0.9);
  surfers.lift();
  if (fleet) {
    light.wear(fleet.group, 0.6, 0.2, 0.6);
  }
  light.wear(earth, 0);
  if (away) {
    light.wear(away, 0);
  }
  if (woods) {
    woods.wear(light, map.scene);
  }
  light.wear(map.scene, 0.55);
  /* what the game hangs in front of the lens is lit as the surfers are */
  map.wearLight = (root, rim, gloss) => light.wear(root, rim, gloss, 0.9);
  await step(0.86, 'Setting the sun');
  light.bake([props, earth, woods && woods.group, cloth && cloth.mesh].filter(Boolean));
  await step(0.9, 'Mixing the inks');
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  leaveStill(map.scene, [props, earth, woods && woods.group, crowd && crowd.group, map.scene.getObjectByName('ground')]);
  return map;
}
