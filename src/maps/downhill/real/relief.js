/*
 * relief.js: what wheels have done to a trail, and what stands up out of it.
 *
 * The survey knows a trail to a hand's breadth, and a trail smoother than
 * that is a carpet. So over the ribbon (./ground.js) there is this: braking
 * bumps where riders come into a corner too fast, a rut round it and the
 * dirt that came out of the rut heaped along the outside, lumps everywhere
 * by how rough the place is, and the stones and roots of ./build.js.
 *
 * IT IS DRAWN, AND A WHEEL MAY FOLLOW IT, AND THAT IS ALL. What is ridden
 * and what is hit are course.surf and riseAt as before: nothing here is a
 * solid or changes a time. `course.reliefAt(s, d)` is how far what is drawn
 * at a place stands over those two, metres, for a wheel to climb.
 *
 * None of it on boards, over a gap, or within EDGE of a lip or a landing, so
 * a jump is the shape it was built.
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

/* The most and the least it ever is, metres. */
const MOST = 0.12;
const LEAST = -0.06;
/* Clear of a lip or a landing, and then come up to over as much again. */
const EDGE = 2;
/* From one braking bump to the next: what a front wheel and a rider's arms
 * make of it at speed. */
const WAVE = 1.25;
/* How much each kind of ground takes: lumps, braking bumps, ruts, the loose
 * heaped at a corner's outside. */
const TAKES = {
  dirt: [0.05, 1, 1, 1], loam: [0.055, 0.8, 1.15, 0.9], hard: [0.05, 0.75, 0.5, 0.7], grass: [0.05, 0.5, 0.5, 0.3], rock: [0.065, 0.2, 0.12, 0.3], wood: [0, 0, 0, 0],
};
/* A wheel is on a stone before its middle is, by about this for its radius. */
const ROLLS = 0.74;

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const ease = (t) => t * t * (3 - 2 * t);

/* A square of numbers that a lumpy ground is read from, and it meets itself. */
const N = 64;
const lattice = (() => {
  const out = new Float32Array(N * N);
  for (let i = 0; i < N * N; i += 1) {
    let h = Math.imul(i + 1, 374761393);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    out[i] = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  return out;
})();
export function lumps(u, v) {
  const i = Math.floor(u);
  const j = Math.floor(v);
  const a = ease(u - i);
  const b = ease(v - j);
  const i0 = i & (N - 1);
  const i1 = (i + 1) & (N - 1);
  const j0 = (j & (N - 1)) * N;
  const j1 = ((j + 1) & (N - 1)) * N;
  const p = lattice[j0 + i0] + (lattice[j0 + i1] - lattice[j0 + i0]) * a;
  const q = lattice[j1 + i0] + (lattice[j1 + i1] - lattice[j1 + i0]) * a;
  return p + (q - p) * b;
}

/*
 * The relief of one course on its ground. { drawn(s, d, out), at(s, d),
 * trackAt(s), stone(s, d, r, top), root(s0, d0, s1, d1, top), busy(s) }.
 */
export function reliefOf(course, ground) {
  const n = course.points.length;
  const line = {
    clear: new Float32Array(n), lump: new Float32Array(n), brake: new Float32Array(n), rut: new Float32Array(n), left: new Float32Array(n), right: new Float32Array(n), slab: new Float32Array(n), track: new Float32Array(n),
  };
  const flat = (course.spec.decks || []).filter((q) => q.flat !== undefined && q.flat < 0.5);
  for (let i = 0; i < n; i += 1) {
    const kind = course.groundAt(i);
    const takes = TAKES[kind] || TAKES.dirt;
    let off = Math.min(i - 2, n - 4 - i);
    for (const f of course.faces) {
      off = Math.min(off, Math.abs(f.s - i));
    }
    for (const g of course.gaps) {
      off = i > g.s0 && i < g.s1 ? 0 : off;
    }
    for (let q = -2; q <= 2; q += 1) {
      if (course.groundAt(i + q) === 'wood' || ground.bridged(i + q)) {
        off = Math.min(off, Math.abs(q) + EDGE - 1.99);
      }
    }
    for (const q of flat) {
      off = i > q.s0 - 1 && i < q.s1 + 1 ? 0 : off;
    }
    line.clear[i] = ease(clamp((off - EDGE) / EDGE, 0, 1));
    line.slab[i] = kind === 'rock' ? 1 : 0;
    line.lump[i] = takes[0] * clamp(0.22 + course.roughAt(i), 0, 1.05);
    const b = course.bendAt(i);
    const hard = clamp((Math.abs(b) - 0.025) / 0.09, 0, 1);
    line.rut[i] = takes[2] * (0.075 * hard + 0.02 * clamp(course.roughAt(i) * 1.6, 0, 1));
    /* thrown out by the back wheel, so heaped a little past where it bent */
    const thrown = clamp((Math.abs(course.bendAt(Math.max(0, i - 2))) - 0.02) / 0.07, 0, 1) * takes[3] * 0.115;
    const way = course.bendAt(Math.max(0, i - 2));
    /* a bend to the right throws it to the left */
    line.left[i] = way > 0 ? thrown : 0.022 * takes[3];
    line.right[i] = way < 0 ? thrown : 0.022 * takes[3];
  }
  /* THE BRAKING BUMPS: into every corner worth braking for that is come at
   * down something straight, the deepest where the brakes come off. */
  course.legs.forEach((l, k) => {
    const was = course.legs[k - 1];
    if (!l.turn || Math.abs(l.turn) < 26 || !was || was.len < 7) {
      return;
    }
    const run = clamp(4 + was.len * 0.35, 6, 15);
    const much = 0.07 + 0.04 * clamp((Math.abs(l.turn) - 26) / 70, 0, 1);
    for (let i = Math.max(1, Math.floor(l.s0 - run)); i < Math.min(n, l.s0 + 3); i += 1) {
      const t = clamp((i - l.s0 + run) / run, 0, 1);
      const takes = TAKES[course.groundAt(i)] || TAKES.dirt;
      line.brake[i] = Math.max(line.brake[i], much * takes[1] * (0.35 + 0.65 * t));
    }
  });
  /* one way of riding it into the next over a few metres */
  for (const key of ['lump', 'brake', 'rut', 'left', 'right', 'slab']) {
    const v = line[key];
    for (let pass = 0; pass < 2; pass += 1) {
      const from = v.slice();
      for (let i = 1; i < n - 1; i += 1) {
        v[i] = (from[i - 1] + 2 * from[i] + from[i + 1]) / 4;
      }
    }
  }
  /* WHERE THE WHEELS GO: over to the inside of a bend, and from side to side
   * of a straight as nobody rides the same one twice. */
  for (let i = 0; i < n; i += 1) {
    const half = course.halfAt(i);
    line.track[i] = half * clamp(0.9 * (lumps(i / 27, 3.5) - 0.5) + 0.35 * (lumps(i / 9, 9.5) - 0.5) + 9 * course.bendAt(i), -0.62, 0.62);
  }
  const read = (v, s) => {
    const t = s < 0 ? 0 : (s > n - 1.001 ? n - 1.001 : s);
    const i = Math.floor(t);
    return v[i] + (v[i + 1] - v[i]) * (t - i);
  };
  const trackAt = (s) => read(line.track, s);

  /*
   * What the ribbon itself is at a place. `out`, where the paint asks for it,
   * is told how deep in the rut it is and how loose, 0 to 1.
   */
  function drawn(s, d, out = null) {
    if (out) {
      out.rut = 0;
      out.loose = 0;
    }
    const clear = read(line.clear, s);
    if (clear <= 0) {
      return 0;
    }
    const in1 = ground.wideAt(s, d) - (d < 0 ? -d : d);
    if (in1 <= 0.1) {
      return 0;
    }
    const x = d - trackAt(s);
    const ax = x < 0 ? -x : x;
    /* lumps: two sizes of them, and on rock planes with a step between */
    const slab = read(line.slab, s);
    let bed = 0.6 * lumps(s / 1.7, d / 1.3 + 20) + 0.4 * lumps(s / 0.72 + 7, d / 0.8);
    if (slab > 0) {
      const p = clamp((lumps(s / 1.5 + 31, d / 1.4 + 11) - 0.4) * 5, 0, 1);
      bed += slab * (0.2 + 0.6 * ease(p) - bed);
    }
    let h = 2 * read(line.lump, s) * (bed - 0.5);
    /* the bumps, their crests never quite square across */
    const brake = read(line.brake, s);
    if (brake > 0.002 && ax < 1.7) {
      const t = s / WAVE + 0.8 * lumps(s / 4.1, 40.5) + 0.7 * lumps(d / 1.1 + 5, s / 6);
      const u = t - Math.floor(t);
      const w = 1 - (ax / 1.7) * (ax / 1.7);
      h += brake * w * (16 * u * u * (1 - u) * (1 - u) - 0.42);
    }
    /* the rut, and what it pushed up either side */
    const rut = read(line.rut, s) * (0.65 + 0.7 * lumps(s / 5.3, 50.5));
    if (ax < 0.5) {
      const q = ax / 0.24;
      if (q < 1) {
        const deep = (1 - q * q) * (1 - q * q);
        h -= rut * deep;
        if (out) {
          out.rut = clamp((rut / 0.05) * deep, 0, 1);
        }
      } else {
        const r = (ax - 0.36) / 0.14;
        h += r > -1 && r < 1 ? 0.3 * rut * (1 - r * r) : 0;
      }
    }
    /* the loose, heaped along the edge a wheel throws it to */
    const half = course.halfAt(s);
    const e = (d < 0 ? -d : d) - (half - 0.12);
    if (e > -0.62 && e < 0.62) {
      const heap = read(d < 0 ? line.right : line.left, s);
      const q = 1 - (e / 0.62) * (e / 0.62);
      h += heap * q * (0.45 + 0.9 * lumps(s / 0.9 + 3, 60.5 + d / 0.7));
      if (out) {
        out.loose = clamp((heap / 0.07) * q, 0, 1);
      }
    }
    h *= clear * (in1 < 0.6 ? ease((in1 - 0.1) / 0.5) : 1);
    return h > MOST ? MOST : (h < LEAST ? LEAST : h);
  }

  /* WHAT LIES IN IT, by the metre it lies at: six numbers each, a stone's
   * [s, d, r, 0, 0, top] and a root's [s, d, its reach, along s, along d, top]
   * from its middle. */
  const buckets = [];
  let from = null;
  let list = null;
  const file = (s, item) => {
    from = null;
    const i = clamp(Math.floor(s), 0, n - 1);
    (buckets[i] = buckets[i] || []).push(...item);
  };
  function filed() {
    from = new Int32Array(n + 1);
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      from[i] = sum;
      sum += buckets[i] ? buckets[i].length : 0;
    }
    from[n] = sum;
    list = new Float32Array(sum);
    for (let i = 0; i < n; i += 1) {
      if (buckets[i]) {
        list.set(buckets[i], from[i]);
      }
    }
  }
  function at(s, d) {
    const own = drawn(s, d);
    if (from === null) {
      filed();
    }
    const i = Math.floor(s);
    if (i < 1 || i > n - 3) {
      return own;
    }
    let up = 0;
    for (let k = from[i - 1]; k < from[i + 2]; k += 6) {
      const top = list[k + 5];
      if (top <= up) {
        continue;
      }
      const x = s - list[k];
      const y = d - list[k + 1];
      const lx = list[k + 3];
      const ly = list[k + 4];
      const r = list[k + 2];
      let q;
      if (lx !== 0 || ly !== 0) {
        /* off a root's own length, then across it */
        const L2 = lx * lx + ly * ly;
        let t = (x * lx + y * ly) / L2;
        const past = (t < 0 ? -t : t) - 0.8;
        t = t < -1 ? -1 : (t > 1 ? 1 : t);
        const px = x - lx * t;
        const py = y - ly * t;
        q = (px * px + py * py) / (r * r) + (past > 0 ? past * past * 25 : 0);
      } else {
        const wide = r * 0.8 + 0.05;
        q = (x * x) / (r * r) + (y * y) / (wide * wide);
      }
      if (q < 1) {
        const h = top * (1 - q);
        up = h > up ? h : up;
      }
    }
    const h = own + up;
    return h > 0.13 ? 0.13 : h;
  }

  course.reliefAt = at;
  return {
    drawn,
    at,
    trackAt,
    clearAt: (s) => read(line.clear, s),
    /* how much there is to draw at s: how close the corners have to be */
    busy: (s) => read(line.clear, s) * Math.max(1.6 * read(line.brake, s), read(line.lump, s), 0.8 * read(line.rut, s), 0.6 * read(line.left, s), 0.6 * read(line.right, s)),
    stone(s, d, r, top) {
      if (top > 0.012) {
        file(s, [s, d, r + ROLLS * Math.sqrt(top) * 0.8, 0, 0, top]);
      }
    },
    root(s0, d0, s1, d1, top) {
      file((s0 + s1) / 2, [(s0 + s1) / 2, (d0 + d1) / 2, 0.03 + ROLLS * Math.sqrt(top) * 0.8, (s1 - s0) / 2, (d1 - d0) / 2, top]);
    },
  };
}
