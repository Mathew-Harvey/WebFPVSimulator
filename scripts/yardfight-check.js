/*
 * yardfight-check.js: a mini game on a map with a race of its own is the
 * mini game, and the map's race waits.
 *
 * Found by the deep bug sweep of 2026-12-09. The yard track on the house
 * maps and a built map's own race (src/game/yardrace.js) were scored on
 * every frame of flight, and only their HUD stood aside under a mini game
 * (yardFrame in src/main.js: "Not under a mini game"). So a dogfight on
 * Heads' house that crossed the yard's gates beeped at each, started the
 * yard's clock behind the fight, called laps out loud over it and filed
 * their times as the yard's best.
 *
 * In the real shell, on Heads' house: a dogfight with one bot, the craft
 * put through the yard's gates in order, and the yard's race must not move;
 * then the fight is ended and the same pass starts the yard's clock, so the
 * race still works once the game is over.
 *
 * On the same fight, one more line from the same sweep: the fight's frame
 * no longer asks matchMedia on every frame.
 *
 * Not part of `npm run verify`. Run it as `npm run check:yardfight`.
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

const ROOT = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  Object.assign(s, { graphics: 'low', graphicsAuto: false, airframe: '5inch', map: 'heads', hasFlown: true, airframeAsked: true });
  localStorage.setItem(k, JSON.stringify(s));
  localStorage.setItem('webfpv.airhint.v2', '1');
  localStorage.setItem('webfpv.flightlinehint.v1', '1');
} catch (e) { /* Storage refused: the check then fails on what it finds. */ }`;

/* Every matchMedia call the page makes, counted, for the frame cost line
 * below. */
const countMedia = `(() => { const real = window.matchMedia && window.matchMedia.bind(window);
  window.__mediaAsked = 0;
  if (real) { window.matchMedia = (q) => { window.__mediaAsked += 1; return real(q); }; } })();`;

const page = await openPage({ root: ROOT, width: 1024, height: 640, seed: [seed, countMedia] });
const ev = (body) => page.evaluate(`(async () => { ${body} })()`);
try {
  await page.until('window.__shellReady === true && !!window.__ui', 120000);
  await page.until("(() => { const m = window.__map && window.__map(); return m && m.ready && m.id === 'heads'; })()", 180000);
  await ev("const ui = window.__ui; ui.firstRun = false; ui.craftGate = false; ui.mode = 'freestyle'; ui.show('title'); ui.act('fly'); return 1;");
  await page.until("window.__ui.screen === 'launch' || window.__ui.screen === 'flight'", 30000)
    .then(() => page.evaluate("window.__ui.screen === 'launch'"))
    .then((onLaunch) => (onLaunch ? page.tap('Enter') : null))
    .catch(() => {});
  await answerQuadPicker(page, 20000).catch(() => {});
  await page.until("window.__ui.screen === 'flight'", 60000);

  const yard = JSON.parse(await ev('return JSON.stringify(window.__yard());'));
  check('Heads has its yard track', Boolean(yard && yard.gates.length), yard ? `${yard.gates.length} gates` : 'none');
  /* The first real gate's travel, as the yard's own check flies it: from
   * two metres before it to two metres past, at its middle. */
  const first = yard.gates.findIndex((g) => !g.virtual);
  const g = yard.gates[first];
  const tx = -Math.sin(g.heading);
  const tz = -Math.cos(g.heading);
  const cy = g.y + g.centreY;
  const through = `window.__placeCraft(${g.x + 2 * tx}, ${cy}, ${g.z + 2 * tz}, ${g.x - 2 * tx}, ${cy}, ${g.z - 2 * tz}); return 1;`;
  const before = `window.__placeCraft(${g.x + 3 * tx}, ${cy}, ${g.z + 3 * tz}); return 1;`;

  await ev("window.__ui.dogfight = { bots: 1, skill: 'rookie', round: '3m', hits: 'arcade' }; return 1;");
  const fight = await page.until("(() => { const d = window.__dogfight && window.__dogfight(); return Boolean(d) && !d.room; })()", 60000)
    .then(() => true, () => false);
  check('a dogfight builds on Heads\' house', fight);
  /*
   * And a fight's frame asks the browser's media engine nothing: fightFrame
   * used to call matchMedia for the fire buttons on every frame, a new
   * MediaQueryList each time, in the flight loop (found by the same sweep).
   * Read over two seconds of the fight in flight, against the frames drawn.
   */
  const m0 = JSON.parse(await ev('return JSON.stringify({ asked: window.__mediaAsked, t: performance.now() });'));
  await sleep(2000);
  const m1 = JSON.parse(await ev('return JSON.stringify({ asked: window.__mediaAsked, t: performance.now() });'));
  check('a fight\'s frames ask matchMedia nothing', m1.asked - m0.asked === 0, `${m1.asked - m0.asked} calls in ${Math.round(m1.t - m0.t)} ms of flight`);

  await ev(before);
  await sleep(600);
  await ev(through);
  await sleep(1500);
  const inFight = JSON.parse(await ev('return JSON.stringify(window.__yard());'));
  check('under the fight, a pass of the yard\'s start gate starts no yard clock', inFight.started === false && inFight.laps.length === 0,
    `started ${inFight.started}, next ${inFight.next}`);

  await ev('window.__ui.dogfight = null; return 1;');
  await page.until('!window.__dogfight || !window.__dogfight()', 30000).catch(() => {});
  await ev(before);
  await sleep(600);
  const waiting = JSON.parse(await ev('return JSON.stringify(window.__yard());'));
  check('with the fight over, the yard waits at its start gate', waiting.started === false && waiting.next === 0,
    `started ${waiting.started}, next ${waiting.next}`);
  await ev(through);
  const after = await page.until('window.__yard().started === true', 15000).then(() => true, () => false);
  check('with the fight over, the same pass starts the yard\'s clock', after,
    await ev('return JSON.stringify({ started: window.__yard().started, next: window.__yard().next });'));

  const errors = page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
  check('no page error', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('the check ran to the end', false, e.message);
} finally {
  await page.close();
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exitCode = failed ? 1 : 0;
