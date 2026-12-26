/*
 * live-check.js: any place on Earth, without the network or a browser.
 *
 * The map service is not asked. A tile is written here, byte by byte, with
 * a small town in it, and read back by src/maps/earth/live.js; then the
 * town is stood on a hill in every region the art books know, and built a
 * square at a time as the streets ahead of a pilot are. What it holds: the
 * reader gets back what was written; nothing drawn has a number missing;
 * every building is solid; the start is on a street and clear; squares meet
 * without a step; the ground drawn is the ground landed on; the same square
 * is the same twice, whichever way a pilot came to it; the famous things
 * stand where they are; a busy or silent service is asked again, and what
 * did not come is never taken for sea level; and nothing that a pilot types
 * can ask for a place that is not one.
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

import { askedFor } from '../src/maps/registry.js';
import { readTile, inRing, ribbon } from '../src/maps/earth/live.js';
import { documentOf } from '../src/maps/earth/start.js';
import { seatDocument } from '../src/maps/built/place.js';
import { normalize } from '../src/trackbuilder/model.js';
import { settle } from '../src/maps/earth/yards.js';
import { World, LEAF } from '../src/maps/earth/world.js';
import { crowns, make, pieces } from '../src/maps/earth/make.js';
import { ACRE, CROPS, cropsOf, fieldsOf, fill } from '../src/maps/earth/fields.js';
import { earsOf, lieOf, roundOf, topside, within, wings } from '../src/maps/earth/plan.js';
import { plain } from '../src/maps/earth/styles.js';
import { Mason } from '../src/maps/earth/landmarks.js';
import { crown, forecourt } from '../src/maps/earth/uses.js';
import { LUSH, greens, land, leaves, light, likely, roofOf, steep } from '../src/maps/earth/above.js';
import { pitches } from '../src/maps/earth/beach.js';
import { bands, parasols } from '../src/maps/earth/terrace.js';
import { moored } from '../src/maps/earth/boats.js';
import { tankers, berths, docks, quays } from '../src/maps/earth/docks.js';
import { bookFor, regionOf, reach, risen } from '../src/maps/earth/books.js';
import { riseOf, sampleOf } from '../src/maps/earth/rises.js';
import { directory, entry, number, opened, traced } from '../src/maps/earth/traced.js';
import { SIDE, canopy, crownsOf, layoutOf } from '../src/maps/earth/canopy.js';
import { bale, bank, farm } from '../src/maps/earth/farm.js';
import { treesOf } from '../src/maps/earth/trees.js';
import { deflateSync, gzipSync } from 'node:zlib';
import { CELL, Relief } from '../src/maps/earth/land.js';
import { Services, fromShortbread } from '../src/maps/earth/sources.js';
import { MATERIALS } from '../src/props/earth.js';
import { drawnOn } from '../src/maps/earth/drawing.js';
import { layer } from '../tests/lib/earthstand.js';

let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
};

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

/* The town, in the middle of its tile, with bare land in the tiles round
 * it, on a hill that leans, with a knoll on it. `order` is the order the
 * tiles come in, which a service does not promise. */
const knoll = (e, n) => 60 + e * 0.06 - n * 0.03 + 14 * Math.exp(-((e - 90) ** 2 + (n - 40) ** 2) / 9000);
function town([lat, lon], hill = knoll, order = 1) {
  const n = 2 ** 14;
  const X = Math.floor(((lon + 180) / 360) * n) + 0.5;
  const Y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n) + 0.5;
  const w = new World((Math.atan(Math.sinh(Math.PI * (1 - (2 * Y) / n))) * 180) / Math.PI, (X / n) * 360 - 180);
  w.tall = hill;
  const tiles = w.tilesOf([-700, -700, 700, 700]).map(([i, j]) => [i, j, i === Math.floor(X) && j === Math.floor(Y) ? layers : {}]);
  w.face(w.grainOf(tiles));
  (order > 0 ? tiles : tiles.reverse()).forEach((t) => w.give(...t));
  w.begin();
  return w;
}
const boxesOf = (m) => m.solids.flatMap((s) => Array.from({ length: s.length / 9 }, (_, i) => s.subarray(i * 9, i * 9 + 9)).filter((p) => p[1]));
const missing = (m) => Object.values(m.tiers).reduce((t, v) => t + [...v.pos].filter((x) => !Number.isFinite(x)).length, 0);
const trisOf = (m) => Object.values(m.tiers).reduce((t, v) => t + v.n / 3, 0);

const SPOTS = { japan: [35.66, 139.7], britain: [53.8, -1.5], europe: [48.9, 2.3], america: [44, -121], south: [-32, 115.8], desert: [29.2, 25.5], tropic: [1.3, 103.8] };
for (const [region, at] of Object.entries(SPOTS)) {
  const w = town(at);
  const made = [];
  for (const i of [-1, 0]) {
    for (const j of [-1, 0]) {
      made.push(make(w, 0, i, j, 'low'));
    }
  }
  const boxes = made.flatMap(boxesOf);
  const solid = (x, y, z) => boxes.some((p) => x >= p[2] && x <= p[5] && y >= p[3] && y <= p[6] && z >= p[4] && z <= p[7]);
  const here = w.buildings([-LEAF + 20, -LEAF + 20, LEAF - 20, LEAF - 20]).filter((b) => b.p.every(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) < LEAF));
  const hollow = here.filter((b) => {
    const [t] = earsOf(b.p);
    const [x, y] = [0, 1].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3);
    return !solid(x, w.ground(x, y) + 1.5, -y);
  }).length;
  const { spawn } = w;
  const a = (spawn.deg * Math.PI) / 180;
  const inWay = [0, 2, 4, 6, 8].filter((k) => {
    const [x, y] = [spawn.x + Math.cos(a) * k, spawn.y + Math.sin(a) * k];
    return solid(x, w.ground(x, y) + 1, -y);
  }).length;
  const bad = made.reduce((t, m) => t + missing(m), 0);
  say(regionOf(at) === region && !bad && !hollow && !inWay && here.length > 10 && !spawn.raft, `a town in the ${region} book`, `${here.length} buildings, ${Math.round(made.reduce((t, m) => t + trisOf(m), 0))} triangles, ${boxes.length} boxes, ${hollow} hollow, ${bad} missing numbers, ${inWay} in the way of the start`);
}

const w = town([40.6, 14.5]);
{
  const all = w.buildings([-300, -300, 300, 300]);
  say(all.length > 20 && !all.some((b) => b.h === 50), 'an outline that has its parts mapped is left to them', `${all.length} buildings`);
  const ways = w.find('ways', [-500, -500, 500, 500]);
  say(ways.length > 0 && !ways.some((v) => v.line.some(([x, y]) => Math.hypot(x, y) < 1e-6)) && w.find('water', [-500, -500, 500, 500]).length === 1, 'the streets and the pond', `${ways.length} streets`);
}
/* A house set back from its street has a lot, and nothing of it stands in
 * the road or in somebody else's house. */
{
  const lots = w.blocksOf([-480, -480, 480, 480]);
  const all = w.mapped([-480, -480, 480, 480], 40).concat(lots.flatMap((b) => b.houses));
  const solid = lots.flatMap((b) => [...b.fences.map((f) => [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2]), ...b.poles.map((p) => [p.x, p.y]), ...b.lots.bins.map((p) => [p.x, p.y])]);
  const inHouse = solid.filter(([x, y]) => all.some((h) => x > h.box[0] && x < h.box[2] && y > h.box[1] && y < h.box[3] && inRing(h.p, x, y))).length;
  const ways = w.find('ways', [-480, -480, 480, 480]);
  const inRoad = solid.filter(([x, y]) => ways.some((v) => ribbon(v.line, v.w - 0.4).some((q) => inRing(q, x, y)))).length;
  const drives = lots.reduce((t, b) => t + b.lots.drives.length, 0);
  say(drives > 0 && solid.length > 10 && !inHouse && !inRoad, 'a house has its drive, and no fence, pole or bin is in the road or a house', `${drives} drives, ${solid.length} things, ${inHouse} in a house, ${inRoad} in the road`);
}
/* Nothing grows out of a street, and the start faces what it is told to. */
{
  const lone = town([40.6, 14.5]);
  const box = [-460, -460, -60, 460];
  const ways = lone.find('ways', box);
  const on = (x, y) => ways.some((v) => v.line.some((a, i) => {
    const b = v.line[i + 1];
    if (!b) {
      return false;
    }
    const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l2));
    return Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y) < v.w / 2;
  }));
  const grown = [...lone.woods(box, 10), ...lone.wild(box, 4.5, 'tuft', 0.6, 1)];
  const wrong = grown.filter(([x, y]) => on(x, y)).length;
  say(ways.length > 0 && grown.length > 100 && wrong === 0, 'nothing grows out of a street', `${grown.length} plants, ${wrong} on the road`);
  const { spawn } = lone;
  lone.begin(lone.where(spawn.x + 900, spawn.y));
  say(Math.abs(((lone.spawn.deg + 540) % 360) - 180) < 12, 'the start faces what it is told to', `${lone.spawn.deg.toFixed(0)} degrees`);
  /* and the quad itself does: the kit has its own idea of a heading, nought
   * north and a quarter west */
  const { placed } = seatDocument(normalize(documentOf('', { x: 0, z: 0, deg: lone.spawn.deg })).doc);
  const { yaw } = placed.spawn;
  const off = Math.hypot(-Math.sin(yaw) - Math.cos((lone.spawn.deg * Math.PI) / 180), Math.cos(yaw) - Math.sin((lone.spawn.deg * Math.PI) / 180));
  say(off < 0.01, 'and the quad on the pad looks that way too', `off by ${off.toFixed(3)}`);
}
/* Two squares side by side have one line of ground between them, and the
 * four that a larger one is cut into stand on the ground it stood on. */
{
  const n = LEAF / CELL;
  let step = 0;
  for (let i = -2; i < 2; i += 1) {
    for (let j = -2; j < 2; j += 1) {
      const [a, b, c] = [make(w, 0, i, j, 'low'), make(w, 0, i + 1, j, 'low'), make(w, 0, i, j + 1, 'low')].map((m) => m.nodes);
      for (let k = 0; k <= n; k += 1) {
        step = Math.max(step, Math.abs(a[k * (n + 1) + n] - b[k * (n + 1)]), Math.abs(a[n * (n + 1) + k] - c[k]));
      }
    }
  }
  say(step < 1e-6, 'squares meet without a step', `${step.toExponential(1)} m at most`);
}
/* The ground drawn is the ground landed on. The first tier of a square is
 * its ground, in metres from the square's corner: every corner of a triangle
 * that faces up lies on the ground a craft is held up by, or a hand over
 * or under it (paint, water), but for the skirt that hangs down the edge. */
{
  let [least, most, many] = [Infinity, -Infinity, 0];
  const m = make(w, 0, 0, 0, 'high');
  const { pos, normal } = m.tiers.g;
  for (let k = 0; k * 3 < pos.length; k += 1) {
    const edge = [pos[k * 3], -pos[k * 3 + 2]].some((v) => v < 0.01 || v > LEAF - 0.01);
    if (normal[k * 4 + 1] > 90 && !edge) {
      const d = pos[k * 3 + 1] - w.ground(pos[k * 3], -pos[k * 3 + 2]);
      [least, most, many] = [Math.min(least, d), Math.max(most, d), many + 1];
    }
  }
  say(many > 300 && least > -0.3 && most < 0.12, 'the ground drawn is the ground landed on', `${many} corners, ${least.toFixed(3)} to ${most.toFixed(3)} m off it`);
}
/* What throws no shadow is little of a house, and lies last in its tier. */
{
  const near = Object.entries(make(w, 0, 0, 0, 'high').tiers).filter(([k, t]) => k.startsWith('mm') && t.n);
  const [n, cast] = near.reduce(([x, y], [, t]) => [x + t.n, y + t.cast], [0, 0]);
  const tight = near.every(([, t]) => t.cast % 3 === 0 && t.cast > 0 && t.cast <= t.n);
  say(near.length > 0 && tight && cast < n && cast > n * 0.3, 'window frames throw no shadow and the rest does', `${cast / 3} of ${n / 3} triangles`);
  /* A paint nobody gave a drawing to is a flat toy's wall. These are flat on
   * purpose: glass, water, iron, signs, lines and what glows. */
  const flat = /^ew(Dark|Iron|Glass|Shine|Shade|Sign|Kerb|Line|Water|Shoal|Lava)/;
  const bare = Object.keys(MATERIALS).filter((m) => !flat.test(m) && [0, 0.5, 1].some((up) => !drawnOn(m, up)));
  say(bare.length === 0, 'every paint of the world has its drawing, on a wall, a slope and the flat', bare.join(' ') || 'all');
}
/* The same square, however the pilot came to it. */
{
  const other = town([40.6, 14.5], knoll, -1);
  make(other, 0, 2, 2, 'high');
  make(other, 1, -1, -1, 'high');
  const same = [[0, 0, 0], [0, -1, 0], [1, 0, 0], [2, -1, 0]].every((q) => {
    const [a, b] = [make(w, ...q, 'high'), make(other, ...q, 'high')];
    return Object.keys(a.tiers).every((k) => a.tiers[k].pos.length === b.tiers[k].pos.length && a.tiers[k].pos.every((v, i) => v === b.tiers[k].pos[i]))
      && a.solids.every((s, k) => s.length === b.solids[k].length && s.every((v, i) => v === b.solids[k][i]));
  });
  say(same, 'a square is the same from whichever way a pilot comes to it');
}
/* Trees and roofs that come after the start: a square made again with them is
 * the one it would have been, whatever was made of it before. */
{
  const at = [40.6, 14.5];
  const crowns = Float32Array.from({ length: 1200 }, (_, k) => (k % 3 === 2 ? 5 + (k % 11) : ((k * 7919) % 4096) / 4096));
  const above = { by: 'a check', roof: (ring, id) => ({ top: String(id).length % 2 ? 'ewTile' : 'ewSlate' }), green: new Float32Array(LUSH * LUSH).fill(1), leaves: null };
  const whole = { ...layers, crowns, above };
  const [there, came] = [town(at), town(at)];
  const [i, j] = came.tileAt(0, 0);
  there.again(i, j, whole);
  const squares = [[0, 0, 0], [0, -1, 0], [1, 0, 0]];
  const before = squares.map((q) => make(came, ...q, 'high'));
  const box = came.again(i, j, whole);
  const after = squares.map((q) => make(came, ...q, 'high'));
  const like = (p, q) => Object.keys(p.tiers).every((k) => p.tiers[k].n === q.tiers[k].n && p.tiers[k].pos.every((v, n) => v === q.tiers[k].pos[n]) && p.tiers[k].tint.every((v, n) => v === q.tiers[k].tint[n]));
  const told = squares.map((q) => make(there, ...q, 'high'));
  say(after.every((m, k) => like(m, told[k])) && !before.every((m, k) => like(m, after[k])) && box[0] < 0 && box[2] > 0, 'what comes late makes the square it would have made in time');
}
/* Nowhere at all is still a place to fly; and what is famous stands. */
{
  const sea = new World(0, -30);
  sea.tall = () => -4000;
  sea.face(0);
  sea.tilesOf([-700, -700, 700, 700]).forEach(([i, j]) => sea.give(i, j, {}));
  sea.begin();
  const m = make(sea, 0, 0, 0, 'low');
  say(missing(m) === 0 && Number.isFinite(sea.spawn.x), 'the middle of the sea is still a place to fly');
  const giza = new World(29.9792, 31.1342);
  giza.tall = () => 60;
  giza.face(0);
  giza.tilesOf([-700, -700, 700, 700]).forEach(([i, j]) => giza.give(i, j, {}));
  giza.begin();
  let top = 0;
  let boxes = 0;
  for (const i of [-1, 0]) {
    for (const j of [-1, 0]) {
      const p = make(giza, 0, i, j, 'low');
      boxes += boxesOf(p).length;
      for (let k = 1; k < p.tiers.mm0.pos.length; k += 3) {
        top = Math.max(top, p.tiers.mm0.pos[k]);
      }
    }
  }
  say(top > 100 && boxes > 50, 'the Great Pyramid stands where it is, and it is solid', `${top.toFixed(0)} m up, ${boxes} boxes`);
}
say(['', '?at=', '?at=1', '?at=a,b', '?at=91,0', '?at=0,999'].every((q) => askedFor(q) === null) && askedFor('?at=1.5,-2').lat === 1.5, 'only a place on Earth can be asked for');

/* THE SERVICE, on a bad day. */
{
  /* two services: what each does when it is asked, and who was asked */
  const sleep = (ms) => new Promise((f) => setTimeout(f, ms));
  const two = (...plans) => {
    const asked = [];
    const used = [];
    const s = new Services(plans.map((plan, k) => ({
      name: 'ab'[k],
      get: async (n, signal) => {
        asked.push('ab'[k]);
        const a = plan[Math.min(plan.length - 1, asked.filter((c) => c === 'ab'[k]).length - 1)];
        if (a === 'hang') {
          await new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('let go'))));
        }
        if (typeof a === 'number') {
          await sleep(a);
        } else if (a !== 'ok' && a !== null) {
          throw Object.assign(new Error(a), a === 'busy' ? { wait: 60000 } : {});
        }
        return a === null ? null : `${'ab'[k]}${n}`;
      },
    })), { hedge: 60, waits: [4, 4], onUse: (n) => used.push(n) });
    return { s, asked, used, get: (n) => s.get(n).catch(() => 'threw') };
  };
  let q = two(['ok'], ['ok']);
  say(await q.get(1) === 'a1' && q.asked.join('') === 'a', 'the first service alone is asked while it answers');
  q = two([null], ['ok']);
  say(await q.get(1) === null && q.asked.join('') === 'a', 'and where it has nothing there is nothing');
  q = two(['down', 'ok'], ['ok']);
  say(await q.get(1) === 'a1' && q.asked.join('') === 'aa', 'a line dropped once is asked again, and is not a service down');
  q = two(['down'], ['ok']);
  say(`${await q.get(1)},${await q.get(2)}` === 'b1,b2' && q.asked.join('') === 'aabb' && q.used.join('') === 'bb', 'one that is down is left for the other, and left alone after', q.asked);
  q = two(['busy'], ['ok']);
  say(`${await q.get(1)},${await q.get(2)}` === 'b1,b2' && q.asked.join('') === 'abb', 'one that is busy is not asked twice', q.asked);
  q = two(['hang'], ['ok']);
  let t0 = performance.now();
  const slow = await q.get(1);
  const took = performance.now() - t0;
  t0 = performance.now();
  await q.get(2);
  say(slow === 'b1' && took < 300 && performance.now() - t0 < 40 && q.asked.join('') === 'abb', 'one that hangs costs one wait, and not one a tile', { took, asked: q.asked });
  q = two([110], ['hang']);
  say(await q.get(1) === 'a1' && q.s.hedge > 60 && q.s.list[0].until === 0, 'a slow line is waited for, and not asked twice as much of so soon');
  q = two(['down'], ['down']);
  say(await q.get(1) === 'threw' && q.asked.length === 12, 'with both down it is tried three times and given up', q.asked.length);
  q = two(['busy'], ['busy']);
  say(await q.get(1) === 'threw' && q.asked.join('') === 'ab', 'and two that are busy are asked once each', q.asked);
  q = two(['down', 'down', 'down', 'down', 'ok'], ['down']);
  say(await q.get(1) === 'a1', 'the first to come back is used');
  /* the other scheme's words for the same street */
  const ring = [[[0, 0], [1, 0], [1, 1]]];
  const one = (type, tags) => [{ id: 1, type, tags, lines: ring }];
  const said = fromShortbread({
    buildings: [...one(3, { height: 12, min_height: 3 }), ...one(3, {}), ...one(3, { hide_3d: true })],
    streets: [...one(2, { kind: 'residential' }), ...one(2, { kind: 'motorway', link: true, bridge: true }), ...one(2, { kind: 'subway', rail: true, tunnel: true }), ...one(2, { kind: 'runway' }), ...one(2, { kind: 'steps' })],
    street_polygons: one(3, { kind: 'pedestrian' }),
    pier_lines: [...one(2, { kind: 'pier' }), ...one(2, { kind: 'groyne' })],
    ocean: one(3, {}), water_polygons: [...one(3, { kind: 'river' }), ...one(3, { kind: 'glacier' })], water_lines: one(2, { kind: 'stream' }),
    land: [...one(3, { kind: 'forest' }), ...one(3, { kind: 'residential' }), ...one(3, { kind: 'commercial' })],
    pois: [...one(1, { amenity: 'place_of_worship', religion: 'christian' }), ...one(1, { shop: 'supermarket' }), ...one(1, { leisure: 'park' })],
  });
  const words = Object.entries(said).map(([k, list]) => `${k} ${list.map((f) => Object.values(f.tags).join('/')).join(' ')}`).join(', ');
  say(words === 'building 12/3 5/0 5/0/true, transportation minor motorway/1/bridge transit/tunnel path/steps path/pedestrian pier, water ocean river, waterway stream, landcover ice wood/forest, landuse residential, aeroway runway, poi place_of_worship/christian shop/supermarket', "the second streets are said in the first's words", words);
  let down = true;
  const hills = new Relief(40, 14, 12, async () => {
    if (down) {
      throw new Error('down');
    }
    return { w: 512, h: new Float32Array(512 * 512).fill(700) };
  });
  const first = await hills.need([-50, -50, 50, 50]).then(() => 'came', () => 'threw');
  down = false;
  await hills.need([-50, -50, 50, 50]);
  say(first === 'threw' && hills.at(0, 0) === 700, 'heights that did not come are not taken for sea level, and are asked for again');
}

/* THE HOUSES TRACED FROM THE AIR. A little archive of the real kind, one
 * tile in it, asked for by its pieces; then a suburb with its streets on the
 * map and three houses, and the pictures' outlines for the rest. */
{
  const ints = (...v) => v.flatMap((n) => {
    const out = [];
    for (; n > 127; n = Math.floor(n / 128)) {
      out.push((n % 128) + 128);
    }
    return [...out, n];
  });
  const sheet = (list) => gzipSync(new Uint8Array(ints(list.length, ...list.map((q, k) => q.id - (k ? list[k - 1].id : 0)), ...list.map((q) => q.run), ...list.map((q) => q.size), ...list.map((q) => q.at + 1))));
  const [ti, tj] = [13467, 9726];
  const id = number(14, ti, tj);
  say([number(0, 0, 0), number(1, 0, 0), number(1, 0, 1), number(1, 1, 1), number(1, 1, 0), number(2, 0, 0)].join() === '0,1,2,3,4,5' && id > (4 ** 14 - 1) / 3 && id < (4 ** 15 - 1) / 3, 'tiles are numbered along the curve');
  const d = { id: [3, 9, 20] };
  say([2, 3, 8, 9, 25].map((v) => entry(d, v)).join() === '-1,0,0,1,2', 'and found by their number');

  const plot = (x, y, w, h, tags) => ({ type: 3, tags, lines: [box(x, y, w, h)] });
  const seen = [];
  for (let x = -380; x < 380; x += 20) {
    seen.push(plot(x, 122, 12, 10, { id: `n${x}`, height: 5 }), plot(x, 88, 12, 10, { id: `s${x}` }));
  }
  /* one on the road, one over a house that is drawn and tells its height,
   * one under the ground, and a kennel */
  seen.push(plot(-100, 105, 12, 10, { id: 'road' }), plot(200.5, 150.5, 12, 10, { id: 'twice', height: 9 }), plot(300, 200, 12, 10, { id: 'cellar', is_underground: true }), plot(320, 200, 3, 3, { id: 'kennel' }));
  const tile = gzipSync(new Uint8Array(layer('building', seen)));
  const leaf = sheet([{ id: id - 4, run: 2, size: 5, at: 0 }, { id, run: 1, size: tile.length, at: 5 }]);
  const root = sheet([{ id: id - 9, run: 0, size: leaf.length, at: 0 }]);
  const file = new Uint8Array(20000);
  const view = new DataView(file.buffer);
  [[8, 127], [16, root.length], [40, 17000], [56, 18000]].forEach(([o, v]) => view.setBigUint64(o, BigInt(v), true));
  file.set(root, 127);
  file.set(leaf, 17000);
  file.set(tile, 18005);
  say(directory(new Uint8Array(ints(2, 5, 3, 1, 1, 10, 20, 1, 0))).at.join() === '0,10', 'a piece that says nought follows the one before it');

  const real = globalThis.fetch;
  let bytesAsked = 0;
  let whole = false;
  globalThis.fetch = async (url, o = {}) => {
    if (url.endsWith('catalog.json')) {
      return new Response(JSON.stringify({ links: [{ rel: 'child', href: 'https://x/2026-01-01.0/catalog.json' }, { rel: 'child', href: 'https://x/2026-02-01.0/catalog.json' }] }));
    }
    if (whole) {
      return new Response(file, { status: 200 });
    }
    if (url.includes('2026-02')) {
      return new Response('', { status: 404 });
    }
    const [a, b] = o.headers.range.slice(6).split('-').map(Number);
    bytesAsked += b + 1 - a;
    return new Response(file.slice(a, b + 1), { status: 206 });
  };
  whole = true;
  const never = await traced(ti, tj);
  whole = false;
  const got = await traced(ti, tj);
  const [gone, other] = [await traced(ti + 40, tj), (await opened()).url.includes('2026-01')];
  globalThis.fetch = real;
  say(never === null && other, 'a service that sends the lot is let go of, and a release not out yet falls to the last');
  say(got.length === seen.length && gone.length === 0 && bytesAsked < 17000 + tile.length, 'a tile of houses is read by its own piece of the file', `${got.length} outlines`);

  const drawn = [plot(200, 150, 12, 10, { render_height: 5 }), plot(-380, 60, 12, 10, { render_height: 5 }), plot(0, 160, 12, 10, { render_height: 7 })];
  const roads = [street('minor', [-400, 110], [400, 110])];
  const lived = [{ type: 3, tags: { class: 'residential' }, lines: [box(-420, 40, 840, 160)] }];
  const read = (list) => readTile(new Uint8Array([...layer('building', drawn), ...layer('transportation', roads), ...layer('landuse', lived), ...layer('traced', list)]), ['building', 'transportation', 'landuse', 'traced']);
  const suburb = (list) => {
    const n = 2 ** 14;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (tj + 0.5)) / n))) * 180) / Math.PI;
    const s = new World(lat, ((ti + 0.5) / n) * 360 - 180);
    const L = read(list);
    if (!list.length) {
      delete L.traced;
    }
    const wants = s.bare(ti, tj, L);
    s.tilesOf([-900, -900, 900, 900]).forEach(([i, j]) => s.give(i, j, i === ti && j === tj ? L : { traced: [] }));
    return { s, wants, all: s.buildings([-700, -700, 700, 700]) };
  };
  const [before, after] = [suburb([]), suburb(seen)];
  const kind = (q, c) => q.all.filter((b) => String(b.id)[0] === c).length;
  say(before.wants && kind(before, 'g') > 20, 'a street with nothing on it asks, and has made up houses without an answer', `${kind(before, 'g')} made up`);
  const has = (n) => after.all.some((b) => b.id === `t${n}`);
  say(kind(after, 'g') === 0 && kind(after, 't') === 76 && !has('road') && !has('twice') && !has('cellar') && !has('kennel'), 'with an answer it has those and no made up one, none on the road or on another', `${kind(after, 't')} traced, ${kind(after, 'g')} made up`);
  say(after.all.some((b) => b.id[0] === 'o' && Math.abs(b.h - 7.6) < 0.01), 'and a drawn house learns its height from them');
  drawn.push(...seen.slice(0, 76));
  say(before.s.bare(ti, tj, {}) === false && before.s.bare(ti, tj, { landcover: [{}] }), 'a village with no street on the map asks as well, and the open sea does not');
  say(!suburb([]).wants, 'a street with its houses drawn asks for nothing');
}

/* A CAR PARK: two lanes of it, a street at the end and a shop beside it. */
{
  const n = 2 ** 14;
  const [X, Y] = [3860.5, 6766.5];
  const w = new World((Math.atan(Math.sinh(Math.PI * (1 - (2 * Y) / n))) * 180) / Math.PI, (X / n) * 360 - 180);
  const lane = (y) => ({ type: 2, tags: { class: 'service', service: 'parking_aisle' }, lines: [[[2060, y], [2150, y]]] });
  const shop = { type: 3, tags: { render_height: 6 }, lines: [[[2060, 2088], [2150, 2088], [2150, 2110], [2060, 2110]]] };
  const L = { building: [shop], transportation: [lane(2060), lane(2082), { type: 2, tags: { class: 'minor' }, lines: [[[2150, 2000], [2150, 2140]]] }] };
  for (const f of [...L.building, ...L.transportation]) {
    f.lines = f.lines.map((l) => l.map((p) => p.map((v) => v / 4096)));
  }
  w.tilesOf([-300, -300, 300, 300]).forEach(([i, j]) => w.give(i, j, i === Math.floor(X) && j === Math.floor(Y) ? L : {}));
  const all = w.bays([-300, -300, 300, 300]);
  const halves = [...w.bays([-300, -300, 21, 300]), ...w.bays([21, -300, 300, 300])];
  const b = w.buildings([-300, -300, 300, 300])[0].box;
  const bad = all.filter(({ p }) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]).length;
  const cars = w.kerbs([-300, -300, 300, 300]).cars.length;
  say(all.length > 30 && !bad && halves.length === all.length && cars > all.length * 0.15 && cars < all.length * 0.5, 'a car park has its bays, none in the shop, and each in one square alone', `${all.length} bays, ${cars} cars`);
}

/* WHAT A BUILDING IS FOR: a church, a shop, a school with a cafe in it, a
 * petrol station drawn as a roof, one that is only a point, and a letter box. */
{
  const n = 2 ** 14;
  const [X, Y] = [3860.5, 6766.5];
  const w = new World((Math.atan(Math.sinh(Math.PI * (1 - (2 * Y) / n))) * 180) / Math.PI, (X / n) * 360 - 180);
  const box = (x, y, a, b, h = 14) => ({ type: 3, tags: { render_height: h }, lines: [[[x, y], [x + a, y], [x + a, y + b], [x, y + b]]] });
  const at = (x, y, c, s) => ({ type: 1, tags: { class: c, subclass: s, name: 'Nobody & Sons' }, lines: [[[x, y]]] });
  const L = {
    building: [box(2060, 2060, 60, 26), box(2140, 2060, 20, 20), box(2060, 2110, 50, 30), box(2140, 2110, 30, 16), box(2200, 2060, 16, 16), /* and a low one built against the church, the shop and the school */ box(2120, 2060, 20, 26, 4), box(2110, 2110, 20, 30, 4)],
    transportation: [{ type: 2, tags: { class: 'minor' }, lines: [[[2000, 2098], [2300, 2098]]] }],
    poi: [at(2080, 2070, 'place_of_worship', 'christian'), at(2150, 2070, 'clothing_store', 'clothes'), at(2080, 2120, 'cafe', 'cafe'), at(2085, 2125, 'school', 'school'), at(2150, 2116, 'fuel', 'fuel'), at(2260, 2130, 'fuel', 'fuel'), at(2208, 2066, 'post', 'post_box')],
  };
  for (const f of [...L.building, ...L.transportation, ...L.poi]) {
    f.lines = f.lines.map((l) => l.map((p) => p.map((v) => v / 4096)));
  }
  w.tilesOf([-300, -300, 300, 300]).forEach(([i, j]) => w.give(i, j, i === Math.floor(X) && j === Math.floor(Y) ? L : {}));
  const all = w.buildings([-300, -300, 300, 300]).filter((b) => b.id[0] === 'o');
  const uses = all.map((b) => b.use || '-').sort().join(' ');
  say(uses === '- - - church school shop', 'a building is what the map says is in it, and a letter box makes no shop', uses);
  const pumps = w.forecourts([-300, -300, 300, 300]);
  const halves = [...w.forecourts([-300, -300, 20, 300]), ...w.forecourts([20, -300, 300, 300])];
  say(pumps.length === 2 && halves.length === 2 && all.length === 6, 'a petrol station is its roof on posts, mapped or only a point, and in one square alone', `${pumps.length}`);
  w.begin();
  const drawn = [0, 1, 2].map((level) => make(w, level, 0, 0, 'low'));
  const every = ['shop', 'food', 'store', 'school', 'temple', 'mandir', 'mosque', 'church'].every((use) => {
    all.filter((b) => b.use).forEach((b) => Object.assign(b, { use, area: use === 'store' ? 900 : b.area }));
    return [[-1, -1], [0, -1], [-1, 0], [0, 0]].every(([i, j]) => make(w, 2, i, j, 'low'));
  });
  say(drawn.every(Boolean) && every, 'every use is drawn, with a neighbour against its wall and without');
  /* the wall over a lower neighbour is the plain one: it once came out as no
   * colour at all, and stopped every square of Istanbul after it */
  const book = bookFor({ at: w.at });
  say(['shop', 'store', 'school', 'temple', 'mandir', 'mosque', 'church'].every((use) => typeof plain(book({ ...all[0], use }, 900), true).wall === 'string'), 'and its wall over a lower neighbour has a colour');
  Object.assign(all[0], { use: 'church' });
  const church = all.find((b) => b.use === 'church');
  const boxes = [];
  const S = { chunk: '', quad() {}, tri() {}, beam() {} };
  const M = new Mason(S, { hidden: (...v) => boxes.push(v), P: { cap() {} } }, () => true, 0);
  crown(M, bookFor({ at: w.at })(church, church.area), lieOf(church.p, church.area), 0);
  const top = Math.max(...boxes.map((b) => b[4]));
  say(boxes.length === 5 && top > 14, 'a church has a tower above its roof, solid, and four steps of spire that narrow', `${boxes.length} boxes, ${top.toFixed(1)} m`);
  const from = boxes.length;
  const f = { c: [0, 0], u: [1, 0], a: 8, b: 4, name: 'one' };
  forecourt(M, f, 0);
  const low = boxes.slice(from).filter((b) => b[1] < 4.6);
  const across = (x) => low.some((b) => b[0] < x + 0.4 && b[3] > x - 0.4);
  say(low.length >= 4 && across(-4) && across(4) && !across(0), 'and under a petrol station are its pumps, with a way through between them', `${low.length} boxes`);
}

/* THE TREES THAT ARE THERE: a picture of heights read by its pieces, the
 * crowns in it, and what is planted from them. */
{
  const m = 2;
  const high = new Uint8Array(64 * 64);
  const dome = (x, y, h, r) => {
    for (let b = -r; b <= r; b += 1) {
      for (let a = -r; a <= r; a += 1) {
        high[(y + b) * 64 + x + a] = Math.max(high[(y + b) * 64 + x + a], h - Math.round(Math.hypot(a, b)) * 2);
      }
    }
  };
  dome(10, 10, 12, 3);
  dome(40, 30, 20, 4);
  dome(43, 30, 9, 1);
  high[50 * 64 + 50] = 2;
  const c = crownsOf(high, 64, m);
  say(c.length === 6 && c[2] === 12 && c[5] === 20 && Math.abs(c[0] * 64 - 10.5) < 1e-4, 'a crown is one tree at its own height, and a hedge is none', [...c].filter((_, k) => k % 3 === 2).join(' '));

  /* one picture, its second directory the half size one, one piece in it */
  const piece = new Uint8Array(512 * 512);
  for (let k = 0; k < 9; k += 1) {
    piece[(100 + Math.floor(k / 3)) * 512 + 200 + (k % 3)] = k === 4 ? 15 : 11;
  }
  const zip = deflateSync(piece);
  const file = new Uint8Array(20000 + zip.length);
  file.set(zip, 20000);
  const v = new DataView(file.buffer);
  v.setUint16(0, 0x4949, true);
  v.setUint16(2, 42, true);
  v.setUint32(4, 8, true);
  const book = (o, tags, next) => {
    v.setUint16(o, tags.length, true);
    tags.forEach(([id, type, value], k) => {
      v.setUint16(o + 2 + k * 12, id, true);
      v.setUint16(o + 4 + k * 12, type, true);
      v.setUint32(o + 6 + k * 12, 1, true);
      (type === 3 ? v.setUint16 : v.setUint32).call(v, o + 10 + k * 12, value, true);
    });
    v.setUint32(o + 2 + tags.length * 12, next, true);
  };
  book(8, [[256, 3, SIDE * 32], [258, 3, 8], [259, 3, 8], [322, 3, 512]], 200);
  book(200, [[256, 3, SIDE * 16], [258, 3, 8], [259, 3, 8], [322, 3, 512], [324, 4, 1000], [325, 4, 6000]], 0);
  v.setUint32(1000 + 4 * 33, 20000, true);
  v.setUint32(6000 + 4 * 33, zip.length, true);
  say(layoutOf(file.buffer).at === 1000 && layoutOf(new ArrayBuffer(64)) === null, 'the half size picture is found in the file, and in rubbish nothing is');
  const was = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url, { headers }) => {
    asked.push(url);
    if (!url.endsWith('/0000000000.tif')) {
      return new Response('', { status: 404 });
    }
    const [from, to] = headers.range.slice(6).split('-').map(Number);
    return new Response(file.slice(from, to + 1), { status: 206 });
  };
  const got = await canopy(0, 0);
  const none = await canopy(5000, 5000);
  const again = asked.length;
  await canopy(5001, 5001);
  globalThis.fetch = was;
  say(got.length === 3 && got[2] === 15 && Math.abs(got[0] * SIDE - 713.5) < 0.01 && Math.abs(got[1] * SIDE - 613.5) < 0.01, 'a tile has its trees from the piece they are in', [...got].join(' '));
  say(none === null && asked.length === again, 'where there is no picture there is no answer, and it is asked for once');

  /* a street with a house on it, and trees over the road, the roof and a lawn */
  const n = 2 ** 14;
  const [X, Y] = [3860.5, 6766.5];
  const w = new World((Math.atan(Math.sinh(Math.PI * (1 - (2 * Y) / n))) * 180) / Math.PI, (X / n) * 360 - 180);
  const f = (l) => l.map((p) => p.map((q) => q / 4096));
  const L = {
    building: [{ type: 3, tags: { render_height: 6 }, lines: [f([[2060, 2070], [2100, 2070], [2100, 2100], [2060, 2100]])] }],
    transportation: [{ type: 2, tags: { class: 'minor' }, lines: [f([[1900, 2048], [2300, 2048]])] }],
    crowns: Float32Array.from([2150, 2053, 9, 2180, 2048, 8, 2080, 2085, 12, 2150, 2120, 17, 2151, 2121, 6].map((q, k) => (k % 3 === 2 ? q : q / 4096))),
  };
  w.tilesOf([-300, -300, 300, 300]).forEach(([i, j]) => w.give(i, j, i === Math.floor(X) && j === Math.floor(Y) ? L : { crowns: new Float32Array(0) }));
  w.begin();
  const all = w.planted([-200, -200, 200, 200], 10);
  const road = w.find('ways', [-300, -300, 300, 300])[0];
  const off = Math.min(...all.map(([, y]) => Math.abs(y - road.line[0][1])));
  say(all.length === 2 && all.some((t) => t[3] === 17) && off > road.w / 2, 'a tree over the edge of a road is moved to the kerb, one in the middle or on a roof is not planted, and of two at once the tall one stands', `${all.length} trees, ${off.toFixed(1)} m off`);
  w.tiles.values().next().value.crowns = null;
  say(w.planted([-3000, -3000, 3000, 3000], 10) === null, 'and where a tile has no answer the trees are dealt as they were');
}

/* WHAT STANDS ON A BIG FLAT ROOF is on it, clear of the edge and of the
 * courtyard, and can be flown into. */
{
  const spun = (q) => q.map(([x, y]) => [x * 0.94 - y * 0.34, x * 0.34 + y * 0.94]);
  const store = { id: 'store.1', area: 80 * 50 - 400, p: spun([[-40, -25], [40, -25], [40, 25], [-40, 25]]), holes: [spun([[-10, -10], [10, -10], [10, 10], [-10, 10]])] };
  const on = [];
  const hit = [];
  const S = { quad: (m, ...v) => on.push(...v), tri: (m, ...v) => on.push(...v) };
  topside(S, { hidden: (...b) => hit.push(b) }, store, {}, lieOf(store.p, store.area), 9);
  const good = ([x, y, z]) => y >= 9 && y < 11.5 && within(store.p, x, -z) && !within(store.holes[0], x, -z);
  const dry = on.filter(([, y]) => y > 9.4).every(([x, , z]) => hit.some(([x0, , z0, x1, , z1]) => x > x0 - 0.7 && x < x1 + 0.7 && z > z0 - 0.7 && z < z1 + 0.7));
  say(on.length > 100 && on.every(good) && dry && hit.length > 5, 'what stands on a big roof is on it, clear of its courtyard, and solid', `${hit.length} solids`);
  const n = on.length;
  topside(S, null, { ...store, id: 'house', area: 200 }, {}, lieOf(store.p, 200), 9);
  say(on.length === n, 'and a house has none');
}

/* A YARD BY A STRAIGHT QUAY has its cranes and its containers, off the road
 * and out of the water; the same shore with sand on it has neither. */
{
  const field = (kind, x0, y0, x1, y1) => ({ kind, rings: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], box: [x0, y0, x1, y1] });
  const harbour = (green) => ({
    find: (k) => ({ works: [field('work', 0, -300, 500, 0)], shores: [{ line: [[0, 0], [250, 2], [500, 0]] }], green, ways: [{ line: [[0, -150], [500, -150]], w: 8 }] }[k] || []),
    wet: (x, y) => y > 0 && y < 200,
    open: () => ({ green, wet: (x, y) => y > 0, taken: (x, y, more) => Math.abs(y + 150) < 6 + more }),
    buildings: () => [], ground: () => 3, off: () => true,
  });
  const build = (green) => {
    const boxes = [];
    const beams = [];
    docks({ level: 0, prism: (m, q, h0, h1) => boxes.push([q, h0, h1]), beam: (m, a, b) => beams.push(a, b) }, harbour(green), [0, -300, 500, 100]);
    return { boxes: boxes.filter(([q, h]) => h < 20 && q[0][1] < 0), beams };
  };
  const { boxes, beams } = build([]);
  say(quays(harbour([]), [0, -300, 500, 100]).length === 1 && beams.length >= 80 && beams.some(([, y]) => y > 30), 'a straight quay with a yard has cranes, out over the water', `${beams.length / 2} beams`);
  say(boxes.length > 60 && boxes.every(([q]) => q.every(([x, y]) => y < -20 && Math.abs(y + 150) > 6)), 'and containers, off the quay and the road', `${boxes.length} containers`);
  const quay = (l) => ({ l, at: (x, d) => [x, -d] });
  const at = Array.from({ length: 30 }, (_, k) => berths({ wet: (x, y) => y > 0 && y < 200 }, { ...quay(900), at: (x, d) => [x + k * 1000, -d] })).flat();
  say(at.length > 40 && at.every((b) => b.m[1] - b.long * 0.0725 > 2) && !berths({ wet: (x, y) => y > 0 && y < 50 }, quay(900)).length, 'ships lie off the quay and not through it, and none in a ditch', `${at.length} ships`);
  say(build([field('sand', 0, -40, 500, 0)]).beams.length === 0, 'and a beach has no crane');
}

/* A MARINA'S BOATS lie in the water off its jetties, clear of each other
 * across the way; a lone jetty is left nearly bare. */
{
  const deck = (x0, y0, x1, y1) => ({ ring: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], box: [x0, y0, x1, y1] });
  const five = [0, 34, 68, 102, 136].map((y) => deck(0, y, 100, y + 3));
  const pool = (list) => ({ find: () => list, wet: (x, y) => y > -30 && y < 170 && x > -50 && x < 150 });
  const all = [-50, 50].flatMap((x) => [-30, 70].flatMap((y) => moored(pool(five), [x, y, x + 100, y + 100])));
  const tips = all.map((b) => [b.p[0] + b.u[0] * b.long, b.p[1] + b.u[1] * b.long]);
  const dry = tips.filter(([x, y]) => !pool(five).wet(x, y) || five.some((d) => inRing(d.ring, x, y)));
  const near = tips.filter((t, i) => tips.some((o, j) => j > i && all[i].u[1] * all[j].u[1] < 0 && Math.hypot(t[0] - o[0], t[1] - o[1]) < 2));
  say(all.length > 60 && !dry.length && !near.length && new Set(all.map((b) => b.name)).size === all.length, 'a marina has its boats, afloat, once each, with a way between the rows', `${all.length} boats`);
  say(moored(pool(five.slice(0, 1)), [-50, -30, 150, 170]).length < 8, 'and a jetty for walking on has hardly any');
}

/* A TANKER lies at a long jetty out from a yard, one to a jetty, off it. */
{
  const ring = [[0, 0], [300, 0], [300, 8], [0, 8]];
  const sea = (list, yard) => ({ find: (kind) => (kind === 'jetties' ? list : yard), wet: () => true });
  const pier = { ring, box: [0, 0, 300, 8] };
  const halves = (w) => [-900, 0].flatMap((y) => tankers(w, [-900, y, 900, y + 900]));
  const lone = halves(sea([pier, { ...pier }], [1]));
  say(lone.length >= 1 && new Set(lone.map((t) => t.name)).size === 1 && lone.every((t) => t.m[1] < 0 || t.m[1] > 8), 'a long jetty by a yard has one tanker, beside it', `${Math.round(lone[0]?.long)} m`);
  const rows = [0, 40, 80, 120, 160].map((y) => ({ ring: ring.map(([a, b]) => [a, b + y]), box: [0, y, 300, y + 8] }));
  say(!halves(sea([pier], [])).length && halves(sea(rows, [1])).every((t) => t.m[1] < 0 || t.m[1] > 168), 'and there is none without a yard, or among the rows of a marina');
}

/* A TOWN'S BEACH has its umbrellas, on the sand; a lonely or cold one none. */
{
  const shore = (built, lat) => ({
    find: (kind) => (kind === 'shores' ? [{ line: [[0, 0], [400, 0]] }] : [{ kind: 'sand', box: [0, -60, 400, 0], rings: [[[0, -60], [400, -60], [400, 0], [0, 0]]] }]),
    built: () => built, wet: (x, y) => y > 0, where: () => [lat, 115.75],
  });
  const at = (w) => [-100, 200].flatMap((x) => pitches(w, [x, -100, x + 300, 100]));
  const busy = at(shore(0.2, -32));
  say(busy.length > 20 && busy.every(({ p, u }) => p[1] < -5 && p[1] > -40 && u[1] > 0.99) && new Set(busy.map((b) => b.name)).size === busy.length, 'a town has its umbrellas on the sand, facing the sea, once each', `${busy.length} pitches`);
  say(!at(shore(0, -32)).length && !at(shore(0.2, 70)).length, 'and there are none on a lonely beach or a frozen one');
}

/* ROOFS OFF A PICTURE: a red one, a grey one, a white one, one under a tree,
 * on a lawn beside a wood, with a haze over it all. */
{
  const side = 256;
  const rgb = new Uint8ClampedArray(side * side * 4);
  const boxes = [[20, 20, [190, 110, 85]], [60, 20, [95, 98, 105]], [100, 20, [235, 235, 232]], [140, 20, [50, 70, 40]]];
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      const b = boxes.find(([u, v]) => x >= u && x < u + 20 && y >= v && y < v + 12);
      const c = b ? b[2] : y > 200 ? [38, 58, 30] : x > 200 ? [70, 72, 76] : (x + y) % 9 ? [120, 150, 85] : [30, 30, 30];
      rgb.set([...c.map((v, k) => v * 0.8 + [18, 24, 34][k]), 255], (y * side + x) * 4);
    }
  }
  const pic = { rgb, side };
  const lit = light(pic);
  const ring = ([u, v]) => [[u, v], [u + 20, v], [u + 20, v + 12], [u, v + 12]].map((p) => p.map((q) => q / side));
  const got = boxes.map((b) => roofOf(pic, lit, ring(b)).top);
  say(['ewTile', 'ewRedRoof'].includes(got[0]) && ['ewSlate', 'ewIronRoof'].includes(got[1]) && got[2] === 'ewWhite' && got[3] === '', 'a roof is the colour it is in the picture, through the haze, and nobody knows one under a tree', got.join());
  const g = greens(pic, lit);
  say(g[10 * LUSH + 5] > 0.6 && g[10 * LUSH + LUSH - 2] < 0.05, 'a lawn is green ground and a car park is not');
  const l = leaves(pic, lit);
  say(l.length > 60 && Array.from({ length: l.length / 2 }, (_, k) => l[k * 2 + 1] * side).every((y) => y > 195 || (y > 15 && y < 36)), 'and trees are where it is dark and green', `${l.length / 2} spots`);
  say(light({ rgb: new Uint8ClampedArray(64 * 64 * 4).fill(255), side: 64 }) === null, 'a sheet with nothing on it is not a picture');
  const mix = (c) => Array.from({ length: 400 }, (_, k) => likely(c, `m${k}`)).filter((p) => ['ewTile', 'ewRedRoof', 'ewBrown'].includes(p)).length;
  say(mix([50, 9, 20]) > mix([50, -4, 8]) + 60 && likely([50, 9, 20], 'q') === likely([50, 9, 20], 'q'), 'from space a red district has more red roofs, the same ones every time');
  const dressed = (b) => bookFor({ at: [-31.95, 115.86] })({ id: 'h1', h: 0, home: true, tint: '', p: ring(boxes[0]), ...b }, 160);
  say(dressed({ top: 'ewTile' }).cover === 'ewTile' && dressed({ shape: 'flat' }).roof === 'flat' && dressed({ shape: 'gabled', top: 'ewSlate' }).gabled === true, 'a house wears the roof it is said to have');
}

/* ROOFS: flat or on a slope by their colour and their neighbours, and a ridge
 * to every wing of a house that is no plain box. */
{
  const turned = (p, deg) => {
    const [c, t] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    return p.map(([x, y]) => [x * c - y * t, x * t + y * c]);
  };
  const house = (p) => {
    const box = [0, 1].map((k) => Math.min(...p.map((q) => q[k]))).concat([0, 1].map((k) => Math.max(...p.map((q) => q[k]))));
    const area = Math.abs(p.reduce((t, q, i) => t + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;
    return { id: 'w1', p, area, box, holes: [], h: 6, low: 0, tint: '', top: '' };
  };
  const [plain, ell, tee, disc] = [
    [[0, 0], [14, 0], [14, 9], [0, 9]],
    [[0, 0], [16, 0], [16, 8], [7, 8], [7, 17], [0, 17]],
    [[0, 0], [20, 0], [20, 8], [13, 8], [13, 15], [7, 15], [7, 8], [0, 8]],
    Array.from({ length: 24 }, (_, k) => [Math.cos(k / 3.82) * 9, Math.sin(k / 3.82) * 9]),
  ].map((p) => house(turned(p, 27)));
  const under = (b, W) => {
    let [all, dry] = [0, 0];
    for (let x = b.box[0]; x < b.box[2]; x += 0.5) {
      for (let y = b.box[1]; y < b.box[3]; y += 0.5) {
        if (inRing(b.p, x, y)) {
          all += 1;
          dry += W.some((w) => Math.abs((x - w.c[0]) * w.u[0] + (y - w.c[1]) * w.u[1]) < w.a + 0.1 && Math.abs((y - w.c[1]) * w.u[0] - (x - w.c[0]) * w.u[1]) < w.b + 0.1) ? 1 : 0;
        }
      }
    }
    return dry / all;
  };
  for (const gabled of [true, false]) {
    const got = [plain, ell, tee].map((b) => wings(b, gabled));
    say(got.map((W) => W?.length).join() === '1,2,2' && [plain, ell, tee].every((b, k) => under(b, got[k]) > 0.995) && got[1][1].joined && !got[1][0].joined, `an L and a T have two ridges and a box has one, with no corner left in the rain, ${gabled ? 'gabled' : 'hipped'}`, got.map((W) => W?.length).join());
  }
  say(wings(disc, true) === null, 'and a round house has none');
  const at = (lat, lon) => bookFor({ at: [lat, lon] });
  const [graz, portland, perth] = [at(47.07, 15.44), at(45.52, -122.65), at(-31.95, 115.86)];
  const [red, pale] = [[45, 22, 20], [62, -1, 3]];
  say(steep(red, 180) > 1 && steep(pale, 900) < 0, 'a red roof is on a slope and a wide pale one is flat');
  const row = (book, o) => Array.from({ length: 60 }, (_, k) => book({ ...plain, id: `r${k}`, ...o }, o.area ?? plain.area)).filter((R) => R.roof === 'flat').length;
  say(row(graz, { seen: red }) === 0 && row(graz, { seen: pale, area: 900 }) === 60 && row(graz, {}) === 0, 'in Europe a roof goes by its colour from above, and is sloped where nobody can see');
  say(row(graz, { seen: [50, 5, 8], area: 160 }) === 0 && row(graz, { seen: [50, 5, 8], area: 160, near: -1 }) === 60 && row(perth, { near: -1 }) === 60 && row(graz, { seen: pale, near: 1 }) === 0, 'and by what is noted of its neighbours');
  say(row(portland, { h: 9 }) === 0, 'a house nine metres high in America has a loft and no shop');
  const T = { buildings: [0, 1, 2, 3].map((k) => ({ ...house(plain.p.map(([x, y]) => [x + k * (k === 3 ? 200 : 16), y])), id: `n${k}`, ...(k === 1 ? { shape: 'gabled' } : {}) })) };
  World.prototype.alike(T);
  say(T.buildings[0].near > 0.4 && T.buildings[2].gables > 0.3 && T.buildings[3].near === undefined && T.buildings[1].near === undefined, 'a roof speaks for the next two and not for the next street');
}

/* AN OLD QUARTER whose houses touch, so that no machine could tell them apart
 * from the air: filled along its lanes, and only where the lanes are close. */
{
  const lanes = [0, 45, 90].map((y) => ({ w: 6.5, cls: 'minor', line: [[-60, y], [60, y]] }));
  const old = { id: 'm', p: [[-10, 5.5], [8, 5.5], [8, 18], [-10, 18]] };
  const fill = (close, o) => settle({ region: 'desert', seed: 'w', ways: lanes, paths: [], rails: [], buildings: [old], water: [], green: [], lived: [[[-80, -80], [80, -80], [80, 160], [-80, 160]]], works: [], most: Infinity, ribbon, inside: (p) => Math.abs(p[0]) < 60 && p[1] > -40 && p[1] < 130, close: close ? [-60, -40, 60, 130] : null, ...o }).houses;
  const size = (l) => l.reduce((t, { p }) => t + Math.abs(p.reduce((u, a, i) => u + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2, 0);
  const [tight, loose] = [fill(true), fill(false)];
  const mid = ({ p }) => [0, 1].map((k) => p.reduce((t, q) => t + q[k], 0) / p.length);
  const clear = tight.every((h) => !lanes.some((w) => h.p.some((q) => Math.abs(q[1] - w.line[0][1]) < w.w / 2)) && !inRing(old.p, ...mid(h)) && tight.every((o) => o === h || !inRing(o.p, ...mid(h))));
  say(size(tight) > size(loose) * 1.5 && clear, 'an old quarter is filled wall to wall, off its lanes and round what is there', `${size(tight).toFixed(0)} against ${size(loose).toFixed(0)} square metres`);
  const footpaths = fill(true, { ways: [], paths: lanes.map((w) => ({ ...w, w: 2, cls: 'path' })), lived: [] });
  say(footpaths.length > 15, 'and a medina along its footpaths');
  const close = (at, street, paths, built, lived) => World.prototype.close.call({ where: () => at, street: (b, alleys, all) => ((all ? street + paths : street) * (b[2] - b[0]) * (b[3] - b[1])) }, [0, 0, 100, 100], [{ box: [10, 10, 20, 20], area: built * 1e4 }], lived);
  const [cairo, paris] = [[30.05, 31.26], [48.86, 2.34]];
  say(close(cairo, 0.03, 0, 0.1, true) && !close(cairo, 0.03, 0, 0.4, true) && !close(cairo, 0.01, 0, 0.1, true) && !close(paris, 0.03, 0, 0.1, true) && close(cairo, 0, 0.03, 0.1, false) && !close(cairo, 0, 0.03, 0.01, false), 'which is where lanes are close and houses few, and not a suburb, a park or a city whose houses are all drawn');
  const highs = Array.from({ length: 40 }, (_, k) => reach({ id: `c${k}`, area: 120 }, cairo));
  say(Math.min(...highs) > 9 && Math.max(...highs) < 21 && reach({ id: 'a', area: 120 }, paris) === 0 && reach({ id: 'a', area: 20 }, cairo) === 0, 'a house nobody has measured in Cairo has three to six floors');
}

/* FARMLAND off its picture: which field is which, where its edges are, and
 * no lake on it. */
{
  const n = ACRE * ACRE;
  /* four fields, a hedge's width of noise on them, and a pond in one */
  const colour = (x, y) => (y < 72 ? (x < 72 ? [30, -14, 16] : [46, -14, 18]) : x < 72 ? [36, 12, 18] : [62, 12, 26]);
  const paint = (of) => Float32Array.from({ length: n * 3 }, (_, o) => {
    const k = Math.floor(o / 3);
    return of(k % ACRE, Math.floor(k / ACRE))[o % 3] + ((k * 7919) % 5) - 2;
  });
  const out = new Uint8Array(n);
  fill(out, [[[20, 20], [40, 20], [40, 40], [20, 40]]]);
  say(out.reduce((t, v) => t + v, 0) === 400 && out[30 * ACRE + 30] === 1 && !out[30 * ACRE + 40], 'a pond takes the squares it lies on and no more');
  const crops = cropsOf(paint(colour), out);
  const at = (x, y) => CROPS[crops[y * ACRE + x]];
  const got = [at(60, 60), at(110, 30), at(30, 110), at(110, 110), at(30, 30)];
  say(got[0] !== got[1] && /Crop/.test(got[0]) && /Crop/.test(got[1]) && got[2] === 'ewSoil' && /Wheat|Stubble/.test(got[3]) && got[4] === '', 'four fields of four colours are four crops, and a pond is none', got.join(', '));
  const fields = fieldsOf(crops);
  const area = (r) => r.reduce((t, a, i) => t + a[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * a[1], 0) / 2;
  const sum = fields.reduce((t, f) => t + f.rings.reduce((u, r) => u + area(r), 0), 0);
  say(fields.length === 4 && Math.abs(sum - (n - 400)) < n * 0.02 && fields.every((f) => f.rings.every((r) => r.length < 14)), 'each with straight edges, and a hole for the pond', `${fields.length} fields, ${fields.map((f) => f.rings.map((r) => r.length).join(' + ')).join(', ')} corners`);
  const one = cropsOf(paint(() => [30, -14, 16]), new Uint8Array(n));
  say(new Set(one).size === 1, 'a field a mile wide is one field, however it is ploughed');
  const sand = cropsOf(paint(() => [70, 14, 34]), new Uint8Array(n), 'desert');
  say(sand.every((v) => !v), 'and a desert is no field');
  const side = 256;
  const rgb = Uint8Array.from({ length: side * side * 4 }, (_, k) => [232, 196, 140, 255][k % 4]);
  const [, a, b] = land({ rgb, side }, { low: [60, 73, 59], by: 1.4 }, true);
  say(a > 3 && b > 15, 'whose sand is not green for being bright', `${a.toFixed(0)}, ${b.toFixed(0)}`);
  /* a real ditch round a farm in Holland: a square of the land cuts it in two,
   * and the two are joined along the square's edge by nothing at all */
  const ditch = [[-17, 855], [-17, 851], [46, 828], [52, 823], [50, 814], [-253, -10], [-262, -31], [-262, -35], [-259, -37], [-214, 90], [28, 746], [58, 824], [97, 809], [191, 775], [227, 761], [214, 723], [97, 408], [-10, 115], [-76, -64], [-73, -64], [-50, -2], [193, 660], [221, 731], [230, 757], [233, 763]];
  const wet = pieces({ rings: [ditch] }, [-160, 320, 0, 480], 0).reduce((t, r) => t + Math.abs(area(r)), 0);
  say(wet < 1500, 'a ditch cut by the edge of a square is a ditch, and not a lake on the farm beside it', `${wet.toFixed(0)} square metres`);
}

/* WHAT STANDS ON A FIELD: drawn right way out, solid, and off the road. */
{
  const tris = [];
  const caps = [];
  const S = { quad: (m, a, b, c, d) => tris.push([a, b, c], [a, c, d]), tri: (m, a, b, c) => tris.push([a, b, c]) };
  const cap = (m, a, b, r, o) => caps.push([a, b, r, o]);
  const I = { P: { cap }, cap, cyl() {} };
  const land0 = { ground: () => 0 };
  const inward = ([x, y, z]) => tris.filter(([a, b, c]) => {
    const [u, v] = [b, c].map((p) => p.map((q, i) => q - a[i]));
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return n.reduce((t, q, i) => t + q * ((a[i] + b[i] + c[i]) / 3 - [x, y, z][i]), 0) <= 0;
  }).length;
  bale(land0, S, I, 5, 7, 'b');
  const first = inward([5, 0.82, -7]);
  tris.length = 0;
  bank(land0, S, I, [0, 0], [9, 4], { h: 1.5, w: 1, mat: 'ewCrop', stem: 0.3 }, 'vines');
  say(first === 0 && inward([4.5, 0.9, -2]) === 0, 'a bale and a row of vines have their faces outward');
  tris.length = 0;
  caps.length = 0;
  const ring = [[-100, -100], [100, -100], [100, 100], [-100, 100]];
  const field = (crop, at, spare = 1) => {
    tris.length = 0;
    caps.length = 0;
    farm({ ...land0, spawn: { x: 500, y: 500 }, fields: () => [{ crop, rings: [ring], box: [-100, -100, 100, 100] }], where: () => at, open: () => ({ wet: () => false, homes: () => false, taken: (x) => Math.abs(x) < 6 }) }, S, I, [-60, -60, 60, 60], spare);
    return caps.map(([a, b, , o]) => [o.name, a, b]);
  };
  const vines = field('ewCropDeep', [43.06, 11.62]);
  const road = vines.filter(([, a, b]) => Math.min(Math.abs(a[0]), Math.abs(b[0])) < 6 || a[0] * b[0] < 0).length;
  say(vines.length > 40 && vines.every(([n]) => n === 'vines') && !road, 'a dry country has its vines in rows, and none across the road', `${vines.length} lengths`);
  say(field('ewCropDeep', [43.06, 11.62], 0.5).length < vines.length * 0.8, 'and fewer on a slow computer');
  const bales = field('ewStubble', [51, -1]).filter(([n]) => n === 'bale').length;
  say(bales > 3 && !field('ewStubble', [10, 105]).length && !field('ewSoil', [48, 5]).length, 'a cut field has bales, and there is nothing on a paddy or on bare soil', `${bales} bales`);
}

/* UP A MOUNTAIN, and in a city nobody has lived in for a thousand years. */
{
  const kinds = (at, high) => treesOf(at, high).map(([k]) => k);
  const rim = kinds([36.06, -112.11], 2100);
  say(rim[0] === 'fir' && !rim.includes('palm') && kinds([33.4, -112], 330).includes('palm'), 'the rim of the Grand Canyon has firs, and Phoenix its palms');
  say(!kinds([-13.16, -72.54], 2400).some((k) => /palm|fir/.test(k)) && kinds([-33.9, 151.2], 900)[0] === 'gum', 'the high tropics have neither, and Australia keeps its gums');
  const slope = 1.2;
  const pos = [];
  const world = { where: () => [46, 8], ground: (x) => x * slope, sea: 0, woods: () => [[0, 0, 0.5, 12]] };
  crowns(world, { of: () => ({ pos, nor: [] }) }, [-100, -100, 100, 100], 2);
  const lowest = Math.min(...pos.filter((_, i) => i % 3 === 0).map((x, i) => Math.abs(pos[i * 3 + 1] - x * slope + 1.5)));
  const foot = pos.filter((_, i) => i % 9 === 1).length;
  say(foot > 10 && lowest < 0.1 && pos.every((v, i) => i % 3 !== 1 || v > pos[i - 1] * slope - 1.6), 'a wood on a hillside has its foot on the hill all round');
  const house = { id: 'o1', p: [[0, 0], [12, 0], [12, 9], [0, 9]], area: 108, h: 0, holes: [], box: [0, 0, 12, 9] };
  const [dead, near] = [[40.7505, 14.487], [40.76, 14.46]].map((at) => bookFor({ at })(house, 108));
  say(dead.ruin && dead.floors.length === 1 && dead.floors[0].h < 1 && dead.parapet.h >= 1 && dead.roof === 'flat' && !near.ruin, 'a house in Pompeii is its walls, and one down the road has a roof');
}

/* THE TILED SQUARES: a gate is brick and tile, with its door on every side. */
{
  const gate = { id: 'o1', p: [[0, 0], [30, 0], [30, 7], [0, 7]], area: 210, h: 32, holes: [], box: [0, 0, 30, 7] };
  const [here, away] = [[39.6547, 66.9758], [39.64, 66.95]].map((at) => bookFor({ at })(gate, 210));
  say(here.proud && plain(here, true) === here && here.floors[0].rep[0].holes[0].h > 20 && here.floors.some((f) => f.wall === 'ewTurquoise') && Math.abs(here.floors.reduce((t, f) => t + f.h, 0) - 32) < 0.01, 'the gates of the Registan are gates');
  say(!away.proud, 'and a tower across town is an office');
}

/* A TOWER shows its floors, and is made of what towers are there. */
{
  const many = (at) => Array.from({ length: 300 }, (_, k) => bookFor({ at })({ id: `o${k}`, p: [[0, 0], [24, 0], [24, 24], [0, 24]], area: 576, h: 120, holes: [], box: [0, 0, 24, 24] }, 576));
  const [ny, med] = [many([40.75, -73.98]), many([6.2476, -75.5658])];
  const storeys = ny.map((R) => R.floors.reduce((t, f) => t + (f.decks?.n ?? 1), 0));
  say(storeys.filter((n) => n >= 26 && n <= 42).length > 240, 'a tower of 120 metres has some thirty floors to be seen on it');
  /* two holes one over the other in a bay wall each other up: a third of all
   * towers were blank from near and had windows from far */
  const bays = [...ny, ...med].flatMap((R) => R.floors.flatMap((f) => f.rep));
  say(bays.every((b) => (b.holes ?? []).every((h, i, a) => a.every((o, j) => i === j || Math.abs((h.x ?? 0) - (o.x ?? 0)) >= (h.w + o.w) / 2))), 'and no window has another over it in its bay, which would wall up both');
  const glass = (v) => v.filter((R) => R.frame === 'ewGrey').length;
  say(glass(med) < glass(ny) * 0.6 && med.filter((R) => ['ewRed', 'ewClay', 'ewBrown'].includes(R.wall)).length > 100, 'and Medellin is built of brick');
}

/* THE SAME PALE GROUND is wheat in the country and paving in a city. */
{
  const count = (roof, green = []) => {
    const w = new World(48, 2);
    const land = new Uint8Array(ACRE * ACRE * 3).fill(0);
    for (let k = 0; k < ACRE * ACRE; k += 1) {
      land.set([82, 4, 30], k * 3);
    }
    const [i, j] = w.tileAt(0, 0);
    const buildings = [];
    for (let k = 0; k < 400; k += 1) {
      const [x, y] = w.site(...w.flat(i, j, [[((k % 20) + 0.5) / 20, (Math.floor(k / 20) + 0.5) / 20]])[0]);
      buildings.push({ box: [x - 5, y - 5, x + 5, y + 5], area: roof, low: 0 });
    }
    let kept = 0;
    const T = { i, j, land, green, buildings, water: [], lived: [], works: [], aprons: [], squares: [], ways: [{ box: [0, 0, 2000, 2000] }] };
    w.farmed(T, (out) => { kept = out.filter((v) => !v).length / out.length; });
    return kept;
  };
  say(count(60) > 0.6 && count(6000) === 0, 'the same pale ground is wheat in the country and paving in a city');
}

/* HOW HIGH A CITY STANDS where nobody has written it down. */
{
  const [x, y] = sampleOf(6.2476, -75.5658);
  say(Math.floor(x / 512) === 244 && Math.floor(y / 512) === 194, 'Medellin is in the piece of the survey it was read from');
  const grid = Uint8Array.from({ length: 64 }, (_, k) => (k % 8 < 4 ? 30 : 90));
  const q = riseOf(grid, 8, Math.floor(x) - 4, Math.floor(y) - 4);
  const [west, east] = [q(6.2476, -75.5658 - 2.5 / 1200), q(6.2476, -75.5658 + 2.5 / 1200)];
  say(Math.abs(west - 10) < 0.01 && Math.abs(east - 30) < 0.01 && q(6.2476, -75.5658) >= west && riseOf(new Uint8Array(64), 8, 0, 0) === null, 'a street takes the height of its own square, and open country none');
  const all = (area, mean, more) => Array.from({ length: 400 }, (_, k) => risen({ id: `r${k}`, area, ...more }, mean));
  const mid = (v) => [...v].sort((a, b) => a - b)[200];
  say(all(120, 8.7).every((h) => !h) && all(120, 12).filter(Boolean).length < 20, 'a suburb is left as it was');
  say(mid(all(600, 29)) > 24 && mid(all(600, 29)) < 38 && mid(all(150, 29)) < mid(all(600, 29)) && all(600, 29).some((h) => h > 45), 'a city centre stands up, its large buildings higher than its small, with a tower here and there');
  say(all(60, 60).every((h) => h <= 4.5 * Math.sqrt(60) + 2.1) && all(600, 29, { work: 'shed' }).every((h) => !h) && all(600, 29, { use: 'church' }).every((h) => !h), 'and there are no pencils, nor sheds or churches of ten floors');
}

/* AN OLD TOWN: its square, its bell tower part by part, and the palace that
 * was given the tower's height. */
{
  const ring = (x, y, r) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
  const part = (id, x, y, r, low, h) => ({ id, p: ring(x, y, r), holes: [], low, h, tint: '', area: 4 * r * r, box: [x - r, y - r, x + r, y + r] });
  const shaft = part('shaft', 0, 0, 4, 0, 50);
  const belfry = part('belfry', 0, 0, 4.5, 55, 62);
  const cap = part('cap', 0, 0, 4, 62, 75);
  const palace = part('palace', 10, 0, 25, 0, 78);
  const deck = { ...part('deck', 90, 0, 4, 40, 44), p: [[60, -2], [120, -2], [120, 2], [60, 2]], area: 240, box: [60, -2, 120, 2] };
  World.prototype.stacked({ buildings: [cap, palace, deck, belfry, shaft] });
  say(belfry.low === 50 && belfry.under && cap.spire && cap.stem === shaft && !shaft.spire, 'a tower drawn part by part has no gap in it, and one spire, on top');
  say(palace.h === 0 && shaft.h === 50, 'a palace is not as high as the tower that stands in it');
  say(deck.low === 40 && !deck.spire, 'and a bridge between two roofs hangs where it is');
  const book = bookFor({ at: [45.43, 12.34] });
  const high = (b) => {
    const R = book(b, b.area);
    return R.floors.reduce((t, f) => t + f.h, 0) + (R.roof === 'flat' ? 0 : (Math.sqrt(b.area) / 2) * R.pitch);
  };
  say(Math.abs(high(shaft) - 50) < 0.1 && Math.abs(high(cap) - 13) < 0.1 && book(shaft, 64).belfry && book(cap, 64).wall === book(shaft, 64).wall, 'each is as high as it is said to be, and all of one stone', `${high(shaft)} and ${high(cap)} m`);
  say(!book({ ...part('office', 0, 0, 20, 0, 90) }, 1600).belfry && !bookFor({ at: [40.75, -73.98] })(part('pencil', 0, 0, 5, 0, 90), 100).belfry, 'an office is no bell tower, nor is a thin one in a new country');
  const nave = part('nave', 0, 24, 20, 0, 40);
  const west = part('west', 12, 0, 7, 0, 68);
  const spike = part('spike', -12, 0, 5, 0, 90);
  const shop = part('shop', 0, -60, 10, 0, 18);
  World.prototype.stacked({ buildings: [nave, west, spike, shop] });
  const of = (b) => book(b, b.area);
  say([nave, west, spike].every((b) => b.minster === 'spike' && of(b).wall === of(spike).wall) && !shop.minster, 'what is joined to a high spire is one great church, of one stone, and the shop over the way is not');
  say(of(spike).roof === 'hip' && of(west).roof === 'flat' && [nave, west, spike].every((b) => high(b) <= b.h + 0.1), 'its thin tower has a spire and its broad one ends flat');
  /* a circle with most of its corners on one side, as maps have them */
  const disc = (id, r, low, h, turns = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.4, 1.9, 2.4, 2.9, 3.4, 3.9, 4.4, 4.9, 5.4, 5.9]) => ({ ...part(id, 0, 0, r, low, h), p: turns.map((t) => [Math.cos(t) * r, Math.sin(t) * r]), area: Math.PI * r * r });
  const hall = part('hall', 0, 0, 25, 0, 40);
  const dome = disc('dome', 16, 40, 56);
  World.prototype.stacked({ buildings: [hall, dome] });
  const D = bookFor({ at: [41.01, 28.98] })(dome, dome.area);
  say(dome.domed && D.dome && Math.abs(D.floors[0].h + D.rise - 16) < 0.1 && Math.abs(roundOf(dome).rad - 16) < 0.01, 'the round part on top of all is a dome, as high as it is said to be');
  say(!roundOf(hall).rad && !bookFor({ at: [51.51, -0.09] })(disc('gherkin', 28, 0, 180), 2463).dome && !bookFor({ at: [53.9, 27.56] })(disc('palace', 38, 0, 45), 4536).dome, 'a hall is no circle, and neither a round office nor a wide round hall wears a dome');
  say(bookFor({ at: [43.77, 11.26] })(disc('duomo', 27, 0, 115), 2290).rise > 30, 'and Florence does');
  say(book({ ...cap, h: 70 }, 64).floors.every((f) => !f.rep.length), 'a spire has no windows, which once took for ever to draw');

  const w = new World(45.4341, 12.3388);
  w.tall = () => 2;
  const [i, j] = w.tilesOf([-1, -1, 1, 1])[0];
  w.face(0);
  const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const T = w.give(i, j, { park: [{ type: 3, tags: { class: 'protected_site' }, lines: [sq] }], transportation: [{ type: 3, tags: { class: 'path', subclass: 'pedestrian' }, lines: [sq] }] });
  say(T.squares.length === 1 && T.green.length === 0, 'a town square is paved, and what the law protects is not a park');
  w.tilesOf([-900, -900, 900, 900]).filter((t) => String(t) !== `${i},${j}`).forEach((t) => w.give(...t, {}));
  w.begin();
  const house = part('house', 0, 0, 12, 0, 12);
  const at = { find: (k, b) => (k === 'squares' ? [{ box: [-60, -60, 60, 60], rings: [ring(0, 0, 60)] }] : []), buildings: () => Array.from({ length: 6 }, (_, k) => ({ ...house, id: `h${k}` })), where: () => [45, 12], ground: () => 0, spawn: { x: 500, y: 0 }, wet: () => false };
  const out = [[-60, -60, 0, 60], [0, -60, 60, 60]].flatMap((b) => parasols(at, b));
  say(out.length > 5 && out.every(({ p }) => Math.max(...p.map(Math.abs)) > 15 && Math.max(...p.map(Math.abs)) < 24), 'cafes sit out on a square, clear of the walls', `${out.length} parasols`);
  const lines = bands(at, [-20, -20, 20, 20]);
  say(lines.length > 6 && lines.flat().every((p) => p.every((v) => Math.abs(v) <= 60.01)), 'and it is laid out in bands that stop at its edge', `${lines.length} bands`);
}

/* what two tiles both have is one building, and what one tile has twice too */
{
  const make = (order) => {
    const w = new World(-31.95, 115.86);
    w.tall = () => 2;
    w.face(0);
    const [i, j] = w.tileAt(0, 0);
    const sheet = (list) => ({ building: list.map(([h, ...ring]) => ({ id: 7, type: 3, tags: { render_height: h }, lines: [ring] })) });
    const sq = (h, x0, y0, x1, y1) => [h, ...[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x / 4096, y / 4096])];
    /* over the edge between the two: a house, a neighbour that shares its
     * wall, a hall one tile has only a part of, and a great one both cut */
    const left = sheet([sq(9, 4060, 100, 4110, 140), sq(9, 4060, 140, 4110, 180), sq(14, 4040, 300, 4160, 380), sq(20, 3900, 600, 4160, 700),
      /* and in one tile: a tower in the corner of a hall, and a shed all in it */
      sq(12, 1000, 1000, 1200, 1100), sq(60, 1000, 1000, 1060, 1060), sq(8, 1100, 1020, 1200, 1060)]);
    const right = sheet([sq(20, -64, 600, 300, 700), sq(14, -56, 300, 90, 380), sq(9, -36, 140, 14, 180), sq(9, -36, 100, 14, 140)]);
    const tiles = [[i, j, left], [i + 1, j, right]];
    (order ? tiles : tiles.reverse()).forEach((t) => w.give(...t));
    const near = (u, v, r) => {
      const [x, y] = w.site(...w.flat(i, j, [[u / 4096, v / 4096]])[0]);
      return w.mapped([x - r, y - r, x + r, y + r]);
    };
    return { edge: near(4085, 140, 40), hall: near(4100, 340, 60), great: near(4128, 650, 130), tower: near(1100, 1050, 70), unit: w.m / 4096 };
  };
  const [a, b] = [make(true), make(false)];
  say(a.edge.length === 2 && new Set(a.edge.map((h) => h.id)).size === 2, 'a house on the edge of two tiles is drawn once, and so is the one next door');
  say(a.hall.length === 1 && Math.abs(a.hall[0].area / a.unit ** 2 - 146 * 80) < 200, 'of a hall that one tile cuts short, the other tile\'s is drawn');
  say(a.great.length === 1 && Math.abs(a.great[0].area / a.unit ** 2 - 496 * 100) < 600 && a.great[0].p.length === 4, 'a great one that both cut is joined on the edge', `${a.great.length} of ${a.great.map((g) => Math.round(g.area / a.unit ** 2))}`);
  const same = (p, q) => JSON.stringify(p.map((h) => [h.id, h.p]).sort()) === JSON.stringify(q.map((h) => [h.id, h.p]).sort());
  say(same(a.edge, b.edge) && same(a.hall, b.hall) && same(a.great, b.great), 'whichever of the tiles came first');
  const [hall, tower] = [...a.tower].sort((p, q) => q.area - p.area);
  say(a.tower.length === 2 && tower.h === 60 && tower.box[0] - hall.box[0] > 0.15 && hall.box[3] - tower.box[3] > 0.15, 'a tower stands just inside the wall it shares with its hall, and what is all in the hall is not drawn', `${a.tower.length}`);
}

/* a drive that ends at a church's door is taken the other way */
{
  const w = new World(30.25, -97.75);
  w.tall = () => 2;
  w.face(0);
  const [i, j] = w.tileAt(0, 0);
  const u = (list) => list.map(([x, y]) => { const [e, n] = w.east(x, y); return [w.X + e / w.m - i, w.Y - n / w.m - j]; });
  const drive = { type: 2, tags: { class: 'minor' }, lines: [u([[-120, 0], [18, 0]])] };
  const church = { type: 3, tags: { render_height: 20 }, lines: [u([[24, 20], [60, 20], [60, -20], [24, -20]])] };
  w.tilesOf([-500, -500, 500, 500]).forEach(([a, b]) => w.give(a, b, a === i && b === j ? { transportation: [drive], building: [church] } : {}));
  const s = w.begin();
  say(Math.cos((s.deg * Math.PI) / 180) < -0.9, 'nobody starts with his nose to a wall when the other way is open', `${Math.round(s.x)}, ${Math.round(s.y)}, ${Math.round(s.deg)}`);
}

/* where nobody drives a house still has its front to the street */
{
  const lane = (cls, sub) => {
    const w = new World(45.44, 12.33);
    w.tall = () => 2;
    w.face(0);
    const [i, j] = w.tileAt(0, 0);
    const u = (list) => list.map(([x, y]) => { const [e, n] = w.east(x, y); return [w.X + e / w.m - i, w.Y - n / w.m - j]; });
    const way = { type: 2, tags: { class: cls, ...(sub ? { subclass: sub } : {}) }, lines: [u([[5, 50], [115, 50]])] };
    const row = Array.from({ length: 5 }, (_, k) => ({ type: 3, tags: { render_height: 12 }, lines: [u([[10 + k * 20, 70], [26 + k * 20, 70], [26 + k * 20, 57], [10 + k * 20, 57]])] }));
    w.tilesOf([-500, -500, 500, 500]).forEach(([a, b]) => w.give(a, b, a === i && b === j ? { transportation: way.tags.class ? [way] : [], building: row } : {}));
    w.begin();
    return Object.values(make(w, 0, 0, 0, 'high').tiers).reduce((t, q) => t + q.pos.length / 9, 0);
  };
  const [walk, drive, trail] = [lane('path', 'pedestrian'), lane('minor'), lane('path', 'footway')];
  say(walk > trail * 1.2 && walk > drive * 0.7, 'houses on a walking street have shops and doors on it, as on a road, and not on a trail', [walk, drive, trail].map(Math.round).join());
}

/* walls are the colour the place is known for, out of its own hills */
{
  const walls = (lat, lon, b = {}) => Array.from({ length: 60 }, (_, k) => bookFor({ at: [lat, lon] })({ p: [[0, 0], [9, 0], [9, 8], [0, 8]], h: 7, id: `${k * 7919}`, home: true, ...b }, 72));
  const share = (list, of) => list.filter((q) => of.includes(q.wall)).length / list.length;
  say(share(walls(26.296, 73.02), ['ewSky', 'ewWhite', 'ewBlue']) > 0.9 && share(walls(26.33, 73.05), ['ewSky']) === 0, 'Jodhpur is blue inside its old walls and not past them');
  say(share(walls(51.759, -1.833), ['ewBuff', 'ewStone', 'ewSandWall']) === 1 && share(walls(53.48, -2.24), ['ewRed', 'ewBrown', 'ewClay', 'ewPlum', 'ewOrange']) > 0.4, 'the Cotswolds are honey stone, and Manchester is brick');
  say(share(walls(46.624, 8.04), ['ewTimber', 'ewBrown']) > 0.35 && share(walls(47.376, 8.54), ['ewTimber']) === 0, 'houses in the high Alps are timber, and in Zurich they are not');
  say(walls(35.687, -105.94).filter((q) => q.roof === 'flat').length > 40, 'Santa Fe has flat roofs');
}

/* the rocks of Ha Long, which the heights do not know */
{
  const bay = (lat, lon, more = {}) => {
    const w = new World(lat, lon);
    w.tall = () => 0;
    w.face(0);
    const [i, j] = w.tileAt(0, 0);
    const u = (list) => list.map(([x, y]) => { const [e, n] = w.east(x, y); return [w.X + e / w.m - i, w.Y - n / w.m - j]; });
    const sea = { type: 3, tags: { class: 'ocean' }, lines: [[[0, 0], [1, 0], [1, 1], [0, 1]], u([[60, 60], [100, 60], [100, 100], [60, 100]])] };
    w.tilesOf([-500, -500, 500, 500]).forEach(([a, b]) => w.give(a, b, a === i && b === j ? { water: [sea], ...more } : {}));
    w.begin();
    return w;
  };
  const w = bay(20.88, 107.12);
  const [s] = w.rocks([-400, -400, 400, 400]);
  say(w.rocks([-400, -400, 400, 400]).length === 1 && s.h > 25 && !w.rocks([200, 200, 400, 400]).length, 'a small island of Ha Long is a rock as high as it is wide', s && s.h.toFixed());
  say(bay(51.2, -4.6).rocks([-400, -400, 400, 400]).length === 0, 'and one off Lundy is what the survey says it is');
  const [i, j] = [0, 1].map((k) => Math.floor(s.c[k] / LEAF));
  const m = make(w, 0, i, j, 'low');
  /* nine numbers a solid, a box's corners from the third */
  let out = 0;
  let top = 0;
  for (const l of m.solids) {
    for (let k = 0; k < l.length; k += 9) {
      if (l[k + 1] === 1) {
        out = Math.max(out, 60 - l[k + 2] , l[k + 5] - 100, 60 + l[k + 7], -l[k + 4] - 100);
        top = Math.max(top, l[k + 6]);
      }
    }
  }
  say(out < s.h * 0.2 && top > s.h * 0.9, 'it is solid to its top and no wider than its outline', [out, top, s.h].map((v) => v.toFixed(1)).join());
}

/* a wall with a neighbour against some of it, and a house on two streets */
{
  const { layout } = await import('../src/maps/earth/plan.js');
  const at = [23.139, -82.353];
  const home = (id, x0, y0, x1, y1, h = 9) => ({ id, p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h });
  const built = (buildings, land = () => 0) => layout({ live: true, at, high: 0, buildings, spawn: { x: 0, y: 0 }, sea: 0, land: { at: land }, road: [[[[-60, -8], [60, -8], [60, 0.5], [-60, 0.5]]], [[[-60, 13.5], [60, 13.5], [60, 22], [-60, 22]]]], trees: [], lamps: [], fences: [], sheds: [], yards: 0, chunk: () => 'ew', fine: () => 'nn' }, {});
  const panes = (r, x0, x1) => [...r.S.bins.values()].reduce((t, b) => { for (let i = 0; b.mat === 'ewGlass' && i < b.pos.length; i += 9) { t += b.pos[i] > x0 && b.pos[i] < x1 && b.pos[i + 2] > -1.8 && b.pos[i + 2] < -0.9 ? 1 : 0; } return t; }, 0);
  const alone = built([home('a', 0, 1, 40, 13)]);
  const half = built([home('a', 0, 1, 40, 13), home('b', 14, -7, 41, 0.6)]);
  say(panes(alone, 0, 12) > 0 && panes(half, 0, 12) > 0 && panes(half, 16, 38) < panes(alone, 16, 38) / 2, 'a wall half behind a neighbour has its windows on the other half', [panes(alone, 0, 12), panes(half, 0, 12), panes(alone, 16, 38), panes(half, 16, 38)].join());
  /* a street at the back two metres higher than the one in front */
  const hill = built([home('a', 0, 1, 40, 13)], (x, y) => (y > 12 ? 2 : y < 2 ? 0 : 1));
  const low = [...hill.S.bins.values()].filter((b) => b.mat === 'ewGlass').reduce((t, b) => { for (let i = 0; i < b.pos.length; i += 3) { t = Math.min(t, b.pos[i + 2] < -12 ? b.pos[i + 1] : t); } return t; }, 99);
  say(low > 1.3 && low < 99, 'no door or shop is half in the ground on the higher of two streets', low.toFixed(1));
}

/* the mountains of fire, and what a machine takes for a roof on one */
{
  const at = (lat, lon, tall, seen) => {
    const w = new World(lat, lon);
    w.tall = tall;
    w.face(0);
    const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
    w.tilesOf([-900, -900, 900, 900]).forEach((t) => w.give(...t, { landcover: [{ type: 3, tags: { class: 'rock' }, lines: [sq] }], ...seen }));
    w.begin();
    return w;
  };
  const colours = (w) => {
    const c = [...Object.values(make(w, 0, 0, 0, 'low').tiers)][0].color;
    const step = c.length / (Object.values(make(w, 0, 0, 0, 'low').tiers)[0].pos.length / 3);
    const got = new Set();
    for (let k = 0; k < c.length; k += step) {
      got.add([c[k], c[k + 1], c[k + 2]].map(Math.round).join());
    }
    return got;
  };
  const rgb = (name) => [16, 8, 0].map((b) => (MATERIALS[name].c >> b) & 255).join();
  const etna = colours(at(37.7550, 14.9968, () => 3000));
  const alps = colours(at(45.9, 7.2, () => 1500));
  say(etna.has(rgb('ewLava')) && etna.has(rgb('ewLavaHot')) && etna.has(rgb('ewCinder')), 'Etna is cinders with a fire in it, whatever rock the map says it is');
  say(!alps.has(rgb('ewLava')) && !alps.has(rgb('ewCinder')), 'and an alp is not');
  const roof = { id: 't1', p: [[0, 0], [70, 0], [70, 70], [0, 70]], area: 4900 };
  const lie = (slope) => World.prototype.scree.call({ east: (x, y) => [x, y], tall: (e) => e * slope }, { ...roof });
  say(lie(0.7) && !lie(0.1), 'a great roof seen on a scree is not built, and one on a gentle hill is');
}

/* what a house is clad in, the roof of one with many corners, and what Low
 * is not made to make */
{
  const { layout } = await import('../src/maps/earth/plan.js');
  const walls = (at) => new Set(Array.from({ length: 60 }, (_, i) => bookFor({ at })({ id: `h${i}`, home: true, h: 0, p: [[0, 0], [14, 0], [14, 10], [0, 10]] }, 140).wall));
  const [dallas, tampa, brisbane] = [[32.99, -96.79], [27.92, -82.5], [-27.46, 153]].map(walls);
  say(dallas.has('ewRed') && !dallas.has('ewMint') && !tampa.has('ewRed') && tampa.has('ewCream') && !brisbane.has('ewRed') && brisbane.has('ewWhite'), 'brick in Dallas, render in Tampa, boards in Brisbane');
  const flats = Array.from({ length: 60 }, (_, i) => bookFor({ at: [27.92, -82.5] })({ id: `f${i}`, h: 13, p: [[0, 0], [30, 0], [30, 14], [0, 14]] }, 420).wall);
  say(flats.filter((x) => ['ewRed', 'ewBrown', 'ewClay', 'ewPlum'].includes(x)).length < 15, 'and few flats in Tampa are brick');
  /* a real sort of outline in Dallas: 22 corners, none of them needed */
  const p = [[-17, 41], [-18, 29], [-16, 29], [-16, 28], [-14, 28], [-14, 25], [-16, 25], [-17, 17], [-9, 17], [-9, 22], [-3, 21], [-3, 16], [3, 16], [4, 21], [6, 21], [6, 30], [-2, 31], [-2, 28], [-8, 29], [-7, 37], [-11, 38], [-11, 41]];
  const w = wings({ p, area: 350 }, false);
  say(w && w.length > 1 && w.length < 7, 'a house of many corners has a ridge to each wing', w && w.length);
  const place = { live: true, at: [45.438, 12.33], high: 0, buildings: [{ id: 'v', h: 12, p: [[0, 1], [30, 1], [30, 13], [0, 13]] }], spawn: { x: 0, y: 0 }, sea: 0, land: { at: () => 0 }, road: [[[[-60, -8], [60, -8], [60, 0.5], [-60, 0.5]]]], trees: [], lamps: [], fences: [], sheds: [], yards: Infinity, chunk: () => 'ew', fine: () => 'nn' };
  const [all, few] = [layout(place, {}), layout({ ...place, coarse: true }, {})];
  const fine = (r) => [...r.S.bins.values()].filter((b) => b.fine).reduce((t, b) => t + b.n, 0);
  say(fine(all) > 0 && fine(few) === 0 && all.S.laid() === few.S.laid() && JSON.stringify(all.I.P.list) === JSON.stringify(few.I.P.list), 'Low is not given the fine work it never draws, and is the same in all else', [fine(all), fine(few)].join());
  say(layout({ ...place, most: 20 }, {}) === null, 'a square with too much in it is given up on as soon as it is known');
}

/* the start is on a street, and not in the way round the back of a block */
{
  const start = (cls) => {
    const w = new World(33.51, -112.05);
    w.tall = () => 0;
    w.face(0);
    const [ti, tj] = w.tilesOf([-10, -10, 10, 10])[0];
    w.tilesOf([-900, -900, 900, 900]).forEach(([i, j]) => w.give(i, j, {}));
    const T = w.tiles.get(`${ti},${tj}`) || [...w.tiles.values()][0];
    const way = (c, y, wide) => ({ cls: c, w: wide, line: [[-150, y], [150, y]], box: [-150, y - 4, 150, y + 4] });
    T.ways.push(way(cls, 0, 3.6), way('minor', 60, 6.5));
    return w.begin().y;
  };
  say(start('service') === 60 && start('pedestrian') === 0, 'the start is on the street and not in the lane behind it', [start('service'), start('pedestrian')].join());
}

/* a pilot's own map: it starts at its own pads, and nothing that is made up
 * stands where something was built */
{
  const town = (kept) => {
    const w = new World(33.51, -112.05);
    w.tall = (e) => e * 0.05;
    w.face(0);
    w.kept = kept;
    w.tilesOf([-900, -900, 900, 900]).forEach(([i, j]) => w.give(i, j, {}));
    [...w.tiles.values()].forEach((T) => T.ways.push({ cls: 'minor', w: 6.5, line: [[-150, 0], [150, 0]], box: [-150, -4, 150, 4] }));
    return w;
  };
  const w = town([[-20, -20, 20, 20]]);
  const s = w.begin(null, { x: 40, y: -12, deg: 90 });
  say(s.x === 40 && s.y === -12 && s.deg === 90 && Math.abs(w.ground(40, -12)) < 0.3 && w.ground(140, -12) > 3, 'a pilot\'s map starts at its own pads, and the hills are measured from there');
  say(!w.off(0, 0) && !w.off(19, 19) && w.off(25, 0) && town([]).off(0, 0), 'and nothing is made up where something was built');
}

/* a piece on a real roof is held up by it, and by nothing off Earth */
{
  const { topAt } = await import('../src/maps/earth/top.js');
  const quad = (y, up) => (up ? [0, y, 0, 0, y, 10, 10, y, 0, 10, y, 0, 0, y, 10, 10, y, 10] : [0, y, 0, 10, y, 0, 0, y, 10, 10, y, 0, 10, y, 10, 0, y, 10]);
  const pos = new Float32Array([...quad(9, true), ...quad(8.8, false), ...quad(3, true)]);
  say(topAt(pos, 5, 4, 20, (h) => -h) === 9 && topAt(pos, 5, 4, 8.9, (h) => -h) === 3 && topAt(pos, 12, 4, 20, (h) => -h) === null, 'the roof under a point is the highest that looks up, and not a ceiling');
  const { createTrack, createElement, normalize, toPlain } = await import('../src/trackbuilder/model.js');
  const { seatDocument } = await import('../src/maps/built/place.js');
  const d = createTrack('Roof', 'full', 'freestyle');
  d.place = { lat: 1, lon: 1, name: '' };
  const e = createElement(d, 'containers', { x: 50, y: 50, z: 9 }, 0);
  d.elements.push(Object.assign(e, { roof: 9 }));
  const back = normalize(toPlain(d)).doc;
  seatDocument(back);
  const off = normalize({ ...toPlain(d), place: undefined }).doc;
  seatDocument(off);
  say(back.elements[0].position.z === 9 && off.elements[0].position.z === 0, 'a piece on a real roof stays on it, and comes down when the map is taken off Earth');
}

console.log(failed ? `${failed} failed` : 'all pass');
process.exit(failed ? 1 : 0);
