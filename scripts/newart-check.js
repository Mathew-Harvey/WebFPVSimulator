/*
 * newart-check.js: the new art style on every map. `npm run check:newart`.
 *
 * check:sunworld and check:drawn ask how the light and the surfaces work, on
 * the town and the yard. This one asks that every other world has them and is
 * whole: each map in the registry, the race field by day and by night, a
 * whoop room, and a pilot's own map at each time of day on each ground. What
 * would be wrong, and cannot be seen by looking at one picture of one map:
 *
 *   - a map that comes up without it, with the switch on, or with half of it;
 *   - something that moves taken for something that does not: its shadow would
 *     stay behind on the ground, and its paint swim as it went;
 *   - something in view left out, or the sky, drawn last, over or under what
 *     it should not be: both are asked against the same view drawn whole and
 *     in the old order;
 *   - a shader compiled the first time a pilot looks somewhere, which is a
 *     frame they feel in the sticks;
 *   - a shadow map drawn in lumps bigger than the shadows that were drawn
 *     every frame before there was one;
 *   - Low paying for shadows it never had;
 *   - any of it left behind when the pilot switches it off, or a page error.
 *
 * Usage: node scripts/newart-check.js [--graphics=medium] [--only=id,id]
 * Some four minutes for all of it: it builds some fifty worlds.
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

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';
import { airframeById } from '../configs/airframes.js';
/* every map, the ones only Steam has too: the page is opened with ?unlock=1 */
import { ALL_MAPS as MAPS } from '../src/maps/registry.js';
import { starterMap } from '../src/maps/built/starter.js';
import { SETTINGS_KEY, seatAirframe } from '../src/ui/ui.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').split('=')[1];
const only = arg('only') ? arg('only').split(',') : null;
const LANES = 3;

let failed = 0;
let passed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    return;
  }
  failed += 1;
  console.log(`  FAIL  ${name}${detail !== undefined ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
}

const AUTOSAVE = { full: 'webfpv.trackbuilder.autosave.v1', micro: 'webfpv.trackbuilder.autosave.micro.v1', freestyle: 'webfpv.trackbuilder.autosave.freestyle.v1' };
const track = async (id) => readFile(join(ROOT, 'tracks/json', `${id}.json`), 'utf8');

/* A page with the switch on, and whatever document it is to fly seated. */
async function open(map, graphics, { seat = null, doc = null, airframe = '5inch', settings = {} } = {}) {
  const save = {
    ...seatAirframe({ airframe: '5inch', rates: airframeById('5inch').rates }, airframe),
    graphics, graphicsAuto: false, map, airframeAsked: true, newArt: true, ...settings,
  };
  const seed = [`try{localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(JSON.stringify(save))});
    ${doc ? `localStorage.setItem(${JSON.stringify(seat)}, ${JSON.stringify(doc)});` : ''}}catch(e){}`,
  `(()=>{ const P = WebGL2RenderingContext.prototype; const link = P.linkProgram; window.__links = 0;
    P.linkProgram = function linkProgram(...a) { window.__links += 1; return link.apply(this, a); }; })()`];
  const page = await openPage({ root: ROOT, width: 320, height: 180, url: `/index.html?map=${map}&graphics=${graphics}`, seed });
  const ev = async (expr) => {
    const res = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{ ${TOOLS} ${expr} })()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 700));
    }
    return res.result.value;
  };
  await page.until('window.__shellReady === true', 180000);
  await ev(`const u = window.__ui; u.firstRun = false; u.craftGate = false; u.mode = '${map === 'custom' ? 'race' : 'freestyle'}'; u.show('title'); u.act('fly'); return 1;`);
  await page.sleep(400);
  let told = 0;
  return {
    page,
    ev,
    /* What has gone wrong on the page since this was last asked. */
    errors: () => {
      const all = page.errors.filter((e) => !/3100|ERR_CONNECTION/i.test(e));
      const fresh = all.slice(told);
      told = all.length;
      return fresh;
    },
  };
}

/* In the page. `still` is every number that says where a thing is, for each
 * mesh that has been told it never moves: its place, its copies' places, and
 * whether its shape has been written to. A far tree in the town is given a
 * plainer shape, which is not a move, so it is the shape it had that is asked. */
const TOOLS = `
  const frames = async (n) => { const f = __boot().frames; while (__boot().frames < f + n) { await new Promise((r) => setTimeout(r, 4)); } };
  const all = () => { const o = []; __mapScene().traverse((x) => { if (x.isMesh) { o.push(x); } }); return o; };
  const key = (o) => { const m = o.material; return m && !Array.isArray(m) && m.customProgramCacheKey ? m.customProgramCacheKey() : ''; };
  const swap = async (map) => { await __setMap(map); for (let i = 0; i < 1200 && !(__map().ready && __map().id === map); i += 1) { await new Promise((r) => setTimeout(r, 50)); } await frames(2); };
  const path = (o) => { const n = []; for (let p = o; p; p = p.parent) { if (p.name) { n.push(p.name); } } return n.slice(0, 4).join(' < ') || o.type; };
  const placed = () => all().filter((o) => o.userData.keptShadow || (o.geometry.attributes.drawn && !o.isInstancedMesh) || (o.isInstancedMesh && o.geometry.attributes.drawn))
    .map((o) => { o.updateWorldMatrix(true, false); return { o, m: o.matrixWorld.elements.slice(), c: o.isInstancedMesh ? [o.instanceMatrix.version, o.count] : [0, 0], g: o.geometry, p: o.geometry.attributes.position.version, kept: Boolean(o.userData.keptShadow), seen: o.visible }; });
  const O = Object.getPrototypeOf(Object.getPrototypeOf(new (__three.Mesh)()));
  const eye = async (t) => { const c = document.getElementById('view'); let o = null;
    for (let go = 0; go < 8 && !(o && o.some((v) => v > 0)); go += 1) { __lapTo(t); await frames(2);
      o = await new Promise((r) => requestAnimationFrame(() => { const d = document.createElement('canvas'); d.width = 160; d.height = 90; const x = d.getContext('2d'); x.drawImage(c, 0, 0, 160, 90);
        const a = x.getImageData(0, 0, 160, 90).data; const n = []; for (let i = 0; i < a.length; i += 4) { n.push(a[i] + a[i + 1] + a[i + 2]); } r(n); })); }
    return o; };
  const off = (p, q) => +(p.reduce((n, v, i) => n + (Math.abs(v - q[i]) > 60 ? 1 : 0), 0) / p.length).toFixed(4);
  const look = () => { const M = all(); let lights = 0; __mapScene().traverse((o) => { lights += o.isDirectionalLight ? 1 : 0; });
    const k = __map().keptShadow; return { on: __map().newArt ?? null, lights, toon: M.filter((o) => o.material && o.material.isMeshToonMaterial).length,
      sun: M.filter((o) => /\\|sun/.test(key(o))).length, drawn: M.filter((o) => o.geometry.attributes.drawn).length, keyed: M.filter((o) => /\\|drawn|\\|leaves/.test(key(o))).length,
      kept: k ? k.maps : 0, casters: k ? k.casters : 0, largest: k ? k.largest : 0, programs: __gpuMemory().programs }; };`;

/* How much of each world's triangles were drawn, for the record. */
const shares = [];

/* The whole of it for one world, already on screen. `sun` is whether it
 * takes the low sun, `rooms` whether it may have nothing that casts. */
async function whole(name, { ev, errors }, graphics, { sun = true } = {}) {
  const a = await ev(`await frames(2); return look();`);
  check(`${name}: it is on`, a.on === true && a.drawn > 3 && a.keyed > 0, a);
  if (sun) {
    check(`${name}: one sun, and every toon surface in it`, a.lights === 1 && a.sun > 0, a);
    check(`${name}: ${graphics === 'low' ? 'no shadow map on Low' : 'its shadows are kept'}`, graphics === 'low' ? a.kept === 0 : a.kept > 0 && a.casters > 0, a);
  } else {
    check(`${name}: its own light, and no shadow map`, a.kept === 0 && a.sun === 0, a);
  }
  /* The clock is put on in jumps, so whatever goes by it has gone somewhere. */
  const b = await ev(`__lapTo(4000); await frames(3); const from = placed(); const links = window.__links; const out = new Map();
    for (const [i, t] of [6100, 11700, 23900, 47300].entries()) { __lapTo(t); __setCam(...[[-30, 6, 30, 0, 3, 0], [40, 14, 20, 0, 0, 0], [0, 60, 1, 0, 0, 0], [12, 3, -40, 0, 6, 40]][i]); await frames(3);
      for (const w of from) { const o = w.o; if (!o.parent) { continue; } o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements;
        const d = e.reduce((n, v, k) => Math.max(n, Math.abs(v - w.m[k])), 0);
        if (d > 0.002 || (o.isInstancedMesh && (o.instanceMatrix.version !== w.c[0] || o.count !== w.c[1])) || w.g.attributes.position.version !== w.p) { out.set(path(o), { kept: w.kept, by: +d.toFixed(3), copies: [w.c, o.isInstancedMesh ? [o.instanceMatrix.version, o.count] : 0], shape: [w.p, w.g.attributes.position.version] }); } } }
    return { still: from.length, moved: [...out].slice(0, 6), links: window.__links - links };`);
  check(`${name}: nothing taken for still has moved`, b.moved.length === 0, b);
  check(`${name}: nothing is compiled when the pilot looks about`, b.links === 0, b.links);
  /* Petals fall and clouds drift by a clock of their own between two
   * pictures, and a hole does not move: so the least of a few goes. */
  const c = await ev(`const R = all().filter((o) => o.userData.inView || (Object.hasOwn(o, 'onAfterRender') && o.userData.puffs)); const own = R.map((o) => [o, o.onBeforeRender, o.onAfterRender]);
    const less = (on) => own.forEach(([o, b, f]) => { o.onBeforeRender = on ? b : O.onBeforeRender; o.onAfterRender = on ? f : O.onAfterRender; o.geometry.drawRange.start = 0; o.geometry.drawRange.count = Infinity; });
    const late = all().filter((o) => o.renderOrder >= 19); const at = late.map((o) => o.renderOrder); const early = (on) => late.forEach((o, i) => { o.renderOrder = on ? at[i] - 60 : at[i]; });
    const out = { n: R.length, late: late.length, left: [], sky: [], share: [] };
    for (const [i, p] of [[-30, 6, 30, 0, 3, 0], [-90, 2, 70, 0, 30, 0], [6, 40, -50, 0, 0, 10]].entries()) { __setCam(...p); const t = 5000 + i * 7000; let a = null; let b = null;
      for (let k = 0; k < 4 && !(a && a[0] <= a[1] + 0.002 && b[0] <= b[1] + 0.002); k += 1) {
        const x = await eye(t); const nx = __renderStats().triangles; less(false); const y = await eye(t); const ny = __renderStats().triangles; less(true); early(true); const w = await eye(t); early(false); const z = await eye(t);
        const still = off(x, z); if (!a || off(x, y) - still < a[0] - a[1]) { a = [off(x, y), still, +(nx / ny).toFixed(2)]; } if (!b || off(x, w) - still < b[0] - b[1]) { b = [off(x, w), still]; } }
      out.left.push(a.slice(0, 2)); out.share.push(a[2]); out.sky.push(b); }
    return out;`);
  check(`${name}: what is left out is never in the picture`, c.left.every(([x, still]) => x <= still + 0.004), c);
  check(`${name}: the sky drawn last is the sky that was drawn first`, c.sky.every(([x, still]) => x <= still + 0.012), c);
  shares.push([name, c.share.reduce((n, v) => n + v, 0) / c.share.length]);
  const e = errors();
  check(`${name}: no page error`, e.length === 0, e.slice(0, 2));
  return a;
}

/* Off again: the map with no trace of it. */
async function plain(name, { ev, errors }) {
  const a = await ev(`await frames(2); return look();`);
  check(`${name}, switched off: none of it`, a.on === false && a.sun === 0 && a.drawn === 0 && a.keyed === 0 && a.kept === 0, a);
  const e = errors();
  check(`${name}, switched off: no page error`, e.length === 0, e.slice(0, 2));
}

/* The registry's own worlds, one after another in one session, which is also
 * how what one leaves behind for the next would show. */
async function worlds(ids, graphics) {
  const s = await open(ids[0], graphics);
  try {
    for (const [i, id] of ids.entries()) {
      if (i > 0) {
        await s.ev(`await swap('${id}'); return 1;`);
      }
      await whole(id, s, graphics);
      if (i % 4 === 1) {
        await s.ev(`__ui.settings.newArt = false; await swap('${id}'); return 1;`);
        await plain(id, s);
        await s.ev(`__ui.settings.newArt = true; return 1;`);
      }
      console.log(`  done  ${id} on ${graphics}`);
    }
  } finally {
    await s.page.close();
  }
}

async function single(name, map, graphics, opts, want) {
  const s = await open(map, graphics, opts);
  try {
    await whole(name, s, graphics, want);
    await s.ev(`__ui.settings.newArt = false; await swap('${map}'); return 1;`);
    await plain(name, s);
    console.log(`  done  ${name} on ${graphics}`);
  } finally {
    await s.page.close();
  }
}

const own = (time, ground) => {
  const doc = JSON.parse(JSON.stringify(starterMap()));
  doc.id = 'trk-0a0b0c0d';
  doc.scene = { ...doc.scene, time, ground };
  return JSON.stringify(doc);
};

const level = arg('graphics') || 'medium';
/* Not the race field's own rows, whose courses come in below. */
const ids = MAPS.map((m) => m.id).filter((id) => id !== 'custom' && (!only || only.includes(id)));
const jobs = [];
for (let k = 0; k < LANES; k += 1) {
  const mine = ids.filter((_, i) => i % LANES === k);
  /* A few at a time: a page holds on to some of every world it has shown. */
  for (let i = 0; i < mine.length; i += 5) {
    jobs.push([`worlds ${mine.slice(i, i + 5)}`, () => worlds(mine.slice(i, i + 5), level)]);
  }
}
if (!only || only.includes('field')) {
  const day = await track('trk-0870b164');
  const room = await track('micro-livingroom-1');
  jobs.push(
    ['field by day', () => single('the race field', 'custom', level, { seat: AUTOSAVE.full, doc: day, settings: { raceTime: 'day' } })],
    ['field by day, low', () => single('the race field', 'custom', 'low', { seat: AUTOSAVE.full, doc: day, settings: { raceTime: 'day' } })],
    ['field by night', () => single('the race field at night', 'custom', level, { seat: AUTOSAVE.full, doc: day, settings: { raceTime: 'night' } }, { sun: false })],
    ['whoop room', () => single('a whoop room', 'custom', level, { seat: AUTOSAVE.micro, doc: room, airframe: 'whoop65' }, { sun: false })],
  );
}
if (!only || only.includes('own')) {
  for (const [time, ground] of [['golden', 'grass'], ['noon', 'tarmac'], ['dusk', 'dirt'], ['overcast', 'concrete']]) {
    jobs.push([`own ${time}`, () => single(`a pilot's own map, ${time} on ${ground}`, 'built', time === 'noon' ? 'low' : level, { seat: AUTOSAVE.freestyle, doc: own(time, ground) })]);
  }
}
await Promise.all(Array.from({ length: LANES }, async () => {
  while (jobs.length) {
    const [name, job] = jobs.shift();
    try {
      await job();
    } catch (e) {
      check(`${name} ran`, false, String(e && e.message).slice(0, 500));
    }
  }
}));
console.log(`  drawn of what is there, views averaged: ${shares.map(([n, v]) => `${n} ${v.toFixed(2)}`).join(', ')}`);
console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} passed`);
process.exit(failed ? 1 : 0);
