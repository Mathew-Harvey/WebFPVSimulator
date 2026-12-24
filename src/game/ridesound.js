/*
 * ridesound.js: what the downhill bike sounds of, made in code from noise
 * and a few clicks, so nothing downloads: the tyres on cobble, stone, dirt
 * or timber, the wind in the helmet, the freewheel's buzz when the rider
 * stops pedalling, the brakes, the knock of a landing and a crash. The people
 * beside the track are recordings (./ridecrowd.js), and a crowd made of noise
 * stands in for them until those are in.
 *
 * It hangs on the simulator's own audio (../render/audio.js): the one
 * context, the one master and its soft clip, and the pilot's Effects and
 * Wind levels. Built when the first ride starts, stopped and taken apart
 * when it ends. Per frame it sets a handful of gains, and nothing in the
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

import { Trackside } from './ridecrowd.js';

/* How each surface sounds: the rumble's cut, its level, and how much of it
 * is separate knocks. */
const SURF = {
  cobble: { hz: 420, q: 0.8, level: 0.34, knock: 0.5 },
  stone: { hz: 900, q: 0.5, level: 0.17, knock: 0.1 },
  stairs: { hz: 240, q: 1.1, level: 0.5, knock: 1 },
  wood: { hz: 300, q: 1.6, level: 0.4, knock: 0.25 },
  dirt: { hz: 520, q: 0.5, level: 0.27, knock: 0.2 },
  rock: { hz: 340, q: 0.9, level: 0.38, knock: 0.7 },
  /* earth packed hard, earth that is soft, and grass, which all sounded of
   * paving for want of their own */
  hard: { hz: 640, q: 0.5, level: 0.22, knock: 0.12 },
  loam: { hz: 430, q: 0.5, level: 0.22, knock: 0.12 },
  grass: { hz: 760, q: 0.4, level: 0.17, knock: 0.06 },
};

/* The whole bike, beside a quad and the other games: scripts/loud-check.js. */
const LOUD = 0.42;

export class RideSound {
  /* `crowds` is where people stand, for a track that has any. */
  constructor(audio, crowds = null) {
    this.audio = audio;
    this.crowds = crowds;
    this.side = null;
    this.on = false;
    this.nodes = [];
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
    const voice = (type, hz, q, rate) => {
      const f = keep(ctx.createBiquadFilter());
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      const g = keep(ctx.createGain());
      g.gain.value = 0;
      loop(rate).connect(f);
      f.connect(g);
      g.connect(this.out);
      return { f, g };
    };
    this.tyre = voice('bandpass', 420, 0.8, 1);
    this.wind = voice('lowpass', 600, 0.4, 0.8);
    this.brake = voice('bandpass', 2300, 9, 1.1);
    this.scrape = voice('highpass', 1800, 0.7, 1.3);
    /* the crowd: noise through two vowels, swelling slowly */
    this.crowd = voice('bandpass', 760, 1.2, 0.6);
    this.crowd2 = voice('bandpass', 1350, 1.6, 0.7);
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
    this.on = true;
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
    g.connect(this.out);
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
    g.connect(this.out);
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
   * slip, down, crowd, walls, ear } with crowd 0..1, how much of one is near,
   * walls 0..1, how closed in the place is, and ear where it is heard from.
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
    const to = (p, v, tau = 0.05) => p.setTargetAtTime(v, t, tau);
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
    const S = SURF[r.surface] || SURF.stone;
    const u = Math.min(1, r.v / 17);
    const ground = r.air || r.down ? 0 : 1;
    if (send) {
      to(this.echo.gain, 0.5 * (r.walls || 0), 0.05);
      to(this.tyre.f.frequency, S.hz * (0.55 + 0.9 * u), 0.06);
      to(this.tyre.f.Q, S.q, 0.06);
      to(this.tyre.g.gain, ground * S.level * u * 2.6, 0.03);
      to(this.wind.f.frequency, 300 + 1500 * u, 0.1);
      to(this.wind.g.gain, (0.03 + 0.25 * u * u) * (A.mix.wind > 0 ? 0.35 + A.mix.wind : 0), 0.1);
      to(this.brake.f.frequency, 1900 + 700 * u, 0.05);
      to(this.brake.g.gain, ground * Math.min(1, r.braking) * u * 0.22, 0.04);
      to(this.scrape.g.gain, ground * (r.scrape ? 0.5 : r.slip * 0.3) * u, 0.03);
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
    if (this.tick <= 0 && r.v > 1.2 && r.pedalling < 0.1 && !r.down) {
      const gap = Math.max(26, 260 / Math.max(1, r.v));
      this.tick = this.tick < -120 ? gap : this.tick + gap;
      this.shot(3900, 9, 0.16, 12);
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
