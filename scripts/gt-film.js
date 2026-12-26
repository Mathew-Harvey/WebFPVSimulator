/*
 * gt-film.js: the races a pilot films at the GT circuits, run once here and
 * kept: src/maps/gtring/film/ID.js.
 *
 *   node scripts/gt-film.js gtring              looks for the best and writes it
 *   node scripts/gt-film.js gtring --seeds=40   of so many
 *   node scripts/gt-film.js --all --look        what there is, and writes nothing
 *
 * WHY A RECORDING. Ten cars raced for real are ten car models at four hundred
 * and eighty steps a second, which a pilot's machine would pay for in the
 * flight, and two pages in a room would soon have two different races. So the
 * race is run here, by the game's own cars, drivers and contacts
 * (src/game/gt/race.js), and what is flown over is where everybody was: a
 * function of the clock and of nothing else (src/maps/gtring/filmed.js), the
 * same on every page, and for less than the lines they used to run on.
 *
 * WHAT IS RUN. Three packs a third of a lap apart, so there is always one
 * coming, at a pace a quad can hold. In a pack somebody else is always given
 * the legs of the rest for a while, so they are for ever at one another, and
 * they pass, lean and brush as the same drivers do in a race. For the end of it
 * each is given the legs to be where they began, a whole number of laps on, and
 * what is still missing, a metre or so, is made up over the last twelve seconds:
 * so it goes round for ever with no join in it.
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
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nearest, pick, ring } from '../src/maps/gtring/course.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { CAR, FIELD, NAMES, PACKS } from '../src/maps/gtring/movers.js';
import { HZ, encode, filmedOf } from '../src/maps/gtring/filmed.js';
import { Race } from '../src/game/gt/race.js';
import { mulberry } from '../src/game/gt/driver.js';
import { speedsFor } from '../src/game/gt/line.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1];
const ids = process.argv.includes('--all') ? Object.keys(CIRCUITS) : process.argv.slice(2).filter((a) => !a.startsWith('--'));

/* as quick as it gets, m/s, and how much of what the tyres hold a bend is
 * taken at */
const TOP = 40;
const GRIP = 0.8;
/* and where the road is a car and a half wide with a wall each side of it, or
 * goes over a brow in every bend, less; `from` is where the first pack is, of a
 * lap, where the second would begin inside a bend with no road beside it */
const CARE = { gtmount: { grip: 0.7, from: 0.03 }, gteifel: { grip: 0.72 } };
/* m between two of a pack where they are quickest, at the start */
const GAP = 12;
/* s before who has the legs changes, at the least and as much again */
const TURN = 13;
/* s the last of it is made up over */
const JOIN = 12;
/* and s before the end that they are carried to it */
const CARRY = 60;
const STEP = 1 / 120;

/* Where two cars seen from above are in one another, m, and 0 where not. */
export function inOneAnother(a, b, long = CAR.length / 2, wide = CAR.width / 2 - 0.03) {
  let best = 9;
  for (const q of [a, b]) {
    for (const [x, z] of [[q.hx, q.hz], [-q.hz, q.hx]]) {
      const d = Math.abs((b.x - a.x) * x + (b.z - a.z) * z);
      const r = (o) => long * Math.abs(o.hx * x + o.hz * z) + wide * Math.abs(o.hx * z - o.hz * x);
      const g = r(a) + r(b) - d;
      if (g <= 0) {
        return 0;
      }
      best = Math.min(best, g);
    }
  }
  return best;
}

function run(seed, laps, known = null) {
  const R = ring();
  const L = R.length;
  const { grip = GRIP, from = 0 } = CARE[R.id] || {};
  const rand = mulberry(seed * 991);
  const race = new Race({
    laps: 99, level: 4, bots: FIELD.length, seed, field: FIELD.map((car, k) => ({ car, k, name: NAMES[k] })),
  });
  /* it is on already: no grid, no lights, and nobody new to each other */
  race.t = race.goAt;
  race.phase = 'race';
  race.clock = 0;
  race.events.length = 0;

  /* the clock a lap keeps: how long to each place on it at the pace of this,
   * so a gap is a time and is the same one in a hairpin. The first time by the
   * sums, and from then on by what they did (`known`) */
  const V0 = speedsFor(race.cars[0].spec, 1).v;
  const at = known || new Float64Array(R.n + 1);
  for (let i = 0; i < R.n && !known; i += 1) {
    at[i + 1] = at[i] + R.step / Math.min(TOP, V0[i] * Math.sqrt(grip));
  }
  const lap = at[R.n];
  const timeOf = (s) => {
    const u = s / R.step;
    const i = Math.min(R.n - 1, Math.floor(u));
    return at[i] + (at[i + 1] - at[i]) * (u - i);
  };

  const packs = [];
  let k = 0;
  for (const [share, n] of PACKS) {
    const pack = { cars: [], order: [], t: 6 + rand() * 6 };
    for (let i = 0; i < n; i += 1) {
      const c = race.cars[k];
      const s = (((R.startS - 60 + (share + from) * L - i * GAP) % L) + L) % L;
      const q = Math.floor(s / R.step) % R.n;
      c.top = speedsFor(c.spec, 1).v;
      c.bot.speeds = { v: new Float64Array(c.top.length) };
      c.bot.pace = 0.95 + 0.04 * rand();
      c.pace = c.bot.pace;
      c.legs = -1;
      legs(c, 1);
      const side = Math.min(1.3, R.half[q] - 1.6 - Math.abs(R.lineD[q]) * 0.8, Math.abs(R.k[q]) < 0.004 ? 1.3 : 0.4);
      race.placeCar(c, s, R.lineD[q] * 0.8 + (i % 2 ? side : -side), c.bot.speeds.v[q]);
      c.lap = 2;
      c.bot.away = 0;
      c.bot.swing = 0.01;
      c.round = 0;
      c.late = 0;
      c.was = c.s;
      c.first = c.d;
      c.line = R.lineD[q];
      c.from = timeOf(c.s);
      if (i && c.from > pack.cars[0].from) {
        /* the start line is between them */
        c.from -= lap;
        c.round = -1;
      }
      pack.cars.push(c);
      pack.order.push(i);
      k += 1;
    }
    packs.push(pack);
  }
  function legs(c, m) {
    if (Math.abs(m - c.legs) < 0.004) {
      return;
    }
    c.legs = m;
    const w = Math.sqrt(grip) * (1 + (m - 1) * 0.9);
    for (let i = 0; i < c.top.length; i += 1) {
      c.bot.speeds.v[i] = Math.min(TOP * 1.02 * m, c.top[i] * w);
    }
  }

  const RATE = known ? 1 : 0.985;
  const took = new Float64Array(R.n);
  const T = Math.round(((laps * lap) / RATE) * HZ) / HZ;
  const n = Math.round(T * HZ);
  const log = race.cars.map(() => []);
  const hits = [];
  let passes = 0;
  let backs = 0;
  let off = 0;
  let over = 0;
  let wide = 0;
  const ahead = new Map();
  const per = Math.round(1 / HZ / STEP);
  for (let q = 0; q <= n * per; q += 1) {
    const t = q * STEP;
    if (q % per === 0) {
      race.cars.forEach((c, i) => log[i].push([c.x, c.z, c.hx, c.hz]));
    }
    if (q % 30 === 0) {
      for (const p of packs) {
        p.t -= 0.25;
        const home = T - t < 100;
        if (home) {
          p.order = p.cars.map((_, i) => i);
        } else if (p.t <= 0) {
          p.t = TURN + rand() * TURN;
          /* the last of them comes through, or the first is caught */
          const o = p.order.map((r, i) => [r + (rand() - 0.5) * 3.4, i]).sort((a, b) => a[0] - b[0]);
          o.forEach(([, i], r) => {
            p.order[i] = r;
          });
        }
        p.cars.forEach((c, i) => {
          const u = c.round * lap + timeOf(c.s) - p.cars[0].from;
          /* (home is where it began, to the metre) */
          const want = t * RATE + (home ? c.from - p.cars[0].from : (-p.order[i] * GAP) / 31);
          const e = want - u;
          c.owed = e;
          c.late = Math.max(-0.05, Math.min(0.05, c.late + e * 0.0012));
          legs(c, 1 + Math.max(-0.1, Math.min(0.08, e * (home ? 0.3 : 0.075) + c.late)));
        });
        wide = Math.max(wide, ...p.cars.map((a) => Math.max(...p.cars.map((b) => Math.abs(gap(a, b))))));
        for (const a of p.cars) {
          for (const b of p.cars) {
            if (a.k < b.k) {
              const g = gap(a, b);
              const now = g > 2.5 ? 1 : (g < -2.5 ? -1 : 0);
              const key = a.k * 100 + b.k;
              if (now && ahead.get(key) && ahead.get(key) !== now) {
                passes += 1;
              }
              if (now) {
                ahead.set(key, now);
              }
            }
          }
        }
      }
    }
    /* THE LAST OF IT: carried to where it began by hand, less than two metres a
     * second of it, with the race going on round it, and into the row it was
     * in: whoever is there is still there */
    if (T - t < CARRY) {
      for (const c of race.cars) {
        const m = c.model;
        const e = Math.max(-1.8, Math.min(1.8, (c.owed || 0) * Math.max(8, m.speed) * 0.4)) * STEP * Math.min(1, (CARRY - T + t) / 4);
        m.x += m.hx * e;
        m.z += m.hz * e;
        if (T - t < 7) {
          c.bot.pass = 0;
          c.bot.away = 5;
          c.bot.row = c.first + (R.lineD[c.at.i] - c.line) * Math.min(1, (T - t) / 3);
        }
      }
    }
    race.step(STEP);
    for (const c of race.cars) {
      if (c.s - c.was < -L / 2) {
        c.round += 1;
      } else if (c.s - c.was > L / 2) {
        c.round -= 1;
      }
      c.was = c.s;
      /* (each metre's share of a lap, by everybody) */
      took[c.at.i] += STEP;
      off += Math.abs(c.d) > R.half[c.at.i] + 0.6 ? STEP : 0;
      /* (and how far the outer side of it was over the edge, gt-check's own) */
      over = Math.max(over, Math.abs(c.d) + 1 - R.half[c.at.i]);
    }
    for (const e of race.events) {
      if (e.kind === 'hit') {
        hits.push({ t: Math.round(t * 1000), a: e.car.k, b: e.other ? e.other.k : -1, hard: e.hard, x: e.x, y: e.y, z: e.z, nx: e.nx, nz: e.nz, scrape: e.scrape });
      } else if (e.kind === 'back') {
        backs += 1;
      }
    }
    race.events.length = 0;
  }
  function gap(a, b) {
    const g = a.s - b.s;
    return g > L / 2 ? g - L : (g < -L / 2 ? g + L : g);
  }

  /* THE JOIN: what each is short of where it began is added in, a little
   * more of it each step, and along the way it is pointing at the time: it is
   * mostly some metres too late, and that is not some metres to the side on
   * the far side of a bend */
  let short = 0;
  const spot = {};
  const middle = ({ i, j, t }) => [R.x[i] + (R.x[j] - R.x[i]) * t, R.z[i] + (R.z[j] - R.z[i]) * t];
  for (const A of log) {
    const a = A[0];
    const e = A.pop();
    const d = [a[0] - e[0], a[1] - e[1], a[2] - e[2], a[3] - e[3]];
    short = Math.max(short, Math.hypot(d[0], d[1]));
    const along = d[0] * e[2] + d[1] * e[3];
    const across = d[1] * e[2] - d[0] * e[3];
    const m = Math.round(JOIN * HZ);
    for (let i = 0; i < m; i += 1) {
      const p = A[A.length - m + i];
      const u = i / m;
      const w = u * u * u * (u * (6 * u - 15) + 10);
      const [x, z, hx, hz] = p;
      nearest(x, z, -1, spot);
      const most = Math.max(Math.abs(spot.d), R.half[spot.i] - 0.6);
      p[0] += (hx * along - hz * across) * w;
      p[1] += (hz * along + hx * across) * w;
      /* (and never off the road for it, where it was not) */
      nearest(p[0], p[1], -1, spot);
      const over = Math.abs(spot.d) - most;
      if (over > 0) {
        const k = (over / Math.abs(spot.d));
        const [cx, cz] = middle(spot);
        p[0] += (cx - p[0]) * k;
        p[1] += (cz - p[1]) * k;
      }
      p[2] += d[2] * w;
      p[3] += d[3] * w;
    }
  }
  const clock = new Float64Array(R.n + 1);
  for (let i = 0; i < R.n; i += 1) {
    clock[i + 1] = clock[i] + Math.max(took[i], took[(i + 1) % R.n] * 0.5) / (laps * race.cars.length);
  }
  return {
    clock, seed, laps, T, log, hits, passes, backs, off, over, short, wide, top: hits.reduce((m, h) => Math.max(m, h.hard), 0),
  };
}

/* The longest and the deepest two cars are in one another, off what a page
 * will play and not off what was run. */
export function overlaps(film) {
  const P = Array.from({ length: 16 }, () => ({}));
  let deep = 0;
  let share = 0;
  let n = 0;
  for (let t = 0; t < film.loop; t += 50) {
    film.poses(t, P);
    let any = false;
    for (let i = 0; i < FIELD.length; i += 1) {
      for (let j = i + 1; j < FIELD.length; j += 1) {
        const a = P[i];
        const b = P[j];
        if (Math.abs(a.x - b.x) < 5 && Math.abs(a.z - b.z) < 5 && Math.abs(a.y - b.y) < 2) {
          const d = inOneAnother(a, b);
          deep = Math.max(deep, d);
          any = any || d > 0.12;
        }
      }
    }
    share += any ? 1 : 0;
    n += 1;
  }
  return { deep, share: share / n };
}

const two = (v) => Math.round(v * 100) / 100;
export async function choose(id, seeds, from = 1) {
  const map = CIRCUITS[id];
  pick(id, map.real ? (await map.real()).default : null);
  const laps = Math.max(1, Math.round(11000 / ring().length));
  const { clock } = run(0, laps, run(99, laps).clock);
  let best = null;
  for (let seed = from; seed < from + seeds; seed += 1) {
    const r = run(seed, laps, clock);
    r.text = encode(r.log);
    const film = filmedOf({ n: r.log[0].length, text: r.text, hits: [] }, 16);
    Object.assign(r, overlaps(film));
    /* clean for the most of it, and never through one another; some leaning
     * and one good bump is a race, and nobody needs a marshal */
    const lapsRun = laps * FIELD.length * (ring().length / 1000);
    const touch = r.hits.filter((h) => h.b >= 0).length;
    r.bump = r.hits.reduce((m, h) => (h.b >= 0 ? Math.max(m, h.hard) : m), 0);
    r.worth = r.passes / lapsRun * 10 + Math.min(2.4, touch * 0.4) + Math.min(1, r.bump * 0.25) - (r.backs + (r.off > 4 || r.over > 1.9 ? 1 : 0)) * 20 - Math.max(0, r.short - 7) * 0.4 - Math.max(0, r.top - 6.5) * 2 - r.share * 200 - Math.max(0, r.deep - 0.12) * 20 - Math.max(0, r.wide - 110) * 0.03;
    console.log(`${id} seed ${seed}: ${laps} laps, ${two(r.T)} s, ${r.passes} passes, ${touch} touches, ${r.hits.length - touch} on a wall, hardest ${two(r.top)} m/s, put back ${r.backs}, off ${two(r.off)} s and ${two(r.over)} m over the edge at most, widest pack ${Math.round(r.wide)} m, short of the join by ${two(r.short)} m, in one another ${two(r.share * 100)}% ${two(r.deep)} m, ${Math.round(r.text.length / 1024)} KB, worth ${two(r.worth)}`);
    if (!best || r.worth > best.worth) {
      best = r;
    }
  }
  return best;
}

const HEAD = (id) => `/*
 * The race that is filmed at ${CIRCUITS[id].name}: where everybody was, five
 * times a second. Made by scripts/gt-film.js, not by hand; ../filmed.js reads
 * it.
 *
 * This file is part of WebFPVSimulator, GPLv3 or later: see LICENSE and
 * <https://www.gnu.org/licenses/>.
 */
`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const id of ids) {
    const best = await choose(id, Number(arg('seeds', 24)), Number(arg('from', 1)));
    if (!process.argv.includes('--look')) {
      const hits = best.hits.filter((h) => h.hard > 0.9).map((h) => [h.t, h.a, h.b, two(h.hard), two(h.x), two(h.y), two(h.z), two(h.nx), two(h.nz)]);
      await writeFile(join(root, 'src/maps/gtring/film', `${id}.js`), `${HEAD(id)}export default {\n  n: ${best.log[0].length},\n  /* when, who, whom (-1 a wall), how hard, where, and which way */\n  hits: ${JSON.stringify(hits)},\n  text: '${best.text}',\n};\n`);
      console.log(`${id}: seed ${best.seed} it is`);
    }
  }
}
