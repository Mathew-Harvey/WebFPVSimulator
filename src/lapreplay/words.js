/*
 * words.js: the replay's times in words. Seconds to the hundredth, the
 * difference between your lap and the ghost's, green where you gained and
 * red where you lost, and the name the ghost goes by.
 *
 * PURE. No DOM, no clock. scripts/lapreplay-words-selftest.js drives it in
 * Node.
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

/* A difference under this is shown as level: it reads 0.00 at two places. */
export const LEVEL_MS = 5;

/* Seconds to the hundredth, rounded the way the lap clock rounds
 * (formatTime in src/ui/ui.js), so a time here and the same time in a
 * title never disagree in the last digit. */
export function seconds(ms) {
  return (Math.round(ms / 10) / 100).toFixed(2);
}

/* 'gained', 'lost' or 'level', for a difference in ms (yours less theirs). */
export function toneOf(deltaMs) {
  if (!Number.isFinite(deltaMs) || Math.abs(deltaMs) < LEVEL_MS) {
    return 'level';
  }
  return deltaMs < 0 ? 'gained' : 'lost';
}

/* "-0.23 s" gained, "+0.41 s" lost, "0.00 s" level. */
export function deltaText(deltaMs) {
  if (toneOf(deltaMs) === 'level') {
    return '0.00 s';
  }
  return `${deltaMs < 0 ? '-' : '+'}${seconds(Math.abs(deltaMs))} s`;
}

/* The words the replay names its ghost by. The ghost was the session's
 * best when the lap began; a lap that beat it is the best now, so calling
 * the slower lap "Best" reads the wrong way round. It is the previous best
 * then. */
export function chasedLabel(label, wasBest, lapMs, refMs) {
  if (wasBest && lapMs < refMs) {
    return label.replace(/^Best\b/, 'Previous best');
  }
  return label;
}

