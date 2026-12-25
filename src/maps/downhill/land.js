/*
 * land.js: the ground of the two downhill maps, the hill and the trail down
 * it, painted a pixel at a time.
 *
 * The first build cut both into triangles of one flat colour each, so a
 * trail was seven straight stripes and a scree had a triangle's corners. A
 * background painter lays ground down as soft masses with a wandering edge,
 * and then puts marks in them. So here the mesh carries only what it knows,
 * how steep the ground is, how far across the trail a point lies and how far
 * down it, and the shader paints: earth in three tones of one colour, the
 * line everybody rides packed dark with ruts and tyre marks in it, loose
 * stuff and stones thrown out to the sides, and grass creeping in from the
 * edges; in the town cobbles rubbed pale down the middle, moss in the joints
 * at the sides and a puddle here and there with the sky in it.
 *
 * It is fewer triangles than before (the trail is one strip where it was
 * seven) and one material each. What the wheels touch is the course's own
 * surface and not this.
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
import { hash2 } from './ground.js';
import { INK, inkOf } from './skin.js';

const S = 512;

/* ------------------------------------------------------------------ */
/* The noise                                                           */
/* ------------------------------------------------------------------ */

let shared = null;
let users = 0;

/* A tile of noise: two washes in red and green, and a handful of stones in
 * blue (how lit) and alpha (where). */
function landTexture() {
  const data = new Uint8Array(S * S * 4);
  const wash = (salt, first) => {
    const out = new Float32Array(S * S);
    let cells = first;
    let amp = 0.5;
    for (let o = 0; o < 5; o += 1) {
      const L = new Float32Array((cells + 1) * (cells + 1));
      for (let j = 0; j <= cells; j += 1) {
        for (let i = 0; i <= cells; i += 1) {
          L[j * (cells + 1) + i] = hash2(i % cells, j % cells, salt + o) - 0.5;
        }
      }
      const k = cells / S;
      for (let y = 0; y < S; y += 1) {
        const v = y * k;
        const j = Math.floor(v);
        const f = v - j;
        const sv = f * f * (3 - 2 * f);
        for (let x = 0; x < S; x += 1) {
          const u = x * k;
          const i = Math.floor(u);
          const g = u - i;
          const su = g * g * (3 - 2 * g);
          const q = j * (cells + 1) + i;
          const a = L[q] + (L[q + 1] - L[q]) * su;
          const b = L[q + cells + 1] + (L[q + cells + 2] - L[q + cells + 1]) * su;
          out[y * S + x] += (a + (b - a) * sv) * amp;
        }
      }
      cells *= 2;
      amp *= 0.55;
    }
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < out.length; i += 1) {
      lo = Math.min(lo, out[i]);
      hi = Math.max(hi, out[i]);
    }
    return out.map((v) => (v - lo) / (hi - lo));
  };
  const r = wash(71, 4);
  const g = wash(97, 6);
  for (let i = 0; i < S * S; i += 1) {
    data[i * 4] = r[i] * 255;
    data[i * 4 + 1] = g[i] * 255;
    data[i * 4 + 2] = 128;
    data[i * 4 + 3] = 0;
  }
  /* stones: a squashed round each with flats on it, lit from the top left as
   * every stone in a comic is, and heavy along its foot */
  for (let k = 0; k < 520; k += 1) {
    const cx = hash2(k, 1, 5) * S;
    const cy = hash2(k, 2, 5) * S;
    const big = hash2(k, 3, 5);
    const rad = 1.6 + 8 * big * big * big;
    const a = hash2(k, 4, 5) * 3.14;
    const sq = 0.6 + 0.35 * hash2(k, 5, 5);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cut = 0.55 + 0.4 * hash2(k, 6, 5);
    const reach = Math.ceil(rad + 2);
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const u = (dx * ca + dy * sa) / rad;
        const v = (-dx * sa + dy * ca) / (rad * sq);
        const d = Math.max(Math.sqrt(u * u + v * v), Math.abs(u) + Math.abs(v) * 0.4 - cut + 0.75);
        const cover = Math.max(0, Math.min(1, (1 - d) * rad * 0.8 + 0.5));
        if (cover <= 0) {
          continue;
        }
        const x = (Math.round(cx) + dx + S) % S;
        const y = (Math.round(cy) + dy + S) % S;
        const at = (y * S + x) * 4;
        const side = (dx * -0.6 + dy * -0.8) / rad;
        const lit = side > 0.18 ? 235 : (side < -0.42 ? 40 : 150);
        data[at + 2] = data[at + 2] * (1 - cover) + lit * cover;
        data[at + 3] = Math.max(data[at + 3], cover * 255);
      }
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/* The paint                                                           */
/* ------------------------------------------------------------------ */

const VERT_HEAD = `
attribute vec4 dhAt;
varying vec4 vDhAt;
varying vec3 vDhP;
varying vec3 vDhN;
`;
const VERT_BODY = `
  vDhAt = dhAt;
  vDhP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  vDhN = mat3( modelMatrix ) * normal;
`;

const head = (low, cliff) => `
precision highp sampler2DArray;
uniform sampler2DArray uDhInk;
uniform sampler2D uDhLand;
uniform vec3 uDhSunWay;
varying vec4 vDhAt;
varying vec3 vDhP;
varying vec3 vDhN;
/* an edge a pixel wide, or as wide as soft where that is wider */
float dhE( float v, float soft ) {
  float w = max( fwidth( v ), soft );
  ${low ? '/* asked thirty times a pixel, and an edge a pixel wide has no curve to see */\n  return clamp( v / w * 0.5 + 0.5, 0.0, 1.0 );' : 'return smoothstep( -w, w, v );'}
}
/* three tones of one paint, with an edge between */
vec3 dhTones( vec3 c, float n ) {
  return c * ( 0.86 + 0.13 * dhE( n - 0.42, 0.012 ) + 0.13 * dhE( n - 0.6, 0.012 ) );
}
/* the pen's marks for one kind of ground, off the shared drawing, and the
 * drawing's own tone where the last of them was made */
float dhTone = 0.5;
vec3 dhMark( vec3 c, vec2 uv, float layer, float k, float ink, float far ) {
  ${low ? `/* one read, so a wall of rock takes the cliff's drawing at every
   * distance: a stone's own, over a whole cliff, is courses of brick */
  bool rock = far > 0.0;
  vec3 t = texture( uDhInk, rock ? vec3( uv * far, ${cliff} ) : vec3( uv * k, layer ) ).rgb;
  c *= rock ? 0.68 + 0.64 * t.g : 1.0;` : `vec3 t = vec3( 0.0, 0.5, 0.0 );
  float away = far > 0.0 ? smoothstep( 25.0, 90.0, distance( vDhP, cameraPosition ) ) : 0.0;
  if ( away < 1.0 ) t.rg = texture( uDhInk, vec3( uv * k, layer ) ).rg;`}
  ${low ? '' : `if ( far > 0.0 ) {
    /* a stone's own marks are for a stone at hand: across the valley they
     * read as courses of brick, and the cliff's drawing takes over */
    t = mix( t, vec3( 0.0, 0.5, 0.0 ), away );
    vec3 f = texture( uDhInk, vec3( uv * far, ${cliff} ) ).rgb;
    c *= mix( 0.74 + 0.52 * f.g, 0.44 + 1.12 * f.g, away );
    /* and at hand it is the stone's own planes that make it one */
    c *= 1.0 + 1.5 * ( t.g - 0.48 );
    t.r = max( t.r * 0.8, f.r * ( 0.35 + 0.65 * away ) );
  }`}
  c *= 0.76 + 0.48 * t.g;
  dhTone = t.g;
  return mix( c, c * ${INK} + 0.004, t.r * ink );
}
/* the same where the drawing's tones are the shape of the thing, clods or
 * blades, and so are laid on harder */
vec3 dhForm( vec3 c, vec2 uv, float layer, float k, float ink ) {
  vec2 t = texture( uDhInk, vec3( uv * k, layer ) ).rg;
  dhTone = t.g;
  c *= 0.36 + 1.24 * t.g;
  return mix( c, c * ${INK} + 0.004, t.r * ink );
}
vec2 dhFlat() {
  vec3 a = abs( vDhN );
  /* steeper than this is rock, whose drawing is hung on it from the side */
  return a.y > 0.72 * length( vDhN ) ? vec2( vDhP.x, -vDhP.z ) : ( a.x > a.z ? vec2( vDhP.z, vDhP.y ) : vec2( vDhP.x, vDhP.y ) );
}
`;

const col = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`;
};

/* The hill. vDhAt is its steepness, and which of its two floors. */
const HILL = {
  dhridge: (I) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.5 + ( n2.g - 0.5 ) * 0.22;
    float fl = vDhAt.y + ( n1.g - 0.5 ) * 1.1 + ( n2.r - 0.5 ) * 0.3;
    float open = dhE( fl, 0.02 );
    vec3 meadow = dhTones( mix( ${col(0x80a24a)}, ${col(0xb9b858)}, smoothstep( 0.5, 0.75, n1.r ) ), n2.g * 0.6 + n1.g * 0.4 );
    vec3 floorC = dhTones( mix( ${col(0x7c6440)}, ${col(0x6f8a42)}, dhE( n1.r * 0.7 + n2.r * 0.3 - 0.5, 0.02 ) ), n2.g * 0.7 + n1.r * 0.3 );
    c = mix( meadow, floorC, open );
    /* the meadow's edge hangs over the forest floor */
    c *= 1.0 - 0.3 * open * ( 1.0 - smoothstep( 0.0, 0.1, fl ) );
    float ston = n2.a * dhE( n1.g - 0.5, 0.05 );
    c = mix( c, ${col(0xa89a8c)} * ( 0.45 + 0.9 * n2.b ), ston * 0.9 );
    float scree = dhE( st - 0.78, 0.015 );
    float wall = dhE( st - 1.02, 0.02 );
    vec3 rock = mix( dhTones( ${col(0x9c5a42)}, n2.g ), dhTones( ${col(0xc06a4c)}, n1.g * 0.5 + n2.r * 0.5 ), wall );
    rock = mix( rock, rock * ( 0.5 + 0.95 * n2.b ), n2.a * ( 1.0 - wall ) );
    c = mix( c, rock, scree );
    c *= 1.0 - 0.38 * scree * ( 1.0 - smoothstep( 0.0, 0.07, st - 0.78 ) );
    bool up = st > 0.78;
    c = up ? dhMark( c, uv, ${I.rock.at}, ${I.rock.k}, 0.95 * scree, ${I.rock.far} ) : dhForm( c, uv, ${I.grass.at}, ${I.grass.k}, ${I.grass.ink} );`,
  /* Ryujin Point (../surf/): turf on top, woods on the hills, dark rock where
   * it is steep, wet at the sea's edge, and sand. It is a view and not a
   * trail, so what is drawn on it is as big as what it is on: small patches
   * showed from the water as a net over the hills. vDhAt is how steep, and
   * how high. */
  surf: (I) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.4 + ( n2.g - 0.5 ) * 0.2;
    float up1 = vDhAt.y + ( n1.g - 0.5 ) * 3.0 + ( n2.r - 0.5 ) * 0.8;
    float turf = dhE( up1 - 4.4, 0.06 );
    float hand = 1.0 - smoothstep( 40.0, 170.0, distance( vDhP, cameraPosition ) );
    float fine = mix( 0.5, n2.g, hand );
    float tuft = mix( 0.62, n2.g + 0.25 * n2.r, 0.45 + 0.55 * hand );
    vec3 sand = dhTones( mix( ${col(0xf0d9a6)}, ${col(0xe2c48c)}, dhE( n1.r - 0.5, 0.03 ) ), fine * 0.7 + n1.g * 0.3 );
    sand *= mix( vec3( 0.62, 0.66, 0.72 ), vec3( 1.0 ), dhE( vDhAt.y - 0.55 - n1.g * 0.5, 0.03 ) );
    /* the grass: three greens in long drifts, deeper as it steepens */
    float drift = n1.g * 0.62 + n1.r * 0.2 + fine * 0.18 - 0.28 * clamp( vDhAt.x, 0.0, 1.0 );
    vec3 green = mix( ${col(0x5a9448)}, ${col(0x76a64c)}, dhE( drift - 0.34, 0.02 ) );
    green = mix( green, ${col(0x9db657)}, dhE( drift - 0.55, 0.02 ) );
    /* the woods: a dark mass with a scalloped edge, crowns lit from the sea */
    float crowns = abs( n2.r - 0.5 ) * 2.0;
    float wood = n1.r + 0.012 * ( vDhAt.y - 34.0 ) - 0.52 - 0.16 * crowns;
    wood = min( wood, ( vDhAt.y - 17.0 ) * 0.05 );
    float trees = dhE( wood, 0.008 );
    vec3 leaf = mix( ${col(0x234f49)}, ${col(0x33705a)}, dhE( tuft + 0.5 * ( n1.g - 0.5 ) - 0.58, 0.03 ) );
    leaf = mix( leaf, ${col(0x5d9a62)}, dhE( tuft + 0.6 * ( n1.g - 0.5 ) - 0.8, 0.03 ) );
    green *= 1.0 - 0.3 * ( 1.0 - trees ) * smoothstep( -0.05, 0.0, wood );
    green = mix( green, leaf, trees );
    c = mix( sand, green, turf );
    float scree = dhE( st - 0.7, 0.015 ) * ( 1.0 - trees );
    float wall = dhE( st - 1.05, 0.02 );
    vec3 rock = mix( dhTones( ${col(0x8d8478)}, n2.g ), dhTones( ${col(0x776f72)}, n1.g * 0.5 + n2.r * 0.5 ), wall );
    /* wet and weedy where the sea gets to it */
    float wet = 1.0 - dhE( vDhAt.y - 2.6 - n1.r * 2.4, 0.05 );
    rock *= mix( vec3( 1.0 ), vec3( 0.44, 0.5, 0.56 ), wet );
    c = mix( c, rock, scree );
    c *= 1.0 - 0.36 * scree * ( 1.0 - smoothstep( 0.0, 0.07, st - 0.7 ) );
    bool up = st > 0.7 && trees < 0.5;
    c = dhMark( c, uv, up ? ${I.rock.at} : ( up1 > 4.4 ? ${I.grass.at} : ${I.dirt.at} ), up ? ${I.rock.k} : ${I.grass.k}, up ? 0.95 * scree : ( up1 > 4.4 ? ${I.grass.ink} * ( 1.0 - trees ) * hand : 0.12 * hand ), up ? ${I.rock.far} : 0.0 );`,
  dhsteps: (I) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.3 + ( n2.g - 0.5 ) * 0.12;
    float bank = dhE( st - 0.42, 0.012 );
    float wall = dhE( st - 1.3, 0.02 );
    float set = dhE( vDhAt.y, 0.01 );
    vec3 paved = mix( dhTones( ${col(0xc9bfae)}, n1.r ), dhTones( ${col(0xa99a88)}, n1.r ), set );
    vec3 green = dhTones( mix( ${col(0x6f9a48)}, ${col(0x94ae52)}, dhE( n1.g - 0.52, 0.02 ) ), n2.g * 0.7 + n1.r * 0.3 );
    /* a bank in flower */
    float bloom = n2.a * dhE( n1.r - 0.5, 0.03 );
    green = mix( green, mix( ${col(0xf2a6bc)}, ${col(0xffe08a)}, dhE( n1.g - 0.5, 0.02 ) ) * ( 0.7 + 0.4 * n2.b ), bloom );
    c = mix( paved, green, bank );
    c = mix( c, dhTones( ${col(0xa39c92)}, n2.g ), wall );
    c *= 1.0 - 0.34 * bank * ( 1.0 - smoothstep( 0.0, 0.05, st - 0.42 ) );
    /* which drawing, how big, how heavy: one read, whichever it is */
    vec3 m = st > 1.3 ? vec3( ${I.rubble.at}, ${I.rubble.k}, ${I.rubble.ink} )
      : ( st > 0.42 ? vec3( ${I.grass.at}, ${I.grass.k}, ${I.grass.ink} )
      : ( vDhAt.y > 0.0 ? vec3( ${I.cobble.at}, ${I.cobble.k}, ${I.cobble.ink} )
      : vec3( ${I.paving.at}, ${I.paving.k}, ${I.paving.ink} ) ) );
    c = dhMark( c, uv, m.x, m.y, m.z, 0.0 );`,
};

/* The trail. vDhAt is how far across it, its half width, where the line
 * everybody rides crosses, and how far down the course. */
const TRAIL = {
  dhridge: (I, low) => `
    float d = vDhAt.x;
    float x = d - vDhAt.z;
    float s = vDhAt.w;
    float e = vDhAt.y - abs( d );
    vec2 w1 = vDhRut;
    float loose = 1.0 - dhE( e - 0.55 - 1.1 * n1.g + 0.5 * n2.r, 0.02 );
    float worn = 1.0 - dhE( abs( x ) - 0.62 - ( n1.r - 0.5 ) * 1.0 - ( n2.r - 0.5 ) * 0.42, 0.02 );
    c = dhTones( ${col(0xcb9a5e)}, n1.r * 0.45 + n2.g * 0.55 );
    c = mix( c, dhTones( ${col(0xe0b67c)}, n2.g * 0.6 + n2.r * 0.4 ), loose );
    c = mix( c, dhTones( ${col(0xa3713f)}, n2.r * 0.5 + n1.g * 0.5 ), worn );
    /* the wheels' ruts, wandering, that come and go, with the tyre in them */
    float px = fwidth( s ) + fwidth( d );
    for ( int k = 0; k < ${low ? 1 : 2}; k ++ ) {
      float side = float( k ) * 2.0 - 1.0;
      float r = x - side * 0.17 - ( k == 0 ? w1.r - 0.5 : w1.g - 0.5 ) * 1.5 - ( n2.g - 0.5 ) * 0.07;
      float on = smoothstep( 0.36, 0.46, k == 0 ? w1.g : w1.r );
      float a = abs( r );
      float core = ( 1.0 - dhE( a - 0.052, 0.006 ) ) * on;
      float lip = ( 1.0 - dhE( abs( r + 0.085 ) - 0.026, 0.006 ) ) * on;
      float tread = step( 0.5, fract( s * 9.0 + a * 7.0 ) ) * ( 1.0 - smoothstep( 0.02, 0.05, px ) );
      c *= 1.0 - core * ( 0.4 + 0.2 * tread );
      c *= 1.0 + 0.24 * lip;
    }
    float many = max( dhE( n1.g - 0.56, 0.05 ) * ( 1.0 - worn * 0.7 ), 1.0 - smoothstep( 0.4, 1.3, e ) );
    vec3 stone = mix( c * 0.3, ${col(0xb7a592)} * ( 0.42 + 0.8 * n2.b ), smoothstep( 0.45, 0.72, n2.a ) );
    c = mix( c, stone, smoothstep( 0.1, 0.34, n2.a ) * many );
    /* the grass comes in from the sides */
    float g = 0.05 + 0.95 * n1.r * n2.g + 0.35 * n2.r - 0.12 - e;
    float grown = dhE( g, 0.012 );
    vec3 turf = dhTones( mix( ${col(0x7c9c48)}, ${col(0xa0a854)}, n1.g ), n2.g );
    turf = mix( turf, turf * vec3( 0.62, 0.8, 0.66 ), dhE( n2.r + 0.3 * n1.r - 0.62, 0.012 ) );
    c *= 1.0 - 0.34 * smoothstep( -0.09, 0.0, g );
    c = mix( c, turf, grown );
    /* clods where it is loose, crumbs where it is packed */
    vec2 m = g > 0.0 ? vec2( ${I.grass.at}, ${I.grass.k} ) : ( loose > 0.5 ? vec2( ${I.soil.at}, ${I.soil.k} ) : vec2( ${I.dirt.at}, ${I.dirt.k} ) );
    c = dhForm( c, uv, m.x, m.y, ${I.dirt.ink} );`,
  dhsteps: (I) => `
    float d = vDhAt.x;
    float x = d - vDhAt.z;
    float e = vDhAt.y - abs( d );
    float worn = 1.0 - smoothstep( 0.35, 1.05, abs( x ) + ( n2.r - 0.5 ) * 0.9 + ( n1.r - 0.5 ) * 0.8 );
    c = dhTones( mix( ${col(0x978a80)}, ${col(0xa89276)}, dhE( n1.g - 0.5, 0.03 ) ), n1.r * 0.4 + n2.g * 0.6 );
    c = mix( c, ${col(0xc8bba6)}, worn * 0.8 );
    /* the gutter down each side, and the moss that lives in it */
    float gut = 1.0 - dhE( abs( e - 0.34 ) - 0.13, 0.008 );
    c *= 1.0 - 0.3 * gut;
    vec3 t = texture( uDhInk, vec3( uv * ${I.cobble.k}, ${I.cobble.at} ) ).rgb;
    c *= 0.7 + 0.6 * t.g;
    float moss = 1.0 - smoothstep( 0.3, 1.7, e + ( n2.r - 0.5 ) * 2.2 + ( n1.r - 0.5 ) * 1.6 );
    c = mix( c, c * ${INK} + 0.004, t.r * ${I.cobble.ink} );
    c = mix( c, ${col(0x6f8f45)} * ( 0.7 + 0.5 * n2.g ), moss * clamp( t.r * 1.5 + dhE( moss * n2.g - 0.42, 0.03 ), 0.0, 1.0 ) * 0.9 );
    /* rain left in the low places */
    float wet = n1.r * 0.6 + n2.r * 0.4 - 0.69 - worn * 0.03;
    float pool = dhE( wet, 0.006 );
    c *= 1.0 - 0.42 * smoothstep( -0.09, -0.01, wet );
    /* what a puddle shows: the sky, the clouds in it, and the low sun's side
     * of it gold; more of it the flatter it is looked at */
    vec3 look = normalize( vDhP - cameraPosition );
    float gold = clamp( dot( vec3( look.x, 0.0, look.z ), uDhSunWay ), 0.0, 1.0 );
    vec3 sky = mix( ${col(0x6f9ccb)}, ${col(0xb4cfe6)}, dhE( n2.g - 0.5, 0.02 ) );
    sky = mix( sky, ${col(0xffd9a0)} * 1.4, gold * gold * gold * 0.6 );
    c = mix( c, sky, pool * mix( 0.88, 0.5, clamp( -look.y * 1.6, 0.0, 1.0 ) ) );`,
};

/* The noise as ground that is a view and not a trail reads it, in tiles a
 * hundred metres and more across. */
export const VIEW_READS = (low) => `/* bent as it goes, so no tile lies the way the last one did */
    vec2 far = vDhP.xz + 13.0 * sin( vDhP.zx / 37.0 ) + 5.0 * sin( vDhP.zx / 13.0 + 1.0 );
    vec4 n1 = texture( uDhLand, far / ${low ? '97.0' : '118.0'} );
    vec4 n2 = ${low ? 'n1.grba' : 'texture( uDhLand, uv / 17.0 )'};`;

/*
 * `opts` is { id, low, anisotropy }. Returns { hill, trail } materials and
 * dispose(). A map with ground of its own hands it over as `own`: { hill,
 * trail, and any more: { body(I, low), tint, reads(low), faces } }, `reads` being
 * where it reads the noise if not where a trail does and `faces` what turns its
 * `normal`, with `head` for what they
 * all read, `vert` for what its corners say beside dhAt and `uniforms` for
 * it (../gtring/paint.js).
 */
export function landPaint({
  id, low, anisotropy = 1, sun = [0, 1, 0], own = null, head: ownHead = '', vert = ['', ''], uniforms = null,
}) {
  const way = new THREE.Vector3(sun[0], 0, sun[2]).normalize();
  shared = shared || landTexture();
  shared.anisotropy = Math.max(shared.anisotropy, anisotropy);
  users += 1;
  const ink = inkOf(anisotropy);
  const I = {};
  const cliff = ink.layer('rock').farAt.toFixed(1);
  for (const n of ['rock', 'grass', 'dirt', 'soil', 'cobble', 'paving', 'rubble', 'asphalt', 'water']) {
    const q = ink.layer(n);
    I[n] = {
      at: q.at.toFixed(1), k: (1 / q.m).toFixed(5), ink: q.ink.toFixed(3), far: q.far ? (1 / q.far).toFixed(5) : '0.0',
    };
  }
  const made = [];
  const paint = (kind, body, tint, reads = '', faces = '', code = 0) => {
    const m = cel({
      color: 0xffffff, bands: 2, tint, flat: false, cache: false,
    });
    const was = m.onBeforeCompile;
    const user = was && 'comicUser' in was ? was.comicUser : was;
    m.onBeforeCompile = function dhLand(shader, r) {
      if (user) {
        user.call(this, shader, r);
      }
      shader.uniforms.uDhInk = { value: ink.texture };
      shader.uniforms.uDhSunWay = { value: way };
      shader.uniforms.uDhLand = { value: shared };
      if (uniforms) {
        Object.assign(shader.uniforms, uniforms);
      }
      /* where a trail's ruts wander goes by how far down it is and nothing
       * else, and slowly: its corners read that and not its every pixel. In
       * waves, long ones: read off the paint it turned at every corner of the
       * mesh, and a wheel track was a row of straight pieces */
      const drawn = body(I, low);
      const rut = drawn.includes('vDhRut') ? ['\nvarying vec2 vDhRut;\n', '\n  vDhRut = 0.48 + vec2( 0.15, 0.14 ) * sin( dhAt.w * vec2( 0.23, 0.19 ) + vec2( 0.0, 2.1 ) ) + vec2( 0.11, 0.12 ) * sin( dhAt.w * vec2( 0.071, 0.087 ) + vec2( 1.3, 4.0 ) );\n'] : ['', ''];
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${VERT_HEAD}${rut[0]}${vert[0]}`)
        .replace('#include <project_vertex>', `#include <project_vertex>${VERT_BODY}${rut[1]}${vert[1]}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${head(low, cliff)}${rut[0] && 'varying vec2 vDhRut;\n'}${typeof ownHead === 'function' ? ownHead(I) : ownHead}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 uv = dhFlat();
    /* read with the GPU's own slopes: they are wrong only on the line where
     * the drawing turns a corner, and bringing our own cost a third of the
     * whole frame */
    ${reads || (id === 'surf' ? VIEW_READS(low) : `vec4 n2 = texture( uDhLand, uv / 6.3 );
    vec4 n1 = ${low ? 'n2.grba' : 'texture( uDhLand, vDhP.xz / 31.0 )'};`)}
    vec3 c;
    ${drawn}
    diffuseColor.rgb = c;
  }`);
      if (faces) {
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${faces}`);
      }
      if (code) {
        /* what the pen is told it is: ./light.js */
        shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n  gl_FragColor.a = ${code.toFixed(2)};`);
      }
    };
    m.customProgramCacheKey = () => `dhLand:${id}:${kind}:${low ? 0 : 1}`;
    m.name = `dhLand ${kind}`;
    made.push(m);
    return m;
  };
  const mats = own
    ? Object.fromEntries(Object.entries(own).map(([k, o]) => [k, paint(k, o.body, o.tint, o.reads ? o.reads(low) : '', o.faces, o.code)]))
    : {
      hill: paint('hill', HILL[id], id === 'dhridge' ? 0x4c4a68 : 0x5c5878),
      trail: paint('trail', TRAIL[id] || TRAIL.dhridge, id === 'dhridge' ? 0x5c4458 : 0x565270),
    };
  return {
    ...mats,
    dispose() {
      for (const m of made) {
        m.dispose();
      }
      ink.dispose();
      users -= 1;
      if (users <= 0 && shared) {
        shared.dispose();
        shared = null;
        users = 0;
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* The meshes                                                          */
/* ------------------------------------------------------------------ */

/* Triangles binned by a square of the map, a mesh a square. A corner is
 * { p, n, a }: where it is, which way it faces, and what the paint reads. */
export class LandBins {
  constructor(size) {
    this.size = size;
    this.map = new Map();
  }

  tri(a, b, c, x, z) {
    const key = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`;
    let q = this.map.get(key);
    if (!q) {
      q = { pos: [], nor: [], at: [] };
      this.map.set(key, q);
    }
    for (const v of [a, b, c]) {
      q.pos.push(v.p[0], v.p[1], v.p[2]);
      q.nor.push(v.n[0], v.n[1], v.n[2]);
      q.at.push(v.a[0], v.a[1], v.a[2] || 0, v.a[3] || 0);
    }
  }

  meshes(material, name, cast) {
    const out = [];
    for (const q of this.map.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
      g.setAttribute('dhAt', new THREE.Float32BufferAttribute(q.at, 4));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, material);
      m.name = name;
      m.receiveShadow = true;
      m.castShadow = cast;
      /* after all that stands on it: it is the dearest paint on the map, and
       * what a wall or a rider hides of it is then never painted */
      m.renderOrder = 1;
      m.matrixAutoUpdate = false;
      out.push(m);
    }
    return out;
  }
}
