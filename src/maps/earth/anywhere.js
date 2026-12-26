/*
 * anywhere.js: take off at any point on Earth and fly as far as you like.
 *
 * The built map's pipeline does the sky, the ink, the light and the start
 * pads, as it does for every map it draws; the world round them is
 * ./stream.js, which builds it as it is flown.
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

import { tr } from '../../i18n/i18n.js';
import * as THREE from 'three';
import { buildMap as buildBuilt } from '../built/index.js';
import { warmPrograms } from '../../render/warm.js';
import { tileOf } from '../../render/drawn.js';
import { DRAWN_FRAG, DRAWN_FRAG_HEAD, DRAWN_NORMAL, DRAWN_VERT, DRAWN_VERT_HEAD, WORLD } from './drawing.js';
import { qualityFor } from '../../render/quality.js';
import { mergeProps } from '../sunny/palette.js';
import { houseInk } from '../sqbando/draw.js';
import { indexTops } from '../built/tops.js';
import { sunOver, sunOffset } from './sun.js';
import { CREDIT } from './live.js';
import { RAFT, documentOf } from './start.js';
import { ELEMENTS } from '../../trackbuilder/elements.js';
import { startPadsOf } from '../../trackbuilder/model.js';
import { seatDocument, supportsFor } from '../built/place.js';
import { placedPartsOf, planBounds } from '../../props/catalog.js';
import { Stream } from './stream.js';

/* How far the air closes over, metres, and where it starts to. */
const AIR = { low: [160, 3200], medium: [220, 4200], high: [260, 5000] };

/* Three in the afternoon by the sun, in the half of the year it stands high
 * enough to light a street. */
function afternoon([lat, lon]) {
  const when = Date.UTC(2026, lat < 0 ? 9 : 3, 20, 15) - (lon / 15) * 3600000;
  return sunOver(lat, lon, new Date(when));
}

/* The sky's dome, past the last square's far corner (SEEN, ./stream.js). */
const VIEW = { low: 3000, medium: 3500, high: 3800 };

/* Who the map data is from, in the corner for as long as it is flown. In
 * the air there is room for the first of them, and the rest are there on
 * every page over it (.in-flight #earthCredit, index.html). */
const FIRST = CREDIT.slice(0, CREDIT.indexOf(','));
function creditLine() {
  if (typeof document === 'undefined') {
    return { remove() {}, firstChild: {}, lastChild: {} };
  }
  const p = document.createElement('p');
  p.id = 'earthCredit';
  p.append(FIRST, document.createElement('span'));
  p.style.cssText = 'position:fixed;right:10px;bottom:6px;margin:0;font:600 10.5px/1.2 system-ui,sans-serif;color:#f3ead4;text-shadow:0 0 3px #141226,0 0 3px #141226;pointer-events:none';
  /* on the picture and under every menu */
  const view = document.getElementById('view');
  if (view) {
    view.after(p);
  } else {
    document.body.append(p);
  }
  return p;
}

/* The start of a place would not come. Another map's title page says
 * nothing about it, so the pilot goes back to the globe, where the place is
 * still pinned and one press tries it again. */
function backToGlobe(asked) {
  const q = new URLSearchParams({ at: `${asked.lat},${asked.lon}`, place: asked.name, ...(asked.look ? { look: asked.look.join() } : {}), lost: '1' });
  const board = new URLSearchParams(window.location.search).get('board');
  if (board) {
    q.set('board', board);
  }
  window.location.replace(`./world.html?${q}`);
  return new Promise(() => {});
}

/*
 * The far land's material. Its hills stand kilometres past the far plane,
 * so each point is drawn on its own line of sight, just inside the sky's
 * dome, and with no depth of its own: everything that is really there is
 * drawn over it. Two flat tones by the sun, snow over the snow line, sea at
 * nought, and paler the further off.
 */
function farLook(map, sunAt, dome, sea) {
  const tone = () => ({ value: new THREE.Color() });
  return new THREE.ShaderMaterial({
    name: 'earthHorizon',
    uniforms: {
      uSun: { value: new THREE.Vector3(...sunAt).normalize() },
      uAir: { value: map.scene.fog.color },
      uSnow: { value: 5000 },
      uSea: { value: sea },
      uLand: tone(),
      uLandDark: tone(),
      uRock: tone(),
      uRockDark: tone(),
      uWater: { value: new THREE.Color(0x4fa3cf) },
    },
    vertexShader: `
      uniform float uSea;
      varying vec3 vN;
      varying vec2 vAt;
      varying float vHigh;
      varying float vAway;
      void main() {
        vec3 at = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
        float from = length(position.xz);
        vAway = length(at.xz);
        vAt = (modelMatrix * vec4(position, 1.0)).xz;
        vHigh = position.y + uSea + from * from / 12742000.0;
        vN = normal;
        float away = length(at);
        /* a little nearer or further as it is, so near hides far */
        float r = ${(dome * 0.93).toFixed(1)} + ${(dome * 0.05).toFixed(1)} * clamp(away / 40000.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + at * (r / away), 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uSun;
      uniform vec3 uAir;
      uniform vec3 uLand;
      uniform vec3 uLandDark;
      uniform vec3 uRock;
      uniform vec3 uRockDark;
      uniform vec3 uWater;
      uniform float uSnow;
      uniform float uSea;
      varying vec3 vN;
      varying vec2 vAt;
      varying float vHigh;
      varying float vAway;
      void main() {
        vec3 n = normalize(vN);
        float lit = step(0.52, dot(n, uSun));
        float steep = step(n.y, 0.8);
        vec3 c = mix(mix(uLandDark, uLand, lit), mix(uRockDark, uRock, lit), max(steep, step(uSnow * 0.8, vHigh)));
        /* the snow hangs lower where it is flat, and in tongues */
        float tongue = sin(vAt.x * 0.0061) + sin(vAt.y * 0.0053 + 1.7) + sin((vAt.x + vAt.y) * 0.013);
        float white = step(uSnow, vHigh + (n.y - 0.8) * 900.0 + tongue * 130.0);
        c = mix(c, mix(vec3(0.2, 0.32, 0.72), vec3(1.0), lit), white);
        c = mix(uWater, c, step(0.6, vHigh));
        float haze = 0.15 + 0.5 * (1.0 - exp(-max(vAway - 600.0, 0.0) / 7000.0));
        /* a great peak stands out of the haze, blue and with its snow on it */
        float peak = smoothstep(450.0, 1500.0, vHigh - uSea);
        vec3 air = mix(uAir, vec3(0.1, 0.24, 0.56), peak * (1.0 - white));
        gl_FragColor = vec4(mix(c, air, haze * (1.0 - 0.6 * peak * white)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/*
 * NO WIRES ON THE GROUND. The pen inks every crease it finds in the depth,
 * and rolling ground is all creases: seen along a slope from up high, each
 * fold of a sand hill was a black line, like cables strung over the beach.
 * So the ground signs its pixels in the one channel nothing else reads, the
 * scene's alpha, as a canopy's blobs do (FRAG_TAIL, src/render/comic.js),
 * and the pen leaves a crease alone where both its sides are signed. make.js
 * leaves the last byte of the ground's tint at nought. A crest with the next
 * hill far behind it is a real line, so where the depth jumps the pen still
 * draws. A tree's lumps of leaves sign with a number each, and the facets of
 * one lump are never a line, however near: the pen goes round it. One read
 * on a pixel that lies on a line, and four more where it is signed.
 */
const LAND = '0.2';
/* the jump in depth that is a crest and not a fold */
const JUMP = '0.25';
/*
 * Seventeen reads of the shadow map a pixel, and most pixels are nowhere near
 * the edge of a shadow. The middle and the four corners of the same patch are
 * read first, and where all five say one thing that is the answer. Only an
 * edge is read in full, so it is as soft as it was.
 */
const FEWER = `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
float earthShadow( sampler2D map, vec2 size, float bias, float radius, vec4 coord ) {
  vec3 at = coord.xyz / coord.w;
  at.z += bias;
  if ( at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 || at.z > 1.0 ) return 1.0;
  vec2 d = vec2( radius ) / size;
  float lit = texture2DCompare( map, at.xy, at.z )
    + texture2DCompare( map, at.xy - d, at.z ) + texture2DCompare( map, at.xy + d, at.z )
    + texture2DCompare( map, at.xy + vec2( d.x, - d.y ), at.z ) + texture2DCompare( map, at.xy + vec2( - d.x, d.y ), at.z );
  if ( lit < 0.5 ) return 0.0;
  if ( lit > 4.5 ) return 1.0;
  return getShadow( map, size, bias, radius, coord );
}
#endif`;
/*
 * THE STEPS OF LIGHT, WORKED OUT AND NOT LOOKED UP. The comic's light goes
 * by steps, and each of a map's three lamps read its step off a strip of
 * three texels, on every pixel. The strip is written out here instead, the
 * same to the last digit: three reads the fewer, which is what pays for the
 * one that reads the drawing.
 */
function stepsOf(look) {
  const { data, width } = look.gradientMap.image;
  const tone = (i) => `vec3( ${[0, 1, 2].map((c) => (data[i * 4 + c] / 255).toFixed(7)).join(', ')} )`;
  let by = tone(width - 1);
  for (let i = width - 2; i >= 0; i -= 1) {
    by = `t < ${((i + 1) / width).toFixed(7)} ? ${tone(i)} : ${by}`;
  }
  return `vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
  float t = dot( normal, lightDirection ) * 0.5 + 0.5;
  return ${by};
}`;
}
/* sRGB to linear without its power, twice a corner and three times over
 * each: the same to the eye, and five steps of 255 out at the very worst,
 * near black. */
const LINEAR = 'return c * ( c * ( c * 0.305306011 + 0.682171111 ) + 0.012522878 );';

function groundUninked(look, post, tile) {
  const steps = stepsOf(look);
  const was = look.onBeforeCompile;
  const own = was && 'comicUser' in was ? was.comicUser : was;
  look.onBeforeCompile = function earthPalette(shader, renderer) {
    own.call(this, shader, renderer);
    shader.uniforms.uDrawnTile = { value: tile };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${DRAWN_VERT_HEAD}`)
      .replace('#include <color_vertex>', `#include <color_vertex>${DRAWN_VERT}`)
      .replace(/return mix\(pow[^;]*;/, LINEAR);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${DRAWN_FRAG_HEAD}`)
      .replace('#include <gradientmap_pars_fragment>', steps)
      .replace('#include <color_fragment>', `#include <color_fragment>${DRAWN_FRAG}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${DRAWN_NORMAL}`);
    /* Along a wall the sun only grazes, one step of the shadow map is a metre
     * long, and the shadow of the eaves was a row of teeth down it: hatching,
     * which this game has none of. Such a wall is in the sun, and that is all,
     * so the map is not read for it, nor for one with its back to the sun. */
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${FEWER}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
        /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow(\( directionalShadowMap[^;]*\)) : 1\.0;/,
        `float facing = dot( geometryNormal, directLight.direction );
    if ( facing > 0.32 && directLight.visible && receiveShadow ) {
      directLight.color *= mix( 1.0, earthShadow$1, smoothstep( 0.32, 0.36, facing ) );
    }`,
      ));
    shader.vertexShader = shader.vertexShader
      .replace('attribute vec3 sfTint;', 'attribute vec4 sfTint;\nvarying float vLand;')
      .replace('sfLinear(sfTint)', 'sfLinear(sfTint.xyz);\n  vLand = sfTint.w');
    shader.fragmentShader = shader.fragmentShader
      .replace('varying vec3 vSfTint;', 'varying vec3 vSfTint;\nvarying float vLand;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  if (vLand < 0.1) {
    gl_FragColor.a = ${LAND};
  } else if (vLand < 0.9) {
    /* a lump of leaves: its facets are no lines (BLOB_GLSL, comic.js) */
    gl_FragColor.a = vLand;
  }`);
  };
  look.customProgramCacheKey = () => 'earthPalette';
  look.needsUpdate = true;
  const ink = post && post.ink && post.ink.mat;
  if (ink) {
    const at = '      // let the background dissolve into the haze';
    ink.fragmentShader = ink.fragmentShader.replace(at, `      if ( edge > 0.0 ) {
        ivec2 s = textureSize( tDiffuse, 0 );
        ivec2 p = ivec2( vUv * vec2( s ) );
        #define SIGN( q ) texelFetch( tDiffuse, clamp( q, ivec2( 0 ), s - 1 ), 0 ).a
        float c = SIGN( p );
        if ( c < 0.8 && ( c > 0.21 || convex + concave < ${JUMP} ) ) {
          ivec2 o = ivec2( ceil( t * vec2( s ) ) );
          vec4 by = vec4( SIGN( p + ivec2( o.x, 0 ) ), SIGN( p - ivec2( o.x, 0 ) ), SIGN( p + ivec2( 0, o.y ) ), SIGN( p - ivec2( 0, o.y ) ) );
          edge *= any( greaterThan( abs( by - c ), vec4( 0.0015 ) ) ) ? 1.0 : 0.0;
        }
      }
${at}`);
    ink.needsUpdate = true;
  }
}

/* A pilot's map with no pads of its own starts where the world would. */
function withStart({ doc, seat }, start) {
  if (seat) {
    return doc;
  }
  const { elements: [pads] } = documentOf('', start);
  const [hw, hd] = [doc.field.width / 2, doc.field.depth / 2];
  return { ...doc, elements: [...doc.elements, { ...pads, id: 'el-start-made', position: { x: start.x + hw, y: hd - start.z, z: pads.position.z } }] };
}

/* At sea a pilot starts from a raft this high off the water. */
const raftOf = (s) => [s.x - 5, 0, s.z - 5, s.x + 5, RAFT, s.z + 5];

/*
 * A PILOT'S OWN MAP, AT ITS PLACE (`place`, src/trackbuilder/model.js). The
 * middle of its field is the middle of this world, and its axes are the
 * plan's, so a piece stands on the street it was put on in the builder. The
 * builder's ground is flat and this one is not: each piece is lifted to the
 * ground under it, and one that stands on another goes up with that one.
 */
export async function buildPlaced(shell, onProgress, options, { doc, source }) {
  const { place } = doc;
  const own = JSON.parse(JSON.stringify(doc));
  /* a road is laid flat and would be under one end of a hill */
  own.elements = own.elements.filter((e) => !['road', 'vehicle'].includes(ELEMENTS[e.type] && ELEMENTS[e.type].kind));
  own.scene = { ...own.scene, time: 'noon' };
  const { placed } = seatDocument(own);
  const under = supportsFor(own, placed);
  const byId = new Map(own.elements.map((e) => [e.id, e]));
  const foot = (e) => {
    let at = e;
    for (let k = 0; at.position.z > 0.05 && !at.roof && k < own.elements.length; k += 1) {
      const on = under.under(at.position.x, at.position.y, at.position.z, at.id);
      if (!on || on.on === at.id || !byId.has(on.on)) {
        break;
      }
      at = byId.get(on.on);
    }
    return at;
  };
  const [w, d] = [own.field.width / 2, own.field.depth / 2];
  const pads = startPadsOf(own);
  const kept = own.elements.filter((e) => ELEMENTS[e.type]).map((e) => {
    /* the box round it as it is turned; one with no parts is its own spot */
    const b = planBounds(placedPartsOf(e));
    const [c, s] = [Math.cos(e.yaw || 0), Math.sin(e.yaw || 0)];
    const P = [[b.x0, -b.z0], [b.x1, -b.z0], [b.x1, -b.z1], [b.x0, -b.z1]].map(([x, y]) => [e.position.x - w + x * c - y * s, e.position.y - d + x * s + y * c]);
    const [xs, ys] = [P.map((p) => p[0]), P.map((p) => p[1])];
    return [Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3];
  });
  const map = await buildAnywhere(shell, onProgress, options, { lat: place.lat, lon: place.lon, look: null, name: own.name }, {
    doc: own,
    turn: place.turn,
    seat: pads ? { x: pads.position.x - w, y: pads.position.y - d, deg: ((pads.yaw || 0) * 180) / Math.PI } : null,
    kept,
    spots: own.elements.map((e) => { const f = foot(e); return [f.position.x - w, f.position.y - d, f.roof || 0]; }),
  });
  map.id = 'built';
  map.source = source;
  map.place = place;
  return map;
}

export async function buildAnywhere(shell, onProgress, options, asked, own = null) {
  const level = qualityFor(options && options.quality).id;
  const stream = new Stream(asked.lat, asked.lon, level, asked.look, own && { turn: own.turn, seat: own.seat, kept: own.kept, spots: own.spots });
  /* one read of one size of the tile, on High too: reading it more finely
   * down a slanting street was all of what the drawing cost there. Drawn now, while the
   * streets are still on their way, so nobody waits for it */
  const tile = tileOf(shell.renderer, level === 'low' ? 256 : 512, 1, WORLD);
  let began = null;
  try {
    began = await stream.start;
  } catch (e) {
    stream.dispose();
    if (typeof window !== 'undefined' && !own) {
      console.warn('earth: the place did not load', e);
      return backToGlobe(asked);
    }
    e.streets = true;
    throw e;
  }
  const { spawn } = began;
  const start = { x: spawn.x, z: -spawn.y, deg: spawn.deg, raft: spawn.raft };
  const raft = raftOf(start);
  const extra = {
    el: { id: 'earth', type: 'earth' },
    parts: start.raft ? [{ t: 'box', m: 'ewTimber', lo: raft.slice(0, 3), hi: raft.slice(3), draw: false, kind: 'wall', name: 'raft' }] : [],
    draw: (kit) => {
      /* one small thing of the start's own, for the merged material every
       * square is drawn with */
      kit.begin(0, 0, 0, 0, 'start');
      for (const [m, k] of [['ewTimber', 0], ['ewWhite', 0.3]]) {
        const g = new THREE.BoxGeometry(10 - k, RAFT, 10 - k);
        g.translate(start.x, start.raft ? RAFT / 2 + k * 0.05 : -60, start.z);
        kit.add(m, g);
      }
    },
    floor: () => 0,
    ownPads: Boolean(own && own.seat),
    view: VIEW[level] || VIEW.high,
    chunkOf: () => 'start',
  };
  const sunAt = sunOffset(afternoon([asked.lat, asked.lon]), began.turn);
  const map = await buildBuilt(shell, onProgress, { ...(options || {}), document: own ? withStart(own, start) : documentOf(asked.name, start), extra, sunAt,
    ...(own ? { floorAt: (x, z) => stream.floor(x, z), lift: (doc) => { const up = new Map(own.doc.elements.map((e, i) => [e.id, began.grounds[i]])); doc.elements.forEach((e) => { e.position.z += up.get(e.id) || 0; }); } } : {}),
    sunLook: { dir: sunAt }, sponsorMarks: false, markSpots: [] });
  houseInk(map.post);
  map.id = 'place';
  /* a best is kept for this very spot, not for every place there is */
  map.spotKey = `place:${asked.lat.toFixed(3)},${asked.lon.toFixed(3)}`;
  map.source = 'earth';
  map.endless = true;
  for (const name of ['plot', 'kerb', 'verge', 'terrain', 'ruts', 'backdrop']) {
    const m = map.scene.getObjectByName(name);
    if (m) {
      m.visible = false;
    }
  }
  map.scene.traverse((o) => {
    if (o.name === 'groundPaint') {
      o.visible = false;
    }
  });
  const props = map.scene.getObjectByName('props');
  const palette = mergeProps(props, map, shell);
  let look = null;
  props.traverse((o) => {
    if (!look && o.isMesh && o.material.name === 'sunnyPalette') {
      look = o.material;
    }
  });
  groundUninked(look, map.post, tile);
  /* The sun can stand along a street, and a wall it only grazes shaded
   * itself in stripes: here a shadow is read as far out from the wall as
   * its softened edge is wide. */
  map.scene.traverse((o) => {
    if (o.isDirectionalLight && o.castShadow) {
      const c = o.shadow.camera;
      o.shadow.normalBias = Math.max(o.shadow.normalBias, ((c.right - c.left) / o.shadow.mapSize.x) * 3);
    }
  });
  const group = new THREE.Group();
  group.name = 'ahead';
  map.scene.add(group);
  stream.attach(look, group, map.colliders, shell.renderer);
  [map.scene.fog.near, map.scene.fog.far] = AIR[level] || AIR.high;

  const far = farLook(map, sunAt, extra.view, began.sea);
  stream.onFar = (f) => {
    far.uniforms.uSnow.value = f.snow;
    ['uLand', 'uLandDark', 'uRock', 'uRockDark'].forEach((u, i) => far.uniforms[u].value.setHex(f.far[i]));
  };
  stream.onFar({ snow: began.snow, far: began.far });
  stream.horizon(far, map.scene);

  const tops = indexTops(map.colliders.count ? stream.kept.filter((k) => k[1]).map((k) => ({ box: k.slice(2, 8) })) : []);
  map.height = (x, z, fromY, cgY) => stream.height(x, z, fromY, cgY, tops);
  /* the sea, rivers and pools: a quad splashes and sinks in them (src/game/water.js) */
  map.waterAt = (x, z) => stream.water(x, z);
  map.solidTurn = () => stream.turn;
  await stream.ready(new THREE.Vector3(start.x, 2, start.z), undefined, own ? Math.hypot(own.doc.field.width, own.doc.field.depth) / 2 + 60 : 0);
  window.__ahead = () => stream;

  const focus = map.updateShadowFocus;
  map.updateShadowFocus = (target) => {
    focus(target);
    stream.tick(shell.camera.position);
  };
  const stats = map.stats;
  map.stats = () => ({ ...(stats ? stats() : {}), palette, ground: (x, z) => stream.floor(x, z) });
  const credit = creditLine();
  /* flying out of what has come, the land ahead is only late, so say so */
  let slow = false;
  stream.onCredit = () => {
    credit.firstChild.data = slow ? `${tr('The map is slow to arrive. It fills in as it comes.')} ${FIRST}` : FIRST;
    credit.lastChild.textContent = [CREDIT.slice(FIRST.length), ...(stream.credit || [])].join(', ');
  };
  stream.onLate = (late) => {
    slow = late;
    stream.onCredit();
  };
  stream.onCredit();
  const drop = map.dispose;
  map.dispose = (...a) => {
    credit.remove();
    stream.dispose();
    far.dispose();
    tile.dispose();
    drop.apply(map, a);
  };
  /* round the start, above the roofs */
  const high = 16 + Math.min(60, began.high * 0.8);
  map.attract = {
    path: [0, 1, 2, 3, 4, 5].map((k) => {
      const [x, z] = [start.x + Math.cos(k * 1.047) * 75, start.z + Math.sin(k * 1.047) * 75];
      return { x, y: high + Math.max(0, stream.floor(x, z)), z };
    }),
    speed: 9, lookAhead: 20, aimDrop: 8,
  };
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  map.cardLens = { eye: [start.x, 12, start.z], at: [start.x + 30, 8, start.z] };
  return map;
}
