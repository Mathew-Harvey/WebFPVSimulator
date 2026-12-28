/*
 * world-walk-check.js: the globe used as a pilot uses it, and what the rest
 * of the game makes of a flight that was picked on it.
 *
 *   npm run check:world-walk
 *
 * One headless page. The board and the address search are answered here, so
 * nothing outside is asked, and slowly where a slow answer is the point. The
 * second half opens a place without its streets, which come from outside: the
 * world under the menus is the track, and it is the menus that are checked.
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

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const say = (ok, what, got) => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${ok || got === undefined ? '' : `: ${JSON.stringify(got)}`}`);
  failed += ok ? 0 : 1;
};

/* A board with one map on real streets and one with no place, and a search
 * that answers `window.__slow` ms late. Kept across the pages of the tab. */
const STAND_IN = `(() => {
  const real = window.fetch.bind(window);
  const json = (v) => new Response(JSON.stringify(v), { status: 200, headers: { 'content-type': 'application/json' } });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__asked = { board: 0, search: 0 };
  window.fetch = async (input, init) => {
    const url = String(input && input.url ? input.url : input);
    if (url.endsWith('/api/place')) {
      window.__asked.search += 1;
      const { q } = JSON.parse(init.body);
      await wait(window.__slow || 0);
      if (window.__dead) throw new TypeError('no line');
      if (q === '10 Test Street') return json({ places: [{ lat: 48.2, lon: 16.37, name: '10, Test Street, Old Town, Vienna, 1010, Austria' }] });
      return json({ places: [{ lat: q === 'pole' ? -90 : 48.2, lon: 16.37, name: q + ' place, Old Town, Austria' }] });
    }
    if (url.includes('land.json') && sessionStorage.getItem('noland')) throw new TypeError('no line');
    if (/\\/api\\/(maps|tracks)\\?plans=0/.test(url)) {
      window.__asked.board += 1;
      if (window.__deadBoard) return new Response('', { status: 503 });
      return json(url.includes('/maps') ? { maps: [
        { id: 'trk-00000001', name: 'Prater bandstand', author: 'Kit', publishedUtc: '2026-12-01', place: { lat: 48.21, lon: 16.39, name: 'Vienna' } },
        { id: 'trk-00000002', name: 'Loose map', author: 'Kit', publishedUtc: '2026-12-02' },
      ] } : { tracks: [] });
    }
    if (/\\/api\\//.test(url)) return new Response('{}', { status: 404 });
    return real(input, init);
  };
})()`;

const page = await openPage({ root: ROOT, width: 1280, height: 760, url: '/world.html?board=http://127.0.0.1:9', seed: [STAND_IN] });
const ev = (s) => page.evaluate(s);
const go = async (url) => {
  await ev(`location.href = ${JSON.stringify(url)}; 1`);
  await page.sleep(400);
};
const globe = () => page.until('Boolean(window.__world)', 40000);
const type = (q) => ev(`(() => { const a = document.querySelector('#ask'); a.focus(); a.value = ${JSON.stringify(q)}; a.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
const enter = () => ev("document.querySelector('.find').requestSubmit(); 1");
const card = () => ev("document.querySelector('#card').hidden ? '' : document.querySelector('#card h2').getAttribute('aria-label')");
const rows = () => ev("[...document.querySelectorAll('#found button b')].map((b) => b.textContent)");
const esc = () => page.tap('Escape');

try {
  await globe();
  /* THE SEARCH */
  await type('Prater');
  await enter();
  await page.until("[...document.querySelectorAll('#found button b')].some((b) => b.textContent === 'Prater place')", 5000);
  await page.tap('ArrowDown');
  say(await ev("document.activeElement.closest('#found') !== null"), 'the arrow keys go from the box into what was found');
  await page.tap('ArrowUp');
  say(await ev("document.activeElement.id === 'ask'"), 'and back to the box');
  await page.tap('ArrowDown');
  await page.tap('Enter');
  await page.sleep(300);
  say(Boolean(await card()) && await ev("document.activeElement.className === 'fly'"), 'Enter picks it and the keyboard is on Fly here', await card());
  say((await rows()).length === 0, 'and the list is out of the way');
  await page.sleep(1200);
  await type('late');
  await ev('window.__slow = 900; 1');
  await enter();
  await page.sleep(200);
  await ev("window.__world.pick(window.__world.pins.find((p) => p.home.id === 'city')); 1");
  await page.sleep(1200);
  say((await rows()).length === 0 && await card() === 'The town', 'an answer that comes after something was picked does not open over it', [await rows(), await card()]);
  await type('dead');
  await ev('window.__slow = 0; window.__dead = true; 1');
  await enter();
  await page.sleep(300);
  say(await ev("document.querySelector('#found').textContent.includes('did not answer')"), 'a search that fails says so');
  await esc();
  say((await rows()).length === 0 && await card() === 'The town', 'Escape in the box shuts the list and leaves the card');
  await esc();
  say(await card() === '', 'and the next one shuts the card');

  /* THE POLES, which the streets' map does not reach */
  await ev('window.__dead = false; 1');
  await page.sleep(1200);
  await type('pole');
  await enter();
  await page.until("[...document.querySelectorAll('#found button b')].some((b) => b.textContent === 'pole place')", 5000);
  await ev("[...document.querySelectorAll('#found button')].find((b) => b.textContent.startsWith('pole place')).click(); 1");
  say(await ev('window.__world.pins.at(-1).home.lat') === -84, 'the pole is flown from the edge of the map, not from a street in Fremantle');

  /* AN ADDRESS, which the search says with its number first and by itself */
  await page.sleep(1200);
  await type('10 Test Street');
  await enter();
  await page.until("document.querySelectorAll('#found button b').length > 0", 5000);
  say((await rows())[0] === '10 Test Street', 'a house is called by its number and its street, not by its number', await rows());
  await esc();
  await esc();

  /* THE BOARD ASLEEP: the towns do not wait, and it is asked again */
  await go('/world.html?board=http://127.0.0.1:9&n=2');
  await globe();
  await ev("window.__deadBoard = true; window.__world.stick({ lat: 48.2, lon: 16.37, name: 'Wien', where: 'Austria' }); 1");
  await page.until("document.querySelectorAll('.near button').length > 0", 8000);
  say(true, 'a board that is down does not hold back the towns close by');
  await ev('window.__deadBoard = false; 1');
  await page.sleep(8300);
  await ev("window.__world.stick({ lat: 48.2, lon: 16.37, name: 'Wien', where: 'Austria' }); 1");
  await page.until("Boolean(document.querySelector('.near .built'))", 8000).then(() => say(true, "and when it is up again, a pilot's map close by is there"), () => say(false, "and when it is up again, a pilot's map close by is there"));

  /* GOING AND COMING BACK */
  await ev("document.querySelector('.fly').click(); 1");
  await page.sleep(300);
  await esc();
  await page.sleep(1800);
  say(await card() === 'Wien' && await ev("location.pathname.endsWith('world.html') && !document.querySelector('#dive').classList.contains('on')"), 'Escape on the way down stops, with the card as it was', await card());
  await ev("document.querySelector('.build').click(); 1");
  say(await ev("document.querySelector('.note').textContent.includes('everybody can see')"), 'Build here says who will see it before it goes anywhere');
  await ev("document.querySelector('.build').click(); 1");
  await page.until("location.pathname.includes('trackbuilder')", 15000);
  say(await ev("(() => { const s = JSON.parse(sessionStorage.getItem('webfpv.globe.v1')); return s.name; })()") === 'Wien', 'and the globe remembers where that was');
  await go('/world.html?board=http://127.0.0.1:9&n=3');
  await globe();
  await page.sleep(400);
  say(await card() === 'Wien', 'so coming back opens on it', await card());
  await ev("window.__world.askPilots().then(() => window.__world.pick(window.__world.pins.find((p) => p.home.id === 'trk-00000001'))); 1");
  await page.sleep(400);
  await ev("document.querySelector('.fly').click(); 1");
  await page.until("location.pathname.endsWith('index.html')", 15000);
  const q = await ev('location.search');
  say(q.includes('mapshare=trk-00000001') && q.includes('board='), "a pilot's map is flown from the board this page was given", q);
  await go('/world.html?board=http://127.0.0.1:9&n=4');
  await globe();
  await page.until("!document.querySelector('#card').hidden", 6000).catch(() => {});
  say(await card() === 'Prater bandstand', "and coming back opens on a pilot's map as well", await card());

  /* A GAMEPAD: from the game's menus and all the way to a flight */
  await ev(`(() => {
    const b = () => Array.from({ length: 17 }, () => ({ pressed: false }));
    window.__pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: b() };
    navigator.getGamepads = () => [window.__pad];
    window.__press = (k, on) => { window.__pad.buttons[k].pressed = on; return 1; };
    return 1;
  })()`);
  const tap = async (k) => { await ev(`window.__press(${k}, true)`); await page.sleep(150); await ev(`window.__press(${k}, false)`); await page.sleep(250); };
  await tap(1);
  say(await card() === '' && await ev("location.pathname.endsWith('world.html')"), "a gamepad's B shuts the card and stays on the globe", await card());
  const from = await ev('window.__world.globe.want.lon');
  await ev('window.__pad.axes[0] = 1; 1');
  await page.sleep(500);
  await ev('window.__pad.axes[0] = 0; 1');
  say(await ev('window.__world.globe.want.lon') > from + 1 && !await ev("document.querySelector('#aim').hidden"), 'its stick turns the globe, with a cross where A will land');
  await ev('window.__world.globe.go(47.5, 12.4, 1.8); 1');
  await page.sleep(1600);
  await tap(0);
  await page.until("!document.querySelector('#card').hidden", 5000).catch(() => {});
  say(await card() !== '', 'A picks what is under the cross', await card());
  await ev(`window.__pad = { connected: true, mapping: '', axes: [0, 0, 1, -1], buttons: window.__pad.buttons }; 1`);
  const still = await ev('window.__world.globe.want.far');
  await page.sleep(500);
  say(await ev('window.__world.globe.want.far') === still, "a radio's resting throttle does not move it");

  /* THE LINE GONE before the globe is there, and what a tab kept spoilt */
  await ev("sessionStorage.setItem('webfpv.globe.v1', JSON.stringify({ lat: 48.2, lon: 16.37, name: 'Wien', look: 7 })); 1");
  await go('/world.html?board=http://127.0.0.1:9&n=5');
  await globe();
  await page.sleep(300);
  await ev("document.querySelector('.fly').click(); 1");
  await page.until("location.pathname.endsWith('index.html')", 15000).then(() => say(true, 'a spoilt memory of the last place still flies'), () => say(false, 'a spoilt memory of the last place still flies'));
  await ev("sessionStorage.setItem('webfpv.globe.v1', '{oops'); sessionStorage.setItem('noland', '1'); 1");
  await go('/world.html?board=http://127.0.0.1:9&n=6');
  await page.until("document.querySelector('#found') && document.querySelector('#found').textContent.includes('did not load')", 15000).then(() => say(true, 'a globe that cannot come says so, with a way to try again'), () => say(false, 'a globe that cannot come says so, with a way to try again'));
  await ev("sessionStorage.removeItem('noland'); document.querySelector('#found button').click(); 1");
  await page.sleep(500);
  await globe();
  say(true, 'and it comes');

  /* THE GAME, at a place */
  await go('/index.html?map=place&at=91,0&place=Nowhere');
  await page.until("location.pathname.endsWith('world.html')", 15000).then(() => say(true, 'an address that is nowhere goes to the globe'), () => say(false, 'an address that is nowhere goes to the globe'));
  await go('/index.html?map=place&at=48.2,16.37&place=Wien');
  await page.until('Boolean(window.__ui)', 40000);
  const game = await ev(`(async () => {
    const u = window.__ui;
    const { MAPS, PLACE } = await import('/src/maps/registry.js');
    const { subjectOf } = await import('/src/share/flown.js');
    const place = MAPS.find((m) => m.id === 'place');
    const at = (screen) => { u.screen = screen; return u.items(); };
    u.settings.map = 'place'; u.mode = 'freestyle'; u.craftGate = false;
    const pause = at('paused').map((i) => i.label);
    u.freestyleRun = { total: 900, tricks: 3, timed: true };
    const post = at('results').find((i) => i.action === 'postrun');
    const cards = at('freestyle').filter((i) => i.map).map((i) => i.map.id);
    u.hostPick = {};
    const rooms = at('freestyle').filter((i) => i.map).map((i) => i.map.id);
    u.hostPick = null;
    const it = { item: { map: place }, name: place.name };
    const bug = u.bugSnapshot();
    return {
      name: place.name, street: MAPS.find((m) => m.id === 'earth').name, pause, off: post && post.disabled, why: post && post.note,
      cards: cards.includes('place') && cards.includes('earth'), rooms: rooms.includes('place'), room: u.roomWorldOf(it), link: u.pickerShareLink(it),
      rated: subjectOf({ map: 'place', worldName: 'Wien' }), bug: JSON.stringify(bug).match(/48\\.2|Wien/), at: PLACE.lat,
    };
  })()`);
  say(game.name === 'Wien' && game.street === 'High Street, Fremantle' && game.cards, 'a place is a map of its own beside High Street, not High Street renamed', game);
  say(game.rated === null, 'its stars and hours are not put down to High Street', game.rated);
  say(game.off === true && game.why.includes('no runs for this map'), 'the results do not offer a post the board would refuse', game.why);
  say(!game.rooms && game.room === null, 'no room can be hosted where the others would load somewhere else');
  say(game.link.includes('at=48.2') && game.link.includes('map=place'), 'a copied link goes to the place', game.link);
  say(game.pause.includes('Back to the globe'), 'the pause page leads back to the globe', game.pause);
  say(!game.bug, 'a bug report never says where', game.bug);
} catch (e) {
  say(false, `the walk stopped: ${String(e.message).slice(0, 300)}`);
}
const faults = page.errors.filter((e) => !/127\.0\.0\.1:9|ERR_|Failed to load resource|did not load|no line|Invalid InterceptionId/.test(String(e)));
say(faults.length === 0, 'no page threw', faults.slice(0, 3));
await page.close();
console.log(failed ? `${failed} FAILED` : 'all pass');
process.exit(failed ? 1 : 0);
