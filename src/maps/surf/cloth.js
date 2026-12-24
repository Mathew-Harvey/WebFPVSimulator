/*
 * cloth.js: everything at a surf spot that is cloth and has a drawing on it:
 * the feather flags stood along an edge, the banners across a stand and the
 * roofs of the tents. They were flat blocks of one colour. Now each is cut
 * from one page drawn here, waves, suns, scales, boards and the spot's own
 * name, and the wind is in them.
 *
 *   new Cloth()
 *     feather(x, y, z, yaw, h, print)    a sail on a bent pole, its foot at y
 *     flag(x, y, z, yaw, w, h, print)    a square one, its hoist at (x, y, z)
 *     banner(a, b, y0, y1, print)        across from a to b, [x, z] each
 *     roof(corners, top, print)          a tent of two slopes or of four
 *   buildCloth(cloth, name, low)         { mesh, frame(seconds), dispose }
 *
 * FOR THE LATENCY RULE: all of a place's cloth is one draw, of a few hundred
 * to two thousand triangles, in the place of the blocks that were in the
 * ground's own meshes; one texture read a pixel, and the wind is a sum in the
 * vertex shader. The page is drawn once, under the loading screen.
 *
 * Render only: the solids of what these hang on are its place's own.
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

const TAU = Math.PI * 2;
/* The page, in its own pixels: two long banners, eight sails, four roofs. */
const W = 1024;
const H = 1280;
const LONG = 128;
const TALL = 640;
const ROOF = 256;
export const PRINTS = {
  name: [0, 0, W, LONG], waves: [0, LONG, W, LONG * 2],
  tentRed: [0, 1024], tentTeal: [1, 1024], tentSun: [2, 1024], tentNavy: [3, 1024],
};
for (const k of ['tentRed', 'tentTeal', 'tentSun', 'tentNavy']) {
  const [i, y] = PRINTS[k];
  PRINTS[k] = [i * ROOF, y, (i + 1) * ROOF, y + ROOF];
}
/* the eight sails, by number */
const SAIL = (i) => [(i % 8) * 128, LONG * 2, (i % 8) * 128 + 128, LONG * 2 + TALL];

const INK = '#1d1a2b';
const CREAM = '#fff4dc';
const RED = '#e8432f';
const GOLD = '#ffc52e';
const TEAL = '#12a5a0';
const SEA = '#1f6fd6';
const NAVY = '#1c2f6b';
const PINK = '#ff7fa8';

/* ------------------------------------------------------------------ */
/* The drawings                                                        */
/* ------------------------------------------------------------------ */

/* A breaking wave, its lip thrown to the right: `s` high, its foot at (x, y). */
function wave(g, x, y, s, body, foam) {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-110, 0);
  g.bezierCurveTo(-70, -20, -52, -98, 14, -100);
  g.bezierCurveTo(66, -100, 86, -62, 74, -34);
  g.bezierCurveTo(62, -58, 34, -62, 18, -44);
  g.bezierCurveTo(2, -26, 22, -4, 90, 0);
  g.closePath();
  g.fillStyle = body;
  g.strokeStyle = INK;
  g.lineWidth = 7;
  g.stroke();
  g.fill();
  /* the claws of its lip, and the light down its back */
  g.fillStyle = foam;
  g.beginPath();
  g.moveTo(-34, -72);
  g.bezierCurveTo(-8, -96, 40, -104, 66, -78);
  for (const [px, py, qx, qy] of [[86, -64, 78, -30], [70, -52, 60, -46], [54, -66, 44, -48], [36, -70, 24, -54], [18, -74, -2, -60]]) {
    g.lineTo(px, py);
    g.lineTo(qx, qy);
  }
  g.closePath();
  g.fill();
  g.strokeStyle = foam;
  g.lineWidth = 6;
  for (const k of [0, 1, 2]) {
    g.beginPath();
    g.moveTo(-78 + k * 17, -10);
    g.bezierCurveTo(-58 + k * 15, -24, -46 + k * 12, -50, -30 + k * 9, -60 + k * 9);
    g.stroke();
  }
  g.restore();
}

/* The sun with its rays out to the edges of the cell. */
function rays(g, x, y, r, w, h, a, b, disc) {
  g.fillStyle = a;
  g.fillRect(0, 0, w, h);
  g.fillStyle = b;
  const n = 14;
  for (let i = 0; i < n; i += 1) {
    const t = (i / n) * TAU;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(t) * 2000, y + Math.sin(t) * 2000);
    g.lineTo(x + Math.cos(t + TAU / n / 2) * 2000, y + Math.sin(t + TAU / n / 2) * 2000);
    g.fill();
  }
  g.fillStyle = disc;
  g.strokeStyle = INK;
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.stroke();
  g.fill();
}

/* Fish scales, as the sea is drawn on a print: rounds in rounds. */
function scales(g, w, h, r, a, b, c) {
  g.fillStyle = a;
  g.fillRect(0, 0, w, h);
  for (let j = -1, y = 0; y < h + r * 2; j += 1, y += r * 0.5) {
    for (let x = (j & 1) * r - r; x < w + r * 2; x += r * 2) {
      for (const [k, m] of [[1, INK], [0.92, a], [0.7, b], [0.52, a], [0.32, c]]) {
        g.fillStyle = m;
        g.beginPath();
        g.arc(x, y, r * k, 0, TAU);
        g.fill();
      }
    }
  }
}

function flower(g, x, y, r, m, heart, turn = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.strokeStyle = INK;
  g.lineWidth = r * 0.1;
  g.fillStyle = m;
  for (const pass of [0, 1]) {
    for (let i = 0; i < 5; i += 1) {
      g.save();
      g.rotate((i / 5) * TAU);
      g.beginPath();
      g.ellipse(r * 0.56, 0, r * 0.5, r * 0.34, 0, 0, TAU);
      if (pass) {
        g.fill();
      } else {
        g.stroke();
      }
      g.restore();
    }
  }
  g.fillStyle = heart;
  g.beginPath();
  g.arc(0, 0, r * 0.22, 0, TAU);
  g.fill();
  g.restore();
}

function board(g, x, y, l, w, turn, m, stripe) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.beginPath();
  g.moveTo(0, -l / 2);
  g.bezierCurveTo(w * 0.7, -l * 0.28, w * 0.62, l * 0.3, w * 0.24, l / 2);
  g.lineTo(-w * 0.24, l / 2);
  g.bezierCurveTo(-w * 0.62, l * 0.3, -w * 0.7, -l * 0.28, 0, -l / 2);
  g.closePath();
  g.fillStyle = m;
  g.strokeStyle = INK;
  g.lineWidth = 6;
  g.stroke();
  g.fill();
  g.clip();
  g.fillStyle = stripe;
  g.fillRect(-w, -l * 0.18, w * 2, l * 0.1);
  g.fillRect(-w * 0.04, -l, w * 0.08, l * 2);
  g.restore();
}

/* Words in heavy leaning capitals with ink round them, to fit a width. */
function words(g, text, x, y, size, most, m) {
  let px = size;
  const set = () => {
    g.font = `italic 900 ${px}px Inter, "Arial Black", system-ui, sans-serif`;
  };
  set();
  const w = g.measureText(text).width;
  if (w > most) {
    px *= most / w;
    set();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  g.lineWidth = px * 0.2;
  g.strokeText(text, x + px * 0.05, y + px * 0.07);
  g.strokeText(text, x, y);
  g.fillStyle = m;
  g.fillText(text, x, y);
}

function page(name, low) {
  const K = low ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = W * K;
  canvas.height = H * K;
  const g = canvas.getContext('2d');
  g.scale(K, K);
  const cell = ([x0, y0, x1, y1], draw) => {
    g.save();
    g.beginPath();
    g.rect(x0, y0, x1 - x0, y1 - y0);
    g.clip();
    g.translate(x0, y0);
    draw(x1 - x0, y1 - y0);
    g.restore();
  };
  const text = String(name || '').toUpperCase();

  cell(PRINTS.name, (w, h) => {
    rays(g, w / 2, h * 1.5, h * 0.9, w, h, NAVY, '#27438f', GOLD);
    g.fillStyle = TEAL;
    g.fillRect(0, h - 12, w, 12);
    for (const x of [96, 232, w - 232, w - 96]) {
      wave(g, x, h - 8, 92, SEA, CREAM);
    }
    words(g, text, w / 2, h * 0.5, 84, w - 620, CREAM);
  });
  cell(PRINTS.waves, (w, h) => {
    rays(g, w / 2, h, h * 0.62, w, h, GOLD, '#ffd968', RED);
    for (let i = 0; i < 9; i += 1) {
      if (i !== 4) {
        wave(g, 64 + i * 114, h - 2, i % 2 ? 78 : 100, i % 2 ? TEAL : SEA, CREAM);
      }
    }
    g.fillStyle = NAVY;
    g.fillRect(0, h - 10, w, 10);
  });

  const down = (w, h, m) => {
    /* the spot's name down a sail, read with the head on one side */
    g.save();
    g.translate(w * 0.42, h * 0.54);
    g.rotate(-Math.PI / 2);
    words(g, text, 0, 0, 84, h * 0.66, m);
    g.restore();
  };
  [
    (w, h) => {
      g.fillStyle = RED;
      g.fillRect(0, 0, w, h);
      down(w, h, CREAM);
      wave(g, w * 0.5, h - 6, 88, NAVY, CREAM);
    },
    (w, h) => {
      rays(g, w * 0.45, h * 0.3, 40, w, h, GOLD, '#ffdd6e', RED);
      wave(g, w * 0.46, h - 60, 112, SEA, CREAM);
      g.fillStyle = NAVY;
      g.fillRect(0, h - 62, w, 62);
    },
    (w, h) => {
      scales(g, w, h, 34, TEAL, CREAM, SEA);
    },
    (w, h) => {
      g.fillStyle = CREAM;
      g.fillRect(0, 0, w, h);
      board(g, w * 0.42, h * 0.27, 210, 70, 0.12, RED, CREAM);
      board(g, w * 0.44, h * 0.62, 210, 70, -0.1, SEA, GOLD);
      g.fillStyle = RED;
      g.fillRect(0, h - 70, w, 34);
    },
    (w, h) => {
      g.fillStyle = NAVY;
      g.fillRect(0, 0, w, h);
      down(w, h, GOLD);
      g.fillStyle = TEAL;
      g.fillRect(0, h - 56, w, 56);
      wave(g, w * 0.5, h - 30, 80, SEA, CREAM);
    },
    (w, h) => {
      rays(g, w * 0.45, h * 0.62, 46, w, h, '#ff8a2a', '#ffa850', CREAM);
      g.fillStyle = INK;
      for (let i = 0; i < 3; i += 1) {
        g.fillRect(0, h * 0.2 + i * 26, w, 12);
      }
    },
    (w, h) => {
      g.fillStyle = PINK;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 7; i += 1) {
        flower(g, i % 2 ? w * 0.72 : w * 0.24, h * (0.1 + i * 0.135), 40, i % 3 ? CREAM : GOLD, RED, i * 1.3);
      }
    },
    (w, h) => {
      const r = 32;
      for (let j = 0; j * r < h; j += 1) {
        for (let i = 0; i * r < w; i += 1) {
          g.fillStyle = (i + j) % 2 ? CREAM : INK;
          g.fillRect(i * r, j * r, r, r);
        }
      }
      g.fillStyle = RED;
      g.fillRect(0, h * 0.3, w, h * 0.34);
      wave(g, w * 0.46, h * 0.6, 104, NAVY, CREAM);
    },
  ].forEach((draw, i) => cell(SAIL(i), draw));

  /* A TENT'S ROOF: stripes from the ridge down, and a hem of waves. Up the
   * page is up the roof; the hem is the last eighth. */
  for (const [k, a, b, c] of [['tentRed', RED, CREAM, NAVY], ['tentTeal', CREAM, TEAL, NAVY], ['tentSun', GOLD, CREAM, RED], ['tentNavy', SEA, CREAM, RED]]) {
    cell(PRINTS[k], (w, h) => {
      const n = 8;
      for (let i = 0; i < n; i += 1) {
        g.fillStyle = i % 2 ? b : a;
        g.fillRect((i * w) / n, 0, w / n + 1, h);
      }
      const y = h * 0.875;
      g.fillStyle = c;
      g.fillRect(0, y - 5, w, 6);
      /* scallops along the foot of it, in the other of its two colours */
      g.fillStyle = c;
      for (let i = 0; i < n; i += 1) {
        g.beginPath();
        g.arc(((i + 0.5) * w) / n, h + 2, w / n / 3.4, 0, TAU);
        g.fill();
      }
    });
  }
  return canvas;
}

/* ------------------------------------------------------------------ */
/* The cutting                                                         */
/* ------------------------------------------------------------------ */

/* A sail's outline: how wide it is at so far up it. */
const CUT = [[0, 0.62], [0.1, 0.78], [0.3, 0.9], [0.55, 0.98], [0.78, 0.94], [0.9, 0.74], [0.97, 0.44], [1, 0.12]];

export class Cloth {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    /* how far the wind moves a corner, and where in its breath */
    this.blow = [];
    this.idx = [];
  }

  put(p, n, u, v, [x0, y0, x1, y1], much = 0, when = 0, way = [0, 0]) {
    const l = (this.back ? -1 : 1) * (Math.hypot(...n) || 1);
    this.pos.push(...p);
    this.nor.push(n[0] / l, n[1] / l, n[2] / l);
    if (this.back) {
      u = 1 - u;
    }
    /* half a pixel inside, or the next print bleeds in */
    this.uv.push((x0 + 2 + (x1 - x0 - 4) * u) / W, 1 - (y1 - 2 - (y1 - y0 - 4) * v) / H);
    this.blow.push(much * way[0], much * way[1], when);
    return this.pos.length / 3 - 1;
  }

  /* Both sides of it, each its own picture: a name is read from the back of a
   * flag as well as from the front. */
  grid(nu, nv, at) {
    this.side(nu, nv, at);
    this.back = true;
    this.side(nu, nv, at);
    this.back = false;
  }

  /* Three corners, the way round that faces where their face does. */
  face(a, b, c) {
    const [P, N] = [this.pos, this.nor];
    const d = (i, j, k) => P[i * 3 + k] - P[j * 3 + k];
    const [ux, uy, uz, vx, vy, vz] = [d(b, a, 0), d(b, a, 1), d(b, a, 2), d(c, a, 0), d(c, a, 1), d(c, a, 2)];
    const w = (uy * vz - uz * vy) * N[a * 3] + (uz * vx - ux * vz) * N[a * 3 + 1] + (ux * vy - uy * vx) * N[a * 3 + 2];
    this.idx.push(a, w >= 0 ? b : c, w >= 0 ? c : b);
  }

  side(nu, nv, at) {
    const from = this.pos.length / 3;
    for (let j = 0; j <= nv; j += 1) {
      for (let i = 0; i <= nu; i += 1) {
        at(i / nu, j / nv, j);
      }
    }
    for (let j = 0; j < nv; j += 1) {
      for (let i = 0; i < nu; i += 1) {
        const a = from + j * (nu + 1) + i;
        const b = a + nu + 1;
        this.face(a, a + 1, b);
        this.face(b, a + 1, b + 1);
      }
    }
  }

  feather(x, y, z, yaw, h, print, from = 0.22) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const cell = SAIL(print);
    const wide = h * 0.2;
    this.grid(2, CUT.length - 1, (u, v, j) => {
      const [t, k] = CUT[j];
      const r = 0.03 + u * wide * k;
      const p = [x + c * r, y + h * (from + (1 - from) * t), z + s * r];
      this.put(p, [-s + c * u * 0.4, 0.12, c + s * u * 0.4], u * k, t, cell, u * u * 0.16, t * 5 + x * 0.7, [-s, c]);
    });
  }

  flag(x, y, z, yaw, w, h, print) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const cell = Array.isArray(print) ? print : SAIL(print);
    this.grid(5, 2, (u, v) => {
      this.put([x + c * w * u, y + h * v - u * u * h * 0.12, z + s * w * u], [-s, 0.1, c], u, v, cell, u * 0.2, u * 4.2 + x * 0.7, [-s, c]);
    });
  }

  /* It faces whoever has `a` on their left. */
  banner(a, b, y0, y1, print = PRINTS.name) {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const n = [-dz, 0, dx];
    const l = Math.hypot(dx, dz);
    /* as much of the print as is that shape, from its middle */
    const [x0, p0, x1, p1] = print;
    const k = Math.min(1, ((l / (y1 - y0)) * (p1 - p0)) / (x1 - x0));
    const m = (x0 + x1) / 2;
    const cell = [m - ((x1 - x0) / 2) * k, p0, m + ((x1 - x0) / 2) * k, p1];
    this.grid(Math.max(2, Math.round(l / 1.5)), 1, (u, v) => {
      this.put([a[0] + dx * u, y0 + (y1 - y0) * v, a[1] + dz * u], n, u, v, cell);
    });
  }

  /*
   * `corners` are the four of its foot in order, [x, y, z]; `top` is one point
   * for a tent of four slopes or two, over the first side and the third, for a
   * ridge. The hem hangs `hem` under the foot.
   */
  roof(corners, top, print = 'tentRed', hem = 0.32) {
    const cell = PRINTS[print];
    const ridge = Array.isArray(top[0]);
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = [corners[i], corners[(i + 1) % 4]];
      const [n0, n1] = [b[2] - a[2], a[0] - b[0]];
      const mid = corners.reduce((q, p) => [q[0] + p[0] / 4, q[1] + p[2] / 4], [0, 0]);
      const way = n0 * ((a[0] + b[0]) / 2 - mid[0]) + n1 * ((a[2] + b[2]) / 2 - mid[1]) > 0 ? 1 : -1;
      const n = [n0 * way, Math.hypot(n0, n1) * 0.9, n1 * way];
      const flat = [n0 * way, 0.1, n1 * way];
      /* the hem, on every side */
      this.grid(4, 1, (u, v) => {
        const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - hem * (1 - v), a[2] + (b[2] - a[2]) * u];
        this.put(p, flat, u, v * 0.125, cell, (1 - v) * 0.05, u * 9 + a[0], [flat[0] / Math.hypot(n0, n1), flat[2] / Math.hypot(n0, n1)]);
      });
      if (ridge && i % 2 === 0) {
        /* the end of a ridge: a gable */
        const t = top[i / 2];
        for (const back of [false, true]) {
          this.back = back;
          this.face(this.put(a, flat, 0, 0.13, cell), this.put(b, flat, 1, 0.13, cell), this.put(t, flat, 0.5, 0.6, cell));
        }
        this.back = false;
        continue;
      }
      const [c, d] = ridge ? (i === 1 ? [top[0], top[1]] : [top[1], top[0]]) : [top, top];
      /* the cloth sags between its edges */
      this.grid(4, 3, (u, v) => {
        const sag = ridge ? 0.09 * Math.sin(Math.PI * v) : 0.16 * Math.sin(Math.PI * v);
        const p = [0, 1, 2].map((k) => {
          const lo = a[k] + (b[k] - a[k]) * u;
          return lo + (c[k] + (d[k] - c[k]) * u - lo) * v;
        });
        p[1] -= sag;
        this.put(p, n, u, 0.13 + 0.86 * v, cell);
      });
    }
  }
}

export function buildCloth(cloth, name, low) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(cloth.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(cloth.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(cloth.uv, 2));
  g.setAttribute('aBlow', new THREE.Float32BufferAttribute(cloth.blow, 3));
  g.setIndex(cloth.idx);
  const map = new THREE.CanvasTexture(page(name, low));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = low ? 1 : 4;
  const time = { value: 0 };
  const mat = cel({
    color: 0xffffff, map, bands: 2, tint: 0x5c5680, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function surfCloth(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.uniforms.uClothT = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aBlow;\nuniform float uClothT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed.xz += aBlow.xy * ( 0.6 + sin( uClothT * 5.2 - aBlow.z ) + 0.4 * sin( uClothT * 8.7 - aBlow.z * 1.9 ) );`);
  };
  mat.customProgramCacheKey = () => 'surfCloth';
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'cloth';
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = !low;
  mesh.receiveShadow = true;
  g.computeBoundingSphere();
  return {
    mesh,
    frame(now) {
      time.value = now % 3600;
    },
    dispose() {
      g.dispose();
      map.dispose();
      mat.dispose();
    },
  };
}
