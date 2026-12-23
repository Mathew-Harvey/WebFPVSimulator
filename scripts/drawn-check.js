/*
 * drawn-check.js: the drawn surfaces, the leaves and what is left undrawn.
 *
 * src/render/drawn.js lays a drawn tile over every wall, roof and road of a
 * map in the new art style, and src/render/inview.js draws only the part of
 * it that is in front of the camera, with the sky after it. What those could
 * get wrong and no other check would see:
 *
 *   - a tile that is not grey on average, which would darken or lighten a
 *     whole map, on every surface that has it;
 *   - a car, a gate or the craft given a place in the world it then moves
 *     out of, so its paint swims over it;
 *   - something left out that the camera can see: a hole in the town, for a
 *     frame, as the pilot turns. This is the one that matters most, so it is
 *     looked at from a dozen poses, on its side and straight down too, with
 *     and without the extension that draws many runs in one call;
 *   - something put aside at load as never drawing (setAside in the same
 *     file) that is shown later after all, or never given back and so never
 *     freed when the map goes; or the train, which is not placed while it
 *     cannot be seen, drawn where it last was when it can;
 *   - the sky, now drawn last, showing through or over anything;
 *   - a shader compiled while the pilot flies, or a graphics error;
 *   - a graphics context lost and given back, and the tiles gone with it;
 *   - any of it in the game of a pilot who has not switched New art style on,
 *     or staying behind when they switch it back.
 *
 * Usage: node scripts/drawn-check.js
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

async function open(map, graphics, { newArt = true, multi = true } = {}) {
  const seed = [`try{localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, JSON.stringify({
    graphics: '${graphics}', graphicsAuto: false, map: '${map}', airframeAsked: true, newArt: ${newArt} }));}catch(e){}`];
  seed.push(`(()=>{ const P = WebGL2RenderingContext.prototype; const link = P.linkProgram; window.__links = 0;
    P.linkProgram = function linkProgram(...a) { window.__links += 1; return link.apply(this, a); };
    ${multi ? '' : `const ext = P.getExtension; P.getExtension = function getExtension(n) { return n === 'WEBGL_multi_draw' ? null : ext.call(this, n); };`} })()`);
  const page = await openPage({ root: ROOT, width: 480, height: 270, url: `/index.html?map=${map}&graphics=${graphics}`, seed });
  const ev = async (expr) => {
    const res = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{
        const frames = async (n) => { const f = __boot().frames; while (__boot().frames < f + n) { await new Promise((r) => setTimeout(r, 4)); } };
        ${TOOLS}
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

/* In the page: the picture at a quarter of its size, what share of it is
 * plainly another colour than in a second one, and every mesh with a rule of
 * its own for what to draw of it. */
const TOOLS = `
  const look1 = () => { const c = document.getElementById('view'); const d = document.createElement('canvas'); d.width = 240; d.height = 135;
    return new Promise((r) => requestAnimationFrame(() => { const x = d.getContext('2d'); x.drawImage(c, 0, 0, 240, 135);
      const a = x.getImageData(0, 0, 240, 135).data; const o = []; for (let i = 0; i < a.length; i += 4) { o.push(a[i] + a[i + 1] + a[i + 2]); } r(o); })); };
  /* Now and then the canvas has been handed over already and reads black. */
  const fine = async () => { let p = await look1(); for (let i = 0; i < 9 && !p.some((v) => v > 0); i += 1) { p = await look1(); } return p; };
  const off = (p, q) => +(p.reduce((n, v, i) => n + (Math.abs(v - q[i]) > 60 ? 1 : 0), 0) / p.length).toFixed(4);
  const all = () => { const o = []; __mapScene().traverse((x) => { if (x.isMesh) { o.push(x); } }); return o; };
  const runs = () => all().filter((o) => Object.hasOwn(o, 'onAfterRender') && (o.userData.still || o.userData.puffs));
  const key = (o) => { const m = o.material; return m && !Array.isArray(m) && m.customProgramCacheKey ? m.customProgramCacheKey() : ''; };`;

const POSES = {
  city: [[0, 3, 24, 0, 2.8, 4], [0, 3, 24, 20, 3, 30], [60, 12, 40, 0, 2, 0], [-70, 25, -60, 0, 0, 0], [0, 60, 0, 1, 0, 0], [0, 40, 80, 0, 0, 0],
    [10, 2, -40, 10, 30, -60], [-30, 6, 10, -60, 5, 60], [90, 4, -90, 40, 3, -40], [0, 1, 0, 0, 1, -100], [150, 30, 150, 0, 0, 0], [-8, 14, 8, 0, 0, 0]],
  built: [[-30, 3, 30, 0, 3, 0], [24, 6, 24, 0, 3, 0], [4, 14, -34, 0, 2, 0], [0, 50, 0, 1, 0, 0], [-40, 2, 0, -80, 20, 0], [30, 2, 60, 30, 3, -60]],
};

async function tiles() {
  console.log('\nThe tiles themselves');
  const { page, ev } = await open('built', 'low');
  try {
    const r = await ev(`const { drawSurfaces, SURFACES, LAYER } = await import('/src/render/surfaces.js'); const S = 256; const a = drawSurfaces(S); const b = drawSurfaces(S);
      return { n: SURFACES.length, len: a.length, same: a.every((v, i) => v === b[i]), named: SURFACES.every((s, i) => LAYER[s.name] === i),
        of: SURFACES.map((s, l) => { const t = a.subarray(l * S * S, (l + 1) * S * S); let sum = 0; let lo = 255; let hi = 0; let end = 0;
          for (const v of t) { sum += v; lo = Math.min(lo, v); hi = Math.max(hi, v); end += v === 255 ? 1 : 0; }
          return { name: s.name, mean: +(sum / t.length).toFixed(1), lo, hi, white: +(end / t.length).toFixed(4) }; }) };`);
    check('every one is in its place, and the same each time it is drawn', r.named && r.same && r.len === r.n * 256 * 256, { tiles: r.n });
    check('each is one on average, so no surface is darker for having it', r.of.every((t) => Math.abs(t.mean - 128) < 0.8), r.of.map((t) => t.mean));
    check('each but the bare one has something on it, and none is burnt out', r.of.every((t) => (t.name === 'none' ? t.hi - t.lo === 0 : t.hi - t.lo > 30) && t.white < 0.01),
      r.of.filter((t) => t.white >= 0.01 || (t.name !== 'none' && t.hi - t.lo <= 30)));
  } finally {
    await page.close();
  }
}

async function world(map, graphics, multi = true) {
  console.log(`\n${map} on ${graphics}${multi ? '' : ', without the many runs extension'}`);
  const { page, ev, errors } = await open(map, graphics, { multi });
  try {
    const a = await ev(`await frames(2); const M = all(); const d = M.filter((o) => o.geometry.attributes.drawn);
      const moves = (o) => { for (let p = o; p; p = p.parent) { if (p.userData.turning) { return true; } } return false; };
      let wrong = 0; for (const o of d) { const n = o.geometry.attributes.drawn; if (n.count !== o.geometry.attributes.position.count || n.itemSize !== 4 || !(n.array instanceof Int16Array)) { wrong += 1; } }
      return { drawn: d.length, wrong, keyed: d.filter((o) => key(o).includes('|drawn')).length, moving: d.filter(moves).length,
        leaves: M.filter((o) => key(o).includes('|leaves')).length, leafed: M.filter((o) => key(o).includes('|leaves') && o.geometry.attributes.drawn).length,
        craft: d.filter((o) => { for (let p = o; p; p = p.parent) { if (/craft|^car/i.test(p.name)) { return true; } } return false; }).length, stats: __map().drawn };`);
    check('walls, roofs and roads are drawn on, by the program that does it', a.drawn > 10 && a.keyed === a.drawn - a.leafed && a.wrong === 0, a);
    check('nothing that moves is', a.moving === 0 && a.craft === 0, { moving: a.moving, craft: a.craft });
    /* A few share their shape with something that has the mark. */
    check('the trees have their leaves, and no mark of their own to pay for', a.leaves > 0 && a.leafed < 6, { leaves: a.leaves, shared: a.leafed });

    /* The traffic is taken out of the picture: a car passing between two of
     * them is a bigger change than the hole being looked for. */
    await ev(`const cars = __mapScene().getObjectByName('cars'); if (cars) { Object.defineProperty(cars, 'visible', { get: () => false, set() {} }); } await frames(2); return 1;`);
    const seen = await ev(`const R = runs(); const poses = ${JSON.stringify(POSES[map])}; const out = []; const O = Object.getPrototypeOf(Object.getPrototypeOf(R[0]));
      const gl = document.getElementById('view').getContext('webgl2'); const links = window.__links; let glError = 0;
      const own = R.map((o) => [o, o.onBeforeRender, o.onAfterRender]);
      const less = (on) => own.forEach(([o, b, c]) => { o.onBeforeRender = on ? b : O.onBeforeRender; o.onAfterRender = on ? c : O.onAfterRender; o.geometry.drawRange.start = 0; o.geometry.drawRange.count = Infinity; });
      /* A petal falls and a cloud drifts between two pictures. A hole does
       * not: it is there each time, so the least of a few goes is the one. */
      for (const p of poses) { __setCam(...p); let best = null;
        for (let k = 0; k < 4 && !(best && best.off <= best.still + 0.002); k += 1) {
          await frames(3); const x = await fine(); const nx = __renderStats().triangles; glError = glError || gl.getError();
          less(false); await frames(2); const y = await fine(); const ny = __renderStats().triangles; await frames(2); const z = await fine(); less(true);
          const s = { off: off(x, y), still: off(y, z), of: +(nx / ny).toFixed(2) }; best = best && best.off <= s.off ? best : s; }
        out.push(best); }
      return { n: R.length, out, links: window.__links - links, glError };`);
    check('what is left out is never in the picture', seen.out.every((s) => s.off <= s.still + 0.004), seen.out.map((s) => [s.off, s.still]));
    const share = seen.out.reduce((n, s) => n + s.of, 0) / seen.out.length;
    check(map === 'city' ? 'and it is a good part of the town' : 'and it is some of it', seen.n > 0 && share < (map === 'city' ? 0.85 : 1), { meshes: seen.n, drawn: +share.toFixed(2) });
    check('nothing is compiled as the pilot looks about, and the card has no complaint', seen.links === 0 && seen.glError === 0, { links: seen.links, error: seen.glError });

    if (map === 'city') {
      const aside = await ev(`return __map().aside;`);
      check('what never draws is out of every frame\'s walk, and none of it was wanted after all', aside.nodes > 1500 && aside.changed === 0, aside);
    }

    const sky = await ev(`const poses = ${JSON.stringify(POSES[map].slice(0, 6))}; const S = __mapScene(); const late = []; S.traverse((o) => { if (o.renderOrder >= 39 && o.isMesh) { late.push(o); } });
      const at = late.map((o) => o.renderOrder); const out = [];
      for (const p of poses) { __setCam(...p); await frames(3); const x = await fine(); late.forEach((o, i) => { o.renderOrder = at[i] - 60; }); await frames(3); const y = await fine(); late.forEach((o, i) => { o.renderOrder = at[i]; });
        await frames(3); const z = await fine(); out.push([off(x, y), off(x, z)]); }
      return { n: late.length, out };`);
    check('the sky drawn last is the sky that was drawn first', sky.n >= 2 && sky.out.every(([x, z]) => x <= z + 0.012), sky);

    if (graphics === 'medium' && multi) {
      const lost = await ev(`__setCam(...${JSON.stringify(POSES[map][0])}); await frames(3); const x = await fine();
        const c = document.getElementById('view'); const e = c.getContext('webgl2').getExtension('WEBGL_lose_context');
        e.loseContext(); await new Promise((r) => setTimeout(r, 300)); e.restoreContext(); await new Promise((r) => setTimeout(r, 1500)); await frames(4); const y = await fine(); await frames(3); return [off(x, y), off(y, await fine())];`);
      check('a graphics context lost and given back brings all of it back', lost[0] <= lost[1] + 0.02, lost);
    }
    if (map === 'city') {
      /* The train is not placed while it is out of sight. Asked inside each
       * draw, once three has placed everything for it: between two, a frame
       * may have moved the clock on and been let go undrawn, on a machine
       * whose card is behind (gpugate.js), and nobody saw that one. Last, because it
       * leaves a train going through the picture. */
      const train = await ev(`const t = __cityWorld().train.group; const S = __mapScene(); const seen = { shown: 0, hidden: 0, late: 0 };
        const m = []; t.traverse((o) => { if (o.isMesh) { m.push(o); } }); const before = S.onBeforeRender; let drawn = 0;
        S.onBeforeRender = function onBeforeRender(...a) { before.apply(this, a); drawn += 1; if (!t.visible) { seen.hidden += 1; return; } seen.shown += 1;
          const was = m.map((o) => o.matrixWorld.elements[12]); t.updateMatrixWorld(true); if (m.some((o, i) => Math.abs(o.matrixWorld.elements[12] - was[i]) > 0.001)) { seen.late += 1; } };
        for (let s = 0; s < 240 && !(seen.shown > 6 && seen.hidden > 3); s += 1) { __lapTo(20000 + s * 500); const d = drawn; for (let k = 0; k < 400 && drawn < d + 1; k += 1) { await new Promise((r) => setTimeout(r, 5)); } }
        S.onBeforeRender = before; return seen;`);
      check('the train is where it should be the moment it is seen', train.shown > 6 && train.hidden > 3 && train.late === 0, train);
    }
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

/* What the yard has besides: paint that the ink used to eat. */
async function paint() {
  console.log('\nThe yard\'s painted things, and all of it gone again');
  const { page, ev, errors } = await open('built', 'high');
  const look = `(() => { const M = all(); const road = (n) => { const m = M.find((o) => o.name === n)?.material; return m ? [m.polygonOffsetFactor, m.polygonOffsetUnits] : null; };
    const st = M.filter((o) => o.material.userData && o.material.userData.stencil); const plot = M.find((o) => o.name === 'plot').material;
    return { drawn: M.filter((o) => o.geometry.attributes.drawn).length, keyed: M.filter((o) => /\\|drawn|\\|leaves/.test(key(o))).length, runs: runs().length,
      late: M.filter((o) => o.userData.puffs && o.renderOrder >= 0).length, paint: road('roadPaint'), under: road('roadAsphalt'), stencils: st.length, flat: st.filter((o) => o.material.depthWrite === false).length, map: Boolean(plot.map) }; })()`;
  try {
    const go = async (map, graphics, on) => ev(`const u = __ui; u.settings.graphics = '${graphics}'; u.settings.newArt = ${on}; await __setMap('${map}');
      for (let i = 0; i < 600 && !(__map().ready && __map().id === '${map}'); i += 1) { await new Promise((r) => setTimeout(r, 50)); } await frames(2); return ${map === 'built' ? look : `(() => {
        const M = all(); return { drawn: M.filter((o) => o.geometry.attributes.drawn).length, keyed: M.filter((o) => /\\|drawn|\\|leaves/.test(key(o))).length, runs: __map().inView ? runs().length : 0, late: M.filter((o) => o.userData.puffs && o.renderOrder >= 0).length }; })()`};`);
    const a = await ev(`await frames(2); return ${look};`);
    check('lane paint leans no more than its road, and the names leave no edge for the ink', a.paint[0] === a.under[0] && a.paint[1] < a.under[1] && a.stencils > 0 && a.flat === a.stencils && a.map, a);
    const low = await go('built', 'low', true);
    check('on Low the ground is one read and not two', low.map === false && low.drawn > 10, low);
    const none = (x) => x.drawn === 0 && x.keyed === 0 && x.runs === 0 && x.late === 0;
    const off = await go('built', 'high', false);
    check('switched off, the yard is the yard it was', none(off) && off.paint[0] === -4 && off.paint[1] === -4 && off.flat === 0 && off.map, off);
    const city = await go('city', 'medium', false);
    check('and the town the town', none(city), city);
    const back = await go('city', 'medium', true);
    check('switched on again, there it is', back.drawn > 10 && back.keyed > back.drawn && back.runs > 0, back);
    /* The town comes and goes, and leaves as much behind it as it does off:
     * its shapes and pictures freed, those put aside with the rest. It holds
     * some 450 and 50; what the yard holds after goes up and down by forty
     * with what has been in view, on or off. */
    const held = async (on) => { await go('built', 'medium', on); return ev(`await frames(3); return __gpuMemory();`); };
    const with1 = await held(true);
    await go('city', 'medium', true);
    const with2 = await held(true);
    check('and when the town goes, all of it goes', with2.geometries < with1.geometries + 100 && with2.textures < with1.textures + 25, [with1, with2]);
    const other = await go('ekimae', 'medium', true);
    check('another map has it', other.drawn > 10 && other.keyed > 0 && other.runs > 0, other);
    const plain = await go('ekimae', 'medium', false);
    check('and none of it when it is switched off there', none(plain), plain);
    check('no page error', errors().length === 0, errors().slice(0, 2));
  } finally {
    await page.close();
  }
}

const runsOf = [...await Promise.allSettled([tiles(), world('built', 'medium'), world('city', 'medium')]),
  ...await Promise.allSettled([world('built', 'low'), world('city', 'low'), paint()]),
  ...await Promise.allSettled([world('built', 'high'), world('city', 'high'), world('city', 'medium', false)])];
for (const r of runsOf) {
  if (r.status === 'rejected') {
    check('ran', false, String(r.reason && r.reason.message).slice(0, 400));
  }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
