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
 * THE TYRES are how fast the rubber slides over the road (each wheel's own
 * `slide` from the model): a howl whose note falls as the slide gets faster,
 * over the wash of the road. So a drift is heard before it is seen, and a car
 * that has let go sounds like it.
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

/* The next thing a car with this voice will want that is not made yet, made:
 * one a call, for a moment when nobody is flying. False when it is all there. */
export function ready(ctx, name) {
  const all = made.get(ctx);
  if (!all || !all.has('noise')) {
    noiseOf(ctx);
    return true;
  }
  const rpm = LAYERS.slice(1).find((q) => !all.has(`${name}:${q}`));
  if (rpm) {
    loopOf(ctx, name, rpm);
  }
  return Boolean(rpm);
}

export class CarSound {
  constructor(audio, { voice = 'six', lite = false, redline = 7800, level = 1 } = {}) {
    this.audio = audio;
    this.voiceName = voice;
    this.lite = lite;
    this.redline = redline;
    this.level = level;
    this.nodes = [];
    this.on = false;
    this.wasBlow = 0;
    this.wasGear = 1;
    this.popAt = 0;
    this.swell = 0;
    this.stut = 0;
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
    if (this.lite && ctx.createStereoPanner) {
      this.pan = keep(ctx.createStereoPanner());
      this.out.connect(this.pan);
      this.pan.connect(A.preMaster);
    } else {
      this.out.connect(A.preMaster);
    }
    /* the engine: three loops into one filter and one soft clip */
    this.tone = keep(ctx.createBiquadFilter());
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 900;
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
    this.engine.connect(this.out);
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
    const voice = (type, hz, q, rate) => {
      const f = keep(ctx.createBiquadFilter());
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      const g = keep(ctx.createGain());
      g.gain.value = 0;
      const n = keep(ctx.createBufferSource());
      n.buffer = buf;
      n.loop = true;
      n.playbackRate.value = rate;
      n.start();
      n.connect(f);
      f.connect(g);
      g.connect(this.out);
      return { f, g };
    };
    /* the tyres: two howls a third apart, and the wash */
    this.howl = voice('bandpass', 950, 16, 1);
    this.howl2 = this.lite ? null : voice('bandpass', 1190, 20, 0.83);
    this.wash = voice('bandpass', 520, 0.6, 0.9);
    if (!this.lite) {
      this.wind = voice('lowpass', 500, 0.4, 0.7);
      this.whistle = voice('bandpass', 5200, 24, 1.2);
      this.gravel = voice('lowpass', 700, 0.7, 0.45);
      this.scrape = voice('highpass', 1500, 0.8, 1.3);
      this.crowd = voice('bandpass', 760, 1.2, 0.6);
      /* a tyre over the ribs of a kerb: as many a second as it crosses */
      this.ribs = keep(ctx.createOscillator());
      this.ribs.type = 'sawtooth';
      const box = keep(ctx.createBiquadFilter());
      box.type = 'lowpass';
      box.frequency.value = 520;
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
    g.connect(this.out);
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
   * gear, v m/s, howl m/s of rubber over road, loose 0 to 1, scrape 0 to 1,
   * crowd 0 to 1, kerb 0 to 1 }, and for a lite one { near 0 to 1, side -1 to 1, closing
   * m/s }.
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
    /* a knob that is where it is wanted, to a fifth of a hundredth, is left
     * alone: that is under four cents, and each turn of one is a message to
     * the sound's own thread */
    const { last } = this;
    let k = 0;
    /* and one that is asked for seldom takes most of the time till the next
     * asking to get there, or a car going by is a staircase */
    const least = this.lite ? dtMs * 0.0007 : 0;
    const to = (p, v, tau = 0.03) => {
      const was = last[k];
      if (!(Math.abs(v - was) <= Math.abs(was) * 0.002)) {
        last[k] = v;
        p.setTargetAtTime(v, t, tau > least ? tau : least);
      }
      k += 1;
    };
    const near = this.lite ? h.near : 1;
    to(this.out.gain, quiet ? 0 : fx * this.level * near, 0.04);
    if (quiet) {
      return;
    }
    const bend = this.lite ? clamp(1 + (h.closing || 0) / 340, 0.85, 1.18) : 1;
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
      to(L[i].src.playbackRate, (rpm / L[i].rpm) * bend, 0.018);
      to(L[i].g.gain, w[i] * norm * (0.5 + 0.8 * h.load), 0.025);
    }
    const r = clamp(rpm / this.redline, 0, 1);
    to(this.tone.frequency, 420 + 900 * r + h.load * (1400 + 4600 * r), 0.03);
    /* the limiter: the spark cut, heard as holes in the note, and the bark
     * of it coming back on what fuel went by */
    this.stut = h.cut > 0 ? 1 : this.stut * 0.5;
    to(this.engine.gain, (0.16 + 0.3 * h.load + 0.12 * r) * (h.cut > 0 ? 0.22 : 1 + 0.35 * this.stut * h.load), 0.008);

    const slide = clamp((h.howl - 1.6) / 9, 0, 1);
    const wob = 1 + 0.05 * Math.sin(t * 23) + 0.04 * Math.sin(t * 37.7);
    if (slide === 0 && last[k + 1] === 0) {
      k += 1;
    } else {
      to(this.howl.f.frequency, (1130 - 330 * slide) * wob * bend, 0.03);
    }
    to(this.howl.g.gain, 1.55 * slide * (1 - 0.8 * (h.loose || 0)) * (0.75 + 0.25 * wob), 0.05);
    to(this.wash.f.frequency, 380 + 30 * h.v + 260 * slide, 0.06);
    to(this.wash.g.gain, 0.05 + 0.012 * h.v + 0.34 * slide, 0.06);
    if (this.lite) {
      if (this.pan) {
        to(this.pan.pan, clamp(h.side || 0, -0.9, 0.9), 0.05);
      }
      return;
    }
    to(this.howl2.f.frequency, (1420 - 390 * slide) * (2 - wob), 0.03);
    to(this.howl2.g.gain, 0.85 * slide * slide * (1 - (h.loose || 0)), 0.06);
    const u = clamp(h.v / 45, 0, 1);
    to(this.wind.f.frequency, 260 + 1500 * u, 0.1);
    to(this.wind.g.gain, 0.42 * u * u * (A.mix.wind > 0 ? 0.35 + A.mix.wind : 0), 0.1);
    to(this.whistle.f.frequency, 3600 + 5200 * (h.boost || 0) * r, 0.05);
    to(this.whistle.g.gain, 0.5 * (h.boost || 0) * (h.boost || 0) * h.load, 0.06);
    to(this.gravel.g.gain, 1.1 * (h.loose || 0) * clamp(h.v / 14, 0, 1), 0.05);
    to(this.scrape.g.gain, 0.55 * (h.scrape || 0), 0.02);
    to(this.ribs.frequency, 18 + h.v * 2.5, 0.02);
    to(this.ribsG.gain, 0.34 * (h.kerb || 0), 0.02);
    to(this.whine.frequency, 40 + h.v * 46, 0.03);
    to(this.whineG.gain, 0.012 * clamp(h.v / 12, 0, 1) * (0.4 + 0.6 * h.load), 0.05);
    this.swell = Math.max(0, this.swell - dtMs / 2600);
    to(this.crowd.g.gain, 0.5 * clamp((h.crowd || 0) * 0.5 + this.swell * 0.8, 0, 1) * (1 + 0.2 * Math.sin(t * 5.3)), 0.15);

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
      this.wasGear = h.gear;
      this.shot(420, 1.2, 0.5, 46);
      this.shot(2600, 2, 0.16, 24);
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
