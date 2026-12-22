/*
 * funnel-check.js: the first minutes' counters and the cover's "New? Start
 * here" label, in the real shell, in headless Chromium.
 *
 * What it proves that scripts/stats-selftest.js cannot: that main.js wires
 * the steps to the places the pilot actually reaches (the page booting, the
 * flight screen, the quad leaving the ground, the race counting a gate), that
 * `fresh` is read before the flight screen turns it off, that a veteran is
 * counted as one, and that the cover labels the Fly solo panel for a browser
 * that has never flown and for nobody else.
 *
 * It replaces navigator.sendBeacon before the app runs and reads what the
 * app would have posted to the board, so no board is needed.
 *
 * Usage:
 *   npm run check:funnel
 *
 * About a minute. Not part of verify: it checks the shell, not the physics.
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
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openPage } from '../tests/lib/page.js';
import { PILOT } from './lib/pilot.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const doc = readFileSync(join(ROOT, 'tests/fixtures/course-reference.json'), 'utf8');

/* The beacon, caught. Every event the page would post lands in __beacons. */
const CATCH = `
  window.__beacons = [];
  navigator.sendBeacon = (u, b) => { b.text().then((t) => { try { window.__beacons.push(JSON.parse(t)); } catch (e) { /* not JSON */ } }); return true; };`;

const seedFor = (hasFlown) => [`${CATCH}
try {
  localStorage.setItem('webfpv.trackbuilder.autosave.v1', JSON.stringify(${doc}));
  const s = JSON.parse(localStorage.getItem('webfpv.settings.v3') || '{}');
  s.map = 'custom'; s.graphics = 'low'; s.graphicsAuto = false; s.airframeAsked = true; s.hasFlown = ${hasFlown};
  localStorage.setItem('webfpv.settings.v3', JSON.stringify(s));
} catch (e) { /* the run boots on the default map */ }`];

const through = (k) => `
  const { V } = window.__vm; const g = window.__race().gates[${k}];
  const a = V(g.x - g.az.x * 6, g.y - g.az.y * 6, g.z - g.az.z * 6);
  const b = V(g.x + g.az.x * 6, g.y + g.az.y * 6, g.z + g.az.z * 6);
  const hd = Math.atan2(g.az.x, g.az.z);
  await window.__settle(a, hd, 1.2);
  await window.__fly(window.__ramp(a, b, 1.6, 8), { heading: hd, extraMs: 100 });
  return window.__race().next;`;

let fails = 0;
const check = (what, ok, got) => {
  fails += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}: ${got}`);
};

async function run(name, hasFlown) {
  const page = await openPage({ root: ROOT, width: 400, height: 260, url: '/index.html', seed: seedFor(hasFlown) });
  const ev = async (expr) => {
    const r = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  const beacons = async () => JSON.parse(await ev('return JSON.stringify(window.__beacons.filter((b) => b.kind === "funnel"))'));
  const steps = async () => (await beacons()).map((b) => b.step);
  try {
    for (let i = 0; i < 240 && !(await ev('return !!window.__shellReady')); i += 1) {
      await sleep(500);
    }
    await sleep(500);
    check(`${name}: opening the simulator sends open, once`, (await steps()).filter((s) => s === 'open').length === 1,
      JSON.stringify(await steps()));

    /* The cover's Fly solo panel. */
    const kick = await ev(`
      const ui = window.__ui;
      ui.show('title');
      await new Promise((r) => setTimeout(r, 400));
      const k = [...document.querySelectorAll('.gate-card')].find((c) => /Fly solo/.test(c.textContent));
      return k ? (k.querySelector('.gate-card-kicker') || {}).textContent || '' : 'no card';`);
    check(`${name}: the Fly solo panel's label`, hasFlown ? kick === 'Just you' : kick === 'New? Start here', JSON.stringify(kick));

    await ev("const ui = window.__ui; ui.settings.feelTuning = false; ui.onAction('fly', ui.settings); return 1;");
    for (let i = 0; i < 120 && !(await ev('const m = window.__map && window.__map(); return !!(m && m.ready)')); i += 1) {
      await sleep(500);
    }
    await sleep(4000);
    await ev(`${PILOT}\nwindow.__drawOff && window.__drawOff(true); return 1;`);
    for (let k = 0; k < 3; k += 1) {
      await ev(through(k));
    }
    await sleep(500);
    const got = await beacons();
    const have = got.map((b) => b.step);
    for (const want of ['open', 'flight', 'takeoff', 'gate1', 'gate3']) {
      check(`${name}: ${want} was sent exactly once`, have.filter((s) => s === want).length === 1, JSON.stringify(have));
    }
    check(`${name}: every step says ${hasFlown ? 'old' : 'new'} browser`, got.length > 0 && got.every((b) => b.fresh === !hasFlown),
      JSON.stringify(got.map((b) => b.fresh)));
    check(`${name}: nothing that is not a step on the board's list`,
      have.every((s) => ['open', 'flight', 'takeoff', 'gate1', 'gate3', 'lap1', 'min5'].includes(s)), JSON.stringify(have));
    check(`${name}: no lap or five minutes yet`, !have.includes('lap1') && !have.includes('min5'), JSON.stringify(have));
  } finally {
    await page.close?.();
  }
}

try {
  await run('a newcomer', false);
  await run('a veteran', true);
} catch (e) {
  console.error(e);
  fails += 1;
}
console.log(`\nfunnel-check: ${fails} failed`);
process.exit(fails ? 1 : 0);
