/*
 * quay.js: what is about at Ryusei Ring on a race weekend that is not the
 * race: the backs of the garages with the teams' awnings out, the paddock
 * full, the harbour the straight was built on with its red brick stores, its
 * boxes and its cranes, a street of stalls behind the stands, and rows of tea
 * up the hill inside the lap. It is the first circuit anybody sees, and a
 * straight between two empty yards is not a place.
 *
 * All of it is in the parts everything else here is made of (../northpole/
 * frame.js), so it goes into the meshes that were drawn already.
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

import { rng } from '../northpole/frame.js';
import { beyond, PIT } from './layout.js';

/* few colours, and the same few: each one more in a square of the map is one
 * more thing to draw there */
const TEAMS = ['dhRed', 'dhNavy', 'dhWhite', 'dhOrange', 'dhNavy', 'dhRed', 'dhOrange', 'dhWhite'];
const CARS = ['dhRed', 'dhWhite', 'dhNavy', 'dhIron', 'dhWhite'];
const Y0 = 6;

/* A car parked, its nose along z: a bonnet that falls to the nose, a cabin
 * that leans in at both ends with a lid on it, and its four wheels. What is
 * solid of it is two boxes. Saloon or hatchback by where it stands, and in
 * colours that are in its square already. */
function parked(B, x, y, z, m) {
  B.box(m, x - 0.86, y + 0.3, z - 2.1, x + 0.86, y + 0.92, z + 2.1, { draw: false, name: 'parked car' });
  B.box('dhWindow', x - 0.76, y + 0.92, z - 1.3, x + 0.76, y + 1.38, z + 0.95, { draw: false, name: 'parked car' });
  const k = Math.floor(x) % 2 ? 1 : -1;
  const hatch = Math.floor(x / 3) % 3 === 1;
  const [rb, foot] = hatch ? [-1.42, -1.96] : [-0.82, -1.5];
  const h = hatch ? 1.47 : 1.4;
  /* clockwise with z to the right, or the other way about if it is turned */
  const line = (q) => (k > 0 ? q : [...q].reverse()).map(([v, t]) => [z + v * k, y + t]);
  B.prism(m, 'x', line([[-2.14, 0.88], [-1.5, 0.94], [1, 0.94], [2.08, 0.7], [2.12, 0.24], [-2.08, 0.28]]), x - 0.86, x + 0.86);
  B.prism('dhWindow', 'x', line([[foot, 0.93], [rb, h], [0.26, h], [0.98, 0.93]]), x - 0.75, x + 0.75);
  B.prism(m, 'x', line([[rb - 0.05, h - 0.03], [rb + 0.03, h + 0.05], [0.2, h + 0.05], [0.32, h - 0.03]]), x - 0.77, x + 0.77);
  for (const v of [1.32, -1.3]) {
    B.prism('dhIron', 'x', line([[v - 0.33, 0.14], [v - 0.22, 0.62], [v + 0.22, 0.62], [v + 0.33, 0.14], [v + 0.2, 0], [v - 0.2, 0]]), x - 0.89, x + 0.89);
  }
  B.dress(() => {
    const at = (u, v0, v1, y0, y1, w, c) => B.box(c, x + u - w, y + y0, Math.min(z + v0 * k, z + v1 * k), x + u + w, y + y1, Math.max(z + v0 * k, z + v1 * k));
    for (const v of [1.32, -1.3]) {
      B.cyl('dhWhite', [x - 0.905, y + 0.32, z + v * k], [x + 0.905, y + 0.32, z + v * k], 0.17, 6);
    }
    for (const u of [-0.6, 0.6]) {
      at(u, 2.08, 2.13, 0.5, 0.65, 0.17, 'dhWhite');
      at(u, -2.16, -2.1, 0.66, 0.82, 0.17, 'dhRed');
      at(u > 0 ? 0.755 : -0.755, -0.34, -0.22, 0.93, h, 0.012, m);
    }
    at(0, 2.08, 2.14, 0.28, 0.44, 0.58, 'dhIron');
  });
}

/* A shipping box, its ribs and its doors, `n` high. */
function boxes(B, R, x, y, z, n) {
  for (let k = 0; k < n; k += 1) {
    const m = ['dhRed', 'dhNavy', 'dhWhite'][Math.floor(R.next() * 3)];
    const h = y + k * 2.62;
    B.box(m, x - 3.05, h, z - 1.22, x + 3.05, h + 2.58, z + 1.22, { name: 'container' });
    B.dress(() => {
      for (let u = -2.6; u < 2.8; u += 0.62) {
        B.box('dhIron', x + u, h + 0.25, z - 1.25, x + u + 0.1, h + 2.35, z + 1.25, { solid: false });
      }
    });
  }
}

/* THE BACKS OF THE GARAGES: every team has an awning out from its own, on
 * two posts, with wheels under it, crates, a table and people at it; and
 * the rooms over them have windows on this side too. */
function backs(B, set, R, person) {
  const { z0, bay } = PIT;
  const { x0, x1 } = set.pit;
  const n = Math.floor((x1 - x0) / bay);
  for (let k = 0; k < n; k += 1) {
    const a = x0 + k * bay + 0.9;
    const b = a + bay - 1.8;
    const m = TEAMS[(k * 3 + 1) % TEAMS.length];
    const other = m === 'dhWhite' ? 'dhNavy' : 'dhWhite';
    const w = (b - a) / 4;
    for (let q = 0; q < 4; q += 1) {
      B.prism(q % 2 ? other : m, 'x', [[z0 - 0.02, Y0 + 4.2], [z0 - 6, Y0 + 3.1], [z0 - 6, Y0 + 2.75], [z0 - 6.06, Y0 + 2.75], [z0 - 6.06, Y0 + 3.2], [z0 - 0.02, Y0 + 4.34]], a + q * w, a + (q + 1) * w);
    }
    B.hidden(a, Y0 + 3.1, z0 - 6, b, Y0 + 3.7, z0 - 0.1, 'wall', 'awning');
    for (const x of [a + 0.2, b - 0.2]) {
      B.post('dhWhite', x, z0 - 5.8, Y0, Y0 + 3.1, 0.06, { name: 'awning post' });
    }
    if (k % 2 === 0) {
      /* no way through here: a door, a board of numbers, shelves */
      B.box(m, a + 1, Y0, z0 - 0.08, a + 4.6, Y0 + 3, z0 + 0.02, { solid: false });
      B.box('dhWhite', a + 5.6, Y0, z0 - 0.08, a + 6.8, Y0 + 2.2, z0 + 0.02, { solid: false });
      B.panes.push({ x: b - 3, y: Y0 + 1.9, z: z0 - 0.06, w: 4, h: 1.4, face: 'z-' });
      B.box('dhMetal', a + 7.6, Y0, z0 - 1, a + 9.4, Y0 + 1, z0 - 0.3, { name: 'bench' });
    }
    B.dress(() => {
      for (let q = 0; q < 4; q += 1) {
        const x = (k % 2 ? a + 0.8 : b - 3.2) + q * 0.78;
        B.cyl('dhIron', [x, Y0, z0 - 5.2], [x, Y0 + 1.1, z0 - 5.2], 0.35, 10);
        B.cyl(q % 2 ? 'dhRed' : 'dhWhite', [x, Y0 + 1.1, z0 - 5.2], [x, Y0 + 1.13, z0 - 5.2], 0.2, 10);
      }
      B.box('dhWhite', b - 2, Y0, z0 - 3.4, b - 0.7, Y0 + 0.9, z0 - 2.3, {});
      B.box(m, b - 1.8, Y0 + 0.9, z0 - 3.2, b - 0.9, Y0 + 1.5, z0 - 2.5, {});
    });
    for (let q = 0; q < 3; q += 1) {
      if (R.chance(0.6)) {
        person(a + 2 + q * 4 + R.range(-1, 1), Y0, z0 - R.range(2.4, 7.4), R.chance(0.1));
      }
    }
  }
  for (let x = x0 + 8; x < x1 - 6; x += 8.2) {
    B.panes.push({ x, y: Y0 + 7, z: z0 - 0.04, w: 6.4, h: 2.4, face: 'z-' });
  }
  B.box('dhRed', x0 - 2.02, Y0 + 9.3, z0 - 2.06, x1 + 2.02, Y0 + 9.6, z0 - 2, { solid: false });
  B.box('dhNavy', x0 + 2, Y0 + 5.0, z0 - 0.05, x1 - 2, Y0 + 5.5, z0, { solid: false });
  /* on the roof: air plant, a strip of skylights, flags along the front */
  for (let x = x0 + 14; x < x1 - 8; x += 25) {
    B.box('dhIron', x - 2, Y0 + 9.7, z0 + 2, x + 2, Y0 + 11, z0 + 5, { name: 'roof plant' });
    for (let q = 6; q < 20 && x + q + 3 < x1; q += 4.4) {
      B.box('dhWhite', x + q - 0.2, Y0 + 9.7, z0 + 2.8, x + q + 3.2, Y0 + 9.95, z0 + 6.2, { solid: false });
      B.box('dhWindow', x + q, Y0 + 9.7, z0 + 3, x + q + 3, Y0 + 10.05, z0 + 6, { solid: false });
    }
  }
}

/* A house on the paddock's far side where a team looks after its guests:
 * two floors, glass in front, a deck on the top with a roof over half. */
function lounge(B, x, z, m, person, R) {
  const L = 11;
  B.box('dhWhite', x - L, Y0 - 0.5, z - 4, x + L, Y0 + 6.4, z + 3.4, { name: 'team house' });
  B.box(m, x - L - 0.2, Y0 + 3, z - 4.1, x + L + 0.2, Y0 + 3.5, z + 4.6, { name: 'team house' });
  B.box(m, x - L - 0.2, Y0 + 6.4, z - 4.2, x + L + 0.2, Y0 + 6.8, z + 3.6, { name: 'team house' });
  B.box(m, x - L, Y0, z + 3.4, x - L + 2.4, Y0 + 9.6, z + 3.7, { name: 'team house' });
  for (let q = 0; q < 3; q += 1) {
    const u = x - 5.4 + q * 6.4;
    B.panes.push({ x: u, y: Y0 + 1.5, z: z + 3.43, w: 5.4, h: 2.5, face: 'z+' });
    B.panes.push({ x: u, y: Y0 + 5, z: z + 3.43, w: 5.4, h: 2.3, face: 'z+' });
  }
  for (const u of [-L + 3, 0, L - 0.4]) {
    B.post('dhIron', x + u, z + 2.8, Y0 + 6.8, Y0 + 9.4, 0.07, { name: 'team house' });
  }
  B.box('dhWhite', x - L + 2, Y0 + 9.4, z - 1.4, x + L + 0.4, Y0 + 9.6, z + 3.8, { name: 'team house roof' });
  B.box('dhWindow', x - L + 2.4, Y0 + 6.8, z + 3.3, x + L, Y0 + 7.8, z + 3.36, { solid: false });
  for (let q = 0; q < 5; q += 1) {
    if (R.chance(0.7)) {
      person(x - 6 + q * 3.4, Y0 + 6.8, z + 2.6, R.chance(0.3));
    }
  }
}

function paddock(B, set, R, person, take) {
  const z = 133;
  for (let k = 0; k < 8; k += 1) {
    lounge(B, -238 + k * 62, z, TEAMS[(k * 5 + 2) % 8], person, R);
    for (const e of [15, 25, 35]) {
      /* between them tables under parasols */
      const x = -238 + k * 62 + e;
      const m = TEAMS[(k + e) % 8];
      B.post('dhIron', x, z + 4, Y0, Y0 + 2.6, 0.05, { name: 'parasol' });
      B.cone(m, x, Y0 + 2.15, z + 4, 1.7, 0.65, 8);
      B.cyl('dhWhite', [x, Y0 + 0.7, z + 4], [x, Y0 + 0.76, z + 4], 0.7, 10);
      person(x + 1, Y0, z + 4.2, false);
      person(x - 0.8, Y0, z + 4.7, false);
    }
  }
  /* a tent between two transporters, white and the team's own by turns */
  for (let k = 0; k + 1 < set.trucks.n; k += 1) {
    const x = set.trucks.x + k * 38 + 21;
    const m = TEAMS[(k * 5 + 2) % 8];
    for (let q = 0; q < 3; q += 1) {
      const a = x - 6 + q * 4;
      B.prism(q % 2 ? 'dhWhite' : m, 'x', [[152, Y0 + 3], [159, Y0 + 5.1], [166, Y0 + 3], [166, Y0 + 2.7], [159, Y0 + 4.8], [152, Y0 + 2.7]], a, a + 4);
    }
    B.hidden(x - 6, Y0 + 3, 153, x + 6, Y0 + 4.2, 165, 'wall', 'paddock tent');
    for (const [u, v] of [[-5.8, 152.2], [5.8, 152.2], [-5.8, 165.8], [5.8, 165.8]]) {
      B.post('dhWhite', x + u, v, Y0, Y0 + 3, 0.08, { name: 'tent post' });
    }
    B.box(m, x - 5.8, Y0, 158, x - 1.5, Y0 + 1.9, 158.5, { name: 'tool chest' });
    B.box(m, x + 1.4, Y0, 157.4, x + 3.6, Y0 + 1.1, 158.8, { name: 'crate' });
    B.box(m, x + 1.7, Y0 + 1.1, 157.6, x + 3, Y0 + 1.8, 158.6, { name: 'crate' });
    for (let q = 0; q < 4; q += 1) {
      person(x - 4 + q * 2.6 + R.range(-0.5, 0.5), Y0, 160 + R.range(-0.6, 4), false);
    }
    take(x - 7, 151, x + 7, 167);
  }
  /* whoever walks up and down it */
  for (let k = 0; k < 46; k += 1) {
    person(R.range(-196, 220), Y0, R.range(171, 182), false);
  }
  /* cars left where there was room: two rows at the back, a field of them
   * at the end by the first corner, a few by the tyre store */
  for (let x = -214; x < 240; x += 3) {
    if (R.chance(0.62) && (x + 238) % 62 > 1) {
      parked(B, x, Y0, 143.2, CARS[Math.floor(R.next() * CARS.length)]);
    }
  }
  for (let r = 0; r < 6; r += 1) {
    for (let x = 226; x < 318; x += 3) {
      const v = 136 + r * 11 + (r % 2 ? 0 : 5.4);
      if (R.chance(0.72) && beyond(x, v) > 3) {
        parked(B, x, Y0, v, CARS[Math.floor(R.next() * CARS.length)]);
      }
    }
  }
  take(-270, 126, 330, 148);
  take(222, 126, 322, 206);
  /* the west end: the tyre store and the fuel */
  B.box('dhPlaster', -262, Y0 - 0.5, 168, -226, Y0 + 5.6, 184, { name: 'tyre store' });
  B.prism('dhWindow', 'x', [[167, Y0 + 5.5], [176, Y0 + 8.4], [185, Y0 + 5.5], [185, Y0 + 5.2], [167, Y0 + 5.2]], -263, -225);
  B.hidden(-262, Y0 + 5.6, 171, -226, Y0 + 7.4, 181, 'wall', 'tyre store roof');
  for (let k = 0; k < 4; k += 1) {
    const x = -257.5 + k * 9;
    B.box(k % 2 ? 'dhTeal' : 'dhRed', x - 2.6, Y0, 183.95, x + 2.6, Y0 + 3.8, 184.12, { solid: false });
    B.box(k % 2 ? 'dhRed' : 'dhTeal', x - 2.6, Y0, 167.88, x + 2.6, Y0 + 3.8, 168.05, { solid: false });
    B.panes.push({ x: x + 4.4, y: Y0 + 3.4, z: 184.04, w: 1.8, h: 1.5, face: 'z+' });
  }
  for (let k = 0; k < 14; k += 1) {
    const x = -224 + (k % 7) * 1.5;
    const v = 170 + Math.floor(k / 7) * 1.6;
    B.cyl('dhIron', [x, Y0, v], [x, Y0 + 1.6 + (k % 3) * 0.3, v], 0.66, 10);
  }
  B.hidden(-225, Y0, 169, -214, Y0 + 1.7, 172.4, 'wall', 'tyre pile');
  for (let k = 0; k < 3; k += 1) {
    const x = -256 + k * 8;
    B.cyl('dhWhite', [x, Y0, 200], [x, Y0 + 6, 200], 3, 18);
    B.cyl('dhRed', [x, Y0 + 4.2, 200], [x, Y0 + 5, 200], 3.05, 18);
    B.cone('dhMetal', x, Y0 + 6, 200, 3.1, 1, 18);
    B.cap('dhWhite', [x, Y0 + 2.6, 200], [x, Y0 + 3.6, 200], 2.8, { draw: false, name: 'fuel tank', kind: 'wall' });
  }
  take(-264, 164, -210, 206);
}

/* RED BRICK STORES of the old harbour, gable to the road, with arches in
 * pale stone, green shutters and a name painted across. */
function stores(B, x, z, n, word) {
  const w = 15;
  const d = 17;
  for (let k = 0; k < n; k += 1) {
    const a = x + k * w;
    const b = a + w;
    const m = a + w / 2;
    B.box('dhPlasterRust', a, Y0 - 0.6, z, b, Y0 + 7, z + d, { name: 'brick store' });
    B.prism('dhPlasterRust', 'z', [[a, Y0 + 7], [m, Y0 + 11.4], [b, Y0 + 7]], z + 0.02, z + d - 0.02);
    B.prism('dhTileGrey', 'z', [[a - 0.3, Y0 + 7], [m, Y0 + 11.7], [b + 0.3, Y0 + 7], [b + 0.3, Y0 + 6.7], [m, Y0 + 11.35], [a - 0.3, Y0 + 6.7]], z - 0.7, z + d + 0.7);
    B.hidden(a + 2, Y0 + 7, z, b - 2, Y0 + 9.4, z + d, 'wall', 'brick store roof');
    B.hidden(m - 2.4, Y0 + 9.4, z, m + 2.4, Y0 + 11, z + d, 'wall', 'brick store roof');
    for (const [v, s, f] of [[z, -1, 'z-'], [z + d, 1, 'z+']]) {
      const put = (c, u0, u1, y0, y1, o) => B.box(c, m + u0, Y0 + y0, s < 0 ? v - o : v, m + u1, Y0 + y1, s < 0 ? v : v + o, { solid: false });
      put('dhWhite', -2.5, 2.5, 0, 4.5, 0.1);
      put('dhTeal', -2.1, 2.1, 0, 4.1, 0.14);
      put('dhWhite', -7.5, 7.5, 5.3, 5.6, 0.12);
      put('dhWhite', -7.5, 7.5, 0, 0.8, 0.12);
      for (const u of [-5, 5]) {
        put('dhWhite', u - 1.1, u + 1.1, 1.5, 4.2, 0.1);
        B.panes.push({ x: m + u, y: Y0 + 2.85, z: v + s * 0.12, w: 1.7, h: 2.2, face: f });
      }
      put('dhWhite', -1.3, 1.3, 7.3, 9.4, 0.1);
      B.panes.push({ x: m, y: Y0 + 8.35, z: v + s * 0.12, w: 1.9, h: 1.7, face: f });
    }
  }
  const mid = x + (n * w) / 2;
  B.prints.push({ x: mid, y: Y0 + 6.35, z: z - 0.16, w: Math.min(26, n * w - 6), h: Math.min(26, n * w - 6) / 13, face: 'z-', print: word });
}

/* A CRANE on legs over the quay, its arm out over the water. */
function crane(B, x, z, up) {
  const h = 25;
  const m = 'dhRed';
  for (const u of [-7, 7]) {
    for (const v of [-6, 6]) {
      B.box(m, x + u - 0.5, Y0, z + v - 0.5, x + u + 0.5, Y0 + h, z + v + 0.5, { name: 'crane leg' });
      B.box('dhIron', x + u - 1.4, Y0, z + v - 0.7, x + u + 1.4, Y0 + 1, z + v + 0.7, { name: 'crane leg' });
    }
    B.box(m, x + u - 0.4, Y0 + 11, z - 6, x + u + 0.4, Y0 + 12, z + 6, { name: 'crane' });
    B.box(m, x + u - 0.6, Y0 + h, z - 22, x + u + 0.6, Y0 + h + 1.4, z + 8, { name: 'crane' });
  }
  for (const v of [-6, 6]) {
    B.box('dhWhite', x - 7, Y0 + 16, z + v - 0.4, x + 7, Y0 + 17, z + v + 0.4, { name: 'crane' });
    B.box(m, x - 7, Y0 + h, z + v - 0.5, x + 7, Y0 + h + 1.2, z + v + 0.5, { name: 'crane' });
  }
  /* the arm, up when there is no ship, or lying out over the sea */
  const top = [x, Y0 + h + 13, z + 4];
  const tip = up ? [x, Y0 + h + 34, z + 26] : [x, Y0 + h + 1.4, z + 46];
  for (const u of [-3, 3]) {
    B.cyl(m, [x + u, Y0 + h + 1, z + 7], [x + u * 0.5, tip[1], tip[2]], 0.5, 6);
    B.cyl('dhWhite', [x + u, Y0 + h, z + 5], [x, top[1], top[2]], 0.4, 6);
  }
  B.cap(m, [x, Y0 + h + 1.4, z + 9], tip, 1.5, { draw: false, name: 'crane arm', kind: 'wall' });
  for (let k = 1; k < 8; k += 1) {
    const t = k / 8;
    const at = (u) => [x + u * (3 - 1.5 * t), Y0 + h + 1 + (tip[1] - Y0 - h - 1) * t, z + 7 + (tip[2] - z - 7) * t];
    B.cyl(k % 2 ? 'dhWhite' : m, at(-1), at(1), 0.24, 5);
  }
  B.cyl('dhIron', top, [tip[0], tip[1], tip[2] - 2], 0.1, 5);
  B.cyl('dhIron', top, [x, Y0 + h + 1.4, z - 20], 0.1, 5);
  B.box('dhWhite', x - 2.4, Y0 + h - 3.4, z + 8, x + 2.4, Y0 + h - 0.4, z + 12, { name: 'crane cab' });
  B.box('dhWindow', x - 2.45, Y0 + h - 2.4, z + 9.4, x + 2.45, Y0 + h - 1, z + 12.05, { solid: false });
  B.box('dhNavy', x - 4, Y0 + h + 1.4, z - 21, x + 4, Y0 + h + 5, z - 12, { name: 'crane house' });
}

/* THE STREET OF STALLS behind the stands: a counter each under a striped
 * roof, a lantern at each end of it, somebody behind it and a queue. */
function stalls(B, R, x0, x1, z, person) {
  let k = 0;
  for (let x = x0; x < x1; x += 9.4) {
    const m = ['dhRed', 'dhOrange', 'dhNavy'][k % 3];
    for (let q = 0; q < 4; q += 1) {
      B.prism(q % 2 ? 'dhWhite' : m, 'x', [[z - 2.6, Y0 + 3.5], [z + 2.4, Y0 + 2.7], [z + 2.4, Y0 + 2.3], [z + 2.46, Y0 + 2.3], [z + 2.46, Y0 + 2.8], [z - 2.6, Y0 + 3.62]], x - 3 + q * 1.5, x - 1.5 + q * 1.5);
    }
    B.box('dhStoneDark', x - 2.9, Y0, z - 2.4, x + 2.9, Y0 + 3.3, z - 2.2, { name: 'stall' });
    B.box(m, x - 2.8, Y0, z + 1, x + 2.8, Y0 + 1.05, z + 1.5, { name: 'stall' });
    B.box('dhWhite', x - 2.9, Y0 + 1.05, z + 0.9, x + 2.9, Y0 + 1.12, z + 1.7, { solid: false });
    B.hidden(x - 3, Y0 + 2.7, z - 2.5, x + 3, Y0 + 3.4, z + 2.2, 'wall', 'stall roof');
    for (const u of [-2.9, 2.9]) {
      B.post('dhStoneDark', x + u, z + 2.2, Y0, Y0 + 2.7, 0.06, { name: 'stall post' });
      B.cyl('dhLantern', [x + u, Y0 + 2, z + 2.4], [x + u, Y0 + 2.5, z + 2.4], 0.2, 8);
    }
    person(x - 0.8, Y0, z + 0.3, false);
    const n = Math.floor(R.range(0, 4));
    for (let q = 0; q < n; q += 1) {
      person(x + R.range(-1, 1), Y0, z + 2.6 + q * 0.95, R.chance(0.1));
    }
    k += 1;
  }
}

/* TEA, in round rows up a hill, as it is grown over every bay like this. */
function tea(B, G, x0, z0, x1, z1, take, free) {
  for (let z = z0; z < z1; z += 5.2) {
    for (let x = x0; x < x1; x += 10) {
      const m = x + 4.8;
      if (beyond(m, z) < 9 || beyond(x, z) < 7 || !free(m, z, 3)) {
        continue;
      }
      const h = (G.floor(x + 1, z) + G.floor(x + 9, z)) / 2;
      const e = Math.abs(G.floor(x + 1, z) - G.floor(x + 9, z));
      if (e > 3.4) {
        continue;
      }
      B.prism((x + z) % 3 < 1.5 ? 'dhPlant' : 'dhPine', 'x', [[z - 1.35, h - 1.6], [z - 1.3, h + 0.5], [z - 0.7, h + 1.15], [z + 0.7, h + 1.15], [z + 1.3, h + 0.5], [z + 1.35, h - 1.6]], x, x + 9.7);
      B.hidden(x, h - 1.2, z - 1.2, x + 9.7, h + 1, z + 1.2, 'wall', 'tea');
    }
  }
  take(x0 - 2, z0 - 2, x1 + 2, z1 + 2);
}

export function quay(B, C, set, G, { person, take, free }) {
  void C;
  const R = rng(90211);
  backs(B, set, R, person);
  paddock(B, set, R, person, take);
  stalls(B, R, -196, 200, 291, person);
  for (let k = 0; k < 40; k += 1) {
    person(R.range(-200, 206), Y0, R.range(297, 308), R.chance(0.08));
  }
  stores(B, 226, 268, 4, 'webfpv');
  stores(B, -286, 266, 4, 'grid');
  crane(B, 262, 299, true);
  crane(B, -252, 299, false);
  /* boxes off the ships, in stacks with ways between */
  for (const [x0, x1] of [[298, 340], [-284, -266], [-236, -214]]) {
    for (let x = x0 + 3.2; x < x1; x += 6.6) {
      for (const z of [292, 294.8, 300.5, 303.3]) {
        if (R.chance(0.86)) {
          boxes(B, R, x, Y0, z, 1 + Math.floor(R.next() * 3.4));
        }
      }
    }
  }
  take(-290, 262, 345, 312);
  tea(B, G, -120, -150, 60, -30, take, free);
}
