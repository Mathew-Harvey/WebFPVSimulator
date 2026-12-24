/*
 * trap-check.js: the Quad Trap page in headless Chromium, the real page
 * and the real renderer: it comes up without an error, a round starts, a
 * quad is thrown, a shot aimed at it breaks it, the score and the shells
 * reach the screen, the round ends and the result sheet comes up.
 *
 * It steps the game by hand through window.__trap.advance, so a software
 * renderer's frame rate decides nothing. The pure rules are held by
 * scripts/trap-selftest.js; this is the join between them and the page.
 *
 * Usage: node scripts/trap-check.js [--shots=DIR]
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
import { openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const shotsArg = process.argv.find((a) => a.startsWith('--shots='));
const SHOTS = shotsArg ? shotsArg.slice(8) : '';
if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
}

let failures = 0;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`  PASS  ${name}${detail ? `: ${detail}` : ''}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `: ${detail}` : ''}`);
  }
}

async function main() {
  const page = await openPage({
    root: ROOT, width: 960, height: 540, url: '/src/trap/index.html?auto=1&seed=5&skill=rookie&quads=cine&round=short',
  });
  const shot = async (name) => {
    if (!SHOTS) {
      return;
    }
    const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
    writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const ev = (body) => page.evaluate(`(() => { ${body} })()`);
  try {
    await page.until('Boolean(window.__trap && window.__trap.game())', 120000);
    check('the page comes up and a round starts', true);
    check('the setup sheet is gone and the HUD is up', await ev("return document.getElementById('setup').hidden && !document.getElementById('hud').hidden;"));
    check('the rules came from the address', await ev("const s = window.__trap.settings(); return s.skill === 'rookie' && s.quads === 'cine' && s.round === 'short';"));
    check('the shells are drawn', await ev("return document.querySelectorAll('#shells i').length === 6;"));
    await ev('window.__trap.advance(3200); return 1;');
    check('the count ends and the round runs', await ev('return window.__trap.game().state === 1;'));
    let live = 0;
    for (let i = 0; i < 40 && !live; i += 1) {
      await ev('window.__trap.advance(100); return 1;');
      live = await ev('return window.__trap.game().liveQuads();');
    }
    check('a quad is thrown', live >= 1);
    await ev('window.__trap.advance(900); return 1;');
    await shot('thrown');
    /* The quad, held where the pilot is looking, so the shot is the page's
     * own: the camera, the muzzle and the pellets, not the game's alone. */
    await ev(`const g = window.__trap.game(); const q = g.quads.find((c) => c.live);
      q.vx = 0; q.vy = 0; q.vz = 0; q.hx = 0; q.hz = 0; q.jwx = 0; q.jwz = 0; q.wobbleAt = 1e9;
      q.x = 3; q.y = 7; q.z = 24;
      window.__trap.aimTo(Math.atan2(3, 24), Math.atan2(7 - 1.7, Math.hypot(3, 24))); return 1;`);
    await ev('window.__trap.advance(30); window.__trap.advance(30, true); window.__trap.advance(250); return 1;');
    check('a shot at it breaks it', await ev('const g = window.__trap.game(); return g.broken === 1 && g.score > 0;'));
    check('the score is on the screen', await ev("return document.getElementById('scoreN').textContent !== '0';"));
    check('a shell is spent on the screen', await ev("return document.querySelectorAll('#shells i.is-spent').length === 1;"));
    await shot('broken');
    /* Run the rest of the round out, shooting nothing. */
    for (let i = 0; i < 400; i += 1) {
      await ev('window.__trap.advance(500); return 1;');
      if (await ev('return window.__trap.game().state === 2;')) {
        break;
      }
    }
    check('the round ends by itself', await ev('return window.__trap.game().state === 2;'));
    await ev('window.__trap.advance(1600); return 1;');
    await page.until("!document.getElementById('result').hidden", 15000).catch(() => {});
    await new Promise((r) => { setTimeout(r, 600); });
    check('the result sheet comes up with a grade', await ev("return !document.getElementById('result').hidden && 'SABCD'.includes(document.getElementById('grade').textContent);"));
    await shot('result');
    check('no page errors', page.errors.length === 0, page.errors.slice(0, 3).join(' | '));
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
