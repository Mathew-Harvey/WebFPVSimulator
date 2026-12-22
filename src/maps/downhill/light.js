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
  dhridge: {
    sun: { color: 0xffd596, intensity: 3.3, at: [56, 50, -28], soft: 1 },
    fill: { color: 0x7f9cf4, intensity: 0.74, at: [-48, 34, -30] },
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
    fill: { color: 0x9fb2f0, intensity: 1.05, at: [46, 34, -34] },
    bounce: { color: 0xf2b48c, intensity: 0.38, at: [-8, -18, 30] },
    hemi: { sky: 0xc6d4f8, ground: 0xc8ac98, intensity: 1.72 },
    fog: { color: 0xb4c8ea, near: 1, far: 1.7 },
    sky: {
      top: 0x2a68c2, mid: 0x7ab2e8, haze: 0xffd2a0, bands: 26,
      cloud: 0xfff0da, cloudOpacity: 0.88, cloudShade: 0xb6aede, cloudShadeOpacity: 0.55,
    },
    hills: { far: 0xa6bce4, near: 0x8299cc },
    grade: { shadowTint: 0xc2c2e4, lightTint: 0xfff4de, saturation: 1.16, lift: 0.006, vignette: 0.16, warmth: 0.05 },
    air: 0xffc682,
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
${tier === 'low' ? `varying vec2 vDhAir;
uniform vec3 uDhSun;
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
  }
`;

const fragHead = (tier, near, far) => `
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
/* the pen's hatching here, if this surface is drawn on: skin.js, land.js */
#define DH_LIT
float dhHatch = 0.0;
float dhShadeInk = 0.0;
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
/* A tent over the near map, each read the GPU's own blend of four. */
float dhNearAt( vec3 c ) {
  ${tier === 'high' ? `
  vec2 uv = c.xy / uDhNearPx + 0.5;
  vec2 b = floor( uv );
  vec2 f = uv - b;
  b = ( b - 0.5 ) * uDhNearPx;
  vec3 wx = vec3( 4.0 - 3.0 * f.x, 7.0, 1.0 + 3.0 * f.x );
  vec3 wy = vec3( 4.0 - 3.0 * f.y, 7.0, 1.0 + 3.0 * f.y );
  vec3 ox = vec3( ( 3.0 - 2.0 * f.x ) / wx.x - 2.0, ( 3.0 + f.x ) / 7.0, f.x / wx.z + 2.0 ) * uDhNearPx;
  vec3 oy = vec3( ( 3.0 - 2.0 * f.y ) / wy.x - 2.0, ( 3.0 + f.y ) / 7.0, f.y / wy.z + 2.0 ) * uDhNearPx;
  float s = 0.0;
  s += wx.x * wy.x * texture( uDhNear, vec3( b + vec2( ox.x, oy.x ), c.z ) );
  s += wx.y * wy.x * texture( uDhNear, vec3( b + vec2( ox.y, oy.x ), c.z ) );
  s += wx.z * wy.x * texture( uDhNear, vec3( b + vec2( ox.z, oy.x ), c.z ) );
  s += wx.x * wy.y * texture( uDhNear, vec3( b + vec2( ox.x, oy.y ), c.z ) );
  s += wx.y * wy.y * texture( uDhNear, vec3( b + vec2( ox.y, oy.y ), c.z ) );
  s += wx.z * wy.y * texture( uDhNear, vec3( b + vec2( ox.z, oy.y ), c.z ) );
  s += wx.x * wy.z * texture( uDhNear, vec3( b + vec2( ox.x, oy.z ), c.z ) );
  s += wx.y * wy.z * texture( uDhNear, vec3( b + vec2( ox.y, oy.z ), c.z ) );
  s += wx.z * wy.z * texture( uDhNear, vec3( b + vec2( ox.z, oy.z ), c.z ) );
  return s / 144.0;` : `
  vec2 o = vec2( 0.75, -0.75 ) * uDhNearPx;
  return 0.25 * ( texture( uDhNear, c + vec3( o.xx, 0.0 ) ) + texture( uDhNear, c + vec3( o.xy, 0.0 ) )
    + texture( uDhNear, c + vec3( o.yx, 0.0 ) ) + texture( uDhNear, c + vec3( o.yy, 0.0 ) ) );`}
}` : ''}
float dhShade( vec4 sc, float bias ) {
  float s = 1.0;
  ${near ? `
  vec3 c = sc.xyz / sc.w;
  c.z += bias;
  vec2 e = abs( c.xy - 0.5 );
  float out1 = c.z > 1.0 ? 1.0 : smoothstep( 0.45, 0.49, max( e.x, e.y ) );
  ${far ? `if ( out1 < 1.0 ) s = dhNearAt( c );
  if ( out1 > 0.0 ) s = mix( s, dhFarAt( vDhFar.xyz ), out1 );` : 's = mix( dhNearAt( c ), 1.0, out1 );'}` : (far ? 's = dhFarAt( vDhFar.xyz );' : '')}
  return dhCut( s ) * mix( 0.3, 1.0, smoothstep( -0.95, -0.62, vDhFar.w ) );
}
`;

/* The sun is cut, the fills are not. `band` is how dark the shade side is,
 * the ramp's own 0.376 a little deeper, because a cast shadow and the turned
 * away side of a thing are one tone here, as they are in ink. */
const LAMP = `
    float dhNL = dot( geometryNormal, directLight.direction );
    float dhWd = clamp( fwidth( dhNL ) * 0.8, 0.012, 0.3 );
    /* the hatching runs a little out of the shade into the light, so a
     * round thing's shadow ends in strokes and not in a line */
    dhKey = smoothstep( 0.05 - dhWd, 0.05 + dhWd, dhNL - dhHatch * 0.1 ) * dhSunlit;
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
    #endif
    dhShadeInk = dhHatch * ( 1.0 - dhKey );`;

/* What is laid over the lit colour: the hatching always, and an outline, a
 * rim and a shine for what asked for one. Low goes without the last two. */
const after = ({ line, rim, gloss }) => `
  {
    outgoingLight *= 1.0 - 0.1 * dhShadeInk;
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
const AIR = (at, depth) => `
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
 */
const SATURATE = 'c = mix( vec3( l ), c, uSaturation );';
const INKED = 'gl_FragColor = vec4( mix( col, line, clamp( edge, 0.0, 1.0 ) ), 1.0 );';
export const GRASS_CODE = 0.1;
const SMOOTHED = 'gl_FragColor = vec4( ( lB < lMin || lB > lMax ) ? rgbA : rgbB, 1.0 );';
export function gradeOf(post, sky) {
  const g = post && post.grade && post.grade.mat;
  if (g) {
    g.uniforms.uSaturation.value = sky.grade.saturation;
    g.uniforms.uLift.value = sky.grade.lift;
    if (g.fragmentShader.includes(SATURATE)) {
      g.fragmentShader = g.fragmentShader.replace(SATURATE, `c = max( c, vec3( 0.0 ) );
      { vec3 dhC = sqrt( c ); c = mix( dhC, dhC * dhC * ( 3.0 - 2.0 * dhC ), 0.24 ); c *= c; }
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
        float dhG = texelFetch( tDiffuse, dhQ, 0 ).a;
        dhG = min( dhG, min( texelFetch( tDiffuse, dhQ + ivec2( 2, 0 ), 0 ).a, texelFetch( tDiffuse, dhQ - ivec2( 2, 0 ), 0 ).a ) );
        dhG = min( dhG, min( texelFetch( tDiffuse, dhQ + ivec2( 0, 2 ), 0 ).a, texelFetch( tDiffuse, dhQ - ivec2( 0, 2 ), 0 ).a ) );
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
 * THE SUN ITSELF, in the dome: a disc and the light round it, in rings as a
 * poster paints one. Four lines on the sky's own pixels.
 */
function sunInSky(scene, dir, warm) {
  scene.traverse((o) => {
    const m = o.material;
    if (!m || !m.isShaderMaterial || !m.uniforms.uTop || !m.fragmentShader.includes(SKY_OUT)) {
      return;
    }
    m.uniforms.uDhSun = { value: dir };
    m.uniforms.uDhWarm = { value: warm };
    m.fragmentShader = m.fragmentShader.replace('varying vec3 vDir;', 'varying vec3 vDir;\n      uniform vec3 uDhSun, uDhWarm;')
      .replace(SKY_OUT, `{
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
    if (k > 0) {
      const w = Math.max(2, post.size.x >> 2);
      const h = Math.max(2, post.size.y >> 2);
      if (rt.width !== w || rt.height !== h) {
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
 * `opts` is { tier: 'low' | 'medium' | 'high', shadows, points (the
 * course's), low and high of its ground }. Returns
 *   wear(root, rim, gloss, line)   light every toon material under root this
 *                              way, `line` how heavy its own outline is
 *   aim(position, camera)    where the near map looks this frame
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

  const half = opts.nearHalf || NEAR_HALF;
  const ahead = opts.nearAhead || NEAR_AHEAD;
  if (near) {
    const cam = sun.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.updateProjectionMatrix();
    /* the pass draws into three's own target, and its depth is kept where
     * the GPU can compare against it, which is what we read */
    const n = sun.shadow.mapSize.x;
    const depth = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = THREE.LinearFilter;
    depth.magFilter = THREE.LinearFilter;
    const rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: depth });
    rt.texture.name = 'downhill near shadow';
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
    }
    sun.shadow.map = rt;
    sun.shadow.normalBias = 0.03;
    sun.shadow.bias = -0.0002;
    u.uDhNear.value = depth;
    u.uDhNearPx.value = 1 / n;
  }

  let farRt = null;
  if (far) {
    const n = tier === 'high' ? 4096 : 2048;
    const depth = new THREE.DepthTexture(n, n, THREE.UnsignedShortType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = THREE.LinearFilter;
    depth.magFilter = THREE.LinearFilter;
    farRt = new THREE.WebGLRenderTarget(n, n, { depthTexture: depth, format: THREE.RedFormat });
    u.uDhFarMap.value = depth;
    u.uDhFarPx.value = 1 / n;
    /* a box round the course as the sun sees it */
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10);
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
    farRt.userData = { cam };
  }

  const done = new WeakSet();
  const own = [];
  const lit = (m, rim, gloss, line) => {
    const was = m.onBeforeCompile;
    const user = was && 'comicUser' in was ? was.comicUser : was;
    const wasKey = m.customProgramCacheKey;
    const userKey = wasKey && 'comicUserKey' in wasKey ? wasKey.comicUserKey : null;
    let key = userKey ? String(userKey.call(m)) : (user ? user.toString() : '');
    if (TINT_KEY.test(key)) {
      key = 'celTint';
    }
    const on = { line: line > 0, rim: rim > 0 && tier !== 'low', gloss: gloss > 0 && tier !== 'low' };
    const my = { uDhRim: { value: rim }, uDhGloss: { value: gloss }, uDhLine: { value: line } };
    m.onBeforeCompile = function dhLight(shader, r) {
      if (user) {
        user.call(this, shader, r);
      }
      Object.assign(shader.uniforms, u, my);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${vertHead(tier)}`)
        .replace('#include <project_vertex>', `#include <project_vertex>${vertBody(tier)}`);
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
          ${near ? '' : 'dhSunlit = dhShade( vec4( 0.0 ), 0.0 );'}`)
          .replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, near
            ? 'dhSunlit = ( directLight.visible && receiveShadow ) ? dhShade( vDirectionalShadowCoord[ i ], directionalLightShadow.shadowBias ) : 1.0;' : ''))
        .replace('#include <common>', `#include <common>${fragHead(tier, near, far)}`)
        .replace('#include <opaque_fragment>', `${after(on)}\n#include <opaque_fragment>`)
        .replace('#include <fog_fragment>', fog(tier));
      shader.fragmentShader = fs;
    };
    m.customProgramCacheKey = () => `${key}|dhLight:${tier}:${near ? 1 : 0}${far ? 1 : 0}${on.line ? 1 : 0}${on.rim ? 1 : 0}${on.gloss ? 1 : 0}`;
    m.needsUpdate = true;
  };
  sunInSky(map.scene, toSun, u.uDhSunAir.value);
  const shafts = tier === 'high' ? shaftsOf(map.post, toSun, u.uDhSunAir.value) : null;
  return {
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
            own.push(m);
            lit(m, rim, gloss, line);
          }
        }
      });
    },
    aim(target, camera, out) {
      const e = camera.matrixWorld.elements;
      const l = Math.sqrt(e[8] * e[8] + e[10] * e[10]);
      const k = l > 0.2 ? ahead / l : 0;
      return out.set(target.x - e[8] * k, target.y, target.z - e[10] * k);
    },
    /* Every still thing under `roots`, once, whatever is culled now. */
    bake(roots) {
      if (!farRt) {
        return;
      }
      const cam = farRt.userData.cam;
      const mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
      const scene = new THREE.Scene();
      scene.overrideMaterial = mat;
      scene.matrixWorldAutoUpdate = false;
      const seen = [];
      for (const root of roots) {
        root.updateMatrixWorld(true);
        root.traverse((o) => {
          if (o.isMesh && o.geometry && o.material && o.material.name !== 'shadowProxy' && !o.material.transparent && !/glass|decal/i.test(o.material.name || '')) {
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
      if (shafts) {
        shafts.dispose();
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
