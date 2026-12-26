/*
 * ridecrowd.js: the crowd beside a downhill track, as a rider hears it. The
 * owner, 2026-12-24: "cow bell and cheering as i pass groups and hooters etc
 * etc like a real race".
 *
 * A crowd used to be one level of hiss, the same from everywhere. Here every
 * group of people stands where it is drawn: it is heard first up the track
 * as a few bells, it goes up as the rider comes, it is loud at the shoulder
 * it stands at, and it drops away behind, a shade lower in pitch, which is
 * what going past something at fifty does. Which groups have bells, which
 * have a horn and whose voices these are comes from where they stand, so a
 * track sounds the same way twice and no two groups on it do. Where nobody
 * stands there is nothing.
 *
 * The voices are real ones: twenty people cheering, bells in the hand, an air
 * horn from its can (assets/crowd/trackside.mp3, made by
 * scripts/crowd-sound.py, whose they are in NOTICE). 210 kB, fetched when a
 * ride is set up and never before. Until it is in, or if it never comes, the
 * crowd ridesound.js makes of noise stands in for it.
 *
 * What it costs: up to four groups at once, each two buffers going round, two
 * filters' worth of work on the audio's own thread, and about a dozen levels
 * sent thirty times a second. The picture waits for none of it.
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

const FILE = new URL('../../assets/crowd/trackside.mp3', import.meta.url).href;

/* Where each piece is in the file, and how long, in seconds: printed by
 * scripts/crowd-sound.py. The first two go round. */
export const PIECES = {
  cheer: [0.2, 10],
  bells: [10.52, 6.4],
  roar: [17.12, 6.05],
  horn: [23.25, 1.37],
  hoot: [24.7, 0.98],
  toot: [25.76, 0.8],
};

/* Heard from this far, and let go of a little further. */
const NEAR = 75;
const FAR = 88;
const MOST = 4;
/* People this close together are one crowd, and no more than this many: a
 * long wall of them goes by a stretch at a time. */
const TOGETHER = 20;
const WALL = 45;
/* How often the levels are sent, ms. */
const EVERY = 33;
const SOUND = 343;

const kept = new Map();

/* One file of pieces, decoded once for the page's one clock: { buf, ready }.
 * The bike's own are had by it too (./ridesound.js). */
export function voices(ctx, file) {
  const had = kept.get(file);
  if (had && had.ctx === ctx) {
    return had;
  }
  const mine = { ctx, buf: null };
  kept.set(file, mine);
  mine.ready = fetch(file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => ctx.decodeAudioData(b)).then((b) => {
    mine.buf = b;
    return b;
  }).catch(() => {
    /* asked for again by the next ride */
    if (kept.get(file) === mine) {
      kept.delete(file);
    }
    return null;
  });
  return mine;
}

/* A number from a place, 0 to 1, a different one for each `k`. */
function from(x, z, k) {
  let h = Math.imul(Math.round(x) * 73856093 ^ Math.round(z) * 19349663 ^ (k + 1) * 83492791, 2654435761);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/* The squares of people as groups: who stands with whom, and what they
 * brought. */
export function groupsOf(cells) {
  const out = [];
  for (const c of [...cells].sort((a, b) => b.n - a.n)) {
    const g = out.find((q) => q.n + c.n <= WALL && Math.hypot(q.x - c.x, q.z - c.z) < TOGETHER);
    if (g) {
      const n = g.n + c.n;
      g.x += ((c.x - g.x) * c.n) / n;
      g.z += ((c.z - g.z) * c.n) / n;
      g.n = n;
    } else {
      out.push({ x: c.x, z: c.z, n: c.n });
    }
  }
  for (const g of out) {
    const { x, z, n } = g;
    /* one lonely walker claps, six are a crowd, twenty are a wall of it */
    g.loud = (0.2 + 0.8 * Math.sqrt(Math.min(1, n / 16))) * (0.5 + 0.5 * from(x, z, 7));
    g.bells = n > 2 && from(x, z, 1) < 0.35 + n * 0.06 ? 0.55 + 0.45 * from(x, z, 2) : 0;
    const h = from(x, z, 3);
    g.horn = n < 4 || h > Math.min(0.55, 0.3 + n * 0.02) ? null : (h < 0.16 ? 'horn' : (h < 0.26 ? 'hoot' : 'toot'));
    g.voice = 0.9 + 0.2 * from(x, z, 4);
    g.ring = 0.86 + 0.3 * from(x, z, 5);
    g.at = from(x, z, 6);
  }
  return out;
}

/* Where a lens hears from: `cam` is [x, y, z, lookX, lookY, lookZ], and `quat`
 * is how it is turned where that is what turns it. */
export function earOf(out, cam, quat) {
  let fx = cam[3] - cam[0];
  let fz = cam[5] - cam[2];
  if (quat) {
    fx = -2 * (quat.x * quat.z + quat.w * quat.y);
    fz = 2 * (quat.x * quat.x + quat.y * quat.y) - 1;
  }
  const f = Math.hypot(fx, fz) || 1;
  out.x = cam[0];
  out.z = cam[2];
  out.rx = -fz / f;
  out.rz = fx / f;
  return out;
}

export class Trackside {
  /* `out` is where the bike's own sounds meet, so the crowd comes back off
   * the walls of an alley with them. */
  constructor(ctx, out, cells) {
    this.ctx = ctx;
    this.out = out;
    this.groups = groupsOf(cells);
    this.live = [];
    this.shots = new Set();
    this.wait = 0;
    this.mood = 0;
    this.down = false;
    /* how loud a horn or a roar is, and from how near a horn is let off, by
     * what it is on a hillside */
    this.horns = 1;
    this.v = voices(ctx, FILE);
  }

  get ready() {
    return Boolean(this.v.buf);
  }

  /* A level sent only when it has moved: every one sent is kept until the
   * audio's clock has passed it. */
  to(p, was, v, tau) {
    if (Math.abs(was - v) < 0.004) {
      return was;
    }
    p.setTargetAtTime(v, this.ctx.currentTime, tau);
    return v;
  }

  round(name, at, to) {
    const [t, d] = PIECES[name];
    const s = this.ctx.createBufferSource();
    s.buffer = this.v.buf;
    s.loop = true;
    s.loopStart = t;
    s.loopEnd = t + d;
    s.connect(to);
    s.start(0, t + at * d);
    return s;
  }

  /* One group comes into hearing. */
  join(g, d) {
    const c = this.ctx;
    const pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    const air = c.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 2600;
    air.connect(pan);
    pan.connect(this.out);
    const cheer = c.createGain();
    cheer.gain.value = 0;
    cheer.connect(air);
    const L = {
      g, d, pan, air, cheer, up: 0.2, breath: 0, was: d, close: 0, blown: 0, due: -1, said: [0, 0, 1, 2600, 0], src: [this.round('cheer', g.at, cheer)], bells: null,
    };
    if (g.bells) {
      L.bells = c.createGain();
      L.bells.gain.value = 0;
      L.bells.connect(air);
      L.src.push(this.round('bells', (g.at * 7) % 1, L.bells));
    }
    this.live.push(L);
    return L;
  }

  leave(L) {
    for (const s of L.src) {
      s.stop();
      s.disconnect();
    }
    for (const n of [L.cheer, L.bells, L.air, L.pan]) {
      if (n) {
        n.disconnect();
      }
    }
  }

  /* One piece, once. */
  shot(name, level, rate, to, most = 9, over = null) {
    const c = this.ctx;
    const [t, d] = PIECES[name];
    const s = c.createBufferSource();
    const g = c.createGain();
    s.buffer = this.v.buf;
    s.playbackRate.value = rate;
    g.gain.value = level;
    s.connect(g);
    g.connect(to);
    s.start(0, t, Math.min(d, most));
    this.shots.add(s);
    s.onended = () => {
      this.shots.delete(s);
      s.disconnect();
      g.disconnect();
      if (over) {
        over();
      }
    };
  }

  /*
   * Once a frame. `ear` is { x, z, rx, rz }: where it is heard from and which
   * way is right. `down` is a rider on the ground, and `thrill` how much there
   * is to see, for a crowd that wants more than somebody going by
   * (./drift/stands.js).
   */
  frame(dtMs, ear, down, thrill = 1) {
    if (!this.ready) {
      return;
    }
    this.wait -= dtMs;
    this.mood = Math.max(0, this.mood - dtMs / 2600);
    if (Boolean(down) !== this.down) {
      this.down = Boolean(down);
      if (down) {
        this.groan();
      } else {
        /* up again, and they let the rider know it */
        this.mood = Math.max(this.mood, 0.75);
      }
    }
    if (this.wait > 0) {
      return;
    }
    const dt = (EVERY - Math.min(0, this.wait)) / 1000;
    this.wait = EVERY;
    for (let i = this.live.length - 1; i >= 0; i -= 1) {
      const L = this.live[i];
      L.d = Math.hypot(L.g.x - ear.x, L.g.z - ear.z);
      if (L.d > FAR) {
        this.leave(L);
        this.live.splice(i, 1);
      }
    }
    for (const g of this.groups) {
      const dx = g.x - ear.x;
      const dz = g.z - ear.z;
      if (dx > NEAR || dx < -NEAR || dz > NEAR || dz < -NEAR || this.live.some((L) => L.g === g)) {
        continue;
      }
      const d = Math.hypot(dx, dz);
      if (d >= NEAR) {
        continue;
      }
      if (this.live.length >= MOST) {
        /* the furthest makes room, if it is well further */
        let k = 0;
        for (let i = 1; i < this.live.length; i += 1) {
          k = this.live[i].d > this.live[k].d ? i : k;
        }
        if (this.live[k].d < d + 10) {
          continue;
        }
        this.leave(this.live[k]);
        this.live.splice(k, 1);
      }
      this.join(g, d);
    }
    for (const L of this.live) {
      const { g } = L;
      /* how fast it is coming, and none of it across a cut in a film */
      const by = (L.was - L.d) / dt;
      L.was = L.d;
      L.close += ((Math.abs(by) < 40 ? by : 0) - L.close) * 0.3;
      /* they see the rider and go up at once, and take their time coming down */
      const seen = down ? 0.12 : (L.close > 1.5 && L.d < 48 ? 1 : (L.d < 14 ? 0.8 : 0.3)) * thrill;
      L.up += (Math.min(1, seen + this.mood) - L.up) * Math.min(1, dt * (seen > L.up ? 3.6 : 0.7));
      /* a crowd goes by: at nine metres it is half what it is at the tape, or
       * one after another down a race track they are a din and nobody passes */
      const near = 1 / (1 + (L.d / 9) ** 2);
      /* and nobody shouts on one breath */
      L.breath += dt;
      const swell = 0.8 + 0.2 * Math.sin(L.breath * 2.3 + g.at * 40) * Math.sin(L.breath * 0.9 + g.at * 17);
      const S = L.said;
      S[0] = this.to(L.cheer.gain, S[0], CHEER * g.loud * near * swell * (0.15 + 0.85 * L.up), 0.07);
      if (L.bells) {
        S[1] = this.to(L.bells.gain, S[1], BELLS * g.bells * (1 / (1 + (L.d / 16) ** 2)) * (0.3 + 0.7 * L.up), 0.06);
      }
      const bend = Math.max(0.93, Math.min(1.07, 1 / (1 - L.close / SOUND)));
      if (Math.abs(bend - S[2]) > 0.003) {
        S[2] = bend;
        L.src[0].playbackRate.setTargetAtTime(g.voice * bend, this.ctx.currentTime, 0.08);
        if (L.src[1]) {
          L.src[1].playbackRate.setTargetAtTime(g.ring * bend, this.ctx.currentTime, 0.08);
        }
      }
      const hz = 1500 + 11000 * near;
      if (Math.abs(hz - S[3]) > 120) {
        S[3] = hz;
        L.air.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.08);
      }
      if (L.pan.pan) {
        const side = ((g.x - ear.x) * ear.rx + (g.z - ear.z) * ear.rz) / Math.max(5, L.d);
        S[4] = this.to(L.pan.pan, S[4], 0.8 * Math.max(-1, Math.min(1, side)), 0.06);
      }
      /* the horn is let off as the rider comes up to it, once */
      if (g.horn && !L.blown && !down && thrill > 0.5 && L.close > 2 && L.d < (24 + 14 * g.at) * this.horns) {
        L.blown = 1;
        this.shot(g.horn, HORN * this.horns * (g.horn === 'horn' ? 1 : 0.85), 0.93 + 0.12 * g.ring, L.air);
      }
    }
  }

  /* A jump cleared, or the line: whoever is in hearing lets go, from where
   * they stand, and nobody where there is nobody. `least` is a crowd that is
   * certain to be there. */
  roar(big, least = 0) {
    if (!this.ready) {
      return;
    }
    let best = null;
    for (const L of this.live) {
      best = !best || L.d < best.d ? L : best;
    }
    const near = best ? best.g.loud / (1 + (best.d / 26) ** 2) : 0;
    const level = Math.max(near, least) * (big ? 1 : 0.7);
    this.mood = Math.max(this.mood, big ? 1 : 0.6);
    if (level > 0.04) {
      this.shot('roar', ROAR * this.horns * level, big ? 1 : 1.06, near > least ? best.air : this.out);
    }
  }

  /* Somebody has come off in front of them: the roar run slow and dark, and
   * let go of in a second and a half, which is what "oh!" is from forty people
   * at once. The nearest say it, and only if they are near enough to see. */
  groan() {
    let best = null;
    for (const L of this.live) {
      best = L.d < 34 && (!best || L.d < best.d) ? L : best;
    }
    if (!best) {
      return;
    }
    const c = this.ctx;
    const dark = c.createBiquadFilter();
    const fall = c.createGain();
    dark.type = 'lowpass';
    dark.frequency.setValueAtTime(1500, c.currentTime);
    dark.frequency.setTargetAtTime(420, c.currentTime + 0.15, 0.5);
    fall.gain.setValueAtTime(1, c.currentTime);
    fall.gain.setTargetAtTime(0, c.currentTime + 0.45, 0.32);
    dark.connect(fall);
    fall.connect(best.pan);
    this.shot('roar', (GROAN * this.horns * best.g.loud) / (1 + (best.d / 20) ** 2), 0.66, dark, 1.7, () => {
      dark.disconnect();
      fall.disconnect();
    });
  }

  dispose() {
    for (const L of this.live.splice(0)) {
      this.leave(L);
    }
    for (const s of this.shots) {
      s.stop();
    }
    this.shots.clear();
  }
}

/* The pieces beside the bike, which has tyres and wind of its own. */
const CHEER = 1.5;
const BELLS = 2.1;
const HORN = 1.5;
const ROAR = 2.2;
const GROAN = 3.4;
