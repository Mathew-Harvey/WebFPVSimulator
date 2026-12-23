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
  circuit, ring, roadHeight,
} from './course.js';
import { circuitGround, quayZ, SEA } from './ground.js';
import { racePath, speedsFor } from '../../game/gt/line.js';
import { GT3_CARS } from '../../car/specs-gt3.js';

/* The long lap is cut coarser: twenty kilometres in squares of 175 m is a
 * draw call too many down every straight. */
const squareOf = () => (ring().length > 9000 ? 300 : 175);

/* ------------------------------------------------------------------ */
/* Meshes by the square                                                */
/* ------------------------------------------------------------------ */

class Bins {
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
   * verge out to the wall, 11 behind it */
  const place = (side, i, c) => {
    if (c === 0) {
      return 0;
    }
    const half = R.half[i];
    if (c === 1) {
      return half;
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
    const lo = Math.abs(d) < R.half[i] - o ? -R.bank[i] : (roadHeight(R, i, j, 0, d + o) - roadHeight(R, i, j, 0, d - o)) / (2 * o);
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
      const cols = [0, 1, ...(kerbed ? KERBED : []), ...(deep ? WIDE : NEAR)];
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
  const PADS = circuit().pads;
  const wet = circuit().sea;
  const { H, nx, nz, x0, z0, step } = G.grid;
  /* the land is a few hundred triangles to a square: it is cut coarser, a
   * quarter of the draw calls for a little more of it out of sight */
  const bins = new Bins([['dhAt', 4]], 2);
  const at = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  const pad = (x, z) => {
    let k = 0;
    for (const p of PADS) {
      const d = Math.max(p.x0 - x, x - p.x1, p.z0 - z, z - p.z1, 0);
      k = Math.max(k, 1 - d / 9);
    }
    return k;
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
    q.dhAt.push(Math.sqrt(gx * gx + gz * gz), G.crown[id] > 0 ? -Math.min(1, G.crown[id] / 9) : pad(x, z), Math.min(60, G.past[id]), at(i, j));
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
/* The page of prints                                                  */
/* ------------------------------------------------------------------ */

const PW = 512;
const PH = 128;
/* Two to a row, but for the long ones, which have a row each and are drawn
 * for a board thirteen times as wide as it is high. */
const LONG = ['ring', 'webfpv', 'grid', 'one', 'two'];
const SHORT = ['tengu', 'shiden', 'raiko', 'okami', 'fly', 'ringS', 'petal', 'stripe', 'wave', 'check', 'chevR', 'chevL', 'steel', 'concrete', 'boards', 'bolt'];
const ROWS = LONG.length + SHORT.length / 2;
const RUN = ['tengu', 'ringS', 'fly', 'shiden', 'stripe', 'raiko', 'petal', 'fly', 'okami', 'ringS', 'wave', 'bolt'];

/* { u0, u1, v0, v1 } of a print. */
function cellOf(name) {
  const l = LONG.indexOf(name);
  if (l >= 0) {
    return { u0: 0.001, u1: 0.999, v0: 1 - (l + 1) / ROWS + 0.0006, v1: 1 - l / ROWS - 0.0006 };
  }
  const b = ['b150', 'b100', 'b50'].indexOf(name);
  const k = SHORT.indexOf(b >= 0 ? 'boards' : name);
  const row = LONG.length + Math.floor(k / 2);
  const v = { v0: 1 - (row + 1) / ROWS + 0.0006, v1: 1 - row / ROWS - 0.0006 };
  const u = (k % 2) / 2;
  if (b >= 0) {
    return { ...v, u0: u + b / 8 + 0.001, u1: u + (b + 1) / 8 - 0.001 };
  }
  return { ...v, u0: u + 0.001, u1: u + 0.499 };
}

const INK = '#1d1a2b';
const PAPER = '#f8f4e8';
const RED = '#d9372f';
const GOLD = '#f4b92f';
const NAVY = '#223a70';
const TEAL = '#1f8f86';
const PINK = '#f2a0b6';

function drawPrints(K) {
  const W = circuit().words;
  const c = document.createElement('canvas');
  c.width = PW * 2 * K;
  c.height = PH * ROWS * K;
  const g = c.getContext('2d');
  g.scale(K, K);
  const word = (text, x, y, size, fill, o = {}) => {
    g.font = `italic 900 ${size}px Inter, "Arial Black", Arial, sans-serif`;
    g.textAlign = o.align || 'center';
    g.textBaseline = 'middle';
    if (o.line) {
      g.lineJoin = 'round';
      g.lineWidth = o.lw || 9;
      g.strokeStyle = o.line;
      g.strokeText(text, x, y, o.max || PW - 40);
    }
    g.fillStyle = fill;
    g.fillText(text, x, y, o.max || PW - 40);
  };
  const field = (fill, w) => {
    g.fillStyle = fill;
    g.fillRect(0, 0, w, PH);
  };
  const slash = (x, w, fill, lean = 30) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(x + lean, 0);
    g.lineTo(x + w + lean, 0);
    g.lineTo(x + w - lean, PH);
    g.lineTo(x - lean, PH);
    g.fill();
  };
  const petal = (x, y, r, fill) => {
    for (let k = 0; k < 5; k += 1) {
      g.save();
      g.translate(x, y);
      g.rotate((k / 5) * Math.PI * 2);
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(r * 0.7, -r * 0.4, r * 0.5, -r * 1.05, r * 0.12, -r);
      g.lineTo(0, -r * 0.84);
      g.lineTo(-r * 0.12, -r);
      g.bezierCurveTo(-r * 0.5, -r * 1.05, -r * 0.7, -r * 0.4, 0, 0);
      g.fill();
      g.restore();
    }
  };
  /* the ring's own mark: a comet round a circle */
  const comet = (x, y, r, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0.5, Math.PI * 2 - 0.35);
    g.arc(x + r * 0.1, y + r * 0.05, r * 0.66, Math.PI * 2 - 0.35, 0.5, true);
    g.fill();
    g.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2 - 0.3;
      const q = k % 2 ? r * 0.17 : r * 0.5;
      g.lineTo(x + r * 0.86 + q * Math.cos(a), y - r * 0.2 + q * Math.sin(a));
    }
    g.fill();
  };
  /* the four makers' marks, one bold shape each */
  const mark = {
    tengu: (x, y, s, f) => { g.fillStyle = f; g.beginPath(); [[-40, -34], [0, -14], [40, -34], [26, 6], [0, 42], [-26, 6]].forEach(([a, b]) => g.lineTo(x + a * s, y + b * s)); g.fill(); },
    shiden: (x, y, s, f) => { g.fillStyle = f; g.beginPath(); [[8, -46], [-28, 8], [-4, 8], [-14, 46], [30, -12], [6, -12], [22, -46]].forEach(([a, b]) => g.lineTo(x + a * s, y + b * s)); g.fill(); },
    raiko: (x, y, s, f) => { g.fillStyle = f; for (let k = 0; k < 3; k += 1) { g.save(); g.translate(x, y); g.rotate((k / 3) * Math.PI * 2); g.beginPath(); g.arc(0, -20 * s, 19 * s, Math.PI * 0.75, Math.PI * 2.1); g.lineTo(26 * s, 2 * s); g.fill(); g.restore(); } },
    okami: (x, y, s, f) => { g.fillStyle = f; g.beginPath(); [[-42, -40], [-14, -20], [14, -20], [42, -40], [36, 6], [12, 24], [0, 44], [-12, 24], [-36, 6]].forEach(([a, b]) => g.lineTo(x + a * s, y + b * s)); g.fill(); },
  };
  const draw = {
    /* the long ones: laid out 13.4 wide to 1, then squashed to their row */
    ring: (w) => { field(NAVY, w); for (let k = 0; k < 5; k += 1) { slash(150 + k * 26, 13, k % 2 ? RED : PAPER, 26); slash(w - 290 + k * 26, 13, k % 2 ? RED : PAPER, 26); } comet(w / 2 - 520, 66, 44, GOLD); word(W.ring, w / 2 + 40, 69, 100, PAPER, { max: 960 }); },
    webfpv: (w) => { field(PAPER, w); slash(-20, 260, RED, 40); slash(w - 240, 300, RED, 40); word('WebFPV', w / 2 - 260, 68, 104, INK, { max: 620 }); word('RACING', w / 2 + 280, 68, 104, RED, { max: 520 }); },
    grid: (w) => { field(RED, w); for (let i = 0; i < 10; i += 1) { for (let j = 0; j < 4; j += 1) { if ((i + j) % 2) { g.fillStyle = PAPER; g.fillRect(i * 32, j * 32, 32, 32); g.fillRect(w - i * 32 - 32, j * 32, 32, 32); } } } word(W.straight, w / 2, 68, 92, PAPER, { max: 1050 }); },
    one: (w) => { field('#a82a26', w); word(W.one, w / 2, 68, 100, PAPER, { max: 700 }); comet(w / 2 - 420, 66, 40, GOLD); comet(w / 2 + 420, 66, 40, GOLD); },
    two: (w) => { field('#e7ddcc', w); word(W.two, w / 2, 68, 88, INK, { max: 900 }); g.fillStyle = GOLD; g.fillRect(80, 40, 250, 48); g.fillRect(w - 330, 40, 250, 48); },
    tengu: () => { field(PAPER, PW); slash(-24, 128, RED); mark.tengu(56, 64, 0.95, PAPER); word('TENGU', 320, 68, 98, INK, { max: 330 }); },
    shiden: () => { field('#3b2a78', PW); mark.shiden(64, 64, 1.05, GOLD); word('SHIDEN', 304, 68, 94, PAPER, { max: 350 }); },
    raiko: () => { field(GOLD, PW); mark.raiko(66, 66, 1, INK); word('RAIKO', 310, 68, 100, INK, { max: 340 }); },
    okami: () => { field('#dfe6ec', PW); mark.okami(62, 60, 1, NAVY); word('OKAMI', 310, 68, 98, NAVY, { max: 340 }); slash(PW - 40, 60, TEAL); },
    fly: () => { field(PAPER, PW); slash(PW - 66, 90, PINK); word('Web', PW / 2 - 118, 68, 88, INK); word('FPV', PW / 2 + 62, 68, 88, RED); },
    ringS: () => { field(NAVY, PW); comet(66, 66, 40, GOLD); word(W.short, 316, 68, 92, PAPER, { max: 350 }); },
    petal: () => { field('#f7dfe4', PW); [[64, 62, 44], [196, 78, 34], [310, 52, 46], [440, 74, 40]].forEach(([x, y, r]) => petal(x, y, r, '#ea7f9c')); },
    stripe: () => { field(PAPER, PW); [RED, INK, NAVY, GOLD, TEAL].forEach((f2, i) => slash(70 + i * 80, 50, f2, 46)); },
    wave: () => { field('#cfe6ea', PW); for (let r = 0; r < 3; r += 1) { for (let i = -1; i < 10; i += 1) { const x = i * 58 + (r % 2) * 29; const y = 74 + r * 32; for (const [q, f2] of [[34, NAVY], [26, PAPER], [18, NAVY], [10, PAPER]]) { g.fillStyle = f2; g.beginPath(); g.arc(x, y, q, Math.PI, 0); g.fill(); } } } },
    check: () => { field(PAPER, PW); g.fillStyle = INK; for (let i = 0; i < 16; i += 1) { for (let j = 0; j < 4; j += 1) { if ((i + j) % 2) { g.fillRect(i * 32, j * 32, 32, 32); } } } },
    bolt: () => { field(TEAL, PW); word('FULL THROTTLE', PW / 2, 68, 60, PAPER, { max: PW - 50 }); },
    boards: () => { field(PAPER, PW); ['150', '100', '50'].forEach((t, i) => { g.fillStyle = PAPER; g.fillRect(i * 128, 0, 128, 128); g.fillStyle = RED; g.fillRect(i * 128, 0, 128, 12); g.fillRect(i * 128, 116, 128, 12); g.save(); g.translate(i * 128 + 64, 68); g.scale(1.25, 1); word(t, 0, 0, 62, INK, { max: 96 }); g.restore(); }); },
    /* the steel: two ribs and a flat, bolted */
    steel: () => { field('#aab0ba', PW); [[0, 10, '#7d8492'], [10, 14, '#d6dbe2'], [24, 16, '#b9bfc9'], [40, 8, '#6f7685'], [48, 12, '#cdd3db'], [60, 14, '#aeb4bf'], [74, 8, '#6f7685'], [82, 30, '#969daa'], [112, 16, '#5b6170']].forEach(([y, h, f2]) => { g.fillStyle = f2; g.fillRect(0, y, PW, h); }); g.fillStyle = INK; for (let x = 32; x < PW; x += 64) { g.beginPath(); g.arc(x, 57, 3.4, 0, 7); g.fill(); } },
    concrete: () => { field('#b8b2ac', PW); g.fillStyle = '#a49e9b'; g.fillRect(0, 84, PW, 44); g.fillStyle = 'rgba(29,26,43,.55)'; for (let x = 0; x < PW; x += 128) { g.fillRect(x, 0, 3, PH); } g.fillStyle = RED; g.fillRect(0, 0, PW, 16); g.fillStyle = PAPER; for (let x = 0; x < PW; x += 64) { g.fillRect(x, 0, 32, 16); } },
  };
  const arrows = (dir) => {
    field(RED, PW);
    g.fillStyle = PAPER;
    for (let k = -1; k < 6; k += 1) {
      const x = k * 102.4 + 20;
      g.beginPath();
      [[0, 10], [38, 10], [80, 64], [38, 118], [0, 118], [42, 64]].forEach(([a, b]) => g.lineTo(dir > 0 ? x + a : x + 80 - a, b));
      g.fill();
    }
  };
  draw.chevR = () => arrows(1);
  draw.chevL = () => arrows(-1);

  let seed = 977;
  const R = (lo, hi) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return lo + (seed / 4294967296) * (hi - lo);
  };
  /* a season out of doors: rubber thrown up along the foot, scuffs in the
   * way of the cars, creases, and the hem's own shade */
  const wear = (w, k) => {
    for (let q = 0; q < (w / PW) * 11 * k; q += 1) {
      const x = R(-10, w);
      const l = R(24, 90);
      const h = R(5, 26);
      g.fillStyle = `rgba(48,42,52,${R(0.12, 0.4)})`;
      g.beginPath();
      g.moveTo(x, PH);
      for (let i = 0; i <= 8; i += 1) {
        g.lineTo(x + (l * i) / 8, PH - h * Math.sin((Math.PI * i) / 8) * R(0.4, 1.1));
      }
      g.fill();
    }
    for (let q = 0; q < (w / PW) * 5 * k; q += 1) {
      const x = R(0, w - 90);
      const y = R(30, PH - 14);
      const l = R(20, 90);
      const t = R(-0.12, 0.12);
      g.fillStyle = q % 3 ? 'rgba(250,244,232,.5)' : 'rgba(29,26,43,.6)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y + l * t - 1);
      g.lineTo(x + l * 0.4, y + l * t * 0.4 + R(1.2, 2.6));
      g.fill();
    }
    g.fillStyle = 'rgba(29,26,43,.16)';
    g.fillRect(0, 0, w, 4);
    g.fillRect(0, PH - 8, w, 8);
  };
  LONG.forEach((name, i) => {
    g.save();
    g.translate(0, i * PH);
    g.beginPath();
    g.rect(0, 0, PW * 2, PH);
    g.clip();
    const w = PH * 13.4;
    g.scale((PW * 2) / w, 1);
    draw[name](w);
    wear(w, 0.25);
    g.restore();
  });
  SHORT.forEach((name, i) => {
    g.save();
    g.translate((i % 2) * PW, (LONG.length + Math.floor(i / 2)) * PH);
    g.beginPath();
    g.rect(0, 0, PW, PH);
    g.clip();
    draw[name]();
    wear(PW, name === 'boards' ? 0.2 : 1);
    if (name !== 'boards' && name !== 'steel' && name !== 'concrete') {
      g.fillStyle = 'rgba(29,26,43,.5)';
      g.fillRect(0, 0, 2.5, PH);
    }
    g.restore();
  });
  return c;
}

/* ------------------------------------------------------------------ */
/* The walls                                                           */
/* ------------------------------------------------------------------ */

const WALL = 1.06;

/*
 * `B` is ./layout.js's: its barriers and prints. The wall is a top, a face
 * toward the road and a back; what is printed on it goes by the eight
 * metres, three or four of one maker's in a row as a circuit sells them, and
 * red arrows round the outside of every corner. Returns { meshes, material,
 * dispose }.
 */
export function wallMeshes(B, C, cel, worn, low, sharp) {
  const bins = new Bins([['uv', 2]]);
  const tex = new THREE.CanvasTexture(drawPrints(sharp));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 2 : 8;
  const quad = (x, z, pts, n, uvs) => {
    const q = bins.of(x, z);
    const at = q.n;
    pts.forEach((p, k) => {
      const m = n[k] || n[0];
      q.pos.push(p[0], p[1], p[2]);
      q.nor.push(m[0], m[1], m[2]);
      q.uv.push(uvs[k][0], uvs[k][1]);
    });
    q.n += 4;
    q.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const bends = C.corners.map((c) => ({ a: c.s0 - 6, b: c.s1 + 6, side: c.dir > 0 ? -1 : 1, r: c.radius }));
  for (const run of B.barriers) {
    const P = run.pts;
    const n = P.length;
    const sg = run.side;
    /* which way each foot of it faces, met with its neighbours: to the road */
    const face = P.map((p, k) => {
      const a = P[(k + n - 1) % n];
      const b = P[(k + 1) % n];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return [(sg * (b.z - a.z)) / l, (-sg * (b.x - a.x)) / l];
    });
    for (let k = 0; k < n; k += 1) {
      const a = P[k];
      const b = P[(k + 1) % n];
      const fa = face[k];
      const fb = face[(k + 1) % n];
      const bend = bends.find((c) => c.side === sg && a.s >= c.a && a.s <= c.b && c.r < 95);
      const group = Math.floor(k / 6);
      const name = bend ? (sg < 0 ? 'chevR' : 'chevL')
        : (group % 5 === 4 ? (a.city ? 'concrete' : 'steel') : RUN[(group * 5 + (sg > 0 ? 3 : 0)) % RUN.length]);
      const u = cellOf(name);
      /* the print reads left to right to whoever is on the road: down the
       * lap on the left hand, up it on the right */
      const [uA, uB] = sg < 0 ? [u.u0, u.u1] : [u.u1, u.u0];
      const y0 = -0.35;
      const off = 0.02;
      const pa = [a.x + fa[0] * off, a.z + fa[1] * off];
      const pb = [b.x + fb[0] * off, b.z + fb[1] * off];
      const v0 = u.v0;
      const front = [[pa[0], a.y + y0, pa[1]], [pb[0], b.y + y0, pb[1]], [pb[0], b.y + WALL, pb[1]], [pa[0], a.y + WALL, pa[1]]];
      const fuv = [[uA, v0], [uB, v0], [uB, u.v1], [uA, u.v1]];
      const fn = [[fa[0], 0, fa[1]], [fb[0], 0, fb[1]], [fb[0], 0, fb[1]], [fa[0], 0, fa[1]]];
      const turn = (arr) => (sg < 0 ? arr : [arr[1], arr[0], arr[3], arr[2]]);
      quad((a.x + b.x) / 2, (a.z + b.z) / 2, turn(front), turn(fn), turn(fuv));
      /* its top, and its back, in the wall's own stuff */
      const w = cellOf(a.city ? 'concrete' : 'steel');
      const T = 0.3;
      const ba = [a.x - fa[0] * T, a.z - fa[1] * T];
      const bb = [b.x - fb[0] * T, b.z - fb[1] * T];
      const top = [[pa[0], a.y + WALL, pa[1]], [pb[0], b.y + WALL, pb[1]], [bb[0], b.y + WALL, bb[1]], [ba[0], a.y + WALL, ba[1]]];
      const vm = w.v0 + (w.v1 - w.v0) * 0.5;
      quad(a.x, a.z, turn(top), [[0, 1, 0]], turn([[w.u0, vm], [w.u1, vm], [w.u1, vm + 0.004], [w.u0, vm + 0.004]]));
      const back = [[bb[0], b.y + y0 - 0.9, bb[1]], [ba[0], a.y + y0 - 0.9, ba[1]], [ba[0], a.y + WALL, ba[1]], [bb[0], b.y + WALL, bb[1]]];
      const bn = [[-fb[0], 0, -fb[1]], [-fa[0], 0, -fa[1]], [-fa[0], 0, -fa[1]], [-fb[0], 0, -fb[1]]];
      quad(a.x, a.z, turn(back), turn(bn), turn([[w.u0, w.v0], [w.u1, w.v0], [w.u1, w.v1], [w.u0, w.v1]]));
    }
  }
  /* THE BOARDS AND SIGNS: one quad each */
  for (const p of B.prints) {
    const [fx, fz] = p.face ? { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] }[p.face] : [p.hx, p.hz];
    const u = cellOf(p.print);
    const rx = fz;
    const rz = -fx;
    const w = p.w / 2;
    const h = p.h / 2;
    const x = p.x + fx * 0.02;
    const z = p.z + fz * 0.02;
    quad(p.x, p.z, [[x - rx * w, p.y - h, z - rz * w], [x + rx * w, p.y - h, z + rz * w], [x + rx * w, p.y + h, z + rz * w], [x - rx * w, p.y + h, z - rz * w]],
      [[fx, 0, fz]], [[u.u0, u.v0], [u.u1, u.v0], [u.u1, u.v1], [u.u0, u.v1]]);
  }
  const mat = cel({
    color: 0xffffff, map: tex, bands: 2, tint: 0x5e5880, side: THREE.DoubleSide, cache: false,
  });
  const unworn = low ? null : worn(mat, 'cloth', 0.35);
  const meshes = bins.meshes(mat, 'walls', { cast: !low });
  return {
    meshes,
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

/*
 * Rows of tyres three high in front of a wall, tied, every third column
 * white. Half a column is seven flats across and a groove between each, on
 * vertex colours, and the wall behind hides the rest of it.
 */
export function tyreMeshes(B, material, low) {
  const bins = new Bins([['color', 3]]);
  const hue = (hex) => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  };
  const BLACK = hue(0x34323c);
  const GROOVE = hue(0x17161c);
  const WHITE = hue(0xe9e4da);
  const RUST = hue(0xd9372f);
  const D = 0.66;
  const ROW = 0.31;
  const F = low ? 2 : 5;
  for (const run of B.barriers) {
    const P = run.pts;
    const n = P.length;
    const sg = run.side;
    let col = 0;
    for (let k = 0; k < n; k += 1) {
      const a = P[k];
      const b = P[(k + 1) % n];
      if (!a.tyre || !b.tyre) {
        continue;
      }
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      const tx = (b.x - a.x) / L;
      const tz = (b.z - a.z) / L;
      const nx = sg * tz;
      const nz = -sg * tx;
      const m = Math.max(1, Math.round(L / D));
      for (let q = 0; q < m; q += 1) {
        const t = (q + 0.5) / m;
        const x = a.x + (b.x - a.x) * t + nx * 0.04;
        const z = a.z + (b.z - a.z) * t + nz * 0.04;
        const y = a.y + (b.y - a.y) * t - 0.03;
        const G = bins.of(x, z);
        const r = (L / m) * 0.5;
        const paint = col % 6 === 0 ? RUST : (col % 6 === 3 ? WHITE : BLACK);
        col += 1;
        /* rings: foot, belly and top of each tyre */
        const rings = [];
        for (let h = 0; h < 3; h += 1) {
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
        /* the lid */
        const lid = G.n + rings.length * (F + 1);
        for (let f = 0; f <= F; f += 1) {
          const an = Math.PI * (f / F);
          G.pos.push(x + tx * r * 0.86 * Math.cos(an) + nx * r * 0.86 * Math.sin(an), y + ROW * 3, z + tz * r * 0.86 * Math.cos(an) + nz * r * 0.86 * Math.sin(an));
          G.nor.push(0, 1, 0);
          G.color.push(...paint);
        }
        G.n += (rings.length + 1) * (F + 1);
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
        for (let f = 1; f + 1 <= F; f += 1) {
          if (sg > 0) {
            G.idx.push(lid, lid + f + 1, lid + f);
          } else {
            G.idx.push(lid, lid + f, lid + f + 1);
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

/*
 * THE CORNERS' NAMES on their boards and THE PAINT ON THE ROAD, on one page
 * drawn here. The boards are paper on navy and the paint is rolled on by
 * hand: broken up, no two letters square. Returns { meshes, dispose }.
 */
export function wordMeshes(B, cel, low) {
  const names = [...new Set(B.names.map((n) => n.text))];
  const cols = 2;
  const cw = 512;
  const ch = 128;
  const rows = Math.ceil(names.length / cols) + CHALK.length / cols;
  const c = document.createElement('canvas');
  c.width = cw * cols;
  c.height = ch * rows;
  const g = c.getContext('2d');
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
    const v = 1 - (top + Math.floor(i / cols) * ch) / c.height;
    return { u0: u + 0.002, u1: u + 1 / cols - 0.002, v1: v - 0.001, v0: v - ch / c.height + 0.001 };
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
      const H2 = k.w * 0.34;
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
export function flagMesh(list, cel, colourOf, low) {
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
    for (let i = 0; i <= nx; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        const u = i / nx;
        pos.push(f.x + u * W * 0.94, f.y - 0.08 - j * H * (1 - u * 0.12), f.z + u * W * 0.34);
        nor.push(-0.34, 0.1, 0.94);
        const s = i === 0 ? 0.86 : 1;
        col.push(c.r * s, c.g * s, c.b * s);
        at.push(u, (k * 0.731) % 6.28);
      }
    }
    for (let i = 0; i < nx; i += 1) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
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
