/*
 * crowd-check.js: `npm run check:crowd`. The crowd beside a downhill track,
 * heard by a machine: src/game/ridecrowd.js rendered without a sound card, a
 * rider going past one group of people at 14 m/s, and what comes out
 * measured. That it swells as they come up to it, is loudest beside it, is in
 * the ear it stands on, drops away behind, and that where nobody stands there
 * is nothing at all.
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

import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let failures = 0;
function check(name, cond, detail = '') {
  failures += cond ? 0 : 1;
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const page = await openPage({ root: ROOT, width: 300, height: 200, url: '/tests/browser/harness.html' });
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
} catch (e) {
  check('the crowd check ran through', false, String((e && e.stack) || e).slice(0, 600));
} finally {
  await page.close();
}
console.log(failures ? `crowd: ${failures} FAILED` : 'crowd: PASS');
process.exit(failures ? 1 : 0);
