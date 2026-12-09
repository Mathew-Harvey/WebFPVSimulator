/*
 * bestkey-check.js: a race track's personal best is that track's, not every
 * track's.
 *
 * Found by the deep bug sweep of 2026-12-09: the race filed its best under
 * recordKey() in src/main.js, which names the machine (config, pack, style,
 * airframe, weight, tuning) and not the track, and every race track is the
 * one map id 'custom'. So two different tracks read and wrote ONE best: a
 * fast lap on a short track stood as the Best on a long one, and the long
 * track could never say New track record again.
 *
 * Three pages, each a fresh profile, on the same machine settings:
 *   1. track A seated: read the key the race files under;
 *   2. track B seated, with a best of 12.345 s already filed under A's key:
 *      B's key is not A's and B holds no best;
 *   3. track A again with the same best filed: A still holds it, so a best
 *      still survives a reload on its own track;
 *   4. track A in flight: a Pack charge picked in the pause, then Restart
 *      run, and the race files under the new charge.
 *
 * Reads the race's key from window.__race() and falls back to the machine
 * key (window.__realism().key) on a tree whose harness does not report it,
 * which on the base is the key the race used. Not part of `npm run verify`.
 * Run it as `npm run check:bestkey`.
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

import { answerQuadPicker, openPage } from '../tests/lib/page.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';
import { FIVE_INCH_PRESETS } from '../src/trackbuilder/presets5.js';

const ROOT = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..');
const SEAT = 'webfpv.share.import.v1';
const BEST_MS = 12345;

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) {
    failed += 1;
  }
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

/* A fresh profile on the five inch with one shipped track seated, as a
 * pilot who picked it from the Track room has, and optionally a best
 * already filed under `bestKey`. */
function seed(doc, id, bestKey) {
  const seat = { id, name: doc.name, author: '', board: '', document: doc, stock: true, standIn: false };
  return `try {
    const k = ${JSON.stringify(SETTINGS_KEY)};
    const s = JSON.parse(localStorage.getItem(k) || '{}');
    Object.assign(s, { graphics: 'low', graphicsAuto: false, airframe: '5inch', map: 'custom', hasFlown: true });
    localStorage.setItem(k, JSON.stringify(s));
    localStorage.setItem('webfpv.airhint.v2', '1');
    localStorage.setItem(${JSON.stringify(SEAT)}, ${JSON.stringify(JSON.stringify(seat))});
    ${bestKey ? `localStorage.setItem(${JSON.stringify(bestKey)}, '${BEST_MS}');` : ''}
  } catch (e) { /* Storage refused: the check then fails on what it finds. */ }`;
}

async function visit(index, id, bestKey) {
  const doc = JSON.parse(JSON.stringify(FIVE_INCH_PRESETS[index]));
  const page = await openPage({ root: ROOT, width: 1024, height: 640, seed: [seed(doc, id, bestKey)] });
  try {
    await page.until('window.__shellReady === true && !!window.__ui', 120000);
    await page.until("(() => { const m = window.__map && window.__map(); return m && m.ready && m.id === 'custom'; })()", 120000);
    const r = await page.evaluate(`JSON.stringify((() => {
      const r = window.__race();
      return {
        key: r.key ?? window.__realism().key,
        bestMs: r.bestMs ?? window.__ui.lastBestMs ?? null,
        gates: r.gates.length,
        errors: 0,
      };
    })())`);
    const out = JSON.parse(r);
    /* The page's own errors. A board that is not running refuses its
     * connections, and that is the container, not the page. */
    out.errors = page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
    out.name = doc.name;
    return out;
  } finally {
    await page.close();
  }
}

const a = await visit(0, 'bestkey-a');
console.log(`track A: ${a.name}, ${a.gates} gates, key ${a.key}`);
check('track A is a race with gates', a.gates > 0, `${a.gates}`);
check('a fresh profile holds no best on track A', a.bestMs == null, String(a.bestMs));

const b = await visit(1, 'bestkey-b', a.key);
console.log(`track B: ${b.name}, ${b.gates} gates, key ${b.key}`);
check('track B is a different race', b.gates > 0 && b.name !== a.name, `${b.name}`);
check('track B files its best under a key of its own', b.key !== a.key, `${b.key} against ${a.key}`);
check('and a best set on track A is not track B\'s best', b.bestMs == null, String(b.bestMs));

const a2 = await visit(0, 'bestkey-a', a.key);
check('track A again keeps the same key', a2.key === a.key, a2.key);
check('and its own best survives a reload', a2.bestMs === BEST_MS, String(a2.bestMs));
check('the key still starts as every best does, for the readers of webfpv.best', a.key.startsWith('webfpv.best.'), a.key);

/*
 * 4. THE PACK, chosen from the pause, waits for the next run, and a Restart
 * run is that run: the race has to file its laps under the new charge from
 * then on. Found again by the 2026-12-09 sweep (first reported, unfixed, as
 * finding 10 of the 2026-09-29 review): the reset settled the pack and
 * never moved the race's key, so the laps went under the old charge.
 */
const pack = await (async () => {
  const doc = JSON.parse(JSON.stringify(FIVE_INCH_PRESETS[0]));
  const page = await openPage({ root: ROOT, width: 1024, height: 640, seed: [seed(doc, 'bestkey-a')] });
  try {
    await page.until('window.__shellReady === true && !!window.__ui', 120000);
    await page.until("(() => { const m = window.__map && window.__map(); return m && m.ready && m.id === 'custom'; })()", 120000);
    await page.evaluate("(() => { const ui = window.__ui; ui.firstRun = false; ui.craftGate = false; ui.mode = 'race'; ui.show('title'); ui.act('fly'); return 1; })()");
    await page.until("window.__ui.screen === 'launch' || window.__ui.screen === 'flight'", 30000)
      .then(() => page.evaluate("window.__ui.screen === 'launch'"))
      .then((onLaunch) => (onLaunch ? page.tap('Enter') : null))
      .catch(() => {});
    await answerQuadPicker(page, 20000).catch(() => {});
    await page.until("window.__ui.screen === 'flight'", 60000);
    const before = JSON.parse(await page.evaluate('JSON.stringify({ key: window.__race().key ?? null, machine: window.__realism().key })'));
    await page.evaluate("(() => { const ui = window.__ui; ui.act('pause'); ui.show('paused'); ui.settings.packVoltage = 3.8; ui.onSettings(ui.settings); return 1; })()");
    const paused = JSON.parse(await page.evaluate('JSON.stringify({ key: window.__race().key ?? null, machine: window.__realism().key })'));
    await page.evaluate("(() => { window.__ui.act('restart'); return 1; })()");
    await page.until("window.__ui.screen === 'flight'", 60000);
    const after = JSON.parse(await page.evaluate('JSON.stringify({ key: window.__race().key ?? null, machine: window.__realism().key })'));
    const errors = page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
    return { before, paused, after, errors };
  } finally {
    await page.close();
  }
})();
check('a run flown on a full pack files under it', pack.before.machine.includes('.4.20') && pack.before.key === a.key, `${pack.before.key}`);
check('a Pack charge picked in the pause waits for the next run', pack.paused.machine.includes('.4.20') && pack.paused.key === a.key, `${pack.paused.key}`);
check('Restart run flies the new charge and files its laps under it', pack.after.machine.includes('.3.80')
  && pack.after.key.includes('.3.80.') && pack.after.key.endsWith(a.key.slice(a.key.lastIndexOf('.t'))), `${pack.after.key} with the machine at ${pack.after.machine}`);

const errors = [...a.errors, ...b.errors, ...a2.errors, ...pack.errors];
check('no page error on any visit', errors.length === 0, errors.slice(0, 3).join(' | '));

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exitCode = failed ? 1 : 0;
