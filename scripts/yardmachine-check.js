/*
 * yardmachine-check.js: a machine change mid run reaches the yard's race.
 *
 * Found by the deep bug sweep of 2026-12-09. A Weight, Air grip, Motor power,
 * prop wash or Realistic physics change from the pause lands at once, and
 * applySettings in src/main.js told the MAIN race (the lap it lands in filed
 * Tuned, the next laps stamped with the new weight, the record key moved to
 * the new machine). It never told the yard's race, which times the yard
 * track on the three house maps and a map's own race on a built map
 * (src/game/yardrace.js). On a freestyle map the main race has no lap at all,
 * so the yard kept the machine its run started on: a lap flown heavy was
 * filed as the stock weight's best, and the HUD showed the old machine's.
 *
 * In the real shell, on Heads' house, in flight: the yard's key, weight and
 * Tuned stamp before and after the Weight and Air grip are moved, against
 * the machine's own record key (window.__realism().key), and a best already
 * filed under the new machine's yard key is the one the yard then holds.
 *
 * Not part of `npm run verify`. Run it as `npm run check:yardmachine`.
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
import { COURSE_ID } from '../src/maps/yardtrack/course.js';

const ROOT = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..');
const BEST_MS = 23456;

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
  Object.assign(s, { graphics: 'low', graphicsAuto: false, airframe: '5inch', map: 'heads', hasFlown: true, feelTuning: true });
  localStorage.setItem(k, JSON.stringify(s));
  localStorage.setItem('webfpv.airhint.v2', '1');
} catch (e) { /* Storage refused: the check then fails on what it finds. */ }`;

const page = await openPage({ root: ROOT, width: 1024, height: 640, seed: [seed] });
const read = async () => JSON.parse(await page.evaluate(`JSON.stringify((() => {
  const y = window.__yard();
  return {
    yard: y ? { id: y.id, key: y.key ?? null, bestMs: y.bestMs ?? null, weight: y.weight ?? null, tuned: y.tuned ?? null } : null,
    machine: window.__realism().key,
    weight: window.__air().run,
    screen: window.__ui.screen,
  };
})())`));
try {
  await page.until('window.__shellReady === true && !!window.__ui', 120000);
  await page.until("(() => { const m = window.__map && window.__map(); return m && m.ready && m.id === 'heads'; })()", 180000);
  await page.evaluate("(() => { const ui = window.__ui; ui.firstRun = false; ui.craftGate = false; ui.mode = 'freestyle'; ui.show('title'); ui.act('fly'); return 1; })()");
  await page.until("window.__ui.screen === 'launch' || window.__ui.screen === 'flight'", 30000)
    .then(() => page.evaluate("window.__ui.screen === 'launch'"))
    .then((onLaunch) => (onLaunch ? page.tap('Enter') : null))
    .catch(() => {});
  await answerQuadPicker(page, 20000).catch(() => {});
  await page.until("window.__ui.screen === 'flight'", 60000);

  const before = await read();
  check('Heads has its yard track', Boolean(before.yard), JSON.stringify(before.yard));
  const suffix = `.yard.${COURSE_ID}.${before.yard && before.yard.id}`;
  check('in flight the yard files under the machine flying', before.yard && before.yard.key === before.machine + suffix,
    `${before.yard && before.yard.key} against ${before.machine + suffix}`);

  /* The Weight moved from the pause, as the slider does, then Air grip. */
  const w2 = before.weight >= 140 ? before.weight - 20 : before.weight + 20;
  await page.evaluate(`(() => { const ui = window.__ui; ui.show('paused'); ui.settings.weight = ${w2}; ui.onSettings(ui.settings); return 1; })()`);
  const mid = await read();
  check('the Weight moved', mid.weight === w2 && mid.machine !== before.machine, `${before.weight} to ${mid.weight}`);
  check('the yard\'s laps are stamped with the new weight', mid.yard.weight === w2, `${mid.yard.weight}`);
  check('the yard files under the new machine\'s key', mid.yard.key === mid.machine + suffix, `${mid.yard.key} against ${mid.machine + suffix}`);

  /* A best already on file for the new machine is the one the yard holds
   * after the next change, Air grip, which moves the key again. */
  const after = await page.evaluate(`(async () => {
    const ui = window.__ui;
    const grip = ui.settings.airGrip >= 150 ? ui.settings.airGrip - 15 : ui.settings.airGrip + 15;
    ui.settings.airGrip = grip;
    ui.onSettings(ui.settings);
    const key = window.__realism().key + ${JSON.stringify(suffix)};
    localStorage.setItem(key, '${BEST_MS}');
    ui.settings.weight = ${before.weight};
    ui.onSettings(ui.settings);
    ui.settings.weight = ${w2};
    ui.onSettings(ui.settings);
    const y = window.__yard();
    return JSON.stringify({ key: y.key ?? null, want: key, bestMs: y.bestMs ?? null, tuned: y.tuned ?? null });
  })()`).then(JSON.parse);
  check('Air grip moves the yard\'s key with it, and its Tuned stamp', after.key === after.want && after.tuned === true, JSON.stringify(after));
  check('and the yard holds the best filed for the machine flying', after.bestMs === BEST_MS, `${after.bestMs}`);

  const errors = page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
  check('no page error', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('the check ran to the end', false, e.message);
} finally {
  await page.close();
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exitCode = failed ? 1 : 0;
