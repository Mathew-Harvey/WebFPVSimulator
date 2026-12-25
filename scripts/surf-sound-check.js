/*
 * surf-sound-check.js: `npm run check:surfsound`. The big wave, heard by a
 * machine: src/game/surfsound.js rendered without a sound card, beside a wave
 * that comes down the reef the way the game's does, and what comes out held to
 * recordings of the real thing. That its top and its bottom are where a real
 * breaking wave has them, that it rises and falls, that it is louder near than
 * far and loudest inside it, that under the water there is only the deep of it,
 * and that what goes round goes round without a tick. And whoever else is out
 * there: the ski over the quiet before a wave, a cheer over the wave.
 *
 * WHAT IT IS HELD TO, an octave at a time: the lowest and the highest that five
 * recordings of waves breaking on rock and wall have there, dB under the whole
 * (freesound.org 376794, 384359, 384360, 412308 and 795445, all Creative
 * Commons 0, measured 2026-12-25), and three more either way for a wave that is
 * four times as tall.
 *
 * Whether it SOUNDS like the sea is for a pair of ears.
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

import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let failures = 0;
function check(name, cond, detail = '') {
  failures += cond ? 0 : 1;
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const REAL = {
  125: [-13.8, -6], 250: [-7.6, -5.6], 500: [-8, -5.3], 1000: [-9.6, -6], 2000: [-14.3, -8.7], 4000: [-20.2, -11.7], 8000: [-23.3, -14.2],
};
const MORE = 3;
const SR = 44100;
const db = (v) => 10 * Math.log10(v + 1e-14);

/* How much of `x` is in each octave of REAL, dB under all of it. */
function octaves(x) {
  const N = 4096;
  const sums = new Float64Array(N / 2);
  for (let at = 0; at + N <= x.length; at += N) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      let j = 0;
      for (let b = 1, k = N >> 1; k; b <<= 1, k >>= 1) {
        j |= i & b ? k : 0;
      }
      re[j] = x[at + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    }
    for (let h = 1; h < N; h *= 2) {
      for (let k = 0; k < h; k += 1) {
        const c = Math.cos((Math.PI * k) / h);
        const s = -Math.sin((Math.PI * k) / h);
        for (let i = k; i < N; i += 2 * h) {
          const r = re[i + h] * c - im[i + h] * s;
          const q = re[i + h] * s + im[i + h] * c;
          re[i + h] = re[i] - r;
          im[i + h] = im[i] - q;
          re[i] += r;
          im[i] += q;
        }
      }
    }
    for (let i = 0; i < N / 2; i += 1) {
      sums[i] += re[i] ** 2 + im[i] ** 2;
    }
  }
  const all = sums.reduce((a, v) => a + v, 0);
  const out = {};
  for (const hz of Object.keys(REAL).map(Number)) {
    let s = 0;
    for (let i = Math.ceil((hz / Math.SQRT2 / SR) * N); i < (hz * Math.SQRT2 * N) / SR; i += 1) {
      s += sums[i];
    }
    out[hz] = db(s / all);
  }
  return out;
}
const loud = (x) => db(x.reduce((a, v) => a + v * v, 0) / x.length);
/* the loud of it over the quiet of it, a fifth of a second at a time */
function swing(x) {
  const n = SR / 5;
  const l = [];
  for (let i = 0; i + n <= x.length; i += n) {
    l.push(loud(x.subarray(i, i + n)));
  }
  l.sort((a, b) => a - b);
  return l[Math.floor(l.length * 0.9)] - l[Math.floor(l.length * 0.1)];
}

const page = await openPage({ root: ROOT, width: 300, height: 200, url: '/tests/browser/harness.html' });
const ev = (js) => page.evaluate(`(async () => { ${js} })()`);

/* The second wave of the set at Ryujin Point, from an ear that goes along with
 * where the lip is landing, `out` metres in front of it: a surfer's, or a
 * quad's. What comes out is both ears together. */
const HEAR = `
  const W = await import('/src/maps/surf/wave.js');
  const SS = await import('/src/game/surfsound.js');
  const SR = ${SR};
  const B = W.makeBreak('heavy', W.RYUJIN);
  const hear = async ({ from = 22, secs = 18, out = 10, up = 3, more = {}, none = false, stand = null, cheer = 0 }) => {
    const ctx = new OfflineAudioContext(2, secs * SR, SR);
    Object.defineProperty(ctx, 'state', { get: () => 'running' });
    const asked = window.fetch;
    if (none) { window.fetch = () => Promise.reject(new Error('none')); }
    const s = new SS.SurfSound({ ctx, preMaster: ctx.destination, enabled: true, mix: { effects: 1, wind: 0.5 } });
    await SS.seaOf(ctx).ready;
    if (more.folk) { s.asked = true; s.folk = await SS.folkOf(ctx).ready; }
    window.fetch = asked;
    let crashes = 0;
    const crash = s.crash.bind(s);
    s.crash = (...a) => { crashes += 1; crash(...a); };
    const r = { v: 0, lean: 0, tube: 0, air: true, down: false, under: false, crowd: 0, high: B.size.h, ...more };
    const t0 = B.period + from;
    for (let i = 0; i < secs * 60; i += 1) {
      ctx.suspend(i / 60).then(() => {
        const t = t0 + i / 60;
        const z = B.raw.peelZ(1, t - B.raw.fall);
        SS.whereSea(B, t, B.crestX(1, t) + out, up, stand === null ? (z + 6) * B.dir : stand, 0, -1, r);
        s.frame(1000 / 60, r, false);
        if (cheer && i === cheer * 60) { s.cheer(true, 120, 0.5); }
        OfflineAudioContext.prototype.resume.call(ctx);
      });
    }
    const b = await ctx.startRendering();
    const L = b.getChannelData(0);
    const R = b.getChannelData(1);
    const o = new Float32Array(L.length);
    for (let i = 0; i < o.length; i += 1) { o[i] = (L[i] + R[i]) / 2; }
    const u = new Uint8Array(o.buffer);
    let q = '';
    for (let i = 0; i < u.length; i += 32768) { q += String.fromCharCode(...u.subarray(i, i + 32768)); }
    return { crashes, sea: Boolean(s.sea), pcm: btoa(q) };
  };`;
const hear = async (o) => {
  const r = await ev(`${HEAR} return hear(${JSON.stringify(o)});`);
  const u = Buffer.from(r.pcm, 'base64');
  return { ...r, x: new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)).subarray(SR) };
};

try {
  console.log('surf: the big wave, as a surfer hears it');
  const size = statSync(new URL('../assets/surf/sea.mp3', import.meta.url)).size;
  check('the file it is heard from is a small one', size < 360000, `${Math.round(size / 1000)} kB`);
  const near = await hear({});
  check('and it is in', near.sea);
  const o = octaves(near.x);
  check('beside the lip it has its bottom, its middle and its top where a real wave has them', Object.entries(REAL).every(([hz, [a, b]]) => o[hz] > a - MORE && o[hz] < b + MORE), Object.entries(o).map(([hz, v]) => `${hz} Hz ${v.toFixed(1)}`).join(', '));
  check('stretches of lip come down, some of them, and not like a clock', near.crashes > 6 && near.crashes < 30, `${near.crashes} in 18 s`);
  /* somebody who stays where they are, as whoever held the microphone did, and
   * the wave going by them */
  const come = await hear({ from: 14, secs: 30, stand: 0 });
  check('it rises and falls as one does', swing(come.x) > 8, `${swing(come.x).toFixed(1)} dB from the quiet of it to the loud`);
  const far = await hear({ out: 150, up: 14 });
  check('from the channel it is a long way off', loud(near.x) - loud(far.x) > 8, `${(loud(near.x) - loud(far.x)).toFixed(1)} dB under it`);
  const tube = await hear({ out: 2, more: { tube: 1, air: false, v: 16 } });
  const by = await hear({ out: 2, more: { air: false, v: 16 } });
  check('in the barrel it is louder than beside it, and darker', loud(tube.x) > loud(by.x) + 1 && octaves(tube.x)[8000] < octaves(by.x)[8000] - 1.5, `${(loud(tube.x) - loud(by.x)).toFixed(1)} dB more, and ${(octaves(by.x)[8000] - octaves(tube.x)[8000]).toFixed(1)} less of the top`);
  const under = await hear({ out: 2, more: { under: true, down: true } });
  const u = octaves(under.x);
  const top = (l) => db(10 ** (l[2000] / 10) + 10 ** (l[4000] / 10) + 10 ** (l[8000] / 10));
  check('under the water there is the deep of it and next to nothing over that', top(u) < top(o) - 12 && loud(under.x) < loud(by.x) - 2, `${(top(o) - top(u)).toFixed(0)} dB less from 1400 Hz up, ${(loud(by.x) - loud(under.x)).toFixed(1)} dB less in all`);
  /* whoever else is out there */
  const folk = statSync(new URL('../assets/surf/folk.mp3', import.meta.url)).size;
  check('the ski, the people and the boats are a small file of their own', folk < 180000, `${Math.round(folk / 1000)} kB`);
  const rope = { from: -3, secs: 4 };
  const on = { folk: true, skiSide: 0.2, pull: -2, v: 16, air: false };
  const alone = await hear({ ...rope, more: { ...on, ski: 0 } });
  const tow = await hear({ ...rope, more: { ...on, ski: 0.74 } });
  check('on the rope the ski is what is heard', loud(tow.x) - loud(alone.x) > 6, `${(loud(tow.x) - loud(alone.x)).toFixed(1)} dB over the sea before the wave stands up`);
  const wave = await hear({ secs: 5, more: { ...on, ski: 0 } });
  const saw = await hear({ secs: 5, cheer: 2, more: { ...on, ski: 0 } });
  const part = (x) => x.subarray(1.6 * SR, 3.2 * SR);
  const voice = (x) => { const l = octaves(x); return db(10 ** (l[1000] / 10) + 10 ** (l[2000] / 10)) + loud(x); };
  check('a big one is cheered loud enough to be heard beside the lip, and no louder than it', voice(part(saw.x)) - voice(part(wave.x)) > 2 && loud(part(saw.x)) - loud(part(wave.x)) < 3, `${(voice(part(saw.x)) - voice(part(wave.x))).toFixed(1)} dB more where voices are, ${(loud(part(saw.x)) - loud(part(wave.x))).toFixed(1)} in all`);
  const none = await hear({ none: true });
  check('and with no file there is a roar all the same', !none.sea && loud(none.x) > loud(near.x) - 12, `${(loud(near.x) - loud(none.x)).toFixed(1)} dB under it`);
  /* the end of each that goes round against the beginning of it: the step there
   * beside the steps there are anywhere in it */
  const seams = await ev(`
    const SS = await import('/src/game/surfsound.js');
    const c = new OfflineAudioContext(1, 44100, 44100);
    const sea = (await SS.seaOf(c).ready).getChannelData(0);
    const folk = (await SS.folkOf(c).ready).getChannelData(0);
    return [...Object.entries(SS.PIECES).map((e) => [...e, sea]), ['ski', SS.SKI, folk]].map(([k, [at, n], d]) => {
      const a = Math.round(at * 44100); const b = Math.round((at + n) * 44100);
      let s = 0; for (let i = a + 1; i < b; i += 1) { s = Math.max(s, Math.abs(d[i] - d[i - 1])); }
      return [k, Math.abs(d[a] - d[b - 1]) / s];
    });`);
  check('what goes round has no tick in it', seams.every(([, v]) => v < 0.7), seams.map(([k, v]) => `${k} ${v.toFixed(2)} of its longest step`).join(', '));
} catch (e) {
  check(String(e.message || e), false);
} finally {
  await page.close();
}
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
