/*
 * venuemesh.js: the meshes of a small place (./venues.js) that are its own:
 * the land, cut to the edge of the road's ribbon so the one meets the other,
 * the hills beyond it, what stands along the road (./venuekit.js `line`), the
 * cars in the paddock and the lines painted on the ground. In world metres
 * and in squares of the map, as ./swept.js's are, whose road, tyres and
 * boards are used here as they are.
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
import { circuit, nearest, ring, roadHeight } from './course.js';
import { circuitGround } from './ground.js';
import { coverOf } from './cover.js';
import { EDGE } from './venueground.js';
import { Bins } from './swept.js';

/* ------------------------------------------------------------------ */
/* The road                                                            */
/* ------------------------------------------------------------------ */

/*
 * One ribbon as far as the ring's own ground goes on either hand (`out`), a
 * row every two metres. Its columns stand where the ground bends: the middle,
 * the edge of the tar, up the round of a kerb and down behind it, and out to
 * where the land takes over. Nothing where the road has ended.
 */
export function venueRoad(material, low) {
  const R = ring();
  const { noline } = circuit().data.dress;
  const bins = new Bins([['dhAt', 4], ['dhRd', 4]], 0.7);
  const NC = 9;
  const mix = (V, i, j, t) => V[i] + (V[j] - V[i]) * t;
  const place = (side, i, j, t, c) => {
    const half = mix(R.half, i, j, t);
    const w = mix(R.kerb[side], i, j, t);
    const out = mix(R.out[side], i, j, t);
    const k = w > 0.2 ? w : 0.4;
    return [0, half * 0.5, half, half + k * 0.3, half + k * 0.62, half + k, Math.min(out - 0.1, half + k + 0.4), 0, out][c] || (half + k + 0.4 + out) / 2;
  };
  /* [side, from, to] where the edge of the tar has no line on it */
  const bare = (noline === true ? [[0, 0, 1e9], [1, 0, 1e9]] : noline) || [];
  const lined = (side, s) => !bare.some(([g, a, b]) => g === side && (a < b ? s >= a && s <= b : s >= a || s <= b));
  /* A row is `t` of the way from i to the next of the line's own. Between two
   * of those the line is a curve and not a chord, or the paint at the edge of
   * a hairpin goes round it by corners. */
  const vert = (q, side, i, t, c, last) => {
    const id = ((last ? R.n : i) + t) * 768 + side * 32 + c;
    const had = q.ids.get(id);
    if (had !== undefined) {
      return had;
    }
    const sg = side ? 1 : -1;
    const n = R.n;
    const j = (i + 1) % n;
    const h = (i + n - 1) % n;
    const a = c ? place(side, i, j, t, c) : 0;
    const d = sg * a;
    const y = roadHeight(R, i, j, t, d);
    /* which way it faces: along, off the rows either side of it, and across,
     * off the section itself */
    const g = (roadHeight(R, j, (j + 1) % n, t, d) - roadHeight(R, h, i, t, d)) / (2 * R.step);
    const e = c < 2 ? 1 : 0.14;
    const b = (roadHeight(R, i, j, t, d - e) - roadHeight(R, i, j, t, d + e)) / (2 * e);
    let hx = mix(R.hx, i, j, t);
    let hz = mix(R.hz, i, j, t);
    const hl = Math.sqrt(hx * hx + hz * hz);
    hx /= hl;
    hz /= hl;
    const bow = t ? t * (1 - t) * R.step : 0;
    const px = mix(R.x, i, j, t) + bow * ((1 - t) * (R.hx[i] - (R.x[j] - R.x[i]) / R.step) + t * ((R.x[j] - R.x[i]) / R.step - R.hx[j]));
    const pz = mix(R.z, i, j, t) + bow * ((1 - t) * (R.hz[i] - (R.z[j] - R.z[i]) / R.step) + t * ((R.z[j] - R.z[i]) / R.step - R.hz[j]));
    let nx = -g * hx - b * hz;
    let nz = -g * hz + b * hx;
    const l = 1 / Math.sqrt(1 + nx * nx + nz * nz);
    nx *= l;
    nz *= l;
    const s = last ? R.length : (i + t) * R.step;
    q.pos.push(px - hz * d, y, pz + hx * d);
    q.nor.push(nx, l, nz);
    q.dhAt.push(d, s, mix(R.kerb[side], i, j, t), lined(side, s) ? 1 : 0);
    q.dhRd.push(mix(R.lineD, i, j, t), mix(R.cut[side], i, j, t), mix(R.out[side], i, j, t), mix(R.half, i, j, t));
    q.ids.set(id, q.n);
    q.n += 1;
    return q.n - 1;
  };
  /* every other row will do on Low, but not round a hairpin, where the paint
   * at its edge would go by corners */
  const straight = (i) => Math.abs(R.k[i]) < 0.02;
  let every = 1;
  for (let i = 0; i < R.n; i += every) {
    every = low && i + 2 < R.n && straight(i) && straight(i + 1) && straight(i + 2) ? 2 : 1;
    const last = i + every >= R.n;
    const j = last ? 0 : i + every;
    if (R.gone && (R.gone[i] || R.gone[j])) {
      continue;
    }
    const q = bins.of((R.x[i] + R.x[j]) / 2, (R.z[i] + R.z[j]) / 2);
    const bend = Math.max(Math.abs(R.k[i]), Math.abs(R.k[j]));
    const cuts = every > 1 || bend < 0.022 ? 1 : (low ? (bend > 0.06 ? 2 : 1) : (bend > 0.05 ? 4 : 2));
    for (let m = 0; m < cuts; m += 1) {
      const end = m + 1 === cuts;
      for (let side = 0; side < 2; side += 1) {
        for (let c = 0; c + 1 < NC; c += 1) {
          const a = vert(q, side, i, m / cuts, c, false);
          const b = vert(q, side, i, m / cuts, c + 1, false);
          const e = end ? vert(q, side, j, 0, c + 1, last) : vert(q, side, i, (m + 1) / cuts, c + 1, false);
          const f = end ? vert(q, side, j, 0, c, last) : vert(q, side, i, (m + 1) / cuts, c, false);
          if (side) {
            q.idx.push(a, b, e, a, e, f);
          } else {
            q.idx.push(a, e, b, a, f, e);
          }
        }
      }
    }
  }
  return bins.meshes(material, 'road', { order: 1 });
}

/* ------------------------------------------------------------------ */
/* The land                                                            */
/* ------------------------------------------------------------------ */

/* The road's ribbon is laid this far over the land's cut edge, m, and further
 * where two lengths of road back on to one another. */
const LAP = 0.5;
const LAP_TWO = 0.7;

export function venueLand(material, low) {
  const G = circuitGround();
  const over = coverOf();
  const { H, nx, nz, x0, z0, step } = G.grid;
  const bins = new Bins([['dhAt', 4]], 1.6);
  const at = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  /* what a corner of the grid is: where, which way it faces, what is on it */
  const corner = (i, j) => {
    const id = j * nx + i;
    const x = x0 + i * step;
    const z = z0 + j * step;
    const gx = (at(i + 1, j) - at(i - 1, j)) / (2 * step);
    const gz = (at(i, j + 1) - at(i, j - 1)) / (2 * step);
    const l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    const under = G.crown[id] > 0 ? -Math.min(1, G.crown[id] / 9) : Math.min(1, Math.max(0, over.wood(x, z) / EDGE) * 1.6);
    return { id, v: [x, at(i, j), z, -gx * l, l, -gz * l, Math.sqrt(gx * gx + gz * gz), under, Math.min(60, G.past[id]), at(i, j)] };
  };
  const put = (q, c) => {
    if (c.id >= 0 && q.ids.has(c.id)) {
      return q.ids.get(c.id);
    }
    const { v } = c;
    q.pos.push(v[0], v[1], v[2]);
    q.nor.push(v[3], v[4], v[5]);
    q.dhAt.push(v[6], v[7], v[8], v[9]);
    if (c.id >= 0) {
      q.ids.set(c.id, q.n);
    }
    q.n += 1;
    return q.n - 1;
  };
  const tri = (q, T, LAP) => {
    const P = [];
    for (let k = 0; k < 3; k += 1) {
      const a = T[k];
      const b = T[(k + 1) % 3];
      const ea = a.v[8] + LAP;
      const eb = b.v[8] + LAP;
      if (ea >= 0) {
        P.push(a);
      }
      if ((ea >= 0) !== (eb >= 0)) {
        const t = ea / (ea - eb);
        P.push({ id: -1, v: a.v.map((v, m) => v + (b.v[m] - v) * t) });
      }
    }
    const I = P.map((c) => put(q, c));
    for (let k = 1; k + 1 < I.length; k += 1) {
      q.idx.push(I[0], I[k], I[k + 1]);
    }
  };
  /* A square whose corners lie by two lengths of road, one on either hand, or
   * in the lap of a hairpin: a strip of land between them that no corner of it
   * knows of. */
  const n = ring().n;
  const seen = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };
  const between = (...C4) => {
    const W = C4.map((c) => G.whose[c.id]);
    if (W.some((k) => k < 0) || C4.every((c) => c.v[8] > 1)) {
      return false;
    }
    return W.some((k) => {
      const far = Math.abs(k - W[0]);
      return Math.min(far, n - far) > 4;
    });
  };
  const B = (nx - 1) / G.bx;
  /* what lies wholly under the sea is not drawn: the sea is (tideMesh) */
  const { tide } = circuit().data;
  const sunk = tide === undefined ? -Infinity : tide - 0.8;
  const cell = (i, j, w) => {
    if (Math.max(at(i, j), at(i + w, j), at(i, j + w), at(i + w, j + w)) < sunk) {
      return;
    }
    const q = bins.of(x0 + (i + w / 2) * step, z0 + (j + w / 2) * step);
    const [a, b, c, d] = [corner(i, j), corner(i + w, j), corner(i, j + w), corner(i + w, j + w)];
    if (w === 1 && between(a, b, c, d)) {
      const N = 4;
      const fine = (u, v) => {
        const x = x0 + (i + u / N) * step;
        const z = z0 + (j + v / N) * step;
        const near = nearest(x, z, -1, seen);
        const past = near ? Math.abs(seen.d) - G.rim[seen.d < 0 ? 0 : 1][seen.i] : 60;
        const s = u / N;
        const t = v / N;
        const n = [3, 4, 5, 6, 7].map((m) => (a.v[m] * (1 - s) + b.v[m] * s) * (1 - t) + (c.v[m] * (1 - s) + d.v[m] * s) * t);
        const y = G.land(x, z);
        return { id: -1, v: [x, y, z, ...n, Math.min(60, past), y] };
      };
      for (let v = 0; v < N; v += 1) {
        for (let u = 0; u < N; u += 1) {
          const [e, f, g, h] = [fine(u, v), fine(u + 1, v), fine(u, v + 1), fine(u + 1, v + 1)];
          tri(q, [e, h, f], LAP_TWO);
          tri(q, [e, g, h], LAP_TWO);
        }
      }
      return;
    }
    tri(q, [a, d, b], LAP);
    tri(q, [a, c, d], LAP);
  };
  for (let b = 0; b < G.bz; b += 1) {
    for (let a = 0; a < G.bx; a += 1) {
      const w = G.coarse[b * G.bx + a] ? B : 1;
      for (let j = 0; j < B; j += w) {
        for (let i = 0; i < B; i += w) {
          cell(a * B + i, b * B + j, w);
        }
      }
    }
  }
  for (const [k, q] of bins.map) {
    if (!q.idx.length) {
      bins.map.delete(k);
    }
  }
  return [...bins.meshes(material, 'land', { order: 1 }), farMesh(material, G, low)];
}

/* THE HILLS BEYOND, as far as they are seen: the tops of their woods. */
function farMesh(material, G, low) {
  let { far } = circuit().data;
  if (low) {
    /* every second corner of it is enough there */
    far = { ...far, nx: ((far.nx - 1) >> 1) + 1, nz: ((far.nz - 1) >> 1) + 1, step: far.step * 2 };
  }
  const g0 = G.grid;
  const x1 = g0.x0 + (g0.nx - 1) * g0.step;
  const z1 = g0.z0 + (g0.nz - 1) * g0.step;
  const { nx, nz, x0, z0, step } = far;
  const { tide = -Infinity } = circuit().data;
  /* its corners that lie under the survey go under it */
  const under = (x, z) => x > g0.x0 && x < x1 && z > g0.z0 && z < z1;
  const h = (i, j) => {
    const x = x0 + Math.max(0, Math.min(nx - 1, i)) * step;
    const z = z0 + Math.max(0, Math.min(nz - 1, j)) * step;
    return under(x, z) ? Math.min(G.beyond(x, z), G.land(x, z)) - 9 : G.beyond(x, z);
  };
  const pos = [];
  const nor = [];
  const at = [];
  const idx = [];
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const gx = (h(i + 1, j) - h(i - 1, j)) / (2 * step);
      const gz = (h(i, j + 1) - h(i, j - 1)) / (2 * step);
      const l = 1 / Math.sqrt(1 + gx * gx + gz * gz);
      pos.push(x0 + i * step, h(i, j), z0 + j * step);
      nor.push(-gx * l, l, -gz * l);
      at.push(0, -1, 60, h(i, j));
    }
  }
  for (let j = 0; j + 1 < nz; j += 1) {
    for (let i = 0; i + 1 < nx; i += 1) {
      const x = x0 + i * step;
      const z = z0 + j * step;
      if (under(x, z) && under(x + step, z) && under(x, z + step) && under(x + step, z + step)) {
        continue;
      }
      if (Math.max(h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1)) < tide - 0.8) {
        continue;
      }
      const a = j * nx + i;
      idx.push(a, a + nx + 1, a + 1, a, a + nx, a + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('dhAt', new THREE.Float32BufferAttribute(at, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material);
  m.name = 'hills';
  m.receiveShadow = false;
  m.castShadow = false;
  m.renderOrder = 1;
  m.matrixAutoUpdate = false;
  return m;
}

/*
 * THE TOPS OF THE HILLS' WOODS. A hill past where a tree is drawn is its
 * wood's top painted, and its edge against the sky was a clean curve, which
 * no wood's is. So looked at from the middle of the place, all round, the edge
 * of each hill in front of the next is found, as many as three deep, and a row
 * of tree tops stood along it: three triangles a tree, all of them in one
 * draw, bigger and further apart the further off they are. They stand where
 * the edges are, so they are right from the road too, but only from well
 * off: a road that winds down a mountain comes by the foot of some of them,
 * and a tree of three triangles by the verge is a slab. None stands within
 * CLEAR of the road, where the wood's own trees are.
 */
const CLEAR = 90;
const LINES = [[110, 230, 5.2, 11], [230, 520, 9, 14], [520, 1300, 17, 21]];
/* `spots`: a list to put them in as { kind, x, y, z, h }, for ./woods.js to
 * draw as it draws the rest of the far trees, and nothing is made here. */
export function treeLine(coat, low, spots = null) {
  const C = circuit();
  const G = circuitGround();
  const [ox, oz] = C.yard || [0, 0];
  const R = ring();
  let eye = 0;
  for (let i = 0; i < R.n; i += 1) {
    eye += R.y[i] / R.n;
  }
  eye += 2;
  const over = coverOf();
  const g = G.grid;
  const inside = (x, z) => x > g.x0 + 4 && x < g.x0 + (g.nx - 1) * g.step - 4 && z > g.z0 + 4 && z < g.z0 + (g.nz - 1) * g.step - 4;
  const high = (x, z) => (inside(x, z) ? G.land(x, z) : G.beyond(x, z));
  const sea = C.data.tide || -1e9;
  const wooded = (x, z) => (!inside(x, z) ? C.data.dress.tops !== false && high(x, z) > sea + 6 : over.wood(x, z) > EDGE + 3);
  const q = { pos: [], nor: [], color: [], idx: [], n: 0 };
  const round = C.woods.kinds.some(([k]) => k === 'round');
  const T = C.woods.tops || [0x2f5c44, 0x3f7a4a, 0x5f8f4c];
  const byRoad = (x, z) => {
    for (let i = 0; i < R.n; i += 4) {
      if ((R.x[i] - x) ** 2 + (R.z[i] - z) ** 2 < CLEAR * CLEAR) {
        return true;
      }
    }
    return false;
  };
  const top = (x, z, h, k) => {
    if (byRoad(x, z)) {
      return;
    }
    /* square to the middle of the place, so it is a silhouette from there */
    const l = Math.hypot(x - ox, z - oz) || 1;
    const [ux, uz] = [-(z - oz) / l, (x - ox) / l];
    if (spots) {
      spots.push({
        kind: (C.woods.kinds.find(([, up]) => k <= up) || C.woods.kinds[0])[0], x, y: high(x, z) - h * 0.2, z, h: h * (k > 0.8 ? 0.9 : 1.05),
      });
      return;
    }
    const y = high(x, z) - h * 0.34;
    const v = hue(T[k > 0.8 ? 2 : (k > 0.4 ? 1 : 0)]);
    const s = 0.84 + 0.3 * k;
    const at = (o, u, shade) => {
      q.pos.push(x + ux * o * h, y + u * h, z + uz * o * h);
      q.nor.push((-(x - ox) / l) * 0.6, 0.75, (-(z - oz) / l) * 0.6);
      q.color.push(v[0] * s * shade, v[1] * s * shade, v[2] * s * shade);
      q.n += 1;
      return q.n - 1;
    };
    if (round && k > 0.8) {
      const P = [at(-0.2, 0.1, 0.6), at(-0.27, 0.5, 0.74), at(-0.13, 0.8, 0.86), at(0.12, 0.82, 0.9), at(0.27, 0.52, 0.78), at(0.2, 0.1, 0.6)];
      for (let i = 1; i + 1 < P.length; i += 1) {
        q.idx.push(P[0], P[i], P[i + 1]);
      }
      return;
    }
    for (const [y0, y1, w] of [[0, 0.62, 0.23], [0.36, 0.86, 0.165], [0.64, 1.1, 0.1]]) {
      q.idx.push(at(-w, y0, 0.66 + y0 * 0.3), at(0, y1, 1.04), at(w, y0, 0.66 + y0 * 0.3));
    }
  };
  const N = low ? 160 : 260;
  const rows = LINES.map(() => []);
  for (let a = 0; a < N; a += 1) {
    const c = Math.cos((a / N) * 6.283185);
    const s = Math.sin((a / N) * 6.283185);
    let best = -1;
    LINES.forEach(([r0, r1], k) => {
      let at = null;
      for (let r = r0; r < r1; r *= 1.03) {
        const x = ox + c * r;
        const z = oz + s * r;
        const e = (high(x, z) - eye) / r;
        if (e > best + 0.004) {
          best = e;
          at = [r, x, z];
        }
      }
      /* an edge and not a slope still going up */
      rows[k].push(at && at[0] < r1 / 1.04 && wooded(at[1], at[2]) ? at : null);
    });
  }
  let turn = 0;
  LINES.forEach(([, , apart, h], k) => {
    for (let a = 0; a < N; a += 1) {
      const [p, n] = [rows[k][a], rows[k][(a + 1) % N]];
      if (!p || !n || Math.abs(p[0] - n[0]) > 0.3 * p[0]) {
        continue;
      }
      const l = Math.hypot(n[1] - p[1], n[2] - p[2]);
      const m = Math.max(1, Math.round(l / apart));
      for (let i = 0; i < m; i += 1) {
        turn += 0.618034;
        const j = turn % 1;
        const t = (i + 0.2 + 0.6 * ((j * 5.3) % 1)) / m;
        top(p[1] + (n[1] - p[1]) * t, p[2] + (n[2] - p[2]) * t, h * (0.72 + 0.5 * j), (j * 3.7) % 1);
      }
    }
  });
  if (spots) {
    return null;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(q.color, 3));
  geo.setIndex(q.idx);
  geo.computeBoundingSphere();
  const mat = coat();
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'tops';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  return {
    mesh,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* What stands along the road                                          */
/* ------------------------------------------------------------------ */

const hue = (() => {
  const kept = new Map();
  return (hex) => {
    if (!kept.has(hex)) {
      const c = new THREE.Color(hex);
      kept.set(hex, [c.r, c.g, c.b]);
    }
    return kept.get(hex);
  };
})();

/* Four corners, in the order that turns left to whoever sees it. */
function quad(q, a, b, c, d, hex, k = 1, two = false) {
  const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  const h = hue(hex);
  for (const f of two ? [1, -1] : [1]) {
    for (const p of [a, b, c, d]) {
      q.pos.push(p[0], p[1], p[2]);
      q.nor.push((f * n[0]) / l, (f * n[1]) / l, (f * n[2]) / l);
      q.color.push(h[0] * k, h[1] * k, h[2] * k);
    }
    const i = q.n;
    if (f > 0) {
      q.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    } else {
      q.idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
    }
    q.n += 4;
  }
}

/* An upright, square, `r` to its flats. */
function stake(q, x, y0, y1, z, r, hex) {
  const P = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [x + a, z + b]);
  for (let k = 0; k < 4; k += 1) {
    const [a, b] = [P[(k + 1) % 4], P[k]];
    quad(q, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], hex);
  }
  quad(q, [P[3][0], y1, P[3][1]], [P[2][0], y1, P[2][1]], [P[1][0], y1, P[1][1]], [P[0][0], y1, P[0][1]], hex);
}

const RAILS = [[0, 0.42], [0.045, 0.47], [0.045, 0.53], [0.005, 0.58], [0.005, 0.6], [0.045, 0.65], [0.045, 0.71], [0, 0.76]];

/* Half a fence's rail: as thick as its posts, because the shadow of a thinner
 * one falls between the shadow map's points and lies on the road in stitches. */
const RAIL = 0.046;

const DRAW = {
  armco(q, w, few) {
    const { pts } = w;
    /* on Low its middle and its two edges, no groove */
    const shape = few ? [RAILS[0], RAILS[RAILS.length >> 1], RAILS[RAILS.length - 1]] : RAILS;
    for (let r = 0; r < (w.rails || 1); r += 1) {
      along(pts, (a, b, n) => {
        for (const g of w.both ? [1, -1] : [w.face || 1]) {
          for (let k = 0; k + 1 < shape.length; k += 1) {
            const p = (P, [o, y]) => [P.x + n[0] * g * o, P.y + y + r * 0.42, P.z + n[1] * g * o];
            const v = [p(a, shape[k]), p(b, shape[k]), p(b, shape[k + 1]), p(a, shape[k + 1])];
            quad(q, ...(g > 0 ? v : [v[1], v[0], v[3], v[2]]), w.colour || 0xbfc4cd, k % 3 === 1 ? 1.08 : 0.92, !w.both);
          }
        }
      });
    }
    for (const p of pts) {
      stake(q, p.x, p.y - 0.4, p.y + 0.8 + ((w.rails || 1) - 1) * 0.42, p.z, 0.055, 0x7e8492);
    }
  },
  concrete(q, w, few) {
    let run = 0;
    along(w.pts, (a, b, n) => {
      const T = 0.16;
      const H = w.high;
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      const cuts = w.plain ? 1 : Math.max(1, Math.round(l / 2));
      for (let c = 0; c < cuts; c += 1) {
        const at = (t, o, y) => [a.x + (b.x - a.x) * t + n[0] * o, a.y + (b.y - a.y) * t + y, a.z + (b.z - a.z) * t + n[1] * o];
        const t0 = c / cuts;
        const t1 = (c + 1) / cuts;
        run += 1;
        const cap = w.plain ? w.colour || 0xc9c4ba : (run % 2 ? 0xd2382e : 0xf6f1e6);
        const body = w.colour || (w.plain ? 0xc9c4ba : 0xf2eee3);
        for (const g of [1, -1]) {
          const strip = (o0, y0, o1, y1, hex, k) => {
            const v = [at(t0, g * o0, y0), at(t1, g * o0, y0), at(t1, g * o1, y1), at(t0, g * o1, y1)];
            quad(q, ...(g > 0 ? v : [v[1], v[0], v[3], v[2]]), hex, k);
          };
          if (few) {
            /* no foot, and one colour to the top of a plain one */
            strip(T, -0.4, T, w.plain ? H : H - 0.17, body, 1);
          } else {
            strip(T + 0.05, -0.4, T + 0.05, 0.1, body, 0.74);
            strip(T + 0.05, 0.1, T, 0.2, body, 0.94);
            strip(T, 0.2, T, H - 0.17, body, 1);
          }
          if (!few || !w.plain) {
            strip(T, H - 0.17, T, H, cap, 1);
          }
        }
        quad(q, at(t0, T, H), at(t1, T, H), at(t1, -T, H), at(t0, -T, H), cap, 1.04);
      }
    });
    ends(q, w, 0.2);
  },
  sheet(q, w) {
    const hex = w.colour || 0x3f7fc0;
    along(w.pts, (a, b, n) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      const m = Math.max(2, Math.round(l / 0.42) * 2);
      for (let k = 0; k < m; k += 1) {
        const at = (t, o, y) => [a.x + (b.x - a.x) * t + n[0] * o, a.y + (b.y - a.y) * t + y, a.z + (b.z - a.z) * t + n[1] * o];
        const o = k % 2 ? 0.05 : -0.05;
        quad(q, at(k / m, o, 0.08), at((k + 1) / m, -o, 0.08), at((k + 1) / m, -o, w.high), at(k / m, o, w.high), hex, k % 2 ? 1.06 : 0.9, true);
      }
    });
    for (const p of w.pts) {
      stake(q, p.x, p.y - 0.4, p.y + w.high + 0.12, p.z, 0.05, 0x8a8f9c);
    }
  },
  boards(q, w) {
    along(w.pts, (a, b, n) => {
      const at = (P, o, y) => [P.x + n[0] * o, P.y + y, P.z + n[1] * o];
      const [lo, hi] = w.band || [0.12, w.high - 0.06];
      for (const g of [1, -1]) {
        const v = [at(a, g * 0.07, lo - 0.05), at(b, g * 0.07, lo - 0.05), at(b, g * 0.07, hi + 0.05), at(a, g * 0.07, hi + 0.05)];
        quad(q, ...(g > 0 ? v : [v[1], v[0], v[3], v[2]]), 0xe9e3d6);
      }
      quad(q, at(a, 0.07, hi + 0.05), at(b, 0.07, hi + 0.05), at(b, -0.07, hi + 0.05), at(a, -0.07, hi + 0.05), 0xf6f1e6);
      if (lo > 0.4) {
        for (const t of [0.1, 0.9]) {
          stake(q, a.x + (b.x - a.x) * t - n[0] * 0.12 * (w.face || 1), a.y + (b.y - a.y) * t - 0.6, a.y + (b.y - a.y) * t + hi, a.z + (b.z - a.z) * t - n[1] * 0.12 * (w.face || 1), 0.06, 0x7e8492);
        }
      }
    });
    ends(q, w, 0.07);
  },
  fence(q, w, few) {
    for (const p of w.pts) {
      stake(q, p.x, p.y - 0.4, p.y + w.high + 0.05, p.z, 0.035, w.colour || 0x9aa39c);
    }
    along(w.pts, (a, b, n) => {
      for (const y of w.high > 1.6 && !few ? [0.12, w.high] : [w.high]) {
        for (const [o, k] of [[RAIL, 1], [-RAIL, 1]]) {
          const v = [[a.x + n[0] * o, a.y + y - RAIL, a.z + n[1] * o], [b.x + n[0] * o, b.y + y - RAIL, b.z + n[1] * o], [b.x + n[0] * o, b.y + y + RAIL, b.z + n[1] * o], [a.x + n[0] * o, a.y + y + RAIL, a.z + n[1] * o]];
          quad(q, ...(o > 0 ? v : [v[1], v[0], v[3], v[2]]), w.colour || 0x9aa39c, k);
        }
      }
    });
  },
};

/* each length of a line, with its right hand */
function along(pts, fn) {
  for (let k = 0; k + 1 < pts.length; k += 1) {
    const a = pts[k];
    const b = pts[k + 1];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    if (!b.gap) {
      fn(a, b, [-(b.z - a.z) / l, (b.x - a.x) / l]);
    }
  }
}

function ends(q, w, T) {
  const P = w.pts;
  for (const [p, e] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) {
    const l = Math.hypot(p.x - e.x, p.z - e.z) || 1;
    const n = [-(p.z - e.z) / l, (p.x - e.x) / l];
    quad(q, [p.x + n[0] * T, p.y - 0.4, p.z + n[1] * T], [p.x - n[0] * T, p.y - 0.4, p.z - n[1] * T], [p.x - n[0] * T, p.y + w.high, p.z - n[1] * T], [p.x + n[0] * T, p.y + w.high, p.z + n[1] * T], w.colour || 0xe6e0d4, 0.9);
  }
}

/*
 * A CAR STANDING STILL: a lower body of seven sections, the glass and the
 * roof over it, and four wheels; some two hundred and fifty faces. Each kind
 * is its sections: [how far along it, top of the metal, half width] and the
 * house: [along, height, half width] foot and top, front and back.
 */
const BODIES = {
  hatch: { s: [[-0.5, 0.86, 0.86], [-0.46, 0.95, 0.96], [-0.2, 0.95, 1], [0.18, 0.93, 1], [0.24, 0.9, 1], [0.44, 0.78, 0.95], [0.5, 0.62, 0.8]], house: [-0.485, 0.27, -0.4, 0.02] },
  sedan: { s: [[-0.5, 0.82, 0.84], [-0.46, 0.92, 0.95], [-0.24, 0.94, 1], [0.12, 0.91, 1], [0.2, 0.88, 1], [0.44, 0.76, 0.95], [0.5, 0.58, 0.8]], house: [-0.32, 0.2, -0.18, 0.03] },
  coupe: { s: [[-0.5, 0.78, 0.86], [-0.46, 0.9, 0.96], [-0.24, 0.9, 1], [0.08, 0.86, 1], [0.16, 0.82, 1], [0.44, 0.68, 0.95], [0.5, 0.5, 0.8]], house: [-0.38, 0.16, -0.2, 0.0] },
  van: { s: [[-0.5, 0.98, 0.95], [-0.48, 1.0, 0.98], [-0.2, 1.0, 1], [0.2, 1.0, 1], [0.3, 0.98, 1], [0.46, 0.86, 0.96], [0.5, 0.66, 0.85]], house: [-0.495, 0.45, -0.47, 0.27] },
  kei: { s: [[-0.5, 0.9, 0.93], [-0.48, 0.96, 0.98], [-0.2, 0.96, 1], [0.2, 0.95, 1], [0.27, 0.93, 1], [0.46, 0.82, 0.96], [0.5, 0.62, 0.85]], house: [-0.49, 0.36, -0.45, 0.16] },
  truck: { s: [[-0.5, 0.86, 1], [-0.48, 0.86, 1], [-0.2, 0.86, 1], [0.1, 0.86, 1], [0.18, 1.1, 1], [0.47, 1.05, 0.98], [0.5, 0.7, 0.92]], house: [0.13, 0.485, 0.16, 0.4] },
};

function parkedCar(q, w, few) {
  const B = BODIES[w.body];
  const { L, W, H, x, y, z, hx, hz } = w;
  const at = (u, h, v) => [x + hx * u - hz * v, y + h, z + hz * u + hx * v];
  const f = (a, b, c, d, hex, k) => quad(q, a, b, c, d, hex, k);
  const half = W / 2;
  const paint = w.colour;
  const ring = ([u, top, wide]) => {
    const v = half * wide;
    const mid = Math.min(0.58, top - 0.08);
    return [[u * L, 0.24, v * 0.95], [u * L, mid, v], [u * L, top, v * 0.93]];
  };
  const S = B.s.map(ring);
  for (let k = 0; k + 1 < S.length; k += 1) {
    const a = S[k];
    const b = S[k + 1];
    for (const g of [1, -1]) {
      const m = (p) => at(p[0], p[1], p[2] * g);
      for (let r = 0; r < 2; r += 1) {
        const v = [m(a[r]), m(b[r]), m(b[r + 1]), m(a[r + 1])];
        f(...(g > 0 ? [v[1], v[0], v[3], v[2]].reverse() : v.reverse()), paint, r ? 1 : 0.88);
      }
    }
    const t = [at(a[2][0], a[2][1], a[2][2]), at(b[2][0], b[2][1], b[2][2]), at(b[2][0], b[2][1], -b[2][2]), at(a[2][0], a[2][1], -a[2][2])];
    f(...t, paint, 1.04);
  }
  /* its two ends, with the lamps in them */
  for (const [r, g, lamp] of [[S[S.length - 1], 1, 0xfff4d2], [S[0], -1, 0xc8322c]]) {
    const u = r[0][0];
    const v = [at(u, 0.24, g * r[0][2]), at(u, 0.24, -g * r[0][2]), at(u, r[2][1], -g * r[2][2]), at(u, r[2][1], g * r[2][2])];
    f(...v, paint, 0.9);
    for (const c of [1, -1]) {
      const e = u + g * 0.012;
      const yy = r[2][1] - 0.2;
      f(at(e, yy, c * r[2][2] * 0.9 + g * 0.16), at(e, yy, c * r[2][2] * 0.9 - g * 0.16), at(e, yy + 0.13, c * r[2][2] * 0.9 - g * 0.16), at(e, yy + 0.13, c * r[2][2] * 0.9 + g * 0.16), lamp);
    }
    f(at(u + g * 0.012, 0.34, g * 0.24), at(u + g * 0.012, 0.34, -g * 0.24), at(u + g * 0.012, 0.47, -g * 0.24), at(u + g * 0.012, 0.47, g * 0.24), 0xf4f0e4);
  }
  /* the glass, its pillars and the roof */
  const [b0, b1, r0, r1] = B.house.map((u) => u * L);
  const belt = w.body === 'truck' ? 1.02 : 0.88;
  const low = half * 0.93;
  const up = half * 0.76;
  const C = [[b0, belt, low], [b1, belt, low], [r1, H, up], [r0, H, up]];
  for (const g of [1, -1]) {
    const m = (p, o = 0) => at(p[0], p[1], (p[2] + o) * g);
    const v = [m(C[0]), m(C[1]), m(C[2]), m(C[3])];
    f(...(g > 0 ? v : v.reverse()), paint, 0.96);
    const mix = (a, b, t) => a.map((p, k) => p + (b[k] - p) * t);
    const [i0, i1, i2, i3] = [mix(C[0], C[2], 0.09), mix(C[1], C[3], 0.09), mix(C[2], C[0], 0.1), mix(C[3], C[1], 0.1)];
    const cut = (t) => [mix(i0, i1, t), mix(i3, i2, t)];
    for (const [t0, t1] of [[0, 0.46], [0.52, 1]]) {
      const [a, d] = cut(t0);
      const [b, c] = cut(t1);
      const e = [m(a, 0.012), m(b, 0.012), m(c, 0.012), m(d, 0.012)];
      f(...(g > 0 ? e : e.reverse()), 0x2b3242);
    }
  }
  const pane = (a, b, g) => {
    f(at(a[0], a[1], g * a[2]), at(a[0], a[1], -g * a[2]), at(b[0], b[1], -g * b[2]), at(b[0], b[1], g * b[2]), paint, 0.94);
    const m = (t, s) => at(a[0] + (b[0] - a[0]) * t + g * 0.012, a[1] + (b[1] - a[1]) * t + 0.012, g * s * (a[2] + (b[2] - a[2]) * t));
    f(m(0.1, 0.9), m(0.1, -0.9), m(0.9, -0.9), m(0.9, 0.9), 0x35405a);
  };
  pane(C[1], C[2], 1);
  pane(C[0], C[3], -1);
  f(at(r0, H, up), at(r1, H, up), at(r1, H, -up), at(r0, H, -up), paint, 1.05);
  /* wheels: seven flats and a hub */
  const R = w.body === 'kei' || w.body === 'hatch' ? 0.27 : 0.31;
  const N = few ? 6 : 9;
  for (const u of [-0.29 * L, 0.31 * L]) {
    for (const g of [1, -1]) {
      const p = (k, o, r) => at(u + r * Math.cos((k / N) * 6.2832), R + r * Math.sin((k / N) * 6.2832), g * (half + o));
      for (let k = 0; k < N; k += 1) {
        if (!few) {
          const v = [p(k, -0.2, R), p(k + 1, -0.2, R), p(k + 1, 0.015, R), p(k, 0.015, R)];
          f(...(g > 0 ? v : v.reverse()), 0x26242c);
        }
        const h = [at(u, R, g * (half + 0.015)), p(k, 0.015, R), p(k + 1, 0.015, R), at(u, R, g * (half + 0.015))];
        const s = [at(u, R, g * (half + 0.022)), p(k, 0.022, R * 0.62), p(k + 1, 0.022, R * 0.62), at(u, R, g * (half + 0.022))];
        f(...(g > 0 ? [h[0], h[2], h[1], h[3]].reverse() : [h[0], h[2], h[1], h[3]]), 0x26242c);
        if (few) {
          continue;
        }
        f(...(g > 0 ? [s[0], s[2], s[1], s[3]].reverse() : [s[0], s[2], s[1], s[3]]), k % 2 ? 0xc9ccd6 : 0x8d92a0);
      }
    }
  }
  /* the dark under it */
  f(at(-L / 2, 0.02, half), at(L / 2, 0.02, half), at(L / 2, 0.02, -half), at(-L / 2, 0.02, -half), 0x3a3842);
}

/*
 * TYRES, three to a stack and a stack every two thirds of a metre, each round
 * the whole of the way, for these stand in the open and are seen from both
 * sides and from over: a tread, a shoulder in the dark, a hole in the top.
 * No two of a stack lie quite one on the other. Every third is painted.
 */
const RUBBER = 0x35343e;
function tyreStacks(bins, w, low) {
  const N = low ? 6 : 8;
  const C1 = Array.from({ length: N }, (_, k) => [Math.cos(((k + 0.5) / N) * 6.283185), Math.sin(((k + 0.5) / N) * 6.283185)]);
  const T = 0.3;
  let col = 0;
  const put = (q, x, y, z, nx, ny, nz, h, k) => {
    q.pos.push(x, y, z);
    q.nor.push(nx, ny, nz);
    q.color.push(h[0] * k, h[1] * k, h[2] * k);
    q.n += 1;
  };
  along(w.pts, (a, b) => {
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const m = Math.max(1, Math.round(L / 0.66));
    for (let s = 0; s < m; s += 1) {
      const t = (s + 0.5) / m;
      const r = Math.min(0.335, (L / m) * 0.52);
      const x0 = a.x + (b.x - a.x) * t;
      const z0 = a.z + (b.z - a.z) * t;
      const y0 = a.y + (b.y - a.y) * t - 0.03;
      const paint = col % 6 === 0 ? 0xd9372f : (col % 6 === 3 ? 0xf0ebe0 : RUBBER);
      col += 1;
      const q = bins.of(x0, z0);
      for (let h = 0; h < 3; h += 1) {
        const j = ((x0 * 7.7 + z0 * 3.1 + h * 1.7) % 1 + 1) % 1;
        const x = x0 + (j - 0.5) * 0.06;
        const z = z0 + (((j * 7.3) % 1) - 0.5) * 0.06;
        const y = y0 + h * (T + 0.005);
        const rings = low ? [[0.03, 0.88, 0.5], [T * 0.5, 1, 1], [T, 0.88, 0.62]] : [[0.02, 0.86, 0.42], [T * 0.26, 1, 0.94], [T * 0.76, 1, 1.03], [T, 0.86, 0.7]];
        const base = q.n;
        rings.forEach(([ry, rr, k]) => {
          for (const [c, e] of C1) {
            put(q, x + c * r * rr, y + ry, z + e * r * rr, c, ry > T * 0.5 ? 0.3 : -0.2, e, hue(paint), k);
          }
        });
        for (let i = 0; i + 1 < rings.length; i += 1) {
          for (let k = 0; k < N; k += 1) {
            const n = (k + 1) % N;
            const [p0, p1, p2, p3] = [base + i * N + k, base + i * N + n, base + (i + 1) * N + n, base + (i + 1) * N + k];
            q.idx.push(p0, p2, p1, p0, p3, p2);
          }
        }
        if (h === 2) {
          /* its upper side, and down the hole */
          const lid = q.n;
          for (const [rr, dy, k] of [[0.86, 0, 0.95], [0.5, 0, 0.8], [0.44, -0.09, 0.3]]) {
            for (const [c, e] of C1) {
              put(q, x + c * r * rr, y + T + dy, z + e * r * rr, 0, 1, 0, hue(paint), k);
            }
          }
          for (let i = 0; i < 2; i += 1) {
            for (let k = 0; k < N; k += 1) {
              const n = (k + 1) % N;
              const [p0, p1, p2, p3] = [lid + i * N + k, lid + i * N + n, lid + (i + 1) * N + n, lid + (i + 1) * N + k];
              q.idx.push(p0, p2, p1, p0, p3, p2);
            }
          }
          for (let k = 1; k + 1 < N; k += 1) {
            q.idx.push(lid + 2 * N, lid + 2 * N + k + 1, lid + 2 * N + k);
          }
        }
      }
    }
  });
}

/* triangles, as Low has them: a square of cars or of tyres with fewer is drawn with what else
 * stands beside the road there */
const SMALL = 4000;
/* and one of anything with fewer than this, with the next square's */
const FEW = 1600;

/*
 * `B` is ./layout.js's, `coat` the paint of every vertex. Returns { meshes,
 * cars, lines, dispose }: lines are the fences' wire, a pixel wide.
 */
export function kerbsideMeshes(B, coat, low) {
  const bins = new Bins([['color', 3]]);
  const cars = new Bins([['color', 3]], 0.8);
  const wire = [];
  const strung = [];
  const tyres = new Bins([['color', 3]]);
  for (const w of B.kerbside) {
    if (w.kind === 'string') {
      const n = 14;
      const p = (t) => [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t - 4 * w.sag * t * (1 - t), w.a[2] + (w.b[2] - w.a[2]) * t];
      for (let k = 0; k < n; k += 1) {
        strung.push(...p(k / n), ...p((k + 1) / n));
      }
    } else if (w.kind === 'car') {
      parkedCar(cars.of(w.x, w.z), w, low);
    } else if (w.kind === 'tyres') {
      tyreStacks(tyres, w, low);
    } else {
      const mid = w.pts[Math.floor(w.pts.length / 2)];
      DRAW[w.kind](bins.of(mid.x, mid.z), w, low);
      if (w.kind === 'fence') {
        const E = low ? 0.9 : 0.34;
        along(w.pts, (a, b) => {
          const l = Math.hypot(b.x - a.x, b.z - a.z);
          const H = w.high - 0.12;
          const p = (u, y) => [a.x + ((b.x - a.x) * u) / l, a.y + ((b.y - a.y) * u) / l + 0.12 + y, a.z + ((b.z - a.z) * u) / l];
          for (let c = -H; c < l; c += E) {
            const u0 = Math.max(0, c);
            const u1 = Math.min(l, c + H);
            wire.push(...p(u0, u0 - c), ...p(u1, u1 - c), ...p(u0, H - u0 + c), ...p(u1, H - u1 + c));
          }
        });
      }
    }
  }
  const k = low ? 1 : 2.4;
  cars.fold(SMALL * k, bins);
  tyres.fold(SMALL * k, bins);
  bins.fold(FEW * k);
  const meshes = [...bins.meshes(coat, 'kerbside', { cast: !low }), ...cars.meshes(coat, 'parked', { cast: !low }), ...tyres.meshes(coat, 'tyres', { cast: !low })];
  /* The fences' wire and what hangs between the poles are ONE thing to draw:
   * the strings come after the wire in the same row, and which a line is, is
   * told by how far down the row it stands. */
  const first = wire.length / 3;
  for (const v of strung) {
    wire.push(v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  /* It does not write its depth, or the pen draws a line round every line. A
   * fence thins out with distance, as one does: its wires stay a pixel wide
   * and the holes between them do not, and at sixty metres it was a wall. A
   * string is a string however far it is. */
  const mat = new THREE.LineBasicMaterial({
    color: 0x5c6470, transparent: true, opacity: 0.6, depthWrite: false,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uStrung = { value: first };
    s.uniforms.uString = { value: new THREE.Color(0x2a2836) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uStrung;\nvarying float vStrung;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vStrung = step( uStrung, float( gl_VertexID ) );');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uString;\nvarying float vStrung;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor = vStrung > 0.5 ? vec4( uString, 0.85 ) : vec4( diffuseColor.rgb, diffuseColor.a * mix( 1.0, 0.1, smoothstep( 9.0, 58.0, 1.0 / gl_FragCoord.w ) ) );');
  };
  mat.customProgramCacheKey = () => 'gvWire2';
  const lines = new THREE.LineSegments(g, mat);
  lines.name = 'wire';
  lines.matrixAutoUpdate = false;
  return {
    meshes,
    lines: first + strung.length ? [lines] : [],
    dispose() {
      for (const m of meshes) {
        m.geometry.dispose();
      }
      g.dispose();
      mat.dispose();
    },
  };
}

/*
 * THE SEA round a place that has one: a flat at the height of the tide under
 * all of it, seen where the survey says there is no land (scripts/
 * drift-venues.py `sea`). It is painted as the big circuits' is (./paint.js
 * SEA), and how far out from the shore it is, which that paint asks for, is
 * kept to its middle: the stones along the edge are the dress's.
 */
export function tideMesh(material) {
  const C = circuit();
  const [ox, oz] = C.yard || [0, 0];
  const AT = [-2600, -1300, -760, -420, -200, 0, 200, 420, 760, 1300, 2600];
  const n = AT.length;
  const pos = [];
  const nor = [];
  const at = [];
  const idx = [];
  for (const z of AT) {
    for (const x of AT) {
      pos.push(ox + x, C.data.tide, oz + z);
      nor.push(0, 1, 0);
      at.push(Math.min(90, 46 + Math.max(0, Math.hypot(x, z) - 420) * 0.1), 0, 0, 0);
    }
  }
  for (let j = 0; j + 1 < n; j += 1) {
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
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material);
  m.name = 'sea';
  m.receiveShadow = true;
  m.castShadow = false;
  m.renderOrder = 2;
  m.matrixAutoUpdate = false;
  return m;
}

/* ------------------------------------------------------------------ */
/* Paint on the ground                                                 */
/* ------------------------------------------------------------------ */

const INKS = { white: 0xeeeae0, yellow: 0xe9b833, red: 0xcf3d33, blue: 0x3f6fb4 };

/* Over this it is a painted strip and not a line, m; how far its ends take to
 * come to a point, how wide the ink round it is, and how far apart the places
 * are it is laid through. */
const BROAD = 1;
const POINTED = 7;
const RIM = 0.07;
const STRIDE = 0.6;
const RIM_INK = 0x2a2740;

/*
 * A PAINTED STRIP, the run off inside a kerb. It was the lines' own straight
 * pieces end to end, and at two metres across that is a slab with a step at
 * every joint and its ends sawn off. It is one ribbon round a curve through
 * the same points, inked at its edges like all else that is drawn here, run
 * out to a point at both ends, and rolled on in two widths of the roller, one
 * a little more worn than the other.
 */
function strip(q, at, w, ink, lie) {
  const n = at.length / 2;
  const P = (i) => {
    const k = Math.max(0, Math.min(n - 1, i));
    return [at[k * 2], at[k * 2 + 1]];
  };
  const mid = [];
  for (let i = 0; i + 1 < n; i += 1) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const m = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / STRIDE));
    for (let k = 0; k < m; k += 1) {
      const t = k / m;
      mid.push([0, 1].map((o) => 0.5 * (2 * b[o] + (c[o] - a[o]) * t + (2 * a[o] - 5 * b[o] + 4 * c[o] - d[o]) * t * t + (3 * b[o] - a[o] - 3 * c[o] + d[o]) * t * t * t)));
    }
  }
  mid.push(P(n - 1));
  const far = [0];
  for (let i = 1; i < mid.length; i += 1) {
    far.push(far[i - 1] + Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]));
  }
  const all = far[far.length - 1];
  const rows = mid.map(([x, z], i) => {
    const a = mid[Math.max(0, i - 1)];
    const b = mid[Math.min(mid.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const nz = (b[0] - a[0]) / l;
    const end = Math.min(1, Math.min(far[i], all - far[i]) / POINTED);
    const h = Math.max(RIM, (w / 2) * end * (2 - end));
    return [h, h - RIM, h * 0.08, RIM - h, -h].map((o) => lie(x + nx * o, z + nz * o));
  });
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [a, b] = [rows[i], rows[i + 1]];
    /* a stretch of it at a time is a little more worn than the next */
    const worn = 0.03 * (Math.floor(far[i] / 7.3) % 2);
    [[RIM_INK, 1], [ink, 0.96 - worn], [ink, 0.86 + worn], [RIM_INK, 1]].forEach(([c, k], j) => {
      quad(q, a[j], b[j], b[j + 1], a[j + 1], c, k);
    });
  }
}

/* `lines` of ./venues/: [ink, width, x, z, x, z, ...], a negative width a
 * line of dashes. One mesh, laid a hair over what is under it as that is
 * DRAWN, which between two corners of the grid is not where the floor is; and
 * out of the pen's sight (../../render/marks.js), or it inks the paint. */
export function paintedLines(list, coat) {
  const G = circuitGround();
  const { H, nx: gx, nz: gz, x0, z0, step } = G.grid;
  const drawn = (x, z) => {
    const u = Math.max(0, Math.min(gx - 1.001, (x - x0) / step));
    const v = Math.max(0, Math.min(gz - 1.001, (z - z0) / step));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = H[j * gx + i];
    const d = H[(j + 1) * gx + i + 1];
    const s = u - i;
    const t = v - j;
    return s > t ? a + (H[j * gx + i + 1] - a) * (s - t) + (d - a) * t : a + (H[(j + 1) * gx + i] - a) * (t - s) + (d - a) * s;
  };
  const q = { pos: [], nor: [], color: [], idx: [], n: 0 };
  const lie = (x, z) => [x, Math.max(G.floor(x, z), drawn(x, z)) + 0.03, z];
  for (const [ink, w, ...at] of list) {
    if (w >= BROAD && at.length >= 6) {
      strip(q, at, w, INKS[ink] || ink, lie);
      continue;
    }
    const half = Math.abs(w) / 2;
    let went = 0;
    for (let k = 0; k + 3 < at.length; k += 2) {
      const [ax, az, bx, bz] = at.slice(k, k + 4);
      const l = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / l;
      const nz = (bx - ax) / l;
      const n = Math.max(1, Math.ceil(l / 1.5));
      for (let i = 0; i < n; i += 1) {
        const p = (t, o) => {
          const x = ax + (bx - ax) * t + nx * o;
          const z = az + (bz - az) * t + nz * o;
          return [x, Math.max(G.floor(x, z), drawn(x, z)) + 0.03, z];
        };
        went += l / n;
        if (w < 0 && Math.floor(went / 1.8) % 2) {
          continue;
        }
        const t0 = i / n - (i ? 0 : half / l);
        const t1 = (i + 1) / n + (i + 1 < n ? 0 : half / l);
        /* worn: no two strides of it alike */
        const k2 = 0.8 + 0.2 * (((ax * 7.1 + az * 3.7 + i * 0.618) % 1 + 1) % 1);
        quad(q, p(t0, half), p(t1, half), p(t1, -half), p(t0, -half), INKS[ink] || ink, k2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(q.color, 3));
  g.setIndex(q.idx);
  const mat = coat();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -4;
  mat.polygonOffsetUnits = -4;
  const m = new THREE.Mesh(g, mat);
  m.name = 'lines';
  m.receiveShadow = true;
  m.castShadow = false;
  m.renderOrder = 2;
  m.layers.set(1);
  m.matrixAutoUpdate = false;
  return {
    mesh: m,
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}
