/*
 * index.js: Squadding Quads' tree field, as a map.
 * A MOCK UP for the owner's approval (2026-12-15), built the North Pole
 * Workshop's way (../northpole/index.js): the built map's pipeline does the
 * sky, the ink, the shadows, the colliders and the named gaps; this file
 * hands it the document (./yard.js) and the plan (./plan.js), lays the
 * ground and names the world.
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
import { drawIsle, wireLines, nearCull, houseInk, flocks } from '../sqbando/draw.js';
import { treesLayout, tourPoints, H, CLUMP, LONE_OAK } from './plan.js';
import { sqtreesDocument } from './yard.js';

const NEAR_R = { medium: 60, high: 80 };

/* The cutting's floor and the land past the plot: one plane at zero. */
function drawGround(kit) {
  const g = new THREE.PlaneGeometry(2400, 2400, 4, 4);
  g.rotateX(-Math.PI / 2);
  kit.begin(0, 0, 0, 0, 'npGround');
  kit.add('sqGrassGreen', g);
}

/* The board's picture and share card (CARD_LENS, src/share/orbit.js
 * placeCardCamera), from the field behind the lone oak and the fork, the town past the edge. */
const CARD_LENS = { eye: [-22, 30, -48], at: [-4, 17, 25] };

export async function buildMap(shell, onProgress, options) {
  const qid = qualityFor(options && options.quality).id;
  const low = qid === 'low';
  const { parts, I } = treesLayout();
  const extra = {
    el: { id: 'sqtrees', type: 'sqtrees' },
    parts: low ? parts.filter((p) => !(p.fine && !p.solid)) : parts,
    draw: (kit) => {
      drawGround(kit);
      drawIsle(kit, I, low);
    },
    floor: () => 0,
    /* The pads stand on the raised ground (the plan's H), which is a
     * hidden box: from the paving's 0, topUnder reaches only 0.55 m up, so
     * the craft was seated at 0 inside that box and could not lift off
     * (the owner, 2026-12-15 11:06Z: "both new maps i can't take off"). */
    padBase: H,
    chunkOf: (x, z, p) => cellOf(p, x, z),
  };
  const map = await buildBuilt(shell, onProgress, { ...(options || {}), document: sqtreesDocument(), extra, sponsorMarks: false, markSpots: [] });
  houseInk(map.post);
  map.id = 'sqtrees';
  map.source = 'sqtrees';
  for (const name of ['plot', 'kerb', 'verge', 'terrain', 'ruts']) {
    const m = map.scene.getObjectByName(name);
    if (m) {
      m.visible = false;
    }
  }
  const props = map.scene.getObjectByName('props');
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
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  /* rooks wheeling over the clump and a pair over the lone oak */
  const birds = flocks(map.scene, [
    { c: [CLUMP.x, H + 14, CLUMP.z], n: 7, r: [8, 18], h: [2, 9], w: 0.28 },
    { c: [LONE_OAK.x, H + 16, LONE_OAK.z], n: 2, r: [6, 10], h: [0, 4], w: -0.4 },
  ], 11);
  birds.update(0);
  const anim = map.updateAnim;
  map.updateAnim = (step) => {
    anim.call(map, step);
    birds.update(step);
  };
  map.cardLens = CARD_LENS;
  return map;
}
