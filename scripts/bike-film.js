#!/usr/bin/env node
/*
 * bike-film.js: the riders a pilot films on a downhill track, ridden and kept:
 * src/maps/downhill/film/ID.js. Five riders, two runs each, by the game's own
 * bike and the hands of scripts/lib/bikerider.js.
 *
 * Each goes down SEEDS times and two of those are kept: the ones that finish
 * near everybody else's time, so a take is as long whoever it is of. And as
 * somebody comes off now and then, two of the ten on a track are runs with a
 * fall in them that was got up from and ridden on from.
 *
 *   npm run film:bikes -- dhstein dhloup     or --all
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
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { courseOf } from '../src/maps/downhill/course.js';
import { HILL_IDS } from '../src/maps/registry.js';
import { HZ, encode } from '../src/maps/downhill/filmed.js';
import { realCourse } from '../src/maps/downhill/real/course.js';
import { RideModel } from '../src/game/ridemodel.js';
import { answerQuadPicker, openPage } from '../tests/lib/page.js';
import { MANNERS, rideRun } from './lib/bikerider.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ids = process.argv.includes('--all') ? HILL_IDS : process.argv.slice(2).filter((a) => !a.startsWith('--'));
const LICENCE = (await readFile(fileURLToPath(import.meta.url), 'utf8')).match(/ \* This file is part of[\s\S]*?\n \*\//)[0];
const SEEDS = 14;
/* the order they come down in */
const ORDER = [0, 1, 3, 4, 2];
const FALLS = 2;

/* The course of a track, off its own file. */
export async function hillOf(id) {
  return id === 'dhsteps' || id === 'dhridge' ? courseOf(id) : realCourse((await import(`../src/maps/downhill/real/${id}.js`)).SPEC);
}

/* One run as ../src/maps/downhill/filmed.js plays it. `lies` as in rideRun: on
 * the way there from where it fell, the recording goes with the bike. */
export function recorded(course, who, seed, lies = null) {
  const log = [];
  const air = [];
  const falls = [];
  const pose = {};
  let n = 0;
  let up = null;
  let fall = null;
  const cm = (v) => Math.round(v * 100) / 100;
  const put = (m) => {
    const p = m.pose(pose);
    const brake = Math.round((m.down > 0 ? 0 : m.braking || 0) * 4);
    const was = log[log.length - 1];
    if (m.down > 0 && was) {
      /* while they are down the fall has them, and how they were when it began is
       * not to be run into how they get up */
      const k = lies ? 1 - Math.min(1, m.down / fall.ms) : 0;
      /* away at what it was doing, and slower till it lies */
      const slid = k * k * (3 - 2 * k);
      const off = lies ? (k * (1 - k) * (1 - k) * fall.v * fall.ms) / 1000 : 0;
      const s0 = lies ? fall.s0 : p.s;
      const d0 = lies ? fall.d0 : p.d;
      log.push([s0 + off + (lies ? lies.s - s0 : 0) * slid, d0 + (lies ? lies.d - d0 : 0) * slid, ...was.slice(2, 8), 0]);
      return;
    }
    log.push([p.s, p.d, p.pitch, p.roll, p.yaw, p.steer, p.whip, p.tuck, brake * 2 + (p.pedal ? 1 : 0)]);
  };
  const EVERY = 240 / HZ;
  const o = rideRun(course, who, seed, (m, t) => {
    if (n === 0) {
      put(m);
    }
    n += 1;
    const ms = Math.round(t * 1000);
    if (m.air && !up) {
      /* from the step before, when the wheels were still on the lip */
      up = [ms - 4, 0, cm(m.pose(pose).y - m.vy * 0.004), cm(m.vy), 0];
    } else if (!m.air && up) {
      up[1] = ms;
      up[4] = cm(m.pose(pose).y);
      if (up[1] - up[0] > 40) {
        air.push(up);
      }
      up = null;
    }
    if (m.event === 'crash') {
      const f = m.fell1;
      fall = { v: f.v, ms: f.ms, s0: m.s, d0: m.d };
      falls.push([ms, cm(f.v), cm(f.vy), cm(f.psi), Math.round(f.ms), cm(f.turn), cm(f.over), f.dug ? 1 : 0]);
    }
    if (n % EVERY === 0) {
      put(m);
    }
  }, lies);
  log.push(log[log.length - 1]);
  return { ...o, log, air, falls, fell: o.falls };
}

/*
 * WHERE EACH OF THEM ENDS UP. A fall is worked out by ../src/maps/downhill/
 * tumble.js on the ground as it is drawn, with its trees and its rails, which
 * is there in a page and not here. So the page is asked, and what comes back is
 * where the bike lies, on the track: { r, lies: { s, d } }. One that ends off it,
 * down a bank or a long way from its rider is not one to film: nobody runs back
 * from there and rides on.
 */
async function lain(id, runs) {
  if (!runs.length) {
    return [];
  }
  const page = await openPage({
    root, width: 320, height: 200, url: `/index.html?map=${id}&fly=1&unlock=1`,
    seed: ['window.webfpvDesktop = {};', "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, realPhysicsTold: true }));"],
  });
  const ask = (js) => page.evaluate(`(async () => { ${js} })()`);
  const until = async (js) => {
    for (let i = 0; i < 600; i += 1) {
      if (await ask(js).catch(() => false)) {
        return;
      }
      await new Promise((r) => {
        setTimeout(r, 200);
      });
    }
    throw new Error(`${id} did not come up`);
  };
  try {
    await until(`const m = window.__map && window.__map(); return Boolean(window.__shellReady && m && m.ready && m.id === '${id}');`);
    await answerQuadPicker(page, 20000).catch(() => {});
    await until("return window.__ui.screen === 'flight'");
    await ask("window.__ui.onRide('start'); return 1;");
    await until('return Boolean(window.__ride && window.__ride())');
    const data = runs.map((r) => ({
      who: r.who, over: r.ms, n: r.log.length, air: r.air, falls: r.falls, text: encode(r.log),
    }));
    const ends = await ask(`
      const { playedOf } = await import('/src/maps/downhill/filmed.js');
      const { legAt, pointAt } = await import('/src/maps/downhill/course.js');
      const r = window.__ride();
      const course = r.course;
      const F = playedOf(course, ${JSON.stringify(data)});
      const q = {};
      const p = {};
      const on = (x, z, s0) => {
        let best = [0, 0, 1e9];
        for (let s = s0 - 12; s < s0 + 40; s += 0.1) {
          pointAt(course, s, p);
          const gone = Math.hypot(x - p.x, z - p.z);
          if (gone < best[2]) {
            best = [s, (x - p.x) * p.hz - (z - p.z) * p.hx, gone];
          }
        }
        return best;
      };
      return F.runs.map((run, k) => {
        const fell = ${JSON.stringify(data.map((d) => d.falls[0]))}[k];
        for (let t = fell[0]; t < fell[0] + fell[4]; t += 16) {
          F.at(k, t, q);
          r.bikes.poseBike(1, q.x, q.z, q.hx, q.hz, q, q.s, q.steer);
        }
        const b = r.bikes.bikes[1];
        const M = b.tumble.bike;
        const J = b.tumble.joints;
        const at = (x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
        const bike = at(0, 0.35, 0);
        const hip = at(J[0], J[1], J[2]);
        const [s, d] = on(bike[0], bike[2], q.s);
        const c = on(hip[0], hip[2], q.s);
        return { s, d, half: r.model.halfAt(s, legAt(course, s)), rise: bike[1] - r.model.ground(s), apart: Math.hypot(hip[0] - bike[0], hip[2] - bike[2]), hip: [c[0], c[1], hip[1] - r.model.ground(c[0])] };
      });`);
    const c = await hillOf(id);
    const m = new RideModel(c, 'manual');
    return ends.map((e, k) => {
      /* on from a little further down, which is the way it is pushed, and not
       * into a gap or off the lip of one from a stand */
      let s = e.s + 0.8;
      for (const o of m.holes) {
        s = s > o.a - 9 && s < o.b + 0.6 ? o.b + 0.6 : s;
      }
      return { r: runs[k], e, lies: { s, d: Math.max(-1.2, Math.min(1.2, e.d)) } };
    }).filter(({ e, lies }) => Math.abs(e.d) < e.half + 0.6 && Math.abs(e.rise) < 0.8 && Math.abs(e.hip[2]) < 0.9 && Math.abs(e.d - lies.d) < 2.6 && lies.s - e.s < 7 && e.apart < 7);
  } finally {
    await page.close();
  }
}

export async function picked(id, say = () => {}) {
  const course = await hillOf(id);
  /* one that comes down a hand short is put on the landing's edge in a step,
   * which is quick to ride and a jump of a metre to look at */
  const all = MANNERS.map((_, who) => Array.from({ length: SEEDS }, (__, i) => recorded(course, who, i + 1)).filter((r) => !r.wobbles.some((w) => w.endsWith('Cased it'))));
  const clean = all.map((L) => L.filter((r) => !r.falls.length && r.wobbles.length < 3));
  const mid = clean.flat().map((r) => r.ms).sort((a, b) => a - b)[Math.floor(clean.flat().length / 2)];
  const near = (a, b) => Math.abs(a.ms - mid) - Math.abs(b.ms - mid);
  /* two each, and not two alike: the one nearest the rest, and of those not far
   * off it the one with the most in it that the first has not */
  const kept = clean.map((L) => {
    const [first, ...more] = L.sort(near);
    const odd = (r) => r.ways.filter((w, i) => w !== first.ways[i]).length + 3 * Math.abs(r.mistakes.length - first.mistakes.length) - Math.abs(r.ms - mid) / 1000;
    return [first, more.sort((a, b) => odd(b) - odd(a))[0]];
  });
  const fell = [];
  const falls = async (runs) => {
    const once = runs.filter((r) => r.falls.length === 1 && r.trouble.length < 3);
    fell.push(...(await lain(id, once)).map(({ r, lies }) => recorded(course, r.who, r.seed, lies))
      .filter((r) => r.falls.length === 1 && r.trouble.length < 3 && r.ms < mid * 1.1));
  };
  const how = (r) => r.fell[0].replace(/^\d+ /, '');
  const where = (r) => parseInt(r.fell[0], 10);
  /* two of them who are not the same rider, and best not the same fall nor in
   * the same place: a pilot who films all ten sees both */
  const pair = () => {
    let best = null;
    for (const a of fell) {
      for (const b of fell) {
        if (a.who < b.who) {
          const worth = (how(a) !== how(b) ? 4 : 0) + (Math.abs(where(a) - where(b)) > 200 ? 2 : 0) - (a.ms + b.ms) / mid;
          if (!best || worth > best.worth) {
            best = { worth, two: [a, b], unlike: how(a) !== how(b) && Math.abs(where(a) - where(b)) > 200 };
          }
        }
      }
    }
    return best;
  };
  await falls(all.flat());
  for (let more = SEEDS + 1; more < SEEDS * 12 && !(pair() || {}).unlike; more += SEEDS) {
    /* a track where most of them ended down the bank, or all the same way: the
     * ones who fall go again */
    await falls([0, 2, 3, 4].flatMap((w) => Array.from({ length: SEEDS }, (_, i) => recorded(course, w, more + i))));
  }
  for (const r of (pair() || { two: fell.slice(0, FALLS) }).two) {
    kept[r.who][1] = r;
  }
  /* round and round, and the second time in another order: nobody follows
   * themselves, and the first a pilot sees is a clean one */
  const runs = [...ORDER.map((w) => kept[w][0]), ...ORDER.map((_, i) => kept[ORDER[(i * 2 + 1) % 5]][1])];
  for (const r of runs) {
    say(`  ${MANNERS[r.who].name.padEnd(6)} seed ${String(r.seed).padStart(2)}  ${(r.ms / 1000).toFixed(1)} s, ${r.whips} whips in ${r.flights} jumps, ${r.pumps} pumps, ${r.mistakes.length} mistakes${r.fell.length ? `, FELL ${r.fell.join('; ')}` : ''}`);
  }
  return runs;
}

if (process.argv[1] && process.argv[1].endsWith('bike-film.js')) {
  await mkdir(join(root, 'src/maps/downhill/film'), { recursive: true });
  for (const id of ids) {
    console.log(id);
    const runs = await picked(id, console.log);
    const text = `/*
 * The runs a pilot films at \`${id}\`, for ../filmed.js. Ridden by
 * scripts/bike-film.js, and ridden again when the track or the bike is changed.
 * Made, not written.
 *
${LICENCE}

export default [
${runs.map((r) => `  {
    who: ${r.who}, seed: ${r.seed}, over: ${r.ms}, n: ${r.log.length},
    air: ${JSON.stringify(r.air)},
    falls: ${JSON.stringify(r.falls)},
    text: ${JSON.stringify(encode(r.log))},
  },
`).join('')}];
`;
    await writeFile(join(root, 'src/maps/downhill/film', `${id}.js`), text);
    console.log(`  ${Math.round(text.length / 1024)} KB`);
  }
}
