/*
 * steamlock-check.js: npm run check:steamlock. One track of each game on the
 * ground is the web's and the rest are the Steam edition's (the owner,
 * 2026-12-23). What has to hold, whatever tracks are added:
 *
 *   the lists    every track has a map, a picture and words; every locked map
 *                of its own is on one list; the free one of each is here
 *   the web      a locked map is in no list, answers to no link and is never
 *                fetched, not a file of it, and its teaser only when it is
 *                asked about
 *   Steam        has all of them and never sees the offer
 *   ground       B on a place anybody may fly is no way round the lock
 *   an address   ?edition=steam and ?unlock=1 open nothing on a public one
 *   rooms        one on a locked track says so and offers, and joins nothing
 *
 * `--teasers` also asks for the video of every locked track, its length, its
 * size and its silence, and says which have none (scripts/teaser.js makes
 * them). They are made last, so it is a question of its own, and
 * `--teasers --only=teasers` asks it with no page opened.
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

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALL_MAPS, MAPS, lockedMap } from '../src/maps/registry.js';
import { FREE, TRACKS } from '../src/maps/tracks.js';
import { locked, lockedPlace, tracksOf } from '../src/share/steamlock.js';
import { PLANS } from '../src/game/gt/plans.js';
import { STEAM_PLACES } from '../src/share/patreon.js';
import { answerQuadPicker, openPage } from '../tests/lib/page.js';

const ROOT = process.env.CHECK_ROOT || dirname(dirname(fileURLToPath(import.meta.url)));
const TEASER_MAX = 1.6 * 1024 * 1024;
let failed = 0;
const check = (name, ok, more = '') => {
  if (!ok) {
    failed += 1;
  }
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${ok || !more ? '' : `: ${more}`}`);
};
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/* ---- the lists ---- */

const games = Object.keys(TRACKS);
const every = games.flatMap((g) => TRACKS[g].map((t) => ({ g, ...t })));
check('four games, each with one free track that is on its list', games.join() === 'car,drift,bike,surf' && games.every((g) => TRACKS[g].some((t) => t.id === FREE[g])));
check('no two tracks of a game share an id or a name', games.every((g) => new Set(TRACKS[g].map((t) => t.id)).size === TRACKS[g].length && new Set(TRACKS[g].map((t) => t.name)).size === TRACKS[g].length));
check('every track has a map in the registry', every.every((t) => ALL_MAPS.some((m) => m.id === t.map)), every.filter((t) => !ALL_MAPS.some((m) => m.id === t.map)).map((t) => t.id).join());
check('and a picture', every.every((t) => existsSync(join(ROOT, t.art || `assets/thumbs/${t.map}.jpg`))), every.filter((t) => !existsSync(join(ROOT, t.art || `assets/thumbs/${t.map}.jpg`))).map((t) => t.id).join());
check('and one short line, a level, and three facts at the most', every.every((t) => t.line.length > 20 && t.line.length <= 110 && /[.!]$/.test(t.line) && ['Easy', 'Medium', 'Hard'].includes(t.level) && t.facts.length <= 3 && t.facts.every((f) => f.length <= 18)), every.filter((t) => t.line.length > 110).map((t) => t.id).join());
/* (a survey measured again moves both, and the card is written by hand) */
const card = (t) => { const p = PLANS[t.map]; return p ? `${p.name} ${p.km.toFixed(1)} km ${p.turns} corners` : 'no plan'; };
check('a circuit\'s card says the length and the corners of the road there is', TRACKS.car.every((t) => card(t) === `${t.name} ${t.facts.join(' ')}`), TRACKS.car.filter((t) => card(t) !== `${t.name} ${t.facts.join(' ')}`).map((t) => `${t.id}: ${t.facts.join(' ')}, and it is ${card(t)}`).join());
check('no dash in any of it, and no real place named', every.every((t) => !/[\u2013\u2014]/.test(JSON.stringify(t)) && !/n.rburgring|nordschleife|spa.francorchamps|monza|suzuka|le mans|sarthe|bathurst|panorama|laguna|seca|silverstone|brands hatch|imola|interlagos|road america|sebring|daytona|ebisu|tsukuba|okayama|fuji|nazar|teahupo|maverick|jaws|pe.?ahi|mullaghmore|waimea|pipeline|cortes|shipstern|fort william|leogang|val di sole|champery|hardline|rampage/i.test(`${t.name} ${t.line} ${t.facts}`)));
const alone = ALL_MAPS.filter((m) => m.steamOnly).map((m) => m.id);
check('every map that is locked whole is on a list, and none of them is a free one', alone.every((id) => every.some((t) => t.map === id) && !Object.values(FREE).includes(id)), alone.join());
check('nothing that was free to fly before the mini games is locked whole', ['city', 'custom', 'built', 'drift', 'dock', 'ekimae', 'moto', 'dhsteps', 'surf', 'gtring'].every((id) => !alone.includes(id)));
check('the web has none of the locked maps', alone.length > 0 && alone.every((id) => !MAPS.some((m) => m.id === id) && lockedMap(id)));
check('`locked` is true for every track but the free one', every.every((t) => locked(t.g, t.id) === (t.id !== FREE[t.g])), every.filter((t) => locked(t.g, t.id) !== (t.id !== FREE[t.g])).map((t) => t.id).join());
check('and never for what a player made, or a map that is no game\'s', games.every((g) => !locked(g, 'built') && !locked(g, 'custom') && !locked(g, 'trk-1234') && !locked(g, '')));
check('a circuit is the drift cars\' to unlock too, a stretch of one as well', locked('drift', 'gtring') && locked('drift', 'gtparco:1') && !locked('drift', 'drhoshi'));
check('every track is still shown', games.every((g) => tracksOf(g).length === TRACKS[g].length));
check('a link to a locked map knows its game', alone.every((id) => (lockedPlace(id) || {}).game) && !lockedPlace('city') && !lockedPlace(''));
check('the store\'s button is counted from here', STEAM_PLACES.includes('track'));

/* ---- the address ---- */

const asks = (search, host, desktop = false) => execFileSync(process.execPath, ['--input-type=module', '-e', `
  globalThis.window = { location: { search: ${JSON.stringify(search)}, hostname: ${JSON.stringify(host)}, href: 'https://x/' }, ${desktop ? 'webfpvDesktop: { content: {} }, ' : ''}fetch() {}, addEventListener() {} };
  globalThis.document = { documentElement: { dataset: {} } };
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  const e = await import(${JSON.stringify(join(ROOT, 'src/steam/edition.js'))});
  const m = await import(${JSON.stringify(join(ROOT, 'src/maps/registry.js'))});
  console.log(Number(e.STEAM_EDITION) + '' + Number(e.TRACKS_UNLOCKED) + Number(m.MAPS.some((x) => x.steamOnly)));
`], { encoding: 'utf8' }).trim();
check('the public address unlocks for nobody', ['?edition=steam', '?unlock=1', '?edition=steam&unlock=1'].every((q) => asks(q, 'webfpv.org') === '000'));
check('a checkout on this machine does, for a check', asks('?unlock=1', 'localhost') === '011' && asks('?edition=steam', '127.0.0.1') === '111' && asks('', 'localhost') === '000');
check('and the desktop always', asks('', 'app', true) === '111');

/* ---- the teasers ---- */

if (process.argv.includes('--teasers')) {
  const locks = every.filter((x) => x.id !== FREE[x.g]);
  const none = locks.filter((t) => !existsSync(join(ROOT, 'assets/teasers', `${t.id}.mp4`)));
  console.log(`teasers: ${locks.length - none.length} of ${locks.length} filmed${none.length ? `. None yet for ${none.map((t) => `${t.name} (npm run teaser -- ${t.id})`).join(', ')}` : ''}`);
  for (const t of locks) {
    const at = join(ROOT, 'assets/teasers', `${t.id}.mp4`);
    if (!existsSync(at)) {
      check(`${t.name} has its teaser`, false, `assets/teasers/${t.id}.mp4`);
      continue;
    }
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', at], { encoding: 'utf8' }));
    const v = info.streams[0];
    const s = Number(info.format.duration);
    const fast = readFileSync(at).subarray(0, 4096).includes('moov');
    check(`${t.name}: one silent picture, 960 by 540, 6 to 10 seconds, small, and starts before it is all here`, info.streams.length === 1 && v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' && v.width === 960 && v.height === 540 && s >= 6 && s <= 10 && statSync(at).size <= TEASER_MAX && fast, `${info.streams.length} ${v.codec_name} ${v.pix_fmt} ${v.width}x${v.height} ${s} s ${statSync(at).size} b ${fast}`);
  }
}

/* ---- on the page ---- */

const board = 'http://127.0.0.1:9';
const ROOM = {
  code: 'ABCDEF', name: 'Night race', way: 'freestyle', map: 'gteifel', mapName: 'Eifelwald', n: 2, max: 8, lock: false, scale: 50, game: 'drift', host: 'Ace', faces: [], tags: [],
};
const SEED = `(() => { localStorage.setItem('webfpv.together.v1', JSON.stringify({ met: true, taught: true, watchTaught: true, watchRode: true })); const real = window.fetch.bind(window); window.__joined = 0; const say = (b) => Promise.resolve(new Response(JSON.stringify(b), { status: 200, headers: { 'content-type': 'application/json' } }));
  window.fetch = (u, o) => { const s = String(u && u.url || u); if (/\\/api\\/rooms\\/ABCDEF/.test(s)) return say(${JSON.stringify(ROOM)}); if (/\\/api\\/rooms\\/counts/.test(s)) return say({ freestyle: 1 }); if (/\\/api\\/rooms\\?/.test(s)) return say({ rooms: [${JSON.stringify(ROOM)}], counts: { freestyle: 1 } }); if (s.startsWith('${board}')) return Promise.reject(new TypeError('no board')); return real(u, o); };
  const WS = window.WebSocket; window.WebSocket = function (...a) { window.__joined += 1; return new WS(...a); }; Object.assign(window.WebSocket, WS);
  window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); return null; };
  window.__seen = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__seen.push(e.name); }).observe({ type: 'resource', buffered: true }); })();`;

async function visit(url, body, { width = 1280, height = 720 } = {}) {
  const page = await openPage({ root: ROOT, width, height, url, seed: [SEED] });
  const ev = async (b) => {
    const r = await page.cdp.send('Runtime.evaluate', { expression: `(async()=>{${b}})()`, awaitPromise: true, returnByValue: true }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 700));
    }
    return r.result.value;
  };
  const until = async (b, ms = 20000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) {
      if (await ev(b)) {
        return true;
      }
    }
    return false;
  };
  try {
    await body({ page, ev, until });
    check('no errors on the page', page.errors.filter((e) => !/net::ERR|Failed to load resource/.test(e)).length === 0, page.errors.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}
const FILES = "window.__seen.filter((n) => /gtring\\/real|gtring\\/(eifel|parco|ardennes|reiho|mount|ridge|nuit)|downhill\\/ridge|teasers\\//.test(n))";
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);

if (!only || only === 'web') {
  console.log('web: a link to a locked circuit, and the menus');
  await visit(`/index.html?map=gtparco&fly=1&board=${board}`, async ({ page, ev, until }) => {
    check('the link says it is on Steam', await until("return Boolean(document.querySelector('.sl'))", 150000));
    check('with the track\'s name, its picture and three ways on', await ev("const q = document.querySelector('.sl'); return q.querySelector('h2').textContent === 'Parco Veloce' && /thumbs\\/gtparco/.test(q.querySelector('.sl-pic').style.backgroundImage) && [...q.querySelectorAll('button')].map((b) => b.textContent).join('|') === 'Get it on Steam|Race Ryusei Ring|Back'"));
    check('its teaser is asked for, and nothing else of it', await until(`const f = ${FILES}; return f.length > 0 && f.every((n) => /teasers\\/gtparco\\.mp4$/.test(n));`, 4000), await ev(`return ${FILES}.join(' ')`));
    check('with no video to be had the picture stands and nothing breaks', await until("return Boolean(document.querySelector('.sl')) && (!document.querySelector('.sl video') || document.querySelector('.sl video.is-on') !== null)", 6000));
    await ev("document.querySelector('.sl .is-go').click(); return 1;");
    check('the yellow button is the store, tagged with where it stood', await ev("return window.__opened.length === 1 && /store\\.steampowered\\.com.*utm_campaign=track/.test(window.__opened[0]) && Boolean(document.querySelector('.sl'))"));
    await page.tap('ArrowDown');
    check('the arrows walk its buttons', await ev("return document.activeElement.textContent === 'Race Ryusei Ring'"));
    await page.tap('Escape');
    check('Escape is the menu, as if the link had named nothing', await until("const u = window.__ui; return !document.querySelector('.sl') && u.onGate() && u.screen === 'title' && u.settings.map !== 'gtparco'", 4000));
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 5000);
    await ev("window.__ui.trackDoor('bike', { at: 'dhridge' }); return 1;");
    check('a locked game opens the track page on it', await until("return document.querySelector('.tp-pic h3')?.textContent === 'Raijin Ridge'", 20000));
    await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
    check('whose yellow button is the offer', await until("return document.querySelector('.sl h2')?.textContent === 'Raijin Ridge'", 5000));
    await ev("const u = window.__ui; u.playMapGame = (map) => { window.__went = map; delete u.playMapGame; }; [...document.querySelectorAll('.sl button')][1].click(); return 1;");
    check('and the free one is a press away', await until("return !document.querySelector('.sl') && !document.querySelector('.tp-page') && window.__went === 'dhsteps'", 8000), await ev("return String(window.__went);"));
    await page.tap('Escape');
    await ev("const u = window.__ui; u.closeNameDialog?.(null); u.mapGamePick = false; u.mode = 'freestyle'; u.show('freestyle'); return 1;");
    await until("return window.__ui.screen === 'freestyle'", 8000);
    check('Freestyle lists none of them', await ev("const n = window.__ui.items().map((i) => i.action || ''); return n.includes('map:city') && !n.some((a) => /gteifel|gtparco|gtardennes|gtreiho|gtmount|gtridge|gtnuit|dhridge/.test(a))"), await ev("return window.__ui.screen + ' ' + window.__ui.items().map((i) => i.action || i.label).join(' ').slice(0, 300)"));
    check('and not one file of a locked track was fetched all the while', await ev(`return ${FILES}.every((n) => /teasers\\/(gtparco|dhridge)\\.mp4$/.test(n))`), await ev(`return ${FILES}.join(' ')`));
  });
}
/* The owner, 2026-12-23: "ensure all the car tracks, and waves like the bike
 * tracks, on the web they get one with the rest showing a teaser vid and
 * prompting the steam game". So each is pressed, whatever game it is of. */
if (!only || only === 'every') {
  console.log('every: each track of each game, picked on the web');
  await visit(`/index.html?board=${board}`, async ({ page, ev, until }) => {
    await until("return Boolean(window.__shellReady && window.__ui && window.__ui.onGate())", 150000);
    const plays = await ev("return document.createElement('video').canPlayType('video/mp4; codecs=\"avc1.640020\"') !== '';");
    console.log(`      this browser ${plays ? 'plays' : 'has no decoder for'} the films, so each is asked to ${plays ? 'play' : 'arrive'}`);
    for (const g of games) {
      await ev("const u = window.__ui; u.act('gate-games'); return 1;");
      const wrong = [];
      for (const t of TRACKS[g]) {
        await ev(`window.__ui.trackDoor('${g}', { at: '${t.id}' }); return 1;`);
        await until("return Boolean(document.querySelector('.tp-page .qp-fly'))", 20000);
        const free = t.id === FREE[g];
        const word = await ev("return document.querySelector('.tp-page .qp-fly').textContent;");
        if ((word === 'Get it on Steam') === free) {
          wrong.push(`${t.name}: its button says ${word}`);
        }
        if (!free) {
          await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
          const up = await until(`return document.querySelector('.sl h2')?.textContent === ${JSON.stringify(t.name)} && document.querySelector('.sl .is-go')?.textContent === 'Get it on Steam'`, 5000);
          const film = await until(plays
            ? `const v = document.querySelector('.sl video.is-on'); return Boolean(v) && v.currentSrc.endsWith('/teasers/${t.id}.mp4') && v.currentTime > 0.1 && v.muted;`
            : `return performance.getEntriesByType('resource').some((e) => e.name.endsWith('/teasers/${t.id}.mp4') && e.responseStatus < 400);`, 8000);
          if (!up || !film) {
            wrong.push(`${t.name}: ${up ? '' : 'no offer '}${film ? '' : 'no film'}`);
          }
          await page.tap('Escape');
          await until("return !document.querySelector('.sl')", 4000);
        }
        await sleep(300);
        await page.tap('Escape');
        await until("return !document.querySelector('.tp-page')", 4000);
      }
      check(`${g}: ${TRACKS[g].length} tracks, ${FREE[g]} free and each of the others its film and then Steam`, wrong.length === 0, wrong.join('; '));
    }
  });
}

/* A map anybody may fly, with drift cars on it that only the Steam edition may
 * drive: B on the ground there was a way round the page above. */
if (!only || only === 'ground') {
  console.log('ground: B on the ground, on a place anybody may fly');
  await visit(`/index.html?map=drift&fly=1&craft=5inch&board=${board}`, async ({ page, ev, until }) => {
    await until("return Boolean(window.__shellReady && window.__map && window.__map() && window.__map().ready)", 150000);
    await answerQuadPicker(page, 30000).catch(() => {});
    check('it is flown as it always was', await until("return window.__ui.screen === 'flight' && window.__map().id === 'drift'", 20000));
    await page.tap('KeyB');
    check('B is the garage', await until("const r = window.__ride(); return Boolean(r && document.querySelector('.gs.is-setup .gs-go'));", 60000));
    const row = await ev("return [...document.querySelectorAll('.gs.is-setup .gs-row')].find((e) => e.firstElementChild.textContent === 'Track')?.textContent || ''");
    check('which names the place it is on', /Drift Matsuri/.test(row) && !/Hoshizaka/.test(row), row);
    check('its yellow button is Steam', await ev("return document.querySelector('.gs.is-setup .gs-go').textContent === 'Get it on Steam'"), await ev("return document.querySelector('.gs.is-setup .gs-go').textContent"));
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    check('and is the offer', await until("return document.querySelector('.sl h2')?.textContent === 'Drift Matsuri'", 5000));
    await page.tap('Escape');
    check('Back is the garage, and nobody has driven', await until("const r = window.__ride(); return !document.querySelector('.sl') && Boolean(r) && r.state === 'garage';", 4000));
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    await until("return Boolean(document.querySelector('.sl'))", 5000);
    await ev("[...document.querySelectorAll('.sl button')][1].click(); return 1;");
    check('the free one is a press away, in the car', await until("const r = window.__ride(); return window.__map().id === 'drhoshi' && Boolean(r && r.state === 'garage' && document.querySelector('.gs.is-setup .gs-go')?.textContent === 'Drive');", 90000), await ev("return window.__map().id"));
  });
}

if (!only || only === 'room') {
  console.log('room: a room on a locked circuit');
  await visit(`/index.html?mp=1&room=ABCDEF&map=gteifel&craft=5inch&board=${board}`, async ({ page, ev, until }) => {
    check('its link says where that track is', await until("return Boolean(document.body) && /ON STEAM/i.test(document.body.textContent) && [...document.querySelectorAll('button')].some((b) => b.textContent === 'Have a look')", 150000));
    check('without the offer on top of it', await ev("return !document.querySelector('.sl')"));
    await ev("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Have a look').click(); return 1;");
    check('a look is the teaser, with no way to a free one in the middle of a room', await until("const q = document.querySelector('.sl'); return Boolean(q) && q.querySelector('h2').textContent === 'Eifelwald' && q.querySelectorAll('button').length === 2", 4000));
    await page.tap('Escape');
    check('Escape closes the look and not the card under it', await until("return !document.querySelector('.sl') && [...document.querySelectorAll('button')].some((b) => b.textContent === 'Have a look')", 4000));
    await ev("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Back to rooms').click(); return 1;");
    check('on the shelf it is marked, with its picture', await until("const r = document.querySelector('button.room'); return Boolean(r) && /On Steam/.test(r.textContent) && /thumbs\\/gteifel\\.jpg/.test(r.querySelector('.pic').style.backgroundImage)", 15000), await ev("return document.querySelector('button.room')?.outerHTML.slice(0, 300) || document.body.innerText.slice(0, 300)"));
    await ev("document.querySelector('button.room').click(); return 1;");
    check('and a press on it is the offer', await until("return document.querySelector('.sl h2')?.textContent === 'Eifelwald'", 4000));
    check('nothing was joined, and nothing of the circuit fetched', await ev(`return window.__joined === 0 && ${FILES}.every((n) => /teasers/.test(n))`));
  });
}
if (!only || only === 'cars') {
  console.log('cars: the drift cars on the circuit that is free to race');
  const ASK = "[...document.querySelectorAll('.gs.is-setup .gs-acts button')].find((b) => /^Drift cars/.test(b.textContent))";
  const garage = "const q = [...document.querySelectorAll('.gs.is-setup .gs-acts button')].map((b) => b.textContent); return !document.querySelector('.sl') && q.length > 0";
  await visit(`/index.html?map=gtring&craft=5inch&fly=1&board=${board}`, async ({ page, ev, until }) => {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'gtring')", 170000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await ev('window.__ui.rideAsk = true; return 1;');
    check('the garage has them, marked as Steam\'s', await until(`const b = ${ASK}; return Boolean(b) && Boolean(b.querySelector('.sl-slip'))`, 60000));
    await ev(`${ASK}.click(); return 1;`);
    check('and a press is the offer, with a drift car on it', await until("return document.querySelector('.sl h2')?.textContent === 'Drift the circuits' && /road-ring/.test(document.querySelector('.sl-pic').style.backgroundImage) && !document.querySelector('.sl video')", 5000));
    await page.tap('Escape');
    check('Back is the same garage, with the race car in it', await until(garage, 5000) && await ev("const r = window.__ride(); return window.__map().id === 'gtring' && Boolean(r) && !r.parts"));
    await ev(`${ASK}.click(); return 1;`);
    await until("return Boolean(document.querySelector('.sl'))", 5000);
    await ev("[...document.querySelectorAll('.sl button')][1].click(); return 1;");
    check('and the free one is the drift place, in its garage', await until("return window.__map().ready && window.__map().id === 'drhoshi' && Boolean(window.__ride()) && Boolean(document.querySelector('.gs.is-setup'))", 90000));
  });
}
if (!only || only === 'steam') {
  console.log('steam: the edition that has them');
  await visit('/index.html?edition=steam&map=dhridge', async ({ ev, until }) => {
    check('Raijin Ridge comes up from its link', await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'dhridge')", 170000));
    check('and nobody is offered anything', await ev("return !document.querySelector('.sl') && !/On Steam/.test(document.body.innerText)"));
  });
}

console.log(failed ? `\n${failed} FAILED` : '\nall pass');
process.exitCode = failed ? 1 : 0;
