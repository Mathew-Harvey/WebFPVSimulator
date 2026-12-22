/*
 * index.js: Squadding Quads' bando, Chatterley Whitfield Colliery, as a map.
 * A MOCK UP for the owner's approval (2026-12-15), built the North Pole
 * Workshop's way (../northpole/index.js): the built map's pipeline does the
 * sky, the ink, the shadows, the colliders and the named gaps; this file
 * hands it the document (./yard.js) and the plan (./plan.js), lays the
 * cutting's floor and names the world.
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
import { drawIsle, wireLines, nearCull, houseInk, flocks } from './draw.js';
import { bandoLayout, tourPoints, G } from './plan.js';
import { sqbandoDocument } from './yard.js';

const NEAR_R = { medium: 60, high: 80 };

/* The cutting's floor and the land past the plot: one plane at zero. */
function drawGround(kit) {
  const g = new THREE.PlaneGeometry(2400, 2400, 4, 4);
  g.rotateX(-Math.PI / 2);
  kit.begin(0, 0, 0, 0, 'npGround');
  kit.add('sqCinder', g);
}

/* The board's picture and share card (CARD_LENS, src/share/orbit.js
 * placeCardCamera), from over the yard's north west corner: the chimney, the boiler house and the headframes past it. */
const CARD_LENS = { eye: [-95, 38, -95], at: [10, 12, 20] };

export async function buildMap(shell, onProgress, options) {
  const qid = qualityFor(options && options.quality).id;
  const low = qid === 'low';
  const { parts, I } = bandoLayout();
  const extra = {
    el: { id: 'sqbando', type: 'sqbando' },
    parts: low ? parts.filter((p) => !(p.fine && !p.solid)) : parts,
    draw: (kit) => {
      drawGround(kit);
      drawIsle(kit, I, low);
    },
    floor: () => 0,
    /* The pads stand on the raised ground (the plan's G), which is a
     * hidden box: from the paving's 0, topUnder reaches only 0.55 m up, so
     * the craft was seated at 0 inside that box and could not lift off
     * (the owner, 2026-12-15 11:06Z: "both new maps i can't take off"). */
    padBase: G + 0.04,
    chunkOf: (x, z, p) => cellOf(p, x, z),
  };
  const map = await buildBuilt(shell, onProgress, { ...(options || {}), document: sqbandoDocument(), extra, sponsorMarks: false, markSpots: [] });
  houseInk(map.post);
  map.id = 'sqbando';
  map.source = 'sqbando';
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
  /* rooks round the chimney's top and over the Hesketh headframe */
  const birds = flocks(map.scene, [
    { c: [-40, G + 44, 0], n: 9, r: [7, 16], h: [2, 10], w: 0.32 },
    { c: [100, G + 18, 33], n: 6, r: [10, 22], h: [4, 12], w: -0.26 },
  ], 7);
  birds.update(0);
  const anim = map.updateAnim;
  map.updateAnim = (step) => {
    anim.call(map, step);
    birds.update(step);
  };
  map.cardLens = CARD_LENS;
  return map;
}
