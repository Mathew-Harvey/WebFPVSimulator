/*
 * minilist.js: the trophies of the four games on the ground and of filming
 * them, as data. The copy of record; src/game/minigoals.js decides each from
 * one event (./minievents.js), src/share/minikeep.js keeps what is earned, and
 * src/ui/minipage.js and minitoast.js show it.
 *
 * The owner, 2026-12-24: "add in game acheivements for driving , drifting,
 * riding and surfing and fpv achievements for filming all of these, doing all
 * the things", then "in game achievements only for now". So these are the
 * game's own, on the web and in the Steam edition alike, kept on the player's
 * machine, and are NOT registered with Steam. The ids are written the way
 * Steam's API names are (the Steam edition's list in src/steam/achievements.js
 * is the other side), so adding them there later is one list and one call:
 * the keeper tells a listener each unlock (onUnlock).
 *
 * `group` is which game a trophy is under on the page ('film' for the
 * takes, 'all' for the two that ask for more than one). `steam: true` is a
 * trophy the web cannot give, because it asks for a track the web keeps
 * behind Steam (src/share/steamlock.js): only the one free track of each game
 * is open there, so a tour of them all, and what asks for that, is Steam's.
 * `glyph` picks its picture (src/ui/miniart.js). `stat` gives it a bar.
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

/* What is counted, by id: integers that only grow. */
export const MINI_STATS = Object.freeze([
  { id: 'gt_laps', name: 'GT clean laps' },
  { id: 'gt_circuits', name: 'GT circuits raced' },
  { id: 'drift_tracks', name: 'Drift tracks finished' },
  { id: 'bike_runs', name: 'Downhill runs finished' },
  { id: 'bike_tracks', name: 'Downhill tracks finished' },
  { id: 'surf_waves', name: 'Waves ridden' },
  { id: 'surf_tracks', name: 'Surf spots finished' },
  { id: 'film_takes', name: 'Takes filmed' },
]);

export const MINI_LIST = Object.freeze([
  /* Driving. */
  { group: 'car', id: 'GT_FIRST_LAP', name: 'Out of the Pits', desc: 'Drive a clean lap of any circuit.', glyph: 'gtlap' },
  { group: 'car', id: 'GT_FINISH', name: 'Chequered Flag', desc: 'Finish a GT race.', glyph: 'gtflag' },
  { group: 'car', id: 'GT_PODIUM', name: 'Top Three', desc: 'Finish on the podium of a GT race with at least three rivals.', glyph: 'gtpodium' },
  { group: 'car', id: 'GT_WIN', name: 'Race Winner', desc: 'Win a GT race.', glyph: 'gtwin' },
  { group: 'car', id: 'GT_MANUAL', name: 'No Aids', desc: 'Win a GT race with Assists on Race car only.', glyph: 'gtmanual' },
  { group: 'car', id: 'GT_POLE', name: 'Pole Position', desc: 'Set the quickest lap to qualify, with at least three rivals.', glyph: 'gtpole' },
  { group: 'car', id: 'GT_NOSE', name: 'By a Nose', desc: 'Win a photo finish in a GT race.', glyph: 'gtnose' },
  { group: 'car', id: 'GT_GOLD_LAP', name: 'Gold Lap', desc: 'Drive a gold medal lap.', glyph: 'gtgold' },
  { group: 'car', id: 'GT_ELITE', name: 'Alien Pace', desc: 'Win a GT race against Elite or Alien rivals.', glyph: 'gtelite' },
  {
    group: 'car', steam: true, id: 'GT_TOUR', name: 'Grand Tour of Circuits', desc: 'Finish a GT race on every circuit.', glyph: 'gttour',
    stat: { id: 'gt_circuits', min: 0, max: 9 },
  },
  {
    group: 'car', id: 'GT_LAPS_100', name: 'Hot Laps', desc: 'Drive a hundred clean GT laps.', glyph: 'gtlaps',
    stat: { id: 'gt_laps', min: 0, max: 100 },
  },

  /* Drifting. */
  { group: 'drift', id: 'DRIFT_FIRST', name: 'First Slide', desc: 'Finish a drift run with a slide in it.', glyph: 'drfirst' },
  { group: 'drift', id: 'DRIFT_B', name: 'Getting Sideways', desc: 'Score a B or better in a drift run.', glyph: 'drb' },
  { group: 'drift', id: 'DRIFT_A', name: 'Smoke Show', desc: 'Score an A or better in a drift run.', glyph: 'dra' },
  { group: 'drift', id: 'DRIFT_S', name: 'Perfect Drift', desc: 'Score an S in a drift run.', glyph: 'drs' },
  { group: 'drift', id: 'DRIFT_MANUAL', name: 'Hands Off the Help', desc: 'Score an A or better with Assists set to Manual.', glyph: 'drmanual' },
  { group: 'drift', id: 'DRIFT_CLEAN', name: 'Clean Line', desc: 'Score a B or better with no spin and no wall touched.', glyph: 'drclean' },
  { group: 'drift', id: 'DRIFT_BATTLE', name: 'Tandem Winner', desc: 'Win a drift battle.', glyph: 'drbattle' },
  {
    group: 'drift', steam: true, id: 'DRIFT_TOUR', name: 'Drift Tour', desc: 'Finish a drift run on all eight drift tracks.', glyph: 'drtour',
    stat: { id: 'drift_tracks', min: 0, max: 8 },
  },

  /* Riding. */
  { group: 'bike', id: 'BIKE_FIRST', name: 'Drop In', desc: 'Finish a downhill run.', glyph: 'bkfirst' },
  { group: 'bike', id: 'BIKE_MEDAL', name: 'On the Podium', desc: 'Win a medal on a downhill track.', glyph: 'bkmedal' },
  { group: 'bike', id: 'BIKE_GOLD', name: 'Gold Run', desc: 'Win a gold medal on a downhill track.', glyph: 'bkgold' },
  { group: 'bike', id: 'BIKE_CLEAN', name: 'Smooth Rider', desc: 'Finish a downhill run without a crash.', glyph: 'bkclean' },
  { group: 'bike', id: 'BIKE_MANUAL', name: 'Your Own Brakes', desc: 'Win a downhill medal with Assists set to Manual.', glyph: 'bkmanual' },
  {
    group: 'bike', steam: true, id: 'BIKE_TOUR', name: 'Ten Hills', desc: 'Finish a run on every downhill track.', glyph: 'bktour',
    stat: { id: 'bike_tracks', min: 0, max: 10 },
  },
  {
    group: 'bike', id: 'BIKE_RUNS_50', name: 'Season Pass', desc: 'Finish fifty downhill runs.', glyph: 'bkruns',
    stat: { id: 'bike_runs', min: 0, max: 50 },
  },

  /* Surfing. */
  { group: 'surf', id: 'SURF_FIRST', name: 'Paddle Out', desc: 'Finish a surf heat.', glyph: 'sffirst' },
  { group: 'surf', id: 'SURF_TUBE', name: 'Green Room', desc: 'Ride a wave through a barrel.', glyph: 'sftube' },
  { group: 'surf', id: 'SURF_SOLID', name: 'Solid Ride', desc: 'Ride a wave worth 6 or more.', glyph: 'sfsolid' },
  { group: 'surf', id: 'SURF_PERFECT', name: 'Perfect Ten', desc: 'Ride a wave worth 9.5 or more.', glyph: 'sfperfect' },
  { group: 'surf', id: 'SURF_WIN', name: 'Heat Winner', desc: 'Win a heat against friends in the water.', glyph: 'sfwin' },
  { group: 'surf', id: 'SURF_MANUAL', name: 'All Hands', desc: 'Score 12 in a heat with Assists set to Manual.', glyph: 'sfmanual' },
  { group: 'surf', id: 'SURF_BIG', name: 'Giant Day', desc: 'Finish a heat on the biggest waves there are.', glyph: 'sfbig' },
  {
    group: 'surf', steam: true, id: 'SURF_TOUR', name: 'Nine Breaks', desc: 'Finish a heat at every surf spot.', glyph: 'sftour',
    stat: { id: 'surf_tracks', min: 0, max: 9 },
  },
  {
    group: 'surf', id: 'SURF_WAVES_100', name: 'Wave Rider', desc: 'Ride a hundred waves without a fall.', glyph: 'sfwaves',
    stat: { id: 'surf_waves', min: 0, max: 100 },
  },

  /* Filming them from a quad. A take counts from 15 seconds. */
  { group: 'film', id: 'FILM_FIRST', name: 'Roll Camera', desc: 'Film a take of at least 15 seconds from a quad.', glyph: 'fmfirst' },
  { group: 'film', id: 'FILM_CAR', name: 'Pit Lane Cam', desc: 'Film a take of GT cars and earn a C or better.', glyph: 'fmcar' },
  { group: 'film', id: 'FILM_DRIFT', name: 'Smoke Cam', desc: 'Film a take of drifting and earn a C or better.', glyph: 'fmdrift' },
  { group: 'film', id: 'FILM_BIKE', name: 'Trail Cam', desc: 'Film a take of downhill riders and earn a C or better.', glyph: 'fmbike' },
  { group: 'film', id: 'FILM_SURF', name: 'Barrel Cam', desc: 'Film a take of surfers and earn a C or better.', glyph: 'fmsurf' },
  { group: 'film', id: 'FILM_S', name: 'Final Cut', desc: 'Earn an S for a take.', glyph: 'fms' },
  { group: 'film', id: 'FILM_MONEY', name: 'Money Shot', desc: 'Land a money shot in a take.', glyph: 'fmmoney' },
  { group: 'film', id: 'FILM_SMOKE', name: 'Through the Smoke', desc: 'Film a car low through its own smoke.', glyph: 'fmsmoke' },
  { group: 'film', id: 'FILM_ALL', name: 'Four Cameras', desc: 'Earn a C or better filming all four games.', glyph: 'fmall' },
  {
    group: 'film', id: 'FILM_TAKES_10', name: 'Ten Takes', desc: 'Film ten takes.', glyph: 'fmtakes',
    stat: { id: 'film_takes', min: 0, max: 10 },
  },

  /* Doing all the things. */
  { group: 'all', id: 'MINI_ALL_FOUR', name: 'All Four', desc: 'Finish a run, race or heat in the GT, drift, downhill and surf games.', glyph: 'mgall' },
  { group: 'all', steam: true, id: 'MINI_EVERYTHING', name: 'The Whole Paddock', desc: 'Earn every driving, drifting, riding, surfing and filming achievement.', glyph: 'mgeverything' },
]);

export const MINI_IDS = Object.freeze(MINI_LIST.map((a) => a.id));
export const miniById = (id) => MINI_LIST.find((a) => a.id === id) || null;
/* The groups, in the order the page shows them, with their words. */
export const MINI_GROUPS = Object.freeze([
  ['car', 'Driving'], ['drift', 'Drifting'], ['bike', 'Riding'], ['surf', 'Surfing'], ['film', 'Filming'], ['all', 'All the things'],
]);
