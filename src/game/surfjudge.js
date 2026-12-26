/*
 * surfjudge.js: what a wave was worth, and a heat of them. No browser in it.
 *
 * WHAT A MARK IS MADE OF, nought to ten. The barrel and the drop first, for
 * they are what a big wave is ridden for; then turns, where the lip is; and an
 * air is a flourish. The model says what each thing was worth in itself
 * (./surfmodel.js) and this says what it was worth on this wave:
 *
 *   parts     a wave is three parts, start, middle and end, and each is judged
 *             afresh, so a whole wave surfed is worth clearly more than the
 *             first half of it. It was one list from end to end, and the
 *             second half of a wave was worth a mark at most
 *   again     in one part, the same move again counts for less, and the same
 *             sort of move by another name for a little less
 *   airs      are all one move, however they are called, for the whole wave:
 *             all of the first, half of the second, a fifth of the third. And
 *             one after another they are a hop: it takes a turn or a barrel to
 *             have earned the next. Hands on a fixed beat with the eyes shut
 *             were nine points a wave
 *   the bend  the whole is bent over, so that a six is a good wave and a ten
 *             is one nobody forgets; and there is a ten. And a little under at
 *             the bottom, so that one thing done is not half a wave
 *
 * A barrel is only scored if the surfer came out of it, and ticks up on the
 * way (running()).
 *
 * FLOW is one move into the next. Each fills it by what it was worth and it
 * runs out while nothing is done, so turns linked are worth more than the same
 * ones with a rest between. It keeps in a barrel and in the air, where waiting
 * is the move, and what it adds to is turns and airs: how long a barrel was
 * and how far a drop fell are what they are.
 *
 * A heat is three waves and the best two count, out of twenty.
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

export const WAVES = 3;
export const COUNT = 2;
/* The same move again in one part of a wave, and a second barrel in it, which
 * is no less of a barrel. */
const REPEAT = 0.62;
const TUBES = 0.85;
/* and the same sort of thing by another name, a little */
const SORT = 0.8;
/* The airs of a wave, and none after them; and the least of a turn that has
 * earned another. */
const AIRS = [1, 0.5, 0.2];
const EARNED = 0.4;
/* A turn there is enough of to be sick of, in points. One of a tenth of that is a
 * tenth of a repeat: a wiggle at the top of a wave had made less of every
 * real turn after it. */
const FULL = 0.5;
const BEND = 8;
const STEEP = 1.2;
const TOP = 10.8;
/* The most that turning is worth in one part of a wave, however much of it
 * there is: a wave of turns and nothing else is a good one, and no more. And
 * what of that there is for the one turn over and over, which is all that hands
 * on a beat can do. */
const TURNS = 1.9;
const ONE = 0.42;
/* Flow: the most it adds, how long it keeps, and how long it takes to go, s. */
const FLOW_MOST = 0.3;
const FLOW_KEEP = 2.2;
const FLOW_GONE = 4.5;

/* What a panel shouts, by score. */
export const SHOUTS = [
  [9.5, 'PERFECT'], [8, 'HUGE'], [6, 'HEAVY'], [4, 'SOLID'], [2, 'CLEAN'], [0, 'PADDLE BACK'],
];
export function shoutOf(score) {
  return SHOUTS.find(([s]) => score >= s)[1];
}

const bent = (sum) => (sum > 0 ? Math.min(10, TOP * (1 - Math.exp(-((sum / BEND) ** STEEP)))) : 0);

export class WaveCard {
  constructor() {
    this.reset();
  }

  reset() {
    this.list = [];
    this.names = {};
    this.kinds = {};
    this.airs = 0;
    this.earned = false;
    this.turned = [];
    this.sorts = [];
    this.sum = 0;
    this.score = 0;
    this.tube = 0;
    this.top = 0;
    this.full = 0;
    this.fullAt = 0;
  }

  /* How much of it there is at `at`, seconds into the wave, 0 to 1. */
  flow(at) {
    return Math.max(0, this.full - Math.max(0, at - this.fullAt - FLOW_KEEP) / FLOW_GONE);
  }

  /* What the next move is worth for it. */
  times(at) {
    return 1 + FLOW_MOST * this.flow(at);
  }

  /* Kept as it is: in a barrel, or in the air. */
  hold(at) {
    this.full = this.flow(at);
    this.fullAt = at;
  }

  /* What part of itself the next move called that is worth, for what has been
   * done already. */
  worth(kind, name, part = 0) {
    if (kind === 'air') {
      return this.earned ? AIRS[this.airs] || 0 : 0;
    }
    let n = this.names[`${part}${name}`] || 0;
    if (kind === 'turn') {
      /* a turn they have done to death is not new because the wave is */
      for (let p = 0; p < part; p += 1) {
        n += 0.5 * (this.names[`${p}${name}`] || 0);
      }
    }
    const like = this.kinds[`${part}${kind}`] || 0;
    if (kind === 'tube') {
      return TUBES ** like;
    }
    return REPEAT ** n * (like ? SORT ** Math.min(6, like) : 1);
  }

  /*
   * One more thing done: what it added, in points of the ten, and what it
   * would have been had it been the first of its kind (`whole`), for whoever
   * wants to say what repeats cost.
   */
  add(t) {
    const part = t.part || 0;
    const w = this.worth(t.kind, t.name, part);
    const at = t.at || 0;
    const flows = t.at !== undefined && (t.kind === 'turn' || t.kind === 'air' || t.kind === 'base');
    const times = flows ? this.times(at) : 1;
    const n = this.names[`${part}${t.name}`] || 0;
    const much = t.kind === 'turn' ? Math.min(1, t.pts / FULL) : 1;
    this.names[`${part}${t.name}`] = n + much;
    this.kinds[`${part}${t.kind}`] = (this.kinds[`${part}${t.kind}`] || 0) + much;
    if (t.kind === 'air') {
      if (w > 0) {
        this.airs += 1;
        this.earned = false;
      }
    } else if (t.kind === 'tube' || t.kind === 'drop' || (t.kind === 'turn' && t.pts >= EARNED)) {
      this.earned = true;
    }
    const was = this.score;
    const whole = bent(this.sum + t.pts * times) - was;
    let plus = t.pts * w;
    if (t.kind === 'turn' || t.kind === 'base') {
      const had = this.turned[part] || 0;
      if (t.kind === 'turn' && !n) {
        this.sorts[part] = (this.sorts[part] || 0) + 1;
      }
      const most = TURNS * (t.most || 1) * ((this.sorts[part] || 0) > 1 ? 1 : ONE);
      plus = Math.max(0, most - had) * (1 - Math.exp(-plus / most));
      this.turned[part] = had + plus;
    }
    plus *= times;
    this.sum += plus;
    if (t.at !== undefined && t.pts > 0.12 && w > 0) {
      this.full = Math.min(1, this.flow(at) + (0.12 + 0.2 * Math.min(1.4, t.pts)) * (n ? 0.6 : 1));
      this.fullAt = at;
    }
    /* a run ahead of the white water has its seconds too, and is no barrel */
    this.tube += t.kind === 'tube' ? t.secs || 0 : 0;
    this.score = bent(this.sum);
    const row = {
      name: t.name, kind: t.kind, secs: t.secs || 0, plus: this.score - was, whole, part, times, spins: t.spins || 0, held: t.held || 0, grab: t.grab || '', flips: t.flips || 0, neat: Boolean(t.neat), clean: Boolean(t.clean), fell: t.fell || 0,
    };
    this.list.push(row);
    return row;
  }

  /* The score with `pts` more on it, for a barrel they are still in. */
  with(pts, at, part = 0) {
    void at;
    return pts > 0 ? bent(this.sum + pts * this.worth('tube', '', part)) : this.score;
  }

  /*
   * The score as it runs: what `m` (./surfmodel.js) is in the middle of, a
   * barrel or a run in front of the white water, as if it were over, and what
   * coming out of a barrel clean would add left out. What a page counts up.
   */
  running(m) {
    if (m.state !== 'ride' || m.hands <= 0.15) {
      return this.score;
    }
    if (m.tube > 0.45) {
      return this.with(m.tubeWorth(true), m.ride, m.part());
    }
    return m.run > 1.2 ? bent(this.sum + m.runWorth() * this.worth('run', m.run > 4 ? 'Long run' : 'White water run', m.part())) : this.score;
  }

  /* The thing that made it, for the line under the score. */
  best() {
    return this.list.reduce((a, b) => (!a || b.plus > a.plus ? b : a), null);
  }

  /* What the panel holds up: to the tenth. */
  mark() {
    return Math.round(this.score * 10) / 10;
  }
}

/*
 * FIVE JUDGES, as a heat has: the highest and the lowest are struck out and the
 * mark is what the other three come to. The mark is worked out already, so this
 * is that the other way about: five cards that come to `v` and nothing else,
 * the same ones for the same `seed`. In tenths, none over ten; `out` are the two
 * that do not count.
 */
export function judgesOf(v, seed) {
  const mid = Math.round(v * 10);
  const n = Math.abs(Math.floor(seed * 7919));
  const a = Math.min(n % 3, 100 - mid);
  const low = Math.max(0, mid - a - 1 - ((n >> 2) % 3));
  const top = Math.min(100, mid + a + ((n >> 4) % 3));
  const cards = [mid - a, low, mid + a, mid, top];
  const turn = (n >> 6) % 5;
  const marks = cards.map((q, k) => cards[(k * 2 + turn) % 5] / 10);
  const lows = marks.indexOf(low / 10);
  return { marks, out: [lows, marks.lastIndexOf(top / 10)] };
}
/* A heat's waves in marks: the total of the best two, and which they are. */
export function heatOf(marks) {
  const order = marks.map((m, i) => [m, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, COUNT);
  return {
    total: Math.round(order.reduce((n, [m]) => n + m, 0) * 10) / 10,
    counted: order.map(([, i]) => i),
  };
}
