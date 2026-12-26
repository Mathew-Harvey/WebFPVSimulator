/*
 * facade.js: a building's front, from a short recipe to triangles.
 *
 * A recipe says what somebody standing in the street would say: two
 * storeys, a big arch each side and three open arches in the middle, plum
 * walls with cream bands, a balustrade and a pediment on top. This file
 * draws that sentence on a wall of any length. The recipes for real
 * buildings are in ./looks/, written from photographs of them; ./styles.js
 * writes one for a building nobody has photographed.
 *
 * Everything is real relief: windows are set back in their holes, bands
 * and cornices stand proud, an open arch is open. The pen finds its lines
 * from depth, so relief is what makes a front look inked rather than
 * printed. Pure: no Three.js, so a check can build a street in Node, and a
 * worker can build one in the background.
 *
 * A wall's frame: s metres along it, left to right as seen from outside,
 * y up, o out of the face.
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

/* Triangles, filed by chunk and material. `fine` ones are left out on Low. */
export class Sheet {
  constructor() {
    this.bins = new Map();
    this.chunk = 'a';
    /* where fine work is filed: small cells, drawn only near the camera */
    this.near = 'nn';
    this.fine = false;
    /* Low never draws it, so there it is never made */
    this.coarse = false;
    /* '' for what is always drawn; a front is drawn twice, 'mm' the whole
     * of it and 'ff' what is left of it from streets away. One of the two
     * shows, by how far the camera is from the cell (lodSwap, index.js) */
    this.lod = '';
    /* the live world's: what lies so close to a wall that its shadow is a
     * hand wide is filed apart, and throws none (`shadeless`) */
    this.apart = false;
    this.shy = false;
    /* a front drawn flat and always: a far building of a live place */
    this.keep = false;
  }

  bin(mat) {
    /* the one asked for last, most often: a wall is one paint */
    const l = this.last;
    if (l && l.mat === mat && l.fine === this.fine && l.shy === this.shy && l.lod === this.lod && l.keep === this.keep && l.of === (this.fine ? this.near : this.chunk)) {
      return l.b;
    }
    const chunk = this.fine ? this.near : (this.keep ? '' : this.lod) + this.chunk;
    const key = `${this.fine ? 1 : 0}|${chunk}|${mat}${this.shy ? '|' : ''}`;
    let b = this.bins.get(key);
    if (!b) {
      b = { mat, chunk, fine: this.fine, far: !this.fine && !this.keep && this.lod === 'ff', shy: this.shy, a: new Float64Array(576), n: 0, get pos() { return this.a.subarray(0, this.n); } };
      this.bins.set(key, b);
    }
    this.last = { mat, fine: this.fine, shy: this.shy, lod: this.lod, keep: this.keep, of: this.fine ? this.near : this.chunk, b };
    return b;
  }

  quad(mat, a, b, c, d) {
    this.tri(mat, a, b, c);
    this.tri(mat, a, c, d);
  }

  tri(mat, a, b, c) {
    const to = this.bin(mat);
    const k = to.n;
    if (k + 9 > to.a.length) {
      const more = new Float64Array(to.a.length * 3);
      more.set(to.a);
      to.a = more;
    }
    const q = to.a;
    q[k] = a[0];
    q[k + 1] = a[1];
    q[k + 2] = a[2];
    q[k + 3] = b[0];
    q[k + 4] = b[1];
    q[k + 5] = b[2];
    q[k + 6] = c[0];
    q[k + 7] = c[1];
    q[k + 8] = c[2];
    to.n = k + 9;
  }

  detail(fn) {
    if (this.lod === 'ff' || this.coarse) {
      return;
    }
    const was = this.fine;
    this.fine = true;
    fn();
    this.fine = was;
  }

  shadeless(fn) {
    const was = this.shy;
    this.shy = this.apart;
    fn();
    this.shy = was;
  }

  /* What is drawn of it from beside it, fine work left out, in triangles. */
  laid() {
    let n = 0;
    for (const b of this.bins.values()) {
      n += b.fine || b.far ? 0 : b.n;
    }
    return n / 9;
  }

  /* The triangles, the far fronts left out: they stand in, never with. */
  count(fine = true) {
    let n = 0;
    for (const b of this.bins.values()) {
      n += (fine || !b.fine) && !b.far ? b.pos.length / 9 : 0;
    }
    return n;
  }
}

/* The wall from plan point a to b, [x, z], outside on the right hand. */
export class Wall {
  constructor(sheet, a, b) {
    this.S = sheet;
    this.len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.a = a;
    this.d = [(b[0] - a[0]) / this.len, (b[1] - a[1]) / this.len];
    this.n = [-this.d[1], this.d[0]];
  }

  at(s, y, o = 0) {
    return [this.a[0] + this.d[0] * s + this.n[0] * o, y, this.a[1] + this.d[1] * s + this.n[1] * o];
  }

  /* A rectangle on the face. */
  rect(m, s0, s1, y0, y1, o = 0) {
    if (s1 - s0 > 1e-3 && y1 - y0 > 1e-3) {
      this.S.quad(m, this.at(s0, y0, o), this.at(s1, y0, o), this.at(s1, y1, o), this.at(s0, y1, o));
    }
  }

  /* A box standing out of the face from o0 to o1, without its back. */
  box(m, s0, s1, y0, y1, o0, o1, slim = 0) {
    const A = (s, y, o) => this.at(s, y, o);
    const S = this.S;
    S.quad(m, A(s0, y0, o1), A(s1, y0, o1), A(s1, y1, o1), A(s0, y1, o1));
    if (S.lod === 'ff' && o1 - o0 < 0.3) {
      return;
    }
    const flat = () => {
      S.quad(m, A(s0, y1, o1), A(s1, y1, o1), A(s1, y1, o0), A(s0, y1, o0));
      S.quad(m, A(s0, y0, o0), A(s1, y0, o0), A(s1, y0, o1), A(s0, y0, o1));
    };
    const ends = () => {
      S.quad(m, A(s0, y0, o0), A(s0, y0, o1), A(s0, y1, o1), A(s0, y1, o0));
      S.quad(m, A(s1, y0, o1), A(s1, y0, o0), A(s1, y1, o0), A(s1, y1, o1));
    };
    /* the edges of a shutter and the ends of a sill are a finger wide: there
     * near the camera, and never on Low */
    if (slim > 1) {
      S.detail(flat);
    } else {
      flat();
    }
    if (slim) {
      S.detail(ends);
    } else {
      ends();
    }
  }

  /* The same with a back, for what is seen from behind. */
  block(m, s0, s1, y0, y1, o0, o1) {
    this.box(m, s0, s1, y0, y1, o0, o1);
    this.S.quad(m, this.at(s1, y0, o0), this.at(s0, y0, o0), this.at(s0, y1, o0), this.at(s1, y1, o0));
  }

  /* An outline [[s, y], ...], convex enough to fan from its middle, stood
   * from o0 to o1: a pediment, a gable. */
  plate(m, pts, o0, o1) {
    const S = this.S;
    const cs = pts.reduce((t, p) => t + p[0], 0) / pts.length;
    const cy = pts.reduce((t, p) => t + p[1], 0) / pts.length;
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      S.tri(m, this.at(cs, cy, o1), this.at(p[0], p[1], o1), this.at(q[0], q[1], o1));
      S.tri(m, this.at(cs, cy, o0), this.at(q[0], q[1], o0), this.at(p[0], p[1], o0));
      S.quad(m, this.at(q[0], q[1], o1), this.at(p[0], p[1], o1), this.at(p[0], p[1], o0), this.at(q[0], q[1], o0));
    }
  }
}

/* A hole's top edge, left to right: flat, or an arch `rise` high. */
function topOf(h) {
  const l = h.s - h.w / 2;
  const r = h.s + h.w / 2;
  const y1 = h.y + h.h;
  if (!h.arch) {
    return [[l, y1], [r, y1]];
  }
  const rise = Math.min(h.arch === true ? h.w / 2 : h.arch, h.w / 2);
  const n = h.w > 2 ? 12 : 8;
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    const t = Math.PI * (1 - i / n);
    out.push([h.s + Math.cos(t) * h.w / 2, y1 - rise + Math.sin(t) * rise]);
  }
  return out;
}

/* A wall panel with holes through it, and the holes' reveals. */
function pierced(W, m, s0, s1, y0, y1, holes, depth, reveal) {
  if (W.S.lod === 'ff') {
    W.rect(m, s0, s1, y0, y1);
    return;
  }
  let at = s0;
  const hs = [...holes].sort((a, b) => a.s - b.s);
  for (const h of hs) {
    const l = h.s - h.w / 2;
    const r = h.s + h.w / 2;
    W.rect(m, at, l, y0, y1);
    W.rect(m, l, r, y0, h.y);
    const top = topOf(h);
    for (let i = 0; i + 1 < top.length; i += 1) {
      const [a, ya] = top[i];
      const [b, yb] = top[i + 1];
      W.S.quad(m, W.at(a, ya), W.at(b, yb), W.at(b, y1), W.at(a, y1));
      W.S.quad(reveal, W.at(a, ya, -depth), W.at(b, yb, -depth), W.at(b, yb), W.at(a, ya));
    }
    const yl = top[0][1];
    W.S.quad(reveal, W.at(l, h.y, 0), W.at(l, h.y, -depth), W.at(l, yl, -depth), W.at(l, yl, 0));
    W.S.quad(reveal, W.at(r, h.y, -depth), W.at(r, h.y, 0), W.at(r, yl, 0), W.at(r, yl, -depth));
    W.S.quad(reveal, W.at(l, h.y, 0), W.at(r, h.y, 0), W.at(r, h.y, -depth), W.at(l, h.y, -depth));
    at = r;
  }
  W.rect(m, at, s1, y0, y1);
}

/* A hole from streets away: its shape on the wall, an arch in three. */
function farHole(W, h, m, w = 0, o = 0.03) {
  const l = h.s - h.w / 2 - w;
  const r = h.s + h.w / 2 + w;
  const top = h.y + h.h + w;
  const rise = h.arch ? Math.min(h.arch === true ? h.w / 2 : h.arch, h.w / 2) : 0;
  W.rect(m, l, r, h.y, top - rise, o);
  if (rise) {
    const k = h.w * 0.22;
    W.S.quad(m, W.at(l, top - rise, o), W.at(r, top - rise, o), W.at(h.s + k, top, o), W.at(h.s - k, top, o));
  }
}

/* The sash, shopfront or door in a hole, `depth` back. */
function joinery(W, h, depth, look) {
  const o = -depth;
  const top = topOf(h);
  const l = h.s - h.w / 2;
  const r = h.s + h.w / 2;
  const glass = h.glass ?? 'ewGlass';
  const frame = h.frame ?? look.frame ?? 'ewWhite';
  const spring = top[0][1];
  if (W.S.lod === 'ff') {
    farHole(W, h, h.door ?? glass);
    return;
  }
  /* the pane throws one, or the sun would shine in here and out at the back */
  const was = W.S.shy;
  W.S.shy = false;
  W.rect(glass, l, r, h.y, spring, o);
  for (let i = 0; h.arch && i + 1 < top.length; i += 1) {
    W.S.tri(glass, W.at(h.s, spring, o), W.at(top[i + 1][0], top[i + 1][1], o), W.at(top[i][0], top[i][1], o));
  }
  W.S.shy = was;
  const f = Math.min(0.09, h.w * 0.08);
  const e = o + 0.05;
  W.rect(frame, l, l + f, h.y, spring, e);
  W.rect(frame, r - f, r, h.y, spring, e);
  W.rect(frame, l, r, h.y, h.y + f, e);
  if (h.arch || h.transom) {
    const t = h.transom ? h.y + h.h * h.transom : spring;
    W.rect(frame, l, r, t - f / 2, t + f / 2, e);
  } else {
    W.rect(frame, l, r, spring - f, spring, e);
  }
  if (h.door) {
    /* two leaves, panelled, under a light */
    const t = h.y + Math.min(2.3, (spring - h.y) * 0.86);
    W.rect(h.door, l + f, r - f, h.y, t, e);
    W.rect(frame, l, r, t, t + f, e + 0.01);
    W.S.detail(() => W.rect('ewDark', h.s - 0.02, h.s + 0.02, h.y, t, e + 0.02));
    return;
  }
  const n = h.panes ?? (h.w > 1.6 ? Math.round(h.w / 1.1) : 1);
  W.S.detail(() => {
    for (let i = 1; i < n; i += 1) {
      const s = l + (h.w * i) / n;
      W.rect(frame, s - f / 2, s + f / 2, h.y, spring, e);
    }
    if (!h.shop) {
      const mid = h.y + (spring - h.y) * 0.52;
      W.rect(frame, l, r, mid - f / 2, mid + f / 2, e);
    }
    /* the glint every pane in a comic has */
    const gw = Math.min(0.5, h.w * 0.22);
    const y0 = h.y + (spring - h.y) * 0.3;
    const y1 = h.y + (spring - h.y) * 0.88;
    const k = Math.min(h.w * 0.3, 0.5);
    W.S.quad('ewShine', W.at(l + f + 0.06, y0, e - 0.02), W.at(l + f + 0.06 + gw, y0, e - 0.02), W.at(l + f + 0.06 + gw + k, y1, e - 0.02), W.at(l + f + 0.06 + k, y1, e - 0.02));
  });
}

/* The moulding round a hole, and its sill. */
function dress(W, h, m, w = 0.18, out = 0.09) {
  if (W.S.lod === 'ff') {
    farHole(W, h, m, w, 0.015);
    return;
  }
  const top = topOf(h);
  const path = [[top[0][0], h.y], ...top, [top[top.length - 1][0], h.y]];
  const cy = h.y + h.h - (h.arch ? Math.min(h.arch === true ? h.w / 2 : h.arch, h.w / 2) : 0);
  const outer = path.map(([s, y], i) => {
    if (i === 0) return [s - w, y];
    if (i === path.length - 1) return [s + w, y];
    if (!h.arch) return [s + (s < h.s ? -w : w), y + w];
    const d = Math.hypot(s - h.s, y - cy) || 1;
    return [s + ((s - h.s) / d) * w, y + ((y - cy) / d) * w];
  });
  for (let i = 0; i + 1 < path.length; i += 1) {
    const [a, b, c, d] = [path[i], path[i + 1], outer[i + 1], outer[i]];
    W.S.quad(m, W.at(...a, out), W.at(...b, out), W.at(...c, out), W.at(...d, out));
    /* its edges, 9 cm deep: only near the camera, and never on Low */
    W.S.detail(() => {
      W.S.quad(m, W.at(...d, out), W.at(...c, out), W.at(...c, 0), W.at(...d, 0));
      W.S.quad(m, W.at(...b, out), W.at(...a, out), W.at(...a, 0), W.at(...b, 0));
    });
  }
  if (h.shut) {
    for (const k of [-1, 1]) {
      const a = h.s + k * (h.w / 2 + w + h.w * 0.24);
      W.box(h.shut, a - h.w * 0.23, a + h.w * 0.23, h.y, h.y + h.h, 0, 0.07, 2);
    }
  }
  if (h.y > 0.4) {
    W.box(m, h.s - h.w / 2 - w, h.s + h.w / 2 + w, h.y - 0.16, h.y, 0, out + 0.07, 1);
  }
  if (h.key) {
    const y = h.y + h.h;
    W.box(m, h.s - 0.14, h.s + 0.14, y - 0.08, y + w + 0.16, 0, out + 0.08);
  }
  if (h.hood) {
    /* this one stands out far enough to shade the window */
    W.S.shy = false;
    const y = h.y + h.h + w;
    const hw = h.w / 2 + w + 0.1;
    if (h.hood === 'tri') {
      W.plate(m, [[h.s - hw, y + 0.1], [h.s + hw, y + 0.1], [h.s, y + 0.62]], 0, 0.26);
    }
    W.box(m, h.s - hw, h.s + hw, y, y + 0.14, 0, 0.28);
  }
}

/* A row of turned balusters between s0 and s1. */
function balusters(W, m, s0, s1, y0, h, o0, o1) {
  const mid = (o0 + o1) / 2;
  W.block(m, s0, s1, y0, y0 + 0.16, o0, o1);
  W.block(m, s0, s1, y0 + h - 0.16, y0 + h, o0 - 0.03, o1 + 0.05);
  const n = Math.max(1, Math.round((s1 - s0) / 0.36));
  W.S.detail(() => {
    for (let i = 0; i < n; i += 1) {
      const s = s0 + ((i + 0.5) * (s1 - s0)) / n;
      W.block(m, s - 0.075, s + 0.075, y0 + 0.16, y0 + h - 0.16, mid - 0.075, mid + 0.075);
    }
  });
}

/* Iron lace: a rail, a sill and a run of quatrefoil diamonds, both sides. */
function lace(W, m, s0, s1, y0, y1, o) {
  const two = (a, b, c, d) => {
    W.S.quad(m, W.at(...a, o), W.at(...b, o), W.at(...c, o), W.at(...d, o));
    W.S.quad(m, W.at(...b, o), W.at(...a, o), W.at(...d, o), W.at(...c, o));
  };
  const bar = (p, q, t) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const nx = (-(q[1] - p[1]) / l) * t;
    const ny = ((q[0] - p[0]) / l) * t;
    two([p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]);
  };
  W.block(m, s0, s1, y1 - 0.08, y1, o - 0.05, o + 0.05);
  W.block(m, s0, s1, y0, y0 + 0.07, o - 0.04, o + 0.04);
  const h = y1 - y0 - 0.15;
  const n = Math.max(1, Math.round((s1 - s0) / Math.max(0.5, h * 0.7)));
  const w = (s1 - s0) / n;
  const c = y0 + 0.07 + h / 2;
  W.S.detail(() => {
    for (let i = 0; i < n; i += 1) {
      const a = s0 + i * w;
      const m0 = a + w / 2;
      bar([a, y0 + 0.07], [a, y1 - 0.08], 0.022);
      bar([a, c], [m0, c + h / 2], 0.028);
      bar([m0, c + h / 2], [a + w, c], 0.028);
      bar([a + w, c], [m0, c - h / 2], 0.028);
      bar([m0, c - h / 2], [a, c], 0.028);
      two([m0 - w * 0.16, c], [m0, c - h * 0.2], [m0 + w * 0.16, c], [m0, c + h * 0.2]);
    }
  });
}

/*
 * A verandah: posts, a deck, lace, a roof. floors 2 is a balcony over the
 * footpath, 1 a roof on posts. Its deck and roof are solid and so are its
 * posts, which is what makes it a run to fly.
 */
function verandah(W, v, solids) {
  const s0 = v.from ?? 0;
  const s1 = v.to ?? W.len;
  const { d = 3, deck = 4.2, top = 8, post = 'ewWhite', iron = 'ewWhite', roof = 'ewIronRoof', every = 3.4, floors = 2, bare = false } = v;
  const n = Math.max(1, Math.round((s1 - s0) / every));
  const yTop = floors === 2 ? top : deck;
  for (let i = 0; i <= n; i += 1) {
    const s = s0 + 0.12 + ((s1 - s0 - 0.24) * i) / n;
    W.block(post, s - 0.08, s + 0.08, 0, yTop, d - 0.2, d - 0.04);
    solids.cap(W.at(s, 0.1, d - 0.12), W.at(s, yTop - 0.1, d - 0.12), 0.09);
    /* brackets at each post head */
    bare || W.S.detail(() => {
      for (const y of floors === 2 ? [deck - 0.5, top - 0.02] : [deck - 0.02]) {
        for (const k of [-1, 1]) {
          const e = s + k * 0.62;
          if (e > s0 && e < s1) {
            const q = [W.at(s, y, d - 0.12), W.at(e, y, d - 0.12), W.at(s, y - 0.62, d - 0.12)];
            W.S.tri(iron, ...q);
            W.S.tri(iron, q[0], q[2], q[1]);
          }
        }
      }
    });
  }
  if (floors === 2) {
    W.block(v.soffit ?? post, s0, s1, deck - 0.12, deck + 0.06, 0, d);
    W.block(iron, s0, s1, deck - 0.46, deck - 0.12, d - 0.1, d);
    solids.box(W, s0, s1, deck - 0.4, deck + 0.06, 0, d);
    lace(W, iron, s0, s1, deck + 0.1, deck + 1.15, d - 0.1);
    solids.box(W, s0, s1, deck + 0.06, deck + 1.15, d - 0.16, d - 0.04);
    for (const s of [s0, s1]) {
      if (!(v.wrap || []).includes(s === s0 ? 'l' : 'r')) {
        const E = new Wall(W.S, [W.at(s, 0, 0)[0], W.at(s, 0, 0)[2]], [W.at(s, 0, d)[0], W.at(s, 0, d)[2]]);
        lace(E, iron, 0, d - 0.1, deck + 0.1, deck + 1.15, 0);
        solids.box(E, 0, d - 0.1, deck + 0.06, deck + 1.15, -0.06, 0.06);
      }
    }
  }
  /* iron lace is a hundred years old: a newer house has a beam */
  const beam = bare ? 0.2 : 0.42;
  if (bare) {
    W.block(post, s0, s1, yTop - beam, yTop, d - 0.18, d - 0.06);
  } else {
    lace(W, iron, s0, s1, yTop - beam, yTop, d - 0.1);
  }
  solids.box(W, s0, s1, yTop - beam, yTop, d - 0.18, d - 0.04);
  /* the roof falls to the street */
  const A = (s, y, o) => W.at(s, y, o);
  const y0 = yTop + 0.04;
  const y1 = yTop + 0.75;
  W.S.quad(roof, A(s0, y0, d + 0.2), A(s1, y0, d + 0.2), A(s1, y1, 0), A(s0, y1, 0));
  W.S.quad(v.under ?? 'ewShade', A(s1, y0 - 0.06, d + 0.2), A(s0, y0 - 0.06, d + 0.2), A(s0, y1 - 0.06, 0), A(s1, y1 - 0.06, 0));
  W.box(iron, s0, s1, y0 - 0.1, y0 + 0.02, d + 0.1, d + 0.24);
  for (const [s, k] of [[s0, 1], [s1, -1]]) {
    const q = [A(s, y0, 0), A(s, y0, d + 0.2), A(s, y1, 0)];
    W.S.tri(post, q[0], ...(k > 0 ? [q[1], q[2]] : [q[2], q[1]]));
  }
  solids.box(W, s0, s1, y0 - 0.1, y0 + 0.24, d * 0.5, d + 0.2);
  solids.box(W, s0, s1, y0 + 0.1, y1, 0, d * 0.5);
}

/* A cantilevered or posted street awning, flat or falling, maybe striped. */
function awning(W, a, solids) {
  const s0 = a.from ?? 0;
  const s1 = a.to ?? W.len;
  const { d = 3, y = 3.5, face = 'ewWhite', roof = 'ewIronRoof', h = 0.5, rise = 0 } = a;
  const A = (s, yy, o) => W.at(s, yy, o);
  W.block(face, s0, s1, y, y + h, d - 0.12, d);
  W.S.quad('ewShade', A(s1, y + 0.1, d), A(s0, y + 0.1, d), A(s0, y + 0.1, 0), A(s1, y + 0.1, 0));
  const n = a.stripes ? Math.max(2, Math.round((s1 - s0) / 0.7)) : 1;
  for (let i = 0; i < n; i += 1) {
    const l = s0 + ((s1 - s0) * i) / n;
    const r = s0 + ((s1 - s0) * (i + 1)) / n;
    const m = a.stripes ? a.stripes[i % a.stripes.length] : roof;
    W.S.quad(m, A(l, y + h * 0.9, d), A(r, y + h * 0.9, d), A(r, y + h * 0.9 + rise, 0), A(l, y + h * 0.9 + rise, 0));
  }
  for (const [s, k] of [[s0, 1], [s1, -1]]) {
    const q = [A(s, y + 0.1, 0), A(s, y + 0.1, d), A(s, y + h * 0.9, d), A(s, y + h * 0.9 + rise, 0)];
    W.S.quad(face, ...(k > 0 ? q : q.reverse()));
  }
  solids.box(W, s0, s1, y, y + h + rise * 0.5, 0, d);
  if (a.posts) {
    const k = Math.max(1, Math.round((s1 - s0) / 3.6));
    for (let i = 0; i <= k; i += 1) {
      const s = s0 + 0.1 + ((s1 - s0 - 0.2) * i) / k;
      W.block(a.posts, s - 0.07, s + 0.07, 0, y, d - 0.22, d - 0.08);
      solids.cap(W.at(s, 0.1, d - 0.15), W.at(s, y, d - 0.15), 0.08);
    }
  }
}

/* A balcony the length of a storey: a slab and a rail, both solid. */
function balcony(W, b, y, solids) {
  const { d = 1.1, m = 'ewWhite', thin = false } = b;
  const [s0, s1] = [0.25, W.len - 0.25];
  if (s1 - s0 < 1.5) {
    return;
  }
  W.block('ewIvory', s0, s1, y - 0.14, y, 0, d);
  solids.box(W, s0, s1, y - 0.14, y, 0, d);
  if (thin) {
    lace(W, m, s0, s1, y, y + 0.95, d - 0.06);
  } else {
    W.block(m, s0, s1, y, y + 1, d - 0.1, d);
    for (const s of [s0, s1 - 0.1]) {
      W.block(m, s, s + 0.1, y, y + 1, 0, d - 0.1);
    }
  }
  solids.box(W, s0, s1, y, y + 1, d - 0.12, d);
}

/* Signs standing out from the corner of a wall, one above another. No
 * words on them: a real shop's name is not ours to paint. */
function signs(W, g, top, solids) {
  const n = g.n;
  const lo = 3.7;
  const h = (Math.min(top, 24) - 0.8 - lo) / n;
  if (h < 1.2 || W.len < 3.5) {
    return;
  }
  for (let i = 0; i < n; i += 1) {
    const [y0, y1] = [lo + h * i + 0.08, lo + h * (i + 1) - 0.08];
    W.block(g.rim, 0.5, 0.72, y0, y1, 0.12, 1.12);
    const m = [g.m, ...g.more][i] ?? g.m;
    for (const [s, k] of [[0.49, 1], [0.73, -1]]) {
      const q = [W.at(s, y0 + 0.1, 0.22), W.at(s, y0 + 0.1, 1.02), W.at(s, y1 - 0.1, 1.02), W.at(s, y1 - 0.1, 0.22)];
      W.S.quad(m, ...(k > 0 ? q : q.reverse()));
      const e = [0.485, 0.735][k > 0 ? 0 : 1];
      W.S.detail(() => {
        for (let y = y1 - 0.45; y > y0 + 0.4; y -= 0.72) {
          const p = [W.at(e, y - 0.42, 0.42), W.at(e, y - 0.42, 0.82), W.at(e, y, 0.82), W.at(e, y, 0.42)];
          W.S.quad(m === 'ewWhite' || m === 'ewYellow' ? 'ewSignRed' : 'ewWhite', ...(k > 0 ? p : p.reverse()));
        }
      });
    }
    solids.box(W, 0.5, 0.72, y0, y1, 0, 1.12);
  }
}

/* The gable shapes a parapet carries, as unit outlines, x -0.5 to 0.5. */
const GABLES = {
  tri: [[-0.5, 0], [0.5, 0], [0.5, 0.12], [0, 1], [-0.5, 0.12]],
  seg: [[-0.5, 0], [0.5, 0], [0.48, 0.34], [0.38, 0.66], [0.22, 0.9], [0, 1], [-0.22, 0.9], [-0.38, 0.66], [-0.48, 0.34]],
  dutch: [[-0.5, 0], [0.5, 0], [0.5, 0.22], [0.4, 0.3], [0.31, 0.52], [0.21, 0.62], [0.15, 0.84], [0.06, 0.95], [0, 1], [-0.06, 0.95], [-0.15, 0.84], [-0.21, 0.62], [-0.31, 0.52], [-0.4, 0.3], [-0.5, 0.22]],
  step: [[-0.5, 0], [0.5, 0], [0.5, 0.35], [0.34, 0.35], [0.34, 0.65], [0.17, 0.65], [0.17, 1], [-0.17, 1], [-0.17, 0.65], [-0.34, 0.65], [-0.34, 0.35], [-0.5, 0.35]],
  block: [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]],
};

function gable(W, g, y, solids) {
  const s = g.s ?? (g.at ?? 0.5) * W.len;
  const pts = (k, w, h) => GABLES[g.kind ?? 'tri'].map(([a, b]) => [s + a * w * k, y + b * h * k + (1 - k) * h * 0.26]);
  const { w = 4, h = 1.6, rim = 'ewIvory', fill = null } = g;
  const t = g.t ?? 0.45;
  W.plate(rim, pts(1, w, h), -t, 0.16);
  if (fill) {
    W.plate(fill, pts(0.74, w, h), -0.02, 0.24);
  }
  if (g.lights) {
    const r = Math.min(0.42, w * 0.07);
    for (let i = 0; i < g.lights; i += 1) {
      const c = s + (i - (g.lights - 1) / 2) * r * 2.7;
      const hole = { s: c, w: r * 2, y: y + h * 0.24, h: h * 0.26, arch: true };
      const top = topOf(hole);
      const poly = [[c - r, hole.y], [c + r, hole.y], ...[...top].reverse()];
      W.plate(rim, poly.map(([a, b]) => [c + (a - c) * 1.35, hole.y + (b - hole.y) * 1.18 - 0.05]), 0.1, 0.32);
      W.plate('ewGlass', poly, 0.12, 0.36);
    }
  }
  if (g.ball) {
    W.block(rim, s - 0.16, s + 0.16, y + h - 0.05, y + h + 0.5, -0.24, 0.06);
  }
  solids.box(W, s - w * 0.42, s + w * 0.42, y, y + h * 0.4, -t, 0.16);
  solids.box(W, s - w * 0.2, s + w * 0.2, y + h * 0.4, y + h * 0.9, -t, 0.16);
}

/* A storey's bays, stretched or repeated to fill the wall. */
function baysOf(st, len) {
  let row = st.bays ?? [];
  /* none to repeat is a blank wall, and not endless bays of no width */
  if (st.rep?.length) {
    const w = st.rep.reduce((t, b) => t + (b.w ?? 3), 0);
    const n = Math.max(1, Math.round(len / w));
    row = [];
    for (let i = 0; i < n; i += 1) {
      row.push(...st.rep);
    }
  }
  const sum = row.reduce((t, b) => t + (b.w ?? 3), 0);
  const k = sum > 0 ? len / sum : 1;
  let s = 0;
  return row.map((b) => {
    const w = (b.w ?? 3) * k;
    const o = { ...b, s0: s, s1: s + w, k };
    s += w;
    return o;
  });
}

const RECESS = 2.2;

/*
 * Draw one street front. `R` is the recipe: { floors: [storey, ...],
 * cornice, parapet, gables, verandah, awning, ... }. Returns the open
 * arches' recesses, { s0, s1, y0, y1, d }, so the body can be cut for them.
 */
export function front(W, R, solids) {
  const cuts = [];
  const trim = R.trim ?? 'ewIvory';
  /* `from` leaves out what a lower neighbour hides */
  let y = R.from ?? 0;
  for (const st of R.floors) {
    const m = st.wall ?? R.wall ?? 'ewCream';
    const y1 = y + st.h;
    const bays = baysOf(st, W.len);
    const t = st.trim ?? trim;
    let at = 0;
    /* a tall one's windows run through two storeys or four, to spare the
     * card, and the floors between cross them in one strip a side */
    for (let k = 1; st.decks && k < st.decks.n; k += 1) {
      const mid = y + (st.h * k) / st.decks.n;
      W.S.shadeless(() => W.rect(st.decks.m ?? m, 0, W.len, mid - st.decks.t / 2, mid + st.decks.t / 2, 0.16));
    }
    for (const b of bays) {
      const c = (b.s0 + b.s1) / 2;
      const bw = b.s1 - b.s0;
      const holes = (b.holes ?? []).map((h) => {
        const w = Math.min(h.fill ? bw - h.fill : h.w, bw - 0.3);
        const top = Math.min(h.y + h.h, st.h - 0.3);
        return { ...h, w, s: c + (h.x ?? 0) * Math.min(1, b.k), y: y + h.y, h: top - h.y };
      });
      const depth = b.open ? 0.45 : b.depth ?? 0.26;
      pierced(W, b.wall ?? m, b.s0, b.s1, y, y1, holes, depth, b.open ? t : b.reveal ?? t);
      for (const h of holes) {
        if (h.dress !== false) {
          W.S.shadeless(() => dress(W, h, h.trim ?? t, h.tw ?? 0.18));
        }
        if (b.open && W.S.lod === 'ff') {
          farHole(W, h, 'ewShade');
        } else if (!b.open) {
          W.S.shadeless(() => joinery(W, h, depth, R));
        } else {
          if (h.y > y + 0.05 || b.rail) {
            balusters(W, t, h.s - h.w / 2, h.s + h.w / 2, h.y, 0.9, -0.4, -0.15);
            solids.box(W, h.s - h.w / 2, h.s + h.w / 2, h.y, h.y + 0.9, -0.4, -0.15);
          }
          /* the inside wall, with a door of its own */
          const back = new Wall(W.S, [W.at(b.s0, 0, -RECESS)[0], W.at(b.s0, 0, -RECESS)[2]], [W.at(b.s1, 0, -RECESS)[0], W.at(b.s1, 0, -RECESS)[2]]);
          const bh = { s: bw / 2, w: Math.min(1.5, h.w * 0.7), y: y + 0.1, h: Math.min(2.9, st.h - 0.8), arch: true, door: b.door };
          pierced(back, b.wall ?? m, 0, bw, y, y1, [bh], 0.2, t);
          joinery(back, bh, 0.2, { frame: 'ewTimber' });
          /* what is left of the front: piers and the wall over the arch */
          solids.box(W, b.s0, h.s - h.w / 2, y, y1, -0.45, 0);
          solids.box(W, h.s + h.w / 2, b.s1, y, y1, -0.45, 0);
          solids.box(W, h.s - h.w / 2, h.s + h.w / 2, h.y + h.h, y1, -0.45, 0);
        }
      }
      if (b.open) {
        const last = cuts[cuts.length - 1];
        if (last && last.y0 === y && Math.abs(last.s1 - b.s0) < 0.01) {
          last.s1 = b.s1;
        } else {
          cuts.push({ s0: b.s0, s1: b.s1, y0: y, y1, d: RECESS });
        }
      }
      if (b.panel) {
        W.box(b.panel, c - bw * 0.3, c + bw * 0.3, y + st.h * 0.3, y + st.h * 0.62, 0, 0.06);
      }
      at = b.s1;
    }
    if (!bays.length) {
      W.rect(m, at, W.len, y, y1);
    }
    /* bands of the trim colour across the walls between the windows */
    if (st.bands) {
      const n = st.bands.n ?? 3;
      const hb = st.bands.h ?? 0.24;
      for (let i = 0; i < n; i += 1) {
        const yb = y + st.h * (st.bands.lo ?? 0.2) + ((st.h * ((st.bands.hi ?? 0.8) - (st.bands.lo ?? 0.2))) * i) / Math.max(1, n - 1);
        let s = 0;
        const blocks = [];
        for (const b of bays) {
          if (b.open) {
            blocks.push([b.s0, b.s1]);
          }
          for (const h of b.holes ?? []) {
            const w = Math.min(h.fill ? b.s1 - b.s0 - h.fill : h.w, b.s1 - b.s0 - 0.3) + 0.36;
            const c = (b.s0 + b.s1) / 2 + (h.x ?? 0) * Math.min(1, b.k);
            if (yb + hb > y + h.y - 0.16 && yb < y + h.y + h.h + 0.18) {
              blocks.push([c - w / 2, c + w / 2]);
            }
          }
        }
        for (const [a, b] of blocks.sort((p, q) => p[0] - q[0])) {
          if (a - s > 0.12) {
            W.box(st.bands.m ?? t, s, a, yb, yb + hb, 0, 0.05);
          }
          s = Math.max(s, b);
        }
        if (W.len - s > 0.12) {
          W.box(st.bands.m ?? t, s, W.len, yb, yb + hb, 0, 0.05);
        }
      }
    }
    if (st.pil) {
      const p = st.pil;
      const w = p.w ?? 0.5;
      const spots = p.at === 'ends' ? [w / 2, W.len - w / 2] : [w / 2, ...bays.slice(1).map((b) => b.s0), W.len - w / 2];
      const twin = p.twin ? [-w * 0.75, w * 0.75] : [0];
      for (const c of spots) {
        for (const k of twin) {
          const s = Math.min(W.len - w / 2, Math.max(w / 2, c + k));
          W.box(p.m ?? t, s - w / 2, s + w / 2, y + 0.02, y1 - 0.02, 0, 0.16);
          W.box(p.m ?? t, s - w * 0.72, s + w * 0.72, y1 - 0.5, y1 - 0.2, 0, 0.26);
          W.box(p.m ?? t, s - w * 0.66, s + w * 0.66, y, y + 0.3, 0, 0.22);
        }
      }
    }
    if (st.quoins) {
      const n = Math.round(st.h / 0.42);
      for (let i = 0; i < n; i += 1) {
        const w = i % 2 ? 0.42 : 0.68;
        const q0 = y + (st.h * i) / n + 0.03;
        const q1 = y + (st.h * (i + 1)) / n - 0.03;
        W.box(st.quoins === true ? t : st.quoins, 0, w, q0, q1, 0, 0.07);
        W.box(st.quoins === true ? t : st.quoins, W.len - w, W.len, q0, q1, 0, 0.07);
      }
    }
    if (st.balcony) {
      balcony(W, st.balcony, y, solids);
    }
    if (st.course !== 0) {
      W.box(t, 0, W.len, y1 - (st.course ?? 0.3), y1, 0, 0.2);
    }
    y = y1;
  }
  if (R.plinth) {
    W.box(R.plinth, 0, W.len, 0, 0.5, 0, 0.07);
  }
  /* the cornice, its brackets, and what stands on it */
  const c = R.cornice ?? { h: 0.45, out: 0.45 };
  if (c) {
    W.box(trim, 0, W.len, y - c.h, y - c.h * 0.45, 0, c.out * 0.6);
    W.block(trim, 0, W.len, y - c.h * 0.45, y + 0.05, -0.35, c.out);
    solids.box(W, 0, W.len, y - c.h, y + 0.05, -0.35, c.out);
    if (c.dentils !== false) {
      W.S.detail(() => {
        const n = Math.round(W.len / 0.7);
        for (let i = 0; i < n; i += 1) {
          const s = ((i + 0.5) * W.len) / n;
          W.box(trim, s - 0.12, s + 0.12, y - c.h * 0.95, y - c.h * 0.45, 0, c.out * 0.9);
        }
      });
    }
  }
  const p = R.parapet === undefined ? { h: 0.9 } : R.parapet;
  if (p) {
    const pm = p.m ?? trim;
    if (p.kind === 'balustrade') {
      const n = Math.max(1, Math.round(W.len / (p.every ?? 3.4)));
      for (let i = 0; i <= n; i += 1) {
        const s = 0.3 + ((W.len - 0.6) * i) / n;
        W.block(pm, s - 0.3, s + 0.3, y, y + p.h + 0.08, -0.4, 0.04);
        if (p.urns) {
          W.S.detail(() => {
            W.block(pm, s - 0.1, s + 0.1, y + p.h + 0.08, y + p.h + 0.3, -0.28, -0.08);
            W.block(pm, s - 0.22, s + 0.22, y + p.h + 0.3, y + p.h + 0.72, -0.4, 0.04);
            W.block(pm, s - 0.08, s + 0.08, y + p.h + 0.72, y + p.h + 1, -0.26, -0.1);
          });
        }
        if (i < n) {
          balusters(W, pm, s + 0.3, s + (W.len - 0.6) / n - 0.3, y, p.h, -0.32, -0.06);
        }
      }
    } else {
      W.block(p.face ?? pm, 0, W.len, y, y + p.h - 0.16, -0.35, 0);
      W.block(pm, 0, W.len, y + p.h - 0.16, y + p.h, -0.42, 0.1);
    }
    solids.box(W, 0, W.len, y, y + p.h, -0.38, 0.05);
  }
  for (const g of R.gables ?? []) {
    gable(W, { rim: trim, ...g }, y + (g.up ?? 0), solids);
  }
  if (R.verandah) {
    verandah(W, R.verandah, solids);
  }
  if (R.boards && W.len > 7) {
    /* a hoarding across the front, over the shops */
    const [a, b2, y0, y1] = [W.len * 0.16, W.len * 0.84, 6.2, Math.min(y - 1, 6.2 + Math.min(9, W.len * 0.4))];
    W.block('ewDark', a, b2, y0, y1, 0.1, 0.45);
    W.rect(R.boards, a + 0.25, b2 - 0.25, y0 + 0.25, y1 - 0.25, 0.47);
    const c = (a + b2) / 2;
    const h = y1 - y0;
    W.S.quad(R.boards === 'ewWhite' ? 'ewSignRed' : 'ewWhite', W.at(a + 0.25, y0 + h * 0.18, 0.49), W.at(b2 - 0.25, y0 + h * 0.5, 0.49), W.at(b2 - 0.25, y0 + h * 0.66, 0.49), W.at(a + 0.25, y0 + h * 0.34, 0.49));
    W.plate(R.boards === 'ewYellow' ? 'ewSignBlue' : 'ewYellow', Array.from({ length: 10 }, (_, i) => [c + Math.cos(i * 0.6283) * h * (i % 2 ? 0.15 : 0.32), y0 + h * 0.52 + Math.sin(i * 0.6283) * h * (i % 2 ? 0.15 : 0.32)]), 0.49, 0.55);
    solids.box(W, a, b2, y0, y1, 0, 0.5);
  }
  if (R.sign) {
    signs(W, R.sign, y, solids);
  }
  if (R.awning) {
    awning(W, R.awning, solids);
  }
  return cuts;
}

/* THE WORDS a recipe is written in. Metres; y from the storey's floor. */
export const sash = (w = 1.1, h = 2.1, y = 0.9, o = {}) => ({ w: o.bay ?? 3, holes: [{ w, h, y, ...o }] });
export const arch = (w = 1.1, h = 2.3, y = 0.8, o = {}) => sash(w, h, y, { arch: true, ...o });
export const pair = (w = 0.95, h = 2.1, y = 0.9, o = {}) => ({
  w: o.bay ?? 3.4, holes: [-1, 1].map((k) => ({ w, h, y, x: k * (w / 2 + (o.gap ?? 0.28)), ...o })),
});
export const open = (w = 2.2, h = 3, o = {}) => ({ w: o.bay ?? 3, open: true, rail: o.rail, wall: o.wall, door: o.door, holes: [{ w, h, y: o.y ?? 0.02, arch: true, ...o }] });
export const shop = (o = {}) => ({ w: o.bay ?? 3.6, depth: 0.5, holes: [{ fill: 0.5, w: 9, y: o.y ?? 0.5, h: o.h ?? 2.5, shop: true, dress: false, transom: 0.78, frame: o.frame, ...o }] });
export const door = (w = 1.4, h = 2.9, o = {}) => ({ w: o.bay ?? 2.4, holes: [{ w, h, y: 0.02, door: 'ewTimber', ...o }] });
export const blank = (w = 1.5, o = {}) => ({ w, holes: [], ...o });
