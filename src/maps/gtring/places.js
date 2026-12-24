/*
 * places.js: what stands beside a surveyed circuit, each thing where it was
 * seen from the air and as big as it was measured: the pits with their
 * garages open to the lane, the stands with their rows, the bridges and
 * gantries over the road, huts, houses, halls, hotels, screens, towers, car
 * parks, camp grounds, ponds. `R.things` is the list (./course.js), and the
 * words whoever looked at the photograph wrote down about each are what its
 * roof and its colours are chosen by. The ones a place is known by are
 * models of their own (./sights.js).
 *
 * NOTHING STANDS ON THE ROAD OR INSIDE ITS WALLS. A survey is good to half
 * a metre and a wall is not: so each is asked how near the road it comes and
 * is cut back behind the wall, or left out when there is nothing left of it.
 *
 * In a frame of these `v` runs away from the road, whichever hand it is on:
 * the front is always the side with the lower v.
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

import {
  circuit, nearest, offEdge, pointAt, squarely,
} from './course.js';
import { circuitGround } from './ground.js';
import { Frame } from './kit.js';
import { works } from './sheds.js';
import { blockOutfit, paddock } from './outfit.js';

export const TEAM = [0xd9372f, 0x24407e, 0x1f8f86, 0xf4b92f, 0xf08a3c, 0x6d4bb0, 0x9cc43c, 0xf3efe6];
const WHITE = 0xf0ece4;
const GREY = 0xb9b4b2;
const DARK = 0x3a3746;
const STEEL = 0x9aa0ac;
const NAVY = 0x24365f;
const SHORT = ['fly', 'ringS', 'tengu', 'shiden', 'raiko', 'okami', 'petal', 'stripe', 'bolt', 'wave'];

/* What a list in R.things has in it. */
export function thing(t) {
  const [kind, x, z, hx, hz, along, across, high, s, d, body, roof, note] = t;
  return {
    kind, x, z, hx, hz, along, across, high, s, d, body, roof, note: note || '', side: d < 0 ? 0 : 1, out: d < 0 ? -1 : 1,
  };
}

const NEAR = {
  s: 0, d: 0, i: 0, j: 0, t: 0, at: 0,
};
/* How far past the wall a place is, metres; minus inside it. */
export function clear(C, x, z) {
  if (!nearest(x, z, -1, NEAR)) {
    return 99;
  }
  const past = Math.abs(NEAR.d) - C.edge[NEAR.d < 0 ? 0 : 1][NEAR.at];
  return past > 0 && !squarely(C, x, z) ? -1 : past;
}

/* The ground without the crown of a wood on it. */
export function footing(G, C) {
  const { x0, z0, step, nx, nz } = G.grid;
  return (x, z) => {
    const h = G.floor(x, z);
    const i = Math.max(0, Math.min(nx - 2, Math.floor((x - x0) / step)));
    const j = Math.max(0, Math.min(nz - 2, Math.floor((z - z0) / step)));
    const u = Math.max(0, Math.min(1, (x - x0) / step - i));
    const v = Math.max(0, Math.min(1, (z - z0) / step - j));
    const c = G.crown;
    const k = (c[j * nx + i] * (1 - u) + c[j * nx + i + 1] * u) * (1 - v) + (c[(j + 1) * nx + i] * (1 - u) + c[(j + 1) * nx + i + 1] * u) * v;
    return k > 0 && clear(C, x, z) > 0.4 ? h - k : h;
  };
}

/* How much of a thing's front has to go for all of it to be behind a wall:
 * null when all of it has. `gap` is what is left between, metres. */
export function cutBack(C, t, gap = 0.75) {
  const o = t.out;
  let v0 = -t.across;
  const n = Math.max(2, Math.ceil(t.along / 4));
  const ok = (v) => {
    for (let q = -n; q <= n; q += 1) {
      const u = (t.along * q) / n;
      if (clear(C, t.x + t.hx * u - t.hz * o * v, t.z + t.hz * u + t.hx * o * v) < gap) {
        return false;
      }
    }
    return true;
  };
  /* and the back of it, on some other part of the lap */
  let v1 = t.across;
  while (v1 > v0 + 0.5 && !ok(v1)) {
    v1 -= 0.5;
  }
  while (v0 < v1 - 0.5 && !(ok(v0) && ok((v0 + v1) / 2))) {
    v0 += 0.4;
  }
  return v1 - v0 < Math.min(1.1, t.across * 1.2) ? null : [v0, v1];
}

/*
 * Everything a builder below needs. `tools` is ./layout.js's:
 * { gaps, person, take, free, flag, teams }.
 */
export class Yard {
  constructor(B, C, R, tools) {
    this.B = B;
    this.C = C;
    this.R = R;
    this.set = circuit();
    this.G = circuitGround();
    this.foot = footing(this.G, C);
    this.tools = tools;
    this.lost = [];
    this.count = {};
  }

  /* The frame of a thing: its middle, v away from the road, y the ground at
   * its front (or the lowest, or the highest, of its corners). */
  frame(t, how = 'mid', cut = null) {
    const o = t.out;
    const F = new Frame(this.B, t.x, t.z, t.hx * o, t.hz * o, 0);
    const past = clear(this.C, t.x, t.z) - Math.hypot(t.along, t.across) * 0.8;
    if (past > 14) {
      F.long = Math.min(48, 13 + past);
      F.fat = Math.min(2.6, 1.3 + past / 40);
    }
    const v0 = cut ? cut[0] : -t.across;
    const v1 = cut ? cut[1] : t.across;
    const hs = [];
    for (const u of [-t.along, 0, t.along]) {
      for (const v of [v0, (v0 + v1) / 2, v1]) {
        const p = F.at(u, 0, v);
        hs.push(this.foot(p[0], p[2]));
      }
    }
    const lo = Math.min(...hs);
    const hi = Math.max(...hs);
    const front = hs[3];
    F.y = how === 'low' ? lo : (how === 'high' ? hi : (how === 'front' ? front : (lo + hi) / 2));
    F.lo = lo - F.y;
    F.hi = hi - F.y;
    return F;
  }

  /* Whether there is a wood there. */
  wooded(x, z) {
    return this.G.floor(x, z) - this.foot(x, z) > 1;
  }

  /* Kept clear of trees and of each other. */
  claim(t, more = 1.5) {
    this.B.plots.push({ x: t.x, z: t.z, hx: t.hx, hz: t.hz, a: t.along + more, c: t.across + more });
  }

  /* A board with one of ./swept.js's prints on it, looking along `n` of the
   * frame: 'f' to the road, 'b' away, 'l' and 'r' along it. */
  board(F, u, y, v, w, h, print, face = 'f') {
    const p = F.at(u, y, v);
    const n = { f: [F.hz, -F.hx], b: [-F.hz, F.hx], l: [-F.hx, -F.hz], r: [F.hx, F.hz] }[face];
    this.B.prints.push({
      x: p[0], y: p[1], z: p[2], w, h, print, hx: n[0], hz: n[1],
    });
  }

  /* A window with a room behind it, in the wall at v = `v` looking to the
   * road (or by `face`). */
  pane(F, u, y, v, w, h, face = 'f', lit = false) {
    const p = F.at(u, y, v);
    const n = { f: [F.hz, -F.hx], b: [-F.hz, F.hx], l: [-F.hx, -F.hz], r: [F.hx, F.hz] }[face];
    this.B.lights.push({
      x: p[0], y: p[1], z: p[2], w, h, nx: n[0], nz: n[1], lit,
    });
  }

  flag(F, u, y, v, h, m) {
    const p = F.at(u, y, v);
    this.tools.flag(p[0], p[1], p[2], h, m);
  }

  person(F, u, y, v, cheer) {
    const p = F.at(u, y, v);
    this.tools.person(p[0], p[1], p[2], cheer);
  }

  note(kind) {
    this.count[kind] = (this.count[kind] || 0) + 1;
  }
}

const has = (t, re) => re.test(t.note);
const shade = (c, k) => {
  const f = (s) => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * k)));
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
export { has, shade };

/* ------------------------------------------------------------------ */
/* The stands                                                          */
/* ------------------------------------------------------------------ */

/*
 * ROWS OF SEATS going up from the front, in blocks with stairs between, a
 * wall behind and sides that come down with them. `roof` is the kind: '' for
 * open, 'flat', 'cloth' for white cloth on masts, 'fold' for one folded like
 * paper, 'curve'. `seat` the seats' colours, block by block.
 */
export function terrace(Y, t, o = {}) {
  const cut = cutBack(Y.C, t);
  if (!cut) {
    Y.lost.push(t);
    return null;
  }
  const { B, R } = Y;
  const F = Y.frame(t, 'front', cut);
  const [v0, v1] = cut;
  const L = t.along;
  const roof = o.roof || '';
  const deep = v1 - v0;
  const bare = o.bare || false;
  const lift = o.lift ?? 1.2;
  /* the seats stop short of the back when there is a roof to hold up */
  const back = roof ? v1 - Math.min(2.4, deep * 0.14) : v1 - 0.4;
  const top = o.top || Math.max(2.4, Math.min(t.high, roof ? t.high * 0.6 : t.high));
  const rows = Math.max(3, Math.min(o.rows || 34, Math.floor((back - v0) / 0.92)));
  const tread = (back - v0) / rows;
  const rise = (top - lift) / rows;
  const c = o.body ?? t.body ?? 0xcfc9c4;
  const foot = Math.min(-1, F.lo - 1);
  const n = Math.max(1, Math.round((2 * L) / 15));
  const w = (2 * L) / n;
  const seat = o.seat || [0xd6342c, 0xf0ece4, 0x2d5fa8, 0xf0ece4];
  /* steps, whole length at a time; on a steel frame there is only air under
   * them, and legs */
  const open = o.open ?? has(t, /steel legs|scaffold|steel grandstand|steel frame/);
  if (!open) {
    F.quad(c, [L, foot, v0], [-L, foot, v0], [-L, lift, v0], [L, lift, v0], 'panel');
  }
  const by = rows > 22 ? 2 : 1;
  /* one step's tread and the riser behind it, in the colours of a picture
   * when there is one, and in one when there is not */
  const runs = (r) => {
    if (!o.paint) {
      return [[-L, L, c]];
    }
    const m = Math.max(1, Math.round((2 * L) / 0.5));
    const out = [];
    for (let q = 0; q < m; q += 1) {
      const hue = o.paint((q + 0.5) / m, (r + 0.5) / rows);
      const x = -L + (2 * L * (q + 1)) / m;
      const last = out[out.length - 1];
      if (last && last[2] === hue) {
        last[1] = x;
      } else {
        out.push([last ? last[1] : -L, x, hue]);
      }
    }
    return out;
  };
  for (let r = 0; r < rows; r += by) {
    const a = v0 + r * tread;
    const h = lift + r * rise;
    const e = Math.min(back, a + tread * by);
    for (const [q0, q1, hue] of runs(r)) {
      F.quad(shade(hue, 1.02), [q0, h, e], [q1, h, e], [q1, h, a], [q0, h, a], 'plain');
      if (r + by < rows) {
        F.quad(o.paint ? shade(hue, 0.94) : shade(hue, 0.86), [q1, h, e], [q0, h, e], [q0, h + rise * by, e], [q1, h + rise * by, e], 'plain');
      }
    }
    if (open) {
      F.quad(shade(c, 0.6), [-L, h - 0.1, a], [L, h - 0.1, a], [L, h - 0.1, e], [-L, h - 0.1, e], 'plain');
      continue;
    }
    for (const s of [-1, 1]) {
      const q = [[s * L, foot, s > 0 ? e : a], [s * L, foot, s > 0 ? a : e], [s * L, h, s > 0 ? a : e], [s * L, h, s > 0 ? e : a]];
      F.quad(shade(c, 0.92), ...q, 'panel', [q[0][2], foot, q[1][2], foot, q[2][2], h, q[3][2], h]);
    }
  }
  if (open) {
    legs(Y, F, {
      L, v0, back, lift, top, foot,
    });
  }
  for (let k = 0; k < n; k += 1) {
    const a = -L + k * w + (k ? 0.75 : 0.4);
    const b = -L + (k + 1) * w - (k + 1 < n ? 0.75 : 0.4);
    const hue = seat[k % seat.length];
    const full = o.full ?? R.range(0.45, 1);
    for (let r = 0; r < rows; r += by) {
      const v = v0 + (r + by * 0.62) * tread;
      const h = lift + r * rise;
      const mix = o.mosaic ? seat[(k * 5 + ((r * 7) >> 2)) % seat.length] : hue;
      if (!bare) {
        F.quad(mix, [b, h, v], [a, h, v], [a, h + 0.5, v + 0.1], [b, h + 0.5, v + 0.1], 'seats', [0, 0, (b - a) * 1, 0, (b - a) * 1, 2.6, 0, 2.6]);
      }
      if (R.next() < full && b - a > 2) {
        const p = F.at(a + 0.2, h + 0.02, v - 0.12);
        const q = F.at(b - 0.2, h + 0.02, v - 0.12);
        if (r === 0) {
          for (let x = a + 0.4; x < b - 0.3; x += 0.66) {
            if (R.chance(0.7)) {
              Y.person(F, x + R.range(-0.08, 0.08), h + 0.02, v - 0.2, R.chance(0.35));
            }
          }
        } else {
          B.fans.push({
            x0: p[0], z0: p[2], x1: q[0], z1: q[2], y: p[1], nx: F.hz, nz: -F.hx,
          });
        }
      }
    }
  }
  /* the wall behind */
  F.box(shade(c, open ? 0.8 : 0.95), -L, L, back, back + (open ? 0.12 : 0.4), open ? top - 0.3 : foot, top + 1.1, { k: open ? 'mesh' : 'panel', back: open ? 0x6f7a76 : undefined });
  /* a parapet along the front with boards on it */
  F.box(o.front ?? WHITE, -L, L, v0 - 0.22, v0, lift, lift + 0.95, { k: 'plain' });
  const near = Y.C.edge[t.side][Math.floor(t.s / Y.C.step) % Y.C.n];
  if (Math.abs(t.d) - t.across - near < 34) {
    for (let u = -L + 5; u < L - 4; u += 9.6) {
      Y.board(F, u, lift + 0.48, v0 - 0.23, 7.2, 0.86, SHORT[Math.floor(R.next() * SHORT.length)]);
    }
  }
  banked(F, {
    L, v0, back, lift, top, foot, open,
  });
  F.solid(-L, L, back - 0.2, back + 0.6, open ? top - 0.6 : foot, top + 1.1, 'stand back');
  if (roof) {
    cover(Y, F, t, {
      ...o, roof, v0, v1: back + 0.4, L, top, foot, n, w,
    });
  }
  Y.claim(t, 2);
  Y.note(roof ? 'roofed' : 'stand');
  if (Math.abs(t.d) - t.across - near < 40 && !o.noFence) {
    fence(Y, t.s - L - 4, t.s + L + 4, t.side);
  }
  return {
    F, v0, v1, L, top,
  };
}

/* THE SOLID of a slope of seats: boxes in steps where it lies along the
 * axes, and round ones side by side under its face where it does not, with
 * its two ends filled in below. */
function banked(F, {
  L, v0, back, lift, top, foot, open,
}) {
  const deep = back - v0;
  const tall = top - lift;
  if (Math.min(Math.abs(F.hx), Math.abs(F.hz)) * 2 * L < 0.25) {
    const steps = Math.max(2, Math.min(7, Math.round(tall / 1.5)));
    for (let q = 0; q < steps; q += 1) {
      const a = v0 + (deep * q) / steps;
      const h = lift + (tall * (q + 0.55)) / steps;
      F.solid(-L, L, a, a + deep / steps + 0.2, Math.max(foot, h - (open ? 1.3 : 2.6)), h, 'stand step');
    }
    return;
  }
  const r = open ? 0.7 : Math.min(1.5, F.fat);
  const l = Math.hypot(deep, tall);
  const n = Math.max(2, Math.ceil((l - 2 * r) / (r * 1.7)) + 1);
  for (let q = 0; q < n; q += 1) {
    const s = r + ((l - 2 * r) * q) / (n - 1);
    const v = v0 + (s * deep) / l + (r * tall) / l;
    const h = lift + (s * tall) / l - (r * deep) / l + 0.35;
    F.rod('stand step', [-L + r, h, Math.min(v, back - r * 0.6)], [L - r, h, Math.min(v, back - r * 0.6)], r);
  }
  if (open) {
    return;
  }
  F.solid(-L, L, v0, v0 + 0.9, foot, lift + 0.8, 'stand front');
  for (let y = foot + 1; y < top - 1.4; y += 1.9) {
    const v = v0 + Math.max(0, (y + 1.2 - lift) / tall) * deep + 1.1;
    if (v < back - 1) {
      for (const s of [-1, 1]) {
        F.rod('stand side', [s * (L - 1.1), y, v], [s * (L - 1.1), y, back - 0.6], 1.1);
      }
    }
  }
}

/* THE FRAME under a stand put up on steel: legs every five metres, braced,
 * with room to fly between them. */
function legs(Y, F, {
  L, v0, back, lift, top, foot,
}) {
  const n = Math.max(1, Math.round((2 * L) / 6.4));
  const at = [0.02, 0.36, 0.7, 1].map((q) => {
    const v = v0 + 0.15 + (back - v0 - 0.3) * q;
    return [v, lift + (top - lift) * Math.max(0, q - 0.03) - 0.2];
  });
  for (let k = 0; k <= n; k += 1) {
    const u = -L + 0.15 + ((2 * L - 0.3) * k) / n;
    at.forEach(([v, h], i) => {
      F.bar(0x8f96a4, [u, foot, v], [u, h, v], 0.17);
      if (h > 2) {
        F.solid(u - 0.14, u + 0.14, v - 0.14, v + 0.14, foot, h, 'stand leg');
      }
      if (i) {
        F.bar(0x8f96a4, [u, 0.4, at[i - 1][0]], [u, h - 0.3, v], 0.1);
      }
    });
    if (k < n) {
      const e = u + (2 * L - 0.3) / n;
      F.dress(() => {
        const [v, h] = at[3];
        F.bar(0x8f96a4, [u, 0.4, v], [e, h - 0.4, v], 0.1);
        F.bar(0x8f96a4, [e, 0.4, v], [u, h - 0.4, v], 0.1);
        F.bar(0x8f96a4, [u, h * 0.5, v], [e, h * 0.5, v], 0.1);
      });
    }
  }
}

/* THE ROOF over a stand, held from behind so nobody has a post in front of
 * them. The gap over the rows is one to fly. */
function cover(Y, F, t, o) {
  const {
    L, v0, v1, top, foot, n, w, roof,
  } = o;
  const c = o.cover ?? t.roof ?? 0xd8d4d0;
  const H = Math.max(top + 3.6, t.high);
  const lip = v0 - Math.min(3, (v1 - v0) * 0.12);
  const under = shade(c, 0.62);
  const every = Math.max(1, Math.round(12 / w));
  const post = o.post ?? 0xe9e5de;
  const beams = roof !== 'cloth';
  for (let k = 0; k <= n; k += every) {
    const u = Math.min(L - 0.3, Math.max(-L + 0.3, -L + k * w));
    F.box(post, u - 0.28, u + 0.28, v1 + 0.1, v1 + 0.8, foot, H + 0.6, { bare: 't' });
    if (beams) {
      F.bar(post, [u, H + 0.35, v1 + 0.4], [u, H - 0.55, lip + 0.3], 0.42);
      F.dress(() => {
        F.bar(post, [u, top + 1.4, v1 + 0.3], [u, H - 0.2, v1 - (v1 - v0) * 0.42], 0.24);
        for (let q = 1; q < 6; q += 1) {
          const a = v1 - ((v1 - lip) * q) / 6;
          F.bar(post, [u, H + 0.3 - (0.9 * q) / 6, a], [u, H - 0.9 + (0.7 * q) / 6, a + 1.4], 0.1);
        }
      });
    }
    F.solid(u - 0.3, u + 0.3, v1 + 0.1, v1 + 0.8, foot, H + 0.6, 'stand column');
  }
  const sheet = (a, b, ya, yb, u0, u1, k = 'sheet') => {
    /* laid so its ribs run down the fall */
    const run = b - a;
    F.quad(c, [u0, yb, b], [u1, yb, b], [u1, ya, a], [u0, ya, a], k, [u0, run, u1, run, u1, 0, u0, 0]);
    F.quad(under, [u0, ya - 0.12, a], [u1, ya - 0.12, a], [u1, yb - 0.12, b], [u0, yb - 0.12, b], 'sheet', [u0, 0, u1, 0, u1, run, u0, run]);
  };
  const y1 = H + 0.9;
  const y0 = H - 0.2;
  if (roof === 'fold') {
    /* folded like paper: a ridge every so many metres, sharp */
    const m = Math.max(2, Math.round((2 * L) / (o.fold || 10.6)));
    const e = (2 * L) / m;
    const tall = o.tall || 3.1;
    for (let k = 0; k < m; k += 1) {
      const a = -L + k * e;
      const b = a + e / 2;
      const d = a + e;
      const lit = c;
      const dim = shade(c, 0.86);
      F.quad(lit, [a, y0, v1 + 1], [b, y0 + tall, v1 + 1], [b, y0 + tall, lip], [a, y0, lip], 'sheet', [0, 0, 0, 6, v1 - lip, 6, v1 - lip, 0]);
      F.quad(dim, [b, y0 + tall, v1 + 1], [d, y0, v1 + 1], [d, y0, lip], [b, y0 + tall, lip], 'sheet', [0, 0, 0, 6, v1 - lip, 6, v1 - lip, 0]);
      F.quad(under, [b, y0 + tall - 0.15, v1 + 1], [a, y0 - 0.15, v1 + 1], [a, y0 - 0.15, lip], [b, y0 + tall - 0.15, lip], 'plain');
      F.quad(shade(under, 0.9), [d, y0 - 0.15, v1 + 1], [b, y0 + tall - 0.15, v1 + 1], [b, y0 + tall - 0.15, lip], [d, y0 - 0.15, lip], 'plain');
      /* the fold's own edge, dark, and its gable to the road */
      F.bar(0xf6f3ec, [a, y0, lip - 0.02], [b, y0 + tall, lip - 0.02], 0.34);
      F.bar(0xf6f3ec, [b, y0 + tall, lip - 0.02], [d, y0, lip - 0.02], 0.34);
      F.bar(post, [a, y0 - 0.2, lip + 0.2], [d, y0 - 0.2, lip + 0.2], 0.2);
    }
    slab(F, -L, L, lip, v1 + 1, y0 + 0.4, y0 + 0.4, 'stand roof', 0.7);
  } else if (roof === 'cloth') {
    /* bays of white cloth, each up to a mast and down to its corners */
    const m = Math.max(1, Math.round((2 * L) / (o.bay || 14)));
    const e = (2 * L) / m;
    const peak = o.peak || 4.4;
    for (let k = 0; k < m; k += 1) {
      const a = -L + k * e;
      const b = a + e;
      const u = (a + b) / 2;
      const v = (lip + v1 + 1) / 2;
      const y = H - 1.2;
      const q = [[a, v1 + 1], [b, v1 + 1], [b, lip], [a, lip]];
      q.forEach(([p, r], i) => {
        const [p2, r2] = q[(i + 1) % 4];
        const m0 = [u + (p - u) * 0.42, y + peak * 0.42, v + (r - v) * 0.42];
        const m1 = [u + (p2 - u) * 0.42, y + peak * 0.42, v + (r2 - v) * 0.42];
        const hue = i % 2 ? shade(c, 0.93) : c;
        F.quad(hue, [p, y, r], [p2, y, r2], m1, m0);
        F.quad(hue, m0, m1, [u, y + peak, v], [u, y + peak, v]);
        F.quad(shade(c, 0.7), [p2, y - 0.05, r2], [p, y - 0.05, r], [m0[0], m0[1] - 0.05, m0[2]], [m1[0], m1[1] - 0.05, m1[2]]);
      });
      F.bar(post, [u, y - 3.4, v1 + 0.4], [u, y + peak + 1.5, v], 0.26);
      F.bar(post, [a, y, v1 + 1], [a, y, lip], 0.16);
      F.bar(post, [a, y, lip], [b, y, lip], 0.2);
      F.solid(a, b, lip, v1 + 1, y - 0.2, y + peak * 0.4, 'stand roof');
    }
    F.bar(post, [L, H - 1.2, v1 + 1], [L, H - 1.2, lip], 0.16);
  } else if (roof === 'curve') {
    const m = 7;
    for (let k = 0; k < m; k += 1) {
      const f = (q) => {
        const a = (q / m) * 2.1;
        return [v1 + 1.4 - (v1 + 1.4 - lip) * (q / m), H + 1.8 * Math.sin(a) - 1.1 * (q / m) * (q / m)];
      };
      const [va, ya] = f(k);
      const [vb, yb] = f(k + 1);
      sheet(vb, va, yb, ya, -L, L);
      F.solid(-L, L, vb, va, Math.min(ya, yb) - 0.2, Math.max(ya, yb), 'stand roof');
    }
  } else {
    sheet(lip, v1 + 1.2, y0, y1, -L - 0.4, L + 0.4);
    const edge = o.edge ?? WHITE;
    F.box(edge, -L - 0.45, L + 0.45, lip - 0.16, lip, y0 - 0.75, y0 + 0.12, {});
    F.quad(edge, [-L - 0.42, y0 - 0.3, lip], [-L - 0.42, y1 - 0.3, v1 + 1.2], [-L - 0.42, y1 + 0.05, v1 + 1.2], [-L - 0.42, y0 + 0.05, lip]);
    F.quad(edge, [L + 0.42, y1 - 0.3, v1 + 1.2], [L + 0.42, y0 - 0.3, lip], [L + 0.42, y0 + 0.05, lip], [L + 0.42, y1 + 0.05, v1 + 1.2]);
    slab(F, -L - 0.4, L + 0.4, lip, v1 + 1.2, y0, y1, 'stand roof', 0.45);
    if (o.word) {
      Y.board(F, 0, y0 + 0.95, lip - 0.1, Math.min(34, L * 1.5), Math.min(2.5, L * 0.11), o.word);
      const b = Math.min(17.2, L * 0.76);
      F.box(NAVY, -b, b, lip - 0.06, lip + 0.12, y0 - 0.4, y0 + 0.95 + Math.min(1.3, L * 0.06), {});
    }
  }
  if (2 * L > 24) {
    const p = F.at(0, 0, v0 - 0.5);
    Y.tools.gaps.push({
      x: p[0], z: p[2], w: Math.min(40, L * 1.4), h0: F.y + top * 0.4 + 2, h1: F.y + H - 1.2, along: Math.abs(F.hx) > Math.abs(F.hz) ? 'x' : 'z', name: o.name || 'Under the stand roof',
    });
  }
  const m = Math.max(2, Math.round(L / 11));
  if (roof === 'flat') {
    for (let k = 0; k <= m; k += 1) {
      Y.flag(F, -L + 2 + (k * (2 * L - 4)) / m, y1 - 0.1, v1 + 0.6, 4.2, Y.tools.teams[(k + Math.floor(t.s)) % Y.tools.teams.length]);
    }
  }
}

/* A roof's solid: thin boxes that step with its fall. */
function slab(F, u0, u1, v0, v1, ya, yb, name, th) {
  const n = Math.max(2, Math.min(5, Math.ceil((v1 - v0) / 4)));
  for (let q = 0; q < n; q += 1) {
    const y = ya + ((yb - ya) * (q + 0.5)) / n;
    F.solid(u0, u1, v0 + ((v1 - v0) * q) / n, v0 + ((v1 - v0) * (q + 1)) / n, y - th, y, name);
  }
}

/* THE CATCH FENCE behind a wall, from s0 to s1: posts, and wire you can see
 * through and a quad cannot fly through. One stretch only once. */
export function fence(Y, s0, s1, side) {
  const { C, B } = Y;
  const sg = side ? 1 : -1;
  const p = {};
  const q = {};
  const off = { d: 0, r: 0 };
  const at = (s, o) => {
    const u = (((s % C.length) + C.length) % C.length) / C.step;
    const i = Math.floor(u) % C.n;
    const j = (i + 1) % C.n;
    const t = u - Math.floor(u);
    const e = C.edge[side][i] * (1 - t) + C.edge[side][j] * t;
    pointAt(s, sg * (e + Math.max(offEdge(C, side, j, off).d, offEdge(C, side, i, off).d) + 0.63), o);
    o.y = Math.min(Y.foot(o.x, o.z), o.y + 0.4);
    o.i = i;
    o.r = off.r < 0.2 ? 0.06 : Math.min(0.26, off.r);
    return i;
  };
  at(s0, p);
  /* eight metres a length, and two where the run off opens out at once: a
   * long one there would cut the corner of it */
  const m = {};
  for (let s = s0; s < s1;) {
    let to = Math.min(s1, s + 8);
    at(to, q);
    for (let u = s + 2; u < to; u += 2) {
      at(u, m);
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      if (Math.abs((m.x - p.x) * (q.z - p.z) - (m.z - p.z) * (q.x - p.x)) > 0.12 * l) {
        to = s + 2;
        at(to, q);
        break;
      }
    }
    const key = `${side}:${to - s > 2.1 ? Math.floor(p.i / 4) : `${p.i}s`}`;
    /* none down the middle of a run off two parts of the lap share */
    if (!B.fenced.has(key) && [p.i, q.i].every((i) => [0, 2, 4, C.n - 2].every((o) => !C.open[side][(i + o) % C.n]))) {
      B.fenced.add(key);
      B.wire.push([p.x, p.y, p.z, q.x, q.y, q.z, 3.9]);
      for (const h of [1.35, 2.1, 2.85, 3.6]) {
        B.cap('dhMetal', [p.x, p.y + h, p.z], [q.x, q.y + h, q.z], Math.min(p.r, q.r), { draw: false, name: 'catch fence', kind: 'wall' });
      }
    }
    Object.assign(p, q);
    s = to;
  }
}

function stand(Y, t) {
  const seats = has(t, /blue/) ? [0x2d5fa8, 0x3a72bd] : (has(t, /red/) ? [0xc9352c, 0xd64a3c] : (has(t, /grey|concrete|bare/) ? null : [0xf0ece4, 0xd6342c, 0xf0ece4, 0x2d5fa8]));
  const bare = has(t, /concrete steps|concrete terrace|bare terrace|bare .*terrace|grass bank/);
  return terrace(Y, t, {
    seat: seats || [0xd9d4d0, 0xcac4c1], bare, body: t.body ?? 0xc9c3be, front: has(t, /flag|painted/) ? 0xf4b92f : undefined, ...(Y.set.look && Y.set.look.stand),
  });
}

function roofed(Y, t) {
  const roof = has(t, /fold|zig ?zag/) ? 'fold' : (has(t, /cloth|tent|canvas|masts/) ? 'cloth' : (has(t, /curved|curving/) ? 'curve' : 'flat'));
  return terrace(Y, t, {
    roof, seat: has(t, /red seat/) ? [0xc9352c, 0xd64a3c] : (has(t, /blue seat/) ? [0x2d5fa8, 0x3a72bd] : [0xf0ece4, 0xd6342c, 0x2d5fa8]), edge: has(t, /yellow front|yellow edge/) ? 0xf4b92f : undefined, word: roof === 'flat' && t.along > 28 ? ['ring', 'webfpv', 'grid'][Y.count.roofed % 3 || 0] : null,
  });
}

/* ------------------------------------------------------------------ */
/* The pits                                                            */
/* ------------------------------------------------------------------ */

/*
 * GARAGES in bays, open to the lane, cars in most of them, some open at the
 * back too; a storey of glass over them behind a deck people stand on; and
 * the roof, with its edge in a colour. The floor of each bay is the ground's
 * own there, so a lane on a slope is one. `o.over(F, { a, b, y ... })` makes
 * what stands on the deck of each length instead of that storey of glass.
 */
export function pits(Y, t, o = {}) {
  const { B, R, C } = Y;
  const cut = cutBack(C, t, 7) || cutBack(C, t, 1.2);
  if (!cut) {
    Y.lost.push(t);
    return null;
  }
  const F = Y.frame(t, 'front', cut);
  const [v0, v1] = cut;
  const L = t.along;
  const bay = 7.6;
  const n = Math.max(2, Math.round((2 * L) / bay));
  const w = (2 * L) / n;
  const D = Math.min(13, v1 - v0 - 1);
  const c = t.body ?? o.body ?? WHITE;
  const top = t.roof ?? o.roof ?? 0xcfd2d6;
  const H = Math.max(t.high, 5.4);
  const lip = o.lip ?? 0xd9372f;
  const ys = [];
  for (let k = 0; k <= n; k += 1) {
    const p = F.at(-L + k * w, 0, v0 - 1);
    ys.push(Y.foot(p[0], p[2]) - F.y);
  }
  for (let k = 0; k <= n; k += 1) {
    const u = -L + k * w;
    const y = Math.min(ys[k], ys[Math.max(0, k - 1)]);
    F.box(c, u - 0.32, u + 0.32, v0, v0 + D, y - 1, ys[k] + 4.2, { k: 'plain', bare: 't' });
    F.solid(u - 0.32, u + 0.32, v0, v0 + D, y - 1, ys[k] + 4.2, 'pit pier');
    F.box(TEAM[k % 8], u - 0.36, u + 0.36, v0 - 0.06, v0, ys[k] + 2.9, ys[k] + 4.1, { bare: 'bt' });
  }
  for (let k = 0; k < n; k += 1) {
    const a = -L + k * w + 0.32;
    const b = a + w - 0.64;
    const y = (ys[k] + ys[k + 1]) / 2;
    const team = TEAM[(k * 3 + 1) % 8];
    const open = k % 3 === 1;
    F.quad(0xa9a5a6, [a, y + 0.03, v0 + D], [b, y + 0.03, v0 + D], [b, y + 0.03, v0 - 0.6], [a, y + 0.03, v0 - 0.6], 'plain');
    const back = v0 + D;
    if (open) {
      F.box(shade(c, 0.9), a, a + 1.4, back - 0.25, back, y - 0.5, y + 4.2, { bare: 't' });
      F.box(shade(c, 0.9), b - 1.4, b, back - 0.25, back, y - 0.5, y + 4.2, { bare: 't' });
      F.box(team, a + 1.4, b - 1.4, back - 0.25, back, y + 3, y + 4.2, { k: 'shutter', bare: 't', under: true });
      F.solid(a, a + 1.4, back - 0.5, back, y - 0.5, y + 4.2, 'pit wall');
      F.solid(b - 1.4, b, back - 0.5, back, y - 0.5, y + 4.2, 'pit wall');
      F.solid(a, b, back - 0.5, back, y + 3, y + 4.2, 'pit wall');
    } else {
      F.quad(shade(c, 0.82), [b, y, back - 0.25], [a, y, back - 0.25], [a, y + 4.2, back - 0.25], [b, y + 4.2, back - 0.25], 'panel');
      F.solid(a, b, back - 0.5, back, y - 0.5, y + 4.2, 'pit wall');
    }
    /* the shutter, rolled most of the way up, the team's colour */
    F.box(team, a, b, v0 + 0.1, v0 + 0.4, y + 3.35, y + 4.2, { k: 'shutter', bare: 't', under: true });
    F.quad(0x8d8a94, [a, y + 4.18, v0], [b, y + 4.18, v0], [b, y + 4.18, back], [a, y + 4.18, back], 'sheet');
    F.dress(() => {
      F.box(team, a + 0.2, a + 2.4, back - 1, back - 0.4, y, y + 1.9, { k: 'shutter' });
      F.box(DARK, b - 2.6, b - 0.4, back - 1.1, back - 0.4, y, y + 0.95, {});
      F.box(0x2a4870, b - 2.3, b - 0.7, back - 0.5, back - 0.4, y + 1.2, y + 2.2, { k: 'times' });
      F.box(TEAM[(k * 5) % 8], a + 0.1, a + 0.5, v0 + 2, v0 + 4.4, y, y + 1.1, {});
      for (let q = 0; q < 2; q += 1) {
        F.lathe([0x2c2a33, 0x3a3842, 0x2c2a33, 0x55525e], b - 0.8, v0 + 3 + q * 1.0, [[0.36, y], [0.38, y + 0.5], [0.38, y + 1.1], [0.3, y + 1.32], [0, y + 1.32]], 8);
      }
      /* its own: the team's colour round the walls with a white line over it,
       * the car's place painted on the floor, two lengths of lamp overhead,
       * whose car it is on the wall behind, and somebody there */
      const f = v0 + 0.5;
      for (const [y0, y1, c0] of [[0, 1.12, team], [1.12, 1.24, WHITE]]) {
        F.quad(c0, [a + 0.02, y + y0, back], [a + 0.02, y + y0, f], [a + 0.02, y + y1, f], [a + 0.02, y + y1, back]);
        F.quad(c0, [b - 0.02, y + y0, f], [b - 0.02, y + y0, back], [b - 0.02, y + y1, back], [b - 0.02, y + y1, f]);
        if (!open) {
          F.quad(c0, [b, y + y0, back - 0.27], [a, y + y0, back - 0.27], [a, y + y1, back - 0.27], [b, y + y1, back - 0.27]);
        }
      }
      const mid = (a + b) / 2;
      const mat = (c0, u, v2, v3, h) => F.quad(c0, [mid - u, y + h, v3], [mid + u, y + h, v3], [mid + u, y + h, v2], [mid - u, y + h, v2]);
      mat(WHITE, 1.72, v0 + 1.1, v0 + 7.3, 0.036);
      mat(shade(team, 0.8), 1.6, v0 + 1.22, v0 + 7.18, 0.042);
      for (const u of [-1.9, 1.9]) {
        F.quad(0xfff6dc, [mid + u - 0.13, y + 4.14, v0 + 1.2], [mid + u + 0.13, y + 4.14, v0 + 1.2], [mid + u + 0.13, y + 4.14, back - 1.6], [mid + u - 0.13, y + 4.14, back - 1.6], 'lamp');
      }
      if (!open) {
        Y.board(F, mid, y + 2.86, back - 0.3, 5, 0.74, ['tengu', 'shiden', 'raiko', 'okami'][k % 4]);
      }
      if (k % 3 !== 1) {
        Y.person(F, mid - 2.3, y, v0 + 3.2, false);
        Y.person(F, mid + 2.1, y, v0 + 6.4, false);
      }
    });
    if (k % 4 !== 2 && B.parked.length < 40) {
      const p = F.at((a + b) / 2, y, v0 + 4.2 + R.range(-0.4, 0.5));
      B.parked.push({
        x: p[0], y: p[1], z: p[2], hx: F.hz, hz: -F.hx, livery: k,
      });
    }
    if (open && k % 9 === 1) {
      const p = F.at((a + b) / 2, y, back);
      Y.tools.gaps.push({
        x: p[0], z: p[2], w: b - a - 3.2, h0: p[1], h1: p[1] + 3, along: Math.abs(F.hx) > Math.abs(F.hz) ? 'x' : 'z', name: `Garage ${k + 1}`,
      });
    }
  }
  /* over them: the deck, the glass, the roof, in lengths that step with
   * the hill the straight is on */
  const m = Math.max(1, Math.round(n / 5));
  for (let k = 0; k < m; k += 1) {
    const i0 = Math.round((k * n) / m);
    const i1 = Math.round(((k + 1) * n) / m);
    const a = -L + i0 * w - (k ? 0 : 0.6);
    const b = -L + i1 * w + (k + 1 < m ? 0 : 0.6);
    const y = Math.max(...ys.slice(i0, i1 + 1)) + 4.2;
    const e = Math.max(0, H - 4.6);
    F.box(c, a, b, v0 - 2.6, v1, y, y + 0.5, { k: 'plain', under: true, low: shade(c, 0.7) });
    F.solid(a, b, v0 - 2.6, v1, y - 0.1, y + 0.5, 'pit deck');
    F.box(shade(c, 0.94), a, b, v0 + D, v1, y - 6, y, { k: 'panel', bare: 'ft' });
    F.solid(a, b, v0 + D + 1, v1, y - 5, y, 'pit back');
    if (o.over) {
      /* what is over the garages is what tells one circuit's pits from
       * another's (./sights.js) */
      o.over(F, {
        a, b, y, y0: k ? (y + Math.max(...ys.slice(Math.round(((k - 1) * n) / m), i0 + 1)) + 4.2) / 2 : y, y1: k + 1 < m ? (y + Math.max(...ys.slice(i1, Math.round(((k + 2) * n) / m) + 1)) + 4.2) / 2 : y, v0, v1, e, w, first: k === 0, last: k + 1 === m, k,
      });
    } else if (e > 1.6) {
      const set = o.setback ?? 3;
      F.box(WHITE, a, b, v0 - 2.6, v0 - 2.46, y + 0.5, y + 1.5, { k: 'plain' });
      const f = o.glass === false ? 'office' : 'glass';
      const y1 = y + 0.5 + e - 0.5;
      F.box(f === 'glass' ? 0xe9e5de : c, a, b, v0 + set, v1 - 1, y + 0.5, y1, { k: f, bare: 't', endK: 'office', backK: 'office', shift: a });
      F.solid(a, b, v0 + set, v1 - 1, y + 0.5, y1, 'pit club');
      F.box(top, a - 0.3, b + 0.3, v0 - 1.4, v1 + 0.6, y1, y1 + 0.45, { k: 'plain', topK: 'sheet', under: true, low: shade(top, 0.66) });
      F.quad(lip, [b + 0.3, y1 + 0.08, v0 - 1.43], [a - 0.3, y1 + 0.08, v0 - 1.43], [a - 0.3, y1 + 0.36, v0 - 1.43], [b + 0.3, y1 + 0.36, v0 - 1.43]);
      F.solid(a - 0.3, b + 0.3, v0 - 1.4, v1 + 0.6, y1, y1 + 0.45, 'pit roof');
      for (let q = i0; q <= i1; q += 2) {
        const u = -L + q * w;
        F.box(WHITE, u - 0.12, u + 0.12, v0 - 1.1, v0 - 0.86, y + 0.5, y1, { bare: 't' });
      }
      F.solid(a, b, v0 - 2.7, v0 - 2.4, y + 0.5, y + 1.5, 'pit rail');
      F.dress(() => {
        for (let q = i0; q < i1; q += 3) {
          const u = -L + (q + 0.5) * w;
          F.box(GREY, u - 1.4, u + 1.4, v1 - 4, v1 - 2, y1 + 0.45, y1 + 1.5, { k: 'sheet' });
        }
      });
      for (let u = a + 1; u < b - 1; u += 1.05) {
        if (R.chance(0.34)) {
          Y.person(F, u, y + 0.5, v0 - 1.9 + R.range(-0.2, 0.3), R.chance(0.3));
        }
      }
    } else {
      F.box(top, a - 0.2, b + 0.2, v0 - 2.7, v1 + 0.1, y + 0.5, y + 0.8, { topK: 'sheet' });
    }
  }
  Y.claim(t, 3);
  Y.note('pits');
  perches(Y, t);
  if (t.along > 30 && o.lane !== false) {
    lane(Y, F, L, v0, t);
  }
  return {
    F, v0, v1, L, n, w,
  };
}

/* The lane between the garages and the pit wall: two white lines and the
 * boxes the cars are worked on in, on the ground there. */
function lane(Y, F, L, v0, t) {
  const { C } = Y;
  const i = Math.floor(t.s / C.step) % C.n;
  const wall = Math.abs(t.d) - t.across - C.edge[t.side][i];
  if (wall < 9) {
    return;
  }
  const y = (u, v) => {
    const p = F.at(u, 0, v);
    return Y.foot(p[0], p[2]) - F.y + 0.035;
  };
  const strip = (c, a, b, e, f, k = 'plain') => F.quad(c, [a, y(a, f), f], [b, y(b, f), f], [b, y(b, e), e], [a, y(a, e), e], k);
  F.dress(() => {
    for (let u = -L; u < L; u += 7.6) {
      const b = Math.min(L, u + 7.6);
      strip(0x6f6d78, u, b, v0 - 9.4, v0 - 4.6);
      strip(0xf3efe6, u, b, v0 - 4.75, v0 - 4.55);
      strip(0xf3efe6, u, b, v0 - 9.5, v0 - 9.3);
      strip(TEAM[(Math.round((u + L) / 7.6) * 3 + 1) % 8], u + 0.6, u + 0.8, v0 - 4.4, v0 - 0.8);
      strip(0xf4b92f, u + 1.2, b - 1.2, v0 - 0.95, v0 - 0.8);
    }
  });
}

/* THE PIT WALL'S PERCHES: a team's desk under a little roof, every other
 * garage, looking over the wall at the road. */
function perches(Y, t) {
  const { C, B } = Y;
  let k = 0;
  const p = {};
  for (let s = t.s - t.along + 8; s < t.s + t.along - 6; s += 15.2) {
    const i = Math.floor((((s % C.length) + C.length) % C.length) / C.step) % C.n;
    const d = C.edge[t.side][i] + 2.1;
    pointAt(s, t.out * d, p);
    const F = new Frame(B, p.x, p.z, p.hx * t.out, p.hz * t.out, Y.foot(p.x, p.z));
    if (clear(C, p.x, p.z) < 1.4 || Math.abs(t.d) - t.across - d < 7) {
      continue;
    }
    const team = TEAM[(k * 3 + 1) % 8];
    F.box(team, -1.6, 1.6, -0.6, 0.5, 0, 1.05, {});
    F.box(team, -1.9, 1.9, -1.1, 0.9, 2.5, 2.66, { under: true, low: shade(team, 0.6) });
    for (const u of [-1.6, 1.6]) {
      F.box(STEEL, u - 0.05, u + 0.05, -0.5, -0.4, 1, 2.5, { bare: 't' });
    }
    F.dress(() => {
      for (let q = -1; q < 2; q += 1) {
        F.quad(0xffffff, [q * 1.05 - 0.45, 1.15, 0.1], [q * 1.05 + 0.45, 1.15, 0.1], [q * 1.05 + 0.45, 1.8, 0.1], [q * 1.05 - 0.45, 1.8, 0.1], q ? 'times' : 'show', [0, 0, 1, 0, 1, 1, 0, 1]);
      }
    });
    F.solid(-1.6, 1.6, -0.6, 0.5, 0, 1.05, 'perch');
    F.solid(-1.9, 1.9, -1.1, 0.9, 2.4, 2.7, 'perch roof');
    Y.person(F, -0.7, 0, 1.2, false);
    Y.person(F, 0.7, 0, 1.3, false);
    k += 1;
  }
}

/* ------------------------------------------------------------------ */
/* Over the road                                                       */
/* ------------------------------------------------------------------ */

const SPANS = ['one', 'two', 'webfpv', 'ring'];

/* The frame of something across the road: u along the way the cars go, v
 * from the left hand to the right, y the road's own there. */
export function across(Y, t) {
  const p = pointAt(t.s, 0, {});
  const F = new Frame(Y.B, p.x, p.z, p.hx, p.hz, p.y);
  const i = Math.floor(t.s / Y.C.step) % Y.C.n;
  const L = -(Y.C.edge[0][i]);
  const Rr = Y.C.edge[1][i];
  let v0 = t.d - t.across;
  let v1 = t.d + t.across;
  /* its feet are behind the walls, however the survey has them */
  const reach = (v, e) => (Math.abs(v) < Math.abs(e) + 1.1 ? e + Math.sign(e) * 1.6 : v);
  const over = [v0 < L + 3, v1 > Rr - 3];
  if (over[0]) {
    v0 = reach(v0, L);
  }
  if (over[1]) {
    v1 = reach(v1, Rr);
  }
  return {
    F, v0, v1, L, R: Rr, over, p,
  };
}

export const footAt = (Y, F, u, v) => {
  const p = F.at(u, 0, v);
  return Math.min(Y.foot(p[0], p[2]) - F.y, 1) - 0.8;
};

/* A GANTRY: a lattice beam over the road on two legs, or on one from the
 * side, with a board of ours on it both ways. */
export function gantry(Y, t, o = {}) {
  const {
    F, v0, v1, L, R, over, p,
  } = across(Y, t);
  const c = t.body ?? (has(t, /white/) ? 0xe9e6df : 0x8f96a4);
  const H = Math.max(6.9, t.high + 0.6);
  const size = has(t, /thin|slim/) ? 0.8 : 1.15;
  const y = H - size / 2;
  const legs = [];
  /* some stand over a road beside this one and not over this one at all: a
   * leg at each end, and a board as long as their own beam. Measured by this
   * road they had one of less than no length, upside down */
  const beside = v1 < L + 1 || v0 > R - 1;
  if (beside || over[0] || v0 < L) {
    legs.push(v0);
  }
  if (beside || over[1] || v1 > R) {
    legs.push(v1);
  }
  if (!legs.length) {
    /* neither end is off the road: it hangs on an arm from the nearer */
    legs.push(Math.abs(v0 - L) < Math.abs(R - v1) ? L - 1.6 : R + 1.6);
  }
  const a = Math.min(v0, ...legs);
  const b = Math.max(v1, ...legs);
  F.truss(c, [0, y, a], [0, y, b], size, { w: 0.11, fine: true });
  F.solid(-size / 2, size / 2, a, b, H - size, H, 'gantry');
  for (const v of legs) {
    const f = footAt(Y, F, 0, v);
    F.truss(c, [0, f, v], [0, H, v], size * 0.9, { w: 0.13, fine: true });
    F.solid(-size * 0.45, size * 0.45, v - size * 0.45, v + size * 0.45, f, H, 'gantry leg');
    F.box(0xcfc9c4, -0.9, 0.9, v - 0.9, v + 0.9, f, Math.max(f + 0.9, 0.35), { k: 'panel' });
  }
  const from = beside ? a : Math.max(a, L);
  const to = beside ? b : Math.min(b, R);
  const mid = (from + to) / 2;
  const wide = to - from - 1;
  const w = Math.min(o.wide || 15, wide * 0.86);
  const h = w > 11 ? w * 0.082 : 1.05;
  const print = o.print || SPANS[(Y.count.gantry || 0) % SPANS.length];
  const cell = w > 9 ? print : SHORT[(Y.count.gantry || 0) % SHORT.length];
  const bh = w > 9 ? Math.max(1.05, h) : Math.min(1.25, w / 4);
  F.box(NAVY, -size / 2 - 0.16, size / 2 + 0.16, mid - w / 2 - 0.12, mid + w / 2 + 0.12, y - bh / 2 - 0.08, y + bh / 2 + 0.08, { under: true });
  Y.board(F, -size / 2 - 0.18, y, mid, w, bh, cell, 'l');
  Y.board(F, size / 2 + 0.18, y, mid, w, bh, cell, 'r');
  if (o.lights) {
    /* five lamps, two high, under it, for the cars behind the line */
    F.box(0x1d1b26, -size / 2 - 0.1, size / 2 - 0.1, mid - 3.2, mid + 3.2, H - size - 1.25, H - size - 0.05, { under: true });
    F.solid(-size / 2, size / 2, mid - 3.2, mid + 3.2, H - size - 1.25, H - size, 'start lights');
    for (let k = 0; k < 5; k += 1) {
      const q = F.at(-size / 2 - 0.14, H - size - 0.62, mid - 2.4 + k * 1.2);
      Y.B.lamps.push({
        x: q[0], y: q[1], z: q[2], n: k,
      });
    }
    Y.tools.gaps.push({
      x: p.x, z: p.z, w: Math.min(18, R - L - 2), h0: p.y + 0.4, h1: p.y + H - size - 1.4, along: Math.abs(p.hx) > Math.abs(p.hz) ? 'z' : 'x', name: 'Start lights',
    });
  }
  Y.note('gantry');
}

/* A RAISED WAY on piers that is not over the road: over a service road, or
 * from a building to a deck. It goes the longer way of the two. */
export function walkway(Y, t) {
  const long = t.along > t.across;
  const F = Y.frame(t, 'mid');
  const G = long ? F : F.to(0, 0, 0, Math.PI / 2);
  const L = long ? t.along : t.across;
  const w = Math.min(long ? t.across : t.along, 3);
  const c = t.body ?? 0xe4dfd6;
  const y = Math.max(3.4, t.high - 2.8);
  let from = -L;
  let to = L;
  const ok = (u) => {
    const p = G.at(u, 0, 0);
    return clear(Y.C, p[0], p[2]) > w * 0.4 || Y.foot(p[0], p[2]) + 5 < G.y + y;
  };
  while (from < to - 2 && !ok(from)) {
    from += 0.6;
  }
  while (to > from + 2 && !ok(to)) {
    to -= 0.6;
  }
  G.box(c, from, to, -w, w, y, y + 0.45, { under: true, low: shade(c, 0.6), solid: 'walkway' });
  for (const s of [-1, 1]) {
    G.box(c, from, to, s * w - 0.05, s * w + 0.05, y + 0.45, y + 1.6, { k: 'boards', bare: 't' });
    G.solid(from, to, s * w - 0.1, s * w + 0.1, y + 0.45, y + 1.6, 'walkway rail');
  }
  G.box(t.roof ?? c, from, to, -w - 0.3, w + 0.3, y + 2.7, y + 2.95, { topK: 'sheet', under: true, low: shade(c, 0.7), solid: 'walkway roof' });
  const n = Math.max(1, Math.round((to - from) / 9));
  for (let k = 0; k <= n; k += 1) {
    const u = from + 0.4 + ((to - from - 0.8) * k) / n;
    const p = G.at(u, 0, 0);
    const f = Y.foot(p[0], p[2]) - G.y - 0.8;
    for (const s of [-1, 1]) {
      G.box(STEEL, u - 0.14, u + 0.14, s * (w - 0.3) - 0.14, s * (w - 0.3) + 0.14, f, y + 2.7, { bare: 't' });
      G.solid(u - 0.16, u + 0.16, s * (w - 0.3) - 0.16, s * (w - 0.3) + 0.16, f, y, 'walkway leg');
    }
  }
  Y.claim(t, 1);
  Y.note('walkway');
}

/*
 * A FOOTBRIDGE: a deck over the road between two stair towers, open with a
 * rail or roofed and glazed. Flown under, over, and where it is open through.
 */
export function footbridge(Y, t, o = {}) {
  if (t.d - t.across > -3 || t.d + t.across < 3 || has(t, /not over the track/)) {
    walkway(Y, t);
    return;
  }
  const {
    F, v0, v1, L, R, p,
  } = across(Y, t);
  const wide = Math.max(1.3, Math.min(4, t.along));
  const c = t.body ?? (has(t, /dark/) ? 0x3a4256 : (has(t, /white/) ? 0xf0ece4 : 0xe4dfd6));
  const lid = t.roof ?? c;
  const closed = o.closed ?? has(t, /cover|roof|glaz|walkway/);
  const y = Math.max(6.1, Math.min(7.6, t.high - (closed ? 2.8 : 1.4)));
  F.box(c, -wide, wide, v0, v1, y, y + 0.6, { k: 'plain', under: true, low: shade(c, 0.6), bare: '' });
  F.solid(-wide, wide, v0, v1, y, y + 0.6, 'footbridge');
  const mid = (L + R) / 2;
  const lean = o.bowed ? 0.7 : 0;
  for (const s of [-1, 1]) {
    const u = s * wide;
    if (o.bowed) {
      /* sides that lean out and rise to the middle, with bare rafters over */
      const n = 10;
      const f = (q) => {
        const g = (q / n) * 2 - 1;
        return 1.1 + 1.5 * (1 - g * g);
      };
      for (let q = 0; q < n; q += 1) {
        const a = v0 + ((v1 - v0) * q) / n;
        const b = v0 + ((v1 - v0) * (q + 1)) / n;
        const P = [[u, y, a], [u, y, b], [u + s * lean, y + f(q + 1), b], [u + s * lean, y + f(q), a]];
        const Q = s > 0 ? P : [P[1], P[0], P[3], P[2]];
        F.quad(c, Q[1], Q[0], Q[3], Q[2], 'boards');
        F.quad(shade(c, 0.7), Q[0], Q[1], Q[2], Q[3], 'boards');
      }
    } else if (closed) {
      F.box(lid, u - 0.08, u + 0.08, v0, v1, y + 0.6, y + 1.5, { k: 'plain', bare: 't' });
      F.box(0xe9e5de, u - 0.06, u + 0.06, v0, v1, y + 1.5, y + 2.9, { k: 'glass', bare: 't' });
    } else {
      F.box(c, u - 0.05, u + 0.05, v0, v1, y + 1.55, y + 1.68, {});
      F.dress(() => {
        for (let v = v0 + 1; v < v1; v += 1.6) {
          F.box(c, u - 0.04, u + 0.04, v - 0.04, v + 0.04, y + 0.6, y + 1.55, { bare: 't' });
        }
      });
    }
    F.solid(u - 0.15, u + 0.15, v0, v1, y + 0.6, y + (closed ? 2.9 : 1.7), 'bridge rail');
    if (R - L > 9 && o.print !== '') {
      Y.board(F, u + s * 0.1, y + 0.3, mid, Math.min(13.6, R - L - 2), 1.05, o.print || SPANS[(Y.count.bridge || 0) % 3], s > 0 ? 'r' : 'l');
      F.box(NAVY, u - 0.04, u + s * 0.08, mid - Math.min(6.9, (R - L) / 2 - 0.9), mid + Math.min(6.9, (R - L) / 2 - 0.9), y - 0.25, y + 0.85, {});
    }
  }
  if (closed && has(t, /arched/)) {
    /* half a barrel for a roof, ribbed */
    const n = 6;
    for (let q = 0; q < n; q += 1) {
      const P = (k, v, r) => [-Math.cos((k / n) * Math.PI) * (wide + r), y + 2.6 + Math.sin((k / n) * Math.PI) * (wide * 0.62 + r), v];
      F.quad(lid, P(q, v0, 0.3), P(q, v1, 0.3), P(q + 1, v1, 0.3), P(q + 1, v0, 0.3), 'sheet', [0, 0, v1 - v0, 0, v1 - v0, 1.2, 0, 1.2]);
      F.quad(shade(lid, 0.7), P(q, v1, 0.2), P(q, v0, 0.2), P(q + 1, v0, 0.2), P(q + 1, v1, 0.2));
    }
    F.solid(-wide - 0.3, wide + 0.3, v0, v1, y + 2.9, y + 3.2 + wide * 0.5, 'bridge roof');
  } else if (closed) {
    F.box(lid, -wide - 0.4, wide + 0.4, v0, v1, y + 2.9, y + 3.2, { topK: 'sheet', under: true, low: shade(lid, 0.7) });
    F.solid(-wide - 0.4, wide + 0.4, v0, v1, y + 2.9, y + 3.2, 'bridge roof');
  }
  if (o.bowed) {
    F.dress(() => {
      for (let v = v0 + 1; v < v1; v += 2.2) {
        const g = ((v - v0) / (v1 - v0)) * 2 - 1;
        F.bar(0x8a6a4c, [-wide - lean, y + 1.1 + 1.5 * (1 - g * g), v], [wide + lean, y + 1.1 + 1.5 * (1 - g * g), v], 0.16);
      }
    });
  }
  /* the towers with the stairs in them, or piers where it runs on past */
  for (const [v, e] of [[v0, L], [v1, R]]) {
    const out = Math.sign(v) || 1;
    const at = Math.abs(v) < Math.abs(e) + 7 ? v + out * 1.4 : v;
    const f = footAt(Y, F, 0, at);
    const h = closed ? y + 3.6 : y + 0.6;
    F.box(shade(c, 0.95), -wide - 0.5, wide + 0.5, at - 1.6, at + 1.6, f, h, { k: 'panel', topK: 'plain' });
    F.solid(-wide - 0.5, wide + 0.5, at - 1.6, at + 1.6, f, h, 'bridge tower');
    F.box(0xd9372f, -wide - 0.6, wide + 0.6, at - 1.7, at + 1.7, h, h + 0.3, {});
    if (Math.abs(v) > Math.abs(e) + 9) {
      let w = e + out * 2.2;
      /* the wall may open out within the width of the bridge */
      const inWay = () => [-wide + 0.3, 0, wide - 0.3].some((u) => {
        const [x, , z] = F.at(u, 0, w - out * 0.5);
        return clear(Y.C, x, z) < 0.4;
      });
      while (Math.abs(w) < Math.abs(v) - 2 && inWay()) {
        w += out * 0.5;
      }
      const g = footAt(Y, F, 0, w);
      F.box(shade(c, 0.9), -wide + 0.3, wide - 0.3, w - 0.5, w + 0.5, g, y, { k: 'panel', bare: 't' });
      F.solid(-wide + 0.3, wide - 0.3, w - 0.5, w + 0.5, g, y, 'bridge pier');
    }
    Y.B.plots.push({ x: F.at(0, 0, at)[0], z: F.at(0, 0, at)[2], hx: F.hx, hz: F.hz, a: wide + 2, c: 3 });
  }
  Y.tools.gaps.push({
    x: p.x, z: p.z, w: Math.min(16, R - L - 1.6), h0: p.y + 0.4, h1: p.y + y - 0.3, along: Math.abs(p.hx) > Math.abs(p.hz) ? 'z' : 'x', name: o.name || `Footbridge ${(Y.count.bridge || 0) + 1}`,
  });
  Y.note('bridge');
}

/* ------------------------------------------------------------------ */
/* Buildings                                                           */
/* ------------------------------------------------------------------ */

const WALLS = [0xf0e6d4, 0xe8dcc8, 0xf3efe6, 0xe2d6cc, 0xdfe0dc];
const TILES = [0xb5543e, 0x9c4a3c, 0x7a7078, 0x6b6f7e];

/* A HUT for the marshals: open to the road under a coloured roof, two of
 * them in orange in it and the flags they wave on the wall. */
function hut(Y, t, F, cut) {
  const v0 = cut[0];
  const v1 = Math.max(cut[1], v0 + 1.6);
  const L = Math.max(1.3, Math.min(2.2, t.along));
  const H = 2.5;
  const roof = t.roof ?? 0x9cc3a0;
  const f = Math.min(-0.6, F.lo - 0.3);
  F.box(0xe9e5de, -L, L, v1 - 0.14, v1, f, H, { k: 'boards', bare: 't' });
  for (const u of [-L, L - 0.14]) {
    F.box(0xe9e5de, u, u + 0.14, v0, v1, f, H, { k: 'boards', bare: 't' });
  }
  F.box(0xb9b3ac, -L, L, v0, v1, f, 0.12, {});
  F.quad(roof, [-L - 0.3, H + 0.02, v1 + 0.3], [L + 0.3, H + 0.02, v1 + 0.3], [L + 0.3, H + 0.55, v0 - 0.5], [-L - 0.3, H + 0.55, v0 - 0.5], 'sheet');
  F.quad(shade(roof, 0.6), [-L - 0.3, H + 0.45, v0 - 0.5], [L + 0.3, H + 0.45, v0 - 0.5], [L + 0.3, H - 0.08, v1 + 0.3], [-L - 0.3, H - 0.08, v1 + 0.3]);
  F.quad(roof, [L + 0.3, H + 0.4, v0 - 0.5], [-L - 0.3, H + 0.4, v0 - 0.5], [-L - 0.3, H + 0.58, v0 - 0.5], [L + 0.3, H + 0.58, v0 - 0.5]);
  F.box(0xf08a3c, -L, L, v0, v0 + 0.1, 0.12, 0.95, {});
  F.rod('marshal post', [-L + 1.1, 1.4, (v0 + v1) / 2], [L - 1.1, 1.4, (v0 + v1) / 2], Math.max(1.1, Math.min(1.5, (v1 - v0) / 2)));
  F.dress(() => {
    [0xf4b92f, 0x2d5fa8, 0xd6342c, 0x2f9a5a].forEach((c, k) => F.quad(c, [-L + 0.5 + k * 0.55, 1.1, v1 - 0.16], [-L + 0.1 + k * 0.55, 1.1, v1 - 0.16], [-L + 0.1 + k * 0.55, 1.9, v1 - 0.16], [-L + 0.5 + k * 0.55, 1.9, v1 - 0.16]));
  });
  Y.person(F, L * 0.4, 0.12, v0 + 0.5, false);
  Y.note('hut');
}

/* A HOUSE: plaster, a tiled roof with a ridge or a hip, windows with rooms
 * behind them, a door and a chimney. */
export function house(Y, t, F, cut, o = {}) {
  const { R } = Y;
  const wide = cut[1] - cut[0];
  const L = Math.min(t.along, 9.5);
  const D = Math.min(wide, 11);
  const v0 = Math.max(cut[0], (cut[0] + cut[1]) / 2 - D / 2);
  const v1 = v0 + D;
  const storeys = t.high > 6.4 ? 2 : 1;
  const wall = t.body ?? WALLS[Math.floor(R.next() * WALLS.length)];
  const roof = t.roof ?? TILES[Math.floor(R.next() * TILES.length)];
  const H = storeys * 2.8 + 0.3;
  const f = Math.min(-0.8, F.lo - 0.6);
  F.box(wall, -L, L, v0, v1, f, H, { k: 'plain', bare: 't' });
  F.solid(-L, L, v0, v1, f, H, 'house');
  const rise = Math.min(L, D / 2) * (has(t, /steep/) ? 0.95 : 0.6);
  const k = has(t, /tin|sheet|metal/) ? 'sheet' : 'tile';
  if (o.flat || has(t, /flat/)) {
    F.box(roof, -L - 0.3, L + 0.3, v0 - 0.3, v1 + 0.3, H, H + 0.35, {});
  } else if (o.hip || has(t, /hip|point/)) {
    F.hip(roof, -L, L, v0, v1, H, rise, { k, solid: 'house roof' });
  } else {
    F.gable(roof, wall, -L, L, v0, v1, H, rise, { k, solid: 'house roof', across: D > 2 * L });
    F.box(shade(wall, 0.8), L * 0.45, L * 0.45 + 0.7, (v0 + v1) / 2 + 0.5, (v0 + v1) / 2 + 1.2, H, H + rise + 0.9, { k: 'stone' });
  }
  for (let q = 0; q < storeys; q += 1) {
    const n = Math.max(2, Math.floor(L / 1.7));
    for (let i = 0; i < n; i += 1) {
      const u = -L + ((i + 0.5) * 2 * L) / n;
      if (q === 0 && i === Math.floor(n / 2)) {
        F.box(0x7a4a3a, u - 0.5, u + 0.5, v0 - 0.05, v0, 0, 2.05, { k: 'boards', bare: 'bt' });
        continue;
      }
      Y.pane(F, u, 0.9 + q * 2.8, v0 - 0.02, 1.15, 1.25, 'f', R.chance(0.2));
    }
    for (const s of ['l', 'r']) {
      Y.pane(F, s === 'l' ? -L - 0.02 : L + 0.02, 0.9 + q * 2.8, (v0 + v1) / 2, 1.1, 1.2, s, R.chance(0.2));
    }
  }
  Y.note('house');
}

/* A HALL, a shed, a works: sheet walls, a low ridge or a saw tooth over
 * them, big doors. */
export function hall(Y, t, F, cut) {
  const [v0, v1] = cut;
  const L = t.along;
  const f = Math.min(-0.8, F.lo - 0.8);
  const wall = t.body ?? 0xdcdad6;
  const roof = t.roof ?? 0xb9bec6;
  const H = Math.max(3, t.high * 0.78);
  F.box(wall, -L, L, v0, v1, f, H, { k: 'sheet', bare: 't' });
  F.solid(-L, L, v0, v1, f, H, 'hall');
  const gables = has(t, /three gables/) ? 3 : (has(t, /saw|folded/) ? 5 : (has(t, /museum|red brown roofs/) ? Math.max(3, Math.round(L / 11)) : 1));
  if (gables > 1) {
    for (let g = 0; g < gables; g += 1) {
      const a = -L + (2 * L * g) / gables;
      const b = -L + (2 * L * (g + 1)) / gables;
      F.gable(roof, wall, a, b, v0, v1, H, Math.max(1.4, t.high - H), { k: 'sheet', across: true, lip: 0.2, solid: 'hall roof' });
    }
  } else if (has(t, /flat/) || v1 - v0 > 40) {
    F.box(roof, -L - 0.4, L + 0.4, v0 - 0.4, v1 + 0.4, H, H + 0.8, { topK: 'sheet' });
    F.solid(-L - 0.4, L + 0.4, v0 - 0.4, v1 + 0.4, H, H + 0.8, 'hall roof');
  } else {
    F.gable(roof, wall, -L, L, v0, v1, H, Math.max(1, t.high - H), { k: 'sheet', across: v1 - v0 > 2 * L, solid: 'hall roof' });
  }
  works(Y, F, {
    L, v0, v1, f, H, wall, near: Math.abs(t.d), flat: gables < 2 && (has(t, /flat/) || v1 - v0 > 40) ? H + 0.8 : 0, glass: has(t, /glass/) ? Math.min(4.2, H * 0.45) : 0, solar: has(t, /solar/),
  });
  Y.note('hall');
}

/* A BLOCK with storeys: offices, a hotel, a hospitality building. Its long
 * sides are windows from end to end. */
export function blockOf(Y, t, F, cut, o = {}) {
  const [v0, v1] = cut;
  const L = t.along;
  const f = Math.min(-0.8, F.lo - 1);
  const wall = o.wall ?? t.body ?? 0xe9e5de;
  const roof = o.roof ?? t.roof ?? 0xc9c6c4;
  const H = Math.max(3.4, t.high);
  const k = o.k || (has(t, /glass/) ? 'glass' : 'office');
  F.box(wall, -L, L, v0, v1, f, H, { k, shift: 0 });
  F.solid(-L, L, v0, v1, f, H, 'building');
  F.box(roof, -L - 0.35, L + 0.35, v0 - 0.35, v1 + 0.35, H, H + 0.5, { topK: 'plain', under: true });
  if (o.balconies) {
    for (let y = 3.4; y < H - 1; y += 3.4) {
      F.box(o.balconies === true ? WHITE : o.balconies, -L + 0.3, L - 0.3, v0 - 1.3, v0, y - 0.15, y + 0.95, { k: 'plain', under: true });
    }
  }
  F.dress(() => {
    const n = Math.max(1, Math.round(L / 9));
    for (let i = 0; i < n; i += 1) {
      const u = -L + ((i + 0.5) * 2 * L) / n;
      const v = v0 + (v1 - v0) * 0.6;
      F.box(GREY, u - 1.3, u + 1.3, v - 1, v + 1, H + 0.5, H + 1.7, { k: 'sheet' });
    }
  });
  if (t.kind === 'building') {
    blockOutfit(Y, t, F, cut, f, H);
  }
  Y.note('block');
}

/* A dry stone wall, along the road or on its own line. */
function stoneWall(Y, t, F, cut) {
  const v = (cut[0] + cut[1]) / 2;
  const L = t.along;
  const n = Math.max(1, Math.round((2 * L) / 9));
  for (let i = 0; i < n; i += 1) {
    const a = -L + (2 * L * i) / n;
    const b = -L + (2 * L * (i + 1)) / n;
    const p = F.at((a + b) / 2, 0, v);
    const y = Y.foot(p[0], p[2]) - F.y;
    F.box(t.body ?? 0xc9bba8, a, b, v - 0.25, v + 0.25, y - 0.8, y + t.high, { k: 'stone' });
    F.box(0xd8ccba, a, b, v - 0.34, v + 0.34, y + t.high, y + t.high + 0.18, {});
    F.solid(a, b, v - 0.25, v + 0.25, y - 0.8, y + t.high + 0.18, 'stone wall');
  }
  Y.note('wall');
}

/* A row of white tents with peaks, as a paddock has. */
function marquee(Y, F, L, v0, v1, c, h = 3) {
  const n = Math.max(1, Math.round((2 * L) / 8));
  const e = (2 * L) / n;
  const m = Math.max(1, Math.round((v1 - v0) / 8));
  const g = (v1 - v0) / m;
  let lo = Infinity;
  let hi = -Infinity;
  const feet = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      const a = -L + i * e;
      const b = v0 + j * g;
      const p = F.at(a + e / 2, 0, b + g / 2);
      const y = Y.foot(p[0], p[2]) - F.y;
      const q = [[a, b + g], [a + e, b + g], [a + e, b], [a, b]];
      const M = [a + e / 2, y + h + 1.9, b + g / 2];
      q.forEach(([u, v], k) => {
        const [u2, v2] = q[(k + 1) % 4];
        F.quad(k % 2 ? shade(c, 0.93) : c, [u, y + h, v], [u2, y + h, v2], M, M);
      });
      F.box(c, a + 0.1, a + e - 0.1, b + 0.1, b + g - 0.1, y - 0.3, y + h, { bare: j ? 'tf' : 't', k: 'awning' });
      feet.push([a, a + e, b, b + g, y]);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  }
  /* one solid for all of them where the ground lets it */
  if (hi - lo < 0.7) {
    F.solid(-L, L, v0, v1, lo, (lo + hi) / 2 + h + 0.6, 'tent');
  } else {
    for (const [a, a1, b, b1, y] of feet) {
      F.solid(a, a1, b, b1, y, y + h + 0.6, 'tent');
    }
  }
}

export function building(Y, t) {
  const cut = cutBack(Y.C, t);
  if (!cut) {
    Y.lost.push(t);
    return;
  }
  const F = Y.frame(t, 'mid', cut);
  Y.claim(t);
  if (has(t, /wall of stone|stone wall|park wall/)) {
    stoneWall(Y, t, F, cut);
  } else if (has(t, /hut|marshal|cabin/) && t.along < 4) {
    F.y = Y.frame(t, 'high', cut).y;
    hut(Y, t, F, cut);
  } else if (has(t, /tent|marquee/)) {
    marquee(Y, F, t.along, cut[0], cut[1], t.roof ?? WHITE, Math.max(2.6, t.high - 2));
  } else if (has(t, /hotel/)) {
    blockOf(Y, t, F, cut, has(t, /dark front/) ? { wall: 0x4a4858, balconies: 0x3f86c4, k: 'office' } : { balconies: true });
  } else if (has(t, /house|farm|cottage|villa|home|gatehouse|restaurant|cellar|shelter|canteen/) && t.high < 11) {
    house(Y, t, F, cut);
  } else if (has(t, /hall|shed|works|garage|museum|warehouse|hangar|store|barn/)) {
    hall(Y, t, F, cut);
  } else if (t.high >= 5.5 || has(t, /office|storey|glass|hospitality/)) {
    blockOf(Y, t, F, cut);
  } else if (t.along < 3 && t.across < 3) {
    hut(Y, t, F, cut);
  } else if (Math.min(t.along * 2, cut[1] - cut[0]) < 13) {
    house(Y, t, F, cut, { flat: has(t, /flat/) });
  } else {
    hall(Y, t, F, cut);
  }
}

/* ------------------------------------------------------------------ */
/* Towers, screens, signs                                              */
/* ------------------------------------------------------------------ */

/* A LATTICE MAST with stays, or none, and dishes near its top. */
export function mast(Y, F, h, o = {}) {
  const c = o.bands ? [0xd9372f, 0xf0ece4] : 0xa3a9b4;
  const w = Math.max(1.4, h * 0.045);
  F.truss(c, [0, -1, 0], [0, h, 0], w, { taper: 0.3, w: 0.16, step: w * 1.7, bands: 9 });
  F.solid(-w / 2, w / 2, -w / 2, w / 2, -1, h * 0.55, 'mast');
  F.solid(-w / 3.4, w / 3.4, -w / 3.4, w / 3.4, h * 0.5, h, 'mast');
  F.box(STEEL, -0.06, 0.06, -0.06, 0.06, h, h + 5, {});
  if (o.dishes) {
    for (const [y, a] of [[0.62, 0.4], [0.7, 2.6], [0.78, 4.4], [0.66, 5.4]]) {
      const u = Math.cos(a) * w * 0.7;
      const v = Math.sin(a) * w * 0.7;
      const G = F.to(u, v, h * y, a);
      G.lathe([0xf0ece4, 0xd8d4ce], 0, 0, [[0.2, -0.9], [1.2, -0.75], [1.2, 0.75], [0.2, 0.9]], 10);
    }
  }
}

/* A DRUM longer than it is wide, a storey of glass and one of wall in turn:
 * race control, or a tower of glass at the end of the pits. */
function oval(Y, F, t, vm, b, c) {
  const a = t.along;
  const n = 28;
  const P = (k, m, y) => {
    const e = -(k / n) * 6.28318;
    return [Math.cos(e) * a * m, y, vm + Math.sin(e) * b * m];
  };
  const all = has(t, /glass/);
  const H = t.high;
  const levels = [];
  for (let y = -1; y < H - 1;) {
    const glass = y > 0 && (all || levels.length % 2 === 1);
    const h = y < 0 ? 4.6 : (glass ? 2.9 : 1.2);
    const e = Math.min(H - 0.6, y + h);
    levels.push([y, e, glass]);
    y = e + 0.0001;
    if (e >= H - 0.61) {
      break;
    }
  }
  const around = (6.28318 * Math.sqrt((a * a + b * b) / 2)) / n;
  const ring = (m0, y0, m1, y1, hue, k) => {
    for (let q = 0; q < n; q += 1) {
      F.quad(hue, P(q, m0, y0), P(q + 1, m0, y0), P(q + 1, m1, y1), P(q, m1, y1), k, [q * around, y0, (q + 1) * around, y0, (q + 1) * around, y1, q * around, y1]);
    }
  };
  for (const [y0, y1, glass] of levels) {
    ring(glass ? 0.985 : 1, y0, glass ? 0.985 : 1, y1, glass ? 0xe9e5de : c, glass ? 'glass' : 'panel');
  }
  ring(0.98, H - 0.6, 1.09, H - 0.6, shade(c, 0.6), 'plain');
  ring(1.09, H - 0.6, 1.09, H, DARK, 'plain');
  ring(1.09, H, 0, H + 0.5, t.roof ?? c, 'sheet');
  for (const [m, w] of [[0.95, 0.32], [0.8, 0.6], [0.5, 0.86]]) {
    F.solid(-a * m, a * m, vm - b * w, vm + b * w, -1, H, 'tower');
  }
}

function tower(Y, t) {
  const cut = has(t, /arm|over/) ? [-t.across, t.across] : cutBack(Y.C, t);
  if (!cut) {
    Y.lost.push(t);
    return;
  }
  const F = Y.frame(t, 'low', cut);
  const c = t.body ?? 0xe4dfd6;
  const vm = (cut[0] + cut[1]) / 2;
  const r = Math.max(0.6, Math.min(t.along, (cut[1] - cut[0]) / 2));
  Y.claim(t);
  Y.note('tower');
  if (has(t, /mast/) && has(t, /lattice/)) {
    mast(Y, F.to(0, vm), t.high, { bands: has(t, /red and white/), dishes: has(t, /dish/) });
  } else if (has(t, /three sided|advertising mast/)) {
    /* three faces, a board on each from half way up */
    const M = F.to(0, vm);
    const q = Math.max(2, r * 0.9);
    const dark = has(t, /dark/);
    const hue = dark ? DARK : 0xe9e5de;
    for (let k = 0; k < 3; k += 1) {
      const e = (k / 3) * 6.28318 + 0.4;
      M.bar(hue, [Math.cos(e) * q, -1, Math.sin(e) * q], [Math.cos(e) * q, t.high, Math.sin(e) * q], 0.4);
      const g = e + 6.28318 / 3;
      for (let y = 1; y < t.high - 2; y += 3) {
        M.bar(hue, [Math.cos(e) * q, y, Math.sin(e) * q], [Math.cos(g) * q, y + 3, Math.sin(g) * q], 0.16);
      }
      const G = M.to(Math.cos(e + 1.0472) * q * 0.56, Math.sin(e + 1.0472) * q * 0.56, 0, e + 1.0472 - Math.PI / 2 + Math.PI);
      if (dark) {
        G.box(NAVY, -q * 0.84, q * 0.84, -0.1, 0.1, t.high * 0.4, t.high, {});
        for (let y = t.high * 0.4 + 0.8; y < t.high - 0.6; y += 1.5) {
          Y.board(G, 0, y + 0.1, -0.12, q * 1.6, 1.2, SHORT[(k * 3 + Math.floor(y)) % SHORT.length]);
        }
      }
    }
    M.solid(-q * 0.8, q * 0.8, -q * 0.8, q * 0.8, dark ? t.high * 0.4 : -1, t.high, 'mast');
    if (dark) {
      M.solid(-q * 0.3, q * 0.3, -q * 0.3, q * 0.3, -1, t.high * 0.4, 'mast');
    }
  } else if (has(t, /ring of lamps|floodlight/)) {
    const M = F.to(0, vm);
    M.lathe(0xb9bec6, 0, 0, [[0.5, -1], [0.26, t.high]], 8);
    for (let k = 0; k < 10; k += 1) {
      const G = M.to(0, 0, t.high, (k / 10) * 6.28318);
      G.box(0x5b6170, 0.8, 1.6, -0.35, 0.35, -0.3, 0.3, {});
      G.quad(0xfff6dc, [1.62, -0.28, 0.32], [1.62, -0.28, -0.32], [1.62, 0.28, -0.32], [1.62, 0.28, 0.32], 'lamp');
    }
    M.solid(-0.4, 0.4, -0.4, 0.4, -1, t.high, 'mast');
    M.solid(-1.6, 1.6, -1.6, 1.6, t.high - 0.4, t.high + 0.4, 'mast lamps');
  } else if (has(t, /mast|pole|slim/) && r < 2.5) {
    F.lathe(c, 0, vm, [[Math.min(0.5, r), -1], [Math.min(0.4, r), t.high * 0.6], [0.2, t.high], [0, t.high]], 8);
    F.solid(-0.45, 0.45, vm - 0.45, vm + 0.45, -1, t.high, 'mast');
  } else if (has(t, /tank/)) {
    F.lathe([c, shade(c, 0.9), t.roof ?? shade(c, 1.05)], 0, vm, [[r, -1], [r, t.high * 0.5], [r, t.high], [0, t.high + r * 0.22]], 16, 'sheet');
    F.rod('tank', [0, r * 0.7, vm], [0, Math.max(r * 0.8, t.high - r * 0.7), vm], r * 0.95);
  } else if (has(t, /oval|half round/) || (has(t, /drum|round/) && t.along > t.across * 1.35)) {
    oval(Y, F, t, vm, (cut[1] - cut[0]) / 2, c);
  } else if (has(t, /sided|round|drum|control/)) {
    const n = has(t, /eight/) ? 8 : 16;
    const y = has(t, /pit roof|on the/) ? 6.8 : 0;
    F.lathe([c, 0xe9e5de, c], 0, vm, [[r, y - 1], [r, t.high - 3.6]], n, 'panel');
    F.lathe([0xe9e5de], 0, vm, [[r * 1.12, t.high - 3.6], [r * 1.18, t.high - 0.6]], n, 'glass');
    F.lathe([shade(c, 0.7), t.roof ?? c, shade(t.roof ?? c, 1.05)], 0, vm, [[r, t.high - 3.6], [r * 1.12, t.high - 3.6]], n);
    F.lathe([t.roof ?? c], 0, vm, [[r * 1.3, t.high - 0.6], [r * 1.3, t.high - 0.1], [0, t.high + 0.3]], n);
    F.lathe([shade(c, 0.6)], 0, vm, [[r * 1.1, t.high - 0.6], [r * 1.3, t.high - 0.6]], n);
    F.solid(-r, r, vm - r, vm + r, y - 1, t.high, 'tower');
    F.box(STEEL, -0.06, 0.06, vm - 0.06, vm + 0.06, t.high, t.high + 6, {});
  } else {
    const a = Math.max(1, t.along);
    F.box(c, -a, a, cut[0], cut[1], -1, t.high - 3.2, { k: 'panel', bare: 't' });
    F.box(0xe9e5de, -a - 0.3, a + 0.3, cut[0] - 0.3, cut[1] + 0.3, t.high - 3.2, t.high - 0.5, { k: 'glass', bare: 't', under: true });
    F.box(t.roof ?? c, -a - 0.7, a + 0.7, cut[0] - 0.7, cut[1] + 0.7, t.high - 0.5, t.high, { under: true });
    F.solid(-a - 0.2, a + 0.2, cut[0] - 0.2, cut[1] + 0.2, -1, t.high, 'tower');
  }
}

/* A BIG SCREEN on its frame, showing the race. */
function screen(Y, t) {
  const cut = cutBack(Y.C, t);
  if (!cut) {
    Y.lost.push(t);
    return;
  }
  const F = Y.frame(t, 'mid', cut);
  const L = Math.max(2.4, Math.min(6, t.along));
  const v = cut[0] + 0.5;
  const h = (2 * L) / 1.75;
  const y = Math.max(1.8, t.high - h);
  const base = has(t, /pit roof/) ? 7.6 : y;
  F.box(0x1d1b26, -L - 0.25, L + 0.25, v, v + 0.7, base - 0.25, base + h + 0.25, { under: true });
  F.quad(0xffffff, [L, base, v - 0.02], [-L, base, v - 0.02], [-L, base + h, v - 0.02], [L, base + h, v - 0.02], (Y.count.screen || 0) % 2 ? 'times' : 'show', [0, 0, 1, 0, 1, 1, 0, 1]);
  for (const u of [-L + 0.4, L - 0.4]) {
    F.box(STEEL, u - 0.16, u + 0.16, v + 0.2, v + 0.5, -1, base, { bare: 't' });
    F.bar(STEEL, [u, base + h * 0.5, v + 0.7], [u, -0.6, v + 3], 0.16);
    F.solid(u - 0.2, u + 0.2, v + 0.1, v + 0.5, -1, base, 'screen leg');
  }
  F.solid(-L - 0.25, L + 0.25, v, v + 0.7, base - 0.25, base + h + 0.25, 'screen');
  Y.claim(t);
  Y.note('screen');
}

/* A HOARDING on raking steel legs. */
export function hoarding(Y, t, o = {}) {
  const cut = cutBack(Y.C, t);
  if (!cut) {
    Y.lost.push(t);
    return;
  }
  const F = Y.frame(t, 'low', cut);
  const L = Math.max(1.2, t.along);
  const v = cut[0] + 0.3;
  const h = o.h || Math.min(t.high * 0.7, Math.max(1, L * 0.5));
  const y0 = Math.max(0.8, t.high - h);
  const y1 = y0 + h;
  F.box(NAVY, -L, L, v, v + 0.2, y0, y1, { back: 0x8b8892, under: true });
  F.solid(-L, L, v - 0.1, v + 0.3, y0, y1, 'sign');
  const n = Math.max(1, Math.round((2 * L) / (h * 4 > 2 * L ? 2 * L : h * 4)));
  const w = (2 * L) / n;
  const bh = Math.min(h, w / 4);
  const m = Math.max(1, Math.floor(h / bh));
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      Y.board(F, -L + (i + 0.5) * w, y0 + ((j + 0.5) * h) / m, v - 0.02, w, h / m, SHORT[(i + j * 3 + Math.floor(t.s)) % SHORT.length]);
    }
  }
  const legs = Math.max(2, Math.round(L / 2.2));
  for (let i = 0; i < legs; i += 1) {
    const u = -L + 0.4 + ((2 * L - 0.8) * i) / (legs - 1);
    F.bar(STEEL, [u, -0.8, v + 0.35], [u, y1, v + 0.35], 0.2);
    F.bar(STEEL, [u, -0.8, v + h * 0.55 + 1], [u, y0 + h * 0.7, v + 0.35], 0.16);
    F.solid(u - 0.12, u + 0.12, v + 0.2, v + 0.5, -0.8, y0, 'sign');
  }
  Y.claim(t);
  Y.note('sign');
}

/* ------------------------------------------------------------------ */
/* What people came in                                                 */
/* ------------------------------------------------------------------ */

const CARS = [0xd6342c, 0xf0ece4, 0x2d3f6e, 0x9aa0ac, 0x3a3842, 0x4a86c8, 0x2f7f68, 0xe8b23a, 0xc9c5c0, 0x7a2f3a];

/* The three bodies people came in, from the side: where the bonnet meets the
 * screen, the roof's two ends and its height, where the back window ends and
 * where the car does. A saloon, a hatchback, and an estate stood taller. */
const BODIES = [
  [1.02, 0.28, -0.78, 1.4, -1.5, -2.14],
  [1.0, 0.3, -1.22, 1.46, -1.82, -1.92],
  [1.12, 0.46, -1.7, 1.66, -2.02, -2.1],
];
const GLASS = 0x26304a;
const GLEAM = 0x6f9cc0;
const RUBBER = 0x1d1b26;

/* A car parked, its nose along u: a bonnet that falls to the nose, a cabin
 * that leans in, four wheels. Near the camera it has its rims, its lamps, a
 * grille and a plate. Which of the three it is comes from where it stands,
 * so nothing else in the car park moves for it. */
export function parkedCar(F, c) {
  const [bon, ra, rb, h, foot, tail] = BODIES[Math.floor(Math.abs(F.x * 7.3 + F.z * 3.1)) % 3];
  const nose = 2.1;
  const w = 0.88;
  const n = 0.8;
  const r = 0.67;
  const belt = 0.95;
  const lip = 0.7;
  const sill = 0.22;
  /* the belt line falls a little to the tail, and the glass stands on it */
  const fh = belt - (0.03 * (bon - foot)) / (bon - tail);
  for (const k of [-1, 1]) {
    /* its corners from the front, along the foot and back along the top */
    const side = (hue, q) => F.quad(hue, ...(k < 0 ? q : [q[1], q[0], q[3], q[2]]));
    side(c, [[bon, sill, k * w], [tail, sill + 0.06, k * w], [tail, 0.92, k * w], [bon, belt, k * w]]);
    side(c, [[nose, sill, k * n], [bon, sill, k * w], [bon, belt, k * w], [nose, lip, k * n]]);
    side(GLASS, [[bon, belt, k * w], [foot, fh, k * w], [rb, h, k * r], [ra, h, k * r]]);
    for (const u of [1.32, -1.3]) {
      side(RUBBER, [[u + 0.34, 0, k * (w + 0.03)], [u - 0.34, 0, k * (w + 0.03)], [u - 0.23, 0.64, k * (w + 0.03)], [u + 0.23, 0.64, k * (w + 0.03)]]);
    }
  }
  F.quad(c, [nose, sill, n], [nose, sill, -n], [nose, lip, -n], [nose, lip, n]);
  F.quad(c, [tail, sill + 0.06, -w], [tail, sill + 0.06, w], [tail, 0.92, w], [tail, 0.92, -w]);
  F.quad(c, [bon, belt, w], [nose, lip, n], [nose, lip, -n], [bon, belt, -w]);
  F.quad(c, [tail, 0.92, w], [foot, fh, w], [foot, fh, -w], [tail, 0.92, -w]);
  F.quad(GLASS, [bon, belt, w], [bon, belt, -w], [ra, h, -r], [ra, h, r]);
  F.quad(GLASS, [foot, fh, -w], [foot, fh, w], [rb, h, r], [rb, h, -r]);
  F.quad(c, [rb, h, r], [ra, h, r], [ra, h, -r], [rb, h, -r]);
  F.dress(() => {
    for (const k of [-1, 1]) {
      const side = (hue, q) => F.quad(hue, ...(k < 0 ? q : [q[1], q[0], q[3], q[2]]));
      for (const u of [1.32, -1.3]) {
        const v = k * (w + 0.045);
        side(0xe4e0da, [[u + 0.21, 0.32, v], [u - 0.21, 0.32, v], [u - 0.11, 0.5, v], [u + 0.11, 0.5, v]]);
        side(0xbdb8ba, [[u + 0.11, 0.14, v], [u - 0.11, 0.14, v], [u - 0.21, 0.32, v], [u + 0.21, 0.32, v]]);
      }
      /* the post between the doors, in the car's own paint */
      const m = (ra + rb) / 2;
      side(c, [[m + 0.07, belt + 0.02, k * (w + 0.012)], [m - 0.07, belt + 0.02, k * (w + 0.012)], [m - 0.05, h, k * (r + 0.012)], [m + 0.05, h, k * (r + 0.012)]]);
      const a = Math.min(k * 0.42, k * 0.76);
      const b = Math.max(k * 0.42, k * 0.76);
      F.quad(0xf6f1e2, [nose + 0.015, 0.5, b], [nose + 0.015, 0.5, a], [nose + 0.015, 0.66, a], [nose + 0.015, 0.66, b]);
      F.quad(0xa81f28, [tail - 0.015, 0.68, a], [tail - 0.015, 0.68, b], [tail - 0.015, 0.86, b], [tail - 0.015, 0.86, a]);
    }
    /* the sky in its screen, slantwise, and in its back window */
    const up = (x0, y0, x1, y1, t, v) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 0.015, v * (w + (r - w) * t)];
    F.quad(GLEAM, up(bon, belt, ra, h, 0.12, 0.5), up(bon, belt, ra, h, 0.12, 0.12), up(bon, belt, ra, h, 0.9, -0.2), up(bon, belt, ra, h, 0.9, 0.3));
    F.quad(GLEAM, up(foot, fh, rb, h, 0.15, -0.55), up(foot, fh, rb, h, 0.15, -0.25), up(foot, fh, rb, h, 0.88, 0.1), up(foot, fh, rb, h, 0.88, -0.3));
    F.quad(RUBBER, [nose + 0.015, 0.26, 0.6], [nose + 0.015, 0.26, -0.6], [nose + 0.015, 0.44, -0.6], [nose + 0.015, 0.44, 0.6]);
    F.quad(0xf0ece4, [tail - 0.015, 0.5, -0.26], [tail - 0.015, 0.5, 0.26], [tail - 0.015, 0.62, 0.26], [tail - 0.015, 0.62, -0.26]);
  });
}

export function lorry(F, c, box) {
  F.box(box, -6.8, 4.6, -1.27, 1.27, 0.95, 4, {});
  F.rod('lorry', [-5.4, 2.55, 0], [6, 2.4, 0], 1.42);
  F.quad(c, [4.6, 1.5, -1.29], [-6.8, 1.5, -1.29], [-6.8, 2.4, -1.29], [4.6, 2.4, -1.29]);
  F.quad(c, [-6.8, 1.5, 1.29], [4.6, 1.5, 1.29], [4.6, 2.4, 1.29], [-6.8, 2.4, 1.29]);
  F.box(c, 5, 7.3, -1.2, 1.2, 0.6, 3.4, {});
  F.box(0x26304a, 6.1, 7.34, -1.22, 1.22, 2, 3, { bare: 'tl' });
  F.box(0x1d1b26, -6.4, 7, -1.05, 1.05, 0.05, 0.95, { bare: 't' });
}

/* A camper van, an awning out from its side. */
export function camper(F, c, k) {
  F.box(0xf0ece4, -2.9, 2.1, -1.1, 1.1, 0.4, 2.8, {});
  F.rod('camper', [-1.8, 1.65, 0], [2, 1.5, 0], 1.15);
  F.box(c, 2.1, 3.2, -1.05, 1.05, 0.4, 1.6, {});
  F.box(0x26304a, 2.1, 2.7, -1, 1, 1.6, 2.4, { bare: 't' });
  F.quad(c, [2.1, 1.1, -1.12], [-2.9, 1.1, -1.12], [-2.9, 1.4, -1.12], [2.1, 1.4, -1.12]);
  F.quad(c, [-2.9, 1.1, 1.12], [2.1, 1.1, 1.12], [2.1, 1.4, 1.12], [-2.9, 1.4, 1.12]);
  F.box(0x1d1b26, -2.5, 2.8, -0.95, 0.95, 0.02, 0.4, { bare: 't' });
  if (k) {
    F.quad(c, [2, 2.1, -3.2], [-2.6, 2.1, -3.2], [-2.6, 2.65, -1.1], [2, 2.65, -1.1], 'awning');
    F.quad(shade(c, 0.6), [-2.6, 2.08, -3.2], [2, 2.08, -3.2], [2, 2.62, -1.1], [-2.6, 2.62, -1.1], 'awning');
    for (const u of [-2.5, 1.9]) {
      F.box(STEEL, u - 0.04, u + 0.04, -3.2, -3.12, 0, 2.1, { bare: 't' });
    }
  }
}

export function tent(F, c, big) {
  const w = big ? 1.9 : 1.3;
  const l = big ? 2.6 : 1.7;
  const h = big ? 2.1 : 1.45;
  F.quad(c, [l, -0.1, -w], [-l, -0.1, -w], [-l, h, 0], [l, h, 0], 'awning');
  F.quad(shade(c, 0.94), [-l, -0.1, w], [l, -0.1, w], [l, h, 0], [-l, h, 0], 'awning');
  F.quad(shade(c, 0.7), [-l, -0.1, -w], [-l, -0.1, w], [-l, h, 0], [-l, h, 0]);
  F.quad(shade(c, 0.7), [l, -0.1, w], [l, -0.1, -w], [l, h, 0], [l, h, 0]);
  F.rod('tent', [-l * 0.6, h * 0.32, 0], [l * 0.6, h * 0.32, 0], h * 0.5);
}

/* Places for `fn` in rows over a thing's ground: only where it is open and
 * not too steep, `most` of them, the nearest to the road first. */
function spread(Y, t, du, dv, most, fn) {
  const o = t.out;
  const F = new Frame(Y.B, t.x, t.z, t.hx * o, t.hz * o, 0);
  let left = most;
  let r = 0;
  for (let v = -t.across + dv / 2; v < t.across && left > 0; v += dv) {
    r += 1;
    for (let u = -t.along + du / 2; u < t.along && left > 0; u += du) {
      const p = F.at(u, 0, v);
      if (clear(Y.C, p[0], p[2]) < 4 || !Y.tools.free(p[0], p[2], 2) || Y.wooded(p[0], p[2])) {
        continue;
      }
      const y = Y.foot(p[0], p[2]);
      const e = F.at(u + 2, 0, v);
      const f = F.at(u, 0, v + 2);
      if (Math.abs(Y.foot(e[0], e[2]) - y) > 0.75 || Math.abs(Y.foot(f[0], f[2]) - y) > 0.75) {
        continue;
      }
      const G = F.to(u, v);
      G.y = y;
      fn(G, r);
      left -= 1;
    }
  }
}

function carpark(Y, t) {
  const { R } = Y;
  const near = Math.abs(t.d) - t.across < 70;
  if (has(t, /lorr|truck|transporter|trailer/)) {
    spread(Y, t, 17, 5.2, 14, (G) => {
      if (R.chance(0.8)) {
        const c = TEAM[Math.floor(R.next() * 8)];
        lorry(G, c, R.chance(0.5) ? c : WHITE);
      }
    });
  }
  if (has(t, /motor ?home|camper|caravan/)) {
    spread(Y, t, 9, 7, near ? 30 : 16, (G, r) => camper(G, CARS[Math.floor(R.next() * CARS.length)], r % 2));
  } else {
    spread(Y, t, 2.7, 5.6, near ? 110 : 60, (G) => {
      if (R.chance(0.82)) {
        parkedCar(G.to(0, 0, 0, Math.PI / 2 + (R.chance(0.5) ? Math.PI : 0)), CARS[Math.floor(R.next() * CARS.length)]);
      }
    });
  }
  Y.note('carpark');
}

export function camp(Y, t) {
  const { R } = Y;
  if (has(t, /marquee|white square/)) {
    const cut = cutBack(Y.C, t);
    if (cut) {
      marquee(Y, Y.frame(t, 'mid', cut), t.along, cut[0], cut[1], t.roof ?? t.body ?? WHITE);
      Y.claim(t);
    }
    return;
  }
  const near = Math.abs(t.d) - t.across < 60;
  spread(Y, t, 8.6, 7.4, near ? 60 : 34, (G) => {
    const q = R.next();
    const c = TEAM[Math.floor(R.next() * 8)];
    const H = G.to(R.range(-1, 1), R.range(-1, 1), 0, R.range(-0.25, 0.25));
    if (q < 0.5) {
      tent(H, c, R.chance(0.4));
    } else if (q < 0.82) {
      camper(H, c, R.chance(0.6));
    } else {
      parkedCar(H, CARS[Math.floor(R.next() * CARS.length)]);
    }
    if (R.chance(0.22)) {
      Y.flag(H, 2.4, 0, 1.8, 5, Y.tools.teams[Math.floor(R.next() * 8)]);
    }
    if (t.fires && R.chance(0.34)) {
      fire(Y, G.to(-3.4, -3, 0, R.range(0, 3)));
    } else if (R.chance(0.4)) {
      Y.person(H, R.range(-2, 2), 0, -2.6, false);
    }
  });
  Y.note('camp');
}

/* A fire in a ring of stones, and whoever is round it. */
function fire(Y, F) {
  F.lathe([0x5d5862, 0x5d5862], 0, 0, [[0.75, -0.1], [0.7, 0.22], [0.5, 0.2]], 7);
  F.lathe([0xffa23c, 0xffd070], 0, 0, [[0.46, 0.1], [0.3, 0.62], [0, 1.25]], 5, 'lamp');
  for (const [u, v] of [[-1.7, 0.2], [0.5, 1.7], [1.5, -0.8]]) {
    Y.person(F, u, 0, v, false);
  }
}

/* A pond or a lake: a flat sheet at the height of the ground at its middle,
 * with a bank round it. */
function water(Y, t) {
  const F = Y.frame(t, 'low');
  const pool = has(t, /pool/);
  const c = t.body ?? (has(t, /brown/) ? 0x8a7350 : (pool ? 0x4fc3d0 : 0x4f8fb4));
  const n = pool ? 4 : 18;
  const y = F.y + (pool ? 0.35 : 0.3);
  F.y = 0;
  const P = [];
  for (let i = 0; i < n; i += 1) {
    const a = pool ? Math.PI / 4 + (i / n) * Math.PI * 2 : (i / n) * Math.PI * 2;
    const k = pool ? 1.414 : 0.93 + 0.07 * Math.sin(a * 3 + t.s);
    P.push([Math.cos(a) * t.along * k, Math.sin(a) * t.across * k]);
  }
  for (let i = 0; i < n; i += 1) {
    const [a, b] = P[i];
    const [e, f] = P[(i + 1) % n];
    F.quad(c, [0, y, 0], [e, y, f], [a, y, b], [a, y, b], 'water', [0, 0, e, f, a, b, a, b]);
    F.quad(pool ? 0xf0ece4 : 0xa98f66, [a, y + 0.01, b], [e, y + 0.01, f], [e * 1.05, y - 0.7, f * 1.05], [a * 1.05, y - 0.7, b * 1.05]);
  }
  /* its outline, for a quad that goes into it (src/game/water.js) */
  (Y.B.waters ||= []).push({ ring: P.map(([a, b]) => { const p = F.at(a, 0, b); return [p[0], p[2]]; }), y, hue: c });
  Y.claim(t, 1);
  Y.note('water');
}

/* A tree worth having by itself, as wide as it was seen. */
function tree(Y, t) {
  const h = Math.max(5, t.high);
  const wood = Y.set.woods || {};
  const kinds = wood.kinds || [['round', 1]];
  const kind = has(t, /plane/) ? 'plane' : (has(t, /pine|cedar|conifer|fir/) ? (kinds.find(([k]) => k === 'pine' || k === 'sugi') || ['sugi'])[0] : (has(t, /gum/) ? 'gum' : (has(t, /oak/) ? 'oak' : (kinds.find(([k]) => k !== 'sugi' && k !== 'pine') || kinds[0])[0])));
  const n = Math.max(1, Math.min(7, Math.round((Math.max(t.along, t.across) * 2) / Math.max(7, h * 0.7))));
  const L = t.along > t.across;
  for (let i = 0; i < n; i += 1) {
    const o = n === 1 ? 0 : (-1 + (2 * (i + 0.5)) / n) * (L ? t.along : t.across);
    let x = t.x + (L ? t.hx * o : -t.hz * o);
    let z = t.z + (L ? t.hz * o : t.hx * o);
    /* its trunk is behind the wall, wherever its crown is */
    for (let q = 0; q < 20 && clear(Y.C, x, z) < 1.1; q += 1) {
      x += -t.hz * t.out * 0.5;
      z += t.hx * t.out * 0.5;
    }
    if (clear(Y.C, x, z) < 1.1) {
      continue;
    }
    Y.B.trees.push({ kind, x, y: Y.foot(x, z), z, h: h * Y.R.range(0.92, 1.06), spin: Y.R.range(0, 6.28), alone: true, open: true });
  }
  Y.note('tree');
}

const MADE = {
  stand, roofed, pits, building, tower, screen, carpark, water, tree, tents: camp, gantry, bridge: (Y, t) => footbridge(Y, t, { bowed: has(t, /bow/) }), sign: hoarding,
};

/*
 * A LONG THING IS WRITTEN DOWN IN PIECES, a dozen or so metres of the lap
 * each, and stands as one. Pieces of one kind with one thing said of them
 * that lie end to end and look the same way are put together again; one that
 * says it is the same as the last is what the last was.
 */
export function together(list) {
  const out = [];
  let last = '';
  for (const t of list) {
    if (/^(the|more of the|as the) same/.test(t.note)) {
      t.note = `${last}; ${t.note}`;
    } else {
      last = t.note;
    }
    const root = t.note.split(';')[0];
    let done = false;
    for (let k = out.length - 1; k >= 0 && k > out.length - 14 && !done; k -= 1) {
      const o = out[k];
      if (o.kind !== t.kind || o.root !== root || o.side !== t.side || o.hx * t.hx + o.hz * t.hz < 0.992 || t.kind === 'tree' || t.kind === 'gantry' || t.kind === 'tower' || t.along < 0.5) {
        continue;
      }
      const du = (t.x - o.x) * o.hx + (t.z - o.z) * o.hz;
      const dv = (t.z - o.z) * o.hx - (t.x - o.x) * o.hz;
      const a = Math.min(-o.along, du - t.along);
      const b = Math.max(o.along, du + t.along);
      if (Math.abs(du) - o.along - t.along > 5 || Math.abs(dv) > 4 || b - a > 330) {
        continue;
      }
      const m = (a + b) / 2;
      o.x += o.hx * m - o.hz * dv * 0.3;
      o.z += o.hz * m + o.hx * dv * 0.3;
      o.along = (b - a) / 2;
      o.s = o.s + m;
      o.d += dv * 0.3;
      done = true;
    }
    if (!done) {
      out.push({ ...t, root });
    }
  }
  return out.filter((t) => t.along > 1.2 || t.kind === 'gantry' || t.kind === 'bridge' || t.kind === 'tower' || t.kind === 'sign' || t.kind === 'building');
}

/*
 * EVERYTHING, for the circuit that is up. `own(thing)` is ./sights.js's: true
 * when it has made the thing itself. The start lights go on whichever gantry
 * is just past the line, and where there is none one is stood at it.
 */
export function furnish(Y, own) {
  const { C } = Y;
  const list = together(C.things.map(thing));
  const past = (s) => (s - C.startS + C.length) % C.length;
  const over = (t) => t.kind === 'gantry' && (past(t.s) < 60 || past(t.s) > C.length - 4);
  const first = list.filter(over).sort((a, b) => ((past(a.s) + 4) % C.length) - ((past(b.s) + 4) % C.length))[0];
  const order = ['pits', 'roofed', 'stand', 'bridge', 'gantry', 'building', 'tower', 'screen', 'sign', 'water', 'tree', 'carpark', 'tents'];
  for (const kind of order) {
    for (const t of list) {
      if (t.kind !== kind || own(t)) {
        continue;
      }
      if (t === first) {
        gantry(Y, t, { lights: true, print: 'ring', wide: 22 });
      } else {
        MADE[kind](Y, t);
      }
    }
  }
  for (const [at, d, along, across] of Y.set.aprons || []) {
    const p = pointAt(at, d, {});
    paddock(Y, {
      x: p.x, z: p.z, hx: p.hx, hz: p.hz, out: d < 0 ? -1 : 1, along, across, s: at, d,
    }, { lorry, camper, parkedCar });
  }
  if (!first) {
    gantry(Y, {
      kind: 'gantry', s: (C.startS + 2) % C.length, d: 0, across: 30, along: 0.6, high: 7.4, body: null, roof: null, note: 'steel', side: 1, out: 1,
    }, { lights: true, print: 'ring', wide: 22 });
  }
}
