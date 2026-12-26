/*
 * perfoffer-check.js: the smoother picture offer, in the real shell.
 *
 * Flies on Medium set by hand and feeds the loop's own watch what an
 * overloaded card gives it (sixty callbacks a second, every other draw held),
 * so the verdict and the offer come by the path a pilot's do. Then holds the
 * page to: nothing mid flight, one row under Resume that pushes nothing off
 * the pause page, the offer gone when the map changes, taken from the results
 * page without losing the results, a Render scale that is still there on the
 * next visit, nothing on Auto, and silence once it has been passed over.
 * Run as `npm run check:perfoffer`.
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

/* The first load only: the reload below has to find what the page saved. */
const seed = `try {
  if (!localStorage.getItem('perfoffer.seeded')) {
    localStorage.setItem('perfoffer.seeded', '1');
    localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, JSON.stringify({
      graphics: 'medium', graphicsAuto: false, airframe: '5inch', map: 'office', hasFlown: true, fpsCap: 60,
    }));
    localStorage.setItem('webfpv.airhint.v2', '1');
  }
} catch (e) { /* the check then fails on what it finds */ }`;

let page = await openPage({
  root: ROOT, width: 1280, height: 720, url: '/index.html', seed: [seed],
});
const ev = (s) => page.evaluate(s);
const ready = (id) => page.until(`window.__shellReady === true && !!window.__ui && (() => { const m = window.__map && window.__map(); return m && m.ready && m.id === '${id}'; })()`, 60000);
const fly = async () => {
  await ev("(() => { const ui = window.__ui; ui.firstRun = false; ui.craftGate = false; ui.mode = 'freestyle'; ui.show('title'); ui.act('fly'); return 1; })()");
  await page.until("window.__mode === 'flight' && window.__screen === 'flight'", 30000);
};
const pause = async () => {
  await ev("window.__ui.act('pause'), window.__ui.show('paused'), 1");
  await page.until("window.__mode === 'paused'", 10000);
};
const resume = async () => {
  await ev("window.__ui.act('resume'), 1");
  await page.until("window.__mode === 'flight'", 10000);
};
/* The next real call from the loop is answered with a minute of an overloaded
 * card's frames. The loop's own arguments are kept to be looked at. */
const overload = async () => {
  await ev(`(() => {
    const w = window.__perfWatch;
    const real = w.__real || w.note;
    w.__real = real;
    window.__fed = null;
    w.note = (...args) => {
      window.__fed = args;
      w.note = real;
      for (let i = 0; i < 3600; i += 1) { real(1000 / 60, 1000 / 60, 0, i % 2 === 0, 1); }
    };
    return 1;
  })()`);
  await page.until('!!window.__fed', 10000);
  return ev('!!window.__ui.perfOffer');
};
const rows = async () => JSON.parse(await ev('JSON.stringify(window.__ui.items().map((i) => i.action || i.label))'));
const bottom = () => ev('window.__ui.pausedMenu.lastElementChild.getBoundingClientRect().bottom');

try {
  await ready('office');
  await fly();
  await pause();
  const before = await bottom();
  await resume();

  check('an overloaded card makes an offer', await overload());
  const fed = JSON.parse(await ev('JSON.stringify(window.__fed)'));
  check('the loop tells the watch the cap, the draw and its script time',
    fed.length === 5 && fed[2] === 60 && typeof fed[3] === 'boolean' && fed[4] >= 0, JSON.stringify(fed));
  check('and says nothing mid flight', await ev("window.__screen === 'flight' && !/Smoother picture/.test(document.body.innerText)"));

  await pause();
  let r = await rows();
  check('the pause page has it once, under Resume', r[0] === 'resume' && r[1] === 'perf-take' && r.filter((a) => a === 'perf-take').length === 1);
  const after = await bottom();
  check('and Quit to title is where it was', Math.abs(after - before) < 1, `${before} to ${after}`);

  /* Another map: the offer was about this one. */
  await ev("window.__ui.settings.map = 'park', window.__ui.act('title'), 1");
  await ready('park');
  check('a new map drops the offer', await ev('window.__ui.perfOffer === null'));

  /* The results page, by the path a run ends. */
  await fly();
  check('the new map can make its own', await overload());
  await ev('window.__scoreFinish(), 1');
  await page.until("window.__screen === 'results'", 10000);
  const words = await ev('window.__ui.resultsHead.textContent + window.__ui.resultsBody.textContent');
  r = await rows();
  check('the results page has it under Fly again', r[0] === 'restart' && r[1] === 'perf-take', r.slice(0, 3).join());
  await ev("window.__ui.act('perf-take'), 1");
  await page.until("window.__map().ready && window.__ui.settings.graphics === 'low' && window.__map().graphics === 'low'", 30000).catch(() => {});
  check('taking it is Low, still off Auto', await ev("window.__ui.settings.graphics === 'low' && window.__ui.settings.graphicsAuto === false"));
  check('and the results are still there', await ev("window.__screen === 'results' && window.__mode === 'results'")
    && words === await ev('window.__ui.resultsHead.textContent + window.__ui.resultsBody.textContent'));
  check('with the row gone', !(await rows()).includes('perf-take'));

  /* On Low, a Render scale the next visit keeps. */
  await fly();
  check('Low offers a smaller picture', await overload() && await ev("window.__ui.perfOffer.offer.kind === 'scale'"));
  await pause();
  await ev("window.__ui.act('perf-take'), 1");
  const scale = await ev('window.__ui.settings.renderScale');
  await ev('setTimeout(() => location.reload(), 0), 1');
  await page.until('window.__fed === undefined', 30000);
  await ready('park');
  check('and the next visit still has it', scale < 100 && await ev('window.__ui.settings.renderScale') === scale, `${scale}`);

  /* Passed over on two pages. */
  await fly();
  check('still late: the next step is offered', await overload());
  await pause();
  await resume();
  check('Resume once leaves it up', await ev('!!window.__ui.perfOffer'));
  await pause();
  await resume();
  check('Resume twice puts it away', await ev('window.__ui.perfOffer === null'));
  await ev('window.__perfWatch.reset(), 1');
  check('for the visit', !(await overload()));
  check('and the visit is counted', await ev("JSON.parse(localStorage.getItem('webfpv.perfsuggest.v1')).declined === 1"));

  const errors = page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
  check('the page threw nothing', !errors.length, errors.join(' | ').slice(0, 400));

  /* On a bike, above Low: another preset would build the hill again and end
   * the run, so the Render scale is what is offered, and the run stands. */
  await page.close();
  page = await openPage({
    root: ROOT, width: 1280, height: 720, url: '/index.html?map=dhsteps', seed: [seed],
  });
  await ready('dhsteps');
  await fly();
  check('the quad on a hill is offered a preset', await overload() && await ev("window.__ui.perfOffer.offer.kind === 'preset'"));
  await ev("window.__ui.onRide('start'), 1");
  await page.until("!!window.__ride() && !!document.querySelector('.gs.is-setup')", 60000);
  check('getting on the bike drops it', await ev('window.__ui.perfOffer === null'));
  check('a late ride is offered a smaller picture', await overload() && await ev("window.__ui.perfOffer.offer.kind === 'scale'"));
  await ev('window.__was = window.__ride(), 1');
  await pause();
  check('on its own pause page, under Resume', (await rows())[1] === 'perf-take');
  await ev("window.__ui.act('perf-take'), 1");
  await new Promise((f) => { setTimeout(f, 1500); });
  check('and taking it leaves the ride where it was', await ev("window.__ride() === window.__was && window.__map().ready && window.__ui.settings.graphics === 'medium' && window.__ui.settings.renderScale < 100"));
  check('with no error', !page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e)).length);
} finally {
  await page.close();
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
