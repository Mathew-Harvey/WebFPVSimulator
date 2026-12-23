/*
 * ridegoals.js: what a downhill run is ridden for. Three medals a track in
 * each mode, the next one up, and the one thing most worth trying to get it,
 * read off the run that was just ridden and never a stock tip.
 *
 * The times are off the model itself (scripts/ride-check.js holds them to
 * it). Assisted with the pedal held down and nothing else gets a rider down and
 * wins nothing. The corners or the jumps are a medal, gold needs both. By hand the
 * same three are a rider who gets down, one who is quick, and one who takes
 * the inside line with the brakes late.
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

import { tr, trf } from '../i18n/i18n.js';

export const MEDALS = ['Bronze', 'Silver', 'Gold'];
const TIMES = {
  dhsteps: { assist: [121000, 117000, 112000], manual: [126500, 119300, 116000] },
  dhridge: { assist: [137000, 130000, 124500], manual: [141000, 134000, 131000] },
  dhstein: { assist: [169300, 163300, 156700], manual: [164900, 157000, 152800] },
  dhedel: { assist: [182500, 177900, 171500], manual: [179100, 172400, 167800] },
  dhrenard: { assist: [194600, 190900, 185000], manual: [190600, 183100, 178200] },
  dhours: { assist: [175800, 171600, 166500], manual: [170600, 162200, 157800] },
  dhhollow: { assist: [167000, 162900, 158300], manual: [163600, 156300, 152100] },
  dhboreal: { assist: [218900, 213300, 206500], manual: [215400, 206800, 201300] },
  dhkaiser: { assist: [223900, 215200, 206400], manual: [214200, 203900, 198400] },
  dhloup: { assist: [199100, 192900, 186600], manual: [191000, 174600, 170000] },
};
const NONE = [0, 0, 0];

export function medalTimes(id, mode) {
  return (TIMES[id] && TIMES[id][mode]) || NONE;
}

/* How many medals a time is worth, 0 to 3. */
export function medalsOf(id, mode, ms) {
  return ms > 0 ? medalTimes(id, mode).filter((t) => ms <= t).length : 0;
}

/* The next one up from a time, { name, ms }, or null with gold in hand. No
 * time at all is the first of them. */
export function nextMedal(id, mode, ms) {
  const n = medalsOf(id, mode, ms);
  return n < 3 && medalTimes(id, mode)[n] > 0 ? { name: MEDALS[n], ms: medalTimes(id, mode)[n] } : null;
}

/* What to try next, off `r` { ms, crashes, mode, tight, stunts, corners }. */
export function coach(id, r) {
  const next = nextMedal(id, r.mode, r.ms);
  let tip;
  if (r.mode === 'manual' && r.crashes > 3) {
    tip = 'Brake before the corners, or pick Assisted in Set up while you learn the track.';
  } else if (r.crashes > 0) {
    tip = 'Stay on the bike: a crash costs several seconds.';
  } else if (r.tight * 2 < r.corners) {
    tip = 'Hold the inside of the corners. It is shorter, and it throws you out faster.';
  } else if (r.stunts < 3) {
    tip = 'Hold Hop on the ramps, let go at the lip, then flip or whip. A landed trick is speed.';
  } else if (r.mode === 'manual') {
    tip = 'Brake later, and only in a straight line.';
  } else {
    tip = 'Link them: a corner, a jump, a corner, with nothing in between.';
  }
  if (!next) {
    return 'Gold. Only your own time left to beat.';
  }
  return `${trf('{0} to {1}.', ((r.ms - next.ms) / 1000).toFixed(2), tr(next.name))} ${tr(tip)}`;
}
