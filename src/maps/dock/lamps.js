/*
 * lamps.js: the light on Kamome Wharf after the sun has gone. The port was
 * navy ground beside a navy sea with a car on it in the same purple: 68 of
 * 255 against 65, so what somebody drove was a hole in the picture.
 *
 * A port at night is the brightest place in a town. So the masts and the
 * cranes throw what they throw, a warm pool each with an edge to it, all the
 * way round the apron the drift cars run; the quay has a lamp every dozen
 * metres and each of them is in the water too; the crane in the middle is
 * picked out in bulbs from its feet to the end of its boom, which is what
 * the wharf is known by from the far side of the bay; and over there somebody
 * is at home.
 *
 * No lights and nothing solid. All of it is flats added over what is there,
 * two triangles each, in ONE draw with one small program and no picture, on
 * every preset, and nothing is worked out a frame.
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
import { QUAY_Y, WATER_H, worldAt } from './frame.js';
import { CRANES, CR, DRIFT_ROAD, RAIL_L, RAIL_W, SHIP } from './site.js';

const WARM = 0xffc27a;
const WHITE = 0xffeed2;
const RED = 0xff5a4a;

/* A pool lies on the ground, a streak on the water; a bulb faces the lens
 * and is never less than a pixel and a half. */
const VERT = `
  attribute vec4 aQ;
  attribute vec3 aHue;
  uniform vec2 uPx;
  varying vec3 vAt;
  varying vec3 vHue;
  void main() {
    vAt = vec3( aQ.xy, aQ.w );
    vHue = aHue;
    vec4 v;
    if ( aQ.w < 1.5 ) {
      vec2 r = aQ.w < 0.5 ? vec2( aQ.z ) : vec2( 0.8, aQ.z );
      v = modelViewMatrix * vec4( position + vec3( aQ.x * r.x, 0.0, aQ.y * r.y ), 1.0 );
      gl_Position = projectionMatrix * v;
      vHue *= 1.0 - smoothstep( 260.0, 640.0, -v.z );
    } else {
      v = modelViewMatrix * vec4( position, 1.0 );
      float r = max( aQ.z, -v.z * uPx.y );
      v.xy += aQ.xy * r * 2.6;
      v.z += 0.3;
      gl_Position = projectionMatrix * v;
    }
  }`;
const FRAG = `
  varying vec3 vAt;
  varying vec3 vHue;
  void main() {
    float k = 0.0;
    if ( vAt.z < 0.5 ) {
      /* two flats, the way everything here is lit */
      float r = length( vAt.xy );
      float w = max( fwidth( r ), 0.004 );
      k = 0.13 * ( 1.0 - smoothstep( 0.94 - w, 0.94 + w, r ) ) + 0.13 * ( 1.0 - smoothstep( 0.6 - w, 0.6 + w, r ) );
    } else if ( vAt.z < 1.5 ) {
      /* a lamp in moving water is a ladder of dashes, thinner as it comes */
      float along = vAt.y * 0.5 + 0.5;
      float rung = abs( fract( along * 19.0 + sin( along * 41.0 ) * 0.35 ) - 0.5 );
      float wide = ( 0.25 + 0.75 * fract( sin( floor( along * 19.0 ) * 12.99 ) * 43.7 ) ) * ( 1.0 - 0.55 * along );
      k = step( 0.2, rung ) * step( abs( vAt.x ), wide ) * 0.6 * ( 1.0 - along * 0.7 );
    } else {
      float r = length( vAt.xy );
      k = step( r, 0.4 ) + 0.16 * step( r, 0.95 );
    }
    if ( k <= 0.0 ) discard;
    gl_FragColor = vec4( vHue * k, 1.0 );
    #include <colorspace_fragment>
  }`;

export function dockLamps() {
  const pos = [];
  const q = [];
  const hue = [];
  const idx = [];
  const c = new THREE.Color();
  const put = (at, size, kind, hex, k = 1) => {
    const n = pos.length / 3;
    c.set(hex).multiplyScalar(k);
    for (const [x, y] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      pos.push(...at);
      q.push(x, y, size, kind);
      hue.push(c.r, c.g, c.b);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const pool = (px, py, r, hex = WARM, k = 1) => put(worldAt(px, py, 0.035), r, 0, hex, k);
  const bulb = (px, py, h, size = 0.16, hex = WHITE, k = 1) => put(worldAt(px, py, h), size, 2, hex, k);

  /* ROUND THE APRON: a pool on every corner of the drift cars' road and one
   * about every forty metres of what is straight, never two touching, so a car
   * goes from light to light */
  const R = DRIFT_ROAD;
  let since = 0;
  R.forEach(([x, y], k) => {
    const [nx, ny] = R[(k + 1) % R.length];
    const l = Math.hypot(nx - x, ny - y);
    for (let u = 0; u < l; u += 1) {
      since += 1;
      if (since >= 40) {
        since = 0;
        pool(x + ((nx - x) * u) / l, y + ((ny - y) * u) / l, 15.5);
      }
    }
  });
  /* the plaza where a pilot starts, and the lids' stacks */
  pool(33, 217, 11, WHITE, 0.8);

  /* THE QUAY: a lamp on the coping every twelve metres, its light at its foot
   * and in the harbour, where no ship lies in it */
  for (let x = 10; x < 470; x += 12) {
    bulb(x, QUAY_Y - 0.7, 0.75, 0.11, WARM);
    pool(x, QUAY_Y - 1.4, 2.5, WARM, 0.8);
    if (x < SHIP.x0 - 4 || x > SHIP.bow + 6) {
      put(worldAt(x, QUAY_Y + 7.6, WATER_H + 0.05), 7, 1, WARM);
    }
  }

  /* THE CRANE: the middle one of the three, in bulbs */
  const C = CRANES[1];
  const string = (a, b, every = 3) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.round(l / every));
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      bulb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    }
  };
  const top = CR.girder + CR.girderD + 0.4;
  for (const s of [-1, 1]) {
    const leg = C.cx + s * (CR.legX + CR.legW / 2 + 0.2);
    for (const y of [RAIL_L, RAIL_W]) {
      string([leg, y, 2.4], [leg, y, CR.girder - 0.6]);
    }
    const g = C.cx + s * (CR.girderX + CR.girderW / 2 + 0.2);
    string([g, CR.back, top], [g, CR.tip, top]);
    const a = C.cx + s * CR.apexX;
    string([a, CR.apexY, CR.apex + 1.4], [g, CR.tip - 4, top + 0.6], 3.6);
    string([a, CR.apexY, CR.apex + 1.4], [g, CR.back + 3, top + 0.6], 3.6);
  }
  /* the other two only where their booms end, so there is one and not three */
  for (const o of [CRANES[0], CRANES[2]]) {
    for (const s of [-1, 1]) {
      bulb(o.cx + s * (CR.legX + 1), RAIL_L - 1.2, CR.portal - 0.4, 0.3);
      bulb(o.cx + s * (CR.legX + 1), RAIL_W + 1.2, CR.portal - 0.4, 0.3);
    }
    pool(o.cx, (RAIL_L + RAIL_W) / 2 - 3, 12, WHITE, 0.62);
  }

  /* THE FAR SHORE: windows up the hill over the bay in rows, a road's lamps
   * along the water under them, and all of it in the harbour */
  let seed = 11;
  const dice = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let k = 0; k < 46; k += 1) {
    const x = -190 + k * 17 + dice() * 9;
    const y = 640 + dice() * 30;
    bulb(x, y, WATER_H + 3, 0.5, WARM);
    if (k % 2) {
      put(worldAt(x, y - 74, WATER_H + 0.05), 66, 1, WARM, 0.85);
    }
    for (let n = 0; n < 5; n += 1) {
      if (dice() < 0.62) {
        bulb(x + (dice() - 0.5) * 15, y + 8 + n * 6, 6 + n * 4.6 + dice() * 3, 0.42, dice() < 0.16 ? RED : (dice() < 0.4 ? WHITE : WARM), 0.5 + 0.5 * dice());
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 4));
  g.setAttribute('aHue', new THREE.Float32BufferAttribute(hue, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: new THREE.Vector2(0, 0.0012) } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  m.name = 'dock lamps';
  const o = new THREE.Mesh(g, m);
  o.name = 'dock lamps';
  o.renderOrder = 3;
  /* its corners are moved in the shader, and some of it is always in sight */
  o.frustumCulled = false;
  /* out of the pen's sight, or it inks the light */
  o.layers.set(1);
  o.matrixAutoUpdate = false;
  return o;
}
