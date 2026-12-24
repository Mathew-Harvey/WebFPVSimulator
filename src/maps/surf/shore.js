/*
 * shore.js: what stands on a real coast. Houses at the angle they were built
 * at, palms, woods, walls of stone, a crowd along an edge: a coast's own file
 * (./at/) says where, off ./real/, and this says how each is made.
 *
 *   new Shore(coast, B, { low, fine })
 *     house(), palm(), tree(), wall(), rail(), road signs and the rest
 *     draw(kit, low)
 *
 * The kit's own boxes stand square to the world and a village does not, so
 * these are drawn as triangles of their own, filed by square of the map and by
 * colour, which the palette then makes one draw a square. What a quad hits
 * under each is as many square boxes, stepped along it, as it takes.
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
import { clumpBlob } from '../../render/clump.js';
import { crowd } from '../downhill/build.js';
import { rockShape } from '../downhill/nature.js';
import { sweep } from '../downhill/shape.js';
import { rng } from '../northpole/frame.js';
import { DEEP } from './ground.js';
import { KID, roleOf } from './who.js';
import { Cloth } from './cloth.js';

export const CELL = 180;
export const cellAt = (x, z) => `sf${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`;

/*
 * WHAT A SQUARE HAS TWICE: its people and its trees, once as they are and once
 * as they are from across the bay. ./build.js puts the five parts of a square in
 * one mesh in this order, `NEAR` people and trees, then all that has only the
 * one shape, then the far people and trees, so any of the three pictures of it
 * a lens may want is one run of the mesh and one draw.
 */
export const LAYER = {
  folk: '~1', trees: '~2', folkFar: '~3', treesFar: '~4',
};

/* Triangles by square and colour, and by LAYER where there is one. */
class Bins {
  constructor() {
    this.map = new Map();
  }

  of(x, z, m, layer = '') {
    const k = `${cellAt(x, z)}${layer}|${m}`;
    let b = this.map.get(k);
    if (!b) {
      b = {
        chunk: `${cellAt(x, z)}${layer}`, m, pos: [], nor: [],
      };
      this.map.set(k, b);
    }
    return b;
  }

  give(kit) {
    for (const b of this.map.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      kit.begin(0, 0, 0, 0, b.chunk);
      kit.add(b.m, g);
    }
    this.map.clear();
  }
}

/* A place turned: u along it, v across, y up from its foot. */
class Turned {
  constructor(bins, x, y, z, yaw, layer = '') {
    Object.assign(this, {
      bins, x, y, z, c: Math.cos(yaw), s: Math.sin(yaw), layer,
    });
  }

  at(u, y, v) {
    return [this.x + u * this.c - v * this.s, this.y + y, this.z + u * this.s + v * this.c];
  }

  /* a face by its corners, [u, y, v] each, counter clockwise from outside */
  face(m, ...p) {
    const b = this.bins.of(this.x, this.z, m, this.layer);
    const q = p.map((v) => this.at(...v));
    const [a, d, e] = q;
    const n = [
      (d[1] - a[1]) * (e[2] - a[2]) - (d[2] - a[2]) * (e[1] - a[1]),
      (d[2] - a[2]) * (e[0] - a[0]) - (d[0] - a[0]) * (e[2] - a[2]),
      (d[0] - a[0]) * (e[1] - a[1]) - (d[1] - a[1]) * (e[0] - a[0]),
    ];
    const l = Math.hypot(...n) || 1;
    for (let i = 1; i + 1 < q.length; i += 1) {
      b.pos.push(...q[0], ...q[i], ...q[i + 1]);
      for (let k = 0; k < 3; k += 1) {
        b.nor.push(n[0] / l, n[1] / l, n[2] / l);
      }
    }
  }

  /* a box, u0 to u1 by y0 to y1 by v0 to v1, without its bottom */
  box(m, u0, y0, v0, u1, y1, v1, under = false) {
    this.face(m, [u0, y1, v0], [u0, y1, v1], [u1, y1, v1], [u1, y1, v0]);
    this.face(m, [u0, y0, v1], [u1, y0, v1], [u1, y1, v1], [u0, y1, v1]);
    this.face(m, [u1, y0, v0], [u0, y0, v0], [u0, y1, v0], [u1, y1, v0]);
    this.face(m, [u1, y0, v1], [u1, y0, v0], [u1, y1, v0], [u1, y1, v1]);
    this.face(m, [u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0]);
    if (under) {
      this.face(m, [u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1]);
    }
  }

  /* a flat thing on one of the four sides ('+v', '-v', '+u', '-u'), `off`
   * out from it: a from-to along the side, b from-to up it */
  pane(m, side, d, a0, b0, a1, b1, off) {
    const o = d + off;
    if (side === '+v') {
      this.face(m, [a0, b0, o], [a1, b0, o], [a1, b1, o], [a0, b1, o]);
    } else if (side === '-v') {
      this.face(m, [a1, b0, -o], [a0, b0, -o], [a0, b1, -o], [a1, b1, -o]);
    } else if (side === '+u') {
      this.face(m, [o, b0, a1], [o, b0, a0], [o, b1, a0], [o, b1, a1]);
    } else {
      this.face(m, [-o, b0, a0], [-o, b0, a1], [-o, b1, a1], [-o, b1, a0]);
    }
  }
}

/*
 * SOMEBODY SEEN ACROSS THE BAY. The crowd (../downhill/crowd.js) is drawn
 * near the lens and nowhere else, and a beach full of people is what some of
 * these places are from the water. So these are of the ground: round, three
 * hundred triangles each, facing +u with their seat or their feet at nought.
 * A piece is [what of them it is, its line, how thick, how flat]: h(air),
 * s(kin), t(op), l(egs).
 */
const both = (part, pts, rad) => [1, -1].map((q) => [part, pts.map(([x, y, z]) => [x, y, z * q]), rad]);
const HEAD_WIDE = [0.05, 0.072, 0.088];
const HEAD = (x, y) => [['s', [[x - 0.015, y - 0.2, 0], [x, y - 0.09, 0], [x + 0.012, y + 0.02, 0]], HEAD_WIDE], ['h', [[x - 0.05, y - 0.05, 0], [x - 0.022, y + 0.045, 0], [x + 0.005, y + 0.075, 0]], [0.07, 0.098, 0.075]]];
const UP = [...both('s', [[0.02, 0.03, 0.12], [-0.01, 0.4, 0.11], [0, 0.72, 0.085]], [0.042, 0.055, 0.07]), ['l', [[0, 0.56, 0], [0, 0.76, 0], [0, 0.94, 0]], [0.19, 0.175, 0.145], 0.62], ['t', [[0, 0.88, 0], [0.012, 1.12, 0], [0, 1.35, 0], [-0.01, 1.45, 0]], [0.15, 0.165, 0.2, 0.07], 0.58], ...HEAD(0.005, 1.62)];
const ARM = [0.05, 0.04, 0.034];
const POSES = {
  sit: [...both('s', [[0.12, 0.14, 0.1], [0.4, 0.4, 0.13], [0.62, 0.05, 0.12]], [0.08, 0.06, 0.042]), ['l', [[-0.05, 0.1, 0], [0.08, 0.15, 0], [0.22, 0.25, 0]], [0.16, 0.17, 0.14], 0.7], ['t', [[-0.05, 0.14, 0], [-0.09, 0.34, 0], [-0.1, 0.54, 0], [-0.1, 0.64, 0]], [0.145, 0.16, 0.195, 0.07], 0.6], ...both('s', [[-0.1, 0.56, 0.16], [0.1, 0.36, 0.24], [0.36, 0.38, 0.08]], ARM), ...HEAD(-0.06, 0.82)],
  lean: [...both('s', [[0.12, 0.13, 0.09], [0.48, 0.15, 0.13], [0.88, 0.05, 0.15]], [0.08, 0.058, 0.042]), ['l', [[-0.04, 0.1, 0], [0.1, 0.13, 0], [0.24, 0.13, 0]], [0.16, 0.16, 0.14], 0.7], ['t', [[-0.05, 0.12, 0], [-0.17, 0.3, 0], [-0.3, 0.47, 0], [-0.35, 0.56, 0]], [0.145, 0.16, 0.195, 0.07], 0.6], ...both('s', [[-0.31, 0.49, 0.16], [-0.5, 0.26, 0.24], [-0.52, 0.03, 0.22]], ARM), ...HEAD(-0.34, 0.74)],
  stand: [...UP, ...both('s', [[0, 1.37, 0.165], [-0.03, 1.1, 0.235], [0.08, 0.86, 0.22]], ARM)],
  look: [...UP, ['s', [[0, 1.37, 0.165], [0.12, 1.42, 0.3], [0.12, 1.66, 0.11]], ARM], ['s', [[0, 1.37, -0.165], [-0.07, 1.13, -0.3], [0.03, 0.96, -0.15]], ARM]],
  cheer: [...UP, ...both('s', [[0, 1.37, 0.165], [0.02, 1.58, 0.31], [0.05, 1.86, 0.28]], ARM)],
};
const cut = new Map();
/* `far` is that somebody from a hundred metres off, forty triangles: no arms,
 * and each part of them three sided and open where another covers its end. */
function pose(name, low, far = false) {
  const k = `${name}${low}${far}`;
  if (!cut.has(k)) {
    /* the legs are the first skin there is, and the head the last */
    const all = POSES[name];
    const some = far ? all.filter(([part, pts, rad], i) => part !== 's' || i < 2 || rad === HEAD_WIDE) : all;
    cut.set(k, some.map(([part, pts, rad, flat = 1]) => {
      const g = sweep(pts, rad, {
        along: low || far ? 1 : pts.length - 1, round: far ? 3 : (low ? 4 : (part === 't' ? 8 : 5)), caps: far && part !== 'h' ? 0 : 1, flat, hex: 0xffffff,
      }).toNonIndexed();
      /* the ends come to a point, and half of what makes a point is nothing */
      const [p, n] = [g.attributes.position.array, g.attributes.normal.array];
      const out = { part, pos: [], nor: [] };
      for (let i = 0; i < p.length; i += 9) {
        const same = (a, b) => Math.abs(p[i + a] - p[i + b]) + Math.abs(p[i + a + 1] - p[i + b + 1]) + Math.abs(p[i + a + 2] - p[i + b + 2]) < 2e-3;
        if (!same(0, 3) && !same(3, 6) && !same(0, 6)) {
          out.pos.push(...p.slice(i, i + 9));
          out.nor.push(...n.slice(i, i + 9));
        }
      }
      g.dispose();
      return out;
    }));
  }
  return cut.get(k);
}
const TOPS = ['dhWhite', 'dhNavy', 'dhTeal', 'dhOrange', 'dhYellow', 'dhRed', 'dhSkin', 'dhPurple', 'dhLime', 'dhSkinTan'];
const LEGS = ['dhNavy', 'dhSkin', 'dhSkinTan', 'dhIron', 'dhPole', 'dhSkin'];
const HAIR = ['dhIron', 'dhBark', 'dhIron', 'dhCedarDark', 'dhPot', 'dhIron', 'dhPlasterOchre'];
const HATS = ['dhPlasterOchre', 'dhWhite', 'dhPlasterOchre', 'dhNavy', 'dhRed'];
const SKINS = ['dhSkin', 'dhSkinTan', 'dhSkin', 'dhSkinDark'];

/* The paint of a leaf, and the tree and the bush that are of it. */
const GROWS = {
  dhJungle: ['jungle', 'bushjungle'],
  dhJungleLit: ['junglelit', 'bushjungle'],
  dhJungleDeep: ['jungledeep', 'bushjungle'],
  dhPalm: ['junglelit', 'bushjungle'],
  dhGum: ['gum', 'bushgum'],
  dhGorse: ['gum', 'bushgorse'],
  dhGumDeep: ['gum', 'bushgum'],
  dhPlantDark: ['thorn', 'bushgum'],
  dhPine: ['stonepine', 'bushgum'],
  dhPineDeep: ['ironwood', 'bushgum'],
  dhSakura: ['blossom', 'blossom'],
};
/* A cushion no wider than this is a tuft of the ground, and stays one. */
const BUSH = 0.9;

export class Shore {
  constructor(coast, B, { low = false, fine = false, seed = 90210 } = {}) {
    Object.assign(this, {
      coast, B, low, high: fine, R: rng(seed), bins: new Bins(), palms: [], trees: [], cloth: new Cloth(),
    });
    B.cloth = this.cloth;
  }

  turned(x, y, z, yaw, layer = '') {
    return new Turned(this.bins, x, y, z, yaw, layer);
  }

  /* A roof on four legs with a print on it: two slopes, its ridge along x, as
   * the bikes' own is (../downhill/build.js tent), solid and all. */
  tent(x, z, w, d, print, h = 2.4) {
    const { B } = this;
    const y = this.coast.floor(x, z);
    const [x0, x1, z0, z1] = [x - w / 2 - 0.15, x + w / 2 + 0.15, z - d / 2 - 0.15, z + d / 2 + 0.15];
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      const [a, b] = [px + (px < x ? 0.15 : -0.15), pz + (pz < z ? 0.15 : -0.15)];
      B.post('dhMetal', a, b, y - 0.3, y + h, 0.04);
    }
    this.cloth.roof([[x0, y + h, z1], [x0, y + h, z0], [x1, y + h, z0], [x1, y + h, z1]], [[x0, y + h + 0.9, z], [x1, y + h + 0.9, z]], print);
    B.hidden(x0, y + h - 0.35, z0, x1, y + h + 0.6, z1, 'wall', 'tent');
  }

  /* What is sold under one: a cloth to the ground and trays on it. */
  stall(x, z, w, d) {
    const { B } = this;
    const y = this.coast.floor(x, z);
    const [x0, x1, side] = [x - w / 2, x + w / 2, z - d / 2 + 0.3];
    B.box('dhNavy', x0 + 0.3, y - 0.3, side, x1 - 0.3, y + 0.82, side + 0.7, { name: 'stall' });
    B.box('dhTimber', x0 + 0.22, y + 0.82, side - 0.08, x1 - 0.22, y + 0.88, side + 0.78, { solid: false });
    B.dress(() => {
      for (let k = 0; k < 3; k += 1) {
        const c = x0 + 0.55 + k * ((x1 - x0 - 1.7) / 2);
        B.box('dhTimberDark', c, y + 0.88, side + 0.1, c + 0.62, y + 0.98, side + 0.6, { solid: false });
        for (let q = 0; q < 6; q += 1) {
          B.ball(['dhYellow', 'dhOrange', 'dhLime'][k], c + 0.12 + (q % 3) * 0.19, y + 1.0, side + 0.23 + Math.floor(q / 3) * 0.22, 0.09, 0.8);
        }
      }
    });
  }

  /* Solid under something turned: square boxes stepped along it. */
  solid(x, z, w, d, yaw, y0, y1, name = 'house') {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const square = Math.min(Math.abs(c), Math.abs(s)) < 0.06;
    if (square) {
      const [a, b] = Math.abs(c) > 0.5 ? [w, d] : [d, w];
      this.B.hidden(x - a, y0, z - b, x + a, y1, z + b, 'wall', name);
      return;
    }
    const cut = Math.max(1.6, Math.min(w, d) * 0.62);
    const nu = Math.max(1, Math.round(w / cut));
    const nv = Math.max(1, Math.round(d / cut));
    const hu = w / nu;
    const hv = d / nv;
    /* each a little inside what it stands for, so a gap that is seen between
     * two houses is a gap; and never so little that there is one between it and
     * the next, or a quad comes through the wall of a house that is a few
     * degrees off square */
    const [cu, su] = [Math.abs(c), Math.abs(s)];
    const a = Math.max((cu * hu + su * hv) * 0.86, cu > su ? cu * hu : su * hv);
    const b = Math.max((su * hu + cu * hv) * 0.86, cu > su ? cu * hv : su * hu);
    for (let i = 0; i < nu; i += 1) {
      for (let j = 0; j < nv; j += 1) {
        const u = -w + hu * (2 * i + 1);
        const v = -d + hv * (2 * j + 1);
        const px = x + u * c - v * s;
        const pz = z + u * s + v * c;
        this.B.hidden(px - a, y0, pz - b, px + a, y1, pz + b, 'wall', name);
      }
    }
  }

  /*
   * A HOUSE, half `w` along by half `d` across, its bearing `yaw`. `o` is {
   * floors, wall, roof, trim, shut, top: 'gable' | 'hip' | 'flat', pitch,
   * eave, near (its windows have frames), stilts, porch, chimney }.
   */
  house(x, z, w, d, yaw, o = {}) {
    const { R, low } = this;
    if (d > w) {
      return this.house(x, z, d, w, yaw + Math.PI / 2, o);
    }
    const floors = o.floors || (R.chance(0.35) ? 2 : 1);
    const at = [[-w, -d], [w, -d], [w, d], [-w, d], [0, 0]].map(([u, v]) => this.coast.floor(x + u * Math.cos(yaw) - v * Math.sin(yaw), z + u * Math.sin(yaw) + v * Math.cos(yaw)));
    const y = Math.max(...at) * 0.5 + at[4] * 0.5 + (o.stilts || 0);
    const foot = Math.min(...at) - 0.6 - y;
    const T = this.turned(x, y, z, yaw);
    const wall = o.wall || 'dhPlaster';
    const trim = o.trim || 'dhWhite';
    const h = floors * (o.storey || 2.9) + 0.3;
    if (o.stilts) {
      for (const u of [-w + 0.3, 0, w - 0.3]) {
        for (const v of [-d + 0.3, d - 0.3]) {
          T.box('dhTimberDark', u - 0.12, foot, v - 0.12, u + 0.12, 0.1, v + 0.12);
        }
      }
      T.box(wall, -w, 0, -d, w, h, d, true);
    } else {
      T.box(wall, -w, foot, -d, w, h, d);
    }
    const e = o.eave === undefined ? 0.55 : o.eave;
    const roof = o.roof || 'dhTileTerra';
    const top = o.top || 'gable';
    const rise = (o.pitch || 0.5) * d;
    let lip = h;
    if (top === 'flat') {
      T.box(o.trim || wall, -w - 0.12, h, -d - 0.12, w + 0.12, h + 0.5, d + 0.12);
      T.box(roof, -w + 0.25, h + 0.3, -d + 0.25, w - 0.25, h + 0.52, d - 0.25);
    } else {
      const k = (d + e) / d;
      const lo = h - rise * (k - 1);
      lip = lo;
      const inn = top === 'hip' ? Math.min(w - 0.4, d * 0.95) : -e;
      const t = 0.16;
      for (const s of [1, -1]) {
        const v = s * (d + e);
        const f = (m, a, b, c, g) => (s > 0 ? T.face(m, a, b, c, g) : T.face(m, b, a, g, c));
        f(roof, [-w - e, lo + t, v], [w + e, lo + t, v], [w - inn, h + rise + t, 0], [-w + inn, h + rise + t, 0]);
        f(trim, [-w - e, lo, v], [w + e, lo, v], [w + e, lo + t, v], [-w - e, lo + t, v]);
        f('dhTimberDark', [w + e, lo, v], [-w - e, lo, v], [-w - e, h, s * d], [w + e, h, s * d]);
      }
      for (const s of [1, -1]) {
        const u = s * (w + e);
        if (top === 'hip') {
          const p = [[u, lo + t, d + e], [u, lo + t, -d - e], [s * (w - inn), h + rise + t, 0]];
          T.face(roof, ...(s > 0 ? p : [p[1], p[0], p[2]]));
          const q = [[u, lo, d + e], [u, lo, -d - e], [u, lo + t, -d - e], [u, lo + t, d + e]];
          T.face(trim, ...(s > 0 ? q : [q[1], q[0], q[3], q[2]]));
        } else {
          const g = [[s * w, h, d], [s * w, h, -d], [s * w, h + rise, 0]];
          T.face(wall, ...(s > 0 ? g : [g[1], g[0], g[2]]));
          for (const v of [1, -1]) {
            const p = [[u, lo, v * (d + e)], [u, h + rise, 0], [u, h + rise + t, 0], [u, lo + t, v * (d + e)]];
            T.face(trim, ...((s > 0) === (v > 0) ? p : [...p].reverse()));
          }
        }
      }
    }
    if (o.chimney) {
      for (const s of o.chimney > 1 ? [-1, 1] : [1]) {
        T.box(wall, s * (w - 0.9) - 0.45, h, -0.4, s * (w - 0.9) + 0.45, h + rise + 1.1, 0.4);
        T.box('dhPot', s * (w - 0.9) - 0.16, h + rise + 1.1, -0.16, s * (w - 0.9) + 0.16, h + rise + 1.5, 0.16);
      }
    }
    /* windows down the two long sides, a door in the middle of one */
    const n = Math.max(1, Math.round((w * 2) / (o.bay || 3.2)));
    const near = o.near && !low;
    const shut = o.shut;
    for (const side of low && !o.near ? ['-v'] : ['+v', '-v', '+u', '-u']) {
      const along = side[1] === 'v' ? w : d;
      const out = side[1] === 'v' ? d : w;
      const m = side[1] === 'v' ? n : Math.max(1, Math.round((d * 2) / 3.6));
      for (let f = 0; f < floors; f += 1) {
        for (let i = 0; i < m; i += 1) {
          const a = -along + ((i + 0.5) * along * 2) / m;
          const b = 0.95 + f * (o.storey || 2.9);
          if (side === '-v' && f === 0 && i === Math.floor(m / 2)) {
            if (near) {
              T.pane(trim, side, out, a - 0.7, 0, a + 0.7, 2.35, 0.04);
            }
            T.pane(o.door || 'dhCedar', side, out, a - 0.52, 0.02, a + 0.52, 2.2, 0.08);
            continue;
          }
          if (R.chance(o.blank === undefined ? 0.12 : o.blank)) {
            continue;
          }
          const hw = o.pane ? o.pane[0] : 0.62;
          const hh = o.pane ? o.pane[1] : 1.25;
          if (near) {
            T.pane(trim, side, out, a - hw - 0.14, b - 0.14, a + hw + 0.14, b + hh + 0.14, 0.04);
          }
          T.pane(R.chance(o.lit || 0.1) ? 'dhWindowLit' : 'dhWindow', side, out, a - hw, b, a + hw, b + hh, 0.08);
          if (near) {
            T.pane(trim, side, out, a - 0.035, b, a + 0.035, b + hh, 0.1);
            if (shut) {
              T.pane(shut, side, out, a - hw - 0.62, b - 0.05, a - hw - 0.12, b + hh + 0.05, 0.09);
              T.pane(shut, side, out, a + hw + 0.12, b - 0.05, a + hw + 0.62, b + hh + 0.05, 0.09);
            }
          }
        }
      }
    }
    if (o.porch) {
      /* a deck along the front with a roof on posts */
      const p = o.porch;
      T.box('dhTimber', -w, Math.max(foot, -1.2), -d - p, w, 0.06, -d);
      for (let i = 0; i <= 3; i += 1) {
        const u = -w + 0.15 + (i * (w * 2 - 0.3)) / 3;
        T.box(trim, u - 0.07, 0, -d - p + 0.1, u + 0.07, 2.5, -d - p + 0.24);
      }
      T.box(roof, -w - 0.3, 2.5, -d - p - 0.3, w + 0.3, 2.64, -d + 0.05, true);
      const v = -d - p / 2 - 0.12;
      this.solid(x - v * Math.sin(yaw), z + v * Math.cos(yaw), w + 0.2, p / 2 + 0.1, yaw, y + 2.5, y + 2.64, 'porch');
    }
    /* solid in two steps, the upper half as deep, so that the ridge stops a
     * quad and the air over the eaves does not */
    this.solid(x, z, w, d, yaw, y + foot, y + h + (top === 'flat' ? 0.5 : rise * 0.36), 'house');
    if (top !== 'flat') {
      this.solid(x, z, top === 'hip' ? Math.max(0.8, w - d * 0.5) : w, d * 0.5, yaw, y + h + rise * 0.3, y + h + rise * 0.88, 'roof');
      /* and its eaves, where they are out far enough to be flown into: less of
       * them where it stands askew, since what is stepped along it sticks out */
      if (e > 0.6) {
        const by = e * (Math.min(Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))) < 0.06 ? 0.85 : 0.5);
        this.solid(x, z, w + by, d + by, yaw, y + lip, y + h + 0.05, 'eave');
      }
    }
    if (o.chimney) {
      for (const s of o.chimney > 1 ? [-1, 1] : [1]) {
        const [cx, cz] = [x + s * (w - 0.9) * Math.cos(yaw), z + s * (w - 0.9) * Math.sin(yaw)];
        this.B.hidden(cx - 0.42, y + h, cz - 0.42, cx + 0.42, y + h + rise + 1.4, cz + 0.42, 'wall', 'chimney');
      }
    }
    return { y, h: h + (top === 'flat' ? 0.5 : rise) };
  }

  /* A palm: the lean of its trunk and the way it leans are its own. */
  palm(x, z, h, near = false, y = this.coast.floor(x, z)) {
    const { R } = this;
    const a = R.range(0, Math.PI * 2);
    const k = R.range(0.06, 0.28) * h;
    const p = {
      x, y: y - 0.3, z, h, a, k, near, spin: R.range(0, 6.28), deep: R.chance(0.4),
    };
    this.palms.push(p);
    this.B.cap('dhPalmTrunk', [x, y - 0.3, z], [x + Math.cos(a) * k * 0.3, y + h * 0.55, z + Math.sin(a) * k * 0.3], 0.24, { draw: false });
    this.B.cap('dhPalmTrunk', [x + Math.cos(a) * k * 0.3, y + h * 0.55, z + Math.sin(a) * k * 0.3], [x + Math.cos(a) * k, y + h, z + Math.sin(a) * k], 0.24, { draw: false });
    return p;
  }

  /*
   * WHAT HAS LEAVES IS DRAWN IN LEAVES, by the bikes' own hand (../downhill/
   * real/forest.js), and is a list here: true when this was of a paint that
   * has a tree or a bush to go with it. `r` is how far its crown reaches.
   */
  leaves(x, y, z, r, h, leaf, bush, seed, grows) {
    const kind = grows || (GROWS[leaf[0]] || [])[bush ? 1 : 0];
    if (!kind) {
      return false;
    }
    this.B.woods = this.B.woods || [];
    this.B.woods.push({
      kind, x, y, z, h, r: r * (bush ? 1.3 : 1.12), spin: seed * 6.28318,
    });
    return true;
  }

  /*
   * A tree of clumps. `kind` is { leaf: [lit, deep], trunk, spread, bare (how
   * much of it is trunk), clumps, flat, lump (how big each is), out (how far
   * from the middle they are set) }.
   */
  tree(x, z, h, kind, near = false, y = this.coast.floor(x, z)) {
    const seed = this.R.range(0, 1);
    const r = h * (kind.spread || 0.34);
    if (!this.leaves(x, y - 0.1, z, r, h, kind.leaf, kind.bare < 0.06, seed, kind.grows)) {
      this.trees.push({
        x, y: y - 0.3, z, h, kind, near, seed,
      });
    }
    const foot = h * (kind.bare === undefined ? 0.3 : kind.bare);
    this.B.cap('dhBark', [x, y - 0.5, z], [x, y + foot + r * 0.4, z], 0.14 + h * 0.016, { draw: false });
    this.B.cap('dhBark', [x, y + foot + r * 0.62, z], [x, y + Math.max(foot + r * 0.64, h - r * 0.62), z], r * 0.62, { draw: false });
  }

  /* A wall of stone along `pts`, up and down with the ground. */
  wall(pts, h = 1.1, t = 0.35, m = 'dhStoneDark', cap = null) {
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const l = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(l / 9));
      for (let k = 0; k < n; k += 1) {
        const x0 = ax + ((bx - ax) * k) / n;
        const z0 = az + ((bz - az) * k) / n;
        const x1 = ax + ((bx - ax) * (k + 1)) / n;
        const z1 = az + ((bz - az) * (k + 1)) / n;
        const y0 = this.coast.floor(x0, z0);
        const y1 = this.coast.floor(x1, z1);
        if (y0 < 0.4 || y1 < 0.4) {
          continue;
        }
        const T = this.turned((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(z1 - z0, x1 - x0));
        const u = l / n / 2 + 0.05;
        const f = [y0 - 0.7, y1 - 0.7];
        const g = [y0 + h, y1 + h];
        /* The stones along the top are knocked off at their edges, as the solid
         * is (two rods, one over the other): square ones were drawn a hand's
         * breadth out past it, and a quad went through the corner of them. */
        const w = t * 0.5;
        const e = [g[0] - w, g[1] - w];
        const top = cap || m;
        T.face(m, [-u, f[0], t], [u, f[1], t], [u, e[1], t], [-u, e[0], t]);
        T.face(m, [u, f[1], -t], [-u, f[0], -t], [-u, e[0], -t], [u, e[1], -t]);
        T.face(top, [-u, e[0], t], [u, e[1], t], [u, g[1], w], [-u, g[0], w]);
        T.face(top, [u, e[1], -t], [-u, e[0], -t], [-u, g[0], -w], [u, g[1], -w]);
        T.face(top, [-u, g[0], -w], [-u, g[0], w], [u, g[1], w], [u, g[1], -w]);
        if (k === 0 && i === 0) {
          T.face(m, [-u, f[0], -t], [-u, f[0], t], [-u, e[0], t], [-u, e[0], -t]);
          T.face(top, [-u, e[0], -t], [-u, e[0], t], [-u, g[0], w], [-u, g[0], -w]);
        }
        if (k === n - 1 && i === pts.length - 2) {
          T.face(m, [u, f[1], t], [u, f[1], -t], [u, e[1], -t], [u, e[1], t]);
          T.face(top, [u, e[1], t], [u, e[1], -t], [u, g[1], -w], [u, g[1], w]);
        }
        this.B.cap(m, [x0, y0 + h - t, z0], [x1, y1 + h - t, z1], t, { draw: false });
        if (h > t * 3) {
          this.B.cap(m, [x0, y0 + t * 0.6, z0], [x1, y1 + t * 0.6, z1], t, { draw: false });
        }
      }
    }
  }

  /* A crowd `rows` deep from a to b, looking the way the land falls. */
  rail(a, b, rows, opts = {}) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(l / 7));
    const [dx, dz] = this.coast.down((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 9);
    const nx = -(b[1] - a[1]) / l;
    const nz = (b[0] - a[0]) / l;
    const s = opts.back || (nx * dx + nz * dz > 0 ? -1 : 1);
    for (let i = 0; i < n; i += 1) {
      const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      const q = [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n];
      crowd(this.B, this.R, this.coast, p, q, rows, [nx * s, nz * s], opts);
    }
  }

  /*
   * Somebody on the shore: `name` one of POSES, facing `yaw` (radians from +x
   * toward +z), and solid. `o` is { y, tops, legs, hats, cold } where a place has its
   * own, and `far` for one nobody gets close to.
   */
  folk(x, z, yaw, name = 'stand', o = {}) {
    const { R, low } = this;
    const y = o.y === undefined ? this.coast.floor(x, z) : o.y;
    const paint = {
      h: R.pick(HAIR), s: R.pick(SKINS), t: R.pick(o.tops || TOPS), l: R.pick(o.legs || LEGS),
    };
    const k = R.range(0.92, 1.08);
    const c = Math.cos(yaw) * k;
    const s = Math.sin(yaw) * k;
    const lay = (all, layer) => all.forEach((g, n) => {
      /* the last skin of a pose is a face: the rest are arms, which have
       * sleeves on where it is `cold` */
      const arm = o.cold && g.part === 's' && all.slice(n + 1).some((q) => q.part === 's');
      const b = this.bins.of(x, z, paint[arm ? 't' : g.part], layer);
      const P = g.pos;
      const Q = g.nor;
      for (let i = 0; i < P.length; i += 3) {
        const px = P[i];
        const pz = P[i + 2];
        b.pos.push(x + px * c - pz * s, y + P[i + 1] * k, z + px * s + pz * c);
        const nx = Q[i];
        const nz = Q[i + 2];
        b.nor.push((nx * c - nz * s) / k, Q[i + 1], (nx * s + nz * c) / k);
      }
    });
    lay(pose(name, low || Boolean(o.far)), LAYER.folk);
    const h = name === 'sit' || name === 'lean' ? 0.9 : 1.7;
    if (R.chance(o.hats === undefined ? 0.35 : o.hats)) {
      /* a hat with a brim, which is most of what is seen of them from above */
      const T = this.turned(x, y, z, yaw, LAYER.folk);
      const [u, v] = name === 'sit' ? [-0.07, 0.86] : (name === 'lean' ? [-0.35, 0.78] : [0, 1.67]);
      const m = R.pick(HATS);
      /* from a way off it is what colour the top of them is */
      paint.h = m;
      const ring = (r, q) => Array.from({ length: 7 }, (_, i) => [(u + Math.cos(i * -0.8976) * r) * k, (v + q) * k, Math.sin(i * -0.8976) * r * k]);
      const [a, b, c1] = [ring(0.22, -0.02), ring(0.115, 0.01), ring(0.085, 0.11)];
      for (let i = 0; i < 7; i += 1) {
        const j = (i + 1) % 7;
        T.face(m, a[i], a[j], b[j], b[i]);
        T.face(m, a[j], a[i], b[i], b[j]);
        T.face(m, b[i], b[j], c1[j], c1[i]);
      }
      T.face(m, ...c1);
    }
    lay(pose(name, low, true), LAYER.folkFar);
    /* near the lens they are not of the ground at all (./folk.js), and what is
     * left of this one there is its shadow: who they are goes by what they were
     * asked to be doing */
    const role = roleOf(x, z, name);
    this.B.ashore = this.B.ashore || [];
    this.B.ashore.push({
      x, y, z, yaw, role, size: k, cheer: name === 'cheer', square: cellAt(x, z),
    });
    this.B.cold = this.B.cold || Boolean(o.cold);
    this.B.hidden(x - 0.26, y - 0.2, z - 0.26, x + 0.26, y + (role === KID ? 1.2 : h) * k, z + 0.26, 'wall', 'person');
  }

  /* A parked car, its nose toward `yaw`: `van` for one with a roof you could
   * carry boards on. */
  car(x, z, yaw, m = 'dhWhite', van = false) {
    const y = this.coast.floor(x, z);
    const T = this.turned(x, y, z, yaw);
    const [l, w] = van ? [2.35, 0.95] : [2.05, 0.86];
    const waist = van ? 1.05 : 0.86;
    const top = van ? 2.0 : 1.42;
    T.box(m, -l, 0.3, -w, l, waist, w);
    /* the glass house: raked at the nose, and less so at the tail */
    const a0 = -l + (van ? 0.06 : 0.35);
    const a1 = -l + (van ? 0.16 : 0.75);
    const b0 = l - (van ? 0.75 : 1.05);
    const b1 = l - (van ? 1.25 : 1.75);
    const n = w - 0.05;
    const q = w - 0.18;
    T.face('dhWindow', [a0, waist, n], [b0, waist, n], [b1, top, q], [a1, top, q]);
    T.face('dhWindow', [b0, waist, -n], [a0, waist, -n], [a1, top, -q], [b1, top, -q]);
    T.face('dhWindow', [b0, waist, n], [b0, waist, -n], [b1, top, -q], [b1, top, q]);
    T.face(van ? m : 'dhWindow', [a0, waist, -n], [a0, waist, n], [a1, top, q], [a1, top, -q]);
    T.box(m, a1 - 0.05, top - 0.02, -q - 0.04, b1 + 0.06, top + 0.08, q + 0.04);
    for (const s of [-1, 1]) {
      for (const u of [(a0 + b0) / 2 - 0.05, van ? a0 + 0.5 : a0 + 0.3]) {
        const k = s * (n - 0.02);
        const j = s * (q + 0.02);
        const p = [[u, waist, k], [u + 0.12, waist, k], [u + 0.12, top, j], [u, top, j]];
        T.face(m, ...(s > 0 ? p : p.reverse()));
      }
      T.pane('dhIron', s > 0 ? '+v' : '-v', w, -l, 0.24, l, 0.42, 0.02);
    }
    T.pane('dhYellow', '+u', l, -w + 0.1, 0.58, -w + 0.4, 0.76, 0.02);
    T.pane('dhYellow', '+u', l, w - 0.4, 0.58, w - 0.1, 0.76, 0.02);
    T.pane('dhRed', '-u', l, -w + 0.06, 0.6, -w + 0.3, 0.78, 0.02);
    T.pane('dhRed', '-u', l, w - 0.3, 0.6, w - 0.06, 0.78, 0.02);
    const sides = this.low ? 6 : 12;
    for (const u of [-l + 0.72, l - 0.72]) {
      for (const s of [-1, 1]) {
        const v = s * (w + 0.03);
        const rim = Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * Math.PI * 2 * s;
          return [u + Math.cos(a) * 0.34, 0.34 + Math.sin(a) * 0.34, v];
        });
        T.face('dhIron', ...rim);
        T.face('dhMetal', ...rim.map(([a, b]) => [u + (a - u) * 0.5, 0.34 + (b - 0.34) * 0.5, v + s * 0.02]));
      }
    }
    this.solid(x, z, l, w, yaw, y, y + top, 'car');
    return { T, top };
  }

  /*
   * PLACES FOR `n` of something, picked by `ok(x, z, y)` in a box, and no two
   * nearer than `gap`: [[x, z, y], ...].
   */
  scatter(n, [x0, x1, z0, z1], gap, ok) {
    const { R } = this;
    const out = [];
    const cells = new Set();
    for (let i = 0; i < n * 24 && out.length < n; i += 1) {
      const x = R.range(x0, x1);
      const z = R.range(z0, z1);
      const a = Math.floor(x / gap);
      const b = Math.floor(z / gap);
      let near = false;
      for (let p = -1; p <= 1 && !near; p += 1) {
        for (let q = -1; q <= 1 && !near; q += 1) {
          near = cells.has(`${a + p},${b + q}`);
        }
      }
      if (near) {
        continue;
      }
      const y = this.coast.floor(x, z);
      if (y > DEEP + 1 && ok(x, z, y)) {
        cells.add(`${a},${b}`);
        out.push([x, z, y]);
      }
    }
    return out;
  }

  /* ---------------------------------------------------------------- */

  drawPalms(low, far = false) {
    const { bins } = this;
    const layer = far ? LAYER.treesFar : LAYER.trees;
    for (const p of this.palms) {
      const near = p.near && !low && !far;
      const c = Math.cos(p.a);
      const s = Math.sin(p.a);
      const mid = (t) => [p.x + c * p.k * t * t, p.y + (p.h + 0.3) * t, p.z + s * p.k * t * t];
      const b = bins.of(p.x, p.z, 'dhPalmTrunk', layer);
      const segs = near ? 6 : (far ? 2 : 3);
      const sides = near ? 7 : (far ? 3 : 4);
      const ring = (t, i) => {
        const a = (i / sides) * Math.PI * 2;
        const r = 0.24 * (1 - 0.45 * t) + (t < 0.1 ? 0.14 * (1 - t * 10) : 0);
        const m = mid(t);
        return [[m[0] + Math.cos(a) * r, m[1], m[2] + Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)]];
      };
      for (let k = 0; k < segs; k += 1) {
        for (let i = 0; i < sides; i += 1) {
          const q = [ring(k / segs, i), ring((k + 1) / segs, i), ring((k + 1) / segs, i + 1), ring(k / segs, i + 1)];
          for (const o of [0, 1, 2, 0, 2, 3]) {
            b.pos.push(...q[o][0]);
            b.nor.push(...q[o][1]);
          }
        }
      }
      const top = mid(1);
      const n = near ? 15 : (low || far ? 7 : 11);
      const cuts = near ? 13 : (low || far ? (low && far ? 1 : 2) : 8);
      /* by the lens a frond is leaflets, one sharp face each with sky between
       * them: the same faces that were half as many wide ones */
      const comb = cuts > 2;
      const len = 2 + p.h * 0.17;
      for (let i = 0; i < n; i += 1) {
        const a = p.spin + (i / n) * Math.PI * 2 * 1.618 * 1.02;
        const up = 0.85 - (i / n) * 1.35;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const L = len * (0.9 + 0.2 * ((i * 7) % 5) * 0.25);
        /* a rib that goes out, up a little and over */
        const rib = (t) => [t * L * (1 - 0.18 * t), up * t * L * 0.62 - t * t * L * (0.62 + 0.12 * (1 - up))];
        const q = bins.of(p.x, p.z, (i + (p.deep ? 1 : 0)) % 3 ? 'dhPalm' : 'dhPalmDeep', layer);
        const wide = (t) => (0.12 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) ** 0.8) * (0.5 + p.h * 0.035);
        const pt = (t, side, w) => {
          const [o, y] = rib(t);
          return [top[0] + ca * o - sa * side * w, top[1] + y - w * 0.55, top[2] + sa * o + ca * side * w];
        };
        const put = (tri, ny) => {
          for (const v of tri) {
            q.pos.push(...v);
            /* shaded as one round head, not leaf by leaf */
            const nx = v[0] - top[0];
            const nz = v[2] - top[2];
            const y = ny * (1.1 + 0.3 * (v[1] - top[1]));
            const l = Math.hypot(nx * 0.7, y, nz * 0.7) || 1;
            q.nor.push((nx * 0.7) / l, y / l, (nz * 0.7) / l);
          }
        };
        for (let k = 0; k < cuts; k += 1) {
          const t0 = k / cuts;
          const t1 = (k + 1) / cuts;
          for (const side of comb ? [1, -1] : []) {
            const r0 = pt(t0, side, 0);
            const r1 = pt(t0 + (t1 - t0) * 1.05, side, 0);
            const w = wide(t0 + 0.05) * (1.12 + 0.12 * ((k * 5 + i) % 3)) * (k === cuts - 1 ? 0.5 : 1);
            const e = pt(Math.min(1.06, t0 + 0.13 + 0.05 * (1 - t0)), side, w);
            const f = side > 0 ? [r0, e, r1] : [r0, r1, e];
            put(f, 1);
            put([f[0], f[2], f[1]], -0.7);
          }
          for (const side of comb ? [] : [1, -1]) {
            /* leaflets: each cut swept back to a point past the next */
            const r0 = pt(t0, side, 0);
            const r1 = pt(t1, side, 0);
            const e0 = pt(t0 + (t1 - t0) * 0.35, side, wide(t0 + 0.02));
            const e1 = pt(Math.min(1, t1 + (t1 - t0) * 0.55), side, wide(t1) * (k === cuts - 1 ? 0.2 : 1));
            const f = side > 0 ? [[r0, e0, r1], [r1, e0, e1]] : [[r0, r1, e0], [r1, e1, e0]];
            for (const t of f) {
              put(t, 1);
              if (!low) {
                put([t[0], t[2], t[1]], -0.7);
              }
            }
          }
        }
      }
    }
  }

  drawTrees(low, off = false) {
    const { bins } = this;
    const layer = off ? LAYER.treesFar : LAYER.trees;
    /* a clump from across the bay is a ball of twenty faces, a little bigger,
     * because a ball with fewer sides has less in it */
    const far = new THREE.IcosahedronGeometry(off ? 1.1 : 1, off ? 0 : 1);
    for (const t of this.trees) {
      const k = t.kind;
      const near = t.near && !low;
      const r = t.h * (k.spread || 0.34);
      const bare = t.h * (k.bare === undefined ? 0.3 : k.bare);
      const mid = [t.x, t.y + (bare + t.h) / 2, t.z];
      const high = (t.h - bare) / 2;
      const trunk = bins.of(t.x, t.z, k.trunk || 'dhBark', layer);
      const sides = off ? 3 : (near ? 7 : 4);
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const b = ((i + 1) / sides) * Math.PI * 2;
        const w = 0.1 + t.h * 0.018;
        const y1 = t.y + bare + high * 0.7;
        const q = [[a, t.y, w], [a, y1, w * 0.5], [b, y1, w * 0.5], [b, t.y, w]];
        for (const o of [0, 1, 2, 0, 2, 3]) {
          const [e, y, u] = q[o];
          trunk.pos.push(t.x + Math.cos(e) * u, y, t.z + Math.sin(e) * u);
          trunk.nor.push(Math.cos(e), 0, Math.sin(e));
        }
      }
      const n = near ? (k.clumps || 6) : (low ? 1 : Math.min(3, k.clumps || 3));
      for (let i = 0; i < n; i += 1) {
        const a = t.seed * 6.28 + i * 2.4;
        const up = n === 1 ? 0 : (i / (n - 1)) * 1.3 - 0.62;
        const out = n === 1 ? 0 : r * (k.out || 0.55) * Math.sqrt(Math.max(0, 1 - up * up));
        const c = [mid[0] + Math.cos(a) * out, mid[1] + up * high * 0.66, mid[2] + Math.sin(a) * out];
        const s = n === 1 ? r : r * (((near && k.lump) || 0.62) + 0.14 * ((i * 3) % 4) * 0.33);
        const sy = n === 1 ? high : Math.min(high, s * (k.flat || 0.86));
        const src = (near && !off ? clumpBlob(Math.floor(t.seed * 97 + i * 3) % 8) : far);
        const p = src.attributes.position;
        const ix = src.index;
        const q = bins.of(t.x, t.z, k.leaf[(i + (t.seed > 0.6 ? 1 : 0)) % 3 === 1 ? 1 : 0], layer);
        const cs = Math.cos(a * 1.7);
        const sn = Math.sin(a * 1.7);
        const count = ix ? ix.count : p.count;
        for (let v = 0; v < count; v += 1) {
          const o = ix ? ix.getX(v) : v;
          const x = p.getX(o);
          const y = p.getY(o);
          const z = p.getZ(o);
          const lump = near && !off ? 1 : 1 + 0.13 * Math.sin(x * 5 + t.seed * 40) * Math.sin(z * 5 + y * 4 + i);
          const wx = c[0] + (x * cs - z * sn) * s * lump;
          const wy = c[1] + y * sy * lump;
          const wz = c[2] + (x * sn + z * cs) * s * lump;
          q.pos.push(wx, wy, wz);
          /* one round mass, so the light falls on the tree */
          const nx = (wx - mid[0]) / r;
          const ny = (wy - mid[1]) / high + 0.12;
          const nz = (wz - mid[2]) / r;
          const l = Math.hypot(nx, ny, nz) || 1;
          q.nor.push(nx / l, ny / l, nz / l);
        }
      }
    }
    far.dispose();
  }

  draw(kit, low) {
    for (const far of [false, true]) {
      this.drawPalms(low, far);
      this.drawTrees(low, far);
    }
    this.bins.give(kit);
  }
}

/* ------------------------------------------------------------------ */
/* Cliffs                                                              */
/* ------------------------------------------------------------------ */

/*
 * THE LINE A HEIGHT MAKES. `g(x, z)` over the box, looked at every `st`
 * metres, cut where it is nought: lists of [x, z], each the way that has the
 * low ground on the side strata() calls out.
 */
export function contour(g, [x0, x1, z0, z1], st) {
  const nx = Math.floor((x1 - x0) / st) + 1;
  const nz = Math.floor((z1 - z0) / st) + 1;
  const V = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      V[j * nx + i] = g(x0 + i * st, z0 + j * st) || 1e-6;
    }
  }
  const at = new Map();
  const next = new Map();
  const cross = (i, j, p, q, key) => {
    const a = V[j * nx + i];
    const b = V[q * nx + p];
    if (a > 0 === b > 0) {
      return null;
    }
    const t = a / (a - b);
    at.set(key, [x0 + (i + (p - i) * t) * st, z0 + (j + (q - j) * t) * st]);
    return key;
  };
  for (let j = 0; j + 1 < nz; j += 1) {
    for (let i = 0; i + 1 < nx; i += 1) {
      const e = [
        cross(i, j, i + 1, j, (j * nx + i) * 2), cross(i + 1, j, i + 1, j + 1, (j * nx + i + 1) * 2 + 1),
        cross(i, j + 1, i + 1, j + 1, ((j + 1) * nx + i) * 2), cross(i, j, i, j + 1, (j * nx + i) * 2 + 1),
      ].filter((k) => k !== null);
      for (let k = 0; k + 1 < e.length; k += 2) {
        const [p, q] = [at.get(e[k]), at.get(e[k + 1])];
        /* the high ground lies against (dz, -dx) */
        let up = 0;
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const v = V[(j + b) * nx + i + a];
          up += v * ((x0 + (i + a) * st - p[0]) * (q[1] - p[1]) - (z0 + (j + b) * st - p[1]) * (q[0] - p[0]));
        }
        const [s, t] = up < 0 ? [e[k], e[k + 1]] : [e[k + 1], e[k]];
        next.set(s, t);
      }
    }
  }
  const ends = new Set(next.values());
  const out = [];
  for (const pass of [0, 1]) {
    for (const k of [...next.keys()]) {
      if (!next.has(k) || (pass === 0 && ends.has(k))) {
        continue;
      }
      const line = [at.get(k)];
      let q = k;
      while (next.has(q)) {
        const r = next.get(q);
        next.delete(q);
        line.push(at.get(r));
        q = r;
      }
      out.push(line);
    }
  }
  return out;
}

/* How far each corner of a grid is from the lines, up to `most`. */
export function offLine(g, lines, most) {
  const D = new Float32Array(g.nx * g.nz).fill(most);
  for (const line of lines) {
    for (let k = 0; k + 1 < line.length; k += 1) {
      const [ax, az] = line[k];
      const [bx, bz] = line[k + 1];
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx) - most - g.x0) / g.step));
      const i1 = Math.min(g.nx - 1, Math.floor((Math.max(ax, bx) + most - g.x0) / g.step));
      const j0 = Math.max(0, Math.ceil((Math.min(az, bz) - most - g.z0) / g.step));
      const j1 = Math.min(g.nz - 1, Math.floor((Math.max(az, bz) + most - g.z0) / g.step));
      const l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      for (let j = j0; j <= j1; j += 1) {
        for (let i = i0; i <= i1; i += 1) {
          const x = g.x0 + i * g.step;
          const z = g.z0 + j * g.step;
          const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
          const d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
          const o = j * g.nx + i;
          if (d < D[o]) {
            D[o] = d;
          }
        }
      }
    }
  }
  return D;
}

/* A flat face through `pts`, the side toward `way` its front. */
function plate(b, pts, way) {
  const [a, d, e] = pts;
  const n = [
    (d[1] - a[1]) * (e[2] - a[2]) - (d[2] - a[2]) * (e[1] - a[1]),
    (d[2] - a[2]) * (e[0] - a[0]) - (d[0] - a[0]) * (e[2] - a[2]),
    (d[0] - a[0]) * (e[1] - a[1]) - (d[1] - a[1]) * (e[0] - a[0]),
  ];
  const s = n[0] * way[0] + n[1] * way[1] + n[2] * way[2] < 0 ? -1 : 1;
  const l = (Math.hypot(...n) || 1) * s;
  for (let i = 1; i + 1 < pts.length; i += 1) {
    const t = s > 0 ? [a, pts[i], pts[i + 1]] : [a, pts[i + 1], pts[i]];
    for (const p of t) {
      b.pos.push(p[0], p[1], p[2]);
      b.nor.push(n[0] / l, n[1] / l, n[2] / l);
    }
  }
}

/*
 * A CLIFF IN BEDS. A grid of heights cannot hold a face that is sheer, so one
 * is built, in front of a step in the ground: block by block along `line`, and
 * up each block its beds of rock, the hard ones out over the soft. Every joint
 * and ledge is an edge, so the pen finds them all.
 *
 * `o` is { beds: [{ y0, y1, out, m, lid }], foot(x, z), top(x, z), wide: [lo,
 * hi], deep, jut (how far one block stands out from the next), sway (and how
 * far a run of them does), lean (how far back it goes a metre up), lid (what
 * the top is), keep(x, z), warp(x, z) (how much the beds rise and fall), bite(x,
 * z) (how far it is eaten back there, metres) }. Returns its blocks: { x, z, nx,
 * nz, out, y0, y1, w, yaw }.
 */
export function strata(S, line, o) {
  const { R } = S;
  const deep = o.deep || 6;
  const V = [line[0]];
  let want = R.range(...o.wide);
  let gone = 0;
  for (let k = 0; k + 1 < line.length; k += 1) {
    const [ax, az] = line[k];
    const [bx, bz] = line[k + 1];
    const l = Math.hypot(bx - ax, bz - az);
    while (gone + l >= want) {
      const t = (want - gone) / l;
      V.push([ax + (bx - ax) * t, az + (bz - az) * t]);
      want += R.range(...o.wide);
    }
    gone += l;
  }
  V.push(line[line.length - 1]);
  const made = [];
  let along = 0;
  for (let k = 0; k + 1 < V.length; k += 1) {
    const [a, b] = [V[k], V[k + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    along += l;
    const x = (a[0] + b[0]) / 2;
    const z = (a[1] + b[1]) / 2;
    const jut = R.range(0, o.jut || 0) + (o.sway || 0) * Math.sin(along * 0.11) * Math.sin(along * 0.037 + 1);
    const nip = R.range(-0.3, 0.3);
    if (l < 0.4 || (o.keep && !o.keep(x, z))) {
      made.push(null);
      continue;
    }
    const tx = (b[0] - a[0]) / l;
    const tz = (b[1] - a[1]) / l;
    const foot = Math.min(o.foot(a[0], a[1]), o.foot(b[0], b[1])) - 1.4;
    const top = o.top(x, z);
    const beds = [];
    const up = (o.warp ? o.warp(x, z) : 0) + (nip > 0.22 ? 0.4 : 0);
    const bite = o.bite ? o.bite(x, z) : 0;
    for (const q of o.beds) {
      const y0 = Math.max(foot, q.y0 + up);
      const y1 = Math.min(top, q.y1 + up);
      if (y1 - y0 > 0.25) {
        beds.push({
          ...q, m: bite > 1.5 ? o.dark || q.m : q.m, y0, y1, out: q.out + jut + R.range(-0.18, 0.18) - (R.chance(0.09) ? 1 : 0) - (o.lean || 0) * (y0 - foot) - bite,
        });
      }
    }
    made.push({
      a, b, x, z, nx: tz, nz: -tx, tx, tz, y0: foot, y1: beds.length ? beds[beds.length - 1].y1 : foot, beds, w: l, yaw: Math.atan2(tz, tx),
    });
  }
  const give = [];
  made.forEach((p, k) => {
    if (!p || !p.beds.length) {
      return;
    }
    const at = (e, u, y) => [e[0] + p.nx * u, y, e[1] + p.nz * u];
    let sum = 0;
    let tall = 0;
    p.beds.forEach((q, i) => {
      const bin = S.bins.of(p.x, p.z, q.m);
      plate(bin, [at(p.a, q.out, q.y0), at(p.b, q.out, q.y0), at(p.b, q.out, q.y1), at(p.a, q.out, q.y1)], [p.nx, 0, p.nz]);
      const over = p.beds[i + 1];
      const back = over ? over.out - 0.3 : -deep;
      if (!over || over.out < q.out - 0.04) {
        plate(S.bins.of(p.x, p.z, over ? q.lid || q.m : o.lid || q.lid || q.m), [at(p.a, q.out, q.y1), at(p.b, q.out, q.y1), at(p.b, back, q.y1), at(p.a, back, q.y1)], [0, 1, 0]);
      }
      const under = p.beds[i - 1];
      if (under && under.out < q.out - 0.04) {
        plate(bin, [at(p.a, q.out, q.y0), at(p.b, q.out, q.y0), at(p.b, under.out - 0.3, q.y0), at(p.a, under.out - 0.3, q.y0)], [0, -1, 0]);
      }
      /* a side, where the next block does not stand against it */
      for (const s of [-1, 1]) {
        const o2 = made[k + s];
        const e = s < 0 ? p.a : p.b;
        if (o2) {
          const bend = (p.nx * o2.tx + p.nz * o2.tz) * s;
          const m = o2.beds.find((v) => v.y0 <= q.y0 + 0.5 && v.y1 >= q.y1 - 0.5);
          if (m && m.out >= q.out - 0.02 && bend > -0.02) {
            continue;
          }
        }
        plate(bin, [at(e, q.out, q.y0), at(e, -deep, q.y0), at(e, -deep, q.y1), at(e, q.out, q.y1)], [p.tx * s, 0, p.tz * s]);
      }
      sum += q.out * (q.y1 - q.y0);
      tall += q.y1 - q.y0;
    });
    const out = sum / tall;
/* solid: the ground is behind it, so a row of boxes along the face */
    const n = Math.max(1, Math.round(p.w / 3.4));
    const hw = p.w / n / 2;
    const steps = [];
    for (const q of p.beds) {
      const s = steps[steps.length - 1];
      if (s && q.y0 - s.y1 < 0.1 && Math.abs(q.out - s.out) < 0.7) {
        s.y1 = q.y1;
      } else {
        steps.push({ y0: q.y0, y1: q.y1, out: q.out });
      }
    }
    for (const q of steps) {
      const thick = Math.min(q.out + deep, 4.6);
      if (thick < 0.4) {
        continue;
      }
      const ex = (Math.abs(p.tx) * hw + Math.abs(p.nx) * (thick / 2)) * 0.94;
      const ez = (Math.abs(p.tz) * hw + Math.abs(p.nz) * (thick / 2)) * 0.94;
      for (let i = 0; i < n; i += 1) {
        const u = -p.w / 2 + hw * (2 * i + 1);
        /* one askew has its corners out past the face it stands for: half as
         * far again back in, so what is seen to be open beside it is */
        const v = q.out - thick / 2 - (Math.abs(p.nx) * ex + Math.abs(p.nz) * ez - thick / 2) * 0.5;
        const [cx, cz] = [p.x + p.tx * u + p.nx * v, p.z + p.tz * u + p.nz * v];
        S.B.hidden(cx - ex, q.y0, cz - ez, cx + ex, q.y1, cz + ez, 'wall', 'cliff');
      }
    }
    /* AND BEHIND IT, as far back as the block goes. Its lid and its sides are
     * seen where the next block is lower or is not there, and the ground does
     * not come up under it until some way back: a quad went in at the side of
     * it, behind the row above. None where the ground is already over it, and
     * none where the blocks either side and the storey on top shut it in */
    const front = Math.min(...steps.map((q) => q.out - Math.min(q.out + deep, 4.6)));
    const seen = o.rim || [-1, 1].some((s) => !made[k + s] || !made[k + s].beds.length || made[k + s].y1 < p.y1 - 1.2);
    const rows = seen ? Math.ceil((front + deep) / 4) : 0;
    for (let j = 0; j < rows; j += 1) {
      const t = (front + deep) / rows;
      const v = front - t * (j + 0.5);
      const ex = (Math.abs(p.tx) * hw + Math.abs(p.nx) * (t / 2)) * 0.76;
      const ez = (Math.abs(p.tz) * hw + Math.abs(p.nz) * (t / 2)) * 0.76;
      for (let i = 0; i < n; i += 1) {
        const u = -p.w / 2 + hw * (2 * i + 1);
        const [cx, cz] = [p.x + p.tx * u + p.nx * v, p.z + p.tz * u + p.nz * v];
        const under = Math.min(...[[0, 0], [ex, ez], [-ex, ez], [ex, -ez], [-ex, -ez]].map(([a, b]) => S.coast.floor(cx + a, cz + b)));
        const y0 = Math.max(p.beds[0].y0, under - 1);
        if (p.y1 - y0 > 1.3) {
          S.B.hidden(cx - ex, y0, cz - ez, cx + ex, p.y1, cz + ez, 'wall', 'cliff');
        }
      }
    }
    give.push({ ...p, out, near: Boolean(o.near), rim: Boolean(o.rim) });
  });
  return give;
}

/*
 * A CUSHION, `r` across and `h` high: what a heath is made of near to, and the
 * crown of a tree from across the bay. A few flat faces and one round light, so
 * a hill can have a thousand.
 */
export function cushion(S, x, y, z, r, h, m, n = 6) {
  const { R } = S;
  const spin = R.range(0, 6.28);
  const lump = Array.from({ length: n }, () => R.range(0.82, 1.16));
  if (r > BUSH && S.leaves(x, y, z, r, h * 1.12, [m], true, spin / 6.28318)) {
    return;
  }
  /* its outline at a bearing, between the lumps either side of it */
  const wide = (a) => {
    const u = (a / (Math.PI * 2)) * n;
    const i = Math.floor(u);
    const f = u - i;
    return lump[i % n] * (1 - f) + lump[(i + 1) % n] * f;
  };
  const lay = (sides, rings, layer) => {
    const b = S.bins.of(x, z, m, layer);
    const at = (i, k, v) => {
      const a = ((i % sides) / sides) * Math.PI * 2;
      const q = r * k * wide(a);
      return [x + Math.cos(a + spin) * q, y + h * v * (0.9 + 0.1 * wide(a + 2)), z + Math.sin(a + spin) * q];
    };
    const put = (p) => {
      b.pos.push(p[0], p[1], p[2]);
      const v = [(p[0] - x) / r, (p[1] - y) / h + 0.15, (p[2] - z) / r];
      const l = Math.hypot(...v) || 1;
      b.nor.push(v[0] / l, v[1] / l, v[2] / l);
    };
    const top = [x, y + h, z];
    for (let i = 0; i < sides; i += 1) {
      for (let k = 0; k + 1 < rings.length; k += 1) {
        const [a, c, d, e] = [at(i, ...rings[k]), at(i + 1, ...rings[k]), at(i, ...rings[k + 1]), at(i + 1, ...rings[k + 1])];
        for (const p of [a, d, c, c, d, e]) {
          put(p);
        }
      }
      const last = rings[rings.length - 1];
      for (const p of [at(i, ...last), top, at(i + 1, ...last)]) {
        put(p);
      }
    }
  };
  /* ROUND BY THE LENS AND A HAT ACROSS THE BAY. Five sides and a lid is all
   * there was of a wood, and flown over it was a tray of cut stones */
  const ROUND = [[0.94, -0.15], [1, 0.36], [0.66, 0.84]];
  const HAT = [[0.9, -0.15], [0.92, 0.55]];
  if (S.low && n < 7) {
    lay(n, HAT);
    return;
  }
  lay(S.low ? n : Math.max(9, n), ROUND, LAYER.trees);
  lay(Math.min(6, n), HAT, LAYER.treesFar);
}

/*
 * What stops a quad at a roof of two slopes, which is drawn (B.prism) and no
 * more: three steps up it, each as wide as the roof is half way up the step.
 * `half` is from the ridge to the eave, `a` to `b` the way the `ridge` runs.
 */
export function roofSolid(B, ridge, at, half, lip, top, a, b) {
  for (let k = 0; k < 3; k += 1) {
    const w = half * (1 - (k + 0.5) / 3);
    const [y0, y1] = [lip + ((top - lip) * k) / 3, lip + ((top - lip) * (k + 1)) / 3];
    if (ridge === 'x') {
      B.hidden(a, y0, at - w, b, y1, at + w, 'wall', 'roof');
    } else {
      B.hidden(at - w, y0, a, at + w, y1, b, 'wall', 'roof');
    }
  }
}

/*
 * WHAT STOPS A QUAD AT A BOULDER of ../downhill/nature.js's (`k` is one of
 * B.rocks): boxes along it in courses, as many as it is big, each as long as
 * the stone is there. It was two boxes about its middle, and the biggest of
 * them could be flown four metres into.
 */
export function boulderSolid(B, k) {
  const shape = rockShape(k);
  const c = Math.cos(k.spin);
  const s = Math.sin(k.spin);
  const step = Math.min(k.r, k.h) * 0.06;
  const inside = (dx, dy, dz) => {
    const u = [(dx * c + dz * s) / (k.r * 1.12), dy / k.h, (dz * c - dx * s) / (k.r * 0.95)];
    const l = Math.hypot(...u);
    return l < 1e-3 || l <= shape(u[0] / l, u[1] / l, u[2] / l);
  };
  let top = k.h * 0.4;
  while (top < k.h * 1.4 && inside(0, top + step, 0)) {
    top += step;
  }
  const courses = Math.max(3, Math.min(8, Math.round(top / 1.8)));
  const strips = Math.max(3, Math.min(7, Math.round(k.r / 1.4)));
  const deep = (k.r * 2.2) / strips;
  const reach = (dy, dz, way) => {
    let x = 0;
    while (x < k.r * 1.5 && inside(way * (x + step), dy, dz)) {
      x += step;
    }
    return x;
  };
  for (let j = 0; j < courses; j += 1) {
    const [y0, y1] = [(top * j) / courses, (top * (j + 1)) / courses];
    const dy = (y0 + y1) / 2;
    /* one strip beside another that is as long is the same box */
    let run = null;
    for (let i = 0; i <= strips; i += 1) {
      const dz = -k.r * 1.1 + deep * (i + 0.5);
      const now = i < strips && inside(0, dy, dz) ? [reach(dy, dz, -1), reach(dy, dz, 1)] : null;
      if (run && now && Math.max(Math.abs(now[0] - run.a), Math.abs(now[1] - run.b)) < 0.5 + k.r * 0.12) {
        const n = run.n + 1;
        Object.assign(run, { a: (run.a * run.n + now[0]) / n, b: (run.b * run.n + now[1]) / n, n });
        continue;
      }
      if (run) {
        B.hidden(k.x - run.a, j ? k.y + y0 : k.y - 3, k.z + run.z, k.x + run.b, k.y + y1, k.z + run.z + deep * run.n, 'wall', 'rock');
      }
      run = now && { a: now[0], b: now[1], n: 1, z: dz - deep / 2 };
    }
  }
}

/*
 * A BLOCK THAT CAME DOWN, half `w` by half `d` and `h` high, its foot at y:
 * as many flat faces as it has corners, squarer the nearer `square` is to one.
 */
export function fallen(S, x, y, z, w, h, d, yaw, m, { square = 0.6, tilt = 0.12, lid = null, solid = true, sides = 0 } = {}) {
  const { R } = S;
  const n = sides || (S.low ? 5 : 7);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const lx = R.range(-tilt, tilt);
  const lz = R.range(-tilt, tilt);
  const spin = R.range(0, 6.28);
  const arm = Array.from({ length: n }, (_, i) => {
    const a = spin + ((i + R.range(-0.25, 0.25)) / n) * Math.PI * 2;
    const [p, q] = [Math.cos(a), Math.sin(a)];
    const r = (1 - square + square / Math.max(Math.abs(p), Math.abs(q))) * R.range(0.86, 1.04);
    return [p * r * w, q * r * d];
  });
  const rise = arm.map(() => R.range(-0.09, 0.05) * h);
  const rings = [[-0.35, 0.9], [0.22, 1], [0.76, 0.93], [1, 0.7]].map(([v, k]) => arm.map(([u, t], i) => {
    const e = v * h + (v > 0.3 ? rise[i] : 0);
    const [px, pz] = [u * k, t * k];
    return [x + px * c - pz * s + e * lx, y + e + px * lx * 0.6 + pz * lz * 0.6, z + px * s + pz * c + e * lz];
  }));
  const b = S.bins.of(x, z, m);
  for (let k = 0; k + 1 < rings.length; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      const p = rings[k][i];
      const q = rings[k][j];
      const way = [(p[0] + q[0]) / 2 - x, 0.3 * h * k, (p[2] + q[2]) / 2 - z];
      plate(b, [p, q, rings[k + 1][j], rings[k + 1][i]], way);
    }
  }
  const t = rings[3];
  const mid = [0, 1, 2].map((i) => t.reduce((v, p) => v + p[i], 0) / n);
  const q = S.bins.of(x, z, lid || m);
  for (let i = 0; i < n; i += 1) {
    plate(q, [mid, t[i], t[(i + 1) % n]], [0, 1, 0]);
  }
  if (solid) {
    S.solid(x, z, w * 0.86, d * 0.86, yaw, y - 0.35 * h, y + h * 0.95, 'rock');
  }
  return y + h;
}

/*
 * A RIG STOOD IN THE CHANNEL, for the places whose land is a long way from
 * their wave: what a harbour sounds its bottom from, a deck on four legs, clear
 * of the biggest of the sea. It is still, so a quad can go from it; the front of
 * it has no rail, and what is under it can be flown through. `stood(x, z, how,
 * y)` puts somebody on it. Answers with the take off.
 */
export function rig(S, {
  x, z, y: deck, deg, hull = 'dhRed', rings = 'dhRed',
}, stood) {
  const { B, low } = S;
  const mix = (a, b, t) => a + (b - a) * t;
  const T = S.turned(x, 0, z, 0);
  const [hu, hv, keel] = [12, 7.5, deck - 2.1];
  T.box(hull, -hu, keel, -hv, hu, deck - 0.5, hv, true);
  T.box('dhWhite', -hu - 0.08, deck - 0.5, -hv - 0.08, hu + 0.08, deck, hv + 0.08, true);
  T.box('dhTimber', -hu + 0.5, deck - 0.02, -hv + 0.5, hu - 0.5, deck + 0.03, hv - 0.5);
  /* its top is the boards, which is what the start pads are laid on */
  S.solid(x, z, hu + 0.08, hv + 0.08, 0, keel, deck + 0.03, 'rig');
  /* the legs, the collars that climb them, and the rings painted on them */
  for (const [i, u] of [-10.3, 10.3].entries()) {
    for (const [j, v] of [-5.9, 5.9].entries()) {
      const top = deck + 8.6 + ((i * 2 + j * 3) % 4) * 0.7;
      B.cyl('dhMetal', T.at(u, -17, v), T.at(u, top, v), 0.52, low ? 6 : 10);
      B.cap('dhMetal', T.at(u, -17, v), T.at(u, top - 0.4, v), 0.5, { draw: false });
      T.box('dhYellow', u - 0.95, deck, v - 0.95, u + 0.95, deck + 1.5, v + 0.95);
      S.solid(x + u, z + v, 0.95, 0.95, 0, deck, deck + 1.5, 'rig');
      for (const h of [4.2, 5.7, 7.2]) {
        B.cyl(rings, T.at(u, deck + h, v), T.at(u, deck + h + 0.6, v), 0.55, low ? 6 : 10);
      }
    }
  }
  /* her house, and the crane that lifts the skis in */
  T.box('dhWhite', 1.4, deck, 1.6, 8.4, deck + 2.9, 6.4);
  T.box('dhShutterBlue', 1.1, deck + 2.9, 1.3, 8.7, deck + 3.1, 6.7, true);
  S.solid(x + 4.9, z + 4, 3.8, 2.7, 0, deck, deck + 3.1, 'rig');
  for (const [u0, u1] of [[1.9, 3.5], [4.2, 5.8], [6.5, 7.9]]) {
    T.face('dhWindow', [u1, deck + 1.1, 1.57], [u0, deck + 1.1, 1.57], [u0, deck + 2.2, 1.57], [u1, deck + 2.2, 1.57]);
  }
  T.face('dhIron', [1.37, deck + 0.05, 3.4], [1.37, deck + 0.05, 4.4], [1.37, deck + 2.1, 4.4], [1.37, deck + 2.1, 3.4]);
  const mast = [T.at(-7.2, deck, 4.6), T.at(-7.2, deck + 4.4, 4.6), T.at(-10.4, deck + 7.6, 10.6)];
  for (const [k, r] of [[0, 0.42], [1, 0.24]]) {
    B.cyl('dhYellow', mast[k], mast[k + 1], r, 7, k ? 0.13 : r);
    B.cap('dhYellow', mast[k], mast[k + 1], r, { draw: false });
  }
  B.cyl('dhIron', mast[2], T.at(-10.4, deck + 2.4, 10.6), 0.03, 3);
  /* a rail along the back and the ends of her, and none where the quads go */
  for (const [a, b] of [[[-8.9, 7.3], [8.9, 7.3]], [[-11.8, -4.4], [-11.8, 4.4]], [[11.8, -4.4], [11.8, 4.4]]]) {
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2);
    const p = (k, h) => T.at(mix(a[0], b[0], k / n), deck + h, mix(a[1], b[1], k / n));
    for (let k = 0; k <= n; k += 1) {
      B.cyl('dhWhite', p(k, 0), p(k, 1.05), 0.035, 4);
    }
    for (const h of [0.55, 1.05]) {
      B.cyl('dhWhite', p(0, h), p(n, h), 0.03, 4);
      B.cap('dhWhite', p(0, h), p(n, h), 0.05, { draw: false });
    }
  }
  for (const [u, v, how] of [[-4.2, 1.6, 'look'], [-2.9, 2.3, 'stand'], [9.6, -1.2, 'look']]) {
    stood(x + u, z + v, how, deck + 0.03);
  }
  return {
    x: x - 0.4, y: deck + 0.03, z: z - 4.2, deg,
  };
}
