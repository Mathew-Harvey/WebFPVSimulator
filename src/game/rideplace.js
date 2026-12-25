/*
 * rideplace.js: what a hill sounds like with nobody riding on it. Birds in the
 * wood, a cow's bell across the meadow, rain on the leaves at the one track
 * where it rains, and after sunset crickets and an owl. It is loudest on the
 * set up page and at the gate, it comes up again in the air and in a slow
 * corner, and at speed the wind has it, as on any ride down a mountain.
 *
 * All of it is worked out, none is a file: a stretch of twenty seconds from a
 * fixed seed, made a piece at a time while the set up page is up, and then it
 * goes round. One buffer and one level: nothing is worked out in a run.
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

const TAU = Math.PI * 2;
/* s, and samples a second: nothing here is higher than a cricket */
export const LONG = 20;
export const RATE = 22050;

/* Who lives where. The town is in April and the bush warbler has it; the
 * high meadows have cows; Pic de l'Ours and Mont Renard have the cuckoo, and
 * the two in the east of America the small bird that whistles two notes. */
export const PLACES = {
  dhsteps: { warbler: 3, sparrow: 7, night: { cricket: 3 } },
  dhridge: { warbler: 2, finch: 4, night: { cricket: 2, owl: 2 } },
  dhboreal: { twonote: 4, finch: 4, night: { cricket: 3, owl: 2 } },
  dhkaiser: { finch: 6, cow: 5, night: { cricket: 2, owl: 2 } },
  dhedel: { finch: 5, cow: 8, night: { cricket: 4, cow: 2 } },
  dhloup: { rain: 5, night: { rain: 5, owl: 1 } },
  dhstein: { finch: 5, cow: 7, night: { cricket: 3, cow: 2, owl: 1 } },
  dhours: { cuckoo: 3, finch: 5, night: { cricket: 5, owl: 1 } },
  dhrenard: { cuckoo: 2, finch: 5, cow: 4, night: { cricket: 4, owl: 1 } },
  dhhollow: { twonote: 4, sparrow: 5, night: { cricket: 5, owl: 2 } },
};

const diceOf = (seed) => {
  let a = seed;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return ((a >>> 8) & 0xffff) / 65536;
  };
};

/* One whistle laid into d from t: from f0 to f1 over `long` s, `bend` how the
 * way there is spent, `wob` how much it shakes and how often. */
function whistle(d, t, long, f0, f1, loud, { bend = 1, wob = 0, often = 30, soft = 0.15, over = 0 } = {}) {
  const n = Math.floor(long * RATE);
  const at = Math.floor(t * RATE);
  let ph = 0;
  for (let i = 0; i < n; i += 1) {
    const x = i / n;
    const f = f0 + (f1 - f0) * (bend === 1 ? x : x ** bend) + wob * Math.sin(TAU * often * (i / RATE));
    ph += (TAU * f) / RATE;
    const env = Math.min(1, x / soft, (1 - x) / soft);
    d[(at + i) % d.length] += loud * env * env * (3 - 2 * env) * (Math.sin(ph) + over * Math.sin(2 * ph));
  }
}

/* What is struck and rings, a tin bell: `parts` are how much higher each of
 * its notes is than the first. */
function ring(d, t, hz, loud, long) {
  const at = Math.floor(t * RATE);
  const n = Math.floor(long * RATE);
  const parts = [[1, 1], [2.32, 0.55], [3.86, 0.4], [5.1, 0.2]];
  for (const [k, l] of parts) {
    const w = (TAU * hz * k) / RATE;
    const die = Math.exp((-4.2 * k ** 0.6) / n);
    let a = loud * l;
    for (let i = 0; i < n; i += 1) {
      d[(at + i) % d.length] += a * Math.min(1, i / 40) * Math.sin(w * i);
      a *= die;
    }
  }
}

/* Each is one of its kind doing it once: into d, at t, with a dice of its own
 * and how loud, which is how far off it is. */
const DO = {
  /* hoo, held and swelling, and then ho-ke-kyo */
  warbler(d, t, R, loud) {
    whistle(d, t, 0.95, 1340, 1370, loud * 0.8, { soft: 0.4 });
    whistle(d, t + 1.0, 0.11, 2300, 2900, loud, { soft: 0.3 });
    whistle(d, t + 1.13, 0.1, 3500, 3900, loud, { soft: 0.3 });
    whistle(d, t + 1.26, 0.28, 3100, 1900, loud, { soft: 0.2, bend: 0.6 });
  },
  sparrow(d, t, R, loud) {
    const n = 2 + Math.floor(R() * 5);
    for (let i = 0; i < n; i += 1) {
      const f = 3600 + 900 * R();
      whistle(d, t + i * (0.13 + 0.05 * R()), 0.06, f + 900, f, loud * 0.7, { soft: 0.3, over: 0.2 });
    }
  },
  /* a run down and a flourish at the foot of it */
  finch(d, t, R, loud) {
    const f = 4300 + 700 * R();
    for (let i = 0; i < 9; i += 1) {
      whistle(d, t + i * 0.085, 0.065, f - i * 190 + 500, f - i * 190, loud * (0.4 + 0.05 * i), { soft: 0.25 });
    }
    whistle(d, t + 0.8, 0.24, 2700, 4300, loud * 0.8, { wob: 260, often: 42, soft: 0.2 });
  },
  twonote(d, t, R, loud) {
    whistle(d, t, 0.42, 3920, 3860, loud, { soft: 0.2 });
    whistle(d, t + 0.5, 0.46, 3390, 3360, loud * 0.9, { soft: 0.2 });
  },
  cuckoo(d, t, R, loud) {
    for (let i = 0; i < 4; i += 1) {
      whistle(d, t + i * 1.15, 0.17, 690, 668, loud, { soft: 0.3, over: 0.12 });
      whistle(d, t + i * 1.15 + 0.33, 0.27, 552, 540, loud * 0.9, { soft: 0.3, over: 0.12 });
    }
  },
  /* a bell on a neck: a few knocks as the head goes down, never even */
  cow(d, t, R, loud) {
    const hz = 480 + 260 * R();
    let at = t;
    for (let i = 0, n = 3 + Math.floor(R() * 5); i < n; i += 1) {
      ring(d, at, hz, loud * (0.35 + 0.5 * R()), 0.7);
      at += 0.28 + 0.5 * R();
    }
  },
  /* one of them for the whole stretch: three or four strokes, and again */
  cricket(d, t, R, loud) {
    const f = 4100 + 700 * R();
    const gap = 0.62 + 0.5 * R();
    const n = 3 + Math.floor(R() * 2);
    const turns = Math.floor(LONG / gap);
    for (let i = 0; i < turns; i += 1) {
      for (let k = 0; k < n; k += 1) {
        whistle(d, t + (i * LONG) / turns + k * 0.046, 0.034, f, f - 60, loud * 0.42, { soft: 0.35 });
      }
    }
  },
  owl(d, t, R, loud) {
    whistle(d, t, 0.5, 395, 372, loud, { soft: 0.3, over: 0.16 });
    whistle(d, t + 1.5, 0.16, 372, 380, loud * 0.7, { soft: 0.3, over: 0.16 });
    whistle(d, t + 1.78, 0.95, 392, 352, loud, { soft: 0.3, wob: 9, often: 7, over: 0.16 });
  },
  /* on leaves: a wash, and drops that are nearer. A fifth of the stretch at
   * once, the one that t is in. */
  rain(d, t, R) {
    const part = Math.floor(d.length / 5);
    const from = Math.floor((t / LONG) * 5) * part;
    let low = 0;
    let was = 0;
    for (let i = from; i < from + part; i += 1) {
      const n = R() * 2 - 1;
      low += 0.42 * (n - low);
      d[i] += 0.3 * (low - was) + 0.05 * low;
      was = low;
    }
    for (let i = 0; i < 104; i += 1) {
      const f = 900 + 2600 * R();
      whistle(d, from / RATE + R() * 4, 0.012 + 0.014 * R(), f * 1.3, f, 0.05 + 0.16 * R() * R(), { soft: 0.3 });
    }
  },
};

/*
 * The sound of a place, a piece at each asking: next() does one bird's worth
 * of it and is true when there is no more to do. `data` goes round without a
 * seam, because whatever runs past the end of it goes on at the start.
 */
export function placeOf(id, dark) {
  const P = PLACES[id];
  const data = new Float32Array(LONG * RATE);
  const todo = [];
  const R = diceOf(dark ? 90001 : 4127);
  const own = P ? (dark ? P.night : P) : {};
  for (const kind of Object.keys(DO)) {
    const n = own[kind] || 0;
    for (let i = 0; i < n; i += 1) {
      /* spread over the stretch, no two of a kind at once */
      todo.push([kind, ((i + 0.15 + 0.7 * R()) / n) * LONG, 0.3 + 0.7 * R()]);
    }
  }
  let i = 0;
  return {
    data,
    next() {
      if (i < todo.length) {
        const [kind, t, loud] = todo[i];
        i += 1;
        DO[kind](data, t, R, loud);
      }
      return i >= todo.length;
    },
  };
}

/* How loud it is at `v` m/s: all of it stood still, a third left at a slow
 * corner's pace, and nothing to speak of from fifty an hour on. In the air
 * there is no tyre over it. */
export const loudAt = (v, air) => Math.max(0, 1 - v / 14) ** 1.6 * 0.94 + 0.06 + (air ? 0.12 : 0);
const LEVEL = 0.24;

export class RidePlace {
  constructor(id, out) {
    this.id = id;
    this.out = out;
    this.now = null;
    this.dark = null;
    this.making = null;
    this.waits = 0;
  }

  /* Once a frame off RideSound's: `still` while nobody rides, which is when it
   * is made. True when there is a level to be sent. */
  frame(ctx, dark, still) {
    if (!PLACES[this.id]) {
      return false;
    }
    if (dark !== this.dark) {
      this.dark = dark;
      this.stop();
      this.making = placeOf(this.id, dark);
    }
    if (this.making && still) {
      if (this.making.next()) {
        this.start(ctx, this.making.data);
        this.making = null;
      }
    }
    return Boolean(this.now);
  }

  start(ctx, data) {
    const buf = ctx.createBuffer(1, data.length, RATE);
    buf.getChannelData(0).set(data);
    const n = ctx.createBufferSource();
    n.buffer = buf;
    n.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    n.connect(g);
    g.connect(this.out);
    n.start();
    this.now = { n, g };
  }

  level(v, air, walls = 0) {
    return LEVEL * loudAt(v, air) * (1 - 0.8 * walls);
  }

  stop() {
    if (this.now) {
      const { n, g } = this.now;
      this.now = null;
      g.gain.setTargetAtTime(0, n.context.currentTime, 0.15);
      n.stop(n.context.currentTime + 0.8);
      n.onended = () => {
        n.disconnect();
        g.disconnect();
      };
    }
  }

  dispose() {
    this.making = null;
    this.stop();
  }
}
