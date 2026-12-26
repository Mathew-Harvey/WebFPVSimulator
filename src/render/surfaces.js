/*
 * surfaces.js: what a thing is made of, drawn on it by hand. For the new art
 * style (../ui/ui.js, `newArt`), where big flat faces are what made the world
 * read as toy blocks: a road is given its cracks and its patches, a wall its
 * plaster, a roof its tiles, a fence its boards, steel its chips.
 *
 * NO HATCHING. The owner, 2026-12-22: "we don't want to go overboard with the
 * hatching and what not, last time it was too much". So what is here is what
 * a thing HAS, a joint, a crack, a stain, a chip, and never a stroke that
 * stands for shade: the shadows do that. The marks are few, and the paint
 * between them is left as paint.
 *
 * ONE CHANNEL. Each surface is a square tile, and a texel of it says how much
 * of the paint's own colour is left there: 1 as mixed, under it for ink, damp
 * and dirt, over it for a chip or a worn edge. Every tile averages 1, so a
 * wall seen from too far to make out its marks is the colour it always was.
 * It is one byte a texel, and to put it on is one read and one multiply.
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

/* The tile the drawing is laid out on, whatever size it is made at. */
const S = 512;
const TAU = Math.PI * 2;

/*
 * The hand. Everything goes down in shades of one grey, `v` the share of the
 * paint left, 1 as mixed. A mark that runs off one edge of the tile comes
 * back on the other. The numbers come from a fixed seed, so every machine and
 * every visit has the same crack in the same place.
 */
class Hand {
  constructor(g, seed) {
    this.g = g;
    this.s = seed >>> 0;
  }

  r(a = 1, b = null) {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0;
    const u = this.s / 4294967296;
    return b === null ? u * a : a + u * (b - a);
  }

  set(v, a = 1) {
    const q = Math.round(Math.max(0, Math.min(255, v * 128)));
    this.g.fillStyle = `rgba(${q},${q},${q},${a})`;
    this.g.strokeStyle = this.g.fillStyle;
  }

  /* `fn` once for every copy of the box that touches the tile. */
  wrap(x0, y0, x1, y1, fn) {
    const g = this.g;
    for (let dx = -S; dx <= S; dx += S) {
      if (x1 + dx < 0 || x0 + dx > S) {
        continue;
      }
      for (let dy = -S; dy <= S; dy += S) {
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

  /* A line of the pen, full in the middle and lifted at both ends. */
  pen(pts, w, v = 0.3, a = 1) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x - w);
      y0 = Math.min(y0, y - w);
      x1 = Math.max(x1, x + w);
      y1 = Math.max(y1, y + w);
    }
    this.set(v, a);
    this.wrap(x0, y0, x1, y1, (g) => {
      g.lineCap = 'round';
      const n = pts.length - 1;
      for (let i = 0; i < n; i += 1) {
        g.lineWidth = w * (0.3 + 0.7 * Math.sin((Math.PI * (i + 0.5)) / n));
        g.beginPath();
        g.moveTo(pts[i][0], pts[i][1]);
        g.lineTo(pts[i + 1][0], pts[i + 1][1]);
        g.stroke();
      }
    });
  }

  /* A straight joint, right across the tile, its weight wandering. */
  joint(x0, y0, x1, y1, w, v = 0.34) {
    const n = 9;
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const off = i === 0 || i === n ? 0 : this.r(-0.8, 0.8);
      pts.push([x0 + (x1 - x0) * t + (y1 === y0 ? 0 : off), y0 + (y1 - y0) * t + (y1 === y0 ? off : 0)]);
    }
    this.set(v);
    this.wrap(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w, (g) => {
      g.lineCap = 'butt';
      for (let i = 0; i < n; i += 1) {
        g.lineWidth = w * (0.75 + 0.5 * ((i * 7) % 5) / 5);
        g.beginPath();
        g.moveTo(pts[i][0], pts[i][1]);
        g.lineTo(pts[i + 1][0], pts[i + 1][1]);
        g.stroke();
      }
    });
  }

  /* A patch with a hard, cut edge: the shape a brush or a flake leaves. */
  patch(x, y, rx, ry, v, a = 1, sides = 11, rough = 0.35) {
    const q = Array.from({ length: sides }, () => 1 - this.r(rough));
    this.set(v, a);
    const st = this.g.fillStyle;
    this.wrap(x - rx, y - ry, x + rx, y + ry, (g) => {
      g.fillStyle = st;
      g.beginPath();
      for (let k = 0; k < sides; k += 1) {
        const u = (k / sides) * TAU;
        g.lineTo(x + Math.cos(u) * rx * q[k], y + Math.sin(u) * ry * q[k]);
      }
      g.closePath();
      g.fill();
    });
  }

  /* The paint itself: broad soft pools a little lighter and darker, so a big
   * face is not one flat number. */
  wash(n, r0, r1, amp) {
    for (let i = 0; i < n; i += 1) {
      const x = this.r(S);
      const y = this.r(S);
      const r = this.r(r0, r1);
      const q = Math.round(128 * (1 + this.r(-amp, amp)));
      this.wrap(x - r, y - r, x + r, y + r, (g) => {
        const f = g.createRadialGradient(x, y, 0, x, y, r);
        f.addColorStop(0, `rgba(${q},${q},${q},.7)`);
        f.addColorStop(0.65, `rgba(${q},${q},${q},.5)`);
        f.addColorStop(1, `rgba(${q},${q},${q},0)`);
        g.fillStyle = f;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      });
    }
  }

  /* A crack: it wanders, it forks, and one side of it has caught the light. */
  crack(x, y, len, w, dir) {
    let a = dir;
    let px = x;
    let py = y;
    const n = Math.max(5, Math.round(len / 13));
    const pts = [[x, y]];
    const forks = [];
    for (let i = 0; i < n; i += 1) {
      a += this.r(-0.75, 0.75);
      a += (dir - a) * 0.35;
      px += Math.cos(a) * (len / n);
      py += Math.sin(a) * (len / n);
      pts.push([px, py]);
      if (this.r() < 0.16) {
        const b = a + (this.r() < 0.5 ? -1 : 1);
        const l = len * this.r(0.08, 0.2);
        forks.push([[px, py], [px + Math.cos(b) * l * 0.5, py + Math.sin(b) * l * 0.5], [px + Math.cos(b + 0.4) * l, py + Math.sin(b + 0.4) * l]]);
      }
    }
    this.pen(pts.map(([u, v]) => [u + w * 0.7, v + w * 0.7]), w, 1.22, 0.8);
    this.pen(pts, w, 0.3);
    forks.forEach((k) => this.pen(k, w * 0.7, 0.34));
  }

  /* Rain down a wall: from a ledge, narrowing as it goes. */
  run(x, y, w, l, v, a) {
    this.set(v, a);
    const st = this.g.fillStyle;
    this.wrap(x - w, y, x + w, y + l, (g) => {
      g.fillStyle = st;
      g.beginPath();
      g.moveTo(x - w * 0.5, y);
      g.lineTo(x + w * 0.5, y);
      g.lineTo(x + w * 0.3, y + l * 0.55);
      g.lineTo(x + w * 0.08, y + l);
      g.lineTo(x - w * 0.16, y + l * 0.6);
      g.closePath();
      g.fill();
    });
  }

  /* A flake of paint gone: pale, with its lower lip inked. */
  chip(x, y, r) {
    const wide = r * this.r(1, 1.8);
    this.patch(x + 1.2, y + 1.6, wide, r * 0.8, 0.5, 0.9, 8, 0.45);
    this.patch(x, y, wide, r * 0.8, 1.42, 1, 8, 0.45);
  }

  /* Courses of blocks, each its own paint, lit along the top. `skip` of them
   * have no joint drawn on one side, so it is a wall and not a grid. */
  courses(rows, across, { w = 3, amp = 0.07, half = true, lit = 1.12, skip = 0.12, damp = () => {} } = {}) {
    const h = S / rows;
    const b = S / across;
    for (let i = 0; i < rows; i += 1) {
      const off = half && i % 2 ? b / 2 : 0;
      for (let k = 0; k < across; k += 1) {
        const x = off + k * b;
        const y = i * h;
        const v = 1 + this.r(-amp, amp);
        this.set(v);
        const st = this.g.fillStyle;
        this.set(v * lit);
        const top = this.g.fillStyle;
        this.wrap(x, y, x + b, y + h, (g) => {
          g.fillStyle = st;
          g.fillRect(x, y, b, h);
          g.fillStyle = top;
          g.fillRect(x + w, y + w * 0.5, b - 2 * w, Math.max(2, h * 0.07));
        });
      }
    }
    /* before the joints, or the damp would wash them out */
    damp();
    for (let i = 0; i < rows; i += 1) {
      const off = half && i % 2 ? b / 2 : 0;
      this.joint(0, i * h, S, i * h, w);
      for (let k = 0; k < across; k += 1) {
        if (this.r() > skip) {
          this.joint(off + k * b, i * h, off + k * b, (i + 1) * h, w * 0.85);
        }
      }
    }
  }
}

/*
 * THE SURFACES, in the order they lie in the texture. `m` is how many metres
 * of the world one tile covers. The first is no surface at all, for anything
 * nobody has named: it draws nothing and changes nothing.
 */
export const SURFACES = [
  { name: 'none', m: 8, draw: () => {} },

  { name: 'plaster', m: 5, draw: (p) => {
    p.wash(30, 50, 150, 0.09);
    for (let i = 0; i < 9; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(26, 70), p.r(14, 34), 1 + p.r(-0.06, 0.08), 0.75);
    }
    for (let i = 0; i < 7; i += 1) {
      p.run(p.r(S), p.r(S), p.r(8, 20), p.r(80, 210), 0.86, 0.6);
    }
    p.crack(90, 70, 190, 2.8, 1.1);
    p.crack(350, 300, 150, 2.6, 2.3);
    for (let i = 0; i < 4; i += 1) {
      p.chip(p.r(S), p.r(S), p.r(4, 8));
    }
  } },

  { name: 'concrete', m: 5.4, draw: (p) => {
    p.wash(34, 50, 150, 0.1);
    for (let i = 0; i < 2; i += 1) {
      const y = i * 256 + 8;
      p.set(1.16);
      p.g.fillRect(0, y + 2, S, 4);
      p.joint(0, y, S, y, 3.4);
      p.set(1.12);
      p.g.fillRect(150 + i * 200 + 2, y, 3, 256);
      p.joint(150 + i * 200, y, 150 + i * 200, y + 256, 3);
      for (const x of [40, 296]) {
        for (const d of [54, 200]) {
          p.patch(x + i * 60, y + d, 5, 5, 0.42, 1, 8, 0.1);
        }
      }
    }
    for (let i = 0; i < 10; i += 1) {
      p.run(p.r(S), (p.r() < 0.5 ? 8 : 264) + 2, p.r(10, 28), p.r(60, 200), 0.82, 0.55);
    }
    p.crack(60, 330, 170, 3, 0.7);
    p.crack(420, 40, 170, 2.8, 1.8);
    for (let i = 0; i < 7; i += 1) {
      p.chip(p.r(S), p.r() < 0.6 ? (p.r() < 0.5 ? 12 : 268) : p.r(S), p.r(4, 10));
    }
  } },

  /* A garden wall's blocks, and a kerb's. */
  { name: 'block', m: 3.2, draw: (p) => {
    p.courses(16, 8, { w: 2.8, amp: 0.08, lit: 1.12, damp: () => p.wash(14, 50, 130, 0.08) });
    for (let i = 0; i < 6; i += 1) {
      p.run(p.r(S), Math.floor(p.r(16)) * 32, p.r(12, 28), p.r(60, 160), 0.8, 0.5);
    }
    for (let i = 0; i < 6; i += 1) {
      p.chip(p.r(S), Math.floor(p.r(16)) * 32 + 4, p.r(4, 8));
    }
    p.crack(300, 130, 130, 2.6, 1.4);
  } },

  { name: 'asphalt', m: 9, draw: (p) => {
    p.wash(30, 50, 160, 0.09);
    for (let i = 0; i < 420; i += 1) {
      const q = p.r(1, 2.2);
      p.patch(p.r(S), p.r(S), q, q, p.r() < 0.5 ? 1.22 : 0.78, 0.8, 5, 0.3);
    }
    /* mended, and sealed round its edge */
    p.set(0.9, 0.85);
    p.g.fillRect(300, 60, 110, 170);
    p.joint(300, 60, 410, 60, 2.6, 0.55);
    p.joint(300, 230, 410, 230, 2.6, 0.55);
    p.joint(300, 60, 300, 230, 2.6, 0.55);
    p.joint(410, 60, 410, 230, 2.6, 0.55);
    p.patch(120, 400, 60, 32, 0.9, 0.8, 13, 0.3);
    p.crack(40, 120, 190, 2.4, 0.5);
    p.crack(200, 460, 200, 2.3, 5.6);
    p.crack(470, 330, 110, 2, 1.9);
  } },

  /* Any ground laid in one piece: a yard, a lot, a quay. No joints, so it can
   * run to the fog without a grid showing. */
  { name: 'slab', m: 12, draw: (p) => {
    p.wash(34, 60, 180, 0.09);
    for (let i = 0; i < 5; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(30, 80), p.r(16, 44), 0.9, 0.7, 15, 0.35);
    }
    for (let i = 0; i < 90; i += 1) {
      const q = p.r(0.9, 2.2);
      p.patch(p.r(S), p.r(S), q, q, p.r() < 0.5 ? 1.2 : 0.74, 0.9, 6, 0.3);
    }
    p.crack(30, 90, 190, 1.9, 0.35);
    p.crack(330, 250, 130, 1.8, 1.7);
    for (let i = 0; i < 3; i += 1) {
      p.chip(p.r(S), p.r(S), p.r(3, 5));
    }
  } },

  { name: 'paving', m: 3, draw: (p) => {
    p.courses(8, 4, { w: 3, amp: 0.06, lit: 1.07, skip: 0.04, damp: () => p.wash(14, 40, 120, 0.06) });
    p.crack(130, 40, 100, 2.4, 1.2);
    p.crack(390, 330, 110, 2.4, 0.4);
    for (let i = 0; i < 5; i += 1) {
      p.chip(Math.floor(p.r(8)) * 64, Math.floor(p.r(8)) * 64, p.r(4, 9));
    }
  } },

  /* Laid down a slope: rows of round ends, each lit on its shoulder. */
  { name: 'tile', m: 3, draw: (p) => {
    const rows = 9;
    const n = 12;
    const h = S / rows;
    const w = S / n;
    for (let i = 0; i < rows; i += 1) {
      for (let k = 0; k < n; k += 1) {
        const x = k * w;
        const y = i * h;
        const v = 1 + p.r(-0.1, 0.1);
        p.set(v);
        p.g.fillRect(x, y, w + 1, h + 1);
        p.set(v * 1.2);
        p.g.fillRect(x + w * 0.2, y + h * 0.12, w * 0.2, h * 0.68);
        p.set(v * 0.8);
        p.g.fillRect(x + w * 0.84, y, w * 0.16, h);
      }
    }
    p.wash(12, 60, 150, 0.08);
    for (let i = 0; i < rows; i += 1) {
      p.joint(0, i * h, S, i * h, 5, 0.42);
    }
    for (let k = 0; k < n; k += 1) {
      p.joint(k * w, 0, k * w, S, 2.2, 0.55);
    }
  } },

  /* Boards, lying: a fence, a deck, a clad wall. */
  { name: 'board', m: 1.9, draw: (p) => {
    const n = 8;
    const h = S / n;
    for (let i = 0; i < n; i += 1) {
      const y = i * h;
      p.set(1 + p.r(-0.12, 0.12));
      p.g.fillRect(0, y, S, h + 1);
      p.set(1.2, 0.9);
      p.g.fillRect(0, y + 2, S, 4);
      for (let k = 0; k < 2; k += 1) {
        const x = p.r(S);
        const v = y + p.r(0.35, 0.8) * h;
        const l = p.r(80, 200);
        p.pen([[x, v], [x + l * 0.35, v + p.r(-4, 4)], [x + l * 0.7, v + p.r(-4, 4)], [x + l, v]], 2, 0.66);
      }
      const jx = p.r(40, S - 40);
      p.joint(jx, y, jx, y + h, 2.8, 0.4);
      for (const d of [-10, 10]) {
        p.patch(jx + d, y + h * 0.5, 2.8, 2.8, 0.35, 1, 7, 0.1);
      }
    }
    for (let i = 0; i < n; i += 1) {
      p.joint(0, i * h, S, i * h, 4, 0.32);
    }
    for (let i = 0; i < 4; i += 1) {
      p.chip(p.r(S), Math.floor(p.r(n)) * h + 5, p.r(4, 8));
    }
  } },

  /* Painted steel, used: the paint is off along its edges, and it has bled. */
  { name: 'metal', m: 2.8, draw: (p) => {
    p.wash(20, 60, 170, 0.08);
    for (let i = 0; i < 30; i += 1) {
      const near = p.r() < 0.55;
      const x = p.r(S);
      const y = near ? (p.r() < 0.5 ? 0 : 256) + p.r(-8, 8) : p.r(S);
      const r = p.r(3, near ? 13 : 6);
      if (near && r > 6) {
        p.run(x, y, r * 1.5, p.r(30, 110), 0.7, 0.7);
      }
      p.chip(x, y, r);
    }
    for (let i = 0; i < 7; i += 1) {
      const x = p.r(S);
      const y = p.r(S);
      const l = p.r(30, 100);
      p.pen([[x, y], [x + l * 0.5, y - l * 0.08], [x + l, y - l * 0.2]], 1.9, 1.34, 0.9);
    }
    for (let i = 0; i < 4; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(30, 60), p.r(16, 30), 0.9, 0.7);
    }
  } },

  { name: 'grass', m: 4.6, draw: (p) => {
    p.wash(40, 40, 130, 0.14);
    for (let i = 0; i < 26; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(16, 44), p.r(10, 26), 1 + p.r(-0.12, 0.14), 0.7, 13, 0.5);
    }
    /* tufts: three blades up off one foot */
    for (let i = 0; i < 46; i += 1) {
      const x = p.r(S);
      const y = p.r(S);
      const h = p.r(12, 24);
      const v = i % 3 ? 0.66 : 1.34;
      for (let k = -1; k <= 1; k += 1) {
        p.pen([[x + k * 2, y], [x + k * h * 0.24, y - h * 0.55], [x + k * h * 0.62, y - h * (1 - 0.16 * Math.abs(k))]], 3.4, v);
      }
    }
  } },

  { name: 'dirt', m: 4.4, draw: (p) => {
    p.wash(36, 40, 140, 0.13);
    for (let i = 0; i < 16; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(24, 70), p.r(12, 30), 1 + p.r(-0.1, 0.1), 0.6, 13, 0.4);
    }
    for (let i = 0; i < 44; i += 1) {
      const x = p.r(S);
      const y = p.r(S);
      const r = p.r(2.6, 8);
      p.patch(x + 1.4, y + 1.8, r * 1.2, r * 0.85, 0.6, 1, 8, 0.2);
      p.patch(x, y, r * 1.15, r * 0.8, 1.24, 1, 8, 0.2);
    }
  } },

  /* Leaves in bunches: cut shapes over one another, pale over deep. */
  { name: 'leaf', m: 2.4, draw: (p) => {
    p.wash(24, 50, 130, 0.14);
    /* Each bunch is a fan off one twig, deep at its foot and pale at its
     * tips, and the deep ones go down first. */
    const n = 84;
    for (let i = 0; i < n; i += 1) {
      const cx = p.r(S);
      const cy = p.r(S);
      const lift = -0.24 + (0.46 * i) / n;
      const turn = p.r(TAU);
      const R = p.r(34, 54);
      p.patch(cx, cy + R * 0.3, R * 0.9, R * 0.6, 0.72 + lift * 0.4, 0.75, 12, 0.35);
      for (let k = 0; k < 9; k += 1) {
        const a = turn + (k / 9) * TAU + p.r(-0.25, 0.25);
        const x = cx + Math.cos(a) * R * 0.52;
        const y = cy + Math.sin(a) * R * 0.44;
        const r = R * p.r(0.4, 0.56);
        p.set(1 + lift + p.r(-0.05, 0.08) - Math.sin(a) * 0.08, 1);
        const st = p.g.fillStyle;
        p.wrap(x - r, y - r, x + r, y + r, (g) => {
          g.translate(x, y);
          g.rotate(a);
          g.fillStyle = st;
          g.beginPath();
          g.moveTo(-r, 0);
          g.quadraticCurveTo(-r * 0.1, -r * 0.8, r, 0);
          g.quadraticCurveTo(-r * 0.1, r * 0.8, -r, 0);
          g.fill();
        });
      }
    }
  } },

  { name: 'bark', m: 1.6, draw: (p) => {
    p.wash(20, 50, 130, 0.12);
    /* plates: long furrows, close together, that meet and part */
    for (let i = 0; i < 13; i += 1) {
      const x = ((i + p.r(-0.25, 0.25)) * S) / 13;
      const y = p.r(S);
      const l = p.r(300, 460);
      const pts = Array.from({ length: 8 }, (_, k) => [x + (k % 7 ? p.r(-12, 12) : 0), y + (l * k) / 7]);
      p.pen(pts.map(([u, v]) => [u + 6, v]), 6, 1.22, 0.9);
      p.pen(pts, p.r(5, 9), 0.46);
    }
  } },

  /* The slab poured in bays of six metres, for a ground that has nothing
   * but this on it: Hibari Yard's on Low (src/maps/built/index.js). Four
   * bays, each a shade off the next, and a sawn joint between. */
  { name: 'bays', m: 12, draw: (p) => {
    [1.035, 0.975, 0.985, 1.02].forEach((v, i) => {
      p.set(v);
      p.g.fillRect((i % 2) * (S / 2), (i >> 1) * (S / 2), S / 2, S / 2);
    });
    SURFACES[LAYER.slab].draw(p);
    for (const at of [0, S / 2]) {
      p.joint(at, 0, at, S, 1.8, 0.62);
      p.joint(0, at, S, at, 1.8, 0.62);
    }
  } },

  /* A wall in a room somebody lives in or goes to school in: the brush, a
   * roller's laps, a scuff here and there where a chair or a bag has caught
   * it, and nothing broken. Plaster's cracks and runs are for outdoors and
   * for places nobody looks after. */
  { name: 'painted', m: 4, draw: (p) => {
    p.wash(26, 60, 170, 0.07);
    for (let i = 0; i < 12; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(22, 60), p.r(50, 120), 1 + p.r(-0.05, 0.05), 0.7);
    }
    for (let i = 0; i < 7; i += 1) {
      const x = p.r(S);
      const y = p.r(S);
      const l = p.r(12, 34);
      p.pen([[x, y], [x + l * 0.5, y + p.r(-3, 3)], [x + l, y + p.r(-9, 9)]], p.r(1.8, 3), 0.76, 0.8);
    }
  } },
];

/* Its place in the texture, by name. */
export const LAYER = Object.freeze(Object.fromEntries(SURFACES.map((s, i) => [s.name, i])));

/*
 * Every tile, one byte a texel, `size` texels square, one after another. Each
 * is settled to an average of exactly 1, and is turned over on the way: the
 * page is drawn from the top down and a wall is read from the ground up. The
 * real world has a list of its own (src/maps/earth/drawing.js).
 */
export function drawSurfaces(size, list = SURFACES) {
  const data = new Uint8Array(size * size * list.length);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  list.forEach((surface, layer) => {
    g.setTransform(size / S, 0, 0, size / S, 0, 0);
    g.fillStyle = 'rgb(128,128,128)';
    g.fillRect(0, 0, S, S);
    surface.draw(new Hand(g, 7001 + layer * 977));
    const px = g.getImageData(0, 0, size, size).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) {
      sum += px[i];
    }
    const k = (128 * size * size) / sum;
    for (let y = 0; y < size; y += 1) {
      let at = (layer * size + (size - 1 - y)) * size;
      let from = y * size * 4;
      for (let x = 0; x < size; x += 1) {
        data[at] = Math.min(255, Math.round(px[from] * k));
        at += 1;
        from += 4;
      }
    }
  });
  return data;
}
