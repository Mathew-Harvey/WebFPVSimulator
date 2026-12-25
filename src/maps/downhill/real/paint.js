/*
 * paint.js: what a real track's ground is painted with, a pixel at a time,
 * in ../land.js's hand.
 *
 * ONE HILL, WHEREVER IT IS READ FROM. Grass, wood, rock, road and water are
 * one function of where a place is and how steep, and the hill's paint and
 * the trail's both call it, so what grows beside the trail comes in over its
 * edge and there is no line where one mesh stops and the other starts.
 *
 * THE TRAIL is dug through that: loose at its sides, packed and dark where
 * the wheels go, the wheels' ruts wandering in it, and stones, roots, boards
 * or grass where the real one has them.
 *
 * THE VALLEY is the same country from a mile off: woods in crowns a wood
 * apart, pasture, rock above the trees and snow above that.
 *
 * What a place is made of is its own: `look` in its ID.js.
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
import { landPaint } from '../land.js';

const col = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`;
};
const f = (v) => Number(v).toFixed(3);

/* An alp in September, and what every track's own `look` is laid over. */
export const LOOK = {
  grass: [0x7fa548, 0x9fb452], dry: 0xc2b45e,
  floor: [0x6e5a3c, 0x65803e], moss: 0x7f9a44,
  rock: [0x8f8a86, 0xb0a99f], steep: 0.95,
  dirt: 0xb08a5e, loose: 0xc9a678, worn: 0x8a6442, loam: 0x5e4632,
  stone: 0xa9a197, slab: 0x9b958f,
  gravel: 0xc4b8a4, tar: 0x74727a,
  water: [0x2f7f8c, 0x63b0b4],
  wood: 0xb08a5a,
  flower: [0xf6e27a, 0xf4f0ec], flowers: 0.6,
  leaf: [0x3a6f4a, 0x6f9a4c, 0x234a46],
  /* above `line` the woods thin out and above `bare` it is rock, `snow` snow,
   * metres over the finish */
  line: 900, bare: 1300, snow: 1700,
  /* how stony the trail is, how rutted */
  stones: 0.5, ruts: 1,
  tint: 0x4e4c6a,
};

const HEAD = (T) => `
uniform sampler2D uRlSpot;
uniform vec4 uRlBox;
uniform float uRlT;
varying vec4 vDhKind;
varying vec4 vDhRel;
/* Stones lying on what is there, n of them: three flat tones, a thin line
 * round each, and gone where they are too small to have either. */
vec3 rlStones( vec3 c, vec4 n2, float n ) {
  vec3 s = ${col(T.stone)} * ( 0.4 + 0.62 * n2.b );
  s = mix( c * 0.3, s, smoothstep( 0.45, 0.72, n2.a ) );
  return mix( c, s, smoothstep( 0.1, 0.34, n2.a ) * n );
}
/* The drawing over the paint. Soil's tones and turf's are its shape, so those
 * (w under nought) are drawn harder than a mark's. */
vec3 rlMark( vec3 c, vec2 uv, vec4 m ) {
  return m.w < 0.0 ? dhForm( c, uv, m.x, m.y, m.z ) : dhMark( c, uv, m.x, m.y, m.z, m.w );
}
/* and flowers, in drifts, where it is open: the grass's drawing has them */
vec3 rlBloom( vec3 c, vec4 n1, vec4 m, float grass ) {
  if ( m.x != grass ) return c;
  vec3 b = mix( ${col(T.flower[0])}, ${col(T.flower[1])}, dhE( n1.r - 0.5, 0.02 ) );
  return mix( c, b, smoothstep( 0.84, 0.95, dhTone ) * dhE( n1.g - 0.52, 0.04 ) * ${f(T.flowers)} * 1.4 );
}
/* Grass, wood, rock, road and water. st is how steep, m the pen's mark for
 * it: { which drawing, how big, how heavy, how big far off }. */
vec3 rlHill( vec4 n1, vec4 n2, float st, vec4 GR, vec4 RK, vec4 DT, out vec4 m ) {
  vec4 sp = texture( uRlSpot, ( vDhP.xz - uRlBox.xy ) * uRlBox.zw );
  float ro = ( sp.r - 0.5 ) * 20.0 + ( n2.r - 0.5 ) * 0.5 + ( n1.g - 0.5 ) * 0.5;
  float wa = ( sp.b - 0.5 ) * 20.0 + ( n2.g - 0.5 ) * 0.5;
  float under = sp.g + ( n1.g - 0.5 ) * 0.7 + ( n2.r - 0.5 ) * 0.26;
  float wood = dhE( under - 0.42, 0.02 );
  vec3 c = dhTones( mix( mix( ${col(T.grass[0])}, ${col(T.grass[1])}, dhE( n1.r * 0.65 + n2.b * 0.1 - 0.36, 0.02 ) ), ${col(T.dry)}, dhE( n1.r * 0.7 + n2.r * 0.3 - 0.66 + 0.1 * clamp( st, 0.0, 1.0 ), 0.02 ) * 0.8 ), n2.g * 0.6 + n1.g * 0.4 );
  /* under trees: needles and moss, and the grass's edge hanging over it */
  vec3 fl = dhTones( mix( ${col(T.floor[0])}, ${col(T.floor[1])}, dhE( n1.r * 0.6 + n2.r * 0.4 - 0.52, 0.02 ) ), n2.g * 0.7 + n1.r * 0.3 );
  fl = mix( fl, ${col(T.moss)}, dhE( n2.g * 0.7 + n1.g * 0.3 - 0.68, 0.02 ) * 0.7 );
  fl = rlStones( fl, n2, dhE( n1.g - 0.58, 0.05 ) );
  c = mix( c, fl, wood );
  c *= 1.0 - 0.26 * wood * ( 1.0 - smoothstep( 0.0, 0.12, under - 0.42 ) );
  m = GR;
  /* rock where nothing holds: scree, then the wall */
  float sr = st + ( n1.r - 0.5 ) * 0.5 + ( n2.g - 0.5 ) * 0.24 - ${f(T.steep)};
  float scree = dhE( sr, 0.015 );
  vec3 rock = mix( dhTones( ${col(T.rock[0])}, n2.g ), dhTones( ${col(T.rock[1])}, n1.g * 0.5 + n2.r * 0.5 ), dhE( sr - 0.22, 0.02 ) );
  c = mix( c, rock, scree );
  c *= 1.0 - 0.36 * scree * ( 1.0 - smoothstep( 0.0, 0.07, sr ) );
  if ( sr > 0.0 ) m = vec4( RK.x, RK.y, 0.95 * scree, RK.w );
  /* a road: its two wheel tracks, and grass down the middle of a farm's */
  if ( ro > -0.7 ) {
    float tar = step( 0.75, sp.a );
    float on = dhE( ro, 0.03 );
    vec3 g = dhTones( mix( ${col(T.gravel)}, ${col(T.dirt)}, step( sp.a, 0.25 ) ), n2.g * 0.6 + n1.r * 0.4 );
    g = rlStones( g, n2, 0.8 );
    /* where wheels go it is pressed flat, and what they throw lies between */
    float wheel = dhE( ro - 0.5 - 0.3 * ( n1.g - 0.5 ), 0.03 ) * ( 1.0 - dhE( ro - 1.35 - 0.3 * ( n2.r - 0.5 ), 0.03 ) );
    g *= 1.0 - 0.13 * wheel * ( 0.5 + n2.g );
    if ( tar > 0.5 ) {
      /* TARMAC: worn pale where wheels go, mended in dark patches with a line
       * of tar round each, cracked, and its edge broken off under the grit */
      float mend = n1.r * 0.8 + n2.b * 0.2 - 0.6;
      vec3 q = dhTones( ${col(T.tar)}, n2.g * 0.6 + n2.r * 0.4 );
      q *= 1.0 + 0.16 * wheel - 0.2 * dhE( mend, 0.008 );
      q *= 1.0 - 0.4 * ( 1.0 - dhE( abs( mend ) - 0.008, 0.004 ) );
      q *= 1.0 - 0.45 * ( 1.0 - dhE( abs( n1.g - 0.46 + ( n2.r - 0.5 ) * 0.12 ) - 0.006, 0.004 ) );
      g = mix( g, q, dhE( ro - 0.12 - 0.7 * ( n2.r - 0.42 ) - 0.5 * ( n1.g - 0.5 ), 0.02 ) );
    }
    c *= 1.0 - 0.28 * ( 1.0 - on ) * smoothstep( -0.7, 0.0, ro );
    c = mix( c, g, on );
    if ( ro > 0.0 ) m = vec4( DT.x, DT.y, DT.z * ( 1.0 - 0.6 * tar ), 0.0 );
  }
  /* water: stones at its edge, and the sky on it */
  if ( wa > -0.9 ) {
    float on = dhE( wa, 0.03 );
    c = mix( c, ${col(T.stone)} * ( 0.5 + 0.55 * n2.b ), dhE( wa + 0.55 * n1.r + 0.3, 0.05 ) );
    float w = texture( uDhLand, vDhP.xz / 9.0 + uRlT * vec2( 0.021, 0.034 ) ).g * 0.6 + n1.g * 0.4;
    vec3 look = normalize( vDhP - cameraPosition );
    vec3 q = mix( ${col(T.water[0])}, ${col(T.water[1])}, dhE( w - 0.5, 0.015 ) );
    q = mix( q, ${col(0xd8eef0)}, clamp( 1.0 + look.y * 2.2, 0.0, 1.0 ) * 0.55 );
    q = mix( q, vec3( 0.95 ), dhE( w - 0.7, 0.01 ) * 0.7 );
    c = mix( c, q, on );
    if ( wa > 0.0 ) m = vec4( GR.x, GR.y, 0.0, 0.0 );
  }
  return c;
}
`;

/* A hill's rock is at a rider's elbow, where a drawing at a boulder's size was
 * a few soft planes a yard across: nearly twice as fine, for nothing. */
const MARKS = (I) => `vec4( ${I.grass.at}, ${I.grass.k}, ${I.grass.ink}, -1.0 ), vec4( ${I.rock.at}, ${(1.8 * Number(I.rock.k)).toFixed(5)}, ${I.rock.ink}, ${I.rock.far} ), vec4( ${I.dirt.at}, ${I.dirt.k}, ${I.dirt.ink}, 0.0 )`;

const HILL = () => (I) => `
    float ny = max( 0.05, normalize( vDhN ).y );
    float st = sqrt( max( 0.0, 1.0 - ny * ny ) ) / ny;
    vec4 m;
    c = rlHill( n1, n2, st, ${MARKS(I)}, m );
    c = rlMark( c, uv, m );
    c = rlBloom( c, n1, m, ${I.grass.at} );`;

/* vDhAt is how far left of the line, half of what is ridden, where the wheels
 * go, and how far down; vDhKind how much of it is grass, slab, boards, loam;
 * vDhRel is ./relief.js's: how deep in the rut, how loose, how high,
 * and how far it leans to the sun. */
const TRAIL = (T) => (I, low) => `
    float d = vDhAt.x;
    float x = d - vDhAt.z;
    float s = vDhAt.w;
    float e = vDhAt.y - abs( d );
    float ny = max( 0.05, normalize( vDhN ).y );
    float st = sqrt( max( 0.0, 1.0 - ny * ny ) ) / ny;
    float board = step( 0.5, vDhKind.z );
    float px = fwidth( s ) + fwidth( d );
    vec4 m = vec4( ${I.dirt.at}, ${I.dirt.k}, ${I.dirt.ink}, 0.0 );
    if ( board > 0.5 ) {
      /* BOARDS across the way, no two of a tone, grey where wheels go */
      float b = s / 0.19;
      float id = floor( b );
      float h = fract( sin( id * 12.9898 ) * 43758.5453 );
      c = dhTones( ${col(T.wood)} * ( 0.82 + 0.3 * h ), texture( uDhLand, vec2( d / 3.1 + h * 7.0, s / 0.7 ) ).r );
      float gap = abs( fract( b ) - 0.5 );
      c *= 1.0 - 0.62 * ( 1.0 - smoothstep( 0.03, 0.05 + px * 3.0, 0.5 - gap ) ) * ( 1.0 - smoothstep( 0.1, 0.35, px ) );
      c = mix( c, ${col(0x8f8474)}, ( 1.0 - smoothstep( 0.2, 1.0, abs( x ) + ( n2.r - 0.5 ) * 0.6 ) ) * 0.4 );
      c *= 1.0 - 0.3 * ( 1.0 - smoothstep( 0.0, 0.1, abs( vDhAt.y + 0.35 - abs( d ) ) ) );
      m.z = 0.0;
    } else {
      vec2 w1 = vDhRut;
      float turfy = vDhKind.x;
      /* what is thrown out of a corner lies in clods along the outside */
      float thrown = dhE( vDhRel.y * 1.5 + ( n2.r - 0.5 ) * 0.9 + ( n1.g - 0.5 ) * 0.5 - 0.62, 0.02 );
      float loose = max( thrown, 1.0 - dhE( e - 0.45 - 0.9 * n1.g + 0.4 * n2.r, 0.02 ) );
      float worn = 1.0 - dhE( abs( x ) - 0.55 + 0.35 * turfy - ( n1.r - 0.5 ) * 0.9 - ( n2.r - 0.5 ) * 0.42, 0.02 );
      vec3 base = mix( ${col(T.dirt)}, ${col(T.loam)} * 1.2, vDhKind.w );
      c = dhTones( base, n1.r * 0.45 + n2.g * 0.55 );
      c = mix( c, dhTones( mix( ${col(T.loose)}, ${col(T.dirt)} * 0.8, vDhKind.w ), n2.g * 0.6 + n2.r * 0.4 ), loose );
      c = mix( c, dhTones( mix( ${col(T.worn)}, ${col(T.loam)} * 0.94, vDhKind.w ), n2.r * 0.5 + n1.g * 0.5 ), worn );
      /* the wheels' ruts, wandering, that come and go */
      for ( int k = 0; k < ${low ? 1 : 2}; k ++ ) {
        float side = float( k ) * 2.0 - 1.0;
        float r = x - side * 0.17 - ( k == 0 ? w1.r - 0.5 : w1.g - 0.5 ) * 1.5 - ( n2.g - 0.5 ) * 0.07;
        float on = smoothstep( 0.36, 0.46, k == 0 ? w1.g : w1.r ) * ${f(T.ruts)} * ( 1.0 - 0.8 * vDhRel.x ) * ( 1.0 - thrown );
        float a = abs( r );
        float core = ( 1.0 - dhE( a - 0.052, 0.006 ) ) * on;
        float lip = ( 1.0 - dhE( abs( r + 0.085 ) - 0.026, 0.006 ) ) * on;
        float tread = step( 0.5, fract( s * 9.0 + a * 7.0 ) ) * ( 1.0 - smoothstep( 0.02, 0.05, px ) );
        c *= 1.0 - core * ( 0.4 + 0.2 * tread );
        c *= 1.0 + 0.22 * lip;
      }
      /* THE RUT ITSELF, which is damp at the bottom and has the last wheel's
       * knobs pressed in it */
      float damp = dhE( vDhRel.x + ( n2.g - 0.5 ) * 0.5 - 0.34, 0.03 );
      float tx = abs( x + ( w1.r - 0.5 ) * 0.22 );
      float knob = step( 0.5, fract( s * 13.0 + tx * 9.0 ) ) * ( 1.0 - step( 0.055, tx ) ) * step( 0.008, tx ) * ( 1.0 - smoothstep( 0.02, 0.06, px ) );
      c = mix( c, c * vec3( 0.6, 0.57, 0.6 ) * ( 1.0 - 0.3 * knob ), damp * ( 1.0 - 0.6 * vDhKind.y ) );
      /* THE SUN ON THE BUMPS, in flat steps with a hand's wandering edge: the
       * side of each that is turned to it, the side that is not, and the top
       * of what stands highest */
      float lean = vDhRel.w - 0.502 + ( n2.r - 0.5 ) * 0.09 * smoothstep( 0.0, 0.05, abs( vDhRel.w - 0.502 ) );
      float high = vDhRel.z - 0.333 + ( n2.r - 0.5 ) * 0.1;
      c *= 1.0 + 0.17 * dhE( lean - 0.08, 0.02 ) + 0.1 * dhE( high - 0.24, 0.03 );
      c *= mix( vec3( 1.0 ), vec3( 0.74, 0.7, 0.76 ), dhE( -0.06 - lean, 0.02 ) );
      c *= mix( vec3( 1.0 ), vec3( 0.84, 0.81, 0.86 ), dhE( -0.17 - lean, 0.02 ) );
      /* THE WOODS' SOIL is lumps and crumbs, and so is what lies loose: a
       * drawing of its own. Dark earth in three near tones read as one flat
       * brown shape. And the dry needles lie on it wherever no wheel goes. */
      float soil = vDhKind.w + ( n1.r - 0.5 ) * 0.5;
      c = mix( c, mix( c, ${col(T.floor[0])}, 0.75 ), dhE( n2.g * 0.7 + n1.g * 0.3 - 0.54, 0.02 ) * vDhKind.w * ( 1.0 - worn ) * ( 1.0 - damp ) * 0.6 );
      c *= 1.0 + vDhKind.w * ( 0.16 * dhE( n2.r - 0.56, 0.015 ) - 0.16 * dhE( 0.4 - n2.r, 0.015 ) );
      if ( soil > 0.5 || loose > 0.5 ) m = vec4( ${I.soil.at}, ${I.soil.k}, ${I.soil.ink}, -1.0 );
      /* stones: a few in the packed dirt, many in the loose */
      float many = max( max( dhE( n1.g - ${f(1 - T.stones * 0.8)} - 0.08, 0.05 ) * ( 1.0 - worn * 0.6 ), 1.0 - smoothstep( 0.3, 1.1, e ) ), thrown * 0.8 );
      c = rlStones( c, n2, many );
      /* A SLAB or a bed of rock: planes of it, cracked, dust in the cracks */
      float rk = dhE( vDhKind.y + ( n1.r - 0.5 ) * 0.9 + ( n2.g - 0.5 ) * 0.3 - 0.52, 0.02 );
      vec3 slab = dhTones( ${col(T.slab)}, n1.g * 0.6 + n2.r * 0.4 );
      slab = mix( slab, slab * 1.16, dhE( n2.g - 0.6, 0.02 ) );
      slab = mix( slab, c, worn * 0.3 );
      c *= 1.0 - 0.3 * rk * ( 1.0 - smoothstep( 0.0, 0.1, vDhKind.y + ( n1.r - 0.5 ) * 0.9 + ( n2.g - 0.5 ) * 0.3 - 0.52 ) );
      c = mix( c, slab, rk );
      if ( rk > 0.5 ) m = vec4( ${I.rock.at}, ${I.rock.k}, 0.8, ${I.rock.far} );
      /* and the hill comes in from the sides, and over the whole of it where
       * it is a line worn in grass, and that line is there however narrow
       * the trail is */
      float g = 0.05 + 0.95 * n1.r * n2.g + 0.35 * n2.r - 0.12 - max( e, 2.1 * turfy ) + turfy * 3.4 * ( 0.35 + 0.7 * abs( x ) / 1.4 + 0.36 * ( n1.g - 0.5 ) ) - rk * 1.4;
      float grown = dhE( g, 0.012 );
      if ( g > -0.12 ) {
        vec4 mh;
        vec3 hl = rlHill( n1, n2, st, ${MARKS(I)}, mh );
        ${low ? '' : `/* A race's worth of wheels lays the grass flat and pale to either
         * side of the bare line. Without it the line is a ribbon on a lawn. */
        hl = mix( hl, hl * vec3( 1.36, 1.1, 0.8 ), 0.9 * turfy * ( 1.0 - dhE( abs( x ) - 1.05 - ( n1.r - 0.5 ) * 1.1 - ( n2.g - 0.5 ) * 0.6, 0.04 ) ) );`}
        c *= 1.0 - 0.34 * smoothstep( -0.09, 0.0, g );
        c = mix( c, hl, grown );
        if ( g > 0.0 ) m = mh;
      }
    }
    /* a cut bank, a lip's face, a wall: earth from the side, darker down */
    float face = smoothstep( 1.4, 2.6, st ) * ( 1.0 - board );
    c = mix( c, dhTones( mix( ${col(T.dirt)}, ${col(T.loam)}, 0.45 ), n2.g * 0.5 + n1.r * 0.5 ), face * ( 1.0 - vDhKind.y ) );
    /* nor a crack of the ground's, which runs down it as a black bar */
    m.z *= 1.0 - face;
    c = rlMark( c, uv, m );`;

/* The small read is turned and bent by the wide one: square on, a mountain two
 * kilometres off showed the tile it is made of as a weave. */
const FAR = (T) => (I, low) => `
    float ny = max( 0.05, normalize( vDhN ).y );
    float st = sqrt( max( 0.0, 1.0 - ny * ny ) ) / ny;
    vec4 a = texture( uDhLand, vDhP.xz / 610.0 );
    vec4 b = ${low ? 'a.grba' : 'texture( uDhLand, mat2( 0.0056, 0.0042, -0.0042, 0.0056 ) * vDhP.xz + ( a.gb - 0.5 ) * 1.3 )'};
    float y = vDhP.y + ( a.r - 0.5 ) * 260.0 + ( b.g - 0.5 ) * 90.0;
    vec3 grass = mix( ${col(T.grass[0])}, ${col(T.grass[1])}, dhE( a.g * 0.6 + b.r * 0.4 - 0.5, 0.02 ) );
    grass = mix( grass, ${col(T.dry)}, clamp( ( y - ${f(T.line)} ) / 500.0, 0.0, 0.7 ) );
    /* the woods: crowns, dark between, their edge a line of them */
    float wood = a.r * 0.7 + b.r * 0.3 + 0.3 * smoothstep( 0.15, 0.5, st ) - ${f(T.open === undefined ? 0.44 : T.open)};
    wood = min( wood, ( ${f(T.line)} - y ) * 0.01 );
    float w = dhE( wood, 0.01 );
    /* crowns: two reads that never line up, so a mountain of them shows no
     * tile, and one tone where they are too small to be told apart */
    /* A TREE STANDS UP. Laid flat on the ground the crowns of a hill across
     * the valley were squashed to streaks, and the hill read as marble: so
     * they go by along it and up it, and further back on the flat. Each is
     * bent a little by the wide one, or its own square shows as a weave */
    vec2 up = abs( vDhN.x ) > abs( vDhN.z ) ? vec2( vDhP.z, vDhP.y * 0.75 - 0.16 * vDhP.x * sign( vDhN.x ) ) : vec2( vDhP.x, vDhP.y * 0.75 - 0.16 * vDhP.z * sign( vDhN.z ) );
    up += ( b.rg - 0.5 ) * 7.0 + ( a.gr - 0.5 ) * 24.0;
    /* rows of crowns, each row in front of the one above it: a rounded
     * point, its top in the light and its foot in the dark of the next */
    vec2 at = up / vec2( 8.5, 7.5 );
    float row = floor( at.y );
    float fy = at.y - row;
    vec2 ax = vec2( at.x + ( row - 1.0 ) * 0.618, at.x + row * 0.618 );
    vec2 id = floor( ax );
    vec2 fx = ( ax - id ) * 2.0 - 1.0;
    vec2 own = fract( sin( id * 12.9898 + vec2( row - 1.0, row ) * 78.233 ) * 43758.5453 );
    vec2 tall = ( 0.75 + 1.2 * own ) * ( 1.0 - fx * fx * ( 0.7 + 0.5 * own.yx ) );
    vec2 in1 = vec2( fy + 1.0, fy ) / max( tall, vec2( 0.01 ) );
    float tint = ( b.g - 0.47 ) * 0.34;
    float cr = in1.x < 1.0 ? 0.27 + 0.36 * in1.x + 0.3 * ( own.x - 0.5 ) - 0.07 * fx.x + tint : ( in1.y < 1.0 ? 0.27 + 0.36 * in1.y + 0.3 * ( own.y - 0.5 ) - 0.07 * fx.y + tint : 0.2 );
    float gone = smoothstep( 0.12, 0.6, fwidth( at.x ) + fwidth( at.y ) );
    cr = mix( cr, 0.5 + ( b.g - 0.5 ) * 0.5, gone );
    vec3 leaf = mix( ${col(T.leaf[0])}, ${col(T.leaf[2])}, 1.0 - dhE( cr - 0.44, 0.03 ) );
    leaf = mix( leaf, ${col(T.leaf[1])}, dhE( cr - 0.6, 0.03 ) * 0.8 );
    grass *= 1.0 - 0.25 * ( 1.0 - w ) * smoothstep( -0.03, 0.0, wood );
    c = mix( grass, leaf, w );
    float rr = st * 0.8 + ( y - ${f(T.bare)} ) * 0.0022 + ( b.r - 0.5 ) * 0.5 - 0.62;
    vec3 rock = mix( ${col(T.rock[0])}, ${col(T.rock[1])}, dhE( b.g * 0.6 + a.b * 0.4 - 0.5, 0.03 ) );
    c = mix( c, rock, dhE( rr, 0.03 ) );
    float sn = ( y - ${f(T.snow)} ) * 0.004 - st * 0.5 + ( b.b - 0.5 ) * 0.4;
    c = mix( c, ${col(0xeef2fa)}, dhE( sn, 0.03 ) );`;

/*
 * Materials { hill, trail, far } for a real track. `spots` is ./spot.js's and
 * `dirt` what the pen is told a trail is (../light.js).
 */
export function realPaint({
  id, low, anisotropy, sun, look, spots, dirt = 0,
}) {
  const T = { ...LOOK, ...(look || {}) };
  const tex = spots.texture(low ? 1 : 4);
  const uniforms = {
    uRlSpot: { value: tex }, uRlBox: { value: spots.box }, uRlT: { value: 0 },
  };
  const paint = landPaint({
    id,
    low,
    anisotropy,
    sun,
    uniforms,
    vert: ['\nattribute vec4 dhKind;\nattribute vec4 dhRel;\nvarying vec4 vDhKind;\nvarying vec4 vDhRel;\n', '\n  vDhKind = dhKind;\n  vDhRel = dhRel;\n'],
    head: HEAD(T),
    own: {
      hill: { body: HILL(T), tint: T.tint },
      trail: { body: TRAIL(T), tint: 0x5a4a5e, code: dirt },
      far: { body: FAR(T), tint: T.tint },
    },
  });
  const was = paint.dispose;
  return {
    ...paint,
    look: T,
    time: uniforms.uRlT,
    dispose() {
      was();
      tex.dispose();
    },
  };
}
