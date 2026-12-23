/*
 * sights.js: what each circuit is known by, a model of its own each: the
 * folded roof and the white cone of the mountain, the words in white stones
 * on a hillside, half a tyre over the climb and the big wheel behind the
 * last bends, the old banking in the park, the castle and the white coaster,
 * the stand on the hill over the climb, the lake among gold hills.
 *
 * `sightsOf` gives ./places.js two things: `take`, which is shown each thing
 * the survey has and says whether it has made it itself, and `rest`, for
 * what no survey of the road has because it is on the skyline. Pure data on
 * ./kit.js's frames, as all of it is.
 *
 * The words on them are ours: no circuit, maker or sponsor there is.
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
import { Frame, spell, SURFACE } from './kit.js';
import {
  camp, clear, cutBack, fence, footbridge, has, mast, parkedCar, pits, shade, terrace, walkway,
} from './places.js';

const WHITE = 0xf2eee6;
const STEEL = 0x9aa0ac;
const DARK = 0x33313d;
const CONCRETE = 0xb9b2a6;
const RED = 0xd9372f;
const NAVY = 0x24365f;
const GOLD = 0xf4b92f;

/* Four corners in the world, turned to whichever side `want` is on. */
function face(B, P, want, c, k = 'plain', uv = null, fine = false) {
  const [A, Q, C, D] = P;
  const e = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
  const f = [D[0] - Q[0], D[1] - Q[1], D[2] - Q[2]];
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
  const w = Math.hypot(Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]);
  const h = Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]);
  let t = uv || [0, 0, w, 0, w, h, 0, h];
  let p = P;
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) {
    p = [Q, A, D, C];
    t = [t[2], t[3], t[0], t[1], t[6], t[7], t[4], t[5]];
  }
  B.fab.push({
    p, c, k: SURFACE[k], uv: t, fine,
  });
}

/* ------------------------------------------------------------------ */
/* The old bankings                                                    */
/* ------------------------------------------------------------------ */

/*
 * A LENGTH OF OLD BANKING through `cuts`, each { x, z, nx, nz, w, low, up }:
 * its middle, which way is up it, how wide it is, how high its foot stands
 * and how much higher its lip. It is a hollow curve, steeper the further up,
 * in slabs with open joints; the back of it is a wall with ribs under a lip.
 * `under` leaves the space beneath open, where it goes over the road.
 */
function banking(Y, cuts, o = {}) {
  const { B } = Y;
  const c = o.c ?? CONCRETE;
  const N = 5;
  const prof = (q) => (q / N) ** 1.55;
  const at = (a, q, dy = 0) => {
    const t = q / N - 0.5;
    return [a.x + a.nx * a.w * t, a.low + a.up * prof(q) + dy, a.z + a.nz * a.w * t];
  };
  for (let i = 0; i + 1 < cuts.length; i += 1) {
    const a = cuts[i];
    const b = cuts[i + 1];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l > 60) {
      continue;
    }
    const m = Math.max(1, Math.round(l / 7));
    const mid = (t) => {
      const e = {};
      for (const k of ['x', 'z', 'nx', 'nz', 'w', 'low', 'up']) {
        e[k] = a[k] + (b[k] - a[k]) * t;
      }
      const s = Math.hypot(e.nx, e.nz) || 1;
      e.nx /= s;
      e.nz /= s;
      return e;
    };
    for (let j = 0; j < m; j += 1) {
      const e = mid(j / m);
      const f = mid((j + 1) / m);
      const tone = 0.93 + 0.12 * (((i * 7 + j * 5) % 6) / 5);
      for (let q = 0; q < N; q += 1) {
        const w = a.w / N;
        face(B, [at(e, q), at(f, q), at(f, q + 1), at(e, q + 1)], [-e.nx * 0.4, 1, -e.nz * 0.4], shade(c, tone * (1 - 0.03 * q)), 'panel', [0, q * w, 5, q * w, 5, (q + 1) * w, 0, (q + 1) * w]);
        const r = 0.5;
        const s = at(e, q + 0.5, -r);
        const u = at(f, q + 0.5, -r);
        B.cap('dhConcrete', s, u, r, { draw: false, name: 'old banking', kind: 'wall' });
      }
      /* the lip, and the wall that holds it up */
      const top = [at(e, N), at(f, N)];
      const out = (p, d, y) => [p[0] + e.nx * d, y, p[2] + e.nz * d];
      const g0 = Y.foot(top[0][0] + e.nx, top[0][2] + e.nz) - 0.8;
      const g1 = Y.foot(top[1][0] + e.nx, top[1][2] + e.nz) - 0.8;
      face(B, [top[0], top[1], out(top[1], 0.5, top[1][1]), out(top[0], 0.5, top[0][1])], [0, 1, 0], shade(c, 1.06));
      face(B, [out(top[0], 0.5, top[0][1] - 0.55), out(top[1], 0.5, top[1][1] - 0.55), out(top[1], 0.5, top[1][1]), out(top[0], 0.5, top[0][1])], [e.nx, 0, e.nz], shade(c, 0.98));
      if (o.under) {
        /* open below: the underside of it, and the two faces of the deck */
        for (let q = 0; q < N; q += 1) {
          face(B, [at(e, q, -1), at(f, q, -1), at(f, q + 1, -1), at(e, q + 1, -1)], [0, -1, 0], shade(c, 0.6), 'panel');
        }
        face(B, [at(e, 0, -1), at(f, 0, -1), at(f, 0), at(e, 0)], [-e.nx, 0, -e.nz], shade(c, 0.9), 'panel');
        face(B, [at(e, N, -1), at(f, N, -1), at(f, N), at(e, N)], [e.nx, 0, e.nz], shade(c, 0.9), 'panel');
        continue;
      }
      if (a.up + a.low - g0 > 1.1) {
        face(B, [[top[0][0], g0, top[0][2]], [top[1][0], g1, top[1][2]], out(top[1], 0, top[1][1] - 0.5), out(top[0], 0, top[0][1] - 0.5)], [e.nx, 0, e.nz], shade(c, 0.8), 'panel');
        /* a rib */
        const F = new Frame(B, top[0][0] + e.nx * 0.3, top[0][2] + e.nz * 0.3, e.nx, e.nz, 0);
        F.box(shade(c, 0.92), -0.3, 0.45, -0.22, 0.22, g0, top[0][1] - 0.4, { k: 'panel', bare: 't' });
        const h = (top[0][1] + g0) / 2;
        B.cap('dhConcrete', [top[0][0] - e.nx * 0.5, h, top[0][2] - e.nz * 0.5], [top[1][0] - e.nx * 0.5, h, top[1][2] - e.nz * 0.5], Math.min(1.4, Math.max(0.4, (top[0][1] - g0) / 2)), { draw: false, name: 'old banking', kind: 'wall' });
      }
      /* a foot to it where the ground falls away, or grass over it */
      const lo = [at(e, 0), at(f, 0)];
      const h0 = Y.foot(lo[0][0], lo[0][2]) - 0.6;
      const h1 = Y.foot(lo[1][0], lo[1][2]) - 0.6;
      if (lo[0][1] - h0 > 0.7) {
        face(B, [[lo[0][0], h0, lo[0][2]], [lo[1][0], h1, lo[1][2]], lo[1], lo[0]], [-e.nx, 0, -e.nz], shade(c, 0.88), 'panel');
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Reiho                                                               */
/* ------------------------------------------------------------------ */

/* A GLASS HALL UNDER A KITE: a white cloth folded to a point, its corners
 * low and the middles of its sides pulled up, held off the glass on masts. */
function kite(Y, t, o = {}) {
  const cut = cutBack(Y.C, t, 2) || [-t.across, t.across];
  const F = Y.frame(t, 'high', cut);
  const L = t.along;
  const [v0, v1] = cut;
  const h = o.h || Math.min(6.4, t.high * 0.45);
  const H = o.peak || t.high + 1.5;
  const c = WHITE;
  F.box(0xe9e5de, -L + 3, L - 3, v0 + 3, v1 - 3, F.lo - 0.8, h, { k: 'glass', topK: 'plain', solid: 'glass hall' });
  F.box(WHITE, -L + 2.6, L - 2.6, v0 + 2.6, v1 - 2.6, h, h + 0.45, { under: true });
  /* the point stands toward the road and off the middle, as a kite's does */
  const m = v0 + (v1 - v0) * 0.42;
  const P = [0, H, m];
  const corner = [[L, h - 1.4, v0], [-L, h - 1.4, v0], [-L, h - 1.4, v1], [L, h - 1.4, v1]];
  const side = [[0, h + 2.6, v0 - 1.2], [-L - 0.6, h + 2.2, m], [0, h + 2.2, v1 + 0.8], [L + 0.6, h + 2.2, m]];
  for (let k = 0; k < 4; k += 1) {
    const a = corner[k];
    const b = side[k];
    const d = corner[(k + 1) % 4];
    for (const [p, q, light] of [[a, b, 1], [b, d, 0.9]]) {
      const tone = shade(c, light * (k % 2 ? 0.94 : 1));
      F.quad(tone, p, q, P, P, 'plain');
      const dn = (e) => [e[0], e[1] - 0.12, e[2]];
      F.quad(shade(c, 0.62), dn(q), dn(p), dn(P), dn(P), 'plain');
      F.bar(WHITE, p, q, 0.22);
    }
    F.bar(STEEL, a, [a[0], F.lo - 0.8, a[2]], 0.34);
    F.solid(a[0] - 0.2, a[0] + 0.2, a[2] - 0.2, a[2] + 0.2, F.lo - 0.8, a[1], 'kite mast');
    F.bar(0xd6d2ca, a, P, 0.2);
  }
  F.bar(STEEL, [0, h, m], [0, H + 2.4, m], 0.42);
  /* the cloth is solid: courses round it, narrower as it climbs */
  for (const [f, y] of [[0.8, h + 1.6], [0.5, (h + H) / 2 + 0.4], [0.22, H - 2]]) {
    F.solid(-L * f, L * f, m - (m - v0) * f, m + (v1 - m) * f, y - 0.7, y + 0.7, 'kite roof');
  }
  Y.claim(t);
}

/* THE SLAB by the pit entry: as thin as a card and as high as a block of
 * flats, arrows up it and the lap on a board. */
function slabMast(Y, t) {
  const F = Y.frame(t, 'low');
  const H = t.high + 2;
  F.box(0x2a2d42, -0.7, 0.7, -3.1, 3.1, -1, H, { top: WHITE, solid: 'slab mast' });
  for (const [s, f] of [[-0.72, 'l'], [0.72, 'r']]) {
    const Q = (c, v0, v1, y0, y1, k = 'plain', uv = null) => (f === 'l'
      ? F.quad(c, [s, y0, v0], [s, y0, v1], [s, y1, v1], [s, y1, v0], k, uv)
      : F.quad(c, [s, y0, v1], [s, y0, v0], [s, y1, v0], [s, y1, v1], k, uv));
    for (let k = 0; k < 5; k += 1) {
      const y = 9.5 + k * 2.5;
      const c = [RED, WHITE, GOLD, WHITE, RED][k];
      for (const e of [-1, 1]) {
        const a = [s * 1.01, y, 0];
        const b = [s * 1.01, y - 1.4, e * 2.8];
        const up = (p) => [p[0], p[1] + 1.15, p[2]];
        if ((e > 0) === (f === 'l')) {
          F.quad(c, a, b, up(b), up(a));
        } else {
          F.quad(c, b, a, up(a), up(b));
        }
      }
    }
    Q(0xffffff, -2.7, 2.7, H - 5.8, H - 0.9, 'times', [0, 0, 1, 0, 1, 1, 0, 1]);
    Q(0xffffff, -2.7, 2.7, 3.2, 7, 'show', [0, 0, 1, 0, 1, 1, 0, 1]);
  }
  Y.claim(t);
}

/* THE FRONT OF THE UPPER SEATS, over the heads of the lower: what would be
 * forty storeys of blank wall lying down is a hall people buy noodles in, so
 * it has glass all along it with lamps behind, doors out to the lower seats,
 * a colour over it bay by bay, and the name of the place in the middle. */
function concourse(Y, { F, v0, L }) {
  const at = v0 - 0.05;
  const n = Math.round((2 * L) / 12);
  const w = (2 * L) / n;
  for (let k = 0; k < n; k += 1) {
    const a = -L + k * w;
    const b = a + w;
    const mid = Math.abs((a + b) / 2) < 21;
    const c = [0x2f5fa8, WHITE, RED, WHITE][k % 4];
    F.quad(0xffffff, [b - 0.5, 4.9, at], [a + 0.5, 4.9, at], [a + 0.5, 6.7, at], [b - 0.5, 6.7, at], 'office');
    F.quad(c, [b, 3.6, at], [a, 3.6, at], [a, 4.5, at], [b, 4.5, at]);
    F.box(WHITE, a - 0.25, a + 0.25, v0 - 0.35, v0, 2, 8.5, { bare: 't' });
    if (!mid && k % 3 === 1) {
      Y.board(F, (a + b) / 2, 7.6, at - 0.02, w - 1.4, 1.15, ['fly', 'tengu', 'okami', 'petal', 'shiden', 'raiko'][(k * 5) % 6]);
    } else if (!mid) {
      F.quad([0x2f5fa8, RED][k % 2], [b - 0.6, 7.1, at], [a + 0.6, 7.1, at], [a + 0.6, 8.1, at], [b - 0.6, 8.1, at], 'awning');
    }
  }
  F.box(NAVY, -21, 21, v0 - 0.5, v0 - 0.1, 6.8, 9.5, { solid: 'stand board' });
  Y.board(F, 0, 8.15, v0 - 0.54, 34, 2.3, 'ring');
}

function reiho(Y) {
  const { C, B } = Y;
  return {
    take(t) {
      if (t.kind === 'roofed' && has(t, /zigzag/)) {
        /* the seats under the folds go on from where the open ones end */
        const d0 = 41.4;
        const d1 = Math.abs(t.d) + t.across;
        const q = (d1 + d0) / 2 - Math.abs(t.d);
        const r = terrace(Y, {
          ...t, x: t.x - t.hz * t.out * q, z: t.z + t.hx * t.out * q, across: (d1 - d0) / 2, high: 17, note: 'fold',
        }, {
          roof: 'fold', lift: 8.6, top: 13.4, rows: 14, fold: 10.6, tall: 3.8, cover: 0xdcdfe2, seat: [0xf0ece4, 0xb9bec6], body: 0xd2d0cc, full: 0.9, bare: false, name: 'Under the folded roof',
        });
        if (r) {
          concourse(Y, r);
        }
        return true;
      }
      if (t.kind === 'stand' && has(t, /white terrace|white and pale grey/)) {
        terrace(Y, { ...t, high: 8.4 }, {
          lift: 1.6, top: 8.2, seat: [0xf3f0ea, 0xf3f0ea, 0xc9ccd2, 0xf3f0ea, 0xd9372f], body: 0xdad7d2, full: 0.8,
        });
        return true;
      }
      if (has(t, /kite|twin of it/)) {
        kite(Y, t);
        return true;
      }
      if (has(t, /pyramid roof beside/)) {
        kite(Y, t, { h: 5, peak: 12 });
        return true;
      }
      if (has(t, /slab mast/)) {
        slabMast(Y, t);
        return true;
      }
      if (has(t, /quarter dome/)) {
        const F = Y.frame(t, 'high');
        const rings = [0, 1, 2, 3, 4, 5].map((k) => [15.5 * Math.cos((k / 5) * 1.5), 0.5 + 11.5 * Math.sin((k / 5) * 1.5)]);
        F.lathe([WHITE, 0xe4e2de], 0, 0, [[15.5, F.lo - 1], ...rings], 20, 'panel');
        F.rod('dome', [0, 3, 0], [0, 5, 0], 7.4);
        F.solid(-13, 13, -13, 13, F.lo - 1, 4, 'dome');
        Y.claim(t);
        return true;
      }
      return false;
    },
    rest() {
      const { peak, old } = C.marks;
      if (peak) {
        /* nine and a half degrees by the map; half as much again by everybody
         * who has stood there and drawn it */
        B.far.push({ kind: 'mountain', a: Math.atan2(peak[1], peak[0]), up: 15 });
      }
      if (old) {
        oldAsphalt(Y, old);
      }
    },
  };
}

/* WHAT IS LEFT of the old high bend past the first corner: dark asphalt in
 * slabs on a slope that is still there in the ground, grass in the cracks,
 * a rusted rail along its lip. */
function oldAsphalt(Y, old) {
  const { B, R } = Y;
  const pts = [];
  for (let i = 0; i + 1 < old.length; i += 1) {
    const [ax, az] = old[i];
    const [bx, bz] = old[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 9));
    for (let k = 0; k < n; k += 1) {
      pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
  }
  pts.push(old[old.length - 1]);
  const cx = old.reduce((s, p) => s + p[0], 0) / old.length;
  const cz = old.reduce((s, p) => s + p[1], 0) / old.length;
  /* outside of the bend is away from where its ends' chord is */
  const mx = (old[0][0] + old[old.length - 1][0]) / 2;
  const mz = (old[0][1] + old[old.length - 1][1]) / 2;
  const cuts = pts.map(([x, z], i) => {
    const p = pts[Math.max(0, i - 1)];
    const q = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let nx = -(q[1] - p[1]) / l;
    let nz = (q[0] - p[0]) / l;
    if (nx * (cx - mx) + nz * (cz - mz) < 0) {
      nx = -nx;
      nz = -nz;
    }
    return { x, z, nx, nz };
  });
  const N = 4;
  const W = 20;
  const at = (c, q) => {
    const t = (q / N - 0.5) * W;
    const x = c.x + c.nx * t;
    const z = c.z + c.nz * t;
    /* what the ground has lost of its slope by being told in six metre
     * steps is put back: the lip stands up */
    return [x, Y.foot(x, z) + 0.16 + 2.6 * (q / N) ** 2, z];
  };
  for (let i = 0; i + 1 < cuts.length; i += 1) {
    const a = cuts[i];
    const b = cuts[i + 1];
    for (let q = 0; q < N; q += 1) {
      const g = 0.02;
      const w = W / N;
      face(B, [at(a, q + g), at(b, q + g), at(b, q + 1 - g), at(a, q + 1 - g)], [0, 1, 0], [0x625d66, 0x6b656c, 0x57535e][(i * 2 + q) % 3], 'panel', [0, q * w, 5, q * w, 5, (q + 1) * w, 0, (q + 1) * w]);
      const s = at(a, q + 0.5);
      const e = at(b, q + 0.5);
      B.cap('dhConcrete', [s[0], s[1] - 0.5, s[2]], [e[0], e[1] - 0.5, e[2]], 0.5, { draw: false, name: 'old banking', kind: 'wall' });
    }
    const s = at(a, N);
    const e = at(b, N);
    const F = new Frame(B, 0, 0, 1, 0, 0);
    face(B, [[s[0], s[1] - 3.4, s[2]], [e[0], e[1] - 3.4, e[2]], e, s], [a.nx, 0, a.nz], 0x8a7d63, 'plain');
    if (R.chance(0.8)) {
      F.bar(0xa5684a, [s[0], s[1] + 0.75, s[2]], [e[0], e[1] + 0.7, e[2]], 0.28);
      B.cap('dhMetal', [s[0], s[1] + 0.7, s[2]], [e[0], e[1] + 0.7, e[2]], 0.2, { draw: false, name: 'old rail', kind: 'wall' });
    }
    F.bar(0x8c5a44, [s[0], s[1] - 0.4, s[2]], [s[0], s[1] + 1, s[2]], 0.18);
  }
  for (const c of cuts) {
    B.plots.push({
      x: c.x, z: c.z, hx: -c.nz, hz: c.nx, a: 6, c: W / 2 + 2,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Mount                                                               */
/* ------------------------------------------------------------------ */

/* A WORD ON A HILLSIDE in white stones, its head up the hill to be read from
 * below, and larger than it was measured: from the valley, two kilometres
 * off and through the haze, it has to be a word and not a smudge. Its head is
 * built up a little, `LEAN` of its height, so it looks down at whoever looks
 * up at it. `down` is how far down the hill of its plot it lies. */
const LEAN = 0.13;
function stones(Y, t, text, down) {
  const F = new Frame(Y.B, t.x - t.hz * t.out * down, t.z + t.hx * t.out * down, t.hx * t.out, t.hz * t.out, 0);
  const W = 2 * t.along * 1.45;
  const H = 42;
  const thick = 6.4;
  const y = (u, v) => {
    const p = F.at(u, 0, v);
    return Y.foot(p[0], p[2]);
  };
  spell(text, W, H, 0.7, (x0, y0, x1, y1) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(l / 4.2));
    const ox = (-(y1 - y0) / l) * (thick / 2);
    const oy = ((x1 - x0) / l) * (thick / 2);
    const ex = ((x1 - x0) / l) * (thick / 2);
    const ey = ((y1 - y0) / l) * (thick / 2);
    const rise = (q) => 0.7 + LEAN * Math.max(0, Math.min(H, q));
    for (let i = 0; i < n; i += 1) {
      const a = [x0 - ex + ((x1 - x0 + 2 * ex) * i) / n, y0 - ey + ((y1 - y0 + 2 * ey) * i) / n];
      const b = [x0 - ex + ((x1 - x0 + 2 * ex) * (i + 1)) / n, y0 - ey + ((y1 - y0 + 2 * ey) * (i + 1)) / n];
      const at = (p, s, top) => {
        const u = -W / 2 + p[0] + ox * s;
        const v = H / 2 - (p[1] + oy * s);
        return [u, y(u, v) + (top ? rise(p[1] + oy * s) : -0.8), v];
      };
      F.quad(WHITE, at(a, -1, 1), at(b, -1, 1), at(b, 1, 1), at(a, 1, 1), 'plain');
      F.quad(0xe6e2da, at(b, 1, 0), at(a, 1, 0), at(a, 1, 1), at(b, 1, 1), 'panel');
      F.quad(0xe6e2da, at(a, -1, 0), at(b, -1, 0), at(b, -1, 1), at(a, -1, 1), 'panel');
      if (i === 0) {
        F.quad(0xe6e2da, at(a, 1, 0), at(a, -1, 0), at(a, -1, 1), at(a, 1, 1), 'panel');
      }
      if (i === n - 1) {
        F.quad(0xe6e2da, at(b, -1, 0), at(b, 1, 0), at(b, 1, 1), at(b, -1, 1), 'panel');
      }
    }
    const p = [-W / 2 + x0, y0];
    const q = [-W / 2 + x1, y1];
    const m = Math.max(1, Math.ceil(l / 9));
    for (let i = 0; i < m; i += 1) {
      const e = (k, dy) => {
        const u = p[0] + ((q[0] - p[0]) * k) / m;
        const h = p[1] + ((q[1] - p[1]) * k) / m;
        const o = F.at(u, 0, H / 2 - h);
        return [o[0], Y.foot(o[0], o[2]) + Math.max(0, rise(h) - 1.7) * dy - 0.35, o[2]];
      };
      const tall = rise((p[1] + q[1]) / 2);
      for (const dy of tall > 9 ? [1, 0.66, 0.33, 0] : (tall > 4.5 ? [1, 0.5, 0] : [1, 0])) {
        Y.B.cap('dhStone', e(i, dy), e(i + 1, dy), 1.6, { draw: false, name: 'white stones', kind: 'wall' });
      }
    }
  });
  Y.B.plots.push({
    x: F.x, z: F.z, hx: F.hx, hz: F.hz, a: W / 2 + 8, c: H / 2 + 12,
  });
}

/* THE HOTEL on the way back down: four white storeys bent round the hill,
 * its balconies and all its glass to the road. */
function bentHotel(Y, t) {
  const n = 5;
  const w = (2 * t.along) / n;
  const depth = 9;
  for (let k = 0; k < n; k += 1) {
    const a = (k - (n - 1) / 2) * 0.17;
    const u = (k - (n - 1) / 2) * w * 0.96;
    const v = -t.across + depth + 4 + (Math.abs(k - (n - 1) / 2) ** 2) * 4.2;
    const o = t.out;
    const M = new Frame(Y.B, t.x, t.z, t.hx * o, t.hz * o, 0);
    const F = M.to(u, v, 0, a);
    const g = [[-w / 2, -depth], [w / 2, -depth], [w / 2, depth], [-w / 2, depth], [0, 0]].map(([p, q]) => {
      const e = F.at(p, 0, q);
      return Y.foot(e[0], e[2]);
    });
    F.y = Math.max(...g.slice(0, 2));
    const lo = Math.min(...g) - F.y - 1;
    const H = 14;
    F.box(WHITE, -w / 2, w / 2, -depth, depth, lo, H, { k: 'plain', backK: 'office', endK: 'office', solid: 'hotel' });
    for (let s = 0; s < 4; s += 1) {
      const y = s * 3.45 + 0.1;
      F.quad(0xe9e5de, [w / 2 - 0.3, y + 0.35, -depth - 0.03], [-w / 2 + 0.3, y + 0.35, -depth - 0.03], [-w / 2 + 0.3, y + 3.05, -depth - 0.03], [w / 2 - 0.3, y + 3.05, -depth - 0.03], 'glass');
      F.box(WHITE, -w / 2, w / 2, -depth - 1.9, -depth, y, y + 0.3, { under: true, low: 0xb9bec6 });
      F.box(0x9fc6dc, -w / 2, w / 2, -depth - 1.9, -depth - 1.82, y + 0.3, y + 1.25, { bare: 't' });
      F.solid(-w / 2, w / 2, -depth - 1.9, -depth, y, y + 0.4, 'balcony');
      for (let q = 0; q <= 4; q += 1) {
        const p = -w / 2 + (q * w) / 4;
        F.box(WHITE, p - 0.1, p + 0.1, -depth - 1.8, -depth, y + 0.3, y + 3.45, { bare: 't' });
      }
    }
    F.box(0xd4d6d8, -w / 2 - 0.4, w / 2 + 0.4, -depth - 2.3, depth + 0.4, H, H + 0.55, { under: true });
    F.solid(-w / 2, w / 2, -depth - 2.3, depth + 0.4, H, H + 0.55, 'hotel roof');
    Y.B.plots.push({
      x: F.x, z: F.z, hx: F.hx, hz: F.hz, a: w / 2 + 1, c: depth + 4,
    });
  }
}

/* A DECK of steel out over the drop, for looking down from. */
function lookout(Y, t) {
  const cut = cutBack(Y.C, t) || [-t.across, t.across];
  const F = Y.frame(t, 'high', cut);
  const L = t.along;
  const [v0, v1] = cut;
  F.box(STEEL, -L, L, v0, v1, -0.05, 0.25, { k: 'boards', under: true, low: 0x5b5f6a, solid: 'lookout' });
  for (let u = -L + 0.4; u <= L; u += L - 0.4) {
    for (const v of [v0 + 1, (v0 + v1) / 2, v1 - 0.4]) {
      const p = F.at(u, 0, v);
      const f = Y.foot(p[0], p[2]) - F.y - 0.6;
      F.bar(STEEL, [u, f, v], [u, 0, v], 0.24);
      F.solid(u - 0.14, u + 0.14, v - 0.14, v + 0.14, f, 0, 'lookout leg');
    }
  }
  for (const h of [0.75, 1.2]) {
    F.bar(WHITE, [-L, h, v1], [L, h, v1], 0.08);
    F.bar(WHITE, [-L, h, v0], [-L, h, v1], 0.08);
    F.bar(WHITE, [L, h, v0], [L, h, v1], 0.08);
  }
  F.solid(-L, L, v1 - 0.1, v1 + 0.1, 0.2, 1.3, 'lookout rail');
  for (let k = 0; k < 9; k += 1) {
    Y.person(F, -L + 0.8 + k * ((2 * L - 1.6) / 8), 0.25, v1 - 0.6, k % 3 === 0);
  }
  Y.claim(t);
}

/* THE TOWN down in the valley: roofs and white walls and dark trees, small
 * with how far off they are, thickest in the middle, streets through it. */
function town(Y, x, z, r, n) {
  const { B, R, C } = Y;
  let made = 0;
  for (let k = 0; k < n * 4 && made < n; k += 1) {
    const a = R.range(0, 6.283);
    const q = r * Math.sqrt(R.next());
    const px = Math.round((x + Math.cos(a) * q) / 26) * 26 + R.range(-3, 3);
    const pz = Math.round((z + Math.sin(a) * q * 0.7) / 34) * 34 + R.range(-3, 3);
    if (clear(C, px, pz) < 45 || !Y.tools.free(px, pz, 12)) {
      continue;
    }
    const F = new Frame(B, px, pz, 1, 0, Y.foot(px, pz));
    const w = R.range(5, 9);
    const d = R.range(4, 6);
    const h = R.range(2.8, 3.6);
    const wall = [0xf3efe6, 0xe8dcc8, 0xd9b49a, 0xe2d6cc][Math.floor(R.next() * 4)];
    const roof = [0xb5543e, 0x7f8790, 0x9cb3a0, 0xb9bec6, 0x8a4a3c][Math.floor(R.next() * 5)];
    F.box(wall, -w, w, -d, d, -2, h, { bare: 't' });
    F.hip(roof, -w - 0.5, w + 0.5, -d - 0.5, d + 0.5, h, R.range(2.2, 3.4), { k: 'plain' });
    /* a tree in the garden, taller than the roof */
    if (made % 2) {
      const q = R.chance(0.5) ? 1 : -1;
      const tx = px + q * (w + 3.5);
      B.trees.push({
        kind: 'gum', x: tx, y: Y.foot(tx, pz + 4), z: pz + 4, h: R.range(7, 12), spin: R.range(0, 6.28), alone: true,
      });
    }
    F.solid(-w, w, -d, d, -2, h + 1.2, 'house');
    B.plots.push({ x: px, z: pz, hx: 1, hz: 0, a: w + 2, c: d + 2 });
    made += 1;
  }
}

function mount(Y) {
  const { C } = Y;
  let word = 0;
  return {
    take(t) {
      if (t.kind === 'sign' && has(t, /white stone letters/)) {
        word += 1;
        if (has(t, /first word/)) {
          stones(Y, t, 'MOUNT', 12);
        } else {
          stones(Y, t, 'BANKSIA', 34);
        }
        return true;
      }
      if (has(t, /lookout deck/)) {
        lookout(Y, t);
        return true;
      }
      if (t.kind === 'building' && has(t, /white hotel/)) {
        bentHotel(Y, t);
        return true;
      }
      if (has(t, /old square control tower/)) {
        const cut = cutBack(C, t);
        if (!cut) {
          return true;
        }
        const F = Y.frame(t, 'high', cut);
        const [v0, v1] = cut;
        const L = 4.6;
        F.box(0xe6dfd0, -L, L, v0 + 1, v1, F.lo - 0.8, 4.4, { k: 'boards', solid: 'old tower' });
        F.box(0xf3efe6, -L - 0.3, L + 0.3, v0 + 0.7, v1 + 0.3, 4.4, 7.4, { k: 'glass', topK: 'plain', solid: 'old tower' });
        F.hip(t.roof ?? 0x8fa08c, -L - 0.4, L + 0.4, v0 + 0.6, v1 + 0.4, 7.4, 1.7, { k: 'sheet', lip: 0.9, solid: 'old tower roof' });
        F.box(WHITE, -L - 1.2, L + 1.2, v0 - 0.4, v0 + 0.8, 4.2, 4.45, { under: true });
        F.box(WHITE, -L - 1.2, L + 1.2, v0 - 0.4, v0 - 0.3, 4.45, 5.4, { k: 'boards' });
        F.solid(-L - 1.2, L + 1.2, v0 - 0.4, v0 + 0.8, 4.2, 5.4, 'old tower deck');
        Y.flag(F, 0, 9, (v0 + v1) / 2, 5, 'dhRed');
        Y.claim(t);
        return true;
      }
      if (t.kind === 'pits') {
        const r = pits(Y, t, { lip: 0x2f7f68, setback: 2.2 });
        if (r) {
          /* white rails all along the roof, where people stand */
          const { F, v0, L } = r;
          F.dress(() => {
            for (let u = -L + 1; u < L - 3; u += 3) {
              F.bar(WHITE, [u, 8, v0 - 1.1], [u + 3, 8, v0 - 1.1], 0.07);
              F.bar(WHITE, [u, 7.2, v0 - 1.1], [u, 8, v0 - 1.1], 0.07);
            }
          });
        }
        return true;
      }
      return false;
    },
    rest() {
      void word;
      /* down the hill past the start straight, out on the plain */
      const a = {};
      pointAt(C.startS + 300, 0, a);
      const top = {};
      pointAt(C.length * 0.5, 0, top);
      const l = Math.hypot(a.x - top.x, a.z - top.z) || 1;
      const ux = (a.x - top.x) / l;
      const uz = (a.z - top.z) / l;
      town(Y, a.x + ux * 265 + 60, a.z + uz * 265, 430, 300);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Nuit                                                                */
/* ------------------------------------------------------------------ */

/*
 * HALF A GIANT TYRE over the climb: black, tread round its outside, a name
 * in yellow round its wall both ways, a white deck through it to walk across
 * on and the covered ways down to the grass either side.
 */
function tyreBridge(Y, t) {
  const { C, B } = Y;
  const p = pointAt(t.s, 0, {});
  const i = Math.floor(t.s / C.step) % C.n;
  const L = -C.edge[0][i] - 1.6;
  const R = C.edge[1][i] + 1.6;
  const mid = (L + R) / 2;
  const F = new Frame(B, p.x, p.z, p.hx, p.hz, p.y).to(0, mid);
  const r1 = Math.max(15.5, (R - L) / 2 + 3.4);
  const r0 = r1 - 4.3;
  const w = 4.6;
  /* flatter than a half circle, as it is */
  const flat = Math.min(1, 14.2 / r1);
  const N = 40;
  const at = (a, r, u) => [u, r * Math.sin(a) * flat, -r * Math.cos(a)];
  const prof = [[r0, -w * 0.74, 0x2a2831], [r0 + 0.4, -w * 0.94, 0x34323c], [r1 - 1.1, -w, 0x34323c], [r1 - 0.35, -w * 0.9, 0x2a2831], [r1, -w * 0.72, 0x2a2831],
    [r1, -w * 0.4, 0x211f28], [r1 + 0.14, -w * 0.36, 0x3b3944], [r1 + 0.14, w * 0.36, 0x3b3944], [r1, w * 0.4, 0x211f28], [r1, w * 0.72, 0x2a2831],
    [r1 - 0.35, w * 0.9, 0x2a2831], [r1 - 1.1, w, 0x34323c], [r0 + 0.4, w * 0.94, 0x34323c], [r0, w * 0.74, 0x2a2831], [r0, -w * 0.74, 0x24222b]];
  for (let k = 0; k < N; k += 1) {
    const a0 = (Math.PI * k) / N;
    const a1 = (Math.PI * (k + 1)) / N;
    for (let q = 0; q + 1 < prof.length; q += 1) {
      const [ra, ua, c] = prof[q];
      const [rb, ub] = prof[q + 1];
      const cut = (r) => (r >= r1 && k % 2 ? r - 0.24 : r);
      F.quad(c, at(a1, cut(ra), ua), at(a0, cut(ra), ua), at(a0, cut(rb), ub), at(a1, cut(rb), ub));
    }
  }
  /* what it says, letter by letter round the arch, on both walls */
  const text = 'GRANDE NUIT';
  for (const s of [-1, 1]) {
    const from = 0.2;
    const len = Math.PI - 0.4;
    const u = s * (w + 0.04);
    spell(text, len, 2.35, 0.68, (x0, y0, x1, y1) => {
      /* left to right for whoever looks at that wall */
      const A = (x) => (s < 0 ? from + x : Math.PI - from - x);
      const P = (x, y) => {
        const r = r0 + 0.95 + y;
        return at(A(x), r, u);
      };
      const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 0.09));
      for (let k = 0; k < n; k += 1) {
        const f = (v, e) => v + (e - v);
        void f;
        const a = P(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n);
        const b = P(x0 + ((x1 - x0) * (k + 1)) / n, y0 + ((y1 - y0) * (k + 1)) / n);
        const dx = b[2] - a[2];
        const dy = b[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        const hx = (-dy / l) * 0.26;
        const hy = (dx / l) * 0.26;
        const ex = (dx / l) * 0.2;
        const ey = (dy / l) * 0.2;
        const c1 = [u, a[1] - ey - hy, a[2] - ex - hx];
        const c2 = [u, b[1] + ey - hy, b[2] + ex - hx];
        const c3 = [u, b[1] + ey + hy, b[2] + ex + hx];
        const c4 = [u, a[1] - ey + hy, a[2] - ex + hx];
        if (s < 0) {
          F.quad(GOLD, c1, c2, c3, c4, 'lamp', [0, 0, 1, 0, 1, 1, 0, 1]);
        } else {
          F.quad(GOLD, c2, c1, c4, c3, 'lamp', [0, 0, 1, 0, 1, 1, 0, 1]);
        }
      }
    });
  }
  const n = 14;
  const rm = (r0 + r1) / 2;
  for (let k = 0; k < n; k += 1) {
    for (const u of [-w * 0.55, w * 0.55]) {
      const a = at((Math.PI * k) / n, rm, u);
      const b = at((Math.PI * (k + 1)) / n, rm, u);
      B.cap('dhIron', F.at(...a), F.at(...b), 1.95, { draw: false, name: 'tyre bridge', kind: 'wall' });
    }
  }
  /* the deck people cross on, through the middle of it */
  const y = 6.3;
  const e = Math.sqrt(Math.max(1, r0 * r0 - (y / flat) * (y / flat))) + 0.5;
  F.box(WHITE, -2.4, 2.4, -e, e, y, y + 0.55, { under: true, low: 0xb9bec6, solid: 'tyre bridge deck' });
  for (const s of [-1, 1]) {
    F.box(WHITE, s * 2.3 - 0.06, s * 2.3 + 0.06, -e, e, y + 0.55, y + 1.65, { k: 'boards' });
    F.solid(s * 2.3 - 0.1, s * 2.3 + 0.1, -e, e, y + 0.55, y + 1.65, 'tyre bridge rail');
    /* and the covered way down to the ground, white, behind each foot */
    const v0 = s * (r1 + 0.4);
    const v1 = s * (r1 + 25);
    const g = F.at(0, 0, v1);
    const f = Y.foot(g[0], g[2]) - F.y;
    for (let k = 0; k < 7; k += 1) {
      const a = v0 + ((v1 - v0) * k) / 7;
      const b = v0 + ((v1 - v0) * (k + 1)) / 7;
      const ya = y + ((f - y) * k) / 7;
      const yb = y + ((f - y) * (k + 1)) / 7;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const ym = Math.min(ya, yb);
      F.box(WHITE, -2.1, 2.1, lo, hi, ym - 0.4, ym + 0.2, { under: true });
      F.box(WHITE, -2.1, -2, lo, hi, ym + 0.2, ym + 3, { k: 'office' });
      F.box(WHITE, 2, 2.1, lo, hi, ym + 0.2, ym + 3, { k: 'office' });
      F.box(0x2f6fae, -2.5, 2.5, lo, hi, ym + 3, ym + 3.25, { under: true });
      F.solid(-2.2, 2.2, lo, hi, ym - 0.4, ym + 3.2, 'covered way');
      const h = F.at(0, 0, (a + b) / 2);
      const q = Y.foot(h[0], h[2]) - F.y;
      if (ym - q > 1) {
        F.box(CONCRETE, -1.6, 1.6, (a + b) / 2 - 0.3, (a + b) / 2 + 0.3, q - 0.6, ym - 0.4, { k: 'panel', bare: 't' });
        F.solid(-1.6, 1.6, (a + b) / 2 - 0.3, (a + b) / 2 + 0.3, q - 0.6, ym - 0.4, 'covered way pier');
      }
    }
  }
  Y.B.plots.push({
    x: F.x, z: F.z, hx: F.hx, hz: F.hz, a: w + 2, c: r1 + 27,
  });
  Y.tools.gaps.push({
    x: F.x, z: F.z, w: Math.min(18, R - L - 4), h0: F.y + 0.4, h1: F.y + y - 0.2, along: Math.abs(p.hx) > Math.abs(p.hz) ? 'z' : 'x', name: 'Under the tyre',
  });
  Y.tools.gaps.push({
    x: F.x, z: F.z, w: 9, h0: F.y + y + 1.8, h1: F.y + r0 * flat - 0.4, along: Math.abs(p.hx) > Math.abs(p.hz) ? 'z' : 'x', name: 'Through the tyre',
  });
}

/*
 * THE BIG WHEEL: what turns is drawn by itself (./fabric.js `turning`), a
 * rim in two hoops, bars between, cables to the hub and a cabin to each; what
 * stands is its four legs and the deck people get on from.
 */
export function wheelParts(F, r) {
  const N = 24;
  const at = (a, q, u) => [u, q * Math.sin(a), q * Math.cos(a)];
  for (let k = 0; k < N; k += 1) {
    const a = (k / N) * Math.PI * 2;
    const b = ((k + 1) / N) * Math.PI * 2;
    for (const u of [-1.1, 1.1]) {
      F.bar(WHITE, at(a, r, u), at(b, r, u), 0.32, 'lamp');
      F.bar(WHITE, at(a, r - 1.5, u), at(b, r - 1.5, u), 0.16);
      F.bar(0xe9e5de, at(a, 0.8, u * 1.3), at(a, r, u), 0.1, k % 3 ? 'plain' : 'lamp');
    }
    F.bar(WHITE, at(a, r, -1.1), at(a, r, 1.1), 0.2);
    F.bar(WHITE, at(a, r - 1.5, -1.1), at(b, r, 1.1), 0.1);
    /* a cabin, the same whichever way up it is */
    const c = at(a, r + 1.35, 0);
    const hue = [RED, 0x2f7fb8, GOLD, 0x2f9a7a][k % 4];
    const G = F.to(c[0], c[2], c[1]);
    for (let q = 0; q < 6; q += 1) {
      const e = (q / 6) * Math.PI * 2;
      const f = ((q + 1) / 6) * Math.PI * 2;
      const P = (t, u, m = 1) => [u, 1.15 * m * Math.sin(t), 1.15 * m * Math.cos(t)];
      G.quad(q % 2 ? hue : 0xf6f1e4, P(f, -0.95), P(e, -0.95), P(e, 0.95), P(f, 0.95), q % 2 ? 'plain' : 'glass');
      G.quad(hue, P(e, 0.95), P(f, 0.95), [0.95, 0, 0], [0.95, 0, 0]);
      G.quad(hue, P(f, -0.95), P(e, -0.95), [-0.95, 0, 0], [-0.95, 0, 0]);
    }
  }
  for (const u of [-1.7, 1.7]) {
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * Math.PI * 2;
      const b = ((k + 1) / 10) * Math.PI * 2;
      if (u > 0) {
        F.quad(GOLD, at(b, 1.4, u), at(a, 1.4, u), at(a, 0, u), at(a, 0, u), 'lamp');
      } else {
        F.quad(GOLD, at(a, 1.4, u), at(b, 1.4, u), at(b, 0, u), at(b, 0, u), 'lamp');
      }
      F.quad(0x8d8a94, at(a, 1.4, -1.7), at(b, 1.4, -1.7), at(b, 1.4, 1.7), at(a, 1.4, 1.7));
    }
  }
}

function bigWheel(Y, s, d, r) {
  const { B } = Y;
  const p = pointAt(s, d, {});
  const g = Y.foot(p.x, p.z);
  const H = r + 4.4;
  const F = new Frame(B, p.x, p.z, p.hx, p.hz, g);
  B.moving.push({
    kind: 'wheel', x: p.x, y: g + H, z: p.z, hx: p.hx, hz: p.hz, r,
  });
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) {
      F.bar(WHITE, [u * 6.4, -1, v * r * 0.46], [u * 2.1, H, 0], 0.7);
      F.rod('big wheel', [u * 6.4, 0.4, v * r * 0.46], [u * 2.2, H, 0], 0.42);
    }
    F.bar(WHITE, [u * 4.9, H * 0.36, -r * 0.3], [u * 4.9, H * 0.36, r * 0.3], 0.3);
    F.bar(WHITE, [u * 6.4, 0.4, -r * 0.46], [u * 6.4, 0.4, r * 0.46], 0.4);
  }
  F.bar(0x8d8a94, [-2.3, H, 0], [2.3, H, 0], 1.1);
  F.solid(-2.3, 2.3, -1.4, 1.4, H - 1.4, H + 1.4, 'big wheel hub');
  const n = 28;
  for (let k = 0; k < n; k += 1) {
    const e = (i) => [0, H + (r + 0.6) * Math.sin((i / n) * 6.28318), (r + 0.6) * Math.cos((i / n) * 6.28318)];
    B.cap('dhMetal', F.at(...e(k)), F.at(...e(k + 1)), 1.7, { draw: false, name: 'big wheel', kind: 'wall' });
  }
  F.box(0x2f3c66, -7, 7, -8, 8, -1, 1.1, { k: 'boards', solid: 'wheel deck' });
  F.box(RED, -8.6, -7, -3, 3, -0.4, 3.2, { k: 'awning', top: WHITE, solid: 'ticket hut' });
  B.plots.push({
    x: p.x, z: p.z, hx: p.hx, hz: p.hz, a: 12, c: r + 5,
  });
}

/* THE FUN FAIR round its foot: striped tents, a helter skelter, a round
 * about, swing boats, lamps on strings between poles. */
function fair(Y, t, o = {}) {
  const { B, R, tools } = Y;
  const M = new Frame(B, t.x, t.z, t.hx * t.out, t.hz * t.out, 0);
  const spot = (u, v, r) => {
    const p = M.at(u, 0, v);
    if (clear(Y.C, p[0], p[2]) < 8 || !tools.free(p[0], p[2], r)) {
      return null;
    }
    B.plots.push({ x: p[0], z: p[2], hx: 1, hz: 0, a: r, c: r });
    return M.to(u, v, Y.foot(p[0], p[2]), R.range(-0.2, 0.2));
  };
  const hue = () => [RED, 0x2f7fb8, GOLD, 0x2f9a7a, 0x8a4fb0][Math.floor(R.next() * 5)];
  const n = o.n || 10;
  for (let k = 0; k < n; k += 1) {
    const u = -t.along + ((k + 0.5) * 2 * t.along) / n;
    const v = R.range(-0.6, 0.6) * t.across;
    const kind = k % 4;
    const F = spot(u, v, 6.5);
    if (!F) {
      continue;
    }
    const c = hue();
    if (kind === 1) {
      /* the helter skelter */
      const H = 13;
      F.lathe([c, WHITE, c, WHITE, c, WHITE], 0, 0, [[2.4, -0.5], [2.25, 2.2], [2.05, 4.6], [1.85, 7], [1.65, 9.4], [1.5, 11.2]], 12, 'plain');
      F.lathe([c], 0, 0, [[2.4, 11.2], [0, H + 1.4]], 12);
      for (let q = 0; q < 26; q += 1) {
        const a = q * 0.52;
        const b = a + 0.54;
        const y0 = 10.6 - q * 0.41;
        const y1 = y0 - 0.41;
        const P = (e, r, y) => [Math.cos(e) * r, y, Math.sin(e) * r];
        const r = 2.4 + q * 0.03;
        F.quad(GOLD, P(b, r - 0.5, y1), P(b, r + 0.8, y1), P(a, r + 0.8, y0), P(a, r - 0.5, y0), 'lamp');
        F.quad(c, P(a, r + 0.8, y0 - 0.3), P(b, r + 0.8, y1 - 0.3), P(b, r + 0.8, y1 + 0.4), P(a, r + 0.8, y0 + 0.4));
      }
      F.rod('helter skelter', [0, 2, 0], [0, 11.5, 0], 2.4);
    } else if (kind === 3) {
      /* the roundabout */
      F.lathe([0x4a3a5a, 0x4a3a5a], 0, 0, [[5.4, -0.4], [5.4, 0.5], [0, 0.5]], 16);
      F.lathe([GOLD], 0, 0, [[0.9, 0.5], [0.9, 4]], 10, 'lamp');
      for (let q = 0; q < 16; q += 1) {
        const a = (q / 16) * 6.28318;
        const b = ((q + 1) / 16) * 6.28318;
        const P = (e, r, y) => [Math.cos(e) * r, y, Math.sin(e) * r];
        const s = q % 2 ? c : WHITE;
        F.quad(s, P(b, 5.8, 4), P(a, 5.8, 4), P(a, 0.2, 6.6), P(b, 0.2, 6.6), 'plain');
        F.quad(q % 2 ? GOLD : s, P(b, 5.8, 3.3), P(a, 5.8, 3.3), P(a, 5.8, 4), P(b, 5.8, 4), q % 2 ? 'lamp' : 'plain');
        if (q % 2) {
          F.bar(GOLD, P(a, 4.6, 0.5), P(a, 4.6, 3.9), 0.1);
          F.box(hue(), Math.cos(a) * 4.6 - 0.5, Math.cos(a) * 4.6 + 0.5, Math.sin(a) * 4.6 - 0.25, Math.sin(a) * 4.6 + 0.25, 1.2, 2, {});
        }
      }
      F.rod('roundabout', [0, 1, 0], [0, 4.4, 0], 4.4);
    } else {
      /* a stall, or two, under a striped roof */
      for (const q of [-3, 3]) {
        F.box(c, q - 2.4, q + 2.4, -1.8, 1.8, -0.4, 1.1, { k: 'boards', solid: 'stall' });
        F.gable(c, WHITE, q - 2.5, q + 2.5, -2.4, 2.4, 2.7, 1.3, { k: 'awning', solid: 'stall roof' });
        for (const [a, b] of [[-2.3, -1.7], [2.3, -1.7], [-2.3, 1.7], [2.3, 1.7]]) {
          F.box(WHITE, q + a - 0.06, q + a + 0.06, b - 0.06, b + 0.06, 1, 2.8, { bare: 't' });
        }
        F.quad(0xffe2a0, [q + 2.2, 2.45, -2.44], [q - 2.2, 2.45, -2.44], [q - 2.2, 2.62, -2.44], [q + 2.2, 2.62, -2.44], 'lamp');
        for (let m = 0; m < 2; m += 1) {
          Y.person(F, q + R.range(-2, 2), 0, -3.2, false);
        }
      }
    }
  }
}

/* A ROUND PLATFORM ON A STALK over the pit wall, for the first three. */
function podium(Y, t, o = {}) {
  const { C } = Y;
  const F = Y.frame(t, 'mid');
  const r = Math.min(Math.max(t.along, t.across), 6.2);
  const y = Math.max(5.6, t.high - 3.2);
  const n = 20;
  /* the stalk stands in the pit lane's side of the wall */
  let v = 0;
  for (let q = 0; q < 16; q += 1) {
    const p = F.at(0, 0, v);
    if (clear(C, p[0], p[2]) > 1.4) {
      break;
    }
    v += 0.6;
  }
  const c = o.glass ? 0xb9c0ca : WHITE;
  F.lathe([c, shade(c, 0.8), c, c, shade(c, 1.02)], 0, 0, [[0.9, y - 1.6], [r * 0.86, y - 0.5], [r, y - 0.2], [r, y + 0.3], [0, y + 0.3]], n);
  F.lathe(o.glass ? 0xe9e5de : WHITE, 0, 0, [[r - 0.05, y + 0.3], [r - 0.05, y + 1.35]], n, o.glass ? 'glass' : 'plain');
  for (let k = 0; k < n; k += 1) {
    const a = -(k / n) * 6.28318;
    const b = -((k + 1) / n) * 6.28318;
    const P = (e, q, h) => [Math.cos(e) * q, h, Math.sin(e) * q];
    F.quad(shade(c, 0.86), P(b, r - 0.2, y + 0.3), P(a, r - 0.2, y + 0.3), P(a, r - 0.2, y + 1.35), P(b, r - 0.2, y + 1.35));
  }
  F.bar(c, [0, -1, v], [0, y - 0.6, v], 1.5);
  F.bar(c, [0, y - 0.9, v], [0, y - 0.9, 0], 1.1);
  F.solid(-0.7, 0.7, v - 0.7, v + 0.7, -1, y - 0.6, 'podium');
  F.solid(-r * 0.72, r * 0.72, -r * 0.72, r * 0.72, y - 0.9, y + 0.5, 'podium');
  F.solid(-r, r, -r * 0.4, r * 0.4, y - 0.4, y + 0.5, 'podium');
  F.solid(-r * 0.4, r * 0.4, -r, r, y - 0.4, y + 0.5, 'podium');
  /* the three steps, and a wall of boards behind them */
  for (const [u, h, k] of [[0, 0.9, GOLD], [-1.7, 0.6, 0xcfd4da], [1.7, 0.4, 0xc98a52]]) {
    F.box(k, u - 0.8, u + 0.8, -0.2, 0.9, y + 0.3, y + 0.3 + h, {});
  }
  F.box(NAVY, -4, 4, 1.4, 1.6, y + 0.3, y + 3.3, { solid: 'podium boards' });
  for (const u of [-2, 2]) {
    Y.board(F, u, y + 2.55, 1.38, 3.8, 0.95, u < 0 ? 'fly' : 'ringS');
    Y.board(F, u, y + 1.5, 1.38, 3.8, 0.95, u < 0 ? 'ringS' : 'fly');
  }
  if (o.roof) {
    F.lathe([c, shade(c, 0.7)], 0, 0, [[r * 1.02, y + 4], [r * 1.02, y + 4.3], [0, y + 4.7]], n);
    F.lathe([shade(c, 0.6)], 0, 0, [[0, y + 3.9], [r * 1.02, y + 4]], n);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * 6.283;
      F.bar(c, [Math.cos(a) * (r - 0.4), y + 0.3, Math.sin(a) * (r - 0.4)], [Math.cos(a) * (r - 0.4), y + 4.1, Math.sin(a) * (r - 0.4)], 0.16);
    }
    F.solid(-r * 0.7, r * 0.7, -r * 0.7, r * 0.7, y + 4, y + 4.6, 'podium roof');
  }
  Y.claim(t);
}

/* A great white bowl, oval: a stadium, or a hall for games. */
function bowl(Y, t, o = {}) {
  const F = Y.frame(t, 'low');
  const n = 36;
  const a = Math.min(t.along, 92);
  const b = Math.min(t.across, 72);
  const H = t.high;
  const ring = (k, f, y) => {
    const e = -(k / n) * 6.28318;
    return [Math.cos(e) * a * f, y, Math.sin(e) * b * f];
  };
  const skin = o.dome ? [[0.94, -2, 0x4a4858], [1, 3.4, WHITE], [1, H * 0.6, WHITE], [0.86, H * 0.86, WHITE], [0.5, H, WHITE], [0, H + 0.6, WHITE]]
    : [[0.86, -2, 0x4a4858], [0.88, 4.5, 0xdcdad6], [1, H * 0.62, WHITE], [1.02, H, 0xe4e2de], [0.72, H + 1.4, WHITE], [0.66, H - 1, 0x8d8a94], [0.6, H * 0.5, 0x5b6170]];
  for (let q = 0; q + 1 < skin.length; q += 1) {
    const [f0, y0] = skin[q];
    const [f1, y1, c] = [skin[q + 1][0], skin[q + 1][1], skin[q][2]];
    for (let k = 0; k < n; k += 1) {
      const w = (6.28318 * a) / n;
      F.quad(q === 2 && k % 2 && !o.dome ? shade(c, 0.93) : c, ring(k, f0, y0), ring(k + 1, f0, y0), ring(k + 1, f1, y1), ring(k, f1, y1), q === 0 ? 'glass' : 'panel', [k * w, y0, (k + 1) * w, y0, (k + 1) * w, y1 + 0.001, k * w, y1 + 0.001]);
    }
  }
  for (const [f, w] of [[0.94, 0.3], [0.8, 0.58], [0.55, 0.8], [0.3, 0.92]]) {
    F.solid(-a * f, a * f, -b * w, b * w, -2, o.dome ? H * 0.8 : H, 'stadium');
  }
  Y.claim(t);
}

/*
 * A HOUSE WITH A LONG GLASS FRONT and its lamps on: the museum, the
 * restaurant over the first corner, the row of shops. White walls, glass from
 * the floor up between white piers, a fascia over it that comes out as a
 * porch, and a roof in `folds` low ones side by side. `o` { roof, folds,
 * glass how high, sign, out the terrace before it, awning }.
 */
function pavilion(Y, t, o) {
  if (o.steps) {
    /* down a hill it goes in lengths, each at its own height */
    const w = t.along / o.steps;
    for (let k = 0; k < o.steps; k += 1) {
      const u = -t.along + (2 * k + 1) * w;
      pavilion(Y, {
        ...t, x: t.x + t.hx * u, z: t.z + t.hz * u, along: w,
      }, { ...o, steps: 0 });
    }
    return;
  }
  const cut = cutBack(Y.C, t);
  if (!cut) {
    Y.lost.push(t);
    return;
  }
  const F = Y.frame(t, 'mid', cut);
  Y.claim(t);
  const { R } = Y;
  const [v0, v1] = cut;
  const L = t.along;
  const H = o.glass + 1.9;
  /* its floor is a step over the ground in front of it, and what the hill
   * does behind is dug into */
  F.y = Math.max(...[-0.9, -0.3, 0.3, 0.9].map((q) => {
    const p = F.at(q * L, 0, v0 - (o.out || 0) * 0.6);
    return Y.foot(p[0], p[2]);
  })) + 0.35;
  let f = 0;
  for (const u of [-L, -L / 2, 0, L / 2, L]) {
    for (const v of [v0 - (o.out || 0), v1]) {
      const p = F.at(u, 0, v);
      f = Math.min(f, Y.foot(p[0], p[2]) - F.y);
    }
  }
  F.box(WHITE, -L, L, v0, v1, f - 0.6, H, { k: 'panel', solid: 'pavilion' });
  const n = Math.max(3, Math.round(L / 3.2));
  const e = (2 * L) / n;
  for (let k = 0; k < n; k += 1) {
    const a = -L + k * e;
    const b = a + e;
    F.quad(0xffffff, [b - 0.25, 0.25, v0 - 0.06], [a + 0.25, 0.25, v0 - 0.06], [a + 0.25, o.glass, v0 - 0.06], [b - 0.25, o.glass, v0 - 0.06], 'office');
    F.box(WHITE, a - 0.2, a + 0.2, v0 - 0.4, v0, -0.2, o.glass + 0.2, { bare: 't' });
    if (o.awning) {
      F.quad(k % 2 ? o.awning : WHITE, [b, 2.9, v0 - 2.6], [a, 2.9, v0 - 2.6], [a, 3.7, v0 - 0.1], [b, 3.7, v0 - 0.1], 'awning');
    }
  }
  if (!o.awning) {
    /* the porch, its own under side lit by the glass */
    F.box(o.trim || NAVY, -L - 0.6, L + 0.6, v0 - 2.6, v0 + 0.1, o.glass + 0.2, o.glass + 0.75, { under: true, low: 0xffe2a8, solid: 'porch' });
  }
  /* the back and the ends, which a quad sees */
  for (let k = 0; k < Math.floor(n / 2); k += 1) {
    const u = -L + (k + 0.5) * 2 * e;
    Y.pane(F, u, Math.min(2.4, H - 1.5), v1 + 0.02, 2.2, 1.3, 'b', k % 3 === 0);
  }
  const m = o.folds || 1;
  const w = (2 * L) / m;
  for (let k = 0; k < m; k += 1) {
    F.gable(o.roof, WHITE, -L + k * w, -L + (k + 1) * w, v0, v1, H, o.rise || 2.6, { k: 'sheet', across: m > 1, lip: 0.5, solid: 'pavilion roof' });
  }
  if (o.sign) {
    F.box(NAVY, -13, 13, v0 - 2.86, v0 - 2.6, o.glass + 0.1, o.glass + 2.3, {});
    Y.board(F, 0, o.glass + 1.2, v0 - 2.9, 22, 1.7, o.sign);
  }
  const deep = o.out || 0;
  if (deep) {
    F.box(CONCRETE, -L, L, v0 - deep, v0, f - 0.6, 0.12, { solid: 'terrace', k: 'stone' });
    for (let u = -L + 2.5; u < L - 1.5; u += 5) {
      const v = v0 - deep * 0.55 - (o.awning ? 0.9 : 0.6);
      if (o.cars && Math.round((u + L) / 5) % 3 === 1) {
        o.cars(F.to(u, v, 0.12, 0.5), [RED, 0x2f66a8, GOLD, 0xe4e2de][Math.floor(R.next() * 4)]);
        continue;
      }
      const c = R.chance(0.5) ? RED : GOLD;
      F.box(STEEL, u - 0.05, u + 0.05, v - 0.05, v + 0.05, 0.1, 2.3, { bare: 't' });
      F.lathe([c], u, v, [[1.5, 2.1], [0, 2.75]], 8);
      F.lathe([WHITE], u, v, [[0.55, 0.85], [0, 0.88]], 7);
      for (const [a, b] of [[-0.9, 0.2], [0.8, -0.3]]) {
        if (R.chance(0.75)) {
          Y.person(F, u + a, 0.12, v + b, false);
        }
      }
    }
    /* and a line of bulbs along the edge of it */
    for (let u = -L; u <= L + 0.1; u += L / 3) {
      F.box(STEEL, u - 0.06, u + 0.06, v0 - deep + 0.1, v0 - deep + 0.22, 0, 3.5, { bare: 't' });
    }
    for (let u = -L + 0.8; u < L; u += 1.6) {
      F.box(0xffdf9a, u - 0.1, u + 0.1, v0 - deep + 0.06, v0 - deep + 0.26, 3.2, 3.42, { k: 'lamp' });
    }
  }
  Y.note('pavilion');
}

/* Where the camp grounds are, round the lap and off it: people have come for
 * the night. [metres of `long` round, right of the road, half along, deep] */
const CAMPS = [[930, 118, 60, 26], [1560, 96, 40, 20], [2360, -74, 44, 20], [9760, 62, 34, 15], [11240, -92, 44, 20], [11980, 86, 40, 20], [12400, -84, 44, 22], [12850, -96, 40, 22]];

function nuit(Y) {
  const { C } = Y;
  let wheel = false;
  let museum = false;
  return {
    take(t) {
      if (has(t, /tyre bridge: half a giant/)) {
        tyreBridge(Y, t);
        return true;
      }
      if (has(t, /covered walkway down from the tyre/)) {
        return true;
      }
      if (has(t, /low wide museum/)) {
        /* looked at from all round the bend and written down each time: one */
        if (!museum) {
          museum = true;
          pavilion(Y, { ...t, x: -640, z: 143, hx: -0.545, hz: -0.838, along: 82, across: 29 }, {
            roof: 0x9a4a36, folds: 7, rise: 3.4, glass: 5.2, sign: 'ring', out: 9, trim: 0x2f5fa8, cars: parkedCar,
          });
        }
        return true;
      }
      if (has(t, /white restaurant with a terrace/)) {
        pavilion(Y, { ...t, across: 7 }, {
          roof: 0x4d5262, folds: 1, rise: 2.8, glass: 3.6, out: 5.4, awning: 0x2f66a8, steps: 2,
        });
        return true;
      }
      if (has(t, /row of shops/)) {
        pavilion(Y, { ...t, across: 9 }, {
          roof: 0xb9bec6, folds: 2, rise: 2, glass: 3.4, out: 5, awning: RED, steps: 3,
        });
        return true;
      }
      if (t.kind === 'tents' && has(t, /fun fair/)) {
        fair(Y, t, { n: 14 });
        return true;
      }
      if (t.kind === 'tower' && has(t, /podium/)) {
        podium(Y, t, { roof: true });
        return true;
      }
      if (has(t, /bowl of a stadium/)) {
        bowl(Y, t);
        return true;
      }
      if (has(t, /round white sports hall/)) {
        bowl(Y, t, { dome: true });
        return true;
      }
      if (t.kind === 'pits') {
        /* the garages, and a stand along the roof of them under one of its
         * own */
        const r = pits(Y, { ...t, high: 8.4 }, { body: 0x2f66a8, roof: 0xe4e2de, lip: WHITE });
        if (r) {
          const q = 2.5;
          terrace(Y, {
            ...t, x: t.x - t.hz * t.out * q, z: t.z + t.hx * t.out * q, across: t.across - q, high: 16.5,
          }, {
            roof: 'flat', lift: 8.9, top: 12.8, rows: 10, body: 0xe4e2de, seat: [0x2f66a8, 0xf0ece4, 0x2f66a8, 0xd9372f], cover: 0xa9b0ba, edge: WHITE, full: 0.95, word: t.along > 60 ? 'ring' : null, name: 'Over the garages', top0: 8.4, noFence: true,
          });
        }
        return true;
      }
      if (t.kind === 'building' && has(t, /inside the kart|hall of the kart track/)) {
        wheel = true;
      }
      return false;
    },
    rest() {
      void wheel;
      const s = C.startS + (12440 / 13626) * C.length;
      bigWheel(Y, s % C.length, 128, 23);
      const p = pointAt(s % C.length, 105, {});
      fair(Y, {
        x: p.x, z: p.z, hx: p.hx, hz: p.hz, along: 60, across: 26, out: 1,
      }, { n: 9 });
      for (const [at, d, along, across] of CAMPS) {
        const q = pointAt(at, d, {});
        camp(Y, {
          kind: 'tents', note: '', x: q.x, z: q.z, hx: q.hx, hz: q.hz, along, across, s: at, d, out: d < 0 ? -1 : 1, fires: true,
        });
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Parco                                                               */
/* ------------------------------------------------------------------ */

/* A TOWER LIKE A SHIP'S BOW, of old concrete: a blade that leans out over
 * the grass the higher it goes, the numbers of the first three on it. */
function bow(Y, t) {
  const F = Y.frame(t, 'mid');
  const H = t.high;
  const w = 1.7;
  const A = t.across;
  const c = 0xcfc7ba;
  /* side on: from the back foot up, along the top, and down the prow */
  const S = [[A, -1], [A, H * 0.86], [A - 1.4, H], [-A - 1.6, H + 0.9], [-A - 1.1, H * 0.72], [-A * 0.1, H * 0.3], [-A * 0.12, -1]];
  /* its foot is behind the wall though its head is not */
  let back = 0;
  for (let q = 0; q < 20; q += 1) {
    const p = F.at(0, 0, -A * 0.12 + back);
    if (clear(Y.C, p[0], p[2]) > 0.7) {
      break;
    }
    back += 0.4;
  }
  const P = S.map(([v, y], i) => [v + (i > 1 && i < 5 ? back * 0.5 : back), y]);
  for (const s of [-1, 1]) {
    const fan = (a, b, d, e) => {
      const q = [a, b, d, e].map((i) => [s * w, P[i][1], P[i][0]]);
      F.quad(c, ...(s < 0 ? [q[3], q[2], q[1], q[0]] : q), 'panel', null);
    };
    fan(0, 6, 5, 1);
    fan(1, 5, 4, 2);
    fan(2, 4, 3, 3);
    /* the board in the prow's cheek */
    const y0 = H * 0.66;
    const y1 = H * 0.95;
    const v0 = P[4][0] + 1.6;
    const v1 = v0 + 4.4;
    const u = s * (w + 0.05);
    const q = [[u, y0, v0], [u, y0, v1], [u, y1, v1], [u, y1, v0]];
    F.quad(0xffffff, ...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), 'times', [0, 0, 1, 0, 1, 1, 0, 1]);
    F.bar(RED, [u, y0 - 0.2, v0 - 0.2], [u, y0 - 0.2, v1 + 0.2], 0.2);
    F.bar(RED, [u, y1 + 0.2, v0 - 0.2], [u, y1 + 0.2, v1 + 0.2], 0.2);
  }
  for (let i = 0; i < P.length; i += 1) {
    const a = P[i];
    const b = P[(i + 1) % P.length];
    F.quad(shade(c, i > 2 && i < 6 ? 1.05 : 0.9), [-w, a[1], a[0]], [w, a[1], a[0]], [w, b[1], b[0]], [-w, b[1], b[0]], 'panel');
  }
  F.solid(-w, w, P[6][0], P[0][0], -1, H * 0.7, 'bow tower');
  F.solid(-w, w, P[4][0] + 1, P[1][0], H * 0.66, H, 'bow tower');
  F.solid(-w, w, P[3][0] + 0.3, P[4][0] + 1.4, H * 0.76, H + 0.7, 'bow tower');
  F.rod('bow tower', [0, H * 0.32, P[5][0] + 1.2], [0, H * 0.74, P[4][0] + 1.5], 1.2);
  Y.claim(t);
}

function parco(Y) {
  const { C, B } = Y;
  const old = [];
  const cuts = (list, towardRoad) => {
    const out = [];
    for (const t of list) {
      const o = towardRoad ? -t.out : t.out;
      const nx = -t.hz * o;
      const nz = t.hx * o;
      for (const u of [-t.along * 0.8, t.along * 0.8]) {
        const x = t.x + t.hx * u;
        const z = t.z + t.hz * u;
        const low = Y.foot(x - nx * t.across, z - nz * t.across);
        out.push({
          x, z, nx, nz, w: Math.min(16, 2 * t.across), low: low + 0.12, up: Math.max(0.5, t.high),
        });
      }
    }
    return out;
  };
  return {
    take(t) {
      if (has(t, /old concrete banking/)) {
        old.push(t);
        return true;
      }
      if (has(t, /ship's bow/)) {
        bow(Y, t);
        return true;
      }
      if (has(t, /ramp and stair up to the back/)) {
        const cut = cutBack(C, t) || [-t.across, t.across];
        const F = Y.frame(t, 'low', cut);
        for (let k = 0; k < 6; k += 1) {
          const v = cut[0] + ((cut[1] - cut[0]) * k) / 6;
          const y = t.high * (1 - k / 6);
          F.box(0xc6beb0, -t.along, t.along, v, v + (cut[1] - cut[0]) / 6, -1, y, { k: 'panel' });
        }
        F.solid(-t.along, t.along, cut[0], (cut[0] + cut[1]) / 2, -1, t.high * 0.8, 'ramp');
        F.solid(-t.along, t.along, (cut[0] + cut[1]) / 2, cut[1], -1, t.high * 0.4, 'ramp');
        return true;
      }
      if (t.kind === 'tower' && has(t, /podium/)) {
        podium(Y, t, { glass: true, roof: true });
        return true;
      }
      if (t.kind === 'pits') {
        pits(Y, t, { body: 0xe4e4e2, roof: 0xcdd3da, lip: 0x2f7f68, setback: 4.5 });
        return true;
      }
      return false;
    },
    rest() {
      /* two lengths of it by the road, and the one over it */
      const flat = old.filter((t) => t.kind === 'building' && t.along * 2 > 10 && t.across < 13 && t.high < 7);
      const one = flat.filter((t) => t.d > 0).sort((a, b) => a.s - b.s);
      const two = flat.filter((t) => t.d < 0).sort((a, b) => a.s - b.s);
      const past = (list) => cuts(list, true);
      banking(Y, past(one));
      banking(Y, cuts(two, false));
      for (const t of [...one, ...two]) {
        Y.claim(t, 1);
      }
      const over = old.find((t) => t.kind === 'bridge');
      if (!over) {
        return;
      }
      /* across the road and away through the trees on both hands: its high
       * side is the one further round the lap */
      const p = pointAt(over.s, 0, {});
      const i = Math.floor(over.s / C.step) % C.n;
      const L = C.edge[0][i] + 1.4;
      const R = C.edge[1][i] + 1.4;
      const w = 17;
      const line = (from, to) => {
        const out = [];
        const n = Math.max(1, Math.round(Math.abs(to - from) / 11));
        for (let k = 0; k <= n; k += 1) {
          const d = from + ((to - from) * k) / n;
          /* it bends as it goes: the ends come round behind you */
          const bend = (d * d) / 420;
          const x = p.x - p.hz * d - p.hx * bend;
          const z = p.z + p.hx * d - p.hz * bend;
          const g = Math.abs(d) < 24 ? p.y : Y.foot(x, z);
          const s = d / 210;
          out.push({
            x, z, nx: p.hx + p.hz * s * -2, nz: p.hz + p.hx * s * 2, w, low: Math.max(p.y + 6.1 - Math.max(0, Math.abs(d) - 24) * 0.05, g + 1.4), up: 3.6,
          });
        }
        return out;
      };
      banking(Y, line(-L, R), { under: true });
      banking(Y, line(-L - 92, -L));
      banking(Y, line(R, R + 88));
      /* the walls the road goes through between */
      const F = new Frame(B, p.x, p.z, p.hx, p.hz, p.y);
      for (const [v, o] of [[-L, -1], [R, 1]]) {
        const q = [v, v + o * 1.2].sort((a, b) => a - b);
        F.box(shade(CONCRETE, 0.92), -w / 2, w / 2, q[0], q[1], -1.4, 5.6, { k: 'panel' });
        F.solid(-w / 2, w / 2, q[0], q[1], -1.4, 5.6, 'old banking');
        for (let u = -w / 2 + 0.4; u <= w / 2; u += 4) {
          F.box(CONCRETE, u - 0.35, u + 0.35, o > 0 ? q[0] - 0.4 : q[1], o > 0 ? q[0] : q[1] + 0.4, -1.2, 5.4, { bare: 't' });
        }
      }
      Y.board(F, -w / 2 - 0.35, 6.5, (R - L) / 2, Math.min(13.4, L + R - 2), 1, 'webfpv', 'l');
      Y.tools.gaps.push({
        x: p.x, z: p.z, w: Math.min(14, L + R - 3), h0: p.y + 0.4, h1: p.y + 4.8, along: Math.abs(p.hx) > Math.abs(p.hz) ? 'z' : 'x', name: 'Under the old banking',
      });
      for (const [a, b] of [[-L - 92, -L], [R, R + 88]]) {
        for (const c of line(a, b)) {
          B.plots.push({
            x: c.x, z: c.z, hx: p.hx, hz: p.hz, a: w / 2 + 2.5, c: 6.5,
          });
        }
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Eifel, the short one and the long                                   */
/* ------------------------------------------------------------------ */

/*
 * THE CASTLE, what is left of it, on its cone over the forest: a round keep
 * with a lookout on top, a ring of wall fallen in on one side, a gatehouse
 * and two stumps of towers. `k` its size. Where the land does not reach so
 * far its hill is built with it.
 */
function castle(Y, x, z, k, hill) {
  const { B } = Y;
  const y = hill ? hill.top : Y.foot(x, z) + 0.5;
  const F = new Frame(B, x, z, 0.94, 0.34, y);
  F.long = 40;
  F.fat = 2.4;
  const S = 0xb7ada4;
  if (hill) {
    const G = new Frame(B, x, z, 1, 0, 0);
    const wood = [0x5f8a52, 0x4f7c4e, 0x47734c, 0x3f6a4a];
    const rs = [[430, hill.foot], [300, hill.foot + (y - hill.foot) * 0.2], [170, hill.foot + (y - hill.foot) * 0.52], [84, hill.foot + (y - hill.foot) * 0.84], [34, y - 1], [0, y]];
    for (let r = 0; r + 1 < rs.length; r += 1) {
      const n = 26;
      for (let i = 0; i < n; i += 1) {
        const P = (q, e) => {
          const a = -(e / n) * 6.28318;
          const m = q === 0 || q > 3 ? 1 : 1 + 0.12 * Math.sin(e * 2.4 + q * 1.7);
          return [Math.cos(a) * rs[q][0] * m, rs[q][1] + (q > 0 && q < 4 ? 6 * Math.sin(e * 3.1 + q) : 0), Math.sin(a) * rs[q][0] * m];
        };
        G.quad(wood[(i * 3 + r) % 4], P(r, i), P(r, i + 1), P(r + 1, i + 1), P(r + 1, i));
      }
    }
  }
  /* the keep */
  F.lathe([S, shade(S, 1.05), shade(S, 0.94)], 0, 0, [[6.4 * k, -4], [5.8 * k, 10 * k], [5.5 * k, 24 * k]], 18, 'stone');
  F.lathe([shade(S, 0.8), S, shade(S, 1.1)], 0, 0, [[5.5 * k, 24 * k], [6.4 * k, 25.4 * k], [6.4 * k, 27.4 * k], [0, 27.4 * k]], 18, 'stone');
  for (let i = 0; i < 9; i += 1) {
    const G = F.to(0, 0, 27.4 * k, (i / 9) * 6.283);
    G.box(S, 5.2 * k, 6.4 * k, -1.1 * k, 1.1 * k, 0, 1.5 * k, { k: 'stone' });
  }
  for (const [h, a] of [[6, 0.3], [12, 2.1], [17, 3.9], [20, 5.4], [14, 5.0]]) {
    const G = F.to(0, 0, h * k, a);
    G.box(0x2a2833, 5.2 * k, 5.95 * k, -0.4 * k, 0.4 * k, 0, 1.9 * k, {});
  }
  F.solid(-3.8 * k, 3.8 * k, -3.8 * k, 3.8 * k, -4, 27 * k, 'castle keep');
  F.solid(-5.4 * k, 5.4 * k, -1.8 * k, 1.8 * k, -4, 27 * k, 'castle keep');
  F.solid(-1.8 * k, 1.8 * k, -5.4 * k, 5.4 * k, -4, 27 * k, 'castle keep');
  /* its wall, lower where it has come down */
  const n = 13;
  const r = 27 * k;
  const high = [8, 9, 8.6, 7, 4.4, 2.6, 3.4, 6, 8.4, 9.2, 8.8, 6.2, 7.4];
  for (let i = 0; i < n; i += 1) {
    if (i === 9) {
      continue;
    }
    const a = (i / n) * 6.28318;
    const b = ((i + 1) / n) * 6.28318;
    const m = (a + b) / 2;
    const G = F.to(Math.cos(m) * r * 0.97, Math.sin(m) * r * 0.97, 0, m + Math.PI / 2);
    const l = r * Math.sin(3.14159 / n) + 0.3;
    G.box(i % 2 ? S : shade(S, 0.95), -l, l, -0.9 * k, 0.9 * k, -9, high[i] * k * 0.8, { k: 'stone', solid: 'castle wall' });
    G.box(shade(S, 1.06), -l * 0.4, l * 0.5, -0.9 * k, 0.9 * k, high[i] * k * 0.8, (high[i] + 1.3) * k * 0.8, { k: 'stone' });
  }
  for (const [a, h, q] of [[0.1, 11, 3.6], [2.55, 13, 4], [4.35, 6, 3.6]]) {
    F.lathe([S, shade(S, 1.08)], Math.cos(a) * r, Math.sin(a) * r, [[q * k, -9], [q * k * 0.94, h * k * 0.8], [0, h * k * 0.8]], 12, 'stone');
    F.solid(Math.cos(a) * r - q * 0.8 * k, Math.cos(a) * r + q * 0.8 * k, Math.sin(a) * r - q * 0.8 * k, Math.sin(a) * r + q * 0.8 * k, -9, h * k * 0.8, 'castle tower');
  }
  F.bar(STEEL, [0, 27.4 * k, 0], [0, 33 * k, 0], 0.2 * k);
  F.quad(RED, [0.1, 31 * k, 0], [3.4 * k, 31 * k, 0.4], [3.4 * k, 32.8 * k, 0.4], [0.1, 32.8 * k, 0]);
  F.quad(RED, [3.4 * k, 31 * k, 0.4], [0.1, 31 * k, 0], [0.1, 32.8 * k, 0], [3.4 * k, 32.8 * k, 0.4]);
  B.plots.push({ x, z, hx: 1, hz: 0, a: r + 4, c: r + 4 });
}

/* A COASTER'S TRACK through `pts` [u, y, v]: two white rails and a spine
 * under them, on blue grey legs where `leg` says. */
function track(F, pts, o = {}) {
  const c = o.c ?? WHITE;
  const L = [];
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d) || 1;
    d.forEach((v, k) => {
      d[k] = v / l;
    });
    /* which way is across the track: given by whoever drew it, or level */
    let s = o.side ? o.side(i, d) : [-d[2], 0, d[0]];
    const m = Math.hypot(...s) || 1;
    s = s.map((v) => v / m);
    const up = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    const p = pts[i];
    const at = (q, h) => [p[0] + s[0] * q + up[0] * h, p[1] + s[1] * q + up[1] * h, p[2] + s[2] * q + up[2] * h];
    L.push([at(-0.75, 0), at(0.75, 0), at(0, -0.75)]);
  }
  for (let i = 0; i + 1 < L.length; i += 1) {
    F.bar(c, L[i][0], L[i + 1][0], 0.24);
    F.bar(c, L[i][1], L[i + 1][1], 0.24);
    F.bar(shade(c, 0.86), L[i][2], L[i + 1][2], 0.5);
    F.dress(() => {
      F.bar(shade(c, 0.9), L[i][0], L[i][2], 0.12);
      F.bar(shade(c, 0.9), L[i][1], L[i][2], 0.12);
    });
    F.rod('coaster', pts[i], pts[i + 1], 0.8);
  }
}

function coaster(Y, t) {
  const F = Y.frame(t, 'high');
  const pts = [];
  const legs = [];
  /* up out of the hall, over the top, round a loop on its side and back */
  const H = t.high;
  const key = [[-42, 1.4, -17], [-30, 3, -17], [-20, 10, -15], [-12, 21, -12], [-4, H - 1.5, -7], [5, H, -1], [13, H - 5, 4], [16.5, H - 13, 6], [14, H - 21, 5], [6, H - 25, 1], [-4, H - 22, -3], [-10, H - 13, -4], [-9, H - 5, 0], [-1, H - 1, 6], [9, H - 4, 11], [17, 17, 13], [21, 8, 9], [20, 3, 0], [12, 1.6, -10], [0, 1.4, -15], [-16, 1.4, -18.5], [-42, 1.4, -18.8]];
  for (let i = 0; i + 1 < key.length; i += 1) {
    const [a, b, c, d] = [key[Math.max(0, i - 1)], key[i], key[i + 1], key[Math.min(key.length - 1, i + 2)]];
    const n = 4;
    for (let q = 0; q < n; q += 1) {
      const s = q / n;
      pts.push([0, 1, 2].map((k) => b[k] + 0.5 * s * (c[k] - a[k] + s * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + s * (3 * (b[k] - c[k]) + d[k] - a[k])))));
    }
    if (b[1] > 6) {
      legs.push(b);
    }
  }
  pts.push(key[key.length - 1]);
  track(F, pts);
  const B = 0x8fa6bf;
  for (const [u, y, v] of legs) {
    for (const [p, q] of [[-3.4, -2.4], [3.4, 2.4]]) {
      F.bar(B, [u, y - 0.8, v], [u + p, F.lo - 0.8, v + q], 0.42);
      F.rod('coaster leg', [u, y - 1.2, v], [u + p, 0, v + q], 0.24);
    }
    if (y > 15) {
      F.bar(B, [u - 1.7, y * 0.5, v - 1.2], [u + 1.7, y * 0.5, v + 1.2], 0.26);
    }
  }
  /* the train, half way up */
  for (let k = 0; k < 4; k += 1) {
    const p = pts[13 + k];
    const G = F.to(p[0], p[2], p[1] + 0.6);
    G.box(k ? 0xd9372f : GOLD, -1, 1, -0.7, 0.7, -0.4, 0.7, { solid: 'coaster train' });
  }
  Y.claim(t);
}

/* A STAND BENT ROUND IN A CRESCENT under one white tent, a fan of masts
 * holding it up from behind. */
function crescent(Y, t) {
  const F = Y.frame(t, 'high');
  const n = 9;
  const span = 2.5;
  const r0 = 19;
  const r1 = 39;
  const top = 13;
  const H = t.high;
  /* its middle is on the first corner's side of it */
  const M = F.to(0, -t.across + 2, 0);
  const at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r - 6];
  const rows = 13;
  const hue = [0xf0ece4, 0xd6342c, 0xf0ece4, 0x2d5fa8];
  for (let k = 0; k < n; k += 1) {
    const a = -span / 2 + (span * k) / n;
    const b = a + span / n;
    const g = 0.018;
    for (let r = 0; r < rows; r += 1) {
      const q0 = r0 + ((r1 - r0) * r) / rows;
      const q1 = r0 + ((r1 - r0) * (r + 1)) / rows;
      const h = 1.6 + ((top - 1.6) * r) / rows;
      const h1 = 1.6 + ((top - 1.6) * (r + 1)) / rows;
      M.quad(0xd2ccc6, at(a, q1, h), at(b, q1, h), at(b, q0, h), at(a, q0, h));
      M.quad(0xb4aeaa, at(b, q1, h), at(a, q1, h), at(a, q1, h1), at(b, q1, h1));
      const s = q0 + 0.55;
      const w = s * (span / n) * 0.9;
      M.quad(hue[k % 4], at(b - g, s, h), at(a + g, s, h), at(a + g, s + 0.1, h + 0.5), at(b - g, s + 0.1, h + 0.5), 'seats', [0, 0, w, 0, w, 2.6, 0, 2.6]);
      const p = M.at(...at(a + g, s - 0.1, h));
      const e = M.at(...at(b - g, s - 0.1, h));
      const m = (a + b) / 2;
      const f0 = M.at(...at(m, r0, 0));
      const f1 = M.at(...at(m, r1, 0));
      const l = Math.hypot(f0[0] - f1[0], f0[2] - f1[2]);
      Y.B.fans.push({
        x0: p[0], z0: p[2], x1: e[0], z1: e[2], y: p[1], nx: (f0[0] - f1[0]) / l, nz: (f0[2] - f1[2]) / l,
      });
    }
    for (const [r, h, c] of [[r0, 1.6, WHITE], [r1, top + 1.2, 0xe4e0da]]) {
      M.quad(c, at(a, r, F.lo - 1), at(b, r, F.lo - 1), at(b, r, h), at(a, r, h), 'panel');
      M.quad(c, at(b, r, F.lo - 1), at(a, r, F.lo - 1), at(a, r, h), at(b, r, h), 'panel');
    }
    for (let q = 0; q < 4; q += 1) {
      const r = r0 + ((r1 - r0) * (q + 0.5)) / 4;
      M.rod('stand step', at(a, r, 0.4 + ((top - 1) * q) / 4), at(b, r, 0.4 + ((top - 1) * q) / 4), 2.4);
    }
    /* the cloth: up at each mast, down between, high at the front */
    const mid = (a + b) / 2;
    const P = at(mid, 28, H - 1);
    const C4 = [at(a, r1 + 2.5, H - 9), at(b, r1 + 2.5, H - 9), at(b, r0 - 3, H - 6.6), at(a, r0 - 3, H - 6.6)];
    C4.forEach((p, i) => {
      const q = C4[(i + 1) % 4];
      M.quad(i % 2 ? 0xe9e6e0 : WHITE, p, q, P, P);
      const d = (e) => [e[0], e[1] - 0.1, e[2]];
      M.quad(0xb5b2b4, d(q), d(p), d(P), d(P));
      M.bar(WHITE, p, q, 0.2);
    });
    M.bar(STEEL, at(mid, r1 + 5, -1), at(mid, 29, H + 5), 0.6);
    M.bar(STEEL, at(mid, 29, H + 5), at(mid, 28, H - 1), 0.12);
    M.rod('stand mast', at(mid, r1 + 5, 0), at(mid, 29, H + 4.6), 0.35);
    M.rod('stand roof', at(a, 30, H - 5), at(b, 30, H - 5), 1.6);
    M.rod('stand roof', at(a, 21, H - 5.6), at(b, 21, H - 5.6), 1.2);
    M.rod('stand roof', at(a, 38, H - 7), at(b, 38, H - 7), 1.2);
  }
  Y.claim(t, 3);
}

/* A picture for a block of a terrace: what colour the step is at u and v,
 * nought to one across and up. Flags of ours. */
const FLAGS = [
  (u, v) => (Math.hypot(u - 0.5, (v - 0.5) * 0.7) < 0.24 ? RED : 0xf3efe6),
  (u) => (u < 0.34 ? 0x24407e : (u < 0.67 ? 0xf3efe6 : GOLD)),
  (u, v) => (Math.abs(u - 0.36) < 0.09 || Math.abs(v - 0.5) < 0.16 ? 0xf3efe6 : 0x1f8f86),
  (u, v) => (v < 0.34 ? 0x33313d : (v < 0.67 ? RED : GOLD)),
  (u, v) => (Math.abs(v - u) < 0.16 ? GOLD : 0x2f7f68),
  (u, v) => (v < 0.5 ? RED : 0xf3efe6),
  (u, v) => (u < 0.4 * (1 - Math.abs(v - 0.5) * 2) ? 0xf3efe6 : (v < 0.5 ? 0x24407e : 0xf08a3c)),
];
/* and words, one to a block, in white on a colour */
const WORDS = ['RYUSEI', 'WEBFPV', 'TENGU', 'SHIDEN', 'RAIKO', 'OKAMI'];

export function painted(Y, t) {
  const seedling = Math.floor(t.s / 40);
  const n = Math.max(1, Math.round((2 * t.along) / 22));
  const words = WORDS.map((text) => {
    const cells = new Set();
    spell(text, 60, 12, 0.78, (x0, y0, x1, y1) => {
      const l = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
      for (let k = 0; k <= l; k += 1) {
        const x = x0 + ((x1 - x0) * k) / l;
        const y = y0 + ((y1 - y0) * k) / l;
        for (const o of [0, 1]) {
          cells.add(`${Math.round(x) + o},${Math.round(y)}`);
        }
      }
    });
    return (u, v) => (cells.has(`${Math.floor(u * 60)},${Math.floor(v * 15) - 1}`) ? 0xf6f2ea : 0x24407e);
  });
  terrace(Y, t, {
    bare: true,
    paint(u, v) {
      const k = Math.min(n - 1, Math.floor(u * n));
      const j = k + seedling;
      const f = j % 3 === 1 && (2 * t.along) / n > 16 ? words[(j * 5) % words.length] : FLAGS[(j * 3) % FLAGS.length];
      const w = (u * n) % 1;
      return w < 0.03 || w > 0.97 ? 0x8d8892 : f((w - 0.03) / 0.94, v);
    },
    body: 0xc9c3be,
    full: 0.24,
  });
}

function eifel(Y) {
  const { C } = Y;
  return {
    take(t) {
      if (t.kind === 'tower' && has(t, /roller coaster/)) {
        coaster(Y, t);
        return true;
      }
      if (t.kind === 'sign' && has(t, /coaster rails|rails of a roller coaster/)) {
        const cut = cutBack(C, t, 0.9);
        if (cut) {
          const F = Y.frame(t, 'high', cut);
          const v = (cut[0] + cut[1]) / 2;
          const pts = [];
          for (let u = -t.along; u <= t.along + 0.1; u += Math.max(4, (2 * t.along) / Math.round(t.along / 4.5))) {
            pts.push([u, 1.7 + 0.5 * Math.sin(u * 0.05), v]);
            F.bar(0x8fa6bf, [u, -0.8, v], [u, 1, v], 0.3);
          }
          track(F, pts, { c: 0xdcdfe4 });
          Y.claim(t, 1);
        }
        return true;
      }
      if (t.kind === 'roofed' && has(t, /round stand, a crescent/)) {
        crescent(Y, t);
        return true;
      }
      if (t.kind === 'stand' && has(t, /painted/)) {
        painted(Y, t);
        return true;
      }
      return false;
    },
    rest() {
      const c = C.marks.castle || (Y.set.castle ? [Y.set.castle.x, Y.set.castle.z] : null);
      if (!c) {
        return;
      }
      const g = Y.G.grid;
      const inside = c[0] > g.x0 + 60 && c[0] < g.x0 + g.step * (g.nx - 1) - 60 && c[1] > g.z0 + 60 && c[1] < g.z0 + g.step * (g.nz - 1) - 60;
      castle(Y, c[0], c[1], 1.35, inside ? null : { foot: -22, top: 74 });
    },
  };
}

/* ------------------------------------------------------------------ */

const OF = {
  gtreiho: reiho, gtmount: mount, gtnuit: nuit, gtparco: parco, gteifelgp: eifel, gteifel: eifel,
};

export function sightsOf(Y) {
  const make = OF[Y.set.id];
  return make ? make(Y) : { take: () => false, rest() {} };
}
void fence;
void footbridge;
void mast;
void walkway;
void DARK;
