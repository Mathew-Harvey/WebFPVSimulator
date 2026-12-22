/*
 * steamfit.js: which Steam line suits this pilot. Words only, menus only.
 *
 * WHY. The after-flight panel sells the Steam edition to everybody the
 * same way, and about 1% of visits click through. Two kinds of pilot have
 * a reason that is not the generic one: a pilot on a pad or a radio who
 * has flown for a while here (the Steam edition gives their sticks the
 * whole PC, with vsync off if they want it), and a pilot on a phone (the
 * Steam edition is a Windows PC game, so the useful words are "on your
 * PC", not an offer they cannot act on from the phone in their hand).
 *
 * COST. Nothing in a frame. The flown seconds are the flight stats' own
 * counter, read once when a flight is left for the title, and written to
 * localStorage once. Nothing is fetched, nothing is sent: the pilot's
 * kind rides only on the store link as utm_content, which Steam's own
 * report shows, so the board needs no new counter and learns nothing.
 *
 * NEVER IN THE STEAM EDITION: callers go through wishlistAnchor, which
 * answers null there.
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

const KEY = 'webfpv.steamfit.v1';

/* "A long time" in this browser: twenty minutes in the air in all, over
 * however many visits. A pad pilot under it sees the generic panel. */
export const LONG_FLOWN_SECONDS = 20 * 60;

export const PAD_HEAD = 'On a pad or a radio? Own it.';
export const PAD_WORDS = 'The Steam edition gives your sticks the whole PC: no other tabs, vsync off if you want it. It flies offline and keeps your career in Steam Cloud. One payment, and it backs the sim.';
export const PHONE_HEAD = 'Got a PC? Fly it there.';
export const PHONE_WORDS = 'The Steam edition is for Windows PCs. Open the store on your computer. It flies offline and keeps your career in Steam Cloud. Keep flying here on your phone.';
export const PHONE_LABEL = 'Steam, for your PC';

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && Number.isFinite(v.seconds) && v.seconds >= 0) {
      return { seconds: v.seconds, input: String(v.input || '') };
    }
  } catch (e) {
    /* No storage, or a damaged value: a pilot nobody has seen yet. */
  }
  return { seconds: 0, input: '' };
}

/* Add the seconds just flown and remember how they were flown. Called once
 * on leaving a flight, never in a frame. Input is the stats' own word:
 * 'gamepad' (a pad and a radio alike), 'touch' or 'keyboard'. */
export function recordFlown(seconds, input) {
  const add = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 6 * 3600) : 0;
  const now = read();
  const next = { seconds: Math.min(now.seconds + add, 1e7), input: String(input || now.input) };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    /* Private mode: the pilot gets the generic panel. */
  }
  return next;
}

/* 'pad', 'phone' or null (the generic panel). */
export function steamFit() {
  const { seconds, input } = read();
  if (input === 'touch') {
    return 'phone';
  }
  if (input === 'gamepad' && seconds >= LONG_FLOWN_SECONDS) {
    return 'pad';
  }
  return null;
}

/* A phone or a tablet in the hand: a coarse pointer and no hover. Read
 * once, when a title sticker is built. */
export function isPhoneLike() {
  try {
    return typeof matchMedia === 'function'
      && matchMedia('(pointer: coarse)').matches
      && !matchMedia('(hover: hover)').matches;
  } catch (e) {
    return false;
  }
}
