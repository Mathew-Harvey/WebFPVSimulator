/*
 * drawn.js: puts the drawn surfaces (./surfaces.js) on a world.
 *
 * HOW, AND WHAT IT COSTS. The maps this is for are a few big batches with
 * their colours on the vertices, and a texture the ordinary way would need a
 * material a surface, which is the draw calls they were batched to be rid of.
 * So all the tiles are one texture, and a vertex carries which of them it
 * wears and where on it that point lies. Both are worked out here, once,
 * while the map loads: which, from the colour, which in the town and in the
 * kit is one to one with what a thing is made of, and where, from the point's
 * place in the world, so a wall and the next wall are one run of blocks. A
 * frame then does ONE read of one texture and one multiply a pixel. No draw
 * call, no pass, no target, no material and nothing done a frame.
 *
 * The first version sent one byte a vertex and had the vertex stage work the
 * place out. That is a seventh of the memory, and it was the dearest thing in
 * here: a fifth of a frame in the town, which draws a million vertices.
 *
 * The map says which colour is which (`surfaceOf`); a colour nobody named
 * goes by its hue and the way it faces.
 *
 * A mesh with no such numbers reads them as 0, `none`, a tile with nothing
 * on it. It
 * is how everything that moves is left alone: a mark that lay still in the
 * world while a car drove through it would be the end of the illusion.
 *
 * Like ./sunworld.js, whose worlds are the only ones to ask, this goes into
 * the toon materials through the hook in ./comic.js and is gone again when
 * the next world is built.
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
import { LAYER, SURFACES, drawSurfaces } from './surfaces.js';

let on = false;
const U = {
  tile: { value: null },
};
const N = SURFACES.length;

/* A place on a tile is kept in this many steps, so 16 bits reach 256 tiles
 * either way from the middle of the world, and a step is under four
 * centimetres of the biggest of them. */
const STEPS = 128;

/*
 * `drawn` is a vertex's place on the tile and which tile it is. An instanced
 * mesh is the one thing that cannot be told beforehand, each copy standing
 * somewhere else: there it holds how many steps of the tile a metre is, and
 * whether this is a face to be walked on, and the vertex stage does the rest.
 */
const VERT_HEAD = `
attribute vec4 drawn;
varying vec2 vDrawn;
flat varying float vDrawnTile;`;

const VERT_BODY = `
  #ifdef USE_INSTANCING
  {
    vec3 drawnW = ( modelMatrix * ( instanceMatrix * vec4( transformed, 1.0 ) ) ).xyz * drawn.x;
    vDrawn = ( drawn.w > 0.5 ? drawnW.xz : vec2( ( drawnW.x + drawnW.z ) * 0.8, drawnW.y + ( drawnW.x - drawnW.z ) * 0.2 ) ) * ${1 / STEPS};
  }
  #else
    vDrawn = drawn.xy * ${1 / STEPS};
  #endif
  vDrawnTile = drawn.z;`;

const FRAG_HEAD = `
uniform mediump sampler2DArray uDrawnTile;
varying vec2 vDrawn;
flat varying float vDrawnTile;`;

/* Ink and damp are a little blue and a chip a little warm, on the paint that
 * is there, so one number does for every colour. */
const FRAG_BODY = `
  diffuseColor.rgb *= texture( uDrawnTile, vec3( vDrawn, vDrawnTile ), -0.5 ).r * vec3( 2.024, 2.008, 1.828 ) + vec3( -0.016, 0.0, 0.082 );`;

/*
 * A TREE. Its canopy was a bunch of balloons: smooth blobs with one hard line
 * of shade across each. Three things to the canopies' own program, and no
 * triangle more. The leaves are drawn on it, laid on by whichever way that
 * bit of the blob faces. The line between lit and shaded breaks leaf by leaf,
 * because a pale leaf leans to the sun and a deep one away. And the rim is cut
 * along the leaves: near the edge of what the eye sees of a blob a deep leaf
 * is not drawn, so what is behind shows between the pale ones, and the pen
 * follows that and not a circle. The blob is drawn CUT_GROW larger, which is
 * what the cut takes off again, so a tree is as big as it was.
 *
 * Nothing solid moves: a branch tip was brushed and not hit before this too.
 */
const CUT_GROW = 0.12;
const LEAF = LAYER.leaf;
const LEAF_VERT_HEAD = `
varying vec3 vDrawnP;
varying vec3 vDrawnN;`;
const LEAF_VERT_BODY = `
  transformed += objectNormal * ${CUT_GROW};
  {
    vec4 drawnW = vec4( transformed, 1.0 );
    vec3 drawnN = objectNormal;
    #ifdef USE_INSTANCING
      drawnW = instanceMatrix * drawnW;
      drawnN = mat3( instanceMatrix ) * drawnN;
    #endif
    vDrawnP = ( modelMatrix * drawnW ).xyz * ${(1 / SURFACES[LEAF].m).toFixed(6)};
    vDrawnN = mat3( modelMatrix ) * drawnN;
  }`;
const LEAF_FRAG_HEAD = `
uniform mediump sampler2DArray uDrawnTile;
varying vec3 vDrawnP;
varying vec3 vDrawnN;`;
const LEAF_FRAG_COLOR = `
  vec3 drawnA = abs( vDrawnN );
  float drawnLeaf = texture( uDrawnTile, vec3( drawnA.y > max( drawnA.x, drawnA.z ) ? vDrawnP.xz : ( drawnA.x > drawnA.z ? vDrawnP.zy : vDrawnP.xy ), ${LEAF}.0 ), -0.5 ).r * 2.0 - 1.0;
  diffuseColor.rgb *= 1.0 + drawnLeaf * vec3( 1.0, 0.9, 0.8 );`;
const LEAF_FRAG_NORMAL = `
  if ( dot( normal, normalize( vViewPosition ) ) + drawnLeaf * 1.3 < 0.36 ) discard;
  #if NUM_DIR_LIGHTS > 0
    normal = normalize( normal + directionalLights[ 0 ].direction * drawnLeaf * 1.2 );
  #endif`;

function leafInject(shader) {
  shader.uniforms.uDrawnTile = U.tile;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>${LEAF_VERT_HEAD}`)
    .replace('#include <project_vertex>', `${LEAF_VERT_BODY}
  #include <project_vertex>`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>${LEAF_FRAG_HEAD}`)
    .replace('#include <color_fragment>', `#include <color_fragment>${LEAF_FRAG_COLOR}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${LEAF_FRAG_NORMAL}`);
}

/* Asked for every toon program, as sunInject is. A surface with a picture on
 * it, a sign say, is drawn already, unless the map says to draw over it. */
const wants = (material) => on && !(material && material.map && !material.userData.drawnOver);

export function drawnInject(shader, material) {
  if (!wants(material) || shader.vertexShader.includes('vDrawn') || !shader.vertexShader.includes('#include <project_vertex>')
    || !shader.fragmentShader.includes('#include <color_fragment>')) {
    return;
  }
  if (material.userData.comicFoliage) {
    leafInject(shader);
    return;
  }
  shader.uniforms.uDrawnTile = U.tile;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>${VERT_HEAD}`)
    .replace('#include <project_vertex>', `#include <project_vertex>${VERT_BODY}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>${FRAG_HEAD}`)
    .replace('#include <color_fragment>', `#include <color_fragment>${FRAG_BODY}`);
}

export function drawnKey(material) {
  if (!wants(material)) {
    return '';
  }
  return material.userData.comicFoliage ? '|leaves' : '|drawn';
}

export function clearDrawn() {
  on = false;
  U.tile.value = null;
}

/*
 * What a thing is made of, by the name its colour goes by in the town's
 * palette and in the kit. In order, and the first that fits is it. Glass,
 * cloth, print, water, lines, small bright things and anything wound or
 * woven stay clean: a mark on them is noise.
 */
const NAMED = [
  [/glass|curtain|water|line|tactile|ink|sky|haze|cloud|fog|mirror|lamp|lantern|noren|rope|net|hazard|insulator|cat|umbrella|basket|petal|steam|screen|ema|bib|casting|lit$/i, 'none'],
  [/roof|awning|tile(?!d)/i, 'tile'],
  [/cedarBark|trunk|Wood$|Bark/, 'bark'],
  [/shrineWood|onsenWood|torii|plywood|toeBoard|plank|sleeper|desk|board|corridor|deck/i, 'board'],
  [/blossom|leaf|bamboo|cedar|grove|litter|hedge/i, 'leaf'],
  [/grass|bracken|moss/i, 'grass'],
  [/dirt|gravel|ballast|clay|sand|earth/i, 'dirt'],
  [/road|asphalt/i, 'asphalt'],
  [/sidewalk|paving|onsenSlab/i, 'paving'],
  [/brick|^block|curb|stone|gutter/i, 'block'],
  [/container|crane|sheet|bridge|billboard|tank|steel|metal|rail|shutter|crate|bin$|vend|mast|cabinet|locker|freezer|rust|pylon|scaffold|grating|train|taxi|trim/i, 'metal'],
  [/concrete|slab|rubble|band|tunnel|bore/i, 'concrete'],
  [/wall|plaster/i, 'plaster'],
];

/* And what those have no word for in the props of all the other maps
 * (../props/). Apart, so the town and the yard are drawn as they were. */
const NAMED_MORE = [
  /* the ground of a real place (../props/earth.js): open sand and snow are
   * clean, and rock is not masonry */
  [/^ew(Sand|Snow|Blossom)$/, 'none'],
  [/^ew(Earth|Scrub|Rock|Cliff)$/, 'dirt'],
  [/^ew(Turf|Meadow|Grass)$/, 'grass'],
  [/^ew(Pine|Gum)$/, 'leaf'],
  [/^ewPale$/, 'bark'],
  /* The words above read wrong in a longer name: the ice in arIce is not
   * rice, nor the pink in ymWallPink ink, a shrine's wood is planed and a
   * cedar's trunk is not leaves. */
  [/Ice(?![a-z])/, 'none'],
  [/^wall|Wall|House|Tower$|Mint$|^(ym|cx|sk)Pink/, 'plaster'],
  [/trunk$/i, 'bark'],
  [/^(home|sc|sf|tg)\w*Wood$|ShrineWood$/, 'board'],
  [/Oak|Olive$|Fir(Dark)?$|Forest$|pine(?!\w*bark)/i, 'leaf'],
  [/path$|trail|riverBed|Field$|^sqTrack|basalt/i, 'dirt'],
  [/^sqStraw/, 'grass'],
  [/^ymPave/, 'paving'],
  [/Stand$|Cut$|Pod$/, 'concrete'],
  [/Walk$|^fkFloor/, 'slab'],
  [/^dkBox|Hull|Hatch$|Sphere$|Tin(?![a-z])|vermilion/, 'metal'],
  ...NAMED,
  [/cloth|futon|canvas|carpet|rug$|sofa|cushion|tatami|banner|nobori|tyre|wheel|seat|chair|sail|inflate|balloon|book|binder|leather|mattress|tent|skin|paper|vinyl|wrap|tarp|wicker|soot|snow|tonbo|carp$|fox|camel(?!Dark)/i, 'none'],
  [/thatch|straw|hay$|reed|hedge/i, 'bark'],
  [/timber|firewood|logEnd|pallet|ply[A-C]|bench|fence/i, 'board'],
  [/maple|ivy|fern|weed|bush|pine\d|larch|wisteria|cabbage|seedling|rice/i, 'leaf'],
  [/pasture|mown|lawn|turf|bund|forestFloor|pitchB?$|stubble|paddy/i, 'grass'],
  [/rock|soil|Ore$|coal|mxTrack|tetra/i, 'dirt'],
  [/tarmac|pitLane|cinder/i, 'asphalt'],
];

/* `surfaceOf` for a table of names and colours: the town's palette is one,
 * the kit's materials another. The first name a colour goes by is its own. */
export function coloursOf(table, more = false) {
  const rules = more ? NAMED_MORE : NAMED;
  const by = new Map();
  for (const [name, hex] of table) {
    const rule = rules.find(([r]) => r.test(name));
    if (rule && !by.has(hex)) {
      by.set(hex, rule[1]);
    }
  }
  return (hex) => by.get(hex);
}

/* What a colour nobody named is made of, by its hue and the way it faces. */
const hsl = { h: 0, s: 0, l: 0 };
const paint = new THREE.Color();
function guess(hex, ny) {
  paint.setHex(hex).getHSL(hsl);
  const green = hsl.h > 0.19 && hsl.h < 0.47 && hsl.s > 0.09;
  const brown = hsl.h > 0.02 && hsl.h < 0.13 && hsl.s > 0.16;
  if (hsl.l < 0.16) {
    return LAYER.none;
  }
  if (ny > 0.9) {
    if (green) {
      return LAYER.grass;
    }
    if (brown) {
      return LAYER.dirt;
    }
    return LAYER.slab;
  }
  if (green) {
    return LAYER.grass;
  }
  if (ny > 0.25) {
    return hsl.l < 0.6 ? LAYER.tile : LAYER.concrete;
  }
  if (hsl.s > 0.45 && hsl.l < 0.72) {
    return LAYER.metal;
  }
  if (brown && hsl.l < 0.62) {
    return LAYER.board;
  }
  return hsl.l < 0.7 ? LAYER.concrete : LAYER.plaster;
}

/* The guess by name, for a prop and not the ground: a brown top is a table
 * or a deck there and not earth, and a pale one a slab, a dark flat one is
 * tarmac, and a green wall is painted green. */
export function propOf(hex, ny) {
  const t = SURFACES[guess(hex, ny)].name;
  if (t === 'dirt') {
    return hsl.l > 0.5 ? 'slab' : 'board';
  }
  if (t === 'grass' && ny < 0.25) {
    return 'plaster';
  }
  return t === 'slab' && hsl.l < 0.42 ? 'asphalt' : t;
}

/* The same for open land a map has made itself, the hills, the snow and the
 * sand: never a slab or a tile, whatever it faces. Snow and pale sand stay
 * clean, because the comic layer has marks of its own for ground. */
export function landOf(hex) {
  paint.setHex(hex).getHSL(hsl);
  if (hsl.l < 0.16 || (hsl.l > 0.72 && hsl.s < 0.3) || hsl.l > 0.86) {
    return 'none';
  }
  if (hsl.h > 0.19 && hsl.h < 0.47 && hsl.s > 0.09) {
    return 'grass';
  }
  return 'dirt';
}

/* Whether a colour lying on top of something is snow or ice, on a map that
 * has them: nothing is drawn on it, whatever else goes by that white. */
export function snowOn(hex, ny) {
  paint.setHex(hex).getHSL(hsl);
  return ny > 0.25 && hsl.l > 0.74;
}

/*
 * The same again for a map that is mostly rooms, given what the colour said
 * it was, if anything did. Green there is paint and not a lawn, a brown floor
 * is boards and not earth, and a ceiling is left alone. In a `home`, as
 * against a workshop or a ruin, the walls are whole.
 */
const HOME = { plaster: 'painted', concrete: 'painted', slab: 'painted' };
export function indoorsOf(named, hex, ny, home) {
  if (ny < -0.9) {
    return 'none';
  }
  let t = named;
  if (t === undefined) {
    t = propOf(hex, ny);
    if (t === 'grass') {
      t = 'plaster';
    }
  } else if (t === 'dirt' && ny < 0.9) {
    t = 'board';
  }
  return home ? HOME[t] ?? t : t;
}

/*
 * A crown cut from flat facets, every corner with a normal for each face it
 * is on. The leaves are cut and shaded by which way the crown faces, so on
 * one of these whole facets went at once and the rest stood apart in shards.
 * Every corner in one place takes the one way they face between them, which
 * is a round crown of the same few triangles. Nothing for one that is round
 * already.
 */
function roundCrown(g) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const at = new Map();
  const group = new Int32Array(pos.count);
  const sum = [];
  for (let i = 0; i < pos.count; i += 1) {
    const k = `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`;
    let n = at.get(k);
    if (n === undefined) {
      n = at.size;
      at.set(k, n);
      sum.push(0, 0, 0);
    }
    group[i] = n;
    sum[n * 3] += nor.getX(i);
    sum[n * 3 + 1] += nor.getY(i);
    sum[n * 3 + 2] += nor.getZ(i);
  }
  let apart = 0;
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const n = group[i] * 3;
    const l = Math.hypot(sum[n], sum[n + 1], sum[n + 2]);
    const own = l < 1e-4;
    const x = own ? nor.getX(i) : sum[n] / l;
    const y = own ? nor.getY(i) : sum[n + 1] / l;
    const z = own ? nor.getZ(i) : sum[n + 2] / l;
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
    if (x * nor.getX(i) + y * nor.getY(i) + z * nor.getZ(i) < 0.97) {
      apart += 1;
    }
  }
  if (apart > pos.count * 0.2) {
    g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  }
}

/*
 * One mesh's numbers, for `drawn` above. A vertex whose own normal is its
 * face's is on a flat, and is laid on by the axis the flat faces most; one
 * shared round a curve has no such face and is laid on a way that never
 * breaks, or the drawing would tear wherever two corners of a triangle chose
 * differently. A wall's place along the tile is moved by where the wall
 * stands, or every wall in a street would have the same crack a stride from
 * its corner.
 */
const nm = new THREE.Matrix3();
const vn = new THREE.Vector3();
const at = new THREE.Vector3();
function mark(o, surfaceOf) {
  const g = o.geometry;
  const m = o.material;
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const col = m.vertexColors ? g.attributes.color : null;
  const n = pos.count;
  const out = new Int16Array(n * 4);
  const flat = new Uint8Array(n).fill(1);
  const ix = g.index;
  const tris = Math.floor((ix ? ix.count : n) / 3);
  for (let t = 0; t < tris; t += 1) {
    const a = ix ? ix.getX(t * 3) : t * 3;
    const b = ix ? ix.getX(t * 3 + 1) : t * 3 + 1;
    const c = ix ? ix.getX(t * 3 + 2) : t * 3 + 2;
    const ax = pos.getX(a);
    const ay = pos.getY(a);
    const az = pos.getZ(a);
    const ux = pos.getX(b) - ax;
    const uy = pos.getY(b) - ay;
    const uz = pos.getZ(b) - az;
    const wx = pos.getX(c) - ax;
    const wy = pos.getY(c) - ay;
    const wz = pos.getZ(c) - az;
    const x = uy * wz - uz * wy;
    const y = uz * wx - ux * wz;
    const z = ux * wy - uy * wx;
    const near = 0.97 * Math.sqrt(x * x + y * y + z * z);
    if (near === 0) {
      continue;
    }
    for (let k = 0; k < 3; k += 1) {
      const i = k === 0 ? a : (k === 1 ? b : c);
      if (Math.abs(x * nor.getX(i) + y * nor.getY(i) + z * nor.getZ(i)) < near) {
        flat[i] = 0;
      }
    }
  }
  nm.getNormalMatrix(o.matrixWorld);
  const base = m.color.getHex();
  /* Some maps keep a merged batch's colours as they were picked and turn
   * them linear in the shader (../maps/sunny/palette.js). */
  const space = m.userData.srgbColors ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
  const c = new THREE.Color();
  const seen = new Map();
  const name = o.name;
  for (let i = 0; i < n; i += 1) {
    vn.set(nor.getX(i), nor.getY(i), nor.getZ(i)).applyMatrix3(nm).normalize();
    const ax = Math.abs(vn.x);
    const az = Math.abs(vn.z);
    const hex = col ? c.setRGB(col.getX(i), col.getY(i), col.getZ(i), space).multiply(m.color).getHex() : base;
    const up = vn.y > 0.9 ? 2 : (vn.y > 0.25 ? 1 : (vn.y < -0.9 ? 3 : 0));
    const key = hex * 4 + up;
    let layer = seen.get(key);
    if (layer === undefined) {
      const named = surfaceOf(hex, vn.y, name, o);
      layer = named === undefined ? guess(hex, vn.y) : LAYER[named];
      seen.set(key, layer);
    }
    const flatUp = Math.abs(vn.y) > 0.9;
    const k = STEPS / SURFACES[layer].m;
    out[i * 4 + 2] = layer;
    if (o.isInstancedMesh) {
      out[i * 4] = Math.round(k);
      out[i * 4 + 3] = flatUp ? 1 : 0;
      continue;
    }
    at.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
    let u;
    let v;
    if (!flat[i]) {
      u = (at.x + at.z) * 0.8;
      v = at.y + (at.x - at.z) * 0.2;
    } else if (flatUp || vn.y > 0.45) {
      /* a floor, or a roof, whose courses run across its slope */
      const turned = !flatUp && ax > az;
      u = turned ? at.z : at.x;
      v = turned ? -at.x : -at.z;
    } else {
      u = ax > az ? at.z + at.x * 0.37 : at.x + at.z * 0.37;
      v = at.y;
    }
    /* Past the end of a short, 1.2 km out on grass, the number comes round
     * again a whole number of tiles off, and the one row of triangles it
     * comes round in is seen from so far that the tile is plain there. */
    out[i * 4] = Math.round(u * k);
    out[i * 4 + 1] = Math.round(v * k);
  }
  return out;
}

/* The tiles as they were last drawn, for the next map: they are the same on
 * every one, and drawing them is a third to a half of a second of a load. The
 * texture on show holds these bytes anyway, so while a map is up this is not
 * a second copy. */
let page = null;
function pageOf(size, list) {
  if (!page || page.size !== size || page.list !== list) {
    page = { size, list, data: drawSurfaces(size, list) };
  }
  return page.data;
}

/* The tiles, as a texture: every map's, or a map's own `list`. */
export function tileOf(renderer, size, sharp = 1, list = SURFACES) {
  const tile = new THREE.DataArrayTexture(pageOf(size, list), size, size, list.length);
  tile.format = THREE.RedFormat;
  tile.type = THREE.UnsignedByteType;
  tile.wrapS = THREE.RepeatWrapping;
  tile.wrapT = THREE.RepeatWrapping;
  tile.minFilter = sharp > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearMipmapNearestFilter;
  tile.magFilter = THREE.LinearFilter;
  tile.anisotropy = Math.min(sharp, renderer.capabilities.getMaxAnisotropy());
  tile.generateMipmaps = true;
  tile.unpackAlignment = 1;
  tile.needsUpdate = true;
  return tile;
}

/*
 * Mark everything under `roots` that is still, and hand the toon materials
 * their tiles. `size` is a tile's side in texels, `sharp` the filtering along
 * a slanting floor: at 1 a pixel is one read of four texels and no more, for
 * a graphics card with nothing to spare. Call it after sunWorld and before the first draw.
 */
export function drawWorld(renderer, roots, { size, sharp = 1, surfaceOf = () => undefined, crowns: crownsToo = false }) {
  if (!renderer.capabilities.isWebGL2 || !size) {
    return null;
  }
  const t0 = performance.now();
  const tile = tileOf(renderer, size, sharp);
  U.tile.value = tile;
  on = true;
  const t1 = performance.now();
  const done = new Map();
  let vertices = 0;
  const crowns = new Set();
  const visit = (o) => {
    const m = o.material;
    const g = o.geometry;
    if (o.isMesh && m && m.isMeshToonMaterial && m.userData.comicFoliage && crownsToo && !crowns.has(g)) {
      crowns.add(g);
      roundCrown(g);
      return;
    }
    if (!o.isMesh || !m || Array.isArray(m) || !m.isMeshToonMaterial || !wants(m) || (m.transparent && !m.userData.drawnOver) || m.userData.comicFoliage
      || !g || !g.attributes.normal || !g.attributes.position) {
      return;
    }
    /* One shape can stand in the town in several paints: each paint past the
     * first gets a geometry of its own over the same buffers. */
    const paintOf = m.vertexColors ? 'vertices' : m.color.getHex();
    const had = done.get(g);
    if (had && had.has(paintOf)) {
      o.geometry = had.get(paintOf);
      return;
    }
    o.updateWorldMatrix(true, false);
    const marks = mark(o, surfaceOf);
    let to = g;
    if (had) {
      to = new THREE.BufferGeometry();
      to.setIndex(g.index);
      for (const [k, a] of Object.entries(g.attributes)) {
        to.setAttribute(k, a);
      }
      to.groups = g.groups;
      to.boundingBox = g.boundingBox;
      to.boundingSphere = g.boundingSphere;
      to.userData = g.userData;
      o.geometry = to;
    }
    to.setAttribute('drawn', new THREE.BufferAttribute(marks, 4));
    if (had) {
      had.set(paintOf, to);
    } else {
      done.set(g, new Map([[paintOf, to]]));
    }
    vertices += marks.length / 4;
  };
  for (const o of roots) {
    visit(o);
  }
  const ms = [t1 - t0, performance.now() - t1].map(Math.round);
  return {
    stats: () => ({ size, meshes: done.size, vertices, ms }),
    dispose() {
      tile.dispose();
      for (const g of done.keys()) {
        g.deleteAttribute('drawn');
      }
      if (U.tile.value === tile) {
        clearDrawn();
      }
    },
  };
}
