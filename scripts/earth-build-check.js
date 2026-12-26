/*
 * earth-build-check.js: a map on Earth in the builder, used as a pilot uses
 * it: put there from the canvas, undone, moved, copied, replaced, taken off.
 *
 *   npm run check:earth-build
 *
 * One headless page. The streets are made up here, in place of the worker
 * that reads them, so nothing outside is asked and each answer comes when
 * the check says.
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

/* The worker that reads the streets, answering when it is told to. */
const STAND_IN = `(() => {
  const Real = window.Worker;
  window.__plans = [];
  window.Worker = function Worker(url, o) {
    if (!String(url).includes('maps/earth/builder.js')) return new Real(url, o);
    this.postMessage = ({ plan }) => { window.__plans.push({ plan, worker: this }); };
    this.terminate = () => { this.gone = true; };
  };
  window.__answer = (turn = 12.5, ok = true) => {
    const { plan, worker } = window.__plans.at(-1);
    if (worker.gone) return 'gone';
    worker.onmessage({ data: ok ? { planned: { turn: plan.turn === undefined ? turn : plan.turn, squares: [], houses: [{ home: true, p: [[-20, -20], [-8, -20], [-8, -8], [-20, -8]] }], ways: [{ w: 6, line: [[-100, 0], [100, 0]] }], paths: [], water: [] } } : { failed: 'no line' } });
    return 'said';
  };
})()`;

const page = await openPage({ root: ROOT, width: 1280, height: 760, url: '/src/trackbuilder/index.html?mode=freestyle', seed: [STAND_IN] });
const ev = (s) => page.evaluate(s);
const up = () => page.until('Boolean(window.trackBuilder && window.trackBuilder.view3d)', 40000);
const place = () => ev('window.trackBuilder.doc.place || null');
const press = (text) => ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === ${JSON.stringify(text)} && x.offsetParent); if (b) b.click(); return Boolean(b); })()`);

try {
  await up();
  await ev(`(async () => { const m = await import('/src/trackbuilder/model.js'); const a = window.trackBuilder; a.edit('x', (d) => { d.name = 'Mine'; for (const [x, y] of [[40, 40], [60, 52]]) d.elements.push(m.createElement(d, 'gate', { x, y, z: 0 }, 0)); }); return 1; })()`);
  const was = await ev('JSON.stringify(window.trackBuilder.doc.elements.map((e) => e.position))');
  say(await ev('window.__plans.length') === 0, 'a map that is not on Earth asks for no streets');
  await ev('window.trackBuilder.toGlobe(); 1');
  await page.until("location.pathname.endsWith('world.html') && Boolean(window.__world)", 40000);
  await ev("window.__world.stick({ lat: 48.2, lon: 16.37, name: 'Wien', where: 'Austria' }); 1");
  say(await ev("document.querySelector('.fly').hidden && document.querySelector('.build').textContent === 'Put my map here'"), 'the globe asks where the map goes, and offers nothing else');
  await ev("document.querySelector('.build').click(); 1");
  say(await ev("document.querySelector('.note').textContent.includes('everybody can see')"), 'and says who will see it first');
  await ev("document.querySelector('.build').click(); 1");
  await page.until("location.pathname.includes('trackbuilder')", 15000);
  await up();
  await page.until('Boolean(window.trackBuilder.doc.place)', 8000);
  const now = await ev("({ name: window.trackBuilder.doc.name, at: JSON.stringify(window.trackBuilder.doc.elements.map((e) => e.position)), left: location.search })");
  say(now.name === 'Mine' && now.at === was && !/at=|put=/.test(now.left), 'the same map comes back with its place, and every piece where it was', now);
  say((await place()).turn === undefined && await ev('window.__answer()') === 'said' && (await place()).turn === 12.5, 'the way the streets lie is kept when they come', await place());
  await ev("(async () => { const m = await import('/src/trackbuilder/model.js'); window.trackBuilder.edit('x', (d) => d.elements.push(m.createElement(d, 'gate', { x: 70, y: 70, z: 0 }, 0))); return 1; })()");
  await ev('window.trackBuilder.undo(); window.trackBuilder.undo(); 1');
  say(await place() === null && await ev('window.trackBuilder.earth.state') === 'none', 'Undo takes it off Earth again', await place());
  await ev('window.trackBuilder.redo(); 1');
  await ev('window.__answer(); 1');
  say((await place()).turn === 12.5, 'and Redo puts it back, lying the way it did', await place());
  /* the streets come late to a map that has gone */
  await ev('window.trackBuilder.doc.place = { lat: 1, lon: 1, name: "There" }; window.trackBuilder.refresh(); window.__late = window.__plans.at(-1); 1');
  await ev("(async () => { const m = await import('/src/trackbuilder/model.js'); window.trackBuilder.loadDocument(m.newMap ? m.newMap() : m.createTrack('New', 'full', 'freestyle'), 'New.'); return 1; })()");
  say(await ev('window.__late.worker.gone') === true && !(await place()) && await ev('window.trackBuilder.earth.state') === 'none', 'New while they are on their way leaves a plain plot');
  /* two maps of one spot that lie differently */
  await ev(`(() => { const a = window.trackBuilder; a.edit('p', (d) => { d.place = { lat: 2, lon: 2, turn: 30, name: 'A' }; }); window.__answer(); const n = window.__plans.length; a.edit('p', (d) => { d.place = { lat: 2, lon: 2, turn: 75, name: 'A' }; }); window.__two = window.__plans.length - n; return 1; })()`);
  say(await ev('window.__two') === 1, 'another map of the same spot is laid its own way round');
  await ev('window.__answer(0, false); 1');
  say(await ev('window.trackBuilder.earth.state') === 'failed' && await press('Fetch the streets again') && await ev('window.trackBuilder.earth.state') === 'waiting', 'streets that would not come can be asked for again');
  await ev('window.__answer(); 1');
  const file = await ev("(async () => { const m = await import('/src/trackbuilder/model.js'); const c = m.duplicateTrack(window.trackBuilder.doc); return m.toPlain(m.normalize(JSON.parse(JSON.stringify(m.toPlain(c)))).doc).place; })()");
  say(file.turn === 75 && file.lat === 2, 'a copy, and one out of a file, stand where it did', file);
  say(await press('Take it off Earth') && await place() === null && await press('Put it on Earth'), 'it comes off, and can go back');
} catch (e) {
  say(false, `the walk stopped: ${String(e.message).slice(0, 300)}`);
}
/* the last is this rig's own: a file asked for as the page was left, answered after */
const faults = page.errors.filter((e) => !/ERR_|Failed to load resource|3100|Invalid InterceptionId/.test(String(e)));
say(faults.length === 0, 'no page threw', faults.slice(0, 3));
await page.close();
console.log(failed ? `${failed} FAILED` : 'all pass');
process.exit(failed ? 1 : 0);
