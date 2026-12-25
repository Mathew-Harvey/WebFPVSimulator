/*
 * paint.js: what Ryusei Ring's ground is painted with, a pixel at a time:
 * the road and all that lies between its walls, the land outside them, and
 * the sea.
 *
 * THE ROAD is one ribbon from wall to wall (./swept.js) and every line on it
 * is drawn here, off how far across it and how far round the lap a pixel
 * lies: tar in three tones with a season's rubber down the line the cars
 * take, darker and in pairs of streaks where they stop; the white lines,
 * rubbed where tyres cross them; kerbs in red and white; a strip of green
 * carpet behind; mown grass in bands; raked gravel; the grid and the line.
 * So an edge is a pixel wide from the seat of a car and from a quad at
 * thirty metres, and not one of them is a triangle.
 *
 * It says the same as ./ground.js, which is what the tyres feel: the kerb a
 * driver sees is the kerb they hit.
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
import { landPaint } from '../downhill/land.js';
import { circuit, ring } from './course.js';

const col = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`;
};
const f = (v) => v.toFixed(3);

/* The grid: ../../game/gt/race.js gridAt says where the cars stand. */
export const GRID = { first: 6, gap: 8.4, out: 2.7, nose: 2.75, rows: 6 };

/*
 * WHAT EACH PLACE IS PAINTED WITH: its road, off the photographs it was
 * surveyed from; the tarmac past the edge of it, older and paler; the grass
 * by it; what grows further off; its gravel; the leaves of its woods seen
 * from above; and any paint of its own on the kerbs and the run offs, by
 * the letters of ./course.js INKS.
 */
const INK_OF = {
  r: 0xd6342c, w: 0xf4efe4, g: 0x2f8f62, y: 0xf0b92c, b: 0x2c68b4, k: 0x2b2a34, c: 0xb6aea2, d: 0xb7a062, s: 0x63aee0,
};
const TONES = {
  gtring: {
    tar: 0x7e858f, pave: 0x96979a, turf: [0x6c9a46, 0x5c8a40], dry: 0xaeac58, meadow: [0x7fa848, 0xb4b654], under: [0x66853e, 0x86783e], sand: 0xdcc294, leaf: [0x3f7a48, 0x82b24c, 0x24504a],
  },
  gteifel: {
    tar: 0x6c727c, pave: 0x8b8c8c, turf: [0x5e8e46, 0x4f7e40], dry: 0x9aa052, meadow: [0x73a048, 0xa0aa50], under: [0x4f6d3c, 0x6a673c], sand: 0xcdbb98, leaf: [0x2f624a, 0x6e9e4a, 0x1b4240],
  },
  gtparco: {
    tar: 0x788289, pave: 0x959890, turf: [0x6c9c4a, 0x5c8c44], dry: 0xa8a45c, meadow: [0x86ac4c, 0xb8b45a], under: [0x6c883e, 0x86783e], sand: 0xd8c8a4, leaf: [0x4f8a45, 0x98bc50, 0x2c5e4a], inks: { b: 0x2f74b0 },
  },
  gtardennes: {
    tar: 0x707a82, pave: 0x7f868c, turf: [0x3f7a47, 0x346b40], dry: 0x6c8c4c, meadow: [0x427646, 0x5d8a4c], under: [0x355a3c, 0x465238], sand: 0xcbbda2, leaf: [0x235343, 0x4c8048, 0x133539], inks: { y: 0xf4d24a, r: 0xdb3d3a },
  },
  gtreiho: {
    tar: 0x80858d, pave: 0x908e8c, turf: [0xb0aa82, 0x9a9a6c], dry: 0xc8bc90, meadow: [0x9f9c68, 0xbab080], under: [0x8a8450, 0x9c8654], sand: 0xc9b890, leaf: [0x6a7a4c, 0xa89a62, 0x46543c], inks: { g: 0x3a9a70, d: 0xc8b47a },
  },
  gtmount: {
    tar: 0x706f6e, pave: 0x8c877c, turf: [0xb0a062, 0x9b9154], dry: 0xcfb670, meadow: [0xa09e58, 0xcdb46e], under: [0x7f7c44, 0xa38f52], sand: 0xdcc79c, leaf: [0x5c7a4a, 0x93a25a, 0x3a5444],
  },
  gtridge: {
    tar: 0x868c90, pave: 0x9c9a94, turf: [0xd3be84, 0xc4ae72], dry: 0xe0cd98, meadow: [0xcdb67c, 0xdccb96], under: [0xb09a66, 0xa48c5c], sand: 0xd6bf94, leaf: [0x54703e, 0x8a9a4c, 0x36503a], inks: { y: 0xf2c02e },
  },
  gtnuit: {
    tar: 0x5f6670, pave: 0x737981, turf: [0x7c9a4e, 0x6a8a46], dry: 0xb4a660, meadow: [0x849e50, 0xb2aa5e], under: [0x5e6e40, 0x7e6c44], sand: 0xdac49c, leaf: [0x3c6a4a, 0x7c9c50, 0x244a42], inks: { y: 0xf3e29a, b: 0x3578bc, s: 0x5aa2de },
  },
};
TONES.gteifelgp = { ...TONES.gteifel, tar: 0x85878b, pave: 0x9d9b97, turf: [0x6e924a, 0x5e8244], sand: 0xd6c9b2 };

/* What the land by the road is painted with here, for a mirror to look back
 * over (../../game/gt/cockart.js) and a wheel to throw up (trackfx.js there),
 * and the sky of the hour that is picked: at dusk every mirror had a blue morning in it. */
export function landOf(light) {
  const C = circuit();
  const { turf, leaf, tar, sand } = TONES[C.id] || TONES.gteifel;
  return { wet: !!C.wet, turf: turf[0], worn: turf[1], sand, leaf, tar, sky: light && light.sky };
}

/* The letters as a list the shader counts into. */
const inksIn = (T) => {
  const own = { ...INK_OF, ...(T.inks || {}) };
  return `const vec3 GTI[ 16 ] = vec3[ 16 ]( ${Array.from({ length: 16 }, (u, i) => col(own['.rwgybkcds'[i]] || 0xffffff)).join(', ')} );
/* the k-th paint of a code, and how many it has */
vec3 gtInk( int code, float k ) {
  return GTI[ ( code >> ( 4 * int( k ) ) ) & 15 ];
}
float gtMany( int code ) {
  return code > 4095 ? 4.0 : ( code > 255 ? 3.0 : ( code > 15 ? 2.0 : 1.0 ) );
}
float gtHash( float v ) {
  return fract( sin( v * 12.9898 ) * 437.585 );
}
/* MARKS CARS LEFT where they ran out of road: pairs of black lines going
 * wide of the lap a hand in every metre, no two pairs as long or as dark.
 * \`w\` is metres past the edge, and the answer how black. */
float gtSkids( float w, float s, float px ) {
  float t = ( w - 0.075 * s ) / 2.6;
  float id = floor( t );
  float h = gtHash( id );
  float run = s / ( 70.0 + 60.0 * h ) + h * 7.0;
  float on = smoothstep( 0.0, 0.16, fract( run ) - 0.42 ) * step( gtHash( id + floor( run ) * 7.1 ), 0.52 );
  float at = abs( abs( t - id - 0.5 ) - 0.3 ) * 2.6;
  return on * ( 1.0 - smoothstep( 0.09, 0.13 + px * 0.6, at ) ) * ( 0.5 + 0.5 * h );
}
`;
};

/*
 * THE ROAD, and all that lies between the walls: ./swept.js roadMeshes says
 * what a corner of it carries. Out from the middle: tar, with the line the
 * cars have blacked in; the white line; perhaps a hand of tar more; a kerb;
 * what is painted; what is tarmac; and grass or gravel to the wall.
 */
const ROAD = (T, C, EXIT) => (I, low) => `
    float d = vDhAt.x;
    float s = vDhAt.y;
    float a = abs( d );
    float kw = vDhAt.z;
    float px = fwidth( d ) + fwidth( s ) * 0.3;
    float out1 = a - vDhRd.w;
    float brk = vDhRd.y;
    /* noise drawn out along the road, as rubber and wear are */
    vec4 st = texture( uDhLand, vec2( d / 5.3, s / 83.0 ) );
    vec2 way = vec2( d, s );
    float mk = ${I.asphalt.at};
    float mkS = ${I.asphalt.k} * 0.62;
    float mkI = 0.0;
    /* what stands up beside this throws a little shade on it */
    float shade = 0.0;
    if ( out1 < 0.0 ) {
      /* TAR: three greys in long smears, never blots */
      float tone = st.r * 0.46 + n2.g * 0.3 + n1.r * 0.24;
      c = ${col(T.tar)} * ( 0.91 + 0.06 * dhE( tone - 0.44, 0.015 ) + 0.07 * dhE( tone - 0.58, 0.015 ) );
      float x = d - vDhRd.x;
      ${low || C.wet ? '' : `/* the stones in it, till they are too small to see, and off the line
       * the crumbs of rubber everybody's tyres have thrown there */
      vec4 ag = texture( uDhLand, way * 2.7 );
      c *= 1.0 + ( ag.b - 0.5 ) * ag.a * 0.42 + ( ag.g - 0.5 ) * 0.1;
      c *= 1.0 - 0.32 * ag.a * smoothstep( 3.0, 5.0, abs( x ) ) * dhE( n2.r - 0.5, 0.06 );`}
      /* LAID AGAIN: one length of the lap is not the age of the next, and
       * here and there one hand of it was dug up and filled, darker, with a
       * line of tar poured round it */
      float part = s / 236.0;
      float joint = abs( fract( part + 0.5 ) - 0.5 ) * 236.0;
      c *= 0.96 + 0.08 * gtHash( floor( part ) );
      float cell = floor( s / 43.0 );
      float hs = gtHash( cell );
      float in1 = min( s - cell * 43.0 - 4.0 - 9.0 * hs, cell * 43.0 + 16.0 + 24.0 * hs - s );
      in1 = min( in1, ( fract( hs * 9.7 ) < 0.5 ? d : - d ) + 0.12 );
      in1 = hs > 0.56 ? in1 : - 1.0;
      c *= 1.0 - 0.13 * dhE( in1, 0.008 );
      float pour = max( 1.0 - smoothstep( 0.035, 0.05 + px * 0.6, abs( in1 + 0.02 ) ), 1.0 - smoothstep( 0.03, 0.05 + px * 0.6, joint ) );
      /* and the paver's own joint, a lane in from the middle */
      pour = max( pour, ( 1.0 - smoothstep( 0.015, 0.03 + px * 0.6, abs( d - 0.4 + ( st.g - 0.5 ) * 0.1 ) ) ) * 0.7 * smoothstep( 0.3, 0.5, st.b * 0.0 + n1.g ) );
      c *= 1.0 - 0.42 * pour * ( 1.0 - smoothstep( 0.05, 0.3, px ) );
      /* THE LINE: rubber laid down, a car and a bit wide, heavier where they
       * brake, and the streaks of two wheels in it */
      float rub = 1.0 - smoothstep( 0.8, 2.7, abs( x ) + ( st.r - 0.5 ) * 1.3 );
      c = mix( c, c * ${col(0x86828c)}, rub * ( 0.66 + 0.34 * brk ) );
      float w = abs( x + ( st.g - 0.5 ) * 1.4 );
      float lane = 1.0 - dhE( abs( w - 0.82 ) - 0.14, 0.02 );
      float on = dhE( st.g * 0.35 + n2.r * 0.45 + n1.g * 0.2 - 0.6 + 0.3 * brk + 0.1 * rub, 0.02 );
      c *= 1.0 - lane * on * ( 0.16 + 0.42 * brk );
      /* dust off the line, and the edge of the tar going to crumbs */
      c = mix( c, ${col(0xb6aca0)}, 0.12 * smoothstep( 2.8, 5.4, abs( x ) ) * ( 0.4 + n2.g ) );
      c = mix( c, ${col(T.sand)} * 0.86, 0.5 * step( kw, 0.1 ) * dhE( out1 + 0.3 * n2.r + 0.16 * n2.g + 0.02, 0.03 ) );
      mkI = ${I.asphalt.ink} * 0.4 * smoothstep( 0.5, 0.62, n1.r );
      ${C.cork ? `/* THE TROUGH round the inside of a hairpin: slabs of concrete laid
       * square, no two the same grey, a joint filled with tar every four and
       * a half metres and one along the middle, stained where the wet runs
       * down them and polished where the wheels go; and at the lip a black
       * seam, with the tar broken away over it */
      for ( int q = 0; q < 2; q ++ ) {
        vec3 ck = uGtCork[ q ];
        float in2 = min( s - ck.x, ck.y - s );
        float side = d * sign( ck.z ) - vDhRd.w + abs( ck.z );
        if ( in2 > 0.0 && side > -0.16 ) {
          float bay = s / 4.6 + 0.5;
          float row1 = step( 1.75, side );
          float hb = gtHash( floor( bay ) + row1 * 17.0 );
          vec3 slab = dhTones( mix( ${col(0xbcbab4)}, ${col(0xd4d2cb)}, hb ), n1.r * 0.4 + n2.g * 0.6 );
          slab *= 0.94 + 0.1 * dhE( n2.r - 0.4 - 0.2 * hb, 0.03 );
          slab = mix( slab, ${col(0x8b8883)}, 0.34 * dhE( st.g * 0.3 + n1.g * 0.7 - 0.56, 0.03 ) );
          slab *= 1.0 - 0.3 * rub * ( 0.5 + 0.5 * dhE( st.r - 0.42, 0.05 ) );
          slab *= 1.0 - 0.26 * lane * on;
          float jt = abs( fract( bay ) - 0.5 ) * 4.6;
          jt = 2.3 - jt;
          float seam = max( 1.0 - smoothstep( 0.035, 0.06 + px * 0.6, jt + ( n2.g - 0.5 ) * 0.03 ), 1.0 - smoothstep( 0.03, 0.05 + px * 0.6, abs( side - 1.75 ) ) );
          slab *= 1.0 - 0.62 * seam * ( 1.0 - 0.6 * smoothstep( 0.1, 0.6, px ) );
          /* a corner gone here and there, filled with whatever there was */
          slab = mix( slab, ${col(T.tar)} * 0.8, step( 0.7, hb ) * dhE( 0.5 - length( vec2( jt, abs( side - 1.75 ) ) ) + ( n2.r - 0.5 ) * 0.5, 0.02 ) );
          /* and the lip */
          float edge1 = side + ( n2.r - 0.5 ) * 0.16;
          slab = mix( ${col(0x24232b)}, slab, dhE( edge1 - 0.13 - px * 0.3, 0.02 ) );
          slab *= 1.0 - 0.22 * ( 1.0 - smoothstep( 0.1, 0.6, side ) );
          c = slab;
        }
      }` : ''}
      ${low ? '' : C.wet ? `/* AFTER RAIN: dark, dry where the cars have gone round and wet to
       * either side of it, standing in the hollows; and the sky lies in it,
       * the more the flatter it is seen, in long broken pieces */
      float wet = dhE( n1.r * 0.42 + st.g * 0.38 + n2.g * 0.2 - 0.41 - 0.22 * rub, 0.03 );
      c *= 0.9 - 0.2 * wet;
      vec3 look = normalize( vDhP - cameraPosition );
      float sh = clamp( 1.0 + look.y * ( 3.0 - 1.6 * wet ), 0.0, 1.0 );
      float to = clamp( dot( look.xz, uDhSunWay.xz ), 0.0, 1.0 );
      to *= to;
      sh *= sh;
      vec3 sky = mix( ${col(0xa9c6e4)}, ${col(0xfff0cc)}, to );
      c = mix( c, sky, sh * ( 0.1 + 0.68 * wet * ( 0.7 + 0.3 * dhE( st.r - 0.5, 0.03 ) ) ) );` : `/* A LOW SUN ON WORN TAR: looking toward it, and flat along the road,
       * the stones shine, most where tyres have polished them */
      vec3 look = normalize( vDhP - cameraPosition );
      float sh = clamp( 1.0 + look.y * 3.4, 0.0, 1.0 );
      float to = clamp( dot( look.xz, uDhSunWay.xz ), 0.0, 1.0 );
      to *= to;
      sh *= sh * ( 0.1 + 0.9 * to * to );
      c += ${col(0xffe2b8)} * sh * ( 0.3 + 0.5 * rub ) * ( 0.6 + 0.8 * n2.g );`}
      /* the white line, and what tyres have taken off it */
      float wh = 1.0 - dhE( abs( out1 + 0.2 ) - 0.085, 0.004 );
      wh *= 1.0 - 0.7 * dhE( n2.g + ( st.r - 0.5 ) * 0.5 - 0.68, 0.03 );
      c = mix( c, ${col(0xf3efe6)} * ( 0.86 + 0.16 * n2.r ), wh );
      if ( abs( s - uGtStart.x + 60.0 ) < 64.0 ) {
        /* the line, and the boxes the cars wait in */
        float al = s - uGtStart.x;
        ${C.real ? `float row = 1.0 - dhE( abs( al ) - 0.3, 0.01 );
        c = mix( c, ${col(0xf6f2ea)}, row * 0.94 );` : `float sq = mod( floor( d / 0.55 ) + floor( al / 0.55 ), 2.0 );
        float row = 1.0 - dhE( abs( al ) - 0.55, 0.01 );
        c = mix( c, mix( ${col(0x26232c)}, ${col(0xf6f2ea)}, sq ), row * 0.94 );`}
        float back = ${f(-GRID.first + GRID.nose)} - al - ( d > 0.0 ? 0.0 : ${f(GRID.gap)} );
        float nth = floor( back / ${f(GRID.gap * 2)} );
        float m = back - nth * ${f(GRID.gap * 2)};
        float bx = abs( a - ${f(GRID.out)} );
        float box = ( 1.0 - dhE( abs( m - 0.09 ) - 0.09, 0.005 ) ) * ( 1.0 - dhE( bx - 1.28, 0.01 ) );
        box = max( box, ( 1.0 - dhE( abs( bx - 1.2 ) - 0.08, 0.005 ) ) * ( 1.0 - dhE( abs( m - 0.6 ) - 0.6, 0.01 ) ) );
        if ( nth >= 0.0 && nth < ${f(GRID.rows)} ) c = mix( c, ${col(0xf6f2ea)}, box * ( 1.0 - 0.5 * dhE( n2.g - 0.62, 0.04 ) ) );
      }
    } else {
      /* PAST THE LINE. What stands up first: a kerb, or a hump behind it */
      float in1 = out1 - vDhRo.w;
      float at1 = in1 / max( kw, 0.05 );
      int ink = int( vDhRi.x + 0.5 );
      float high = 0.0;
      if ( vDhRi.w > 0.5 ) {
        float hf = floor( vDhRi.w / 128.0 );
        float at2 = ( out1 - hf * 0.05 ) / max( ( vDhRi.w - hf * 128.0 ) * 0.05, 0.05 );
        shade = 1.0 - smoothstep( 0.0, 0.5, at2 < 0.5 ? - at2 : at2 - 1.0 );
        if ( at2 >= 0.0 && at2 <= 1.0 ) {
          at1 = at2;
          ink = int( vDhRi.z + 0.5 );
          high = 1.0;
        }
      }
      if ( high > 0.5 || ( kw > 0.1 && at1 >= 0.0 && at1 <= 1.0 ) ) {
        /* THE KERB: blocks of its colours in turn, each cast by itself, so
         * there is a joint between two; ribbed across, worn to the concrete
         * at its front, black where tyres climb it, and standing up at the
         * back by the edge you see it by */
        float many = gtMany( ink );
        float pair = many < 1.5 ? 1.6 : ${f(C.pair || 3.2)} * many * 0.5 * ( high > 0.5 ? 0.6 : 1.0 );
        float g = fract( s / pair ) * many;
        float k0 = min( floor( g ), many - 1.0 );
        float soft = clamp( fwidth( s ) / pair * many, 0.004, 1.0 );
        vec3 one = gtInk( ink, k0 );
        vec3 two = gtInk( ink, k0 > many - 1.5 ? 0.0 : k0 + 1.0 );
        c = mix( one, two, smoothstep( 1.0 - soft, 1.0, g - k0 ) * 0.5 + smoothstep( soft * 2.0, 0.0, g - k0 ) * 0.0 );
        c *= 0.88 + 0.16 * dhE( n2.g * 0.6 + n1.r * 0.4 - 0.47, 0.02 );
        float near1 = 1.0 - smoothstep( 0.05, 0.14, px );
        c *= 1.0 - 0.3 * near1 * ( 1.0 - smoothstep( 0.012, 0.03, min( g - k0, 1.0 - g + k0 ) / many * pair ) );
        /* the paint gone, and the concrete under it */
        c = mix( c, ${col(0xb3aa9e)}, 0.75 * dhE( n2.r * 0.55 + st.g * 0.45 - 0.62 - 0.1 * at1, 0.02 ) );
        ${low ? '' : `/* ribs: the lit side of each, and the side away from the sun */
        float rb = fract( s * 2.0 ) - 0.5;
        c *= 1.0 + near1 * ( rb > 0.0 ? 0.07 : - 0.13 ) * step( 0.1, at1 );`}
        /* black from tyres, most of it on the road's side */
        c *= 1.0 - 0.5 * dhE( st.r + 0.34 * ( 1.0 - at1 ) - 0.74, 0.03 );
        /* its front, chamfered, its back in shade, and a line round it */
        float wide1 = max( kw, 0.3 );
        c *= 1.0 - 0.5 * ( 1.0 - dhE( min( at1, 1.0 - at1 ) * wide1 - 0.03, 0.004 ) );
        c *= 1.0 + 0.1 * ( 1.0 - smoothstep( 0.08, 0.2, at1 ) );
        shade = 0.0;
      } else {
        if ( kw > 0.1 && at1 > 1.0 ) shade = max( shade, 1.0 - smoothstep( 0.0, 0.42, in1 - kw ) );
        float bw = vDhRo.z - vDhRo.y;
        int bi = int( vDhRi.y + 0.5 );
        float bt = ( out1 - vDhRo.y ) / max( bw, 0.05 );
        bool band = bi > 0 && bt >= 0.0 && bt <= 1.0;
        bool hard = out1 < max( vDhRo.x, vDhRo.w );
        if ( hard ) {
          /* TARMAC PAST THE EDGE, rolled in lanes and left to the weather */
          float tone = st.g * 0.4 + n2.r * 0.32 + n1.g * 0.28;
          c = ${col(T.pave)} * ( 0.9 + 0.07 * dhE( tone - 0.42, 0.015 ) + 0.07 * dhE( tone - 0.58, 0.015 ) );
          float jt = min( abs( fract( out1 / 3.7 + 0.5 ) - 0.5 ) * 3.7, abs( fract( s / 38.0 ) - 0.5 ) * 38.0 );
          c *= 1.0 - 0.34 * ( 1.0 - smoothstep( 0.02, 0.04 + px * 0.6, jt ) ) * ( 1.0 - smoothstep( 0.1, 0.5, px ) );
          mkI = ${I.asphalt.ink} * 0.4 * smoothstep( 0.46, 0.6, n1.g );
          ${EXIT ? `/* the line a car coming out of the pits keeps behind */
          float ex = step( mod( s - uGtExit.x, uGtStart.y ), uGtExit.y ) * step( 0.0, d * uGtExit.z );
          c = mix( c, ${col(0xf3efe6)}, 0.92 * ex * ( 1.0 - dhE( abs( out1 - vDhRo.x + 3.9 ) - 0.075, 0.004 ) ) );` : ''}
        }
        /* where gravel begins, and stones off it carried onto what is not */
        float tg = out1 - vDhAt.w + ( n2.r - 0.5 ) * 0.5 + ( n1.g - 0.5 ) * 0.5;
        if ( ! hard ) {
          float stone = dhE( tg, 0.02 );
          /* the grass, mown in bands across the way */
          float cut = dhE( abs( fract( ( s + d * 0.55 ) / 13.0 ) - 0.5 ) - 0.25, 0.006 );
          vec3 turf = mix( ${col(T.turf[0])}, ${col(T.turf[1])}, cut );
          turf = dhTones( mix( turf, ${col(T.dry)}, dhE( n1.g * 0.6 + n2.r * 0.4 - 0.62, 0.05 ) * 0.42 ), n2.g * 0.6 + n1.r * 0.4 );
          /* earth where wheels have been off the tar, and thrown out of the trap */
          float foot = max( max( vDhRo.x, kw > 0.1 ? vDhRo.w + kw : 0.0 ), bi > 0 ? vDhRo.z : 0.0 );
          float bare = max( 1.0 - smoothstep( 0.0, 0.5, out1 - foot + ( n2.g - 0.5 ) * 0.8 ), 1.0 - smoothstep( 0.0, 0.5, abs( tg ) ) );
          turf = mix( turf, dhTones( ${col(T.dirt || 0x94836a)}, n2.r ), dhE( bare - 0.5, 0.08 ) * 0.8 );
          /* THE GRAVEL, raked along the way, deep where it starts, and the
           * furrows of whoever has been in it */
          vec3 sand = dhTones( ${col(T.sand)}, n2.g * 0.5 + n1.r * 0.5 );
          sand *= 0.9 + 0.13 * dhE( abs( fract( d * 1.35 + ( n1.r - 0.5 ) * 0.8 ) - 0.5 ) - 0.2, 0.03 ) * ( 1.0 - smoothstep( 0.1, 0.3, px ) );
          sand = mix( sand, ${col(T.sand)} * ( 0.42 + 0.8 * n2.b ), n2.a * 0.8 );
          sand *= 1.0 - 0.42 * ( 1.0 - smoothstep( 0.0, 0.22, tg ) );
          sand *= 1.0 + 0.12 * ( 1.0 - smoothstep( 0.05, 0.2, abs( tg - 0.42 ) ) );
          c = mix( turf, sand, stone );
          mk = stone > 0.5 ? ${I.dirt.at} : ${I.grass.at};
          mkS = stone > 0.5 ? ${I.dirt.k} : ${I.grass.k};
          mkI = ( stone > 0.5 ? ${I.dirt.ink} * 0.6 : ${I.grass.ink} * 0.8 );
        }
        if ( band ) {
          /* PAINT, in stripes along the way, and what the weather and the
           * cars have had of it */
          float many = gtMany( bi );
          float g = bt * many;
          float k0 = min( floor( g ), many - 1.0 );
          vec3 p = gtInk( bi, k0 );
          p *= 0.9 + 0.12 * dhE( n2.g * 0.5 + n1.g * 0.5 - 0.5, 0.02 );
          float worn = dhE( st.r * 0.5 + n2.r * 0.5 - 0.66, 0.02 );
          bool dry = bi == 8;
          c = mix( c, p, dry ? 0.9 : ( 1.0 - 0.6 * worn ) );
          float line = min( g - k0, 1.0 - g + k0 ) * bw / many;
          /* a wide one has a white line round it, a strip of carpet its hem */
          c = mix( c, ${col(0xf3efe6)}, ( dry ? 0.0 : 0.85 ) * ( 1.0 - dhE( abs( line - 0.09 ) - 0.045, 0.004 ) ) * step( many < 1.5 ? 0.3 : 1.4, bw / many ) );
          mkI = dry ? 0.5 : mkI * 0.4;
        }
        ${low ? '' : `if ( hard || band || tg > 0.0 ) {
          float mark = gtSkids( out1, s, px );
          c *= 1.0 - mark * ( hard || band ? 0.55 : 0.3 );
        }`}
        c = mix( c, ${col(T.sand)}, hard ? 0.5 * n2.a * dhE( 0.8 - vDhAt.w + out1 + 1.6 * n1.r, 0.3 ) * step( vDhAt.w, vDhRd.z - vDhRd.w ) : 0.0 );
      }
    }
    c *= 1.0 - 0.45 * shade;
    /* what gathers at the foot of a wall */
    c *= 1.0 - 0.32 * ( 1.0 - smoothstep( 0.1, 1.0, vDhRd.z - a + ( n2.g - 0.5 ) * 0.6 ) );
    c = dhMark( c, way, mk, mkS, mkI, 0.0 );`;

/* THE LAND. vDhAt is its steepness, whether it is a pad (and below nought,
 * how far under a wood's crown), how far past the wall it is, and its height. */
const LAND = (T, C) => (I) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.42 + ( n2.g - 0.5 ) * 0.2;
    float open = dhE( n1.g * 0.6 + n2.r * 0.4 - 0.5 + vDhAt.w * 0.002, 0.02 );
    /* past sixty metres it says how dry the field is (./swept.js) */
    float fld = max( vDhAt.z - 60.0, 0.0 ) * 0.018;
    vec3 meadow = dhTones( mix( ${col(T.meadow[0])}, ${col(T.meadow[1])}, smoothstep( 0.52, 0.76, n1.r + fld ) ), n2.g * 0.6 + n1.g * 0.4 );
    vec3 wood = dhTones( mix( ${col(T.under[0])}, ${col(T.under[1])}, dhE( n1.r * 0.6 + n2.g * 0.4 - 0.55, 0.02 ) ), n2.g * 0.7 + n1.r * 0.3 );
    c = mix( meadow, wood, open * smoothstep( 6.0, 26.0, vDhAt.z ) * ( 1.0 - fld ) );
    /* flowers in the banks */
    float bloom = n2.a * dhE( n1.g - 0.55, 0.03 );
    c = mix( c, mix( ${col(0xf4dc7a)}, ${col(0xf6f0ea)}, n1.r ) * ( 0.7 + 0.4 * n2.b ), bloom * 0.8 );
    /* a trodden path behind the wall */
    float path = dhE( 1.9 + ( n2.r - 0.5 ) * 1.5 + ( n1.r - 0.5 ) * 1.2 - vDhAt.z, 0.06 );
    c = mix( c, dhTones( ${col(0xb8946a)}, n2.g * 0.6 + n1.g * 0.4 ), path );
    float scree = dhE( st - 0.78, 0.015 );
    float wall = dhE( st - 1.0, 0.02 );
    vec3 rock = mix( dhTones( ${col(0x9a8a82)}, n2.g ), dhTones( ${col(0xb3a294)}, n1.g * 0.5 + n2.r * 0.5 ), wall );
    rock = mix( rock, rock * ( 0.5 + 0.95 * n2.b ), n2.a * ( 1.0 - wall ) );
    c = mix( c, rock, scree );
    c *= 1.0 - 0.34 * scree * ( 1.0 - smoothstep( 0.0, 0.07, st - 0.78 ) );
    vec3 m = st > 0.78 ? vec3( ${I.rock.at}, ${I.rock.k}, 0.95 * scree ) : vec3( ${I.grass.at}, ${I.grass.k}, ${I.grass.ink} );
    float far = st > 0.78 ? ${I.rock.far} : 0.0;
    ${C.woods ? `/* A WOOD FROM OVER IT: crowns five metres across, each lit on the side
     * the sun is and dark between, no two of a height or a green */
    if ( vDhAt.y < -0.02 ) {
      vec2 q = vDhP.xz / 5.3;
      q.x += 0.5 * mod( floor( q.y ), 2.0 );
      vec2 id = floor( q );
      vec3 hs = fract( sin( vec3( dot( id, vec2( 12.99, 78.23 ) ), dot( id, vec2( 39.35, 11.13 ) ), dot( id, vec2( 73.16, 52.24 ) ) ) ) * vec3( 437.58, 263.41, 197.31 ) );
      vec2 o = fract( q ) - 0.5 - ( hs.xy - 0.5 ) * 0.34;
      float r = length( o ) + ( n2.g - 0.5 ) * 0.22;
      float lit = dot( o, -uDhSunWay.xz );
      vec3 leaf = mix( ${col(T.leaf[0])}, ${col(T.leaf[1])}, step( 0.72, hs.z ) * 0.8 );
      leaf *= 0.86 + 0.3 * hs.x;
      vec3 k = leaf * ( 0.8 + 0.5 * dhE( -lit - 0.02 + ( n2.r - 0.5 ) * 0.2, 0.02 ) );
      k = mix( k, ${col(T.leaf[2])}, dhE( r - 0.46, 0.03 ) );
      /* the side of the wood, where it comes down to the open */
      float side = smoothstep( 0.9, 1.7, vDhAt.x );
      k = mix( k, ${col(T.leaf[2])} * ( 0.55 + 0.6 * n2.g ), side * 0.8 );
      float in1 = dhE( -vDhAt.y - 0.3 + ( n2.r - 0.5 ) * 0.2, 0.03 );
      c = mix( c, k, in1 );
      if ( in1 > 0.5 ) { m = vec3( ${I.grass.at}, ${I.grass.k} * 0.4, 0.0 ); far = 0.0; }
    }` : ''}
    /* THE PADS: concrete laid in bays, stained, with the bays marked out */
    if ( vDhAt.y > 0.02 ) {
      float pad = dhE( vDhAt.y - 0.55 + ( n2.r - 0.5 ) * 0.3, 0.03 );
      vec3 k = dhTones( mix( ${col(0xb9b3ac)}, ${col(0xa8a19c)}, dhE( n1.g - 0.5, 0.02 ) ), n1.r * 0.6 + n2.g * 0.4 );
      vec2 j = abs( fract( vDhP.xz / 5.0 ) - 0.5 );
      float jw = fwidth( vDhP.x ) + fwidth( vDhP.z );
      k *= 1.0 - 0.3 * ( 1.0 - smoothstep( 0.003, 0.006 + jw * 0.2, 0.5 - max( j.x, j.y ) ) ) * ( 1.0 - smoothstep( 0.05, 0.2, jw ) );
      k *= 1.0 - 0.16 * dhE( n1.r * 0.5 + n2.r * 0.5 - 0.6, 0.02 );
      ${ring().measured ? '' : `if ( vDhP.z > 207.0 && vDhP.z < 224.0 ) {
        /* the pit lane: tar, with its two lines. A surveyed circuit's is where
         * its garages are, and ./places.js lays it */
        k = mix( k, dhTones( ${col(0x787884)}, n2.g * 0.5 + n1.r * 0.5 ), step( 211.4, vDhP.z ) * step( vDhP.z, 219.8 ) );
        float ln = min( abs( vDhP.z - 211.4 ), abs( vDhP.z - 219.8 ) );
        k = mix( k, ${col(0xf3efe6)}, ( 1.0 - dhE( ln - 0.08, 0.004 ) ) * 0.9 );
        ln = abs( vDhP.z - 208.4 );
        k = mix( k, ${col(0xe8b23a)}, ( 1.0 - dhE( ln - 0.07, 0.004 ) ) * step( 0.4, fract( vDhP.x / 1.6 ) ) * 0.9 );
      }`}
      c = mix( c, k, pad );
      if ( pad > 0.5 ) {
        /* (slabs where people walk, and none on the tar the cars go down) */
        m = vec3( ${I.paving.at}, ${I.paving.k}, ${I.paving.ink} * 0.4 )${ring().measured ? '' : ' * ( 1.0 - step( 211.4, vDhP.z ) * step( vDhP.z, 219.8 ) )'};
        far = 0.0;
      }
    }
    c = dhMark( c, uv, m.x, m.y, m.z, far );`;

/* THE SEA. vDhAt.x is how far out from the quay. */
export const SEA = (I, low) => `
    vec2 q = vDhP.xz;
    vec4 w1 = texture( uDhLand, q / 71.0 + uGtT * vec2( 0.0052, 0.0034 ) );
    vec4 w2 = ${low ? 'w1.grba' : 'texture( uDhLand, q / 19.0 + uGtT * vec2( -0.011, 0.013 ) )'};
    float h = w1.r * 0.55 + w2.g * 0.45;
    vec3 look = normalize( vDhP - cameraPosition );
    float flatness = 1.0 - clamp( -look.y * 1.8, 0.0, 1.0 );
    float shore = 1.0 - smoothstep( 2.0, 70.0, vDhAt.x );
    c = mix( ${col(0x1c5a94)}, ${col(0x2b7fae)}, dhE( h - 0.5, 0.012 ) );
    c = mix( c, ${col(0x3fb0b2)}, shore * ( 0.45 + 0.35 * dhE( h - 0.45, 0.02 ) ) );
    c = mix( c, ${col(0x7fc6d8)}, dhE( h - 0.64, 0.01 ) * 0.7 );
    /* the sky lying on it, the more the flatter it is seen */
    float gold = clamp( dot( normalize( vec3( look.x, 0.0, look.z ) + 1e-4 ), uDhSunWay ), 0.0, 1.0 );
    gold *= gold;
    gold *= gold;
    vec3 sky = mix( ${col(0x9ccbee)}, ${col(0xffcf94)}, gold );
    c = mix( c, sky, flatness * flatness * ( 0.42 + 0.3 * w1.g ) );
    /* and the sun, broken up in the waves */
    float sp = w1.g * 0.5 + w2.r * 0.5;
    float glint = dhE( sp - 0.7 + 0.24 * gold * flatness, 0.012 ) * gold * flatness;
    c = mix( c, vec3( 2.1, 1.65, 1.0 ), glint * 0.9 );
    /* foam along the stones */
    float lap = vDhAt.x + ( w2.r - 0.5 ) * 5.0 + sin( uGtT * 0.5 + q.x * 0.05 ) * 0.7;
    float foam = max( 1.0 - dhE( lap - 1.2, 0.05 ), ( 1.0 - dhE( abs( lap - 4.6 ) - 0.28, 0.05 ) ) * dhE( w1.r - 0.45, 0.03 ) );
    c = mix( c, ${col(0xf2f8f6)}, foam * step( -4.0, vDhAt.x ) * 0.9 );`;

/* Where the tarmac past the garages is wide enough for a lane out of them:
 * from where on the lap, for how many metres, and on which hand. */
function pitExit(R) {
  let best = null;
  for (const [kind, , , , , along, , , s, d] of R.things) {
    if (kind !== 'pits') {
      continue;
    }
    const side = d < 0 ? 0 : 1;
    const from = Math.round((s + along + 12) / R.step);
    let i = 0;
    while (i < 260 && R.pave[side][(((from + i) % R.n) + R.n) % R.n] > 5) {
      i += 1;
    }
    if (i * R.step > 50 && (!best || i * R.step > best.y)) {
      best = new THREE.Vector3((((from % R.n) + R.n) % R.n) * R.step, i * R.step, side ? 1 : -1);
    }
  }
  return best;
}

export function circuitPaint({ low, anisotropy, sun }) {
  const C = circuit();
  const T = TONES[C.id] || TONES.gteifel;
  const exit = pitExit(ring());
  const uniforms = {
    uGtStart: { value: new THREE.Vector2(ring().startS, ring().length) },
    uGtExit: { value: exit || new THREE.Vector3() },
    uGtCork: {
      value: [0, 1].map((k) => {
        const b = (C.cork || [])[k];
        if (!b) {
          return new THREE.Vector3(1, 0, 1);
        }
        const R = ring();
        return new THREE.Vector3(b.a + 8, b.b - 8, Math.sign(R.k[Math.floor((b.a + b.b) / 2 / R.step)]) * b.wide);
      }),
    },
    uGtT: { value: 0 },
  };
  const paint = landPaint({
    id: C.id,
    low,
    anisotropy,
    sun,
    uniforms,
    vert: ['\nattribute vec4 dhRd;\nattribute vec4 dhRo;\nattribute vec4 dhRi;\nvarying vec4 vDhRd;\nvarying vec4 vDhRo;\nflat varying vec4 vDhRi;\n', '\n  vDhRd = dhRd;\n  vDhRo = dhRo;\n  vDhRi = dhRi;\n'],
    head: `\nuniform vec2 uGtStart;\nuniform vec3 uGtExit;\nuniform float uGtT;\nuniform vec3 uGtCork[ 2 ];\nvarying vec4 vDhRd;\nvarying vec4 vDhRo;\nflat varying vec4 vDhRi;\n${inksIn(T)}`,
    own: {
      road: { body: ROAD(T, C, exit), tint: 0x565270 },
      land: { body: LAND(T, C), tint: 0x4e4c6c },
      ...(C.sea ? { sea: { body: SEA, tint: 0x5a6a94 } } : {}),
    },
  });
  return { ...paint, time: uniforms.uGtT };
}
