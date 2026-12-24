/*
 * padnav-check.js: the stick pushed up moves a menu's cursor up, on a game
 * pad and on a radio, and in the guarded "Turn on 3D mode?" a push up keeps
 * Keep it off. The real shell in headless Chromium, with a fake controller.
 *
 * THE BUG. padNav in src/main.js read the pitch channel as a menu would:
 * up for positive. The channel is the aircraft's, where forward is nose
 * down and negative, so on every radio and pad the stick pushed up moved
 * the cursor down, the other way from the arrow keys and from Betaflight's
 * own stick menus. In the guarded question, whose ArrowUp and ArrowLeft are
 * Keep it off and ArrowDown and ArrowRight Turn 3D on, a pad pilot's push up
 * lit Turn 3D on and A took it: shown on main c714b14 with a fake Xbox pad,
 * and the likeliest door for the reports flown in 3D on game pads that the
 * bug board runs have counted since the guard of 2026-11-25.
 *
 *   node scripts/padnav-check.js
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

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPage } from '../tests/lib/page.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

let failures = 0;
function check(name, cond, detail = '') {
  console.log(`  ${cond ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!cond) failures += 1;
  return Boolean(cond);
}

/* A standard game pad: the right stick's vertical is axis 3, up is -1. */
const PAD = {
  id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', mapping: 'standard', axes: [0, 0, 0, 0], buttons: 17,
  pitchAxis: 3, up: -1,
};
/* A radio in joystick mode, AETR: pitch on axis 1, up is +1, the throttle
 * parked low on axis 2 so the guess is trusted for the menus. */
const RADIO = {
  id: 'Selftest radio (Vendor: 1209 Product: 4f54)', mapping: '', axes: [0, 0, -1, 0, 0, 0], buttons: 8,
  pitchAxis: 1, up: 1,
};

const seedPad = (p) => `(() => {
  const btns = (n) => Array.from({ length: n }, () => ({ pressed: false, touched: false, value: 0 }));
  window.__pads = [{ index: 0, id: ${JSON.stringify(p.id)}, connected: true, mapping: ${JSON.stringify(p.mapping)},
    timestamp: 1, axes: ${JSON.stringify(p.axes)}, buttons: btns(${p.buttons}) }];
  navigator.getGamepads = () => window.__pads;
})();`;
const SEED = `try {
  const k = ${JSON.stringify(SETTINGS_KEY)};
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  s.airframeAsked = true; s.graphics = 'low'; s.graphicsAuto = false; s.airframe = '5inch'; s.map = 'bardwell'; s.mode3d = false;
  localStorage.setItem(k, JSON.stringify(s));
} catch (e) { /* defaults */ }`;
const axis = (i, v) => `(() => { const p = window.__pads[0]; p.axes[${i}] = ${v}; p.timestamp += 1; return 1; })()`;
const button = (i, on) => `(() => { const p = window.__pads[0]; p.buttons[${i}] = { pressed: ${on}, touched: ${on}, value: ${on ? 1 : 0} }; p.timestamp += 1; return 1; })()`;
const STATE = `(() => {
  const d = window.__ui.nameDialog;
  const up = Boolean(d && !d.hidden);
  const lit = up ? d.querySelector('.name-dialog-btn.on') : null;
  return { screen: window.__ui.screen, on: window.__ui.settings.mode3d === true, cursor: window.__ui.cursor,
    row: (window.__ui.items()[window.__ui.cursor] || {}).label, dialog: up, lit: lit ? lit.textContent : null };
})()`;
const TO_ROW = "(() => { window.__ui.show('pilot'); window.__ui.setCursor(window.__ui.items().findIndex((it) => it.label === '3D mode')); return 1; })()";

async function controller(name, p) {
  console.log(`${name}`);
  const page = await openPage({ root, width: 1280, height: 720, url: '/index.html', seed: [seedPad(p), SEED] });
  try {
    await page.until('window.__shellReady === true', 120000);
    await page.until('window.__map && window.__map().ready', 120000);
    await wait(1500);
    const flick = async (dir) => {
      await page.evaluate(axis(p.pitchAxis, dir * p.up)); await wait(250);
      await page.evaluate(axis(p.pitchAxis, 0)); await wait(300);
    };
    const press = async (i) => {
      await page.evaluate(button(i, true)); await wait(80);
      await page.evaluate(button(i, false)); await wait(150);
    };
    /* Where the arrow keys take the cursor from the 3D row: the stick is
     * held to them, wrap and rows that cannot be chosen included. */
    const keyTo = async (k) => {
      await page.evaluate(TO_ROW); await wait(200);
      await page.evaluate(`(() => { window.__ui.handleKey('${k}'); return 1; })()`); await wait(200);
      return page.evaluate('window.__ui.cursor');
    };
    const upTo = await keyTo('ArrowUp');
    const downTo = await keyTo('ArrowDown');
    await page.evaluate(TO_ROW); await wait(400);
    const at = await page.evaluate(STATE);
    check('the Pilot screen, cursor on 3D mode, off', at.screen === 'pilot' && at.row === '3D mode' && !at.on
      && upTo !== at.cursor && downTo !== at.cursor, JSON.stringify({ ...at, upTo, downTo }));
    await flick(1);
    let s = await page.evaluate(STATE);
    check('the stick pushed up moves the cursor where the up arrow does', s.cursor === upTo, `${at.cursor} to ${s.cursor} (${s.row}), the arrow to ${upTo}`);
    await page.evaluate(TO_ROW); await wait(300);
    await flick(-1);
    s = await page.evaluate(STATE);
    check('and pulled down where the down arrow does', s.cursor === downTo, `${at.cursor} to ${s.cursor} (${s.row}), the arrow to ${downTo}`);
    if (p.mapping !== 'standard') {
      return;
    }
    /* The guarded question on a pad: A asks with Keep it off lit. */
    await page.evaluate(TO_ROW); await wait(300);
    await press(0); await wait(900);
    s = await page.evaluate(STATE);
    check('A on the row asks, with Keep it off lit', s.dialog && s.lit === 'Keep it off' && !s.on, JSON.stringify(s));
    await flick(1);
    s = await page.evaluate(STATE);
    check('a push up in the question keeps Keep it off lit', s.dialog && s.lit === 'Keep it off', JSON.stringify(s));
    await press(0); await wait(300);
    s = await page.evaluate(STATE);
    check('and A then leaves 3D off', !s.on && !s.dialog, JSON.stringify(s));
    await page.evaluate(TO_ROW); await wait(300);
    await press(0); await wait(900);
    await flick(-1);
    s = await page.evaluate(STATE);
    check('turning it on is still there: a pull down lights Turn 3D on', s.dialog && s.lit === 'Turn 3D on' && !s.on, JSON.stringify(s));
    await press(1); await wait(300);
    s = await page.evaluate(STATE);
    check('and B closes the question with 3D off', !s.on && !s.dialog, JSON.stringify(s));
    const errs = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|Failed to load resource/.test(e));
    check('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally {
    await page.close();
  }
}

/* A page of a ground game's results, up under hands that are still playing
 * (src/ui/padkeys.js): a tap that was steering is not a walk along its row,
 * so the first Enter or A is another go and not the button beside it. */
async function stillSteering() {
  console.log('the results come up under a hand still steering');
  const page = await openPage({ root, width: 1280, height: 720, url: '/index.html', seed: [seedPad(PAD), SEED] });
  try {
    await page.until('window.__shellReady === true', 120000);
    const did = JSON.parse(await page.evaluate(`(async () => {
      const K = await import('/src/ui/padkeys.js');
      const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
      const panel = document.createElement('div');
      const hit = [];
      panel.style.cssText = 'position:fixed;left:0;top:0;z-index:9999';
      const btns = ['again', 'film', 'leave'].map((t) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => hit.push(t); panel.append(b); return b; });
      document.body.append(panel);
      const lit = () => { const b = K.litNow(); return b ? b.textContent : ''; };
      const open = async () => { K.closePadRow(); await sleep(700); K.openPadRow(panel, { first: btns[0] }); };
      const pad = (i, on) => { const g = window.__pads[0]; g.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; };
      const out = {};
      await open();
      K.padRowKey('ArrowRight'); K.padRowKey('KeyD');
      out.keyEarly = lit();
      await sleep(800);
      K.padRowKey('ArrowRight');
      out.keyLate = lit();
      await open();
      K.pollPadRow(performance.now()); pad(15, true); pad(0, true); K.pollPadRow(performance.now());
      out.padEarly = [lit(), ...hit].join();
      pad(15, false); pad(0, false); K.pollPadRow(performance.now());
      await sleep(800);
      pad(15, true); K.pollPadRow(performance.now()); pad(15, false); K.pollPadRow(performance.now());
      out.padLate = lit();
      pad(0, true); K.pollPadRow(performance.now()); pad(0, false);
      out.pressed = hit.join();
      K.closePadRow(); panel.remove();
      return JSON.stringify(out);
    })()`));
    check('an arrow as it comes up leaves the light on another go', did.keyEarly === 'again', JSON.stringify(did));
    check('and once it has been seen an arrow walks it', did.keyLate === 'film');
    check('a pad\'s arrow and its A as it comes up do nothing', did.padEarly === 'again');
    check('and after that they walk it and press it', did.padLate === 'film' && did.pressed === 'film');
  } finally {
    await page.close();
  }
}

await controller('a game pad (Xbox 360, standard layout)', PAD);
await controller('a radio (AETR, joystick mode)', RADIO);
await stillSteering();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
