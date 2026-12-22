/*
 * mapgate-check.js: a race through a freestyle map's gates and the cats a
 * map's builder puts on it (the owner's asks of 2026-12-07), proved in plain
 * Node, the way the page builds and flies them.
 *
 *   1. order     the builder's Fly order on a map: a gate added to the race
 *                keeps the heading its author gave it, and comes out of a
 *                save and a read in the same order
 *   2. race      the map's race (src/maps/built/gaterace.js): no race on a
 *                map with no order, none on flags alone; on a map with one,
 *                every gate in order, scored through the hole the map
 *                stands up (the document's size, not the field's), a gate
 *                on a roof scored on the roof
 *   3. laps      the racing line flown from the start gate, three times
 *                round, through the race the shell times it with
 *                (src/game/yardrace.js): every gate in order and a lap a
 *                time round; flying well away puts it back to the start
 *   4. cats      the piece: on the palette's data, nothing solid, kept on
 *                the ground; the map flies three and the builder names a
 *                fourth (fs-cats)
 *   5. hunt      a map's cat lives (src/maps/built/mapcattrack.js, the yard
 *                cat's own mind on it) with a five inch flown round it and
 *                through its race: it hunts, it stays on its ground, it
 *                never comes nearer the craft than KEEP, and nothing in it
 *                is ever NaN
 *
 * Usage: node scripts/mapgate-check.js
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

import { starterMap } from '../src/maps/built/starter.js';
import { normalize, createElement, toPlain, elementById } from '../src/trackbuilder/model.js';
import { addToSequence } from '../src/trackbuilder/sequence.js';
import { freestyleReport } from '../src/trackbuilder/warnings.js';
import { ELEMENTS, KIND } from '../src/trackbuilder/elements.js';
import { seatDocument } from '../src/maps/built/place.js';
import { addSolids } from '../src/props/solids.js';
import { partsOf } from '../src/props/catalog.js';
import { Colliders, CRAFT_WORLD_R } from '../src/game/collide.js';
import { mapRaceOf, LEAVE_M } from '../src/maps/built/gaterace.js';
import { mapCatTrack, MAX_CATS } from '../src/maps/built/mapcattrack.js';
import { YardRace } from '../src/game/yardrace.js';
import { makeCatLife, DOING, KEEP } from '../src/maps/yardtrack/cat.js';
import { CELL } from '../src/maps/yardtrack/catlawn.js';

/* The race keeps its best lap in the browser's storage. */
globalThis.localStorage = { getItem: () => null, setItem() {} };

let failures = 0;
let passes = 0;
function check(name, ok, detail = '') {
  if (!ok) {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `: ${detail}` : ''}`);
    return;
  }
  passes += 1;
  console.log(`  PASS  ${name}${detail ? `: ${detail}` : ''}`);
}

/* Fly `pts` through the race, at `speed` metres a millisecond, one
 * millisecond a step: the gates passed, the laps and the resets. */
function fly(yr, pts, speed, t0 = 0) {
  let ms = t0;
  let prev = pts[0];
  const passed = [];
  let laps = 0;
  let left = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / speed));
    for (let j = 1; j <= n; j += 1) {
      const c = { x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n, z: a.z + ((b.z - a.z) * j) / n };
      ms += 1;
      const r = yr.step(prev, c, ms, ms, true);
      if (r.passed != null) {
        passed.push(r.passed);
      }
      laps += r.lap ? 1 : 0;
      left += r.left ? 1 : 0;
      prev = c;
    }
  }
  return { passed, laps, left, ms, at: prev };
}

/* The starter yard with a loop of gates laid on its open middle, in the order
 * given, each turned the way its author turned it, and a cat or cats. */
function mapWith({ gates = [], flags = [], cats = [], order = true } = {}) {
  const { doc } = normalize(starterMap());
  const ids = [];
  for (const g of gates) {
    const el = createElement(doc, g.type || 'gate', { x: g.x, y: g.y, z: g.z || 0 }, g.yaw || 0);
    /* Turned by its author, as a gate on a map always is. */
    el.yawOverridden = true;
    doc.elements.push(el);
    ids.push(el.id);
  }
  for (const f of flags) {
    const el = createElement(doc, 'flag', { x: f.x, y: f.y }, 0);
    doc.elements.push(el);
    ids.push(el.id);
  }
  for (const c of cats) {
    const el = createElement(doc, 'cat', { x: c.x, y: c.y }, 0);
    if (c.size) {
      el.dims.size = c.size;
    }
    doc.elements.push(el);
  }
  if (order) {
    for (const id of ids) {
      addToSequence(doc, id, 0);
    }
  }
  return doc;
}

/* A loop round the starter's open middle (its plot is 160 m, the middle at 80, 80). Headings along the loop. */
const LOOP = [
  { x: 62, y: 62, yaw: 0 },
  { x: 98, y: 62, yaw: Math.PI / 2 },
  { x: 98, y: 98, yaw: Math.PI },
  { x: 62, y: 98, yaw: -Math.PI / 2 },
];

console.log('\n1. order');
{
  const doc = mapWith({ gates: LOOP });
  check('every gate is in the map\'s order', doc.sequence.length === 4);
  const turned = doc.sequence.every((s, i) => Math.abs(elementById(doc, s.elementId).yaw - LOOP[i].yaw) < 1e-5);
  check('a gate added to a map\'s race keeps its author\'s heading', turned);
  /* The same through the builder's own add (sequence.js), on a gate never turned by hand. */
  const { doc: d2 } = normalize(starterMap());
  const a = createElement(d2, 'gate', { x: 60, y: 60 }, 0.3);
  d2.elements.push(a);
  const b = createElement(d2, 'gate', { x: 90, y: 60 }, 1.2);
  d2.elements.push(b);
  addToSequence(d2, a.id, 0);
  addToSequence(d2, b.id, 0);
  check('an untouched gate keeps its heading too, and is pinned', Math.abs(a.yaw - 0.3) < 1e-9 && Math.abs(b.yaw - 1.2) < 1e-9 && a.yawOverridden && b.yawOverridden,
    `${a.yaw.toFixed(3)}, ${b.yaw.toFixed(3)}`);
  const back = normalize(JSON.parse(JSON.stringify(toPlain(doc)))).doc;
  check('the order comes back from a save in the same order', back.mode === 'freestyle'
    && back.sequence.map((s) => s.elementId).join() === doc.sequence.map((s) => s.elementId).join());
}

console.log('\n2. race');
{
  const none = mapWith({ gates: LOOP, order: false });
  seatDocument(none);
  check('a map with no order has no race', mapRaceOf(none) === null);
  const flagsOnly = mapWith({ flags: LOOP });
  seatDocument(flagsOnly);
  check('a map whose order is flags alone has no race (nothing to start a clock on)', mapRaceOf(flagsOnly) === null);

  const doc = mapWith({ gates: LOOP });
  const { placed } = seatDocument(doc);
  const race = mapRaceOf(doc, placed.spawn);
  check('a map with an order has a race', race !== null);
  check('four gates, in the order given', race.gates.length === 4
    && race.gates.map((g) => g.elementId).join() === doc.sequence.map((s) => s.elementId).join()
    && race.gates.every((g, i) => g.flyOrder === i));
  const el = elementById(doc, race.gates[0].elementId);
  const own = ELEMENTS.gate.dims;
  check('scored through the hole the map stands up, not the field\'s larger build',
    Math.abs(race.gates[0].aperture.clearW - (el.dims.clearW ?? own.clearW)) < 1e-6
    && Math.abs(race.gates[0].aperture.clearH - (el.dims.clearH ?? own.clearH)) < 1e-6,
    `${race.gates[0].aperture.clearW.toFixed(3)} by ${race.gates[0].aperture.clearH.toFixed(3)} m`);
  check('at the gate\'s own place in the world', Math.abs(race.gates[0].position.x - (LOOP[0].x - 80)) < 1e-6
    && Math.abs(race.gates[0].position.z - -(LOOP[0].y - 80)) < 1e-6);
  check('a five inch race, not a whoop room\'s', race.trackClass === 'full' && new YardRace(race).race.micro === false);
  check('a racing line round it for the flight line', race.line.length > 20 && race.course.stations.every((s) => Number.isFinite(s.lineS)));
  check('the shell\'s ask zone is not a map\'s', race.ask === null);

  /* A gate on a container's roof is scored on the roof. */
  const roofed = mapWith({ gates: LOOP });
  const box = createElement(roofed, 'containers', { x: 98, y: 62 }, 0);
  box.dims.stack = 1;
  roofed.elements.push(box);
  const top = roofed.elements.find((e) => e.id === roofed.sequence[1].elementId);
  top.position.z = 2.6;
  const seated = seatDocument(roofed);
  const r2 = mapRaceOf(roofed, seated.placed.spawn);
  check('a gate on a roof is scored on the roof', r2 && r2.gates[1].position.y > 2, `${r2 ? r2.gates[1].position.y.toFixed(2) : '-'} m`);
}

console.log('\n3. laps');
{
  const doc = mapWith({ gates: LOOP });
  const { placed } = seatDocument(doc);
  const race = mapRaceOf(doc, placed.spawn);
  const yr = new YardRace(race);
  yr.setRecordKey('check');
  /* From the start gate's knot, round three times. */
  const run = [];
  for (let k = 0; k < 3; k += 1) {
    run.push(...race.line);
  }
  run.push(race.line[0], race.line[1]);
  const out = fly(yr, run, 0.02);
  const want = [];
  for (let k = 0; k < 3; k += 1) {
    want.push(0, 1, 2, 3);
  }
  want.push(0);
  check('the line flown from the start passes every gate in order, three times', out.passed.join() === want.join(), out.passed.join());
  check('a lap counted each time round', out.laps === 3, `${out.laps}`);
  check('timed from the start gate', yr.started);
  const away = { x: race.centre.x + race.leaveR + 5, y: 3, z: race.centre.z };
  const gone = fly(yr, [out.at, away], 0.02, out.ms);
  check(`flying ${LEAVE_M} m past the track puts it back to the start`, gone.left === 1 && yr.race.next === 0 && !yr.started);
}

console.log('\n4. cats');
{
  const def = ELEMENTS.cat;
  check('the cat is a piece of a map\'s palette, under Nature', def && def.group === 'freestyle' && def.propGroup === 'nature' && def.kind === KIND.STRUCTURE);
  check('a cat is nothing solid', partsOf({ type: 'cat', dims: { size: 2, roam: 15 } }).every((p) => p.solid === false));
  const doc = mapWith({ cats: [{ x: 70, y: 70 }, { x: 80, y: 70 }, { x: 90, y: 70 }, { x: 100, y: 70 }] });
  const placed = seatDocument(doc).placed;
  const items = placed.items.filter((it) => it.el.type === 'cat');
  check('every cat placed, on the ground', items.length === 4 && items.every((it) => it.y === 0));
  const warned = freestyleReport(doc).warnings.filter((w) => w.code === 'fs-cats');
  check(`the builder names the one past ${MAX_CATS}`, warned.length === 1 && warned[0].elementId === items[3].el.id);
  const solidsBefore = seatDocument(mapWith({})).placed.solids.length;
  check('a cat adds nothing to the map\'s solids', placed.solids.length === solidsBefore);
}

console.log('\n5. hunt');
{
  const doc = mapWith({ gates: LOOP, cats: [{ x: 80, y: 66 }] });
  const { placed } = seatDocument(doc);
  const race = mapRaceOf(doc, placed.spawn);
  const solids = new Colliders();
  addSolids(solids, placed.solids);
  solids.build();
  const item = placed.items.find((it) => it.el.type === 'cat');
  const track = mapCatTrack(item, race);
  const life = makeCatLife({ track, solids, parts: null, starts: [placed.spawn], seed: 7 });
  const c = life.controls;
  const S = track.scale;
  const R = CRAFT_WORLD_R;
  const keep = R + KEEP * S;
  check('its ground is its Roam each way of it', Math.abs(track.box.x1 - track.box.x0 - 2 * item.el.dims.roam) < 1e-9);
  /* A five inch: hovers near the cat a while, then flies the race round. */
  const line = race.line;
  let nan = 0;
  let nearest = Infinity;
  let off = 0;
  let hunted = 0;
  const seen = new Set();
  const t1 = 20;
  const t2 = 60;
  const lap = line.length;
  let frames = 0;
  for (let t = 0; t < t2; t += 1 / 60) {
    let craft;
    if (t < t1) {
      /* Low and slow over the cat's ground, wandering. */
      craft = { x: item.x + 4 * Math.sin(t * 0.4), y: 1.2 + 0.4 * Math.sin(t), z: item.z + 3 * Math.cos(t * 0.3) };
    } else {
      const k = Math.floor((t - t1) * 25) % lap;
      craft = { ...line[k] };
    }
    const eye = { x: craft.x, y: craft.y, z: craft.z, fx: 0, fy: 0, fz: -1 };
    life.frame(1 / 60, craft, R, eye, true);
    frames += 1;
    if (!(c.x === c.x && c.z === c.z && c.yaw === c.yaw)) {
      nan += 1;
    }
    const doing = DOING[life.mind.doing()];
    seen.add(doing);
    if (doing !== 'rest' && doing !== 'idle' && doing !== 'sleep') {
      hunted += 1;
    }
    const lawn = life.lawn;
    if (c.x < lawn.x0 || c.z < lawn.z0 || c.x > lawn.x0 + lawn.cols * CELL || c.z > lawn.z0 + lawn.rows * CELL) {
      off += 1;
    }
    const P = life.rig.probes;
    for (let k = 0; k < P.length; k += 4) {
      const d = Math.hypot(P[k] - craft.x, P[k + 1] - craft.y, P[k + 2] - craft.z) - P[k + 3];
      if (d < nearest) {
        nearest = d;
      }
    }
  }
  check('nothing in the cat is ever NaN', nan === 0, `${frames} frames`);
  check('it stays on its own ground', off === 0);
  check('it hunts the quad', hunted > frames * 0.2, `${[...seen].join(', ')}`);
  check('never nearer the quad than KEEP', nearest >= KEEP * S - R - 1e-3, `nearest ball ${nearest.toFixed(3)} m past the quad's centre; kept off by ${keep.toFixed(3)}`);
}

/*
 * 6. browser  (--browser) the real shell on the built map, seeded with the
 *             loop and a cat: the race is timed, one glow stands in the next
 *             gate and the flight line is drawn, a pass moves both on, and
 *             the cat is in the yard with no page error.
 */
if (process.argv.includes('--browser')) {
  console.log('\n6. browser');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const { openPage } = await import(join(root, 'tests/lib/page.js'));
  const doc = toPlain(mapWith({ gates: LOOP, cats: [{ x: 80, y: 80 }] }));
  const seed = [`try {
    localStorage.setItem('webfpv.trackbuilder.autosave.freestyle.v1', ${JSON.stringify(JSON.stringify(doc))});
    const s = JSON.parse(localStorage.getItem('webfpv.settings.v3') || '{}');
    s.map = 'built'; s.graphics = 'low'; s.graphicsAuto = false; s.airframeAsked = true; s.airframe = '5inch';
    localStorage.setItem('webfpv.settings.v3', JSON.stringify(s));
    localStorage.setItem('webfpv.airhint.v2', '1');
    localStorage.setItem('webfpv.flightlinehint.v1', '1');
  } catch (e) {}`];
  const page = await openPage({ root, width: 1280, height: 720, url: '/index.html?map=built', seed });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    const ev = (body) => page.evaluate(`(async()=>{${body}})()`);
    await page.until('!!window.__shellReady', 120000);
    await ev("const ui = window.__ui; ui.firstRun = false; ui.craftGate = false; ui.onAction('fly', ui.settings); return 1;");
    await page.until('(() => { const m = window.__map && window.__map(); return !!(m && m.ready); })()', 120000);
    await sleep(2500);
    const look = `const y = window.__yard(); const sc = window.__mapScene();
      const g = sc.getObjectByName('map race glow'); const f = sc.getObjectByName('flight-line');
      return JSON.stringify({ y, glow: g ? { vis: g.visible, x: g.matrix.elements[12], z: g.matrix.elements[14] } : null,
        line: f ? f.visible : null, cat: !!window.__yardCat(), fl: window.__flightLine() });`;
    let s = JSON.parse(await ev(look));
    check('browser: the map\'s race is timed', s.y && s.y.gates.length === 4, s.y ? s.y.id : 'no race');
    check('browser: the glow stands in the first gate', s.glow && s.glow.vis && Math.hypot(s.glow.x - s.y.gates[0].x, s.glow.z - s.y.gates[0].z) < 1, JSON.stringify(s.glow));
    check('browser: the flight line is drawn', s.line === true);
    check('browser: the cat is in the map', s.cat);
    /* Through each gate in order, along its travel axis, by teleport: the
     * pass is scored on the segment from the place before to the place after. */
    for (let k = 0; k < 4; k += 1) {
      const g = s.y.gates[k];
      const tx = -Math.sin(g.heading);
      const tz = -Math.cos(g.heading);
      const cy = g.y + g.centreY;
      await ev(`window.__placeCraft(${g.x + 2 * tx}, ${cy}, ${g.z + 2 * tz}, ${g.x - 2 * tx}, ${cy}, ${g.z - 2 * tz}); return 1;`);
      await page.until(`window.__yard().next === ${(k + 1) % 4} || window.__yard().laps.length > 0`, 15000).catch(() => {});
      s = JSON.parse(await ev(look));
      const n = s.y.gates[(k + 1) % 4];
      check(`browser: through gate ${k + 1}, the race wants the next`, s.y.next === (k + 1) % 4, `next ${s.y.next}`);
      check(`browser: through gate ${k + 1}, the glow moved on`, s.glow.vis && Math.hypot(s.glow.x - n.x, s.glow.z - n.z) < 1, JSON.stringify(s.glow));
    }
    /* The board is not served here: its beacons failing is not this page's fault. */
    const errs = page.errors.filter((e) => !/^network: .*\/api\//.test(e));
    check('browser: no page error', errs.length === 0, errs[0]);
    if (process.env.MAPGATE_SHOT) {
      const { writeFile } = await import('node:fs/promises');
      const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
      await writeFile(process.env.MAPGATE_SHOT, Buffer.from(data, 'base64'));
    }
  } finally {
    await page.close();
  }
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
