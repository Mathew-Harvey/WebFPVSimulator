/*
 * WebFPVSimulator: a car that has been in the wall.
 *
 * FOR LOOKS ONLY. Nothing here is read by the car's model, by a rival or by
 * a judge: it is told where a car was hit and how hard, and what comes of it
 * is seen and that is all. A race with it and a race without it are the same
 * race.
 *
 * IT GOES BY THE PUSH. `hard` is how fast it would have had to go square into
 * a wall to take up as much (./carcontact.js crush), m/s, `nx` and `nz` the way
 * it was pushed. A front goes in about three centimetres for each of those
 * metres a second, which is what a car put into a barrier does, along the way
 * it was pushed and about where it was touched. What it does:
 *
 *   any       the paint is scraped off where it touched: flat patches of bare
 *             metal with a dark edge, longer the more it slid
 *   DENT      the bodywork goes in there, and stays in
 *   HANG      a wing hit from behind, or a splitter from in front, hangs
 *   OFF       and past this it is gone: it is let go of, for whoever is
 *             drawing to throw it (./loose.js). Mirrors go sooner.
 *
 * WHAT IT COSTS. Nothing at all for a car nobody has hit: it wears the shape
 * every car of its make shares. A knock copies that shape once, moves what is
 * within a metre of it, and sends the shape. The paint is the big one: the
 * whole of a car's picture is two to eight megabytes and its small copies are
 * made again after it, which is a late frame, so only the patch that changed
 * is written and only that is sent, with its own small copies (`send`). There
 * is no shader here, no draw, and nothing a frame.
 *
 * THE SAME KNOCKS IN THE SAME ORDER ARE THE SAME DENTS, to the bit: a film
 * mends the car and knocks it again as it plays.
 *
 *   const d = new Dents(car)          a DrawnCar (./drawncar.js)
 *   d.bump({ x, z, nx, nz, hard, scrape })
 *                                     in the car's own metres, x ahead and z
 *                                     to its right; the parts it let go of
 *   d.mend()                          as it left the garage
 *   d.shell() d.far()                 what to draw it with now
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
import { ATLAS } from './body.js';
import { SHINE } from './paint.js';

/* m/s into it: a dent starts, a part hangs, a part goes */
export const DENT = 1.6;
export const HANG = 4;
export const OFF = 7.5;
const MIRROR = 2.2;
const SNAP = 12;

/* How far in the bodywork can ever go, m: at the ends there is a car's nose to
 * give, along the flanks there are tyres and a door behind it. */
const ENDS = 0.34;
const FLANKS = 0.085;
/* a roof has a cage under it, and heads under that */
const CROWN = 0.13;
/* and past this many patches a car is as scraped as it gets */
export const PATCHES = 40;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/* a number from 0 to 1 that belongs to a place, and a smooth one between them */
const hash = (i, j, k) => {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, y, k) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const a = hash(i, j, k) * (1 - u) + hash(i + 1, j, k) * u;
  const b = hash(i, j + 1, k) * (1 - u) + hash(i + 1, j + 1, k) * u;
  return a * (1 - v) + b * v;
};

/*
 * What a knock makes of a car this long and this wide: which way is in, how
 * far, and over how much. A corner goes in along both.
 */
export function blowOf(body, hit, n) {
  const mid = (body.nose + body.tail) / 2;
  const long = (body.nose - body.tail) / 2;
  const wide = 1;
  const x = clamp(hit.x, body.tail, body.nose);
  const z = clamp(hit.z, -wide, wide);
  const a = clamp((x - mid) / long, -1, 1);
  const b = clamp(z / wide, -1, 1);
  const ka = Math.abs(a) ** 7;
  const kb = Math.abs(b) ** 7;
  const l = Math.hypot(ka, kb);
  const hard = hit.hard || 0;
  /* the way it was pushed, if that is known: a nose put into a wall at an
   * angle goes in at that angle, and the metal with it */
  let ix = l > 0 ? (-Math.sign(a) * ka) / l : 0;
  let iy = 0;
  let iz = l > 0 ? (-Math.sign(b) * kb) / l : 0;
  if (hit.nx || hit.ny || hit.nz) {
    ix = hit.nx || 0;
    iy = hit.ny || 0;
    iz = hit.nz || 0;
  }
  /* a car that is over is hit up on its glass and its roof, `y` over the road
   * it stood on, and that goes in downward (`ny`) */
  const top = hit.y > 0.95 || iy < -0.5;
  return {
    n,
    x,
    y: top ? hit.y ?? 1.2 : 0.48,
    z,
    top,
    hard,
    scrape: hit.scrape || 0,
    ix,
    iy: top ? iy : 0,
    iz,
    deep: hard > DENT ? clamp(0.04 + (hard - DENT) * 0.028, 0, ENDS) : 0,
    reach: clamp(0.52 + hard * 0.035, 0.52, 1),
  };
}

/* How far a blow moves the point (x, y, z) of a car, added to `out`. */
export function give(blow, x, y, z, out) {
  const dx = x - blow.x;
  const dy = (y - blow.y) * 0.75;
  const dz = z - blow.z;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz) / blow.reach;
  if (d >= 1) {
    return false;
  }
  const w = 1 - d;
  /* a barrier is as high as a bonnet: the glass and the roof stay up, but for
   * a car that has come down on them */
  const under = blow.top ? ease(0.5, 0.8, y) : 1 - ease(0.84, 1.08, y);
  if (under <= 0) {
    return false;
  }
  /* sheet metal goes in in folds a hand wide */
  const fold = noise(x * 7 + 31, (y * 1.3 + z) * 7 + 17, blow.n * 7 + 3);
  const push = blow.deep * w * w * (3 - 2 * w) * under * (0.55 + 0.75 * fold);
  out[0] += blow.ix * push;
  out[2] += blow.iz * push;
  if (blow.top) {
    out[1] += blow.iy * push;
    return true;
  }
  /* and what is flat on top has nowhere to go but up */
  out[1] += y > 0.55 ? blow.deep * 0.42 * (1 - Math.abs(d - 0.45) / 0.55) * under * (fold - 0.3) * Math.abs(blow.ix) : 0;
  return true;
}

/* All the blows a place has had, no further in than there is room for. */
function settle(out, x, y) {
  const most = FLANKS + (ENDS - FLANKS) * ease(1.45, 2.15, Math.abs(x)) + (CROWN - FLANKS) * ease(0.95, 1.15, y);
  const l = Math.sqrt(out[0] * out[0] + out[1] * out[1] + out[2] * out[2]);
  if (l > most) {
    out[0] *= most / l;
    out[1] *= most / l;
    out[2] *= most / l;
  }
}

/* A face's own light, as big as the face is, on to each of its corners. */
function face(p, a, b, c, k, out) {
  const ax = p[b] - p[a];
  const ay = p[b + 1] - p[a + 1];
  const az = p[b + 2] - p[a + 2];
  const bx = p[c] - p[a];
  const by = p[c + 1] - p[a + 1];
  const bz = p[c + 2] - p[a + 2];
  const x = (ay * bz - az * by) * k;
  const y = (az * bx - ax * bz) * k;
  const z = (ax * by - ay * bx) * k;
  out[a] += x;
  out[a + 1] += y;
  out[a + 2] += z;
  out[b] += x;
  out[b + 1] += y;
  out[b + 2] += z;
  out[c] += x;
  out[c + 1] += y;
  out[c + 2] += z;
}

/* All of a shape's, which every car that shares it shares. */
function facingOf(base) {
  const u = base.userData;
  if (!u.facing) {
    const p = base.attributes.position.array;
    const index = base.index.array;
    u.facing = new Float32Array(p.length);
    for (let i = 0; i < index.length; i += 3) {
      face(p, index[i] * 3, index[i + 1] * 3, index[i + 2] * 3, 1, u.facing);
    }
  }
  return u.facing;
}

/*
 * One shape a car is drawn as, near, far, or the line round it, and this
 * car's own copy of it once there is something to show.
 */
class Shape {
  constructor(base) {
    this.base = base;
    this.own = null;
    this.moved = null;
    this.dirty = false;
  }

  copy() {
    const from = this.base.attributes;
    if (!this.own) {
      const g = new THREE.BufferGeometry();
      for (const k of Object.keys(from)) {
        g.setAttribute(k, k === 'position' || k === 'normal' ? new THREE.BufferAttribute(from[k].array.slice(), 3).setUsage(THREE.DynamicDrawUsage) : from[k]);
      }
      g.setIndex(this.base.index);
      /* a fold can stand a hand out of it */
      g.boundingSphere = this.base.boundingSphere.clone();
      g.boundingSphere.radius += 0.2;
      g.userData.parts = this.base.userData.parts;
      this.own = g;
      const n = from.position.count;
      this.moved = new Float32Array(n * 3);
      /* which corners have moved, and what that did to the light on them */
      this.on = new Uint8Array(n);
      this.turned = new Float32Array(n * 3);
    }
    return this.own;
  }

  /* `blow`, and then whatever hangs or has gone: `parts` { name: 1 | 2 }. */
  take(blow, parts) {
    const g = this.copy();
    this.dirty = true;
    const from = this.base.attributes.position.array;
    const at = g.attributes.position.array;
    const m = this.moved;
    const o = [0, 0, 0];
    let any = false;
    if (blow && blow.deep > 0) {
      for (let i = 0; i < from.length; i += 3) {
        const x = from[i];
        const dx = x - blow.x;
        if (dx > blow.reach || dx < -blow.reach) {
          continue;
        }
        o[0] = m[i];
        o[1] = m[i + 1];
        o[2] = m[i + 2];
        if (give(blow, x, from[i + 1], from[i + 2], o)) {
          settle(o, x, from[i + 1]);
          m[i] = o[0];
          m[i + 1] = o[1];
          m[i + 2] = o[2];
          at[i] = x + o[0];
          at[i + 1] = from[i + 1] + o[1];
          at[i + 2] = from[i + 2] + o[2];
          this.on[i / 3] = 1;
          any = true;
        }
      }
    }
    for (const name of Object.keys(parts)) {
      const list = cornersOf(this.base, name);
      if (list) {
        this.part(list, name, parts[name], from, at);
        any = true;
      }
    }
    if (any) {
      this.light(from, at);
      g.attributes.position.needsUpdate = true;
    }
  }

  part(list, name, how, from, at) {
    const m = this.moved;
    for (const v of list) {
      const i = v * 3;
      if (how > 1) {
        /* gone: every corner of it in one place is nothing to draw */
        at[i] = 0;
        at[i + 1] = 0.45;
        at[i + 2] = 0;
        continue;
      }
      const z = from[i + 2];
      /* a wing leans over on one neck; a splitter is down at one end */
      const side = how < 0 ? -1 : 1;
      const lean = name === 'wing' ? side * z * 0.13 : -Math.max(0, side * z + 0.35) * 0.055;
      at[i] = from[i] + m[i] + (name === 'wing' ? side * z * 0.05 : 0);
      at[i + 1] = Math.max(0.02, from[i + 1] + m[i + 1] + lean);
      at[i + 2] = z + m[i + 2];
    }
  }

  /* What is dented turns the light with it. What the faces round a corner have
   * turned by is put on to the light it had, so a crease is still a crease and
   * there is no seam where nothing moved. Only faces that did are looked at. */
  light(from, at) {
    const N = this.base.attributes.normal;
    if (!N) {
      return;
    }
    const index = this.base.index.array;
    const was = facingOf(this.base);
    const { on, turned } = this;
    turned.fill(0);
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i];
      const b = index[i + 1];
      const c = index[i + 2];
      if ((on[a] | on[b] | on[c]) & 1) {
        /* (a corner that stayed where it was has a face that did not) */
        on[a] |= 2;
        on[b] |= 2;
        on[c] |= 2;
        face(at, a * 3, b * 3, c * 3, 1, turned);
        face(from, a * 3, b * 3, c * 3, -1, turned);
      }
    }
    const n0 = N.array;
    const n1 = this.own.attributes.normal.array;
    for (let v = 0; v < on.length; v += 1) {
      if (!on[v]) {
        continue;
      }
      on[v] &= 1;
      const i = v * 3;
      const nx = was[i] + turned[i];
      const ny = was[i + 1] + turned[i + 1];
      const nz = was[i + 2] + turned[i + 2];
      const wl = 1.25 / (Math.sqrt(was[i] * was[i] + was[i + 1] * was[i + 1] + was[i + 2] * was[i + 2]) || 1);
      const nl = 1.25 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      /* a little more than it turned: it is read from ten metres behind */
      const x = n0[i] + nx * nl - was[i] * wl;
      const y = n0[i + 1] + ny * nl - was[i + 1] * wl;
      const z = n0[i + 2] + nz * nl - was[i + 2] * wl;
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      n1[i] = x / l;
      n1[i + 1] = y / l;
      n1[i + 2] = z / l;
    }
    this.own.attributes.normal.needsUpdate = true;
  }

  mend() {
    if (!this.dirty) {
      return;
    }
    this.dirty = false;
    for (const k of ['position', 'normal']) {
      if (this.own.attributes[k]) {
        this.own.attributes[k].array.set(this.base.attributes[k].array);
        this.own.attributes[k].needsUpdate = true;
      }
    }
    this.moved.fill(0);
    this.on.fill(0);
  }

  get now() {
    return this.dirty ? this.own : this.base;
  }

  dispose() {
    if (this.own) {
      letGo(this.own, ['position', 'normal']);
      this.own = null;
      this.dirty = false;
    }
  }
}

/* A shape that shares what it is made of with another gives back its own and
 * leaves the rest: to dispose of it as it is takes the other's with it. */
export function letGo(g, own = []) {
  for (const k of Object.keys(g.attributes)) {
    if (!own.includes(k)) {
      g.deleteAttribute(k);
    }
  }
  g.setIndex(null);
  g.dispose();
}

/* The corners of a part, which are looked for once a shape. `parts` is what
 * ./body.js Skin wrote down, { name: [first, count] } of the index. */
function cornersOf(base, name) {
  const u = base.userData;
  const c = u.corners || (u.corners = {});
  if (c[name] === undefined) {
    const r = u.parts && u.parts[name];
    c[name] = r ? Uint32Array.from(new Set(base.index.array.subarray(r[0], r[0] + r[1]))) : null;
  }
  return c[name];
}

/* Its middle, how far it reaches from there and how thin it is lying down. */
export function middleOf(base, name) {
  const u = base.userData;
  const c = u.middles || (u.middles = {});
  if (!c[name]) {
    const list = cornersOf(base, name);
    if (!list) {
      return null;
    }
    const p = base.attributes.position.array;
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    for (const v of list) {
      for (let k = 0; k < 3; k += 1) {
        lo[k] = Math.min(lo[k], p[v * 3 + k]);
        hi[k] = Math.max(hi[k], p[v * 3 + k]);
      }
    }
    c[name] = {
      at: lo.map((v, k) => (v + hi[k]) / 2),
      reach: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2,
      thin: (hi[1] - lo[1]) / 2,
    };
  }
  return c[name];
}

/* ------------------------------------------------------------------ */
/* The paint                                                          */
/* ------------------------------------------------------------------ */

const METAL = [206, 203, 212];
const PRIMER = [138, 131, 146];
const EDGE = [36, 31, 45];

/*
 * WHAT A SCRAPE LOOKS LIKE, worked out once for the page and stamped after
 * that: 0 is the paint left on, then its torn edge, the primer and the metal.
 * It is torn off in long chips, which end where the metal stood proud, and
 * what is between two of them is still paint. No lines: a few flat pieces.
 */
const SW = 384;
const SH = 96;
const SPREAD = 1.3;
let STAMPS = null;
function stamps() {
  if (!STAMPS) {
    STAMPS = [1, 2, 3].map((k) => {
      const t = new Uint8Array(SW * SH);
      for (let y = 0; y < SH; y += 1) {
        const v = ((y + 0.5) / SH * 2 - 1) * SPREAD;
        for (let x = 0; x < SW; x += 1) {
          const u = ((x + 0.5) / SW * 2 - 1) * SPREAD;
          const p = (u + 2) * 0.6;
          const lie = (v + 2) * 0.115 + (noise(p * 2.2, 3.7, k + 9) - 0.5) * 0.05;
          const s = 1 - (u * u + v * v) * 0.72 - Math.abs(noise(p * 3.1, lie * 21, k) - 0.5) * 1.5 - noise(p * 11, lie * 30, k + 5) * 0.34;
          t[y * SW + x] = s < 0 ? 0 : s < 0.09 ? 1 : s < 0.2 ? 2 : 3;
        }
      }
      return t;
    });
  }
  return STAMPS;
}
const TONES = [EDGE, EDGE, PRIMER, METAL];

/*
 * Bare metal where it touched, in the picture's own dots: `d` its bytes, w by
 * h of them, the bottom row first. (a, b) is where, in the view's metres, and
 * (ra, rb) how far each way; `k` which of the scrapes, and which way up.
 */
export function scuff(d, w, h, view, a, b, ra, rb, k) {
  const V = ATLAS[view];
  const X = V.x * w;
  const Y = (1 - V.y - V.h) * h;
  const X2 = X + V.w * w;
  const Y2 = Y + V.h * h;
  const mx = (V.w * w) / (V.u1 - V.u0);
  const my = (V.h * h) / (V.v1 - V.v0);
  const cx = X + (a - V.u0) * mx;
  const cy = Y + (b - V.v0) * my;
  const rx = Math.abs(ra * mx) * SPREAD;
  const ry = Math.abs(rb * my) * SPREAD;
  /* on eights, so that three halvings of it are whole dots too */
  const x0 = Math.floor(Math.max(X, cx - rx) / 8) * 8;
  const y0 = Math.floor(Math.max(Y, cy - ry) / 8) * 8;
  const x1 = Math.min(w, Math.ceil(Math.min(X2, cx + rx) / 8) * 8);
  const y1 = Math.min(h, Math.ceil(Math.min(Y2, cy + ry) / 8) * 8);
  if (x1 - x0 < 8 || y1 - y0 < 8) {
    return null;
  }
  const W = x1 - x0;
  const H = y1 - y0;
  const old = new Uint8Array(W * H * 4);
  const S = stamps()[k % 3];
  const matte = Math.round(SHINE.matte * 255);
  const shiny = Math.round(SHINE.paint * 255);
  const glass = Math.round(0.9 * 255);
  const lamps = Math.round(0.54 * 255);
  const kx = ((k & 4 ? -1 : 1) * SW) / (2 * rx);
  const ky = ((k & 8 ? -1 : 1) * SH) / (2 * ry);
  /* never over the edge of its own view, on to the next one */
  const xa = Math.max(0, Math.ceil(X) - x0);
  const xb = Math.min(W, Math.floor(X2) - x0);
  for (let y = 0; y < H; y += 1) {
    const row = ((y0 + y) * w + x0) * 4;
    old.set(d.subarray(row, row + W * 4), y * W * 4);
    const j = Math.floor((y0 + y + 0.5 - cy) * ky + SH / 2);
    if (j < 0 || j >= SH || y0 + y < Y || y0 + y + 1 > Y2) {
      continue;
    }
    for (let x = xa; x < xb; x += 1) {
      const i = Math.floor((x0 + x + 0.5 - cx) * kx + SW / 2);
      const t = i < 0 || i >= SW ? 0 : S[j * SW + i];
      const o = row + x * 4;
      if (!t || d[o + 3] > glass || d[o + 3] < lamps) {
        continue;
      }
      const c = TONES[t];
      d[o] = c[0];
      d[o + 1] = c[1];
      d[o + 2] = c[2];
      d[o + 3] = t < 3 ? matte : shiny;
    }
  }
  return {
    x: x0, y: y0, w: W, h: H, old,
  };
}

/* A patch of a picture as it is now, by itself. */
function cut(d, w, p) {
  const out = new Uint8Array(p.w * p.h * 4);
  for (let y = 0; y < p.h; y += 1) {
    const o = ((p.y + y) * w + p.x) * 4;
    out.set(d.subarray(o, o + p.w * 4), y * p.w * 4);
  }
  return { data: out, width: p.w, height: p.h };
}

/* And half the size, for the picture's next small copy. */
function halve({ data, width, height }) {
  const W = width >> 1;
  const H = height >> 1;
  const row = width * 4;
  const out = new Uint8Array(W * H * 4);
  let q = 0;
  for (let y = 0; y < H; y += 1) {
    let o = y * 2 * row;
    for (let x = 0; x < W; x += 1) {
      for (let k = 0; k < 4; k += 1) {
        out[q] = (data[o + k] + data[o + k + 4] + data[o + k + row] + data[o + k + row + 4]) >> 2;
        q += 1;
      }
      o += 8;
    }
  }
  return { data: out, width: W, height: H };
}

/* Which views a knock at (x, z) scrapes, and where on each: the side it is on,
 * and the end it is at. */
function facesOf(body, blow) {
  const out = [];
  if (blow.top) {
    /* come down on its roof or its bonnet, and slid along on it */
    return [['top', blow.x, 1, blow.z]];
  }
  const flank = Math.max(Math.abs(blow.iz), Math.abs(blow.z) - 0.4);
  const end = Math.max(Math.abs(blow.ix), blow.x > 0 ? blow.x - body.nose + 0.9 : body.tail + 0.9 - blow.x);
  if (flank > 0.3) {
    out.push([blow.z > 0 ? 'right' : 'left', blow.x, 1]);
  }
  if (end > 0.3) {
    out.push([blow.x > 0 ? 'front' : 'rear', blow.z, 0]);
  }
  return out;
}

/* ------------------------------------------------------------------ */

export class Dents {
  constructor(car) {
    this.car = car;
    this.near = new Shape(car.shapes.shell);
    this.away = null;
    this.ink = null;
    this.parts = {};
    this.blows = [];
    this.patches = [];
    this.post = [];
  }

  /*
   * Its copy made now, on the grid, and not in the middle of a crash. And for
   * the page's first, a crash nobody sees: code that has never run is ten times
   * as slow the first time it does, which would be the first real one.
   */
  ready() {
    this.near.copy();
    facingOf(this.near.base);
    if (!STAMPS) {
      stamps();
      for (let i = 0; i < 12; i += 1) {
        const s = i % 2 ? 1 : -1;
        this.bump({
          x: s * 2, z: i % 4 < 2 ? 1 : -1, nx: -s * 0.8, nz: i % 4 < 2 ? -0.6 : 0.6, hard: 1 + i, scrape: 20,
        });
        halve(cut(this.car.map.image.data, this.car.map.image.width, { x: 0, y: 0, w: 256, h: 64 }));
        if (i % 3 === 2) {
          this.mend();
        }
      }
      this.mend();
      this.post.length = 0;
    }
  }

  get any() {
    return this.blows.length > 0;
  }

  /* Where the parts are: how it is on the shape every one of them shares. */
  has(name) {
    const p = this.near.base.userData.parts;
    return Boolean(p && p[name]);
  }

  /* `hit` { x, z, nx, nz, hard, scrape }, in the car's own metres. What it lets go of,
   * by name: 'wing', 'splitter', 'mirrorR', 'mirrorL'. */
  bump(hit) {
    const { body } = this.car;
    const blow = blowOf(body, hit, this.blows.length + 1);
    this.blows.push(blow);
    const gone = this.loosen(blow);
    const changed = gone.length > 0 || blow.hung;
    if (blow.deep > 0 || changed) {
      this.near.take(blow, this.parts);
      if (this.away) {
        this.away.take(blow, this.parts);
      }
      if (this.ink) {
        this.ink.take(blow, this.parts);
      }
    }
    this.scrape(blow);
    return gone;
  }

  loosen(blow) {
    const gone = [];
    const P = this.parts;
    const drop = (name, at, off) => {
      const now = P[name] || 0;
      if (now === 2 || !this.has(name) || blow.hard < at) {
        return;
      }
      /* what is hanging already goes with less */
      if (blow.hard >= off || (now && blow.hard >= at)) {
        P[name] = 2;
        gone.push(name);
      } else {
        P[name] = blow.z > 0 ? 1 : -1;
        blow.hung = true;
      }
    };
    if (blow.iy < -0.6) {
      /* upside down it is the highest thing on the car, and so it lands first */
      drop('wing', DENT, HANG);
    } else if (blow.ix > 0.55) {
      drop('wing', HANG, OFF);
    } else if (blow.hard > SNAP) {
      /* stopped as dead as that, what stands up at the back breaks its own
       * necks with its own weight */
      drop('wing', SNAP, SNAP * 1.5);
    }
    if (blow.ix < -0.55) {
      drop('splitter', HANG, OFF);
    }
    const m = blow.z > 0 ? 'mirrorR' : 'mirrorL';
    if ((Math.abs(blow.iz) > 0.5 || blow.top) && this.has(m) && Math.abs(blow.x - middleOf(this.near.base, m).at[0]) < 1.15) {
      drop(m, MIRROR, MIRROR);
    }
    return gone;
  }

  /* The paint, if it is wearing its own: a friend's car can be in another's
   * (src/maps/gtring/cars.js dress), and that one has not been hit. */
  scrape(blow) {
    const { car } = this;
    const img = car.map.image;
    if (this.patches.length >= PATCHES || !img || !img.data || car.material.map !== car.map) {
      return;
    }
    const k = clamp((blow.hard - 0.4) / 9, 0, 1);
    const slid = clamp(blow.scrape / 25, 0, 1);
    for (const [view, a, along, b] of facesOf(car.body, blow)) {
      for (let i = 0; i < (k > 0.35 ? 2 : 1); i += 1) {
        const j = noise(blow.n * 3.7 + i * 11, i * 5.3, 9);
        const ra = along ? 0.2 + 0.5 * slid + 0.2 * k : 0.16 + 0.24 * k;
        const rb = 0.045 + 0.05 * k + 0.035 * j;
        const p = scuff(img.data, img.width, img.height, view, a + (j - 0.5) * 0.3, b === undefined ? 0.42 + i * 0.17 + j * 0.13 : b + (i - 0.5) * 0.3, ra, rb, blow.n * 5 + i * 3);
        if (p) {
          this.patches.push(p);
          this.post.push(p);
        }
      }
    }
    this.mail();
  }

  /* The patches go up with the next pictures of the car, one with each so that
   * no one of them is late, from inside the renderer that has it: nobody here
   * has one. */
  mail() {
    const { shell } = this.car;
    if (this.post.length && !shell.userData.mail) {
      shell.userData.mail = true;
      shell.onBeforeRender = (renderer) => {
        shell.onBeforeRender = THREE.Object3D.prototype.onBeforeRender;
        shell.userData.mail = false;
        if (this.post.length) {
          this.send(renderer);
          this.mail();
        }
      };
    }
  }

  send(renderer) {
    const { map } = this.car;
    const { data, width } = map.image;
    /* Asked for a paint that is in the first place already, the renderer
     * leaves the hand where it was, on whatever place it last had: the scrape
     * went into that one's picture, or into none, and was gone. The hand is
     * put on the first place before anything is asked. */
    renderer.state.activeTexture(renderer.getContext().TEXTURE0);
    /* one that has never been drawn goes up whole, its small copies with it */
    renderer.initTexture(map);
    const auto = map.generateMipmaps;
    map.generateMipmaps = false;
    const p = this.post.shift();
    let part = cut(data, width, p);
    for (let half = 0; half < 4; half += 1) {
      const t = new THREE.DataTexture(part.data, part.width, part.height, map.format, map.type);
      renderer.copyTextureToTexture({ x: p.x >> half, y: p.y >> half }, t, map, half);
      part = halve(part);
    }
    map.generateMipmaps = auto;
    /* The renderer still takes the paint to be where it left it, if what it
     * drew last wears it as well: a part that broke off, or the car's own
     * belly. It is not, and the whole car was black for this one picture. To
     * be given the target it already has makes it look again, and that is all
     * it does. */
    renderer.setRenderTarget(renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel());
  }

  /* What to draw it as, near and from far off. */
  shell() {
    return this.near.now;
  }

  far(shape) {
    if (!this.away) {
      this.away = new Shape(shape);
      this.again(this.away);
    }
    return this.away.now;
  }

  /* The line round it (DrawnCar.outline) is this car's own already. */
  line(shape) {
    if (this.ink) {
      this.ink.dispose();
    }
    this.ink = shape ? new Shape(shape) : null;
    if (shape) {
      this.again(this.ink);
    }
    return this.ink ? this.ink.now : null;
  }

  /* A shape that was not there for them has every blow so far. */
  again(shape) {
    for (const b of this.blows) {
      if (b.deep > 0) {
        shape.take(b, {});
      }
    }
    if (Object.keys(this.parts).length) {
      shape.take(null, this.parts);
    }
  }

  mend() {
    if (!this.blows.length) {
      return;
    }
    this.blows.length = 0;
    this.parts = {};
    this.near.mend();
    if (this.away) {
      this.away.mend();
    }
    if (this.ink) {
      this.ink.mend();
    }
    const img = this.car.map.image;
    for (let i = this.patches.length - 1; i >= 0; i -= 1) {
      const p = this.patches[i];
      for (let y = 0; y < p.h; y += 1) {
        img.data.set(p.old.subarray(y * p.w * 4, (y + 1) * p.w * 4), ((p.y + y) * img.width + p.x) * 4);
      }
    }
    this.post = this.patches;
    this.patches = [];
    this.mail();
  }

  dispose() {
    this.near.dispose();
    if (this.away) {
      this.away.dispose();
    }
    if (this.ink) {
      this.ink.dispose();
    }
  }
}
