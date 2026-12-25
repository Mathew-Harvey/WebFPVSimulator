/*
 * ridesound.js: what the downhill bike sounds of. The tyres, a held wheel, the
 * brakes, the hub and the chain are cut from recordings of real bikes
 * (assets/bike/ride.mp3, made by scripts/bike-sound.py, named in NOTICE), the
 * people beside the track from others (./ridecrowd.js). The wind in the helmet,
 * the frame's own drumming and the thud of a landing are made here.
 *
 * WHAT IS TRUE OF IT, off those recordings and what is known of tyres:
 *   a tyre is not a hiss. It is thousands of small knocks a second, and its
 *     level goes with about the one and a half power of the speed
 *   off the ground there is no tyre at all, only the hub and the wind, and that
 *     silence is what a jump sounds of
 *   the hub's clicks go with the wheel: a tick at a walk and a buzz at a race's
 *     speed. It is silent while the cranks drive
 *   the chain is thrown when the springs are, and not by the clock
 *
 * It hangs on the simulator's own audio (../render/audio.js): the one
 * context, the one master and its soft clip, and the pilot's Effects and
 * Wind levels. The recordings are fetched when the first ride is set up, and
 * until they are in, or if they never come, noise stands in for them. Per frame
 * it sets a handful of gains, and only those that have moved. Nothing in the
 * flight's own graph is touched.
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

import { Trackside, voices } from './ridecrowd.js';
import { RidePlace } from './rideplace.js';

const FILE = new URL('../../assets/bike/ride.mp3', import.meta.url).href;

/* Where each piece is in the file, and how long, s: printed by
 * scripts/bike-sound.py. All but the slaps go round. */
export const PIECES = {
  loose: [0.2, 7],
  earth: [7.52, 7],
  cobble: [14.84, 5.8],
  skid: [20.96, 1.25],
  brake: [22.53, 2.8],
  hub0: [25.65, 1.59676],
  hub1: [27.56676, 1.60293],
  hub2: [29.48968, 1.59927],
  slap0: [31.289, 0.13],
  slap1: [31.499, 0.13],
  slap2: [31.709, 0.13],
  slap3: [31.919, 0.13],
};

/* How each surface sounds: how much of each of the three there is in it, how
 * dull it is, how much the frame drums, and how much of it is separate knocks.
 * `hz`, `q` and `level` are the noise that stands in for them. */
const SURF = {
  cobble: { loose: 0, earth: 0.1, cobble: 1, dull: 6500, drum: 0.5, hz: 420, q: 0.8, level: 0.34, knock: 0.5 },
  /* paving, and a roof: smooth, a tyre's hum and the joints of it */
  stone: { loose: 0, earth: 0.32, cobble: 0.28, dull: 7500, drum: 0.15, hz: 900, q: 0.5, level: 0.17, knock: 0.1 },
  stairs: { loose: 0, earth: 0.1, cobble: 0.7, dull: 5000, drum: 0.9, hz: 240, q: 1.1, level: 0.5, knock: 1 },
  /* boards are a box: nothing sharp and a lot of drum */
  wood: { loose: 0, earth: 0.12, cobble: 0.6, dull: 1100, drum: 1.1, hz: 300, q: 1.6, level: 0.4, knock: 0.25 },
  dirt: { loose: 0.34, earth: 0.62, cobble: 0, dull: 7000, drum: 0.3, hz: 520, q: 0.5, level: 0.27, knock: 0.2 },
  rock: { loose: 0.6, earth: 0, cobble: 0.7, dull: 7500, drum: 0.7, hz: 340, q: 0.9, level: 0.38, knock: 0.7 },
  /* earth packed hard, earth that is soft, and grass, which all sounded of
   * paving for want of their own */
  hard: { loose: 0.12, earth: 0.72, cobble: 0, dull: 8000, drum: 0.2, hz: 640, q: 0.5, level: 0.22, knock: 0.12 },
  loam: { loose: 0, earth: 0.85, cobble: 0, dull: 1500, drum: 0.35, hz: 430, q: 0.5, level: 0.22, knock: 0.12 },
  grass: { loose: 0.1, earth: 0.5, cobble: 0, dull: 3600, drum: 0.2, hz: 760, q: 0.4, level: 0.17, knock: 0.06 },
};
/* The pieces beside each other, in one ear. */
const TYRE = 1.25;
const DRUM = 0.55;
const SKID = 1.1;
const RUB = 0.75;
const HUB = 0.7;
const SLAP = 0.8;
/* A wheel's clicks a metre, and a second in each of the hub's pieces. */
const TEETH = 48 / 2.3;
const HUBS = [62, 136, 282];
const TYRES = ['loose', 'earth', 'cobble'];
/* How fast an end goes in before it is a knock, in travels a second. */
const JOLT = 7;

/* The whole bike, beside a quad and the other games: scripts/loud-check.js. */
const LOUD = 0.42;

export class RideSound {
  /* `crowds` is where people stand, for a track that has any. `past` for a
   * bike that goes by and is not sat on: as loud as it is near, from the side
   * it is on, and without the wind in its rider's ears. `place` is the hill's
   * id, for what is heard on it with nobody riding (./rideplace.js). */
  constructor(audio, crowds = null, past = false, place = '') {
    this.place = place;
    this.around = null;
    this.audio = audio;
    this.crowds = crowds;
    this.past = past;
    this.side = null;
    this.on = false;
    this.nodes = [];
    this.said = new Map();
    this.real = null;
    this.slapAt = 0;
    this.tick = 0;
    this.knockAt = 0;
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
    this.out.connect(A.preMaster);
    /* where the bike's own sounds meet, and the crowd's do not */
    this.bike = this.out;
    if (this.past) {
      this.bike = keep(ctx.createGain());
      this.bike.gain.value = 0;
      this.pan = keep(ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain());
      this.bike.connect(this.pan);
      this.pan.connect(this.out);
    }
    /* two seconds of noise, from a fixed seed, shared by every voice */
    const N = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, N, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < N; i += 1) {
      s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
      d[i] = (s / 0x3fffffff) - 1;
    }
    this.noise = buf;
    const loop = (rate) => {
      const n = keep(ctx.createBufferSource());
      n.buffer = buf;
      n.loop = true;
      n.playbackRate.value = rate;
      n.start();
      return n;
    };
    const voice = (type, hz, q, rate, to = this.bike) => {
      const f = keep(ctx.createBiquadFilter());
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      const g = keep(ctx.createGain());
      g.gain.value = 0;
      loop(rate).connect(f);
      f.connect(g);
      g.connect(to);
      return { f, g };
    };
    this.tyre = voice('bandpass', 420, 0.8, 1);
    this.wind = voice('lowpass', 600, 0.4, 0.8);
    this.brake = voice('bandpass', 2300, 9, 1.1);
    this.scrape = voice('highpass', 1800, 0.7, 1.3);
    /* the crowd: noise through two vowels, swelling slowly */
    this.crowd = voice('bandpass', 760, 1.2, 0.6, this.out);
    this.crowd2 = voice('bandpass', 1350, 1.6, 0.7, this.out);
    /* what comes back off the walls of an alley, an arcade or a hall: one
     * slap and what is left of it, nothing at all in the open */
    this.echo = keep(ctx.createGain());
    this.echo.gain.value = 0;
    const slap = keep(ctx.createDelay(0.2));
    slap.delayTime.value = 0.067;
    const wall = keep(ctx.createBiquadFilter());
    wall.type = 'lowpass';
    wall.frequency.value = 1700;
    const back = keep(ctx.createGain());
    back.gain.value = 0.44;
    this.out.connect(this.echo);
    this.echo.connect(slap);
    slap.connect(wall);
    wall.connect(back);
    back.connect(slap);
    wall.connect(A.preMaster);
    this.side = this.crowds ? new Trackside(ctx, this.out, this.crowds) : null;
    this.around = this.place ? new RidePlace(this.place, this.out) : null;
    this.v = voices(ctx, FILE);
    this.on = true;
  }

  /* The recordings are in: every one of them going round, silent. */
  hang() {
    const c = this.ctx;
    const keep = (n) => {
      this.nodes.push(n);
      return n;
    };
    const dull = keep(c.createBiquadFilter());
    dull.type = 'lowpass';
    dull.frequency.value = 5000;
    dull.connect(this.bike);
    const round = (name, to, at) => {
      const [t, d] = PIECES[name];
      const n = keep(c.createBufferSource());
      n.buffer = this.v.buf;
      n.loop = true;
      n.loopStart = t;
      n.loopEnd = t + d;
      const g = keep(c.createGain());
      g.gain.value = 0;
      n.connect(g);
      g.connect(to);
      n.start(0, t + at * d);
      return { n, g };
    };
    this.real = {
      dull, loose: round('loose', dull, 0.1), earth: round('earth', dull, 0.4), cobble: round('cobble', dull, 0.7), skid: round('skid', this.bike, 0), brake: round('brake', this.bike, 0.3), hubs: HUBS.map((h, i) => round(`hub${i}`, this.bike, 0.2 * i)),
    };
    /* the noise that stood in for the tyres is the frame's drumming now */
    this.tyre.f.frequency.setTargetAtTime(105, c.currentTime, 0.1);
    this.tyre.f.Q.setTargetAtTime(0.9, c.currentTime, 0.1);
    this.brake.g.gain.setTargetAtTime(0, c.currentTime, 0.05);
  }

  /* A level sent only when it has moved: every one sent is kept until the
   * audio's clock has passed it. */
  to(p, v, tau) {
    const was = this.said.get(p);
    if (was !== undefined && Math.abs(was - v) <= 0.003 * (1 + Math.abs(v) + Math.abs(was)) && (v !== 0 || was === 0)) {
      return;
    }
    this.said.set(p, v);
    p.setTargetAtTime(v, this.ctx.currentTime, tau);
  }

  /* The tyres, a held wheel, the brakes and the hub, off the recordings. */
  ride(r, S, u, ground) {
    const R = this.real;
    const loud = ground * u ** 1.4 * (1 + 0.35 * (r.lean || 0)) * TYRE;
    /* more of them a second the faster it goes, and a little higher for it */
    const fast = 0.74 + 0.5 * u;
    for (const k of TYRES) {
      this.to(R[k].g.gain, loud * S[k], 0.03);
      this.to(R[k].n.playbackRate, fast, 0.08);
    }
    this.to(R.dull.frequency, S.dull * (0.45 + 0.75 * u), 0.06);
    this.to(this.tyre.g.gain, ground * S.drum * u * DRUM, 0.03);
    const held = Math.min(1, (r.slip || 0) * 1.2);
    this.to(R.skid.g.gain, ground * held * Math.min(1, u * 1.6) * SKID, 0.04);
    this.to(R.skid.n.playbackRate, 0.8 + 0.35 * u, 0.08);
    this.to(R.brake.g.gain, Math.min(1, r.braking) * Math.min(1, u * 2) * (r.down ? 0 : 1) * RUB, 0.05);
    this.to(R.brake.n.playbackRate, 0.6 + 0.75 * u, 0.08);
    /* between two of the hub's three, by how near the wheel's own rate is */
    const rate = Math.max(8, r.v * TEETH);
    const runs = r.pedalling < 0.1 && !r.down && r.v > 0.7;
    const x = Math.log(rate / HUBS[0]) / Math.log(HUBS[2] / HUBS[0]) * 2;
    for (let i = 0; i < 3; i += 1) {
      const near = i === 0 && x < 0 ? 1 : (i === 2 && x > 2 ? 1 : Math.max(0, 1 - Math.abs(x - i)));
      this.to(R.hubs[i].g.gain, runs ? Math.sqrt(near) * HUB * (0.55 + 0.45 * u) : 0, runs ? 0.03 : 0.012);
      this.to(R.hubs[i].n.playbackRate, Math.max(0.45, Math.min(1.6, rate / HUBS[i])), 0.05);
    }
  }

  /* The springs thrown in: the frame knocks, and the chain is thrown at it. */
  jolted(jolt, u) {
    /* and more than any spring does is a film that was cut */
    if (this.slapAt > 0 || jolt < JOLT || jolt > 60) {
      return;
    }
    this.slapAt = 120;
    const hard = Math.min(1, (jolt - JOLT) / 16);
    this.shot(130 + 90 * hard, 1.1, 0.35 + 0.75 * hard, 60 + 30 * hard);
    const c = this.ctx;
    this.nth = ((this.nth || 0) + 1 + Math.floor(jolt * 7) % 3) % 4;
    const [t, d] = PIECES[`slap${this.nth}`];
    const n = c.createBufferSource();
    const g = c.createGain();
    n.buffer = this.v.buf;
    n.playbackRate.value = 0.86 + 0.22 * ((jolt * 5.3) % 1);
    g.gain.value = SLAP * (0.18 + 0.82 * hard) * (0.5 + 0.5 * u);
    n.connect(g);
    g.connect(this.bike);
    n.start(0, t, d);
    n.onended = () => {
      n.disconnect();
      g.disconnect();
    };
  }

  /* One short shot of filtered noise: a knock, a click, a thump. */
  shot(hz, q, level, ms, type = 'bandpass') {
    if (!this.on) {
      return;
    }
    const c = this.ctx;
    const t = c.currentTime;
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
    g.connect(this.bike);
    this.seedAt = ((this.seedAt || 0) + 0.137) % 1.7;
    n.start(t, this.seedAt, ms / 1000 + 0.02);
    n.onended = () => {
      n.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }

  /* A low thud with a body to it. */
  thud(hz, level, ms) {
    if (!this.on) {
      return;
    }
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(hz * 0.45, t + ms / 1000);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g);
    g.connect(this.bike);
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }

  beep(hz, ms, level = 0.2) {
    if (!this.on) {
      return;
    }
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'square';
    o.frequency.value = hz;
    g.gain.setValueAtTime(level * 0.4, t);
    g.gain.setValueAtTime(level * 0.4, t + ms / 1000 - 0.02);
    g.gain.linearRampToValueAtTime(0, t + ms / 1000);
    o.connect(g);
    g.connect(this.out);
    o.start(t);
    o.stop(t + ms / 1000);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }

  /* A struck note that rings, `at` s from now: for what was won. */
  bell(hz, level, ms, at = 0) {
    if (!this.on) {
      return;
    }
    const c = this.ctx;
    const t = c.currentTime + at;
    for (const [k, l] of [[1, 1], [2.76, 0.28]]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = hz * k;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * l, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000 / k);
      o.connect(g);
      g.connect(this.out);
      o.start(t);
      o.stop(t + ms / 1000 / k + 0.02);
      o.onended = () => {
        o.disconnect();
        g.disconnect();
      };
    }
  }

  /* A cheer for a jump cleared and for the finish, where `least` of a crowd
   * is always there. */
  cheer(big, least = 0) {
    if (this.side && this.side.ready) {
      this.side.roar(big, least);
      return;
    }
    this.swell = Math.max(this.swell || 0, big ? 1.6 : 0.8);
    const n = big ? 9 : 4;
    for (let i = 0; i < n; i += 1) {
      setTimeout(() => {
        this.shot(1150 + (i % 3) * 240, 30, 0.5, 150);
        this.shot(2720 + (i % 2) * 310, 40, 0.3, 90);
      }, i * 115);
    }
  }

  /*
   * Once a frame. `r` is { v, air, surface, braking, pedalling, scrape,
   * slip, lean, jolt, down, crowd, walls, ear } with pedalling whether the
   * cranks go round, lean 0..1 how far over, jolt how fast a spring is going
   * in, travels a second, crowd 0..1, how much of one is near, walls 0..1, how
   * closed in the place is, ear where it is heard from, dark after sunset and
   * still while nobody rides.
   */
  frame(dtMs, r, quiet) {
    if (!this.on) {
      this.build();
      if (!this.on) {
        return;
      }
    }
    /* a stopped clock keeps every level it is sent */
    if (this.ctx.state !== 'running') {
      return;
    }
    const A = this.audio;
    const t = this.ctx.currentTime;
    const fx = A.enabled ? A.mix.effects : 0;
    const to = (p, v, tau = 0.05) => this.to(p, v, tau);
    if (!this.real && this.v.buf) {
      this.hang();
    }
    /* The levels go about thirty times a second whatever the screen does, and
     * at once when the wheels leave the ground or meet it: the audio's own
     * clock smooths what is between. */
    const how = (quiet ? 4 : 0) + (r.air ? 2 : 0) + (r.down ? 1 : 0);
    this.sent = (this.sent || 0) - dtMs;
    const send = this.sent <= 0 || how !== this.how;
    if (send) {
      this.sent = 24;
      this.how = how;
      to(this.out.gain, quiet ? 0 : fx * LOUD, 0.04);
    }
    if (quiet) {
      return;
    }
    if (this.around && this.around.frame(this.ctx, Boolean(r.dark), Boolean(r.still)) && send) {
      to(this.around.now.g.gain, this.around.level(r.v, r.air, r.walls), 0.25);
    }
    const S = SURF[r.surface] || SURF.stone;
    const u = Math.min(1, r.v / 17);
    const ground = r.air || r.down ? 0 : 1;
    if (send) {
      to(this.echo.gain, 0.5 * (r.walls || 0), 0.05);
      if (this.past) {
        to(this.bike.gain, r.near, 0.06);
        if (this.pan.pan) {
          to(this.pan.pan, r.side, 0.06);
        }
      }
      if (this.real) {
        this.ride(r, S, u, ground);
      } else {
        to(this.tyre.f.frequency, S.hz * (0.55 + 0.9 * u), 0.06);
        to(this.tyre.f.Q, S.q, 0.06);
        to(this.tyre.g.gain, ground * S.level * u * 2.6, 0.03);
        to(this.brake.f.frequency, 1900 + 700 * u, 0.05);
        to(this.brake.g.gain, ground * Math.min(1, r.braking) * u * 0.22, 0.04);
      }
      to(this.wind.f.frequency, 300 + 1500 * u, 0.1);
      to(this.wind.g.gain, (this.past ? r.wind || 0 : 0.03 + 0.25 * u * u) * (A.mix.wind > 0 ? 0.35 + A.mix.wind : 0), 0.1);
      to(this.scrape.g.gain, ground * (r.scrape ? 0.5 : (this.real ? 0 : r.slip * 0.3)) * u, 0.03);
    }
    this.swell = Math.max(0, (this.swell || 0) - dtMs / 2600);
    const real = this.side && r.ear && this.side.ready;
    if (real) {
      this.side.frame(dtMs, r.ear, r.down);
    }
    const c = real ? 0 : Math.min(1, r.crowd * 0.75 + this.swell * 0.7);
    if (send && (c > 0.002 || this.murmur)) {
      const wob = 1 + 0.25 * Math.sin(t * 5.3) * Math.sin(t * 2.1);
      to(this.crowd.g.gain, 0.6 * c * wob, 0.15);
      to(this.crowd2.g.gain, 0.42 * c * (2 - wob), 0.15);
      this.murmur = c > 0.002;
    }
    /* the freewheel: clicks, faster with the wheel, only off the pedals */
    this.tick -= dtMs;
    if (!this.real && this.tick <= 0 && r.v > 1.2 && r.pedalling < 0.1 && !r.down) {
      const gap = Math.max(26, 260 / Math.max(1, r.v));
      this.tick = this.tick < -120 ? gap : this.tick + gap;
      this.shot(3900, 9, 0.16, 12);
    }
    this.slapAt -= dtMs;
    if (this.real && ground) {
      this.jolted(r.jolt || 0, u);
    }
    /* the knocks: a stair's edge, a cobble, a rock */
    this.knockAt -= dtMs * r.v;
    if (this.knockAt <= 0 && ground && r.v > 2) {
      this.knockAt = r.surface === 'stairs' ? 420 : 900 + 700 * Math.abs(Math.sin(t * 37));
      if (S.knock > 0.15) {
        this.shot(150 + 260 * (1 - S.knock), 1.2, 0.7 * S.knock * (0.35 + 0.65 * u), 55);
      }
    }
  }

  event(kind, hard = 0.5) {
    if (kind === 'land') {
      this.thud(92, 0.5 + 0.5 * hard, 190);
      this.shot(700, 0.7, 0.35 + 0.35 * hard, 90, 'lowpass');
    } else if (kind === 'lip') {
      this.shot(260, 1.4, 0.5, 70);
    } else if (kind === 'thud') {
      /* a shoulder, a wheel, a helmet, meeting the ground on the way */
      this.thud(118 - 40 * hard, 0.25 + 0.6 * hard, 90 + 90 * hard);
      this.shot(520 + 900 * (1 - hard), 0.8, 0.12 + 0.3 * hard, 70 + 60 * hard, 'lowpass');
    } else if (kind === 'crash') {
      this.thud(70, 1, 320);
      this.shot(900, 0.4, 0.9, 420, 'lowpass');
      this.shot(3100, 3, 0.4, 260);
    } else if (kind === 'boom') {
      /* a shell going off over the finish: the thump of it, and the sparks */
      this.thud(52, 0.55 * hard, 520);
      this.shot(420, 0.5, 0.5 * hard, 300, 'lowpass');
      this.shot(5200, 0.8, 0.07 * hard, 700);
    } else if (kind === 'five') {
      /* two palms, one of them in a glove */
      this.shot(1350, 0.9, 0.5, 34);
      this.shot(420, 0.8, 0.28, 48, 'lowpass');
    } else if (kind === 'beep') {
      this.beep(hard > 0.5 ? 1180 : 780, hard > 0.5 ? 420 : 110, 0.13);
    } else if (kind === 'go') {
      this.beep(1180, 320, 0.26);
    } else if (kind === 'split') {
      this.beep(hard > 0.5 ? 1320 : 780, 90, 0.16);
    } else if (kind === 'flow') {
      /* a step up a scale for each one linked */
      this.bell(784 * 2 ** ([0, 2, 4, 7, 9][Math.min(4, hard - 1)] / 12), 0.16, 420);
    } else if (kind === 'medal') {
      /* three notes for bronze, four for silver, five for gold */
      [0, 4, 7, 12, 16].slice(0, 2 + hard).forEach((n, i) => {
        this.bell(523 * 2 ** (n / 12), 0.2, 900, i * 0.11);
      });
    } else if (kind === 'tick') {
      this.beep(660, 35, 0.07);
    }
  }

  /* Down first and then off: a sea cut off in the middle of a roar is a click
   * in the ear of whoever pressed Leave. */
  dispose() {
    const nodes = this.nodes.splice(0);
    const side = this.side;
    this.side = null;
    if (this.around) {
      this.around.dispose();
      this.around = null;
    }
    const off = () => {
      if (side) {
        side.dispose();
      }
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

/* Where a bike is half as loud as beside it, metres, how far off it is heard
 * over the quad's own motors, and how often it is asked where it is: every
 * sound glides from one to the next, and it is the asking that costs. */
const HALF = 9;
const BY = 2.2;
const HEARD = 70;
const ASKED = 95;

/* How loud and from which side a bike at x, y, z is for a camera whose matrix
 * is `e`, into out { near, side }. */
export function hearAt(out, x, y, z, e) {
  const dx = x - e[12];
  const dy = y - e[13];
  const dz = z - e[14];
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  out.near = d < HEARD ? BY / (1 + (d / HALF) ** 1.5) : 0;
  out.side = 0.75 * Math.max(-1, Math.min(1, (dx * e[0] + dy * e[1] + dz * e[2]) / Math.max(3, d)));
  return d;
}

/*
 * THE RACE FROM A QUAD. Whoever films it hears the bike they are on, its tyres
 * and its hub and its brakes, and the people beside the track as it comes past
 * them. `dh` is the map's `downhill`. Main calls it once a frame
 * (`downhill.past`, as the car games' src/car/passing.js) and it answers most
 * of them with one comparison.
 */
export class RidePast {
  constructor(dh) {
    this.dh = dh;
    this.sound = null;
    this.wait = 0;
    this.k = -1;
    this.off = false;
    this.r = {
      v: 0, air: false, surface: 'dirt', braking: 0, pedalling: 0, scrape: 0, slip: 0, down: false, crowd: 0, near: 0, side: 0, walls: 0, ear: { x: 0, z: 0, rx: 1, rz: 0 }, lean: 0,
    };
  }

  hear(audio, dtMs, camera, quiet) {
    this.wait += dtMs;
    if (this.wait < ASKED || !audio || !audio.ctx || !audio.preMaster || audio.ctx.state !== 'running') {
      return;
    }
    const dt = this.wait;
    this.wait = 0;
    if (!this.sound) {
      /* made in a menu, before anybody is flying: it is a frame of work */
      this.sound = new RideSound(audio, this.dh.crowds, true);
    }
    const S = this.sound;
    const { r } = this;
    if (quiet) {
      if (!this.off) {
        S.frame(dt, r, true);
        /* down first, and at the next asking taken off, so that nothing works
         * out a race that nobody hears */
        if (r.near < 0) {
          S.out.disconnect(audio.preMaster);
          this.off = true;
        }
        r.near = -1;
        this.k = -1;
      }
      return;
    }
    if (this.off) {
      S.out.connect(audio.preMaster);
      this.off = false;
    }
    const e = camera.matrixWorld.elements;
    const { bikes, playerBike } = this.dh.bikes;
    let best = HEARD * HEARD;
    let k = -1;
    for (let i = 0; i < bikes.length; i += 1) {
      const b = bikes[i];
      if (b.on && i !== playerBike) {
        const x = b.x - e[12];
        const y = b.y - e[13];
        const z = b.z - e[14];
        /* the one that is heard stays it till another is well nearer */
        const d = (x * x + y * y + z * z) * (i === this.k ? 0.6 : 1);
        if (d < best) {
          best = d;
          k = i;
        }
      }
    }
    this.k = k;
    r.near = 0;
    r.v = 0;
    r.down = false;
    if (k >= 0) {
      const b = bikes[k];
      hearAt(r, b.x, b.y, b.z, e);
      r.v = b.v;
      r.air = b.air > 0;
      r.surface = this.dh.bikes.under(k);
      r.braking = b.brake;
      r.pedalling = b.springs.spins ? 1 : 0;
      r.lean = Math.min(1, Math.abs(b.lean));
      r.down = Boolean(b.fell);
    }
    r.ear.x = e[12];
    r.ear.z = e[14];
    r.ear.rx = e[0];
    r.ear.rz = e[2];
    S.frame(dt, r, false);
  }

  dispose() {
    if (this.sound) {
      this.sound.dispose();
      this.sound = null;
    }
  }
}
