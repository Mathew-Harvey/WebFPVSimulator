/*
 * leave-check.js: every map given back when it is left, and every game in it.
 *
 * WHY. A map's clean up is a list of things to let go, one after another,
 * and syncWorld in src/main.js goes on to the next map whatever happens in
 * it. So one line that throws leaves everything after it on the graphics
 * card, silently, for as long as the page is open. The starter yard did just
 * that on the test branch (2026-12-26): its drift cars' own dispose() was
 * called without its `this`, and each visit left the whole yard behind.
 * scripts/memory-check.js weighs three's own count for the older maps and
 * could not see it, because a visit there is too short to upload much.
 *
 * WHAT IS ASKED. A page stands on the field, goes to a map, and goes back;
 * for a map with a game of its own it plays a little of that game first, or
 * all of it with --finish. Every shape and picture that three uploaded is
 * remembered with the map it was uploaded in, and none of the map's may be
 * left. What the page keeps on purpose (the craft, the props in front of the
 * pilot) may well have been made or made again there and is one of a kind,
 * where a leak is one more each time: so a map with something left is gone to
 * again, and it is a leak when the first visit's and the second's are both
 * still there.
 *
 * Usage:
 *   node scripts/leave-check.js                      every map
 *   node scripts/leave-check.js --map=built,surf     these
 *   node scripts/leave-check.js --part=1/3           the first of three parts, to run beside the others
 *   node scripts/leave-check.js --finish=1           a game is played to its results
 *   node scripts/leave-check.js --art=new            with New art style on
 *   node scripts/leave-check.js --graphics=medium
 *   node scripts/leave-check.js --map=place          a real place on Earth, its streets stood in for: asked for by name only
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
import { SETTINGS_KEY } from '../src/ui/ui.js';
import { ALL_MAPS } from '../src/maps/registry.js';
import { earthStandIn, layer } from '../tests/lib/earthstand.js';
import { RUN_OUT } from './lib/runout.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => {
  const a = process.argv.find((x) => x.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : d;
};
const BASE = 'custom';
const [part, parts] = arg('part', '1/1').split('/').map(Number);
const FINISH = arg('finish', '0') === '1';
const asked = arg('map', '');
const list = (asked ? asked.split(',') : ALL_MAPS.map((m) => m.id).filter((id) => id !== BASE)).filter((_, i) => i % parts === part - 1);

let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
}

const settings = JSON.stringify({
  graphics: arg('graphics', 'low'), graphicsAuto: false, map: BASE, airframeAsked: true, newArt: arg('art', '') === 'new',
});
/* a real place is only there on a page that was opened at one */
const PLACE = list.includes('place');
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const TILE = () => new Uint8Array([
  ...layer('building', Array.from({ length: 400 }, (_, i) => ({ type: 3, tags: { render_height: 5 + (i % 5) * 3 }, lines: [box(60 + (i % 20) * 200, 60 + Math.floor(i / 20) * 200, 40, 30)] }))),
  ...layer('transportation', Array.from({ length: 20 }, (_, i) => ({ type: 2, tags: { class: 'minor' }, lines: [[[0, 20 + i * 200], [4096, 20 + i * 200]]] }))),
  ...layer('water', [{ type: 3, tags: { class: 'lake' }, lines: [box(1500, 1500, 900, 700)] }]),
]);
const page = await openPage({
  root: ROOT, width: 480, height: 270, url: `/index.html?unlock=1${PLACE ? '&map=place&at=48.2,16.37&place=Wien' : ''}`, seed: [...(PLACE ? [earthStandIn(TILE())] : []), `try{localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(settings)});}catch(e){}`],
});
const ev = (body) => page.evaluate(`(async()=>{const wait=(ms)=>new Promise((r)=>{setTimeout(r,ms);});
  const frames=async(n)=>{const f=__boot().frames;for(let i=0;i<4000&&__boot().frames<f+n;i+=1){await wait(4);}};${body}})()`);

await page.until('window.__shellReady === true', 180000);
/* three asks a shape or a picture it uploads to be told when it is let go, so
 * that is where one is counted in, and out when it is let go (a partner's
 * sign asks for itself too, and is let go without ever having been drawn) */
await ev(`const T = await import('three'); const up = window.__up = new Map(); window.__in = 'page'; window.__threw = [];
  for (const [C, what] of [[T.BufferGeometry, 'shape'], [T.Texture, 'picture']]) {
    const add = T.EventDispatcher.prototype.addEventListener; const tell = T.EventDispatcher.prototype.dispatchEvent;
    C.prototype.addEventListener = function a(t, f) { if (t === 'dispose' && !up.has(this)) { up.set(this, [window.__in, what]); } return add.call(this, t, f); };
    C.prototype.dispatchEvent = function d(e) { tell.call(this, e); if (e.type === 'dispose') { up.delete(this); } };
  }
  const warn = console.warn; console.warn = (...a) => { if (/^world: not all/.test(a[0])) { window.__threw.push(window.__in + ': ' + String(a[1] && a[1].stack).slice(0, 300)); } warn(...a); };
  /* and a real place keeps its shapes in buffers of its own, which three is never told of (src/maps/earth/pages.js) */
  const G = WebGL2RenderingContext.prototype; const { createBuffer, deleteBuffer } = G; const bufs = window.__bufs = new Set();
  G.createBuffer = function c() { const b = createBuffer.call(this); bufs.add(b); return b; }; G.deleteBuffer = function x(b) { bufs.delete(b); deleteBuffer.call(this, b); };
  const u = __ui; u.firstRun = false; u.craftGate = false; return 1;`);

async function go(id, tag) {
  return ev(`await __setMap('${id}'); for (let i = 0; i < 2400 && !(__map().ready && __map().id === '${id}'); i += 1) { await wait(50); }
    window.__in = '${tag}'; return __map().ready && __map().id === '${id}';`);
}

/* There, a look round and a little of its game, and back. */
async function visit(id, n) {
  const tag = `${id}#${n}`;
  await ev(`window.__in = '${tag}'; return 1;`);
  if (!await go(id, tag)) {
    return { there: false };
  }
  const played = await ev(`const u = __ui; await frames(3);
    u.act('ride-start'); for (let i = 0; i < 120 && !(window.__ride && __ride()); i += 1) { await wait(50); }
    const r = window.__ride && __ride(); if (!r) { u.mode = 'freestyle'; u.show('title'); u.act('fly'); await wait(400); await frames(6); return false; }
    for (let i = 0; i < 400 && !document.querySelector('.gs.is-setup .gs-go'); i += 1) { await wait(50); }
    const b = document.querySelector('.gs.is-setup .gs-go'); if (b) { b.click(); } await wait(600); await frames(20);
    return true;`);
  if (played && FINISH) {
    await ev(RUN_OUT(id));
    await page.sleep(1500);
  }
  /* whose each shape is, while it still hangs somewhere */
  await ev(`window.__whose ||= new WeakMap(); let top = __mapScene(); while (top.parent) { top = top.parent; }
    top.traverse((x) => { if (x.geometry && !window.__whose.has(x.geometry)) { const o = []; for (let q = x; q; q = q.parent) { if (q.name) { o.push(q.name); } } window.__whose.set(x.geometry, o.slice(0, 3).join(' in ')); } }); return 1;`);
  await ev(`const u = __ui; if (u.screen !== 'title') { u.act('title'); } await wait(300); return 1;`);
  const back = await go(BASE, 'field');
  /* by the first visit and by this one, what each left one is and how many */
  const left = await ev(`await frames(4); const o = { 1: {}, 2: {} };
    for (const [g, [w, what]] of window.__up) { const [id, n] = w.split('#'); if (id !== '${id}') { continue; }
      const k = what + ' ' + (window.__whose.get(g) || g.name || g.type || '') + ' ' + (what === 'shape' ? (g.attributes && g.attributes.position && g.attributes.position.count) : (g.image && (g.image.width + 'x' + g.image.height)));
      o[n][k] = (o[n][k] || 0) + 1; }
    return { of: o, threw: window.__threw.splice(0), bufs: window.__bufs.size };`);
  return { there: true, back, played, ...left };
}

if (PLACE) {
  await go(BASE, 'page');
}
console.log(`leave: ${list.length} maps${FINISH ? ', each game to its results' : ''}`);
for (const id of list) {
  const first = await visit(id, 1);
  if (!first.there) {
    check(id, false, 'never came up');
    continue;
  }
  let last = first;
  if (id === 'place' || Object.keys(first.of[1]).length) {
    last = await visit(id, 2);
  }
  /* the same thing, from both */
  const both = Object.entries(last.of[2]).filter(([k]) => last.of[1][k]).map(([k, n]) => `${n} ${k}`);
  if (id === 'place' && last.bufs > first.bufs) {
    both.push(`${last.bufs - first.bufs} buffers`);
  }
  const threw = [...first.threw, ...(last === first ? [] : last.threw)];
  check(`${id}${first.played ? ', and its game' : ''}`, first.back && last.back && !threw.length && !both.length, both.length || threw.length ? `left each time: ${both.slice(0, 12).join(', ')} ${threw.join(' ')}` : '');
}
const errors = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to load resource|WebSocket/.test(e));
check('no page error', errors.length === 0, errors.slice(0, 2).join(' '));
await page.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
