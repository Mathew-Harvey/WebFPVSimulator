/*
 * ahead-check.js: new streets while flying, and whether a pilot could tell.
 *
 * Flies down High Street and back along the next in a real browser with
 * only the first square built, half a metre a frame, which is 40 m/s at 80
 * frames a second, and holds that in flight: no buffer is made on the card,
 * no shader is compiled, no square is reached before it is there, the pool
 * never runs out, and the work ahead.js adds stays under a millisecond in
 * 99 frames of 100. The times are this machine's processor; there is no
 * graphics card here, so the card's half is held by what is asked of it.
 *
 * Usage: node scripts/ahead-check.js [--graphics=low] [--newart=1]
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

import { openPage } from '../tests/lib/page.js';
import { SETTINGS_KEY, seatAirframe } from '../src/ui/ui.js';
import { airframeById } from '../configs/airframes.js';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || `=${d}`).split('=')[1];
const graphics = arg('graphics', 'low');
const shots = arg('shots', '');
let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
};
const save = { ...seatAirframe({ airframe: '5inch', rates: airframeById('5inch').rates }, '5inch'), graphics, graphicsAuto: false, map: 'earth', airframeAsked: true, newArt: arg('newart', '0') === '1' };
const page = await openPage({
  root: fileURLToPath(new URL('../', import.meta.url)), width: shots ? 1280 : 320, height: shots ? 720 : 180,
  url: `/index.html?map=earth&graphics=${graphics}&ahead=1`,
  seed: [`localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(JSON.stringify(save))})`,
    /* what the page asks of the card, counted from the first line */
    `(()=>{const c=window.__gl={sizes:[],made:0,links:0,sub:0,subMs:0,js:[],long:0};const P=WebGL2RenderingContext.prototype;
      const w=(n,f)=>{const o=P[n];P[n]=function(...a){const t=performance.now();const r=o.apply(this,a);f(performance.now()-t,a);return r}};
      w('bufferData',(ms,a)=>{c.made+=1;c.sizes.push(a[1]&&a[1].byteLength||a[1])});w('linkProgram',()=>{c.links+=1});w('bufferSubData',(ms)=>{c.sub+=1;c.subMs+=ms});
      const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=(f)=>raf((t)=>{const s=performance.now();const m=c.subMs;f(t);c.js.push([performance.now()-s,c.subMs-m])})})()`],
});
try {
  await page.until('window.__shellReady === true', 90000);
  await page.evaluate("(()=>{const u=window.__ui;u.firstRun=false;u.craftGate=false;u.mode='freestyle';u.show('title');u.act('fly');return 1})()");
  await page.evaluate(`(()=>{const L=[[-48,3],[250,3],[250,60],[90,60]].map(([x,z])=>[x,z===3?-3:z]);let i=0,x=L[0][0],z=L[0][1];
    window.__leg=0;window.__pilot=(d)=>{while(d>0&&i+1<L.length){const [tx,tz]=L[i+1];const l=Math.hypot(tx-x,tz-z);if(l<=d){x=tx;z=tz;d-=l;i+=1;continue}x+=(tx-x)/l*d;z+=(tz-z)/l*d;d=0;__setCam(x,z>50?26:5,z,x+(tx-x)/l*20,z>50?14:6,z+(tz-z)/l*20)}window.__leg=i;return i+1>=L.length};window.__pilot(0.01);return 1})()`);
  /* the first ring, behind the loading screen in a real flight */
  await page.until('__ahead().asked===0&&__ahead().queue.length===0&&__ahead().squares.size>10', 60000);
  await page.evaluate('(()=>{const a=__ahead();a.stats.tickMs=[];a.stats.late=0;a.stats.starved=0;a.stats.workerMs=[];a.stats.bytes=0;Object.assign(__gl,{sizes:[],made:0,links:0,sub:0,subMs:0,js:[]});window.__done=false;const go=()=>{window.__done=__pilot(0.5);if(!window.__done)requestAnimationFrame(go)};requestAnimationFrame(go);return 1})()');
  for (let k = 0; k < (shots ? 3 : 0); k += 1) {
    await page.sleep(9000);
    const s = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
    writeFileSync(`${shots}/ahead${k}.png`, Buffer.from(s.data, 'base64'));
  }
  await page.until('window.__done', 150000);
  const r = JSON.parse(await page.evaluate('JSON.stringify({...__ahead().stats,gl:__gl,free:__ahead().free.length,render:__renderStats()})'));
  const at = (v, q) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * q))].toFixed(2);
  const added = r.tickMs;
  console.log(`  ${added.length} frames, ${r.workerMs.length} squares made in flight, ${(r.bytes / 1e6).toFixed(1)} MB copied, ${r.free} slots spare`);
  console.log(`  a square in the worker: median ${at(r.workerMs, 0.5)} ms, worst ${at(r.workerMs, 1)} ms`);
  console.log(`  ahead.js a frame: median ${at(added, 0.5)} ms, 99th ${at(added, 0.99)}, worst ${at(added, 1)}`);
  const up = r.gl.js.map((v) => v[1]);
  console.log(`  handing bytes to the driver: 99th ${at(up, 0.99)} ms, worst ${at(up, 1)}`);
  say(r.workerMs.length > 40, 'squares were made while flying', `${r.workerMs.length}`);
  say(r.gl.made === 0, 'no buffer made in flight', `${r.gl.made} ${r.gl.sizes.slice(0, 6).join(' ')}`);
  say(r.gl.links === 0, 'no shader compiled in flight', `${r.gl.links}`);
  say(r.late === 0, 'no square reached before it was there', `${r.late}`);
  say(r.starved === 0, 'the pool never ran out', `${r.starved}`);
  say(Number(at(added, 0.99)) < 1, 'under a millisecond in 99 frames of 100', at(added, 0.99));
  say(!page.errors.filter((e) => !/3100|ERR_CONN/.test(e)).length, 'no page error', page.errors.slice(0, 2).join(' '));
} finally {
  await page.close();
}
process.exit(failed ? 1 : 0);
