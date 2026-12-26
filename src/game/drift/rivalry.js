/*
 * rivalry.js: what a rival remembers of you.
 *
 * Every battle was the first one: whoever you had beaten four times running
 * came to the line as if they had never seen you, and drove another way for no
 * reason. They keep count now, on this machine and nowhere else. They say so on
 * the line, in a few words, and it has to do with how they drive: a way that beat
 * you is tried again, and one that did not is dropped (MANNERS in ./wits.js).
 *
 *   R = new Rivalry(kept)        what was kept of it, or nothing
 *   R.of(skill)                  { won, lost } by you, against Rookie, Pro, Legend
 *   R.told(skill, by, manner)    a battle is over: `by` is what you won it by,
 *                                below nought if they did
 *   R.manner(skill, many, now)   how they go about the next one
 *   R.greets(skill)              what they say before it, '' for nothing
 *   R.kept                       to be written down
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
/* a battle this near could have gone either way, and one this far could not */
const NEAR = 6;
const FAR = 30;

const HELLO = 'So you are the new one.';
const LINES = {
  near: 'So close last time. Not today.',
  far: 'I have been practising.',
  won: 'You won the last one. Enjoy it.',
  often: 'You again? I want this one.',
  lost: 'Back for more?',
  again: 'It worked last time. Watch.',
};

/* and before that, to somebody who only ever drives alone: from whichever of
 * them has not been beaten yet, and from all three to whoever has done that */
export const CALLS = [
  'I saw that. Race me?',
  'Tidy. Now do it with me on your door.',
  'You beat the other two. I am still here.',
  'All three of us, one after the other. Tonight?',
];

export class Rivalry {
  constructor(kept) {
    /* by skill: won and lost, how many of the same in a row (yours above
     * nought), what the last was won by, and how they drove it */
    this.kept = Array.isArray(kept) ? kept : [];
  }

  of(skill) {
    const q = this.kept[skill];
    return q && q.won >= 0 && q.lost >= 0 ? q : { won: 0, lost: 0, row: 0, by: 0, manner: -1 };
  }

  told(skill, by, manner) {
    const q = { ...this.of(skill) };
    const mine = by > 0;
    q[mine ? 'won' : 'lost'] += 1;
    q.row = mine ? Math.max(0, q.row) + 1 : Math.min(0, q.row) - 1;
    q.by = Math.round(by * 10) / 10;
    q.manner = manner;
    for (let k = this.kept.length; k < skill; k += 1) {
      this.kept[k] = null;
    }
    this.kept[skill] = q;
  }

  /* `now` is how whoever was last met drove, which is not met twice running
   * but by somebody who has just been beaten by it. */
  manner(skill, many, now, dice = Math.random) {
    const q = this.of(skill);
    if (q.row === -1 && q.manner >= 0 && q.manner < many) {
      return q.manner;
    }
    const was = now ?? (q.manner >= 0 ? q.manner : Math.floor(dice() * many));
    return (was + 1 + Math.floor(dice() * (many - 1))) % many;
  }

  /* Who has something to say about a run driven alone, null for nobody:
   * `cups` how the cup of this road was won, nought for not yet. */
  calls(cups = 0) {
    const k = [0, 1, 2].find((n) => !this.of(n).won);
    if (k === undefined) {
      return cups ? null : { skill: 0, by: 2, cup: true, says: CALLS[3] };
    }
    return { skill: k, by: k, cup: false, says: CALLS[k] };
  }

  greets(skill) {
    const { won, lost, row, by } = this.of(skill);
    if (!won && !lost) {
      return HELLO;
    }
    if (row < 0) {
      return LINES[row === -1 ? 'again' : 'lost'];
    }
    return LINES[row > 2 ? 'often' : (by <= NEAR ? 'near' : (by >= FAR ? 'far' : 'won'))];
  }
}

/* For the lint of the languages, and the checks. */
export const GREETS = [HELLO, ...Object.values(LINES)];
