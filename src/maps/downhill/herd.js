/*
 * herd.js: the animals beside a downhill track, and what they make of you. A
 * cow takes her head out of the grass and watches you all the way past, sheep
 * get out of the way together, and a deer is off into the trees in great
 * leaps with its tail up.
 *
 * ONE KIND ON A HILL, one mesh for all of it: a body, a neck, a head, four
 * legs and a tail, each turned about its own joint by the vertex shader from
 * eight numbers an animal has. Where they stand is the track's own file's
 * (real/hill.js beast), with the solid of each as it stands there.
 *
 * ACROSS THE TRACK. In some woods a stag stands in the open beside a straight,
 * hears you, and goes over the whole track in one leap, tape and all, well out
 * in front of you (crossingsOf). It is there in the first run and in about one
 * of two after that, and a film of the run has it where it was. Nobody meets
 * it: it is over more than half a second before a rider is there, and with a quad
 * up there is none.
 *
 * THEY MOVE FOR A RIDER AND NOT FOR A QUAD. A rider never leaves the track and
 * cannot touch one. A quad can, and what it meets has to be where it is seen
 * to be: while one is up they stay as they were put, but for the tail.
 *
 * For the latency rule: the triangles were in the map's own mesh before, about
 * as many. Now they are a draw of their own, and only while one of them is
 * near and ahead of the lens; the numbers are sent only then.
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
import { cel } from '../city/vendored/core/toon.js';
import { inside } from './runners.js';
import { legAt, pointAt } from './course.js';

/* What an animal's own colour is painted with, in the shader. */
const COAT = [1, 1, 0];
const PINK = [0.62, 0.3, 0.27];
const HOOF = [0.045, 0.035, 0.035];
const INK = [0.012, 0.01, 0.014];
const PALE = [0.8, 0.74, 0.62];
const BONE = [0.62, 0.52, 0.36];
const BRASS = [0.85, 0.5, 0.06];
const DARK = [0.05, 0.042, 0.046];
const WOOL = [0.78, 0.72, 0.6];

/* The joints: what a vertex goes with. */
const [BODY, NECK, HEAD, FORE, HIND, TAIL, ANTLER] = [0, 1, 2, 3, 5, 7, 8];

/* A mesh of tubes. */
class Skin {
  constructor(low) {
    this.low = low;
    this.pos = [];
    this.col = [];
    this.joint = [];
    this.index = [];
  }

  /*
   * A tube through `rings`, each [x, y, z, up, side, colour]: how far it is
   * from the middle to the top of it and to its side. `lump` makes wool of it.
   */
  tube(joint, rings, seg, colour, lump = 0) {
    const n = this.low ? Math.max(4, Math.round(seg * 0.6)) : seg;
    const from = this.pos.length / 3;
    const t = new THREE.Vector3();
    const s = new THREE.Vector3();
    const u = new THREE.Vector3();
    const Z = new THREE.Vector3(0, 0, 1);
    rings.forEach((r, i) => {
      const a = rings[Math.max(0, i - 1)];
      const b = rings[Math.min(rings.length - 1, i + 1)];
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      /* to the side of the way it goes: z, unless that is where it goes */
      s.copy(Math.abs(t.z) > 0.8 ? u.set(1, 0, 0) : Z).addScaledVector(t, -s.dot(t)).normalize();
      u.crossVectors(s, t);
      for (let k = 0; k < n; k += 1) {
        const w = (k / n) * Math.PI * 2;
        const f = 1 + (lump ? lump * ((k + i) % 2 ? 1 : -1) : 0);
        const [c, d] = [Math.cos(w) * r[3] * f, Math.sin(w) * r[4] * f];
        this.pos.push(r[0] + u.x * c + s.x * d, r[1] + u.y * c + s.y * d, r[2] + u.z * c + s.z * d);
        this.col.push(...(r[5] || colour));
        this.joint.push(joint);
        if (i) {
          const [p, q] = [from + (i - 1) * n + k, from + (i - 1) * n + ((k + 1) % n)];
          this.index.push(p, q, p + n, q, q + n, p + n);
        }
      }
    });
    for (const i of [0, rings.length - 1]) {
      const r = rings[i];
      const at = this.pos.length / 3;
      this.pos.push(r[0], r[1], r[2]);
      this.col.push(...(r[5] || colour));
      this.joint.push(joint);
      for (let k = 0; k < n; k += 1) {
        const [p, q] = [from + i * n + k, from + i * n + ((k + 1) % n)];
        this.index.push(...(i ? [at, p, q] : [at, q, p]));
      }
    }
  }

  /* the same on the left and on the right */
  both(joint, rings, seg, colour) {
    for (const v of [1, -1]) {
      this.tube(joint, rings.map(([x, y, z, ...r]) => [x, y, z * v, ...r]), seg, colour);
    }
  }

  legs(joint, rings, seg, colour) {
    [1, -1].forEach((v, i) => {
      this.tube(joint + i, rings.map(([x, y, z, ...r]) => [x, y, z * v, ...r]), seg, colour);
    });
  }

  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aJoint', new THREE.Float32BufferAttribute(this.joint, 1));
    g.setIndex(this.index);
    g.computeVertexNormals();
    return g;
  }
}

/*
 * THE KINDS. `at` is where each joint turns, `down` a head in the grass:
 * [the neck's turn, the head's], `rest` the same of one that only stands
 * there, and then how it goes when it goes: `wary`
 * how near a rider is when it looks up, m; `far` how far it runs, `pace` how
 * fast, m/s, `stride` how long a leap is and `hop` how high.
 */
const KINDS = {
  cow: {
    at: { neck: [0.58, 1.12], head: [1.12, 1.6], fore: [0.5, 0.95, 0.17], hind: [-0.62, 1, 0.18], tail: [-0.88, 1.3] },
    down: [-1.9, 1.5],
    rest: [-0.3, 0.2],
    wary: 34,
    far: 0,
    build(S) {
      S.tube(BODY, [[-0.93, 1.2, 0, 0.09, 0.09], [-0.86, 1.14, 0, 0.26, 0.21], [-0.62, 1.07, 0, 0.36, 0.3], [-0.2, 1, 0, 0.42, 0.37], [0.2, 1.01, 0, 0.41, 0.35], [0.52, 1.06, 0, 0.38, 0.27], [0.74, 1.08, 0, 0.27, 0.19], [0.83, 1.1, 0, 0.1, 0.09]], 14, COAT);
      S.tube(NECK, [[0.4, 1.04, 0, 0.34, 0.2], [0.66, 1.19, 0, 0.31, 0.16], [0.9, 1.4, 0, 0.225, 0.13], [1.1, 1.57, 0, 0.16, 0.115]], 10, COAT);
      S.tube(HEAD, [[1, 1.62, 0, 0.09, 0.09, COAT], [1.1, 1.65, 0, 0.17, 0.145, COAT], [1.23, 1.56, 0, 0.165, 0.138, PALE], [1.38, 1.45, 0, 0.125, 0.1, PALE], [1.47, 1.38, 0, 0.12, 0.112, PINK], [1.55, 1.33, 0, 0.07, 0.075, PINK]], 10, COAT);
      S.both(HEAD, [[1.2, 1.65, 0.115, 0.03, 0.03], [1.22, 1.65, 0.15, 0.022, 0.024]], 6, INK);
      S.both(HEAD, [[1.51, 1.41, 0.04, 0.016, 0.022], [1.535, 1.4, 0.062, 0.013, 0.016]], 4, INK);
      S.both(HEAD, [[1.07, 1.66, 0.09, 0.05, 0.03], [1.05, 1.65, 0.2, 0.075, 0.022], [1.04, 1.6, 0.31, 0.02, 0.01]], 6, COAT);
      S.both(HEAD, [[1.06, 1.74, 0.06, 0.035, 0.035], [1.05, 1.8, 0.17, 0.028, 0.028], [1.09, 1.92, 0.2, 0.008, 0.008, INK]], 6, BONE);
      S.tube(BODY, [[-0.52, 0.78, 0, 0.13, 0.13], [-0.46, 0.66, 0, 0.13, 0.13], [-0.45, 0.6, 0, 0.06, 0.06]], 8, PINK);
      S.legs(FORE, [[0.5, 1.02, 0.15, 0.15, 0.09], [0.52, 0.72, 0.17, 0.085, 0.07], [0.52, 0.48, 0.17, 0.068, 0.062], [0.5, 0.2, 0.17, 0.045, 0.045, PALE], [0.51, 0.1, 0.17, 0.06, 0.055, PALE], [0.52, 0.09, 0.17, 0.066, 0.06, HOOF], [0.54, -0.1, 0.17, 0.08, 0.07, HOOF]], 7, COAT);
      S.legs(HIND, [[-0.6, 1.1, 0.14, 0.22, 0.12], [-0.58, 0.78, 0.18, 0.14, 0.09], [-0.7, 0.52, 0.18, 0.068, 0.055], [-0.67, 0.2, 0.18, 0.045, 0.045, PALE], [-0.65, 0.1, 0.18, 0.06, 0.055, PALE], [-0.64, 0.09, 0.18, 0.066, 0.06, HOOF], [-0.62, -0.1, 0.18, 0.08, 0.07, HOOF]], 7, COAT);
      S.tube(TAIL, [[-0.86, 1.34, 0, 0.04, 0.04], [-0.96, 1.18, 0, 0.026, 0.026], [-0.98, 0.72, 0, 0.022, 0.022], [-0.98, 0.64, 0, 0.055, 0.045, PALE], [-0.98, 0.42, 0, 0.012, 0.012, PALE]], 5, COAT);
      /* the bell, on a strap round her neck */
      S.tube(NECK, [[0.86, 1.365, 0, 0.255, 0.15], [0.91, 1.41, 0, 0.235, 0.142]], 10, DARK);
      S.tube(NECK, [[1.03, 1.17, 0, 0.05, 0.05], [1.06, 1.1, 0, 0.09, 0.08], [1.09, 0.99, 0, 0.115, 0.1]], 8, BRASS);
    },
  },
  sheep: {
    at: { neck: [0.34, 0.68], head: [0.58, 0.94], fore: [0.27, 0.48, 0.12], hind: [-0.3, 0.5, 0.12], tail: [-0.48, 0.74] },
    down: [-1.75, 1.35],
    wary: 17,
    far: 13,
    pace: 6.2,
    stride: 1.7,
    hop: 0.2,
    build(S) {
      S.tube(BODY, [[-0.5, 0.7, 0, 0.12, 0.12], [-0.44, 0.69, 0, 0.26, 0.24], [-0.27, 0.67, 0, 0.32, 0.3], [-0.05, 0.66, 0, 0.33, 0.31], [0.17, 0.67, 0, 0.32, 0.29], [0.34, 0.7, 0, 0.27, 0.23], [0.43, 0.72, 0, 0.12, 0.11]], 14, WOOL, 0.055);
      S.tube(NECK, [[0.28, 0.7, 0, 0.2, 0.15], [0.44, 0.82, 0, 0.17, 0.13], [0.56, 0.92, 0, 0.13, 0.11]], 10, WOOL, 0.06);
      S.tube(HEAD, [[0.52, 0.96, 0, 0.09, 0.08], [0.6, 0.96, 0, 0.1, 0.085], [0.72, 0.88, 0, 0.075, 0.062], [0.82, 0.81, 0, 0.05, 0.048], [0.85, 0.79, 0, 0.025, 0.028]], 8, DARK);
      S.tube(HEAD, [[0.5, 1, 0, 0.07, 0.07], [0.57, 1.03, 0, 0.09, 0.095], [0.65, 1.01, 0, 0.05, 0.055]], 8, WOOL, 0.08);
      S.both(HEAD, [[0.66, 0.95, 0.066, 0.022, 0.022, PALE], [0.67, 0.95, 0.082, 0.014, 0.012, INK]], 5, PALE);
      S.both(HEAD, [[0.57, 0.96, 0.07, 0.03, 0.02], [0.55, 0.94, 0.16, 0.035, 0.014], [0.54, 0.9, 0.22, 0.01, 0.008]], 5, DARK);
      S.legs(FORE, [[0.27, 0.52, 0.11, 0.08, 0.06, WOOL], [0.28, 0.36, 0.12, 0.045, 0.04], [0.27, 0.1, 0.12, 0.028, 0.028], [0.28, -0.08, 0.12, 0.04, 0.036]], 6, DARK);
      S.legs(HIND, [[-0.29, 0.54, 0.11, 0.1, 0.07, WOOL], [-0.3, 0.36, 0.12, 0.05, 0.042], [-0.33, 0.24, 0.12, 0.032, 0.03], [-0.31, 0.1, 0.12, 0.028, 0.028], [-0.3, -0.08, 0.12, 0.04, 0.036]], 6, DARK);
      S.tube(TAIL, [[-0.47, 0.76, 0, 0.05, 0.05], [-0.53, 0.68, 0, 0.055, 0.055], [-0.53, 0.55, 0, 0.02, 0.02]], 6, WOOL);
    },
  },
  deer: {
    at: { neck: [0.36, 0.98], head: [0.72, 1.5], fore: [0.32, 0.88, 0.09], hind: [-0.38, 0.92, 0.1], tail: [-0.58, 1.06] },
    down: [-1.95, 1.4],
    wary: 27,
    far: 40,
    pace: 10.5,
    stride: 4.2,
    hop: 0.62,
    build(S) {
      S.tube(BODY, [[-0.6, 1.02, 0, 0.09, 0.08], [-0.54, 1, 0, 0.18, 0.14], [-0.36, 0.98, 0, 0.23, 0.175], [-0.08, 0.96, 0, 0.215, 0.17], [0.18, 0.95, 0, 0.23, 0.17], [0.36, 0.97, 0, 0.21, 0.14], [0.48, 1, 0, 0.11, 0.09]], 12, COAT);
      S.tube(NECK, [[0.28, 0.98, 0, 0.18, 0.12], [0.46, 1.16, 0, 0.13, 0.09], [0.6, 1.34, 0, 0.095, 0.072], [0.71, 1.49, 0, 0.08, 0.066]], 9, COAT);
      S.tube(HEAD, [[0.66, 1.52, 0, 0.05, 0.05], [0.73, 1.53, 0, 0.09, 0.075], [0.83, 1.48, 0, 0.078, 0.062], [0.95, 1.42, 0, 0.05, 0.042], [1.01, 1.39, 0, 0.042, 0.038, INK], [1.035, 1.38, 0, 0.02, 0.022, INK]], 8, COAT);
      S.both(HEAD, [[0.8, 1.53, 0.052, 0.022, 0.02], [0.805, 1.53, 0.07, 0.016, 0.014]], 5, INK);
      S.both(HEAD, [[0.69, 1.57, 0.045, 0.03, 0.018], [0.65, 1.64, 0.13, 0.055, 0.02], [0.63, 1.68, 0.2, 0.01, 0.008]], 5, COAT);
      S.both(ANTLER, [[0.7, 1.58, 0.035, 0.018, 0.018], [0.62, 1.74, 0.13, 0.016, 0.016], [0.68, 1.9, 0.2, 0.013, 0.013], [0.8, 1.98, 0.18, 0.004, 0.004]], 5, BONE);
      S.both(ANTLER, [[0.63, 1.73, 0.13, 0.013, 0.013], [0.72, 1.84, 0.11, 0.004, 0.004]], 4, BONE);
      S.both(ANTLER, [[0.68, 1.89, 0.2, 0.012, 0.012], [0.66, 2.04, 0.21, 0.004, 0.004]], 4, BONE);
      S.legs(FORE, [[0.33, 0.96, 0.07, 0.12, 0.07], [0.34, 0.7, 0.09, 0.055, 0.045], [0.34, 0.48, 0.09, 0.036, 0.034], [0.33, 0.12, 0.09, 0.023, 0.023], [0.34, 0.07, 0.09, 0.034, 0.03, HOOF], [0.36, -0.08, 0.09, 0.038, 0.032, HOOF]], 6, COAT);
      S.legs(HIND, [[-0.38, 1, 0.07, 0.17, 0.09], [-0.36, 0.74, 0.1, 0.09, 0.06], [-0.46, 0.52, 0.1, 0.038, 0.032], [-0.42, 0.12, 0.1, 0.024, 0.024], [-0.41, 0.07, 0.1, 0.034, 0.03, HOOF], [-0.39, -0.08, 0.1, 0.038, 0.032, HOOF]], 6, COAT);
      S.tube(TAIL, [[-0.57, 1.09, 0, 0.03, 0.04], [-0.64, 1.02, 0, 0.035, 0.075, PALE], [-0.68, 0.88, 0, 0.03, 0.07, PALE], [-0.68, 0.8, 0, 0.008, 0.012, PALE]], 6, COAT);
    },
  },
};

const MOVE = `
attribute float aJoint;
attribute vec4 aPose;
attribute vec4 aGait;
uniform vec3 uAt[ 9 ];
void dhTurnZ( inout vec3 p, vec3 o, float a ) { float c = cos( a ); float s = sin( a ); p -= o; p.xy = vec2( c * p.x - s * p.y, s * p.x + c * p.y ); p += o; }
void dhTurnY( inout vec3 p, vec3 o, float a ) { float c = cos( a ); float s = sin( a ); p -= o; p.xz = vec2( c * p.x + s * p.z, c * p.z - s * p.x ); p += o; }
/* a point of it (w 1) or a way it faces (w 0), as the animal stands now */
vec3 dhBeast( vec3 p, float w ) {
  int j = int( aJoint + 0.5 );
  if ( j == ${ANTLER} && w > 0.5 && aPose.w < 0.0 ) p = uAt[ 2 ];
  if ( j == ${ANTLER} && w > 0.5 ) p = uAt[ 2 ] + ( p - uAt[ 2 ] ) * 1.3;
  if ( j == 1 || j == 2 || j == ${ANTLER} ) {
    if ( j > 1 ) {
      dhTurnZ( p, uAt[ 2 ] * w, aPose.z );
      dhTurnY( p, uAt[ 2 ] * w, aPose.y * 0.5 );
    }
    /* a neck bends from the shoulder up, and does not hinge there */
    vec3 n = uAt[ 2 ] - uAt[ 1 ];
    float on = j == 1 ? smoothstep( -0.35, 0.55, dot( position - uAt[ 1 ], n ) / dot( n, n ) ) : 1.0;
    dhTurnY( p, uAt[ 1 ] * w, aPose.y * 0.5 * on );
    dhTurnZ( p, uAt[ 1 ] * w, aPose.x * on );
  } else if ( j == ${TAIL} ) {
    float up = abs( aPose.w ) - 1.0;
    dhTurnZ( p, uAt[ j ] * w, -2.3 * max( up, 0.0 ) );
    if ( up < 0.0 ) p.z += w * ( uAt[ j ].y - p.y ) * ( up + 0.5 );
  } else if ( j > 2 ) {
    /* the front pair reach as the back pair push */
    float a = aGait.x * sin( aGait.y + ( j > 4 ? 2.7 : 0.4 ) + ( j == 3 || j == 5 ? 0.22 : -0.22 ) );
    dhTurnZ( p, uAt[ j ] * w, a );
  }
  dhTurnZ( p, vec3( 0.0, uAt[ 1 ].y, 0.0 ) * w, aGait.z );
  p.y += w * aGait.w;
  return p;
}`;

const LOOKS = {
  /* brown and white, no two alike */
  cow: `if ( vBeast.w > 0.5 ) {
    float b = sin( vBeast.x * 4.6 + dhOwn * 20.0 ) * sin( vBeast.y * 5.2 + dhOwn * 9.0 ) + 0.6 * sin( vBeast.z * 5.0 + vBeast.x * 3.1 + dhOwn * 31.0 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.74, 0.62 ), dhAt( b - 0.42 ) );
  }`,
  sheep: '',
  /* pale underneath, and at the throat */
  deer: `if ( vBeast.w > 0.5 ) {
    float b = 0.83 - vBeast.y + 0.03 * sin( vBeast.x * 13.0 );
    float t = vBeast.y - 1.16 + ( 0.62 - vBeast.x ) * 2.2;
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.72, 0.6 ), max( dhAt( b ) * dhAt( vBeast.y - 0.7 ), dhAt( - t - 0.12 ) * dhAt( vBeast.x - 0.5 ) * dhAt( 1.4 - vBeast.y ) ) );
  }`,
};

/* What somebody's own colour is, by what the track's file calls it. */
const COATS = {
  dhCedar: 0x8a4a26, dhCedarDark: 0x4f2a1a, dhPlaster: 0xcfa878, dhDirtDark: 0x3a2720, deer: 0x9a5a30, stag: 0xc8894c,
};

const turnTo = (a, b, most) => {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + Math.max(-most, Math.min(most, d));
};
const ease = (a, b, k) => a + (b - a) * k;

/* How near and how much ahead one has to be to be drawn, m, and how far a
 * rider is gone when they are back where they were. */
const SEEN = 150;
const GONE = 100;
const STEP = 0.8;

/* The leap over the track, m long and high, and how long before a rider it is
 * over, s and m at the least. */
const LEAP = 9.6;
const HIGH = 1.75;
const BEFORE = 0.6;
const CLEAR = 8;
const TAPE = new Set(['barrier', 'barrier post', 'tape', 'tape post', 'spectator', 'crowd']);

/* the solids of `list` that come within r of x, z */
const around = (list, x, z, r) => list.filter((p) => (p.t === 'box'
  ? p.lo[0] < x + r && p.hi[0] > x - r && p.lo[2] < z + r && p.hi[2] > z - r
  : p.a && Math.min(p.a[0], p.b[0]) - p.r < x + r && Math.max(p.a[0], p.b[0]) + p.r > x - r && Math.min(p.a[2], p.b[2]) - p.r < z + r && Math.max(p.a[2], p.b[2]) + p.r > z - r));

/*
 * WHERE ONE CAN GO ACROSS: a straight one sees down for forty metres, no jump
 * near it, and a way out of the grass on one side and into the trees on the
 * other with nothing and nobody in it. [{ s, pts, lo, hi }], pts every STEP
 * metres, lo and hi where the leap starts and ends along them. The best three,
 * far from each other.
 */
export function crossingsOf(course, ground, parts, people) {
  const solid = parts.filter((p) => p.solid && !TAPE.has(p.name));
  const [a, c] = [{}, {}];
  const found = [];
  const jumps = course.flights || [];
  for (let s = 90; s < course.finishS - 80; s += 5) {
    pointAt(course, s - 42, a);
    pointAt(course, s, c);
    const [dx, dz] = [c.x - a.x, c.z - a.z];
    const l = Math.sqrt(dx * dx + dz * dz);
    /* seen from up there, and not across the inside of a bend */
    if (l > 40 && (dx * a.hx + dz * a.hz) / l > 0.97 && !jumps.some((f) => s > f.a - 12 && s < f.b + 12)
      && Math.abs(ground.floor(c.x, c.z) - course.surf(s)) < 0.35) {
      /* no brow of the hill between: all of it is seen, from its feet up */
      const [y0, y1] = [course.surf(s - 28) + 1.9, course.surf(s) + 0.3];
      let hid = false;
      for (let u = 4; u < 26; u += 2) {
        hid = hid || course.surf(s - u) > y1 + ((y0 - y1) * u) / 28;
      }
      if (hid) {
        continue;
      }
      const own = around(solid, c.x, c.z, 32);
      const folk = people.filter((q) => (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < 900);
      for (const side of [1, -1]) {
        /* a little down the hill as well as across */
        const k = 1 / Math.sqrt(1 + 0.3 * 0.3);
        const [ux, uz] = [(-c.hz * side + 0.3 * c.hx) * k, (c.hx * side + 0.3 * c.hz) * k];
        const free = (from) => {
          const out = [];
          let y0 = ground.floor(c.x, c.z);
          for (let u = STEP; u <= 27; u += STEP) {
            const [x, z] = [c.x + ux * u * from, c.z + uz * u * from];
            const y = ground.floor(x, z);
            const over = u < LEAP / 2 + STEP;
            if ((!over && Math.abs(y - y0) > 0.55) || Math.abs(y - y0) > 1.1 || own.some((p) => inside(p, x, y, z))
              || folk.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 1.5 * 1.5)) {
              break;
            }
            out.push([x, y, z]);
            y0 = y;
          }
          return out;
        };
        const [here, there] = [free(-1), free(1)];
        const half = legAt(course, s).half + 1;
        /* no other part of the track in the way */
        const again = [...here, ...there].some(([x, , z]) => {
          for (const q of course.points) {
            if (Math.abs(q.s - s) > 24 && (q.x - x) ** 2 + (q.z - z) ** 2 < (half + 2) ** 2) {
              return true;
            }
          }
          return false;
        });
        if (half < LEAP / 2 - 0.5 && !again && here.length >= 15 && there.length >= 18) {
          const first = here.slice(0, 22).reverse();
          const pts = [...first, [c.x, ground.floor(c.x, c.z), c.z], ...there];
          const mid = first.length * STEP;
          const [lo, hi] = [mid - LEAP / 2, mid + LEAP / 2];
          /* in the air it is between where it left and where it lands */
          const [i, j] = [Math.floor(lo / STEP), Math.ceil(hi / STEP)];
          const [yi, yj] = [pts[i][1], pts[j][1]];
          for (let q = i + 1; q < j; q += 1) {
            pts[q][1] = yi + ((yj - yi) * (q - i)) / (j - i);
          }
                  found.push({ s, pts, lo, hi, x: c.x, z: c.z, hx: c.hx, hz: c.hz, worth: here.length + there.length + (l - 40) * 8 });
        }
      }
    }
  }
  found.sort((p, q) => q.worth - p.worth || p.s - q.s);
  const best = [];
  for (const f of found) {
    if (best.length < 3 && best.every((q) => Math.abs(q.s - f.s) > course.length * 0.12)) {
      best.push(f);
    }
  }
  return best;
}

/*
 * `beasts` is [{ kind, x, y, z, way, up, coat }], all of one kind, and one
 * with `wild` for the stag that goes across, which has no place of its own;
 * `parts` the map's solids. Returns { mesh, run() (another one starts, not a film of the
 * last), frame(eye, ahead, rider, now), stats(), dispose() }, `rider` a bike as ./bikes.js has it, or null while a quad is up.
 */
export function buildHerd(beasts, course, ground, parts, low, people = []) {
  const across = beasts.some((b) => b.wild) ? crossingsOf(course, ground, parts, people) : [];
  const { kind } = beasts[0];
  const K = KINDS[kind];
  const skin = new Skin(low);
  K.build(skin);
  const g = skin.done();
  const n = beasts.length;
  const pose = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const gait = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  pose.setUsage(THREE.DynamicDrawUsage);
  gait.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aPose', pose);
  g.setAttribute('aGait', gait);
  const J = K.at;
  const uAt = {
    value: [[0, 0, 0], J.neck, J.head, J.fore, [J.fore[0], J.fore[1], -J.fore[2]], J.hind, [J.hind[0], J.hind[1], -J.hind[2]], J.tail, J.head].map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)),
  };
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function dhHerd(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.uniforms.uAt = uAt;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${MOVE}
varying vec4 vBeast;
flat varying float dhOwn;`)
      .replace('#include <color_vertex>', `
        vBeast = vec4( position, step( 0.98, color.r ) * step( 0.98, color.g ) );
        dhOwn = 0.0;
        vColor = color;
        #ifdef USE_INSTANCING
          dhOwn = fract( float( gl_InstanceID ) * 0.381 + 0.17 );
          vColor = mix( color, instanceColor, vBeast.w );
        #endif`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = dhBeast( objectNormal, 0.0 );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = dhBeast( transformed, 1.0 );');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vBeast;
flat varying float dhOwn;
float dhAt( float v ) { float w = max( fwidth( v ), 1e-4 ) * 0.7; return smoothstep( -w, w, v ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LOOKS[kind]}`);
  };
  mat.customProgramCacheKey = () => `dhHerd ${kind}`;
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  shade.onBeforeCompile = (shader) => {
    shader.uniforms.uAt = uAt;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${MOVE}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = dhBeast( transformed, 1.0 );');
  };
  shade.customProgramCacheKey = () => 'dhHerdDepth';
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.name = 'herd';
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.customDepthMaterial = shade;
  mesh.castShadow = !low;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;

  const c = new THREE.Color();
  const all = beasts.map((b, i) => {
    mesh.setColorAt(i, c.setHex(COATS[b.coat] || COATS.dhCedar));
    const own = ((i * 0.618) % 1 + 1) % 1;
    const home = b.wild ? 0 : Math.atan2(-b.way[1], b.way[0]);
    return {
      ...b, i, own, home, size: b.wild ? 1.5 : 0.93 + 0.14 * own, path: K.far && !b.wild ? wayOut(b) : null, spot: null, off: true,
      /* now: how far along that, how fast, which way it faces and how its head is */
      d: 0, v: 0, face: home, neck: 0, ease: 1, yaw: 0, nod: 0, wary: 0, calm: 0, rest: true,
    };
  });

  /* Out of the way: as straight from the track as there is room for, a point
   * every STEP. */
  function wayOut(b) {
    let best = Infinity;
    let near = null;
    for (const q of course.points) {
      const d = (q.x - b.x) ** 2 + (q.z - b.z) ** 2;
      if (d < best) {
        best = d;
        near = q;
      }
    }
    const r = K.far + 3;
    const round = around(parts.filter((p) => p.solid && p.name !== kind), b.x, b.z, r);
    const trail = course.points.filter((q) => (q.x - b.x) ** 2 + (q.z - b.z) ** 2 < (r + 4) ** 2);
    const away = Math.atan2(b.z - near.z, b.x - near.x);
    let out = [];
    for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.3, -1.3]) {
      const [dx, dz] = [Math.cos(away + turn), Math.sin(away + turn)];
      const pts = [[b.x, b.y, b.z]];
      for (let u = STEP; u <= K.far; u += STEP) {
        const [x, z] = [b.x + dx * u, b.z + dz * u];
        const y = ground.floor(x, z);
        if (Math.abs(y - pts[pts.length - 1][1]) > 0.62 || round.some((p) => inside(p, x, y, z))
          || trail.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (legAt(course, q.s).half + 2.5) ** 2)) {
          break;
        }
        pts.push([x, y, z]);
      }
      if (pts.length > out.length + 4) {
        out = pts;
      }
    }
    return out.length > 6 ? out : null;
  }

  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const stand = (b) => {
    let [x, y, z] = [b.x, b.y, b.z];
    if (b.d > 0) {
      const u = Math.min(b.path.length - 1.001, b.d / STEP);
      const k = Math.floor(u);
      const [p, q] = [b.path[k], b.path[k + 1]];
      [x, y, z] = [0, 1, 2].map((a) => ease(p[a], q[a], u - k));
    }
    const [fx, fz] = [Math.cos(b.face) * 0.5, -Math.sin(b.face) * 0.5];
    const lean = Math.atan2(ground.floor(x + fx, z + fz) - ground.floor(x - fx, z - fz), 1);
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, b.face, Math.max(-0.5, Math.min(0.5, lean)))), S.setScalar(b.wild && (b.off || !b.spot) ? 0 : b.size));
    mesh.setMatrixAt(b.i, M);
  };
  const back = (b) => {
    Object.assign(b, { d: 0, v: 0, face: b.home, neck: b.up ? 0 : 1, ease: 1, yaw: 0, nod: 0, wary: 0, calm: 0, rest: true });
    stand(b);
  };
  /* where the stag is in this run, or that there is none; `at` for a check
   * that wants it in one of its places */
  let runs = 0;
  let ridden = false;
  const run = (at = -1) => {
    /* one that was only looked at from the gate is not one */
    runs += ridden ? 1 : 0;
    ridden = false;
    for (const b of all) {
      if (b.wild) {
        const n = runs;
        b.spot = across.length && (at >= 0 || n === 0 || (n * 0.618) % 1 < 0.5) ? across[(at >= 0 ? at : n) % across.length] : null;
        if (b.spot) {
          [b.x, b.y, b.z] = b.spot.pts[0];
          b.path = b.spot.pts;
          b.home = Math.atan2(-(b.path[1][2] - b.z), b.path[1][0] - b.x) + 0.7;
        }
      }
      back(b);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  all.forEach(back);
  let last = 0;
  let ran = 0;
  const write = (b, now) => {
    const t = now / 1000 + b.own * 40;
    const run = Math.min(1, b.v / 2);
    let ph = ((b.d / (K.stride || 1)) % 1) * Math.PI * 2;
    const q = b.spot ? (b.d - b.spot.lo) / LEAP : -1;
    const over = q > 0 && q < 1;
    if (over) {
      /* gathered as it goes up and stretched out as it comes down */
      ph = 0.7 + 1.5 * q;
    }
    const [r0, r1] = K.rest || [0, 0];
    const loose = b.ease * (1 - b.neck);
    pose.setXYZW(b.i, K.down[0] * b.neck + r0 * loose, b.yaw, K.down[1] * b.neck + r1 * loose + b.nod,
      /* the tail up as they run, and against the flies while they stand; its
       * sign says who has antlers */
      (b.up && kind === 'deer' ? 1 : -1) * (1 + (run > 0.05 ? run : -0.5 - 0.45 * Math.sin(t * 2.3) * Math.max(0, Math.sin(t * 0.7)))));
    gait.setXYZW(b.i, (over ? 1.05 : 0.85) * run, ph, over ? 0.42 * (1 - 2 * q) : run * 0.2 * Math.cos(ph), over ? 4 * HIGH * q * (1 - q) : run * (K.hop || 0) * Math.max(0, Math.sin(ph)));
  };

  return {
    mesh,
    run,
    frame(eye, ahead, rider, now) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      let seen = false;
      for (const b of all) {
        const [dx, dz] = [b.x - eye.x, b.z - eye.z];
        if (b.wild && !(b.spot && rider)) {
          continue;
        }
        seen = seen || (dx * dx + dz * dz < SEEN * SEEN && dx * ahead.x + dz * ahead.z > -45);
      }
      mesh.visible = seen;
      if (!seen) {
        return;
      }
      let moved = false;
      ridden = ridden || Boolean(rider && rider.v > 4);
      for (const b of all) {
        if (b.wild && b.off !== !rider) {
          b.off = !rider;
          back(b);
          moved = true;
        }
        const k = rider && rider.on ? (rider.x - b.x) ** 2 + (rider.z - b.z) ** 2 : Infinity;
        if (k > GONE * GONE) {
          if (!b.rest) {
            back(b);
            moved = true;
          }
        } else {
          b.rest = false;
          if (b.spot) {
            /* off so that the leap is over well before anybody is there */
            const [ax, az] = [b.spot.x - rider.x, b.spot.z - rider.z];
            const far = ax * b.spot.hx + az * b.spot.hz;
            const v = rider.v || 0;
            const by = (b.spot.hi / K.pace + 0.45) * v + Math.max(CLEAR, v * BEFORE);
            b.wary = b.d > 0 || (v > 4 && far > 0 && far < by && far > by - 14) ? b.wary + dt : 0;
          } else {
            b.wary = k < K.wary * K.wary ? b.wary + dt : 0;
          }
          b.calm = b.wary > 0 ? 0 : b.calm + dt;
          /* one hears it before the other does */
          const up = b.wary > (b.wild ? 0 : 0.55 * b.own);
          if (b.path && (up || b.d > 0)) {
            const end = (b.path.length - 1) * STEP - 0.1;
            const left = end - b.d;
            ran += b.d === 0 ? 1 : 0;
            b.v = left > 0.05 ? Math.min(b.v + 14 * dt, K.pace, Math.sqrt(2 * 7 * left) + 0.2) : 0;
            b.d = Math.min(end, b.d + b.v * dt + 1e-4);
          }
          const [w, x] = [b.path && b.d > 0 ? Math.min(b.path.length - 2, Math.floor(b.d / STEP)) : -1, b.path];
          const [px, pz] = w < 0 ? [b.x, b.z] : [x[w][0], x[w][2]];
          if (b.v > 0.4) {
            b.face = turnTo(b.face, Math.atan2(-(x[w + 1][2] - pz), x[w + 1][0] - px), 9 * dt);
          } else if (b.d > 0) {
            /* and turns round to see what that was */
            b.face = turnTo(b.face, Math.atan2(-(rider.z - pz), rider.x - px), 2.4 * dt);
          }
          const to = up || b.d > 0 ? turnTo(0, Math.atan2(-(rider.z - pz), rider.x - px) - b.face, 1.35) : 0;
          b.yaw = ease(b.yaw, b.v > 0.4 ? 0 : to, 1 - Math.exp(-6 * dt));
          /* back to the grass, a while after */
          const eat = !b.up && !up && (b.d > 0 ? b.calm > 4 + 3 * b.own : b.calm > 1.5 * b.own);
          b.neck = ease(b.neck, eat ? 1 : 0, 1 - Math.exp(-(eat ? 1.6 : 6) * dt));
          b.ease = ease(b.ease, up ? 0 : 1, 1 - Math.exp(-4 * dt));
          b.nod = 0.05 * Math.sin(now * 0.0021 + b.own * 30) * b.neck;
          if (b.d > 0) {
            stand(b);
            moved = true;
          }
        }
        write(b, now);
      }
      if (moved) {
        mesh.instanceMatrix.needsUpdate = true;
      }
      pose.needsUpdate = true;
      gait.needsUpdate = true;
    },
    stats: () => ({
      kind, n, ran, across: across.map((q) => q.s), wild: all.filter((b) => b.wild).map((b) => (b.spot ? { s: b.spot.s, d: b.d, over: b.d > b.spot.hi, x: b.spot.x, z: b.spot.z } : null))[0] || null, ways: all.filter((b) => b.path).length, tris: g.index.count / 3, all: all.map((b) => ({ d: b.d, neck: b.neck, yaw: b.yaw, v: b.v })),
    }),
    dispose() {
      g.dispose();
      mat.dispose();
      shade.dispose();
      mesh.dispose();
      mesh.removeFromParent();
    },
  };
}
