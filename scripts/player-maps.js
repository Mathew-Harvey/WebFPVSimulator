/*
 * player-maps.js: the maps and tracks a pilot might have made, for the checks
 * that drive on them (./anywhere-check.js, and the scene in
 * ./minigames-check.js). All of them are made here or ship with the game:
 * nobody's own document is ever fetched for a test.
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

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement, createSequenceEntry, createTrack } from '../src/trackbuilder/model.js';
import { starterMap } from '../src/maps/built/starter.js';
import { CAR_STYLES } from '../src/props/types.js';
import { showpieceMap } from '../src/maps/built/showpiece.js';

const TRACKS = fileURLToPath(new URL('../tracks/json/', import.meta.url));
const TURN = Math.PI / 2;

function plot(id, name, width, depth, rows, more = {}) {
  const doc = createTrack(name, 'full', 'freestyle');
  doc.id = `trk-${id}`;
  doc.createdUtc = '2026-12-23T00:00:00Z';
  doc.modifiedUtc = doc.createdUtc;
  doc.field.width = width;
  doc.field.depth = depth;
  for (const [type, x, y, yaw = 0, dims = {}, extra = {}] of rows) {
    const el = createElement(doc, type, { x, y, z: extra.z || 0 }, yaw);
    if (extra.style) {
      el.style = extra.style;
    }
    Object.assign(el.dims, dims);
    if (extra.nodes) {
      el.nodes = extra.nodes.map(([a, b]) => ({ x: a, y: b }));
      el.closed = Boolean(extra.closed);
    }
    if (type === 'vehicle') {
      /* on the road that was laid before it */
      el.road = doc.elements.filter((q) => q.type === 'road').pop().id;
      el.reverse = Boolean(extra.reverse);
    }
    doc.elements.push(el);
    if (extra.flown) {
      doc.sequence.push(createSequenceEntry(doc, el.id));
    }
  }
  if (more.ground) {
    doc.scene.ground = more.ground;
  }
  return doc;
}

/* Blocks of flats on every corner and streets between: no road is drawn. */
function town() {
  const rows = [['startPads', 40, 9]];
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 6; j += 1) {
      rows.push(['building', 26 + i * 27, 26 + j * 27, 0, { width: 17, depth: 17, floors: 3 + ((i * 5 + j * 3) % 6) }]);
      rows.push(['lamp', 12.6 + i * 27, 13 + j * 27]);
      if ((i + j) % 2) {
        rows.push(['car', 26 + i * 27, 14 + j * 27, 0, {}, { style: 'kei' }]);
      }
    }
  }
  return plot('7e570001', 'Test town', 188, 188, rows);
}

/* Things with more than one level to them, all of it by one start. */
function levels() {
  const rows = [
    ['startPads', 20, 20],
    ['bridge', 60, 40, 0, { span: 30, width: 8, height: 4 }],
    ['quarterPipe', 30, 60, TURN, { height: 2.4, width: 12, deck: 4 }],
    ['ledge', 45, 20, 0, { length: 12, height: 0.2, depth: 4 }],
    ['ledge', 70, 20, 0, { length: 12, height: 0.6, depth: 4 }],
    ['stairs', 80, 60, TURN, { steps: 6, width: 8, landing: 8 }],
    ['containers', 100, 30, 0, { stack: 1 }, { style: '40ft open' }],
    ['scaffold', 100, 60, 0, { width: 20, height: 8 }],
    ['rail', 60, 70, 0, { length: 8 }],
    ['tree', 20, 80], ['tree', 90, 85], ['pylon', 60, 85],
  ];
  return plot('7e570002', 'Test levels', 120, 100, rows);
}

/* Big hoops nobody would fly on a small quad: a car fits through each. */
function hoops() {
  const at = [[60, 20], [110, 22], [140, 55], [118, 92], [70, 80], [34, 104], [16, 60]];
  const rows = [['startPads', 40, 20]];
  at.forEach(([x, y], i) => {
    const a = at[(i + at.length - 1) % at.length];
    const b = at[(i + 1) % at.length];
    rows.push(['gate', x, y, Math.atan2(b[1] - a[1], b[0] - a[0]), { clearW: 8.4, clearH: 4, levelPitch: 4.1 }, { flown: true }]);
  });
  return plot('7e570003', 'Test hoops', 156, 124, rows, { ground: 'grass' });
}

/* One hall over all of a small plot, with gates in it. */
function hall() {
  return plot('7e570004', 'Test hall', 52, 42, [
    ['startPads', 10, 10], ['bando', 26, 21, 0, { width: 48, depth: 38, floors: 2, ruin: 0.1 }],
    ['gate', 14, 14, 0, {}, { flown: true }], ['gate', 36, 14, TURN, {}, { flown: true }], ['gate', 36, 30, 2 * TURN, {}, { flown: true }], ['gate', 14, 30, -TURN, {}, { flown: true }],
  ]);
}

/* A road with no loop in it, with a lorry's worth of things on it half way. */
function mainRoad() {
  return plot('7e570005', 'Test main road', 260, 60, [
    ['startPads', 20, 10], ['road', 10, 30, 0, { width: 8, lanes: 2, radius: 30 }, { nodes: [[0, 0], [90, 0], [150, 14], [240, 0]] }],
    ['containers', 60, 30, TURN, { stack: 1 }, { style: '20ft' }], ['building', 60, 50, 0, { width: 20, depth: 10, floors: 2 }],
  ]);
}

/* A road wound tight round itself on a big plot, with a crossing. */
function eight() {
  return plot('7e570006', 'Test eight', 220, 160, [
    ['startPads', 20, 10], ['road', 30, 30, 0, { width: 9, lanes: 2, radius: 20 }, { nodes: [[0, 0], [150, 90], [150, 0], [0, 90]], closed: true }],
  ]);
}

/* One of every ordinary car there is driving round a wide road, both ways, and
 * one of each parked in the middle of it, every one turned another way. */
function traffic() {
  return plot('7e570008', 'Test traffic', 260, 180, [
    ['startPads', 130, 90],
    ['road', 25, 25, 0, { width: 9, lanes: 2, radius: 34 }, { nodes: [[0, 0], [210, 0], [210, 130], [0, 130]], closed: true }],
    ...CAR_STYLES.map((style, i) => ['vehicle', 0, 0, 0, { offset: 20 + i * 55, speed: 7 + (i % 3) * 2, variant: 1 + i }, { style, reverse: i % 2 === 1 }]),
    ...CAR_STYLES.map((style, i) => ['car', 60 + (i % 4) * 45, 55 + Math.floor(i / 4) * 32, i * TURN, {}, { style }]),
  ]);
}

/* A plot that is all roof: no ground for a car. */
function roofs() {
  return plot('7e570007', 'Test roofs', 40, 40, [
    ['startPads', 20, 20, 0, {}, { z: 9 }],
    ['building', 10, 10, 0, { width: 19.6, depth: 19.6, floors: 3 }], ['building', 30, 10, 0, { width: 19.6, depth: 19.6, floors: 3 }],
    ['building', 10, 30, 0, { width: 19.6, depth: 19.6, floors: 3 }], ['building', 30, 30, 0, { width: 19.6, depth: 19.6, floors: 3 }],
  ]);
}

/* What each has to have: `race` with a field of cars, `trial` a lap alone, ''
 * free drive only, null nothing at all. */
export function playerMaps() {
  const out = [
    { id: 'starter', doc: starterMap(), race: 'race', way: 'road' },
    { id: 'showpiece', doc: showpieceMap(), race: 'race', way: 'road' },
    { id: 'empty', doc: plot('7e570010', 'Test empty', 100, 100, [], { ground: 'grass' }), race: 'race', way: 'lap' },
    { id: 'tiny', doc: plot('7e570011', 'Test tiny', 20, 20, [['startPads', 10, 10]]), race: '' },
    { id: 'huge', doc: plot('7e570012', 'Test huge', 500, 500, [['startPads', 250, 250], ['tree', 100, 100], ['building', 300, 300, 0.4, { width: 40, depth: 30, floors: 12 }]]), race: 'race', way: 'lap' },
    { id: 'town', doc: town(), race: 'trial', way: 'lap' },
    { id: 'levels', doc: levels(), race: 'race', way: 'lap' },
    { id: 'hoops', doc: hoops(), race: 'race', way: 'gates' },
    { id: 'hall', doc: hall() },
    { id: 'mainroad', doc: mainRoad(), way: 'road' },
    { id: 'eight', doc: eight(), way: 'road' },
    { id: 'traffic', doc: traffic(), way: 'road' },
    { id: 'roofs', doc: roofs(), race: null },
  ];
  for (const f of readdirSync(TRACKS).sort()) {
    const doc = JSON.parse(readFileSync(TRACKS + f, 'utf8'));
    const micro = doc.trackClass === 'micro' || f.startsWith('micro');
    out.push({
      id: f.replace('.json', ''), doc, track: true, micro, race: micro ? null : 'race',
    });
  }
  return out;
}
