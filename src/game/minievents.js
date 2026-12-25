/*
 * minievents.js: what happened in the four games on the ground, said once.
 *
 * The downhill, the GT cars, the drift and the surf each know when a run is
 * over, a lap is done, a wave is ridden or a take is filmed, and each says so
 * here in one plain object. Nothing is listening in the web game, so a call is
 * a loop over an empty set. The Steam edition listens (src/steam/platform.js
 * there) and turns these into achievements. Keeping it a bus and not a call
 * into the platform is what lets the games stay free of Steam and lets a
 * game's own file be one line longer and no more.
 *
 * Every event is { game, kind, track, ...what }. `game` is 'car', 'drift',
 * 'bike' or 'surf', as src/maps/tracks.js has them; `track` is that file's id.
 * No identifier of a person is in one, and nothing here is kept or sent: the
 * listener keeps what it counts.
 *
 *   car    lap   { ok, time, better, medal, practice }
 *          race  { place, cars, laps, practice, level, mode, room }
 *   drift  run   { total, grade, spins, hits, pb, late, mode }  (mode: assist|manual)
 *          battle { win }
 *   bike   run   { ms, pb, medals, crashes, style, stunts, mode }
 *   surf   wave  { mark, tube, fell, made, size, mode }
 *          heat  { total, place, pb, size, mode, falls, tube, alone }
 *   any    film  { mark: score, grade, money, smoke, seconds, reason, map }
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

const listeners = new Set();

/* Hear every event. Returns the way to stop. */
export function onMini(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* Say one. A listener that throws must never reach the game it listens to. */
export function mini(ev) {
  for (const fn of listeners) {
    try {
      fn(ev);
    } catch (e) {
      /* the game is not the listener's to stop */
    }
  }
}
