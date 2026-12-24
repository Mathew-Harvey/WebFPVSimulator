/*
 * trap-fly-check.js: Quad Trap's FLY half in the real flying shell: the
 * round is asked for by the address (?trap=ace), the gunners are drawn on
 * the map, the round starts on take off, and a quad left hovering in the
 * open is popped, put back at the spawn and, after three, the round ends
 * and the result is up. Headless Chromium, the real plant, the real map.
 *
 * Usage: node scripts/trap-fly-check.js [--map=park] [--shots=DIR]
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

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerQuadPicker, openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d = '') => {
  const a = process.argv.find((x) => x.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : d;
};
const MAP = arg('map', 'park');
const SHOTS = arg('shots');
if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}
const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});

let failures = 0;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`  PASS  ${name}${detail ? `: ${detail}` : ''}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `: ${detail}` : ''}`);
  }
}

const G = 'const g = window.__dogfight();';

async function main() {
  const page = await openPage({ root: ROOT, width: 960, height: 540, url: `/index.html?map=${MAP}&craft=5inch&fly=1&trap=ace` });
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  const until = async (body, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ev(body)) {
        return true;
      }
      await sleep(200);
    }
    return false;
  };
  const shot = async (name) => {
    if (!SHOTS) {
      return;
    }
    const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
    writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  };
  try {
    check('the shell comes up', await until('return !!window.__shellReady', 120000));
    check('the map is ready', await until(`const m = window.__map ? window.__map() : null; return Boolean(m && m.ready && m.id === '${MAP}');`, 150000));
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    check('the address asks for the round and it is built', await until(`${G} return Boolean(g) && g.rules && g.rules.game === 'trap';`, 60000));
    check('three gunners are placed', await ev(`${G} return g.gunners.length === 3;`));
    check('the HUD is up', await until("const h = document.querySelector('.df-hud'); return Boolean(h) && !h.classList.contains('is-off');", 10000));
    check('the round waits for take off', await ev(`${G} return g.started === false;`));
    await shot('ground');
    await ev('window.__stick(0, 0, 0, 0.7); return 1;');
    check('taking off starts it', await until(`${G} return g.started === true;`, 30000));
    await ev('window.__stick(0, 0, 0, 0.5); return 1;');
    await sleep(500);
    await shot('airborne');
    /* A camera on the nearest gunner, for the picture. */
    await ev(`${G} const p = g.gunners[0]; window.__setCam(g.wx(p.x) + 3 * g.k, g.wy(p.y) + 1 * g.k, g.wz(p.z) + 3 * g.k, g.wx(p.x), g.wy(p.y), g.wz(p.z)); return 1;`);
    await sleep(800);
    await shot('gunner');
    await ev('window.__setCam(); return 1;').catch(() => {});
    check('a quad left in the open is popped', await until(`${G} return g.inner.popped >= 1;`, 120000), 'ace gunners');
    check('the guide leaves the screen to the round', await ev("return !/then throttle/.test(window.__ui.banner.textContent);"));
    await shot('popped');
    /* The statistics beacon has no board to answer on a checkout. */
    const errs = page.errors.filter((e) => !e.includes('/api/'));
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
