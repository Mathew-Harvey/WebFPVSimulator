/*
 * teaser.js: npm run teaser -- <track id>. Films assets/teasers/<id>.mp4, the
 * eight silent seconds a locked track plays on the web when it is picked
 * (src/share/steamlock.js), from the game itself and with nobody at the
 * controls: a race among the bots, two drift cars on one line, a bike down the
 * hill, a surfer through the barrel.
 *
 *   npm run teaser -- gtparco            one track
 *   npm run teaser -- --game=surf        every track of a game
 *   npm run teaser -- --all              every track there is
 *   npm run teaser -- gtparco --stills   one picture a cut and no film: for
 *                                        trying a file of moments out
 *   --out=DIR                            somewhere other than assets/teasers
 *   --frames=DIR                         and the pictures it was made of kept
 *
 * WHAT IT CUTS BETWEEN is scripts/teasers/<id>.json, one file a track so that
 * two people never edit the same one, and moments of its own choosing where
 * there is none. docs/mini-games-pattern.md has the format.
 *
 * HOW. The page is in capture mode (src/capture.js), so a frame is a thirtieth
 * of a second however long it took to draw. The run is played through with
 * nothing drawn, which takes seconds, and the game's own film of it is what is
 * photographed (scripts/lib/teaserpage.js). 240 pictures and then one encode.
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

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TRACKS } from '../src/maps/tracks.js';
import { openPage } from '../tests/lib/page.js';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FPS = 30;
const SECONDS = 8;
/* --stills --big is stills the size of a loading picture (assets/cover), to
 * pick one from, and its card (assets/thumbs) from another. */
const BIG = process.argv.includes('--big') && process.argv.includes('--stills');
const WIDE = BIG ? 1600 : 960;
const TALL = BIG ? 900 : 540;
const GOOD = 1000 * 1000;
const MOST = 1.6 * 1024 * 1024;
const CAMS = ['heli', 'trackside', 'chase', 'seat'];
const SURF = ['tube', 'mouth', 'lip', 'ahead', 'side', 'lens'];
/* Where no file says: a different lens on each of them, the road first. */
const USUAL = {
  car: [['trackside', 2], ['heli', 2], ['seat', 1.6], ['chase', 2.4]],
  drift: [['trackside', 2.2], ['heli', 1.9], ['seat', 1.5], ['trackside', 2.4]],
  bike: [['trackside', 2], ['chase', 2], ['seat', 1.6], ['trackside', 2.4]],
  surf: [['heli', 2.4], ['mouth', 3.2], ['tube', 2.4]],
};

const opt = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const has = (k) => process.argv.includes(`--${k}`);
const every = Object.keys(TRACKS).flatMap((game) => TRACKS[game].map((t) => ({ game, ...t })));
const named = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const wanted = has('all') ? every : every.filter((t) => named.includes(t.id) || t.game === opt('game'));
const out = resolve(opt('out') || join(ROOT, 'assets/teasers'));

for (const n of named) {
  if (!every.some((t) => t.id === n)) {
    console.log(`no track is called ${n}: ${every.map((t) => t.id).join(' ')}`);
    process.exit(1);
  }
}
if (!wanted.length) {
  console.log(`npm run teaser -- <track id> | --game=${Object.keys(TRACKS).join('|')} | --all\n${every.map((t) => t.id).join(' ')}`);
  process.exit(1);
}

/* The cuts a track's file asks for, held to what there is to ask for and to
 * the length of a teaser. */
function readFile(t) {
  const at = join(ROOT, 'scripts/teasers', `${t.id}.json`);
  if (!existsSync(at)) {
    return { set: {}, moments: null };
  }
  const f = JSON.parse(readFileSync(at, 'utf8'));
  const cams = t.game === 'surf' ? [...CAMS, ...SURF] : CAMS;
  for (const m of f.moments || []) {
    if (!(m.at >= 0 && m.at <= 1.98) || !cams.includes(m.cam) || !(m.seconds >= 0.8)) {
      throw new Error(`scripts/teasers/${t.id}.json: ${JSON.stringify(m)}. "at" is a fraction of the lap, run or wave, "cam" one of ${cams.join(', ')}, "seconds" 0.8 or more`);
    }
  }
  return { set: f.set || {}, moments: f.moments && f.moments.length ? f.moments : null };
}

function lengthen(moments) {
  const all = moments.reduce((a, m) => a + m.seconds, 0);
  return moments.map((m) => ({ ...m, seconds: (m.seconds * SECONDS) / all }));
}

/* Smaller until it is a good size, and not so small that it looks it. */
function encode(frames, to) {
  for (let crf = 20; ;) {
    execFileSync('ffmpeg', [
      '-y', '-v', 'error', '-framerate', String(FPS), '-i', join(frames, '%04d.jpg'),
      '-an', '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-profile:v', 'high', '-crf', String(crf),
      '-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-g', '60', '-movflags', '+faststart', to,
    ]);
    const size = statSync(to).size;
    if (size <= GOOD || (crf >= 30 && size <= MOST) || crf >= 38) {
      return { crf, size };
    }
    /* six of these halve a film, near enough to go straight there; 30 is
     * where it still looks like the game, so it is tried before past it, and
     * past it by no more than the limit asks */
    const want = crf + Math.max(1, Math.ceil(6 * Math.log2(size / (crf < 30 ? GOOD : MOST))));
    crf = Math.min(crf < 30 ? 30 : 38, want);
  }
}

async function film(t) {
  const { set, moments } = readFile(t);
  const began = Date.now();
  const settings = { graphics: 'high', graphicsAuto: false, airframeAsked: true, reduceMotion: false };
  const page = await openPage({
    root: ROOT, width: WIDE, height: TALL, url: `/index.html?capture=1&seed=${set.seed || 1}&map=${t.map}&craft=5inch&fly=1&unlock=1`,
    seed: [`localStorage.setItem('webfpv.settings.v3', ${JSON.stringify(JSON.stringify(settings))});`],
  });
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails).slice(0, 700));
    }
    return r.result.value;
  };
  const frames = opt('frames') ? resolve(opt('frames'), t.id) : await mkdtemp(join(tmpdir(), 'teaser-'));
  await rm(frames, { recursive: true, force: true });
  await mkdir(frames, { recursive: true });
  let n = 0;
  const shot = async () => {
    const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 }, page.sessionId);
    n += 1;
    await writeFile(join(frames, `${String(n).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
  };
  try {
    await page.until("Boolean(window.__capture)", 60000);
    /* onto the ground, past the quad picker, and off the quad */
    await ev(`const C = window.__capture; await C.ready(); const u = window.__ui; const q = () => document.querySelector('.qp-page');
      for (let i = 0; i < 40 && !q() && u.screen !== 'flight'; i += 1) await C.step(1);
      if (q()) { await C.step(40); for (const k of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(k, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })); }
      for (let i = 0; i < 90 && u.screen !== 'flight'; i += 1) await C.step(1);
      if (!window.__ride()) u.onRide('start'); return 1;`);
    await page.until('(window.__capture.step(1), Boolean(window.__ride()))', 60000);
    await ev(`const s = document.createElement('style'); s.textContent = '#ui, .gs, .mini-toast, #loading { visibility: hidden !important; }'; document.head.append(s); window.__capture.hide({ hud: true }); await window.__capture.step(2); return 1;`);
    const up = await ev(`window.__T = await import('/scripts/lib/teaserpage.js'); return window.__T.play(${JSON.stringify(t.game)}, ${JSON.stringify(set)});`);
    const cuts = lengthen(moments || USUAL[t.game].map(([cam, seconds], i) => ({ at: up.best[i % up.best.length], cam, seconds })));
    console.log(`${t.id}: ${(up.ms / 1000).toFixed(1)} s played by ${((Date.now() - began) / 1000).toFixed(0)} s${up.pick ? `, wave ${up.pick.k} hand ${up.pick.seed}${up.pick.things ? `, ${up.pick.seconds.toFixed(1)} s: ${up.pick.things.join(', ')}` : ''}` : ''}${moments ? '' : ', no file of moments: its own'}`);
    let at = 0;
    for (const m of cuts) {
      const c = await ev(`const c = window.__T.cue(${JSON.stringify(m)}); await window.__capture.step(2, 0.5); return c;`);
      const from = Math.round(at * FPS);
      at += m.seconds;
      const count = Math.round(at * FPS) - from;
      console.log(`  ${m.cam.padEnd(9)} at ${c.at.toFixed(3)} for ${m.seconds.toFixed(1)} s (${(c.t0 / 1000).toFixed(1)} s in)${c.score === null ? '' : `, in sight ${c.score}`}${c.look ? `, the surfer ${(c.look.small * 100).toFixed(0)} to ${(c.look.large * 100).toFixed(0)} % of its height${Object.entries(c.look.bad).map(([k, v]) => `, ${k.toUpperCase()} ${v} of 25`).join('')}` : ''}`);
      if (has('stills')) {
        for (const [skip, name] of [[1, 'its start'], [(count >> 1) - 2, 'its middle'], [(count >> 1) - 3, 'its end']]) {
          await ev(`window.__T.skip(${skip}); await window.__capture.step(1, ${1000 / FPS}); return 1;`);
          await shot();
          console.log(`    ${String(n).padStart(4, '0')}.jpg ${name}`);
        }
        continue;
      }
      for (let i = 0; i < count; i += 1) {
        await ev(`await window.__capture.step(1, ${1000 / FPS}); return 1;`);
        await shot();
      }
    }
    const fault = await ev('return window.__frameFault ? window.__frameFault.message : "";');
    if (fault) {
      throw new Error(`the page stopped: ${fault}`);
    }
  } finally {
    await page.close();
  }
  if (has('stills')) {
    console.log(`  ${n} stills in ${frames}`);
    return true;
  }
  await mkdir(out, { recursive: true });
  const to = join(out, `${t.id}.mp4`);
  const e = encode(frames, to);
  if (!opt('frames')) {
    await rm(frames, { recursive: true, force: true });
  }
  console.log(`  ${to}: ${(e.size / 1e6).toFixed(2)} MB at crf ${e.crf}, ${((Date.now() - began) / 1000).toFixed(0)} s in all`);
  return e.size <= MOST;
}

let bad = 0;
for (const t of wanted) {
  try {
    if (!await film(t)) {
      bad += 1;
      console.log(`  over ${(MOST / 1e6).toFixed(2)} MB: shorter cuts, or a quieter picture`);
    }
  } catch (e) {
    bad += 1;
    console.log(`${t.id}: ${e.message}`);
  }
}
process.exitCode = bad ? 1 : 0;
