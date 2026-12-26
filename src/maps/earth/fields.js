/*
 * fields.js: the farmland of a live place, from its picture.
 *
 * The map draws a farm, if it draws it at all, as one shape kilometres wide,
 * and from the air it was one green to the horizon. The picture knows
 * better: every field is a colour of its own. A tile of it is read by
 * squares some fifteen metres wide, each is called one of a few crops, and
 * what lies together as one crop is a field with a line drawn round it.
 *
 * Copyright (C) 2026 The WebFPVSimulator Authors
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

/* Squares across a tile of the map. */
export const ACRE = 144;
/* No field is smaller than this many of them. */
const LEAST = 30;

/* The crops, by number. 0 is no field: a wood, a town, water. */
export const CROPS = ['', 'ewSoil', 'ewWheat', 'ewCropPale', 'ewCrop', 'ewCropDeep', 'ewStubble'];

/*
 * The picture with each field one colour: a square takes the mean of those
 * near it that are about its own colour, a few times over, so the marks of a
 * plough go and the line between two fields stays.
 */
function calm(lab, out) {
  const N = ACRE;
  let from = Float32Array.from(lab);
  let to = from.slice();
  for (let t = 0; t < 4; t += 1) {
    const R = t ? 1 : 2;
    for (let y = 0; y < N; y += 1) {
      const [v0, v1] = [Math.max(0, y - R), Math.min(N - 1, y + R)];
      for (let x = 0; x < N; x += 1) {
        const k = y * N + x;
        if (out[k]) {
          continue;
        }
        const L = from[k * 3];
        const A = from[k * 3 + 1];
        const B = from[k * 3 + 2];
        let n = 0;
        let l = 0;
        let a = 0;
        let b = 0;
        const u1 = Math.min(N - 1, x + R);
        for (let v = v0; v <= v1; v += 1) {
          for (let u = Math.max(0, x - R); u <= u1; u += 1) {
            const m = v * N + u;
            if (out[m]) {
              continue;
            }
            const p = from[m * 3] - L;
            const q = from[m * 3 + 1] - A;
            const r = from[m * 3 + 2] - B;
            const near = 1 + (p * p + 2 * q * q + r * r) * 0.02;
            const w = 1 / (near * near);
            n += w;
            l += w * p;
            a += w * q;
            b += w * r;
          }
        }
        to[k * 3] = L + l / n;
        to[k * 3 + 1] = A + a / n;
        to[k * 3 + 2] = B + b / n;
      }
    }
    [from, to] = [to, from];
  }
  return from;
}

/* Each place too small to be a field given to what lies most round it. */
function gather(crops, out) {
  const N = ACRE;
  for (const least of [6, LEAST]) {
    const seen = new Uint8Array(N * N);
    for (let s = 0; s < N * N; s += 1) {
      if (seen[s] || out[s]) {
        continue;
      }
      const list = [s];
      seen[s] = 1;
      const round = new Uint16Array(CROPS.length);
      for (let h = 0; h < list.length; h += 1) {
        const k = list[h];
        const x = k % N;
        for (const [on, m] of [[x > 0, k - 1], [x < N - 1, k + 1], [k >= N, k - N], [k < N * (N - 1), k + N]]) {
          if (!on || out[m]) {
            continue;
          }
          if (crops[m] !== crops[s]) {
            round[crops[m]] += 1;
          } else if (!seen[m]) {
            seen[m] = 1;
            list.push(m);
          }
        }
      }
      const most = Math.max(...round);
      if (list.length < least && most) {
        const to = round.indexOf(most);
        for (const k of list) {
          crops[k] = to;
        }
      }
    }
  }
  return crops;
}

/*
 * Which crop each square is: `lab` three numbers a square, `out` 1 where
 * there is no farmland. The greens are told apart against each other, since
 * in June every field in Iowa is green, and the pen needs to tell them. In a
 * desert what is not green is the desert, and where it rains all year what
 * looks like straw is rice.
 */
export function cropsOf(lab, out, climate = '') {
  const n = ACRE * ACRE;
  const see = calm(lab, out);
  const green = (k) => {
    const [l, a, b] = [see[k * 3], see[k * 3 + 1], see[k * 3 + 2]];
    return a < -2.5 || (a < (climate === 'rain' ? 6 : 1.5) && (b > 6 || (b < 2 && l < 45)));
  };
  let light = [];
  let dry = [];
  for (let k = 0; k < n; k += 1) {
    if (!out[k]) {
      (green(k) ? light : dry).push(see[k * 3]);
    }
  }
  light = Float32Array.from(light).sort();
  dry = Float32Array.from(dry).sort();
  const at = (p) => light[Math.floor((light.length - 1) * p)] ?? 50;
  const share = new Uint32Array(103);
  for (const l of light) {
    for (let k = Math.max(0, Math.round(l) - 1); k <= Math.min(102, Math.round(l) + 1); k += 1) {
      share[k] += 1;
    }
  }
  /* parted where there is least of it between two shares: a field is all to
   * one side of the line, and not speckled across it */
  const gap = (from, to) => {
    const many = (l) => share[Math.max(0, Math.round(l))];
    let [best, least] = [at((from + to) / 2), Infinity];
    for (let l = at(from); l <= at(to); l += 1) {
      const m = many(l);
      [best, least] = m < least ? [l, m] : [best, least];
    }
    return best;
  };
  /* two greens, or two straws, are two only where the eye can tell them */
  const half = at(0.5);
  const [mid, hi] = [Math.min(gap(0.2, 0.55), half - 2), Math.max(gap(0.6, 0.9), half + 4)];
  const usual = dry[dry.length >> 1] ?? 50;
  const [soil, straw] = [Math.max(30, Math.min(48, usual - 2)), Math.max(58, usual + 5)];
  const got = new Uint8Array(n);
  for (let k = 0; k < n; k += 1) {
    const l = see[k * 3];
    /* the darkest of it is wood, or a cloud's shadow */
    if (out[k] || l < 9 || (climate === 'desert' && l > 56)) {
      continue;
    }
    got[k] = !green(k) ? (climate === 'desert' ? 0 : l < soil ? 1 : l > straw ? 6 : 2) : l < mid ? 5 : l < hi ? 4 : 3;
  }
  return gather(got, out);
}

/* Marks every square whose middle is in the rings: numbers in squares. */
export function fill(out, rings) {
  let [y0, y1] = [ACRE, 0];
  for (const [, y] of rings[0]) {
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(ACRE, y1); y += 1) {
    const h = y + 0.5;
    const cut = [];
    for (const r of rings) {
      for (let k = 0, o = r.length - 1; k < r.length; o = k, k += 1) {
        const [a, b] = [r[k], r[o]];
        if ((a[1] > h) !== (b[1] > h)) {
          cut.push(((b[0] - a[0]) * (h - a[1])) / (b[1] - a[1]) + a[0]);
        }
      }
    }
    cut.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cut.length; k += 2) {
      const from = Math.max(0, Math.ceil(cut[k] - 0.5));
      const to = Math.min(ACRE, Math.ceil(cut[k + 1] - 0.5));
      if (to > from) {
        out.fill(1, y * ACRE + from, y * ACRE + to);
      }
    }
  }
}

/* The points of a ring that matter, to within `off`. */
function straight(ring, off) {
  const keep = new Uint8Array(ring.length);
  const far = (i, j) => {
    const [a, b] = [ring[i], ring[j % ring.length]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let [at, most] = [-1, off];
    for (let k = i + 1; k < j; k += 1) {
      const p = ring[k];
      const d = l ? Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l : Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (d > most) {
        [at, most] = [k, d];
      }
    }
    if (at > 0) {
      keep[at] = 1;
      far(i, at);
      far(at, j);
    }
  };
  /* from the corner furthest from the first, or a ring is a line */
  let half = 0;
  ring.forEach((p, k) => {
    half = Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) > Math.hypot(ring[half][0] - ring[0][0], ring[half][1] - ring[0][1]) ? k : half;
  });
  keep[0] = 1;
  keep[half] = 1;
  far(0, half);
  far(half, ring.length);
  return ring.filter((_, k) => keep[k]);
}

/*
 * The fields: [{ crop, rings, size }], largest first, since a small one lies
 * on the one round it. The rings are in squares, y down as in the picture:
 * its edge, and a hole for each place in it that is no field.
 */
export function fieldsOf(crops) {
  const N = ACRE;
  const of = new Int32Array(N * N).fill(-1);
  const all = [];
  for (let s = 0; s < N * N; s += 1) {
    if (of[s] >= 0) {
      continue;
    }
    const id = all.length;
    const crop = crops[s];
    const list = [s];
    of[s] = id;
    for (let h = 0; h < list.length; h += 1) {
      const k = list[h];
      const x = k % N;
      for (const [on, m] of [[x > 0, k - 1], [x < N - 1, k + 1], [k >= N, k - N], [k < N * (N - 1), k + N]]) {
        if (on && of[m] < 0 && crops[m] === crop) {
          of[m] = id;
          list.push(m);
        }
      }
    }
    all.push({ crop, list });
  }
  const out = [];
  all.forEach((f, id) => {
    if (!f.crop || f.list.length < LEAST) {
      return;
    }
    /* its edge, square side by square side, field on the left */
    const next = new Map();
    const side = (a, b) => {
      next.has(a) || next.set(a, []);
      next.get(a).push(b);
    };
    const W = N + 1;
    for (const k of f.list) {
      const [x, y] = [k % N, Math.floor(k / N)];
      const [p, q, r, s] = [y * W + x, y * W + x + 1, (y + 1) * W + x + 1, (y + 1) * W + x];
      if (!y || of[k - N] !== id) {
        side(p, q);
      }
      if (x === N - 1 || of[k + 1] !== id) {
        side(q, r);
      }
      if (y === N - 1 || of[k + N] !== id) {
        side(r, s);
      }
      if (!x || of[k - 1] !== id) {
        side(s, p);
      }
    }
    const rings = [];
    for (const start of next.keys()) {
      while (next.get(start)?.length) {
        const ring = [];
        let at = start;
        let came = 0;
        do {
          ring.push([at % W, Math.floor(at / W)]);
          const ways = next.get(at);
          /* where two corners of it meet, turn back into itself */
          let k = 0;
          for (let w = 1; w < ways.length; w += 1) {
            k = ways[w] - at === (came === 1 ? W : came === W ? -1 : came === -1 ? -W : 1) ? w : k;
          }
          const [to] = ways.splice(k, 1);
          came = to - at;
          at = to;
        } while (at !== start);
        const size = ring.reduce((t, a, i) => {
          const b = ring[(i + 1) % ring.length];
          return t + a[0] * b[1] - b[0] * a[1];
        }, 0) / 2;
        rings.push({ ring, size });
      }
    }
    rings.sort((a, b) => b.size - a.size);
    const hole = ({ ring, size }) => {
      if (size > -LEAST) {
        return false;
      }
      /* what is inside it: a field is drawn on top and needs none */
      const [a, b] = [ring[0], ring[1]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const x = Math.floor((a[0] + b[0]) / 2 + dy * 0.5);
      const y = Math.floor((a[1] + b[1]) / 2 - dx * 0.5);
      return x >= 0 && y >= 0 && x < N && y < N && !crops[y * N + x];
    };
    const kept = [rings[0], ...rings.slice(1).filter(hole)].map((r) => straight(r.ring, 1.3)).filter((r) => r.length > 2);
    if (kept.length) {
      out.push({ crop: CROPS[f.crop], rings: kept, size: f.list.length });
    }
  });
  return out.sort((a, b) => b.size - a.size);
}
