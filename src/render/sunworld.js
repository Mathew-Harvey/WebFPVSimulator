/*
 * sunworld.js: a world lit by one low sun, with the shadows of everything
 * that never moves drawn once and kept.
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

/*
 * WHY (the owner, 2026-12-22: "lighting is super important to make it look
 * amazing", and the same morning "can we pre load stuff or only render what
 * the quad is looking at? ... better graphics at no latency cost").
 *
 * The town's look was one key light, a strong cool fill from the other side,
 * a bounce from below and a sky light: three suns' worth of arithmetic on
 * every pixel, adding up to a scene with no dark side. One low warm sun and
 * a blue sky light is less work a pixel and reads as an evening. What it
 * needs is shadows that reach, and shadows were already the dearest thing a
 * freestyle map drew: 84 draws and 280,000 triangles again every frame in
 * the town, and seventeen texture reads on every pixel they fell on.
 *
 * So this file does three things for a world that asks for it with
 * `sunWorld`, and nothing at all for one that does not:
 *
 *   1. SHADOWS KEPT. Everything that cannot move is drawn into a depth map
 *      of its own and left there (makeKeptShadow below). A yard is small
 *      enough for one map of the whole plot, drawn while it loads and never
 *      again. The town is not, so it keeps two: the one being read, and the
 *      next, drawn a few casters a frame while the pilot flies toward its
 *      edge, then swapped. Only what moves, the craft first, is still drawn
 *      into three's own shadow map each frame. Both are read with the GPU's
 *      own depth comparison, five reads in all where there were seventeen.
 *
 *   2. AIR. A haze that is warm looking toward the sun and blue looking away
 *      from it, on top of the map's own fog. The direction is worked out at
 *      the vertices and only the distance at the pixel. Doing it in the ink
 *      pass, as the first prototype did, doubled that pass.
 *
 *   3. THE SUN in the sky dome: a disc, a glow round it and the same air
 *      along the horizon, on sky pixels only, for less than the dome cost
 *      before.
 *
 * It reaches the materials the way the comic layer does (./comic.js): the
 * toon prototype's compile hook asks this file for its text, and the plain
 * unlit material's prototype is given one here, so a material made at any
 * time by anybody is lit by the world it is drawn in and there is nothing to
 * undo when the world goes. The key each adds is the world's, so no program
 * is ever shared between a world that has this and one that has not, and
 * with no world set every key, every shader and every frame is what it was.
 */

import * as THREE from 'three';

/* The world being drawn, or null. Set by sunWorld, cleared by the next world
 * to set its comic quality (setComicQuality in ./comic.js), which every
 * freestyle map and the race field do as they build. */
let world = null;

/* One object each for the life of the page, for the reason bindUniforms in
 * ./comic.js gives: three keeps a material's uniforms from its last compile,
 * and a shared program must find the live ones in every one of them. */
const U = {
  map: { value: null },
  matrix: { value: new THREE.Matrix4() },
  reach: { value: new THREE.Vector4(0.5, 0.5, 1, 1) },
  move: { value: null },
  far: { value: null },
  farAt: { value: new THREE.Vector4(1, 1, 0, 0) },
};

const f = (n) => Number(n).toFixed(8);
const v3 = (c) => `vec3( ${f(c.x ?? c.r)}, ${f(c.y ?? c.g)}, ${f(c.z ?? c.b)} )`;

/* The air's colour and share for a direction, `s` the cosine to the sun. The
 * fourth power keeps the warmth to the side of the sky the sun is in, and
 * the share is highest toward it, where haze is lit from behind. */
function airText(w) {
  return /* glsl */ `
  vec4 sunAir( float s ) {
    float s2 = max( s, 0.0 );
    s2 *= s2;
    s2 *= s2;
    return vec4( mix( ${v3(w.cool)}, ${v3(w.warm)}, s2 ), 0.45 + 0.55 * s2 );
  }`;
}

/*
 * How much haze is in front of a thing is 1 - exp( -x ), and it is drawn as
 * the parabola that lies within two hundredths of it as far as the parabola
 * climbs, and level after. Every pixel on the screen pays for this one line,
 * and the exponential was a tenth of a frame in the yard on Low where there
 * is no graphics card to speak of (PROGRESS.md, 2026-12-22).
 *
 * Written into a shader three is about to compile. Text, not uniforms: the
 * numbers are the world's and never change while it is up, and a constant is
 * free where a uniform is a register.
 */
function injectAir(shader, w) {
  const vs = shader.vertexShader;
  const fs = shader.fragmentShader;
  if (!vs.includes('#include <fog_pars_vertex>') || !vs.includes('#include <fog_vertex>')
    || !fs.includes('#include <fog_pars_fragment>') || !fs.includes('#include <fog_fragment>')) {
    return;
  }
  shader.vertexShader = vs
    .replace('#include <fog_pars_vertex>', `#include <fog_pars_vertex>
#ifdef USE_FOG
  varying vec4 vSunAir;${airText(w)}
#endif`)
    .replace('#include <fog_vertex>', `#include <fog_vertex>
#ifdef USE_FOG
  vSunAir = sunAir( dot( normalize( mvPosition.xyz ), ( viewMatrix * vec4( ${v3(w.dir)}, 0.0 ) ).xyz ) );
  vSunAir.a *= ${f(w.airMax)};
#endif`);
  shader.fragmentShader = fs
    .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>
#ifdef USE_FOG
  varying vec4 vSunAir;
#endif`)
    .replace('#include <fog_fragment>', `#include <fog_fragment>
#ifdef USE_FOG
  float sunHaze = min( vFogDepth * ${f(w.airDensity * Math.LN2)}, 1.6937 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, vSunAir.rgb, vSunAir.a * sunHaze * ( 0.90882 - 0.26829 * sunHaze ) );
#endif`);
}

/* three's own block for a directional light's shadow, from its #if to its
 * #endif. The world has one directional light, so every one of them it writes
 * out is the sun's. */
const DIR_SHADOW = /#if defined\( USE_SHADOWMAP \) && \( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS \)[^#]*directionalShadowMap[^#]*#endif/;

/*
 * Whether a pixel is in the sun: the kept map, and `movers` says whether there
 * is a map of moving things to read too. Low has neither.
 */
function injectShadow(shader, w) {
  const vs = shader.vertexShader;
  const fs = shader.fragmentShader;
  const lights = THREE.ShaderChunk.lights_fragment_begin;
  if (!vs.includes('#include <shadowmap_pars_vertex>') || !vs.includes('#include <shadowmap_vertex>')
    || !fs.includes('#include <shadowmap_pars_fragment>') || !fs.includes('#include <lights_fragment_begin>')
    || !DIR_SHADOW.test(lights)) {
    return false;
  }
  shader.uniforms.uSunMap = U.map;
  shader.uniforms.uSunMatrix = U.matrix;
  shader.uniforms.uSunReach = U.reach;
  shader.uniforms.uSunMove = U.move;
  if (w.far) {
    shader.uniforms.uSunFar = U.far;
    shader.uniforms.uSunFarAt = U.farAt;
  }
  shader.vertexShader = vs
    .replace('#include <shadowmap_pars_vertex>', `#include <shadowmap_pars_vertex>
  uniform mat4 uSunMatrix;
  varying vec3 vSunAt;`)
    .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
  vec4 sunAt = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  sunAt = instanceMatrix * sunAt;
#endif
  sunAt = modelMatrix * sunAt;
  sunAt.xyz += inverseTransformDirection( transformedNormal, viewMatrix ) * ${f(w.normalBias)};
  vSunAt = ( uSunMatrix * sunAt ).xyz;`);
  /* Four reads, each already the average of four texels, on a turned square:
   * a low sun draws a texel out to three times its width along the ground,
   * and one read showed every one of them as a step. The square is as wide as
   * it can be with no gap between its reads: narrower, and a shadow's edge
   * that lay nearly along the texels was still a saw. Drawn tight again
   * after, so the edge stays a cel's and not a blur. */
  const turned = `
    vec3 a = vec3( ${f(1.28 * w.texel[0])}, ${f(0.52 * w.texel[1])}, 0.0 );
    vec3 b = vec3( ${f(-0.52 * w.texel[0])}, ${f(1.28 * w.texel[1])}, 0.0 );`;
  const read = `${turned}
    float lit = 0.25 * ( texture( uSunMap, vSunAt + a ) + texture( uSunMap, vSunAt - a )
      + texture( uSunMap, vSunAt + b ) + texture( uSunMap, vSunAt - b ) );
    lit = smoothstep( 0.18, 0.82, lit );`;
  /* Past the part shown there is nothing, in the town, whose streets shut
   * the view before it. */
  const reach = w.rolling ? `
    vec2 r = ( vSunAt.xy - uSunReach.xy ) * uSunReach.zw;
    lit = max( lit, smoothstep( 0.7, 1.0, dot( r, r ) ) );` : '';
  const moving = w.movers ? `
#ifdef USE_SHADOWMAP
    vec3 m = vDirectionalShadowCoord[ 0 ].xyz;
    m.z += directionalLightShadows[ 0 ].shadowBias;
    vec2 e = abs( m.xy - 0.5 );
    lit = min( lit, max( texture( uSunMove, m ), step( 0.498, max( e.x, e.y ) ) ) );
#endif` : '';
  /* On an open map there is one read of a coarse map of all of it past there
   * (`far` in sunWorld), or a tower's shadow would stop in a curve half way
   * across the square. The two lie the same way to the light, so a place on
   * one is a place on the other scaled and moved.
   *
   * And there most of the screen can be out past the near one, where the
   * shadows this takes the place of asked nothing. So a pixel reads the map
   * it is on and no other: one read of the six on a mountain across the
   * valley, five beside the pilot. */
  const open = `
    vec2 r = ( vSunAt.xy - uSunReach.xy ) * uSunReach.zw;
    float past = smoothstep( 0.7, 1.0, dot( r, r ) );
    float lit = 1.0;
    if ( past < 1.0 ) {${turned}
      lit = 0.25 * ( textureLod( uSunMap, vSunAt + a, 0.0 ) + textureLod( uSunMap, vSunAt - a, 0.0 )
        + textureLod( uSunMap, vSunAt + b, 0.0 ) + textureLod( uSunMap, vSunAt - b, 0.0 ) );
      lit = smoothstep( 0.18, 0.82, lit );
    }
    if ( past > 0.0 ) {
      lit = mix( lit, textureLod( uSunFar, vec3( vSunAt.xy * uSunFarAt.xy + uSunFarAt.zw, vSunAt.z - ${f(w.farBias)} ), 0.0 ), past );
    }${w.movers ? `
#ifdef USE_SHADOWMAP
    vec3 m = vDirectionalShadowCoord[ 0 ].xyz;
    vec2 e = abs( m.xy - 0.5 );
    if ( max( e.x, e.y ) < 0.498 ) {
      lit = min( lit, textureLod( uSunMove, vec3( m.xy, m.z + directionalLightShadows[ 0 ].shadowBias ), 0.0 ) );
    }
#endif` : ''}`;
  shader.fragmentShader = fs
    .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
  uniform highp sampler2DShadow uSunMap;
  uniform highp sampler2DShadow uSunMove;
  uniform vec4 uSunReach;${w.far ? `
  uniform highp sampler2DShadow uSunFar;
  uniform vec4 uSunFarAt;` : ''}
  varying vec3 vSunAt;
  float sunLit() {${w.far ? open : read + reach + moving}
    return lit;
  }`)
    .replace('#include <lights_fragment_begin>',
      lights.replace(DIR_SHADOW, 'directLight.color *= receiveShadow ? sunLit() : 1.0;'));
  return true;
}

/* Asked by the toon hook in ./comic.js for every program it builds. Twice
 * for some: a material whose own hook was read off another toon material
 * (the kit's copies) runs that one's wrapper and then its own, and the
 * second time there is nothing left to do. */
export function sunInject(shader) {
  if (!world || shader.vertexShader.includes('vSunAir')) {
    return;
  }
  injectAir(shader, world);
  if (world.kept) {
    injectShadow(shader, world);
  }
}

/* For an unlit material with a hook of its own that wants the air as well
 * (../maps/sunny/palette.js): call this in it, and put sunKey in its key. */
export function sunAirInject(shader) {
  if (world) {
    injectAir(shader, world);
  }
}

export function sunKey() {
  return world ? world.key : '';
}

export function clearSunWorld() {
  world = null;
  U.map.value = null;
  U.move.value = null;
  U.far.value = null;
}

/*
 * The unlit materials take the air too, or a sign, a wire or a painted ridge
 * would stand in front of the haze its wall is in. A material with a hook of
 * its own keeps it and is left out.
 */
const B = THREE.MeshBasicMaterial.prototype;
const INSTALLED = Symbol.for('webfpv.sunworld.installed');
if (!B[INSTALLED]) {
  B[INSTALLED] = true;
  B.onBeforeCompile = function sunBasic(shader) {
    if (world) {
      injectAir(shader, world);
    }
  };
  const plain = 'sunBasic';
  B.customProgramCacheKey = function sunBasicKey() {
    return this.onBeforeCompile === B.onBeforeCompile
      ? plain + sunKey()
      : this.onBeforeCompile.toString();
  };
}

/*
 * THE SKY DOME, with the sun in it.
 *
 * Both domes a freestyle map can have, the vendored one and the yard's
 * (DOME_FRAGMENT in ../maps/built/looks.js), are a function of one number,
 * how high the eye looks, worked out with four smoothsteps and a floor on
 * every sky pixel. So here that column of colour is worked out once, into a
 * strip of texels, and a pixel makes one read of it. What is saved pays for
 * the disc, the glow round it and the lit haze along the horizon with some
 * left over, on every preset, which matters most on Low: a pilot looks at a
 * lot of sky.
 *
 * The strip is the yard's formula, haze on the true horizon and the fog's
 * colour under it, from the dome's own uniforms. They are read again when
 * they change, because the look pass (./look.js) tones the sky after the
 * world is built. The line that writes the colour is kept word for word: the
 * comic layer's streak cloud (./comicsky.js) finds its place by it.
 */
const STRIP = 1024;
const DOME_VERTEX = /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }
    `;
const domeFragment = (w) => /* glsl */ `
      uniform sampler2D uStrip;
      varying vec3 vDir;
      ${airText(w)}
      void main() {
        vec3 look = normalize( vDir );
        vec4 strip = texture2D( uStrip, vec2( look.y * 0.5 + 0.5, 0.5 ) );
        float toSun = dot( look, ${v3(w.dir)} );
        vec4 low = sunAir( toSun );
        vec3 col = mix( strip.rgb, low.rgb, low.a * strip.a );
        float glare = low.a * low.a;
        glare *= glare;
        glare *= glare;
        col += ${v3(w.warm)} * ( glare * 0.5 + 3.0 * clamp( ( toSun - 0.9985 ) * 1600.0, 0.0, 1.0 ) );
        gl_FragColor = vec4( col, 1.0 );
      }
    `;

const step01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function sunDome(dome, w, fog) {
  const m = dome && dome.material;
  if (!m || !m.isShaderMaterial || !m.uniforms.uHaze) {
    return null;
  }
  const u = m.uniforms;
  const fogColor = u.uFog ? u.uFog.value : fog;
  const data = new Uint16Array(STRIP * 4);
  const strip = new THREE.DataTexture(data, STRIP, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  strip.minFilter = THREE.LinearFilter;
  strip.magFilter = THREE.LinearFilter;
  strip.generateMipmaps = false;
  u.uStrip = { value: strip };
  m.vertexShader = DOME_VERTEX;
  m.fragmentShader = domeFragment(w);
  m.needsUpdate = true;
  const c = new THREE.Color();
  const half = THREE.DataUtils.toHalfFloat;
  let mark = NaN;
  function paint() {
    for (let i = 0; i < STRIP; i += 1) {
      const h = ((i + 0.5) / STRIP) * 2 - 1;
      const bands = u.uBands.value;
      const t0 = Math.min(1, Math.max(0, h * 1.15 + 0.02));
      const t = t0 + (Math.floor(t0 * bands) / bands - t0) * 0.35;
      c.copy(u.uHaze.value).lerp(u.uMid.value, step01(0, 0.3, t));
      c.lerp(u.uTop.value, step01(0.26, 0.92, t));
      c.lerp(u.uHaze.value, (1 - step01(-0.05, 0.12, h)) * 0.6);
      c.lerp(fogColor, 1 - step01(-0.03, 0, h));
      data[i * 4] = half(c.r);
      data[i * 4 + 1] = half(c.g);
      data[i * 4 + 2] = half(c.b);
      data[i * 4 + 3] = half(w.airHorizon * 2 ** (-7 * Math.max(0, h)));
    }
    strip.needsUpdate = true;
  }
  return {
    step() {
      const now = u.uTop.value.r + u.uMid.value.g * 3 + u.uHaze.value.b * 7 + fogColor.g * 11 + u.uBands.value;
      if (now !== mark) {
        mark = now;
        paint();
      }
    },
    dispose() {
      strip.dispose();
    },
  };
}

/* ------------------------------------------------------------------ *
 * The shadows that are kept.
 * ------------------------------------------------------------------ */

/* The least a frame draws of the next map while one is being made ready.
 * A tenth of what every frame drew before in draws, a seventh in triangles. */
const FILL_DRAWS = 8;
const FILL_TRIANGLES = 40000;
/* How far toward the edge of what the current map covers the pilot is, zero
 * at its middle and one where a shadow in reach would be missing: when the
 * next map is begun, and when it has to be done. */
const FILL_FROM = 0.35;
const FILL_BY = 0.85;

/* What three's own shadow pass draws of a material's faces (shadowSide in its
 * WebGLShadowMap): the far side of a closed thing, so its lit face never
 * shades itself. */
const FAR_SIDE = {
  [THREE.FrontSide]: THREE.BackSide,
  [THREE.BackSide]: THREE.FrontSide,
  [THREE.DoubleSide]: THREE.DoubleSide,
};

function depthTarget(w, h) {
  const depth = new THREE.DepthTexture(w, h, THREE.UnsignedShortType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = THREE.LinearFilter;
  depth.magFilter = THREE.LinearFilter;
  /* The colour is never written nor read. A framebuffer has to have one, so
   * it is a byte a texel. */
  return new THREE.WebGLRenderTarget(w, h, {
    format: THREE.RedFormat,
    type: THREE.UnsignedByteType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    generateMipmaps: false,
    depthTexture: depth,
  });
}

function trianglesOf(o) {
  const g = o.geometry;
  const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
  return o.isInstancedMesh ? n * o.count : n;
}

/*
 * `casters` are meshes that will never move again, their world matrices up to
 * date. Each stops casting for three and is drawn here by a stand in that
 * shares its geometry, in a scene of nothing but stand ins.
 *
 * `size` is the widest a map may be, in texels. `span`, for a world too big
 * for one map, is how much of it a map covers and how much of that is shown,
 * in metres across the light: { half: [x, y], reach: [x, y], top }. The shown
 * part is an oval round the pilot whose edge fades, always inside the map, so
 * a swap from one map to the next changes nothing on screen: they agree
 * wherever either is shown, because both lie on one grid of texels. `top` is
 * the height the oval stops following the pilot up at, so from high over a
 * street its shadows are still there.
 */
function makeKeptShadow(renderer, dir, casters, { size, span, bias }, to = { map: U.map, matrix: U.matrix }) {
  const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const toLight = new THREE.Matrix4().makeBasis(right, up, dir).transpose();

  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  const materials = new Map();
  const box = new THREE.Box3();
  const m4 = new THREE.Matrix4();
  const all = new THREE.Box3();
  const items = [];
  for (const o of casters) {
    const src = Array.isArray(o.material) ? o.material[0] : o.material;
    const cut = src.alphaTest > 0 ? (src.alphaMap || src.map) : null;
    const key = `${src.side}|${cut ? src.uuid : ''}`;
    let mat = materials.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ side: FAR_SIDE[src.side] ?? THREE.DoubleSide, fog: false });
      mat.colorWrite = false;
      /* Pushed off by how steeply the face lies to the light, which is what
       * a low sun raking along a thin wall needs and a flat bias cannot give:
       * without it such a wall was combed with stripes. */
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = 1.5;
      mat.polygonOffsetUnits = 2;
      if (cut) {
        mat.map = src.map;
        mat.alphaMap = src.alphaMap;
        mat.alphaTest = src.alphaTest;
      }
      materials.set(key, mat);
    }
    let twin;
    if (o.isInstancedMesh) {
      twin = new THREE.InstancedMesh(o.geometry, mat, 0);
      twin.instanceMatrix = o.instanceMatrix;
      twin.count = o.count;
      o.computeBoundingBox();
      box.copy(o.boundingBox);
    } else {
      twin = new THREE.Mesh(o.geometry, mat);
      if (!o.geometry.boundingBox) {
        o.geometry.computeBoundingBox();
      }
      box.copy(o.geometry.boundingBox);
    }
    twin.matrixAutoUpdate = false;
    twin.matrixWorldAutoUpdate = false;
    twin.matrixWorld.copy(o.matrixWorld);
    twin.frustumCulled = false;
    twin.visible = false;
    scene.add(twin);
    box.applyMatrix4(m4.multiplyMatrices(toLight, o.matrixWorld));
    all.union(box);
    items.push({
      twin,
      x0: box.min.x,
      x1: box.max.x,
      y0: box.min.y,
      y1: box.max.y,
      triangles: trianglesOf(o),
    });
    o.castShadow = false;
    /* For the checks: whatever says this may never move again. */
    o.userData.keptShadow = true;
  }
  if (!items.length) {
    all.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  }

  /* Four texels of nothing round a map of the whole plot, so what lies past
   * it reads the clear depth and is lit, with no test for it at the pixel. */
  const halfX = span ? span.half[0] : (all.max.x - all.min.x) / 2;
  const halfY = span ? span.half[1] : (all.max.y - all.min.y) / 2;
  const wide = Math.max(halfX, halfY);
  const texel = (2 * wide) / (size - 8);
  const w = Math.ceil((2 * halfX) / texel / 8) * 8 + 8;
  const h = Math.ceil((2 * halfY) / texel / 8) * 8 + 8;
  const hx = (w * texel) / 2;
  const hy = (h * texel) / 2;
  const range = all.max.z - all.min.z + 2;

  const camera = new THREE.OrthographicCamera(-hx, hx, hy, -hy, 0, range);
  camera.matrixAutoUpdate = false;
  camera.matrixWorldAutoUpdate = false;
  const halfBias = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5 - bias / range,
    0, 0, 0, 1,
  );
  const at = new THREE.Vector3();
  const makeMap = () => ({
    target: depthTarget(w, h), matrix: new THREE.Matrix4(), x: 0, y: 0, ready: false,
  });
  let front = makeMap();
  let back = span ? makeMap() : null;

  /* The list of the map being drawn: `queue[done..count)` is still to come,
   * and the first `near` of it are all that can reach the part shown. */
  const queue = new Array(items.length);
  let count = 0;
  let near = 0;
  let done = 0;
  let left = 0;
  let total = 0;
  let filling = null;
  const tally = { fills: 0, swaps: 0, draws: 0, triangles: 0, frameDraws: 0, frameTriangles: 0,
    /* For the check: the most a frame drew since the craft was
     * last put down somewhere, and what was drawn at once then, of how many. */
    most: 0, landed: 0, landedOf: 0 };

  function aim(map, x, y) {
    map.x = Math.round(x / texel) * texel;
    map.y = Math.round(y / texel) * texel;
    map.ready = false;
    count = 0;
    near = 0;
    done = 0;
    total = 0;
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (it.x1 > map.x - hx && it.x0 < map.x + hx && it.y1 > map.y - hy && it.y0 < map.y + hy) {
        queue[count] = it;
        if (span && Math.abs(it.x0 + it.x1 - 2 * map.x) < it.x1 - it.x0 + 2 * span.reach[0] + 2 * texel
          && Math.abs(it.y0 + it.y1 - 2 * map.y) < it.y1 - it.y0 + 2 * span.reach[1] + 2 * texel) {
          queue[count] = queue[near];
          queue[near] = it;
          near += 1;
        }
        count += 1;
        total += it.triangles;
      }
    }
    left = total;
    filling = map;
  }

  /* Draw some of the map being made ready: at least `draws` and `triangles`,
   * and on until no more than `leave` triangles are to come. */
  function fill(draws, triangles, leave) {
    const first = done === 0;
    const from = done;
    let n = 0;
    let t = 0;
    while (done < count && (n < draws && t < triangles || left > leave)) {
      const it = queue[done];
      it.twin.visible = true;
      n += 1;
      t += it.triangles;
      left -= it.triangles;
      done += 1;
    }
    camera.matrixWorld.makeBasis(right, up, dir);
    at.copy(right).multiplyScalar(filling.x).addScaledVector(up, filling.y).addScaledVector(dir, all.max.z + 1);
    camera.matrixWorld.setPosition(at);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

    const target = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(filling.target);
    if (first) {
      renderer.clear(true, true, false);
    }
    if (n > 0) {
      renderer.render(scene, camera);
    }
    renderer.autoClear = auto;
    renderer.setRenderTarget(target);
    for (let i = from; i < done; i += 1) {
      queue[i].twin.visible = false;
    }
    tally.draws += n;
    tally.triangles += t;
    tally.frameDraws = n;
    tally.frameTriangles = t;
    if (first) {
      filling.matrix.copy(halfBias).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    }
    if (done >= count) {
      filling.ready = true;
      filling = null;
      tally.fills += 1;
    }
  }

  function show() {
    to.map.value = front.target.depthTexture;
    to.matrix.value.copy(front.matrix);
  }

  /* The one map of a whole plot, now: while it loads, and when the browser
   * gives a lost context back with every target blank. */
  function whole(x, y) {
    aim(front, x, y);
    fill(Infinity, Infinity, 0);
    show();
  }

  /* A map for somewhere the craft has been put and not flown to. What can
   * reach the part shown is drawn now, so no shadow is missing on the first
   * frame, and the rest over the next few, before the pilot can get to it.
   * Drawn whole it was the one frame in the town that did more than the
   * heaviest frame did before there was any of this. */
  function here(x, y) {
    aim(front, x, y);
    tally.most = 0;
    tally.landedOf = count;
    fill(near, Infinity, total);
    tally.landed = tally.frameDraws;
    front.ready = true;
    show();
  }

  const eye = new THREE.Vector3();
  const slackX = span ? hx - span.reach[0] : 0;
  const slackY = span ? hy - span.reach[1] : 0;
  const used = (map) => Math.max(Math.abs(eye.x - map.x) / slackX, Math.abs(eye.y - map.y) / slackY);

  let lost = false;
  const onRestore = () => {
    lost = true;
  };
  renderer.domElement.addEventListener('webglcontextrestored', onRestore);

  return {
    texel: [1 / w, 1 / h],
    range,
    /* Where the map being read lies across the light: its middle and half
     * its width and height, in metres. */
    lies: (out) => out.set(front.x, front.y, hx, hy),
    /* Once a frame, before the world is drawn. */
    step(focus) {
      tally.frameDraws = 0;
      tally.frameTriangles = 0;
      if (!span) {
        if (lost || !front.ready) {
          lost = false;
          whole((all.min.x + all.max.x) / 2, (all.min.y + all.max.y) / 2);
        }
        return;
      }
      eye.set(focus.x, Math.min(focus.y, span.top), focus.z).applyMatrix4(toLight);
      if (lost) {
        lost = false;
        filling = null;
        front.ready = false;
        back.ready = false;
      }
      const far = front.ready ? used(front) : Infinity;
      if (far > 1) {
        /* Past the edge with the next map not ready: a reset, not a flight. */
        filling = null;
        here(eye.x, eye.y);
      } else if (filling === front) {
        fill(FILL_DRAWS, FILL_TRIANGLES, total * (1 - Math.min(1, far / FILL_FROM)));
        tally.most = Math.max(tally.most, tally.frameDraws);
      } else if (!filling && far > FILL_FROM) {
        /* As far again past the pilot as they have come, so a map is made
         * for where they are going. */
        aim(back, 2 * eye.x - front.x, 2 * eye.y - front.y);
      }
      if (filling && filling !== front) {
        const share = Math.min(1, (far - FILL_FROM) / (FILL_BY - FILL_FROM));
        fill(FILL_DRAWS, FILL_TRIANGLES, total * (1 - Math.max(0, share)));
        tally.most = Math.max(tally.most, tally.frameDraws);
        if (back.ready && used(back) < far) {
          const old = front;
          front = back;
          back = old;
          back.ready = false;
          tally.swaps += 1;
          show();
        }
      }
      U.reach.value.set(
        0.5 + (eye.x - front.x) / (2 * hx),
        0.5 + (eye.y - front.y) / (2 * hy),
        (2 * hx) / span.reach[0],
        (2 * hy) / span.reach[1],
      );
    },
    stats: () => ({
      size: [w, h], maps: span ? 2 : 1, texel, range, casters: items.length,
      largest: items.reduce((m, it) => Math.max(m, it.triangles), 0), ...tally,
    }),
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', onRestore);
      front.target.depthTexture.dispose();
      front.target.dispose();
      if (back) {
        back.target.depthTexture.dispose();
        back.target.dispose();
      }
      for (const m of materials.values()) {
        m.dispose();
      }
      for (const it of items) {
        if (it.twin.isInstancedMesh) {
          it.twin.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(16), 16);
          it.twin.dispose();
        }
      }
    },
  };
}

/*
 * Light a world this way. Called once it is built and before its programs are
 * linked (./warm.js), with its key light already set up as the map wants the
 * moving shadows drawn.
 *
 *   look     { dir: [x, y, z] to the sun, warm, cool: the air's two colours,
 *              airDensity per metre, airMax, airHorizon }
 *   sun      the world's key light
 *   dome     the sky's, and `fog` the colour the land goes to under it
 *   casters  what is never going to move, or null for a world with no shadows
 *   shadow   { size, span, bias, normalBias }: see makeKeptShadow. And for a
 *            world with a span and long views, `far`: the width in texels of
 *            one more map, of everything, drawn once and read past the span
 *
 * Returns { kept, step( focus ), stats, dispose }. On WebGL 1, which has no
 * depth comparison, the shadows and the dome stay as they were and only the
 * light changes.
 */
export function sunWorld(renderer, { look, sun, dome, fog, casters, shadow }) {
  const dir = new THREE.Vector3(...look.dir).normalize();
  const gl2 = renderer.capabilities.isWebGL2 !== false;
  const keep = Boolean(casters && shadow && gl2);
  const movers = keep && sun.castShadow;
  const w = {
    dir,
    warm: new THREE.Color(look.warm),
    cool: new THREE.Color(look.cool),
    airDensity: look.airDensity,
    airMax: look.airMax,
    airHorizon: look.airHorizon,
    kept: keep,
    movers,
    rolling: Boolean(keep && shadow.span),
    far: Boolean(keep && shadow.span && shadow.far),
    farBias: 0,
    normalBias: shadow ? shadow.normalBias : 0,
    /* One texel of the kept map, as a share of it. */
    texel: [0, 0],
  };
  let maps = null;
  if (keep) {
    maps = makeKeptShadow(renderer, dir, casters, shadow);
    w.texel = maps.texel;
  }
  let far = null;
  if (w.far) {
    far = makeKeptShadow(renderer, dir, casters, { size: shadow.far, span: null, bias: 0 }, { map: U.far, matrix: { value: new THREE.Matrix4() } });
    /* What the near map's bias does not cover of a texel this much wider. */
    w.farBias = (0.6 * far.stats().texel) / far.range;
  }
  const here = new THREE.Vector4();
  const all = new THREE.Vector4();
  w.key = `|sun${[look.dir, look.warm, look.cool, look.airDensity, look.airMax, look.airHorizon,
    keep ? 1 : 0, movers ? 1 : 0, w.rolling ? 1 : 0, w.normalBias, w.texel, ...(w.far ? [w.farBias] : [])].join(',')}`;
  world = w;
  const sky = gl2 ? sunDome(dome, w, fog) : null;
  if (movers) {
    /* three draws what still moves into a map made here instead of its own,
     * so it has a depth texture the GPU can compare against. three only
     * brings the light's camera up to date when it makes the map itself. */
    const s = sun.shadow.mapSize;
    sun.shadow.map = depthTarget(s.x, s.y);
    sun.shadow.map.texture.name = 'sunMoving';
    sun.shadow.camera.updateProjectionMatrix();
    U.move.value = sun.shadow.map.depthTexture;
  }
  return {
    kept: keep,
    step(focus) {
      if (sky) {
        sky.step();
      }
      if (maps) {
        maps.step(focus);
      }
      if (far) {
        far.step(focus);
        maps.lies(here);
        far.lies(all);
        const sx = here.z / all.z;
        const sy = here.w / all.w;
        U.farAt.value.set(sx, sy, 0.5 - 0.5 * sx + (here.x - all.x) / (2 * all.z), 0.5 - 0.5 * sy + (here.y - all.y) / (2 * all.w));
      }
    },
    stats: () => (maps ? { ...maps.stats(), ...(far ? { far: far.stats() } : null) } : null),
    dispose() {
      if (sky) {
        sky.dispose();
      }
      if (maps) {
        maps.dispose();
      }
      if (far) {
        far.dispose();
      }
      if (movers) {
        sun.shadow.map.depthTexture.dispose();
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      if (world === w) {
        clearSunWorld();
      }
    },
  };
}
