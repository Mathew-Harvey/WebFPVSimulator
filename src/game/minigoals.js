/*
 * minigoals.js: which trophies the four games on the ground give, as a pure
 * function of what happened. No storage, no DOM: the keeper
 * (../share/minikeep.js) keeps `mem` and does the unlocking, and the Node
 * tests feed this scripted events.
 *
 * WHAT IT HEARS is src/game/minievents.js, the one plain object each of the
 * downhill ('bike'), GT ('car'), drift and surf says when a run, a lap, a
 * wave, a heat or a filmed take is over. The lists of tracks are the track
 * page's own (../maps/tracks.js), so a track added there is one more to tour.
 *
 * `mem` is what is kept between launches, and all of it is a count or a list
 * of track ids: { tracks: { car: [], ... }, played: [], filmed: [] }. Nothing
 * in it says when, where or against whom.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import { TRACKS } from '../maps/tracks.js';
import { MINI_IDS } from './minilist.js';

/* The drift tracks that are extras (a filming map, the dock, the street):
 * free to fly, and not part of touring the eight. */
const DRIFT_EXTRAS = ['drift', 'dock', 'ekimae'];

/* The tracks that make a tour of each game. */
export const TOURS = Object.freeze({
  car: TRACKS.car.map((t) => t.id),
  drift: TRACKS.drift.map((t) => t.id).filter((id) => !DRIFT_EXTRAS.includes(id)),
  bike: TRACKS.bike.map((t) => t.id),
  surf: TRACKS.surf.map((t) => t.id),
});

/* The stat a tour counts in, and the trophy it ends in. */
export const TOUR_STAT = Object.freeze({
  car: 'gt_circuits', drift: 'drift_tracks', bike: 'bike_tracks', surf: 'surf_tracks',
});

export const GAMES = Object.freeze(['car', 'drift', 'bike', 'surf']);

/* Which game a map belongs to, for a take filmed on it. */
const GAME_OF_MAP = new Map();
for (const g of GAMES) {
  for (const t of TRACKS[g]) {
    GAME_OF_MAP.set(t.map, g);
  }
}
export const gameOfMap = (map) => GAME_OF_MAP.get(map) || null;

/* A take shorter than this is a crash at the start, not a film. */
export const TAKE_MIN_S = 15;
/* The grades a take is called good at, best first (src/game/film.js). */
const GOOD_TAKE = ['S', 'A', 'B', 'C'];
const FILM_GAME = { car: 'FILM_CAR', drift: 'FILM_DRIFT', bike: 'FILM_BIKE', surf: 'FILM_SURF' };

/* Every trophy the games give, but the one that asks for them all. */
export const MINI_ALL = Object.freeze([
  'GT_', 'DRIFT_', 'BIKE_', 'SURF_', 'FILM_', 'MINI_ALL_FOUR',
].flatMap((p) => MINI_IDS.filter((id) => id.startsWith(p))));

export function emptyMem() {
  return { tracks: { car: [], drift: [], bike: [], surf: [] }, played: [], filmed: [] };
}

/* A kept record from an older or foreign save is made safe to add to. */
export function tidyMem(m) {
  const out = emptyMem();
  if (!m || typeof m !== 'object') {
    return out;
  }
  for (const g of GAMES) {
    if (m.tracks && Array.isArray(m.tracks[g])) {
      out.tracks[g] = m.tracks[g].filter((x) => typeof x === 'string').slice(0, 64);
    }
  }
  for (const k of ['played', 'filmed']) {
    out[k] = Array.isArray(m[k]) ? GAMES.filter((g) => m[k].includes(g)) : [];
  }
  return out;
}

/* Two records of one player, from two tabs: all that is in either. */
export function joinMem(a, b) {
  const x = tidyMem(a);
  const y = tidyMem(b);
  const both = (p, q) => [...new Set([...p, ...q])];
  return {
    tracks: Object.fromEntries(GAMES.map((g) => [g, both(x.tracks[g], y.tracks[g])])),
    played: both(x.played, y.played),
    filmed: both(x.filmed, y.filmed),
  };
}

const add = (list, v) => {
  if (!list.includes(v)) {
    list.push(v);
  }
};

/*
 * One event in. Out: { unlock: [ids], add: { stat: n }, set: { stat: n } },
 * with `mem` added to in place. A stat to `set` is a count of distinct
 * things, which only ever grows (the keeper keeps the larger).
 */
export function judge(ev, mem) {
  const out = { unlock: [], add: {}, set: {} };
  if (!ev || typeof ev !== 'object') {
    return out;
  }
  const u = (id) => out.unlock.push(id);
  /* A finished run, race or heat on a track: counted into the tour. */
  const done = (game) => {
    add(mem.played, game);
    if (TOURS[game].includes(ev.track)) {
      add(mem.tracks[game], ev.track);
      out.set[TOUR_STAT[game]] = mem.tracks[game].filter((id) => TOURS[game].includes(id)).length;
    }
    if (mem.played.length === GAMES.length) {
      u('MINI_ALL_FOUR');
    }
  };

  if (ev.game === 'car' && ev.kind === 'lap' && ev.ok) {
    u('GT_FIRST_LAP');
    out.add.gt_laps = 1;
    if (ev.medal === 3) {
      u('GT_GOLD_LAP');
    }
  } else if (ev.game === 'car' && ev.kind === 'pole') {
    if (ev.cars >= 4) {
      u('GT_POLE');
    }
  } else if (ev.game === 'car' && ev.kind === 'race' && !ev.practice) {
    done('car');
    u('GT_FINISH');
    if (ev.cars >= 4 && ev.place >= 1 && ev.place <= 3) {
      u('GT_PODIUM');
    }
    if (ev.nose) {
      u('GT_NOSE');
    }
    if (ev.cars >= 3 && ev.place === 1) {
      u('GT_WIN');
      if (ev.mode === 'manual') {
        u('GT_MANUAL');
      }
      if (ev.level === 'elite' || ev.level === 'alien') {
        u('GT_ELITE');
      }
    }
  } else if (ev.game === 'drift' && ev.kind === 'run' && !ev.late) {
    done('drift');
    /* the gas held and nothing else goes round on Assisted, and is no slide.
     * An older page says nothing of it, and is believed */
    if (ev.slide === undefined || ev.slide >= 150) {
      u('DRIFT_FIRST');
    }
    const total = Number(ev.total) || 0;
    if (total >= 68) {
      u('DRIFT_B');
      if (!ev.spins && !ev.hits) {
        u('DRIFT_CLEAN');
      }
    }
    if (total >= 80) {
      u('DRIFT_A');
      if (ev.mode === 'manual') {
        u('DRIFT_MANUAL');
      }
    }
    if (total >= 90) {
      u('DRIFT_S');
    }
  } else if (ev.game === 'drift' && ev.kind === 'battle' && ev.win) {
    u('DRIFT_BATTLE');
  } else if (ev.game === 'bike' && ev.kind === 'run') {
    done('bike');
    u('BIKE_FIRST');
    out.add.bike_runs = 1;
    if (ev.medals >= 1) {
      u('BIKE_MEDAL');
      if (ev.mode === 'manual') {
        u('BIKE_MANUAL');
      }
    }
    if (ev.medals >= 3) {
      u('BIKE_GOLD');
    }
    if (!ev.crashes) {
      u('BIKE_CLEAN');
    }
  } else if (ev.game === 'surf' && ev.kind === 'wave' && !ev.fell) {
    out.add.surf_waves = 1;
    if (ev.tube > 0) {
      u('SURF_TUBE');
    }
    if (ev.mark >= 6) {
      u('SURF_SOLID');
    }
    if (ev.mark >= 9.5) {
      u('SURF_PERFECT');
    }
  } else if (ev.game === 'surf' && ev.kind === 'heat') {
    done('surf');
    u('SURF_FIRST');
    if (ev.place === 1 && ev.alone === false) {
      u('SURF_WIN');
    }
    if (ev.size === 'giant') {
      u('SURF_BIG');
    }
    if (ev.mode === 'manual' && ev.total >= 12) {
      u('SURF_MANUAL');
    }
  } else if (ev.kind === 'film') {
    const game = gameOfMap(ev.map);
    if (game && Number(ev.seconds) >= TAKE_MIN_S) {
      u('FILM_FIRST');
      out.add.film_takes = 1;
      if (GOOD_TAKE.includes(ev.grade)) {
        u(FILM_GAME[game]);
        add(mem.filmed, game);
        if (mem.filmed.length === GAMES.length) {
          u('FILM_ALL');
        }
      }
      if (ev.grade === 'S') {
        u('FILM_S');
      }
      if (ev.money >= 1) {
        u('FILM_MONEY');
      }
      if (ev.smoke >= 1) {
        u('FILM_SMOKE');
      }
    }
  }
  return out;
}
