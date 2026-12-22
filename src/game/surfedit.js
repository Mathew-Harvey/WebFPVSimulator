/*
 * surfedit.js: the film the bot quad makes of a heat, planned as somebody
 * cutting it would: the whole ride, cut where something happens and never in
 * the middle of it, a jump seen from below with its leaving and its landing
 * in the one shot, a barrel from inside and then its way out from in front,
 * and the big moments slowed. It is only a plan: which shot each moment has
 * and when in the film it comes. src/game/surf.js flies the cameras.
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

import { DOING } from '../maps/surf/takes.js';

/*
 * THE SHOTS: metres off the surfer, how long a lens, and how far ahead of
 * them it looks. `ahead` flies backwards in front with the lip coming down
 * behind them, `boat` sits in the channel, `lip` is low in front, for what
 * leaves the water, and `wing` the same from off to one side. `ease` is how many seconds of their going up and down the
 * quad leaves out: it flies the middle of their line and they move in the
 * picture, which is what makes a turn look like one.
 */
export const SHOTS = {
  chase: { at: [5.6, 2.5, -8], fov: 62, look: [0, 0.9, 2.5], ease: 0.5 },
  ahead: { at: [6.8, 1.8, 11], fov: 48, look: [0, 1.4, -2], ease: 0.6 },
  side: { at: [19, 4.2, 5], fov: 40, look: [-1, 1.4, 0], ease: 0.9 },
  high: { at: [9, 12, 7], fov: 50, look: [-1, 0, -2], ease: 0.9 },
  boat: { at: null, fov: 17, look: [0, 2.6, -3], ease: 0.7 },
  lip: { at: [12, 0.5, 9.5], fov: 37, look: [-0.5, 1.6, -0.5], ease: 1.1 },
  wing: { at: [18, 2.6, 4], fov: 27, look: [-0.5, 1.4, 0], ease: 0.9 },
  tube: { at: [1.2, 0.5, -4.6], fov: 84, look: [-0.4, 0.9, 5], ease: 0 },
  mouth: { at: [6.4, 0.2, 11], fov: 50, look: [1.2, 1.2, -1], ease: 0.2 },
};
/* Between the moments, in turn. */
const BETWEEN = ['chase', 'ahead', 'side', 'chase', 'high', 'ahead', 'boat'];
const OTHER = {
  lip: 'wing', wing: 'lip', side: 'high', mouth: 'tube',
};
/* A shot with nothing in it to wait for, and the shortest there is. */
const SHOT_S = 3.2;
const SHORT_S = 1.3;
/* Before the lip and after the landing, in a jump's one shot. */
const RUN_IN = 0.8;
const RUN_OUT = 0.7;
/* How fast the film goes: a jump, the way out of a barrel, a fall. */
const SLOW = { air: 0.45, spat: 0.5, down: 0.55, turn: 0.6 };
const EASE_IN = 0.16;

/*
 * `F` is the take, 30 a second, `at` its own seconds from the start: each
 * moment gets `shot`, `set` (the shot's number), `cx cy` (where the quad
 * holds from) and `at` again as film time, with the slow parts in it. The
 * names of any friends whose camera is used go into `by`. Gives its length.
 */
export function planEdit(F, by = new Set()) {
  let set = 0;
  let turn = 0;
  let tubes = 0;
  let hops = 0;
  let last = '';
  let from = 0;
  while (from < F.length) {
    let to = from + 1;
    while (to < F.length && F[to].w === F[from].w) {
      to += 1;
    }
    wave(F.slice(from, to));
    from = to;
  }

  function wave(W) {
    const n = W.length;
    const at = (i) => W[Math.max(0, Math.min(n - 1, i))].at;
    const back = (i, s) => { while (i > 0 && at(i) > s) i -= 1; return i; };
    const on = (i, s) => { while (i < n - 1 && at(i) < s) i += 1; return i; };
    const slow = new Float32Array(n).fill(1);
    const drag = (a, b, v) => {
      for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i += 1) {
        slow[i] = Math.min(slow[i], v);
      }
    };
    /* the moments: [from, to, shot], in order, none over another */
    const held = [];
    const hold = (a, b, shot) => {
      const l = held[held.length - 1];
      const a1 = l ? Math.max(a, l[1]) : a;
      if (at(b) - at(a1) >= SHORT_S * 0.6) {
        held.push([a1, b, shot]);
      } else if (l) {
        l[1] = Math.max(l[1], b);
      }
    };
    for (let i = 0; i < n; i += 1) {
      const q = W[i];
      if (q.state === DOING.air) {
        let j = i;
        while (j + 1 < n && W[j + 1].state === DOING.air) j += 1;
        if (at(j) - at(i) > 0.45) {
          hops += 1;
          hold(back(i, at(i) - RUN_IN), on(j, at(j) + RUN_OUT), hops % 3 === 2 ? 'wing' : 'lip');
          drag(i, j, SLOW.air);
        }
        i = j;
      } else if (q.tube) {
        let j = i;
        for (let k = i; k < n && at(k) - at(j) < 0.5; k += 1) {
          if (W[k].tube) j = k;
        }
        const long = at(j) - at(i);
        if (long > 0.5) {
          tubes += 1;
          const out = on(j, at(j) + 0.8);
          const mid = long > 2.6 ? on(i, at(i) + long * 0.55) : i;
          if (mid > i) {
            hold(i, mid, 'tube');
          }
          hold(mid > i ? mid : back(i, at(i) - 0.4), out, 'mouth');
          if (W[j].state === DOING.ride && long > 1) {
            drag(back(j, at(j) - 0.3), on(j, at(j) + 0.4), SLOW.spat);
          }
        }
        i = j;
      } else if (q.state === DOING.down) {
        hold(back(i, at(i) - 0.7), n - 1, 'side');
        drag(i, on(i, at(i) + 0.8), SLOW.down);
        break;
      }
    }
    /* a wave with neither has its hardest turn off the top instead */
    const tops = [];
    for (let i = 1; i < n; i += 1) {
      if (W[i].state === DOING.ride && !W[i].tube && W[i - 1].fy >= 0 && W[i].fy < 0 && at(i) > at(0) + 2) {
        tops.push(i);
      }
    }
    if (!held.some((h) => h[2] !== 'side') && tops.length) {
      const i = tops.reduce((a, b) => (Math.abs(W[b].lean) * W[b].rel > Math.abs(W[a].lean) * W[a].rel ? b : a));
      if (!held.length || on(i, at(i) + 1) < held[0][0]) {
        held.unshift([back(i, at(i) - 1), on(i, at(i) + 1), 'lip']);
        drag(back(i, at(i) - 0.25), on(i, at(i) + 0.35), SLOW.turn);
      }
    }

    /* and between them the ride, cut a moment after a turn off the top */
    const cuts = [];
    const fill = (a, b) => {
      let i = a;
      while (i < b) {
        let j = on(i, at(i) + SHOT_S);
        const top = tops.find((k) => at(k) + 0.5 > at(i) + SHOT_S * 0.65 && at(k) + 0.5 < at(i) + SHOT_S * 1.35);
        if (top) {
          j = on(top, at(top) + 0.5);
        }
        if (j > b || at(b) - at(j) < SHORT_S) {
          j = b;
        }
        let shot = BETWEEN[turn % BETWEEN.length];
        turn += 1;
        if (!i) {
          /* the drop, from the channel: how big it is before anything else */
          shot = 'boat';
        } else if (shot === last) {
          shot = BETWEEN[turn % BETWEEN.length];
          turn += 1;
        }
        if (shot === 'boat' && W.slice(i, j).some((f) => f.u > 73)) {
          /* over the back or off the lip, and the ski in front would see only
           * the wall */
          shot = i ? 'high' : 'ahead';
        }
        cuts.push([i, j, shot]);
        last = shot;
        i = j;
      }
    };
    let i = 0;
    for (const h of held) {
      if (h[0] > i && at(h[0]) - at(i) < SHORT_S * 0.7 && !cuts.length) {
        h[0] = i;
      } else if (h[0] > i && at(h[0]) - at(i) < SHORT_S * 0.7) {
        cuts[cuts.length - 1][1] = h[0];
      } else if (h[0] > i) {
        fill(i, h[0]);
      }
      if (h[2] === last) {
        /* two of a kind with nothing between them: the other side of it */
        h[2] = OTHER[last] || last;
      }
      cuts.push(h);
      last = h[2];
      i = h[1];
    }
    if (i < n - 1) {
      if (cuts.length && at(n - 1) - at(i) < SHORT_S) {
        cuts[cuts.length - 1][1] = n - 1;
      } else {
        fill(i, n - 1);
      }
    }

    for (const [a, b, shot] of cuts) {
      set += 1;
      for (let k = a; k <= Math.min(n - 1, b); k += 1) {
        W[k].set = set;
        W[k].shot = shot;
        W[k].cut = false;
      }
    }

    /* a friend's camera before the bot's, wherever one had them in it: not
     * for less than a shot, and held still through a blink of nothing */
    for (let a = 0; a < n; a += 1) {
      if (!W[a].f) continue;
      let b = a;
      for (let k = a; k < n && at(k) - at(b) < 0.8; k += 1) {
        if (W[k].f) b = k;
      }
      if (at(b) - at(a) >= SHORT_S) {
        let who = '';
        let f = null;
        for (let k = a; k <= b; k += 1) {
          f = W[k].f || f;
          W[k].f = f;
          if (f.id !== who) {
            who = f.id;
            set += 1;
            by.add(f.name);
          }
          W[k].set = set;
          W[k].shot = '';
          W[k].cut = true;
        }
      }
      a = b;
    }

    /* where the quad holds from, and the clock with the slow parts in it */
    for (let k = 0; k < n; k += 1) {
      const q = W[k];
      const e = q.cut ? 0 : SHOTS[q.shot].ease;
      let x = 0;
      let y = 0;
      let m = 0;
      let a = k;
      let b = k;
      while (a > 0 && at(k) - at(a - 1) <= e) a -= 1;
      while (b < n - 1 && at(b + 1) - at(k) <= e) b += 1;
      for (let j = a; j <= b; j += 1) {
        const w = 1 + Math.min(j - a, b - j);
        x += W[j].x * w;
        y += W[j].y * w;
        m += w;
      }
      q.cx = x / m;
      q.cy = y / m;
      /* eased in and out of, or it reads as a stutter */
      let v = 0;
      a = back(k, at(k) - EASE_IN);
      b = on(k, at(k) + EASE_IN);
      for (let j = a; j <= b; j += 1) {
        v += slow[j];
      }
      q.pace = v / (b - a + 1);
    }
  }

  let clock = 0;
  let raw = 0;
  for (const q of F) {
    clock += (q.at - raw) / q.pace;
    raw = q.at;
    q.at = clock;
  }
  return clock;
}
