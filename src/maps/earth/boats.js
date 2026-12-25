/*
 * boats.js: the boats of a marina, stern to along its jetties.
 *
 * The map has the jetties and not what is tied to them, so the berths are
 * dealt along each side that has water in front of it, as long as there is
 * room for. Where there is one jetty and no other near, it is for walking on
 * and has a boat or two at most.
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

import { tankers } from './docks.js';
import { inRing } from './live.js';
import { seeded } from './styles.js';

/* From one berth to the next, metres, and the longest boat there is. */
const BERTH = 6.2;
const LONG = 14;
const HULLS = ['ewWhite', 'ewWhite', 'ewIvory', 'ewWhite', 'ewSignBlue', 'ewDark', 'ewSignRed'];

const holds = (b, x, y) => x >= b[0] && x < b[2] && y >= b[1] && y < b[3];
const wider = (b, d) => [b[0] - d, b[1] - d, b[2] + d, b[3] + d];

/* Every boat with its stern in the box: { p, u, long, name }, u to its bow. */
export function moored(world, box) {
  const decks = world.find('jetties', wider(box, 45));
  const about = world.find('jetties', wider(box, 160)).length;
  const share = about > 4 ? 0.7 : about > 2 ? 0.3 : 0.05;
  const out = [];
  for (const d of world.find('jetties', wider(box, 3))) {
    d.ring.forEach((a, i) => {
      const b = d.ring[(i + 1) % d.ring.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < BERTH * 1.6) {
        return;
      }
      const along = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const u = [along[1], -along[0]];
      const n = Math.floor((l - 1.5) / BERTH);
      for (let k = 0; k < n; k += 1) {
        const s = ((k + 0.5) / n) * l;
        const p = [a[0] + along[0] * s + u[0] * 0.8, a[1] + along[1] * s + u[1] * 0.8];
        const name = `boat.${Math.round(p[0] * 2)}.${Math.round(p[1] * 2)}`;
        if (!holds(box, ...p) || seeded(name, 1) > share) {
          continue;
        }
        /* how much water is ahead, and what is on the other side of it */
        let far = 0;
        let deck = false;
        const open = (r) => [-2.4, 0, 2.4].every((o) => {
          const q = [p[0] + u[0] * r + along[0] * o, p[1] + u[1] * r + along[1] * o];
          deck = decks.some((e) => holds(e.box, ...q) && inRing(e.ring, ...q));
          return !deck && world.wet(...q);
        });
        while (far < LONG * 2 + 6 && open(far)) {
          far += 1.5;
        }
        const room = Math.min(LONG, deck ? (far - 5) / 2 : far - 4);
        const long = room * (0.78 + seeded(name, 2) * 0.22);
        if (long > 5.5) {
          out.push({ p, u, long, name });
        }
      }
    });
  }
  return out;
}

/* One of them, at rest on water h metres up. */
function boat(M, { p, u, long, name }, h) {
  const w = Math.min(2.1, long * 0.17);
  const P = (s, d) => [p[0] + u[0] * s - u[1] * d, p[1] + u[1] * s + u[0] * d];
  const hull = (k, tip) => [P(0, -w * 0.85 * k), P(long * 0.55, -w * k), P(long * 0.85, -w * 0.55 * k), P(long * tip, 0), P(long * 0.85, w * 0.55 * k), P(long * 0.55, w * k), P(0, w * 0.85 * k)];
  const box = (s0, s1, d) => [P(s0 * long, -d), P(s1 * long, -d), P(s1 * long, d), P(s0 * long, d)];
  const paint = HULLS[Math.floor(seeded(name, 3) * HULLS.length)];
  const deck = h + 0.55 + long * 0.055;
  const sail = seeded(name, 4) < 0.5;
  M.prism(paint, hull(0.82, 0.94), h - 0.3, deck, { into: hull(1, 1), top: 'ewIvory', solid: 1 });
  if (sail) {
    M.prism('ewWhite', box(0.3, 0.66, w * 0.5), deck, deck + 0.5, { into: box(0.32, 0.6, w * 0.42), top: 'ewWhite', solid: 0.8 });
    const [foot, top] = [P(long * 0.58, 0), deck + long * 1.15];
    M.beam('ewGrey', [...foot, deck], [...foot, top], 0.07);
    /* the sail furled along its boom, and the stays */
    const cover = ['ewSignBlue', 'ewIvory', 'ewGreen', 'ewDark'][Math.floor(seeded(name, 5) * 4)];
    M.beam(cover, [...P(long * 0.57, 0), deck + 1.5], [...P(long * 0.14, 0), deck + 1.45], 0.16);
    if (!M.level) {
      M.beam('ewDark', [...P(long * 0.98, 0), deck], [...foot, top], 0.025);
      M.beam('ewDark', [...P(0.1, 0), deck], [...foot, top], 0.025);
    }
    return;
  }
  M.prism('ewWhite', box(0.24, 0.66, w * 0.72), deck, deck + 1.05, { into: box(0.24, 0.56, w * 0.62), top: 'ewWhite', solid: 0.8 });
  M.prism('ewShade', box(0.27, 0.585, w * 0.66), deck + 1.05, deck + 1.5, { into: box(0.27, 0.52, w * 0.58), solid: 0 });
  M.prism('ewWhite', box(0.2, 0.55, w * 0.7), deck + 1.5, deck + 1.65, { top: 'ewWhite', solid: 0.8 });
}

/* The boats with a piece in the box, put down by a Mason. */
export function boats(M, world, box) {
  if (M.level > 1 || !world.find('jetties', wider(box, 20)).length) {
    return;
  }
  /* no yacht ties up where the tankers do */
  const big = tankers(world, wider(box, 450));
  for (const b of moored(world, wider(box, 16))) {
    if (big.some((t) => Math.hypot(t.m[0] - b.p[0], t.m[1] - b.p[1]) < 430)) {
      continue;
    }
    boat(M, b, world.ground(b.p[0] + b.u[0] * 4, b.p[1] + b.u[1] * 4));
  }
}
