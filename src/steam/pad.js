/*
 * pad.js: the buttons a game pad has and a radio does not.
 *
 * The simulator's menus were built for a radio, which has two sticks and
 * whatever switches its owner mapped, so they walk with the sticks and
 * press with buttons 0 to 3 (src/input/input.js, padMenuButtons). A Steam
 * player is as likely to be holding an Xbox pad or a Steam Deck, which has
 * a D-pad, shoulders and a Start button, and expects all three to work.
 *
 * Only a pad that says it is laid out the standard way (the Gamepad API's
 * mapping 'standard') is read, because on that layout the numbers mean the
 * same thing on every pad: 12 to 15 the D-pad, 9 Start, 4 and 5 the
 * shoulders. A radio in joystick mode reports no mapping, and its switches
 * land on button numbers that mean nothing here, so it gets nothing from
 * this file and its menus behave exactly as they did.
 *
 * Levels, not edges: the caller latches edges as it does for every button.
 *
 * This file is part of WebFPV.
 *
 * WebFPV is free software: you can redistribute it and/or modify it under
 * the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version.
 *
 * WebFPV is distributed in the hope that it will be useful, but WITHOUT ANY
 * WARRANTY, without even the implied warranty of MERCHANTABILITY or FITNESS
 * FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
 * details.
 *
 * You should have received a copy of the GNU General Public License along
 * with WebFPV. If not, see <https://www.gnu.org/licenses/>.
 */

const NONE = Object.freeze({
  up: false, down: false, left: false, right: false, start: false, view: false, lb: false, rb: false,
});

/* A radio that a browser names a standard pad anyway (Firefox on Linux
 * does: see FIREFOX ON LINUX in src/input/input.js) is still a radio. */
const RADIO_NAME = /joystick|edgetx|opentx|freedomtx|radiomaster|frsky|jumper/i;

export function padExtras(gp) {
  if (!gp || gp.mapping !== 'standard' || !gp.buttons || gp.buttons.length < 16
    || RADIO_NAME.test(String(gp.id || ''))) {
    return NONE;
  }
  const at = (i) => Boolean(gp.buttons[i] && gp.buttons[i].pressed);
  return {
    up: at(12),
    down: at(13),
    left: at(14),
    right: at(15),
    start: at(9),
    view: at(8),
    lb: at(4),
    rb: at(5),
    gamepad: true,
  };
}
