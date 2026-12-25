/*
 * live-check.js: any place on Earth, without the network or a browser.
 *
 * The map service is not asked. A tile is written here, byte by byte, with
 * a small town in it, and read back by src/maps/earth/live.js; then the
 * town is stood in every region the art books know and built. What it
 * holds: the reader gets back what was written; nothing drawn has a number
 * missing; every building is solid; the start is on a street and clear; the
 * same place is the same twice; and nothing that a pilot types can ask for
 * a place that is not one.
 *
 *   npm run check:live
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

import { readTile, placeFrom, askedFor } from '../src/maps/earth/live.js';
import { layout, earsOf } from '../src/maps/earth/plan.js';
import { regionOf } from '../src/maps/earth/books.js';

let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
};

/* THE WRITER: just enough of a vector tile. */
const int = (n) => {
  const out = [];
  let v = n;
  while (v > 127) {
    out.push((v % 128) + 128);
    v = Math.floor(v / 128);
  }
  return [...out, v];
};
const part = (field, bytes) => [...int(field * 8 + 2), ...int(bytes.length), ...bytes];
const num = (field, n) => [...int(field * 8), ...int(n)];
const str = (s) => [...new TextEncoder().encode(s)];
const zig = (n) => (n < 0 ? -n * 2 - 1 : n * 2);
function layer(name, features) {
  const keys = [];
  const values = [];
  const at = (list, v) => {
    if (!list.includes(v)) {
      list.push(v);
    }
    return list.indexOf(v);
  };
  const body = features.map((f, i) => {
    const tags = Object.entries(f.tags || {}).flatMap(([k, v]) => [...int(at(keys, k)), ...int(at(values, v))]);
    let x = 0;
    let y = 0;
    const geo = f.lines.flatMap((l) => {
      const move = ([a, b]) => {
        const d = [...int(zig(a - x)), ...int(zig(b - y))];
        [x, y] = [a, b];
        return d;
      };
      return [...int(1 + 8), ...move(l[0]), ...int(2 + 8 * (l.length - 1)), ...l.slice(1).flatMap(move), ...(f.type === 3 ? int(7 + 8) : [])];
    });
    return part(2, [...num(1, f.id ?? i + 1), ...part(2, tags), ...num(3, f.type), ...part(4, geo)]);
  });
  const val = (v) => part(4, typeof v === 'string' ? part(1, str(v)) : num(4, v));
  return part(3, [...part(1, str(name)), ...body.flat(), ...keys.flatMap((k) => part(3, str(k))), ...values.flatMap(val), ...num(5, 4096), ...num(15, 2)]);
}

/* A town of four streets at a slant, houses along them, a tower, a round
 * church tower, a pond, a wood and an L. The tile's middle is the middle. */
const C = 2048;
const turned = (x, y) => [Math.round(C + x * 0.94 - y * 0.34), Math.round(C + x * 0.34 + y * 0.94)];
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map((p) => turned(...p));
const houses = [];
for (let i = -7; i < 8; i += 1) {
  for (const [y, d] of [[-60, 26], [30, 26], [-170, 30], [150, 22]]) {
    houses.push({ type: 3, tags: i % 3 ? {} : { render_height: 6 + ((i * i) % 9) }, lines: [box(i * 34, y, 26, d)] });
  }
}
houses.push({ type: 3, tags: { render_height: 90, colour: 'beige' }, lines: [box(-150, -120, 40, 40)] });
houses.push({ type: 3, tags: { render_height: 34 }, lines: [Array.from({ length: 12 }, (_, i) => turned(120 + Math.cos(i * 0.5236) * 14, -112 + Math.sin(i * 0.5236) * 14))] });
houses.push({ type: 3, tags: { render_height: 7 }, lines: [[[200, 60], [260, 60], [260, 84], [226, 84], [226, 120], [200, 120]].map((p) => turned(...p))] });
houses.push({ type: 3, tags: { render_height: 50, hide_3d: 1 }, lines: [box(0, 0, 200, 200)] });
const street = (cls, ...pts) => ({ type: 2, tags: { class: cls }, lines: [pts.map((p) => turned(...p))] });
const bytes = new Uint8Array([
  ...layer('building', houses),
  ...layer('transportation', [street('secondary', [-400, 0], [400, 0]), street('minor', [-400, 110], [400, 110]), street('minor', [0, -400], [0, 400]), street('path', [60, -300], [60, 300]), { ...street('minor', [-90, -90], [90, 90]), tags: { class: 'minor', brunnel: 'tunnel' } }]),
  ...layer('water', [{ type: 3, tags: { class: 'lake' }, lines: [box(-300, 230, 90, 60)] }]),
  ...layer('landcover', [{ type: 3, tags: { class: 'wood' }, lines: [box(60, 220, 240, 120)] }]),
]);

const layers = readTile(bytes, ['building', 'transportation', 'water', 'landcover']);
say(layers.building.length === houses.length && layers.transportation.length === 5, 'the reader reads what was written', `${layers.building.length} buildings`);
say(layers.building.at(-4).tags.render_height === 90 && layers.building.at(-4).tags.colour === 'beige', 'numbers and words with it');

const where = (lat, lon) => {
  const n = 2 ** 14;
  const X = Math.floor(((lon + 180) / 360) * n) + 0.5;
  const Y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n) + 0.5;
  const back = [(Math.atan(Math.sinh(Math.PI * (1 - (2 * Y) / n))) * 180) / Math.PI, (X / n) * 360 - 180];
  return placeFrom(...back, 'Somewhere', [{ x: Math.floor(X), y: Math.floor(Y), layers }]);
};
const SPOTS = { japan: [35.66, 139.7], britain: [53.8, -1.5], europe: [48.9, 2.3], america: [44, -121], south: [-32, 115.8], desert: [29.2, 25.5], tropic: [1.3, 103.8] };
for (const [region, at] of Object.entries(SPOTS)) {
  const place = where(...at);
  const { S, I, buildings } = layout(place, {});
  let holes = 0;
  for (const b of S.bins.values()) {
    holes += b.pos.reduce((n, v) => n + (Number.isFinite(v) ? 0 : 1), 0);
  }
  const boxes = I.P.list.filter((p) => p.lo && p.hi);
  const solid = (x, y, z) => boxes.some((p) => x >= p.lo[0] && x <= p.hi[0] && y >= p.lo[1] && y <= p.hi[1] && z >= p.lo[2] && z <= p.hi[2]);
  const hollow = boxes.length ? buildings.filter((b) => {
    const [t] = earsOf(b.p);
    return !solid((t[0][0] + t[1][0] + t[2][0]) / 3, 1.5, -(t[0][1] + t[1][1] + t[2][1]) / 3);
  }).length : -1;
  const { spawn } = place;
  const inWay = [0, 2, 4, 6, 8].filter((k) => solid(spawn.x + Math.cos((spawn.deg * Math.PI) / 180) * k, 1, -(spawn.y + Math.sin((spawn.deg * Math.PI) / 180) * k))).length;
  const again = layout(where(...at), {});
  const same = again.I.P.list.length === I.P.list.length && again.S.count() === S.count();
  say(regionOf(at) === region && holes === 0 && hollow === 0 && inWay === 0 && same && I.P.list.length < 47000, `a town in the ${region} book`, `${buildings.length} buildings, ${Math.round(S.count())} triangles, ${I.P.list.length} solids, ${hollow} hollow, ${holes} missing numbers, ${inWay} in the way of the start${same ? '' : ', NOT the same twice'}`);
}
const town = where(35.66, 139.7);
say(!town.buildings.some((b) => b.h === 50), 'an outline that has its parts mapped is left to them');
say(town.ways.length === 3 && town.paths.length === 1, 'a tunnel is not a street on top', `${town.ways.length} streets, ${town.paths.length} path`);
say(town.zebras.length > 0 && town.water.length === 1, 'a crossing where a path meets a road, and the pond');
const empty = placeFrom(0, -30, 'The sea', [{ x: 0, y: 0, layers: {} }]);
const sea = layout(empty, {});
say(sea.buildings.length === 0 && Number.isFinite(empty.spawn.x), 'nowhere at all is still a place to fly');
say(['', '?at=', '?at=1', '?at=a,b', '?at=91,0', '?at=0,999'].every((q) => askedFor(q) === null) && askedFor('?at=1.5,-2').lat === 1.5, 'only a place on Earth can be asked for');

console.log(failed ? `${failed} failed` : 'all pass');
process.exit(failed ? 1 : 0);
