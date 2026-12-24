/*
 * surfsound.js: what a big wave sounds like, from on it and from a quad over
 * it. THE WAVE IS THE LOUDEST THING THERE IS: the weight of it, the roar of
 * the water that has come down, and each stretch of lip as it lands, one after
 * another along the line. The board's own hiss and slap, the wind and the crowd are
 * under that. Inside a barrel the top goes off it and a hollow note comes up.
 * Everything is noise through a filter, made here: no recording.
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

import { RideSound } from './ridesound.js';

const TALL = 1.02;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (n) => {
  const v = Math.sin(n * 91.345) * 47453.5453;
  return v - Math.floor(v);
};
/* How long a stretch of lip comes down in one piece, metres. */
const PIECE = 9;
/*
 * The sea has its own noise: longer than an ear can follow round, and each
 * sample leaning on the last, which is where the weight of it is. Made once a
 * page, because it is some milliseconds of sums.
 */
const made = new WeakMap();
function seaNoise(ctx) {
  let long = made.get(ctx);
  if (long) {
    return long;
  }
  long = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 9), ctx.sampleRate);
  const D = long.getChannelData(0);
  let low = 0;
  let seed = 20261;
  for (let i = 0; i < D.length; i += 1) {
    seed = (seed * 16807) % 2147483647;
    const w = seed / 1073741824 - 1;
    low += (w - low) * 0.09;
    D[i] = low * 1.7 + w * 0.22;
  }
  /* and its end runs into its beginning, or there is a tick in it */
  const m = Math.floor(ctx.sampleRate * 0.25);
  for (let i = 0; i < m; i += 1) {
    const u = i / m;
    D[D.length - m + i] = D[D.length - m + i] * (1 - u) + D[i] * u;
  }
  made.set(ctx, long);
  return long;
}
/* The whole sea, beside a quad and the other games: scripts/loud-check.js. */
const LOUD = 0.8;

/*
 * WHERE THE NOISE IS: the place on the line where the lip is landing this
 * moment, of whichever wave is the loudest from (x, y, z), into `out`: near
 * (0 to 1), side (-1 to 1, by the lens's own right, rx and rz), behind (0 to
 * 1, how much of the wave stands between), and piece, a number that changes
 * as each stretch of lip lands, with how hard that one did.
 */
export function whereSea(brk, t, x, y, z, rx, rz, out) {
  const B = brk.raw;
  const now = Math.floor(t / B.period);
  out.near = 0;
  out.side = 0;
  out.behind = 0;
  out.piece = -1;
  out.hard = 0;
  let best = 0;
  for (let k = now - 2; k <= now; k += 1) {
    const at = t - B.fall;
    if (B.timeOf(k, at) <= 0) {
      continue;
    }
    const lz = B.peelZ(k, at);
    /* read at once: lineAt answers in one array of its own */
    const h = B.lineAt(k, lz)[1];
    const crest = B.crestX(k, t) - B.bow(lz);
    const dx = crest + 0.5 * h - x;
    const dz = lz * brk.dir - z;
    const d = Math.sqrt(dx * dx + 0.25 * y * y + dz * dz);
    const near = clamp(h / 5, 0, 1) / (1 + (Math.max(0, d - 0.6 * h) / (16 + h)) ** 1.6);
    if (near > best) {
      best = near;
      out.near = near;
      out.side = clamp((dx * rx + dz * rz) / (d + 0.01), -1, 1);
      out.behind = clamp((crest - x) / (0.6 * h + 1), 0, 1) * clamp((h * TALL - y) / (0.4 * h + 1) + 0.6, 0, 1);
      const n = Math.floor(lz / PIECE);
      out.piece = k * 1000 + n;
      out.hard = 0.45 + 0.55 * hash(n + k * 3.7);
    }
  }
  return out;
}

export class SurfSound extends RideSound {
  build() {
    super.build();
    if (!this.on) {
      return;
    }
    /* a bike's voices, which nothing here ever asks for, are not worked out */
    for (const v of [this.tyre, this.brake, this.scrape]) {
      v.g.disconnect();
    }
    this.out.disconnect(this.echo);
    const long = seaNoise(this.ctx);
    this.long = long;
    this.pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (this.pan) {
      this.pan.connect(this.out);
      this.nodes.push(this.pan);
    }
    const V = (type, hz, q, sea) => {
      const c = this.ctx;
      const n = c.createBufferSource();
      n.buffer = sea ? long : this.noise;
      n.loop = true;
      n.playbackRate.value = sea ? 0.8 + (hz % 7) * 0.05 : 0.55 + (hz % 7) * 0.07;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      n.connect(f);
      f.connect(g);
      g.connect(sea && this.pan ? this.pan : this.out);
      n.start(0, (hz % 13) * 0.11);
      this.nodes.push(n, f, g);
      return { f, g };
    };
    this.deep = V('lowpass', 92, 0.7, true);
    this.roar = V('lowpass', 330, 0.4, true);
    this.wash = V('bandpass', 860, 0.3, true);
    this.hiss = V('highpass', 2600, 0.5);
    this.hollow = V('bandpass', 132, 5);
    this.said = new Map();
    this.last = -1;
    this.since = 0;
  }

  /*
   * A STRETCH OF LIP LANDS, tons of it at once: a thump under it, a roar that
   * opens in a tenth of a second and takes two to go, darker as it goes, and
   * the spray of it coming down after.
   */
  crash(hard, big, dull) {
    const c = this.ctx;
    const t = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = this.long;
    n.playbackRate.value = 0.85 + 0.3 * hash(t);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0.4;
    f.frequency.setValueAtTime((700 + 1500 * hard) * dull, t);
    f.frequency.exponentialRampToValueAtTime(190, t + 1.9);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(2.1 * hard * big, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 1.2 + 1.1 * hard);
    n.connect(f);
    f.connect(g);
    g.connect(this.pan || this.out);
    n.start(t, 8 * hash(t + 1.3), 2.4);
    n.onended = () => {
      n.disconnect();
      f.disconnect();
      g.disconnect();
    };
    this.thud(62 - 14 * big, 0.55 * hard * hard * big, 420);
  }

  /* A level sent only when it has moved: a stopped audio clock keeps every
   * one it is sent. */
  to(p, v, tau) {
    const was = this.said.get(p);
    if (was !== undefined && Math.abs(was - v) < 0.004 * Math.max(1, Math.abs(v))) {
      return;
    }
    this.said.set(p, v);
    p.setTargetAtTime(v, this.ctx.currentTime, tau);
  }

  /*
   * Once a frame or less often. `r` is { v, near (0 to 1, how near the lip
   * that is landing is), side, behind, piece and hard (whereSea), high (the
   * wave, metres), lean, tube, air, down, crowd }.
   */
  frame(dtMs, r, quiet) {
    if (!this.on) {
      this.build();
      if (!this.on) {
        return;
      }
    }
    if (this.ctx.state !== 'running') {
      return;
    }
    const A = this.audio;
    this.to(this.out.gain, quiet ? 0 : (A.enabled ? A.mix.effects * LOUD : 0), 0.04);
    if (quiet) {
      return;
    }
    /* a wave breathes: two slow swings that never fall together */
    this.sea = (this.sea || 0) + dtMs / 1000;
    const heave = 1 + 0.1 * Math.sin(this.sea * 1.9) + 0.08 * Math.sin(this.sea * 0.83 + 1);
    const big = Math.min(1.15, 0.5 + r.high / 26);
    const dull = 1 - 0.6 * (r.behind || 0);
    if (this.pan) {
      this.to(this.pan.pan, 0.6 * (r.side || 0) * (r.tube ? 0.2 : 1), 0.18);
    }
    const wet = r.air || r.down ? 0 : 1;
    const u = Math.min(1, r.v / 22);
    const t = r.tube ? 1 : 0;
    const loud = r.near * big * heave;
    this.to(this.deep.g.gain, 0.22 + 1.5 * loud, 0.12);
    this.to(this.roar.f.frequency, (210 + 420 * r.near) * dull * (1 - 0.3 * t), 0.12);
    this.to(this.roar.g.gain, 0.22 + 1.05 * loud, 0.1);
    this.to(this.wash.f.frequency, (640 + 900 * r.near) * dull, 0.15);
    this.to(this.wash.g.gain, (0.03 + 0.62 * r.near * loud) * dull * (1 - 0.6 * t), 0.09);
    this.to(this.hollow.g.gain, 1.5 * t, 0.12);
    this.since += dtMs;
    if (r.piece !== this.last) {
      /* no two on top of one another, and none for a light one: a wave that
       * lands like a clock is a machine */
      if (this.last >= 0 && r.piece >= 0 && r.near > 0.12 && this.since > 420 && r.hard > 0.55) {
        this.since = 0;
        this.crash(r.hard * r.near * heave, big, dull * (1 - 0.4 * t));
      }
      this.last = r.piece;
    }
    const lean = Math.abs(r.lean || 0);
    this.to(this.hiss.f.frequency, 2100 + 2600 * u - 900 * lean, 0.05);
    this.to(this.hiss.g.gain, wet * u * (0.05 + 0.27 * lean), 0.03);
    /* and the flat of it on the chop, three or four times a second at speed and
     * never in time: it is what says how fast the board is under a roar that is
     * the same at any speed. Not on a rail, which cuts it, nor in a barrel */
    this.slap = (this.slap || 0) - dtMs;
    if (this.slap <= 0 && wet && !t && u > 0.35 && lean < 0.45) {
      const k = hash(this.sea * 7.3);
      this.slap = 170 + 330 * k;
      this.shot(760 + 700 * hash(this.sea * 3.1), 0.7, (0.1 + 0.16 * k) * u * (1 - lean), 70);
    }
    this.to(this.wind.f.frequency, 280 + 1300 * u, 0.1);
    this.to(this.wind.g.gain, (r.air ? 0.16 : 0.04) * u * (A.mix.wind > 0 ? 0.35 + A.mix.wind : 0) * (1 - 0.6 * t), 0.08);
    this.swell = Math.max(0, (this.swell || 0) - dtMs / 2600);
    const c = Math.min(1, r.crowd * 0.5 + this.swell * 0.7);
    this.to(this.crowd.g.gain, 0.5 * c, 0.15);
    this.to(this.crowd2.g.gain, 0.36 * c, 0.15);
  }

  event(kind, hard = 0.5) {
    if (kind === 'land') {
      this.thud(84, 0.25 + 0.4 * hard, 210);
      this.shot(1500, 0.4, 0.3 + 0.32 * hard, 260, 'lowpass');
      this.shot(4200, 0.5, 0.22, 180, 'highpass');
    } else if (kind === 'carve') {
      this.shot(2400, 0.4, 0.2 + 0.4 * hard, 340, 'highpass');
      this.shot(900, 0.5, 0.2 + 0.2 * hard, 240);
    } else if (kind === 'pop') {
      this.shot(700, 0.8, 0.8, 90);
      this.thud(130, 0.16, 90);
    } else if (kind === 'pump') {
      this.shot(620, 0.5, 0.35, 260);
      this.shot(2100, 0.4, 0.22, 300, 'highpass');
    } else if (kind === 'wipe') {
      this.thud(58, 0.7, 620);
      this.shot(520, 0.3, 0.62, 1300, 'lowpass');
      this.shot(2400, 0.4, 0.3, 700);
    } else if (kind === 'splash') {
      this.thud(70, 0.3 + 0.3 * hard, 420);
      this.shot(1700, 0.3, 0.3 + 0.35 * hard, 620, 'lowpass');
      this.shot(3600, 0.4, 0.2 + 0.2 * hard, 420, 'highpass');
    } else if (kind === 'spat') {
      this.shot(1900, 0.4, 0.5, 620, 'highpass');
      this.thud(96, 0.36, 260);
    } else if (kind === 'go') {
      this.shot(1500, 0.6, 0.3, 220);
      this.beep(980, 110, 0.26);
    } else if (kind === 'mark') {
      this.beep(660, 90, 0.34);
      setTimeout(() => this.beep(990, 190, 0.38), 110);
    } else if (kind === 'tick') {
      this.beep(1320, 60, 0.24);
      this.beep(1980, 90, 0.12);
    }
  }
}

/* As often as the quad's pilot has the sea asked for: every sound glides from
 * one to the next, and it is the asking that costs. */
const EVERY = 95;

/*
 * THE SEA FROM A QUAD: the same wave, for whoever films it. Main asks this for
 * what goes by (`downhill.past`, as the car games' src/car/passing.js) once a
 * frame, and most of those are answered with one comparison.
 */
export class SeaPast {
  /* `at()` is the wave there is now, `clock` its time. */
  constructor(at, clock) {
    this.at = at;
    this.clock = clock;
    this.sound = null;
    this.wait = 0;
    this.off = true;
    this.r = {
      v: 0, near: 0, side: 0, behind: 0, piece: -1, hard: 0, high: 8, lean: 0, tube: 0, air: true, down: false, crowd: 0,
    };
  }

  hear(audio, dtMs, camera, quiet) {
    this.wait += dtMs;
    if (this.wait < EVERY || !audio || !audio.ctx || !audio.preMaster || audio.ctx.state !== 'running') {
      return;
    }
    const dt = this.wait;
    this.wait = 0;
    if (!this.sound) {
      /* made in a menu, before anybody is flying: it is a frame of work */
      this.sound = new SurfSound(audio);
      this.sound.out.disconnect(audio.preMaster);
    }
    const S = this.sound;
    if (quiet) {
      if (!this.off) {
        /* somebody is on a board, whose own game sounds the sea, or in a menu:
         * down first, and at the next asking taken off, so that nothing works
         * out a sea that nobody hears */
        if (this.r.near >= 0) {
          this.r.near = -1;
          S.frame(dt, this.r, true);
        } else {
          S.out.disconnect(audio.preMaster);
          this.off = true;
        }
      }
      return;
    }
    if (this.off) {
      S.out.connect(audio.preMaster);
      this.off = false;
    }
    const e = camera.matrixWorld.elements;
    const brk = this.at();
    whereSea(brk, this.clock.t, e[12], e[13], e[14], e[0], e[2], this.r);
    this.r.high = brk.size.h;
    S.frame(dt, this.r, false);
  }

  dispose() {
    if (this.sound) {
      this.sound.dispose();
      this.sound = null;
    }
    this.off = true;
  }
}
