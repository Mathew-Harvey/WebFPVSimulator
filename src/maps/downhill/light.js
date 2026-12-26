/*
 * light.js: the light of the two downhill maps. The owner, 2026-12-22, on
 * the first build: "i want it to look much better" and "ensure we optimise
 * for performance". What made a frame of it read as a model and not as a
 * drawing was the light: a shadow map stretched over 160 m, eight
 * centimetres a texel, its edges a stair; three lamps each cut into bands,
 * so a round sleeve came out as facets; and the same grey air at five metres
 * and at three hundred.
 *
 * So on these maps every drawn surface is lit here, in its own program:
 *
 *   ONE EDGE. Only the sun is cut into light and shade. The two fills are
 *   smooth, as air is, so a form has one line across it, the one an artist
 *   would draw, and that line is a pixel wide at any distance.
 *
 *   TWO SHADOW MAPS, and fewer reads than the one before. The near one is
 *   three's own map drawn over 48 m in front of the lens instead of 160
 *   round it, so a texel is two centimetres and not eight. The far one is
 *   the whole course, drawn once under the loading screen because nothing in
 *   it moves, and never again. Both are read as depth textures the GPU
 *   compares and blends itself: nine reads on High and four on Medium where
 *   three's filter took seventeen, and one where the far map answers. The
 *   blend is then cut to an edge, so a shadow is a shape with a clean line
 *   round it, and it follows a leaf's curve and not the map's squares.
 *
 *   LOW HAS SHADOWS TOO, for one read a pixel: the far map alone, which
 *   costs no pass, no draw call and nothing a frame.
 *
 *   A LIT RIM on whatever stands up, so a rider, a pine and a person come
 *   off what is behind them, and AIR with the sun in it: thicker in the
 *   valley, warm toward the sun and cool away from it.
 *
 * For the latency rule: no pass and no target a frame is added, and the
 * shadow pass draws a box a third as wide. Nothing here is solid or reaches
 * the physics.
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
import { quad } from '../../render/glow.js';

/* Half the near map's box, and how far ahead of the lens its middle is. */
const NEAR_HALF = 24;
const NEAR_AHEAD = 15;
/* And how far over and under the middle of a low sun's box things still show:
 * a car, a rail, a man, a road that climbs away. */
const NEAR_OVER = 7;
/* How much of the ground round the course the far map holds, metres. */
const FAR_ROUND = 70;

/*
 * THE TWO SKIES. The first build borrowed the yard's golden hour, whose sky,
 * hills and air are all one pale pink, so a dark pine stood in front of
 * nothing; the second was a clear noon, which is what makes a place look
 * like a model of one. These are late in the day: a low gold sun across the
 * line and never square behind it, so everything has a lit side, a side in
 * cool blue shade and a long shadow, and a rider turning down the hill goes
 * from light to shade and rides into the sun as well as away from it. The
 * owner, 2026-12-22: "lighting is super important to make it look amazing".
 * `air` is the light in the haze on the sun's side.
 */
export const SKIES = {
  /* Where the sun stands is where it reaches the most of the track, 97 in a
   * hundred of its metres, and all of the last one: from the other side of
   * the summit the finish was at the bottom of the gorge's own shadow. */
  dhridge: {
    sun: { color: 0xffd596, intensity: 3.3, at: [-52, 50, -34], soft: 1 },
    fill: { color: 0x7f9cf4, intensity: 0.74, at: [48, 34, 30] },
    bounce: { color: 0xf0b88a, intensity: 0.36, at: [-10, -18, -30] },
    hemi: { sky: 0xb2ccff, ground: 0xbc9880, intensity: 1.3 },
    fog: { color: 0xa9c4e6, near: 1, far: 1.1 },
    sky: {
      top: 0x2566bd, mid: 0x70aee6, haze: 0xffe0b4, bands: 26,
      cloud: 0xfff4e0, cloudOpacity: 0.86, cloudShade: 0xa9b6dc, cloudShadeOpacity: 0.55,
    },
    hills: { far: 0x9dbede, near: 0x7a9fc6 },
    grade: { shadowTint: 0xaab2e4, lightTint: 0xfff6e4, saturation: 1.14, lift: 0.006, vignette: 0.16, warmth: 0.04 },
    air: 0xffcf8e,
  },
  dhsteps: {
    sun: { color: 0xffd08a, intensity: 3.3, at: [-50, 66, 34], soft: 1 },
    fill: { color: 0x9fb0f4, intensity: 0.95, at: [48, 28, -42] },
    bounce: { color: 0xf6b892, intensity: 0.4, at: [10, -18, 40] },
    hemi: { sky: 0xc2d2fa, ground: 0xd2ac92, intensity: 1.42 },
    fog: { color: 0xc3cfec, near: 1, far: 1.1 },
    sky: {
      top: 0x3a78cc, mid: 0x8fc0ea, haze: 0xffd6a4, bands: 26,
      cloud: 0xfff0d8, cloudOpacity: 0.86, cloudShade: 0xcfb2d0, cloudShadeOpacity: 0.55,
    },
    hills: { far: 0xb4c4e4, near: 0x93a6d2 },
    grade: { shadowTint: 0xb8b6e2, lightTint: 0xfff2da, saturation: 1.14, lift: 0.006, vignette: 0.16, warmth: 0.05 },
    air: 0xffc988,
  },
  /* RYUSEI RING (../gtring/): the last hour over a harbour. The sun is low
   * in the south west, over the sea and off the left hand of a car on the
   * start straight, so the straight is all long shadow and lit flank, the
   * climb is side on to it and the run down from the ridge has it full on
   * the paint. */
  gtring: {
    sun: { color: 0xffcf8a, intensity: 3.4, at: [-52, 40, 44], soft: 1 },
    fill: { color: 0xadb8e4, intensity: 1.05, at: [46, 34, -34] },
    bounce: { color: 0xf2b48c, intensity: 0.38, at: [-8, -18, 30] },
    hemi: { sky: 0xd0d6ee, ground: 0xd0b49c, intensity: 1.78 },
    fog: { color: 0xb4c8ea, near: 1, far: 2.5 },
    sky: {
      top: 0x2a68c2, mid: 0x86b4ea, haze: 0xffc0ae, bands: 26,
      cloud: 0xffe6dc, cloudOpacity: 0.88, cloudShade: 0xb6aede, cloudShadeOpacity: 0.55,
    },
    hills: { far: 0xa6bce4, near: 0x8299cc },
    grade: { shadowTint: 0xcac8e0, lightTint: 0xfff4de, saturation: 1.16, lift: 0.006, vignette: 0.16, warmth: 0.05 },
    air: 0xffb890,
  },
  /* THE REAL CIRCUITS (../gtring/circuits.js), each at the hour it is
   * photographed. EIFELWALD, the long lap: an hour after sunrise in high
   * hills, the mist still down in the valleys and the sun coming through
   * the firs as pale as a lemon. */
  gteifel: {
    sun: { color: 0xfff0c6, intensity: 3.5, at: [50, 44, 40], soft: 1 },
    fill: { color: 0xa0bfd8, intensity: 0.94, at: [-46, 34, -34] },
    bounce: { color: 0xd8c39a, intensity: 0.32, at: [8, -18, 30] },
    hemi: { sky: 0xcadce8, ground: 0xa8b098, intensity: 1.58 },
    fog: { color: 0xd3dfdc, near: 1, far: 1.6 },
    /* how thick it lies in the low ground */
    mist: 0.68,
    sky: {
      top: 0x6f9dba, mid: 0xb6cfda, haze: 0xfbf1d6, bands: 26,
      cloud: 0xfff6e8, cloudOpacity: 0.9, cloudShade: 0xa6bcc4, cloudShadeOpacity: 0.6,
    },
    hills: {
      far: 0xa9c4c8, near: 0x6f9698, rides: true,
      shape: {
        far: { h: 40, y: -6, bumps: [2, 3, 5, 8, 13, 19], phase: 0.7 },
        near: { h: 34, y: -6, bumps: [2, 4, 7, 11, 23, 41, 67], phase: 0 },
      },
    },
    grade: { shadowTint: 0xb2c8dc, lightTint: 0xfff8e0, saturation: 1.08, lift: 0.006, vignette: 0.16, warmth: 0.04 },
    air: 0xfff0be,
  },
  /* THE SHORT LAP up there is raced at one in the afternoon, under the thin
   * high cloud there nearly always is: white light from overhead, short grey
   * shade, a sky with more milk in it than blue. */
  gteifelgp: {
    sun: { color: 0xfffaf0, intensity: 3.7, at: [38, 62, 30], soft: 1 },
    fill: { color: 0xb4c2e2, intensity: 0.96, at: [-46, 34, -34] },
    bounce: { color: 0xd8c39a, intensity: 0.32, at: [8, -18, 30] },
    hemi: { sky: 0xdde4f0, ground: 0xb4b2a4, intensity: 1.72 },
    fog: { color: 0xd6dde6, near: 1, far: 2.8 },
    /* how thick it lies in the low ground */
    mist: 0.2,
    sky: {
      top: 0x7ba4d2, mid: 0xbcd3ea, haze: 0xf1f4f6, bands: 26,
      cloud: 0xffffff, cloudOpacity: 0.98, cloudShade: 0xb2bccd, cloudShadeOpacity: 0.7, streak: 0.7,
    },
    hills: {
      far: 0xb4c4d8, near: 0x7f98ae, rides: true,
      shape: {
        far: { h: 40, y: -6, bumps: [2, 3, 5, 8, 13, 19], phase: 0.7 },
        near: { h: 34, y: -6, bumps: [2, 4, 7, 11, 23, 41, 67], phase: 0 },
      },
    },
    grade: { shadowTint: 0xc0c4d6, lightTint: 0xfffdf8, saturation: 1.12, lift: 0.006, vignette: 0.16, warmth: 0.0 },
    air: 0xf6f6f2,
  },
  /* PARCO VELOCE: the end of a September afternoon in a royal park, gold on
   * the chestnuts and the dust of the plain in the air, so that even the sky
   * is more gold than blue. */
  gtparco: {
    sun: { color: 0xffcc84, intensity: 3.85, at: [-54, 38, 38], soft: 1 },
    fill: { color: 0xb0b6e6, intensity: 1.0, at: [46, 34, -34] },
    bounce: { color: 0xf0b880, intensity: 0.4, at: [-8, -18, 30] },
    hemi: { sky: 0xcad6f4, ground: 0xcab894, intensity: 1.52 },
    fog: { color: 0xe6d3ae, near: 1, far: 2.5 },
    sky: {
      top: 0x5a90b8, mid: 0xc8cdb8, haze: 0xffd08a, bands: 26,
      cloud: 0xfff0c8, cloudOpacity: 0.82, cloudShade: 0xd6b4a4, cloudShadeOpacity: 0.5,
    },
    hills: {
      far: 0xc6bcc0, near: 0xa8a48e, rides: true,
      /* mountains to the north, far off, over a plain with woods on it */
      shape: {
        far: { h: 46, y: -14, bumps: [5, 9, 14, 21, 29, 37], phase: 1.3, to: [-0.99, 0.11], lean: 0.9 },
        near: { h: 11, y: -3, bumps: [3, 11, 23, 37, 53, 71], phase: 0.4 },
      },
    },
    grade: { shadowTint: 0xc8b8d8, lightTint: 0xfff5e0, saturation: 1.16, lift: 0.006, vignette: 0.16, warmth: 0.06 },
    air: 0xffc67c,
  },
  /* ARDENNES: the rain has just gone through. Dark blue cloud over the
   * firs, white sun under it, and everything very green. */
  gtardennes: {
    sun: { color: 0xfff4da, intensity: 4.05, at: [44, 46, 48], soft: 1 },
    fill: { color: 0x8fa6e4, intensity: 1.0, at: [-46, 34, -34] },
    bounce: { color: 0xb8c49c, intensity: 0.3, at: [8, -18, 30] },
    hemi: { sky: 0xb2c4e8, ground: 0x94a488, intensity: 1.38 },
    fog: { color: 0xabbdd2, near: 1, far: 2.3 },
    mist: 0.36,
    sky: {
      top: 0x2b415e, mid: 0x5d7892, haze: 0xf4ecc6, bands: 26,
      cloud: 0xf6f1e6, cloudOpacity: 0.98, cloudShade: 0x4a5a78, cloudShadeOpacity: 0.92, streak: 0.85, heapShade: 0x56678a,
    },
    hills: {
      far: 0x8fa9c8, near: 0x5f7fa2, rides: true,
      shape: {
        far: { h: 44, y: -6, bumps: [2, 3, 5, 8, 12, 18], phase: 2.9 },
        near: { h: 36, y: -6, bumps: [2, 4, 7, 12, 25, 43, 69], phase: 1.4 },
      },
    },
    grade: { shadowTint: 0xb0c2e8, lightTint: 0xfffaea, saturation: 1.15, lift: 0.004, vignette: 0.18, warmth: 0.02 },
    air: 0xfff0ca,
  },
  /* REIHO SPEEDWAY: a clear cold morning in winter. The sun is not long up
   * in the east, down the length of the straight at one's back, the grass
   * is straw, and the air is so clean that the mountain at the end of the
   * straight has an edge. */
  gtreiho: {
    sun: { color: 0xfff4e2, intensity: 3.9, at: [-20, 29, -49], soft: 1 },
    fill: { color: 0x8caef2, intensity: 0.92, at: [20, 34, 44] },
    bounce: { color: 0xead0a0, intensity: 0.36, at: [6, -18, 30] },
    hemi: { sky: 0xbcd4fa, ground: 0xc6b48e, intensity: 1.46 },
    fog: { color: 0xcfd5d0, near: 1, far: 3.4 },
    sky: {
      top: 0x3a86dc, mid: 0xa6d6fa, haze: 0xeef2ff, bands: 26,
      cloud: 0xfffaf0, cloudOpacity: 0.86, cloudShade: 0xa6bce6, cloudShadeOpacity: 0.55,
    },
    hills: {
      far: 0x93b3dc, near: 0x7590ae, rides: true,
      shape: {
        far: { h: 74, y: -6, bumps: [3, 5, 8, 11, 17, 23, 31], phase: 2.2 },
        near: { h: 30, y: -6, bumps: [2, 5, 9, 13, 19, 27, 38], phase: 1.1 },
      },
    },
    grade: { shadowTint: 0xa8c0f6, lightTint: 0xfff9ea, saturation: 1.16, lift: 0.004, vignette: 0.16, warmth: 0.0 },
    air: 0xfff4da,
  },
  /* MOUNT BANKSIA: the middle of a hot afternoon with nothing in the sky.
   * The sun is high and hard, the shade under the gums is blue, and so is
   * everything on the far side of the valley. */
  gtmount: {
    sun: { color: 0xfff5e0, intensity: 4.1, at: [34, 40, 29], soft: 1 },
    fill: { color: 0x84aef6, intensity: 0.9, at: [-38, 34, -32] },
    bounce: { color: 0xe2b88c, intensity: 0.38, at: [-8, -18, -28] },
    hemi: { sky: 0xbcd8ff, ground: 0xbaaa88, intensity: 1.42 },
    /* the haze over dry paddocks is dust and grass seed: a blue one laid a
     * lake in the valley */
    fog: { color: 0xc8cfb4, near: 1, far: 4.6 },
    sky: {
      top: 0x1658c0, mid: 0x5ea8f0, haze: 0xe0eef4, bands: 26,
      cloud: 0xffffff, cloudOpacity: 0.84, cloudShade: 0xaec6ea, cloudShadeOpacity: 0.5,
    },
    hills: {
      /* blue ranges, and in front of them the near side of the valley, which
       * is paddocks and not water */
      far: 0x86a8d6, near: 0x9db08c, rides: true,
      shape: {
        far: { h: 46, y: -4, bumps: [2, 3, 5, 8, 12, 17, 23], phase: 0.4 },
        near: { h: 26, y: -8, bumps: [2, 3, 6, 9, 14, 21, 29], phase: 2.6 },
      },
    },
    grade: { shadowTint: 0xaec2ee, lightTint: 0xfffbee, saturation: 1.18, lift: 0.004, vignette: 0.16, warmth: 0.03 },
    air: 0xffefca,
  },
  /* GOLDEN RIDGE: the hour the hills are named for. Dry grass gone to gold
   * from one side, the oaks black green against it, and a haze come in off
   * the sea to the west, which is where the sun is. */
  gtridge: {
    sun: { color: 0xffdca6, intensity: 3.9, at: [43, 23, 36], soft: 1 },
    fill: { color: 0x9cb0ee, intensity: 0.96, at: [-44, 34, -36] },
    bounce: { color: 0xf4be7e, intensity: 0.46, at: [-8, -18, -28] },
    hemi: { sky: 0xc4d2f8, ground: 0xceb68e, intensity: 1.46 },
    fog: { color: 0xc2cce6, near: 1, far: 2.7 },
    sky: {
      top: 0x2868c6, mid: 0x84b8ec, haze: 0xffdaa6, bands: 26,
      cloud: 0xfff0d2, cloudOpacity: 0.84, cloudShade: 0xc4aed2, cloudShadeOpacity: 0.5,
    },
    hills: {
      far: 0xa6b2d6, near: 0x9c7d58, rides: true,
      shape: {
        far: { h: 34, y: -6, bumps: [2, 3, 5, 7, 11, 16], phase: 1.7 },
        near: { h: 40, y: -10, bumps: [3, 5, 7, 10, 13], phase: 0.6 },
      },
    },
    grade: { shadowTint: 0xb6bcee, lightTint: 0xfff5e0, saturation: 1.17, lift: 0.005, vignette: 0.16, warmth: 0.04 },
    air: 0xffcc88,
  },
  /* GRANDE NUIT: the last of the light. The sun is on the edge of the
   * plain, the sky over it is orange and the rest has gone to violet, and
   * every car has its lamps on: `night` and `beam` are what ../gtring/hours.js
   * asks of its own dusk. `day` is what its other hours need put back, which
   * take the rest of a sky from here. */
  gtnuit: {
    sun: { color: 0xffb478, intensity: 3.5, at: [-27, 12, 52], soft: 1 },
    fill: { color: 0x7082da, intensity: 0.88, at: [28, 34, -46] },
    bounce: { color: 0xa67c98, intensity: 0.28, at: [6, -18, -30] },
    hemi: { sky: 0x98a4dc, ground: 0x7c6a72, intensity: 1.36 },
    fog: { color: 0xa08cb8, near: 1, far: 2.8 },
    sky: {
      top: 0x2c3c8e, mid: 0xa07ab8, haze: 0xffb068, bands: 52,
      cloud: 0xffa88a, cloudOpacity: 0.86, cloudShade: 0x665a9e, cloudShadeOpacity: 0.7,
    },
    hills: {
      far: 0x8c78a8, near: 0x4a4270, rides: true,
      shape: {
        far: { h: 15, y: -4, bumps: [2, 5, 9, 14, 22, 31], phase: 0.9 },
        near: { h: 9, y: -3, bumps: [3, 11, 23, 37, 53, 71], phase: 2.0 },
      },
    },
    grade: { shadowTint: 0xa4a4dc, lightTint: 0xffecd6, saturation: 1.12, lift: 0.006, vignette: 0.2, warmth: 0.05 },
    air: 0xff9858,
    night: 0.75,
    beam: 2.1,
    day: { hemi: { ground: 0xa8a88c }, sky: { bands: 26 }, grade: { vignette: 0.16, lift: 0.004 } },
  },
};

const SKY_OUT = 'gl_FragColor = vec4( col, 1.0 );';
const TINT_KEY = /^celTint_[0-9a-f]{6}$/;
const CEL_LINE = 'vec3 irradiance = celBand * mix( uShadowTint, vec3( 1.0 ), celBand ) * directLight.color;';
const PLAIN_LINE = 'vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;';

const vertHead = (tier) => `
varying vec4 vDhFar;
uniform mat4 uDhFarM;
uniform float uDhDrift;
uniform vec2 uDhLean;
uniform vec3 uDhSun;
${tier === 'low' ? `varying vec2 vDhAir;
uniform vec4 uDhAir;
#ifdef USE_FOG
uniform float fogNear;
uniform float fogFar;
#endif` : 'varying vec3 vDhW;'}
`;
const vertBody = (tier) => `
  {
    vec4 dhW4 = vec4( transformed, 1.0 );
    vec3 dhWn = objectNormal;
    #ifdef USE_INSTANCING
      dhW4 = instanceMatrix * dhW4;
      dhWn = mat3( instanceMatrix ) * dhWn;
    #endif
    dhW4 = modelMatrix * dhW4;
    dhWn = normalize( mat3( modelMatrix ) * dhWn );
    ${tier === 'low' ? `#ifdef USE_FOG
    ${AIR('dhW4.xyz', '-mvPosition.z')}
    vDhAir = vec2( dhG, dhA );
    #endif` : 'vDhW = dhW4.xyz;'}
    vDhFar.xyz = ( uDhFarM * vec4( dhW4.xyz + dhWn * 0.14, 1.0 ) ).xyz;
    /* CLOUDS GO OVER: whether the sun is out here. They are a hundred
     * metres across, so the corners know enough. */
    vec2 dhC = dhW4.xz - dhW4.y * uDhLean;
    vDhFar.w = sin( dhC.x * 0.026 + uDhDrift ) * sin( dhC.y * 0.021 - uDhDrift * 0.6 )
      + 0.5 * sin( dhC.x * 0.047 - dhC.y * 0.036 + uDhDrift * 1.7 );
    /* and not on the far hills: their corners are further apart than the
     * clouds are, so one corner in the shade was a smudge on a ridge */
    vDhFar.w += 0.005 * max( 0.0, - mvPosition.z - 260.0 );
  }
`;

const fragHead = (tier, near, far, soft) => `
varying ${tier === 'low' ? 'vec2 vDhAir' : 'vec3 vDhW'};
varying vec4 vDhFar;
uniform vec3 uDhSun;
uniform vec3 uDhSunAir;
uniform vec4 uDhAir;
uniform float uDhRim;
uniform float uDhGloss;
uniform float uDhLine;
${near ? 'uniform highp sampler2DShadow uDhNear;\nuniform float uDhNearPx;' : ''}
${far ? 'uniform highp sampler2DShadow uDhFarMap;\nuniform float uDhFarPx;' : ''}
/* the map's shadow in this pixel, and what the sun gives it */
float dhSunlit = 1.0;
float dhKey = 1.0;
float dhCut( float s ) {
  float w = clamp( fwidth( s ) * 0.75, 0.07, 0.5 );
  return smoothstep( 0.5 - w, 0.5 + w, s );
}
${far ? `
float dhFarAt( vec3 c ) {
  vec2 e = abs( c.xy - 0.5 );
  float away = smoothstep( 0.47, 0.5, max( e.x, e.y ) );
  ${tier === 'low' ? 'float s = texture( uDhFarMap, c );' : `vec2 o = vec2( 0.75, -0.75 ) * uDhFarPx;
  float s = 0.25 * ( texture( uDhFarMap, c + vec3( o.xx, 0.0 ) ) + texture( uDhFarMap, c + vec3( o.xy, 0.0 ) )
    + texture( uDhFarMap, c + vec3( o.yx, 0.0 ) ) + texture( uDhFarMap, c + vec3( o.yy, 0.0 ) ) );`}
  return max( s, away );
}` : ''}
${near ? `
/* Four reads round the place, each the GPU's own blend of four. It was nine
 * on High, but the edge is cut hard afterwards, so nobody saw the rest. */
float dhNearAt( vec3 c ) {
  vec2 o = vec2( 0.75, -0.75 ) * uDhNearPx;
  return 0.25 * ( texture( uDhNear, c + vec3( o.xx, 0.0 ) ) + texture( uDhNear, c + vec3( o.xy, 0.0 ) )
    + texture( uDhNear, c + vec3( o.yx, 0.0 ) ) + texture( uDhNear, c + vec3( o.yy, 0.0 ) ) );
}` : ''}
${soft ? `
/* Four reads as those are, but set and weighed so that together they are one
 * smooth hump four texels wide. Read alike, the hard edge cut out of them ran
 * in steps, and on the ground at a rider's own lens each was a hand high. */
float dhSoft( highp sampler2DShadow m, vec3 c, float px ) {
  vec2 p = c.xy / px - 0.5;
  vec2 f = fract( p );
  p -= f;
  vec2 g = 1.0 - f;
  vec2 w0 = g * g * g;
  vec2 w1 = 4.0 - 3.0 * f * f * ( 1.0 + g );
  vec2 w3 = f * f * f;
  vec2 a = ( w0 + w1 ) / 6.0;
  vec4 at = vec4( p - 0.5 + w1 / ( w0 + w1 ), p + 1.5 + w3 / ( 6.0 - w0 - w1 ) ) * px;
  return mix(
    mix( texture( m, vec3( at.zw, c.z ) ), texture( m, vec3( at.xw, c.z ) ), a.x ),
    mix( texture( m, vec3( at.zy, c.z ) ), texture( m, vec3( at.xy, c.z ) ), a.x ), a.y );
}` : ''}
/* facing is how square a face is to the sun: one turned away is in shade
 * already, and the map is not read to be told so. */
float dhShade( vec4 sc, float bias, float facing ) {
  float s = 0.0;
  if ( facing > -0.02 ) {
  s = 1.0;
  ${near ? `
  vec3 c = sc.xyz / sc.w;
  c.z += bias;
  vec2 e = abs( c.xy - 0.5 );
  float out1 = c.z > 1.0 ? 1.0 : smoothstep( 0.45, 0.49, max( e.x, e.y ) );
  ${far ? `if ( out1 < 1.0 ) s = ${soft ? 'dhSoft( uDhNear, c, uDhNearPx )' : 'dhNearAt( c )'};
  if ( out1 > 0.0 ) s = mix( s, dhFarAt( vDhFar.xyz ), out1 );` : 's = mix( dhNearAt( c ), 1.0, out1 );'}` : (far ? 's = dhFarAt( vDhFar.xyz );' : '')}
  }
  return dhCut( s ) * mix( 0.3, 1.0, smoothstep( -0.95, -0.62, vDhFar.w ) );
}
`;

/* The sun is cut, the fills are not. `band` is how dark the shade side is,
 * the ramp's own 0.376 a little deeper, because a cast shadow and the turned
 * away side of a thing are one tone here, as they are in ink. */
const LAMP = `
    float dhNL = dot( geometryNormal, directLight.direction );
    float dhWd = clamp( fwidth( dhNL ) * 0.8, 0.012, 0.3 );
    dhKey = smoothstep( 0.05 - dhWd, 0.05 + dhWd, dhNL ) * dhSunlit;
    vec3 dhBand = vec3( mix( 0.36, 1.0, dhKey ) );
    vec3 irradiance = dhBand * mix( DH_TINT, vec3( 1.0 ), dhBand ) * directLight.color;
    /* where light turns into shade it is warmer than either */
    irradiance *= mix( vec3( 1.0 ), vec3( 1.16, 0.9, 0.7 ), 4.0 * dhKey * ( 1.0 - dhKey ) );
    /* the fills in the sun's own turn of the loop, which then goes round
     * once: they are two dot products, and a turn each was most of a lamp */
    #if NUM_DIR_LIGHTS > 1
      irradiance += directionalLights[ 1 ].color * ( 0.42 + 0.5 * dot( geometryNormal, directionalLights[ 1 ].direction ) );
    #endif
    #if NUM_DIR_LIGHTS > 2
      irradiance += directionalLights[ 2 ].color * ( 0.42 + 0.5 * dot( geometryNormal, directionalLights[ 2 ].direction ) );
    #endif`;

/* What is laid over the lit colour: an outline, a rim and a shine for what asked for one. Low goes without the last two. */
const after = ({ line, rim, gloss }) => `
  {
    ${line || rim || gloss ? `vec3 dhVd = normalize( vViewPosition );
    float dhEdge = clamp( dot( normal, dhVd ), 0.0, 1.0 );` : ''}
    ${line ? `/* a line inside a round thing's own edge, for whoever is drawn by hand:
     * an arm across a body gets its outline there, where no depth jumps */
    outgoingLight *= 1.0 - uDhLine * ( 1.0 - smoothstep( 0.17, 0.17 + max( 0.05, fwidth( dhEdge ) ), dhEdge ) );` : ''}
    ${rim || gloss ? 'vec3 dhNw = inverseTransformDirection( normal, viewMatrix );' : ''}
    ${rim ? `/* the rim: on what stands up, on the side the light is */
    float dhUp = 1.0 - smoothstep( 0.6, 0.9, dhNw.y );
    float dhSide = smoothstep( -0.35, 0.35, dot( dhNw, uDhSun ) );
    float dhR = ( 1.0 - smoothstep( 0.28, 0.42, dhEdge ) ) * dhUp * dhSide * uDhRim * ( 0.3 + 0.7 * dhSunlit );
    outgoingLight += dhR * ( diffuseColor.rgb * 0.75 + 0.1 ) * vec3( 1.0, 0.86, 0.66 );` : ''}
    ${gloss ? `/* the shine: a hard little shape where the sun would be */
    vec3 dhH = normalize( uDhSun + inverseTransformDirection( dhVd, viewMatrix ) );
    float dhS = pow( clamp( dot( dhNw, dhH ), 0.0, 1.0 ), 60.0 );
    outgoingLight += smoothstep( 0.35, 0.5, dhS ) * uDhGloss * dhKey * vec3( 1.0, 0.95, 0.84 );` : ''}
  }
`;

/* How much air is in front of a place, and how much of the sun is in it.
 * It changes over tens of metres, so on Low the corners work it out and the
 * pixels only mix. */
export const AIR = (at, depth) => `
    vec3 dhDir = normalize( ${at} - cameraPosition );
    float dhG = clamp( dot( dhDir, uDhSun ), 0.0, 1.0 );
    dhG = dhG * dhG * ( 0.35 + 0.6 * dhG );
    float dhFar = smoothstep( fogNear, fogFar, ${depth} );
    /* the valley holds more air than the hill does */
    float dhLow = 1.0 - smoothstep( uDhAir.x, uDhAir.y, ${at}.y );
    float dhA = clamp( dhFar * 0.92 + dhLow * uDhAir.z * smoothstep( 25.0, 190.0, ${depth} )
      + 0.3 * dhG * smoothstep( 4.0, 90.0, ${depth} ), 0.0, uDhAir.w );`;
const fog = (tier) => `
#ifdef USE_FOG
  {
    ${tier === 'low' ? 'float dhG = vDhAir.x;\n    float dhA = vDhAir.y;' : AIR('vDhW', 'vFogDepth')}
    gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, uDhSunAir, dhG ), dhA );
  }
#endif
`;

/*
 * THE LAST PASSES, on this pipeline's own copies. The grade gets a curve,
 * darks down and lights up round the middle, which is most of what "washed
 * out" was; and on High the smoothing pass, which already holds each pixel's
 * four corners, gives back the edge its smoothing takes, for four adds.
 *
 * The curve turns over and falls below nought past one and a half, so what is
 * brighter than white is left as it came: the new art style's sun is, and it
 * lost its red to the curve and stood over Hoshizaka the green of mint.
 */
const SATURATE = 'c = mix( vec3( l ), c, uSaturation );';
const INKED = 'gl_FragColor = vec4( mix( col, line, clamp( edge, 0.0, 1.0 ) ), 1.0 );';
export const GRASS_CODE = 0.1;
/*
 * WHERE A WOOD LETS THE SUN DOWN. A tree's shadow is drawn with a solid shape,
 * so under a stand of them the ground was one flat dark from edge to edge, and
 * no wood is. There are holes in it, the same ones through every tree between
 * a place and the sun because they are laid out as the sun sees them: some a
 * hand across and some a stride, close together here and none there, one
 * square of them FLECK_WIDE across and the same again beside it.
 *
 * Nothing is asked of a pixel of the picture: the holes are in the shadow
 * maps. Nor of a pixel of the near map, which is drawn every frame: a test in
 * its shader put a tenth on a frame. There they are flat shapes of their own,
 * drawn straight after the trees and before anything else that casts, that
 * put back what the map is cleared to (fleckMesh). The far map is drawn now
 * and then and a part at a time, and reads them off a picture.
 */
const FLECK_WIDE = 30;
/* Sides to one, by how big it is: a small one is a dot, and a stride across
 * with eight of them it was a paving stone. The boughs bite into its edge. */
const FLECK_SIDES = [6, 8, 22];
let flecks = null;
function flecksOf() {
  if (flecks) {
    return flecks;
  }
  let seed = 4127;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const wave = (Math.PI * 2) / FLECK_WIDE;
  const spots = [];
  for (let i = 0; i < 1600 && spots.length < 236; i += 1) {
    const [x, y] = [rnd() * FLECK_WIDE, rnd() * FLECK_WIDE];
    if (rnd() > 0.42 + 0.5 * Math.sin(wave * x + 1.1 * Math.sin(wave * y)) * Math.sin(wave * y + 0.9)) {
      continue;
    }
    const big = 0.16 + 0.84 * rnd();
    const r = big < 0.5 ? 0.16 + 0.2 * rnd() : (big < 0.9 ? 0.35 + 0.4 * rnd() : 0.8 + 0.5 * rnd());
    const [long, turn] = [1 + 0.9 * rnd(), rnd() * Math.PI];
    const ring = [];
    const sides = FLECK_SIDES[big < 0.5 ? 0 : (big < 0.9 ? 1 : 2)];
    let lobe = 0.9;
    for (let k = 0; k < sides; k += 1) {
      const t = ((k + (sides > 8 ? 0.8 * (rnd() - 0.5) : 0)) / sides) * Math.PI * 2;
      if (sides > 8) {
        lobe += (0.97 - lobe) * 0.4 + (rnd() - 0.5) * 0.4;
      }
      const out = r * (sides > 8 ? lobe * (k % 2 ? 0.74 : 1.12) : 0.72 + 0.5 * rnd());
      const [u, v] = [Math.cos(t) * out * long, Math.sin(t) * out];
      ring.push([x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]);
    }
    spots.push(ring);
  }
  /* the picture of them, a channel, each a fan filled by whole dots */
  const n = 512;
  const d = new Uint8Array(n * n * 4);
  const k = n / FLECK_WIDE;
  for (const ring of spots) {
    const xs = ring.map((q) => q[0] * k);
    const ys = ring.map((q) => q[1] * k);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y += 1) {
      for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x += 1) {
        let inside = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
          if ((ys[i] > y + 0.5) !== (ys[j] > y + 0.5) && x + 0.5 < ((xs[j] - xs[i]) * (y + 0.5 - ys[i])) / (ys[j] - ys[i]) + xs[i]) {
            inside = !inside;
          }
        }
        if (inside) {
          d[((((y % n) + n) % n) * n + (((x % n) + n) % n)) * 4] = 255;
        }
      }
    }
  }
  const map = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  flecks = { spots, map };
  return flecks;
}
/* the two ways across the sun's light, for whoever lays them out */
const FLECK_AXES = `vec3 dhFx = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uDhSun ) );
  vec3 dhFy = cross( uDhSun, dhFx );`;

/* The near map's: `from` is the uniform that says where the sun is, and
 * `plain` any material, because this is in no picture. */
export function fleckMesh(from, plain) {
  const pos = [];
  /* each corner once: this is drawn every frame, nine times over */
  const index = [];
  for (const ring of flecksOf().spots) {
    const n = pos.length / 3;
    ring.forEach((q) => pos.push(...q, 0));
    if (ring.length > 8) {
      /* one with bites in it, from its middle */
      pos.push(ring.reduce((a, q) => a + q[0], 0) / ring.length, ring.reduce((a, q) => a + q[1], 0) / ring.length, 0);
      ring.forEach((q, k) => index.push(n + ring.length, n + k, n + ((k + 1) % ring.length)));
      continue;
    }
    for (let k = 1; k < ring.length - 1; k += 1) {
      index.push(n, n + k, n + k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, depthFunc: THREE.AlwaysDepth });
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.uDhSun = from;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uDhSun;')
      .replace('#include <project_vertex>', `${FLECK_AXES}
  /* three squares by three round the middle of what the map sees */
  vec3 dhMid = -( transpose( mat3( viewMatrix ) ) * viewMatrix[ 3 ].xyz );
  vec2 dhAt = ( floor( vec2( dot( dhMid, dhFx ), dot( dhMid, dhFy ) ) / ${FLECK_WIDE.toFixed(1)} ) + vec2( gl_InstanceID % 3, gl_InstanceID / 3 ) - 1.0 ) * ${FLECK_WIDE.toFixed(1)} + position.xy;
  vec4 mvPosition = viewMatrix * vec4( dhFx * dhAt.x + dhFy * dhAt.y + uDhSun * dot( dhMid, uDhSun ), 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  gl_Position.z = gl_Position.w * 0.99999;`);
  };
  depth.customProgramCacheKey = () => 'dhFlecks';
  const m = new THREE.InstancedMesh(g, plain, 9);
  m.name = 'sun flecks boards';
  m.frustumCulled = false;
  m.castShadow = true;
  m.customDepthMaterial = depth;
  m.matrixAutoUpdate = false;
  /* none of it but while the shadow is drawn */
  m.count = 0;
  m.onBeforeShadow = () => {
    m.count = 9;
  };
  m.onAfterShadow = () => {
    m.count = 0;
  };
  m.userData.dispose = () => {
    g.dispose();
    depth.dispose();
  };
  return m;
}
/* And a dug trail's own (real/paint.js): under the comic layer's codes. */
export const DIRT_CODE = 0.18;
const SMOOTHED = 'gl_FragColor = vec4( ( lB < lMin || lB > lMax ) ? rgbA : rgbB, 1.0 );';
export function gradeOf(post, sky) {
  const g = post && post.grade && post.grade.mat;
  if (g) {
    g.uniforms.uSaturation.value = sky.grade.saturation;
    g.uniforms.uLift.value = sky.grade.lift;
    if (g.fragmentShader.includes(SATURATE)) {
      g.fragmentShader = g.fragmentShader.replace(SATURATE, `c = max( c, vec3( 0.0 ) );
      ${sky.grade.open ? `/* the darks opened, and what is ink left as it is: a trail in the
       * shade of a wood was as dark as the lines drawn round it */
      { float dhD = dot( c, vec3( 0.3, 0.55, 0.15 ) ); c *= 1.0 + ${sky.grade.open.toFixed(2)} * smoothstep( 0.002, 0.01, dhD ) * ( 1.0 - smoothstep( 0.014, 0.075, dhD ) ); }` : ''}
      { vec3 dhC = sqrt( c ); c = mix( dhC, dhC * dhC * ( 3.0 - 2.0 * dhC ), 0.24 * step( dhC, vec3( 1.0 ) ) ); c *= c; }
      ${SATURATE}`);
      g.needsUpdate = true;
    }
  }
  const f = post && post.fxaa && post.fxaa.mat;
  if (f && f.fragmentShader.includes(SMOOTHED)) {
    f.fragmentShader = f.fragmentShader.replace(SMOOTHED, `vec3 dhO = ( lB < lMin || lB > lMax ) ? rgbA : rgbB;
      vec3 dhB = ( cNW + cNE + cSW + cSE ) * 0.25;
      gl_FragColor = vec4( clamp( dhO + clamp( ( dhO - dhB ) * 0.5, -0.09, 0.09 ), 0.0, 1.0 ), 1.0 );`);
    f.needsUpdate = true;
  }
  /*
   * GRASS IS NOT INKED. A pen round every blade is a black hedge, so the
   * plants write a code of their own in the scene's alpha (GRASS_CODE), the
   * channel the comic layer's codes are already in, and the pen lifts where
   * it, or a neighbour it would be drawing round, is one.
   */
  const pen = post && post.ink && post.ink.mat;
  if (pen && pen.fragmentShader.includes(INKED)) {
    pen.fragmentShader = pen.fragmentShader.replace(INKED, `if ( edge > 0.02 ) {
        ivec2 dhQ = ivec2( vUv * vec2( textureSize( tDiffuse, 0 ) ) );
        vec4 dhR = vec4( texelFetch( tDiffuse, dhQ + ivec2( 2, 0 ), 0 ).a, texelFetch( tDiffuse, dhQ - ivec2( 2, 0 ), 0 ).a,
          texelFetch( tDiffuse, dhQ + ivec2( 0, 2 ), 0 ).a, texelFetch( tDiffuse, dhQ - ivec2( 0, 2 ), 0 ).a );
        float dhC = texelFetch( tDiffuse, dhQ, 0 ).a;
        float dhG = min( dhC, min( min( dhR.x, dhR.y ), min( dhR.z, dhR.w ) ) );
        /* NOR IS A BUMP IN A TRAIL. Each stands a hand over the one behind
         * it, and from low down that is a line a bump, all the way to the
         * corner: a hill of them was a page of hatching. A crest with a drop
         * past it is still drawn. */
        vec4 dhD = abs( dhR - ${DIRT_CODE.toFixed(2)} );
        float dhB = abs( dhC - ${DIRT_CODE.toFixed(2)} ) + dhD.x + dhD.y + dhD.z + dhD.w;
        /* AND UNDER DUST IT IS STILL A TRAIL. A puff over it takes its share
         * of the code, so the ground was no dirt that the pen knew of and a
         * landing had a black line a bump, right across the trail: every tap
         * under dirt's own number, and one that is neither dirt nor grass. */
        vec4 dhO = min( dhD, abs( dhR - ${GRASS_CODE.toFixed(2)} ) );
        bool dhU = max( dhC, max( max( dhR.x, dhR.y ), max( dhR.z, dhR.w ) ) ) < ${(DIRT_CODE + 0.01).toFixed(2)} && max( max( dhO.x, dhO.y ), max( dhO.z, dhO.w ) ) > 0.004;
        if ( dhB < 0.02 || dhU ) {
          float gap = max( max( abs( dl - dc ), abs( dr - dc ) ), max( abs( du - dc ), abs( dd - dc ) ) ) / dc;
          edge *= mix( 0.0, 1.0, smoothstep( 0.16, 0.5, gap ) );
        }
        if ( dhG < ${(GRASS_CODE + 0.04).toFixed(2)} ) edge *= 0.14;
      }
      ${INKED}`);
    /* THE PEN'S REACH IS WHOLE PIXELS. It was one and a half, and a depth
     * is read to the nearest: on some rows that came out as two up and one
     * down, which reads as a bend in ground that has none, and drew the
     * trail in faint stripes from the wheel to the first corner. */
    pen.fragmentShader = pen.fragmentShader.replace('vec2 t = uTexel * uThickness;', 'vec2 t = uTexel * floor( uThickness + 0.5 );');
    pen.needsUpdate = true;
  }
  /* the pen is lifted before the air has taken what it outlines */
  const k = post && post.ink && post.ink.mat && post.ink.mat.uniforms;
  if (k && k.uFadeEnd) {
    k.uFadeStart.value = 45;
    k.uFadeEnd.value = 210;
  }
}

/*
 * AND THE MOON, for a clear night (./hours.js): a disc with grey seas in one
 * flat tone and a ring of light round it, and the stars, which are drawn and
 * not scattered: small round ones, and here and there a big one with four
 * points as ink would have it. They go out toward the horizon and round the
 * moon. In the sky's pixels and at night only.
 */
const STARS = `{
          vec3 dhV = normalize( vDir );
          float dhS = max( dot( dhV, uDhSun ), 0.0 );
          vec2 dhP = dhV.xz / ( 1.0 + max( dhV.y, 0.0 ) ) * 46.0;
          vec2 dhC = floor( dhP );
          vec3 dhH = fract( sin( vec3( dot( dhC, vec2( 127.1, 311.7 ) ), dot( dhC, vec2( 269.5, 183.3 ) ), dot( dhC, vec2( 419.2, 371.9 ) ) ) ) * 43758.5453 );
          vec2 dhF = abs( dhP - dhC - 0.2 - 0.6 * dhH.xy );
          float dhBig = step( 0.972, dhH.z );
          float dhR = dhBig > 0.5 ? sqrt( dhF.x ) + sqrt( dhF.y ) : length( dhF ) * 4.2;
          float dhStar = step( 0.62, dhH.z ) * ( 1.0 - smoothstep( 0.26, 0.4, dhR / ( 0.55 + 0.8 * fract( dhH.z * 13.7 ) + 0.4 * dhBig ) ) );
          dhStar *= smoothstep( 0.06, 0.4, dhV.y ) * ( 1.0 - smoothstep( 0.9, 0.99, dhS ) );
          col = mix( col, vec3( 0.86, 0.92, 1.0 ), dhStar * ( 0.45 + 0.55 * dhH.y ) );
          float dhA = dhS * dhS;
          dhA *= dhA;
          col = mix( col, uDhWarm, clamp( dhA * dhA * 0.2 + smoothstep( 0.978, 0.98, dhS ) * 0.1 + smoothstep( 0.988, 0.9895, dhS ) * 0.14, 0.0, 0.5 ) );
          /* about the middle of the disc, across and up, 1 at its edge */
          vec3 dhX = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uDhSun ) );
          vec2 dhQ = vec2( dot( dhV, dhX ), dot( dhV, cross( uDhSun, dhX ) ) ) / 0.085;
          float dhSea = min( min( length( dhQ - vec2( 0.3, 0.3 ) ) - 0.3, length( dhQ - vec2( -0.16, 0.42 ) ) - 0.24 ), length( dhQ - vec2( 0.3, -0.3 ) ) - 0.2 );
          col = mix( col, vec3( 0.98, 0.98, 0.9 ) * ( 0.76 + 0.24 * smoothstep( -0.03, 0.03, dhSea ) ), step( 0.5, dhS ) * ( 1.0 - smoothstep( 0.96, 1.0, length( dhQ ) ) ) );
        }
        ${SKY_OUT}`;

/*
 * THE SUN ITSELF, in the dome: a disc and the light round it, in rings as a
 * poster paints one. Four lines on the sky's own pixels.
 */
function sunInSky(scene, dir, warm, moon = false) {
  scene.traverse((o) => {
    const m = o.material;
    if (o.name === 'backdrop') {
      for (const c of o.children) {
        c.renderOrder = 2;
      }
    }
    if (!m || !m.isShaderMaterial || !m.uniforms.uTop || !m.fragmentShader.includes(SKY_OUT) || m.fragmentShader.includes('uDhWarm')) {
      return;
    }
    /* after everything that stands in front of it: drawn first, as three
     * does by default, four fifths of it was painted over */
    o.renderOrder = 3;
    m.uniforms.uDhSun = { value: dir };
    m.uniforms.uDhWarm = { value: warm };
    m.fragmentShader = m.fragmentShader.replace('varying vec3 vDir;', 'varying vec3 vDir;\n      uniform vec3 uDhSun, uDhWarm;')
      .replace(SKY_OUT, moon ? STARS : `{
          float dhS = max( dot( normalize( vDir ), uDhSun ), 0.0 );
          float dhA = dhS * dhS;
          dhA *= dhA;
          float dhRing = smoothstep( 0.965, 0.968, dhS ) * 0.1 + smoothstep( 0.986, 0.9875, dhS ) * 0.16;
          col = mix( col, uDhWarm * 1.12, clamp( dhA * dhA * 0.42 + dhRing, 0.0, 0.9 ) );
          col = mix( col, vec3( 1.7, 1.55, 1.2 ), smoothstep( 0.9965, 0.9969, dhS ) );
        }
        ${SKY_OUT}`);
    m.needsUpdate = true;
  });
}

/*
 * THE HEAPED CLOUDS, after the dome and at the back of everything. They are
 * drawn before it by themselves and write no depth, so with the dome moved to
 * the end every one of them was made, lit, drawn and then painted over, and
 * the hills stood under an empty sky. Found by the surf and the GT for their
 * own. `turn` is how far round they go, so one stands over the way down.
 */
export function heapsLast(scene, camera, turn = 0) {
  scene.traverse((o) => {
    if (o.name !== 'comicCumulus') {
      return;
    }
    const m = o.material;
    o.renderOrder = 4;
    m.vertexShader = m.vertexShader.replace(/gl_Position = projectionMatrix \* (\w+);/, (all, at) => `gl_Position = projectionMatrix * vec4( ${at}.xyz * ( ${(camera.far * 0.545).toFixed(1)} / length( ${at}.xyz ) ), 1.0 );`);
    /* (a few of the depth's own steps in front of it: with the lens beside a
     * wall a step out there is twenty metres, and the two came through each
     * other in shreds) */
    m.polygonOffset = true;
    m.polygonOffsetUnits = -8;
    m.needsUpdate = true;
    o.parent.rotation.y = turn;
  });
}

/*
 * SHAFTS OF LIGHT, on High only. A pass at a quarter of the frame's width
 * and height walks from each pixel toward the sun and counts how much of the
 * way is open sky; the grade lays that over the frame in the haze's colour.
 * Trees, posts and rooftops comb it into shafts by themselves. Twelve depth
 * reads over a sixteenth of the pixels and one read in the grade, and with
 * the sun out of the frame the pass is not drawn at all.
 */
const SHAFT = `
  #include <packing>
  uniform sampler2D tDepth;
  uniform float uNear, uFar, uSkyDepth;
  uniform vec2 uSunUv;
  uniform float uWide;
  varying vec2 vUv;
  void main() {
    vec2 way = uSunUv - vUv;
    float far = length( way * vec2( uWide, 1.0 ) );
    vec2 step1 = way * min( 1.0, 0.75 / max( far, 1e-3 ) ) / 12.0;
    float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    vec2 at = vUv + step1 * ign;
    float open = 0.0;
    float w = 1.0;
    for ( int i = 0; i < 12; i ++ ) {
      vec2 q = clamp( at, 0.001, 0.999 );
      open += w * step( uSkyDepth, -perspectiveDepthToViewZ( texture2D( tDepth, q ).x, uNear, uFar ) );
      w *= 0.93;
      at += step1;
    }
    float near = 1.0 - smoothstep( 0.0, 1.15, far );
    gl_FragColor = vec4( vec3( open / 8.3 * near * near ), 1.0 );
  }
`;
function shaftsOf(post, dir, warm) {
  const g = post && post.grade && post.grade.mat;
  const HEAD = 'varying vec2 vUv;';
  const FETCH = /vec3 c = texture2D\( tDiffuse, ([^;]+?) \)\.rgb;/;
  if (!g || !post.rtScene || !post.rtScene.depthTexture || !g.fragmentShader.includes(HEAD) || !FETCH.test(g.fragmentShader)) {
    return null;
  }
  const rt = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, colorSpace: THREE.NoColorSpace,
  });
  const ink = post.ink.mat.uniforms;
  const pass = quad(SHAFT, {
    tDepth: { value: post.rtScene.depthTexture }, uNear: ink.uNear, uFar: ink.uFar, uSkyDepth: ink.uSkyDepth, uSunUv: { value: new THREE.Vector2() }, uWide: { value: 1 },
  });
  const amount = { value: 0 };
  g.uniforms.tDhShaft = { value: rt.texture };
  g.uniforms.uDhShaft = amount;
  g.uniforms.uDhShaftC = { value: warm };
  g.fragmentShader = g.fragmentShader
    .replace(HEAD, `${HEAD}\n    uniform sampler2D tDhShaft;\n    uniform float uDhShaft;\n    uniform vec3 uDhShaftC;`)
    .replace(FETCH, (line, uv) => `${line}
      if ( uDhShaft > 0.0 ) {
        float dhF = texture2D( tDhShaft, ${uv} ).r * uDhShaft;
        c += uDhShaftC * dhF * ( 0.42 + 0.35 * c );
      }`);
  g.needsUpdate = true;
  const at = new THREE.Vector3();
  const draw = post.grade.quad.render.bind(post.grade.quad);
  post.grade.quad.render = (r) => {
    const cam = post.camera;
    at.copy(dir).transformDirection(cam.matrixWorldInverse);
    let k = 0;
    if (at.z < -0.15) {
      const p = cam.projectionMatrix.elements;
      const x = (at.x * p[0]) / -at.z;
      const y = (at.y * p[5]) / -at.z;
      /* gone by the time the sun is half a frame outside */
      const off = Math.max(Math.abs(x), Math.abs(y));
      k = off < 1 ? 1 : Math.max(0, 1 - (off - 1) * 1.6);
      pass.mat.uniforms.uSunUv.value.set(x * 0.5 + 0.5, y * 0.5 + 0.5);
      pass.mat.uniforms.uWide.value = post.size.x / post.size.y;
    }
    amount.value = k;
    /* A picture of a new size is drawn once whatever is in view, the first
     * of all behind the loading page: its program and its texture were made
     * the first time the sun came into frame, half way down the town. */
    const w = Math.max(2, post.size.x >> 2);
    const h = Math.max(2, post.size.y >> 2);
    const fresh = rt.width !== w || rt.height !== h;
    if (k > 0 || fresh) {
      if (fresh) {
        rt.setSize(w, h);
      }
      const target = r.getRenderTarget();
      r.setRenderTarget(rt);
      pass.quad.render(r);
      r.setRenderTarget(target);
    }
    draw(r);
  };
  return {
    amount,
    dispose() {
      rt.dispose();
      pass.quad.dispose();
      pass.mat.dispose();
    },
  };
}

/*
 * THE FAR MAP OF A PLACE TOO BIG FOR ONE. Twenty kilometres of road in one
 * map would be two metres to a texel. So the map is a window round the lens,
 * `half` metres to each side, and there are two of them: while one is read
 * the other is drawn for where the lens is going, a few squares of the place
 * a frame, and when it is whole they change over. Everything in it stands
 * still, so nobody sees it happen, and no frame ever pays for a whole one.
 * Windows move by whole texels, so an edge falls where it fell before.
 */
const SLICE = 45000;
/* A map with nothing in it yet, made on the card: one that has only been
 * named is not a map a shader may compare against, and whatever is drawn
 * reading it is refused, the pass that sends the whole place first of all. */
function blank(renderer, rt) {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  renderer.clear(true, true, false);
  renderer.setRenderTarget(was);
}
function followed(renderer, half, tier, toSun, u) {
  const n = 2048;
  const maps = [0, 1].map(() => {
    const depth = new THREE.DepthTexture(n, n, THREE.UnsignedShortType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = THREE.LinearFilter;
    depth.magFilter = THREE.LinearFilter;
    return { depth, rt: new THREE.WebGLRenderTarget(n, n, { depthTexture: depth, format: THREE.RedFormat }), m: new THREE.Matrix4() };
  });
  /* what is drawn into beside the depth is never read: one for the two, which
   * is four megabytes a phone keeps */
  maps[1].rt.texture.dispose();
  maps[1].rt.texture = maps[0].rt.texture;
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 10);
  const inv = cam.matrixWorldInverse;
  const look = () => {
    cam.position.copy(toSun);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
  };
  look();
  const mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
  /* and a wood's, which lets some of the sun through */
  const holed = mat.clone();
  holed.onBeforeCompile = (shader) => {
    shader.uniforms.uDhSun = u.uDhSun;
    shader.uniforms.tDhFleck = { value: flecksOf().map };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uDhSun;\nvarying vec2 vDhFleck;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  ${FLECK_AXES}
  vec3 dhWhere = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  vDhFleck = vec2( dot( dhWhere, dhFx ), dot( dhWhere, dhFy ) ) * ${(1 / FLECK_WIDE).toFixed(6)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tDhFleck;\nvarying vec2 vDhFleck;')
      .replace('void main() {', 'void main() {\n  if ( texture2D( tDhFleck, vDhFleck ).r > 0.5 ) discard;');
  };
  holed.customProgramCacheKey = () => 'dhHoled';
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.0006, 0, 0, 0, 1);
  const list = [];
  const at = { x: Infinity, y: 0 };
  const want = new THREE.Vector3();
  let on = 0;
  let queue = null;
  let next = { x: 0, y: 0 };
  const texel = (2 * half) / n;
  const begin = (p) => {
    next = { x: Math.round(p.x / texel) * texel, y: Math.round(p.y / texel) * texel };
    cam.left = next.x - half;
    cam.right = next.x + half;
    cam.bottom = next.y - half;
    cam.top = next.y + half;
    cam.near = -p.z - half * 1.5 - 250;
    cam.far = -p.z + half * 1.5 + 250;
    cam.updateProjectionMatrix();
    queue = list.filter((q) => Math.abs(q.x - next.x) < half + q.r && Math.abs(q.y - next.y) < half + q.r);
    queue.at = 0;
  };
  /* draw some of what is waiting, or all of it */
  const some = (renderer, all) => {
    const back = maps[1 - on];
    const was = renderer.getRenderTarget();
    const { autoUpdate, needsUpdate } = renderer.shadowMap;
    const info = renderer.info.autoReset;
    const clear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(back.rt);
    if (queue.at === 0) {
      renderer.clear(true, true, false);
    }
    let tris = 0;
    while (queue.at < queue.length && (all || tris < SLICE)) {
      scene.add(queue[queue.at].mesh);
      tris += queue[queue.at].tris;
      queue.at += 1;
    }
    renderer.render(scene, cam);
    scene.clear();
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = autoUpdate;
    renderer.shadowMap.needsUpdate = needsUpdate || !autoUpdate;
    renderer.info.autoReset = info;
    renderer.autoClear = clear;
    if (queue.at >= queue.length) {
      back.m.copy(HALF).multiply(cam.projectionMatrix).multiply(inv);
      on = 1 - on;
      u.uDhFarM.value.copy(back.m);
      u.uDhFarMap.value = back.depth;
      at.x = next.x;
      at.y = next.y;
      queue = null;
    }
  };
  u.uDhFarPx.value = 1 / n;
  u.uDhFarMap.value = maps[0].depth;
  blank(renderer, maps[0].rt);
  return {
    take(roots) {
      const s = new THREE.Sphere();
      for (const root of roots) {
        root.updateMatrixWorld(true);
        root.traverse((o) => {
          /* a wood casts its plain trees: the same outline for a tenth of it */
          if (o.isMesh && !o.isInstancedMesh && o.geometry && o.material && o.material.name !== 'shadowProxy' && !o.material.transparent && !/glass|decal/i.test(o.material.name || '') && !/chalk|boards|road/.test(o.name)) {
            const mesh = new THREE.Mesh(o.geometry, o.name === 'trees outline' ? holed : mat);
            mesh.matrixAutoUpdate = false;
            mesh.matrixWorld.copy(o.matrixWorld);
            mesh.frustumCulled = false;
            if (!o.geometry.boundingSphere) {
              o.geometry.computeBoundingSphere();
            }
            s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
            const middle = s.center.clone();
            s.center.applyMatrix4(inv);
            list.push({
              mesh, at: middle, x: s.center.x, y: s.center.y, r: s.radius, tris: (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3,
            });
          }
        });
      }
    },
    /* the sun has moved: everything is somewhere else as it sees it */
    turn() {
      look();
      const s = new THREE.Vector3();
      for (const q of list) {
        s.copy(q.at).applyMatrix4(inv);
        q.x = s.x;
        q.y = s.y;
      }
      queue = null;
      at.x = Infinity;
    },
    /* all of it at once, round p: under the loading screen, or after a jump */
    now(renderer, p) {
      begin(want.set(p.x, p.y, p.z).applyMatrix4(inv));
      some(renderer, true);
      return list.length;
    },
    step(renderer, camera) {
      if (!list.length) {
        return;
      }
      const e = camera.matrixWorld.elements;
      want.set(e[12] - e[8] * half * 0.4, e[13], e[14] - e[10] * half * 0.4).applyMatrix4(inv);
      const d = Math.max(Math.abs(want.x - at.x), Math.abs(want.y - at.y));
      if (d > half * 1.3) {
        begin(want);
        some(renderer, true);
      } else if (queue) {
        some(renderer, false);
      } else if (d > half * 0.3) {
        begin(want);
        some(renderer, false);
      }
    },
    dispose() {
      mat.dispose();
      holed.dispose();
      for (const m of maps) {
        m.depth.dispose();
        m.rt.dispose();
      }
    },
  };
}

/*
 * A LIT MATERIAL AS IT WAS BEFORE. The cel materials are shared by every map
 * in the page (src/props) and outlive this one, so the light comes off them
 * when the map goes. It was left on once, and a map built again, for a
 * graphics setting, wrote its light into a shader that already had one: that
 * does not compile, and what wore it was not drawn.
 */
const PLAIN = new WeakMap();
function unlit(m) {
  const p = PLAIN.get(m);
  if (p) {
    PLAIN.delete(m);
    m.onBeforeCompile = p.was;
    m.customProgramCacheKey = p.wasKey;
    m.needsUpdate = true;
  }
}

/*
 * `opts` is { tier: 'low' | 'medium' | 'high', shadows, points (the
 * course's), low and high of its ground, `follow` how far to each side a far
 * map that goes with the lens reaches, when the place is too big for one,
 * `soft` for the near map read smooth: a rider's lens is a stride off the
 * ground, where a racing car's or a wave's is not, `floor` (x, z) how high the
 * ground is, for a near map no taller than what it looks at (lowBox) }.
 * Returns
 *   wear(root, rim, gloss, line)   light every toon material under root this
 *                              way, `line` how heavy its own outline is
 *   aim(position, camera)    where the near map looks this frame
 *   reach(half, ahead)       how far it goes, m; as it was made, with nothing
 *   bake(root)               draw the far map, once, when all of root stands
 *   dispose()
 */
export function lightOf(map, renderer, opts) {
  const { tier, shadows, points } = opts;
  let sun = null;
  map.scene.traverse((o) => {
    if (o.isDirectionalLight && (!sun || o.castShadow)) {
      sun = sun && !o.castShadow ? sun : o;
    }
  });
  const gl2 = renderer.capabilities.isWebGL2 !== false;
  const near = Boolean(gl2 && shadows && sun.castShadow);
  const soft = Boolean(near && opts.soft);
  const far = Boolean(gl2 && (shadows || (tier === 'low' && !opts.shadowsOff)));
  const toSun = sun.position.clone().sub(sun.target.position).normalize();
  const u = {
    uDhSun: { value: toSun },
    uDhSunAir: { value: new THREE.Color(opts.sunAir || 0xffe2bd) },
    uDhAir: { value: new THREE.Vector4(opts.low, opts.high, opts.mist, 0.9) },
    uDhFarM: { value: new THREE.Matrix4() },
    uDhFarMap: { value: null },
    uDhFarPx: { value: 1 / 2048 },
    uDhNear: { value: null },
    uDhNearPx: { value: 1 / 2048 },
    uDhDrift: { value: 0 },
    uDhLean: { value: new THREE.Vector2(toSun.x / toSun.y, toSun.z / toSun.y) },
  };

  let half = 0;
  let ahead = 0;
  let over = NEAR_OVER;
  /*
   * A LOW SUN SEES THE GROUND FROM THE SIDE. Sixty metres of road are twelve
   * high in a sun ten degrees up, and the square map spent the rest of itself
   * on air: each of its texels lay a hand and a half long on the tarmac, and
   * the edge of a stand's shadow went down the straight in teeth. So where the
   * ground's height is known the box is only as tall as the ground in it and
   * what stands on that, and the same map draws the same edge up to twice as
   * fine, with less in it to draw. What sticks out over the top reads the far
   * map, as it does past the sides.
   */
  const lowBox = () => {
    const cam = sun.shadow.camera;
    cam.top = opts.floor ? Math.min(half, half * toSun.y + over) : half;
    cam.bottom = -cam.top;
    cam.updateProjectionMatrix();
  };
  /* How far the near map goes to all sides and how far ahead of what is
   * followed its middle is, m. As many texels whatever it is, so a smaller
   * one is a sharper one for nothing. `tall` is how far over the ground what
   * is looked at in it stands. */
  const reach = (to = opts.nearHalf || NEAR_HALF, on = opts.nearAhead || NEAR_AHEAD, tall = NEAR_OVER) => {
    ahead = on;
    if (!near || (half === to && over === tall)) {
      return;
    }
    half = to;
    over = tall;
    const cam = sun.shadow.camera;
    cam.left = -half;
    cam.right = half;
    lowBox();
    renderer.shadowMap.needsUpdate = true;
  };
  reach();
  if (near) {
    /* the pass draws into three's own target, and its depth is kept where
     * the GPU can compare against it, which is what we read */
    const n = sun.shadow.mapSize.x;
    const depth = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = THREE.LinearFilter;
    depth.magFilter = THREE.LinearFilter;
    /* one channel, which nobody reads: four were cleared and written every frame */
    const rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: depth, format: THREE.RedFormat });
    rt.texture.name = 'downhill near shadow';
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
    }
    sun.shadow.map = rt;
    sun.shadow.normalBias = 0.03;
    sun.shadow.bias = -0.0002;
    blank(renderer, rt);
    u.uDhNear.value = depth;
    u.uDhNearPx.value = 1 / n;
  }

  const walks = far && opts.follow ? followed(renderer, opts.follow, tier, toSun, u) : null;
  let farRt = null;
  let boxed = null;
  if (far && !walks) {
    const n = tier === 'high' ? 4096 : 2048;
    const depth = new THREE.DepthTexture(n, n, THREE.UnsignedShortType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = THREE.LinearFilter;
    depth.magFilter = THREE.LinearFilter;
    farRt = new THREE.WebGLRenderTarget(n, n, { depthTexture: depth, format: THREE.RedFormat });
    blank(renderer, farRt);
    u.uDhFarMap.value = depth;
    u.uDhFarPx.value = 1 / n;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10);
    boxed = () => {
      /* a box round the course as the sun sees it */
      cam.position.copy(toSun);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld(true);
      const inv = cam.matrixWorldInverse;
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      for (const p of points) {
        for (const [dx, dy, dz] of [[-1, -0.3, -1], [1, -0.3, -1], [-1, -0.3, 1], [1, -0.3, 1], [0, 0.5, 0]]) {
          box.expandByPoint(v.set(p.x + dx * FAR_ROUND, p.y + dy * FAR_ROUND, p.z + dz * FAR_ROUND).applyMatrix4(inv));
        }
      }
      cam.left = box.min.x;
      cam.right = box.max.x;
      cam.bottom = box.min.y;
      cam.top = box.max.y;
      cam.near = -box.max.z - 380;
      cam.far = -box.min.z + 20;
      cam.updateProjectionMatrix();
      u.uDhFarM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - 0.0004, 0, 0, 0, 1)
        .multiply(cam.projectionMatrix).multiply(inv);
    };
    boxed();
    farRt.userData = { cam };
  }

  const done = new WeakSet();
  const own = new Set();
  const rims = new Map();
  /* A CAR COMES AND GOES while its map stays, and its paint with it: what is
   * thrown away is let go of here too, or it is all kept until the map goes. */
  const gone = ({ target: m }) => {
    m.removeEventListener('dispose', gone);
    if (PLAIN.has(m) && PLAIN.get(m).by === own) {
      unlit(m);
    }
    own.delete(m);
    rims.delete(m);
    done.delete(m);
  };
  const lit = (m, rim, gloss, line) => {
    unlit(m);
    const was = m.onBeforeCompile;
    const user = was && 'comicUser' in was ? was.comicUser : was;
    const wasKey = m.customProgramCacheKey;
    PLAIN.set(m, { was, wasKey, by: own });
    const userKey = wasKey && 'comicUserKey' in wasKey ? wasKey.comicUserKey : null;
    let key = userKey ? String(userKey.call(m)) : (user ? user.toString() : '');
    if (TINT_KEY.test(key)) {
      key = 'celTint';
    }
    const on = { line: line > 0, rim: rim > 0 && tier !== 'low', gloss: gloss > 0 && tier !== 'low' };
    const my = { uDhRim: { value: rim }, uDhGloss: { value: gloss }, uDhLine: { value: line } };
    rims.set(m, { my, rim, gloss });
    m.onBeforeCompile = function dhLight(shader, r) {
      if (user) {
        user.call(this, shader, r);
      }
      Object.assign(shader.uniforms, u, my);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${vertHead(tier)}`)
        .replace('#include <project_vertex>', `#include <project_vertex>${vertBody(tier)}`)
        /* A thing with two faces, a banner or a leaf, is held off its own
         * shadow towards the sun, whichever face looks that way. Three goes by
         * the front one, and the back of a banner with the sun on it lay in a
         * grid of little triangles. */
        .replace('#include <shadowmap_vertex>', near && m.side === THREE.DoubleSide ? THREE.ShaderChunk.shadowmap_vertex.replace(/(vec3 shadowWorldNormal = [^;]+;)/, '$1\n\tshadowWorldNormal *= dot( shadowWorldNormal, uDhSun ) < 0.0 ? - 1.0 : 1.0;') : '#include <shadowmap_vertex>');
      let fs = shader.fragmentShader;
      if (!fs.includes(CEL_LINE)) {
        fs = fs.replace('#include <lights_toon_pars_fragment>', THREE.ShaderChunk.lights_toon_pars_fragment);
      }
      const tinted = fs.includes(CEL_LINE);
      fs = fs
        .replace('vec3 celBand = getGradientIrradiance( geometryNormal, directLight.direction );', '')
        .replace(tinted ? CEL_LINE : PLAIN_LINE, LAMP.replace('DH_TINT', tinted ? 'uShadowTint' : 'vec3( 0.42, 0.38, 0.6 )'))
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
          .replace('i < NUM_DIR_LIGHTS', 'i < 1')
          .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
          ${near ? '' : 'dhSunlit = dhShade( vec4( 0.0 ), 0.0, dot( geometryNormal, directLight.direction ) );'}`)
          .replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, near
            ? 'dhSunlit = ( directLight.visible && receiveShadow ) ? dhShade( vDirectionalShadowCoord[ i ], directionalLightShadow.shadowBias, dot( geometryNormal, directLight.direction ) ) : 1.0;' : ''))
        .replace('#include <common>', `#include <common>${fragHead(tier, near, far, soft)}`)
        .replace('#include <opaque_fragment>', `${after(on)}\n#include <opaque_fragment>`)
        .replace('#include <fog_fragment>', fog(tier));
      shader.fragmentShader = fs;
    };
    m.customProgramCacheKey = () => `${key}|dhLight:${tier}:${near ? 1 : 0}${far ? 1 : 0}${soft ? 's' : ''}${on.line ? 1 : 0}${on.rim ? 1 : 0}${on.gloss ? 1 : 0}${m.side === THREE.DoubleSide ? 2 : 0}`;
    m.needsUpdate = true;
    /* WHAT GOES FROM MAP TO MAP has worn this before: the pilot's quad. Three
     * finds its program made and asks nobody, so what it reads from was still
     * the last place's: that one's sun and tint on it, and a shadow map let go
     * of with that place, which came back to the card empty and stayed there. */
    const kept = renderer.properties.get(m).uniforms;
    if (kept) {
      Object.assign(kept, u, my);
    }
  };
  sunInSky(map.scene, toSun, u.uDhSunAir.value);
  const shafts = tier === 'high' ? shaftsOf(map.post, toSun, u.uDhSunAir.value) : null;
  /* The sun is where `T` says and as bright: every vector and colour here is
   * the one the shaders hold, so they are told by it being changed. What
   * stands still is drawn into the far map again (`roots`, as bake). `disc` is
   * what is seen of it, 'sun', 'moon' or nothing: whoever painted the sky anew
   * painted over the one that was there. */
  /* THE CARD CAN BE TAKEN AWAY AND GIVEN BACK, by a lid closed or a new
   * driver, and what was drawn once and kept is empty then: every still thing
   * went without its shadow for the rest of the visit. It is drawn again in
   * the next frame. */
  let still = null;
  let lost = false;
  const onRestore = () => {
    lost = true;
  };
  renderer.domElement.addEventListener('webglcontextrestored', onRestore);
  const strong = sun.intensity;
  const turn = function turn(T, roots, disc = '') {
    toSun.set(...T.sun.at).normalize();
    u.uDhSunAir.value.set(T.air);
    if (disc) {
      sunInSky(map.scene, toSun, u.uDhSunAir.value, disc === 'moon');
    }
    u.uDhLean.value.set(toSun.x / toSun.y, toSun.z / toSun.y);
    if (near) {
      lowBox();
    }
    const k = Math.min(1, T.sun.intensity / strong);
    for (const q of rims.values()) {
      q.my.uDhRim.value = q.rim * k;
      q.my.uDhGloss.value = q.gloss * k;
    }
    if (walks) {
      walks.turn();
      walks.now(renderer, map.post.camera.position);
    } else if (boxed) {
      boxed();
      this.bake(roots);
    }
  };
  return {
    turn,
    sun,
    uniforms: u,
    shafts,
    /* the clouds' way across, off a clock of its own */
    drift(now) {
      u.uDhDrift.value = (now * 0.00006) % (Math.PI * 200);
    },
    wear(root, rim = 0.5, gloss = 0, line = 0) {
      root.traverse((o) => {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (m && m.isMeshToonMaterial && !m.transparent && !done.has(m)) {
            done.add(m);
            own.add(m);
            m.addEventListener('dispose', gone);
            lit(m, rim, gloss, line);
          }
        }
      });
    },
    reach,
    aim(target, camera, out) {
      if (lost) {
        lost = false;
        if (walks) {
          walks.now(renderer, camera.position);
        } else if (still) {
          this.bake(still);
        }
      }
      if (walks) {
        walks.step(renderer, camera);
      }
      /* the way it looks NOW. lookAt leaves the matrix as it was before it, and
       * before it a ride's lens has been the parked quad's: the box lay to one
       * side of the world whichever way a driver went, as often as not behind
       * them, and its far edge cut their car's shadow in half */
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      const l = Math.sqrt(e[8] * e[8] + e[10] * e[10]);
      const k = l > 0.2 ? ahead / l : 0;
      out.set(target.x - e[8] * k, target.y, target.z - e[10] * k);
      if (opts.floor) {
        out.y = opts.floor(out.x, out.z) + 2.5;
      }
      return out;
    },
    /* Every still thing under `roots`, once, whatever is culled now. */
    bake(roots) {
      if (walks) {
        walks.take(roots);
        return walks.now(renderer, opts.points[0]);
      }
      if (!farRt) {
        return;
      }
      still = roots;
      const cam = farRt.userData.cam;
      const mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
      const scene = new THREE.Scene();
      scene.overrideMaterial = mat;
      scene.matrixWorldAutoUpdate = false;
      const seen = [];
      for (const root of roots) {
        root.updateMatrixWorld(true);
        root.traverse((o) => {
          if (o.isMesh && o.geometry && o.material && o.material.name !== 'shadowProxy' && !/boards$/.test(o.name) && !o.material.transparent && !/glass|decal/i.test(o.material.name || '')) {
            const c = new (o.isInstancedMesh ? THREE.InstancedMesh : THREE.Mesh)(o.geometry, mat, o.isInstancedMesh ? 1 : undefined);
            if (o.isInstancedMesh) {
              c.instanceMatrix = o.instanceMatrix;
              c.count = o.count;
            }
            c.matrixAutoUpdate = false;
            c.matrixWorld.copy(o.matrixWorld);
            c.frustumCulled = false;
            scene.add(c);
            seen.push(c);
          }
        });
      }
      const was = renderer.getRenderTarget();
      const auto = renderer.shadowMap.autoUpdate;
      const need = renderer.shadowMap.needsUpdate;
      const info = renderer.info.autoReset;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(farRt);
      renderer.clear(true, true, false);
      renderer.render(scene, cam);
      renderer.setRenderTarget(was);
      renderer.shadowMap.autoUpdate = auto;
      renderer.shadowMap.needsUpdate = need || !auto;
      renderer.info.autoReset = info;
      mat.dispose();
      scene.clear();
      return seen.length;
    },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', onRestore);
      for (const m of own) {
        m.removeEventListener('dispose', gone);
        if (PLAIN.has(m) && PLAIN.get(m).by === own) {
          unlit(m);
        }
      }
      if (shafts) {
        shafts.dispose();
      }
      if (walks) {
        walks.dispose();
      }
      if (farRt) {
        farRt.depthTexture.dispose();
        farRt.dispose();
      }
      if (near && sun.shadow.map) {
        sun.shadow.map.depthTexture.dispose();
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    },
  };
}
