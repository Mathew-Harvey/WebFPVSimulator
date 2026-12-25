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

  /* A clod or a pebble lying on the page: lit on top, dark at its foot. */
  lump(r, dark, lit) {
    const x = this.r(S);
    const y = this.r(S);
    const a = this.r(-0.5, 0.5);
    const n = 6 + Math.floor(this.r(3));
    const at = Array.from({ length: n }, (_, i) => [(i + this.r(-0.25, 0.25)) / n * TAU, this.r(0.78, 1.12)]);
    const face = (v, alpha, k, ox, oy) => {
      this.tone(v, alpha);
      const st = this.g.fillStyle;
      this.wrap(x - r * 1.5, y - r * 1.5, x + r * 1.5, y + r * 1.5, (g) => {
        g.fillStyle = st;
        g.beginPath();
        for (const [t, q] of at) {
          g.lineTo(x + ox + Math.cos(t + a) * r * q * k, y + oy + Math.sin(t + a) * r * q * k * 0.74);
        }
        g.closePath();
        g.fill();
      });
    };
    face(dark, 0.9, 1.06, r * 0.1, r * 0.24);
    face((dark + lit) / 2, 1, 1, 0, 0);
    face(lit, 1, 0.68, -r * 0.1, -r * 0.14);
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

  /* Chips: a short heavy wedge, and now and then a smaller one across the
   * foot of it. Never a row side by side: that is hatching, and a hill of
   * it reads as hatched. */
  ticks(n, len, w, a = 0.95) {
    for (let i = 0; i < n; i += 1) {
      const x = this.r(S);
      const y = this.r(S);
      const t = this.r(-0.5, 0.5) + (this.r() < 0.5 ? 0.9 : 2.2);
      const m = this.r() < 0.35 ? 2 : 1;
      for (let k = 0; k < m; k += 1) {
        const l = len * (k ? 0.45 : this.r(0.6, 1.2));
        const u = t + k * this.r(1.1, 1.9);
        const ox = x + k * this.r(-3, 3);
        const oy = y + k * this.r(-3, 3);
        const c = Math.cos(u);
        const q = Math.sin(u);
        this.ink(a);
        const st = this.g.fillStyle;
        this.wrap(ox - l, oy - l, ox + l, oy + l, (g) => {
          g.fillStyle = st;
          g.beginPath();
          g.moveTo(ox - q * w * 0.5, oy + c * w * 0.5);
          g.lineTo(ox + c * l, oy + q * l);
          g.lineTo(ox + q * w * 0.5, oy - c * w * 0.5);
          g.fill();
        });
      }
    }
  }

  /* A patch with a torn, hard edge: a stain, a worn place, flaked paint.
   * `under` inks the lower side of it, as if it had a thickness. */
  blot(x, y, rx, ry, v, a = 0.6, under = 0) {
    const n = 18;
    const pts = [];
    let k = this.r(0.7, 1.1);
    for (let i = 0; i < n; i += 1) {
      k += (this.r(0.55, 1.2) - k) * 0.6;
      const t = (i / n) * TAU;
      pts.push([x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k]);
    }
    this.tone(v, a);
    const st = this.g.fillStyle;
    this.wrap(x - rx * 1.3, y - ry * 1.3, x + rx * 1.3, y + ry * 1.3, (g) => {
      g.fillStyle = st;
      g.beginPath();
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.fill();
    });
    if (under > 0) {
      this.stroke(pts.slice(0, n / 2 + 1), under, 0.9, 0.8);
      this.stroke(pts.slice(n / 2 + 1, n - 2), under * 0.55, 0.7, 0.8);
    }
    return pts;
  }

  /* Dirt that rain has run down from a line: narrow, darker, ragged. */
  drips(x, y, w, len, v, a = 0.5) {
    let u = 0;
    while (u < w) {
      const q = this.r(4, 14);
      const l = len * this.r(0.2, 1);
      const at = x + u;
      this.tone(v + this.r(-10, 14), a);
      const st = this.g.fillStyle;
      this.wrap(at, y, at + q, y + l, (g) => {
        g.fillStyle = st;
        g.beginPath();
        g.moveTo(at, y);
        g.lineTo(at + q, y);
        g.lineTo(at + q * 0.62, y + l * 0.7);
        g.lineTo(at + q * 0.5, y + l);
        g.lineTo(at + q * 0.36, y + l * 0.66);
        g.fill();
      });
      u += q * this.r(0.8, 2.4);
    }
  }

  /*
   * BROKEN ROCK: slabs lying over one another, all leaning much the same way,
   * each three flat planes, its lit top edge, its face and the side in shade,
   * with the pen only where it stands proud of the next, under it. `sets` is
   * [how many, how big], the large first; `lean` the way they lie and `long`
   * how much longer than wide. Blocks with a line all the way round each, as
   * this was, are crazy paving.
   */
  crag(sets, { lean = -1.1, long = 1.7, amp = 26, step = 40, w = 6 } = {}) {
    for (const [count, size] of sets) {
      for (let i = 0; i < count; i += 1) {
        const x = this.r(S);
        const y = this.r(S);
        const r = size * this.r(0.72, 1.25);
        const a = lean + this.r(-0.26, 0.26);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const n = 5 + Math.floor(this.r(3));
        const pts = [];
        for (let k = 0; k < n; k += 1) {
          const t = ((k + this.r(-0.3, 0.3)) / n) * TAU;
          const q = r * this.r(0.72, 1.12);
          const [u, v] = [Math.cos(t) * q * long, Math.sin(t) * q];
          pts.push([x + u * c - v * s, y + u * s + v * c]);
        }
        const v = 128 + this.r(-amp, amp);
        const m = [x + r * this.r(-0.26, 0.2), y + r * this.r(-0.3, 0.1)];
        const R = r * long * 1.4;
        const fill = (tone, list) => {
          this.tone(tone);
          const st = this.g.fillStyle;
          this.wrap(x - R, y - R, x + R, y + R, (g) => {
            g.fillStyle = st;
            g.beginPath();
            list.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
            g.closePath();
            g.fill();
          });
        };
        fill(v, pts);
        /* each side of it by the way it is turned: up and to the left is lit */
        const inked = [];
        for (let k = 0; k < n; k += 1) {
          const [p, q] = [pts[k], pts[(k + 1) % n]];
          const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
          const l = Math.sqrt(ex * ex + ey * ey) || 1;
          /* out of the shape, whichever way round it was drawn */
          const [nx, ny] = [ey / l, -ex / l];
          const face = nx * -0.5 + ny * -0.86;
          if (face > 0.35) {
            fill(v + step * (0.55 + 0.45 * face), [p, q, [q[0] + (m[0] - q[0]) * 0.36, q[1] + (m[1] - q[1]) * 0.36], [p[0] + (m[0] - p[0]) * 0.3, p[1] + (m[1] - p[1]) * 0.3]]);
          } else if (face < -0.2) {
            fill(v - step * (0.5 - 0.6 * face), [p, q, m]);
            inked.push([p, q, l]);
          }
        }
        for (const [p, q, l] of inked) {
          if (l > size * 0.5) {
            this.stroke([p, [p[0] + (q[0] - p[0]) * 0.35, p[1] + (q[1] - p[1]) * 0.35 + 1], [p[0] + (q[0] - p[0]) * 0.7, p[1] + (q[1] - p[1]) * 0.7], q], w * (0.4 + (0.6 * Math.min(size, 90)) / 90), 0.95, 1.4);
          }
        }
      }
    }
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
  /* 0: no marks of its own. Its green and its red are the weather every
   * other surface is seen through on a second read, a tile of it many
   * metres wide: big stains with torn edges, dirt run down from them, a
   * long crack or two. */
  plain: {
    m: 5,
    ink: 0,
    draw: (p) => {
      p.wash(46, 50, 170, 52);
      p.brush(60, 190, 40, 30, 0.3, 0.3);
      for (let i = 0; i < 15; i += 1) {
        const v = p.r() < 0.62 ? p.r(58, 98) : p.r(160, 200);
        const x = p.r(S);
        const y = p.r(S);
        const rx = p.r(16, 58);
        p.blot(x, y, rx, rx * p.r(0.4, 0.9), v, 0.5);
        if (v < 120) {
          p.drips(x - rx * 0.7, y, rx * 1.4, p.r(50, 130), v, 0.42);
        }
      }
      for (let i = 0; i < 5; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(90, 200), 2.6, Math.PI / 2 + p.r(-0.9, 0.9));
      }
    },
  },
  plaster: {
    m: 5,
    ink: 0.78,
    draw: (p) => {
      p.wash(26, 40, 130, 26);
      p.brush(110, 130, 26, 24, 0.36, 0.15);
      for (let i = 0; i < 9; i += 1) {
        p.blot(p.r(S), p.r(S), p.r(14, 52), p.r(10, 34), p.r() < 0.5 ? p.r(84, 106) : p.r(152, 176), 0.55);
      }
      /* rain has run down it, and it has cracked */
      for (let i = 0; i < 9; i += 1) {
        p.drips(p.r(S), p.r(S), p.r(20, 80), p.r(50, 170), 92, 0.4);
      }
      /* where the plaster is off: a torn hole, the bricks in it */
      for (let i = 0; i < 2; i += 1) {
        const x = 110 + i * 262 + p.r(-40, 40);
        const y = p.r(S);
        const rx = p.r(44, 72);
        const ry = p.r(30, 46);
        p.blot(x, y, rx * 1.12, ry * 1.16, 182, 0.9);
        p.blot(x, y, rx, ry, 88, 0.95, 5);
        for (let r = -2; r <= 2; r += 1) {
          for (let k = -2; k <= 2; k += 1) {
            const bx = x + (k + (r & 1) * 0.5) * 29 + p.r(-1, 1);
            const by = y + r * 14;
            const e = (((bx - x) / rx) ** 2) + (((by - y) / ry) ** 2);
            if (e > 0.62) {
              continue;
            }
            p.tone(104 + p.r(-14, 26), 1);
            const st = p.g.fillStyle;
            p.wrap(bx - 13, by - 6, bx + 13, by + 6, (g) => {
              g.fillStyle = st;
              g.fillRect(bx - 12.5, by - 5.5, 25, 11);
            });
            p.stroke([[bx - 13, by + 6], [bx, by + 6.4], [bx + 13, by + 6]], 3, 0.95, 0.6);
            p.stroke([[bx + 13, by - 6], [bx + 13, by + 6]], 2.4, 0.9, 0.5);
          }
        }
      }
      for (let i = 0; i < 3; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(70, 160), p.r(2.2, 3.6), p.r(TAU));
      }
      p.ticks(9, 13, 3, 0.75);
      for (let i = 0; i < 14; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        p.stroke([[x, y], [x + p.r(4, 12), y + p.r(-2, 2)]], 2.2, 0.7, 0.8);
      }
    },
  },
  rubble: {
    m: 2.6,
    ink: 0.95,
    draw: (p) => {
      p.stones(8, 1.7, { jit: 0.24, round: 14, amp: 38, gap: 5.4, marks: 0.6, heavy: 1.9 });
      p.wash(14, 40, 110, 20);
      p.ticks(34, 13, 3.4, 0.85);
      for (let i = 0; i < 8; i += 1) {
        p.blot(p.r(S), p.r(S), p.r(12, 34), p.r(8, 22), p.r(80, 170), 0.4);
      }
    },
  },
  cobble: {
    m: 2.1,
    ink: 0.82,
    draw: (p) => {
      p.stones(13, 1.25, { jit: 0.13, round: 11, amp: 34, gap: 4.4, marks: 0.3, heavy: 1.8 });
      p.wash(16, 40, 120, 22);
      p.ticks(12, 11, 3.2, 0.7);
    },
  },
  paving: {
    m: 3.2,
    ink: 0.85,
    draw: (p) => {
      p.stones(4, 1.5, { jit: 0.05, round: 4, amp: 22, gap: 3.6, marks: 0.9, heavy: 1.7 });
      p.brush(40, 80, 16, 18, 0.26, 0.4);
      for (let i = 0; i < 9; i += 1) {
        p.blot(p.r(S), p.r(S), p.r(12, 44), p.r(8, 26), p.r() < 0.6 ? p.r(86, 108) : 158, 0.5);
      }
      for (let i = 0; i < 2; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(70, 170), 3.4, p.r(TAU));
      }
      p.ticks(10, 13, 3.2, 0.75);
    },
  },
  asphalt: {
    m: 5,
    ink: 0.8,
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
      p.stroke([[x, y], [x + 75, y + 1], [x + 150, y], [x + 151, y + 50], [x + 150, y + 100], [x + 75, y + 99], [x, y + 100], [x - 1, y + 50], [x, y]], 5, 0.9, 1.5);
      p.ticks(16, 16, 3.2, 0.8);
    },
  },
  /* roof tiles, rows of round ends, v down the slope */
  tile: {
    m: 2.2,
    ink: 0.92,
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
          p.stroke([[x, y + h * 0.78], [x + w * 0.2, y + h * 0.95], [x + w * 0.5, y + h], [x + w * 0.8, y + h * 0.95], [x + w, y + h * 0.78]], 7.5, 1, 0.5);
        }
      }
      for (let i = 0; i < 10; i += 1) {
        p.blot(p.r(S), p.r(S), p.r(14, 44), p.r(10, 30), p.r() < 0.6 ? 78 : 168, 0.38);
      }
      p.ticks(18, 12, 3.4, 0.85);
    },
  },
  /* boards laid across v, their grain along u */
  board: {
    m: 1.8,
    ink: 0.88,
    draw: (p) => {
      const n = 9;
      const h = S / n;
      for (let i = 0; i < n; i += 1) {
        const y = i * h;
        const v = 128 + p.r(-34, 30);
        p.tone(v);
        p.g.fillRect(0, y, S, h + 1);
        for (let k = 0; k < 3; k += 1) {
          const wx = p.r(S);
          const wl = p.r(70, 220);
          p.tone(v + p.r(-30, 34), 0.6);
          const wt = p.g.fillStyle;
          const wy = y + h * p.r(0.2, 0.7);
          p.wrap(wx, wy, wx + wl, wy + 10, (g) => {
            g.fillStyle = wt;
            g.beginPath();
            g.moveTo(wx, wy + 3);
            g.lineTo(wx + wl * 0.5, wy);
            g.lineTo(wx + wl, wy + 4);
            g.lineTo(wx + wl * 0.6, wy + 9);
            g.fill();
          });
        }
        p.tone(v + 26);
        p.g.fillRect(0, y, S, h * 0.16);
        for (let k = 0; k < 5; k += 1) {
          const gx = p.r(S);
          const gy = y + p.r(0.25, 0.85) * h;
          const l = p.r(60, 190);
          p.stroke([[gx, gy], [gx + l * 0.35, gy + p.r(-3, 3)], [gx + l * 0.7, gy + p.r(-3, 3)], [gx + l, gy]], p.r(2, 4.4), 0.8, 1);
        }
        if (p.r() < 0.6) {
          const kx = p.r(S);
          const ky = y + h * 0.5;
          p.stroke([[kx - 9, ky], [kx, ky - 5], [kx + 9, ky], [kx, ky + 5], [kx - 9, ky]], 2.4, 0.6, 0.6);
        }
        p.stroke([[0, y], [S * 0.33, y + 1], [S * 0.66, y - 1], [S, y]], 6.5, 1, 0.6);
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
              g.arc(nx, ny, 3, 0, TAU);
              g.fill();
            });
          }
        }
      }
      p.ticks(16, 14, 3.4, 0.85);
    },
  },
  /* packed earth: crumbs pressed into it, a stone's face here and there, and
   * a crack or two. In tone and next to none in ink: the pen's own ticks came
   * round again every few metres and were what the eye went to. */
  dirt: {
    m: 3.6,
    ink: 0.6,
    draw: (p) => {
      p.wash(46, 30, 130, 44);
      p.brush(90, 100, 26, 24, 0.3, 0.1);
      for (let i = 0; i < 26; i += 1) {
        p.blot(p.r(S), p.r(S), p.r(16, 58), p.r(8, 26), p.r() < 0.5 ? p.r(96, 112) : p.r(144, 160), 0.6);
      }
      for (let i = 0; i < 420; i += 1) {
        p.lump(p.r(1.4, 3.4), p.r(60, 92), p.r(142, 176));
      }
      for (let i = 0; i < 70; i += 1) {
        p.lump(p.r(3.6, 7), p.r(48, 78), p.r(154, 196));
      }
      for (let i = 0; i < 9; i += 1) {
        p.lump(p.r(8, 14), p.r(34, 60), p.r(166, 204));
      }
      for (let i = 0; i < 3; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(50, 120), 2.6, p.r(TAU));
      }
    },
  },
  /* the soil of a wood, turned over by wheels: lumps of every size, each lit
   * on top and dark at its foot, crumbs between them, and a twig or two. All
   * of it in tone and next to none in ink: a pen's line round every lump
   * would be a net over the trail. */
  soil: {
    m: 2.6,
    ink: 0.5,
    draw: (p) => {
      p.wash(36, 24, 90, 60);
      for (let i = 0; i < 520; i += 1) {
        p.lump(p.r(1.6, 4), p.r(10, 60), p.r(150, 225));
      }
      for (let i = 0; i < 170; i += 1) {
        p.lump(p.r(4, 9), p.r(5, 45), p.r(165, 245));
      }
      for (let i = 0; i < 34; i += 1) {
        p.lump(p.r(10, 17), p.r(5, 35), p.r(170, 235));
      }
      for (let i = 0; i < 9; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(14, 40);
        const t = p.r(TAU);
        p.stroke([[x, y], [x + Math.cos(t) * l * 0.5, y + Math.sin(t) * l * 0.5 + p.r(-3, 3)], [x + Math.cos(t) * l, y + Math.sin(t) * l]], 2.6, 0.8, 1);
      }
    },
  },
  /* a boulder, or a cliff an arm's length off: broken blocks */
  rock: {
    m: 4.4,
    far: 58,
    ink: 0.95,
    draw: (p) => {
      p.crag([[16, 150], [26, 84], [30, 44], [26, 22]], { lean: -1.05, long: 1.5, amp: 22, step: 36, w: 5.4 });
      for (let i = 0; i < 4; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(50, 130), p.r(2.4, 4), Math.PI / 2 + p.r(-0.9, 0.9));
      }
    },
  },
  /* TURF, all of it blades: a few hundred tufts laid from the top of the page
   * down, each over the one behind it, dark at its foot and light at its
   * tips. It was a wash with a pen's tuft here and there, and a hillside of
   * that is a green sheet with ticks on it. The one tone that is full white
   * is a flower's: a map that has them paints it its own (real/paint.js). */
  grass: {
    m: 3.4,
    ink: 0.5,
    draw: (p) => {
      p.tone(98);
      p.g.fillRect(0, 0, S, S);
      p.wash(40, 30, 120, 30);
      const blade = (x, y, a, l, w, v) => {
        const c = Math.sin(a) * l;
        const h = -Math.cos(a) * l * 0.8;
        const f = p.g.createLinearGradient(0, y, 0, y + h * 0.95);
        f.addColorStop(0, `rgb(0,${Math.round(v * 0.54)},0)`);
        f.addColorStop(0.55, `rgb(0,${Math.round(v)},0)`);
        f.addColorStop(1, `rgb(0,${Math.round(Math.min(232, v * 1.22))},0)`);
        p.wrap(x - l, y - l, x + l, y + 4, (g) => {
          g.fillStyle = f;
          g.beginPath();
          g.moveTo(x - w, y);
          g.quadraticCurveTo(x - w * 0.8 + c * 0.35, y + h * 0.62, x + c, y + h);
          g.quadraticCurveTo(x + w * 0.9 + c * 0.45, y + h * 0.5, x + w, y);
          g.closePath();
          g.fill();
        });
      };
      const ROWS = 24;
      for (let j = 0; j < ROWS; j += 1) {
        for (let i = 0; i < 13; i += 1) {
          const x = ((i + p.r(0.9)) / 13) * S;
          const y = ((j + p.r(-0.6, 0.6)) / ROWS) * S;
          const l = p.r(24, 58);
          const v = p.r(108, 160);
          const lean = p.r(-0.6, 0.7);
          const n = 5;
          for (let k = 0; k < n; k += 1) {
            const a = lean + ((k + 0.5) / n - 0.5) * 1.7 + p.r(-0.12, 0.12);
            const t = l * p.r(0.7, 1.05);
            blade(x + a * 7 + 2, y + 4, a, t, p.r(4, 6), v - 56);
            blade(x + a * 7, y, a, t, p.r(3.6, 5.6), v + p.r(-16, 38));
          }
        }
      }
      for (let i = 0; i < 90; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const r = p.r(3.2, 6);
        for (const [v, dy, q] of [[60, 1.8, 1.15], [255, 0, 1]]) {
          p.tone(v);
          const st = p.g.fillStyle;
          p.wrap(x - r * 2, y - r * 2, x + r * 2, y + r * 2, (g) => {
            g.fillStyle = st;
            g.beginPath();
            for (let k = 0; k < 10; k += 1) {
              const t = (k / 10) * TAU;
              const e = r * q * (k % 2 ? 0.62 : 1.1);
              g.lineTo(x + Math.cos(t) * e, y + dy + Math.sin(t) * e * 0.8);
            }
            g.closePath();
            g.fill();
          });
        }
      }
    },
  },
  /* leaves: overlapping scallops, light on the upper edge of each */
  leaf: {
    m: 1.9,
    ink: 0.8,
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
          p.stroke([[x - r, y], [x - r * 0.5, y + r * 0.5], [x, y + r * 0.08], [x + r * 0.5, y + r * 0.5], [x + r, y]], 3.6, 0.95, 0.8);
        }
      }
    },
  },
  /* needles: a pine's boughs, clumps of them, each with a lit edge */
  needle: {
    m: 2.2,
    ink: 0.86,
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
        /* the clump's lit edge along the top of it, and nothing drawn on it:
         * a row of strokes to a clump and the tree is hatched */
        p.tone(196, 0.8);
        const lit = p.g.fillStyle;
        p.wrap(x - w, y - w, x + w, y + w, (g) => {
          g.fillStyle = lit;
          g.beginPath();
          g.moveTo(x - w, y + w * 0.36);
          g.quadraticCurveTo(x - w * 0.4, y - w * 0.4, x, y - w * 0.42);
          g.quadraticCurveTo(x + w * 0.4, y - w * 0.4, x + w, y + w * 0.36);
          g.quadraticCurveTo(x + w * 0.35, y - w * 0.22, x, y - w * 0.27);
          g.quadraticCurveTo(x - w * 0.35, y - w * 0.22, x - w, y + w * 0.36);
          g.fill();
        });
      }
    },
  },
  bark: {
    m: 1.3,
    ink: 0.92,
    draw: (p) => {
      p.brush(60, 160, 24, 34, 0.5, Math.PI / 2);
      for (let i = 0; i < 46; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(60, 190);
        p.stroke([[x, y], [x + p.r(-7, 7), y + l * 0.35], [x + p.r(-7, 7), y + l * 0.7], [x, y + l]], p.r(3.4, 8), 0.95, 2);
      }
      p.ticks(18, 18, 5, 0.9);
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
    ink: 0.7,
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
        p.stroke([[x, y], [x + p.r(-5, 5), y + l * 0.5], [x + p.r(-9, 9), y + l]], p.r(3, 5), 0.85, 1.5);
      }
      p.ticks(10, 16, 4, 0.8);
    },
  },
  /* what a rider wears and rides, by its own measure and not the world's:
   * scratches, chips, creases (wornOf) */
  gear: {
    m: 0.62,
    ink: 0.85,
    draw: (p) => {
      p.wash(24, 40, 130, 22);
      p.brush(60, 120, 22, 24, 0.34, 0.5);
      for (let i = 0; i < 26; i += 1) {
        const x = p.r(S);
        const y = p.r(S);
        const l = p.r(30, 120);
        const t = p.r(-0.7, 0.3);
        /* a crease: a stroke that bends, light along the top of it */
        const pts = [0, 0.33, 0.66, 1].map((u) => [x + Math.cos(t) * l * u, y + Math.sin(t) * l * u + Math.sin(u * 3.1) * l * 0.16]);
        p.tone(196, 0.7);
        const st = p.g.strokeStyle;
        p.wrap(x - l, y - l, x + l, y + l, (g) => {
          g.strokeStyle = st;
          g.lineWidth = 4;
          g.lineCap = 'round';
          g.beginPath();
          pts.forEach(([a, b], k) => (k ? g.lineTo(a, b - 5) : g.moveTo(a, b - 5)));
          g.stroke();
        });
        p.stroke(pts, p.r(3, 6), 0.95, 0.8);
      }
      for (let i = 0; i < 12; i += 1) {
        p.blot(p.r(S), p.r(S), p.r(6, 22), p.r(4, 12), p.r() < 0.6 ? 66 : 190, 0.6);
      }
      p.ticks(36, 20, 5, 0.95);
    },
  },
  /* THE SAME ROCK SEEN FROM ACROSS THE VALLEY: this is what `far` reads.
   * Tall blocks standing side by side, black between them. */
  cliff: {
    m: 58,
    ink: 0.95,
    draw: (p) => {
      p.crag([[18, 120], [40, 66], [56, 34], [30, 18]], { lean: -1.35, long: 2.1, amp: 26, step: 42, w: 5 });
      for (let i = 0; i < 6; i += 1) {
        p.crack(p.r(S), p.r(S), p.r(60, 150), p.r(2.4, 4), Math.PI / 2 + p.r(-0.4, 0.4));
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
  dhWater: 'water', dhPlant: 'leaf', dhPlantDark: 'leaf', dhSakura: 'leaf', dhBougain: 'leaf', dhWisteria: 'leaf', dhWisteriaPale: 'leaf', dhBambooLeaf: 'leaf',
  dhRock: 'rock', dhRockDark: 'rock', dhRockGrey: 'rock', dhDirt: 'dirt', dhDirtDark: 'dirt', dhDirtLine: 'dirt', dhDirtLoose: 'dirt', dhGrass: 'grass', dhGrassDry: 'grass', dhNeedles: 'grass',
  dhPalm: 'leaf', dhPalmDeep: 'leaf', dhPalmTrunk: 'bark', dhJungle: 'leaf', dhJungleLit: 'leaf', dhJungleDeep: 'leaf', dhGum: 'leaf', dhGorse: 'leaf', dhGumDeep: 'leaf', dhGumTrunk: 'plaster', dhSlate: 'tile', dhRoofRed: 'tile', dhRoofTin: 'board', dhRoofGreen: 'board', dhSiding: 'board', dhSidingBlue: 'board', dhBasalt: 'rock', dhSandstone: 'rubble', dhRockSand: 'rock',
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
  /* two bytes a place and not four: the ink and the paint are all it holds */
  t.format = THREE.RGFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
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
    layer: (name) => ({ at: LAYER[name], m: SURFACES[name].m, ink: SURFACES[name].ink, far: SURFACES[name].far || 0, farAt: LAYER.cliff }),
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
/* What ink leaves of the paint it is over: near black, a little cool. */
export const INK = 'vec3( 0.1, 0.08, 0.13 )';
const fragDecl = (n) => `
precision highp sampler2DArray;
uniform sampler2DArray uDhInk;
uniform vec4 uDhSurf[ ${n} ];
varying float vDhPat;
varying vec3 vDhP;
varying vec3 vDhN;
`;
/*
 * A LIGHT ON IN A WINDOW. A town's glass goes round a building in one long
 * band, so what is a window in it is told here: from PANE up, a vertex's
 * number is no surface but whose band it is, and every couple of metres along
 * one is a room, with a post between it and the next, that has its light on or
 * has not. A house's window (WHOLE and up) is one room. Only for a place that asks
 * (`night` of skinOf), and nothing but one comparison there by day.
 */
const PANE = 100;
const WHOLE = 175;
const PANE_HUES = [[0x2c3445, PANE], [0x26346b, PANE], [0x2c3446, WHOLE]];
const fragPane = `
  if ( uDhNight > 0.0 && vDhPat > ${(PANE - 0.5).toFixed(1)} ) {
    float along = abs( vDhN.x ) > abs( vDhN.z ) ? vDhP.z : vDhP.x;
    float house = step( ${(WHOLE - 0.5).toFixed(1)}, vDhPat );
    float room = along / 2.3 + floor( vDhPat + 0.5 ) * 0.37;
    float who = fract( sin( floor( room ) * 12.99 * ( 1.0 - house ) + floor( vDhPat + 0.5 ) * 78.23 ) * 437.58 );
    float fine = 1.0 - smoothstep( 0.2, 0.7, fwidth( room ) );
    float post = smoothstep( 0.05, 0.05 + fwidth( room ) + 0.001, abs( fract( room ) - 0.5 ) * -1.0 + 0.5 );
    float on = mix( mix( 0.36, step( who, 0.42 ) * post, fine ), step( who, 0.55 ), house ) * min( uDhNight, 1.0 );
    vec3 lamp = who < 0.07 ? vec3( 0.62, 0.86, 1.0 ) : ( who < 0.24 ? vec3( 1.2, 0.74, 0.34 ) : vec3( 1.25, 0.95, 0.52 ) );
    outgoingLight = mix( outgoingLight, lamp * ( 0.62 + 0.7 * fract( who * 41.0 ) ), on );
  }
#include <opaque_fragment>`;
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
    int dhL = vDhPat > ${(PANE - 0.5).toFixed(1)} ? 0 : int( vDhPat + 0.5 );
    vec4 dhS = uDhSurf[ dhL ];
    vec3 dhA = abs( vDhN );
    vec2 dhUv = dhA.y > 0.55 * length( vDhN )
      ? ( dhA.x > dhA.z ? vec2( vDhP.z, vDhP.x * sign( vDhN.x ) ) : vec2( vDhP.x, vDhP.z * sign( vDhN.z + 1e-6 ) ) )
      : ( dhA.x > dhA.z ? vec2( vDhP.z, vDhP.y ) : vec2( vDhP.x, vDhP.y ) );
    if ( dhA.y > 0.55 * length( vDhN ) ) dhUv.y = -dhUv.y;
    vec2 dhK = texture( uDhInk, vec3( dhUv * dhS.x, float( dhL ) ) ).rg;
    float dhT = 0.76 + 0.48 * dhK.g;
    ${wide ? `vec2 dhW = texture( uDhInk, vec3( dhUv * dhS.z, dhS.w ) ).rg;
    /* the weather, or on rock the whole cliff, drawn harder */
    dhT *= dhS.w > 0.0 ? 0.44 + 1.12 * dhW.g : 0.8 + 0.4 * dhW.g;
    dhK.r = max( dhK.r, dhW.r * min( dhS.w, 1.0 ) );` : ''}
    diffuseColor.rgb *= dhT;
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * ${INK} + 0.004, dhK.r * dhS.y );
  }
`;

/*
 * The marks for something that moves: laid out by its own shape, before it
 * is posed, so they ride with it. `name` a surface, `amount` how much of it.
 * One read a pixel. Returns a dispose to call once.
 */
export function wornOf(mat, name = 'gear', amount = 1) {
  const ink = inkOf(2);
  const q = ink.layer(name);
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  const wasKey = mat.customProgramCacheKey;
  const key = wasKey && 'comicUserKey' in wasKey && wasKey.comicUserKey ? String(wasKey.comicUserKey.call(mat)) : '';
  mat.onBeforeCompile = function dhWorn(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.uniforms.uDhInk = { value: ink.texture };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDhO;\nvarying vec3 vDhM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDhO = position;\n  vDhM = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray uDhInk;\nvarying vec3 vDhO;\nvarying vec3 vDhM;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 a = abs( vDhM );
    vec2 at = a.y > max( a.x, a.z ) ? vDhO.xz : ( a.x > a.z ? vDhO.zy : vDhO.xy );
    vec3 k = texture( uDhInk, vec3( at * ${(1 / q.m).toFixed(4)}, ${q.at.toFixed(1)} ) ).rgb;
    diffuseColor.rgb *= 1.0 + ${(amount * 0.62).toFixed(3)} * ( k.g - 0.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * ${INK} + 0.004, k.r * ${(q.ink * amount).toFixed(3)} );
  }`);
  };
  mat.customProgramCacheKey = () => `${key}|dhWorn:${name}:${amount}`;
  mat.needsUpdate = true;
  return ink.dispose;
}

/*
 * Give every toon batch under `root` its marks. The batches that carry
 * their colours on the vertices read each vertex's own; one of a single
 * colour is that colour's surface all over. Materials are cloned, because
 * the kit shares them with other maps. `over` is { surface: [metres, ink] }
 * for a map that wants one drawn at another size, and `night` a uniform for a
 * town whose windows light up, nought to one. Returns { apply(object),
 * dispose() }.
 */
export function skinOf(root, { low = false, anisotropy = 1, over = {}, night = null } = {}) {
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
  PANE_HUES.forEach(([hex, kind]) => (night ? byHex.set(hex, kind) : null));
  const surf = SURFACE_NAMES.map((n) => new THREE.Vector4(1 / (over[n] ? over[n][0] : SURFACES[n].m), over[n] ? over[n][1] : SURFACES[n].ink, SURFACES[n].far ? 1 / SURFACES[n].far : 0.057, SURFACES[n].far ? LAYER.cliff : 0));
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
      if (night) {
        shader.uniforms.uDhNight = night;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uDhNight;')
          .replace('#include <opaque_fragment>', fragPane);
      }
    };
    look.customProgramCacheKey = () => `${key}|dhSkin${wide ? 2 : 1}${night ? 'n' : ''}`;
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
      let run = 0;
      let band = 0;
      for (let i = 0; i < n; i += 1) {
        const hex = (a[i * 3] << 16) | (a[i * 3 + 1] << 8) | a[i * 3 + 2];
        if (hex !== last) {
          last = hex;
          lay = byHex.get(hex) || 0;
        }
        /* six corners to a length of glass (venuekit.js, face) */
        if (lay >= PANE) {
          if (run % 6 === 0) {
            band = lay + ((run / 6) * 53) % (WHOLE - PANE);
          }
          run += 1;
        }
        pat[i] = lay >= PANE ? band : lay;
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
