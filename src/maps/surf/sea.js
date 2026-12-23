/*
 * sea.js: the water, drawn. The same tables the surfer is on (./wave.js) go to
 * the GPU as textures and the vertex shader works the same sum as `point`
 * there, so what is drawn is what is ridden, to the centimetre, and a frame
 * costs the CPU five numbers a wave.
 *
 * WHAT IT IS MEANT TO LOOK LIKE. A woodblock's great wave, inked for a comic
 * and lit by a low sun behind it: flat steps of blue with hand cut edges, dark
 * in the trough, teal up the face, and where the lip is thin the light comes
 * through it green and then gold. Foam is cream paper with an edge drawn round
 * it, torn into lace where it is old. No hatching, no photograph.
 *
 * HOW THE WATER MOVES. The pattern is painted on the water and not on the
 * wave: each point of a slice knows where its water came from (the table's
 * label), so streaks and foam lie still on the flat sea, are drawn up the face
 * as the wave comes, go over in the lip, and are left behind it. That is most
 * of what makes it read as water.
 *
 * FOR THE LATENCY RULE: one draw for the waves near the lens, one for those
 * further off and one for the sea beyond them, one paint, a pattern texture
 * made once at load. Each wave is two halves, one either way from the peel, and
 * a half the lens does not see is not sent. A wave across the bay has every
 * second column and row, which is what every wave has on Low. The dear reads of
 * the pattern are made only where they show: the heaps where there is foam,
 * the strokes where there is a face.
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
import { LONG_LENS, ROOM, WARP } from './coast.js';
import { sheet } from './ground.js';
import {
  COLS, C_CREST, C_TIP, FRONT, LINE_N, PH0, PH1, PH2, PH3, R1, R2, ROWS, STRIDE, Z_LINE,
} from './wave.js';

const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/* The colours, as they are on the paper. */
const INK = {
  deep: 0x0a2347,
  navy: 0x12406f,
  blue: 0x17659a,
  teal: 0x169a9f,
  green: 0x4fcfa0,
  glow: 0xe6f29a,
  foam: 0xfff4dd,
  foamShade: 0xa9c4e2,
  line: 0x0b1c3c,
};

/* How many waves are drawn at once. */
export const LIVE = 6;
/* How far off, in metres, a wave goes over to the coarse cloth and comes back
 * from it: two numbers, so one on the line does not go to and fro. */
const COARSE = { low: [170, 150], high: [150, 130] };

/*
 * THE PATTERN, one square that tiles: r a web of foam, its threads bright;
 * g soft clouds; b fine glitter; a round cells, for bubbles and puffs.
 */
function patternTexture(anisotropy) {
  const N = 256;
  let seed = 9176;
  const rnd = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return seed / 4294967296;
  };
  const cells = (n) => {
    const p = new Float32Array(n * n * 2);
    for (let i = 0; i < p.length; i += 1) {
      p[i] = rnd();
    }
    return (u, v) => {
      const x = u * n;
      const y = v * n;
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      let a = 9;
      let b = 9;
      for (let j = -1; j <= 1; j += 1) {
        for (let i = -1; i <= 1; i += 1) {
          const cx = ((ix + i) % n + n) % n;
          const cy = ((iy + j) % n + n) % n;
          const o = (cy * n + cx) * 2;
          const d = Math.hypot(ix + i + p[o] - x, iy + j + p[o + 1] - y);
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) {
            b = d;
          }
        }
      }
      return [a, b - a];
    };
  };
  const soft = (n) => {
    const p = new Float32Array(n * n);
    for (let i = 0; i < p.length; i += 1) {
      p[i] = rnd();
    }
    const at = (x, y) => p[((y % n + n) % n) * n + ((x % n + n) % n)];
    return (u, v) => {
      const x = u * n;
      const y = v * n;
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      let a = x - ix;
      let b = y - iy;
      a = a * a * (3 - 2 * a);
      b = b * b * (3 - 2 * b);
      return (at(ix, iy) * (1 - a) + at(ix + 1, iy) * a) * (1 - b) + (at(ix, iy + 1) * (1 - a) + at(ix + 1, iy + 1) * a) * b;
    };
  };
  const web = cells(7);
  const web2 = cells(17);
  const dots = cells(13);
  const s1 = soft(4);
  const s2 = soft(9);
  const s3 = soft(21);
  const s4 = soft(47);
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j += 1) {
    for (let i = 0; i < N; i += 1) {
      const u = i / N;
      const v = j / N;
      const wu = u + 0.05 * (s2(u, v) - 0.5) + 0.016 * (s3(u, v) - 0.5);
      const wv = v + 0.05 * (s2(v, u) - 0.5) + 0.016 * (s3(v, u) - 0.5);
      const w1 = 1 - Math.min(1, web(wu, wv)[1] * 1.7);
      const w2 = 1 - Math.min(1, web2(wu, wv)[1] * 1.8);
      const cloud = s1(u, v) * 0.5 + s2(u, v) * 0.3 + s3(u, v) * 0.2;
      const o = (j * N + i) * 4;
      data[o] = Math.round(255 * Math.min(1, w1 * 0.7 + w2 * 0.42 * (0.4 + w1)));
      data[o + 1] = Math.round(255 * Math.max(0, Math.min(1, (cloud - 0.5) * 1.7 + 0.5)));
      data[o + 2] = Math.round(255 * (0.35 * s3(u, v) + 0.65 * s4(u, v)));
      data[o + 3] = Math.round(255 * (1 - Math.min(1, dots(wu, wv)[0] * 1.25)));
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/* The tables and the lines, as textures of plain numbers. */
function numbers(data, w, h) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

/*
 * THE SUM, for every shader that needs to know where the water is: the foam,
 * the spray and the wake as well as the sea itself. seaAt( j, tk, u, z ) is
 * wave.js's point(), with j the wave's place in the set and tk its own time.
 */
export const SEA_AT = `
uniform highp sampler2D uPitchT;
uniform highp sampler2D uCrumbT;
uniform highp sampler2D uLinesT;
uniform vec4 uSea;   /* speed, fall, half a wavelength, the sea's clock */
uniform vec4 uReef;  /* where a swell stands up, starts to go and is gone; which way it breaks */
uniform vec4 uBend;  /* the crest's bow and where from; where the peel starts, and ends */
struct Sea {
  vec3 p; vec3 n; vec2 t;
  float foam; float thin; float shade; float ph; float h; float pit; float at; float run;
};
float seaBow( float z ) {
  float v = ( z - uBend.y ) / 100.0;
  return uBend.x * v * v / ( 1.0 + 0.12 * v * v );
}
float seaBowSlope( float z ) {
  float v = ( z - uBend.y ) / 100.0;
  float q = 1.0 + 0.12 * v * v;
  return 2.0 * uBend.x * v / ( q * q ) / 100.0;
}
float seaGrown( float x ) {
  float a = clamp( ( x - uReef.x + 210.0 ) / 250.0, 0.0, 1.0 );
  float b = clamp( ( x - uReef.y ) / ( uReef.z - uReef.y ), 0.0, 1.0 );
  float c = clamp( ( x - uReef.x + 530.0 ) / 260.0, 0.0, 1.0 );
  return ( 0.42 * c * c * ( 3.0 - 2.0 * c ) + 0.58 * a * a * ( 3.0 - 2.0 * a ) ) * ( 1.0 - 0.94 * b * b * ( 3.0 - 2.0 * b ) );
}
vec4 seaLine( float j, float z ) {
  float g = clamp( ( z + ${f(Z_LINE)} ) / 4.0, 0.0, ${f(LINE_N - 1.001)} );
  int i = int( g );
  return mix( texelFetch( uLinesT, ivec2( i, int( j ) ), 0 ), texelFetch( uLinesT, ivec2( i + 1, int( j ) ), 0 ), g - float( i ) );
}
float seaRow( float ph ) {
  if ( ph < ${f(PH1)} ) return max( 0.0, ( ph - ${f(PH0)} ) * 4.0 );
  if ( ph < ${f(PH2)} ) return ${f(R1)} + ( ph - ${f(PH1)} ) * 16.0;
  return min( ${f(ROWS - 1)}, ${f(R2)} + ( ph - ${f(PH2)} ) * 2.0 );
}
/* z is down the line, whichever way that is; what comes back is the world's */
Sea seaWith( vec4 L, float tk, float u, float z, float reach ) {
  Sea s;
  float xc = uReef.x + uSea.x * tk - seaBow( z );
  s.ph = ( tk - L.x ) / uSea.y;
  float big = seaGrown( xc );
  s.h = L.y * big;
  s.pit = L.z;
  int i = int( min( u, ${f(COLS - 2)} ) );
  float fu = u - float( i );
  float r = seaRow( s.ph );
  int r0 = int( min( r, ${f(ROWS - 2)} ) );
  float g = r - float( r0 );
  ivec2 c = ivec2( i * 2, r0 );
  vec4 a0 = mix( texelFetch( uCrumbT, c, 0 ), texelFetch( uPitchT, c, 0 ), s.pit );
  vec4 a1 = mix( texelFetch( uCrumbT, c + ivec2( 0, 1 ), 0 ), texelFetch( uPitchT, c + ivec2( 0, 1 ), 0 ), s.pit );
  c.x += 1;
  vec4 b0 = mix( texelFetch( uCrumbT, c, 0 ), texelFetch( uPitchT, c, 0 ), s.pit );
  vec4 b1 = mix( texelFetch( uCrumbT, c + ivec2( 0, 1 ), 0 ), texelFetch( uPitchT, c + ivec2( 0, 1 ), 0 ), s.pit );
  if ( fu > 0.0 ) {
    c.x += 1;
    a0 = mix( a0, mix( texelFetch( uCrumbT, c, 0 ), texelFetch( uPitchT, c, 0 ), s.pit ), fu );
    a1 = mix( a1, mix( texelFetch( uCrumbT, c + ivec2( 0, 1 ), 0 ), texelFetch( uPitchT, c + ivec2( 0, 1 ), 0 ), s.pit ), fu );
    c.x += 1;
    b0 = mix( b0, mix( texelFetch( uCrumbT, c, 0 ), texelFetch( uPitchT, c, 0 ), s.pit ), fu );
    b1 = mix( b1, mix( texelFetch( uCrumbT, c + ivec2( 0, 1 ), 0 ), texelFetch( uPitchT, c + ivec2( 0, 1 ), 0 ), s.pit ), fu );
  }
  vec4 a = mix( a0, a1, g );
  vec4 b = mix( b0, b1, g );
  float ea = abs( reach );
  s.p = vec3( xc + a.x * s.h * ( 1.0 - ea ) + reach * uSea.z, a.y * s.h, z * uReef.w );
  s.t = normalize( b.xy );
  float per = s.ph <= ${f(PH0)} || s.ph >= ${f(PH3)} ? 0.0 : ( s.ph < ${f(PH1)} ? 4.0 : ( s.ph < ${f(PH2)} ? 16.0 : 2.0 ) ) * ( -L.w / uSea.y );
  float zx = ( a1.x - a0.x ) * per * s.h * ( 1.0 - ea ) - seaBowSlope( z );
  float zy = ( a1.y - a0.y ) * per * s.h;
  s.n = normalize( vec3( s.t.y, -s.t.x, ( s.t.x * zy - s.t.y * zx ) * uReef.w ) );
  /* a slice has its shape however low it is: one that has yet to stand up, or
   * has run out, was still painted as a wall, a thread of dark and light a hand
   * high right across the sea */
  float full = smoothstep( 0.07, 0.36, big );
  s.n = normalize( mix( vec3( 0.0, 1.0, 0.0 ), s.n, 0.12 + 0.88 * full ) );
  /* and its white water breaks up as it runs out, or it goes in to the land as
   * one ruled ribbon */
  s.foam = a.z * smoothstep( 0.06, 0.42, big );
  s.thin = a.w * full;
  s.shade = b.w * full;
  s.at = u;
  /* where this water was before the wave came, along the wave's way */
  s.run = s.p.x + ( b.z + ${f(FRONT)} - a.x ) * s.h * ( 1.0 - ea );
  return s;
}
Sea seaAt( float j, float tk, float u, float z ) {
  return seaWith( seaLine( j, z ), tk, u, z, 0.0 );
}
`;

/* The haze, light.js's own sum, so the water is in the air the land is in. */
export const SEA_AIR = `
uniform vec3 uSun;
uniform vec3 uFogC;
uniform vec3 uSunAir;
uniform vec4 uAir;
vec3 seaAir( vec3 col, vec3 at ) {
  vec3 to = at - cameraPosition;
  float d = length( to );
  float g = clamp( dot( to / d, uSun ), 0.0, 1.0 );
  g = g * g * ( 0.35 + 0.6 * g );
  float a = clamp( smoothstep( uAir.x, uAir.y, d ) * 0.94 + uAir.z * smoothstep( 40.0, 420.0, d ) * ( 0.4 + g ), 0.0, uAir.w );
  return mix( col, mix( uFogC, uSunAir, g ), a );
}
`;

/* `end` is how far down the line the cloth goes: Z_LINE, where a wave's own
 * numbers stop, or further, and past there it sinks until it is the flat sea. */
const VERT = (end, extra) => `
attribute vec4 aWave;   /* its place in the set, its time, its peel, which half */
varying vec3 vW;
varying vec3 vN;
varying vec4 vF;        /* foam, light through, shade, height */
varying vec4 vU;        /* run, z, phase, column */
uniform sampler2D uPat;
${SEA_AT}
void main() {
  /* a point of the cloth is a column, a row and how far out of the slice it is
   * pulled; it is no place until the sum is done */
  float aCol = position.x;
  float aReach = position.z;
  /* the rows stand close round the peel and spread out down the line */
  float s = ( position.y + aWave.w ) * uReef.w;
  float c = clamp( aWave.z, uBend.z - 10.0, uBend.w + 25.0 );
  ${extra ? 'float past = max( 0.0, abs( s ) - 1.0 );\n  s = clamp( s, -1.0, 1.0 );' : ''}
  float z = c + 46.0 * s + ( s < 0.0 ? -( ${f(Z_LINE)} + c - 46.0 ) : ${f(Z_LINE)} - c - 46.0 ) * s * s * abs( s );
  Sea q = seaWith( seaLine( aWave.x, z ), aWave.y, aCol, z, aReach );
  ${extra ? `/* THE END OF A WAVE, with no rock to hide it: carried on past where its
   * numbers stop, bowed as it was going, and let down into the flat sea */
  if ( past > 0.0 ) {
    float zz = sign( z ) * ( ${f(Z_LINE)} + past * ${f(Math.round((end - Z_LINE) / extra))} );
    float ebb = 1.0 - smoothstep( ${f(Z_LINE)}, ${f(end)}, abs( zz ) );
    q.p.x += seaBow( z ) - seaBow( zz );
    q.run += seaBow( z ) - seaBow( zz );
    q.p.z = zz * uReef.w;
    q.p.y = q.p.y * ebb - 0.12 * ( 1.0 - ebb );
    q.n = normalize( mix( vec3( 0.0, 1.0, 0.0 ), q.n, ebb ) );
    q.thin *= ebb;
    q.shade *= ebb;
  }` : ''}
  /* foam goes out before the cloth does, behind the wave and off both ends:
   * a quad overhead saw it stop along a ruled line */
  q.foam *= ( 1.0 - smoothstep( 0.05, 0.85, -aReach ) ) * ( 1.0 - smoothstep( ${f(Z_LINE - 170)}, ${f(Z_LINE - 20)}, abs( z ) ) );
  /* white water stands up off the water: lumps, boiling */
  float heap = smoothstep( 0.55, 1.0, q.foam ) * step( aCol, 90.0 ) * mix( 1.0, smoothstep( 1.05, 1.7, q.ph ), q.pit );
  if ( heap > 0.0 ) {
    float l1 = textureLod( uPat, vec2( q.run * 0.021 + uSea.w * 0.01, z * 0.024 ), 1.0 ).a;
    float l2 = textureLod( uPat, vec2( q.run * 0.055, z * 0.06 - uSea.w * 0.02 ), 1.0 ).a;
    q.p += q.n * heap * ( l1 * 1.5 + l2 * 0.6 - 0.5 ) * min( 1.0, q.h * 0.12 );
  }
  /* each cloth is tucked under the next: their rows are not in step, and the
   * sky came through between them a dot at a time */
  float hem = step( 0.99, abs( aReach ) );
  q.p.x += hem * sign( aReach ) * 1.6;
  q.run += hem * sign( aReach ) * 1.6;
  q.p.y -= hem * 0.3;
  vW = q.p;
  vN = q.n;
  vF = vec4( q.foam, q.thin, q.shade, q.h > 0.5 ? q.p.y / q.h : 0.0 );
  vU = vec4( q.run, q.p.z, q.ph, aCol );
  gl_Position = projectionMatrix * viewMatrix * vec4( q.p, 1.0 );
}
`;

const FAR_VERT = `
varying vec3 vW;
varying vec3 vN;
varying vec4 vF;
varying vec4 vU;
${LONG_LENS}
void main() {
  vec3 p = position;
  /* a wheel of it that goes with the lens, squeezed as the land past it
   * is (./coast.js). What a pixel is told is a place on its line of sight,
   * and it finds the water on that line itself */
  p.xz += cameraPosition.xz;
  vW = p;
  float d = distance( p, cameraPosition );
  if ( d > ${f(WARP)} ) vW = cameraPosition + ( p - cameraPosition ) * ( ( ${f(WARP)} + ${f(ROOM)} * ( 1.0 - ${f(WARP)} / d ) ) / d );
  vN = vec3( 0.0, 1.0, 0.0 );
  vF = vec4( 0.0 );
  vU = vec4( p.x, p.z, -9.0, 0.0 );
  gl_Position = longLens( p );
}
`;

/*
 * WHAT IS UNDER IT, where a coast says how deep it is: the water pales over a
 * shoal in steps, coral and sand show through the last of it, and it goes
 * white along the shore and on the edge of a reef.
 */
const BED_HEAD = `
uniform sampler2D uBed;
uniform vec4 uBedAt;    /* where it starts, one over its size, how deep the dye goes */
uniform vec4 uSurge;    /* how deep the shore's foam goes, the reef's edge, its foam, and nothing */
uniform vec3 uShoal, uShoalLit, uCoral, uFloor;
/* past its edge the bottom is deep, and it goes down to that over a long way and
 * by no line: a sixth of the map, less or more by the slow pattern */
float seaDeep( vec2 at, float slow ) {
  vec2 q = ( at - uBedAt.xy ) * uBedAt.z;
  vec2 e = abs( q - 0.5 );
  float d = texture2D( uBed, q ).r;
  return mix( d * d * 40.0, 40.0, smoothstep( 0.34, 0.5, max( e.x, e.y ) + 0.14 * ( slow - 0.4 ) ) );
}
`;
const BED_COLOUR = `
  float deep = seaDeep( W.xz, wide.g );
  float clear = exp( -deep * uBedAt.w ) * ( 1.0 - 0.9 * smoothstep( -0.04, 0.3, hi + 0.12 * ( a.g - 0.5 ) ) ) + ( b.b - 0.5 ) * 0.07 + ( wide.g - 0.5 ) * 0.1;
  col = mix( col, uShoal, 0.62 * cut( 0.1, clear ) );
  col = mix( col, mix( uShoal, uShoalLit, 0.5 ), 0.8 * cut( 0.26, clear ) );
  col = mix( col, uShoalLit, 0.8 * cut( 0.46, clear ) );
  float coral = cut( 0.54, a.g * 0.4 + wide.g * 0.35 + wide.b * 0.25 );
  col = mix( col, mix( uFloor, uCoral, coral ), 0.5 * cut( 0.56, clear ) );
  /* light run together on the bottom by the waves over it */
  col *= 1.0 + 0.3 * cut( 0.62, a.r ) * cut( 0.4, clear ) * near;
`;
const BED_FOAM = `
  float tide = sin( uTime * 0.55 + wide.g * 14.0 + W.x * 0.02 ) * 0.5 + 0.5;
  want = max( want, ( 1.0 - smoothstep( 0.1, uSurge.x, deep - 0.3 * uSurge.x * tide ) ) * 0.95 );
  float reefEdge = smoothstep( uSurge.y * 0.6, uSurge.y, deep ) * ( 1.0 - smoothstep( uSurge.y * 1.3, uSurge.y * 3.2, deep ) );
  want = max( want, reefEdge * uSurge.z * ( 0.4 + 0.6 * smoothstep( 0.3, 0.8, sin( uTime * 0.4 - W.z * 0.03 + wide.a * 5.0 ) * 0.5 + 0.5 ) ) );
`;

const frag = (tier, far, bed = false, sharp = 1) => `
precision highp float;
varying vec3 vW;
varying vec3 vN;
varying vec4 vF;
varying vec4 vU;
uniform sampler2D uPat;
uniform vec3 uDeep, uNavy, uBlue, uTeal, uGreen, uGlow, uFoam, uFoamShade, uLine;
uniform vec3 uSkyLow, uSkyHigh, uSunC;
uniform float uTime;
${far ? 'uniform vec4 uHole, uReef, uBend;' : ''}
${bed ? BED_HEAD : ''}
#define BLOBS 4
uniform vec4 uBlob[ BLOBS ];
${SEA_AIR}
float cut( float at, float v ) {
  float w = clamp( fwidth( v ) * 0.8, 0.0015, 0.2 );
  return smoothstep( at - w, at + w, v );
}
float step2( float at, float v, float w ) {
  w = clamp( w * 0.8, 0.0015, 0.2 );
  return smoothstep( at - w, at + w, v );
}
/* How far down the pattern's sizes to read, for a read inside a branch, where
 * the card cannot work it out: its own sum, and half a step finer the long way
 * where the plain reads are ${sharp} deep. */
float lodOf( vec2 x, vec2 y ) {
  float a = dot( x, x );
  float b = dot( y, y );
  return 0.5 * log2( max( 1e-12, ${sharp > 1 ? 'max( min( a, b ), 0.25 * max( a, b ) )' : 'max( a, b )'} ) ) + 8.0;
}
void main() {
  ${far ? `vec3 to = vW - cameraPosition;
  to *= cameraPosition.y / max( 1e-4, -to.y );
  vec3 W = cameraPosition + to;` : `vec3 W = vW;
  vec3 to = W - cameraPosition;`}
  ${far ? `/* where the waves' own cloth lies, which is bowed as they are */
  float bw = ( W.z * uReef.w - uBend.y ) / 100.0;
  float hx = W.x + uBend.x * bw * bw / ( 1.0 + 0.12 * bw * bw );
  if ( hx > uHole.x && hx < uHole.y && abs( W.z ) < uHole.z ) discard;` : ''}
  float dist = length( to );
  vec3 dir = to / dist;
  vec3 n = normalize( vN );
  float foam = vF.x;
  float thin = vF.y;
  float shade = vF.z;
  float hi = vF.w;
  ${bed && !far ? `/* a swell a long way out is a thread a pixel wide, and a dark one breaks
   * up into dots: it settles into the sea it is coming over */
  float off = smoothstep( 260.0, 900.0, dist );
  n = normalize( mix( n, vec3( 0.0, 1.0, 0.0 ), 0.94 * off ) );
  shade *= 1.0 - off;
  thin *= 1.0 - off;
  hi *= 1.0 - off;` : ''}
  /* the water's own cloth: along the way it runs, and across it */
  vec2 q = ${far ? 'W.xz' : 'vec2( vU.x, vU.y )'};
  vec4 a = texture2D( uPat, q * vec2( 0.021, 0.034 ) );
  ${tier === 'low' ? 'vec4 b = a.wzyx;' : `/* the small pattern, and one long and thin, because everything close to the
   * lens is being pulled: the flecks of foam, the glitter and the brush marks
   * on the face. They are read by the lens only. Most of a picture of the sea
   * is further off than that, and its water has two reads to do and not four. */
  vec2 qb = q.yx * vec2( 0.13, 0.055 ) + a.gb * 0.06;
  vec2 qc = q * vec2( 0.07, 0.5 ) + vec2( uTime * 0.02, 0.0 );
  float lb = lodOf( dFdx( qb ), dFdy( qb ) );
  float lc = lodOf( dFdx( qc ), dFdy( qc ) );`}
  float near = 1.0 - smoothstep( 60.0, 420.0, dist );
  /* far off the small pattern would be seen to repeat, and a great slow one
   * takes over */
  vec2 qw = q * vec2( 0.0041, 0.0027 ) + 0.3;
  vec4 wide = ${sharp > 1 ? 'textureLod( uPat, qw, lodOf( dFdx( qw ), dFdy( qw ) ) )' : 'texture2D( uPat, qw )'};
  a = mix( wide, a, 0.25 + 0.75 * near );
  ${tier === 'low' ? '' : `float hand = 1.0 - smoothstep( 35.0, 170.0, dist );
  vec4 b = a.wzyx;
  vec4 c = a.zwxy;
  if ( hand > 0.0 ) {
    b = mix( b, textureLod( uPat, qb, lb ), hand );
    c = mix( c, textureLod( uPat, qc, lc ), hand );
  }`}
  float chop = ( a.g - 0.5 ) * 0.6 + ( b.g - 0.5 ) * 0.4 * ( 0.3 + 0.7 * near );
  vec3 nn = normalize( n + vec3( b.g - 0.5, 0.0, a.g - 0.5 ) * ( 0.1 + 0.26 * near ) * ( 1.0 - 0.5 * hi ) );

  /* LIGHT THROUGH THE WAVE: a sheet between the lens and the sun is lit,
   * and is the more lit the nearer the lens looks at the sun */
  float toSun = dot( dir, uSun );
  float through = thin * ( 0.42 + 0.58 * smoothstep( -0.35, 0.85, toSun ) );
  float lit = max( 0.0, dot( n, uSun ) );
  /* in a barrel the wall has the light of its own roof on it, broken up as it
   * is by moving water: the pattern counts for more there, or half the
   * picture is one flat dark */
  float t = 0.17 + 0.2 * clamp( hi, 0.0, 1.0 ) + 0.62 * through + 0.12 * lit + chop * ( 0.16 + 0.55 * shade ) - 0.19 * shade * ( 1.0 - thin );
  /* the steps, cut by hand: each edge is the pattern's */
  /* how wide an edge is, measured once for all nine and not nine times */
  float ew = fwidth( t );
  float eb = fwidth( b.b );
  float bb = b.b - 0.5;
  vec3 col = mix( uDeep, uNavy, step2( 0.09, t, ew ) );
  col = mix( col, mix( uNavy, uBlue, 0.55 ), step2( 0.2, t + bb * 0.03, ew + 0.03 * eb ) );
  col = mix( col, uBlue, step2( 0.29, t + bb * 0.05, ew + 0.05 * eb ) );
  col = mix( col, mix( uBlue, uTeal, 0.6 ), step2( 0.38, t + bb * 0.06, ew + 0.06 * eb ) );
  col = mix( col, uTeal, step2( 0.47, t + bb * 0.07, ew + 0.07 * eb ) );
  col = mix( col, mix( uTeal, uGreen, 0.65 ), step2( 0.57, t + bb * 0.08, ew + 0.08 * eb ) );
  col = mix( col, uGreen, step2( 0.67, t, ew ) );
  col = mix( col, mix( uGreen, uGlow, 0.7 ), step2( 0.78, t, ew ) );
  col = mix( col, uGlow, step2( 0.89, t, ew ) );
  ${bed ? BED_COLOUR : ''}
  /* glow runs over the paper's white where the sun is right behind it */
  col *= 1.0 + 0.7 * through * smoothstep( 0.5, 0.98, toSun );

  /* the strokes: long pale brush marks the water is drawn up the face by */
  ${far ? '' : `float face = smoothstep( 0.02, 0.2, hi ) * ( 1.0 - step( ${f(C_TIP)}, vU.w ) );
  /* bent by the slow pattern, or the same stroke comes round every few metres */
  vec2 pq = vec2( q.x * 0.016 + wide.b, q.y * 0.083 + wide.g * 1.7 + a.b * 0.12 );
  float pl = lodOf( dFdx( pq ), dFdy( pq ) );
  vec4 pull = vec4( 0.5 );
  if ( face > 0.0 ) pull = textureLod( uPat, pq, pl );
  ${tier === 'low' ? '' : `float stroke = cut( 0.63, pull.g + 0.05 * ( b.b - 0.5 ) + 0.3 * ( wide.a - 0.45 ) );
  col = mix( col, mix( uTeal, uGreen, clamp( t * 1.3, 0.0, 1.0 ) ), stroke * face * 0.42 * ( 1.0 - 0.85 * shade ) );`}
  /* and the brush itself, seen close: a step lighter where the water is dark
   * and a step darker where the sun is in it. It goes by fast beside a
   * surfer, which is most of what says how fast they are going. */
  float brush = cut( ${tier === 'low' ? '0.62, pull.r' : '0.56, mix( b.r, c.r, 0.6 * hand )'} + 0.8 * ( pull.g - 0.55 ) ) * face * near * ( 1.0 - 0.45 * shade );
  float sunny = smoothstep( 0.45, 0.8, t );
  col = mix( col, mix( col * 1.25 + vec3( 0.0, 0.03, 0.05 ), mix( uTeal, uGreen, 0.55 ), sunny ), brush * ( 0.4 + 0.2 * sunny ) );`}

  /* THE SKY IN IT, in two flat steps, by how flat the lens lies to it */
  float graze = 1.0 - max( 0.0, dot( nn, -dir ) );
  float fres = graze * graze * graze * graze;
  vec3 r = reflect( dir, nn );
  vec3 sky = mix( uSkyLow, uSkyHigh, smoothstep( 0.02, 0.5, r.y ) );
  float sun = max( 0.0, dot( normalize( vec3( r.x, abs( r.y ), r.z ) ), uSun ) );
  sky = mix( sky, uSunC, 0.5 * smoothstep( 0.8, 0.99, sun ) );
  float mirror = ( 0.34 * cut( 0.2, fres + chop * 0.25 ) + 0.34 * cut( 0.52, fres + chop * 0.3 ) + 0.2 * fres ) * ( 1.0 - 0.7 * thin ) * ( 1.0 - 0.7 * shade );
  col = mix( col, sky, mirror );
  /* the sun's road: hard little leaves of gold */
  float spark = sun * sun;
  spark *= spark;
  spark *= spark;
  /* far off a pattern is its own mean, and the leaves' own has a mean that lets
   * the whole sun through, a yellow plate on the sea: there it is another two */
  float leaf = ${tier === 'low' ? 'mix( 0.5 * ( a.r + a.g ), a.b, near )' : '0.5 * ( c.b + b.b )'};
  col = mix( col, uSunC * 1.35, cut( 0.9, spark * 0.62 + leaf * 0.75 ) * ( 1.0 - 0.8 * shade ) * ( 1.0 - 0.6 * hi ) );

  /* FOAM: a web that fills in as there is more of it, then paper */
  ${tier === 'low' ? 'float web = a.r * 0.65 + a.w * 0.35;' : 'float web = a.r * 0.42 + b.r * 0.36 + c.r * 0.22;'}
  /* and where it is going out it goes by great ragged patches */
  float want = clamp( foam + ( wide.a + wide.g - 0.95 ) * 3.4 * foam * ( 1.0 - foam ), 0.0, 1.0 );
  /* caps, here and there on open water: in drifts, by the slow pattern, or from
   * the air they stand in rows, one to each time the small one comes round */
  want = max( want, smoothstep( 0.66, 0.9, a.g ) * 0.4 * smoothstep( 0.32, 0.6, wide.g ) * ( 1.0 - hi ) );
  ${bed ? BED_FOAM : ''}
  float fm = web + want * 1.22 - 1.0;
  float edge = cut( 0.0, fm + 0.075 );
  float white = cut( 0.0, fm );
  float solid = smoothstep( 0.55, 0.95, foam );
  col = mix( col, mix( uLine, col, 0.45 ), ( edge - white ) * 0.75 * smoothstep( 0.02, 0.2, want ) );
  /* THE PAPER IS HEAPED. Round lumps on round lumps, each with a lit side
   * and a shaded one toward the lens, the way a print draws surf and a
   * comic draws smoke, and a line where one stands in front of another. */
  vec2 fq = q * vec2( 0.021, 0.024 ) + vec2( uTime * 0.01, 0.0 );
  vec2 tw = vec2( uSun.x, uSun.z ) * 0.011;
  float fl = lodOf( dFdx( fq ), dFdy( fq ) );
  float l0 = 0.42;
  float bump = 0.0;
  ${tier === 'low' ? '' : 'float l1 = 0.42;'}
  if ( edge > 0.0 ) {
    l0 = textureLod( uPat, fq, fl ).a;
    bump = l0 - textureLod( uPat, fq + tw, fl ).a;
    ${tier === 'low' ? '' : `vec2 gq = q * vec2( 0.055, 0.06 ) - vec2( 0.0, uTime * 0.02 );
    l1 = textureLod( uPat, gq, fl + 1.36 ).a;
    bump += 0.55 * ( l1 - textureLod( uPat, gq + tw * 1.6, fl + 1.36 ).a );`}
  }
  ${tier === 'low' ? 'float l1 = l0;' : ''}
  float up = 0.5 + 0.5 * n.y;
  float tone = 0.4 + 1.7 * bump * ( 0.3 + 0.7 * solid ) + 0.24 * ( up - 0.55 ) + 0.2 * lit + 0.3 * through - 0.3 * shade + 0.5 * ( l0 - 0.42 ) * solid;
  vec3 paper = mix( uFoamShade * vec3( 0.66, 0.76, 0.95 ), uFoamShade, cut( 0.3, tone ) );
  paper = mix( paper, uFoam, cut( 0.52, tone ) );
  paper *= mix( vec3( 1.0 ), uSunC * 1.12, 0.3 * lit + 0.25 * cut( 0.86, tone ) );
  float crack = ( 1.0 - cut( 0.2, l0 * 0.75 + l1 * 0.25 ) ) * solid * near;
  paper = mix( paper, uFoamShade * vec3( 0.42, 0.55, 0.85 ), crack * 0.75 );
  col = mix( col, paper, white );

  /* under a board: a soft dark, and it is what puts a surfer on the water */
  if ( dist < 220.0 ) for ( int i = 0; i < BLOBS; i ++ ) {
    if ( uBlob[ i ].w > 0.0 ) {
      float d = length( ( W - uBlob[ i ].xyz ) * vec3( 1.0, 0.8, 1.0 ) ) / uBlob[ i ].w;
      col *= 1.0 - 0.34 * ( 1.0 - smoothstep( 0.6, 1.0, d ) );
    }
  }
  /* the pen leaves the water alone: white water is a heap whose lines are
   * its own shading, a crest seen along itself came out as three edges, and
   * the paper's own steps are drawn harder than any line */
  gl_FragColor = vec4( seaAir( col, W ), ${GRASS_CODE.toFixed(2)} );
}
`;

/* The sea as a wheel round the lens, out to where the eye loses it: rings
 * close together where the squeeze is and far apart past it. */
function wheel() {
  const rings = [0, 300, 700, 1000, 1200, 1400, 1700, 2100, 2700, 3600, 5200, 8000, 14000, 30000];
  const n = 48;
  /* the hub is off to one side: straight under a level lens it is on the plane
   * of the lens itself, and a whole slice of the sea went with it */
  const pos = [0.37, 0, 0.21];
  const idx = [];
  for (let k = 1; k < rings.length; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      pos.push(Math.cos(a) * rings[k], 0, Math.sin(a) * rings[k]);
      const b = 1 + (k - 1) * n + i;
      const c = 1 + (k - 1) * n + ((i + 1) % n);
      if (k === 1) {
        idx.push(0, c, b);
      } else {
        idx.push(b - n, c - n, b, c - n, c, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/*
 * `sky` is { sun (unit, to it), sunColor, low, high, fog, air, near, far,
 * mist }, `ink` a place's own of INK, `bed` what is under it: { x0, z0, size, n,
 * d (depths, packed as ./real/ has them), dye, surge, edge, foam, shoal,
 * shoalLit, coral, floor }, `end` how far either way down the line a wave is
 * carried before it is let down into the sea (nothing, and it stops at Z_LINE).
 * `bed.raw` is the depths as they are, a byte each, for a place that works its
 * own out.
 * Returns { group, uniforms, frame(t), cull(frustum, camera),
 * blob(i, x, y, z, r), dispose }.
 */
export function buildSea(brk, sky, {
  low = false, anisotropy = 2, ink = null, bed = null, end = Z_LINE,
} = {}) {
  const tier = low ? 'low' : 'high';
  const col2 = (hex) => ({ value: new THREE.Color(hex) });
  /* two texels a point: x y foam thin, tx ty label shade */
  const table = (t) => {
    const n = t.length / STRIDE;
    const d = new Float32Array(n * 8);
    d.set(t);
    return numbers(d, COLS * 2, ROWS);
  };
  const uniforms = {
    uPitchT: { value: table(brk.tables.pitch) },
    uCrumbT: { value: table(brk.tables.crumble) },
    uLinesT: { value: numbers(brk.lines, LINE_N, brk.set.length) },
    uSea: { value: new THREE.Vector4(brk.speed, brk.fall, brk.wavelength / 2, 0) },
    uReef: { value: new THREE.Vector4(brk.xIn, brk.spot.xDie, brk.spot.xEnd, brk.dir) },
    uBend: { value: new THREE.Vector4(brk.spot.bow[0], brk.spot.bow[1], brk.zIn, brk.zOut) },
    uPat: { value: patternTexture(anisotropy) },
    uTime: { value: 0 },
    uSun: { value: sky.sun.clone() },
    uSunC: col2(sky.sunColor),
    uSkyLow: col2(sky.low),
    uSkyHigh: col2(sky.high),
    uFogC: col2(sky.fog),
    uSunAir: col2(sky.air),
    uAir: { value: new THREE.Vector4(sky.near, sky.far, sky.mist, 0.96) },
    uBlob: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    uHole: { value: new THREE.Vector4() },
  };
  for (const [k, hex] of Object.entries({ ...INK, ...ink })) {
    uniforms[`u${k[0].toUpperCase()}${k.slice(1)}`] = col2(hex);
  }
  if (bed) {
    const depth = new THREE.DataTexture(bed.raw || Uint8Array.from(sheet(bed.d, bed.n, bed.n, 1)), bed.n, bed.n, THREE.RedFormat);
    depth.magFilter = THREE.LinearFilter;
    depth.minFilter = THREE.LinearFilter;
    depth.needsUpdate = true;
    uniforms.uBed = { value: depth };
    uniforms.uBedAt = { value: new THREE.Vector4(bed.x0, bed.z0, 1 / bed.size, bed.dye || 0.16) };
    uniforms.uSurge = { value: new THREE.Vector4(bed.surge || 1.2, bed.edge || 2, bed.foam || 0, 0) };
    uniforms.uShoal = col2(bed.shoal || 0x1f8fb0);
    uniforms.uShoalLit = col2(bed.shoalLit || 0x5fd0c8);
    uniforms.uCoral = col2(bed.coral || 0x3f8a7c);
    uniforms.uFloor = col2(bed.floor || 0xcfe6b8);
  }

  /* HALF A WAVE'S CLOTH, columns by rows, laid by the shader. The other half is
   * the same rows, begun from the far end, so both are wound the one way. It is
   * indexed in strips a few columns wide: a card keeps the last few points it
   * worked out, and each of these is sixteen reads of a table. */
  const past = end > Z_LINE ? 0.12 : 0;
  const cloth = (every, nz) => {
    const cols = [];
    for (let i = 0; i < COLS; i += 1) {
      if (i % every === 0 || i === C_TIP || i === C_CREST) {
        cols.push(i);
      }
    }
    const rows = Math.round(nz * (1 + past));
    const pos = new Float32Array(cols.length * (rows + 1) * 3);
    let o = 0;
    for (let j = 0; j <= rows; j += 1) {
      for (const i of cols) {
        pos[o] = i;
        pos[o + 1] = j / nz;
        pos[o + 2] = brk.reach[i];
        o += 3;
      }
    }
    const idx = new Uint16Array(rows * (cols.length - 1) * 6);
    o = 0;
    for (let from = 0; from < cols.length - 1; from += 8) {
      const to = Math.min(cols.length - 1, from + 8);
      for (let j = 0; j < rows; j += 1) {
        for (let i = from; i < to; i += 1) {
          const a = j * cols.length + i;
          const b = a + cols.length;
          idx[o] = a;
          idx[o + 1] = a + 1;
          idx[o + 2] = b;
          idx[o + 3] = a + 1;
          idx[o + 4] = b + 1;
          idx[o + 5] = b;
          o += 6;
        }
      }
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const at = new THREE.InstancedBufferAttribute(new Float32Array(LIVE * 2 * 4), 4);
    at.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aWave', at);
    geo.instanceCount = 0;
    return {
      geo, at, n: 0, triangles: idx.length / 3, far: -rows / nz,
    };
  };
  const sharp = anisotropy > 1 ? 2 : 1;
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT(end, past), fragmentShader: frag(tier, false, Boolean(bed), sharp) });
  const near = low ? cloth(2, 50) : cloth(1, 100);
  const off = low ? cloth(3, 25) : cloth(2, 50);
  const [mesh, mesh2] = [near, off].map((c, i) => {
    const m = new THREE.Mesh(c.geo, mat);
    m.name = i ? 'waves far' : 'waves';
    m.frustumCulled = false;
    /* after the land, which hides a good part of it: water nobody sees is then
     * thrown away by its depth and not by being painted over */
    m.renderOrder = 2;
    return m;
  });

  /* THE SEA BEYOND: a ring of flat water to the horizon */
  const ring = wheel();
  /* over a lagoon the two meet under a quad's nose, so they are the one paint */
  const farMat = new THREE.ShaderMaterial({ uniforms, vertexShader: FAR_VERT, fragmentShader: frag(bed ? tier : 'low', true, Boolean(bed), sharp) });
  const sea = new THREE.Mesh(ring, farMat);
  sea.name = 'far sea';
  sea.frustumCulled = false;
  sea.renderOrder = 2;

  const group = new THREE.Group();
  group.name = 'sea';
  group.add(mesh, mesh2, sea);
  const live = { first: 0, t: 0 };
  const all = Array.from({ length: LIVE }, () => ({
    k: NaN, j: 0, tk: 0, peel: 0, x: 0, d: 0, off: false, lo: true, hi: true,
  }));
  const order = [...all];
  /*
   * WHICH OF THEM ARE SENT, asked as the picture is drawn and of the lens it is
   * drawn through. Half a wave is a box: from its peel to its end, and as wide
   * as the water it owns. With no lens to ask, all of them.
   */
  const box = new THREE.Box3();
  const bowAt = (z) => {
    const v = (z - brk.spot.bow[1]) / 100;
    return (brk.spot.bow[0] * v * v) / (1 + 0.12 * v * v);
  };
  const tall = brk.size.h * 1.5 + 4;
  const [gone, back] = low ? COARSE.low : COARSE.high;
  const put = (c, w, half) => {
    c.at.setXYZW(c.n, w.j, w.tk, w.peel, half ? 0 : c.far);
    c.n += 1;
  };
  function cull(frustum, eye) {
    near.n = 0;
    off.n = 0;
    for (const w of all) {
      const c = Math.max(brk.zIn - 10, Math.min(brk.zOut + 25, w.peel));
      const see = [true, true];
      if (frustum) {
        let d = Infinity;
        for (let half = 0; half < 2; half += 1) {
          /* half nought is the one at the low end of the world's z */
          const up = half === (brk.dir > 0 ? 1 : 0);
          const [z0, z1] = up ? [c, end] : [-end, c];
          const b0 = bowAt(z0);
          const b1 = bowAt(z1);
          const mid = z0 < brk.spot.bow[1] && z1 > brk.spot.bow[1] ? 0 : b0;
          const lo = Math.min(b0, b1, mid);
          const hi = Math.max(b0, b1, mid);
          const wide = brk.wavelength / 2 + 3;
          box.min.set(w.x - wide - hi, -8, brk.dir > 0 ? z0 : -z1);
          box.max.set(w.x + wide - lo, tall, brk.dir > 0 ? z1 : -z0);
          see[half] = frustum.intersectsBox(box);
          d = Math.min(d, box.distanceToPoint(eye));
        }
        w.off = d > (w.off ? back : gone);
        w.d = d;
      } else {
        w.off = false;
        w.d = 0;
      }
      [w.lo, w.hi] = see;
    }
    /* the nearest first, so what stands behind it is hidden before it is
     * painted. They are in order but for the one or two the lens is among */
    for (let i = 1; i < order.length; i += 1) {
      for (let j = i; j > 0 && order[j].d < order[j - 1].d; j -= 1) {
        [order[j], order[j - 1]] = [order[j - 1], order[j]];
      }
    }
    for (const w of order) {
      if (w.lo) {
        put(w.off ? off : near, w, 0);
      }
      if (w.hi) {
        put(w.off ? off : near, w, 1);
      }
    }
    for (const [c, m] of [[near, mesh], [off, mesh2]]) {
      c.geo.instanceCount = c.n;
      m.visible = c.n > 0;
      if (c.n) {
        c.at.needsUpdate = true;
      }
    }
  }
  const frame = (t) => {
    live.t = t;
    uniforms.uSea.value.w = t;
    uniforms.uTime.value = t % 3000;
    /* the oldest still in: the one whose crest has reached the sand */
    const span = (brk.spot.xEnd - 10 + brk.wavelength * 0.5 - brk.xIn) / brk.speed;
    const first = Math.ceil((t - span) / brk.period);
    live.first = first;
    const n = brk.set.length;
    for (let i = 0; i < LIVE; i += 1) {
      const k = first + i;
      const w = all[i];
      if (w.k !== k) {
        w.k = k;
        w.off = false;
      }
      w.j = ((k % n) + n) % n;
      w.tk = t - k * brk.period;
      w.peel = brk.raw.peelZ(k, t);
      w.x = brk.crestX(k, t);
    }
    const xOld = brk.crestX(first, t) + brk.wavelength / 2;
    const xNew = brk.crestX(first + LIVE - 1, t) - brk.wavelength / 2;
    uniforms.uHole.value.set(xNew - 6, xOld - 6, end - 0.5, 0);
  };
  frame(0);
  cull(null, null);
  return {
    group,
    uniforms,
    live,
    frame,
    blob(i, x, y, z, r) {
      uniforms.uBlob.value[i].set(x, y, z, r);
    },
    cull,
    triangles: near.triangles * LIVE * 2,
    dispose() {
      near.geo.dispose();
      off.geo.dispose();
      ring.dispose();
      mat.dispose();
      farMat.dispose();
      for (const k of ['uPitchT', 'uCrumbT', 'uLinesT', 'uPat', 'uBed']) {
        if (uniforms[k]) {
          uniforms[k].value.dispose();
        }
      }
    },
  };
}
