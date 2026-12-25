/*
 * bikesound-check.js: `npm run check:bikesound`. The downhill bike itself,
 * heard by a machine: src/game/ridesound.js rendered without a sound card and
 * what comes out measured. That there is no tyre in the air and there is a hub,
 * that the hub is still while the cranks drive and buzzes as fast as the wheel's
 * teeth go by, that a tyre is louder the faster it goes and no two grounds
 * sound the same, that a brake, a slide and a spring thrown in are heard, that
 * a ride goes on without the file, and that a quad hears a bike go by. People
 * are check:crowd's.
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

/* `secs` of a ride that is `at(t)` in everything it is not told, no wind: its
 * level a tenth of a second at a time, dB, and how much of the last two seconds
 * is over 3 kHz and under 300 Hz, dB. */
const RIDE = `
  const { RideSound, PIECES } = await import('/src/game/ridesound.js');
  const SR = 44100;
  const db = (x) => Math.round(100 * Math.log10(x + 1e-12)) / 10;
  const ride = async (secs, at, end) => {
    const ctx = new OfflineAudioContext(1, secs * SR, SR);
    Object.defineProperty(ctx, 'state', { get: () => 'running' });
    const s = new RideSound({ ctx, preMaster: ctx.destination, enabled: true, mix: { effects: 1, wind: 0 } });
    await s.v.ready;
    let shots = 0;
    const made = ctx.createBufferSource.bind(ctx);
    for (let i = 0; i < secs * 60; i += 1) {
      ctx.suspend(i / 60).then(async () => {
        const r = { v: 12, air: false, surface: 'dirt', braking: 0, pedalling: 1, scrape: 0, slip: 0, lean: 0, jolt: 0, down: false, crowd: 0, walls: 0, ...at(i / 60) };
        if (s.on) { s.frame(1000 / 60, r, false); }
        if (i === 6) { ctx.createBufferSource = () => { shots += 1; return made(); }; }
        if (end) { await end(i, s); }
        ctx.resume();
      });
    }
    const d = (await ctx.startRendering()).getChannelData(0);
    const n = SR / 10; const l = [];
    for (let i = 0; i + n <= d.length; i += n) { let e = 0; for (let j = 0; j < n; j += 1) { e += d[i + j] ** 2; } l.push(db(e / n)); }
    let peak = 0; for (const x of d) { peak = Math.max(peak, Math.abs(x)); }
    /* one pole each way is enough to tell a click from a drum */
    let lo = 0; let m = 0; let hi2 = 0; let lo2 = 0; let all = 0;
    for (let i = d.length - 2 * SR; i < d.length; i += 1) { lo += (d[i] - lo) * 0.042; m += (d[i] - m) * 0.35; lo2 += lo * lo; hi2 += (d[i] - m) ** 2; all += d[i] ** 2; }
    /* how fast it ticks: the beat of what is over 3 kHz, 20 to 400 a second */
    let q = 0; let e = 0; const E = [];
    for (let i = d.length - 2 * SR, k = 0; i < d.length; i += 1, k += 1) { q += (d[i] - q) * 0.35; e += Math.abs(d[i] - q); if (k % 44 === 43) { E.push(e); e = 0; } }
    const mean = E.reduce((a, b) => a + b, 0) / E.length; let best = 0; let tick = 0;
    for (let f = 20; f <= 400; f += 1) { let a = 0; let b = 0; E.forEach((x, k) => { a += (x - mean) * Math.cos(2 * Math.PI * f * k * 44 / SR); b += (x - mean) * Math.sin(2 * Math.PI * f * k * 44 / SR); }); const p = a * a + b * b; if (p > best) { best = p; tick = f; } }
    return { l, peak, low: db(lo2 / all), high: db(hi2 / all), tick, shots, real: Boolean(s.real), on: s.on, nodes: s.nodes.length };
  };
  const mid = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };`;

try {
  console.log('bike: what it sounds of, as its rider hears it');
  const file = await ev(`${RIDE}
    const ctx = new OfflineAudioContext(1, 44100, 44100);
    const b = await ctx.decodeAudioData(await (await fetch('/assets/bike/ride.mp3')).arrayBuffer());
    const d = b.getChannelData(0); const out = {};
    for (const [n, [a, len]] of Object.entries(PIECES)) {
      let e = 0; const i = Math.round(a * SR); const k = Math.round((a + len) * SR);
      for (let j = i; j < k; j += 1) { e += d[j] ** 2; }
      /* What the ear gets where it goes round is the step from the end to the
       * beginning, beside the step to what came after it: a click in an mp3 is
       * never twice the same, and that is not one */
      let far = 0; const size = Math.sqrt(e / (k - i)) * 8; for (let j = 0; j < 8; j += 1) { far += Math.abs(d[k + j] - d[i + j]); }
      out[n] = [db(e / (k - i)), Math.round(100 * far / size) / 100];
    }
    return out;`);
  const level = Object.entries(file);
  check('every piece is in the file', level.length === 12 && level.every(([, [l]]) => l > -30 && l < -12), JSON.stringify(file));
  check('and whatever goes round goes round with no step bigger than its own level', level.filter(([n]) => !n.startsWith('slap')).every(([, [, seam]]) => seam < 1), level.map(([, [, s]]) => s).join(' '));

  const air = await ev(`${RIDE} const a = await ride(5, (t) => ({ v: 12, air: t > 2 && t < 3.5, pedalling: 0 })); return { ...a, before: mid(a.l.slice(8, 19)), up: mid(a.l.slice(23, 34)), after: mid(a.l.slice(38, 49)) };`);
  check('off the ground the tyres stop, and what is left is the hub', air.real && air.before - air.up > 6 && air.up > -48 && air.after - air.up > 6, `${air.before}, ${air.up} in the air, ${air.after} dB`);
  const driven = await ev(`${RIDE} const a = await ride(3, () => ({ v: 9, air: true, pedalling: 1 })); return mid(a.l.slice(10));`);
  check('with the cranks round there is no hub', driven < -80, `${driven} dB`);
  const hubs = await ev(`${RIDE} const o = []; for (const v of [3, 6, 9, 14]) { const a = await ride(4, () => ({ v, air: true, pedalling: 0 })); o.push([v, a.tick]); } return o;`);
  check('it ticks as fast as the wheel\'s teeth go by', hubs.every(([v, t]) => [1, 2].some((k) => Math.abs(t / k - (v * 48) / 2.3) < 7)), hubs.map((h) => h.join(' m/s ')).join(', '));

  const speed = await ev(`${RIDE} const o = []; for (const v of [4, 8, 16]) { const a = await ride(3, () => ({ v, surface: 'loam' })); o.push(mid(a.l.slice(8))); } return o;`);
  check('twice as fast is a good deal louder, and again', speed[1] - speed[0] > 5 && speed[1] - speed[0] < 13 && speed[2] - speed[1] > 5 && speed[2] - speed[1] < 13, `${speed.join(', ')} dB at 4, 8 and 16 m/s`);
  const grounds = await ev(`${RIDE} const o = {}; for (const surface of ['cobble', 'stone', 'stairs', 'wood', 'dirt', 'rock', 'hard', 'loam', 'grass']) { const a = await ride(3, () => ({ surface })); o[surface] = [mid(a.l.slice(8)), a.low, a.high]; } return o;`);
  const g = Object.values(grounds);
  check('no ground is silent and none drowns the rest', Math.max(...g.map((q) => q[0])) - Math.min(...g.map((q) => q[0])) < 12 && g.every((q) => q[0] > -42), JSON.stringify(grounds));
  check('boards drum and loose stone does not, and rock is sharper than soft earth', grounds.wood[1] - grounds.dirt[1] > 4 && grounds.rock[2] - grounds.loam[2] > 2);

  const extra = await ev(`${RIDE} const plain = await ride(3, () => ({ v: 9 })); const brake = await ride(3, () => ({ v: 9, braking: 1 })); const skid = await ride(3, () => ({ v: 9, slip: 0.7 })); const hit = await ride(3, (t) => ({ v: 9, jolt: Math.abs(t - 1.5) < 0.02 ? 16 : 1 })); const film = await ride(3, (t) => ({ v: 9, jolt: Math.abs(t - 1.5) < 0.02 ? 900 : 1 }));
    return { plain: mid(plain.l.slice(8)), brake: mid(brake.l.slice(8)), skid: mid(skid.l.slice(8)), hit: [hit.shots, Math.max(...hit.l.slice(14, 18)) - mid(hit.l)], none: plain.shots, film: film.shots, peak: Math.max(plain.peak, brake.peak, skid.peak, hit.peak) };`);
  check('a brake is heard, and a slide more', extra.brake - extra.plain > 0.6 && extra.skid - extra.plain > 2, JSON.stringify(extra));
  check('a spring thrown in is a knock and the chain, once, and a film that is cut is neither', extra.hit[0] - extra.none === 2 && extra.hit[1] > 1.5 && extra.film === extra.none, `${extra.hit[0] - extra.none}, ${extra.film - extra.none}`);
  check('nothing is over the top', extra.peak < 0.9, extra.peak.toFixed(2));

  const gone = await ev(`${RIDE} const a = await ride(3, () => ({}), async (i, s) => { if (i === 90) { s.dispose(); await new Promise((d) => setTimeout(d, 400)); } }); return [a.nodes, a.l.at(-1)];`);
  check('it stops when the ride is left', gone[0] === 0 && gone[1] < -90, gone.join(', '));
  const lost = await ev(`${RIDE} const f = window.fetch; window.fetch = () => Promise.reject(new Error('gone')); const a = await ride(3, () => ({})).finally(() => { window.fetch = f; }); return [a.real, mid(a.l)];`);
  check('without the file a ride still sounds', lost[0] === false && lost[1] > -45, lost.join(', '));

  /* the hill itself, with nobody riding (src/game/rideplace.js) */
  const places = await ev(`const { PLACES, placeOf, LONG, RATE } = await import('/src/game/rideplace.js'); const o = {};
    for (const id of Object.keys(PLACES)) { for (const dark of [false, true]) { const p = placeOf(id, dark); let n = 0; while (!p.next() && n < 99) { n += 1; } const d = p.data; let e = 0; let peak = 0; let bad = 0; for (const x of d) { e += x * x; peak = Math.max(peak, Math.abs(x)); bad += Number.isFinite(x) ? 0 : 1; }
      o[id + (dark ? ' night' : '')] = [d.length === LONG * RATE && !bad, Math.round(1000 * Math.sqrt(e / d.length)) / 1000, Math.round(100 * peak) / 100, Math.round(100 * Math.abs(d[0] - d[d.length - 1]) / d.reduce((m, x, k) => (k ? Math.max(m, Math.abs(x - d[k - 1])) : m), 0)) / 100, d.slice(9000, 9400).join().length + d.slice(200000, 200400).join().length]; } } return o;`);
  const P = Object.entries(places);
  check('all ten hills have a sound of their own by day and by night', P.length === 20 && P.every(([, q]) => q[0] && q[1] > 0.05 && q[1] < 0.35 && q[2] < 2.2) && new Set(P.map(([, q]) => q.slice(1).join())).size >= 19, JSON.stringify(places));
  check('and goes round with no step bigger than there is in it anywhere', P.every(([, q]) => q[3] <= 1), P.map(([, q]) => q[3]).join(' '));
  const hill = await ev(`${RIDE} const { RidePlace } = await import('/src/game/rideplace.js');
    const at = async (still, v, dark) => { const ctx = new OfflineAudioContext(1, 8 * SR, SR); Object.defineProperty(ctx, 'state', { get: () => 'running' }); const s = new RideSound({ ctx, preMaster: ctx.destination, enabled: true, mix: { effects: 1, wind: 0 } }, null, false, 'dhhollow'); const made = [];
      for (let i = 0; i < 8 * 30; i += 1) { ctx.suspend(i / 30).then(() => { s.frame(1000 / 30, { v: 0, air: true, surface: 'dirt', braking: 0, pedalling: 1, scrape: 0, slip: 0, lean: 0, jolt: 0, down: false, crowd: 0, walls: 0, dark, still: still && i < 60, ...(i < 60 ? {} : { v }) }, false); if (s.around.now && !made.length) { made.push(i); } ctx.resume(); }); }
      const d = (await ctx.startRendering()).getChannelData(0); let e = 0; for (let i = 3 * SR; i < 8 * SR; i += 1) { e += d[i] ** 2; } return [db(e / (5 * SR)), made[0] ?? -1]; };
    return { stood: await at(true, 0, false), fast: await at(true, 15, false), never: await at(false, 0, false), night: await at(true, 0, true) };`);
  check('it is made on the set up page, heard at the gate and gone at speed', hill.stood[1] > 0 && hill.stood[0] > -52 && hill.stood[0] < -26 && hill.stood[0] - hill.fast[0] > 12 && hill.never[1] === -1 && hill.night[0] > -52, JSON.stringify(hill));

  /* from a quad that stands still beside the track with a bike going by, from
   * the left to the right, and then a page over it */
  const past = await ev(`
    const { RidePast } = await import('/src/game/ridesound.js');
    const SR = 44100;
    const secs = 14;
    const ctx = new OfflineAudioContext(2, secs * SR, SR);
    Object.defineProperty(ctx, 'state', { get: () => 'running' });
    const out = ctx.createGain(); out.connect(ctx.destination);
    let on = 0; const plug = out;
    const bike = { on: true, x: -72, y: 0, z: -3, v: 12, air: 0, brake: 0, lean: 0, fell: null, springs: { spins: true } };
    const own = { ...bike, x: 0, z: 0, on: true };
    const dh = { crowds: null, bikes: { bikes: [bike, own], playerBike: 1, under: () => 'dirt' } };
    const p = new RidePast(dh);
    const audio = { ctx, preMaster: plug, enabled: true, mix: { effects: 1, wind: 1 } };
    const camera = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
    p.hear(audio, 100, camera, true); await p.sound.v.ready;
    const asked = []; const frame = p.sound.frame.bind(p.sound);
    p.sound.frame = (...a) => { asked.push(a[0]); frame(...a); };
    for (let i = 1; i < secs * 60; i += 1) {
      ctx.suspend(i / 60).then(() => { bike.x = -72 + 12 * i / 60; if (i === 780) { on = asked.length; } p.hear(audio, 1000 / 60, camera, i > 720); ctx.resume(); });
    }
    const b = await ctx.startRendering(); const L = b.getChannelData(0); const R = b.getChannelData(1);
    const db = (d, a, z) => { let e = 0; for (let i = a * SR; i < z * SR; i += 1) { e += d[i] ** 2; } return Math.round(100 * Math.log10(e / ((z - a) * SR) + 1e-12)) / 10; };
    return { far: db(L, 1, 2), nearL: db(L, 5, 5.7), nearR: db(R, 5, 5.7), overL: db(L, 6.3, 7), overR: db(R, 6.3, 7), by: Math.max(db(L, 5.8, 6.2), db(R, 5.8, 6.2)), quiet: db(L, 13, 14), asked: asked.length, off: p.off, still: asked.length - on };`);
  check('from a quad a bike is loudest as it goes by', past.by > past.far + 12, `${past.by} dB, and ${past.far} from sixty metres`);
  check('and it comes from the side it is on', past.nearL > past.nearR + 4 && past.overR > past.overL + 4, `left ${past.nearL} to ${past.nearR}, then ${past.overL} to ${past.overR} dB`);
  check('under a page nothing of it is heard or worked out', past.quiet < -90 && past.off && past.still === 0, `${past.quiet} dB`);
  check('and it is asked ten times a second and no more', past.asked > 80 && past.asked < 150, `${past.asked} times in 13 s`);
} catch (e) {
  check('the bike check ran through', false, String((e && e.stack) || e).slice(0, 600));
} finally {
  await page.close();
}
console.log(failures ? `bike: ${failures} FAILED` : 'bike: PASS');
process.exit(failures ? 1 : 0);
