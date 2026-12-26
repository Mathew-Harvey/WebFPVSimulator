/*
 * earth-fly-check.js: flying a place on Earth, with no line to it.
 *
 * The whole game and the real builder of the streets, over a made up world:
 * a town without end on hills hundreds of metres high (earthStandIn,
 * tests/lib/earthstand.js). What it holds: a start stands on its own ground;
 * the ground under a craft kilometres off is the ground there; Restart from
 * there puts the craft back at the start's own height, with its streets
 * drawn again; a crash on a hillside far away is set down near it and never
 * sent home; streets that failed come once the line is back; a start with no
 * line goes back to the globe with the place still on it; a pilot's map
 * stands its gates and its cat on the hill, and says why when the streets do
 * not come; and Low and High pilots are in the same world.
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
import { LAND, earthStandIn, layer } from '../tests/lib/earthstand.js';
import { SETTINGS_KEY, seatAirframe } from '../src/ui/ui.js';
import { airframeById } from '../configs/airframes.js';
import { createElement, createTrack, normalize, toPlain } from '../src/trackbuilder/model.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const say = (ok, what, got) => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${ok || got === undefined ? '' : `: ${JSON.stringify(got)}`}`);
  failed += ok ? 0 : 1;
};

/* THE TOWN: streets a hundred and fifty metres apart from one side of the
 * tile to the other, so they run on into the next, and a house every so
 * often along them. */
const houses = [];
const streets = [];
for (let k = 0; k < 10; k += 1) {
  const at = 200 + k * 410;
  streets.push({ type: 2, tags: { class: 'minor' }, lines: [[[0, at], [4096, at]]] }, { type: 2, tags: { class: 'minor' }, lines: [[[at, 0], [at, 4096]]] });
  for (let i = 0; i < 20; i += 1) {
    const x = 250 + i * 195;
    houses.push({ type: 3, tags: { render_height: 6 + (i % 4) * 3 }, lines: [[[x, at + 40], [x + 36, at + 40], [x + 36, at + 70], [x, at + 70]]] });
  }
}
const TOWN = new Uint8Array([...layer('building', houses), ...layer('transportation', streets)]);
/* and as the second streets write it (src/maps/earth/sources.js) */
const TOWN_TOO = new Uint8Array([
  ...layer('buildings', houses.map((f) => ({ ...f, tags: { height: f.tags.render_height } }))),
  ...layer('streets', streets.map((f) => ({ ...f, tags: { kind: 'residential' } }))),
]);

/* A pilot's map there: a race of four gates, pads and a cat. */
const AT = [48.2, 16.37];
const doc = createTrack('Hill race', 'full', 'freestyle');
doc.field.width = 240;
doc.field.depth = 240;
doc.place = { lat: AT[0], lon: AT[1], turn: 0, name: 'Wien' };
const put = (type, x, y) => {
  const e = createElement(doc, type, { x: 120 + x, y: 120 + y, z: 0 }, 0);
  doc.elements.push(e);
  return e;
};
doc.elements = [];
put('startPads', -26, 1);
const gates = [put('gate', -10, 3), put('gate', 18, 3), put('gate', 60, 1), put('gate', -60, -2)];
put('cat', 5, 8);
doc.sequence = gates.map((e, i) => ({ id: `sq-${i + 1}`, elementId: e.id, aperture: 0 }));
const map = JSON.stringify(toPlain(normalize(toPlain(doc)).doc));

const world = (0, eval)(LAND);
const yOf = (lat) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;
/* the made up land under a point of the game's world, over the start's */
const landAt = (turn, x, z) => {
  const [u, v] = [(AT[1] + 180) / 360, yOf(AT[0])];
  const a = (turn * Math.PI) / 180;
  const m = 40075016.686 * Math.cos((AT[0] * Math.PI) / 180);
  const tall = (px, py) => {
    const [e, n] = [px * Math.cos(a) - py * Math.sin(a), px * Math.sin(a) + py * Math.cos(a)];
    return world(u + e / m, v - n / m);
  };
  return tall(x, -z);
};

/* The town with a lake between its streets, and one of them running through
 * it on a bank. */
const LAKE = new Uint8Array([...TOWN, ...layer('water', [{ type: 3, tags: { class: 'lake' }, lines: [[[1100, 1060], [1800, 1060], [1800, 1400], [1100, 1400]]] }])]);

async function open(url, graphics = 'low', line = 'up', tile = TOWN) {
  const save = { ...seatAirframe({ airframe: '5inch', rates: airframeById('5inch').rates }, '5inch'), graphics, graphicsAuto: false, airframeAsked: true };
  const page = await openPage({ root: ROOT, width: 640, height: 360, url, seed: [
    `try { localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(JSON.stringify(save))}); localStorage.setItem('webfpv.trackbuilder.autosave.freestyle.v1', ${JSON.stringify(map)}); if (!sessionStorage.getItem('earth-line')) sessionStorage.setItem('earth-line', '${line}'); } catch (e) { /* none */ }`,
    earthStandIn(tile, tile === TOWN ? TOWN_TOO : tile),
  ] });
  page.ev = (s) => page.evaluate(s);
  page.key = (code) => page.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { code: '${code}', key: '${code.slice(3).toLowerCase()}' })); 1`);
  page.craft = () => page.ev("(() => { const c = window.__craftState(); return { x: c.worldX, y: c.worldY, z: c.worldZ, landed: c.landed, up: c.up.y, near: window.__ahead().near, ground: window.__ahead().height(c.worldX, c.worldZ, c.worldY + 0.3, c.worldY + 0.3, []) }; })()");
  page.fly = async () => {
    await page.until('window.__shellReady === true', 60000);
    await page.ev("(() => { const u = window.__ui; u.firstRun = false; u.craftGate = false; u.mode = 'freestyle'; u.show('title'); u.act('fly'); return 1; })()");
    await page.sleep(700);
  };
  page.faults = () => page.errors.filter((e) => !/ERR_|Failed to load resource|did not load|no line|the map service|127\.0\.0\.1:9/.test(String(e)));
  return page;
}
const PLACE = `/index.html?map=place&at=${AT.join()}&place=Wien&graphics=`;

async function flight() {
  const page = await open(`${PLACE}low`);
  await page.fly();
  const home = await page.craft();
  say(home.landed && Math.abs(home.y - home.ground) < 0.1, 'a start stands on its own ground', home);
  const spots = await page.ev("(() => { const s = window.__ahead(); return s.start.then((b) => ({ turn: b.turn, sea: b.sea, at: [[0, 0], [60, 30], [-90, 80], [110, -100]].map(([x, z]) => [x, z, s.floor(x, z)]) })); })()");
  const truly = (x, z) => landAt(spots.turn, x, z) - spots.sea;
  const off = spots.at.slice(1).map(([x, z, h]) => h - truly(x, z));
  say(off.every((d) => Math.abs(d) < 3), 'and the hills round it are the hills that are there', off);

  /* The drawing on every wall costs one read of a texture, and the steps of
   * light, worked out and not read, pay for it. */
  const reads = await page.ev(`(async () => {
    const p = window.__ahead().pages;
    const { gl } = p;
    const draw = p.draw;
    let prog = null;
    p.draw = function look(...a) { if (!a[3]) prog = gl.getParameter(gl.CURRENT_PROGRAM); return draw.apply(this, a); };
    for (let i = 0; i < 40 && !prog; i += 1) await new Promise((r) => setTimeout(r, 100));
    delete p.draw;
    const n = prog ? gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) : 0;
    return Array.from({ length: n }, (_, i) => gl.getActiveUniform(prog, i).name).filter((s) => /tile|map/i.test(s));
  })()`);
  say(reads.includes('uDrawnTile') && !reads.some((s) => /gradient/i.test(s)), 'every wall is drawn on, and pays for its drawing', reads);

  /* five kilometres off, where the land is another height */
  await page.ev('window.__placeCraft(3200, 900, 3600); 1');
  await page.sleep(1000);
  await page.until('window.__ahead().near === 0', 30000).catch(() => {});
  const far = await page.ev('[window.__ahead().floor(3200, 3600), window.__ahead().floor(0, 0)]');
  const true_ = truly(3200, 3600);
  say(Math.abs(far[0] - true_) < 6 && Math.abs(true_) > 60, 'five kilometres off, the ground is the ground there', [far[0], true_]);
  say(Math.abs(far[1] - spots.at[0][2]) < 0.01, 'and what the start stands on is still known', far[1]);
  await page.key('KeyR');
  await page.sleep(500);
  const back = await page.craft();
  say(back.landed && Math.hypot(back.x - home.x, back.y - home.y, back.z - home.z) < 0.2, 'Restart from there is at the start and at its height, not that of the land it left', [back, home]);
  await page.until('window.__ahead().near === 0', 30000).then(() => say(true, 'and its streets are drawn again'), async () => say(false, 'and its streets are drawn again', await page.craft()));

  /* a crash on the steepest hillside there is, a long way from the start */
  const steep = await page.ev(`(async () => {
    window.__placeCraft(2600, 700, 0);
    for (let i = 0; i < 100 && (i < 4 || window.__ahead().near); i += 1) await new Promise((r) => setTimeout(r, 200));
    const s = window.__ahead();
    let best = [0, 0, 0];
    for (let x = 2400; x < 2800; x += 7) for (let z = -200; z < 200; z += 9) {
      const k = Math.hypot(s.floor(x + 2, z) - s.floor(x - 2, z), s.floor(x, z + 2) - s.floor(x, z - 2)) / 4;
      if (k > best[2] && s.height(x, z, 1e5, 1e5, []) - s.floor(x, z) < 0.1) best = [x, z, k];
    }
    window.__placeCraft(best[0], s.floor(best[0], best[1]) + 5, best[1]);
    return best;
  })()`);
  await page.sleep(1500);
  await page.key('KeyX');
  await page.sleep(600);
  const down = await page.craft();
  say(steep[2] > 0.5, 'the hillside is steep', steep);
  say(down.landed && Math.hypot(down.x - steep[0], down.z - steep[1]) < 450, 'a crash on a hillside is set down near it, not at the start kilometres back', [down, steep]);
  say(down.up > 0.99 && down.y - down.ground > 0 && down.y - down.ground < 0.4, 'upright, and on the ground', down);

  /* the map's tiles fail for a while, in flight */
  await page.ev("window.__line = 'patchy'; window.__placeCraft(-5200, 900, 900); 1");
  await page.sleep(4000);
  const missed = await page.ev('[window.__ahead().stats.missed, window.__ahead().near]');
  await page.ev("window.__line = 'up'; 1");
  await page.until('window.__ahead().near === 0', 45000).catch(() => {});
  const mended = await page.ev('[window.__ahead().near, window.__ahead().floor(-5200, 900)]');
  say(missed[1] > 0 && mended[0] === 0 && Math.abs(mended[1] - truly(-5200, 900)) < 6, 'streets that failed come once the line is back', [missed, mended, truly(-5200, 900)]);
  say(!page.faults().length, 'no page threw', page.faults().slice(0, 3));
  await page.close();
}

async function placed() {
  const page = await open('/index.html?map=built&graphics=low');
  await page.fly();
  const got = await page.ev(`(() => {
    const y = window.__yard();
    const s = window.__ahead();
    const cat = window.__yardCat && window.__yardCat();
    const p = cat && cat.mesh.position;
    return { id: window.__map().id, gates: y.gates.map((g) => g.y - s.floor(g.x, g.z)), high: y.gates.map((g) => s.floor(g.x, g.z)), cat: p ? p.y - s.floor(p.x, p.z) : null };
  })()`);
  say(got.gates.length === 4 && got.gates.every((d) => Math.abs(d) < 0.2) && Math.max(...got.high) - Math.min(...got.high) > 0.3, "the gates of a pilot's map stand on the hill, each on its own ground", got);
  say(got.cat !== null && got.cat > -0.2 && got.cat < 1, 'and so does its cat', got.cat);
  const craft = await page.craft();
  say(craft.landed && Math.abs(craft.y - craft.ground) < 0.4, 'and the start pads', craft);
  say(!page.faults().length, 'no page threw', page.faults().slice(0, 3));
  await page.close();
}

/* The streets' first service and the hills' are down, busy or silent, and the
 * second of each is there: the same town on the same hills, soon. */
async function spare() {
  const started = async (line) => {
    const t0 = Date.now();
    const page = await open(`${PLACE}low`, 'low', line);
    await page.until('window.__shellReady === true', 60000);
    const took = Date.now() - t0;
    const got = await page.ev(`(async () => { const s = window.__ahead(); const b = await s.start; return { turn: b.turn, high: b.high, credit: document.querySelector('#earthCredit') && document.querySelector('#earthCredit').textContent, at: Array.from({ length: 30 }, (_, i) => { const [x, z] = [Math.cos(i) * i * 6, Math.sin(i) * i * 6]; return [x, z, s.floor(x, z)]; }) }; })()`);
    return { page, took, got };
  };
  const up = await started('up');
  say(!/VersaTiles|Terrain Tiles/.test(up.got.credit), 'with every service well the spare ones are not used', up.got.credit);
  /* and one that goes quiet in the middle of a flight */
  await up.page.fly();
  await up.page.ev("window.__line = 'hung'; 1");
  const far = await up.page.ev(`(async () => { const s = window.__ahead(); window.__placeCraft(4200, 700, 900); const t0 = performance.now(); let worst = 0; let last = t0; for (let i = 0; i < 300; i += 1) { await new Promise((f) => setTimeout(f, 50)); worst = Math.max(worst, performance.now() - last); last = performance.now(); if (i > 10 && !s.near) break; } return { near: s.near, ms: performance.now() - t0, worst, credit: document.querySelector('#earthCredit').textContent }; })()`);
  say(!far.near && far.ms < 14000 && /VersaTiles/.test(far.credit), 'services that go quiet in flight are flown on from, by the spare ones', far);
  await up.page.close();
  for (const line of ['blocked', 'busy', 'hung']) {
    const { page, took, got } = await started(line);
    const off = Math.max(...got.at.map(([x, z, y], i) => Math.abs(y - up.got.at[i][2])));
    say(got.turn === up.got.turn && got.high === up.got.high && off < 1.5, `first services ${line}: the same place comes from the spare ones`, { turn: got.turn, high: got.high, off });
    say(took < up.took + 9000, 'and soon', { took, well: up.took });
    say(/VersaTiles/.test(got.credit) && /Terrain Tiles/.test(got.credit), 'and they are credited on screen', got.credit);
    say(!page.faults().length, 'no page threw', page.faults().slice(0, 3));
    await page.close();
  }
}

/* Nobody answers at all: it is given up, and the pilot is back on the globe. */
async function silent() {
  const t0 = Date.now();
  const page = await open(`${PLACE}low&board=http://127.0.0.1:9`, 'low', 'silent');
  await page.until("location.pathname.endsWith('world.html') && Boolean(window.__world)", 60000).catch(() => {});
  const took = Date.now() - t0;
  await page.sleep(300);
  const note = await page.ev("document.querySelector('.note') && document.querySelector('.note').textContent");
  say(/did not load/.test(note) && took < 45000, 'a start nobody answers is given up and says so', { note, took });
  await page.close();
}

async function dead() {
  let page = await open(`${PLACE}low&board=http://127.0.0.1:9`, 'low', 'dead');
  await page.until("location.pathname.endsWith('world.html') && Boolean(window.__world)", 40000).catch(() => {});
  await page.sleep(300);
  const back = await page.ev("({ page: location.pathname, board: location.search.includes('board='), name: document.querySelector('#card h2') && document.querySelector('#card h2').getAttribute('aria-label'), note: document.querySelector('.note') && document.querySelector('.note').textContent, fly: document.querySelector('.fly') && !document.querySelector('.fly').hidden })");
  say(back.name === 'Wien' && back.fly && back.board && /did not load/.test(back.note), 'a start with no line is back on the globe, the place still picked, and says so', back);
  await page.close();
  page = await open('/index.html?map=built&graphics=low', 'low', 'dead');
  await page.until('window.__shellReady === true', 60000);
  await page.sleep(300);
  const said = await page.ev('document.body.innerText.replace(/\\s+/g, " ")');
  say(said.includes('The streets round this map could not be fetched. The track was loaded instead.'), "a pilot's map with no line says it was the streets", said.slice(-300));
  await page.close();
}

async function levels() {
  const ask = (graphics) => open(`${PLACE}${graphics}`, graphics).then(async (page) => {
    await page.until('window.__shellReady === true', 60000);
    const got = await page.ev(`(() => { const s = window.__ahead(); return s.start.then((b) => JSON.stringify([b.spawn, b.turn, Array.from({ length: 40 }, (_, i) => s.height(Math.cos(i) * i * 2.6, Math.sin(i) * i * 2.6, 1e5, 1e5, []).toFixed(2))])); })()`);
    await page.close();
    return got;
  });
  const low = await ask('low');
  const high = await ask('high');
  say(low === high, 'a slow computer and a fast one are in the same world, from the same start', [low, high]);
}

/* A quad splashes and sinks in Earth's water as on every other map, and a road
 * through the water is a road. */
const lakeFrom = () => {
  const [u, v] = [((AT[1] + 180) / 360) * 16384, yOf(AT[0]) * 16384];
  const m = (40075016.686 * Math.cos((AT[0] * Math.PI) / 180)) / 16384;
  return [(Math.floor(u) + 1265 / 4096 - u) * m, (v - Math.floor(v) - 1230 / 4096) * m];
};
async function water() {
  const page = await open(`${PLACE}low`, 'low', 'up', LAKE);
  await page.fly();
  const lake = await page.ev(`(async () => {
    const s = window.__ahead();
    const wet = (x, z) => window.__wetLevel(x, s.floor(x, z) + 2, z) > -1e6;
    const c = window.__craftState();
    const home = wet(c.worldX, c.worldZ);
    const a = (await s.start).turn * Math.PI / 180;
    const [e, n] = ${JSON.stringify(lakeFrom())};
    const [x, z] = [e * Math.cos(a) + n * Math.sin(a), e * Math.sin(a) - n * Math.cos(a)];
    window.__placeCraft(x, s.floor(x, z) + 40, z);
    for (let i = 0; i < 80 && (i < 8 || s.near); i += 1) await new Promise((f) => setTimeout(f, 100));
    let [on, all, dry] = [0, 0, null];
    for (let u = -130; u <= 130; u += 2) for (let v = -130; v <= 130; v += 2) {
      const [p, q] = [x + u, z + v];
      const is = wet(p, q);
      all += 1; on += is ? 1 : 0;
      if (!is && !dry && [[14, 0], [0, 14], [10, 10], [10, -10]].filter(([g, h]) => wet(p + g, q + h) && wet(p - g, q - h)).length > 1) dry = [p, q];
    }
    return { x, z, y: s.floor(x, z), dry, share: on / all, home, there: wet(x, z) };
  })()`);
  say(lake.there && !lake.home, 'the lake is water, and the street is not', lake);
  say(Boolean(lake.dry), 'and a street through the lake is dry', lake);
  if (lake.there) {
    await page.ev(`window.__placeCraft(${lake.x}, ${lake.y + 4}, ${lake.z}); 1`);
    const sunk = await page.until('window.__dunk() && window.__dunk().wet', 6000).then(() => true, () => false);
    say(sunk, 'a quad let go of over it goes in', await page.craft());
    const out = await page.until('!window.__dunk() && window.__craftState().landed', 15000).then(() => page.craft(), () => null);
    say(out && await page.ev(`window.__wetLevel(${out.x}, ${out.y}, ${out.z}) < -1e6`) && Math.hypot(out.x - lake.x, out.z - lake.z) < 300, 'and is put back on the shore, not at the start', out);
  }
  if (lake.dry) {
    await page.ev(`window.__placeCraft(${lake.dry[0]}, window.__ahead().floor(${lake.dry}) + 1.5, ${lake.dry[1]}); 1`);
    await page.sleep(2500);
    const down = await page.craft();
    say(!(await page.ev('Boolean(window.__dunk())')) && Math.abs(down.y - down.ground) < 0.4 && Math.hypot(down.x - lake.dry[0], down.z - lake.dry[1]) < 3, 'and one let go of over the street comes down on it', [down, lake.dry]);
  }
  say(!page.faults().length, 'no page threw', page.faults().slice(0, 3));
  await page.close();
}

const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const lane = async (list) => {
  for (const [name, run] of list) {
    if (!only.length || only.includes(name)) {
      try {
        await run();
      } catch (e) {
        say(false, `${name} stopped: ${String(e.message).slice(0, 300)}`);
      }
    }
  }
};
await Promise.all([lane([['flight', flight]]), lane([['water', water], ['silent', silent]]), lane([['placed', placed], ['levels', levels], ['dead', dead]]), lane([['spare', spare]])]);
console.log(failed ? `${failed} FAILED` : 'all pass');
process.exit(failed ? 1 : 0);
