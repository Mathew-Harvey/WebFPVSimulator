/*
 * venue.js: what ./index.js does another way at a small drift place
 * (./venues.js), in one answer: its ground and its paint, what stands along
 * the road, and drift cars in place of the race's.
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
import { buildSliders, slidersOf } from './sliders.js';
import { kerbsideMeshes, paintedLines, treeLine, venueLand, venueRoad, tideMesh } from './venuemesh.js';
import { venuePaint, venuePen } from './venuepaint.js';
import { circuit } from './course.js';
import { nightMeshes, peaksMesh } from './venuenight.js';

/* The squares what is built is filed under, from `yard`, the middle of where
 * most of it stands: bigger than a big circuit's, for there are few of them
 * and all of them are in sight. Far ones, and those drawn only near by. A
 * place kilometres long says how many times that is right for it (its
 * `wide` in ./venues.js), and so do its road, its land, its walls and its trees. */
const FILE = [260, 130];

/* What the film HUD says here. */
const WORDS = {
  find: 'Find a pair', smoke: 'Big smoke!', inShot: 'Car in shot', tandem: 'Both in frame', smokeLabel: 'Sideways', lost: 'Find a pair', tip: '\nYou are the camera. Chase the drift cars round the track for a minute.',
};

/* What a car's paint sees over it at an hour of ./hours.js. `lamps`: its beam
 * is that file's, on everything in front of it, and not a patch of its own.
 * `coat` is what an hour says a car is to have over it in place of its own
 * dark air, and more of it: there is no light on the back of a car but what
 * is given to it here, and it is what the one behind has to follow. */
export const carsAt = (T) => (T.beam > 0 ? {
  sky: T.coat || T.fog.color, low: 0x3a3c5c, sun: 0xc4cef4, night: T.night * (T.coat ? 2.2 : 1), lamps: true,
} : {
  sky: T.sky.mid, low: 0x5d5a74, sun: 0xfff0cf, night: T.night, lamps: true,
});

export function venueWorks(set, L, {
  low, tier, sky, dark = null,
}) {
  const { B } = L;
  const { dress } = circuit().data;
  const { wide = 1 } = set;
  const [yx, yz] = set.yard || [0, 0];
  const light = dark ? carsAt(dark) : { sky: sky.sky.mid, low: 0x5d5a74, sun: 0xfff0cf };
  const square = (x, z, size) => `${Math.floor((x - yx) / size + 0.5)}_${Math.floor((z - yz) / size + 0.5)}`;
  return {
    /* the woods', unless the place says for each preset (`woods.reach`) */
    square: 118 * wide,
    file: (p, x, z) => (p && p.chunk) || (p && p.near ? `nn${square(x, z, FILE[1] * wide)}` : `gt${square(x, z, FILE[0] * wide)}`),
    words: WORDS,
    light,
    told: 'Fly and film the drift cars, or press B to drive one\nand let your friends film you.',
    /* the kit's own faces (./venuekit.js), by paint and by square */
    draw(kit, file) {
      for (const q of B.raws.values()) {
        if (low && q.fine && q.fine !== 'mid') {
          continue;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
        g.computeVertexNormals();
        kit.begin(0, 0, 0, 0, file({ near: q.fine === true || (low && q.fine === 'mid') }, q.x, q.z));
        kit.add(q.m, g);
      }
    },
    paint: venuePaint,
    pen: venuePen,
    earth: (paint) => [...venueLand(paint.land, low), ...venueRoad(paint.road, low), ...(circuit().data.tide ? [tideMesh(paint.sea)] : [])],
    stand(cel, coat) {
      const along = kerbsideMeshes(B, coat, low);
      const lines = paintedLines(dress.lines || [], () => cel({
        color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5876, cache: false,
      }));
      const tops = treeLine(() => cel({
        color: 0xffffff, vertexColors: true, bands: 2, tint: 0x46507c, cache: false,
      }), low, low ? null : (B.tops = []));
      const peaks = B.peaks ? peaksMesh(B.peaks) : null;
      const night = dark ? nightMeshes(B.glow || [], B.town || [], low) : null;
      return {
        meshes: [...along.meshes, ...along.lines, lines.mesh, ...(tops ? [tops.mesh] : []), ...(night ? night.meshes : []), ...(peaks ? peaks.meshes : [])],
        dispose() {
          for (const q of [night, peaks]) {
            if (q) {
              q.dispose();
            }
          }
          along.dispose();
          if (tops) {
            tops.dispose();
          }
          lines.dispose();
        },
      };
    },
    movers: slidersOf,
    cars: (movers, veil, guests) => buildSliders({
      movers, low, tier, veil, guests, light,
    }),
  };
}
