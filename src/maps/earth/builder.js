/*
 * builder.js: the worker that builds the world ahead of a flight. It
 * fetches the map and the heights, keeps the World (./world.js), and makes
 * the squares it is asked for (./make.js). The page draws and flies and
 * never waits for it.
 *
 * In:  { start: { lat, lon, gfx } }            begin a flight there
 *      { make: [level, i, j] }                 one square, please
 *      { fan: [x, y, steps, rings] }           the far land round a point
 * Out: { started }, { made }, { fan }, or { failed } in words a pilot can
 *      read, or { missed: [level, i, j] }: a square to ask for again.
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

import { readTile } from './live.js';
import { World, BLOCK, LEAF } from './world.js';
import { CELL, Relief, fan, fetched } from './land.js';
import { make } from './make.js';
import { landOf } from './climate.js';
import { opened, traced } from './traced.js';
import { above } from './above.js';
import { canopy } from './canopy.js';

const SOURCE = 'https://tiles.openfreemap.org/planet';
const LAYERS = ['building', 'transportation', 'water', 'waterway', 'landcover', 'landuse', 'park', 'aeroway', 'poi'];
/* What is this far behind is forgotten. */
const KEEP = 6000;

let world = null;
let near = null;
let far = null;
let shape = '';
let gfx = 'high';
const asking = new Map();
/* whose pictures the roofs came from: it is said on screen */
const credited = new Set();
let made = 0;

/* Does the map leave out how high its houses are? Five metres is how a tile
 * says that nobody has said. */
const untold = (list) => {
  const rings = (h) => list.reduce((t, f) => t + (h && f.tags.render_height !== h ? 0 : f.lines.length), 0);
  return rings(5) > Math.max(12, rings(0) * 0.2);
};

const tile = async (i, j) => {
  const n = world.n;
  /* the trees come with it, and never hold it up by failing */
  const trees = canopy(i, j);
  const file = await fetched(shape.replace('{z}', 14).replace('{x}', ((i % n) + n) % n).replace('{y}', j));
  const layers = file ? readTile(new Uint8Array(file), LAYERS) : {};
  /* what colour the roofs are, where there is a street to have some */
  const seen = layers.building || layers.transportation ? above(i, j) : null;
  if (world.bare(i, j, layers) || untold(layers.building || [])) {
    layers.traced = await traced(i, j);
  }
  layers.above = await seen;
  if (layers.above && !credited.has(layers.above.by)) {
    credited.add(layers.above.by);
    self.postMessage({ credit: [...credited] });
  }
  if (gfx === 'low' && layers.above) {
    /* a slow computer has the taller trees only */
    layers.above.leaves = null;
  }
  layers.crowns = await trees;
  return layers;
};

/* Every tile and height a box of the plan needs, or it throws. */
async function ready(box) {
  /* whole blocks, since houses are settled by the block (World.block) */
  const lo = (v) => Math.floor((v - 130) / BLOCK) * BLOCK - 70;
  const hi = (v) => Math.ceil((v + 130) / BLOCK) * BLOCK + 70;
  const wide = [lo(box[0]), lo(box[1]), hi(box[2]), hi(box[3])];
  const jobs = [];
  for (const [i, j] of world.tilesOf(wide)) {
    const key = `${i},${j}`;
    if (world.tiles.has(key)) {
      continue;
    }
    if (!asking.has(key)) {
      asking.set(key, tile(i, j).then((layers) => world.give(i, j, layers)).finally(() => asking.delete(key)));
    }
    jobs.push(asking.get(key));
  }
  /* the heights come by the chunk, so a whole chunk's are there first */
  const C = CELL * 64;
  const b = [Math.floor(wide[0] / C) * C - 40, Math.floor(wide[1] / C) * C - 40, Math.ceil(wide[2] / C) * C + 40, Math.ceil(wide[3] / C) * C + 40];
  const P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map((p) => world.east(...p));
  jobs.push(near.need([Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))]));
  await Promise.all(jobs);
}

async function start({ lat, lon, look, gfx: g }) {
  gfx = g;
  world = new World(lat, lon);
  near = new Relief(lat, lon, 12);
  far = new Relief(lat, lon, 9);
  world.tall = (e, n) => near.at(e, n);
  /* asked for while the map is, since most places want it */
  opened().catch(() => {});
  [shape] = JSON.parse(new TextDecoder().decode(await fetched(SOURCE))).tiles;
  const first = await Promise.all(world.tilesOf([-480, -480, 480, 480]).map(async ([i, j]) => [i, j, await tile(i, j)]));
  world.face(world.grainOf(first));
  first.forEach((t) => world.give(...t));
  await ready([-420, -420, 420, 420]);
  const spawn = world.begin(look);
  const high = world.buildings([-80, -80, 80, 80]).reduce((t, b) => Math.max(t, b.h), 0);
  return { spawn, turn: world.turn, sea: world.sea, high, snow: world.snow(0, 0), far: landOf(world.at).far, scale: 1 / (world.m * world.n) };
}

self.onmessage = async ({ data }) => {
  if (data.start) {
    try {
      self.postMessage({ started: await start(data.start) });
    } catch (e) {
      self.postMessage({ failed: String(e && e.message ? e.message : e) });
    }
    return;
  }
  if (data.fan) {
    const [x, y, steps, rings] = data.fan;
    const [e, n] = world.east(x, y);
    /* a hill missing from the horizon is a small thing: it is there the next
     * time the horizon is drawn */
    const box = [e - 41000, n - 41000, e + 41000, n + 41000];
    await far.need(box).catch(() => far.need(box)).catch(() => {});
    const at = world.where(x, y);
    const f = fan(world, (a, b) => far.at(a, b), x, y, steps, rings);
    self.postMessage({ fan: { x, y, ...f, snow: world.snow(x, y), far: landOf(at).far } }, [f.pos.buffer, f.nor.buffer]);
    far.forget(e, n, 60000);
    return;
  }
  const [level, i, j] = data.make;
  const size = LEAF * 2 ** level;
  try {
    await ready([i * size, j * size, (i + 1) * size, (j + 1) * size]);
  } catch {
    self.postMessage({ missed: [level, i, j] });
    return;
  }
  const t0 = performance.now();
  let m = null;
  try {
    m = make(world, level, i, j, gfx);
  } catch (e) {
    /* one square with something in it this cannot draw is one square, and
     * not the end of the building of all the others */
    console.error(`square ${level},${i},${j}: ${e && e.stack}`);
    self.postMessage({ missed: [level, i, j] });
    return;
  }
  const move = [m.nodes.buffer, ...m.solids.map((s) => s.buffer), ...Object.values(m.tiers).flatMap((t) => [t.pos.buffer, t.normal.buffer, t.color.buffer, t.tint.buffer])];
  self.postMessage({ made: { at: [level, i, j], ...m, ms: performance.now() - t0 } }, move);
  made += 1;
  if (made % 100 === 0) {
    world.forget((i + 0.5) * size, (j + 0.5) * size, KEEP);
    near.forget(...world.east((i + 0.5) * size, (j + 0.5) * size), KEEP);
  }
};
