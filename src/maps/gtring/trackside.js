/*
 * trackside.js: what stands round the real circuits of ./circuits.js, beside
 * the pits, the stands and the walls ./layout.js builds everywhere: bridges
 * across the road at whatever heading it has there, people on the banks with
 * their tents and flags, marshals, braking boards, the corners' names, what
 * the crowd has painted on the road, the castle over the long lap and the
 * old banking through the park. Pure data, as ./layout.js is.
 *
 * Whatever is not square to the map is a `span` (an oblong turned to the
 * road, drawn by ./swept.js) with capsules in it for a solid.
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

import { nearest, pointAt, squarely } from './course.js';
import { circuitGround } from './ground.js';
import { Frame } from './kit.js';
import { camper, TEAM, tent } from './places.js';

/* An oblong turned to a heading: its middle, half its length along hx hz,
 * half its width across, its foot and its top, and its colour. */
function block(B, x, z, hx, hz, along, across, y0, y1, c) {
  B.spans.push({ x, z, hx, hz, along, across, y0, y1, c });
}

/* A solid under it: as many upright or level posts as fill it. */
function posts(B, x, z, hx, hz, along, across, y0, y1, r, name) {
  const n = Math.max(1, Math.ceil(across / (r * 1.1)));
  for (let k = 0; k < n; k += 1) {
    const o = n === 1 ? 0 : -across + r + ((2 * (across - r)) * k) / (n - 1);
    const px = x - hz * o;
    const pz = z + hx * o;
    B.cap('dhConcrete', [px, y0 + r, pz], [px, y1 - r, pz], r, { draw: false, name, kind: 'wall' });
  }
  void along;
}

/*
 * A BRIDGE over the road at `at`: two towers behind the walls, a deck you
 * can fly under and over, and the boards on both its faces. `wide` is how
 * far it is along the road; the old banking is one thirteen metres wide
 * with nobody on it.
 */
function bridge(B, C, gaps, take, o) {
  const G = circuitGround();
  const p = pointAt(o.at, 0, {});
  const i = Math.floor(o.at / C.step) % C.n;
  const old = o.print === 'old';
  const wide = (o.wide || 3) / 2;
  const L = -(C.edge[0][i] + 2.6);
  const R = C.edge[1][i] + 2.6;
  const mid = (L + R) / 2;
  const half = (R - L) / 2;
  const y = p.y + 6.4 + Math.abs(p.bank) * 9;
  const across = [-p.hz, p.hx];
  const cx = p.x + across[0] * mid;
  const cz = p.z + across[1] * mid;
  const wall = old ? 0xb9ada0 : 0xe9e4da;
  const deck = old ? 0xa79c92 : 0x2f3c66;
  for (const d of [L, R]) {
    const x = p.x + across[0] * d;
    const z = p.z + across[1] * d;
    const foot = Math.min(G.floor(x, z), p.y) - 1.2;
    const piers = old ? [-wide + 1, 0, wide - 1] : [0];
    for (const q of piers) {
      const px = x + p.hx * q;
      const pz = z + p.hz * q;
      block(B, px, pz, p.hx, p.hz, old ? 0.8 : wide, 1.1, foot, y + (old ? 0 : 3.4), wall);
      for (const e of old ? [0] : [-wide * 0.6, 0, wide * 0.6]) {
        posts(B, px + p.hx * e, pz + p.hz * e, p.hx, p.hz, 1, 1.1, foot, y + (old ? 0.4 : 3.4), 0.7, 'bridge tower');
      }
    }
    if (!old) {
      block(B, x, z, p.hx, p.hz, wide + 0.4, 1.5, y + 3.4, y + 3.75, 0xd9372f);
    }
    take(x - 2.4, z - 2.4, x + 2.4, z + 2.4);
  }
  block(B, cx, cz, p.hx, p.hz, wide, half, y, y + 0.8, deck);
  const rail = old ? 0x8f857d : 0xd9372f;
  for (const s of [-1, 1]) {
    const x = cx + p.hx * s * (wide - 0.08);
    const z = cz + p.hz * s * (wide - 0.08);
    block(B, x, z, p.hx, p.hz, old ? 0.25 : 0.06, half, y + (old ? 0.8 : 1.7), y + (old ? 1.7 : 1.84), rail);
    if (!old) {
      for (let q = -half + 1.5; q < half; q += 2.6) {
        block(B, x + across[0] * q, z + across[1] * q, p.hx, p.hz, 0.05, 0.05, y + 0.8, y + 1.7, rail);
      }
      B.prints.push({
        x: cx + p.hx * s * (wide + 0.03) - across[0] * mid, y: y + 0.42, z: cz + p.hz * s * (wide + 0.03) - across[1] * mid, w: 13.6, h: 1.06, print: o.print, hx: p.hx * s, hz: p.hz * s,
      });
    }
  }
  const n = Math.max(2, Math.ceil(wide / 0.45));
  for (let k = 0; k < n; k += 1) {
    const e = -wide + 0.42 + ((2 * wide - 0.84) * k) / (n - 1);
    const x = cx + p.hx * e;
    const z = cz + p.hz * e;
    B.cap('dhConcrete', [x - across[0] * half, y + 0.42, z - across[1] * half], [x + across[0] * half, y + 0.42, z + across[1] * half], 0.42, { draw: false, name: 'bridge', kind: 'wall' });
    if (k === 0 || k === n - 1) {
      B.cap('dhConcrete', [x - across[0] * half, y + 1.4, z - across[1] * half], [x + across[0] * half, y + 1.4, z + across[1] * half], old ? 0.3 : 0.12, { draw: false, name: 'bridge rail', kind: 'wall' });
    }
  }
  gaps.push({
    x: p.x, z: p.z, w: Math.min(14, 2 * Math.min(C.edge[0][i], C.edge[1][i]) - 1.6), h0: p.y + 0.4, h1: y - 0.3, along: Math.abs(p.hx) > Math.abs(p.hz) ? 'z' : 'x', name: old ? 'Old banking' : `Bridge ${gaps.length}`,
  });
}

/* Whether everything within r of x, z is behind a wall, and not on some
 * other part of the lap that comes by there. */
const NEAR = {
  s: 0, d: 0, i: 0, j: 0, t: 0, at: -1,
};
export function offRoad(C, x, z, r) {
  if (!nearest(x, z, -1, NEAR)) {
    return true;
  }
  const e = C.edge[NEAR.d < 0 ? 0 : 1];
  const i = NEAR.i;
  return Math.abs(NEAR.d) > Math.max(e[(i + C.n - 1) % C.n], e[i], e[(i + 1) % C.n], e[(i + 2) % C.n]) + r;
}

/* The corners worth sitting at: the tightest, no two together. */
function watched(C, n, spots) {
  const out = [];
  /* a place may say itself where people go to watch, by the lap */
  for (const s of spots || []) {
    const c = C.corners.reduce((a, b) => (Math.abs(b.apex - s) < Math.abs(a.apex - s) ? b : a));
    if (!out.includes(c)) {
      out.push(c);
    }
  }
  if (out.length) {
    return out;
  }
  const list = C.corners.filter((c) => c.radius < 120).sort((a, b) => a.radius / (0.5 + a.turn) - b.radius / (0.5 + b.turn));
  for (const c of list) {
    if (out.length < n && out.every((o) => Math.abs(o.apex - c.apex) > 170)) {
      out.push(c);
    }
  }
  return out;
}

/* PEOPLE on the outside of it, in rows up the bank, and what they came with
 * behind them. */
function bank(B, C, G, R, c, n, tools) {
  const { person, take, free, flag, teams } = tools;
  const side = c.dir > 0 ? 0 : 1;
  const sg = side ? 1 : -1;
  const p = {};
  const len = Math.min(64, Math.max(30, (c.s1 - c.s0) * 0.8));
  const rows = 4;
  const at = (s) => Math.floor((((s % C.length) + C.length) % C.length) / C.step) % C.n;
  let left = n;
  for (let r = 0; r < rows; r += 1) {
    for (let q = -len / 2; q < len / 2 && left > 0; q += 1.05) {
      if (R.chance(0.34)) {
        continue;
      }
      const s = c.apex + q + R.range(-0.25, 0.25);
      pointAt(s, sg * (C.edge[side][at(s)] + 3.2 + r * 1.5 + R.range(-0.3, 0.3)), p);
      if (free(p.x, p.z, 0.6)) {
        person(p.x, G.floor(p.x, p.z), p.z, R.chance(0.35));
        left -= 1;
      }
    }
  }
  /* kept clear of trees, so they can see and be seen */
  for (let q = -len / 2 - 4; q <= len / 2 + 4; q += 6) {
    const s = c.apex + q;
    for (const o of [4, 9.5]) {
      pointAt(s, sg * (C.edge[side][at(s)] + o), p);
      B.clear.push([p.x, p.z]);
    }
  }
  for (let q = -len / 2; q <= len / 2; q += len / 3) {
    const s = c.apex + q;
    const e = [-4, -2, 0, 2, 4].map((o) => C.edge[side][at(s + o)]);
    pointAt(s, sg * (Math.max(...e) + 2.4), p);
    if (free(p.x, p.z, 1) && offRoad(C, p.x, p.z, 0.3)) {
      flag(p.x, G.floor(p.x, p.z), p.z, 5.2, teams[Math.floor(R.next() * teams.length)]);
    }
  }
  /* tents up the bank behind them */
  for (let q = -len / 2 + 4; q < len / 2; q += 9) {
    const s = c.apex + q + R.range(-1.5, 1.5);
    pointAt(s, sg * (C.edge[side][at(s)] + 14 + R.range(-1, 2)), p);
    const y = G.floor(p.x, p.z);
    if (!offRoad(C, p.x, p.z, 4.2) || !free(p.x, p.z, 3) || Math.abs(G.floor(p.x + 2, p.z) - y) > 0.9 || Math.abs(G.floor(p.x, p.z + 2) - y) > 0.9) {
      continue;
    }
    /* side on to the road, as whoever put it there could see out of it */
    const F = new Frame(B, p.x, p.z, p.hx * sg, p.hz * sg, y);
    const hue = TEAM[Math.floor(R.next() * TEAM.length)];
    if (R.chance(0.62)) {
      tent(F, hue, R.chance(0.5));
    } else {
      camper(F, hue, R.chance(0.6));
    }
    take(p.x - 3, p.z - 3.4, p.x + 3, p.z + 3.4);
  }
}

/* The marshals' hut before a corner, the corner's name on a board past it,
 * and 200 150 100 where the brakes are used in earnest. */
function manned(B, C, G, take, free, known) {
  const p = {};
  const at = (s) => Math.floor((((s % C.length) + C.length) % C.length) / C.step) % C.n;
  let last = '';
  C.corners.forEach((c, k) => {
    const side = c.dir > 0 ? 0 : 1;
    const sg = side ? 1 : -1;
    const before = C.corners[(k + C.corners.length - 1) % C.corners.length];
    const run = (c.s0 - before.s1 + C.length) % C.length;
    if (!known && c.radius < 100 && run > 24) {
      pointAt(c.s0 - 22, sg * (C.edge[side][at(c.s0 - 22)] + 2.6), p);
      if (free(p.x, p.z, 2)) {
        const y = G.floor(p.x, p.z);
        B.box('dhOrange', p.x - 0.9, y - 0.8, p.z - 0.9, p.x + 0.9, y + 2.3, p.z + 0.9, { name: 'marshal post' });
        B.box('dhWhite', p.x - 1.1, y + 2.3, p.z - 1.1, p.x + 1.1, y + 2.5, p.z + 1.1, { name: 'marshal post' });
        take(p.x - 1.4, p.z - 1.4, p.x + 1.4, p.z + 1.4);
      }
    }
    if (c.name && c.name !== last) {
      last = c.name;
      let s = c.s0 - 42;
      /* clear of the wall, and of what the wall does next */
      let off = known ? 1.9 : 1.5;
      pointAt(s, sg * (C.edge[side][at(s)] + off), p);
      for (let q = 0; known && q < 27 && ![-1.6, 1.6].every((o) => offRoad(C, p.x - p.hz * o, p.z + p.hx * o, 0.3) && squarely(C, p.x - p.hz * o, p.z + p.hx * o)); q += 1) {
        off = 1.9 + (q % 3) * 0.8;
        s = c.s0 - 42 + [0, -8, 8, -16, 16, -24, -32, -40, -48][Math.floor(q / 3)];
        pointAt(s, sg * (C.edge[side][at(s)] + off), p);
      }
      if (free(p.x, p.z, 1) && (!known || [-1.6, 1.6].every((o) => squarely(C, p.x - p.hz * o, p.z + p.hx * o)))) {
        B.names.push({ x: p.x, y: p.y + 2.35, z: p.z, w: 3.6, h: 0.9, hx: -p.hx, hz: -p.hz, text: c.name.toUpperCase() });
        for (const o of [-1.5, 1.5]) {
          B.post('dhMetal', p.x - p.hz * o + p.hx * 0.08, p.z + p.hx * o + p.hz * 0.08, p.y - 0.6, p.y + 2.7, 0.05, { name: 'corner board' });
        }
      }
    }
    if (c.radius < 62 && run > 190) {
      [200, 150, 100].forEach((m) => {
        const s = c.s0 - m + 14;
        pointAt(s, sg * (C.edge[side][at(s)] + 1.1), p);
        B.prints.push({ x: p.x, y: p.y + 1.75, z: p.z, w: 0.9, h: 1.3, print: `b${m}`, hx: -p.hx, hz: -p.hz, post: true });
        B.post('dhMetal', p.x + p.hx * 0.07, p.z + p.hz * 0.07, p.y - 0.4, p.y + 2.3, 0.05, { name: 'brake board' });
      });
    }
  });
}

/* WHAT THE CROWD HAS PAINTED ON THE ROAD, thickest where it sits. The words
 * are ./swept.js's, this many. */
const CHALKS = 16;
function chalk(B, C, R, list) {
  const put = (s, i) => {
    const h = C.half[Math.floor(s / C.step) % C.n];
    B.chalk.push({
      s, d: R.range(-0.45, 0.45) * h, w: R.range(3.8, 6), t: i % CHALKS, turn: R.range(-0.16, 0.16) + (R.chance(0.3) ? Math.PI : 0), c: R.chance(0.6) ? 0 : Math.floor(R.next() * 4),
    });
  };
  let i = 0;
  for (const c of list) {
    for (let k = 0; k < 12; k += 1) {
      put((c.s0 - 96 + k * 15 + R.range(-5, 5) + C.length) % C.length, i);
      i += 5;
    }
  }
}

/* THE CASTLE on its hill, over the long lap: a keep, a wall round it with a
 * way in, and what is left of a second tower. */
function castle(B, G, gaps, take, x, z) {
  const y = G.floor(x, z);
  const foot = y - 14;
  B.poly('dhStone', 'dhStoneDark', Array.from({ length: 20 }, (_, k) => {
    const a = (k / 20) * 2 * Math.PI;
    const r = 27 + 2.5 * Math.sin(a * 3);
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  }), foot, y + 1);
  for (let k = 0; k < 7; k += 1) {
    B.cap('dhStone', [x - 21 + k * 7, y - 6, z - 17], [x - 21 + k * 7, y - 6, z + 17], 6.9, { draw: false, name: 'castle hill', kind: 'wall' });
  }
  const t = y + 1;
  B.cyl('dhStone', [x, t, z], [x, t + 24, z], 5.6, 28, 5.2);
  B.cap('dhStone', [x, t, z], [x, t + 21, z], 5.2, { draw: false, name: 'castle keep', kind: 'wall' });
  B.cyl('dhStoneDark', [x, t + 24, z], [x, t + 25, z], 6.1, 28, 6.1);
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * 2 * Math.PI;
    B.box('dhStone', x + 5.6 * Math.cos(a) - 0.65, t + 25, z + 5.6 * Math.sin(a) - 0.65, x + 5.6 * Math.cos(a) + 0.65, t + 26.3, z + 5.6 * Math.sin(a) + 0.65, { name: 'castle' });
  }
  for (const [q, h] of [[7, 1.4], [13, 1.4], [18.5, 1.2]]) {
    B.box('dhWindow', x - 0.35, t + q, z + 5.1, x + 0.35, t + q + h, z + 5.62, { solid: false });
    B.box('dhWindow', x + 5.1, t + q + 1.6, z - 0.35, x + 5.62, t + q + 1.6 + h, z + 0.35, { solid: false });
  }
  /* the wall, broken down toward one end */
  for (const [x0, z0, x1, z1, h] of [[-20, -16, -18.4, 16, 6.5], [18.4, -16, 20, 9, 5.2], [-20, -17.6, 20, -16, 7], [-20, 16, -5, 17.6, 6.2], [4, 16, 15, 17.6, 4.4]]) {
    B.box('dhStone', x + x0, foot + 8, z + z0, x + x1, t + h, z + z1, { name: 'castle wall' });
    B.box('dhStoneDark', x + x0 - 0.12, t + h, z + z0 - 0.12, x + x1 + 0.12, t + h + 0.35, z + z1 + 0.12, { name: 'castle wall' });
  }
  B.box('dhStone', x - 5, t + 4.6, z + 15.9, x + 4, t + 6.6, z + 17.7, { name: 'castle gate' });
  B.cyl('dhStone', [x - 19, foot + 8, z + 16.8], [x - 19, t + 10.5, z + 16.8], 3.2, 18, 3);
  B.cap('dhStone', [x - 19, t - 4, z + 16.8], [x - 19, t + 7.6, z + 16.8], 2.9, { draw: false, name: 'castle tower', kind: 'wall' });
  B.cone('dhTileGrey', x - 19, t + 10.5, z + 16.8, 3.7, 4.6, 18);
  B.cap('dhStone', [x - 19, t + 8, z + 16.8], [x - 19, t + 13, z + 16.8], 1.7, { draw: false, name: 'castle tower', kind: 'wall' });
  gaps.push({ x: x - 0.5, z: z + 16.8, w: 7.5, h0: t + 0.3, h1: t + 4.3, along: 'x', name: 'Castle gate' });
  take(x - 28, z - 28, x + 28, z + 28);
}

/* Everything there is, for the circuit that is up. `tools` is
 * ./layout.js's: { gaps, person, take, free, flag, teams }. */
export function dressReal(B, C, set, R, G, tools) {
  B.spans = [];
  B.names = [];
  B.chalk = [];
  /* ./sights.js may have asked for some already */
  B.clear = B.clear || [];
  /* one that has been surveyed has its own of all this (./places.js) */
  const known = C.things.length > 0;
  if (!known) {
    for (const o of set.over) {
      bridge(B, C, tools.gaps, tools.take, o);
    }
    if (set.castle) {
      castle(B, G, tools.gaps, tools.take, set.castle.x, set.castle.z);
    }
  }
  const list = watched(C, set.banks || (C.length > 9000 ? 22 : 9), set.spots);
  const each = Math.floor(1900 / list.length);
  manned(B, C, G, tools.take, tools.free, known);
  for (const c of list) {
    bank(B, C, G, R, c, Math.min(110, each), tools);
  }
  /* nobody paints the road but on the long lap, where they have all night */
  if (!known || set.id === 'gteifel') {
    chalk(B, C, R, list);
  }
}
