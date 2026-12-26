/*
 * carsound.js: what a car on ./carmodel.js sounds like, made here and not
 * played from a recording: no file to fetch, none to license.
 *
 * THE ENGINE is its firings. A buffer holds a few whole turns of it, one
 * pulse a firing, no two cylinders quite alike, rung through the pipes'
 * own notes; three of those, made at low, middle and high revs, are played at
 * the rate the crank turns and faded one into the next, so the pitch climbs
 * and the pipe stays the size it is. Under load it is opened up and driven
 * into a soft clip; off it, shut down and left to burble. On that: the
 * turbo's whistle, its flutter when the throttle shuts, the limiter's
 * stutter, the pops of a lift, the whine of straight cut gears.
 *
 * THE TYRES are each wheel's own `push`, how much of its grip is asked for (1
 * is all of it), and `slide`, how fast the rubber goes over the road, from the
 * model. They say it in the order a tyre does. First it scrubs, a low grit
 * that is there before the grip has gone, which is what a driver leans on.
 * Then it squeals: rubber that sticks and lets go some hundreds of times a
 * second, its note never quite still, a chirp as it comes on, lower and duller
 * the faster it slides. The front pair and each of the back ones have a voice:
 * the front scrubs, low and in bites, and the tail howls over it, so a car that
 * runs wide is not one that comes round. How loud is what the slide costs the
 * road, the weight on the tyre by how fast it is dragged; one with more of the
 * car on it is lower, and one that goes along the road, locked or spinning,
 * is higher and there at once. `slick` is a race car's tyre: more grit, less
 * squeal. Grass and stones have no note, and are not alike either.
 * Not to be fed a wheel's `speed`: that is the road going by, and with it
 * every tyre howled from 40 km/h up, whether it slid or not, until 2026-12-24.
 *
 * AND THE ROAD UNDER ALL THAT stays under it, with the wind: they are how
 * fast, and the engine and the tyres are what is happening.
 *
 * WHAT IT COMES BACK OFF, with `echo`: a wall beside the road gives the engine,
 * the tyres and the bangs back from its own side, as much later as it is far,
 * so a car against a pit wall and one going away from it are two sounds; and
 * under a roof all of it goes on a moment after it has stopped.
 *
 * `lite` is another car: its engine and its tyres, at a distance, on one
 * side, with the pitch its coming and going gives it.
 *
 * Every value is set with setTargetAtTime at the clock's own now and only
 * while it runs, never scheduled ahead: a stopped clock keeps what is
 * scheduled on it, and hours of that was a stall once.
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

const LAYERS = [2100, 4100, 6700];
/* how loud a tyre is with all of its grip gone, its squeal and its grit */
const SQ = 0.72;
const SC = 0.8;
/* A race car's: heard from the edge of its grip on, and all there not far
 * past it, over an engine that stands back for it by half. Three seconds of
 * the brakes from 185 were one decibel in all that was heard, and are five:
 * scripts/minigames-check.js gtsound holds them to four, at the end of the
 * game's own chain and with its own player's hands. The three voices are
 * pressed flat together at their top (`press`, how hard, and what comes out),
 * as an engine's are: louder for the same peak, with the edge on it that a
 * howl has close to. The turbo six is a quieter engine and has the less of
 * it, or its stops would be louder than its straights. */
const WORK = {
  slick: [1 / 7, 1.5], road: [1 / 11, 1.15],
};
/* where each end's note is, of the loop's own, and how much higher a tyre is
 * that goes straight along the road */
/* and the grit under it: more of it at the front, and lower */
const GRIT = { front: 1.1, back: 0.78, low: 0.7 };
const NOTE = { front: 0.8, back: 0.97, along: 0.45 };
const EDGE = {
  from: 0.8, all: 0.42, level: 2, under: 0.8, press: [2.5, 0.74], six: 0.86,
};
/* as many times a second as a race car's brakes are let go and taken again */
const CHATTER = 13;
const REVS = 36;

/* A loop of `revs` turns of an engine of `cyl` at `rpm`: firings, rung
 * through [Hz, decay, level] pipes.
 *
 * An open pipe is not only its notes. Each time a valve cracks there is a
 * front, over in a fraction of a millisecond (`edge`, of the 1.1 ms of a
 * silenced one), and gas tearing past the lip behind it (`rasp`, how much of
 * that rush there is). It is most of what is heard over 1 kHz, and without it
 * a race car is an organ. `fire` is how loud each cylinder is from where it
 * is heard, round the firing order: a vee's two banks have a pipe each. */
function engineLoop(ctx, rpm, {
  cyl, pipes, rough, uneven = 0.16, edge = 1, rasp = 0, fire = null, revs = REVS,
}) {
  const rate = ctx.sampleRate;
  const n = Math.round((revs * 60 * rate) / rpm);
  const buf = ctx.createBuffer(1, n, rate);
  const out = buf.getChannelData(0);
  const kick = new Float32Array(n);
  const fires = (revs * cyl) / 2;
  let seed = 7919 + cyl * 31;
  const rnd = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x3fffffff - 1;
  };
  const bank = Array.from({ length: cyl }, (_, i) => (1 + uneven * rnd()) * (fire ? fire[i % fire.length] : 1));
  const rush = rasp ? new Float32Array(n) : null;
  for (let i = 0; i < fires; i += 1) {
    const at = ((i + 0.05 * rnd() * rough) * n) / fires;
    const amp = bank[i % cyl] * (1 + 0.12 * rough * rnd());
    const w = Math.max(edge < 1 ? 1.5 : 3, rate * 0.0011 * edge);
    for (let k = 0; k < w * 3; k += 1) {
      const u = k / w;
      kick[(Math.floor(at) + k + n) % n] += amp * (u < 1 ? u : Math.exp(-(u - 1) * 2.2)) * (1 + 0.25 * rough * rnd());
    }
  }
  if (rush) {
    /* the gas: noise that starts with the front and is spent in two
     * milliseconds, with the low end left to the pipes */
    const fade = Math.exp(-1 / (rate * 0.0019));
    const step = n / fires;
    let puff = 0;
    let was = 0;
    let low = 0;
    let next = 0;
    let i0 = 0;
    for (let i = 0; i < n; i += 1) {
      if (i >= next) {
        puff += bank[i0 % cyl] * (1 + 0.3 * rnd());
        i0 += 1;
        next = i0 * step;
      }
      puff *= fade;
      const x = rnd() * puff;
      /* a rise of 6 dB an octave to 1.4 kHz, and a fall over 5 */
      low += (x - low) * 0.18;
      const y = x - low;
      was += (y - was) * 0.62;
      rush[i] = was;
    }
  }
  /* the mean off, or every pipe is pumped with the wind */
  let mean = 0;
  for (let i = 0; i < n; i += 1) {
    mean += kick[i] / n;
  }
  for (const [hz, decay, level] of pipes) {
    const w = (2 * Math.PI * hz) / rate;
    const r = Math.exp(-1 / (decay * rate));
    const c1 = 2 * r * Math.cos(w);
    const c2 = -r * r;
    let y1 = 0;
    let y2 = 0;
    const g = level * (1 - r) * 2;
    /* once round to settle it, once to keep, so the loop has no seam */
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < n; i += 1) {
        const y = g * (kick[i] - mean) + c1 * y1 + c2 * y2;
        y2 = y1;
        y1 = y;
        if (pass) {
          out[i] += y;
        }
      }
    }
  }
  let top = 0;
  for (let i = 0; i < n; i += 1) {
    out[i] += (kick[i] - mean) * 0.12 + (rush ? rush[i] * rasp : 0);
    top = Math.max(top, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i += 1) {
    out[i] /= top || 1;
  }
  return buf;
}

export const VOICES = {
  /* the drift cars. Six in line and one big pipe: a howl */
  six: { cyl: 6, rough: 1.24, uneven: 0.1, edge: 0.45, rasp: 0.92, pipes: [[134, 0.031, 0.26], [244, 0.016, 0.6], [493, 0.0094, 1.29], [1321, 0.0028, 1.37], [2544, 0.0015, 1.55]] },
  /* four, hard and flat */
  four: { cyl: 4, rough: 1.7, uneven: 0.05, edge: 0.33, rasp: 2.2, pipes: [[105, 0.037, 0.48], [188, 0.0088, 0.47], [408, 0.017, 1.06], [1005, 0.0025, 1.32], [1967, 0.00074, 1.22]] },
  /* eight, a pipe for each bank along the sills: a rumble under it */
  eight: { cyl: 8, rough: 1.49, uneven: 0.12, edge: 0.22, rasp: 1, fire: [1, 0.8, 0.8, 1, 0.8, 1, 1, 0.8], pipes: [[81, 0.05, 0.62], [133, 0.012, 0.4], [356, 0.0077, 0.71], [883, 0.0021, 0.63]] },
  /* the race cars, through open pipes: a big eight's bark, ten that scream,
   * the flat six's hollow rasp, and the turbo six with its top let out */
  /* Their numbers are fitted, not guessed: the sound at three rates of revs
   * on full power against the loudest moments of five recordings of GT3
   * races (at four circuits), octave
   * by octave from 63 Hz to 8 kHz, and how much of it is notes and how much
   * is rush, with the firing note kept the loudest one under itself so that
   * each still sings at its own pitch. scripts/minigames-check.js holds them
   * there (gtsound). The drift cars' above are fitted to the same (drivesound). */
  gt8: { cyl: 8, rough: 2.2, uneven: 0.13, edge: 0.29, rasp: 1.1, fire: [1, 0.67, 0.67, 1, 0.67, 1, 1, 0.67], pipes: [[129, 0.03, 0.74], [223, 0.013, 0.88], [630, 0.0037, 0.71], [611, 0.0035, 0.39], [1600, 0.0034, 1.8]] },
  gt10: { cyl: 10, rough: 1.9, uneven: 0.19, edge: 0.24, rasp: 0.74, fire: [1, 0.58], pipes: [[136, 0.02, 0.27], [448, 0.0038, 0.75], [1045, 0.0028, 0.69], [1914, 0.0034, 1.7], [3329, 0.0042, 2.7]] },
  gtflat: { cyl: 6, rough: 1.1, uneven: 0.16, edge: 0.45, rasp: 1.8, fire: [1, 0.6], pipes: [[150, 0.03, 0.95], [253, 0.0073, 0.76], [942, 0.002, 1.2], [1215, 0.0034, 1.8], [2780, 0.0047, 0.62]] },
  gt6t: { cyl: 6, rough: 2, uneven: 0.21, edge: 0.13, rasp: 0.75, pipes: [[154, 0.018, 1.6], [365, 0.029, 2.1], [933, 0.03, 0.5], [1285, 0.0011, 0.92], [2482, 0.0015, 0.096]] },
};

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/* What is worked out once and played by whoever has that engine: a loop is
 * some milliseconds of sums, and a car heard going by is made as it comes. */
const made = new WeakMap();
function kept(ctx, what, make) {
  let all = made.get(ctx);
  if (!all) {
    all = new Map();
    made.set(ctx, all);
  }
  let b = all.get(what);
  if (!b) {
    b = make();
    all.set(what, b);
  }
  return b;
}
const loopOf = (ctx, name, rpm) => kept(ctx, `${name}:${rpm}`, () => engineLoop(ctx, rpm, VOICES[name] || VOICES.six));
/* noise for the rest, from a fixed seed */
const noiseOf = (ctx) => kept(ctx, 'noise', () => {
  const N = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, N, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let s = 24631;
  for (let i = 0; i < N; i += 1) {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    d[i] = (s / 0x3fffffff) - 1;
  }
  return buf;
});

/* Something that wanders between -1 and 1, `per` times in a loop of `n`, and
 * comes back to where it began. */
function wander(n, per, rnd) {
  const at = Array.from({ length: per }, rnd);
  return (i) => {
    const u = (i / n) * per;
    const k = Math.floor(u);
    const f = u - k;
    const a = at[k % per];
    return a + (at[(k + 1) % per] - a) * f * f * (3 - 2 * f);
  };
}
const dice = (seed) => {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x3fffffff - 1;
  };
};

/* Rubber that sticks and lets go: a note with its own overtones, each coming
 * and going as the tread does, none of it still for a tenth of a second. */
export const SQUEAL = 760;
/* Half the rate the rest is made at, for there is nothing in either over 6 kHz,
 * and what wanders is asked where it is every `STEP` of those. */
const RUBBER = 24000;
const STEP = 32;
/* bites a second of a front tyre that is pushed across the road */
const JUDDER = 29;
/*
 * THE FRONT PAIR'S is its own. A car that will not turn drags the whole flat of
 * its front tyres across the road under most of its weight: they judder, bite
 * and let go some thirty times a second, with more grit in it than note. The
 * back ones have less on them and more way to go, and howl. As one loop at two
 * speeds, a car running wide and one coming round were the same sound a tone
 * apart, and it is the first thing a driver listens for.
 */
const squealOf = (ctx, front = false) => kept(ctx, front ? 'groan' : 'squeal', () => {
  const m = 2176;
  const n = m * STEP;
  const buf = ctx.createBuffer(1, n, RUBBER);
  const d = buf.getChannelData(0);
  const rnd = dice(front ? 6173 : 5077);
  const slow = wander(m, 17, rnd);
  const fast = wander(m, 171, rnd);
  const levels = front ? [1, 0.6, 0.34, 0.12, 0.06, 0.03, 0.02] : [0.8, 1, 0.62, 0.4, 0.3, 0.16, 0.1];
  const [grain, dark] = front ? [3, 0.2] : [1.1, 0.5];
  /* the bites of it, each a little late or early */
  const bites = Math.round((JUDDER * n) / RUBBER);
  const late = wander(m, bites, rnd);
  const on = levels.map((level, i) => wander(m, 34 + i * 13, rnd));
  const breath = wander(m, 120, rnd);
  /* a whole number of turns, or the loop has a seam */
  const pace = Float64Array.from({ length: m }, (_, i) => (SQUEAL / RUBBER) * (1 + 0.035 * slow(i) + 0.022 * fast(i)));
  const turns = pace.reduce((a, v) => a + v * STEP, 0);
  const fit = (Math.round(turns) / turns) * 2 * Math.PI;
  const level = new Float64Array(levels.length);
  const next = levels.map((v, k) => v * (0.55 + 0.45 * on[k](0)));
  level.set(next);
  let w = 0;
  let low = 0;
  let top = 0;
  for (let i = 0, j = 0; i < m; i += 1) {
    const turn = pace[i] * fit;
    const u = front ? ((i / m) * bites + 0.22 * late(i) + 1) % 1 : 0;
    const bite = front ? 0.34 + 0.66 * Math.min(1, u * 6) * (1 - u) ** 0.7 * 1.25 : 1;
    const b = breath(i);
    for (let k = 0; k < levels.length; k += 1) {
      next[k] = (levels[k] * (0.55 + 0.45 * on[k]((i + 1) % m)) - level[k]) / STEP;
    }
    for (let q = 0; q < STEP; q += 1, j += 1) {
      w += turn;
      /* each overtone from the two before it: one sine and one cosine */
      const c = 2 * Math.cos(w);
      let s0 = 0;
      let s1 = Math.sin(w);
      let x = 0;
      for (let k = 0; k < 7; k += 1) {
        level[k] += next[k];
        x += k & 1 ? level[k] * s1 : -level[k] * s1;
        const s2 = c * s1 - s0;
        s0 = s1;
        s1 = s2;
      }
      low += (rnd() - low) * dark;
      x = (x * (0.8 + 0.2 * b) + grain * low * (0.6 + 0.4 * b)) * bite;
      d[j] = x;
      top = Math.max(top, Math.abs(x));
    }
  }
  for (let i = 0; i < n; i += 1) {
    d[i] /= top;
  }
  return buf;
});

/* A ROAD CAR'S TYRE that is thrown sideways is not one note but a CHOIR: every
 * block of the tread sticks and lets go at a rate of its own, all within a
 * third of an octave, crossing and coming and going, with their octave
 * over them ten decibels down and next to nothing between. Five recordings of
 * cars sliding (docs/drift-sound.md) are all that: the band a
 * third of an octave off the loudest is 9 to 25 dB down, and what was here
 * before was 4 down, a thin note in a wide hiss. scripts/minigames-check.js
 * holds it to them (drivesound). */
const VOICED = 7;
const choirOf = (ctx) => kept(ctx, 'choir', () => {
  const m = 2176;
  const n = m * STEP;
  const buf = ctx.createBuffer(1, n, RUBBER);
  const d = buf.getChannelData(0);
  const rnd = dice(8123);
  const all = wander(m, 23, rnd);
  for (let v = 0; v < VOICED; v += 1) {
    const at = 1 + 0.19 * ((v + 0.5) / VOICED - 0.5) + 0.012 * rnd();
    const slow = wander(m, 13 + v * 2, rnd);
    const fast = wander(m, 150 + v * 11, rnd);
    const loud = wander(m, 31 + v * 7, rnd);
    const flick = wander(m, 260 + v * 17, rnd);
    /* a whole number of turns, or the loop has a seam */
    const pace = Float64Array.from({ length: m }, (_, i) => (SQUEAL / RUBBER) * (at + 0.03 * all(i) + 0.03 * slow(i) + 0.011 * fast(i)));
    const turns = pace.reduce((a, q) => a + q * STEP, 0);
    const fit = (Math.round(turns) / turns) * 2 * Math.PI;
    const much = (i) => Math.max(0, 0.5 + 0.62 * loud(i) + 0.22 * flick(i));
    let w = 0;
    let level = much(0);
    for (let i = 0, j = 0; i < m; i += 1) {
      const turn = pace[i] * fit;
      const rise = (much((i + 1) % m) - level) / STEP;
      /* one sine and one cosine to thirty two of them */
      const c = 2 * Math.cos(turn);
      let s1 = Math.sin(w);
      let s0 = Math.sin(w - turn);
      let c1 = Math.cos(w);
      let c0 = Math.cos(w - turn);
      for (let q = 0; q < STEP; q += 1, j += 1) {
        level += rise;
        d[j] += level * (s1 + 0.6 * s1 * c1 + 0.13 * (3 * s1 - 4 * s1 * s1 * s1));
        const s2 = c * s1 - s0;
        s0 = s1;
        s1 = s2;
        const c2 = c * c1 - c0;
        c0 = c1;
        c1 = c2;
      }
      w += turn * STEP;
    }
  }
  let top = 0;
  for (let i = 0; i < n; i += 1) {
    top = Math.max(top, Math.abs(d[i]));
  }
  for (let i = 0; i < n; i += 1) {
    /* and where they all come together it is the rubber that gives */
    d[i] = Math.tanh((d[i] / top) * 1.9);
  }
  return buf;
});

/* And rubber that is worn off on the road before that: a grain at a time, some
 * hundred and forty of them a second, no two alike. */
const scrubOf = (ctx) => kept(ctx, 'scrub', () => {
  const m = 1728;
  const n = m * STEP;
  const buf = ctx.createBuffer(1, n, RUBBER);
  const d = buf.getChannelData(0);
  const rnd = dice(9311);
  const much = wander(m, 29, rnd);
  const fade = Math.exp(-1 / (RUBBER * 0.0042));
  let grain = 0;
  let next = 0;
  let low = 0;
  let deep = 0;
  let top = 0;
  for (let i = 0; i < n; i += 1) {
    if (i >= next) {
      grain += 0.45 + 0.55 * Math.abs(rnd());
      next = i + (RUBBER / 140) * (1 + 0.7 * rnd());
    }
    grain *= fade;
    low += (rnd() * (0.25 + grain) - low) * 0.56;
    deep += (low - deep) * 0.04;
    d[i] = low - deep;
    top = Math.max(top, Math.abs(d[i]));
  }
  /* the odd grain that stands over all the rest is pressed down to them: it
   * would be what the whole of it is turned down for */
  for (let i = 0, b = 0; i < n; i += 1) {
    if (i % STEP === 0) {
      b = (3.4 * (0.8 + 0.2 * much(i / STEP))) / top;
    }
    d[i] = Math.tanh(d[i] * b);
  }
  return buf;
});

/* The next thing a car with this voice will want that is not made yet, made:
 * one a call, for a moment when nobody is flying. False when it is all there.
 * `whole` for the one that is driven, which has an idle too. */
export function ready(ctx, name, whole = false) {
  const all = made.get(ctx);
  if (!all || !all.has('noise')) {
    noiseOf(ctx);
    return true;
  }
  const [cry, make] = name.startsWith('gt') ? ['squeal', squealOf] : ['choir', choirOf];
  if (!all.has(cry)) {
    make(ctx);
    return true;
  }
  if (whole && cry === 'squeal' && !all.has('groan')) {
    squealOf(ctx, true);
    return true;
  }
  if (!all.has('scrub')) {
    scrubOf(ctx);
    return true;
  }
  const rpm = LAYERS.slice(whole ? 0 : 1).find((q) => !all.has(`${name}:${q}`));
  if (rpm) {
    loopOf(ctx, name, rpm);
  }
  return Boolean(rpm);
}

/* How much of a tyre's slide is along the road: 1 locked or only spinning, 0
 * across it. Each as far as it is of where a tyre holds best that way. */
const wayOf = (w) => {
  const x = w.slipR * w.slipR;
  const y = w.slipA * w.slipA * 0.7;
  return x > 1e-5 ? x / (x + y) : 0;
};

/* What there is to hear of a car on ./carmodel.js, written into `h`: its
 * engine as it really turns, with the hole of a change up and the blip of a
 * change down that nobody's foot made, and each of its tyres. */
export function heardOf(m, h) {
  const W = m.wheels;
  const going = m.shiftT > 0 && m.shiftTo > 0;
  h.rpm = m.rpm;
  h.load = going && m.shiftTo < m.gear ? Math.max(0.75, m.throttleAt) : m.throttleAt;
  h.boost = m.boost || 0;
  h.blow = m.blow || 0;
  h.cut = m.cut > 0 || (going && m.shiftTo > m.gear && m.gear > 0) ? 1 : 0;
  h.gear = m.gear;
  h.v = m.speed;
  const on = (w) => w.load > 200 && w.kind !== 'grass' && w.kind !== 'gravel';
  const F = W[1].push * (on(W[1]) ? 1 : 0) > W[0].push * (on(W[0]) ? 1 : 0) ? W[1] : W[0];
  const f = on(F);
  const l = on(W[2]);
  const r = on(W[3]);
  h.pushF = f ? F.push : 0;
  h.skidF = f ? F.slide : 0;
  h.pushL = l ? W[2].push : 0;
  h.skidL = l ? W[2].slide : 0;
  h.pushR = r ? W[3].push : 0;
  h.skidR = r ? W[3].slide : 0;
  /* how much of the car is on each, 1 for a quarter of it, and how much of
   * its slide is along the road, locked or spinning, and not across it */
  const rest = (m.spec.mass * 9.81) / 4;
  h.onF = F.load / rest;
  h.onL = W[2].load / rest;
  h.onR = W[3].load / rest;
  h.wayF = wayOf(F);
  h.wayL = wayOf(W[2]);
  h.wayR = wayOf(W[3]);
  /* and off the road: how many of them roll there, how much of that is
   * stones, how fast they are dragged through it, and how much of the car
   * is on a kerb's ribs */
  let turf = 0;
  let stone = 0;
  let tear = 0;
  let ribs = 0;
  for (let i = 0; i < 4; i += 1) {
    const w = W[i];
    if (w.kind === 'grass' || w.kind === 'gravel') {
      const q = Math.min(1.5, w.load / rest) / 4;
      turf += q;
      stone += w.kind === 'gravel' ? q : 0;
      tear += w.slide * q;
    } else if (w.kind === 'kerb') {
      ribs += Math.min(1.5, w.load / rest) / 2;
    }
  }
  h.turf = Math.min(1, turf);
  h.stone = turf > 0 ? stone / turf : 0;
  h.tear = tear;
  h.ribs = Math.min(1, ribs);
  let spin = 0;
  for (let i = 0; i < 4; i += 1) {
    const w = W[i];
    if (on(w)) {
      spin = Math.max(spin, Math.abs(w.omega) * m.spec.tyreR - Math.abs(w.along));
    }
  }
  h.spin = spin;
  /* the brakes let go and taken again: how hard a front wheel is at it */
  h.abs = f && m.speed > 3 ? m.aids.abs * clamp((-Math.min(W[0].slipR, W[1].slipR) - 0.085) / 0.03, 0, 1) : 0;
  return h;
}

export class CarSound {
  constructor(audio, { voice = 'six', lite = false, echo = false, redline = 7800, level = 1, slick = voice.startsWith('gt') } = {}) {
    this.audio = audio;
    this.voiceName = voice;
    this.lite = lite;
    this.echo = echo && !lite;
    this.slick = slick;
    this.redline = redline;
    this.level = level;
    this.nodes = [];
    this.on = false;
    this.wasBlow = 0;
    this.wasGear = 1;
    this.popAt = 0;
    this.top = 0;
    this.swell = 0;
    this.stut = 0;
    /* how much of the grip is gone, for the engine to stand back for, and how
     * far round one bite of the brakes is */
    this.cry = 0;
    this.bite = 0;
    /* how hard each voice of the tyres has been at it lately: what is over
     * that is new, and is the chirp */
    this.lately = [0, 0, 0];
    /* what each knob was last turned to, in the order frame() turns them */
    this.last = new Float64Array(64).fill(NaN);
    this.build();
  }

  build() {
    const A = this.audio;
    const ctx = A && A.ctx;
    if (!ctx || !A.preMaster) {
      return;
    }
    this.ctx = ctx;
    const keep = (n) => {
      this.nodes.push(n);
      return n;
    };
    this.out = keep(ctx.createGain());
    this.out.gain.value = 0;
    this.pan = null;
    /* A filter whose corner moves is worked out again for every sample while
     * it does. For every 128 of them, three milliseconds, is as smooth to an
     * ear, and it is most of what these cost. */
    const filter = (type, hz) => {
      const f = keep(ctx.createBiquadFilter());
      f.type = type;
      f.frequency.value = hz;
      f.frequency.automationRate = 'k-rate';
      return f;
    };
    if (this.lite) {
      /* what the air leaves of it by the time it is here */
      this.air = filter('lowpass', 12000);
      this.air.Q.value = 0;
      this.out.connect(this.air);
      if (ctx.createStereoPanner) {
        this.pan = keep(ctx.createStereoPanner());
        this.air.connect(this.pan);
        this.pan.connect(A.preMaster);
      } else {
        this.air.connect(A.preMaster);
      }
    } else {
      this.out.connect(A.preMaster);
    }
    /* what a wall hears of the car: the engine, the tyres and the bangs, and
     * not the wind in the driver's ears */
    this.loud = this.out;
    if (this.echo) {
      this.loud = keep(ctx.createGain());
      this.loud.connect(this.out);
      const side = (x) => {
        const late = keep(ctx.createDelay(0.2));
        late.delayTime.value = 0.03;
        const dull = filter('lowpass', 3400);
        const g = keep(ctx.createGain());
        g.gain.value = 0;
        this.loud.connect(late);
        late.connect(dull);
        dull.connect(g);
        if (ctx.createStereoPanner) {
          const pan = keep(ctx.createStereoPanner());
          pan.pan.value = x;
          g.connect(pan);
          pan.connect(this.out);
        } else {
          g.connect(this.out);
        }
        return { late, g };
      };
      this.walls = [side(-0.85), side(0.85)];
      /* the roof: two ways round, no multiple of one another, each into
       * itself again */
      this.roof = keep(ctx.createGain());
      this.roof.gain.value = 0;
      const low = filter('lowpass', 1900);
      this.loud.connect(this.roof);
      this.roof.connect(low);
      for (const s of [0.041, 0.067]) {
        const late = keep(ctx.createDelay(0.2));
        late.delayTime.value = s;
        const again = keep(ctx.createGain());
        again.gain.value = 0.58;
        low.connect(late);
        late.connect(again);
        again.connect(late);
        late.connect(this.out);
      }
    }
    /* the engine: three loops into one filter and one soft clip */
    this.tone = filter('lowpass', 900);
    this.tone.Q.value = 0.8;
    const clip = keep(ctx.createWaveShaper());
    const curve = new Float32Array(257);
    for (let i = 0; i < 257; i += 1) {
      const x = (i - 128) / 128;
      curve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2);
    }
    clip.curve = curve;
    this.engine = keep(ctx.createGain());
    this.engine.gain.value = 0;
    this.tone.connect(clip);
    clip.connect(this.engine);
    this.engine.connect(this.loud);
    this.loops = (this.lite ? LAYERS.slice(1) : LAYERS).map((rpm) => {
      const src = keep(ctx.createBufferSource());
      src.buffer = loopOf(ctx, this.voiceName, rpm);
      src.loop = true;
      const g = keep(ctx.createGain());
      g.gain.value = 0;
      src.connect(g);
      g.connect(this.tone);
      src.start();
      return { src, g, rpm };
    });
    const buf = noiseOf(ctx);
    this.noise = buf;
    const run = (rate, what = buf) => {
      const n = keep(ctx.createBufferSource());
      n.buffer = what;
      n.loop = true;
      n.playbackRate.value = rate;
      n.start();
      return n;
    };
    /* what is only air shares one run of noise, through a filter each: who
     * hears the wind in the gravel? */
    const air = run(0.7);
    const voice = (type, hz, q, n = air, into = this.out) => {
      const f = filter(type, hz);
      f.Q.value = q;
      const g = keep(ctx.createGain());
      g.gain.value = 0;
      n.connect(f);
      f.connect(g);
      g.connect(into);
      return { f, g };
    };
    /* the tyres: the front pair, the left back one and the right, through
     * one filter, or all four as one for a car that is only heard going by;
     * the grit; and the road */
    this.dull = filter('lowpass', 5200);
    this.dull.connect(this.loud);
    let into = this.dull;
    if (this.slick && !this.lite) {
      const [k, most] = EDGE.press;
      into = keep(ctx.createWaveShaper());
      into.curve = Float32Array.from({ length: 257 }, (_, i) => most * (this.voiceName === 'gt6t' ? EDGE.six : 1) * Math.tanh((k * (i - 128)) / 128));
      into.connect(this.dull);
    }
    const squeal = this.slick ? squealOf(ctx) : choirOf(ctx);
    const front = this.slick && !this.lite ? squealOf(ctx, true) : squeal;
    this.squeals = (this.lite ? [0] : [0, 0.97, 1.93]).map((from) => {
      const src = keep(ctx.createBufferSource());
      src.buffer = from || this.lite ? squeal : front;
      src.loop = true;
      const g = keep(ctx.createGain());
      g.gain.value = 0;
      src.connect(g);
      g.connect(into);
      src.start(0, from);
      return { src, g };
    });
    this.scrub = voice('bandpass', 700, this.slick ? 0.5 : 0.8, run(1, scrubOf(ctx)), this.slick ? this.out : this.dull);
    this.wash = voice('bandpass', 520, 0.6);
    if (!this.lite) {
      const hiss = run(1.2);
      this.wind = voice('lowpass', 500, 0.4);
      this.whistle = voice('bandpass', 5200, 24, hiss);
      this.gravel = voice('lowpass', 700, 0.7);
      this.scrape = voice('highpass', 1500, 0.8, hiss);
      this.crowd = voice('bandpass', 760, 1.2);
      /* a tyre over the ribs of a kerb: as many a second as it crosses */
      this.ribs = keep(ctx.createOscillator());
      this.ribs.type = 'sawtooth';
      const box = filter('lowpass', 520);
      this.ribsG = keep(ctx.createGain());
      this.ribsG.gain.value = 0;
      this.ribs.connect(box);
      box.connect(this.ribsG);
      this.ribsG.connect(this.out);
      this.ribs.start();
      this.whine = keep(ctx.createOscillator());
      this.whine.type = 'triangle';
      this.whineG = keep(ctx.createGain());
      this.whineG.gain.value = 0;
      this.whine.connect(this.whineG);
      this.whineG.connect(this.out);
      this.whine.start();
    }
    this.on = true;
  }

  /* One short shot of filtered noise. */
  shot(hz, q, level, ms, type = 'bandpass', after = 0) {
    if (!this.on || this.ctx.state !== 'running') {
      return;
    }
    const c = this.ctx;
    const t = c.currentTime + after;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    n.connect(f);
    f.connect(g);
    g.connect(this.loud);
    this.seedAt = ((this.seedAt || 0) + 0.137) % 1.7;
    n.start(t, this.seedAt, ms / 1000 + 0.02);
    n.onended = () => {
      n.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }

  tone1(type, a, b, level, ms) {
    if (!this.on || this.ctx.state !== 'running') {
      return;
    }
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + ms / 1000);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g);
    g.connect(this.out);
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }

  /*
   * Once a frame. `h`, what is heard: { rpm, load 0 to 1, boost, blow, cut,
   * gear, v m/s, loose 0 to 1, scrape 0 to 1, crowd 0 to 1, kerb 0 to 1,
   * inside 0 to 1: heard from the seat, with `echo` wallL, wallR how far off
   * the wall on each side is, m, and roof 0 to 1 }, the tyres: { pushF, skidF, pushL, skidL,
   * pushR, skidR, the `push` and the `slide` of the wheels, m/s, spin how much
   * faster than the road one turns, m/s, and what heardOf adds to those: onF,
   * wayF and the like, turf, stone, tear, ribs }, and for a lite one { near 0 to 1, side
   * -1 to 1, closing m/s, d how far off it is, m }. Whoever has no wheels to read gives howl, m/s of
   * rubber over the road, for all of them.
   */
  frame(dtMs, h, quiet) {
    if (!this.on) {
      this.build();
      if (!this.on) {
        return;
      }
    }
    const A = this.audio;
    if (this.ctx.state !== 'running') {
      return;
    }
    const t = this.ctx.currentTime;
    const fx = A.enabled ? A.mix.effects : 0;
    /* a knob that is where it is wanted, to half a hundredth, is left alone:
     * that is a twentieth of a decibel, and each turn of one is a message to
     * the sound's own thread. A note is held closer, to under four cents. */
    const { last } = this;
    let k = 0;
    /* and one that is asked for seldom takes most of the time till the next
     * asking to get there, or a car going by is a staircase */
    const least = this.lite ? dtMs * 0.0007 : 0;
    const to = (p, v, tau = 0.03, off = 0.006) => {
      const was = last[k];
      if (!(Math.abs(v - was) <= Math.abs(was) * off)) {
        last[k] = v;
        p.setTargetAtTime(v, t, tau > least ? tau : least);
      }
      k += 1;
    };
    /* a note and how loud it is; one that is silent and stays it is let be */
    const sing = (p, hz, slow, g, v, tau) => {
      if (v === 0 && last[k + 1] === 0) {
        k += 2;
        return;
      }
      to(p, hz, slow);
      to(g.gain, v, tau);
    };
    const near = this.lite ? h.near : 1;
    to(this.out.gain, quiet ? 0 : fx * this.level * near, 0.04);
    if (quiet) {
      return;
    }
    /* (`slow` under 1 is time that has been slowed: every note goes down) */
    const bend = (this.lite ? clamp(1 + (h.closing || 0) / 340, 0.85, 1.18) : 1) * (h.slow || 1);
    const rpm = Math.max(600, h.rpm);
    let sum = 0;
    const L = this.loops;
    const w = [];
    for (let i = 0; i < L.length; i += 1) {
      const lo = i ? L[i - 1].rpm : 0;
      const hi = i < L.length - 1 ? L[i + 1].rpm : 1e9;
      const u = rpm < L[i].rpm ? (i ? clamp((rpm - lo) / (L[i].rpm - lo), 0, 1) : 1) : (hi > 1e8 ? 1 : clamp((hi - rpm) / (hi - L[i].rpm), 0, 1));
      w.push(u);
      sum += u * u;
    }
    const norm = 1 / Math.sqrt(sum || 1);
    for (let i = 0; i < L.length; i += 1) {
      if (w[i] === 0 && last[k + 1] === 0) {
        /* silent and staying it: its note is nobody's business */
        k += 2;
        continue;
      }
      to(L[i].src.playbackRate, (rpm / L[i].rpm) * bend, 0.018, 0.002);
      to(L[i].g.gain, w[i] * norm * (0.6 + 0.7 * h.load), 0.025);
    }
    const r = clamp(rpm / this.redline, 0, 1);
    /* from the seat there is a bulkhead between, and the gears are under it */
    const inside = h.inside || 0;
    to(this.tone.frequency, (620 + 1500 * r + h.load * (1200 + 4000 * r)) * (1 - 0.22 * inside) * (h.slow || 1), 0.03);
    /* the limiter: the spark cut, heard as holes in the note, and the bark
     * of it coming back on what fuel went by */
    this.stut = h.cut > 0 ? 1 : this.stut * 0.5;
    to(this.engine.gain, (0.24 + 0.22 * h.load + 0.12 * r) * (h.cut > 0 ? 0.22 : 1 + 0.35 * this.stut * h.load) * (1 - EDGE.under * this.cry), 0.008);

    /* The tyres. Their own numbers, or the one for all of them made into
     * those: a slide of so many metres a second is a tyre so far gone. */
    const one = h.pushL === undefined;
    const slid = one ? Math.max(0, h.howl - 1.6) : 0;
    const gone = slid > 0 ? 0.95 + slid / 6 : 0;
    /* and from a way off the engine is what is left of a race car. A car that
     * goes by sideways is its tyres: over the engine by ten decibels and more
     * beside the road, and no less of it than the engine from a field away */
    const firm = (1 - 0.85 * (h.loose || 0)) * (this.slick ? 0.35 + 0.65 * Math.min(1, near * 1.6) : 0.7 + 0.3 * Math.min(1, near * 1.6));
    /* on the spot it is all smoke and grit, and hardly a note */
    const burn = clamp((h.spin || 0) / 6, 0, 1) * clamp(1 - h.v / 9, 0, 1);
    const [of, most] = this.slick ? WORK.slick : WORK.road;
    let grit = 0;
    let low = 1;
    let fast = 0;
    const sq = this.squeals;
    let cry = 0;
    /* the brakes at the edge: the tyre bitten, let go, and bitten */
    this.bite = h.abs > 0 && this.slick ? (this.bite + (dtMs * CHATTER) / 1000) % 1 : 0;
    const bit = this.bite > 0.55 ? 1 - 0.85 * h.abs : 1;
    for (let i = 0; i < 3; i += 1) {
      const push = one ? (i ? gone : 0) : (i === 0 ? h.pushF : (i === 1 ? h.pushL : h.pushR));
      const skid = one ? slid : (i === 0 ? h.skidF : (i === 1 ? h.skidL : h.skidR));
      /* at a crawl every tyre is over its angles, and says nothing */
      const real = clamp((skid - 0.35) / 1.3, 0, 1);
      fast = Math.max(fast, real * push > 0.8 ? skid : 0);
      const load = one ? 1 : (i === 0 ? h.onF : (i === 1 ? h.onL : h.onR)) ?? 1;
      const way = one ? 0 : (i === 0 ? h.wayF : (i === 1 ? h.wayL : h.wayR)) ?? 0;
      /* how loud: what the slide costs the road, which is how hard the tyre is
       * pressed on it by how fast it goes over. By the grip that was gone
       * alone it was a switch: all there a little past the edge, and not a
       * decibel more for a tyre that was dragged or thrown or locked. */
      const work = Math.min(most, Math.sqrt(Math.min(load, 2.2) * Math.max(0, skid) * of));
      const rub = clamp((push - 0.5) / 0.8, 0, 1) * real * (0.35 + 0.65 * Math.min(1, work)) * (i || one ? GRIT.back : GRIT.front * bit);
      if (rub > grit) {
        grit = rub;
        low = i || one ? 1 : GRIT.low + (1.25 - GRIT.low) * way;
      }
      const gate = clamp(this.slick ? (push - EDGE.from) / EDGE.all : (push - 0.86) / 0.75, 0, 1);
      const much = gate * work * real * (i ? 1 - 0.38 * burn : 1);
      cry = Math.max(cry, much);
      if (this.lite) {
        if (!i || much > this.much) {
          this.much = much;
          this.load = load;
          this.way = way;
          this.fore = i === 0;
        }
        if (i < 2) {
          continue;
        }
      }
      const q = this.lite ? this.much : much;
      const v = this.lite ? 0 : i;
      const fore = this.lite ? this.fore : i === 0;
      const along = this.lite ? this.way : way;
      /* under more of the car the blocks of the tread are slower to let go */
      const deep = clamp(1 - 0.13 * Math.log2(Math.max(0.25, this.lite ? this.load : load)), 0.86, 1.2);
      const fresh = Math.max(0, q - this.lately[v]);
      this.lately[v] += (q - this.lately[v]) * (1 - Math.exp(-dtMs / (this.slick ? 170 : 240)));
      if (q === 0 && last[k + 1] === 0) {
        k += 2;
        continue;
      }
      /* a slide is seconds long, and no two breaths of it the same */
      const sway = 1 + (this.slick ? 0.022 : 0.05) * Math.sin(t * (this.slick ? 2.3 + v * 0.9 : 1.1 + v * 0.7) + v * 2) + 0.016 * Math.sin(t * (7.1 + v * 1.7));
      const down = clamp(this.lite ? fast / 16 : skid / 16, 0, 1) * (1 - 0.7 * along);
      const from = fore ? (one ? 1 : NOTE.front) : NOTE.back + 0.075 * (v ? v - 1 : 0);
      /* a tyre that is locked or let spin is not a slide that begins: it is
       * there at once, high, and comes down on to its note */
      to(sq[v].src.playbackRate, from * deep * (1 + NOTE.along * along) * (this.slick ? 1.1 - 0.36 * down : 1.36 - 0.32 * down) * (1 + ((this.slick ? 0.16 : 0.34) + 0.3 * along) * Math.min(1, fresh)) * sway * bend, 0.03, 0.002);
      to(sq[v].g.gain, SQ * (this.slick ? EDGE.level * bit : (this.lite ? 1.75 : 0.88)) * q * (1 + (0.8 + 0.8 * along) * Math.min(1, fresh)) * firm * (1 + (this.slick ? 0.05 : -0.25) * down) * (v ? 0.8 : 1), 0.022);
    }
    this.cry = this.slick && !this.lite ? this.cry + (cry - this.cry) * (1 - Math.exp(-dtMs / 90)) : 0;
    to(this.dull.frequency, (this.slick ? 5600 : 4600) - 2900 * clamp(fast / 18, 0, 1), 0.06);
    grit = Math.max(grit, clamp((h.spin || 0) / 11, 0, 1)) * firm;
    sing(this.scrub.f.frequency, (460 + 46 * Math.min(fast, 16) + 6 * h.v) * (this.slick ? 1.9 : 1) * low, 0.05, this.scrub.g, SC * (this.slick ? 1.35 : 0.5) * grit, 0.035);
    if (this.lite) {
      /* HOW FAR OFF IT IS is more than how loud. In fifteen passes recorded at
       * a circuit, sixteen at another and six at a third the top went first:
       * three seconds off, eight thousand Hz was down by thirty decibels and
       * more and two hundred by no more than fifteen, and the last half second
       * before the car is there is the air it tears and its tyres, all of it
       * at once. With one knob for the whole of it a car far off was a near one
       * played quietly. */
      const here = h.d === undefined ? clamp(h.near, 0, 1) : 1 / (1 + (h.d / 22) ** 1.2);
      const by = here * here;
      to(this.air.frequency, 2300 + 6000 * here ** 1.2, 0.05);
      to(this.wash.f.frequency, 300 + 11 * h.v + 700 * by, 0.05);
      to(this.wash.g.gain, (0.032 + 0.0054 * h.v) * (1 + 1.6 * by), 0.05);
      if (this.pan) {
        to(this.pan.pan, clamp(h.side || 0, -0.9, 0.9), 0.05);
      }
      this.crack(dtMs, h, near);
      return;
    }
    to(this.wash.f.frequency, 300 + 11 * h.v, 0.06);
    to(this.wash.g.gain, (0.032 + 0.0054 * h.v) * (1 + 0.25 * inside), 0.06);
    const u = clamp(h.v / 45, 0, 1);
    to(this.wind.f.frequency, 260 + 1500 * u, 0.1);
    to(this.wind.g.gain, 0.34 * u * u * (1 - 0.35 * inside) * (A.mix.wind > 0 ? 0.35 + A.mix.wind : 0), 0.1);
    sing(this.whistle.f.frequency, 3600 + 5200 * (h.boost || 0) * r, 0.05, this.whistle.g, 0.5 * (h.boost || 0) * (h.boost || 0) * h.load, 0.06);
    /* Off the road a tyre has no note: grass is a soft rumble to roll on and a
     * rip to be dragged over, and stones rattle, and are thrown. Whoever only
     * says how much of the car is there has it rolling. */
    const turf = h.turf ?? (h.loose || 0);
    const stone = h.stone || 0;
    const tear = Math.min(1, (h.tear || 0) / 11);
    sing(this.gravel.f.frequency, 430 + 900 * tear + stone * (900 + 1500 * tear), 0.05, this.gravel.g, turf * clamp(h.v / 14, 0, 1) * (0.95 + 0.6 * tear) * (1 - 0.35 * stone), 0.05);
    to(this.scrape.g.gain, 0.55 * (h.scrape || 0), 0.02);
    sing(this.ribs.frequency, 18 + h.v * 2.5, 0.02, this.ribsG, 0.52 * (h.kerb ?? (h.ribs || 0) * clamp(h.v / 40, 0.2, 1)), 0.02);
    to(this.whine.frequency, 40 + h.v * 46, 0.03);
    to(this.whineG.gain, (0.012 + 0.026 * inside) * clamp(h.v / 12, 0, 1) * (0.4 + 0.6 * h.load), 0.05);
    this.swell = Math.max(0, this.swell - dtMs / 2600);
    to(this.crowd.g.gain, 0.5 * clamp((h.crowd || 0) * 0.5 + this.swell * 0.8, 0, 1) * (1 + 0.2 * Math.sin(t * 5.3)), 0.15);

    if (this.echo) {
      /* there and back at the speed of sound; one a car's width off is
       * nearly half of what the car is, and one over ten metres off is nothing */
      for (let i = 0; i < 2; i += 1) {
        const far = i ? h.wallR : h.wallL;
        const much = far > 0 ? clamp(1.08 - far / 10, 0, 1) : 0;
        if (much === 0 && last[k + 1] === 0) {
          k += 2;
        } else {
          to(this.walls[i].late.delayTime, 0.004 + (2 * clamp(far || 10, 1, 12)) / 343, 0.05);
          to(this.walls[i].g.gain, 0.55 * much * Math.sqrt(much) * (1 - 0.2 * inside), 0.05);
        }
      }
      to(this.roof.gain, 0.34 * (h.roof || 0), 0.05);
    }

    /* the throttle shut on a full turbo: a flutter that dies away */
    if (h.blow > 0.4 && this.wasBlow <= 0.4) {
      for (let i = 0; i < 6; i += 1) {
        this.shot(2100 - i * 160, 1.6, 0.42 * h.blow * (1 - i / 7), 62, 'bandpass', i * 0.052);
      }
    }
    this.wasBlow = h.blow || 0;
    /* and what fuel is left goes bang in the pipe */
    this.popAt -= dtMs;
    if (h.pop && this.popAt <= 0) {
      this.popAt = 70 + 90 * Math.abs(Math.sin(t * 71));
      this.shot(260, 0.8, 0.85, 70, 'lowpass');
      this.shot(1500, 0.8, 0.28, 34);
    }
    if (h.gear !== this.wasGear) {
      /* up on full power the spark comes back all at once */
      const bang = h.gear > this.wasGear && h.load > 0.5 && this.slick;
      this.wasGear = h.gear;
      this.shot(420, 1.2, 0.5, 46);
      this.shot(2600, 2, 0.16, 24);
      if (bang) {
        this.shot(210, 0.8, 1.1, 80, 'lowpass', 0.012);
        this.shot(1250, 0.7, 0.55, 42, 'bandpass', 0.012);
      }
    }
  }

  /* Another race car's gearbox and its pipe. One more gear on full power is a
   * crack, which carries further than any note it has, and off the power at
   * high revs what fuel is left goes bang, in ones and twos. Nobody says which
   * gear it is in, so the gear is read from the revs: down by a tenth of them
   * all at once and still on the power. */
  crack(dtMs, h, near) {
    if (!this.slick || near < 0.1) {
      this.top = 0;
      return;
    }
    const at = clamp(h.rpm / this.redline, 0, 1);
    this.top = Math.max(at, this.top * Math.exp(-dtMs / 1400));
    this.popAt -= dtMs;
    if (h.load > 0.5) {
      if (at < this.top - 0.1) {
        this.top = at;
        this.shot(210, 0.8, 1.1, 80, 'lowpass');
        this.shot(1250, 0.7, 0.8, 42, 'bandpass');
      }
      this.popAt = Math.min(this.popAt, 60);
    } else if (h.load < 0.05 && at > 0.6 && this.popAt <= 0) {
      const odd = Math.abs(Math.sin(this.audio.ctx.currentTime * 71));
      this.popAt = 90 + 420 * odd * odd;
      this.shot(260, 0.8, 0.9, 70, 'lowpass');
      this.shot(1500, 0.8, 0.45, 34, 'bandpass');
    }
  }

  cheer(big) {
    this.swell = Math.max(this.swell, big ? 1.7 : 0.8);
  }

  event(kind, hard = 0.5) {
    if (kind === 'hit') {
      this.tone1('sine', 95, 40, 0.5 + 0.5 * hard, 240);
      this.shot(700, 0.5, 0.5 + 0.5 * hard, 220, 'lowpass');
      this.shot(2700, 2.4, 0.4 * hard, 200);
    } else if (kind === 'post') {
      this.shot(480, 2, 0.5, 90);
    } else if (kind === 'go') {
      this.tone1('square', 1180, 1180, 0.1, 340);
    } else if (kind === 'count') {
      this.tone1('square', 590, 590, 0.09, 150);
    } else if (kind === 'good') {
      this.tone1('triangle', 880, 1320, 0.16, 160);
    } else if (kind === 'link') {
      this.tone1('triangle', 660, 990, 0.12, 110);
    } else if (kind === 'bank') {
      this.tone1('triangle', 1320, 1760, 0.16, 220);
    } else if (kind === 'lose') {
      this.tone1('sawtooth', 220, 90, 0.12, 320);
    }
  }

  /* Down first and then off, or an engine that is cut dead is a click. */
  dispose() {
    const nodes = this.nodes.splice(0);
    const off = () => {
      for (const n of nodes) {
        try {
          if (n.stop) {
            n.stop();
          }
          n.disconnect();
        } catch (e) {
          /* already stopped */
        }
      }
    };
    const heard = this.on && this.ctx.state === 'running';
    this.on = false;
    if (!heard) {
      off();
      return;
    }
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025);
    setTimeout(off, 170);
  }
}
