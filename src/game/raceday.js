/*
 * raceday.js: a race day on a downhill track. Twelve riders, one at a time
 * down the hill, the quickest qualifiers last. The player goes tenth: whoever
 * leads by then sits in the hot seat and is who the splits are against, and
 * two are still to come once the player is down. Who they are, what they ride
 * and where on the hill each of them is quick is all made here, before the
 * start: nothing in it waits to see how the player did, and none of it is
 * asked for while anybody is riding.
 *
 *   F = fieldOf(pace, { gold, bronze, best, seed })
 *   F.down, F.coming      the nine before and the two after, { name, ms, splits }
 *   leadOf(F.down)        the hot seat
 *   placeAt(list, i, ms)  where a time at split i stands, from 1
 *   tableOf(F, ms, n)     everybody down with n of those to come, quickest first
 *   rowsOf(table, most)   as many of its rows as there is room for: the top
 *                         three and those round the player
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

/* Made up, every one. How good they are, 0 to 1, and how they ride: over 0
 * is quick at the top and tired at the bottom, under 0 the other way. The
 * first STARS are the five who are there to be filmed
 * (src/maps/downhill/riders.js WHO): they are at every one, and the two still
 * to come are two of them, because they can be seen to come. */
const RIDERS = [
  ['Kaito', 0.94, 0.7], ['Rin', 0.92, -0.8], ['Sora', 0.9, 0.1], ['Haru', 0.86, -0.4], ['Mei', 0.88, 0.9],
  ['Lindqvist', 0.84, 0], ['Moreau', 0.8, -1], ['Okafor', 0.76, 0.9], ['Novak', 0.66, 0.5], ['Conti', 0.6, 1],
  ['Walsh', 0.54, -0.6], ['Petrov', 0.46, 0.3], ['Dubois', 0.4, -0.2], ['Tanabe', 0.34, 0.6], ['Keller', 0.28, -0.9],
];
const STARS = 5;
const FIELD = 11;
const COMING = 2;
/* the last of them is this share behind the first, and the gaps open up
 * towards the back of a list as they do on any hill */
const SPREAD = 0.062;
/* how far from an even pace a manner takes them, and one stretch by itself */
const MANNER = 0.006;
const STRETCH = 0.0022;

function dice(seed) {
  let a = (Math.floor(seed) * 2654435761 + 1013904223) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/*
 * THE QUICKEST TIME OF THE DAY. A little under what this rider has done here,
 * so it is won by a good run and not by turning up, and a bronze medal's time
 * for somebody who has none yet. Past gold there is only their own best left,
 * and it is a coin's toss either side of that.
 */
export function quickest({ gold, bronze, best }, u) {
  if (!(best > 0)) {
    return bronze;
  }
  if (best <= gold) {
    return best * (0.996 + 0.006 * u);
  }
  return Math.max(gold * 0.994, best * (0.986 + 0.012 * u));
}

export function fieldOf(pace, { gold, bronze, best = 0, seed = 1 }) {
  const rnd = dice(seed);
  /* who came, and in what order they will end */
  const all = RIDERS.map(([name, good, manner], i) => ({ name, manner, star: i < STARS, good: good + (rnd() - 0.5) * 0.42 }));
  while (all.length > FIELD) {
    all.splice(STARS + Math.floor(rnd() * (all.length - STARS)), 1);
  }
  all.sort((a, b) => b.good - a.good);
  const first = quickest({ gold, bronze, best }, rnd());
  let was = first;
  const list = all.map((r, k) => {
    const gap = SPREAD * (((k / (FIELD - 1)) ** 1.5) + (k ? 0.012 * rnd() : 0));
    const ms = Math.round(k ? Math.max(was + 40, first * (1 + gap)) : first);
    was = ms;
    let wander = 0;
    const splits = pace.splits.map((t) => {
      const u = t / pace.ms;
      wander = wander * 0.6 + (rnd() - 0.5) * STRETCH;
      /* nought at the gate and at the line, the most in the middle */
      return ms * (u - (r.manner * MANNER + wander) * 4 * u * (1 - u));
    });
    for (let i = 1; i < splits.length; i += 1) {
      splits[i] = Math.max(splits[i], splits[i - 1] + 200);
    }
    return { name: r.name, star: r.star, ms, splits: splits.map(Math.round) };
  });
  /* the last two of a race day are the two who qualified best: one of the
   * first two of the five and another of them, the better one last */
  const stars = list.filter((r) => r.star);
  const a = Math.floor(rnd() * 2);
  let b = Math.floor(rnd() * STARS);
  b = b === a ? (b + 2) % STARS : b;
  const coming = [stars[Math.max(a, b)], stars[Math.min(a, b)]].slice(0, COMING);
  return { down: list.filter((r) => !coming.includes(r)), coming, size: FIELD + 1 };
}

export const leadOf = (list) => list.reduce((a, r) => (!a || r.ms < a.ms ? r : a), null);

/* At split i, or at the line past the last of them. */
export const placeAt = (list, i, ms) => 1 + list.filter((r) => (i < r.splits.length ? r.splits[i] : r.ms) < ms).length;

export function tableOf(F, ms, n) {
  return [...F.down, ...F.coming.slice(0, n), { name: '', ms, you: true }]
    .sort((a, b) => a.ms - b.ms || (a.you ? -1 : 1))
    .map((r, i) => ({ name: r.name, you: Boolean(r.you), ms: r.ms, place: i + 1 }));
}

export function rowsOf(table, most) {
  const at = table.findIndex((r) => r.you);
  if (table.length <= most || at < most - 1) {
    return table.slice(0, most);
  }
  const tail = most - 3;
  const from = Math.min(table.length - tail, at - Math.floor(tail / 2));
  return [...table.slice(0, 3), ...table.slice(from, from + tail)];
}

/* How the last race days here ended: { best, won }, a track and a way to ride
 * it, best the best place and won how many of them. */
const KEY = 'webfpv.downhill.raceday.v1';
function readAll() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch (e) {
    return {};
  }
}
export function dayOf(id, mode) {
  const v = readAll()[`${id}.${mode}`];
  return v && v.best > 0 ? { best: Math.round(v.best), won: Math.max(0, Math.round(v.won) || 0) } : { best: 0, won: 0 };
}
export function keepDay(id, mode, place) {
  const was = dayOf(id, mode);
  const now = { best: was.best ? Math.min(was.best, place) : place, won: was.won + (place === 1 ? 1 : 0) };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [`${id}.${mode}`]: now }));
  } catch (e) {
    /* the day is remembered as long as the page is */
  }
  return now;
}
