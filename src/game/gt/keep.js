/*
 * keep.js: what there is to come back for in the GT3 game, and nothing that
 * draws it. The three times to beat in each car on each circuit, the best
 * place against each level of rival, and THE CUP: five races, one after the
 * other, for points.
 *
 * Nothing here is typed in by hand. A time to beat is a share of the lap the
 * car could do if nobody ever got anything wrong (speedsFor in ./line.js), so
 * a circuit laid tomorrow has its three the same day.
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

const CUP_KEY = 'webfpv.gt.cup.v1';
const WINS_KEY = 'webfpv.gt.wins.v2';
const SHELF_KEY = 'webfpv.gt.trophies.v1';

/* A line that is not the kind of thing it should be (half written, or changed
 * by hand) is none: a race once ended on one and never came to its results. */
const kind = (v) => (Array.isArray(v) ? 'list' : typeof v);
const read = (key, or) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v === null || (or !== null && kind(v) !== kind(or)) ? or : v;
  } catch (e) {
    return or;
  }
};
const write = (key, v) => {
  try {
    if (v === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(v));
    }
  } catch (e) {
    /* full, or private: it lasts the session */
  }
};

/*
 * THE TIMES TO BEAT, the easiest first. On a lap whose ideal is a minute they
 * are 1:15, 1:08.4 and 1:04.2: the first is a clean lap by somebody who has
 * learnt which way the road goes, the last is as quick as the Pro rivals.
 */
export const TARGETS = [
  { id: 'bronze', name: 'Bronze', share: 1.25, colour: '#c98a55' },
  { id: 'silver', name: 'Silver', share: 1.14, colour: '#c9cfd8' },
  { id: 'gold', name: 'Gold', share: 1.07, colour: '#ffc83d' },
];
export const targetsFor = (ideal) => TARGETS.map((q) => ({ ...q, t: Math.ceil(ideal * q.share * 10) / 10 }));
/* How many of the three a lap is good for, 0 to 3. */
export function reached(t, ideal) {
  let n = 0;
  for (const q of targetsFor(ideal)) {
    n += t <= q.t ? 1 : 0;
  }
  return n;
}
/* And the least a lap can be and be a lap: the ideal is every tyre used up to
 * all it holds at every point of the road. What was kept as quicker is off the
 * reset that used to put a car down short of the line with the clock running. */
export const FLOOR = 0.97;

/* The best place against each level, by circuit. (The first of these had a
 * place in it for a driver a lap down, sorted on time alone.) */
export function placeAt(track, level) {
  const w = read(WINS_KEY, {});
  const p = w && w[track] && w[track][level];
  return Number.isInteger(p) && p > 0 ? p : 0;
}
export function keepPlace(track, level, place) {
  const was = placeAt(track, level);
  if (was && was <= place) {
    return;
  }
  const w = read(WINS_KEY, {});
  w[track] = { ...(kind(w[track]) === 'object' ? w[track] : {}), [level]: place };
  write(WINS_KEY, w);
}
export const ordinal = (n) => `${n}${(n % 100 > 10 && n % 100 < 14 ? '' : ['', 'st', 'nd', 'rd'][n % 10]) || 'th'}`;

/* ------------------------------------------------------------------ */
/* The cup                                                             */
/* ------------------------------------------------------------------ */

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const CUP_RACES = 5;
/* The ones it goes to where the player has them: every one a different kind of
 * lap, and none of them twenty kilometres. */
const CUP_ON = ['gtring', 'gtridge', 'gtparco', 'gtreiho', 'gtardennes'];

/* `tracks` the circuits this player has, `kmOf` how long each is. */
export function newCup(tracks, kmOf, o) {
  const on = CUP_ON.filter((id) => tracks.includes(id));
  const more = tracks.filter((id) => !on.includes(id)).sort((a, b) => kmOf(a) - kmOf(b));
  const all = [...on, ...more];
  const races = [];
  for (let i = 0; i < CUP_RACES; i += 1) {
    const id = all[i % all.length];
    /* about eight kilometres each, which is three minutes */
    races.push({ id, laps: Math.max(1, Math.min(3, Math.round(8 / kmOf(id)))) });
  }
  return {
    races, at: 0, level: o.level, rivals: o.rivals, seed: o.seed, points: {}, wins: {},
  };
}

export function readCup(tracks) {
  const c = read(CUP_KEY, null);
  const ok = c && Array.isArray(c.races) && c.races.length === CUP_RACES && c.races.every((r) => r && tracks.includes(r.id) && r.laps > 0)
    && Number.isInteger(c.at) && c.at >= 0 && c.at < CUP_RACES && Number.isInteger(c.level) && c.rivals > 0 && Number.isInteger(c.seed)
    && [c.points, c.wins].every((m) => m && kind(m) === 'object' && Object.values(m).every(Number.isFinite)) && (c.last === undefined || Array.isArray(c.last));
  return ok ? c : null;
}
export const saveCup = (cup) => write(CUP_KEY, cup);

/* A race of it is run: `names` in the order they came home, the player's own
 * by `me`. True when that was the last. */
export function cupRun(cup, names) {
  names.forEach((name, i) => {
    cup.points[name] = (cup.points[name] || 0) + (POINTS[i] || 0);
    if (!i) {
      cup.wins[name] = (cup.wins[name] || 0) + 1;
    }
  });
  cup.last = names;
  cup.at += 1;
  return cup.at >= CUP_RACES;
}

/* WHAT A RACE OF IT IS FOR, which was on the results and nowhere a driver could
 * see it. Whoever is nearest this player on points: the one just above, or the
 * second for whoever leads. Null before there are any points. */
export function cupFoe(cup, me) {
  const t = cupTable(cup);
  const i = t.findIndex((q) => q.name === me);
  if (!cup.at || i < 0 || t.length < 2) {
    return null;
  }
  const q = t[i ? i - 1 : 1];
  return { place: i + 1, name: q.name, by: t[i].points - q.points };
}

/* The furthest back `me` can come in the last race and have won the cup
 * whatever the others do, from 1. Nought: not even a win is sure of it. */
export function cupNeeds(cup, me, cars) {
  const mine = cup.points[me] || 0;
  let most = 0;
  for (const name of Object.keys(cup.points)) {
    if (name !== me) {
      most = Math.max(most, cup.points[name]);
    }
  }
  let p = 0;
  while (p < cars && mine + (POINTS[p] || 0) > most + POINTS[p ? 0 : 1]) {
    p += 1;
  }
  return p;
}

/* Where `me` would be in the cup if the race ended with everybody where they
 * are: `order` the cars, first to last. Asked several times a second. */
export function cupNow(cup, order, me) {
  const worth = (c, i) => (cup.points[c.name] || 0) + (POINTS[i] || 0);
  const wins = (c, i) => (cup.wins[c.name] || 0) + (i ? 0 : 1);
  const at = order.indexOf(me);
  let place = 1;
  for (let i = 0; i < order.length; i += 1) {
    const q = order[i];
    const by = i === at ? 0 : worth(q, i) - worth(me, at) || wins(q, i) - wins(me, at) || at - i;
    place += by > 0 ? 1 : 0;
  }
  return place;
}

/* `me` is over the line in the last of them, with some of the others still to
 * come: has the cup been won, wherever those are when they do? */
export function cupWon(cup, cars, me) {
  const mine = (cup.points[me.name] || 0) + (POINTS[me.place - 1] || 0);
  return cars.every((q) => q === me || (cup.points[q.name] || 0) + (POINTS[q.done ? q.place - 1 : me.place] || 0) < mine);
}

/* A room's own cup, for as long as it lasts: the same points for the same
 * places in every race this player was in. `room` is which room, and another
 * one starts afresh. A race is told as often as somebody comes home in it. */
export class Night {
  constructor() {
    this.room = '';
    this.races = [];
  }

  /* `list` who has come home so far, [{ key, name, me }], first to last. */
  run(room, race, list) {
    if (room !== this.room) {
      this.room = room;
      this.races.length = 0;
    }
    const was = this.races.find((r) => r.race === race);
    if (was) {
      was.list = list;
    } else {
      this.races.push({ race, list });
    }
  }

  /* Everybody by their points, and then by who was in front last. */
  table() {
    const by = new Map();
    for (const { list } of this.races) {
      list.forEach((q, i) => {
        const t = by.get(q.key) || { key: q.key, points: 0, last: 0 };
        by.set(q.key, { ...t, name: q.name, me: q.me, points: t.points + (POINTS[i] || 0), last: i });
      });
    }
    return [...by.values()].sort((a, b) => b.points - a.points || a.last - b.last);
  }
}

/* The trophies there are: how many of the first, the second and the third
 * place. `won` is one more, for the place a cup has just ended in. */
export function trophies(won = 0) {
  const was = read(SHELF_KEY, []);
  const all = [0, 1, 2].map((i) => (was && Number.isInteger(was[i]) && was[i] > 0 ? was[i] : 0));
  if (won >= 1 && won <= 3) {
    all[won - 1] += 1;
    write(SHELF_KEY, all);
  }
  return all;
}

/* Everybody by their points: level, more wins is in front, and then whoever
 * was in front in the last race. */
export function cupTable(cup) {
  const last = cup.last || [];
  return Object.keys(cup.points).map((name) => ({ name, points: cup.points[name], got: POINTS[last.indexOf(name)] || 0 }))
    .sort((a, b) => b.points - a.points || (cup.wins[b.name] || 0) - (cup.wins[a.name] || 0) || last.indexOf(a.name) - last.indexOf(b.name));
}
