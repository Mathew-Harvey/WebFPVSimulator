/*
 * sunworld-check.js: the shadows that are drawn once and kept stay right.
 *
 * src/render/sunworld.js draws the shadows of everything that never moves
 * into maps of their own and leaves them there. What that could get wrong
 * and no other check would see:
 *
 *   - Hibari Yard's one map drawn again while the pilot flies, which is the
 *     cost it was written to take away, or not drawn at all;
 *   - a street of the town flown through with a frame that draws a lot of the
 *     next map at once (a hitch), or a map swapped in that does not match the
 *     one it replaces, so shadows jump;
 *   - a graphics context lost and given back, which blanks both maps: every
 *     shadow gone, or everything in shadow, for the rest of the session;
 *   - a map without the sun keeping a shader of one that has it;
 *   - Low given shadows or an order of drawing that cost it a frame's time it
 *     did not pay before (the owner, 2026-12-22: Low and Medium take no hit).
 *
 * Usage: node scripts/sunworld-check.js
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

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
function check(name, ok, detail) {
  if (!ok) {
    failed += 1;
  }
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail !== undefined ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
}

async function open(map, graphics) {
  const seed = [`try{localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, JSON.stringify({
    graphics: '${graphics}', graphicsAuto: false, map: '${map}', airframeAsked: true }));}catch(e){}`];
  const page = await openPage({ root: ROOT, width: 480, height: 270, url: `/index.html?map=${map}&graphics=${graphics}`, seed });
  const ev = async (expr) => {
    const res = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{
        const frames = async (n) => { const f = __boot().frames; while (__boot().frames < f + n) { await new Promise((r) => setTimeout(r, 4)); } };
        const kept = () => __map().keptShadow;
        ${expr}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 900));
    }
    return res.result.value;
  };
  await page.until('window.__shellReady === true', 180000);
  await ev(`const u = window.__ui; u.firstRun = false; u.craftGate = false; u.mode = 'freestyle'; u.show('title'); u.act('fly'); return 1;`);
  await page.sleep(500);
  return { page, ev, errors: () => page.errors.filter((e) => !/3100|ERR_CONNECTION|CONTEXT_LOST|context lost/i.test(e)) };
}

/* How bright the picture is on a coarse grid, for "is this the same
 * picture". The petals and the clock move, so it is a grid of averages and
 * not of pixels. */
const GRID = `const grid = () => { const c = document.getElementById('view'); const d = document.createElement('canvas'); d.width = 48; d.height = 27;
  return new Promise((r) => requestAnimationFrame(() => { const x = d.getContext('2d'); x.drawImage(c, 0, 0, 48, 27);
    const a = x.getImageData(0, 0, 48, 27).data; const o = []; for (let i = 0; i < a.length; i += 4) { o.push(a[i] + a[i + 1] + a[i + 2]); } r(o); })); };`;

async function yard(graphics) {
  console.log(`\nHibari Yard on ${graphics}`);
  const { page, ev, errors } = await open('built', graphics);
  try {
    const a = await ev('await frames(2); return kept();');
    check('one map of the whole plot, drawn while it loads', a && a.maps === 1 && a.fills === 1 && a.casters > 0, a);
    const b = await ev('for (let i = 0; i < 12; i += 1) { __setCam(-40 + i * 7, 4, 10, 0, 3, 0); await frames(1); } return kept();');
    check('and not drawn again however far the pilot flies', b.fills === 1 && b.draws === a.draws, { fills: b.fills, draws: b.draws });
    const casting = await ev(`let n = 0; __mapScene().traverse((o) => { if (o.isMesh && o.castShadow && o.userData.shadowProxy) { n += 1; } }); return n;`);
    check('nothing in it is drawn by the frame\'s own shadow pass too', casting === 0, casting);
    await ev(`const c = document.getElementById('view'); const gl = c.getContext('webgl2'); const x = gl.getExtension('WEBGL_lose_context');
      x.loseContext(); await new Promise((r) => setTimeout(r, 300)); x.restoreContext(); await new Promise((r) => setTimeout(r, 1500)); await frames(3); return 1;`);
    const c = await ev('return kept();');
    check('a graphics context lost and given back has it drawn again, once', c.fills === 2, { fills: c.fills });
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

async function town() {
  console.log('\nThe town on high');
  const { page, ev, errors } = await open('city', 'high');
  try {
    const r = await ev(`${GRID}
      const at = (i) => __setCam(0, 3, 24 - i * 0.6, 0, 2.8, 4 - i * 0.6);
      at(0); await frames(3); const from = kept();
      let most = 0; let busy = 0; const N = 70;
      for (let i = 1; i <= N; i += 1) { at(i); await frames(1); const k = kept(); most = Math.max(most, k.frameDraws); busy += k.frameDraws > 0 ? 1 : 0; }
      const to = kept();
      await frames(2); const rolled = await grid(); await frames(1); const again = await grid();
      __setCam(200, 3, 0, 200, 3, 20); await frames(2); at(N); await frames(3); const whole = await grid();
      const far = (p, q) => p.reduce((n, v, i) => n + (Math.abs(v - q[i]) > 90 ? 1 : 0), 0) / p.length;
      return { from, to, most, busy, still: far(rolled, again), swap: far(rolled, whole),
        light: Math.round(whole.reduce((n, v) => n + v, 0) / whole.length / 3) };`);
    check('two maps, handed over as the street goes by', r.to.maps === 2 && r.to.swaps - r.from.swaps >= 2, { swaps: r.to.swaps - r.from.swaps });
    /* The pass this replaced drew 84 every frame here. */
    check('no frame of it draws more than a few casters', r.most > 0 && r.most <= 16, { most: r.most, frames: r.busy });
    check('a map reached by flying is the map drawn there whole', r.light > 40 && r.swap <= r.still + 0.03,
      { swap: r.swap, still: r.still, light: r.light });
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

/* Measured on 2026-12-22: these shadows made Low about a tenth slower, and
 * the near first order had it change material a fifth more often. */
async function plain(map, graphics) {
  console.log(`\n${map} on ${graphics}: no more than it did`);
  const { page, ev, errors } = await open(map, graphics);
  try {
    const r = await ev(`await frames(2); let lights = 0; __mapScene().traverse((o) => { lights += o.isDirectionalLight ? 1 : 0; });
      let reads = 0; __mapScene().traverse((o) => { const m = o.material; if (m && m.isMeshToonMaterial && /\\|sun/.test(m.customProgramCacheKey())) { reads += 1; } });
      return { kept: kept() ?? null, order: __map().nearBands, lights, sunlit: reads };`);
    if (graphics === 'low') {
      check('the one sun, and no shadow map kept', r.kept === null && r.lights === 1 && r.sunlit > 0, r);
    } else {
      check('the one sun, and its shadows kept', r.kept !== null && r.lights === 1 && r.sunlit > 0, r);
    }
    check('and three\'s own order of drawing', r.order === false, r.order);
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

async function other() {
  console.log('\nA map that has none of it (Ekimae on high)');
  const { page, ev, errors } = await open('ekimae', 'high');
  try {
    const r = await ev(`await frames(2); const S = __mapScene(); let lights = 0; S.traverse((o) => { lights += o.isDirectionalLight ? 1 : 0; });
      let sun = 0; let toon = 0; S.traverse((o) => { const m = o.material; if (m && m.isMeshToonMaterial) { toon += 1; sun += m.customProgramCacheKey().includes('|sun') ? 1 : 0; } });
      return { lights, toon, sun, kept: kept() ?? null };`);
    check('its lights and its shaders are its own', r.lights === 3 && r.toon > 0 && r.sun === 0 && r.kept === null, r);
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

const runs = [...await Promise.allSettled([yard('high'), yard('medium'), town(), other()]),
  ...await Promise.allSettled([plain('built', 'low'), plain('city', 'low'), plain('city', 'medium')])];
for (const r of runs) {
  if (r.status === 'rejected') {
    check('ran', false, String(r.reason && r.reason.message).slice(0, 400));
  }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
