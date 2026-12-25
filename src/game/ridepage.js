/*
 * ridepage.js: a run down as a page of manga, off its results
 * (../ui/runpage.js draws it, for this as for the drift). Which three moments
 * of the run are worth a picture, from where each is taken, and what the page
 * says. ./ride.js puts the rider there and takes them, one a frame. It is
 * asked for on a press and not before.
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

/* how far apart two of them are, ms */
const APART = 3000;

/*
 * THE THREE. In the air, at the most of the best whip or the top of the
 * longest flight; hard over in a corner; and the worst fall, if there was one,
 * because that is what gets shown round, or as fast as it went. `T` is the
 * run's own take. Answers [{ i, kind }], and { deg, ms } of the flight.
 */
export function momentsOf(T) {
  const got = [];
  const best = (kind, worth) => {
    let at = -1;
    let most = 0;
    for (let i = 0; i < T.length; i += 1) {
      const w = worth(T[i], i);
      if (w > most && got.every((g) => Math.abs(T[g.i].t - T[i].t) > APART)) {
        most = w;
        at = i;
      }
    }
    if (at >= 0) {
      got.push({ i: at, kind });
    }
    return at;
  };
  /* every flight, by the moments of it */
  const air = new Float64Array(T.length);
  for (let i = 0; i < T.length;) {
    let j = i;
    while (j < T.length && T[j].air > 0 && !(T[j].down > 0)) {
      j += 1;
    }
    if (j > i) {
      const ms = T[Math.min(T.length - 1, j)].t - T[i].t;
      for (let k = i; k < j; k += 1) {
        /* the middle of it, or wherever the bike is furthest round */
        const u = (T[k].t - T[i].t) / Math.max(1, ms);
        air[k] = ms > 250 ? ms / 1000 * (0.3 + 4 * u * (1 - u)) + 2.5 * Math.min(1.1, Math.abs(T[k].whip)) + 1.5 * Math.abs(T[k].stunt || 0) : 0;
      }
    }
    i = Math.max(j, i + 1);
  }
  const a = best('air', (q, i) => air[i]);
  best('bend', (q) => (q.air > 0 || q.down > 0 ? 0 : Math.abs(q.roll) * Math.min(1, q.v / 9)));
  /* off the bike and not yet at rest */
  const fell = best('fall', (q) => (q.down > 0 && q.fell && q.fell.ms - q.down > 380 && q.fell.ms - q.down < 520 ? q.fell.v : 0));
  if (fell < 0) {
    best('fast', (q) => (q.air > 0 || q.down > 0 ? 0 : q.v));
  }
  /* a page is three pictures, whatever there was in the run */
  for (let k = got.length; k < 3 && T.length; k += 1) {
    got.push({ i: Math.floor(((k + 0.5) * T.length) / 3), kind: 'fast' });
  }
  let ms = 0;
  if (a >= 0) {
    let [i, j] = [a, a];
    while (i > 0 && T[i - 1].air > 0) {
      i -= 1;
    }
    while (j < T.length - 1 && T[j].air > 0) {
      j += 1;
    }
    ms = T[j].t - T[i].t;
  }
  return { got, deg: a < 0 ? 0 : Math.round(Math.abs(T[a].whip) * 57.3), ms };
}

/*
 * THE LENS of one of them: from where, at what and how wide, as [eye, at, fov,
 * roll]. `p` is the rider as posed, `floor(x, z)` the ground, and `sees(eye,
 * at)` whether nothing and nobody stands between. `shape` is the picture's
 * width by its height.
 */
export function lensOf(kind, k, p, floor, sees, shape) {
  const go = Math.atan2(p.hz, p.hx);
  /* the outside of the bend, or the side a whip shows its wheels to */
  const out = (kind === 'air' ? p.whip : p.roll) < 0 ? -1 : 1;
  const at = [p.x, p.y + 0.8, p.z];
  /* [round from ahead, how far, how high over it] */
  let tries;
  let fov = 40;
  if (kind === 'air') {
    tries = [[0.6 * out, 4.6, -1.1], [-0.6 * out, 4.6, -1.1], [1.1 * out, 4.8, -0.9], [-1.1 * out, 4.8, -0.9], [0.4 * out, 5.4, -0.4], [1.5 * out, 5.5, 0.2], [-1.5 * out, 5.5, 0.2], [2.4 * out, 5, 0.8]];
    fov = 46;
  } else if (kind === 'bend') {
    at[1] = p.y + 0.6;
    tries = [[0.45 * out, 3.1, -0.2], [0.9 * out, 3.1, -0.1], [-0.6 * out, 3.2, -0.1], [2.5 * out, 3.2, 0], [0.3 * out, 3.8, 0.7], [-2.5 * out, 3.4, 0.5]];
    fov = 44;
  } else if (kind === 'fall') {
    at[1] = p.y + 0.5;
    tries = [[0.8, 5, 0.9], [-0.8, 5, 0.9], [0.2, 5.4, 1.2], [1.6, 5, 1.2], [-1.6, 5, 1.2], [2.8, 5.5, 1.8]];
    fov = 44;
  } else {
    /* the page's last word is theirs: near, their face in it, coming at you
     * with the hill behind them */
    at[1] = p.y + 0.95;
    tries = [[0.55 * out, 3.1, -0.1], [-0.55 * out, 3.1, -0.1], [0.95 * out, 3.2, 0], [-0.95 * out, 3.2, 0], [0.3, 3.8, 0.6], [2.7 * out, 3.2, 0.7], [-2.7 * out, 3.2, 0.7]];
    fov = 46;
  }
  /* a phone held upright has the height and not the width */
  const wide = [1.9, 1.15, 1.6][k];
  if (shape < wide) {
    fov = Math.min(112, (Math.atan(Math.tan((fov * Math.PI) / 360) * (wide / shape)) * 360) / Math.PI);
  }
  /* where the rider is mostly seen from is clear, or they would not see */
  tries.push([Math.PI, 4.6, 1.6], [2.6, 4.4, 2.2], [-2.6, 4.4, 2.2], [Math.PI, 2.6, 1.5]);
  let eye = null;
  for (const [a, r, y] of tries) {
    const x = at[0] + Math.cos(go + a) * r;
    const z = at[2] + Math.sin(go + a) * r;
    const to = [x, Math.max(floor(x, z) + 0.35, at[1] + y), z];
    eye = to;
    if (sees(to, at)) {
      break;
    }
  }
  return [eye, at, fov];
}

/* Where a point is in a picture taken by such a lens, from its top left corner
 * as shares of its width and height. */
export function placeOf(eye, at, fov, to, shape) {
  const f = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]];
  const q = [to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]];
  const flat = Math.hypot(f[0], f[2]) || 1;
  const long = Math.hypot(flat, f[1]);
  const on = (q[0] * f[0] + q[2] * f[2]) / flat;
  const deep = Math.max(0.1, (on * flat + q[1] * f[1]) / long);
  const tall = 2 * deep * Math.tan((fov * Math.PI) / 360);
  return [0.5 + (q[2] * f[0] - q[0] * f[2]) / flat / tall / shape, 0.5 - (q[1] * flat - on * f[1]) / long / tall];
}
