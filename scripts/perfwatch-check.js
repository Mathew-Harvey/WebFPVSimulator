/*
 * perfwatch-check.js: the slow picture watch (src/render/perfwatch.js) against
 * modelled frame streams.
 *
 * The case the first version missed is the one that matters most: an
 * overloaded card, where the GPU guard holds every other draw and the frame
 * callbacks still arrive at sixty. Beside it, what must NOT be read as late: a
 * load, a frame cap the pilot chose, a slow or fast display, and frames the
 * page's own script held up. Node only, well under a second.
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
import {
  createPerfWatch, expectedGapMs, suggestFor, perfWords, readPerfVisits, writePerfVisits,
} from '../src/render/perfwatch.js';
import { GRAPHICS_IDS } from '../src/render/quality.js';
import { FPS_CAPS, RENDER_SCALES } from '../src/ui/ui.js';

let failed = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`);
  if (!ok) {
    failed += 1;
  }
}

const P60 = 1000 / 60;
/* `seconds` of callbacks. at(i) gives { dt, drew, shell }, all optional. */
function run(w, seconds, at, period = P60, cap = 0) {
  for (let ms = 0, i = 0; ms < seconds * 1000; i += 1) {
    const f = at(i);
    const dt = f.dt || period;
    w.note(dt, period, cap, f.drew !== false, f.shell || 1);
    ms += dt;
  }
  return w;
}
const fresh = () => createPerfWatch();
const steady = () => ({});
const third = (i) => ({ dt: i % 3 ? P60 : P60 * 2 });
const verdict = (w) => w.state.verdict;

check('two steady minutes: nothing', verdict(run(fresh(), 120, steady)) === '');
check('a minute with a third of the frames late: slow', verdict(run(fresh(), 60, third)) === 'slow');
check('twenty five seconds of it is not enough', verdict(run(fresh(), 25, third)) === '');
check('a steady 30 on a 60 Hz display: slow', verdict(run(fresh(), 60, () => ({ dt: P60 * 2 }))) === 'slow');
check('THE GUARD: callbacks at 60, every other draw held: slow', verdict(run(fresh(), 60, (i) => ({ drew: i % 2 === 0 }))) === 'slow');
check('a 90 ms freeze every two seconds: hitchy', verdict(run(fresh(), 60, (i) => ({ dt: i % 120 ? P60 : 90 }))) === 'hitchy');
{
  const w = run(fresh(), 5, steady);
  run(w, 9, (i) => ({ dt: i % 20 ? P60 : 100 }));
  check('one bad stretch and then steady: nothing', verdict(run(w, 90, steady)) === '');
}
check('four bad seconds at the start are not believed', (() => {
  const w = run(fresh(), 3.9, () => ({ dt: 100 }));
  run(w, 10.2, steady);
  return w.state.windows === 1 && w.state.lateFrac === 0;
})());

/* The pilot's own cap, on every display it can meet. */
for (const hz of [60, 75, 90, 120, 144, 240]) {
  for (const cap of FPS_CAPS.filter((c) => c > 0)) {
    const period = 1000 / hz;
    let since = 1e9;
    const capped = () => {
      since += period;
      const drew = since >= 1000 / cap - 1;
      if (drew) {
        since = 0;
      }
      return { drew };
    };
    const w = run(fresh(), 60, capped, period, cap);
    check(`a cap of ${cap} held on ${hz} Hz: nothing`, verdict(w) === '', `gap ${expectedGapMs(period, cap).toFixed(1)}`);
  }
}
check('a cap of 30 that is missed: slow', verdict(run(fresh(), 60, (i) => ({ drew: i % 4 === 0 }), P60, 30)) === 'slow');
check('a steady 144 Hz: nothing', verdict(run(fresh(), 60, steady, 1000 / 144)) === '');
check('a 40 Hz display on time: nothing', verdict(run(fresh(), 60, steady, 25)) === '');
check('late because the page script filled the gap: nothing', verdict(run(fresh(), 60, () => ({ dt: 40, shell: 38 }))) === '');

{
  /* A pilot who pauses every twenty five seconds. */
  const w = fresh();
  for (let k = 0; k < 4; k += 1) {
    run(w, 25, third);
    w.rest();
  }
  check('closed windows are kept across a pause', verdict(w) === 'slow');
  w.rest();
  check('a pause keeps a verdict', verdict(w) === 'slow');
  w.reset();
  check('a new world or preset forgets it', verdict(w) === '' && w.state.windows === 0);
  run(w, 25, third);
  check('and what led to it', verdict(w) === '');
}

const offer = (g, auto, scale) => suggestFor(g, auto, scale, GRAPHICS_IDS, RENDER_SCALES);
for (let i = 1; i < GRAPHICS_IDS.length; i += 1) {
  const o = offer(GRAPHICS_IDS[i], false, 100);
  check(`${GRAPHICS_IDS[i]} offers ${GRAPHICS_IDS[i - 1]}`, o && o.kind === 'preset' && o.to === GRAPHICS_IDS[i - 1]);
}
for (let i = 0; i < RENDER_SCALES.length; i += 1) {
  const o = offer('low', false, RENDER_SCALES[i]);
  const want = RENDER_SCALES[i + 1];
  check(`Low at ${RENDER_SCALES[i]} offers ${want || 'nothing'}, a value its row has`, want ? o.kind === 'scale' && o.to === want : o === null);
}
check('Full is offered Sharp first, Sharp Standard, whatever the preset',
  GRAPHICS_IDS.every((g) => suggestFor(g, false, 100, GRAPHICS_IDS, RENDER_SCALES, 'full').to === 'sharp'
    && suggestFor(g, false, 100, GRAPHICS_IDS, RENDER_SCALES, 'sharp').to === 'standard'));
check('and Auto is not', suggestFor('high', true, 100, GRAPHICS_IDS, RENDER_SCALES, 'full') === null);
check('the size offer has words', /Sharper/.test(perfWords('slow', { kind: 'size', to: 'sharp' }, () => '').title));
check('Auto is offered nothing', GRAPHICS_IDS.every((g) => offer(g, true, 100) === null));

const mem = { v: {}, getItem(k) { return k in this.v ? this.v[k] : null; }, setItem(k, x) { this.v[k] = x; } };
check('no store and an empty one both read none', readPerfVisits(null) === 0 && readPerfVisits(mem) === 0);
writePerfVisits(mem, 2);
writePerfVisits(null, 2);
check('visits are kept', readPerfVisits(mem) === 2);
check('the words name what is offered', /Low/.test(perfWords('slow', { kind: 'preset', to: 'low' }, () => 'Low').title)
  && /85%/.test(perfWords('hitchy', { kind: 'scale', to: 85 }, () => '').title));

console.log(failed ? `${failed} failed` : 'perfwatch-check: all passed');
process.exit(failed ? 1 : 0);
