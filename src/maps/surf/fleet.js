/*
 * fleet.js: who else is out there. Boats full of people in the channel, skis
 * going round, a line of surfers sat waiting, a ship off a bank nobody lives
 * near. They sit on the sea ./wave.js says there is, so a set lifts them as it
 * lifts a rider.
 *
 *   buildFleet(list, low, sell)   { group, frame(brk, t), hit(x, y, z), dispose }
 *
 * `list` is [{ kind, x, z, yaw, paint, roam }]: `kind` one of KINDS, `yaw` the
 * way its bow points (radians from +x toward +z), `paint` which of its colours,
 * `roam` { r, speed } for one that goes round and round about its place, `fly`
 * how high up it does it, for a gull. `still` with `fly` is one that hangs in
 * the air where it is, and `spin` how fast that turns (a rotor), radians a
 * second.
 *
 * `sell` is { list, art }, the partners shown here and their pictures, for the
 * `mark`s among them.
 *
 * And one that is not a boat: { kind: 'folk', people, at: [x, z] } is a crowd
 * seen from across the water (folkOf, below), `people` the place's own list,
 * `lean` for a crowd of so many that each is cut from less.
 *
 * FOR THE LATENCY RULE: one draw a kind and colour, however many there are,
 * and two looks at the sea for every fourth boat a frame.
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
import { cel } from '../city/vendored/core/toon.js';
import { Parts, block } from '../downhill/shape.js';
import { MARK, markCloth, markShape } from './marks.js';
import { skiGeometry } from './surfer.js';

const C = {
  white: 0xfff6e4, cream: 0xf3e3c0, dark: 0x23242f, glass: 0x2c3a52, wood: 0xb07a4a, deck: 0xd9c49a, steel: 0xb9bcc6, red: 0xe0402e, blue: 0x2f6fd0, navy: 0x24346a, teal: 0x1fa79a, yellow: 0xffc53d, orange: 0xff7f32, green: 0x3f9a58, pink: 0xf2679f, skin: 0xe0a273, skin2: 0xa8683f, hair: 0x1f1a22, grey: 0x8b8f9c,
};
const SHIRTS = [C.red, C.white, C.yellow, C.teal, C.orange, C.navy, C.pink, C.green];

/*
 * A hull, bow to +x, its waterline at nought. Cut across at stations from the
 * stern to the bow, each a keel, a chine and a rail; the sheer rises to the
 * bow, and the foot of the stem is cut back under it.
 */
function hull({
  L, B, up, down, side, band, inside, full = 0.5, rise = 0.5, floor = 0.35, n = 12,
}) {
  const g = new THREE.BufferGeometry();
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const quad = (a, b, d, e, hex) => {
    c.set(hex);
    for (const p of [a, b, d, a, d, e]) {
      pos.push(...p);
      col.push(c.r, c.g, c.b);
    }
  };
  const station = (i) => {
    const u = i / n;
    const x = (u - 0.5) * L;
    const t = Math.max(0, (u - full) / (1 - full));
    const b = (B / 2) * (0.9 + 0.1 * Math.min(1, u * 4)) * (1 - t ** 2.3) + 0.02;
    const sheer = up * (1 + rise * u * u);
    const keel = -down * (1 - Math.max(0, (u - 0.72) / 0.28) ** 2.2 * 1.6);
    const chine = -down * 0.2 + (sheer * 0.36) * Math.max(0, (u - 0.5) / 0.5) ** 2;
    return {
      x: x + t * t * 0.03 * L, b, sheer, keel: Math.min(keel, chine), chine, c: b * (0.86 - 0.3 * t),
    };
  };
  for (let i = 0; i < n; i += 1) {
    const p = station(i);
    const q = station(i + 1);
    for (const s of [1, -1]) {
      const pick = (a, b, d, e, hex) => (s > 0 ? quad(a, b, d, e, hex) : quad(b, a, e, d, hex));
      const rail = 0.76;
      const at = (r, k) => [r.x, r.chine + (r.sheer - r.chine) * k, s * (r.c + (r.b - r.c) * k)];
      pick([q.x, q.keel, 0], [p.x, p.keel, 0], [p.x, p.chine, s * p.c], [q.x, q.chine, s * q.c], side);
      pick(at(q, 0), at(p, 0), at(p, rail), at(q, rail), side);
      pick(at(q, rail), at(p, rail), at(p, 1), at(q, 1), band);
      /* the rail's own width, and the inside of it */
      const w = Math.min(0.16, p.b * 0.4);
      const v = Math.min(0.16, q.b * 0.4);
      pick([q.x, q.sheer, s * q.b], [p.x, p.sheer, s * p.b], [p.x, p.sheer, s * (p.b - w)], [q.x, q.sheer, s * (q.b - v)], C.white);
      pick([q.x, q.sheer, s * (q.b - v)], [p.x, p.sheer, s * (p.b - w)], [p.x, floor, s * (p.b - w)], [q.x, floor, s * (q.b - v)], inside);
      pick([q.x, floor, s * (q.b - v)], [p.x, floor, s * (p.b - w)], [p.x, floor, 0], [q.x, floor, 0], inside);
    }
  }
  const p = station(0);
  quad([p.x, p.keel, 0], [p.x, p.chine, -p.c], [p.x, p.sheer, -p.b], [p.x, p.sheer, 0], side);
  quad([p.x, p.sheer, 0], [p.x, p.sheer, p.b], [p.x, p.chine, p.c], [p.x, p.keel, 0], side);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  /* met along the length, so the side is a curve and not a row of boards */
  const nor = g.attributes.normal;
  const sum = new Map();
  const key = (i) => `${Math.round(pos[i * 3] * 50)},${Math.round(pos[i * 3 + 1] * 50)},${Math.round(pos[i * 3 + 2] * 50)}`;
  const faces = pos.length / 3;
  for (let i = 0; i < faces; i += 1) {
    const k = key(i);
    sum.set(k, [...(sum.get(k) || []), [nor.getX(i), nor.getY(i), nor.getZ(i)]]);
  }
  const out = new Float32Array(pos.length);
  for (let i = 0; i < faces; i += 1) {
    const me = [nor.getX(i), nor.getY(i), nor.getZ(i)];
    const v = [0, 0, 0];
    for (const o of sum.get(key(i))) {
      if (o[0] * me[0] + o[1] * me[1] + o[2] * me[2] > 0.72) {
        v[0] += o[0];
        v[1] += o[1];
        v[2] += o[2];
      }
    }
    const l = Math.hypot(...v) || 1;
    out.set([v[0] / l, v[1] / l, v[2] / l], i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(faces * 2), 2));
  return g;
}

/* Somebody aboard, stood or sat, looking the way `turn` says. */
function hand(P, x, y, z, turn, k, low, sat = false) {
  const shirt = SHIRTS[k % SHIRTS.length];
  const skin = k % 3 ? C.skin : C.skin2;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (a, h, b) => [x + a * c - b * s, y + h, z + a * s + b * c];
  const o = { round: low ? 5 : 8, along: 2, caps: low ? 1 : 2 };
  const hip = sat ? 0.42 : 0.86;
  if (sat) {
    for (const q of [-0.1, 0.1]) {
      P.tube(C.navy, [at(0, hip, q), at(0.4, hip + 0.02, q), at(0.44, 0.02, q)], [0.09, 0.075, 0.055], { ...o, along: 4 });
    }
  } else {
    for (const q of [-0.1, 0.1]) {
      P.tube(k % 2 ? C.navy : C.cream, [at(0, 0, q * 1.2), at(0, hip, q)], [0.06, 0.09], o);
    }
  }
  P.tube(shirt, [at(0, hip - 0.04, 0), at(0, hip + 0.3, 0), at(-0.01, hip + 0.58, 0)], [0.15, 0.18, 0.1], { ...o, along: 3 });
  const up = k % 4 === 1 && !sat;
  for (const q of [-1, 1]) {
    P.tube(skin, [at(0, hip + 0.52, q * 0.17), at(0.06, hip + (up ? 0.72 : 0.26), q * 0.26), at(up ? 0.04 : 0.22, hip + (up ? 0.98 : 0.24), q * (up ? 0.24 : 0.12))], [0.055, 0.045, 0.04], { ...o, along: 3 });
  }
  P.tube(skin, [at(0.01, hip + 0.64, 0), at(0.015, hip + 0.8, 0)], [0.075, 0.09], o);
  P.tube(k % 5 === 2 ? shirt : C.hair, [at(-0.02, hip + 0.8, 0), at(-0.015, hip + 0.88, 0)], [0.1, 0.075], o);
}

/* A surfboard, nose +x, stood on or carried. */
const board = (P, at, rot, hex) => {
  P.add(block(2.1, 0.07, 0.52, 0.03, hex), at, rot);
};

const KINDS = {
  /* The contest's mark, with the partners on it (./marks.js). It has its own
   * cloth, and is drawn as it is however far off: it is there to be read. */
  mark: { size: MARK, make: (paint, low) => markShape(low) },
  /* A ski and its driver, idling in the channel. */
  ski: { size: [3, 1.1, 1.8], make: (paint, low) => skiGeometry(low) },
  /* An open launch with a canopy, a dozen people and boards on the roof. */
  launch: {
    size: [8.4, 2.7, 3.1],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      const [side, band, roof] = [[C.white, C.blue, C.blue], [C.teal, C.white, C.yellow], [C.white, C.red, C.white]][paint % 3];
      P.add(hull({
        L: 8.4, B: 2.7, up: 0.95, down: 0.5, side, band, inside: C.deck, n: low ? 7 : 12,
      }));
      for (const [x, z] of [[-2.7, -1], [-2.7, 1], [0.6, -1], [0.6, 1]]) {
        P.tube(C.steel, [[x, 0.4, z], [x, 2.9, z * 0.96]], 0.04, { round: 5, along: 1 });
      }
      P.add(block(4, 0.12, 2.5, 0.05, roof), [-1.05, 2.95, 0]);
      board(P, [-1.2, 3.12, -0.5], [0.05, 0.05, 0.02], C.yellow);
      board(P, [-0.9, 3.2, 0.3], [-0.05, -0.08, 0.02], C.pink);
      P.add(block(0.6, 0.9, 0.9, 0.06, C.white), [0.1, 0.8, 0.45]);
      P.add(block(0.06, 0.5, 0.95, 0.02, C.glass), [0.45, 1.45, 0.45]);
      for (const z of [-0.45, 0.45]) {
        P.add(block(0.5, 0.95, 0.42, 0.08, C.dark), [-4.4, 0.75, z]);
      }
      const seats = [[-3, -0.8, 1], [-2.4, 0.85, 0], [-1.6, -0.9, 0], [-1.1, 0.8, 1], [-0.4, -0.85, 1], [1.2, 0.55, 0], [1.6, -0.5, 1], [2.3, 0.1, 0]];
      seats.forEach(([x, z, sat], i) => {
        if (!low || i % 2 === 0) {
          hand(P, x, 0.36, z, z > 0 ? 1.2 : -1.2, i + paint * 3, low, Boolean(sat));
        }
      });
      return P.bake();
    },
  },
  /* The long open boat of the old prints: eight men at the oars, their heads
   * down, a bow that stands up out of the sea and a sail's worth of wood in it. */
  wasen: {
    size: [11.4, 2.1, 1.9],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      const side = [0xd8a462, 0xc58a4c, 0xe0b678][paint % 3];
      P.add(hull({
        L: 11.4, B: 2.1, up: 0.62, down: 0.4, side, band: 0x7a4a2a, inside: 0xb98450, floor: 0.12, n: low ? 8 : 14, rise: 1.9, full: 0.34,
      }));
      /* the beams across her, their ends proud of the side */
      for (const x of [-3.7, -1.9, -0.1, 1.7]) {
        P.add(block(0.16, 0.1, 2.3, 0.03, 0x7a4a2a), [x, 0.66 + Math.max(0, x) * 0.05, 0]);
      }
      const coat = [C.navy, 0x2f5d9c, 0x24346a];
      for (let i = 0; i < 4; i += 1) {
        for (const s of [-1, 1]) {
          const x = -4 + i * 1.8;
          if (low && (i + (s > 0 ? 1 : 0)) % 2) {
            continue;
          }
          const o = { round: low ? 5 : 8, along: 3, caps: low ? 1 : 2 };
          /* bent over the oar */
          P.tube(coat[(i + (s > 0 ? 1 : 0)) % 3], [[x, 0.4, s * 0.42], [x + 0.06, 0.78, s * 0.42], [x + 0.34, 1.06, s * 0.42]], [0.19, 0.2, 0.12], o);
          P.tube(C.skin, [[x + 0.36, 1.08, s * 0.42], [x + 0.46, 1.24, s * 0.42]], [0.08, 0.1], { ...o, along: 1 });
          P.tube(i % 2 ? C.white : C.hair, [[x + 0.42, 1.24, s * 0.42], [x + 0.46, 1.32, s * 0.42]], [0.105, 0.07], { ...o, along: 1 });
          P.tube(C.skin, [[x + 0.3, 1, s * 0.52], [x + 0.62, 0.92, s * 0.62], [x + 0.86, 0.9, s * 0.72]], [0.055, 0.045, 0.04], { ...o, along: 2 });
          P.tube(0x8a5a32, [[x + 0.8, 1, s * 0.34], [x + 0.5, 0.6, s * 1.4], [x - 0.3, -0.14, s * 3.3]], [0.035, 0.04, 0.07], { round: 5, along: 3, flat: 0.6 });
        }
      }
      hand(P, -5, 0.32, 0, 0, 1 + paint, low);
      P.tube(0x8a5a32, [[-4.6, 1.35, 0.2], [-6.2, 0.7, 0.35], [-8.2, -0.3, 0.5]], [0.04, 0.05, 0.1], { round: 5, along: 2, flat: 0.5 });
      return P.bake();
    },
  },
  /* A sport fisher: a cabin, a flying bridge, and outriggers. */
  cruiser: {
    size: [13, 4.2, 5.4],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      const band = [C.navy, C.red, C.teal][paint % 3];
      P.add(hull({
        L: 13, B: 4.2, up: 1.5, down: 0.9, side: C.white, band, inside: C.deck, floor: 0.7, n: low ? 8 : 14, rise: 0.7,
      }));
      P.add(block(5.4, 1.5, 3.1, 0.2, C.white), [0.4, 2.2, 0]);
      P.add(block(5.5, 0.55, 3.14, 0.06, C.glass), [0.5, 2.45, 0]);
      P.add(block(3.6, 0.16, 2.9, 0.06, C.white), [-0.2, 3.02, 0]);
      P.add(block(0.5, 0.8, 2.3, 0.1, C.white), [1.3, 3.45, 0]);
      for (const [x, z] of [[-1.7, -1.2], [-1.7, 1.2], [1.1, -1.2], [1.1, 1.2]]) {
        P.tube(C.steel, [[x, 3, z], [x, 4.95, z]], 0.045, { round: 5, along: 1 });
      }
      P.add(block(3.4, 0.12, 2.7, 0.05, band), [-0.3, 5, 0]);
      for (const z of [-1, 1]) {
        P.tube(C.steel, [[-0.4, 1.6, z * 2], [-2.6, 6.4, z * 3.6]], 0.035, { round: 5, along: 1 });
      }
      P.tube(C.steel, [[5.8, 1.9, 0], [6.1, 3.1, 0]], 0.03, { round: 4, along: 1 });
      [[-4.6, 0.9], [-4, -0.9], [-3.2, 0.3]].forEach(([x, z], i) => hand(P, x, 0.72, z, i ? 2.4 : 1.4, i + paint, low));
      [[-0.9, 0.5], [0.4, -0.4]].forEach(([x, z], i) => hand(P, x, 3.1, z, 0.6, i + 4 + paint, low));
      return P.bake();
    },
  },
  /* A gull on the wind: `fly` in its list is how high. */
  gull: {
    size: [0.1, 0.1, 0.1],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      P.tube(C.white, [[-0.36, 0, 0], [-0.05, 0, 0], [0.22, 0.02, 0], [0.34, 0.03, 0]], [0.03, 0.1, 0.085, 0.03], { round: 7, along: 5 });
      P.tube(C.yellow, [[0.33, 0.03, 0], [0.42, 0.01, 0]], [0.025, 0.01], { round: 4, along: 1 });
      for (const z of [-1, 1]) {
        P.tube(paint % 2 ? C.grey : C.steel, [[0.04, 0.04, z * 0.05], [0.12, 0.2, z * 0.42], [-0.02, 0.12, z * 0.78]], [0.11, 0.1, 0.06], { round: 6, along: 5, flat: 0.22 });
        P.tube(C.dark, [[-0.02, 0.12, z * 0.78], [-0.12, 0.04, z * 0.98]], [0.055, 0.012], { round: 5, along: 2, flat: 0.3 });
      }
      return P.bake();
    },
  },
  /* What brings everybody to a bank with no harbour near it. */
  ship: {
    size: [34, 8, 13],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      P.add(hull({
        L: 34, B: 8, up: 3, down: 1.8, side: paint % 2 ? C.navy : C.red, band: C.white, inside: C.deck, floor: 2.1, n: low ? 10 : 18, rise: 0.75, full: 0.62,
      }));
      P.add(block(10, 2.6, 6.2, 0.2, C.white), [4, 3.5, 0]);
      P.add(block(7.4, 2.4, 5.6, 0.2, C.white), [4.6, 6, 0]);
      P.add(block(7.5, 0.9, 5.64, 0.06, C.glass), [4.7, 6.35, 0]);
      P.add(block(8.4, 0.2, 6.2, 0.08, C.white), [4.4, 7.3, 0]);
      for (let i = 0; i < 4; i += 1) {
        P.add(block(0.8, 0.8, 6.24, 0.1, C.glass), [0.6 + i * 2.2, 3.8, 0]);
      }
      P.tube(C.white, [[3.2, 7.4, 0], [3, 12.4, 0]], [0.3, 0.12], { round: 7, along: 1 });
      P.add(block(0.2, 0.35, 2.6, 0.05, C.white), [3.1, 10.6, 0]);
      P.add(block(1.6, 1.9, 1.4, 0.2, C.orange), [0.2, 8.3, 0]);
      /* the crane, and a ski slung on the deck under it */
      P.tube(C.yellow, [[-9, 2.2, 1.6], [-9, 6.4, 1.6]], 0.28, { round: 8, along: 1 });
      P.tube(C.yellow, [[-9, 6.2, 1.6], [-13.4, 9.2, -1.8]], [0.24, 0.13], { round: 7, along: 1 });
      P.tube(C.dark, [[-13.3, 9.1, -1.7], [-13.3, 4, -1.7]], 0.03, { round: 4, along: 1 });
      P.add(block(2.8, 0.7, 1, 0.2, C.yellow), [-13.2, 3.1, -1.7]);
      P.add(block(2.8, 0.7, 1, 0.2, C.teal), [-12.4, 2.6, 1.5]);
      for (let i = 0; i < 12; i += 1) {
        for (const z of [-3.7, 3.7]) {
          P.tube(C.white, [[-15.6 + i * 2.6, 2.9, z], [-15.6 + i * 2.6, 4, z]], 0.035, { round: 4, along: 1 });
        }
      }
      for (let i = 0; i < (low ? 4 : 9); i += 1) {
        hand(P, -7.5 + i * 1.05, 2.15, i % 2 ? 3 : -3, i % 2 ? 1.6 : -1.6, i, low);
      }
      return P.bake();
    },
  },
  /* A rubber boat with a wheel in the middle and a lens over the bow: what
   * gets round a cape in the dark and in past the rocks. */
  rib: {
    size: [6, 2.5, 2.2],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      const [tube, trim] = [[C.grey, C.orange], [C.orange, C.dark], [C.dark, C.yellow]][paint % 3];
      const o = { round: low ? 6 : 10, along: 8, caps: 2 };
      for (const s of [-1, 1]) {
        P.tube(tube, [[-3, 0.42, s * 0.98], [-0.6, 0.42, s * 1], [1.5, 0.52, s * 0.78], [2.6, 0.72, s * 0.3], [2.95, 0.8, 0]], [0.24, 0.27, 0.26, 0.24, 0.2], o);
        P.tube(trim, [[-2.6, 0.7, s * 1], [0.8, 0.71, s * 0.96]], 0.03, { round: 4, along: 1 });
      }
      P.add(hull({
        L: 5.4, B: 1.7, up: 0.4, down: 0.42, side: C.white, band: C.white, inside: C.grey, floor: 0.24, n: low ? 6 : 10,
      }));
      P.add(block(0.55, 0.85, 0.75, 0.08, C.white), [-0.3, 0.72, 0]);
      P.add(block(0.05, 0.4, 0.7, 0.02, C.glass), [-0.02, 1.3, 0]);
      P.add(block(0.75, 0.42, 0.6, 0.08, C.dark), [-1.25, 0.5, 0]);
      P.add(block(0.5, 1.05, 0.44, 0.1, C.dark), [-3, 0.95, 0]);
      for (const s of [-1, 1]) {
        P.tube(C.steel, [[-2.5, 0.6, s * 0.8], [-2.4, 2, s * 0.72], [-2.4, 2.1, 0]], 0.035, { round: 5, along: 3 });
      }
      hand(P, -0.95, 0.26, 0, 0, 3 + paint, low);
      hand(P, 1.2, 0.26, 0.1, 0.4, 5 + paint, low, true);
      P.tube(C.dark, [[1.45, 1.1, 0.25], [1.95, 1.12, 0.42]], [0.07, 0.09], { round: 7, along: 1 });
      return P.bake();
    },
  },
  /* A helicopter, filming: it flies, so give it `fly` and `still` (below). Its
   * blades are a kind of their own, for they are all of it that turns: put a
   * `rotor` at the same place with a `spin`. */
  heli: {
    size: [9.6, 2.2, 2.9],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      const hex = [C.red, C.yellow, C.navy, C.white][paint % 4];
      const o = { round: low ? 8 : 14, along: low ? 5 : 9, caps: 2 };
      P.tube(hex, [[-1.7, 1.5, 0], [-0.9, 1.45, 0], [0.4, 1.35, 0], [1.6, 1.15, 0], [2.3, 1, 0]], [0.42, 0.86, 1, 0.78, 0.2], o);
      P.tube(C.glass, [[0.5, 1.56, 0], [1.3, 1.42, 0], [1.95, 1.2, 0]], [0.93, 0.8, 0.42], o);
      P.tube(hex, [[-1.2, 1.72, 0], [-3.4, 1.86, 0], [-5.8, 2.06, 0]], [0.36, 0.2, 0.11], { ...o, along: 3 });
      P.add(block(0.75, 1.5, 0.08, 0.03, C.white), [-5.7, 2.35, 0], [0, 0, 0.35]);
      P.add(block(0.5, 0.07, 1.6, 0.03, C.white), [-5, 2.02, 0]);
      P.add(block(0.1, 1.3, 0.1, 0.03, C.dark), [-5.8, 2.1, 0.16], [0.5, 0, 0.6]);
      P.add(block(1.5, 0.4, 0.7, 0.12, hex), [-0.4, 2.36, 0]);
      P.tube(C.steel, [[-0.3, 2.4, 0], [-0.3, 2.86, 0]], 0.08, { round: 6, along: 1 });
      for (const s of [-1, 1]) {
        P.tube(C.steel, [[-1.7, 0.06, s * 1], [1.5, 0.06, s * 1], [1.95, 0.22, s * 1]], 0.055, { round: 6, along: 3 });
        for (const u of [-0.8, 0.8]) {
          P.tube(C.steel, [[u, 0.06, s * 1], [u, 0.7, s * 0.55]], 0.045, { round: 5, along: 1 });
        }
      }
      /* the lens, in a ball under its chin */
      P.tube(C.dark, [[1.75, 0.62, 0], [1.75, 0.36, 0], [1.75, 0.14, 0]], [0.16, 0.27, 0.14], { round: 8, along: 3, caps: 1 });
      return P.bake();
    },
  },
  rotor: {
    size: [0.1, 0.1, 0.1],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        P.add(block(4.5, 0.05, 0.24, 0.02, C.dark), [Math.cos(a) * 2.35, 2.86, -Math.sin(a) * 2.35], [0, a, 0]);
        P.add(block(0.5, 0.06, 0.25, 0.02, C.yellow), [Math.cos(a) * 4.5, 2.86, -Math.sin(a) * 4.5], [0, a, 0]);
      }
      return P.bake();
    },
  },
  /* Somebody sat up on their board, waiting for one. */
  sitter: {
    size: [2.2, 0.8, 1.2],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      const hex = [C.yellow, C.white, C.pink, C.teal, C.orange, C.red][paint % 6];
      P.add(block(2.3, 0.09, 0.56, 0.04, hex), [0.1, 0.02, 0], [0, 0, 0.09]);
      const o = { round: low ? 5 : 8, along: 3, caps: 2 };
      for (const s of [-1, 1]) {
        P.tube(C.dark, [[-0.2, 0.12, s * 0.12], [0.12, 0.06, s * 0.36], [0.06, -0.34, s * 0.4]], [0.09, 0.075, 0.05], o);
        P.tube(C.dark, [[-0.2, 0.6, s * 0.18], [-0.02, 0.36, s * 0.28], [0.2, 0.2, s * 0.18]], [0.06, 0.05, 0.04], o);
      }
      P.tube(paint % 2 ? C.dark : hex, [[-0.22, 0.06, 0], [-0.24, 0.4, 0], [-0.2, 0.68, 0]], [0.15, 0.17, 0.1], o);
      P.tube(paint % 3 ? C.skin : C.skin2, [[-0.18, 0.72, 0], [-0.16, 0.9, 0]], [0.07, 0.09], { ...o, along: 2 });
      P.tube(C.hair, [[-0.2, 0.9, 0], [-0.2, 0.98, 0]], [0.1, 0.075], { ...o, along: 1 });
      return P.bake();
    },
  },
  /* The one thing on a chart of nothing: a steel mark as tall as a house, a
   * bell in the cage of it and a lamp on top, and whoever has hauled out on
   * the float, because there is nowhere else to. */
  bell: {
    size: [4.6, 4.6, 8.4],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      /* a drum with a flat top: a tube's ends are round */
      const drum = (hex, y0, r0, y1, r1) => {
        const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, low ? 12 : 22);
        const c = new THREE.Color(hex);
        g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
        P.add(g, [0, (y0 + y1) / 2, 0]);
      };
      drum(C.dark, -1.6, 1.5, 0.3, 2.15);
      drum(C.red, 0.3, 2.3, 0.92, 2.3);
      drum(C.grey, 0.92, 2.12, 1.02, 2.12);
      const leg = (i, y0, r0, y1, r1, w, hex) => {
        const a = (i / 4) * Math.PI * 2 + 0.6;
        P.tube(hex, [[Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(a) * r1, y1, Math.sin(a) * r1]], w, { round: 5, along: 1 });
      };
      for (let i = 0; i < 4; i += 1) {
        leg(i, 1, 1.5, 6.2, 0.62, 0.09, C.steel);
        /* the hammers, hung outside the bell so any sea at all rings it */
        leg(i + 0.5, 3.5, 0.62, 2.9, 0.72, 0.075, C.dark);
      }
      for (const [y, r] of [[2.4, 1.24], [4.2, 0.95], [6.1, 0.64]]) {
        const n = low ? 6 : 10;
        P.tube(C.steel, Array.from({ length: n + 1 }, (_, k) => [Math.cos((k / n) * Math.PI * 2) * r, y, Math.sin((k / n) * Math.PI * 2) * r]), 0.05, { round: 4, along: n });
      }
      P.tube(C.wood, [[0, 2.55, 0], [0, 2.75, 0], [0, 3.3, 0], [0, 3.6, 0]], [0.58, 0.48, 0.36, 0.12], { round: low ? 8 : 14, along: 4, caps: 2 });
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2 + 0.6 + Math.PI / 4;
        P.add(block(0.06, 1.3, 1.15, 0.02, i % 2 ? C.red : C.navy), [Math.cos(a) * 0.74, 5.2, Math.sin(a) * 0.74], [0, -a, 0.14]);
      }
      P.tube(C.steel, [[0, 6.1, 0], [0, 7.1, 0]], 0.1, { round: 6, along: 1 });
      P.tube(C.yellow, [[0, 7.05, 0], [0, 7.6, 0]], [0.24, 0.2], { round: 8, along: 1, caps: 2 });
      /* the lodgers */
      const lion = (a, r, turn, hex, k) => {
        const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
        const [c, q] = [Math.cos(turn) * k, Math.sin(turn) * k];
        const at = (u, y, v) => [x + u * c - v * q, 1.02 + y * k, z + u * q + v * c];
        P.tube(hex, [at(-1.25, 0.08, 0), at(-0.7, 0.22, 0), at(0.05, 0.34, 0), at(0.5, 0.62, 0), at(0.68, 1.02, 0), at(0.86, 1.22, 0), at(1.12, 1.3, 0)], [0.05, 0.22, 0.34, 0.27, 0.17, 0.15, 0.06], { round: low ? 6 : 10, along: low ? 6 : 12, caps: 2 });
        for (const s of [-1, 1]) {
          P.tube(hex, [at(0.38, 0.4, s * 0.2), at(0.42, 0.06, s * 0.5), at(0.3, 0.03, s * 0.78)], [0.13, 0.1, 0.03], { round: 5, along: 3, flat: 0.4 });
          P.tube(hex, [at(-1.15, 0.08, 0), at(-1.5, 0.05, s * 0.2)], [0.07, 0.03], { round: 4, along: 1, flat: 0.4 });
        }
      };
      lion(0.2, 1.5, 1.4, 0x6b452f, 1);
      lion(2.3, 1.45, 3.7, 0x4c3226, 1.12);
      lion(4.2, 1.55, 5.4, 0x845a3c, 0.86);
      return P.bake();
    },
  },
  /* A raft of kelp: a forest's worth of stalk off the rock under it, laid
   * over on the top of the water the way the swell goes. */
  kelp: {
    size: [11, 7, 0.2],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      const n = low ? 14 : 34;
      const hue = [0x6d5a22, 0x8a7430, 0x54491f, 0xa08a3c];
      const r = (i, k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233 + paint * 5.1) * 43758.5453) % 1;
      for (let i = 0; i < n; i += 1) {
        const x = (r(i, 1) - 0.5) * 9;
        const z = (r(i, 2) - 0.5) * 6 * Math.sqrt(Math.max(0.05, 1 - (x / 5.2) ** 2));
        const l = 1.3 + 2.2 * r(i, 3);
        const b = (r(i, 4) - 0.5) * 1.5;
        const y = 0.02 + 0.05 * r(i, 5);
        P.tube(hue[i % 4], [[x, y, z], [x + l * 0.35, y + 0.05, z + b * 0.3], [x + l * 0.7, y + 0.03, z + b * 0.4], [x + l, y - 0.06, z + b]], [0.05, 0.2, 0.26, 0.03], { round: 4, along: low ? 3 : 5, flat: 0.18 });
        if (i % 2 === 0) {
          P.tube(hue[3], [[x - 0.1, y + 0.02, z], [x + 0.12, y + 0.08, z]], [0.07, 0.1], { round: 5, along: 1, caps: 2 });
        }
      }
      return P.bake();
    },
  },
  /* A mark over the shallowest of it: a red bell buoy on its float. */
  buoy: {
    size: [2.6, 2.6, 5.6],
    make(paint, low) {
      const P = new Parts(low ? 0.6 : 1);
      P.tube(C.red, [[0, -0.5, 0], [0, 0.55, 0]], [1.3, 1.2], { round: low ? 10 : 20, along: 1, caps: 2 });
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        P.tube(C.red, [[Math.cos(a) * 1, 0.5, Math.sin(a) * 1], [Math.cos(a) * 0.32, 4.2, Math.sin(a) * 0.32]], 0.07, { round: 5, along: 1 });
      }
      P.tube(C.steel, [[0, 2.3, 0], [0, 3, 0]], [0.46, 0.2], { round: 12, along: 2 });
      P.add(block(0.9, 0.7, 0.9, 0.08, C.red), [0, 4.4, 0]);
      P.tube(C.yellow, [[0, 4.8, 0], [0, 5.3, 0]], 0.14, { round: 8, along: 1 });
      return P.bake();
    },
  },
};

/*
 * THE SAME THING FROM ACROSS THE BAY: every point of it goes to the middle of
 * the points that share its square of `cell` metres, and what is left with no
 * width is dropped. A boat's cleats and fingers go and its shape and its
 * colours stay, because a square's points are kept apart by their colour. Made
 * once at the load, from whatever the kind above drew.
 */
function coarse(g, cell) {
  const P = g.attributes.position;
  const N = g.attributes.normal;
  const K = g.attributes.color;
  /* a square by its number and not its name: names were most of the time a
   * fleet took to make */
  const mid = new Map();
  const out = [];
  const of = [];
  const at = (v) => Math.round(v / cell) + 4096;
  for (let i = 0; i < P.count; i += 1) {
    const x = P.getX(i);
    const y = P.getY(i);
    const z = P.getZ(i);
    const n = (at(x) * 8192 + at(y)) * 8192 + at(z);
    let m = mid.get(n);
    if (!m) {
      m = { x: 0, y: 0, z: 0, n: 0, of: new Map() };
      mid.set(n, m);
    }
    m.x += x;
    m.y += y;
    m.z += z;
    m.n += 1;
    const c = [K.getX(i), K.getY(i), K.getZ(i)];
    const key = (Math.round(c[0] * 100) * 1024 + Math.round(c[1] * 100)) * 1024 + Math.round(c[2] * 100);
    let v = m.of.get(key);
    if (!v) {
      v = { i: out.length, m, x: 0, y: 0, z: 0, c };
      out.push(v);
      m.of.set(key, v);
    }
    v.x += N.getX(i);
    v.y += N.getY(i);
    v.z += N.getZ(i);
    of.push(v);
  }
  const idx = [];
  const had = new Set();
  const G = g.index;
  const n = G ? G.count : P.count;
  const many = out.length;
  for (let t = 0; t < n; t += 3) {
    const a = of[G ? G.getX(t) : t];
    const b = of[G ? G.getX(t + 1) : t + 1];
    const c = of[G ? G.getX(t + 2) : t + 2];
    if (a.m === b.m || b.m === c.m || c.m === a.m) {
      continue;
    }
    const lo = Math.min(a.i, b.i, c.i);
    const hi = Math.max(a.i, b.i, c.i);
    const key = (lo * many + (a.i + b.i + c.i - lo - hi)) * many + hi;
    if (!had.has(key)) {
      had.add(key);
      idx.push(a.i, b.i, c.i);
    }
  }
  const pos = new Float32Array(out.length * 3);
  const nor = new Float32Array(out.length * 3);
  const col = new Float32Array(out.length * 3);
  for (const v of out) {
    const l = Math.hypot(v.x, v.y, v.z) || 1;
    pos.set([v.m.x / v.m.n, v.m.y / v.m.n, v.m.z / v.m.n], v.i * 3);
    nor.set([v.x / l, v.y / l, v.z / l], v.i * 3);
    col.set(v.c, v.i * 3);
  }
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  f.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  f.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (g.attributes.uv) {
    f.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(out.length * 2), 2));
  }
  f.setIndex(idx);
  return f;
}

/*
 * A CROWD ACROSS THE WATER. The crowd (../downhill/crowd.js) is drawn within
 * a few squares of the lens and nowhere else, and five hundred people along a
 * cliff are what some of these places are from the sea. So past there each of
 * the same people is drawn once more, plain and small: one draw a stretch of
 * them, so a stretch behind the lens is not sent, nothing moved from frame to
 * frame, and the shader folds away whoever is near enough for the other to
 * have them. They thicken a little with the distance, or a person across the
 * bay is thinner than a pixel. Nobody here is nearer than sixty metres, so
 * nobody is more than a turned post with a coat, a face and hair: forty odd
 * triangles, where they had a hundred and sixty.
 */
const STRETCH = 170;
function folkShape(low) {
  const n = low ? 4 : 5;
  const pos = [];
  const nor = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  const turned = (hex, rings) => {
    c.set(hex);
    const from = pos.length / 3;
    for (const [y, r, up] of rings) {
      for (let i = 0; i < n; i += 1) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        nor.push(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let k = 0; k + 1 < rings.length; k += 1) {
      for (let i = 0; i < n; i += 1) {
        const a = from + k * n + i;
        const b = from + k * n + ((i + 1) % n);
        idx.push(a, a + n, b, b, a + n, b + n);
      }
    }
    return from + (rings.length - 1) * n;
  };
  turned(0x2b3350, [[0, 0.13, 0], [0.84, 0.17, 0]]);
  turned(0xffffff, [[0.78, 0.2, 0], [1.2, 0.225, 0.1], [1.47, 0.1, 0.7]]);
  turned(C.skin, [[1.45, 0.085, 0], [1.66, 0.11, 0.1]]);
  const top = turned(C.hair, [[1.62, 0.125, 0.2], [1.78, 0.07, 0.8]]);
  for (let i = 1; i + 1 < n; i += 1) {
    idx.push(top, top + i + 1, top + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

function folkOf(lists, low) {
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function surfFolk(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <color_vertex>', `
        vColor = vec3( color );
        #ifdef USE_INSTANCING_COLOR
          if ( color.r > 0.98 && color.b > 0.98 ) vColor = instanceColor;
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float dhOff = distance( instanceMatrix[ 3 ].xz, cameraPosition.xz );
          transformed *= step( ${low ? '30.0' : '62.0'}, dhOff );
          transformed.xz *= clamp( dhOff / 200.0, 1.0, 1.9 );
        #endif`);
  };
  mat.customProgramCacheKey = () => 'surfFolk';
  const shape = folkShape(low);
  const M = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const size = new THREE.Vector3();
  const c = new THREE.Color();
  const stretches = new Map();
  for (const { people, at = [0, 0] } of lists) {
    for (const p of people) {
      const k = `${Math.floor(p.x / STRETCH)},${Math.floor(p.z / STRETCH)}`;
      if (!stretches.has(k)) {
        stretches.set(k, []);
      }
      stretches.get(k).push({ p, at });
    }
  }
  const all = [...stretches.values()].map((list) => {
    const m = new THREE.InstancedMesh(shape, mat, list.length);
    m.name = 'folk';
    m.castShadow = false;
    m.receiveShadow = false;
    list.forEach(({ p, at }, i) => {
      const h = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1;
      q.setFromAxisAngle(up, Math.atan2(-(at[1] - p.z), at[0] - p.x) + h - 0.5);
      const k = 0.92 + 0.16 * ((h * 7) % 1);
      m.setMatrixAt(i, M.compose(pos.set(p.x, p.y, p.z), q, size.set(k, k, k)));
      m.setColorAt(i, c.set(SHIRTS[Math.floor(h * 97) % SHIRTS.length]));
    });
    /* what three culls it by, and a little for how they thicken */
    m.computeBoundingSphere();
    m.boundingSphere.radius += 1;
    return m;
  });
  return { all, shape, mat };
}

export function buildFleet(all0, low = false, sell = undefined) {
  const list = all0.filter((b) => b.kind !== 'folk');
  const crowds = all0.filter((b) => b.kind === 'folk' && b.people.length);
  const folk = crowds.length ? folkOf(crowds, low) : null;
  const group = new THREE.Group();
  group.name = 'fleet';
  if (folk) {
    group.add(...folk.all);
  }
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  const boats = list.map((b, i) => ({
    ...b, paint: b.paint || 0, i, at: [b.x, 0, b.z], yaw: b.yaw || 0, size: KINDS[b.kind].size, m: new THREE.Matrix4(), inv: new THREE.Matrix4(),
  }));
  const kinds = new Map();
  for (const b of boats) {
    const k = `${b.kind}:${b.paint}`;
    if (!kinds.has(k)) {
      kinds.set(k, []);
    }
    kinds.get(k).push(b);
  }
  /* Each kind twice: as it is, and as it is from a way off (`coarse`). Which
   * of the two a boat is in, and whether it is sent at all, is asked once a
   * picture, of the lens it is drawn through. */
  const meshes = [];
  let cloth = null;
  for (const [k, all] of kinds) {
    const whole = KINDS[all[0].kind].make(all[0].paint, low);
    whole.computeBoundingSphere();
    const r = whole.boundingSphere.radius;
    const read = all[0].kind === 'mark';
    if (read) {
      cloth = markCloth(sell, low);
    }
    const [near, far] = (read ? [whole] : [whole, coarse(whole, r / (low ? 9 : 13))]).map((g, i) => {
      const m = new THREE.InstancedMesh(g, read ? cloth.mat : mat, all.length);
      m.name = `fleet:${k}${i ? ':far' : ''}`;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      group.add(m);
      return m;
    });
    meshes.push({
      near, far, all, r: r + whole.boundingSphere.center.length(), past: read ? Infinity : (low ? 12 : 20) * r + 15,
    });
  }
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const big = new THREE.Vector3(1.4, 1.4, 1.4);
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  const z = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  /* the sea's height there, with the little it moves between the waves */
  const top = (brk, a, b, t, i) => {
    const D = brk.depth(a, 0, b, t);
    return Math.max(-2, D.top) + 0.13 * Math.sin(t * 1.1 + a * 0.13 + i) + 0.09 * Math.sin(t * 1.7 + b * 0.17);
  };
  let tick = 0;
  /*
   * SHY: while the surf game has the lens. It goes with whoever it is filming,
   * and where that is it looks at them, so now and then it came up to one of
   * the near marks with its nose on the page: a whole screen of half a word,
   * behind the results more often than not. So a mark goes down under the
   * water as the lens comes to it, and is up again when it is by. Not for a
   * quad: what it can fly into has to be there to be seen. How near is by how
   * big it is in the picture: a film has long lenses in it, and one sixty
   * metres off filled that as well.
   */
  const SHY = [12, 21];
  const STEEP = [0.26, 0.55];
  const WIDE = Math.tan(35 * Math.PI / 180);
  let shy = false;
  const frame = (brk, t, lens) => {
    tick += 1;
    const eye = shy && lens ? lens.position : null;
    const near = eye ? Math.tan(lens.fov * Math.PI / 360) / WIDE : 1;
    for (const { all } of meshes) {
      for (const b of all) {
        let { yaw } = b;
        let px = b.x;
        let pz = b.z;
        if (b.roam) {
          /* a figure of eight, so it is seen from both sides */
          const a = (t * b.roam.speed) / b.roam.r + b.i * 1.7;
          px += Math.sin(a) * b.roam.r;
          pz += Math.sin(a * 2) * b.roam.r * 0.45;
          yaw = Math.atan2(Math.cos(a * 2) * 0.9, Math.cos(a));
        } else if (b.still) {
          /* what hangs in the air over one place: only its blades go round */
          yaw += t * (b.spin || 0);
        } else {
          yaw += 0.1 * Math.sin(t * 0.21 + b.i * 2.1);
        }
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const l = b.size[0] * 0.4;
        /* the sea is asked for each boat every fourth frame, and the boat
         * goes after what it said: a hull is heavy */
        if ((tick + b.i) % (b.close ? 2 : 4) === 0 || b.h0 === undefined || Math.abs(t - b.t) > 0.5) {
          b.w0 = top(brk, px + c * l, pz + s * l, t, b.i);
          b.w1 = top(brk, px - c * l, pz - s * l, t, b.i);
          if (b.h0 === undefined || Math.abs(t - b.t) > 0.5) {
            b.h0 = b.w0;
            b.h1 = b.w1;
          }
          b.t = t;
        }
        /*
         * CLOSE: a mark that stands where the wave is ridden, for the partners
         * on the far ones were never in the picture of anybody surfing. Thirty
         * metres on from where the rider is as the crest comes to it, so it is
         * read ahead of them for a few seconds and is over the back before they
         * are there; and light, for a face ten metres high is under it and gone
         * in a second, and what goes after that slowly goes through it.
         */
        const quick = b.close ? 0.5 : 0.2;
        b.h0 += (b.w0 - b.h0) * quick;
        b.h1 += (b.w1 - b.h1) * quick;
        const [h0, h1] = b.still ? [0, 0] : [b.h0, b.h1];
        const roll = b.still ? 0 : 0.05 * Math.sin(t * 0.9 + b.i * 1.3);
        x.set(c * 2 * l, h0 - h1, s * 2 * l).normalize();
        z.set(-s, roll, c).normalize();
        y.crossVectors(z, x).normalize();
        z.crossVectors(x, y);
        basis.makeBasis(x, y, z);
        q.setFromRotationMatrix(basis);
        pos.set(px, b.fly ? b.fly + (b.still ? 0.6 * Math.sin(t * 0.5) : Math.sin(t * 0.4 + b.i)) : (h0 + h1) / 2, pz);
        if (eye && b.kind === 'mark') {
          /* and one the face has got to ducks under it, as anything moored
           * there does: it stood out of the wall beside whoever was riding it,
           * over on its side, and was read long before that or not at all */
          const u = Math.max(0, Math.min(1, Math.max((SHY[1] - Math.hypot(px - eye.x, pz - eye.z) * near) / (SHY[1] - SHY[0]), (Math.abs(h0 - h1) / (2 * l) - STEEP[0]) / (STEEP[1] - STEEP[0]))));
          pos.y -= u * u * (3 - 2 * u) * b.size[2] * big.y * 1.15;
        }
        b.m.compose(pos, q, b.close ? big : one);
        b.at[0] = pos.x;
        b.at[1] = pos.y;
        b.at[2] = pos.z;
      }
    }
  };
  /* Boats the lens sees, each in the mesh for how far off it is. With no lens
   * to ask they are all sent, whole. */
  const ball = new THREE.Sphere();
  const cull = (frustum, eye) => {
    for (const k of meshes) {
      let n = 0;
      let o = 0;
      for (const b of k.all) {
        ball.center.set(b.at[0], b.at[1], b.at[2]);
        ball.radius = k.r;
        if (frustum && !frustum.intersectsSphere(ball)) {
          continue;
        }
        const d = eye ? ball.center.distanceTo(eye) : 0;
        b.off = d > (b.off ? k.past * 0.92 : k.past);
        if (b.off) {
          k.far.setMatrixAt(o, b.m);
          o += 1;
        } else {
          k.near.setMatrixAt(n, b.m);
          n += 1;
        }
      }
      for (const [m, count] of [[k.near, n], [k.far, o]]) {
        if (!m) {
          continue;
        }
        m.count = count;
        m.visible = count > 0;
        if (count) {
          m.instanceMatrix.needsUpdate = true;
        }
      }
    }
  };
  const v = new THREE.Vector3();
  return {
    group,
    boats,
    /* how many times each partner is on the marks, for the checks */
    sold: cloth ? cloth.sold : null,
    frame,
    cull,
    /* whether the marks keep out of the lens's way */
    keepClear(on) {
      shy = on;
    },
    /* which of them a quad is in, or null */
    hit(a, b, c) {
      for (const o of boats) {
        const r = o.size[0] * (o.close ? 0.84 : 0.6) + 1;
        if (Math.abs(a - o.at[0]) > r || Math.abs(c - o.at[2]) > r) {
          continue;
        }
        v.set(a, b, c).applyMatrix4(o.inv.copy(o.m).invert());
        if (Math.abs(v.x) < o.size[0] / 2 && Math.abs(v.z) < o.size[1] / 2 && v.y > -1 && v.y < o.size[2]) {
          return o;
        }
      }
      return null;
    },
    dispose() {
      for (const { near, far } of meshes) {
        for (const m of [near, far]) {
          if (m) {
            m.geometry.dispose();
            m.dispose();
          }
        }
      }
      mat.dispose();
      if (cloth) {
        cloth.dispose();
      }
      if (folk) {
        for (const m of folk.all) {
          m.dispose();
        }
        folk.shape.dispose();
        folk.mat.dispose();
      }
    },
  };
}
