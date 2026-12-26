/*
 * place-time.js: how long a frame takes in a place, on the graphics card of
 * the machine it runs on. The card's own clock (EXT_disjoint_timer_query)
 * and the script's, frame by frame, while the camera turns once round at
 * street height and once over the roofs. The town is timed beside them,
 * because its cost is the ceiling a new map is held to.
 *
 *   node scripts/place-time.js [--gfx=low,high] [--art=0,1] [--size=1920x1080]
 *     [--only=name,name] [--shots=folder] [--angle=d3d11] [-- chrome switches]
 *
 * Needs a machine with a graphics card: in software every number is the
 * processor's. Muted, and on no screen.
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

import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';
import { SETTINGS_KEY, seatAirframe } from '../src/ui/ui.js';
import { airframeById } from '../configs/airframes.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const cut = process.argv.indexOf('--');
const mine = cut < 0 ? process.argv.slice(2) : process.argv.slice(2, cut);
const opt = (k, d) => (mine.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const [w, h] = opt('size', '1920x1080').split('x').map(Number);
const shots = opt('shots', '');
const only = opt('only', '');
const args = [`--use-angle=${opt('angle', 'd3d11')}`, '--disable-frame-rate-limit', '--disable-gpu-vsync', '--mute-audio', ...(cut < 0 ? [] : process.argv.slice(cut + 1))];

const PLACES = Object.entries({
  town: 'city',
  fremantle: 'earth',
  positano: 'place&at=40.6281,14.4850&place=Positano',
  shibuya: 'place&at=35.6595,139.7005&place=Shibuya',
  paris: 'place&at=48.8867,2.3431&place=Montmartre',
  manhattan: 'place&at=40.7549,-73.9840&place=Manhattan',
}).filter(([k]) => !only || only.split(',').includes(k));

/* Runs in the page: every frame's script time and card time. */
const CLOCK = `(() => {
  const T = window.__time = { on: false, cpu: [], gap: [], gpu: [], gl: null, ext: null, wait: [], last: 0 };
  const was = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
    const g = was.call(this, kind, ...a);
    if (g && kind === 'webgl2' && this.id === 'view') { T.gl = g; T.ext = g.getExtension('EXT_disjoint_timer_query_webgl2'); }
    return g;
  };
  const raf = window.requestAnimationFrame.bind(window);
  let depth = null;
  window.requestAnimationFrame = (fn) => raf((now) => {
    const { gl, ext } = T;
    const first = depth !== now;
    depth = now;
    let q = null;
    if (T.on && first && ext) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
    const t = performance.now();
    fn(now);
    if (T.on && first) {
      T.cpu.push(performance.now() - t);
      if (T.last) T.gap.push(t - T.last);
      T.last = t;
      if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); T.wait.push(q); }
      while (T.wait.length && gl.getQueryParameter(T.wait[0], gl.QUERY_RESULT_AVAILABLE)) {
        const x = T.wait.shift();
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) T.gpu.push(gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(x);
      }
    }
  });
})()`;

const at = (list, p) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2) : '-';
};

let named = false;
for (const gfx of opt('gfx', 'low,high').split(',')) {
  for (const art of opt('art', '0').split(',')) {
    for (const [name, map] of PLACES) {
      const save = {
        ...seatAirframe({ airframe: '5inch', rates: airframeById('5inch').rates }, '5inch'), graphics: gfx, graphicsAuto: false, map: map.split('&')[0], airframeAsked: true, newArt: art === '1',
      };
      const seed = [`try{localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(JSON.stringify(save))})}catch(e){}`, CLOCK];
      const page = await openPage({ root: ROOT, width: w, height: h, url: `/index.html?map=${map}&graphics=${gfx}`, seed, args });
      try {
        const t = Date.now();
        await page.until('window.__shellReady === true', 90000);
        await page.evaluate("(()=>{const u=window.__ui;u.firstRun=false;u.craftGate=false;u.mode='freestyle';u.show('title');u.act('fly');return 1})()");
        await page.until('__boot().frames > 5', 90000);
        if (!named) {
          named = true;
          console.log(await page.evaluate("(()=>{const g=window.__time.gl;const e=g&&g.getExtension('WEBGL_debug_renderer_info');return g?g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)+(window.__time.ext?'':' (no card clock)'):'no context'})()"));
        }
        const load = Date.now() - t;
        /* what each source of a place took to answer, first tiles first, and
         * how many tiles were still waiting for something at the start */
        const net = await page.evaluate('(() => { const s = window.__ahead && window.__ahead() && window.__ahead().stats; return s && s.took ? JSON.stringify({ owing: s.owing, ...s.took }) : ""; })()');
        if (net) {
          console.log(`${name}: ${net}`);
        }
        await page.sleep(2500);
        for (const [view, up, out, down] of [['street', 3, 0, 0], ['roofs', 40, 0, -14]]) {
          await page.evaluate(`(() => {
            const s = __craftState(); const T = window.__time;
            T.cpu.length = T.gap.length = T.gpu.length = 0; T.last = 0; T.tris = 0; T.calls = 0;
            const from = performance.now();
            const y = (window.__map().ground ? window.__map().ground(s.worldX, s.worldZ) : s.worldY) + ${up};
            T.turn = setInterval(() => {
              const a = (performance.now() - from) / 6000 * Math.PI * 2;
              __setCam(s.worldX, y, s.worldZ, s.worldX + Math.cos(a) * 40, y + ${down}, s.worldZ + Math.sin(a) * 40);
              const r = __renderStats(); T.tris = Math.max(T.tris, r.triangles || 0); T.calls = Math.max(T.calls, r.calls || 0);
            }, 4);
            T.on = true; return 1; })()`);
          await page.sleep(6000);
          const r = await page.evaluate('(() => { const T = window.__time; T.on = false; clearInterval(T.turn); return { cpu: T.cpu, gap: T.gap, gpu: T.gpu, tris: T.tris, calls: T.calls }; })()');
          console.log(`${name.padEnd(10)} ${gfx.padEnd(6)} art ${art} ${view.padEnd(6)} card ${at(r.gpu, 0.5)} mid ${at(r.gpu, 0.99)} at 99 | script ${at(r.cpu, 0.5)} mid ${at(r.cpu, 0.99)} at 99 | frame ${at(r.gap, 0.5)} mid ${at(r.gap, 0.99)} at 99 ${at(r.gap, 1)} worst | ${r.cpu.length} frames, ${(r.tris / 1e6).toFixed(2)} M, ${r.calls} calls${view === 'street' ? `, ready in ${(load / 1000).toFixed(1)} s` : ''}`);
          if (shots) {
            mkdirSync(shots, { recursive: true });
            const s = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
            writeFileSync(`${shots}/${name}-${gfx}-${art}-${view}.png`, Buffer.from(s.data, 'base64'));
          }
        }
        const bad = page.errors.filter((e) => !/3100|ERR_CONN/.test(e));
        if (bad.length) {
          console.log(`${name}: ${bad.slice(0, 3).join(' | ')}`);
        }
      } finally {
        await page.close();
      }
    }
  }
}
