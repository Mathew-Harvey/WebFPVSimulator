/*
 * ride-whole.js: a whole run of a bike track, held to what a stranger would
 * call broken, from the gate to the results and through the film of it.
 *
 *   node scripts/ride-whole.js                       npm run check:wholerun
 *   node scripts/ride-whole.js --map=dhloup --by=pad --hour=night
 *   node scripts/ride-whole.js --shots=/tmp/look --every=6
 *   node scripts/ride-whole.js --map=dhsteps --by=touch --size=390x844 --lang=de
 *
 * WHY THIS EXISTS. The other checks of the bikes each look at one thing, for
 * as long as that thing takes, and mostly at Sakamichi. A player rides two or
 * three minutes of one of ten hills, and what they would write in about is
 * anywhere on it: a lens in a tree at 1:40, a rider who stands, a line cut off
 * in the one place it is long. This rides all of it, by the hands a player has
 * (keys that are down or up, a pad's stick and triggers, or thumbs on the
 * glass), and looks at every frame. Whoever rides it is no racer: they lean into
 * a bend early or late and too much, hop where there is nothing to hop, try a
 * hand off in the air, change the camera, and fall. From a seed, so that a run
 * that finds something can be had again.
 *
 * WHAT A FRAME IS HELD TO. Numbers that are numbers. A bike that goes on: not
 * standing while its rider pedals, not somewhere else than a moment ago, not
 * turned over in one picture. A lens above the ground, in nothing solid, that
 * moves as a lens does unless it is cut. And on the screen, twice a second: no
 * word past the edge of the window or of its own box, and no two pieces of it
 * on top of each other.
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

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerQuadPicker, openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, or) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || `--${name}=${or}`).slice(name.length + 3);
const ALL = 'dhsteps,dhridge,dhstein,dhboreal,dhkaiser,dhedel,dhloup,dhours,dhrenard,dhhollow';
const MAPS = arg('map', ALL).split(',');
const BY = arg('by', 'keys,pad,touch').split(',');
const HOURS = arg('hour', 'own,night').split(',');
const SHOTS = arg('shots', '');
const EVERY = Number(arg('every', 8));
const GFX = arg('gfx', 'low');
/* --size=390x844 and --lang=de: the glass it is read on, and in which language */
const SIZE = arg('size', '').split('x').map(Number);
const LANG = arg('lang', '');
const MODE = arg('mode', 'assist,manual').split(',');
const SEED = Number(arg('seed', 1));
/* --trace=84500-84800: every picture between those two, ms of the run, in numbers */
const TRACE = arg('trace', '0-0').split('-').map(Number);

const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});
let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
}

const PAD = `window.__pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, mapping: 'standard', connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
navigator.getGamepads = () => [window.__pad, null, null, null];`;

/* In the page: the hands, the eyes and the clock. */
const WATCHER = `
  const { riderSticks } = await import('/src/game/ridemodel.js');
  const { legAt } = await import('/src/maps/downhill/course.js');
  const { inside } = await import('/src/maps/downhill/runners.js');
  const r = window.__ride();
  const dh = r.dh;
  const W = window.__whole = { bad: {}, n: 0, still: 0, was: null, frames: 0, ways: new Set() };
  const say = (what, at) => { const b = W.bad[what] = W.bad[what] || { n: 0, at: [] }; b.n += 1; if (b.at.length < 4) b.at.push(at); };
  const down = new Set();
  const press = (code, on) => { if (on === down.has(code)) return; if (on) down.add(code); else down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true })); };
  const at = (sel, type, id, dx = 0) => { const e = document.querySelector(sel); const b = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: b.left + b.width / 2 + dx, clientY: b.top + b.height / 2, bubbles: true, cancelable: true, pointerType: 'touch' })); };
  /* a pointer that is made up cannot be captured, which is the page's own doing */
  Element.prototype.setPointerCapture = function () {};
  const S = {};
  let seed = SEED_IN;
  const dice = () => { seed = (seed + 0x6D2B79F5) >>> 0; let q = seed; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
  /* a number of this moment's own, the same for a second or two */
  const lot = (k) => { const q = Math.sin((Math.floor(W.n / 90) + 1) * 12.9898 * k + SEED_IN) * 43758.5453; return q - Math.floor(q); };
  const bend = (s) => r.model.bendAt(s, legAt(r.course, s));
  let wander = 0; let next = 300; let hop = 0; let trick = 0; let idle = 0;
  let heldBy = 0;
  let thumb = null;
  const touchHold = { pedal: false, brake: false, hop: false };
  W.hands = (by) => {
    const m = r.model;
    riderSticks(m, 0.55 + 0.35 * lot(3), S);
    /* a hand that is not sure: it wanders, and it is late */
    wander += (dice() * 2 - 1) * 0.09 - wander * 0.02;
    if (r.mode === 'assist') S.steer = Math.max(-1, Math.min(1, bend(Math.min(r.course.length - 2, m.s + 3)) * 9 * (0.4 + lot(5)) + wander));
    else S.steer = Math.max(-1, Math.min(1, S.steer + wander * 0.5));
    if (W.n >= next) { next = W.n + 60 + dice() * 420; const what = dice(); hop = what < 0.55 ? W.n + 14 + dice() * 40 : 0; if (what > 0.9 && r.state === 'run') W.view = true; if (what > 0.6 && what < 0.7) idle = W.n + 50; }
    if (m.air && lot(7) > 0.6) trick = W.n + 7;
    /* (and nobody lets go of a trick on the very picture the wheels touch: done
     * at every landing that is a hop each time, and none of them ridden) */
    S.hop = W.n < hop || W.n < trick;
    if (W.n < idle) { S.pedal = 0; S.brake = 1; }
    const go = r.state === 'wait' || r.state === 'run';
    if (!go) { S.pedal = 0; S.brake = 0; S.steer = 0; S.hop = false; }
    if (by === 'pad') {
      const P = window.__pad; P.axes[0] = S.steer; P.buttons[7].value = S.pedal; P.buttons[7].pressed = S.pedal > 0.3; P.buttons[6].value = S.brake; P.buttons[6].pressed = S.brake > 0.3; P.buttons[0].pressed = S.hop; P.buttons[0].value = S.hop ? 1 : 0; P.timestamp += 1;
    } else if (by === 'keys') {
      /* a finger is down or up, for a tenth of a second at the least */
      heldBy += S.steer;
      if (W.n % 6 === 0) { const k = heldBy / 6; heldBy = 0; W.owed = (W.owed || 0) + k; const s = W.owed > 0.5 ? 1 : (W.owed < -0.5 ? -1 : 0); W.owed = Math.max(-1, Math.min(1, W.owed - s)); press('KeyD', s > 0); press('KeyA', s < 0); }
      press('KeyW', S.pedal > 0.3); press('KeyS', S.brake > 0.4); press('Space', S.hop);
    } else {
      for (const k of ['pedal', 'brake', 'hop']) { const on = Number(S[k]) > 0.3; if (on !== touchHold[k]) { touchHold[k] = on; at('.ride-t-' + k, on ? 'pointerdown' : 'pointerup', { pedal: 21, brake: 22, hop: 23 }[k]); } }
      if (thumb === null) { at('.ride-steer', 'pointerdown', 20); thumb = 0; }
      at('.ride-steer', 'pointermove', 20, S.steer * 70);
    }
  };
  /* the camera is changed by the key, the button or the glass that does it */
  W.turnView = (by) => { if (by === 'touch') document.querySelector('.ride-t-cam').click(); else { press('KeyV', true); press('KeyV', false); } };
  /* which way the picture looks: by its own turn where it has one */
const facing = () => { const c = r.cam; const q = r.quat; const v = r.useQuat ? [-2 * (q.x * q.z + q.w * q.y), -2 * (q.y * q.z - q.w * q.x), -(1 - 2 * (q.x * q.x + q.y * q.y))] : [c[3] - c[0], c[4] - c[1], c[5] - c[2]]; const l = Math.hypot(...v); return v.map((k) => k / l); };
  W.look = (kind) => {
    const p = r.pose; const c = r.cam; const t = kind + ' ' + (r.edit ? r.edit.t : r.runMs).toFixed(0) + 'ms s' + (r.edit ? p.s || 0 : r.model.s).toFixed(0);
    const all = [p.x, p.y, p.z, p.roll, p.pitch, p.yaw, r.fov, ...c.slice(0, 6)];
    if (!all.every(Number.isFinite)) { say('a number that is not one', t); return; }
    const y = dh.ground.floor(c[0], c[2]);
    if (c[1] < y + 0.12) say('the lens is under the ground', t + ' by ' + (y - c[1]).toFixed(2));
    for (const q of W.solids) {
      if (Math.abs(q.x - c[0]) < q.far && Math.abs(q.z - c[2]) < q.far && q.holds(c[0], c[1], c[2])) { say('the lens is in something solid', t + ' ' + (q.p.name || q.p.kind || q.p.t)); break; }
    }
    const far = Math.hypot(c[0] - p.x, c[1] - p.y, c[2] - p.z);
    const shot = r.edit ? r.edit.shot + '/' + r.edit.view : r.camMode;
    if ((r.edit ? r.edit.t : r.runMs) > TRACE0 && (r.edit ? r.edit.t : r.runMs) < TRACE1) (W.trace = W.trace || []).push([kind, r.edit ? r.edit.t.toFixed(0) + ' shot ' + r.edit.shot + ' ' + (r.take[r.edit.i] || {}).shot : r.runMs.toFixed(0), (p.s || 0).toFixed(2), 'v' + r.model.v.toFixed(1), 'y' + p.y.toFixed(2), 'air' + p.air, 'down' + r.model.down.toFixed(0), r.camMode, 'pull' + r.pull.toFixed(2), 'lean ' + ['lean', 'whip', 'tipped', 'psi', 'tail'].map((k) => (r.model[k] || 0).toFixed(2)).join(' '), 'roll ' + p.roll.toFixed(2), 'from the rider', ...[0, 1, 2].map((k) => (c[k] - [p.x, p.y, p.z][k]).toFixed(2)), 'floor' + (c[1] - y).toFixed(2), 'looks', r.useQuat ? 'q' : 'at', ...facing().map((k) => k.toFixed(2)), 'fallT' + (r.look.fallT || 0).toFixed(2)].join(' '));
    const w = W.was;
    /* a fall ends behind a wipe that goes off the picture after it */
    /* (and so does being put back from where they stood and pedalled) */
    const back = Boolean(w) && r.model.s < w.at - 3;
    W.after = r.model.down > 0 || back ? 12 : Math.max(0, (W.after || 0) - 1); const wiped = W.after > 0 && r.model.down <= 0;
    if (w && w.kind === kind && w.shot === shot && !(back && kind === 'run') && w.down === (kind === 'film' ? p.down > 0 : r.model.down > 0) && !w.cut) {
      const step = Math.hypot(c[0] - w.c[0], c[1] - w.c[1], c[2] - w.c[2]);
      const ride = Math.hypot(p.x - w.p[0], p.y - w.p[1], p.z - w.p[2]);
      /* (after a fall the film cuts to the rider put back, up the hill) */
      if (ride > Math.max(0.42, (p.v || r.model.v) / 60 * 2.2) && !(kind === 'film' && ride > 3)) say('the bike is somewhere else', t + ' ' + ride.toFixed(2) + ' up ' + (p.y - w.p[1]).toFixed(2) + ' across ' + (r.model.d - w.d).toFixed(2) + ' air ' + w.air + '>' + p.air);
      /* (the lens comes in at once where something is between it and the rider) */
      if (kind === 'run' && !wiped && r.pull >= w.pull - 0.02 && step > Math.max(0.5, r.model.v / 60 * 2.5)) say('the lens jumps', t + ' ' + step.toFixed(2));
      const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const apart = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      const dir = facing();
      if (kind === 'run' && !wiped && apart(dir, w.dir) > 0.2) say('the lens swings round', t + ' ' + apart(dir, w.dir).toFixed(2));
      if (r.model.down <= 0 && !r.edit && Math.max(turn(p.roll, w.roll), turn(p.pitch, w.pitch), turn(p.yaw, w.yaw)) > 0.3) say('the bike turns over in one picture', t + ' roll ' + (p.roll - w.roll).toFixed(2) + ' pitch ' + (p.pitch - w.pitch).toFixed(2) + ' yaw ' + (p.yaw - w.yaw).toFixed(2) + ' flip ' + (p.flip || 0).toFixed(2) + ' air ' + w.air + '>' + p.air + ' ' + (r.model.event || ''));
    }
    W.was = { kind, shot, at: r.model.s, pull: r.pull, d: r.model.d, air: p.air, down: kind === 'film' ? p.down > 0 : r.model.down > 0, c: c.slice(0, 6), p: [p.x, p.y, p.z], dir: facing(), roll: p.roll, pitch: p.pitch, yaw: p.yaw };
    if (far > 60 && !r.edit) say('the rider is a long way off', t + ' ' + far.toFixed(0));
    if (kind === 'run' && r.state === 'run' && r.model.down <= 0) {
      W.still = r.model.v < 0.7 ? W.still + 1 : 0;
      if (W.still === 240) say('the rider stands', t + ' d' + r.model.d.toFixed(1));
    }
  };
  /* what is on the glass: every piece of writing, in the window, in its box and
   * clear of the others */
  W.read = (kind, root) => {
    const t = kind + ' ' + (r.edit ? r.edit.t : r.runMs).toFixed(0) + 'ms';
    const out = [];
    for (const e of root.querySelectorAll('*')) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
      if (e.checkVisibility && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const st = getComputedStyle(e); if (/, 0\\)$/.test(st.color)) continue;
      let o = 1; for (let q = e; q && q !== root; q = q.parentElement) o *= +getComputedStyle(q).opacity; if (o < 0.2) continue;
      /* (the letters, and not the row a second line of them has to itself) */
      const g = document.createRange(); const rows = []; const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { g.selectNodeContents(walk.currentNode); for (const q of g.getClientRects()) if (q.width) rows.push(q); }
      if (!rows.length) continue;
      let line = { left: Math.min(...rows.map((q) => q.left)), right: Math.max(...rows.map((q) => q.right)), top: Math.min(...rows.map((q) => q.top)), bottom: Math.max(...rows.map((q) => q.bottom)) }; line.width = line.right - line.left; line.height = line.bottom - line.top;
      /* what an ellipsis leaves of it */
      if (st.overflow !== 'visible') { const q = e.getBoundingClientRect(); line = { left: Math.max(line.left, q.left), right: Math.min(line.right, q.right), top: line.top, bottom: line.bottom, height: line.height }; line.width = line.right - line.left; }
      /* a letter is less tall than its line */
      const less = line.height * 0.18; const b = { left: line.left, right: line.right, top: line.top + less, bottom: line.bottom - less, width: line.width, height: line.height - 2 * less };
      const says = e.textContent.trim().slice(0, 40);
      const scroll = e.closest('.gs, .ride-panel, [data-scroll]');
      const ghost = scroll && scroll.scrollHeight > scroll.clientHeight + 2;
      if (b.left < -1 || b.right > innerWidth + 1 || (!ghost && (b.top < -1 || b.bottom > innerHeight + 1))) say('words past the edge of the window', t + ' ' + e.className + ' "' + says + '" ' + [b.left, b.top, b.right, b.bottom].map(Math.round));
      if (st.overflow !== 'visible' && st.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2) say('words cut off', t + ' ' + e.className + ' "' + says + '"');
      out.push({ e, b, says });
    }
    for (let i = 0; i < out.length; i += 1) for (let j = i + 1; j < out.length; j += 1) {
      const a = out[i]; const b = out[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.b.right, b.b.right) - Math.max(a.b.left, b.b.left); const h = Math.min(a.b.bottom, b.b.bottom) - Math.max(a.b.top, b.b.top);
      /* a list that is scrolled goes under the buttons at the foot of its page */
      const foot = (e) => e.closest('.gs-acts, .gs-foot'); const rows = (e) => { const r = e.closest('.gs-rows'); return r && r.closest('.gs').scrollHeight > r.closest('.gs').clientHeight + 2; }; if ((foot(a.e) && rows(b.e)) || (foot(b.e) && rows(a.e))) continue;
      if (w > 6 && h > Math.min(a.b.height, b.b.height) * 0.4) say('words over words', t + ' "' + a.says + '" and "' + b.says + '"');
    }
  };
  W.solids = dh.parts.filter((p) => p.solid !== false && (p.t === 'box' || (p.a && p.b))).map((p) => {
    if (p.t === 'box') return { p, x: (p.lo[0] + p.hi[0]) / 2, z: (p.lo[2] + p.hi[2]) / 2, far: Math.hypot(p.hi[0] - p.lo[0], p.hi[2] - p.lo[2]) / 2 + 0.1, holds: (x, y, z) => x > p.lo[0] && x < p.hi[0] && y > p.lo[1] && y < p.hi[1] && z > p.lo[2] && z < p.hi[2] };
    const d = [0, 1, 2].map((k) => p.b[k] - p.a[k]); const l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    return { p, x: (p.a[0] + p.b[0]) / 2, z: (p.a[2] + p.b[2]) / 2, far: Math.sqrt(l) / 2 + (p.r || 0) + 0.1, holds: (x, y, z) => { const w = [x - p.a[0], y - p.a[1], z - p.a[2]]; const k = l ? Math.max(0, Math.min(1, (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / l)) : 0; return (w[0] - d[0] * k) ** 2 + (w[1] - d[1] * k) ** 2 + (w[2] - d[2] * k) ** 2 < (p.r || 0) ** 2; } };
  });
  const f = r.frame.bind(r);
  const now = performance.now.bind(performance); let clock = now(); performance.now = () => clock;
  const N = { pitch: 0, roll: 0, yaw: 0, throttle: 0 };
  r.frame = () => f(0, N, false);
  W.one = (ms) => { clock += ms; f(ms, N, false); W.n += 1; };
  return W.solids.length;`;

async function whole(map, by, hour, mode, seed) {
  console.log(`${map} by ${by}, ${mode}, ${hour === 'own' ? 'in its own light' : hour}, seed ${seed}`);
  const touch = by === 'touch';
  const page = await openPage({
    root: ROOT, width: SIZE[1] ? SIZE[0] : (touch ? 844 : 1280), height: SIZE[1] || (touch ? 390 : 720), touch, url: `/index.html?map=${map}&fly=1&unlock=1${LANG ? `&edition=steam&lang=${LANG}` : ''}`,
    seed: ['window.webfpvDesktop = {};', ...(by === 'pad' ? [PAD] : []), `localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: '${GFX}', graphicsAuto: false, realPhysicsTold: true }));`],
  });
  const ev = (js) => page.evaluate(`(async () => { ${js} })()`);
  const until = async (js, n = 600) => {
    for (let i = 0; i < n; i += 1) {
      if (await ev(js).catch(() => false)) {
        return true;
      }
      await sleep(200);
    }
    return false;
  };
  let k = 0;
  const shot = async (what) => {
    if (SHOTS) {
      await ev('await new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(q)))); return 1;');
      const z = await page.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }, page.sessionId);
      await writeFile(join(SHOTS, `${map}-${by}-${mode}-${hour}${LANG ? `-${LANG}` : ''}${SIZE[1] ? `-${SIZE.join('x')}` : ''}-${String(k).padStart(2, '0')}-${what}.jpg`), Buffer.from(z.data, 'base64'));
      k += 1;
    }
  };
  try {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready);");
    await answerQuadPicker(page, 20000).catch(() => {});
    await until("return window.__ui.screen === 'flight'");
    await ev("window.__ui.onRide('start'); return 1;");
    if (!check('it opens', await until('return Boolean(window.__ride() && document.querySelector(".gs.is-setup .gs-go"))', 300)) && failed > 40) {
      return;
    }
    await sleep(1200);
    await ev(`const r = window.__ride(); r.prefs.hour = '${hour}'; r.setLight(); if (r.mode !== '${mode}') r.setMode('${mode}'); return 1;`);
    await sleep(600);
    await shot('setup');
    await ev(WATCHER.replaceAll('SEED_IN', String(seed)).replaceAll('TRACE0', String(TRACE[0])).replaceAll('TRACE1', String(TRACE[1])));
    await ev("window.__whole.read('set up', document.querySelector('.gs.is-setup')); return 1;");
    /* THE RIDER BESIDE THE PAGE is there to be seen, all the way across the
     * camera's drift: at two gates a post of the hut slid over them */
    const hid = await ev(`const r = window.__ride(); const W = window.__whole; const C = r.env.clear; const was = r.sheetMs; const out = [];
      for (let t = 3000; t < 23000; t += 500) { r.sheetMs = t; r.stand(0); const p = r.pose; const c = r.cam; const to = [p.x, p.y + 1, p.z]; const from = [c[0], c[1], c[2]]; if (!C(to, from) || !C.small(to, from)) out.push(t); W.look('set up'); }
      r.sheetMs = was; W.was = null; return out;`);
    check('nothing stands between the camera and the rider on the set up page', hid.length === 0, hid.length ? `${hid.length} of 40 looks` : '');
    /* the button is what a player presses */
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    await ev('const W = window.__whole; for (let i = 0; i < 300; i += 1) { W.one(1000 / 60); W.look("gate"); if (i % 30 === 0) W.read("gate", document.querySelector(".ride-hud")); } return 1;');
    await shot('gate');
    let state = 'wait';
    for (let turn = 0; turn < 80 && state !== 'done'; turn += 1) {
      state = await ev(`const r = window.__ride(); const W = window.__whole; const by = '${by}';
        for (let i = 0; i < ${EVERY * 60} && r.state !== 'done'; i += 1) { W.hands(by); if (W.view) { W.view = false; W.turnView(by); } W.one(1000 / 60); if (r.state === 'done') break; W.look('run'); W.ways.add(r.sticks.keys ? 'keys' : 'other'); if (i % 30 === 0) W.read('run', document.querySelector('.ride-hud')); if (i % 240 === 239) await new Promise((q) => setTimeout(q, 0)); }
        return r.state;`);
      await shot(state === 'done' ? 'results' : 'run');
    }
    const ran = await ev(`const r = window.__ride(); return { state: r.state, ms: r.result && r.result.ms, clock: Math.round(r.clockMs), falls: r.crashes, best: r.best && r.best.ms, mode: r.mode, kept: Object.keys(localStorage).filter((q) => q.includes('downhill.best')).map((q) => q + '=' + localStorage.getItem(q).slice(0, 60)), title: (document.querySelector('.ride-hud .gs-title') || {}).textContent, ways: [...window.__whole.ways], splits: r.splits.length, marks: r.marks.length };`);
    console.log(`        ${JSON.stringify(ran)}`);
    check('the run is run out', ran.state === 'done');
    check('and the time on the page is the time of the run, kept once, on this track', ran.ms > 60000 && ran.ms === ran.clock && ran.best === ran.ms && ran.kept.length === 1 && ran.kept[0].includes(map) && ran.kept[0].includes(String(ran.ms)) && ran.splits === ran.marks, JSON.stringify(ran.kept));
    check('by the hands it was meant to be', by === 'keys' ? ran.ways.includes('keys') : !ran.ways.includes('keys'), ran.ways.join());
    await sleep(900);
    await ev("window.__whole.read('results', document.querySelector('.ride-hud')); return 1;");
    await shot('results-in');
    /* the film of it, from the first picture to the last */
    await ev('window.__ride().watch(); return 1;');
    const film = await ev(`const r = window.__ride(); const W = window.__whole; W.was = null; let n = 0; let shots = new Set();
      while (r.edit && r.edit.t < r.edit.end - 40 && n < 20000) { const cam = r.edit.shot; W.one(1000 / 60); if (!r.edit) break; if (r.edit.shot !== cam) W.was = null; W.look('film'); shots.add(r.edit.shot); n += 1; if (n % 240 === 0) await new Promise((q) => setTimeout(q, 0)); }
      return { n, shots: shots.size, screen: Boolean(r.screen) };`);
    check('and the film of it runs to its end', film.n > 600 && film.shots > 3, JSON.stringify(film));
    await shot('film');
    if (TRACE[1]) {
      console.log(await ev('const T = window.__ride().take; const o = []; for (let i = 1; i < T.length; i += 1) if (Math.abs(T[i].s - T[i - 1].s) > 3 || T[i].t < T[i - 1].t) o.push([i, T[i - 1].t.toFixed(0), T[i].t.toFixed(0), T[i - 1].s.toFixed(1), T[i].s.toFixed(1), T[i - 1].down.toFixed(0), T[i].down.toFixed(0)].join(" ")); return "cuts of the take: " + T.length + " " + o.join(" | ");'));
      console.log((await ev('return window.__whole.trace || [];')).join('\n'));
    }
    const bad = await ev('return window.__whole.bad;');
    for (const [what, b] of Object.entries(bad)) {
      check(what, false, `${b.n} times: ${b.at.join(' | ')}`);
    }
    check('nothing in it a stranger would call broken', Object.keys(bad).length === 0);
    /* (the desktop build's own words are not in this repository) */
    const errors = page.errors.filter((e) => !/src\/steam\/lang\//.test(e));
    check('no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | ').slice(0, 400));
  } catch (e) {
    check('it could be looked at', false, String(e).slice(0, 400));
  } finally {
    await page.close();
  }
}

if (SHOTS) {
  await mkdir(SHOTS, { recursive: true });
}
let turn = 0;
for (const map of MAPS) {
  for (const by of BY) {
    for (const hour of HOURS) {
      for (const mode of MODE) {
        await whole(map, by, hour, mode, Math.round(SEED * 100) + turn);
        turn += 1;
      }
    }
  }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
