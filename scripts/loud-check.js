#!/usr/bin/env node
/*
 * loud-check.js: the four games on the ground are as loud as each other, a
 * little over a quad, at the volume a new player has.
 *
 *   node scripts/loud-check.js                 all of them, about two minutes
 *   node scripts/loud-check.js --games=surf    one
 *
 * They were not: with the settings as they ship, the race cars, the drift
 * cars and the bikes came out 12 to 16 dB over a hovering quad and as far over
 * the music, because the quad's motors had been turned down more than once at
 * the owner's word and each game was levelled by ear to a figure from before
 * that. Whoever went from one to the other reached for the volume.
 *
 * WHAT IS MEASURED is what reaches the speakers: everything joined to the
 * context's destination goes through the first two filters of a loudness meter
 * (BS.1770's shelf and its high pass) and its mean square over seven seconds
 * of play is read. The music is off, so the record that came round is not in
 * it. The quad is the shipping mix handed a hover's motor speeds.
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
import { openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=')[1];
const games = arg('games', 'dhridge,surf,drift,gtring').split(',');
/* dB over a hovering quad: the star of its game, and not another program. */
const LEAST = 2;
const MOST = 10;

/* From the card, and what drives it: the game's own bot, or a held pedal. */
const CARDS = {
  dhridge: "u.act('gate-dhridge-ride')",
  dhsteps: "u.act('gate-dhsteps-ride')",
  surf: "u.act('gate-surf-ride')",
  gtring: "u.act('gate-gtring-ride')",
  drift: "u.act('mg-play:mg-drive'); for (let i = 0; i < 100 && !document.querySelector('.tp-page'); i += 1) await new Promise((d) => setTimeout(d, 100)); await new Promise((d) => setTimeout(d, 600)); [...document.querySelectorAll('.qp-btn')].find((b) => b.textContent === 'Drive it yourself').click()",
};
const HANDS = {
  dhridge: 'r.read = () => Object.assign(r.sticks, { pedal: 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false });',
  surf: "const { SurfBot } = await import('/src/game/surfbot.js'); const b = new SurfBot(0.9, 5); r.read = () => b.think(r.model, 1 / 60, r.t);",
  gtring: "const m = await import('/src/game/gt/driver.js'); const c = r.player; const d = new m.Driver(c.spec, { ...m.DRIVERS[0], name: 'x' }, 0.9, 5); d.put(c.s, c.d, c.speed); c.model = d.car; c.bot = d;",
  drift: "const { DriftBot, planOf } = await import('/src/game/drift/bot.js'); r.begin('run'); r.count = 0; r.countSaid = 0; const b = new DriftBot(r.C, planOf(r.C, 1), 3); r.hold.step = (dt, car, ask) => { r.me.input.most = 0; return ask.steer; }; r.readHands = function () { const i = b.drive(1 / 60, this.me.car, null); Object.assign(this.me.input, { throttle: i.throttle, brake: i.brake, steer: i.steer, hand: i.hand, clutch: 0, shift: 0 }); };",
};
HANDS.dhsteps = HANDS.dhridge;


const TAP = `localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframeAsked: true, musicLevel: 0 }));
  const join = AudioNode.prototype.connect;
  window.__taps = [];
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) {
      const c = this.context;
      if (!c.__tap) {
        const shelf = c.createBiquadFilter();
        shelf.type = 'highshelf';
        shelf.frequency.value = 1500;
        shelf.gain.value = 4;
        const low = c.createBiquadFilter();
        low.type = 'highpass';
        low.frequency.value = 38;
        const ear = c.createAnalyser();
        ear.fftSize = 8192;
        /* an ear nothing listens to is never run, so it goes on at nothing */
        const mute = c.createGain();
        mute.gain.value = 0;
        join.call(shelf, low);
        join.call(low, ear);
        join.call(ear, mute);
        join.call(mute, to);
        c.__tap = shelf;
        window.__taps.push(ear);
      }
      join.call(this, c.__tap);
    }
    return join.call(this, to, ...rest);
  };`;
const LISTEN = (n) => `const b = new Float32Array(8192);
  let sum = 0;
  for (let i = 0; i < ${n}; i += 1) {
    await new Promise((d) => setTimeout(d, 175));
    for (const ear of window.__taps) {
      ear.getFloatTimeDomainData(b);
      for (const x of b) sum += x * x / b.length / ${n};
    }
  }
  return 10 * Math.log10(sum + 1e-12) - 0.691;`;

const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});
let failures = 0;
function check(name, cond, detail = '') {
  failures += cond ? 0 : 1;
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

/* `unlock`: one of the tracks it listens to is the Steam game's, and it is
 * opened here as it is there */
const page = await openPage({ root: ROOT, width: 480, height: 270, url: '/index.html?unlock=1', seed: [TAP] });
const ev = async (body) => {
  const r = await page.cdp.send('Runtime.evaluate', {
    expression: `(async()=>{const u = window.__ui; const r = window.__ride && window.__ride(); ${body}})()`, awaitPromise: true, returnByValue: true,
  }, page.sessionId);
  if (r.exceptionDetails) {
    throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 700));
  }
  return r.result.value;
};
const until = async (body, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await ev(body)) {
      return;
    }
    await sleep(200);
  }
  throw new Error(`waited for: ${body.slice(0, 120)}`);
};

try {
  await until('return Boolean(window.__shellReady && u && u.onGate && u.onGate());', 150000);
  /* the first press is what lets a page make a sound */
  await page.tap('ShiftLeft');
  await until("return Boolean(window.__audio && window.__audio.ctx && window.__audio.ctx.state === 'running');", 10000);
  await ev('const A = window.__audio; A.asked = A.update; A.update = function () { return this.asked([11000, 11330, 10670, 11110], 0); }; return 1;');
  await sleep(1500);
  const quad = await ev(LISTEN(16));
  await ev('delete window.__audio.update; return 1;');
  check('a hovering quad is heard', quad > -45, `${quad.toFixed(1)} dB`);
  for (const game of games) {
    await ev("u.act('gate-games'); return 1;");
    await until("return u.gatePageNow() === 'games';", 10000);
    await ev(`${CARDS[game]}; return 1;`);
    await until("return Boolean(r && document.querySelector('.gs.is-setup .gs-go') && getComputedStyle(document.getElementById('loading')).display === 'none');", 170000);
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    await until("return !document.querySelector('.gs.is-setup');", 20000);
    await ev(`${HANDS[game]} r.held = false; return 1;`);
    await sleep(4000);
    const over = await ev(LISTEN(40)) - quad;
    check(`${game} is a little over it`, over >= LEAST && over <= MOST, `${over.toFixed(1)} dB`);
    await ev("u.act('pause'); u.show('paused'); return 1;");
    await until("return u.screen === 'paused' && u.items().length > 4;", 15000);
    await ev("const i = u.items().find((q) => q && /^(Back to Mini games|Quit to title)$/.test(q.label)); u.act(i.action); return 1;");
    await until("return u.onGate() && !window.__ride();", 60000);
  }
} catch (e) {
  check(String(e.message || e), false);
} finally {
  await page.close();
}
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
