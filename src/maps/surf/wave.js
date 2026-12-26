/*
 * wave.js: a breaking wave, as numbers: Ryujin Point's here, and every other
 * spot's by what ./spots.js changes of it. Pure: no Three.js, so the
 * surfer (src/game/surfmodel.js), the check (scripts/surf-check.js) and the
 * page all stand on one wave, and what is drawn is what is ridden: the
 * tables made here are the textures the sea's vertex shader reads
 * (./sea.js), to the number.
 *
 * WHAT A BREAKING WAVE IS HERE. Swells come in along +x, one every PERIOD
 * seconds, all at one speed. Each peels along +z: at any place z on the
 * crest it breaks when the peel gets there. So the shape of the wave at z is
 * a slice, and which slice is one number, the phase: how long since the
 * peel went by, in the time a lip takes to fall.
 *
 *   phase -8 .. -1   a shoulder, getting steeper
 *         -1 .. 0    the pocket: a wall, going over vertical at the top
 *          0 .. 1    the lip is in the air, a thing thrown and falling
 *          1 .. 2.2  it has landed: a tube, open only at the shoulder's end
 *        2.2 .. 3    the tube shuts
 *          3 .. 14   white water, a rolling heap getting lower
 *
 * A slice is a curve and not a height, because a lip hangs over: COLS points
 * from the flat in front, up the face, round under the lip to its tip, back
 * over the top and down behind. They are drawn from a dozen handles at a
 * dozen phases (KEYS), and a slice between is between. The tube's wall is
 * the ellipse of New (1983), a root three longer than it is high, leaning;
 * the lip falls as a thrown thing falls. Two kinds of slice are kept, a
 * PITCHING one and a CRUMBLING one, and a wave is some of each along its
 * crest, which is what makes one section a barrel and the next a wall.
 *
 * THE WATER goes the other way. Seen from the wave, it comes in along the
 * flat at the wave's own speed and runs up the face, slower the higher it
 * is (Bernoulli), over the top or out along the lip. flow() is that, and it
 * is what holds a surfer up a hill that is falling away under them.
 *
 * Everything is in metres, seconds and the world's axes; heights are over
 * the still sea.
 *
 * A LEFT is a right in a mirror. All the sums are done for a wave that peels
 * along +z, which is to the right of somebody riding it; a spot that breaks
 * the other way (`dir` -1) answers in the world with z turned over, and
 * `raw` is the same wave before that, which is what the surfer's own model
 * rides, so both ways are the one ride and the one set of checks.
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

/* The wave runs along +x and peels along +z. */
export const COLS = 97;
/* Where each part of a slice begins, by column: the flat, the trough's foot,
 * the face, the lip's underside, its tip, the crest, the back, the flat
 * behind. Every second column is a slice too, which is Low's. */
export const C_FOOT = 14;
export const C_FACE = 26;
export const C_WALL = 40;
export const C_ROOF = 52;
export const C_TIP = 64;
export const C_CREST = 76;
export const C_BACK = 86;

/* The rows of the table: phase, in three strides, closest where most
 * happens. Kept simple because the shader works the same sum. */
export const PH0 = -8;
export const PH1 = -1;
export const PH2 = 3;
export const PH3 = 14;
const D01 = 4;
const D12 = 16;
const D23 = 2;
export const R1 = (PH1 - PH0) * D01;
export const R2 = R1 + (PH2 - PH1) * D12;
export const ROWS = R2 + (PH3 - PH2) * D23 + 1;
export function rowOf(ph) {
  if (ph <= PH0) {
    return 0;
  }
  if (ph < PH1) {
    return (ph - PH0) * D01;
  }
  if (ph < PH2) {
    return R1 + (ph - PH1) * D12;
  }
  return ph < PH3 ? R2 + (ph - PH2) * D23 : ROWS - 1;
}
export function phaseOf(row) {
  return row < R1 ? PH0 + row / D01 : (row < R2 ? PH1 + (row - R1) / D12 : PH2 + (row - R2) / D23);
}

/* What a table's point holds. */
export const STRIDE = 8;
/* x, y in wave heights; foam; how much light comes through; the way the
 * curve runs (a unit); where the water there came from, in heights; shade. */
const deg = Math.PI / 180;

/*
 * THE HANDLES. Each row is a phase:
 *   h        the crest's height
 *   t        the face's foot, x and y
 *   w, wa    the tube's back wall: where, and which way the curve runs there
 *   a, aa    its roof, the same
 *   p, pa    the lip's tip, and which way it is going
 *   k        the crest
 *   b        how far back the back runs
 * Angles are degrees from +x, up positive; the curve runs from the flat to
 * the back.
 */
export const PITCH = [
  /* ph    h     t             w               wa    a              aa    p               pa   k             b */
  [-8, 0.50, [2.6, -0.02], [1.15, 0.2], 158, [0.10, 0.495], 176, [0.05, 0.499], 178, [0.0, 0.50], 3.4],
  [-5, 0.68, [2.15, -0.04], [0.92, 0.27], 150, [0.09, 0.672], 172, [0.045, 0.678], 176, [0.0, 0.68], 3.2],
  [-3, 0.84, [1.75, -0.07], [0.66, 0.34], 139, [0.07, 0.825], 160, [0.035, 0.836], 170, [0.0, 0.84], 3.0],
  [-1.6, 0.95, [1.42, -0.1], [0.42, 0.4], 124, [0.05, 0.925], 138, [0.03, 0.945], 150, [0.0, 0.95], 2.8],
  [-0.8, 1.00, [1.24, -0.12], [0.26, 0.44], 111, [0.045, 0.95], 110, [0.04, 0.985], 110, [0.0, 1.0], 2.65],
  [-0.3, 1.02, [1.15, -0.13], [0.14, 0.46], 100, [0.07, 0.94], 78, [0.1, 1.0], 45, [-0.02, 1.02], 2.55],
  [0, 1.03, [1.12, -0.13], [0.06, 0.46], 94, [0.09, 0.93], 52, [0.23, 1.0], 6, [-0.05, 1.03], 2.5],
  [0.25, 1.03, [1.11, -0.13], [0.0, 0.46], 91, [0.15, 0.92], 22, [0.44, 0.955], -22, [-0.08, 1.03], 2.45],
  [0.5, 1.02, [1.12, -0.12], [-0.05, 0.46], 90, [0.22, 0.91], 8, [0.66, 0.78], -46, [-0.1, 1.02], 2.4],
  [0.75, 1.00, [1.14, -0.1], [-0.08, 0.45], 90, [0.28, 0.89], 0, [0.87, 0.48], -62, [-0.12, 1.0], 2.4],
  [1.0, 0.97, [1.16, -0.08], [-0.1, 0.44], 90, [0.31, 0.86], -2, [1.06, 0.02], -72, [-0.14, 0.97], 2.4],
  [1.6, 0.90, [1.22, -0.05], [-0.05, 0.38], 90, [0.36, 0.76], -4, [1.16, -0.04], -78, [-0.14, 0.9], 2.45],
  [2.2, 0.80, [1.26, -0.04], [0.12, 0.27], 90, [0.46, 0.55], -6, [1.24, -0.05], -80, [-0.12, 0.8], 2.5],
  [2.7, 0.70, [1.30, -0.05], [0.36, 0.1], 90, [0.62, 0.24], -8, [1.29, -0.06], -80, [-0.08, 0.7], 2.6],
  [3.2, 0.62, [1.33, -0.06], [0.7, -0.06], 90, [0.9, 0.0], -8, [1.32, -0.07], -80, [-0.02, 0.62], 2.7],
  [5, 0.47, [1.4, -0.06], [0.9, -0.1], 90, [1.05, -0.06], -8, [1.4, -0.08], -80, [0.1, 0.47], 2.9],
  [9, 0.31, [1.5, -0.05], [1.0, -0.1], 90, [1.15, -0.07], -8, [1.5, -0.07], -80, [0.2, 0.31], 3.1],
  [14, 0.2, [1.6, -0.04], [1.1, -0.1], 90, [1.25, -0.06], -8, [1.6, -0.06], -80, [0.3, 0.2], 3.3],
];
/* A crest that falls down its own face: no tube, a toppling edge that grows
 * down to the foot. The tip is where the white water has got to. */
export const CRUMBLE = [
  [-8, 0.50, [2.7, -0.02], [1.2, 0.2], 158, [0.10, 0.495], 176, [0.05, 0.499], 178, [0.0, 0.50], 3.4],
  [-5, 0.68, [2.3, -0.03], [1.0, 0.27], 151, [0.09, 0.672], 173, [0.045, 0.678], 176, [0.0, 0.68], 3.2],
  [-3, 0.83, [1.98, -0.05], [0.8, 0.33], 144, [0.08, 0.81], 164, [0.035, 0.826], 170, [0.0, 0.83], 3.0],
  [-1.6, 0.93, [1.74, -0.07], [0.62, 0.38], 135, [0.07, 0.9], 148, [0.03, 0.925], 155, [0.0, 0.93], 2.8],
  [-0.8, 0.97, [1.6, -0.08], [0.5, 0.42], 129, [0.07, 0.91], 128, [0.05, 0.95], 118, [0.0, 0.97], 2.7],
  [-0.3, 0.98, [1.53, -0.08], [0.44, 0.43], 126, [0.1, 0.87], 116, [0.1, 0.93], 60, [-0.01, 0.98], 2.6],
  [0, 0.98, [1.5, -0.08], [0.42, 0.42], 124, [0.16, 0.8], 114, [0.2, 0.86], 10, [-0.02, 0.98], 2.6],
  [0.25, 0.96, [1.48, -0.08], [0.44, 0.38], 124, [0.24, 0.7], 114, [0.32, 0.74], -30, [-0.03, 0.96], 2.55],
  [0.5, 0.94, [1.46, -0.08], [0.5, 0.32], 126, [0.36, 0.55], 116, [0.46, 0.58], -40, [-0.03, 0.94], 2.55],
  [0.75, 0.91, [1.45, -0.08], [0.62, 0.22], 130, [0.5, 0.38], 120, [0.62, 0.41], -44, [-0.03, 0.91], 2.55],
  [1.0, 0.88, [1.44, -0.07], [0.78, 0.13], 140, [0.68, 0.22], 125, [0.8, 0.25], -44, [-0.03, 0.88], 2.55],
  [1.6, 0.80, [1.4, -0.06], [1.05, 0.02], 150, [1.0, 0.03], 100, [1.14, 0.02], -50, [-0.02, 0.8], 2.6],
  [2.2, 0.72, [1.38, -0.06], [1.0, -0.06], 90, [1.05, -0.03], -8, [1.28, -0.06], -70, [-0.01, 0.72], 2.65],
  [2.7, 0.66, [1.36, -0.06], [0.95, -0.08], 90, [1.05, -0.05], -8, [1.31, -0.07], -80, [0.0, 0.66], 2.7],
  [3.2, 0.60, [1.36, -0.06], [0.9, -0.09], 90, [1.05, -0.06], -8, [1.34, -0.07], -80, [0.02, 0.6], 2.75],
  [5, 0.46, [1.42, -0.06], [0.95, -0.1], 90, [1.08, -0.07], -8, [1.42, -0.08], -80, [0.1, 0.46], 2.9],
  [9, 0.30, [1.5, -0.05], [1.0, -0.1], 90, [1.15, -0.07], -8, [1.5, -0.07], -80, [0.2, 0.3], 3.1],
  [14, 0.19, [1.6, -0.04], [1.1, -0.1], 90, [1.25, -0.06], -8, [1.6, -0.06], -80, [0.3, 0.19], 3.3],
];

const flat = (k) => [k[0], k[1], ...k[2], ...k[3], k[4], ...k[5], k[6], ...k[7], k[8], ...k[9], k[10]];

/* The handles at a phase: monotone cubics between the keys, so nothing
 * overshoots and nothing starts with a jerk. */
function handles(keys, ph) {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && keys[i + 1][0] <= ph) {
    i += 1;
  }
  const a = keys[i];
  const b = keys[i + 1];
  const u = Math.max(0, Math.min(1, (ph - a[0]) / (b[0] - a[0])));
  const out = [];
  for (let j = 1; j < a.length; j += 1) {
    const d = (b[j] - a[j]) / (b[0] - a[0]);
    const slope = (lo, mid, hi) => {
      if (!lo || !hi) {
        return d;
      }
      const s0 = (mid[j] - lo[j]) / (mid[0] - lo[0]);
      const s1 = (hi[j] - mid[j]) / (hi[0] - mid[0]);
      return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
    };
    const m0 = slope(keys[i - 1], a, b);
    const m1 = slope(a, b, keys[i + 2]);
    const w = b[0] - a[0];
    const u2 = u * u;
    const u3 = u2 * u;
    out.push((2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * w * m0 + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * w * m1);
  }
  return out;
}

/* A cubic from p along `pa` to q along `qa`, `n` steps of equal length, onto
 * the end of `out` (its first point is there already). */
function curve(out, p, pa, q, qa, n, k0 = 0.36, k1 = 0.36, bias = 1) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const c = [p[0] + Math.cos(pa * deg) * L * k0, p[1] + Math.sin(pa * deg) * L * k0];
  const d = [q[0] - Math.cos(qa * deg) * L * k1, q[1] - Math.sin(qa * deg) * L * k1];
  const at = (t) => {
    const s = 1 - t;
    const a = s * s * s;
    const b = 3 * s * s * t;
    const e = 3 * s * t * t;
    const f = t * t * t;
    return [a * p[0] + b * c[0] + e * d[0] + f * q[0], a * p[1] + b * c[1] + e * d[1] + f * q[1]];
  };
  const M = 64;
  const len = [0];
  let was = p;
  for (let i = 1; i <= M; i += 1) {
    const g = at(i / M);
    len.push(len[i - 1] + Math.hypot(g[0] - was[0], g[1] - was[1]));
    was = g;
  }
  let j = 0;
  for (let i = 1; i <= n; i += 1) {
    const want = len[M] * (i / n) ** bias;
    while (j < M - 1 && len[j + 1] < want) {
      j += 1;
    }
    const span = len[j + 1] - len[j];
    out.push(at((j + (span > 0 ? Math.min(1, (want - len[j]) / span) : 0)) / M));
  }
}

const smooth = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bump = (v, a, b, c, d) => smooth(v, a, b) * (1 - smooth(v, c, d));

/* How far in front the flat's columns begin, and behind end, in heights. */
export const FRONT = 2.9;
export const REAR = 3.6;

/*
 * A STEP in the face: the reef under some waves is a stair, and the wave has
 * the stair in it, a shelf that comes down the wall as the lip goes over.
 * `at` is where it is, in heights, as the phase goes; `out` how far it stands
 * out, `deep` how tall it is. A surfer coming down on to it is thrown off it,
 * by the same two numbers (../../game/surfmodel.js).
 */
export const stepOut = (step, ph) => step.out * smooth(ph, step.from, step.from + 1.6) * (1 - smooth(ph, step.to - 0.5, step.to));
export const stepAt = (step, n, ph) => step.at + step.gap * n - step.fall * (ph + 2);
function stepped(out, ph, step) {
  if (!step) {
    return;
  }
  const big = stepOut(step, ph);
  if (big < 1e-4) {
    return;
  }
  for (let n = 0; n < step.n; n += 1) {
    const at = stepAt(step, n, ph);
    if (at < 0.03) {
      continue;
    }
    for (let i = C_FACE - 4; i < C_ROOF; i += 1) {
      const d = (at - out[i][1]) / step.deep;
      /* flat on top, and its front goes back into the face below it */
      const s = d < 0 ? 1 - smooth(-d, 0, 0.22) : 1 - smooth(d, 0.1, 1);
      out[i][0] += big * s;
    }
  }
  /* The edges of it are a third of a column across, so every line up the face
   * turned at each in a hard corner, like folded paper. Water has no such
   * corner: each point is let down between its neighbours, by as much as there
   * is a stair, and what is drawn and what is ridden stay the one shape. */
  const soft = big / step.out;
  let was = out[C_FOOT];
  for (let i = C_FOOT + 1; i < C_ROOF; i += 1) {
    const now = [out[i][0], out[i][1]];
    for (const c of [0, 1]) {
      out[i][c] += soft * ((was[c] + out[i + 1][c]) / 4 - now[c] / 2);
    }
    was = now;
  }
}

/* One slice at phase `ph`: COLS points. */
function slice(keys, ph, step) {
  const [h, tx, ty, wx, wy, wa, ax, ay, aa, px, py, pa, kx, ky, b] = handles(keys, ph);
  void h;
  const out = [];
  for (let i = 0; i <= C_FOOT; i += 1) {
    out.push([FRONT, 0]);
  }
  curve(out, [FRONT, 0], 180, [tx, ty], 180, C_FACE - C_FOOT, 0.4, 0.4);
  curve(out, [tx, ty], 180, [wx, wy], wa, C_WALL - C_FACE, 0.5, 0.4);
  curve(out, [wx, wy], wa, [ax, ay], aa, C_ROOF - C_WALL, 0.36, 0.36);
  curve(out, [ax, ay], aa, [px, py], pa, C_TIP - C_ROOF, 0.36, 0.36);
  /* the top of the lip, from its tip to the crest: a thrown thing's arc over
   * the tube, and a heap's round front once it is one */
  const heap = smooth(ph, 1.3, 3);
  const back = pa + 180 - (8 + 22 * bump(ph, 0.2, 0.7, 1, 1.6)) * (1 - heap) - heap * 22;
  curve(out, [px, py], back, [kx, ky], 180, C_CREST - C_TIP, 0.36 + 0.2 * heap, 0.36 + 0.24 * heap);
  curve(out, [kx, ky], 180, [-b, 0], 178, C_BACK - C_CREST, 0.3, 0.42, 1.25);
  while (out.length < COLS) {
    out.push([-b - ((REAR - b) * (out.length - C_BACK)) / (COLS - 1 - C_BACK), 0]);
  }
  stepped(out, ph, step);
  return out;
}

/*
 * THE TABLE of one kind of slice, ROWS by COLS by STRIDE. `froude` is how
 * much of the water's speed a wave height takes, 2gH over the wave's speed
 * squared: it sets how the water slows as it climbs.
 */
function tableOf(keys, froude, pitching, step) {
  const K = keys.map(flat);
  const T = new Float32Array(ROWS * COLS * STRIDE);
  for (let r = 0; r < ROWS; r += 1) {
    const ph = phaseOf(r);
    const P = slice(K, ph, step);
    let label = 0;
    for (let i = 0; i < COLS; i += 1) {
      const o = (r * COLS + i) * STRIDE;
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(COLS - 1, i + 1)];
      let dx = b[0] - a[0];
      let dy = b[1] - a[1];
      let l = Math.hypot(dx, dy);
      if (i <= C_FOOT || i > C_BACK || l < 1e-7) {
        dx = -1;
        dy = 0;
        l = 1;
      }
      if (i === C_TIP) {
        /* the tip is an edge: the way the underside was going */
        dx = P[i][0] - a[0];
        dy = P[i][1] - a[1];
        l = Math.hypot(dx, dy) || 1;
      }
      if (i > 0) {
        const q = flowOf(P[i][1], froude);
        label += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / q;
      }
      T[o] = P[i][0];
      T[o + 1] = P[i][1];
      T[o + 4] = dx / l;
      T[o + 5] = dy / l;
      T[o + 6] = -label;
      const at = (c, w) => Math.exp(-(((i - c) / w) ** 2));
      /* FOAM: on the lip as it goes, on what it lands on, then all of it */
      const lip = smooth(ph, pitching ? -0.1 : -0.7, pitching ? 0.5 : 0);
      const shut = smooth(ph, 1.7, 2.7);
      const old = smooth(ph, 3, 14);
      let foam = lip * at(C_TIP + 0.5, 2.6);
      if (i >= C_TIP && i <= C_CREST + 1) {
        const down = (i - C_TIP) / (C_CREST - C_TIP);
        foam = Math.max(foam, smooth(ph, 0.35 + 0.5 * down, 1.25 + 0.6 * down) * (0.78 + 0.22 * shut));
        if (!pitching) {
          foam = Math.max(foam, smooth(ph, -0.5 + 0.4 * down, 0.3 + 0.4 * down));
        }
      }
      if (i > C_CREST) {
        const away = (i - C_CREST) / (C_BACK - C_CREST);
        foam = Math.max(foam, smooth(ph, 0.8 + 1.4 * away, 2.2 + 1.6 * away) * (0.86 - 0.36 * Math.min(1, away)) * (1 - 0.55 * old));
      }
      if (i <= C_FACE + 3) {
        /* what the lip threw up in front of it */
        const d = P[i][0] - 1.1;
        const wash = smooth(ph, 0.92, 1.5) * Math.exp(-((d / (0.32 + 0.12 * shut)) ** 2));
        foam = Math.max(foam, wash * (1 - 0.4 * old));
      }
      if (i > C_FACE && i < C_TIP) {
        foam = Math.max(foam, shut, pitching ? 0.35 * smooth(ph, 1.1, 2) : smooth(ph, 0.8, 1.8) * smooth(i, C_WALL - 6, C_ROOF));
      }
      T[o + 2] = Math.min(1, foam);
      /* LIGHT THROUGH: the lip is a sheet, the top of a wall is thin */
      let thin = bump(ph, -0.9, 0.2, 1.7, 2.6) * smooth(i, C_WALL + 4, C_ROOF + 1) * (1 - smooth(i, C_CREST - 4, C_CREST + 3));
      thin = Math.max(thin, 0.85 * bump(ph, -4.5, -0.6, 1.4, 2.4) * smooth(P[i][1], 0.5, 1) * (1 - smooth(i, C_CREST, C_CREST + 5)));
      T[o + 3] = thin;
      /* SHADE: down the tube */
      T[o + 7] = bump(ph, 0.3, 1.5, 6, 9) * bump(i, C_FACE + 1, C_WALL - 3, C_ROOF + 4, C_TIP);
    }
  }
  /* labels from the flat's own edge, so a wave's first column is still sea */
  return T;
}

/* How fast the water runs over the wave at height y, of the wave's speed. */
export function flowOf(y, froude) {
  const q = 1 - froude * (y > 0 ? y : 0);
  return q > 0.12 ? Math.sqrt(q) : 0.3464;
}

const GRAVITY = 9.81;

/*
 * THE DAY'S SEA. `size`:
 *   clean   head high four times over: long walls, a barrel, room to learn
 *   heavy   what the point is known for
 *   giant   the ones with a name
 * h is a wave's height, crest to flat; speed the swell's; peel how fast it
 * breaks along the reef.
 */
export const SIZES = {
  clean: { id: 'clean', name: 'Clean', h: 8, speed: 12, peel: 9.4 },
  heavy: { id: 'heavy', name: 'Heavy', h: 13, speed: 14, peel: 11 },
  giant: { id: 'giant', name: 'Giant', h: 19, speed: 16, peel: 12.4 },
};
export const PERIOD = 15;

/* The reef, metres, where a spot has none of its own (./spots.js). A swell
 * stands up at X_IN, has peeled to Z_OUT when it is spent, and dies on the
 * beach. */
export const X_IN = -330;
export const X_BEACH = 330;
export const Z_IN = -190;
export const Z_OUT = 190;
export const Z_LINE = 420;
const Z_STEP = 4;
export const LINE_N = (2 * Z_LINE) / Z_STEP + 1;

/*
 * THE SET: six waves, over and over. Each is a list of sections down the
 * line, [where it starts, how fast it peels, how high, how much it pitches]:
 * the first two of 1 is as the day is. A slow section is a wall to turn on,
 * a quick one has to be raced, and where it pitches there is a barrel.
 */
export const SET = [
  { name: 'The opener', line: [[-190, 0.92, 0.9, 0.25], [-120, 0.95, 0.92, 0.1], [-40, 1.02, 0.95, 0.75], [30, 1.0, 0.92, 0.95], [95, 0.9, 0.85, 0.2], [190, 1.1, 0.6, 0.1]] },
  { name: 'The wall', line: [[-190, 0.9, 1, 0.3], [-110, 0.88, 1, 0.05], [0, 0.9, 1, 0.1], [70, 1.1, 0.98, 0.9], [130, 1.0, 0.9, 0.7], [190, 1.1, 0.6, 0.1]] },
  { name: 'The barrel', line: [[-190, 0.95, 0.98, 0.5], [-130, 1.02, 1, 0.95], [-50, 1.06, 1, 1], [20, 0.92, 0.95, 0.3], [80, 1.06, 0.95, 1], [140, 0.95, 0.85, 0.4], [190, 1.1, 0.6, 0.1]] },
  { name: 'The big one', line: [[-190, 0.95, 1.15, 0.6], [-120, 1.0, 1.18, 0.4], [-30, 1.04, 1.15, 0.9], [60, 0.95, 1.05, 0.5], [130, 1.0, 0.9, 0.8], [190, 1.1, 0.6, 0.1]] },
  { name: 'The racer', line: [[-190, 1.0, 0.95, 0.2], [-120, 1.14, 0.98, 0.6], [-20, 1.0, 1, 0.2], [50, 1.16, 1, 0.85], [130, 0.9, 0.85, 0.2], [190, 1.1, 0.6, 0.1]] },
  { name: 'The dragon', line: [[-190, 0.98, 1.1, 0.8], [-130, 1.0, 1.12, 0.2], [-60, 1.08, 1.12, 1], [40, 1.08, 1.08, 1], [120, 0.92, 0.9, 0.3], [190, 1.1, 0.6, 0.1]] },
];

/*
 * WHAT A SPOT MAY CHANGE of all this, and what each is when it does not:
 *   dir      1 breaks to the right of whoever rides it, -1 to the left
 *   sizes    the day's sea, three of them
 *   set      the six waves
 *   period   seconds between them
 *   zIn zOut where it starts to peel, and where it is spent
 *   last     where its last section starts to die
 *   towIn    how far down the line the rope is taken
 *   xIn      where a swell stands up; xDie, xEnd where it starts to go and is gone
 *   bow      how far the crest hangs back at a hundred metres, and from where
 *   pitch crumble   the handles of its two kinds of slice
 *   step     the stair in its face, or nothing
 * and of who rides it (../../game/surfmodel.js, ../../game/surfbot.js):
 *   lift     the fastest its lip throws anybody up, m/s, or 0 for as ever
 *   panel    what its judges came to see, a kind of move and how much more it
 *            is worth here than it is at Ryujin Point: the barrel at a slab,
 *            the drop on a mountain. By the name of a size, what is otherwise
 *            on a day of that size: a wave is marked for what can be done on it
 *   bots     what the surfers out there do otherwise than at Ryujin Point
 * A size may have two more of its own, for the board that is taken out on it:
 *   glide    how much of a hull's drag is left: a wave the height of a house
 *            is ridden on something long, narrow and weighted
 *   rope     how fast over the water the ski whips them in, m/s
 */
export const RYUJIN = {
  id: 'surf',
  name: 'Ryujin Point',
  dir: 1,
  sizes: SIZES,
  set: SET,
  period: PERIOD,
  zIn: Z_IN,
  zOut: Z_OUT,
  last: 112,
  xIn: X_IN,
  xDie: 190,
  xEnd: X_BEACH + 10,
  bow: [5.5, -20],
  pitch: PITCH,
  crumble: CRUMBLE,
  step: null,
  lift: 0,
  panel: null,
  bots: null,
};
/* How far down the line from the start of it the rope is taken. */
export const TOW_IN = 34;

/* The same wave in a mirror, for the world: every z there is turned over on
 * the way in and on the way out. */
function mirrored(B) {
  const turn = (out) => {
    out.z = -out.z;
    out.nz = -out.nz;
    out.zx = -out.zx;
    out.zy = -out.zy;
    return out;
  };
  return {
    ...B,
    raw: B,
    dir: -1,
    bow: (z) => B.bow(-z),
    lineAt: (k, z) => B.lineAt(k, -z),
    phaseAt: (k, z, t) => B.phaseAt(k, -z, t),
    peelZ: (k, t) => -B.peelZ(k, t),
    point: (out, k, u, z, t) => turn(B.point(out, k, u, -z, t)),
    nearest: (k, x, y, z, t, u0, from, to) => B.nearest(k, x, y, -z, t, u0, from, to),
    drift: (out, k, u, z, t) => B.drift(out, k, u, -z, t),
    depth: (x, y, z, t) => B.depth(x, y, -z, t),
    waveOver: (x, z, t) => B.waveOver(x, -z, t),
  };
}

export function makeBreak(sizeId = 'heavy', spot = RYUJIN) {
  const R = { ...RYUJIN, ...spot };
  const SET = R.set;
  const PERIOD = R.period;
  const X_IN = R.xIn;
  const Z_IN = R.zIn;
  const Z_OUT = R.zOut;
  /* The crest is a bow and not a ruler, how far it hangs back at z. */
  const [bowBy, bowAt] = R.bow;
  const bow = (z) => {
    const v = (z - bowAt) / 100;
    return bowBy * v * v / (1 + 0.12 * v * v);
  };
  const bowSlope = (z) => {
    const v = (z - bowAt) / 100;
    const q = 1 + 0.12 * v * v;
    return (bowBy * 2 * v) / (q * q) / 100;
  };
  /* How much of itself a swell is with its crest at x. */
  const grown = (x) => (0.42 + 0.58 * smooth(x, X_IN - 210, X_IN + 40)) * (1 - 0.94 * smooth(x, R.xDie, R.xEnd));
  const S = R.sizes[sizeId] || R.sizes.heavy;
  const speed = S.speed;
  const wavelength = speed * PERIOD;
  const froude = Math.min(0.86, (2 * GRAVITY * S.h * 0.62) / (speed * speed));
  /* the lip's fall, a phase of one */
  const fall = Math.sqrt((2 * 0.8 * S.h) / GRAVITY);
  const pitch = tableOf(R.pitch, froude, true, R.step);
  const crumble = tableOf(R.crumble, froude, false, R.step);

  /* THE LINES: for each wave of the set, at every Z_STEP down the crest:
   * when it breaks there, how high it is, how much it pitches, and seconds a
   * metre. Before the peak it goes off all at once, the other way. */
  const lines = new Float32Array(SET.length * LINE_N * 4);
  SET.forEach((w, j) => {
    const L = w.line;
    const part = (z, c) => {
      let i = 0;
      while (i < L.length - 2 && L[i + 1][0] <= z) {
        i += 1;
      }
      return L[i][c] + (L[i + 1][c] - L[i][c]) * smooth(z, L[i][0], L[i + 1][0]);
    };
    let t = 0;
    const sub = 8;
    const i0 = Math.round((Z_IN + Z_LINE) / Z_STEP);
    for (let i = 0; i < LINE_N; i += 1) {
      const o = (j * LINE_N + i) * 4;
      const z = -Z_LINE + i * Z_STEP;
      if (i <= i0) {
        const d = Z_IN - z;
        lines[o] = d / 26 + 0.45 * (1 - Math.exp(-d / 12));
        lines[o + 1] = S.h * part(Z_IN, 2) * (1 - 0.62 * smooth(d, 20, 190));
        lines[o + 2] = part(Z_IN, 3) * (1 - smooth(d, 0, 60));
      } else {
        for (let q = 0; q < sub; q += 1) {
          const zz = z - Z_STEP + ((q + 0.5) * Z_STEP) / sub;
          /* and it breathes: a barrel runs and waits, never quite in step */
          const breath = 1 + 0.1 * part(zz, 3) * Math.sin(zz / 8.5 + j * 1.9);
          t += Z_STEP / sub / (S.peel * part(zz, 1) * breath);
        }
        lines[o] = t;
        lines[o + 1] = S.h * part(z, 2) * (1 - 0.55 * smooth(z, Z_OUT - 10, Z_OUT + 140));
        lines[o + 2] = part(z, 3);
      }
    }
    for (let i = 0; i < LINE_N; i += 1) {
      const a = (j * LINE_N + Math.max(0, i - 1)) * 4;
      const b = (j * LINE_N + Math.min(LINE_N - 1, i + 1)) * 4;
      lines[(j * LINE_N + i) * 4 + 3] = (lines[b] - lines[a]) / (Z_STEP * (Math.min(LINE_N - 1, i + 1) - Math.max(0, i - 1)));
    }
  });
  /* when a wave's crest is at X_IN it starts to peel at Z_IN */
  const span = lines[(Math.round((Z_OUT + Z_LINE) / Z_STEP)) * 4];

  const li = [0, 0, 0, 0];
  function lineAt(k, z) {
    const j = ((k % SET.length) + SET.length) % SET.length;
    const f = Math.max(0, Math.min(LINE_N - 1.001, (z + Z_LINE) / Z_STEP));
    const i = Math.floor(f);
    const u = f - i;
    const o = (j * LINE_N + i) * 4;
    for (let c = 0; c < 4; c += 1) {
      li[c] = lines[o + c] + (lines[o + 4 + c] - lines[o + c]) * u;
    }
    return li;
  }

  /* Wave k's own time, seconds since its crest was at X_IN; its crest's x. */
  const timeOf = (k, t) => t - k * PERIOD;
  const crestX = (k, t) => X_IN + speed * timeOf(k, t);
  function phaseAt(k, z, t) {
    return (timeOf(k, t) - lineAt(k, z)[0]) / fall;
  }
  /* Where wave k's peel is: the z the lip is just going over at. */
  function peelZ(k, t) {
    const j = ((k % SET.length) + SET.length) % SET.length;
    const tk = timeOf(k, t);
    const i0 = Math.round((Z_IN + Z_LINE) / Z_STEP);
    if (tk <= 0) {
      return Z_IN;
    }
    let lo = i0;
    let hi = LINE_N - 1;
    if (lines[(j * LINE_N + hi) * 4] <= tk) {
      return Z_LINE;
    }
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (lines[(j * LINE_N + m) * 4] <= tk) {
        lo = m;
      } else {
        hi = m;
      }
    }
    const a = lines[(j * LINE_N + lo) * 4];
    const b = lines[(j * LINE_N + hi) * 4];
    return -Z_LINE + (lo + (tk - a) / (b - a)) * Z_STEP;
  }

  /* How much of the flat's length a column has, 1 at the patch's edge. */
  const reach = new Float32Array(COLS);
  for (let i = 0; i < COLS; i += 1) {
    if (i < C_FOOT) {
      const v = 1 - i / C_FOOT;
      reach[i] = v ** 1.7;
    } else if (i > C_BACK) {
      reach[i] = -(((i - C_BACK) / (COLS - 1 - C_BACK)) ** 1.5);
    }
  }

  /*
   * THE SURFACE: column u (a number, not a whole one) of wave k at z and t,
   * into `out`: x, y, z; tx, ty the curve's way; nx, ny, nz the way out of
   * the water; foam, thin; label; ph; h. The shader does this sum.
   */
  const half = wavelength / 2;
  const AT = new Float64Array(7);
  function point(out, k, u, z, t) {
    const L = lineAt(k, z);
    const xc = crestX(k, t) - bow(z);
    const ph = (timeOf(k, t) - L[0]) / fall;
    const big = grown(xc);
    const H = L[1] * big;
    const pit = L[2];
    const slow = L[3];
    const i = Math.min(COLS - 2, Math.max(0, Math.floor(u)));
    const f = Math.min(1, Math.max(0, u - i));
    const r = rowOf(ph);
    const r0 = Math.min(ROWS - 2, Math.floor(r));
    const g = r - r0;
    const o = (r0 * COLS + i) * STRIDE;
    const n = COLS * STRIDE;
    const w00 = (1 - f) * (1 - g);
    const w10 = f * (1 - g);
    const w01 = (1 - f) * g;
    const w11 = f * g;
    const A = pitch;
    const B = crumble;
    const q = 1 - pit;
    /* what the slice is there, and for its place how that changes with phase,
     * which is the slope along the crest. Laid out long and not as a function
     * a number: this is asked ten thousand times a second of riding */
    for (let c = 0; c < 7; c += 1) {
      const j = o + c;
      AT[c] = pit * (A[j] * w00 + A[j + STRIDE] * w10 + A[j + n] * w01 + A[j + n + STRIDE] * w11)
        + q * (B[j] * w00 + B[j + STRIDE] * w10 + B[j + n] * w01 + B[j + n + STRIDE] * w11);
    }
    const d0 = pit * ((A[o + n] - A[o]) * (1 - f) + (A[o + n + STRIDE] - A[o + STRIDE]) * f)
      + q * ((B[o + n] - B[o]) * (1 - f) + (B[o + n + STRIDE] - B[o + STRIDE]) * f);
    const d1 = pit * ((A[o + n + 1] - A[o + 1]) * (1 - f) + (A[o + n + STRIDE + 1] - A[o + STRIDE + 1]) * f)
      + q * ((B[o + n + 1] - B[o + 1]) * (1 - f) + (B[o + n + STRIDE + 1] - B[o + STRIDE + 1]) * f);
    const e = reach[i] + (reach[i + 1] - reach[i]) * f;
    const ea = e < 0 ? -e : e;
    const X = AT[0] * H;
    out.x = xc + X * (1 - ea) + e * half;
    out.y = AT[1] * H;
    out.z = z;
    let tx = AT[4];
    let ty = AT[5];
    const tl = Math.sqrt(tx * tx + ty * ty) || 1;
    tx /= tl;
    ty /= tl;
    const perRow = (ph < PH1 ? D01 : (ph < PH2 ? D12 : D23)) * (-slow / fall);
    const ds = ph <= PH0 || ph >= PH3 ? 0 : perRow;
    const zx = (d0 * ds * H) * (1 - ea) - bowSlope(z);
    const zy = d1 * ds * H;
    /* out of the water: the curve's way across the way along the crest */
    let nx = ty;
    let ny = -tx;
    let nz = tx * zy - ty * zx;
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    out.tx = tx;
    out.ty = ty;
    out.zx = zx;
    out.zy = zy;
    out.nx = nx;
    out.ny = ny;
    out.nz = nz;
    out.foam = AT[2];
    out.thin = AT[3];
    out.label = AT[6] * H;
    out.ph = ph;
    out.h = H;
    out.pit = pit;
    out.big = big;
    /* how far along the water it is, for whoever has paint to lay on it */
    out.run = out.x + (AT[6] + FRONT - AT[0]) * H * (1 - ea);
    out.q = speed * flowOf(H > 0 ? out.y / S.h : 0, froude);
    return out;
  }

  /*
   * ONE SLICE, AND ONLY WHERE IT IS. Everything point() says of a column is a
   * hundred sums, and most of who asks wants two of them, x and y, all down one
   * slice: whether a lens is in the water is ninety seven columns, and asked
   * whole it was a third of the first ride's working out. slice2() is what the
   * columns of a slice have in common, sliceAt() one whole column of it into the
   * last two of C. They are point()'s own sums in point()'s own order, so the answers
   * are the same to the last bit (scripts/surf-check.js holds the two together).
   */
  /* its crest's place, height, how much it pitches and does not, how far
   * between two rows and what is left, and then the column's own x and y. In an
   * array of plain numbers, because a number kept outside a function that
   * changes is a new object every time it does. */
  const C = new Float64Array(8);
  let row = 0;
  const DOWN = COLS * STRIDE;
  function slice2(k, z, t) {
    const L = lineAt(k, z);
    const xc = crestX(k, t) - bow(z);
    const ph = (timeOf(k, t) - L[0]) / fall;
    const r = rowOf(ph);
    const r0 = Math.min(ROWS - 2, Math.floor(r));
    C[0] = xc;
    C[1] = L[1] * grown(xc);
    C[2] = L[2];
    C[3] = 1 - L[2];
    C[4] = r - r0;
    C[5] = 1 - (r - r0);
    row = r0 * DOWN;
    return ph;
  }
  function sliceAt(i) {
    const o = row + i * STRIDE;
    const e = edges[i];
    const ea = e < 0 ? -e : e;
    const g = C[4];
    const g1 = C[5];
    const X = (C[2] * (pitch[o] * g1 + pitch[o + DOWN] * g) + C[3] * (crumble[o] * g1 + crumble[o + DOWN] * g)) * C[1];
    C[6] = C[0] + X * (1 - ea) + e * half;
    C[7] = (C[2] * (pitch[o + 1] * g1 + pitch[o + DOWN + 1] * g) + C[3] * (crumble[o + 1] * g1 + crumble[o + DOWN + 1] * g)) * C[1];
  }
  /* what point() makes of `reach` at a whole column: the last is a step from
   * the one before it, which is not to the bit the number that is kept */
  const edges = Float64Array.from(reach);
  edges[COLS - 1] = reach[COLS - 2] + (reach[COLS - 1] - reach[COLS - 2]) * 1;

  /*
   * The nearest place on wave k's slice, in columns, looked for from column u0
   * outward: a surfer is where they were a moment ago, so it is a step or
   * two, and it never jumps from the face to the back of the lip over it.
   *
   * Straight between two columns, as the slice is, and then the next two. It
   * took half a column at a time and followed the slope of it, which is no
   * slope at all where the columns change from wide to narrow: half way up the
   * wall it went back and forth over the join and never got past it, and a
   * board going down the face at eight metres a second stood there for as long
   * as ten.
   */
  /* How far along from column i to the next a place is, and how far off it,
   * squared; how far apart the two are, the longer way. */
  const OFF = new Float64Array(2);
  function off(i, x, y) {
    sliceAt(i);
    const ax = C[6];
    const ay = C[7];
    sliceAt(i + 1);
    const dx = C[6] - ax;
    const dy = C[7] - ay;
    OFF[1] = Math.max(Math.abs(dx), Math.abs(dy));
    const l2 = dx * dx + dy * dy;
    const a = l2 < 1e-12 ? 0 : ((x - ax) * dx + (y - ay) * dy) / l2;
    OFF[0] = a;
    const f = a < 0 ? 0 : (a > 1 ? 1 : a);
    const ex = ax + dx * f - x;
    const ey = ay + dy * f - y;
    return ex * ex + ey * ey;
  }
  function nearest(k, x, y, z, t, u0, from = 0, to = COLS - 1) {
    let i = Math.floor(Math.max(from, Math.min(to - 1, u0)));
    let way = 0;
    /* the corner gone past, and how far from here somewhere better may be */
    let corner = -1;
    let most = 0;
    slice2(k, z, t);
    for (let n = 0; n < 24; n += 1) {
      const d = off(i, x, y);
      const along = OFF[0];
      if (along >= 0 && along <= 1) {
        return corner >= 0 && d > most ? corner : i + along;
      }
      const go = along < 0 ? -1 : 1;
      if (go < 0 ? i <= from : i + 1 >= to) {
        return corner >= 0 && d > most ? corner : (go < 0 ? i : i + 1);
      }
      if (way !== 0 && way !== go) {
        /* Past this end of it and past the other end of the last: a corner.
         * Or a fold: the lip, before it goes, is doubled back on itself by a
         * hand's width, and a board coming down off the top of it stood there
         * till it went over with it. What is beyond is where it was going. */
        const j = i + way;
        const gap = OFF[1];
        if (j < from || j >= to) {
          return go < 0 ? i : i + 1;
        }
        if (off(j, x, y) >= d && gap > 0.3) {
          return corner >= 0 && d > most ? corner : (go < 0 ? i : i + 1);
        }
        /* A fold is a hand's width and no more: where what is beyond it is
         * further than that, it was a corner of a wall with its columns close
         * together, and the way on was three metres down it. A board crossing
         * one was put there, in the middle of a ride. */
        if (corner < 0) {
          corner = go < 0 ? i : i + 1;
          most = (Math.sqrt(d) + 0.6) ** 2;
        }
        i = j;
      } else {
        way = go;
        i += go;
      }
    }
    return corner >= 0 ? corner : i;
  }

  /*
   * WHAT THE WATER DOES TO A MARK ON IT, for the line a board leaves
   * (./spray.js): into `out`, metres to a column at u, how many columns a
   * second the water carries it, and the phase and the height there.
   */
  function drift(out, k, u, z, t) {
    out.ph = slice2(k, z, t);
    const i = Math.min(COLS - 2, Math.max(0, Math.floor(u)));
    sliceAt(i);
    const ax = C[6];
    const ay = C[7];
    sliceAt(i + 1);
    const dx = C[6] - ax;
    const dy = C[7] - ay;
    const m = Math.sqrt(dx * dx + dy * dy);
    const y = ay + dy * (u - i);
    out.m = m > 0.05 ? m : 0.05;
    out.h = C[1];
    out.x = ax + dx * (u - i);
    out.y = y;
    out.v = (speed * flowOf(C[1] > 0 ? y / S.h : 0, froude)) / out.m;
    return out;
  }

  /* Which wave's water a place is in: the patch it is over. */
  function waveOver(x, z, t) {
    return Math.round((t - (x + bow(z) - X_IN) / speed) / PERIOD);
  }

  /*
   * Whether a place is under water: how many times the slice over it crosses
   * a line straight up. `top` is the height of the highest water there and
   * `under` of the highest that is under the place, and `u` and `v` are the
   * columns they are at.
   */
  const deep = {
    wet: false, top: 0, under: 0, k: 0, u: 0, v: 0,
  };
  function depth(x, y, z, t) {
    const k = waveOver(x, z, t);
    let n = 0;
    let top = -1e9;
    let under = -1e9;
    slice2(k, z, t);
    /* sliceAt() along the whole of it, laid out long, and a column's height
     * only where the slice goes over the place */
    const xc = C[0];
    const H = C[1];
    const p = C[2];
    const q = C[3];
    const g = C[4];
    const g1 = C[5];
    const A = pitch;
    const K = crumble;
    const high = (o) => (p * (A[o] * g1 + A[o + DOWN] * g) + q * (K[o] * g1 + K[o + DOWN] * g)) * H;
    let a = 0;
    for (let i = 0, o = row; i < COLS; i += 1, o += STRIDE) {
      const e = edges[i];
      const X = (p * (A[o] * g1 + A[o + DOWN] * g) + q * (K[o] * g1 + K[o + DOWN] * g)) * H;
      const b = xc + X * (1 - (e < 0 ? -e : e)) + e * half;
      if (i > 0 && ((a <= x && b > x) || (b <= x && a > x))) {
        const ay = high(o + 1 - STRIDE);
        const h = ay + ((high(o + 1) - ay) * (x - a)) / (b - a);
        if (h > y) {
          n += 1;
        } else if (h > under) {
          under = h;
          deep.v = i - 1 + (x - a) / (b - a);
        }
        if (h > top) {
          top = h;
          deep.u = i - 1 + (x - a) / (b - a);
        }
      }
      a = b;
    }
    deep.wet = n % 2 === 1 || (n === 0 && top < -1e8 && y < 0);
    deep.top = top < -1e8 ? 0 : top;
    deep.under = under < -1e8 ? 0 : under;
    deep.k = k;
    return deep;
  }

  const B = {
    spot: R, dir: 1, sizes: R.sizes, size: S, speed, wavelength, froude, fall, span, period: PERIOD, set: SET,
    zIn: Z_IN, zOut: Z_OUT, towZ: Z_IN + (R.towIn || TOW_IN), last: R.last, xIn: X_IN,
    tables: { pitch, crumble }, lines, reach,
    timeOf, crestX, bow, phaseAt, peelZ, lineAt, point, nearest, drift, depth, waveOver,
  };
  B.raw = B;
  return R.dir < 0 ? mirrored(B) : B;
}

/*
 * Whether a lens can see somebody on a wave: their head, or their hips, with no
 * water in the way. A lip used to be looked through, and a quad outside a barrel
 * with the lip across the whole of its picture made four hundred points of
 * paint (2026-12-25). The last stride of it does not count: they are up against
 * a wall, and a hand in it hides nobody.
 */
export function sees(brk, cam, p, t) {
  for (const up of [1.5, 0.8]) {
    const x = p.x - cam.x;
    const y = p.y + up - cam.y;
    const z = p.z - cam.z;
    const d = Math.hypot(x, y, z);
    const n = Math.min(14, Math.max(3, Math.ceil(d)));
    let clear = true;
    for (let j = 1; j < n && clear; j += 1) {
      const k = ((d - 1.3) * j) / (d * n);
      clear = k <= 0 || !brk.depth(cam.x + x * k, cam.y + y * k, cam.z + z * k, t).wet;
    }
    if (clear) {
      return true;
    }
  }
  return false;
}
