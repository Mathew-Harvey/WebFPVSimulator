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
