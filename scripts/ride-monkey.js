/*
 * ride-monkey.js: a hand that does not know what it is doing, in each of the
 * games on the ground.
 *
 *   node scripts/ride-monkey.js                    npm run check:monkey
 *   node scripts/ride-monkey.js --map=gtring --seed=7 --s=60
 *   node scripts/ride-monkey.js --end=1            npm run check:monkeyend
 *
 * WHY THIS EXISTS. Every other check of these games does one thing at a time
 * and in the order it was meant to be done in. The bug sweep of 2026-12-24
 * found that what was left broke between two things that are each right: a
 * page over a pause, a pause over a film, Start again on a results page that
 * is still counting. So this presses whatever there is to press: the keys the
 * games know, the pause's own rows, and any button that is on the glass, one
 * after another, from a seed, so a run that finds something can be had again.
 * A pad is plugged in as well, and its buttons, triggers and sticks are pressed
 * among the rest, which is a player who puts one down and picks up the other.
 *
 * WITH --end=1 A BOT RUNS EACH GAME TO ITS RESULTS FIRST, and again whenever
 * the presses have been away from them for a while. Three quarters of a minute
 * of pressing never once came to the end of a run, so the results, the film
 * behind them and the page to keep were pages it had never pressed (2026-12-25).
 *
 * WITH --touch=1 IT IS A PHONE: fingers down and drawn along, one or two at a
 * time and as often as not off the wheel or the pedals, taps anywhere, and now
 * and then the phone is turned. A thumb that a screen going out from under it
 * leaves down is a press no key can make (2026-12-25).
 *
 * WITH --film=1 IT IS BEHIND THE CAMERA: the quad is in the air over the same
 * track with the same keys and pad, and may get in and out of whatever is
 * ridden there, or let the round run to its end (2026-12-26).
 *
 * WHAT IT HOLDS THEM TO, after every press: no error on the page, no frame
 * that faulted, no number of the game's own that stopped being one. And at the
 * end that whatever is up can be got out of by a player who only knows Escape
 * and Leave, with nothing of the game left behind on the menu.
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
import { RUN_OUT } from './lib/runout.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, or) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${or}`).slice(name.length + 3);
const MAPS = arg('map', 'gtring,drhoshi,dhsteps,surf').split(',');
const SECONDS = Number(arg('s', 45));
const SEED = Number(arg('seed', 1));
const END = arg('end', '0') === '1';
const TOUCH = arg('touch', '0') === '1';
const FILM = arg('film', '0') === '1';
/* how many games one after another in one sitting, by way of the menu */
const LEGS = Number(arg('legs', 1));
/* a computer this many times slower than the one it runs on */
const SLOW = Number(arg('slow', 1));

const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});
let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
}

/* mulberry32, so that a seed is a run */
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOLD = ['KeyW', 'KeyA', 'KeyD', 'KeyS', 'Space', 'KeyQ', 'KeyE', 'ShiftLeft'];
const PRESS = ['KeyV', 'KeyM', 'KeyL', 'KeyC', 'KeyG', 'KeyR', 'KeyT', 'KeyB', 'KeyH', 'KeyX', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Escape', 'Escape'];
const LOW = "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true, sound: true })); window.open = () => null;";

/* The pad on the desk, and what is done to it */
const PAD = "window.__pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] });";
const PADS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'back', 'start', 'LS', 'RS', 'up', 'down', 'left', 'right'];
const SETUP = "return Boolean(document.querySelector('.gs.is-setup')) && !document.querySelector('.ct, .gl, .fs');";

/* What there is to click: a button that can be seen and is on top, and none
 * that leaves for another site or for the menu, which is the end's to do. */
const LEAVES = '/Leave|Steam|Report|Back to the menu|Fly your quad|Change|Builder|feedback/i';
const BUTTONS = `[...document.querySelectorAll('button')].filter((b) => {
  if (b.disabled || ${LEAVES}.test(b.textContent)) return false;
  const r = b.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return false;
  const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return Boolean(at && (at === b || b.contains(at)));
})`;

async function monkey(map) {
  const roll = dice(SEED * 1000 + map.length * 31 + map.charCodeAt(map.length - 1));
  const any = (list) => list[Math.floor(roll() * list.length)];
  const did = [];
  let film = FILM;
  const say = [];
  const note = (name, ok, detail) => say.push([name, ok, detail]);
  const page = await openPage({
    root: ROOT, width: 844, height: TOUCH ? 390 : 420, touch: TOUCH, url: `/index.html?map=${map}&fly=1${FILM ? '' : '&ride=1'}&craft=5inch&unlock=1`, seed: TOUCH ? [LOW] : [LOW, PAD],
  });
  if (SLOW > 1) {
    await page.cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW }, page.sessionId);
  }
  let [wide, high] = [844, 390];
  const fingers = (type, touchPoints) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }, page.sessionId);
  /* one or two fingers down, along and off again; `tap` is one, at once */
  const thumb = async (tap) => {
    const at = Array.from({ length: tap || roll() < 0.5 ? 1 : 2 }, (_, id) => ({ id, x: Math.floor(roll() * wide), y: Math.floor((tap ? roll() : 0.4 + roll() * 0.59) * high) }));
    /* not on what leaves: that is the end's to do */
    if (await ev(`return ${JSON.stringify(at)}.some((q) => { const e = document.elementFromPoint(q.x, q.y); const b = e && e.closest('button, a, input'); return Boolean(b) && (b.tagName !== 'BUTTON' || ${LEAVES}.test(b.textContent)); });`)) {
      return;
    }
    did.push(`${tap ? 'tap' : 'thumb'} ${at.map((q) => `${q.x},${q.y}`).join(' ')}`);
    await fingers('touchStart', at);
    for (let i = 0; !tap && i < 5; i += 1) {
      for (const q of at) {
        q.x = Math.max(0, Math.min(wide - 1, q.x + Math.floor((roll() - 0.5) * 90)));
        q.y = Math.max(0, Math.min(high - 1, q.y + Math.floor((roll() - 0.5) * 60)));
      }
      await fingers('touchMove', at);
      await sleep(40 + roll() * 160);
    }
    await fingers('touchEnd', []);
  };
  const ev = (body) => page.evaluate(`(async()=>{${body}})()`);
  const errors = () => page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to load resource|WebSocket/.test(e));
  const key = async (code, ms) => {
    const letter = /^Key([A-Z])$/.exec(code);
    const info = { code, key: letter ? letter[1].toLowerCase() : (code === 'Space' ? ' ' : code.replace(/(Left|Right)$/, (m) => (code.startsWith('Arrow') ? m : ''))) };
    info.windowsVirtualKeyCode = letter ? letter[1].charCodeAt(0) : {
      Space: 32, Enter: 13, Escape: 27, Tab: 9, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ShiftLeft: 16,
    }[code];
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...info }, page.sessionId);
    await sleep(ms);
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...info }, page.sessionId);
  };
  /* in the game, with the loading page gone; and what sends it to the menu
   * from here is written down, for a run that ends there by itself */
  const arrive = async () => {
    if (film) {
      /* the quad's own card, and A on it, once the track is there */
      const asked = "window.__shellReady && getComputedStyle(document.getElementById('loading')).display === 'none' && (window.__ui.screen === 'flight' || !document.querySelector('.name-dialog').hidden)";
      await page.until(asked, 170000);
      for (let i = 0; i < 8 && await page.evaluate("window.__ui.screen !== 'flight'"); i += 1) {
        await sleep(900);
        await page.until(asked, 60000);
        await key('Enter', 40);
      }
    }
    await page.until(`window.__ride && (${film ? "window.__shellReady && window.__ui.screen === 'flight'" : 'window.__ride()'}) && getComputedStyle(document.getElementById('loading')).display === 'none'`, 170000);
    await ev("const u = window.__ui; if (u.told) { return 1; } u.told = true; const was = u.act; u.act = function act(a, ...r) { if (a === 'title') { window.__sent = `${this.screen}: ${new Error('sent').stack.split('\\n').slice(2, 7).map((l) => l.trim().replace(/https?:\\S*\\/src/, 'src')).join(' < ')}`; } return was.call(this, a, ...r); }; return 1;");
  };
  /* to the results, off whatever page is up, and then a while of nobody
   * touching anything, which is a car that has rolled to a stop */
  let ends = 0;
  const runOut = async () => {
    const from = Date.now();
    await ev("const u = window.__ui; if (u.screen === 'paused') { u.act('resume'); } const b = document.querySelector('.gs.is-setup .gs-go'); if (b) { b.click(); } return 1;");
    await sleep(1500);
    /* (with a page still over it there is nobody in the car yet) */
    const at = await ev(RUN_OUT(map)).catch(() => 'nowhere');
    const fault = await ev("const r = window.__ride(); try { for (let i = 0; r && r.state === 'done' && i < 400; i += 1) { r.frame(1000 / 60, { roll: 0, pitch: 0, yaw: 0, throttle: 0 }, false); if (i % 100 === 0) { await new Promise((k) => setTimeout(k, 0)); } } } catch (e) { window.__frameFault = window.__frameFault || e; return e.message; } return '';");
    ends += at === 'done' ? 1 : 0;
    did.push(`(run to ${at}${fault ? `, ${fault}` : ''})`);
    return Date.now() - from;
  };
  /* on to another game from the menu, as a player goes there: Mini games, a
   * card, one of its tracks, and a door. Now and then with a quad. */
  const nextGame = async () => {
    const card = any(['mg-gtring', 'mg-drive', 'mg-dhsteps', 'mg-surf']);
    film = roll() < 0.3;
    await ev("window.__ui.act('gate-games'); return 1;");
    await page.until("window.__ui.gatePageNow() === 'games'", 10000);
    await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((r) => r.card === '${card}')); u.select(); return 1;`);
    await page.until("document.querySelector('.tp-page')", 30000);
    await sleep(500);
    await ev(`const C = [...document.querySelectorAll('.tp-card')].filter((c) => !/is-(more|built|own)/.test(c.className) && !/^Your /.test(c.textContent.trim())); C[Math.floor(${roll()} * C.length)].click(); return 1;`);
    await sleep(300);
    const at = await ev("return (document.querySelector('.tp-stage h3') || {}).textContent;");
    did.push(`(${film ? 'film' : 'on'} to ${at})`);
    await ev(film ? "[...document.querySelectorAll('.tp-page .qp-btn')].find((b) => b.textContent.trim() === 'Film it').click(); return 1;" : "document.querySelector('.tp-page .qp-fly').click(); return 1;");
    await sleep(1200);
  };
  try {
    for (let leg = 0, well = true; leg < LEGS && well; leg += 1) {
      if (leg) {
        await nextGame();
      }
      await arrive();
      let end = Date.now() + SECONDS * 1000;
      if (END) {
        end += await runOut();
      }
      let away = Date.now();
      let lost = 0;
      let loads = 0;
      let bad = '';
      /* a cup gone at again from another track is that track's page fetched, and
       * for a moment there is nobody on it to ask */
      const there = () => page.until('Boolean(window.__ride && window.__ui)', 60000);
      while (Date.now() < end && !bad) {
        await there();
        if (END) {
          const at = await ev("const r = window.__ride(); return { done: Boolean(r && r.state === 'done'), out: Boolean(r) && window.__ui.screen === 'flight' && !document.querySelector('.ct, .gl, .fs, .gs.is-setup') };");
          if (at.done) {
            away = Date.now();
          } else if (at.out && Date.now() - away > 9000) {
            end += await runOut();
            away = Date.now();
          }
        }
        const at = roll();
        if (TOUCH && at < 0.04) {
          [wide, high] = [high, wide];
          did.push(`(turned to ${wide} by ${high})`);
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: wide, height: high, deviceScaleFactor: 1, mobile: true }, page.sessionId);
          await sleep(200);
        } else if (TOUCH && at < 0.7) {
          await thumb(at > 0.5);
          await sleep(40);
        } else if (at < 0.22) {
          const i = Math.floor(roll() * PADS.length);
          const [x, y] = [roll() * 2 - 1, roll() * 2 - 1];
          /* and B is there what Escape is, below */
          if (i !== 1 || !await ev(SETUP)) {
            did.push(`pad ${PADS[i]}`);
            await ev(`const P = window.__pad; P.buttons[${i}] = { pressed: true, touched: true, value: 1 }; P.axes[0] = ${x}; P.axes[1] = ${y}; P.timestamp += 1; return 1;`);
            await sleep(i === 6 || i === 7 ? 200 + roll() * 900 : 90 + roll() * 200);
            await ev(`const P = window.__pad; P.buttons[${i}] = { pressed: false, touched: false, value: 0 }; P.axes[0] = 0; P.axes[1] = 0; P.timestamp += 1; return 1;`);
          }
        } else if (at < 0.5) {
          const k = any(HOLD);
          did.push(`${k}~`);
          await key(k, 120 + Math.floor(roll() * 900));
        } else if (at < 0.74) {
          const k = any(PRESS);
          /* Escape on the set up page is its way out to the menu, which is the
           * end of the run: what it does with a page over that one is not */
          if (k !== 'Escape' || !await ev(SETUP)) {
            did.push(k);
            await key(k, 40);
          }
        } else {
          const pick = roll();
          const what = await ev(`const u = window.__ui;
            if (u.screen === 'paused' && ${pick} < 0.6) {
              const L = u.items().filter((i) => i.action && ${film ? '!/^(title|leave)|steam|bug|gate|menu/i' : '/^(ride-|resume)/'}.test(i.action));
              const it = L[Math.floor(${roll()} * L.length)];
              if (it) { u.act(it.action); return 'row ' + it.action; }
            }
            const B = ${BUTTONS}; const b = B[Math.floor(${roll()} * B.length)];
            if (!b) { return ''; }
            const says = b.textContent.trim().slice(0, 24); b.click(); return 'button ' + says;`);
          if (what) {
            did.push(what);
          }
          await sleep(120);
        }
        await there();
        const s = await ev(`const r = window.__ride(); const odd = !r && ![...window.__stateRef()].every(Number.isFinite) ? 'the quad' : r ? Object.keys(r).filter((k) => { const v = r[k]; return v !== v || (v && typeof v === 'object' && (v.isVector3 || v.isQuaternion) && !Number.isFinite(v.x + v.y + v.z)); }).join(' ') : ''; const f = window.__frameFault;
          return { screen: window.__ui.screen, ride: Boolean(r), odd, fault: f ? f.message + ' ' + (f.stack || '').split('\\n').slice(0, 4).join(' ') : ''};`);
        if (s.fault || s.odd || errors().length) {
          bad = s.fault || (s.odd ? `not a number any more: ${s.odd}` : errors().slice(0, 2).join(' | '));
        } else if (s.screen === 'title') {
          /* another track is another load, and has to arrive as the first did */
          if (await ev("return !window.__ui.told || getComputedStyle(document.getElementById('loading')).display !== 'none';")) {
            did.push(`(to ${await ev("return new URLSearchParams(window.location.search).get('map');")})`);
            loads += 1;
            const from = Date.now();
            await arrive();
            end += Date.now() - from;
            continue;
          }
          /* a way out that was pressed by its name is a way out */
          did.push('(out)');
          if (!await ev("return /pageShell.leave|paused|results/.test(window.__sent || '');")) {
            bad = `it was put out on the menu (${await ev('return window.__sent || "";')})`;
          }
          break;
        } else if (!s.ride && !film) {
          /* off the bike or out of the car: back on, or back in */
          lost += 1;
          did.push('(back in)');
          await ev("const u = window.__ui; if (u.screen === 'paused') { u.act('resume'); } if (u.screen === 'flight') { u.onRide('start'); } return 1;");
          await sleep(500);
        }
      }
      note(`${did.length} presses and nothing broke`, !bad, bad ? `${bad} AFTER ${did.slice(-24).join(', ')}` : `${lost} times out and back in, ${loads} other tracks${END ? `, ${ends} runs run out` : ''}`);
      if (END) {
        note('it came to the results', ends > 0);
      }
      if (!bad) {
        /* and out: Escape until the pause is up, then its Leave. From the set
         * up page Escape is out by itself. */
        let out = false;
        /* a form for a bug that Tab and Space came upon, with letters in it, is
         * not thrown away by Escape, by design: its own buttons do that */
        await ev("for (const word of ['Cancel', 'Discard']) { const d = document.querySelector('.name-dialog'); const b = d && !d.hidden && [...d.querySelectorAll('button')].find((x) => x.textContent === word); if (b) { b.click(); await new Promise((f) => setTimeout(f, 200)); } } return 1;");
        /* Graphics or Shadows moved in Settings builds the world again under the
         * loading page, which holds every key until it is through */
        await page.until("getComputedStyle(document.getElementById('loading')).display === 'none'", 120000);
        for (let i = 0; i < 14 && !out; i += 1) {
          out = await ev("const u = window.__ui; if (u.screen === 'title') { return true; } if (u.screen !== 'paused') { return false; } const it = u.items().find((r) => r.label === 'Leave' || r.action === 'title'); if (!it || document.querySelector('.ct, .gl, .fs')) { return false; } u.act(it.action); return true;");
          if (!out) {
            await key('Escape', 40);
            await sleep(500);
          }
        }
        note('Escape comes to a way out', out, out ? '' : `${await ev("const a = document.activeElement; const d = document.querySelector('.name-dialog'); return `${window.__ui.screen} ${[...document.body.classList].join(' ')} ${window.__sent || ''}, loading ${getComputedStyle(document.getElementById('loading')).display}, back to ${window.__ui.returnTo}, ${a.tagName}.${a.className}${d && !d.hidden ? `, asked ${d.textContent.trim().slice(0, 60)}` : ''}`;")} AFTER ${did.slice(-24).join(', ')}`);
        if (out) {
          await sleep(1500);
          const s = await ev("const u = window.__ui; return { screen: u.screen, ride: Boolean(window.__ride()), body: [...document.body.classList].filter((c) => /^is-(riding|gt|driving|film|lists)$/.test(c)).join(' '), over: Boolean(u.overPage), left: document.querySelectorAll('.ct, .gl, .fs, .gs').length };");
          note('the menu is up with nothing of the game left on it', s.screen === 'title' && !s.ride && !s.body && !s.over && !s.left, JSON.stringify(s));
        }
        note('and still no error', errors().length === 0, errors().slice(0, 2).join(' | '));
      }
      well = !bad && say.every(([, ok]) => ok);
    }
  } catch (e) {
    note('it ran to its end', false, `${e.message.slice(0, 300)}: ${await ev("const d = document.querySelector('.name-dialog'); return [window.__ui.screen, document.body.className, document.querySelectorAll('.tp-page').length, d && !d.hidden ? d.textContent.trim().slice(0, 80) : ''].join(' / ');").catch(() => '')} AFTER ${did.slice(-12).join(', ')}`);
  } finally {
    await page.close();
  }
  console.log(`monkey: ${map}, seed ${SEED}, ${SECONDS} s${LEGS > 1 ? `, ${LEGS} games in one sitting` : ''}${SLOW > 1 ? `, ${SLOW} times slower` : ''}${TOUCH ? ', by touch' : ''}${FILM ? ', filming' : ''}`);
  for (const [name, ok, detail] of say) {
    check(name, ok, detail);
  }
}

/* two at a time: four pages drawing at once on a small machine are four slide
 * shows, and a press nobody could have made in time */
const todo = [...MAPS];
await Promise.all([0, 1].map(async () => {
  while (todo.length) {
    await monkey(todo.shift());
  }
}));
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
