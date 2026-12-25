/*
 * puddles.js: rain standing on a track. One mesh and one draw for all of it.
 *
 * A puddle is a dark place in the ground with the sky in it, and that is how
 * it is drawn: the wet earth round it is the ground itself gone darker, with
 * no line round it, and the water is the ground through it where it is looked
 * down on, the sky where it is looked across, and the dark of its own far
 * bank along the edge away from the eye. As flat shapes of three colours with
 * the pen round each, they were stickers.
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

const TURN = Math.PI * 2;
/* how far past the water's edge the wet goes, by the puddle's own size */
const WET = 1.5;

/*
 * `pools` is [{ s, d, len, wide, seed }], each about s, d on the track, len
 * and wide its half sizes; at(s, d) where that is on the ground drawn,
 * { p: [x, y, z], hx, hz } with the way the track goes there; `sky` the hill's own ({ top, mid, haze, cloud }), `mud` its water's colour.
 * Returns { mesh, dispose() }.
 */
export function buildPuddles(pools, at, { sky, mud = 0x4a3c2e }, low = false) {
  const pos = [];
  const uv = [];
  const own = [];
  const n = low ? 8 : 12;
  for (const p of pools) {
    const mid = at(p.s, p.d);
    const turn = Math.atan2(mid.hz, mid.hx);
    /* a fan with one ring half way, so it lies in the ground's own hollows */
    const put = (k, i) => {
      const [u, v] = [Math.cos((i / n) * TURN) * k, Math.sin((i / n) * TURN) * k];
      pos.push(...at(p.s + u * p.len, p.d + v * p.wide).p);
      uv.push(u, v);
      own.push(p.seed, p.len, p.wide, turn);
    };
    const [a, b] = [0.75, WET / Math.cos(Math.PI / n)];
    for (let i = 0; i < n; i += 1) {
      put(0, 0);
      put(a, i);
      put(a, i + 1);
      put(a, i);
      put(b, i);
      put(b, i + 1);
      put(a, i);
      put(b, i + 1);
      put(a, i + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 4));
  const c = (hex) => ({ value: new THREE.Color(hex) });
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMud: c(mud), uTop: c(sky.top), uMid: c(sky.mid), uHaze: c(sky.haze), uCloud: c(sky.cloud),
    },
    vertexShader: `
attribute vec4 aOwn;
varying vec2 vAt;
varying vec4 vOwn;
varying vec3 vEye;
void main() {
  vAt = uv;
  vOwn = aOwn;
  vEye = cameraPosition - position;
  gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
}`,
    fragmentShader: `
uniform vec3 uMud;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHaze;
uniform vec3 uCloud;
varying vec2 vAt;
varying vec4 vOwn;
varying vec3 vEye;
/* how far out of the middle, 1 at the water's edge, in and out with the ground */
float dhOut( vec2 p ) {
  float s = vOwn.x;
  float k = vOwn.y / vOwn.z;
  return length( p ) + 0.13 * sin( p.x * 3.1 * k + s ) * sin( p.y * 3.7 + s * 1.7 )
    + 0.075 * sin( p.x * 5.3 * k + p.y * 4.0 + s * 2.3 ) + 0.03 * sin( p.x * 13.0 * k - p.y * 11.0 + s );
}
void main() {
  float r = dhOut( vAt );
  float soft = fwidth( r ) + 0.004;
  if ( r > ${(WET - 0.12).toFixed(2)} ) discard;
  float water = 1.0 - smoothstep( 1.0 - soft, 1.0 + soft, r );
  /* the wet: dark at the water, and one lighter step before it is dry */
  float wet = 0.5 * ( 1.0 - smoothstep( 1.14 - soft, 1.14 + soft, r ) ) + 0.26 * ( 1.0 - smoothstep( 1.34 - soft * 3.0, 1.34 + soft * 3.0, r ) );
  vec3 v = normalize( vEye );
  /* what lies in it: the sky the other way, a cloud's flat edge across it */
  float over = pow( 1.0 - clamp( v.y, 0.0, 1.0 ), 2.2 );
  vec2 far = v.xz / max( v.y, 0.12 );
  float heap = sin( far.x * 1.1 + vAt.x * 0.7 + vOwn.x ) + 0.6 * sin( far.y * 1.7 - vAt.y * 0.9 + vOwn.x * 2.0 ) + 0.35 * sin( ( far.x - far.y ) * 2.9 );
  /* light even from straight above: the deep blue up there, laid on mud, read
   * as a hole with a pale edge */
  vec3 sky = mix( mix( uTop, uMid, 0.55 + 0.45 * smoothstep( 0.1, 0.8, over ) ), uHaze, 0.3 + 0.7 * smoothstep( 0.72, 1.0, over ) );
  sky = mix( sky, uCloud, 0.75 * smoothstep( 0.45, 0.49, heap ) );
  /* water gives back less than it is given, and least from above. At the
   * sky's own light a grey day's puddle was a white sheet lying on the track,
   * and the bright line round it could not be told from it */
  sky *= 0.62 + 0.2 * over;
  vec3 c = mix( uMud, sky, 0.5 + 0.4 * smoothstep( 0.12, 0.7, over ) );
  /* its far bank standing in it, and the light along the near one */
  vec2 away = -normalize( v.xz + 1e-4 ) * ( 0.03 + 0.11 * over );
  vec2 h = vec2( cos( vOwn.w ), sin( vOwn.w ) );
  float bank = dhOut( vAt + vec2( dot( away, h ) / vOwn.y, dot( away, vec2( h.y, -h.x ) ) / vOwn.z ) );
  c = mix( c, uMud * 0.42, 0.85 * smoothstep( 1.0 - soft, 1.0 + soft, bank ) );
  /* a bright line where the water ends, all the way round */
  c = mix( c, uCloud, 0.7 * smoothstep( 0.93 - soft, 0.93 + soft, r ) );
  gl_FragColor = vec4( mix( uMud * 0.22, c, water ), mix( wet, 0.93, water ) );
}`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    /* what the pen reads in the picture's alpha is left as the ground wrote it */
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  material.name = 'puddles';
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'puddles';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return {
    mesh,
    dispose() {
      g.dispose();
      material.dispose();
    },
  };
}
