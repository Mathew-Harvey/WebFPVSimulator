#!/usr/bin/env node
/*
 * WHAT A PLAYER'S COMPUTER HAS KEPT, DAMAGED. Bests, ghosts, prefs, trophies,
 * the table of owed times: each is a line of JSON in the browser, and one that
 * is half written, from an old build or from somebody's own hand must never
 * keep a game shut (2026-12-26).
 *
 * Every read of a webfpv line that this visit has not written gives junk. Each
 * of the four games is opened on it, played, paused and left, and its track
 * page and achievements are opened. Then the same with real lines: a run is
 * made, what it kept is taken, one value in each line is spoilt out of a seed,
 * and the games are opened on that. And with no room left to keep anything.
 * The settings are spoilt the same way, a third of them at a time, and a quad
 * is flown on what is left of them.
 *
 *   node scripts/damaged-check.js [--game=gt,drift,bike,surf] [--seed=1] [--with=junk,real,full,settings]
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
const GAMES = { gt: ['gtring', 'mg-gtring'], drift: ['drhoshi', 'mg-drive'], bike: ['dhsteps', 'mg-dhsteps'], surf: ['surf', 'mg-surf'] };
const WITH = arg('with', 'junk,real,full,settings').split(',');
const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});
let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `: ${detail}`}`);
  failed += ok ? 0 : 1;
}
const JUNK = ['null', '{}', '[]', '7', '"x"', 'true', '{"half":', '[null]', '{"a":null,"list":7,"runs":"x"}'];
const LOW = "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true, sound: true })); window.open = () => null;";
/* junk for whatever is asked for and was not written since */
const SPOILT = (junk) => `(() => { const get = Storage.prototype.getItem; const set = Storage.prototype.setItem; const own = new Set(['webfpv.settings.v3']); window.__read = new Set();
  Storage.prototype.setItem = function setItem(k, v) { own.add(k); return set.call(this, k, v); };
  Storage.prototype.getItem = function getItem(k) { if (this === window.localStorage && /^webfpv/.test(k) && !own.has(k)) { window.__read.add(k); return ${JSON.stringify(junk)}; } return get.call(this, k); }; })();`;

/* The game opened, gone, paused and left, then its pages in the menu. `kept`
 * asks for what the visit left behind. */
async function visit(game, seed, kept = false) {
  const [map, card] = GAMES[game];
  const page = await openPage({
    root: ROOT, width: 844, height: 420, url: `/index.html?map=${map}&fly=1&ride=1&craft=5inch&unlock=1`, seed: [LOW, ...seed],
  });
  const ev = (body) => page.evaluate(`(async()=>{${body}})()`);
  let at = 'opening';
  let wrong = '';
  let lines = {};
  let read = 0;
  try {
    await page.until("window.__ride && window.__ride() && document.querySelector('.gs.is-setup .gs-go') && getComputedStyle(document.getElementById('loading')).display === 'none'", 100000);
    at = 'the start';
    await sleep(300);
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    await sleep(1800);
    at = 'the results';
    await ev(RUN_OUT(map));
    await ev("const r = window.__ride(); for (let i = 0; i < 400; i += 1) { r.frame(1000 / 60, { roll: 0, pitch: 0, yaw: 0, throttle: 0 }, false); } return 1;");
    await sleep(900);
    at = 'the pause';
    await ev("const u = window.__ui; u.act('pause'); u.show('paused'); return 1;");
    await sleep(300);
    at = 'the menu';
    await ev("window.__ui.act('title'); return 1;");
    await page.until("window.__ui.screen === 'title' && !window.__ride()", 20000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await page.until("window.__ui.gatePageNow() === 'games'", 10000);
    at = 'the track page';
    await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
    await page.until("document.querySelector('.tp-page .tp-board')", 20000);
    await sleep(500);
    at = 'the achievements';
    await ev("const b = [...document.querySelectorAll('.tp-page button')].find((x) => /Achievements/.test(x.textContent)); b.click(); return 1;");
    await page.until("document.querySelector('.mp-wrap')", 20000);
    await sleep(400);
    at = 'the end';
    wrong = await ev("const f = window.__frameFault; return f ? `${f.message} ${(f.stack || '').split('\\n').slice(1, 4).join(' ')}` : '';");
    read = await ev('return window.__read ? window.__read.size : 0;');
    if (kept) {
      lines = await ev("return Object.fromEntries(Object.keys(localStorage).filter((k) => /^webfpv/.test(k) && k !== 'webfpv.settings.v3').map((k) => [k, localStorage.getItem(k)]));");
    }
  } catch (e) {
    wrong = `at ${at}: ${e.message.slice(0, 250)}`;
  }
  const errors = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to load resource|WebSocket/.test(e));
  await page.close();
  return { wrong: [wrong, ...errors.slice(0, 2)].filter(Boolean).join(' | '), lines, read };
}

/* one leaf of a line made something else */
function spoil(text, roll) {
  let v;
  try {
    v = JSON.parse(text);
  } catch (e) {
    return '';
  }
  const spots = [];
  const walk = (o, path) => Object.keys(o).forEach((k) => {
    spots.push([o, k, `${path}.${k}`]);
    if (o[k] && typeof o[k] === 'object' && spots.length < 3000) {
      walk(o[k], `${path}.${k}`);
    }
  });
  if (!v || typeof v !== 'object') {
    return JSON.stringify([null, 'x', -1, {}][Math.floor(roll() * 4)]);
  }
  walk(v, '');
  /* what is near the top is what the code leans on */
  const near = spots.filter(([, , p]) => p.split('.').length < 5);
  const [o, k] = near[Math.floor(roll() * near.length)] || [];
  if (o) {
    o[k] = [null, 'x', -1, {}, [], 1e9, true][Math.floor(roll() * 7)];
  }
  return JSON.stringify(v);
}
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const games = arg('game', 'gt,drift,bike,surf').split(',');
const todo = [];
if (WITH.includes('junk')) {
  todo.push(...JUNK.flatMap((junk) => games.map((game) => async () => {
    const got = await visit(game, [SPOILT(junk)]);
    check(`${game}: every kept line is ${junk}`, !got.wrong && got.read > 5, got.wrong || `only ${got.read} lines were read`);
  })));
}
if (WITH.includes('full')) {
  todo.push(...games.map((game) => async () => {
    const got = await visit(game, ["Storage.prototype.setItem = function setItem() { throw new DOMException('no room', 'QuotaExceededError'); };"]);
    check(`${game}: no room to keep anything`, !got.wrong, got.wrong);
  }));
}
if (WITH.includes('real')) {
  todo.push(...games.map((game) => async () => {
    const first = await visit(game, [], true);
    const n = Object.keys(first.lines).length;
    check(`${game}: a visit keeps its lines`, !first.wrong && n > 3, first.wrong || `${n} lines`);
    for (let i = 0; i < Number(arg('times', 5)); i += 1) {
      const roll = dice(Number(arg('seed', 1)) * 100 + i);
      const bad = Object.fromEntries(Object.entries(first.lines).map(([k, v]) => [k, spoil(v, roll)]));
      const got = await visit(game, [`Object.entries(${JSON.stringify(bad)}).forEach(([k, v]) => localStorage.setItem(k, v));`]);
      check(`${game}: one value in each of ${n} lines spoilt, ${i + 1}`, !got.wrong, `${got.wrong} WITH ${JSON.stringify(bad).slice(0, 3000)}`);
    }
  }));
}
if (WITH.includes('settings')) {
  const fly = async (spoilt) => {
    const page = await openPage({
      root: ROOT, width: 844, height: 420, url: '/index.html?map=dhsteps&fly=1&craft=5inch&unlock=1', seed: [spoilt ? `localStorage.setItem('webfpv.settings.v3', ${JSON.stringify(spoilt)}); window.open = () => null;` : LOW],
    });
    let wrong = '';
    let all = '';
    try {
      await page.until("window.__shellReady && getComputedStyle(document.getElementById('loading')).display === 'none' && (window.__ui.screen === 'flight' || !document.querySelector('.name-dialog').hidden)", 100000);
      for (let i = 0; i < 8 && await page.evaluate("window.__ui.screen !== 'flight'"); i += 1) {
        await sleep(900);
        await page.tap('Enter');
      }
      await page.until("window.__ui.screen === 'flight'", 5000);
      await sleep(2500);
      for (const on of ['pilot', 'rates', 'quad', 'advanced']) {
        await page.evaluate(`(() => { const u = window.__ui; if (u.screen === 'flight') { u.act('pause'); u.show('paused'); } u.act('${on}'); return u.items().map((r) => [r.label, r.value]).length; })()`);
        await sleep(200);
        await page.tap('Escape');
        await sleep(200);
      }
      wrong = await page.evaluate("(() => { const f = window.__frameFault; return f ? f.message + ' ' + (f.stack || '').split('\\n').slice(1, 4).join(' ') : [...window.__stateRef()].every(Number.isFinite) ? '' : 'the quad is nowhere'; })()");
      all = await page.evaluate('JSON.stringify(window.__ui.settings)');
    } catch (e) {
      wrong = e.message.slice(0, 250);
    }
    const errors = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to load resource|WebSocket/.test(e));
    await page.close();
    return { wrong: [wrong, ...errors.slice(0, 2)].filter(Boolean).join(' | '), all };
  };
  todo.push(async () => {
    const first = await fly('');
    check('settings: as they are', !first.wrong, first.wrong);
    const run = async (from) => {
      for (let i = from; i < Number(arg('times', 5)); i += 2) {
        const roll = dice(Number(arg('seed', 1)) * 1000 + i);
        const v = JSON.parse(first.all);
        const did = [];
        for (const k of Object.keys(v)) {
          /* (Low stays: this machine draws by hand) */
          if (roll() < 0.33 && !/^(graphics|graphicsAuto|airframeAsked)$/.test(k)) {
            v[k] = [null, 'x', -1, {}, [], 1e9, true, 0.5][Math.floor(roll() * 8)];
            did.push(`${k} ${JSON.stringify(v[k])}`);
          }
        }
        const got = await fly(JSON.stringify(v));
        check(`settings: ${did.length} of them spoilt, ${i + 1}`, !got.wrong, `${got.wrong} WITH ${did.join(', ')}`);
      }
    };
    await Promise.all([run(0), run(1)]);
  });
}
await Promise.all([0, 1, 2].map(async () => {
  for (let f = todo.shift(); f; f = todo.shift()) {
    await f();
  }
}));
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
