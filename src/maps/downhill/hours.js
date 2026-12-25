/*
 * THE HOURS OF A HILL: midday, under cloud, dusk and night, for a track that
 * was made at one hour of its own.
 *
 * It is the circuits' own way of doing it (../gtring/hours.js), which moves
 * the sun and turns numbers the shaders have already, and so costs a frame
 * nothing. What a hill has and a circuit has not is turned here: the range
 * behind it, which is one painted picture, the sky in the puddles and the
 * dust. After sunset every rider has a lamp on the bars, and that is the
 * circuits' headlamp, asked for on a bike: it is in no shader by day.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * This program is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import * as THREE from 'three';
import { hoursOf, MADE } from '../gtring/hours.js';

/* A hill is red earth and leaves already, where a circuit is grey: the same
 * low sun turned the whole of it one red, so here it is paler, with more of
 * the blue left in the shade. Nor is it as low: any lower, and a tree throws
 * its shadow from further off than the near map reaches for one, which cut the
 * light on the ground into squares. And nobody lights a hill, so its night is
 * the mountain road's, with a full moon over it, and the wood stands up out of
 * the dark. */
export const HOURS = ['own', 'midday', 'overcast', 'dusk', 'night'];
const HILL = {
  midday: MADE.midday,
  overcast: MADE.overcast,
  dusk: {
    ...MADE.dusk,
    rise: 24,
    sun: { color: 0xffb27a, intensity: 2.7 },
    fill: { color: 0x7488dc, intensity: 0.95 },
    hemi: { sky: 0x8a98d8, ground: 0x5c5478, intensity: 1.25 },
    grade: { shadowTint: 0xa4a0d8, lightTint: 0xffeedc, saturation: 1.06, vignette: 0.2, warmth: 0.03 },
  },
  night: { ...MADE.moonlit, disc: 'moon' },
};

/* A thing painted for its track's own light, seen in another: what to
 * multiply it by. */
const THROUGH = {
  own: 0xffffff, midday: 0xffffff, overcast: 0xc3cad6, dusk: 0xb394b8, night: 0x465890,
};
/* Where the lamp is on a bike, and which way it looks, in the bike's own. */
const LAMP = new THREE.Vector3(0.62, 1.02, 0);
const GLASS = new THREE.Vector3(0.66, 1.13, 0);
const AIM = new THREE.Vector3(1, -0.13, 0);

/*
 * `map`, `light`, `tier`, `base` (the track's own sky), `roots` (what stands
 * still and casts), `glass` (./windows.js, or null) as ../gtring/hours.js has
 * them; `riders` is ./bikes.js's, `range` and `pools` meshes or null and
 * `trees` whatever has a relight() of its own; `night(b)` is told whether the
 * sun is down. Returns
 * what hoursOf does.
 */
export function buildHours({
  map, light, tier, base, roots, glass, riders, range, pools, trees, night,
}) {
  const c = new THREE.Color();
  const lamps = [];
  const at = new THREE.Vector3();
  const to = new THREE.Vector3();
  const body = { body: { nose: 0 } };
  const dust = riders.dust.uniforms;
  const was = ['uFill', 'uShade', 'uClod'].map((k) => [dust[k].value, dust[k].value.clone()]);
  const cars = {
    relight(T) {
      const k = THROUGH[hours ? hours.hour : 'own'];
      night(T.beam > 0);
      for (const t of trees) {
        t.relight(light, map.scene);
      }
      if (range) {
        range.material.color.set(k);
      }
      if (pools) {
        const u = pools.material.uniforms;
        u.uTop.value.set(T.sky.top);
        u.uMid.value.set(T.sky.mid);
        u.uHaze.value.set(T.sky.haze);
        u.uCloud.value.set(T.sky.cloud);
      }
      c.set(k);
      for (const [now, own] of was) {
        now.copy(own).multiply(c);
      }
    },
    /* every rider's lamp, where their bike has it now, over on its side or not */
    get bikes() {
      const all = riders.bikes;
      for (let i = lamps.length; i < all.length; i += 1) {
        lamps.push({
          on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, far2: 0, glass: new THREE.Vector3(), pose: [0, 0, 0, 0, 0, 0], car: body,
        });
      }
      for (let i = 0; i < lamps.length; i += 1) {
        const b = all[i];
        const L = lamps[i];
        L.on = Boolean(b && b.on && b.mesh.visible);
        if (L.on) {
          at.copy(LAMP).applyMatrix4(b.mesh.matrix);
          /* the lamp itself, over the plate, as one sees it from in front */
          L.glass.copy(GLASS).applyMatrix4(b.mesh.matrix);
          to.copy(AIM).transformDirection(b.mesh.matrix);
          if (!b.fell) {
            /* and a rider looks round the bend, level, however far over the
             * bike is: turned with it, the beam lay in the bank */
            const e = b.mesh.matrix.elements;
            const flat = Math.sqrt(e[0] * e[0] + e[2] * e[2]) || 1;
            const a = Math.max(-0.35, Math.min(0.35, (b.steer || 0) * 1.6));
            const c1 = Math.cos(a);
            const s1 = Math.sin(a);
            to.set((e[0] * c1 + e[2] * s1) / flat, e[1] + AIM.y, (e[2] * c1 - e[0] * s1) / flat);
            at.x = (at.x + e[12] + LAMP.x * e[0]) / 2;
            at.z = (at.z + e[14] + LAMP.x * e[2]) / 2;
          }
          L.x = at.x;
          /* the headlamp stands this high over the road a car is on */
          L.y = at.y - 0.62;
          L.z = at.z;
          L.hx = to.x;
          L.hz = to.z;
          L.pose[5] = to.y;
        }
      }
      return lamps;
    },
  };
  let hours = null;
  hours = hoursOf({
    map, light, cars, tier, base, roots, made: HILL, inside: 1, windows: glass ? glass.mesh : { geometry: { attributes: { dhSz: { array: new Float32Array(0) } } } },
  });
  /* and for whoever draws them as one sees them from in front (./night.js) */
  hours.lamps = lamps;
  return hours;
}
