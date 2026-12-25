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
import { layout, chunkName } from './plan.js';
import { sunOver, sunOffset } from './sun.js';
import { LOOKS } from './looks/fremantle.js';
import { Ahead, SIZE } from './ahead.js';

/* How far off glazing bars and iron lace are still drawn. */
const NEAR_R = { medium: 55, high: 75 };
/* How near a cell's fronts are drawn whole; past it, flat. */
const WHOLE_R = { low: 30, medium: 70, high: 110 };
/* An autumn afternoon: the sun is in the north here, on the grand side of the
 * street. The clock can be the real one (sunOver takes any moment). */
const WHEN = '2026-04-20T06:30:00Z';

const DOC_ID = 'trk-ea270001';
const SPAWN = { x: -48, z: -3, deg: -90 };

function documentOf(place) {
  const [px, py] = planOf(SPAWN.x, SPAWN.z);
  const rows = [['startPads', px, py, SPAWN.deg, { pads: 4, spacing: 1.5, padSize: 0.9 }]];
  /* parked along the north kerb, as they are in every photograph */
  const at = (x, z, deg, variant) => {
    const [u, v] = planOf(x, z);
    rows.push(['car', u, v, deg, { variant }]);
  };
  [-120, -113, -98, -33, -26, 31, 38, 52, 66, 73, 87, 112, 120, 133, 150].forEach((x, i) => at(x, -8.2, 0, i * 7 + 2));
  const elements = rows.map(([type, x, y, deg, dims], i) => ({
    id: `el-${i + 1}`, type, name: '', position: { x, y, z: 0 }, yaw: (deg * Math.PI) / 180, pitch: 0, yawOverridden: false, dims,
  }));
  return {
    schemaVersion: 3, id: DOC_ID, name: place.name,
    createdUtc: '2026-12-24T00:00:00Z', modifiedUtc: '2026-12-24T00:00:00Z',
    trackClass: 'full', mode: 'freestyle', field: { width: FIELD_W, depth: FIELD_D, gridSize: 1 },
    settings: { tangentScale: 1.1, minCurveRadius: 2.5, samplesPerSegment: 48 },
    scene: { time: 'noon', ground: 'concrete' }, branding: { logos: [] }, credit: null, elements, sequence: [],
  };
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
  const res = await fetch(new URL('./places/fremantle.json', import.meta.url));
  if (!res.ok) {
    throw new Error(`earth: the place could not be fetched (${res.status})`);
  }
  const place = await res.json();
  const t0 = performance.now();
  /* ?ahead: only the square under the start is built here, and the rest as
   * the pilot flies. A test (scripts/ahead-check.js), not yet the way in. */
  const flying = new URLSearchParams(globalThis.location ? location.search : '').has('ahead');
  const home = [Math.floor(SPAWN.x / SIZE) * SIZE, Math.floor(SPAWN.z / SIZE) * SIZE];
  const { S, I, buildings } = layout(place, LOOKS, flying ? (x, z) => x >= home[0] && x < home[0] + SIZE && z >= home[1] && z < home[1] + SIZE : null);
  const planMs = performance.now() - t0;
  const extra = {
    el: { id: 'earth', type: 'earth' },
    parts: flying ? [] : I.P.list,
    draw: (kit) => {
      streets(kit, place);
      drawSheet(kit, S, low, flying ? 'mmhome' : null);
      if (!flying) {
        drawIsle(kit, I, low);
      }
    },
    floor: () => 0,
    chunkOf: (x, z) => chunkName(x, z),
  };
  const sunAt = sunOffset(sunOver(...place.at, new Date(WHEN)), place.turn);
  const map = await buildBuilt(shell, onProgress, { ...(options || {}), document: documentOf(place), extra, sunAt, sunLook: { dir: sunAt }, sponsorMarks: false, markSpots: [] });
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
  const lod = props && !flying ? lodSwap(props, WHOLE_R[qualityFor(options && options.quality).id] || WHOLE_R.high) : null;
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
  map.stats = () => ({ ...(stats ? stats() : {}), palette, planMs, near: near ? near.stats() : null, lod: lod ? lod.stats() : null, buildings: buildings.length, known: buildings.filter((b) => b.known).length });
  map.attract = { path: [[-140, 6, -4], [-70, 5, -4], [0, 7, -4], [80, 5, -4], [150, 9, -4], [110, 22, 20], [0, 26, 34], [-110, 22, 20]].map(([x, y, z]) => ({ x, y, z })), speed: 9, lookAhead: 20, aimDrop: 3 };
  await warmPrograms(shell.renderer, map.scene, shell.camera, map.post.rtScene);
  map.cardLens = { eye: [-78, 9, -2], at: [-40, 6, 8] };
  return map;
}
