/*
 * course.js: Ryusei Ring, the GT3 circuit, as a line: where it runs, how
 * high, how it is banked, how wide its run off is and where its kerbs are.
 * The owner's ask of 22 December 2026: "create a gt3 race track where i can
 * race the cars vs bots or real people or chase".
 *
 * Pure, and arithmetic only (+ - * / and Math.sqrt, floor, min, max, abs),
 * because the ground a quad lands on is read off it (./ground.js) and that
 * reaches the plant: the same in Node and in every browser, to the bit.
 *
 * HOW THE LINE IS MADE. The corners are written as a designer would mark
 * them on a map: a point where the two straights would meet, and a radius.
 * Each is rounded with one curve, the whole is walked out STEP metres at a
 * time, and then every point is moved a little toward the mean of its
 * neighbours, many times over, which is what turns "straight, arc,
 * straight" into a road that winds in and out of its corners. The height
 * is the same: a list of heights at places round the lap, eased.
 *
 * WHAT THE LAP IS. The sea is south and the mountain north. A start
 * straight along the harbour, a hard stop into Tobari, a climb through the
 * Ishidan esses to the shrine, flat out along the ridge, then over a crest
 * and down the Taki, a fall of twenty metres that turns while it drops, a
 * left at the bottom that everybody misses once, back up to the Kabuto
 * hairpin, and a long run down to the harbour chicane. Right handed, about
 * two and a half kilometres.
 *
 * WHAT IT GIVES: `ring()`, worked out once: {
 *   n, step, length
 *   x z y        Float64Array, a point every `step` metres
 *   hx hz        the heading; the right of it is (-hz, hx)
 *   k            the curvature, 1/m, right hand positive
 *   bank         the road's fall across, positive falls to the right
 *   lineD        where the racing line runs, metres right of the middle
 *   edge[2]      how far out the barrier stands, left then right, metres
 *   kerb[2]      how wide the kerb is on that side there, metres, 0 none
 *   trap[2]      how far from the road's edge the gravel begins, or 0
 *   corners      [{ name, no, s0, apex, s1, dir }]
 * }
 * and pointAt(s, d, out), nearest(x, z, hint, out).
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

import { CIRCUITS } from './circuits.js';

/* Metres between the points of the line. */
export const STEP = 2;
export const KERB = 1.25;
/* The road's own mesh, kerbs, line and verge in it, reaches this far. */
export const RIBBON = 11;
/* The barrier's own: how many points of the line one length of it spans, and
 * how far behind `edge` the middle of it is. */
export const RAIL = { every: 4, back: 0.32 };

/*
 * WHICH CIRCUIT. One is up at a time, because one map is: `pick(id)` before
 * anything is built, with what its ./real/ file says when it is a real one.
 * What is worked out from a ring is kept by the ring (`perRing`), so the
 * last map's goes when it does.
 */
let NOW = CIRCUITS.gtring;
let RING = null;
let CELLS = null;
export const circuit = () => NOW;
/* `id` may be a circuit of its own instead of the name of one of ours: a lap
 * of a map a pilot made (src/game/anywhere/circuit.js), which brings its road
 * worked out, its edges and what its ground is. */
export function pick(id, data = null) {
  const to = typeof id === 'string' ? CIRCUITS[id] : id;
  if (to === NOW && (RING || !data)) {
    return NOW;
  }
  NOW = data ? { ...to, data } : to;
  RING = null;
  CELLS = null;
  return NOW;
}
export function perRing(make) {
  const kept = new WeakMap();
  return () => {
    const R = ring();
    if (!kept.has(R)) {
      kept.set(R, make(R));
    }
    return kept.get(R);
  };
}

/* The camber a corner is laid with: the curvature times this, never more
 * than BANK_MAX, and a road that is straight falls to one side a little so
 * the rain runs off it. */
const BANK_K = 2.6;
const BANK_MAX = 0.075;

const lerp = (a, b, t) => a + (b - a) * t;

/* The corners rounded and the whole walked out evenly. */
function walk(NODES) {
  const n = NODES.length;
  const fine = [];
  const at = [];
  for (let i = 0; i < n; i += 1) {
    const [x, z, r] = NODES[i];
    const [ax, az] = NODES[(i + n - 1) % n];
    const [bx, bz] = NODES[(i + 1) % n];
    const la = Math.sqrt((ax - x) * (ax - x) + (az - z) * (az - z));
    const lb = Math.sqrt((bx - x) * (bx - x) + (bz - z) * (bz - z));
    const ux = (ax - x) / la;
    const uz = (az - z) / la;
    const vx = (bx - x) / lb;
    const vz = (bz - z) / lb;
    /* the turn: its cosine, then the tangents of its half and its quarter */
    const c = -(ux * vx + uz * vz);
    const half = Math.sqrt((1 - c) / (1 + c));
    const ch = Math.sqrt((1 + c) / 2);
    const quarter = Math.sqrt((1 - ch) / (1 + ch));
    const T = Math.min(r * half, la * 0.48, lb * 0.48);
    const h = (4 / 3) * quarter * (T / half);
    const p0 = [x + ux * T, z + uz * T];
    const p1 = [x + ux * (T - h), z + uz * (T - h)];
    const p2 = [x + vx * (T - h), z + vz * (T - h)];
    const p3 = [x + vx * T, z + vz * T];
    const m = 64;
    for (let q = 0; q <= m; q += 1) {
      const t = q / m;
      const s = 1 - t;
      const a = s * s * s;
      const b = 3 * s * s * t;
      const d = 3 * s * t * t;
      const e = t * t * t;
      if (q === m / 2) {
        at.push(fine.length);
      }
      fine.push([a * p0[0] + b * p1[0] + d * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + d * p2[1] + e * p3[1]]);
    }
  }
  const S = [0];
  for (let i = 1; i <= fine.length; i += 1) {
    const a = fine[i - 1];
    const b = fine[i % fine.length];
    S.push(S[i - 1] + Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])));
  }
  const L = S[fine.length];
  return { fine, S, L, at: at.map((i) => S[i]) };
}

/* n values at even places round the loop, read off (S, V), S rising. */
function resample(S, V, L, n) {
  const out = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i += 1) {
    const s = (i * L) / n;
    while (S[j + 1] <= s) {
      j += 1;
    }
    out[i] = lerp(V[j], V[(j + 1) % V.length], (s - S[j]) / (S[j + 1] - S[j] || 1));
  }
  return out;
}

/* Each value moved to the mean of itself and its neighbours, `times`. */
function ease(v, times) {
  const n = v.length;
  let a = v;
  let b = new Float64Array(n);
  for (let k = 0; k < times; k += 1) {
    for (let i = 0; i < n; i += 1) {
      b[i] = 0.25 * a[(i + n - 1) % n] + 0.5 * a[i] + 0.25 * a[(i + 1) % n];
    }
    [a, b] = [b, a];
  }
  return a;
}

/*
 * A REAL CIRCUIT'S RACING LINE: of all the ways round between the white
 * lines (`room` is how near them the middle of a car may go) the one that
 * bends least, the sum of every bend squared,
 * which is what a driver's line is to within a tenth or two a corner. Found
 * a point at a time: each is slid across the road to where the bends at it
 * and at the two beside it add up to least, from far neighbours down to
 * near ones, so the long sweep from one corner to the next is found before
 * the kerbs are.
 */
function racingLine(R, room) {
  const { n } = R;
  const D = new Float64Array(n);
  const X = Float64Array.from(R.x);
  const Z = Float64Array.from(R.z);
  const put = (i, d) => {
    D[i] = d;
    X[i] = R.x[i] - R.hz[i] * d;
    Z[i] = R.z[i] + R.hx[i] * d;
  };
  for (let gap = 32; gap >= 1; gap /= 2) {
    const m = Math.floor(n / gap);
    const at = (a) => ((a + m) % m) * gap;
    const rounds = gap > 2 ? 160 : 60;
    for (let q = 0; q < rounds; q += 1) {
      for (let b = 0; b < m; b += 1) {
        const a = q % 2 ? m - 1 - b : b;
        const i = at(a);
        const p = at(a - 1);
        const pp = at(a - 2);
        const e = at(a + 1);
        const ee = at(a + 2);
        /* the bend at each of the three is how far the middle one is from
         * between its neighbours, over their spacing squared */
        let g = 0;
        let h = 0;
        for (let c = 0; c < 3; c += 1) {
          const u = c === 0 ? pp : (c === 1 ? p : i);
          const v = c === 0 ? p : (c === 1 ? i : e);
          const w = c === 0 ? i : (c === 1 ? e : ee);
          const dx = X[w] - X[u];
          const dz = Z[w] - Z[u];
          const l = (dx * dx + dz * dz) * 0.25;
          const k = 1 / (l * Math.sqrt(l));
          const f = c === 1 ? -2 : 1;
          g += k * f * ((X[u] - 2 * X[v] + X[w]) * -R.hz[i] + (Z[u] - 2 * Z[v] + Z[w]) * R.hx[i]);
          h += k * f * f;
        }
        const d = D[i] - (1.4 * g) / h;
        put(i, Math.max(-room[i], Math.min(room[i], d)));
      }
    }
    if (gap > 1) {
      for (let a = 0; a < m; a += 1) {
        const i = a * gap;
        const j = at(a + 1);
        const len = (j > i ? j : j + n) - i;
        for (let q = 1; q < len; q += 1) {
          put((i + q) % n, lerp(D[i], D[j], q / len));
        }
      }
    }
  }
  return ease(D, 2);
}

/*
 * RYUSEI'S LINE, which its bots, its lap times and the hands that drive it
 * in the checks are all tuned to. Every point is slid across the road until
 * the bend at it is the mean of the bends either side, in steps from far
 * neighbours down to near ones: the least changing curvature inside the
 * white lines. A hair slower than the one above on a circuit made of
 * straights and hairpins, and never as hurried at the way in.
 */
function evenLine(R, room) {
  const { n } = R;
  const D = new Float64Array(n);
  const X = Float64Array.from(R.x);
  const Z = Float64Array.from(R.z);
  const bend = (i, j, k) => {
    const ax = X[j] - X[i];
    const az = Z[j] - Z[i];
    const bx = X[k] - X[j];
    const bz = Z[k] - Z[j];
    const cx = X[k] - X[i];
    const cz = Z[k] - Z[i];
    const m = Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz) * (cx * cx + cz * cz));
    return m > 0 ? (2 * (ax * bz - az * bx)) / m : 0;
  };
  const put = (i, d) => {
    D[i] = d;
    X[i] = R.x[i] - R.hz[i] * d;
    Z[i] = R.z[i] + R.hx[i] * d;
  };
  /* (a lap of a few hundred metres has no neighbours that far) */
  for (let gap = n > 512 ? 64 : (n > 256 ? 32 : 16); gap >= 1; gap /= 2) {
    const rounds = gap > 1 ? 60 : 24;
    const stops = [];
    for (let i = 0; i < n; i += gap) {
      stops.push(i);
    }
    const m = stops.length;
    for (let q = 0; q < rounds; q += 1) {
      for (let a = 0; a < m; a += 1) {
        const i = stops[a];
        const p = stops[(a + m - 1) % m];
        const pp = stops[(a + m - 2) % m];
        const e = stops[(a + 1) % m];
        const ee = stops[(a + 2) % m];
        const lp = Math.sqrt((X[i] - X[p]) * (X[i] - X[p]) + (Z[i] - Z[p]) * (Z[i] - Z[p]));
        const le = Math.sqrt((X[e] - X[i]) * (X[e] - X[i]) + (Z[e] - Z[i]) * (Z[e] - Z[i]));
        const want = (le * bend(pp, p, i) + lp * bend(i, e, ee)) / (lp + le);
        /* on the chord from p to e, then out from it to the bend wanted */
        const dx = X[e] - X[p];
        const dz = Z[e] - Z[p];
        const den = dx * R.hx[i] + dz * R.hz[i];
        if (Math.abs(den) < 1e-6) {
          continue;
        }
        const t = (dx * (Z[p] - R.z[i]) - dz * (X[p] - R.x[i])) / den;
        const lim = (d) => Math.max(-room[i], Math.min(room[i], d));
        put(i, lim(t));
        const was = bend(p, i, e);
        put(i, lim(t) + 0.01);
        const per = (bend(p, i, e) - was) / 0.01;
        let d = lim(t);
        if (Math.abs(per) > 1e-9) {
          d = lim(t + (want - was) / per);
        }
        put(i, d);
      }
    }
    /* the points between, on the way from one stop to the next */
    if (gap > 1) {
      for (let a = 0; a < m; a += 1) {
        const i = stops[a];
        const j = stops[(a + 1) % m];
        const len = (j > i ? j : j + n) - i;
        for (let q = 1; q < len; q += 1) {
          put((i + q) % n, lerp(D[i], D[j], q / len));
        }
      }
    }
  }
  return ease(D, 2);
}

/* Ryusei's: the corners rounded, walked out, and eased. */
function drawnRoad(C) {
  const W = walk(C.nodes);
  const n = Math.round(W.L / STEP);
  let x = ease(resample(W.S, W.fine.map((p) => p[0]), W.L, n), 50);
  let z = ease(resample(W.S, W.fine.map((p) => p[1]), W.L, n), 50);
  /* the easing drew the points together in the corners: walked out again */
  const S = [0];
  for (let i = 1; i <= n; i += 1) {
    const dx = x[i % n] - x[i - 1];
    const dz = z[i % n] - z[i - 1];
    S.push(S[i - 1] + Math.sqrt(dx * dx + dz * dz));
  }
  const length = S[n];
  const cornerS = W.at.map((s) => S[Math.min(n - 1, Math.round((s / W.L) * n))]);
  x = resample(S, x, length, n);
  z = resample(S, z, length, n);
  const HS = [];
  const HV = [];
  for (const [at, h] of C.heights) {
    const i = Math.floor(at);
    const a = i === 0 ? 0 : cornerS[i];
    const b = i + 1 < cornerS.length ? cornerS[i + 1] : length;
    HS.push(i === 0 ? cornerS[0] + (cornerS[1] - cornerS[0]) * (at - i) : a + (b - a) * (at - i));
    HV.push(h);
  }
  /* the list starts at the first corner, which is the first point or so */
  HS[0] = 0;
  HS.push(length);
  return {
    n, length, x, z, y: ease(resample(HS, HV, length, n), 260), half: new Float64Array(n).fill(C.half), names: C.nodes.map((nd, j) => [cornerS[j], nd[3]]),
    /* the line itself, and the grid behind it: a third of the way along */
    startS: cornerS[0] + (cornerS[1] - cornerS[0]) * 0.52,
  };
}

/* Numbers kept as steps from the last one, in hundredths or the like. */
export function unpack(text, scale) {
  const list = text.split(' ');
  const out = new Float64Array(list.length);
  let v = 0;
  for (let i = 0; i < list.length; i += 1) {
    v += Number(list[i]);
    out[i] = v / scale;
  }
  return out;
}

/* A real one's: the points of its file with a curve through each four. */
function realRoad(C) {
  const { data } = C;
  let X = unpack(data.x, 100);
  let Z = unpack(data.z, 100);
  let Y = unpack(data.y, 100);
  let W = unpack(data.w, 10);
  const own = data.venue ? { bank: unpack(data.b, 1000), outL: unpack(data.el, 10), outR: unpack(data.er, 10) } : null;
  const drawn = X.length;
  if (data.open) {
    [X, Z, Y, W, own.bank, own.outL, own.outR] = homeward(X, Z, Y, W, own.bank, own.outL, own.outR);
  }
  const m = X.length;
  const S = [0];
  for (let i = 1; i <= m; i += 1) {
    const dx = X[i % m] - X[i - 1];
    const dz = Z[i % m] - Z[i - 1];
    S.push(S[i - 1] + Math.sqrt(dx * dx + dz * dz));
  }
  const length = S[m];
  const n = Math.round(length / STEP);
  /* V read off at each s of `at`, a curve through each four */
  const curve = (V, at) => {
    const out = new Float64Array(n);
    let j = 0;
    for (let i = 0; i < n; i += 1) {
      const s = at ? at[i] : (i * length) / n;
      while (S[j + 1] <= s) {
        j += 1;
      }
      const t = (s - S[j]) / (S[j + 1] - S[j]);
      const a = V[(j + m - 1) % m];
      const b = V[j];
      const c = V[(j + 1) % m];
      const d = V[(j + 2) % m];
      out[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    }
    return out;
  };
  /* walked out twice: a curve bows out from between its points, so the
   * first walk's steps are longer in the corners than on the straights */
  let at = null;
  let long = length;
  for (let q = 0; q < 2; q += 1) {
    const x = ease(curve(X, at), 4);
    const z = ease(curve(Z, at), 4);
    const T = [0];
    for (let i = 1; i <= n; i += 1) {
      const dx = x[i % n] - x[i - 1];
      const dz = z[i % n] - z[i - 1];
      T.push(T[i - 1] + Math.sqrt(dx * dx + dz * dz));
    }
    const was = at || Float64Array.from({ length: n }, (u, i) => (i * length) / n);
    const next = new Float64Array(n);
    let j = 0;
    for (let i = 0; i < n; i += 1) {
      const s = (i * T[n]) / n;
      while (T[j + 1] <= s) {
        j += 1;
      }
      next[i] = lerp(was[j], j + 1 < n ? was[j + 1] : length, (s - T[j]) / (T[j + 1] - T[j]));
    }
    at = next;
    long = T[n];
  }
  const road = {
    n, length: long, x: ease(curve(X, at), 4), z: ease(curve(Z, at), 4), y: ease(curve(Y, at), 12), half: ease(curve(W, at).map((w) => w / 2), 30), names: C.names, startS: data.lead,
  };
  if (own) {
    road.y = ease(curve(Y, at), 4);
    road.half = ease(curve(W, at).map((w) => w / 2), 4);
    road.bank = ease(curve(own.bank, at), 4);
    road.out = [ease(curve(own.outL, at), 2), ease(curve(own.outR, at), 2)];
    road.end = data.open ? (S[drawn - 1] / length) * long : long;
  }
  return road;
}

/*
 * A ROAD THAT ENDS SOMEWHERE ELSE. Everything that reads a ring reads it
 * round and round, so an open road is one too: these are its columns with a
 * way back from its end to its beginning put on after them, which is only
 * there in the sums. `R.gone` marks it, and there is no road there, no
 * ground cut for one, and nothing is ever found to be near it.
 */
function homeward(X, Z, ...more) {
  const n = X.length;
  const [ax, az, bx, bz] = [X[n - 1], Z[n - 1], X[0], Z[0]];
  const far = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
  const pull = Math.max(60, far) * 0.9;
  const way = (i, j) => {
    const l = Math.sqrt((X[j] - X[i]) * (X[j] - X[i]) + (Z[j] - Z[i]) * (Z[j] - Z[i]));
    return [((X[j] - X[i]) / l) * pull, ((Z[j] - Z[i]) / l) * pull];
  };
  const a = way(n - 2, n - 1);
  const b = way(0, 1);
  const pts = [];
  for (let q = 1; q < 400; q += 1) {
    const t = q / 400;
    const u = t * t * (3 - 2 * t);
    const v = t * (1 - t) * (1 - t);
    const w = t * t * (t - 1);
    pts.push([ax + (bx - ax) * u + a[0] * v * 3 + b[0] * w * 3, az + (bz - az) * u + a[1] * v * 3 + b[1] * w * 3, t]);
  }
  const out = [Float64Array.from([...X, ...pts.map((p) => p[0])]), Float64Array.from([...Z, ...pts.map((p) => p[1])])];
  for (const V of more) {
    out.push(Float64Array.from([...V, ...pts.map((p) => lerp(V[n - 1], V[0], p[2]))]));
  }
  return out;
}

/*
 * A SMALL PLACE MEASURED WHERE IT LIES (./venues.js, scripts/drift-venues.py):
 * its lean is the survey's, its kerbs are where its own are, and its ground is
 * the road's only as far as `out`, where it meets the land as that was
 * measured (`brim`). It has no wall of its own round it: what stands beside
 * it stands where the place has it (./venues/).
 */
function venueRing(R, road, C) {
  const { n, step } = R;
  R.venue = true;
  R.out = road.out;
  R.end = road.end;
  if (C.data.open) {
    R.gone = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      R.gone[i] = i * step > road.end ? 1 : 0;
    }
  }
  const { kerbs = [] } = C.data.dress;
  R.kerb = [new Float64Array(n), new Float64Array(n)];
  R.rise = [new Float64Array(n), new Float64Array(n)];
  R.trap = [new Float64Array(n), new Float64Array(n)];
  R.brim = [new Float64Array(n), new Float64Array(n)];
  R.edge = R.out.map((o) => o.map((e) => e - 1.6));
  /* how far inside a kerb's ends a row is, in rows, less than nought outside
   * them: nought falls just where it is cut */
  R.cut = [new Float64Array(n).fill(-1), new Float64Array(n).fill(-1)];
  for (const [side, from, to, wide = 0.9, high = 0.07] of kerbs) {
    for (let i = 0; i < n; i += 1) {
      const s = i * step;
      const on = from < to ? Math.min(s - from, to - s) : Math.max(s - from, to - s);
      if (on <= -step) {
        continue;
      }
      /* As wide at its ends as in its middle, and cut square there: one that
       * was drawn in to nothing between two rows came out as an arrowhead. It
       * is its height that eases. And no wider than the inside of the bend
       * has room for, or it folds over itself. */
      const inward = (side ? 1 : -1) * R.k[i];
      const room = Math.min(R.out[side][i] - R.half[i] - 0.3, inward > 0.01 ? 0.86 / inward - R.half[i] : 9);
      const w = Math.min(wide, Math.max(0, room));
      if (w > R.kerb[side][i]) {
        R.kerb[side][i] = w;
      }
      R.rise[side][i] = Math.max(R.rise[side][i], Math.max(0, Math.min(1, on / 3)) * high);
      R.cut[side][i] = Math.max(R.cut[side][i], Math.min(1, on / step));
    }
  }
  const h = measured(C.data.dem);
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1;
    for (let i = 0; i < n; i += 1) {
      const d = sg * R.out[side][i];
      R.brim[side][i] = h(R.x[i] - R.hz[i] * d, R.z[i] + R.hx[i] * d);
    }
  }
  R.corners = findCorners(R, road).filter((c) => !R.gone || c.s1 < road.end);
  R.startS = road.startS;
  return R;
}

/* The surveyed heights as the land is drawn: two flats to a square, split
 * from its north west corner to its south east. */
const surveys = new WeakMap();
export function measured(dem) {
  if (surveys.has(dem)) {
    return surveys.get(dem);
  }
  const H = unpack(dem.h, dem.scale || 2);
  const { x0, z0, step, nx, nz } = dem;
  const at = (x, z) => {
    const u = Math.max(0, Math.min(nx - 1.000001, (x - x0) / step));
    const v = Math.max(0, Math.min(nz - 1.000001, (z - z0) / step));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fu = u - i;
    const fv = v - j;
    const a = H[j * nx + i];
    const b = H[j * nx + i + 1];
    const c = H[(j + 1) * nx + i];
    const d = H[(j + 1) * nx + i + 1];
    return fu >= fv ? a + (b - a) * fu + (d - b) * fv : a + (d - c) * fu + (c - a) * fv;
  };
  at.H = H;
  surveys.set(dem, at);
  return at;
}

export function ring() {
  if (RING) {
    return RING;
  }
  const C = NOW;
  const road = C.road || (C.nodes ? drawnRoad(C) : realRoad(C));
  const {
    n, length, x, z, y, half,
  } = road;
  const step = length / n;

  const hx = new Float64Array(n);
  const hz = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const dx = x[(i + 1) % n] - x[(i + n - 1) % n];
    const dz = z[(i + 1) % n] - z[(i + n - 1) % n];
    const l = Math.sqrt(dx * dx + dz * dz);
    hx[i] = dx / l;
    hz[i] = dz / l;
  }
  let k = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = (i + n - 1) % n;
    const b = (i + 1) % n;
    k[i] = (hx[a] * hz[b] - hz[a] * hx[b]) / (2 * step);
  }
  k = ease(k, 6);

  const bank = C.bank || road.bank || ease(k.map((v) => Math.max(-BANK_MAX, Math.min(BANK_MAX, v * BANK_K))), 20);
  for (const b of C.cork || []) {
    let turns = 0;
    for (let i = 0; i < n; i += 1) {
      turns += i * step > b.a && i * step < b.b ? k[i] : 0;
    }
    for (let i = 0; i < n; i += 1) {
      const t = Math.min((i * step - b.a) / 26, (b.b - i * step) / 26);
      const u = t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t));
      bank[i] += ((turns < 0 ? -b.bank : b.bank) - bank[i]) * u;
    }
  }

  const R = {
    n, step, length, x, z, y, hx, hz, k, bank, half, id: C.id, name: C.name,
  };
  RING = R;
  R.lineD = (C.real ? racingLine : evenLine)(R, half.map((h) => h - C.room));
  if (road.out) {
    return venueRing(R, road, C);
  }
  if (C.fit) {
    C.fit(R);
    R.corners = findCorners(R, road);
    R.startS = road.startS;
    return R;
  }

  /*
   * THE KERBS are where the cars want to be off the road: wherever the
   * racing line comes within a hand of the paint. THE RUN OFF is where they
   * leave it: deep on the outside of what they brake for, a wall close by
   * where they are going straight.
   */
  R.kerb = [new Float64Array(n), new Float64Array(n)];
  R.edge = [new Float64Array(n), new Float64Array(n)];
  R.trap = [new Float64Array(n), new Float64Array(n)];
  for (let side = 0; side < 2; side += 1) {
    const sg = side ? 1 : -1;
    let hot = new Float64Array(n);
    const out = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      const near = half[i] - C.room - sg * R.lineD[i];
      const turning = Math.abs(k[i]) > 0.0028 || Math.abs(k[(i + 10) % n]) > 0.004 || Math.abs(k[(i + n - 14) % n]) > 0.004;
      /* and all the way out of a tight one, on the side they run out to */
      let bend = 0;
      for (let q = 1; q <= 18; q += 1) {
        bend = Math.max(bend, -sg * k[(i + n - q) % n]);
      }
      const running = bend > 0.012 && sg * (R.lineD[(i + 4) % n] - R.lineD[i]) > 0.3;
      hot[i] = (near < 0.9 && turning) || running ? 1 : 0;
      /* how much of a corner's outside this is, here and just after it */
      let o = 0;
      /* longest out of the last corner, where a car that ran wide of its
       * kerb met the wall coming back in */
      const long = side === 0 && i * step > C.longOut ? 42 : 30;
      for (let q = -10; q <= long - 4; q += 1) {
        const v = -sg * k[(i + n - q) % n];
        const w = q < 0 ? 1 + q / 11 : 1 - q / long;
        o = Math.max(o, v * w);
      }
      out[i] = o;
    }
    hot = ease(hot, 6);
    const run = ease(out.map((o) => Math.min(C.run.most, Math.max(0, (o - C.run.from) * C.run.gain))), 24);
    for (let i = 0; i < n; i += 1) {
      R.kerb[side][i] = KERB * Math.max(0, Math.min(1, (hot[i] - 0.3) * 4));
      R.edge[side][i] = half[i] + C.run.base + run[i];
      R.trap[side][i] = run[i] > 4.5 ? 3.4 : 0;
    }
    R.edge[side] = ease(R.edge[side], 10);
  }
  /* the start straight has the pit wall on its right and the stand's on its
   * left, each a car's width off the road */
  for (let i = 0; i < n; i += 1) {
    if (z[i] > 215 && z[i] < 250 && x[i] < C.flat[1] && x[i] > C.flat[0]) {
      /* the walls stand where the pits and the stands are built to them */
      R.edge[0][i] = 10.0;
      R.edge[1][i] = 9.6;
      R.trap[0][i] = 0;
      R.trap[1][i] = 0;
    }
  }
  R.edge[0] = ease(R.edge[0], 8);
  R.edge[1] = ease(R.edge[1], 8);
  /* no two walls in one place: never past half way to another part of the
   * lap */
  for (let side = 0; side < 2; side += 1) {
    const sg = side ? 1 : -1;
    for (let i = 0; i < n; i += 1) {
      let e = R.edge[side][i];
      for (;;) {
        const px = x[i] - hz[i] * sg * e;
        const pz = z[i] + hx[i] * sg * e;
        let clash = false;
        for (const j of cells().get(cellKey(px, pz)) || []) {
          const gap = Math.min(Math.abs(j - i), n - Math.abs(j - i)) * step;
          if (j % 3 || gap < 60) {
            continue;
          }
          const dx = px - x[j];
          const dz = pz - z[j];
          if (dx * dx + dz * dz < (e + 3) * (e + 3)) {
            clash = true;
            break;
          }
        }
        if (!clash || e < half[i] + 1.4) {
          break;
        }
        e -= 0.5;
      }
      R.edge[side][i] = e;
    }
  }
  /* And never past where the inside of a bend turns about, where a wall
   * laid behind it doubles back on itself (a real circuit's hairpins). */
  if (C.real) {
    for (const side of [0, 1]) {
      const sg = side ? 1 : -1;
      const most = new Float64Array(n).fill(99);
      for (let i = 0; i < n; i += 1) {
        const inward = sg * k[i];
        if (inward > 0.004) {
          for (let q = -8; q <= 8; q += 1) {
            const j = (i + n + q) % n;
            most[j] = Math.min(most[j], Math.max(half[j] + 1.4, 0.72 / inward + Math.abs(q) * 0.5));
          }
        }
      }
      R.edge[side] = ease(R.edge[side].map((e, i) => Math.min(e, most[i])), 4);
    }
  }
  /*
   * A barrier is straight lengths bolted end to end, and the edge is where
   * they are and not the curve they were laid along: where the run off opens
   * out the one cut inside the other by the width of a door, and a car went
   * through the rail to be stopped behind it.
   */
  /* round the outside of a chicane eleven metres round, a length is long */
  const give = C.real ? 5 : 1.5;
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1;
    const was = R.edge[side].slice();
    const foot = (i) => {
      const d = sg * (was[i] + RAIL.back);
      return [x[i] - R.hz[i] * d, z[i] + R.hx[i] * d];
    };
    for (let i = 0; i < n; i += RAIL.every) {
      const [ax, az] = foot(i);
      const [bx, bz] = foot(i + RAIL.every < n ? i + RAIL.every : 0);
      for (let q = i + 1; q < Math.min(n, i + RAIL.every); q += 1) {
        /* out along the road's right hand to where the length crosses it */
        const rx = -sg * R.hz[q];
        const rz = sg * R.hx[q];
        const over = rx * (bz - az) - rz * (bx - ax);
        const e = ((ax - x[q]) * (bz - az) - (az - z[q]) * (bx - ax)) / over - RAIL.back;
        R.edge[side][q] = Math.max(was[q] - give, Math.min(was[q] + give, e));
      }
    }
  }

  R.corners = findCorners(R, road);
  R.startS = road.startS;
  return R;
}

/* The corners a driver would count: a run of the lap that turns one way,
 * by more than fifteen degrees or so. */
function findCorners(R, road) {
  const { n, k, step } = R;
  const raw = [];
  let i0 = 0;
  while (Math.abs(k[i0]) > 0.0035) {
    i0 += 1;
  }
  let run = null;
  for (let q = 0; q <= n; q += 1) {
    const i = (i0 + q) % n;
    const dir = k[i] > 0.0035 ? 1 : (k[i] < -0.0035 ? -1 : 0);
    if (run && dir !== run.dir) {
      raw.push(run);
      run = null;
    }
    if (dir && !run) {
      run = { dir, a: i0 + q, turn: 0, apex: i, most: 0 };
    }
    if (run) {
      run.b = i0 + q;
      run.turn += Math.abs(k[i]) * step;
      if (Math.abs(k[i]) > run.most) {
        run.most = Math.abs(k[i]);
        run.apex = i;
      }
    }
  }
  const out = raw.filter((r) => r.turn > 0.24).map((r) => ({
    dir: r.dir, s0: (r.a % n) * step, s1: (r.b % n) * step, apex: r.apex * step, radius: 1 / r.most, turn: r.turn, name: '',
  }));
  /* numbered from the start line */
  const line = road.startS;
  const from = (s) => (s - line + R.length) % R.length;
  out.sort((a, b) => from(a.apex) - from(b.apex));
  out.forEach((c, i) => {
    c.no = i + 1;
    let best = road.names.length > 20 && R.length > 9000 ? 190 : 40;
    road.names.forEach(([at, name]) => {
      const d = Math.abs(at - c.apex);
      const g = Math.min(d, R.length - d);
      if (name && g < best) {
        best = g;
        c.name = name;
      }
    });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Reading it                                                          */
/* ------------------------------------------------------------------ */

const mod = (s, L) => s - Math.floor(s / L) * L;

/* The value of one of the ring's columns at s. */
export function along(col, s) {
  const R = ring();
  const u = mod(s, R.length) / R.step;
  const i = Math.floor(u) % R.n;
  return lerp(col[i], col[(i + 1) % R.n], u - Math.floor(u));
}

/*
 * How high the road is at s, d metres right of its middle: the fall across
 * it, the crown of the kerb, and past that the same fall easing out.
 */
export function roadHeight(R, i, j, t, d) {
  if (R.venue) {
    return venueHeight(R, i, j, t, d);
  }
  const y = lerp(R.y[i], R.y[j], t);
  const b = lerp(R.bank[i], R.bank[j], t);
  const a = d < 0 ? -d : d;
  let h = y - b * (a > 9 ? (d < 0 ? -9 : 9) : d);
  const half = lerp(R.half[i], R.half[j], t);
  if (a > half) {
    const kr = d < 0 ? R.kerb[0] : R.kerb[1];
    const w = lerp(kr[i], kr[j], t);
    if (w > 0.2) {
      const u = (a - half) / w;
      /* up five centimetres to its back edge, and down again behind it */
      h += u < 1 ? 0.05 * u : 0.05 * Math.max(0, 1 - (u - 1) * w * 2);
    }
    if (a > half + 2) {
      /* and the verge lies a little lower than the road */
      h -= 0.05 * Math.min(1, (a - half - 2) / 2);
    }
  }
  return h;
}

/* The same at a measured place: flat across the tar, the kerb a round of its
 * own on the edge of it, and then straight to where the land takes over. */
function venueHeight(R, i, j, t, d) {
  const side = d < 0 ? 0 : 1;
  const a = d < 0 ? -d : d;
  const half = lerp(R.half[i], R.half[j], t);
  const y = lerp(R.y[i], R.y[j], t);
  const b = lerp(R.bank[i], R.bank[j], t);
  if (a <= half) {
    return y - b * d;
  }
  const out = lerp(R.out[side][i], R.out[side][j], t);
  const u = Math.min(1, (a - half) / (out - half));
  let h = lerp(y - b * (d < 0 ? -half : half), lerp(R.brim[side][i], R.brim[side][j], t), u);
  const w = lerp(R.kerb[side][i], R.kerb[side][j], t);
  if (w > 0.2) {
    const q = (a - half) / w;
    h += lerp(R.rise[side][i], R.rise[side][j], t) * (q < 1 ? q * (2 - q) : Math.max(0, 1 - (a - half - w) * 2.5));
  }
  return h;
}

/* { x, y, z, hx, hz, k, bank } at s, d metres right of the middle. */
export function pointAt(s, d, out) {
  const R = ring();
  const u = mod(s, R.length) / R.step;
  const f = Math.floor(u);
  const i = f % R.n;
  const j = (i + 1) % R.n;
  const t = u - f;
  let hx = lerp(R.hx[i], R.hx[j], t);
  let hz = lerp(R.hz[i], R.hz[j], t);
  const l = Math.sqrt(hx * hx + hz * hz);
  hx /= l;
  hz /= l;
  out.hx = hx;
  out.hz = hz;
  out.x = lerp(R.x[i], R.x[j], t) - hz * d;
  out.z = lerp(R.z[i], R.z[j], t) + hx * d;
  out.y = roadHeight(R, i, j, t, d);
  out.k = lerp(R.k[i], R.k[j], t);
  out.bank = lerp(R.bank[i], R.bank[j], t);
  return out;
}

/* A grid of which points of the line are near where, CELL metres square. */
const CELL = 16;
/* A real one's woods begin further out than that, and ask. */
const reachOf = (C) => (C.real ? 62 : 34);
const cellKey = (x, z) => (Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500;
function cells() {
  if (CELLS) {
    return CELLS;
  }
  const R = ring();
  const map = new Map();
  const REACH = reachOf(NOW);
  for (let i = 0; i < R.n; i += 1) {
    if (R.gone && R.gone[i]) {
      continue;
    }
    const a = Math.floor((R.x[i] - REACH) / CELL);
    const b = Math.floor((R.x[i] + REACH) / CELL);
    const c = Math.floor((R.z[i] - REACH) / CELL);
    const d = Math.floor((R.z[i] + REACH) / CELL);
    for (let p = a; p <= b; p += 1) {
      for (let q = c; q <= d; q += 1) {
        const key = (p + 500) * 1000 + q + 500;
        let l = map.get(key);
        if (!l) {
          l = [];
          map.set(key, l);
        }
        l.push(i);
      }
    }
  }
  CELLS = map;
  return map;
}

/*
 * The nearest place on the line to x, z: out = { s, d, i, j, t }, d metres
 * right of the middle. `hint` is where it was a moment ago, an index, and
 * then only the points round it are asked, which is what a car does six
 * thousand times a second; -1 asks everywhere near. False when the line is
 * more than reachOf away.
 */
export function nearest(x, z, hint, out) {
  const R = ring();
  const { n } = R;
  let best = Infinity;
  let at = -1;
  if (hint >= 0) {
    for (let q = -4; q <= 4; q += 1) {
      const i = (hint + q + n) % n;
      const dx = x - R.x[i];
      const dz = z - R.z[i];
      const e = dx * dx + dz * dz;
      if (e < best) {
        best = e;
        at = i;
      }
    }
  } else {
    const list = cells().get(cellKey(x, z));
    if (!list) {
      return false;
    }
    for (let q = 0; q < list.length; q += 1) {
      const i = list[q];
      const dx = x - R.x[i];
      const dz = z - R.z[i];
      const e = dx * dx + dz * dz;
      if (e < best) {
        best = e;
        at = i;
      }
    }
    if (best > reachOf(NOW) * reachOf(NOW)) {
      return false;
    }
  }
  if (R.gone && R.gone[at]) {
    return false;
  }
  /*
   * Which two points it is between, and how far from the one to the other:
   * where the road's own right hand, turning from the one point's to the
   * next's, goes through it. Dropped square onto the straight between them
   * instead, a wheel on the inside of a bend would step along the lap at
   * every joint, and on a hill that is a step up.
   */
  const f = (x - R.x[at]) * R.hx[at] + (z - R.z[at]) * R.hz[at];
  const i = f < 0 ? (at + n - 1) % n : at;
  const j = (i + 1) % n;
  if (R.gone && f !== 0 && (R.gone[i] || R.gone[j])) {
    /* past the end of a road that has one there is no road to be near */
    return false;
  }
  let a = f < 0 ? (x - R.x[i]) * R.hx[i] + (z - R.z[i]) * R.hz[i] : f;
  let b = f < 0 ? f : (x - R.x[j]) * R.hx[j] + (z - R.z[j]) * R.hz[j];
  let lo = 0;
  let hi = 1;
  let t = a <= 0 ? 0 : (b >= 0 ? 1 : a / (a - b));
  let hx = R.hx[i];
  let hz = R.hz[i];
  let dx = 0;
  let dz = 0;
  for (let q = 0; q < 3; q += 1) {
    hx = R.hx[i] + (R.hx[j] - R.hx[i]) * t;
    hz = R.hz[i] + (R.hz[j] - R.hz[i]) * t;
    dx = x - (R.x[i] + (R.x[j] - R.x[i]) * t);
    dz = z - (R.z[i] + (R.z[j] - R.z[i]) * t);
    const g = dx * hx + dz * hz;
    if (q === 2 || a <= 0 || b >= 0) {
      break;
    }
    if (g > 0) {
      lo = t;
      a = g;
    } else {
      hi = t;
      b = g;
    }
    t = a - b > 1e-12 ? lo + ((hi - lo) * a) / (a - b) : t;
  }
  out.i = i;
  out.j = j;
  out.t = t;
  out.at = at;
  out.s = (i + t) * R.step;
  out.d = (dz * hx - dx * hz) / Math.sqrt(hx * hx + hz * hz);
  return true;
}
