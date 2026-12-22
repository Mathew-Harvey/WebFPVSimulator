/*
 * surfjudge.js: what a wave was worth, and a heat of them. No browser in it.
 *
 * A wave is scored the way a panel scores one, nought to ten: how critical,
 * how varied, how clean. The first turn off a lip says a lot and the sixth
 * the same says little, so each repeat counts for less, and the whole is
 * bent over so that a ten is a wave nobody forgets and not a long one. A
 * barrel is only scored if the surfer came out of it.
 *
 * FLOW is one move into the next. Each fills it by what it was worth and it
 * runs out while nothing is done, so a wave surfed is worth more than the same
 * moves with a rest between. It keeps in a barrel and in the air, where waiting
 * is the move.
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
const REPEAT = 0.74;
/* and the same sort of thing by another name, a little */
const SORT = 0.88;
const BEND = 7.8;
/* Flow: the most it adds, how long it keeps, and how long it takes to go, s. */
const FLOW_MOST = 0.6;
const FLOW_KEEP = 2.2;
const FLOW_GONE = 4.5;

/* What a panel shouts, by score. */
export const SHOUTS = [
  [9.5, 'PERFECT'], [8, 'HUGE'], [6, 'HEAVY'], [4, 'SOLID'], [2, 'CLEAN'], [0, 'PADDLE BACK'],
];
export function shoutOf(score) {
  return SHOUTS.find(([s]) => score >= s)[1];
}

export class WaveCard {
  constructor() {
    this.reset();
  }

  reset() {
    this.list = [];
    this.names = {};
    this.kinds = {};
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

  /* One more thing done: what it added, in points of the ten. */
  add(t) {
    const n = this.names[t.name] || 0;
    this.names[t.name] = n + 1;
    const like = this.kinds[t.kind] || 0;
    const fresh = like ? SORT ** Math.min(6, like) : 1.12;
    this.kinds[t.kind] = like + 1;
    const at = t.at || 0;
    const times = t.at === undefined ? 1 : this.times(at);
    this.sum += t.pts * REPEAT ** n * fresh * times;
    if (t.at !== undefined && t.pts > 0.12) {
      this.full = Math.min(1, this.flow(at) + (0.12 + 0.2 * Math.min(1.4, t.pts)) * (n ? 0.6 : 1));
      this.fullAt = at;
    }
    this.tube += t.secs || 0;
    const was = this.score;
    this.score = 10 * (1 - Math.exp(-this.sum / BEND));
    const row = {
      name: t.name, kind: t.kind, secs: t.secs || 0, plus: this.score - was, times, spins: t.spins || 0, held: t.held || 0, grab: t.grab || '', flips: t.flips || 0, neat: Boolean(t.neat),
    };
    this.list.push(row);
    return row;
  }

  /* The score with `pts` more on it, for one still being earned. */
  with(pts, at) {
    const times = at === undefined ? 1 : this.times(at);
    return pts > 0 ? 10 * (1 - Math.exp(-(this.sum + pts * times) / BEND)) : this.score;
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

/* A heat's waves in marks: the total of the best two, and which they are. */
export function heatOf(marks) {
  const order = marks.map((m, i) => [m, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, COUNT);
  return {
    total: Math.round(order.reduce((n, [m]) => n + m, 0) * 10) / 10,
    counted: order.map(([, i]) => i),
  };
}
