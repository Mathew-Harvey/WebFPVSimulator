/*
 * mountain.js: the mountain round Raijin Ridge, a big mountain line cut
 * down a ridge: a bare summit with a hut and a small shrine, a red rock
 * slab, a timber step down, a pine chute through a dense forest, a fire
 * road and a canyon to jump, a rock garden, a cliff drop, and a finish
 * arena in the valley with stands full of people.
 *
 * The forest is real density, so the gaps between the trunks are flight
 * lines, and every pine is solid: a trunk and a canopy capsule standing on
 * its lowest tier, the North Pole's firs' rule. Nothing built here stands
 * on the line: every tree, rock and stand is placed only where it stays
 * clear of it.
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

import { pointAt } from './course.js';
import { hash2, outOf } from './ground.js';

/* A point `d` to the left of the line at s (negative is right), and the
 * unit vector pointing away from the line on that side. */
function beside(course, s, d) {
  const p = pointAt(course, s, {});
  const sd = d < 0 ? -1 : 1;
  return { x: p.x + p.hz * d, z: p.z - p.hx * d, out: [p.hz * sd, -p.hx * sd], hx: p.hx, hz: p.hz };
}

/* A group of people watching from beside the line, along it from s0 to
 * s1, `d` out (negative is the right), faced in. */
function watchers(B, R, K, ground, course, s0, s1, d, rows = 2) {
  const a = beside(course, s0, d);
  const b = beside(course, s1, d);
  if (!K.rectClear(K.clear, Math.min(a.x, b.x) - 0.5, Math.min(a.z, b.z) - 0.5, Math.max(a.x, b.x) + 0.5, Math.max(a.z, b.z) + 0.5, 0.4)) {
    return;
  }
  K.crowd(B, R, ground, [a.x, a.z], [b.x, b.z], rows, a.out, { barrier: 'dhTimber' });
  const far = Math.abs(d) + 1 + rows * 0.8;
  const c = beside(course, s0, Math.sign(d) * far);
  const e = beside(course, s1, Math.sign(d) * far);
  K.claimed.take(Math.min(a.x, b.x, c.x, e.x) - 0.5, Math.min(a.z, b.z, c.z, e.z) - 0.5, Math.max(a.x, b.x, c.x, e.x) + 0.5, Math.max(a.z, b.z, c.z, e.z) + 0.5);
}

/* The summit: a little shrine of timber with a rope over its door, a
 * cairn, a tall flag. */
function summit(B, R, K, ground, course) {
  const st = course.start;
  const x = st.x - 10;
  const z = st.z + 6;
  const y = ground.floor(x, z);
  K.claimed.take(x - 3, z - 3, x + 3, z + 3);
  B.box('dhStone', x - 1.6, y - 1, z - 1.6, x + 1.6, y + 0.6, z + 1.6, { name: 'shrine base' });
  B.box('dhTimber', x - 1.1, y + 0.6, z - 1.1, x + 1.1, y + 2.4, z + 1.1, { name: 'shrine' });
  B.prism('dhTimberDark', 'x', [[z - 1.6, y + 2.3], [z, y + 3.4], [z + 1.6, y + 2.3], [z + 1.6, y + 2.1], [z, y + 3.2], [z - 1.6, y + 2.1]], x - 1.5, x + 1.5);
  B.hidden(x - 1.5, y + 2.1, z - 1.6, x + 1.5, y + 3.0, z + 1.6, 'wall', 'shrine roof');
  B.dress(() => {
    B.cyl('dhWhite', [x + 1.15, y + 2.1, z - 1.0], [x + 1.15, y + 2.1, z + 1.0], 0.09, 6);
    for (const dz of [-0.5, 0, 0.5]) {
      B.box('dhWhite', x + 1.12, y + 1.6, z + dz - 0.08, x + 1.18, y + 2.05, z + dz + 0.08, { solid: false, fine: true });
    }
  });
  const fx = st.x - 4;
  const fz = st.z - 6;
  const fy = ground.floor(fx, fz);
  B.post('dhMetal', fx, fz, fy - 0.5, fy + 9, 0.07);
  B.box('dhYellow', fx + 0.05, fy + 7.2, fz - 0.03, fx + 2.8, fy + 8.9, fz + 0.03, { solid: false });
  K.rock(B, R, st.x - 6, st.z + 12, ground.floor(st.x - 6, st.z + 12), 1.3, 1.6, 'dhRockGrey');
}

/* A banner arch over the line at s: two timber poles outside it, the
 * banner between, over the riders' heads. Solid. */
function bannerArch(B, course, s, leg, m) {
  const p = pointAt(course, s, {});
  const y = course.surf(s);
  const w = leg.half + 0.8;
  const a = [p.x + p.hz * w, p.z - p.hx * w];
  const b = [p.x - p.hz * w, p.z + p.hx * w];
  B.post('dhTimberDark', a[0], a[1], y - 1, y + 5.2, 0.14);
  B.post('dhTimberDark', b[0], b[1], y - 1, y + 5.2, 0.14);
  const lo = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
  const hi = [Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  const tx = Math.abs(p.hx) * 0.06 + 0.02;
  const tz = Math.abs(p.hz) * 0.06 + 0.02;
  B.box(m, lo[0] - tx, y + 4.0, lo[1] - tz, hi[0] + tx, y + 5.0, hi[1] + tz, { name: 'banner' });
  /* printed on both sides */
  const n = Math.floor((w * 2) / 4) || 1;
  const each = Math.min(4, (w * 2 - 0.3) / n);
  for (const dir of [1, -1]) {
    for (let k = 0; k < n; k += 1) {
      const u = (k - (n - 1) / 2) * each;
      B.prints.push({
        c: [p.x + p.hz * u, p.z - p.hx * u], face: [p.hx * dir, p.hz * dir], print: (k + (dir > 0 ? 1 : 0)) % 2 ? 'word' : 'word2', y: y + 4.5, w: each, h: Math.min(0.96, each / 4), d: 0.1,
      });
    }
  }
}

/* A rope bridge over the canyon, its deck sagging between the banks:
 * planks you hit, ropes you see. */
function ropeBridge(B, K, ground, t, at) {
  const alongX = t.along === 'x';
  const e0 = (alongX ? t.z0 : t.x0) - 5;
  const e1 = (alongX ? t.z1 : t.x1) + 5;
  const pt = (u) => (alongX ? [at, u] : [u, at]);
  const y0 = ground.floor(...pt(e0)) + 0.2;
  const y1 = ground.floor(...pt(e1)) + 0.2;
  const n = 14;
  const sag = 2.2;
  for (let i = 0; i < n; i += 1) {
    const ta = i / n;
    const tb = (i + 1) / n;
    const ua = e0 + (e1 - e0) * ta;
    const ub = e0 + (e1 - e0) * tb;
    const tm = (ta + tb) / 2;
    const y = y0 + (y1 - y0) * tm - sag * 4 * tm * (1 - tm);
    if (alongX) {
      B.box('dhTimber', at - 0.8, y - 0.12, ua + 0.05, at + 0.8, y, ub - 0.05, { name: 'bridge plank' });
    } else {
      B.box('dhTimber', ua + 0.05, y - 0.12, at - 0.8, ub - 0.05, y, at + 0.8, { name: 'bridge plank' });
    }
  }
  for (const sd of [-1, 1]) {
    const o = at + sd * 0.85;
    const A = alongX ? [o, y0 + 1.0, e0] : [e0, y0 + 1.0, o];
    const C = alongX ? [o, y1 + 1.0, e1] : [e1, y1 + 1.0, o];
    B.wire('dhWire', A, C, sag, 0.03);
    for (const [P, y] of [[A, y0], [C, y1]]) {
      B.post('dhTimberDark', P[0], P[2], y - 1.5, y + 1.4, 0.1);
    }
  }
  K.claimed.take(...(alongX ? [at - 2, e0 - 2, at + 2, e1 + 2] : [e0 - 2, at - 2, e1 + 2, at + 2]));
}

/* A road under a gap: people on it either side of the jump, and what is
 * parked there, a truck and a team's tent on the fire road, a timber lorry
 * with its load on the logging road. It is as long as its cut is. */
function road(B, R, K, ground, course, t) {
  const leg = course.legs.find((l) => l.name === t.name);
  const p = pointAt(course, leg.s0, {});
  const alongX = t.along === 'x';
  const mid = alongX ? (t.z0 + t.z1) / 2 : (t.x0 + t.x1) / 2;
  const at = alongX ? p.x : p.z;
  for (const sd of [-1, 1]) {
    const u = at + sd * (leg.half + 4.5);
    const a = alongX ? [u, t.z0 + 1.2] : [t.x0 + 1.2, u];
    const b = alongX ? [u, t.z1 - 1.2] : [t.x1 - 1.2, u];
    K.crowd(B, R, ground, a, b, 2, alongX ? [sd, 0] : [0, sd], { barrier: 'dhTimber' });
  }
  /* All of it on the uphill side of the jump, side by side: a cut runs out
   * into the air on the other, where the hill has gone down from under it, and
   * a truck stood there with four metres of nothing under its wheels. */
  const u = at - 14.6;
  const aside = Math.min(3.4, (alongX ? t.z1 - t.z0 : t.x1 - t.x0) / 2 - 2.6);
  const lane = mid + aside;
  const y = t.floor;
  const log = t.name === 'Logging road gap';
  const box = (m, a0, a1, y0, y1, w, o) => (alongX
    ? B.box(m, u + a0, y + y0, lane - w, u + a1, y + y1, lane + w, o)
    : B.box(m, lane - w, y + y0, u + a0, lane + w, y + y1, u + a1, o));
  if (log) {
    box('dhIron', -4.4, 1.6, 0.62, 0.86, 1.05, { name: 'lorry bed' });
    box('dhRed', 1.7, 3.7, 0.5, 2.7, 1.1, { name: 'lorry cab' });
    box('dhWindow', 3.7, 3.74, 1.6, 2.4, 0.9, { solid: false });
    const L = (k, h) => (alongX ? [[u - 4.6, y + h, lane + k], [u + 1.3, y + h, lane + k]] : [[lane + k, y + h, u - 4.6], [lane + k, y + h, u + 1.3]]);
    for (const [k, h] of [[-0.7, 1.12], [-0.1, 1.12], [0.55, 1.12], [-0.4, 1.62], [0.25, 1.62], [-0.08, 2.1]]) {
      const [a, b] = L(k, h);
      B.cap('dhTimber', a, b, 0.28, { kind: 'wall', name: 'logs' });
    }
  } else {
    box('dhWhite', -2.6, 1.0, 0.5, 1.5, 1.0, { name: 'truck' });
    box('dhWhite', 1.0, 2.6, 0.5, 2.3, 1.0, { name: 'truck cab' });
    box('dhWindow', 2.6, 2.64, 1.5, 2.1, 0.8, { solid: false });
    /* a door's window each side, a stripe all round, its chassis, lamps and a
     * load under a sheet: it was two white boxes */
    box('dhWindow', 1.4, 2.25, 1.55, 2.08, 1.015, { solid: false });
    box('dhTeal', -2.62, 2.62, 1.0, 1.2, 1.02, { solid: false });
    box('dhIron', -2.66, 2.68, 0.38, 0.5, 0.94, { solid: false });
    box('dhYellow', 2.6, 2.66, 0.72, 0.9, 0.86, { solid: false });
    box('dhNavy', -2.4, 0.7, 1.5, 1.95, 0.86, { name: 'load' });
  }
  B.dress(() => {
    for (const k of log ? [-3.8, -2.8, 0.9, 2.8] : [-1.8, 1.6]) {
      for (const sd of [-1, 1]) {
        B.ball('dhIron', alongX ? u + k : lane + sd, y + 0.42, alongX ? lane + sd : u + k, 0.42, 1);
      }
    }
  });
  K.tent(B, ...(alongX ? [at - 16, mid - aside] : [mid - aside, at - 16]), y, 4, 4, log ? 'dhTent' : 'dhTentRed', { table: true });
}

/*
 * THE WATERFALL at the top end of a gap's gorge: the stream comes over the
 * lip in one white fold between two shoulders of rock, breaks on a ledge
 * and goes under the jump. Drawn only, water being what a quad gets wet in:
 * the rock behind it is the hill, and that is solid.
 */
function waterfall(B, R, K, ground, course, t) {
  const alongX = t.along === 'x';
  const mid = alongX ? (t.z0 + t.z1) / 2 : (t.x0 + t.x1) / 2;
  const wide = (alongX ? t.z1 - t.z0 : t.x1 - t.x0) / 2;
  const lo = alongX ? t.x0 : t.z0;
  const hi = alongX ? t.x1 : t.z1;
  const at = (u, d) => (alongX ? [u, mid + d] : [mid + d, u]);
  const tops = [ground.hill(...at(lo - 5, 0)), ground.hill(...at(hi + 5, 0))];
  const up = tops[1] > tops[0] ? 1 : -1;
  const end = up > 0 ? hi : lo;
  const top = Math.max(...tops);
  const fall = top - t.floor;
  if (fall < 3) {
    return;
  }
  const sheet = (m, u, w, y0, y1, d = 0.12) => {
    const [ax, az] = at(u - d, -w);
    const [bx, bz] = at(u + d, w);
    B.box(m, Math.min(ax, bx), y0, Math.min(az, bz), Math.max(ax, bx), y1, Math.max(az, bz), { solid: false });
  };
  const face = end - up * 4.4;
  const w = Math.min(wide * 0.42, 2.6);
  const ledge = t.floor + fall * 0.34;
  /* the rock it falls down: a step you hit, and the shoulders either side */
  const [sx0, sz0] = at(end + up * 1.5, -w - 0.8);
  const [sx1, sz1] = at(face + up * 0.25, w + 0.8);
  B.hidden(Math.min(sx0, sx1), t.floor - 1, Math.min(sz0, sz1), Math.max(sx0, sx1), top - 0.1, Math.max(sz0, sz1), 'wall', 'fall');
  /* drawn as the other rock beside a jump is (./nature.js drawLedges) */
  const rockAt = (front, half, y1) => B.ledges.push({ alongX: !alongX, u0: mid - half, u1: mid + half, front, sd: up, y0: t.floor - 1, y1 });
  rockAt(face + up * 0.25, w + 0.8, top - 0.1);
  const [lx0, lz0] = at(face + up * 0.4, -w - 0.5);
  const [lx1, lz1] = at(face - up * 1.0, w + 0.5);
  B.hidden(Math.min(lx0, lx1), t.floor - 1, Math.min(lz0, lz1), Math.max(lx0, lx1), ledge, Math.max(lz0, lz1), 'wall', 'fall ledge');
  rockAt(face - up * 1.0, w + 0.5, ledge);
  sheet('dhWater', face, w * 0.8, ledge - 0.1, top + 0.02);
  sheet('dhWater', face - up * 1.12, w * 0.98, t.floor - 0.2, ledge + 0.06);
  B.dress(() => {
    /* the white in it: a few broad folds and many threads, no two the same
     * length, some gone before the bottom and some begun half way */
    for (let k = 0; k < 26; k += 1) {
      const d = R.range(-1, 1) * w * 0.76;
      const fat = k < 6 ? R.range(0.16, 0.34) : R.range(0.03, 0.09);
      const up2 = k % 2 === 0;
      const y0 = up2 ? ledge : t.floor;
      const y1 = up2 ? top : ledge;
      const from = R.chance(0.6) ? 0 : R.range(0, 0.45);
      const to = R.chance(0.55) ? 1 : R.range(0.55, 0.95);
      const a = at(face - up * (up2 ? 0.1 : 1.2), up2 ? d : d * 1.2);
      const h = y1 - y0;
      B.cyl('dhWhite', [a[0], y1 - h * from, a[1]], [a[0], y1 - h * to, a[1]], fat, 7, fat * R.range(0.5, 0.95));
    }
    /* and where it breaks */
    for (let k = 0; k < 24; k += 1) {
      const low = k > 7;
      const c = at((low ? face - up * R.range(1.3, 2.7) : face - up * R.range(0.2, 0.9)), R.range(-w, w));
      B.ball('dhWhite', c[0], (low ? t.floor + 0.1 : ledge + 0.06), c[1], R.range(0.22, 0.72), 0.55);
    }
  });
  for (const sd of [-1, 1]) {
    for (const [u, r] of [[0.2, 1.7], [2.6, 1.1]]) {
      const c = at(face - up * u, sd * (w + r * 0.9));
      K.rock(B, R, c[0], c[1], t.floor, r, u < 1 ? fall * 0.75 : 1.2, 'dhRockGrey');
    }
  }
}

/* A yard by the line where a deck starts: the sawmill's, a shed open to the
 * trail with the saw in it and logs stacked beside; the boathouse's, a shed
 * with the boats drawn up. Put down where the ground beside the line is
 * free, and turned to face it. */
function yard(B, R, K, ground, course, leg, kind) {
  for (const sd of [1, -1]) {
    for (let f = 0; f <= 1; f += 0.1) {
      const s = leg.s0 - 6 + (leg.s1 - leg.s0) * f;
      const c = beside(course, s, sd * (leg.half + 7));
      const box = [c.x - 4.6, c.z - 4.6, c.x + 4.6, c.z + 4.6];
      if (!K.rectClear(K.clear, ...box, 1.4) || !K.claimed.free(...box, 0.4)) {
        continue;
      }
      const { lo, hi } = K.spanOf(ground, c.x - 3, c.z - 3, c.x + 3, c.z + 3);
      if (hi - lo > 4.2) {
        continue;
      }
      K.claimed.take(...box);
      const y = hi + 0.15;
      const ax = Math.abs(c.hx) > 0.5;
      const rect = (m, u0, u1, d0, d1, y0, y1, o) => {
        /* u along the line, d out from the middle away from it */
        const x0 = ax ? c.x + u0 : c.x + c.out[0] * d0;
        const x1 = ax ? c.x + u1 : c.x + c.out[0] * d1;
        const z0 = ax ? c.z + c.out[1] * d0 : c.z + u0;
        const z1 = ax ? c.z + c.out[1] * d1 : c.z + u1;
        B.box(m, Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), o);
      };
      rect('dhStone', -3.6, 3.6, -2.8, 2.8, lo - 1, y, { name: 'yard floor' });
      rect('dhTimber', -3.3, 3.3, 2.3, 2.5, y, y + 3.0, { name: 'shed wall' });
      for (const e of [-1, 1]) {
        rect('dhTimberDark', e * 3.3 - 0.1, e * 3.3 + 0.1, -0.6, 2.5, y, y + 3.0, { name: 'shed wall' });
        rect('dhTimberDark', e * 3.2 - 0.14, e * 3.2 + 0.14, -2.4, -2.12, y, y + 3.5, { name: 'shed post' });
      }
      /* the roof, one pitch down to the back, in sheets */
      for (let k = 0; k < 4; k += 1) {
        const d0 = -3.0 + k * 1.55;
        rect(k % 2 ? 'dhRed' : 'dhTimberDark', -3.9, 3.9, d0, d0 + 1.7, y + 3.62 - k * 0.2, y + 3.76 - k * 0.2, { name: 'shed roof' });
      }
      const line = (m, u0, u1, d, h, r0) => {
        const a = ax ? [c.x + u0, y + h, c.z + c.out[1] * d] : [c.x + c.out[0] * d, y + h, c.z + u0];
        const b = ax ? [c.x + u1, y + h, c.z + c.out[1] * d] : [c.x + c.out[0] * d, y + h, c.z + u1];
        B.cap(m, a, b, r0, { kind: 'wall', name: 'log' });
      };
      if (kind === 'saw') {
        rect('dhTimber', -2.6, 1.6, 0.2, 1.1, y, y + 0.8, { name: 'saw bench' });
        line('dhTimber', -2.3, 1.1, 0.65, 1.08, 0.27);
        rect('dhMetal', 1.1, 1.16, 0.25, 1.05, y + 0.8, y + 1.7, { name: 'saw' });
        for (const [k, h] of [[-1.7, 0.3], [-1.1, 0.3], [-0.5, 0.3], [-1.4, 0.82], [-0.8, 0.82], [-1.1, 1.34]]) {
          line(h > 0.5 ? 'dhTimber' : 'dhTimberDark', -2.9, 1.5, k - 0.6, h, 0.29);
        }
      } else {
        [['dhTeal', -1.7], ['dhYellow', 0.4], ['dhRed', 2.3]].forEach(([m, u]) => {
          rect(m, u - 0.55, u + 0.55, -1.7, 1.5, y + 0.12, y + 0.62, { name: 'boat' });
          rect('dhTimber', u - 0.4, u + 0.4, -1.5, 1.3, y + 0.62, y + 0.66, { solid: false });
        });
        rect('dhWhite', -2.6, 2.6, 2.16, 2.3, y + 1.4, y + 2.6, { solid: false });
      }
      return;
    }
  }
}

/*
 * THE LOG DECK, the line carried out over the slope on a crib: whole logs
 * laid along it one on another down to the hill, the ends of the ones laid
 * across showing between them, a post down over each joint and a rail along
 * its edge. The deck and the fill under it are the course's own slab, so it
 * is solid from the boards to the ground, and it looks it.
 */
function logDeck(B, R, K, ground, course, leg) {
  const bay = 4;
  for (const sd of [-1, 1]) {
    for (let s = leg.s0 + leg.f.ramp * 0.5; s < leg.s1 - 0.5; s += bay) {
      const e = Math.min(s + bay, leg.s1 - 0.1);
      const a = beside(course, s, sd * (leg.half + 0.1));
      const b = beside(course, e, sd * (leg.half + 0.1));
      const ya = course.surf(s) - 0.24;
      const yb = course.surf(e) - 0.24;
      const low = Math.min(ground.hill(a.x, a.z) - ya, ground.hill(b.x, b.z) - yb);
      const n = Math.min(16, Math.ceil(-low / 0.42) + 1);
      B.dress(() => {
        for (let k = 0; k < n; k += 1) {
          const y = -k * 0.42;
          const r = 0.215 + 0.03 * hash2(k, Math.round(s), 5);
          B.cyl(k % 2 ? 'dhTimberDark' : 'dhTimber', [a.x, ya + y, a.z], [b.x, yb + y, b.z], r, 8);
          if (k % 2 === 1) {
            /* the end of one laid across, a hand proud of the pile */
            const q = beside(course, s + 0.35, sd * (leg.half - 0.2));
            const o = beside(course, s + 0.35, sd * (leg.half + 0.42));
            B.cyl('dhTimber', [q.x, ya + y + 0.2, q.z], [o.x, ya + y + 0.2, o.z], 0.17, 8);
          }
        }
        const f = beside(course, s, sd * (leg.half + 0.34));
        B.cyl('dhTimberDark', [f.x, ya + Math.max(low, -6) - 0.3, f.z], [f.x, ya + 0.3, f.z], 0.12, 8);
      });
    }
  }
  /* the way on and the way off, painted, so its edge is seen in time */
  for (const s of [leg.s1 - 0.22]) {
    const q = K.legBox(course, leg, s - 0.16, s + 0.16, -leg.half + 0.1, leg.half - 0.1);
    B.paint('dhBannerYellow', q.x0, course.surf(s) + 0.005, q.z0, q.x1, course.surf(s) + 0.02, q.z1);
  }
}

/* The finish arena: stands of timber on both sides of the last leg, the
 * crowd on them, team tents behind, banners. */
function arena(B, R, K, ground, course, leg) {
  const w = leg.half;
  for (const sd of [-1, 1]) {
    const a = beside(course, leg.s0 + 1, sd * (w + 0.6));
    const b = beside(course, leg.s1 - 1, sd * (w + 0.6));
    K.crowd(B, R, ground, [a.x, a.z], [b.x, b.z], 2, a.out, { barrier: 'dhMetal' });
    /* the stand: four tiers going back, each a step higher */
    const base = Math.max(ground.floor(a.x, a.z), ground.floor(b.x, b.z));
    for (let k = 0; k < 4; k += 1) {
      const d0 = w + 3 + k * 1.4;
      const d1 = d0 + 1.4;
      const c0 = beside(course, leg.s0 + 1, sd * d0);
      const c1 = beside(course, leg.s1 - 1, sd * d1);
      const y = base + 0.6 + k * 0.7;
      B.box(k % 2 ? 'dhTimber' : 'dhTimberDark', Math.min(c0.x, c1.x), base - 1, Math.min(c0.z, c1.z), Math.max(c0.x, c1.x), y, Math.max(c0.z, c1.z), { name: 'stand' });
      B.dress(() => {
        for (let s = leg.s0 + 1.5; s < leg.s1 - 1.5; s += 0.8) {
          if (R.chance(0.2)) {
            continue;
          }
          const q = beside(course, s, sd * (d0 + 0.7));
          K.person(B, R, q.x, y, q.z, R.chance(0.4));
        }
      });
    }
    const f0 = beside(course, leg.s0 + 1, sd * (w + 3));
    const f1 = beside(course, leg.s1 - 1, sd * (w + 3 + 5.6));
    B.hidden(Math.min(f0.x, f1.x), base, Math.min(f0.z, f1.z), Math.max(f0.x, f1.x), base + 0.6 + 3 * 0.7 + 1.7, Math.max(f0.z, f1.z), 'wall', 'crowd');
    for (let s = leg.s0 + 3; s < leg.s1 + 6; s += 6) {
      const q = beside(course, Math.min(s, leg.s1 - 0.1), sd * (w + 13));
      K.tent(B, q.x, q.z, ground.floor(q.x, q.z), 4.5, 4.5, R.chance(0.5) ? 'dhTent' : 'dhTentRed', { table: true });
    }
    const all0 = beside(course, leg.s0, sd * (w + 0.3));
    const all1 = beside(course, leg.s1, sd * (w + 17));
    K.claimed.take(Math.min(all0.x, all1.x), Math.min(all0.z, all1.z), Math.max(all0.x, all1.x), Math.max(all0.z, all1.z));
  }
  bannerArch(B, course, leg.s0 + 2, leg, 'dhBannerYellow');
}

/* Which way the crowd stands at a feature: how far down its leg, from and
 * to, how far out from the edge, and how many deep. */
const WATCH = {
  step: [0.4, 0.78, 1.4, 2],
  drop: [0.25, 0.7, 1.6, 2],
  gap: [0.66, 0.97, 1.5, 2],
};

export function buildMountain(B, course, ground, R, K) {
  const legNamed = (name) => course.legs.find((l) => l.name === name);
  const legsWith = (flag) => course.legs.filter((l) => l[flag]);

  summit(B, R, K, ground, course);
  arena(B, R, K, ground, course, legNamed('Finish arena'));
  for (const leg of course.legs) {
    if (leg.f && leg.f.crib) {
      logDeck(B, R, K, ground, course, leg);
    }
  }
  for (const t of ground.trenches) {
    if (t.water) {
      const leg = legNamed(t.name);
      const p = pointAt(course, leg.s0, {});
      /* two bridges, each where both banks stand level with each other
       * and well over the water, one each side of the line */
      const line = t.along === 'x' ? p.x : p.z;
      const ends = t.along === 'x' ? [t.x0, t.x1] : [t.z0, t.z1];
      if (t.name === 'Waterfall gap') {
        waterfall(B, R, K, ground, course, t);
      }
      for (const dir of [1, -1]) {
        for (let k = 11; k < 160; k += 1) {
          const at = line + dir * k;
          if (at - 2 < ends[0] || at + 2 > ends[1]) {
            break;
          }
          const e0 = (t.along === 'x' ? t.z0 : t.x0) - 5;
          const e1 = (t.along === 'x' ? t.z1 : t.x1) + 5;
          const y0 = t.along === 'x' ? ground.floor(at, e0) : ground.floor(e0, at);
          const y1 = t.along === 'x' ? ground.floor(at, e1) : ground.floor(e1, at);
          const pads = t.along === 'x' ? [[at, e0], [at, e1]] : [[e0, at], [e1, at]];
          if (Math.abs(y0 - y1) < 4 && Math.min(y0, y1) > t.floor + 5 && pads.every(([x, z]) => K.clear(x, z) > 1.5)) {
            ropeBridge(B, K, ground, t, at);
            break;
          }
        }
      }
    } else if (t.name.includes('road')) {
      road(B, R, K, ground, course, t);
    }
  }
  yard(B, R, K, ground, course, legNamed('Sawmill deck'), 'saw');
  yard(B, R, K, ground, course, legNamed('Boathouse deck'), 'boats');

  /* banners over the line at the features */
  ['Timber step down', 'Rock garden', 'First twin', 'Quarry step', 'River stones', 'Rhythm one'].forEach((name, i) => {
    const leg = legNamed(name);
    bannerArch(B, course, leg.s0 + 1.8, leg, i % 2 ? 'dhBannerYellow' : 'dhBanner');
  });

  /* the people out on the hill, at the features */
  const sOf = (leg, f) => leg.s0 + (leg.s1 - leg.s0) * f;
  for (const leg of course.legs) {
    const w = leg.f && WATCH[leg.f.kind];
    if (!w || leg.name === 'Arena jump') {
      continue;
    }
    for (const sd of [-1, 1]) {
      /* stepped along a little, so the two sides are not one wall */
      const d = sd < 0 ? 0.05 : 0;
      watchers(B, R, K, ground, course, sOf(leg, w[0] + d), sOf(leg, Math.min(0.98, w[1] + d)), sd * (leg.half + w[2]), w[3]);
    }
  }
  for (const leg of legsWith('rocks')) {
    watchers(B, R, K, ground, course, sOf(leg, 0.2), sOf(leg, 0.6), (leg.index % 2 ? 1 : -1) * (leg.half + 3.2), 1);
  }
  const arenaJump = legNamed('Arena jump');
  for (const sd of [-1, 1]) {
    watchers(B, R, K, ground, course, sOf(arenaJump, 0.35), sOf(arenaJump, 0.7), sd * (arenaJump.half + 1.6), 3);
  }
  for (const leg of legsWith('slab')) {
    watchers(B, R, K, ground, course, sOf(leg, 0.1), sOf(leg, 0.35), leg.half + 2, 1);
  }

  /* THE ROCK GARDENS: boulders down both edges of the line, and more on
   * the summit, by the slabs and round the cliffs. */
  let rocksN = 0;
  const boulder = (x, z, r, h, m) => {
    if (K.clear(x, z) < r + 0.3 || !K.claimed.free(x - r, z - r, x + r, z + r)) {
      return;
    }
    K.rock(B, R, x, z, ground.floor(x, z), r, h, m);
    K.claimed.take(x - r, z - r, x + r, z + r);
    rocksN += 1;
  };
  /* each garden has its own stone: the ridge's red, the quarry's pale
   * blocks, the river's low rounded ones */
  const STONE = {
    'Rock garden': [0.5, 1.4, 'dhRock', 'dhRockDark', 1.1],
    'Boulder run': [0.7, 2.3, 'dhRock', 'dhRockDark', 1.1],
    'Quarry rocks': [0.8, 2.6, 'dhRockGrey', 'dhStone', 1.35],
    'River stones': [0.5, 1.6, 'dhRockGrey', 'dhStoneDark', 0.7],
  };
  for (const garden of legsWith('rocks')) {
    const [r0, r1, m0, m1, tall] = STONE[garden.name];
    for (let s = garden.s0; s < garden.s1; s += 1.8) {
      for (const sd of [-1, 1]) {
        const r = R.range(r0, r1);
        const q = beside(course, s, sd * (garden.half + r + R.range(0.4, 2.5)));
        boulder(q.x, q.z, r, r * tall * R.range(0.75, 1.3), R.chance(0.3) ? m1 : m0);
      }
    }
  }
  for (const leg of [...course.legs.filter((l) => l.f && l.f.kind === 'drop' && !l.f.crib), ...legsWith('slab'), legNamed('Ridge chute')]) {
    for (let s = leg.s0; s < leg.s1; s += 3) {
      for (const sd of [-1, 1]) {
        if (R.chance(0.5)) {
          const r = R.range(0.8, 2.2);
          const q = beside(course, s, sd * (leg.half + r + R.range(1, 6)));
          boulder(q.x, q.z, r, r * R.range(0.7, 1.3), R.chance(0.5) ? 'dhRockGrey' : 'dhRock');
        }
      }
    }
  }

  /* THE FOREST: a jittered lattice over the whole hill, thick in clumps
   * and where the trail runs through the trees, thin on the bare summit,
   * none in the trenches or on the line. */
  const chutes = legsWith('forest').map((leg) => {
    const a = pointAt(course, leg.s0 - 6, {});
    const b = pointAt(course, leg.s1 + 4, {});
    return [Math.min(a.x, b.x) - 18, Math.max(a.x, b.x) + 18, Math.min(a.z, b.z) - 18, Math.max(a.z, b.z) + 18];
  });
  const inChute = (x, z) => chutes.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const top = course.start.h;
  let trees = 0;
  const lattice = 6.5;
  const far = ground.style.plot + 9;
  for (let gz = -far; gz < far; gz += lattice) {
    for (let gx = -far; gx < far; gx += lattice) {
      const i = Math.round(gx / lattice);
      const j = Math.round(gz / lattice);
      const x = gx + hash2(i, j, 3) * lattice;
      const z = gz + hash2(i, j, 7) * lattice;
      if (outOf(ground.style, x, z) > far) {
        continue;
      }
      const y = ground.floor(x, z);
      const clump = hash2(Math.floor(x / 26), Math.floor(z / 26), 11);
      let p = clump > 0.45 ? 0.75 : 0.18;
      if (inChute(x, z)) {
        p = 0.9;
      }
      if (y > top - 10) {
        p *= 0.15;
      }
      if (hash2(i, j, 13) > p) {
        continue;
      }
      const c = K.clear(x, z);
      if (c < 1.6) {
        continue;
      }
      let inTrench = false;
      for (const t of ground.trenches) {
        if (x > t.x0 - 5 && x < t.x1 + 5 && z > t.z0 - 5 && z < t.z1 + 5) {
          inTrench = true;
        }
      }
      if (inTrench || !K.claimed.free(x - 0.6, z - 0.6, x + 0.6, z + 0.6)) {
        continue;
      }
      const h = c < 6 ? R.range(9, 14) : R.range(8, 17);
      K.pine(B, R, x, z, y, h, c < 5 ? c + 0.4 : Infinity);
      trees += 1;
    }
  }
  return { trees, rocks: rocksN };
}
