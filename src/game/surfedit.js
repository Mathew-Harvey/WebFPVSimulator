/*
 * surfedit.js: the film the bot quad makes of a heat, planned as somebody
 * cutting it would: what happened, cut on the move and never in the middle of
 * it, and none of what did not. A drop from low in front of it, a jump seen
 * from below with its leaving and its landing in the one shot, a barrel from
 * inside and then its way out from in front, the whole of the wave at the end,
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
 * leaves the water, and `wing` the same from off to one side. `under` stands in
 * the trough while they come down the wall at it, and `whole` hangs back up the
 * line and over it, with the wave in front of it and the land beyond. `land` is
 * a long lens on a tripod where the quads take off: the whole height of the
 * wave with somebody crossing it, from where people stand to look at it. `fall`
 * is where the game itself looks at a fall from, down the line and low, with
 * all of the wave coming down behind them. `low` is
 * how far up the wave, of its height, the lens is let go at most: a jump filmed
 * from as high as it goes is somebody on the sky with a line of water under
 * them. `ease` is how many seconds of their going up and down the
 * quad leaves out: it flies the middle of their line and they move in the
 * picture, which is what makes a turn look like one.
 */
export const SHOTS = {
  chase: { at: [5.6, 2.5, -8], fov: 62, look: [0, 0.9, 2.5], ease: 0.5 },
  ahead: { at: [6.8, 1.8, 11], fov: 48, look: [0, 1.4, -2], ease: 0.6 },
  side: { at: [19, 2, 5], fov: 40, look: [-1, 1.4, 0], ease: 0.9, low: 0.36 },
  high: { at: [9, 12, 7], fov: 50, look: [-1, 0, -2], ease: 0.9 },
  boat: { at: null, fov: 17, look: [0, 2.6, -3], ease: 0.7 },
  lip: { at: [12, 0.5, 9.5], fov: 41, look: [-0.5, 1, -0.5], ease: 1.1, low: 0.42 },
  wing: { at: [18, 1.6, 4], fov: 33, look: [-0.5, 0.8, 0], ease: 0.9, low: 0.4 },
  tube: { at: [1.2, 0.5, -4.6], fov: 84, look: [-0.4, 0.9, 5], ease: 0 },
  mouth: { at: [5.2, 0.2, 8.8], fov: 46, look: [1, 1.2, -1], ease: 0.2 },
  under: { at: [15, 1, 8], fov: 58, look: [-1, 1.5, -1], ease: 0.8, low: 0.12 },
  whole: { at: [15, 3.4, -15], fov: 54, look: [-1, 1.2, 5], ease: 1.1, low: 0.5 },
  fall: { at: [11, 1.6, 9], fov: 46, look: [0, 0.8, 0], ease: 0.3, low: 0.14 },
  land: { at: null, fov: 10, look: [0, 0, 0], ease: 0.9, land: true },
};
/* Between the moments, in turn. */
const BETWEEN = ['chase', 'ahead', 'land', 'side', 'whole', 'chase', 'ahead', 'high', 'land', 'boat'];
/* The drop, by which wave of the film it is. */
const DROPS = ['boat', 'under', 'boat'];
const OTHER = {
  lip: 'wing', wing: 'lip', side: 'high', mouth: 'tube', ahead: 'side', high: 'side', whole: 'high', land: 'high', fall: 'side',
};
/* A shot with nothing in it to wait for, and the shortest there is. */
const SHOT_S = 3.2;
const SHORT_S = 1.3;
/* Before the lip and after the landing, in a jump's one shot. */
const RUN_IN = 0.8;
const RUN_OUT = 0.7;
/* How much of a wave is shown with nothing happening on it, s, besides the drop:
 * a little more of one that had nothing else. */
const IDLE = 2.6;
const IDLE_ALL = 6.5;
/* A turn worth a shot: how hard, m/s by the share of the rail. */
const HARD = 4;
/* How fast the film goes: a jump, the way out of a barrel, a fall. */
const SLOW = { air: 0.45, spat: 0.5, down: 0.55, turn: 0.6, again: 0.6 };
/* How much of the best of it is shown again at the end, s of the ride. */
const AGAIN = 2.8;
const EASE_IN = 0.16;
/* How far round its line of the wave is over the back of it, and how long whoever
 * went that way is waited for, s. */
const BACK = 73;
const GONE_S = 0.35;

/*
 * `F` is the take, 30 a second, `at` its own seconds from the start: each
 * moment gets `shot`, `set` (the shot's number), `cx cy` (where the quad
 * holds from) and `at` again as film time, with the slow parts in it. The
 * names of any friends whose camera is used go into `by`. `land` says whether
 * they are seen from the land at a moment of it, and `clear` whether they are
 * from out in front of the wave. Gives its length.
 */
export function planEdit(F, by = new Set(), land = () => false, clear = () => true) {
  let set = 0;
  let turn = 0;
  let tubes = 0;
  let hops = 0;
  let last = '';
  let from = 0;
  let nth = 0;
  while (from < F.length) {
    let to = from + 1;
    while (to < F.length && F[to].w === F[from].w) {
      to += 1;
    }
    wave(F.slice(from, to), to === F.length);
    from = to;
    nth += 1;
  }

  function wave(W, end) {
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
            /* once it is over them, and not while it is coming down between
             * them and a lens behind */
            hold(on(i, at(i) + 0.65), mid, 'tube');
          }
          hold(mid > i ? mid : back(i, at(i) - 0.4), out, 'mouth');
          if (W[j].state === DOING.ride && long > 1) {
            drag(back(j, at(j) - 0.3), on(j, at(j) + 0.4), SLOW.spat);
          }
        }
        i = j;
      } else if (q.state === DOING.out && q.claim && at(n - 1) - at(i) > 1.2) {
        /* whoever won it, both arms up on what is left of their wave */
        hold(back(i, at(i) - 0.5), n - 1, 'ahead');
        break;
      } else if (q.state === DOING.down) {
        hold(back(i, at(i) - 0.7), n - 1, 'fall');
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
    if (!held.some((h) => h[2] !== 'fall') && tops.length) {
      const i = tops.reduce((a, b) => (Math.abs(W[b].lean) * W[b].rel > Math.abs(W[a].lean) * W[a].rel ? b : a));
      if (!held.length || on(i, at(i) + 1) < held[0][0]) {
        held.unshift([back(i, at(i) - 1), on(i, at(i) + 1), 'lip']);
        drag(back(i, at(i) - 0.25), on(i, at(i) + 0.35), SLOW.turn);
      }
    }

    /* and between them the ride, cut a moment after a turn off the top */
    const cuts = [];
    const fill = (a, b, into) => {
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
          /* the drop, from the channel or from under it: how big it is before
           * anything else */
          shot = DROPS[nth % DROPS.length];
        } else if (shot === last) {
          shot = BETWEEN[turn % BETWEEN.length];
          turn += 1;
        }
        if (shot === 'land' && ![i, (i + j) >> 1, j].every((k) => W[k].ph > -2 && land(W[k]))) {
          shot = last === 'whole' ? 'high' : 'whole';
        }
        if (into && i && j === b) {
          /* going into a barrel is seen from in front of it: from behind, the
           * lip comes down between them and the lens */
          shot = last === 'ahead' ? 'side' : 'ahead';
        }
        if (shot === 'boat' && W.slice(i, j).some((f) => f.u > BACK)) {
          /* over the back or off the lip, and the ski in front would see only
           * the wall */
          shot = i ? 'high' : 'ahead';
        }
        /* what it is worth keeping for: the drop, a turn in it, or only how
         * near the lip they are */
        const hard = top && top <= j ? Math.abs(W[top].lean) * W[top].rel : 0;
        const mid = W[(i + j) >> 1];
        /* (and going into a barrel is always worth it: the lip coming over them
         * is the first of that shot, and was left out with the wait for it) */
        cuts.push([i, j, shot, i && !(into && j === b) ? hard + (hard < HARD ? 0.5 - Math.min(0.4, 0.1 * Math.abs((mid.ph || 0) + 0.5)) : 0) : 99]);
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
        fill(i, h[0], h[2] === 'tube');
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

    if (!cuts.length) {
      /* the one moment of a wave that was over as it began */
      cuts.push([0, n - 1, DROPS[nth % DROPS.length], 99]);
    }

    /* WHAT NOTHING HAPPENED IN IS LEFT OUT, but for a little of the best of
     * it: three waves shown whole were a minute and a half, two thirds of it
     * somebody standing on a board. */
    let idle = held.length ? IDLE : IDLE_ALL;
    const tail = cuts[cuts.length - 1];
    if (end && tail && tail[3] !== undefined && cuts.length > 1) {
      /* the film ends on the best of them (again, below), and not on somebody
       * going off the back of it */
      tail[3] = -1;
    }
    const dull = cuts.filter((c) => c[3] < HARD).sort((a, b) => b[3] - a[3]);
    for (const c of dull) {
      c.out = idle <= 0 || c[3] < 0;
      idle -= at(c[1]) - at(c[0]);
    }
    let shown = '';
    for (const c of cuts) {
      if (!c.out) {
        /* two of a kind again, now that what was between them has gone */
        c[2] = c[2] === shown ? OTHER[shown] || shown : c[2];
        shown = c[2];
      }
      const [a, b, shot] = c;
      set += 1;
      for (let k = a; k <= Math.min(n - 1, b); k += 1) {
        W[k].set = set;
        W[k].shot = shot;
        W[k].cut = false;
        W[k].out = Boolean(c.out);
      }
    }

    /* OUT OVER THE BACK there is nobody to be seen from in front, where the
     * bot's lens is: only the wave they left, and it was a second and a half of
     * that. It is cut a moment after they have gone. */
    let gone = -1;
    for (let k = 0; k < n; k += 1) {
      if (W[k].state === DOING.out && W[k].u > BACK && !W[k].claim && n > 1) {
        gone = gone < 0 ? k : gone;
        W[k].out = W[k].out || at(k) - at(gone) > GONE_S;
      }
    }

    /* Whoever won it is held on for longer, with both arms up, but not once the
     * wave is between them and the lens for good. */
    for (let k = n - 1; k > 0 && W[k].state === DOING.out && W[k].claim && !clear(W[k]); k -= 1) {
      W[k].out = true;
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
          W[k].out = false;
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
  let n = 0;
  for (const q of F) {
    if (q.out) {
      raw = q.at;
      continue;
    }
    clock += (q.at - raw) / q.pace;
    raw = q.at;
    q.at = clock;
    F[n] = q;
    n += 1;
  }
  F.length = n;
  return again();

  /* AND THE BEST OF THE BEST WAVE AGAIN, slowly and from the land: where they
   * were over the lip, or in under it, or nearest to it, and to be seen. */
  function again() {
    const w = n ? F[n - 1].w : 0;
    const seen = [];
    const worth = (i) => {
      const q = F[i];
      if (q.state >= DOING.down || q.state === DOING.tow) {
        return -4;
      }
      const k = i - (i % 4);
      if (seen[k] === undefined) {
        seen[k] = land(F[k]);
      }
      if (q.tube) {
        return seen[k] ? 1.4 : -4;
      }
      return (q.state === DOING.air ? 1.1 : 1 - Math.min(2, Math.abs((q.ph || 0) + 0.6))) - (seen[k] ? 0 : 2);
    };
    let sum = 0;
    let best = -Infinity;
    let at = 0;
    let to = 0;
    let a = n;
    for (let i = n - 1; i >= 0 && F[i].w === w; i -= 1) {
      a = i;
    }
    for (let i = a; i < n; i += 1) {
      if (i > a && F[i].t - F[i - 1].t > 0.2) {
        a = i;
        sum = 0;
      }
      sum += worth(i);
      while (F[i].t - F[a].t > AGAIN) {
        sum -= worth(a);
        a += 1;
      }
      const v = sum / (i - a + 1);
      if (F[i].t - F[a].t > AGAIN * 0.9 && v > best) {
        best = v;
        at = a;
        to = i;
      }
    }
    if (to <= at) {
      return clock;
    }
    const shot = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].filter((u) => land(F[at + Math.round(u * (to - at))])).length > 5 ? 'land' : (F[n - 1].shot === 'whole' ? 'side' : 'whole');
    set += 1;
    for (let i = at; i <= to; i += 1) {
      clock += i > at ? (F[i].t - F[i - 1].t) / SLOW.again : 0.001;
      F.push({
        ...F[i], at: clock, set, shot, cut: false, again: true,
      });
    }
    return clock;
  }
}
