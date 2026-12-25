/*
 * splash.js: what is seen when a quad goes into water. The water it throws up,
 * and the water in front of its lens when it has gone under.
 *
 * THE SPLASH is one mesh and one draw: a crown of it thrown out and up round
 * where the quad went in, torn into fingers at the top; the column that comes up
 * in the middle when the hole shuts; drops; and the foam left lying, in a ring
 * that goes out. All of it is a sum of how old it is and how hard the quad hit,
 * worked out by the card, so nothing is sent while it plays but a number. Cut
 * out and never blended, drawn as a comic draws it: flat white, a blue shade
 * and a line round it.
 *
 * THE LENS is a sheet over the finished picture. A lens at the surface has the
 * water's line across it, and it is where it would be: a hand in front of the
 * lens, every pixel is either over the water or under it. Under it there is no
 * world to draw, because no map has the inside of its sea, and the sheets of
 * most are seen through from below: so it is drawn from nothing, the light on
 * the underside of the surface, the dark under that, bubbles, and at first the
 * white of the air that went in with it.
 *
 * Neither is drawn, or costs anything, until somebody goes in. Both programs
 * are asked for when a map with water is loaded, so going in is not a hitch.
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

/* How long the last of the foam is there, s. */
export const SPLASH_S = 3.2;
/* How long the water takes to run off the lens when the quad is put back, s. */
const DRAIN_S = 0.32;
/* How many splashes there are at once. */
const ONCE = 3;

const NOISE = /* glsl */ `
  float h1( float n ) { return fract( sin( n * 127.1 ) * 4375.85 ); }
  float h2( vec2 p ) { return fract( sin( dot( p, vec2( 12.99, 78.23 ) ) ) * 4375.85 ); }
  float n2( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
  /* the nearest seed and the next: x how far, y how much farther the next is */
  vec2 cell( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    vec2 d = vec2( 9.0 );
    for ( int a = -1; a <= 1; a ++ ) for ( int b = -1; b <= 1; b ++ ) {
      vec2 g = vec2( float( a ), float( b ) );
      float l = length( g + vec2( h2( i + g ), h2( i + g + 7.3 ) ) * 0.8 + 0.1 - f );
      if ( l < d.x ) d = vec2( l, d.x ); else if ( l < d.y ) d.y = l;
    }
    return vec2( d.x, d.y - d.x );
  }
`;

const VERT = /* glsl */ `
  attribute vec4 aAt;   /* what it is, and three numbers of its own */
  uniform float uT, uS, uSeed;
  uniform vec2 uGo;
  varying vec3 vP;      /* across, up, and one more */
  varying float vKind;
  ${NOISE}
  void main() {
    float s = uS;
    vKind = aAt.x;
    vec3 p = vec3( 0.0 );
    vec4 mv;
    if ( aAt.x < 0.5 ) {
      /* the crown: round it, and up it */
      float a = aAt.y * 6.2831853;
      float up = aAt.z;
      float u = clamp( uT / 0.85, 0.0, 1.0 );
      float tall = s * 0.92 * 4.0 * u * ( 1.0 - u ) * ( 0.75 + 0.5 * n2( vec2( cos( a ), sin( a ) ) * 1.6 + uSeed ) );
      float r = s * ( 0.12 + 0.62 * ( 1.0 - exp( -3.4 * uT ) ) ) + up * up * s * ( 0.16 + 0.5 * u );
      p = vec3( cos( a ) * r, up * tall - 0.05, sin( a ) * r );
      p.xz += uGo * ( up * 0.35 + 0.2 ) * ( 1.0 - exp( -3.0 * uT ) );
      vP = vec3( aAt.y, up, u );
      if ( u >= 1.0 ) p = vec3( 0.0 );
      mv = modelViewMatrix * vec4( p, 1.0 );
    } else if ( aAt.x < 1.5 ) {
      /* the column, turned to whoever looks */
      float u = clamp( ( uT - 0.16 ) / 0.95, 0.0, 1.0 );
      float tall = s * 1.75 * 4.0 * u * ( 1.0 - u ) * ( 1.15 - 0.3 * u );
      vec3 side = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0.0, viewMatrix[ 2 ][ 0 ] ) + vec3( 1e-4, 0.0, 0.0 ) );
      p = side * aAt.y * s * 0.34 + vec3( 0.0, aAt.z * tall - 0.05, 0.0 );
      p.xz += uGo * 0.3;
      vP = vec3( aAt.y, aAt.z, u );
      if ( u <= 0.0 || u >= 1.0 ) p = vec3( 0.0 );
      mv = modelViewMatrix * vec4( p, 1.0 );
    } else if ( aAt.x < 2.5 ) {
      /* the foam, lying on it */
      p = vec3( aAt.y * s * 2.6, 0.035, aAt.z * s * 2.6 );
      p.xz += uGo * 0.35;
      vP = vec3( aAt.yz, 0.0 );
      mv = modelViewMatrix * vec4( p, 1.0 );
    } else {
      /* a drop: thrown, and falling, and drawn long the way it goes */
      float n = aAt.w;
      float a = h1( n + uSeed ) * 6.2831853;
      float out_ = s * ( 0.35 + 1.5 * h1( n * 3.7 + uSeed ) );
      float up = sqrt( s ) * ( 2.6 + 3.6 * h1( n * 7.1 + uSeed ) );
      vec3 v0 = vec3( cos( a ) * out_ + uGo.x * 0.8, up, sin( a ) * out_ + uGo.y * 0.8 );
      p = v0 * uT - vec3( 0.0, 4.9 * uT * uT, 0.0 );
      vec4 c = modelViewMatrix * vec4( p, 1.0 );
      vec3 w = ( modelViewMatrix * vec4( v0 - vec3( 0.0, 9.8 * uT, 0.0 ), 0.0 ) ).xyz;
      vec2 d = normalize( w.xy + vec2( 1e-4 ) );
      float r = ( 0.02 + 0.03 * h1( n * 5.3 ) ) * ( 0.7 + 0.5 * s ) * clamp( -c.z / 1.5, 0.15, 1.0 );
      if ( p.y < 0.0 ) r = 0.0;
      c.xy += ( d * aAt.z * 1.7 + vec2( -d.y, d.x ) * aAt.y ) * r;
      vP = vec3( aAt.yz, 0.0 );
      mv = c;
    }
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform float uT, uS, uSeed, uAlpha;
  uniform vec3 uFoam, uShade, uWater, uInk;
  varying vec3 vP;
  varying float vKind;
  ${NOISE}
  void main() {
    vec3 col = uFoam;
    if ( vKind < 0.5 ) {
      float a = vP.x * 6.2831853;
      vec2 c = vec2( cos( a ), sin( a ) );
      /* fingers, two sizes of them, longer as it goes */
      float f = n2( c * 4.3 + uSeed );
      float g = n2( c * 11.0 + uSeed * 2.0 );
      float top = 1.0 - ( 0.18 + 0.5 * vP.z ) * ( 0.7 * f + 0.5 * g );
      float torn = smoothstep( 0.45, 1.0, vP.z );
      float hole = n2( vec2( vP.x * 46.0, vP.y * 5.0 - uT * 5.0 ) + uSeed );
      float in_ = min( top - vP.y, ( hole - torn * 1.05 + 0.12 ) * 0.8 );
      if ( in_ < 0.0 ) discard;
      float run = n2( vec2( vP.x * 70.0, vP.y * 2.2 - uT * 3.0 ) + 3.0 );
      col = run > 0.62 - 0.35 * vP.y ? uFoam : uShade;
      if ( run < 0.3 - 0.2 * vP.y ) col = uWater;
      if ( in_ < 0.035 ) col = uInk;
    } else if ( vKind < 1.5 ) {
      float w = 0.92 - 0.62 * smoothstep( 0.0, 0.55, vP.y ) + 0.1 * sin( vP.y * 17.0 + uSeed ) * vP.y;
      float in_ = w - abs( vP.x );
      /* a head on it, and what has come away over that */
      in_ = max( in_ - step( 0.8, vP.y ) * 9.0, 0.36 - length( ( vP.xy - vec2( 0.05, 0.8 ) ) * vec2( 1.0, 3.2 ) ) );
      in_ = max( in_, 0.17 - length( ( vP.xy - vec2( -0.12, 0.95 ) ) * vec2( 1.0, 4.5 ) ) );
      float torn = smoothstep( 0.5, 1.0, vP.z );
      in_ = min( in_, ( n2( vec2( vP.x * 5.0, vP.y * 9.0 + uT * 3.0 ) + uSeed ) - torn + 0.1 ) * 0.9 );
      if ( in_ < 0.0 ) discard;
      col = vP.x + 0.25 * n2( vec2( vP.y * 9.0, uSeed ) ) > 0.22 ? uShade : uFoam;
      if ( in_ < 0.075 ) col = uInk;
    } else if ( vKind < 2.5 ) {
      float r = length( vP.xy ) * 2.6;
      if ( r > 2.6 ) discard;
      float out_ = 0.32 + 1.55 * ( 1.0 - exp( -1.5 * uT ) );
      float old = uT / ${SPLASH_S.toFixed(1)};
      vec2 q = vP.xy * uS * 2.6;
      vec2 k = cell( q * 2.1 + uSeed );
      /* a band at the edge of it that goes out, lace inside that */
      float band = 1.0 - abs( r - out_ ) / ( 0.34 - 0.2 * old );
      float lace = ( 0.3 - k.y ) * 2.4 - 0.5 * r / out_ + 0.3 * ( n2( q * 1.1 ) - 0.5 );
      float full = max( band, r < out_ ? lace : -1.0 ) + 0.5 * ( n2( q * 3.1 + 9.0 ) - 0.5 );
      full -= old * 1.35 - 0.12;
      float ripple = abs( r - out_ * 1.28 - 0.1 );
      if ( full < 0.0 ) {
        if ( ripple > 0.03 * ( 1.0 - old ) || n2( q * 0.9 + 4.0 ) < 0.3 + 0.7 * old ) discard;
        col = uShade;
      } else {
        col = full < 0.13 ? uShade : uFoam;
      }
    } else {
      float d = length( vP.xy );
      if ( d > 1.0 ) discard;
      col = d > 0.66 ? uInk : uFoam;
    }
    gl_FragColor = vec4( col, uAlpha );
    #include <colorspace_fragment>
  }
`;

/* Nearer the lens than this there is nothing to look at, m. */
const NEAR = 0.16;

const LENS_VERT = /* glsl */ `
  varying vec2 vN;
  void main() { vN = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }
`;

const LENS_FRAG = /* glsl */ `
  uniform float uT, uH, uDrain, uHit;
  uniform vec2 uTan;
  uniform mat3 uTurn;
  uniform vec3 uLight, uMid, uDeep, uFoam, uInk;
  varying vec2 vN;
  ${NOISE}
  /* bubbles going up the picture: how far inside the edge of one */
  float bubbles( vec2 p, float size, float speed, float share, out float shine ) {
    p = p / size + vec2( 0.0, -uT * speed );
    vec2 i = floor( p );
    float n = h2( i + size );
    shine = 0.0;
    if ( n > share ) return -1.0;
    vec2 c = p - i - 0.5 - 0.22 * vec2( sin( uT * 5.0 + n * 60.0 ), 0.0 );
    float r = 0.1 + 0.26 * fract( n * 91.7 );
    shine = step( length( c - vec2( -0.35, 0.35 ) * r ), r * 0.3 );
    return r - length( c );
  }
  #ifdef SELF
  /* THEIR OWN ARMS, reaching for the way up, and over them the board on its
   * leash: each a line in the picture, so fat at one end and so at the other. */
  uniform vec4 uArm[ 2 ];   /* elbow and wrist */
  uniform vec4 uCord, uDeck;
  uniform vec4 uFat;        /* the leash at each end, the board at each: 0 is none */
  uniform float uGrip;      /* how far the hands are shut */
  uniform vec3 uSkin, uSleeve, uBoard, uTrim;
  /* how far inside it; and s, which side of the middle of it */
  float limb( vec2 p, vec2 a, vec2 b, float ra, float rb, out float s ) {
    p -= a; b -= a;
    float t = clamp( dot( p, b ) / max( dot( b, b ), 1e-5 ), 0.0, 1.0 );
    s = dot( p - b * t, vec2( -b.y, b.x ) ) / max( length( b ), 1e-3 );
    return mix( ra, rb, t ) - length( p - b * t );
  }
  /* a hand as a comic has one: in p the wrist is nought and the fingers go up,
   * and the thumb is on the side that q is */
  float hand( vec2 p, float grip, out float line ) {
    float s;
    float d = limb( p, vec2( 0.0, 0.02 ), vec2( 0.01, 0.13 ), 0.062, 0.088, s );
    line = 1.0;
    for ( int i = 0; i < 4; i ++ ) {
      float n = float( i ) - 1.5;
      vec2 a = vec2( n * 0.046, 0.18 - 0.012 * n * n );
      vec2 b = a + vec2( n * 0.028 * ( 1.0 - 0.6 * grip ), ( 0.145 - 0.014 * n * n ) * ( 1.0 - 0.55 * grip ) );
      float f = limb( p, a, b, 0.027, 0.021, s );
      if ( f > 0.0 ) line = min( line, f );
      d = max( d, f );
    }
    float f = limb( p, vec2( 0.05, 0.06 ), vec2( 0.135 - 0.05 * grip, 0.165 ), 0.034, 0.024, s );
    if ( f > 0.0 ) line = min( line, f );
    return max( d, f );
  }
  #endif
  void main() {
    vec3 dir = normalize( uTurn * vec3( vN * uTan, -1.0 ) );
    vec2 sc = vN * vec2( uTan.x / uTan.y, 1.0 );
    float edge;
    if ( uDrain > 0.0 ) {
      edge = mix( 1.25, -1.5, uDrain ) + 0.16 * n2( vec2( sc.x * 2.6, 3.0 ) ) + 0.07 * n2( vec2( sc.x * 9.0, 8.0 ) ) - vN.y;
    } else {
      vec3 near = dir * 0.24;
      float lap = 0.022 * sin( near.x * 21.0 + uT * 11.0 ) + 0.018 * sin( near.z * 27.0 - uT * 8.0 ) + 0.05 * uHit * ( n2( near.xz * 16.0 + uT * 3.0 ) - 0.3 );
      edge = ( lap - uH - near.y ) * 7.0;
    }
    if ( edge < -0.045 ) discard;
    vec3 col;
    float deep = max( 0.0, -uH );
    if ( dir.y > 0.03 ) {
      /* the underside of the surface, and the light through it */
      float far = ( deep + 0.12 ) / dir.y;
      vec2 q = dir.xz * far;
      vec2 k = cell( q * 1.5 + vec2( uT * 0.5, uT * 0.3 ) + 0.4 * n2( q * 2.0 + uT ) );
      float lit = smoothstep( 0.2, 0.85, dir.y ) - 0.07 * far;
      col = mix( uMid, uLight, clamp( floor( lit * 4.0 + 0.5 ) / 4.0, 0.0, 1.0 ) );
      if ( k.y < 0.13 * clamp( 1.5 - far * 0.3, 0.0, 1.0 ) ) col = mix( col, uFoam, 0.75 );
    } else {
      float d = clamp( -dir.y * 1.15 + 0.1, 0.0, 1.0 );
      col = mix( uMid, uDeep, floor( d * 4.0 + 0.5 ) / 4.0 );
    }
    /* shafts of it, leaning */
    float ray = n2( vec2( sc.x * 3.4 + sc.y * 1.3 + 0.2 * uT, 2.0 ) );
    if ( ray > 0.6 && dir.y > -0.5 + 0.5 * n2( vec2( sc.x * 8.0, 5.0 ) ) ) col = mix( col, uLight, 0.16 );
    col = mix( col, uDeep, 0.72 * ( 1.0 - exp( -0.75 * deep ) ) );
    #ifdef SELF
    {
      float s, d;
      if ( uFat.z > 0.0 ) {
        /* the board first, against the light, broad in the middle */
        vec2 b = uDeck.zw - uDeck.xy;
        float t = clamp( dot( sc - uDeck.xy, b ) / max( dot( b, b ), 1e-5 ), 0.0, 1.0 );
        float w = 0.14 + 0.86 * sqrt( max( 0.0, 1.0 - pow( abs( t * 1.9 - 0.9 ), 2.6 ) ) );
        d = limb( sc, uDeck.xy, uDeck.zw, uFat.z * w, uFat.w * w, s );
        if ( d > 0.0 ) {
          col = mix( abs( s ) < 0.16 * uFat.z * w ? uTrim : ( s > 0.0 ? uBoard : uBoard * 0.72 ), uMid, 0.3 );
          if ( d < 0.016 ) col = uInk;
        }
      }
      if ( uFat.x > 0.0 ) {
        vec2 go = uCord.zw - uCord.xy;
        vec2 off = vec2( -go.y, go.x ) * 0.05 * sin( 9.0 * clamp( dot( sc - uCord.xy, go ) / max( dot( go, go ), 1e-5 ), 0.0, 1.0 ) + uT * 3.0 );
        if ( limb( sc + off, uCord.xy, uCord.zw, uFat.x, uFat.y, s ) > 0.0 ) col = uInk;
      }
      for ( int i = 0; i < 2; i ++ ) {
        vec2 a = uArm[ i ].xy, w = uArm[ i ].zw;
        vec2 up = normalize( w - a );
        float side = i == 0 ? 1.0 : -1.0;
        /* (the thumb is on the inside) */
        vec2 p = vec2( dot( sc - w, vec2( up.y, -up.x ) ) * side, dot( sc - w, up ) );
        if ( p.y > 0.5 || abs( p.x ) > 0.3 ) continue;
        float line;
        d = hand( p, uGrip, line );
        if ( d > 0.0 ) {
          col = mix( p.x < -0.035 ? uSkin * 0.72 : uSkin, uMid, 0.16 );
          if ( d < 0.013 || line < 0.009 ) col = uInk;
        }
        d = limb( sc, a, w, 0.15, 0.078, s );
        if ( d > 0.0 ) {
          col = mix( s * side > 0.03 ? uSleeve * 0.68 : uSleeve, uMid, 0.14 );
          float cuff = -p.y;
          if ( d < 0.015 || cuff < 0.012 || abs( cuff - 0.07 ) < 0.006 ) col = uInk;
          else if ( cuff < 0.07 ) col = mix( uTrim, uMid, 0.14 );
        }
      }
    }
    #endif
    /* the air that went in with it, white, going up and coming apart. The dark
     * water is seen between it from the first: all of the picture white at once
     * was a flash and not water, and hard on the eyes */
    float air = n2( sc * 2.3 + vec2( 0.0, -uT * 2.4 ) ) * 0.62 + n2( sc * 6.1 + vec2( 3.0, -uT * 3.6 ) ) * 0.38;
    float in_ = air - 0.47 + 0.09 * uHit - uT * 0.62;
    if ( in_ > 0.0 && uDrain <= 0.0 ) col = in_ < 0.05 ? mix( uLight, uMid, 0.4 ) : ( in_ < 0.13 ? mix( uFoam, uLight, 0.6 ) : uFoam );
    else {
      float s1, s2;
      float b1 = bubbles( sc + 3.1, 0.34, 1.3, 0.5 - 0.16 * uT, s1 );
      float b2 = bubbles( sc + 7.7, 0.15, 2.2, 0.55 - 0.2 * uT, s2 );
      if ( b2 > 0.0 ) col = b2 < 0.07 ? uInk : ( s2 > 0.5 ? uFoam : mix( col, uLight, 0.45 ) );
      if ( b1 > 0.0 ) col = b1 < 0.035 ? uInk : ( s1 > 0.5 ? uFoam : mix( col, uLight, 0.35 ) );
    }
    if ( edge < 0.045 ) col = edge < 0.0 ? uInk : uFoam;
    gl_FragColor = vec4( col, 1.0 );
    #include <colorspace_fragment>
  }
`;

function geometryOf(low) {
  const at = [];
  const ix = [];
  const push = (...v) => at.push(...v) / 4 - 1;
  const N = low ? 26 : 52;
  const UP = 4;
  for (let i = 0; i <= N; i += 1) {
    for (let j = 0; j <= UP; j += 1) {
      push(0, i / N, j / UP, 0);
      if (i < N && j < UP) {
        const a = i * (UP + 1) + j;
        ix.push(a, a + 1, a + UP + 2, a, a + UP + 2, a + UP + 1);
      }
    }
  }
  const card = (kind, lo, n = 0) => {
    const a = push(kind, -1, lo, n);
    push(kind, 1, lo, n);
    push(kind, 1, 1, n);
    push(kind, -1, 1, n);
    ix.push(a, a + 1, a + 2, a, a + 2, a + 3);
  };
  card(2, -1);
  card(1, 0);
  for (let i = 0; i < (low ? 14 : 34); i += 1) {
    card(3, -1, i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4));
  /* three asks for one; a pass that draws the world its own way sees nothing */
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((at.length / 4) * 3), 3));
  g.setIndex(ix);
  return g;
}

/*
 * A map's splash and its lens. `hue` is the water's own colour, `sky` that of
 * the air a long way off (the fog's), which says how light it is there; `alpha`
 * is what an opaque thing writes there in this map's pictures.
 */
export class Splash {
  constructor({ hue = null, sky = null, low = false, alpha = 1, self = false } = {}) {
    const water = new THREE.Color(hue ?? 0x4f9cc8);
    const air = new THREE.Color(sky ?? 0xe8eef4);
    const day = Math.min(1, Math.max(0, 0.2126 * air.r + 0.7152 * air.g + 0.0722 * air.b) * 1.6);
    const C = (hex) => new THREE.Color(hex);
    const foam = C(0xfdfbf4).lerp(air, 0.18).multiplyScalar(0.42 + 0.58 * day);
    const sea = water.clone().lerp(C(0x1c6ca4), 0.4).multiplyScalar(0.55 + 0.45 * day);
    const shade = foam.clone().lerp(sea, 0.45);
    const ink = C(0x16243c);
    this.wet = Infinity;
    this.in = false;
    this.drain = Infinity;
    this.group = new THREE.Group();
    this.group.name = 'splash';
    this.group.visible = false;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      uniforms: {
        uT: { value: 0 }, uS: { value: 1 }, uSeed: { value: 0 }, uAlpha: { value: alpha }, uGo: { value: new THREE.Vector2() },
        uFoam: { value: foam }, uShade: { value: shade }, uWater: { value: sea }, uInk: { value: ink },
      },
    });
    /* A quad that skips throws up one each time it touches: as many as this at
     * once, and then the oldest over again. */
    const shape = geometryOf(low);
    this.each = [];
    for (let i = 0; i < ONCE; i += 1) {
      const material = i ? this.material.clone() : this.material;
      const mesh = new THREE.Mesh(shape, material);
      mesh.name = 'splash';
      mesh.frustumCulled = false;
      mesh.userData.noOutline = true;
      mesh.visible = false;
      this.group.add(mesh);
      this.each.push({ mesh, U: material.uniforms, age: Infinity });
    }

    /* Light through water is what is left when it has had the red out of it: so
     * under any sky it is a colour, and never a grey. */
    const k = 0.26 + 0.74 * day;
    const lit = sea.clone().lerp(C(0x8fe6e8).multiplyScalar(k), 0.6);
    const mid = sea.clone().lerp(C(0x1f86b8).multiplyScalar(k), 0.55).multiplyScalar(0.8);
    this.lens = new THREE.ShaderMaterial({
      vertexShader: LENS_VERT,
      fragmentShader: LENS_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uT: { value: 0 }, uH: { value: 1 }, uDrain: { value: 0 }, uHit: { value: 0 }, uTan: { value: new THREE.Vector2(1, 1) }, uTurn: { value: new THREE.Matrix3() },
        uLight: { value: lit }, uMid: { value: mid }, uDeep: { value: sea.clone().multiplyScalar(0.2).lerp(ink, 0.35) }, uFoam: { value: foam }, uInk: { value: ink },
      },
    });
    if (self) {
      this.lens.defines = { SELF: '' };
      this.self = {
        uArm: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uCord: { value: new THREE.Vector4() }, uDeck: { value: new THREE.Vector4() },
        uFat: { value: new THREE.Vector4() }, uGrip: { value: 0 },
        uSkin: { value: C(0xf0b98c) }, uSleeve: { value: C(0xe04a30) }, uBoard: { value: C(0xffc53d) }, uTrim: { value: C(0xe8432e) },
      };
      Object.assign(this.lens.uniforms, this.self);
      this.kit = null;
      this.light = 0.5 + 0.5 * day;
      this.ends = [new THREE.Vector4(), new THREE.Vector4()];
    }
    const sheet = new THREE.BufferGeometry();
    sheet.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.over = new THREE.Scene();
    this.over.matrixWorldAutoUpdate = false;
    const face = new THREE.Mesh(sheet, this.lens);
    face.frustumCulled = false;
    this.over.add(face);
    this.eye = new THREE.Camera();
  }

  /* The lens's program, for the canvas; the splash's is asked for with the
   * world's (warmPrograms in ./warm.js), once its group is in the scene. */
  warm(renderer) {
    const was = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(null);
      renderer.compile(this.over, this.eye);
    } catch (e) {
      console.warn('splash: the lens will be made when it is wanted', e);
    } finally {
      renderer.setRenderTarget(was);
    }
  }

  /* Somebody goes in at x, z, `level` high, on a surface facing `n`, on their
   * way at (vx, vz), `size` metres of it. */
  hit(x, level, z, vx, vz, size, n = null) {
    const E = this.each.reduce((a, b) => (b.age > a.age ? b : a));
    const { mesh, U } = E;
    mesh.position.set(x, level, z);
    mesh.quaternion.identity();
    if (n) {
      mesh.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, n);
    }
    U.uS.value = size;
    U.uSeed.value = (Math.abs(x * 3.7 + z * 1.3) % 17) + 1;
    const l = Math.hypot(vx, vz);
    const k = l > 0 ? Math.min(1.1, l * 0.06) * size * 0.5 / l : 0;
    U.uGo.value.set(vx * k, vz * k);
    U.uT.value = 0;
    E.age = 0;
    mesh.visible = true;
    this.group.visible = true;
    this.lens.uniforms.uHit.value = Math.min(1, size / 3);
    this.lens.uniforms.uT.value = 0;
    this.wet = 0;
    this.drain = Infinity;
  }

  /* On by dt s. `level` is how high the water is there now, on a sea that
   * moves. */
  step(dt, level = null) {
    if (this.drain < DRAIN_S) {
      this.drain += dt;
    }
    if (this.in) {
      this.wet += dt;
      this.lens.uniforms.uT.value = this.wet;
    }
    if (!this.group.visible) {
      return;
    }
    let some = false;
    for (const E of this.each) {
      if (E.age < SPLASH_S) {
        E.age += dt;
        E.U.uT.value = E.age;
        E.mesh.visible = E.age < SPLASH_S;
        some = some || E.mesh.visible;
        if (level !== null) {
          E.mesh.position.y = level;
        }
      }
    }
    if (!this.in) {
      this.wet += dt;
      this.lens.uniforms.uT.value = this.wet;
    }
    this.group.visible = some;
  }

  /* Is there anything of it on the lens yet, now that the quad is out? */
  get running() {
    return this.drain < DRAIN_S;
  }

  /* Seen by whatever asks for programs, before there is one. */
  show(on) {
    this.group.visible = on;
    this.each[0].mesh.visible = on;
  }

  /* A lens goes in that is nobody's quad: the splash is somebody else's, and
   * `white` is how much air went down with it, 1 being a quad's. */
  under(white) {
    this.in = true;
    this.wet = 0;
    this.drain = Infinity;
    this.lens.uniforms.uT.value = 0;
    this.lens.uniforms.uHit.value = white;
  }

  /* The quad is put back: what is on its lens runs off it. */
  dry() {
    this.in = false;
    this.drain = 0;
  }

  /* All of it away, at once. */
  clear() {
    for (const E of this.each) {
      E.age = Infinity;
      E.mesh.visible = false;
    }
    this.in = false;
    this.drain = Infinity;
    this.group.visible = false;
  }

  /*
   * Over the finished picture: `level` is the water's height for a lens that is
   * in it, and null for one that has been put back. True when it drew.
   */
  drawLens(renderer, camera, level, seen = null) {
    const U = this.lens.uniforms;
    if (level === null) {
      if (!(this.drain < DRAIN_S)) {
        return false;
      }
      U.uDrain.value = Math.max(0.001, this.drain / DRAIN_S);
    } else {
      U.uDrain.value = 0;
      U.uH.value = camera.position.y - level;
      if (U.uH.value > 0.4) {
        return false;
      }
    }
    const t = Math.tan((camera.fov * Math.PI) / 360);
    U.uTan.value.set(t * camera.aspect, t);
    U.uTurn.value.setFromMatrix4(camera.matrixWorld);
    if (this.self) {
      this.look(camera, t, seen);
    }
    const was = renderer.getRenderTarget();
    const { autoClear } = renderer;
    renderer.setRenderTarget(null);
    renderer.autoClear = false;
    renderer.render(this.over, this.eye);
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(was);
    return true;
  }

  /*
   * Where their arms and the board over them are in the picture (`lensSees` in
   * ../game/surf.js); `t` is the tangent of half the lens. The board and its
   * leash are where they are. The arms are what anybody does down there: they
   * come up into it, one and then the other, and pull at the water toward it.
   */
  look(camera, t, seen) {
    const S = this.self;
    const fat = S.uFat.value.set(0, 0, 0, 0);
    if (!seen) {
      S.uArm.value[0].set(-2, -4, -1, -3);
      S.uArm.value[1].set(2, -4, 1, -3);
      return;
    }
    if (this.kit !== seen.kit && seen.kit) {
      this.kit = seen.kit;
      const { skin, suit, board, stripe } = seen.kit;
      [[S.uSkin, skin], [S.uSleeve, suit], [S.uBoard, board], [S.uTrim, stripe]].forEach(([u, hex]) => u.value.setHex(hex).multiplyScalar(this.light));
    }
    let bx = 0;
    let by = 0.2;
    if (seen.tied) {
      if (this.line(S.uCord.value, camera, t, seen.at, 0)) {
        fat.x = Math.max(0.006, 0.02 * this.ends[0].w);
        fat.y = Math.max(0.006, 0.02 * this.ends[1].w);
      }
      if (this.line(S.uDeck.value, camera, t, seen.at, 3)) {
        fat.z = 0.25 * this.ends[0].w;
        fat.w = 0.25 * this.ends[1].w;
        bx = Math.max(-0.7, Math.min(0.7, (S.uDeck.value.x + S.uDeck.value.z) / 2));
        by = Math.max(-0.3, Math.min(0.7, (S.uDeck.value.y + S.uDeck.value.w) / 2));
      }
    }
    const { s } = seen;
    for (let i = 0; i < 2; i += 1) {
      const side = i ? 1 : -1;
      /* up into the picture, and then a stroke and a half a second */
      const come = Math.max(0, Math.min(1, (s - 0.12 - 0.16 * i) / 0.35));
      const up = come * come * (3 - 2 * come);
      const beat = Math.sin(s * 7.5 + i * Math.PI);
      const wx = side * (0.42 + 0.1 * beat) + bx * 0.45;
      const wy = -1.6 + up * (1.28 + 0.24 * beat + by * 0.3);
      S.uArm.value[i].set(side * (0.95 + 0.06 * beat) + bx * 0.2, wy - 0.95, wx, wy);
    }
    S.uGrip.value = 0.35 + 0.35 * Math.sin(s * 7.5 + 1.2);
  }

  /* From one place to the next in `at`, on the picture; false if it is all
   * behind the lens, and cut off where it goes there. */
  line(out, camera, t, at, from) {
    const [A, B] = this.ends;
    A.set(at[from], at[from + 1], at[from + 2], 1).applyMatrix4(camera.matrixWorldInverse);
    B.set(at[from + 3], at[from + 4], at[from + 5], 1).applyMatrix4(camera.matrixWorldInverse);
    if (A.z > -NEAR && B.z > -NEAR) {
      return false;
    }
    if (A.z > -NEAR) {
      A.lerp(B, (-NEAR - A.z) / (B.z - A.z));
    } else if (B.z > -NEAR) {
      B.lerp(A, (-NEAR - B.z) / (A.z - B.z));
    }
    A.w = 1 / (-A.z * t);
    B.w = 1 / (-B.z * t);
    out.set(A.x * A.w, A.y * A.w, B.x * B.w, B.y * B.w);
    return true;
  }

  dispose() {
    this.group.removeFromParent();
    this.each[0].mesh.geometry.dispose();
    for (const E of this.each) {
      E.mesh.material.dispose();
    }
    this.over.children[0].geometry.dispose();
    this.lens.dispose();
  }
}
