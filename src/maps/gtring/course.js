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

/* Metres between the points of the line, and half the road's width. */
export const STEP = 2;
export const HALF = 6.6;
export const KERB = 1.25;
/* The road's own mesh, kerbs, line and verge in it, reaches this far. */
export const RIBBON = 11;
/* The barrier's own: how many points of the line one length of it spans, and
 * how far behind `edge` the middle of it is. */
export const RAIL = { every: 4, back: 0.32 };
/* Where the lap is counted from, metres from the first point. */
export const NAME = 'Ryusei Ring';

/* [x, z, radius, name]: x east, z south. Clockwise seen from above. */
const NODES = [
  [388, 232, 58, 'Minato'],
  [-352, 236, 40, 'Tobari'],
  [-330, 96, 74, 'Ishidan'],
  [-402, 6, 62, ''],
  [-332, -84, 62, ''],
  [-374, -226, 50, 'Torii'],
  [-196, -232, 190, ''],
  [-40, -262, 150, 'Mine'],
  [128, -236, 74, 'Taki'],
  [104, -62, 34, 'Suzume'],
  [262, -66, 90, ''],
  [318, -214, 24, 'Kabuto'],
  [402, -150, 60, ''],
  [402, 58, 26, 'Hatoba'],
  [452, 92, 24, ''],
];

/* Heights: [how far from corner a to corner b, as a + share, metres]. */
const HEIGHTS = [
  [0.0, 6], [0.5, 6], [1.0, 7], [2.0, 13], [3.0, 20], [4.0, 27], [5.0, 34], [6.0, 37], [6.6, 35], [7.0, 38], [7.7, 39.5], [8.0, 37],
  [8.5, 24], [9.0, 16], [9.6, 17], [10.0, 21], [11.0, 30], [12.0, 28], [12.5, 19], [13.0, 11], [14.0, 7.5],
];

/* The camber a corner is laid with: the curvature times this, never more
 * than BANK_MAX, and a road that is straight falls to one side a little so
 * the rain runs off it. */
const BANK_K = 2.6;
const BANK_MAX = 0.075;

const lerp = (a, b, t) => a + (b - a) * t;

/* The corners rounded and the whole walked out evenly. */
function walk() {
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
 * THE RACING LINE. Every point is slid across the road until the bend at
 * it is the mean of the bends either side, in steps from far neighbours
 * down to near ones: the path of least, and least changing, curvature
 * inside the white lines, which is near enough the quick way round. `room`
 * is how near the edge the middle of a car may go.
 */
function racingLine(R, room) {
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
  for (let gap = 64; gap >= 1; gap /= 2) {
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
        const lim = (d) => Math.max(-room, Math.min(room, d));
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

let RING = null;
export function ring() {
  if (RING) {
    return RING;
  }
  const W = walk();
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

  const HS = [];
  const HV = [];
  for (const [at, h] of HEIGHTS) {
    const i = Math.floor(at);
    const a = i === 0 ? 0 : cornerS[i];
    const b = i + 1 < cornerS.length ? cornerS[i + 1] : length;
    HS.push(i === 0 ? cornerS[0] + (cornerS[1] - cornerS[0]) * (at - i) : a + (b - a) * (at - i));
    HV.push(h);
  }
  /* the list starts at the first corner, which is the first point or so */
  HS[0] = 0;
  HS.push(length);
  const y = ease(resample(HS, HV, length, n), 260);
  const bank = ease(k.map((v) => Math.max(-BANK_MAX, Math.min(BANK_MAX, v * BANK_K))), 20);

  const R = {
    n, step, length, x, z, y, hx, hz, k, bank, nodes: NODES, cornerS,
  };
  R.lineD = racingLine(R, HALF - 1.15);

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
      const near = HALF - 1.15 - sg * R.lineD[i];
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
      const long = side === 0 && i * step > 2480 ? 42 : 30;
      for (let q = -10; q <= long - 4; q += 1) {
        const v = -sg * k[(i + n - q) % n];
        const w = q < 0 ? 1 + q / 11 : 1 - q / long;
        o = Math.max(o, v * w);
      }
      out[i] = o;
    }
    hot = ease(hot, 6);
    const run = ease(out.map((o) => Math.min(17, Math.max(0, (o - 0.0035) * 1500))), 24);
    for (let i = 0; i < n; i += 1) {
      R.kerb[side][i] = KERB * Math.max(0, Math.min(1, (hot[i] - 0.3) * 4));
      R.edge[side][i] = HALF + 5.2 + run[i];
      R.trap[side][i] = run[i] > 4.5 ? 3.4 : 0;
    }
    R.edge[side] = ease(R.edge[side], 10);
  }
  /* the start straight has the pit wall on its right and the stand's on its
   * left, each a car's width off the road */
  for (let i = 0; i < n; i += 1) {
    if (z[i] > 215 && x[i] < 330 && x[i] > -285) {
      R.edge[0][i] = HALF + 3.4;
      R.edge[1][i] = HALF + 3.0;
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
        for (let j = 0; j < n; j += 3) {
          const gap = Math.min(Math.abs(j - i), n - Math.abs(j - i)) * step;
          if (gap < 60) {
            continue;
          }
          const dx = px - x[j];
          const dz = pz - z[j];
          if (dx * dx + dz * dz < (e + 3) * (e + 3)) {
            clash = true;
            break;
          }
        }
        if (!clash || e < HALF + 2) {
          break;
        }
        e -= 0.5;
      }
      R.edge[side][i] = e;
    }
  }
  /*
   * A barrier is straight lengths bolted end to end, and the edge is where
   * they are and not the curve they were laid along: where the run off opens
   * out the one cut inside the other by the width of a door, and a car went
   * through the rail to be stopped behind it.
   */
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
        R.edge[side][q] = Math.max(was[q] - 1.5, Math.min(was[q] + 1.5, e));
      }
    }
  }

  R.corners = findCorners(R, cornerS);
  /* the line itself, and the grid behind it: a third of the way along */
  R.startS = cornerS[0] + (cornerS[1] - cornerS[0]) * 0.52;
  RING = R;
  return R;
}

/* The corners a driver would count: a run of the lap that turns one way,
 * by more than fifteen degrees or so. */
function findCorners(R, cornerS) {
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
  const line = cornerS[0] + (cornerS[1] - cornerS[0]) * 0.52;
  const from = (s) => (s - line + R.length) % R.length;
  out.sort((a, b) => from(a.apex) - from(b.apex));
  out.forEach((c, i) => {
    c.no = i + 1;
    let best = 40;
    NODES.forEach((nd, j) => {
      const d = Math.abs(cornerS[j] - c.apex);
      const g = Math.min(d, R.length - d);
      if (nd[3] && g < best) {
        best = g;
        c.name = nd[3];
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
  const y = lerp(R.y[i], R.y[j], t);
  const b = lerp(R.bank[i], R.bank[j], t);
  const a = d < 0 ? -d : d;
  let h = y - b * (a > 9 ? (d < 0 ? -9 : 9) : d);
  if (a > HALF) {
    const kr = d < 0 ? R.kerb[0] : R.kerb[1];
    const w = lerp(kr[i], kr[j], t);
    if (w > 0.2) {
      const u = (a - HALF) / w;
      /* up five centimetres to its back edge, and down again behind it */
      h += u < 1 ? 0.05 * u : 0.05 * Math.max(0, 1 - (u - 1) * w * 2);
    }
    if (a > HALF + 2) {
      /* and the verge lies a little lower than the road */
      h -= 0.05 * Math.min(1, (a - HALF - 2) / 2);
    }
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
const REACH = 34;
let CELLS = null;
function cells() {
  if (CELLS) {
    return CELLS;
  }
  const R = ring();
  const map = new Map();
  for (let i = 0; i < R.n; i += 1) {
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
 * more than REACH away.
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
    const list = cells().get((Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500);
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
    if (best > REACH * REACH) {
      return false;
    }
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
