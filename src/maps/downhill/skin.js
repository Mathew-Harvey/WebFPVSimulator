/*
 * skin.js: the drawn surface of the two downhill courses. The owner,
 * 2026-12-22: "ensure ... that the graphics are very polished cell shading,
 * not poly world". What makes a cel shaded world read as polygons is a big
 * flat face with nothing on it, so every material of these maps is given
 * the marks a comic's artist would put there: a cobbled lane its setts, a
 * garden wall its stones, plaster its brush and its cracks, a roof its
 * tiles, timber its boards, dirt its ruts, rock its strata, a crown its
 * leaves.
 *
 * HOW. One texture with a layer a kind of surface, drawn here in code from a
 * fixed seed, two channels: how much ink, and how light the paint. A map's
 * batches are already one mesh a chunk with their colours on the vertices
 * (../sunny/palette.js); a byte more on each vertex says which layer it is,
 * and the shader reads that layer at the surface's place in the world, so a
 * wall and the wall beside it are one run of stones, nothing needs a texture
 * coordinate, and it is still one draw call.
 *
 * For the latency rule: no draw call, no pass and no target. Two texture
 * reads a pixel on Medium and High, one on Low, on these two maps only. The
 * texture is 16 layers of 512 square (1.4 MB a channel with its mips), made
 * once under the loading screen in about a tenth of a second and shared by
 * both courses. Nothing here is solid or reaches the physics.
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
import { FAMILY_MATERIALS } from '../../props/catalog.js';

const S = 512;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* The pen                                                             */
/* ------------------------------------------------------------------ */

/* Everything is drawn into one canvas a layer: green is the paint's tone
 * (128 is the paint as mixed), red is ink, added on top. */
class Pen {
  constructor(g, seed) {
    this.g = g;
    this.s = seed >>> 0;
  }

  r(a = 1, b = null) {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0;
    const u = this.s / 4294967296;
    return b === null ? u * a : a + u * (b - a);
  }

  /* Drawn nine times, a tile over in every direction, so it wraps. */
  wrap(x0, y0, x1, y1, fn) {
    const g = this.g;
    for (const dx of [-S, 0, S]) {
      if (x1 + dx < 0 || x0 + dx > S) {
        continue;
      }
      for (const dy of [-S, 0, S]) {
        if (y1 + dy < 0 || y0 + dy > S) {
          continue;
        }
        g.save();
        g.translate(dx, dy);
        fn(g);
        g.restore();
      }
    }
  }

  tone(v, a = 1) {
    this.g.globalCompositeOperation = 'source-over';
    const q = Math.round(Math.max(0, Math.min(255, v)));
    this.g.fillStyle = `rgba(0,${q},0,${a})`;
    this.g.strokeStyle = this.g.fillStyle;
  }

  ink(a = 1) {
    this.g.globalCompositeOperation = 'lighter';
    this.g.fillStyle = `rgba(255,0,0,${a})`;
    this.g.strokeStyle = this.g.fillStyle;
  }

  /* A pen stroke through points, thick in the middle and thin at the
   * ends, a hand's wobble in it. */
  stroke(pts, w, a = 1, wob = 1.2) {
    const P = pts.map(([x, y]) => [x + this.r(-wob, wob), y + this.r(-wob, wob)]);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y] of P) {
      x0 = Math.min(x0, x - w);
      y0 = Math.min(y0, y - w);
      x1 = Math.max(x1, x + w);
      y1 = Math.max(y1, y + w);
    }
    this.ink(a);
    this.wrap(x0, y0, x1, y1, (g) => {
      g.lineCap = 'round';
      const n = P.length - 1;
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.5) / n;
        g.lineWidth = w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))));
        g.beginPath();
        g.moveTo(P[i][0], P[i][1]);
        g.lineTo(P[i + 1][0], P[i + 1][1]);
        g.stroke();
      }
    });
  }

  /* Soft patches of lighter and darker paint, the wash under everything. */
  wash(n, r0, r1, amp) {
    for (let i = 0; i < n; i += 1) {
      const x = this.r(S);
      const y = this.r(S);
      const r = this.r(r0, r1);
      const v = 128 + this.r(-amp, amp);
      this.g.globalCompositeOperation = 'source-over';
      this.wrap(x - r, y - r, x + r, y + r, (g) => {
        const f = g.createRadialGradient(x, y, 0, x, y, r);
        const q = Math.round(v);
        f.addColorStop(0, `rgba(0,${q},0,.7)`);
        f.addColorStop(0.7, `rgba(0,${q},0,.45)`);
        f.addColorStop(1, `rgba(0,${q},0,0)`);
        g.fillStyle = f;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }
  }

  /* Flat brush marks, one tone each, edges left hard: a gouache wall. */
  brush(n, len, w, amp, a = 0.4, angle = 0) {
    for (let i = 0; i < n; i += 1) {
      const x = this.r(S);
      const y = this.r(S);
      const l = this.r(len * 0.4, len);
      const h = this.r(w * 0.4, w);
      const t = angle + this.r(-0.18, 0.18);
      const c = Math.cos(t) * l;
      const s = Math.sin(t) * l;
      this.tone(128 + this.r(-amp, amp), a);
      const style = this.g.strokeStyle;
      this.wrap(x - Math.abs(c) - h, y - Math.abs(s) - h, x + Math.abs(c) + h, y + Math.abs(s) + h, (g) => {
        g.strokeStyle = style;
        g.lineCap = 'round';
        g.lineWidth = h;
        g.beginPath();
        g.moveTo(x - c / 2, y - s / 2);
        g.lineTo(x + c / 2, y + s / 2);
        g.stroke();
      });
    }
  }

  crack(x, y, len, w, dir) {
    let a = dir;
    let px = x;
    let py = y;
    const pts = [[x, y]];
    const n = Math.max(4, Math.round(len / 14));
    for (let i = 0; i < n; i += 1) {
      a += this.r(-0.6, 0.6);
      a += (dir - a) * 0.3;
      px += Math.cos(a) * (len / n);
      py += Math.sin(a) * (len / n);
      pts.push([px, py]);
      if (this.r() < 0.18) {
        const b = a + (this.r() < 0.5 ? -0.9 : 0.9);
        this.stroke([[px, py], [px + Math.cos(b) * len * 0.1, py + Math.sin(b) * len * 0.1], [px + Math.cos(b + 0.3) * len * 0.18, py + Math.sin(b + 0.3) * len * 0.18]], w * 0.7, 0.8, 1.5);
      }
    }
    this.stroke(pts, w, 0.95, 1.2);
  }

  /*
   * COURSES OF STONE. `rows` courses a tile, each cut into blocks about
   * `aspect` as long as they are high, each block its own tone, a hand's
   * wobble in its outline, its lower edge inked heavier than its upper, a
   * few marks on its face.
   */
  stones(rows, aspect, o = {}) {
    const { gap = 3.2, jit = 0.12, round = 9, amp = 26, marks = 0.4, heavy = 1.6 } = o;
    const ys = [0];
    for (let i = 1; i < rows; i += 1) {
      ys.push((i + this.r(-jit, jit)) * (S / rows));
    }
    ys.push(S);
    for (let i = 0; i < rows; i += 1) {
      const y0 = ys[i];
      const y1 = ys[i + 1];
      const h = y1 - y0;
      const n = Math.max(2, Math.round(S / (h * aspect)));
      const off = ((i % 2) * 0.5 + this.r(-0.12, 0.12)) * (S / n);
      const xs = [];
      for (let k = 0; k < n; k += 1) {
        xs.push(off + (k + this.r(-jit, jit) * 1.6) * (S / n));
      }
      xs.push(xs[0] + S);
      for (let k = 0; k < n; k += 1) {
        const x0 = xs[k];
        const x1 = xs[k + 1];
        const v = 128 + this.r(-amp, amp);
        const c = [0, 0, 0, 0].map(() => this.r(-2.2, 2.2));
        const path = (g, d) => {
          const r = Math.min(round, h * 0.35);
          g.beginPath();
          g.moveTo(x0 + d + r, y0 + d + c[0]);
          g.lineTo(x1 - d - r, y0 + d + c[1]);
          g.quadraticCurveTo(x1 - d, y0 + d, x1 - d + c[1] * 0.4, y0 + d + r);
          g.lineTo(x1 - d + c[2] * 0.4, y1 - d - r);
          g.quadraticCurveTo(x1 - d, y1 - d, x1 - d - r, y1 - d + c[2]);
          g.lineTo(x0 + d + r, y1 - d + c[3]);
          g.quadraticCurveTo(x0 + d, y1 - d, x0 + d + c[3] * 0.4, y1 - d - r);
          g.lineTo(x0 + d + c[0] * 0.4, y0 + d + r);
          g.quadraticCurveTo(x0 + d, y0 + d, x0 + d + r, y0 + d + c[0]);
          g.closePath();
        };
        this.tone(v);
        let st = this.g.fillStyle;
        this.wrap(x0, y0, x1, y1, (g) => {
          g.fillStyle = st;
          path(g, 0);
          g.fill();
        });
        /* light along the top, a hard step, as a cel is painted */
        this.tone(v + 30);
        st = this.g.fillStyle;
        this.wrap(x0, y0, x1, y1, (g) => {
          g.save();
          path(g, gap * 0.5);
          g.clip();
          g.fillStyle = st;
          g.fillRect(x0, y0, x1 - x0, h * 0.2);
          g.restore();
        });
        this.ink(0.92);
        st = this.g.strokeStyle;
        this.wrap(x0 - gap, y0 - gap, x1 + gap, y1 + gap, (g) => {
          g.strokeStyle = st;
          g.lineWidth = gap;
          path(g, gap * 0.35);
          g.stroke();
        });
        this.stroke([[x0 + round, y1 - gap * 0.6], [(x0 + x1) / 2, y1 - gap * 0.7], [x1 - round * 0.6, y1 - gap * 0.6]], gap * heavy, 0.7, 0.8);
        if (this.r() < marks) {
          const mx = x0 + this.r(0.25, 0.7) * (x1 - x0);
          const my = y0 + this.r(0.35, 0.7) * h;
          this.stroke([[mx, my], [mx + h * 0.12, my + h * 0.06], [mx + h * 0.24, my + h * 0.02]], gap * 0.6, 0.6, 1);
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* The surfaces                                                        */
/* ------------------------------------------------------------------ */

/*
 * Each: how many metres a tile covers, how strong its ink is, and how it is
 * drawn. `far` is the metres a tile covers when it is read again at a
 * hill's scale (fragBody). The order is the layer's number.
 */
const SURFACES = {
  /* 0: no marks of its own, only the paint. Its green is the wide wash
   * every other surface is laid over. */
  plain: { m: 5, ink: 0, draw: (p) => { p.wash(46, 50, 170, 60); p.brush(60, 190, 40, 34, 0.3, 0.3); } },
  plaster: {
    m: 5,
    ink: 0.5,
    draw: (p) => {
      p.wash(26, 40, 130, 26);
      p.brush(90, 120, 30, 20, 0.32, 0.15);
      /* rain has run down it: streaks from above, and it has cracked */
      for (let i = 0; i < 12; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(50, 170);
        p.tone(104, 0.32);
        const st = p.g.fillStyle;
        const w = p.r(5, 15);
        p.wrap(x - w, y, x + w, y + l, (g) => {
          g.fillStyle = st;
          g.beginPath();
          g.moveTo(x - w / 2, y);
          g.lineTo(x + w / 2, y);
          g.lineTo(x + w * 0.15, y + l);
          g.lineTo(x - w * 0.15, y + l);
          g.fill();
        });
      }
      for (let i = 0; i < 5; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(70, 170), 2.6, p.r(TAU));
      }
      /* where the plaster is off: a few bricks */
      for (let i = 0; i < 2; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        for (let r = 0; r < 4; r += 1) {
          for (let k = 0; k < 3; k += 1) {
            if (p.r() < 0.3) {
              continue;
            }
            const bx = x + (k + (r % 2) * 0.5) * 27 + p.r(-1, 1);
            const by = y + r * 12;
            p.tone(96, 0.8);
            const st = p.g.fillStyle;
            p.wrap(bx, by, bx + 25, by + 10, (g) => {
              g.fillStyle = st;
              g.fillRect(bx, by, 24, 9.5);
            });
            p.stroke([[bx, by + 10], [bx + 12, by + 10.4], [bx + 25, by + 10]], 2.2, 0.85, 0.6);
            p.stroke([[bx + 25, by], [bx + 25, by + 10]], 1.8, 0.7, 0.5);
          }
        }
      }
      for (let i = 0; i < 26; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        p.stroke([[x, y], [x + p.r(4, 12), y + p.r(-2, 2)]], 1.8, 0.5, 0.8);
      }
    },
  },
  rubble: { m: 2.6, ink: 0.72, draw: (p) => { p.stones(8, 1.7, { jit: 0.24, round: 14, amp: 34, gap: 4.2, marks: 0.6 }); p.wash(14, 40, 110, 20); } },
  cobble: { m: 2.1, ink: 0.55, draw: (p) => { p.stones(13, 1.25, { jit: 0.13, round: 11, amp: 26, gap: 3.6, marks: 0.25, heavy: 1.3 }); } },
  paving: {
    m: 3.2,
    ink: 0.55,
    draw: (p) => {
      p.stones(4, 1.5, { jit: 0.05, round: 4, amp: 16, gap: 2.8, marks: 0.9, heavy: 1.1 });
      p.brush(40, 80, 16, 14, 0.22, 0.4);
      for (let i = 0; i < 3; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(60, 140), 2.2, p.r(TAU));
      }
    },
  },
  asphalt: {
    m: 5,
    ink: 0.55,
    draw: (p) => {
      p.wash(30, 40, 150, 24);
      for (let i = 0; i < 260; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        p.tone(128 + p.r(-40, 60), 0.5);
        const st = p.g.fillStyle;
        const q = p.r(1.2, 2.8);
        p.wrap(x, y, x + q, y + q, (g) => {
          g.fillStyle = st;
          g.fillRect(x, y, q, q);
        });
      }
      for (let i = 0; i < 6; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(80, 220), 2.8, p.r(TAU));
      }
      /* a mended patch, sealed round its edge */
      const x = 90;
      const y = 280;
      p.tone(106, 0.7);
      const st = p.g.fillStyle;
      p.wrap(x, y, x + 150, y + 100, (g) => {
        g.fillStyle = st;
        g.fillRect(x, y, 150, 100);
      });
      p.stroke([[x, y], [x + 75, y + 1], [x + 150, y], [x + 151, y + 50], [x + 150, y + 100], [x + 75, y + 99], [x, y + 100], [x - 1, y + 50], [x, y]], 4, 0.8, 1.5);
    },
  },
  /* roof tiles, rows of round ends, v down the slope */
  tile: {
    m: 2.2,
    ink: 0.72,
    draw: (p) => {
      const rows = 8;
      const n = 11;
      const h = S / rows;
      const w = S / n;
      p.tone(128);
      p.g.fillRect(0, 0, S, S);
      for (let i = 0; i < rows; i += 1) {
        for (let k = 0; k < n; k += 1) {
          const x = (k + (i % 2) * 0.5) * w;
          const y = i * h;
          const v = 128 + p.r(-24, 24);
          p.tone(v);
          const a = p.g.fillStyle;
          p.tone(v + 34);
          const b = p.g.fillStyle;
          p.wrap(x, y, x + w, y + h, (g) => {
            g.fillStyle = a;
            g.fillRect(x, y, w, h);
            g.fillStyle = b;
            g.fillRect(x + w * 0.22, y, w * 0.2, h * 0.82);
          });
          p.stroke([[x, y], [x + 0.6, y + h * 0.5], [x, y + h * 0.8]], 3.6, 0.9, 0.6);
          p.stroke([[x, y + h * 0.78], [x + w * 0.2, y + h * 0.95], [x + w * 0.5, y + h], [x + w * 0.8, y + h * 0.95], [x + w, y + h * 0.78]], 6.5, 0.95, 0.5);
        }
      }
    },
  },
  /* boards laid across v, their grain along u */
  board: {
    m: 1.8,
    ink: 0.62,
    draw: (p) => {
      const n = 9;
      const h = S / n;
      for (let i = 0; i < n; i += 1) {
        const y = i * h;
        const v = 128 + p.r(-26, 26);
        p.tone(v);
        p.g.fillRect(0, y, S, h + 1);
        p.tone(v + 22);
        p.g.fillRect(0, y, S, h * 0.16);
        for (let k = 0; k < 5; k += 1) {
          const gx = p.r(S);
          const gy = y + p.r(0.25, 0.85) * h;
          const l = p.r(60, 190);
          p.stroke([[gx, gy], [gx + l * 0.35, gy + p.r(-3, 3)], [gx + l * 0.7, gy + p.r(-3, 3)], [gx + l, gy]], 2, 0.5, 1);
        }
        if (p.r() < 0.6) {
          const kx = p.r(S);
          const ky = y + h * 0.5;
          p.stroke([[kx - 9, ky], [kx, ky - 5], [kx + 9, ky], [kx, ky + 5], [kx - 9, ky]], 2.4, 0.6, 0.6);
        }
        p.stroke([[0, y], [S * 0.33, y + 1], [S * 0.66, y - 1], [S, y]], 5, 0.95, 0.6);
        p.stroke([[0, y + 1], [S * 0.5, y], [S, y + 1]], 3, 0.8, 0.5);
        const jx = p.r(S);
        p.stroke([[jx, y], [jx + 1, y + h]], 3.4, 0.9, 0.5);
        for (const d of [-9, 9]) {
          for (const e of [0.28, 0.72]) {
            p.ink(0.8);
            const st = p.g.fillStyle;
            const nx = jx + d;
            const ny = y + h * e;
            p.wrap(nx - 3, ny - 3, nx + 3, ny + 3, (g) => {
              g.fillStyle = st;
              g.beginPath();
              g.arc(nx, ny, 2.4, 0, TAU);
              g.fill();
            });
          }
        }
      }
    },
  },
  dirt: {
    m: 3.6,
    ink: 0.42,
    draw: (p) => {
      p.wash(40, 30, 120, 34);
      p.brush(70, 90, 24, 26, 0.3, 0.1);
      for (let i = 0; i < 70; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const r = p.r(3, 10);
        p.tone(150 + p.r(-16, 40), 0.9);
        const st = p.g.fillStyle;
        p.wrap(x - r, y - r, x + r, y + r, (g) => {
          g.fillStyle = st;
          g.beginPath();
          g.ellipse(x, y, r, r * 0.68, 0.3, 0, TAU);
          g.fill();
        });
        p.stroke([[x - r, y + r * 0.2], [x - r * 0.3, y + r * 0.72], [x + r * 0.6, y + r * 0.6], [x + r, y]], 2.4, 0.85, 0.5);
      }
      for (let i = 0; i < 34; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(18, 60);
        p.stroke([[x, y], [x + l * 0.5, y + p.r(-4, 4)], [x + l, y + p.r(-3, 3)]], 2.2, 0.55, 1.4);
      }
    },
  },
  rock: {
    m: 4.4,
    far: 52,
    ink: 0.62,
    draw: (p) => {
      /* strata: bands of tone with a broken line under each */
      let y = 0;
      while (y < S) {
        const h = p.r(18, 62);
        p.tone(128 + p.r(-34, 34));
        p.g.fillRect(0, y, S, Math.min(h, S - y) + 1);
        y += h;
      }
      p.brush(60, 120, 16, 30, 0.35, 0.02);
      for (let i = 0; i < 22; i += 1) {
        const x = p.r(S);
        const v = p.r(S);
        const l = p.r(60, 220);
        p.stroke([[x, v], [x + l * 0.3, v + p.r(-7, 7)], [x + l * 0.6, v + p.r(-9, 9)], [x + l, v + p.r(-6, 6)]], p.r(2.6, 5.2), 0.92, 2);
      }
      for (let i = 0; i < 16; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(40, 130), p.r(2.4, 4.4), Math.PI / 2 + p.r(-0.5, 0.5));
      }
    },
  },
  grass: {
    m: 3.4,
    ink: 0.42,
    draw: (p) => {
      p.wash(44, 30, 120, 40);
      const tuft = (x, y, h) => {
        const n = 4;
        for (let k = 0; k < n; k += 1) {
          const a = (k / (n - 1) - 0.5) * 1.3;
          p.stroke([[x + a * 3, y], [x + a * h * 0.35, y - h * 0.6], [x + a * h * 0.8, y - h]], 2.6, 0.85, 0.8);
        }
        p.tone(176, 0.7);
        const st = p.g.strokeStyle;
        p.wrap(x - h, y - h, x + h, y, (g) => {
          g.strokeStyle = st;
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(x + 3, y);
          g.lineTo(x + h * 0.2, y - h * 0.8);
          g.stroke();
        });
      };
      for (let i = 0; i < 74; i += 1) {
        tuft(p.r(S), p.r(S), p.r(10, 24));
      }
    },
  },
  /* leaves: overlapping scallops, light on the upper edge of each */
  leaf: {
    m: 1.9,
    ink: 0.5,
    draw: (p) => {
      p.wash(30, 40, 120, 40);
      for (let i = 0; i < 170; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const r = p.r(11, 24);
        const v = 128 + p.r(-34, 44);
        p.tone(v, 0.85);
        const st = p.g.fillStyle;
        p.wrap(x - r, y - r, x + r, y + r, (g) => {
          g.fillStyle = st;
          g.beginPath();
          g.arc(x, y, r, Math.PI, TAU);
          g.arc(x + r * 0.5, y, r * 0.5, 0, Math.PI);
          g.arc(x - r * 0.5, y, r * 0.5, 0, Math.PI);
          g.fill();
        });
        if (p.r() < 0.55) {
          p.stroke([[x - r, y], [x - r * 0.5, y + r * 0.5], [x, y + r * 0.08], [x + r * 0.5, y + r * 0.5], [x + r, y]], 2.8, 0.85, 0.8);
        }
      }
    },
  },
  /* needles: a pine's boughs, short falling strokes in tufts */
  needle: {
    m: 2.2,
    ink: 0.52,
    draw: (p) => {
      p.wash(26, 40, 120, 40);
      for (let i = 0; i < 96; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const w = p.r(24, 46);
        p.tone(128 + p.r(-30, 54), 0.75);
        const st = p.g.fillStyle;
        p.wrap(x - w, y - w, x + w, y + w, (g) => {
          g.fillStyle = st;
          g.beginPath();
          g.moveTo(x - w, y + w * 0.36);
          g.quadraticCurveTo(x - w * 0.4, y - w * 0.4, x, y - w * 0.42);
          g.quadraticCurveTo(x + w * 0.4, y - w * 0.4, x + w, y + w * 0.36);
          for (let k = 6; k >= 0; k -= 1) {
            const u = -1 + (2 * k) / 6;
            g.lineTo(x + u * w * 0.95, y + w * (k % 2 ? 0.52 : 0.2));
          }
          g.fill();
        });
        for (let k = 0; k < 4; k += 1) {
          const u = -0.75 + k * 0.5;
          p.stroke([[x + u * w * 0.8, y + w * 0.05], [x + u * w, y + w * 0.46]], 2.6, 0.8, 1);
        }
      }
    },
  },
  bark: {
    m: 1.3,
    ink: 0.7,
    draw: (p) => {
      p.brush(60, 160, 24, 34, 0.5, Math.PI / 2);
      for (let i = 0; i < 46; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(60, 190);
        p.stroke([[x, y], [x + p.r(-7, 7), y + l * 0.35], [x + p.r(-7, 7), y + l * 0.7], [x, y + l]], p.r(3, 6.5), 0.92, 2);
      }
    },
  },
  water: {
    m: 7,
    ink: 0.35,
    draw: (p) => {
      p.wash(24, 60, 170, 46);
      for (let i = 0; i < 34; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(40, 130);
        p.tone(238, 0.95);
        const st = p.g.strokeStyle;
        p.wrap(x, y - 12, x + l, y + 12, (g) => {
          g.strokeStyle = st;
          g.lineCap = 'round';
          g.lineWidth = p.w || 4;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + l * 0.25, y - 8, x + l * 0.5, y);
          g.quadraticCurveTo(x + l * 0.75, y + 8, x + l, y);
          g.stroke();
        });
        p.stroke([[x + 6, y + 7], [x + l * 0.3, y], [x + l * 0.5, y + 7], [x + l * 0.8, y + 14]], 3, 0.8, 1);
      }
    },
  },
  /* cloth and canvas: folds falling */
  cloth: {
    m: 1.6,
    ink: 0.4,
    draw: (p) => {
      for (let i = 0; i < 16; i += 1) {
        const x = p.r(S);
        const w = p.r(14, 40);
        p.tone(128 + p.r(-30, 26), 0.6);
        const st = p.g.fillStyle;
        p.wrap(x, 0, x + w, S, (g) => {
          g.fillStyle = st;
          g.fillRect(x, 0, w, S);
        });
      }
      for (let i = 0; i < 18; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(60, 200);
        p.stroke([[x, y], [x + p.r(-5, 5), y + l * 0.5], [x + p.r(-9, 9), y + l]], 2.8, 0.7, 1.5);
      }
    },
  },
};
export const SURFACE_NAMES = Object.keys(SURFACES);
const LAYER = Object.fromEntries(SURFACE_NAMES.map((n, i) => [n, i]));

/* Which surface each of these maps' materials is (../../props/downhill.js). */
const SURFACE_OF = {
  dhPlaster: 'plaster', dhPlasterOchre: 'plaster', dhPlasterPink: 'plaster', dhPlasterBlue: 'plaster', dhPlasterGreen: 'plaster', dhPlasterRust: 'plaster',
  dhCedar: 'board', dhCedarDark: 'board', dhTimber: 'board', dhTimberDark: 'board', dhShutter: 'board', dhShutterBlue: 'board',
  dhTileBlue: 'tile', dhTileTerra: 'tile', dhTileGrey: 'tile',
  dhConcrete: 'paving', dhConcreteDark: 'paving', dhStone: 'paving', dhStoneDark: 'rubble', dhWallStone: 'rubble', dhCobble: 'cobble', dhCobbleLine: 'cobble', dhCobbleEdge: 'cobble', dhAsphalt: 'asphalt',
  dhWater: 'water', dhPlant: 'leaf', dhPlantDark: 'leaf', dhSakura: 'leaf', dhBougain: 'leaf',
  dhRock: 'rock', dhRockDark: 'rock', dhRockGrey: 'rock', dhDirt: 'dirt', dhDirtDark: 'dirt', dhDirtLine: 'dirt', dhDirtLoose: 'dirt', dhGrass: 'grass', dhGrassDry: 'grass', dhNeedles: 'grass',
  dhPine: 'needle', dhPineLight: 'needle', dhPineDeep: 'needle', dhLarch: 'needle', dhLarchDeep: 'needle', dhBark: 'bark',
  dhTent: 'cloth', dhTentRed: 'cloth', dhBanner: 'cloth', dhBannerYellow: 'cloth', dhLaundry: 'cloth', dhLaundryBlue: 'cloth', dhLaundryPink: 'cloth', dhAwning: 'cloth', dhAwningStripe: 'cloth',
};

/* ------------------------------------------------------------------ */
/* The texture                                                         */
/* ------------------------------------------------------------------ */

let shared = null;
let users = 0;

function drawnTexture() {
  const N = SURFACE_NAMES.length;
  const data = new Uint8Array(S * S * N * 2);
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  SURFACE_NAMES.forEach((name, layer) => {
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgb(0,128,0)';
    g.fillRect(0, 0, S, S);
    SURFACES[name].draw(new Pen(g, 7001 + layer * 977));
    const px = g.getImageData(0, 0, S, S).data;
    /* the canvas runs down the page and the world runs up, so the rows are
     * turned over: a stone's heavy edge stays its lower one */
    for (let y = 0; y < S; y += 1) {
      let at = (layer * S * S + (S - 1 - y) * S) * 2;
      let from = y * S * 4;
      for (let x = 0; x < S; x += 1) {
        data[at] = px[from];
        data[at + 1] = px[from + 1];
        at += 2;
        from += 4;
      }
    }
  });
  const t = new THREE.DataArrayTexture(data, S, S, N);
  t.format = THREE.RGFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/* The drawing itself, for a surface with a shader of its own (./land.js):
 * the texture, where a surface is on it and how big, and a dispose to call
 * once when done with it. */
export function inkOf(anisotropy = 1) {
  shared = shared || drawnTexture();
  shared.anisotropy = Math.max(shared.anisotropy, anisotropy);
  users += 1;
  return {
    texture: shared,
    layer: (name) => ({ at: LAYER[name], m: SURFACES[name].m, ink: SURFACES[name].ink, far: SURFACES[name].far || 0 }),
    dispose: drop,
  };
}
function drop() {
  users -= 1;
  if (users <= 0 && shared) {
    shared.dispose();
    shared = null;
    users = 0;
  }
}

/* ------------------------------------------------------------------ */
/* The shader                                                          */
/* ------------------------------------------------------------------ */

const VERT_DECL = `
attribute float dhPat;
varying float vDhPat;
varying vec3 vDhP;
varying vec3 vDhN;
`;
const VERT_BODY = `
  vDhPat = dhPat;
  vDhP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  vDhN = mat3( modelMatrix ) * normal;
`;
const fragDecl = (n) => `
precision highp sampler2DArray;
uniform sampler2DArray uDhInk;
uniform vec4 uDhSurf[ ${n} ];
varying float vDhPat;
varying vec3 vDhP;
varying vec3 vDhN;
`;
/*
 * The surface's place on its texture is the world's: a floor by x and z, a
 * wall by its long axis and its height, a slope (a roof, a ramp) with v
 * running down it, which is the way tiles and boards are laid.
 *
 * THE SECOND READ is the paint at a hill's scale. For most surfaces that is
 * the plain wash. Rock reads its own strata again ten times the size, or a
 * red wall two hundred metres off, where a stone's own marks have gone to a
 * flat grey, is a flat red sheet: one drawing, seen near and seen far.
 */
const fragBody = (wide) => `
  {
    int dhL = int( vDhPat + 0.5 );
    vec4 dhS = uDhSurf[ dhL ];
    vec3 dhA = abs( vDhN );
    vec2 dhUv = dhA.y > 0.55 * length( vDhN )
      ? ( dhA.x > dhA.z ? vec2( vDhP.z, vDhP.x * sign( vDhN.x ) ) : vec2( vDhP.x, vDhP.z * sign( vDhN.z + 1e-6 ) ) )
      : ( dhA.x > dhA.z ? vec2( vDhP.z, vDhP.y ) : vec2( vDhP.x, vDhP.y ) );
    if ( dhA.y > 0.55 * length( vDhN ) ) dhUv.y = -dhUv.y;
    vec2 dhK = texture( uDhInk, vec3( dhUv * dhS.x, float( dhL ) ) ).rg;
    float dhT = 0.76 + 0.48 * dhK.g;
    ${wide ? `vec2 dhW = texture( uDhInk, vec3( dhUv * dhS.z, dhS.w > 0.0 ? float( dhL ) : 0.0 ) ).rg;
    dhT *= 0.9 - 0.46 * dhS.w + ( 0.2 + 0.92 * dhS.w ) * dhW.g;
    dhK.r = max( dhK.r, dhW.r * dhS.w );` : ''}
    diffuseColor.rgb *= dhT;
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.2, 0.17, 0.26 ), dhK.r * dhS.y );
  }
`;

/*
 * Give every toon batch under `root` its marks. The batches that carry
 * their colours on the vertices read each vertex's own; one of a single
 * colour is that colour's surface all over. Materials are cloned, because
 * the kit shares them with other maps. Returns { apply(object), dispose() }.
 */
export function skinOf(root, { low = false, anisotropy = 1 } = {}) {
  shared = shared || drawnTexture();
  shared.anisotropy = Math.max(shared.anisotropy, anisotropy);
  users += 1;
  const byHex = new Map();
  for (const [name, surface] of Object.entries(SURFACE_OF)) {
    const spec = FAMILY_MATERIALS[name];
    if (spec && spec.c !== undefined) {
      byHex.set(spec.c, LAYER[surface]);
    }
  }
  const surf = SURFACE_NAMES.map((n) => new THREE.Vector4(1 / SURFACES[n].m, SURFACES[n].ink, SURFACES[n].far ? 1 / SURFACES[n].far : 0.041, SURFACES[n].far ? 1 : 0));
  const uniforms = { uDhInk: { value: shared }, uDhSurf: { value: surf } };
  const made = new Map();
  const wide = !low;
  const decl = fragDecl(surf.length);
  const body = fragBody(wide);
  const skinned = (m) => {
    let look = made.get(m);
    if (look) {
      return look;
    }
    look = m.clone();
    const was = m.onBeforeCompile;
    const user = was && 'comicUser' in was ? was.comicUser : was;
    const wasKey = m.customProgramCacheKey;
    const key = wasKey && 'comicUserKey' in wasKey && wasKey.comicUserKey ? String(wasKey.comicUserKey.call(m)) : 'dh';
    look.onBeforeCompile = function dhSkin(shader, renderer) {
      if (user) {
        user.call(this, shader, renderer);
      }
      shader.uniforms.uDhInk = uniforms.uDhInk;
      shader.uniforms.uDhSurf = uniforms.uDhSurf;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${VERT_DECL}`)
        .replace('#include <project_vertex>', `#include <project_vertex>${VERT_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${decl}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${body}`);
    };
    look.customProgramCacheKey = () => `${key}|dhSkin${wide ? 2 : 1}`;
    look.userData = { ...m.userData };
    look.name = m.name;
    made.set(m, look);
    return look;
  };
  const apply = (o) => {
    const m = o.material;
    if (!o.isMesh || !m || Array.isArray(m) || !m.isMeshToonMaterial || m.transparent || !o.geometry || !o.geometry.attributes.normal) {
      return;
    }
    const g = o.geometry;
    const n = g.attributes.position.count;
    const pat = new Uint8Array(n);
    let any = false;
    const col = g.attributes.color;
    if (m.name === 'sunnyPalette' && col && col.array instanceof Uint8Array) {
      const a = col.array;
      let last = -1;
      let lay = 0;
      for (let i = 0; i < n; i += 1) {
        const hex = (a[i * 3] << 16) | (a[i * 3 + 1] << 8) | a[i * 3 + 2];
        if (hex !== last) {
          last = hex;
          lay = byHex.get(hex) || 0;
        }
        pat[i] = lay;
        any = any || lay > 0;
      }
    } else if (m.color) {
      const lay = byHex.get(m.color.getHex()) || 0;
      any = lay > 0;
      pat.fill(lay);
    }
    if (!any && m.name !== 'sunnyPalette') {
      return;
    }
    g.setAttribute('dhPat', new THREE.BufferAttribute(pat, 1));
    o.material = skinned(m);
  };
  root.traverse(apply);
  return {
    apply,
    count: () => made.size,
    dispose() {
      for (const m of made.values()) {
        m.dispose();
      }
      drop();
    },
  };
}
