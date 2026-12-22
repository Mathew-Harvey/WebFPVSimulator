/*
 * flightline-check.js: the flight line of a race track (src/render/flightline.js)
 * and its one time card hold their contract.
 *
 * In Node, for every full class course shipped in tracks/json, and for every
 * board document in a folder named by FLIGHTLINE_BOARD (a scratch copy of
 * {board}/api/tracks/{id}/document, never committed):
 *   the course has a line of at least two points (a board track the builder
 *   plans no line for at all is listed, not failed);
 *   every station has an arc length on it (lineS), finite, inside the lap,
 *   and never behind the station before it in the order.
 * A station with no lineS is a track that would get no line at all, which
 * is the failure that matters: createFlightLine returns null for it.
 *
 * With --browser, in the real shell on one shipped track:
 *   the line is on by default, one mesh on layer 1, shown on the ground;
 *   for every target the race can hold, the stretch on show starts at or
 *   before the gate just flown and reaches the gate after the next;
 *   the card is up on the ground, a takeoff before it could be read puts it
 *   away without remembering it, Got it retires it and remembers it, and a
 *   page that has seen it never shows it again;
 *   Turn it off turns the setting and the line off and retires the card;
 *   no page error.
 *
 * Usage: npm run check:flightline  (add -- --browser for the shell half)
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

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../src/trackbuilder/model.js';
import { courseFromDocument } from '../src/game/trackdoc.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

let fails = 0;
let passes = 0;
function check(name, ok, extra) {
  if (ok) {
    passes += 1;
    return;
  }
  fails += 1;
  console.log(`  FAIL  ${name}${extra === undefined ? '' : `  ${extra}`}`);
}

const noLine = [];
function lineOf(course, name, shipped) {
  const has = Array.isArray(course.line) && course.line.length >= 2;
  if (!shipped && !has) {
    /* A board track the builder plans no line for at all (two flags on one
     * spot, say) gets no flight line and no card, which is right: there is
     * no way round to show. Listed, not failed. */
    noLine.push(name);
    return;
  }
  check(`${name}: has a line`, has);
  let lap = 0;
  for (let i = 1; i < (course.line || []).length; i += 1) {
    const a = course.line[i - 1];
    const b = course.line[i];
    lap += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  let before = -Infinity;
  course.stations.forEach((st, i) => {
    const s = st.lineS;
    check(`${name}: station ${i} has lineS`, Number.isFinite(s), String(s));
    check(`${name}: station ${i} inside the lap`, s >= 0 && s <= lap + 1e-6, `${s} of ${lap}`);
    check(`${name}: station ${i} not behind the one before`, s >= before - 1e-6, `${s} after ${before}`);
    before = s;
  });
}

let courses = 0;
const dirs = [join(root, 'tracks/json')];
if (process.env.FLIGHTLINE_BOARD) {
  dirs.push(process.env.FLIGHTLINE_BOARD);
}
for (const dir of dirs) {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    let raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    if (raw && raw.document) {
      raw = raw.document;
    }
    const doc = normalize(raw).doc;
    const course = courseFromDocument(doc);
    if (!course || course.trackClass === 'micro' || !course.stations.length) {
      continue;
    }
    courses += 1;
    lineOf(course, file, dir === dirs[0]);
  }
}
console.log(`node: ${courses} full class courses${noLine.length ? `, ${noLine.length} with no line planned (${noLine.join(', ')})` : ''}`);

if (process.argv.includes('--browser')) {
  const { openPage } = await import(join(root, 'tests/lib/page.js'));
  const trackFile = readdirSync(join(root, 'tracks/json')).filter((f) => f.startsWith('trk-')).sort()[0];
  const course = readFileSync(join(root, 'tracks/json', trackFile), 'utf8');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function boot(extraSeed) {
    const seed = [`try {
      localStorage.setItem('webfpv.trackbuilder.autosave.v1', JSON.stringify(${course}));
      const s = JSON.parse(localStorage.getItem('webfpv.settings.v3') || '{}');
      s.map = 'custom'; s.graphics = 'low'; s.graphicsAuto = false; s.airframeAsked = true; s.airframe = '5inch';
      localStorage.setItem('webfpv.settings.v3', JSON.stringify(s));
      localStorage.setItem('webfpv.airhint.v2', '1');
      ${extraSeed || ''}
    } catch (e) {}`];
    const page = await openPage({ root, width: 1280, height: 720, url: '/index.html?map=custom', seed });
    const errors = [];
    if (page.cdp.on) {
      page.cdp.on('Runtime.exceptionThrown', (e) => errors.push(JSON.stringify(e).slice(0, 300)));
    }
    const ev = async (expr) => {
      const r = await page.cdp.send('Runtime.evaluate', {
        expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true,
      }, page.sessionId);
      if (r.exceptionDetails) {
        throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600));
      }
      return r.result.value;
    };
    for (let i = 0; i < 240 && !(await ev('return !!window.__shellReady')); i += 1) {
      await sleep(500);
    }
    await ev("const ui = window.__ui; ui.firstRun = false; ui.craftGate = false; ui.onAction('fly', ui.settings); return 1;");
    for (let i = 0; i < 120 && !(await ev('const m = window.__map && window.__map(); return !!(m && m.ready)')); i += 1) {
      await sleep(500);
    }
    await sleep(2500);
    return { page, ev, errors };
  }

  const cardJs = "const c = document.querySelector('.osd-fl-hint'); return JSON.stringify({ up: Boolean(c && !c.hidden), seen: localStorage.getItem('webfpv.flightlinehint.v1'), on: window.__ui.settings.flightLine, mesh: (() => { const o = window.__mapScene().getObjectByName('flight-line'); return o ? { vis: o.visible, layer: o.layers.mask } : null; })() });";

  /* 1. On by default, one mesh, the stretch, the card and Got it. */
  {
    const { page, ev, errors } = await boot();
    try {
      let c = JSON.parse(await ev(cardJs));
      check('browser: the setting is on by default', c.on === true);
      check('browser: one flight line mesh, shown, on layer 1 alone', c.mesh && c.mesh.vis && c.mesh.layer === 2, JSON.stringify(c.mesh));
      check('browser: the card is up on the ground', c.up);
      const r = JSON.parse(await ev(`
        const out = [];
        const n = window.__race().gates.length;
        for (let k = 0; k < n; k += 1) {
          window.__setRaceNext(k);
          const st = window.__flightLine();
          out.push({ k, at: st.at, prev: st.prev, after: st.after, from: st.from, len: st.len, lap: st.lapS,
            sPrev: st.stationS[st.prev], sAt: st.stationS[st.at], sAfter: st.stationS[st.after], shown: st.shown });
        }
        window.__setRaceNext(0);
        return JSON.stringify(out);`));
      const S = r.length;
      for (const w of r) {
        check(`browser: target ${w.k} shown`, w.shown);
        check(`browser: target ${w.k} is its station`, w.at === w.k, `${w.at}`);
        check(`browser: target ${w.k} stretch from the gate just flown`, w.prev === (w.at - 1 + S) % S && w.from <= w.sPrev + 1e-6, JSON.stringify(w));
        let a = w.sAfter;
        while (a < w.from) {
          a += w.lap;
        }
        check(`browser: target ${w.k} stretch reaches the gate after the next`, a <= w.from + w.len + 1e-6, JSON.stringify(w));
        let t = w.sAt;
        while (t < w.from) {
          t += w.lap;
        }
        check(`browser: target ${w.k} stretch holds the next gate`, t <= w.from + w.len + 1e-6);
        check(`browser: target ${w.k} stretch shorter than a lap on a lap of more than three gates`, S <= 3 || w.len < w.lap, JSON.stringify(w));
      }
      /* A takeoff a moment after the card went up: put away, not remembered. */
      /* Each call and its read in one evaluation, so the frame loop, which
       * calls the same method on the ground every frame, cannot come between. */
      c = JSON.parse(await ev(`window.__ui.setFlightLineCard(true, true); ${cardJs}`));
      check('browser: an early takeoff puts the card away', !c.up);
      check('browser: an early takeoff does not remember it', c.seen == null);
      c = JSON.parse(await ev(`window.__ui.setFlightLineCard(true, false); ${cardJs}`));
      check('browser: back on the ground, the card is up again', c.up);
      /* A takeoff after it had time to be read retires it. */
      c = JSON.parse(await ev(`window.__ui.flCard.upAt -= 5000; window.__ui.setFlightLineCard(true, true); ${cardJs}`));
      check('browser: a takeoff after reading time retires and remembers it', !c.up && c.seen === '1');
      check('browser: the line stays on', c.on === true && c.mesh.vis);
      check('browser: no page error', errors.length === 0, errors[0]);
    } finally {
      await page.close?.();
    }
  }

  /* 2. A browser that has seen it is never shown it again. */
  {
    const { page, ev, errors } = await boot("localStorage.setItem('webfpv.flightlinehint.v1', '1');");
    try {
      const c = JSON.parse(await ev(cardJs));
      check('browser: seen before, no card', !c.up);
      check('browser: seen before, the line is still on', c.on === true && c.mesh && c.mesh.vis);
      check('browser: no page error (seen)', errors.length === 0, errors[0]);
    } finally {
      await page.close?.();
    }
  }

  /* 3. Turn it off. */
  {
    const { page, ev, errors } = await boot();
    try {
      await ev("[...document.querySelectorAll('.osd-fl-hint button')].find((b) => /off/i.test(b.textContent)).click(); return 1;");
      await sleep(500);
      const c = JSON.parse(await ev(cardJs));
      const stored = await ev("return JSON.parse(localStorage.getItem('webfpv.settings.v3')).flightLine;");
      check('browser: Turn it off retires the card', !c.up && c.seen === '1');
      check('browser: Turn it off turns the setting off and stores it', c.on === false && stored === false);
      check('browser: Turn it off hides the line', c.mesh && !c.mesh.vis);
      check('browser: no page error (off)', errors.length === 0, errors[0]);
    } finally {
      await page.close?.();
    }
  }
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
