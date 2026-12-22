/*
 * audio-clock-check.js: the motor sound schedules nothing on a stopped clock.
 *
 * WHY THIS EXISTS. A Steam review of 2026-12-03 reported the frame rate
 * falling after nearly an hour in one session, worse and worse until the
 * sticks lagged, cured by leaving to the title. MotorAudio.update() sets a
 * dozen audio param targets every frame. While the browser holds the
 * context suspended (an output device changing or sleeping, a sleep, a tab
 * put away, and no gesture from a radio pilot to ask it back) the context's
 * clock stops, Chromium never drops those events from the timelines, and
 * every frame's insert walks all the frames before it. In the real shell
 * that took script time per frame from 1.1 ms to 4.4 ms in eight minutes.
 *
 * What this asserts, each in a headless Chromium page importing the real
 * src/render/audio.js:
 *
 *   1. suspended: a live context whose clock is stopped. A flight's worth of
 *      update() calls schedules nothing at all. On the base it scheduled
 *      thirteen a frame, so this fails there.
 *   2. growth: the cost of update() on that stopped context, first thousand
 *      frames against the last of 12,000. Reported, and a fail only past a
 *      factor of four, because a timing on a shared machine is noisy and the
 *      count above is the exact check. On the base it grows by tens.
 *   3. running: a context with its clock running (autoplay allowed for the
 *      page) still schedules every frame, so the sound is not lost.
 *   4. offline: the audio probe's path, an OfflineAudioContext given atTime,
 *      still schedules, because its context reads 'suspended' until it
 *      renders and must not be mistaken for a stopped live one.
 *   5. stalled: a context that says 'running' while its time stands still,
 *      which a lost output device can leave, schedules nothing either.
 *
 * Usage: node scripts/audio-clock-check.js. Exit code is the number of failures.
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

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* In the page: the real class on a context in the state asked for, and a
 * count of every automation call the update path makes. */
const SETUP = (state) => `(async () => {
  const { MotorAudio } = await import('/src/render/audio.js');
  const P = AudioParam.prototype;
  window.__calls = 0;
  for (const k of ['setTargetAtTime', 'setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) {
    const real = P[k];
    P[k] = function (...a) { window.__calls += 1; return real.apply(this, a); };
  }
  const within = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 1500))]);
  let ctx;
  if (${JSON.stringify(state)} === 'offline') {
    ctx = new OfflineAudioContext(2, 48000, 48000);
  } else {
    ctx = new AudioContext();
    if (${JSON.stringify(state)} === 'suspended') {
      await within(ctx.suspend());
    } else {
      await within(ctx.resume());
    }
  }
  const a = new MotorAudio();
  a.attach(ctx);
  a.setEnabled(true);
  a.setMusicEnabled(false);
  window.__a = a;
  window.__offline = ${JSON.stringify(state)} === 'offline';
  /* One frame of a hover: four motors turning, a little airspeed. */
  window.__frames = (n) => {
    const rpm = [14000, 14500, 13800, 14200];
    const t0 = performance.now();
    for (let i = 0; i < n; i += 1) {
      rpm[i & 3] = 13000 + (i % 97) * 30;
      a.update(rpm, 6 + (i % 13) * 0.1, window.__offline ? i / 60 : undefined);
    }
    return performance.now() - t0;
  };
  /* Frames as a display draws them, a few ms apart, so a running clock
   * moves between them. */
  window.__spaced = async (n) => {
    const rpm = [14000, 14500, 13800, 14200];
    for (let i = 0; i < n; i += 1) {
      rpm[i & 3] = 13000 + (i % 97) * 30;
      a.update(rpm, 6 + (i % 13) * 0.1);
      await new Promise((r) => setTimeout(r, 8));
    }
  };
  return ctx.state;
})()`;

async function main() {
  let fails = 0;
  const check = (ok, what, got) => {
    fails += ok ? 0 : 1;
    console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${got ? `: ${got}` : ''}`);
  };

  /* 1 and 2: a stopped clock. A page with no gesture cannot run a context,
   * which is the state a suspended context is in. */
  let page = await openPage({ root: ROOT, width: 320, height: 240, url: '/scripts/audio-probe.html' });
  try {
    const state = await page.evaluate(SETUP('suspended'));
    await page.evaluate('window.__calls = 0, 1');
    await page.evaluate('window.__frames(600)');
    const calls = await page.evaluate('window.__calls');
    check(state !== 'running' && calls === 0, 'a stopped clock: ten seconds of frames schedule nothing', `${state}, ${calls} automation calls`);
    const first = await page.evaluate('window.__frames(1000)');
    await page.evaluate('window.__frames(10000)');
    const last = await page.evaluate('window.__frames(1000)');
    const ratio = last / Math.max(first, 0.05);
    check(ratio < 4, 'and a frame costs no more after 12,000 of them than at the start',
      `${first.toFixed(1)} ms per thousand first, ${last.toFixed(1)} ms last, x${ratio.toFixed(1)}`);
  } finally {
    await page.close();
  }

  /* 3: a running clock still gets the sound, and 5: one that says running
   * while its time stands still, as a lost output device can leave it. */
  page = await openPage({ root: ROOT, width: 320, height: 240, url: '/scripts/audio-probe.html', args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const state = await page.evaluate(SETUP('running'));
    await page.evaluate('window.__calls = 0, 1');
    await page.evaluate('window.__spaced(60)');
    const calls = await page.evaluate('window.__calls');
    /* Thirteen or fourteen a frame when every frame lands on a new render
     * quantum; a frame that shares one with the last is skipped, so allow
     * for a few. */
    check(state === 'running' && calls >= 50 * 13, 'a running clock: every frame still sets the motors and the wind', `${state}, ${calls} automation calls in 60 frames`);
    await page.evaluate(`(() => { const t = window.__a.ctx.currentTime;
      Object.defineProperty(window.__a.ctx, 'currentTime', { get: () => t, configurable: true }); return 1; })()`);
    await page.evaluate('window.__spaced(2)');
    await page.evaluate('window.__calls = 0, 1');
    await page.evaluate('window.__spaced(60)');
    const stuck = await page.evaluate('window.__calls');
    const st = await page.evaluate('window.__a.ctx.state');
    check(stuck === 0, 'a clock that says running and does not move: nothing scheduled', `${st}, ${stuck} automation calls in 60 frames`);
  } finally {
    await page.close();
  }

  /* 4: the offline probe's path. */
  page = await openPage({ root: ROOT, width: 320, height: 240, url: '/scripts/audio-probe.html' });
  try {
    const state = await page.evaluate(SETUP('offline'));
    await page.evaluate('window.__calls = 0, 1');
    await page.evaluate('window.__frames(60)');
    const calls = await page.evaluate('window.__calls');
    check(calls >= 60 * 10, 'an offline render given its own times still schedules', `${state}, ${calls} automation calls in 60 frames`);
  } finally {
    await page.close();
  }

  console.log(fails === 0 ? '\naudio clock: all pass' : `\naudio clock: ${fails} FAILED`);
  process.exit(fails);
}

main().catch((e) => {
  console.error(e);
  process.exit(99);
});
