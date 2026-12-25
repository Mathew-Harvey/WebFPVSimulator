/*
 * A run written down as text: rows of numbers, a tenth of a second apart, small
 * enough to post with a time and to hold ten of in a track's file.
 *
 * Each number is kept as how far it is from where the ones before it were
 * taking it, which is nearly always one character, and one that is not is
 * three after a '~'. Plain characters and not packed bytes, because what sends
 * it packs it as well, and does that a third better when it can see what
 * repeats.
 *
 * TWO USE IT. The runs of the riders a pilot films (src/maps/downhill/
 * filmed.js), and the ghost of a player's own run, which is kept in their
 * browser and, when they post the time, on the board beside it (tapeOf and
 * tapeRows, below).
 * The board reads a ghost with this same file before it keeps it, copied by
 * its scripts/vendor.js, so it imports nothing and touches no page.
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

const FROM = 35;
const MANY = 90;
const HALF = 45;
const ALL = MANY * MANY * MANY;
/* where the last three were taking it: a place goes by a curve, the rest by a
 * line */
const next = (curved, i, a, b, c) => (i > 2 && curved ? 3 * c - 3 * b + a : (i > 1 ? 2 * c - b : c));
const SAID = Array.from({ length: MANY + 1 }, (_, i) => String.fromCharCode(FROM + i)).filter((c) => c !== '\\').slice(0, MANY);
const HEARD = new Int16Array(128).fill(-1);
SAID.forEach((c, i) => {
  HEARD[c.charCodeAt(0)] = i;
});

/*
 * `rows` as text, a column at a time. `unit` is how many of what is kept there
 * are in one of each: 100 keeps hundredths. The first `places` columns are
 * places and the last `flags` are not expected to go anywhere.
 */
export function packed(rows, unit, places, flags = 1) {
  let out = '';
  for (let j = 0; j < unit.length; j += 1) {
    let a = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i < rows.length; i += 1) {
      const v = Math.round(rows[i][j] * unit[j]);
      const e = v - (j >= unit.length - flags ? c : next(j < places, i, a, b, c));
      if (e >= -HALF && e < HALF) {
        out += SAID[e + HALF];
      } else {
        const u = e + ALL / 2;
        if (!(u >= 0 && u < ALL)) {
          throw new Error('That is further than a tape goes in a tenth of a second.');
        }
        out += `~${SAID[Math.floor(u / (MANY * MANY))]}${SAID[Math.floor(u / MANY) % MANY]}${SAID[u % MANY]}`;
      }
      a = b;
      b = c;
      c = v;
    }
  }
  return out;
}

/* The columns of it again, or null for text that is not `n` rows of them. */
export function unpacked(n, text, unit, places, flags = 1) {
  let at = 0;
  let wrong = false;
  const one = () => {
    const v = at < text.length ? HEARD[text.charCodeAt(at) & 127] : -1;
    wrong = wrong || v < 0;
    at += 1;
    return v;
  };
  const T = [];
  for (let j = 0; j < unit.length && !wrong; j += 1) {
    const V = new Float64Array(n);
    let a = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i < n && !wrong; i += 1) {
      let e;
      if (text[at] === '~') {
        at += 1;
        const x = one();
        const y = one();
        e = (x * MANY + y) * MANY + one() - ALL / 2;
      } else {
        e = one() - HALF;
      }
      const v = e + (j >= unit.length - flags ? c : next(j < places, i, a, b, c));
      V[i] = v / unit[j];
      a = b;
      b = c;
      c = v;
    }
    T.push(V);
  }
  return wrong || at !== text.length ? null : T;
}

/*
 * A GHOST of a ride: 'R1.ROWS.LENGTH.TEXT', LENGTH the track's own in
 * centimetres, so a run on a track that has been laid again since is not
 * ridden through its trees. How far down and to the left and how high, m; nose
 * up, over to the left, tail to the right, the flip and the whip, rad; how
 * deep in the legs; and off the ground or not.
 */
export const TAPE_HZ = 10;
export const TAPE_W = 10;
const TAPE = [100, 100, 100, 100, 100, 100, 100, 100, 20, 1];
/* Five minutes of it: the longest track is ridden in three and a half. */
export const TAPE_ROWS = 3000;
export const TAPE_CHARS = 48000;

/* '' for a run too long to keep. */
export function tapeOf(rows, length) {
  if (rows.length < 20 || rows.length > TAPE_ROWS) {
    return '';
  }
  const text = `R1.${rows.length}.${Math.round(length * 100)}.${packed(rows, TAPE, 3)}`;
  return text.length > TAPE_CHARS ? '' : text;
}

/* { n, length, T } with T the columns, or null for what is no such tape. */
export function tapeRows(tape) {
  if (typeof tape !== 'string' || tape.length > TAPE_CHARS) {
    return null;
  }
  const m = /^R1\.(\d{2,4})\.(\d{4,7})\./.exec(tape);
  const n = m ? Number(m[1]) : 0;
  if (n < 20 || n > TAPE_ROWS) {
    return null;
  }
  const T = unpacked(n, tape.slice(m[0].length), TAPE, 3);
  return T && { n, length: Number(m[2]) / 100, T };
}

/*
 * Whether it is a ride down a track in `ms`, or why not: from the gate to the
 * line, no faster than a bike goes and never far off the trail, except where a
 * rider was put back after a fall. The board asks before it keeps one, and
 * whoever rides against it asks again.
 */
export function tapeWrong(tape, ms) {
  const g = tapeRows(tape);
  if (!g) {
    return 'That ghost is not one this board can read.';
  }
  const { n, length, T } = g;
  const [S, D, Y] = T;
  if (Math.abs((n * 1000) / TAPE_HZ - ms) > 1500) {
    return 'That ghost is not of that time.';
  }
  if (!(length > 300 && length < 6000) || S[0] > 30 || S[n - 1] < length - 30) {
    return 'That ghost does not go from the gate to the line.';
  }
  for (let i = 0; i < n; i += 1) {
    const on = i ? S[i] - S[i - 1] : 0;
    if (on > 4 || on < -60 || S[i] < -1 || S[i] > length + 60 || Math.abs(D[i]) > 40 || !(Math.abs(Y[i]) < 5000)) {
      return 'That ghost goes where no bike does.';
    }
    for (let j = 3; j < TAPE_W; j += 1) {
      if (Math.abs(T[j][i]) > (j === 6 ? 40 : 7)) {
        return 'That ghost turns as no bike does.';
      }
    }
  }
  return '';
}

/*
 * A LAP of a race car, for the same use: 'C1.ROWS.STEP.LENGTH.TEXT', STEP the
 * milliseconds between two rows of it and LENGTH the circuit's own in
 * centimetres. Where the car was on the ground, m, and which way it faced, rad,
 * unwound: a car goes where the road does not, so it is not kept by the road.
 */
export const LAP_KIND = 'C1';
const LAP = [20, 20, 60];
const LAP_STEPS = [100, 250];

/* `path` is a lap as the game keeps one: x and z in centimetres and the way it
 * faces in thousandths, four numbers every `step` ms. '' for one too long. */
export function lapTape(path, step, length) {
  const n = Math.floor(path.length / 4);
  if (n < 20 || n > TAPE_ROWS || !LAP_STEPS.includes(step)) {
    return '';
  }
  const rows = [];
  let was = 0;
  for (let i = 0; i < n; i += 1) {
    const a = Math.atan2(path[i * 4 + 3], path[i * 4 + 2]);
    was = i ? was + Math.atan2(Math.sin(a - was), Math.cos(a - was)) : a;
    rows.push([path[i * 4] / 100, path[i * 4 + 1] / 100, was]);
  }
  try {
    const text = `${LAP_KIND}.${n}.${step}.${Math.round(length * 100)}.${packed(rows, LAP, 2, 0)}`;
    return text.length > TAPE_CHARS ? '' : text;
  } catch (e) {
    return '';
  }
}

/* { n, step, length, T } with T the columns, or null for what is no such lap. */
export function lapRows(tape) {
  if (typeof tape !== 'string' || tape.length > TAPE_CHARS) {
    return null;
  }
  const m = /^C1\.(\d{2,4})\.(100|250)\.(\d{5,7})\./.exec(tape);
  const n = m ? Number(m[1]) : 0;
  if (n < 20 || n > TAPE_ROWS) {
    return null;
  }
  const T = unpacked(n, tape.slice(m[0].length), LAP, 2, 0);
  return T && {
    n, step: Number(m[2]), length: Number(m[3]) / 100, T,
  };
}

/* The lap as the game keeps one again. */
export function lapPath({ n, T }) {
  const path = [];
  for (let i = 0; i < n; i += 1) {
    path.push(Math.round(T[0][i] * 100), Math.round(T[1][i] * 100), Math.round(Math.cos(T[2][i]) * 1000), Math.round(Math.sin(T[2][i]) * 1000));
  }
  return path;
}

/* Whether it is a lap in `ms`, or why not: from the line round to the line, as
 * far as the circuit is long and no faster than a car goes. */
export function lapWrong(tape, ms) {
  const g = lapRows(tape);
  if (!g) {
    return 'That ghost is not one this board can read.';
  }
  const { n, step, length, T } = g;
  const [X, Z, A] = T;
  if (Math.abs(n * step - ms) > 1500) {
    return 'That ghost is not of that time.';
  }
  let far = 0;
  for (let i = 0; i < n; i += 1) {
    const on = i ? Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]) : 0;
    far += on;
    if (on > (100 * step) / 1000 || !(Math.abs(X[i]) < 20000) || !(Math.abs(Z[i]) < 20000)) {
      return 'That ghost goes where no car does.';
    }
    if (i && Math.abs(A[i] - A[i - 1]) > 3.2) {
      return 'That ghost turns as no car does.';
    }
  }
  if (!(length > 1000 && length < 30000) || Math.hypot(X[0] - X[n - 1], Z[0] - Z[n - 1]) > 160 || Math.abs(far / length - 1) > 0.12) {
    return 'That ghost does not go from the line round to the line.';
  }
  return '';
}

/* Either kind, by the first two letters of it. */
export const ghostWrong = (tape, ms) => (String(tape).startsWith(`${LAP_KIND}.`) ? lapWrong(tape, ms) : tapeWrong(tape, ms));
