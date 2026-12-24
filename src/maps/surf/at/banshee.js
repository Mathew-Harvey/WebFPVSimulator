/*
 * at/banshee.js: Banshee Head. Winter on the far edge of an ocean: a green
 * headland walled in loose stone down to the rocks, the rocks a flight of flat
 * ledges stepping down into black water, and a slab off the end of them that a
 * storm trips over. People come in their cars and stand on the grass in the
 * wind. Behind it all there is one castle, on its own, and behind the castle a
 * mountain with a flat top and sides like a pleated curtain.
 *
 * The head, its road, its walls, the village, the castle and the mountains are
 * where they are (../real/banshee.js), but for the castle, which has been
 * brought in to where it can be seen. What is here is the weather, the ledges
 * cut in their beds, the cars, and who has come.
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
import { Pole } from '../../northpole/frame.js';
import { SURF_SPOTS } from '../../registry.js';
import { buildBreak } from '../build.js';
import { RIM } from '../coast.js';
import {
  KIND, hash, unpack, wash,
} from '../ground.js';
import packed from '../real/banshee.js';
import { Shore, contour, cushion, fallen, strata } from '../shore.js';
import { SPOTS } from '../spots.js';
import { topOf } from '../who.js';

const ID = 'surfbanshee';

/* How many times as high the mountains stand as they do: ../coast.js `tall`.
 * The foot of them is left alone, so the castle is where it was. */
const TALL = 1.75;
const real = { ...packed, far: { ...packed.far, tall: [130, TALL], deep: 9, meet: 4 } };

/*
 * THE SUN THROUGH A HOLE IN IT. It is an hour of winter light, low over the
 * bay on the mountain's side, and there is more cloud than sky: so the head
 * is lit like a stage with the dark behind it, the lip of the wave is lit from
 * its end, and out over the sea it is raining on somebody else.
 */
const SKY = {
  sun: { color: 0xfff0cc, intensity: 3.3, at: [-19, 17, 49], soft: 1 },
  fill: { color: 0x8ea6c6, intensity: 0.95, at: [30, 32, -44] },
  bounce: { color: 0x9cb0a4, intensity: 0.4, at: [-20, -16, 20] },
  hemi: { sky: 0xb0c0d0, ground: 0x76846e, intensity: 1.2 },
  fog: { color: 0xa9b6bd, near: 2, far: 2.6 },
  sky: {
    top: 0x404b54, mid: 0x7b8a92, haze: 0xe6e6d6, bands: 26,
    cloud: 0xd2d6d4, cloudOpacity: 0.96, cloudShade: 0x5b6975, cloudShadeOpacity: 0.9,
  },
  hills: { far: 0x8b9ca6, near: 0x6c7f88 },
  grade: { shadowTint: 0xa9b6c8, lightTint: 0xfff7e4, saturation: 1.1, lift: 0.002, vignette: 0.22, warmth: 0.01 },
  air: 0xfff2d2,
};

const LOOK = {
  near: {
    grassLit: 0x7ba354, grass: 0x528a48, grassDeep: 0x3a7044, leafLit: 0x6c8c4c, leaf: 0x44663f, leafDeep: 0x2c4a38, sand: 0xc8bfa8, sandDeep: 0xa89f8c, rockLit: 0x8b8984, rock: 0x64646a, road: 0x6a6b72, roadEdge: 0x8d9a56,
  },
  far: {
    low: 0x62904c, lowDeep: 0x477844, leafLit: 0x7f8f52, leaf: 0x5c7448, high: 0x8a8a5c, highDeep: 0x66704e, rockLit: 0x9a9c98, rock: 0x666c74,
  },
  bare: 1.05,
  wet: 1.9,
  sandWet: 0.9,
  shade: 0x3a4258,
  woods: [150, 330],
  tops: 480,
  crag: 1.25,
  patch: 640,
  town: [0xf2efe6, 0x59616f],
};

const ramp = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/* How thick a bed of the rock is, and how high the top of the nth stands. */
const BED = 1.22;
const bedTop = (k) => 0.34 + BED * k;

/* Where the quads go from: the grass over the ledges, as near the lip as
 * anybody is let. */
export const PAD = { x: 150, z: 28 };

/* The castle on its rise, with its long front to the break, which is what
 * anybody knows it by. */
const CASTLE = { x: 580, z: 932, y: 17.5, yaw: -0.5 };

/*
 * WHAT IS PAST THE LAND: mountains with their tops cut off, as the bearings
 * the survey gives, and the weather. A flat shape will do for a hill and will
 * not for these. Under a cap of sheer rock each side is folded from end to end
 * into gullies that come to a point, and that is what anybody who has been
 * here remembers. So a side is drawn in columns: cap, folds, the green under
 * them and the haze at the foot, all of it in the tones of eleven kilometres
 * off. The rain and the light through the cloud are sheets of glass, one draw,
 * over everything that far off. All of it rides with the lens.
 */
function skyline() {
  const rows = packed.rim.map((t) => {
    let v = 0;
    return unpack(t).map((q) => {
      v += q;
      return (v / 8000) * TALL;
    });
  });
  const book = () => ({ pos: [], col: [] });
  const c = new THREE.Color();
  const way = Math.atan2(SKY.sun.at[2], SKY.sun.at[0]);
  /* on a ball round the lens, or what is high is out past the sky */
  const at = (p, t, r0) => {
    const r = r0 / Math.sqrt(1 + t * t);
    return [Math.cos(p) * r, t * r, Math.sin(p) * r];
  };
  const quad = (b, p, hex, k, alpha) => {
    c.set(hex).multiplyScalar(k);
    [0, 1, 2, 0, 2, 3].forEach((i) => {
      b.pos.push(...p[i]);
      b.col.push(c.r, c.g, c.b);
      if (alpha) {
        b.col.push(alpha[i]);
      }
    });
  };
  const hills = book();
  const TONES = [
    { cap: 0x5f6d78, fold: 0x62717b, lit: 0x7f8e96, green: 0x7a8d80, deep: 0x6c8078, foot: 0x8b9c98 },
    { cap: 0x788790, fold: 0x7b8a93, lit: 0x909ea5, green: 0x8a9b95, deep: 0x80918c, foot: 0x9aaaaa },
    { cap: 0x98a5ab, fold: 0x98a5ab, lit: 0xa6b1b4, green: 0x9ca9ac, deep: 0x96a3a7, foot: 0xa8b4b6 },
  ];
  const CUT = 4;
  for (let k = rows.length - 1; k >= 0; k -= 1) {
    const r = RIM + k * 8;
    const a = rows[k];
    const n = a.length;
    const T = TONES[k];
    for (let i = 0; i < n * CUT; i += 1) {
      const j = Math.floor(i / CUT);
      const f = (i % CUT) / CUT;
      const h = (q, u) => a[(q + n) % n] * (1 - u) + a[(q + 1) % n] * u;
      const u = h(j, f);
      const v = h(j, f + 1 / CUT);
      if (u <= 0 && v <= 0) {
        continue;
      }
      const p0 = (i / (n * CUT)) * Math.PI * 2;
      const p1 = ((i + 1) / (n * CUT)) * Math.PI * 2;
      const lean = (a[(j + 5) % n] - a[(j - 4 + n) % n]) * Math.sin(way - p0);
      const side = lean > 0.002 ? 1.08 : (lean < -0.002 ? 0.93 : 1);
      const band = (m, a0, a1, b0, b1, s = side) => quad(hills, [at(p0, a1, r), at(p0, a0, r), at(p1, b0, r), at(p1, b1, r)], m, s);
      if (Math.max(u, v) < 0.03 * TALL || k > 1) {
        band(T.green, u, -0.03, v, -0.03);
        continue;
      }
      /* a fold is five or six columns wide and no two run as far down */
      const w = i / 4.2 + 1.5 * wash(i, k * 77, 23, 3) + 0.8 * wash(i, k * 91, 7, 4);
      const fold = (q) => Math.abs((q - Math.floor(q)) * 2 - 1);
      const long = (q) => 0.24 + 0.3 * hash(Math.floor(q), k, 9);
      const [d0, d1] = [w, w + 1 / 4.2].map((q) => 0.84 - long(w) * fold(q) ** 1.4);
      const dark = fold(w + 0.09) > fold(w);
      const cut = hash(i >> 1, k, 5) > 0.72 ? 0.86 : 1;
      band(T.cap, u, u * 0.86, v, v * 0.86, side * cut);
      band(dark ? T.fold : T.lit, u * 0.86, u * d0, v * 0.86, v * d1);
      const low0 = 0.2 + 0.09 * wash(i, k * 31, 40, 8);
      band(wash(i, k * 13, 17, 6) > 0 ? T.green : T.deep, u * d0, u * Math.min(low0, d0), v * d1, v * Math.min(low0, d1));
      band(T.foot, u * Math.min(low0, d0), -0.03, v * Math.min(low0, d1), -0.03);
    }
  }
  /* the weather, [bearing, how wide, how dark, how far it leans], in degrees */
  const veil = book();
  const D = Math.PI / 180;
  const R = RIM + 30;
  for (const [az, wide, dark, slant] of [[200, 40, 0.42, 11], [238, 16, 0.3, 8], [285, 46, 0.36, 12], [150, 14, 0.26, 7], [340, 20, 0.2, 7]]) {
    const n = Math.max(3, Math.round(wide / 7));
    const base = 0.24 + 0.05 * hash(Math.round(az), 1, 20);
    for (let i = 0; i < n; i += 1) {
      const s = hash(i, Math.round(az), 21);
      const a0 = az - wide / 2 + (i * wide) / n - 1.5 + s * 2.5;
      const a1 = a0 + (wide / n) * (1.3 + 0.9 * hash(i, Math.round(az), 22));
      const k = dark * (0.5 + 0.5 * hash(i, Math.round(az), 23)) * (i === 0 || i === n - 1 ? 0.55 : 1);
      const p = (q, t) => at((q + (slant * t) / 0.3) * D, t, R);
      for (const [y0, y1, e0, e1] of [[-0.006, 0.05, 0.75, 1], [0.05, base + 0.04, 1, 1]]) {
        quad(veil, [p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1)], 0x63727c, 1, [k * e0, k * e0, k * e1, k * e1]);
      }
    }
    /* the shelf it falls out of: flat under, heaped over, darker than the sky */
    const m = n * 2 + 1;
    for (const [up, hex, lift] of [[1, 0x8e9aa0, 0.02], [0.8, 0x596772, 0]]) {
      for (let i = 0; i < m; i += 1) {
        const s = hash(i, Math.round(az), 25);
        const u = i / (m - 1) - 0.5;
        const mid = (az + slant * (base / 0.3) + u * wide * 1.25) * D;
        const rx = ((wide * 1.25) / m) * (0.9 + 0.5 * s) * D;
        const ry = (0.045 + 0.06 * s) * (1 - 2.6 * u * u) * up + 0.008;
        const ring = Array.from({ length: 13 }, (_, q) => {
          const t = (q / 12) * Math.PI;
          return at(mid + Math.cos(t) * rx, base + lift + Math.sin(t) * ry, R - 1);
        });
        for (let q = 0; q < 12; q += 1) {
          quad(veil, [at(mid, base + lift, R - 1), ring[q], ring[q + 1], ring[q + 1]], hex, 1, [1, 1, 1, 1]);
        }
      }
    }
  }
  /* and the light, down through the hole the sun is in */
  const sunAt = way / D;
  for (const [b, wide, k] of [[-27, 5, 0.17], [-17, 3, 0.22], [-9, 6, 0.3], [2, 4, 0.2], [9, 7, 0.26], [22, 4, 0.16]]) {
    const p = (q, t) => at((sunAt + q * (1 - (t / 0.36) * 0.62)) * D, t, R + 4);
    for (const [y0, y1, e0, e1] of [[-0.004, 0.13, 0.55, 1], [0.13, 0.3, 1, 0]]) {
      quad(veil, [p(b, y0), p(b + wide, y0), p(b + wide, y1), p(b, y1)], 0xfff3cc, 1, [k * e0, k * e0, k * e1, k * e1]);
    }
  }
  const made = (b, size, opts) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, size));
    const m = new THREE.MeshBasicMaterial({
      vertexColors: true, fog: false, side: THREE.DoubleSide, ...opts,
    });
    /* a bearing and an angle and nothing else, whatever carries it */
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4( mat3( viewMatrix ) * transformed, 1.0 );\n  gl_Position = projectionMatrix * mvPosition;');
    };
    m.customProgramCacheKey = () => 'surfSkyline';
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    return o;
  };
  const back = made(hills, 3, {});
  back.name = 'rim';
  back.renderOrder = 2;
  const front = made(veil, 4, { transparent: true, depthWrite: false });
  front.name = 'weather';
  front.renderOrder = 5;
  back.add(front);
  back.geometry.addEventListener('dispose', () => {
    front.geometry.dispose();
    front.material.dispose();
  });
  return back;
}

/*
 * THE CASTLE, alone on its rise with the mountain behind it: a long gabled
 * house of pale stone with a square tower standing out of the middle of it and
 * a round turret, in a pointed hat, at the corner of the tower. It is the one
 * upright thing on all that land. It stands on its own bearing from the wave
 * but at two thirds of the way to it, and rather more than its own size, for
 * the reason the mountain does: by eye it is the size people remember, and
 * through this lens the true one is a tooth.
 */
function castle(S) {
  const { x, y, z, yaw } = CASTLE;
  const K = 1.85;
  const T = S.turned(x, y, z, yaw);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const box = (m, u0, y0, v0, u1, y1, v1) => T.box(m, u0 * K, y0 * K, v0 * K, u1 * K, y1 * K, v1 * K);
  const face = (m, ...q) => T.face(m, ...q.map((o) => o.map((n) => n * K)));
  const pane = (side, d, a, b, w, h) => T.pane('dhWindow', side, d * K, (a - w) * K, b * K, (a + w) * K, (b + h) * K, 0.14);
  const solid = (u, v, w, d, y0, y1) => S.solid(x + (u * c - v * s) * K, z + (u * s + v * c) * K, w * K, d * K, yaw, y + y0 * K, y + y1 * K, 'castle');
  const STONE = 'dhStone';
  const DARK = 'dhStoneDark';
  /* a gabled block: its walls, its slates and the stone that stands up past
   * them at each end */
  const block = (u0, v0, u1, v1, h, rise, across) => {
    const w = (u1 - u0) / 2;
    const d = (v1 - v0) / 2;
    const [mu, mv] = [(u0 + u1) / 2, (v0 + v1) / 2];
    box(STONE, u0, -6, v0, u1, h, v1);
    const [l, q] = across ? [d, w] : [w, d];
    /* (a, b) is along the ridge and across it, kept the same way round */
    const at = (a, up, b) => (across ? [mu - b, up, mv + a] : [mu + a, up, mv + b]);
    const e = 0.35;
    for (const t of [1, -1]) {
      const run = [at(-l * t, h - 0.1, (q + e) * t), at(l * t, h - 0.1, (q + e) * t), at(l * t, h + rise, 0), at(-l * t, h + rise, 0)];
      face('dhSlate', ...run);
      face(STONE, at(l * t, h, q * t), at(l * t, h, -q * t), at(l * t, h + rise, 0));
      for (const g of [1, -1]) {
        const o = l * t;
        const i = (l - 0.7) * t;
        const [a, b] = [(q + e + 0.2) * g, h + rise + 0.75];
        const cap = [at(o, h + 0.35, a), at(o, b, 0), at(i, b, 0), at(i, h + 0.35, a)];
        const end = [at(o, h - 0.5, a), at(o, h + rise - 0.1, 0), at(o, b, 0), at(o, h + 0.35, a)];
        face(DARK, ...(g * t > 0 ? [...cap].reverse() : cap));
        face(STONE, ...(g * t > 0 ? end : [...end].reverse()));
      }
    }
    solid(mu, mv, w, d, -4, h + rise * 0.5);
    solid(mu, mv, across ? w * 0.4 : w, across ? d : d * 0.4, h, h + rise);
  };
  block(-20, -7, 26, 7, 12.5, 6.2, false);
  block(-21, -9.5, -11.5, 9.5, 14.5, 6.5, true);
  block(12, -9, 20.5, 9, 14, 6, true);
  block(26, -4.5, 38, 4.5, 6, 4, false);
  /* the tower, its parapet, and the turret that starts part of the way up */
  const [t0, t1, v0, v1, top] = [-9, 2, -9.4, 2.4, 29];
  box(STONE, t0, -6, v0, t1, top, v1);
  box(DARK, t0 - 0.5, top - 1.6, v0 - 0.5, t1 + 0.5, top, v1 + 0.5);
  for (let k = 0; k < 5; k += 1) {
    const a = k / 4;
    for (const v of [v0 - 0.5, v1 - 0.3]) {
      const u = t0 - 0.5 + a * (t1 - t0 - 0.6);
      box(DARK, u, top, v, u + 1.6, top + 1.5, v + 0.8);
    }
    if (k > 0 && k < 4) {
      for (const u of [t0 - 0.5, t1 - 0.3]) {
        const v = v0 - 0.5 + a * (v1 - v0 - 0.6);
        box(DARK, u, top, v, u + 0.8, top + 1.5, v + 1.6);
      }
    }
  }
  solid((t0 + t1) / 2, (v0 + v1) / 2, (t1 - t0) / 2 + 0.4, (v1 - v0) / 2 + 0.4, -4, top + 1.2);
  const ring = (r, h) => Array.from({ length: 10 }, (_, k) => [t1 + Math.cos((k * Math.PI) / 5) * r, h, v0 - Math.sin((k * Math.PI) / 5) * r]);
  const rings = [ring(0.4, 13), ring(2.5, 16.5), ring(2.5, 35), ring(3.0, 35.2), ring(3.0, 36.4)];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let k = 0; k < 10; k += 1) {
      const n = (k + 1) % 10;
      face(i === 3 ? DARK : STONE, rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]);
    }
  }
  for (let k = 0; k < 10; k += 1) {
    face('dhSlate', rings[4][k], rings[4][(k + 1) % 10], [t1, 45, v0]);
  }
  solid(t1, v0, 2.2, 2.2, 15, 37);
  solid(t1, v0, 1, 1, 37, 43);
  /* stacks, in a row along the ridge */
  for (const u of [-16.2, 6, 16.2, 25.2, 37]) {
    const h = u > 30 ? 13 : (Math.abs(u) > 16 && u < 20 ? 25 : 23);
    box(DARK, u - 0.7, h - 8, -1.5, u + 0.7, h, 1.5);
    solid(u, 0, 0.7, 1.4, h - 8, h + 0.8);
    for (const v of [-0.95, 0, 0.95]) {
      box('dhPot', u - 0.3, h, v - 0.3, u + 0.3, h + 0.9, v + 0.3);
    }
  }
  /* windows: tall ones, three floors of them, on every side that is looked at */
  for (const h of [2, 6, 10]) {
    for (const [a0, a1, d] of [[-20.8, -11.7, 9.5], [12.2, 20.3, 9]]) {
      for (const side of ['+v', '-v']) {
        for (const q of [0.28, 0.72]) {
          pane(side, d, a0 + (a1 - a0) * q, h, 0.62, 2.5);
        }
      }
    }
    for (const u of [4, 7, 10, 22, 24.4]) {
      pane('-v', 7, u, h - 0.3, 0.55, 2.2);
      pane('+v', 7, u, h - 0.3, 0.55, 2.2);
    }
  }
  for (const h of [3, 8, 13, 18, 23]) {
    pane('-v', 9.4, -5.6, h, 0.65, 2.5);
    pane('-v', 9.4, -2.2, h, 0.65, 2.5);
  }
}

/* A sheep: a fleece with a black face at the end of it, eating. */
function sheep(S, x, z, yaw) {
  const y = S.coast.floor(x, z);
  const T = S.turned(x, y, z, yaw);
  T.box('dhWhite', -0.5, 0.36, -0.26, 0.42, 0.92, 0.26, true);
  T.box('dhWhite', -0.42, 0.9, -0.2, 0.34, 1.0, 0.2);
  T.box('dhIron', 0.42, 0.42, -0.11, 0.72, 0.68, 0.11, true);
  for (const u of [-0.38, 0.28]) {
    for (const v of [-0.17, 0.17]) {
      T.box('dhIron', u - 0.05, -0.1, v - 0.05, u + 0.05, 0.38, v + 0.05);
    }
  }
  S.B.hidden(x - 0.5, y, z - 0.5, x + 0.5, y + 1, z + 0.5, 'wall', 'sheep');
}

function place({ low, coast }) {
  const B = new Pole();
  B.people = [];
  B.rocks = [];
  const S = new Shore(coast, B, { low, seed: 1874 });
  const { R } = S;
  const taken = [];
  const take = (x, z, r) => taken.push([x, z, r]);
  const free = (x, z, r) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);

  /*
   * THE LEDGES. The rock of the head was laid down flat and is still near
   * enough flat, so the sea has taken it off a bed at a time: it goes down
   * into the water in steps as wide as a street and as high as your waist.
   * The survey has that as a slope. The slope is cut into steps, a sheer
   * face of three courses is stood in front of each, and the grass comes down
   * to whichever of them it can hold.
   */
  const g = coast.fine;
  const was = Object.assign(Object.create(Object.getPrototypeOf(g)), g, { H: g.H.slice() });
  const rag = (x, z) => 0.95 * wash(x, z, 27, 5) + 0.5 * wash(x, z, 9, 6);
  const rock = (x, z) => was.at(x, z) + rag(x, z);
  const turf = (x, z) => 7.7 + 1.7 * wash(x, z, 33, 4);
  for (let j = 1; j < g.nz - 1; j += 1) {
    for (let i = 1; i < g.nx - 1; i += 1) {
      const o = j * g.nx + i;
      const x = g.x0 + i * g.step;
      const z = g.z0 + j * g.step;
      const h = was.H[o];
      const lim = turf(x, z);
      if (h > lim + 0.5 || h < -2.6) {
        continue;
      }
      const k = Math.floor((h + rag(x, z)) / BED);
      g.H[o] = k < -1 ? Math.min(h, -1.6) : mix(bedTop(k), h, ramp(h, lim - 1, lim + 0.5));
    }
  }
  {
    const C = coast.kinds;
    for (let j = 0; j < C.nz; j += 1) {
      for (let i = 0; i < C.nx; i += 1) {
        const o = j * C.nx + i;
        const x = C.x0 + (i + 0.5) * C.step;
        const z = C.z0 + (j + 0.5) * C.step;
        if (C.k[o] !== KIND.none && C.k[o] !== KIND.pasture && C.k[o] !== KIND.rock) {
          continue;
        }
        const h = g.has(x, z) ? was.at(x, z) : coast.mid.at(x, z);
        C.k[o] = h < turf(x, z) - 0.6 ? KIND.rock : KIND.pasture;
      }
    }
  }
  coast.level(PAD.x, PAD.z, 5, 6, 0, was.at(PAD.x, PAD.z) + 0.1, 3.4);
  take(PAD.x, PAD.z, 8.5);
  coast.level(CASTLE.x, CASTLE.z, 72, 22, CASTLE.yaw, CASTLE.y, 34);
  const onRock = (x, z) => was.has(x, z) && was.at(x, z) < turf(x, z) - 0.8;
  for (let k = 0; k < 7; k += 1) {
    const y = bedTop(k);
    const dark = k < 1 ? 'dhShaleDeep' : (k < 2 ? 'dhShaleDeep' : 'dhShale');
    const hard = k < 1 ? 'dhShaleDeep' : (k < 2 ? 'dhShale' : (k % 3 === 2 ? 'dhPole' : 'dhShale'));
    for (const line of contour((x, z) => rock(x, z) - BED * k, [g.x0 + 3, g.x1 - 6, g.z0 + 3, g.z1 - 6], 4)) {
      if (line.length < 6) {
        continue;
      }
      strata(S, line, {
        beds: [
          { y0: y - 4, y1: y - 0.86, out: 1.9, m: k < 1 ? 'dhKelp' : dark },
          { y0: y - 0.86, y1: y - 0.42, out: 2.15, m: k < 2 ? 'dhShaleDeep' : 'dhShale' },
          { y0: y - 0.42, y1: y + 0.4, out: 2.4, m: hard, lid: k < 2 ? 'dhShaleDeep' : (k % 3 === 2 ? 'dhPole' : 'dhShale') },
        ],
        foot: () => (k < 1 ? -1.4 : y - BED + 1.05),
        top: () => y + R.range(0.02, 0.2),
        wide: low ? [8, 18] : [2.6, 11],
        deep: 1.6,
        jut: 0.8,
        sway: 1.2,
        keep: onRock,
      });
    }
  }
  const dry = (x, z) => coast.floor(x, z);
  /* pools the last tide left, and what the last storm did */
  for (const [x, z, y] of S.scatter(low ? 12 : 34, [96, 330, -330, 330], 9, (x, z, y) => y > 1.4 && onRock(x, z) && [[3, 0], [-3, 0], [0, 3], [0, -3]].every(([u, v]) => Math.abs(dry(x + u, z + v) - dry(x, z)) < 0.05))) {
    const r = R.range(1, 2.4);
    const T = S.turned(x, y + 0.05, z, R.range(0, 3));
    T.face('dhPool', ...Array.from({ length: 11 }, (_, k) => {
      const a = (-k / 11) * Math.PI * 2;
      const q = r * R.range(0.72, 1.15);
      return [Math.cos(a) * q * 1.6, 0, Math.sin(a) * q];
    }));
  }
  for (const [x, z, y] of S.scatter(low ? 18 : 52, [96, 330, -330, 330], 7, (x, z, y) => y > 0.6 && onRock(x, z) && Math.hypot(x - PAD.x, z - PAD.z) > 24)) {
    const r = R.range(0.5, 1.6);
    fallen(S, x, y - 0.15, z, r * R.range(1, 1.5), r * R.range(0.5, 0.9), r, R.range(0, 6), y < 2.6 ? 'dhShaleDeep' : R.pick(['dhShale', 'dhShaleTan', 'dhShalePale']), { square: 0.85, tilt: 0.12 });
  }

  /* ---- the road round the head, a wall each side of it ---- */
  const roadX = (z) => {
    for (let x = 300; x < 900; x += 1.5) {
      if (coast.kind(x, z) === KIND.road) {
        let e = x;
        while (coast.kind(e + 1.5, z) === KIND.road && e < x + 24) {
          e += 1.5;
        }
        return (x + e) / 2 + 0.75;
      }
    }
    return null;
  };
  const LANE = [];
  for (let z = -640; z <= 430; z += 10) {
    const x = roadX(z);
    if (x !== null) {
      LANE.push([x, z]);
    }
  }
  const lane = LANE.map(([, z], i) => {
    let s = 0;
    let n = 0;
    for (let k = -2; k <= 2; k += 1) {
      const q = LANE[i + k];
      if (q) {
        s += q[0];
        n += 1;
      }
    }
    return [s / n, z];
  });
  const along = (i) => {
    const a = lane[Math.max(0, i - 1)];
    const b = lane[Math.min(lane.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  for (const side of [-1, 1]) {
    let run = [];
    const lay = () => {
      if (run.length > 1) {
        S.wall(run, 1.0 + (side > 0 ? 0.15 : 0), 0.3, 'dhStoneDark', 'dhStone');
      }
      run = [];
    };
    for (let i = 0; i < lane.length; i += 1) {
      const [tx, tz] = along(i);
      const off = side < 0 ? 8.6 : 6.2;
      const p = [lane[i][0] + tz * side * off, lane[i][1] - tx * side * off];
      /* the way through on to the grass, and a gate now and then */
      const open = side < 0 ? (Math.abs(p[1] - 26) < 34 || i % 9 === 4) : i % 13 === 6;
      if (open) {
        lay();
      } else {
        run.push(p);
      }
    }
    lay();
  }
  const roadAt = (z) => {
    const i = Math.max(0, Math.min(lane.length - 2, Math.floor((z - lane[0][1]) / 10)));
    return lane[i][0] + (lane[i + 1][0] - lane[i][0]) * Math.max(0, Math.min(1, (z - lane[i][1]) / 10));
  };
  /* and the field walls, from the road down to where there is no field */
  for (const z0 of [-420, -338, -262, -186, -112, -44, 118, 186, 252, 322]) {
    const pts = [];
    for (let x = roadAt(z0) - 9.5; x > 100; x -= 9) {
      const z = z0 + 5 * wash(x, z0, 40, 12) + (roadAt(z0) - x) * 0.05;
      if (was.at(x, z) < turf(x, z) - 1.6 || !free(x, z, 2)) {
        break;
      }
      pts.push([x, z]);
    }
    if (pts.length > 1) {
      S.wall(pts, 1.05, 0.32, 'dhStoneDark', 'dhStone');
    }
  }
  for (const w of coast.walls) {
    if (w.some(([x, z]) => Math.hypot(x, z) < 1000)) {
      S.wall(w, 1.1, 0.32, 'dhStoneDark', 'dhStone');
    }
  }
  for (const [z0, x1] of [[-26, 640], [48, 700]]) {
    const pts = [];
    for (let x = roadAt(z0) + 7; x < x1; x += 14) {
      pts.push([x, z0 + 7 * wash(x, z0, 60, 14)]);
    }
    S.wall(pts, 1.1, 0.32, 'dhStoneDark', 'dhStone');
  }

  /* ---- everybody's cars, nose to tail along the verge ---- */
  const CARS = ['dhWhite', 'dhMetal', 'dhNavy', 'dhRed', 'dhIron', 'dhWhite', 'dhTeal', 'dhMetal', 'dhPlasterBlue', 'dhSlate'];
  for (let k = 0, z = -330; z < 330; k += 1) {
    const i = Math.max(0, Math.min(lane.length - 1, Math.round((z - lane[0][1]) / 10)));
    const [tx, tz] = along(i);
    const x = roadAt(z);
    const busy = Math.abs(z - 20) < 150 ? 0.9 : 0.5;
    if (R.chance(busy)) {
      S.car(x + tz * -4.3, z, Math.atan2(tz, tx) + (k % 3 ? 0 : Math.PI) + R.range(-0.04, 0.04), CARS[(k * 7) % 10], k % 4 === 1);
    }
    if (R.chance(busy - 0.35)) {
      S.car(x + 4.0, z + 2.6, Math.atan2(tz, tx) + (k % 4 ? Math.PI : 0) + R.range(-0.04, 0.04), CARS[(k * 3 + 2) % 10], k % 5 === 2);
    }
    z += (low ? 15 : 6.1) + R.range(0, 1.4);
  }
  /* the tea van, and two tents that are pegged down hard */
  {
    const x = roadAt(58) - 14;
    const z = 58;
    const y = coast.floor(x, z);
    const T = S.turned(x, y, z, 1.62);
    T.box('dhTeal', -2.3, 0.45, -1.0, 2.3, 1.2, 1.0);
    T.box('dhWhite', -2.3, 1.2, -1.0, 2.3, 2.5, 1.0);
    T.box('dhIron', -2.1, -0.1, -0.85, 2.1, 0.46, 0.85);
    for (const u of [-1.35, 1.35]) {
      T.box('dhPole', u - 0.36, -0.12, -1.02, u + 0.36, 0.6, 1.02);
    }
    T.pane('dhWindowLit', '+v', 1.0, -1.5, 1.25, 1.2, 2.1, 0.02);
    T.box('dhTimber', -1.6, 1.12, 1.0, 1.3, 1.2, 1.4, true);
    T.face('dhAwningStripe', [-1.7, 2.2, 1.02], [1.4, 2.2, 1.02], [1.4, 1.95, 2.1], [-1.7, 1.95, 2.1]);
    T.face('dhAwning', [1.4, 2.19, 1.02], [-1.7, 2.19, 1.02], [-1.7, 1.94, 2.1], [1.4, 1.94, 2.1]);
    S.solid(x, z, 2.3, 1, 1.62, y, y + 2.5, 'van');
    take(x, z, 4);
    for (const [a, b] of [[238, 66], [232, 76]]) {
      S.tent(a, b, 4.4, 4, a > 235 ? 'tentNavy' : 'tentRed');
      if (a > 235) {
        S.stall(a, b, 4.4, 4);
      }
      take(a, b, 4.4);
    }
  }

  /* ---- the houses: white, slate, a chimney at each end, their backs to it ---- */
  const WALLS = ['dhWhite', 'dhPlaster', 'dhWhite', 'dhSiding', 'dhWhite', 'dhPlasterOchre', 'dhPlasterBlue'];
  coast.houses.forEach((h, i) => {
    if (coast.floor(h.x, h.z) < 1) {
      return;
    }
    const big = h.w * h.d > 160;
    S.house(h.x, h.z, h.w, h.d, h.yaw, {
      floors: h.levels > 1 || i % 3 === 0 ? 2 : 1, wall: WALLS[(i * 5) % 7], roof: i % 4 === 1 ? 'dhTileGrey' : 'dhSlate', top: 'gable', pitch: big ? 0.45 : 0.72, eave: 0.25, chimney: big ? 0 : 2, blank: 0.25, near: h.x < 700,
    });
  });
  /* the harbour under the far side of the hill, past the near ground */
  coast.town = [];
  for (let i = 0; i < (low ? 14 : 30); i += 1) {
    const u = i / (low ? 14 : 30);
    coast.town.push({ x: 1402 + 100 * u + R.range(-14, 14), z: -372 + 420 * u * u + R.range(-26, 26), w: R.range(6, 13), d: R.range(3.6, 5), yaw: 1.4 + R.range(-0.3, 0.3), h: R.range(4, 9) });
  }
  for (const [x, z, w, yaw] of [[1552, -330, 34, 1.05], [1640, -288, 56, -0.05]]) {
    coast.town.push({ x, z, w, d: 3.4, yaw, h: 4.4, sea: true, stone: true, spire: 0 });
  }
  castle(S);

  /* ---- who has come: coats and hoods along the edge of the grass ---- */
  const facing = (x, z) => Math.atan2(-30 - z, 10 - x);
  const COATS = ['dhNavy', 'dhRed', 'dhYellow', 'dhTeal', 'dhOrange', 'dhIron', 'dhNavy', 'dhPurple', 'dhLime', 'dhSlate', 'dhWhite'];
  const LEGS = ['dhNavy', 'dhIron', 'dhPole', 'dhNavy', 'dhTimberDark'];
  const wear = { tops: COATS, legs: LEGS, hats: 0.1, cold: true };
  const grass = (x, z, y) => coast.kind(x, z) === KIND.pasture && y > 6.5 && x < roadAt(z) - 11 && free(x, z, 0.7);
  /* the edge of it is where they are thickest */
  const rim = (x, z) => 1 - ramp(was.at(x, z) - turf(x, z), 1, 9);
  const stood = S.scatter(low ? 80 : 330, [128, 318, -210, 190], 1.5, (x, z, y) => grass(x, z, y) && R.chance((0.05 + 0.95 * rim(x, z) ** 2) * (0.12 + 0.88 * Math.exp(-(((z - 20) / 62) ** 2)))));
  stood.forEach(([x, z]) => {
    const far = Math.hypot(x - PAD.x, z - PAD.z) > 40;
    const yaw = facing(x, z);
    S.folk(x, z, yaw + R.range(-0.35, 0.35), R.pick(['stand', 'look', 'stand', 'stand', 'cheer', 'sit', 'look']), { ...wear, far });
    if (R.chance(0.55)) {
      const v = R.range(0.6, 0.8);
      S.folk(x - Math.sin(yaw) * v, z + Math.cos(yaw) * v, yaw + R.range(-0.5, 0.3), R.pick(['stand', 'look', 'stand']), { ...wear, far });
    }
    take(x, z, 0.8);
  });
  /* long lenses in a row, out on the last of the grass */
  for (let i = 0; i < 9; i += 1) {
    const z = -8 + i * 6.4 + (i > 3 ? 16 : 0);
    let x = 240;
    while (x > 110 && was.at(x, z) > turf(x, z) + 0.4) {
      x -= 0.5;
    }
    x += 1.2;
    const y = coast.floor(x, z);
    const yaw = facing(x, z) + R.range(-0.15, 0.15);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (let k = 0; k < 3; k += 1) {
      const a = yaw + k * 2.094;
      B.cyl('dhIron', [x + Math.cos(a) * 0.42, y - 0.1, z + Math.sin(a) * 0.42], [x, y + 1.42, z], 0.018, 4);
    }
    B.cyl('dhIron', [x - c * 0.22, y + 1.5, z - s * 0.22], [x + c * 0.1, y + 1.5, z + s * 0.1], 0.075, 7);
    B.cyl('dhPlasterGreen', [x + c * 0.1, y + 1.5, z + s * 0.1], [x + c * 0.72, y + 1.54, z + s * 0.72], 0.06, 8, 0.095);
    B.cyl('dhIron', [x + c * 0.72, y + 1.54, z + s * 0.72], [x + c * 0.86, y + 1.55, z + s * 0.86], 0.105, 8);
    B.hidden(x - 0.3, y, z - 0.3, x + 0.3, y + 1.6, z + 0.3, 'wall', 'camera');
    S.folk(x - c * 0.5, z - s * 0.5, yaw, 'look', { ...wear, y: coast.floor(x - c * 0.5, z - s * 0.5) });
    take(x, z, 1);
  }
  B.dress(() => {
    for (const [x, z] of S.scatter(40, [140, 300, -60, 110], 1.6, grass)) {
      B.people.push({ x, y: coast.floor(x, z), z, cheer: R.chance(0.3) });
    }
  });
  for (const p of B.people) {
    B.cap('dhNavy', [p.x, p.y + 0.24, p.z], [p.x, p.y + topOf(p), p.z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
  }

  /* ---- and who was here already ---- */
  for (const [x, z] of S.scatter(low ? 10 : 34, [340, 640, -330, 330], 7, (x, z, y) => y > 10 && coast.kind(x, z) === KIND.pasture && x > roadAt(z) + 12)) {
    sheep(S, x, z, R.range(0, 6.28));
  }
  const THORN = { leaf: ['dhPlantDark', 'dhGumDeep'], spread: 0.55, bare: 0.24, clumps: 3, flat: 0.7 };
  const housed = (x, z, r) => coast.houses.some((h) => Math.abs(h.x - x) < h.w + r && Math.abs(h.z - z) < h.w + r);
  for (const [x, z] of S.scatter(low ? 24 : 80, [760, 1340, -640, 640], 14, (x, z, y) => y > 8 && coast.kind(x, z) !== KIND.road && !housed(x, z, 3))) {
    S.tree(x, z, R.range(3.5, 6.5), THORN);
  }

  /* THE FIELDS ARE NOT LAWNS. Gorse, in flower as it always is, in thickets that
   * keep to the walls and the hollows, and grey stone come up through the turf */
  const field = (x, z, y) => y > 7 && coast.kind(x, z) === KIND.pasture && free(x, z, 1.6) && Math.abs(x - roadAt(z)) > 9 && !housed(x, z, 3) && Math.hypot(x - PAD.x, z - PAD.z) > 16;
  for (const [x, z] of S.scatter(low ? 46 : 150, [150, 620, -330, 330], 6, (x, z, y) => field(x, z, y) && wash(x, z, 38, 23) > -0.02)) {
    for (let i = low ? 0 : R.int(1, 3); i >= 0; i -= 1) {
      const a = R.range(0, 6.28);
      const r = R.range(0.95, 1.9) * (i ? 0.7 : 1);
      const [u, v] = [x + Math.cos(a) * i * 0.9, z + Math.sin(a) * i * 0.9];
      cushion(S, u, coast.floor(u, v) - 0.2, v, r, r * R.range(0.6, 0.85), i % 3 === 2 ? 'dhGumDeep' : 'dhGorse', low ? 6 : 8);
    }
    take(x, z, 2.4);
  }
  for (const [x, z] of S.scatter(low ? 14 : 46, [140, 520, -260, 260], 9, (x, z, y) => field(x, z, y) && wash(x, z, 24, 57) > 0.05)) {
    const r = R.range(0.4, 1.1);
    fallen(S, x, coast.floor(x, z) - 0.12, z, r * 1.4, r * 0.55, r, R.range(0, 6), R.pick(['dhShale', 'dhShalePale', 'dhShaleTan']), { square: 0.45, tilt: 0.2 });
  }

  /* ---- the channel ---- */
  const fleet = [
    /* two on the way (../fleet.js CLOSE), lifted over the shoulder ahead of whoever is on it */
    { kind: 'mark', x: -52, z: -4, yaw: 0.45, close: true },
    { kind: 'mark', x: 72, z: -108, yaw: 0.45, close: true },
    { kind: 'mark', x: 46, z: -250, yaw: 0.4 },
    { kind: 'mark', x: -20, z: -240, yaw: 1.1 },
    { kind: 'rib', x: 74, z: -232, yaw: 2.4, paint: 1 },
    { kind: 'rib', x: 18, z: -262, yaw: 1.7, paint: 0 },
    { kind: 'cruiser', x: 128, z: -318, yaw: 2.5, paint: 0 },
    { kind: 'ski', x: 44, z: -190, roam: { r: 24, speed: 5 } },
    { kind: 'ski', x: -40, z: -214, roam: { r: 20, speed: 5 } },
    { kind: 'ski', x: -190, z: 60, roam: { r: 30, speed: 6 } },
    { kind: 'sitter', x: -66, z: -170, yaw: 1.2, paint: 1 },
    { kind: 'sitter', x: -58, z: -181, yaw: 0.9, paint: 3 },
    { kind: 'sitter', x: -74, z: -186, yaw: 1.4, paint: 4 },
  ];
  for (let i = 0; i < (low ? 5 : 11); i += 1) {
    fleet.push({
      kind: 'gull', x: 60 + 26 * (i % 4) + R.range(-14, 14), z: -120 + i * 24, yaw: 0, paint: i % 2, fly: 13 + ((i * 7) % 11) * 2.6, roam: { r: R.range(16, 34), speed: R.range(6, 9) },
    });
  }

  const watch = [];
  for (let z = -90; z < 90; z += 14) {
    watch.push({ x: 20 - z * 0.7, z, hx: 0, hz: 0 });
  }
  /* the start pads are laid on what is solid, and grass is not */
  const spawn = {
    x: PAD.x - 2.6, y: coast.floor(PAD.x - 2.6, PAD.z), z: PAD.z, deg: 168,
  };
  B.hidden(spawn.x - 1.3, spawn.y - 0.3, spawn.z - 3.3, spawn.x + 1.3, spawn.y, spawn.z + 3.3, 'wall', 'pad');
  return {
    B, parts: B.P.list || B.P.parts || [], ground: coast, spawn, watch, people: B.people, fleet, draw: (kit) => S.draw(kit, low),
  };
}

const BANSHEE = {
  id: ID,
  name: 'Banshee Head',
  docId: SURF_SPOTS[ID],
  spot: SPOTS[ID],
  sky: SKY,
  real,
  place,
  look: LOOK,
  ribs: 2.3,
  rough: { face: 0.5, roll: 0.45 },
  horizon: skyline,
  air: { near: 700, far: 15000 },
  cull: 1500,
  /* the cloud comes in from the sea, low and flattened by the wind it is in */
  clouds: { turn: 0.73, flat: 0.72, lift: 46 },
  sea: {
    sky: { sunColor: 0xfff2cc, low: 0xaebabc, high: 0x54697a, mist: 0.06, near: 700, far: 14000 },
    ink: { deep: 0x0b2630, navy: 0x103d48, blue: 0x15545a, teal: 0x1f7064, green: 0x4c9c78, glow: 0xd4e8a4, foam: 0xf8f8ee, foamShade: 0x93a8b6, line: 0x08161e },
    bed: { dye: 0.32, surge: 0.95, edge: 1.4, foam: 0.6, bared: 1, shoal: 0x1c5650, shoalLit: 0x2f7c6c, coral: 0x26362a, floor: 0x567664 },
  },
  light: {
    points: [[178, 13, 22], [160, 9, 80], [240, 16, 60], [320, 23, 20]].map(([x, y, z]) => ({ x, y, z })), low: -4, high: 34, mist: 0.05,
  },
  cardLens: { eye: [50, 7, -90], at: [60, 9, 60] },
  attract: { at: [60, 26, -70], wide: 120, deep: 100 },
};

export const CARD_LENS = BANSHEE.cardLens;
export const buildMap = (shell, onProgress, options) => buildBreak(BANSHEE, shell, onProgress, options);
