/*
 * tarmac.js: the road as a driver sees it, a metre and a half off it instead
 * of thirty: the stone in it, the patches where it was mended, a sealed
 * crack here and there, and the rubber of every car that slid this course
 * before, laid where the good line goes. That last is a help as well as a
 * look: a bend is read off the road before it is in the headlights.
 *
 * One draw over the road that is already there, up only while somebody
 * drives, and three reads of one small sheet a pixel.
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
import { at } from './course.js';

const N = 256;

/* Red the stones, green the patches, blue rubber drawn out along the road,
 * alpha the cracks. It tiles both ways. */
function sheet() {
  let seed = 20261222;
  const rnd = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const d = new Uint8Array(N * N * 4);
  const w = (i) => ((i % N) + N) % N;
  /* values on a lattice that wraps, straight between them */
  const lattice = (nx, ny) => {
    const g = Array.from({ length: nx * ny }, rnd);
    return (x, y) => {
      const u = (x / N) * nx;
      const v = (y / N) * ny;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const a = u - i;
      const b = v - j;
      const s = a * a * (3 - 2 * a);
      const t = b * b * (3 - 2 * b);
      const q = (m, n) => g[(n % ny) * nx + (m % nx)];
      return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t;
    };
  };
  const b0 = lattice(5, 5);
  const b1 = lattice(13, 13);
  const r0 = lattice(34, 3);
  const r1 = lattice(90, 5);
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const i = (y * N + x) * 4;
      d[i] = 128;
      d[i + 1] = Math.round(255 * (0.66 * b0(x, y) + 0.34 * b1(x, y)));
      d[i + 2] = Math.round(255 * Math.min(1, Math.max(0, (0.55 * r0(x, y) + 0.45 * r1(x, y)) * 1.7 - 0.35)));
      d[i + 3] = 0;
    }
  }
  /* the stones: a light side and a dark side to each */
  for (let k = 0; k < 2600; k += 1) {
    const x = Math.floor(rnd() * N);
    const y = Math.floor(rnd() * N);
    const up = 40 + rnd() * 85;
    d[(w(y) * N + w(x)) * 4] = 128 + up;
    d[(w(y + 1) * N + w(x + 1)) * 4] = 128 - up * 0.8;
    if (rnd() > 0.6) {
      d[(w(y) * N + w(x + 1)) * 4] = 128 + up * 0.7;
    }
  }
  /* a crack, wandering, all of it inside the sheet: the road shows it on one
   * piece in some, never on two side by side */
  for (let k = 0; k < 2; k += 1) {
    let x = N * (0.4 + 0.2 * rnd());
    let y = N * (0.4 + 0.2 * rnd());
    let a = rnd() * 6.28;
    for (let q = 0; q < 150; q += 1) {
      a += (rnd() - 0.5) * 0.8;
      x = Math.min(N - 4, Math.max(3, x + Math.cos(a)));
      y = Math.min(N - 4, Math.max(3, y + Math.sin(a)));
      for (const [ox, oy, v] of [[0, 0, 255], [1, 0, 150], [0, 1, 150]]) {
        const i = (w(Math.round(y) + oy) * N + w(Math.round(x) + ox)) * 4 + 3;
        d[i] = Math.max(d[i], v);
      }
    }
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const VERT = /* glsl */ `
  attribute vec4 aRoad;  /* along, across, the line's place across, how sideways */
  varying vec4 vRoad;
  #include <fog_pars_vertex>
  void main() {
    vRoad = aRoad;
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uInk;
  uniform vec3 uLight;
  uniform float uHalf;
  varying vec4 vRoad;
  #include <fog_pars_fragment>
  void main() {
    vec2 at = vRoad.yx;
    vec3 near = texture2D( uMap, at * 0.42 ).rga;
    /* which pieces of road are cracked */
    vec2 piece = floor( at * 0.42 );
    float broke = step( 0.86, fract( sin( dot( piece, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) );
    float patchy = texture2D( uMap, at * vec2( 0.031, 0.027 ) + 0.37 ).g;
    /* a tyre either side of the line, wider where the cars go sideways, and
     * all of it drawn out the way they go and not the way the road does. Over
     * the soft grey of it, the lines of single tyres: black, with an edge */
    float off = at.x - vRoad.z;
    float streak = texture2D( uMap, vec2( off * 0.115, at.y * 0.014 ) ).b;
    float wide = 0.75 + 1.5 * vRoad.w;
    float in1 = exp( -off * off / ( wide * wide ) );
    float line = smoothstep( 0.56, 0.6, streak ) * smoothstep( 0.02, 0.3, in1 ) * ( 0.08 + 0.4 * vRoad.w );
    float rub = in1 * ( 0.2 + 0.4 * vRoad.w ) * ( 0.5 + 0.5 * streak ) + line;
    /* two flat tones of worn road, as it would be painted */
    float worn = smoothstep( 0.44, 0.47, patchy ) * 0.075 + smoothstep( 0.6, 0.62, patchy ) * 0.07;
    float edge = smoothstep( uHalf - 0.9, uHalf, abs( at.x ) ) * 0.12;
    float grain = ( near.r - 0.5 ) * 0.62;
    float dark = clamp( rub + worn + edge + near.b * broke * 0.34 + max( 0.0, -grain ), 0.0, 0.85 );
    float light = max( 0.0, grain ) * ( 1.0 - rub );
    float a = dark + light * ( 1.0 - dark );
    gl_FragColor = vec4( mix( uInk, uLight, light / max( a, 0.001 ) ), a );
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export class Tarmac {
  /* `plan` is a bot's: where across the road it goes, and how sideways. */
  constructor(C, plan, y = () => 0) {
    const step = Math.max(1, Math.round(2 / C.ds));
    const n = Math.floor(C.n / step);
    const m = C.closed ? n + 1 : n;
    const pos = new Float32Array(m * 6);
    const road = new Float32Array(m * 8);
    const ix = [];
    const p = {};
    for (let k = 0; k < m; k += 1) {
      const i = k === n ? 0 : k * step;
      const s = k === n ? C.length : k * step * C.ds;
      for (let e = 0; e < 2; e += 1) {
        const d = (e ? 1 : -1) * (C.half - 0.05);
        at(C, i * C.ds, d, p);
        const o = k * 2 + e;
        pos.set([p.x, y(p.x, p.z) + 0.017, p.z], o * 3);
        road.set([s, d, plan.place[i], Math.min(1, Math.abs(plan.want[i]) * 1.4)], o * 4);
      }
      if (k + 1 < m) {
        const v = k * 2;
        ix.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRoad', new THREE.BufferAttribute(road, 4));
    g.setIndex(ix);
    this.map = sheet();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uMap: { value: this.map },
        uInk: { value: new THREE.Color(0x231d30) },
        uLight: { value: new THREE.Color(0xe9dfe6) },
        uHalf: { value: C.half },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      fog: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      /* flat on the road, so one pass is both its sides */
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -1,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.name = 'driftTarmac';
    this.mesh.renderOrder = -2;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.map.dispose();
  }
}
