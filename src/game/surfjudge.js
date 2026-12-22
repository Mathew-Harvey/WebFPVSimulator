/*
 * surfjudge.js: what a wave was worth, and a heat of them. No browser in it.
 *
 * A wave is scored the way a panel scores one, nought to ten: how critical,
 * how varied, how clean. The first turn off a lip says a lot and the sixth
 * the same says little, so each repeat counts for less, and the whole is
 * bent over so that a ten is a wave nobody forgets and not a long one. A
 * barrel is only scored if the surfer came out of it.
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
const BEND = 7.6;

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
  }

  /* One more thing done: what it added, in points of the ten. */
  add(t) {
    const n = this.names[t.name] || 0;
    this.names[t.name] = n + 1;
    const fresh = this.kinds[t.kind] ? 1 : 1.12;
    this.kinds[t.kind] = (this.kinds[t.kind] || 0) + 1;
    this.sum += t.pts * REPEAT ** n * fresh;
    this.tube += t.secs || 0;
    const was = this.score;
    this.score = 10 * (1 - Math.exp(-this.sum / BEND));
    const row = {
      name: t.name, kind: t.kind, secs: t.secs || 0, plus: this.score - was,
    };
    this.list.push(row);
    return row;
  }

  /* The score with `pts` more on it, for one still being earned. */
  with(pts) {
    return pts > 0 ? 10 * (1 - Math.exp(-(this.sum + pts) / BEND)) : this.score;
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
