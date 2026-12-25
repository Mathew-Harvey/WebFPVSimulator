/*
 * crowd-check.js: `npm run check:crowd`. The crowd beside a downhill track,
 * heard by a machine: src/game/ridecrowd.js rendered without a sound card, a
 * rider going past one group of people at 14 m/s, and what comes out
 * measured. That it swells as they come up to it, is loudest beside it, is in
 * the ear it stands on, drops away behind, and that where nobody stands there
 * is nothing at all. And the stands beside a drift track, which are the same
 * people (src/game/drift/stands.js): that they shout for a car that is
 * sideways and only murmur for one that is not.
 *
 * Whether it SOUNDS like a race is for a pair of ears.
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

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let failures = 0;
function check(name, cond, detail = '') {
  failures += cond ? 0 : 1;
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const page = await openPage({ root: ROOT, width: 300, height: 200, url: '/tests/browser/harness.html' });
/* this page has no list of where three.js is, and the gallery's has */
const { imports } = JSON.parse((await readFile(new URL('../src/props/gallery.html', import.meta.url), 'utf8')).match(/<script type="importmap">([^<]*)</)[1]);
await page.evaluate(`const m = document.createElement('script'); m.type = 'importmap'; m.textContent = ${JSON.stringify(JSON.stringify({ imports }))}; document.head.append(m);`);
const ev = (js) => page.evaluate(`(async () => { ${js} })()`);

/* A rider on a straight line past whoever `cells` puts beside it: the level
 * of each quarter second in each ear, dB, and what was counted. */
const RIDE = `
  const { RideSound } = await import('/src/game/ridesound.js');
  const { groupsOf, PIECES } = await import('/src/game/ridecrowd.js');
  const SR = 44100;
  const ride = async (cells, secs, v, end, crowdOnly = true) => {
    const ctx = new OfflineAudioContext(2, secs * SR, SR);
    Object.defineProperty(ctx, 'state', { get: () => 'running' });
    const s = new RideSound({ ctx, preMaster: ctx.destination, enabled: true, mix: { effects: 1, wind: 0 } }, cells);
    await s.side.v.ready;
    const got = { most: 0, horns: 0, left: 0, sent: 0, ready: s.side.ready };
    const shot = s.side.shot.bind(s.side);
    s.side.shot = (...a) => { got.horns += a[0] === 'roar' ? 0 : 1; shot(...a); };
    const side = s.side;
    if (crowdOnly) { const g = ctx.createGain(); g.gain.value = 0.5; g.connect(ctx.destination); side.out = g; s.out.disconnect(); }
    for (let i = 0; i < secs * 60; i += 1) {
      ctx.suspend(i / 60).then(async () => {
        const z = -v * (i / 60);
        const r = { v, air: false, surface: 'dirt', braking: 0, pedalling: 1, scrape: 0, slip: 0, down: false, crowd: 0, walls: 0, ear: { x: 0, z, rx: 1, rz: 0 } };
        if (s.on) { s.frame(1000 / 60, r, false); }
        got.most = Math.max(got.most, side.live.length);
        if (end) { await end(i, s, got); }
        ctx.resume();
      });
    }
    const b = await ctx.startRendering();
    const lv = (c) => { const d = b.getChannelData(c); const n = SR / 4; const o = []; for (let i = 0; i + n <= d.length; i += n) { let e = 0; for (let j = 0; j < n; j += 1) { e += d[i + j] ** 2; } o.push(Math.round(100 * Math.log10(e / n + 1e-12)) / 10); } return o; };
    let peak = 0;
    for (const c of [0, 1]) { for (const x of b.getChannelData(c)) { peak = Math.max(peak, Math.abs(x)); } }
    return { ...got, l: lv(0), r: lv(1), peak };
  };`;

try {
  console.log('crowd: the people beside a downhill track, as a rider hears them');
  const file = await ev(`${RIDE}
    const ctx = new OfflineAudioContext(1, 44100, 44100);
    const b = await ctx.decodeAudioData(await (await fetch('/assets/crowd/trackside.mp3')).arrayBuffer());
    const d = b.getChannelData(0); const out = { secs: b.duration, pieces: {} };
    const rms = (a, z) => { let e = 0; for (let i = Math.round(a * b.sampleRate); i < z * b.sampleRate; i += 1) { e += d[i] ** 2; } return Math.round(100 * Math.log10(e / ((z - a) * b.sampleRate) + 1e-12)) / 10; };
    /* how far a loop's end is from its beginning, beside how far one sample is from the next */
    const seam = (a, z) => { let far = 0, step = 0; const i = Math.round(a * b.sampleRate), k = Math.round(z * b.sampleRate); for (let j = 0; j < 400; j += 1) { far += Math.abs(d[k + j] - d[i + j]); step += Math.abs(d[i + j]); } return Math.round(100 * far / step) / 100; };
    for (const [n, [a, l]] of Object.entries(PIECES)) { out.pieces[n] = [rms(a, a + l), n === 'cheer' || n === 'bells' ? seam(a, a + l) : 0]; }
    return out;`);
  check('the file holds all six pieces, and none of them is empty', Object.keys(file.pieces).length === 6 && Object.values(file.pieces).every(([l]) => l > -32 && l < -10), JSON.stringify(file));
  check('and the two that go round end where they begin', file.pieces.cheer[1] < 0.35 && file.pieces.bells[1] < 0.35, `${file.pieces.cheer[1]} and ${file.pieces.bells[1]}`);

  /* one group on the right, 84 m down a track ridden at 14 m/s: beside it at 6 s */
  const pass = await ev(`${RIDE} return ride([{ x: 4, z: -84, n: 24 }], 13, 14);`);
  const both = pass.l.map((x, i) => Math.max(x, pass.r[i]));
  const top = both.indexOf(Math.max(...both));
  const at = (s) => both[Math.round(s * 4)];
  check('a group is loudest as it is passed', Math.abs(top / 4 - 6) <= 0.75, `at ${top / 4} s, beside it at 6: ${both.join(' ')}`);
  check('it swells on the way there', at(3.5) < at(4.75) && at(4.75) < both[top] && both[top] - at(2.5) > 9, `${at(2.5)}, ${at(3.5)}, ${at(4.75)}, ${both[top]} dB`);
  check('and it has dropped away soon after', both[top] - at(8.5) > 9 && both[top] - at(10.5) > 18, `${at(8.5)} and ${at(10.5)} dB`);
  check('it is in the ear it stands on', pass.r[top] - pass.l[top] > 3, `${pass.r[top]} right, ${pass.l[top]} left`);
  check('nothing is over the top', pass.peak < 0.9, String(pass.peak.toFixed(2)));

  const none = await ev(`${RIDE} return ride([{ x: 4, z: 900, n: 24 }], 3, 14);`);
  check('where nobody stands there is nothing', Math.max(...none.l, ...none.r) < -90 && none.most === 0, `${Math.max(...none.l, ...none.r)} dB`);

  const wall = await ev(`${RIDE} const c = []; for (let i = 0; i < 40; i += 1) { c.push({ x: i % 2 ? 4 : -5, z: -12 * i, n: 9 }); }
    const G = groupsOf(c); const w = await ride(c, 10, 14); return { ...w, groups: G.length, people: G.reduce((a, g) => a + g.n, 0), big: Math.max(...G.map((g) => g.n)), horns0: G.filter((g) => g.horn).length };`);
  check('a wall of people is a crowd at a time, and all of them are in it', wall.people === 360 && wall.big <= 45 && wall.groups >= 8, `${wall.groups} groups, the biggest ${wall.big}`);
  check('never more than four are heard at once', wall.most <= 4 && wall.most >= 3, String(wall.most));
  check('and no horn is let off twice in a pass', wall.horns <= wall.horns0 && wall.horns0 > 0, `${wall.horns} let off, ${wall.horns0} brought`);

  const gone = await ev(`${RIDE} return ride([{ x: 4, z: -30, n: 24 }], 4, 0, async (i, s, got) => { if (i === 120) { const side = s.side; s.dispose(); await new Promise((d) => setTimeout(d, 400)); got.left = side.live.length + side.shots.size; } });`);
  check('it stops when the ride is left', gone.left === 0 && gone.l[14] < -90, `${gone.left} going, ${gone.l[14]} dB`);

  const lost = await ev(`${RIDE} const f = window.fetch; window.fetch = () => Promise.reject(new Error('gone')); const out = await ride([{ x: 4, z: -30, n: 24 }], 2, 14, (i, s) => { s.shot = () => {}; }, false).finally(() => { window.fetch = f; }); return out;`);
  check('without the file a ride goes on', lost.ready === false && lost.l.length === 8, `${lost.l.join(' ')}`);

  /* a rider who comes off in front of them at two seconds and is up at five,
   * beside one who only stops there */
  const fall = (down) => ev(`${RIDE} return ride([{ x: 6, z: 0, n: 24 }], 7, 0, async (i, s) => { if (i === 0) { const f = s.side.frame.bind(s.side); let n = 0; s.side.frame = (dt, ear, d, th) => { n += 1; return f(dt, ear, ${down} && n > 120 && n < 300, th); }; } });`);
  const [off, stood] = await Promise.all([fall(true), fall(false)]);
  const mean = (o, a, z) => { let t = 0; for (let i = a * 4; i < z * 4; i += 1) { t += Math.max(o.l[i], o.r[i]); } return t / ((z - a) * 4); };
  check('they cry out when somebody comes off in front of them', mean(off, 2, 2.75) > mean(stood, 2, 2.75) + 2, `${mean(off, 2, 2.75).toFixed(1)} against ${mean(stood, 2, 2.75).toFixed(1)} dB`);
  check('and go quiet for the fall', mean(off, 4, 5) < mean(stood, 4, 5) - 4, `${mean(off, 4, 5).toFixed(1)} against ${mean(stood, 4, 5).toFixed(1)} dB`);
  check('and are heard again when the rider is up', mean(off, 5.5, 6.5) > mean(off, 4, 5) + 5 && off.peak < 0.95, `${mean(off, 5.5, 6.5).toFixed(1)} dB, peak ${off.peak.toFixed(2)}`);

  console.log('crowd: the stands beside a drift track');
  const stand = (slip, more = '', others = 5) => ev(`const { Stands } = await import('/src/game/drift/stands.js'); const { showOf } = await import('/src/car/drawncar.js');
    const SR = 44100; const S = 8; const ctx = new OfflineAudioContext(2, S * SR, SR);
    Object.defineProperty(ctx, 'state', { get: () => 'running' });
    const st = new Stands({ ctx, preMaster: ctx.destination, enabled: true, mix: { effects: 1 } }, [{ x: 14, z: -80, n: 240 }, { x: -26, z: -90, n: ${others} }]);
    st.build(); await st.side.v.ready; let horns = 0; const shot = st.side.shot.bind(st.side);
    st.side.shot = (...a) => { horns += a[0] === 'roar' ? 0 : 1; shot(...a); };
    for (let i = 0; i < S * 60; i += 1) { ctx.suspend(i / 60).then(() => { const z = -20 * (i / 60); st.frame(1000 / 60, [0, 1, z, 0, 1, z - 1], null, showOf(20, ${slip}, 99), false, false); ${more} ctx.resume(); }); }
    const b = await ctx.startRendering(); let peak = 0;
    const lv = [0, 1].map((c) => { const d = b.getChannelData(c); const o = []; for (let i = 0; i + SR / 2 <= d.length; i += SR / 2) { let e = 0; for (let j = 0; j < SR / 2; j += 1) { e += d[i + j] ** 2; peak = Math.max(peak, Math.abs(d[i + j])); } o.push(Math.round(100 * Math.log10(e / (SR / 2) + 1e-12)) / 10); } return o; });
    return { l: lv[0], r: lv[1], horns, peak };`);
  const [side, straight, roar] = await Promise.all([stand(0.6, '', 1), stand(0), stand(0.6, 'if (i === 240) { st.roar(true, 0.5); }', 1)]);
  const most = (r) => Math.max(...r.l, ...r.r);
  check('a full stand is heard over the road, and is not louder than the car', most(side) > -28 && most(side) < -16, `${most(side)} dB: ${side.r.join(' ')}`);
  check('it shouts for a car that is sideways, and murmurs for one that is not', most(side) - most(straight) > 4, `${most(side)} against ${most(straight)} dB`);
  check('nobody lets off a horn at somebody driving by', straight.horns === 0, String(straight.horns));
  check('it is in the ear it stands on, and swells and drops away', Math.max(...side.r) > Math.max(...side.l) + 2 && Math.max(...side.r) - side.r[0] > 12 && Math.max(...side.r) - side.r[15] > 12);
  check('what a judge calls out they roar at, and nothing is over the top', Math.max(roar.l[8], roar.r[8]) > Math.max(side.l[8], side.r[8]) + 2 && roar.peak < 0.95, `${Math.max(roar.l[8], roar.r[8])} against ${Math.max(side.l[8], side.r[8])} dB, peak ${roar.peak.toFixed(2)}`);

  /* and seen: how high the people by the fence get off the ground in two
   * seconds, for a car that is sideways, one that is not, and a bike */
  const up = await ev(`const THREE = await import('three'); const { buildCrowd } = await import('/src/maps/downhill/crowd.js');
    const people = Array.from({ length: 24 }, (_, i) => ({ x: i * 0.8 - 9, y: 0, z: 0, face: 0 }));
    const out = {}; const M = new THREE.Matrix4(); const eye = new THREE.Vector3(0, 1, 12); const ahead = new THREE.Vector3(0, 0, -1);
    for (const [k, r] of [['side', { show: 0.8 }], ['by', { show: 0 }], ['bike', {}], ['gone', { on: false }]]) {
      const c = buildCrowd(people, { points: [{ x: 0, z: 6, hx: 1, hz: 0 }] }); let top = 0;
      for (let t = 0; t < 2000; t += 50) { c.frame(eye, [{ on: true, x: 0, z: 9, ...r }], 1e5 + t, ahead);
        c.group.traverse((m) => { if (m.isInstancedMesh && m.visible) { for (let i = 0; i < m.count; i += 1) { m.getMatrixAt(i, M); top = Math.max(top, M.elements[13]); } } }); }
      out[k] = Math.round(top * 1000) / 1000; c.dispose();
    } return out;`);
  check('they jump for a car that is sideways, and hardly for one that drives by', up.side > 0.12 && up.by < up.side * 0.6 && up.bike > 0.12 && up.gone < 0.06, JSON.stringify(up));

  /* A FALL IN FRONT OF THEM, three metres to the side of the row's middle:
   * hands to heads, everybody turned to it, nobody jumping, and the row back
   * as it was when the rider is up. */
  const hurt = await ev(`const THREE = await import('three'); const { buildCrowd } = await import('/src/maps/downhill/crowd.js');
    const people = Array.from({ length: 24 }, (_, i) => ({ x: i * 0.8 - 9, y: 0, z: 0, face: 0 }));
    const out = []; const M = new THREE.Matrix4(); const eye = new THREE.Vector3(0, 1, 12); const ahead = new THREE.Vector3(0, 0, -1);
    const c = buildCrowd(people, { points: [{ x: 0, z: 6, hx: 1, hz: 0 }] }); const rider = { on: true, x: 3, z: 6, fell: null };
    const look = () => { const o = { n: 0, aghast: 0, draws: 0, high: 0, off: 0 }; c.group.traverse((m) => { if (m.isInstancedMesh && m.visible) { o.draws += 1; for (let i = 0; i < m.count; i += 1) { m.getMatrixAt(i, M); const e = M.elements; o.n += 1; o.aghast += m.name === 'crowd:6' || m.name === 'crowd:13' ? 1 : 0; o.high = Math.max(o.high, e[13]); const l = Math.hypot(e[0], e[2]); const dx = 3 - e[12]; const dz = 6 - e[14]; o.off += 1 - (e[0] * dx + e[2] * dz) / (l * Math.hypot(dx, dz)); } } }); o.off = Math.round(1000 * o.off / o.n) / 1000; o.high = Math.round(1000 * o.high) / 1000; return o; };
    let t = 1e5; for (const fell of [null, {}, null]) { rider.fell = fell; let high = 0; for (let k = 0; k < 40; k += 1) { t += 90; c.frame(eye, [rider], t, ahead); if (k > 9) { high = Math.max(high, look().high); } } out.push({ ...look(), high }); }
    c.dispose(); return out;`);
  check('a fall in front of them: hands to their heads, and all of them turned to it', hurt[1].aghast > hurt[1].n * 0.4 && hurt[1].off < 0.03 && hurt[1].off < hurt[0].off && hurt[0].aghast === 0, JSON.stringify(hurt));
  check('nobody jumps for it, and it draws no more than before', hurt[1].high < 0.03 && hurt[1].draws <= hurt[0].draws, JSON.stringify(hurt));
  check('and when the rider is up again they are too', hurt[2].aghast === 0 && hurt[2].high > 0.12, JSON.stringify(hurt[2]));

  /* A TRICK LANDED, by a rider who is by them already, thirty metres on: up
   * again for it, for as long as it lasts, and never for one who is down */
  const wow = await ev(`const THREE = await import('three'); const { buildCrowd } = await import('/src/maps/downhill/crowd.js');
    const people = Array.from({ length: 24 }, (_, i) => ({ x: i * 0.8 - 9, y: 0, z: 0, face: 0 }));
    const out = {}; const M = new THREE.Matrix4(); const eye = new THREE.Vector3(0, 1, 12); const ahead = new THREE.Vector3(0, 0, -1);
    for (const [k, r, from] of [['none', {}, 0], ['now', { wow: 1e5 }, 0], ['later', { wow: 1e5 }, 3000], ['fell', { wow: 1e5, fell: {} }, 1000], ['far', { wow: 1e5, x: 80 }, 0]]) {
      const c = buildCrowd(people, { points: [{ x: 0, z: 6, hx: 1, hz: 0 }] }); let top = 0; let draws = 0;
      for (let t = 0; t < 2000; t += 90) { c.frame(eye, [{ on: true, x: 34, z: 6, ...r }], 1e5 + from + t, ahead); draws = 0;
        c.group.traverse((m) => { if (m.isInstancedMesh && m.visible) { draws += 1; for (let i = 0; i < m.count; i += 1) { m.getMatrixAt(i, M); top = Math.max(top, M.elements[13]); } } }); }
      out[k] = [Math.round(top * 1000) / 1000, draws]; c.dispose();
    } return out;`);
  check('a trick landed and the row goes up for it, behind the rider too', wow.now[0] > 0.2 && wow.none[0] < 0.1 && wow.later[0] < 0.1 && wow.far[0] < 0.1, JSON.stringify(wow));
  check('and nobody does for one who is down', wow.fell[0] < 0.12, JSON.stringify(wow));

  /* HOW THEY CHEER, a rider in front of sixty of them: not one row of people
   * with both arms up */
  const ways = await ev(`const THREE = await import('three'); const { buildCrowd } = await import('/src/maps/downhill/crowd.js');
    const people = Array.from({ length: 60 }, (_, i) => ({ x: i * 0.5 - 15, y: 0, z: (i % 3) * -0.8, face: 0 })); const c = buildCrowd(people, { points: [{ x: 0, z: 6, hx: 1, hz: 0 }] });
    const n = {}; let all = 0; for (let k = 0; k < 40; k += 1) { c.frame(new THREE.Vector3(0, 1, 12), [{ on: true, x: 0, z: 6 }], 1e5 + k * 90, new THREE.Vector3(0, 0, -1)); c.group.traverse((m) => { if (m.isInstancedMesh && m.visible) { const p = Number(m.name.split(':')[1]) % 7; n[p] = (n[p] || 0) + m.count; all += m.count; } }); }
    c.dispose(); return { all, share: Object.values(n).map((q) => Math.round((100 * q) / all)).sort((a, b) => b - a) };`);
  check('they cheer in four ways or more, and no one of them is what most do', ways.all > 1000 && ways.share.filter((q) => q >= 8).length >= 4 && ways.share[0] < 45, JSON.stringify(ways));
} catch (e) {
  check('the crowd check ran through', false, String((e && e.stack) || e).slice(0, 600));
} finally {
  await page.close();
}
console.log(failures ? `crowd: ${failures} FAILED` : 'crowd: PASS');
process.exit(failures ? 1 : 0);
