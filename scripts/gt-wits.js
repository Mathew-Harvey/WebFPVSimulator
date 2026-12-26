/*
 * gt-wits.js: how the rivals race, in numbers.
 *
 *   npm run wits:gt                                 every circuit, eight races each
 *   npm run wits:gt -- gtardennes --from=101 --n=16  those sixteen races of one
 *   npm run wits:gt -- --root=/path/to/another/tree  the same races, driven by the
 *                                                   rivals of another checkout
 *   npm run wits:gt -- gtardennes --laps=3 --json    all of it, to read by machine
 *
 * It checks nothing: scripts/gt-check.js does that. It is what a change to
 * src/game/gt/driver.js is judged by, before and after, on races it was never
 * tuned on (seeds from 101 are kept for that, and nobody looks at them while
 * they are at work on it).
 *
 *   first    the first slow bend of the first lap: how slow the middle car of
 *            the field is in it (km/h), the seconds from the first car out of
 *            it to the last, and how many of the field are beside somebody in
 *            the middle of it
 *   passes   places taken by driving by, after the first twenty seconds, a
 *            race; `kept` are those still held ten seconds on; and where: on
 *            the brakes, in a bend, or down a straight
 *   beside   seconds a car and lap spent beside another, and of them in bends
 *   knocks   between cars, over 1.5 m/s, a race; the hard ones, over 4; and the
 *            hardest there was
 *   out      off with four wheels, into walls, and put back, a race
 *   --who    and what each of them did of it, by name: `up` places made from
 *            the grid, goes at the one in front down a straight and on the
 *            brakes, doors shut, bends let go of for the way out, and mistakes
 *   ms       of this machine for a second of the race, with all of them in it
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
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1];
const root = resolve(arg('root', join(dirname(fileURLToPath(import.meta.url)), '..')));
const from = (f) => import(pathToFileURL(join(root, f)));
const { CIRCUITS } = await from('src/maps/gtring/circuits.js');
const { pick, ring } = await from('src/maps/gtring/course.js');
const { Race } = await from('src/game/gt/race.js');

const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ids = asked.length ? asked : Object.keys(CIRCUITS).filter((k) => k.startsWith('gt'));
const FROM = Number(arg('from', 1));
const N = Number(arg('n', 8));
const LAPS = Number(arg('laps', 0));
const levels = arg('levels', '1,4,7').split(',').map(Number);
const json = process.argv.includes('--json');
const mid = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const wrap = (d, L) => (d > L / 2 ? d - L : (d < -L / 2 ? d + L : d));

/* The bend of a lap a place is in or coming to: 'bend', 'brakes' when it is
 * near enough before one that is slow, or 'straight'. */
function placeOf(R, s, v) {
  for (const c of R.corners) {
    const g = ((c.s0 - s) % R.length + R.length) % R.length;
    const into = ((s - c.s0) % R.length + R.length) % R.length;
    if (c.radius < 160 && into < c.s1 - c.s0) {
      return 'bend';
    }
    if (c.radius < 100 && g < 25 + v * 1.3) {
      return 'brakes';
    }
  }
  return 'straight';
}

export function watch(id, seed, level, laps) {
  const R = ring();
  const L = R.length;
  const race = new Race({
    laps, level, bots: 11, seed: seed * 13, shuffle: seed * 3,
  });
  /* the first slow bend there is after the lights */
  const slow = R.corners.map((c) => ({ c, g: ((c.s0 - R.startS) % L + L) % L })).filter((e) => e.c.radius < 45 && e.g > 60)
    .sort((a, b) => a.g - b.g)[0];
  const F = race.cars.map(() => ({ low: 999, out: 0, side: 0, seen: 0 }));
  const o = {
    id, seed, level, passes: 0, kept: 0, where: { bend: 0, brakes: 0, straight: 0 }, beside: 0, besideBend: 0, knocks: 0, first: 0, hard: 0, hardest: 0, offs: 0, walls: 0, backs: 0, home: 0, spins: 0,
  };
  const watchKept = [];
  const goes = [];
  o.goes = {
    runs: [0, 0], dives: [0, 0], covers: [0, 0], cuts: [0, 0],
  };
  const were = race.cars.map(() => ({
    runs: 0, dives: 0, covers: 0, cuts: 0,
  }));
  const turned = race.cars.map(() => false);
  let ms = 0;
  let k = 0;
  while (!race.finished() && race.t < 1200) {
    const t0 = performance.now();
    race.step(1 / 60);
    ms += performance.now() - t0;
    k += 1;
    for (const e of race.events) {
      if (e.kind === 'place' && e.to < e.from && race.clock > 20) {
        o.passes += 1;
        o.where[placeOf(R, e.car.s, e.car.speed)] += 1;
        watchKept.push({ c: e.car, by: race.cars.filter((q) => q !== e.car && q.place >= e.to && Math.abs(q.dist - e.car.dist) < 30).sort((a, b) => Math.abs(a.dist - e.car.dist) - Math.abs(b.dist - e.car.dist))[0], t: race.clock });
      } else if (e.kind === 'hit' && e.other && e.hard > 1.5) {
        o.knocks += 1;
        o.first += race.clock < 30 ? 1 : 0;
        o.hard += e.hard > 4 ? 1 : 0;
        o.hardest = Math.max(o.hardest, e.hard);
      } else if (e.kind === 'hit' && !e.other && e.hard > 4) {
        o.walls += 1;
      } else if (e.kind === 'off') {
        o.offs += 1;
      } else if (e.kind === 'back') {
        o.backs += 1;
      }
    }
    race.events.length = 0;
    while (watchKept.length && race.clock - watchKept[0].t > 10) {
      const w = watchKept.shift();
      o.kept += w.by && w.c.dist > w.by.dist ? 1 : 0;
    }
    race.cars.forEach((c, i) => {
      for (const w of c.bot.tally ? Object.keys(were[i]) : []) {
        if (c.bot.tally[w] !== were[i][w]) {
          were[i][w] = c.bot.tally[w];
          goes.push({
            c, w, foe: c.bot.foe, t: race.clock,
          });
        }
      }
    });
    while (goes.length && race.clock - goes[0].t > 12) {
      const e = goes.shift();
      if (!e.c.done && !e.foe.done) {
        o.goes[e.w][0] += 1;
        o.goes[e.w][1] += e.c.dist > e.foe.dist ? 1 : 0;
      }
    }
    if (k % 6 || race.phase !== 'race') {
      continue;
    }
    race.cars.forEach((c, i) => {
      const face = c.hx * R.hx[c.at.i] + c.hz * R.hz[c.at.i];
      if (face < 0 && !turned[i]) {
        o.spins += 1;
      }
      turned[i] = face < 0;
      let near = false;
      for (const q of race.cars) {
        if (q !== c && Math.abs(q.d - c.d) < 6.5 && Math.abs(q.d - c.d) > 1.5 && Math.abs(wrap(q.s - c.s, L)) < 3.6) {
          near = true;
          break;
        }
      }
      if (near && c.speed > 5 && race.clock > 15) {
        o.beside += 0.1;
        o.besideBend += placeOf(R, c.s, 0) === 'bend' ? 0.1 : 0;
      }
      if (slow && c.lap <= 1 && !F[i].out) {
        const into = c.dist - slow.g;
        const long = slow.c.s1 - slow.c.s0;
        if (into > -25 && into < long + 10) {
          F[i].low = Math.min(F[i].low, c.speed);
        }
        if (into > long * 0.25 && into < long * 0.75) {
          F[i].seen += 1;
          F[i].side += near ? 1 : 0;
        }
        if (into > long + 10) {
          F[i].out = race.clock;
        }
      }
    });
  }
  o.who = race.cars.map((c) => ({ name: c.name, up: c.slot + 1 - c.place, ...(c.bot.tally || {}) }));
  const outs = F.map((f) => f.out).filter(Boolean);
  o.low = mid(F.map((f) => f.low)) * 3.6;
  o.took = outs.length ? Math.max(...outs) - Math.min(...outs) : 0;
  o.abreast = F.filter((f) => f.seen && f.side > f.seen * 0.5).length;
  o.home = race.cars.filter((c) => c.done).length;
  o.time = race.t;
  o.ms = ms / race.t;
  const each = 11 * laps;
  o.beside /= each;
  o.besideBend /= each;
  const ends = race.cars.filter((c) => c.done).map((c) => c.time);
  o.span = Math.max(...ends) - Math.min(...ends);
  o.best = Math.min(...race.cars.map((c) => (Number.isFinite(c.best) ? c.best : c.last)));
  return o;
}

const all = [];
if (!json) {
  console.log(`races ${FROM} to ${FROM + N - 1}, rivals of ${root}`);
  console.log('circuit        first: km/h   s out  abreast | passes  kept  brakes bend straight | beside bends | knocks lap1 hard hardest | off  wall back spin | home  span   ms');
}
for (const id of ids) {
  pick(id, CIRCUITS[id].real ? (await CIRCUITS[id].real()).default : null);
  const long = ring().length / 2560;
  const laps = LAPS || (long > 5 ? 1 : (CIRCUITS[id].real ? 2 : 3));
  const got = [];
  for (let q = 0; q < N; q += 1) {
    got.push(watch(id, FROM + q, levels[q % levels.length], laps));
  }
  all.push(...got);
  const m = (f, d = 1) => mean(got.map(f)).toFixed(d).padStart(6);
  if (!json) {
    console.log(`${id.padEnd(14)}      ${m((o) => o.low)}  ${m((o) => o.took)}  ${m((o) => o.abreast)}  | ${m((o) => o.passes)} ${m((o) => o.kept)} ${m((o) => o.where.brakes)} ${m((o) => o.where.bend)} ${m((o) => o.where.straight)}  | ${m((o) => o.beside)} ${m((o) => o.besideBend)} | ${m((o) => o.knocks)} ${m((o) => o.first)} ${m((o) => o.hard, 2)} ${Math.max(...got.map((o) => o.hardest)).toFixed(1).padStart(5)} | ${m((o) => o.offs)} ${m((o) => o.walls, 2)} ${m((o) => o.backs, 2)} ${m((o) => o.spins, 2)} | ${m((o) => o.home)} ${m((o) => o.span)} ${m((o) => o.ms, 2)}`);
  }
}
if (process.argv.includes('--who') && !json) {
  const T = {};
  for (const w of all.flatMap((o) => o.who)) {
    const e = T[w.name] || (T[w.name] = { n: 0 });
    e.n += 1;
    for (const k of Object.keys(w)) {
      if (k !== 'name') {
        e[k] = (e[k] || 0) + w[k];
      }
    }
  }
  const G = ['runs', 'dives', 'covers', 'cuts'].map((w) => {
    const a = all.reduce((x, r) => [x[0] + r.goes[w][0], x[1] + r.goes[w][1]], [0, 0]);
    return `${w} ${a[0]}, ${((100 * a[1]) / Math.max(1, a[0])).toFixed(0)}%`;
  });
  console.log(`\nin front twelve seconds on: ${G.join('; ')}`);
  console.log('\nwho          races  places up | runs  dives  covers  cuts  slips   a race');
  for (const [name, e] of Object.entries(T)) {
    console.log(`${name.padEnd(12)} ${String(e.n).padStart(5)} ${(e.up / e.n).toFixed(1).padStart(8)}  | ${['runs', 'dives', 'covers', 'cuts', 'slips'].map((k) => ((e[k] || 0) / e.n).toFixed(1).padStart(5)).join('  ')}`);
  }
}
if (json) {
  console.log(JSON.stringify(all));
}
