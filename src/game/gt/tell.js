/*
 * tell.js: what a driver in a room tells the others, which is their car, its
 * paint, and how they finished.
 *
 * A room has one word for this, the big wave's (`drMark`, src/net/together.js):
 * a number of sixteen and up to three of a hundred and one, twice a second,
 * passed on by the board and kept by nobody. The number is the car and its
 * paint, one of the twelve there are. The others are a finish, in pairs,
 * because three of them are a drift car's score to anybody at the wheel of
 * one (../drift/drive.js):
 *
 *   a finish   the laps it is short of the race, its penalty, and its time in
 *              five thousandths of a second: 23 bits, in three pairs
 *   a pair     which of the three it is, whose finish (this driver's own, or
 *              one of the bots the host's page drives), whether the race was
 *              an odd one or an even, and a third of it
 *
 * Every table is made of these and not of what was seen of a car on the wire,
 * so it is the same table on every page (told() in ./race.js). Pure: no DOM
 * and no clock, so scripts/gt-check.js has two of them talk.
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

import { TICK } from './race.js';

/* The board hears one every 400 ms, and drops what comes sooner. */
export const EVERY_MS = 560;
/* And the car and the paint again, for whoever has only just come. */
const AGAIN_MS = 6000;
const PARTS = 3;
const WHO = 8;
const EACH = 212;
const HEAD = PARTS * 2 * WHO;
const MOST = 399999;
const NONE = [];

/* `who` is 0 for the driver, or a bot by its place, 1 to 7. */
export function pairsOf(n, who, laps, c) {
  let v = Math.min(MOST, Math.max(0, Math.round(c.time / TICK)));
  v = v * 5 + Math.min(4, Math.round(c.penalty / 5));
  v = v * 4 + Math.min(3, Math.max(0, laps - c.finLap));
  const out = [];
  for (let p = 0; p < PARTS; p += 1) {
    const w = (v % EACH) * HEAD + (who * 2 + (n & 1)) * PARTS + p;
    out.push([Math.floor(w / 101), w % 101]);
    v = Math.floor(v / EACH);
  }
  return out;
}

/* What has been heard, put together again: hear() answers { who, down,
 * penalty, time } when a finish of race `n` is whole, or null. */
export class Heard {
  constructor() {
    this.got = new Map();
  }

  hear(by, marks, n) {
    if (!Array.isArray(marks) || marks.length !== 2) {
      return null;
    }
    const w = marks[0] * 101 + marks[1];
    const h = w % HEAD;
    const part = h % PARTS;
    const whose = (h - part) / PARTS;
    if ((whose & 1) !== (n & 1)) {
      return null;
    }
    const key = `${by}:${whose}`;
    let g = this.got.get(key);
    if (!g) {
      g = [-1, -1, -1];
      this.got.set(key, g);
    }
    g[part] = (w - h) / HEAD;
    if (g.includes(-1)) {
      return null;
    }
    const v = (g[2] * EACH + g[1]) * EACH + g[0];
    return {
      who: whose >> 1, down: v % 4, penalty: (Math.floor(v / 4) % 5) * 5, time: Math.floor(v / 20) * TICK,
    };
  }
}

/* The saying of it, one word at a time: `send(marks, kit)`. */
export class Teller {
  constructor(send) {
    this.send = send;
    this.wait = 0;
    this.again = 0;
    this.kit = -1;
    this.look = '';
    this.queue = [];
    /* how many of them have been said once, and how often one has again */
    this.said = 0;
    this.at = 0;
    this.named = new Set();
  }

  /* A new race: what was said of the last is not said again. */
  clear() {
    this.queue.length = 0;
    this.said = 0;
    this.at = 0;
    this.named.clear();
  }

  /* A finish, once. The driver's own goes in front of what the bots have not
   * had said for them yet: it is the one somebody is waiting for. */
  finish(n, who, laps, c) {
    if (!this.named.has(who)) {
      this.named.add(who);
      this.queue.splice(who ? this.queue.length : this.said, 0, ...pairsOf(n, who, laps, c));
    }
  }

  /* Say the car again at once: it is another, or somebody has come. */
  fresh() {
    this.again = 0;
  }

  /* `look` is a paint of the driver's own, in three marks, or nothing
   * (../../car/paintshop.js saidPaint): said where there is nothing else to. */
  frame(dtMs, kit, look = NONE) {
    this.wait -= dtMs;
    this.again -= dtMs;
    if (kit !== this.kit || look.join() !== this.look) {
      this.kit = kit;
      this.look = look.join();
      this.again = 0;
    }
    if (this.wait > 0) {
      return;
    }
    if (this.queue.length) {
      if (this.said < this.queue.length) {
        this.send(this.queue[this.said], kit);
        this.said += 1;
        this.wait = EVERY_MS;
      } else {
        /* round and round: what the board dropped comes by again */
        this.send(this.queue[this.at % this.queue.length], kit);
        this.at += 1;
        this.wait = EVERY_MS * 2;
      }
      this.again = AGAIN_MS;
    } else if (this.again <= 0) {
      this.send(look, kit);
      this.wait = EVERY_MS;
      this.again = AGAIN_MS;
    }
  }
}
