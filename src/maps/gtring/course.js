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
 *   open[2]      1 where there is none: behind the apex of a tight bend, in
 *                front of where the walls before and after it meet
 *   kerb[2]      how wide the kerb is on that side there, metres, 0 none
 *   trap[2]      how far from the road's edge the gravel begins, or 0
 *   corners      [{ name, no, s0, apex, s1, dir }]
 * }
 * and what a surveyed circuit measures and Ryusei is given to match:
 *   real, east   whether it is a surveyed one, and whether its start
 *                straight runs +x (those driven anticlockwise)
 *   fall[2]      how much higher the ground at the wall's foot is than the
 *                road's own plane carried out to it, metres
 *   kerbGap[2]   metres of tar between the white line and the kerb,
 *   kerbHigh[2]  how far it stands up, metres,
 *   came[2]      null, or how much nearer the middle the road's edge is laid
 *                than it is, metres: only outside a hairpin with a sharp nose
 *   kerbInk[2]   and its paint, see INKS
 *   hump[2]      { from, wide, ink }: a sausage or a row of blocks behind
 *                that, from the road's edge, metres, wide 0 where none
 *   dip          where there is a trough round the inside of a bend, how deep
 *                it is and where its lip is (troughs), else undefined
 *   pave[2]      metres of tarmac past the edge
 *   band[2]      { from, to, ink }: the run off painted, past the edge, and
 *   band2[2]     a second stripe further out than that
 *   marks        what is seen from it and stands further off { castle,
 *                peak: [x, z], old: [[x, z], ...] }
 *   tree[2]      metres past the edge where the trees begin, 200 none
 *   tyre[2]      1 where the wall has tyres in front of it
 *   things       [kind, x, z, hx, hz, along, across, high, s, d, body,
 *                roof, note]: what stands by it
 *   pads         ground laid level by its pits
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
import { LINES } from './lines.js';

/* PAINT, by the letter it is written with in the surveys: red, white, green,
 * yellow, blue, black, concrete left bare, dry grass or worn turf, and the
 * blue of a sky. A code holds three in the order they come. */
export const INKS = '.rwgybkcds';
export function inkOf(letters) {
  let code = 0;
  for (let i = Math.min(3, letters.length) - 1; i >= 0; i -= 1) {
    code = code * 16 + Math.max(0, INKS.indexOf(letters[i]));
  }
  return code;
}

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
  if (data && data.e0) {
    NOW.land = landOf(data.dem, data.length);
  }
  RING = null;
  CELLS = null;
  return NOW;
}
/* A surveyed circuit's grid of heights lies over the map its hills came on,
 * in whole blocks, and is a little coarser on a lap of more than nine
 * kilometres. */
function landOf(dem, length) {
  const step = length > 9000 ? 8 : 6;
  const block = 4;
  const nodes = (count) => Math.floor(((count - 1) * dem.step) / (step * block)) * block + 1;
  return {
    x0: dem.x0, z0: dem.z0, nx: nodes(dem.nx), nz: nodes(dem.nz), step, block,
  };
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
 * The quickest line, where scripts/gt-lines.js has learnt it (./lines.js): a
 * curve through its points, kept off the white lines by the same `room`.
 * Null where it has not, or the road has been measured again since and is
 * another length.
 */
function learnt(R, C) {
  const L = LINES[C.id];
  if (!C.data || !L || Math.abs(L.length - R.length) > 3) {
    return null;
  }
  const V = unpack(L.d, 100);
  const m = V.length;
  const D = new Float64Array(R.n);
  for (let i = 0; i < R.n; i += 1) {
    const u = (i * m) / R.n;
    const j = Math.floor(u);
    const t = u - j;
    const a = V[(j + m - 1) % m];
    const b = V[j];
    const c = V[(j + 1) % m];
    const d = V[(j + 2) % m];
    const most = R.half[i] - C.room;
    const v = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    D[i] = Math.max(-most, Math.min(most, v));
  }
  return D;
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

/* A real one's: the points of its file with a curve through each four. What
 * is measured (`e0` in its file) is eased as little as it needs, because
 * every pass draws a tight corner in by a hand: a drift place with a corner
 * under ten metres says `soft`, how many passes its line gets. */
function realRoad(C) {
  const { data } = C;
  const [soft, softY, softW] = data.e0 ? [2, 5, 3] : [data.soft || 4, 12, 30];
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
    const x = ease(curve(X, at), soft);
    const z = ease(curve(Z, at), soft);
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
    n, length: long, x: ease(curve(X, at), soft), z: ease(curve(Z, at), soft), y: ease(curve(Y, at), softY), half: ease(curve(W, at).map((w) => w / 2), softW), names: C.names || [], startS: data.lead, at, S,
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

/*
 * WHAT IS MEASURED BESIDE THE ROAD, off the same file: `line` reads a list
 * that has a number at every point of it, straight from one to the next and
 * round the ring's own points, and `to` turns metres round the file's lap
 * into metres round the ring's, which differ by a hand here and there.
 */
function reader(road, n, length) {
  const { S, at } = road;
  const m = S.length - 1;
  const line = (text, scale, times) => {
    const V = unpack(text, scale);
    const out = new Float64Array(n);
    let j = 0;
    for (let i = 0; i < n; i += 1) {
      while (S[j + 1] <= at[i]) {
        j += 1;
      }
      out[i] = lerp(V[j], V[(j + 1) % m], (at[i] - S[j]) / (S[j + 1] - S[j]));
    }
    return times ? ease(out, times) : out;
  };
  const step = length / n;
  const to = (s) => {
    const L = S[m];
    const laps = Math.floor(s / L);
    const u = s - laps * L;
    let lo = 0;
    let hi = n;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (at[mid] <= u) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const next = lo + 1 < n ? at[lo + 1] : L;
    return (lo + Math.max(0, (u - at[lo]) / (next - at[lo] || 1)) + laps * n) * step;
  };
  return { line, to };
}
/* `put(i, share)` at every point of the ring from s0 to s1, metres, with
 * how much of the step round it lies inside: a kerb ends where it ends and
 * not at the next point. */
function span(R, s0, s1, put) {
  const a = s0 / R.step;
  const b = s1 / R.step;
  for (let i = Math.floor(a); i <= Math.ceil(b); i += 1) {
    const share = Math.max(0, Math.min(1, Math.min(i + 0.5, b) - Math.max(i - 0.5, a)));
    if (share > 0) {
      put(((i % R.n) + R.n) % R.n, share, i * R.step);
    }
  }
}

const pair = (make) => [make(0), make(1)];

/* A surveyed circuit's kerbs, run offs, walls and the rest onto the ring. */
function beside(R, C, road) {
  const { data } = C;
  const { n } = R;
  const { line, to } = reader(road, n, R.length);
  R.edge = pair((q) => line(data[`e${q}`], 10, 1).map((v, i) => v + R.half[i]));
  R.fall = pair((q) => line(data[`f${q}`], 100, 2));
  R.pave = pair((q) => line(data[`p${q}`], 10, 0));
  R.trap = pair((q) => line(data[`g${q}`], 10, 0));
  R.tree = pair((q) => line(data[`o${q}`], 1, 0));
  /* a hairpin whose nose is sharper than the road is wide is laid with its
   * outer edge brought in (`rounded` in scripts/gt-circuits.py), and what
   * stands by that edge stays where it stands */
  R.came = data.i0 ? pair((q) => line(data[`i${q}`], 10, 0)) : null;
  for (const side of [0, 1]) {
    for (let i = 0; i < n; i += 1) {
      /* half way from "none" to "some" is some, at the distance it is */
      const g = R.trap[side];
      const t = R.tree[side];
      const e = R.edge[side][i] - R.half[i];
      R.pave[side][i] = R.pave[side][i] < 0.3 ? 0 : Math.min(R.pave[side][i], e);
      g[i] = g[i] < 0.05 || g[i] > e - 0.8 ? 0 : g[i];
      t[i] = t[i] > 110 ? 200 : t[i];
    }
  }
  const wide = pair(() => new Float64Array(n));
  for (const [side, a, b, w, ink, gap, high] of data.kerb) {
    const s0 = to(a);
    const s1 = to(b);
    if (high) {
      span(R, s0, s1, (i, share) => {
        if (share >= 0.5) {
          R.hump[side].from[i] = gap || 0;
          R.hump[side].wide[i] = w;
          R.hump[side].ink[i] = inkOf(ink);
        }
      });
      continue;
    }
    span(R, s0, s1, (i, share) => {
      wide[side][i] = Math.max(wide[side][i], w * share);
    });
    /* its paint and where it stands reach a step past its ends, so a point
     * between two rows never has one without the other */
    span(R, s0 - 2 * R.step, s1 + 2 * R.step, (i) => {
      if (!R.kerbInk[side][i] || wide[side][i] >= w * 0.5) {
        R.kerbInk[side][i] = inkOf(ink);
        R.kerbGap[side][i] = gap || 0;
      }
    });
  }
  R.kerb = wide;
  /* a band that goes on in the next row of the list runs straight from the
   * middle of the one to the middle of the other */
  const rows = data.paint.map(([side, a, b, from, till, ink, second]) => ({
    side, a: to(a), b: to(b), from, till, ink, Q: (second ? R.band2 : R.band)[side],
  }));
  for (const r of rows) {
    const on = (p, q) => q.Q === p.Q && q.ink === p.ink && Math.abs(q.a - p.b) < 1.5 && Math.abs(q.from - p.from) < 4;
    const was = rows.find((q) => q !== r && on(q, r));
    const next = rows.find((q) => q !== r && on(r, q));
    const mid = (r.a + r.b) / 2;
    span(R, r.a, r.b, (i, share, s) => {
      if (share >= 0.5) {
        const o = s < mid ? was : next;
        const far = o ? Math.min(0.5, Math.abs(s - mid) / Math.max(1, Math.abs((o.a + o.b) / 2 - mid))) : 0;
        const e = R.edge[r.side][i] - R.half[i];
        r.Q.from[i] = o ? lerp(r.from, o.from, far) : r.from;
        r.Q.to[i] = Math.min(o ? lerp(r.till, o.till, far) : r.till, e);
        r.Q.ink[i] = r.Q.to[i] > r.Q.from[i] + 0.1 ? inkOf(r.ink) : 0;
      }
    });
  }
  for (const [side, a, b] of data.tyres) {
    span(R, to(a), to(b), (i, share) => {
      R.tyre[side][i] = share >= 0.5 ? 1 : R.tyre[side][i];
    });
  }
  for (let side = 0; side < (R.came ? 2 : 0); side += 1) {
    for (let i = 0; i < n; i += 1) {
      const by = R.came[side][i];
      R.kerbGap[side][i] += by;
      R.hump[side].from[i] += by;
      for (const Q of [R.band[side], R.band2[side]]) {
        Q.from[i] += by;
        Q.to[i] += by;
      }
    }
  }
  R.things = data.thing.map((t) => {
    const q = t.slice();
    q[8] = to(t[8]);
    return q;
  });
  road.names = data.corner.map(([s, name]) => [to(s), name]);
  road.startS = to(data.lead);
}

/* The ground laid level round a surveyed circuit's garages: from the pit
 * wall to past the back of them, at the road's own height and with its own
 * slope, when that straight runs along the page (./circuits.js). */
function padsOf(R) {
  const out = [];
  for (const t of R.things) {
    const [kind, x, z, hx, , along, across] = t;
    if (kind !== 'pits' || Math.abs(hx) < 0.998) {
      continue;
    }
    const s = t[8];
    const i = Math.floor(s / R.step) % R.n;
    const up = z < R.z[i] ? -1 : 1;
    const at = (o) => {
      const j = (((i + Math.round((o * hx) / R.step)) % R.n) + R.n) % R.n;
      return R.y[j];
    };
    const wall = R.z[i] + up * (R.edge[up * R.hx[i] > 0 ? 1 : 0][i] + 1.4);
    const back = z + up * (across + 16);
    const g = (at(along) - at(-along)) / (2 * along);
    out.push({
      name: 'paddock', x0: x - along - 14, x1: x + along + 14, z0: Math.min(wall, back), z1: Math.max(wall, back), h: at(-along) - g * 14, g, soft: 22,
    });
  }
  return out;
}

/*
 * WHERE TWO PARTS OF THE LAP SHARE THE GROUND between them, each has it as
 * far as where the two are equally near, and no further. Behind the apex of a
 * tight bend that is where the walls before and after it meet, and from there
 * in to the apex there is none; and there is none where two roads lie side by
 * side on one run off. `open` says where. Where a wall was found within SHARED
 * of half way it is the one wall between them, and each side has its own face.
 */
const SHARED = 1.6;
function folded(R) {
  const {
    n, x, z, hx, hz,
  } = R;
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1;
    const E = R.edge[side];
    for (let i = 0; i < n; i += 1) {
      const rx = -hz[i] * sg;
      const rz = hx[i] * sg;
      let most = Infinity;
      for (const j of cells().get(cellKey(x[i] + rx * E[i], z[i] + rz * E[i])) || []) {
        const gap = Math.abs(j - i);
        if (gap < 3 || n - gap < 3) {
          continue;
        }
        const dx = x[j] - x[i];
        const dz = z[j] - z[i];
        const to = dx * rx + dz * rz;
        /* a place e out is e from here, and as far from there when this is e */
        most = to > 0.02 ? Math.min(most, (dx * dx + dz * dz) / (2 * to)) : most;
      }
      const least = R.half[i] + 0.6;
      if (E[i] > most + SHARED) {
        E[i] = Math.max(least, most);
        R.open[side][i] = 1;
      } else if (E[i] > most - 0.7) {
        E[i] = Math.max(least, most - 0.7);
      }
    }
  }
}

/*
 * NO WALL RUNS STRAIGHT AT THE ROAD. Read off square to the road, a run off
 * that opens out in a couple of metres, or the tongue of it between two parts
 * of the lap, is a wall end on to whoever comes along the edge. A real one is
 * brought out at a slant, so the edge opens and closes by no more than SLANT
 * metres for each one along it, and stops short of the middle a bend goes
 * round, where square to the road is every way at once. Only ever nearer the
 * road, never further.
 */
const SLANT = 1.2;
function eased(R) {
  const { n, k, step } = R;
  for (const side of [0, 1]) {
    const sg = side ? 1 : -1;
    const E = R.edge[side];
    const was = E.slice();
    for (let i = 0; i < n; i += 1) {
      E[i] = Math.max(Math.min(E[i], R.half[i] + 0.6), Math.min(E[i], 0.86 / Math.max(0.001, sg * k[i])));
    }
    const more = (i) => SLANT * step * Math.max(0.1, 1 - sg * k[i] * E[i]);
    for (let q = 0; q < 2 * n; q += 1) {
      const i = q % n;
      const j = (i + 1) % n;
      E[j] = Math.min(E[j], E[i] + more(i));
    }
    for (let q = 2 * n; q > 0; q -= 1) {
      const j = q % n;
      const i = (q - 1) % n;
      E[i] = Math.min(E[i], E[j] + more(j));
    }
    for (let i = 0; i < n; i += 1) {
      if (was[i] - E[i] > 0.7) {
        R.open[side][i] = 0;
      }
    }
  }
}

/* What a road with nothing measured beside it has beside it: nothing. */
function bare(R) {
  R.fall = pair(() => new Float64Array(R.n));
  R.pave = pair(() => new Float64Array(R.n));
  R.tree = pair(() => new Float64Array(R.n).fill(200));
  R.kerbInk.forEach((v) => v.fill(inkOf('wr')));
}

/* The kerbs, the run off and the walls of a circuit nobody has measured. */
function imagined(R, C) {
  const {
    n, k, half, step, x, z,
  } = R;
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
  bare(R);
  for (const side of [0, 1]) {
    for (let i = 0; i < n; i += 1) {
      if (R.kerb[side][i] > 0.3) {
        R.band[side].from[i] = R.kerb[side][i];
        R.band[side].to[i] = R.kerb[side][i] + 0.9;
        R.band[side].ink[i] = inkOf('g');
      }
    }
  }
  R.things = [];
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

  const M = C.data && C.data.e0 ? C.data : null;
  const bank = C.bank || road.bank || (M ? reader(road, n, length).line(M.b, 1000, 3) : null) || ease(k.map((v) => Math.max(-BANK_MAX, Math.min(BANK_MAX, v * BANK_K))), 20);
  const asFound = C.cork ? Float64Array.from(bank) : null;
  const dip = C.cork ? troughs(C.cork, n, step, k, half, bank) : null;

  const R = {
    n, step, length, x, z, y, hx, hz, k, bank, half, id: C.id, name: C.name,
  };
  RING = R;
  R.real = Boolean(C.real);
  R.lineD = learnt(R, C) || (C.real ? racingLine : evenLine)(R, half.map((h) => h - C.room));
  R.kerbGap = pair(() => new Float64Array(n));
  R.kerbInk = pair(() => new Uint16Array(n));
  R.hump = pair(() => ({ from: new Float64Array(n), wide: new Float64Array(n), ink: new Uint16Array(n) }));
  R.band = pair(() => ({ from: new Float64Array(n), to: new Float64Array(n), ink: new Uint16Array(n) }));
  R.band2 = pair(() => ({ from: new Float64Array(n), to: new Float64Array(n), ink: new Uint16Array(n) }));
  R.tyre = pair(() => new Uint8Array(n));
  R.measured = Boolean(M);
  R.marks = (M && M.marks) || {};
  R.kerbHigh = pair(() => new Float64Array(n).fill(0.05));
  R.open = pair(() => new Uint8Array(n));
  R.things = [];
  if (road.out || C.fit) {
    bare(R);
  }
  if (road.out) {
    return venueRing(R, road, C);
  }
  if (C.fit) {
    /* somebody's own map says where its road's walls are */
    C.fit(R);
    R.corners = findCorners(R, road);
    R.startS = road.startS;
    return R;
  }
  if (M) {
    beside(R, C, road);
  } else {
    imagined(R, C);
  }
  if (dip) {
    /* the ground under the wall the bend goes round stays where the survey
     * found it, whatever the road before it does */
    R.dip = dip;
    for (let i = 0; i < n; i += 1) {
      if (dip.on[i] > 0) {
        const side = dip.sg[i] < 0 ? 0 : 1;
        const e = dip.sg[i] * R.edge[side][i];
        const was = y[i] - asFound[i] * e + R.fall[side][i];
        R.fall[side][i] = was - (y[i] - bank[i] * e - dipAt(R, i, i, 0, e).h);
      }
    }
  }
  if (C.real) {
    /* a wall sixty metres off has to be near something */
    R.reach = 62;
    for (let i = 0; i < n; i += 1) {
      R.reach = Math.max(R.reach, R.edge[0][i] + 12, R.edge[1][i] + 12);
    }
  }

  if (M) {
    folded(R);
    eased(R);
  }
  /* no two walls in one place: never past half way to another part of the
   * lap */
  for (let side = 0; side < (M ? 0 : 2); side += 1) {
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
  if (C.real && !M) {
    /* And never past where the inside of a bend turns about, where a wall
     * laid behind it doubles back on itself (a real circuit's hairpins). */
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
  const give = M ? 1.2 : (C.real ? 5 : 1.5);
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
        if (!R.open[side][q]) {
          R.edge[side][q] = Math.max(was[q] - give, Math.min(was[q] + give, e));
        }
      }
    }
  }

  for (const side of M ? [] : [0, 1]) {
    for (let i = 0; i < n; i += 1) {
      R.tyre[side][i] = R.trap[side][i] > 0 && R.edge[side][i] > half[i] + 13 ? 1 : 0;
    }
  }
  R.corners = M && M.corner.length ? saidCorners(R, road) : findCorners(R, road);
  R.startS = road.startS;
  R.east = R.hx[Math.floor(R.startS / step) % n] > 0;
  R.pads = M ? padsOf(R) : null;
  if (M) {
    /* whoever asks the circuit for its pads is told the same */
    C.pads = R.pads;
  }
  return R;
}

/*
 * A SURVEYED CIRCUIT'S CORNERS are the ones a driver counts, said by whoever
 * looked at it, each by where it is tightest: how far it reaches either way
 * is worked out here. Two that follow one another the same way about meet
 * where the road between them is straightest.
 */
function saidCorners(R, road) {
  const { n, k, step } = R;
  const list = road.names.map(([s, name]) => ({ s: (s + R.length) % R.length, name }));
  const from = (s) => (s - road.startS + R.length) % R.length;
  list.sort((a, b) => from(a.s) - from(b.s));
  const mod2 = (i) => ((i % n) + n) % n;
  const out = list.map((c, q) => {
    /* tightest within twenty metres of where it was said to be */
    const at = Math.round(c.s / step);
    let apex = at;
    let sum = 0;
    for (let i = at - 8; i <= at + 8; i += 1) {
      sum += k[mod2(i)];
    }
    const dir = sum < 0 ? -1 : 1;
    for (let i = at - 10; i <= at + 10; i += 1) {
      apex = dir * k[mod2(i)] > dir * k[mod2(apex)] ? i : apex;
    }
    return {
      name: c.name, no: q + 1, dir, apexI: apex, most: Math.max(1e-4, dir * k[mod2(apex)]),
    };
  });
  out.forEach((c, q) => {
    const reach = (way, other) => {
      const lim = Math.min(0.0035, c.most * 0.4);
      let gap = (way * (other.apexI - c.apexI) + 3 * n) % n;
      gap = gap || n;
      let end = 0;
      let low = Infinity;
      let least = 0;
      for (let i = 1; i < gap; i += 1) {
        const v = c.dir * k[mod2(c.apexI + way * i)];
        if (v < low) {
          low = v;
          least = i;
        }
        if (v < lim) {
          break;
        }
        end = i;
      }
      return end === gap - 1 ? least : end;
    };
    const a = reach(-1, out[(q + out.length - 1) % out.length]);
    const b = reach(1, out[(q + 1) % out.length]);
    c.turn = 0;
    for (let i = -a; i <= b; i += 1) {
      c.turn += Math.abs(k[mod2(c.apexI + i)]) * step;
    }
    c.s0 = mod2(c.apexI - a) * step;
    c.s1 = mod2(c.apexI + b) * step;
    c.apex = mod2(c.apexI) * step;
    c.radius = 1 / c.most;
  });
  return out;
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
 * A TROUGH ROUND THE INSIDE OF A HAIRPIN: slabs of concrete laid a third as
 * steep as a stair, and the tar round the outside of them at a third of
 * that, so there is a lip between the two that a wheel falls off. `lip` is
 * how far in from the middle it is, `lean` how much steeper it is past it,
 * `on` how much of all this there is, coming and going in TROUGH.ends metres.
 * Past the slabs the ground is level, and rises from there to what the survey
 * found under the wall.
 */
const TROUGH = { ends: 21, lip: 0.22, step: 0.07 };
function troughs(cork, n, step, k, half, bank) {
  const T = { sg: new Float64Array(n), on: new Float64Array(n), lip: new Float64Array(n), lean: new Float64Array(n), out: new Float64Array(n) };
  for (const b of cork) {
    let turns = 0;
    for (let i = 0; i < n; i += 1) {
      turns += i * step > b.a && i * step < b.b ? k[i] : 0;
    }
    const sg = turns < 0 ? -1 : 1;
    for (let i = 0; i < n; i += 1) {
      const far = Math.min(i * step - b.a, b.b - i * step);
      const ease1 = (t) => (t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t)));
      bank[i] += (sg * b.bank - bank[i]) * ease1(far / 26);
      if (far > -4 * step) {
        T.sg[i] = sg;
        T.on[i] = ease1(far / TROUGH.ends);
        T.lip[i] = Math.max(0.2, half[i] - b.wide);
        T.lean[i] = (b.trough - b.bank) * T.on[i];
        T.out[i] = half[i];
      }
    }
  }
  return T;
}
/* How far under the road's one plane the trough is at d, and how much more
 * steeply it falls there, outward. */
const dipped = { h: 0, g: 0 };
function dipAt(R, i, j, t, d) {
  const T = R.dip;
  dipped.h = 0;
  dipped.g = 0;
  const sg = T.sg[i] || T.sg[j];
  const a = sg * d;
  if (!sg || a <= 0) {
    return dipped;
  }
  const lip = lerp(T.lip[i] || T.lip[j], T.lip[j] || T.lip[i], t);
  if (a <= lip) {
    return dipped;
  }
  const on = lerp(T.on[i], T.on[j], t);
  const lean = lerp(T.lean[i], T.lean[j], t);
  const out = lerp(T.out[i] || T.out[j], T.out[j] || T.out[i], t);
  const u = (Math.min(a, out) - lip) / TROUGH.lip;
  dipped.h = lean * (Math.min(a, out) - lip) + TROUGH.step * on * Math.min(1, u);
  dipped.g = lean + (u < 1 ? (TROUGH.step * on) / TROUGH.lip : 0);
  if (a > out) {
    /* level from the last slab out */
    const b = sg * lerp(R.bank[i], R.bank[j], t) * on;
    dipped.h -= b * (a - out);
    dipped.g = -b;
  }
  return dipped;
}

/*
 * How high the road is at s, d metres right of its middle: the fall across
 * it, the crown of the kerb, and past that the same fall easing out.
 */
export function roadHeight(R, i, j, t, d) {
  if (R.venue) {
    return venueHeight(R, i, j, t, d);
  }
  if (R.measured) {
    return laidHeight(R, i, j, t, d);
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

/*
 * On a surveyed one the road's plane goes on out past its edge, and from
 * EASE metres out, or a third of the way to a wall that is nearer than that,
 * the ground turns from it to where the survey found it at the wall's foot.
 * `out` is given how steeply it does that: 0 on the plane.
 */
const EASE = 3;
const fallen = { h: 0, g: 0 };
function fallAt(R, side, i, j, t, a, half) {
  fallen.h = 0;
  fallen.g = 0;
  const e = lerp(R.edge[side][i], R.edge[side][j], t);
  const from = half + Math.min(EASE, (e - half) * 0.35);
  if (a <= from || e - from < 0.5) {
    return fallen;
  }
  const f = lerp(R.fall[side][i], R.fall[side][j], t);
  const w = e - from;
  const u = (a - from) / w;
  if (u < 1) {
    fallen.h = f * u * u * (2 - u);
    fallen.g = (f * u * (4 - 3 * u)) / w;
  } else {
    fallen.h = f + (f * (u - 1) * 0.5);
    fallen.g = (f * 0.5) / w;
  }
  return fallen;
}

function laidHeight(R, i, j, t, d) {
  const a = d < 0 ? -d : d;
  const half = lerp(R.half[i], R.half[j], t);
  let h = lerp(R.y[i], R.y[j], t) - lerp(R.bank[i], R.bank[j], t) * d;
  if (R.dip) {
    h -= dipAt(R, i, j, t, d).h;
  }
  if (a <= half) {
    return h;
  }
  const side = d < 0 ? 0 : 1;
  h += fallAt(R, side, i, j, t, a, half).h;
  const w = lerp(R.kerb[side][i], R.kerb[side][j], t);
  const out = a - half;
  if (w > 0.2) {
    const u = (out - R.kerbGap[side][i]) / w;
    const up = R.kerbHigh[side][i];
    if (u > 0) {
      h += u < 1 ? up * u : up * Math.max(0, 1 - (u - 1) * w * 2);
    }
  }
  const H = R.hump[side];
  if (H.wide[i] > 0) {
    const u = ((out - H.from[i]) / H.wide[i]) * 2 - 1;
    h += u > -1 && u < 1 ? HUMP * (1 - u * u) : 0;
  }
  if (out > 2 && out > R.pave[side][i]) {
    h -= 0.05 * Math.min(1, (out - Math.max(2, R.pave[side][i])) / 2);
  }
  return h;
}
/* How far a sausage stands up. */
const HUMP = 0.1;

/* How the ground lies across the road at d, metres up for a metre to the
 * right: what a wheel out there leans on. */
export function acrossAt(R, i, j, t, d) {
  let b = -(R.bank[i] + (R.bank[j] - R.bank[i]) * t);
  if (R.dip) {
    b -= dipAt(R, i, j, t, d).g * (d < 0 ? -1 : 1);
  }
  if (!R.measured) {
    return d < 9 && d > -9 ? b : 0;
  }
  const a = d < 0 ? -d : d;
  const half = R.half[i];
  if (a <= half) {
    return b;
  }
  const g = fallAt(R, d < 0 ? 0 : 1, i, j, t, a, half).g;
  return b + (d < 0 ? -g : g);
}
/* And at a point of the ring, as R.bank has it: the lean of whichever part
 * of a troughed bend the racing line is on. */
export const leanAt = (R, i, d) => (R.dip ? -acrossAt(R, i, i, 0, d) : R.bank[i]);
/*
 * HOW MUCH MORE A TROUGH HOLDS than its tar. A car that goes round leaning
 * on a wall is pressed into it by its own speed, twice its weight at a
 * hundred. The car model keeps its weight upright and is told only how the
 * ground faces, so the rest of that is said here, as grip: 1 anywhere else.
 */
export function pressed(R, i, d) {
  const T = R.dip;
  return T && T.on[i] > 0 && T.sg[i] * d > T.lip[i] + 0.1 && T.sg[i] * d < T.out[i] + 0.4 ? 1 + 0.32 * T.on[i] : 1;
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

/*
 * HOW FAR PAST THE EDGE a wall stands at point i, measured straight across
 * the road, and how thin it is there. The edge mostly runs along with the
 * road. Where the run off opens out or closes in, "across the road" is a
 * slant across the wall, and a wall set back by a hand's width that way would
 * be in the way of a car still inside the edge: so it stands further back and
 * is thinner. Where two parts of the lap share the ground there is one line
 * for the two of them, and each one's wall is on it.
 */
export function offEdge(C, side, i, out) {
  const sg = side ? 1 : -1;
  let along = 1;
  let bow = 0;
  for (let q = -2; q < 2; q += 1) {
    const a = (i + q + C.n) % C.n;
    const b = (a + 1) % C.n;
    const da = sg * C.edge[side][a];
    const db = sg * C.edge[side][b];
    const x = C.x[b] - C.hz[b] * db - C.x[a] + C.hz[a] * da;
    const z = C.z[b] + C.hx[b] * db - C.z[a] - C.hx[a] * da;
    const l = Math.sqrt(x * x + z * z);
    if (l > 0.01) {
      along = Math.min(along, Math.abs(x * C.hx[i] + z * C.hz[i]) / l);
      /* and by how much the edge bows out from a straight length of it: a
       * hand or two, sixty metres out from a tight bend */
      bow = Math.max(bow, (l * l * Math.abs(C.k[a])) / (8 * Math.max(1, 1 - sg * C.k[a] * C.edge[side][a])));
    }
  }
  out.d = C.open[side][i] ? 0 : Math.max(RAIL.back, Math.min(1.9, (0.42 + bow) / Math.max(0.1, along) - 0.7));
  out.r = Math.max(0.09, Math.min(0.3, (0.7 + out.d) * along - 0.27 - bow));
  return out;
}

/* A grid of which points of the line are near where, CELL metres square. */
const CELL = 16;
/* A real one's woods begin further out than that, and ask. */
const reachOf = (C) => (C.real ? RING.reach || 62 : 34);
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
 * Whether x, z is behind the wall square across from every place on the lap,
 * and not only from the nearest: where the wall steps out all at once one
 * spot is beside two places, and open ground from one of them.
 */
export function squarely(R, x, z) {
  const list = cells().get(cellKey(x, z)) || [];
  for (let q = 0; q < list.length; q += 1) {
    const k = list[q];
    const dx = x - R.x[k];
    const dz = z - R.z[k];
    const f = dx * R.hx[k] + dz * R.hz[k];
    const d = dz * R.hx[k] - dx * R.hz[k];
    if (f < 1.2 && f > -1.2 && (d < 0 ? -d : d) < R.edge[d < 0 ? 0 : 1][k] + 0.2) {
      return false;
    }
  }
  return true;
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
    const X = R.x;
    const Z = R.z;
    let i = hint < 4 ? hint - 4 + n : hint - 4;
    for (let q = 0; q < 9; q += 1) {
      const dx = x - X[i];
      const dz = z - Z[i];
      const e = dx * dx + dz * dz;
      if (e < best) {
        best = e;
        at = i;
      }
      i = i + 1 === n ? 0 : i + 1;
    }
    /* the nearest of the nine is the last of them: it is further on yet, as
     * it is right across the outside of a hairpin */
    const way = at === (hint + 4) % n ? 1 : (at === (hint - 4 + n) % n ? n - 1 : 0);
    for (let q = 0; way && q < 60; q += 1) {
      const i = (at + way) % n;
      const dx = x - R.x[i];
      const dz = z - R.z[i];
      const e = dx * dx + dz * dz;
      if (e >= best) {
        break;
      }
      best = e;
      at = i;
    }
    /* and one that is out past both walls of where it was thought to be has
     * been lost sight of, as a wheel on the very inside of a hairpin can be,
     * where one place is as near as another: it is looked for afresh, and
     * taken for there if that is on the road or by it */
    const far = Math.max(R.edge[0][at], R.edge[1][at]) + 6;
    if (R.measured && best > far * far && nearest(x, z, -1, out) && out.d < far / 2 && out.d > -far / 2) {
      return true;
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
