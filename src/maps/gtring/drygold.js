/*
 * drygold.js: what stands round Golden Ridge, built as it was seen and not
 * as ./places.js would for any circuit: the long low white garages under
 * their awning, the suites across from them, bridges you see the sky through,
 * the club house up its steps, what is left of the lake, and the boards laid
 * out on the bank for whoever looks down from the last straight.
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

import { pointAt } from './course.js';
import {
  across, clear, cutBack, footAt, has, house, pits, shade,
} from './places.js';
import { dice, parasol } from './sheds.js';

const WHITE = 0xf1eee6;
const STEEL = 0x9aa0a6;
const TIMBER = 0x7a5840;
const NAVY = 0x24365f;
const RED = 0xd9372f;
const GOLD = 0xf4b92f;

/* The road's own numbers at s. */
const rowAt = (C, s) => Math.floor((((s % C.length) + C.length) % C.length) / C.step) % C.n;

/*
 * A FOOTBRIDGE MADE OF STICKS: two lattice sides and a deck between them on
 * thin legs, so what is seen of it is mostly the sky behind. `o` { c its
 * colour, rise how far its middle is over its ends, y the deck's height,
 * wood whether it is planks on posts, stair which end the stair goes down }.
 */
function sticks(Y, t, o) {
  const {
    F, v0, v1, L, R, p,
  } = across(Y, t);
  const w = 1.15;
  const { c, y, rise = 0, wood = false } = o;
  const n = Math.max(8, Math.round((v1 - v0) / 2.1));
  const at = (q) => v0 + ((v1 - v0) * q) / n;
  const up = (q) => {
    const g = (q / n) * 2 - 1;
    return y + rise * (1 - g * g);
  };
  const deck = wood ? 0x9a7650 : shade(c, 0.86);
  for (let q = 0; q < n; q += 1) {
    const [a, b, e, f] = [at(q), at(q + 1), up(q), up(q + 1)];
    F.quad(deck, [w, e, a], [-w, e, a], [-w, f, b], [w, f, b], wood ? 'boards' : 'sheet');
    F.quad(shade(c, 0.55), [-w, e - 0.12, a], [w, e - 0.12, a], [w, f - 0.12, b], [-w, f - 0.12, b]);
    for (const s of [-1, 1]) {
      const u = s * w;
      F.bar(c, [u, e - 0.1, a], [u, f - 0.1, b], 0.24);
      F.bar(c, [u, e + 1.25, a], [u, f + 1.25, b], wood ? 0.13 : 0.12);
      F.bar(c, [u, e, a], [u, e + 1.25, a], 0.09);
      F.dress(() => {
        if (wood) {
          F.bar(c, [u, e + 0.65, a], [u, f + 0.65, b], 0.08);
        } else {
          F.bar(c, q % 2 ? [u, e, a] : [u, e + 1.25, a], q % 2 ? [u, f + 1.25, b] : [u, f, b], 0.07);
        }
      });
    }
  }
  const m = rise > 1 ? 5 : 1;
  for (let q = 0; q < m; q += 1) {
    const a = v0 + ((v1 - v0) * q) / m;
    const b = v0 + ((v1 - v0) * (q + 1)) / m;
    const e = up((q / m) * n);
    const f = up(((q + 1) / m) * n);
    F.solid(-w, w, a, b, Math.min(e, f) - 0.25, Math.max(e, f), 'footbridge');
    for (const s of [-1, 1]) {
      F.solid(s * w - 0.08, s * w + 0.08, a, b, Math.min(e, f), Math.max(e, f) + 1.3, 'bridge rail');
    }
  }
  /* its legs: a pair at each end, and a pair behind each wall where it runs
   * on past, splayed and tied across */
  const feet = [v0 + 0.3, v1 - 0.3];
  if (v0 < L - 6) {
    feet.push(L - 1.9);
  }
  if (v1 > R + 6) {
    feet.push(R + 1.9);
  }
  for (const v of feet) {
    const e = up(((v - v0) / (v1 - v0)) * n) - 0.2;
    const f = footAt(Y, F, 0, v);
    if (e - f < 1.6) {
      continue;
    }
    const k = wood ? 0.3 : 0.24;
    for (const s of [-1, 1]) {
      F.bar(c, [s * (w + 0.55), f, v], [s * w, e, v], k);
      F.solid(s * w + (s > 0 ? -0.1 : -0.6), s * w + (s > 0 ? 0.6 : 0.1), v - 0.2, v + 0.2, f, e, 'bridge leg');
    }
    const h = e - f;
    F.bar(c, [-w - 0.3, f + h * 0.45, v], [w + 0.3, f + h * 0.45, v], k * 0.7);
    F.bar(c, [-w - 0.45, f + h * 0.12, v], [w + 0.1, f + h * 0.86, v], k * 0.6);
    F.bar(c, [w + 0.45, f + h * 0.12, v], [-w - 0.1, f + h * 0.86, v], k * 0.6);
  }
  /* and the stair down from it, along the road */
  for (const [end, v] of [[-1, v0], [1, v1]]) {
    if (o.stair !== undefined && o.stair !== end && o.stair !== 0) {
      continue;
    }
    const e = up(end < 0 ? 0 : n);
    const f = footAt(Y, F, 6, v) + 0.6;
    const h = e - f;
    if (h < 1.2) {
      continue;
    }
    const long = Math.min(h * 1.5, 12);
    const v2 = v + end * 1.1;
    F.quad(deck, [w, e, v2 - 1], [w, e, v2 + 1], [w + long, f, v2 + 1], [w + long, f, v2 - 1], wood ? 'boards' : 'sheet');
    F.quad(shade(c, 0.55), [w + long, f - 0.15, v2 - 1], [w + long, f - 0.15, v2 + 1], [w, e - 0.15, v2 + 1], [w, e - 0.15, v2 - 1]);
    F.box(deck, -w, w, v2 - 1.1, v2 + 1.1, e - 0.12, e, { under: true });
    for (const s of [-1, 1]) {
      F.bar(c, [w, e - 0.1, v2 + s], [w + long, f - 0.1, v2 + s], 0.2);
      F.bar(c, [w, e + 1.1, v2 + s], [w + long, f + 1.1, v2 + s], 0.1);
      for (let q = 1; q < 5; q += 1) {
        const u = w + (long * q) / 5;
        const g = e - (h * q) / 5;
        F.bar(c, [u, g, v2 + s], [u, g + 1.1, v2 + s], 0.07);
      }
    }
    F.bar(c, [w + long * 0.5, f - 1, v2], [w + long * 0.5, e - h * 0.5, v2], 0.2);
    for (let q = 0; q < 4; q += 1) {
      const g = e - (h * (q + 1)) / 4;
      F.solid(w + (long * q) / 4, w + (long * (q + 1)) / 4, v2 - 1, v2 + 1, g - 0.3, g + h / 4, 'stair');
    }
  }
  if (o.print) {
    /* one thin board on it, both ways */
    const mid = (L + R) / 2;
    const wide = Math.min(12, R - L - 3);
    const e = up(((mid - v0) / (v1 - v0)) * n);
    for (const s of [-1, 1]) {
      F.box(NAVY, s * (w + 0.1) - 0.05, s * (w + 0.1) + 0.05, mid - wide / 2 - 0.1, mid + wide / 2 + 0.1, e + 0.02, e + 1.18, {});
      Y.board(F, s * (w + 0.18), e + 0.6, mid, wide, wide * 0.085, o.print, s > 0 ? 'r' : 'l');
    }
  }
  Y.B.plots.push({ x: F.at(0, 0, v0)[0], z: F.at(0, 0, v0)[2], hx: F.hx, hz: F.hz, a: 5, c: 3 }, { x: F.at(0, 0, v1)[0], z: F.at(0, 0, v1)[2], hx: F.hx, hz: F.hz, a: 5, c: 3 });
  Y.tools.gaps.push({
    x: p.x, z: p.z, w: Math.min(16, R - L - 1.6), h0: p.y + 0.4, h1: p.y + y - 0.5, along: Math.abs(p.hx) > Math.abs(p.hz) ? 'z' : 'x', name: o.name,
  });
  Y.note('bridge');
}

/* THE GARAGES: one floor of them, long and low, doors up, under a white tin
 * roof; and off the front of it an awning so deep the crews work in the dark
 * with the sun a step away. */
function garages(Y, t) {
  const P = pits(Y, { ...t, high: 5.2, note: 'pits' }, { roof: WHITE, body: WHITE, lip: 0x3a5a7c });
  if (!P) {
    return true;
  }
  const { F, v0, v1, L } = P;
  const n = Math.round((2 * L) / 7.6);
  const y = (u) => {
    const p = F.at(u, 0, v0 - 1);
    return Y.foot(p[0], p[2]) - F.y;
  };
  for (let k = 0; k < n; k += 1) {
    const a = -L + (k * 2 * L) / n;
    const b = a + (2 * L) / n;
    const h = Math.max(y(a), y(b));
    /* the roof, a low tent of tin the length of it */
    const m = (v0 + v1) / 2;
    F.quad(WHITE, [b, h + 5, v0 - 2.7], [a, h + 5, v0 - 2.7], [a, h + 6.7, m], [b, h + 6.7, m], 'sheet');
    F.quad(shade(WHITE, 0.92), [a, h + 5, v1 + 0.3], [b, h + 5, v1 + 0.3], [b, h + 6.7, m], [a, h + 6.7, m], 'sheet');
    if (k === 0 || k === n - 1) {
      const e = k ? b : a;
      const q = [[e, h + 5, v0 - 2.7], [e, h + 5, v1 + 0.3], [e, h + 6.7, m], [e, h + 6.7, m]];
      F.quad(0xe2dccf, ...(k ? [q[1], q[0], q[3], q[2]] : q));
    }
    F.solid(a, b, v0 - 2.7, v1 + 0.3, h + 4.8, h + 5.9, 'pit roof');
    /* the awning */
    F.quad(shade(WHITE, 0.97), [b, h + 3.75, v0 - 6.6], [a, h + 3.75, v0 - 6.6], [a, h + 4.75, v0 - 2.5], [b, h + 4.75, v0 - 2.5], 'sheet');
    F.quad(0x3d3b4c, [a, h + 3.65, v0 - 6.6], [b, h + 3.65, v0 - 6.6], [b, h + 4.65, v0 - 2.5], [a, h + 4.65, v0 - 2.5]);
    F.box(k % 4 === 1 ? 0x2f66a8 : WHITE, a, b, v0 - 6.7, v0 - 6.55, h + 3.35, h + 3.85, {});
    F.box(STEEL, a - 0.08, a + 0.08, v0 - 6.5, v0 - 6.34, h - 0.4, h + 3.7, { bare: 't' });
    F.solid(a - 0.1, a + 0.1, v0 - 6.52, v0 - 6.32, h - 0.4, h + 3.7, 'awning post');
    F.solid(a, b, v0 - 6.7, v0 - 2.5, h + 3.7, h + 4.3, 'awning');
  }
  return true;
}

/* THE SUITES across from them: glass set far back under two decks, white as
 * paper, and everybody who was asked leaning on the rail. */
function suites(Y, t) {
  const cut = cutBack(Y.C, t);
  if (!cut) {
    return false;
  }
  const { R } = Y;
  const F = Y.frame(t, 'high', cut);
  const [v0, v1] = cut;
  const L = t.along;
  const f = Math.min(-0.8, F.lo - 0.8);
  const n = Math.max(2, Math.round((2 * L) / 5.6));
  const w = (2 * L) / n;
  const set = Math.min(3.8, (v1 - v0) * 0.32);
  const top = 7.3;
  F.box(0xe4e0d8, -L, L, v0 + set, v1, f, top, { k: 'office', bare: 'ft', solid: 'suites' });
  for (const y of [0, 3.6]) {
    F.box(WHITE, -L - 0.2, L + 0.2, v0, v0 + set + 0.1, y - 0.1, y + 0.3, { under: true, low: 0x77758a, solid: 'suites' });
    F.quad(0xffffff, [L, y + 0.3, v0 + set - 0.02], [-L, y + 0.3, v0 + set - 0.02], [-L, y + 3.3, v0 + set - 0.02], [L, y + 3.3, v0 + set - 0.02], 'glass');
    F.box(WHITE, -L, L, v0, v0 + 0.1, y + 1.28, y + 1.4, {});
    F.solid(-L, L, v0, v0 + 0.14, y + 0.3, y + 1.4, 'suites rail');
    F.dress(() => {
      for (let u = -L + 0.6; u < L; u += 0.7) {
        F.box(WHITE, u - 0.03, u + 0.03, v0 + 0.02, v0 + 0.08, y + 0.3, y + 1.3, { bare: 'tb' });
      }
    });
    for (let u = -L + 0.8; u < L - 0.6; u += 1.0) {
      if (R.chance(0.42)) {
        Y.person(F, u, y + 0.3, v0 + 0.7 + R.range(-0.2, 1), R.chance(0.25));
      }
    }
  }
  F.box(shade(WHITE, 0.9), -L, L, v0 + 0.05, v0 + 0.25, f, -0.1, { bare: 't' });
  for (let k = 0; k <= n; k += 1) {
    const u = Math.max(-L + 0.15, Math.min(L - 0.15, -L + k * w));
    F.box(WHITE, u - 0.13, u + 0.13, v0 + 0.02, v0 + 0.3, f, top, { bare: 't' });
    F.solid(u - 0.13, u + 0.13, v0, v0 + 0.3, f, top, 'suites post');
  }
  F.box(WHITE, -L - 0.9, L + 0.9, v0 - 1.5, v1 + 0.5, top, top + 0.42, { topK: 'sheet', under: true, low: 0x8a889c, solid: 'suites roof' });
  F.dress(() => {
    for (let u = -L + 4; u < L - 3; u += 9) {
      F.box(0xbfc3c8, u, u + 2, v1 - 4, v1 - 2.4, top + 0.42, top + 1.4, { k: 'sheet' });
    }
  });
  Y.claim(t, 1.5);
  Y.note('suites');
  return true;
}

/* THE CLUB HOUSE: one wide roof of brown tiles low over white walls, all
 * windows to the road, and a terrace that comes down the hill to it in
 * steps with tables on them. */
function club(Y, t) {
  const cut = cutBack(Y.C, t);
  if (!cut) {
    return false;
  }
  /* its floor a step or two over the foot of the terrace, and its back in
   * the hill */
  const F = Y.frame(t, 'front', cut);
  const up = Math.max(1.3, Math.min(2.4, F.hi * 0.5));
  F.y += up;
  F.lo -= up;
  const [v0, v1] = cut;
  const L = t.along;
  const steps = 3;
  const deep = 2.6;
  const a = v0 + steps * deep;
  const f = Math.min(-0.8, F.lo - 0.8);
  F.box(0xf3eee2, -L, L, a, v1, f, 3.9, { bare: 't', solid: 'club house' });
  F.quad(0xffffff, [L - 2, 0.7, a - 0.03], [-L + 2, 0.7, a - 0.03], [-L + 2, 3.1, a - 0.03], [L - 2, 3.1, a - 0.03], 'glass');
  F.hip(0x8a5a40, -L - 1.8, L + 1.8, a - 2.6, v1 + 1.4, 3.8, 3.9, { k: 'tile', solid: 'club roof' });
  F.box(0x6a4634, -L - 1.8, L + 1.8, a - 2.65, a - 2.5, 3.45, 3.85, {});
  F.hip(0x94634a, -L * 0.42, L * 0.42, a - 5.2, a + 5, 4.4, 2.9, { k: 'tile', solid: 'club roof' });
  F.box(0xf3eee2, -L * 0.36, L * 0.36, a - 0.4, a - 0.05, 3.6, 4.5, { bare: 't' });
  for (let u = -L; u <= L + 0.1; u += (2 * L) / 8) {
    F.box(TIMBER, u - 0.14, u + 0.14, a - 2.4, a - 2.12, f, 3.6, { bare: 't' });
    F.solid(u - 0.14, u + 0.14, a - 2.4, a - 2.1, f, 3.6, 'club post');
  }
  F.box(0xd9cfbc, -L - 0.4, L + 0.4, a - 2.9, a, f, 0.05, { solid: 'terrace' });
  for (let k = 0; k < steps - 1; k += 1) {
    const y = -0.55 * (k + 1);
    const b = a - 2.9 - k * deep;
    F.box(k % 2 ? 0xcfc3ac : 0xc4b69c, -L - 0.4, L + 0.4, b - deep, b, f - 0.6, y, { k: 'stone', topK: 'panel', solid: 'terrace' });
    for (let u = -L + 2 + k; u < L - 1; u += 4.6) {
      const T = F.to(u, b - deep * 0.5, y);
      parasol(T, [RED, WHITE, GOLD, 0x3a9a70][Math.floor(u + 40) % 4]);
      Y.person(T, 1, 0, 0.1, false);
      Y.person(T, -0.9, 0, -0.3, false);
    }
  }
  Y.claim(t, 1.5);
  Y.note('house');
  return true;
}

/* A BOARD LAID ON THE BANK as big as a tennis court's half, painted by hand
 * for whoever comes up the hill at it: a stripe, a sun, a white hem. */
function laid(Y, t, k) {
  const cut = cutBack(Y.C, t);
  if (!cut) {
    return false;
  }
  const F = Y.frame(t, 'low', cut);
  const L = t.along;
  const [v0, v1] = cut;
  const y = (u, v) => {
    const p = F.at(u, 0, v);
    return Y.foot(p[0], p[2]) - F.y;
  };
  /* a plane over the ground's highest, leant as the bank leans and more, so
   * that it is seen from a seat a metre up */
  const wide = v1 - v0;
  const lift = Math.max(y(-L, v0), y(0, v0), y(L, v0)) + 0.5;
  const back = Math.max(lift + wide * 0.62, y(-L, v1) + 0.5, y(L, v1) + 0.5);
  const P = (u, s, over = 0) => [u * L, lift + (back - lift) * s + over, v0 + wide * s];
  const hue = [0xf1eee6, 0x3c7a5e, 0xc23a30][k % 3];
  const ink = [0x24365f, 0xf4efe4, 0xf4efe4][k % 3];
  const put = (c, u0, u1, s0, s1, o) => F.quad(c, P(u1, s0, o), P(u0, s0, o), P(u0, s1, o), P(u1, s1, o));
  put(k % 3 ? 0xf4efe4 : 0xc23a30, -1, 1, 0, 1, 0);
  put(hue, -0.95, 0.95, 0.07, 0.93, 0.05);
  /* the sun */
  const n = 20;
  const cx = -0.5;
  const r = 0.33;
  for (let q = 0; q < n; q += 1) {
    const e = (g) => P(cx + Math.cos((g / n) * 6.28318) * r * (wide / (2 * L)) * 1.18, 0.5 + Math.sin((g / n) * 6.28318) * r, 0.1);
    F.quad(k % 3 === 2 ? GOLD : (k % 3 ? 0xf4b92f : 0xf08a3c), P(cx, 0.5, 0.1), e(q + 1), e(q), e(q));
  }
  for (let q = 0; q < 3; q += 1) {
    /* and three strokes leaning, as fast things are drawn */
    const a = -0.02 + q * 0.28;
    F.quad(q === 1 ? (k % 3 ? 0xf08a3c : RED) : ink, P(a + 0.15, 0.2, 0.1), P(a, 0.2, 0.1), P(a + 0.16, 0.8, 0.1), P(a + 0.31, 0.8, 0.1));
  }
  for (const s of [-1, 1]) {
    const q = [P(s, 0), P(s, 1), [s * L, Math.min(lift, y(s * L, v1)) - 0.6, v1], [s * L, lift - 1.4, v0]];
    F.quad(0x6a4c38, ...(s > 0 ? [q[1], q[0], q[3], q[2]].reverse() : q.reverse()), 'boards');
  }
  F.quad(0x5a4234, [L, lift - 1.6, v0], [-L, lift - 1.6, v0], P(-1, 0), P(1, 0), 'boards');
  F.quad(0x5a4234, [-L, y(-L, v1) - 0.6, v1], [L, y(L, v1) - 0.6, v1], P(1, 1), P(-1, 1), 'boards');
  for (let q = 0; q < 4; q += 1) {
    F.solid(-L, L, v0 + (wide * q) / 4, v0 + (wide * (q + 1)) / 4, lift - 1, lift + ((back - lift) * (q + 0.6)) / 4, 'painted board');
  }
  Y.claim(t, 2);
  Y.note('sign');
  return true;
}

/* REEDS round what is left of the lake: tufts taller than a man, thickest at
 * the water. Blades out of one root, each a pointed one facing out, so eight
 * of them are a tuft from every side. (A sheaf turned on a lathe was as many
 * triangles and stood there as a row of plant pots.) */
const BLADES = [0x93ad56, 0xb9c060, 0xe0d078, 0xf4e2a0];
function reeds(Y, t, many) {
  const F = Y.frame(t, 'low');
  const R = dice(t.x, t.z);
  for (let k = 0; k < many; k += 1) {
    const a = R.next() * 6.28318;
    const e = 0.93 + 0.32 * R.next() ** 2;
    const u = Math.cos(a) * t.along * e;
    const v = Math.sin(a) * t.across * e;
    const p = F.at(u, 0, v);
    if (clear(Y.C, p[0], p[2]) < 2) {
      continue;
    }
    const y = Y.foot(p[0], p[2]) - F.y;
    const h = 1.9 + 1.5 * R.next();
    const w = 0.7 + 0.7 * R.next();
    const dry = R.next() < 0.6 ? 1 : 0;
    const blade = (q, n, high, wide) => {
      const g = a + ((q + 0.7 * R.next()) / n) * 6.28318;
      const [c, s] = [Math.cos(g), Math.sin(g)];
      const out = w * (0.35 + 0.75 * R.next());
      const up = y + h * high * (0.72 + 0.34 * R.next());
      const at = (r, o, z) => [u + c * r - s * o, z, v + s * r + c * o];
      F.quad(BLADES[dry + (q % 3)], at(0.12, wide, y - 0.3), at(0.12, -wide, y - 0.3), at(out, -0.03, up), at(out, 0.03, up));
    };
    for (let q = 0; q < 8; q += 1) {
      blade(q, 8, q % 2 ? 1 : 0.7, 0.3);
    }
    /* near by there are more of them, and the brown heads over the top */
    F.dress(() => {
      for (let q = 0; q < 6; q += 1) {
        blade(q, 6, 1.08, 0.2);
      }
      for (let q = 0; q < 2; q += 1) {
        const g = a + q * 2.4 + 1;
        const [x, z] = [u + Math.cos(g) * w * 0.3, v + Math.sin(g) * w * 0.3];
        F.bar(0x8a8a4c, [u, y, v], [x, y + h * 1.06, z], 0.05);
        F.bar(0x5c3a28, [x, y + h * 1.06, z], [x, y + h * 1.06 + 0.42, z], 0.13);
      }
    });
  }
}

/* RINGS OF RUBBER on the old tarmac, where people have been let play. */
function rings(Y, t, list) {
  const W = Y.frame(t, 'mid');
  for (const [u, v, r, from, turn, wide] of list) {
    const F = W.to(u, v);
    const n = Math.round(turn * 5);
    for (const e of [-0.75, 0.75]) {
      const at = (q, o) => {
        const a = from + (turn * q) / n;
        const u1 = Math.cos(a) * (r + e + o);
        const v1 = Math.sin(a) * (r + e + o);
        const g = F.at(u1, 0, v1);
        return [u1, Y.foot(g[0], g[2]) - F.y + 0.04, v1];
      };
      for (let q = 0; q < n; q += 1) {
        F.quad(q % 3 ? 0x4c4a54 : 0x5c5a64, at(q, -wide), at(q, wide), at(q + 1, wide), at(q + 1, -wide));
      }
    }
  }
}

export function ridge(Y) {
  const { C } = Y;
  let boards = 0;
  return {
    take(t) {
      if (t.kind === 'pits') {
        return garages(Y, t);
      }
      if (t.kind === 'building' && has(t, /hospitality suites/)) {
        return suites(Y, t);
      }
      if (t.kind === 'building' && has(t, /timing house/)) {
        const cut = cutBack(C, t);
        if (!cut) {
          return false;
        }
        const F = Y.frame(t, 'mid', cut);
        house(Y, {
          ...t, high: 7, body: 0xf0e4cc, roof: 0x8c4a36,
        }, F, cut, { hip: true });
        /* the balcony the flag is waved from, and the clock over it */
        const v = cut[0];
        const L = Math.min(t.along, 9.5);
        F.box(WHITE, -L, L, v - 1.5, v, 3, 3.2, { under: true, low: 0x8a889c, solid: 'timing house' });
        for (let u = -L; u <= L + 0.01; u += L / 4) {
          F.box(TIMBER, u - 0.07, u + 0.07, v - 1.5, v - 1.36, -0.6, 4.2, { bare: 't' });
        }
        F.box(TIMBER, -L, L, v - 1.5, v - 1.38, 4.1, 4.25, {});
        F.solid(-L, L, v - 1.55, v - 1.35, 3.2, 4.25, 'timing house');
        F.box(NAVY, -3.2, 3.2, v - 0.14, v, 4.9, 5.75, {});
        F.quad(0xffffff, [3, 5, v - 0.17], [-3, 5, v - 0.17], [-3, 5.65, v - 0.17], [3, 5.65, v - 0.17], 'times', [0, 0, 1, 0, 1, 1, 0, 1]);
        Y.person(F, -2, 3.2, v - 0.8, true);
        Y.person(F, 1.6, 3.2, v - 0.8, false);
        Y.claim(t);
        return true;
      }
      if (t.kind === 'building' && has(t, /club house/)) {
        return club(Y, t);
      }
      if (t.kind === 'building' && has(t, /stair of the plank bridge/)) {
        /* the bridge has its own */
        return true;
      }
      if (t.kind === 'bridge' && has(t, /open steel/)) {
        sticks(Y, t, {
          c: STEEL, y: 6.5, stair: -1, name: 'Line bridge',
        });
        return true;
      }
      if (t.kind === 'bridge' && has(t, /ramp of/)) {
        return true;
      }
      if (t.kind === 'bridge' && has(t, /bowed/)) {
        sticks(Y, t, {
          c: WHITE, y: 5.9, rise: 1.7, stair: 0, print: 'two', name: 'White bridge',
        });
        return true;
      }
      if (t.kind === 'bridge' && has(t, /old planks/)) {
        sticks(Y, t, {
          c: TIMBER, y: 6.4, wood: true, stair: 1, name: 'Plank bridge',
        });
        return true;
      }
      if (t.kind === 'bridge' && has(t, /narrow white/)) {
        sticks(Y, t, {
          c: WHITE, y: 7, name: 'High bridge', stair: 2,
        });
        return true;
      }
      if (t.kind === 'sign' && has(t, /painted board/)) {
        boards += 1;
        return laid(Y, t, boards - 1);
      }
      if (t.kind === 'sign' && has(t, /long white board/)) {
        /* it is as long as the drop is: ./rest builds it */
        return true;
      }
      if (t.kind === 'water') {
        reeds(Y, t, t.along > 40 ? 170 : 34);
        return false;
      }
      if (t.kind === 'carpark' && has(t, /skid marks/)) {
        rings(Y, t, [[-30, 2, 7, 0.4, 5.6, 0.16], [-12, -5, 5, 2, 6.1, 0.17], [8, 4, 8.5, 1.2, 4.8, 0.15], [27, -3, 6, 4, 5.9, 0.17], [-2, 8, 12, 3.4, 2.6, 0.14], [38, 5, 9, 0, 3.3, 0.15]]);
        return true;
      }
      return false;
    },
    rest() {
      /* THE LONG WHITE BOARD round the inside of the drop, a metre and a
       * half of it over the rail, which is what everybody's picture of the
       * place has in its corner */
      const p = {};
      const on = 4;
      const list = [];
      for (let k = 0; k <= 11; k += 1) {
        const s = C.startS + 2446 + k * on;
        const i = rowAt(C, s);
        pointAt(s, -(C.edge[0][i] + 1.8), p);
        list.push({
          x: p.x, z: p.z, y: Y.foot(p.x, p.z), open: C.open[0][i] || clear(C, p.x, p.z) < 1.1,
        });
      }
      /* its top runs as the hill does and not as every hump of it */
      const top = list.map((q, k) => {
        let h = 0;
        let n = 0;
        for (let e = Math.max(0, k - 2); e <= Math.min(list.length - 1, k + 2); e += 1) {
          h += list[e].y;
          n += 1;
        }
        return Math.max(h / n, q.y - 0.4) + 1.35;
      });
      for (let k = 0; k + 1 < list.length; k += 1) {
        const a = list[k];
        const b = list[k + 1];
        const l = Math.hypot(b.x - a.x, b.z - a.z);
        if (l < 0.6 || a.open || b.open) {
          continue;
        }
        const F = Y.frame({
          x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hx: (b.x - a.x) / l, hz: (b.z - a.z) / l, out: -1, along: l / 2, across: 0.1,
        }, 'low');
        /* the frame looks at the road, so its u runs back along the lap */
        const u = l / 2;
        const ya = top[k] - F.y;
        const yb = top[k + 1] - F.y;
        F.quad(WHITE, [u, ya, 0], [-u, yb, 0], [-u, yb + 1.6, 0], [u, ya + 1.6, 0]);
        F.quad(0x8b8892, [-u, yb, 0.14], [u, ya, 0.14], [u, ya + 1.6, 0.14], [-u, yb + 1.6, 0.14]);
        F.quad(0xc23a30, [u, ya + 1.44, -0.03], [-u, yb + 1.44, -0.03], [-u, yb + 1.62, -0.03], [u, ya + 1.62, -0.03]);
        F.quad(WHITE, [u, ya + 1.6, 0], [-u, yb + 1.6, 0], [-u, yb + 1.6, 0.14], [u, ya + 1.6, 0.14]);
        F.box(STEEL, u - 0.2, u - 0.06, 0.14, 0.28, -0.7, ya + 1.5, { bare: 't' });
        F.solid(-u, u, -0.05, 0.28, -0.3, Math.max(ya, yb) + 1.6, 'white board');
      }
    },
  };
}
