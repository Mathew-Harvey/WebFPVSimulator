/*
 * marks.js: the contest's marks, out on the water beside the boats: three
 * sided things as tall as a house, blown up tight and moored, with the
 * partners' own artwork three to a side (../../art/partnerboard.js).
 *
 *   markShape(low)       the mark, its foot at the waterline, for an
 *                        InstancedMesh: colours, and a picture's u and v
 *   markCloth(sell, low) { mat, sold, dispose }  the one page all three sides
 *                        are cut from. `sell` is { list, art }: who is shown
 *                        here and their pictures
 *   MARK                 how wide and tall it is, for whoever flies into one
 *
 * FOR THE LATENCY RULE: every mark of a place is one draw of a few hundred
 * triangles, sent only while one is in the picture.
 *
 * Render only: nothing here reaches the physics.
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
import { cel } from '../city/vendored/core/toon.js';
import { paintBoard } from '../../art/partnerboard.js';

/* A side is this wide, and as high as three boards one over the other. */
const SIDE = 4.6;
const ROW = 1.24;
const ROWS = 3;
const FOOT = 0.62;
const TOP = FOOT + ROW * ROWS;
/* how far the cloth stands out of the flat, blown up */
const BELLY = 0.26;

export const MARK = [4.2, 4.2, TOP + 0.6];

/* The page: a side a column, a board a row, and a strip of plain white along
 * the foot of it for everything that is only a colour. */
const CELL_W = 768;
const CELL_H = Math.round((CELL_W * ROW) / SIDE);
const PLAIN = 16;

const RED = 0xe0402e;
const CREAM = 0xfff6e4;

export function markShape(low) {
  const pos = [];
  const nor = [];
  const col = [];
  const uv = [];
  const idx = [];
  const c = new THREE.Color();
  const H = CELL_H * ROWS + PLAIN;
  const plain = [0.5, (PLAIN * 0.4) / H];
  /* a grid of points, each { p, n, t }, sewn into quads */
  const cloth = (nu, nv, hex, at) => {
    const from = pos.length / 3;
    c.set(hex);
    for (let j = 0; j <= nv; j += 1) {
      for (let i = 0; i <= nu; i += 1) {
        const { p, n, t } = at(i / nu, j / nv);
        const l = Math.hypot(...n) || 1;
        pos.push(...p);
        nor.push(n[0] / l, n[1] / l, n[2] / l);
        col.push(c.r, c.g, c.b);
        uv.push(...(t || plain));
      }
    }
    for (let j = 0; j < nv; j += 1) {
      for (let i = 0; i < nu; i += 1) {
        const a = from + j * (nu + 1) + i;
        const b = a + nu + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  };
  const inner = SIDE / (2 * Math.sqrt(3));
  const corner = SIDE / Math.sqrt(3);
  for (let k = 0; k < 3; k += 1) {
    const a = (k * Math.PI * 2) / 3 + Math.PI / 2;
    const [nx, nz] = [Math.cos(a), Math.sin(a)];
    /* along the side, left to right for whoever faces it */
    const [tx, tz] = [nz, -nx];
    /* the side: a cushion, its picture flat across it */
    cloth(low ? 4 : 8, low ? 3 : 6, 0xffffff, (u, v) => {
      const s = Math.sin(Math.PI * u);
      const q = Math.sin(Math.PI * v);
      const out = inner + BELLY * Math.sqrt(s * q);
      const along = (u - 0.5) * SIDE;
      const lean = -Math.cos(Math.PI * u) * 0.32;
      const tip = -Math.cos(Math.PI * v) * 0.32;
      return {
        p: [nx * out + tx * along, FOOT + (TOP - FOOT) * v, nz * out + tz * along],
        n: [nx + tx * lean, tip, nz + tz * lean],
        t: [(k + 0.004 + u * 0.992) / 3, (PLAIN + v * CELL_H * ROWS) / H],
      };
    });
    /* the post up the corner between this side and the next */
    const b = a - Math.PI / 3;
    const [cx, cz] = [Math.cos(b) * corner, Math.sin(b) * corner];
    const round = low ? 6 : 10;
    const post = (y0, y1, r0, r1, hex, n = 1) => cloth(round, n, hex, (u, v) => {
      const w = -u * Math.PI * 2;
      const r = r0 + (r1 - r0) * v;
      return { p: [cx + Math.cos(w) * r, y0 + (y1 - y0) * v, cz + Math.sin(w) * r], n: [Math.cos(w), (r0 - r1) / Math.max(0.1, y1 - y0), Math.sin(w)] };
    });
    post(FOOT - 0.2, TOP + 0.3, 0.27, 0.27, CREAM);
    post(TOP + 0.3, TOP + 0.56, 0.27, 0.04, RED);
    /* and the rings it stands in and is held by, one length of each */
    const far = b - (Math.PI * 2) / 3;
    const [ex, ez] = [Math.cos(far) * corner, Math.sin(far) * corner];
    const L = Math.hypot(ex - cx, ez - cz);
    const [dx, dz] = [(ex - cx) / L, (ez - cz) / L];
    const ring = (y, r, more, hex) => {
      const k1 = 1 + more / corner;
      cloth(1, round, hex, (u, v) => {
        const w = v * Math.PI * 2;
        const [ox, oz] = [-dz, dx];
        const [px, pz] = [(cx + (ex - cx) * u) * k1, (cz + (ez - cz) * u) * k1];
        const [o, up] = [Math.cos(w), Math.sin(w)];
        return { p: [px + ox * o * r, y + up * r, pz + oz * o * r], n: [ox * o, up, oz * o] };
      });
      /* a ball where two of them meet */
      cloth(round, low ? 3 : 5, hex, (u, v) => {
        const w = -u * Math.PI * 2;
        const e = (v - 0.5) * Math.PI;
        const n = [Math.cos(w) * Math.cos(e), Math.sin(e), Math.sin(w) * Math.cos(e)];
        return { p: [cx * k1 + n[0] * r, y + n[1] * r, cz * k1 + n[2] * r], n };
      });
    };
    ring(0.2, 0.46, 0.2, RED);
    ring(TOP + 0.16, 0.2, 0, RED);
  }
  /* the lid, blown up like the sides */
  cloth(low ? 6 : 12, 2, CREAM, (u, v) => {
    const w = -u * Math.PI * 2;
    const m = ((((w - Math.PI / 6) % ((Math.PI * 2) / 3)) + (Math.PI * 2) / 3) % ((Math.PI * 2) / 3)) - Math.PI / 3;
    const r = Math.min(corner * 0.92, inner / Math.max(0.3, Math.cos(m))) * (1 - v);
    return { p: [Math.cos(w) * r, TOP + 0.16 + 0.55 * Math.sin((v * Math.PI) / 2), Math.sin(w) * r], n: [Math.cos(w) * (1 - v) * 0.5, 1, Math.sin(w) * (1 - v) * 0.5] };
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function markCloth({ list = [], art = new Map() } = {}, low = false) {
  const K = low ? 0.5 : 1;
  const page = document.createElement('canvas');
  page.width = CELL_W * 3 * K;
  page.height = (CELL_H * ROWS + PLAIN) * K;
  const g = page.getContext('2d');
  g.scale(K, K);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, CELL_W * 3, CELL_H * ROWS + PLAIN);
  const sold = Object.fromEntries(list.map((p) => [p.slug, 0]));
  for (let i = 0; i < 3 * ROWS && list.length; i += 1) {
    const p = list[i % list.length];
    sold[p.slug] += 1;
    /* down a side and then the next, so the first three are on one */
    const x = Math.floor(i / ROWS) * CELL_W;
    const y = (i % ROWS) * CELL_H;
    paintBoard(g, p, art.get(p.slug), x, y, CELL_W, CELL_H, SIDE / ROW);
    g.fillStyle = 'rgba(29,26,43,.16)';
    g.fillRect(x, y + CELL_H - 3, CELL_W, 3);
  }
  const map = new THREE.CanvasTexture(page);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = low ? 1 : 4;
  const mat = cel({
    color: 0xffffff, map, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  return {
    mat,
    sold,
    dispose() {
      map.dispose();
      mat.dispose();
    },
  };
}
