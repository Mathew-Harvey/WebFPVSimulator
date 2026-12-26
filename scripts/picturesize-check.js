/*
 * picturesize-check.js: Settings, Screen, Resolution, in the real page.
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
 * picturesize-check.js: Settings, Screen, Resolution, in the real page.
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
const set = (v) => ev(`(() => { window.__ui.settings.pictureSize = '${v}'; window.__ui.onSettings(window.__ui.settings); return 1; })()`);
/* what is drawn into, whichever pipeline the map has */
const tall = () => ev("(() => { return document.querySelector('canvas').height; })()");
for (const lines of [720, 1080]) {
  await set(lines);
  const got = await tall();
  check(`${lines}p draws ${lines} lines, live`, Math.abs(got - lines) <= 1, `${got}`);
}
await set('standard');
const row = JSON.parse(await ev("(() => { window.__ui.show('pilot'); const L = window.__ui.buildItems(); const k = L.findIndex((i) => i.label === 'Resolution'); return JSON.stringify([L[k - 1] && L[k - 1].label, k < 0 ? [] : L[k].options.map((o) => o.label)]); })()"));
check('Settings has Resolution right under Graphics', row[0] === 'Graphics', row.join(': '));
check('with Auto, sizes this screen has and Native', row[1][0] === 'Auto' && row[1].includes('1080p') && row[1].at(-1) === 'Native', row[1].join(', '));
await page.close();
console.log(failed ? `${failed} failed` : 'picturesize-check: all passed');
process.exit(failed ? 1 : 0);
