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
import { swell, ways } from './splats.js';
import {
  COLS, C_BACK, C_CREST, C_FACE, C_FOOT, C_ROOF, C_TIP, C_WALL, FRONT, LINE_N, PH0, PH1, PH2, PH3, R1, R2, ROWS, STRIDE, Z_LINE,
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
  foam: 0xffffff,
  foamShade: 0xa9c4e2,
  line: 0x0b1c3c,
};

/* The columns the card has: one more between each two of the table's. */
const FINE = COLS * 2 - 1;

/* How fast the front of a broken wave comes down itself, m/s. */
const ROLL = 4;

/* How many waves are drawn at once. */
export const LIVE = 6;
/* How far off, in metres, a wave goes over to the coarse cloth and comes back
 * from it: two numbers, so one on the line does not go to and fro. */
const COARSE = { low: [170, 150], high: [150, 130] };

/*
 * THE PATTERN, one square that tiles, and all the drawing there is on the water:
 *   r  LACE: nought in a hole and one on the thread round it, so more foam is
 *      smaller holes and rounder ones
 *   g  soft clouds, for what is slow
 *   b  STROKES: brush marks along u, fat and drawn out to nothing at both ends.
 *      Cut anywhere they are long tapering tongues, which is what a wave's face
 *      is drawn with; laid level they are the sun on the sea
 *   a  HEAPS: white water, folded over and over itself, as they are lit from
 *      where the sun is (sx, sz, along u and v). A read of it is a heap's round
 *      shade, its hollows and the line where one stands before another; it was
 *      two reads a size to find which way each faced, and that had corners.
 * N is a power of two: 512, or 256 on Low.
 */
function patternData(N, sx, sz) {
  let seed = 9176;
  const rnd = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return seed / 4294967296;
  };
  const out = new Uint8Array(N * N * 4);
  const mask = N - 1;
  const soft = (n, across = n) => {
    const p = new Float32Array(n * across);
    for (let i = 0; i < p.length; i += 1) {
      p[i] = rnd();
    }
    const lay = (m) => {
      const to = new Int32Array(N * 2);
      const by = new Float32Array(N);
      for (let i = 0; i < N; i += 1) {
        const x = (i / N) * m;
        const a = x - Math.floor(x);
        to[i] = Math.floor(x);
        to[N + i] = (Math.floor(x) + 1) % m;
        by[i] = a * a * (3 - 2 * a);
      }
      return [to, by];
    };
    const [to, by] = lay(n);
    const [ta, ba] = across === n ? [to, by] : lay(across);
    return (i, j) => {
      const a = by[i];
      const u = p[ta[j] * n + to[i]] * (1 - a) + p[ta[j] * n + to[N + i]] * a;
      const v = p[ta[N + j] * n + to[i]] * (1 - a) + p[ta[N + j] * n + to[N + i]] * a;
      return u + (v - u) * ba[j];
    };
  };
  const web = (n) => {
    const p = new Float32Array(n * n * 2);
    for (let i = 0; i < p.length; i += 1) {
      p[i] = rnd();
    }
    /* nought in the middle of a hole, one on the thread between two: round
     * where it is a hole and drawn thin where it is a thread */
    return (u, v) => {
      const x = u * n;
      const y = v * n;
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      let a = 99;
      let b = 99;
      for (let j = iy - 1; j <= iy + 1; j += 1) {
        const cy = ((j % n) + n) % n;
        for (let i = ix - 1; i <= ix + 1; i += 1) {
          const o = (cy * n + (((i % n) + n) % n)) * 2;
          const dx = i + p[o] - x;
          const dy = j + p[o + 1] - y;
          const d = dx * dx + dy * dy;
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) {
            b = d;
          }
        }
      }
      a = Math.sqrt(a);
      return (2 * a) / (a + Math.sqrt(b));
    };
  };
  const s1 = soft(4);
  const s2 = soft(9);
  const s3 = soft(21);
  const w1 = web(7);
  const w2 = web(17);
  /* THE STROKES */
  const mark = new Float32Array(N * N);
  const stroke = (u0, v0, long, wide, bend, top) => {
    const L = long * N;
    const W = wide * N;
    const x0 = u0 * N;
    const y0 = v0 * N;
    for (let i = Math.ceil(x0 - L); i <= x0 + L; i += 1) {
      const s = (i - x0) / L;
      /* fat a third of the way along and drawn out to nothing */
      const w = W * (1 - s * s) * (1 - 0.45 * s);
      if (w < 0.4) {
        continue;
      }
      const y = y0 + bend * N * Math.sin(s * 2.2 + u0 * 9);
      for (let j = Math.ceil(y - w); j <= y + w; j += 1) {
        const v = top * (1 - Math.abs(j - y) / w) * Math.min(1, 0.35 + (1 - s * s) * 1.3);
        const o = (j & mask) * N + (i & mask);
        if (v > mark[o]) {
          mark[o] = v;
        }
      }
    }
  };
  for (let k = 0; k < 17; k += 1) {
    stroke(rnd(), (k + 0.8 * rnd()) / 17, 0.2 + 0.22 * rnd(), 0.022 + 0.026 * rnd(), 0.008, 1);
  }
  for (let k = 0; k < 40; k += 1) {
    stroke(rnd(), (k + rnd()) / 40, 0.1 + 0.16 * rnd(), 0.007 + 0.011 * rnd(), 0.004, 0.6 + 0.4 * rnd());
  }
  /*
   * THE BOIL, as it is lit. White water is not a heap of anything: it is one
   * body folding over on itself, big folds with small ones down their sides and
   * a crease wherever two of them meet. Drawn as balls on balls it was a slope
   * of snow with stones in it (Mat, 2026-12-24: "the white water needs to look
   * better"). So it is ridges that swell between creases, three sizes of them,
   * the whole of it pushed about by a slow swirl, and what is kept is how the
   * light falls on that: the creases are the dark in it and the tops the paper.
   */
  const [w0, w1n, w2n, w3n, f0n, f1n, f2n, busy] = [3, 3, 8, 8, 6, 13, 29, 4].map((n) => ways(n, rnd));
  const high = new Float32Array(N * N);
  for (let j = 0; j < N; j += 1) {
    for (let i = 0; i < N; i += 1) {
      const u = i / N;
      const v = j / N;
      const x = u + 0.085 * w0(u, v) + 0.026 * w2n(u, v);
      const y = v + 0.085 * w1n(u, v) + 0.026 * w3n(u, v);
      const f0 = swell(f0n(x, y));
      const f1 = swell(f1n(x + 0.02 * f0, y));
      const f2 = swell(f2n(x, y + 0.01 * f1));
      high[j * N + i] = 0.55 * f0 + 0.32 * f1 * (0.4 + 0.6 * f0) + 0.13 * f2 * (0.5 + 0.9 * busy(u, v));
    }
  }
  /* the light from up the page, as it falls on a face, and a little from where
   * the sun is */
  const lx = -0.62 + 0.3 * sx;
  const ly = 0.42 * sz;
  const ll = Math.hypot(lx, ly, 0.62);
  const tone = (i, j) => {
    const at = (a, b) => high[((b + N) & mask) * N + ((a + N) & mask)];
    const dx = (at(i + 1, j) - at(i - 1, j)) * N * 0.05;
    const dy = (at(i, j + 1) - at(i, j - 1)) * N * 0.05;
    const h = at(i, j);
    const t = (0.62 - dx * lx - dy * ly) / (Math.hypot(dx, dy, 1) * ll);
    return Math.max(0, Math.min(1, (t * 0.5 + 0.42) * (0.35 + 0.75 * Math.min(1, h * 1.7))));
  };
  /* and threads between the strokes, too thin to be one: where there was
   * nothing at all every ink ended at one height, square across the face */
  const thread = soft(5, 46);
  for (let j = 0; j < N; j += 1) {
    const v = j / N;
    for (let i = 0; i < N; i += 1) {
      const u = i / N;
      const o = j * N + i;
      const h = thread(i, j);
      const c2 = s2(i, j);
      const c3 = s3(i, j);
      const wu = u + 0.07 * (c2 - 0.5) + 0.013 * (c3 - 0.5);
      const wv = v + 0.07 * (s2(j, i) - 0.5) + 0.013 * (s3(j, i) - 0.5);
      const a = w1(wu, wv);
      const b = w2(wu, wv);
      const cloud = s1(i, j) * 0.5 + c2 * 0.3 + c3 * 0.2;
      const p = o * 4;
      out[p] = 255 * Math.max(0, (a * (0.62 + 0.38 * b) - 0.25) / 0.75) ** 1.25;
      out[p + 1] = 255 * Math.max(0, Math.min(1, (cloud - 0.5) * 1.7 + 0.5));
      out[p + 2] = 255 * Math.max(mark[o], 0.44 * h * h);
      out[p + 3] = 255 * tone(i, j);
    }
  }
  return out;
}

/* The last few made, as numbers: the day's swell is changed on a page that is
 * up, and it is the same water. */
const made = new Map();
function patternTexture(N, sun, anisotropy) {
  const key = `${N}|${sun.x.toFixed(2)}|${sun.z.toFixed(2)}`;
  let data = made.get(key);
  if (!data) {
    if (made.size > 1) {
      made.clear();
    }
    data = patternData(N, sun.x, sun.z);
    made.set(key, data);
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

/*
 * THE HEAPS white water stands up in (`heap` in VERT), as numbers: whatever
 * floats in it is drawn on top of them, and not to the neck in a sea that is
 * flat for it and a metre high for who is looking. The paper's fourth sheet as
 * the card has it 3.4 levels down, of a side of 32 whatever the paper's is.
 */
function heapsOf(data, N) {
  const S = 32;
  const k = N / S;
  const T = new Float32Array(S * S);
  for (let j = 0; j < N; j += 1) {
    for (let i = 0; i < N; i += 1) {
      T[Math.floor(j / k) * S + Math.floor(i / k)] += data[(j * N + i) * 4 + 3] / 255 / (k * k);
    }
  }
  return (u, v) => {
    const x = (u - Math.floor(u)) * S - 0.5;
    const y = (v - Math.floor(v)) * S - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const at = (a, b) => T[((b + S) % S) * S + ((a + S) % S)];
    const f = x - i;
    const g = y - j;
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
  };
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
  u *= 2.0;
  int i = int( min( u, ${f(FINE - 2)} ) );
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
  s.at = u * 0.5;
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
varying float vR;       /* how far down the front of its wave, as that rolls */
uniform sampler2D uPat;
${SEA_AT}
/*
 * WHERE ON THE FRONT OF A BROKEN WAVE. It is not the water that was there
 * before the wave came: that goes by under it. It goes along with the wave,
 * and comes down the front of it all the while, over and over itself. So it is
 * how far down the front this is, less how far the front has come down.
 */
float seaRoll( vec3 p, float tk, float z ) {
  return 0.62 * ( p.x - uReef.x - uSea.x * tk + seaBow( z ) ) - 0.78 * p.y - ${f(ROLL)} * tk;
}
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
  vR = seaRoll( q.p, aWave.y, z );
  float heap = smoothstep( 0.55, 1.0, q.foam ) * step( aCol, 90.0 ) * mix( 1.0, smoothstep( 1.05, 1.7, q.ph ), q.pit );
  /* and a lip in the air is one sheet and no heap: lumps in it, a corner of the
   * cloth to each, had every stroke down it going in elbows. That goes for a
   * wave that crumbles as well: it hangs over as it goes, and the lip of the
   * tallest there is was a crumpled sheet of paper until it did */
  heap *= 1.0 - smoothstep( ${f(C_ROOF - 8)}, ${f(C_ROOF - 2)}, aCol ) * ( 1.0 - smoothstep( ${f(C_CREST + 2)}, ${f(C_CREST + 8)}, aCol ) ) * ( 1.0 - smoothstep( 1.3, 2.1, q.ph ) );
  if ( heap > 0.0 ) {
    /* the same folds the paper has painted on it, there where they are painted */
    float front = smoothstep( -0.1, 0.3, q.n.x );
    float l1 = mix( textureLod( uPat, vec2( q.run * 0.034, q.p.z * 0.037 ), 3.4 ).a, textureLod( uPat, vec2( vR * 0.05, q.p.z * 0.045 ), 3.4 ).a, front );
    q.p += q.n * heap * ( l1 * 3.4 - 1.35 ) * min( 1.0, q.h * 0.12 );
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
uniform vec4 uSurge;    /* how deep the shore's foam goes, the reef's edge, its foam, and 1 where a wave draws it dry */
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
  float clear = exp( -deep * uBedAt.w ) * ( 1.0 - 0.9 * smoothstep( -0.04, 0.3, hi + ( mark + 0.5 * grain ) * mix( 0.12, 0.5, face ) ) ) + mark * 0.05 + slow * 0.1;
  col = mix( col, uShoal, 0.62 * cut( 0.1, clear ) );
  col = mix( col, mix( uShoal, uShoalLit, 0.5 ), 0.8 * cut( 0.26, clear ) );
  col = mix( col, uShoalLit, 0.8 * cut( 0.46, clear ) );
  float coral = cut( 0.54, m.g * 0.4 + wide.g * 0.35 + wide.r * 0.25 );
  col = mix( col, mix( uFloor, uCoral, coral ), 0.5 * cut( 0.56, clear ) );
  /* and up a face it is drawn into strokes like the rest of it, a step darker
   * and a step lighter: over sand the whole foot of a barrel was one flat green */
  float pull = mark + 0.6 * grain;
  float ep = soft( pull, 0.003, 0.1 );
  col *= 1.0 + max( face, 0.7 * hand ) * cut( 0.1, clear ) * ( 0.17 * step2( 0.12, pull, ep ) - 0.15 * ( 1.0 - step2( -0.1, pull, ep ) ) );
  /* light run together on the bottom by the waves over it */
  col *= 1.0 + 0.3 * cut( 0.7, m.r ) * cut( 0.4, clear ) * near;
`;
const BED_FOAM = `
  float tide = sin( uTime * 0.55 + wide.g * 14.0 + W.x * 0.02 ) * 0.5 + 0.5;
  /* by what water there is over it now: a wave that draws a slab dry leaves the
   * rock with a rim of foam, and not with an edge like a hole in the sea */
  want = max( want, ( 1.0 - smoothstep( 0.1, uSurge.x, deep + uSurge.w * min( W.y, 0.0 ) - 0.3 * uSurge.x * tide ) ) * 0.95 );
  float reefEdge = smoothstep( uSurge.y * 0.6, uSurge.y, deep ) * ( 1.0 - smoothstep( uSurge.y * 1.3, uSurge.y * 3.2, deep ) );
  want = max( want, reefEdge * uSurge.z * ( 0.4 + 0.6 * smoothstep( 0.3, 0.8, sin( uTime * 0.4 - W.z * 0.03 + wide.r * 5.0 ) * 0.5 + 0.5 ) ) );
`;

/* `paint` is a place's colours as numbers in the program and not handed to it
 * every frame: they never change once a sea is made, so the card works out every
 * mix of two of them once, when it builds the program, and not at every dot. */
const frag = (paint, tier, far, bed = false, sharp = 1, tile = 9) => `
precision highp float;
varying vec3 vW;
varying vec3 vN;
varying vec4 vF;
varying vec4 vU;
${far ? '' : 'varying float vR;'}
uniform sampler2D uPat;
${paint}
uniform float uTime;
uniform vec2 uLook;
uniform vec4 uReef;
${far ? 'uniform vec4 uHole, uBend;' : ''}
${bed ? BED_HEAD : ''}
uniform mat4 uBlobs;    /* four of them: their x, their y, their z, one over their size squared */
${SEA_AIR}
float cut( float at, float v ) {
  float w = clamp( fwidth( v ) * 0.8, 0.0015, 0.2 );
  return smoothstep( at - w, at + w, v );
}
/* the same step where many are cut out of one number: \`k\` is \`soft\` of it, one
 * over how wide they are, worked out once for all of them */
float soft( float v, float a, float b ) {
  return 0.5 / clamp( fwidth( v ) * 0.8, a, b );
}
float step2( float at, float v, float k ) {
  float s = clamp( ( v - at ) * k + 0.5, 0.0, 1.0 );
  return s * s * ( 3.0 - 2.0 * s );
}
/* How far down the pattern's sizes to read, for a read inside a branch, where
 * the card cannot work it out: its own sum, and half a step finer the long way
 * where the plain reads are ${sharp} deep. */
float lodOf( vec2 x, vec2 y ) {
  float a = dot( x, x );
  float b = dot( y, y );
  return 0.5 * log2( max( 1e-12, ${sharp > 1 ? 'max( min( a, b ), 0.2 * max( a, b ) )' : 'max( a, b )'} ) ) + ${f(tile)};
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
  /* the water's own cloth: along the way it runs, and along the crest */
  vec2 q = ${far ? 'W.xz' : 'vU.xy'};
  vec2 qx = dFdx( q );
  vec2 qy = dFdy( q );
  /* far off the pattern would be seen to repeat, and a great slow one of it
   * takes over */
  vec2 k = vec2( 0.0021, 0.0043 );
  vec4 wide = textureLod( uPat, q.yx * k + 0.3, max( ${f(tile - 5)}, lodOf( qx.yx * k, qy.yx * k ) ) );
  float slow = wide.g - 0.5;
  float near = 1.0 - smoothstep( 90.0, 480.0, dist );
  /*
   * ONE READ FOR WHERE IT IS. Flat water is patches of no way in particular,
   * and lying down it makes level dashes of them itself. A wave's face is
   * strokes, from the trough to the lip, because it is the same water being
   * pulled up it. Each is read only where it is, and between the two is a strip
   * with neither, or they are crossed and that is hatching.
   */
  vec4 m = wide;
  vec4 b = wide;
  float face = 0.0;
  float hand = 1.0 - smoothstep( 24.0, 95.0, dist );
  ${far ? '' : `face = smoothstep( 16.0, 25.0, vU.w ) * ( 1.0 - smoothstep( ${f(C_CREST + 6.5)}, ${f(C_CREST + 9.5)}, vU.w ) );
  /* the lip once it is thrown, till it is a heap like the rest of it */
  float sheet = smoothstep( ${f(C_TIP - 4)}, ${f(C_TIP - 1)}, vU.w ) * face * ( 1.0 - smoothstep( 1.2, 2.0, vU.z ) );`}
  /* and past where its marks are a pixel wide the slow one is all there is */
  if ( face < 1.0 && near > 0.0 ) {
    k = vec2( 0.019, 0.026 );
    vec2 at = q.yx * k + vec2( 0.0, slow * 0.24 );
    float l = lodOf( qx.yx * k, qy.yx * k );
    m = mix( wide, textureLod( uPat, at, l ), near );
    ${tier === 'low' ? '' : `if ( hand > 0.0 && face < 0.5 ) b = textureLod( uPat, at * vec2( 3.3, 3.7 ) + 0.37, l + 1.8 );`}
  }
  ${far ? '' : `if ( face > 0.0 ) {
    k = vec2( 0.0172, 0.049 );
    /* bent by the slow one, or the same stroke comes round every few strides */
    vec2 at = q * k + vec2( wide.r * 0.4, slow * 0.3 + q.x * uReef.w * 0.009 );
    float l = lodOf( qx * k, qy * k );
    m = mix( m, textureLod( uPat, at, l ), face );
    ${tier === 'low' ? '' : 'if ( hand > 0.0 && face >= 0.5 ) b = textureLod( uPat, at * vec2( 4.6, 2.7 ) + 0.37, l + 1.8 );'}
  }`}
  ${tier === 'low' ? 'b = m;' : `/* the small one is by the lens only, and lets go where the marks turn */
  hand *= abs( 2.0 * face - 1.0 );
  b = mix( m, b, hand );`}
  float calm = 2.0 * face - 1.0;
  calm *= calm;
  float mark = calm * mix( ( m.g - 0.55 ) * 0.9, ( m.b - 0.38 ) * ( 0.45 + 0.75 * smoothstep( -0.14, 0.2, slow ) ), face );
  /* right by the lens the small strokes are what there is to see */
  float close = 1.0 - smoothstep( 5.0, 22.0, dist );
  float grain = ${tier === 'low' ? '0.0' : '( mix( b.g, b.b, face ) - 0.45 ) * hand * ( 1.0 + 2.2 * close )'};

  /* LIGHT THROUGH THE WAVE: a sheet between the lens and the sun is lit,
   * and is the more lit the nearer the lens looks at the sun */
  float toSun = dot( dir, uSun );
  float through = thin * ( 0.44 + 0.56 * smoothstep( -0.35, 0.85, toSun ) );
  float lit = max( 0.0, dot( n, uSun ) );
  /*
   * HOW LIGHT THE WATER IS, one number, and it is cut into flat inks below. Up
   * a face it climbs, dark at the foot, and the strokes are laid over the climb:
   * so every edge between two inks is drawn out into tongues that hang down the
   * face and come to a point. In a barrel they are the ribs of light the roof
   * has on it, and count for twice as much, or half the picture is one dark.
   */
  float t = mix( 0.2 + 0.1 * lit + mark * 0.24 + grain * 0.12,
    0.058 + 0.31 * smoothstep( -0.05, 1.0, hi ) + 0.56 * through + 0.08 * lit + mark * ( 0.17 + 0.2 * shade + 0.16 * thin ) + grain * 0.06 + slow * 0.08, face );
  float ew = soft( t, 0.0015, 0.12 );
  vec3 col = mix( uDeep, uNavy, step2( 0.1, t, ew ) );
  col = mix( col, mix( uNavy, uBlue, 0.55 ), step2( 0.18, t, ew ) );
  col = mix( col, uBlue, step2( 0.275, t, ew ) );
  col = mix( col, mix( uBlue, uTeal, 0.62 ), step2( 0.365, t, ew ) );
  col = mix( col, uTeal, step2( 0.46, t, ew ) );
  col = mix( col, mix( uTeal, uGreen, 0.65 ), step2( 0.56, t, ew ) );
  col = mix( col, uGreen, step2( 0.67, t, ew ) );
  col = mix( col, mix( uGreen, uGlow, 0.7 ), step2( 0.79, t, ew ) );
  col = mix( col, uGlow, step2( 0.9, t, ew ) );
  ${bed ? BED_COLOUR : ''}
  /* glow runs over the paper's white where the sun is right behind it */
  col *= 1.0 + 0.45 * through * smoothstep( 0.5, 0.98, toSun );
  ${far ? '' : `/* a few long pale lines the light runs up, where the water is dark */
  float run = cut( 0.56, m.b * 0.62 + ${tier === 'low' ? '0.02' : 'b.b * 0.2 - 0.06'} + slow * 0.2 ) * face * near * ( 1.0 - smoothstep( 0.45, 0.7, t ) ) * ( 1.0 - 0.6 * shade );
  col = mix( col, mix( uBlue, uTeal, 0.75 ) * 1.12, run * 0.5 );`}

  /* THE SKY IN IT, in two flat inks, by how flat the lens lies to it: level
   * dashes on the flat, and drawn up out of the trough they are its curve */
  vec3 nn = normalize( n + vec3( mark, 0.0, m.r - 0.5 ) * ( 0.1 + 0.2 * near ) );
  float graze = 1.0 - max( 0.0, dot( nn, -dir ) );
  float fres = graze * graze;
  fres *= fres;
  float sees = fres + mark * mix( 0.36, 0.26, face ) + grain * 0.1;
  float dull = ( 1.0 - 0.8 * thin ) * ( 1.0 - 0.75 * shade );
  float es = soft( sees, 0.0015, 0.2 );
  col = mix( col, mix( col, mix( uSkyHigh, uSkyLow, 0.25 ), 0.5 ), step2( 0.2, sees, es ) * dull );
  col = mix( col, mix( uSkyHigh, uSkyLow, 0.6 ), 0.86 * step2( 0.55, sees, es ) * dull );

  /* THE SUN'S ROAD: level dashes of pale gold, each on its own, and never so
   * many that they are a plate of it. */
  vec2 way = normalize( uSun.xz + 1e-4 );
  /* a stitch wide at the horizon, and wider and ragged toward the lens */
  float low = max( 0.004, - dir.y );
  float road = dot( normalize( dir.xz ), way ) + ( mark + slow ) * 0.03;
  if ( road > 0.915 && face < 1.0 && foam < 0.6 ) {
    road = smoothstep( mix( 0.986, 0.915, smoothstep( 0.0, 0.3, low ) ), 1.0, road ) * ( 1.0 - smoothstep( 0.15, 0.75, abs( reflect( dir, nn ).y - uSun.y ) ) );
    road *= ( 1.0 - face ) * ( 1.0 - smoothstep( 0.2, 0.6, foam ) );
  } else {
    road = 0.0;
  }
  /* The strokes again, laid across the way the lens looks (to the nearest
   * twenty fourth of a turn, or they would swim as it is turned), and as big as they need
   * to be to stand so many pixels tall: a size of them for each doubling of what
   * a pixel covers, and none where one size gives way to the next. So near the
   * lens they are planks of light and at the horizon a row of stitches, where a
   * pattern of one size would have run together into its own mean. What a pixel
   * covers is worked out for level water, by how far and how low the lens looks
   * at it: asked of the cloth it jumps from one triangle to the next, and the
   * dashes were cut off along the triangles' sides. */
  vec3 turned = dFdy( dir );
  if ( road > 0.12 ) {
    float deepIn = dist * length( turned ) / low;
    float sz = log2( max( deepIn, 1e-4 ) * ( 90.0 + 130.0 * near + 420.0 * low ) ) + ( mark + slow ) * 0.9;
    float full = floor( sz );
    float turn = sz - full;
    float tall = exp2( full );
    float shape = log2( low * 1.2 ) + slow;
    float longs = floor( shape + 0.5 );
    float w2 = tall * exp2( longs );
    vec2 at = vec2( q.x * uLook.y - q.y * uLook.x, dot( q, uLook ) ) / vec2( w2, tall ) + vec2( full * 0.37, uTime * 0.035 );
    float leaf = textureLod( uPat, at, ${tile > 8 ? '1.4' : '0.6'} ).b;
    leaf -= 0.5 * ( smoothstep( 0.9, 1.0, turn ) + 1.0 - smoothstep( 0.0, 0.1, turn ) + smoothstep( 0.44, 0.5, abs( shape - longs ) ) );
    float gold = step2( 1.0 - 0.5 * smoothstep( 0.12, 0.9, road ), leaf, 6.25 );
    col = mix( col, mix( uSunC, vec3( 1.0, 0.97, 0.86 ), 0.55 ) * 1.12, gold );
  }

  /*
   * FOAM: lace that fills in as there is more of it. What has just been thrown
   * down is a body, folded, with the sea's own blue in its creases; and once
   * the wave has gone on from it, it is a skin on the water that opens up in
   * holes. All of it one sheet of paper, the whole sea behind a wave was snow.
   */
  float web = ${tier === 'low' ? 'm.r' : 'mix( m.r, 0.5 + 1.5 * ( b.r * 0.5 + m.r * 0.5 - 0.54 ), hand )'};
  ${far ? 'float boil = 0.0;' : `float front = smoothstep( -0.05, 0.2, n.x );
  float boil = clamp( max( front * smoothstep( 0.02, 0.1, hi ), 1.0 - smoothstep( 1.4, 3.4, vU.z ) ), 0.0, 1.0 ) * ( 1.0 - sheet );
  /* THE LIP, thrown: strokes down it, fine ones between, and it goes white
   * toward the edge it is thrown by, which is the first of it to come apart.
   * Over whoever is under it it is water and not paper, thinned out, with the
   * light coming through between the strokes */
  float tip = smoothstep( ${f(C_CREST - 2)}, ${f(C_TIP + 1)}, vU.w );`}
  ${far ? '' : `/* up a face it is pulled out with the water it lies on: long thin streaks
   * that come to a point, as the strokes are. The threads of the lace pulled as
   * far were strips of tape, ruled from the trough to the lip */
  float drawn = face * ( 1.0 - smoothstep( -0.4, 0.3, vU.z ) );
  web = mix( web, ${tier === 'low' ? 'm.b * 0.8 + wide.r * 0.2 - 0.1' : 'm.b * 0.42 + b.b * 0.42 + m.r * 0.14 - 0.08'}, drawn );
  boil *= 1.0 - drawn;`}
  /* and where it is going out it goes by great ragged patches */
  web *= 0.84;
  float want = clamp( foam + ( wide.r + wide.g - 1.05 ) * 2.6 * foam * ( 1.0 - foam ), 0.0, 1.0 );
  want *= mix( 0.5 + 0.6 * slow, 1.0, ${far ? '0.0' : 'max( boil, sheet )'} );
  /* caps, here and there on open water, in drifts: a stroke's own thin middle */
  want = max( want, smoothstep( 0.9, 0.95, m.b ) * smoothstep( 0.62, 0.66, m.g + slow * 0.6 ) * ( 1.0 - smoothstep( 0.0, 0.04, face ) ) * near * smoothstep( 60.0, 160.0, dist ) );
  ${bed ? BED_FOAM : ''}
  float fm = web + want * 1.22 - 1.0;
  ${far ? '' : `/* it is seen through where it is thin, and near to it is seen to be */
  float drape = m.b * 0.8 + ${tier === 'low' ? '0.2 * m.r' : '0.5 * b.b'} + 0.8 * tip * tip * tip + 0.42 * smoothstep( 0.95, 1.6, vU.z ) - 0.98;
  fm = mix( fm, drape + 0.24 * smoothstep( 40.0, 220.0, dist ), sheet );`}
  float ef = soft( fm, 0.0015, 0.2 );
  float edge = step2( -0.09, fm, ef );
  float white = step2( 0.0, fm, ef );
  /* the water beside it has air in it, and is pale: a dark line there was a
   * shadow, and foam a piece of torn paper lying over the sea */
  col = mix( col, mix( mix( uTeal, uGreen, 0.5 ), uFoamShade, 0.45 ), ( edge - white ) * 0.6 * smoothstep( 0.02, 0.2, want ) );
  if ( white > 0.0 ) {
    /* how the light falls on it: the pattern has the folds lit already. On the
     * front of a wave they are the wave's own, coming down it; behind, and on
     * the flat, they are the water's */
    k = vec2( 0.034, 0.037 );
    ${far ? `vec2 at = q * k;
    vec2 ax = qx * k;
    vec2 ay = qy * k;` : `bool down = front > 0.5 || ( vU.w < ${f(C_WALL)} && vU.z > 0.8 );
    vec2 at = down ? vec2( vR, vU.y ) * vec2( 0.05, 0.045 ) : q * k;
    vec2 ax = down ? dFdx( vec2( vR, vU.y ) ) * vec2( 0.05, 0.045 ) : qx * k;
    vec2 ay = down ? dFdy( vec2( vR, vU.y ) ) * vec2( 0.05, 0.045 ) : qy * k;`}
    float l = lodOf( ax, ay );
    ${tier === 'low' ? `/* one read, so by the lens it is a smaller one, with a ragged edge to it */
    if ( close > 0.35 + 0.5 * wide.r ) {
      at *= 2.7;
      l += 1.43;
    }` : ''}
    float fold = textureLod( uPat, at, l ).a;
    ${tier === 'low' ? '' : `if ( hand > 0.0 ) {
      /* and by the lens the folds in the folds: a cream sheet and nothing on it
       * was the whole picture from inside of a wipeout */
      float small = textureLod( uPat, at * 2.6 + 0.21, l + 1.4 ).a;
      fold = mix( fold, fold * ( 0.6 - 0.2 * close ) + ( 0.4 + 0.2 * close ) * small, hand );
      if ( close > 0.0 ) fold += close * ( 1.2 * ( textureLod( uPat, at * 5.3 + 0.43, l + 2.4 ).a - 0.6 ) - 0.1 );
    }`}
    float tone = mix( 0.52 + 0.3 * mark + 0.34 * ( web - 0.4 ), fold, 0.4 + 0.6 * boil ) + 0.1 * ( n.y - 0.3 ) + 0.1 * lit + 0.14 * through - 0.16 * shade + slow * 0.12 - 0.03${tier === 'low' ? ' - 0.1 * close' : ''};
    ${far ? '' : 'tone = mix( tone, 0.16 + 0.34 * m.b + 0.52 * b.b + 0.08 * tip, sheet );'}
    float et = soft( tone, 0.004, 0.14 );
    /* the creases are the sea seen into, green with the air in it */
    vec3 paper = mix( mix( uBlue, uTeal, 0.5 ), mix( uTeal, uFoamShade, 0.55 ), step2( 0.17, tone, et ) );
    paper = mix( paper, uFoamShade, step2( 0.29, tone, et ) );
    paper = mix( paper, mix( uFoamShade, uFoam, 0.62 ), step2( 0.42, tone, et ) );
    paper = mix( paper, uFoam * mix( vec3( 1.0 ), uSunC * 1.1, 0.12 * lit ), step2( 0.56, tone, et ) );
    col = mix( col, paper, white );
  }

  /* under a board: a soft dark, and it is what puts a surfer on the water */
  if ( dist < 220.0 ) {
    vec4 bx = W.x - uBlobs[ 0 ];
    vec4 by = ( W.y - uBlobs[ 1 ] ) * 0.8;
    vec4 bz = W.z - uBlobs[ 2 ];
    vec4 far4 = ( bx * bx + by * by + bz * bz ) * uBlobs[ 3 ];
    if ( min( min( far4.x, far4.y ), min( far4.z, far4.w ) ) < 1.0 ) {
      vec4 dark = 1.0 - 0.34 * ( 1.0 - smoothstep( 0.6, 1.0, sqrt( far4 ) ) );
      col *= dark.x * dark.y * dark.z * dark.w;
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
  /* Two texels a point: x y foam thin, tx ty label shade. A slice is ninety
   * seven points with straight lines between, which is what the board rides, and
   * the strokes up a face near the lens had an elbow at each: so the card has a
   * point between every two, on the curve through them and their neighbours. It
   * is a hand's breadth at most from the straight one. The lip's tip is an edge
   * and stays one. */
  const table = (t) => {
    const d = new Float32Array(FINE * ROWS * STRIDE);
    const way = new Float32Array(COLS * 2);
    for (let r = 0; r < ROWS; r += 1) {
      const p = (i) => (r * COLS + i) * STRIDE;
      /* which way it is going at each: the shorter of the two lines there says
       * most, or where wide columns meet narrow ones the curve has an elbow */
      for (let i = 0; i < COLS; i += 1) {
        const a = p(Math.max(0, i - 1));
        const b = p(i);
        const e = p(Math.min(COLS - 1, i + 1));
        const l0 = Math.hypot(t[b] - t[a], t[b + 1] - t[a + 1]) + 1e-6;
        const l1 = Math.hypot(t[e] - t[b], t[e + 1] - t[b + 1]) + 1e-6;
        for (let c = 0; c < 2; c += 1) {
          way[i * 2 + c] = (((t[b + c] - t[a + c]) / l0) * l1 + ((t[e + c] - t[b + c]) / l1) * l0) / (l0 + l1);
        }
      }
      for (let i = 0; i < COLS; i += 1) {
        const o = (r * FINE + i * 2) * STRIDE;
        const b = p(i);
        for (let c = 0; c < STRIDE; c += 1) {
          d[o + c] = t[b + c];
        }
        if (i + 1 < COLS) {
          const e = p(i + 1);
          for (let c = 0; c < STRIDE; c += 1) {
            d[o + STRIDE + c] = (t[b + c] + t[e + c]) / 2;
          }
          if (i > C_FOOT && i + 1 < C_BACK && i !== C_TIP && i + 1 !== C_TIP) {
            const l = Math.hypot(t[e] - t[b], t[e + 1] - t[b + 1]) / 8;
            d[o + STRIDE] += (way[i * 2] - way[i * 2 + 2]) * l;
            d[o + STRIDE + 1] += (way[i * 2 + 1] - way[i * 2 + 3]) * l;
          }
        }
      }
    }
    return numbers(d, FINE * 2, ROWS);
  };
  const uniforms = {
    uPitchT: { value: table(brk.tables.pitch) },
    uCrumbT: { value: table(brk.tables.crumble) },
    uLinesT: { value: numbers(brk.lines, LINE_N, brk.set.length) },
    uSea: { value: new THREE.Vector4(brk.speed, brk.fall, brk.wavelength / 2, 0) },
    uReef: { value: new THREE.Vector4(brk.xIn, brk.spot.xDie, brk.spot.xEnd, brk.dir) },
    uBend: { value: new THREE.Vector4(brk.spot.bow[0], brk.spot.bow[1], brk.zIn, brk.zOut) },
    uPat: { value: patternTexture(low ? 256 : 512, sky.sun, anisotropy) },
    uTime: { value: 0 },
    uSun: { value: sky.sun.clone() },
    uFogC: col2(sky.fog),
    uSunAir: col2(sky.air),
    uAir: { value: new THREE.Vector4(sky.near, sky.far, sky.mist, 0.96) },
    uBlobs: { value: new THREE.Matrix4() },
    uHole: { value: new THREE.Vector4() },
    uLook: { value: new THREE.Vector2(1, 0) },
  };
  const inks = {
    ...INK, ...ink, sunC: sky.sunColor, skyLow: sky.low, skyHigh: sky.high,
  };
  if (bed) {
    inks.shoal = bed.shoal || 0x1f8fb0;
    inks.shoalLit = bed.shoalLit || 0x5fd0c8;
    inks.coral = bed.coral || 0x3f8a7c;
    inks.floor = bed.floor || 0xcfe6b8;
  }
  /* and kept as they were for the spray, which is one program for every place */
  const paint = Object.entries(inks).map(([k, hex]) => {
    const c = new THREE.Color(hex);
    const name = `u${k[0].toUpperCase()}${k.slice(1)}`;
    uniforms[name] = { value: c };
    return `const vec3 ${name} = vec3( ${[c.r, c.g, c.b].map((v) => v.toFixed(9)).join(', ')} );`;
  }).join('\n');
  if (bed) {
    const depth = new THREE.DataTexture(bed.raw || Uint8Array.from(sheet(bed.d, bed.n, bed.n, 1)), bed.n, bed.n, THREE.RedFormat);
    depth.magFilter = THREE.LinearFilter;
    depth.minFilter = THREE.LinearFilter;
    depth.needsUpdate = true;
    uniforms.uBed = { value: depth };
    uniforms.uBedAt = { value: new THREE.Vector4(bed.x0, bed.z0, 1 / bed.size, bed.dye || 0.16) };
    uniforms.uSurge = { value: new THREE.Vector4(bed.surge || 1.2, bed.edge || 2, bed.foam || 0, bed.bared || 0) };
  }

  /* HALF A WAVE'S CLOTH, columns by rows, laid by the shader. The other half is
   * the same rows, begun from the far end, so both are wound the one way. It is
   * indexed in strips a few columns wide: a card keeps the last few points it
   * worked out, and each of these is sixteen reads of a table. */
  const past = end > Z_LINE ? 0.12 : 0;
  const cloth = (fine, nz) => {
    /* the columns there are, by how many of the card's to a step: few on the
     * flat, most where the face turns up */
    const cols = [];
    for (const [to, by] of [[C_FOOT, 4], [C_FACE, 2], [C_ROOF, 1], [C_CREST, 2], [C_BACK, 3], [COLS - 1, 4]]) {
      const from = cols.length ? cols.pop() : 0;
      const n = Math.max(1, Math.round(((to - from) * 2) / (by * fine)));
      for (let k = 0; k <= n; k += 1) {
        cols.push(Math.round((from + ((to - from) * k) / n) * 2) / 2);
      }
    }
    const rows = Math.round(nz * (1 + past));
    const pos = new Float32Array(cols.length * (rows + 1) * 3);
    let o = 0;
    for (let j = 0; j <= rows; j += 1) {
      for (const i of cols) {
        pos[o] = i;
        pos[o + 1] = j / nz;
        pos[o + 2] = (brk.reach[Math.floor(i)] + brk.reach[Math.ceil(i)]) / 2;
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
      geo, at, n: 0, triangles: idx.length / 3, far: -rows / nz, cols,
    };
  };
  const sharp = anisotropy > 1 ? 2 : 1;
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT(end, past), fragmentShader: frag(paint, tier, false, Boolean(bed), sharp, low ? 8 : 9) });
  const near = low ? cloth(2, 50) : cloth(1, 92);
  const off = low ? cloth(4, 25) : cloth(3, 48);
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
  const farMat = new THREE.ShaderMaterial({ uniforms, vertexShader: FAR_VERT, fragmentShader: frag(paint, bed ? tier : 'low', true, Boolean(bed), sharp, low ? 8 : 9) });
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
  function cull(frustum, eye, lens) {
    if (lens) {
      const e = lens.matrixWorld.elements;
      const a = Math.round(Math.atan2(-e[10], -e[8]) / (Math.PI / 12)) * (Math.PI / 12);
      uniforms.uLook.value.set(Math.cos(a), Math.sin(a));
    }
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
  const smooth = (a, b, v) => {
    const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  let heaps = null;
  const EA = {};
  const EB = {};
  return {
    group,
    uniforms,
    live,
    frame,
    /* how much higher than the sum the water is drawn, m, at a place of it
     * (`point` of ./wave.js; `z` is the world's) in column u of wave k. It is
     * drawn in flat pieces, a column to the next, and down behind a wave those
     * are long, so they cut the corner; and then there are the heaps. */
    heap(P, k0, u, z, t) {
      const { cols } = near;
      let i = 1;
      while (i < cols.length - 1 && cols[i] < u) {
        i += 1;
      }
      brk.raw.point(EA, k0, cols[i - 1], P.z, t);
      brk.raw.point(EB, k0, cols[i], P.z, t);
      const w = Math.abs(EB.x - EA.x) > 1e-3 ? (P.x - EA.x) / (EB.x - EA.x) : 0;
      const flat = w > 0 && w < 1 ? EA.y + (EB.y - EA.y) * w - P.y : 0;
      return flat + P.ny * this.proud(P, k0, u, z, t);
    },
    /* and how far the heaps stand out from the water there, straight off it, m:
     * on the front of a fall that is out over the flat, and not up */
    proud(P, k0, u, z, t) {
      const foam = P.foam * smooth(0.06, 0.42, P.big);
      if (foam < 0.55 || u > 90) {
        return 0;
      }
      const pat = uniforms.uPat.value.image;
      heaps = heaps || heapsOf(pat.data, pat.width);
      const k = smooth(0.55, 1, foam) * (1 + (smooth(1.05, 1.7, P.ph) - 1) * P.pit)
        * (1 - smooth(C_ROOF - 8, C_ROOF - 2, u) * (1 - smooth(C_CREST + 2, C_CREST + 8, u)) * (1 - smooth(1.3, 2.1, P.ph)));
      const front = smooth(-0.1, 0.3, P.nx);
      const roll = 0.62 * (P.x - brk.crestX(k0, t) + bowAt(P.z)) - 0.78 * P.y - ROLL * (t - k0 * brk.period);
      const up = heaps(P.run * 0.034, z * 0.037) * (1 - front) + heaps(roll * 0.05, z * 0.045) * front;
      return k * (up * 3.4 - 1.35) * Math.min(1, P.h * 0.12);
    },
    blob(i, x, y, z, r) {
      const e = uniforms.uBlobs.value.elements;
      e[i] = x;
      e[4 + i] = y;
      e[8 + i] = z;
      e[12 + i] = r > 0 ? 1 / (r * r) : 1e9;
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
