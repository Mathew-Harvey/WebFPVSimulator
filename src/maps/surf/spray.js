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
 * What is thrown is drawn once, on a small sheet (./splats.js): crowns with
 * claws to them, and torn puffs. Along the lip's edge and off the crest it is
 * no puff at all but one ragged strip, a card to each stretch of the wave with
 * its ends on its neighbours' ends, so it is as long as the wave and has no
 * card's shape to it. All of it is cut out and never blended, so it costs what
 * it covers and sorts itself.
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
import { REACH, splats } from './splats.js';
import {
  C_CREST, C_ROOF, C_TIP, C_WALL, Z_LINE,
} from './wave.js';

/* The far side of the lip, before it goes: ../../game/surfmodel.js's own. */
const C_OVER = 70;

const HEAD = `
precision highp float;
uniform vec3 uView;
varying vec2 vP;
varying vec4 vS;   /* seed, age 0 to 1, how much light comes through, kind:
                    * 0 a torn puff, 2 a drop, 3 a crown of it with claws; and
                    * the strips, 4 off the lip's edge and 5 off the crest,
                    * where vP is metres along the wave and how far out */
varying vec3 vW;
`;

/* What is thrown is made of, for all kinds of it. */
const FRAG = `
${HEAD}
uniform vec3 uFoam, uFoamShade, uSunC, uTeal, uGreen;
uniform sampler2D uPat, uSplat;
${SEA_AIR}
void main() {
  float s = vS.x;
  float d;
  vec2 n;
  float knob = 0.0;
  if ( vS.w > 3.5 ) {
    /* THE STRIPS. Off the edge of a thrown lip, fingers of it going on ahead;
     * off the crest, what the wind in its face takes back over the top. The
     * sea's own strokes, laid the way it is thrown, and less of them the
     * further out. */
    float crest = step( 4.5, vS.w );
    /* (and none of it on the lens itself) */
    if ( dot( vW - cameraPosition, vW - cameraPosition ) < 3.0 ) discard;
    float h = vP.y;
    float z = vP.x + crest * h * 2.4;
    vec4 a = texture2D( uPat, vec2( h * mix( 0.05, 0.12, crest ) - vS.y, z * mix( 0.11, 0.045, crest ) ) );
    vec4 b = texture2D( uPat, vec2( h * 0.14 - vS.y * 1.7 + 0.3, z * mix( 0.29, 0.11, crest ) + 0.6 ) );
    float loud = texture2D( uPat, vec2( 0.13 - vS.y * 0.2, vP.x * 0.017 + s ) ).g;
    d = mix( a.b * 0.75 + b.b * 0.4 + 0.5 * loud - 0.3, a.a * 0.5 + b.a * 0.4 + b.b * 0.25 + 1.1 * loud - 0.78, crest ) - h - ( 1.0 - vS.z );
    /* WHAT THE WIND TAKES IS THREADS, at its foot as at its end: solid down to
     * the crest it had all of it one ruled edge, and from behind the wave that
     * was a sheet of white paper stood along it (filmed with a quad, 2026-12-25) */
    float foot = 1.0 - smoothstep( 0.0, 0.5, h + 0.7 * ( b.a - 0.5 ) );
    d -= crest * ( 0.75 * foot + 0.55 * ( 1.0 - a.b ) * ( 1.0 - 0.6 * loud ) );
    if ( d < 0.0 ) discard;
    n = vec2( ( a.a - 0.5 ) * 1.4, b.a - 0.55 + 0.5 * h );
    knob = 0.3 * crest + 0.14;
  } else if ( vS.w > 1.5 && vS.w < 2.5 ) {
    /* a drop: thin at the back of the way it goes */
    d = 0.55 + 0.38 * vP.y - length( vec2( vP.x, vP.y * 0.92 ) );
    if ( d < 0.4 * smoothstep( 0.12, 1.0, vS.y ) ) discard;
    n = vP;
  } else {
    float gone = smoothstep( 0.1, 1.0, vS.y );
    /* which drawing, and which way round: off the seed */
    vec2 at = vec2( step( 0.5, fract( s * 7.0 ) ), 1.0 - step( 2.5, vS.w ) );
    float turned = fract( s * 13.0 ) > 0.5 ? -1.0 : 1.0;
    vec4 k = texture2D( uSplat, ( clamp( vec2( vP.x * turned, vP.y ), -0.98, 0.98 ) * 0.5 + 0.5 + at ) * 0.5 );
    d = ( k.r - 0.5 ) * ${(REACH * 2).toFixed(2)} - gone * ( 0.03 + 0.42 * k.a );
    if ( d < 0.0 ) discard;
    n = ( k.gb * 2.0 - 1.0 ) * vec2( turned, 1.0 );
    knob = 0.45 * ( k.a - 0.5 );
  }
  float lit = n.y * 0.46 + n.x * uView.x * 0.32 + 0.5 * sqrt( max( 0.0, 1.0 - dot( n, n ) * 0.8 ) ) - 0.3 + vS.z * 0.4 + knob;
  vec3 col = mix( mix( uTeal, uFoamShade, 0.6 ), uFoamShade, step( -0.42, lit ) );
  col = mix( col, mix( uFoamShade, uFoam, 0.62 ), step( -0.14, lit ) );
  col = mix( col, uFoam * mix( vec3( 1.0 ), uSunC * 1.1, 0.12 ), step( 0.12, lit ) );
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
  float kind = aPuff.y;
  if ( kind > 3.5 ) {
    /* THE STRIPS: a card from this stretch's one end to its other, standing on
     * the wave where the wave is this moment. An end of one with nothing of it
     * there is shut and not thrown away: a corner put out of the picture took
     * the card with it, right across as one pale bar. */
    vP = corner;
    vS = vec4( 0.0, 0.0, 0.0, kind );
    vW = vec3( 0.0 );
    gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
    if ( W.w <= 0.0 ) return;
    z = uBend.z + ( cell + 0.5 + corner.x * 0.5 ) * uCell.y;
    vec4 L = seaLine( W.x, z );
    float h = corner.y * 0.5 + 0.5;
    vP = vec2( z + 91.0 * W.x, h );
    if ( kind < 4.5 ) {
      Sea q = seaWith( L, W.y, ${C_TIP.toFixed(1)}, z, 0.0 );
      Sea in_ = seaWith( L, W.y, ${(C_TIP - 2.5).toFixed(1)}, z, 0.0 );
      float much = q.pit * smoothstep( -0.25, 0.15, q.ph ) * ( 1.0 - smoothstep( 0.96, 1.12, q.ph ) );
      if ( much <= 0.01 || q.h < 2.0 ) { much = 0.0; h = 0.0; }
      vec3 way = normalize( q.p - in_.p + vec3( 0.0, -0.25, 0.0 ) );
      vW = q.p + way * ( -0.35 + h * ( 0.7 + 1.1 * clamp( q.ph, 0.0, 1.0 ) ) * sqrt( q.h / 8.0 ) );
      vS = vec4( 0.2, 0.0, much, 4.0 );
    } else {
      Sea q = seaWith( L, W.y, ${C_CREST.toFixed(1)}, z, 0.0 );
      float broke = smoothstep( 0.4, 1.8, q.ph );
      float much = smoothstep( -1.7, -0.3, q.ph ) * ( 1.0 - smoothstep( 6.0, 10.0, q.ph ) ) * smoothstep( 2.5, 5.0, q.h ) * ( 1.0 - smoothstep( ${(Z_LINE - 170).toFixed(1)}, ${(Z_LINE - 60).toFixed(1)}, abs( z ) ) );
      if ( much <= 0.01 ) { much = 0.0; h = 0.0; }
      /* before it goes it is smoke blown flat, and off a broken one it boils up */
      vec3 way = mix( vec3( -1.0, 0.42, 0.0 ), vec3( -0.45, 0.9, 0.0 ), broke );
      vW = q.p + vec3( mix( 0.25, 0.9, broke ), -0.3, 0.0 ) + way * h * mix( 3.4, 2.4, broke ) * sqrt( q.h / 9.0 );
      vS = vec4( 0.7, uSea.w * mix( 0.12, 0.05, broke ), 0.55 + 0.45 * much, 5.0 );
    }
    gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1.0 );
    return;
  }
  vec4 L = seaLine( W.x, z );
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
    v = vec3( uSea.x + ( 1.0 + 9.0 * s ) * rt, ( 7.0 + 13.0 * s3 ) * rt * loud * ( s > 0.4 ? 1.0 : 0.6 ), 2.0 * s2 - 1.0 );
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
  float drop = kind < 0.5 ? 1.0 : ( ( kind > 0.5 && kind < 1.5 && s3 > 0.66 ) || ( kind > 2.5 && s2 > 0.4 ) ? 1.0 : 0.0 );
  if ( drop > 0.5 ) {
    vec3 way = v - vec3( 0.0, g * age, 0.0 );
    vec2 w = vec2( dot( way, cx ), dot( way, cy ) );
    float wl = max( 0.01, length( w ) );
    w /= wl;
    float len = min( 1.0, 0.05 + wl * 0.028 ) * ( 0.5 + 0.7 * s3 );
    off = ( cx * w.x + cy * w.y ) * c.y * len + ( cx * w.y - cy * w.x ) * c.x * ( 0.05 + 0.07 * s ) * rt;
  }
  /* What the lip throws up where it lands is thrown, the same as what a rail
   * throws: a crown of it, and here and there a torn puff among them. */
  float sheet = drop < 0.5 && ( ( kind > 0.5 && kind < 1.5 && s > 0.4 ) || ( kind > 1.5 && kind < 2.5 && s2 > 0.7 ) ) ? 1.0 : 0.0;
  if ( sheet > 0.5 ) {
    vec3 way = v - vec3( uSea.x, g * age * 0.8, 0.0 );
    vec2 w = vec2( dot( way, cx ), dot( way, cy ) );
    w /= max( 0.01, length( w ) );
    off = ( ( cx * w.x + cy * w.y ) * ( c.y + 0.8 ) + ( cx * w.y - cy * w.x ) * c.x ) * size * 1.15;
  }
  vW = at + off;
  float heap = kind > 0.5 && kind < 2.5 ? 1.0 : 0.0;
  vS.z = kind < 0.5 ? 0.8 : ( heap > 0.5 ? -0.1 - 0.4 * s2 * ( 1.0 - 0.6 * sheet ) : 0.25 * s2 );
  vS.w = drop > 0.5 ? 2.0 : ( sheet > 0.5 ? 3.0 : 0.0 );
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
uniform vec3 uRun;      /* how fast whoever throws it is going */
void main() {
  float age = uNow - aFrom.w;
  float k = age / aKind.x;
  /* a streak of any size is a sheet torn off the rail, and a small one a drop;
   * and from 2 up it is what a barrel blows out, a long line of it */
  float blown = step( 2.0, aKind.y );
  float sheet = aKind.y > 1.0 && aWay.w > 0.17 ? 1.0 - blown : 0.0;
  vS = vec4( fract( aKind.y ), k, 0.1, aKind.y > 1.0 ? 2.0 + sheet : 0.0 );
  vP = corner;
  vW = vec3( 0.0 );
  gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  if ( age < 0.0 || k > 1.0 || aWay.w <= 0.0 ) return;
  float drag = ( 1.0 - exp( -1.1 * age ) ) / 1.1;
  vec3 at = aFrom.xyz + aWay.xyz * drag;
  at.y -= 4.4 * age * age;
  ${FACE_LENS}
  float size = aWay.w * ( 0.35 + 1.0 * sqrt( k ) );
  /* a drop an arm's length from the lens is a drop, and not a feather */
  size *= clamp( length( at - cameraPosition ) / 8.0, 0.12, 1.0 );
  vec3 off;
  if ( aKind.y > 1.0 ) {
    /* drawn out along the way it leaves them, which is not the way it goes:
     * the lens goes along with them, and all of it is going where the wave is */
    vec3 way = aWay.xyz * exp( -1.1 * age ) - vec3( 0.0, 8.8 * age, 0.0 ) - uRun;
    vec2 w = vec2( dot( way, cx ), dot( way, cy ) );
    w /= max( 0.01, length( w ) );
    off = mix( ( cx * w.x + cy * w.y ) * corner.y * size * mix( 2.6, 3.8, blown ) + ( cx * w.y - cy * w.x ) * corner.x * size * mix( 0.42, 0.2, blown ),
      ( cx * w.x + cy * w.y ) * ( corner.y + 0.8 ) * size * 1.25 + ( cx * w.y - cy * w.x ) * corner.x * size * 1.25, sheet );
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
  for (const k of ['uPitchT', 'uCrumbT', 'uLinesT', 'uSea', 'uReef', 'uBend', 'uPat', 'uSun', 'uSunC', 'uFogC', 'uSunAir', 'uAir', 'uFoam', 'uFoamShade', 'uLine', 'uNavy', 'uTeal', 'uGreen']) {
    share[k] = U[k];
  }
  const view = { value: new THREE.Vector3() };
  share.uSplat = { value: splats(low ? 64 : 128) };

  /* THE WAVES' OWN */
  const cells = low ? 34 : 46;
  const per = low ? [22, 26, 14, 0, cells, cells] : (fine ? [130, 150, 90, 60, cells, cells] : [70, 84, 50, 30, cells, cells]);
  const wide = 2.2;
  const rows = [];
  for (let w = 0; w < 3; w += 1) {
    per.forEach((n, kind) => {
      for (let i = 0; i < n; i += 1) {
        rows.push(kind > 3 ? i : ((i * 0.61803) % 1) * cells | 0, kind, ((i * 0.7548) % 1), w);
      }
    });
  }
  const geo = card();
  geo.setAttribute('aPuff', new THREE.InstancedBufferAttribute(new Float32Array(rows), 4));
  geo.instanceCount = rows.length / 4;
  const uWaves = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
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
  const run = { value: new THREE.Vector3() };
  const pmat = new THREE.ShaderMaterial({ uniforms: { ...share, uView: view, uNow: now, uRun: run }, vertexShader: POOL_VERT, fragmentShader: FRAG });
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
    kind.setXY(i, life, rnd() * 0.98 + (streak ? 0.01 + Number(streak) : 0));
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
   *
   * It is a V and not a line. A board at seventy kilometres an hour leaves a
   * hand's breadth of white behind its fins and pushes the water off to either
   * side of that, so it is two arms going away from each other with torn edges,
   * and between them the water it has beaten air into, which is pale and full
   * of holes. A line of one thickness was taken for the tow rope.
   *
   * What is kept is where on the wave each point is, and the card finds that
   * place itself (./sea.js SEA_AT), each edge of the ribbon its own: so a wide
   * one lies on a hollow face instead of going in and out of it, and a frame is
   * one short sum a point here and not five of the wave's whole ones.
   */
  const TRAILS = low ? 2 : 4;
  const LEN = low ? 24 : 34;
  const EVERY = low ? 0.09 : 0.07;
  const LIFE = LEN * EVERY;
  /* how many marks of it there are to see inside of a barrel */
  const IN_TUBE = 0.28 / EVERY;
  /*
   * AND THE WATER A TURN THROWS, which is one sheet. A rail laid over ploughs
   * a furrow, and what comes out of it leaves all along the rail and goes on
   * together: a wing of water, whole at the foot, torn into fingers at the top,
   * and it falls back on the face behind the board. In puffs, each with its own
   * outline, it was gravel falling off the board at the bottom of the wave and
   * a flock of paper birds at the top of it (filmed 2026-12-24).
   *
   * So it is a second cloth on the same line, drawn in the same call: a column
   * of it for each moment of the turn, its foot on the water it left, carried
   * up the face as the wake is, and each part of its height thrown as much of
   * the way as it is high. What falls back to the water lies on it.
   */
  const FANS = low ? 9 : 18;
  const TALL = low ? 4 : 6;
  const FAN_EVERY = low ? 0.075 : 0.038;
  const FAN_LIFE = FANS * FAN_EVERY;
  const FAN_AT = TRAILS * LEN * 2;
  const rib = new THREE.BufferGeometry();
  const side = new Float32Array((FAN_AT + TRAILS * FANS * TALL) * 3);
  const idx = [];
  for (let k = 0; k < TRAILS; k += 1) {
    for (let i = 0; i < LEN; i += 1) {
      const a = (k * LEN + i) * 2;
      side.set([1, k, 0, -1, k, 0], a * 3);
      if (i + 1 < LEN) {
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  for (let k = 0; k < TRAILS; k += 1) {
    for (let i = 0; i < FANS; i += 1) {
      for (let j = 0; j < TALL; j += 1) {
        const a = FAN_AT + (k * FANS + i) * TALL + j;
        side.set([j / (TALL - 1), k, 1], a * 3);
        if (i + 1 < FANS && j + 1 < TALL) {
          idx.push(a, a + 1, a + TALL, a + 1, a + TALL + 1, a + TALL);
        }
      }
    }
  }
  rib.setAttribute('position', new THREE.BufferAttribute(side, 3));
  rib.setIndex(idx);
  /* column, down the line, and the way across in each; then how far along the
   * line, how far behind the board, how old and how wide. For the sheet a turn
   * throws: column, down the line, how far along it, how old, then the way it
   * was thrown and how much of it there is */
  const lay = new Float32Array(side.length / 3 * 8);
  const both = new THREE.InterleavedBuffer(lay, 8);
  both.setUsage(THREE.DynamicDrawUsage);
  rib.setAttribute('aOn', new THREE.InterleavedBufferAttribute(both, 4, 0));
  rib.setAttribute('aAt', new THREE.InterleavedBufferAttribute(both, 4, 4));
  const uTrail = { value: Array.from({ length: 4 }, () => new THREE.Vector4()) };
  const rmat = new THREE.ShaderMaterial({
    uniforms: { ...share, uTrail },
    side: THREE.DoubleSide,
    vertexShader: `
attribute vec4 aOn;
attribute vec4 aAt;
uniform vec4 uTrail[ 4 ];   /* its wave's place in the set, that wave's time, and whether it is there */
varying vec4 vA;
varying vec3 vB;
varying vec3 vW;
${SEA_AT}
void main() {
  vec4 T = uTrail[ int( position.y + 0.5 ) ];
  vA = vec4( position.x, aAt.xyz );
  vB = vec3( aAt.w, 0.0, 0.0 );
  vW = vec3( 0.0 );
  gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  if ( T.z < 0.5 ) return;
  if ( position.z > 0.5 ) {
    if ( aAt.w < 0.0 ) return;
    float a = aOn.w * ${FAN_LIFE.toFixed(3)};
    float h = position.x;
    Sea w = seaAt( T.x, T.y, clamp( aOn.x, 1.0, ${(C_CREST + 6).toFixed(1)} ), aOn.y );
    vec3 d = aAt.xyz * h * ( 1.0 - exp( -1.1 * a ) ) / 1.1;
    d.y -= 4.4 * a * a * min( 1.0, 2.5 * h );
    d += w.n * max( 0.0, 0.05 + 0.04 * h - dot( d, w.n ) );
    vA = vec4( h, aOn.z, aOn.w, aAt.w );
    vB = vec3( -1.0, w.thin, 0.0 );
    vW = w.p + d;
    gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1.0 );
    return;
  }
  float u = clamp( aOn.x + position.x * aOn.z, 1.0, ${(C_CREST + 6).toFixed(1)} );
  Sea q = seaAt( T.x, T.y, u, aOn.y + position.x * aOn.w );
  /* what is carried up as far as the lip goes when the lip does: on the thrown
   * side of it a ribbon was drawn from the one side of the barrel to the other */
  vA.w = max( vA.w, smoothstep( 0.12, 0.45, q.pit ) * smoothstep( ${(C_TIP - 12).toFixed(1)}, ${(C_TIP - 4).toFixed(1)}, u ) );
  /* nor anything on the fold a lip is before it goes: a line over the top of
   * the wave goes from this side of it to that, and what was laid down the
   * inside of it hung off the crest like a splinter */
  vA.w = max( vA.w, smoothstep( ${(C_ROOF + 0.5).toFixed(1)}, ${(C_ROOF + 2).toFixed(1)}, u ) * ( 1.0 - smoothstep( ${(C_OVER - 2).toFixed(1)}, ${(C_OVER - 0.5).toFixed(1)}, u ) ) );
  /* the cloth is straight between its corners and this is between its own */
  vW = q.p + q.n * ${low ? '0.09' : '0.05'};
  vB.y = q.thin;
  vB.z = 1.0 - smoothstep( 0.3, 0.8, abs( q.n.y ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1.0 );
  gl_Position.z -= 0.0005 * gl_Position.w;
}`,
    fragmentShader: `
precision highp float;
varying vec4 vA;   /* across, uphill +; along; metres behind the board; age */
varying vec3 vB;   /* half its width; the light through the water there; how steep that is */
varying vec3 vW;
uniform sampler2D uPat;
uniform vec3 uFoam, uFoamShade, uTeal, uGreen, uNavy;
${SEA_AIR}
/* The sheet off a rail: up it, along it, how old, how much of it there is. */
void sheet() {
  float h = vA.x;
  float gone = smoothstep( 0.15, 1.0, vA.z );
  /* fingers up it, leant back the way the board came, and holes in it */
  vec4 k = texture2D( uPat, vec2( h * 0.2 - vA.y * 0.045, vA.y * 0.15 + h * 0.05 ) );
  vec4 l = texture2D( uPat, vec2( h * 0.34 + vA.y * 0.08, vA.y * 0.21 + 0.3 ) );
  float tip = smoothstep( 0.1, 1.0, h );
  float white = 0.62 * k.b + 0.42 * l.r + 0.42 - 0.98 * tip - 0.85 * gone - 0.55 * ( 1.0 - vA.w );
  if ( white <= 0.0 ) discard;
  /* thin, the light and the wave come through it: thick, it is foam */
  vec3 pale = mix( uFoamShade, mix( uTeal, uGreen, 0.35 + 0.6 * vB.y ), 0.42 );
  vec3 col = white < 0.05 ? pale * 0.72 : ( white < 0.2 + 0.16 * k.b ? pale : mix( uFoamShade, uFoam, step( 0.34, white + 0.3 * ( k.b - 0.5 ) ) ) );
  gl_FragColor = vec4( seaAir( col, vW ), ${GRASS_CODE.toFixed(2)} );
}
void main() {
  if ( vB.x < 0.0 ) { sheet(); return; }
  float x = abs( vA.x ) * vB.x;
  /* A WALL PULLS IT OUT: the water goes up it as fast as they go down, and the
   * track is as long again. With the paint pulled out as far it was a white
   * beam with ruled edges from the board to the lip: so on a wall there is more
   * of a tear to a metre of it, and it comes apart in half the time. */
  float up = vB.z;
  float s = vA.z * ( 1.0 + 0.6 * up );
  float old = min( 1.0, vA.w * ( 1.0 + 0.45 * up ) );
  /* (one or the other and nothing between: it is metres from where they let go
   * of the rope, and so much more for so much steeper laid it in herringbone) */
  float on = vA.y * ( up > 0.5 ? 1.8 : 1.0 );
  if ( old > 0.98 ) discard;
  float gone = smoothstep( 0.2, 0.95, old );
  float rag = ( 0.14 + 0.05 * min( s, 14.0 ) ) * ( 1.0 + 0.5 * up );
  float e = max( vB.x * 0.4, vB.x - 0.55 * rag );
  /* FINGERS: the pattern's strokes laid back from the way the board went and
   * out from it, as water thrown aside lies. They are what the edge is torn by */
  vec4 k = texture2D( uPat, vec2( x * 0.05 - on * 0.1, x * 0.16 + on * 0.062 + 0.31 * sign( vA.x ) ) );
  /* LACE, drawn out along the line: the holes in it */
  vec4 l = texture2D( uPat, vec2( on * 0.1, vA.x * vB.x * 0.24 + 0.4 ) );
  float in_ = e - x + ( k.b - 0.45 ) * min( rag, vB.x );
  /* HOW MUCH OF IT IS WHITE: all of it at the fins, and then the two arms keep
   * theirs while the water between them opens up, first in holes and then in
   * threads, and is only the pale of water with air in it */
  float arm = smoothstep( 0.35, 0.9, x / max( e, 0.05 ) );
  float full = 1.12 - 0.13 * s * ( 1.0 - 0.72 * arm ) - ( 0.35 + 0.75 * gone );
  full = max( full, 1.1 - 0.42 * s );
  float web = l.r * 0.55 + k.b * 0.5;
  float white = step( 0.0, in_ ) * ( web + full * 1.1 - 0.62 );
  white = min( white, in_ * 3.0 + 0.02 );
  float body = in_ + 0.1 > 0.0 ? web - 0.2 - 0.022 * s - 0.6 * gone : 0.0;
  /* the hollow a wake digs on the side it is climbing from */
  float dark = vA.x > 0.0 && in_ < 0.0 && in_ > -( 0.03 + 0.014 * min( s, 10.0 ) ) * smoothstep( 1.0, 4.0, s ) * ( 0.25 + 1.6 * k.b ) && k.g > 0.3 + 2.4 * old ? 1.0 : 0.0;
  if ( white <= 0.0 && body <= 0.0 && dark < 0.5 ) discard;
  vec3 pale = mix( uFoamShade, mix( uTeal, uGreen, 0.45 + 0.5 * vB.y ), 0.5 + 0.4 * smoothstep( 0.05, 0.5, old ) );
  vec3 col = pale;
  if ( dark > 0.5 ) col = mix( uNavy, uTeal, 0.3 ) * 0.8;
  /* its lower lip is in the shade of the rest */
  if ( white > 0.0 ) col = mix( mix( uFoamShade, pale, 0.3 + 0.5 * gone ), uFoam, step( 0.1 + 0.06 * min( s, 6.0 ) * ( 1.0 - 0.5 * arm ), white ) );
  gl_FragColor = vec4( seaAir( col, vW ), ${GRASS_CODE.toFixed(2)} );
}`,
  });
  const wake = new THREE.Mesh(rib, rmat);
  wake.name = 'wakes';
  wake.frustumCulled = false;
  wake.visible = false;
  group.add(wake);
  const trails = Array.from({ length: TRAILS }, () => ({
    id: null, k: 0, n: 0, last: -1e9, seen: false, live: false, run: 0, fast: 14, tube: false, deep: 0, u: new Float32Array(LEN), z: new Float32Array(LEN), at: new Float64Array(LEN), way: new Float32Array(LEN), w: new Float32Array(LEN), m: new Float32Array(LEN),
    fan: Array.from({ length: FANS }, () => ({
      u: 0, z: 0, at: -1e9, x: 0, y: 0, w: 0, run: 0, much: 0,
    })),
    fans: 0, fanLast: -1e9, fanRun: 0,
  }));
  const D = {
    m: 0, h: 0, x: 0, y: 0, v: 0, ph: 0,
  };
  const { raw } = brk;
  let then = 0;
  /* A board on the water this frame: its wave, its column, how wide it is
   * ploughing, and how fast over the water. */
  function mark(id, k, u, z, t, wideness, on, fast = 14, tube = false) {
    let T = null;
    let free = null;
    for (let i = 0; i < TRAILS; i += 1) {
      const q = trails[i];
      if (q.id === id) {
        T = q;
        break;
      }
      if (q.id === null && !free) {
        free = q;
      }
    }
    T = T || free;
    if (!T) {
      return;
    }
    if (T.id === null) {
      T.id = id;
      T.n = 0;
      T.last = -1e9;
    }
    T.seen = true;
    T.tube = tube;
    if (T.k !== k) {
      T.k = k;
      T.n = 0;
      T.fans = 0;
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
      T.u.copyWithin(1, 0, m);
      T.z.copyWithin(1, 0, m);
      T.at.copyWithin(1, 0, m);
      T.way.copyWithin(1, 0, m);
      T.w.copyWithin(1, 0, m);
      T.run = T.way[1] || T.run;
      T.n = m + 1;
      if (!T.live && m > 0) {
        /* there was air between: what it left behind is let go */
        T.at[1] = t - LIFE;
      }
      T.last = t;
      T.live = true;
    }
    T.u[0] = u;
    T.z[0] = z * brk.dir;
    T.at[0] = t;
    T.w[0] = wideness;
    T.way[0] = T.run + (t - T.last + (T.n > 1 ? EVERY : 0)) * fast;
    T.fast = fast;
  }
  /*
   * What that board's rail throws this frame, after its mark: the way it goes,
   * over the water, m/s, and how much of it there is, 0 to 1. None is nothing
   * to do, but for the one column of nothing that a sheet begins and ends with.
   */
  function throws(id, t, vx, vy, vz, much) {
    const T = trails.find((q) => q.id === id);
    if (!T || (!T.live && much > 0)) {
      return;
    }
    const F = T.fan;
    const none = T.fans === 0 || F[0].much === 0;
    if (none && much <= 0) {
      return;
    }
    if (none || t - T.fanLast >= FAN_EVERY || much <= 0) {
      const lead = none ? 2 : 1;
      for (let i = 0; i < lead; i += 1) {
        const q = F.pop();
        F.unshift(q);
        q.much = 0;
        q.x = 0;
        q.y = 0;
        q.w = 0;
        q.at = t;
        q.u = T.u[0];
        q.z = T.z[0];
        q.run = T.way[0];
        /* no two of them the same, or its top is ruled */
        q.odd = 0.72 + 0.5 * rnd();
      }
      T.fans = Math.min(FANS, T.fans + lead);
      T.fanLast = t;
    }
    const q = F[0];
    q.u = T.u[0];
    q.z = T.z[0];
    q.at = t;
    q.run = T.way[0];
    q.much = much;
    q.x = vx * q.odd;
    q.y = vy * q.odd;
    q.w = vz * q.odd;
  }

  /* The sheets, laid out for the card. */
  function sheets(T, q, t, dt) {
    const F = T.fan;
    while (T.fans > 0 && t - F[T.fans - 1].at > FAN_LIFE) {
      T.fans -= 1;
    }
    let o = (FAN_AT + q * FANS * TALL) * 8;
    if (T.fans < 2) {
      for (let i = 0; i < FANS * TALL; i += 1) {
        lay[o + 7] = -1;
        o += 8;
      }
      T.fans = T.fans && F[0].much > 0 ? T.fans : 0;
      return;
    }
    for (let i = 0; i < FANS; i += 1) {
      const c = F[i < T.fans ? i : T.fans - 1];
      if (i < T.fans) {
        raw.drift(D, T.k, c.u, c.z, t);
        if (c.at < t) {
          c.u = Math.min(C_CREST + 4, c.u + D.v * dt);
        }
      }
      for (let j = 0; j < TALL; j += 1) {
        lay[o] = c.u;
        lay[o + 1] = c.z;
        lay[o + 2] = c.run;
        lay[o + 3] = Math.min(1, (t - c.at) / FAN_LIFE);
        lay[o + 4] = c.x;
        lay[o + 5] = c.y;
        lay[o + 6] = c.w;
        lay[o + 7] = c.much;
        o += 8;
      }
    }
  }

  /* Where the line through the marks is, `v` of the way from the j'th to the
   * next, and which way it goes there. */
  const AT2 = [0, 0];
  function curl(l, j, n, v) {
    const p1 = l[j];
    const p2 = l[j + 1];
    const m1 = j > 0 ? (p2 - l[j - 1]) / 2 : p2 - p1;
    const m2 = j + 2 < n ? (l[j + 2] - p1) / 2 : p2 - p1;
    const a = 2 * (p1 - p2) + m1 + m2;
    const b = 3 * (p2 - p1) - 2 * m1 - m2;
    AT2[0] = p1 + v * (m1 + v * (b + v * a));
    AT2[1] = m1 + v * (2 * b + v * 3 * a);
  }

  function wakes(t) {
    const dt = t - then;
    then = t;
    const jump = dt < 0 || dt > 0.5;
    let any = false;
    for (let q = 0; q < TRAILS; q += 1) {
      const T = trails[q];
      if (jump || (T.id !== null && !T.seen && (T.n === 0 || t - T.last > LIFE))) {
        T.id = null;
        T.n = 0;
        T.fans = 0;
      }
      T.seen = false;
      const n = T.n;
      const way = uTrail.value[q];
      if (n < 2) {
        way.z = 0;
        continue;
      }
      any = true;
      const set = brk.set.length;
      way.set(((T.k % set) + set) % set, t - T.k * brk.period, 1, 0);
      sheets(T, q, t, dt);
      const { u, z, m } = T;
      for (let i = 0; i < n; i += 1) {
        raw.drift(D, T.k, u[i], z[i], t);
        m[i] = D.m;
        if (T.at[i] >= t) {
          /* laid down this moment, under the board: carried up a frame's worth
           * already it began a foot above the tail */
          continue;
        }
        const to = u[i] + D.v * dt;
        u[i] = to < C_CREST + 4 ? to : C_CREST + 4;
      }
      /*
       * IN A BARREL the water goes by under them and up the wall and over in
       * half a second, round a bend no wider than they are tall. A ribbon with a
       * corner to each mark was a pole there with a kink in it, cut off square.
       * So it is as long as that and comes to nothing, and all the corners the
       * ribbon has are spent on that much of it, on the curve through the marks.
       */
      T.deep = jump ? 0 : Math.min(1, Math.max(0, T.deep + (T.tube ? dt : -dt) / 0.4));
      if (T.deep === 1 && T.n > IN_TUBE + 3) {
        /* and the rest of it is let go, or it was there again as they came out */
        T.n = Math.ceil(IN_TUBE + 3);
      }
      const most = n - 1;
      const span = most > IN_TUBE ? most + (IN_TUBE - most) * T.deep : most;
      const bent = T.deep > 0 && span < LEN - 1;
      let o = q * LEN * 16;
      for (let i = 0; i < LEN; i += 1) {
        if (bent) {
          const p = (span * i) / (LEN - 1);
          const j = Math.min(n - 2, Math.floor(p));
          const v = p - j;
          curl(u, j, n, v);
          const [cu0, du0] = AT2;
          curl(z, j, n, v);
          const [cz0, dz0] = AT2;
          const mj = m[j] + (m[j + 1] - m[j]) * v;
          const du = -du0 * mj;
          const dz = -dz0;
          const l = Math.sqrt(du * du + dz * dz) || 1;
          const up = dz < 0 ? -1 : 1;
          const way1 = T.way[j] + (T.way[j + 1] - T.way[j]) * v;
          const s = T.way[0] - way1;
          const end = p / span;
          const spread = s < 24 ? s : 24;
          let w = (0.17 * (s < 1.6 ? 0.3 + 0.44 * s : 1) + 0.082 * spread) * (0.6 + 1.3 * (T.w[j] + (T.w[j + 1] - T.w[j]) * v));
          const start = (most - p) * 0.3;
          w *= start < 1 ? 0.05 + 0.95 * start : 1;
          w *= 1 - T.deep * (0.45 + 0.55 * end * end);
          const cq = ((up * dz) / l) * w / mj;
          const age = Math.max((t - T.at[j] - (T.at[j + 1] - T.at[j]) * v) / LIFE, T.deep * end * 0.9);
          for (let e = 0; e < 2; e += 1) {
            lay[o] = cu0;
            lay[o + 1] = cz0;
            lay[o + 2] = cq > 5 ? 5 : (cq < -5 ? -5 : cq);
            lay[o + 3] = ((-up * du) / l) * w;
            lay[o + 4] = way1;
            lay[o + 5] = s;
            lay[o + 6] = age < 1 ? age : 1;
            lay[o + 7] = w;
            o += 8;
          }
          continue;
        }
        const j = i < n ? i : n - 1;
        const a = j > 0 ? j - 1 : 0;
        const b = j < n - 1 ? j + 1 : n - 1;
        /* across the ribbon is across the way it was going, on the water, and
         * always with the uphill side the first */
        const mj = m[j];
        const du = (u[a] - u[b]) * mj;
        const dz = z[a] - z[b];
        const l = Math.sqrt(du * du + dz * dz) || 1;
        const up = dz < 0 ? -1 : 1;
        const age = (t - T.at[j]) / LIFE;
        const s = T.way[0] - T.way[j];
        /* narrow at the fins, a pair of arms' width five boards behind, and it
         * comes to a point where it starts, however young it is */
        const spread = s < 24 ? s : 24;
        let w = (0.17 * (s < 1.6 ? 0.3 + 0.44 * s : 1) + 0.082 * spread) * (0.6 + 1.3 * T.w[j]);
        const start = (n - 1 - j) * 0.3;
        w *= start < 1 ? 0.05 + 0.95 * start : 1;
        /* under the lip the columns are a hand apart, and so many of them were
         * from one side of the barrel to the other */
        const cq = ((up * dz) / l) * w / mj;
        const cu = cq > 5 ? 5 : (cq < -5 ? -5 : cq);
        const cz = ((-up * du) / l) * w;
        for (let e = 0; e < 2; e += 1) {
          lay[o] = u[j];
          lay[o + 1] = z[j];
          lay[o + 2] = cu;
          lay[o + 3] = cz;
          lay[o + 4] = T.way[j];
          lay[o + 5] = s;
          lay[o + 6] = age < 1 ? age : 1;
          lay[o + 7] = w;
          o += 8;
        }
      }
    }
    wake.visible = any;
    if (any) {
      both.needsUpdate = true;
    }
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
    /* how fast whoever is being looked at goes */
    along(x, y, z) {
      run.value.set(x, y, z);
    },
    mark,
    throws,
    clear() {
      clear();
      for (const T of trails) {
        T.id = null;
        T.n = 0;
        T.fans = 0;
      }
    },
    dispose() {
      for (const q of [geo, pool, rib, mat, pmat, rmat, share.uSplat.value]) {
        q.dispose();
      }
    },
  };
}
