/*
 * surfsound.js: what a big wave sounds like, from on it and from a quad over
 * it. THE WAVE IS THE LOUDEST THING THERE IS: the weight of it, the roar of
 * the water that has come down, and each stretch of lip as it lands, one after
 * another along the line. The board's own hiss and slap, the wind and the crowd are
 * under that. Inside a barrel it is all round and comes back off the roof, and
 * under the water there is the deep of it and nothing else.
 *
 * THE WATER IS REAL WATER (assets/surf/sea.mp3, made by scripts/surf-sound.py,
 * whose recordings they are in NOTICE): six stretches of lip coming down, and
 * three that go round, broken water, foam and the sea from under it. It was
 * noise through filters till 2026-12-25, and beside recordings of the real
 * thing it was a rumble: 5 to 7 dB short from two thousand hertz up, which is
 * where water is heard to be in pieces, and it rose and fell half as far.
 * 330 kB, fetched when a wave is set up or a quad is on the sea's own map, and
 * never before. Till it is in, or if it never comes, there is a roar of noise.
 *
 * AND WHOEVER ELSE IS OUT THERE (assets/surf/folk.mp3, by the same script): the
 * ski that tows them in, which was seen and never heard, and for a good one the
 * people in the channel, and the horns of their boats, from where they are and
 * as late as sound is from there. 160 kB, for whoever surfs and not for a quad.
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

const FILE = new URL('../../assets/surf/sea.mp3', import.meta.url).href;
/* Where each piece is in it, and how long, seconds: printed by
 * scripts/surf-sound.py. The first three go round. */
export const PIECES = {
  roar: [0.2, 8],
  foam: [8.52, 5],
  under: [13.84, 7],
};
/* The one that goes round in the other file, then what is heard once of it. */
export const SKI = [0.2, 2.8];
const HORNS = [[3.2, 2.3], [5.58, 3.1], [8.76, 1.2]];
const CHEERS = [[10.04, 3.4], [13.52, 3], [16.6, 3.4]];
const BREAKS = [[21.04, 3.5], [24.62, 3.3], [28, 3.3], [31.38, 3], [34.46, 3], [37.54, 3.3]];

/* A file, decoded once for the page's one clock, by another thread. */
const FOLK = new URL('../../assets/surf/folk.mp3', import.meta.url).href;
const kept = new Map();
function fileOf(ctx, url) {
  let mine = kept.get(url);
  if (!mine || mine.ctx !== ctx) {
    mine = { ctx, buf: null };
    kept.set(url, mine);
    const it = mine;
    it.ready = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => ctx.decodeAudioData(b)).then((b) => {
      it.buf = b;
      return b;
    }).catch(() => {
      /* asked for again by the next wave */
      if (kept.get(url) === it) {
        kept.delete(url);
      }
      return null;
    });
  }
  return mine;
}
export const seaOf = (ctx) => fileOf(ctx, FILE);
export const folkOf = (ctx) => fileOf(ctx, FOLK);
/* The whole sea, beside a quad and the other games: scripts/loud-check.js. */
const LOUD = 0.8;
/* and its parts, beside one another: as the recordings have them */
const BED = 0.42;
const CRASH = 0.98;
const FOAM = 0.22;
const DEEP = 0.46;
const SPRAY = 1.6;
/* the ski, the people and the boats */
const TOW = 1.15;
const CHEER = 1.6;
const HORN = 0.95;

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
    for (const n of this.nodes) {
      /* nor the alley it goes through, which goes on for as long as it is let */
      if (n.delayTime) {
        n.disconnect();
      }
    }
    this.pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (this.pan) {
      this.pan.connect(this.out);
      this.nodes.push(this.pan);
    }
    this.said = new Map();
    this.last = -1;
    this.since = 0;
    this.lately = -1;
    this.sea = null;
    this.under = null;
    this.roofed = 0;
    this.hiss = this.goes(this.noise, null, 0.87, 'highpass', 2600, 0.5, this.out);
    const file = seaOf(this.ctx);
    if (file.buf) {
      this.water(file.buf);
      return;
    }
    this.stand = this.goes(this.noise, null, 0.6, 'lowpass', 330, 0.4, this.pan || this.out);
    file.ready.then((b) => {
      if (b && this.on) {
        this.water(b);
      }
    });
  }

  /* `buf`, or a piece of it, going round through a filter and a level. */
  goes(buf, piece, rate, type, hz, q, to, from = 0) {
    const c = this.ctx;
    const n = c.createBufferSource();
    n.buffer = buf;
    n.loop = true;
    n.playbackRate.value = rate;
    if (piece) {
      [n.loopStart] = piece;
      n.loopEnd = piece[0] + piece[1];
    }
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    n.connect(f);
    f.connect(g);
    g.connect(to);
    n.start(0, (piece ? piece[0] : 0) + from);
    this.nodes.push(n, f, g);
    return { n, f, g };
  }

  /*
   * THE SEA ITSELF, once it is in. The one roar twice, at two speeds and from
   * two places in it, one to each ear: that is what makes it as wide as a wave
   * is, and nobody hears it come round. Slower than it was recorded, for these
   * are taller than anything anybody has stood beside with a microphone.
   */
  water(buf) {
    const c = this.ctx;
    const to = this.pan || this.out;
    const P = PIECES;
    if (this.stand) {
      this.stand.n.stop();
      this.stand.g.disconnect();
      this.stand = null;
    }
    const bed = this.goes(buf, P.roar, 0.84, 'lowpass', 900, 0.3, to);
    const two = c.createBufferSource();
    two.buffer = buf;
    two.loop = true;
    two.playbackRate.value = 0.77;
    [two.loopStart] = P.roar;
    two.loopEnd = P.roar[0] + P.roar[1];
    if (this.pan) {
      const sides = [-0.75, 0.75].map((v) => {
        const s = c.createStereoPanner();
        s.pan.value = v;
        s.connect(bed.f);
        this.nodes.push(s);
        return s;
      });
      bed.n.disconnect();
      bed.n.connect(sides[0]);
      two.connect(sides[1]);
    } else {
      two.connect(bed.f);
    }
    two.start(0, P.roar[0] + 4.1);
    this.nodes.push(two);
    this.bed = bed;
    /* the weight: the same an octave and more down, for the chest */
    this.deep = this.goes(buf, P.roar, 0.41, 'lowpass', 110, 0.6, this.out, 2);
    this.foam = this.goes(buf, P.foam, 0.92, 'highpass', 900, 0.3, to);
    /* water under a board at sixty, for the noise that stood in for it */
    this.hiss.n.stop();
    this.hiss.g.disconnect();
    this.hiss = this.goes(buf, P.foam, 1.22, 'highpass', 2600, 0.5, this.out, 1.7);
    /* what comes back off the roof of a barrel and the wall across it */
    const room = c.createDelay(0.05);
    room.delayTime.value = 0.019;
    const back = c.createGain();
    back.gain.value = 0.5;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 1500;
    this.room = c.createGain();
    this.room.gain.value = 0;
    this.room.connect(room);
    room.connect(tone);
    tone.connect(back);
    back.connect(room);
    tone.connect(this.out);
    this.nodes.push(room, back, tone, this.room);
    this.said.clear();
    this.sea = buf;
  }

  /* The echo is joined up for as long as there is a roof to make one, and what
   * is heard under the water goes round only while an ear is there: neither is
   * worked out for the rest of the wave. */
  inside(t) {
    if (t && !this.roofed) {
      this.bed.g.connect(this.room);
    } else if (!t && this.roofed > 0 && this.age - this.roofed > 1) {
      this.bed.g.disconnect(this.room);
      this.roofed = 0;
      return;
    }
    this.roofed = t ? this.age : this.roofed;
  }

  below(deep) {
    if (deep && !this.under) {
      const n = this.ctx.createBufferSource();
      const [at, long] = PIECES.under;
      n.buffer = this.sea;
      n.loop = true;
      n.playbackRate.value = 0.9;
      n.loopStart = at;
      n.loopEnd = at + long;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(0.65, this.ctx.currentTime, 0.05);
      n.connect(g);
      g.connect(this.out);
      n.start(0, at + 5 * hash(this.age));
      n.onended = () => {
        n.disconnect();
        g.disconnect();
      };
      this.under = { n, g };
    } else if (!deep && this.under) {
      const t = this.ctx.currentTime;
      this.under.g.gain.setTargetAtTime(0, t, 0.02);
      this.under.n.stop(t + 0.15);
      this.under = null;
    }
  }

  /*
   * A STRETCH OF LIP LANDS, tons of it at once: one of six real ones, never the
   * last again, deeper the bigger the wave, and through whatever is between.
   */
  crash(hard, big, dull) {
    if (!this.sea) {
      this.thud(62 - 14 * big, 0.5 * hard * hard * big, 420);
      return;
    }
    const c = this.ctx;
    const t = c.currentTime;
    let k = Math.floor(hash(t) * (BREAKS.length - 1));
    k += k >= this.lately ? 1 : 0;
    this.lately = k;
    const rate = 0.98 - 0.22 * big + 0.14 * hash(t + 2.1);
    const n = c.createBufferSource();
    n.buffer = this.sea;
    n.playbackRate.value = rate;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0.3;
    f.frequency.value = Math.max(150, (2600 + 11000 * hard) * dull);
    const g = c.createGain();
    g.gain.value = CRASH * hard * big;
    n.connect(f);
    f.connect(g);
    g.connect(this.pan || this.out);
    n.start(t, BREAKS[k][0], BREAKS[k][1]);
    n.onended = () => {
      n.disconnect();
      f.disconnect();
      g.disconnect();
    };
    this.thud(58 - 14 * big, 0.3 * hard * hard * big, 420);
  }

  /* Water thrown: a rail through the wall, the spray a barrel spits, a body
   * going in. As long as `ms`, from anywhere in the foam. */
  spray(hz, level, ms) {
    if (!this.sea) {
      this.shot(hz * 1.6, 0.4, level, ms, 'highpass');
      return;
    }
    const c = this.ctx;
    const t = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = this.sea;
    n.playbackRate.value = 0.9 + 0.35 * hash(t);
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hz;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level * SPRAY, t + 0.02);
    g.gain.setTargetAtTime(0, t + 0.02 + ms / 4000, ms / 3200);
    n.connect(f);
    f.connect(g);
    g.connect(this.out);
    n.start(t, PIECES.foam[0] + 2.6 * hash(t + 0.7), (1.8 * ms) / 1000 + 0.1);
    n.onended = () => {
      n.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }

  /*
   * THE SKI: `near` (0 to 1) of it, `side`, and `pull`, how long ago the rope
   * was let go of, s, less than nothing while it is held. It works hard with
   * somebody on the rope, harder the nearer they are to being on the wave, and
   * sings up when they let go of it; and `idle` (0 to 1) is how far off the gas it
   * is, come back for them. There only while it can be heard.
   */
  ski(near, side, pull, deep, idle) {
    if (near > 0.03 && !this.tow) {
      const g = this.goes(this.folk, SKI, 1, 'lowpass', 2600, 0.4, this.out);
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (pan) {
        g.g.disconnect();
        g.g.connect(pan);
        pan.connect(this.out);
      }
      /* its own to put away: the rest go when the game does */
      this.nodes.length -= 3;
      this.tow = { ...g, pan };
    }
    const T = this.tow;
    if (!T) {
      return;
    }
    if (near <= 0.03) {
      const t = this.ctx.currentTime;
      T.g.gain.setTargetAtTime(0, t, 0.12);
      T.n.stop(t + 0.7);
      T.n.onended = () => {
        for (const n of [T.n, T.f, T.g, T.pan]) {
          if (n) {
            n.disconnect();
          }
        }
      };
      this.tow = null;
      return;
    }
    /* over the chop it comes out of the water and bites again */
    const bite = 0.035 * Math.sin(this.age * 8.3) * Math.sin(this.age * 3.1);
    const rev = pull < 0 ? 1.04 + 0.12 * clamp(1 + pull / 3, 0, 1) : 1.16 + 0.26 * clamp(pull / 0.5, 0, 1) - 0.2 * clamp((pull - 1) / 2, 0, 1);
    this.to(T.n.playbackRate, (rev + bite) * (1 - 0.42 * idle), 0.09);
    this.to(T.f.frequency, (900 + 5200 * near) * (deep ? 0.08 : 1), 0.08);
    this.to(T.g.gain, TOW * near * (deep ? 0.3 : 1) * (1 - 0.35 * idle), 0.1);
    if (T.pan) {
      this.to(T.pan.pan, 0.7 * side, 0.12);
    }
  }

  /* One piece of the other file, once, `at` s from now. */
  once(piece, level, rate, side, hz, at) {
    const c = this.ctx;
    const t = c.currentTime + at;
    const n = c.createBufferSource();
    n.buffer = this.folk;
    n.playbackRate.value = rate;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = hz;
    const g = c.createGain();
    g.gain.value = level;
    const pan = c.createStereoPanner ? c.createStereoPanner() : null;
    n.connect(f);
    f.connect(g);
    if (pan) {
      pan.pan.value = clamp(side, -1, 1);
      g.connect(pan);
      pan.connect(this.out);
    } else {
      g.connect(this.out);
    }
    n.start(t, piece[0], piece[1]);
    n.onended = () => {
      n.disconnect();
      f.disconnect();
      g.disconnect();
      if (pan) {
        pan.disconnect();
      }
    };
  }

  /*
   * THEY SAW THAT: the people nearest, from where they are, and for a big one
   * the boats, one after another as each gets a hand to its horn. Further off
   * is duller and later, and never so far that it cannot be heard, for it is
   * theirs who did it. No second cheer on top of the first. `far` is metres and
   * `from` the side, -1 to 1.
   */
  cheer(big, far = 120, from = 0) {
    if (!this.folk || !this.on || this.ctx.state !== 'running') {
      super.cheer(big);
      return;
    }
    const now = this.ctx.currentTime;
    if (now < (this.cheered || 0)) {
      return;
    }
    this.cheered = now + (big ? 2.6 : 2);
    this.swell = Math.max(this.swell || 0, big ? 1.2 : 0.6);
    const side = 0.8 * from;
    const late = Math.min(0.7, far / 340);
    const near = 1 / (1 + far / 260);
    const hz = 1800 + 7000 * near;
    const k = Math.floor(3 * hash(now));
    this.once(CHEERS[k], CHEER * near * (big ? 1 : 0.6), 0.94 + 0.1 * hash(now + 1), side, hz, late + 0.12);
    if (!big) {
      return;
    }
    this.once(CHEERS[(k + 1) % 3], CHEER * near * 0.7, 1.05, side * 0.4 - 0.25, hz, late + 0.45);
    const h = Math.floor(3 * hash(now + 2));
    this.once(HORNS[h], HORN * near, 0.95 + 0.1 * hash(now + 3), side + 0.2, hz, late + 0.5);
    this.once(HORNS[(h + 1) % 3], HORN * near * 0.8, 0.86, side - 0.35, hz, late + 1.15 + 0.5 * hash(now + 4));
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
   * wave, metres), lean, tube, air, down, under (the ear is), crowd }, and
   * from whoever surfs { folk, ski, skiSide, pull and idle }.
   */
  frame(dtMs, r, quiet) {
    if (!this.on) {
      this.build();
      if (!this.on) {
        return;
      }
    }
    if (r.folk && !this.asked) {
      this.asked = true;
      folkOf(this.ctx).ready.then((b) => {
        this.folk = b;
      });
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
    this.age = (this.age || 0) + dtMs / 1000;
    const heave = 1 + 0.13 * Math.sin(this.age * 1.9) + 0.1 * Math.sin(this.age * 0.83 + 1);
    const big = Math.min(1.15, 0.5 + r.high / 26);
    const deep = r.under ? 1 : 0;
    const dull = (1 - 0.6 * (r.behind || 0)) * (deep ? 0.05 : 1);
    if (this.pan) {
      this.to(this.pan.pan, 0.6 * (r.side || 0) * (r.tube || deep ? 0.2 : 1), 0.18);
    }
    const wet = r.air || r.down ? 0 : 1;
    const u = Math.min(1, r.v / 22);
    const t = r.tube ? 1 : 0;
    /* (and stands back a little while somebody cheers) */
    const loud = r.near * big * heave * (this.ctx.currentTime < (this.cheered || 0) ? 0.66 : 1);
    if (this.sea) {
      /* (under the water at once, and up out of it as quick) */
      const k = deep || this.dived ? 0.03 : 0.12;
      this.dived = deep;
      this.to(this.bed.f.frequency, Math.max(170, (1700 + 7800 * r.near) * dull * (1 - 0.72 * t)), k);
      this.to(this.bed.g.gain, BED * (0.24 + 0.88 * loud) * (1 + 0.75 * t) * (1 - 0.5 * deep), k);
      this.to(this.deep.g.gain, DEEP * (0.2 + 0.95 * loud) * (1 + 0.3 * t) * (1 - 0.35 * deep), k);
      this.to(this.foam.g.gain, FOAM * (0.05 + r.near * loud) * dull * (1 - 0.7 * t) * (1 - deep), k);
      this.to(this.room.gain, 0.9 * t, 0.1);
      this.inside(t);
      this.below(deep);
    } else {
      this.to(this.stand.f.frequency, (300 + 900 * r.near) * Math.max(0.2, dull), 0.12);
      this.to(this.stand.g.gain, 0.1 + 0.9 * loud, 0.1);
    }
    if (this.folk) {
      this.ski(r.ski, r.skiSide, r.pull, deep, r.idle || 0);
    }
    this.since += dtMs;
    if (r.piece !== this.last) {
      /* no two on top of one another, and none for a light one: a wave that
       * lands like a clock is a machine */
      if (this.last >= 0 && r.piece >= 0 && r.near > 0.12 && this.since > 560 && r.hard > 0.5) {
        this.since = 0;
        this.crash(r.hard * r.near * heave * (1 + 0.4 * t) * (1 - 0.5 * deep), big, dull * (1 - 0.68 * t));
      }
      this.last = r.piece;
    }
    const lean = Math.abs(r.lean || 0);
    this.to(this.hiss.f.frequency, 2100 + 2600 * u - 900 * lean, 0.05);
    this.to(this.hiss.g.gain, wet * (1 - deep) * u * (0.06 + 0.34 * lean), 0.03);
    /* and the flat of it on the chop, three or four times a second at speed and
     * never in time: it is what says how fast the board is under a roar that is
     * the same at any speed. Not on a rail, which cuts it, nor in a barrel */
    this.slap = (this.slap || 0) - dtMs;
    if (this.slap <= 0 && wet && !t && u > 0.35 && lean < 0.45) {
      const k = hash(this.age * 7.3);
      this.slap = 170 + 330 * k;
      this.shot(760 + 700 * hash(this.age * 3.1), 0.7, (0.1 + 0.16 * k) * u * (1 - lean), 70);
    }
    this.to(this.wind.f.frequency, 280 + 1300 * u, 0.1);
    this.to(this.wind.g.gain, (r.air ? 0.16 : 0.04) * u * (A.mix.wind > 0 ? 0.35 + A.mix.wind : 0) * (1 - 0.6 * t) * (1 - deep), 0.08);
    this.swell = Math.max(0, (this.swell || 0) - dtMs / 2600);
    const c = Math.min(1, r.crowd * 0.5 + this.swell * 0.7);
    this.to(this.crowd.g.gain, 0.5 * c, 0.15);
    this.to(this.crowd2.g.gain, 0.36 * c, 0.15);
  }

  dispose() {
    if (this.under) {
      this.nodes.push(this.under.n, this.under.g);
      this.under = null;
    }
    if (this.tow) {
      this.nodes.push(this.tow.n, this.tow.f, this.tow.g);
      if (this.tow.pan) {
        this.nodes.push(this.tow.pan);
      }
      this.tow = null;
    }
    super.dispose();
  }

  /* A gull, close by: three of the same, each up to a note and down off it, the
   * last of them the longest. A reed and not a whistle, so its buzz is let
   * through where a beak would let it. */
  mew() {
    if (!this.on) {
      return;
    }
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    f.type = 'bandpass';
    f.frequency.value = 2300;
    f.Q.value = 1.6;
    g.gain.setValueAtTime(0, t);
    let at = t;
    for (const [long, hz] of [[0.19, 920], [0.19, 980], [0.36, 1040]]) {
      o.frequency.setValueAtTime(hz * 0.72, at);
      o.frequency.linearRampToValueAtTime(hz, at + 0.05);
      o.frequency.linearRampToValueAtTime(hz * 0.66, at + long);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.3, at + 0.03);
      g.gain.linearRampToValueAtTime(0, at + long);
      at += long + 0.05;
    }
    o.connect(f);
    f.connect(g);
    g.connect(this.out);
    o.start(t);
    o.stop(at);
    o.onended = () => {
      o.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }

  event(kind, hard = 0.5) {
    if (kind === 'land') {
      this.thud(84, 0.25 + 0.4 * hard, 210);
      this.shot(1500, 0.4, 0.3 + 0.32 * hard, 260, 'lowpass');
      this.spray(1500, 0.3 + 0.3 * hard, 260);
    } else if (kind === 'carve') {
      this.spray(1100, 0.3 + 0.5 * hard, 420);
      this.shot(900, 0.5, 0.12 + 0.12 * hard, 240);
    } else if (kind === 'pop') {
      this.shot(700, 0.8, 0.8, 90);
      this.thud(130, 0.16, 90);
    } else if (kind === 'pump') {
      this.shot(620, 0.5, 0.35, 260);
      this.spray(1500, 0.22, 300);
    } else if (kind === 'wipe') {
      this.thud(58, 0.7, 620);
      this.shot(520, 0.3, 0.62, 1300, 'lowpass');
      this.spray(700, 0.6, 900);
    } else if (kind === 'splash') {
      this.thud(70, 0.3 + 0.3 * hard, 420);
      this.shot(1700, 0.3, 0.3 + 0.35 * hard, 620, 'lowpass');
      this.spray(900, 0.4 + 0.4 * hard, 620);
    } else if (kind === 'whale') {
      /* fourteen metres of it, on its side, eighty metres away */
      this.thud(41, 0.55, 900);
      this.shot(420, 0.3, 0.3, 1500, 'lowpass');
    } else if (kind === 'gull') {
      this.mew();
    } else if (kind === 'spat') {
      this.spray(900, 1, 800);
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
      v: 0, near: 0, side: 0, behind: 0, piece: -1, hard: 0, high: 8, lean: 0, tube: 0, air: true, down: false, under: false, crowd: 0,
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
    this.r.under = e[13] < 1.1 * brk.size.h && brk.depth(e[12], e[13], e[14], this.clock.t).wet;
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
