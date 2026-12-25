/*
 * index.js: a real place on Earth, as a map. THE FIRST PROOF of "fly
 * anywhere on Earth in manga" (the owner, 2026-12-24: "i want buildings to
 * resemble real life"): High Street in Fremantle's West End, true
 * footprints from open map data and real fronts written from photographs.
 *
 * The built map's pipeline does the sky, the ink, the shadows and the
 * solids, as it does for the Squadding Quads maps; this file hands it the
 * document and the plan (./plan.js), and lays the streets.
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
import { buildMap as buildBuilt } from '../built/index.js';
import { warmPrograms } from '../../render/warm.js';
import { qualityFor } from '../../render/quality.js';
import { mergeProps } from '../sunny/palette.js';
import { drawIsle, houseInk, nearCull } from '../sqbando/draw.js';
import { planOf, W as FIELD_W, D as FIELD_D } from '../northpole/frame.js';
import { layout, chunkBy } from './plan.js';
import { sunOver, sunOffset } from './sun.js';
import { LOOKS } from './looks/fremantle.js';
import { Ahead, SIZE } from './ahead.js';
import { CREDIT, askedFor, livePlace, ribbon } from './live.js';
import { regionOf } from './books.js';
import { buildAnywhere } from './anywhere.js';
import { climateOf, landOf } from './climate.js';
import { mountains, snowLine } from './land.js';

/* How far off glazing bars and iron lace are still drawn. */
const NEAR_R = { medium: 55, high: 75 };
/* How near a cell's fronts are drawn whole; past it, flat. */
const WHOLE_R = { low: 30, medium: 70, high: 110 };
/* An autumn afternoon: the sun is in the north here, on the grand side of the
 * street. The clock can be the real one (sunOver takes any moment). */
const WHEN = '2026-04-20T06:30:00Z';

const DOC_ID = 'trk-ea270001';
const SPAWN = { x: -48, z: -3, deg: -90 };

/* What a live place may hold: buildings drawn whole, buildings, trees, and
 * how near a front is drawn whole. A town can be any size, so it is cut to
 * what each preset can draw, from the start outward. */
const LIVE = {
  low: { whole: 80, all: 300, trees: 60, r: 30, yards: 90 },
  medium: { whole: 150, all: 600, trees: 130, r: 50, yards: 160 },
  high: { whole: 190, all: 900, trees: 230, r: 60, yards: 260 },
};
/* On a hill the ground itself costs something, and the houses pay for it. */
const HILLY = {
  low: { ...LIVE.low, whole: 36, all: 210 },
  medium: { ...LIVE.medium, whole: 115, all: 480 },
  high: { ...LIVE.high, whole: 140, all: 740 },
};

function fit(place, id) {
  const of = place.land ? HILLY : LIVE;
  const L = of[id] || of.high;
  const d = (x, y) => Math.hypot(x - place.spawn.x, y - place.spawn.y);
  place.trees = place.trees.sort((a, b) => d(...a) - d(...b)).slice(0, L.trees);
  place.yards = L.yards;
  place.buildings = place.buildings.slice(0, L.all);
  place.buildings.forEach((b, i) => {
    b.far = i >= L.whole;
  });
  return place;
}

/* The world's own limit (WORLD_MAX_SHAPES), less what the start needs. */
const MOST_SOLIDS = 47000;

function documentOf(place, start) {
  const [px, py] = planOf(start.x, start.z);
  const rows = [['startPads', px, py, start.deg, { pads: 4, spacing: 1.5, padSize: 0.9 }]];
  /* parked along the north kerb, as they are in every photograph */
  const at = (x, z, deg, variant, y = 0) => {
    const [u, v] = planOf(x, z);
    rows.push(['car', u, v, deg, { variant }, y]);
  };
  if (place.live) {
    const { land } = place;
    /* a car is modelled level, so none is parked on a steep street */
    place.cars.filter((c) => !land || land.near.up(c.x, c.y)[1] > 0.998).forEach((c, i) => at(c.x, -c.y, c.deg, i * 7 + 2, land ? land.at(c.x, c.y) : 0));
  } else {
    [-120, -113, -98, -33, -26, 31, 38, 52, 66, 73, 87, 112, 120, 133, 150].forEach((x, i) => at(x, -8.2, 0, i * 7 + 2));
  }
  const elements = rows.map(([type, x, y, deg, dims, z = 0], i) => ({
    id: `el-${i + 1}`, type, name: '', position: { x, y, z }, yaw: (deg * Math.PI) / 180, pitch: 0, yawOverridden: false, dims,
  }));
  return {
    schemaVersion: 3, id: DOC_ID, name: place.name,
    createdUtc: '2026-12-24T00:00:00Z', modifiedUtc: '2026-12-24T00:00:00Z',
    trackClass: 'full', mode: 'freestyle', field: { width: FIELD_W, depth: FIELD_D, gridSize: 1 },
    settings: { tangentScale: 1.1, minCurveRadius: 2.5, samplesPerSegment: 48 },
    scene: { time: 'noon', ground: 'concrete' }, branding: { logos: [] }, credit: null, elements, sequence: [],
  };
}

/* Three in the afternoon by the sun, in the half of the year it stands high
 * enough to light a street. */
function afternoon([lat, lon]) {
  const when = Date.UTC(2026, lat < 0 ? 9 : 3, 20, 15) - (lon / 15) * 3600000;
  return sunOver(lat, lon, new Date(when));
}

/* A plan area with holes, level at y, facing up. */
function flat(rings, y) {
  const [outer, ...holes] = rings.map((r) => r.map(([a, b]) => new THREE.Vector2(a, b)));
  const pts = [outer, ...holes].flat();
  const pos = [];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, holes)) {
    for (const i of [a, b, c]) {
      pos.push(pts[i].x, y, -pts[i].y);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    for (let t = 0; t < pos.length; t += 9) {
      for (let k = 0; k < 3; k += 1) {
        [pos[t + 3 + k], pos[t + 6 + k]] = [pos[t + 6 + k], pos[t + 3 + k]];
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
  }
  return g;
}

/* A line `w` wide just inside or outside a ring: the kerb. */
function edge(ring, w, y) {
  const pos = [];
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.05) {
      continue;
    }
    const n = [((b[1] - a[1]) / l) * w / 2, (-(b[0] - a[0]) / l) * w / 2];
    const q = [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(q[k][0], y, -q[k][1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function streets(kit, place) {
  kit.begin(0, 0, 0, 0, 'ewGround');
  const pave = new THREE.PlaneGeometry(2400, 2400, 4, 4);
  pave.rotateX(-Math.PI / 2);
  kit.add('ewPave', pave);
  for (const a of place.grass) {
    kit.add('ewGrass', flat(a, 0.02));
  }
  for (const a of place.road) {
    kit.add('ewRoad', flat(a, 0.03));
    for (const ring of a) {
      kit.add('ewKerb', edge(ring, 0.3, 0.05));
    }
  }
  /* the parking bays' ticks, down the north side of High Street */
  const T = [];
  for (let x = -122; x < 205; x += 6.2) {
    if ((x > -76 && x < -62) || (x > 7 && x < 22) || (x > 92 && x < 107)) {
      continue;
    }
    T.push([[x, 7.9], [x + 0.12, 7.9], [x + 0.12, 5.9], [x, 5.9]], [[x - 0.6, 6], [x + 0.72, 6], [x + 0.72, 5.88], [x - 0.6, 5.88]]);
  }
  for (const q of T) {
    kit.add('ewLine', flat([q], 0.045));
  }
}

/* Quads of the plan as triangles, and triangles as they are. */
const halves = (quads) => quads.flatMap(([a, b, c, d]) => (d ? [[a, b, c], [a, c, d]] : [[a, b, c]]));

/* A quad in one piece, if no bend has folded it. */
function whole(q) {
  const turns = q.map((a, i) => {
    const [b, c] = [q[(i + 1) % q.length], q[(i + 2) % q.length]];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  });
  return turns.every((v) => v > 1e-6) || turns.every((v) => v < -1e-6) ? [q] : halves([q]);
}

/* Triangles of the plan as one flat shape, each faced up: a tight bend can
 * fold a quad over. */
function levelled(tris, y) {
  const pos = [];
  for (const t of tris) {
    const up = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) > 0;
    for (const q of up ? t : [t[0], t[2], t[1]]) {
      pos.push(q[0], y, -q[1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/* What the land is where nothing is mapped: paved in the thick of a town,
 * and what grows there anywhere else. */
function groundOf(place) {
  const { wild } = landOf(place.at);
  const house = place.buildings.reduce((t, b) => {
    const [x, y] = b.p[0];
    return Math.hypot(x, y) < 200 ? t + Math.abs(b.p.reduce((u, p, i) => {
      const q = b.p[(i + 1) % b.p.length];
      return u + p[0] * q[1] - q[0] * p[1];
    }, 0)) / 2 : t;
  }, 0) / (Math.PI * 200 * 200);
  return house > 0.27 && wild !== 'ewSand' ? 'ewPave' : wild;
}

/* Triangles already in the world, with their own normals. */
function shaped({ pos, nor }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/* A plan area with holes, as triangles of the plan. */
function trisOf(rings) {
  const [outer, ...holes] = rings.map((r) => r.map(([a, b]) => new THREE.Vector2(a, b)));
  const pts = [outer, ...holes].flat();
  return THREE.ShapeUtils.triangulateShape(outer, holes).map((t) => t.map((i) => [pts[i].x, pts[i].y]));
}

/* The streets of a live place: green, water, paths, then the roads with a
 * kerb under them, each a few millimetres over the last. On a
 * hill they are cut out of one another instead. */
function liveStreets(kit, place, low) {
  kit.begin(0, 0, 0, 0, 'ewGround');
  const { land } = place;
  /* What lies on the ground, the lowest first: [material, height over it
   * where the ground is flat, plan quads or triangles]. */
  const layers = [];
  const of = { sand: 'ewSand', farm: 'ewMeadow', wood: landOf(place.at).wild === 'ewSnow' ? 'ewSnow' : 'ewGrass', ice: 'ewSnow', rock: landOf(place.at).rock };
  /* a beach shows through the park it is mapped inside */
  const top = (f) => (['sand', 'ice', 'rock'].includes(f.kind) ? 1 : 0);
  for (const f of [...place.green].sort((a, b) => top(a) - top(b))) {
    layers.push([of[f.kind] || 'ewGrass', f.kind === 'farm' ? 0.012 : 0.02, trisOf(f.rings)]);
  }
  for (const rings of place.water) {
    layers.push(['ewWater', 0.03, trisOf(rings)]);
  }
  if (place.pools.length) {
    const rim = (q, k) => {
      const c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
      return q.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
    };
    layers.push(['ewPath', 0.032, place.pools.map((q) => rim(q, 1.35))], ['ewWater', 0.036, place.pools]);
  }
  const lay = (mat, list, y, more = 0) => {
    layers.push([mat, y, list.flatMap((w) => ribbon(w.line, w.w + more))]);
  };
  lay('ewPath', place.paths, 0.04);
  lay('ewBrown', place.rails, 0.045);
  const wide = place.ways.filter((w) => w.w >= 6 && w.cls !== 'track');
  lay('ewPath', wide, 0.05, 3.4);
  lay('ewKerb', place.ways, 0.06, 0.5);
  lay(['desert', 'savanna', 'rain', 'red'].includes(climateOf(place.at)) && regionOf(place.at) !== 'south' && place.buildings.length < 200 ? 'ewPath' : 'ewAsphalt', place.ways, 0.075);
  const dashes = [];
  for (const w of wide.filter((v) => v.w >= 8)) {
    for (let i = 0; i + 1 < w.line.length; i += 1) {
      const [a, b] = [w.line[i], w.line[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let k = 1; k + 2 < l; k += 6) {
        dashes.push(...ribbon([[a[0] + d[0] * k, a[1] + d[1] * k], [a[0] + d[0] * (k + 2), a[1] + d[1] * (k + 2)]], 0.16));
      }
    }
  }
  for (const z of place.zebras) {
    const [a, b] = z.along;
    for (let k = -z.w / 2 + 0.5; k < z.w / 2 - 0.2; k += 0.95) {
      const c = [z.x - b * k, z.y + a * k];
      dashes.push(...ribbon([[c[0] - a * 1.8, c[1] - b * 1.8], [c[0] + a * 1.8, c[1] + b * 1.8]], 0.48));
    }
  }
  if (!land) {
    const level = new THREE.PlaneGeometry(2400, 2400, 4, 4);
    level.rotateX(-Math.PI / 2);
    kit.add(groundOf(place), level);
    for (const [mat, y, quads] of [...layers, ['ewLine', 0.09, dashes]]) {
      const tris = halves(quads);
      if (tris.length) {
        kit.add(mat, levelled(tris, y));
      }
    }
    return;
  }
  /* on a hill the top layer takes its piece of the land first and the rest
   * get what is left, so no two sheets lie one on the other */
  for (const [mat, , list] of layers.reverse()) {
    /* Low has no kerbs on a hill, and no footpaths far off: each piece
     * there is several, one for every fold of the ground */
    if (low && mat === 'ewKerb') {
      continue;
    }
    const far = low && (mat === 'ewPath' || mat === 'ewBrown') ? 300 : Infinity;
    const t = land.drape((far < Infinity ? list.filter(([a]) => Math.hypot(...a) < far) : list).flatMap((q) => whole(q)));
    if (t.pos.length) {
      kit.add(mat, shaped(t));
    }
  }
  /* but the paint, which would cut the road to ribbons */
  const paint = land.drape(dashes.filter(([a]) => Math.hypot(a[0] - place.spawn.x, a[1] - place.spawn.y) < (low ? 160 : 260)).flatMap((q) => whole(q)), 0.04);
  if (paint.pos.length) {
    kit.add('ewLine', shaped(paint));
  }
  const town = groundOf(place);
  const { wild, rock } = landOf(place.at);
  /* a dome of red rock is bare at half the slope a green hill is */
  const bare = rock === 'ewRock' ? 0.955 : 0.76;
  const snow = snowLine(place.at[0]);
  const kind = (up, high, far) => {
    if (far && Math.abs(high) < 0.4) {
      return 'ewWater';
    }
    if (high > snow) {
      return 'ewSnow';
    }
    return up < bare ? rock : up < 0.95 || far ? wild : town;
  };
  for (const [mat, t] of land.ground(kind)) {
    kit.add(mat, shaped(t));
  }
}

/* Who the map data is from, in the corner for as long as it is flown. */
function creditLine() {
  if (typeof document === 'undefined') {
    return () => {};
  }
  const p = document.createElement('p');
  p.id = 'earthCredit';
  p.textContent = CREDIT;
  p.style.cssText = 'position:fixed;right:10px;bottom:6px;margin:0;z-index:3;font:600 10.5px/1.2 system-ui,sans-serif;color:#f3ead4;text-shadow:0 0 3px #141226,0 0 3px #141226;pointer-events:none';
  document.body.append(p);
  return () => p.remove();
}

/*
 * The hills on the horizon where they really are (mountains, ./land.js), in
 * place of the pipeline's made up ones. They stand kilometres past the far
 * plane, so each point is drawn on its own line of sight, just inside the
 * sky's dome and so behind everything that is really there: the picture is the true one from wherever the camera is, and a
 * near hill slides over a far one. Two flat tones by the sun, snow over the
 * snow line, and paler the further off.
 */
function horizon(map, place, sunAt, low) {
  const old = map.scene.getObjectByName('backdrop');
  if (!old || !place.horizon) {
    return null;
  }
  old.visible = false;
  const { pos, nor, index } = mountains(place.horizon, place.turn, place.sea, low ? 180 : 360, low ? 20 : 30);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  /* the dome is at 600 or so, and what is past it cannot be seen */
  let dome = 600;
  map.scene.traverse((o) => {
    if (o.isMesh && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius > 300) {
      dome = o.geometry.parameters.radius * o.scale.x;
    }
  });
  const [lit, shade, crag, cragShade] = landOf(place.at).far;
  const tone = (hex) => ({ value: new THREE.Color(hex) });
  const m = new THREE.ShaderMaterial({
    name: 'earthHorizon',
    uniforms: {
      uSun: { value: new THREE.Vector3(...sunAt).normalize() },
      uAir: { value: map.scene.fog.color },
      uSnow: { value: snowLine(place.at[0]) },
      uSea: { value: place.sea },
      uLand: tone(lit),
      uLandDark: tone(shade),
      uRock: tone(crag),
      uRockDark: tone(cragShade),
      uWater: tone(0x4fa3cf),
    },
    vertexShader: `
      uniform float uSea;
      varying vec3 vN;
      varying float vHigh;
      varying float vAway;
      void main() {
        vec3 at = position - cameraPosition;
        vAway = length(position.xz);
        vHigh = position.y + uSea + vAway * vAway / 12742000.0;
        vN = normal;
        float away = length(at);
        /* a little nearer or further as it is, so near hides far */
        float r = ${(dome * 0.93).toFixed(1)} + ${(dome * 0.05).toFixed(1)} * clamp(away / 18000.0, 0.0, 1.0);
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
      varying vec3 vN;
      varying float vHigh;
      varying float vAway;
      void main() {
        vec3 n = normalize(vN);
        float lit = step(0.52, dot(n, uSun));
        float steep = step(n.y, 0.8);
        vec3 c = mix(mix(uLandDark, uLand, lit), mix(uRockDark, uRock, lit), max(steep, step(uSnow * 0.8, vHigh)));
        /* the snow hangs lower where it is flat */
        float white = step(uSnow, vHigh + (n.y - 0.8) * 900.0);
        c = mix(c, mix(vec3(0.36, 0.46, 0.8), vec3(1.0), lit), white);
        c = mix(uWater, c, step(0.6, vHigh));
        float haze = 0.15 + 0.5 * (1.0 - exp(-max(vAway - 600.0, 0.0) / 7000.0));
        gl_FragColor = vec4(mix(c, uAir, haze), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'skyline';
  mesh.renderOrder = -8;
  mesh.frustumCulled = false;
  map.scene.add(mesh);
  return () => {
    g.dispose();
    m.dispose();
  };
}

/*
 * One of a cell's two fronts, by how far the camera is. Both are on the
 * card from the start, so a swap uploads nothing.
 */
function lodSwap(props, r) {
  const cells = new Map();
  const bb = new THREE.Box3();
  for (const g of props.children) {
    const m = /^props:(mm|ff)(.+)$/.exec(g.name);
    if (!m) {
      continue;
    }
    const c = cells.get(m[2]) || { box: new THREE.Box3() };
    c[m[1]] = g;
    if (m[1] === 'mm') {
      for (const k of g.children) {
        if (k.geometry) {
          k.geometry.computeBoundingBox();
          c.box.union(bb.copy(k.geometry.boundingBox));
        }
      }
    }
    cells.set(m[2], c);
  }
  const list = [...cells.values()].filter((c) => c.mm && c.ff);
  return {
    to(eye) {
      for (const { box, mm, ff } of list) {
        const dx = Math.max(0, box.min.x - eye.x, eye.x - box.max.x);
        const dz = Math.max(0, box.min.z - eye.z, eye.z - box.max.z);
        /* eight metres of slack, so a hover on the line does not flicker */
        const near = Math.hypot(dx, dz) < r + (mm.visible ? 8 : 0);
        mm.visible = near;
        ff.visible = !near;
      }
    },
    stats: () => ({ cells: list.length, whole: list.filter((c) => c.mm.visible).length, radius: r }),
  };
}

function drawSheet(kit, S, low, one = null) {
  for (const b of S.bins.values()) {
    if (low && b.fine) {
      continue;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.computeVertexNormals();
    kit.begin(0, 0, 0, 0, one || b.chunk);
    kit.add(b.mat, g);
  }
}

export async function buildMap(shell, onProgress, options) {
  const low = qualityFor(options && options.quality).id === 'low';
  const asked = askedFor(globalThis.location ? location.search : '');
  if (asked) {
    return buildAnywhere(shell, onProgress, options, asked);
  }
  let place = null;
  if (asked) {
    place = fit(await livePlace(asked.lat, asked.lon, asked.name), qualityFor(options && options.quality).id);
    place.snow = landOf(place.at).wild === 'ewSnow' ? -1000 : snowLine(place.at[0]);
  } else {
    const res = await fetch(new URL('./places/fremantle.json', import.meta.url));
    if (!res.ok) {
      throw new Error(`earth: the place could not be fetched (${res.status})`);
    }
    place = await res.json();
  }
  const start = place.live ? { x: place.spawn.x, z: -place.spawn.y, deg: place.spawn.deg - 90 } : SPAWN;
  const t0 = performance.now();
  /* ?ahead: only the square under the start is built here, and the rest as
   * the pilot flies. A test (scripts/ahead-check.js), not yet the way in. */
  const flying = !place.live && new URLSearchParams(globalThis.location ? location.search : '').has('ahead');
  const home = [Math.floor(SPAWN.x / SIZE) * SIZE, Math.floor(SPAWN.z / SIZE) * SIZE];
  const looks = place.live ? {} : LOOKS;
  const only = flying ? (x, z) => x >= home[0] && x < home[0] + SIZE && z >= home[1] && z < home[1] + SIZE : null;
  let { S, I, buildings } = layout(place, looks, only);
  /* a town too tight for the world's solids gets rougher ones */
  while (place.live && I.P.list.length > MOST_SOLIDS && (place.rough ?? 1) < 6) {
    place.rough = (place.rough ?? 1) * 1.5;
    ({ S, I, buildings } = layout(place, looks, only));
  }
  const planMs = performance.now() - t0;
  const extra = {
    el: { id: 'earth', type: 'earth' },
    parts: flying ? [] : I.P.list,
    draw: (kit) => {
      (place.live ? liveStreets : streets)(kit, place, low);
      drawSheet(kit, S, low, flying ? 'mmhome' : null);
      if (!flying) {
        drawIsle(kit, I, low);
      }
    },
    floor: place.land ? (x, z) => place.land.at(x, -z) : () => 0,
    chunkOf: (x, z) => chunkBy(x, z),
  };
  const sunAt = sunOffset(place.live ? afternoon(place.at) : sunOver(...place.at, new Date(WHEN)), place.turn);
  const map = await buildBuilt(shell, onProgress, { ...(options || {}), document: documentOf(place, start), extra, sunAt, sunLook: { dir: sunAt }, sponsorMarks: false, markSpots: [] });
  houseInk(map.post);
  map.id = 'earth';
  map.source = 'earth';
  for (const name of ['plot', 'kerb', 'verge', 'terrain', 'ruts']) {
    const m = map.scene.getObjectByName(name);
    if (m) {
      m.visible = false;
    }
  }
  const props = map.scene.getObjectByName('props');
  const palette = props ? mergeProps(props, map, shell) : { from: 0, to: 0 };
  const near = props && !low && !flying ? nearCull(props, NEAR_R[qualityFor(options && options.quality).id] || NEAR_R.high) : null;
  const lod = props && !flying ? lodSwap(props, place.live ? (LIVE[qualityFor(options && options.quality).id] || LIVE.high).r : WHOLE_R[qualityFor(options && options.quality).id] || WHOLE_R.high) : null;
  const unhill = horizon(map, place, sunAt, low);
  if (place.land) {
    /* a hillside is worth seeing across; the houses stop where they did */
    map.scene.fog.near = 120;
    map.scene.fog.far = 3500;
    map.setCullRadius(700);
  }
  let ahead = null;
  if (flying) {
    let look = null;
    props.traverse((o) => {
      if (!look && o.isMesh && /^props:mm/.test(o.parent.name) && o.material.name === 'sunnyPalette') {
        look = o.material;
      }
    });
    const group = new THREE.Group();
    group.name = 'ahead';
    map.scene.add(group);
    ahead = new Ahead(place, look, group, map.colliders, qualityFor(options && options.quality).id);
    /* the start's own square was built for its material and its shaders,
     * and the worker makes it again like any other */
    for (const g of props.children) {
      if (g.name === 'props:mmhome') {
        g.visible = false;
      }
    }
    await ahead.ready(new THREE.Vector3(SPAWN.x, 2, SPAWN.z));
    map.solidTurn = () => ahead.turn;
    window.__ahead = () => ahead;
    const dispose = map.dispose;
    map.dispose = (...a) => {
      ahead.dispose();
      dispose.apply(map, a);
    };
  }
  const focus = map.updateShadowFocus;
  map.updateShadowFocus = (target) => {
    focus(target);
    if (ahead) {
      ahead.tick(shell.camera.position);
    }
    if (lod) {
      lod.to(shell.camera.position);
    }
    if (near) {
      near.to(shell.camera.position);
    }
  };
  if (near) {
    near.to(shell.camera.position);
  }
  if (lod) {
    lod.to(shell.camera.position);
  }
  const stats = map.stats;
  map.stats = () => ({ ...(stats ? stats() : {}), palette, planMs, range: place.range, ground: (x, z) => (place.land ? place.land.at(x, -z) : 0), near: near ? near.stats() : null, lod: lod ? lod.stats() : null, buildings: buildings.length, known: buildings.filter((b) => b.known).length });
  const uncredit = creditLine();
  const drop = map.dispose;
  map.dispose = (...a) => {
    uncredit();
    if (unhill) {
      unhill();
    }
    drop.apply(map, a);
  };
  map.attract = { path: [[-140, 6, -4], [-70, 5, -4], [0, 7, -4], [80, 5, -4], [150, 9, -4], [110, 22, 20], [0, 26, 34], [-110, 22, 20]].map(([x, y, z]) => ({ x, y, z })), speed: 9, lookAhead: 20, aimDrop: 3 };
  if (place.live) {
    /* round the start, above the roofs */
    const high = 14 + Math.min(40, Math.max(0, ...buildings.filter((b) => !b.far).map((b) => b.H)) * 0.7);
    map.attract = { path: [0, 1, 2, 3, 4, 5].map((k) => {
      const x = Math.max(-200, Math.min(200, start.x + Math.cos(k * 1.047) * 70));
      const z = Math.max(-200, Math.min(200, start.z + Math.sin(k * 1.047) * 70));
      return { x, y: high + (place.land ? Math.max(0, place.land.at(x, -z)) : 0), z };
    }), speed: 9, lookAhead: 20, aimDrop: 8 };
  }
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  map.cardLens = place.live ? { eye: [start.x, 12, start.z], at: [start.x + 30, 8, start.z] } : { eye: [-78, 9, -2], at: [-40, 6, 8] };
  return map;
}
