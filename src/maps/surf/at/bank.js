/*
 * at/bank.js: Hundred Mile Bank. There is nothing here. The top of a drowned
 * mountain comes up to within an arm's length of the open ocean, a day out of
 * sight of anything, and swell that has crossed half the world without
 * touching a thing touches that. No beach, no cliff, no town: a bell on a
 * float, a ship that brought everybody and will take them home, a few small
 * boats, and lines of water coming out of the horizon one behind another.
 *
 * So what makes it a place is the sky, the hour, and how far you can see. It
 * is a little after sunrise with no wind at all. The sun is low in front of the
 * wave, so every wall that stands up is gold down its face and blue black
 * behind, and the moon is still up over where they are coming from.
 *
 * The bed is the survey's (../real/bank.js). The rest of it is made here: the
 * ship, whose foredeck the quads go from; the swell a long way off, because
 * the water a surfer is on (../sea.js) is only as big as the break; and the
 * edge of the sky.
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
import { Pole } from '../../northpole/frame.js';
import { SURF_SPOTS } from '../../registry.js';
import { buildBreak } from '../build.js';
import { RIM, ROOM, WARP } from '../coast.js';
import {
  DEEP, hash, sheet, wash,
} from '../ground.js';
import real from '../real/bank.js';
import { SEA_AIR } from '../sea.js';
import { Shore, cellAt } from '../shore.js';
import { SPOTS } from '../spots.js';

const ID = 'surfbank';

/*
 * THE FIRST HOUR. The sun is a hand over the sea in front of the wave and a
 * little to the ship's side of it. All the warmth there is lies along the
 * horizon; overhead it is still nearly night.
 */
const SKY = {
  sun: { color: 0xffd79a, intensity: 3.5, at: [47, 12, 18], soft: 1 },
  fill: { color: 0x7f9fdc, intensity: 0.95, at: [-40, 34, -20] },
  bounce: { color: 0x7fa8c8, intensity: 0.45, at: [20, -16, 10] },
  hemi: { sky: 0xb4c8ec, ground: 0x4c6c90, intensity: 1.15 },
  fog: { color: 0xa6bce0, near: 2, far: 2.6 },
  sky: {
    top: 0x1f4a92, mid: 0x7fa6d2, haze: 0xffdca6, bands: 30,
    cloud: 0xffeccd, cloudOpacity: 0.95, cloudShade: 0xb9a3bd, cloudShadeOpacity: 0.9,
  },
  hills: { far: 0xb0a8b8, near: 0x8a8ea6 },
  grade: { shadowTint: 0x9fb4e0, lightTint: 0xfff2d8, saturation: 1.12, lift: 0.002, vignette: 0.2, warmth: 0.02 },
  air: 0xffd9a0,
};

/* The ship: where her middle is, and she lies bow on to the swell, which is
 * how a master sleeps at night. Inside her u is toward the bow and v toward the
 * wave, both metres from there. */
const SHIP = { x: 361, z: 456 };
const BOW = 42;
const STERN = -40;
/* The pad over her bow, and what the quads stand on. */
const DECK = { u: 31, r: 9.8, y: 13.4 };
export const PAD = { x: SHIP.x - DECK.u, z: SHIP.z - 5.9 };

const mix = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------------ */
/* The edge of the sky                                                 */
/* ------------------------------------------------------------------ */

/*
 * What stands past the sea, all of it a bearing and an angle and none of it
 * a place: the moon going down where the swell is coming from, a bank of sea
 * cloud lying along the horizon, lit on the side the sun is, and feathers of
 * ice so high up that they had the sun an hour ago. They run the one way, so
 * they close on a point, and that is what makes the sky as big as it is.
 */
function dawn() {
  const c = new THREE.Color();
  const e = new THREE.Color();
  const book = () => ({ pos: [], col: [] });
  const way = Math.atan2(SKY.sun.at[2], SKY.sun.at[0]);
  const at = (p, t, r0) => {
    const r = r0 / Math.sqrt(1 + t * t);
    return [Math.cos(p) * r, t * r, Math.sin(p) * r];
  };
  const fan = (b, p, hex, alpha) => {
    c.set(hex);
    for (let i = 1; i + 1 < p.length; i += 1) {
      for (const k of [0, i, i + 1]) {
        b.pos.push(...p[k]);
        b.col.push(c.r, c.g, c.b, Array.isArray(alpha) ? alpha[k] : alpha);
      }
    }
  };
  const veil = book();

  /* the moon, a day past full, and the seas on it */
  {
    const [p, t, r] = [Math.PI + 0.5, 0.36, 0.036];
    const disc = (du, dv, q, hex, alpha, R) => fan(veil, Array.from({ length: 30 }, (_, k) => {
      const a = (k / 30) * Math.PI * 2;
      return at(p + du + Math.cos(a) * q, t + dv + Math.sin(a) * q, R);
    }), hex, alpha);
    disc(0, 0, r * 1.5, 0xfff0dc, 0.1, RIM + 60);
    disc(0, 0, r, 0xfff4e4, 0.92, RIM + 58);
    for (const [u, v, q] of [[-0.3, 0.3, 0.3], [0.12, 0.42, 0.22], [0.36, 0.1, 0.24], [-0.42, -0.12, 0.2], [0.1, -0.02, 0.16], [-0.1, -0.5, 0.17]]) {
      disc(u * r, v * r, q * r, 0xc9cbdc, 0.6, RIM + 56);
    }
  }

  /* feathers, on a flat sheet far over the sea, looked up at */
  const RUN = Math.PI * 1.08;
  const high = (a, b) => {
    const x = Math.cos(RUN) * a - Math.sin(RUN) * b;
    const z = Math.sin(RUN) * a + Math.cos(RUN) * b;
    const l = Math.hypot(x, z, 1);
    const R = RIM + 50;
    return [(x / l) * R, R / l, (z / l) * R];
  };
  const warm = new THREE.Color(0xffd29a);
  const feather = (i, a, b, long, wide, sag, alpha, hex) => {
    const n = 16;
    const edge = (q, u) => {
      /* a round head, a body, and a tail drawn out to nothing */
      const w = wide * Math.min(1, Math.sqrt(u * 7)) * (1 - u) ** 0.8 * (1 + 0.5 * wash(u * 60, i * 40 + q * 9, 22, 37));
      return high(a + (u - 0.4) * long, b + sag * u * u + q * w);
    };
    for (let k = 0; k < n; k += 1) {
      /* close together round the head, or the round of it is a corner */
      const [u0, u1] = [(k / n) ** 1.8, ((k + 1) / n) ** 1.8];
      const f = (u) => alpha * (1 - 0.75 * u);
      fan(veil, [edge(-1, u0), edge(-1, u1), edge(1, u1), edge(1, u0)], hex, [f(u0), f(u1), f(u1), f(u0)]);
    }
  };
  for (let i = 0; i < 64; i += 1) {
    const b = (hash(i, 3, 31) - 0.5) * 9;
    const a = (hash(i, 5, 32) - 0.5) * 9;
    /* not right overhead, not down in the haze, and none seen end on: that is
     * a leaf and not a feather */
    const l = Math.hypot(a, b);
    if (l < 0.8 || l > 4.4 || Math.abs(b) < 0.42 * l) {
      continue;
    }
    const long = 1.6 + 3.4 * hash(i, 7, 33) ** 1.5;
    const wide = 0.05 + 0.13 * hash(i, 9, 34);
    const sag = 0.7 * (hash(i, 11, 35) - 0.5);
    const lit = 0.5 + 0.5 * Math.cos(Math.atan2(Math.sin(RUN) * a + Math.cos(RUN) * b, Math.cos(RUN) * a - Math.sin(RUN) * b) - way);
    const hex = e.set(0xe9e2f0).lerp(warm, lit).getHex();
    feather(i, a, b, long, wide, sag, 0.4, hex);
    feather(i + 100, a + 0.05, b - wide * 0.2, long * 0.8, wide * 0.5, sag * 0.8, 0.62, 0xfff4e2);
    /* hairs, combed out of the side of it */
    for (let k = 0; k < 3; k += 1) {
      const q = hash(i, k, 38);
      feather(i * 5 + k + 300, a + (q - 0.2) * long * 0.5, b + (k - 1) * wide * 1.9 + sag * 0.2, long * (0.35 + 0.4 * q), wide * 0.2, sag * 0.9, 0.5, hex);
    }
  }

  /* the sea cloud: a bank of it lying all along the edge, three deep, heaped
   * over and ruled off under, with the light along the tops */
  const heaps = (p, seed) => {
    let v = 0;
    for (const [w, k] of [[0.17, 1], [0.093, 0.6], [0.041, 0.3]]) {
      const n = Math.round((Math.PI * 2) / w);
      const q = (p / (Math.PI * 2)) * n;
      for (let j = -1; j <= 1; j += 1) {
        const c0 = Math.floor(q) + j;
        const at0 = c0 + 0.5 + 0.5 * (hash(((c0 % n) + n) % n, seed, 44) - 0.5);
        const size = 0.55 + 0.5 * hash(((c0 % n) + n) % n, seed, 45);
        const d = (q - at0) / size;
        if (Math.abs(d) < 1) {
          v = Math.max(v, k * (0.45 + 0.75 * hash(((c0 % n) + n) % n, seed, 46)) * Math.sqrt(1 - d * d));
        }
      }
    }
    /* there is not some of it everywhere */
    const gap = wash(Math.cos(p) * 60, Math.sin(p) * 60 + seed * 70, 34, seed);
    return v * Math.max(0.12, Math.min(1.15, 0.62 + 1.1 * gap));
  };
  const N = 540;
  for (const [row, base, up, seed] of [[0, 0.004, 0.062, 41], [1, 0.002, 0.04, 42], [2, 0, 0.021, 43]]) {
    const R = RIM + 44 - row * 6;
    for (let i = 0; i < N; i += 1) {
      const [p0, p1] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
      const [h0, h1] = [base + up * heaps(p0, seed), base + up * heaps(p1, seed)];
      const lit = 0.5 + 0.5 * Math.cos(p0 - way);
      const body = e.set([0x93a6cc, 0xa9adca, 0xc6b8c4][row]).lerp(new THREE.Color([0xe6ae88, 0xf2c296, 0xffd9a6][row]), lit ** 1.6).getHex();
      const top = e.set([0xc6d0e8, 0xd6d4e4, 0xe6d8d6][row]).lerp(new THREE.Color(0xfff0c8), lit).getHex();
      const rim = (h) => Math.max(-0.01, h - up * 0.16);
      fan(veil, [at(p0, -0.012, R), at(p1, -0.012, R), at(p1, rim(h1), R), at(p0, rim(h0), R)], body, 0.94);
      fan(veil, [at(p0, rim(h0), R), at(p1, rim(h1), R), at(p1, h1, R), at(p0, h0, R)], top, 0.94);
    }
  }
  /* what a lens sees that a wave has gone over: every other coast has its own
   * ground down there, and here it was the bare paper */
  for (let i = 0; i < 24; i += 1) {
    const [p0, p1] = [(i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2];
    for (const [t0, t1, hex] of [[-0.03, -0.3, 0x0d3f7c], [-0.3, -1.2, 0x08295a], [-1.2, -60, 0x05183c]]) {
      fan(veil, [at(p0, t0, RIM + 30), at(p1, t0, RIM + 30), at(p1, t1, RIM + 30), at(p0, t1, RIM + 30)], hex, 1);
    }
  }
  /* and the air over the water, which has the last word */
  for (let i = 0; i < 72; i += 1) {
    const [p0, p1] = [(i / 72) * Math.PI * 2, ((i + 1) / 72) * Math.PI * 2];
    const lit = (0.5 + 0.5 * Math.cos((p0 + p1) / 2 - way)) ** 1.5;
    const hex = e.set(0xc4b8cc).lerp(new THREE.Color(0xffe2ac), lit).getHex();
    fan(veil, [at(p0, -0.01, RIM + 20), at(p1, -0.01, RIM + 20), at(p1, 0.018, RIM + 20), at(p0, 0.018, RIM + 20)], hex, [0.75, 0.75, 0, 0]);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(veil.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(veil.col, 4));
  const m = new THREE.MeshBasicMaterial({
    vertexColors: true, fog: false, side: THREE.DoubleSide, transparent: true, depthWrite: false,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4( mat3( viewMatrix ) * transformed, 1.0 );\n  gl_Position = projectionMatrix * mvPosition;');
  };
  m.customProgramCacheKey = () => 'surfDawn';
  const o = new THREE.Mesh(g, m);
  o.name = 'dawn';
  o.frustumCulled = false;
  o.renderOrder = 5;
  return o;
}

/* ------------------------------------------------------------------ */
/* The lines                                                           */
/* ------------------------------------------------------------------ */

/*
 * THE SWELL, OUT TO WHERE IT COMES FROM. The water that is ridden is one wave
 * after another for six waves and as wide as the reef, and past it the sea was
 * flat, and out here past it is everything there is to look at. So the same
 * swell is drawn over that flat sea as long low ridges, in step with the waves
 * and at their speed: a lit front, a dark back, higher and lower as they do
 * come. They are gone where the real ones stand, and where the boats are,
 * because nothing floats on these. One draw, and a frame costs it nothing the
 * sea was not told already: its numbers are the sea's own.
 */
const LINES_VERT = `
attribute vec3 aAt;     /* which ridge, how far across it, how far along it */
uniform vec4 uSea;
uniform vec4 uReef;
uniform vec4 uBend;
uniform float uTall;
varying vec3 vW;
varying vec3 vL;        /* across, height, which */
float some( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }
void main() {
  float gap = uSea.z * 2.0;
  float run = uSea.x * uSea.w;
  float n = floor( run / gap );
  float who = mod( n - aAt.x, 211.0 );
  float z = aAt.z;
  float v = ( z * uReef.w - uBend.y ) / 100.0;
  float x = uReef.x + run - n * gap + aAt.x * gap - uBend.x * v * v / ( 1.0 + 0.12 * v * v );
  x += 26.0 * sin( z * 0.0011 + who * 1.7 ) + 60.0 * ( some( who ) - 0.5 );
  /* sets: three or four good ones and then less */
  float h = uTall * ( 0.62 + 0.38 * sin( who * 0.9 ) ) * ( 0.72 + 0.28 * sin( z * 0.0023 + who * 2.3 ) + 0.16 * sin( z * 0.0071 - who ) );
  h *= smoothstep( 520.0, 900.0, length( vec2( x, z ) ) );
  float s = aAt.y;
  float c = cos( s * 1.5708 );
  vec3 p = vec3( x + s * ( s > 0.0 ? 84.0 : 128.0 ), h * c * c - 0.1, z );
  vW = p;
  vL = vec3( s, h * c * c, who );
  /* a shade nearer than they are: the flat sea is drawn in facets that far
   * off, and stood up through them */
  float d = distance( p, cameraPosition );
  vec3 r = ( p - cameraPosition ) * ( 0.93 * ( d > ${WARP}.0 ? ( ${WARP}.0 + ${ROOM}.0 * ( 1.0 - ${WARP}.0 / d ) ) / d : 1.0 ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + r, 1.0 );
}
`;
const LINES_FRAG = `
precision highp float;
varying vec3 vW;
varying vec3 vL;
uniform sampler2D uPat;
uniform vec3 uDeep, uNavy, uBlue, uTeal, uSkyLow, uSunC;
${SEA_AIR}
float cut( float at, float v ) {
  float w = clamp( fwidth( v ) * 0.8, 0.002, 0.3 );
  return smoothstep( at - w, at + w, v );
}
void main() {
  float d = distance( vW, cameraPosition );
  vec4 a = texture2D( uPat, vW.xz * vec2( 0.0052, 0.0021 ) );
  vec4 b = texture2D( uPat, vW.xz * vec2( 0.021, 0.009 ) );
  float s = vL.x + ( a.g - 0.5 ) * 0.34 + ( b.g - 0.5 ) * 0.2;
  float high = clamp( vL.y / 5.0, 0.0, 1.0 );
  /* the front has the sun on it and the sky over the sun in it */
  float front = cut( 0.03, s ) * ( 1.0 - cut( 0.66, s ) );
  float bright = cut( 0.05, s ) * ( 1.0 - cut( 0.36, s ) );
  float back = ( 1.0 - cut( 0.03, s ) ) * cut( -0.62, s );
  float dark = ( 1.0 - cut( 0.0, s ) ) * cut( -0.3, s );
  vec3 col = mix( mix( uDeep, uNavy, 0.6 ), uDeep, dark );
  col = mix( col, mix( uBlue, uTeal, 0.55 ), front );
  col = mix( col, mix( uTeal, uSkyLow, 0.6 ), bright );
  col = mix( col, mix( uSunC, vec3( 1.0 ), 0.3 ), 0.9 * smoothstep( 500.0, 1100.0, d ) * cut( 0.05, s ) * ( 1.0 - cut( 0.15, s ) ) );
  float al = max( front * 0.7, max( bright * 0.86, max( back * 0.66, dark * 0.85 ) ) );
  /* under a quad it is water again: the colour of it is for far off */
  float off = smoothstep( 350.0, 1300.0, d );
  al *= 0.25 + 0.75 * off;
  al *= smoothstep( 0.03, 0.3, high ) * ( 1.0 - smoothstep( 3200.0, 5800.0, d ) );
  gl_FragColor = vec4( seaAir( col, vW ), al );
}
`;
function swell(low) {
  const nz = low ? 40 : 84;
  const across = low ? [-1, -0.45, 0, 0.3, 1] : [-1, -0.7, -0.45, -0.2, 0, 0.16, 0.36, 0.64, 1];
  const at = [];
  const idx = [];
  for (let k = -16; k <= 13; k += 1) {
    for (let j = 0; j <= nz; j += 1) {
      const q = (j / nz) * 2 - 1;
      for (const s of across) {
        at.push(k, s, Math.sign(q) * Math.abs(q) ** 1.6 * 5600);
      }
    }
  }
  const n = across.length;
  for (let k = 0; k < 30; k += 1) {
    for (let j = 0; j < nz; j += 1) {
      for (let i = 0; i + 1 < n; i += 1) {
        const a = (k * (nz + 1) + j) * n + i;
        idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(at.length), 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx);
  /* its numbers are pointed at the sea's own once there is a sea: the slots
   * have to be here from the start, because the first compile counts them */
  const v4 = () => ({ value: new THREE.Vector4() });
  const v3 = () => ({ value: new THREE.Vector3() });
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTall: { value: 6.4 }, uPat: { value: null }, uSea: v4(), uReef: v4(), uBend: v4(), uAir: v4(), uSun: v3(), uDeep: v3(), uNavy: v3(), uBlue: v3(), uTeal: v3(), uSkyLow: v3(), uSunC: v3(), uFogC: v3(), uSunAir: v3(),
    },
    vertexShader: LINES_VERT,
    fragmentShader: LINES_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    /* what is written beside the colour says what a thing is to the pen, and
     * under these it is still the sea */
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const o = new THREE.Mesh(g, m);
  o.name = 'swell';
  o.frustumCulled = false;
  o.renderOrder = 6;
  o.visible = false;
  return o;
}

/*
 * THE ENDS OF THE WAVES. The cloth a wave is made of stops a little past the
 * break, still as high as a man, and every other coast has rock there. Here
 * there is nothing to hide a cut end and a ship to look at it from. So each
 * end is carried on, sinking, until it is the flat sea: the sea's own shaders
 * with one line of them changed, its own numbers and its own paint, so no
 * join shows. It is made again when the sea is.
 */
const ENDS = [420, 660];
function ends(waves) {
  const src = waves.material.vertexShader;
  const was = /float z = c \+ 46\.0[^;]*;/;
  const out = 'vW = q.p;';
  if (!was.test(src) || !src.includes(out)) {
    return null;
  }
  const g0 = waves.geometry;
  const [col, row, reach] = ['aCol', 'aRow', 'aReach'].map((k) => g0.getAttribute(k).array);
  let nc = 1;
  while (row[nc] === row[0]) {
    nc += 1;
  }
  const rows = 14;
  const at = { c: [], r: [], q: [] };
  const idx = [];
  for (const s of [-1, 1]) {
    const from = at.c.length;
    for (let j = 0; j <= rows; j += 1) {
      const u = s < 0 ? 1 - j / rows : j / rows;
      for (let i = 0; i < nc; i += 1) {
        at.c.push(col[i]);
        at.r.push(s * (ENDS[0] + (ENDS[1] - ENDS[0]) * u));
        at.q.push(reach[i]);
      }
    }
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i + 1 < nc; i += 1) {
        const a = from + j * nc + i;
        const b = a + nc;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(at.c.length * 3), 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(at.c, 1));
  g.setAttribute('aRow', new THREE.Float32BufferAttribute(at.r, 1));
  g.setAttribute('aReach', new THREE.Float32BufferAttribute(at.q, 1));
  g.setAttribute('aWave', g0.getAttribute('aWave'));
  g.setIndex(idx);
  g.instanceCount = g0.instanceCount;
  const m = new THREE.ShaderMaterial({
    uniforms: waves.material.uniforms,
    vertexShader: src.replace(was, 'float z = aRow;').replace(out, `float ebb = 1.0 - smoothstep( ${ENDS[0]}.0, ${ENDS[1]}.0, abs( aRow ) );
  q.p.y = q.p.y * ebb - 0.12 * ( 1.0 - ebb );
  q.n = normalize( mix( vec3( 0.0, 1.0, 0.0 ), q.n, ebb ) );
  q.foam *= ebb;
  q.thin *= ebb;
  q.shade *= ebb;
  vW = q.p;`),
    fragmentShader: waves.material.fragmentShader,
  });
  const o = new THREE.Mesh(g, m);
  o.name = 'wave ends';
  o.frustumCulled = false;
  return o;
}

/* ------------------------------------------------------------------ */
/* The ship                                                            */
/* ------------------------------------------------------------------ */

/*
 * A SUPPORT SHIP, the kind that stands by a rig all winter: high at the bow,
 * white house forward, a long low working deck behind it, and a pad for a
 * helicopter built out over the stem on a frame. The pad is where the quads
 * go from, because there is nowhere else out here that is flat and stays
 * where it is. Everything of hers that is drawn is hit. She is filed as one
 * square of the map, or half of her would be another set of draws.
 */
function ship(S, B, low) {
  const T = S.turned(SHIP.x, 0, SHIP.z, Math.PI);
  const X = (u) => SHIP.x - u;
  const Z = (v) => SHIP.z - v;
  const at = (u, y, v) => [X(u), y, Z(v)];
  const box = (m, u0, y0, v0, u1, y1, v1, o) => B.box(m, X(u1), y0, Z(v1), X(u0), y1, Z(v0), o);
  const show = (m, u0, y0, v0, u1, y1, v1) => box(m, u0, y0, v0, u1, y1, v1, { solid: false });
  const hide = (u0, y0, v0, u1, y1, v1, name = 'ship') => B.hidden(X(u1), y0, Z(v1), X(u0), y1, Z(v0), 'wall', name);
  const rod = (m, a, b, r, seg = 6) => B.cyl(m, at(...a), at(...b), r, seg);
  const bar = (m, a, b, r, seg = 6) => {
    rod(m, a, b, r, seg);
    B.cap(m, at(...a), at(...b), r, { draw: false });
  };

  /* ---- the hull: how wide she is at the rail and at the water ---- */
  const AFT = 4.5;
  const FORE = 8.6;
  const full = (u) => {
    const t = Math.max(0, (u - 8) / (BOW - 8));
    const s = Math.max(0, (STERN + 6 - u) / 6);
    return 8.4 * (1 - t ** 2.7) * (1 - 0.06 * s);
  };
  const fine = (u) => {
    const t = Math.max(0, (u - 2) / (BOW - 2));
    return 8.1 * (1 - t ** 1.7) * (1 - 0.1 * Math.max(0, (STERN + 6 - u) / 6));
  };
  const rail = (u) => (u < 2 ? AFT + 1.15 : FORE + 1.15 + 1.5 * Math.max(0, (u - 14) / (BOW - 14)) ** 2);
  const skin = (u, y) => {
    /* flared: she is widest at the rail and the stem leans out over the sea */
    const k = Math.max(0, Math.min(1, y / rail(u))) ** 1.3;
    const t = Math.max(0, (u - 18) / (BOW - 18));
    return [u - 5.5 * t * t * (1 - Math.max(-0.35, Math.min(1, y / rail(u)))), y, mix(fine(u), full(u), k)];
  };
  const n = low ? 14 : 26;
  const cutAt = [];
  for (let i = 0; i <= n; i += 1) {
    cutAt.push(STERN + ((BOW - STERN) * i) / n);
  }
  const step = cutAt.reduce((a, u, i) => (Math.abs(u - 2) < Math.abs(cutAt[a] - 2) ? i : a), 0);
  cutAt[step] = 2;
  for (let i = 0; i < n; i += 1) {
    const [u0, u1] = [cutAt[i], cutAt[i + 1]];
    const lift = u0 < 2 ? 0 : 1;
    const top = (u) => (lift ? rail(Math.max(2.01, u)) : AFT + 1.15);
    const deck = lift ? FORE : AFT;
    const rows = [
      ['dhRoofRed', () => -5, () => 0.9], ['dhIron', () => 0.9, () => 1.35], ['dhOrange', () => 1.35, (u) => top(u) - 1.5],
      ['dhWhite', (u) => top(u) - 1.5, (u) => top(u) - 1.05], ['dhOrange', (u) => top(u) - 1.05, top],
    ];
    for (const s of [1, -1]) {
      const put = (m, p) => T.face(m, ...(s > 0 ? p : p.map(([a, b, c]) => [a, b, -c]).reverse()));
      for (const [m, lo, hi] of rows) {
        const [a, b, c, d] = [skin(u0, lo(u0)), skin(u1, lo(u1)), skin(u1, hi(u1)), skin(u0, hi(u0))];
        put(m, [a, b, c]);
        put(m, [a, c, d]);
      }
      /* the rail's top, and the inside of it down to the deck */
      const [a, b] = [skin(u0, top(u0)), skin(u1, top(u1))];
      const inn = (p, y) => [p[0], y, Math.max(0, p[2] - 0.24)];
      put('dhWhite', [a, b, inn(b, b[1]), inn(a, a[1])]);
      put('dhWhite', [inn(a, a[1]), inn(b, b[1]), inn(b, deck), inn(a, deck)]);
      put('dhShutter', [inn(a, deck), inn(b, deck), [b[0], deck, 0], [a[0], deck, 0]]);
      const w = Math.min(a[2], b[2]);
      const o = Math.max(a[2], b[2]);
      hide(u0, deck - 0.4, s > 0 ? Math.max(0, w - 0.3) : -o, u1, Math.min(a[1], b[1]), s > 0 ? o : -Math.max(0, w - 0.3), 'rail');
    }
    const w = Math.min(full(u0), full(u1));
    hide(u0, deck - 2.4, -w, u1, deck, w, 'deck');
    const f = Math.min(fine(u0), fine(u1));
    if (f > 0.3) {
      hide(u0, -5, -f, u1, deck - 2.4, f, 'hull');
    }
  }
  {
    /* her stern, square, and the step up to the foredeck */
    const [a, b] = [skin(STERN, -5), skin(STERN, AFT + 1.15)];
    const wl = skin(STERN, 0.9);
    T.face('dhRoofRed', [a[0], -5, -a[2]], [a[0], -5, a[2]], [a[0], 0.9, wl[2]], [a[0], 0.9, -wl[2]]);
    T.face('dhOrange', [a[0], 0.9, -wl[2]], [a[0], 0.9, wl[2]], [a[0], b[1], b[2]], [a[0], b[1], -b[2]]);
    T.face('dhWhite', [2, AFT, -8.3], [2, AFT, 8.3], [2, FORE + 1.15, 8.3], [2, FORE + 1.15, -8.3]);
    hide(STERN - 0.2, 0, -8, STERN + 0.2, AFT + 1.15, 8, 'stern');
    /* tyres, because she comes alongside things */
    for (let i = 0; i < 7; i += 1) {
      for (const s of [1, -1]) {
        rod('dhIron', [-33 + i * 7.5, 2.7, s * 8.3], [-33 + i * 7.5, 2.7, s * 8.72], 0.72, low ? 7 : 12);
      }
    }
  }

  /* ---- the house ---- */
  const wall = 'dhWhite';
  box(wall, 3.4, FORE, -7.2, 19.6, FORE + 3.1, 7.2, { name: 'house' });
  box(wall, 5, FORE + 3.1, -6.6, 19, FORE + 6.1, 6.6, { name: 'house' });
  const by = FORE + 6.1;
  box(wall, 8, by, -7.6, 18.4, by + 1.05, 7.6, { name: 'bridge' });
  box('dhWindow', 8.25, by + 1.05, -7.35, 18.6, by + 2.4, 7.35, { name: 'bridge' });
  box(wall, 7.6, by + 2.4, -8, 19.3, by + 2.95, 8, { name: 'bridge' });
  const roof = by + 2.95;
  for (let i = 0; i < 9; i += 1) {
    const v = -7.35 + (i * 14.7) / 8;
    show(wall, 18.55, by + 1.05, v - 0.09, 18.72, by + 2.4, v + 0.09);
  }
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i += 1) {
      const u = 8.4 + i * 2.5;
      show(wall, u - 0.09, by + 1.05, s > 0 ? 7.3 : -7.45, u + 0.09, by + 2.4, s > 0 ? 7.45 : -7.3);
    }
    /* cabins, and the boat nobody wants to need */
    for (let i = 0; i < 6; i += 1) {
      const u = 5.2 + i * 2.5;
      show('dhWindow', u - 0.42, FORE + 1.3, s > 0 ? 7.16 : -7.24, u + 0.42, FORE + 2.15, s > 0 ? 7.24 : -7.16);
      if (i > 3) {
        show('dhWindow', u - 0.42, FORE + 4.2, s > 0 ? 6.56 : -6.64, u + 0.42, FORE + 5.05, s > 0 ? 6.64 : -6.56);
      }
    }
    const v = s * 8;
    B.cap('dhOrange', at(7.2, FORE + 4.4, v), at(12.8, FORE + 4.4, v), 1.12, { name: 'lifeboat' });
    show('dhOrange', 7.6, FORE + 5.1, v - 0.5, 9.6, FORE + 5.95, v + 0.5);
    show('dhWindow', 7.55, FORE + 5.45, v - 0.42, 9.65, FORE + 5.75, v + 0.42);
    for (const u of [6.6, 13.4]) {
      bar(wall, [u, FORE + 3.1, s * 6.7], [u, FORE + 6.4, s * 7], 0.13);
      bar(wall, [u, FORE + 6.4, s * 7], [u, FORE + 6.2, s * 8.3], 0.11);
    }
  }
  for (let i = 0; i < 4; i += 1) {
    show('dhWindow', 18.96, FORE + 4.2, -5.4 + i * 3.1, 19.05, FORE + 5.05, -4.5 + i * 3.1);
  }
  /* funnels, either side, and what is up the mast */
  for (const v of [-4.6, 4.6]) {
    box('dhOrange', 4.6, FORE + 6.1, v - 1.1, 7.4, roof + 1.8, v + 1.1, { name: 'funnel' });
    box('dhIron', 4.5, roof + 1.8, v - 1.2, 7.5, roof + 2.5, v + 1.2, { name: 'funnel' });
    box(wall, 4.55, roof + 0.3, v - 1.15, 7.45, roof + 0.9, v + 1.15, { solid: false });
  }
  bar(wall, [11, roof, 0], [11, roof + 9.4, 0], 0.26, 8);
  bar(wall, [9.4, roof, 0], [10.9, roof + 5.4, 0], 0.13);
  for (const [y, w] of [[3.2, 2.7], [6, 1.9]]) {
    bar(wall, [11, roof + y, -w], [11, roof + y, w], 0.1);
  }
  box(wall, 11.1, roof + 3.5, -1.5, 11.45, roof + 3.85, 1.5, { name: 'radar' });
  box('dhIron', 11.0, roof + 6.3, -1, 11.3, roof + 6.55, 1, { name: 'radar' });
  for (const [u, v, r] of [[14.6, 4.6, 1.05], [14.6, -4.6, 0.72], [16.6, -5.6, 0.5]]) {
    B.cyl(wall, at(u, roof, v), at(u, roof + r * 1.1, v), r * 0.45, 8);
    B.ball(wall, X(u), roof + r * 1.7, Z(v), r, 1);
    B.cap(wall, at(u, roof, v), at(u, roof + r * 1.7, v), r * 0.9, { draw: false });
  }
  /* a line of flags from the masthead to the stern, for the day it is */
  {
    const [a, b] = [[11, roof + 9.2, 0], [-37, AFT + 7.6, 0]];
    B.wire('dhWire', at(...a), at(...b), 2.4, 0.03);
    B.cap('dhWire', at(...a), at(11 - 24, (a[1] + b[1]) / 2 - 2.4, 0), 0.05, { draw: false });
    B.cap('dhWire', at(11 - 24, (a[1] + b[1]) / 2 - 2.4, 0), at(...b), 0.05, { draw: false });
    bar(wall, [-37, AFT, 0], [-37, AFT + 7.8, 0], 0.14);
    const k = low ? 12 : 26;
    for (let i = 1; i < k; i += 1) {
      const q = i / k;
      const u = mix(a[0], b[0], q);
      const y = mix(a[1], b[1], q) - 2.4 * 4 * q * (1 - q);
      const m = ['dhRed', 'dhYellow', 'dhWhite', 'dhTeal', 'dhNavy', 'dhSakura'][i % 6];
      const f = [[u, y, 0.02], [u - 0.62, y, 0.02], [u - 0.31, y - 0.85, 0.02]];
      T.face(m, ...f);
      T.face(m, ...[...f].reverse());
    }
  }

  /* ---- the pad ---- */
  const { u: du, r: dr, y: dy } = DECK;
  const eight = (r) => Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    return [du + Math.cos(a) * r, Math.sin(a) * r];
  });
  B.poly('dhShutter', wall, eight(dr).map(([u, v]) => [X(u), Z(v)]), dy - 0.5, dy);
  const ap = dr * Math.cos(Math.PI / 8);
  for (const [a, b] of [[1, 0.414], [0.414, 1], [0.72, 0.72], [0.88, 0.56], [0.56, 0.88]]) {
    hide(du - ap * a, dy - 0.5, -ap * b, du + ap * a, dy, ap * b, 'pad');
  }
  const E = eight(dr);
  const N = eight(dr + 1.5);
  for (let k = 0; k < 8; k += 1) {
    const j = (k + 1) % 8;
    /* the net round it, tipped up, and the frame that carries the net */
    const q = [[E[k][0], dy - 0.12, E[k][1]], [N[k][0], dy + 0.12, N[k][1]], [N[j][0], dy + 0.12, N[j][1]], [E[j][0], dy - 0.12, E[j][1]]];
    T.face('dhNet', ...q);
    T.face('dhNet', ...[...q].reverse());
    rod(wall, [N[k][0], dy + 0.14, N[k][1]], [N[j][0], dy + 0.14, N[j][1]], 0.07, 5);
    B.cap('dhNet', at((E[k][0] + N[k][0]) / 2, dy - 0.02, (E[k][1] + N[k][1]) / 2), at((E[j][0] + N[j][0]) / 2, dy - 0.02, (E[j][1] + N[j][1]) / 2), 0.4, { draw: false });
    /* lamps round the edge, and the legs */
    B.ball(k % 2 ? 'dhYellow' : 'dhTeal', X(E[k][0] * 0.985 + du * 0.015), dy + 0.08, Z(E[k][1] * 0.985), 0.13, 1);
    if (Math.abs(E[k][1]) > 5) {
      const w = full(Math.min(BOW - 5, E[k][0]));
      bar(wall, [E[k][0] * 0.9 + du * 0.1, dy - 0.4, E[k][1] * 0.9], [Math.min(BOW - 6, E[k][0] * 0.6 + du * 0.4), FORE, Math.sign(E[k][1]) * Math.min(w - 0.6, 5)], 0.2, 8);
    }
  }
  for (const u of [24, 31, 37]) {
    bar(wall, [u, FORE, 0], [u, dy - 0.4, 0], 0.26, 8);
  }
  bar(wall, [24, FORE + 0.3, 0], [37, dy - 0.6, 0], 0.13);
  /* its paint: the ring, and the letter */
  const ring = (r0, r1, m, y) => {
    const k = low ? 20 : 40;
    for (let i = 0; i < k; i += 1) {
      const [a, b] = [(i / k) * Math.PI * 2, ((i + 1) / k) * Math.PI * 2];
      const p = (r, t) => [du + Math.cos(t) * r, y, Math.sin(t) * r];
      T.face(m, p(r0, b), p(r1, b), p(r1, a), p(r0, a));
    }
  };
  ring(3.5, 4.0, 'dhYellow', dy + 0.035);
  for (const [u0, v0, u1, v1] of [[-1.5, -1.25, 1.5, -0.75], [-1.5, 0.75, 1.5, 1.25], [-0.25, -0.75, 0.25, 0.75]]) {
    T.face('dhLine', [du + u0, dy + 0.035, v0], [du + u0, dy + 0.035, v1], [du + u1, dy + 0.035, v1], [du + u1, dy + 0.035, v0]);
  }
  {
    const o = E.map(([u, v]) => [mix(du, u, 0.985), dy + 0.03, v * 0.985]);
    const i = E.map(([u, v]) => [mix(du, u, 0.955), dy + 0.03, v * 0.955]);
    for (let k = 0; k < 8; k += 1) {
      const j = (k + 1) % 8;
      T.face('dhLine', i[j], o[j], o[k], i[k]);
    }
  }

  /* ---- the foredeck under it: winch, chain, and the anchor she is on ---- */
  box('dhShutter', 33.4, FORE, -1.6, 35.4, FORE + 1.3, 1.6, { name: 'winch' });
  rod('dhIron', [34.4, FORE + 1, -2.1], [34.4, FORE + 1, 2.1], 0.62, 10);
  B.cap('dhIron', at(40.2, 8, 0), at(62, -6, 0), 0.12, { name: 'chain' });

  /* ---- the working deck ---- */
  const timber = low ? 1 : 5;
  for (let i = 0; i < timber; i += 1) {
    const w = 11 / timber;
    show('dhTimber', -37 + (i % 2) * 0.2, AFT + 0.02, -5.5 + i * w + 0.06, 0.6, AFT + 0.1, -5.5 + (i + 1) * w - 0.06);
  }
  const can = (m, u, v, y, l = 6.1) => {
    box(m, u - l / 2, y, v - 1.22, u + l / 2, y + 2.6, v + 1.22, { name: 'container' });
    if (!low) {
      for (let i = 0; i < 9; i += 1) {
        for (const s of [1, -1]) {
          show(m, u - l / 2 + 0.3 + i * (l / 9), y + 0.2, s > 0 ? v + 1.2 : v - 1.28, u - l / 2 + 0.52 + i * (l / 9), y + 2.4, s > 0 ? v + 1.28 : v - 1.2);
        }
      }
    }
  };
  can('dhTeal', -4.2, -4.6, AFT + 0.1);
  can('dhNavy', -4.2, -4.6, AFT + 2.7);
  can('dhYellow', -11, -4.6, AFT + 0.1);
  can('dhSakura', -4.2, 1.2, AFT + 0.1, 5);
  /* the crane, its hook over the side the skis go in by */
  bar('dhYellow', [-19, AFT, -5.4], [-19, AFT + 7.4, -5.4], 0.85, 10);
  box('dhYellow', -20.3, AFT + 7.4, -6.6, -17.7, AFT + 9.4, -4.2, { name: 'crane' });
  show('dhWindow', -20.36, AFT + 8, -6.2, -20.28, AFT + 9.1, -4.6);
  bar('dhYellow', [-19.8, AFT + 8.8, -5.2], [-28, AFT + 14, 3.4], 0.42, 8);
  bar('dhYellow', [-28, AFT + 14, 3.4], [-31, AFT + 13.2, 8.6], 0.28, 7);
  B.cap('dhIron', at(-31, AFT + 13.2, 8.6), at(-31, AFT + 6.6, 8.6), 0.05, { name: 'fall' });
  /* skis, on the hook and in their cradles; boards in a rack along the rail */
  const ski = (m, u, y, v, turn) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const K = S.turned(X(u), y, Z(v), Math.PI + turn);
    K.box('dhWhite', -1.45, 0, -0.5, 1.05, 0.42, 0.5, true);
    K.face('dhWhite', [1.05, 0, 0.5], [1.7, 0.3, 0], [1.05, 0.42, 0.5]);
    K.face('dhWhite', [1.05, 0, -0.5], [1.05, 0.42, -0.5], [1.7, 0.3, 0]);
    K.face(m, [1.05, 0.42, -0.5], [1.05, 0.42, 0.5], [1.7, 0.3, 0]);
    K.box(m, -1.3, 0.42, -0.36, 1.0, 0.62, 0.36);
    K.box('dhIron', -1.25, 0.62, -0.24, 0.1, 0.92, 0.24);
    K.box(m, 0.3, 0.62, -0.26, 0.9, 1.0, 0.26);
    K.box('dhIron', 0.3, 1.0, -0.42, 0.44, 1.1, 0.42);
    const r = Math.abs(c) * 1.4 + Math.abs(s) * 0.5;
    const q = Math.abs(s) * 1.4 + Math.abs(c) * 0.5;
    hide(u - r, y, v - q, u + r, y + 1, v + q, 'ski');
  };
  ski('dhRed', -31, AFT + 5.6, 8.6, 0.3);
  ski('dhTeal', -26, AFT + 0.35, 4.4, 0.05);
  ski('dhYellow', -30.4, AFT + 0.35, 4.3, -0.04);
  ski('dhNavy', -34.6, AFT + 0.35, 2.2, 0.06);
  const BOARD = ['dhYellow', 'dhWhite', 'dhSakura', 'dhTeal', 'dhOrange', 'dhWhite', 'dhRed', 'dhLime', 'dhWhite', 'dhNavy'];
  for (let i = 0; i < (low ? 7 : 14); i += 1) {
    const u = -9.4 - i * 0.62;
    const K = S.turned(X(u), AFT + 0.1, Z(6.9), Math.PI);
    const l = 2.7 + 0.5 * hash(i, 2, 51);
    const w = 0.26;
    const line = [[-0.06, 0], [-0.03, 0.6], [0.0, 1.5], [0.02, l - 0.5], [0.03, l]];
    const wide = [0.1, w, w * 1.05, w * 0.72, 0.02];
    for (let q = 0; q + 1 < line.length; q += 1) {
      const [a, b] = [line[q], line[q + 1]];
      for (const s of [0.04, -0.04]) {
        const f = [[a[0] * 2 + s, a[1], -wide[q]], [b[0] * 2 + s, b[1], -wide[q + 1]], [b[0] * 2 + s, b[1], wide[q + 1]], [a[0] * 2 + s, a[1], wide[q]]];
        K.face(BOARD[i % 10], ...(s > 0 ? f : [...f].reverse()));
      }
    }
  }
  hide(-9.2 - (low ? 7 : 14) * 0.62, AFT, 6.6, -9.1, AFT + 2.9, 7.2, 'boards');

  /* ---- rails, wherever there is an edge somebody could walk off ---- */
  const fence = (pts, y) => {
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const [a, b] = [pts[i], pts[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = Math.max(1, Math.round(l / (low ? 4 : 1.9)));
      for (let q = 0; q <= k; q += 1) {
        const [u, v] = [mix(a[0], b[0], q / k), mix(a[1], b[1], q / k)];
        rod(wall, [u, y, v], [u, y + 1.05, v], 0.035, 4);
      }
      for (const h of low ? [1.05] : [0.55, 1.05]) {
        rod(wall, [a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.035, 4);
      }
      hide(Math.min(a[0], b[0]) - 0.06, y, Math.min(a[1], b[1]) - 0.06, Math.max(a[0], b[0]) + 0.06, y + 1.1, Math.max(a[1], b[1]) + 0.06, 'fence');
    }
  };
  fence([[8, 7.9], [7.7, 7.9], [7.7, -7.9]], roof);
  fence([[7.7, 7.9], [19.2, 7.9], [19.2, -7.9], [7.7, -7.9]], roof);
  fence([[18.9, 6.5], [14.2, 6.5]], FORE + 6.1);

  return { X, Z, AFT, FORE, roof, by, at };
}

/* Whether this is a computer on Low: `horizon` is not told. */
let plain = false;

function place({ low }) {
  plain = low;
  const B = new Pole();
  B.people = [];
  B.pines = [];
  B.rocks = [];
  /* the bottom: it is all there is under anybody */
  const { bed } = real;
  const D = sheet(bed.d, bed.n, bed.n, 1);
  const floor = (x, z) => {
    const i = Math.floor(((x - bed.x0) / bed.size) * bed.n);
    const j = Math.floor(((z - bed.z0) / bed.size) * bed.n);
    if (i < 0 || j < 0 || i >= bed.n || j >= bed.n) {
      return DEEP;
    }
    const v = D[j * bed.n + i] / 255;
    return Math.max(DEEP, -v * v * 40);
  };
  const ground = {
    floor, kind: () => 0, houses: [], walls: [],
  };
  const S = new Shore(ground, B, { low, seed: 4128 });
  const { R } = S;
  const cell = cellAt(SHIP.x, SHIP.z);
  let deck = null;
  B.inChunk(cell, () => {
    deck = ship(S, B, low);
  });

  /* ---- who has come ---- */
  const {
    X, Z, AFT, FORE, roof,
  } = deck;
  const watch = (x, z) => Math.atan2(20 - z, 10 - x);
  const wear = {
    tops: ['dhNavy', 'dhOrange', 'dhYellow', 'dhTeal', 'dhRed', 'dhIron', 'dhWhite', 'dhOrange'], legs: ['dhNavy', 'dhIron', 'dhPole', 'dhTimberDark'], hats: 0.25, cold: true,
  };
  const stand = (u, v, y, name = 'stand') => {
    const [x, z] = [X(u), Z(v)];
    S.folk(x, z, watch(x, z) + R.range(-0.3, 0.3), name, { ...wear, y });
  };
  B.inChunk(cell, () => {
    for (let i = 0; i < 13; i += 1) {
      stand(-1.5 - i * 0.62 - (i > 11 ? 9 : 0), 7.1 + (i % 2) * 0.15, AFT + 0.1, ['look', 'stand', 'cheer', 'stand', 'look'][i % 5]);
    }
    for (const [u, v, pose] of [[17.6, 7, 'look'], [15.8, 7.1, 'stand'], [12.9, 7, 'cheer'], [10.2, 7.1, 'stand'], [18.4, 3.4, 'stand'], [18.3, 1.2, 'look']]) {
      stand(u, v, roof, pose);
    }
    for (const [u, v, pose] of [[23.6, 6.9, 'stand'], [21.8, 7.1, 'look'], [26.4, 6.1, 'stand'], [28.2, 5.6, 'cheer'], [35.8, 2.6, 'stand']]) {
      stand(u, v, FORE, pose);
    }
    /* two of them with the long lenses, on the roof of the bridge */
    for (const [u, v] of [[16.7, 6.3], [14, 6.5]]) {
      const [x, z] = [X(u), Z(v)];
      const a = watch(x, z);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      for (let k = 0; k < 3; k += 1) {
        B.cyl('dhIron', [x + Math.cos(a + k * 2.094) * 0.42, roof, z + Math.sin(a + k * 2.094) * 0.42], [x, roof + 1.42, z], 0.018, 4);
      }
      B.cyl('dhIron', [x - c * 0.22, roof + 1.5, z - s * 0.22], [x + c * 0.1, roof + 1.5, z + s * 0.1], 0.075, 7);
      B.cyl('dhWhite', [x + c * 0.1, roof + 1.5, z + s * 0.1], [x + c * 0.8, roof + 1.54, z + s * 0.8], 0.06, 8, 0.1);
      B.hidden(x - 0.3, roof, z - 0.3, x + 0.3, roof + 1.6, z + 0.3, 'wall', 'camera');
      S.folk(x - c * 0.55, z - s * 0.55, a, 'look', { ...wear, y: roof });
    }
  });
  for (const [u, v, y] of [[-12, 4.6, AFT], [-14.5, 3.4, AFT], [-16.4, 5, AFT], [-20.5, 6.6, AFT], [-22.6, 6.4, AFT], [-23.8, 7, AFT], [-10, 0.6, AFT], [-13.6, 0.2, AFT], [12, 4.4, roof], [16.6, 0.2, roof], [-34, 6.6, AFT], [-28.4, 7, AFT]]) {
    B.people.push({ x: X(u), y: y + (y === AFT ? 0.1 : 0), z: Z(v), cheer: R.chance(0.35) });
  }
  for (const p of B.people) {
    B.cap('dhNavy', [p.x, p.y + 0.24, p.z], [p.x, p.y + 1.5, p.z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
  }

  /* ---- on the water ---- */
  const BELL = [266, 370];
  const fleet = [
    { kind: 'bell', x: BELL[0], z: BELL[1], yaw: 0.4 },
    { kind: 'cruiser', x: 452, z: 402, yaw: 3.6, paint: 0 },
    { kind: 'cruiser', x: 556, z: 446, yaw: 2.6, paint: 2 },
    { kind: 'ship', x: 720, z: 570, yaw: 2.9, paint: 1 },
    { kind: 'rib', x: 322, z: 392, yaw: 4.2, paint: 1 },
    { kind: 'rib', x: 404, z: 378, yaw: 3.9, paint: 2 },
    { kind: 'rib', x: 120, z: 404, yaw: 5.2, paint: 0 },
    { kind: 'ski', x: 330, z: 350, roam: { r: 30, speed: 7 } },
    { kind: 'ski', x: 214, z: 336, roam: { r: 26, speed: 6 } },
    { kind: 'ski', x: -330, z: 60, roam: { r: 40, speed: 8 } },
    { kind: 'ski', x: -300, z: -150, roam: { r: 34, speed: 7 } },
    { kind: 'sitter', x: 82, z: 338, yaw: 3.4, paint: 0 },
    { kind: 'sitter', x: 68, z: 350, yaw: 3.1, paint: 3 },
    { kind: 'sitter', x: 91, z: 356, yaw: 3.6, paint: 4 },
  ];
  for (let i = 0; i < (low ? 7 : 16); i += 1) {
    const near = i % 3 === 0;
    fleet.push({ kind: 'kelp', x: (near ? 200 : 380) + (near ? 330 : 420) * hash(i, 1, 61), z: (near ? 384 : 486) + (near ? 40 : 130) * hash(i, 2, 61), yaw: 0.2 * (hash(i, 3, 61) - 0.5) });
  }
  for (let i = 0; i < (low ? 6 : 15); i += 1) {
    const by = i % 3 === 0;
    fleet.push({
      kind: 'gull', x: (by ? BELL[0] : SHIP.x - 24) + R.range(-34, 34), z: (by ? BELL[1] : SHIP.z - 20) + R.range(-26, 26), yaw: 0, paint: i % 2, fly: (by ? 10 : 19) + ((i * 7) % 11) * 2, roam: { r: R.range(16, 40), speed: R.range(6, 9) },
    });
  }

  /* the far swell is told what the sea is told, and told again when the day's
   * size is changed, because the sea is made again then */
  let sea = null;
  let lines = null;
  let clouds = null;
  const frame = (map) => {
    if (!lines) {
      lines = map.scene.getObjectByName('swell');
      const c = map.scene.getObjectByName('comicCumulus');
      clouds = c ? c.parent : null;
      if (clouds) {
        clouds.scale.set(1, 0.36, 1);
        clouds.rotation.y = 1.2;
      }
    }
    if (lines && (!sea || !sea.parent || !sea.parent.parent)) {
      sea = map.scene.getObjectByName('waves');
      if (sea) {
        const mine = lines.material.uniforms;
        for (const [k, u] of Object.entries(sea.material.uniforms)) {
          if (mine[k]) {
            mine[k].value = u.value;
          }
        }
        lines.visible = true;
        const o = ends(sea);
        if (o) {
          /* it goes when the sea it hangs from does */
          sea.add(o);
          sea.geometry.addEventListener('dispose', () => {
            o.geometry.dispose();
            o.material.dispose();
          });
        }
      }
    }
  };
  const eyes = [];
  for (let z = -200; z < 260; z += 30) {
    eyes.push({ x: z * 0.4, z, hx: 0, hz: 0 });
  }
  return {
    B, parts: B.P.list || B.P.parts || [], ground, spawn: { x: PAD.x, y: DECK.y, z: PAD.z, deg: 322 }, watch: eyes, people: B.people, fleet, frame, draw: (kit) => S.draw(kit, low),
  };
}

const BANK = {
  id: ID,
  name: 'Hundred Mile Bank',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real,
  place,
  horizon: () => {
    const o = dawn();
    const far = swell(plain);
    o.add(far);
    o.geometry.addEventListener('dispose', () => {
      far.geometry.dispose();
      far.material.dispose();
    });
    return o;
  },
  air: { near: 900, far: 16000 },
  cull: 1500,
  sea: {
    sky: { sunColor: 0xffd68c, low: 0x7ea9dc, high: 0x2458a8, mist: 0.05, near: 900, far: 15000 },
    ink: { deep: 0x05183c, navy: 0x0a2f68, blue: 0x10509a, teal: 0x1a80b8, green: 0x54b8cc, glow: 0xffe8ac, foam: 0xfff6e4, foamShade: 0x9db6e0, line: 0x081630 },
    bed: { dye: 0.17, surge: 0.7, edge: 1.5, foam: 0.5, shoal: 0x1b6fa8, shoalLit: 0x45abc6, coral: 0x2c5c4c, floor: 0x86b4a2 },
  },
  light: {
    points: [[330, 15, 456], [347, 20, 452], [378, 7, 452], [266, 5, 370]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 40, mist: 0.05,
  },
  cardLens: { eye: [277, 5, 382], at: [255, 8, 340] },
  attract: { at: [230, 34, 300], wide: 190, deep: 170 },
};

export const CARD_LENS = BANK.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(BANK, shell, onProgress, options);
