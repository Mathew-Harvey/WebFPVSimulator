/*
 * read.js: a map in the world, or its document, as ./ways.js asks for one: its
 * roads and its gates in world metres, how far it reaches, and what its open
 * ground is like under a tyre. Pure: no Three.js, no DOM.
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

import { trafficOf } from '../../maps/built/traffic.js';
import { docToWorld } from '../../maps/built/place.js';
import { courseFromDocument } from '../trackdoc.js';

/* How far past a track's own field a car may go round its gates, m. */
const VERGE = 22;
/* A gate this wide and high, m, with its sill this low, has a car through. */
const OPEN_W = 4.2;
const OPEN_H = 1.6;
const SILL = 0.2;

const GRASS = {
  grip: 0.66, rough: 0.9, drag: 1.1, kind: 'grass',
};
const DIRT = {
  grip: 0.64, rough: 1.2, drag: 1.2, kind: 'gravel',
};
const PAVED = {
  grip: 0.95, rough: 0.12, drag: 0, kind: 'tarmac',
};
export const lieOf = (groundId) => (groundId === 'grass' ? GRASS : (groundId === 'dirt' || groundId === 'sand' ? DIRT : PAVED));

/* The roads of a map, world metres. */
export function roadsOf(doc, traffic = null) {
  const T = traffic && traffic.field ? traffic : trafficOf(doc);
  if (!T.field) {
    return [];
  }
  return T.drawn.filter((r) => r.line.points.length >= 4).map((r) => ({
    pts: r.line.points.map((p) => {
      const q = docToWorld(T.field.width, T.field.depth, p.x, p.y, 0);
      return { x: q.x, z: q.z };
    }),
    width: r.width,
    closed: Boolean(r.closed),
  }));
}

/* Its gates in the order they are flown, or none. */
export function gatesOf(doc) {
  if (!doc || !Array.isArray(doc.sequence) || !doc.sequence.length) {
    return { gates: [], spawn: null };
  }
  let C = null;
  try {
    C = courseFromDocument(doc);
  } catch (e) {
    return { gates: [], spawn: null };
  }
  const gates = ((C && C.stations) || []).filter((s) => s.baseY < 1.5).map((s) => ({
    x: s.x,
    z: s.z,
    yaw: s.yaw,
    wide: s.clearW,
    open: !s.virtual && s.clearW >= OPEN_W && s.clearH >= OPEN_H && s.baseY + s.centreY - s.clearH / 2 <= SILL,
    pole: s.virtual ? { x: s.poleX, z: s.poleZ } : null,
  }));
  /* one flown twice running, or a stack of openings, is one place to go */
  const once = gates.filter((g, i) => {
    const p = gates[(i + gates.length - 1) % gates.length];
    return gates.length < 2 || Math.hypot(g.x - p.x, g.z - p.z) > 1.5;
  });
  return { gates: once, spawn: C ? C.spawn : null, closed: Boolean(C && C.closed) };
}

export function boxOf(field, race) {
  const v = race ? VERGE : -1.5;
  return {
    x0: -field.width / 2 - v, x1: field.width / 2 + v, z0: -field.depth / 2 - v, z1: field.depth / 2 + v,
  };
}

/*
 * The laid ways and the roads, for a tyre: whether (x, z) is on one. Kept by
 * cell, so it is one look for a wheel in a field.
 */
export class Paved {
  constructor() {
    this.cells = new Map();
  }

  add(pts, closed, half) {
    const n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const s = {
        x: a.x, z: a.z, ex: b.x - a.x, ez: b.z - a.z, h2: (half + 0.15) * (half + 0.15),
      };
      s.l2 = s.ex * s.ex + s.ez * s.ez || 1e-9;
      const r = half + 0.2;
      for (let p = Math.floor((Math.min(a.x, b.x) - r) / 8); p <= Math.floor((Math.max(a.x, b.x) + r) / 8); p += 1) {
        for (let q = Math.floor((Math.min(a.z, b.z) - r) / 8); q <= Math.floor((Math.max(a.z, b.z) + r) / 8); q += 1) {
          const key = p * 65536 + q;
          const c = this.cells.get(key);
          if (c) {
            c.push(s);
          } else {
            this.cells.set(key, [s]);
          }
        }
      }
    }
    return this;
  }

  on(x, z) {
    const c = this.cells.get(Math.floor(x / 8) * 65536 + Math.floor(z / 8));
    if (c) {
      for (let i = 0; i < c.length; i += 1) {
        const s = c[i];
        const px = x - s.x;
        const pz = z - s.z;
        let u = (px * s.ex + pz * s.ez) / s.l2;
        u = u < 0 ? 0 : (u > 1 ? 1 : u);
        const dx = px - s.ex * u;
        const dz = pz - s.ez * u;
        if (dx * dx + dz * dz < s.h2) {
          return true;
        }
      }
    }
    return false;
  }
}

/* What open ground is to a tyre: `off` everywhere but on what is paved. */
export function lies(paved, off) {
  return (x, z, o) => {
    if (off.kind !== 'tarmac' || off.grip < 1) {
      if (!paved.on(x, z)) {
        o.grip = off.grip;
        o.rough = off.rough;
        o.drag = off.drag;
        o.kind = off.kind;
      }
    }
  };
}
