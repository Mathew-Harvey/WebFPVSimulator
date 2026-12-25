/*
 * fx.js: what a car leaves behind it: tyre smoke, sparks off a wall, flame
 * out of the pipe, and the black lines on the road.
 *
 * THREE DRAWS FOR ALL OF IT, whatever is burning. The smoke, the sparks and
 * the flame are one batch of quads, and a quad is written once, when it is
 * born: where it goes, how it grows, turns, thins and ends is worked out by
 * the vertex shader from its birth and the clock. So a cloud of three
 * hundred puffs costs the main thread the half dozen that were born this
 * frame. It is drawn twice (YOU SEE THROUGH IT, ONCE, below). The black lines
 * are a batch of their own, a strip a tyre, written the same way.
 *
 * THE SMOKE IS DRAWN, as a comic draws it: one body of it, rolling out behind
 * the car and hanging there, with a lit crest, a shaded belly and a drawn edge
 * to every roll of it. And it is seen through: a cloud where the tyre makes
 * it, a haze when it has spread, and less of it the nearer the lens it is.
 * The light side takes the colour of the map's sun and the shaded one of its
 * sky. A puff the lens is about to go through is gone before it gets there:
 * driving the chase car is hard enough.
 *
 * ONE BODY, OUT OF PUFFS. A puff with a pen line round it beside another with
 * one is popcorn, however many there are, so a puff's edge is a shade of the
 * smoke itself, crisp at the tyre and wide and soft with age. And what is lit
 * is by how high in the cloud a place is, more than by where it is on its own
 * puff. It is the same on every preset; Low asks for fewer (`most`).
 *
 * IT IS NEVER DRAWN OVER THE CAR THAT IS DRIVEN. A chase lens is in the car's
 * own smoke, so whatever is between the two keeps under the line from the lens
 * to the car's sill: it runs back from the tyres along the lines they drew,
 * low at the car and opening toward the lens, and beside the car it stands as
 * high as it likes. The car and the bend ahead of it are clear.
 *
 *   new CarFx({ light, shade, ink, most, skids, ribs, rib, shades })
 *     group               add to the scene
 *     smoke(x, y, z, vx, vz, much, tint)      a puff off a tyre
 *     sparks(x, y, z, vx, vz, n)              off a wall
 *     flame(x, y, z, vx, vz, size)            out of the pipe
 *     mark(key, x, y, z, rx, rz, wide, dark)  a tyre's line goes on to here
 *     lift(key)                               and stops
 *     from(slot, pose, body, dt, base)        all of the above, from a pose; slot 0 is
 *                                             the driver's own car
 *     clearOf(x, y, z, hx, hz, eye, roll, pitch)  said before each frame by a lens behind a car
 *                                             somebody drives: where that car is, which way
 *                                             it points, and the lens, [x, y, z]
 *     leans(hx, hz, roll, pitch)              and by one that only looks at a car on a bank
 *     frame(now)                              ms, the clock it is drawn at
 *     clear()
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
import { P } from './drawncar.js';

const VERT = /* glsl */ `
  attribute vec4 aBorn;   /* where, and when, s */
  attribute vec4 aGo;     /* its velocity, and how long it lives, s */
  attribute vec4 aLook;   /* half size at birth, how many times it grows, turn, kind: -1 another car's smoke, 0 this one's, 1 a spark, 2 a flame */
  attribute vec3 aTint;
  uniform float uNow;
  uniform float uSee;     /* how far the driver's own car is from their lens, m, or 0 */
  uniform vec3 uCar;      /* and where its middle is */
  uniform float uLean;
  uniform vec4 uWay;      /* the way the car points, and how the road under it leans, its rise for a metre along x and along z */
  uniform vec3 uFill;
  uniform vec3 uShade;
  uniform float uVeil;    /* how much of the picture the smoke round the lens takes */
  uniform float uPace;    /* 0 at a crawl, 1 at the speed of a bend: only a car that goes somewhere leaves a trail */
  uniform float uPall;    /* how long and how hard the driver has been sliding, 0 to 1: how far their own smoke has closed in */
  uniform vec3 uSun;      /* where the sun is, from here */
  uniform vec2 uWind;     /* m/s: what an old puff goes away on */
  varying vec2 vUv;
  varying float vCut;
  varying float vAlpha;
  varying float vKind;
  varying float vHigh;    /* how high in the cloud, 0 at the road */
  varying float vFoot;    /* and that by the puff's own size: it thins where it meets the road */
  varying vec3 vFill;
  varying vec3 vDark;
  varying float vOwn;     /* 1 the driver's own, lit by its own height and not the cloud's: it is kept low */
  varying float vHaze;    /* 0 a cloud, drawn; 1 a haze, whose light and shade run together */
  varying float vSoft;    /* how wide its edge is, of the sheet's own depth */
  varying float vPen;     /* how much of a line that edge is */
  varying float vGlow;    /* and how much of the sun comes through it, on the sun's side */
  /* the core below is this again, and has to lie where this does to the bit */
  invariant gl_Position;
  #include <fog_pars_vertex>
  void main() {
    float age = uNow - aBorn.w;
    float u = age / aGo.w;
    vec2 corner = position.xy;
    vKind = aLook.w;
    vHigh = 0.0;
    vFoot = 1.0;
    vOwn = 0.0;
    vPen = 0.0;
    vGlow = 0.0;
    #ifdef CORE
    /* what is nearly gone holds nothing back from being seen behind it */
    if ( aLook.w > 0.5 || u > ( uSee > 0.0 && aLook.w > -0.5 ? 0.76 : THIN ) ) u = 1.0;
    #endif
    if ( aLook.w > 2.5 ) {
      /* the cloud the lens itself is in: all of the picture, as thick as it is
       * there (inside(), below). Eight corners hold all four of the screen's */
      corner *= 1.45;
      #ifdef CORE
      gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
      #else
      /* and it stands a stride off, so whoever sits in a car has it against
       * the windscreen and not between their hands and the wheel */
      vec4 off = projectionMatrix * vec4( 0.0, 0.0, uSee > 0.0 ? -0.2 : -1.75, 1.0 );
      gl_Position = uVeil < 0.02 ? vec4( 0.0, 0.0, 2.0, 1.0 ) : vec4( corner, off.z / off.w, 1.0 );
      #endif
      vUv = vec2( corner.x * 2.6 + 0.8 * uNow, corner.y * 2.2 - 0.6 * uNow );
      vAlpha = uVeil;
      vHigh = corner.y;
      /* where across it is, and whether there is a car of their own in it */
      vGlow = corner.x;
      vPen = uSee > 0.0 ? 1.0 : 0.0;
      vHaze = 1.0;
      vSoft = 0.0;
      vCut = 0.0;
      vFill = uFill;
      vDark = mix( uShade, uFill, 0.25 );
      return;
    }
    /* thick enough to lose a car in, and what is behind it only just seen (the
     * owner, 2026-12-24): thinner as it spreads, and then it goes. What is let
     * through is mostly road, which is dark, so the smoke is a little lighter
     * than it is to be seen */
    float thick = mix( 0.92, 0.66, smoothstep( 0.1, 0.75, u ) ) * ( 1.0 - smoothstep( 0.78, 1.0, u ) );
    vHaze = 0.6 * smoothstep( 0.05, 0.7, u );
    float lift = mix( 1.04, 1.16, vHaze );
    vSoft = mix( 0.07, 0.2, vHaze );
    if ( u < 0.0 || u >= 1.0 ) {
      gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
      return;
    }
    float open = 1.0 - ( 1.0 - u ) * ( 1.0 - u );
    float tear = 0.0;
    float close = 0.0;
    float over = 0.0;
    vec3 at = aBorn.xyz;
    vec4 mvPosition;
    vUv = corner * 0.5 + 0.5;
    if ( aLook.w > 0.5 && aLook.w < 1.5 ) {
      /* a spark: a bright line along the way it flies, falling */
      vec3 go = aGo.xyz + vec3( 0.0, -9.8, 0.0 ) * age;
      if ( aLook.y > 0.5 ) {
        /* or a rocket's star, which is stopped by the air and then comes down */
        float slows = exp( -1.7 * age );
        at += aGo.xyz * ( 1.0 - slows ) / 1.7 + vec3( 0.0, -1.5, 0.0 ) * age * age;
        go = aGo.xyz * slows + vec3( 0.0, -3.0, 0.0 ) * age;
      } else {
        at += aGo.xyz * age + vec3( 0.0, -4.9, 0.0 ) * age * age;
        at.y = max( at.y, aBorn.y - 0.32 );
      }
      vec3 v = ( modelViewMatrix * vec4( go, 0.0 ) ).xyz;
      mvPosition = modelViewMatrix * vec4( at, 1.0 );
      vec2 d = normalize( v.xy + vec2( 1e-4 ) );
      if ( aLook.z > 0.5 ) {
        /* or a petal, which turns over and over as it goes */
        vec2 tip = vec2( cos( age * 3.0 + aLook.z ), sin( age * 3.0 + aLook.z ) );
        mvPosition.xy += ( tip * corner.x * 1.7 + vec2( -tip.y, tip.x ) * corner.y * cos( age * 9.0 + aLook.z * 5.0 ) ) * aLook.x * min( 1.0, 4.0 - 4.0 * u ) * smoothstep( 1.8, 4.5, -mvPosition.z );
      } else {
        mvPosition.xy += d * corner.x * ( aLook.x * 6.0 ) * ( 1.0 - u ) + vec2( -d.y, d.x ) * corner.y * aLook.x;
      }
      vCut = 0.0;
      vAlpha = 1.0;
    } else {
      /* it leaves with its share of the car's speed and slows to a stop */
      /* a flame hangs on the pipe: let go of like the smoke, it was a yellow
       * ball on the road a metre behind the car at speed */
      float carried = aGo.w * ( u - ( aLook.w > 1.5 ? 0.12 : 0.5 ) * u * u );
      /* it opens, and goes by letting more and more through; a flame by
       * getting small */
      float r = aLook.x * ( 1.0 + aLook.y * open ) * ( 1.0 - ( aLook.w > 0.5 ? 1.0 : 0.0 ) * smoothstep( 0.5, 1.0, u ) );
      at += vec3( aGo.x, 0.0, aGo.z ) * carried;
      vec2 flat2 = vec2( 1.0 );
      /* one in three never gets up: it is the skirt of the cloud, wide and low */
      if ( aLook.w < -0.5 && aGo.y < 0.15 ) flat2 = mix( vec2( 1.0 ), vec2( 1.35, 0.6 ), smoothstep( 0.0, 0.3, u ) );
      float high = aGo.y * open + r * flat2.y * ( aLook.w > 1.5 ? 0.62 : 0.84 );
      if ( aLook.w < 0.5 ) at.xz += uWind * age * u;
      /* and along the road, up it or down it, where nobody is driven: gone off
       * level it hung in the air, with a line round what should be its foot */
      float lies = uLean > 0.5 && aLook.w < 0.5 ? dot( uWay.zw, at.xz - aBorn.xz ) : 0.0;
      at.y += lies;
      mvPosition = modelViewMatrix * vec4( at.x, at.y + high, at.z, 1.0 );
      /* what the road rises for a metre to the lens's right */
      float bank = uWay.z * modelViewMatrix[ 0 ].x + uWay.w * modelViewMatrix[ 2 ].x;
      if ( uSee > 0.0 && aLook.w < 0.5 ) {
        vec3 own = ( modelViewMatrix * vec4( uCar, 1.0 ) ).xyz;
        vec3 up = ( modelViewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
        vec3 nose = ( modelViewMatrix * vec4( uWay.x, 0.0, uWay.y, 0.0 ) ).xyz * 2.3;
        vec3 door = ( modelViewMatrix * vec4( -uWay.y, 0.0, uWay.x, 0.0 ) ).xyz * 1.0;
        float far = -mvPosition.z;
        float see = max( 1.0, -own.z );
        /* the wedge from the lens that the car's four corners fill */
        vec2 A = own.xz + nose.xz + door.xz;
        vec2 B = own.xz + nose.xz - door.xz;
        vec2 C = own.xz - nose.xz + door.xz;
        vec2 D = own.xz - nose.xz - door.xz;
        vec4 deep = max( vec4( 0.6 ), -vec4( A.y, B.y, C.y, D.y ) );
        vec4 k = vec4( A.x, B.x, C.x, D.x ) / deep;
        float lo = min( min( k.x, k.y ), min( k.z, k.w ) ) * far;
        float hi = max( max( k.x, k.y ), max( k.z, k.w ) ) * far;
        if ( aLook.w < -0.5 ) {
          /* another car's smoke comes back over the bend and the car that is
           * being chased: small there, and out of the middle for longer */
          r *= mix( 1.0, 0.62, smoothstep( 0.0, 0.2, u ) );
          lo -= r * 0.94;
          hi += r * 0.94;
          float clear = mvPosition.x < 0.5 * ( lo + hi ) ? min( mvPosition.x, lo ) : max( mvPosition.x, hi );
          mvPosition.x = mix( mvPosition.x, clear, 1.0 - smoothstep( see + 4.5, see + 9.0, far ) );
        } else {
          /* the driver's own lies where the tyres left it, between the car and
           * the lens, and is not put aside: a slide's smoke all put aside is a
           * heap beside the car. It keeps low instead. Its top is under the
           * line from the lens to the car's sill, which is a hand's breadth at
           * the tyre and up to the waist near the lens, so it runs back from
           * the tyres and opens; and beside the car it is as high as it likes */
          vec4 sill = ( vec4( own.y - up.y * 0.16 ) + vec4( nose.y + door.y, nose.y - door.y, -nose.y + door.y, -nose.y - door.y ) ) / deep;
          float foot = min( min( sill.x, sill.y ), min( sill.z, sill.w ) ) * far;
          /* a tyre's smoke rolls OUT as it comes back: two of them on the line
           * to the lens are two balls on a string, and a slide's is a plume as
           * wide as the road */
          float back = see - far;
          /* and in a long one some go out to the edge of the road and some
           * hardly at all, or there is a lane swept clean behind the car */
          float wide = 1.0 + uPall * ( 1.4 - 2.5 * fract( aLook.z * 9.7 ) );
          float put = mvPosition.x;
          mvPosition.x += clamp( ( mvPosition.x - 0.5 * ( lo + hi ) ) / 0.7, -1.0, 1.0 ) * PLUME * wide * smoothstep( 0.9, 3.4 - 1.2 * uPall, back );
          /* and out there a banked road is higher, or lower, than under the
           * wheel it came from: put out level, it was sliced off by the road
           * along a straight line */
          vec3 road = mvPosition.xyz - up * ( high - bank * ( mvPosition.x - put ) );
          float room = max( 0.0, foot - road.y );
          float past = max( lo - road.x, road.x - hi );
          float free = smoothstep( see + 1.1, see + 2.4, far );
          /* a wisp at the tyre itself, or it begins in the middle of the road */
          float most = max( room * 0.54 + 0.24, past * 1.06 + 0.14 );
          /* AND A LONG ONE CLOSES IN. ("i should still be able to get lost in
           * the smoke of drifting", the owner, 2026-12-24.) Held under the sill
           * for the whole of a bend it was two white heaps beside the car. So
           * the longer a slide goes on the higher the banks of it stand, over
           * the roof and the horizon to either side, and what lies between the
           * car and the lens comes up its tail; and through that the car is
           * seen, because it is thinnest there */
          float aside = smoothstep( -0.5, 1.1, past );
          most += uPall * mix( 0.42, 1.7, aside );
          float full = r;
          r = mix( min( r, max( 0.0, most ) ), r, free );
          float beside = max( free, smoothstep( 0.55, 1.0, past / max( 0.05, r * 0.94 ) ) );
          /* what it may not have in height it has in width, a low bank of it;
           * but not where it stands high beside the car, or it leans over it */
          flat2.x *= 1.0 + 1.1 * ( 1.0 - r / max( full, 0.02 ) ) * ( 1.0 - beside );
          high = min( high, mix( max( 0.04, room - r + 0.12 ) + uPall * 0.5, high, beside ) );
          over = uPall * ( 1.0 - aside );
          mvPosition.xyz = road + up * high;
        }
      }
      at.y += high;
      /* and small on its way to the lens, or the driver's camera is in it; and
       * from further off for whoever films from behind the car: a puff three
       * metres from the lens was one flat shape over all of the picture */
      /* and thinnest where it is all that the lens is looking through */
      float near = -mvPosition.z;
      if ( uSee > 0.0 && aLook.w > -0.5 ) {
        /* The driver's own is looked at along its length. Every puff of it is
         * drawn like any other, lit and with its rim, and as much of the road
         * is seen through one as through the next: it thins toward the lens by
         * there being fewer of them. Thinned by letting more through, the
         * near ones were a flat grey with no drawing in it. */
        thick = ( 0.62 + 0.14 * uPall - 0.3 * over ) * ( 1.0 - smoothstep( 0.72, 1.0, u ) );
        lift = 1.17;
        vSoft = 0.07;
        vHaze = 0.2;
        /* and the last of them are gone before the lens: the nearest are the
         * largest by far, and are paid for at every pixel */
        /* (the camera stands closer to a car at rest than that, and the two ends
         * of this must not pass each other, or all that should be gone is there) */
        float gone = min( GONE, uSee - 2.6 );
        float few = smoothstep( gone, max( gone + 0.5, uSee - 2.4 ), near );
        float mine = 0.4 * fract( aLook.z * 5.13 );
        /* and what is left of the last of them is eaten away from its edges,
         * so the cloud ends in rags behind the car and not in a round ball */
        float left = smoothstep( mine, mine + 0.3, few );
        r *= left > 0.45 ? 1.0 : 0.0;
        tear = 0.8 * ( 1.0 - left );
        if ( thick < 0.05 ) r = 0.0;
        vOwn = 1.0;
      } else {
        /* and the car that is being chased is seen through its own */
        thick *= mix( 0.7, uSee > 0.0 ? 0.82 : 1.0, smoothstep( 1.4, 8.0, near ) );
        /* what is driven into has rolls in it and no outline: with a line
         * round it and nothing inside, it was paper cut out and held up */
        if ( uSee > 0.0 ) {
          close = 1.0 - smoothstep( 3.0, 10.0, near );
          vSoft = mix( vSoft, 0.4, close );
          vHaze = mix( vHaze, 0.45, close );
        }
      }
      /* A WISP IS A WISP. What a tyre leaves that only half lets go was a small
       * cloud as white and as whole as a big one, and a row of those is cotton
       * balls on a road. How much a puff opens says how much it is of. */
      if ( aLook.w < 0.5 ) {
        float real = smoothstep( 0.9, 2.5, aLook.y );
        thick *= 0.5 + 0.5 * real;
        tear += 0.16 * ( 1.0 - real );
        vSoft += 0.12 * ( 1.0 - real );
      }
      float shy = smoothstep( 0.5, uSee > 0.0 ? 1.7 : CLEAR, -mvPosition.z - r );
      /* and gone before it is a little ball on its own in front of a car */
      r *= shy * ( uSee > 0.0 ? 1.0 : smoothstep( 0.3, 0.7, shy ) );
      float a = aLook.z * ( 0.6 + 0.6 * u );
      float c = cos( a );
      float s = sin( a );
      vec2 out2 = vec2( c * corner.x - s * corner.y, s * corner.x + c * corner.y ) * flat2;
      if ( aLook.w < 0.5 ) {
        /* drawn out along the way it was thrown, more as it ages */
        vec2 way = ( modelViewMatrix * vec4( aGo.x, 0.0, aGo.z, 0.0 ) ).xy;
        float fast = length( way );
        way /= max( fast, 0.01 );
        out2 += way * dot( out2, way ) * 0.5 * smoothstep( 0.0, 0.6, u ) * min( 1.0, fast * 0.3 );
        /* A SHORT SLIDE IS A TRAIL. The driver's own run from the tyres to the
         * lens a metre apart, and before there are enough of them to close in
         * that was a row of balls: each is drawn out along that line by as
         * much as lies between it and the next. Off the line and in a slow
         * turn there is no line: the smoke stands where it was made, and drawn
         * out it was a smear over the car and half of the screen */
        if ( vOwn > 0.5 ) {
          float off = max( 0.01, length( mvPosition.xy ) );
          vec2 run = mvPosition.xy / off;
          float drawn = uPace * ( 1.0 - 0.4 * uPall ) * min( 1.0, 0.8 * off / ( max( 0.8, near - 1.2 ) * max( 0.12, r ) ) );
          /* longer, and as much narrower: it is no more of the screen */
          out2 = out2 * ( 1.0 - 0.36 * drawn ) + run * dot( out2, run ) * drawn;
          /* and the tail of a long one is pulled out by the car that made it:
           * among the lumps some long rags, back along the road and never up
           * over the car, or the end of it was a row of round balls */
          float rag = uPace * uPall * smoothstep( 0.8, 2.6, uSee - near ) * smoothstep( 0.3, 0.7, fract( aLook.z * 11.31 ) );
          out2 = out2 * ( 1.0 - 0.5 * rag ) + run * max( 0.0, dot( out2, run ) ) * 1.9 * rag;
          tear += 0.22 * rag;
        }
        /* a heap is one thing with one line round it: the pen is for what is
         * a top, more the higher in the cloud it is, and what is under or
         * inside runs into what is behind it */
        vec3 sun = ( viewMatrix * vec4( uSun, 0.0 ) ).xyz;
        /* a small one has none: a line of those is a string of beads */
        vPen = out2.y * smoothstep( 0.2, 0.5, r ) * ( 1.0 - close );
        /* and the driver's own, close to and low, has half the light round it */
        vGlow = dot( out2, normalize( sun.xy + vec2( 1e-3 ) ) ) * smoothstep( -0.3, 0.75, -sun.z ) * ( vOwn > 0.5 ? 0.55 : 1.0 );
      }
      vHigh = vOwn > 0.5 ? 0.18 + 0.5 * out2.y : ( at.y - aBorn.y + out2.y * r ) / 2.6;
      /* nought where a level road is. The colour is gone by there, and the
       * depth goes on a little under it: a road that falls away is met all
       * the same, and the pen has no step to draw a line along */
      vFoot = at.y - lies - aBorn.y + 0.05 + out2.y * r;
      /* on a bank too, or its low side is met in the air and ringed: the
       * driver's own, and all of it where nobody is driven (leans(), below) */
      if ( vOwn > 0.5 || uLean > 0.5 ) vFoot -= bank * out2.x * r;
      #ifndef CORE
      vFoot /= max( 0.05, r * 0.4 );
      #else
      if ( uLean > 0.5 ) vFoot /= max( 0.05, r * 0.4 );
      /* a wisp has nothing behind it to hide, and the pen ringed it */
      if ( aLook.w < 0.5 && thick < FAINT ) r = 0.0;
      #endif
      mvPosition.xy += out2 * r;
      /* and it is torn, not only faded, as it goes: eaten from its edges in */
      vCut = aLook.w > 0.5 ? 0.1 : 0.06 + ( vOwn > 0.5 ? 0.3 : 0.46 - 0.3 * close ) * smoothstep( 0.3, 1.0, u ) + tear;
      vAlpha = r > 0.03 ? ( aLook.w > 0.5 ? 1.0 : thick ) : 0.0;
      /* one of the four clouds, by its turn */
      float pick = floor( fract( aLook.z * 7.31 ) * 4.0 );
      vUv = ( vUv * 0.94 + 0.03 + vec2( mod( pick, 2.0 ), floor( pick * 0.5 ) ) ) * 0.5;
    }
    /* no two of a heap quite as white as each other, so it is a heap */
    vFill = aLook.w > 0.5 ? aTint : uFill * aTint * lift * ( 1.0 - 0.09 * fract( aLook.z * 3.7 ) );
    vDark = aLook.w > 0.5 ? aTint * vec3( 1.0, 0.45, 0.2 ) : mix( uShade, uFill, 0.7 * vHaze ) * aTint * max( 1.0, lift * 0.8 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uInk;
  varying vec2 vUv;
  varying float vCut;
  varying float vAlpha;
  varying float vKind;
  varying float vHigh;
  varying float vFoot;
  varying vec3 vFill;
  varying vec3 vDark;
  varying float vSoft;
  varying float vHaze;
  varying float vPen;
  varying float vGlow;
  uniform vec3 uGlow;
  uniform float uLean;    /* 1 looked at from beside, close by and standing still: leans(), below */
  #include <fog_pars_fragment>
  void main() {
    vec3 col = vFill;
    float a = vAlpha;
    if ( vKind > 2.5 ) {
      /* big soft rolls of it going by: the sheet's clouds this large are stairs */
      float roll = sin( vUv.x + 1.4 * sin( vUv.y ) ) * sin( vUv.y + 0.7 * sin( vUv.x * 1.7 ) );
      col = mix( vDark, vFill, smoothstep( 0.1, 0.9, 0.52 + 0.2 * vHigh + 0.24 * roll ) );
      /* and thick here and thin there. As thick all over it was a sheet of grey
       * paper on the whole picture, and what most of all went flat in it was the
       * driver's own car: that stands in the clear, and the edges close in */
      vec2 q = vec2( vGlow * 1.25, vHigh * 1.5 + 0.42 );
      float near = vPen * max( 0.0, 1.0 - 0.8 * dot( q, q ) );
      a *= 1.06 + 0.62 * smoothstep( -0.55, 0.75, roll ) - 0.38 - 0.62 * near;
    } else if ( vKind > 0.5 && vKind < 1.5 ) {
      vec2 q = vUv * 2.0 - 1.0;
      if ( abs( q.y ) > 1.0 - abs( q.x ) ) discard;
    } else {
      /* how deep in the cloud, how lit, and the pen */
      vec3 m = texture2D( uMap, vUv ).rgb;
      if ( m.r < vCut || a < 0.01 ) discard;
      #ifdef CORE
      /* nor does its foot, well under the road: the pen drew the edge of what
       * could no longer be seen, a thin loop under every cloud */
      if ( m.r < vCut + vSoft || vFoot < mix( -0.05, 0.75, uLean ) ) discard;
      gl_FragColor = vec4( 0.0 );
      return;
      #else
      if ( vKind < 0.5 ) a *= smoothstep( vCut, vCut + vSoft, m.r ) * smoothstep( 0.0, 1.0, vFoot );
      #endif
      /* the crest of the cloud is lit and its belly is not, with the lumps of
       * this puff in the line between them; a flame is its own light */
      float lit = vKind < 0.5 ? mix( m.g, 0.62, 0.6 * vHaze ) * 0.4 + 0.16 + 0.62 * clamp( vHigh, 0.0, 0.8 ) + 0.1 * vGlow : m.g;
      col = mix( vDark, vFill, vKind < 0.5 ? smoothstep( 0.42 - 0.2 * vHaze, 0.5 + 0.2 * vHaze, lit ) : smoothstep( 0.43, 0.49, lit ) );
      if ( vKind < 0.5 ) {
        /* and a half tone between the two: the clouds of a burnout stand high,
         * where all of a puff is lit, and were rings drawn on nothing */
        col = mix( col, vDark, 0.26 * ( 1.0 - smoothstep( 0.6 - 0.08 * vHaze, 0.66 + 0.12 * vHaze, lit ) ) );
        float edge = 1.0 - smoothstep( vCut + vSoft * 0.35, vCut + vSoft * 1.25 + 0.05, m.r );
        float pen = edge * smoothstep( 0.0, 0.55, vPen ) * ( 0.35 + 0.65 * smoothstep( 0.35, 0.75, vHigh ) ) * ( 1.0 - 0.6 * vHaze );
        col = mix( col, mix( vDark, uInk, 0.6 ), pen );
        /* and every roll of it is round, in the light too: the nearest are as
         * wide as the car, and had nothing drawn in them */
        col = mix( col, vDark, ( 1.0 - 0.7 * vHaze ) * ( 0.55 * ( 1.0 - smoothstep( 0.3, 0.7, m.g ) ) + 0.1 * m.b ) );
        /* and where the sun stands behind it, its edge is alight */
        float thin = 1.0 - smoothstep( vCut, vCut + vSoft + 0.3, m.r );
        col = mix( col, uGlow, 0.85 * thin * smoothstep( 0.15, 0.8, vGlow ) );
      }
    }
    gl_FragColor = vec4( col, a );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/*
 * Four clouds on one sheet, as a hand would draw them: round lumps, each lit
 * from the upper left with its own crescent of shade, and a pen line where
 * one stands in front of another. Red is how deep in the cloud a point is,
 * which is what it is eaten away by, green how lit, blue the pen.
 */
function cloud() {
  const n = 256;
  const all = n * 2;
  const d = new Uint8Array(all * all * 4);
  const top = new Float32Array(n * n);
  const next = new Float32Array(n * n);
  const lit = new Float32Array(n * n);
  const deep = new Float32Array(n * n);
  /* how uneven it goes, by the pixel: the same down every column, but for
   * what the row adds to it */
  const sway = new Float32Array(n);
  for (let y = 0; y < n; y += 1) {
    sway[y] = 3 * Math.sin(((y + 0.5) / n) * 13);
  }
  for (let q = 0; q < 4; q += 1) {
    const L = [[0.48, 0.52, 0.3], [0.62, 0.42, 0.2]];
    const m = 7 + (q % 3);
    for (let i = 0; i < m; i += 1) {
      const a = (i / m) * Math.PI * 2 + q * 1.3;
      const r = 0.09 + 0.12 * Math.abs(Math.sin(i * 2.7 + q * 1.9));
      const o = 0.46 - r;
      L.push([0.5 + Math.cos(a) * o * 0.92, 0.5 + Math.sin(a) * o * 0.86, r + 0.02]);
    }
    /* and a few small ones on the face of it, no two sheets' alike: without
     * them a cloud as near as the driver's own is four balloons */
    for (let i = 0; i < 6; i += 1) {
      const a = i * 2.4 + q * 0.9;
      const o = 0.1 + 0.05 * i;
      L.push([0.5 + Math.cos(a) * o, 0.5 + Math.sin(a) * o, 0.075 + 0.045 * Math.abs(Math.sin(i * 3.1 + q))]);
    }
    top.fill(-1);
    next.fill(1);
    deep.fill(0);
    /* a lump at a time, and only where it is */
    for (let i = 0; i < L.length; i += 1) {
      const [a, b, r] = L[i];
      /* the lower stand in front of the higher, each whole: by how far it
       * bulges they met along straight lines, and that is a football */
      const Z = 1 - b + i * 0.001;
      const x0 = Math.max(0, Math.floor((a - r) * n));
      const x1 = Math.min(n, Math.ceil((a + r) * n));
      const y1 = Math.min(n, Math.ceil((b + r) * n));
      for (let y = Math.max(0, Math.floor((b - r) * n)); y < y1; y += 1) {
        const dy = ((y + 0.5) / n - b) / r;
        for (let x = x0; x < x1; x += 1) {
          const dx = ((x + 0.5) / n - a) / r;
          const e = 1 - dx * dx - dy * dy;
          if (e <= 0) {
            continue;
          }
          const k = y * n + x;
          const up = Math.sqrt(e);
          deep[k] = Math.max(deep[k], Math.min(1, (1 - Math.sqrt(1 - e)) * r * 5.2));
          if (Z > top[k]) {
            next[k] = top[k] > 0 ? up : 1;
            top[k] = Z;
            lit[k] = -0.5 * dx + 0.72 * dy + 0.48 * up;
          }
        }
      }
    }
    for (let y = 0; y < n; y += 1) {
      const v = (y + 0.5) / n;
      for (let x = 0; x < n; x += 1) {
        const p = y * n + x;
        const i = ((y + (q > 1 ? n : 0)) * all + x + (q % 2 ? n : 0)) * 4;
        d[i + 3] = 255;
        if (!(deep[p] > 0)) {
          continue;
        }
        const u = (x + 0.5) / n;
        const out = 4 * ((u - 0.5) * (u - 0.5) + (v - 0.5) * (v - 0.5));
        const noise = 0.5 + 0.25 * Math.sin(u * 21 + sway[y]) + 0.25 * Math.sin(v * 24 + 3 * Math.sin(u * 11));
        /* the middle goes last, and never evenly */
        /* (and what lies between the lumps in the middle of it as deep as they
         * are: it went first, and left a little ring there with ink round it) */
        const k = Math.max(Math.min(1, deep[p] * 1.6) * (0.74 + 0.26 * noise) * (1 - 0.35 * out), 0.8 - 1.7 * out) + 0.06;
        d[i] = Math.round(255 * Math.min(1, k));
        d[i + 1] = Math.round(255 * Math.max(0, Math.min(1, lit[p] * 0.62 + 0.36)));
        /* and the rim of a roll that stands in front of another */
        d[i + 2] = Math.round(255 * Math.max(0, 1 - next[p] / 0.5));
      }
    }
  }
  const t = new THREE.DataTexture(d, all, all, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/* A tyre's line: blacker at its two edges, where a tyre on its shoulder bears,
 * and with an edge as sharp as a pen's. Four corners to a piece of it, so which
 * side one is on is its number. */
const SKID_VERT = /* glsl */ `
  attribute float dark;
  varying vec2 vDark;
  #include <fog_pars_vertex>
  void main() {
    vDark = vec2( dark, float( gl_VertexID % 2 ) * 2.0 - 1.0 );
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const SKID_FRAG = /* glsl */ `
  uniform vec3 uInk;
  varying vec2 vDark;
  #include <fog_pars_fragment>
  void main() {
    float e = abs( vDark.y );
    float px = fwidth( vDark.y );
    float a = vDark.x * mix( 0.8, 1.3, smoothstep( 0.52 - px, 0.6 + px, e ) );
    gl_FragColor = vec4( uInk, min( a, 0.9 ) );
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/* AND WITH THE SHADE THE CARS STAND IN, for the cars that are filmed: the
 * first SHADES pieces are that, one for each car, laid flat under it, and the
 * rest are lines. It was a picture of its own for each car, so with it in here
 * the lines come for less than nothing. The oldest of them go pale before they
 * go, and all of it with `uShow`, how near the nearest car is. */
const LAID_VERT = /* glsl */ `
  attribute float dark;
  uniform float uFrom;
  uniform float uMany;
  uniform float uShow;
  varying vec2 vDark;
  varying vec3 vFoot;
  #include <fog_pars_vertex>
  void main() {
    int piece = gl_VertexID / 4;
    int corner = gl_VertexID % 4;
    float side = float( corner % 2 ) * 2.0 - 1.0;
    float q = float( piece - SHADES );
    float age = q < 0.0 ? 0.0 : mod( uFrom - 1.0 - q + uMany, uMany ) / uMany;
    vDark = vec2( dark * ( q < 0.0 ? 1.0 : uShow * ( 1.0 - smoothstep( 0.72, 0.98, age ) ) ), side );
    vFoot = vec3( corner < 2 ? -1.0 : 1.0, side, q < 0.0 ? 1.0 : 0.0 );
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const LAID_FRAG = /* glsl */ `
  uniform vec3 uInk;
  uniform vec3 uShade;
  varying vec2 vDark;
  varying vec3 vFoot;
  #include <fog_pars_fragment>
  void main() {
    float px = fwidth( vDark.y );
    float a = vDark.x * mix( 0.8, 1.3, smoothstep( 0.52 - px, 0.6 + px, abs( vDark.y ) ) );
    vec3 c = uInk;
    if ( vFoot.z > 0.5 ) {
      /* ./drawncar.js blob, worked out where it is wanted */
      float k = max( 0.0, 1.0 - length( max( abs( vFoot.xy ) - vec2( 0.62, 0.5 ), 0.0 ) / vec2( 0.38, 0.5 ) ) );
      a = vDark.x * k * k * ( 3.0 - 2.0 * k );
      /* and the darker patch under each tyre */
      vec2 e = vec2( abs( vFoot.x * 2.8 + 0.06 ) - 1.28, abs( vFoot.y * 1.45 ) - 0.78 ) / vec2( 0.5, 0.3 );
      e *= e;
      a = max( a, vDark.x * 1.27 * clamp( ( 1.0 - dot( e, e ) ) * 1.5, 0.0, 1.0 ) );
      c = uShade;
    }
    gl_FragColor = vec4( c, min( a, 0.9 ) );
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/*
 * YOU SEE THROUGH IT, ONCE. ("the smoke needs to be semi transparent", the
 * owner, 2026-12-24.) Puffs laid over each other each with a little let
 * through are a white wall again where there are ten, and every one of the ten
 * is paid for at every pixel. So the heap's front is found first, by drawing
 * the middles of the puffs into the depth alone, and then the smoke is
 * coloured where nothing of it is in front: one sheet of it, whichever order
 * they come in, with the soft edges of the ones in front over the ones
 * behind. What is hidden is turned away before it is shaded, which is the
 * most of them, so it is no dearer than the solid cloud it was.
 */
const THIN = '0.88';
const PLUME = '1.3';
const RIBS = 1400;
/* A PLACE IS KNOWN BY ITS MARKS: somebody who drives there all evening leaves
 * more of them than a car that goes by, by how many puffs it has. A thousand
 * metres of sliding, and half of that on Low. */
export const rubber = (most) => (most > 420 ? 5200 : 2600);
/* and no piece of a line is shorter than this, m */
const RIB = 0.36;
/* and one has its whole width and all of its black after so many, m */
const BRUSH = 2.4;
/* how far over the road it lies, m */
const LAID = 0.018;
const ROAD = {};
/* What a wheel raises that is off the road: a cloud of what the ground is, and
 * bits of it. The GT cars have the like in ../game/gt/trackfx.js. */
const EARTH = {
  grass: { dust: new THREE.Color(0xcdbd94), bits: [new THREE.Color(0x5f6a34), new THREE.Color(0x6b5640)] },
  gravel: { dust: new THREE.Color(0xe6cda0), bits: [new THREE.Color(0xd8bd8c), new THREE.Color(0x85714f)] },
};
/* how far a car goes between two of the small puffs at a tyre, m */
const ROOT = 0.62;
/* how a cloud comes over the lens and goes from it again, s, and the most of
 * the picture it may take or give back in a second */
const GATHERS = 0.1;
const THINS = 0.18;
const VEILS = 2.2;
const rand = (() => {
  let s = 0x2f6e2b1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
})();

/* What tyre smoke is coloured, by day and by how much of the night it is in:
 * white in the sun, and after dark no brighter than what is round it. */
export function smokeIn(night = 0) {
  if (night > 0.4 && night <= 0.6) {
    /* under a stadium's lights at dusk: pale still, and mauve in its shade */
    return { light: 0xdccfe0, shade: 0x8a7eb2, ink: 0x2a2438 };
  }
  if (night > 1.5) {
    /* under a full moon, on a road with nothing else to light it: a cloud is
     * the brightest thing there is but the lamps */
    return { light: 0xb4c0ee, shade: 0x7684c8, ink: 0x10132a };
  }
  return night > 0.6 ? { light: 0x565d86, shade: 0x2f3560, ink: 0x10132a } : { light: 0xf4efe6, shade: 0xaea4cc, ink: 0x2a2438 };
}

export class CarFx {
  constructor({
    light = 0xf6f1e8, shade = 0xb2a8cc, ink = 0x2a2438, most = 420, skids = true, ribs = RIBS, rib = RIB, shades = 0,
  } = {}) {
    this.most = most;
    /* and a little place of its own, behind them, for what falls from trees: in
     * the smoke's it pushed the smoke out */
    this.petals = most > 420 ? 170 : 60;
    this.ribs = ribs;
    /* m of road to a piece of a line, and for how many cars it draws the shade */
    this.rib = rib;
    this.shades = shades;
    /* how long between two puffs of a tyre at its worst, s: as many as are kept
     * for as long as they live, two cars' worth. The driver's own come closer
     * together: they are seen from close behind, where a gap between two is a
     * row of balls */
    /* whether the second car is a rival, and has as much smoke at its tyres */
    this.pairs = false;
    this.apart = most > 240 ? 0.026 : 0.05;
    /* how light the day is, for what is drawn in its own colours */
    this.day = new THREE.Color(light).g;
    this.group = new THREE.Group();
    this.group.name = 'carFx';
    const g = new THREE.InstancedBufferGeometry();
    /* EIGHT CORNERS AND NOT FOUR. A puff is round, and the four corners of a
     * square round it were a sixth of all that was shaded, for nothing */
    const c = Math.tan(Math.PI / 8);
    g.setAttribute('position', new THREE.Float32BufferAttribute([1, -c, 0, 1, c, 0, c, 1, 0, -c, 1, 0, -1, c, 0, -1, -c, 0, -c, -1, 0, c, -1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    const at = (n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array((most + 1 + this.petals) * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.born = at(4);
    this.go = at(4);
    this.look = at(4);
    this.tint = at(3);
    this.born.array.fill(-1e6);
    g.setAttribute('aBorn', this.born);
    g.setAttribute('aGo', this.go);
    g.setAttribute('aLook', this.look);
    g.setAttribute('aTint', this.tint);
    /* and one past the last: the smoke the lens is in */
    this.look.array[most * 4 + 3] = 3;
    g.instanceCount = most + 1;
    this.sends = [this.born, this.go, this.look, this.tint];
    this.map = cloud();
    /* how far off the lens the driver's own smoke is gone, m. The last metre
     * is the largest on the screen by far, and Low has not the pixels for it */
    const GONE = this.apart > 0.04 ? '3.7' : '2.5';
    /* and how near a filmed car's puffs are whole */
    const CLEAR = this.apart > 0.04 ? '8.0' : '6.0';
    this.material = new THREE.ShaderMaterial({
      defines: { GONE, CLEAR, PLUME },
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uMap: { value: this.map },
        uNow: { value: 0 },
        uSee: { value: 0 },
        uVeil: { value: 0 },
        uPall: { value: 0 },
        uPace: { value: 0 },
        uSun: { value: new THREE.Vector3(0.3, 0.9, 0.3) },
        uWind: { value: new THREE.Vector2(0.8, 0.45) },
        uGlow: { value: new THREE.Color(light) },
        uCar: { value: new THREE.Vector3() },
        uWay: { value: new THREE.Vector4(1, 0, 0, 0) },
        uLean: { value: 0 },
        uFill: { value: new THREE.Color(light) },
        uShade: { value: new THREE.Color(shade) },
        uInk: { value: new THREE.Color(ink) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      fog: true,
      transparent: true,
      /* its own puffs in front of one another are the core's work, below */
      depthWrite: false,
    });
    this.material.name = 'carFx';
    this.coreMat = new THREE.ShaderMaterial({
      uniforms: this.material.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines: {
        CORE: 1, FAINT: '0.34', THIN, GONE, CLEAR, PLUME,
      },
      fog: true,
      transparent: true,
      depthWrite: true,
      colorWrite: false,
    });
    this.coreMat.name = 'carFxCore';
    this.core = new THREE.Mesh(g, this.coreMat);
    this.core.name = 'carFxCore';
    this.core.frustumCulled = false;
    this.core.renderOrder = 5.9;
    this.sunSeen = null;
    this.core.onBeforeRender = (renderer, scene, camera) => {
      this.sunIn(scene);
      this.inside(camera);
    };
    this.group.add(this.core);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'carFx';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    /* what is new is sent until it has been drawn, not until it was asked
     * for: two frames of the game can go by for one of the screen. And only
     * what was sent is done with: a film's cars leave their smoke after
     * frame() and before the picture, and with everything called drawn there,
     * not one puff of theirs ever reached the card (the owner, 2026-12-24:
     * "there is no smoke from the drift cars tyres") */
    this.mesh.onAfterRender = () => {
      this.n -= this.sent;
      this.sent = 0;
      this.petalN = 0;
    };
    this.group.add(this.mesh);
    this.next = 0;
    this.lo = 0;
    this.lean = 0;
    this.n = 0;
    this.sent = 0;
    this.now = 0;
    this.see = 0;
    this.until = -1;
    /* and until when there is smoke among it, which alone has a core */
    this.cloudy = -1;
    this.onT = {};
    /* how far the driver's own smoke has closed in, 0 to 1 */
    this.pall = 0;
    this.pace = 0;
    this.puffT = [];
    this.rootM = [];
    /* how deep in it each lens is drawn, and where and when that was */
    this.veils = new WeakMap();

    if (skids) {
      const s = new THREE.BufferGeometry();
      this.sPos = new THREE.BufferAttribute(new Float32Array((shades + ribs) * 12), 3);
      this.sDark = new THREE.BufferAttribute(new Float32Array((shades + ribs) * 4), 1);
      this.sPos.setUsage(THREE.DynamicDrawUsage);
      this.sDark.setUsage(THREE.DynamicDrawUsage);
      const ix = new Uint16Array((shades + ribs) * 6);
      for (let i = 0; i < shades + ribs; i += 1) {
        const v = i * 4;
        ix.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
      }
      s.setAttribute('position', this.sPos);
      s.setAttribute('dark', this.sDark);
      s.setIndex(new THREE.BufferAttribute(ix, 1));
      this.sMat = new THREE.ShaderMaterial({
        uniforms: {
          ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uInk: { value: new THREE.Color(0x1c1822) }, uShade: { value: new THREE.Color(0x161028) }, uFrom: { value: 0 }, uMany: { value: ribs }, uShow: { value: 1 },
        },
        defines: shades ? { SHADES: shades } : {},
        vertexShader: shades ? LAID_VERT : SKID_VERT,
        fragmentShader: shades ? LAID_FRAG : SKID_FRAG,
        fog: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        /* flat on the road, so one pass is both its sides */
        forceSinglePass: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      this.sMesh = new THREE.Mesh(s, this.sMat);
      this.sMesh.name = 'skids';
      this.sMesh.frustumCulled = false;
      this.sMesh.renderOrder = 0;
      this.sMesh.onAfterRender = () => {
        this.sN -= this.sSent;
        this.sSent = 0;
      };
      this.group.add(this.sMesh);
    }
    this.sNext = 0;
    this.sFrom = 0;
    this.sN = 0;
    this.sSent = 0;
    this.sAll = 0;
    if (this.sMesh) {
      this.sMesh.geometry.setDrawRange(0, shades * 6);
    }
    this.ends = new Map();
    this.roads = null;
    /* and whether a wheel that is off it throws up the ground: the GT cars do
     * their own (../game/gt/trackfx.js) */
    this.digs = false;
    /* what lies about at a place for a car to lift as it goes by, { hues: a
     * list of { r, g, b }, much, always }, or nothing. It is in the smoke's own
     * draw; and unless it is `always` there it is only in the air while there
     * is smoke, so that it is never a draw more */
    this.litter = null;
    this.asked = new Map();
  }

  /* Another hour of the day: what the smoke is coloured in it (smokeIn), and
   * the sun is looked for again, for it has moved. */
  hour({ light, shade, ink }) {
    const U = this.material.uniforms;
    this.day = new THREE.Color(light).g;
    U.uGlow.value.set(light);
    U.uFill.value.set(light);
    U.uShade.value.set(shade);
    U.uInk.value.set(ink);
    this.sunSeen = null;
  }

  /* The scene's own sun, found the first time there is smoke to light: where
   * it stands, and its colour in what is lit. White smoke at noon is not the
   * smoke there is at six. */
  sunIn(scene) {
    if (this.sunSeen === scene) {
      return;
    }
    this.sunSeen = scene;
    let sun = null;
    scene.traverse((o) => {
      if (o.isDirectionalLight && (!sun || (o.castShadow && !sun.castShadow))) {
        sun = o;
      }
    });
    if (!sun) {
      return;
    }
    const U = this.material.uniforms;
    U.uSun.value.copy(sun.position).sub(sun.target.position).normalize();
    const c = sun.color.clone();
    c.multiplyScalar(1 / Math.max(c.r, c.g, c.b, 0.01));
    const bright = Math.max(U.uFill.value.r, U.uFill.value.g, U.uFill.value.b);
    U.uFill.value.lerp(c.clone().multiplyScalar(bright), 0.18);
    U.uGlow.value.copy(c).multiplyScalar(bright * 1.25);
  }

  /*
   * How deep in the smoke the lens is, asked as the picture is drawn. The puffs
   * themselves are let go before they reach it, for each would be the whole
   * screen again; so what is lost there is laid over the picture once instead,
   * and whoever flies or drives into a cloud is in one. The driver's own is not
   * counted while their own car is what is looked at: their lens hangs in it
   * for all of a slide.
   *
   * IT GATHERS AND IT THINS. A lens at the speed of a car is in and out of a
   * puff in a tenth of a second, and laid on as deep as it is there and then
   * the whole picture was grey, and not, and grey again from one frame to the
   * next (filmed on the owner's computer, 2026-12-24). So the amount goes after
   * what it is asked for, and no faster than all of it in four tenths of a second:
   * four steps of brightness a frame where there were fifty. By the clock the
   * smoke is drawn at, one amount to a lens, for a mirror is another; and a
   * lens that is somewhere else altogether is a cut, and starts as it is.
   */
  inside(camera) {
    const U = this.material.uniforms;
    const driving = U.uSee.value > 0;
    const e = camera.matrixWorld.elements;
    const B = this.born.array;
    const G = this.go.array;
    const L = this.look.array;
    const now = U.uNow.value;
    let deep = 0;
    for (let i = 0; i < this.most; i += 1) {
      const o = i * 4;
      const life = G[o + 3];
      const u = (now - B[o + 3]) / life;
      if (!(u > 0 && u < 1) || L[o + 3] > 0.5 || (driving && L[o + 3] > -0.5)) {
        continue;
      }
      const open = 1 - (1 - u) * (1 - u);
      const r = L[o] * (1 + L[o + 1] * open) * 1.2;
      const gone = life * (u - 0.5 * u * u);
      const x = B[o] + G[o] * gone - e[12];
      const y = B[o + 1] + G[o + 1] * open + r * 0.7 - e[13];
      const z = B[o + 2] + G[o + 2] * gone - e[14];
      const d = x * x + y * y + z * z;
      if (d < r * r) {
        deep += (1 - Math.sqrt(d) / r) * Math.min(1, (1 - u) * 3);
      }
    }
    const to = (driving ? 0.4 : 0.7) * (1 - Math.exp(-1.6 * deep));
    let V = this.veils.get(camera);
    if (!V) {
      V = {
        now: -1e6, x: 0, y: 0, z: 0, by: 0,
      };
      this.veils.set(camera, V);
    }
    const moved = Math.abs(e[12] - V.x) + Math.abs(e[13] - V.y) + Math.abs(e[14] - V.z);
    /* a lens that is flown about with the clock stopped still goes by frames */
    const dt = now === V.now && moved > 0 ? 1 / 60 : now - V.now;
    if (dt < 0 || dt > 0.5 || moved > 2 + dt * 160) {
      V.by = to;
    } else {
      const by = (to - V.by) * (1 - Math.exp(-dt / (to > V.by ? GATHERS : THINS)));
      V.by += Math.max(-VEILS * dt, Math.min(VEILS * dt, by));
    }
    V.now = now;
    V.x = e[12];
    V.y = e[13];
    V.z = e[14];
    U.uVeil.value = V.by;
  }

  /* One quad into the ring. */
  add(x, y, z, vx, vy, vz, life, size, grow, turn, kind, r, g, b) {
    const i = this.next;
    this.next = (i + 1) % this.most;
    this.n += 1;
    this.until = Math.max(this.until, this.now + life);
    if (kind < 0.5) {
      this.cloudy = Math.max(this.cloudy, this.now + life);
    }
    this.lay(i, x, y, z, vx, vy, vz, life, size, grow, turn, kind, r, g, b);
  }

  /* A petal, into its own. */
  petal(x, y, z, vx, vy, vz, life, size, c) {
    this.petalAt = ((this.petalAt || 0) + 1) % this.petals;
    this.petalN = 1;
    if (this.litter.always) {
      this.until = Math.max(this.until, this.now + life);
    }
    const { day } = this;
    this.lay(this.most + 1 + this.petalAt, x, y, z, vx, vy, vz, life, size, 1, 0.6 + 5.6 * rand(), 1, c.r * day, c.g * day, c.b * day);
  }

  lay(i, x, y, z, vx, vy, vz, life, size, grow, turn, kind, r, g, b) {
    const t = this.now;
    /* one number at a time: a list for each of them is a hundred lists a
     * second for somebody to clear away in the middle of a slide */
    const B = this.born.array;
    const G = this.go.array;
    const L = this.look.array;
    const T = this.tint.array;
    const o = i * 4;
    B[o] = x;
    B[o + 1] = y;
    B[o + 2] = z;
    B[o + 3] = t;
    G[o] = vx;
    G[o + 1] = vy;
    G[o + 2] = vz;
    G[o + 3] = life;
    L[o] = size;
    L[o + 1] = grow;
    L[o + 2] = turn;
    L[o + 3] = kind;
    T[i * 3] = r;
    T[i * 3 + 1] = g;
    T[i * 3 + 2] = b;
  }

  smoke(x, y, z, vx, vz, much, tint = null, other = false, on = 1, pall = 0) {
    const h = rand();
    /* not as long on Low, where there are fewer of them to hang there */
    let life = (1.2 + 1.9 * much * (0.7 + 0.6 * h)) * (this.apart > 0.04 ? 0.7 : 1);
    /* THE DRIVER'S OWN HANGS THERE. From behind their car it is all gone past
     * the lens in a second, so the one cloud a driver has made was the one they
     * never saw. One puff in three of a real slide stays in the air for as long
     * as it takes to come round a hairpin and look back at it. Behind the lens
     * it is not drawn; it is paid for when it is seen. */
    if (!other && this.most > 420 && much > 0.45 && rand() < 0.36) {
      life *= 2.1;
    }
    /* a rival's, which has more of it at the tyre, has less of it left behind:
     * it is the old and big ones that a screen is filled with */
    life *= (0.4 + 0.6 * on) * (other && this.pairs ? 0.58 : 1);
    /* a tyre that has only begun to let go gives a wisp and not a ball of
     * cloud on its own */
    /* a few big ones among the small, as much cloud between them as if they
     * were all the one size */
    const size = (0.56 + 0.76 * rand() ** 2) * ((other ? 0.8 : 0.45) + (other ? 0.2 : 0.55) * on) * (1 + 0.5 * pall);
    const skirt = rand() < 0.3;
    /* and the air behind a car that has been at it a while goes along with it,
     * so its smoke does, or it is all behind the lens in a third of a second */
    const drag = 0.28 + 0.3 * pall;
    this.add(x, y, z, vx * drag + (h - 0.5) * 1.8, skirt ? 0.08 : (0.35 + 0.6 * h) * (1 + 1.6 * pall), vz * drag + (rand() - 0.5) * 1.8, life,
      (0.22 + 0.34 * much) * size, 0.6 + 4.8 * much, (rand() - 0.5) * 3, other ? -1 : 0, tint ? tint.r : 1, tint ? tint.g : 1, tint ? tint.b : 1);
  }

  sparks(x, y, z, vx, vz, n) {
    for (let i = 0; i < n; i += 1) {
      this.add(x, y, z, vx * (0.3 + 0.5 * rand()) + (rand() - 0.5) * 5, 1 + 3.4 * rand(), vz * (0.3 + 0.5 * rand()) + (rand() - 0.5) * 5,
        0.25 + 0.35 * rand(), 0.02 + 0.014 * rand(), 0, 0, 1, 1, 0.55 + 0.35 * rand(), 0.16);
    }
  }

  flame(x, y, z, vx, vz, size) {
    this.add(x, y - size * 0.4, z, vx, 0, vz, 0.06 + 0.04 * rand(), size * 0.8, 0.7, rand() * 6, 2, 1, 0.72, 0.2);
    this.add(x, y - size * 0.3, z, vx, 0, vz, 0.05, size * 0.55, 0.6, rand() * 6, 2, 1, 0.97, 0.8);
  }

  /* Petals, or leaves, off the road beside a car at speed, and round behind it
   * in the air it takes along: more of them the more of it is across the road.
   * They come up at its sills. Let go of at its tail they were in the lens
   * before they were seen. */
  stir(slot, p, body, side, dt) {
    const { hues, much } = this.litter;
    if (!this.airs()) {
      return;
    }
    const fast = Math.min(1, Math.abs(p[P.speed]) / 20);
    const n = Math.floor(much * fast * fast * (slot ? 0.6 : 1) * (this.apart > 0.04 ? 0.4 : 1) * (14 + 24 * side) * dt + rand());
    const [hx, hz] = [p[P.hx], p[P.hz]];
    for (let i = 0; i < n; i += 1) {
      const a = rand() < 0.5 ? -1 : 1;
      const on = body.axleR + (body.axleF - body.axleR) * rand() ** 1.5;
      const c = hues[Math.floor(rand() * hues.length)];
      const out = a * (0.4 + 2.4 * rand());
      const with1 = 0.72 + 0.4 * rand();
      this.petal(p[P.x] + hx * on - hz * a, p[P.y] + 0.08, p[P.z] + hz * on + hx * a,
        p[P.vx] * with1 - hz * out, 1.6 + 3.6 * rand(), p[P.vz] * with1 + hx * out,
        1 + 0.9 * rand(), 0.055 + 0.035 * rand(), c);
    }
  }

  /* whether there is a draw for them to be in */
  airs() {
    return this.litter.always || this.cloudy > this.now + 0.4;
  }

  /* AND THEY COME DOWN, over the road in front of the lens and to either side
   * of it, from trees that stand back from it: `cam` as the lens is said
   * everywhere, `v` how fast it goes, m/s. So a car drives through them. */
  fall(dt, cam, v) {
    const L = this.litter;
    if (!L || dt <= 0 || !this.airs()) {
      return;
    }
    const fx = cam[3] - cam[0];
    const fz = cam[5] - cam[2];
    const f = Math.hypot(fx, fz) || 1;
    const wind = this.material.uniforms.uWind.value;
    const n = Math.floor(L.much * (this.apart > 0.04 ? 0.4 : 1) * (14 + 1.9 * v) * dt + rand());
    for (let i = 0; i < n; i += 1) {
      const far = 5 + 13 * rand() + v * (0.35 + 0.8 * rand());
      const side = (rand() - 0.5) * (9 + far * 0.7);
      const c = L.hues[Math.floor(rand() * L.hues.length)];
      this.petal(cam[0] + (fx * far - fz * side) / f, cam[1] - 0.7 + 3.4 * rand(), cam[2] + (fz * far + fx * side) / f,
        wind.x * 0.6 + rand() - 0.5, -0.4, wind.y * 0.6 + rand() - 0.5,
        1.2 + 0.7 * rand(), (0.045 + 0.03 * rand()) * (1 + far / 16), c);
    }
  }

  /* Bits of the ground, thrown up and back off a wheel that is in it. */
  turf(earth, x, y, z, vx, vz, much, dt) {
    const n = Math.floor((this.apart > 0.04 ? 14 : 34) * much * dt + rand());
    const day = this.day;
    for (let i = 0; i < n; i += 1) {
      const c = earth.bits[rand() < 0.5 ? 0 : 1];
      this.add(x, y, z, vx * 0.42 + (rand() - 0.5) * 3, 1.8 + 3.4 * much * rand(), vz * 0.42 + (rand() - 0.5) * 3,
        0.4 + 0.3 * rand(), 0.012 + 0.014 * rand(), 0, 0, 1, c.r * day, c.g * day, c.b * day);
    }
  }

  /* How high the road is at a place that a car `slot` drops something on, by
   * its own reckoning `y`. Laid on the plane of the car, a third of the lines
   * on a track with crests in it were under the road, and the rest cut off
   * where they went in. Whoever has a road to ask gives `roads`, which makes
   * what a car asks of its wheels, one for each because it remembers where it
   * was; without one the car's own word is taken. */
  onRoad(slot, x, y, z) {
    ROAD.kind = 'tarmac';
    if (!this.roads) {
      return y;
    }
    let ask = this.asked.get(slot);
    if (!ask) {
      ask = this.roads();
      this.asked.set(slot, ask);
    }
    if (ask.forget) {
      ask.forget(y);
    }
    ROAD.y = y;
    ask(x, z, ROAD);
    /* a car in the air, or on its roof, is not on it */
    return Math.abs(ROAD.y - y) < 0.3 ? ROAD.y : y;
  }

  mark(key, x, y, z, rx, rz, wide, dark) {
    if (!this.sMesh) {
      return;
    }
    let e = this.ends.get(key);
    if (!e) {
      e = {
        on: false, x: 0, z: 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, dark: 0, gone: 0,
      };
      this.ends.set(key, e);
    }
    const d = e.on ? Math.hypot(x - e.x, z - e.z) : 0;
    if (e.on && d < this.rib) {
      return;
    }
    e.gone = e.on ? e.gone + d : 0;
    /* A LINE IS BEGUN AS A BRUSH BEGINS ONE, thin and pale. A tyre lies across
     * its own way when it lets go, and all of its width at once was a black
     * slab with a corner cut off it. */
    const full = Math.min(1, e.gone / BRUSH);
    const half = wide * (0.2 + 0.3 * full);
    dark *= full;
    const ax = x - rx * half;
    const az = z - rz * half;
    const bx = x + rx * half;
    const bz = z + rz * half;
    const slot = key >> 3;
    const ay = this.onRoad(slot, ax, y - LAID, az) + LAID;
    const by = this.onRoad(slot, bx, y - LAID, bz) + LAID;
    if (e.on) {
      if (d < 4) {
        const i = this.shades + this.sNext;
        this.sNext = (this.sNext + 1) % this.ribs;
        this.sN += 1;
        this.sAll = Math.min(this.ribs, this.sAll + 1);
        this.sPos.array.set([e.ax, e.ay, e.az, e.bx, e.by, e.bz, ax, ay, az, bx, by, bz], i * 12);
        this.sDark.array.set([e.dark, e.dark, dark, dark], i * 4);
      }
    }
    e.dark = dark;
    e.on = true;
    e.x = x;
    e.z = z;
    e.ax = ax;
    e.ay = ay;
    e.az = az;
    e.bx = bx;
    e.by = by;
    e.bz = bz;
  }

  lift(key) {
    const e = this.ends.get(key);
    if (e) {
      e.on = false;
      e.dark = 0;
    }
  }

  /*
   * Everything a car leaves, from its pose `p`, once a frame of `dt`, s.
   * `slot` keeps one car's lines from another's. `y` is the road under it.
   */
  from(slot, p, body, dt, tint = null) {
    const hx = p[P.hx];
    const hz = p[P.hz];
    const vx = p[P.vx];
    const vz = p[P.vz];
    const y = p[P.y];
    const w = (body.wheel && body.wheel.width) || 0.25;
    /* the road under a wheel: the car's own middle's where it is flat, or a
     * line up a hill is in the air at one end */
    const under = (i, ax, side) => {
      const g = y + p[P.pitch] * ax - p[P.roll] * side + p[P.comp + i];
      return g - y > 0.03 || y - g > 0.03 ? g : y;
    };
    /* the wheels turn over on the way out of a bend too, and a car driving
     * straight in a cloud of its own hides both: that is a wisp, the cloud
     * is for a slide and for a burnout on the spot */
    const side0 = Math.min(1, Math.max(0, (Math.abs(p[P.slip]) - 0.06) / 0.28));
    const show = Math.max(side0, Math.min(1, Math.max(0, (7 - Math.abs(p[P.speed])) / 4)));
    if (!slot) {
      const go = Math.min(1, Math.max(0, (Math.abs(p[P.speed]) - 5) / 8));
      this.pace = go > this.pace ? Math.min(go, this.pace + dt * 2) : Math.max(go, this.pace - dt * 2);
    }
    if (this.litter && dt > 0) {
      this.stir(slot, p, body, side0, dt);
    }
    if (!slot && this.sMesh) {
      /* a second and a half of a real slide, and as long to blow away */
      /* and half of it on Low, which has not the pixels for the rest; and at
       * a crawl a fifth, or a standing start fills the screen */
      const hard = Math.min(this.apart > 0.04 ? 0.35 : 1, Math.max(0, Math.max(p[P.smokeL], p[P.smokeR]) * show * 1.5 - 0.25)) * (0.2 + 0.8 * this.pace);
      this.pall = hard > this.pall ? Math.min(hard, this.pall + dt * 0.7) : Math.max(hard, this.pall - dt * 0.7);
    }
    /* by the clock, and at speed by the metre: at seventy they were a metre
     * and a half apart, and a quick slide's smoke was a row of balls */
    /* THE CAR IN FRONT, IN A BATTLE, is what whoever chases looks at all the way
     * round, and it had a beside-the-road car's smoke: a rookie's half slide
     * was a row of little balls some way behind bare tyres. It has a driver's
     * own, but for what hangs and what closes in. For who asks for it (`pairs`)
     * alone: it is more of the screen under smoke. */
    const pair = slot === 1 && Boolean(this.pairs) && this.apart < 0.04;
    const close = Math.max(0.038, Math.min(0.066, 0.9 / Math.max(1, Math.abs(p[P.speed]))));
    for (let k = 0; k < 2; k += 1) {
      let much = p[k ? P.smokeR : P.smokeL] * (0.06 + 0.94 * show);
      much = pair ? Math.min(1, much * 1.2) : much;
      const key = slot * 8 + k;
      const side = (k ? 1 : -1) * 0.785;
      const x = p[P.x] + hx * body.axleR - hz * side;
      const z = p[P.z] + hz * body.axleR + hx * side;
      /* the smoke stands on the road too: off the middle's it began under a
       * road that goes down, and was cut along a straight line */
      const own = under(2 + k, body.axleR, side);
      const fast = Math.abs(p[P.speed]);
      const there = this.roads && (much > 0.02 || (this.digs && fast > 4)) ? this.onRoad(slot, x, own, z) : own;
      /* A WHEEL OFF THE ROAD raises what it is on, and a slide that goes wide
       * is a wall of dust and not of white smoke. The more it slides the more
       * of it, and one that only rolls there trails some too. */
      const earth = this.digs && this.roads && fast > 4 ? EARTH[ROAD.kind] : null;
      if (earth) {
        much = Math.min(1, fast / 20) * Math.min(1, 0.34 + 0.5 * side0 + 0.2 * p[P.throttle]);
        this.turf(earth, x - hx * 0.3, there + 0.08, z - hz * 0.3, vx, vz, much, dt);
      }
      const dye = earth ? earth.dust : tint;
      const foot = much > 0.02 ? there : y;
      if (!this.sMesh) {
        /* the cars that are filmed: no lines to draw or to lift */
      } else if (much > 0.02) {
        this.mark(key, x, foot + LAID, z, -hz, hx, w * (earth ? 1.1 : 0.92), earth ? 0.34 : Math.min(0.2, much * 2) + 0.42 * much);
      } else {
        this.lift(key);
      }
      let t = (this.puffT[key] || 0) - dt;
      /* two cotton balls behind a car that has all but stopped sliding were the
       * end of every slide of the driver's own */
      const from = slot && !pair ? 0.15 : 0.25;
      /* A SLIDE BEGINS AS A TRAIL. Its first puffs were a metre apart with
       * nothing round them, so what every slide began with was a few cotton
       * balls on the road, and all there was to see of a tyre that slipped for
       * a moment. For its first half second there are twice as many, and each
       * is smaller and sooner gone, and they are one thing as they open. */
      const on = much > from ? Math.min(1, (this.onT[key] || 0) + dt * 1.8) : Math.max(0, (this.onT[key] || 0) - dt * 1.2);
      this.onT[key] = on;
      /* (a rival's first are the small ones at the tyre alone, below) */
      if (much > from && !(pair && on < 0.4)) {
        /* as many as were due, each back where the wheel was: a slow screen
         * has the same cloud as a fast one */
        for (let i = 0; t <= 0 && i < 5; i += 1) {
          const back = Math.min(dt, -t);
          this.smoke(x - vx * back - hx * 0.25, foot + 0.05, z - vz * back - hz * 0.25, vx - hx * 5 * much, vz - hz * 5 * much, much, dye, slot > 0, on, slot ? 0 : this.pall);
          t += (Math.max(slot && !pair ? 0.038 : (this.apart > 0.04 ? 0.115 : close), this.apart) + (slot && !pair ? 0.05 : 0.76 * close) * (1 - much)) * (0.45 + 0.55 * on);
        }
        t = Math.max(t, 0);
      } else {
        t = Math.max(t, 0);
      }
      this.puffT[key] = t;
      /* AND THE ROOT OF IT. The clouds are a metre and more apart by the time
       * the car is at speed, and small where they begin, so a car at a hundred
       * went along ahead of its own smoke with nothing at the tyre. Between
       * them go small ones that are gone in a third of a second, by the metres
       * driven and not by the clock, and the smoke comes off the tyre. Only for
       * the driver's own and a rival's: from beside the road the clouds are
       * root enough. */
      if ((slot && !pair) || !this.sMesh) {
        continue;
      }
      let m = this.rootM[key] || 0;
      if (much > 0.16) {
        const v = Math.sqrt(vx * vx + vz * vz);
        m = Math.min(m + v * dt, ROOT * 4);
        for (; m >= ROOT; m -= ROOT) {
          const back = v > 1 ? (m - ROOT) / v : 0;
          const h = rand();
          this.add(x - vx * back - hx * 0.12, foot + 0.02, z - vz * back - hz * 0.12, vx * 0.42 - hx * 2, 0.1 + 0.25 * h, vz * 0.42 - hz * 2, 0.3 + 0.12 * h,
            (0.2 + 0.16 * much) * (0.8 + 0.5 * h), 0.9 + 1.3 * much, (rand() - 0.5) * 3, 0, dye ? dye.r : 1, dye ? dye.g : 1, dye ? dye.b : 1);
        }
      } else {
        m = 0;
      }
      this.rootM[key] = m;
    }
    if (!this.sMesh) {
      return;
    }
    if (p[P.smokeF] > 0.25) {
      for (let k = 0; k < 2; k += 1) {
        const side = (k ? 1 : -1) * 0.78;
        this.mark(slot * 8 + 2 + k, p[P.x] + hx * body.axleF - hz * side, under(k, body.axleF, side) + 0.016, p[P.z] + hz * body.axleF + hx * side, -hz, hx, w * 0.7, 0.2 * p[P.smokeF]);
      }
    } else {
      this.lift(slot * 8 + 2);
      this.lift(slot * 8 + 3);
    }
  }

  frame(nowMs) {
    const now = nowMs / 1000;
    this.material.uniforms.uNow.value = now;
    this.material.uniforms.uSee.value = this.see;
    this.material.uniforms.uPall.value = this.pall;
    this.material.uniforms.uPace.value = this.pace;
    this.material.uniforms.uLean.value = this.lean;
    this.see = 0;
    this.lean = 0;
    this.now = now;
    if (this.litter) {
      this.mesh.geometry.instanceCount = this.most + 1 + this.petals;
    }
    this.mesh.visible = this.until > now;
    this.core.visible = this.cloudy > now;
    /* nothing drawn, nothing sent: it all goes when there is */
    this.n = Math.min(this.n, this.most);
    const petals = this.petalN > 0;
    if ((this.n > 0 || petals) && this.mesh.visible) {
      this.sent = this.n;
      const all = this.n >= this.most;
      for (let q = 0; q < 4; q += 1) {
        const a = this.sends[q];
        const w = a.itemSize;
        a.clearUpdateRanges();
        if (!all && petals) {
          a.addUpdateRange((this.most + 1) * w, this.petals * w);
        }
        if (!all && this.n) {
          const from = (this.next - this.n + this.most) % this.most;
          if (from + this.n <= this.most) {
            a.addUpdateRange(from * w, this.n * w);
          } else {
            a.addUpdateRange(from * w, (this.most - from) * w);
            a.addUpdateRange(0, (from + this.n - this.most) * w);
          }
        }
        a.needsUpdate = true;
      }
    }
    if (this.sN > 0) {
      this.sN = Math.min(this.sN, this.ribs);
      this.sSent = this.sN;
      const all = this.sN >= this.ribs;
      for (let q = 0; q < 2; q += 1) {
        const a = q ? this.sDark : this.sPos;
        const w = q ? 4 : 12;
        const o = this.shades * w;
        a.clearUpdateRanges();
        if (!all) {
          const from = (this.sNext - this.sN + this.ribs) % this.ribs;
          if (from + this.sN <= this.ribs) {
            a.addUpdateRange(o + from * w, this.sN * w);
          } else {
            a.addUpdateRange(o + from * w, (this.ribs - from) * w);
            a.addUpdateRange(o, (from + this.sN - this.ribs) * w);
          }
        }
        a.needsUpdate = true;
      }
      this.sMat.uniforms.uFrom.value = this.sNext;
      this.sMesh.geometry.setDrawRange(0, (this.shades + this.sAll) * 6);
    }
  }

  /* THE SHADE of car `i` (`shades`, above), `k` of it: flat on a road that lies
   * the way `n` does, { y, nx, ny, nz }. Asked for after frame(), and shaded()
   * once they all have been, with how much of the marks is to be seen: with
   * none of either there is nothing to draw. */
  shade(i, x, z, hx, hz, n, k) {
    const P0 = this.sPos.array;
    for (let c = 0; c < 4; c += 1) {
      const a = c < 2 ? -2.8 : 2.8;
      const b = c % 2 ? 1.45 : -1.45;
      const dx = k > 0 ? hx * a - hz * b : 0;
      const dz = k > 0 ? hz * a + hx * b : 0;
      const o = (i * 4 + c) * 3;
      P0[o] = x + dx;
      P0[o + 1] = n.y + 0.025 - (n.nx * dx + n.nz * dz) / n.ny;
      P0[o + 2] = z + dz;
      this.sDark.array[i * 4 + c] = 0.698 * k;
    }
  }

  shaded(show) {
    this.sMesh.visible = show > 0;
    this.sMat.uniforms.uShow.value = show;
    if (show > 0) {
      for (let q = 0; q < 2; q += 1) {
        const a = q ? this.sDark : this.sPos;
        if (this.sN === 0) {
          a.clearUpdateRanges();
        }
        /* (no ranges, with marks to send, is all of it) */
        if (this.sN < this.ribs) {
          a.addUpdateRange(0, this.shades * a.itemSize * 4);
        }
        a.needsUpdate = true;
      }
    }
  }

  /* The air cleared; the road too, if asked. */
  clear(road = false) {
    this.born.array.fill(-1e6);
    this.n = this.most;
    this.sent = 0;
    this.until = -1;
    this.cloudy = -1;
    this.puffT.length = 0;
    this.rootM.length = 0;
    for (const e of this.ends.values()) {
      e.on = false;
    }
    if (road && this.sMesh) {
      this.sDark.array.fill(0);
      this.sN = this.ribs;
      this.sSent = 0;
    }
  }

  /* The car that is driven, seen from `eye`: nothing is drawn over it. */
  clearOf(x, y, z, hx, hz, eye, roll = 0, pitch = 0) {
    const dx = x - eye[0];
    const dy = y + 0.6 - eye[1];
    const dz = z - eye[2];
    this.see = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const U = this.material.uniforms;
    U.uCar.value.set(x, y + 0.6, z);
    U.uWay.value.set(hx, hz, pitch * hx + roll * hz, pitch * hz - roll * hx);
  }

  /* How the road lies under a car, for a lens that is beside it. */
  leans(hx, hz, roll, pitch) {
    this.material.uniforms.uWay.value.set(hx, hz, pitch * hx + roll * hz, pitch * hz - roll * hx);
    this.lean = 1;
  }

  dispose() {
    this.group.removeFromParent();
    this.mesh.geometry.dispose();
    this.coreMat.dispose();
    this.material.dispose();
    this.map.dispose();
    if (this.sMesh) {
      this.sMesh.geometry.dispose();
      this.sMat.dispose();
    }
  }
}
