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

const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || `=${d}`).split('=')[1];
const graphics = arg('graphics', 'low');
let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
};
const save = { ...seatAirframe({ airframe: '5inch', rates: airframeById('5inch').rates }, '5inch'), graphics, graphicsAuto: false, map: 'earth', airframeAsked: true, newArt: arg('newart', '0') === '1' };
const page = await openPage({
  root: fileURLToPath(new URL('../', import.meta.url)), width: 320, height: 180,
  url: `/index.html?map=earth&graphics=${graphics}&ahead=1`,
  seed: [`localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(JSON.stringify(save))})`,
    /* what the page asks of the card, counted from the first line */
    `(()=>{const c=window.__gl={sizes:[],made:0,links:0,sub:0,subMs:0,js:[],still:[],long:0};const P=WebGL2RenderingContext.prototype;
      const w=(n,f)=>{const o=P[n];P[n]=function(...a){const t=performance.now();const r=o.apply(this,a);f(performance.now()-t,a);return r}};
      w('bufferData',(ms,a)=>{c.made+=1;c.sizes.push((a[1]&&a[1].byteLength||a[1]))});w('linkProgram',()=>{c.links+=1});w('bufferSubData',(ms)=>{c.sub+=1;c.subMs+=ms});
      const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=(f)=>raf((t)=>{const s=performance.now();const m=c.subMs;f(t);c.js.push([performance.now()-s,c.subMs-m]);/* the same small sum every frame: what this machine adds by itself */const q=performance.now();let k=0;for(let i=0;i<60000;i+=1)k+=i%7;c.k=k;c.still.push(performance.now()-q)})})()`],
});
try {
  await page.until('window.__shellReady === true', 90000);
  await page.evaluate("(()=>{const u=window.__ui;u.firstRun=false;u.craftGate=false;u.mode='freestyle';u.show('title');u.act('fly');return 1})()");
  await page.evaluate(`(()=>{const L=[[-48,3],[250,3],[250,60],[90,60]].map(([x,z])=>[x,z===3?-3:z]);let i=0,x=L[0][0],z=L[0][1];
    window.__leg=0;window.__pilot=(d)=>{while(d>0&&i+1<L.length){const [tx,tz]=L[i+1];const l=Math.hypot(tx-x,tz-z);if(l<=d){x=tx;z=tz;d-=l;i+=1;continue}x+=(tx-x)/l*d;z+=(tz-z)/l*d;d=0;__setCam(x,z>50?26:5,z,x+(tx-x)/l*20,z>50?14:6,z+(tz-z)/l*20)}window.__leg=i;return i+1>=L.length};window.__pilot(0.01);return 1})()`);
  /* the few metres from the start to the street */
  await page.until('__ahead().asked===0&&__ahead().queue.length===0', 30000);
  /* the quad's own propeller shadow is made the first time any map sees it:
   * seen now, so what is counted below is the streets */
  await page.evaluate("(()=>{__mapScene().traverse((o)=>{if(o.name==='prop-view-shadow')o.frustumCulled=false});return 1})()");
  await page.sleep(500);
  await page.evaluate('(()=>{const a=__ahead();a.stats.tickMs=[];a.stats.did=[];window.__turn0=a.turn;a.stats.late=0;a.stats.starved=0;a.stats.workerMs=[];a.stats.bytes=0;Object.assign(__gl,{sizes:[],made:0,links:0,sub:0,subMs:0,js:[],still:[]});window.__done=false;const go=()=>{window.__done=__pilot(0.5);if(!window.__done)requestAnimationFrame(go)};requestAnimationFrame(go);return 1})()');
  await page.until('window.__done', 150000);
  /* where the flight ended, the walls are solid to the shell and the plant
   * holds what the shell does */
  const wall = JSON.parse(await page.evaluate(`(()=>{const c=__ahead().solid;const e=__simModule().e;return JSON.stringify([c.count,e.sim_world_count(),c.sweepPoint(90,26,60,90,-1,60,0.1),c.sweepPoint(90,26,60,90,-1,72,0.1)])})()`));
  /* every triangle on the card is one the worker made: the same three
   * corners in a row, wherever the slots were cut */
  const torn = JSON.parse(await page.evaluate(`(()=>{let n=0,bad=0;for(const q of __ahead().squares.values())for(const u of Object.values(q.up)){if(!u.done)continue;const all=new Set();const p=u.src.pos;const key=(a,i)=>a.slice(i,i+9).join();for(let i=0;i<p.length;i+=9)all.add(key(p,i));for(const m of u.slots){const g=m.geometry;const a=g.attributes.position.array;for(let i=0;i<g.drawRange.count*3;i+=9){n+=1;bad+=all.has(key(a,i))?0:1}}}return JSON.stringify([n,bad])})()`));
  const r = JSON.parse(await page.evaluate('JSON.stringify({...__ahead().stats,gl:__gl,free:__ahead().free.length,turns:__ahead().turn-__turn0,render:__renderStats()})'));
  const at = (v, q) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * q))].toFixed(2);
  const added = r.tickMs;
  console.log(`  ${added.length} frames, ${r.workerMs.length} squares made in flight, ${(r.bytes / 1e6).toFixed(1)} MB copied, ${r.free} slots spare`);
  console.log(`  a square in the worker: median ${at(r.workerMs, 0.5)} ms, worst ${at(r.workerMs, 1)} ms`);
  console.log(`  ahead.js a frame: median ${at(added, 0.5)} ms, 99th ${at(added, 0.99)}, worst ${at(added, 1)}`);
  for (const d of ['wish', 'solids', 'swap', 'copy']) {
    const v = added.filter((x, i) => r.did[i] === d);
    console.log(`    ${d}: ${v.length} frames, median ${at(v, 0.5)}, 99th ${at(v, 0.99)}, worst five ${[...v].sort((a, b) => b - a).slice(0, 5).map((x) => x.toFixed(1)).join(' ')}`);
  }
  console.log(`  solids gathered ${r.turns} times, ${r.solids} the last time; the whole frame's own script: median ${at(r.gl.js.map((v) => v[0]), 0.5)} ms`);
  console.log(`  a fixed sum in the same frames, for comparison: median ${at(r.gl.still, 0.5)} ms, 99th ${at(r.gl.still, 0.99)}, worst ${at(r.gl.still, 1)}`);
  const up = r.gl.js.map((v) => v[1]);
  console.log(`  handing bytes to the driver: 99th ${at(up, 0.99)} ms, worst ${at(up, 1)}`);
  say(r.workerMs.length > 40, 'squares were made while flying', `${r.workerMs.length}`);
  say(torn[0] > 0 && torn[1] === 0, 'every triangle drawn is one that was made', `${torn[1]} of ${torn[0]} torn`);
  say(r.gl.made === 0, 'no buffer made in flight', `${r.gl.made} ${r.gl.sizes.slice(0, 3).join(' ')}`);
  say(r.gl.links === 0, 'no shader compiled in flight', `${r.gl.links}`);
  say(r.late === 0, 'no square reached before it was there', `${r.late}`);
  say(r.starved === 0, 'the pool never ran out', `${r.starved}`);
  say(Number(at(added, 0.99)) < 1, 'under a millisecond in 99 frames of 100', at(added, 0.99));
  say(wall[0] > 200 && wall[0] === wall[1], 'the plant has the solids the shell has', `${wall[0]} and ${wall[1]}`);
  say(wall[2] > 0 && wall[3] > 0, 'a street that was made in flight is solid', wall.slice(2).map((v) => v.toFixed(2)).join(' '));
  say(!page.errors.filter((e) => !/3100|ERR_CONN/.test(e)).length, 'no page error', page.errors.slice(0, 2).join(' '));
} finally {
  await page.close();
}
process.exit(failed ? 1 : 0);
