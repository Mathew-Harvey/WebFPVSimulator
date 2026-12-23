/*
 * crowns.js: a tree past where every leaf of it is drawn. It was two dozen
 * flat colours in the tree's outline, and at fifty metres that is a ball on a
 * stick: the owner, on a picture of one, "not poly world".
 *
 * So the near tree itself is drawn, once, under the loading screen, from three
 * heights on to one page of pictures, with a pen line round it and round every
 * clump in it, and from forty metres out a tree is its picture stood up: two
 * triangles where it was fifty, turned to the lens in the vertex shader, from
 * whichever of the three heights is nearest the lens's own. It is lit as a
 * round thing is, by the light of the place at its hour, so the sun is on the
 * same side of it as of the ones near by.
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
import { cel } from '../city/vendored/core/toon.js';
import { quad } from '../../render/glow.js';

/* How far up the lens is for each row of the page, radians, and where one row
 * gives way to the next. */
const ROWS = [0.08, 0.5, 1.02];
const TURN = [0.28, 0.76];
/* A picture is this many of a tree's heights a side, its middle half way up. */
const SIDE = 1.2;

const LEAF = {
  vertexShader: `
    attribute vec3 color;
    varying vec3 vHue;
    varying vec3 vN;
    void main() {
      vHue = color;
      vN = normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }`,
  /* light from over it in two flats, and the rest is the place's own sun */
  fragmentShader: `
    varying vec3 vHue;
    varying vec3 vN;
    void main() {
      float k = smoothstep( 0.05, 0.2, normalize( vN ).y );
      gl_FragColor = vec4( vHue * mix( vec3( 0.6, 0.62, 0.78 ), vec3( 1.06 ), k ), 1.0 );
    }`,
};
/* The pen: a line outside the shape, and one inside it wherever a clump stands
 * in front of what is behind. */
const PEN = `
  uniform sampler2D tLeaf;
  uniform sampler2D tDeep;
  uniform vec2 uPx;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D( tLeaf, vUv );
    float d = texture2D( tDeep, vUv ).x;
    float round1 = 0.0;
    float back = 0.0;
    for ( int i = 0; i < 8; i ++ ) {
      float a = float( i ) * 0.7854;
      vec2 o = vec2( cos( a ), sin( a ) );
      round1 = max( round1, texture2D( tLeaf, vUv + o * uPx * 1.5 ).a );
      back = max( back, d - texture2D( tDeep, vUv + o * uPx ).x );
    }
    vec3 ink = vec3( 0.012, 0.010, 0.026 );
    float line = smoothstep( 0.016, 0.034, back ) * c.a * 0.72;
    vec3 col = mix( ink, c.rgb / max( c.a, 0.001 ), step( 0.02, c.a ) * c.a );
    col = mix( col, ink, line );
    gl_FragColor = vec4( col, max( c.a, round1 ) );
  }`;

/*
 * `shapes` is { kind: [a look, another] }, each a tree `tall` high with its
 * foot at nought; `size` how many pixels a picture is. Returns { material,
 * add(q, tree), mesh..., dispose }.
 */
export function paintCrowns(renderer, shapes, { size, tall, anisotropy = 4 }) {
  const kinds = Object.keys(shapes);
  const cols = kinds.length * 2;
  const wide = size * cols;
  const high = size * ROWS.length;
  const twice = Math.max(wide, high) * 2 <= Math.min(8192, renderer.capabilities.maxTextureSize) ? 2 : 1;
  const srgb = {
    type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false,
  };
  const raw = new THREE.WebGLRenderTarget(wide * twice, high * twice, { ...srgb, depthTexture: new THREE.DepthTexture(wide * twice, high * twice, THREE.UnsignedIntType) });
  const page = new THREE.WebGLRenderTarget(wide, high, {
    ...srgb, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy,
  });
  const leaf = new THREE.ShaderMaterial(LEAF);
  const half = (SIDE * tall) / 2;
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0, tall * 3);
  const scene = new THREE.Scene();
  const was = {
    rt: renderer.getRenderTarget(), auto: renderer.autoClear, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), shadow: renderer.shadowMap.autoUpdate, need: renderer.shadowMap.needsUpdate,
  };
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = false;
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(raw);
  renderer.clear(true, true, false);
  /* how wide each kind is, so a cedar's picture is not mostly air */
  const reach = {};
  kinds.forEach((kind, k) => {
    reach[kind] = 0;
    shapes[kind].forEach((g, look) => {
      g.computeBoundingBox();
      const b = g.boundingBox;
      reach[kind] = Math.min(1, Math.max(reach[kind], (Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.06) / half));
      const m = new THREE.Mesh(g, leaf);
      m.frustumCulled = false;
      scene.add(m);
      ROWS.forEach((up, row) => {
        cam.position.set(0, tall / 2 + Math.sin(up) * tall * 1.5, Math.cos(up) * tall * 1.5);
        cam.up.set(0, 1, 0);
        cam.lookAt(0, tall / 2, 0);
        cam.updateMatrixWorld(true);
        raw.viewport.set((k * 2 + look) * size * twice, row * size * twice, size * twice, size * twice);
        renderer.setRenderTarget(raw);
        renderer.render(scene, cam);
      });
      scene.remove(m);
    });
  });
  const pen = quad(PEN, { tLeaf: { value: raw.texture }, tDeep: { value: raw.depthTexture }, uPx: { value: new THREE.Vector2(1 / wide, 1 / high) } });
  renderer.setRenderTarget(page);
  renderer.clear(true, false, false);
  pen.quad.render(renderer);
  renderer.setRenderTarget(was.rt);
  renderer.autoClear = was.auto;
  renderer.setClearColor(was.colour, was.alpha);
  renderer.shadowMap.autoUpdate = was.shadow;
  renderer.shadowMap.needsUpdate = was.need;
  pen.quad.dispose();
  pen.mat.dispose();
  leaf.dispose();
  raw.depthTexture.dispose();
  raw.dispose();

  const material = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x46507c, cache: false, map: page.texture, alphaTest: 0.42,
  });
  /* what has 'decal' in its name throws no shadow in the map of the whole place
   * (../downhill/light.js): the plain trees do that for these */
  material.name = 'decal crowns';
  const user = material.onBeforeCompile;
  const mine = user && 'comicUser' in user ? user.comicUser : user;
  const wasKey = material.customProgramCacheKey;
  const userKey = wasKey && 'comicUserKey' in wasKey ? wasKey.comicUserKey : wasKey;
  const key = userKey ? String(userKey.call(material)) : '';
  const stood = (shader, r) => {
    if (mine) {
      mine.call(material, shader, r);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aCard;`)
      .replace('#include <beginnormal_vertex>', `
        /* aCard: across and up the picture, how high the tree is, and which
         * picture, twice, and one more for its mirror */
        vec3 crMid = position + vec3( 0.0, 0.5 * aCard.z, 0.0 );
        vec3 crTo = cameraPosition - crMid;
        float crFlat = max( length( crTo.xz ), 0.01 );
        float crUp = atan( crTo.y, crFlat );
        float crRow = step( ${TURN[0]}, crUp ) + step( ${TURN[1]}, crUp );
        float crAt = crRow < 0.5 ? ${ROWS[0]} : ( crRow < 1.5 ? ${ROWS[1]} : ${ROWS[2]} );
        vec2 crDir = crTo.xz / crFlat;
        vec3 crN = vec3( crDir.x * cos( crAt ), sin( crAt ), crDir.y * cos( crAt ) );
        vec3 crRight = vec3( crDir.y, 0.0, -crDir.x );
        vec3 crTall = vec3( -crDir.x * sin( crAt ), cos( crAt ), -crDir.y * sin( crAt ) );
        vec3 objectNormal = normalize( crRight * aCard.x * 1.25 + crTall * ( aCard.y * 0.9 + 0.1 ) + crN * 0.62 );`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = crMid + ( crRight * aCard.x + crTall * aCard.y ) * ( ${(SIDE / 2).toFixed(3)} * aCard.z );
        float crCell = floor( aCard.w * 0.5 );
        float crFlip = 1.0 - 2.0 * ( aCard.w - 2.0 * crCell );
        vMapUv = vec2( ( crCell + 0.5 + 0.5 * aCard.x * crFlip ) / ${cols}.0, ( crRow + 0.5 + 0.5 * aCard.y ) / ${ROWS.length}.0 );`);
  };
  material.onBeforeCompile = stood;
  material.customProgramCacheKey = () => `${key}|crowns${cols}`;
  material.needsUpdate = true;
  return {
    material,
    page,
    kinds,
    /* one tree more in `q` { pos, card, col, idx, n } */
    add(q, t) {
      const k = kinds.indexOf(t.kind);
      const j = ((t.x * 7.3 + t.z * 3.1) % 1 + 1) % 1;
      const look = j * 2 >= 1 ? 1 : 0;
      const cell = (k * 2 + look) * 2 + (((j * 17) % 1) > 0.5 ? 1 : 0);
      const s = 0.86 + 0.26 * ((j * 5.3) % 1);
      const w = reach[t.kind];
      for (const [x, y] of [[-w, -1], [w, -1], [w, 1], [-w, 1]]) {
        q.pos.push(t.x, t.y, t.z);
        q.card.push(x, y, t.h, cell);
        q.col.push(s, s, s * 0.98);
      }
      q.idx.push(q.n, q.n + 1, q.n + 2, q.n, q.n + 2, q.n + 3);
      q.n += 4;
    },
    dispose() {
      page.dispose();
      material.dispose();
    },
  };
}
