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
import { partnerAllowed } from '../../steam/edition.js';
import { shrineLayout, tourPoints, shrineMarkSpots } from './plan.js';
import { hatsuhiDocument } from './yard.js';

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
const BAND = 0.32;
function roofGeometries(o) {
  const ring = (hx, hz, y, lift) => CORNERS.map(([sx, sz]) => [o.x + sx * hx, y + lift, o.z + sz * hz]);
  const outer = ring(o.ax, o.az, o.y, o.up || 0);
  const inner = ring(o.bx, o.bz, o.y + o.rise, 0);
  const under = ring(o.ax, o.az, o.y - o.t, 0);
  const band = outer.map((p, i) => p.map((v, k) => v + (inner[i][k] - v) * BAND));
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
    quad(tris.eave, outer[i], outer[j], band[j], band[i]);
    quad(tris.snow, band[i], band[j], inner[j], inner[i]);
    quad(tris.eave, under[i], under[j], outer[j], outer[i]);
  }
  quad(tris.snow, inner[0], inner[1], inner[2], inner[3]);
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
      drawIsle(kit, I, low);
      drawRoofs(kit, I);
    },
    floor: () => 0,
    padBase: 0,
    chunkOf: (x, z, p) => cellOf(p, x, z),
  };
  const map = await buildBuilt(shell, onProgress, {
    ...(options || {}), document: hatsuhiDocument(), extra, sponsorMarks: false, markSpots: shrineMarkSpots(partnerAllowed),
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
