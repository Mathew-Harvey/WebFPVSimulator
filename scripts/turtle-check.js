/*
 * turtle-check.js: a quad that ends upside down, and the way back.
 *
 * Every part of it was run by no check at all (scripts/coverage.js,
 * 2026-12-24): the wait, the poke that flips it, the flip, and what the stick
 * that did the poking may do afterwards. So a real quad is flown up here,
 * rolled over and dropped, on the five inch and on the whoop, and then:
 *
 *   it waits, still, with a line on the screen that says what to do
 *   a pause in the wait goes back to the wait, and the stick that was over
 *     when the pilot paused does not flip it behind their back
 *   a poke turns it over, on the spot, upright and on the ground
 *   the stick that poked does nothing until it is let go of
 *   and then it takes off
 *   the same again from the keys, and a Restart in the middle of a flip
 *
 *   node scripts/turtle-check.js [5inch|whoop65]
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
import { SETTINGS_KEY } from '../src/ui/ui.js';
import { openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const crafts = process.argv[2] ? [process.argv[2]] : ['5inch', 'whoop65'];
let failed = 0;

/* Up, over and down. The quad is read ten milliseconds apart and flown on
 * what it has done, never on a clock: how many frames a second this machine
 * draws is not the quad's business. Answers false if it would not go over. */
const DROP = `(async () => {
  const s = () => window.__craftState();
  const nap = () => new Promise((r) => { setTimeout(r, 10); });
  const till = async (test, ms) => { const t = performance.now(); while (performance.now() - t < ms) { if (test(s())) { return true; } await nap(); } return false; };
  window.__stick(0, 0, 0, 0);
  await nap();
  const y0 = s().worldY;
  window.__stick(0, 0, 0, 0.7);
  if (!(await till((c) => c.worldY > y0 + 5, 20000))) { return 'would not climb'; }
  /* slower the nearer it is to its back, or it goes round again */
  const roll = (c) => { const left = Math.acos(Math.max(-1, Math.min(1, -c.lastUpz))); window.__stick(Math.max(0.1, Math.min(0.8, left * 0.6)), 0, 0, 0.25); return left < 0.15; };
  if (!(await till(roll, 10000))) { return 'would not roll'; }
  window.__stick(0, 0, 0, 0);
  return (await till((c) => c.turtleWait || (c.landed && c.lastUpz > 0), 20000)) ? '' : 'never came to rest';
})()`;

/* What a failure is worth reading for, of the hundred things a state holds. */
const brief = (c) => JSON.stringify(['mode', 'landed', 'turtleWait', 'turtleFlip', 'turtleRecover', 'turtleResumeGate', 'lastUpz', 'up', 'worldX', 'worldY', 'worldZ', 'speed', 'banner'].map((k) => [k, c[k]]));

for (const craft of crafts) {
  console.log(`\n${craft}`);
  const check = (name, ok, detail = '') => {
    failed += ok ? 0 : 1;
    console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${ok || !detail ? '' : `: ${detail}`}`);
  };
  const set = {
    hasFlown: true, airframe: craft, airframeAsked: true, map: 'sunny', graphics: 'low', graphicsAuto: false, flightMode: 'acro', feelAsked: true, autoReset: false,
  };
  const page = await openPage({
    root: ROOT, width: 640, height: 400, url: `/index.html?map=sunny&craft=${craft}`,
    seed: [`localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(JSON.stringify(set))})`],
  });
  const st = () => page.evaluate('JSON.stringify(window.__craftState())').then(JSON.parse);
  const ok = (what, ms = 5000) => page.until(`(() => { const c = window.__craftState(); return ${what}; })()`, ms).then(() => true, () => false);
  const stick = (...v) => page.evaluate(`(() => { window.__stick(${v.join(',')}); return 1; })()`);
  const act = (a) => page.evaluate(`(() => { window.__ui.act('${a}'); return 1; })()`);
  /* Down on its back: tried again if it landed on its feet, which a quad does. */
  const over = async () => {
    let why = '';
    for (let i = 0; i < 6; i += 1) {
      why = await page.evaluate(DROP);
      if ((await st()).turtleWait) {
        return '';
      }
    }
    return why || 'landed on its feet six times';
  };
  try {
    await page.until("window.__shellReady === true && window.__map().ready && window.__map().id === 'sunny'", 120000);
    await act('fly');
    await page.until("window.__ui.screen === 'launch' || window.__ui.screen === 'flight'", 30000);
    if (await page.evaluate("window.__ui.screen === 'launch'")) {
      await page.tap('Enter');
    }
    await page.until("window.__craftState().mode === 'flight'", 30000);

    const why = await over();
    check('dropped on its back it waits to be turned over', why === '', why);
    const down = await st();
    await page.sleep(700);
    const still = await st();
    check('still, where it fell', still.turtleWait && Math.hypot(still.worldX - down.worldX, still.worldY - down.worldY, still.worldZ - down.worldZ) < 0.01, `${brief(down)} then ${brief(still)}`);
    check('with a line on the screen that says how', /TURTLE MODE/.test(still.banner) && /flip over/.test(still.banner), still.banner);

    await act('pause');
    await stick(1, 0, 0, 0);
    await act('resume');
    await ok("c.mode === 'flight'");
    await page.sleep(500);
    const back = await st();
    check('after a pause it still waits, and a stick that was already over does not flip it', back.turtleWait && !back.turtleFlip, brief(back));
    await stick(0, 0, 0, 0);
    await ok('!c.turtleResumeGate');
    await stick(1, 0, 0, 0.6);
    check('a poke turns it over', await ok('!c.turtleWait && !c.turtleFlip && c.lastUpz > 0.95'), brief(await st()));
    const up = await st();
    check('on the spot', Math.hypot(up.worldX - down.worldX, up.worldZ - down.worldZ) < 0.6, JSON.stringify([down.worldX, down.worldZ, up.worldX, up.worldZ]));
    await page.sleep(400);
    const held = await st();
    check('and the stick that poked rolls nothing until it is let go of', held.turtleRecover && held.lastUpz > 0.9, brief(held));
    check('which the screen says', /then fly/.test(held.banner), held.banner);
    await stick(0, 0, 0, 0);
    await ok('!c.turtleRecover');
    await stick(0, 0, 0, 0.7);
    check('let go of, it takes off', await ok(`!c.landed && c.worldY > ${up.worldY} + 1 && c.lastUpz > 0.8`, 10000), brief(await st()));

    /* The keys, which ramp, and a pilot in a hurry. */
    const again = await over();
    check('over again', again === '', again);
    await page.evaluate("(() => { window.__stick(); return 1; })()");
    await page.sleep(200);
    check('hands off, it waits', (await st()).turtleWait);
    await page.tap('ArrowRight');
    check('one tap of an arrow turns it over', await ok('!c.turtleWait && !c.turtleFlip && c.lastUpz > 0.95'), brief(await st()));
    check('and it is free to fly as soon as the arrow is up', await ok('!c.turtleRecover && !c.turtle'), brief(await st()));

    const third = await over();
    check('and over a third time', third === '', third);
    await page.evaluate("(() => { window.__stick(0, 1, 0, 0); return 1; })()");
    await ok('c.turtleFlip', 2000);
    await act('restart');
    await stick(0, 0, 0, 0);
    check('a Restart in the middle of a flip is a quad on its feet at the start', await ok("c.mode === 'flight' && c.landed && !c.turtle && !c.turtleWait && !c.turtleFlip && c.up.y > 0.9 && c.lastUpz > 0.9", 8000), brief(await st()));
    await stick(0, 0, 0, 0.7);
    check('that takes off', await ok('!c.landed && c.lastUpz > 0.8', 8000), brief(await st()));
    const errors = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED/.test(e));
    check('and the page has no error to report', !errors.length, JSON.stringify(errors).slice(0, 400));
  } catch (e) {
    check('the check ran to its end', false, e.stack);
  } finally {
    await page.close();
  }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
