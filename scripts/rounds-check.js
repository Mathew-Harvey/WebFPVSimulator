/*
 * rounds-check.js: an evening of the games on the ground, in one page.
 *
 * Each game has its own checks, and each of those opens a page of its own. A
 * player does not: they ride, go back to the Mini games page, surf, drift,
 * race, and go round again. What only shows then is one game's light written
 * into another's paint, a listener or a sound left running, a class left on
 * the page, and memory that is never given back. So this goes from card to
 * set up page to playing to Leave for all four, --rounds times,
 * and asks at each stop that nothing went wrong and that the last round
 * holds no more than the second.
 *
 * The second and not the first: on the way round for the first time each game
 * leaves the page what it is asked for once, its modules and the shapes its cars
 * share, about 28 MB for all four, and the first game of the first round is
 * measured before any of that. Nothing is added to it after (2026-12-24: dhsteps
 * 126, 158 and then level), and what is looked for here is what is added.
 *
 * It also counts what is made for the graphics card while a game is being
 * played: a shader linked or a texture sent up in the middle of a run is a
 * frame that comes late, which no average shows.
 *
 *   node scripts/rounds-check.js [--gfx=low] [--rounds=3] [--newart=1] [--games=surf,gtring] [--who=1]
 *
 * --games takes the eight spots beside Ribbon as well, so --games=surfmotu,surfbank
 * is from spot to spot. --who=1 says what of a round is still on the card at the
 * end of it, which is where to look when the count climbs.
 *
 * Minutes on a software rasteriser.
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
import { SPOTS } from '../src/maps/surf/spots.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=')[1];
const gfx = arg('gfx', 'low');
const rounds = Number(arg('rounds', '3'));
const newArt = arg('newart', '0') === '1';
const who = arg('who', '0') === '1';
const games = arg('games', 'dhsteps,surf,drift,gtring').split(',');

/* From the card, and what drives it: the game's own bot, or a held pedal. */
const CARDS = {
  dhridge: "u.act('gate-dhridge-ride')",
  dhsteps: "u.act('gate-dhsteps-ride')",
  dhkaiser: "u.act('gate-dhkaiser-ride')",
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
for (const spot of Object.keys(SPOTS)) {
  /* the card opens the last one surfed, so this is what its track page does */
  CARDS[spot] = `u.gameReturn = true; u.gameLast = 'mg-surf'; u.rideAsk = true; u.playMapGame('${spot}', false)`;
  HANDS[spot] = HANDS.surf;
}
HANDS.dhkaiser = HANDS.dhridge;

const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});
let failures = 0;
function check(name, cond, detail = '') {
  failures += cond ? 0 : 1;
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
}

const page = await openPage({
  root: ROOT,
  width: 480,
  height: 270,
  url: '/index.html?unlock=1',
  seed: [`localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: '${gfx}', graphicsAuto: false, airframeAsked: true, newArt: ${newArt} }));
    /* What a game links ahead of itself, on the grid before its clock
     * (src/render/warm.js, and sendall.js under a map's own warm), is asked
     * for where nobody can feel it and is not counted. The rest is a late
     * frame. */
    window.__made = [];
    window.__acts = [];
    { const C = window.AudioContext; window.AudioContext = class extends C { constructor(...a) { super(...a); window.__acts.push(this); } }; }
    Error.stackTraceLimit = 80;
    for (const k of ['linkProgram', 'texImage2D', 'texStorage2D', 'texImage3D', 'texStorage3D']) {
      const real = WebGL2RenderingContext.prototype[k];
      WebGL2RenderingContext.prototype[k] = function (...a) {
        const ahead = k === 'linkProgram' && /render.(warm|sendall).js/.test(new Error().stack);
        window.__made.push(ahead ? 'warmed' : k);
        if (k === 'linkProgram' && !ahead) {
          /* what it was, so a failure can be looked for: three.js writes the
           * material's kind and name at the head of what it compiles */
          const said = this.getAttachedShaders(a[0]).map((x) => this.getShaderSource(x));
          (window.__late = window.__late || []).push([...new Set(said.join(' ').match(/#define (SHADER_\\w+ \\S+|USE_\\w+)/g) || [])].join(' ').replace(/#define /g, ''));
        }
        return real.apply(this, a);
      };
    }`],
});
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
      return true;
    }
    await sleep(200);
  }
  return false;
};

try {
  await until('return Boolean(window.__shellReady && u && u.onGate && u.onGate());', 150000);
  /* The renderer asks to be told when a shape it has sent up is thrown away,
   * and that is the one place every shape on the card goes past. */
  await ev(`const P = window.__three.BufferGeometry.prototype; const add = P.addEventListener; window.__on = new Map();
    P.addEventListener = function (k, f) {
      if (k === 'dispose' && !window.__on.has(this)) {
        window.__on.set(this, window.__round || 0);
        add.call(this, k, () => window.__on.delete(this));
      }
      return add.call(this, k, f);
    }; return 1;`);
  const held = [];
  for (let n = 1; n <= rounds; n += 1) {
    for (const game of games) {
      await ev(`window.__round = ${held.length + 1}; return 1;`);
      console.log(`round ${n}, ${game}, on ${gfx}${newArt ? ' with the new art style' : ''}`);
      /* A player's first press starts the audio clock and nobody presses here.
       * Stopped, it keeps every sound that is told to end, two megabytes a
       * wave, and that is a leak no player has */
      await page.cdp.send('Runtime.evaluate', { expression: 'window.__acts.forEach((c) => c.resume()); 1', userGesture: true }, page.sessionId);
      await ev("u.act('gate-games'); return 1;");
      await until("return u.gatePageNow() === 'games';", 10000);
      await ev(`${CARDS[game]}; return 1;`);
      const up = await until("return Boolean(r && document.querySelector('.gs.is-setup .gs-go') && getComputedStyle(document.getElementById('loading')).display === 'none');", 170000);
      check('its card is its set up page', up, up ? '' : await ev('return JSON.stringify({ screen: u.screen, map: window.__map && window.__map().id });'));
      if (!up) {
        break;
      }
      /* counted from the press itself: a bike's handlebars were made on the
       * first frame it was ridden, before the page behind had even gone */
      await ev("window.__made.length = 0; window.__late = []; document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
      await until("return !document.querySelector('.gs.is-setup');", 20000);
      /* from the first moment of it: the smoke and the skid marks of a drift
       * were made in the first seconds, which this used to look away from */
      await ev(`${HANDS[game]} r.held = false; return 1;`);
      await sleep(3000);
      /* the game six steps to a drawn frame, so a good part of the run is
       * looked at before the check is old */
      const at = await ev(`const f = r.frame.bind(r); r.frame = (dt, ch, p) => { for (let i = 0; i < 6; i += 1) f(16.67, i ? null : ch, false); }; return r.state;`);
      await sleep(12000);
      const seen = await ev('delete r.frame; return { state: r.state, links: window.__made.filter((k) => k === \'linkProgram\').length, warm: window.__made.filter((k) => k === \'warmed\').length, sent: window.__made.length, late: window.__late };');
      check('no shader is made while it is played', seen.links === 0, `${seen.links} linked late, ${seen.warm} ahead, ${seen.sent} in all, ${at} to ${seen.state}${seen.late.length ? `. Late: ${seen.late.join(' | ')}` : ''}`);
      await ev("u.act('pause'); u.show('paused'); return 1;");
      await until("return u.screen === 'paused' && u.items().length > 4;", 15000);
      const rows = await ev("window.__rows = u.items().filter(Boolean).map((q) => q.label + ' ' + q.action).join(); const i = u.items().find((q) => q && /^Leave$/.test(q.label)); if (i) u.act(i.action); return window.__rows;");
      check('and Leave on the pause is the page it was picked on', await until("return u.onGate() && !window.__ride() && (!u.roomsOn || u.gatePageNow() === 'games');", 60000));
      const left = await ev("return [...document.body.classList].filter((c) => /^is-(riding|setup|film|bike)$/.test(c)).concat([...document.querySelectorAll('.ride-hud, .gs, .fs, .surf-hud, .gt')].map((e) => e.className)).join();");
      check('with nothing of the game left on it', left === '', left);
      const errs = page.errors.splice(0).filter((e) => !/api\/|ERR_CONNECTION_REFUSED|Failed to load resource/.test(e));
      check('and no errors', errs.length === 0, errs.slice(0, 2).join(' | ').slice(0, 400));
      await page.cdp.send('HeapProfiler.collectGarbage', {}, page.sessionId);
      /* A square of the map is sent up the first time it is looked at, so the
       * count goes up for as long as there are squares nobody has looked at.
       * What is lost is what is on the card and on no map */
      const m = await ev("const on = new Set(); window.__mapScene().traverse((o) => { if (o.geometry) on.add(o.geometry); }); let lost = 0; for (const g of window.__on.keys()) lost += on.has(g) ? 0 : 1; return { ...window.__gpuMemory(), lost, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0 };");
      held.push({ n, game, ...m });
      console.log(`        ${m.geometries} geometries (${m.lost} on no map), ${m.textures} textures, ${m.programs} programs, ${m.heap} MB of script`);
      if (who && held.length > 1) {
        /* sent up in the round before this one, and still there */
        console.log(await ev(`const by = {}; const owner = new Map();
          window.__mapScene().traverse((o) => { if (o.geometry) { let p = o; const w = []; while (p && w.length < 4) { w.unshift(p.name || p.type); p = p.parent; } owner.set(o.geometry, w.join('/')); } });
          for (const [g, n] of window.__on) { if (n === ${held.length - 1} && !owner.has(g)) { const k = [g.type, g.name, Object.keys(g.attributes).join('+'), g.attributes.position ? g.attributes.position.count : 0, 'on no map'].join(' '); by[k] = (by[k] || 0) + 1; } }
          return Object.entries(by).map(([k, n]) => '        kept: ' + n + ' x ' + k).join('\\n');`));
      }
    }
  }
  console.log('what is kept');
  for (const game of games) {
    const a = held.find((h) => h.game === game && h.n === Math.min(2, rounds - 1));
    const b = held.find((h) => h.game === game && h.n === rounds);
    if (a && b && rounds > 1) {
      /* the page is over that game's own map, so it is held to its own last
       * time: a little over, for what the games between have in common */
      check(`${game} again holds no more than it did the time before`, b.lost <= a.lost + 10 && b.textures <= a.textures + 6 && b.heap <= a.heap + 25, `${a.lost} geometries on no map and ${a.textures} textures, then ${b.lost} and ${b.textures}; ${a.heap} MB of script, then ${b.heap}`);
    }
  }
} catch (e) {
  failures += 1;
  console.log(`  FAIL  ${e.message}`);
} finally {
  await page.close();
}
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
