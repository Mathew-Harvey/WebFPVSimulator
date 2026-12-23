/*
 * outfit.js: what tells a building from a box. The survey says how large a
 * shed is and what colour its roof; it does not say that somebody works in
 * it. This puts a stripe round it and doors in the sides a survey never
 * looks at, vents along its roof, and by its front what stands outside a
 * shed on a race weekend: a lorry, a stack of tyres, crates, a scooter, two
 * people talking.
 *
 * All of it is on the building's own frame (./kit.js) and in the mesh it is
 * in, and the small of it is dressing, near the camera only.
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

import { clear, shade } from './places.js';

const HUES = [0xc8443a, 0x2f5fa0, 0x2f8f7a, 0xe0a63a, 0x8a4fa0, 0xd9763a, 0x3f7fb8, 0x4a4858];
const DARK = 0x33313d;
const WHITE = 0xf0ece4;

/* The colour that is this building's and stays its own. */
const own = (t) => HUES[Math.abs(Math.round(t.x * 3.1 + t.z * 1.7)) % HUES.length];

/* Four quads round a box, a hand off its walls, from `y0` to `y1`. */
function belt(F, c, u0, u1, v0, v1, y0, y1, k = 'plain') {
  F.box(c, u0 - 0.03, u1 + 0.03, v0 - 0.03, v1 + 0.03, y0, y1, { bare: 't', k });
}

/* A door for people, `s` its side of the building: 'f', 'b', 'l' or 'r'. */
function door(F, s, a, at, y, c) {
  const w = 0.55;
  const P = {
    f: [[a + w, y, at], [a - w, y, at], [a - w, y + 2.1, at], [a + w, y + 2.1, at]],
    b: [[a - w, y, at], [a + w, y, at], [a + w, y + 2.1, at], [a - w, y + 2.1, at]],
    l: [[at, y, a - w], [at, y, a + w], [at, y + 2.1, a + w], [at, y + 2.1, a - w]],
    r: [[at, y, a + w], [at, y, a - w], [at, y + 2.1, a - w], [at, y + 2.1, a + w]],
  }[s];
  F.quad(c, ...P, 'boards');
}
function shutter(F, s, a, w, at, y, h, c) {
  const P = {
    f: [[a + w, y, at], [a - w, y, at], [a - w, y + h, at], [a + w, y + h, at]],
    b: [[a - w, y, at], [a + w, y, at], [a + w, y + h, at], [a - w, y + h, at]],
    l: [[at, y, a - w], [at, y, a + w], [at, y + h, a + w], [at, y + h, a - w]],
    r: [[at, y, a + w], [at, y, a - w], [at, y + h, a - w], [at, y + h, a + w]],
  }[s];
  F.quad(c, ...P, 'shutter');
}

/*
 * A SHED OR A HALL, `v0` to `v1` deep, its walls `H` high from `f`. `flat`
 * where its roof is, so there is somewhere for the vents to stand.
 */
export function shedOutfit(Y, t, F, cut, f, H, flat) {
  const [v0, v1] = cut;
  const L = t.along;
  const c = own(t);
  const y = Math.max(f + 0.1, 0);
  belt(F, c, -L, L, v0, v1, H - 0.75, H - 0.2);
  belt(F, shade(c, 0.55), -L, L, v0, v1, f, y + 0.55);
  const deep = v1 - v0;
  /* the sides nobody photographed: windows up under the eaves, a big door in
   * each end and small ones at the back */
  for (const s of ['l', 'r']) {
    const at = s === 'l' ? -L - 0.05 : L + 0.05;
    if (deep > 7) {
      shutter(F, s, (v0 + v1) / 2, Math.min(2.4, deep * 0.24), at, y, Math.min(3.6, H - 1.1), s === 'l' ? c : WHITE);
    }
    door(F, s, v0 + Math.min(1.5, deep * 0.2), at, y, DARK);
  }
  const n = Math.max(1, Math.round(L / 6));
  for (let i = 0; i < n; i += 1) {
    const u = -L + ((i + 0.5) * 2 * L) / n;
    if (i % 3 === 1) {
      shutter(F, 'b', u, 1.9, v1 + 0.05, y, Math.min(3.4, H - 1.1), shade(c, 0.8));
    } else {
      F.quad(0x8fb4d6, [u - 1.4, H - 2, v1 + 0.05], [u + 1.4, H - 2, v1 + 0.05], [u + 1.4, H - 1, v1 + 0.05], [u - 1.4, H - 1, v1 + 0.05], 'glass');
      if (i % 3 === 2) {
        door(F, 'b', u, v1 + 0.05, y, DARK);
      }
    }
  }
  F.dress(() => {
    if (flat) {
      for (let i = 0; i < n; i += 1) {
        const u = -L + ((i + 0.5) * 2 * L) / n;
        const v = v0 + deep * (i % 2 ? 0.3 : 0.65);
        F.box(0xc9ccd2, u - 0.9, u + 0.9, v - 0.7, v + 0.7, H + 0.8, H + 1.7, { k: 'sheet' });
      }
    }
    /* a lamp over each door in front, on a bracket */
    for (const u of [-L * 0.6, L * 0.6]) {
      F.box(DARK, u - 0.25, u + 0.25, v0 - 0.7, v0 - 0.1, H - 0.95, H - 0.75, { under: true, low: 0xffe2a0 });
    }
  });
  outside(Y, t, F, v0, c);
}

/* BY ITS FRONT, in turn along it and only where there is room before the
 * wall: crates, tyres, a van, people. `F` is the building's. */
export function outside(Y, t, F, v0, c) {
  const { R } = Y;
  const L = t.along;
  const n = Math.min(5, Math.max(1, Math.floor(L / 4)));
  const off = Math.floor(R.next() * 4);
  for (let i = 0; i < n; i += 1) {
    const u = -L + ((i + 0.5) * 2 * L) / n + R.range(-0.8, 0.8);
    const v = v0 - 1.5;
    const p = F.at(u, 0, v - 2);
    if (clear(Y.C, p[0], p[2]) < 2) {
      continue;
    }
    const q = F.at(u, 0, v);
    const G = F.to(u, v);
    G.y = Y.foot(q[0], q[2]);
    const what = (i + off) % 4;
    if (what === 0) {
      G.box(0xb98a58, -1.1, 0.1, -0.5, 0.5, -0.2, 1, { k: 'boards' });
      G.box(shade(c, 0.9), 0.3, 1.3, -0.45, 0.45, -0.2, 0.8, { k: 'boards' });
      G.box(0xb98a58, -0.8, 0, -0.4, 0.4, 1, 1.8, { k: 'boards' });
      G.solid(-1.1, 1.3, -0.5, 0.5, -0.2, 1.1, 'crates');
    } else if (what === 1) {
      for (const [a, b] of [[-0.8, 0], [0.05, 0.15], [-0.35, -0.65]]) {
        G.lathe([DARK, 0x4a4854, DARK, DARK], a, b, [[0.4, -0.1], [0.42, 0.45], [0.42, 0.95], [0.4, 1.35], [0, 1.35]], 8);
      }
      G.solid(-1.2, 0.5, -1, 0.5, -0.1, 1.35, 'tyre stack');
    } else if (what === 3) {
      Y.person(G, -0.4, 0, -0.5, false);
      Y.person(G, 0.5, 0, -0.8, R.chance(0.3));
    } else {
      /* a scooter and whoever came on it */
      G.box(c, -0.75, 0.75, -0.2, 0.2, 0.35, 0.8, {});
      G.box(DARK, -0.8, -0.35, -0.1, 0.1, -0.02, 0.45, {});
      G.box(DARK, 0.35, 0.8, -0.1, 0.1, -0.02, 0.45, {});
      G.box(DARK, 0.55, 0.65, -0.35, 0.35, 0.8, 1.15, {});
      G.solid(-0.8, 0.8, -0.25, 0.25, 0, 1, 'scooter');
      Y.person(G, -0.2, 0, -1, false);
    }
  }
}

/* A BLOCK with storeys has its way in: a door of glass under a slab, its
 * colour on the fascia, and people at it. */
export function blockOutfit(Y, t, F, cut, f, H) {
  const [v0, v1] = cut;
  const L = t.along;
  const c = own(t);
  const y = Math.max(f + 0.1, 0);
  belt(F, c, -L - 0.34, L + 0.34, v0 - 0.34, v1 + 0.34, H + 0.08, H + 0.4);
  const p = F.at(0, 0, v0 - 3.4);
  if (clear(Y.C, p[0], p[2]) < 1.2) {
    return;
  }
  const w = Math.min(2.6, L * 0.4);
  F.quad(0x5f86a8, [w - 0.3, y, v0 - 0.05], [-w + 0.3, y, v0 - 0.05], [-w + 0.3, y + 2.5, v0 - 0.05], [w - 0.3, y + 2.5, v0 - 0.05], 'glass');
  F.box(c, -w, w, v0 - 2, v0, y + 2.75, y + 3.1, { under: true, low: 0xf6efe0, solid: 'canopy' });
  for (const u of [-w + 0.2, w - 0.2]) {
    F.box(WHITE, u - 0.08, u + 0.08, v0 - 1.9, v0 - 1.74, y - 0.4, y + 2.75, { bare: 't' });
  }
  outside(Y, { ...t, along: Math.min(L, 9) }, F, v0 - 1.2, c);
}

/*
 * A PADDOCK: rows of team lorries nose to tail with an awning out from every
 * other one, a row of cars and motor homes behind, tyres and people between.
 * `t` { x, z, hx, hz, out, along, across } is the tarmac it is on, which
 * ./swept.js paints; `kit` what ./places.js makes a lorry, a camper and a car
 * of.
 */
export function paddock(Y, t, kit) {
  const { R } = Y;
  const F = Y.frame(t, 'mid');
  const free = (u, v, r) => {
    const p = F.at(u, 0, v);
    return clear(Y.C, p[0], p[2]) > 5 && Y.tools.free(p[0], p[2], r);
  };
  const at = (u, v) => {
    const p = F.at(u, 0, v);
    const G = F.to(u, v);
    G.y = Y.foot(p[0], p[2]);
    return G;
  };
  const rows = Math.max(1, Math.floor((2 * t.across - 6) / 15));
  let k = 0;
  for (let r = 0; r < rows; r += 1) {
    const v = -t.across + 6 + r * 15;
    for (let u = -t.along + 9; u < t.along - 8; u += 18.5) {
      k += 1;
      if (R.chance(0.14) || ![-7, 0, 7].every((q) => free(u + q, v, 1.6))) {
        continue;
      }
      const G = at(u, v);
      const c = HUES[(k * 3 + r) % HUES.length];
      if ((k + r) % 5 === 4) {
        for (const q of [-6, 0.5, 6.5]) {
          kit.camper(G.to(q, 0, 0, Math.PI / 2), HUES[(k + 5) % 8], false);
        }
        continue;
      }
      kit.lorry(G, c, k % 2 ? c : WHITE);
      if (k % 2) {
        /* the awning, and what is done under it */
        const [y0, y1] = [3.7, 3.1];
        G.quad(c, [4.4, y1, -7], [-6.4, y1, -7], [-6.4, y0, -1.3], [4.4, y0, -1.3], 'awning');
        G.quad(shade(c, 0.6), [-6.4, y1 - 0.06, -7], [4.4, y1 - 0.06, -7], [4.4, y0 - 0.06, -1.3], [-6.4, y0 - 0.06, -1.3], 'awning');
        G.solid(-6.4, 4.4, -7, -1.3, 3.1, 3.6, 'awning');
        for (const q of [-6.3, -1, 4.3]) {
          G.box(WHITE, q - 0.06, q + 0.06, -6.95, -6.83, 0, y1, { bare: 't' });
        }
        G.dress(() => {
          for (let q = 0; q < 4; q += 1) {
            G.lathe([DARK, DARK], -5.4 + q * 0.95, -2.2, [[0.4, 0], [0.4, 1.35], [0, 1.35]], 7);
          }
          G.box(0xb9bec6, 0.6, 3.8, -2.6, -1.7, 0, 0.95, { k: 'sheet', top: c });
        });
        Y.person(G, -2.6, 0, -4.2, false);
        Y.person(G, 1.8, 0, -3.4, false);
      } else {
        Y.person(G, 5.8, 0, -2.4, false);
        Y.person(G, 5.1, 0, -3.1, false);
      }
    }
  }
  /* and who drove here, in the last of it */
  for (let u = -t.along + 3; u < t.along - 2; u += 3) {
    if (R.chance(0.7) && free(u, t.across - 3, 1.2)) {
      kit.parkedCar(at(u, t.across - 3).to(0, 0, 0, Math.PI / 2), HUES[Math.floor(R.next() * 8)]);
    }
  }
}
