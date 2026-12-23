/*
 * perfwatch-check.js: the slow picture watch (src/render/perfwatch.js) against
 * modelled frame streams, and a read of main.js to hold it to every game mode.
 *
 * The cases that matter: a steady picture is never offered anything; a
 * picture that stays late for half a minute is; a map load or one long freeze
 * (a single window) is not; a pause resets it; and a fast display is not
 * judged against sixty. Node only, no browser, well under a second.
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
import fs from 'node:fs';
import {
  createPerfWatch, suggestFor, perfWords, perfMayAsk, readPerfAsks, writePerfAsks,
} from '../src/render/perfwatch.js';

let failed = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`);
  if (!ok) {
    failed += 1;
  }
}

/* Feed `seconds` of frames. `dtAt(i)` is the interval of frame i. */
function run(w, seconds, period, dtAt, clock = { t: 1000 }) {
  let spent = 0;
  let i = 0;
  while (spent < seconds * 1000) {
    const dt = dtAt(i, period);
    clock.t += dt;
    w.note(dt, period, clock.t);
    spent += dt;
    i += 1;
  }
  return clock;
}
const P60 = 1000 / 60;
const steady = (i, p) => p;
/* Every third frame is two beats long: a third of the frames late. */
const slow = (i, p) => (i % 3 === 0 ? p * 2 : p);

{
  const w = createPerfWatch();
  run(w, 120, P60, steady);
  check('steady 60 Hz for two minutes: no verdict', w.state.verdict === '');
}
{
  const w = createPerfWatch();
  run(w, 20, P60, slow);
  check('twenty seconds late is not enough', w.state.verdict === '', `windows ${w.state.windows}`);
  run(w, 30, P60, slow, { t: 1e6 });
}
{
  const w = createPerfWatch();
  run(w, 60, P60, slow);
  check('a minute of late frames: slow', w.state.verdict === 'slow', `late ${w.state.lateFrac.toFixed(2)}`);
}
{
  /* A map load: one window of heavy hitches and then steady. */
  const w = createPerfWatch();
  const c = run(w, 5, P60, steady);
  run(w, 8, P60, (i, p) => (i % 20 === 0 ? 120 : p), c);
  run(w, 90, P60, steady, c);
  check('one bad window then steady: no verdict', w.state.verdict === '');
}
{
  /* Late for 30 s but the first 3 s are the grace and do not count. */
  const w = createPerfWatch();
  run(w, 3.9, P60, (i, p) => p * 3);
  run(w, 60, P60, steady, { t: 1e6 });
  check('first four seconds are not believed', w.state.verdict === '');
}
{
  /* A pause: 2 s gap between frames resets the watch. */
  const w = createPerfWatch();
  const c = run(w, 60, P60, slow);
  check('verdict reached before the pause', w.state.verdict === 'slow');
  c.t += 2000;
  w.note(P60, P60, c.t);
  check('a pause starts it over', w.state.verdict === '' && w.state.windows === 0);
}
{
  /* Stutter: five long frames in every window, the rest on time. */
  const w = createPerfWatch();
  run(w, 60, P60, (i, p) => (i % 120 === 0 ? 90 : p));
  check('recurring hitches: hitchy', w.state.verdict === 'hitchy', `hitches ${w.state.hitches}`);
}
{
  /* 144 Hz healthy: not judged against 60. */
  const w = createPerfWatch();
  run(w, 90, 1000 / 144, steady);
  check('healthy 144 Hz: no verdict', w.state.verdict === '');
  /* 30 Hz locked display: on time at its own period. */
  const v = createPerfWatch();
  run(v, 90, 1000 / 30, steady);
  check('a 30 Hz display on time: no verdict', v.state.verdict === '');
}

check('Medium offers Low', JSON.stringify(suggestFor('medium', false, false, 100)) === '{"kind":"preset","to":"low"}');
check('High offers Medium', suggestFor('high', false, false, 100).to === 'medium');
check('Low offers Render scale 75', suggestFor('low', false, false, 100).kind === 'scale');
check('Low at 75 offers nothing', suggestFor('low', false, false, 75) === null);
check('Auto is not offered anything', suggestFor('high', true, false, 100) === null);
check('Auto in a film is offered (Auto does not watch films)', suggestFor('high', true, true, 100).to === 'medium');

const mem = {
  v: {},
  getItem(k) { return k in this.v ? this.v[k] : null; },
  setItem(k, x) { this.v[k] = x; },
};
const asks = readPerfAsks(mem);
check('fresh pilot may be asked', perfMayAsk(asks));
asks.declined = 1;
writePerfAsks(mem, asks);
check('one Not now: asked again', perfMayAsk(readPerfAsks(mem)));
asks.declined = 2;
writePerfAsks(mem, asks);
check('two Not nows: left alone', !perfMayAsk(readPerfAsks(mem)));
check('no storage at all is safe', readPerfAsks(null).declined === 0);
check('words name the preset', /Low/.test(perfWords('slow', { kind: 'preset', to: 'low' }, (x) => x[0].toUpperCase() + x.slice(1)).title));

/* Every game mode: the hook sits on the frame loop's flying condition and
 * names no game. A mini game added later is watched without touching it. */
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const hook = main.indexOf('perfWatch.note(');
const around = main.slice(Math.max(0, hook - 400), hook);
check('main.js notes frames on the shared flight condition',
  hook > 0 && /mode === 'flight' && ui\.screen === 'flight' && !replayMode/.test(around)
  && !/(drift|goat|dogfight|ball|infected|ribbon)/i.test(around.slice(-250)));
check('applySettings starts the watch over when the picture setting changes', /function applySettings\(s\) \{[\s\S]{0,700}perfKey !== perfSeenKey[\s\S]{0,200}perfWatch\.reset\(\)/.test(main));

if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
console.log('perfwatch-check: all passed');
