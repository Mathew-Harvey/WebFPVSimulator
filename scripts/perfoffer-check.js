/*
 * perfoffer-check.js: the smoother picture offer, in the real shell.
 *
 * Boots on High with Graphics set by hand, flies, forces the watch's verdict
 * (the unit check, check:perfwatch, covers how it is reached), and holds the
 * page to: nothing offered mid flight, the offer on the pause page under
 * Resume, taking it lowers the preset and ends Auto's say, and Not now twice
 * is final. Run as `npm run check:perfoffer`.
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
import { SETTINGS_KEY } from '../src/ui/ui.js';

const ROOT = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) {
    failed += 1;
  }
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const seed = `try {
  const k = ${JSON.stringify(SETTINGS_KEY)};
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  Object.assign(s, { graphics: 'high', graphicsAuto: false, airframe: '5inch', map: 'office', hasFlown: true });
  localStorage.setItem(k, JSON.stringify(s));
  localStorage.setItem('webfpv.airhint.v2', '1');
  localStorage.removeItem('webfpv.perfsuggest.v1');
} catch (e) { /* the check then fails on what it finds */ }`;

const page = await openPage({
  root: ROOT, width: 1280, height: 720, url: '/index.html', seed: [seed],
});
const rows = () => page.evaluate('JSON.stringify(window.__ui.items().map((i) => ({ a: i.action || "", l: i.label })))').then(JSON.parse);
const verdict = () => page.evaluate('window.__perfWatch.state.verdict = "slow", 1');
try {
  await page.until('window.__shellReady === true && !!window.__ui', 120000);
  await page.until('(() => { const m = window.__map && window.__map(); return m && m.ready && m.id === "office"; })()', 120000);
  await page.evaluate("(() => { const ui = window.__ui; ui.firstRun = false; ui.craftGate = false; ui.mode = 'freestyle'; ui.show('title'); ui.act('fly'); return 1; })()");
  await page.until("window.__mode === 'flight' && window.__screen === 'flight'", 60000);

  /* Headless frames can be slow enough to read as a pause and clear a verdict
   * set from outside before the next frame sees it, so set it until it takes.
   * In the page the verdict is reached inside the same frame that reads it. */
  for (let i = 0; i < 20 && !(await page.evaluate('!!window.__ui.perfOffer')); i += 1) {
    await verdict();
    await new Promise((x) => { setTimeout(x, 300); });
  }
  const offer = JSON.parse(await page.evaluate('JSON.stringify(window.__ui.perfOffer)'));
  check('a late picture makes an offer, one step down', offer && offer.offer.to === 'medium', offer && offer.title);
  check('and nothing is drawn mid flight', await page.evaluate("window.__screen === 'flight' && !document.querySelector('.screen-paused.is-on')"));

  await page.evaluate("window.__ui.act('pause'), window.__ui.show('paused'), 1");
  await page.until("window.__screen === 'paused'", 10000);
  const r = await rows();
  check('the pause page carries it under Resume', r[0].a === 'resume' && r[1].a === 'perf-take' && r[2].a === 'perf-skip', JSON.stringify(r.slice(0, 3)));

  /* Not on the results page, whose world a preset change would rebuild. */
  await page.evaluate("window.__ui.show('results'), 1");
  check('the results page carries no offer', !(await rows()).some((x) => x.a.startsWith('perf-')));
  await page.evaluate("window.__ui.show('paused'), 1");
  /* Resume with nothing changed keeps the offer; a changed preset drops it. */
  await page.evaluate("window.__ui.act('resume'), 1");
  await page.until("window.__mode === 'flight'", 20000);
  check('resuming with the same picture keeps the offer', await page.evaluate('!!window.__ui.perfOffer'));
  await page.evaluate("window.__ui.act('pause'), window.__ui.show('paused'), 1");
  await page.until("window.__mode === 'paused'", 10000);
  await page.evaluate("window.__ui.act('perf-take'), 1");
  await new Promise((x) => { setTimeout(x, 800); });
  const s = JSON.parse(await page.evaluate('JSON.stringify(window.__ui.settings)'));
  check('taking it sets Medium by hand', s.graphics === 'medium' && s.graphicsAuto === false, `${s.graphics} auto ${s.graphicsAuto}`);
  check('and the offer is gone', await page.evaluate('window.__ui.perfOffer === null'));

  /* Not now, twice: each time back into the air, the watch starts over and
   * is given a verdict, and the pause page is asked again. */
  const again = async () => {
    await page.evaluate("window.__ui.act('resume'), 1");
    await page.until("window.__mode === 'flight'", 20000);
    for (let k = 0; k < 8 && !(await page.evaluate('!!window.__ui.perfOffer')); k += 1) {
      await page.evaluate("window.__perfWatch.state.verdict = 'slow', 1");
      await new Promise((x) => { setTimeout(x, 300); });
    }
    return page.evaluate('!!window.__ui.perfOffer');
  };
  const pause = () => page.evaluate("window.__ui.act('pause'), window.__ui.show('paused'), 1");
  for (let i = 0; i < 2; i += 1) {
    check(`offer ${i + 1} comes back after a change`, await again());
    await pause();
    await page.until("window.__mode === 'paused'", 10000);
    await page.evaluate("window.__ui.act('perf-skip'), 1");
  }
  check('after two Not nows it is not offered a third time', !(await again()));
  check('the answers are kept', await page.evaluate("JSON.parse(localStorage.getItem('webfpv.perfsuggest.v1')).declined === 2"));

  const errors = page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
  check('the page threw nothing', !errors.length, errors.join(' | ').slice(0, 400));
} finally {
  await page.close();
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
