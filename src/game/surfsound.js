/*
 * surfsound.js: what a big wave sounds like from on it. The sea far off, the
 * roar of the lip coming down behind, louder the nearer it is; the hiss of a
 * board that is on its rail; and inside a barrel all of it shut out but a low
 * hollow note. Everything is noise through a filter, made here: no recording.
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

export class SurfSound extends RideSound {
  build() {
    super.build();
    if (!this.on) {
      return;
    }
    /* The sea has its own noise: longer than an ear can follow round, and
     * each sample leaning on the last, which is where the weight of it is. */
    const long = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 9), this.ctx.sampleRate);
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
    const m = Math.floor(this.ctx.sampleRate * 0.25);
    for (let i = 0; i < m; i += 1) {
      const u = i / m;
      D[D.length - m + i] = D[D.length - m + i] * (1 - u) + D[i] * u;
    }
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
    this.roar = V('lowpass', 190, 0.6, true);
    this.wash = V('bandpass', 720, 0.35, true);
    this.hiss = V('highpass', 2600, 0.5);
    this.hollow = V('bandpass', 132, 5);
    this.said = new Map();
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
   * Once a frame. `r` is { v, near (0 to 1, how near the lip is), high (the
   * wave, metres), lean, tube, air, down, crowd, side (-1 to 1, where the
   * lip is from the lens) }.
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
    this.to(this.out.gain, quiet ? 0 : (A.enabled ? A.mix.effects : 0), 0.04);
    if (quiet) {
      return;
    }
    /* a wave breathes: two slow swings that never fall together */
    this.sea = (this.sea || 0) + dtMs / 1000;
    const heave = 1 + 0.14 * Math.sin(this.sea * 1.9) + 0.1 * Math.sin(this.sea * 0.83 + 1);
    const big = Math.min(1.15, 0.45 + r.high / 26) * heave;
    if (this.pan) {
      this.to(this.pan.pan, 0.55 * (r.side || 0) * (r.tube ? 0.2 : 1), 0.18);
    }
    const wet = r.air || r.down ? 0 : 1;
    const u = Math.min(1, r.v / 22);
    const t = r.tube ? 1 : 0;
    this.to(this.roar.f.frequency, (150 + 260 * r.near) * (1 - 0.35 * t), 0.12);
    this.to(this.roar.g.gain, (0.16 + 0.95 * r.near * r.near) * big, 0.1);
    this.to(this.wash.f.frequency, 560 + 700 * r.near, 0.15);
    this.to(this.wash.g.gain, (0.05 + 0.4 * r.near) * big * (1 - 0.72 * t), 0.09);
    this.to(this.hollow.g.gain, 1.5 * t, 0.12);
    const lean = Math.abs(r.lean || 0);
    this.to(this.hiss.f.frequency, 2100 + 2600 * u - 900 * lean, 0.05);
    this.to(this.hiss.g.gain, wet * u * (0.05 + 0.24 * lean) * (r.down ? 0 : 1), 0.03);
    this.to(this.wind.f.frequency, 280 + 1300 * u, 0.1);
    this.to(this.wind.g.gain, (r.air ? 0.2 : 0.07) * u * (A.mix.wind > 0 ? 0.35 + A.mix.wind : 0) * (1 - 0.6 * t), 0.08);
    this.swell = Math.max(0, (this.swell || 0) - dtMs / 2600);
    const c = Math.min(1, r.crowd * 0.5 + this.swell * 0.7);
    this.to(this.crowd.g.gain, 0.55 * c, 0.15);
    this.to(this.crowd2.g.gain, 0.4 * c, 0.15);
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
