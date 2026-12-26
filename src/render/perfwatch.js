/*
 * perfwatch.js: notices a picture that keeps running late, in any game mode,
 * and works out which graphics setting to offer for it.
 *
 * WHY THIS EXISTS. Auto graphics (autoscale.js) moves the resolution and the
 * preset for a pilot who left Graphics on Auto. A pilot who picked a preset by
 * hand had nobody watching, and the first they knew was a choppy picture and a
 * guess at which row in Settings to touch. This watches the frames of every
 * game mode the same way (they all draw through one loop) and, once the
 * evidence is firm, lets the pause and results pages OFFER one step down. It
 * changes nothing itself and says nothing mid flight.
 *
 * LATENCY. One call per frame, a handful of compares and adds on numbers the
 * loop already has: no allocation, no DOM, no storage, no clock read.
 *
 * WHAT IS TIMED is the gap between DRAWN frames, not between callbacks. On an
 * overloaded card the GPU guard (gpugate.js) holds every other draw while the
 * callbacks still arrive at sixty, so a watch on the callbacks reads a perfect
 * sixty while the pilot sees thirty. The first version did exactly that.
 *
 * WHAT COUNTS, and why it is not one slow second:
 *   the EXPECTED gap is the display's period, never under a 60 Hz frame, or
 *     where a frame cap is set the first refresh the cap lets a draw land on:
 *     a pilot who asked for 30 is not running late at 30.
 *   a LATE frame took more than 1.5 expected gaps. A HITCH took more than
 *     three, and more than 50 ms.
 *   a gap the page's own script filled is neither: fewer pixels cannot buy
 *     that back, the rule Auto has (F5 in autoscale.js).
 *   a WINDOW is ten seconds of flying. It is BAD when a tenth of its frames
 *     were late, or when it had five hitches.
 *   the offer needs THREE BAD WINDOWS OF THE LAST FOUR. A shader compile, a
 *     load or one garbage collection is one window, not three.
 *   the first four seconds after a start or a pause do not count: rest().
 *     Windows already closed are kept across a pause, or a pilot who pauses
 *     every half minute would never be offered anything.
 *   a new map, preset or resolution forgets everything: reset().
 *
 * WHAT IS OFFERED. suggestFor() below: one preset down while there is one,
 * then one step down the Render scale row, then nothing. Nothing on Auto,
 * which acts on the same evidence by itself.
 *
 * LEFT ALONE. An offer passed over on two pages is put away for the visit, and
 * after two such visits it is not made again. Its own storage key.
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
export const PERF_LATE_FACTOR = 1.5;
export const PERF_HITCH_FACTOR = 3;
export const PERF_HITCH_MIN_MS = 50;
export const PERF_BAD_LATE_FRAC = 0.1;
export const PERF_BAD_HITCHES = 5;
export const PERF_BAD_NEEDED = 3;
export const PERF_WINDOWS_KEPT = 4;
/* Pages an offer may be passed over on in one visit, and visits. */
export const PERF_MAX_PASSES = 2;
export const PERF_MAX_VISITS = 2;
export const PERF_STORE_KEY = 'webfpv.perfsuggest.v1';
const SIXTY_MS = 1000 / 60;

/* The gap a healthy machine leaves between two drawn frames. The cap draws on
 * the first refresh at least a cap period, less its one millisecond of slack,
 * after the last draw: see THE FRAME CAP in main.js. */
export function expectedGapMs(periodMs, capHz) {
  const period = periodMs > 0 ? periodMs : SIXTY_MS;
  const capped = capHz > 0 ? Math.ceil((1000 / capHz - 1) / period) * period : 0;
  return Math.max(period, capped, SIXTY_MS);
}

export function createPerfWatch() {
  /* The last windows: bit 1 bad by late frames, bit 2 bad by hitches. */
  const ring = new Uint8Array(PERF_WINDOWS_KEPT);
  let ringAt = 0;
  let graceLeft = PERF_GRACE_MS;
  let gapMs = 0;
  let gapShellMs = 0;
  let lastShellMs = 0;
  let winMs = 0;
  let winFrames = 0;
  let winLate = 0;
  let winHitch = 0;
  const state = {
    verdict: '', lateFrac: 0, hitches: 0, windows: 0,
  };

  /* Not flying this frame: the half window is dropped and the frames after it
   * get their grace again. Cheap enough to call on every frame of a menu. */
  function rest() {
    graceLeft = PERF_GRACE_MS;
    gapMs = 0;
    gapShellMs = 0;
    lastShellMs = 0;
    winMs = 0;
    winFrames = 0;
    winLate = 0;
    winHitch = 0;
  }

  function reset() {
    rest();
    ring.fill(0);
    ringAt = 0;
    state.verdict = '';
    state.lateFrac = 0;
    state.hitches = 0;
    state.windows = 0;
  }

  function closeWindow() {
    state.lateFrac = winLate / winFrames;
    state.hitches = winHitch;
    state.windows += 1;
    ring[ringAt] = (state.lateFrac >= PERF_BAD_LATE_FRAC ? 1 : 0)
      | (winHitch >= PERF_BAD_HITCHES ? 2 : 0);
    ringAt = (ringAt + 1) % PERF_WINDOWS_KEPT;
    winMs = 0;
    winFrames = 0;
    winLate = 0;
    winHitch = 0;
    let late = 0;
    let hitchy = 0;
    let bad = 0;
    for (let i = 0; i < PERF_WINDOWS_KEPT; i += 1) {
      late += ring[i] & 1;
      hitchy += ring[i] >> 1;
      bad += ring[i] ? 1 : 0;
    }
    if (bad >= PERF_BAD_NEEDED) {
      state.verdict = late >= hitchy ? 'slow' : 'hitchy';
    }
  }

  /*
   * Every flying frame. `dtMs` is the loop's own interval (capped at its
   * 100 ms), `periodMs` the display's period, `capHz` the pilot's frame cap or
   * 0, `drew` whether this frame drew the world, `shellMs` the callback's
   * length less its drawing. A verdict stands until reset().
   */
  function note(dtMs, periodMs, capHz, drew, shellMs) {
    if (!(dtMs > 0)) {
      return;
    }
    /* This interval holds the LAST callback's work, not this one's. */
    gapMs += dtMs;
    if (lastShellMs > gapShellMs) {
      gapShellMs = lastShellMs;
    }
    lastShellMs = shellMs > 0 ? shellMs : 0;
    if (!drew) {
      return;
    }
    const gap = gapMs;
    const shell = gapShellMs;
    gapMs = 0;
    gapShellMs = 0;
    if (graceLeft > 0) {
      graceLeft -= gap;
      return;
    }
    if (state.verdict) {
      return;
    }
    const want = expectedGapMs(periodMs, capHz);
    if (gap > want * PERF_LATE_FACTOR && !(shell > want)) {
      winLate += 1;
      if (gap > want * PERF_HITCH_FACTOR && gap > PERF_HITCH_MIN_MS) {
        winHitch += 1;
      }
    }
    winFrames += 1;
    winMs += gap;
    if (winMs >= PERF_WINDOW_MS) {
      closeWindow();
    }
  }

  return { note, rest, reset, state };
}

/*
 * What to offer, as a decision so it can be checked without a page. `presets`
 * is the Graphics row's ids from lightest to heaviest and `scales` the Render
 * scale row's own values: an offer that is not on its row is thrown away by
 * loadSettings on the next visit, which is what the first version's 75 percent
 * was. Null for nothing to offer.
 */
export function suggestFor(graphics, auto, renderScale, presets, scales, pictureSize) {
  if (auto) {
    return null;
  }
  /* A pilot who lifted the pixel ceilings (Settings, Screen, Resolution)
   * is offered that back first: it is the heaviest thing they chose, and the
   * step down keeps the preset and the Render scale they picked. */
  if (pictureSize === 'full' || pictureSize === '2160') {
    return { kind: 'size', to: '1440' };
  }
  if (pictureSize === '1440') {
    return { kind: 'size', to: 'standard' };
  }
  const at = presets.indexOf(graphics);
  if (at > 0) {
    return { kind: 'preset', to: presets[at - 1] };
  }
  const now = Number(renderScale) || 100;
  let to = 0;
  for (const v of scales) {
    if (v < now && v > to) {
      to = v;
    }
  }
  return at === 0 && to > 0 ? { kind: 'scale', to } : null;
}

/* How many visits ended with the offer passed over. */
export function readPerfVisits(storage) {
  try {
    const v = JSON.parse(storage.getItem(PERF_STORE_KEY));
    return Number.isFinite(v.declined) ? v.declined : 0;
  } catch (e) {
    return 0;
  }
}

export function writePerfVisits(storage, declined) {
  try {
    storage.setItem(PERF_STORE_KEY, JSON.stringify({ declined }));
  } catch (e) {
    /* Site data blocked: offered again next visit, which is harmless. */
  }
}

/* The row's words. */
export function perfWords(verdict, offer, labelOf) {
  const what = verdict === 'hitchy' ? 'The picture keeps stuttering here.' : 'The picture keeps running late here.';
  if (offer.kind === 'size') {
    const name = offer.to === 'standard' ? 'Auto resolution' : `${offer.to}p`;
    return {
      title: `Smoother picture: ${name}`,
      note: `${what} A lower resolution draws faster. Settings puts it back.`,
    };
  }
  return offer.kind === 'preset'
    ? {
      title: `Smoother picture: ${labelOf(offer.to)}`,
      note: `${what} ${labelOf(offer.to)} graphics draw less. Settings puts it back.`,
    }
    : {
      title: `Smoother picture: ${offer.to}% size`,
      note: `${what} A smaller Render scale draws faster. Settings puts it back.`,
    };
}
