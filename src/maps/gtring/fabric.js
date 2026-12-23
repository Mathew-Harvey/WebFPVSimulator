/*
 * fabric.js: the meshes of what ./kit.js has said, and the surfaces they are
 * made of: sheet iron, tiles, concrete in panels, stone, a glass front, an
 * office's windows, seats in rows, planks, a garage's shutter, an awning, a
 * lake, wire, a big screen's picture, a crowd too far off to count.
 *
 * ONE MATERIAL AND ONE DRAW TO A SQUARE of the map, whatever stands in it:
 * every quad has its colour on its corners and says which layer of one
 * texture array it is cut from. The layers are drawn here, on a canvas, in
 * the house's own hand: big plain shapes with an ink line round them, worn
 * at the edges. Where a layer is a thing with a colour of its own (the dark
 * of a window, a screen's picture) its alpha says so, and there the paint of
 * the wall is left out; at night the same says where a light is on.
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
import { ring } from './course.js';
import { Frame, SPAN, SURFACE } from './kit.js';

const S = 256;
const INK = '#241f30';
const LAYERS = Object.keys(SURFACE).length;

/* A pen for one layer: `g` its paint, `m` the mask of what keeps its own
 * colour, both S across. */
function hand(g, m, seed0) {
  let seed = seed0;
  const r = (a = 1, b = null) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const u = seed / 4294967296;
    return b === null ? u * a : a + (b - a) * u;
  };
  const P = {
    r,
    fill(c) {
      g.fillStyle = c;
      g.fillRect(0, 0, S, S);
    },
    rect(x, y, w, h, c) {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    },
    keep(x, y, w, h, v = 255) {
      m.fillStyle = `rgb(${v},${v},${v})`;
      m.fillRect(x, y, w, h);
    },
    shape(pts, c, ink = 0) {
      g.beginPath();
      pts.forEach(([x, y]) => g.lineTo(x, y));
      g.closePath();
      g.fillStyle = c;
      g.fill();
      if (ink) {
        g.lineJoin = 'round';
        g.lineWidth = ink;
        g.strokeStyle = INK;
        g.stroke();
      }
    },
    /* weather: soft edged blots of a shade a little off, that wrap */
    blots(n, lo, hi, c, k) {
      for (let i = 0; i < n; i += 1) {
        const x = r(S);
        const y = r(S);
        const w = r(lo, hi);
        const h = w * r(0.35, 0.9);
        const a = [];
        for (let q = 0; q < 9; q += 1) {
          const t = (q / 9) * 6.283;
          const e = r(0.72, 1.18);
          a.push([Math.cos(t) * w * e, Math.sin(t) * h * e]);
        }
        g.fillStyle = c;
        g.globalAlpha = k * r(0.5, 1);
        for (const ox of [-S, 0, S]) {
          for (const oy of [-S, 0, S]) {
            g.beginPath();
            a.forEach(([p, q]) => g.lineTo(x + ox + p, y + oy + q));
            g.fill();
          }
        }
        g.globalAlpha = 1;
      }
    },
    /* rain down from a line: tapering, no two of a length */
    runs(n, y, long, c, k) {
      for (let i = 0; i < n; i += 1) {
        const x = r(S);
        const l = r(0.3, 1) * long;
        const w = r(1.5, 5);
        g.fillStyle = c;
        g.globalAlpha = k * r(0.4, 1);
        g.beginPath();
        g.moveTo(x - w, y);
        g.lineTo(x + w, y);
        g.lineTo(x + w * 0.2, y + l);
        g.fill();
        g.globalAlpha = 1;
      }
    },
    /* paint gone from an edge */
    chips(n, x0, y0, x1, y1, c) {
      for (let i = 0; i < n; i += 1) {
        const x = r(x0, x1);
        const y = r(y0, y1);
        const w = r(2, 8);
        P.shape([[x - w, y], [x - w * 0.2, y - w * 0.5], [x + w, y - w * 0.1], [x + w * 0.3, y + w * 0.5]], c);
      }
    },
  };
  return P;
}

/* Rows counted from the top, as a canvas has them; the reader turns it. */
const DRAWN = {
  plain(p) {
    p.fill('#f4f2ee');
    p.blots(9, 20, 62, '#d8d4d0', 0.5);
    p.blots(6, 14, 40, '#ffffff', 0.7);
    p.runs(9, 0, 120, '#c9c3c0', 0.45);
  },
  sheet(p) {
    p.fill('#eceae6');
    for (let x = 0; x < S; x += 32) {
      p.rect(x, 0, 11, S, '#ffffff');
      p.rect(x + 11, 0, 12, S, '#d9d5d2');
      p.rect(x + 23, 0, 5, S, '#aaa4a6');
      p.rect(x + 28, 0, 2, S, '#6b6470');
    }
    p.rect(0, 0, S, 3, '#7a7480');
    for (let x = 14; x < S; x += 32) {
      p.rect(x, 9, 4, 4, '#5b5562');
      p.rect(x, 137, 4, 4, '#5b5562');
    }
    p.runs(10, 12, 150, '#b3a49a', 0.5);
  },
  tile(p) {
    p.fill('#ded9d6');
    for (let j = 0; j < 8; j += 1) {
      const y = j * 32;
      for (let i = 0; i < 8; i += 1) {
        const x = i * 32 + (j % 2) * 16;
        const v = p.r(0.86, 1);
        const c = `rgb(${Math.round(255 * v)},${Math.round(251 * v)},${Math.round(247 * v)})`;
        for (const o of [0, -S]) {
          p.shape([[x + o + 1, y], [x + o + 31, y], [x + o + 31, y + 22], [x + o + 16, y + 30], [x + o + 1, y + 22]], c);
        }
      }
      p.rect(0, y, S, 5, '#8b8490');
      p.rect(0, y + 5, S, 4, '#bdb6b8');
    }
    p.blots(5, 18, 44, '#b8b0b2', 0.35);
  },
  panel(p) {
    p.fill('#efece7');
    p.blots(10, 20, 60, '#d5cfca', 0.55);
    p.runs(16, 4, 130, '#b9b0ae', 0.5);
    p.runs(9, 130, 90, '#c4bcb8', 0.45);
    for (const x of [0, 128]) {
      p.rect(x, 0, 3, S, '#6d6671');
      p.rect(x + 3, 0, 3, S, '#ffffff');
    }
    p.rect(0, 0, S, 3, '#6d6671');
    p.rect(0, 128, S, 2, '#8f8890');
    for (const x of [16, 112, 144, 240]) {
      for (const y of [16, 110, 146, 238]) {
        p.rect(x - 2, y - 2, 5, 5, '#8f8890');
      }
    }
    p.chips(8, 0, 0, S, 8, '#c8b9a8');
  },
  stone(p) {
    p.fill('#8a828a');
    let y = 0;
    const rows = [38, 46, 40, 48, 42, 42];
    rows.forEach((h, j) => {
      let x = -p.r(10, 60);
      const first = x;
      while (x < S + first + 1) {
        const w = p.r(44, 84);
        const v = p.r(0.8, 1);
        const c = `rgb(${Math.round(252 * v)},${Math.round(246 * v)},${Math.round(238 * v)})`;
        for (const o of [0, S]) {
          p.shape([[x + o + 4, y + 3], [x + o + w - 3, y + 2], [x + o + w - 2, y + h - 5], [x + o + w - 7, y + h - 2], [x + o + 3, y + h - 3]], c);
          p.shape([[x + o + 4, y + h - 9], [x + o + w - 3, y + h - 10], [x + o + w - 3, y + h - 3], [x + o + 3, y + h - 3]], `rgb(${Math.round(196 * v)},${Math.round(186 * v)},${Math.round(186 * v)})`);
        }
        x += w;
      }
      y += h;
      void j;
    });
  },
  /* a front of glass: bars, and the sky in slices across the panes */
  glass(p) {
    p.fill('#f4f2ee');
    const w = S / 4;
    const h = S / 2;
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = i * w;
        const y = j * h;
        const k = p.r();
        p.rect(x + 3, y + 4, w - 6, h - 8, k < 0.3 ? '#27466f' : (k < 0.66 ? '#33608f' : '#2c5480'));
        p.keep(x + 3, y + 4, w - 6, h - 8);
        const a = p.r(0.2, 0.7) * h;
        p.shape([[x + 3, y + a], [x + w - 3, y + a - 34], [x + w - 3, y + a - 8], [x + 3, y + a + 26]], '#8fc0e0');
        p.shape([[x + 3, y + a + 36], [x + w - 3, y + a + 2], [x + w - 3, y + a + 10], [x + 3, y + a + 44]], '#6ba0cc');
        p.rect(x + 3, y + 4, w - 6, 6, '#16233f');
      }
    }
  },
  /* a wall with a row of windows in it, a storey high */
  office(p) {
    p.fill('#f2efea');
    p.blots(6, 18, 50, '#dcd6d2', 0.5);
    for (let j = 0; j < 2; j += 1) {
      const y = j * 128;
      p.rect(0, y + 124, S, 4, '#a79fa2');
      for (let i = 0; i < 2; i += 1) {
        const x = i * 128 + 14;
        p.rect(x - 4, y + 26, 108, 70, INK);
        const k = p.r();
        p.rect(x, y + 30, 100, 62, k < 0.5 ? '#223a5e' : '#2a4870');
        p.keep(x, y + 30, 100, 62);
        p.shape([[x, y + 74], [x + 100, y + 40], [x + 100, y + 54], [x, y + 90]], '#6f9fc4');
        if (p.r() < 0.5) {
          p.rect(x, y + 30, 100, p.r(10, 26), '#b9b3ac');
        }
        p.rect(x + 48, y + 30, 5, 62, '#e9e5de');
        p.rect(x - 8, y + 94, 116, 7, '#ffffff');
        p.rect(x - 8, y + 101, 116, 4, '#8e868c');
      }
      p.runs(5, y + 105, 20, '#a89f9e', 0.6);
    }
  },
  /* the backs of a row of seats, five to the span */
  seats(p) {
    p.fill('#6f6874');
    const w = S / 5;
    for (let i = 0; i < 5; i += 1) {
      const x = i * w;
      p.shape([[x + 5, S], [x + 5, 60], [x + 14, 26], [x + w - 14, 26], [x + w - 5, 60], [x + w - 5, S]], '#ffffff', 7);
      p.rect(x + 13, 70, w - 26, 14, '#c9c2c4');
      p.rect(x + 9, 178, w - 18, S - 178, '#d3cdcd');
    }
  },
  boards(p) {
    p.fill('#e9e2d8');
    for (let i = 0; i < 8; i += 1) {
      const v = p.r(0.84, 1);
      p.rect(i * 32, 0, 31, S, `rgb(${Math.round(255 * v)},${Math.round(248 * v)},${Math.round(238 * v)})`);
      p.rect(i * 32 + 29, 0, 3, S, '#6a5f66');
      const y = p.r(30, 220);
      p.rect(i * 32 + 13, y, 5, 9, '#a08f86');
      p.rect(i * 32 + 6, y + 40, 3, p.r(20, 80), '#c9bdb0');
    }
    p.runs(8, 0, 100, '#b3a79c', 0.4);
  },
  shutter(p) {
    p.fill('#f2f0ec');
    for (let y = 0; y < S; y += 32) {
      p.rect(0, y, S, 9, '#ffffff');
      p.rect(0, y + 20, S, 8, '#cfcac9');
      p.rect(0, y + 28, S, 4, '#77707b');
    }
    p.blots(5, 16, 44, '#c9c2c0', 0.4);
    p.chips(7, 0, 200, S, S, '#a09690');
  },
  awning(p) {
    p.fill('#ffffff');
    p.rect(0, 0, S / 2, S, '#ffffff');
    p.rect(S / 2, 0, S / 2, S, '#b7b0b6');
    p.rect(0, 0, 4, S, '#7b7480');
    p.rect(S / 2, 0, 4, S, '#7b7480');
  },
  water(p) {
    p.fill('#cfe3ea');
    for (let i = 0; i < 26; i += 1) {
      const x = p.r(S);
      const y = p.r(S);
      const w = p.r(22, 70);
      const c = p.r() < 0.5 ? '#ffffff' : '#9cc3d2';
      for (const o of [0, -S]) {
        p.shape([[x + o - w, y], [x + o - w * 0.3, y - 5], [x + o + w * 0.5, y - 3], [x + o + w, y + 1], [x + o + w * 0.2, y + 4]], c);
      }
    }
  },
  /* chain link, or a scaffold's net, seen against what is behind it */
  mesh(p) {
    p.fill('#a7a2aa');
    for (let i = -8; i < 16; i += 1) {
      const x = i * 32;
      p.shape([[x, 0], [x + 7, 0], [x + S + 7, S], [x + S, S]], '#ffffff');
      p.shape([[x + S, 0], [x + S + 7, 0], [x + 7, S], [x, S]], '#e6e2e2');
    }
  },
  /* the big screen: the leader, and what lap it is */
  show(p) {
    p.fill('#152247');
    p.keep(0, 0, S, S);
    for (let i = 0; i < 9; i += 1) {
      const a = -0.5 + i * 0.16;
      p.shape([[-20, 210], [280, 210 - 300 * a], [280, 190 - 300 * a]], i % 2 ? '#24407e' : '#1d3268');
    }
    /* a low wide car, nose to us */
    p.shape([[36, 176], [44, 126], [84, 116], [104, 78], [160, 78], [180, 116], [216, 126], [224, 176]], '#e2452f', 6);
    p.shape([[92, 114], [108, 86], [156, 86], [172, 114]], '#20304e', 4);
    p.shape([[50, 134], [86, 128], [80, 146], [52, 150]], '#fff3c8', 4);
    p.shape([[210, 134], [174, 128], [180, 146], [208, 150]], '#fff3c8', 4);
    p.shape([[96, 144], [164, 144], [170, 170], [90, 170]], '#1a1826', 3);
    p.rect(40, 176, 34, 18, '#15131d');
    p.rect(186, 176, 34, 18, '#15131d');
    p.shape([[60, 72], [200, 72], [196, 62], [64, 62]], '#1a1826');
    p.rect(0, 206, S, 50, '#f4b92f');
    p.shape([[0, 206], [96, 206], [76, 256], [0, 256]], '#d9372f');
    p.text('P1', 36, 234, 38, '#fff8ea');
    p.text('SHIDEN', 170, 234, 36, '#241f30');
    p.text('LAP 3', 56, 28, 30, '#fff8ea');
  },
  times(p) {
    p.fill('#101a36');
    p.keep(0, 0, S, S);
    const rows = [['1', 'TENGU', '#d9372f'], ['2', 'SHIDEN', '#7d5be0'], ['3', 'OKAMI', '#cfd8e2'], ['4', 'RAIKO', '#f4b92f'], ['5', 'TENGU', '#d9372f'], ['6', 'OKAMI', '#cfd8e2'], ['7', 'RAIKO', '#f4b92f']];
    rows.forEach(([n, t, c], i) => {
      const y = 8 + i * 35;
      p.rect(8, y, S - 16, 30, i % 2 ? '#1c2b58' : '#233468');
      p.rect(8, y, 36, 30, c);
      p.text(n, 26, y + 17, 24, '#15131d');
      p.text(t, 112, y + 17, 23, '#fff8ea');
      p.text(i ? `+${(i * 1.7 + 0.3).toFixed(1)}` : 'LAP 3', 212, y + 17, 21, '#ffd976');
    });
  },
  /* a bulb, a tube, a flood lamp: its own colour, and after dark it is lit */
  lamp(p) {
    p.fill('#ffffff');
  },
  /* the far side of a full stand */
  crowd(p) {
    p.fill('#5c5563');
    const C = ['#d6342c', '#f3efe6', '#1f2a5c', '#2f7f68', '#f2b632', '#e88bb0', '#4a86c8', '#3a3442', '#f08a3c'];
    const K = ['#f2c49b', '#e3a97c', '#c98a5e', '#8f5a3c'];
    p.keep(0, 0, S, S);
    for (let j = 0; j < 10; j += 1) {
      const y = j * 25.6;
      p.rect(0, y + 20, S, 6, '#8a8390');
      for (let i = 0; i < 16; i += 1) {
        if (p.r() < 0.16) {
          continue;
        }
        const x = i * 16 + 8 + (j % 2) * 8 + p.r(-1.5, 1.5);
        const c = C[Math.floor(p.r(C.length))];
        const k = K[Math.floor(p.r(K.length))];
        const up = p.r() < 0.2;
        p.shape([[x - 6, y + 22], [x - 5, y + 11], [x + 5, y + 11], [x + 6, y + 22]], c, 1.5);
        p.shape([[x - 3.4, y + 9], [x - 3, y + 3], [x + 3, y + 3], [x + 3.4, y + 9]], k, 1.5);
        p.rect(x - 3.6, y + 1.5, 7.2, 3.4, INK);
        if (up) {
          p.rect(x - 8, y + 1, 3, 11, k);
          p.rect(x + 5, y + 1, 3, 11, k);
        }
      }
    }
  },
};

function drawn(anisotropy) {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    return c.getContext('2d', { willReadFrequently: true });
  };
  const g = make();
  const m = make();
  const data = new Uint8Array(S * S * LAYERS * 4);
  for (const [name, layer] of Object.entries(SURFACE)) {
    m.fillStyle = '#000';
    m.fillRect(0, 0, S, S);
    const p = hand(g, m, 5003 + layer * 701);
    p.text = (t, x, y, size, c) => {
      g.font = `italic 900 ${size}px Inter, "Arial Black", Arial, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = c;
      g.fillText(t, x, y);
    };
    DRAWN[name](p);
    const a = g.getImageData(0, 0, S, S).data;
    const b = m.getImageData(0, 0, S, S).data;
    /* a canvas runs down the page and a wall runs up */
    for (let y = 0; y < S; y += 1) {
      let to = (layer * S * S + (S - 1 - y) * S) * 4;
      let from = y * S * 4;
      for (let x = 0; x < S; x += 1) {
        data[to] = a[from];
        data[to + 1] = a[from + 1];
        data[to + 2] = a[from + 2];
        data[to + 3] = b[from];
        to += 4;
        from += 4;
      }
    }
  }
  const t = new THREE.DataArrayTexture(data, S, S, LAYERS);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/* What is said of a square's quads, and what they come to. */
const heap = (fine) => ({ pos: [], nor: [], col: [], uv: [], idx: [], n: 0, fine });
const hues = new Map();
function hue(hex) {
  let h = hues.get(hex);
  if (!h) {
    const c = new THREE.Color(hex);
    h = [c.r, c.g, c.b];
    hues.set(hex, h);
  }
  return h;
}
function lay(b, q) {
  const [A, B, C, D] = q.p;
  /* the way it faces is off its two diagonals, so a corner pinched to a
   * point still has one */
  const e = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
  const f = [D[0] - B[0], D[1] - B[1], D[2] - B[2]];
  let nx = e[1] * f[2] - e[2] * f[1];
  let ny = e[2] * f[0] - e[0] * f[2];
  let nz = e[0] * f[1] - e[1] * f[0];
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l;
  ny /= l;
  nz /= l;
  const [cr, cg, cb] = hue(q.c);
  const m = SPAN[q.k] ? 1 / SPAN[q.k] : 1;
  for (let i = 0; i < 4; i += 1) {
    b.pos.push(...q.p[i]);
    b.nor.push(nx, ny, nz);
    b.col.push(cr, cg, cb);
    b.uv.push(q.uv[i * 2] * m, q.uv[i * 2 + 1] * m, q.k);
  }
  b.idx.push(b.n, b.n + 1, b.n + 2, b.n, b.n + 2, b.n + 3);
  b.n += 4;
}
function shapeOf(b) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  geo.setAttribute('gtFab', new THREE.Float32BufferAttribute(b.uv, 3));
  geo.setIndex(b.idx);
  geo.computeBoundingSphere();
  return geo;
}

/*
 * `list` is B.fab. Returns { meshes, near (those that are dressing), night
 * (a uniform: how many windows have a light on, nought to one), dispose }.
 */
export function fabricMeshes(list, cel, { low, anisotropy }) {
  const size = ring().length > 9000 ? 300 : 175;
  const bins = new Map();
  for (const q of list) {
    if (low && q.fine) {
      continue;
    }
    const x = (q.p[0][0] + q.p[2][0]) / 2;
    const z = (q.p[0][2] + q.p[2][2]) / 2;
    const w = q.fine ? 90 : size;
    const key = `${q.fine ? 'n' : ''}${Math.floor((x + 700) / w)},${Math.floor((z + 525) / w)}`;
    let b = bins.get(key);
    if (!b) {
      b = heap(q.fine);
      bins.set(key, b);
    }
    lay(b, q);
  }
  const tex = drawn(anisotropy);
  const night = { value: 0 };
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x524d70, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function gtFab(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.uniforms.uFab = { value: tex };
    shader.uniforms.uFabNight = night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 gtFab;\nvarying vec2 vFab;\nflat varying float vFabK;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFab = gtFab.xy;\n  vFabK = gtFab.z;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray uFab;\nuniform float uFabNight;\nvarying vec2 vFab;\nflat varying float vFabK;\nvec4 gtOf;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  gtOf = texture( uFab, vec3( vFab, vFabK ) );
  gtOf.rgb *= gtOf.rgb;
  diffuseColor.rgb = mix( diffuseColor.rgb * gtOf.rgb, gtOf.rgb, gtOf.a );`)
      .replace('#include <opaque_fragment>', `
  if ( vFabK > 12.5 && vFabK < 14.5 ) {
    outgoingLight = gtOf.rgb * 1.3;
  } else if ( vFabK > 15.5 ) {
    outgoingLight = mix( outgoingLight, diffuseColor.rgb * 2.4, uFabNight );
  } else if ( uFabNight > 0.0 && gtOf.a > 0.5 && vFabK < 6.5 ) {
    vec2 id = floor( vFab * vec2( vFabK < 5.5 ? 4.0 : 2.0, 2.0 ) );
    float on = step( fract( sin( dot( id, vec2( 12.99, 78.23 ) ) ) * 437.58 ), uFabNight * 0.55 );
    outgoingLight = mix( outgoingLight, vec3( 1.25, 0.82, 0.4 ) * ( 0.55 + 0.8 * gtOf.g ), on );
  }
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'gtFab';
  mat.name = 'fabric';
  const meshes = [];
  const near = [];
  for (const b of bins.values()) {
    const mesh = new THREE.Mesh(shapeOf(b), mat);
    mesh.name = b.fine ? 'fabric near' : 'fabric';
    mesh.castShadow = !low && !b.fine;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    meshes.push(mesh);
    if (b.fine) {
      near.push(mesh);
    }
  }
  return {
    meshes,
    near,
    night,
    material: mat,
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
      }
      tex.dispose();
      mat.dispose();
    },
  };
}

/* WHAT TURNS: the big wheel of a fair, one mesh in the material everything
 * else is in, once round in two minutes. `list` is B.moving, `draw` what
 * lays a wheel's quads into a frame of its own with its axle along x. */
export function turning(list, material, draw, low) {
  const wheels = list.map((w) => {
    const said = { fab: [] };
    draw(new Frame(said, 0, 0, 1, 0, 0), w.r);
    const b = heap(false);
    for (const q of said.fab) {
      lay(b, q);
    }
    const mesh = new THREE.Mesh(shapeOf(b), material);
    mesh.name = 'big wheel';
    mesh.castShadow = !low;
    mesh.receiveShadow = true;
    mesh.position.set(w.x, w.y, w.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(-w.hz, w.hx);
    return mesh;
  });
  return {
    meshes: wheels,
    frame(now) {
      for (const m of wheels) {
        m.rotation.x = (now / 120000) * Math.PI * 2;
      }
    },
    dispose() {
      for (const m of wheels) {
        m.geometry.dispose();
      }
    },
  };
}

/*
 * THE WHITE MOUNTAIN, alone on the horizon: a cone that steepens as it goes
 * up and has had its point taken off, snow in tongues down the gullies and
 * blue rock on the spurs between them, going pale where the haze of the
 * plain lies round its foot. Drawn as it would be with a brush: a side in
 * the sun, a side in shade with the spurs' own light on it, and one line
 * round it, thick at the lip and gone before the foot. `m` { a the way it
 * stands, across the ground, up how high it stands in the sky, degrees },
 * `r` how far off it is drawn, `sun` the light's [x, y, z]. Flat colours and
 * out of the fog, as the hills in front of it are (../built/index.js), and
 * it goes with the eye as they do.
 */
export function peakMesh(m, r, sun) {
  const high = Math.tan((m.up * Math.PI) / 180) * r;
  const wide = high * 2.9;
  const cx = Math.cos(m.a);
  const cz = Math.sin(m.a);
  /* the side of the sky the sun is on, as it is seen from here */
  const lit = -cz * sun[0] + cx * sun[2] > 0 ? 1 : -1;
  const pos = [];
  const col = [];
  const SNOW = [hue(0xffffff), hue(0xb7cbf2)];
  const ROCK = [hue(0x6f94d0), hue(0x4e72b4)];
  const FOOT = hue(0xa9c4e8);
  const INK = hue(0x2c4378);
  /* how high it is at `t` of its half width, one at the middle: a flat top
   * with a lip each side, and sides that lie down as they go out */
  const LIP = 0.062;
  const top = (t) => {
    const u = Math.max(0, Math.abs(t) - LIP) / (1 - LIP);
    const crater = Math.abs(t) < LIP ? 0.012 * Math.cos((t / LIP) * 9) - 0.012 : 0;
    return 0.86 * (1 - u) ** 2.35 + 0.14 * (1 - u) + crater + 0.006 * Math.sin(t * 61) * (1 - u) * Math.min(1, u * 9);
  };
  /* THE SPURS: lines down it from the lip, spreading, each with its own reach
   * of snow either side. [where at the foot, how far down the snow comes in
   * the gully before it, and on its own back] */
  const SPURS = [-0.94, -0.72, -0.55, -0.4, -0.27, -0.15, -0.05, 0.06, 0.17, 0.3, 0.43, 0.6, 0.78, 0.96];
  const DEEP = [0.5, 0.3, 0.42, 0.24, 0.36, 0.2, 0.34, 0.23, 0.38, 0.22, 0.34, 0.28, 0.44, 0.3, 0.5];
  const BACK = [0.62, 0.52, 0.6, 0.47, 0.56, 0.44, 0.52, 0.5, 0.42, 0.57, 0.46, 0.6, 0.5, 0.64];
  const at = ([t, y], near) => {
    /* on a ball round the eye and not on a board stood across it, which looks
     * the same and leaned out through the sky: Low, whose sky is a coarser
     * ball, had a scrap of snow for a mountain */
    const u = t * wide;
    const v = y * high - 4;
    const k = (r - near) / Math.sqrt(r * r + u * u + v * v);
    pos.push((cx * r - cz * u) * k, v * k, (cz * r + cx * u) * k);
  };
  const tri = (a, b, c, k) => {
    /* snow in front of the rock and the ink in front of both, by enough for
     * the coarsest depth there is out there */
    const near = k === INK ? 12 : (SNOW.includes(k) ? 6 : 0);
    at(a, near);
    at(b, near);
    at(c, near);
    for (const p of [a, b, c]) {
      /* the haze it stands in */
      const e = Math.max(0, Math.min(1, 1 - (p[1] - 0.02) / 0.34)) * (k === INK ? 0.9 : 1);
      col.push(k[0] + (FOOT[0] - k[0]) * e, k[1] + (FOOT[1] - k[1]) * e, k[2] + (FOOT[2] - k[2]) * e);
    }
  };
  const quad = (a, b, c, d, k) => {
    tri(a, b, c, k);
    tri(a, c, d, k);
  };
  /* where the ground of the picture is at `t` across and `y` up, pulled in
   * under the outline as a cone's lines are */
  const edge = (y) => {
    let a = 0;
    let b = 1;
    for (let i = 0; i < 22; i += 1) {
      const c = (a + b) / 2;
      if (top(c) > y) {
        a = c;
      } else {
        b = c;
      }
    }
    return a;
  };
  const ROWS = 20;
  const ys = [];
  for (let i = 0; i <= ROWS; i += 1) {
    ys.push(-0.12 + 1.12 * (i / ROWS));
  }
  const lines = [-1, ...SPURS, 1];
  const line = (k, y) => lines[k] * (y < 0 ? 1 - y * 6 : edge(Math.min(0.985, y))) + (k > 0 && k < lines.length - 1 ? 0.011 * Math.sin(y * 31 + k * 2.1) * (1 - y) : 0);
  /* the body, a gully at a time: rock all of it, the side toward the sun of
   * each spur bright and the other in shade */
  for (let k = 0; k + 1 < lines.length; k += 1) {
    const mid = (lines[k] + lines[k + 1]) / 2;
    const shady = lit * mid < 0.05;
    for (let i = 0; i < ROWS; i += 1) {
      const [y0, y1] = [ys[i], ys[i + 1]];
      const [a0, b0, a1, b1] = [line(k, y0), line(k + 1, y0), line(k, y1), line(k + 1, y1)];
      /* the fold of the gully is not in its middle: nearer the shady side */
      const f = lit > 0 ? 0.36 : 0.64;
      const [m0, m1] = [a0 + (b0 - a0) * f, a1 + (b1 - a1) * f];
      const one = lit > 0 ? 1 : 0;
      quad([a0, y0], [m0, y0], [m1, y1], [a1, y1], ROCK[shady ? 1 : 1 - one]);
      quad([m0, y0], [b0, y0], [b1, y1], [m1, y1], ROCK[shady ? 1 : one]);
    }
  }
  /* the snow over it, from the lip down to a line that goes in tongues */
  const snow = [];
  for (let k = 0; k + 1 < lines.length; k += 1) {
    const g = DEEP[k];
    const a = k === 0 ? 0.6 : BACK[k - 1];
    const b = k === lines.length - 2 ? 0.6 : BACK[k];
    const n = 8;
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const d = Math.abs(t - 0.5) * 2;
      const y = g + ((t < 0.5 ? a : b) - g) * d ** 1.5 + (i % 2 ? 0.02 : -0.02);
      const x = line(k, y) + (line(k + 1, y) - line(k, y)) * t;
      snow.push([x, y, k, t]);
    }
  }
  snow.push([line(lines.length - 1, 0.6), 0.6, lines.length - 2, 1]);
  for (let i = 0; i + 1 < snow.length; i += 1) {
    const [x0, y0, k0, t0] = snow[i];
    const [x1, y1, k1, t1] = snow[i + 1];
    const n = 8;
    const up = (k, t, y, x, q) => {
      const v = y + (0.988 - y) * q;
      const l = line(k, v);
      return [q === 0 ? x : l + (line(k + 1, v) - l) * t, v];
    };
    const mid = (lines[k0] + lines[k0 + 1]) / 2;
    const f = lit > 0 ? 0.36 : 0.64;
    const dark = lit * mid < 0.05 ? (lit > 0 ? t0 > f - 0.2 : t0 < f + 0.2) || lit * mid < -0.3 : (lit > 0 ? t0 < f - 0.1 : t0 > f + 0.1);
    for (let q = 0; q < n; q += 1) {
      quad(up(k0, t0, y0, x0, q / n), up(k0, k1 === k0 ? t1 : 1, y1, x1, q / n), up(k0, k1 === k0 ? t1 : 1, y1, x1, (q + 1) / n), up(k0, t0, y0, x0, (q + 1) / n), SNOW[dark ? 1 : 0]);
    }
  }
  /* the lip itself, over the straight edge the rows end in */
  for (let i = 0; i < 24; i += 1) {
    const t0 = -LIP * 1.25 + (2.5 * LIP * i) / 24;
    const t1 = -LIP * 1.25 + (2.5 * LIP * (i + 1)) / 24;
    quad([t0, 0.93], [t1, 0.93], [t1, top(t1)], [t0, top(t0)], SNOW[lit * (t0 + t1) > 0 ? 0 : 1]);
  }
  /* THE INK: round the outside, under the snow where it ends on the rock, and
   * a stroke down a few of the spurs */
  const stroke = (list, w) => {
    for (let i = 0; i + 1 < list.length; i += 1) {
      const [a, b] = [list[i], list[i + 1]];
      const dx = (b[0] - a[0]) * 2.9;
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const wa = w * a[2];
      const wb = w * b[2];
      const n = [(-dy / l) / 2.9, dx / l];
      quad([a[0] - n[0] * wa, a[1] - n[1] * wa], [b[0] - n[0] * wb, b[1] - n[1] * wb], [b[0] + n[0] * wb, b[1] + n[1] * wb], [a[0] + n[0] * wa, a[1] + n[1] * wa], INK);
    }
  };
  const rim = [];
  for (let i = 0; i <= 150; i += 1) {
    const t = -1 + (2 * i) / 150;
    rim.push([t, top(t), Math.max(0.1, Math.min(1, top(t) * 1.6))]);
  }
  stroke(rim, 0.0085);
  stroke(snow.map(([x, y], i) => [x, y, 0.35 + 0.65 * ((i * 7) % 5) / 4]), 0.0048);
  SPURS.forEach((_, k) => {
    if (k % 2 && k !== 7) {
      return;
    }
    const from = 0.93 - 0.06 * (k % 3);
    const to = BACK[k] + 0.07;
    stroke([0, 1, 2, 3, 4, 5].map((i) => {
      const y = from + ((to - from) * i) / 5;
      return [line(k + 1, y), y, Math.sin((Math.PI * (i + 0.4)) / 6)];
    }), 0.0046);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'mountain';
  mesh.renderOrder = -9;
  mesh.frustumCulled = false;
  return {
    mesh,
    /* as the far hills go from what they are by day to `now` */
    tone(day, now) {
      const a = hue(day);
      const b = hue(now);
      mat.color.setRGB(b[0] / a[0], b[1] / a[1], b[2] / a[2]);
    },
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}

/*
 * WHAT STANDS ON A HILL A MILE OFF. The air here takes anything of
 * ./kit.js's to nothing by then, and a castle is known by being seen from
 * there: so the same quads once more in two flat tones, half way to the
 * colour of the hills behind, and out of the fog as they are. It is shown
 * from 520 metres on and what it stands for hides behind it. `list` is those
 * quads, `day` the sky's own { hills, sun, sky, fog }.
 */
export function keepMesh(list, day) {
  const pos = [];
  const col = [];
  const air = hue(day.hills.near);
  /* its foot goes off into the mist, or it would end in a line */
  const mist = hue(day.sky.haze).map((v, i) => (v + hue(day.fog.color)[i]) / 2);
  const low = list.reduce((m, q) => Math.min(m, q.p[0][1]), Infinity);
  const [sx, sy, sz] = day.sun.at;
  const mid = [0, 0, 0];
  for (const q of list) {
    const [A, B, C, D] = q.p;
    const e = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const f = [D[0] - B[0], D[1] - B[1], D[2] - B[2]];
    const lit = (e[1] * f[2] - e[2] * f[1]) * sx + (e[2] * f[0] - e[0] * f[2]) * sy + (e[0] * f[1] - e[1] * f[0]) * sz > 0;
    const c = hue(q.c).map((v, i) => v * (lit ? 0.55 : 0.2) + air[i] * (lit ? 0.3 : 0.36));
    for (const P of [A, B, C, A, C, D]) {
      const k = Math.max(0, Math.min(1, 1.15 - (P[1] - low) / 78));
      pos.push(...P);
      col.push(...c.map((v, i) => v + (mist[i] - v) * k));
    }
    mid[0] += A[0] / list.length;
    mid[2] += A[2] / list.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'keep';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  let drawn = 1;
  return {
    mesh,
    from(x, y, z) {
      const d = Math.sqrt((x - mid[0]) * (x - mid[0]) + (z - mid[2]) * (z - mid[2]));
      mesh.visible = d > 520;
      /* the painted hills go with the eye and are never more than half a
       * mile off, so from further than that it was behind them: it is drawn
       * as much smaller as it is nearer, which is the same picture */
      const k = d > 700 ? 700 / d : 1;
      if (mesh.visible && k + drawn < 2) {
        drawn = k;
        mesh.matrix.makeScale(k, k, k).setPosition(x * (1 - k), y * (1 - k), z * (1 - k));
        mesh.matrixWorldNeedsUpdate = true;
      }
    },
    tone(was, now) {
      const a = hue(was);
      const b = hue(now);
      mat.color.setRGB(b[0] / a[0], b[1] / a[1], b[2] / a[2]);
    },
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}

/* The catch fences that are not square to the map: `list` is B.wire, each a
 * length from one post to the next [x, y, z, x, y, z, high]. Lines, so it is
 * seen through; one draw for the lap. */
export function wireMesh(list) {
  const pos = [];
  for (const [ax, ay, az, bx, by, bz, h] of list) {
    const l = Math.hypot(bx - ax, bz - az) || 1;
    /* the top of a fence leans over the road's side of it */
    for (let y = 1.15; y <= h; y += 0.44) {
      pos.push(ax, ay + y, az, bx, by + y, bz);
    }
    const n = Math.max(1, Math.round(l / 1.1));
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const z = az + (bz - az) * t;
      pos.push(x, y + 1, z, x, y + h, z);
    }
    const ox = ((bx - ax) / l) * 0.05;
    const oz = ((bz - az) / l) * 0.05;
    for (const o of [-1, 0, 1]) {
      pos.push(ax + ox * o, ay, az + oz * o, ax + ox * o, ay + h + 0.35, az + oz * o);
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

/* What ../downhill/windows.js takes a pane as, for one that looks along any
 * heading: made as if it looked south at nought, and `turnPanes` puts its
 * corners where it is. */
export function paneOf(p) {
  return {
    m: p.lit ? 'dhWindowLit' : 'dhWindow', f: { n: 'z', sign: 1, at: 0 }, d: 0, u0: -p.w / 2, u1: p.w / 2, y0: p.y, y1: p.y + p.h,
  };
}
export function turnPanes(mesh, from, list) {
  const P = mesh.geometry.attributes.position;
  const N = mesh.geometry.attributes.normal;
  list.forEach((p, i) => {
    for (let k = 0; k < 6; k += 1) {
      const v = (from + i) * 6 + k;
      const u = P.getX(v);
      P.setXYZ(v, p.x + p.nz * u + p.nx * 0.03, P.getY(v), p.z - p.nx * u + p.nz * 0.03);
      N.setXYZ(v, p.nx, 0, p.nz);
    }
  });
  P.needsUpdate = true;
  N.needsUpdate = true;
  mesh.geometry.computeBoundingSphere();
}
