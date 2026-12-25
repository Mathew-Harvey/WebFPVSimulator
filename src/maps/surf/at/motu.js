/*
 * at/motu.js: Motu Mana. A reef pass at the end of the road on the wild side
 * of a high green island: the coral comes up out of the deep like a wall half
 * a kilometre off the beach, with a still lagoon behind it, a channel beside
 * it full of boats, and mountains going straight up out of the palms.
 *
 * The reef, the shore, the houses and the mountains are where they are
 * (../real/motu.js). What is here is the light, the tower the judges sit in,
 * who is in the channel, and what grows.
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

import { Pole } from '../../northpole/frame.js';
import { SURF_SPOTS } from '../../registry.js';
import { buildBreak } from '../build.js';
import { KIND } from '../ground.js';
import real from '../real/motu.js';
import { Shore, roofSolid } from '../shore.js';
import { SPOTS } from '../spots.js';
import { PRINTS } from '../cloth.js';

const ID = 'surfmotu';

/*
 * LATE IN THE AFTERNOON. The sun is off the channel, low enough to look into
 * the barrel and the surfer out of it, so the wall is lit from its end and
 * the lip has gold in it; the ridges of the island have it across them, which
 * is what shows how steep they are.
 */
const SKY = {
  sun: { color: 0xffdf9e, intensity: 3.3, at: [-16, 34, -54], soft: 1 },
  fill: { color: 0x8fb4f6, intensity: 1.0, at: [40, 34, 34] },
  bounce: { color: 0x9fe0cc, intensity: 0.4, at: [-20, -16, 20] },
  hemi: { sky: 0xc4dcff, ground: 0x7fb8a8, intensity: 1.45 },
  fog: { color: 0xa9d0ea, near: 2, far: 2.6 },
  sky: {
    top: 0x1a63b8, mid: 0x5fb2e6, haze: 0xe8f2ea, bands: 26,
    cloud: 0xfffaf0, cloudOpacity: 0.95, cloudShade: 0xaebfe2, cloudShadeOpacity: 0.65,
  },
  hills: { far: 0x9cc4dc, near: 0x7fb0c4 },
  grade: { shadowTint: 0xb4c4ea, lightTint: 0xfff6e0, saturation: 1.18, lift: 0.004, vignette: 0.16, warmth: 0.03 },
  air: 0xfff0cc,
};

const LOOK = {
  near: {
    grassLit: 0x9cc454, grass: 0x6fae4a, grassDeep: 0x4b8f48, leafLit: 0x66a852, leaf: 0x37794a, leafDeep: 0x1f5444, sand: 0xe8d8ae, sandDeep: 0xcfb98a, rockLit: 0x6c6860, rock: 0x4e4c50, road: 0xd8cdb4, roadEdge: 0xb4a884,
  },
  far: {
    low: 0x6fae50, lowDeep: 0x4b8f4a, leafLit: 0x4f9a50, leaf: 0x2c6c4a, high: 0x3f8550, highDeep: 0x275f4c, rockLit: 0x6a7a62, rock: 0x4a5c56,
  },
  strand: 1.5,
  bare: 1.6,
  wet: 0.9,
  sandWet: 0.2,
  shade: 0x2f4a66,
  woods: [12, 900],
  tops: 900,
  crag: 1.75,
  patch: 700,
};

/* Where the judges sit: on the reef, over the end of the ride. */
export const TOWER = { x: 150, z: -168 };

function place({ low, coast }) {
  const B = new Pole();
  B.people = [];
  B.rocks = [];
  const S = new Shore(coast, B, { low, seed: 1787 });
  const { R } = S;

  /* ---- the tower: white boards on legs in the coral, a red roof ---- */
  {
    const { x, z } = TOWER;
    const deck = 6.4;
    const w = 4.6;
    const d = 3.4;
    for (const a of [-w, 0, w]) {
      for (const b of [-d, d]) {
        B.post('dhTimber', x + a, z + b, -2.4, deck, 0.17);
      }
    }
    for (const [a, b] of [[-w, -d], [w, -d], [w, d], [-w, d]]) {
      const c = b > 0 ? 1 : -1;
      B.cyl('dhTimberDark', [x + a, 0.4, z + b], [x, deck - 0.4, z + b], 0.08, 5);
      B.cyl('dhTimberDark', [x + a, deck - 0.4, z + b], [x, 0.4, z + b], 0.08, 5);
      if (a < 0) {
        B.cyl('dhTimberDark', [x - w, 0.6, z - c * d], [x - w, deck - 0.4, z + c * d], 0.08, 5);
      }
    }
    B.box('dhTimber', x - w - 0.7, deck, z - d - 0.7, x + w + 0.7, deck + 0.2, z + d + 0.7);
    /* the box they sit in, open to the wave, half the deck */
    const y = deck + 0.2;
    const x1 = x + 0.4;
    B.box('dhWhite', x - w, y, z - d, x1, y + 1.05, z - d + 0.12);
    B.box('dhWhite', x - w, y, z + d - 0.12, x1, y + 1.05, z + d);
    B.box('dhWhite', x - w - 0.02, y, z - d, x - w + 0.1, y + 1.05, z + d);
    B.box('dhBanner', x - w - 0.7, deck - 0.9, z - d - 0.8, x + w + 0.7, deck + 0.05, z - d - 0.7);
    B.box('dhBannerYellow', x - w - 0.8, deck - 0.9, z - d - 0.7, x - w - 0.7, deck + 0.05, z + d + 0.7);
    S.cloth.banner([x + w + 0.7, z - d - 0.83], [x - w - 0.7, z - d - 0.83], deck - 0.9, deck + 0.05, PRINTS.waves);
    S.cloth.banner([x - w - 0.83, z - d - 0.7], [x - w - 0.83, z + d + 0.7], deck - 0.9, deck + 0.05);
    for (const [a, b] of [[x - w + 0.1, z - d + 0.1], [x1 - 0.1, z - d + 0.1], [x - w + 0.1, z + d - 0.1], [x1 - 0.1, z + d - 0.1]]) {
      B.post('dhWhite', a, b, y, y + 3, 0.08);
    }
    B.prism('dhTentRed', 'x', [[z - d - 0.7, y + 2.9], [z, y + 4.5], [z + d + 0.7, y + 2.9], [z, y + 4.32]], x - w - 0.6, x1 + 0.6);
    roofSolid(B, 'x', z, d + 0.7, y + 2.9, y + 4.5, x - w - 0.6, x1 + 0.6);
    B.box('dhTimber', x - w + 0.5, y + 0.95, z - d + 0.4, x - w + 1, y + 1.03, z + d - 0.4);
    B.dress(() => {
      for (let i = 0; i < 5; i += 1) {
        B.people.push({ x: x - w + 1.5, y, z: z - d + 0.9 + i * 1.25, cheer: false });
      }
    });
    /* the rail round the open half, where a quad goes from */
    for (const [a, b] of [[[x1, z - d - 0.5], [x + w + 0.5, z - d - 0.5]], [[x + w + 0.5, z - d - 0.5], [x + w + 0.5, z + d + 0.5]], [[x1, z + d + 0.5], [x + w + 0.5, z + d + 0.5]]]) {
      B.cyl('dhWhite', [a[0], y + 1.05, a[1]], [b[0], y + 1.05, b[1]], 0.045, 5);
      B.cyl('dhWhite', [a[0], y + 0.55, a[1]], [b[0], y + 0.55, b[1]], 0.035, 4);
    }
    B.post('dhMetal', x - w, z + d, y + 3, y + 8.5, 0.05);
    S.cloth.flag(x - w, y + 6.6, z + d, 0, 2.6, 1.7, PRINTS.tentRed);
    /* the ladder down to a float for the boats */
    for (let i = 0; i < 12; i += 1) {
      B.cyl('dhTimber', [x + w + 0.75, 0.3 + i * 0.5, z - 0.4], [x + w + 0.75, 0.3 + i * 0.5, z + 0.4], 0.035, 4);
    }
    for (const b of [-0.4, 0.4]) {
      B.cyl('dhTimber', [x + w + 0.75, -1, z + b], [x + w + 0.75, y + 0.9, z + b], 0.05, 5);
    }
    B.spawn = { x: x + 2.9, y, z, deg: 246 };
  }

  /* ---- the village: tin roofs in a row under the palms ---- */
  const WALLS = ['dhWhite', 'dhPlaster', 'dhPlasterBlue', 'dhPlasterGreen', 'dhPlasterOchre', 'dhPlasterPink'];
  const ROOFS = ['dhRoofRed', 'dhRoofTin', 'dhRoofGreen', 'dhRoofRed', 'dhShutterBlue'];
  coast.houses.forEach((h, i) => {
    if (coast.floor(h.x, h.z) < 0.5) {
      return;
    }
    const near = h.x < 860;
    S.house(h.x, h.z, h.w, h.d, h.yaw, {
      floors: h.levels > 1 ? 2 : 1, wall: WALLS[(i * 7) % 6], roof: ROOFS[(i * 5) % 5], top: i % 3 ? 'hip' : 'gable', pitch: 0.42, eave: 0.9, near, shut: i % 2 ? 'dhShutterBlue' : null, porch: near && i % 2 ? 2 : 0, blank: 0.2,
    });
  });

  /* ---- palms down the shore and all through the village, then the trees ---- */
  const clear = (x, z, r) => !coast.houses.some((h) => Math.abs(h.x - x) < h.w + r && Math.abs(h.z - z) < h.w + r);
  const land = (x, z, y) => y > 0.9 && coast.kind(x, z) !== KIND.road && clear(x, z, 1);
  for (const [x, z] of S.scatter(low ? 110 : 240, [640, 1000, -760, 900], 6, (x, z, y) => y < 3.4 && land(x, z, y) && coast.floor(x - 30, z) < 0.6)) {
    S.palm(x, z, R.range(9, 16), x < 800);
  }
  for (const [x, z] of S.scatter(low ? 60 : 190, [660, 980, -500, 640], 10, (x, z, y) => y < 9 && land(x, z, y))) {
    S.palm(x, z, R.range(8, 15), false);
  }
  const GREEN = { leaf: ['dhJungle', 'dhJungleLit'], spread: 0.4, bare: 0.16, clumps: 6 };
  const DARK = { leaf: ['dhJungle', 'dhJungleDeep'], spread: 0.36, bare: 0.2, clumps: 6 };
  for (const [x, z] of S.scatter(low ? 150 : 520, [680, 1180, -760, 900], 9, (x, z, y) => y > 1.6 && coast.kind(x, z) === KIND.wood && clear(x, z, 4))) {
    S.tree(x, z, R.range(6, 13), R.chance(0.55) ? DARK : GREEN, x < 760);
  }

  /* ---- who is watching: the channel, every day there is a swell ---- */
  const fleet = [
    /* two on the way (../fleet.js CLOSE), lifted over the shoulder ahead of whoever is on it */
    { kind: 'mark', x: -49, z: 4, yaw: 0.45, close: true },
    { kind: 'mark', x: 53, z: -77, yaw: 0.45, close: true },
    { kind: 'mark', x: 76, z: -212, yaw: 0.3 },
    { kind: 'mark', x: -10, z: -220, yaw: 1.2 },
    { kind: 'launch', x: 96, z: -186, yaw: 2.2, paint: 0 },
    { kind: 'launch', x: 58, z: -204, yaw: 1.7, paint: 1 },
    { kind: 'cruiser', x: 118, z: -232, yaw: 2.6, paint: 2 },
    { kind: 'launch', x: 14, z: -214, yaw: 1.3, paint: 2 },
    { kind: 'launch', x: 78, z: -238, yaw: 2.0, paint: 0 },
    { kind: 'cruiser', x: -34, z: -246, yaw: 1.0, paint: 0 },
    { kind: 'launch', x: 40, z: -262, yaw: 1.5, paint: 1 },
    { kind: 'launch', x: 150, z: -206, yaw: 3.0, paint: 2 },
    { kind: 'ski', x: 30, z: -178, roam: { r: 26, speed: 5 } },
    { kind: 'ski', x: 110, z: -150, roam: { r: 18, speed: 4 } },
    { kind: 'sitter', x: -44, z: -176, yaw: 1.2, paint: 0 },
    { kind: 'sitter', x: -38, z: -184, yaw: 0.9, paint: 1 },
    { kind: 'sitter', x: -50, z: -190, yaw: 1.4, paint: 2 },
    { kind: 'sitter', x: -28, z: -192, yaw: 1.1, paint: 3 },
    { kind: 'sitter', x: -60, z: -182, yaw: 0.7, paint: 4 },
    { kind: 'sitter', x: -34, z: -200, yaw: 1.3, paint: 5 },
  ];
  const watch = [];
  for (let z = -80; z < 90; z += 14) {
    watch.push({ x: 40, z, hx: 0, hz: 0 });
  }
  return {
    B, parts: B.P.list || B.P.parts || [], ground: coast, spawn: B.spawn, watch, people: B.people, fleet, draw: (kit) => S.draw(kit, low),
  };
}

const MOTU = {
  id: ID,
  name: 'Motu Mana',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real,
  place,
  look: LOOK,
  ribs: 1.7,
  rough: { face: 0.6, roll: 0.3 },
  rim: [0x86b4c8, 0x9cc4d8, 0xb2d2e2],
  air: { near: 500, far: 11000 },
  cull: 1500,
  sea: {
    sky: { sunColor: 0xfff0c0, low: 0x8fd0ea, high: 0x3f98de, mist: 0.05, near: 600, far: 12000 },
    ink: { deep: 0x0a3a6a, navy: 0x0f5a92, blue: 0x1480b4, teal: 0x18aeb4, green: 0x4fdcc4, glow: 0xc8f8d0, foam: 0xffffff, foamShade: 0xa4cdea },
    bed: { dye: 0.17, surge: 0.4, edge: 2.4, foam: 0.75, shoal: 0x1496bc, shoalLit: 0x35c8d0, coral: 0x2b7f86, floor: 0x9fe8d4 },
  },
  light: {
    points: [[150, 4, -168], [700, 4, -100], [760, 6, 120], [720, 4, 300]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 30, mist: 0.08,
  },
  cardLens: { eye: [92, 5.2, -176], at: [30, 6, -20] },
  attract: { at: [60, 20, -150], wide: 120, deep: 90 },
};

export const CARD_LENS = MOTU.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(MOTU, shell, onProgress, options);
