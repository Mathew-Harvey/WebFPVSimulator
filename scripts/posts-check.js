/*
 * posts-check.js: a lap and a score put on the leaderboard from the game, the
 * way a pilot does it, onto a real board.
 *
 * 1,900 lines of the shell are how something flown gets onto the board, and no
 * check ran any of them (scripts/coverage.js, 2026-12-24). What was wrong in
 * there was a map whose Post row was offered and whose runs the board turned
 * down, on both of the maps added since the list of exceptions was last read.
 *
 *   maps     which maps the board keeps runs for is the board's to say, and the
 *            Post row, its reason and the Scoring note agree with it on every
 *            map there is
 *   lap      a lap flown on a track from the board: the name asked for once,
 *            the lap, its recording, its weight and its rank on the board; a
 *            slower one after it; the board away; a track the board has put
 *            back under a new number
 *   publish  a lap on a track of the pilot's own: the board is asked to take
 *            the track, and the lap goes up after it; a dialog shut changes
 *            nothing
 *   club     a club started on a track, joined by its code in a second
 *            browser, a lap in it from there, a new night, closed, left
 *   tune     a tune shared, found by its code in a second browser, flown, put
 *            back, and taken down by whoever shared it
 *   run      a scored run in the town, a worse one, and a score nobody can post
 *
 * It needs a checkout of the leaderboard beside this one, or NET_BOARD naming
 * one, and says it did not run without. Nothing here leaves the machine.
 *
 *   node scripts/posts-check.js [--only=maps,lap,publish,club,tune,run]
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
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ALL_MAPS, RUN_MAPS, saidName } from '../src/maps/registry.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';
import { openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const only = (process.argv.find((a) => a.startsWith('--only=')) || '--only=').slice(7).split(',').filter(Boolean);
const wanted = (name) => !only.length || only.includes(name);

const boardDir = [process.env.NET_BOARD, join(ROOT, '..', 'webfpvsimulator-leaderboard'), join(ROOT, '..', 'WebFPVSimulator-LeaderBoard')]
  .filter(Boolean).find((d) => existsSync(join(d, 'src', 'server.js')));
if (!boardDir) {
  console.log('posts: NOT RUN, no checkout of the leaderboard beside this one (NET_BOARD names one)');
  process.exit(0);
}

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  passed += ok ? 1 : 0;
  failed += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${ok || !detail ? '' : `: ${detail}`}`);
}
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/* ---- a board of this check's own ---- */
const scratch = mkdtempSync(join(tmpdir(), 'posts-'));
const port = await new Promise((r) => {
  const s = createServer();
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); });
});
const ORIGIN = `http://127.0.0.1:${port}`;
let board = null;
const said = [];
async function boardUp() {
  board = spawn(process.execPath, [join(boardDir, 'src', 'server.js')], {
    cwd: boardDir,
    env: { ...process.env, PORT: String(port), BOARD_FILE: join(scratch, 'board.json'), DATABASE_URL: '', BOARD_ADMINS: 'admin@example.com:plain:for-this-check-only' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  board.stdout.on('data', (d) => said.push(String(d)));
  board.stderr.on('data', (d) => said.push(String(d)));
  for (let i = 0; i < 400; i += 1) {
    if (await fetch(`${ORIGIN}/api/tracks`).then((r) => r.ok, () => false)) {
      return;
    }
    await wait(25);
  }
  throw new Error(`the board did not start: ${said.join('').slice(-300)}`);
}
async function boardDown() {
  if (board) {
    const gone = new Promise((r) => { board.once('exit', r); });
    board.kill();
    await gone;
    board = null;
  }
}
const api = async (path, body, headers = {}, method = body ? 'POST' : 'GET') => {
  const res = await fetch(`${ORIGIN}/api/${path}`, {
    method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

/* Three gates in a bent line, 1.5 m square. */
function track(id, name) {
  const gates = [0, 1, 2].map((i) => ({
    id: `el-${i + 1}`, type: 'gate', name: `Gate ${i + 1}`, position: { x: 5 + (i * 4), y: 8 + (i * 3), z: 0 }, yaw: 0, pitch: 0, yawOverridden: false,
    dims: { clearW: 1.524, clearH: 1.524, sillH: 0, levels: 1 },
  }));
  return {
    schemaVersion: 1, id, name, createdUtc: '2026-01-01T00:00:00Z', modifiedUtc: '2026-01-01T00:00:00Z',
    field: { width: 60, depth: 40, gridSize: 1 }, settings: { tangentScale: 0.4, minCurveRadius: 2, samplesPerSegment: 24 },
    branding: { logo: null, logoName: '' }, elements: gates, sequence: gates.map((g, i) => ({ id: `sq-${i + 1}`, elementId: g.id })),
  };
}

const settings = (more) => `(() => { const k = ${JSON.stringify(SETTINGS_KEY)}; if (localStorage.getItem(k)) { return; }
  localStorage.setItem(k, JSON.stringify(${JSON.stringify({ hasFlown: true, airframeAsked: true, graphics: 'low', graphicsAuto: false, mangaAndScoring: true, ...more })})); })()`;

async function open(url, more, seed = []) {
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url, seed: [settings(more), ...seed] });
  await page.until('window.__shellReady === true && !!window.__ui', 120000);
  return page;
}

/* Through the next gate, set down in front of it and flown to the other side. */
const CROSS = `(async () => {
  const r0 = window.__race();
  const g = r0.gates[r0.next];
  const s = window.__gateScale ? window.__gateScale() : 1;
  for (const h of [0.762 * s, 0.762, 1.2, 0.5, 2]) {
    const d = 1.2;
    window.__placeCraft(g.x + g.az.x * d, g.y + h + g.az.y * d, g.z + g.az.z * d, g.x - g.az.x * d, g.y + h - g.az.y * d, g.z - g.az.z * d);
    const t = performance.now();
    while (performance.now() - t < 1500) {
      await new Promise((res) => { setTimeout(res, 40); });
      const r = window.__race();
      if (r.next !== r0.next || r.laps.length !== r0.laps.length || window.__ui.screen === 'results') { return true; }
    }
  }
  return false;
})()`;

/* Start to results: as many laps as the run asks, none under two seconds. */
async function flyRun(page, going = false, gapMs = 750) {
  if (!going) {
    await page.evaluate("(() => { window.__ui.act('fly'); return 1; })()");
  }
  await page.until("window.__ui.screen === 'launch' || window.__ui.screen === 'flight'", 30000);
  if (await page.evaluate("window.__ui.screen === 'launch'")) {
    await page.tap('Enter');
  }
  await page.until("window.__ui.screen === 'flight' && window.__craftState().mode === 'flight'", 60000);
  for (let i = 0; i < 40 && !(await page.evaluate("window.__ui.screen === 'results'")); i += 1) {
    if (!(await page.evaluate(CROSS))) {
      throw new Error('a gate would not be flown through');
    }
    await wait(gapMs);
  }
  await page.until("window.__ui.screen === 'results'", 10000);
}

const row = (page, action) => page.evaluate(`JSON.stringify((() => { const i = window.__ui.items().find((x) => x && x.action === '${action}');
  return i ? { label: i.label, disabled: Boolean(i.disabled), note: i.note || '' } : null; })())`).then(JSON.parse);
const press = (page, action) => page.evaluate(`(() => { const ui = window.__ui; ui.setCursor(ui.items().findIndex((x) => x && x.action === '${action}')); return 1; })()`)
  .then(() => page.tap('Enter'));
/* The open dialog's fields filled in and its first button pressed. */
const answer = async (page, values) => {
  await page.until("[...document.querySelectorAll('input')].some((n) => n.offsetParent && n.closest('[role=dialog]'))", 10000);
  return page.evaluate(`JSON.stringify((() => {
    const seen = [...document.querySelectorAll('[role=dialog] input')].filter((n) => n.offsetParent);
    ${JSON.stringify(values)}.forEach((v, i) => { if (v !== null && seen[i]) { seen[i].value = v; seen[i].dispatchEvent(new Event('input', { bubbles: true })); } });
    return seen.map((n) => n.value);
  })())`).then(JSON.parse);
};

/* ---- which maps ---- */
if (wanted('maps')) {
  console.log('maps: who keeps runs for which');
  const theirs = (await import(pathToFileURL(join(boardDir, 'src', 'validate.js')))).RUN_MAPS;
  check('the simulator and the board keep runs for the same maps', JSON.stringify([...theirs].sort()) === JSON.stringify([...RUN_MAPS].sort()), `${theirs} against ${RUN_MAPS}`);
  const page = await open('/index.html', {});
  try {
    const all = ALL_MAPS.filter((m) => m.mode === 'freestyle').map((m) => m.id);
    const rows = await page.evaluate(`(async () => {
      const ui = window.__ui;
      const demo = await window.__lettering.demo();
      const was = ui.settings.map;
      const out = {};
      for (const id of ${JSON.stringify([...all, 'custom'])}) {
        ui.settings.map = id;
        ui.osdMode = 'freestyle';
        window.__lettering.results({ ...demo.demoSummary('full'), assisted: false });
        const post = ui.items().find((x) => x && x.action === 'postrun');
        out[id] = { off: Boolean(post.disabled), note: post.note, says: ui.resultsNote.textContent, meta: ui.resultsHeroMeta.textContent };
      }
      ui.settings.map = was;
      return JSON.stringify(out);
    })()`).then(JSON.parse);
    const wrong = all.filter((id) => rows[id].off === theirs.includes(id));
    check(`Post this run is there to press on those and on no other, of ${all.length}`, wrong.length === 0, wrong.join(', '));
    const dumb = all.filter((id) => !theirs.includes(id) && id !== 'built' && !rows[id].note.includes(saidName(id)));
    check('and where it is not, it says why and names the place', dumb.length === 0, dumb.map((id) => `${id}: ${rows[id].note}`).join(' | '));
    const lies = all.filter((id) => !theirs.includes(id) && (/sends the board/.test(rows[id].says) || /the board's/.test(rows[id].meta)));
    check('and nothing on the page says a score goes to the board that does not', lies.length === 0, lies.join(', '));
    check('a track with no gates on it is a map of the pilot\'s own', rows.custom.off && /A map you built/.test(rows.custom.note), JSON.stringify(rows.custom));
  } finally {
    await page.close();
  }
}

process.exitCode = 0;
try {
  await boardUp();

  /* ---- a lap ---- */
  const LOOP = 'trk-0dd5a001';
  const AGAIN = 'trk-0dd5a002';
  const timesOn = async (id) => ((await api(`tracks/${id}`)).body || {}).times || [];
  const upTo = async (n, read) => {
    let rows = [];
    for (let i = 0; i < 80 && rows.length < n; i += 1) {
      rows = await read();
      await wait(100);
    }
    return rows;
  };
  /* Every notice there has been since this was last asked. */
  const EARS = `(() => { window.__heard = []; const n = window.__ui.menuNotice;
    new MutationObserver(() => { if (n.textContent) { window.__heard.push(n.textContent); } }).observe(n, { childList: true, characterData: true, subtree: true }); return 1; })()`;
  /* All it said until it said WANT: the page has other things to say, and one
   * of them ("No start pads in the track") can come first. */
  const heard = async (page, want, ms = 20000) => {
    await page.until(`window.__heard.some((line) => ${want}.test(line))`, ms).catch(() => {});
    return page.evaluate("window.__heard.splice(0).join(' / ')");
  };

  if (wanted('lap')) {
    console.log('\nlap: flown on a track from the board, and put on it');
    const put = await api('tracks', { author: 'Mapper', document: track(LOOP, 'Posts loop') });
    check('the board has a track', put.status === 201 || put.status === 200, JSON.stringify(put.body));
    const page = await open(`/index.html?map=custom&share=${LOOP}&board=${ORIGIN}&physics=real`, { laps: 1, feelAsked: true, feelTuneAsk: false });
    try {
      await page.until('window.__map().ready && window.__race().gates.length === 3', 60000);
      await page.evaluate(EARS);
      await flyRun(page);
      let offered = await row(page, 'posttime');
      check('the results offer the lap to the board', offered && !offered.disabled, JSON.stringify(offered));

      await press(page, 'posttime');
      await answer(page, [null]);
      await page.tap('Escape');
      await wait(400);
      check('a pilot who shuts the name dialog posts nothing, and can still post', !(await timesOn(LOOP)).length && !(await row(page, 'posttime')).disabled);

      await press(page, 'posttime');
      await answer(page, ['Loop Pilot']);
      await page.tap('Enter');
      let rows = await upTo(1, () => timesOn(LOOP));
      const flown = await page.evaluate('Math.round(window.__ui.resultsBoard.lapMs)');
      check('with a name it is on the board, the lap that was flown', rows.length === 1 && rows[0].name === 'Loop Pilot' && rows[0].lapMs === flown, JSON.stringify({ rows, flown }));
      check('with its recording and its weight, and no tag on a quad left as it comes', rows[0] && rows[0].hasGhost && rows[0].weight === 100 && !(rows[0].tags || []).length, JSON.stringify(rows));
      let says = await heard(page, /Rank 1/);
      check('and the page says so, with the rank', /Posted Loop Pilot/.test(says) && /Rank 1/.test(says), says);
      offered = await row(page, 'posttime');
      check('and the row is done with: one lap is posted once', !offered || offered.disabled, JSON.stringify(offered));

      /* The board gone, with a lap in hand. */
      await page.evaluate("(() => { window.__ui.act('restart'); return 1; })()");
      await flyRun(page, true);
      offered = await row(page, 'posttime');
      await page.evaluate('window.__heard.splice(0).length');
      await boardDown();
      await press(page, 'posttime');
      says = await heard(page, /could not post/i);
      check('with the board away it says it could not post', /Could not post that time/.test(says), `${says} ${JSON.stringify(offered)}`);
      offered = await row(page, 'posttime');
      check('and the lap can still be posted', offered && !offered.disabled, JSON.stringify(offered));

      /* And back, with the track under another number. */
      await boardUp();
      const { body: { token } } = await api('admin/login', { email: 'admin@example.com', password: 'for-this-check-only' });
      const gone = await api(`tracks/${LOOP}/remove`, {}, { authorization: `Bearer ${token}` });
      const back = await api('tracks', { author: 'Mapper', document: track(AGAIN, 'Posts loop') });
      check('the board puts the track back under a new number', gone.status === 200 && back.status < 300 && !(await api(`tracks/${LOOP}`)).body.times, JSON.stringify([gone, back.status]));
      await press(page, 'posttime');
      rows = await upTo(1, () => timesOn(AGAIN));
      says = await heard(page, /republished this track/);
      check('and the lap finds it there', rows.length === 1 && /republished this track/.test(says), `${says} ${JSON.stringify(rows)}`);
    } finally {
      await page.close();
    }
  }

  /* ---- a lap on a track of the pilot's own ---- */
  if (wanted('publish')) {
    console.log('\npublish: a lap on a track nobody has published');
    const MINE = 'trk-0dd5a003';
    const own = track(MINE, 'My own loop');
    const page = await open(`/index.html?map=custom&board=${ORIGIN}&physics=real`, { laps: 1, feelAsked: true, feelTuneAsk: false },
      [`localStorage.getItem('webfpv.trackbuilder.autosave.v1') || localStorage.setItem('webfpv.trackbuilder.autosave.v1', ${JSON.stringify(JSON.stringify(own))})`]);
    try {
      await page.until('window.__map().ready && window.__race().gates.length === 3', 60000);
      await page.evaluate(EARS);
      await flyRun(page);
      const offered = await row(page, 'posttime');
      check('the results offer the lap', offered && !offered.disabled, JSON.stringify(offered));
      const names = async () => ((await api('tracks')).body.tracks || []).map((t) => t.name);

      await press(page, 'posttime');
      const first = await answer(page, [null]);
      check('the board is asked to take the track first, under its own name', first[0] === 'My own loop', JSON.stringify(first));
      await page.tap('Escape');
      await wait(400);
      check('a dialog shut publishes nothing', !(await names()).includes('My own loop'));

      await press(page, 'posttime');
      await answer(page, ['Loop of mine', 'Builder Pilot']);
      await page.tap('Enter');
      let put = null;
      for (let i = 0; i < 400 && !(put && put.times.length); i += 1) {
        await wait(100);
        const t = ((await api('tracks')).body.tracks || []).find((x) => x.name === 'Loop of mine');
        put = t ? { id: t.id, author: t.author, times: await timesOn(t.id) } : null;
      }
      check('the track is on the board under the name given', put && put.author === 'Builder Pilot', JSON.stringify(put));
      const flown = await page.evaluate('Math.round(window.__ui.resultsBoard.lapMs)');
      check('and the lap that was flown on it is there too', put && put.times.length === 1 && put.times[0].lapMs === flown && put.times[0].name === 'Builder Pilot' && put.times[0].hasGhost, JSON.stringify({ put, flown }));
      const says = await heard(page, /Posted|could not|not on the/i);
      check('and nothing went wrong on the way', !/could not|not on the/i.test(says), says);
      const art = put ? await fetch(`${ORIGIN}/api/tracks/${put.id}/card`).then(async (r) => ({ status: r.status, type: r.headers.get('content-type'), bytes: (await r.arrayBuffer()).byteLength })) : null;
      check('and a link to it has its own picture', art && art.status === 200 && /^image\//.test(art.type) && art.bytes > 5000, JSON.stringify(art));
    } finally {
      await page.close();
    }
  }

  /* ---- a club ---- */
  if (wanted('club')) {
    console.log('\nclub: started, joined, raced and closed');
    const NIGHT = 'trk-0dd5a004';
    await api('tracks', { author: 'Mapper', document: track(NIGHT, 'Club night loop') });
    const url = `/index.html?map=custom&share=${NIGHT}&board=${ORIGIN}&physics=real`;
    const seed = { laps: 1, feelAsked: true, feelTuneAsk: false };
    const [org, member] = await Promise.all([open(url, seed), open(url, seed)]);
    const act = (page, action) => page.evaluate(`(() => { window.__ui.act('${action}'); return 1; })()`);
    const club = (page) => page.evaluate('JSON.stringify(window.__ui.clubData)').then(JSON.parse);
    const labels = (page) => page.evaluate("window.__ui.items().map((i) => i.label).join(' | ')");
    const settled = (page) => page.until("window.__ui.screen === 'club' && !window.__ui.clubBusy && window.__ui.clubData", 15000);
    try {
      for (const page of [org, member]) {
        await page.until('window.__map().ready && window.__race().gates.length === 3', 60000);
      }
      await act(org, 'clubs');
      await press(org, 'club-start');
      await answer(org, ['Thursday Flyers']);
      await org.tap('Enter');
      await settled(org);
      let c = await club(org);
      check('a club is started on the track that is up', c.name === 'Thursday Flyers' && c.tracks.length === 1 && c.tracks[0].id === NIGHT, JSON.stringify(c));
      await press(org, 'club-join');
      await answer(org, ['Ana']);
      await org.tap('Enter');
      await org.until('window.__ui.clubData.you', 10000);
      check('and whoever started it can join it', (await club(org)).you.name === 'Ana');

      await act(member, 'clubs');
      await press(member, 'club-enter');
      await answer(member, [`${c.code.slice(0, 4).toLowerCase()} ${c.code.slice(4)}`]);
      await member.tap('Enter');
      await settled(member);
      check('its code, typed small and with a gap, opens it for somebody else', (await club(member)).name === 'Thursday Flyers');
      await press(member, 'club-join');
      await answer(member, ['Ben']);
      await member.tap('Enter');
      await member.until('window.__ui.clubData.you', 10000);
      check('who joins under a name of their own, and does not get to run it', (await club(member)).members === 2 && !/Start a new night/.test(await labels(member)), await labels(member));

      /* No club keeps a lap under two seconds. */
      await flyRun(member, false, 1500);
      const flown = await member.evaluate('Math.round(window.__ui.resultsBoard.lapMs)');
      let row1 = null;
      for (let i = 0; i < 80 && !row1; i += 1) {
        await wait(100);
        const now = (await api(`clubs/${c.code}`)).body;
        row1 = now && now.club && now.club.tracks[0].standings[0];
      }
      check('a lap they fly on its track goes on the club\'s board by itself', row1 && row1.name === 'Ben' && row1.ms === flown, JSON.stringify({ row1, flown, why: await member.evaluate('window.__ui.clubLapNote || ""') }));

      await act(org, `club-open:${c.code}`);
      await settled(org);
      const seen = await org.evaluate("JSON.stringify(window.__ui.items().find((i) => i.action === 'club-fly:0'))").then(JSON.parse);
      check('and whoever runs it sees them in the lead', /Leader Ben/.test(seen.note) && /no time on it yet/.test(seen.note), JSON.stringify(seen));
      const go = async (action, until) => {
        await press(org, action);
        await org.until(until, 10000).catch(() => {});
        return club(org);
      };
      c = await go('club-name', "!window.__ui.nameDialog.hidden");
      const said1 = await org.evaluate("window.__ui.nameDialog.querySelector('button').textContent");
      await answer(org, ['Ana Again']);
      await org.tap('Enter');
      await org.until("window.__ui.clubData.you.name === 'Ana Again'", 10000).catch(() => {});
      check('a name can be changed', (await club(org)).you.name === 'Ana Again' && said1 === 'Save', said1);
      c = await go('club-newnight', 'window.__ui.clubData.night === 2');
      check('a new night clears the times and keeps the pilots', c.night === 2 && c.members === 2 && !c.tracks[0].standings.length, JSON.stringify(c));
      c = await go('club-close', 'window.__ui.clubData.closed');
      check('it can be closed', c.closed === true);
      await act(member, `club-open:${c.code}`);
      await settled(member);
      check('and the others see that it is', (await club(member)).closed === true);
      await press(member, 'club-leave');
      await wait(300);
      check('leaving forgets it on that computer', await member.evaluate("window.__ui.screen === 'clubs' && !window.__ui.items().some((i) => (i.action || '').startsWith('club-open:'))"));
    } finally {
      await Promise.all([org.close(), member.close()]);
    }
  }

  /* ---- a tune ---- */
  if (wanted('tune')) {
    console.log('\ntune: shared, found by its code, flown, put back, taken down');
    const url = `/index.html?board=${ORIGIN}`;
    const [from, to] = await Promise.all([open(url, { feelTuning: true, airGrip: 125, weight: 90 }), open(url, {})]);
    const say = (page) => page.evaluate('window.__ui.nameDialog.textContent');
    const push = (page, text) => page.evaluate(`(() => { const b = [...window.__ui.nameDialog.querySelectorAll('button')].find((n) => n.textContent === ${JSON.stringify(text)} && !n.hidden); if (!b) { return false; } b.click(); return true; })()`);
    const boxes = (page, values) => page.evaluate(`(() => { const all = [...window.__ui.nameDialog.querySelectorAll('input, textarea')]; ${JSON.stringify(values)}.forEach((v, i) => { all[i].value = v; }); return all.length; })()`);
    const held = (page) => page.evaluate('JSON.stringify([window.__ui.settings.feelTuning, window.__ui.settings.airGrip, window.__ui.settings.weight])');
    const module = '/src/ui/tunesdialog.js';
    try {
      await from.evaluate(`import('${module}').then((m) => { m.openTuneShare(window.__ui); return 1; })`);
      await boxes(from, ['ab', '', 'Tuner One']);
      await push(from, 'Share');
      check('a tune needs a name', /three characters/.test(await say(from)), await say(from));
      await boxes(from, ['Grippy and light', 'For tight turns.', 'Tuner One']);
      await push(from, 'Share');
      await from.until("window.__ui.nameDialog.querySelector('.tune-code')", 10000);
      const code = await from.evaluate("window.__ui.nameDialog.querySelector('.tune-code').textContent");
      check('and is answered with a code', /^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/.test(code), code);
      await push(from, 'Done');

      const before = await held(to);
      await to.evaluate(`import('${module}').then((m) => { m.openTuneLoad(window.__ui, { code: ${JSON.stringify(code)} }); return 1; })`);
      await to.until("window.__ui.nameDialog.querySelector('.tune-preview-name')", 10000);
      check('the code finds it in another browser, and says whose it is', /Grippy and light/.test(await say(to)) && /Tuner One/.test(await say(to)), await say(to));
      check('and nothing has changed yet', (await held(to)) === before);
      await push(to, 'Use this tune');
      check('Use this tune flies it', (await held(to)) === '[true,125,90]', await held(to));
      await push(to, 'Put mine back');
      check('and Put mine back is what was there before', (await held(to)) === before, `${await held(to)} against ${before}`);

      await from.evaluate(`import('${module}').then((m) => { m.openTuneLoad(window.__ui, { code: ${JSON.stringify(code)} }); return 1; })`);
      await from.until("window.__ui.nameDialog.querySelector('.tune-preview-name')", 10000);
      check('only the pilot who shared it is offered to take it down', await push(from, 'Take my tune down'));
      await from.until("/Taken down/.test(window.__ui.nameDialog.textContent)", 10000).catch(() => {});
      await to.evaluate(`import('${module}').then((m) => { m.openTuneLoad(window.__ui, { code: ${JSON.stringify(code)} }); return 1; })`);
      await to.until("/No tune has that code/.test(window.__ui.nameDialog.textContent)", 10000).catch(() => {});
      check('and then its code is nobody\'s', /No tune has that code/.test(await say(to)), await say(to));
    } finally {
      await Promise.all([from.close(), to.close()]);
    }
  }

  /* ---- a scored run ---- */
  if (wanted('run')) {
    console.log('\nrun: scored in the town, and put on its board');
    const page = await open(`/index.html?map=city&board=${ORIGIN}&physics=real`, { map: 'city', freestyleScoring: 'scored', scoringReset: true, feelAsked: true, feelTuneAsk: false }, ["localStorage.setItem('webfpv.pilot.name', 'Town Pilot')"]);
    try {
      await page.until("window.__map().ready && window.__map().id === 'city'", 90000);
      await page.evaluate(EARS);
      /* The run's own counter, for the tricks nobody is here to fly. */
      await page.evaluate("import('/src/game/score.js').then(({ Counter }) => { const was = Counter.prototype.tick; Counter.prototype.tick = function tick(t) { window.__counter = this; return was.call(this, t); }; return 1; })");
      const runs = async () => ((await api('runs?map=city')).body || {}).runs || [];
      const fly = async (tricks) => {
        await page.evaluate("(() => { window.__ui.act(window.__ui.screen === 'results' ? 'restart' : 'fly'); return 1; })()");
        await page.until("window.__ui.screen === 'launch' || window.__ui.screen === 'flight'", 30000);
        if (await page.evaluate("window.__ui.screen === 'launch'")) {
          await page.tap('Enter');
        }
        await page.until("window.__ui.screen === 'flight' && window.__counter && !window.__counter.over()", 60000);
        await page.evaluate(`(() => { ${JSON.stringify(tricks)}.forEach((name) => window.__counter.land({ name, execution: 'CLEAN' })); return 1; })()`);
        await page.until('window.__score().tricks === 0 || window.__score().durationMs > 1500', 30000);
        await page.evaluate('(() => { window.__scoreFinish(); return 1; })()');
        await page.until("window.__ui.screen === 'results'", 20000);
        return page.evaluate('JSON.stringify(window.__score())').then(JSON.parse);
      };
      const first = await fly(['Donkey Loop', 'Split-S', 'Matty Flip']);
      const offered = await row(page, 'postrun');
      check('the results offer the run to the board', offered && !offered.disabled, JSON.stringify({ offered, first }));
      await press(page, 'postrun');
      let rows = await upTo(1, runs);
      check('and it is on the town\'s board as it was scored', rows.length === 1 && rows[0].name === 'Town Pilot' && rows[0].score === first.total && rows[0].tricks === 3 && rows[0].signature === first.signature, JSON.stringify({ rows, first }));
      let says = await heard(page, /Rank 1/);
      check('and the page says so, with the rank', /Posted Town Pilot/.test(says) && /Rank 1/.test(says), says);

      const worse = await fly(['Split-S']);
      await page.evaluate('window.__heard.splice(0).length');
      await press(page, 'postrun');
      says = await heard(page, /still stands/);
      rows = await runs();
      check('a worse one after it is told the best still stands', worse.total < first.total && /still stands/.test(says) && rows.length === 1 && rows[0].score === first.total, `${says} ${JSON.stringify(rows)}`);

      const none = await fly([]);
      const empty = await row(page, 'postrun');
      check('and a run with no tricks in it is not offered', none.tricks === 0 && (!empty || empty.disabled), JSON.stringify(empty));
    } finally {
      await page.close();
    }
  }
} catch (e) {
  check('the check ran to its end', false, e.stack);
} finally {
  await boardDown();
  rmSync(scratch, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed`);
process.exit(failed ? 1 : 0);
