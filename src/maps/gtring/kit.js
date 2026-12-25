/*
 * kit.js: what a circuit's buildings are put together from, turned to any
 * heading. A pit building, a grandstand and a marshal's hut stand square to
 * the road they are beside, and a road that is there runs every way.
 *
 * A FRAME is a place, a heading and a height. In it `u` runs along the
 * heading, `v` to the right of it and `y` up, and everything is said in
 * those, so a stand is written once and stands anywhere. What is drawn goes
 * on `B.fab` as quads, each with a colour and which of the drawn surfaces it
 * is made of (./fabric.js makes the meshes, a square of the map to each);
 * what is solid goes to the builder as boxes where the frame lies along the
 * axes and as rows of capsules where it does not, which is what the plant
 * takes. Pure data: ./layout.js is built and checked in Node.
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

/* The surfaces, by the layer they are drawn on in ./fabric.js, and how many
 * metres one of each is across. The last ones are pictures: nought to one. */
export const SURFACE = {
  plain: 0, sheet: 1, tile: 2, panel: 3, stone: 4, glass: 5, office: 6, seats: 7, boards: 8, shutter: 9, awning: 10, water: 11, mesh: 12, show: 13, times: 14, crowd: 15, lamp: 16,
};
export const SPAN = [6, 2.4, 2.6, 5, 3.2, 7.2, 6.8, 2.6, 2.4, 2.2, 1.6, 9, 1.6, 0, 0, 10, 0];

const turnedOff = 0.25;

/* CAPITALS in strokes, for what is spelt in stones, in steel or in lamps:
 * lines from place to place in a box one wide and one high. */
const STROKES = {
  A: [[0, 0, 0.5, 1, 1, 0], [0.2, 0.36, 0.8, 0.36]],
  B: [[0, 0, 0, 1, 0.72, 1, 0.92, 0.86, 0.92, 0.66, 0.72, 0.53, 0, 0.53], [0.72, 0.53, 1, 0.38, 1, 0.15, 0.78, 0, 0, 0]],
  C: [[1, 0.8, 0.76, 1, 0.24, 1, 0, 0.78, 0, 0.22, 0.24, 0, 0.76, 0, 1, 0.2]],
  D: [[0, 0, 0, 1, 0.66, 1, 1, 0.74, 1, 0.26, 0.66, 0, 0, 0]],
  E: [[1, 1, 0, 1, 0, 0, 1, 0], [0, 0.52, 0.8, 0.52]],
  F: [[1, 1, 0, 1, 0, 0], [0, 0.52, 0.8, 0.52]],
  G: [[1, 0.8, 0.76, 1, 0.24, 1, 0, 0.78, 0, 0.22, 0.24, 0, 0.76, 0, 1, 0.2, 1, 0.46, 0.56, 0.46]],
  H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.52, 1, 0.52]],
  I: [[0.5, 0, 0.5, 1]],
  J: [[0.9, 1, 0.9, 0.24, 0.66, 0, 0.26, 0, 0, 0.24]],
  K: [[0, 0, 0, 1], [1, 1, 0, 0.42], [0.36, 0.62, 1, 0]],
  L: [[0, 1, 0, 0, 1, 0]],
  M: [[0, 0, 0, 1, 0.5, 0.36, 1, 1, 1, 0]],
  N: [[0, 0, 0, 1, 1, 0, 1, 1]],
  O: [[0.26, 0, 0, 0.24, 0, 0.76, 0.26, 1, 0.74, 1, 1, 0.76, 1, 0.24, 0.74, 0, 0.26, 0]],
  P: [[0, 0, 0, 1, 0.76, 1, 1, 0.84, 1, 0.58, 0.76, 0.42, 0, 0.42]],
  Q: [[0.26, 0, 0, 0.24, 0, 0.76, 0.26, 1, 0.74, 1, 1, 0.76, 1, 0.24, 0.74, 0, 0.26, 0], [0.62, 0.3, 1, -0.06]],
  R: [[0, 0, 0, 1, 0.76, 1, 1, 0.84, 1, 0.6, 0.76, 0.46, 0, 0.46], [0.5, 0.46, 1, 0]],
  S: [[1, 0.82, 0.76, 1, 0.24, 1, 0, 0.82, 0, 0.64, 0.22, 0.52, 0.78, 0.48, 1, 0.36, 1, 0.18, 0.76, 0, 0.24, 0, 0, 0.18]],
  T: [[0, 1, 1, 1], [0.5, 1, 0.5, 0]],
  U: [[0, 1, 0, 0.24, 0.26, 0, 0.74, 0, 1, 0.24, 1, 1]],
  V: [[0, 1, 0.5, 0, 1, 1]],
  W: [[0, 1, 0.22, 0, 0.5, 0.66, 0.78, 0, 1, 1]],
  X: [[0, 0, 1, 1], [0, 1, 1, 0]],
  Y: [[0, 1, 0.5, 0.5, 1, 1], [0.5, 0.5, 0.5, 0]],
  Z: [[0, 1, 1, 1, 0, 0, 1, 0]],
};

/* A word in them: calls `bar(x0, y0, x1, y1)` for every stroke, x from nought
 * to `wide` and y from nought to `high`, each letter `own` of its space. */
export function spell(text, wide, high, own, bar) {
  const w = wide / text.length;
  [...text].forEach((ch, i) => {
    const x = (i + (1 - own) / 2) * w;
    for (const line of STROKES[ch] || []) {
      for (let k = 0; k + 3 < line.length; k += 2) {
        bar(x + line[k] * w * own, line[k + 1] * high, x + line[k + 2] * w * own, line[k + 3] * high);
      }
    }
  });
}

export class Frame {
  constructor(B, x, z, hx, hz, y = 0) {
    this.B = B;
    this.x = x;
    this.z = z;
    const l = Math.hypot(hx, hz) || 1;
    this.hx = hx / l;
    this.hz = hz / l;
    this.y = y;
    this.fine = false;
    /* how long a length of round solid may be and how fat: a box round each
     * is what is asked about by a camera behind a car, so by the road they
     * are short, and a long way off it nobody needs to know to a hand */
    this.long = 13;
    this.fat = 1.3;
  }

  /* Another at a place in this one, turned by `turn` radians to the right. */
  to(u, v, y = 0, turn = 0) {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const F = new Frame(this.B, this.x + this.hx * u - this.hz * v, this.z + this.hz * u + this.hx * v, this.hx * c - this.hz * s, this.hz * c + this.hx * s, this.y + y);
    F.fine = this.fine;
    F.long = this.long;
    F.fat = this.fat;
    return F;
  }

  at(u, y, v) {
    return [this.x + this.hx * u - this.hz * v, this.y + y, this.z + this.hz * u + this.hx * v];
  }

  /* What `fn` draws is set dressing: near the camera only, never on Low. */
  dress(fn) {
    const was = this.fine;
    this.fine = true;
    fn(this);
    this.fine = was;
  }

  /* Four corners [u, y, v], anticlockwise to whoever looks at its front.
   * `uv` is where each is on its surface, metres; left out, it is laid on
   * by the quad's own two edges. */
  quad(c, a, b, d, e, k = 'plain', uv = null) {
    const P = [a, b, d, e].map((p) => this.at(p[0], p[1], p[2]));
    let t = uv;
    if (!t) {
      const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const h = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
      t = [0, 0, w, 0, w, h, 0, h];
    }
    this.B.fab.push({ p: P, c, k: SURFACE[k], uv: t, fine: this.fine });
  }

  /* An oblong. `o`: k its surface, top and topK the lid's own, ends the two
   * short sides' colour, under whether its underside is seen, bare leaves
   * out faces by letter (f front, b back, l r the ends, t top). */
  box(c, u0, u1, v0, v1, y0, y1, o = {}) {
    const k = o.k || 'plain';
    const bare = o.bare || '';
    const w = u1 - u0;
    const d = v1 - v0;
    const s = o.shift || 0;
    const t = (w1) => [s, y0, s + w1, y0, s + w1, y1, s, y1];
    if (!bare.includes('f')) {
      this.quad(c, [u1, y0, v0], [u0, y0, v0], [u0, y1, v0], [u1, y1, v0], k, t(w));
    }
    if (!bare.includes('b')) {
      this.quad(o.back || c, [u0, y0, v1], [u1, y0, v1], [u1, y1, v1], [u0, y1, v1], o.backK || k, t(w));
    }
    if (!bare.includes('l')) {
      this.quad(o.ends || c, [u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0], o.endK || k, t(d));
    }
    if (!bare.includes('r')) {
      this.quad(o.ends || c, [u1, y0, v1], [u1, y0, v0], [u1, y1, v0], [u1, y1, v1], o.endK || k, t(d));
    }
    if (!bare.includes('t')) {
      this.quad(o.top || c, [u0, y1, v1], [u1, y1, v1], [u1, y1, v0], [u0, y1, v0], o.topK || (k === 'glass' || k === 'office' || k === 'shutter' ? 'plain' : k), [u0, v1, u1, v1, u1, v0, u0, v0]);
    }
    if (o.under) {
      this.quad(o.low || c, [u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1], 'plain');
    }
    if (o.solid) {
      this.solid(u0, u1, v0, v1, y0, y1, typeof o.solid === 'string' ? o.solid : 'building');
    }
  }

  /* A bar from one place to another, `w` thick: four sides of it. */
  bar(c, a, b, w, k = 'plain') {
    const A = this.at(...a);
    const Z = this.at(...b);
    const d = [Z[0] - A[0], Z[1] - A[1], Z[2] - A[2]];
    const l = Math.hypot(...d) || 1;
    const up = Math.abs(d[1]) > 0.9 * l ? [this.hx, 0, this.hz] : [0, 1, 0];
    const s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    const sl = Math.hypot(...s) || 1;
    const S = s.map((q) => (q * w) / 2 / sl);
    const n = [S[1] * d[2] - S[2] * d[1], S[2] * d[0] - S[0] * d[2], S[0] * d[1] - S[1] * d[0]].map((q) => q / l);
    const at = (p, i, j) => [p[0] + S[0] * i + n[0] * j, p[1] + S[1] * i + n[1] * j, p[2] + S[2] * i + n[2] * j];
    const ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let q = 0; q < 4; q += 1) {
      const [i, j] = ring[q];
      const [i2, j2] = ring[(q + 1) % 4];
      this.B.fab.push({
        p: [at(A, i, j), at(A, i2, j2), at(Z, i2, j2), at(Z, i, j)], c, k: SURFACE[k], uv: [0, 0, w, 0, w, l, 0, l], fine: this.fine,
      });
    }
  }

  /* A thing turned on a lathe: rings of [radius, y] up its middle at u, v,
   * `n` sides, each length of it a colour of its own if `c` is a list. */
  lathe(c, u, v, rings, n = 12, k = 'plain', o = {}) {
    const from = o.from || 0;
    const turn = o.turn || Math.PI * 2;
    for (let r = 0; r + 1 < rings.length; r += 1) {
      const [r0, y0] = rings[r];
      const [r1, y1] = rings[r + 1];
      const hue = Array.isArray(c) ? c[r % c.length] : c;
      for (let i = 0; i < n; i += 1) {
        const a = from - (i / n) * turn;
        const b = from - ((i + 1) / n) * turn;
        const w0 = Math.max(r0, r1) * (turn / n);
        this.quad(hue, [u + r0 * Math.cos(a), y0, v + r0 * Math.sin(a)], [u + r0 * Math.cos(b), y0, v + r0 * Math.sin(b)], [u + r1 * Math.cos(b), y1, v + r1 * Math.sin(b)], [u + r1 * Math.cos(a), y1, v + r1 * Math.sin(a)], k, [i * w0, y0, (i + 1) * w0, y0, (i + 1) * w0, y1, i * w0, y1]);
      }
    }
  }

  /* A roof with a ridge along u (`across` for one along v), its eaves out by
   * `lip`, and the two gable ends under it in the wall's colour. */
  gable(roof, wall, u0, u1, v0, v1, y, rise, o = {}) {
    const lip = o.lip ?? 0.4;
    const k = o.k || 'tile';
    if (o.across) {
      const F = this.to((u0 + u1) / 2, (v0 + v1) / 2, 0, Math.PI / 2);
      const a = (v1 - v0) / 2;
      const b = (u1 - u0) / 2;
      F.gable(roof, wall, -a, a, -b, b, y, rise, { ...o, across: false });
      return;
    }
    const m = (v0 + v1) / 2;
    const half = (v1 - v0) / 2;
    const drop = (rise * lip) / half;
    const run = Math.hypot(half + lip, rise + drop);
    const len = u1 - u0 + 2 * lip;
    this.quad(roof, [u1 + lip, y - drop, v0 - lip], [u0 - lip, y - drop, v0 - lip], [u0 - lip, y + rise, m], [u1 + lip, y + rise, m], k, [0, 0, len, 0, len, run, 0, run]);
    this.quad(roof, [u0 - lip, y - drop, v1 + lip], [u1 + lip, y - drop, v1 + lip], [u1 + lip, y + rise, m], [u0 - lip, y + rise, m], k, [0, 0, len, 0, len, run, 0, run]);
    /* the gables, and the roof's underside where it hangs over them */
    this.quad(wall, [u0, y, v0], [u0, y, v1], [u0, y + rise, m], [u0, y + rise, m], o.wallK || 'plain', [0, y, 2 * half, y, half, y + rise, half, y + rise]);
    this.quad(wall, [u1, y, v1], [u1, y, v0], [u1, y + rise, m], [u1, y + rise, m], o.wallK || 'plain', [0, y, 2 * half, y, half, y + rise, half, y + rise]);
    if (o.solid) {
      this.roofed(u0, u1, v0, v1, y, rise, o.solid);
    }
  }

  /* A roof that falls to all four sides. */
  hip(roof, u0, u1, v0, v1, y, rise, o = {}) {
    const lip = o.lip ?? 0.5;
    const k = o.k || 'tile';
    const a0 = u0 - lip;
    const a1 = u1 + lip;
    const b0 = v0 - lip;
    const b1 = v1 + lip;
    const h = Math.min(a1 - a0, b1 - b0) / 2;
    const L = a1 - a0 >= b1 - b0;
    const r0 = L ? [a0 + h, (b0 + b1) / 2] : [(a0 + a1) / 2, b0 + h];
    const r1 = L ? [a1 - h, (b0 + b1) / 2] : [(a0 + a1) / 2, b1 - h];
    const e = y - 0.12;
    const t = y + rise;
    const run = Math.hypot(h, rise);
    const face = (p, q, s, w, n) => this.quad(roof, p, q, s, w, k, [0, 0, n, 0, n * 0.7, run, n * 0.3, run]);
    face([a1, e, b0], [a0, e, b0], [r0[0], t, r0[1]], [L ? r1[0] : r0[0], t, L ? r1[1] : r0[1]], a1 - a0);
    face([a0, e, b1], [a1, e, b1], [r1[0], t, r1[1]], [L ? r0[0] : r1[0], t, L ? r0[1] : r1[1]], a1 - a0);
    face([a0, e, b0], [a0, e, b1], [L ? r0[0] : r1[0], t, L ? r0[1] : r1[1]], [r0[0], t, r0[1]], b1 - b0);
    face([a1, e, b1], [a1, e, b0], [L ? r1[0] : r0[0], t, L ? r1[1] : r0[1]], [r1[0], t, r1[1]], b1 - b0);
    if (o.solid) {
      this.roofed(u0, u1, v0, v1, y, rise, o.solid);
    }
  }

  /* The solid under a pitched roof: a ridge and a course half way down. */
  roofed(u0, u1, v0, v1, y, rise, name) {
    const L = u1 - u0 >= v1 - v0;
    const w = L ? v1 - v0 : u1 - u0;
    const r = Math.max(0.35, Math.min(rise * 0.42, w * 0.2));
    const m = L ? (v0 + v1) / 2 : (u0 + u1) / 2;
    for (const [o, h] of [[0, rise - r], [-w * 0.27, rise * 0.45 - r], [w * 0.27, rise * 0.45 - r]]) {
      if (L) {
        this.rod(name, [u0 + r, y + h, m + o], [u1 - r, y + h, m + o], r);
      } else {
        this.rod(name, [m + o, y + h, v0 + r], [m + o, y + h, v1 - r], r);
      }
    }
  }

  /* A round solid from one place to another, in lengths short enough for a
   * box round each to be near it. */
  rod(name, a, b, r) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(l / this.long));
    for (let i = 0; i < n; i += 1) {
      const p = (t) => this.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
      this.B.cap('dhConcrete', p(i / n), p((i + 1) / n), r, { draw: false, name, kind: 'wall' });
    }
  }

  /*
   * A SOLID OBLONG. Along the axes it is one box. Turned, it is its skin in
   * capsules: courses up its long sides and across its ends, and a row over
   * the top, none further in than a quad could tell; a thin one is one sheet
   * of them, and a post is one stood on end.
   */
  solid(u0, u1, v0, v1, y0, y1, name = 'building') {
    const W = u1 - u0;
    const D = v1 - v0;
    const H = y1 - y0;
    const off = Math.min(Math.abs(this.hx), Math.abs(this.hz)) * Math.max(W, D);
    if (off < turnedOff) {
      const p = this.at(u0, y0, v0);
      const q = this.at(u1, y1, v1);
      this.B.hidden(Math.min(p[0], q[0]), p[1], Math.min(p[2], q[2]), Math.max(p[0], q[0]), q[1], Math.max(p[2], q[2]), 'wall', name);
      return;
    }
    const um = (u0 + u1) / 2;
    const vm = (v0 + v1) / 2;
    if (H > 3 * Math.max(W, D) && Math.max(W, D) < 2.4) {
      const r = Math.max(W, D) / 2;
      this.B.cap('dhConcrete', this.at(um, y0 + r, vm), this.at(um, y1 - r, vm), r, { draw: false, name, kind: 'wall' });
      return;
    }
    const L = W >= D;
    const long = L ? W : D;
    const wide = L ? D : W;
    /* a run along the long side at `o` across it, `h` up */
    const run = (o, h, r) => {
      const a = L ? u0 + r : v0 + r;
      const b = Math.max(a + 0.01, L ? u1 - r : v1 - r);
      const c = (L ? vm : um) + o;
      this.rod(name, L ? [a, h, c] : [c, h, a], L ? [b, h, c] : [c, h, b], r);
    };
    const over = (o, h, r) => {
      const c = (L ? um : vm) + o;
      const e = wide / 2 - r;
      this.rod(name, L ? [c, h, vm - e] : [um - e, h, c], L ? [c, h, vm + e] : [um + e, h, c], r);
    };
    const rows = (from, to, r, fn) => {
      /* a hair closer than side by side: nothing gets between two */
      const n = Math.max(1, Math.ceil((to - from - 2 * r) / (r * 1.9)) + 1);
      for (let i = 0; i < n; i += 1) {
        fn(n === 1 ? (from + to) / 2 : from + r + ((to - from - 2 * r) * i) / (n - 1));
      }
    };
    if (wide < 1.4) {
      /* a high wall is a course of thicker ones: a hand of it stands out */
      const r = Math.min(Math.max(H > 5 ? 0.8 : 0.24, wide / 2), H / 2);
      rows(y0, y1, r, (h) => run(0, h, r));
      return;
    }
    if (H < 1.4) {
      const r = Math.max(wide > 5 ? Math.max(0.6, this.fat * 0.6) : 0.2, H / 2);
      rows(-wide / 2, wide / 2, r, (o) => run(o, y1 - r, r));
      return;
    }
    const r = Math.max(0.5, Math.min(this.fat, wide / 4, H / 3));
    for (const s of [-1, 1]) {
      rows(y0, y1, r, (h) => run(s * (wide / 2 - r), h, r));
      rows(y0, y1, r, (h) => over(s * (long / 2 - r), h, r));
    }
    rows(-wide / 2, wide / 2, r, (o) => {
      if (Math.abs(o) < wide / 2 - r * 1.5) {
        run(o, y1 - r, r);
      }
    });
  }

  /* A lattice beam: two or four chords and the bars between them, from u0 to
   * u1 (or, `up`, standing on end from y0 to y1). */
  truss(c, a, b, size, o = {}) {
    const w = o.w || 0.09;
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (o.step || size * 1.15)));
    const h = size / 2;
    const upright = Math.abs(b[1] - a[1]) > Math.hypot(b[0] - a[0], b[2] - a[2]);
    const alongV = !upright && Math.abs(b[2] - a[2]) > Math.abs(b[0] - a[0]);
    const off = upright ? [[-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h]] : (alongV ? [[-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0]] : [[0, -h, -h], [0, h, -h], [0, h, h], [0, -h, h]]);
    const p = (t, k, s = 1) => [a[0] + (b[0] - a[0]) * t + off[k][0] * s, a[1] + (b[1] - a[1]) * t + off[k][1] * s, a[2] + (b[2] - a[2]) * t + off[k][2] * s];
    const end = o.taper || 1;
    const at = (t, k) => p(t, k, 1 + (end - 1) * t);
    const hue = (t) => (Array.isArray(c) ? c[Math.floor(t * (o.bands || 6)) % c.length] : c);
    if (Array.isArray(c)) {
      const m = o.bands || 6;
      for (let i = 0; i < m; i += 1) {
        for (let k = 0; k < 4; k += 1) {
          this.bar(c[i % c.length], at(i / m, k), at((i + 1) / m, k), w * 1.3);
        }
      }
    } else {
      for (let k = 0; k < 4; k += 1) {
        this.bar(c, at(0, k), at(1, k), w * 1.3);
      }
    }
    const web = () => {
      for (let i = 0; i < n; i += 1) {
        for (let k = 0; k < 4; k += 1) {
          const j = (k + 1) % 4;
          const [s, e] = i % 2 ? [k, j] : [j, k];
          this.bar(hue(i / n), at(i / n, s), at((i + 1) / n, e), w * 0.8);
        }
      }
    };
    if (o.fine) {
      this.dress(web);
    } else {
      web();
    }
  }
}
