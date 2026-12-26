/*
 * lists-check.js: the Leaderboard page and the list on the results, on the
 * page and against the real board, by a mouse, the keys and a pad.
 *
 * The page (src/ui/listpage.js) is opened as a game opens it, on each of the
 * four games: every track is there, the locked ones say so, the rows are the
 * board's, and it reads, is empty and is away in words. The results' panel
 * (src/share/rides.js) is put in a sheet like a game's own, because what it
 * says and where it puts it is the same in all four: nothing moves when the
 * board answers, a refused name asks again, a namesake is not the player, a
 * post waits for a board that is down, and a flag can be changed.
 *
 *   npm run check:lists              every scene
 *   npm run check:lists -- --shots=DIR   and pictures of it, at three sizes
 *
 * It needs a checkout of the leaderboard beside this one, or NET_BOARD naming
 * it, and says it did not run without one.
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

import { spawn } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openPage } from '../tests/lib/page.js';
import { ALL_LISTS, TRACKS, listsOf } from '../src/maps/tracks.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const boardDir = [process.env.NET_BOARD, join(ROOT, '..', 'webfpvsimulator-leaderboard'), join(ROOT, '..', 'WebFPVSimulator-LeaderBoard')]
  .find((d) => d && existsSync(join(d, 'src', 'server.js')));
if (!boardDir) {
  console.log('lists: NOT RUN, no checkout of the leaderboard beside this one (NET_BOARD names one)');
  process.exit(0);
}
let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dir = mkdtempSync(join(tmpdir(), 'lists-'));
const PORT = 21000 + (process.pid % 20000);
const AT = `http://127.0.0.1:${PORT}`;
const ADMIN = 'lists-check-lists-check-lists-check';
let board = null;
async function boardUp() {
  const env = {
    ...process.env, PORT: String(PORT), BOARD_FILE: join(dir, 'board.json'), BOARD_ADMIN_TOKEN: ADMIN,
  };
  delete env.DATABASE_URL;
  board = spawn(process.execPath, [join(boardDir, 'src', 'server.js')], { env, stdio: 'ignore' });
  for (let i = 0; i < 200; i += 1) {
    if (await fetch(`${AT}/api/rides?hill=dhsteps`).then((r) => r.ok, () => false)) {
      return;
    }
    await sleep(100);
  }
  throw new Error('the board did not come up');
}
async function boardDown() {
  const gone = new Promise((r) => board.once('exit', r));
  board.kill();
  await gone;
}
const post = (body) => fetch(`${AT}/api/rides`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'assist', flag: '', crashes: 0, ...body }) }).then((r) => r.json());

const NAMES = [['Moss Okafor', 'GB'], ['Kiri T', 'NZ'], ['Cy Wren', 'AU'], ['Rider', 'JP'], ['Ada Rook', 'AU'], ['Bo Finch', ''], ['Lena.V', 'DE'], ['a-very-long-pilot-name-24', 'BR'], ['Di Lark', 'AU'], ['Nils', 'SE'], ['Yuki 88', 'JP'], ['Fern', 'AU']];
await boardUp();
/* twelve down the steps, and a few on tracks the web has locked */
for (let i = 0; i < NAMES.length; i += 1) {
  await post({ hill: 'dhsteps', name: NAMES[i][0].slice(0, 24), flag: NAMES[i][1], ms: 108000 + i * 1370 });
}
for (let i = 0; i < 5; i += 1) {
  await post({ hill: 'gteifel', name: NAMES[i][0], flag: NAMES[i][1], ms: 398000 + i * 5210 });
  await post({ hill: 'surf-heavy', name: NAMES[i][0], flag: NAMES[i][1], points: 171 - i * 9 });
}

const page = await openPage({
  root: ROOT,
  width: 1280,
  height: 720,
  url: `/index.html?board=${encodeURIComponent(AT)}#game=mg-dhsteps`,
  seed: ["if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframeAsked: true })); }"],
});
const ev = async (body) => {
  const r = await page.cdp.send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true }, page.sessionId);
  if (r.exceptionDetails) {
    throw new Error(JSON.stringify(r.exceptionDetails.exception || r.exceptionDetails).slice(0, 600));
  }
  return r.result.value;
};
const until = async (body, ms = 8000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await ev(body).catch(() => false)) {
      return true;
    }
    await sleep(100);
  }
  return false;
};
const text = (q) => ev(`const e = document.querySelector('${q}'); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : '';`);
const size = (width, height, mobile = false) => page.cdp.send('Emulation.setDeviceMetricsOverride', {
  width, height, deviceScaleFactor: 1, mobile,
}, page.sessionId);
const SIZES = [[1280, 720], [390, 844, true], [844, 390, true]];
async function shots(name) {
  for (const [w, h, m] of SIZES) {
    await size(w, h, m);
    await sleep(250);
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      const r = await page.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }, page.sessionId);
      writeFileSync(join(SHOTS, `${name}-${w}x${h}.jpg`), Buffer.from(r.data, 'base64'));
    }
  }
  await size(1280, 720);
}
/* Every button of the page inside the window, and none over another. */
const FITS = `const out = []; const bs = [...document.querySelectorAll('.gl button')].filter((b) => b.offsetParent && !b.closest('.gl-flags'));
  for (const b of bs) { const r = b.getBoundingClientRect(); if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(b.textContent + ' off the window'); if (r.height < 30) out.push(b.textContent + ' is ' + Math.round(r.height) + ' tall'); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (at !== b && !b.contains(at)) out.push(b.textContent + ' is covered'); }
  const list = document.querySelector('.gl-rows').getBoundingClientRect(); if (list.height < 110) out.push('the list is ' + Math.round(list.height) + ' tall'); return out.join(', ');`;
const PAD = `window.__pad = { id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 1 }; navigator.getGamepads = () => [window.__pad]; window.__poll = (await import('/src/ui/padkeys.js')).pollPadRow; window.__poll(performance.now()); return 1;`;
const pad = (n) => ev(`window.__poll(performance.now()); window.__pad.buttons[${n}] = { pressed: true, value: 1 }; window.__poll(performance.now()); window.__pad.buttons[${n}] = { pressed: false, value: 0 }; window.__poll(performance.now()); return 1;`);
const lists = (list, way) => ev(`const m = await import('/src/ui/listpage.js'); m.openLists({ list: '${list}', way: '${way}' }); return 1;`);
const loaded = () => until("return document.querySelector('.gl') && !/Reading the list/.test(document.querySelector('.gl-rows').textContent)");

try {
  await until("return Boolean(window.__ui && window.__ui.screen === 'title')", 120000);

  console.log('lists: a game\'s own address, from the board');
  const DOOR = "[...document.querySelectorAll('[role=dialog]')].find((d) => d.offsetWidth)";
  const door = () => ev(`const d = ${DOOR}; return d ? d.innerText.replace(/\\s+/g, ' ').slice(0, 160) : '';`);
  check('it opens the Mini games page with that game chosen', await until(`return window.__ui.gatePageNow() === 'games' && Boolean(${DOOR});`, 20000) && /Sakamichi Steps|Downhill/i.test(await door()), await door());
  check('and is dropped, so a reload is a plain one', await ev("return location.hash === '' && /board=/.test(location.search);"));
  await page.tap('Escape');
  check('Back is the Mini games page', await until(`return !${DOOR} && window.__ui.gatePageNow() === 'games';`));

  console.log('lists: the Leaderboard page');
  await ev("localStorage.setItem('webfpv.downhill.best2.dhsteps.assist', JSON.stringify({ ms: 117111, splits: [1], crashes: 0 })); return 1;");
  await lists('dhsteps', 'assist');
  check('it opens on the track and the way it was asked for', await loaded() && /Downhill/.test(await text('.gl .gs-tag')) && /Sakamichi Steps/.test(await text('.gl .gs-row')) && /Assisted/.test(await text('.gl .gs-rows')), await text('.gl .gs-rows'));
  const rows = await ev("return [...document.querySelectorAll('.gl-rows > div')].map((d) => d.innerText.replace(/\\s+/g, ' '));");
  check('ten rows, best first, each with its flag and its time to the thousandth', rows.length === 10 && rows[0] === '1 Moss Okafor GB 1:48.000' && rows[2] === '3 Cy Wren AU 1:50.740', rows.slice(0, 3).join(' | '));
  check('the player is nobody on it, whatever they have at home, and is told their best', await ev("return !document.querySelector('.gl-rows .is-me');") && /Your best here is 1:57\.111\./.test(await text('.gl-foot')), await text('.gl-foot'));
  for (const [w, h, m] of SIZES) {
    await size(w, h, m);
    await sleep(200);
    const bad = await ev(FITS);
    check(`every button is on the page at ${w} by ${h}`, !bad, bad);
  }
  await shots('list-steps');
  await page.tap('ArrowRight');
  await loaded();
  check('right is the next track, and a locked one says so', /Raijin Ridge/.test(await text('.gl .gs-row')) && /On Steam/i.test(await text('.gl .gs-row')) && /Steam/.test(await text('.gl .gs-go')), await text('.gl .gs-go'));
  check('a list nobody is on says that', /Nobody has posted here yet/.test(await text('.gl-rows')), await text('.gl-rows'));
  await shots('list-locked');
  await page.tap('Enter');
  check('the yellow button on it is the Steam offer', await until("return Boolean(document.querySelector('.sl-box'));"));
  await page.tap('Escape');
  check('and Escape there comes back to the list', await until("return !document.querySelector('.sl-box') && Boolean(document.querySelector('.gl'));"));
  await page.tap('ArrowLeft');
  await page.tap('ArrowDown');
  await page.tap('ArrowRight');
  await loaded();
  check('down and right is the other way, a list of its own', /Manual/.test(await text('.gl .gs-rows')) && /Nobody has posted/.test(await text('.gl-rows')), await text('.gl .gs-rows'));
  await page.tap('Escape');
  check('Escape closes it, and nothing of it is left', await until("return !document.querySelector('.gl') && !document.body.classList.contains('is-lists') && !document.body.classList.contains('is-setup');"));
  for (const [game, list] of [['car', 'gtring'], ['drift', 'drift'], ['bike', 'dhsteps'], ['surf', 'surf-heavy']]) {
    await lists(list, 'manual');
    await loaded();
    const seen = await ev(`const out = []; for (let i = 0; i < ${listsOf(game).length}; i += 1) { out.push(document.querySelector('.gl .gs-row > b').innerText.replace(/\\s+/g, ' ')); document.querySelectorAll('.gl .gs-row button')[1].click(); } return out;`);
    const want = listsOf(game);
    check(`${game}: all ${want.length} lists of its ${TRACKS[game].length} tracks are there`, new Set(seen).size === want.length && want.every((l) => seen.some((s) => s.startsWith(l.name))), seen.join(' | '));
    await page.tap('Escape');
    await until("return !document.querySelector('.gl');");
  }
  await lists('surf-heavy', 'assist');
  await loaded();
  check('a heat is read out of twenty', /1 Moss Okafor GB 17\.1/.test(await text('.gl-rows')), (await text('.gl-rows')).slice(0, 60));
  await page.tap('Escape');
  await until("return !document.querySelector('.gl');");
  await lists('gteifel', 'assist');
  await loaded();
  check('a locked track\'s list may be read', /1 Moss Okafor GB 6:38\.000/.test(await text('.gl-rows')), (await text('.gl-rows')).slice(0, 60));
  await shots('list-gt');
  await ev(PAD);
  await pad(15);
  check('a pad\'s cross turns the track', !/Eifelwald\b(?! Short)/.test(await text('.gl .gs-row')), await text('.gl .gs-row'));
  await pad(1);
  check('and its B closes the page', await until("return !document.querySelector('.gl');"));

  console.log('lists: the flag, by a pad');
  await ev("window.__flag = undefined; (await import('/src/ui/listpage.js')).pickFlag('').then((f) => { window.__flag = f; }); return 1;");
  await until("return document.querySelectorAll('.gl-flags button').length > 200;");
  await shots('flags');
  await page.tap('KeyJ');
  check('a letter goes to its first country', /^J/.test(await text('.gl-flags .is-at')), await text('.gl-flags .is-at'));
  await pad(0);
  check('and A picks it', await until("return typeof window.__flag === 'string' && window.__flag.length === 2;"), await ev('return String(window.__flag);'));

  console.log('lists: the results');
  /* a sheet as a game draws one: the tag, the number, its own list, the
   * panel's slot, the buttons */
  /* (by where the page is laid, not by where it is on the way there: a sheet
   * pops in, and for that long everything on it is a little off its place) */
  const LAID = "((e) => { let y = 0; for (let p = e; p; p = p.offsetParent) { y += p.offsetTop; } return y; })(document.querySelector('#res-go'))";
  const mount = (o = {}) => ev(`const [{ mountRideBoard }, { sheetLook }] = await Promise.all([import('/src/share/rides.js'), import('/src/ui/gamesheet.js')]); sheetLook();
    const was = document.querySelector('#res'); if (was) was.remove();
    const P = document.createElement('div'); P.id = 'res'; P.className = 'gs ride-done'; P.style.cssText = 'position:fixed;z-index:99999;--ri:#1d1a2b';
    P.innerHTML = '<span class="gs-tag">Sakamichi Steps, Assisted</span><h2 class="gs-title is-big">1:51.25</h2><div class="ride-done-list"><div class="ride-p-splits"><div><span>The stairs</span><b>0:21.10</b></div><div><span>The roofs</span><b>0:44.80</b></div><div><span>The canal</span><b>1:12.35</b></div></div><div class="ride-p-board"></div></div><div class="gs-acts"><button type="button" class="gs-go" id="res-go">Ride again</button></div>';
    document.body.append(P);
    window.__asks = [];
    mountRideBoard({ host: P.querySelector('.ride-p-board'), splits: P.querySelector('.ride-p-splits'), course: 'dhsteps', mode: 'assist', best: { ms: ${o.best || 111250}, crashes: 0 }, run: ${o.run || o.best || 111250}, fmt: (ms) => (ms / 1000).toFixed(2), auto: ${Boolean(o.auto)}, ask: (why) => { window.__asks.push(why || ''); return Promise.resolve(window.__names.shift() || null); } });
    return ${LAID};`);
  const goAt = () => ev(`return ${LAID};`);
  const ready = () => until("return !/Reading the list/.test(document.querySelector('.ride-b-foot').textContent);");
  await ev("window.__names = []; localStorage.removeItem('webfpv.pilot.name'); localStorage.removeItem('webfpv.ride.flag.v1'); return 1;");
  const before = await mount();
  await ready();
  check('the board answering moves no button', Math.abs(await goAt() - before) < 1, `${before} then ${await goAt()}`);
  check('and leaves the player on their own result', await ev("return document.querySelector('.ride-b-tabs .is-on').textContent === 'Splits' && getComputedStyle(document.querySelector('.ride-b-rows')).visibility === 'hidden';"));
  check('the post says the number that goes up', await text('.ride-b-post') === 'Post 111.25', await text('.ride-b-post'));
  check('and the Leaderboard is a press away', await text('.ride-b-all') === 'Leaderboard');
  /* pressed on the way out, and its page still to come (2026-12-25) */
  await ev("document.querySelector('.ride-b-all').click(); document.querySelector('#res').remove(); return 1;");
  await new Promise((r) => { setTimeout(r, 1200); });
  check('and does not open once the results have gone', await ev("return !document.querySelector('.gl');"));
  await ev("const g = document.querySelector('.gl'); if (g) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); } return 1;");
  await mount();
  await ready();
  /* nor over another go, which puts the results out of sight and keeps them
   * (2026-12-26); and it does open when it is asked for and waited for */
  await ev("document.querySelector('.ride-b-all').click(); document.querySelector('#res').style.display = 'none'; return 1;");
  await new Promise((r) => { setTimeout(r, 1200); });
  check('nor once another go has put them out of sight', await ev("return !document.querySelector('.gl');"));
  await ev("document.querySelector('#res').style.display = ''; document.querySelector('.ride-b-all').click(); return 1;");
  check('and opens for whoever waits for it', await until("return Boolean(document.querySelector('.gl'));", 5000).then(() => true, () => false));
  await ev("window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); return 1;");
  await until("return !document.querySelector('.gl');", 5000);
  await shots('results');
  /* a word, then a phone number, then a name */
  await ev("window.__names = ['sh1t pilot', 'Call 0412345678', 'Wren Hart']; const { writePilotName } = await import('/src/share/pilot.js'); const next = window.__names; window.__names = { shift: () => { const n = next.shift(); return n ? writePilotName(n) : null; } }; document.querySelector('.ride-b-post').click(); return 1;");
  await until("return document.querySelector('.ride-b-rows .is-me') !== null;");
  const asks = await ev('return window.__asks;');
  check('a name the board will not have is said why, and asked for again', asks.length === 3 && asks[0] === '' && /a word in it/.test(asks[1]) && /phone number/.test(asks[2]), JSON.stringify(asks));
  check('and the result in hand goes up under the next one', /4 Wren Hart 111\.25/.test(await text('.ride-b-rows .is-me')) && /You are 4 of 13 in the world/.test(await text('.ride-b-foot')), await text('.ride-b-foot'));
  await until("return document.getAnimations().length === 0", 500);
  check('nor does a post move a button', Math.abs(await goAt() - before) < 1, `${before} then ${await goAt()}`);
  await shots('results-posted');
  /* the flag on a row that is up */
  await ev("document.querySelector('.ride-b-flag').click(); return 1;");
  await until("return document.querySelectorAll('.gl-flags button').length > 200;");
  await page.tap('KeyJ');
  await ev("[...document.querySelectorAll('.gl-flags button')].find((b) => b.textContent === 'Japan').click(); return 1;");
  await until("return /for Japan/.test(document.querySelector('.ride-b-foot').textContent);");
  const flagged = await fetch(`${AT}/api/rides?hill=dhsteps&flag=JP&name=Wren%20Hart`).then((r) => r.json());
  check('a flag picked after the post is on the row, and the row is the same one', flagged.me.flag === 'JP' && flagged.total === 13 && /You are 4 of 13 in the world and 1 of \d for Japan\./.test(await text('.ride-b-foot')), await text('.ride-b-foot'));
  for (const [w, h, m] of [...SIZES, [1024, 600]]) {
    await size(w, h, m);
    await sleep(150);
    const wide = await ev("const t = document.querySelector('.ride-b-tabs'); const r = document.querySelector('#res').getBoundingClientRect(); const l = t.lastChild.getBoundingClientRect(); return [t.childElementCount, t.scrollWidth - t.clientWidth, Math.round(r.right - l.right)];");
    check(`the lists and the Leaderboard are in one row at ${w} by ${h}, with a flag's own too`, wide[0] === 4 && wide[1] <= 1 && wide[2] >= 0, wide.join());
  }
  /* A list longer than the page, as a full grid's is on a phone: the post, and what it says
   * after, stay over the buttons. They lay under the fold of a page that
   * nothing said could be scrolled. */
  await ev("localStorage.removeItem('webfpv.ride.mine.v1'); localStorage.setItem('webfpv.pilot.name', 'Long List'); return 1;");
  await mount({ best: 117500 });
  await ev(`const P = document.querySelector('#res'); P.querySelector('.gs-acts').remove(); const { resultActs } = await import('/src/ui/gamesheet.js');
    const acts = resultActs(P, { go: ['Race again', () => {}], setUp: () => {}, film: () => {}, extra: ['Change track', () => {}] }); P.append(acts.foot);
    const s = P.querySelector('.ride-p-splits'); for (let i = 0; i < 9; i += 1) s.append(s.children[i % 3].cloneNode(true));
    const board = P.querySelector('.ride-p-board'); board.replaceChildren(); P.querySelector('.ride-b-tabs').remove(); const stage = P.querySelector('.ride-b-stage'); stage.replaceWith(s);
    const { mountRideBoard } = await import('/src/share/rides.js'); mountRideBoard({ host: board, splits: s, course: 'dhsteps', mode: 'assist', best: { ms: 117500, crashes: 0 }, run: 117500, fmt: (ms) => (ms / 1000).toFixed(2), ask: () => Promise.resolve(null) }); return 1;`);
  await ready();
  const INSIGHT = (sel) => `const b = document.querySelector('${sel}'); const P = document.querySelector('#res'); if (!b) return 'not there'; P.scrollTop = 0; const r = b.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.contains(at) ? '' : 'under ' + (at ? at.className || at.tagName : 'the window');`;
  for (const [w, h, m] of [[390, 664, true], [844, 390, true], [1280, 720]]) {
    await size(w, h, m);
    await sleep(200);
    /* longer than this window, whatever its size: twelve short lines fit a
     * phone, and a page that fits says nothing about one that does not */
    const over = await ev(`const P = document.querySelector('#res'); const s = P.querySelector('.ride-p-splits'); for (let i = 0; i < 80 && P.scrollHeight - P.clientHeight < 120; i += 1) s.append(s.children[i % 3].cloneNode(true)); return P.scrollHeight - P.clientHeight;`);
    await sleep(100);
    const under = await ev(INSIGHT('.ride-b-post'));
    check(`the post is in sight on a page longer than ${w} by ${h}`, over >= 120 && !under, `${over} px over, ${under}`);
  }
  await ev("document.querySelector('.ride-b-post').click(); return 1;");
  await until("return /You are/.test(document.querySelector('.ride-b-foot').textContent);");
  await size(390, 664, true);
  await sleep(200);
  const where = await ev(INSIGHT('.ride-b-foot p'));
  check('and so is where it put them', !where, where);
  await shots('results-long');
  await size(1280, 720);
  const longId = (await fetch(`${AT}/api/rides?hill=dhsteps&name=Long%20List`).then((r) => r.json())).me.id;
  await fetch(`${AT}/api/rides/${longId}/remove`, { method: 'POST', headers: { authorization: `Bearer ${ADMIN}` } });
  /* a slower run than the best that is not up there */
  await ev("localStorage.removeItem('webfpv.ride.mine.v1'); localStorage.setItem('webfpv.pilot.name', 'Slow Coach'); return 1;");
  await mount({ best: 110500, run: 119000 });
  await ready();
  check('a post of another number than the one on the page says which', await text('.ride-b-post') === 'Post your best, 110.50', await text('.ride-b-post'));
  /* somebody with the player's name */
  await ev("localStorage.setItem('webfpv.pilot.name', 'Cy Wren'); return 1;");
  await mount({ best: 115000 });
  await ready();
  check('a rider with the player\'s name is not shown as them', await ev("return !document.querySelector('.ride-b-rows .is-me');") && /Another rider with your name has 110\.74 here/.test(await text('.ride-b-foot')) && await text('.ride-b-post') === 'Change name', await text('.ride-b-foot'));
  await shots('results-namesake');
  await mount({ best: 109900, auto: true });
  await ready();
  await sleep(400);
  const cy = await fetch(`${AT}/api/rides?hill=dhsteps&name=Cy%20Wren`).then((r) => r.json());
  check('nor written over by an automatic post', cy.me.ms === 110740 && /Is that you\?/.test(await text('.ride-b-foot')), await text('.ride-b-foot'));

  console.log('lists: posting by itself');
  await ev("localStorage.setItem('webfpv.pilot.name', 'Otto'); localStorage.removeItem('webfpv.ride.flag.v1'); return 1;");
  await mount({ best: 113000, auto: true });
  await until("return /Posted by itself/.test(document.querySelector('.ride-b-foot').textContent);");
  check('it says it was posted, and where it is', /Posted by itself\. You are \d+ of 14 in the world\.$/.test(await text('.ride-b-foot')), await text('.ride-b-foot'));
  const row = (await fetch(`${AT}/api/rides?hill=dhsteps&name=Otto`).then((r) => r.json())).me;
  await fetch(`${AT}/api/rides/${row.id}/remove`, { method: 'POST', headers: { authorization: `Bearer ${ADMIN}` } });
  await mount({ best: 113000, run: 116400, auto: true });
  await until("return /taken off|Post/.test(document.querySelector('.ride-b-foot').textContent) && !/Posting/.test(document.querySelector('.ride-b-foot').textContent);");
  await sleep(500);
  const back = (await fetch(`${AT}/api/rides?hill=dhsteps&name=Otto`).then((r) => r.json())).me;
  check('a result an admin took off does not come back, and the player is told', back === null && /taken off this list/.test(await text('.ride-b-foot')), await text('.ride-b-foot'));

  console.log('lists: the board down');
  await boardDown();
  await ev("localStorage.setItem('webfpv.pilot.name', 'Nova'); return 1;");
  const down0 = await mount({ best: 112000 });
  await ready();
  check('the player is told their best is saved', /not answering\. Your best is saved here/.test(await text('.ride-b-foot')) && await text('.ride-b-post') === 'Post when it answers', await text('.ride-b-foot'));
  await shots('results-away');
  await ev("document.querySelector('.ride-b-post').click(); return 1;");
  check('and that it goes up by itself later', await until("return /goes up by itself when it does/.test(document.querySelector('.ride-b-foot').textContent);", 15000), await text('.ride-b-foot'));
  check('with the button where it was', Math.abs(await goAt() - down0) < 30, `${down0} then ${await goAt()}`);
  /* a better run while the first one waits: it was the first that went up */
  await mount({ best: 111800 });
  await ready();
  const waits = await ev("return JSON.parse(localStorage.getItem('webfpv.ride.owed.v1'))['dhsteps.assist'];");
  check('and a better run in the meantime is the one that waits', waits && waits.ms === 111800 && waits.name === 'Nova', JSON.stringify(waits));
  await lists('dhsteps', 'assist');
  await loaded();
  /* the sheet's own big button, where the arrows and a pad reach it */
  const AGAIN = "[...document.querySelectorAll('.gs-go, .gs-more button')].find((b) => b.textContent.trim() === 'Try again')";
  check('the Leaderboard page says so too, and can be asked again', /not answering/.test(await text('.gl-rows')) && await ev(`return Boolean(${AGAIN});`), await text('.gl-rows'));
  check('with its button whole', await ev(`const b = ${AGAIN}; return b.offsetWidth > 100 && b.scrollWidth <= b.clientWidth;`));
  await shots('list-away');
  await boardUp();
  await ev(`${AGAIN}.click(); return 1;`);
  check('and is there when it is back', await until("return document.querySelectorAll('.gl-rows > div').length === 10;", 15000));
  check('and the post that waited has gone up, once', await until("return /Posted by itself/.test(document.querySelector('.ride-b-foot').textContent) && !localStorage.getItem('webfpv.ride.owed.v1');", 8000), await text('.ride-b-foot'));
  const nova = await fetch(`${AT}/api/rides?hill=dhsteps&name=Nova`).then((r) => r.json());
  check('under the player\'s name', nova.me && nova.me.ms === 111800, JSON.stringify(nova.me));
  await page.tap('Escape');
  /* the quads' standings are drawn by src/ui/ui.js */
  const kept = await ev(`const u = window.__ui; const t = document.createElement('div'); const was = [u.standingsTable, u.standingsFor, u.standingsTimes, u.standingsError, u.standingsScope];
    u.standingsTable = t; u.standingsFor = { id: 'x', name: 'X' }; u.standingsTimes = [{ name: 'Will Rush', lapMs: 30000, hasGhost: true }, { name: '', lapMs: 31000 }]; u.standingsError = null; u.standingsScope = '';
    try { u.paintStandings(); } finally { [u.standingsTable, u.standingsFor, u.standingsTimes, u.standingsError, u.standingsScope] = was; }
    return [[...t.querySelectorAll('[data-i18n=off]')].map((e) => e.textContent).join(), t.textContent];`);
  check('a pilot\'s name on the standings is kept from the translator, and nothing else is', kept[0] === 'Will Rush' && /Will Rush.*ghost.*Unnamed pilot/.test(kept[1]), kept.join(' | '));
  const errs = page.errors.filter((e) => !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(String(e)));
  check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  check('every list has a name', ALL_LISTS.every((l) => l.name));
} catch (e) {
  check('the check ran to its end', false, e.stack || e.message);
} finally {
  await page.close();
  board.kill();
  rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
