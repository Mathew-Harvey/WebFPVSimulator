/*
 * late-check.js: what a slow connection does to a hurried player.
 *
 * A page of the games on the ground is a module fetched when its button is
 * pressed. On a slow line there are seconds between the two, and a player who
 * has left, or gone on, by then had it come up over the menu or over the road
 * (the Leaderboard, 2026-12-25). So: every button there is on the track page,
 * the set up page, the pause and the results, and every card of the
 * Mini games page, pressed with everything after it
 * a second and a half late, and each way out of that page pressed in the same
 * breath. What is on the screen five seconds later has to be what that way out
 * leads to by itself.
 *
 *   node scripts/late-check.js --game=surf --at=tracks,setup,pause,done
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
import { openPage } from '../tests/lib/page.js';
import { RUN_OUT } from './lib/runout.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, or) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${or}`).slice(name.length + 3);
const GAMES = { surf: ['surf', 'mg-surf'], gt: ['gtring', 'mg-gtring'], drift: ['drhoshi', 'mg-drive'], bike: ['dhsteps', 'mg-dhsteps'] };
const LATE_MS = 1500;
/* --press=Leaderboard: that button alone */
const ONLY = arg('press', '');
/* --gone=1: the line is dead, not slow. What was asked for never comes, the
 * page says so or says nothing, and the way out is still a way out. */
const GONE = arg('gone', '0') === '1';
const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});

let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
}

/* The buttons a player could press now: seen, and on top. A pause is a list
 * of rows, which are the menu's own. */
const SHOWN = `[...document.querySelectorAll('button')].filter((b) => {
    const r = b.getBoundingClientRect();
    const at = !b.disabled && r.width > 8 && r.height > 8 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return at && (at === b || b.contains(at));
  }).map((b) => [b.textContent.trim().replace(/\\s+/g, ' '), b]).filter(([t]) => t)`;
const LIST = `(() => {
  const u = window.__ui;
  if (u.screen === 'paused') { return u.items().filter((i) => i.action).map((i) => i.action); }
  if (!document.querySelector('.tp-page') && u.screen === 'title') { return u.items().filter((i) => i.card).map((i) => i.card); }
  return ${SHOWN}.map(([t]) => t);
})()`;
const PRESS = (what) => `(() => {
  const u = window.__ui; const what = ${JSON.stringify(what)};
  if (u.screen === 'paused') { if (document.querySelector('.ct, .gl, .fs, .tp-page, .mp-wrap') || !u.items().some((i) => i.action === what)) { return false; } u.act(what); return true; }
  if (what === '(Escape)') { u.handleKey('Escape', false); return true; }
  if (!document.querySelector('.tp-page') && u.screen === 'title') { const i = u.items().findIndex((q) => q.card === what); u.setCursor(i); u.select(); return i >= 0; }
  const b = ${SHOWN}.find(([t]) => t === what);
  if (b) { b[1].click(); }
  return Boolean(b);
})()`;
/* What is on the screen: the menu's word for it, and every page that lies over it. */
const SEEN = `(() => {
  const u = window.__ui; const r = window.__ride && window.__ride();
  const over = ['.gl', '.ct', '.fs', '.tp-page', '.mp-wrap', '.gs.is-setup', '.gs.is-done', '.ride-done', '.rp', '.steam-offer', '.name-dialog:not([hidden])', '.st-page']
    .filter((c) => [...document.querySelectorAll(c)].some((e) => e.getClientRects().length));
  return [u.screen, r ? 'in' : 'nobody', ...over].join(' ');
})()`;
/* the ways out of each, by the word on them */
const OUT = {
  cards: ['(Escape)'],
  tracks: ['Back'],
  setup: ['Leave', '(go)'],
  pause: ['resume', 'title'],
  done: ['Leave', '(go)'],
};

async function openAt(game, at) {
  const [map, card] = GAMES[game];
  const page = await openPage({
    root: ROOT, width: 960, height: 540, url: at === 'tracks' || at === 'cards' ? '/index.html?unlock=1' : `/index.html?map=${map}&fly=1&ride=1&craft=5inch&unlock=1`, seed: ["try { localStorage.setItem('webfpv.graphics', 'low'); } catch (e) {}"],
  });
  const ev = (body) => page.evaluate(`(async()=>{${body}})()`);
  if (at === 'tracks' || at === 'cards') {
    await page.until("window.__shellReady && window.__ui && window.__ui.screen === 'title'", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await page.until("window.__ui.gatePageNow() === 'games'", 8000);
    if (at === 'cards') {
      await sleep(600);
      return { page, ev };
    }
    await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
    await page.until("Boolean(document.querySelector('.tp-page .tp-board'))", 30000);
  } else {
    await page.until("window.__ride && window.__ride() && document.querySelector('.gs.is-setup .gs-go') && getComputedStyle(document.getElementById('loading')).display === 'none'", 150000);
    if (at !== 'setup') {
      await sleep(300);
      await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
      await sleep(1500);
      if (at === 'pause') {
        await page.tap('Escape');
        await page.until("window.__ui.screen === 'paused'", 8000);
      } else {
        await ev(RUN_OUT(map));
        await ev("const r = window.__ride(); for (let i = 0; i < 500; i += 1) { r.frame(1000 / 60, { roll: 0, pitch: 0, yaw: 0, throttle: 0 }, false); } return 1;");
        await sleep(1200);
      }
    }
  }
  await sleep(500);
  return { page, ev };
}

const goWord = "(() => { const b = [...document.querySelectorAll('.gs .gs-go')].find((e) => e.getClientRects().length); return b ? b.textContent.trim().replace(/\\s+/g, ' ') : ''; })()";

async function one(game, at, press, way, quick = false) {
  const { page, ev } = await openAt(game, at);
  try {
    const all = await page.evaluate(LIST);
    const out = way === '(go)' ? await page.evaluate(goWord) : way;
    if (!press) {
      return { all, out, seen: '' };
    }
    if (!quick) {
      await page.cdp.send('Network.enable', {}, page.sessionId);
      await page.cdp.send('Network.emulateNetworkConditions', { offline: GONE, latency: GONE ? 0 : LATE_MS, downloadThroughput: -1, uploadThroughput: -1 }, page.sessionId);
    }
    const did = await ev(`const a = ${press === '(nothing)' ? 'true' : PRESS(press)}; ${quick || GONE ? 'await new Promise((r) => { setTimeout(r, 900); });' : ''} const b = ${way === '(stay)' ? 'true' : PRESS(out)}; return [a, b];`);
    await sleep(GONE ? 1500 : way === '(stay)' && !quick ? 14000 : 5000);
    const errors = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to load resource|WebSocket/.test(e));
    return { did, seen: await page.evaluate(SEEN), errors };
  } finally {
    await page.close();
  }
}

for (const game of arg('game', 'surf,gt,drift,bike').split(',')) {
  for (const at of arg('at', 'cards,tracks,setup,pause,done,quad').split(',').filter((a) => a !== 'quad')) {
    const { all } = await one(game, at);
    console.log(`late: ${game}, ${at}: ${all.join(' | ')}`);
    /* and who waits for it gets it, as on a quick line: a guard that is too
     * eager keeps every page shut, and passed all of the above (2026-12-26) */
    for (const way of GONE ? OUT[at] : [...OUT[at], '(stay)']) {
      const stay = way === '(stay)';
      const alone = stay ? null : await one(game, at, '(nothing)', way);
      if (alone) {
        check(`${way} by itself leads somewhere`, alone.did[1], alone.seen);
      }
      /* (an arrow of a row, and a track on its card, fetch nothing) */
      const todo = [...new Set(all)].filter((b) => b !== way && b.length > 1 && !/Steam|(Easy|Medium|Hard)$/.test(b) && (!ONLY || new RegExp(ONLY).test(b)));
      const run = async () => {
        for (let b = todo.shift(); b !== undefined; b = todo.shift()) {
          const got = await one(game, at, b, way).catch((e) => ({ did: [true, true], seen: `threw ${e.message.slice(0, 200)}`, errors: [] }));
          if (stay) {
            const quick = await one(game, at, b, way, true).catch(() => got);
            check(`${b}, and wait`, got.did[0] === quick.did[0] && got.seen === quick.seen && !got.errors.length, `${got.seen}${got.seen === quick.seen ? '' : ` where a quick line has ${quick.seen}`} ${got.errors.slice(0, 1).join('')}`);
          } else if (got.did[0] && got.did[1]) {
            /* a button that does its own work at once (the garage, another go)
             * leads where the two lead on a quick line */
            const fast = got.seen === alone.seen ? alone : await one(game, at, b, way, true).catch(() => alone);
            check(`${b}, then ${way}`, (got.seen === alone.seen || (fast.did[1] && got.seen === fast.seen)) && !got.errors.length, `${got.seen}${got.seen === alone.seen ? '' : ` where ${way} alone is ${alone.seen}, and with time between ${fast.did[1] ? fast.seen : 'it cannot be pressed'}`} ${got.errors.slice(0, 2).join(' | ')}`);
          } else {
            console.log(`  ....  ${b}: ${got.did[0] ? 'over the way out at once' : 'not there to press'}`);
          }
        }
      };
      await Promise.all([run(), run()]);
    }
  }
}
/* What is asked for outside a game's own pages: a seat asked for from a quad
 * and then the pause, and the Browser or Steam page and then the next menu. */
if (arg('at', 'cards,tracks,setup,pause,done,quad').split(',').includes('quad')) {
  const slow = async (page) => {
    await page.cdp.send('Network.enable', {}, page.sessionId);
    await page.cdp.send('Network.emulateNetworkConditions', { offline: false, latency: LATE_MS, downloadThroughput: -1, uploadThroughput: -1 }, page.sessionId);
  };
  const low = ["localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true })); window.open = () => null;"];
  console.log('late: from a quad, and from the menu');
  for (const game of arg('game', 'surf,gt,drift,bike').split(',')) {
    const page = await openPage({ root: ROOT, width: 960, height: 540, url: `/index.html?map=${GAMES[game][0]}&fly=1&craft=5inch&unlock=1`, seed: low });
    try {
      await page.until("window.__shellReady && (window.__ui.screen === 'flight' || !document.querySelector('.name-dialog').hidden)", 150000);
      for (let i = 0; i < 5 && await page.evaluate("window.__ui.screen !== 'flight'"); i += 1) {
        await sleep(900);
        await page.tap('Enter');
      }
      await page.until("window.__ui.screen === 'flight' && getComputedStyle(document.getElementById('loading')).display === 'none'", 60000);
      await sleep(1500);
      await slow(page);
      await page.tap('KeyB');
      await page.tap('Escape');
      const first = await page.evaluate(SEEN);
      await sleep(9000);
      const held = await page.evaluate(SEEN);
      check(`${game}: a seat asked for, then Escape, is the pause and stays it`, first.startsWith('paused') && held.startsWith('paused') && !/ \./.test(held), `${first}, then ${held}`);
      await page.evaluate("window.__ui.act('resume')");
      await page.until("document.querySelector('.gs.is-setup')", 45000).catch(() => {});
      check(`${game}: and Resume comes to the set up page`, /^flight in .gs.is-setup$/.test(await page.evaluate(SEEN)), await page.evaluate(SEEN));
      check(`${game}: with no error`, !page.errors.filter((e) => !/api\/|ERR_|Failed to load resource|WebSocket/.test(e)).length, page.errors.slice(0, 2).join(' | '));
    } catch (e) {
      check(`${game}: ran to its end`, false, e.message.slice(0, 300));
    } finally {
      await page.close();
    }
  }
  const page = await openPage({ root: ROOT, width: 960, height: 540, url: '/index.html?unlock=1', seed: low });
  await page.until("window.__shellReady && window.__ui.screen === 'title'", 120000);
  await slow(page);
  await page.evaluate("(() => { const u = window.__ui; u.openSteamPage('title'); u.act('gate-games'); return 1; })()");
  await sleep(5000);
  const on = await page.evaluate('[window.__ui.gatePageNow(), Boolean(window.__ui.steamPage && window.__ui.steamPage.steamPageOpen())].join()');
  check('Browser or Steam, then Mini games, is Mini games', on === 'games,false', on);
  await page.evaluate("window.__ui.openSteamPage('title')");
  await sleep(2500);
  check('and Browser or Steam by itself still opens', await page.evaluate('window.__ui.steamPage.steamPageOpen()'));
  await page.close();
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
