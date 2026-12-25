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
  dhsteps: { assist: [121000, 117000, 112100], manual: [126500, 119300, 116000] },
  dhridge: { assist: [137000, 130000, 124500], manual: [141000, 134000, 131000] },
  dhstein: { assist: [168400, 162400, 156200], manual: [162900, 154600, 150500] },
  dhedel: { assist: [182200, 177300, 170500], manual: [178000, 171200, 166600] },
  dhrenard: { assist: [194800, 191100, 185000], manual: [190200, 181900, 177100] },
  dhours: { assist: [175400, 170900, 164200], manual: [170000, 160000, 155700] },
  dhhollow: { assist: [167000, 162900, 158500], manual: [162500, 155100, 151000] },
  dhboreal: { assist: [218800, 213100, 206000], manual: [214700, 205300, 199800] },
  dhkaiser: { assist: [223600, 214500, 205300], manual: [213300, 201300, 196000] },
  dhloup: { assist: [198100, 191900, 184300], manual: [188600, 172500, 167900] },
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

const findLine = (q) => trf('Most to find: {0}, {1} s', tr(q.name), q.s.toFixed(1));

/*
 * WHERE THE TIME WENT: the stretch, from one mark to the next, that took the
 * most longer than whoever the splits are against took over it. { i, name, s }
 * or null while no stretch is three tenths behind.
 */
export function mostToFind(own, against, marks) {
  let most = null;
  for (let i = 0; against && i < own.length; i += 1) {
    const s = (own[i] - against[i] - (i ? own[i - 1] - against[i - 1] : 0)) / 1000;
    if (s >= 0.3 && (!most || s > most.s)) {
      most = { i, name: marks[i].name, s };
    }
  }
  return most;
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
    return r.find ? `${tr('Gold. Only your own time left to beat.')} ${findLine(r.find)}` : 'Gold. Only your own time left to beat.';
  }
  return `${trf('{0} to {1}.', trf('{0} s', ((r.ms - next.ms) / 1000).toFixed(2)), tr(next.name))} ${r.find && r.find.s >= 0.5 && !r.crashes ? findLine(r.find) : tr(tip)}`;
}
