/*
 * picturesize-check.js: Settings, Screen, Picture size, in the real page.
 * Run as `npm run check:picturesize`.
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

/*
 * picturesize-check.js: Settings, Screen, Picture size, in the real page.
 *
 * quality-check.js holds the arithmetic. This loads the page at 2560 by 1440,
 * where the High preset's 2.07 Mpx ceiling draws the canvas at 0.75 of the
 * window, and checks that the row exists, that Standard draws that, that Full
 * draws the window's own pixels and that switching is live (no reload), then
 * switches back. Software GL, so this says nothing about speed: it is the
 * latency rule's proxy for what a pilot would pay (pixels drawn).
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
  localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, JSON.stringify({
    graphics: 'high', graphicsAuto: false, airframe: '5inch', map: 'office', hasFlown: true,
  }));
  localStorage.setItem('webfpv.airhint.v2', '1');
} catch (e) { /* the check then fails on what it finds */ }`;

const page = await openPage({ root: ROOT, width: 2560, height: 1440, url: '/index.html', seed: [seed] });
const ev = (s) => page.evaluate(s);
await page.until('window.__shellReady === true && !!window.__ui', 60000);
const wide = () => ev("(() => { const c = document.querySelector('canvas'); return c ? c.width : 0; })()");

check('the setting defaults to standard', (await ev('window.__ui.settings.pictureSize')) === 'standard');
const std = await wide();
check('Standard draws under the window on a 1440p screen', std > 0 && std < 2560, `${std} wide`);
await ev("(() => { window.__ui.settings.pictureSize = 'full'; window.__ui.onSettings(window.__ui.settings); return 1; })()");
const full = await wide();
check('Full draws the window\'s own pixels, live', full === 2560, `${full} wide`);
await ev("(() => { window.__ui.settings.pictureSize = 'standard'; window.__ui.onSettings(window.__ui.settings); return 1; })()");
check('and back to Standard', (await wide()) === std);
const row = await ev("(() => { window.__ui.show('pilot'); return JSON.stringify(window.__ui.buildItems().map((i) => i.label)); })()").catch(() => '[]');
check('the Settings screen carries a Picture size row', /Picture size/.test(row), row.slice(0, 80));
await page.close();
console.log(failed ? `${failed} failed` : 'picturesize-check: all passed');
process.exit(failed ? 1 : 0);
