/*
 * water-check.js: what goes into the water, held to what water does. The
 * bodies (src/game/afloat.js) are asked in Node: where their energy goes, how
 * fast they sink, that a harder fall is a bigger splash and that nothing is
 * canned. Then a quad is dropped into the water of real maps in the real page
 * (src/game/water.js, src/render/splash.js), and put down on what stands over it.
 *
 *   node scripts/water-check.js [--only=body,page] [--maps=dock,city | --maps=all]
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
import { quadBody } from '../src/game/afloat.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';
import { openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3).split(',').filter(Boolean);
const only = new Set(arg('only'));

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  passed += ok ? 1 : 0;
  failed += ok ? 0 : 1;
  console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const G = 9.81;
const FLAT = (x, y, z, out) => {
  out.top = 0;
  out.vx = 0;
  out.vy = 0;
  out.vz = 0;
  out.thin = 1;
};
/* pitched by a and rolled by b */
const lying = (a, b) => {
  const [s, c, u, w] = [Math.sin(a / 2), Math.cos(a / 2), Math.sin(b / 2), Math.cos(b / 2)];
  return [s * w, s * u, c * u, c * w];
};
const energy = (b) => 0.5 * b.m * (b.vx ** 2 + b.vy ** 2 + b.vz ** 2) + 0.5 * (b.I[0] * b.wx ** 2 + b.I[1] * b.wy ** 2 + b.I[2] * b.wz ** 2) + b.m * G * b.y;

if (!only.size || only.has('body')) {
  console.log('a quad in still water');
  const go = (v, down, q, secs = 3, kg = 0.71, across = 0.29) => {
    const b = quadBody(kg, across);
    b.put(0, 0.05, 0, 0, -down, -v, q);
    const E0 = energy(b);
    const r = { most: -Infinity, wet: 0, turn: 0, first: 0, up: 0 };
    for (let i = 0; i < secs * 240; i += 1) {
      b.step(1 / 240, FLAT);
      r.most = Math.max(r.most, energy(b) - E0);
      r.turn = Math.max(r.turn, Math.hypot(b.wx, b.wy, b.wz));
      if (i === 24) r.first = b.given;
      if (i > 24) r.up = Math.max(r.up, b.y);
    }
    return Object.assign(r, {
      b, y: b.y, z: b.z, v: Math.hypot(b.vx, b.vy, b.vz), vy: b.vy,
    });
  };
  /* water that stands still can take speed off a quad and never give it any:
   * whatever it is thrown in as */
  let gave = -Infinity;
  let odd = 0;
  let worst = 0;
  for (let i = 0; i < 400; i += 1) {
    const h = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
    const r = go(45 * h(1), 1 + 30 * h(2), lying((h(3) - 0.5) * 6, (h(4) - 0.5) * 6), 2.5);
    gave = Math.max(gave, r.most);
    odd += Number.isFinite(r.y + r.v) && r.b.q.every(Number.isFinite) ? 0 : 1;
    worst = Math.max(worst, r.v);
  }
  check('the water never gives it anything it did not bring', gave < 0.8, `${gave.toFixed(2)} J at the most, of 400 ways in up to 160 km/h`);
  check('and it always ends up slow, and somewhere', odd === 0 && worst < 3, `${worst.toFixed(1)} m/s after two and a half seconds at the most`);
  const drop = go(0, 1, lying(0, 0), 6);
  check('it sinks, for it is heavier than the water it pushes away, and no faster than one does', drop.vy < -0.25 && drop.vy > -1.2, `${(-drop.vy).toFixed(2)} m/s`);
  const [soft, mid, hard] = [2, 8, 25].map((v) => go(0, v, lying(0, 0)).first);
  check('the harder it hits the more it throws up', soft < mid && mid < hard && hard > 20 * soft, `${soft.toFixed(0)}, ${mid.toFixed(0)} and ${hard.toFixed(0)} J in a tenth of a second at 2, 8 and 25 m/s`);
  const belly = go(0, 20, lying(0, 0), 0.4);
  const nose = go(0, 20, lying(-1.5, 0), 0.4);
  check('nose first it goes deeper than flat', nose.y < belly.y - 0.15, `${(-nose.y).toFixed(2)} m against ${(-belly.y).toFixed(2)} m, 0.4 s after`);
  const skim = go(30, 1.5, lying(0.2, 0), 1);
  const dig = go(30, 1.5, lying(-0.6, 0), 1);
  check('fast and flat it goes on over the top further than nose down, which digs in', -skim.z > -dig.z * 1.4, `${(-skim.z).toFixed(1)} m on against ${(-dig.z).toFixed(1)} m`);
  const heavy = go(0, 10, lying(0, 0), 0.5, 1.4);
  const light = go(0, 10, lying(0, 0), 0.5, 0.35);
  check('a heavy one is stopped less soon than a light one', heavy.y < light.y - 0.05, `${(-heavy.y).toFixed(2)} m and ${(-light.y).toFixed(2)} m down`);
  const tiny = go(2, 4, lying(0, 0.2), 2, 0.03, 0.1);
  check('and a whoop does it all as small as it is', Number.isFinite(tiny.v) && tiny.v < 1.5 && tiny.first < 1, `${tiny.first.toFixed(2)} J`);
}

/* Where there is water, and what it is about each of these: open sea with a dock
 * to land on, a canal and a pool and a lake in one town, a pond in a garden, a
 * lake up a mountain, and a wave. */
const MAPS = ['dock', 'city', 'house', 'alps', 'surf'];
const ALL = [...MAPS, 'factory', 'shiokaze', 'towers', 'dunes', 'arctic', 'hotaru', 'touge', 'fest', 'goats', 'sunny', 'park', 'sana', 'kaza', 'airfield', 'cedar', 'hayate', 'fmx', 'yume', 'gtring', 'gteifel', 'dhsteps', 'dhridge', 'dhours', 'surfmotu', 'surfstair', 'surffog', 'surfbank', 'surfforte', 'surfcannon', 'surfniho', 'surfbanshee'];

async function onMap(id) {
  console.log(`in the page: ${id}`);
  const set = { graphics: 'low', graphicsAuto: false, airframeAsked: true };
  const page = await openPage({
    root: ROOT, width: 480, height: 270, url: `/index.html?capture=1&seed=1&map=${id}&craft=5inch&fly=1&unlock=1`, seed: [`localStorage.setItem('${SETTINGS_KEY}', ${JSON.stringify(JSON.stringify(set))});`],
  });
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  try {
    await page.until('Boolean(window.__capture)', 60000);
    await ev(`const C = window.__capture; await C.ready(); const u = window.__ui; const q = () => document.querySelector('.qp-page');
      for (let i = 0; i < 40 && !q() && u.screen !== 'flight'; i += 1) await C.step(1);
      if (q()) { await C.step(40); for (const k of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(k, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })); }
      for (let i = 0; i < 90 && u.screen !== 'flight'; i += 1) await C.step(1);
      window.__drawOff(true); return 1;`);
    const surf = id.startsWith('surf');
    /* the widest triangle of each height there is any water at */
    const pools = surf ? [{ x: 60, y: 0, z: -30 }] : await ev(`const W = window.__water(); if (!W) return []; const T = W.tris; const by = {};
      for (let i = 0; i < W.count; i += 1) {
        const o = i * 9; const x = (T[o] + T[o + 2] + T[o + 4]) / 3; const z = (T[o + 1] + T[o + 3] + T[o + 5]) / 3; const y = (T[o + 6] + T[o + 7] + T[o + 8]) / 3;
        const a = Math.abs((T[o + 2] - T[o]) * (T[o + 5] - T[o + 1]) - (T[o + 4] - T[o]) * (T[o + 3] - T[o + 1])) / 2;
        const b = by[Math.round(y)] = by[Math.round(y)] || { area: 0, best: 0 }; b.area += a;
        const l = window.__wetLevel(x, y + 3, z); if (l > -1e6 && a > b.best) Object.assign(b, { best: a, x, z, y: l });
      } return Object.values(by).filter((b) => b.best > 0).sort((a, b) => b.area - a.area).slice(0, 3);`);
    check('there is water there', pools.length > 0, `${pools.length} heights of it`);
    let n = 0;
    for (const p of pools) {
      const r = await ev(`const C = window.__capture; const o = { fault: null, frames: 0, deep: 0, made: 0 };
        window.__placeCraft(${p.x}, ${p.y} + ${surf ? 7 : 3}, ${p.z});
        for (let i = 0; i < 200; i += 1) {
          window.__stick(0, 0, 0, 0); await C.step(1, 1000 / 30); const d = window.__dunk();
          const said = [...document.querySelectorAll('.osd-alt > span')].filter((e) => !e.hidden && getComputedStyle(e).display !== 'none').map((e) => e.textContent).join('');
          if (!d && !o.frames) { o.said = said; } else if (!d) { o.after = said; }
          if (d) { o.frames += 1; o.deep = Math.max(o.deep, d.level - d.y); o.made = Math.max(o.made, d.wet ? d.size : 0); o.spin = d.spin; } else if (o.frames) break;
        }
        const f = window.__frameFault; o.fault = f ? f.message : null; o.landed = window.__craftState().landed; o.mode = window.__craftState().mode;
        await C.step(5, 1000 / 30); o.again = Boolean(window.__dunk()); return o;`);
      n += 1;
      check(`it goes in, throws up a splash, sinks and is back (${n})`, r.frames > 30 && r.frames < 110 && r.made > 0.8 && r.made < 4 && r.deep > 0.3 && r.landed && !r.again && r.mode === 'flight' && !r.fault, JSON.stringify(r));
      /* it said 15 m up, down to the sand, on the way into the sea */
      check('and the height on the screen was over the water all the way in', /above the water/.test(r.said) && parseFloat(r.said) < 3, r.said);
    }
    if (id === 'dock') {
      /* what stands over the water is dry */
      const r = await ev(`const C = window.__capture;
        let wet = false; for (let i = 0; i < 60; i += 1) { await C.step(1, 1000 / 30); wet = wet || Boolean(window.__dunk()); } return { wet, landed: window.__craftState().landed };`);
      check('and a quad on the dock is not in it', !r.wet && r.landed);
    }
    const wrong = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|Failed to load resource/.test(e));
    check('nothing went wrong on the page', wrong.length === 0, wrong.slice(0, 2).join(' '));
  } catch (e) {
    check(`${id} can be looked at at all`, false, e.message);
  } finally {
    await page.close();
  }
}

if (!only.size || only.has('page')) {
  const asked = arg('maps');
  for (const id of asked.includes('all') ? ALL : (asked.length ? asked : MAPS)) {
    await onMap(id);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
