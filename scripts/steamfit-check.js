/*
 * steamfit-check.js: the Steam line that suits the pilot (src/share/steamfit.js).
 *
 * The owner's ask of 2026-12-22: show the Steam card to pad and radio
 * pilots after long sessions, and give phones words that make sense there.
 * This checks, with no person in the loop:
 *
 *   - the rule itself: a pad under twenty minutes in all is generic, a pad
 *     over it is 'pad', touch is 'phone' from the first flight, a keyboard
 *     is always generic, and bad or missing storage is generic;
 *   - leaving a flight records the flown time and the input once;
 *   - the real after-flight panel, shown for each kind, says the right
 *     head, tags its store link with utm_content, counts a press as the
 *     same sim-prompt place it always was, and fits the 400x260 window;
 *   - on a phone the title's sticker says Steam, for your PC and fits;
 *   - on a desktop it still says Get it on Steam;
 *   - the Steam edition shows none of it.
 *
 * Usage: node scripts/steamfit-check.js. Exit code is the number of failures.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'webfpv.steamfit.v1';

let fails = 0;
const check = (ok, what, got) => {
  fails += ok ? 0 : 1;
  console.log(`     ${ok ? 'pass' : 'FAIL'}  ${what}${got ? `: ${got}` : ''}`);
};

/* The rule, in Node, with a stand-in storage. */
async function rule() {
  console.log('  the rule');
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
  };
  const m = await import('../src/share/steamfit.js');
  check(m.steamFit() === null, 'a pilot nobody has seen is generic', String(m.steamFit()));
  m.recordFlown(10 * 60, 'gamepad');
  check(m.steamFit() === null, 'a pad at ten minutes is generic', String(m.steamFit()));
  m.recordFlown(10 * 60, 'gamepad');
  check(m.steamFit() === 'pad', 'a pad at twenty minutes in all is pad', String(m.steamFit()));
  m.recordFlown(60, 'keyboard');
  check(m.steamFit() === null, 'the same browser flown last on a keyboard is generic', String(m.steamFit()));
  m.recordFlown(5, 'touch');
  check(m.steamFit() === 'phone', 'touch is phone from the first flight', String(m.steamFit()));
  m.recordFlown(-50, 'gamepad');
  m.recordFlown(NaN, 'gamepad');
  check(JSON.parse(store.get(KEY)).seconds >= 20 * 60, 'a negative or NaN time takes nothing away', store.get(KEY));
  store.set(KEY, '{broken');
  check(m.steamFit() === null, 'a damaged value is generic', String(m.steamFit()));
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  check(m.steamFit() === null && m.recordFlown(1, 'gamepad').seconds === 1, 'storage that throws is generic and does not throw', '');
  delete globalThis.localStorage;
}

async function open(url, width, height, seedValue, mobile = false) {
  const seed = seedValue ? [`try { localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(seedValue)}); } catch (e) {}`] : [];
  const page = await openPage({ root: ROOT, width, height, url, seed });
  const { cdp, sessionId } = page;
  if (mobile) {
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sessionId);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true }, sessionId);
  }
  const ev = async (expr) => {
    const r = await cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true,
    }, sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  await page.until('Boolean(window.__ui) && window.__ui.screen === "title"', 120000);
  await sleep(600);
  return { page, ev };
}

/* The real panel, shown the way the shell shows it. */
const PROMPT = `const m = await import('/src/share/supportprompt.js');
  window.__beacons = [];
  navigator.sendBeacon = (u, b) => { b.text().then((t) => window.__beacons.push(t)); return true; };
  document.querySelectorAll('.support-prompt').forEach((p) => p.remove());
  const p = m.showSupportPrompt('exit', { onSettings: () => {} });
  await new Promise((r) => setTimeout(r, 300));
  const a = p && p.querySelector('a.support-prompt-steam');
  const head = p && p.querySelector('.support-prompt-head');
  const r = a ? a.getBoundingClientRect() : null;
  if (a) { a.addEventListener('click', (e) => e.preventDefault()); a.click(); }
  /* a beacon's words are read on a promise, which a busy machine keeps late */
  for (let i = 0; i < 20 && !window.__beacons.some((b) => b.includes('steam_click')); i += 1) { await new Promise((r2) => setTimeout(r2, 100)); }
  await new Promise((r2) => setTimeout(r2, 200));
  return { head: head ? head.textContent : '', words: p ? p.querySelector('.support-prompt-message').textContent : '',
    href: a ? a.href : '', beacons: window.__beacons,
    inside: Boolean(r) && r.bottom <= window.innerHeight && r.right <= window.innerWidth && r.top >= 0 };`;

async function main() {
  const pages = [];
  try {
    await rule();

    console.log('  the after-flight panel, in a desktop browser');
    const kinds = [
      ['a new pilot', null, 'Like flying it? Own it.', null],
      ['a pad pilot at five minutes', JSON.stringify({ seconds: 300, input: 'gamepad' }), 'Like flying it? Own it.', null],
      ['a pad pilot at thirty minutes', JSON.stringify({ seconds: 1800, input: 'gamepad' }), 'On a pad or a radio? Own it.', 'pad'],
      ['a keyboard pilot at three hours', JSON.stringify({ seconds: 10800, input: 'keyboard' }), 'Like flying it? Own it.', null],
      ['a pilot who last flew by touch', JSON.stringify({ seconds: 60, input: 'touch' }), 'Got a PC? Fly it there.', 'phone'],
    ];
    for (const [who, seed, head, variant] of kinds) {
      const o = await open('/index.html', 1280, 800, seed);
      pages.push(o.page);
      const got = await o.ev(PROMPT);
      check(got.head === head, `${who}: the panel says ${head}`, got.head);
      const want = `https://store.steampowered.com/app/4944190/webFPV/?utm_source=sim&utm_campaign=prompt${variant ? `&utm_content=${variant}` : ''}`;
      check(got.href === want, `${who}: the store link is tagged`, got.href);
      const clicks = got.beacons.filter((b) => b.includes('steam_click'));
      check(clicks.length === 1 && clicks[0] === '{"v":1,"kind":"steam_click","place":"sim-prompt"}',
        `${who}: a press counts one sim-prompt steam_click and nothing new`, got.beacons.join(' '));
      check(!/achievement|leaderboard|workshop|deck|wishlist/i.test(got.words), `${who}: it names nothing the Steam build lacks`, '');
      await o.page.close();
    }

    console.log('  leaving a flight');
    const o = await open('/index.html', 1280, 800, null);
    pages.push(o.page);
    const left = await o.ev(`window.__ui.onFlightExit(); await new Promise((r) => setTimeout(r, 300));
      return localStorage.getItem(${JSON.stringify(KEY)});`);
    check(Boolean(left) && JSON.parse(left).input === 'keyboard' && JSON.parse(left).seconds === 0, 'it records the flown time and the input once', String(left));
    check(o.page.errors.filter((e) => e.startsWith('uncaught:')).length === 0, 'and nothing threw', '');
    await o.page.close();

    console.log('  a small window, as the long flight check uses');
    const s = await open('/index.html', 400, 260, JSON.stringify({ seconds: 1800, input: 'gamepad' }));
    pages.push(s.page);
    const small = await s.ev(PROMPT);
    check(small.inside, 'the Steam sticker is still inside a 400x260 window with the pad words', '');
    await s.page.close();

    console.log('  a phone');
    const ph = await open('/index.html', 390, 780, null, true);
    pages.push(ph.page);
    const sticker = await ph.ev(`const a = document.querySelector('.brand-chips a.steam-wishlist');
      const r = a ? a.getBoundingClientRect() : null;
      return a ? { words: a.textContent, inside: r.left >= 0 && r.right <= window.innerWidth, wide: document.documentElement.scrollWidth } : null;`);
    check(Boolean(sticker) && sticker.words === 'Steam, for your PC', 'the title sticker says Steam, for your PC', sticker ? sticker.words : 'none');
    check(Boolean(sticker) && sticker.inside && sticker.wide <= 390, 'and fits the phone without scrolling sideways', sticker ? String(sticker.wide) : '');
    await ph.page.close();

    console.log('  desktop title and the Steam edition');
    const d = await open('/index.html', 1280, 800, null);
    pages.push(d.page);
    const dw = await d.ev("const a = document.querySelector('.brand-chips a.steam-wishlist'); return a ? a.textContent : '';");
    check(dw === 'Get it on Steam', 'a desktop title still says Get it on Steam', dw);
    await d.page.close();
    const st = await open('/index.html?edition=steam', 1280, 800, JSON.stringify({ seconds: 99999, input: 'gamepad' }));
    pages.push(st.page);
    const none = await st.ev(`const m = await import('/src/share/supportprompt.js');
      const p = m.showSupportPrompt('exit', {});
      return { stickers: document.querySelectorAll('a.steam-wishlist').length, steamWords: p ? /Steam|On a pad/.test(p.querySelector('.support-prompt-message').textContent) : false };`);
    check(none.stickers === 0 && !none.steamWords, 'the Steam edition shows no sticker and no Steam words', JSON.stringify(none));
    await st.page.close();
  } catch (e) {
    fails += 1;
    console.log(`     FAIL  the check itself: ${e.stack || e.message}`);
  } finally {
    for (const p of pages) {
      await p.close().catch(() => {});
    }
  }
  console.log(`\nsteamfit-check: ${fails === 0 ? 'all pass' : `${fails} failed`}`);
  process.exit(fails);
}

main();
