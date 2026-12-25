/*
 * rateask-check.js: leaving a map after flying it sends its seconds to the
 * board and asks for its stars, once, in the real shell.
 *
 * The owner's ask of 2026-12-16: "prompt the player on leaving a track or
 * map in web to rate it", and the hours flown that Most flown orders by.
 * scripts/flown-check.js checks the clock and the rules in Node; this one
 * drives the page, against a stand in board on a local port that answers
 * /api/popular and records what it is sent:
 *
 *   1. in the air on a world, the clock's subject is that world;
 *   2. landing on the title after more than two minutes in the air posts
 *      the seconds (one post, the world's registry id) and opens "How was";
 *   3. pressing five stars rates it on the board, and the dialog closes;
 *   4. flying and leaving it again posts again and does not ask again;
 *   5. the pilot's own published track is counted and not asked about;
 *   6. the page threw nothing.
 *
 * The two minutes are put on the clock directly rather than flown, so the
 * check takes seconds. Run it as `npm run check:rateask`.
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

import http from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openPage } from '../tests/lib/page.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';

const ROOT = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..');
const WORLD = 'office';

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) {
    failed += 1;
  }
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

/* The stand in board. */
const got = { flown: [], ratings: [] };
const board = http.createServer((req, res) => {
  const head = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type',
    'content-type': 'application/json',
  };
  if (req.method === 'OPTIONS') {
    res.writeHead(204, head).end();
    return;
  }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const path = req.url.split('?')[0];
    if (req.method === 'POST' && path === '/api/flown') {
      got.flown.push(JSON.parse(body));
      res.writeHead(200, head).end('{}');
    } else if (req.method === 'POST' && path === '/api/ratings') {
      const r = JSON.parse(body);
      got.ratings.push(r);
      res.writeHead(200, head).end(JSON.stringify({
        kind: r.kind, id: r.id, mine: r.stars, rating: { count: 1, avg: r.stars, score: 3.875 },
      }));
    } else if (req.method === 'GET' && path === '/api/popular') {
      res.writeHead(200, head).end(JSON.stringify({ flown: { track: {}, map: {}, world: {} }, worlds: {} }));
    } else if (req.method === 'GET' && /^\/api\/(tracks|maps|week)/.test(path)) {
      res.writeHead(200, head).end(path.includes('maps') ? '{"maps":[]}' : '{"tracks":[],"tags":[]}');
    } else {
      res.writeHead(404, head).end('{"error":"not here"}');
    }
  });
});
await new Promise((resolve) => { board.listen(0, '127.0.0.1', resolve); });
const BOARD = `http://127.0.0.1:${board.address().port}`;

const seed = `try {
  const k = ${JSON.stringify(SETTINGS_KEY)};
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  Object.assign(s, { graphics: 'low', graphicsAuto: false, airframe: '5inch', map: ${JSON.stringify(WORLD)}, hasFlown: true });
  localStorage.setItem(k, JSON.stringify(s));
  localStorage.setItem('webfpv.airhint.v2', '1');
} catch (e) { /* the check then fails on what it finds */ }`;

const page = await openPage({
  root: ROOT, width: 1280, height: 720, url: `/index.html?board=${encodeURIComponent(BOARD)}`, seed: [seed],
});
try {
  await page.until('window.__shellReady === true && !!window.__ui', 120000);
  await page.until(`(() => { const m = window.__map && window.__map(); return m && m.ready && m.id === ${JSON.stringify(WORLD)}; })()`, 120000);

  /* 1 */
  const subject = JSON.parse(await page.evaluate(`JSON.stringify((() => {
    const ui = window.__ui;
    ui.flightClockStep('flight');
    const s = ui.flightClock.subject();
    ui.flightClockStep('paused');
    return s;
  })())`));
  check('in the air on a world, the clock is on that world', subject && subject.kind === 'world' && subject.id === WORLD, JSON.stringify(subject));

  /* 1b: the same two and a half minutes, but on the way to another track of a
   * game on the ground, which goes by the title. Not asked, and kept for later. */
  const between = JSON.parse(await page.evaluate(`(async () => {
    const ui = window.__ui;
    ui.flightClock.leave(performance.now());
    ui.flightClock.fly(${JSON.stringify(subject)}, performance.now() - 150000);
    ui.rideAsk = true;
    ui.show('title');
    await new Promise((r) => { setTimeout(r, 2500); });
    const up = !ui.nameDialog.hidden;
    ui.rideAsk = false;
    return JSON.stringify({ up, asked: Boolean(ui.rateAsked) });
  })()`));
  check('changing track inside a game is not asked about', !between.up && !between.asked, JSON.stringify(between));
  got.flown.length = 0;

  /* 2: two and a half minutes in the air, then the title. */
  await page.evaluate(`(() => {
    const ui = window.__ui;
    ui.flightClock.leave(performance.now());
    ui.flightClock.fly(${JSON.stringify(subject)}, performance.now() - 150000);
    ui.show('title');
    return 1;
  })()`);
  await page.until('window.__ui.nameDialog && !window.__ui.nameDialog.hidden && /How was/.test(window.__ui.nameDialog.textContent)', 15000)
    .catch(() => {});
  const asked = await page.evaluate('window.__ui.nameDialog.hidden ? "" : window.__ui.nameDialog.querySelector("h2").textContent');
  check('landing on the title asks how it was', /^How was /.test(asked), asked);
  await new Promise((r) => { setTimeout(r, 500); });
  check('and the seconds went to the board, once, by the world\'s id',
    got.flown.length === 1 && got.flown[0].kind === 'world' && got.flown[0].id === WORLD && got.flown[0].seconds >= 149 && got.flown[0].seconds <= 152,
    JSON.stringify(got.flown));

  /* 3 */
  await page.evaluate(`(() => {
    const b = [...window.__ui.nameDialog.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === '5 stars');
    b.click();
    return 1;
  })()`);
  await page.until('window.__ui.nameDialog.hidden', 10000).catch(() => {});
  check('five stars rates it on the board', got.ratings.length === 1 && got.ratings[0].kind === 'world' && got.ratings[0].id === WORLD && got.ratings[0].stars === 5,
    JSON.stringify(got.ratings.map((r) => ({ ...r, raterKey: r.raterKey ? 'present' : 'missing' }))));
  check('and the dialog closes itself', await page.evaluate('window.__ui.nameDialog.hidden'));

  /* 4 */
  await page.evaluate(`(() => {
    const ui = window.__ui;
    ui.rateAsked = false;
    ui.flightClock.fly(${JSON.stringify(subject)}, performance.now() - 300000);
    ui.show('freestyle');
    return 1;
  })()`);
  await new Promise((r) => { setTimeout(r, 1500); });
  check('leaving it again posts again', got.flown.length === 2, JSON.stringify(got.flown));
  check('and does not ask about a place already rated', await page.evaluate('window.__ui.nameDialog.hidden'));

  /* 5: the pilot's own published track, which this browser holds the
   * edit key for, is counted and never asked about. */
  await page.evaluate(`(() => {
    localStorage.setItem('webfpv.share.editkeys.v1', JSON.stringify({ 'trk-0000a11e': 'f'.repeat(32) }));
    const ui = window.__ui;
    ui.rateAsked = false;
    ui.flightClock.fly({ kind: 'track', id: 'trk-0000a11e', name: 'My own track' }, performance.now() - 300000);
    ui.show('title');
    return 1;
  })()`);
  await new Promise((r) => { setTimeout(r, 1500); });
  check('the pilot\'s own track is counted', got.flown.length === 3 && got.flown[2].kind === 'track', JSON.stringify(got.flown[2]));
  check('and never asked about', await page.evaluate('window.__ui.nameDialog.hidden'));

  /* 6 */
  const errors = page.errors.filter((e) => !/Failed to load resource|net::ERR_/.test(e));
  check('the page threw nothing', !errors.length, errors.join(' | ').slice(0, 400));
} finally {
  await page.close();
  board.close();
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
