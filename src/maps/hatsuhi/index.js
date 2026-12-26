/*
 * index.js: Hatsuhi Shrine as a map, the New Year map of January 2027.
 * Built the North Pole Workshop's and the Squadding Quads maps' way
 * (../northpole/index.js, ../sqtrees/index.js): the built map's pipeline
 * does the sky, the ink, the shadows, the colliders, the cull, the named
 * gaps and the marks, in the late sun; this file hands it the document
 * (./yard.js) and the plan (./plan.js), draws the hall roofs the plan's
 * builder cannot say, lays the snow and names the world.
 *
 * THE ROOFS are the one shape of this map's own: a hip roof with a fascia,
 * a flat soffit and its corners turned up, the eave band in the roof's
 * colour and the rest under snow, each face flat so the two band ramp
 * lights it as one plane and the pen draws its edges. Baked into the
 * built map's batches as everything else is.
 *
 * FOR THE LATENCY RULE: this file loads only when the map is chosen.
 * Everything is baked into the built map's batches and merged one batch a
 * look per chunk (../sunny/palette.js); the dressing (the ema, the
 * icicles) is drawn near the camera only and not at all on Low. Per frame
 * the CPU adds one walk of the near cells, nothing allocated.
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
import { drawIsle, wireLines, nearCull, houseInk } from '../sqbando/draw.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partnerAllowed } from '../../steam/edition.js';
import { shrineLayout, tourPoints, shrineMarkSpots, roofLift, ROOF_RINGS } from './plan.js';
import { hatsuhiDocument } from './yard.js';
import { SUN_SNOW } from '../../render/sunlooks.js';

const NEAR_R = { medium: 50, high: 70 };

/* The snow beyond the hill: one plane at the ground, 2.4 km, in cells. */
function drawSnow(kit) {
  const g = new THREE.PlaneGeometry(2400, 2400, 4, 4);
  g.rotateX(-Math.PI / 2);
  kit.begin(0, 0, 0, 0, 'npGround');
  kit.add('npSnow', g);
}

/*
 * A HIP ROOF (see the plan's Shrine.roof). Corners in order round the
 * rectangle; the outer ring at the eave's top with its corners lifted,
 * the band ring a third of the way in, the inner ring at the top, and the
 * soffit's ring under the eave. Each triangle is faced away from the
 * roof's middle, so the winding never has to be thought about.
 */
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
/* Snow lies on the roof from the second ring up, a hand's depth thick, so
 * its edge is a lip the pen draws across the sweep. */
const SNOW_FROM = 1;
function roofGeometries(o) {
  const ring = (f, lift, dy = 0) => CORNERS.map(([sx, sz]) => [
    o.x + sx * (o.ax + (o.bx - o.ax) * f),
    o.y + roofLift(f) * o.rise + lift + dy,
    o.z + sz * (o.az + (o.bz - o.az) * f),
  ]);
  /* the eave's corners turn up, and the lift dies away up the roof */
  const rings = ROOF_RINGS.map((f, k) => ring(f, k === 0 ? (o.up || 0) : (k === 1 ? (o.up || 0) * 0.3 : 0)));
  const st = Math.min(0.32, Math.max(0.12, o.rise * 0.1));
  const snowRings = ROOF_RINGS.map((f, k) => ring(f, k === 1 ? (o.up || 0) * 0.3 : 0, st));
  const outer = rings[0];
  const under = CORNERS.map(([sx, sz]) => [o.x + sx * o.ax, o.y - o.t, o.z + sz * o.az]);
  const centre = [o.x, o.y - o.t / 2, o.z];
  const tris = { eave: [], snow: [], under: [] };
  const tri = (list, a, b, c) => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - centre[0];
    const my = (a[1] + b[1] + c[1]) / 3 - centre[1];
    const mz = (a[2] + b[2] + c[2]) / 3 - centre[2];
    if (nx * mx + ny * my + nz * mz < 0) {
      list.push(...a, ...c, ...b);
    } else {
      list.push(...a, ...b, ...c);
    }
  };
  const quad = (list, a, b, c, d) => {
    tri(list, a, b, c);
    tri(list, a, c, d);
  };
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    for (let k = 0; k < SNOW_FROM; k += 1) {
      quad(tris.eave, rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]);
    }
    /* the lip: from the bare roof up to the snow's edge */
    quad(tris.snow, rings[SNOW_FROM][i], rings[SNOW_FROM][j], snowRings[SNOW_FROM][j], snowRings[SNOW_FROM][i]);
    for (let k = SNOW_FROM; k + 1 < ROOF_RINGS.length; k += 1) {
      quad(tris.snow, snowRings[k][i], snowRings[k][j], snowRings[k + 1][j], snowRings[k + 1][i]);
    }
    quad(tris.eave, under[i], under[j], outer[j], outer[i]);
  }
  const top = snowRings[ROOF_RINGS.length - 1];
  quad(tris.snow, top[0], top[1], top[2], top[3]);
  quad(tris.under, under[0], under[1], under[2], under[3]);
  const make = (arr) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    return g;
  };
  return { eave: make(tris.eave), snow: make(tris.snow), under: make(tris.under) };
}

function drawRoofs(kit, I) {
  for (const o of I.roofs) {
    const g = roofGeometries(o);
    kit.begin(0, 0, 0, 0, cellOf(o, o.x, o.z));
    kit.add(o.m, g.eave);
    kit.add(o.snow || o.m, g.snow);
    kit.add(o.under || o.m, g.under);
  }
}

/*
 * THE CEDARS AS A MANGAKA DRAWS THEM. The owner, 2026-12-22, on the first
 * build: "maps should be comic cell shaded and less poly world styling".
 * A stack of straight cones is the poly world tree. A cedar under snow in a
 * comic is a column of boughs that sag at the tips, each a scalloped skirt
 * with a softer, lumpier skirt of snow lying on it. So on Medium and High
 * each tier is that: an apex, a ring bowed in a little, and a rim of
 * alternate tips and notches, the tips dropped below the notches; the snow
 * the same with a wavy rim lying on the bough's upper half. Every vertex's
 * normal points out from the middle of the whole tree (the Bando's crown
 * trick), so the two band ramp draws one terminator down the tree and the
 * pen inks its outline and leaves its inside clean. Same extents as the
 * plan's tiers, so its solids stay inside. Low keeps the whorls.
 */
const TIER_N = 14;
const TIER_VARIANTS = 6;
function tierUnit(k, snow) {
  const pos = [];
  const idx = [];
  const jit = (i) => {
    const h = Math.abs(Math.sin((i + 1) * 91.7 + k * 37.3 + (snow ? 11 : 0)) * 4375.85);
    return h - Math.floor(h);
  };
  /* the snow stops short of the bough's point, so each tier's tip shows dark */
  const apexY = snow ? 0.9 : 1;
  pos.push(0, apexY, 0);
  const midY = snow ? 0.62 : 0.5;
  const midR = snow ? 0.4 : 0.47;
  for (let i = 0; i < TIER_N; i += 1) {
    const a = (i / TIER_N) * Math.PI * 2;
    pos.push(Math.cos(a) * midR, midY, Math.sin(a) * midR);
  }
  for (let i = 0; i < TIER_N; i += 1) {
    const a = ((i + (snow ? 0.5 * jit(i) : 0)) / TIER_N) * Math.PI * 2;
    const tip = i % 2 === 0;
    let r;
    let y;
    if (snow) {
      r = 0.7 + 0.14 * jit(i + 20);
      y = 0.16 + 0.12 * jit(i + 40);
    } else {
      r = tip ? 0.94 + 0.06 * jit(i) : 0.74 + 0.06 * jit(i);
      y = tip ? -0.1 - 0.05 * jit(i + 7) : 0.04;
    }
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let i = 0; i < TIER_N; i += 1) {
    const j = (i + 1) % TIER_N;
    const m0 = 1 + i;
    const m1 = 1 + j;
    const r0 = 1 + TIER_N + i;
    const r1 = 1 + TIER_N + j;
    idx.push(0, m1, m0);
    idx.push(m0, m1, r1, m0, r1, r0);
  }
  if (!snow) {
    const c = pos.length / 3;
    pos.push(0, 0.12, 0);
    for (let i = 0; i < TIER_N; i += 1) {
      idx.push(c, 1 + TIER_N + i, 1 + TIER_N + ((i + 1) % TIER_N));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
const TIERS = {
  fir: Array.from({ length: TIER_VARIANTS }, (_, k) => tierUnit(k, false)),
  snow: Array.from({ length: TIER_VARIANTS }, (_, k) => tierUnit(k, true)),
};
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _t = new THREE.Vector3();
const _n = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
function cedarGeometry(tree, snow) {
  const parts = [];
  const cy = tree.base + tree.h * 0.42;
  const halfH = tree.h * 0.55;
  tree.tiers.forEach((t, k) => {
    const v = Math.floor(((tree.spin / (Math.PI * 2)) * 977 + k * 3) % TIER_VARIANTS);
    const g = (snow ? TIERS.snow : TIERS.fir)[v].clone();
    _q.setFromAxisAngle(UP, tree.spin + k * 1.3);
    _s.set(t.rk, t.th, t.rk);
    _m.compose(_t.set(tree.x, t.b, tree.z), _q, _s);
    g.applyMatrix4(_m);
    parts.push(g);
  });
  const g = mergeGeometries(parts, false);
  const pos = g.attributes.position;
  const nor = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    _n.set((pos.getX(i) - tree.x) / tree.R, ((pos.getY(i) - cy) / halfH) * 0.7 + (snow ? 0.55 : 0.1), (pos.getZ(i) - tree.z) / tree.R).normalize();
    nor[i * 3] = _n.x;
    nor[i * 3 + 1] = _n.y;
    nor[i * 3 + 2] = _n.z;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}
function drawCedars(kit, I) {
  for (const tree of I.cedars || []) {
    kit.begin(0, 0, 0, 0, cellOf(tree.cell, tree.x, tree.z));
    kit.add(tree.m, cedarGeometry(tree, false));
    kit.add('npSnowTip', cedarGeometry(tree, true));
  }
}

/* The board's picture and share card (CARD_LENS, src/share/orbit.js
 * placeCardCamera): from over the approach's west side, the drum bridge
 * and the stair in front, the pagoda and the hall over the wall, the
 * torii climbing the hill behind. */
const CARD_LENS = { eye: [-4, 30, 118], at: [-14, 12, -40] };

export async function buildMap(shell, onProgress, options) {
  const qid = qualityFor(options && options.quality).id;
  const low = qid === 'low';
  const { parts, I } = shrineLayout();
  const extra = {
    el: { id: 'hatsuhi', type: 'hatsuhi' },
    parts: low ? parts.filter((p) => !(p.fine && !p.solid)) : parts,
    draw: (kit) => {
      drawSnow(kit);
      drawIsle(kit, low ? I : { ...I, cones: I.cones.filter((c) => !c.cedar) }, low);
      if (!low) {
        drawCedars(kit, I);
      }
      drawRoofs(kit, I);
    },
    floor: () => 0,
    padBase: 0,
    chunkOf: (x, z, p) => cellOf(p, x, z),
  };
  const map = await buildBuilt(shell, onProgress, {
    /* the snow's light under the new art style, as the North Pole's */
    ...(options || {}), sunLook: SUN_SNOW, document: hatsuhiDocument(), extra, sponsorMarks: false, markSpots: shrineMarkSpots(partnerAllowed),
  });
  houseInk(map.post);
  map.id = 'hatsuhi';
  map.source = 'hatsuhi';
  for (const name of ['plot', 'kerb', 'verge', 'terrain', 'ruts']) {
    const m = map.scene.getObjectByName(name);
    if (m) {
      m.visible = false;
    }
  }
  const props = map.scene.getObjectByName('props');
  if (props) {
    for (const g of props.children) {
      if (!g.name.startsWith('props:nn')) {
        continue;
      }
      for (const m of [...g.children]) {
        if (m.userData.shadowProxy) {
          g.remove(m);
          m.geometry.dispose();
        }
      }
    }
  }
  const palette = props ? mergeProps(props, map, shell) : { from: 0, to: 0 };
  const stats = map.stats;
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
  map.stats = () => ({ ...(stats ? stats() : {}), palette, near: near ? near.stats() : null });
  map.attract = { path: tourPoints().map(([x, y, z]) => ({ x, y, z })), speed: 9, lookAhead: 20, aimDrop: 6 };
  map.scene.add(wireLines(I));
  map.cardLens = CARD_LENS;
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  return map;
}
