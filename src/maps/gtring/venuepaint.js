/*
 * venuepaint.js: what the ground of a small place (./venues.js) is painted
 * with, a pixel at a time, in ./paint.js's way and with its tools.
 *
 * ONE GROUND. The road's verge and the land past it read the same picture of
 * what lies where (./cover.js), so tar runs off the side of the road and
 * across a paddock with no line where one mesh ends and the other begins.
 * Edges are as sharp as a pixel: the picture says where to within half a
 * metre, and noise the size of a hand decides the rest, which is how dust and
 * grass lie against tar.
 *
 * THE ROAD is tar with its seams, its patches and its cracks, and the marks of
 * a season of slides (./rubber.js) laid over it.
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
import { SEA } from './paint.js';
import { coverOf } from './cover.js';
import { ACROSS, rubberOf } from './rubber.js';

const col = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`;
};

/* What a place is painted with where it says nothing of its own (`tones` in
 * ./venues.js). */
const TONES = {
  tar: 0x565d68, yard: 0x8a909a, fresh: 0x4a4f5a, dust: 0xd9c7a4, grass: [0x86a84c, 0xa8b45a], dry: [0xcfb26c, 0xb8954f], bare: 0xb39063,
  kerb: [0xf5f0e6, 0xd2382e], rock: [0xb9a88e, 0xd2c2a2], leaf: [0x35684a, 0x6f9c49, 0x1c4240], under: [0x5c6c3c, 0x76683e],
};

/*
 * The ground at q in the world, for both of them: its colour, and in `m`
 * which of the pen's drawings lies on it, how big and how heavy.
 */
const GROUND = (T, I, low) => `
  uniform sampler2D uGvCover;
  uniform vec4 uGvAt;
  vec3 gvGround( vec2 q, vec4 n1, vec4 n2, out vec3 m ) {
    vec4 k = texture( uGvCover, ( q - uGvAt.xy ) * uGvAt.zw );
    float ragged = ( n2.r - 0.5 ) * 0.34 + ( n1.g - 0.5 ) * 0.34;
    float tar = k.r - 0.5 + ragged * 0.55;
    float dust = k.g - 0.46 + ragged * 1.1;
    float dry = k.b - 0.5 + ragged * 1.5;
    /* GRASS: green in drifts, gone to straw, and worn through to earth */
    vec3 green = mix( ${col(T.grass[0])}, ${col(T.grass[1])}, dhE( n1.r - 0.52, 0.06 ) );
    green = dhTones( green, n2.g * 0.65 + n1.g * 0.35 );
    vec3 straw = mix( ${col(T.dry[0])}, ${col(T.dry[1])}, dhE( n1.g * 0.6 + n2.r * 0.4 - 0.52, 0.05 ) );
    straw = dhTones( straw, n2.g * 0.7 + n1.r * 0.3 );
    /* tufts still green in it */
    straw = mix( straw, mix( straw, green, 0.6 ), dhE( n1.r * 0.62 + n2.g * 0.38 - 0.66, 0.05 ) );
    vec3 c = mix( green, straw, dhE( dry, 0.09 ) );
    float bare = dhE( n1.g * 0.55 + n2.g * 0.45 - 0.66 + 0.3 * max( dust + 0.3, 0.0 ), 0.02 );
    c = mix( c, dhTones( ${col(T.bare)}, n2.r * 0.6 + n1.r * 0.4 ), bare );
    m = vec3( ${I.grass.at}, ${I.grass.k}, ${I.grass.ink} );
    /* DUST and small stones */
    vec3 d = dhTones( ${col(T.dust)}, n1.r * 0.5 + n2.g * 0.5 );
    d = mix( d, d * ( 0.5 + 0.8 * n2.b ), n2.a * 0.8 );
    float isDust = dhE( dust, 0.02 );
    c *= 1.0 - 0.22 * ( 1.0 - isDust ) * smoothstep( -0.12, 0.0, dust );
    c = mix( c, d, isDust );
    if ( dust > 0.0 ) m = vec3( ${I.dirt.at}, ${I.dirt.k}, ${I.dirt.ink} * 0.4 );
    /* TAR off the road: paler, blown over with what lies beside it */
    if ( tar > -0.14 ) {
      vec3 y = mix( ${col(T.yard)}, ${col(T.fresh)}, dhE( k.a - 0.5, 0.02 ) );
      y *= 0.96 + 0.06 * dhE( n1.r * 0.6 + n2.g * 0.4 - 0.5, 0.02 );
      ${low ? '' : `/* coarse: the stones in it stand proud and catch the light */
      float px = fwidth( q.x ) + fwidth( q.y );
      float grit = texture( uDhLand, q / 1.37 ).g;
      y *= 1.0 + ( 0.1 * dhE( grit - 0.56, 0.05 ) - 0.05 ) * ( 1.0 - smoothstep( 0.02, 0.12, px ) );`}
      /* laid in bays, with a joint between */
      vec2 bay = abs( fract( vec2( q.x * 0.94 + q.y * 0.34, q.y * 0.94 - q.x * 0.34 ) / vec2( 9.0, 14.0 ) ) - 0.5 ) * vec2( 9.0, 14.0 );
      float joint = max( bay.x - 4.5, bay.y - 7.0 ) + 0.02 + 0.03 * n2.r;
      y *= 1.0 - 0.17 * dhE( joint, 0.008 );
      float blown = dhE( n2.g * 0.5 + n1.r * 0.5 - 0.72 + 0.62 * k.g, 0.05 );
      y = mix( y, ${col(T.dust)} * 0.92, blown * 0.3 );
      float isTar = dhE( tar, 0.02 );
      /* its broken edge stands a finger over the ground */
      c *= 1.0 - 0.34 * ( 1.0 - isTar ) * smoothstep( -0.09, 0.0, tar );
      c = mix( c, y, isTar );
      if ( tar > 0.0 ) m = vec3( ${I.asphalt.at}, ${I.asphalt.k}, ${I.asphalt.ink} * 0.05 );
    }
    return c;
  }
`;

/* THE ROAD. vDhAt is how far right of the middle, how far round, how wide the
 * kerb on this hand is, and whether a line is painted on it; vDhRd is the
 * cars' line, how the kerb is cut, how far its ribbon goes, and half its
 * width. */
const ROAD = (T, C) => (I, low) => `
    float d = vDhAt.x;
    float s = vDhAt.y;
    float a = abs( d );
    float kw = vDhAt.z;
    float px = fwidth( d ) + fwidth( s ) * 0.3;
    float out1 = a - vDhRd.w;
    vec4 st = texture( uDhLand, vec2( d / 5.3, s / 83.0 ) );
    float mk = ${I.asphalt.at};
    float mkS = ${I.asphalt.k};
    float mkI = 0.0;
    if ( out1 < 0.0 ) {
      vec2 on = texture( uGvRubber, vec2( d / ${ACROSS.toFixed(1)} + 0.5, s * uGvLap ) ).rg;
      vec3 tar = mix( ${col(T.tar)}, ${col(T.fresh)}, dhE( on.g - 0.5, 0.02 ) * 0.8 );
      /* one tone and a breath of a second: broad, so the road is the calm
       * thing in the picture and what lies beside it the busy one. Light
       * enough that a black line on it is seen from a car */
      c = tar * ( 1.13 + 0.08 * dhE( n1.r * 0.7 + n2.g * 0.3 - 0.52, 0.03 ) );
      /* laid in lengths, one a little darker than the next */
      c *= 1.0 - 0.07 * dhE( sin( s * 0.0413 + 1.3 ) + 0.6 * sin( s * 0.093 ) - 0.35, 0.004 );
      /* worn pale where no tyre goes, and the stones in it showing */
      c *= 1.0 + 0.09 * smoothstep( 0.35, 0.0, on.r ) * smoothstep( -3.2, -0.6, out1 );
      /* THE SEAMS of the paver, down the middle and across where it stopped
       * for the night */
      float seam = abs( d - 0.2 + ( st.g - 0.5 ) * 0.14 );
      c *= 1.0 - 0.2 * ( 1.0 - smoothstep( 0.01, 0.024 + px, seam ) ) * ( 1.0 - smoothstep( 0.02, 0.09, px ) );
      float stop1 = abs( fract( s / 17.0 + 0.31 ) - 0.5 ) * 17.0 + ( st.g - 0.5 ) * 0.3;
      c *= 1.0 - 0.3 * ( 1.0 - smoothstep( 0.012, 0.03 + px, stop1 ) ) * ( 1.0 - smoothstep( 0.03, 0.14, px ) );
      /* THE RUBBER */
      float rub = clamp( on.r * 1.08 + ( n2.r - 0.5 ) * 0.14 * on.r, 0.0, 1.0 );
      /* half of it as it lies, half in two flats, so it is drawn and not
       * photographed */
      float flat2 = 0.4 * dhE( rub - 0.4, 0.07 ) + 0.5 * dhE( rub - 0.68, 0.07 );
      c *= mix( vec3( 1.0 ), vec3( 0.25, 0.25, 0.3 ), 0.62 * rub + 0.38 * flat2 );
      ${low ? '' : `/* a low sun on it: ./paint.js's, stronger where tyres have
       * polished it */
      vec3 look = normalize( vDhP - cameraPosition );
      float sh = clamp( 1.0 + look.y * 3.4, 0.0, 1.0 );
      float to = clamp( dot( look.xz, uDhSunWay.xz ), 0.0, 1.0 );
      to *= to;
      sh *= sh * ( 0.1 + 0.9 * to * to );
      c += ${col(0xffe2b8)} * sh * ( 0.26 + 0.5 * on.r ) * ( 0.6 + 0.8 * n2.g );`}
      /* dust drawn in from the sides, where nobody drives */
      float blown = dhE( n2.g * 0.45 + st.r * 0.55 - 0.98 + 0.42 * smoothstep( -1.3, 0.0, out1 ), 0.05 );
      c = mix( c, ${col(T.dust)} * 0.9, blown * 0.24 * ( 1.0 - on.r ) );
      /* the edge line, and what tyres have taken off it */
      float wh = ( 1.0 - dhE( abs( out1 + 0.2 ) - 0.075, 0.004 ) ) * step( 0.5, vDhAt.w );
      wh *= 1.0 - 0.8 * dhE( n2.g + ( st.r - 0.5 ) * 0.5 - 0.62, 0.03 );
      c = mix( c, ${col(0xf3efe6)} * ( 0.86 + 0.16 * n2.r ), wh );
      ${C.data.dress.start === 'white' ? `if ( abs( s - uGtStart.x ) < 0.5 ) c = mix( c, ${col(0xf3efe6)}, ( 1.0 - dhE( abs( s - uGtStart.x ) - 0.15, 0.01 ) ) * ( 0.94 - 0.5 * dhE( n2.g - 0.6, 0.04 ) ) );` : (C.data.dress.start === false ? '' : `if ( abs( s - uGtStart.x ) < 1.2 ) {
        float al = s - uGtStart.x;
        float sq = mod( floor( d / 0.5 ) + floor( al / 0.5 ), 2.0 );
        c = mix( c, mix( ${col(0x26232c)}, ${col(0xf6f2ea)}, sq ), ( 1.0 - dhE( abs( al ) - 0.5, 0.01 ) ) * ( 0.94 - 0.4 * dhE( n2.g - 0.6, 0.04 ) ) );
      }`)}
    } else if ( out1 < kw && vDhRd.y > 0.0 ) {
      /* THE KERB, a round of concrete in lengths of a stride */
      float q = fract( s / ${KERB_CUT.toFixed(1)} );
      float r = dhE( abs( q - 0.5 ) - 0.25, 0.004 );
      c = mix( ${col(T.kerb[0])}, ${col(T.kerb[1])}, r );
      c *= 0.84 + 0.22 * dhE( n2.g * 0.6 + n1.r * 0.4 - 0.47, 0.02 );
      /* chipped back to the concrete, and black where it is ridden */
      c = mix( c, ${col(0xb4aca0)}, dhE( n2.r * 0.6 + st.g * 0.4 - 0.66, 0.012 ) );
      float sm = dhE( st.r + 0.34 * ( 1.0 - out1 / max( kw, 0.1 ) ) - 0.72, 0.03 );
      c *= 1.0 - 0.46 * sm;
      float half1 = fract( s / ${(KERB_CUT / 2).toFixed(1)} );
      float joint = min( half1, 1.0 - half1 ) * ${(KERB_CUT / 2).toFixed(1)};
      c *= 1.0 - 0.4 * ( 1.0 - smoothstep( 0.012, 0.025 + px, joint ) ) * ( 1.0 - smoothstep( 0.03, 0.12, px ) );
      /* one line round it, drawn here and not by the pen */
      c = mix( ${col(0x1c1a28)}, c, dhE( min( min( out1, kw - out1 ), vDhRd.y * ${(2).toFixed(1)} ) - 0.035, 0.006 ) );
      /* lit on the round of it */
      c *= 0.86 + 0.24 * dhE( out1 / max( kw, 0.1 ) - 0.4, 0.05 );
      mkI = 0.0;
    } else {
      vec3 m;
      c = gvGround( vDhP.xz, n1, n2, m );
      /* earth and rubber thrown up at the back of a kerb */
      c *= 1.0 - 0.36 * step( 0.3, kw ) * step( 0.0, vDhRd.y ) * ( 1.0 - smoothstep( 0.0, 0.16, out1 - kw ) );
      /* and where there is none, the lip the tar was cut at */
      c *= 1.0 - 0.3 * step( vDhRd.y, 0.0 ) * ( 1.0 - smoothstep( 0.02, 0.1 + px, out1 ) );
      mk = m.x;
      mkS = m.y;
      mkI = m.z;
    }
    gvOpen = 1.0;
    c = dhMark( c, uv, mk, mkS, mkI, 0.0 );`;

/* THE LAND. vDhAt is its steepness, less than nought how far under a wood's
 * crown it is, how far past the road, and its height. */
const LAND = (T) => (I) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.42 + ( n2.g - 0.5 ) * 0.2;
    vec3 m;
    c = gvGround( vDhP.xz, n1, n2, m );
    float far = 0.0;
    gvOpen = 1.0;
    /* under the first rows of the trees */
    if ( vDhAt.y > 0.02 ) {
      vec3 wood = dhTones( mix( ${col(T.under[0])}, ${col(T.under[1])}, dhE( n1.r * 0.6 + n2.g * 0.4 - 0.55, 0.02 ) ), n2.g * 0.7 + n1.r * 0.3 );
      c = mix( c, wood, dhE( vDhAt.y - 0.5 + ( n2.r - 0.5 ) * 0.4, 0.03 ) );
    }
    float scree = ${T.cut === false ? '0.0' : '1.0'} * ( dhE( st - 0.66, 0.015 ) );
    if ( scree > 0.0 ) {
      /* CUT ROCK: beds of it one over the other, a dark line under each */
      float bed = vDhP.y * 0.62 + ( n1.r - 0.5 ) * 1.5 + ( n1.g - 0.5 ) * 0.5;
      float f1 = fract( bed );
      vec3 rock = mix( ${col(T.rock[0])}, ${col(T.rock[1])}, dhE( abs( f1 - 0.5 ) - 0.24, 0.02 ) );
      rock = dhTones( rock, n2.g * 0.5 + n1.g * 0.5 );
      rock *= 1.0 - 0.4 * ( 1.0 - dhE( f1 - 0.06 - 0.1 * n2.r, 0.02 ) );
      rock = mix( rock, ${col(T.dry[1])}, dhE( n1.g * 0.6 + n2.r * 0.4 - 0.6 - 0.2 * smoothstep( 0.8, 1.4, st ), 0.02 ) );
      c = mix( c, rock, scree );
      c *= 1.0 - 0.3 * scree * ( 1.0 - smoothstep( 0.0, 0.07, st - 0.66 ) );
      if ( scree > 0.5 ) { m = vec3( ${I.rock.at}, ${I.rock.k}, 0.7 ); far = ${I.rock.far}; gvOpen = 0.0; }
    }
    /* A WOOD FROM OVER IT: ./paint.js's crowns */
    if ( vDhAt.y < -0.02 ) {
      vec2 q = vDhP.xz / 5.3;
      q.x += 0.5 * mod( floor( q.y ), 2.0 );
      vec2 id = floor( q );
      vec3 hs = fract( sin( vec3( dot( id, vec2( 12.99, 78.23 ) ), dot( id, vec2( 39.35, 11.13 ) ), dot( id, vec2( 73.16, 52.24 ) ) ) ) * vec3( 437.58, 263.41, 197.31 ) );
      vec2 o = fract( q ) - 0.5 - ( hs.xy - 0.5 ) * 0.34;
      float r = length( o ) + ( n2.g - 0.5 ) * 0.22;
      float lit = dot( o, -uDhSunWay.xz );
      float px = fwidth( q.x ) + fwidth( q.y );
      vec3 leaf = mix( ${col(T.leaf[0])}, ${col(T.leaf[1])}, step( 0.72, hs.z ) * 0.8 );
      leaf *= 0.86 + 0.3 * hs.x;
      vec3 k = leaf * ( 0.8 + 0.5 * dhE( -lit - 0.02 + ( n2.r - 0.5 ) * 0.2, 0.02 ) );
      /* dark only between them, and only near by: a ring round every crown
       * across a whole hill is a pond of lily pads */
      k = mix( k, ${col(T.leaf[2])}, 0.6 * dhE( r - 0.5, 0.04 ) * ( 1.0 - smoothstep( 0.12, 0.4, px ) ) );
      vec3 hill = mix( ${col(T.leaf[0])}, ${col(T.leaf[1])}, 0.12 + 0.34 * dhE( n1.r * 0.5 + n1.g * 0.5 - 0.5, 0.05 ) );
      hill *= 0.9 + 0.16 * dhE( n2.g - 0.5, 0.05 );
      k = mix( k, hill, smoothstep( 0.16, 0.6, px ) );
      float side = smoothstep( 0.9, 1.7, vDhAt.x );
      k = mix( k, ${col(T.leaf[2])} * ( 0.55 + 0.6 * n2.g ), side * 0.8 );
      float in1 = dhE( -vDhAt.y - 0.3 + ( n2.r - 0.5 ) * 0.2, 0.03 );
      c = mix( c, k, in1 );
      if ( in1 > 0.5 ) { m = vec3( ${I.grass.at}, ${I.grass.k} * 0.4, 0.0 ); far = 0.0; gvOpen = 0.0; }
    }
    c = dhMark( c, uv, m.x, m.y, m.z, far );`;

/* The sea of the big circuits, with less of its pale: that one is seen along
 * from a road, and this one from over it. */
const CALM = (I, low) => SEA(I, low).replace('dhE( h - 0.64, 0.01 ) * 0.7', 'dhE( h - 0.67, 0.01 ) * 0.34');

/* A red and a white of a kerb, m. */
const KERB_CUT = 3.2;

/*
 * NO INK BETWEEN GROUND AND GROUND. The pen finds its lines where depth
 * bends, and nearly level ground seen along it bends a hundred times between
 * a kerb and the trees: every fold came out as a black sliver lying across
 * the infield. So open ground writes a code of its own in the scene's alpha,
 * as a tree's crown does (../../render/comic.js FRAG_TAIL: between the crowns'
 * codes and the sunlit surfaces'), and where the pen's four neighbours are all
 * the same as its middle it lifts. What stands on the ground is another code,
 * and keeps the line round its foot; so do cut rock and the tops of the woods,
 * whose edges are worth a line. A kerb's is painted on it.
 */
const OPEN = 0.79;
function openCode(m) {
  const now = m.onBeforeCompile;
  const user = now && 'comicUser' in now ? now.comicUser : now;
  m.onBeforeCompile = function gvOpenGround(shader, r) {
    user.call(this, shader, r);
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n  if ( gvOpen > 0.5 ) gl_FragColor.a = ${OPEN.toFixed(2)};`);
  };
}
const PEN_AT = 'float dhG = texelFetch( tDiffuse, dhQ, 0 ).a;';
export function venuePen(post) {
  const pen = post && post.ink && post.ink.mat;
  if (!pen || !pen.fragmentShader.includes(PEN_AT)) {
    return;
  }
  pen.fragmentShader = pen.fragmentShader.replace(PEN_AT, `${PEN_AT}
        if ( dhG > 0.2 && dhG < ${(OPEN + 0.02).toFixed(2)} ) {
          vec4 gvA = vec4( texelFetch( tDiffuse, dhQ + ivec2( 1, 0 ), 0 ).a, texelFetch( tDiffuse, dhQ - ivec2( 1, 0 ), 0 ).a, texelFetch( tDiffuse, dhQ + ivec2( 0, 1 ), 0 ).a, texelFetch( tDiffuse, dhQ - ivec2( 0, 1 ), 0 ).a );
          vec4 gvD = abs( gvA - dhG );
          if ( max( max( gvD.x, gvD.y ), max( gvD.z, gvD.w ) ) < 0.02 ) edge = 0.0;
        }`);
  pen.needsUpdate = true;
}

/* bytes to the card, with the small ones made of the big */
function picture(P, format, anisotropy) {
  const t = new THREE.DataTexture(P.data, P.w, P.h, format);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export function venuePaint({ low, anisotropy, sun }) {
  const C = circuit();
  const T = { ...TONES, ...C.tones };
  const over = coverOf();
  const cover = picture(over, THREE.RGBAFormat, low ? 1 : 4);
  const rubber = picture(rubberOf(), THREE.RGFormat, anisotropy);
  rubber.wrapT = THREE.RepeatWrapping;
  const uniforms = {
    uGtStart: { value: new THREE.Vector2(ring().startS, 0) },
    uGvCover: { value: cover },
    uGvAt: { value: new THREE.Vector4(over.x0, over.z0, 1 / over.wide, 1 / over.deep) },
    uGvRubber: { value: rubber },
    uGvLap: { value: 1 / ring().length },
    ...(C.data.tide ? { uGtT: { value: 0 } } : {}),
  };
  const paint = landPaint({
    id: C.id,
    low,
    anisotropy,
    sun,
    uniforms,
    vert: ['\nattribute vec4 dhRd;\nvarying vec4 vDhRd;\n', '\n  vDhRd = dhRd;\n'],
    head: (I) => `\nuniform vec2 uGtStart;\nuniform sampler2D uGvRubber;\nuniform float uGvLap;\nvarying vec4 vDhRd;\nfloat gvOpen = 0.0;\n${C.data.tide ? 'uniform float uGtT;\n' : ''}${GROUND(T, I, low)}`,
    own: {
      road: { body: ROAD(T, C), tint: 0x565270 },
      land: { body: LAND(T), tint: 0x4e4c6c },
      ...(C.data.tide ? { sea: { body: CALM, tint: 0x5a6a94 } } : {}),
    },
  });
  for (const k of ['road', 'land']) {
    openCode(paint[k]);
  }
  const was = paint.dispose;
  return {
    ...paint,
    time: uniforms.uGtT || { value: 0 },
    dispose() {
      cover.dispose();
      rubber.dispose();
      was();
    },
  };
}
