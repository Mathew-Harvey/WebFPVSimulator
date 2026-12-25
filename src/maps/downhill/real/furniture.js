/*
 * furniture.js: what a race brings up a mountain and what people have built
 * beside the track, for a track's own dress(B, K, F) to put where it stood.
 * Every one is drawn and solid, at whatever angle it is asked for.
 *
 * `way` is [dx, dz], a unit step along a thing's length. Places along the
 * track are s and how far out of its edge (`out`), on side 1, the left, or
 * -1; places in the world are x, z.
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

import { person } from '../build.js';
import { gable } from './gable.js';

/* `way` turned a quarter to the left. */
const left = ([x, z]) => [z, -x];
const spot = (c, way, u, v) => [c[0] + way[0] * u + way[1] * v, c[1] + way[1] * u - way[0] * v];

/* The place beside the track, and the way down it. */
export function beside(K, s, side, out) {
  const p = K.at(s, side * (K.course.halfAt(s) + out));
  return { x: p.x, z: p.z, way: [p.hx, p.hz], y: K.ground.floor(p.x, p.z) };
}

/* A RACE TENT, w by d, its roof four slopes to a point, a valance round it. */
export function tent(B, K, x, z, way, w = 3, d = 3, m = 'dhTent', trim = 'dhNavy') {
  const y = K.ground.land(x, z);
  const h = 2.3;
  const at = (u, v, up) => {
    const [a, b] = spot([x, z], way, u, v);
    return [a, y + up, b];
  };
  const nw = Math.max(1, Math.round(w / d));
  for (let k = 0; k < nw; k += 1) {
    const u0 = -w / 2 + (w * k) / nw;
    const u1 = u0 + w / nw;
    const c = at((u0 + u1) / 2, 0, h + 1.1);
    const q = [at(u0 - 0.1, d / 2 + 0.1, h), at(u1 + 0.1, d / 2 + 0.1, h), at(u1 + 0.1, -d / 2 - 0.1, h), at(u0 - 0.1, -d / 2 - 0.1, h)];
    const pos = [];
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = [q[i], q[(i + 1) % 4]];
      pos.push(...b, ...a, ...c, ...a, ...b, ...c);
    }
    B.raw(m, pos);
    for (const v of [d / 2, -d / 2]) {
      const e = spot([x, z], way, (u0 + u1) / 2, v);
      B.slab(trim, e[0], y + h - 0.24, e[1], way, w / nw, 0.26, 0.05, { name: 'tent', solid: false });
    }
  }
  for (const u of [w / 2, -w / 2]) {
    const e = spot([x, z], way, u, 0);
    B.slab(trim, e[0], y + h - 0.24, e[1], left(way), d, 0.26, 0.05, { name: 'tent', solid: false });
    for (const v of [d / 2, -d / 2]) {
      const p = spot([x, z], way, u, v);
      B.post('dhMetal', p[0], p[1], K.ground.land(p[0], p[1]) - 0.2, y + h, 0.04, { name: 'tent' });
    }
  }
  B.slab(null, x, y + h - 0.2, z, way, w, 0.7, d, { name: 'tent' });
  B.clearing(x, z, Math.sqrt(w * w + d * d) / 2 + 0.4);
}

/* A GRANDSTAND, `len` long and `rows` deep, that looks to the left of
 * `way`: steps of boards on a frame, people on most of it. */
export function stand(B, K, x, z, way, len, rows, full = 0.8) {
  const { R, ground } = K;
  const y = Math.max(...[[0, 0], [len / 2, 0], [-len / 2, 0]].map(([u, v]) => ground.land(...spot([x, z], way, u, v))));
  for (let r = 0; r < rows; r += 1) {
    const top = y + 0.45 + r * 0.42;
    const c = spot([x, z], way, 0, -r * 0.85);
    B.slab('dhTimber', c[0], top - 0.09, c[1], way, len, 0.09, 0.84, { name: 'stand' });
    B.slab('dhMetal', c[0], y - 0.4, c[1], way, len, top - y + 0.3, 0.7, { name: 'stand', solid: r === 0 || r === rows - 1 });
    for (let u = -len / 2 + 0.5; u < len / 2 - 0.3; u += 0.62) {
      if (R.chance(full)) {
        const p = spot([x, z], way, u + R.range(-0.08, 0.08), -r * 0.85);
        person(B, R, p[0], top, p[1], R.chance(0.6));
      }
    }
    B.slab(null, c[0], top, c[1], way, len, 1.6, 0.5, { name: 'crowd' });
  }
  const b = spot([x, z], way, 0, -rows * 0.85 + 0.3);
  for (const h of [0.5, 1.0]) {
    const [p, q] = [spot(b, way, -len / 2, 0), spot(b, way, len / 2, 0)];
    const t = y + 0.45 + (rows - 1) * 0.42 + h;
    B.bar('dhMetal', [p[0], t, p[1]], [q[0], t, q[1]], 0.035, { name: 'stand rail' });
  }
  B.clearing(x, z, len / 2 + 1);
}

/* A TOWER OF SCAFFOLD with a camera on it. */
export function mast(B, K, x, z, way, h = 5) {
  const y = K.ground.land(x, z);
  const c = [[0.9, 0.9], [0.9, -0.9], [-0.9, -0.9], [-0.9, 0.9]].map(([u, v]) => spot([x, z], way, u, v));
  c.forEach(([px, pz], i) => {
    B.post('dhMetal', px, pz, K.ground.land(px, pz) - 0.4, y + h + 1, 0.045, { name: 'scaffold' });
    const n = c[(i + 1) % 4];
    B.dress(() => {
      for (let k = 0; k < Math.floor(h / 2); k += 1) {
        B.cyl('dhMetal', [px, y + k * 2, pz], [n[0], y + k * 2 + 2, n[1]], 0.03, 5);
        B.cyl('dhMetal', [px, y + k * 2 + 2, pz], [n[0], y + k * 2 + 2, n[1]], 0.03, 5);
      }
    });
    B.bar('dhMetal', [px, y + h + 0.95, pz], [n[0], y + h + 0.95, n[1]], 0.03, { name: 'scaffold' });
  });
  B.slab('dhTimber', x, y + h - 0.08, z, way, 1.9, 0.08, 1.9, { name: 'scaffold' });
  B.slab('dhIron', x, y + h + 1.1, z, left(way), 0.7, 0.32, 0.26, { name: 'camera' });
  B.cap('dhIron', [x, y + h, z], [x, y + h + 1.1, z], 0.05, { name: 'camera' });
  person(B, K.R, x - way[0] * 0.5, y + h, z - way[1] * 0.5, false);
  B.clearing(x, z, 2);
}

/* A SCREEN, w wide, that looks to the left of `way`. */
export function screen(B, K, x, z, way, w = 7) {
  const y = K.ground.land(x, z);
  const h = w * 0.5;
  B.slab('dhIron', x, y + 2.4, z, way, w + 0.4, h + 0.4, 0.4, { name: 'screen' });
  for (const u of [-w / 2 + 0.3, w / 2 - 0.3]) {
    const p = spot([x, z], way, u, -0.35);
    B.post('dhMetal', p[0], p[1], y - 0.4, y + h + 2.8, 0.12, { name: 'screen' });
  }
  const f = left(way);
  B.prints.push({ c: [x, z], face: f, print: 'word', y: y + 2.6 + h / 2, w: w * 0.94, h: w * 0.235, d: 0.215 });
  B.clearing(x, z, w / 2);
}

/* A WALL along the track from s0 to s1: `h` metres over the ground at its
 * foot, `t` thick. */
export function wall(B, K, s0, s1, side, out, h = 0.8, t = 0.45, m = 'dhWallStone') {
  const n = Math.max(1, Math.round((s1 - s0) / 2));
  for (let k = 0; k < n; k += 1) {
    const a = beside(K, s0 + ((s1 - s0) * k) / n, side, out);
    const b = beside(K, s0 + ((s1 - s0) * (k + 1)) / n, side, out);
    const l = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z)) || 1;
    const y = Math.min(a.y, b.y);
    B.slab(m, (a.x + b.x) / 2, y - 0.5, (a.z + b.z) / 2, [(b.x - a.x) / l, (b.z - a.z) / l], l + 0.12, h + 0.5 + Math.abs(a.y - b.y), t, { name: 'wall' });
    B.clearing((a.x + b.x) / 2, (a.z + b.z) / 2, 1);
  }
}

/* A FENCE of posts and `rails` rails, or of netting where `net`. */
export function fence(B, K, s0, s1, side, out, { rails = 2, net = false, h = 1.1, m = 'dhTimber' } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / 2.4));
  let was = null;
  for (let k = 0; k <= n; k += 1) {
    const p = beside(K, s0 + ((s1 - s0) * k) / n, side, out);
    B.post(m, p.x, p.z, p.y - 0.4, p.y + h + 0.05, 0.06, { name: 'fence' });
    if (was) {
      for (let r = 0; r < rails; r += 1) {
        const y = h * (1 - r / Math.max(1, rails)) - 0.08;
        B.bar(m, [was.x, was.y + y, was.z], [p.x, p.y + y, p.z], 0.042, { name: 'fence' });
      }
      if (net) {
        const [a, b] = [was, p];
        const q = [[a.x, a.y + 0.08, a.z], [b.x, b.y + 0.08, b.z], [b.x, b.y + h, b.z], [a.x, a.y + h, a.z]];
        B.raw('dhNet', [...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3], ...q[1], ...q[0], ...q[2], ...q[2], ...q[0], ...q[3]]);
        const l = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z)) || 1;
        B.slab(null, (a.x + b.x) / 2, Math.min(a.y, b.y), (a.z + b.z) / 2, [(b.x - a.x) / l, (b.z - a.z) / l], l, h, 0.12, { name: 'net' });
      }
    }
    was = p;
  }
}

/* A MATTRESS strapped to what a rider could hit, facing back up the track. */
export function pad(B, K, x, z, way, y, m = 'dhNavy', w = 0.95, h = 1.7) {
  const across = left(way);
  B.dress(() => {
    /* three cushions, each fuller in its middle, and a strap round the waist
     * between them: one flat block of it read as a yellow door */
    const part = h / 3;
    for (let i = 0; i < 3; i += 1) {
      const u = y + 0.02 + part * i;
      B.slab(m, x, u + 0.03, z, across, w, part - 0.06, 0.24);
      B.slab(m, x, u + 0.075, z, across, w - 0.1, part - 0.15, 0.34);
      if (i) {
        B.slab('dhWire', x, u - 0.03, z, across, w - 0.03, 0.06, 0.2);
        B.slab('dhWhite', x, u - 0.022, z, across, 0.11, 0.044, 0.25);
      }
    }
  });
  /* and a race's own words sewn on the middle one, in the banners' one draw.
   * Never 'word', which hands every second one to a partner in turn */
  B.prints.push({
    c: [x, z], face: [-way[0], -way[1]], print: ['send', 'sim', 'brakes'][Math.abs(Math.floor(x + z)) % 3], y: y + 0.02 + h / 2, w: w - 0.13, h: (w - 0.13) / 4, d: 0.195,
  });
}

/* A BOARD on two posts beside the track, facing whoever comes down it. */
export function board(B, K, s, side, out, print = 'word', w = 4) {
  const p = beside(K, s, side, out);
  const across = left(p.way);
  const h = w / 4;
  B.slab('dhBanner', p.x, p.y + 1.3, p.z, across, w + 0.06, h + 0.06, 0.07, { name: 'board' });
  B.prints.push({ c: [p.x, p.z], face: [-p.way[0], -p.way[1]], print, y: p.y + 1.33 + h / 2, w, h, d: 0.05 });
  for (const u of [w / 2 - 0.3, -w / 2 + 0.3]) {
    const q = spot([p.x, p.z], across, u, 0);
    B.post('dhTimber', q[0] + p.way[0] * 0.09, q[1] + p.way[1] * 0.09, K.ground.land(q[0], q[1]) - 0.4, p.y + 1.4 + h, 0.05, { name: 'board' });
  }
}

/* A BRIDGE OVER THE TRACK at s, for a road or for whoever is watching:
 * `h` over the ground, `w` along the track, `len` across it. */
export function over(B, K, s, { h = 3.4, w = 3, len = 0, m = 'dhTimber', rail = 'dhTimber', leg = 'dhTimberDark', thick = 0.35 } = {}) {
  const p = K.at(s, 0);
  const way = [p.hx, p.hz];
  const across = left(way);
  const l = len || K.course.halfAt(s) * 2 + 5;
  const y = K.course.surf(s) + h;
  B.slab(m, p.x, y, p.z, across, l, thick, w, { name: 'bridge' });
  for (const v of [w / 2, -w / 2]) {
    const c = spot([p.x, p.z], across, 0, v);
    B.slab(rail, c[0], y + thick + 0.85, c[1], across, l, 0.12, 0.1, { name: 'bridge rail' });
    for (let u = -l / 2 + 0.1; u <= l / 2; u += (l - 0.2) / Math.max(2, Math.round(l / 1.6))) {
      const q = spot([p.x, p.z], across, u, v);
      B.post(rail, q[0], q[1], y + thick, y + thick + 0.9, 0.05, { name: 'bridge rail' });
    }
    for (const u of [-1, 1]) {
      const q = spot([p.x, p.z], across, u * Math.max(K.course.halfAt(s) + 0.8, l / 2 - 0.7), v * 0.86);
      B.post(leg, q[0], q[1], Math.min(y - 0.2, K.ground.land(q[0], q[1]) - 0.6), y, 0.15, { name: 'bridge' });
    }
  }
}

/* A TUNNEL over the track from s0 to s1: two walls, a roof, a face of stone
 * or concrete at each end, `h` high inside. What goes over it is the
 * hill's, the road's or the piste's; the roof is `thick`. `art` is what is
 * hung along both walls, a print a stretch: arrows the way the track goes,
 * and `art` itself on every third. Bare, it was four grey sides and the
 * plainest second and a half of the run. */
export function tunnel(B, K, s0, s1, { h = 2.9, m = 'dhConcrete', face = 'dhConcrete', thick = 0.7, out = 0.35, wing = 2.5, art = null } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / 2.5));
  for (let k = 0; k < n; k += 1) {
    const a = s0 + ((s1 - s0) * k) / n;
    const b = s0 + ((s1 - s0) * (k + 1)) / n;
    const c = K.at((a + b) / 2, 0);
    const way = [c.hx, c.hz];
    const half = K.course.halfAt((a + b) / 2) + out;
    const y = Math.max(K.course.surf(a), K.course.surf(b));
    const low = Math.min(K.course.surf(a), K.course.surf(b));
    for (const v of [half + 0.2, -half - 0.2]) {
      const q = spot([c.x, c.z], way, 0, v);
      B.slab(m, q[0], low - 0.6, q[1], way, b - a + 0.1, y - low + h + 0.6, 0.4, { name: 'tunnel' });
      if (art) {
        const on = v > 0 ? 1 : -1;
        const w = b - a;
        B.prints.push({
          c: q, face: left(way).map((u) => -u * on), print: k % 3 === (on > 0 ? 1 : 2) ? art : (on > 0 ? 'chevR' : 'chevL'), y: y + 1.05 + w / 8, w, h: w / 4, d: 0.215,
        });
      }
    }
    /* a footing along each wall, where it meets the ground */
    B.dress(() => {
      for (const v of [half - 0.1, 0.1 - half]) {
        const q = spot([c.x, c.z], way, 0, v);
        B.slab(face, q[0], low - 0.4, q[1], way, b - a + 0.1, y - low + 0.62, 0.24);
      }
    });
    B.slab(m, c.x, y + h, c.z, way, b - a + 0.1, thick, half * 2 + 0.8, { name: 'tunnel' });
    if (k === 0 || k === n - 1) {
      const e = K.at(k === 0 ? s0 : s1, 0);
      const across = left([e.hx, e.hz]);
      const t = K.course.surf(k === 0 ? s0 : s1);
      B.slab(face, e.x, t + h, e.z, across, half * 2 + 0.8 + wing * 2, thick + 0.35, 0.5, { name: 'tunnel' });
      for (const v of [1, -1]) {
        const q = spot([e.x, e.z], across, v * (half + 0.4 + wing / 2), 0);
        B.slab(face, q[0], Math.min(t, K.ground.land(q[0], q[1])) - 0.6, q[1], across, wing, t + h + 0.6 - Math.min(t, K.ground.land(q[0], q[1])), 0.5, { name: 'tunnel' });
      }
    }
  }
}

/* A SHED: timber on a plinth under a gable, w along `way` by d. */
export function shed(B, K, x, z, way, w = 5, d = 4, h = 2.6, { wall: side = 'dhCedarDark', roof = 'dhTileGrey', base = 'dhWallStone' } = {}) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const g = K.ground.land(...spot([x, z], way, (u * w) / 2, (v * d) / 2));
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  B.slab(base, x, lo - 0.6, z, way, w, hi - lo + 1, d, { name: 'shed' });
  B.slab(side, x, hi + 0.4, z, way, w - 0.1, h - 0.4, d - 0.1, { name: 'shed' });
  gable(B, roof, side, [x, z], way, w + 0.9, d + 0.9, hi + h + 0.05, 0.5, 0.18, 0.45);
  const f = left(way);
  const c = spot([x, z], way, 0, d / 2 - 0.05);
  B.slab('dhTimberDark', c[0], hi + 0.4, c[1], way, 1, 1.95, 0.08, { name: 'door' });
  B.panes.push({ m: 'dhWindow', f: { face: f, c: spot([x, z], way, w * 0.32, d / 2 - 0.05) }, d: 0.05, u0: -0.4, u1: 0.4, y0: hi + 1.2, y1: hi + 1.9, bare: { trim: 'dhFrame', shutter: 'dhShutter', built: false } });
  B.clearing(x, z, Math.max(w, d) * 0.62);
}
