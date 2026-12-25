/*
 * coast.js: a real coast's paint, and everything past it.
 *
 *   coastPaint(ground, look, opts)   the materials: `hill` for what a quad
 *                                    can reach, `away` for the mountains
 *   landMeshes(ground, mat, opts)    the ground itself, in squares
 *   farMesh(data, mat, low)          the land out to nine kilometres
 *   rimMesh(data, look, R)           what stands past that, as shapes
 *
 * THE LONG LENS. A mountain five kilometres off is part of what makes one of
 * these places itself, and the sky's dome stands at two. So past WARP metres
 * a corner is drawn along the same line of sight but nearer: the picture is
 * the same to the pixel and only the depth is squeezed. The sea is squeezed
 * by the same sum (./sea.js), so an island still stands in it.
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
import { VIEW_READS, landPaint } from '../downhill/land.js';
import {
  cutSquare, hash, sheet, unpack,
} from './ground.js';

/* Where the squeeze starts, and how much room everything past it gets. */
export const WARP = 1200;
export const ROOM = 640;
/* Where the furthest shapes stand: past all of it and inside the dome. */
export const RIM = WARP + ROOM + 60;

const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
/* clip space of a place in the world, squeezed */
export const LONG_LENS = `
vec4 longLens( vec3 at ) {
  vec3 r = at - cameraPosition;
  float d = length( r );
  if ( d > ${f(WARP)} ) r *= ( ${f(WARP)} + ${f(ROOM)} * ( 1.0 - ${f(WARP)} / d ) ) / d;
  return projectionMatrix * viewMatrix * vec4( cameraPosition + r, 1.0 );
}
`;

/* The order of a coast's colours in the shader. */
const INKS = ['grassLit', 'grass', 'grassDeep', 'leafLit', 'leaf', 'leafDeep', 'fieldLit', 'field', 'sand', 'sandDeep', 'rockLit', 'rock', 'road', 'roadEdge'];
const FARS = ['low', 'lowDeep', 'leafLit', 'leaf', 'high', 'highDeep', 'rockLit', 'rock'];

/* The colours a coast has where its own `look` has none. */
export const LOOK = {
  near: {
    grassLit: 0x9db657, grass: 0x76a64c, grassDeep: 0x5a9448, leafLit: 0x5d9a62, leaf: 0x33705a, leafDeep: 0x234f49, fieldLit: 0xb0653f, field: 0x96502f, sand: 0xf0d9a6, sandDeep: 0xe2c48c, rockLit: 0x8d8478, rock: 0x776f72, road: 0xcfc6b8, roadEdge: 0xa89c88,
  },
  far: {
    low: 0x7ea85a, lowDeep: 0x5f8f50, leafLit: 0x4d8a5c, leaf: 0x2f6a58, high: 0x5d8a58, highDeep: 0x3f6c56, rockLit: 0x8d8478, rock: 0x6f6a72,
  },
  /* how steep before it is bare rock, and how high the sea keeps it wet */
  bare: 0.7,
  wet: 2.6,
  /* bands across a cliff: how thick one is in metres, and how strong */
  band: 7,
  banded: 0.35,
  /* the far land: where its woods start and end, its tops, and how steep
   * before those are rock */
  woods: [20, 700],
  tops: 900,
  crag: 1.3,
  /* how big its patches are */
  patch: 900,
  /* a town out there (farMesh, below): its walls and its roofs */
  town: [0xfff4e2, 0xc8643c],
  /* how high the sand goes out there, in metres, for a beach that runs on
   * past where a quad can reach */
  farSand: 0,
  /* rock laid down in beds: how thick one is, in metres. Nought is rock with
   * no beds in it, which is drawn with the pen's own cracks */
  beds: 0,
  /* half the width of a road, in metres, for a map with paths across a slope:
   * they are drawn as lines through the cells the map has, and not as the
   * cells. Nought leaves them as they are. */
  lanes: 0,
  /* turned earth laid out in plots: how wide one is, in metres, across its
   * rows. Some are bare, some stand in rows of `crop` (lit, deep) and some
   * have gone back to grass, with a track between each and the next; and the
   * far land has them as well, where it is flat enough to plough. Nought is
   * one field, all of it bare. */
  crops: 0,
  crop: [0x9db28a, 0x5f8468],
  /* how much steeper than `bare` a slope of worn earth (WORN) may be before
   * the rock comes through it, for a cliff with soil on top and slips down it;
   * and half as much again for what is green, where it hangs on */
  scars: 0,
  /* low bushes painted into the grass, for a heath: how much of it, 0 to 1 */
  scrub: 0,
};

/* The plots of a farmed coast: what is grown where, how far a place is from
 * the track round its plot, in metres, and which one it is. */
const PLOTS = (k) => `
    vec2 plotAt = vec2( dot( vDhP.xz, uRow ), dot( vDhP.xz, vec2( -uRow.y, uRow.x ) ) ) * 3.4 / ( vec2( 1.0, 1.7 ) * ${f(k)} );
    plotAt.x += 0.5 * floor( plotAt.y );
    vec2 plotN = floor( plotAt );
    vec2 plotIn = min( fract( plotAt ), 1.0 - fract( plotAt ) ) * vec2( 1.0, 1.7 ) * ${f(k)};
    float plotEdge = min( plotIn.x, plotIn.y );
    float plotH = fract( sin( dot( plotN, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    float plotT = fract( plotH * 17.31 );`;

/*
 * ROCK IN BEDS. A cliff that was sand on the floor of a sea has its story in
 * courses: every bed its own thickness and its own paint, hard ones out over
 * soft, so there is a line of shade under each and a joint down it here and
 * there. All of it is off how high a place is, so it runs true round every
 * corner of the coast.
 */
const BEDS = `
    float lay = vDhAt.y * uBand.z + ( n1.r - 0.5 ) * 2.2 + ( n2.r - 0.5 ) * 0.36;
    lay += 0.25 * sin( lay * 1.7 ) + 0.1 * sin( lay * 4.1 + 1.0 );
    float bedN = floor( lay );
    float bedAt = lay - bedN;
    float bedH = fract( sin( bedN * 12.9898 + 4.1 ) * 43758.5453 );
    float rate = mix( 0.1, 0.27, bedH );
    float run = uv.x * rate + bedH * 31.0 + ( n2.g - 0.5 ) * 0.5;
    float runAt = fract( run );
    float slab = fract( sin( dot( vec2( floor( run ), bedN ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
    float steep = dhE( vDhAt.x - 0.62, 0.05 );
    rock *= mix( 1.0, 0.8 + 0.16 * step( 0.3, bedH ) + 0.14 * step( 0.66, bedH ), steep );
    rock *= mix( 1.0, 0.9 + 0.1 * step( 0.34, slab ) + 0.1 * step( 0.76, slab ), steep );
    /* the shade under the bed above, deeper under a thick one */
    rock *= 1.0 - steep * 0.3 * dhE( bedAt - 0.88 + 0.22 * bedH - 0.12 * n2.g, 0.03 );
    float seam = min( bedAt, 1.0 - bedAt ) / uBand.z;
    float joint = min( runAt, 1.0 - runAt ) / rate;
    float pen = max( 1.0 - dhE( seam - 0.07 - 0.16 * n2.g, 0.03 ), ( 1.0 - dhE( joint - 0.02 - 0.12 * n2.r, 0.03 ) ) * step( 0.42, slab ) );
    rock = mix( rock, rock * vec3( 0.34, 0.3, 0.36 ), pen * steep * 0.8 * ( 1.0 - 0.7 * smoothstep( 200.0, 900.0, dist ) ) );`;

const HILL = (I, low, {
  beds, lanes, crops, scars, scrub,
}) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.4 + ( n2.g - 0.5 ) * 0.2;
    float dist = distance( vDhP, cameraPosition );
    float hand = 1.0 - smoothstep( 40.0, 170.0, dist );
    float fine = mix( 0.5, n2.g, hand );
    vec2 mapAt = ( vDhP.xz - uCoverAt.xy ) * uCoverAt.zw;
    vec4 cv = texture( uCover, mapAt );
    /* THE EDGE OF THE MAP is a ruled line a kilometre long, and past it the
     * land is painted by its height alone: so this side of it goes over to the
     * far land's own colours by ragged patches, and its fields stop first */
    vec2 inside = min( mapAt, 1.0 - mapAt ) / uCoverAt.zw;
    float brim = dhE( 150.0 - min( inside.x, inside.y ) + ( n1.g - 0.5 ) * 260.0, 30.0 );
    /* no line on the map is a ruled one on the ground */
    float wob = ( n1.g - 0.5 ) * 0.34 + ( n2.r - 0.5 ) * 0.3;
    /* the grass: three greens in long drifts, deeper as it steepens */
    float drift = n1.g * 0.62 + n1.r * 0.2 + fine * 0.18 - 0.28 * clamp( vDhAt.x, 0.0, 1.0 );
    c = mix( uInk[ 2 ], uInk[ 1 ], dhE( drift - 0.34, 0.02 ) );
    c = mix( c, uInk[ 0 ], dhE( drift - 0.55, 0.02 ) );
    c = mix( c, mix( uFar[ 1 ], uFar[ 0 ], dhE( drift - 0.46, 0.03 ) ), brim );
    ${scrub ? `/* scrub lying in it, in drifts: a dark clump, its sunny side lit */
    float clump = n2.r * 0.55 + n2.g * 0.2 + n1.r * 0.5 - ${f(0.86 - 0.2 * scrub)};
    c = mix( c, c * vec3( 0.7, 0.78, 0.8 ), dhE( clump + 0.04, 0.02 ) );
    c = mix( c, mix( uInk[ 5 ], uInk[ 4 ], dhE( clump - 0.07 + 0.1 * ( n2.g - 0.5 ), 0.02 ) ), dhE( clump, 0.015 ) );` : ''}
    /* turned earth, its rows drawn where they are near enough to be seen */
    float till = dhE( cv.g - 0.5 + wob * 0.3, 0.02 )${crops ? ' * ( 1.0 - brim )' : ''};
    vec3 earth = dhTones( mix( uInk[ 7 ], uInk[ 6 ], dhE( n1.r - 0.48, 0.03 ) ), fine * 0.6 + n1.g * 0.4 );
    ${low ? '' : `float row = abs( fract( dot( vDhP.xz, uRow ) ) - 0.5 );
    earth *= 1.0 - 0.2 * dhE( row - 0.27, 0.03 ) * ( 1.0 - smoothstep( 90.0, 260.0, dist ) );`}
    ${crops ? `${PLOTS(crops)}
    {
      /* rows of it with the red ground between, run together far off */
      float off = 1.0 - smoothstep( 60.0, 240.0, dist );
      float line = abs( fract( dot( vDhP.xz, uRow ) * 2.0 ) - 0.5 );
      float grown = mix( 0.72, dhE( 0.34 + 0.12 * ( n2.r - 0.5 ) - line, 0.03 ), off );
      vec3 crop = mix( uCrop[ 1 ], uCrop[ 0 ], dhE( n2.g * 0.6 + n1.g * 0.4 - 0.5 + 0.16 * ( plotT - 0.5 ), 0.03 ) );
      vec3 plot = mix( earth * ( 0.9 + 0.2 * plotT ), crop, grown * step( 0.44, plotH ) );
      plot = mix( plot, c * ( 0.92 + 0.16 * plotT ), step( 0.84, plotH ) );
      earth = mix( uInk[ 12 ] * ( 0.94 + 0.12 * fine ), plot, dhE( plotEdge - 1.5 - 0.7 * n2.r, 0.12 ) );
    }` : ''}
    c = mix( c, earth, till );
    /* the sand, its foot dark where the last wave was */
    float dry = dhE( cv.a - 0.74 + wob * 0.16, 0.02 );
    vec3 sand = dhTones( mix( uInk[ 8 ], uInk[ 9 ], dhE( n1.r - 0.5, 0.03 ) ), fine * 0.7 + n1.g * 0.3 );
    sand *= mix( vec3( 0.6, 0.65, 0.72 ), vec3( 1.0 ), dhE( vDhAt.y - uCoast.w - n1.g * 0.6, 0.04 ) );
    c = mix( c, sand, dry );
    /* and a strand of it along the water, on a coast that has one */
    float strand = dhE( uCoast.z - vDhAt.y - n1.g * 0.5 * uCoast.z + ( n2.r - 0.5 ) * 0.4 * uCoast.z, 0.03 ) * ( 1.0 - dhE( vDhAt.x - 0.5, 0.05 ) );
    c = mix( c, sand, strand * ( 1.0 - dry ) );
    /* a road, and the worn ground along it */
    float way = dhE( cv.b - 0.52 + wob * 0.08, 0.02 );
    float edge = dhE( cv.b - ${crops ? '0.17' : '0.3'} + wob * ${crops ? '0.2' : '0.3'}, 0.02 );
    c = mix( c, ${lanes ? 'dhTones( uInk[ 13 ], fine * 0.45 + n1.g * 0.55 )' : 'uInk[ 13 ]'}, edge * ( 1.0 - dry ) * ( 1.0 - till ) );
    c = mix( c, uInk[ 12 ] * ( 0.94 + 0.12 * fine ), way );
    /* the woods: a dark mass with a scalloped edge, its crowns lit */
    float crowns = abs( n2.r - 0.5 ) * 2.0;
    float wood = cv.r - 0.5 + wob * 0.55 - 0.14 * crowns + 0.05;
    float trees = dhE( wood, 0.012 ) * ( 1.0 - way );
    float tuft = mix( 0.62, n2.g + 0.25 * n2.r, 0.45 + 0.55 * hand ) + 0.5 * ( n1.g - 0.5 );
    vec3 leaf = mix( uInk[ 5 ], uInk[ 4 ], dhE( tuft - 0.56, 0.03 ) );
    leaf = mix( leaf, uInk[ 3 ], dhE( tuft + 0.1 * ( n1.r - 0.5 ) - 0.76, 0.03 ) );
    leaf = mix( leaf, mix( uFar[ 3 ], uFar[ 2 ], dhE( tuft - 0.62, 0.03 ) ), brim );
    c *= 1.0 - 0.3 * ( 1.0 - trees ) * smoothstep( -0.1, 0.0, wood );
    c = mix( c, leaf, trees );
    /* rock, where it is too steep to hold anything and where it is bare */
    float up = max( st - uCoast.x - ${scars ? f(0.5 + scars * 0.5) : '0.5'} * trees${scars ? ` - ${f(scars)} * edge * ( 1.0 - trees )` : ''}, ( 0.3 - cv.a ) * 3.0 + wob * 0.5 );
    float scree = dhE( up, 0.015 );
    float wall = dhE( st - uCoast.x - 0.35, 0.02 );
    vec3 rock = mix( dhTones( uInk[ 10 ], n2.g ), dhTones( uInk[ 11 ], n1.g * 0.5 + n2.r * 0.5 ), wall );
    float bed = fract( vDhAt.y * uBand.x + n1.r * 1.3 + n1.g * 0.6 );
    rock *= 1.0 - uBand.y * wall * dhE( bed - 0.58, 0.03 );
    rock *= 1.0 + 0.5 * uBand.y * wall * ( 1.0 - dhE( bed - 0.16, 0.03 ) );
    ${beds ? BEDS : ''}
    float wet = 1.0 - dhE( vDhAt.y - uCoast.y - n1.r * uCoast.y, 0.05 );
    rock *= mix( vec3( 1.0 ), vec3( 0.4, 0.46, 0.54 ), wet );
    c = mix( c, rock, scree );
    c *= 1.0 - 0.36 * scree * ( 1.0 - smoothstep( 0.0, 0.07, up ) );
    bool hard = up > 0.0;
    bool soft = dry > 0.5 || till > 0.5 || edge > 0.5;
    c = dhMark( c, ${beds ? 'hard ? uv * 0.42 : uv' : 'uv'}, hard ? ${I.rock.at} : ( soft ? ${I.dirt.at} : ${I.grass.at} ), hard ? ${I.rock.k} : ${I.grass.k}, hard ? ${beds ? '0.4' : '0.95'} * scree : ( soft ? 0.12 : ${I.grass.ink} * ( 1.0 - trees ) ) * hand, hard ? ${I.rock.far} : 0.0 );
    /* and turf at hand is blades, each with its own light and its own dark */
    c *= hard || soft ? 1.0 : mix( 1.0, ( 0.4 + 1.18 * dhTone ) / ( 0.76 + 0.48 * dhTone ), hand * ( 1.0 - trees ) );`;

/* The mountains read their own relief: which way each face looks, how deep in
 * a gully it is and whether a ridge has it in shade. */
const RELIEF = 'vec4 rel = texture( uRelief, ( vDhP.xz - uReliefAt.xy ) * uReliefAt.zw );';
const AWAY = ({ crops }) => `
    ${RELIEF}
    float gully = rel.b - 0.5;
    float st = vDhAt.x + ( n2.r - 0.5 ) * 0.5;
    float h = vDhAt.y + ( n1.g - 0.5 ) * 0.5 * uFarAt.y + ( n2.g - 0.5 ) * 0.2 * uFarAt.y;
    c = mix( uFar[ 1 ], uFar[ 0 ], dhE( n1.r * 0.6 + n2.g * 0.4 - 0.48, 0.03 ) );${crops ? `
    ${PLOTS(crops * 2.4)}
    {
      vec3 plot = mix( mix( uInk[ 7 ], uInk[ 6 ], step( 0.5, plotT ) ), mix( uCrop[ 1 ], uCrop[ 0 ], plotT ), step( 0.4, plotH ) );
      plot = mix( plot, c, step( 0.7, plotH ) );
      /* none of them up against the edge of the map, where they would not meet */
      vec2 past = ( abs( ( vDhP.xz - uCoverAt.xy ) * uCoverAt.zw - 0.5 ) - 0.5 ) / uCoverAt.zw;
      plot = mix( c, plot, dhE( max( past.x, past.y ) - 120.0 + ( n1.r - 0.5 ) * 220.0, 30.0 ) );
      c = mix( c, plot, dhE( plotEdge - 5.0, 0.5 ) * dhE( n1.g - 0.42, 0.02 ) * ( 1.0 - dhE( st - 0.3, 0.04 ) ) );
    }` : ''}
    vec3 leaf = mix( uFar[ 3 ], uFar[ 2 ], dhE( n2.g * 0.6 + n1.g * 0.4 - 0.5 - 0.16 * clamp( vDhAt.x - 0.4, 0.0, 1.0 ), 0.03 ) );
    c = mix( c, leaf, dhE( max( h - uFarAt.x, ( vDhAt.x - 0.34 ) * 200.0 ), 3.0 ) );${crops ? `
    /* and what cannot be ploughed is a gulch, full of trees */
    c = mix( c, leaf, dhE( -0.035 - gully + ( n2.r - 0.5 ) * 0.05, 0.01 ) );` : ''}
    vec3 top = mix( uFar[ 5 ], uFar[ 4 ], dhE( n2.r - 0.48, 0.03 ) );
    c = mix( c, top, dhE( h - uFarAt.z, 6.0 ) );
    /* the spines catch the light and the gullies hold the dark, each with an
     * edge a brush would leave */
    float cut = gully + ( n2.g - 0.5 ) * 0.1;
    c = mix( c, c * vec3( 0.56, 0.66, 0.74 ), 0.8 * dhE( -0.07 - cut, 0.02 ) );
    c = mix( c, c * vec3( 0.7, 0.78, 0.84 ), 0.7 * dhE( -0.19 - cut, 0.02 ) );
    c = mix( c, c * vec3( 1.24, 1.2, 1.02 ), 0.75 * dhE( cut - 0.08, 0.02 ) );
    vec3 rock = mix( uFar[ 7 ], uFar[ 6 ], dhE( n2.g - 0.5, 0.03 ) );
    c = mix( c, rock * ( 0.82 + 0.3 * smoothstep( -0.15, 0.15, gully ) ), dhE( st - uFarAt.w, 0.04 ) );
    vec3 shore = mix( uInk[ 9 ], uInk[ 8 ], dhE( n2.g * 0.7 + n1.r * 0.3 - 0.42, 0.03 ) );
    c = mix( c, shore, dhE( uFarAt2.y * ( 0.75 + 0.5 * n1.g ) - vDhAt.y, 0.3 ) * step( 0.01, uFarAt2.y ) );
    /* a wall or a roof of the far town is its own paint and none of that */
    c = mix( c, vDhAt.z > 1.5 ? uTown[ 1 ] : uTown[ 0 ] * ( vDhAt.z > 0.9 ? 1.0 : ( vDhAt.z > 0.75 ? 0.6 : 0.36 ) ), step( 0.25, vDhAt.z ) );`;
const FACES = `  if ( vDhAt.z < 0.25 ) {
    ${RELIEF}
    vec3 way = vec3( rel.r * 2.0 - 1.0, 0.0, rel.g * 2.0 - 1.0 );
    way.y = sqrt( max( 0.04, 1.0 - dot( way, way ) ) );
    way = normalize( way );
    way = normalize( way - uReliefSun * ( max( 0.0, dot( way, uReliefSun ) ) + 0.3 ) * smoothstep( 0.35, 0.65, rel.a ) );
    normal = normalize( mat3( viewMatrix ) * way );
  }`;

/*
 * THE RELIEF of the far land, worked out at the load: its heights are forty
 * odd metres apart, which is a mountain with its gullies sanded off. So water
 * is run down it again: ribs that follow the fall of each face, steeper where
 * it is steeper. Out of that come the way every face looks, what is a gully
 * and what is a spine, and which faces a ridge between them and the sun has
 * in its shade. One texture, and the heights for the corners.
 */
export function reliefOf(d, sun, { low = false, ribs = 1 } = {}) {
  const H = sheet(d.h, d.nx, d.nz, d.unit);
  if (d.tall) {
    /* a mountain is photographed with a long lens and flown past with a wide
     * one: past `from` metres up it stands `by` times as high, and what is
     * under it is where it was */
    const [from, by] = d.tall;
    for (let i = 0; i < H.length; i += 1) {
      H[i] = H[i] > from ? from + (H[i] - from) * by : H[i];
    }
  }
  const n = low ? 256 : 512;
  const w = (d.nx - 1) * d.step;
  const st = w / n;
  const at = (x, z) => {
    const u = Math.max(0, Math.min(d.nx - 1.001, x / d.step));
    const v = Math.max(0, Math.min(d.nz - 1.001, z / d.step));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = u - i;
    const b = v - j;
    const o = j * d.nx + i;
    return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + d.nx] * (1 - a) + H[o + d.nx + 1] * a) * b;
  };
  /* rounded, or every cell of the grid shows as a flat */
  const base = new Float32Array(n * n);
  const q = d.step * 0.5;
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const x = (i + 0.5) * st;
      const z = (j + 0.5) * st;
      base[j * n + i] = (at(x - q, z - q) + at(x + q, z - q) + at(x - q, z + q) + at(x + q, z + q)) / 4;
    }
  }
  const h = Float32Array.from(base);
  const get = (a, i, j) => a[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
  const waves = (low ? [[260, 0.1]] : [[280, 0.1], [118, 0.085]]).map(([l, k]) => [l, k * ribs]);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const o = j * n + i;
      if (base[o] < 6) {
        continue;
      }
      const gx = (get(base, i + 2, j) - get(base, i - 2, j)) / (4 * st);
      const gz = (get(base, i, j + 2) - get(base, i, j - 2)) / (4 * st);
      const g = Math.hypot(gx, gz);
      if (g < 0.08) {
        continue;
      }
      /* across the fall */
      const cx = -gz / g;
      const cz = gx / g;
      const x = i * st;
      const z = j * st;
      let up = 0;
      for (let k = 0; k < waves.length; k += 1) {
        const [l, a] = waves[k];
        const u = x / (l * 1.3) + k * 7.3;
        const v = z / (l * 1.3) + k * 3.1;
        const iu = Math.floor(u);
        const iv = Math.floor(v);
        let s = 0;
        let sw = 0;
        for (let b = 0; b < 2; b += 1) {
          for (let c = 0; c < 2; c += 1) {
            const dx = u - iu - c;
            const dz = v - iv - b;
            const wt = Math.max(0, 1 - dx * dx) * Math.max(0, 1 - dz * dz);
            const ph = hash(iu + c, iv + b, 31 + k) * 6.2832;
            s += wt * Math.cos((dx * cx + dz * cz) * 1.3 * 6.2832 + ph);
            sw += wt;
          }
        }
        /* sharp along the spine and round in the gully, as rain leaves it */
        const r = s / (sw || 1);
        up += a * l * (0.5 - Math.sqrt(0.5 - 0.5 * Math.max(-1, Math.min(1, r)) + 0.004));
      }
      h[o] += up * Math.min(1, (g - 0.08) * 1.6) * Math.min(1, base[o] / 40);
    }
  }
  /* the shade: from each place toward the sun until something is in the way */
  const len = Math.hypot(sun[0], sun[2]) || 1;
  const sx = sun[0] / len;
  const sz = sun[2] / len;
  const rise = sun[1] / len;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const o = j * n + i;
      const y = h[o];
      const gx = (get(h, i + 1, j) - get(h, i - 1, j)) / (2 * st);
      const gz = (get(h, i, j + 1) - get(h, i, j - 1)) / (2 * st);
      const l = Math.sqrt(gx * gx + gz * gz + 1);
      let round = 0;
      for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]]) {
        round += get(h, i + a, j + b);
      }
      let over = -1e3;
      if (y > 0) {
        for (let k = 1.5; k < 90; k *= 1.22) {
          const a = Math.round(i + sx * k);
          const b = Math.round(j + sz * k);
          if (a < 0 || b < 0 || a >= n || b >= n) {
            break;
          }
          over = Math.max(over, (h[b * n + a] - y - rise * k * st) / (k * st));
        }
      }
      data[o * 4] = 127.5 - (gx / l) * 127.5;
      data[o * 4 + 1] = 127.5 - (gz / l) * 127.5;
      data[o * 4 + 2] = Math.max(0, Math.min(255, 127.5 + ((y - round / 8) / (st * 3)) * 420));
      data[o * 4 + 3] = Math.max(0, Math.min(255, 127.5 + over * 1200));
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return {
    texture: t, at: new THREE.Vector4(d.x0, d.z0, 1 / w, 1 / w), high: (x, z) => get(h, Math.floor((x - d.x0) / st), Math.floor((z - d.z0) / st)), H,
  };
}

/* The class map as four soft masks: woods, turned earth, roads, and sand
 * above the half with bare rock below it. */
/* What a place may call its ground beside ./ground.js's KIND: earth worn bare
 * by feet, in the colour of a road's edge. */
export const WORN = 8;

/* The roads as lines: a cell of road and the ones it touches are joined,
 * middle to middle, and what is written is how far off that line a place is,
 * so a path three metres wide is a clean curve off a map of three metre
 * squares. `half(x, z)` is how wide one is there. */
function lanesOf({
  x0, z0, step, nx, nz, k,
}, half) {
  const out = new Uint8Array(nx * nz);
  const road = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && k[j * nx + i] === 4;
  const near = [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]];
  const mid = (i, j) => {
    let [a, b, n] = [i, j, 1];
    for (const [p, q] of near) {
      if (road(i + p, j + q)) {
        a += i + p;
        b += j + q;
        n += 1;
      }
    }
    return [a / n, b / n];
  };
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      if (!road(i, j)) {
        continue;
      }
      const a = mid(i, j);
      const w = half(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step);
      for (let t = 0; t < 4; t += 1) {
        const [p, q] = near[t];
        if (!road(i + p, j + q)) {
          continue;
        }
        const b = mid(i + p, j + q);
        const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
        const l = ux * ux + uz * uz || 1;
        const r = 3;
        for (let v = Math.max(0, j - r); v <= Math.min(nz - 1, j + r); v += 1) {
          for (let u = Math.max(0, i - r); u <= Math.min(nx - 1, i + r); u += 1) {
            const s = Math.max(0, Math.min(1, ((u - a[0]) * ux + (v - a[1]) * uz) / l));
            const off = Math.hypot(u - a[0] - ux * s, v - a[1] - uz * s) * step;
            const o = v * nx + u;
            out[o] = Math.max(out[o], Math.min(255, 133 + (w - off) * 28));
          }
        }
      }
    }
  }
  return out;
}

function coverTexture(C, anisotropy, half) {
  const { nx, nz, k } = C;
  const d = new Uint8Array(nx * nz * 4);
  const one = [
    [0, 0, 0, 128], [255, 0, 0, 128], [0, 255, 0, 128], [0, 0, 0, 128], [0, 0, 255, 128], [0, 0, 0, 255], [0, 0, 0, 0], [0, 0, 255, 128], [0, 0, 104, 128],
  ];
  const lanes = half ? lanesOf(C, half) : null;
  if (lanes) {
    one[4] = [0, 0, 0, 128];
  }
  /* what a place with nine alike round it comes to, which is nearly all of
   * them: worked out one by one they were a tenth of a second */
  const all = one.map((v) => Uint8Array.from([v[0], v[1], v[2] * 0.8 + v[2] * 4 * 0.05, v[3]]));
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = (j * nx + i) * 4;
      const m = j * nx + i;
      const q = k[m];
      if (i > 0 && j > 0 && i < nx - 1 && j < nz - 1 && k[m - 1] === q && k[m + 1] === q
        && k[m - nx] === q && k[m - nx - 1] === q && k[m - nx + 1] === q && k[m + nx] === q && k[m + nx - 1] === q && k[m + nx + 1] === q) {
        const v = all[q];
        d[o] = v[0];
        d[o + 1] = v[1];
        d[o + 2] = lanes ? Math.max(lanes[m], v[2]) : v[2];
        d[o + 3] = v[3];
        continue;
      }
      for (let c = 0; c < 4; c += 1) {
        /* a road keeps its width, the rest are softened by their neighbours */
        if (c === 2) {
          const q = one[k[j * nx + i]][c];
          let near = 0;
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            near += one[k[Math.max(0, Math.min(nz - 1, j + b)) * nx + Math.max(0, Math.min(nx - 1, i + a))]][c];
          }
          d[o + c] = lanes ? Math.max(lanes[j * nx + i], q * 0.8 + near * 0.05) : q * 0.8 + near * 0.05;
          continue;
        }
        let s = 0;
        for (let b = -1; b <= 1; b += 1) {
          for (let a = -1; a <= 1; a += 1) {
            s += one[k[Math.max(0, Math.min(nz - 1, j + b)) * nx + Math.max(0, Math.min(nx - 1, i + a))]][c];
          }
        }
        d[o + c] = s / 9;
      }
    }
  }
  const t = new THREE.DataTexture(d, nx, nz, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

const list = (names, own, base) => names.map((n) => new THREE.Color(own && own[n] !== undefined ? own[n] : base[n]));

/*
 * `look` is a coast's own of LOOK, and `sandWet` the height the sea wets a
 * beach to, `strand` how high its sand goes where no map says beach, `row` the way a field is ploughed (radians). Returns land.js's
 * { hill, away, dispose }.
 */
export function coastPaint(ground, look, {
  low, anisotropy = 1, sun, relief = null,
}) {
  const L = { ...LOOK, ...look };
  const C = ground.kinds;
  const cover = coverTexture(C, anisotropy, L.lanes && (ground.lane || (() => L.lanes)));
  const row = (L.row || 0.4);
  const paint = landPaint({
    id: `coast${L.beds ? 'beds' : ''}${L.lanes ? 'lanes' : ''}${L.crops ? `crops${L.crops}` : ''}${L.scars ? `scars${L.scars}` : ''}${L.scrub ? `scrub${L.scrub}` : ''}`,
    low,
    sun,
    anisotropy,
    own: {
      hill: { body: (I, l) => HILL(I, l, L), tint: L.shade || 0x5c5878, reads: VIEW_READS },
      away: {
        body: () => AWAY(L),
        faces: FACES,
        tint: L.shade || 0x5c5878,
        reads: (l) => `vec2 far = vDhP.xz + uFarAt2.x * 0.14 * sin( vDhP.zx / ( uFarAt2.x * 0.41 ) );
    vec4 n1 = texture( uDhLand, far / uFarAt2.x );
    vec4 n2 = ${l ? 'n1.grba' : 'texture( uDhLand, far.yx / ( uFarAt2.x * 0.31 ) )'};`,
      },
    },
    head: `
uniform sampler2D uCover;
uniform vec4 uCoverAt;
uniform vec3 uInk[ ${INKS.length} ];
uniform vec3 uFar[ ${FARS.length} ];
uniform vec3 uTown[ 2 ];
uniform vec4 uCoast;
uniform vec4 uBand;
uniform vec4 uFarAt;
uniform vec4 uFarAt2;
uniform vec2 uRow;
uniform vec3 uCrop[ 2 ];
uniform sampler2D uRelief;
uniform vec4 uReliefAt;
uniform vec3 uReliefSun;
`,
    vert: [LONG_LENS, '\n  gl_Position = longLens( vDhP );\n'],
    uniforms: {
      uCover: { value: cover },
      uCoverAt: { value: new THREE.Vector4(C.x0, C.z0, 1 / (C.nx * C.step), 1 / (C.nz * C.step)) },
      uInk: { value: list(INKS, L.near, LOOK.near) },
      uFar: { value: list(FARS, L.far, LOOK.far) },
      uTown: { value: L.town.map((hex) => new THREE.Color(hex)) },
      uCrop: { value: L.crop.map((hex) => new THREE.Color(hex)) },
      uCoast: { value: new THREE.Vector4(L.bare, L.wet, L.strand || 0, L.sandWet === undefined ? 0.9 : L.sandWet) },
      uBand: { value: new THREE.Vector4(1 / L.band, L.banded, L.beds ? 1 / L.beds : 0, 0) },
      uFarAt: { value: new THREE.Vector4(L.woods[0], L.woods[1] - L.woods[0], L.tops, L.crag) },
      uFarAt2: { value: new THREE.Vector4(L.patch, L.farSand, 0, 0) },
      uRelief: { value: relief && relief.texture },
      uReliefAt: { value: relief && relief.at },
      uReliefSun: { value: new THREE.Vector3(...sun).normalize() },
      uRow: { value: new THREE.Vector2(Math.cos(row) / 3.4, Math.sin(row) / 3.4) },
    },
  });
  return {
    ...paint,
    look: L,
    dispose() {
      cover.dispose();
      if (relief) {
        relief.texture.dispose();
      }
      paint.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* The meshes                                                          */
/* ------------------------------------------------------------------ */

/* A square of a grid is one draw, SIDE cells across. */
const SIDE = 64;
const SKIRT = 1.6;
/* How far off what it stands for a triangle may be, of the grids that are flown
 * over: metres up, slope, and which way it faces. The paint turns grass to rock
 * by the slope and light to shade by the facing, so a field is as few triangles
 * as it can be and a cliff is every one there is. */
const TRUE = { low: [0.3, 0.2, 0.16], high: [0.1, 0.08, 0.08] };

/* What the paint is told at every corner of a grid. */
function faces(g) {
  const n = g.nx * g.nz;
  const out = { nx: new Float32Array(n), nz: new Float32Array(n), steep: new Float32Array(n) };
  for (let j = 0; j < g.nz; j += 1) {
    for (let i = 0; i < g.nx; i += 1) {
      const o = j * g.nx + i;
      const [gx, gz] = g.slope(i, j, 1);
      const [wx, wz] = g.slope(i, j, 2);
      const l = Math.sqrt(gx * gx + gz * gz + 1);
      out.nx[o] = -gx / l;
      out.nz[o] = -gz / l;
      out.steep[o] = Math.sqrt(wx * wx + wz * wz);
    }
  }
  return out;
}

/* One square of a grid, cut no finer than it needs (./ground.js cutSquare),
 * with a skirt under its edge so that no crack shows where the next one is cut
 * another way. */
function square(g, F, i0, j0, true_, skip) {
  const mx = Math.min(SIDE, g.nx - 1 - i0);
  const mz = Math.min(SIDE, g.nz - 1 - j0);
  const w = SIDE + 1;
  const here = (k) => (j0 + Math.floor(k / w)) * g.nx + i0 + (k % w);
  const seen = (h) => (h < -3 ? -3 : h);
  const [up, way, turn] = true_;
  const off = (i, j, [ax, ay], [bx, by]) => {
    const m = here(j * w + i);
    const p = here(Math.min(mz, ay) * w + Math.min(mx, ax));
    const q = here(Math.min(mz, by) * w + Math.min(mx, bx));
    const d = Math.abs(seen(g.H[m]) - (seen(g.H[p]) + seen(g.H[q])) / 2);
    /* the floor of the sea is not seen to be steep */
    if (g.H[m] < -2.5) {
      return d / 0.5;
    }
    const st = (o) => Math.min(1.6, F.steep[o]);
    /* where it meets the other grid the two have to say the same */
    const rim = i0 + i === 0 || j0 + j === 0 || i0 + i === g.nx - 1 || j0 + j === g.nz - 1;
    return Math.max(
      (d / up) * (rim ? 10 : 1),
      Math.abs(st(m) - (st(p) + st(q)) / 2) / way,
      Math.hypot(F.nx[m] - (F.nx[p] + F.nx[q]) / 2, F.nz[m] - (F.nz[p] + F.nz[q]) / 2) / turn,
    );
  };
  const gone = skip ? (i, j) => skip(g.x0 + (i0 + i + 0.5) * g.step, g.z0 + (j0 + j + 0.5) * g.step) : null;
  const { tris, cells } = cutSquare(SIDE, [mx, mz], off, gone);
  const like = (a, b) => {
    const [p, q] = [here(a), here(b)];
    const y = (o) => Math.sqrt(Math.max(0, 1 - F.nx[o] ** 2 - F.nz[o] ** 2));
    return F.nx[p] * F.nx[q] + y(p) * y(q) + F.nz[p] * F.nz[q];
  };
  for (const a of cells) {
    const [b, c, d] = [a + 1, a + w, a + w + 1];
    /* cut between the two corners that face most alike, so the edge of
     * the light runs along the cuts */
    if (like(a, d) >= like(b, c)) {
      tris.push(a, d, b, a, c, d);
    } else {
      tris.push(a, c, b, b, c, d);
    }
  }
  const pos = [];
  const nor = [];
  const at = [];
  const put = (k, drop) => {
    const o = here(k);
    pos.push(g.x0 + (i0 + (k % w)) * g.step, g.H[o] - drop, g.z0 + (j0 + Math.floor(k / w)) * g.step);
    nor.push(F.nx[o], Math.sqrt(Math.max(0, 1 - F.nx[o] ** 2 - F.nz[o] ** 2)), F.nz[o]);
    at.push(F.steep[o], g.H[o], 0, 0);
    return pos.length / 3 - 1;
  };
  const idx = [];
  const of = new Map();
  const under = new Map();
  const corner = (k) => {
    if (!of.has(k)) {
      of.set(k, put(k, 0));
    }
    return of.get(k);
  };
  const foot = (k) => {
    if (!under.has(k)) {
      under.set(k, put(k, SKIRT));
    }
    return under.get(k);
  };
  const wall = (a, b) => {
    const [ax, bx] = [a % w, b % w];
    const [ay, by] = [Math.floor(a / w), Math.floor(b / w)];
    if ((ax === bx && (ax === 0 || ax === mx)) || (ay === by && (ay === 0 || ay === mz))) {
      idx.push(foot(a), foot(b), corner(b), foot(a), corner(b), corner(a));
    }
  };
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [tris[t], tris[t + 1], tris[t + 2]];
    if (Math.max(g.H[here(a)], g.H[here(b)], g.H[here(c)]) > -2.5) {
      idx.push(corner(a), corner(b), corner(c));
      wall(a, b);
      wall(b, c);
      wall(c, a);
    }
  }
  if (!idx.length) {
    return null;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('dhAt', new THREE.Float32BufferAttribute(at, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

export function landMeshes(ground, mat, { low = false, cast = true } = {}) {
  const group = new THREE.Group();
  group.name = 'land';
  let tris = 0;
  for (const g of ground.grids) {
    const near = g === ground.fine;
    const inside = near ? null : (x, z) => ground.fine.has(x, z);
    const F = faces(g);
    for (let j = 0; j + 1 < g.nz; j += SIDE) {
      for (let i = 0; i + 1 < g.nx; i += SIDE) {
        const geo = square(g, F, i, j, low ? TRUE.low : TRUE.high, inside);
        if (!geo) {
          continue;
        }
        const m = new THREE.Mesh(geo, mat);
        m.name = 'hill';
        m.receiveShadow = true;
        m.castShadow = cast && near;
        m.renderOrder = 1;
        m.matrixAutoUpdate = false;
        group.add(m);
        tris += geo.index.count / 3;
      }
    }
  }
  group.userData.triangles = tris;
  return group;
}

/*
 * A TOWN IN THE FAR LAND. A house past WARP has to be squeezed as the ground
 * it stands on is, or the ground is drawn over it. So a town out there is
 * triangles of the far land's own mesh and its paint knows them by the third
 * number of a corner: a half for a window, one for a wall, two for a roof. `town` is [{ x, z, w, d,
 * yaw, h }]: where, half its sides, how it is turned, how high its walls are.
 * A column of rock is one too: `bare` has no windows, `sunk` is how far down
 * the hill in front of it its foot is, and with `sea` it stands in the water.
 * And for a castle: `stone`, walls of a darker kind; `on`, how far up it
 * starts; `spire`, how high its roof goes to a point, or 0 for a flat one.
 */
function farTown(town, high, low) {
  const pos = [];
  const nor = [];
  const at = [];
  const tri = (k, a, b, c) => {
    const n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize();
    for (const p of [a, b, c]) {
      pos.push(...p);
      nor.push(n.x, n.y, n.z);
      at.push(0, 0, k, 0);
    }
  };
  for (const o of town) {
    const c = Math.cos(o.yaw);
    const s = Math.sin(o.yaw);
    const y = (o.sea ? 0 : high(o.x, o.z)) + (o.on || 0);
    const wall = o.stone ? 0.8 : 1;
    const p = (u, h, v) => [o.x + u * c - v * s, h, o.z + u * s + v * c];
    const foot = y - (o.sunk || 4);
    const top = y + o.h;
    const ridge = top + o.d * 0.5;
    const { w, d } = o;
    const e = 0.5;
    for (const q of [1, -1]) {
      const a = p(-w * q, foot, d * q);
      const b = p(w * q, foot, d * q);
      const g = p(w * q, top, d * q);
      const f = p(-w * q, top, d * q);
      tri(wall, a, b, g);
      tri(wall, a, g, f);
      const i = p(w * q, foot, -d * q);
      const j = p(w * q, top, -d * q);
      tri(wall, b, i, j);
      tri(wall, b, j, g);
      if (o.spire !== undefined) {
        const m = p(0, top + o.spire, 0);
        const l = o.spire ? 2 : wall;
        tri(l, p(-(w + e) * q, top - 0.2, (d + e) * q), p((w + e) * q, top - 0.2, (d + e) * q), m);
        tri(l, p((w + e) * q, top - 0.2, (d + e) * q), p((w + e) * q, top - 0.2, -(d + e) * q), m);
        continue;
      }
      tri(wall, g, j, p(w * q, ridge, 0));
      const r0 = p(-(w + e) * q, top - 0.2, (d + e) * q);
      const r1 = p((w + e) * q, top - 0.2, (d + e) * q);
      const r2 = p((w + e) * q, ridge, 0);
      const r3 = p(-(w + e) * q, ridge, 0);
      tri(2, r0, r1, r2);
      tri(2, r0, r2, r3);
      /* a row of windows a floor, run together as they are from there */
      for (let h = 1; !low && !o.bare && h < o.h - 1; h += 3) {
        const v = d + 0.06;
        const m = [p(-w * 0.72 * q, y + h, v * q), p(w * 0.72 * q, y + h, v * q), p(w * 0.72 * q, y + h + 1.1, v * q), p(-w * 0.72 * q, y + h + 1.1, v * q)];
        tri(0.5, m[0], m[1], m[2]);
        tri(0.5, m[0], m[2], m[3]);
      }
    }
  }
  return { pos, nor, at };
}

/* How many slices of the compass the far land is filed in. */
const SLICES = 16;
const spot = new THREE.Vector3();

/* The land out to the hills behind. Its corners under the near grids are
 * dropped below them, so the two meet and never cross. `ground.town` is a
 * town of it, where a coast has one. `data.far.deep` is how far down its corners
 * in the water by the break go, where the trough of a wave would show them, and
 * `data.far.meet` the most the ones at the edge of the near ground go under it:
 * 24, and less where that ditch would be seen. */
export function farMesh(data, ground, mat, low, relief) {
  const d = data.far;
  if (!d) {
    return null;
  }
  const s = low ? 2 : 1;
  const { H } = relief;
  const nx = Math.floor((d.nx - 1) / s) + 1;
  const nz = Math.floor((d.nz - 1) / s) + 1;
  const st = d.step * s;
  const h = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * s * d.nx + Math.max(0, Math.min(nx - 1, i)) * s];
  const pos = new Float32Array(nx * nz * 3);
  const nor = new Float32Array(nx * nz * 3);
  const at = new Float32Array(nx * nz * 4);
  const dry = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = j * nx + i;
      const x = d.x0 + i * st;
      const z = d.z0 + j * st;
      const y = h(i, j);
      const gx = (Math.max(0, h(i + 1, j)) - Math.max(0, h(i - 1, j))) / (2 * st);
      const gz = (Math.max(0, h(i, j + 1)) - Math.max(0, h(i, j - 1))) / (2 * st);
      const l = Math.sqrt(gx * gx + gz * gz + 1);
      const under = ground.mid.has(x, z);
      /* no further down than the near ground there could need it to be: under
       * level sand a deep corner is a ditch along the edge of the map */
      let sink = 0;
      if (under) {
        const y0 = ground.mid.at(x, z);
        for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) {
          for (const k of [0.5, 1]) {
            if (ground.mid.has(x + u * k * st, z + v * k * st)) {
              sink = Math.max(sink, Math.abs(ground.mid.at(x + u * k * st, z + v * k * st) - y0));
            }
          }
        }
        sink = Math.min(d.meet || 24, 0.8 + sink * 1.3);
      }
      dry[o] = y > 0 ? 1 : 0;
      pos.set([x, under ? ground.mid.at(x, z) - sink : y > 6 ? relief.high(x, z) : Math.max(d.deep && Math.hypot(x, z) < 700 ? -d.deep : -1, y), z], o * 3);
      nor.set([-gx / l, 1 / l, -gz / l], o * 3);
      at.set([Math.sqrt(gx * gx + gz * gz), Math.max(0, y), 0, 0], o * 4);
    }
  }
  /* a cell all under water is no land, and one under the near ground is that */
  const gone = (i, j) => {
    if (i + 1 >= nx || j + 1 >= nz) {
      return true;
    }
    const a = j * nx + i;
    if (dry[a] + dry[a + 1] + dry[a + nx] + dry[a + nx + 1] === 0) {
      return true;
    }
    const x = d.x0 + (i + 0.5) * st;
    const z = d.z0 + (j + 0.5) * st;
    const q = ground.mid;
    return x - st / 2 > q.x0 && x + st / 2 < q.x1 && z - st / 2 > q.z0 && z + st / 2 < q.z1;
  };
  /* cut no finer than the eye could tell from the break: a hand's width a
   * hundred metres off, a man's height at two kilometres, and the shore itself
   * to half a metre, because that is a line on the water */
  let n = 1;
  while (n < Math.max(nx, nz) - 1) {
    n *= 2;
  }
  const w = n + 1;
  const here = (k) => Math.floor(k / w) * nx + (k % w);
  const flat = low ? 0.3 : 0.2;
  const off = (i, j, [ax, ay], [bx, by]) => {
    const m = j * nx + i;
    const p = Math.min(nz - 1, ay) * nx + Math.min(nx - 1, ax);
    const q = Math.min(nz - 1, by) * nx + Math.min(nx - 1, bx);
    const y = pos[m * 3 + 1];
    const up = y < 12 ? 0.5 : Math.max(1, Math.hypot(pos[m * 3], pos[m * 3 + 2]) * (low ? 0.002 : 0.001));
    return Math.max(
      Math.abs(y - (pos[p * 3 + 1] + pos[q * 3 + 1]) / 2) / up,
      Math.hypot(nor[m * 3] - (nor[p * 3] + nor[q * 3]) / 2, nor[m * 3 + 2] - (nor[p * 3 + 2] + nor[q * 3 + 2]) / 2) / flat,
    );
  };
  const cut = cutSquare(n, [nx - 1, nz - 1], off, gone);
  for (const a of cut.cells) {
    const [b, c, e] = [a + 1, a + w, a + w + 1];
    const y = (k) => pos[here(k) * 3 + 1];
    if (Math.abs(y(a) - y(e)) < Math.abs(y(b) - y(c))) {
      cut.tris.push(a, e, b, a, c, e);
    } else {
      cut.tris.push(a, c, b, b, c, e);
    }
  }
  /* BY BEARING, so that what is behind the lens is not sent and it is still the
   * one draw: a slice of the compass is a run of the index, and the compass is
   * in it twice, so any arc of it is a run too. In a slice the furthest is
   * first: where the squeezed depth cannot tell two ridges apart, the nearer is
   * drawn over the other. A town goes last, on the hill it stands on. */
  const [ps, ns, as] = [[], [], []];
  const used = new Map();
  const corner = (k) => {
    if (!used.has(k)) {
      const o = here(k);
      used.set(k, ps.length / 3);
      ps.push(pos[o * 3], pos[o * 3 + 1], pos[o * 3 + 2]);
      ns.push(nor[o * 3], nor[o * 3 + 1], nor[o * 3 + 2]);
      as.push(at[o * 4], at[o * 4 + 1], 0, 0);
    }
    return used.get(k);
  };
  const slices = Array.from({ length: SLICES }, () => ({ tris: [], box: new THREE.Box3() }));
  const file = (t, last) => {
    let x = 0;
    let z = 0;
    for (const v of t) {
      x += ps[v * 3] / 3;
      z += ps[v * 3 + 2] / 3;
    }
    const s0 = slices[Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 1) * SLICES) % SLICES];
    s0.tris.push([last ? -1 : Math.hypot(x, z), t]);
    for (const v of t) {
      s0.box.expandByPoint(spot.set(ps[v * 3], ps[v * 3 + 1], ps[v * 3 + 2]));
    }
  };
  for (let t = 0; t < cut.tris.length; t += 3) {
    file([corner(cut.tris[t]), corner(cut.tris[t + 1]), corner(cut.tris[t + 2])], false);
  }
  if (ground.town && ground.town.length) {
    const t = farTown(ground.town, (x, z) => Math.max(1, relief.high(x, z)), low);
    const from = ps.length / 3;
    for (const [to, add] of [[ps, t.pos], [ns, t.nor], [as, t.at]]) {
      for (const v of add) {
        to.push(v);
      }
    }
    for (let i = 0; i < t.pos.length / 3; i += 3) {
      file([from + i, from + i + 1, from + i + 2], true);
    }
  }
  const idx = [];
  const from = [];
  for (let k = 0; k < SLICES * 2; k += 1) {
    from.push(idx.length);
    const q = slices[k % SLICES];
    if (k < SLICES) {
      q.tris.sort((a, b) => b[0] - a[0]);
    }
    for (const [, t] of q.tris) {
      idx.push(t[0], t[1], t[2]);
    }
  }
  from.push(idx.length);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3));
  geo.setAttribute('dhAt', new THREE.Float32BufferAttribute(as, 4));
  geo.setIndex(idx);
  geo.setDrawRange(0, from[SLICES]);
  const m = new THREE.Mesh(geo, mat);
  m.name = 'away';
  m.frustumCulled = false;
  m.renderOrder = 1;
  m.matrixAutoUpdate = false;
  /* The arc of it a lens sees. The squeeze is along the line of sight, so what
   * is to one side of the lens stays there: its four sides are asked, and
   * neither how near nor how far. */
  const seen = new Uint8Array(SLICES);
  m.userData.cull = (frustum) => {
    let any = 0;
    for (let k = 0; k < SLICES; k += 1) {
      const { box, tris } = slices[k];
      seen[k] = tris.length ? 1 : 0;
      for (let p = 0; p < 4 && seen[k]; p += 1) {
        const { normal, constant } = frustum.planes[p];
        spot.set(normal.x > 0 ? box.max.x : box.min.x, normal.y > 0 ? box.max.y : box.min.y, normal.z > 0 ? box.max.z : box.min.z);
        seen[k] = normal.dot(spot) + constant >= 0 ? 1 : 0;
      }
      any += seen[k];
    }
    m.visible = any > 0;
    if (!any) {
      return;
    }
    /* the widest gap nobody sees, and the arc is the rest */
    let best = 0;
    let start = 0;
    for (let k = 0; k < SLICES; k += 1) {
      let g = 0;
      while (g < SLICES && !seen[(k + g) % SLICES]) {
        g += 1;
      }
      if (g > best) {
        best = g;
        start = (k + g) % SLICES;
      }
    }
    geo.setDrawRange(from[start], from[start + SLICES - best] - from[start]);
  };
  return m;
}

/*
 * WHAT STANDS PAST THAT, in three rows of flat shapes: how high the land is
 * on every bearing, nearest first. They ride with the lens. `colours` is one
 * for each row; `lit` how much paler the side toward the sun is. A long level
 * range changes its mind every half degree and comes out as a curtain: give
 * `colours.calm` and its sides are told that many steps either way.
 *
 * `colours.hang` is weather as far off: a shower, or fog lying on the sea.
 * Sheets of [{ line: [[bearing, foot, head, lean], ...], colour, out }], the
 * heights as the land's are (a rise over a run), `colour` one or [its foot,
 * its head], `out` how much further than the first row it stands.
 */
export function rimMesh(data, colours, sun) {
  const rows = (data.rim || []).map((t) => {
    let v = 0;
    return unpack(t).map((q) => {
      v += q;
      return v / 8000;
    });
  });
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const way = Math.atan2(sun[2], sun[0]);
  const far = colours.calm || 0;
  for (let k = rows.length - 1; k >= 0; k -= 1) {
    const r = RIM + k * 8;
    const a = rows[k];
    const n = a.length;
    for (let i = 0; i < n; i += 1) {
      const u = a[i];
      const v = a[(i + 1) % n];
      if (u <= 0 && v <= 0) {
        continue;
      }
      const p0 = (i / n) * Math.PI * 2;
      const p1 = ((i + 1) / n) * Math.PI * 2;
      const at = (p, t) => [Math.cos(p) * r, t * r, Math.sin(p) * r];
      const foot = -0.03;
      /* a slope that faces the sun is a step paler, as a print has it */
      const fall = far ? (a[(i + 1 + far) % n] - a[(i - far + n) % n]) / 3 : v - u;
      const face = fall * Math.sin(way - p0);
      c.set(colours[k]);
      c.multiplyScalar(face > 0.0004 ? 1.07 : (face < -0.0004 ? 0.93 : 1));
      for (const q of [at(p0, foot), at(p0, u), at(p1, v), at(p0, foot), at(p1, v), at(p1, foot)]) {
        pos.push(...q);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  for (const { line, colour, out = 0 } of colours.hang || []) {
    const [lo, hi] = [].concat(colour, colour).map((v) => new THREE.Color(v));
    const at = ([p, foot, head, lean = 0], up) => [Math.cos(p + (up ? lean : 0)) * (RIM + out), (up ? head : foot) * (RIM + out), Math.sin(p + (up ? lean : 0)) * (RIM + out)];
    for (let i = 0; i + 1 < line.length; i += 1) {
      for (const [k, up] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
        pos.push(...at(line[i + k], up));
        const q = up ? hi : lo;
        col.push(q.r, q.g, q.b);
      }
    }
  }
  if (!pos.length) {
    return null;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  mesh.name = 'rim';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}
