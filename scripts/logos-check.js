/*
 * logos-check.js: the partners on the boards of the four mini games.
 *
 * First the sums, in Node: a logo is never stretched, whatever board it is on,
 * and whoever has had the fewest is next (src/art/partnerboard.js). Then the
 * places themselves: every partner who may be shown there is, on each of them.
 *
 *   npm run check:logos                 one of each game
 *   npm run check:logos -- --all        every track and every wave
 *   npm run check:logos -- --only=ID,ID
 *   npm run check:logos -- --graphics=low
 *
 * It says nothing about how they look: that is a picture and somebody's eyes.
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

import { fileURLToPath } from 'node:url';
import {
  boardPartners, cutOf, paintBoard, sharesOf, signOf, CELL,
} from '../src/art/partnerboard.js';
import { FREE, TRACKS } from '../src/maps/tracks.js';
import { PARTNERS } from '../src/partners/roster.js';
import { openPage } from '../tests/lib/page.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const arg = (name, or) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `=${or}`).split('=')[1];
let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  passed += ok ? 1 : 0;
  failed += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

/* What was drawn, on a canvas that only writes it down. */
function paper() {
  const at = [];
  const g = new Proxy({ drawImage: (img, x, y, w, h) => at.push({ x, y, w, h }) }, {
    get: (o, k) => (k in o ? o[k] : () => {}), set: () => true,
  });
  return { g, at };
}

const near = (a, b, by = 0.01) => Math.abs(a / b - 1) < by;
const list = boardPartners('gtring');
console.log('\nthe sums');
check('everybody who is a partner now is on the list', PARTNERS.every((p) => !p.logo || list.includes(p)), list.map((p) => p.slug).join(' '));
{
  let worst = 0;
  let out = 0;
  for (const p of list) {
    for (const [w, h] of [[512, 128], [768, 207], [300, 300]]) {
      for (const shape of [1.6, 3.7, 4, 9, 21]) {
        for (const times of [1, 2, 3]) {
          const { g, at } = paper();
          paintBoard(g, p, {}, 0, 0, w, h, shape, times);
          for (const d of at) {
            /* its shape on the board in the world, not in the cell */
            worst = Math.max(worst, Math.abs(((d.w / w) * shape) / (d.h / h) / p.logo.aspect - 1));
            out += d.x < -0.01 || d.y < -0.01 || d.x + d.w > w + 0.01 || d.y + d.h > h + 0.01 ? 1 : 0;
          }
        }
      }
    }
  }
  check('a logo keeps its own shape on every board', worst < 1e-6, `${(worst * 100).toFixed(4)}% at worst`);
  check('and is all on it, none of it cut off', out === 0, `${out} over an edge`);
}
{
  let bad = 0;
  let cut = 0;
  for (const p of list) {
    for (let shape = signOf(p); shape < 40; shape += 0.31) {
      const { times, part } = cutOf(p, shape);
      /* a cut of the cell is the shape of the board it is laid on */
      bad += near(part * CELL * signOf(p), shape / times) ? 0 : 1;
      /* and holds the logo, which is the middle of the cell */
      cut += part * CELL * signOf(p) + 1e-6 < p.logo.aspect * 0.72 ? 1 : 0;
    }
  }
  check('a cut from a cell is the shape of the wall it is on', bad === 0, `${bad} are not`);
  check('and never cuts into the logo', cut === 0, `${cut} do`);
}
{
  const s = sharesOf(list);
  for (let i = 0; i < 90; i += 1) {
    s.next(8);
  }
  check('everybody has the same share', Math.max(...s.had) - Math.min(...s.had) <= 1, s.had.join(' '));
  check('a board nobody fits is nobody\'s', sharesOf(list).next(0.5) === -1);
  const row = sharesOf(list).row(18);
  check('a long one is shared by as many as it holds, all of it', row.length > 2 && near(row.reduce((n, [, part]) => n + part, 0), 1) && row.every(([k, part]) => part * 18 >= signOf(list[k]) - 1e-6), row.map(([k]) => list[k].slug).join(' '));
}

/* ------------------------------------------------------------------ */

const gfx = arg('graphics', 'low');
const every = Object.values(TRACKS).flatMap((g) => g.map((t) => t.id || t));
const only = arg('only', '');
const maps = only ? only.split(',') : (process.argv.includes('--all') ? every : Object.values(FREE));
console.log(`\nthe places, on ${gfx}`);
async function look(map) {
  const page = await openPage({
    root: ROOT, width: 480, height: 270, url: `/index.html?map=${map}&graphics=${gfx}&unlock=1&fly=1`,
  });
  try {
    await page.until(`window.__map && window.__shellReady === true && __map().id === '${map}' && __map().ready`, 120000);
    const { result } = await page.cdp.send('Runtime.evaluate', { expression: 'JSON.stringify([__map().sold || null, __marks().marks.length])', returnByValue: true }, page.sessionId);
    const [boards, marks] = JSON.parse(result.value);
    if (!boards) {
      /* a map from before the mini games that is drifted on too: it has the
       * marks every map has (src/art/), and only that it has any is asked */
      check(`${map}: the map's own partner marks are up`, marks > 0, `${marks}`);
      return;
    }
    const sold = boards;
    const want = boardPartners(map).map((p) => p.slug);
    const none = want.filter((s) => !(sold[s] > 0));
    check(`${map}: every partner is on it`, want.length > 0 && none.length === 0, none.length ? `not ${none.join(', ')}` : want.map((s) => Math.round(sold[s])).join(' '));
    check(`${map}: and nobody who may not be`, Object.keys(sold).every((s) => want.includes(s)));
  } catch (e) {
    check(`${map}: it loads`, false, String(e).slice(0, 200));
  } finally {
    await page.close();
  }
}
const left = [...maps];
await Promise.all(Array.from({ length: Number(arg('at-once', 2)) }, async () => {
  while (left.length) {
    await look(left.shift());
  }
}));
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
