/*
 * judge.js: what a run is worth. Pure: no Three.js, no DOM.
 *
 * TWO SCORES, because a driver wants two things of one. While they drive, the
 * POINTS: what a slide is earning right now, by its angle and its speed,
 * times a multiplier that every link, clip and brush with a wall puts up, and
 * all of it lost to a spin or a hard hit before it is banked by straightening
 * up. That is the risk. And at the end, out of a hundred, what a judges'
 * tower gives a qualifying run: LINE, how the clipping points and zones were
 * met, ANGLE, how much of it was held where it counts, and STYLE, the speed,
 * the commitment and how smooth it was. Those are a drift championship's own
 * three, and the mark is the one a run is remembered by.
 *
 * IN A TANDEM the lead is judged as a run is, and the chase half on the run
 * and half on how close they sat and how well they copied the lead's angle.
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

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/* A slide begins past the first, rad, and is over when it has been under it
 * this long, ms; and it needs some speed, m/s. */
export const SLIDE = 0.21;
const OVER_MS = 950;
const SLIDE_V = 5;
/* Past this the car is round. */
const SPUN = 1.95;
/* The angle that is all of the marks for angle, rad: about 48 degrees. */
const FULL = 0.84;
const MOST_X = 8;
/* A hit this hard, m/s, ends a slide; under it, it is a rub. */
const HARD = 2.6;
/* How near a wall, m, a tail is for it to be called. */
const BRUSH = 0.75;

export const GRADES = [[90, 'S'], [80, 'A'], [68, 'B'], [54, 'C'], [38, 'D'], [0, 'E']];
export const gradeOf = (n) => GRADES.find((g) => n >= g[0])[1];

export class Judge {
  constructor(course) {
    this.C = course;
    this.events = [];
    this.reset();
  }

  reset() {
    this.points = 0;
    this.pot = 0;
    this.x = 1;
    this.sliding = false;
    this.side = 0;
    this.under = 0;
    this.slideMs = 0;
    this.linkMs = 1e9;
    this.brushMs = 0;
    this.links = 0;
    this.spins = 0;
    this.hits = 0;
    this.offMs = 0;
    this.best = 0;
    this.topAngle = 0;
    this.topSpeed = 0;
    this.longest = 0;
    this.lost = 0;
    this.breaks = 0;
    this.spun = false;
    /* what each mark was met with, 0 to 1, or -1 not yet: over a run of
     * more than one lap, the best of the laps' halves is the mean */
    const n = this.C.marks.length;
    this.got = new Float32Array(n).fill(-1);
    this.sum = new Float32Array(n);
    this.met = new Uint8Array(n);
    this.now = new Float32Array(n);
    this.open = -1;
    /* sums over the corners only, where a slide is wanted */
    this.cornerT = 0;
    this.angleT = 0;
    this.speedT = 0;
    this.slideT = 0;
    this.steerT = 0;
    this.swaps = 0;
    this.wasSteer = 0;
    this.closeT = 0;
    this.matchT = 0;
    this.leadT = 0;
    this.near = 0;
    this.doorMs = 0;
    this.doorT = 0;
    this.events.length = 0;
  }

  say(kind, extra) {
    this.events.push({ kind, ...extra });
  }

  /*
   * One look, of dt seconds. `on` is where the car is on the course (find),
   * `hit` what it touched, `gap` how far its tail is from the nearest wall,
   * and `lead`, when it chases, { slip, gap } of the car ahead, gap being
   * bumper to bumper.
   */
  step(dt, car, on, hit, gap = 9, lead = null) {
    const { C } = this;
    const a = car.slip < 0 ? -car.slip : car.slip;
    const v = car.speed;
    const ms = dt * 1000;
    const off = Math.abs(on.d) > C.half + 1.1;
    this.topSpeed = Math.max(this.topSpeed, v);
    if (off && v > 3) {
      this.offMs += ms;
    }

    /* round, or stopped facing back up the road */
    if (a > SPUN && v > 2) {
      if (!this.spun) {
        this.spun = true;
        this.spins += 1;
        this.lose('spin');
      }
    } else if (a < 1.2) {
      this.spun = false;
    }
    if (hit && hit.v > HARD) {
      this.hits += 1;
      this.lose(hit.car ? 'bang' : 'hit');
      hit.v = 0;
      hit.car = false;
    } else if (hit && hit.v > 0.5 && this.sliding && this.x > 1) {
      /* a tap: the slide goes on for less */
      this.x = Math.max(1, this.x - 1);
      this.hits += 0.25;
      this.say('tap');
      hit.v = 0;
      hit.car = false;
    }

    const good = a > SLIDE && a < SPUN && v > SLIDE_V && !off;
    this.linkMs += ms;
    if (good) {
      const side = car.slip < 0 ? 1 : -1;
      if (!this.sliding) {
        this.sliding = true;
        this.slideMs = 0;
        this.side = side;
        this.say('start');
      } else if (side !== this.side) {
        /* over the other way without straightening up between */
        this.side = side;
        this.links += 1;
        this.up(1);
        this.say('link', { n: this.links });
      }
      this.under = 0;
      this.slideMs += ms;
      this.topAngle = Math.max(this.topAngle, a);
      const w = clamp((a - 0.12) / (FULL - 0.12), 0, 1.15);
      this.pot += dt * 260 * w * clamp(v / 17, 0.2, 1.6);
      if (gap < BRUSH && gap > 0.02) {
        this.brushMs += ms;
        if (this.brushMs > 260 && this.brushMs - ms <= 260) {
          this.up(1);
          this.pot += 250;
          this.say('brush');
        }
      } else if (gap > BRUSH * 1.6) {
        this.brushMs = 0;
      }
    } else if (this.sliding) {
      this.under += ms;
      if (this.under > OVER_MS || off) {
        this.bank();
      }
    }
    this.marks(dt, car, on, a);

    /* the corners, for the hundred */
    const c = this.cornerAt(on.s);
    if (c) {
      this.cornerT += dt;
      this.angleT += dt * clamp(a / FULL, 0, 1) * (off ? 0.3 : 1) * (a > SPUN ? 0 : 1);
      this.speedT += dt * clamp(v / Math.sqrt(8.8 * Math.max(9, c.radius)), 0, 1.1);
      this.slideT += good ? dt : 0;
      /* hands: how much sawing at the wheel the slide took */
      this.steerT += Math.abs(car.steerAt - this.wasSteer);
    }
    this.wasSteer = car.steerAt;

    if (lead) {
      if (c || Math.abs(lead.slip) > SLIDE) {
        this.leadT += dt;
        const close = clamp(1 - (lead.gap - 0.9) / 8, 0, 1);
        this.near = close;
        this.closeT += dt * close;
        this.matchT += dt * close * clamp(1 - Math.abs(Math.abs(lead.slip) - a) / 0.6, 0, 1) * (lead.slip * car.slip >= 0 ? 1 : 0.4);
        if (good && close > 0.62) {
          this.pot += dt * 260 * close;
          this.doorT += dt;
          this.doorMs += ms;
          if (this.doorMs > 900) {
            this.doorMs = -1500;
            this.up(1);
            this.say('doors');
          }
        }
      }
    }
  }

  cornerAt(s) {
    const { corners, closed, length } = this.C;
    for (let i = 0; i < corners.length; i += 1) {
      const c = corners[i];
      let t = s - c.s0;
      if (closed && t < -1) {
        t += length;
      }
      if (t >= -1 && t <= c.length + 2) {
        return c;
      }
    }
    return null;
  }

  up(n) {
    this.x = Math.min(MOST_X, this.x + n);
  }

  bank() {
    if (!this.sliding) {
      return;
    }
    const n = Math.round(this.pot * this.x);
    this.sliding = false;
    this.longest = Math.max(this.longest, this.slideMs);
    if (n > 60) {
      this.points += n;
      this.best = Math.max(this.best, n);
      this.say('bank', { n, x: this.x, ms: this.slideMs });
    }
    this.breaks += 1;
    this.pot = 0;
    this.x = 1;
    this.under = 0;
  }

  lose(why) {
    const n = Math.round(this.pot * this.x);
    this.lost += n;
    this.sliding = false;
    this.pot = 0;
    this.x = 1;
    this.under = 0;
    this.say(why, { n });
  }

  /* The mark that is being passed. */
  marks(dt, car, on, a) {
    const { C } = this;
    const hl = car.spec.length / 2;
    const hw = car.spec.width / 2;
    for (let i = 0; i < C.marks.length; i += 1) {
      const m = C.marks[i];
      if (m.kind === 'clip') {
        let t = on.s - m.s;
        if (C.closed) {
          t = t > C.length / 2 ? t - C.length : (t < -C.length / 2 ? t + C.length : t);
        }
        if (t > -7 && t < 7) {
          /* how near the car's side comes to the post */
          const px = m.x - car.x;
          const pz = m.z - car.z;
          const f = Math.abs(px * car.hx + pz * car.hz) - hl;
          const s = Math.abs(-px * car.hz + pz * car.hx) - hw;
          const g = Math.sqrt(Math.max(0, f) ** 2 + Math.max(0, s) ** 2);
          const q = clamp(1 - (g - 0.35) / m.reach, 0, 1) * (a > SLIDE ? 1 : 0.35);
          if (this.met[i] !== 1) {
            this.met[i] = 1;
            this.now[i] = 0;
          }
          if (q > this.now[i]) {
            this.now[i] = q;
          }
        } else if (this.met[i] === 1) {
          this.close(i, this.now[i]);
        }
      } else {
        let t = on.s - m.s0;
        if (C.closed && t < -C.length / 2) {
          t += C.length;
        } else if (C.closed && t > C.length / 2) {
          t -= C.length;
        }
        if (t >= 0 && t <= m.len) {
          if (this.met[i] !== 1) {
            this.met[i] = 1;
            this.now[i] = 0;
          }
          /* the tail's place across the road */
          const sx = -(car.hx * on.hz) + car.hz * on.hx;
          const tail = on.d - sx * hl * 0.8;
          const deep = clamp(1 - (Math.abs(tail - m.d) - m.wide / 2 - 0.2) / 2.2, 0, 1);
          this.now[i] += (dt * Math.max(1, car.speed) / m.len) * deep * (a > SLIDE ? 1 : 0.2);
        } else if (this.met[i] === 1) {
          this.close(i, clamp(this.now[i] * 1.15, 0, 1));
        }
      }
    }
  }

  close(i, q) {
    const m = this.C.marks[i];
    this.met[i] = 2;
    this.sum[i] += q;
    this.got[i] = Math.max(this.got[i], q);
    if (q > 0.55) {
      this.up(1);
      if (this.sliding) {
        this.pot += 200 * q;
      }
    }
    this.say(m.kind, { q, i, name: m.name });
  }

  /* The hundred, after `laps` of the marks. */
  verdict(laps = 1) {
    const n = this.C.marks.length;
    let line = 0;
    for (let i = 0; i < n; i += 1) {
      line += Math.min(1, this.sum[i] / laps);
    }
    line = n ? line / n : clamp(this.slideT / Math.max(1, this.cornerT), 0, 1);
    const T = Math.max(0.5, this.cornerT);
    const angle = clamp((this.angleT / T) * 1.22, 0, 1);
    const speed = clamp((this.speedT / T - 0.45) / 0.5, 0, 1);
    const linked = clamp(this.slideT / T, 0, 1);
    const saw = this.steerT / T;
    const smooth = clamp(1 - (saw - 0.9) / 2.6, 0, 1) * linked;
    const fine = this.spins * 14 + Math.min(18, this.hits * 4) + Math.min(14, this.offMs / 450);
    const L = Math.round(40 * line);
    const A = Math.round(30 * angle);
    const S = Math.round(12 * speed * linked + 9 * linked + 9 * smooth);
    const total = clamp(L + A + S - Math.round(fine), 0, 100);
    return {
      total, line: L, angle: A, style: S, fine: Math.round(fine), grade: gradeOf(total), points: this.points, best: this.best, topAngle: this.topAngle, topSpeed: this.topSpeed, longest: this.longest, links: this.links, door: this.doorT, spins: this.spins, hits: Math.floor(this.hits),
    };
  }

  /* A chase: half the run, half how close it was sat and copied. */
  chaseVerdict(laps = 1) {
    const v = this.verdict(laps);
    const T = Math.max(1, this.leadT);
    const close = clamp((this.closeT / T) * 1.25, 0, 1);
    const copy = clamp((this.matchT / T) * 1.35, 0, 1);
    v.close = Math.round(30 * close);
    v.copy = Math.round(20 * copy);
    v.run = Math.round(v.total / 2);
    v.total = clamp(v.run + v.close + v.copy, 0, 100);
    v.grade = gradeOf(v.total);
    return v;
  }
}

/* The marks' own places in the world, once, for the judge and the paint. */
export function seatMarks(C, at) {
  const p = {};
  for (const m of C.marks) {
    at(C, m.s, m.d, p);
    m.x = p.x;
    m.z = p.z;
    m.hx = p.hx;
    m.hz = p.hz;
  }
  return C;
}
