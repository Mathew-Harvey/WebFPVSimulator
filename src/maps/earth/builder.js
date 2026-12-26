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
import { topAt } from './top.js';
import { opened, traced } from './traced.js';
import { above } from './above.js';
import { canopy } from './canopy.js';
import { rises } from './rises.js';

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

/*
 * A tile of the map is its streets, and three things that come from other
 * places: houses traced from the air, pictures of the roofs, and the trees.
 * Each of those is several questions one after another to a far off server.
 * From Australia the slowest of them held up a start for half a minute, so
 * at the start they are waited for this long and no longer: what is late is
 * put in once the pilot is flying (`mend`), and the squares drawn again.
 * All the tiles of a start share the one wait, or each ring of them would
 * have its own. In flight a tile is asked for long before it is seen, and
 * waits longer; what is later still is put in the same way.
 */
const HURRY = 2000;
const LONG = 5000;
/* and just off the ground, with the far half of a city still bare, it waits
 * this long, for so long: ms */
const SOON = 700;
const FIRST = 6000;
let began = 0;
let flying = 0;
const late = [];
/* how long each took to come, for whoever wants to know: ms */
const took = { file: [], traced: [], above: [], crowns: [], rise: [] };

const tile = async (i, j) => {
  const n = world.n;
  const t0 = performance.now();
  const timed = (name, job) => Promise.resolve(job).then((v) => {
    took[name].push(Math.round(performance.now() - t0));
    return v;
  });
  /* the trees come with it, and never hold it up by failing */
  const trees = timed('crowns', canopy(i, j));
  const lat = (v) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * v) / n))) * 180) / Math.PI;
  const lon = (v) => ((((v % n) + n) % n) / n) * 360 - 180;
  const rise = timed('rise', rises([lat(j + 1), lon(i), lat(j), lon(i) + 360 / n]).catch(() => null));
  const file = await timed('file', fetched(shape.replace('{z}', 14).replace('{x}', ((i % n) + n) % n).replace('{y}', j)));
  const layers = file ? readTile(new Uint8Array(file), LAYERS) : {};
  /* what colour the roofs are, where there is a street to have some */
  const jobs = { crowns: trees, rise: layers.building ? rise : null, above: layers.building || layers.transportation ? timed('above', above(i, j)) : null };
  if (world.bare(i, j, layers) || untold(layers.building || [])) {
    jobs.traced = timed('traced', traced(i, j));
  }
  let here = 0;
  const all = Object.entries(jobs).map(async ([name, job]) => {
    const v = await job;
    here += 1;
    if (name === 'above' && v) {
      if (!credited.has(v.by)) {
        credited.add(v.by);
        self.postMessage({ credit: [...credited] });
      }
      if (gfx === 'low') {
        /* a slow computer has the taller trees only */
        v.leaves = null;
      }
    }
    layers[name] = v;
  });
  const done = Promise.all(all);
  await Promise.race([done, new Promise((yes) => setTimeout(yes, flying ? (performance.now() - flying > FIRST ? LONG : SOON) : Math.max(0, began + HURRY - performance.now())))]);
  if (here === all.length) {
    return layers;
  }
  /* the world is given what there is, and the rest is added to its own copy */
  const now = { ...layers };
  done.then(() => {
    if (['traced', 'above', 'crowns', 'rise'].some((k) => layers[k] && !now[k])) {
      late.push([i, j, layers]);
      mend();
    }
  });
  return now;
};

/* A tile whose trees or roofs came late, given again whole, one at a time so
 * the squares ahead of the pilot are not kept waiting behind them. */
let mending = 0;
function mend() {
  if (!flying || mending || !late.length) {
    return;
  }
  mending = setTimeout(() => {
    mending = 0;
    const [i, j, layers] = late.shift();
    if (world.tiles.has(`${i},${j}`)) {
      self.postMessage({ again: world.again(i, j, layers) });
    }
    mend();
  }, 150);
}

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

async function start({ lat, lon, look, gfx: g, own = null }) {
  gfx = g;
  began = performance.now();
  world = new World(lat, lon);
  near = new Relief(lat, lon, 12);
  far = new Relief(lat, lon, 9);
  world.tall = (e, n) => near.at(e, n);
  /* asked for while the map is, since most places want it */
  opened().catch(() => {});
  [shape] = JSON.parse(new TextDecoder().decode(await fetched(SOURCE))).tiles;
  const first = await Promise.all(world.tilesOf([-480, -480, 480, 480]).map(async ([i, j]) => [i, j, await tile(i, j)]));
  /* a pilot's own map keeps the turn it was built at */
  world.face(own && Number.isFinite(own.turn) ? own.turn : world.grainOf(first));
  world.kept = own ? own.kept : [];
  first.forEach((t) => world.give(...t));
  await ready([-420, -420, 420, 420]);
  if (own) {
    const xs = own.spots.map((p) => p[0]);
    const ys = own.spots.map((p) => p[1]);
    await ready([Math.min(-420, ...xs), Math.min(-420, ...ys), Math.max(420, ...xs), Math.max(420, ...ys)]);
  }
  const spawn = world.begin(look, own && own.seat);
  const high = world.buildings([-80, -80, 80, 80]).reduce((t, b) => Math.max(t, b.h), 0);
  return { spawn, turn: world.turn, sea: world.sea, high, snow: world.snow(0, 0), grounds: own ? own.spots.map(liftOf) : [], far: landOf(world.at).far, scale: 1 / (world.m * world.n) };
}

/*
 * How far a piece of a pilot's map goes up from where it stood on the
 * builder's flat ground: the height of the ground there, or, for one that
 * stood on a real roof, of the roof. The roof is looked for in the square as
 * it is drawn, so the piece is on what the pilot sees.
 */
function liftOf([x, y, roof]) {
  const ground = world.ground(x, y);
  if (!roof) {
    return ground;
  }
  const [i, j] = [Math.floor(x / LEAF), Math.floor(y / LEAF)];
  const { tiers } = make(world, 0, i, j, gfx);
  let best = null;
  for (const [name, t] of Object.entries(tiers)) {
    if (name.startsWith('mm')) {
      best = topAt(t.pos, x - i * LEAF, j * LEAF - y, Infinity, (h) => Math.abs(h - ground - roof), best);
    }
  }
  return (best === null ? ground + roof : best) - roof;
}

/*
 * FOR THE BUILDER (src/trackbuilder/earthground.js): the ground of one map,
 * laid flat, since a plan is, with what stands on it as a slow computer flies
 * it, and the outlines for the drawing from above.
 */
async function plan({ lat, lon, turn, reach }) {
  gfx = 'low';
  /* nobody is waiting to fly, so what is late is waited for */
  began = performance.now() + 6000;
  world = new World(lat, lon);
  near = { need: async () => {}, forget() {} };
  world.tall = () => 0;
  /* nobody takes off here, so nothing is kept clear for them */
  world.spawn = { x: 1e7, y: 1e7, deg: 0 };
  opened().catch(() => {});
  [shape] = JSON.parse(new TextDecoder().decode(await fetched(SOURCE))).tiles;
  const first = await Promise.all(world.tilesOf([-480, -480, 480, 480]).map(async ([i, j]) => [i, j, await tile(i, j)]));
  const way = Math.round((Number.isFinite(turn) ? turn : world.grainOf(first)) * 1000) / 1000;
  world.face(way);
  first.forEach((t) => world.give(...t));
  const box = [-reach, -reach, reach, reach];
  await ready(box);
  const squares = [];
  const size = LEAF;
  const n = Math.ceil(reach / size);
  for (let i = -n; i < n; i += 1) {
    for (let j = -n; j < n; j += 1) {
      const { tiers } = make(world, 0, i, j, gfx);
      const all = Object.keys(tiers).filter((t) => t === 'g' || t.startsWith('mm')).map((t) => tiers[t]);
      const one = (name) => {
        const out = new all[0][name].constructor(all.reduce((sum, t) => sum + t[name].length, 0));
        let at = 0;
        for (const t of all) {
          out.set(t[name], at);
          at += t[name].length;
        }
        return out;
      };
      squares.push({ x: i * size, y: j * size, pos: one('pos'), normal: one('normal'), color: one('color') });
    }
  }
  const lines = (kind) => world.find(kind, box).map((w) => ({ line: w.line, w: w.w }));
  return {
    turn: way,
    squares,
    ways: lines('ways'),
    paths: lines('paths'),
    houses: world.buildings(box, 0).filter((b) => !b.low).map((b) => ({ p: b.p, home: Boolean(b.home) })),
    water: world.find('water', box).map((f) => f.rings),
  };
}

self.onmessage = async ({ data }) => {
  if (data.plan) {
    try {
      const got = await plan(data.plan);
      self.postMessage({ planned: got }, got.squares.flatMap((s) => [s.pos.buffer, s.normal.buffer, s.color.buffer]));
    } catch (e) {
      self.postMessage({ failed: String(e && e.message ? e.message : e) });
    }
    return;
  }
  if (data.flying) {
    flying = performance.now();
    self.postMessage({ took, late: late.length });
    mend();
    return;
  }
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
