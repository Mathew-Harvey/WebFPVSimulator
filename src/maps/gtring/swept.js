/*
 * swept.js: the meshes of a circuit that are swept or gridded and not
 * built of parts: the road from wall to wall, the land, the sea, the walls
 * round the lap with their vinyl, the tyres in front of them, the catch
 * fence, the flags, the half tyre over the ridge road and the five lights.
 *
 * Every one is in world metres and is cut into squares of the map, so what
 * is behind the lens is not drawn. What they are painted with is ./paint.js
 * (the ground) and one page of prints drawn here in code (the walls). The
 * words on the walls are this game's own and its own four makers of cars; no
 * real firm's name or mark is on them.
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
import {
  acrossAt, circuit, pointAt, ring, roadHeight,
} from './course.js';
import { circuitGround, hash2, quayZ, SEA } from './ground.js';
import { panelMesh, Panels } from './panels.js';
import { CELL, cutOf, sharesOf } from '../../art/partnerboard.js';
import {
  cellOf, drawPrints, MAKERS, PARTNER_CELLS, SPARE,
} from './prints.js';
import { racePath, speedsFor } from '../../game/gt/line.js';
import { GT3_CARS } from '../../car/specs-gt3.js';

/* The long lap is cut coarser: twenty kilometres in squares of 175 m is a
 * draw call too many down every straight. */
const squareOf = () => (ring().length > 9000 ? 300 : 175 * (circuit().wide || 1));

/* ------------------------------------------------------------------ */
/* Meshes by the square                                                */
/* ------------------------------------------------------------------ */

export class Bins {
  constructor(names, by = 1) {
    this.names = names;
    this.map = new Map();
    this.size = squareOf() * by;
  }

  of(x, z) {
    const key = `${Math.floor((x + 700) / this.size)},${Math.floor((z + 525) / this.size)}`;
    let q = this.map.get(key);
    if (!q) {
      q = { pos: [], nor: [], idx: [], n: 0, ids: new Map() };
      for (const [name] of this.names) {
        q[name] = [];
      }
      this.map.set(key, q);
    }
    return q;
  }

  /* Its squares with fewer than `least` triangles in them go into `to`'s, of
   * the same paint and laid out the same, wherever their middle is, and with
   * no `to` into the nearest of their own: a thing to draw costs what it costs,
   * and a handful of parked cars is not worth one. */
  fold(least, to = null) {
    for (const [key, q] of this.map) {
      if (q.idx.length >= least * 3) {
        continue;
      }
      const [i, j] = key.split(',').map(Number);
      let big = to && to.of((i + 0.5) * this.size - 700, (j + 0.5) * this.size - 525);
      if (!to) {
        let near = 2.3;
        for (const [other, b] of this.map) {
          const [x, z] = other.split(',').map(Number);
          const d = Math.hypot(x - i, z - j);
          if (b !== q && d < near) {
            near = d;
            big = b;
          }
        }
        if (!big) {
          continue;
        }
      }
      const from = big.pos.length / 3;
      for (const k of ['pos', 'nor', ...this.names.map((n) => n[0])]) {
        for (const v of q[k]) {
          big[k].push(v);
        }
      }
      for (const v of q.idx) {
        big.idx.push(from + v);
      }
      big.n = big.pos.length / 3;
      this.map.delete(key);
    }
  }

  meshes(material, name, o = {}) {
    const out = [];
    for (const q of this.map.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
      for (const [at, size] of this.names) {
        g.setAttribute(at, new THREE.Float32BufferAttribute(q[at], size));
      }
      g.setIndex(q.idx);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, material);
      m.name = name;
      m.receiveShadow = true;
      m.castShadow = Boolean(o.cast);
      m.renderOrder = o.order || 0;
      m.matrixAutoUpdate = false;
      out.push(m);
    }
    return out;
  }
}

/* ------------------------------------------------------------------ */
/* The road                                                            */
/* ------------------------------------------------------------------ */

/* How hard the cars brake at each point of the lap, 0 to 1: off the speeds
 * the line is driven at. */
function brakes() {
  const P = racePath();
  const { v } = speedsFor(GT3_CARS.shiden, 0.94);
  const out = new Float64Array(P.n);
  for (let i = 0; i < P.n; i += 1) {
    const j = (i + 1) % P.n;
    const a = (v[i] * v[i] - v[j] * v[j]) / (2 * P.ds[i]);
    out[i] = Math.max(0, Math.min(1, (a - 3) / 9));
  }
  const soft = new Float64Array(P.n);
  for (let i = 0; i < P.n; i += 1) {
    let s = 0;
    for (let q = -6; q <= 6; q += 1) {
      s += out[(i + q + P.n) % P.n];
    }
    soft[i] = s / 13;
  }
  return soft;
}

/*
 * THE RIBBON: from a metre and a half behind one wall to the same behind the
 * other, a row every two metres of the lap (every four on Low). What a
 * corner of it carries is the same all the way across its row, bar how far
 * across it is, and the paint does the rest: so there are columns only where
 * the ground bends, and only on the rows where it does. The road itself is a
 * plane, a quad to each half. A kerb is three more columns (its front, the
 * edge it stands up by and the foot of that), a verge two, and a run off
 * sixty metres deep has six, because the ground under it turns away from the
 * road's plane as the survey found it (./course.js laidHeight).
 *
 *   dhAt   how far right of the middle, how far round, how wide the kerb is
 *          and how far past the edge the gravel begins
 *   dhRd   where the cars' line crosses, how hard they brake there, how far
 *          out the wall is and half the road's width
 *   dhRo   how far past the edge the tarmac goes, between where and where it
 *          is painted, and how far off the white line the kerb is
 *   dhRi   the paint of the kerb, of the run off and of the hump behind it
 *          (./course.js INKS), and where that hump is: codes, so they are
 *          handed on flat, each quad's off its further row
 */
const NARROW = 6.5;
const OUTER = [0, 0.16, 0.34, 0.54, 0.76, 1];

export function roadMeshes(material, low) {
  const R = ring();
  const G = circuitGround();
  const brk = brakes();
  const bins = new Bins([['dhAt', 4], ['dhRd', 4], ['dhRo', 4], ['dhRi', 4]]);
  const every = low ? 2 : 1;
  const { n } = R;

  /* what a row says of each side, worked out once: where a painted band or
   * tarmac stops, the row past it goes on saying where it was, so its edge
   * runs on along the road and does not dive under the kerb */
  const said = [0, 1].map((side) => {
    const Q = R.band[side];
    const from = Float64Array.from(Q.from);
    const to = Float64Array.from(Q.to);
    for (let i = 0; i < n; i += 1) {
      if (!Q.ink[i]) {
        for (const q of [every, -every]) {
          const j = (i + q + n) % n;
          if (Q.ink[j]) {
            from[i] = Q.from[j];
            to[i] = Q.to[j];
          }
        }
      }
    }
    return { from, to };
  });
  const humpCode = (side, i) => {
    const H = R.hump[side];
    return H.wide[i] > 0 ? Math.round(H.from[i] * 20) * 128 + Math.min(127, Math.round(H.wide[i] * 20)) : 0;
  };

  /* metres right of the middle of column c on a side, rising with c:
   * 0 the middle, 1 the white line's edge, 2 to 4 the kerb, 5 to 10 the
   * verge out to the wall, 11 behind it; 12 and 13 the two sides of the lip
   * of a trough (./course.js troughs) */
  const place = (side, i, c) => {
    if (c === 0) {
      return 0;
    }
    const half = R.half[i];
    if (c === 1) {
      return half;
    }
    if (c > 11) {
      return R.dip.lip[i] + (c === 13 ? 0.22 : 0);
    }
    const e = R.edge[side][i];
    const w = R.kerb[side][i];
    const k = half + R.kerbGap[side][i];
    if (c === 11) {
      return G.rim[side][i];
    }
    const out = half + Math.min(3, (e - half) * 0.35);
    if (c < 5) {
      const foot = w > 0.05 ? k + w + 0.5 : Math.min(k + 0.5, out);
      return Math.min(e - 0.02, c === 2 ? k + 0.01 : (c === 3 ? k + Math.max(w, 0.02) : foot));
    }
    const back = w > 0.05 ? Math.min(e - 0.01, k + w + 0.51) : 0;
    return Math.max(back, out + (e - out) * OUTER[c - 5]);
  };
  const KERBED = [2, 3, 4];
  const NEAR = [5, 7, 10, 11];
  const WIDE = [5, 6, 7, 8, 9, 10, 11];

  const corner = (q, i, side, d, y, nor) => {
    const at = i % n;
    const Q = said[side];
    q.pos.push(R.x[at] - R.hz[at] * d, y, R.z[at] + R.hx[at] * d);
    q.nor.push(nor[0], nor[1], nor[2]);
    const e = R.edge[side][at];
    q.dhAt.push(d, i >= n ? R.length : i * R.step, R.kerb[side][at], R.trap[side][at] > 0 ? R.trap[side][at] : e - R.half[at] + 1.2);
    q.dhRd.push(R.lineD[at], brk[at], e, R.half[at]);
    q.dhRo.push(R.pave[side][at], Q.from[at], Q.to[at], R.kerbGap[side][at]);
    q.dhRi.push(R.kerbInk[side][at], R.band[side].ink[at], R.hump[side].wide[at] > 0 ? R.hump[side].ink[at] : 0, humpCode(side, at));
    q.n += 1;
    return q.n - 1;
  };
  /* the ground without what stands on it as a hump, which is drawn on top */
  const flat = (at, d) => {
    const { wide } = R.hump[d < 0 ? 0 : 1];
    const was = wide[at];
    wide[at] = 0;
    const y = roadHeight(R, at, (at + 1) % n, 0, d);
    wide[at] = was;
    return y;
  };
  /* the way the ground there faces: along the lap off the road's own climb,
   * across it off the ground either side of the place */
  const facing = (i, side, d) => {
    const g = (R.y[(i + 1) % n] - R.y[(i + n - 1) % n]) / (2 * R.step);
    const o = 0.35;
    const j = (i + 1) % n;
    const lo = R.dip && R.dip.sg[i] && Math.abs(d) < R.half[i] + 0.1 ? acrossAt(R, i, j, 0, d) : Math.abs(d) < R.half[i] - o ? -R.bank[i] : (roadHeight(R, i, j, 0, d + o) - roadHeight(R, i, j, 0, d - o)) / (2 * o);
    let nx = -g * R.hx[i] + lo * R.hz[i];
    let nz = -g * R.hz[i] - lo * R.hx[i];
    const l = 1 / Math.sqrt(1 + nx * nx + nz * nz);
    nx *= l;
    nz *= l;
    return [nx, l, nz];
  };
  const vert = (q, side, i, c) => {
    const id = i * 64 + side * 32 + c;
    const had = q.ids.get(id);
    if (had !== undefined) {
      return had;
    }
    const at = i % n;
    const d = (side ? 1 : -1) * place(side, at, c);
    const v = corner(q, i, side, d, flat(at, d), facing(at, side, d));
    q.ids.set(id, v);
    return v;
  };
  /* the last corner of each triangle is on the further row, whichever hand */
  const quad = (q, side, a, b, e, f) => {
    if (side) {
      q.idx.push(a, b, e, f, a, e);
    } else {
      q.idx.push(b, a, e, a, f, e);
    }
  };

  for (let i = 0; i < n; i += every) {
    const j = Math.min(n, i + every);
    const jj = j % n;
    const q = bins.of((R.x[i] + R.x[jj]) / 2, (R.z[i] + R.z[jj]) / 2);
    for (let side = 0; side < 2; side += 1) {
      const deep = Math.max(R.edge[side][i] - R.half[i], R.edge[side][jj] - R.half[jj]) > NARROW;
      const kerbed = R.kerb[side][i] > 0.05 || R.kerb[side][jj] > 0.05;
      const lipped = R.dip && (R.dip.on[i] > 0 || R.dip.on[jj] > 0) && (R.dip.sg[i] || R.dip.sg[jj]) === (side ? 1 : -1);
      const cols = [0, ...(lipped ? [12, 13] : []), 1, ...(kerbed ? KERBED : []), ...(deep ? WIDE : NEAR)];
      for (let c = 0; c + 1 < cols.length; c += 1) {
        quad(q, side, vert(q, side, i, cols[c]), vert(q, side, i, cols[c + 1]), vert(q, side, j, cols[c + 1]), vert(q, side, j, cols[c]));
      }
    }
  }

  /*
   * A SAUSAGE, or a row of blocks: laid on the ribbon where there is one,
   * round over its top, with an end to it. It is as high as the ground a
   * tyre is told of (roadHeight), which goes by the point behind it.
   */
  const steps = low ? [0, 0.5, 1] : [0, 0.16, 0.5, 0.84, 1];
  for (let side = 0; side < 2; side += 1) {
    const H = R.hump[side];
    const sg = side ? 1 : -1;
    for (let i = 0; i < n; i += 1) {
      const w = H.wide[i];
      if (!(w > 0)) {
        continue;
      }
      const j = i + 1;
      const q = bins.of(R.x[i], R.z[i]);
      const row = (on) => steps.map((u) => {
        const at = on % n;
        const d = sg * (R.half[at] + H.from[i] + w * u);
        const lean = (u - 0.5) * 1.3 * sg;
        const l = 1 / Math.sqrt(1 + lean * lean);
        const v = corner(q, on, side, d, Math.max(roadHeight(R, i, j % n, on - i, d), flat(at, d)) + 0.006, [-R.hz[at] * lean * l, l, R.hx[at] * lean * l]);
        /* the code is this one's, though its far end be on a row with none */
        q.dhRi[v * 4 + 2] = H.ink[i];
        q.dhRi[v * 4 + 3] = humpCode(side, i);
        return v;
      });
      const a = row(i);
      const b = row(j);
      for (let c = 0; c + 1 < steps.length; c += 1) {
        quad(q, side, a[c], a[c + 1], b[c + 1], b[c]);
      }
      const end = (list, turn) => {
        for (let c = 1; c + 1 < list.length; c += 1) {
          q.idx.push(...((side === 1) === turn ? [list[0], list[c], list[c + 1]] : [list[0], list[c + 1], list[c]]));
        }
      };
      if (!(H.wide[(i + n - 1) % n] > 0)) {
        end(a, false);
      }
      if (!(H.wide[j % n] > 0)) {
        end(b, true);
      }
    }
  }
  return bins.meshes(material, 'road', { order: 1 });
}

/* ------------------------------------------------------------------ */
/* The land                                                            */
/* ------------------------------------------------------------------ */

export function landMeshes(material) {
  const G = circuitGround();
  const PADS = ring().pads || circuit().pads || [];
  const wet = circuit().sea;
  const PAVED = [];
  for (const [kind, x, z, hx, hz, a, c, , , , , , note] of ring().things) {
    if (kind === 'carpark' && !/grass|field|gravel|meadow/.test(note || '')) {
      PAVED.push({ x, z, hx, hz, a, c });
    }
  }
  for (const [s, d, a, c] of circuit().aprons || []) {
    const p = pointAt(s, d, {});
    PAVED.push({ x: p.x, z: p.z, hx: p.hx, hz: p.hz, a, c });
  }
  const { H, nx, nz, x0, z0, step } = G.grid;
  /* the land is a few hundred triangles to a square: it is cut coarser, a
   * quarter of the draw calls for a little more of it out of sight, and a
   * surveyed one's, which goes on for kilometres, coarser again */
  const bins = new Bins([['dhAt', 4]], circuit().real ? 4 : 2);
  const at = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  const pad = (x, z) => {
    let k = 0;
    for (const p of PADS) {
      const d = Math.max(p.x0 - x, x - p.x1, p.z0 - z, z - p.z1, 0);
      k = Math.max(k, 1 - d / 9);
    }
    /* and a car park is not a meadow with cars on it */
    for (const p of PAVED) {
      const u = Math.abs((x - p.x) * p.hx + (z - p.z) * p.hz) - p.a;
      const v = Math.abs((z - p.z) * p.hx - (x - p.x) * p.hz) - p.c;
      k = Math.max(k, 1.1 - Math.max(u, v, 0) / 7);
    }
    return k;
  };
  /* how far past the wall it is, to sixty metres; and beyond that, how dry
   * the field it is in: a plain seen from up a hill is fields, some mown and
   * some not, and not one grass to the edge of the world */
  const farOf = (id, x, z) => {
    const past = G.past[id];
    if (past < 60) {
      return past;
    }
    const u = (x * 0.94 + z * 0.34) / 150;
    const v = (z * 0.94 - x * 0.34) / 108;
    const j = Math.floor(v);
    return 60 + 40 * hash2(Math.floor(u + 0.37 * (j % 3)), j, 61);
  };
  const vert = (q, i, j) => {
    const id = j * nx + i;
    const had = q.ids.get(id);
    if (had !== undefined) {
      return had;
    }
    const x = x0 + i * step;
    const z = z0 + j * step;
    const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * step);
    const gz = (at(i, j + 1) - at(i, j - 1)) / (2 * step);
    const l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    q.pos.push(x, at(i, j), z);
    q.nor.push(-gx * l, l, -gz * l);
    /* under a wood's crown: minus how far under, where a pad would be */
    q.dhAt.push(Math.sqrt(gx * gx + gz * gz), G.crown[id] > 0 ? -Math.min(1, G.crown[id] / 9) : pad(x, z), farOf(id, x, z), at(i, j));
    q.ids.set(id, q.n);
    q.n += 1;
    return q.n - 1;
  };
  const B = (nx - 1) / G.bx;
  const cell = (i, j, w) => {
    const x = x0 + (i + w / 2) * step;
    const z = z0 + (j + w / 2) * step;
    /* what the road lies over, and the sea's bed, is never seen */
    let hid = true;
    let drowned = true;
    for (const [a, b] of [[0, 0], [w, 0], [0, w], [w, w]]) {
      hid = hid && G.past[(j + b) * nx + i + a] < -0.4;
      drowned = drowned && wet && at(i + a, j + b) < SEA - 1.5;
    }
    if ((hid && w === 1) || drowned) {
      return;
    }
    const q = bins.of(x, z);
    const a = vert(q, i, j);
    const b = vert(q, i + w, j);
    const c = vert(q, i, j + w);
    const d = vert(q, i + w, j + w);
    q.idx.push(a, d, b, a, c, d);
  };
  for (let b = 0; b < G.bz; b += 1) {
    for (let a = 0; a < G.bx; a += 1) {
      if (G.coarse[b * G.bx + a]) {
        cell(a * B, b * B, B);
      } else {
        for (let j = 0; j < B; j += 1) {
          for (let i = 0; i < B; i += 1) {
            cell(a * B + i, b * B + j, 1);
          }
        }
      }
    }
  }
  return bins.meshes(material, 'land', { order: 1 });
}

/* ------------------------------------------------------------------ */
/* The sea                                                             */
/* ------------------------------------------------------------------ */

export function seaMesh(material) {
  const pos = [];
  const nor = [];
  const at = [];
  const idx = [];
  const X = [-1900, -1200, -800, -640, -500, -400, -350, -300, -200, 0, 200, 350, 450, 560, 640, 800, 1200, 1900];
  const OUT = [-6, 0, 8, 20, 40, 80, 160, 320, 640, 1500];
  for (const o of OUT) {
    for (const x of X) {
      const c = Math.max(-640, Math.min(640, x));
      pos.push(x, SEA, quayZ(c) + o);
      nor.push(0, 1, 0);
      at.push(o, 0, 0, 0);
    }
  }
  const n = X.length;
  for (let j = 0; j + 1 < OUT.length; j += 1) {
    for (let i = 0; i + 1 < n; i += 1) {
      const a = j * n + i;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('dhAt', new THREE.Float32BufferAttribute(at, 4));
  g.setAttribute('dhRd', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 4), 4));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, material);
  m.name = 'sea';
  m.receiveShadow = true;
  m.castShadow = false;
  m.renderOrder = 2;
  m.matrixAutoUpdate = false;
  return m;
}

/* ------------------------------------------------------------------ */
/* The walls                                                           */
/* ------------------------------------------------------------------ */

const WALL = 1.06;
/* and the least of it a maker's name is put on, metres along */
const SHORT = 4.6;

/*
 * WHAT A CIRCUIT'S WALLS ARE LIKE: whether its concrete is painted, how much
 * of what could be sold as boards is, the two colours its tyres are tied up
 * in, and how many of its stacks are.
 */
const LOOK = {
  gtring: { sold: 1, belt: ['#d9372f', '#f8f4e8'], tied: 0.6 },
  gteifel: { sold: 0.4, belt: ['#d9372f', '#f8f4e8'], tied: 0.4 },
  gteifelgp: { sold: 0.9, belt: ['#d9372f', '#f8f4e8'], tied: 0.9 },
  gtparco: { sold: 0.8, belt: ['#d9372f', '#f8f4e8'], tied: 0.8 },
  gtardennes: { sold: 0.85, belt: ['#d9372f', '#f4c83c'], tied: 0.85 },
  gtreiho: { sold: 0.7, belt: ['#f8f4e8', '#2c68b4'], tied: 0.7 },
  gtmount: { sold: 0.7, white: true, belt: ['#f8f4e8', '#223a70'], tied: 0.5 },
  gtridge: { sold: 0.55, white: true, belt: ['#f4b92f', '#26242f'], tied: 0.5 },
  gtnuit: { sold: 0.8, belt: ['#2c68b4', '#f8f4e8'], tied: 0.8 },
};

const chance = (v) => {
  const s = Math.sin(v * 12.9898 + 4.1) * 43758.5453;
  return s - Math.floor(s);
};

/*
 * WHERE THE BOARDS ARE: the outside of a corner, from where it is first
 * looked at to where the cars run out of it; both hands past a stand or the
 * pits; and nothing down the long bare lengths between. Four or five of one
 * maker's together, then a length of plain wall, then somebody else's.
 *
 * Two runs in three are a partner's, whoever has had the fewest, so everybody
 * is on every circuit and nobody more than the rest.
 *
 * Answers, for each point of a wall, the name of its print, or '' for none.
 */
function sold(run, C, look, shares, list) {
  const P = run.pts;
  const out = P.map(() => '');
  const far = C.length;
  const spans = [];
  C.corners.forEach((c, k) => {
    const side = c.dir > 0 ? -1 : 1;
    if (side === run.side && c.radius < 260 && chance(c.s0 + 3) < look.sold + 0.12) {
      spans.push({ a: c.s0 - 34, b: c.s1 + 52, k, tight: c.radius < 62 ? c : null });
    }
  });
  C.things.forEach(([kind, , , , , along, , , s, d], k) => {
    if (['stand', 'roofed', 'pits', 'tower'].includes(kind) && Math.abs(d) < 95) {
      const over = Math.max(along, 14) + 14;
      spans.push({ a: s - over, b: s + over, k: k + 40 });
    }
  });
  if (!C.things.length) {
    /* what nobody surveyed: the whole of the straight the pits are on */
    spans.push({ a: C.startS - 320, b: C.startS + 300, k: 90 });
  }
  for (const q of spans) {
    let left = 0;
    let name = '';
    let n = Math.floor(chance(q.a) * 31) + q.k * 5 + (run.side > 0 ? 3 : 0);
    const long = ((q.b - q.a) % far + far) % far;
    const turnIn = q.tight ? ((((q.tight.s0 + q.tight.s1 + (q.tight.s1 < q.tight.s0 ? far : 0)) / 2 - q.a) % far) + far) % far : 0;
    for (let k = 0; k < P.length; k += 1) {
      const at = ((P[k].s - q.a) % far + far) % far;
      if (at > long || out[k]) {
        continue;
      }
      if (left < 1) {
        n += 1;
        left = name ? 1 + Math.floor(chance(n * 3.7) * 2.4) : 3 + Math.floor(chance(n) * 3);
        if (name) {
          name = '';
        } else {
          /* as long as the board in hand is, for its height */
          const b = P[(k + 1) % P.length];
          const long = Math.hypot(b.x - P[k].x, b.z - P[k].z);
          const theirs = (shares.runs = (shares.runs || 0) + 1) % 3 ? shares.next(long / (WALL + 0.12), long * left) : -1;
          name = theirs >= 0 ? `p${theirs}` : MAKERS[(n * 7) % MAKERS.length];
        }
      }
      left -= 1;
      out[k] = name;
      if (q.tight) {
        /* red arrows where a corner is tight enough to need them */
        if (at > 30 && at < turnIn + 26) {
          out[k] = run.side < 0 ? 'chevR' : 'chevL';
        }
      }
    }
  }
  /* Round the inside of a hairpin a wall is in short lengths: a maker's print
   * was squeezed into one and a partner's cut through its letters. A length
   * that has no room for the whole of what is on it has nothing on it. */
  for (let k = 0; k < P.length; k += 1) {
    if (out[k] && !out[k].startsWith('chev')) {
      const b = P[(k + 1) % P.length];
      const wide = Math.hypot(b.x - P[k].x, b.z - P[k].z);
      const p = /^p\d$/.test(out[k]) ? list[Number(out[k][1])] : null;
      if (p ? cutOf(p, wide / (WALL + 0.12)).part * CELL < 0.98 : wide < SHORT) {
        out[k] = '';
      }
    }
  }
  return out;
}

/*
 * `B` is ./layout.js's: its barriers and prints. Two kinds of wall. STEEL is
 * three beams on posts, and it is seen through between them. CONCRETE is a
 * face toward the road, a top and a back, plain or painted white. A board
 * that is sold is a sheet of vinyl over either. In front of some is a stack
 * of tyres, and what ties it is a belt with a print of its own. Returns
 * { meshes, material, dispose }.
 */
export function wallMeshes(B, C, cel, worn, low, sharp, sell = { list: [], art: new Map() }) {
  const list = sell.list.slice(0, PARTNER_CELLS);
  const shares = sharesOf(list);
  /* how many metres of board each of them has here, for the checks */
  const metres = list.map(() => 0);
  const look = LOOK[circuit().id] || LOOK.gteifel;
  const bins = new Bins([['uv', 2]]);
  const tex = new THREE.CanvasTexture(drawPrints(sharp > 1 ? 1.5 : (low ? 0.8 : 1), look.belt, { list, art: sell.art }));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 2 : 8;
  const quad = (q, p, n, u) => {
    const at = q.n;
    for (let k = 0; k < 4; k += 1) {
      const m = n[k] || n[0];
      q.pos.push(p[k][0], p[k][1], p[k][2]);
      q.nor.push(m[0], m[1], m[2]);
      q.uv.push(u[k][0], u[k][1]);
    }
    q.n += 4;
    q.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const post = cellOf('post');
  const steel = [0, 1, 2].map((k) => cellOf(`rail${k}`));
  for (const run of B.barriers) {
    const P = run.pts;
    const n = P.length;
    const sg = run.side;
    const names = sold(run, C, look, shares, list);
    const ties = tied(run, look);
    /* which way each foot of it faces, met with its neighbours: to the road */
    const face = P.map((p, k) => {
      const a = P[(k + n - 1) % n].gone ? p : P[(k + n - 1) % n];
      const b = p.gone ? p : P[(k + 1) % n];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return [(sg * (b.z - a.z)) / l, (-sg * (b.x - a.x)) / l];
    });
    const turn = (arr) => (sg < 0 ? arr : [arr[1], arr[0], arr[3], arr[2]]);
    for (let k = 0; k < n; k += 1) {
      const a = P[k];
      const b = P[(k + 1) % n];
      if (a.gone) {
        continue;
      }
      const fa = face[k];
      const fb = face[(k + 1) % n];
      const q = bins.of((a.x + b.x) / 2, (a.z + b.z) / 2);
      /* a sheet from y0 to y1 over the foot of it, `out` metres nearer the
       * road than the wall's face. A print reads left to right to whoever is
       * on the road: down the lap on the left hand, up it on the right. */
      const sheet = (name, y0, y1, out, flip, t0 = 0, t1 = 1) => {
        if (typeof name === 'string' && /^p\d$/.test(name)) {
          /* a partner's: as many as lie along it, each its own shape */
          const p = Number(name[1]);
          const long = Math.hypot(b.x - a.x, b.z - a.z);
          const { times, part } = cutOf(list[p], long / (y1 - y0));
          const c = cellOf(name);
          const m = (c.u0 + c.u1) / 2;
          const w = ((c.u1 - c.u0) / 2) * part;
          metres[p] += long;
          for (let i = 0; i < times; i += 1) {
            sheet({ ...c, u0: m - w, u1: m + w }, y0, y1, out, false, i / times, (i + 1) / times);
          }
          return;
        }
        const u = typeof name === 'string' ? cellOf(name) : name;
        const swap = (sg < 0) === !flip;
        const uA = swap ? u.u0 : u.u1;
        const uB = swap ? u.u1 : u.u0;
        const [A, E] = t0 === 0 && t1 === 1 ? [[a.x + fa[0] * out, a.y, a.z + fa[1] * out], [b.x + fb[0] * out, b.y, b.z + fb[1] * out]]
          : [t0, t1].map((t) => [a.x + fa[0] * out + (b.x + fb[0] * out - a.x - fa[0] * out) * t, a.y + (b.y - a.y) * t, a.z + fa[1] * out + (b.z + fb[1] * out - a.z - fa[1] * out) * t]);
        quad(q, turn([[A[0], A[1] + y0, A[2]], [E[0], E[1] + y0, E[2]], [E[0], E[1] + y1, E[2]], [A[0], A[1] + y1, A[2]]]),
          turn([[fa[0], 0, fa[1]], [fb[0], 0, fb[1]], [fb[0], 0, fb[1]], [fa[0], 0, fa[1]]]), turn([[uA, u.v0], [uB, u.v0], [uB, u.v1], [uA, u.v1]]));
      };
      const any = chance(k * 1.7 + (sg > 0 ? 55 : 0));
      const tie = ties[k];
      const name = tie || (a.tyre && b.tyre) ? '' : names[k];
      if (tie) {
        sheet(tie === 'sold' && names[k] && !names[k].startsWith('chev') ? names[k] : 'belt', -0.06, 0.8, 0.39, false);
      }
      if (name || a.city) {
        const plain = a.city ? (look.white ? 'white' : 'concrete') : '';
        sheet(name || plain, -0.12, WALL, 0.02, !name && any > 0.5);
        if (plain || !low) {
          /* its top, and its back, in the wall's own stuff */
          const T = plain ? 0.3 : 0.1;
          const w = cellOf(plain ? (look.white ? 'capW' : 'cap') : 'post');
          const um = (w.u0 + w.u1) / 2;
          const flat = [[um, w.v0], [um, w.v0], [um, w.v1], [um, w.v1]];
          const ba = [a.x - fa[0] * T, a.z - fa[1] * T];
          const bb = [b.x - fb[0] * T, b.z - fb[1] * T];
          quad(q, turn([[a.x + fa[0] * 0.02, a.y + WALL, a.z + fa[1] * 0.02], [b.x + fb[0] * 0.02, b.y + WALL, b.z + fb[1] * 0.02], [bb[0], b.y + WALL, bb[1]], [ba[0], a.y + WALL, ba[1]]]), [[0, 1, 0]], flat);
          quad(q, turn([[bb[0], b.y - 0.9, bb[1]], [ba[0], a.y - 0.9, ba[1]], [ba[0], a.y + WALL, ba[1]], [bb[0], b.y + WALL, bb[1]]]),
            turn([[-fb[0], 0, -fb[1]], [-fa[0], 0, -fa[1]], [-fa[0], 0, -fa[1]], [-fb[0], 0, -fb[1]]]), flat);
        } else {
          /* a thin sheet: the same cloth from behind, unprinted */
          sheet(post, -0.5, WALL, -0.05, false);
        }
        continue;
      }
      /* THREE BEAMS, no two lengths of them hit alike, and the posts */
      const group = Math.floor(k / 7) * 3 + (sg > 0 ? 91 : 0);
      for (let r = 0; r < 3; r += 1) {
        const old = chance(group + r * 0.37);
        sheet(steel[old < 0.5 ? 0 : (old < 0.86 ? 1 : 2)], 0.03 + r * 0.355, 0.35 + r * 0.355, 0.02 - (r === 1 ? 0.012 : 0), any > 0.5);
      }
      const um = (post.u0 + post.u1) / 2;
      const flat = [[um, post.v0], [um, post.v0], [um, post.v1], [um, post.v1]];
      for (let r = 0; r < 2; r += 1) {
        const t = r * 0.5 + 0.25;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const z = a.z + (b.z - a.z) * t;
        const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const tx = ((b.x - a.x) / l) * 0.07;
        const tz = ((b.z - a.z) / l) * 0.07;
        const [nx, nz] = fa;
        quad(q, turn([[x - tx - nx * 0.05, y - 0.7, z - tz - nz * 0.05], [x + tx - nx * 0.05, y - 0.7, z + tz - nz * 0.05], [x + tx - nx * 0.05, y + 1.09, z + tz - nz * 0.05], [x - tx - nx * 0.05, y + 1.09, z - tz - nz * 0.05]]), [[nx, 0, nz]], flat);
        if (!low) {
          quad(q, turn([[x - nx * 0.05, y - 0.7, z - nz * 0.05], [x - nx * 0.24, y - 0.7, z - nz * 0.24], [x - nx * 0.24, y + 1.09, z - nz * 0.24], [x - nx * 0.05, y + 1.09, z - nz * 0.05]]), [[tx * 14, 0, tz * 14]], flat);
        }
      }
    }
  }
  /* THE BOARDS AND SIGNS: one quad each, and one for every logo on one that is
   * a partner's. Three in four of the makers' are, and so are the long ones that
   * only said WebFPV, shared between as many as fit. */
  let nth = 0;
  for (const p of B.prints) {
    const [fx, fz] = p.face ? { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] }[p.face] : [p.hx, p.hz];
    const rx = fz;
    const rz = -fx;
    const h = p.h / 2;
    const x = p.x + fx * 0.02;
    const z = p.z + fz * 0.02;
    const into = bins.of(p.x, p.z);
    const lay = (u, l, r) => quad(into, [[x + rx * l, p.y - h, z + rz * l], [x + rx * r, p.y - h, z + rz * r], [x + rx * r, p.y + h, z + rz * r], [x + rx * l, p.y + h, z + rz * l]],
      [[fx, 0, fz]], [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]]);
    const shape = p.w / p.h;
    let theirs = [];
    if (p.print === 'webfpv' && shape > 6) {
      theirs = shares.row(shape, p.h);
    } else if (SPARE.has(p.print)) {
      nth += 1;
      const k = nth % 4 ? shares.next(shape, p.w) : -1;
      theirs = k >= 0 ? [[k, 1]] : [];
    }
    if (!theirs.length) {
      lay(cellOf(p.print), -p.w / 2, p.w / 2);
      if (p.post) {
        /* one on a post of its own is seen from behind too, and is steel there:
         * it was the same number the wrong way round */
        const u = cellOf('post');
        const at = (l, y) => [p.x - fx * 0.02 + rx * l, y, p.z - fz * 0.02 + rz * l];
        const w = p.w / 2;
        quad(into, [at(w, p.y - h), at(-w, p.y - h), at(-w, p.y + h), at(w, p.y + h)], [[-fx, 0, -fz]], [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]]);
      }
      continue;
    }
    let l = -p.w / 2;
    for (const [k, share] of theirs) {
      const { times, part } = cutOf(list[k], shape * share);
      const c = cellOf(`p${k}`);
      const m = (c.u0 + c.u1) / 2;
      const w = ((c.u1 - c.u0) / 2) * part;
      const each = (p.w * share) / times;
      metres[k] += p.w * share;
      for (let i = 0; i < times; i += 1) {
        lay({ ...c, u0: m - w, u1: m + w }, l, l + each);
        l += each;
      }
    }
  }
  const mat = cel({
    color: 0xffffff, map: tex, bands: 2, tint: 0x5e5880, side: THREE.DoubleSide, cache: false,
  });
  const unworn = low ? null : worn(mat, 'cloth', 0.35);
  const meshes = bins.meshes(mat, 'walls', { cast: !low });
  return {
    meshes,
    sold: Object.fromEntries(list.map((p, k) => [p.slug, metres[k]])),
    material: mat,
    dispose() {
      for (const m of meshes) {
        m.geometry.dispose();
      }
      tex.dispose();
      mat.dispose();
      if (unworn) {
        unworn();
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* The tyres                                                           */
/* ------------------------------------------------------------------ */

/* How each length of a wall's tyres is held: '' loose, 'belt' tied in the
 * circuit's two colours, 'sold' tied in somebody's board. A stack of them is
 * tied from end to end or not at all. */
function tied(run, look) {
  const P = run.pts;
  const n = P.length;
  const out = P.map(() => '');
  const has = (k) => P[(k + n) % n].tyre && P[(k + 1 + n) % n].tyre;
  let how = '';
  let nth = 0;
  for (let k = 0; k < n; k += 1) {
    if (!has(k)) {
      continue;
    }
    if (!has(k - 1) || k === 0) {
      how = chance(k + run.side * 7) < look.tied ? 'belt' : '';
      nth = 0;
    }
    out[k] = how && nth % 11 > 6 ? 'sold' : how;
    nth += 1;
  }
  return out;
}

/*
 * Rows of tyres three high in front of a wall. Half a column is a few flats
 * across and a groove between each, on vertex colours, and the wall behind
 * hides the rest of it. Where a belt is round them (`wallMeshes` hangs it)
 * only what shows over it is built, but for the two at the ends; where there
 * is none, every third is painted.
 */
export function tyreMeshes(B, material, low) {
  const look = LOOK[circuit().id] || LOOK.gteifel;
  const bins = new Bins([['color', 3]]);
  const hue = (hex) => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  };
  const BLACK = hue(0x34323c);
  const DUSTY = hue(0x45414a);
  const GROOVE = hue(0x17161c);
  const PAINT = look.belt.map(hue);
  const D = 0.66;
  const ROW = 0.31;
  const F = low ? 2 : 5;
  for (const run of B.barriers) {
    const P = run.pts;
    const n = P.length;
    const sg = run.side;
    const ties = tied(run, look);
    let col = 0;
    for (let k = 0; k < n; k += 1) {
      const a = P[k];
      const b = P[(k + 1) % n];
      if (a.gone || !a.tyre || !b.tyre) {
        continue;
      }
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      const tx = (b.x - a.x) / L;
      const tz = (b.z - a.z) / L;
      const nx = sg * tz;
      const nz = -sg * tx;
      const m = Math.max(1, Math.round(L / D));
      const first = !P[(k + n - 1) % n].tyre;
      const last = !P[(k + 2) % n].tyre;
      for (let q = 0; q < m; q += 1) {
        const t = (q + 0.5) / m;
        const x = a.x + (b.x - a.x) * t + nx * 0.04;
        const z = a.z + (b.z - a.z) * t + nz * 0.04;
        const y = a.y + (b.y - a.y) * t - 0.03;
        const G = bins.of(x, z);
        const r = (L / m) * 0.5;
        const from = ties[k] && !(first && q === 0) && !(last && q === m - 1) ? 2 : 0;
        const plain = col % 5 === 2 ? DUSTY : BLACK;
        const paint = from || ties[k] ? plain : (col % 6 === 0 ? PAINT[0] : (col % 6 === 3 ? PAINT[1] : plain));
        col += 1;
        /* rings: foot, belly and top of each tyre */
        const rings = [];
        for (let h = from; h < 3; h += 1) {
          const y0 = y + h * ROW;
          if (low) {
            /* a tyre is a bulge: in, out, in */
            rings.push([y0 + 0.02, r * 0.84, GROOVE], [y0 + ROW * 0.5, r, paint]);
          } else {
            rings.push([y0, r * 0.86, GROOVE], [y0 + ROW * 0.24, r, paint], [y0 + ROW * 0.78, r, paint], [y0 + ROW, r * 0.86, GROOVE]);
          }
        }
        if (low) {
          rings.push([y + ROW * 3, r * 0.86, GROOVE]);
        }
        const base = G.n;
        for (const [ry, rr, c] of rings) {
          for (let f = 0; f <= F; f += 1) {
            const an = Math.PI * (f / F);
            const c1 = Math.cos(an);
            const s1 = Math.sin(an);
            G.pos.push(x + tx * rr * c1 + nx * rr * s1, ry, z + tz * rr * c1 + nz * rr * s1);
            G.nor.push(tx * c1 + nx * s1, 0.05, tz * c1 + nz * s1);
            G.color.push(...c);
          }
        }
        /* the lid, and the hole in the middle of a tyre */
        const lid = G.n + rings.length * (F + 1);
        const holes = low ? [[0.86, paint]] : [[0.86, paint], [0.45, GROOVE]];
        for (const [e, c] of holes) {
          for (let f = 0; f <= F; f += 1) {
            const an = Math.PI * (f / F);
            G.pos.push(x + tx * r * e * Math.cos(an) + nx * r * e * Math.sin(an), y + ROW * 3 + (e < 0.8 ? 0.004 : 0), z + tz * r * e * Math.cos(an) + nz * r * e * Math.sin(an));
            G.nor.push(0, 1, 0);
            G.color.push(...c);
          }
        }
        G.n += (rings.length + holes.length) * (F + 1);
        const put = (i0, i1, i2, i3) => (sg > 0 ? G.idx.push(i0, i2, i1, i0, i3, i2) : G.idx.push(i0, i1, i2, i0, i2, i3));
        for (let h = 0; h + 1 < rings.length; h += 1) {
          if (!low && h % 4 === 3) {
            continue;
          }
          for (let f = 0; f < F; f += 1) {
            const p0 = base + h * (F + 1) + f;
            put(p0, p0 + 1, p0 + F + 2, p0 + F + 1);
          }
        }
        for (let e = 0; e < holes.length; e += 1) {
          const at = lid + e * (F + 1);
          for (let f = 1; f + 1 <= F; f += 1) {
            if (sg > 0) {
              G.idx.push(at, at + f + 1, at + f);
            } else {
              G.idx.push(at, at + f, at + f + 1);
            }
          }
        }
      }
    }
  }
  return bins.meshes(material, 'tyres', { cast: !low });
}

/* The half tyre over the ridge road: a tyre's own section turned through
 * half a circle, its name round the side in raised white. */
export function tyreArch(A, material) {
  const { r0, r1, wide } = A;
  const w = wide;
  const prof = [
    [r0, -w * 0.72, 0x2c2a33], [r0 + 0.35, -w * 0.92, 0x2c2a33], [r0 + 0.5, -w * 0.95, 0xe9e4da], [r0 + 0.95, -w, 0xe9e4da], [r0 + 1.05, -w * 1.01, 0x34323c],
    [r1 - 0.75, -w * 0.98, 0x34323c], [r1 - 0.6, -w * 0.96, 0xd9372f], [r1 - 0.42, -w * 0.94, 0xd9372f], [r1 - 0.36, -w * 0.93, 0x2c2a33], [r1, -w * 0.78, 0x2c2a33],
    [r1, -w * 0.4, 0x2c2a33], [r1 - 0.22, -w * 0.38, 0x17161c], [r1 - 0.22, -w * 0.3, 0x17161c], [r1 + 0.03, -w * 0.28, 0x34323c],
    [r1 + 0.03, w * 0.28, 0x34323c], [r1 - 0.22, w * 0.3, 0x17161c], [r1 - 0.22, w * 0.38, 0x17161c], [r1, w * 0.4, 0x2c2a33],
    [r1, w * 0.78, 0x2c2a33], [r1 - 0.36, w * 0.93, 0x2c2a33], [r1 - 0.42, w * 0.94, 0xd9372f], [r1 - 0.6, w * 0.96, 0xd9372f], [r1 - 0.75, w * 0.98, 0x34323c],
    [r0 + 1.05, w * 1.01, 0x34323c], [r0 + 0.95, w, 0xe9e4da], [r0 + 0.5, w * 0.95, 0xe9e4da], [r0 + 0.35, w * 0.92, 0x2c2a33], [r0, w * 0.72, 0x2c2a33], [r0, -w * 0.72, 0x2c2a33],
  ];
  const N = 72;
  const pos = [];
  const col = [];
  const c0 = new THREE.Color();
  const P = (a, r, o) => [A.x - A.hz * r * Math.cos(a) + A.hx * o, A.y + r * Math.sin(a), A.z + A.hx * r * Math.cos(a) + A.hz * o];
  for (let k = 0; k < N; k += 1) {
    const a0 = (Math.PI * k) / N;
    const a1 = (Math.PI * (k + 1)) / N;
    for (let q = 0; q + 1 < prof.length; q += 1) {
      const p = prof[q];
      const e = prof[q + 1];
      /* blocks cut in the shoulder: every other one stands proud */
      const cut = (r) => (r >= r1 && k % 2 ? r - 0.16 : r);
      const v = [P(a0, cut(p[0]), p[1]), P(a0, cut(e[0]), e[1]), P(a1, cut(e[0]), e[1]), P(a1, cut(p[0]), p[1])];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(...v[i]);
        c0.set(p[2] === e[2] ? p[2] : 0x2c2a33);
        col.push(c0.r, c0.g, c0.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material);
  m.name = 'tyre arch';
  m.castShadow = true;
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  return m;
}

/* ------------------------------------------------------------------ */
/* What is turned to the road                                          */
/* ------------------------------------------------------------------ */

/* ./trackside.js's spans: oblongs at any heading, five faces each. */
export function spanMeshes(list, material, low) {
  const bins = new Bins([['color', 3]]);
  const c0 = new THREE.Color();
  for (const b of list) {
    const q = bins.of(b.x, b.z);
    c0.set(b.c);
    const rx = -b.hz;
    const rz = b.hx;
    const at = (u, v, y) => [b.x + b.hx * u * b.along + rx * v * b.across, y, b.z + b.hz * u * b.along + rz * v * b.across];
    const face = (p, n, k) => {
      const id = q.n;
      for (const v of p) {
        q.pos.push(...v);
        q.nor.push(...n);
        q.color.push(c0.r * k, c0.g * k, c0.b * k);
      }
      q.n += 4;
      q.idx.push(id, id + 1, id + 2, id, id + 2, id + 3);
    };
    face([at(1, -1, b.y0), at(1, -1, b.y1), at(1, 1, b.y1), at(1, 1, b.y0)], [b.hx, 0, b.hz], 1);
    face([at(-1, 1, b.y0), at(-1, 1, b.y1), at(-1, -1, b.y1), at(-1, -1, b.y0)], [-b.hx, 0, -b.hz], 1);
    face([at(1, 1, b.y0), at(1, 1, b.y1), at(-1, 1, b.y1), at(-1, 1, b.y0)], [rx, 0, rz], 0.94);
    face([at(-1, -1, b.y0), at(-1, -1, b.y1), at(1, -1, b.y1), at(1, -1, b.y0)], [-rx, 0, -rz], 0.94);
    face([at(-1, -1, b.y1), at(-1, 1, b.y1), at(1, 1, b.y1), at(1, -1, b.y1)], [0, 1, 0], 1);
    face([at(-1, 1, b.y0), at(-1, -1, b.y0), at(1, -1, b.y0), at(1, 1, b.y0)], [0, -1, 0], 0.8);
  }
  return bins.meshes(material, 'spans', { cast: !low });
}

/* What the crowd has painted on the road. */
export const CHALK = ['GO GO GO', 'FLAT OUT', 'HELLO MUM', 'LIFT? NO', 'TENGU!', 'SHIDEN', 'RAIKO 7', 'OKAMI', 'LATE BRAKER', 'KEEP LEFT', 'SEND IT', 'NO FEAR', 'FULL GAS', 'WebFPV', 'HOLD ON', 'AGAIN!'];

const PAPER = '#f8f4e8';
const GOLD = '#f4b92f';
const NAVY = '#223a70';

/*
 * THE CORNERS' NAMES on their boards and THE PAINT ON THE ROAD, on one page
 * drawn here. The boards are paper on navy and the paint is rolled on by
 * hand: broken up, no two letters square. Returns { meshes, dispose }.
 *
 * The page is drawn at half the size on Low, and smaller at every setting the
 * more names there are, or the words of a long circuit are a fifth of all its
 * pictures. It is four across once there are more than two dozen: a long
 * circuit has eighty, and a page taller than 4096 is one some phones cannot
 * hold.
 */
export function wordMeshes(B, cel, low) {
  const names = [...new Set(B.names.map((n) => n.text))];
  const cols = names.length > 24 ? 4 : 2;
  const cw = 512;
  const ch = 128;
  const rows = Math.ceil(names.length / cols) + CHALK.length / cols;
  const fine = low ? (names.length > 64 ? 0.4 : 0.5) : (names.length > 30 ? 0.6 : 1);
  const tall = ch * rows;
  const c = document.createElement('canvas');
  c.width = cw * cols * fine;
  c.height = tall * fine;
  const g = c.getContext('2d');
  g.scale(fine, fine);
  let seed = 4211;
  const R = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  names.forEach((t, i) => {
    const x = (i % cols) * cw;
    const y = Math.floor(i / cols) * ch;
    g.fillStyle = NAVY;
    g.fillRect(x, y, cw, ch);
    g.fillStyle = GOLD;
    g.fillRect(x, y + ch - 16, cw, 10);
    g.fillStyle = PAPER;
    g.font = 'italic 900 74px Inter, "Arial Black", Arial, sans-serif';
    g.fillText(t, x + cw / 2, y + 56, cw - 44);
  });
  const from = Math.ceil(names.length / cols) * ch;
  CHALK.forEach((t, i) => {
    const x = (i % cols) * cw;
    const y = from + Math.floor(i / cols) * ch;
    g.save();
    g.beginPath();
    g.rect(x + 4, y + 4, cw - 8, ch - 8);
    g.clip();
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineJoin = 'round';
    g.lineWidth = 5;
    const letters = [...t];
    const step = Math.min(56, (cw - 50) / letters.length);
    letters.forEach((l, k) => {
      g.save();
      g.translate(x + cw / 2 + (k - (letters.length - 1) / 2) * step, y + ch / 2 + (R() - 0.5) * 12);
      g.rotate((R() - 0.5) * 0.2);
      g.font = `900 ${84 + R() * 14}px "Arial Narrow", "Comic Sans MS", Arial, sans-serif`;
      g.scale(Math.min(1, step / 58), 1);
      g.fillText(l, 0, 0);
      g.restore();
    });
    /* where the roller ran dry and the cars have been over it */
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 90; k += 1) {
      g.globalAlpha = 0.4 + 0.6 * R();
      g.fillRect(x + R() * cw, y + R() * ch, 4 + 40 * R(), 1 + 2.4 * R());
    }
    g.restore();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 2 : 8;
  const cell = (i, top) => {
    const u = (i % cols) / cols;
    const v = 1 - (top + Math.floor(i / cols) * ch) / tall;
    return { u0: u + 0.002, u1: u + 1 / cols - 0.002, v1: v - 0.001, v0: v - ch / tall + 0.001 };
  };
  const mats = [];
  const out = [];
  if (B.names.length) {
    const bins = new Bins([['uv', 2]], 2);
    for (const n of B.names) {
      const q = bins.of(n.x, n.z);
      const u = cell(names.indexOf(n.text), 0);
      const rx = n.hz;
      const rz = -n.hx;
      const id = q.n;
      for (const [a, b, uu, vv] of [[-1, -1, u.u0, u.v0], [1, -1, u.u1, u.v0], [1, 1, u.u1, u.v1], [-1, 1, u.u0, u.v1]]) {
        q.pos.push(n.x + (rx * a * n.w) / 2, n.y + (b * n.h) / 2, n.z + (rz * a * n.w) / 2);
        q.nor.push(n.hx, 0, n.hz);
        q.uv.push(uu, vv);
      }
      /* and its back, which is the paint of the board and no writing */
      for (const [a, b] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) {
        q.pos.push(n.x + (rx * a * n.w) / 2, n.y + (b * n.h) / 2, n.z + (rz * a * n.w) / 2);
        q.nor.push(-n.hx, 0, -n.hz);
        q.uv.push(u.u0 + 0.004, u.v1 - 0.004);
      }
      q.n += 8;
      q.idx.push(id, id + 1, id + 2, id, id + 2, id + 3, id + 4, id + 5, id + 6, id + 4, id + 6, id + 7);
    }
    const mat = cel({
      color: 0xffffff, map: tex, bands: 2, tint: 0x5e5880, cache: false,
    });
    mats.push(mat);
    out.push(...bins.meshes(mat, 'boards'));
  }
  if (B.chalk.length) {
    const Rg = ring();
    const INKS = [0xf6f2ea, 0xf4c83c, 0xf6f2ea, 0xe2574c].map((h) => new THREE.Color(h));
    const bins = new Bins([['uv', 2], ['color', 3]], 2);
    for (const k of B.chalk) {
      const u = cell(k.t, from);
      const ink = INKS[k.c];
      const cs = Math.cos(k.turn);
      const sn = Math.sin(k.turn);
      const W2 = k.w / 2;
      /* drawn long down the road, as it is read from a seat a metre up */
      const H2 = k.w * 0.72;
      /* cut in four along the road, so it lies on a crest */
      let q = null;
      let was = -1;
      for (let j = 0; j <= 4; j += 1) {
        const row = [];
        for (const a of [-1, 1]) {
          const e = -1 + j / 2;
          const across = a * W2 * cs - e * H2 * sn;
          const on = a * W2 * sn + e * H2 * cs;
          const s = (k.s + on + Rg.length) % Rg.length;
          const uu = s / Rg.step;
          const i = Math.floor(uu) % Rg.n;
          const i2 = (i + 1) % Rg.n;
          const t = uu - Math.floor(uu);
          const d = Math.max(-Rg.half[i] + 0.4, Math.min(Rg.half[i] - 0.4, k.d + across));
          const y = roadHeight(Rg, i, i2, t, d) + 0.012;
          const x = Rg.x[i] + (Rg.x[i2] - Rg.x[i]) * t - Rg.hz[i] * d;
          const z = Rg.z[i] + (Rg.z[i2] - Rg.z[i]) * t + Rg.hx[i] * d;
          row.push([x, y, z, a < 0 ? u.u0 : u.u1, u.v0 + ((u.v1 - u.v0) * j) / 4]);
        }
        q = q || bins.of(row[0][0], row[0][2]);
        const id = q.n;
        for (const r of row) {
          q.pos.push(r[0], r[1], r[2]);
          q.nor.push(0, 1, 0);
          q.uv.push(r[3], r[4]);
          q.color.push(ink.r, ink.g, ink.b);
        }
        q.n += 2;
        if (was >= 0) {
          q.idx.push(was, was + 1, id + 1, was, id + 1, id);
        }
        was = id;
      }
    }
    const mat = cel({
      color: 0xffffff, map: tex, vertexColors: true, alphaTest: 0.5, key: 'gtChalk', bands: 2, tint: 0x5e5880, cache: false,
    });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -4;
    mats.push(mat);
    out.push(...bins.meshes(mat, 'chalk', { order: 2 }));
  }
  return {
    meshes: out,
    dispose() {
      for (const m of out) {
        m.geometry.dispose();
      }
      for (const m of mats) {
        m.dispose();
      }
      tex.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Flags, the fence and the lights                                     */
/* ------------------------------------------------------------------ */

/* Every flag in one mesh, blown by the vertex shader: 24 triangles each. */
export function flagMesh(list, cel, colourOf, low, panels = []) {
  const nx = low ? 3 : 6;
  const pos = [];
  const nor = [];
  const col = [];
  const at = [];
  const idx = [];
  const W = 2.1;
  const H = 1.25;
  list.forEach((f, k) => {
    const c = new THREE.Color(colourOf(f.m));
    const base = pos.length / 3;
    /* `band`: the strip by the pole in white, so that one stood on a hut's
     * roof reads as a flag and not as a board nobody has written on. Its far
     * edge is a second pair of corners in the same place, and no triangle. */
    const n = f.band ? nx + 1 : nx;
    for (let i = 0; i <= n; i += 1) {
      const white = f.band && i < 2;
      for (let j = 0; j < 2; j += 1) {
        const u = f.band ? Math.max(0, i - 1 + (i === 1 ? 1 : 0)) / nx : i / nx;
        pos.push(f.x + u * W * 0.94, f.y - 0.08 - j * H * (1 - u * 0.12), f.z + u * W * 0.34);
        nor.push(-0.34, 0.1, 0.94);
        const s = i === 0 ? 0.86 : 1;
        col.push((white ? 0.9 : c.r) * s, (white ? 0.88 : c.g) * s, (white ? 0.82 : c.b) * s);
        at.push(u, (k * 0.731) % 6.28);
      }
    }
    for (let i = 0; i < n; i += 1) {
      if (f.band && i === 1) {
        continue;
      }
      const a = base + i * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  });
  const faces = panelMesh(panels, {
    pos, nor, col, at, idx,
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('gtWave', new THREE.Float32BufferAttribute(at, 2));
  g.setIndex(idx);
  const time = { value: 0 };
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5e5880, side: THREE.DoubleSide, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function gtFlag(shader, r) {
    if (user) {
      user.call(this, shader, r);
    }
    shader.uniforms.uGtT = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 gtWave;\nuniform float uGtT;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  { float w = cos( gtWave.x * 5.5 - uGtT * 5.2 + gtWave.y ) * gtWave.x; objectNormal = normalize( objectNormal + vec3( -w * 0.9, 0.0, -w * 0.3 ) ); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float w = sin( gtWave.x * 5.5 - uGtT * 5.2 + gtWave.y ) * gtWave.x; transformed.xz += vec2( -0.34, 0.94 ) * w * 0.26; transformed.y -= gtWave.x * gtWave.x * 0.16 + w * 0.05; }`);
  };
  mat.customProgramCacheKey = () => 'gtFlag';
  const m = new THREE.Mesh(g, mat);
  m.name = 'flags';
  m.frustumCulled = false;
  m.castShadow = false;
  m.receiveShadow = false;
  m.matrixAutoUpdate = false;
  return {
    mesh: m,
    time,
    panels: new Panels(panels, faces, g.attributes.color),
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}

/* The catch fence: posts are its own thin strips and the wire is lines, so
 * it is seen through. */
export function fenceLines(list) {
  const pos = [];
  for (const f of list) {
    const top = f.y + f.h;
    for (let y = f.y + 1.2; y <= top + 0.01; y += 0.42) {
      pos.push(f.x0, y, f.z, f.x1, y, f.z);
    }
    for (let x = f.x0; x <= f.x1; x += 1.05) {
      pos.push(x, f.y + 1, f.z, x, top, f.z);
    }
    for (let x = f.x0; x <= f.x1; x += 5.25) {
      for (const o of [-0.05, 0, 0.05]) {
        pos.push(x + o, f.y, f.z, x + o, top - 0.5, f.z, x + o, top - 0.5, f.z, x + o, top + 0.5, f.z - 0.7);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0x4a4858, transparent: true, opacity: 0.5 });
  const m = new THREE.LineSegments(g, mat);
  m.name = 'fence';
  m.matrixAutoUpdate = false;
  return {
    mesh: m,
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}

/* The five lights. `set(n)` lights the first n; -1 is all of them out. */
export function startLights(list) {
  const disc = new THREE.CircleGeometry(0.34, 20);
  disc.rotateY(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const m = new THREE.InstancedMesh(disc, mat, list.length * 2);
  m.name = 'start lights';
  m.frustumCulled = false;
  /* a place with none has nothing to make ready for the card every frame */
  m.visible = list.length > 0;
  const M = new THREE.Matrix4();
  const OFF = new THREE.Color(0x3a1518);
  const ON = new THREE.Color(3.2, 0.24, 0.16);
  list.forEach((l, k) => {
    m.setMatrixAt(k * 2, M.makeTranslation(l.x, l.y + 0.26, l.z).clone());
    m.setMatrixAt(k * 2 + 1, M.makeTranslation(l.x, l.y - 0.4, l.z).clone());
    m.setColorAt(k * 2, OFF);
    m.setColorAt(k * 2 + 1, OFF);
  });
  let was = 0;
  return {
    mesh: m,
    set(n) {
      if (n === was) {
        return;
      }
      was = n;
      for (let k = 0; k < list.length; k += 1) {
        const c = k < n ? ON : OFF;
        m.setColorAt(k * 2, c);
        m.setColorAt(k * 2 + 1, c);
      }
      m.instanceColor.needsUpdate = true;
    },
    dispose() {
      disc.dispose();
      mat.dispose();
      m.dispose();
    },
  };
}
