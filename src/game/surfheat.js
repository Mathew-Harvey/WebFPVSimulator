/*
 * surfheat.js: the other three in a heat (./surf.js), and what goes on in their
 * heads. Each looks at the set as it comes in, lets a wave go by that is not
 * theirs, and surfs the ones they take for what they need from them: out in
 * front they are careful, and a long way behind with one wave left they go for
 * all of it, and that is when they fall.
 *
 * THEIR MARKS ARE THE PANEL'S, for the ride anybody can watch: the same bot on
 * the same water with no help, and the same card as the player's. Until
 * 2026-12-25 a rival's mark was the player's own average with a die thrown at
 * it, beside a ride that was somebody else's. What is still made to suit is who
 * turns up: the three are about as good as this player has been over their last
 * heats, one of them a little better. And a wave of theirs that comes to nothing
 * is mostly gone at again, unseen, before it is their mark: somebody that good
 * would have ridden it, and three noughts on a board is nobody to race. One in
 * six stands however it went, and what stands is a ride they had, never a number.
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

import { STYLES } from './surfbot.js';
import { WAVES, heatOf } from './surfjudge.js';
import { promise, rideSteps } from '../maps/surf/takes.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
/* What the best two waves of somebody that good come to, a wave, on the ones they
 * pick: as it was measured, over nine spots at three sizes. Under nought is
 * somebody who has not surfed for long. */
const GRADE = [[2.2, -0.7], [2.6, -0.5], [3.55, -0.2], [5, 0.06], [7.1, 0.38], [8.5, 0.7], [9.2, 0.98]];
export function skillFor(mark) {
  let i = 0;
  while (i < GRADE.length - 2 && GRADE[i + 1][0] < mark) {
    i += 1;
  }
  const [a, b] = [GRADE[i], GRADE[i + 1]];
  return a[1] + (b[1] - a[1]) * clamp((mark - a[0]) / (b[0] - a[0]), 0, 1);
}

/*
 * AND AS GOOD AT THIS SPOT AS THAT IS ANYWHERE. The same hands are worth twice
 * as much at one spot as at the next: at Cannon Reef all but the best of them
 * came in with a two, whoever they were up against, and somebody who had a four
 * of their own won there every time. So each spot says what a wave by hands
 * this good comes to there (AT, sixty waves of each, Heavy), and whoever is to
 * be as good as all that is found by it: the hands that are worth there what
 * those would be on the nine of them together.
 */
const AT = [-0.7, -0.4, -0.2, 0, 0.2, 0.4, 0.7, 1];
const COMES_TO = {
  surf: [1.9, 2.6, 2.9, 4.2, 6, 7.5, 8.6, 8.7],
  surfmotu: [1.5, 1.8, 2.1, 2.5, 3.5, 5.1, 6.9, 7.7],
  surfforte: [3.8, 4.1, 4.2, 4.2, 4.8, 5.3, 5.6, 6.3],
  surfniho: [2.2, 2.4, 3.1, 4.2, 5.8, 7.4, 8.4, 8.4],
  surffog: [2.4, 2.7, 4.7, 6.3, 7.4, 8.2, 8.3, 8.3],
  surfstair: [1.8, 2.2, 3.2, 4.1, 5.1, 6.6, 7.8, 8.4],
  surfbank: [3.3, 4, 4.5, 5.6, 6.1, 7.2, 7.5, 8.1],
  surfcannon: [1.7, 1.8, 1.9, 2.1, 3.4, 6.2, 8.1, 8.1],
  surfbanshee: [1.5, 1.8, 2.3, 3.5, 5.3, 6.9, 7.9, 7.9],
};
const ALL = AT.map((_, i) => Object.values(COMES_TO).reduce((n, l) => n + l[i], 0) / Object.keys(COMES_TO).length);
/* `v` of the rising list `from`, in `to`. */
const across = (v, from, to) => {
  let i = 0;
  while (i < from.length - 2 && from[i + 1] < v) {
    i += 1;
  }
  return to[i] + (to[i + 1] - to[i]) * clamp((v - from[i]) / Math.max(1e-6, from[i + 1] - from[i]), 0, 1);
};
export function skillAt(id, mark) {
  const skill = skillFor(mark);
  const here = COMES_TO[id];
  return here ? across(across(skill, AT, ALL), here, AT) : skill;
}

/* One rival who is good for a little under what the player is, one about there,
 * and one to chase. */
export const RIVALS = [0.79, 0.96, 1.12];

/* What a wave has to come to for that, how many more goes there are at it, and
 * how often it stands all the same: a fall is part of it. */
const WORTH = 1.5;
const GOES = 5;
const STANDS = 0.16;
/* And how much over what they are good for the best of luck makes it. */
const LUCK = 1.5;

export class Field {
  /*
   * `who` are the three, by NAMES; `each`, what this player is marked for a
   * wave as a rule, and `gaps` how much of that each of the three is good for.
   */
  constructor(brk, who, each, gaps, seed = 1) {
    this.brk = brk;
    this.seed = seed;
    this.n = 0;
    this.busy = null;
    this.all = who.map((w, i) => ({
      who: w,
      aim: each * gaps[i],
      skill: skillAt(brk.spot && brk.spot.id, each * gaps[i]),
      /* the wave of the set they looked at last, and how many of those that
       * came in since the one before they did not want */
      at: -1,
      let: [],
      push: [],
      needs: [],
      need: 0,
      rides: [],
      marks: [],
    }));
  }

  rnd() {
    this.seed = (Math.imul(this.seed ^ (this.seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return this.seed / 4294967296;
  }

  /*
   * HOW MUCH THEY WANT OF THE NEXT ONE, 0 to 1. `top` is the best total of
   * anybody else so far. With a wave in hand nobody is in a hurry; on the last
   * of them it is the mark they need against the mark they are good for.
   */
  wants(R, top) {
    const left = WAVES - R.marks.length;
    if (!R.marks.length) {
      return 0.5;
    }
    const need = top - Math.max(...R.marks) + 0.1;
    R.need = left > 1 ? 0 : need;
    const v = 0.45 + (need - R.aim) / (left > 1 ? 9 : 4.5);
    return clamp(v, left > 1 ? 0.3 : 0.1, 1);
  }

  /* WHICH WAVE: the first that comes along that is good enough, and what that
   * is goes up with what they need and down as the set runs out. A good eye
   * sees what is coming, and the other sort sees something. */
  picks(R, push) {
    const n = this.brk.set.length;
    const left = WAVES - R.marks.length;
    const style = STYLES[R.who];
    const looks = Array.from({ length: n }, (_, k) => promise(this.brk, k, style) + (this.rnd() - 0.5) * 0.6 * (1.05 - R.skill));
    const good = looks.reduce((a, v) => a + v, 0) / n;
    let k = R.at + 1;
    while (n - k > left && looks[k] < good * (0.75 + 0.45 * push)) {
      k += 1;
    }
    return k;
  }

  /* The n'th wave of each of them, stopping for breath. `mine` is what the
   * player has been marked so far. */
  * steps(n, mine) {
    const tops = (but) => Math.max(0, heatOf(mine).total, ...this.all.filter((q) => q !== but).map((q) => heatOf(q.marks.slice(0, n)).total));
    const want = this.all.map((R) => this.wants(R, tops(R)));
    for (let i = 0; i < this.all.length; i += 1) {
      const R = this.all[i];
      const k = this.picks(R, want[i]);
      let ride = yield* rideSteps(this.brk, k, R.who, R.skill, 1 + Math.floor(this.rnd() * 1e6), want[i]);
      /* A HEAT IS THE WAVES THAT CAME TO SOMETHING. Anybody in one rides more
       * than three, and the ones that were next to nothing are nobody's to
       * watch: so they have another go, and now and then it is what it was */
      const worth = this.rnd() < STANDS ? 0 : Math.max(WORTH, 0.55 * R.aim);
      /* NOR IS IT A HEAT WHEN ONE OF THEM IS IN ANOTHER. Hands that are worth a
       * two came out of two barrels with a nine now and then, up against
       * somebody on their first wave, and that was the heat (one wave in nine
       * at some spots, 2026-12-25). Luck is let have this much. */
      const most = LUCK * R.aim + 0.9;
      const off = (v) => Math.max(worth - v, v - most, 0);
      for (let go = 0; go < GOES && off(ride.mark) > 0; go += 1) {
        const less = ride.mark > most ? 0.2 * (go + 1) : 0;
        const next = yield* rideSteps(this.brk, k, R.who, R.skill - less, 1 + Math.floor(this.rnd() * 1e6), want[i]);
        ride = off(next.mark) < off(ride.mark) ? next : ride;
      }
      R.let.push(k - R.at - 1);
      R.push.push(want[i]);
      R.needs.push(R.need);
      R.at = k;
      R.rides.push(ride);
      R.marks.push(ride.mark);
    }
  }

  /* `ms` more of working out the first `n` waves of each; whether it is done. */
  learn(n, mine, ms = Infinity) {
    const until = ms === Infinity ? Infinity : performance.now() + ms;
    while (this.n < n) {
      this.busy = this.busy || this.steps(this.n, mine.slice(0, this.n));
      if (this.busy.next().done) {
        this.busy = null;
        this.n += 1;
      } else if (until !== Infinity && performance.now() >= until) {
        return false;
      }
    }
    return true;
  }
}
