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
 *   - the craft put down far away, which drew the whole of a map in the one
 *     frame, or a shadow missing until the rest of it is drawn;
 *   - a shader compiled while the pilot flies;
 *   - a graphics context lost and given back, which blanks both maps: every
 *     shadow gone, or everything in shadow, for the rest of the session;
 *   - a map without the sun keeping a shader of one that has it;
 *   - any of it reaching a pilot who has not switched New art style on (the
 *     owner, 2026-12-22: "put it on a toggle default to off"), or staying
 *     behind when they switch it back;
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

/* With New art style on, unless `more` says otherwise. */
async function open(map, graphics, more = {}) {
  const seed = [`try{localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, JSON.stringify({
    graphics: '${graphics}', graphicsAuto: false, map: '${map}', airframeAsked: true, newArt: true, ...${JSON.stringify(more)} }));}catch(e){}`];
  seed.push(`(()=>{ const P = WebGL2RenderingContext.prototype; const link = P.linkProgram; window.__links = 0;
    P.linkProgram = function linkProgram(...a) { window.__links += 1; return link.apply(this, a); }; })()`);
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
    const a = x.getImageData(0, 0, 48, 27).data; const o = []; for (let i = 0; i < a.length; i += 4) { o.push(a[i] + a[i + 1] + a[i + 2]); } r(o); })); };
  const fine = () => { const c = document.getElementById('view'); const d = document.createElement('canvas'); d.width = 240; d.height = 135;
    return new Promise((r) => requestAnimationFrame(() => { const x = d.getContext('2d'); x.drawImage(c, 0, 0, 240, 135);
      const a = x.getImageData(0, 0, 240, 135).data; const o = []; for (let i = 0; i < a.length; i += 4) { o.push(a[i] + a[i + 1] + a[i + 2]); } r(o); })); };
  const dark = (p, q) => +(p.reduce((n, v, i) => n + (Math.abs(v - q[i]) > 60 ? 1 : 0), 0) / p.length).toFixed(4);`;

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

async function town(graphics) {
  console.log(`\nThe town on ${graphics}`);
  const { page, ev, errors } = await open('city', graphics);
  try {
    const r = await ev(`${GRID}
      const at = (i) => __setCam(0, 3, 24 - i * 0.6, 0, 2.8, 4 - i * 0.6);
      __setCam(200, 3, 0, 200, 3, 20); await frames(4); at(0); await frames(8); const from = kept(); const links = window.__links;
      let busy = 0; const N = 70;
      for (let i = 1; i <= N; i += 1) { at(i); await frames(1); const k = kept(); busy += k.frameDraws > 0 ? 1 : 0; }
      const to = kept(); const built = window.__links - links;
      await frames(2); const rolled = await grid(); await frames(1); const again = await grid();
      __setCam(200, 3, 0, 200, 3, 20); await frames(30); at(N); await frames(30); const whole = await grid();
      /* Put back where it was, as a reset puts a craft, in four places: the
       * picture on the frame it lands against the one there once the rest is
       * drawn, what that frame drew, and how long the rest took. */
      const spots = [[0, 14, 30, 0, 0, 14], [0, 14, -10, 0, 0, 6], [-8, 14, 8, 0, 0, 0], [10, 14, -30, 0, 0, -20]];
      const land = [];
      /* Now and then the canvas has been handed over already and reads black
       * from edge to edge: that landing is made again. */
      const blank = (g) => !g.some((v) => v > 0);
      let redone = 0;
      for (let s = 0; s < spots.length; s += 1) {
        const p = spots[s];
        __setCam(200, 3, 0, 200, 3, 20); await frames(30); const d0 = kept();
        __setCam(...p); await frames(1); const first = await fine();
        let rest = 0; while (rest < 60 && kept().fills === d0.fills) { await frames(1); rest += 1; }
        const d = kept(); await frames(2); const then = await fine(); await frames(2); const same = await fine();
        if (redone < 8 && [first, then, same].some(blank)) { redone += 1; s -= 1; continue; }
        land.push({ first: d.landed, of: d.landedOf, after: d.most, rest, done: d.fills > d0.fills, off: dark(first, then), still: dark(then, same) });
      }
      const far = (p, q) => p.reduce((n, v, i) => n + (Math.abs(v - q[i]) > 90 ? 1 : 0), 0) / p.length;
      return { from, to, busy, built, land, still: far(rolled, again), swap: far(rolled, whole),
        light: Math.round(whole.reduce((n, v) => n + v, 0) / whole.length / 3) };`);
    check('two maps, handed over as the street goes by', r.to.maps === 2 && r.to.swaps - r.from.swaps >= 2, { swaps: r.to.swaps - r.from.swaps });
    /* The pass this replaced drew 84 every frame here. */
    check('no frame of it draws more than a few casters', r.busy > 0 && r.to.most > 0 && r.to.most <= 16, { most: r.to.most, frames: r.busy });
    check('nothing is compiled while it is flown', r.built === 0, r.built);
    check('put down somewhere else, the first frame leaves out what cannot be seen', r.land.every((l) => l.first > 0 && l.first < l.of), r.land.map((l) => [l.first, l.of]));
    check('and the rest comes a few a frame, soon', r.land.every((l) => l.done && l.after <= 16 && l.rest <= 30), r.land.map((l) => [l.after, l.rest]));
    check('and no shadow is missing from that first frame', r.land.every((l) => l.off <= l.still + 0.01), r.land.map((l) => [l.off, l.still]));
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

/* The pilot's Shadows row, and a preset changed and a map left and come back
 * to in one session: each builds the world again, on top of what the last one
 * put into the prototypes and the shared uniforms. */
async function switches() {
  console.log('\nShadows off, and worlds changed in one session');
  const { page, ev, errors } = await open('city', 'medium', { shadowsOff: true });
  try {
    const look = `(() => { let lights = 0; let toon = 0; let sun = 0; let casts = 0; __mapScene().traverse((o) => { lights += o.isDirectionalLight ? 1 : 0; casts += o.isDirectionalLight && o.castShadow ? 1 : 0;
      const m = o.material; if (m && m.isMeshToonMaterial) { toon += 1; sun += m.customProgramCacheKey().includes('|sun') ? 1 : 0; } }); return { kept: kept() ? kept().maps : 0, lights, toon, sun, casts }; })()`;
    const off = await ev(`await frames(2); return ${look};`);
    check('Shadows off in the town: the one sun, no map kept and none cast', off.kept === 0 && off.lights === 1 && off.sun > 0 && off.casts === 0, off);
    const seen = await ev(`const u = window.__ui; const out = []; u.settings.shadowsOff = false;
      for (const [map, graphics] of [['built', 'medium'], ['ekimae', 'medium'], ['city', 'medium'], ['city', 'low'], ['built', 'low'], ['built', 'high']]) {
        u.settings.graphics = graphics; await __setMap(map); for (let i = 0; i < 400 && !(__map().ready && __map().id === map); i += 1) { await new Promise((r) => setTimeout(r, 50)); }
        await frames(2); out.push({ map, graphics: __map().graphics, ...${look} }); }
      return out;`);
    const want = { 'built medium': 1, 'ekimae medium': 2, 'city medium': 2, 'city low': 0, 'built low': 0, 'built high': 1 };
    for (const x of seen) {
      check(`${x.map} on ${x.graphics}, come to from another world`, x.kept === want[`${x.map} ${x.graphics}`]
        && x.lights === 1 && x.sun > 0, x);
    }
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

/* Every map has it (npm run check:newart): this is one with it off. */
async function other() {
  console.log('\nA map with it switched off (Ekimae on high)');
  const { page, ev, errors } = await open('ekimae', 'high', { newArt: false });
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

/*
 * New art style off, which is what everybody has until they ask. A save from
 * before the row has no such key, so that is what is seeded: the town as it
 * was, its three lights, no program of the sun's, none of its passes, and the
 * same for the yard. Then the row itself, pressed in Settings, there and back.
 */
async function switchedOff() {
  console.log('\nNew art style: off unless asked for, and there and back');
  const { page, ev, errors } = await open('city', 'high', { newArt: null });
  const look = `(() => { const n = { lights: 0, sun: 0, toon: 0 }; __mapScene().traverse((o) => { n.lights += o.isDirectionalLight ? 1 : 0;
    const m = o.material; if (m && m.customProgramCacheKey) { const k = m.customProgramCacheKey(); n.toon += m.isMeshToonMaterial ? 1 : 0; n.sun += /\\|sun/.test(k) ? 1 : 0; } });
    const g = __map(); return { id: g.id, on: g.newArt, order: g.nearBands, kept: kept() ? kept().maps : 0, lights: n.lights, toon: n.toon, sun: n.sun }; })()`;
  const was = (x) => x.on === false && x.order === false && x.kept === 0 && x.lights === 3 && x.sun === 0 && x.toon > 0;
  try {
    const first = await ev(`await frames(2); return ${look};`);
    check('the town of a save from before there was a row is the town it was', was(first), first);
    check('and the setting reads off', (await ev('return __ui.settings.newArt;')) === false);
    const press = async () => ev(`const u = __ui; const m = __mapScene(); u.show('pilot');
      const at = u.items().findIndex((x) => x && x.label === 'New art style'); if (at < 0) { return null; }
      u.setCursor(at); u.select();
      for (let i = 0; i < 600 && !(__map().ready && __mapScene() !== m); i += 1) { await new Promise((r) => setTimeout(r, 50)); }
      await frames(2); return { row: u.items()[u.items().findIndex((x) => x && x.label === 'New art style')]?.value, saved: JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)})).newArt, ...${look} };`);
    const on = await press();
    check('the row in Settings, pressed: the town again in the new look', on && on.saved === true && on.on === true && on.kept === 2 && on.lights === 1 && on.sun > 0 && on.order === true, on);
    const back = await press();
    check('and pressed again: the town it was, with nothing left behind', back && back.saved === false && was(back), back);
    const again = await ev(`const out = []; const go = async (map) => { await __setMap(map); for (let i = 0; i < 600 && !(__map().ready && __map().id === map); i += 1) { await new Promise((r) => setTimeout(r, 50)); } await frames(2); };
      const u = __ui; await go('built'); out.push(${look}); await go('ekimae'); const m = __mapScene();
      u.settings.newArt = true; u.onSettings(u.settings); for (let i = 0; i < 600 && !(__map().ready && __mapScene() !== m); i += 1) { await new Promise((r) => setTimeout(r, 50)); } await frames(2); out.push(__mapScene() !== m, ${look});
      await go('built'); out.push(${look}); u.settings.newArt = false; await go('city'); out.push(${look}); return out;`);
    check('Hibari Yard is the yard it was', was(again[0]), again[0]);
    check('switched on in another map, that map is built again in it', again[1] === true && again[2].on === true && again[2].sun > 0 && again[2].lights === 1, again[2]);
    check('and the yard comes up in it after', again[3].on === true && again[3].lights === 1 && again[3].kept === 1, again[3]);
    check('switched off in the yard, the town comes up without', was(again[4]), again[4]);
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

const runs = [...await Promise.allSettled([yard('high'), yard('medium'), town('high'), other()]),
  ...await Promise.allSettled([town('medium'), switches(), switchedOff()]),
  ...await Promise.allSettled([plain('built', 'low'), plain('city', 'low'), plain('city', 'medium')])];
for (const r of runs) {
  if (r.status === 'rejected') {
    check('ran', false, String(r.reason && r.reason.message).slice(0, 400));
  }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
