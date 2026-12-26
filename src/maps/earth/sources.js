/*
 * sources.js: where the map comes from, and who is asked when it does not.
 *
 * Streets and hills are what a place cannot do without, and each came from
 * one free service that promises nothing. So each has two, run by different
 * people on different machines. The first is asked, and the next is asked as
 * well when the first fails, turns us away or is a while about it: whichever
 * answers is used. One that failed is left alone for a while, longer each
 * time, so a service that is down costs the pilot one wait and not one for
 * every square of the map, and one that is busy is not asked harder.
 *
 * Everything else the builder reads (the pictures, the trees, the traced
 * houses, the heights of a city) has always been gone without when it does
 * not come.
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

const LAYERS = ['building', 'transportation', 'water', 'waterway', 'landcover', 'landuse', 'park', 'aeroway', 'poi'];

/* A request with no end held its square, and every square that shares its
 * tile, for ever: ms. */
const PATIENCE = 12000;
/* This long without an answer and the next service is asked too: ms. */
const HEDGE = 3000;
/* How long one that failed is left alone: ms, twice as long each time. */
const REST = 20000;
const MOST = 300000;

const wait = (ms) => new Promise((on) => setTimeout(on, ms));

/* The file at an address, or it throws. A busy service says how long to
 * leave it (`wait`, ms), and is not asked again before. */
async function file(url, signal) {
  const mine = new AbortController();
  const stop = () => mine.abort();
  const timer = setTimeout(stop, PATIENCE);
  signal?.addEventListener('abort', stop);
  try {
    const r = await fetch(url, { signal: mine.signal });
    if (r.status === 204) {
      return new ArrayBuffer(0);
    }
    if (!r.ok) {
      const e = new Error(`the map service answered ${r.status}`);
      e.status = r.status;
      if (r.status === 429 || r.status === 403) {
        e.wait = Math.max(REST, Math.min(MOST, 1000 * Number(r.headers?.get('retry-after')) || 60000));
      }
      throw e;
    }
    return await r.arrayBuffer();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

/*
 * A list of services that can each give the same thing, best first:
 * { name, get(z, x, y, signal) }. What one of them has nothing of is null.
 */
export class Services {
  constructor(list, { hedge = HEDGE, waits = [500, 1800], onUse = null } = {}) {
    this.list = list.map((s) => ({ ...s, until: 0, held: 0, fails: 0 }));
    this.hedge = hedge;
    this.waits = waits;
    this.onUse = onUse;
  }

  /* Twice, a moment apart: a line that dropped once is not a service down.
   * One that is busy, or that hung, is not asked the second time. */
  async one(s, args, signal) {
    for (let i = 0; ; i += 1) {
      const began = performance.now();
      try {
        const v = await s.get(...args, signal);
        s.fails = 0;
        return v;
      } catch (e) {
        if (signal.aborted) {
          throw e;
        }
        if (i || e.wait || performance.now() - began > this.hedge) {
          this.rest(s, e.wait);
          throw e;
        }
      }
      await wait(this.waits[0] / 2);
    }
  }

  rest(s, ms = 0) {
    if (ms) {
      s.held = performance.now() + ms;
    }
    if (s.until > performance.now()) {
      /* a dozen tiles asked at once fail at once, and that is one failure */
      return;
    }
    s.fails += 1;
    s.until = performance.now() + Math.max(ms, Math.min(MOST, REST * 2 ** (s.fails - 1)));
  }

  /* The first answer of any, each asked when the one before it has failed
   * or has been a while. */
  race(list, args) {
    const over = new AbortController();
    return new Promise((yes, no) => {
      let left = list.length;
      let next = 0;
      let timer = 0;
      const ask = () => {
        clearTimeout(timer);
        const k = next;
        const s = list[k];
        if (!s) {
          return;
        }
        next += 1;
        this.one(s, args, over.signal).then((v) => {
          if (over.signal.aborted) {
            return;
          }
          clearTimeout(timer);
          over.abort();
          /* those asked before it are still silent: slow today */
          list.slice(0, k).forEach((o) => this.rest(o));
          if (k === 0 && next > 1) {
            /* it was the pilot's own line that was slow: do not ask twice
             * as much of it so soon */
            this.hedge = Math.min(PATIENCE, this.hedge * 1.5);
          }
          this.onUse?.(s.name);
          yes(v);
        }, (e) => {
          left -= 1;
          if (!left) {
            clearTimeout(timer);
            no(e);
          } else if (!over.signal.aborted && next === k + 1) {
            ask();
          }
        });
        timer = setTimeout(ask, this.hedge);
      };
      ask();
    });
  }

  async get(...args) {
    const began = performance.now();
    for (let i = 0; ; i += 1) {
      const now = performance.now();
      const up = this.list.filter((s) => s.until <= now);
      try {
        /* all of them resting: ask anyway, since there is nobody else, but
         * for one that said when to come back */
        const list = up.length ? up : this.list.filter((s) => s.held <= now);
        if (!list.length) {
          throw new Error('every map service is busy');
        }
        return await this.race(list, args);
      } catch (e) {
        if (i >= this.waits.length || performance.now() - began > PATIENCE) {
          throw e;
        }
      }
      await wait(this.waits[i]);
    }
  }
}

/*
 * THE SECOND STREETS are written in another scheme (Shortbread 1.1): said
 * here in the words of the first (OpenMapTiles), so the world reads one kind
 * of tile and never knows whose it was. It has no word for an apron or a
 * parked plane's stand, and leaves out most ditches; the rest is there.
 */
const ROADS = { residential: 'minor', unclassified: 'minor', living_street: 'minor', road: 'minor' };
for (const k of ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'service', 'track', 'busway', 'raceway']) {
  ROADS[k] = k;
}
const PATHS = ['pedestrian', 'footway', 'cycleway', 'path', 'steps', 'bridleway', 'platform'];
const LANDS = {
  wood: ['forest', 'wood'],
  grass: ['grass', 'grassland', 'garden', 'park', 'meadow', 'heath', 'scrub', 'allotments', 'golf_course', 'recreation_ground', 'village_green', 'greenfield', 'miniature_golf'],
  farmland: ['farmland', 'orchard', 'vineyard', 'plant_nursery', 'greenhouse_horticulture'],
  sand: ['beach', 'sand'],
  wetland: ['swamp', 'bog', 'marsh', 'string_bog', 'wet_meadow'],
  rock: ['bare_rock', 'scree', 'shingle'],
};
const COVER = Object.fromEntries(Object.entries(LANDS).flatMap(([c, list]) => list.map((k) => [k, c])));
const USES = { residential: 'residential', industrial: 'industrial', cemetery: 'cemetery', grave_yard: 'cemetery', playground: 'playground' };

export function fromShortbread(t) {
  const out = Object.fromEntries(LAYERS.map((k) => [k, []]));
  const put = (layer, f, tags) => out[layer].push({ ...f, tags });
  const over = (g) => (g.tunnel ? { brunnel: 'tunnel' } : g.bridge ? { brunnel: 'bridge' } : {});
  for (const f of t.buildings || []) {
    /* no height is said as five metres, as the first says it */
    put('building', f, { render_height: f.tags.height || 5, render_min_height: f.tags.min_height || 0, ...(f.tags.hide_3d ? { hide_3d: true } : {}) });
  }
  for (const f of [...(t.streets || []), ...(t.street_polygons || [])]) {
    const g = f.tags;
    if (g.kind === 'runway' || g.kind === 'taxiway') {
      put('aeroway', f, { class: g.kind });
    } else if (g.rail) {
      put('transportation', f, { class: g.kind === 'rail' || g.kind === 'narrow_gauge' ? 'rail' : 'transit', ...over(g) });
    } else if (PATHS.includes(g.kind)) {
      put('transportation', f, { class: 'path', subclass: g.kind, ...over(g) });
    } else if (ROADS[g.kind] && f.type === 2) {
      put('transportation', f, { class: ROADS[g.kind], ...(g.link ? { ramp: 1 } : {}), ...(g.service ? { service: g.service } : {}), ...over(g) });
    }
  }
  for (const f of [...(t.pier_lines || []), ...(t.pier_polygons || [])]) {
    if (f.tags.kind === 'pier') {
      put('transportation', f, { class: 'pier' });
    }
  }
  for (const f of t.ocean || []) {
    put('water', f, { class: 'ocean' });
  }
  for (const f of t.water_polygons || []) {
    if (f.tags.kind === 'glacier') {
      put('landcover', f, { class: 'ice' });
    } else {
      put('water', f, { class: f.tags.kind === 'river' ? 'river' : 'lake' });
    }
  }
  for (const f of t.water_lines || []) {
    put('waterway', f, { class: f.tags.kind, ...over(f.tags) });
  }
  for (const f of t.land || []) {
    const k = f.tags.kind;
    if (COVER[k]) {
      put('landcover', f, { class: COVER[k], subclass: k });
    } else if (USES[k]) {
      put('landuse', f, { class: USES[k] });
    }
  }
  for (const f of t.pois || []) {
    const g = f.tags;
    if (g.amenity || g.shop) {
      put('poi', f, { class: g.amenity || (g.shop === 'bakery' ? 'bakery' : 'shop'), subclass: g.religion || g.shop || g.amenity });
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, list]) => list.length));
}

const OPEN = 'https://tiles.openfreemap.org/planet';
const VERSA = 'https://tiles.versatiles.org/tiles/osm';
const SHORT = ['ocean', 'water_polygons', 'water_lines', 'land', 'streets', 'street_polygons', 'buildings', 'pier_lines', 'pier_polygons', 'pois'];

/* The first says where its tiles are this week, and is asked once. A tile it
 * says is not there is an address that has gone: every square has one. */
let shape = null;
async function openStreets(z, x, y, signal) {
  shape ||= file(OPEN).then((b) => JSON.parse(new TextDecoder().decode(b)).tiles[0]);
  const mine = shape;
  try {
    const url = (await mine).replace('{z}', z).replace('{x}', x).replace('{y}', y);
    return readTile(new Uint8Array(await file(url, signal)), LAYERS);
  } catch (e) {
    if (shape === mine) {
      shape = null;
    }
    throw e;
  }
}
const otherStreets = async (z, x, y, signal) => fromShortbread(readTile(new Uint8Array(await file(`${VERSA}/${z}/${x}/${y}`, signal)), SHORT));

/* A picture whose colours are heights. */
async function heights(bytes) {
  const im = await createImageBitmap(new Blob([bytes]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(im.width, im.height);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data;
  const h = new Float32Array(im.width * im.height);
  for (let i = 0; i < h.length; i += 1) {
    h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
  }
  return { w: im.width, h };
}
/* 512 to a side, and none where it is all sea. */
async function openHills(z, x, y, signal) {
  try {
    return await heights(await file(`https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`, signal));
  } catch (e) {
    if (e.status === 404) {
      return null;
    }
    throw e;
  }
}
/* The other's are half as wide, so the four of the next zoom make one. It
 * says how deep the sea is too, and the first says nought. */
async function otherHills(z, x, y, signal) {
  const four = await Promise.all([0, 1, 2, 3].map(async (k) => heights(await file(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z + 1}/${x * 2 + (k % 2)}/${y * 2 + (k >> 1)}.png`, signal))));
  const h = new Float32Array(512 * 512);
  four.forEach((t, k) => {
    for (let j = 0; j < 256; j += 1) {
      for (let i = 0; i < 256; i += 1) {
        h[(j + (k >> 1) * 256) * 512 + i + (k % 2) * 256] = Math.max(0, t.h[j * 256 + i]);
      }
    }
  });
  return { w: 512, h };
}

/* `onUse(name)` is told whose was used, because it is said on screen. */
export const streetsFrom = (onUse) => new Services([{ name: '', get: openStreets }, { name: 'VersaTiles', get: otherStreets }], { onUse });
export const hillsFrom = (onUse) => new Services([{ name: '', get: openHills }, { name: 'Terrain Tiles', get: otherHills }], { onUse });
