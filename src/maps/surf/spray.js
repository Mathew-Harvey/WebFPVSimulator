/*
 * spray.js: everything the water throws. The lip's own rain blown back over
 * the wave, the burst where it lands, the boil on the white water and the
 * breath a barrel spits, off the wave; and off a board, the fan a turn throws
 * and the line it leaves drawn on the face.
 *
 * THE WAVE'S SPRAY HAS NO MEMORY. A puff is a place down the line and an
 * order: the shader asks when the lip went over there (./sea.js SEA_AT, the
 * same tables), and how long ago that was is how old the puff is. Nothing is
 * kept, nothing is uploaded but a number a wave, and a film run backwards has
 * its spray go back into the sea.
 *
 * Puffs are drawn as a comic draws them: a round of lobes, lit one side and
 * blue the other, a dark line at the rim, and holes eaten through as it goes.
 * Cut out and never blended, so they cost what they cover and sort themselves.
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
import { GRASS_CODE } from '../downhill/light.js';
import { SEA_AIR, SEA_AT } from './sea.js';
import {
  C_CREST, C_TIP, C_WALL, Z_LINE,
} from './wave.js';

const HEAD = `
precision highp float;
uniform vec3 uView;
varying vec2 vP;
varying vec4 vS;   /* seed, age 0 to 1, how much light comes through, kind:
                    * 0 torn spray, 1 a heap thrown up, 2 a drop */
varying vec3 vW;
`;

/* What a puff is made of, for both kinds of it. */
const FRAG = `
${HEAD}
uniform vec3 uFoam, uFoamShade, uSunC;
uniform sampler2D uPat;
${SEA_AIR}
float ball( vec2 p, vec2 at, float r ) { return length( p - at ) - r; }
void main() {
  vec2 p = vP;
  float s = vS.x * 6.283;
  float drop = step( 1.5, vS.w );
  float gone = smoothstep( 0.12, 1.0, vS.y );
  float d;
  vec2 n;
  if ( drop > 0.5 ) {
    /* a drop: thin at the back of the way it goes */
    d = length( vec2( p.x, p.y * 0.92 ) ) - 0.55 - 0.38 * p.y;
    n = p;
    if ( d > -gone * 0.4 ) discard;
  } else {
    /* a puff is a heap of round ones, each on its own way out */
    float w = 0.12 + 0.2 * vS.y;
    d = 9.0;
    n = vec2( 0.0 );
    for ( int i = 0; i < 6; i ++ ) {
      float a = s + float( i ) * 1.0472 + 0.5 * sin( s * 3.0 + float( i ) * 2.1 );
      float f = 0.5 + 0.5 * sin( s * 7.0 + float( i ) * 4.7 );
      vec2 at = vec2( cos( a ), sin( a ) ) * ( 0.34 + w * f ) * ( 1.0 - 0.45 * gone );
      float r = ( 0.44 - 0.17 * f ) * ( 1.0 - gone * ( 0.62 + 0.38 * f ) );
      float b = ball( p, at, r );
      if ( b < d ) { d = b; n = ( p - at ) / max( r, 0.02 ); }
    }
    float b = ball( p, vec2( 0.0 ), 0.46 * ( 1.0 - gone ) );
    if ( b < d ) { d = b; n = p / 0.46; }
    /* torn round the edge, and it goes in holes: water, never a bubble */
    vec4 rag = texture2D( uPat, p * 0.13 + vS.x * vec2( 3.7, 9.1 ) );
    float heap = step( 0.5, vS.w );
    d += ( 0.62 - rag.r ) * ( 0.24 - 0.14 * heap + 0.7 * gone );
    n = n * ( 1.0 + 0.3 * heap ) + ( vec2( rag.g, rag.b ) - 0.5 ) * 0.4;
    if ( d > 0.0 ) discard;
  }
  /* each ball is lit as a ball, so where its light stops is a curve: by its
   * height alone every puff was cut straight across, like paper */
  float lit = n.y * 0.55 + n.x * uView.x * 0.45 + p.y * 0.2 + 0.7 * sqrt( max( 0.0, 1.0 - dot( n, n ) * 0.8 ) ) - 0.42 + vS.z * 0.5;
  vec3 col = mix( uFoamShade, uFoam, step( -0.1, lit ) );
  col = mix( col, uFoam * mix( vec3( 1.0 ), uSunC * 1.15, 0.45 ), step( 0.62, lit ) );
  col = mix( col, uFoamShade * vec3( 0.62, 0.72, 0.95 ), step( lit, -0.62 ) );
  gl_FragColor = vec4( seaAir( col, vW ), ${GRASS_CODE.toFixed(2)} );
}
`;

const FACE_LENS = `
  /* a card to the lens, turned a little on its own way */
  vec3 cx = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
  vec3 cy = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
`;

const WAVE_VERT = `
${HEAD}
attribute vec2 corner;
attribute vec4 aPuff;   /* its place in its cell, kind, seed, which wave */
uniform vec4 uCell;     /* cells to a wave, their width, unused */
uniform vec4 uWaves[ 3 ];  /* place in the set, its time, its peel, how loud */
${SEA_AT}
float h1( float n ) { return fract( sin( n * 91.345 ) * 47453.5453 ); }
void main() {
  vec4 W = uWaves[ int( aPuff.w ) ];
  /* the cells run on with the peel: this one is wherever down the line its
   * number comes round to last */
  float n = uCell.x;
  float turn = floor( ( W.z + 14.0 - uBend.z ) / uCell.y - aPuff.x );
  float cell = aPuff.x + floor( turn / n ) * n;
  float z = uBend.z + ( cell + 0.5 ) * uCell.y;
  float s = h1( cell * 1.37 + aPuff.z * 57.0 + W.x * 13.0 );
  float s2 = h1( s * 71.0 + 3.0 );
  float s3 = h1( s * 137.0 + 9.0 );
  z += ( s - 0.5 ) * uCell.y * 1.6;
  vec4 L = seaLine( W.x, z );
  float kind = aPuff.y;
  float born;
  float life;
  float u;
  if ( kind < 0.5 ) { born = -0.35 + 0.9 * s2; life = 1.5 + 0.9 * s3; u = ${C_TIP.toFixed(1)}; }
  else if ( kind < 1.5 ) { born = 1.0 + 0.55 * s2 * s2; life = 1.0 + 1.0 * s3; u = ${C_TIP.toFixed(1)}; }
  else if ( kind < 2.5 ) { born = 1.7 + 5.5 * s2; life = 0.9 + 0.8 * s3; u = ${C_TIP.toFixed(1)} + 9.0 * s; }
  else { born = 1.1 + 0.2 * s2; life = 0.75 + 0.35 * s3; u = ${C_WALL.toFixed(1)}; }
  float tb = L.x + born * uSea.y;
  float age = W.y - tb;
  float k = age / life;
  vS = vec4( s, k, 0.0, 0.0 );
  vP = corner;
  gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  vW = vec3( 0.0 );
  if ( age < 0.0 || k > 1.0 || z < uBend.z - 6.0 || W.w <= 0.0 ) return;
  Sea q = seaWith( L, tb, u, z, 0.0 );
  if ( q.h < 2.0 || ( kind > 2.5 && ( q.pit < 0.6 || h1( floor( cell / 9.0 ) + W.x * 7.0 ) < 0.45 ) ) || ( kind < 0.5 && q.pit < 0.2 + 0.5 * s3 ) ) return;
  float big = q.h / 13.0;
  float rt = sqrt( big );
  vec3 v;
  float size;
  float g = 9.0;
  if ( kind < 0.5 ) {
    /* off the lip, and the wind in its face takes it back over the top */
    v = vec3( uSea.x * ( 0.62 - 0.4 * s2 ), ( 3.4 + 3.4 * s ) * rt, 1.5 );
    size = ( 0.2 + 0.4 * s3 ) * rt * ( 0.6 + 1.3 * k );
    g = 7.0;
  } else if ( kind < 1.5 ) {
    /* THE LIP LANDS, and what it lands on goes up: ahead of the curtain,
     * where it can be seen, and in bursts down the line, never one hedge */
    float loud = 0.45 + 0.95 * smoothstep( 0.2, 0.8, h1( floor( cell / 3.0 ) + W.x * 3.0 ) );
    q.p.x += 0.05 * q.h;
    v = vec3( uSea.x + ( 1.0 + 9.0 * s ) * rt, ( 7.0 + 13.0 * s3 ) * rt * loud, 2.0 * s2 - 1.0 );
    size = ( 0.8 + 2.6 * s2 ) * rt * ( 0.4 + sqrt( k ) );
  } else if ( kind < 2.5 ) {
    q.p.x += 0.06 * q.h;
    v = vec3( uSea.x + ( 1.0 + 8.0 * s ) * rt, ( 3.0 + 8.0 * s3 ) * rt, 1.0 );
    size = ( 0.6 + 1.1 * s2 ) * rt * ( 0.5 + 0.8 * sqrt( k ) );
  } else {
    /* a barrel shut behind somebody breathes out */
    q.p.x += 0.24 * q.h;
    v = vec3( uSea.x * 0.96, 0.6 + 2.0 * s, 15.0 + 9.0 * s2 );
    size = ( 0.2 + 0.45 * s3 ) * rt * ( 0.5 + 1.6 * k );
    g = 3.0;
  }
  v.z *= uReef.w;
  vec3 at = q.p + v * age;
  at.y -= 0.5 * g * age * age;
  at.y = max( at.y, -size * 0.3 );
  ${FACE_LENS}
  float th = s * 6.283 + age * ( s2 - 0.5 ) * 2.0;
  /* a drop is a streak along the way it goes */
  vec2 c = corner;
  vec3 off = ( cx * c.x + cy * c.y ) * size;
  float drop = kind < 0.5 && s2 > 0.22 ? 1.0 : ( ( kind > 0.5 && kind < 1.5 && s3 > 0.66 ) || ( kind > 2.5 && s2 > 0.4 ) ? 1.0 : 0.0 );
  if ( drop > 0.5 ) {
    vec3 way = v - vec3( 0.0, g * age, 0.0 );
    vec2 w = vec2( dot( way, cx ), dot( way, cy ) );
    float wl = max( 0.01, length( w ) );
    w /= wl;
    float len = min( 1.0, 0.05 + wl * 0.028 ) * ( 0.5 + 0.7 * s3 );
    off = ( cx * w.x + cy * w.y ) * c.y * len + ( cx * -w.y + cy * w.x ) * c.x * ( 0.05 + 0.07 * s ) * rt;
  }
  vW = at + off;
  float heap = kind > 0.5 && kind < 2.5 ? 1.0 : 0.0;
  vS.z = kind < 0.5 ? 0.8 : ( heap > 0.5 ? -0.1 - 0.4 * s2 : 0.25 * s2 );
  vS.w = drop > 0.5 ? 2.0 : heap;
  vP = c;
  vS.x = fract( s + th * 0.01 );
  /* none of it in the lens's own face */
  if ( length( at - cameraPosition ) < 3.0 + size * 2.2 ) return;
  gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1.0 );
}
`;

const POOL_VERT = `
${HEAD}
attribute vec2 corner;
attribute vec4 aFrom;   /* where and when */
attribute vec4 aWay;    /* how fast, and how big */
attribute vec2 aKind;   /* how long it lasts, seed */
uniform float uNow;
void main() {
  float age = uNow - aFrom.w;
  float k = age / aKind.x;
  vS = vec4( fract( aKind.y ), k, 0.55, aKind.y > 1.0 ? 2.0 : 0.0 );
  vP = corner;
  vW = vec3( 0.0 );
  gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  if ( age < 0.0 || k > 1.0 || aWay.w <= 0.0 ) return;
  float drag = ( 1.0 - exp( -1.1 * age ) ) / 1.1;
  vec3 at = aFrom.xyz + aWay.xyz * drag;
  at.y -= 4.4 * age * age;
  ${FACE_LENS}
  float size = aWay.w * ( 0.35 + 1.0 * sqrt( k ) );
  vec3 off;
  if ( aKind.y > 1.0 ) {
    vec3 way = aWay.xyz * exp( -1.1 * age ) - vec3( 0.0, 8.8 * age, 0.0 );
    vec2 w = vec2( dot( way, cx ), dot( way, cy ) );
    w /= max( 0.01, length( w ) );
    off = ( cx * w.x + cy * w.y ) * corner.y * size * 2.6 + ( cx * -w.y + cy * w.x ) * corner.x * size * 0.42;
  } else {
    off = ( cx * corner.x + cy * corner.y ) * size;
  }
  vW = at + off;
  gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1.0 );
}
`;

const POOL = 420;
const POOL_LOW = 140;

function card() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/*
 * `sea` is ./sea.js's answer: its uniforms are read here too. Returns
 * { group, frame(t), fan(...), clear(), wake, dispose }.
 */
export function buildSpray(brk, sea, { low = false, fine = false } = {}) {
  const U = sea.uniforms;
  const group = new THREE.Group();
  group.name = 'spray';
  const share = {};
  for (const k of ['uPitchT', 'uCrumbT', 'uLinesT', 'uSea', 'uReef', 'uBend', 'uPat', 'uSun', 'uSunC', 'uFogC', 'uSunAir', 'uAir', 'uFoam', 'uFoamShade', 'uLine']) {
    share[k] = U[k];
  }
  const view = { value: new THREE.Vector3() };

  /* THE WAVES' OWN */
  const per = low ? [30, 38, 18, 0] : (fine ? [170, 250, 130, 60] : [90, 120, 64, 30]);
  const cells = low ? 34 : 46;
  const wide = 2.2;
  const rows = [];
  for (let w = 0; w < 3; w += 1) {
    per.forEach((n, kind) => {
      for (let i = 0; i < n; i += 1) {
        rows.push(((i * 0.61803) % 1) * cells | 0, kind, ((i * 0.7548) % 1), w);
      }
    });
  }
  const geo = card();
  geo.setAttribute('aPuff', new THREE.InstancedBufferAttribute(new Float32Array(rows), 4));
  geo.instanceCount = rows.length / 4;
  const uWaves = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...share, uView: view, uCell: { value: new THREE.Vector4(cells, wide, 0, 0) }, uWaves }, vertexShader: WAVE_VERT, fragmentShader: FRAG,
  });
  const wave = new THREE.Mesh(geo, mat);
  wave.name = 'wave spray';
  wave.frustumCulled = false;
  group.add(wave);

  /* THE BOARDS' */
  const N = low ? POOL_LOW : POOL;
  const from = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
  const way = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
  const kind = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  const pool = card();
  for (const [k, a] of [['aFrom', from], ['aWay', way], ['aKind', kind]]) {
    a.setUsage(THREE.DynamicDrawUsage);
    pool.setAttribute(k, a);
  }
  pool.instanceCount = N;
  const now = { value: 0 };
  const pmat = new THREE.ShaderMaterial({ uniforms: { ...share, uView: view, uNow: now }, vertexShader: POOL_VERT, fragmentShader: FRAG });
  const fans = new THREE.Mesh(pool, pmat);
  fans.name = 'board spray';
  fans.frustumCulled = false;
  group.add(fans);
  let next = 0;
  let base = 0;
  let last = -1e9;
  let seed = 1;
  const rnd = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return seed / 4294967296;
  };
  const put = (t, x, y, z, vx, vy, vz, size, life, streak) => {
    const i = next;
    next = (next + 1) % N;
    from.setXYZW(i, x, y, z, t - base);
    way.setXYZW(i, vx, vy, vz, size);
    kind.setXY(i, life, rnd() * 0.98 + (streak ? 1.01 : 0));
    last = t;
    from.needsUpdate = true;
    way.needsUpdate = true;
    kind.needsUpdate = true;
  };
  const clear = () => {
    for (let i = 0; i < N; i += 1) {
      way.setW(i, 0);
    }
    way.needsUpdate = true;
    last = -1e9;
  };

  /*
   * THE LINE A BOARD LEAVES, drawn on the face: a ribbon of points that were
   * on the water under the tail, each carried up the face since as the water
   * is. A surfer's own ribbon, TRAILS of them at once.
   */
  const TRAILS = low ? 2 : 4;
  const LEN = low ? 20 : 34;
  const EVERY = 0.07;
  const rib = new THREE.BufferGeometry();
  const rp = new THREE.BufferAttribute(new Float32Array(TRAILS * LEN * 2 * 3), 3);
  const ra = new THREE.BufferAttribute(new Float32Array(TRAILS * LEN * 2 * 3), 3);
  rp.setUsage(THREE.DynamicDrawUsage);
  ra.setUsage(THREE.DynamicDrawUsage);
  rib.setAttribute('position', rp);
  rib.setAttribute('aAt', ra);
  const rw = new THREE.BufferAttribute(new Float32Array(TRAILS * LEN * 2), 1);
  rw.setUsage(THREE.DynamicDrawUsage);
  rib.setAttribute('aWide', rw);
  const idx = [];
  for (let k = 0; k < TRAILS; k += 1) {
    for (let i = 0; i + 1 < LEN; i += 1) {
      const a = (k * LEN + i) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  rib.setIndex(idx);
  const rmat = new THREE.ShaderMaterial({
    uniforms: share,
    side: THREE.DoubleSide,
    vertexShader: `
attribute vec3 aAt;
attribute float aWide;
varying float vWide;
varying vec3 vA;
varying vec3 vW;
void main() { vWide = aWide; vA = aAt; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); gl_Position.z -= 0.0004 * gl_Position.w; }`,
    fragmentShader: `
precision highp float;
varying float vWide;
varying vec3 vA;
varying vec3 vW;
uniform sampler2D uPat;
uniform vec3 uFoam, uFoamShade;
${SEA_AIR}
void main() {
  /* across, along, how old */
  /* lace: whole under the board, holes and then threads as it goes */
  vec2 at = vec2( vA.y, vA.x * vWide );
  float web = texture2D( uPat, at * 0.13 ).r * 0.7 + texture2D( uPat, at.yx * 0.33 + 0.4 ).r * 0.5;
  /* the sides are torn, never ruled */
  float a = abs( vA.x ) + ( texture2D( uPat, vec2( at.x * 0.19, 0.3 + 0.2 * sign( vA.x ) ) ).g - 0.42 ) * 2.6;
  float want = web + 0.34 - 0.75 * smoothstep( 0.0, 0.9, vA.z ) - 0.75 * a * a - 0.42 * smoothstep( 0.0, 0.1, vA.z );
  if ( want < 0.0 ) discard;
  vec3 col = mix( uFoamShade, uFoam, step( 0.12, want ) );
  gl_FragColor = vec4( seaAir( col, vW ), ${GRASS_CODE.toFixed(2)} );
}`,
  });
  const wake = new THREE.Mesh(rib, rmat);
  wake.name = 'wakes';
  wake.frustumCulled = false;
  group.add(wake);
  const trails = Array.from({ length: TRAILS }, () => ({
    id: null, k: 0, n: 0, last: -1e9, seen: false, run: 0, u: new Float32Array(LEN), z: new Float32Array(LEN), at: new Float64Array(LEN), way: new Float32Array(LEN), w: new Float32Array(LEN),
  }));
  const S = {};
  const S2 = {};
  let then = 0;
  const LIFE = LEN * EVERY;
  /* A board on the water this frame: its wave, its column, and how wide it
   * is ploughing. */
  function mark(id, k, u, z, t, wideness, on) {
    let T = trails.find((q) => q.id === id) || trails.find((q) => q.id === null);
    if (!T) {
      return;
    }
    if (T.id === null) {
      T.id = id;
      T.n = 0;
      T.last = -1e9;
    }
    T.seen = true;
    if (T.k !== k) {
      T.k = k;
      T.n = 0;
    }
    if (!on) {
      T.live = false;
      return;
    }
    /* the newest at the front, and it stays under the board until the next
     * is due, or the wake would be left a stride behind */
    const due = !T.live || t - T.last >= EVERY;
    if (due) {
      const m = Math.min(LEN - 1, T.n);
      for (const A of [T.u, T.z, T.at, T.way, T.w]) {
        A.copyWithin(1, 0, m);
      }
      T.run += EVERY * 14;
      T.way[0] = T.run;
      T.n = m + 1;
      T.last = t;
      if (!T.live && m > 0) {
        /* there was air between: what it left behind is let go */
        T.at[1] = t - LIFE;
      }
      T.live = true;
    }
    T.u[0] = u;
    T.z[0] = z;
    T.at[0] = t;
    T.w[0] = wideness;
  }
  function wakes(t) {
    const dt = t - then;
    then = t;
    const jump = dt < 0 || dt > 0.5;
    trails.forEach((T, q) => {
      if (jump || (T.id !== null && !T.seen && T.n === 0)) {
        T.id = null;
        T.n = 0;
      }
      if (!T.seen && T.id !== null && t - T.last > LIFE) {
        T.id = null;
        T.n = 0;
      }
      T.seen = false;
      const o = q * LEN * 2;
      for (let i = 0; i < LEN; i += 1) {
        const j = Math.min(i, T.n - 1);
        if (T.n < 2) {
          rp.setXYZ(o + i * 2, 0, -50, 0);
          rp.setXYZ(o + i * 2 + 1, 0, -50, 0);
          continue;
        }
        if (i < T.n) {
          brk.point(S, T.k, T.u[i], T.z[i], t);
          brk.point(S2, T.k, T.u[i] + 0.5, T.z[i], t);
          const m = Math.hypot(S2.x - S.x, S2.y - S.y) * 2;
          T.u[i] = Math.min(C_CREST + 4, T.u[i] + (S.q * dt) / Math.max(0.05, m));
        } else {
          brk.point(S, T.k, T.u[j], T.z[j], t);
        }
        /* across the ribbon is across the way it was going */
        const a = Math.max(0, j - 1);
        const b = Math.min(T.n - 1, j + 1);
        const age = Math.min(1, (t - T.at[j]) / LIFE);
        /* and it comes to a point where it starts, however young it is */
        const w = T.w[j] * Math.min(1, 0.5 + 1.9 * age) * (0.6 + 0.9 * age) * Math.min(1, 0.05 + (T.n - 1 - j) * 0.3);
        brk.point(S2, T.k, T.u[a], T.z[a], t);
        let dx = S2.x;
        let dy = S2.y;
        let dz = S2.z;
        brk.point(S2, T.k, T.u[b], T.z[b], t);
        dx -= S2.x;
        dy -= S2.y;
        dz -= S2.z;
        let cx = dy * S.nz - dz * S.ny;
        let cy = dz * S.nx - dx * S.nz;
        let cz = dx * S.ny - dy * S.nx;
        const l = Math.hypot(cx, cy, cz) || 1;
        cx *= w / l;
        cy *= w / l;
        cz *= w / l;
        const e = 0.05;
        rp.setXYZ(o + i * 2, S.x + S.nx * e + cx, S.y + S.ny * e + cy, S.z + S.nz * e + cz);
        rp.setXYZ(o + i * 2 + 1, S.x + S.nx * e - cx, S.y + S.ny * e - cy, S.z + S.nz * e - cz);
        rw.setX(o + i * 2, w);
        rw.setX(o + i * 2 + 1, w);
        ra.setXYZ(o + i * 2, 1, T.way[j], age);
        ra.setXYZ(o + i * 2 + 1, -1, T.way[j], age);
      }
    });
    rp.needsUpdate = true;
    rw.needsUpdate = true;
    ra.needsUpdate = true;
  }

  const n = brk.set.length;
  return {
    group,
    /* `right`: which way the sun is across the picture, -1 to 1 */
    frame(t, right) {
      view.value.x = right;
      if (t - base > 600 || t < base) {
        clear();
        base = t;
      }
      if (t < last - 0.05) {
        clear();
      }
      now.value = t - base;
      /* the three that are breaking */
      let i = 0;
      const first = Math.floor(t / brk.period);
      for (let k = first; k > first - 5 && i < 3; k -= 1) {
        const z = brk.raw.peelZ(k, t);
        if (z > brk.zIn && z < Z_LINE - 30) {
          uWaves.value[i].set(((k % n) + n) % n, t - k * brk.period, z, 1);
          i += 1;
        }
      }
      for (; i < 3; i += 1) {
        uWaves.value[i].w = 0;
      }
      wakes(t);
    },
    put,
    mark,
    clear() {
      clear();
      for (const T of trails) {
        T.id = null;
        T.n = 0;
      }
    },
    dispose() {
      for (const q of [geo, pool, rib, mat, pmat, rmat]) {
        q.dispose();
      }
    },
  };
}
