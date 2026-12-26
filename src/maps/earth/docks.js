/*
 * docks.js: what stands on an industrial yard: containers in stacks, and
 * where the yard ends at a straight quay, the cranes that load the ships.
 *
 * The map says where the yards and the water are and never what is on them,
 * so this is dealt, from a grid over the Earth: a stack is where it was when
 * a pilot comes back. A beach is no quay, and nothing stands on a road.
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

import { inRing } from './live.js';
import { seeded } from './styles.js';

const STEP = 34;
const PAINT = ['ewSignRed', 'ewSignBlue', 'ewOrange', 'ewSignGreen', 'ewWhite', 'ewSlate', 'ewClay', 'ewYellow'];
/* A quay is at least this straight, and its cranes this far apart. */
const QUAY = 120;
const APART = 125;
/* How far back from the quay the stacks stand close. */
const DEEP = 260;

const pick = (r) => PAINT[Math.floor(r * PAINT.length) % PAINT.length];
const holds = (b, x, y) => x >= b[0] && x < b[2] && y >= b[1] && y < b[3];
const wider = (b, d) => [b[0] - d, b[1] - d, b[2] + d, b[3] + d];
const on = (list, x, y) => list.some((f) => holds(f.box, x, y) && inRing(f.rings[0], x, y));

/* The straight edges of the water with a yard on them, water on the left. */
export function quays(world, box) {
  const wide = wider(box, 30);
  const works = world.find('works', wide);
  if (!works.length) {
    return [];
  }
  const sand = world.find('green', wide).filter((f) => f.kind === 'sand' || f.kind === 'wood');
  const out = [];
  for (const { line } of world.find('shores', box)) {
    /* a bend of a few degrees is still one quay */
    for (let i = 0; i + 1 < line.length;) {
      const a = line[i];
      let j = i + 1;
      const way = ([p, q], [r, s]) => Math.atan2(s - q, r - p);
      const turn = way(a, line[j]);
      while (j + 1 < line.length && Math.abs(Math.sin(way(line[j], line[j + 1]) - turn)) < 0.05 && Math.cos(way(line[j], line[j + 1]) - turn) > 0) {
        j += 1;
      }
      const b = line[j];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      i = j;
      if (l < QUAY) {
        continue;
      }
      const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const back = [u[1], -u[0]];
      const at = (s, d) => [a[0] + u[0] * s + back[0] * d, a[1] + u[1] * s + back[1] * d];
      const dry = [0.2, 0.5, 0.8].filter((t) => on(works, ...at(l * t, 25)) && !on(sand, ...at(l * t, 14)));
      if (dry.length > 1) {
        out.push({ a, l, u, back, at });
      }
    }
  }
  return out;
}

/* A ship to shore crane at c on the quay, its boom out over the water. */
function crane(M, c, q, g, name) {
  const paint = ['ewSignRed', 'ewSignBlue', 'ewWhite', 'ewYellow'][Math.floor(seeded(name, 1) * 4)];
  const P = (s, d, h) => [c[0] + q.u[0] * s + q.back[0] * d, c[1] + q.u[1] * s + q.back[1] * d, g + h];
  const [half, front, rear, deck] = [9, 4, 24, 31];
  const up = seeded(name, 2) < 0.4;
  for (const s of [-half, half]) {
    M.beam(paint, P(s, front, 0), P(s, front, deck + 16), 0.75);
    M.beam(paint, P(s, rear, 0), P(s, rear, deck), 0.75);
    M.beam(paint, P(s, front, 11), P(s, rear, 11), 0.55);
    M.beam(paint, P(s, front, 12), P(s, rear, deck - 1), 0.35);
    /* the top of the frame leans back over its legs */
    M.beam(paint, P(s, front, deck + 16), P(s * 0.3, rear + 12, deck + 1.4), 0.35);
  }
  for (const [d, h] of [[front, 11], [rear, 11], [front, deck + 16], [front, deck], [rear, deck]]) {
    M.beam(paint, P(-half, d, h), P(half, d, h), 0.6);
  }
  for (const s of [-2.6, 2.6]) {
    M.beam(paint, P(s, front - 1, deck + 0.6), P(s, rear + 14, deck + 0.6), 0.7);
    /* the boom, down at work or folded up out of the way of a mast */
    const tip = up ? P(s, front - 16, deck + 42) : P(s, front - 48, deck + 0.6);
    M.beam(paint, P(s, front - 1, deck + 0.6), tip, 0.6);
    M.beam('ewIron', P(s, front, deck + 16), up ? P(s, front - 9, deck + 24) : P(s, front - 34, deck + 1), 0.16);
  }
  const box = (s0, s1, d0, d1) => [P(s0, d0, 0), P(s1, d0, 0), P(s1, d1, 0), P(s0, d1, 0)].map((p) => p.slice(0, 2)).reverse();
  M.prism('ewWhite', box(-4.4, 4.4, rear + 2, rear + 12), g + deck + 1.4, g + deck + 6, { top: 'ewGrey', solid: 1.5 });
}

/* A ship alongside: a hull with a bow, containers in rows across her, and
 * the house her crew live in. m is her middle, h the water. */
function ship(M, m, q, long, h, name, tanker = false) {
  const wide = long * 0.145;
  const dir = seeded(name, 1) < 0.5 ? 1 : -1;
  /* s along her to the bow, d from her keel line, in plan, right handed */
  const P = (s, d) => [m[0] + q.u[0] * s * dir - q.u[1] * d * dir, m[1] + q.u[1] * s * dir + q.u[0] * d * dir];
  const [l, w] = [long / 2, wide / 2];
  const ring = (k) => [P(-l, -w * 0.8 * k), P(-l * 0.9, -w * k), P(l * 0.7, -w * k), P(l * 0.9, -w * 0.5 * k), P(l * (0.93 + 0.07 * k), 0), P(l * 0.9, w * 0.5 * k), P(l * 0.7, w * k), P(-l * 0.9, w * k), P(-l, w * 0.8 * k)];
  const paint = ['ewSignBlue', 'ewDark', 'ewSignRed', 'ewSignGreen'][Math.floor(seeded(name, 2) * 4)];
  const deck = h + long * 0.05;
  M.prism('ewClay', ring(0.94), h - 2, h + 1.1, { into: ring(0.96), solid: 2.5 });
  M.prism(paint, ring(0.96), h + 1.1, deck, { into: ring(1), top: 'ewSlate', solid: 2.5 });
  const box = (s0, s1, d0, d1) => [P(s0, d0), P(s1, d0), P(s1, d1), P(s0, d1)];
  const back = -l * 0.72;
  M.prism('ewWhite', box(back - 5, back + 6, -w * 0.86, w * 0.86), deck, deck + 17, { top: 'ewIvory' });
  M.prism('ewShade', box(back - 3, back + 6.2, -w * 0.88, w * 0.88), deck + 13.4, deck + 15, { solid: 0 });
  for (let k = 1; k < 5 && M.level < 2; k += 1) {
    M.prism('ewSlate', box(back - 5.1, back + 6.1, -w * 0.87, w * 0.87), deck + k * 2.7, deck + k * 2.7 + 0.35, { solid: 0 });
  }
  M.prism(paint, box(back - 14, back - 9, -3, 3), deck, deck + 20, { top: 'ewDark' });
  if (tanker) {
    /* pipes down the middle of her, a manifold amidships and two derricks */
    const n = M.level > 1 ? 1 : 3;
    for (let k = 0; k < n; k += 1) {
      const d = (k - (n - 1) / 2) * 1.7;
      M.beam(k % 2 ? 'ewClay' : 'ewGrey', [...P(back + 9, d), deck + 1.7], [...P(l * 0.74, d), deck + 1.7], 0.45);
    }
    M.beam('ewGrey', [...P(4, -w * 0.9), deck + 1.7], [...P(4, w * 0.9), deck + 1.7], 0.5);
    for (const [s, turn] of [[-8, 1], [l * 0.4, -1]]) {
      M.beam('ewWhite', [...P(s, 3.4), deck], [...P(s, 3.4), deck + 11], 0.7);
      M.beam('ewWhite', [...P(s, 3.4), deck + 10], [...P(s + turn * 15, 3.4), deck + 12.5], 0.4);
    }
    for (let s = back + 18; M.level < 2 && s < l * 0.7; s += 22) {
      for (const d of [-w * 0.55, w * 0.55]) {
        M.prism('ewClay', box(s, s + 3, d - 1.5, d + 1.5), deck, deck + 1.3, { top: 'ewClay' });
      }
    }
    return;
  }
  for (let s = back + 9, k = 0; s + 12.2 < l * 0.72; s += 13.4, k += 1) {
    const rows = Math.floor((wide - 1.5) / 2.5);
    const step = M.level ? rows / 3 : 2;
    for (let c = 0; c + step <= rows + 0.01; c += step) {
      const id = `${name}.${k}.${Math.round(c)}`;
      const n = 1 + Math.floor(seeded(id, 3) * 3.4);
      const d = (c - rows / 2) * 2.5;
      const each = M.level ? n : 1;
      for (let t = 0; t < n; t += each) {
        const tone = pick(seeded(id, 5 + t));
        M.prism(tone, box(s, s + 12.2, d, d + step * 2.5 - 0.1), deck + t * 2.6, deck + (t + each) * 2.6, { top: t + each >= n ? tone : '' });
      }
    }
  }
}

/* The berths of a quay with a ship at them: some are always empty. */
export function berths(world, q) {
  const out = [];
  const n = Math.floor(q.l / 240) || (q.l > 150 ? 1 : 0);
  for (let k = 0; k < n; k += 1) {
    const s = ((k + 0.5) / n) * q.l;
    const name = `ship.${Math.round(q.at(s, 0)[0] / 8)}.${Math.round(q.at(s, 0)[1] / 8)}`;
    const long = Math.min(210, (q.l / n) * 0.8) * (0.85 + seeded(name, 7) * 0.15);
    const m = q.at(s, -long * 0.0725 - 3.5);
    const clear = [-0.5, -0.25, 0, 0.25, 0.5].every((t) => [-3, -long * 0.145 - 40].every((d) => world.wet(...q.at(s + t * long, d))));
    if (clear && seeded(name, 8) < 0.62) {
      out.push({ m, long, name });
    }
  }
  return out;
}

/* Tankers at the long jetties that reach out from a yard: { m, q, long,
 * name }. The two sides of one jetty, or a jetty the map holds twice, are
 * one berth: of any that would touch, the first by name has it. A marina
 * has no room for one. */
const FAR = 260;
export function tankers(world, box) {
  const all = [];
  const decks = world.find('jetties', wider(box, FAR * 2));
  const marina = (x, y) => decks.some((d) => holds(d.box, x, y) && inRing(d.ring, x, y));
  for (const { ring } of world.find('jetties', wider(box, FAR))) {
    ring.forEach((b, i) => {
      const a = ring[(i + 1) % ring.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < QUAY) {
        return;
      }
      const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const back = [u[1], -u[0]];
      const at = (s, d) => [a[0] + u[0] * s + back[0] * d, a[1] + u[1] * s + back[1] * d];
      const c = at(l / 2, 0);
      const name = `tanker.${Math.round(c[0] / 4)}.${Math.round(c[1] / 4)}`;
      const long = Math.min(200, l * 0.75) * (0.88 + seeded(name, 1) * 0.12);
      const m = at(l / 2, -long * 0.0725 - 3);
      const clear = [-0.55, -0.25, 0, 0.25, 0.55].every((t) => [-3, -long * 0.145 - 30, -150].every((d) => world.wet(...at(l / 2 + t * long, d)) && !marina(...at(l / 2 + t * long, d))));
      const yard = world.find('works', [c[0] - 600, c[1] - 600, c[0] + 600, c[1] + 600]);
      if (clear && yard.length) {
        all.push({ m, q: { u, back, at }, long, name, rank: seeded(name, 9) });
      }
    });
  }
  return all.filter((t) => holds(box, ...t.m) && !all.some((o) => o.rank > t.rank && Math.hypot(o.m[0] - t.m[0], o.m[1] - t.m[1]) < FAR));
}

/* Containers, two rows of two, as high as the yard is busy. */
function stacks(M, c, u, g, name, busy) {
  const [len, wide, tall] = [12.2, 2.44, 2.6];
  for (let row = 0; row < 3; row += 1) {
    for (const s of [-1, 1]) {
      const id = `${name}.${row}.${s}`;
      const n = Math.floor(seeded(id, 1) * (busy ? 5 : 2.6));
      if (!n) {
        continue;
      }
      const o = [s * (len / 2 + 0.25), (row - 1) * (wide + 0.15)];
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const [x, y] = [o[0] + (a * len) / 2, o[1] + (b * wide) / 2];
        return [c[0] + u[0] * x - u[1] * y, c[1] + u[1] * x + u[0] * y];
      });
      if (M.level) {
        M.prism(pick(seeded(id, 2)), q, g - 0.5, g + n * tall, { top: pick(seeded(id, 2)) });
        continue;
      }
      for (let k = 0; k < n; k += 1) {
        const paint = pick(seeded(id, 2 + n - 1 - k));
        M.prism(paint, q, g + k * tall - (k ? 0 : 0.5), g + (k + 1) * tall, { top: k === n - 1 ? paint : '', solid: 1.2 });
      }
    }
  }
}

/* Everything of the kind with a piece in the box, put down by a Mason. */
export function docks(M, world, box) {
  for (const t of tankers(world, wider(box, 130))) {
    ship(M, t.m, t.q, t.long, world.ground(...t.m), t.name, true);
  }
  const near = wider(box, 90);
  if (!world.find('works', near).length) {
    return;
  }
  const edges = quays(world, wider(box, DEEP));
  for (const q of edges) {
    const n = Math.floor(q.l / APART);
    for (let k = 0; k < n; k += 1) {
      const c = q.at(((k + 0.5) / n) * q.l, 0);
      if (holds(near, ...c) && !world.buildings([c[0] - 30, c[1] - 30, c[0] + 30, c[1] + 30]).some((b) => holds(wider(b.box, 2), ...q.at(((k + 0.5) / n) * q.l, 14)))) {
        crane(M, c, q, world.ground(...q.at(((k + 0.5) / n) * q.l, 12)), `crane.${Math.round(c[0] / 8)}.${Math.round(c[1] / 8)}`);
      }
    }
  }
  for (const q of edges) {
    for (const b of berths(world, q)) {
      if (holds(wider(box, 130), ...b.m)) {
        ship(M, b.m, q, b.long, world.ground(...b.m), b.name);
      }
    }
  }
  if (M.level > 1) {
    return;
  }
  const works = world.find('works', wider(box, 20));
  const { taken, wet, green } = world.open(wider(box, 20), 30);
  const ways = world.find('ways', wider(box, 160));
  for (let i = Math.floor(box[0] / STEP) - 1; i * STEP < box[2] + STEP; i += 1) {
    for (let j = Math.floor(box[1] / STEP) - 1; j * STEP < box[3] + STEP; j += 1) {
      const name = `yard.${i}.${j}`;
      const [x, y] = [(i + 0.5) * STEP, (j + 0.5) * STEP];
      const by = edges.find((q) => {
        const [s, d] = [(x - q.a[0]) * q.u[0] + (y - q.a[1]) * q.u[1], (x - q.a[0]) * q.back[0] + (y - q.a[1]) * q.back[1]];
        return s > -40 && s < q.l + 40 && d > 45 && d < DEEP;
      });
      if (seeded(name, 1) > (by ? 0.8 : 0.1) || !on(works, x, y)) {
        continue;
      }
      let u = by?.u;
      let least = 160;
      for (const w of u ? [] : ways) {
        for (let k = 0; k + 1 < w.line.length; k += 1) {
          const [a, b] = [w.line[k], w.line[k + 1]];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const d = Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y);
          if (l > 15 && d < least) {
            [least, u] = [d, [(b[0] - a[0]) / l, (b[1] - a[1]) / l]];
          }
        }
      }
      if (!u) {
        continue;
      }
      const spots = [[0, 0], [-12, -4], [12, -4], [12, 4], [-12, 4]].map(([s, d]) => [x + u[0] * s - u[1] * d, y + u[1] * s + u[0] * d]);
      const heights = spots.map((p) => world.ground(...p));
      if (Math.max(...heights) - Math.min(...heights) > 0.9 || spots.some((p) => !on(works, ...p) || taken(...p, 2) || wet(...p) || on(green, ...p) || !world.off(...p, 16))) {
        continue;
      }
      stacks(M, [x, y], u, Math.min(...heights), name, Boolean(by));
    }
  }
}
