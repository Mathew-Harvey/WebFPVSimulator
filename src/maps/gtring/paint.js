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
import { HALF, ring } from './course.js';

const col = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`;
};
const f = (v) => v.toFixed(3);

/* The grid: ../../game/gt/race.js gridAt says where the cars stand. */
export const GRID = { first: 6, gap: 8.4, out: 2.7, nose: 2.75, rows: 6 };

/*
 * THE ROAD. vDhAt is how far right of the middle, how far round, how wide
 * the kerb on this hand is and how far from the tar the gravel starts;
 * vDhRd is where the cars' line crosses, how hard they are braking there,
 * and how far out the wall stands.
 */
const ROAD = (I, low) => `
    float d = vDhAt.x;
    float s = vDhAt.y;
    float a = abs( d );
    float kw = vDhAt.z;
    float px = fwidth( d ) + fwidth( s ) * 0.3;
    float out1 = a - ${f(HALF)};
    float brk = vDhRd.y;
    /* noise drawn out along the road, as rubber and wear are */
    vec4 st = texture( uDhLand, vec2( d / 5.3, s / 83.0 ) );
    float mk = ${I.asphalt.at};
    float mkS = ${I.asphalt.k};
    float mkI = ${I.asphalt.ink} * 0.32;
    if ( out1 < 0.0 ) {
      c = dhTones( ${col(0x74747f)}, n1.r * 0.55 + n2.g * 0.45 );
      /* where the road has been laid again: a run of newer, darker tar */
      float lay = dhE( st.b * 0.0 + n1.g * 0.0 + sin( s * 0.0127 ) + 0.6 * sin( s * 0.031 ) - 0.7, 0.004 );
      c *= 1.0 - 0.13 * lay;
      float x = d - vDhRd.x;
      float rub = 1.0 - smoothstep( 0.7, 2.5, abs( x ) + ( st.r - 0.5 ) * 1.6 );
      c = mix( c, c * ${col(0xa09aa8)}, rub * ( 0.8 + 0.2 * brk ) );
      /* the streaks two wheels leave, many cars' of them */
      float w = abs( x + ( st.g - 0.5 ) * 1.4 );
      float lane = 1.0 - dhE( abs( w - 0.82 ) - 0.15, 0.02 );
      float on = dhE( ${low ? 'n2.r' : 'texture( uDhLand, vec2( d / 9.1 + 0.37, s / 47.0 ) ).r'} - 0.66 + 0.3 * brk + 0.12 * rub, 0.02 );
      c *= 1.0 - lane * on * ( 0.2 + 0.32 * brk );
      /* dust off the line, lighter */
      c *= 1.0 + 0.1 * smoothstep( 2.6, 5.0, abs( x ) ) * n2.g;
      /* the paving's seam down the middle and its joints across */
      float seam = 1.0 - smoothstep( 0.012, 0.03 + px, abs( d - 0.15 + ( st.g - 0.5 ) * 0.16 ) );
      c *= 1.0 - 0.3 * seam * ( 1.0 - smoothstep( 0.02, 0.08, px ) );
      /* the white line, and what tyres have taken off it */
      float wh = 1.0 - dhE( abs( out1 + 0.24 ) - 0.09, 0.004 );
      wh *= 1.0 - 0.75 * dhE( n2.g + ( st.r - 0.5 ) * 0.5 - 0.66, 0.03 );
      c = mix( c, ${col(0xf3efe6)} * ( 0.86 + 0.16 * n2.r ), wh );
      if ( abs( s - uGtStart.x + 60.0 ) < 64.0 ) {
        /* the line, in squares, and the boxes the cars wait in */
        float al = s - uGtStart.x;
        float sq = mod( floor( d / 0.55 ) + floor( al / 0.55 ), 2.0 );
        float row = 1.0 - dhE( abs( al ) - 0.55, 0.01 );
        c = mix( c, mix( ${col(0x26232c)}, ${col(0xf6f2ea)}, sq ), row * 0.94 );
        float back = ${f(-GRID.first + GRID.nose)} - al - ( d > 0.0 ? 0.0 : ${f(GRID.gap)} );
        float nth = floor( back / ${f(GRID.gap * 2)} );
        float m = back - nth * ${f(GRID.gap * 2)};
        float bx = abs( a - ${f(GRID.out)} );
        float box = ( 1.0 - dhE( abs( m - 0.09 ) - 0.09, 0.005 ) ) * ( 1.0 - dhE( bx - 1.28, 0.01 ) );
        box = max( box, ( 1.0 - dhE( abs( bx - 1.2 ) - 0.08, 0.005 ) ) * ( 1.0 - dhE( abs( m - 0.6 ) - 0.6, 0.01 ) ) );
        if ( nth >= 0.0 && nth < ${f(GRID.rows)} ) c = mix( c, ${col(0xf6f2ea)}, box * ( 1.0 - 0.5 * dhE( n2.g - 0.62, 0.04 ) ) );
      }
    } else if ( out1 < kw ) {
      /* THE KERB */
      float q = fract( s / 3.2 );
      float r = dhE( abs( q - 0.5 ) - 0.25, 0.004 );
      c = mix( ${col(0xf4efe4)}, ${col(0xd6342c)}, r );
      c *= 0.84 + 0.22 * dhE( n2.g * 0.6 + n1.r * 0.4 - 0.47, 0.02 );
      /* black from tyres, most of it on the road's side */
      float sm = dhE( st.r + 0.3 * ( 1.0 - out1 / max( kw, 0.1 ) ) - 0.72, 0.03 );
      c *= 1.0 - 0.42 * sm;
      /* the ribs across it, and the edge it stands up by */
      c *= 1.0 - 0.16 * ( 1.0 - smoothstep( 0.05, 0.1, px ) ) * step( 0.72, fract( s * 2.5 ) );
      c *= 1.0 - 0.45 * ( 1.0 - dhE( min( out1, kw - out1 ) - 0.035, 0.004 ) );
      mkI = 0.0;
    } else if ( kw > 0.3 && out1 < kw + 0.9 ) {
      c = dhTones( ${col(0x2f7f68)}, n2.g );
      c = mix( c, ${col(0xf3efe6)}, ( 1.0 - dhE( abs( out1 - kw - 0.78 ) - 0.05, 0.004 ) ) * 0.85 );
      c *= 1.0 - 0.35 * dhE( st.r - 0.68, 0.03 );
      mkI *= 0.6;
    } else {
      float tg = out1 - vDhAt.w + ( n2.r - 0.5 ) * 0.5 + ( n1.g - 0.5 ) * 0.5;
      float stone = dhE( tg, 0.02 );
      /* the grass, mown in bands across the way */
      float band = dhE( abs( fract( ( s + d * 0.55 ) / 13.0 ) - 0.5 ) - 0.25, 0.006 );
      vec3 turf = mix( ${col(0x86b04a)}, ${col(0x6e9c40)}, band );
      turf = dhTones( mix( turf, ${col(0xb9b456)}, dhE( n1.g * 0.6 + n2.r * 0.4 - 0.62, 0.03 ) * 0.7 ), n2.g * 0.6 + n1.r * 0.4 );
      /* earth where wheels have been off the tar, and thrown out of the trap */
      float bare = max( 1.0 - smoothstep( 0.05, 0.75, out1 - max( kw + 0.9 * step( 0.3, kw ), 0.0 ) + ( n2.g - 0.5 ) * 0.9 ), 1.0 - smoothstep( 0.0, 0.5, abs( tg ) ) );
      turf = mix( turf, dhTones( ${col(0xa98556)}, n2.r ), dhE( bare - 0.5, 0.05 ) );
      /* the gravel, raked */
      vec3 sand = dhTones( ${col(0xdcc294)}, n2.g * 0.5 + n1.r * 0.5 );
      sand *= 0.92 + 0.1 * dhE( abs( fract( d * 1.35 + ( n1.r - 0.5 ) * 0.8 ) - 0.5 ) - 0.2, 0.03 ) * ( 1.0 - smoothstep( 0.1, 0.3, px ) );
      sand = mix( sand, ${col(0xb09c86)} * ( 0.5 + 0.9 * n2.b ), n2.a * 0.85 );
      sand *= 1.0 - 0.4 * ( 1.0 - smoothstep( 0.0, 0.16, tg ) );
      c = mix( turf, sand, stone );
      mk = stone > 0.5 ? ${I.dirt.at} : ${I.grass.at};
      mkS = stone > 0.5 ? ${I.dirt.k} : ${I.grass.k};
      mkI = ( stone > 0.5 ? ${I.dirt.ink} * 0.6 : ${I.grass.ink} * 0.8 );
    }
    /* what gathers at the foot of a wall */
    c *= 1.0 - 0.32 * ( 1.0 - smoothstep( 0.1, 1.0, vDhRd.z - a + ( n2.g - 0.5 ) * 0.6 ) );
    c = dhMark( c, uv, mk, mkS, mkI, 0.0 );`;

/* THE LAND. vDhAt is its steepness, whether it is a pad, how far past the
 * wall it is, and its height. */
const LAND = (I) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.42 + ( n2.g - 0.5 ) * 0.2;
    float open = dhE( n1.g * 0.6 + n2.r * 0.4 - 0.5 + vDhAt.w * 0.002, 0.02 );
    vec3 meadow = dhTones( mix( ${col(0x7fa848)}, ${col(0xb4b654)}, smoothstep( 0.52, 0.76, n1.r ) ), n2.g * 0.6 + n1.g * 0.4 );
    vec3 wood = dhTones( mix( ${col(0x66853e)}, ${col(0x86783e)}, dhE( n1.r * 0.6 + n2.g * 0.4 - 0.55, 0.02 ) ), n2.g * 0.7 + n1.r * 0.3 );
    c = mix( meadow, wood, open * smoothstep( 6.0, 26.0, vDhAt.z ) );
    /* flowers in the banks */
    float bloom = n2.a * dhE( n1.g - 0.55, 0.03 );
    c = mix( c, mix( ${col(0xf4dc7a)}, ${col(0xf6f0ea)}, dhE( n1.r - 0.5, 0.02 ) ) * ( 0.7 + 0.4 * n2.b ), bloom * 0.8 );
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
    /* THE PADS: concrete laid in bays, stained, with the bays marked out */
    if ( vDhAt.y > 0.02 ) {
      float pad = dhE( vDhAt.y - 0.55 + ( n2.r - 0.5 ) * 0.3, 0.03 );
      vec3 k = dhTones( mix( ${col(0xb9b3ac)}, ${col(0xa8a19c)}, dhE( n1.g - 0.5, 0.02 ) ), n1.r * 0.6 + n2.g * 0.4 );
      vec2 j = abs( fract( vDhP.xz / 5.0 ) - 0.5 );
      float jw = fwidth( vDhP.x ) + fwidth( vDhP.z );
      k *= 1.0 - 0.3 * ( 1.0 - smoothstep( 0.003, 0.006 + jw * 0.2, 0.5 - max( j.x, j.y ) ) ) * ( 1.0 - smoothstep( 0.05, 0.2, jw ) );
      k *= 1.0 - 0.16 * dhE( n1.r * 0.5 + n2.r * 0.5 - 0.6, 0.02 );
      if ( vDhP.z > 207.0 && vDhP.z < 224.0 ) {
        /* the pit lane: tar, with its two lines */
        k = mix( k, dhTones( ${col(0x787884)}, n2.g * 0.5 + n1.r * 0.5 ), step( 211.4, vDhP.z ) * step( vDhP.z, 219.8 ) );
        float ln = min( abs( vDhP.z - 211.4 ), abs( vDhP.z - 219.8 ) );
        k = mix( k, ${col(0xf3efe6)}, ( 1.0 - dhE( ln - 0.08, 0.004 ) ) * 0.9 );
        ln = abs( vDhP.z - 208.4 );
        k = mix( k, ${col(0xe8b23a)}, ( 1.0 - dhE( ln - 0.07, 0.004 ) ) * step( 0.4, fract( vDhP.x / 1.6 ) ) * 0.9 );
      }
      c = mix( c, k, pad );
      if ( pad > 0.5 ) {
        m = vec3( ${I.paving.at}, ${I.paving.k}, ${I.paving.ink} * 0.4 );
        far = 0.0;
      }
    }
    c = dhMark( c, uv, m.x, m.y, m.z, far );`;

/* THE SEA. vDhAt.x is how far out from the quay. */
const SEA = (I, low) => `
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

export function circuitPaint({ low, anisotropy, sun }) {
  const uniforms = {
    uGtStart: { value: new THREE.Vector2(ring().startS, 0) },
    uGtT: { value: 0 },
  };
  const paint = landPaint({
    id: 'gtring',
    low,
    anisotropy,
    sun,
    uniforms,
    vert: ['\nattribute vec3 dhRd;\nvarying vec3 vDhRd;\n', '\n  vDhRd = dhRd;\n'],
    head: '\nuniform vec2 uGtStart;\nuniform float uGtT;\nvarying vec3 vDhRd;\n',
    own: {
      road: { body: ROAD, tint: 0x565270 },
      land: { body: LAND, tint: 0x4e4c6c },
      sea: { body: SEA, tint: 0x5a6a94 },
    },
  });
  return { ...paint, time: uniforms.uGtT };
}
