/*
 * podium.js: the three steps at the bottom of the hill, for whoever ends a
 * race day (src/game/raceday.js) in the first three. They stand across the
 * run out, just past the arch, with the riders on them astride their bikes and
 * both feet down: the bikes and riders are bikes.js's, these are the steps.
 *
 * It is made when it is first wanted, on the results page, and it is never
 * there while anybody rides: nothing solid, nothing to ride into, and nothing
 * drawn in a run.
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
import { pointAt } from './course.js';

/* Across, how long, and the height of the first, the second and the third, m.
 * The first is in the middle, the second at its right hand. */
export const WIDE = 1.24;
const LONG = 2.3;
export const HIGH = [0.66, 0.42, 0.26];
export const ASIDE = [0, 1, -1];
const FACE = [['#f4c33a', '#d99a1e'], ['#cfd8e2', '#9facba'], ['#d99257', '#b06a34']];

/* Three faces with their number on, and under them what a top and a side are. */
function prints() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 320;
  const g = c.getContext('2d');
  for (let i = 0; i < 3; i += 1) {
    const [light, dark] = FACE[i];
    const x = i * 256;
    /* the face is as much of the print as its step is high */
    g.fillStyle = light;
    g.fillRect(x, 0, 256, 256);
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(x + 176, 0);
    g.lineTo(x + 256, 0);
    g.lineTo(x + 256, 256);
    g.lineTo(x + 96, 256);
    g.fill();
    g.font = 'italic 900 128px Inter, "Arial Black", Arial, sans-serif';
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = 16;
    const y = (HIGH[i] / WIDE) * 256 * 0.5;
    g.save();
    g.translate(x + 124, y);
    const k = Math.min(1, (HIGH[i] / WIDE) * 1.7);
    g.scale(k, k);
    g.strokeStyle = '#1c1a24';
    g.fillStyle = '#fbf4e2';
    g.strokeText(String(i + 1), 0, 46);
    g.fillText(String(i + 1), 0, 46);
    g.restore();
    g.fillStyle = '#f4ecd8';
    g.fillRect(x, 256, 128, 64);
    g.fillStyle = dark;
    g.fillRect(x + 128, 256, 128, 64);
  }
  return c;
}

/*
 * `at` is [{ x, y, z, hx, hz, h }, ...] from podiumAt. Returns { mesh, dispose() }.
 */
export function buildPodium(at) {
  const pos = [];
  const nor = [];
  const uv = [];
  const quad = (a, b, c, d, n, r) => {
    for (const [p, u] of [[a, [r[0], r[1]]], [b, [r[2], r[1]]], [c, [r[2], r[3]]], [a, [r[0], r[1]]], [c, [r[2], r[3]]], [d, [r[0], r[3]]]]) {
      pos.push(...p);
      nor.push(...n);
      uv.push(u[0] / 768, 1 - u[1] / 320);
    }
  };
  at.forEach((q, i) => {
    const w = WIDE / 2;
    const l = LONG / 2;
    /* along (ahead), across (to the right hand) and up, from the top's middle */
    const P = (f, s, u) => [q.x + q.hx * f - q.hz * s, q.y + u, q.z + q.hz * f + q.hx * s];
    const N = (f, s) => [q.hx * f - q.hz * s, 0, q.hz * f + q.hx * s];
    const foot = -q.h - 0.5;
    const X = i * 256;
    const deep = (h) => Math.min(256, (h / WIDE) * 256);
    const top = [X + 8, 264, X + 120, 312];
    const side = [X + 136, 264, X + 248, 312];
    /* seen from in front its left is the riders' right */
    quad(P(l, w, -q.h - 0.08), P(l, -w, -q.h - 0.08), P(l, -w, 0), P(l, w, 0), N(1, 0), [X, deep(q.h + 0.08), X + 256, 0]);
    quad(P(l, w, foot), P(l, -w, foot), P(l, -w, -q.h - 0.08), P(l, w, -q.h - 0.08), N(1, 0), side);
    quad(P(-l, -w, foot), P(-l, w, foot), P(-l, w, 0), P(-l, -w, 0), N(-1, 0), side);
    quad(P(-l, w, foot), P(l, w, foot), P(l, w, 0), P(-l, w, 0), N(0, 1), side);
    quad(P(l, -w, foot), P(-l, -w, foot), P(-l, -w, 0), P(l, -w, 0), N(0, -1), side);
    quad(P(l, w, 0), P(l, -w, 0), P(-l, -w, 0), P(-l, w, 0), [0, 1, 0], top);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const tex = new THREE.CanvasTexture(prints());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = cel({
    color: 0xffffff, map: tex, bands: 2, tint: 0x6c6690, cache: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'podium';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    dispose() {
      g.dispose();
      tex.dispose();
      mat.dispose();
      mesh.removeFromParent();
    },
  };
}

/*
 * WHERE IT STANDS: across the trail past the line, looking on down it, the
 * steps' tops level. `s` is the middle of it along the track.
 */
export function podiumAt(course, ground, s) {
  const c = pointAt(course, s, {});
  return HIGH.map((h, i) => {
    const off = ASIDE[i] * (WIDE + 0.03);
    const [x, z] = [c.x - c.hz * off, c.z + c.hx * off];
    let y = -Infinity;
    for (const f of [-LONG / 2, 0, LONG / 2]) {
      for (const w of [-WIDE / 2, 0, WIDE / 2]) {
        y = Math.max(y, ground.floor(x + c.hx * f - c.hz * w, z + c.hz * f + c.hx * w));
      }
    }
    return { x, z, y, hx: c.hx, hz: c.hz, h };
  }).map((q, i, all) => {
    /* all three off the one level, the highest ground under any */
    const base = Math.max(...all.map((a) => a.y));
    return { ...q, y: base + q.h };
  });
}
