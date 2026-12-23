/*
 * perfwatch.js: notices a picture that keeps running late, in any game mode,
 * and works out which graphics setting to offer for it.
 *
 * WHY THIS EXISTS. Auto graphics (autoscale.js) already moves the resolution
 * and the preset for a pilot who left Graphics on Auto, and only while the
 * frames are flight or the title's attract flight. A pilot who picked a preset
 * by hand, or who flies a film, had nobody watching, and the first they knew
 * was a choppy picture and a guess at which row in Settings to touch. This
 * watches every in-world frame the same way for every game mode (solo, rooms,
 * every mini game: they all draw through the same loop) and, once the evidence
 * is firm, lets the pause and results pages OFFER one step down. It never
 * changes anything itself and never says anything mid flight.
 *
 * LATENCY. One call per frame, a handful of compares and adds on numbers the
 * loop already has, no allocation, no DOM, no storage. The window closes once
 * every ten seconds of frame time and that is the only branchy moment. The
 * offer is read by the menus when they are built, never per frame.
 *
 * WHAT COUNTS, and why it is not one slow second:
 *   a LATE frame is one that took more than 1.5 display periods (25 ms at
 *     60 Hz, scaled with the display and never below the sixty Hz period, as
 *     latency.js does for Auto). Missing the display's beat is what a pilot
 *     sees as stutter, whatever the average says.
 *   a HITCH is one frame over 3 periods and over 50 ms.
 *   a WINDOW is ten seconds of frames. It is BAD when a tenth or more of its
 *     frames were late, or when it had five or more hitches.
 *   the offer needs THREE BAD WINDOWS OUT OF THE LAST FOUR, so thirty seconds
 *     of it at least, and for a hitch verdict hitches in at least two of them.
 *     A shader compile, a map load or one garbage collection is one window, not
 *     three, which is the whole point: those are not a setting that is too high.
 *   NOTHING COUNTS for the first four seconds after the watch starts over,
 *     and it starts over at any gap of half a second between frames (a pause,
 *     a menu, a map swap, a hidden tab) and whenever the pilot or Auto changes
 *     the preset or the resolution. The first frames after any of those are
 *     loading and resizing, not the setting.
 *
 * WHAT IS OFFERED. suggestFor() below: one preset down while there is one, then
 * the Render scale at 75 percent if it is higher, then nothing. A pilot on Auto
 * is not offered anything, because Auto acts on the same evidence, except in a
 * film, which Auto does not watch.
 *
 * ITS OWN STORAGE KEY, as the other cards have: a pilot who says Not now twice
 * is left alone for good. Read once at start, written on an answer.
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
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

export const PERF_WINDOW_MS = 10000;
export const PERF_GRACE_MS = 4000;
export const PERF_GAP_MS = 500;
export const PERF_LATE_FACTOR = 1.5;
export const PERF_HITCH_FACTOR = 3;
export const PERF_HITCH_MIN_MS = 50;
export const PERF_BAD_LATE_FRAC = 0.1;
export const PERF_BAD_HITCHES = 5;
export const PERF_BAD_NEEDED = 3;
export const PERF_WINDOWS_KEPT = 4;
export const PERF_MAX_ASKS = 2;
export const PERF_STORE_KEY = 'webfpv.perfsuggest.v1';
const SIXTY_MS = 1000 / 60;

export const PERF_PRESETS = ['low', 'medium', 'high'];

export function createPerfWatch() {
  /* Ring of the last windows: 0 fine, 1 bad by late frames, 2 bad by hitches,
   * 3 bad by both. Written, never allocated. */
  const ring = new Uint8Array(PERF_WINDOWS_KEPT);
  const hitchRing = new Uint8Array(PERF_WINDOWS_KEPT);
  let ringAt = 0;
  let ringCount = 0;
  let lastNote = -1e9;
  let graceLeft = PERF_GRACE_MS;
  let winMs = 0;
  let winFrames = 0;
  let winLate = 0;
  let winHitch = 0;
  /* What the last closed window said, for the card's words. */
  const state = {
    verdict: '', lateFrac: 0, hitches: 0, windows: 0,
  };

  function reset() {
    graceLeft = PERF_GRACE_MS;
    winMs = 0;
    winFrames = 0;
    winLate = 0;
    winHitch = 0;
    ringAt = 0;
    ringCount = 0;
    ring.fill(0);
    hitchRing.fill(0);
    state.verdict = '';
    state.lateFrac = 0;
    state.hitches = 0;
    state.windows = 0;
  }

  function closeWindow() {
    const frac = winFrames > 0 ? winLate / winFrames : 0;
    const badLate = frac >= PERF_BAD_LATE_FRAC;
    const badHitch = winHitch >= PERF_BAD_HITCHES;
    ring[ringAt] = (badLate ? 1 : 0) | (badHitch ? 2 : 0);
    hitchRing[ringAt] = winHitch > 0 ? 1 : 0;
    ringAt = (ringAt + 1) % PERF_WINDOWS_KEPT;
    if (ringCount < PERF_WINDOWS_KEPT) {
      ringCount += 1;
    }
    state.lateFrac = frac;
    state.hitches = winHitch;
    state.windows += 1;
    winMs = 0;
    winFrames = 0;
    winLate = 0;
    winHitch = 0;
    let lateWins = 0;
    let hitchWins = 0;
    let hitchSeen = 0;
    for (let i = 0; i < ringCount; i += 1) {
      if (ring[i] & 1) {
        lateWins += 1;
      }
      if (ring[i] & 2) {
        hitchWins += 1;
      }
      hitchSeen += hitchRing[i];
    }
    if (lateWins >= PERF_BAD_NEEDED) {
      state.verdict = 'slow';
    } else if (hitchWins >= PERF_BAD_NEEDED && hitchSeen >= 2) {
      state.verdict = 'hitchy';
    }
  }

  /*
   * Every in-world frame, from the loop. `dtMs` is the frame interval the loop
   * already measured (capped at its own 100 ms), `periodMs` the display's
   * period (latency.displayPeriodMs()), `nowMs` performance.now(). Once the
   * verdict is set it stays until reset(), so the caller reads it for free.
   */
  function note(dtMs, periodMs, nowMs) {
    const gap = nowMs - lastNote;
    lastNote = nowMs;
    if (gap > PERF_GAP_MS) {
      reset();
      return;
    }
    if (!(dtMs > 0)) {
      return;
    }
    if (graceLeft > 0) {
      graceLeft -= dtMs;
      return;
    }
    if (state.verdict) {
      return;
    }
    const period = periodMs > SIXTY_MS ? periodMs : SIXTY_MS;
    if (dtMs > period * PERF_LATE_FACTOR) {
      winLate += 1;
      if (dtMs > period * PERF_HITCH_FACTOR && dtMs > PERF_HITCH_MIN_MS) {
        winHitch += 1;
      }
    }
    winFrames += 1;
    winMs += dtMs;
    if (winMs >= PERF_WINDOW_MS) {
      closeWindow();
    }
  }

  return { note, reset, state };
}

/*
 * What to offer a pilot, as a decision so it can be checked without a page.
 * `graphics` is the preset in force, `auto` whether Graphics is on Auto,
 * `film` whether this is a film (which Auto does not watch), `renderScale` the
 * slider in percent. Returns null for nothing to offer, or
 *   { kind: 'preset', to }      one preset down,
 *   { kind: 'scale', to }       the Render scale at 75 percent.
 */
export function suggestFor(graphics, auto, film, renderScale) {
  if (auto && !film) {
    return null;
  }
  const at = PERF_PRESETS.indexOf(graphics);
  if (at > 0) {
    return { kind: 'preset', to: PERF_PRESETS[at - 1] };
  }
  if (at === 0 && Number(renderScale) > 75) {
    return { kind: 'scale', to: 75 };
  }
  return null;
}

/* The stored answers: how many times Not now was said, and a flag for always. */
export function readPerfAsks(storage) {
  try {
    const raw = storage && storage.getItem(PERF_STORE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    return { declined: v && Number.isFinite(v.declined) ? v.declined : 0 };
  } catch (e) {
    return { declined: 0 };
  }
}

export function writePerfAsks(storage, asks) {
  try {
    if (storage) {
      storage.setItem(PERF_STORE_KEY, JSON.stringify({ declined: asks.declined }));
    }
  } catch (e) {
    /* Site data blocked: asked again next visit, which is harmless. */
  }
}

/* Whether the pilot may be offered it: not after two Not nows. */
export function perfMayAsk(asks) {
  return asks.declined < PERF_MAX_ASKS;
}

/* The words, for the pause and results rows. Plain, no numbers a pilot has no
 * use for. */
export function perfWords(verdict, offer, labelOf) {
  const what = verdict === 'hitchy'
    ? 'The picture has been stuttering'
    : 'The picture has been running late';
  if (!offer) {
    return null;
  }
  if (offer.kind === 'preset') {
    return {
      title: `Smoother picture: ${labelOf(offer.to)}`,
      note: `${what} for the last half minute. ${labelOf(offer.to)} draws less and should keep it on time. It changes the graphics preset and nothing else, and Settings can put it back.`,
    };
  }
  return {
    title: 'Smoother picture: Render scale 75 percent',
    note: `${what} for the last half minute, on the lowest preset already. A smaller picture draws faster. Settings can put it back.`,
  };
}
