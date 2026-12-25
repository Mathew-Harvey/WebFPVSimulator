/*
 * venuenight.js: what a drift place has after dark that a circuit has not
 * (./venues.js `hour`): the light its street lamps throw, the towns down in
 * the valley, and the lamps of whoever is driving, handed to ./hours.js with
 * those of the cars that run there.
 *
 * No lights: a pool is a patch of the ground it lies on, laid over it a
 * finger high and added, with the cone it comes down in standing over it, all
 * of a place's in one mesh; and a town is as many points as it has windows,
 * in one draw with the stars and the moon.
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
import { circuitGround } from './ground.js';
import { nearest, ring, roadHeight } from './course.js';

/*
 * LIGHT ON LIGHT, and the picture's alpha left as it was. What stands there
 * is what the pen goes by (./venuepaint.js, openCode): as three.js adds, each
 * lamp's pool put one on top of it, so under the floodlights the code of the
 * road read as nobody's and every puff of smoke had a hard line round it.
 */
const LIGHT = {
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
};

const VERT = `
  attribute vec3 aAt;
  attribute vec3 aHue;
  varying vec3 vAt;
  varying vec3 vHue;
  void main() {
    vAt = aAt;
    vHue = aHue;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }`;
/* aAt is where in the pool, a unit round, and how much of the light is the
 * cone's: a pool in two flats with a drawn edge, as ../../car/drawncar.js has
 * a car's; a cone that is gone by the time it is down. */
const FRAG = `
  varying vec3 vAt;
  varying vec3 vHue;
  void main() {
    float r = length( vAt.xy );
    float pool = 0.5 * ( 1.0 - smoothstep( 0.8, 0.98, r ) ) + 0.5 * ( 1.0 - smoothstep( 0.42, 0.54, r ) );
    pool *= 1.0 - 0.45 * r;
    float cone = ( 1.0 - smoothstep( 0.72, 1.0, abs( vAt.x ) ) ) * vAt.y;
    gl_FragColor = vec4( vHue * mix( pool * 0.42, cone * 0.3, vAt.z ), 1.0 );
    #include <colorspace_fragment>
  }`;

/* What shines from further off than the sky is drawn (the towns on the plain,
 * the stars, the moon) is stood on the way to where it is, this side of it:
 * a hill in front still hides it, and it moves by as much as it should. aWide
 * is how much of the sky it takes, for the moon; below nought it is a glass
 * eye by the road, that many metres wide, which shines at whoever comes up to
 * it and is nothing from far off; the rest are a dot. */
const FAR_VERT = `
  attribute vec3 aHue;
  attribute float aWide;
  uniform float uTall;
  uniform float uLeast;
  varying vec3 vHue;
  varying float vMoon;
  void main() {
    vec3 v = position - cameraPosition;
    float l = length( v );
    v *= min( 1.0, 1250.0 / l );
    float eye = step( aWide, -0.001 );
    vHue = aHue * mix( 1.0, 1.0 - smoothstep( 90.0, 230.0, l ), eye );
    vMoon = aWide;
    gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + v, 1.0 );
    gl_PointSize = max( uLeast * uTall / 810.0, mix( aWide, -0.5 * aWide / l, eye ) * uTall * projectionMatrix[ 1 ][ 1 ] );
    if ( eye > 0.5 && l > 230.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  }`;
const FAR_FRAG = `
  varying vec3 vHue;
  varying float vMoon;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = dot( q, q );
    float a = vMoon > 0.0 ? 1.0 - smoothstep( 0.2, 0.225, r ) + 0.13 * ( 1.0 - smoothstep( 0.2, 0.5, r ) ) + 0.07 * ( 1.0 - smoothstep( 0.6, 0.96, r ) ) : 1.0 - smoothstep( 0.4, 1.0, r );
    /* the grey seas of it, in one flat tone */
    if ( vMoon > 0.0 ) {
      vec2 p = q * 2.2;
      float sea = min( min( length( p - vec2( 0.3, -0.3 ) ) - 0.3, length( p - vec2( -0.12, -0.42 ) ) - 0.24 ), length( p - vec2( 0.34, 0.26 ) ) - 0.22 );
      a *= 0.84 + 0.16 * smoothstep( -0.03, 0.03, sea );
    }
    gl_FragColor = vec4( vHue * a, 1.0 );
    #include <colorspace_fragment>
  }`;

/*
 * `lamps` is { x, y, z: the lamp itself, r: how wide its pool is, hex, k: how
 * bright }, `town` { x, y, z, hex, k, wide }. `drawn(x, z)` is how high the ground is
 * drawn there. Returns { meshes, dispose }.
 */
export function nightMeshes(lamps, town, low) {
  const G = circuitGround();
  const meshes = [];
  const mine = [];
  const c = new THREE.Color();
  /* Where the ground falls away beside a road, the light's own mesh would cut
   * the corner and go under the tarmac in teeth: a point of it that close past
   * the edge stays as high as the road, and dark by as much as it then hangs
   * over the bank. */
  const R = ring();
  const by = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };
  const brink = (x, z, cell, y) => {
    if (!nearest(x, z, -1, by)) {
      return y;
    }
    const half = R.half[by.i];
    const past = Math.abs(by.d) - half;
    return past > 0 && past < cell ? Math.max(y, roadHeight(R, by.i, by.j, by.t, Math.sign(by.d) * half)) : y;
  };
  if (lamps.length) {
    const pos = [];
    const at = [];
    const hue = [];
    const idx = [];
    for (const L of lamps) {
      /* a wide one lies over a bank, and has to go up it */
      const N = Math.ceil(Math.max(low ? 6 : 10, L.r * (low ? 0.6 : 1)));
      c.set(L.hex || 0xffcf8a).multiplyScalar(L.k || 1);
      const put = (x, y, z, a, b, w, hang = 0) => {
        const k = hang < 0.8 ? 1 - hang / 0.8 : 0;
        pos.push(x, y, z);
        at.push(a, b, w);
        hue.push(c.r * k, c.g * k, c.b * k);
        return pos.length / 3 - 1;
      };
      const base = pos.length / 3;
      const cell = ((2 * L.r) / N) * 1.42 + 0.6;
      for (let j = 0; j <= N; j += 1) {
        for (let i = 0; i <= N; i += 1) {
          const a = (i / N) * 2 - 1;
          const b = (j / N) * 2 - 1;
          const x = L.x + a * L.r;
          const z = L.z + b * L.r;
          const y = G.floor(x, z);
          const up = brink(x, z, cell, y);
          put(x, up + 0.05, z, a, b, 0, up - y);
        }
      }
      for (let j = 0; j < N; j += 1) {
        for (let i = 0; i < N; i += 1) {
          const k = base + j * (N + 1) + i;
          idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
        }
      }
      if (L.cone !== false) {
        const foot = G.floor(L.x, L.z);
        const deep = Math.min(L.y - foot, 6.5);
        for (const [ux, uz] of [[1, 0], [0, 1]]) {
          const w = L.r * 0.42;
          const q = [
            put(L.x - ux * 0.22, L.y, L.z - uz * 0.22, -1, 1, 1), put(L.x + ux * 0.22, L.y, L.z + uz * 0.22, 1, 1, 1),
            put(L.x + ux * w, L.y - deep, L.z + uz * w, 1, 0, 1), put(L.x - ux * w, L.y - deep, L.z - uz * w, -1, 0, 1),
          ];
          idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('aHue', new THREE.Float32BufferAttribute(hue, 3));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...LIGHT, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    const o = new THREE.Mesh(g, m);
    o.name = 'lampPools';
    o.renderOrder = 3;
    /* out of the pen's sight, or it inks the light */
    o.layers.set(1);
    o.matrixAutoUpdate = false;
    meshes.push(o);
    mine.push(g, m);
  }
  if (town.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(town.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.setAttribute('aHue', new THREE.Float32BufferAttribute(town.flatMap((p) => {
      c.set(p.hex).multiplyScalar(p.k || 1);
      return [c.r, c.g, c.b];
    }), 3));
    g.setAttribute('aWide', new THREE.Float32BufferAttribute(town.map((p) => p.wide || 0), 1));
    const u = { uTall: { value: 720 }, uLeast: { value: low ? 1.5 : 2.1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, vertexShader: FAR_VERT, fragmentShader: FAR_FRAG, transparent: true, depthWrite: false, ...LIGHT,
    });
    const o = new THREE.Points(g, m);
    o.name = 'town';
    o.renderOrder = 2;
    o.layers.set(1);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    /* what they are drawn on, which is not always the page */
    o.onBeforeRender = (renderer) => {
      const t = renderer.getRenderTarget();
      u.uTall.value = t ? t.height : renderer.domElement.height;
    };
    meshes.push(o);
    mine.push(g, m);
  }
  return {
    meshes,
    dispose() {
      mine.forEach((q) => q.dispose());
    },
  };
}

/*
 * MOUNTAINS FURTHER OFF than anything here is drawn, as big in the sky as they
 * are: { crest: [[which way, in radians from east by south, how high]...], far,
 * hue, shade, foot } a range. Spur and gully by turns, the one side of each in
 * the last of the sun and the other out of it, and all of it going to haze at
 * its foot. One draw for all of them, lit once, here.
 */
export function peaksMesh(ranges) {
  const pos = [];
  const col = [];
  const [lit, shade, foot, c] = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
  for (const { crest, far, hue, shade: dark, foot: low } of ranges) {
    lit.set(hue);
    shade.set(dark);
    foot.set(low);
    const n = crest.length - 1;
    const high = (u) => {
      const k = Math.max(0, Math.min(n - 1e-6, u));
      const i = Math.floor(k);
      return crest[i][1] + (crest[i + 1][1] - crest[i][1]) * (k - i);
    };
    /* `u` along the crest, `d` of the way up it, `near` metres this side */
    const put = (u, d, near, own) => {
      const k = Math.max(0, Math.min(n, u));
      const i = Math.min(n - 1, Math.floor(k));
      const a = crest[i][0] + (crest[i + 1][0] - crest[i][0]) * (k - i);
      const r = far - near;
      pos.push(Math.cos(a) * r, high(k) * d - 6, Math.sin(a) * r);
      c.copy(foot).lerp(own, Math.min(1, 0.1 + d * 1.05));
      col.push(c.r, c.g, c.b);
    };
    const quad = (q, near, own) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        put(q[i][0], q[i][1], near, own);
      }
    };
    for (let k = 0; k < n; k += 1) {
      for (const [d0, d1] of [[0, 0.4], [0.4, 1]]) {
        quad([[k, d0], [k + 1, d0], [k + 1, d1], [k, d1]], 0, shade);
      }
    }
    /* THE SPURS: down from each top a ridge that turns as it goes, and all on
     * one side of it in what light there is, to the next gully */
    for (let k = 1; k < n; k += 1) {
      if (crest[k][1] < crest[k - 1][1] || crest[k][1] < crest[k + 1][1]) {
        continue;
      }
      let m = k + 1;
      while (m < n && crest[m + 1][1] < crest[m][1]) {
        m += 1;
      }
      const w = m - k;
      const turn = k % 3 ? 1 : -0.6;
      const at = [[k, 1], [k + 0.16 * turn, 0.8], [k - 0.12 * turn, 0.58], [k + 0.3 * turn, 0.34], [k + 0.1 * turn, 0]];
      const end = [[m, 1], [m - 0.1 * w, 0.8], [m - 0.34 * w, 0.58], [m - 0.2 * w, 0.34], [m - 0.42 * w, 0]];
      for (let i = 0; i + 1 < at.length; i += 1) {
        quad([at[i + 1], end[i + 1], end[i], at[i]], 6, lit);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const o = new THREE.Mesh(g, m);
  o.name = 'peaks';
  o.matrixAutoUpdate = false;
  o.frustumCulled = false;
  return {
    meshes: [o],
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}

/*
 * ./hours.js reads its lamps off `cars.bikes`: the ones that run here, and
 * whoever is driving, who are drawn by ../../game/drift/drive.js and not by
 * ./sliders.js. `driven()` is what that has drawn, { me, them }, or null, and
 * `friends()` who else has a car here (../../game/drift/attach.js), or null.
 */
export function litCars(cars, driven, friends) {
  const more = ['me', 'them'].map((who) => ({
    who, on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, far2: 0, pose: null, car: null,
  }));
  const all = [...cars.bikes, ...more];
  const own = all.length;
  return {
    relight: (T) => cars.relight(T),
    get bikes() {
      const D = driven();
      for (const q of more) {
        const c = D && D[q.who];
        q.on = Boolean(c && c.root.visible);
        if (q.on) {
          q.car = c;
          q.pose = c.pose;
          const p = c.pose;
          q.x = p[0];
          q.y = p[1];
          q.z = p[2];
          q.hx = p[3];
          q.hz = p[4];
        }
      }
      all.length = own;
      const F = friends();
      for (let i = 0; F && i < F.length; i += 1) {
        F[i].pose = F[i].car.pose;
        all.push(F[i]);
      }
      return all;
    },
  };
}
