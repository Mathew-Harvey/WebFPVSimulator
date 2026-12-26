/*
 * banter.js: what a rival says to you while you drive against them, in a
 * balloon off the card that has their name on it.
 *
 * A battle was won and lost without a word. The rivals drove four ways
 * (./wits.js, MANNERS) and said so on the line and when it was over, and for the
 * minute between them there was a number of metres. They talk now, a few words at
 * a time and each in their own manner: on your door, left behind, putting a
 * wheel wrong, and when you do, and when you do it well.
 *
 * SELDOM. It is read at a hundred kilometres an hour in a corner of the
 * picture, so it is five words or so, at the end of whatever it is about, one
 * every REST at the most and none of them twice in a run.
 *
 * It only looks. Nothing in it is asked by the cars or by the judge.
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

/* between one line and the next, and how long one stands, ms */
const REST = 7000;
const STANDS = 2600;
/* how near is on the door, 0 to 1 as the card's bar has it, and for how long, ms */
const NEAR = 0.6;
const STAYS = 900;
/* how far back is left behind, m */
const GONE = 24;
/* and how far ahead they have to be to wonder where you are: from there on they
 * stroll (waitFor in ./bot.js), m */
const LOST = 65;
/* how long after a mistake is the time to speak of it, ms */
const AFTER = 700;

/* By manner, as MANNERS in ./wits.js has them.
 *   close  they are behind you, on your door    door  you are on theirs
 *   gone   you have left them behind            slip  they put a wheel wrong
 *   yours  you did                              wow   you did something good
 *   lost   they have left you behind */
const LINES = {
  bold: {
    close: 'Knock knock!', door: 'Get off my door!', gone: 'Hey! Come back here!', slip: 'I meant to do that.', yours: 'Was that on purpose?', wow: 'Now that was loud!', lost: 'Are you still back there?',
  },
  tidy: {
    close: 'Mind the paint, please.', door: 'That is close enough.', gone: 'You are rushing. It shows.', slip: 'You did not see that.', yours: 'I am counting those.', wow: 'Very neat. I took notes.', lost: 'I cannot see you any more.',
  },
  late: {
    close: 'Boo!', door: 'You are mad. I like it!', gone: 'I will get you in the next bend!', slip: 'Too late, even for me.', yours: 'And they call me late!', wow: 'Where did that come from?', lost: 'Where did you go?',
  },
  cool: {
    close: 'Hello again.', door: 'Nice view back there?', gone: 'No rush. I know the way.', slip: 'Nobody is perfect.', yours: 'I can wait.', wow: 'Smooth.', lost: 'Take your time.',
  },
};

export class Banter {
  constructor(manner = 'bold') {
    this.start(manner);
  }

  start(manner) {
    this.lines = LINES[manner] || LINES.bold;
    this.said = {};
    this.rest = 3500;
    this.left = 0;
    this.near = 0;
    this.due = '';
    this.wait = 0;
    this.slips = 0;
    this.line = '';
  }

  /* Something that happened, to be spoken of in a moment. */
  hear(what) {
    if (!this.said[what] && this.rest < AFTER) {
      this.due = what;
      this.wait = AFTER;
    }
  }

  /* A frame of it: `leading` is you in front, `near` how near whoever is behind
   * is, `gap` in metres, `slips` how many mistakes they have made. Gives what is
   * to be read now, '' for nothing. */
  frame(ms, leading, near, gap, slips) {
    this.rest -= ms;
    this.left -= ms;
    if (slips > this.slips) {
      this.hear('slip');
    }
    this.slips = slips;
    this.near = near > NEAR ? this.near + ms : 0;
    this.wait -= ms;
    let what = '';
    if (this.due && this.wait <= 0) {
      what = this.due;
      this.due = '';
    } else if (!this.due && this.near > STAYS) {
      what = leading ? 'close' : 'door';
    } else if (!this.due && leading && gap > GONE) {
      what = 'gone';
    } else if (!this.due && !leading && gap > LOST) {
      what = 'lost';
    }
    if (what && this.rest <= 0 && !this.said[what]) {
      this.said[what] = true;
      this.rest = REST;
      this.left = STANDS;
      this.line = this.lines[what];
    }
    if (this.left <= 0) {
      this.line = '';
    }
    return this.line;
  }
}

/* For the lint of the languages, and the checks. */
export const SAID = Object.values(LINES).flatMap((m) => Object.values(m));
