/*
 * page-monkey.js: a hand that does not know what it is doing, on the pages:
 * the menus and the builder.
 *
 *   node scripts/page-monkey.js                    npm run check:pagemonkey
 *   node scripts/page-monkey.js --page=menu --seed=7 --s=60
 *
 * WHY THIS EXISTS. scripts/ride-monkey.js did it to the four games on the
 * ground, and this is the same for what is not a game. The front page is some
 * two hundred buttons on pages that open over one another, and the builder is
 * a document that every one of its controls rewrites. A check of each control
 * is a check of the order somebody thought of.
 *
 * WHAT IT HOLDS THEM TO, after every press: no error on the page. And of the
 * builder besides: every number in the track is one, the track reads back as
 * what it is, and at the end Undo, pressed until there is no more, is the
 * track it began with, and Redo is the one it had.
 *
 * Nothing it presses leaves for another site, and there is no board behind it:
 * a request that fails is a pilot with no network and is not a fault.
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
import { keyInfo, openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, or) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${or}`).slice(name.length + 3);
const PAGES = arg('page', 'menu,micro,full,map').split(',');
const SECONDS = Number(arg('s', 45));
const SEED = Number(arg('seed', 1));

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

const KEYS = ['Escape', 'Enter', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Delete', 'Backspace'];
const LETTERS = [...'ABCDEGHIJKLMNOPQRSTUVWXYZ'].map((c) => `Key${c}`).concat([...'0123456789'].map((c) => `Digit${c}`));
const TYPED = ['0', '-5', '3', '1.5', '999999', 'a gate', '', '1e9', '12', '0.001', 'NaN'];

const SEEDS = [
  /* a blank page, which is what one that has been left is, has no storage */
  "try { localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true, sound: false })); } catch (e) { /* none */ }",
  'window.open = () => null; window.print = () => {}; window.alert = () => {}; window.confirm = () => true; window.prompt = () => "a name"; HTMLInputElement.prototype.showPicker = () => {};',
  /* a file dialog would stop the page, and a link to another page would end it */
  "addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (a && !a.getAttribute('href').startsWith('#')) { e.preventDefault(); } const f = e.target; if (f && f.type === 'file') { e.preventDefault(); } }, true);",
];

const URLS = {
  menu: '/index.html',
  micro: '/src/trackbuilder/index.html?class=micro',
  full: '/src/trackbuilder/index.html?mode=race&class=full',
  map: '/src/trackbuilder/index.html?mode=freestyle',
};

/* What can be pressed or typed in, and is on top where it is. Not what leaves
 * the page by script, which is the end of the run and not a press. */
const THINGS = `[...document.querySelectorAll('button, a[href], select, input, textarea, [role="button"], [tabindex="0"], label')].filter((b) => {
  if (b.disabled || /Back to the simulator|Fly this|Fly it now|Back to WebFPV|Donate|Patreon|Discord|Exit|Builder|^Whoop$|^Five inch$|^Freestyle$|^New$|^Load$|^Start a new|^Delete$/i.test(b.textContent.trim())) return false;
  const r = b.getBoundingClientRect();
  if (r.width < 6 || r.height < 6) return false;
  const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return Boolean(at && (at === b || b.contains(at)));
})`;

/* the first thing in the track that is a number and is not one, or '' */
const ODD = `(() => {
  const walk = (v, at) => {
    if (typeof v === 'number') return Number.isFinite(v) ? '' : at;
    if (v && typeof v === 'object') { for (const k of Object.keys(v)) { const w = walk(v[k], at + '.' + k); if (w) return w; } }
    return '';
  };
  return walk(window.trackBuilder.doc, 'doc');
})()`;
/* when it was last changed is not something Undo puts back */
const DOC = "JSON.stringify({ ...window.trackBuilder.doc, modifiedUtc: '', id: '' })";

async function monkey(name) {
  const roll = dice(SEED * 1000 + name.length * 31 + name.charCodeAt(0));
  const any = (list) => list[Math.floor(roll() * list.length)];
  const did = [];
  const say = [];
  const note = (what, ok, detail) => say.push([what, ok, detail]);
  const page = await openPage({ root: ROOT, width: 1180, height: 760, url: URLS[name], seed: SEEDS });
  const build = name !== 'menu';
  const errors = () => page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|ERR_FAILED|ERR_ABORTED|Failed to load resource|WebSocket|net::ERR/.test(e));
  const send = (type, x, y, buttons = 0) => page.cdp.send('Input.dispatchMouseEvent', {
    type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1,
  }, page.sessionId);
  const key = async (code, modifiers = 0) => {
    const info = keyInfo(code);
    await page.cdp.send('Input.dispatchKeyEvent', { type: modifiers ? 'rawKeyDown' : 'keyDown', ...info, text: modifiers ? undefined : info.text, modifiers }, page.sessionId);
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...info, text: undefined, modifiers }, page.sessionId);
  };
  const ready = () => page.until(build ? 'window.trackBuilder && window.trackBuilder.doc' : "window.__ui && getComputedStyle(document.getElementById('loading')).display === 'none'", 170000);
  try {
    await ready();
    await sleep(1500);
    const home = await page.evaluate('location.origin');
    const began = build ? await page.evaluate(DOC) : '';
    const deep = build ? await page.evaluate('window.trackBuilder.history.past.length') : 0;
    const end = Date.now() + SECONDS * 1000;
    let bad = '';
    let presses = 0;
    while (Date.now() < end && !bad) {
      const at = roll();
      /* a page over the page is what most of the presses would go into */
      if (at < 0.12 && await page.evaluate("Boolean([...document.querySelectorAll('[role=dialog], #tb-modal, .tb-modal, .name-dialog')].find((d) => !d.hidden && d.getBoundingClientRect().width > 0))")) {
        did.push('Escape');
        await key('Escape');
      } else if (build && at < 0.2) {
        /* something out of the palette, for the next press on the drawing */
        const says = await page.evaluate(`(() => { const T = [...document.querySelectorAll('#tb-palette .tb-tool')].filter((b) => !b.disabled && b.getBoundingClientRect().width > 0); const t = T[Math.floor(${roll()} * T.length)]; if (!t) return ''; t.scrollIntoView({ block: 'nearest' }); t.click(); return t.textContent.trim().slice(0, 24); })()`);
        did.push(`tool ${says}`);
      } else if (build && at < 0.42) {
        /* the drawing: a press, or a pull across it */
        const x = 260 + roll() * 640;
        const y = 230 + roll() * 380;
        const pull = roll() < 0.4;
        did.push(`${pull ? 'pull' : 'press'} ${x.toFixed(0)},${y.toFixed(0)}`);
        await send('mouseMoved', x, y);
        await send('mousePressed', x, y, 1);
        if (pull) {
          const [dx, dy] = [(roll() - 0.5) * 300, (roll() - 0.5) * 240];
          for (let i = 1; i <= 4; i += 1) {
            await send('mouseMoved', x + (dx * i) / 4, y + (dy * i) / 4, 1);
          }
          await send('mouseReleased', x + dx, y + dy);
        } else {
          await send('mouseReleased', x, y);
        }
      } else if (at < 0.58) {
        const code = roll() < (build ? 0.4 : 0.85) ? any(KEYS) : any(LETTERS);
        /* Control with Z, Y, D and A: what a builder's hand knows */
        const mod = build && roll() < 0.25 ? 2 : 0;
        const c = mod ? any(['KeyZ', 'KeyY', 'KeyD', 'KeyA', 'KeyC', 'KeyV', 'KeyG']) : code;
        did.push(`${mod ? 'Ctrl ' : ''}${c}`);
        await key(c, mod);
      } else {
        const b = await page.evaluate(`(() => { const B = ${THINGS}; const b = B[Math.floor(${roll()} * B.length)]; if (!b) return ''; const r = b.getBoundingClientRect();
          return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2, tag: b.tagName, type: b.type || '', says: (b.getAttribute('aria-label') || b.textContent || b.name || b.id || '').trim().slice(0, 28), of: b.options ? b.options.length : 0 }); })()`);
        if (b) {
          const t = JSON.parse(b);
          if (t.tag === 'SELECT') {
            const k = Math.floor(roll() * t.of);
            did.push(`choose ${k} of ${t.says}`);
            await page.evaluate(`(() => { const s = document.elementFromPoint(${t.x}, ${t.y}).closest('select'); if (s) { s.selectedIndex = ${k}; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
          } else {
            did.push(`${t.tag === 'INPUT' ? t.type : 'button'} ${t.says}`);
            await send('mouseMoved', t.x, t.y);
            await send('mousePressed', t.x, t.y, 1);
            await send('mouseReleased', t.x, t.y);
            if ((t.tag === 'INPUT' && /^(text|number|search|)$/.test(t.type)) || t.tag === 'TEXTAREA') {
              const word = any(TYPED);
              did.push(`type "${word}"`);
              await page.evaluate("document.activeElement && document.activeElement.select && document.activeElement.select(), 1");
              await page.cdp.send('Input.insertText', { text: word }, page.sessionId);
              await key('Enter');
            }
          }
        }
      }
      presses += 1;
      await sleep(60);
      /* a press that loads another page is waited for */
      const there = await page.evaluate(build ? 'Boolean(window.trackBuilder && window.trackBuilder.doc)' : 'Boolean(window.__ui)').catch(() => false);
      if (!there) {
        /* the builder, the board or a reload: somebody comes back from any of them */
        did.push('(another page)');
        await sleep(1500);
        if (!await page.evaluate(build ? 'Boolean(window.trackBuilder)' : 'Boolean(window.__ui)').catch(() => false)) {
          const { result } = await page.cdp.send('Runtime.evaluate', { expression: 'location.origin' }, page.sessionId);
          await page.cdp.send('Page.navigate', { url: `${/^http/.test(result.value) ? result.value : home}${URLS[name]}` }, page.sessionId);
          await sleep(500);
        }
        await ready();
      }
      const odd = build ? await page.evaluate(ODD) : await page.evaluate('window.__frameFault ? window.__frameFault.message : ""');
      if (odd || errors().length) {
        bad = `${odd ? `${build ? 'not a number any more: ' : ''}${odd}` : errors().slice(0, 2).join(' | ')} AFTER ${did.slice(-14).join(', ')}`;
      }
    }
    note(`${presses} presses and nothing broke`, !bad, bad);
    if (process.argv.includes('--say')) {
      console.log(did.join(', '));
    }
    if (!bad && build) {
      await key('Escape');
      await key('Escape');
      await sleep(400);
      const went = JSON.parse(await page.evaluate(`(() => {
        const b = window.trackBuilder; const now = ${DOC};
        let n = 0; let back = '';
        while (b.history.past.length && n < 2000) { b.undo(); n += 1; }
        back = ${DOC};
        for (let i = 0; i < n; i += 1) b.redo();
        return JSON.stringify({ n, same: now === ${DOC}, back, now: now.length, reads: JSON.stringify(JSON.parse(now)) === now });
      })()`));
      note(`Redo, ${went.n} times, is the track it had`, went.same && went.reads, `${went.now} characters`);
      note('and no error from any of that', errors().length === 0, errors().slice(0, 2).join(' | '));
      /* a new track or a loaded one begins its own history, and a long one is
       * cut at its far end: then there is no way back to the first */
      if (deep === 0 && !did.some((d) => /another page|Example|Open|preset/i.test(d)) && went.n < 90) {
        note('Undo, as often, is the one it began with', went.back === began, `${began.length} characters`);
      }
    } else if (!bad) {
      note('and still no error', errors().length === 0, errors().slice(0, 2).join(' | '));
    }
  } catch (e) {
    note('it ran to its end', false, `${e.message.slice(0, 300)} AFTER ${did.slice(-12).join(', ')}`);
  } finally {
    await page.close();
  }
  console.log(`page monkey: ${name}, seed ${SEED}, ${SECONDS} s`);
  for (const [what, ok, detail] of say) {
    check(what, ok, detail);
  }
}

const todo = [...PAGES];
await Promise.all([0, 1].map(async () => {
  while (todo.length) {
    await monkey(todo.shift());
  }
}));
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
