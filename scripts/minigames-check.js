/*
 * minigames-check.js: the mini games flown solo in the real page, in
 * headless Chromium. The game modules have their own Node checks
 * (scripts/dogfight-selftest.js, scripts/ribbons-selftest.js) and the room
 * versions are in scripts/together-shots.js; this one is the seams between
 * a game and the shell that neither can see: a pop putting the pilot back,
 * a round ending and the next one starting, leaving, a restart, a quad of
 * another size, and the results table's buttons.
 *
 *   node scripts/minigames-check.js [--only=menu,ride,gt]
 *   node scripts/minigames-check.js --only=hands-surf   (or -dhsteps, -drhoshi, -gtring; --only=hands is all four)
 *   node scripts/minigames-check.js --only=keys-ride,keys-surf,rumble-ride,rumble-surf   (what a bike and a board are ridden with, and the pad's shake)
 *
 * The scenes are the wanted() names at the foot of this file.
 *
 * Minutes of wall clock on a software rasteriser. Written for the bug hunt
 * of 2026-10-29 ("Across all games before we push to main, please do a bug
 * hunt and polish run").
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

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { answerQuadPicker, openPage as openOne } from '../tests/lib/page.js';
import { RUN_OUT } from './lib/runout.js';
import { ALL_MAPS, HILL_IDS } from '../src/maps/registry.js';
import { SETTINGS_KEY } from '../src/ui/ui.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const only = new Set((process.argv.find((a) => a.startsWith('--only=')) || '--only=').slice(7).split(',').filter(Boolean));
/* Every name there is goes by here, so one that is no scene's can be told: it
 * ran nothing, and said all passed. */
const known = new Set();
const picked = (name) => known.add(name) && only.has(name);
const wanted = (name) => picked(name) || !only.size;
/* A best run of the whole track to ride beside: the page's own finish here is a
 * bike put down just above the line, and that is no run to keep a ghost of. */
const BEST_BESIDE = `const { RideModel, RIDE_STEP, riderSticks } = await import('/src/game/ridemodel.js'); const { tapeOfTake, ghostOn } = await import('/src/share/rideghosts.js');
  const gm = new RideModel(r.course, 'assist'); const gs = {}; const gp = {}; const take = []; let gt = 0;
  for (let i = 0; gm.s < r.course.finishS && gt < 400; i += 1, gt += RIDE_STEP) { riderSticks(gm, 0.8, gs); gm.step(gs); if (i % 8 === 0) { gm.pose(gp); take.push({ t: gt * 1000, ...gp, down: gm.down }); } }
  r.bestGhost = ghostOn(tapeOfTake(take, r.course, gt * 1000), r.course);`;

const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});

/* A map the web leaves to the Steam edition is asked for with the lock off. */
const openPage = (o) => {
  const map = (/[?&]map=([\w-]+)/.exec(o.url || '') || [])[1];
  return openOne(ALL_MAPS.some((m) => m.id === map && m.steamOnly) ? { ...o, url: `${o.url}&unlock=1` } : o);
};
/* `--map=drift,surf`: a scene that goes round several, on those alone. */
const onMap = (id) => {
  const maps = (process.argv.find((a) => a.startsWith('--map=')) || '').slice(6);
  return !maps || maps.split(',').includes(id);
};

let failures = 0;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`  PASS  ${name}${detail ? `: ${detail}` : ''}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `: ${detail}` : ''}`);
  }
  return Boolean(cond);
}

/* What makes a page the Steam edition (src/share/steamlock.js). */
const STEAM_SEED = 'window.webfpvDesktop = {};';

/* `unlock=1` on every address: a track of the mini games that is Steam's only is
 * no map at all on the web (src/maps/tracks.js), and what these scenes hold is
 * the game on it. What the web shows instead is scripts/steamlock-check.js. */

/* A page on `map`, flying, past the quad picker. */
async function flying(map, craft = '5inch', seed = []) {
  const page = await openPage({ root: ROOT, width: 800, height: 450, url: `/index.html?map=${map}&craft=${craft}&fly=1&unlock=1`, seed });
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  const until = async (body, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ev(body)) {
        return true;
      }
      await sleep(200);
    }
    return false;
  };
  if (!(await until('return !!window.__shellReady', 120000))) {
    throw new Error('the shell never came up');
  }
  if (!(await until(`const m = window.__map ? window.__map() : null; return Boolean(m && m.ready && m.id === '${map}');`, 150000))) {
    throw new Error(`${map} never became ready`);
  }
  await answerQuadPicker(page, 60000).catch(() => {});
  await until("return window.__ui.screen === 'flight'", 20000);
  return { page, ev, until };
}

/* Errors the page logged that are not the board being away. */
function pageErrors(page) {
  return page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|Failed to load resource/.test(e));
}

const G = 'const g = window.__dogfight();';

/* A filming round that is over puts a note at the edge and nothing in the
 * middle (the owner, 2026-12-24). This holds it to that and then opens the
 * table as a pilot does, from the note. */
async function noteThenTable(ev, until) {
  /* Counted in drawn frames and not seconds. A loaded machine can take longer
   * than any fixed wait to draw one, and what a pilot sees is the frames: the
   * note is up by the third after the round is over. */
  const seen = await ev("for (let i = 0; i < 3; i += 1) await new Promise((r) => requestAnimationFrame(r)); const n = document.querySelector('.df-note'); const g = window.__dogfight(); return { up: Boolean(n && !n.classList.contains('is-off') && /Round over/.test(n.textContent)), over: Boolean(g && g.over), screen: window.__ui.screen };");
  check('the end of the round is a note at the edge', seen.up, seen.up ? '' : JSON.stringify(seen));
  const clear = await ev("const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return document.querySelector('.df-result').classList.contains('is-off') && !(t && t.closest('.df-note, .df-result, .film-card'));");
  check('and nothing is in the middle of the view', clear);
  /* the first film earns an achievement as it ends, in the same corner */
  await ev("const M = await import('/src/ui/minitoast.js'); const L = await import('/src/game/minilist.js'); M.showMiniToast(L.miniById('FILM_FIRST')); return 1;");
  const apart = await until("const t = document.querySelector('.mini-toast.show'); const n = document.querySelector('.df-note'); return Boolean(t && n) && t.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 2;", 12000);
  check('nor an achievement over the note', apart);
  await ev("[...document.querySelectorAll('.df-note .df-btn')].find((b) => b.textContent.startsWith('Results')).click(); return 1;");
  check('and the table is up when it is asked for', await until("return !document.querySelector('.df-result').classList.contains('is-off')", 3000));
}

async function sceneDogfight() {
  console.log('dogfight: solo on the town');
  const { page, ev, until } = await flying('city');
  try {
    await ev("window.__ui.dogfight = { bots: 2, skill: 'rookie', round: '3m', hits: 'arcade' }; return 1;");
    check('the fight is built once its modules land', await until('return Boolean(window.__dogfight())', 20000));
    check('the gun is live while it flies', await ev('return window.__input.weaponsLive === true'));
    await ev('window.__stick(0, 0, 0, 0.7); return 1;');
    check('taking off starts the round', await until(`${G} return g.startedMs >= 0;`, 20000));
    const finite = await ev(`${G} for (let i = 0; i < g.cap; i += 1) { if (!Number.isFinite(g.x[i] + g.y[i] + g.z[i])) return false; } return true;`);
    check('every slot is somewhere real', finite);

    /* A pop of the pilot: back at the spawn, out for the wait, then whole. */
    await ev(`${G} g.shieldUntil[0] = 0; g.damage(0, 1, 500, 'gun', g.x[0], g.y[0], g.z[0]); return 1;`);
    check('a pop takes the pilot out', await until(`${G} return g.alive[0] === 0;`, 3000));
    check('and the HUD says so', await until("return !document.querySelector('.df-pop').classList.contains('is-off')", 3000));
    check('and back in once the wait is over', await until(`${G} return g.alive[0] === 1 && g.hp[0] === g.hpMax;`, 30000));

    /* The round ends: the table, then a new round on its own. */
    const round = await ev(`${G} return g.round;`);
    await ev(`${G} g.roundMs = g.clockMs - g.startedMs + 30; return 1;`);
    check('the clock running out ends the round', await until(`${G} return g.over;`, 10000));
    check('and the table is up', await until("return !document.querySelector('.df-result').classList.contains('is-off')", 3000));
    const buttons = await ev("return [...document.querySelectorAll('.df-result .df-btn')].map((b) => b.textContent)");
    check('a solo table has Again, Change the fight and Leave', ['Again', 'Change the fight', 'Leave'].every((b) => buttons.includes(b)), buttons.join(', '));
    await ev("[...document.querySelectorAll('.df-result .df-btn')].find((b) => b.textContent === 'Again').click(); return 1;");
    check('Again starts the next round', await until(`${G} return !g.over && g.round === ${round + 1};`, 5000));
    check('and puts the table away', await until("return document.querySelector('.df-result').classList.contains('is-off')", 3000));

    /* A restart is a fresh round. */
    const r2 = await ev(`${G} return g.round;`);
    await ev("window.__ui.act('restart'); return 1;");
    check('a restart starts a fresh round', await until(`${G} return g.round === ${r2 + 1};`, 10000));

    /* Quit to title is the end of the fight too, not a fight behind the
     * menus waiting for the next Fly. */
    await ev("window.__ui.act('pause'); window.__ui.act('title'); return 1;");
    check('quit to title ends the fight', await until('return window.__dogfight() === null && window.__ui.dogfight === null', 5000));
    await ev("window.__ui.dogfight = { bots: 1, skill: 'rookie', round: '3m', hits: 'arcade' }; window.__ui.act('fly'); return 1;");
    await until("return Boolean(window.__dogfight()) && window.__ui.screen === 'flight'", 20000);

    /* Leaving: nothing of the fight is left behind. */
    await ev("window.__ui.act('pause'); window.__ui.act('fight-leave'); return 1;");
    check('leaving ends the fight', await until('return window.__dogfight() === null', 5000));
    check('the gun is not live once it has gone', await ev('return window.__input.weaponsLive === false'));
    check('and its HUD is hidden', await ev("return document.querySelector('.df-hud').classList.contains('is-off')"));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

async function sceneRibbon() {
  console.log('ribbon: solo on the town');
  const { page, ev, until } = await flying('city');
  try {
    await ev("window.__ui.dogfight = { game: 'ribbon', bots: 2, skill: 'rookie', length: 'normal', round: '2m' }; return 1;");
    check('ribbon cutting is built', await until(`${G} return Boolean(g && g.rCount);`, 20000));
    check('nothing is fired in ribbon cutting', await ev('return window.__input.weaponsLive === false'));
    await ev('window.__stick(0, 0, 0, 0.7); return 1;');
    check('taking off starts the round', await until(`${G} return g.startedMs >= 0;`, 20000));
    await ev("window.__ui.act('pause'); window.__ui.act('fight-leave'); return 1;");
    check('leaving ends it', await until('return window.__dogfight() === null', 5000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * GOAT HERDING WITH BOTS (src/game/goatround.js): a round on the goat map,
 * the bots herding for real, a goat home counted to whoever pushed it, the
 * table at the end, and nothing left on the herd once it is left.
 */
async function sceneHerd() {
  console.log('herd: goat herding with bots');
  const { page, ev, until } = await flying('goats');
  try {
    await ev("window.__ui.dogfight = { game: 'goats', bots: 3, skill: 'ace', round: '3m' }; return 1;");
    check('the round is built on the map\'s herd', await until(`${G} return Boolean(g && g.herd && g.total === g.herd.count);`, 30000));
    check('nothing is fired in goat herding', await ev('return window.__input.weaponsLive === false'));
    /* The map's own score box steps aside; its arrow at the garage stays,
     * the owner's word of 2026-11-11 ("show the herding target always"),
     * so the box is what is asked about and not the whole .goat-hud. */
    check('the round\'s HUD is up and the map\'s own steps aside', await until("return !document.querySelector('.df-hud').classList.contains('is-off') && document.querySelector('.goat-box').classList.contains('is-off')", 5000));
    check('and the arrow at the garage stays up in the round', await ev("return !document.querySelector('.goat-aim').classList.contains('is-off')"));
    check('the herd is handed the bots', await ev(`${G} return g.pen.nOthers === 3 && g.pen.others[2] < 1e8 && g.pen.others[8] < 1e8;`));
    await ev('window.__stick(0, 0, 0, 0.7); return 1;');
    check('taking off starts the round', await until(`${G} return g.startedMs >= 0;`, 20000));
    const finite = await ev(`${G} for (let i = 0; i < g.cap; i += 1) { if (!Number.isFinite(g.x[i] + g.y[i] + g.z[i])) return false; } return true;`);
    check('every slot is somewhere real', finite);
    /* One of the pilot's: a goat put in the garage as the pilot's. */
    await ev(`${G} const h = g.herd; let n = 0; while (h.MODE[n] === 2) n += 1; h.BY[n] = 0; h.place(n, 15.9, 4); return 1;`);
    check('a goat home that the pilot moved is the pilot\'s', await until(`${G} return g.pops[0] === 1;`, 5000));
    check('and the HUD counts it', await until("return document.querySelector('.df-me-panel em').textContent === '1'", 3000));
    /* A headless page flies slower than the wall clock, a fifth as fast
     * here, so this waits on the round's own clock: a minute and a half of
     * it, which is a dozen goats' worth in scripts/goats-check.js. */
    const bots = await until(`${G} return g.pops[1] + g.pops[2] + g.pops[3] > 0 || g.clockMs - g.startedMs > 90000;`, 600000);
    const botGoats = await ev(`${G} return g.pops[1] + g.pops[2] + g.pops[3];`);
    const roundS = await ev(`${G} return ((g.clockMs - g.startedMs) / 1000).toFixed(0);`);
    check('the bots herd goats home on their own', bots && botGoats > 0, `${botGoats} home by ${roundS} s of the round`);
    const low = await ev(`${G} let n = 0; for (let s = 1; s <= 3; s += 1) { if (g.y[s] / g.plan.S < 3.2) n += 1; } return n;`);
    check('and none of them is lost in a solid', await ev(`${G} for (let s = 1; s <= 3; s += 1) { if (g.world.inside(g.x[s], g.y[s], g.z[s])) return false; } return true;`), `${low} of 3 down low herding`);
    await ev(`${G} g.roundMs = g.clockMs - g.startedMs + 30; return 1;`);
    check('the clock running out ends the round', await until(`${G} return g.over;`, 10000));
    check('and the table is up', await until("return !document.querySelector('.df-result').classList.contains('is-off')", 3000));
    const buttons = await ev("return [...document.querySelectorAll('.df-result .df-btn')].map((b) => b.textContent)");
    check('with Again, Change the round and Leave', ['Again', 'Change the round', 'Leave'].every((b) => buttons.includes(b)), buttons.join(', '));
    const top = await ev(`${G} const r = g.standings(); return r[0].goats >= r[1].goats && (g.winner < 0 || g.winner === r[0].slot);`);
    check('the most goats is first, and the winner', top);
    await ev("[...document.querySelectorAll('.df-result .df-btn')].find((b) => b.textContent === 'Again').click(); return 1;");
    check('Again starts the next round with a fresh herd', await until(`${G} return !g.over && g.pops[0] === 0 && g.herd.homeCount() === 0;`, 5000));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    const rows = await ev("return window.__ui.items().map((i) => i.label).join(',')");
    check('the pause has the round\'s rows', rows.includes('Change the round') && rows.includes('Leave the round'), rows);
    /* Whoop or 5 inch from the pause (2026-11-11): the swap puts the
     * pilot back on the spawn and the round goes on. */
    check('and a Quad row', rows.includes('Quad'), rows);
    const quadWas = await ev('return window.__ui.settings.airframe;');
    await ev("window.__ui.act('quad-swap'); return 1;");
    check('which swaps the quad mid round', await until(`return window.__ui.settings.airframe !== '${quadWas}' && window.__craft().run === window.__ui.settings.airframe;`, 20000), JSON.stringify(await ev('return window.__craft();')));
    check('and the round is still on', await ev(`${G} return !g.over;`));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await ev(`${G} window.__pen = g.pen; window.__ui.act('fight-leave'); return 1;`);
    check('leaving ends the round', await until('return window.__dogfight() === null', 5000));
    check('and the herd has no bots left in it', await ev('return window.__pen.nOthers === 0'));
    check('and the map\'s own HUD is back', await until("return !document.querySelector('.goat-hud').classList.contains('is-off')", 5000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* The fight is read in the aircraft's own metres through the world scale.
 * A quad of another size on the same map (the room host's swap, the quad
 * picker on a map already loaded) moves the scale under it. */
async function sceneScale() {
  console.log('scale: the fight follows the world scale');
  const { page, ev, until } = await flying('house');
  try {
    await ev("window.__ui.dogfight = { bots: 2, skill: 'pilot', round: '3m', hits: 'arcade' }; return 1;");
    await until('return Boolean(window.__dogfight())', 20000);
    const before = await ev(`${G} return g.world.k;`);
    await ev('window.__forceWorldScale(1 / 3.5); return 1;');
    const after = await until(`${G} return Boolean(g) && Math.abs(g.world.k - 3.5 * ${before}) < 1e-6;`, 8000);
    check('a new scale builds the fight again at it', after, `k ${await ev(`${G} return g ? g.world.k : null;`)}, want ${3.5 * before}`);
    await ev('window.__forceWorldScale(null); return 1;');
    check('and back', await until(`${G} return Boolean(g) && Math.abs(g.world.k - ${before}) < 1e-6;`, 8000));
  } finally {
    await page.close();
  }
}

/* A fight on a map that has its own game: the goat map's herd, and Drift
 * Matsuri's take. The fight is the game being played, so the map's HUD
 * steps aside while it lasts and comes back when it ends. */
/* Drift Matsuri's take is the mini game's alone since 2026-11-01 (the
 * owner: plain Freestyle on the drift map is just flying it, main.js
 * filmFrame), so flown here its HUD is off before, during and after a
 * fight, and `own` is false for it. */
async function sceneMapGame(map, hud, own = true) {
  console.log(`${map}: a fight on a map with its own game`);
  const { page, ev, until } = await flying(map);
  const off = `return document.querySelector('.${hud}').classList.contains('is-off')`;
  try {
    if (own) {
      check(`the map's own HUD is up before the fight (${hud})`, await until(`return !document.querySelector('.${hud}').classList.contains('is-off')`, 10000));
    } else {
      await sleep(1500);
      check(`plain Freestyle shows no ${hud}`, await ev(off));
    }
    await ev("window.__ui.dogfight = { bots: 1, skill: 'rookie', round: '3m', hits: 'arcade' }; return 1;");
    await until('return Boolean(window.__dogfight())', 20000);
    check('and steps aside while the fight is on', await until(`return document.querySelector('.${hud}').classList.contains('is-off')`, 5000));
    check('the fight marks the layer, so the first flights\' tips sit under its score', await ev("return document.querySelector('.df-hud').parentNode.classList.contains('df-on')"));
    await ev("window.__ui.act('pause'); window.__ui.act('fight-leave'); return 1;");
    await until('return window.__dogfight() === null', 5000);
    if (own) {
      check('and comes back when the fight ends', await until(`return !document.querySelector('.${hud}').classList.contains('is-off')`, 5000));
    } else {
      await sleep(1500);
      check(`and still none when the fight ends (${hud})`, await ev(off));
    }
    check('the layer is unmarked', await ev("return !document.querySelector('.df-hud').parentNode.classList.contains('df-on')"));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * THE MINI GAMES PAGE's ways in and back (the owner, 2026-10-29: "Make
 * sure all the menu systems are complete"). Every panel, alone and with
 * friends where a page can host without a board, opens its game's way in,
 * and Escape from there walks back to the page on that panel, never to the
 * plain title menu. Goat herding's flight, quit to title, is back on the
 * page too.
 */
/*
 * WHOOP OR 5 INCH FROM THE PAUSE (the owner, 2026-11-11): a freestyle map
 * flown alone has a Quad row on its pause that swaps to the other quad and
 * starts again from the spawn, flying; a race does not.
 */
async function sceneQuadSwap() {
  console.log('quadswap: the pause swaps whoop and 5 inch');
  const { page, ev, until } = await flying('city');
  try {
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await until("return window.__ui.screen === 'paused'", 5000);
    const row = await ev("const it = window.__ui.items().find((i) => i.action === 'quad-swap'); return it ? it.label + '=' + it.value : '';");
    const was = await ev('return window.__ui.settings.airframe;');
    check('the town\'s pause has a Quad row naming the quad flown', row === `Quad=${was === 'whoop65' ? 'Whoop' : '5 inch'}`, `${row}, ${was}`);
    /* Pictures, not text (the owner, 2026-11-11: "the quad picker is still
     * just text"): the two quads as the Quad screen draws them, the one
     * flown hovering. */
    check('the row is the two quads as pictures, the one flown chosen and hovering', await ev(`
      const pics = [...document.querySelectorAll('.qp-mini-hover .qp-mini')];
      const lit = document.querySelector('.qp-mini-hover .qp-mini.is-chosen');
      return pics.length === 2 && Boolean(lit) && lit.dataset.craft === '${was}' && pics.every((p) => p.querySelector('img.qp-art'))
        && getComputedStyle(lit.querySelector('.qp-art')).animationName === 'qp-mini-hover';`),
    await ev("return document.querySelectorAll('.qp-mini').length;"));
    const want = was === 'whoop65' ? '5inch' : 'whoop65';
    /* A click on the other picture swaps, as a pilot would. */
    await ev(`document.querySelector('.qp-mini-hover .qp-mini[data-craft="${want}"]').click(); return 1;`);
    check('pressing it seats the other quad', await until(`return window.__ui.settings.airframe === '${want}';`, 5000), await ev('return window.__ui.settings.airframe;'));
    check('the row now names it', await until(`const it = window.__ui.items().find((i) => i.action === 'quad-swap'); return Boolean(it) && it.value === '${want === 'whoop65' ? 'Whoop' : '5 inch'}';`, 5000));
    check('the town remembers the pick for its picker', await ev(`return (window.__ui.settings.quadPicks || '').includes('city:${want}');`), await ev('return window.__ui.settings.quadPicks;'));
    await ev("window.__ui.act('resume'); return 1;");
    check('resume flies the new quad', await until("return window.__ui.screen === 'flight'", 10000));
    check('and the plant flying is the new quad', await until(`const c = window.__craft(); return c.run === '${want}' && window.__ui.screen === 'flight';`, 20000), JSON.stringify(await ev('return window.__craft();')));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await until("return window.__ui.screen === 'paused'", 5000);
    await ev(`window.__ui.act('quad-swap'); return 1;`);
    check('Enter on the row swaps back', await until(`return window.__ui.settings.airframe === '${was}';`, 5000), await ev('return window.__ui.settings.airframe;'));
    await ev("window.__ui.act('resume'); return 1;");
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
  /* Joining a mini game asks Whoop or 5 inch first: goat herding from
   * the Mini games page opens the quad picker. */
  const join = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1' });
  const jev = async (body) => {
    const r = await join.cdp.send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true }, join.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  try {
    const end = Date.now() + 120000;
    while (Date.now() < end && !(await jev("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate());"))) {
      await sleep(300);
    }
    await jev("window.__ui.act('gate-solo'); window.__ui.act('gate-games'); window.__ui.playMapGame('goats', false); return 1;");
    let asked = false;
    for (let t = 0; t < 150 && !asked; t += 1) {
      asked = await jev("return Boolean(document.querySelector('.qp-page'));");
      if (!asked) {
        await sleep(200);
      }
    }
    check('joining goat herding asks Whoop or 5 inch', asked);
  } finally {
    await join.close();
  }
  /* Midori Gakuen is whoops only, the owner's pick of 2026-11-11: its
   * pause shows the whoop and nothing swaps it. */
  const school = await flying('school');
  try {
    check('Midori Gakuen flies the whoop', await school.until("return window.__craft().run === 'whoop65';", 20000), JSON.stringify(await school.ev('return window.__craft();')));
    await school.ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await school.until("return window.__ui.screen === 'paused'", 5000);
    check('its pause shows the whoop, a readout that says whoops only', await school.ev(`
      const it = window.__ui.items().find((i) => i.label === 'Quad');
      return Boolean(it) && it.info === true && it.action === 'noop' && /whoops only/.test(it.note)
        && (document.querySelector('.qp-mini-hover .qp-mini.is-chosen') || {}).dataset.craft === 'whoop65';`));
    await school.ev(`document.querySelector('.qp-mini-hover .qp-mini[data-craft="5inch"]').click(); window.__ui.act('quad-swap'); return 1;`);
    await sleep(800);
    check('and neither a click on the five inch nor a swap moves it', await school.ev("return window.__ui.settings.airframe === 'whoop65';"));
  } finally {
    await school.page.close();
  }
  const race = await flying('custom');
  try {
    await race.ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await race.until("return window.__ui.screen === 'paused'", 5000);
    check('a race\'s pause has no Quad row', await race.ev("return !window.__ui.items().some((i) => i.action === 'quad-swap');"));
  } finally {
    await race.page.close();
  }
}

/*
 * THE OWNER'S MENU NOTES OF 2026-11-11, each read where a pilot meets it:
 * Quit to title from a flight is the picture pages, not the list behind
 * them; the old world tiles stay hidden under the map picker; Multiplayer
 * asks what to fly together before Host and Find, and they follow it; and
 * a freestyle map's caption shows its quad, hovering, with Change.
 */
async function sceneFrontDoor() {
  console.log('frontdoor: quit to title, the picker, multiplayer first');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1' });
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  const until = async (body, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ev(body)) {
        return true;
      }
      await sleep(200);
    }
    return false;
  };
  const cards = "return window.__ui.items().filter((i) => i.card).map((i) => i.card).join(',')";
  try {
    check('the title is up', await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000));
    /* Multiplayer first. */
    await ev("document.querySelector('.gate-card-together').click(); return 1;");
    await until("return window.__ui.gatePageNow() === 'mpway'", 5000);
    /* And Maps and Tracks made by pilots, before Mini games (the owner,
     * 2026-12-05: "add tracks / maps to the single player and multi player
     * menues"); scripts/rooms-check.js --only=pilots presses it. */
    check('Multiplayer asks five inch racing, whoop racing, freestyle, pilots\' maps and tracks or mini games', (await ev(cards)) === 'mw-5inch,mw-whoop,mw-freestyle,mw-pilots,mw-games', await ev(cards));
    await ev("document.querySelector('.gate-card-mw-whoop').click(); return 1;");
    check('whoop racing turns to host, find, a code and your pilot', await until("return window.__ui.gatePageNow() === 'together'", 5000));
    check('which say whoop', await ev("return document.querySelector('.gate-head-kick').textContent === 'Whoop racing' && /whoop track/i.test(window.__ui.items().find((i) => i.card === 'mp-host').caption);"));
    await ev('window.__ui.back(); return 1;');
    check('Back is the question again, on whoop racing', await until("const u = window.__ui; return u.gatePageNow() === 'mpway' && (u.items()[u.cursor] || {}).card === 'mw-whoop';", 5000));
    await ev("window.__ui.act('mpway:games'); window.__ui.act('mp-host'); return 1;");
    check('hosting mini games is the Mini games page', await until("return window.__ui.gatePageNow() === 'games'", 5000));
    await ev('window.__ui.back(); return 1;');
    check('and Back from it is the rooms page', await until("return window.__ui.gatePageNow() === 'together'", 5000));
    await ev('window.__ui.back(); window.__ui.back(); return 1;');
    await until("return window.__ui.gatePageNow() === 'cover'", 5000);
    /* Freestyle's picker: no old tiles, and the quad on the caption. */
    await ev("window.__ui.act('gate-solo'); window.__ui.act('way-freestyle-5inch'); return 1;");
    check('Freestyle opens the map picker', await until("return window.__ui.screen === 'freestyle' && Boolean(document.querySelector('.wp-hero .wp-cap'))", 30000));
    await until("return Boolean(document.querySelector('.wp-quad'))", 10000);
    const tiles = await ev("return [...document.querySelectorAll('.map-card')].filter((c) => c.getClientRects().length).length;");
    check('no old world tile is drawn under it', tiles === 0, `${tiles} drawn`);
    const was = await ev("return document.querySelector('.wp-quad-name').textContent;");
    check('the chosen map\'s caption shows its quad, hovering', Boolean(was) && await ev("const s = document.querySelector('.wp-quad-pic svg'); return Boolean(s) && getComputedStyle(s).animationName === 'wp-hover';"), was);
    await ev("document.querySelector('.wp-quad-change').click(); return 1;");
    const now = await ev("return document.querySelector('.wp-quad-name').textContent;");
    check('Change shows the other quad', now && now !== was, `${was} to ${now}`);
    check('and the map keeps it for its Fly', await ev(`const u = window.__ui; return (u.settings.quadPicks || '').includes('${was === 'Whoop' ? '5inch' : 'whoop65'}');`), await ev('return window.__ui.settings.quadPicks;'));
    /* Quit to title from a race is the picture pages. */
    await ev("window.__ui.back(); return 1;");
    await until("return window.__ui.screen === 'title'", 5000);
    await ev("const u = window.__ui; u.act('gate-solo'); u.act('way-race-5inch'); return 1;");
    await until("const u = window.__ui; return u.screen === 'courses' && Boolean(u.pickerLib) && u.pickerEntries().some((e) => e.item && e.item.action === 'map:custom');", 30000);
    await ev("const u = window.__ui; u.pickerAction('fly', u.pickerEntries().find((e) => e.item && e.item.action === 'map:custom')); return 1;");
    await until("return window.__ui.screen === 'flight' || window.__ui.screen === 'title'", 30000);
    await sleep(1500);
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('title'); return 1;");
    check('Quit to title from a race is the picture pages', await until("const u = window.__ui; return u.screen === 'title' && u.onGate() && u.gatePageNow() === 'cover';", 5000),
      await ev("const u = window.__ui; return u.screen + ' gate ' + u.onGate() + ' ' + u.items().slice(0, 3).map((i) => i.label).join(',');"));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

async function sceneMenu() {
  console.log('menu: the Mini games page');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1' });
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  const until = async (body, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ev(body)) {
        return true;
      }
      await sleep(200);
    }
    return false;
  };
  const onPage = (card) => `const u = window.__ui; return u.screen === 'title' && u.onGate() && u.gatePageNow() === 'games' && (u.items()[u.cursor] || {}).card === '${card}';`;
  try {
    check('the title is up', await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000));
    /* Mini games is on the cover as well as under Fly solo (the owner's
     * pick of 2026-11-11, after the front door's Fly now landed on a cover
     * with no way to them that a pilot could see). Read where it is drawn,
     * and Back from its page goes to the cover, on that panel. */
    const coverCards = await ev("return window.__ui.items().map((i) => i.card).join(',')");
    /* The Builder joined it on 2026-12-05 ("add track/ map builder a the
     * front page"), and the world on 2026-12-26. */
    check('the cover is Fly solo, Multiplayer, Mini games, the Builder and the world', coverCards === 'solo,together,games,builder,world', coverCards);
    const coverDrawn = await until("const e = document.querySelector('.gate-page-cover .gate-card-games'); if (!e) return false; const r = e.getBoundingClientRect(); return r.width >= 120 && r.height >= 120 && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 2 && r.bottom <= innerHeight + 2;", 5000);
    check('and the Mini games panel is drawn inside the window', coverDrawn);
    /* On a phone whose browser keeps its bars the words on a panel stood over
     * its name, and Mini games had none on it (2026-12-23): the name is under
     * the panel's top edge, and the tag clear of it. */
    for (const [w, h] of [[390, 664], [375, 667], [390, 844]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
      await until(`return innerWidth === ${w} && innerHeight === ${h};`, 5000);
      await sleep(500);
      const lost = await ev("return [...document.querySelectorAll('.gate-page-cover .gate-card')].filter((e) => { const n = e.querySelector('.gate-card-name').getBoundingClientRect(); const k = e.querySelector('.gate-card-kicker').getBoundingClientRect(); return n.height < 10 || n.top < e.getBoundingClientRect().top + 2 || n.top < k.top + 8; }).map((e) => e.querySelector('.gate-card-name').textContent).join(', ');");
      check(`every panel of the cover has its name on it on a phone, ${w} by ${h}`, lost === '', lost);
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await until('return innerWidth === 1280;', 5000);
    await sleep(300);
    await ev("document.querySelector('.gate-page-cover .gate-card-games').click(); return 1;");
    check('a click on it turns to the Mini games page', await until("return window.__ui.gatePageNow() === 'games'", 5000));
    await ev("window.__ui.back(); return 1;");
    check('and Back is the cover, on Mini games', await until("const u = window.__ui; return u.gatePageNow() === 'cover' && (u.items()[u.cursor] || {}).card === 'games';", 5000));
    await ev("window.__ui.act('gate-solo'); return 1;");
    check('Fly solo has the Mini games door', await until("return window.__ui.gatePageNow() === 'solo' && window.__ui.items().some((i) => i.card === 'games')", 5000));
    /* and in the windows a laptop's browser leaves, where three lines on a
     * small panel pushed its name off the top of it */
    for (const [w, h] of [[1366, 768], [1280, 720], [1366, 657], [1280, 585]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await until(`return innerWidth === ${w} && innerHeight === ${h};`, 5000);
      await sleep(400);
      const lost = await ev("return [...document.querySelectorAll('.gate-page-solo .gate-card')].filter((e) => { const n = e.querySelector('.gate-card-name').getBoundingClientRect(); return n.height < 10 || n.top < e.getBoundingClientRect().top + 12; }).map((e) => e.querySelector('.gate-card-name').textContent).join(', ');");
      check(`every panel of Fly solo has its name on it, ${w} by ${h}`, lost === '', lost);
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await until('return innerWidth === 1280;', 5000);
    await ev("window.__ui.act('gate-games'); return 1;");
    check('Mini games turns to its page', await until("return window.__ui.gatePageNow() === 'games'", 5000));
    const cards = await ev("return window.__ui.items().map((i) => i.card).join(',')");
    check('with eleven games and no switch', cards === 'mg-gtring,mg-drive,mg-surf,mg-dhsteps,mg-dogfight,mg-ribbon,mg-ball,mg-goats,mg-infected,mg-drift,mg-moto', cards);
    /* The list above is the page's model, which the grid can hide a card
     * from: Quad Ball and Ridgeline MX were in it for a day with no grid
     * area, and sat in an implicit row nobody could see (2026-10-30). So
     * the cards are read where they are drawn: every one has a real size
     * and lies inside the window, at the two sizes a pilot has. */
    const drawn = `const out = []; for (const e of document.querySelectorAll('.gate-card')) { const m = [...e.classList].map((c) => /^gate-card-(mg-[a-z]+)$/.exec(c)).find(Boolean); if (!m) continue; const r = e.getBoundingClientRect(); out.push(m[1] + ':' + (r.width >= 120 && r.height >= 30 && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 2 && r.bottom <= innerHeight + 2 ? 'ok' : 'hidden ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join('/'))); } return out.join(' ');`;
    const wanted = 'mg-gtring,mg-drive,mg-surf,mg-dhsteps,mg-dogfight,mg-ribbon,mg-ball,mg-goats,mg-infected,mg-drift,mg-moto'.split(',');
    for (const [w, h] of [[1366, 768], [1280, 720], [1024, 600]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', {
        width: w, height: h, deviceScaleFactor: 1, mobile: false,
      }, page.sessionId);
      /* The page turn has to be over: mid turn the cards are tilted and
       * their boxes are wider than the window. */
      await sleep(800);
      let got = await ev(drawn);
      for (let t = 0; t < 16 && !wanted.every((id) => got.includes(`${id}:ok`)); t += 1) {
        await sleep(500);
        got = await ev(drawn);
      }
      check(`all twelve cards are drawn inside the window at ${w}x${h}`, wanted.every((id) => got.includes(`${id}:ok`)), got);
      /* The chosen card's words pushed its name up over its own tag on every
       * laptop, and the name is read on the card and not in a list. */
      const over = await ev(`const all = [...document.querySelectorAll('.gate-page-games .gate-card')]; const was = all.map((c) => c.classList.contains('on')); const out = [];
        for (const c of all) { all.forEach((q) => q.classList.toggle('on', q === c)); const k = c.querySelector('.gate-card-kicker'); const n = c.querySelector('.gate-card-nm'); if (!k || !n || getComputedStyle(k).visibility === 'hidden') continue; const by = k.getBoundingClientRect().bottom - n.getBoundingClientRect().top; if (by > 3) out.push(c.className + ' ' + Math.round(by)); }
        all.forEach((q, i) => q.classList.toggle('on', was[i])); return out.join(', ');`);
      check(`and no name lies over its own tag when its card is chosen at ${w}x${h}`, over === '', over);
    }
    await page.cdp.send('Emulation.clearDeviceMetricsOverride', {}, page.sessionId);
    await sleep(300);
    /* A panel asks how to play first (ui.js gameDoor, the owner,
     * 2026-10-31): bots is its first card, Make a game its friends' card. */
    const door = async (card) => {
      await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
      return until("return Boolean(document.querySelector('.df-door'))", 30000);
    };
    const play = async (card, friends) => {
      await door(card);
      await sleep(500);
      await ev(friends
        ? "[...document.querySelectorAll('.df-door .df-chip')].find((b) => b.textContent === 'Make a game').click(); return 1;"
        : "document.querySelector('.df-door .df-doorcard').click(); return 1;");
    };
    /* The door is asked over the page: nothing behind it changes, and its
     * Back leaves the pilot where they were. */
    check('a panel asks how to play, over the page', await door('mg-drift') && await ev("return window.__ui.screen === 'title' && window.__ui.gatePageNow() === 'games';"));
    await sleep(500);
    await ev("[...document.querySelectorAll('.df-page .qp-btn')].find((b) => b.textContent === 'Back').click(); return 1;");
    check('and its Back is the page, on that panel', await until(onPage('mg-drift'), 5000));
    /* The games on the ground have the track page (sceneTracks presses it). */
    await sleep(500);
    for (const [card, friends, open, escs] of [
      ['mg-dogfight', false, "Boolean(window.__ui.fightPick && window.__ui.fightPick.game === 'dogfight')", 1],
      ['mg-ribbon', false, "Boolean(window.__ui.fightPick && window.__ui.fightPick.game === 'ribbon')", 1],
      /* One Escape from a map game's own page: the map cards under it
       * were never the pilot's choice, so Back is the page itself (the
       * owner, 2026-10-30: "i'm dumped in to the maps menu, which is
       * confusing"). It was two, through the cards. */
      ['mg-goats', false, "Boolean(document.querySelector('.qp-page'))", 1],
      /* Infected is whoops only, so no quad is asked: its waiting room. */
      ['mg-infected', false, "Boolean(document.querySelector('.if-wait'))", 1],
      ['mg-drift', false, "Boolean(document.querySelector('.qp-page'))", 1],
      ['mg-ball', false, "Boolean(document.querySelector('.qp-page'))", 1],
      ['mg-moto', false, "Boolean(document.querySelector('.qp-page'))", 1],
      ['mg-dogfight', true, "Boolean(window.__ui.hostPick && window.__ui.hostPick.game === 'dogfight')", 1],
      ['mg-ribbon', true, "Boolean(window.__ui.hostPick && window.__ui.hostPick.game === 'ribbon')", 1],
      /* Quad Ball with friends: the door was answered on the page, so
       * Make a game is Set the match at once, not the door again. */
      ['mg-ball', true, "Boolean(document.querySelector('.df-page') && !document.querySelector('.df-door'))", 1],
      ['mg-goats', true, "Boolean(document.querySelector('.df-page') && !document.querySelector('.df-door'))", 1],
    ]) {
      const name = `${card.slice(3)}${friends ? ' with friends' : ''}`;
      await play(card, friends);
      check(`${name} opens its way in`, await until(`return ${open}`, 30000));
      for (let i = 0; i < escs; i += 1) {
        await sleep(500);
        await page.tap('Escape');
      }
      if (!escs) {
        await sleep(500);
        await ev("[...document.querySelectorAll('.df-page .qp-btn')].find((b) => b.textContent === 'Back').click(); return 1;");
      }
      check(`and ${escs ? 'Escape' : 'its Back button'} is back on the page, on ${name}`, await until(onPage(card), 5000));
    }
    await play('mg-goats', false);
    check('goat herding alone opens Set the herd', await until("return Boolean(document.querySelector('.df-page'))", 30000));
    /* The map cards the game is flown through are not drawn behind its
     * pages: a pilot who chose Mini games saw Freestyle maps (2026-10-31). */
    check('with the map cards hidden behind it', await ev("const pk = document.querySelector('.screen-courses.is-gamepick .room-picker'); return Boolean(pk) && getComputedStyle(pk).visibility === 'hidden';"));
    await sleep(450);
    await page.tap('Enter');
    await until("return Boolean(document.querySelector('.qp-page:not(.df-page)'))", 30000);
    /* One Back from the quad is one step: the page that set the herd. */
    await sleep(450);
    await page.tap('Escape');
    check('Back from the quad is Set the herd again', await until("return Boolean(document.querySelector('.df-page')) && !document.querySelector('.qp-page:not(.df-page)')", 30000));
    await sleep(450);
    await page.tap('Enter');
    await until("return Boolean(document.querySelector('.qp-page:not(.df-page)'))", 30000);
    await sleep(450);
    await page.tap('Enter');
    check('goat herding flies from the page', await until("return window.__ui.screen === 'flight'", 150000));
    check('as a round with bots', await until("const g = window.__dogfight(); return Boolean(g && g.herd && window.__ui.dogfight.game === 'goats');", 30000));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('title'); return 1;");
    check('and quit to title is back on the page, on goat herding', await until(onPage('mg-goats'), 5000));
    /* The owner's own path, 2026-10-30: a mini game, quit to title, Quad
     * Ball, and the door's Back. */
    check('after a flight, Quad Ball opens its door', await door('mg-ball'));
    check('with its quick match', await ev("return document.querySelectorAll('.df-door .df-doorcard').length === 3;"));
    await sleep(500);
    await ev("[...document.querySelectorAll('.df-page .qp-btn')].find((b) => b.textContent === 'Back').click(); return 1;");
    check('and its Back button is back on the page, not the map cards', await until(onPage('mg-ball'), 5000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    /* A pilot back another day finds the cursor on the game they last
     * chose here, as each game's track page keeps its track. */
    await page.cdp.send('Page.navigate', { url: `${page.origin}/index.html?unlock=1` }, page.sessionId);
    await sleep(1500);
    await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 5000);
    await sleep(500);
    await ev("const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === 'mg-surf')); u.select(); return 1;");
    await until("return Boolean(document.querySelector('.tp-page'))", 30000);
    await page.cdp.send('Page.reload', {}, page.sessionId);
    await sleep(1500);
    await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    check('after a reload, Mini games starts on the game last chosen', await until(onPage('mg-surf'), 8000),
      await ev("const u = window.__ui; return `${u.gatePageNow()} ${(u.items()[u.cursor] || {}).card}`;"));
  } finally {
    await page.close();
  }
}

/*
 * A MINI GAME FROM THE MENUS, AFTER A RUN WHOSE PAUSE OPENED A PAGE. The
 * owner, 2026-11-28: "picked mini games, play with bots and that took me
 * back to the mini games menu". A page opened from the pause menu
 * (Settings, Rates, Tune, Change map) marks the menus as inside a paused
 * run, and nothing took the mark off when the run was quit. The map cards
 * refuse another aircraft inside a paused run, so with the whoop seated a
 * five inch game's door closed on the Mini games page with nothing said.
 * The same mark sent Back from a room opened on a results page to a pause
 * menu with no run under it.
 */
async function sceneAfterPause() {
  console.log('afterpause: a mini game from the menus, after a run whose pause opened a page');
  const { page, ev, until } = await flying('city');
  const onGames = "const u = window.__ui; return u.screen === 'title' && u.onGate() && u.gatePageNow() === 'games';";
  try {
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await until("return window.__ui.screen === 'paused'", 5000);
    /* The whoop, by its picture on the pause's Quad row. */
    await ev("document.querySelector('.qp-mini-hover .qp-mini[data-craft=\"whoop65\"]').click(); return 1;");
    check('the pause seats the whoop', await until("return window.__ui.settings.airframe === 'whoop65';", 8000), await ev('return window.__ui.settings.airframe;'));
    await ev("window.__ui.act('pilot'); return 1;");
    check('Settings opens from the pause', await until("return window.__ui.screen === 'pilot'", 5000));
    await sleep(300);
    await page.tap('Escape');
    check('and Escape is the pause again', await until("return window.__ui.screen === 'paused'", 5000), await ev('return window.__ui.screen;'));
    /* The run goes on and ends on a results page: a room opened from
     * there is one Back from the results, not from a pause menu with no
     * run under it. */
    await ev("window.__ui.settings.freestyleScoring = 'scored'; window.__ui.writeSettings(); window.__ui.act('resume'); return 1;");
    check('resume flies on', await until("return window.__ui.screen === 'flight'", 10000));
    await ev('window.__scoreFinish(); return 1;');
    check('the run ends on its results page', await until("return window.__ui.screen === 'results'", 10000));
    await ev("const it = window.__ui.items().find((i) => i.action === 'freestyle'); window.__ui.act(it.action); return 1;");
    check('Change map opens the map cards from it', await until("return window.__ui.screen === 'freestyle'", 8000));
    await sleep(600);
    await page.tap('Escape');
    await sleep(600);
    check('and Escape is the results page again, not a pause menu', await until("return window.__ui.screen === 'results'", 5000), await ev('return window.__ui.screen;'));
    await ev("const it = window.__ui.items().find((i) => i.action === 'title'); window.__ui.act(it.action); return 1;");
    check('Quit to title on results is the cover', await until("const u = window.__ui; return u.screen === 'title' && u.onGate() && u.gatePageNow() === 'cover';", 8000));
    await ev("window.__ui.act('gate-games'); return 1;");
    check('Mini games turns to its page', await until(onGames, 5000));
    /* Each game flown on a map of its own, with bots: its page comes up.
     * On the fault the door shut and the page behind it was all there was. */
    for (const [card, name] of [['mg-ball', 'Quad Ball'], ['mg-goats', 'goat herding'], ['mg-drift', 'Drift Matsuri']]) {
      await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
      check(`${name} asks how to play`, await until("return Boolean(document.querySelector('.df-door'))", 30000));
      await sleep(500);
      await ev("document.querySelector('.df-door .df-doorcard').click(); return 1;");
      const up = await until("return Boolean(document.querySelector('.df-page') && !document.querySelector('.df-door'))", 30000);
      check(`and with bots opens its own page, not the Mini games page again`, up,
        await ev("const u = window.__ui; return JSON.stringify({ screen: u.screen, page: u.onGate() ? u.gatePageNow() : '', air: u.settings.airframe });"));
      await sleep(500);
      await page.tap('Escape');
      check(`Escape from it is the Mini games page`, await until(onGames, 8000));
    }
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * The yard track's HUD (src/ui/yardhud.js), on the maps that have one, up
 * by the spawn once the quad is in the air: "Whoop only: land in the white
 * box" sat over a ribbon round's results on Bardwell's house in the room
 * check's pictures of 2026-10-29, the way the goat and film HUDs did
 * before the bug hunt put them aside. A fight is the game being played.
 */
async function sceneYard() {
  console.log('yard: the yard track\'s HUD steps aside for a fight');
  const { page, ev, until } = await flying('bardwell');
  try {
    await ev('window.__stick(0, 0, 0, 0.62); return 1;');
    check('the yard HUD is up once the quad is in the air', await until("return !document.querySelector('.yard-hud').classList.contains('is-off')", 15000));
    await ev("window.__ui.dogfight = { game: 'ribbon', bots: 1, skill: 'rookie', length: 'normal', round: '2m' }; return 1;");
    await until('return Boolean(window.__dogfight())', 20000);
    check('and steps aside while the fight is on', await until("return document.querySelector('.yard-hud').classList.contains('is-off')", 5000));
    await ev("window.__ui.act('pause'); window.__ui.act('fight-leave'); return 1;");
    await until('return window.__dogfight() === null', 5000);
    await ev("window.__ui.act('resume'); window.__stick(0, 0, 0, 0.62); return 1;");
    check('and comes back when the fight ends', await until("return !document.querySelector('.yard-hud').classList.contains('is-off')", 15000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * On the glass, in a dogfight: the GUN and MISSILE buttons sit beside the
 * right thumb plate, as the mockup drew them (/mnt/project-files/dogfight/
 * shots/phone.png), not on it. They were placed in fixed pixels and sat on
 * the plate, so a thumb landing on its left half fired instead of steering
 * (2026-10-29). The health panel draws over the left plate's corner and
 * takes no touches (pointer-events none), so only the buttons are held to
 * this.
 */
/*
 * At Normal and at Large Thumb stick size (2026-11-01): the setting grew the
 * plate and the buttons were still placed off the Normal plate's width, so
 * a Large plate ran under GUN and MISSILE. Small only shrinks the plate, so
 * it cannot cross anything Normal clears.
 */
async function sceneTouch() {
  for (const [w, h, size] of [[844, 390, 'normal'], [390, 844, 'normal'], [1024, 768, 'normal'], [844, 390, 'large'], [390, 844, 'large'], [1024, 768, 'large']]) {
    console.log(`touch: a dogfight on the glass at ${w} by ${h}, ${size} thumb sticks`);
    const seed = [`try { const k = ${JSON.stringify(SETTINGS_KEY)}; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.touchSize = ${JSON.stringify(size)}; localStorage.setItem(k, JSON.stringify(s)); } catch (e) { /* refused */ }`];
    const page = await openPage({ root: ROOT, width: w, height: h, touch: true, url: '/index.html?map=city&fly=1', seed });
    const ev = async (body) => {
      const r = await page.cdp.send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true }, page.sessionId);
      if (r.exceptionDetails) {
        throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
      }
      return r.result.value;
    };
    const until = async (body, ms = 20000) => {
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
      if (!(await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'city');", 150000))) {
        throw new Error('the town never became ready');
      }
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.dogfight = { bots: 1, skill: 'rookie', round: '3m', hits: 'arcade' }; return 1;");
      await until('return Boolean(window.__dogfight())', 20000);
      await until("const g = document.querySelector('.df-fire.is-gun'); return Boolean(g && g.getBoundingClientRect().width > 0);", 5000);
      const crossing = await ev(`const R = (e) => e.getBoundingClientRect();
        const plates = [...document.querySelectorAll('.touch-plate')].filter((e) => R(e).width > 0).map(R);
        const mine = ['.df-fire.is-gun', '.df-fire.is-missile'].map((q) => [q, document.querySelector(q)]).filter(([, e]) => e && R(e).width > 0);
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const off = mine.filter(([, e]) => R(e).left < 0 || R(e).right > innerWidth || R(e).top < 0 || R(e).bottom > innerHeight).map(([q]) => q);
        return JSON.stringify({ plates: plates.length, mine: mine.length, over: mine.filter(([, e]) => plates.some((p) => hit(R(e), p))).map(([q]) => q), off });`);
      const cr = JSON.parse(crossing);
      check(`the fire buttons are clear of both thumb plates, and on the glass`, cr.plates === 2 && cr.mine === 2 && cr.over.length === 0 && cr.off.length === 0, crossing);
      /* On the stand they fire nothing, and they covered the take off words
       * and the Weight slider, so there they are faded and take no thumb. */
      const ground = await ev(`const s = window.__craftState(); const g = document.querySelector('.df-fire.is-gun');
        return JSON.stringify({ landed: Boolean(s.landed), vis: getComputedStyle(g).visibility });`);
      const gr = JSON.parse(ground);
      check('on the ground the fire buttons are put away', !gr.landed || gr.vis === 'hidden', ground);
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * A key pressed while the world is building. The quad picker's Fly starts
 * the map's load, and the loading screen covers the title, but the title
 * was still taking keys behind it: a second Enter (a pad's A pressed twice,
 * a key held) chose whatever row the hidden menu had under its cursor, and
 * on a phone sized window that row is Fly together, so a solo ribbon round
 * opened under "This is you" and the room's pages. Found 2026-10-29 walking
 * the Mini games page; the fix is in main.js, input.onKey and the pad poll.
 */
async function sceneLoadKeys() {
  console.log('load: keys while the world builds act on nothing');
  const page = await openPage({ root: ROOT, width: 844, height: 390, touch: true, url: '/index.html?unlock=1' });
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', { expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  const until = async (body, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ev(body)) {
        return true;
      }
      await sleep(100);
    }
    return false;
  };
  try {
    if (!(await until('return !!window.__shellReady', 120000)) || !(await until("return window.__ui.screen === 'title'", 60000))) {
      throw new Error('the shell never came up');
    }
    await sleep(1000);
    await ev("window.__ui.act('gate-games'); window.__ui.act('gate-ribbon'); return 1;");
    await until("return window.__ui.screen === 'freestyle'", 10000);
    await sleep(800);
    /* A phone has no double click, so the band over the picker says tap. */
    const band = await ev("const b = document.querySelector('.host-band-line'); return b ? b.textContent : '';");
    check('on a phone the picker\'s band says tap, not double click', band.includes('Tap a map') && !/double click/i.test(band), band);
    let loading = false;
    for (let i = 0; i < 8 && !loading; i += 1) {
      await page.tap('Enter');
      loading = await until('return Boolean(window.__loading && window.__loading.visible)', 1200);
    }
    check('Enter through the arena, Set the ribbons and the quad picker builds the town', loading);
    await page.tap('Enter');
    await sleep(300);
    await page.tap('Enter');
    /* And once the town is built but the screen is still up for its first
     * frame, which is shader compiles: seconds here, and the swap is over
     * by then, so a guard on the swap alone let this one through. */
    const lateWindow = await until("const m = window.__map(); return Boolean(m && m.ready && m.id === 'city' && window.__loading.visible);", 150000);
    if (lateWindow) {
      await page.tap('Enter');
    }
    check('the round starts once the town is built', await until("return window.__ui.screen === 'flight' && Boolean(window.__dogfight())", 150000),
      await ev('return window.__ui.screen'));
    await sleep(1500);
    const sheet = await ev("return [...document.querySelectorAll('#tg .sheet')].filter((e) => e.getBoundingClientRect().width > 0).length");
    check('and the keys pressed while it built opened nothing', sheet === 0 && await ev("return window.__ui.screen === 'flight'"),
      `${sheet} sheets, screen ${await ev('return window.__ui.screen')}`);
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * Drift Matsuri with bots (src/game/driftround.js): the owner's ask of
 * 2026-10-29, bots in every mini game, and best reel wins. The round is
 * built on the map's judge, the viewfinder stays up under the round's
 * HUD, the bots go to the cars and score their own takes on the map's
 * judge, and the end of the take ends the round with a table.
 */
async function sceneDriftBots(map = 'drift', label = 'Drift Matsuri', seed = []) {
  console.log(`${{ drift: 'driftbots', gtring: 'gtquad' }[map] || 'downhill'}: ${label} with bots`);
  const { page, ev, until } = await flying(map, '5inch', seed);
  try {
    if (map === 'surf' || map.startsWith('dh')) {
      /* flown alone: a sea has no battles and no zones, which is what it said
       * to film, and first of one is no place (2026-12-25) */
      await ev("window.__ui.dogfight = { game: 'drift', bots: 0, skill: 'ace' }; return 1;");
      const said = "const b = document.querySelector('.df-hud .df-banner'); return b && !b.classList.contains('is-off') ? b.textContent : '';";
      await until(`${G} if (!(g && g.film && g.driftRules && g.driftRules.bots === 0)) return false; ${said}`, 30000);
      const words = await ev(said);
      check('alone, it says to take off and what to film', /^Take off to start your take\.\nYou are the camera\./.test(words), words);
      check('and nobody is first of one', await ev("return document.querySelector('.df-hud .df-me-panel').offsetWidth === 0;"));
    }
    await ev("window.__ui.dogfight = { game: 'drift', bots: 3, skill: 'ace' }; return 1;");
    check('the round is built on the map\'s judge', await until(`${G} return Boolean(g && g.film && g.driftRules && g.driftRules.bots === 3);`, 30000));
    check('nothing is fired in Drift Matsuri', await ev('return window.__input.weaponsLive === false'));
    await ev('window.__stick(0, 0, 0, 0.62); return 1;');
    check('taking off starts the round', await until(`${G} return g.startedMs >= 0;`, 20000));
    check('and where the pilot stands is up, with bots to stand among', await until("return document.querySelector('.df-hud .df-me-panel').offsetWidth > 0;", 5000));
    check('the viewfinder stays up under the round\'s HUD', await until("return !document.querySelector('.df-hud').classList.contains('is-off') && !document.querySelector('.film-hud').classList.contains('is-off')", 5000));
    /* the slate is a card clear of the song's name, with every tag on it to
     * be read: ink on ink and under the song, both were once */
    const slate = await ev(`const q = (e) => document.querySelector(e); const r = q('.film-slate').getBoundingClientRect(); const d = q('.music-dock').getBoundingClientRect(); const chips = [...document.querySelectorAll('.film-chip')].map((c) => getComputedStyle(c));
      return { clear: d.width === 0 || r.top >= d.bottom - 1 || r.left >= d.right, on: r.width > 100 && q('.film-slate').contains(q('.film-tc')), plain: chips.every((c) => c.textShadow === 'none' && c.color !== c.backgroundColor), place: q('.df-me-panel').offsetWidth > 0 };`);
    check('its slate is clear of the song, its tags are plain, and with bots there is a place to have', slate.clear && slate.on && slate.plain && slate.place, JSON.stringify(slate));
    /* Twenty seconds of the round's own clock: the bots on their cars. */
    await until(`${G} return g.clockMs - g.startedMs > 20000;`, 400000);
    const nearest = () => ev(`${G} const P = g.pen.poses(); const out = []; for (let i = 1; i <= 3; i += 1) { const c = g.dCar[i]; if (c < 0) { out.push(-1); continue; } const p = P[g.film.cars[c].slot]; out.push(Math.hypot(p.x - g.x[i], p.z - g.z[i])); } return out;`);
    let near = await nearest();
    /* A surfer is done in half a minute and the next one starts at the far
     * end of the point, and a rider at the foot of the hill, so a bot there
     * is on its way for some of a take. */
    for (let t = 0; (map === 'surf' || map.startsWith('dh')) && t < (map === 'surf' ? 200 : 20) && !near.every((d) => d >= 0 && d < 20); t += 1) {
      await sleep(400);
      const now = await nearest();
      near = near.map((d, k) => (d < 0 ? now[k] : (now[k] < 0 ? d : Math.min(d, now[k]))));
    }
    check('every bot is on a car', near.every((d) => d >= 0 && d < 20), near.map((d) => d.toFixed(1)).join(' '));
    const scores = await ev(`${G} return [1, 2, 3].map((i) => g.pops[i]);`);
    check('and films it: each bot\'s take scores on the map\'s judge', scores.every((x) => x > 0), scores.join(' '));
    const finite = await ev(`${G} for (let i = 0; i < g.cap; i += 1) { if (!Number.isFinite(g.x[i] + g.y[i] + g.z[i])) return false; } return true;`);
    check('every slot is somewhere real', finite);
    /* The end of the take, without waiting the rest of the minute. */
    await ev(`${G} g.takeFrom -= g.takeMs + 1000; window.__filmCut(); return 1;`);
    const ended = await until(`${G} return g.over;`, 10000);
    check('the end of every take ends the round', ended, ended ? '' : JSON.stringify(await ev(`${G} return { screen: window.__ui.screen, mode: window.__mode, now: g.clockMs, over: g.over, started: g.startedMs, from: g.takeFrom, clock: g.clockMs, film: g.film.done, films: g.films.map((f) => (f ? f.done : null)), fight: [...g.inFight], bots: [...g.isBot] };`)));
    await noteThenTable(ev, until);
    const table = await ev("return document.querySelector('.df-result').textContent");
    check('with every take\'s reel and grade', /REEL/.test(table) && /GRADE/.test(table), table.slice(0, 160));
    const top = await ev(`${G} const r = g.standings(); return r.length === 4 && r[0].reel >= r[1].reel && (g.winner < 0 || g.winner === r[0].slot);`);
    check('the best reel is first, and the winner', top);
    {
      const names = await ev("return [...document.querySelectorAll('.df-result .df-btn')].map((b) => b.textContent)");
      const at = (re) => names.findIndex((l) => re.test(l));
      const order = [at(/^Film again$/), at(/ it yourself$/), at(/^Change the round$/), at(/^Change track$/), at(/^Leave$/), at(/^Fly on$/)];
      check('the table is laid out as the game\'s results are', order.every((i, n) => i >= 0 && (!n || i > order[n - 1])), names.join(', '));
    }
    /* The other tracks of this game, from the table, and Back is the table. */
    await ev("[...document.querySelectorAll('.df-result .df-btn')].find((b) => b.textContent === 'Change track').click(); return 1;");
    check('the table offers this game\'s other tracks, the quad paused under them', await until("return document.querySelectorAll('.tp-card').length > 1 && window.__ui.screen === 'paused'", 8000));
    /* the page is deaf for a moment, so the press that opened it cannot close it */
    await sleep(800);
    await page.tap('Escape');
    check('and Back is the flying again, the table up', await until("return !document.querySelector('.tp-card') && window.__ui.screen === 'flight' && !document.querySelector('.df-result').classList.contains('is-off')", 8000));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    const over = await ev("return window.__ui.items().map((i) => i.label).join(',')");
    check('the pause has the round\'s results', over.split(',').includes('Results'), over);
    /* (the page sees the pause when it next draws, which no hand is quicker than
     * and this machine at times was: the table then had never been put away) */
    await until("return document.querySelector('.df-hud').classList.contains('is-off')", 8000);
    await ev("window.__ui.act('resume'); return 1;");
    check('and resuming leaves the view clear', await until("return window.__ui.screen === 'flight' && document.querySelector('.df-result').classList.contains('is-off') && !document.querySelector('.df-note').classList.contains('is-off')", 3000), await ev("return [window.__ui.screen, document.querySelector('.df-result').className, document.querySelector('.df-note').className].join(', ');"));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('fight-results'); return 1;");
    check('and the pause\'s Results opens the table', await until("return window.__ui.screen === 'flight' && !document.querySelector('.df-result').classList.contains('is-off')", 3000));
    await page.tap('KeyF');
    check('F puts it away', await until("return document.querySelector('.df-result').classList.contains('is-off')", 3000));
    await sleep(Math.max(0, 9500 - await ev(`${G} return g.sinceOverMs();`)));
    check('and no new round starts on its own', await ev(`${G} return g.over;`));
    await page.tap('KeyF');
    check('F opens it again', await until("return !document.querySelector('.df-result').classList.contains('is-off')", 3000));
    {
      /* A pad works the table: the D-pad walks it, B puts it away, and the
       * sticks are left to the quad. The button is held until it is seen,
       * however long this machine takes to draw a frame. */
      const off = "document.querySelector('.df-result').classList.contains('is-off')";
      const lit = "document.querySelector('.df-result .df-btn.is-pad')";
      const hold = async (i, done) => {
        await ev(`window.__pad.buttons[${i}] = { pressed: true, touched: true, value: 1 }; window.__pad.timestamp = performance.now(); return 1;`);
        const ok = await until(done, 8000);
        await ev(`window.__pad.buttons[${i}] = { pressed: false, touched: false, value: 0 }; window.__pad.timestamp = performance.now(); return 1;`);
        await sleep(600);
        return ok;
      };
      await page.tap('KeyF');
      await until(`return ${off}`, 3000);
      await ev(`${readFileSync(new URL('./fakepad-page.js', import.meta.url), 'utf8')}; window.__plugPad(); return 1;`);
      await sleep(600);
      await page.tap('KeyF');
      check('with a pad the table lights Film again', await until(`return Boolean(${lit}) && ${lit}.textContent === 'Film again'`, 8000));
      await sleep(600);
      check('and the D-pad walks its buttons', await hold(15, `return Boolean(${lit}) && ${lit}.textContent !== 'Film again'`));
      check('and B puts it away', await hold(1, `return ${off}`));
      await ev("Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [null, null, null, null] }); return 1;");
      await page.tap('KeyF');
      await until(`return !${off}`, 3000);
    }
    await ev("[...document.querySelectorAll('.df-result .df-btn')].find((b) => b.textContent === 'Film again').click(); return 1;");
    check('Film again starts a fresh take', await until(`${G} return !g.over && g.pops[1] === 0 && !g.film.done;`, 5000));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    const rows = await ev("return window.__ui.items().map((i) => i.label).join(',')");
    check('the pause has the round\'s rows', rows.includes('Change the round') && rows.includes('Fly on'), rows);
    {
      /* the same order as the game's own pause: again, set up, get in,
       * another track, leave */
      const list = rows.split(',');
      const at = (re) => list.findIndex((l) => re.test(l));
      const order = [at(/^Restart the/), at(/^Change the/), at(/ it yourself$/), at(/^Change track$/), at(/^Leave$/)];
      check('in the order of the game\'s pause', order.every((i, n) => i >= 0 && (!n || i > order[n - 1])), rows);
    }
    if (map === 'drift') {
      await ev("window.__ui.act('fight-leave'); return 1;");
      check('leaving ends the round', await until('return window.__dogfight() === null', 5000));
    } else {
      /* the table's own Leave is the way out of the game, as on the game's results */
      await ev("window.__ui.act('resume'); return 1;");
      /* a take runs from the first step after the pause: cut before it, there
       * was nothing to cut, and the round went on */
      await until(`${G} return g.film.film ? g.film.film.running : g.film.running;`, 10000);
      await ev(`${G} g.takeFrom -= g.takeMs + 1000; window.__filmCut(); return 1;`);
      check('and that take ends its round too', await until(`${G} return g.over;`, 10000));
      await noteThenTable(ev, until);
      await ev("[...document.querySelectorAll('.df-result .df-btn')].find((b) => b.textContent === 'Leave').click(); return 1;");
      check('the table\'s Leave is the Mini games page', await until("const u = window.__ui; return window.__dogfight() === null && u.screen === 'title' && u.gatePageNow() === 'games';", 10000), await ev("const u = window.__ui; return `${u.screen} ${u.gatePageNow()}`;"));
    }
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * A material on one drawn thing and on many at once is two programs, and the
 * renderer works out which from nothing twice a frame: the drift cars' wheels
 * did it, a tenth of a millisecond of every flight past them.
 */
async function onePaint(ev) {
  const both = await ev(`const on = new Map(); window.__mapScene().traverse((o) => { for (const m of o.geometry && o.material ? [].concat(o.material) : []) { const q = on.get(m) || new Map(); q.set(Boolean(o.isInstancedMesh), o.name); on.set(m, q); } }); return [...on.values()].filter((q) => q.size > 1).map((q) => [...q.values()].join(' and ')).join(', ');`);
  check('no material is drawn both by itself and by the dozen', both === '', both);
}

/*
 * RIDE IT (src/game/ride.js): the pilot on the bike. From the Mini games
 * card's own door to the top of the hill, a run through the gate, the
 * pause's rows, the finish with its results and the edit, and off the bike
 * into the shoot. The bike's own rules are in scripts/downhill-check.js.
 */
async function sceneRide() {
  console.log('ride: from the card to the finish');
  /* a pilot who has been here before, with every question about a quad still
   * to be asked: none of them stands between a rider and the bike */
  const page = await openPage({
    root: ROOT,
    width: 1280,
    height: 720,
    url: '/index.html?unlock=1',
    seed: ["localStorage.setItem('webfpv.settings.v3', JSON.stringify({ hasFlown: true, mode3d: true }));"],
  });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const row = (action) => ev(`window.__ui.act('pause'); window.__ui.act('${action}'); return 1;`);
  try {
    await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 5000);
    await ev("const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === 'mg-dhsteps')); u.select(); return 1;");
    await until("return Boolean(document.querySelector('.tp-page'))", 30000);
    await sleep(500);
    const doors = await ev("return [...document.querySelectorAll('.tp-page .qp-btn')].map((e) => e.textContent).join(' / ')");
    check('the door offers the bike', /Ride it/.test(doors), doors.slice(0, 200));
    /* the quad stood on the start with its own instruments while the ride's
     * module came: the loading screen stays up until there is a ride */
    await ev("window.__bare = 0; window.__bareAt = []; const L = document.getElementById('loading'); const go = () => { if (window.__ui.screen === 'flight' && !document.body.classList.contains('is-riding') && !(L && !L.hidden && Number(getComputedStyle(L).opacity) > 0.9)) { window.__bare += 1; window.__bareAt.push([Math.round(performance.now()), window.__map().id, L.hidden, getComputedStyle(L).opacity, window.__ui.rideAsk].join(' ')); } if (!document.body.classList.contains('is-riding')) requestAnimationFrame(go); }; requestAnimationFrame(go); return 1;");
    check('and says what the other two are here', /Film it/.test(doors) && /Ride with friends/.test(doors) && !/bots/.test(doors), doors.slice(0, 200));
    await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
    const up = await until('return Boolean(window.__ride && window.__ride())', 180000);
    check('and Ride it is on the bike, with no quad to pick', up, up ? '' : JSON.stringify(await ev("return { screen: window.__ui.screen, ask: window.__ui.rideAsk, mode: window.__mode, map: window.__map && window.__map().id, page: Boolean(document.querySelector('.qp-page')) };")));
    if (!up) {
      return;
    }
    check('and the quad was never seen on the way', await ev('return window.__bare;') === 0, await ev("return window.__bareAt.join(', ')"));
    await onePaint(ev);
    await ev(`window.__rideSent = [];
      const real = window.fetch;
      const rows = [['Moss', 'GB', 36950], ['Kiri T', 'NZ', 37200], ['Cy Wren', 'AU', 39900]].map(([name, flag, ms], i) => ({ id: 'ride-0000000' + i, name, flag, ms, crashes: 0 }));
      window.fetch = (url, opts) => {
        const u = String(url);
        if (!u.includes('/api/rides')) return real(url, opts);
        if (opts && opts.method === 'POST') { const b = JSON.parse(opts.body); window.__rideSent.push(b); rows.push({ id: 'ride-11111111', name: b.name, flag: b.flag, ms: b.ms, crashes: b.crashes }); rows.sort((x, y) => x.ms - y.ms); }
        const q = new URL(u).searchParams; const body = opts && opts.body ? JSON.parse(opts.body) : {};
        const flag = body.flag || q.get('flag') || ''; const name = body.name || q.get('name') || '';
        const local = flag ? rows.filter((r) => r.flag === flag) : []; const me = rows.findIndex((r) => r.name === name);
        return Promise.resolve(new Response(JSON.stringify({ total: rows.length, world: rows, flagTotal: local.length, local, me: me < 0 ? null : { ...rows[me], rank: me + 1, flagRank: local.indexOf(rows[me]) + 1 } }), { status: 200, headers: { 'content-type': 'application/json' } }));
      };
      return 1;`);
    check('no question about a quad on the way', await ev("return !document.querySelector('.name-dialog-box') && !window.__ui.settings.realPhysicsTold && !window.__ui.settings.mode3dSure;"));
    /* THE SET UP PAGE, before the first ride and by the keys alone. */
    check('the set up page is up first', await ev(`${R} return Boolean(r.sheet) && r.bikes.bikes[r.k].mesh.visible && document.querySelectorAll('.ride-hud .gs-row').length === 8;`));
    const sheet = await ev("const e = window.__ride().sheet.el; return e ? e.textContent : '';");
    check('with the track, the kit, the help, the camera, the light, the ghost, which starts off, what it is ridden with and every button, then Ride and the quad', /Track.*Kit.*Assists.*Camera.*Light.*Beside you.*Nobody.*Controls.*How to play.*Ride.*Film it/s.test(sheet), sheet);
    /* Escape on a set up page lights Leave and only a second press goes: a
     * set up asked for in the middle of a go was one press from out */
    await page.tap('Escape');
    await sleep(500);
    check('Escape on the set up page lights Leave and stays', await ev(`${R} const b = r && r.sheet && r.sheet.el.querySelector('.gs-acts button.is-on'); return Boolean(b) && /^Leave/.test(b.textContent.trim());`));
    await ev(`${R} r.sheet.at = r.sheet.s.rows.length; r.sheet.draw(); return 1;`);
    const k0 = await ev(`${R} return r.prefs.kit;`);
    for (let i = 0; i < 9 && !(await ev(`${R} return r.sheet.at === 1;`)); i += 1) {
      await page.tap('ArrowUp');
    }
    /* the colours of the bike and rider, and of the sleeves in the helmet */
    const wore = () => ev(`${R} const sum = (a) => a.reduce((n, v, i) => n + v * (1 + (i % 7)), 0).toFixed(2); const { aOne, aTwo } = r.bikes.bikes[r.k].mesh.geometry.attributes; return [aOne, aTwo].map((a) => sum(Array.from(a.array)));`);
    const w0 = await wore();
    await page.tap('ArrowRight');
    const w1 = await wore();
    check('the arrows change the kit, on the rider and on your own sleeves', w1[0] !== w0[0] && w1.slice(1).some((v, i) => v !== w0[i + 1]), `${w0} then ${w1}`);
    check('and it is kept for next time', await ev(`${R} return r.prefs.kit === (${k0} + 1) % r.bikes.kits.length && JSON.parse(localStorage.getItem('webfpv.downhill.ride')).kit === r.prefs.kit;`), await ev("return localStorage.getItem('webfpv.downhill.ride');"));
    /* THE LIGHT: the row's own four, the lamps with the last two, and round
     * again to the light it was made in, as it was. */
    const lit = () => ev(`${R} const H = r.dh.hours; const g = H.map.post.grade.mat; let sun = null; H.map.scene.traverse((o) => { if (o.isDirectionalLight && (!sun || o.castShadow)) sun = o; }); return [H.hour, sun.color.getHexString() + ' ' + sun.intensity.toFixed(2), g.fragmentShader.includes('gtLit'), document.querySelectorAll('.ride-hud .gs-row')[4].textContent, r.dh.night.stats()];`);
    await page.tap('ArrowDown');
    await page.tap('ArrowDown');
    await page.tap('ArrowDown');
    const light0 = await lit();
    const turned = [];
    for (let i = 0; i < 5; i += 1) {
      await page.tap('ArrowRight');
      turned.push(await lit());
    }
    check('the light is turned by the arrows: midday, overcast, dusk, night and its own again', turned.map((q) => q[0]).join(' ') === 'midday overcast dusk night own', turned.map((q) => q.join(' ')).join(', '));
    check('with a lamp on the bars for the last two and not a word of one by day', light0[2] === false && turned.map((q) => (q[2] ? 1 : 0)).join('') === '00110', turned.map((q) => q[2]).join(' '));
    check('flares, and what flies and goes off over the finish, are there with the lamps and not by day', !light0[4].on && !light0[4].made && turned.map((q) => (q[4].on ? 1 : 0)).join('') === '00110' && turned[3][4].flares > 5 && await ev(`${R} const N = r.dh.night; const t = performance.now(); N.fire(t); const day = N.stats().firing; r.dh.hours.set('night'); for (let i = 0; i < 4; i += 1) { await new Promise((q) => requestAnimationFrame(q)); } const lamp = N.stats().lamps > 0; let bangs = 0; const was = N.bang; N.bang = () => { bangs += 1; }; N.frame(t); N.fire(t); N.frame(t + 100); const up = N.stats().firing; for (let q = 200; q < 9900; q += 100) { N.frame(t + q); } N.bang = was; const out = N.stats().firing; r.dh.hours.set('own'); return !day && up && !out && bangs === 9 && lamp;`), JSON.stringify(turned.map((q) => q[4])));
    check('and its own is what it was', turned[4][1] === light0[1] && new Set(turned.map((q) => q[1])).size === 5, `${light0[1]}: ${turned.map((q) => q[1]).join(', ')}`);
    for (let i = 0; i < 3; i += 1) {
      await page.tap('ArrowUp');
    }
    const spill = await ev("const s = window.__ride().sheet.el; const p = s.getBoundingClientRect(); return [...s.querySelectorAll('button, .gs-paints i')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < p.left || b.right > p.right; }).length;");
    check('every arrow and every paint is inside the page', spill === 0, String(spill));
    await page.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87,
    }, page.sessionId);
    await sleep(500);
    await page.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87,
    }, page.sessionId);
    check('and W there does not ride off behind it', await ev(`${R} return r.state === 'wait' && r.model.v === 0 && Boolean(r.sheet);`));
    for (let i = 0; i < 9 && !(await ev(`${R} return r.sheet.at === r.sheet.s.rows.length;`)); i += 1) {
      await page.tap('ArrowDown');
    }
    await page.tap('Enter');
    check('Enter on Ride is at the gate, the page gone', await until(`${R} return !r.sheet && !document.querySelector('.ride-hud .gs-row') && r.state === 'wait';`, 5000));
    const gate = await ev(`${R} return r.state + ' ' + r.clockMs + ' ' + r.model.s.toFixed(2) + ' ' + r.model.v.toFixed(2);`);
    check('waiting at the gate, clock stopped', gate.startsWith('wait 0 '), gate);
    /* the key goes down for real: the ride reads the shell's own keys */
    await page.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87,
    }, page.sessionId);
    check('W rolls it over the start', await until(`${R} return r.state === 'run' && r.model.v > 1;`, 30000));
    const words = await ev(RIDE_WORDS);
    check('what is called on the way down is clear of the clock, the lesson and the middle', words === '', words);
    /* W is the pedal here and the throttle on the quad left at the top,
     * which took off on it, sound and count and all, without moving */
    const quadAt = () => ev('return JSON.stringify(window.__ground());');
    const still = await quadAt();
    await sleep(400);
    const after = await quadAt();
    check('and the quad has not taken off or moved', after === still && await ev('return Boolean(window.__craftState().landed && !window.__craftState().flownThisRun);'), `${still} then ${after}`);
    await page.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87,
    }, page.sessionId);
    /* the pause holds the clock */
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await sleep(300);
    const held = await ev(`${R} return r.clockMs;`);
    await sleep(900);
    check('the pause holds the clock', await ev(`${R} return r.clockMs;`) === held);
    const rows = await ev("return window.__ui.items().map((i) => i.label).join(', ')");
    check('and its rows are the ones every game has', PAUSE_ROWS.test(rows) && /Assists, Steady cam, Controls, (Your best beside you|Beside you)/.test(rows), rows);
    check('and each says what it is set to', await ev("return [...document.querySelectorAll('*')].some((e) => !e.children.length && e.textContent === 'The bot quad' && e.offsetParent) && [...document.querySelectorAll('*')].some((e) => !e.children.length && e.textContent === 'Assisted' && e.offsetParent);"), await ev(`${R} return JSON.stringify(r.pauseValues());`));
    await ev("window.__ui.act('resume'); return 1;");
    await row('ride-cam');
    check('Change the camera is the helmet', await ev(`${R} return r.camMode === 'helmet' && r.pauseValues()['ride-cam'] === 'Your helmet';`));
    await row('ride-cam');
    check('and again the bot quad, which it starts from: there the rider is seen', await ev(`${R} return r.camMode === 'chase' && r.pauseValues()['ride-cam'] === 'The bot quad';`));
    await row('ride-cam');
    await row('ride-mode');
    check('Assisted or Manual changes hands, from the top', await ev(`${R} return r.mode === 'manual' && r.state === 'wait';`));
    await row('ride-mode');
    await row('ride-steady');
    check('Steady cam is on', await ev(`${R} return r.steady;`));
    await row('ride-steady');
    /* a controller that goes flat on the way down: the run waits and says what
     * rides now. A frame without it, which browsers do, is nothing, and one put
     * down for the keys is not one that went. */
    await ev(`${R} r.restart(); r.held = false; r.lesson = null; window.__pads = navigator.getGamepads; const p = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, mapping: 'standard', connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [p, null, null, null]; await new Promise((k) => setTimeout(k, 400)); Object.assign(p.buttons[7], { pressed: true, value: 1 }); return 1;`);
    check('a controller rides it', await until(`${R} return r.state === 'run' && r.model.v > 1 && r.hands.had;`, 15000), await ev(`${R} return [r.state, r.model.v, r.hands.had, r.hands.from].join(' ');`));
    const blink = await ev(`const { BodyHands } = await import('/src/input/bodyhands.js'); const h = { had: true, without: 0, from: 'pad', out: { gas: 1, stop: 0, x: 0, hand: false } }; const go = (from, keys, ms) => { h.from = from; return Number(BodyHands.prototype.pulled.call(h, ms, keys)); }; const one = [go('', false, 100), go('pad', false, 100)]; const put = [go('pad', true, 100), go('', true, 9000)]; go('pad', false, 16); const out = [go('', false, 300), go('', true, 300), go('', false, 9000)]; return [one, put, out].map((q) => q.join('')).join(' ');`);
    check('one gone for a moment or put down is not one that went, and that is told once', blink === '00 00 010', blink);
    await ev('navigator.getGamepads = () => [null, null, null, null]; return 1;');
    check('and when it goes flat the run waits', await until("return window.__ui.screen === 'paused';", 5000));
    await ev("window.__ui.act('resume'); return 1;");
    check('and says that the keys ride now', await until(`${R} return /unplugged/i.test(r.flash) && r.flashMs > 0 && window.__ui.screen === 'flight';`, 5000));
    await ev('navigator.getGamepads = window.__pads; return 1;');
    /* the finish: put just above it, pedalling */
    await ev(`${R} r.restart(); r.held = false; r.model.reset(r.course.finishS - 18); r.model.v = 9; r.state = 'run'; r.clockMs = 151000; return 1;`);
    check('over the line the run ends', await until(`${R} return r.state === 'out' || r.state === 'done';`, 30000));
    check('then the results are up, over the edit', await until(`${R} return r.state === 'done' && Boolean(r.edit) && !r.hud.panel.hidden;`, 30000));
    const panel = await ev(`${R} return r.hud.panel.textContent;`);
    check('with the time on them', /2:3\d\.\d\d/.test(panel), panel.slice(0, 160));
    const medals = await ev("return [document.querySelectorAll('.ride-done .ride-medals span').length, document.querySelectorAll('.ride-done .ride-medals .is-won').length, document.querySelector('.ride-done .ride-medals + .gs-line').textContent];");
    check('the three medals, none won by a time like this, and how far off the first is', medals[0] === 3 && medals[1] === 0 && /^\d+\.\d\d s to Bronze\. /.test(medals[2]), JSON.stringify(medals));
    const ways = await ev("return [...document.querySelectorAll('.ride-done .gs-acts button')].map((b) => b.textContent).join(', ')");
    check('and the ways on, the ride first', ways === 'Ride again, Film it, Set up, Watch your film, Change track, Manga page, Leave', ways);
    /* Change track from the results is over them, and Back is the results:
     * it went to the set up page, with the run behind it and gone */
    await ev("[...document.querySelectorAll('.ride-done .gs-acts button')].find((b) => b.textContent === 'Change track').click(); return 1;");
    check('Change track is over the results', await until(`${R} return Boolean(document.querySelector('.tp-page')) && r.state === 'done' && !r.sheet;`, 20000));
    await sleep(600);
    await page.tap('Escape');
    check('and Back is the results as they were', await until(`${R} return !document.querySelector('.tp-page') && r.state === 'done' && !r.hud.panel.hidden && !r.sheet;`, 5000));
    /* Ten splits down a short window pushed the last buttons off the panel's
     * foot (2026-12-23, the longer tracks). */
    await page.cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1024, height: 600, deviceScaleFactor: 1, mobile: false,
    }, page.sessionId);
    await sleep(500);
    const over = await ev("const e = document.querySelector('.ride-done'); return [e.scrollHeight - e.clientHeight, Math.round(e.getBoundingClientRect().bottom), innerHeight];");
    check('all of it in a window of 1024 by 600, nothing to scroll for', over[0] <= 6 && over[1] <= over[2], over.join());
    /* five buttons under Ride again in one row on a phone cut their words */
    await page.cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 375, height: 667, deviceScaleFactor: 1, mobile: false,
    }, page.sessionId);
    await sleep(500);
    const squeezed = await ev("return [...document.querySelectorAll('.ride-done .gs-foot button')].filter((b) => !b.hidden && b.getBoundingClientRect().width < 80).map((b) => `${b.textContent} ${Math.round(b.getBoundingClientRect().width)}`);");
    check('and on a phone held upright no button is squeezed to a sliver', squeezed.length === 0, squeezed.join(' | '));
    await page.cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 844, height: 390, deviceScaleFactor: 1, mobile: false,
    }, page.sessionId);
    await sleep(500);
    const flat = await ev("return [...document.querySelectorAll('.ride-done .gs-foot button')].filter((b) => !b.hidden && (b.getBoundingClientRect().width < 80 || b.getBoundingClientRect().height > 60)).map((b) => `${b.textContent} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`);");
    check('and on its side the buttons are each one line and none a sliver', flat.length === 0, flat.join(' | '));
    await page.cdp.send('Emulation.clearDeviceMetricsOverride', {}, page.sessionId);
    await sleep(300);
    /* THE RUN AS A PAGE OF MANGA (src/ui/runpage.js): three pictures of it,
     * none of them empty, and the way back is these results with their film
     * going on. */
    await ev("document.querySelector('.ride-done .ride-page').click(); return 1;");
    const paged = await until(`${R} return Boolean(r.paged && r.paged.ready);`, 30000);
    const leaf = JSON.parse(await ev(`${R} const p = r.paged; if (!p || !p.canvas) { return 'null'; } const g = p.canvas.getContext('2d'); const { PANELS } = await import('/src/ui/runpage.js'); return JSON.stringify({ size: [p.canvas.width, p.canvas.height, p.box.isConnected], tones: PANELS.map((q) => { const xs = q.map((v) => v[0]); const ys = q.map((v) => v[1]); const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; const d = g.getImageData(x0 + (x1 - x0) * 0.2, y0 + (y1 - y0) * 0.3, (x1 - x0) * 0.6, (y1 - y0) * 0.4).data; const set = new Set(); for (let i = 0; i < d.length; i += 4 * 97) { set.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); } return set.size; }), words: [...document.querySelectorAll('.rp button')].map((b) => b.textContent) });`));
    check('Manga page draws three moments of the run', paged && leaf && leaf.tones.length === 3 && leaf.tones.every((n) => n > 24) && leaf.size[2], JSON.stringify(leaf));
    await page.tap('Escape');
    check('and Escape is the results again, their film going on', await until(`${R} const a = r.edit && r.edit.t; if (r.paged || document.querySelector('.rp') || !r.edit || r.hud.panel.hidden) { return false; } await new Promise((d) => setTimeout(d, 300)); return Boolean(r.edit) && r.edit.t !== a;`, 8000), await ev(`${R} return JSON.stringify([Boolean(r.paged), Boolean(document.querySelector('.rp')), Boolean(r.edit), r.hud.panel.hidden]);`));
    /* The board's times (src/share/rides.js), off a board that is here in
     * the page: what is asked, what is sent, and what the panel says. */
    const text = (q) => ev(`const e = document.querySelector('${q}'); return e ? e.textContent : '';`);
    check('the world is on the results, fastest first', await until("return document.querySelectorAll('.ride-b-rows div').length === 3", 10000), await text('.ride-b-rows'));
    check('with this time offered, and no flag guessed', /^Post 2:3/.test(await text('.ride-b-post')) && await ev("return document.querySelector('.ride-b-flag').textContent === 'Add your flag' && !window.__rideSent.length;"));
    await ev("document.querySelector('.ride-b-flag').click(); return 1;");
    check('the flags are a page of their own', await until("return [...document.querySelectorAll('.gl-flags button')].some((b) => b.textContent === 'Australia');", 5000));
    await ev("[...document.querySelectorAll('.gl-flags button')].find((b) => b.textContent === 'Australia').click(); return 1;");
    check('a flag picked has its own list', await until("return [...document.querySelectorAll('.ride-b-tabs button')].some((b) => b.textContent === 'AU')", 5000));
    await ev("document.querySelector('.ride-b-post').click(); return 1;");
    check('Post asks for a name first', await until("return !document.querySelector('.name-dialog').hidden", 5000));
    const top = await ev(`${R} return r.edit !== null;`);
    for (const k of ['r', 'w', 'm']) {
      await page.cdp.send('Input.dispatchKeyEvent', {
        type: 'keyDown', key: k, text: k, code: `Key${k.toUpperCase()}`, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0),
      }, page.sessionId);
      await sleep(120);
      await page.cdp.send('Input.dispatchKeyEvent', {
        type: 'keyUp', key: k, code: `Key${k.toUpperCase()}`, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0),
      }, page.sessionId);
    }
    check('and a name with an r, a w and an m in it is only a name', top && await ev(`${R} return r.edit !== null && r.state === 'done' && document.querySelector('.name-dialog input').value === 'rwm';`), await ev("return document.querySelector('.name-dialog input').value"));
    await page.tap('Enter');
    check('then the time goes up, with the flag', await until("const s = window.__rideSent[0]; return Boolean(s && s.name === 'rwm' && s.flag === 'AU' && s.hill === 'dhsteps' && s.mode === 'assist' && Number.isInteger(s.ms));", 8000), JSON.stringify(await ev('return window.__rideSent')));
    check('and the rider is on the list, in their place', await until("const e = document.querySelector('.ride-b-rows .is-me'); return Boolean(e && /^4rwm/.test(e.textContent)) && !document.querySelector('.ride-b-post');", 5000), await text('.ride-p-board'));
    await page.tap('KeyF');
    check('F is the film', await until(`${R} return Boolean(r.screen);`, 5000));
    await page.tap('Escape');
    await until(`${R} return !r.screen && !r.hud.panel.hidden;`, 5000);
    await page.tap('KeyG');
    check('G is the set up page, over the hill and not over the results', await until(`${R} return Boolean(r.sheet) && r.hud.panel.hidden && !r.edit && r.state === 'wait';`, 5000));
    await page.tap('Enter');
    await until(`${R} return !r.sheet;`, 5000);
    /* THE GHOST: one rider on a time trial, so it is off until it is asked
     * for, and then it is their own best run and nobody else's. */
    const who = () => ev(`${R} return [r.prefs.ghost, Boolean(r.ghost), r.pauseValues()['ride-ghost']].join(' ');`);
    await ev(`${R} ${BEST_BESIDE} return 1;`);
    const b0 = await who();
    await page.tap('KeyG');
    const b1 = await who();
    await page.tap('KeyG');
    check('and on the hill G is your own best run beside you or nobody', [b0, b1, await who()].join(', ') === 'false false Nobody, true true Your best run, false false Nobody', [b0, b1, await who()].join(', '));
    check('the splits are against the next medal until there is none to win', await ev(`${R} return r.versus.length === r.marks.length && r.versus.every((v, i) => i === 0 || v > r.versus[i - 1]);`));
    await page.tap('KeyR');
    check('R is the top of the hill again', await until(`${R} return r.state === 'wait' && r.hud.panel.hidden && !r.sheet;`, 5000));
    const snd = await ev(`${R} return r.sound ? Object.keys(r.sound).length : 0;`);
    check('it has its sounds', snd > 0, String(snd));
    /* The first round gradient a page paints costs a good card 150 to 480 ms
     * of building, in the middle of whatever shows it. */
    const round = await ev(`const bad = []; for (const e of document.querySelectorAll('.ride-hud, .ride-hud *')) { for (const w of [null, '::before', '::after']) { const c = getComputedStyle(e, w); if (/conic|radial/.test(c.backgroundImage + c.maskImage)) bad.push(e.className); } } return bad.join();`);
    check('nothing on the ride\'s screen is a round gradient, which stops the first frame that paints it', round === '', round);
    await row('ride-stop');
    check('Film it is off the bike', await until('return window.__ride() === null && !document.body.classList.contains("is-riding")', 5000));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    const back = await ev("return window.__ui.items().map((i) => i.label).join(', ')");
    check('and the pause has the way back on', /Ride it yourself/.test(back), back);
    await ev("window.__ui.act('ride-start'); return 1;");
    check('which is the bike again, by its set up page', await until('return Boolean(window.__ride() && window.__ride().sheet)', 10000));
    await ev("window.__ui.act('pause'); window.__ui.act('title'); return 1;");
    check('Quit to title is off the bike', await until("return window.__ride() === null && window.__ui.screen === 'title'", 20000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * WHAT SEES A FALL. Somebody comes off at forty places down a hill, and until
 * they are up again the lens has them: whole in the middle of the picture, and
 * no wall, banner, gate's leg or spectator between. The two hills built here,
 * or any with --map=dhkaiser,dhloup.
 */
async function sceneRideFall() {
  const some = process.argv.some((a) => a.startsWith('--map='));
  for (const map of HILL_IDS.filter((id) => (some ? onMap(id) : ['dhsteps', 'dhridge'].includes(id)))) {
    console.log(`ridefall: forty falls at ${map}`);
    const page = await openPage({
      root: ROOT, width: 640, height: 360, url: `/index.html?map=${map}&fly=1&unlock=1`, seed: [...(map === 'dhsteps' ? [] : [STEAM_SEED]), "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false }));"],
    });
    const { ev, until } = asks(page);
    try {
      await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 20000);
      /* the page's own frames stand still, and these go by a clock of their own */
      await ev(`const r = window.__ride(); const { riderSticks } = await import('/src/game/ridemodel.js'); r.setDown(); r.restart(); r.held = false; r.state = 'run';
        r.read = () => { riderSticks(r.model, 0.9, r.sticks); return r.sticks; }; const f = r.frame.bind(r); r.frame = () => f(0, null, false); const place = r.bikes.place; let at = 1000; r.bikes.place = (a, b, c, now, e) => place(a, b, c, at, e);
        window.__step = () => { at += 16.667; place([], [], 0, at, null); f(16.667, null, false); }; return 1;`);
      const sum = { n: 0, out: 0, wall: 0, banner: 0, folk: 0 };
      const worst = [];
      for (let i = 0; i < 40; i += 1) {
        const q = await ev(`const r = window.__ride(); const { behindBanner, inWay } = await import('/src/game/ride.js'); const m = r.model; const s = 30 + (r.course.finishS - 60) * ${(i + 0.5) / 40}; m.reset(Math.max(1, s - 14)); m.v = 9; r.state = 'run'; r.camPos = null;
          for (let k = 0; k < 400 && m.s < s; k += 1) window.__step(); if (!(m.down > 0)) m.crash(['Washed out', 'Landed sideways', 'Off the line', 'Went over the bars'][${i % 4}]);
          const g = { n: 0, out: 0, wall: 0, banner: 0, folk: 0 };
          for (let t = 0; t < 160; t += 1) { window.__step(); const T = r.bikes.fallen(r.k); if (!T) break; if (t < 15) continue; g.n += 1; const [x, y, z] = T.middle(); const eye = r.cam.slice(0, 3); const on = [x, y + 0.4, z];
            const d = [x - eye[0], y - eye[1], z - eye[2]]; const D = Math.hypot(...d); const Q = r.quat; const w = [-2 * (Q.x * Q.z + Q.w * Q.y), -2 * (Q.y * Q.z - Q.w * Q.x), 2 * (Q.x * Q.x + Q.y * Q.y) - 1];
            if (Math.acos(Math.min(1, (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / D)) * 57.3 > r.fov * 0.45) g.out += 1;
            const near = (o, far) => (o.x - x) ** 2 + (o.z - z) ** 2 < far * far;
            if (!r.env.clear(eye, on)) g.wall += 1;
            if (!r.env.clear.small(eye, on) || behindBanner(eye, [x, y + 0.6, z], r.dh.banners.filter((p) => p.some((o) => near(o, 40))))) g.banner += 1;
            if (r.dh.heads.some((o) => near(o, 6) && inWay(eye, on, o))) g.folk += 1; }
          return g;`);
        Object.keys(sum).forEach((k) => { sum[k] += q[k]; });
        worst.push([q.out + q.wall + q.banner, i]);
      }
      const at = `${JSON.stringify(sum)}, worst at ${worst.sort((a, b) => b[0] - a[0]).slice(0, 3).map((q) => q[1]).join(' ')}`;
      check('there were falls to see', sum.n > 2500, at);
      check('they are in the picture, and not out at its edge', sum.out < sum.n * 0.01, at);
      check('and not behind a wall', sum.wall < sum.n * 0.01, at);
      /* the moment it takes to go over one is let have */
      check('nor behind a banner or the leg of a gate', sum.banner < sum.n * 0.03, at);
      check('nor behind somebody watching', sum.folk < sum.n * 0.05, at);
      /* A FILM'S OWN SHOT GOES BLIND while they are down, which leaves the lens
       * nowhere: it starts again from where it would like to be. It stopped the
       * game (the monkey's find) */
      const cut = await ev(`const r = window.__ride(); const m = r.model; let far = 0; for (let s = 60; s < r.course.finishS - 40; s += (r.course.finishS - 100) / 12) { m.reset(s); m.v = 9; r.state = 'run'; for (let k = 0; k < 30; k += 1) window.__step(); if (!(m.down > 0)) m.crash('Washed out'); window.__step();
          for (let k = 0; k < 60 && r.bikes.fallen(r.k); k += 1) { if (k % 7 === 3) { r.camPos = null; r.fallFrom = null; r.look.fallAsk = 0; } window.__step(); const T = r.bikes.fallen(r.k); if (T && k > 3) { const [x, y, z] = T.middle(); far = Math.max(far, Math.hypot(r.cam[0] - x, r.cam[1] - y, r.cam[2] - z)); } } } return far;`).catch((e) => String(e).slice(0, 200));
      check('and a cut to them while they are down finds them', cut > 1 && cut < 9, String(cut));
    } finally {
      await page.close();
    }
  }
}

/*
 * RACE DAY ON THE BIKES (src/game/raceday.js), from its button to the last
 * rider down: the splits against the hot seat, the two who come after, who
 * won, and number 1 on whoever did. The hill is ridden by the robot, once as
 * the field is and once with it held up by half a minute, on a phone.
 */
async function sceneRideDay() {
  console.log('rideday: a race day on the bikes');
  const page = await openPage({
    root: ROOT,
    width: 844,
    height: 390,
    url: '/index.html?map=dhsteps&fly=1&unlock=1',
    seed: ["localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false }));",
      "localStorage.setItem('webfpv.downhill.ride', JSON.stringify({ taught: 9 }));"],
  });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const press = (text) => ev(`const b = [...document.querySelectorAll('.ride-hud button')].find((q) => q.textContent === '${text}' && q.offsetParent); if (b) b.click(); return Boolean(b);`);
  const down = (late) => ev(`${R} const { riderSticks } = await import('/src/game/ridemodel.js');
    r.lesson = null; r.dropCard();
    for (const q of ${late} ? [...r.day.F.down, ...r.day.F.coming] : []) { q.splits = q.splits.map((t) => t + 30000); q.ms += 30000; }
    r.armGhost();
    r.read = () => { riderSticks(r.model, 0.9, r.sticks); return r.sticks; };
    r.held = false;
    const half = [];
    for (let i = 0; i < 60000 && r.state !== 'done'; i += 1) {
      r.frame(16.667, null, false);
      if (r.splits.length === 5 && !half.length) { r.paint(); half.push(r.hud.best.innerText, r.hud.split.textContent, r.day.place, r.versus === r.day.lead.splits); }
    }
    return half;`);
  /* the page's own things that stick out of it, or out of the window */
  const out = () => ev("const p = document.querySelector('.ride-done'); const q = p.getBoundingClientRect(); return [p.scrollHeight - p.clientHeight, ...[...p.querySelectorAll('button, .gs-badge, .gs-line, .ride-p-splits div')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.top < 0 || b.bottom > innerHeight || b.left < q.left - 6 || b.right > q.right + 6); }).map((e) => e.textContent.slice(0, 20))].join(', ');");
  try {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'dhsteps');", 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await ev("window.__ui.onRide('start'); return 1;");
    check('the bike is out', await until('return Boolean(window.__ride())', 60000));
    /* THE FAN WHO RUNS ALONG: found on the set up page, off when a rider comes
     * by, out in front of them, and back where they stood once they are gone */
    check('the places for a fan to run along are found on the set up page', await until(`${R} const q = r.dh.runner; return q.lanes.length > 2 && q.look(0);`, 30000), await ev(`${R} return r.dh.runner.lanes.length;`));
    const ran = await ev(`${R} const q = r.dh.runner; const l = q.lanes[1]; const [a, b] = [l.pts[0], l.pts[3]]; const n = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const h = [(b[0] - a[0]) / n, (b[2] - a[2]) / n]; const bike = { on: true, v: 9, x: 0, z: 0, fell: null }; const at = () => q.group.children[0];
      let on = 0; let ahead = 0; let far = 0; let big = 0; let was = null;
      for (let k = 0; k < 1200; k += 1) { const s = -40 + k * 0.15; bike.x = a[0] + h[0] * s; bike.z = a[2] + h[1] * s; q.frame(bike, 1e7 + k * 16.667); const t = q.stats();
        if (t.on) { on += 1; far = Math.max(far, t.d); ahead += (t.at[0] - bike.x) * h[0] + (t.at[2] - bike.z) * h[1] > 0 && t.v > 1 ? 1 : 0; if (was) big = Math.max(big, Math.hypot(t.at[0] - was[0], t.at[1] - was[1], t.at[2] - was[2])); was = t.at; } }
      const e = q.stats(); return [e.started, on, ahead, +far.toFixed(1), +big.toFixed(3), e.on, at() ? at().visible : null];`);
    check('one runs along in front of a rider at thirty, the whole way and in steps, and is home again after', ran[0] >= 1 && ran[2] > 120 && ran[3] > 16 && ran[4] < 0.16 && !ran[5] && ran[6] === false, JSON.stringify(ran));
    await ev(`${R} if (!r.sheet) r.setUp(); return 1;`);
    await sleep(400);
    check('the set up page offers a race day', await press('Race day'));
    const gate = await ev(`${R} return [r.state, r.sheet === null, r.hud.tip.textContent, r.day.lead.name, r.day.lead.ms === Math.min(...r.day.F.down.map((q) => q.ms))];`);
    check('at the gate it says who is in the hot seat', gate[0] === 'wait' && gate[1] && gate[4] && gate[2].includes(gate[3]) && /9 down, 2 to come/.test(gate[2]), JSON.stringify(gate));
    const again = await ev(`${R} const F = r.day.F; r.restart(); return r.day.F === F;`);
    check('starting again is the same day over again', again);
    const half = await down(false);
    check('the clock counts against the hot seat, with the place so far under it', /^Hot seat \d:\d\d\.\d\nPlace \d+ of 10$/.test(half[0]) && /[+-]\d+\.\d\d$/.test(half[1]) && half[3], JSON.stringify(half));
    check('the results are up', await until(`${R} return !r.hud.panel.hidden;`, 10000));
    const first = await ev(`${R} const l = document.querySelectorAll('.ride-done .ride-p-splits div'); return [l.length, [...l].filter((q) => /You/.test(q.textContent)).length, r.result.day.kept];`);
    check('with the table, the rider in it, and two still to come', first[0] === 6 && first[1] === 1 && first[2] === null, JSON.stringify(first));
    /* the lists' own tabs come a moment after the page */
    await until("return Boolean(document.querySelector('.ride-done .ride-b-tabs'));", 3000);
    await sleep(300);
    const tall = await ev("return Math.round(document.querySelector('.ride-done').getBoundingClientRect().height);");
    /* and are seen to: over the line, in their own kit, nobody else on the hill */
    const seen = [];
    await until(`${R} return Boolean(r.calling);`, 15000);
    for (let i = 0; i < 40 && await ev(`${R} return Boolean(r.calling);`); i += 1) {
      seen.push(await ev(`${R} const c = r.calling; const b = r.bikes.bikes.filter((q) => q.mesh.visible); const p = b[0]; if (!c || !p) return null;
        const f = [r.cam[3] - r.cam[0], r.cam[5] - r.cam[2]]; const over = (p.x - c.eye[0]) * f[0] + (p.z - c.eye[2]) * f[1] > 0; return [b.length, p.label, p !== r.bikes.bikes[r.k], over, Math.round(c.t - c.at)];`));
      await sleep(120);
    }
    const got = seen.filter(Boolean);
    const next = await ev(`${R} return r.result.day.F.coming[0].name;`);
    check('the first of them is seen coming over the line, alone on the hill', got.length > 2 && got.every((q) => q[0] === 1 && q[2] && q[3] && q[1] === next) && got[0][4] < -300 && got[got.length - 1][4] > 0, JSON.stringify([next, got.length, got[0], got[got.length - 1]]));
    check('then both of them come down', await until(`${R} return Boolean(r.result.day.kept);`, 30000));
    const last = await ev(`${R} const D = r.result.day; const all = [...D.F.down, ...D.F.coming]; const own = 1 + all.filter((q) => q.ms < r.result.ms).length; return [own, D.kept.best, document.querySelector('.ride-done .gs-badge').textContent, document.querySelector('.ride-done .is-day').textContent, Math.round(document.querySelector('.ride-done').getBoundingClientRect().height)];`);
    check('and the page says how it ended', last[0] === last[1] && last[2] === `Place ${last[0]}` && /wins race day\. You were \d+\.\d\d s behind\./.test(last[3]), JSON.stringify(last));
    check('no taller at the end than at the start, and nothing off a phone', Math.abs(last[4] - tall) <= 2 && await out() === '0', `${tall} and ${last[4]}, ${await out()}`);
    /* THE STEPS: whoever ends it in the first three stands on them, and a
     * run after that has nothing of it left on the hill */
    const steps = await ev(`${R} const all = [...r.result.day.F.down].sort((a, b) => a.ms - b.ms).slice(0, 2).map((q) => ({ name: q.name })); all.splice(1, 0, { name: '', you: true });
      const ok = r.stepUp(all); await new Promise((q) => setTimeout(q, 1200)); const on = r.bikes.bikes.filter((q) => q.mesh.visible); const at = r.steps ? r.steps.at : [];
      const stands = on.map((b) => Math.min(...at.map((q) => Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z)))); let made = 0; let top = r.bikes.bikes[0].mesh; while (top.parent) top = top.parent; top.traverse((o) => { made += o.name === 'podium' ? 1 : 0; });
      const own = r.bikes.bikes[r.k]; return [ok, on.length, Math.max(...stands).toFixed(3), made, own.springs.park, Math.abs(own.y - at[1].y) < 0.001, new Set(on.map((b) => b.mesh.material.uuid)).size];`);
    check('the first three stand on the steps, each on their own with their own number, the rider second', steps[0] && steps[1] === 3 && steps[2] < 0.01 && steps[3] === 1 && steps[4] === 1 && steps[5] && steps[6] === 3, JSON.stringify(steps));
    check('Race again is another day', await ev(`${R} window.__F = r.day.F; return 1;`) === 1 && await press('Race again') && await ev(`${R} return r.state !== 'done' && r.hud.panel.hidden && r.day.F !== window.__F;`));
    const bare = await ev(`${R} let made = 0; let top = r.bikes.bikes[0].mesh; while (top.parent) top = top.parent; top.traverse((o) => { made += o.name === 'podium' ? 1 : 0; }); return [made, r.bikes.bikes.filter((q) => q.mesh.visible).length, r.bikes.springsOf(r.k).park, r.steps];`);
    check('with the steps gone and one rider on the hill', bare[0] === 0 && bare[1] === 1 && bare[2] === 0 && bare[3] === null, JSON.stringify(bare));
    await down(true);
    await until(`${R} return !r.hud.panel.hidden && Boolean(r.result.day.kept);`, 30000);
    const won = await ev("return [document.querySelector('.ride-done .gs-badge').textContent, document.querySelector('.ride-done .is-day').textContent, localStorage.getItem('webfpv.downhill.raceday.v1')];");
    check('quicker than all of them wins it', won[0] === 'You win!' && /^You win race day, \d+\.\d\d s clear of .+\. Number 1 is yours\.$/.test(won[1]) && /"won":1/.test(won[2]), JSON.stringify(won));
    const first3 = await ev(`${R} const b = r.bikes.bikes[r.k]; return [Boolean(r.steps), r.steps && Math.abs(b.y - r.steps.at[0].y) < 0.001 && Math.abs(b.x - r.steps.at[0].x) < 0.001];`);
    check('and the winner is on the top step', first3[0] && first3[1], JSON.stringify(first3));
    check('which fits as well', await out() === '0', await out());
    await ev(`${R} r.setUp(); return 1;`);
    const one = await ev(`${R} return [r.day, r.goal(), r.pose.cheer];`);
    check('the set up page remembers, the race day is over, and both hands are back on the bars', one[0] === null && /Race days won: 1\./.test(one[1]) && !one[2], JSON.stringify(one));
    await ev(`${R} r.setDown(); return 1;`);
    check('and a ride after it is against the clock again', await ev(`${R} r.paint(); return r.day === null && !/Hot seat/.test(r.hud.best.innerText);`));
    check('no page errors', pageErrors(page).length === 0, pageErrors(page).join(' | ').slice(0, 300));
  } finally {
    await page.close();
  }
}

/*
 * THE RIDE'S ROUGH EDGES: everything a player does to it that is not riding
 * down the hill. Storage full of rubbish, a pad with no mouse beside it, a
 * window that changes size, a setting changed half way, the same crash
 * twice, on and off the bike over and over, and a screen at any rate.
 */
async function sceneRideEdges() {
  console.log('rideedges: the ride, treated badly');
  const R = 'const r = window.__ride();';
  const page = await openPage({
    root: ROOT,
    width: 1280,
    height: 720,
    url: '/index.html?map=dhsteps&fly=1&unlock=1',
    seed: ["localStorage.setItem('webfpv.downhill.ride', '{\"mode\":7,\"cam\":[]}'); localStorage.setItem('webfpv.downhill.best2.dhsteps.assist', '{\"ms\":50000,\"splits\":[\"x\",null]}'); localStorage.setItem('webfpv.downhill.best2.dhsteps.manual', '{nonsense'); localStorage.setItem('webfpv.ride.ghost.v1.dhsteps.assist', '{\"ms\":50000,\"at\":[1,2]}');"],
  });
  const { ev, until } = asks(page);
  /* a whole run on the ride's own frames, `ms` of them each, the assisted
   * rider's pedal down */
  const run = (ms) => ev(`${R} r.restart(); r.held = false; const real = r.read; r.read = () => Object.assign(r.sticks, { pedal: 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false }); let n = 0; while (r.state !== 'done' && n < 90000) { r.frame(${ms}, null, false); n += 1; } r.read = real; r.held = true; return r.result ? r.result.ms : -1;`);
  try {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'dhsteps');", 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await ev("window.__ui.onRide('start'); return 1;");
    check('it opens on storage full of rubbish', await until('return Boolean(window.__ride())', 20000));
    check('and starts from nothing: assisted, no best, no ghost, and splits against bronze', await ev(`${R} return r.mode === 'assist' && r.camMode === 'chase' && !r.best && !r.bestGhost && !r.ghost && !r.prefs.ghost && r.versus.length === r.marks.length;`));
    /* THE START AND THE SPLITS, as at a race: four beeps and a long one while
     * somebody stands at the gate, none of them waited for, and a split in a
     * tag, green in front of what it is against and red behind */
    const race = await ev(`${R} const page = Boolean(r.sheet); r.setDown(); r.restart(); r.held = false; const real = r.read; const ear = r.sound; const heard = []; r.sound = { event: (k, h) => heard.push(k + (h || 0)), frame() {}, cheer() {} };
      let pedal = 0; r.read = () => Object.assign(r.sticks, { pedal, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false }); const tags = [];
      try { for (let i = 0; i < 380; i += 1) r.frame(16, null, false); const beeps = heard.join(' '); const stood = r.state; pedal = 1; for (let i = 0; i < 9000 && tags.length < 2 && r.state !== 'done'; i += 1) { const n = r.splits.length; if (n === 1 && tags.length === 1) r.clockMs = 90000; r.frame(16, null, false); if (r.splits.length > n) tags.push([...r.hud.split.classList].join(' ')); if (tags.length === 1 && r.splits.length === 1) r.clockMs = 90000; } return { beeps, stood, tags }; } finally { r.read = real; r.sound = ear; r.restart(); if (page) r.setUp(); }`);
    check('four beeps and a long one at the gate, and nobody is held by them', race.beeps === 'beep0 beep0 beep0 beep0 beep1' && race.stood === 'wait', JSON.stringify(race));
    check('and a split is a tag in green or in red', race.tags.length === 2 && /is-(up|down)/.test(race.tags[0]) && /is-down/.test(race.tags[1]) && /is-even/.test(race.tags[0]) && /is-odd/.test(race.tags[1]), JSON.stringify(race.tags));
    /* A HAND OUT TO THE TAPE: past three people who stand within reach the hand
     * on their side comes off the bars, each is a clap and said, the film has it
     * too, and the bike rides as it would have */
    const five = await ev(`${R} const page = Boolean(r.sheet); const real = r.read; const ear = r.sound; const all = r.five.hands; const go = (some) => {
        r.setDown(); r.restart(); r.held = false; const heard = []; r.sound = { event: (k) => heard.push(k), frame() {}, cheer() {} }; r.five.hands = [];
        let most = 0; let said = ''; let put = false;
        for (let i = 0; i < 700; i += 1) { r.frame(16, null, false); if (!put && some && r.state === 'run' && r.model.v > 5) { put = true; r.five.hands = [6, 8, 10].map((n) => ({ s: r.model.s + n, d: r.model.d - 1, y: r.course.surf(r.model.s + n) })); } if (Math.abs(r.pose.slap) > Math.abs(most)) most = r.pose.slap; if (/five/i.test(r.flash)) said = r.flash; }
        return { claps: heard.filter((k) => k === 'five').length, most, said, film: r.take.some((f) => f.slap < -0.5), mud: r.take[0].mud < 0.15 && r.take[r.take.length - 1].mud > r.take[0].mud, end: [r.model.s, r.model.d, r.model.v].join(' ') }; };
      r.read = () => Object.assign(r.sticks, { pedal: r.model.v < 7 ? 1 : 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false });
      try { const a = go(true); const b = go(false); return { ...a, same: a.end === b.end, none: b.claps + Math.abs(b.most) }; } finally { r.read = real; r.sound = ear; r.five.hands = all; r.restart(); if (page) r.setUp(); }`);
    check('and the kit is clean at the gate and gathers mud from there, in the film too', five.mud, JSON.stringify(five.mud));
    check('a hand goes out to people at the tape, once for each, it is in the film, and the bike rides the same', five.claps === 3 && five.most < -0.9 && five.said && five.film && five.same && five.none === 0, JSON.stringify(five));
    await ev('window.__ride().setDown(); return 1;');

    /* A SCREEN AT ANY RATE rides the same run. */
    const rates = [];
    for (const ms of [6.94, 16.67, 33.4]) {
      rates.push(await run(ms));
    }
    check('the same run at 144, 60 and 30 frames a second is the same time', rates[0] > 20000 && Math.max(...rates) - Math.min(...rates) <= 40, rates.join(' '));

    /* THE RESULTS WITH NO MOUSE, on a radio: its roll picks, its pitch is the
     * pedal and presses. It is in a socket as well as in the ride's hands,
     * since the light is walked by what the shell reads of it. */
    await ev("window.__radio = { index: 0, id: 'Selftest radio (Vendor: 1209 Product: 4f54)', connected: true, mapping: '', timestamp: 1, axes: [0, 0, -1, 0, 0, 0], buttons: Array.from({ length: 8 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [window.__radio]; return 1;");
    await sleep(500);
    await ev(`${R} window.__real = r.read; window.__st = { pedal: 0, brake: 0, steer: 0 }; r.read = () => { r.keyHands = false; const q = window.__st; return window.__real.call(r, { pitch: q.brake - q.pedal, roll: q.steer, yaw: 0, throttle: 0 }); }; return 1;`);
    /* `till` is what a press held long enough does: the ride counts its own
     * clock, and on a crowded machine 900 ms of ours is not enough of it */
    const hold = async (o, till = '') => {
      const axes = (q) => `const G = window.__radio; G.axes[0] = ${q.steer || 0}; G.axes[1] = ${(q.pedal || 0) - (q.brake || 0)}; G.timestamp += 1;`;
      await ev(`Object.assign(window.__st, ${JSON.stringify(o)}); ${axes(o)} return 1;`);
      if (till) {
        await until(till, 6000);
      }
      await sleep(o.pedal && !till ? 900 : 260);
      await ev(`Object.assign(window.__st, { pedal: 0, brake: 0, steer: 0 }); ${axes({})} return 1;`);
      await sleep(260);
    };
    const pick = () => ev("const b = document.querySelector('.ride-done .gs-acts .is-pick'); return b ? b.textContent : '';");
    /* the pedal that ran the course is still forward when the page comes up:
     * held on, it must press nothing until it has been let go of */
    await ev(`Object.assign(window.__st, { pedal: 1 }); window.__radio.axes[1] = 1; window.__radio.timestamp += 1; ${R} r.showPanel(); return 1;`);
    await sleep(1400);
    check('a pedal held over the line leaves the results up', await ev(`${R} return !r.hud.panel.hidden && r.state === 'done' && Boolean(r.edit);`));
    await ev("Object.assign(window.__st, { pedal: 0 }); window.__radio.axes[1] = 0; window.__radio.timestamp += 1; return 1;");
    await sleep(300);
    /* W is what a rider crossing the line is holding: it moves the mark and
     * never throws the results away */
    const tap = (key, code, n) => ev(`for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { key: '${key}', code: '${code}', keyCode: ${n}, bubbles: true })); return 1;`);
    await tap('w', 'KeyW', 87);
    await sleep(500);
    check('W on the results leaves them up', await ev(`${R} return !r.hud.panel.hidden && r.state === 'done' && Boolean(r.edit);`));
    /* the mark is put on by the page's own next picture, which on a crowded
     * machine is not there yet when half a second is up */
    await until("return Boolean(document.querySelector('.ride-done .gs-acts .is-pick'));", 6000);
    const from = await pick();
    await tap('ArrowDown', 'ArrowDown', 40);
    const next = await pick();
    await tap('ArrowUp', 'ArrowUp', 38);
    check('Down is the next one along and Up is back', next !== from && await pick() === from, `${from}, ${next}, ${await pick()}`);
    for (let k = 0; k < 4 && await pick() !== 'Ride again'; k += 1) {
      await tap('ArrowDown', 'ArrowDown', 40);
    }
    check('and Ride again is one of them', await pick() === 'Ride again', await pick());
    /* the shared page's order: Ride again, Film it, Set up, the film */
    for (let k = 0; k < 9 && await pick() !== 'Watch your film'; k += 1) {
      await hold({ steer: 1 });
    }
    check('the bars over again and again come to the film', await pick() === 'Watch your film', await pick());
    await hold({ pedal: 1 }, `${R} return Boolean(r.screen);`);
    check('and the pedal opens it', await until(`${R} return Boolean(r.screen);`, 5000));
    await sleep(300);
    await hold({ brake: 1 });
    check('the brake is back out of it', await until(`${R} return !r.screen && !r.hud.panel.hidden;`, 5000));
    for (let k = 0; k < 14 && await pick() !== 'Set up'; k += 1) {
      await hold({ steer: k < 2 ? -1 : 1 });
    }
    check('and the bars come to Set up', await pick() === 'Set up', await pick());
    await hold({ pedal: 1 }, 'const q = window.__ride(); return Boolean(q && q.sheet);');
    check('which is the set up page', await until(`${R} return Boolean(r.sheet) && r.state === 'wait';`, 5000), await ev(`${R} return r.mode + ' ' + r.state;`));
    await ev(`${R} r.setDown(); r.read = window.__real; return 1;`);

    /* THE HELMET STAYS OVER THE TRAIL: the inside of every corner held, and
     * the eye never past the edge of it. */
    const eye = await ev(`${R} r.takeMode('assist'); r.restart(); r.held = false; r.camMode = 'helmet'; const m = r.model; m.reset(30); m.v = 8; r.state = 'run';
      let worst = -9; let n = 0;
      for (let i = 0; i < 3000 && m.s < r.course.finishS - 40; i += 1) {
        let near = 0;
        for (const l of r.course.legs) { if (l.turn && l.s0 < m.s + m.v * 0.5 && l.s1 > m.s) { near = Math.sign(l.turn); break; } }
        const st = { pedal: 1, brake: 0, steer: near * 0.9, whip: 0, flip: 0, hop: false, keys: true };
        for (let k = 0; k < 8; k += 1) m.step(st);
        m.pose(r.pose, 0); r.place(0); r.helmet(33, false);
        if (m.down > 0 || !near) continue;
        const p = r.pose; const d = m.d + (r.cam[0] - p.x) * p.hz - (r.cam[2] - p.z) * p.hx;
        worst = Math.max(worst, Math.abs(d) - m.halfAt(m.s, r.course.legs.find((l) => m.s < l.s1))); n += 1;
      }
      r.restart(); return [worst, n];`);
    check('the helmet never looks from past the edge of the trail', eye[1] > 200 && eye[0] < -0.1, eye.map((q) => q.toFixed(2)).join(' '));
    /* and out wide into the narrow alley it comes over with the bike, not back
     * to it in one picture (2026-12-25: 0.90 of a metre at 60 a second) */
    const slid = await ev(`${R} r.takeMode('assist'); r.restart(); r.held = false; r.camMode = 'helmet'; const m = r.model; const real = r.read; r.read = () => Object.assign(r.sticks, { pedal: 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false });
      const out = [];
      try { for (const side of [1, -1]) { m.reset(296); m.v = 9; r.state = 'run'; r.runMs = 1000; let was = null; let most = 0; let n = 0;
        for (let i = 0; i < 200 && m.s < 316; i += 1) {
          if (m.s < 309.6) { m.d = side * 2.3; }
          r.frame(1000 / 60, null, false); const p = r.pose; const d = (r.cam[0] - p.x) * p.hz - (r.cam[2] - p.z) * p.hx;
          if (was !== null && m.s > 304) { most = Math.max(most, Math.abs(d - was)); n += 1; } was = d;
        } out.push(+most.toFixed(3), n); } } finally { r.read = real; r.restart(); }
      return out;`);
    check('nor does it jump back over the bike where a street narrows', slid[1] > 20 && slid[3] > 20 && slid[0] < 0.3 && slid[2] < 0.3, slid.join(' '));

    /* A PAD: the triggers, the stick, the shoulder and a held Y. */
    await ev("window.__pad = { id: 'Xbox Wireless Controller', connected: true, mapping: 'standard', index: 0, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad]; return 1;");
    const btn = (i, v) => ev(`const b = window.__pad.buttons[${i}]; b.pressed = ${v > 0.5}; b.value = ${v}; window.__pad.timestamp += 1; return 1;`);
    await ev(`${R} r.keyHands = false; return 1;`);
    await sleep(300);
    await btn(7, 1);
    check('the right trigger pedals off the gate', await until(`${R} return r.state === 'run' && r.sticks.pedal === 1;`, 8000), await ev(`${R} return r.state + JSON.stringify(r.sticks);`));
    await ev('window.__pad.axes[0] = 0.5; return 1;');
    check('the left stick steers, softer round the middle', await until(`${R} return r.sticks.steer > 0.2 && r.sticks.steer < 0.5;`, 3000), String(await ev(`${R} return r.sticks.steer;`)));
    await ev('window.__pad.axes[0] = 0; return 1;');
    await btn(7, 0);
    await btn(6, 0.6);
    check('the left trigger brakes as hard as it is pulled', await until(`${R} return r.sticks.brake > 0.4 && r.sticks.brake < 0.8 && !r.sticks.pedal;`, 3000), String(await ev(`${R} return r.sticks.brake;`)));
    await btn(6, 0);
    const press1 = async (i) => {
      await btn(i, 1);
      await sleep(160);
      await btn(i, 0);
      await sleep(160);
    };
    const camWas = await ev(`${R} return r.camMode;`);
    /* held until it is seen: this machine can take longer over one frame than
     * a finger does over a button */
    const shoulder = async (want) => {
      await btn(5, 1);
      const seen = await until(`${R} return (r.camMode === '${camWas}') === ${want};`, 4000);
      await btn(5, 0);
      await sleep(400);
      return seen;
    };
    check('the right shoulder is the camera', await shoulder(false));
    await shoulder(true);
    await btn(3, 1);
    check('and Y held is the top of the hill', await until(`${R} return r.state === 'wait';`, 4000));
    await btn(3, 0);
    /* the set up page on the pad alone */
    await ev(`${R} r.setUp(); return 1;`);
    await sleep(400);
    const padKit = await ev(`${R} return r.prefs.kit;`);
    for (let i = 0; i < 9 && !(await ev(`${R} return r.sheet.at === 1;`)); i += 1) {
      await press1(12);
    }
    await press1(15);
    check('a pad changes the kit', await ev(`${R} return r.prefs.kit !== ${padKit};`));
    for (let i = 0; i < 9 && !(await ev(`${R} return r.sheet.at === r.sheet.s.rows.length;`)); i += 1) {
      await press1(13);
    }
    await press1(0);
    check('and A on Ride is at the gate', await until(`${R} return !r.sheet && r.state === 'wait';`, 4000));
    await ev("navigator.getGamepads = () => []; return 1;");
    /* a pad pulled out pauses a run half a second on, as it should
     * (BodyHands.pulled), and has its own check: put down here, not pulled,
     * or that pause lies over the results below on a busy machine */
    await ev(`${R} r.hands.had = false; r.setMode('assist'); return 1;`);

    /* THE RESULTS BY THE KEYBOARD: Enter on a button is that button. */
    await run(33);
    await until(`${R} return !r.hud.panel.hidden;`, 5000);
    /* past the quiet moment a page that comes up under a hand has
     * (QUIET_MS, src/ui/padkeys.js) */
    await sleep(400);
    await ev("[...document.querySelectorAll('.ride-done .gs-acts button')].find((b) => b.textContent === 'Watch your film').focus(); return 1;");
    await page.tap('Enter');
    check('Enter on Watch your film watches it, and does not ride again', await until(`${R} return Boolean(r.screen);`, 5000), await ev(`${R} return r.state;`));
    await page.tap('Escape');
    await until(`${R} return !r.screen && !r.hud.panel.hidden;`, 5000);
    await ev('if (document.activeElement) document.activeElement.blur(); return 1;');
    await page.tap('Enter');
    check('and Enter on nothing is another run', await until(`${R} return r.state === 'wait' && r.hud.panel.hidden;`, 5000));

    /* THE SAME PLACE TWICE says what to try. */
    const crash = () => ev(`${R} r.held = false; r.state = 'run'; r.model.reset(60); r.model.v = 9; r.model.crash('Off the line'); r.happen('crash'); r.model.event = ''; const a = r.flash; r.model.down = 1; const real = r.read; r.read = () => Object.assign(r.sticks, { pedal: 0, brake: 0, steer: 0, hop: false, flip: 0 }); r.frame(20, null, false); r.read = real; return a + ' / ' + r.flash;`);
    await ev(`${R} r.prefs.taught = 0; return 1;`);
    const early = await crash();
    check('the first times down, the first crash says what to try', /Brake sooner/.test(early), early);
    await ev(`${R} r.restart(); r.prefs.taught = 9; return 1;`);
    const first = await crash();
    const second = await crash();
    check('later on, a second crash in the same place says what to try', !/Brake/.test(first) && /Brake sooner/.test(second), `${first} then ${second}`);
    await ev(`${R} r.restart(); return 1;`);
    check('and another run forgets it', !/Brake/.test(await crash()));

    /* OFF THE BIKE: no distance is counted while a rider is down, and what
     * moved their body went by the distance, so they froze sat on it. */
    const steps = "const pn = performance.now; let ck = pn.call(performance); performance.now = () => ck; const real = r.read; r.read = () => Object.assign(r.sticks, { pedal: 0, brake: 0, steer: 0, hop: false, flip: 0 }); const go = (n) => { for (let i = 0; i < n; i += 1) { ck += 16; r.frame(16, null, false); } };";
    /* THE WAY OUT OF A CORNER IS IN THE PICTURE: from straight behind them it
     * was a rider's back, and the trail went out of the side of it */
    const way = await ev(`${R} ${steps} const { pointAt } = await import('/src/maps/downhill/course.js'); const wasCam = r.camMode; const q = {}; let worst = 0, n = 0, out = 0, last = null, spin = 0;
      try { r.restart(); r.camMode = 'chase'; r.held = false; r.state = 'run'; r.model.v = 8; r.read = () => Object.assign(r.sticks, { pedal: 1, brake: 0, steer: 0, hop: false, flip: 0 }); go(30);
        while (r.model.s < r.course.finishS - 20 && n < 9000) { go(1); n += 1; if (r.model.air || r.model.down > 0) { last = null; continue; }
          const c = r.cam; pointAt(r.course, r.model.s + 9, q); const dx = c[3] - c[0], dz = c[5] - c[2]; const a = Math.abs(Math.atan2(dx * (q.z - c[2]) - dz * (q.x - c[0]), dx * (q.x - c[0]) + dz * (q.z - c[2]))) * 57.3;
          worst = Math.max(worst, a); out += a > 20 ? 1 : 0; const h = Math.atan2(dz, dx); if (last !== null) spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(h - last), Math.cos(h - last))) * 57.3); last = h; }
        return { n, worst: Math.round(worst), out: out / n, spin: +spin.toFixed(1) }; } finally { performance.now = pn; r.read = real; r.camMode = wasCam; r.restart(); }`);
    check('from behind, the way out of every corner is in the picture, and the lens is never thrown round to it', way.n > 1500 && way.worst < 25 && way.out < 0.01 && way.spin < 5, JSON.stringify(way));
    const off = await ev(`${R} ${steps} try { r.restart(); r.held = false; r.state = 'run'; r.model.reset(60); r.model.v = 9; go(4); r.model.psi = 0.6; r.model.crash('Off the line'); go(75); const T = r.bikes.fallen(r.k), m = T.middle(), n = T.now, far = (i, j) => Math.hypot(n[i * 3] - n[j * 3], n[i * 3 + 1] - n[j * 3 + 1], n[i * 3 + 2] - n[j * 3 + 2]); return [r.model.down > 0, Math.hypot(m[0] - T.bike[12], m[2] - T.bike[14]), Math.min(far(7, 15), far(8, 16)), Math.hypot(...[0, 1, 2].map((k) => r.cam[k] - m[k]))]; } finally { performance.now = pn; r.read = real; }`);
    check('a rider who crashes comes off the bike', off[0] && off[1] > 0.4 && off[2] > 0.3 && off[3] < 7, off.map((v) => (v === true ? 'down' : (+v).toFixed(2))).join(' '));
    /* AND THEY ARE SEEN TO LIE THERE. On a real PC they were a smudge a
     * sixtieth of the picture wide and then, in one cut, back at speed: the
     * lens comes in as they come to rest, and ink goes over the picture before
     * the bike is put back, with the model's own time for it no longer. (The
     * ink of the fall before this one runs by the real clock, and on a slow
     * machine it is still going.) */
    const lie = await ev(`${R} ${steps} try { r.restart(); r.held = false; r.state = 'run'; r.model.reset(60); r.model.v = 9; go(4); r.model.psi = 0.6; r.model.crash('Off the line'); const W = r.hud.wipe; W.getAnimations().forEach((q) => q.cancel()); let tall = 99, ink = 0, n = 0, early = 0; while (r.model.down > 0 && n < 400) { go(1); n += 1; const T = r.bikes.fallen(r.k); if (T) { const m = T.middle(); tall = 2 * Math.hypot(...[0, 1, 2].map((k) => r.cam[k] - m[k])) * Math.tan(r.fov * Math.PI / 360); } if (W.getAnimations().length && !ink) { ink = r.model.down; } } const most = r.model.fell1.ms; go(1); return [tall, ink, n * 16, most, r.wiped, W.getAnimations().length]; } finally { performance.now = pn; r.read = real; }`);
    check('the lens comes in on a rider who is down', lie[0] > 1.6 && lie[0] < 2.9, `${lie[0].toFixed(2)} m of hill from top to bottom of the picture`);
    check('and a sweep of ink covers putting them back on the bike, and costs them no time', lie[1] > 0 && lie[1] < 180 && lie[2] < lie[3] + 34 && !lie[4], JSON.stringify(lie));
    /* A WHIP, thrown off the first lips as a hand throws one: its words in the
     * very frame the wheels are down, and from the helmet no leg beside the
     * eye while the bike lies over. */
    const flick = await ev(`${R} ${steps} const was = r.camMode; try { const { riderSticks } = await import('/src/game/ridemodel.js'); r.restart(); r.held = false; r.state = 'run'; r.camMode = 'helmet'; let left = 0; r.read = () => { const st = r.sticks, m = r.model; riderSticks(m, 0.8, st); const next = m.lips.find((l) => l.s > m.s); if (!m.air && next && (next.s - m.s) / Math.max(3, m.v) < 0.34) { st.steer = 1; st.whip = 0; left = 1; } else if (m.air && left) { st.steer = 0; st.whip = m.airLeft() > 0.4 ? 1 : 0; } else { left = 0; } return st; };
      const M = r.bikes.bikes[r.k].mesh; let air = false, over = 0, bare = 0, said = '', late = -1; for (let i = 0; i < 60 * 45 && late < 0; i += 1) { go(1); const m = r.model; if (m.air && Math.abs(r.pose.lay) > 0.5) { over += 1; bare += M.flung ? 1 : 0; } if (air && !m.air && m.whipPeak > 0.6) { for (late = 0; late < 90 && !/Whip/.test(r.hud.flash.textContent); late += 1) go(1); said = r.hud.flash.textContent; } air = Boolean(m.air); }
      go(60); return { over, bare, said, late, after: M.flung }; } finally { performance.now = pn; r.read = real; r.camMode = was; }`);
    check('a whip is told of in the frame it is landed', flick.late === 0, JSON.stringify(flick));
    check('and from the helmet it has no leg across the picture, and has it back on the ground', flick.over > 5 && flick.bare === flick.over && !flick.after, JSON.stringify(flick));
    /* THE SLEEVES, from the helmet at every lean: an arm that passes nearer
     * the eye than this is cut open by the lens. A frame at the gate first,
     * or the springs go on from the crash above, at the same spot. */
    const arm = await ev(`${R} ${steps} const was = r.camMode; const pose = r.model.pose; try { const { jointNow } = await import('/src/maps/downhill/rig.js'); r.restart(); r.held = false; r.state = 'run'; go(1); r.model.reset(60); r.model.v = 9; r.camMode = 'helmet'; let worst = 9; let where = 0; let tip = 0; let high = 0; let mid = 0;
      for (const lean of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9]) { r.model.pose = function (o, l) { const q = pose.call(this, o, l); q.roll = lean; return q; }; r.model.reset(60); r.model.v = 9; r.look.ready = false; go(12); tip = Math.max(tip, Math.abs(r.look.roll) * 57.3);
        const m = r.bikes.bikes[r.k].mesh.matrix.clone().invert(); const e = r.v3.set(r.cam[0], r.cam[1], r.cam[2]).applyMatrix4(m).toArray();
        for (const side of ['R', 'L']) { const p = [...jointNow('upper' + side)]; const q = [...jointNow('fore' + side)]; const d = q.map((v, i) => v - p[i]); const u = Math.max(0, Math.min(1, d.reduce((t, v, i) => t + v * (e[i] - p[i]), 0) / d.reduce((t, v) => t + v * v, 0))); const n = Math.hypot(...p.map((v, i) => v + d[i] * u - e[i])); if (n < worst) { worst = n; where = lean; }
          /* how far up the picture the hand is, of its height */
          const h = r.v3.fromArray(jointNow('hand' + side)).applyMatrix4(r.bikes.bikes[r.k].mesh.matrix); h.x -= r.cam[0]; h.y -= r.cam[1]; h.z -= r.cam[2]; h.applyQuaternion(r.quat.clone().invert()); const up = 0.5 + h.y / -h.z / Math.tan((r.fov * Math.PI) / 360) / 2; high = Math.max(high, up); if (Math.abs(lean) < 0.61) mid = Math.max(mid, up); } }
      return [worst, where, tip, mid, high]; } finally { performance.now = pn; r.read = real; r.model.pose = pose; r.camMode = was; }`);
    check('no sleeve comes through the lens at any lean', arm[0] > 0.24, `${arm[0].toFixed(3)} at a lean of ${arm[1]}`);
    check('and no arm goes up over the trail ahead: both hands in the lower half of the picture at any lean there is', arm[3] < 0.35 && arm[4] < 0.45, `${(arm[3] * 100).toFixed(0)} in a hundred up it, ${(arm[4] * 100).toFixed(0)} on the ground`);
    check('and the head stays nearly level at all of them', arm[2] > 1 && arm[2] < 10, `the horizon tips ${arm[2].toFixed(1)} degrees at the most`);
    /* A car comes and goes while its map stays: its paint is lit when it
     * comes, and let go of when it is thrown away, or every one is kept until
     * the map goes. */
    const paint = await ev(`const THREE = await import('three'); const { lightOf } = await import('/src/maps/downhill/light.js');
      const scene = new THREE.Scene(); const sun = new THREE.DirectionalLight(); sun.position.set(40, 60, 20); scene.add(sun);
      const light = lightOf({ scene }, { domElement: document.createElement('canvas'), capabilities: { isWebGL2: true } }, { tier: 'medium', shadows: false, points: [], low: 0, high: 40, mist: 0.2 });
      const m = new THREE.MeshToonMaterial(); const car = new THREE.Group(); car.add(new THREE.Mesh(new THREE.BufferGeometry(), m));
      const was = []; const now = () => was.push(m.customProgramCacheKey().includes('dhLight') ? 'lit' : 'plain');
      light.wear(car, 0.5); now(); m.dispose(); now(); light.wear(car, 0.5); now(); light.dispose(); now(); return was.join();`);
    check('paint that is thrown away is let go of by the light, and can be lit again', paint === 'lit,plain,lit,plain', paint);

    /* AN EVENING ON THE HILL does not fill the tab. */
    const kept = await ev(`${R} r.restart(); r.state = 'run'; r.runMs = 0; for (let i = 0; i < 240 * 60 * 25; i += 1) { r.runMs += 1000 / 240; r.record(); } return [r.take.length, r.take[r.take.length - 1].t - r.runMs, r.take[0].t];`);
    check('twenty five minutes at it is still a few thousand moments, the first and the last among them', kept[0] <= 9000 && Math.abs(kept[1]) < 600 && kept[2] < 50, JSON.stringify(kept));

    /* THE CUT, with a friend filming all the way down: no frame lost to it. */
    const cut = await ev(`${R} r.restart(); r.held = false; r.filmers.set(9, { id: 9, name: 'Moss', bot: false, x: 0, y: 0, z: 0, q: { x: 0, y: 0, z: 0, w: 1, copy() {} }, at: 1e15 }); r.shot = (p) => ({ id: 9, name: 'Moss', bot: false, x: p.x + 4, y: p.y + 3, z: p.z + 2, q: [0, 0, 0, 1] }); const real = r.read; r.read = () => Object.assign(r.sticks, { pedal: 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false }); let n = 0; let worst = 0; while (r.state !== 'done' && n < 9000) { const t = performance.now(); r.frame(16.67, null, false); worst = Math.max(worst, performance.now() - t); n += 1; } r.read = real; r.held = true; delete r.shot; r.filmers.clear(); return [worst, r.edit.by.size];`);
    check('cutting a run a friend filmed is no hitch', cut[1] === 1 && cut[0] < 50, `${cut[0].toFixed(1)} ms at worst`);

    /* A WINDOW THAT CHANGES, and a tab put away. */
    for (const [w, h] of [[640, 360], [2560, 1080], [500, 900], [1280, 720]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await sleep(350);
      /* (once it is laid out for it, which on a crowded machine is some frames after) */
      await until(`${R} const b = r.hud.panel.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.right <= innerWidth;`, 4000);
      const fit = await ev(`${R} const b = r.hud.panel.getBoundingClientRect(); return { fit: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, b: [b.left, b.top, b.right, b.bottom].map(Math.round) };`);
      check(`the results fit a window ${w} by ${h}`, fit.fit, JSON.stringify(fit.b));
    }

    /* A SETTING CHANGED HALF WAY: the hill is built again, the rider stays. */
    await ev(`${R} r.restart(); return 1;`);
    await ev("window.__was = window.__ride(); window.__ui.act('pause'); window.__ui.show('paused'); const s = window.__ui.settings; s.graphicsAuto = false; s.graphics = s.graphics === 'low' ? 'medium' : 'low'; window.__ui.onSettings(s); return 1;");
    await until("const m = window.__map(); return m && m.ready && window.__ride() !== window.__was;", 150000);
    await sleep(1500);
    await ev("window.__ui.act('resume'); return 1;");
    check('a graphics setting changed on pause leaves the rider on the bike', await until(`${R} return Boolean(r && r !== window.__was && r.state === 'wait' && !r.sheet && document.body.classList.contains('is-riding'));`, 30000), await ev("return JSON.stringify({ screen: window.__ui.screen, ride: Boolean(window.__ride()), ask: window.__ui.rideAsk })"));

    /* ON AND OFF, over and over. */
    const onOff = async (times) => {
      for (let i = 0; i < times; i += 1) {
        await ev("window.__ui.onRide('stop'); return 1;");
        await until('return window.__ride() === null', 5000);
        await ev("window.__ui.onRide('start'); return 1;");
        await until('return Boolean(window.__ride())', 10000);
        await sleep(200);
        await ev('window.__ride().setDown(); return 1;');
        await sleep(100);
      }
      return ev("return { ...window.__gpuMemory(), dom: document.querySelectorAll('.ride-hud').length, nodes: document.querySelectorAll('*').length };");
    };
    const a = await onOff(2);
    const b = await onOff(6);
    check('on and off the bike leaves nothing behind', a.geometries === b.geometries && a.textures === b.textures && a.programs === b.programs && b.dom === 1 && b.nodes <= a.nodes + 2, `${JSON.stringify(a)} then ${JSON.stringify(b)}`);
    /* OFF TO ANOTHER MAP: the hill's low sun stays on the hill. The paints
     * are shared by every map in the page, and it was left on them once. */
    await ev("window.__ui.onRide('stop'); window.__ui.act('pause'); window.__ui.show('paused'); const s = window.__ui.settings; s.map = 'drift'; window.__ui.onSettings(s); return 1;");
    check('another map is up after it', await until("const m = window.__map(); return m && m.ready && m.id === 'drift';", 150000));
    const left = await ev("const bad = new Set(); let n = 0; window.__mapScene().traverse((o) => { for (const m of [].concat(o.material || [])) { n += 1; if (/dhLight|dhSkin/.test(String(m.customProgramCacheKey()))) bad.add(m.name || m.type); } }); return [n, [...bad]];");
    check('with none of the hill\'s light on its paint', left[0] > 5 && left[1].length === 0, `${left[1].length} of ${left[0]} ${left[1].slice(0, 5)}`);
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * NOTHING IS LOADED IN THE MIDDLE OF A RUN. Every buffer, texture and program
 * is made under the loading screen or behind the page before the ride, because
 * one made on the way into a corner is a frame that comes late. Every call that
 * makes one is counted at the GL itself, from the press of Ride (the bars' own
 * program was linked there once), down the whole hill, over the line into the edit,
 * and through the start of a second run, with the ghost of the first in it.
 * The third hill starts above its trees, so what draws a wood's shadow is first
 * wanted on the way down.
 */
async function sceneRideLoads() {
  for (const [map, gfx] of [['dhsteps', 'high'], ['dhridge', 'low'], ['dhkaiser', 'low'], ['dhedel', 'high']]) {
    console.log(`rideloads: ${map} on ${gfx}`);
    const page = await openPage({
      root: ROOT,
      width: 320,
      height: 180,
      url: `/index.html?map=${map}&fly=1&unlock=1`,
      /* the ridge is the Steam edition's */
      seed: [...(map === 'dhsteps' ? [] : [STEAM_SEED]), `localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: '${gfx}', graphicsAuto: false }));
        window.__linked = [];
        window.__made = [];
        for (const k of ['linkProgram', 'texImage2D', 'texStorage2D', 'texImage3D', 'texStorage3D', 'bufferData']) {
          const real = WebGL2RenderingContext.prototype[k];
          WebGL2RenderingContext.prototype[k] = function (...a) {
            window.__made.push(k + ' ' + (window.__ride && window.__ride() ? window.__ride().state + ' ' + window.__ride().model.s.toFixed(0) : ''));
            if (k === 'linkProgram') window.__linked.push([this, a[0]]);
            return real.apply(this, a);
          };
        }`],
    });
    const { ev, until } = asks(page);
    const R = 'const r = window.__ride();';
    try {
      await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight' && getComputedStyle(document.getElementById('loading')).display === 'none'", 60000);
      check('it is drawn at the graphics asked for', await ev(`return window.__map().graphics === '${gfx}' || window.__ui.settings.graphics === '${gfx}';`));
      /* the dome is drawn last of all that is behind, and went over the heaped
       * clouds, which leave no depth: no hill had one to be seen */
      const sky = await ev(`let dome = null; let heaps = null; window.__mapScene().traverse((o) => { if (o.name === 'comicCumulus') heaps = o; else if (o.material && o.material.uniforms && o.material.uniforms.uTop) dome = o; }); return Boolean(dome && heaps && heaps.visible && heaps.parent.visible) && [dome.renderOrder, heaps.renderOrder];`);
      check('its clouds are drawn after its sky', Boolean(sky) && sky[1] > sky[0], JSON.stringify(sky));
      /* the holes in a wood's shadow go in after the trees and before the
       * rest of what casts, or they are cut out of a rider's shadow too */
      const casts = await ev(`const l = []; window.__mapScene().traverse((o) => { if (o.isMesh && o.castShadow) l.push(o.name); }); const at = l.indexOf('sun flecks boards'); return { at, trees: l.lastIndexOf('tree shades boards'), all: l.length };`);
      check(gfx === 'low' ? 'Low has no such holes to draw' : 'the sun through the trees is put in straight after them', gfx === 'low' ? casts.at < 0 : (casts.trees < 0 ? casts.at < 0 : casts.at === casts.trees + 1 && casts.trees < casts.all - 2), JSON.stringify(casts));
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 20000);
      await sleep(2500);
      /* the page before the ride, a kit picked on it, and the gate */
      await ev(`${R} r.sheet.turn(r.sheet.s.rows.findIndex((q) => q.name !== 'Track' && q.turn), 1); return 1;`);
      await sleep(600);
      /* who runs beside a rider is found and drawn a millisecond a frame while
       * they stand, and a machine that is busy with two other pages has few
       * frames. (Whoever goes sooner has the rest made at the gate, and nobody
       * runs before they are.) */
      await until(`${R} return !r.dh.runner || r.dh.runner.stats().ready;`, 60000).catch(() => {});
      check('and there was plenty to make', await ev('return window.__made.length > 100;'), String(await ev('return window.__made.length;')));
      await ev(`${R} window.__made.length = 0; r.setDown(); return 1;`);
      await sleep(1500);
      const gate = await ev('return window.__made;');
      check('nothing is made at the press of Ride', gate.length === 0, `${gate.length} ${gate.slice(0, 6).join(', ')}`);
      /* the ride two dozen steps to a drawn frame, so the hill goes by in a
       * minute of a slow machine */
      await ev(`${R} window.__made.length = 0; r.held = false; r.read = () => Object.assign(r.sticks, { pedal: r.edit ? 0 : 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false }); const f = r.frame.bind(r); r.frame = (dt, ch, p) => { for (let i = 0; i < 24; i += 1) f(16.67, ch, false); }; return 1;`);
      check('down the whole hill', await until(`${R} return r.state === 'done';`, 240000));
      /* and the film of it has the rider in it: past the hill, the walls and
       * the heads, and a tenth of the picture tall at the least. A lens in the
       * middle of a hundred metres had a quarter of a run without */
      const film = await ev(`${R} const end = r.edit.end - 300; r.edit.t = 0; r.edit.i = 0; r.edit.shot = -1; const H = r.dh.heads; let n = 0; let good = 0;
        while (r.edit.t < end) {
          r.frame(16.67, null, false); n += 1; const p = r.pose; const c = r.cam.slice(0, 3); const y = p.y + 0.95; const [dx, dy, dz] = [p.x - c[0], y - c[1], p.z - c[2]]; const far = Math.hypot(dx, dy, dz); const l2 = dx * dx + dz * dz || 1;
          const head = H.some((q) => { const u = ((q.x - c[0]) * dx + (q.z - c[2]) * dz) / l2; if (u < 0 || u > 0.97 || Math.hypot(c[0] + dx * u - q.x, c[2] + dz * u - q.z) > 0.3) return false; const h = c[1] + dy * u - q.y; return h > 0 && h < 1.8; });
          if (!head && 1.8 / (2 * far * Math.tan(r.fov / 114.6)) > 0.1 && r.env.clear(c, [p.x, y, p.z], true)) good += 1;
        }
        return Math.round((1000 * good) / n) / 10;`);
      check('the film of it has the rider in it, to be seen, for 95 in a hundred of it', film >= 95, `${film}`);
      /* the big jumps are let run slowly in the middle and land at the speed
       * they were ridden at, one lens has each, and nothing else is slow */
      const big = await ev(`${R} const e = r.edit; const one = () => Object.getPrototypeOf(r).frame.call(r, 16.67, null, false); const out = []; const over = []; let last = 1;
        for (const q of e.big) {
          e.t = q.t0 - 200; e.i = 0; e.shot = -1; r.camPos = null; const lens = new Set(); let least = 1; let n = 0;
          while (e.t < q.t1 - 1 && n < 900) { one(); n += 1; if (e.t > q.t0) lens.add(e.shot); least = Math.min(least, r.dh.time.pace); }
          for (let i = 0; i < 4; i += 1) one();
          last = r.dh.time.pace; out.push([lens.size, Math.round(least * 100), n * 16.67 > (q.t1 - q.t0) * 1.4 ? 1 : 0, last]);
        }
        for (let t = 0; t < e.end; t += 50) if (r.pace(t) < 1 && ![...e.big, e.glory || {}].some((q) => t > q.t0 && t < q.t1)) over.push(t);
        e.t = e.end; return { out, over: over.length };`);
      check('its big jumps run slowly, three at most, each by one lens, and it lands at full speed', big.out.length <= 3 && big.over === 0 && big.out.every(([n, least, long, last]) => n === 1 && least >= 30 && least <= 45 && long && last === 1), JSON.stringify(big));
      /* and the bike with them: a lens stood low behind a banner filmed a
       * helmet going along the top of it, a quarter of the time in the town */
      const sheet = await ev(`${R} const runs = r.dh.banners; let n = 0; let hid = 0;
        for (const z of r.course.zones) {
          const c = r.sideShot(z); if (!c) continue;
          for (let i = 0; i < 20; i += 1) {
            const t = r.over(z.s0 + ((z.s1 - z.s0) * (i + 0.5)) / 20); const [dx, dz] = [t[0] - c[0], t[2] - c[2]]; n += 1;
            hid += runs.some((pts) => pts.some((b, k) => { if (!k) return false; const a = pts[k - 1]; const [ex, ez] = [b.x - a.x, b.z - a.z]; const w = dx * ez - dz * ex; if (Math.abs(w) < 1e-6) return false; const u = ((a.x - c[0]) * ez - (a.z - c[2]) * ex) / w; const v = ((a.x - c[0]) * dz - (a.z - c[2]) * dx) / w; return u > 0 && u < 1 && v >= 0 && v <= 1 && c[1] + (t[1] - 0.6 - c[1]) * u < a.y + (b.y - a.y) * v + 1; })) ? 1 : 0;
          }
        }
        return [runs.length, n, Math.round((100 * hid) / n)];`);
      check('and no lens beside the track films the back of a banner', sheet[0] > 0 && sheet[1] >= 100 && sheet[2] <= 6, JSON.stringify(sheet));
      await sleep(2500);
      const one = await ev('return window.__made;');
      check('nothing is made on the way, or for the edit', one.length === 0, `${one.length} ${one.slice(0, 6).join(', ')}`);
      /* and somebody did run beside them, or that was said of nothing: with the
       * fan never ready it passed (2026-12-25) */
      if (map === 'dhkaiser') {
        const ran = await ev('return window.__ride().dh.runner.stats();');
        check('with a fan running along on the way', ran.started > 0, JSON.stringify(ran));
      }
      await ev(`${R} ${BEST_BESIDE} r.prefs.ghost = true; r.restart(); r.held = false; return 1;`);
      await until(`${R} return r.state === 'run' && r.model.s > 60;`, 60000);
      /* THE CLOCK IS WRITTEN OVER, not taken out and put in: a node put in
       * works out the styles of the whole HUD again, a millisecond a frame */
      const clock = await ev(`const t = document.querySelector('.ride-time'); let put = 0; const o = new MutationObserver((l) => { put += l.filter((x) => x.type === 'childList').length; }); o.observe(t, { childList: true, subtree: true }); const was = t.textContent; const n = t.firstChild; await new Promise((q) => setTimeout(q, 1200)); o.disconnect(); return { put, ran: t.textContent !== was, same: t.firstChild === n };`);
      check('the clock runs and no node is put into the page for it', clock.ran && clock.same && clock.put === 0, JSON.stringify(clock));
      check('and the hill goes at its own pace again', await ev(`${R} return r.dh.time.pace === 1;`));
      const two = await ev('return window.__made;');
      check('nor for the ghost in the next run', two.length === 0 && await ev(`${R} return Boolean(r.ghost);`), `${two.length} ${two.slice(0, 6).join(', ')}`);
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
      /* a shader that does not build says nothing on a player's page and what
       * it draws is not there: once a whole crowd, and the stands empty */
      const built = await ev('let bad = 0; for (const [gl, p] of window.__linked) if (gl.isProgram(p) && !gl.getProgramParameter(p, gl.LINK_STATUS)) bad += 1; return [window.__linked.length, bad];');
      check('every shader of it builds', built[0] > 20 && built[1] === 0, JSON.stringify(built));
    } finally {
      await page.close();
    }
  }
}

/*
 * WHAT LIVES BESIDE A TRACK (src/maps/downhill/herd.js): nobody ever meets the
 * stag that goes over it, it is there in a first run and again in the film of
 * it, everything else takes notice, and with a quad up nothing moves, because
 * its solid does not.
 */
async function sceneRideHerd() {
  for (const [map, stag] of [['dhhollow', true], ['dhours', false], ['dhrenard', false]]) {
    console.log(`rideherd: ${map}`);
    const page = await openPage({
      root: ROOT, width: 320, height: 180, url: `/index.html?map=${map}&fly=1&unlock=1`,
      seed: [STEAM_SEED, "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false }));"],
    });
    const { ev, until } = asks(page);
    const R = 'const r = window.__ride(); const h = r.dh.herd;';
    try {
      await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight' && getComputedStyle(document.getElementById('loading')).display === 'none'", 60000);
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 20000);
      await sleep(1500);
      const still = await ev(`${R} r.held = true; const a = h.mesh.instanceMatrix.array; const was = a.join(); const g = h.mesh.geometry.attributes; const eye = { x: a[12] + 9, y: a[13] + 3, z: a[14] }; const to = { x: -1, y: 0, z: 0 }; let same = true; let stag = 0;
        for (let t = 0; t < 8000; t += 50) { h.frame(eye, to, null, t); same = same && a.join() === was && g.aGait.array.every((v, i) => (i % 4 === 1 ? true : Math.abs(v) < 1e-6)) && h.stats().all.every((q) => q.d === 0 && q.yaw === 0); }
        const s = h.stats(); for (let i = 0; i < s.n; i += 1) stag += a[i * 16] === 0 && a[i * 16 + 2] === 0 ? 1 : 0; return { same, stag, s };`);
      check('with a quad up they stand where their solids are, and there is no stag', still.same && still.stag === (stag ? 1 : 0), JSON.stringify([still.same, still.stag]));
      check('and those that run have somewhere to', map === 'dhrenard' ? still.s.ways === 0 : still.s.ways >= still.s.n * 0.7, `${still.s.ways} of ${still.s.n}`);
      /* down past them as a rider goes, and how near anybody comes to one */
      const run = await ev(`${R} r.lesson = null; r.setDown(); r.restart(); r.held = false; r.frame = () => {}; const { riderSticks } = await import('/src/game/ridemodel.js'); const F = Object.getPrototypeOf(r).frame; r.read = () => { riderSticks(r.model, 0.95, r.sticks); if (r.__k === 0.3 && r.model.v > 5.5) Object.assign(r.sticks, { pedal: 0, brake: 0.7 }); if (r.__k === 1) Object.assign(r.sticks, { pedal: 1, brake: 0 }); return r.sticks; };
        const out = []; const M = h.mesh.instanceMatrix.array; const G = h.mesh.geometry.attributes.aGait.array;
        const tries = h.stats().wild ? h.stats().across.flatMap((s) => [[s, 0.95], [s, 1], [s, 0.3]]) : [[${map === 'dhours' ? 806 : 128}, 0.95]];
        for (const [s, k] of tries) {
          r.restart(); r.held = false; h.run(Math.max(0, h.stats().across.indexOf(s)));
          r.__k = k; for (let i = 0; i < 20; i += 1) F.call(r, 16.67, null, false); r.model.reset(s - 85); r.runMs = 0;
          let near = 99; let high = 0; let t = 900000 + out.length * 60000; let turned = 0; let up = 0; let bad = 0; const from = h.stats().ran;
          for (let i = 0; i < 2400 && r.model.s < s + 45; i += 1) {
            F.call(r, 16.67, null, false); t += 16.67; const p = r.pose; const b = r.bikes.bikes[r.k];
            h.frame({ x: p.x, y: p.y, z: p.z }, { x: b.hx, y: 0, z: b.hz }, { on: true, x: p.x, z: p.z, v: r.model.v }, t); const q = h.stats();
            for (let j = 0; j < q.n; j += 1) { const o = j * 16; bad += Number.isFinite(M[o + 12]) ? 0 : 1; if (M[o] || M[o + 2]) near = Math.min(near, Math.hypot(M[o + 12] - p.x, M[o + 14] - p.z)); high = Math.max(high, G[j * 4 + 3]); }
            turned = Math.max(turned, ...q.all.map((w) => Math.abs(w.yaw))); up = Math.max(up, q.all.filter((w) => w.neck < 0.3).length);
          }
          out.push({ s, k, near: +near.toFixed(1), high: +high.toFixed(2), ran: h.stats().ran - from, turned: +turned.toFixed(2), up, bad, at: +r.model.s.toFixed(0) });
        }
        r.restart(); const t0 = performance.now(); const b = r.bikes.bikes[r.k]; for (let i = 0; i < 4000; i += 1) h.frame({ x: M[12] + 5, y: M[13], z: M[14] }, { x: -1, y: 0, z: 0 }, { on: true, x: M[12] + 12, z: M[14], v: 9 }, i * 16.67); r.__us = (performance.now() - t0) / 4;
        return { us: +r.__us.toFixed(2), out, n: h.stats().n, wild: h.stats().wild };`);
      const all = run.out;
      console.log(`        ${run.us} thousandths of a millisecond a frame, with one at hand`);
      check('a rider goes by all of them, and never within two metres of one', all.length === (stag ? all.length : 1) && all.every((q) => q.near > 2 && !q.bad && q.at > q.s + 40), JSON.stringify(all));
      if (stag) {
        check('the stag goes over the track before them, quick or slow', all.length === 9 && all.every((q) => q.ran > 0 && q.high > 1.6), JSON.stringify(all.map((q) => [q.s, q.k, q.near, q.high])));
      } else if (map === 'dhours') {
        check('the sheep get out of the way', all[0].ran >= 5, JSON.stringify(all));
      } else {
        check('the cows look up, and round', all[0].up >= 6 && all[0].turned > 1, JSON.stringify(all));
      }
      check('and they are back where they were for the next run', await ev(`${R} r.restart(); return h.stats().all.every((q) => q.d === 0 && q.v === 0);`));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * WHEN A GAME BREAKS, or does not come. A fault in the middle of one was a
 * still picture with a row of words over it that nobody saw, a module that
 * never arrived was a quad on the deck with none at all, and the pedal still
 * held was the throttle the moment the driver was out. Said, with a way on
 * from it, and the quad and the menus good after every one of them.
 */
async function sceneRideBreaks() {
  const low = `localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true }));`;
  const box = "const d = document.querySelector('.name-dialog'); const says = d && !d.hidden ? d.innerText : ''; const press = (t) => [...d.querySelectorAll('button')].find((b) => b.textContent === t).click();";
  const quiet = "return document.body.className.split(' ').filter((c) => /^is-(riding|gt|driving)$/.test(c)).length === 0 && !window.__ride() && !window.__ui.riding;";
  for (const map of ['drift', 'surf', 'gtring', 'dhsteps'].filter(onMap)) {
    console.log(`ridebreaks: a fault in the middle, on ${map}`);
    const page = await openPage({ root: ROOT, width: 640, height: 360, url: `/index.html?map=${map}&fly=1&ride=1&craft=5inch`, seed: [low, 'performance.setResourceTimingBufferSize(4000);'] });
    const { ev, until } = asks(page);
    try {
      check('?ride=1 is into the game, with no quad asked about', await until("return Boolean(window.__ride && window.__ride() && getComputedStyle(document.getElementById('loading')).display === 'none');", 170000));
      check('and it is not left in the address', await ev("return !/ride=/.test(location.search);"));
      const sets = await ev(`const at = (t) => performance.getEntriesByType('resource').filter((e) => e.name.includes(t)); const cover = at('/src/ui/ridecover.js')[0]; const map = at('/src/maps/${{ dhsteps: 'downhill' }[map] || map}/').map((e) => e.startTime); return { cover: cover ? Math.round(cover.responseEnd) : -1, map: map.length ? Math.round(Math.min(...map)) : -1 };`);
      check('the map\'s files set off with the loading screen\'s, not after them', sets.map > 0 && sets.cover > 0 && sets.map <= sets.cover, JSON.stringify(sets));
      await sleep(600);
      /* the pedal down, and out from under it */
      await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
      await sleep(400);
      if (map !== 'surf') {
        await ev("window.__ui.onRide('stop'); return 1;");
        await sleep(2500);
        check('out of it with W still held, the quad stays on the deck', await ev('return window.__craftState().landed === true;'));
        await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
        await sleep(300);
        await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
        check('and W pressed again flies it', await until('return window.__craftState().landed === false;', 15000));
        await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
        await ev("window.__ui.onRide('start'); return 1;");
        check('back into the game', await until('return Boolean(window.__ride());', 30000));
        await sleep(400);
      }
      await ev("const r = window.__ride(); r.frame = () => { throw new Error('made up fault'); }; return 1;");
      check('a fault says so', await until(`${box} return /The game stopped/.test(says) && /Fly your quad/.test(says) && /Back to the menu/.test(says);`, 8000), await ev(`${box} return says;`));
      check('with no word of the machine\'s own', await ev(`${box} return !/made up/.test(says) && !/made up/.test(document.getElementById('ui').innerText);`));
      check('and the game is gone', await ev(quiet));
      check('the fault is kept for a report', await ev("return window.__frameFault.message === 'made up fault';"));
      await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
      await sleep(1000);
      if (map === 'drift' || map === 'gtring') {
        await ev(`${box} press('Fly your quad'); return 1;`);
        await sleep(300);
        await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
        check('the quad flies after it', await until('return window.__craftState().landed === false;', 15000));
        await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
      } else {
        await ev(`${box} press('Back to the menu'); return 1;`);
        check('the menu is a press away', await until("return window.__ui.screen === 'title' && window.__ui.onGate();", 10000), await ev('return window.__ui.screen;'));
      }
    } finally {
      await page.close();
    }
  }
  for (const [map, file, name] of [['drift', '*/game/drift/drive.js*', 'Drift Matsuri'], ['dhsteps', '*/game/ride.js*', 'Sakamichi Steps']].filter(([id]) => onMap(`${id}-gone`))) {
    console.log(`ridebreaks: ${name}, and the game itself never arrives`);
    const page = await openPage({ root: ROOT, width: 640, height: 360, url: '/index.html', seed: [low] });
    const { ev, until } = asks(page);
    try {
      await until('return Boolean(window.__shellReady && window.__ui && window.__ui.onGate());', 150000);
      await page.cdp.send('Network.enable', {}, page.sessionId);
      await page.cdp.send('Network.setBlockedURLs', { urls: [file] }, page.sessionId);
      await ev(`const u = window.__ui; u.rideAsk = true; u.playMapGame('${map}', false); return 1;`);
      check('it says so, by name', await until(`${box} return says.includes('${name} did not load') && /Try again/.test(says) && /Back/.test(says);`, 170000), await ev(`${box} return says || window.__ui.screen;`));
      check('with the loading screen out of the way', await until("return getComputedStyle(document.getElementById('loading')).display === 'none';", 3000));
      await page.cdp.send('Network.setBlockedURLs', { urls: [] }, page.sessionId);
      await sleep(1000);
      await ev(`${box} press('Try again'); return 1;`);
      await sleep(3000);
      check('Try again is in the game', await until('return Boolean(window.__ride && window.__ride());', 170000).catch(() => false), await ev('return location.search + " " + window.__ui.screen;'));
    } finally {
      await page.close();
    }
  }
}

/*
 * THE PAUSE UNDER A PAGE OF THE GAME'S OWN has let go of its pad until that
 * page is shut. It once never took it back when the page did not come (a file
 * lost on the way) or the game ended under it, and a pad was then dead on
 * every menu until the page was loaded again.
 */
async function sceneOverPause() {
  const low = "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true }));";
  for (const map of ['gtring', 'drift'].filter((id) => picked(`overpause-${id}`) || wanted('overpause'))) {
    console.log(`overpause: a page over the pause that never comes, on ${map}`);
    const page = await openPage({ root: ROOT, width: 640, height: 360, url: `/index.html?map=${map}&fly=1&ride=1&craft=5inch`, seed: [low] });
    const { ev, until } = asks(page);
    try {
      check('into the game', await until("return Boolean(window.__ride && window.__ride() && getComputedStyle(document.getElementById('loading')).display === 'none');", 170000));
      await ev("window.__pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] }); return 1;");
      await page.cdp.send('Network.enable', {}, page.sessionId);
      await page.cdp.send('Network.setBlockedURLs', { urls: ['*/ui/controlspage.js*'] }, page.sessionId);
      await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
      await until("return window.__ui.screen === 'paused';", 5000);
      await sleep(400);
      const down = async () => {
        const before = await ev('return window.__ui.cursor;');
        await ev('window.__pad.buttons[13] = { pressed: true, value: 1 }; window.__pad.timestamp += 1; return 1;');
        const moved = await until(`return window.__ui.cursor !== ${before};`, 3000).catch(() => false);
        await ev('window.__pad.buttons[13] = { pressed: false, value: 0 }; window.__pad.timestamp += 1; return 1;');
        await sleep(300);
        return moved;
      };
      /* the first press is the pad being met */
      await down();
      check('a pad walks the pause', await down());
      await ev("window.__ui.onRide('controls'); return 1;");
      await sleep(1500);
      check('and still does when its Controls page never came', await down(), await ev('return `over ${window.__ui.overPage}`;'));
      await page.cdp.send('Network.setBlockedURLs', { urls: [] }, page.sessionId);
      await ev("window.__ui.onRide('controls'); return 1;");
      const up = await until("return Boolean(document.querySelector('.ct'));", 15000).catch(() => false);
      if (up) {
        check('while the page is up the pause has let go of it', await ev('return window.__ui.overPage === true;'));
        await sleep(600);
        const tap = async (i) => {
          await ev(`window.__pad.buttons[${i}] = { pressed: true, value: 1 }; window.__pad.timestamp += 1; return 1;`);
          await sleep(600);
          await ev(`window.__pad.buttons[${i}] = { pressed: false, value: 0 }; window.__pad.timestamp += 1; return 1;`);
          await sleep(600);
        };
        await tap(13);
        await tap(13);
        check('and the pad walks the page itself', await ev("return Boolean(document.querySelector('.ct .is-pad'));"));
      }
      await ev("window.__ui.onRide('stop'); return 1;");
      await sleep(600);
      check('and the game ending under a page gives it back', await ev('return !window.__ui.overPage;'));
    } finally {
      await page.close();
    }
  }
}

/* Change track from the pause, in each game: the list is over the pause and the
 * run waits under it. Back is the pause again with the run as it was, the track
 * already underfoot drives on, and only another track ends the run, on its set
 * up page with that track chosen. It used to give the run up for the set up page
 * before a track had been picked, GT's race as soon as the row was pressed. */
async function scenePauseTrack() {
  const GAMES = [
    ['gtring', 'Ryusei Ring', 'Reiho Speedway', 'Pick this track'],
    ['drhoshi', 'Hoshizaka Drift Park', 'Kirigaoka Circuit', 'Pick this track'],
    ['dhsteps', 'Sakamichi Steps', 'Raijin Ridge', 'Pick this track'],
    ['surf', 'Ryujin Point', 'Cannon Reef', 'Pick this wave'],
  ];
  for (const [map, here, other, pick] of GAMES.filter(([m]) => onMap(m))) {
    console.log(`pausetrack: Change track from the pause, on ${map}`);
    const { page, ev, until } = await flying(map);
    const state = () => ev("const r = window.__ride(); return `${window.__ui.screen} ${r ? r.state : 'gone'} ${r && (r.sheet || r.setup) ? 'set up' : 'no page'}`;");
    const open = async () => {
      if (await ev('return window.__ui.screen') !== 'paused') {
        return false;
      }
      await ev("[...document.querySelectorAll('.screen-paused .row')].find((e) => /^Change track/.test(e.textContent.trim())).click(); return 1;");
      const up = await until("return Boolean(document.querySelector('.tp-page'));", 15000);
      await sleep(700);
      return up;
    };
    const press = (sel, text) => ev(`[...document.querySelectorAll('.tp-page ${sel}')].find((e) => e.textContent.includes(${JSON.stringify(text)}))?.click(); return 1;`);
    const pause = async () => {
      await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
      await until("return window.__ui.screen === 'paused';", 5000);
      await sleep(400);
    };
    try {
      await ev("window.__ui.onRide('start'); return 1;");
      await until("return Boolean(window.__ride() && document.querySelector('.gs.is-setup .gs-go'));", 60000);
      await sleep(500);
      await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
      await until('const r = window.__ride(); return !r.sheet && !r.setup;', 10000);
      await sleep(300);
      await pause();
      if (map === 'gtring') {
        /* the race's title card is up for the flyby at the start */
        const card = await ev("const e = document.querySelector('.gt-plate'); return `${e.classList.contains('on')} ${getComputedStyle(e).visibility}`;");
        check('a pause in the first seconds hides the race\'s title card', card === 'true hidden', card);
      }
      const was = await state();
      check('the list opens over the pause', await open(), await state());
      check('and the run is still under it', await state() === was, `${was} to ${await state()}`);
      await page.tap('Escape');
      await until("return !document.querySelector('.tp-page');", 5000);
      await sleep(400);
      check('Back is the pause, with the run as it was', await state() === was, `${was} to ${await state()}`);
      if (map === 'gtring') {
        /* a pad's B is Back too, and only Back */
        await ev("window.__pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__pad, null, null, null] }); return 1;");
        const b = async (down) => {
          await ev(`window.__pad.buttons[1] = { pressed: ${down}, value: ${down ? 1 : 0} }; window.__pad.timestamp += 1; return 1;`);
          await sleep(500);
        };
        await open();
        await b(false);
        await b(true);
        await b(false);
        await sleep(600);
        const left = await ev("return Boolean(document.querySelector('.tp-page'));");
        check('a pad\'s B is Back to the pause too', !left && await state() === was, `${left ? 'list still up, ' : ''}${await state()}`);
      }
      await open();
      await press('.tp-card', here);
      await press('button', pick);
      await until("return window.__ui.screen === 'flight';", 8000);
      await sleep(300);
      const on = await state();
      check('the track already underfoot drives on', /^flight /.test(on) && / no page$/.test(on), on);
      if (map === 'drhoshi') {
        await pause();
        await open();
        await until("const b = document.querySelector('.tp-page .tp-row b'); return Boolean(b && b.textContent !== '\\u2026');", 30000);
        await ev("[...document.querySelectorAll('.tp-page .tp-row button')].pop().click(); return 1;");
        await press('button', pick);
        check('another stretch of the same road ends the run too', await until("const r = window.__ride(); return window.__ui.screen === 'flight' && Boolean(r.sheet);", 15000), await state());
        await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
        await until('return !window.__ride().sheet;', 10000);
        await sleep(300);
      }
      await pause();
      await open();
      await press('.tp-card', other);
      await press('button', pick);
      check('another track ends the run, on its set up page', await until(`const r = window.__ride(); const p = document.querySelector('.gs.is-setup'); return Boolean(window.__ui.screen === 'flight' && (r.sheet || r.setup) && p && p.textContent.includes(${JSON.stringify(other)}));`, 15000), await state());
      const errs = pageErrors(page);
      check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/* What is called while the bike is ridden stands clear of the clock, the lesson,
 * the pads and the middle of the picture, taught or not: "Sent it!" lay over the
 * next bend, and then, moved, over the clock of everybody still being taught. A
 * word leans two degrees, so its box is as high as its far end is: 0.035. */
const RIDE_WORDS = `const r = window.__ride(); const H = r.hud; const was = [H.box.classList.contains('is-taught'), H.split.textContent, H.split.className, r.state, r.held, r.flashMs]; const bad = [];
  r.state = 'run'; H.split.className = 'ride-split is-up'; H.split.textContent = 'Slide scar +12.18'; const L = (b) => [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)];
  for (const taught of [true, false]) { H.box.classList.toggle('is-taught', taught);
    for (const say of [() => r.scored([{ name: 'Sent it', pts: 1420, flow: 3 }]), () => r.scored([{ name: 'Air', pts: 120, flow: 2 }]), () => r.say('Rolling again, from just above', 2000)]) {
      say(); r.flashMs = 5000; await new Promise((q) => setTimeout(q, 260)); const w = innerWidth; const h = innerHeight;
      const t = document.createTreeWalker(H.flash, NodeFilter.SHOW_TEXT); while (t.nextNode()) { const g = document.createRange(); g.selectNodeContents(t.currentNode); const b = g.getBoundingClientRect();
      const on = [...document.querySelectorAll('.ride-top, .surf-learn, .ride-touch button, .ride-gauge')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => [e.className, e.getBoundingClientRect()]);
      if (w > h) on.push(['the middle', { left: w * 0.42, right: w * 0.58, top: h * 0.2, bottom: h * 0.8 }]);
      if (!b.width || b.left < 0 || b.bottom > h) bad.push('not on the screen ' + L(b));
      for (const [n, o] of on) if (o.width !== 0 && b.left < o.right && b.right > o.left && b.top + Math.max(0, b.right - o.right) * 0.035 < o.bottom - 3 && b.bottom > o.top + 3) bad.push((taught ? 'taught ' : '') + H.flash.textContent + ' ' + L(b) + ' on ' + n + ' ' + L(o)); } } }
  H.box.classList.toggle('is-taught', was[0]); H.split.textContent = was[1]; H.split.className = was[2]; r.state = was[3]; r.flashMs = 0; return bad.slice(0, 4).join(' | ');`;

/* The lesson's card on a phone, every tip in every language: in Russian the
 * word for Skip was wider than the card had left and lay over Restart, and an
 * English page can never show that. A word's own box is measured, not its
 * button's, since a button may be tight and its word still run out of it. */
const CARD_WORDS = `const bad = []; const r = window.__ride(); const L = r.lesson; const I = await import('/src/i18n/i18n.js'); let seen = 0;
  const box = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  const over = (a, b, by) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > by && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > by;
  L.look = () => false; const was = I.currentLanguage();
  for (const lang of I.SHIPPED) { await I.setLanguage(lang, false); const skip = document.querySelector('.surf-learn.is-lesson .surf-skip'); skip.textContent = I.tr('Skip');
    for (const [c, w] of [['.ride-t-again', 'Restart'], ['.ride-t-cam', 'Camera']]) { const e = document.querySelector(c); if (e) e.textContent = I.tr(w); }
    for (const m of L.moves) { if (!L.has(m, r)) continue; L.now = m; L.who = lang + m.id; L.said = true; await new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q))); seen += 1;
      const card = document.querySelector('.surf-learn.is-lesson'); const c = card.getBoundingClientRect(); const k = box(skip); const says = box(card.querySelector('.surf-learn-says')); const cap = box(card.querySelector('.surf-ring b')); const lip = card.querySelector('.surf-ring b').getBoundingClientRect(); const tall = parseFloat(getComputedStyle(card.querySelector('.surf-ring b')).fontSize) * 0.2;
      const dots = [...card.querySelectorAll('.surf-dots i')].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect()); const at = lang + ' ' + m.id + ': ';
      for (const [n, b] of [['Skip', k], ['the words', says], ['the key', cap]]) if (b.left < c.left - 1 || b.right > c.right + 1 || b.top < c.top - 1 || b.bottom > c.bottom + 1) bad.push(at + n + ' out of the card');
      if (cap.top < lip.top - tall || cap.bottom > lip.bottom + tall || cap.left < lip.left || cap.right > lip.right) bad.push(at + 'the key out of its ring'); if (over(k, says, 2)) bad.push(at + 'Skip on the words'); if (dots.some((d) => over(k, d, 1))) bad.push(at + 'Skip on the dots'); if (over(cap, says, 1)) bad.push(at + 'the key on the words');
      for (const q of ['.ride-t-again', '.ride-t-cam', '.touch-pause', '.ride-time']) { const e = document.querySelector(q); if (e && e.getClientRects().length && over(c, e.getBoundingClientRect(), 4)) bad.push(at + 'the card on ' + q); }
      if (c.left < 0 || c.right > innerWidth || c.top < 0) bad.push(at + 'off the screen'); } }
  await I.setLanguage(was, false); return JSON.stringify([seen, bad.length, bad.slice(0, 5).join(' | ')]);`;

async function sceneRideWords() {
  const page = await openPage({ root: ROOT, width: 844, height: 390, touch: true, url: '/index.html?map=dhsteps&fly=1&unlock=1', seed: [`localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, realPhysicsTold: true }));`] });
  const { ev, until } = asks(page);
  try {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'dhsteps');", 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await ev("window.__ui.onRide('start'); return 1;");
    await until('return Boolean(window.__ride())', 20000);
    await sleep(600);
    /* the longest of the ten names was cut at the button's edge */
    for (const [w, h] of [[390, 844], [360, 640], [844, 390], [667, 375]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
      await sleep(300);
      const cut = await ev(`const { TRACKS } = await import('/src/maps/tracks.js'); const names = Object.entries(TRACKS).flatMap(([k, v]) => (Array.isArray(v) ? v : (v.list || [v]))).map((t) => t.name).filter(Boolean); const e = [...document.querySelectorAll('.gs.is-setup .gs-open')].find((b) => /Sakamichi/.test(b.textContent)); if (!e) return 'no button'; const was = e.textContent; const bad = names.filter((n) => { e.textContent = n; return e.scrollWidth > e.clientWidth; }); e.textContent = was; return names.length < 30 ? 'only ' + names.length : bad.join(', ');`);
      check(`every track's name fits its button on the set up page ${w} by ${h}`, cut === '', cut);
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true }, page.sessionId);
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    await until('return !window.__ride().sheet', 5000);
    for (const [w, h] of [[844, 390], [740, 360], [667, 375], [390, 844], [360, 640]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
      await sleep(300);
      const [seen, n, what] = JSON.parse(await ev(CARD_WORDS));
      check(`every tip in ten languages keeps to its card on a phone ${w} by ${h}`, seen >= 60 && n === 0, `${seen} tips, ${n} wrong: ${what}`);
      /* and the speed under a thumb is no speed at all */
      const under = await ev("const H = window.__ride().hud; H.box.classList.remove('is-wait'); const was = [H.speed.textContent, H.style.textContent]; H.speed.textContent = '58'; H.style.textContent = 'Style 16,332, x5'; const bad = []; for (const e of [H.speed, H.speed.nextSibling, H.style]) { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); for (const p of document.querySelectorAll('.ride-touch button, .ride-top, .surf-learn')) { const o = p.getBoundingClientRect(); if (o.width && Math.min(b.right, o.right) - Math.max(b.left, o.left) > 8 && Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top) > 8) bad.push(e.textContent + ' on ' + p.className); } } H.speed.textContent = was[0]; H.style.textContent = was[1]; return bad.join(', ');");
      check('and the speed and the style are clear of the pads', under === '', under);
    }
  } finally {
    await page.close();
  }
}

/* The first lesson's card in the drift, GT and surf games, on phones and tablets both ways up: every move of it, in all ten languages, with
 * the game's own buttons beside it. Long German and French words ran out of it, over Restart, and took Skip under Restart. */
const PHONES = [[640, 360], [667, 375], [844, 390], [375, 667], [390, 844], [768, 1024], [1024, 768]];
/* every word of the card inside it, Skip to be hit and on no word or dot, and no button under the card */
const CARD_FITS = `const card = [...document.querySelectorAll('.surf-learn')].find((c) => !c.hidden && c.getBoundingClientRect().width); if (!card) return 'no card';
  const b = card.getBoundingClientRect(); const bad = [];
  const rects = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()]; });
  const over = (p, q, by) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > by && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > by;
  const parts = [...card.querySelectorAll('.surf-learn-says, .surf-ring b, .surf-dots i, .surf-skip')].filter((e) => !e.hidden);
  for (const e of parts) for (const q of [e.getBoundingClientRect(), ...rects(e)]) if (q.right > b.right + 2 || q.left < b.left - 2 || q.bottom > b.bottom + 2 || q.top < b.top - 2) { bad.push(e.className + ' out of the card'); break; }
  const skip = card.querySelector('.surf-skip'); const k = skip.getBoundingClientRect(); const hit = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2);
  if (hit !== skip) bad.push('Skip is under ' + (hit && (hit.className || hit.tagName)));
  const t = rects(skip)[0]; for (const e of parts.filter((q) => q !== skip)) if ((e.matches('.surf-dots i, .surf-ring b') ? [e.getBoundingClientRect()] : rects(e)).some((q) => over(t, q, 2))) { bad.push('Skip on ' + (e.className || 'the dots')); break; }
  for (const e of document.querySelectorAll('.dr-t-again, .dr-t-cam, .gt-t-back, .gt-t-cam, .ride-t-again, .ride-t-cam, .touch-pause, .ac')) { const q = e.getBoundingClientRect(); if (q.width && over(b, q, 2)) bad.push('the card on ' + e.className); }
  if (b.left < -1 || b.right > innerWidth + 1 || b.top < -1) bad.push('off the screen');
  return bad.join(', ');`;

async function sceneCardWords() {
  for (const [game, map] of [['drift', 'drift'], ['gt', 'gtring'], ['surf', 'surf']]) {
    console.log(`cardwords: the ${game} lesson's card on phones and tablets, in ten languages`);
    const page = await openPage({ root: ROOT, width: 667, height: 375, touch: true, url: `/index.html?map=${map}&fly=1&unlock=1&edition=steam&lang=fr` });
    const { ev, until } = asks(page);
    try {
      await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 60000);
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 40000);
      await sleep(600);
      await ev(game === 'drift' ? "window.__ride().begin('run'); return 1;" : (game === 'gt' ? 'window.__ride().start(false); return 1;' : 'window.__ride().restart(); return 1;'));
      await until("return Boolean(document.querySelector('.surf-learn:not([hidden])'))", 40000);
      await sleep(600);
      /* the game's own drawing of its first card, on a small phone */
      const first = await ev(CARD_FITS);
      check(`${game}: the first card as the game draws it, in French at 667 by 375`, first === '', first);
      await ev(game === 'surf' ? 'const r = window.__ride(); r.frame = () => {}; return 1;'
        : "const r = window.__ride(); const L = await import('/src/game/lesson.js'); window.__moves = r.card.moves; r.frame = () => {}; return 1;");
      for (const [w, h] of PHONES) {
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
        await until(`return innerWidth === ${w};`, 8000);
        await sleep(400);
        const [seen, bad] = JSON.parse(await ev(`const r = window.__ride(); const I = await import('/src/i18n/i18n.js'); const L = await import('/src/game/lesson.js'); const was = I.currentLanguage(); const out = []; let seen = 0;
          const fits = async () => { ${CARD_FITS} };
          const { MOVES } = await import('/src/game/surflesson.js');
          for (const lang of I.SHIPPED) { await I.setLanguage(lang, false);
            const skip = [...document.querySelectorAll('.surf-learn .surf-skip')]; for (const e of skip) e.textContent = I.tr('Skip');
            for (const [c, word] of [['.dr-t-again', 'Restart'], ['.gt-t-back', 'Reset'], ['.ride-t-again', 'Restart'], ['.dr-t-cam', 'Camera'], ['.gt-t-cam', 'Camera'], ['.ride-t-cam', 'Camera']]) { const e = document.querySelector(c); if (e) e.textContent = I.tr(word); }
            if ('${game}' === 'surf') {
              const H = r.hud;
              for (const [key, then, says] of MOVES.flatMap((m) => [[m.key, m.then, m.says], ...(m.hand ? [[m.key, '', m.hand]] : []), ...(m.first ? [[m.first.key, m.first.then, m.first.says]] : []), ...(m.far ? [[m.far.key, '', m.far.says]] : [])])) {
                H.learn.hidden = false; H.box.classList.add('is-taught'); H.cap.textContent = r.said(key) + (then ? ' + ' + r.said(then) : ''); H.words.textContent = I.tr(says); if (r.clearOfRestart) r.clearOfRestart();
                const got = await fits(); seen += 1; if (got) out.push(lang + ' ' + says.slice(0, 16) + ': ' + got); }
            } else {
              for (const m of window.__moves) for (const bye of m.bye ? [false, true] : [false]) {
                const K = { said: true, now: m, who: 'touch', easy: seen % 2 === 0, waiting: false, bye, ring: 0.5, tick: 0, done: new Set(), has: () => true };
                r.card.clear(); r.card.show(K, r, (key) => L.capOf(r.rig, '${game}', 'touch', key));
                const got = await fits(); seen += 1; if (got) out.push(lang + ' ' + m.id + ': ' + got); }
            } }
          await I.setLanguage(was, false); return JSON.stringify([seen, out.slice(0, 5).concat(out.length > 5 ? ['and ' + (out.length - 5) + ' more'] : [])]);`));
        check(`${game}: every card in ten languages keeps its words and Skip clear at ${w} by ${h}`, seen >= 60 && bad.length === 0, `${seen} cards: ${bad.join(' | ')}`);
      }
    } finally {
      await page.close();
    }
  }
}


/* The ride on the glass: the drag that steers and the two pads. */
async function sceneRideTouch() {
  for (const [w, h] of [[844, 390], [1024, 768], [390, 844], [740, 360], [360, 640]]) {
    console.log(`ridetouch: the bike on the glass at ${w} by ${h}`);
    const page = await openPage({ root: ROOT, width: w, height: h, touch: true, url: '/index.html?map=dhsteps&fly=1&unlock=1', seed: [KNOWS] });
    const { ev, until } = asks(page);
    const R = 'const r = window.__ride();';
    try {
      await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'dhsteps');", 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 20000);
      await sleep(600);
      const go = await ev("const e = window.__ride().sheet.el.querySelector('.gs-go'); if (!e) return null; const b = e.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2; const t = document.elementFromPoint(x, y); return { x, y, h: b.height, top: b.top >= 0 && b.bottom <= innerHeight && Boolean(t && (t === e || e.contains(t))) };");
      check('the set up page has Ride in reach', Boolean(go && go.top && go.h >= 40), JSON.stringify(go));
      const spill = await ev("const s = window.__ride().sheet.el; const p = s.getBoundingClientRect(); return [...s.querySelectorAll('button, .gs-paints i')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < p.left || b.right > p.right; }).length;");
      check('with every arrow inside it', spill === 0, String(spill));
      check('and none of the riding pads over it', await ev("return [...document.querySelectorAll('.ride-touch, .ride-top')].every((e) => !e.getClientRects().length);"));
      await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: go.x, y: go.y, id: 9 }] }, page.sessionId);
      await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, page.sessionId);
      check('a tap on it is at the gate', await until(`${R} return !r.sheet;`, 5000));
      await sleep(300);
      const at = JSON.parse(await ev(`const q = (c) => { const e = document.querySelector(c); if (!e) return null; const b = e.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2; const t = document.elementFromPoint(x, y); return { x, y, w: b.width, h: b.height, on: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, top: Boolean(t && (t === e || e.contains(t))), hit: t ? t.className : '' }; }; return JSON.stringify({ steer: q('.ride-steer'), pedal: q('.ride-t-pedal'), brake: q('.ride-t-brake'), again: q('.ride-t-again'), cam: q('.ride-t-cam'), plates: [...document.querySelectorAll('.touch-plate')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && getComputedStyle(e).visibility !== 'hidden'; }).length });`));
      check('steer, pedal, brake, restart and camera are on the glass and on top', ['steer', 'pedal', 'brake', 'again', 'cam'].every((k) => at[k] && at[k].on && at[k].top && at[k].w >= 44 && at[k].h >= 36), JSON.stringify(at));
      const over = await ev(`const q = ['.ride-top', '.ride-tip', '.ride-t-again', '.ride-t-cam', '.touch-pause', '.ride-t-pedal', '.ride-t-brake', '.ride-t-hop', '.ride-gauge'].map((c) => { const e = document.querySelector(c); const was = e.hidden; e.hidden = false; const wait = document.querySelector('.ride-hud').classList.contains('is-wait'); document.querySelector('.ride-hud').classList.remove('is-wait'); const b = e.getBoundingClientRect(); e.hidden = was; document.querySelector('.ride-hud').classList.toggle('is-wait', wait); return [c, b]; }); const bad = []; q.forEach(([a, x], i) => q.slice(i + 1).forEach(([b, y]) => { { const w1 = Math.min(x.right, y.right) - Math.max(x.left, y.left); const h1 = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w1 > 1 && h1 > 1) bad.push(a + ' ' + b); } })); return bad.join(', ');`);
      check('nothing on the glass lies over anything else', over === '', over);
      check('and the quad\'s thumb plates are put away', at.plates === 0, String(at.plates));
      const touch = (type, points) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points }, page.sessionId);
      const pedal = { x: at.pedal.x, y: at.pedal.y, id: 1 };
      await touch('touchStart', [pedal]);
      check('a thumb on Pedal rolls it in', await until(`${R} return r.state === 'run';`, 30000));
      await touch('touchStart', [pedal, { x: at.steer.x, y: at.steer.y, id: 2 }]);
      await touch('touchMove', [pedal, { x: at.steer.x + 50, y: at.steer.y, id: 2 }]);
      check('a drag right on the left half steers right, with Pedal held', await until(`${R} return r.touch.steer > 0.5 && r.touch.pedal;`, 5000));
      await touch('touchEnd', []);
      check('and thumbs off lets go of both', await until(`${R} return r.touch.steer === 0 && !r.touch.pedal;`, 5000));
      /* two thumbs on the steering half: the first one steers */
      await touch('touchStart', [{ x: at.steer.x, y: at.steer.y, id: 3 }]);
      await touch('touchMove', [{ x: at.steer.x + 50, y: at.steer.y, id: 3 }]);
      await touch('touchStart', [{ x: at.steer.x + 50, y: at.steer.y, id: 3 }, { x: at.steer.x - 60, y: at.steer.y, id: 4 }]);
      await touch('touchMove', [{ x: at.steer.x + 51, y: at.steer.y, id: 3 }, { x: at.steer.x - 120, y: at.steer.y, id: 4 }]);
      check('a second thumb on the steering does not take it', await until(`${R} return r.touch.steer > 0.5;`, 3000), String(await ev(`${R} return r.touch.steer;`)));
      await touch('touchEnd', []);
      await until(`${R} return r.touch.steer === 0;`, 3000);
      /* a pad that loses its thumb with no word of it, to a sheet over it */
      await touch('touchStart', [{ x: at.pedal.x, y: at.pedal.y, id: 5 }]);
      await until(`${R} return r.touch.pedal;`, 3000);
      await ev("document.querySelector('.ride-t-pedal').dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 5 })); return 1;");
      check('and a thumb taken away lets the pedal go', await ev(`${R} return !r.touch.pedal;`));
      await touch('touchEnd', []);
      const words = await ev(RIDE_WORDS);
      check('what is called on the way down is clear of the clock, the pads and the middle', words === '', words);
      /* the way off the bike: a tap on Pause, then one on Resume, which the
       * pads lay over once */
      const tap = async (sel) => {
        const p = await ev(`const e = document.querySelector('${sel}'); if (!e) return null; const b = e.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2; const t = document.elementFromPoint(x, y); return { x, y, top: Boolean(t && (t === e || e.contains(t))) };`);
        if (p) {
          await touch('touchStart', [{ x: p.x, y: p.y, id: 6 }]);
          await touch('touchEnd', []);
        }
        return Boolean(p && p.top);
      };
      /* the results, all of them on the screen and none of it to scroll for */
      await ev(`${R} window.__real = r.read; r.read = () => Object.assign(r.sticks, { pedal: r.edit ? 0 : 1, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, pop: false, keys: false }); r.restart(); r.held = false; let n = 0; while (r.state !== 'done' && n < 9000) { r.frame(16.67, null, false); n += 1; } r.read = window.__real; r.held = true; return 1;`);
      await sleep(900);
      const res = await ev("const p = document.querySelector('.ride-done'); const q = p.getBoundingClientRect(); const bad = [...p.querySelectorAll('button, select, .ride-medals span, .gs-line')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.top < 0 || b.bottom > innerHeight || b.left < q.left || b.right > q.right); }).map((e) => e.textContent.slice(0, 20)); return [p.hidden, bad, p.scrollHeight - p.clientHeight, p.querySelectorAll('.ride-medals .is-won').length];");
      /* and no medal: the pedal alone gets a rider down, not onto the list */
      check('the results fit the glass whole, and a held pedal wins no medal', !res[0] && res[1].length === 0 && res[2] <= 1 && res[3] === 0, JSON.stringify(res));
      await ev(`${R} r.restart(); return 1;`);
      await sleep(300);
      check('Pause is on the glass', await tap('.touch-pause'));
      check('and pauses', await until("return window.__ui.screen === 'paused'", 5000), String(await ev('return window.__ui.screen;')));
      await sleep(600);
      check('with none of the ride left over the menu', await ev("return [...document.querySelectorAll('.ride-touch, .ride-top, .ride-gauge, .ride-strip, .ride-tip, .ride-flash')].every((e) => getComputedStyle(e).display === 'none');"));
      check('so Resume can be tapped', await until("const e = [...document.querySelectorAll('button, [role=menuitem], li, .row')].filter((x) => x.offsetParent && x.textContent.trim() === 'Resume'); return e.length > 0 && e.every((x) => { const b = x.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return t && (t === x || x.contains(t) || t.contains(x)); });", 3000));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * WHAT EACH TYRE SAYS IS WHAT IT IS DOING (the owner, 2026-12-26: "the tyre
 * squeeling should match what the tyres are acttually doing, not just ta
 * default sound"). It was one sound turned on and off: a front end running
 * wide, a tail right out, a locked wheel and two that spun were within a
 * decibel and a half and a sixth of an octave of one another, and a car
 * dragged over the grass was one that rolled on it. Four wheels in a known
 * state are read by the game's own ears (heardOf) and played with everything
 * but the tyres unplugged; `middle` is where the weight of it lies, by octaves.
 */
async function tyresSay(ev, kind) {
  const S = JSON.parse(await ev(`
    const { CarSound, heardOf } = await import('/src/car/carsound.js');
    const { GT3_CARS, GT3_VOICE } = await import('/src/car/specs-gt3.js'); const { DRIFT_CARS } = await import('/src/car/specs-drift.js');
    const race = '${kind}' === 'race'; const spec = race ? GT3_CARS.tengu : Object.values(DRIFT_CARS)[0]; const voice = race ? GT3_VOICE[spec.engine] : spec.voice;
    const SR = 44100; const L = (spec.mass * 9.81) / 4; const out = {};
    const band = (d, a, n, hz) => { let x = 0; let y = 0; const w = (2 * Math.PI * hz) / SR; for (let i = 0; i < n; i += 1) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); x += d[a + i] * h * Math.cos(w * i); y += d[a + i] * h * Math.sin(w * i); } return (x * x + y * y) / n / n; };
    const say = async (name, set) => {
      const m = { wheels: [0, 1, 2, 3].map(() => ({ load: L, push: 0.3, slide: 0.3, kind: 'tarmac', omega: 30 / spec.tyreR, along: 30, slipR: 0, slipA: 0.02 })), spec, shiftT: 0, rpm: 4000, throttleAt: 0, gear: 4, speed: 30, aids: { abs: 0 }, cut: 0 };
      set(m.wheels, m);
      const oc = new OfflineAudioContext(1, SR * 2, SR);
      const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
      const snd = new CarSound({ ctx, preMaster: oc.destination, enabled: true, mix: { effects: 1, wind: 0.5 } }, { voice, redline: spec.redline, level: 0.6 });
      for (const n of [snd.engine, snd.wash.g, snd.wind.g, snd.whineG, snd.whistle.g]) n.disconnect();
      const h = { scrape: 0, crowd: 0, pop: false, inside: 0, loose: m.wheels.filter((w) => w.kind === 'grass' || w.kind === 'gravel').length / 4 };
      for (let i = 0; i < 119; i += 1) oc.suspend(Math.max(0.001, i / 60)).then(() => { snd.frame(1000 / 60, heardOf(m, h), false); oc.resume(); });
      const d = (await oc.startRendering()).getChannelData(0);
      const a = Math.round(0.8 * SR); let q = 0; for (let i = a; i < d.length; i += 1) q += d[i] * d[i];
      let sum = 0; let c = 0; for (let k = 0; k < 42; k += 1) { const f = 100 * 2 ** (k / 8); let e = 0; for (let j = 0; j < 4; j += 1) for (let u = -1; u < 2; u += 1) e += band(d, a + j * 9000, 4096, f * 2 ** (u / 24)); sum += e * f; c += e * f * Math.log2(f); }
      out[name] = { db: +(10 * Math.log10(q / (d.length - a) + 1e-12)).toFixed(1), middle: Math.round(2 ** (c / sum)) };
    };
    const at = (w, push, slide, slipA, load, slipR = 0) => Object.assign(w, { push, slide, slipA, slipR, load: L * load });
    await say('grips', () => {});
    await say('edge', (W) => { at(W[0], 1.05, 3.4, 0.11, 1.5); at(W[1], 1.05, 3.4, 0.11, 0.6); });
    await say('wide', (W) => { at(W[0], 2.2, 7, 0.23, 1.5); at(W[1], 2.2, 7, 0.23, 0.6); });
    await say('tail', (W) => { at(W[2], 2.2, 7, 0.23, 1.5); at(W[3], 2.2, 7, 0.23, 0.6); });
    await say('light', (W) => { at(W[2], 2.2, 7, 0.23, 0.4); at(W[3], 2.2, 7, 0.23, 0.4); });
    await say('locked', (W) => { at(W[0], 9, 30, 0.02, 1.3, -1); W[0].omega = 0; });
    await say('spin', (W, m) => { m.speed = 4; for (const w of W) { w.along = 4; w.omega = 4 / spec.tyreR; } for (const w of [W[2], W[3]]) { at(w, 5, 8, 0, 1.3, 0.66); w.omega = 12 / spec.tyreR; } });
    await say('grass', (W) => { for (const w of W) w.kind = 'grass'; });
    await say('torn', (W) => { for (const w of W) { at(w, 3, 12, 0.4, 1); w.kind = 'grass'; } });
    await say('stones', (W) => { for (const w of W) { at(w, 3, 12, 0.4, 1); w.kind = 'gravel'; } });
    return JSON.stringify(out);`));
  const said = (...k) => k.map((n) => `${n} ${S[n].db} dB round ${S[n].middle} Hz`).join(', ');
  const over = (a, b) => S[a].middle / S[b].middle;
  check(`the ${kind} car's tyres: silent while they grip, and louder the further they are dragged`, S.grips.db < -70 && S.wide.db > S.edge.db + 3.5, said('grips', 'edge', 'wide'));
  check('the front scrubs low and the tail howls over it', over('tail', 'wide') > (kind === 'race' ? 1.35 : 1.12), said('wide', 'tail'));
  check('a tyre with little of the car on it is quieter, and higher', S.light.db < S.tail.db - 1.4 && over('light', 'tail') > 1.06, said('tail', 'light'));
  check('one that is locked shrieks where the same one across the road scrubs, and two that spin are higher than a slide', over('locked', 'wide') > 1.18 && over('spin', 'tail') > 1.12, said('wide', 'locked', 'tail', 'spin'));
  check('grass is one thing to roll on and another to be dragged over, and stones another', S.torn.db > S.grass.db + 5 && over('torn', 'grass') > 1.6 && over('stones', 'torn') > 1.5, said('grass', 'torn', 'stones'));
}

/*
 * WHAT THE DRIFT CARS SOUND LIKE (src/car/carsound.js), rendered without a
 * loudspeaker: the note is the firing of the engine that is in that car, it
 * is not all boom, the limiter is a stutter and not a silence, a slide is
 * heard over the engine, and none of it is over full scale.
 */
async function sceneDriveSound() {
  console.log('drivesound: the drift cars, rendered offline');
  const page = await openPage({ root: ROOT, width: 640, height: 400, url: '/index.html?unlock=1' });
  const { ev } = asks(page);
  try {
    const said = JSON.parse(await ev(`
      const { CarSound } = await import('/src/car/carsound.js');
      const { DRIFT_CARS } = await import('/src/car/specs-drift.js');
      const { Drive } = await import('/src/game/drift/drive.js');
      const { CarModel, CAR_STEP } = await import('/src/car/carmodel.js');
      const RATE = 44100;
      const play = async (spec, secs, hear) => {
        const oc = new OfflineAudioContext(1, Math.round(secs * RATE), RATE);
        const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
        const snd = new CarSound({ ctx, preMaster: oc.destination, enabled: true, mix: { effects: 1, wind: 0.5 } }, { voice: spec.voice, redline: spec.redline });
        for (let i = 0; i < secs * 60 - 1; i += 1) {
          oc.suspend(Math.max(0.001, i / 60)).then(() => { snd.frame(1000 / 60, hear(i), false); oc.resume(); });
        }
        return (await oc.startRendering()).getChannelData(0);
      };
      const at = (d, from, n, hz) => { let a = 0; let b = 0; const w = 2 * Math.PI * hz / RATE; for (let i = 0; i < n; i += 1) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); a += d[from + i] * h * Math.cos(w * i); b += d[from + i] * h * Math.sin(w * i); } return Math.sqrt(a * a + b * b) / n; };
      const rms = (d, a, b) => { let q = 0; for (let i = a; i < b; i += 1) q += d[i] * d[i]; return Math.sqrt(q / (b - a)); };
      const out = {};
      for (const id of Object.keys(DRIFT_CARS)) {
        const spec = DRIFT_CARS[id];
        const cyl = { six: 6, four: 4, eight: 8 }[spec.voice];
        const steady = { rpm: 6000, load: 1, boost: 0.6, blow: 0, cut: 0, gear: 3, v: 25, howl: 0, loose: 0, scrape: 0, crowd: 0, kerb: 0, pop: false };
        const d = await play(spec, 1.5, () => steady);
        const fire = 6000 / 60 * cyl / 2;
        const N = RATE;
        const F = at(d, 20000, N, fire);
        let low = 0;
        for (let hz = 30; hz < fire * 0.6; hz += 10) low = Math.max(low, at(d, 20000, N, hz));
        /* and a car held on its limiter, as the game's own page hears it */
        const car = new CarModel(spec, { ground: (x, z, o) => { o.grip = 1; o.rough = 0; o.drag = 0; o.kind = 'tarmac'; } });
        const e = { car, scrape: 0 };
        const cuts = [];
        const I = { throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 1, shift: 0 };
        const lim = await play(spec, 2, () => { for (let t = 0; t < 1 / 60; t += CAR_STEP) car.step(CAR_STEP, I); const h = Drive.prototype.heard.call(null, e); cuts.push(h.cut); return h; });
        let turns = 0;
        for (let i = 61; i < cuts.length; i += 1) turns += cuts[i] !== cuts[i - 1] ? 1 : 0;
        const parts = []; for (let i = RATE; i < lim.length - 900; i += 882) parts.push(rms(lim, i, i + 882));
        /* WHAT A TYRE SAYS when it is thrown sideways, and nothing else: how far
         * under the loudest third of an octave of it the others are, dB */
        const tyre = { ...steady, load: 0, rpm: 600, v: 0, boost: 0, howl: undefined, pushF: 0, skidF: 0, pushL: 4.5, skidL: 11, pushR: 4, skidR: 10, spin: 6 };
        const cry = await play(spec, 2.6, () => tyre);
        const band = (hz) => { let q = 0; for (let f = hz * 0.95; f < hz * 1.05; f += 11) for (let i = 0; i < 6; i += 1) q += at(cry, 22050 + i * 14000, 8192, f) ** 2 / Math.ceil(hz * 0.1 / 11); return 10 * Math.log10(q); };
        let top = -999; let f0 = 0;
        for (let hz = 450; hz < 1300; hz *= 1.05) { const q = band(hz); if (q > top) { top = q; f0 = hz; } }
        const choir = [0.5, 0.7, 1.4, 2, 4].map((k) => Math.round(top - Math.max(band(f0 * k * 0.95), band(f0 * k), band(f0 * k * 1.05))));
        const slide = await play(spec, 1, () => ({ ...steady, load: 0.3, howl: 11 }));
        const quiet = await play(spec, 1, () => ({ ...steady, load: 0.3 }));
        let peak = 0; for (const q of [d, lim, slide]) for (const x of q) { if (!(Math.abs(x) <= peak)) peak = Math.abs(x); }
        out[id] = { choir, f0: Math.round(f0), voice: spec.voice, redline: spec.redline, cyl, fire, low: +(low / F).toFixed(2), turns, swing: +(Math.max(...parts) / Math.min(...parts)).toFixed(1), slide: +(rms(slide, 20000, 44000) / rms(quiet, 20000, 44000)).toFixed(2), peak: +(peak * 0.6).toFixed(2) };
      }
      return JSON.stringify(out);`));
    const all = Object.values(said);
    check('every car has an engine of its own to hear', new Set(all.map((q) => q.voice)).size === all.length, all.map((q) => q.voice).join(', '));
    for (const [id, q] of Object.entries(said)) {
      check(`${id}: the note is its engine firing, with no boom under it`, q.low < 0.5, JSON.stringify(q));
      const on = [];
      for (const at of [0.62, 0.8, 0.97]) {
        on.push(await hearEngine(ev, { ...q, level: 0.6 }, at, 1));
      }
      const out = outBy(on);
      check(`${id}: from its rumble to its hiss it has what a real one through an open pipe has`, out.every((v) => v === 0), `${on[1].octaves.map((v) => v.toFixed(0)).join(' ')}${out.some((v) => v) ? `, out by ${out.map((v) => v.toFixed(1)).join(' ')}` : ''}`);
      const [under, below, above, octave, high] = q.choir;
      check(`${id}: its tyres are a choir and not a hiss`, q.f0 > 600 && q.f0 < 1150 && under >= 15 && below >= 9 && above >= 9 && octave >= 5 && octave <= 20 && high >= 14, `round ${q.f0} Hz, and under that by ${q.choir.join(', ')} dB at a half, 0.7, 1.4, 2 and 4 of it`);
      check(`${id}: the limiter stutters`, q.turns > 12 && q.swing > 1.6, `${q.turns} times in a second, ${q.swing} to 1`);
      check(`${id}: a slide is heard over the engine`, q.slide > 1.15, `${q.slide} to 1`);
      check(`${id}: under full scale, as loud as the game plays it`, q.peak < 0.95, String(q.peak));
    }
    await tyresSay(ev, 'drift');
  } finally {
    await page.close();
  }
}

/*
 * WHAT A RACE CAR SOUNDS LIKE, against race cars. The loudest eighth of five
 * recordings made beside GT3 races (freesound.org 802540, 802541, 275191,
 * 556039 and 350677, at four circuits), octave by octave from 63 Hz, each
 * octave's share of the whole in decibels: the least and the most of the five. Nothing of them is
 * in the game, only these numbers.
 */
const GT3_HEARD = [[-30.4, -12.2], [-11.5, -2.9], [-10.5, -4.7], [-14.6, -4], [-17.4, -5.3], [-14.9, -7.5], [-18.4, -13.1], [-28.9, -18.5]];

/*
 * THE TAB PUT AWAY with a race on (2026-12-23): a hidden page has no frames, a
 * game's sound is set once a frame, and a race car held its last note for as
 * long as its driver was in another tab. And nothing is left behind by getting
 * in and out: a drift car's paint was, two megabytes a time.
 */
async function sceneAway() {
  console.log('away: the tab put away with a car at full throttle');
  const page = await openPage({
    root: ROOT, width: 640, height: 400, url: '/index.html?unlock=1',
    /* headless Chromium never hides a page, so it is told that it has */
    seed: [`(() => {
      let hid = false; let held = []; const raf = window.requestAnimationFrame.bind(window);
      Object.defineProperty(document, 'hidden', { get: () => hid });
      Object.defineProperty(document, 'visibilityState', { get: () => (hid ? 'hidden' : 'visible') });
      window.requestAnimationFrame = (f) => { if (hid) { held.push(f); return -1; } return raf(f); };
      window.__hide = (on) => { hid = on; document.dispatchEvent(new Event('visibilitychange')); if (!on) { const l = held; held = []; l.forEach((f) => raf(f)); } };
    })();`],
  });
  const { ev, until } = asks(page);
  /* what comes out of the speakers, the music put aside, in dBFS */
  const loud = (ms) => ev(`const A = window.__audio; if (!window.__an) { window.__an = A.ctx.createAnalyser(); window.__an.fftSize = 16384; A.master.connect(window.__an); } A.setMusicEnabled(false);
    await new Promise((r) => setTimeout(r, ${ms})); const d = new Float32Array(16384); window.__an.getFloatTimeDomainData(d); return Math.round(20 * Math.log10(Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length) + 1e-6));`);
  const getIn = async (card) => {
    await until("return Boolean(window.__ui && window.__ui.screen === 'title')", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 8000);
    await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
    await until("return Boolean(document.querySelector('.tp-page'))", 30000);
    await sleep(500);
    await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
    await until("return Boolean(window.__ride() && document.querySelector('.gs.is-setup .gs-go'));", 150000);
    await sleep(400);
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
  };
  const leave = async () => {
    await ev("window.__ui.act('pause'); return 1;");
    await sleep(400);
    await ev("window.__ui.act('title'); return 1;");
    await until("return window.__ride() === null && window.__ui.screen === 'title'", 20000);
    await sleep(1500);
  };
  try {
    await until('return !!window.__shellReady', 120000);
    await page.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 4, y: 4, button: 'left', clickCount: 1 }, page.sessionId);
    await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 4, y: 4, button: 'left', clickCount: 1 }, page.sessionId);
    await getIn('mg-gtring');
    const w = (type) => page.cdp.send('Input.dispatchKeyEvent', { type, key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
    await w('keyDown');
    await sleep(3500);
    const going = await loud(300);
    await ev('window.__hide(true); return 1;');
    const away = await loud(900);
    await w('keyUp');
    await ev('window.__hide(false); return 1;');
    const back = await loud(1200);
    await ev("window.__ui.act('resume'); return 1;");
    const again = await loud(1500);
    check('the engine is heard on the road', going > -50, `${going} dBFS`);
    check('and is silent in the time the tab is away', away < -75, `${away} dBFS`);
    check('and on the pause it comes back to', back < -75 && await ev("return window.__ride() !== null"), `${back} dBFS`);
    check('and heard again when the race goes on', again > -50, `${again} dBFS`);
    await leave();
    const weigh = async () => {
      for (let i = 0; i < 3; i += 1) {
        await page.cdp.send('HeapProfiler.collectGarbage', {}, page.sessionId);
        await sleep(150);
      }
      return ev('const m = window.__gpuMemory(); return { heap: performance.memory.usedJSHeapSize / 1e6, shapes: m.geometries, pictures: m.textures, programs: m.programs };');
    };
    /* the menu's own world draws a thing or two for the first time as late as
     * the third visit, so what is held level is the fourth and the sixth */
    const was = [];
    for (let i = 0; i < 6; i += 1) {
      await getIn('mg-drive');
      await sleep(1500);
      await leave();
      was.push(await weigh());
    }
    const [, , , a, , b] = was;
    check('in and out of a drift car leaves no shape, picture or program', a.shapes === b.shapes && a.pictures === b.pictures && a.programs === b.programs, JSON.stringify([a, b]));
    check('nor its paint', b.heap - a.heap < 2.4, `${was.map((q) => q.heap.toFixed(1)).join(', ')} MB`);
    check('no errors on the page', pageErrors(page).length === 0, pageErrors(page).slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* A sound at 22050 a second: its octaves, how much of 150 Hz to 3 kHz stands
 * up as notes, and its firing note over whatever sounds below it. */
function heardAs(x, fire) {
  const N = 4096;
  const P = new Float64Array(N / 2);
  let notes = 0;
  let of = 0;
  for (let s = 0; s + N <= x.length; s += N / 2) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < N; i += 1) {
      let r = 0;
      for (let b = 0; b < 12; b += 1) {
        r |= ((i >> b) & 1) << (11 - b);
      }
      re[r] = x[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    }
    for (let w = 2; w <= N; w *= 2) {
      for (let k = 0; k < w / 2; k += 1) {
        const c = Math.cos((2 * Math.PI * k) / w);
        const d = -Math.sin((2 * Math.PI * k) / w);
        for (let i = k; i < N; i += w) {
          const j = i + w / 2;
          const a = re[j] * c - im[j] * d;
          const b = re[j] * d + im[j] * c;
          re[j] = re[i] - a;
          im[j] = im[i] - b;
          re[i] += a;
          im[i] += b;
        }
      }
    }
    const p = re.subarray(0, N / 2).map((v, i) => v * v + im[i] * im[i]);
    for (let i = 0; i < N / 2; i += 1) {
      P[i] += p[i];
    }
    for (let i = 28; i < 557; i += 1) {
      const round = Array.from(p.subarray(Math.max(28, i - 31), i + 32)).sort((a, b) => a - b);
      of += p[i];
      notes += p[i] > 4 * round[round.length >> 1] ? p[i] : 0;
    }
  }
  const step = 22050 / N;
  const all = GT3_HEARD.map((_, k) => P.reduce((a, v, i) => a + (i * step >= (62.5 * 2 ** k) / Math.SQRT2 && i * step < 62.5 * 2 ** k * Math.SQRT2 ? v : 0), 0));
  const sum = all.reduce((a, b) => a + b);
  const top = (a, b) => P.subarray(Math.floor(a / step), Math.ceil(b / step)).reduce((m, v) => Math.max(m, v), 0);
  return {
    octaves: all.map((v) => 10 * Math.log10(v / sum)), notes: notes / of, over: 10 * Math.log10(top(fire - 9, fire + 9) / top(40, fire * 0.92)),
  };
}

/* An engine held at a share of its red line, as it is heard. */
async function hearEngine(ev, car, at, load) {
  const x = JSON.parse(await ev(`
    const { CarSound } = await import('/src/car/carsound.js');
    const oc = new OfflineAudioContext(1, 44100 * 1.9, 44100);
    const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
    const snd = new CarSound({ ctx, preMaster: oc.destination, enabled: true, mix: { effects: 1, wind: 0 } }, { voice: '${car.voice}', redline: ${car.redline}, level: ${car.level} });
    snd.frame(1000 / 60, { rpm: ${car.redline * at}, load: ${load}, boost: 0, blow: 0, cut: 0, gear: 1, v: 0, howl: 0, loose: 0, scrape: 0, crowd: 0, kerb: 0, pop: false }, false);
    const d = (await oc.startRendering()).getChannelData(0);
    const out = [];
    for (let i = 13230; i + 1 < d.length; i += 2) out.push(Math.round((d[i] + d[i + 1]) * 16384));
    return JSON.stringify(out);`)).map((v) => v / 32768);
  return {
    ...heardAs(x, ((car.redline * at) / 60) * (car.cyl / 2)), rms: 10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length), peak: x.reduce((a, v) => Math.max(a, Math.abs(v)), 0),
  };
}

/* An octave at a time, over the revs: within 3 dB of what the five have. The
 * two lowest are only held from above: what is down there beside a race is the
 * wind and the lorries as well as the car. */
function outBy(on) {
  return GT3_HEARD.map(([a, b], k) => {
    const v = on.reduce((q, o) => q + o.octaves[k], 0) / on.length;
    return k > 1 && v < a - 3 ? v - a : (v > b + 3 ? v - b : 0);
  });
}

async function sceneGtSound() {
  console.log('gtsound: the race cars\' engines, against recordings of real ones');
  const page = await openPage({ root: ROOT, width: 640, height: 400, url: '/index.html?unlock=1' });
  const { ev } = asks(page);
  try {
    /* heard at the level the voices were fitted at. How loud the game plays
     * them beside a quad is scripts/loud-check.js's, which reads the speakers */
    const cars = JSON.parse(await ev("const m = await import('/src/car/specs-gt3.js'); return JSON.stringify(m.GT3_ORDER.map((id) => ({ id, level: 0.6, voice: m.GT3_VOICE[m.GT3_CARS[id].engine], redline: m.GT3_CARS[id].redline, cyl: { v8: 8, v10: 10, flat6: 6, i6t: 6 }[m.GT3_CARS[id].engine] })));"));
    for (const car of cars) {
      const on = [];
      for (const at of [0.62, 0.8, 0.97]) {
        on.push(await hearEngine(ev, car, at, 1));
      }
      const off = await hearEngine(ev, car, 0.8, 0);
      const out = outBy(on);
      const said = on[1].octaves.map((v) => v.toFixed(0)).join(' ');
      check(`${car.id}: from its rumble to its hiss it has what a real one has`, out.every((v) => v === 0), `${said}${out.some((v) => v) ? `, out by ${out.map((v) => v.toFixed(1)).join(' ')}` : ''}`);
      check(`${car.id}: notes with a rush over them, not an organ and not a hiss`, on.every((o) => o.notes > 0.6 && o.notes < 0.92), on.map((o) => o.notes.toFixed(2)).join(', '));
      check(`${car.id}: it sings at its own firing note`, on.every((o) => o.over > 1), on.map((o) => `${o.over.toFixed(1)} dB`).join(', '));
      check(`${car.id}: loud, and under full scale`, on.every((o) => o.peak < 0.95 && o.rms > -20 && o.rms < -11), on.map((o) => `${o.rms.toFixed(1)} dB, peak ${o.peak.toFixed(2)}`).join('; '));
      check(`${car.id}: and off the power it shuts up`, off.rms < on[1].rms - 5, `${(on[1].rms - off.rms).toFixed(1)} dB down`);
    }
    /* The car and its tyres are what is heard, and the tyres say what they do:
     * a real model driven, and what comes of it played with a part of it
     * unplugged at a time. The tyres were fed the road's speed once, and
     * howled down every straight. */
    const mix = JSON.parse(await ev(`
      const { CarSound, heardOf } = await import('/src/car/carsound.js');
      const { CarModel, CAR_STEP } = await import('/src/car/carmodel.js');
      const { GT3_CARS, GT3_VOICE } = await import('/src/car/specs-gt3.js');
      const spec = GT3_CARS.tengu; const ground = (x, z, o) => { o.grip = 1; o.rough = 0; o.drag = 0; o.kind = 'tarmac'; };
      const PARTS = { engine: (s) => [s.engine], tyres: (s) => [s.dull, s.scrub.g], air: (s) => [s.wash.g, s.wind.g] };
      const run = async (speed, input, part, wait = 0.7) => {
        const m = new CarModel(spec, { ground }); Object.assign(m.aids, { abs: 0, tc: 0, esc: 0, steer: 0 }); m.reset({ x: 0, z: 0, hx: 1, hz: 0, speed });
        const oc = new OfflineAudioContext(1, 44100 * 1.6, 44100);
        const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
        const snd = new CarSound({ ctx, preMaster: oc.destination, enabled: true, mix: { effects: 1, wind: 0.5 } }, { voice: GT3_VOICE[spec.engine], redline: spec.redline, level: 0.36 });
        for (const k of Object.keys(PARTS)) if (k !== part) PARTS[k](snd).forEach((n) => n.disconnect());
        const h = { loose: 0, scrape: 0, crowd: 0, kerb: 0, pop: false, inside: 0 };
        for (let i = 0; i < 95; i += 1) oc.suspend(Math.max(0.001, i / 60)).then(() => { for (let t = 0; t < 1 / 60; t += CAR_STEP) m.step(CAR_STEP, { throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, ...input }); snd.frame(1000 / 60, heardOf(m, h), false); oc.resume(); });
        const d = (await oc.startRendering()).getChannelData(0); let q = 0; let n = 0; let top = 0; for (let i = Math.round(44100 * wait); i < d.length; i += 1) { q += d[i] * d[i]; n += 1; top = Math.max(top, Math.abs(d[i])); }
        return +(10 * Math.log10(q / n + 1e-12)).toFixed(1);
      };
      const all = async (...a) => ({ engine: await run(...a, 'engine'), tyres: await run(...a, 'tyres'), air: await run(...a, 'air') });
      return JSON.stringify({ flat: await all(58, { throttle: 1 }), roll: await all(45, { throttle: 0.25 }), wide: await all(38, { throttle: 0.3, steer: 1 }), lock: await all(40, { brake: 1 }) });`));
    const { flat, roll, wide, lock } = mix;
    check('flat out it is the engine that is heard, over the road and the wind', flat.engine > flat.air + 6, JSON.stringify(flat));
    check('rolling straight its tyres have nothing to say', roll.tyres < roll.engine - 18, JSON.stringify(roll));
    check('asked for too much of a bend they are as much to hear as the engine', wide.tyres > wide.engine - 5 && wide.tyres > wide.air + 5, JSON.stringify(wide));
    check('and locked under the brakes they are over it', lock.tyres > lock.engine && lock.tyres > roll.tyres + 18, JSON.stringify(lock));
    /* what it comes back off: a wall on one side is heard on that side, both
     * of them and a roof make it no more than a little louder, and under a
     * roof it goes on after it has stopped */
    const back = JSON.parse(await ev(`
      const { CarSound } = await import('/src/car/carsound.js');
      const run = async (o) => {
        const oc = new OfflineAudioContext(2, 44100 * 1.6, 44100);
        const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
        const snd = new CarSound({ ctx, preMaster: oc.destination, enabled: true, mix: { effects: 1, wind: 0.5 } }, { voice: 'gt10', redline: 8500, level: 0.36, echo: true });
        const h = { rpm: 7000, load: 1, boost: 0, blow: 0, cut: 0, gear: 4, v: 45, loose: 0, scrape: 0, crowd: 0, kerb: 0, inside: 0, pushF: 0, skidF: 0, pushL: 0, skidL: 0, pushR: 0, skidR: 0, spin: 0, abs: 0, ...o };
        for (let i = 0; i < 90; i += 1) oc.suspend(Math.max(0.001, i / 60)).then(() => { snd.frame(1000 / 60, h, false); if (i === 66) { snd.engine.disconnect(); snd.wash.g.disconnect(); snd.wind.g.disconnect(); snd.whineG.disconnect(); } oc.resume(); });
        const b = await oc.startRendering(); const db = (d, x, y) => { let q = 0; for (let i = Math.round(44100 * x); i < 44100 * y; i += 1) q += d[i] * d[i]; return +(10 * Math.log10(q / ((y - x) * 44100) + 1e-12)).toFixed(1); };
        const [l, r] = [b.getChannelData(0), b.getChannelData(1)]; let top = 0; for (const v of l) top = Math.max(top, Math.abs(v)); return { l: db(l, 0.6, 1.05), r: db(r, 0.6, 1.05), tail: db(l, 1.16, 1.24), top: +top.toFixed(2) };
      };
      return JSON.stringify({ open: await run({ wallL: 14, wallR: 14 }), left: await run({ wallL: 2.2, wallR: 14 }), between: await run({ wallL: 2.2, wallR: 2.6 }), roof: await run({ wallL: 14, wallR: 14, roof: 1 }) });`));
    check('beside a wall the car comes back from that side of it', back.left.l > back.left.r + 0.4 && Math.abs(back.open.l - back.open.r) < 0.2, JSON.stringify([back.open, back.left]));
    check('between two, and under a roof, it is fuller and not much louder', back.between.l < back.open.l + 4 && back.roof.l > back.open.l && back.roof.l < back.open.l + 4 && back.roof.top < 0.95, JSON.stringify([back.between, back.roof]));
    check('and under a roof it goes on for a moment', back.roof.tail > back.open.tail + 15, `${back.roof.tail} and ${back.open.tail} dB`);
    /* A hard stop the way it is driven, with the brakes' own help: three
     * seconds of it changed what came out of the speakers by one decibel on
     * the owner's machine, and that is where a race car's tyres are heard. It
     * is heard at the end of the game's own chain and from a foot that was
     * flat, for a race car on the power is loud in that band itself: from
     * seven tenths of the pedal and off the car's own wire this said five
     * decibels where the page had one. */
    const stop = JSON.parse(await ev(`
      const { CarSound, heardOf } = await import('/src/car/carsound.js');
      const { CarModel, CAR_STEP } = await import('/src/car/carmodel.js');
      const { GT3_CARS, GT3_VOICE } = await import('/src/car/specs-gt3.js');
      const { AIDS } = await import('/src/game/gt/help.js');
      const { MotorAudio } = await import('/src/render/audio.js');
      const { LOUD } = await import('/src/game/gt/gt.js');
      const SR = 44100; const ground = (x, z, o) => { o.grip = 1; o.rough = 0; o.drag = 0; o.kind = 'tarmac'; }; const out = {};
      const band = async (buf, lo, hi) => { const c = new OfflineAudioContext(1, buf.length, SR); const s = c.createBufferSource(); s.buffer = buf; let n = s; for (const [t, f] of [['highpass', lo], ['highpass', lo], ['lowpass', hi], ['lowpass', hi]]) { const q = c.createBiquadFilter(); q.type = t; q.frequency.value = f; n.connect(q); n = q; } n.connect(c.destination); s.start(); return (await c.startRendering()).getChannelData(0); };
      const db = (d, a, b) => { let q = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i += 1) q += d[i] * d[i]; return +(10 * Math.log10(q / ((b - a) * SR) + 1e-12)).toFixed(1); };
      for (const car of Object.keys(GT3_CARS)) {
        const spec = GT3_CARS[car]; const m = new CarModel(spec, { ground }); Object.assign(m.aids, AIDS[1]); m.auto = true; m.reset({ x: 0, z: 0, hx: 1, hz: 0, speed: 51 });
        const oc = new OfflineAudioContext(1, SR * 3, SR);
        const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
        const A = new MotorAudio(); A.attach(ctx, oc.destination); A.enabled = true; A.master.gain.value = 1;
        const snd = new CarSound(A, { voice: GT3_VOICE[spec.engine], redline: spec.redline, level: LOUD });
        const h = { loose: 0, scrape: 0, crowd: 0, kerb: 0, pop: false, inside: 0 };
        for (let i = 0; i < 179; i += 1) oc.suspend(Math.max(0.001, i / 60)).then(() => { for (let t = 0; t < 1 / 60; t += CAR_STEP) m.step(CAR_STEP, { throttle: i < 60 ? 1 : 0, brake: i < 60 ? 0 : 1, steer: 0, hand: 0, clutch: 0, shift: 0 }); snd.frame(1000 / 60, heardOf(m, h), false); oc.resume(); });
        const buf = await oc.startRendering(); const d = buf.getChannelData(0); const b = await band(buf, 1000, 4000);
        let top = 0; for (const x of d) top = Math.max(top, Math.abs(x));
        /* the tyres' band a hundredth of a second at a time, and how much of
         * its coming and going is at the brakes' own pace */
        const e = []; for (let t = 1.4; t < 2.7; t += 0.01) e.push(10 ** (db(b, t, t + 0.01) / 20));
        const mean = e.reduce((a, v) => a + v, 0) / e.length; const at = (hz) => { let x = 0; let y = 0; e.forEach((v, i) => { x += (v - mean) * Math.cos(2 * Math.PI * hz * i * 0.01); y += (v - mean) * Math.sin(2 * Math.PI * hz * i * 0.01); }); return (2 * Math.hypot(x, y)) / e.length / mean; };
        out[car] = { all: db(d, 1.3, 2.9) - db(d, 0.4, 1), tyres: db(b, 1.3, 2.9) - db(b, 0.4, 1), top, bites: Math.max(...[12, 12.5, 13, 13.5, 14].map(at)) };
      }
      return JSON.stringify(out);`));
    /* Another car goes by, as 37 passes recorded at three circuits have it
     * (Goodwood is freesound.org 462191, CC0): two seconds off its hiss is
     * down by some fourteen decibels more than its rumble. It was one knob for all of
     * it, and a car far off was a near one played quietly. The gears are in
     * there too: a crack for one more, and bangs off the power. */
    const by = JSON.parse(await ev(`
      const { PassingCar } = await import('/src/car/passing.js');
      const SR = 44100; const out = {};
      const go = async (car, each) => {
        const oc = new OfflineAudioContext(1, SR * 8, SR);
        const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
        const P = new PassingCar({ ctx, preMaster: oc.destination, enabled: true, mix: { effects: 1, wind: 0 } }, () => car, 0.8);
        let shots = 0; P.of(0).shot = () => { shots += 1; };
        P.d = each(0).d; P.frame(16, each(0), false);
        for (let t = 0.095; t < 7.9; t += 0.095) oc.suspend(t).then(() => { P.frame(95, each(t), false); oc.resume(); });
        const buf = await oc.startRendering();
        const band = async (lo, hi) => { const c = new OfflineAudioContext(1, buf.length, SR); const s = c.createBufferSource(); s.buffer = buf; let n = s; for (const [k, f] of [['highpass', lo], ['highpass', lo], ['lowpass', hi], ['lowpass', hi]]) { const q = c.createBiquadFilter(); q.type = k; q.frequency.value = f; n.connect(q); n = q; } n.connect(c.destination); s.start(); const d = (await c.startRendering()).getChannelData(0); const at = (a, b) => { let q = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i += 1) q += d[i] * d[i]; return 10 * Math.log10(q / ((b - a) * SR) + 1e-12); }; return +(at(3.8, 4.2) - at(1.8, 2.2)).toFixed(1); };
        return { low: await band(125, 500), high: await band(4000, 8000), shots };
      };
      const past = (t) => { const x = (t - 4) * 45; const d = Math.hypot(x, 6); return { k: 0, d, v: 45, side: x / d, slide: 0 }; };
      for (const [voice, redline] of [['gt10', 8650], ['gt8', 7200], ['gtflat', 9000], ['gt6t', 7000]]) {
        const car = { voice, redline };
        const steady = await go(car, (t) => ({ ...past(t), revs: 0.85, throttle: 1 }));
        const gears = await go(car, (t) => ({ ...past(4), revs: 0.75 + 0.22 * ((t % 2) / 2), throttle: 1 }));
        const lift = await go(car, (t) => ({ ...past(4), revs: 0.9 - 0.02 * t, throttle: 0 }));
        out[voice] = { low: steady.low, high: steady.high, quiet: steady.shots, gears: gears.shots, lift: lift.shots };
      }
      return JSON.stringify(out);`));
    const each = Object.values(by);
    check('another car two seconds off has lost far more of its hiss than of its rumble', each.every((q) => q.high - q.low > 8), each.map((q) => `${q.low} and ${q.high} dB`).join('; '));
    check('one more gear on the power is a crack, off it the pipe bangs, and flat out in one gear it does neither', each.every((q) => q.quiet === 0 && q.gears === 6 && q.lift > 12 && q.lift < 90), each.map((q) => `${q.gears}, ${q.lift}, ${q.quiet}`).join('; '));
    /* A pack goes by a quad: the two nearest engines are heard at once, for
     * no more asking than one was, and when they change places neither of
     * them is cut off to start again. */
    const pack = JSON.parse(await ev(`
      const { Flypast, PassingCar } = await import('/src/car/passing.js');
      const { P } = await import('/src/car/drawncar.js');
      const oc = new OfflineAudioContext(1, 44100, 44100);
      const ctx = new Proxy(oc, { get(t, k) { if (k === 'state') return 'running'; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set(t, k, v) { t[k] = v; return true; } });
      const audio = { ctx, preMaster: oc.destination, enabled: true, mix: { effects: 1, wind: 0 } };
      const VOICE = ['gt10', 'gt8', 'gt10', 'gtflat'];
      const bikes = VOICE.map((v, k) => { const pose = new Float32Array(64); pose[P.x] = -60 - 9 * k; pose[P.speed] = 40; pose[P.revs] = 0.8; pose[P.throttle] = 1; pose[P.hx] = 1; return { on: true, pose }; });
      const fly = new Flypast({ bikes: { bikes }, passing: (a, level) => new PassingCar(a, (k) => ({ voice: VOICE[k], redline: 8000 }), level) });
      const cam = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 6, 1] } };
      for (let i = 0; i < 400 && !fly.made; i += 1) fly.hear(audio, 34, cam, false);
      const log = []; for (const s of fly.car.sounds.values()) { s.frame = (dt, h, quiet) => { log.push([s.voiceName, quiet, h.near]); }; }
      let ticks = 0; const both = []; let cut = 0; const told = {};
      for (let t = 0; t < 4; t += 0.12) {
        for (const b of bikes) b.pose[P.x] += 40 * 0.12;
        log.length = 0; fly.hear(audio, 120, cam, false); ticks += log.length;
        for (const [v, quiet] of log) { if (quiet && t > 0.5 && t < 2) cut += v === 'gt10' || v === 'gt8' ? 1 : 0; told[v] = (told[v] || 0) + 1; }
        both.push(fly.ears.filter((e) => e.sound).length);
      }
      const ears = both.slice(5).every((n) => n === 2); fly.hear(audio, 120, cam, true); const after = fly.ears.filter((e) => e.sound).length; fly.dispose();
      return JSON.stringify({ made: fly.made, asked: ticks, of: both.length, ears, cut, told, after });`));
    check('in a pack two engines are heard, for no more asking than one', pack.ears && pack.asked <= pack.of + 4 && pack.after === 0, JSON.stringify(pack));
    check('and neither is cut off as they change places', pack.cut === 0, `${pack.cut}`);
    await tyresSay(ev, 'race');
    const say = (k) => Object.values(stop).map((q) => q[k].toFixed(2)).join(', ');
    check('hard on the brakes its tyres come up over the engine, by four decibels and more where they are heard', Object.values(stop).every((q) => q.tyres > 4), say('tyres'));
    check('in bites, as the brakes let go and take again', Object.values(stop).every((q) => q.bites > 0.12), say('bites'));
    check('and the whole of it is no great deal louder, nor over full scale', Object.values(stop).every((q) => q.all < 4 && q.top < 0.95), `${say('all')}; peaks ${say('top')}`);
  } finally {
    await page.close();
  }
  /* An engine is thirty nodes that play until they are told not to, and the
   * two rivals that are heard have one each: every race left theirs droning
   * under the menu, and the quad, for as long as the page was open. It is
   * faded before it is stopped, a sixth of a second, hence the wait. */
  const g = await garaged({
    width: 640,
    height: 400,
    seed: [`window.__live = new Set(); const S = AudioScheduledSourceNode.prototype;
      for (const K of [S, AudioBufferSourceNode.prototype]) { if (!Object.hasOwn(K, 'start')) continue; const go = K.start; K.start = function (...a) { if (this.loop || this instanceof OscillatorNode) window.__live.add(this); return go.apply(this, a); }; }
      const stop = S.stop; S.stop = function (...a) { window.__live.delete(this); return stop.apply(this, a); };`],
  });
  try {
    const under = await g.ev(`${GR} const A = window.__audio; const { music } = A; r.start(false); const on = music.under; r.quiet(); const off = music.under; await new Promise((ok) => setTimeout(ok, 500)); return { on, off };`);
    check('the pilot\'s music is under the race, and itself again after it', under.on > 0.2 && under.on < 0.6 && under.off === 1, JSON.stringify(under));
    const visits = await g.ev(`${GR} const out = []; const base = window.__live.size; let most = 0;
      for (let v = 0; v < 5; v += 1) { r.start(false); for (let i = 0; i < 40; i += 1) r.frame(1000 / 60, null, false); most = Math.max(most, window.__live.size - base); r.quiet(); await new Promise((ok) => setTimeout(ok, 400)); out.push(window.__live.size - base); }
      return JSON.stringify({ most, out });`);
    const { most, out } = JSON.parse(visits);
    check('after five races no engine is left running, one\'s own nor a rival\'s', most > 6 && out.every((n) => n === 0), visits);
  } finally {
    await g.page.close();
  }
}

/*
 * THE CIRCUITS FROM THE DRIFT CARD: its fourth road is the race cars' five
 * circuits, with the drift car on them and not a race car first, another
 * circuit is a row of the set up page, and a graphics setting changed from
 * the pause leaves the driver in the car they were in.
 */
async function sceneDriveRing() {
  console.log('drivering: the circuits from the drift card');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1' });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const on = (id, state) => until(`${R} return Boolean(r && r.parts && r.dh.id === '${id}' && r.state === '${state}');`, 150000);
  try {
    await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 5000);
    await ev("window.__ui.act('gate-drive'); return 1;");
    await until("return document.querySelectorAll('.tp-page .tp-card').length >= 5", 30000);
    await sleep(500);
    const film = "return [...document.querySelectorAll('.qp-btn')].some((b) => b.textContent === 'Film it' && b.offsetWidth > 0);";
    check('a road can be filmed from a quad', await ev(film));
    await ev("document.querySelector('.tp-card.is-rings').click(); return 1;");
    await until("return document.querySelectorAll('.tp-row').length === 2 && document.querySelectorAll('.tp-row b')[1].textContent.length > 3;", 20000);
    check('the circuits are a card after the roads', await ev("return document.querySelector('.tp-card.is-at > b').textContent;") === 'Race circuits');
    await ev(`window.__raced = 0; setInterval(() => { ${R} if (r && !r.parts) window.__raced += 1; }, 20);
      [...document.querySelectorAll('.qp-btn')].find((b) => b.textContent === 'Drive it yourself').click(); return 1;`);
    check('Drive is a drift car on one', await on('gtring', 'garage'));
    check('and never the race car first', await ev('return window.__raced;') === 0);
    await ev(`${R} r.prefs.mode = 'run'; r.relay(); r.sheet.draw(); return 1;`);
    const row = (name) => ev(`${R} const q = r.rows().find((v) => v.name === '${name}'); return q ? q.value : '';`);
    const turn = (name) => ev(`${R} r.sheet.turn(r.rows().findIndex((q) => q.name === '${name}'), 1); return 1;`);
    const was = await row('Stretch');
    for (let i = 0; i < 5 && await row('Track') !== 'Parco Veloce'; i += 1) {
      await turn('Track');
    }
    /* a run is whole laps until a stretch is picked (the owner, 2026-12-24:
     * "the drift game seems to end early") */
    check('the Track row turns, and a run there is the whole lap', await row('Track') === 'Parco Veloce' && was === 'The whole lap' && await row('Stretch') === was, `${was}, then ${await row('Stretch')}`);
    await turn('Stretch');
    check('until one of that circuit\'s own stretches is picked', await row('Stretch') === 'Chestnut Bend', await row('Stretch'));
    await turn('Stretch');
    check('and nothing is loaded for looking', await ev("return window.__map().id === 'gtring'"));
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    check('Drive is on the line there, on the stretch that was picked', await on('gtparco', 'wait') && await ev(`${R} return r.C.part;`) === 'Fountain Chicane', await ev(`${R} return r ? r.C.name : '';`));
    check('and it is the one the card opens again', await ev("return JSON.parse(localStorage.getItem('webfpv.drive.prefs.v1')).ring") === 'gtparco');
    /* in the middle of a cup, which is a battle and is not only that */
    await ev("const r = window.__ride(); r.prefs.cup = { on: r.C.id, at: 1, lost: 0 }; localStorage.setItem('webfpv.drive.prefs.v1', JSON.stringify(r.prefs)); r.begin('cup'); return 1;");
    await ev("window.__first = window.__ride(); window.__ui.act('pause'); const s = window.__ui.settings; s.graphicsAuto = false; s.graphics = s.graphics === 'low' ? 'medium' : 'low'; window.__ui.onSettings(s); return 1;");
    await until(`return window.__map().ready && window.__map().graphics === window.__ui.settings.graphics && !window.__ride();`, 150000);
    await ev("window.__ui.act('resume'); return 1;");
    check('a graphics setting leaves them in the drift car', await until(`${R} return Boolean(r && r !== window.__first && r.parts && r.dh.id === 'gtparco');`, 150000) && await ev('return window.__raced;') === 0, String(await ev('return window.__raced;')));
    check('and in the race of the cup they were in', await ev(`${R} return Boolean(r.mode === 'battle' && r.cup && r.cup.at === 1);`), await ev(`${R} return JSON.stringify([r.mode, r.cup]);`));
    const errs = pageErrors(page);
    check('no errors on the page, nor from a shader', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* A bot steers with the front wheels, as a real wheel does. The hands of
 * everybody else ask for an angle (src/game/drift/hold.js), so what turns the
 * one into the other stands aside while a bot has the car. */
const BARE = 'r.hold.step = (dt, car, ask) => { r.me.input.most = 0; return ask.steer; };';

/*
 * THE DRIFT CARS, DRIVEN (src/game/drift/, the owner, 2026-12-22: "i want
 * the same treatment for the drift cars"). From the card through the road
 * page and the garage to a judged run, its verdict and its film, a tandem
 * battle, a pad with no mouse beside it, and out again.
 */
async function sceneDrive() {
  console.log('drive: from the card to the verdict');
  /* on Drift Matsuri, a whole lap of it: what is asked of a run here is by
   * its length, and the free road is a short one */
  const page = await openPage({
    root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1', seed: ["localStorage.setItem('webfpv.tracks.last.v1', JSON.stringify({ drift: 'drift' }));"],
  });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const row = (action) => ev(`window.__ui.act('pause'); window.__ui.act('${action}'); return 1;`);
  const labels = () => ev("return window.__ui.items().map((i) => i.label).join(', ')");
  try {
    await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    const early = await ev("return performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /game\\/drift\\/(drive|take|bot|hud)|car\\/(carmodel|carsound)|gate\\/road-/.test(n)).join(' ')");
    check('nothing of it is fetched for a pilot on the cover', early === '', early);
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 5000);
    await ev("const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === 'mg-drive')); u.select(); return 1;");
    check('the card opens the page its track is picked on', await until("return document.querySelectorAll('.tp-page .tp-card').length >= 4", 30000));
    await sleep(500);
    /* Whatever is drawn between Drive and the garage has the loading screen
     * over it: the quad on its pad was seen for seconds first. */
    await ev(`window.__bare = 0; window.__watch = setInterval(() => { if (window.__ride()) { clearInterval(window.__watch); return; } const L = document.querySelector('#loading') || document.querySelector('.loading'); if (window.__ui.screen === 'flight' && L && (L.hidden || L.style.opacity === '0')) window.__bare += 1; }, 30);
      [...document.querySelectorAll('.df-page .qp-btn, .qp-btn')].find((b) => b.textContent === 'Drive it yourself').click(); return 1;`);
    const up = await until('return Boolean(window.__ride && window.__ride())', 180000);
    check('Drive is in the garage, with no quad to pick', up && await ev(`${R} return r.state === 'garage' && !document.querySelector('.qp-page') && window.__map().id === 'drift';`));
    if (!up) {
      return;
    }
    check('and nothing was shown of the quad on the way', await ev('return window.__bare') === 0, String(await ev('return window.__bare')));
    /* the garage, by the keys */
    const car = await ev(`${R} return r.prefs.car;`);
    check('which is the page every game has, with Drive under the cursor', await ev("return document.querySelectorAll('.gs.is-setup').length === 1 && document.querySelector('.gs .gs-go').classList.contains('is-on') && document.querySelector('.gs .gs-go').textContent === 'Drive';"));
    /* the Track row is over it: what it opens is sceneTracks' to press */
    await ev(`${R} r.sheet.at = r.rows().findIndex((q) => q.name === 'Car'); r.sheet.draw(); return 1;`);
    await page.tap('ArrowRight');
    check('the garage changes the car', await ev(`${R} return r.prefs.car !== '${car}' && r.drawn.me.body.id === r.prefs.car;`));
    await page.tap('ArrowLeft');
    await page.tap('ArrowDown');
    await page.tap('ArrowRight');
    check('and the paint', await ev(`${R} return r.prefs.livery === 1;`));
    await ev(`${R} while (r.prefs.mode !== 'run') r.sheet.turn(r.rows().findIndex((q) => q.name === 'Mode'), 1); return 1;`);
    /* What a run wants is made while this page is up (Drive.ready): made at
     * the press of Drive, it was a frame of a fifth of a second. */
    const wants = `${R} return r.isReady && Boolean(r.cabin && r.drawn.me.dents) && r.warmed.startsWith(r.me.id + ' ' + r.prefs.livery + ' ') ? r.warmed : '';`;
    check('the next run is made ready on this page', await until(wants, 10000), await ev(`${R} return [r.isReady, r.warmed, Boolean(r.cabin), Boolean(r.drawn.me.dents)].join(' ');`));
    check('what comes up in the middle of a run has been painted once, and is gone', await until(`${R} return !r.hud.rehearse() && !document.querySelector('.is-rehearsal');`, 4000));
    const t0 = await ev(`${R} window.__late = []; const w = r.env.warm; const c = r.cabin; r.env.warm = (...a) => { window.__late.push('warm'); return w(...a); };
      r.menuKey('Enter'); r.env.warm = w; if (r.cabin !== c) window.__late.push('cabin'); return r.state;`);
    check('Enter is on the line', t0 === 'wait', t0);
    check('and nothing is left to be made there', await ev('return window.__late.length') === 0, await ev("return window.__late.join(' ')"));
    const says = await ev(`${R} const { handsNow } = await import('/src/game/lesson.js'); const rig = { keys: { moved: false }, pad: { on: true } };
      return [handsNow({}, 'keys', rig, false, true), handsNow({ desk: true }, 'keys', rig, false, true), handsNow({ desk: true }, 'pad', rig, false, true)].join(' ');`);
    await page.tap('F9');
    const after = await ev("const { handsNow } = await import('/src/game/lesson.js'); return handsNow({}, 'keys', { keys: { moved: false }, pad: { on: true } }, false, false);");
    check('whoever pressed Drive on a keyboard is told the keys, a pad plugged in or not', says.endsWith('keys pad') && after === 'keys', `${says}, ${after}`);
    const named = await ev("const { AssistChip } = await import('/src/ui/assistchip.js'); const c = { desk: false, padAt: -Infinity }; const say = (who, moved) => AssistChip.prototype.hands.call(c, who, { pad: { moved } }); return [say('pad', false), say('pad', true), say('pad', false), say('keys', false), say('wheel', false)].join(' ');");
    check('and the Assists panel names N and M to them, until the pad is touched', named === 'keys pad pad keys wheel', named);
    await sleep(700);
    check('where nothing runs until the gas is used', await ev(`${R} return r.state === 'wait' && r.runMs === 0;`));
    /* What the first slide and the first look from the seat are drawn with is
     * made on the line (Drive.warm): made mid run, each was a late frame. */
    const made = JSON.parse(await ev(`${R}
      const { DriftBot, planOf } = await import('/src/game/drift/bot.js');
      const seen = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      const P = WebGL2RenderingContext.prototype; const out = []; const real = {};
      for (const k of ['linkProgram', 'texImage2D', 'texStorage2D']) { real[k] = P[k]; P[k] = function (...a) { out.push(k + ' at ' + Math.round(r.runMs)); return real[k].apply(this, a); }; }
      const bot = new DriftBot(r.C, planOf(r.C, 1), 3); r.held = false; const cam = r.prefs.cam; let smoke = 0;
      ${BARE} r.readHands = function () { const i = bot.drive(1 / 60, this.me.car, null); const I = this.me.input; I.throttle = i.throttle; I.brake = i.brake; I.steer = i.steer; I.hand = i.hand; I.clutch = 0; I.shift = 0; };
      for (let n = 0; n < 720; n += 1) { r.me.input.throttle = 1; r.frame(16.7, null, false); if (n % 40 === 0) await seen(); if (n === 600) r.prefs.cam = 'seat'; smoke = Math.max(smoke, r.me.pose[22], r.me.pose[23]); }
      for (const k of Object.keys(real)) P[k] = real[k];
      const C = r.cams.cabin; const q = [...r.me.pose]; const row = () => C.behind.offset.y; const mirror = [];
      for (const [much, n] of [[0, 200], [1, 40], [0, 200]]) { q[20] = 0.6; q[22] = much; q[23] = much; for (let i = 0; i < n; i += 1) C.set(q, 0.05); mirror.push(row()); }
      delete r.readHands; delete r.hold.step; r.prefs.cam = cam; const at = r.runMs; r.restart();
      let over = -99; const late = [];
      window.__mapScene().traverse((o) => { if (o.isMesh && !C.group.getObjectById(o.id)) over = over === -99 ? o.renderOrder : Math.min(over, o.renderOrder); });
      C.group.traverse((o) => { if (o.isMesh && (o.renderOrder >= over || o.material.transparent)) late.push(o.name || o.type); });
      return JSON.stringify({ out, smoke, at, mirror, over, late });`));
    check('no shader or picture is made in the first slide, nor from the seat', made.out.length === 0 && made.smoke > 0.2 && made.at > 9000, JSON.stringify(made));
    check('the seat is drawn before all it hides', made.late.length === 0 && made.over > -99, `${made.over} ${made.late.join(', ')}`);
    check('the smoke of a slide is in the mirrors, and gone after it', made.mirror[1] < made.mirror[0] - 0.2 && made.mirror[2] === made.mirror[0], JSON.stringify(made.mirror));
    /* Assisted drives the road by itself on the gas alone, and a first timer
     * held it for three laps and had not drifted: from the third bend each is
     * called, with the key for it, until there is a slide */
    const urged = JSON.parse(await ev(`${R}
      const said = []; const say = r.say; r.say = function (t, s) { if (/^Steer/.test(t)) said.push([t, s, Math.sign(r.aid.bot.bendAt(r.me.car))]); return say.apply(this, arguments); };
      const help = r.prefs.help; r.prefs.help = true; r.restart(); r.held = false; let steer = 0;
      ${BARE} r.readHands = function () { const I = this.me.input; I.throttle = 1; I.brake = 0; I.steer = steer; I.hand = 0; I.clutch = 0; I.shift = 0; };
      const go = (n) => { for (let i = 0; i < n; i += 1) r.frame(16.7, null, false); };
      go(1500); const alone = said.length; const none = r.me.judge.best;
      for (let i = 0; i < 1500; i += 1) { steer = r.aid.bot.bendAt(r.me.car); go(1); }
      const then = said.length; const best = r.me.judge.best; go(900);
      delete r.readHands; delete r.hold.step; delete r.say; r.prefs.help = help; r.restart();
      return JSON.stringify({ said, alone, none, then, best, after: said.length });`));
    check('bends let go by without a slide are called, the way they go and on what key', urged.alone >= 1 && urged.none === 0 && urged.said.every(([t, s, way]) => t.includes(way > 0 ? 'right' : 'left') && /Hold .+ and stay on the gas/.test(s)), JSON.stringify(urged).slice(0, 300));
    check('and no more once there is one', urged.best >= 150 && urged.after === urged.then, `${urged.best}, ${urged.then} then ${urged.after}`);
    await until(`${R} return r.state === 'wait';`, 3000);
    await page.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87,
    }, page.sessionId);
    await onePaint(ev);
    const SEE = 'r.fx.material.uniforms.uSee.value';
    check('smoke is kept out of the way between the driver and their own car', await until(`${R} return r.prefs.cam === 'chase' && ${SEE} > 3 && ${SEE} < 9;`, 4000), await ev(`${R} return ${SEE};`));
    check('W drives it off', await until(`${R} return r.state === 'run' && r.me.car.speed > 2;`, 30000), await ev(`${R} return [r.state, r.me.car.speed.toFixed(1), r.runMs, Object.values(r.me.input).join(' '), document.hasFocus(), (document.activeElement || {}).tagName].join(' '); `));
    check('and the quad has not taken off', await ev('return Boolean(window.__craftState().landed && !window.__craftState().flownThisRun);'));
    await page.cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87,
    }, page.sessionId);
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await sleep(300);
    const at = () => ev(`${R} return [r.runMs, r.me.car.x, r.me.car.z].join(' ');`);
    const held = await at();
    await sleep(700);
    check('the pause holds the car and the clock', await at() === held);
    const rows = await labels();
    check('and its rows are the ones every game has', PAUSE_ROWS.test(rows) && /Gears/.test(rows), rows);
    await ev("window.__ui.act('resume'); return 1;");
    const cam = await ev(`${R} return r.prefs.cam;`);
    await row('ride-cam');
    check('Change the camera does', await ev(`${R} return r.prefs.cam !== '${cam}';`));
    await row('ride-steady');
    check('Automatic or Manual changes the box', await ev(`${R} return r.prefs.auto === false && r.me.car.auto === false;`));
    await row('ride-steady');
    /* Somebody new, on the page's own keys: the gas held all the way and a key
     * held into each bend, which is all the line on the screen says to do. */
    const first = JSON.parse(await ev(`${R} const K = window.__input.keys; r.begin('run'); r.held = false; let n = 0; const saw = [];
      const say = r.say; r.say = function (t, ...a) { saw.push(t); return say.call(this, t, ...a); };
      while (r.state !== 'done' && n < 8000) { K.add('KeyW'); const b = r.aid.bot.bendAt(r.me.car); for (const [k, w] of [['KeyA', -1], ['KeyD', 1]]) { if (b === w) K.add(k); else K.delete(k); } r.frame(16.7, null, false); n += 1; if (n % 400 === 0) await new Promise((f) => setTimeout(f, 0)); }
      for (const k of ['KeyW', 'KeyA', 'KeyD']) K.delete(k); delete r.say; r.held = true;
      return JSON.stringify({ help: r.prefs.help, state: r.state, tag: (r.hud.panel.querySelector('.gs-tag') || {}).textContent, v: r.result && r.result.v, saw: [...new Set(saw)].join(' ') });`));
    check('Help is on for somebody new, and four keys are a drift and a grade', first.help && first.state === 'done' && first.v.spins === 0 && first.v.total >= 40 && !/Spun|Wall!/.test(first.saw), JSON.stringify(first));
    await row('ride-mode');
    check('Halfway is the step after it', await ev(`${R} return r.prefs.help === 'half' && r.list() === 'drift.assist' && r.pauseValues()['ride-mode'] === 'Halfway';`));
    /* "it should be easier to turn the driver assists on or off" (the owner,
     * 2026-12-26): one switch, which comes back on as it was */
    const flips = await ev(`${R} const say = () => [r.prefs.help, r.pauseValues()['ride-assists'], r.hud.assists.all.isOn.textContent].join(' '); const o = []; r.does('KeyX'); o.push(say()); r.does('KeyX'); o.push(say()); r.hud.assists.all.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); o.push(say()); r.does('KeyX'); o.push(say()); return o.join();`);
    check('X, and a press on the chip, turn all of it off and on again', flips === 'false Off Off,half On On,false Off Off,half On On', flips);
    await row('ride-assists');
    check('and off in the pause is the car on its own', await ev(`${R} return r.prefs.help === false && r.pauseValues()['ride-mode'] === false && r.pauseValues()['ride-assists'] === 'Off';`));
    /* "in both car games i should be more obviouse how to turn assits up or
     * down" (the owner, 2026-12-24): it is on the road, with its two keys */
    const chip = await ev(`${R} const b = r.hud.assists.box; const say = () => [b.querySelector('b').textContent, b.querySelectorAll('u.is-on').length, b.querySelectorAll('u').length].join(' '); const o = [say()]; r.does('KeyN'); o.push(say()); r.does('KeyM'); o.push(say()); r.hud.assists.more.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); o.push(say()); r.does('KeyM'); o.push(say()); r.does('KeyN'); r.does('KeyN'); o.push(say()); return { o, keys: [...b.querySelectorAll('small')].map((e) => e.textContent).join(), help: r.prefs.help };`);
    check('M is more assists and N is fewer, on the road, and it stops at both ends', chip.o.join() === 'Manual 0 2,Manual 0 2,Halfway 1 2,Assisted 2 2,Assisted 2 2,Manual 0 2' && chip.help === false, JSON.stringify(chip));
    check('and the two keys are on it', /N/.test(chip.keys) && /M/.test(chip.keys), chip.keys);
    /* a run with help and a run without are two lists, here and on the board */
    const lists = () => ev(`${R} const at = (k) => { const b = JSON.parse(localStorage.getItem(k) || 'null'); return b && b.total; }; return JSON.stringify([at('webfpv.drive.best.v1.drift.assist'), at('webfpv.drive.ghost.v1.drift.assist'), at('webfpv.drive.best.v1.drift')]);`);
    check('a run with help is kept on a list of its own', await lists() === JSON.stringify([first.v.total, first.v.total, null]), await lists());
    check('which the verdict names', /Assisted/.test(first.tag), first.tag);
    await ev(`${R} r.toGarage(); return 1;`);
    check('and Manual starts with no best to beat', await ev(`${R} return r.best === null && !r.setting().best && r.list() === 'drift';`));
    /* A whole run, by the bot's hands on the player's car, off the clock */
    const drive = (mode) => `${R}
      const { DriftBot, planOf } = await import('/src/game/drift/bot.js');
      r.begin('${mode}'); r.held = false; r.count = 0; r.countSaid = 0; if (r.state === 'wait' && '${mode}' === 'battle') r.state = 'run';
      const bot = new DriftBot(r.C, planOf(r.C, 1), 3); const q = r.readHands;
      ${BARE} r.readHands = function () { const i = bot.drive(1 / 60, this.me.car, null); const I = this.me.input; I.throttle = i.throttle; I.brake = i.brake; I.steer = i.steer; I.hand = i.hand; I.clutch = 0; I.shift = 0; };
      const wx = r.fx.frame; let n = 0; const t = performance.now();
      /* over the line time is slowed and the lens goes round to the front */
      const line = { ms: 0, went: 0, side: 0, near: 99 }; const at = () => { const p = r.me.car; const c = r.cams.cam; const l = Math.hypot(c[0] - p.x, c[2] - p.z); line.near = Math.min(line.near, l); return ((c[0] - p.x) * p.hx + (c[2] - p.z) * p.hz) / l; };
      while (r.state !== 'done' && n < 9000) { const was = [r.me.car.x, r.me.car.z]; r.frame(16.7, null, false); n += 1; if (r.state === 'out') { if (!line.ms) { line.from = at(); line.v = r.me.car.speed; } line.ms += 16.7; line.went += Math.hypot(r.me.car.x - was[0], r.me.car.z - was[1]); line.side = at(); } if (n % 400 === 0) await new Promise((f) => setTimeout(f, 0)); }
      delete r.readHands; delete r.hold.step; r.held = true; r.fx.frame = wx;
      return JSON.stringify({ line, state: r.state, n, ms: Math.round(performance.now() - t), total: r.result ? r.result.v.total : null, took: r.take.n, shots: r.take.shots.length, best: JSON.parse(localStorage.getItem('webfpv.drive.best.v1.drift') || 'null') });`;
    /* the board, as this page answers for it: what is asked and what is sent */
    const run = JSON.parse(await ev(drive('run')));
    check('a judged run reaches its verdict', run.state === 'done' && run.total > 30, JSON.stringify(run));
    check('over the line time is slowed, and the lens goes round from behind the car to before it', run.line.ms > 1500 && run.line.ms < 2600 && run.line.went < run.line.v * run.line.ms * 0.0004 && run.line.from < -0.6 && run.line.side > 0.5 && run.line.near > 2.5, JSON.stringify(run.line));
    check('and is kept as the best', run.best && run.best.total === run.total, JSON.stringify(run.best));
    const panel = await ev(`${R} return r.hud.panel.hidden ? '' : r.hud.panel.textContent;`);
    check('on the Manual list, with the Assisted one as it was', await lists() === JSON.stringify([first.v.total, first.v.total, run.total]) && /Manual/.test(panel), await lists());
    /* a middling run is told what cost it the most, and is not told to turn the
     * help down; a car rolling straight smokes from nothing, however fast */
    const said = JSON.parse(await ev(`${R} const v = { total: 52, line: 17, angle: 20, style: 16, spins: 0, hits: 0 }; const low = r.advice(v); const bend = [r.advice({ ...v, worst: { kind: 'clip', bend: 3 } }), r.advice({ ...v, worst: { kind: 'zone', bend: 5 } })];
      const J = r.me.judge; const kept = J.best; const flash = r.hud.flash; const told = []; r.hud.flash = (t) => { told.push(t); };
      for (const [n, best] of [[320, 320], [300, 320], [950, 2000]]) { J.best = best; J.events.push({ kind: 'bank', n, x: 1 }); r.heardJudge(); } r.hud.flash = flash; J.best = kept;
      const { smokeOf } = await import('/src/car/drawncar.js'); const w = (slide) => smokeOf({ slide, speed: 25, load: 4000, surface: 'tarmac', omega: 80, contact: true });
      return JSON.stringify([low, r.advice({ ...v, total: 52, line: 38, angle: 3 }), w(1.6), w(11), bend, told]);`));
    check('the advice is the weakest of the three', /^More line/.test(said[0]) && /^More angle/.test(said[1]), said.slice(0, 2).join(' | '));
    check('a tyre smokes for its slide and not for its speed', said[2] === 0 && said[3] > 0.5, said.slice(2, 4).join(' '));
    check('it names the bend, and what to do there', /bend 3.*post/.test(said[4][0]) && /bend 5.*paint/.test(said[4][1]), said[4].join(' | '));
    check('the best slide of a run is called out however small, and a lesser one is not', said[5].join(' ') === '+320 +950', said[5].join(' '));
    check('the verdict says it', new RegExp(String(run.total)).test(panel) && /Line/.test(panel) && /Drift angle/.test(panel) && /Style/.test(panel) && /Watch your film/.test(panel), panel.slice(0, 200));
    check('and which bends to win it back at', /Bend by bend\s*1/.test(panel), panel.slice(0, 300));
    check('the film is the run', run.took > 300 && run.shots > 6, `${run.took} looks, ${run.shots} shots`);
    const fine = JSON.parse(await ev(`${R} const T = r.take; const E = T.edit; if (!E.fine) { return 'null'; } const { P } = await import('/src/car/drawncar.js'); T.top(); r.frame(16, null, false); const mean = (a, b) => { let n = 0, q = 0; for (let i = 0; i < T.n; i += 1) { const t = T.t[i] - E.t0; if (t >= a && t < b) { n += 1; q += Math.abs(T.me[i][P.slip]); } } return q / n; };
      const o = { ms: E.fine.t1 - E.fine.t0, there: E.t >= E.fine.t0 && E.t < E.fine.t1, slip: mean(E.fine.t0, E.fine.t1), all: mean(0, 1e9), said: r.hud.credit.textContent, smoke: Boolean(T.n) };
      /* and then it stands still while the lens goes up over it, if there is a way up */
      E.t = E.fine.t1; r.frame(16, null, false); const c = r.cams.cam; const low = c[1]; o.over = Boolean(T.over(E.fine)); let at = 0; for (let i = 0; i < 230 && !E.fined; i += 1) { r.frame(16, null, false); if (E.rise) at = c[1] - low; }
      o.up = at; o.stood = E.fined || E.t; for (let i = 0; i < 100 && !E.fined; i += 1) r.frame(16, null, false);
      o.then = E.t; o.fined = E.fined; T.top(); E.t = E.fine.t1; r.frame(16, null, false); r.frame(16, null, false); o.mid = E.rise; T.seek(0); o.shut = E.rise; T.top(); return JSON.stringify(o);`));
    check('then the car stands still and the lens goes up over what it drew', fine && (!fine.over || (fine.up > 8 && typeof fine.stood === 'number')) && (!fine.over || fine.mid > 0) && fine.shut === 0, JSON.stringify(fine));
    check('behind the verdict it opens on the finest slide of the run, and then plays from the start', fine && fine.ms > 2000 && fine.ms < 3000 && fine.there && fine.slip > 0.25 && fine.slip > fine.all && fine.said === 'Best slide' && fine.fined && fine.then < 100, JSON.stringify(fine));
    /* the run as a page of manga: three pictures of three moments, no panel of
     * one flat colour, and the results again when it is put away */
    const paged = await until(`${R} if (!r.take.paged) { document.querySelector('.dr-page').click(); } return Boolean(r.take.paged && r.take.paged.ready);`, 30000);
    const sheet = JSON.parse(await ev(`${R} const T = r.take; const p = T.paged; if (!p || !p.canvas) { return 'null'; } const g = p.canvas.getContext('2d'); const { PANELS } = await import('/src/ui/runpage.js');
      const tones = PANELS.map((q) => { const x = q.reduce((a, c) => a + c[0], 0) / 4; const y = q.reduce((a, c) => a + c[1], 0) / 4; const z = p.canvas.width / 1080; const d = g.getImageData((x - 150) * z, (y - 90) * z, 300 * z, 180 * z).data; const n = new Set(); for (let i = 0; i < d.length; i += 40) n.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return n.size; });
      const at = T.stills.slice(); const posts = r.posts.mesh.visible; const b = [...document.querySelectorAll('.rp button')]; const words = b.map((q) => q.textContent); r.menuKey('Escape');
      return JSON.stringify({ tones, size: [p.canvas.width, p.box.isConnected], at: at.map((i) => Math.round(T.t[i])), posts, words, away: !T.paged && !document.querySelector('.rp'), back: r.state === 'done' && !r.hud.panel.hidden });`));
    /* left while its page is still on the way: ride-monkey drkiri 77 came to
     * the menu with the page over it, and a Back that did nothing */
    const late = await ev("const { Take } = await import('/src/game/drift/take.js'); const T = Object.create(Take.prototype); let back = 0; Object.assign(T, { edit: {}, screen: null, paged: null, close() {}, D: { env: { root: document.body }, dh: { guests: { hold() {} } } } }); T.page({ title: 'x' }, 'x', () => { back += 1; }); T.dispose(); await new Promise((d) => setTimeout(d, 1500)); const n = document.querySelectorAll('.rp').length; document.querySelectorAll('.rp').forEach((q) => q.remove()); return `${n} ${back}`;");
    check('the page does not come up over the menu when the game has gone', late === '0 0', late);
    check('the run is a page of manga: three moments of it, each a picture, and it goes away again', paged && sheet && sheet.tones.every((n) => n > 25) && Math.abs(sheet.at[0] - sheet.at[1]) > 3000 && Math.abs(sheet.at[0] - sheet.at[2]) > 3000 && sheet.posts && sheet.words.length === 2 && sheet.away && sheet.back && !sheet.size[1], JSON.stringify(sheet));
    await ev("[...document.querySelectorAll('.dr-panel .gs-acts button')].find((b) => b.textContent === 'Watch your film').click(); return 1;");
    check('and plays', await until(`${R} return Boolean(r.take.screen) && document.body.classList.contains('is-film') && r.take.edit.t > 200;`, 10000));
    /* A tandem's film was a wall of cloud with no car in it, a second at a
     * time, from beside the road as well as from above. */
    const seen = JSON.parse(await ev(`${R} const T = r.take; const E = T.edit; const was = E.t; const o = {};
      for (const S of T.shots) { if (o[S.kind]) continue; E.t = T.t[Math.min(S.i1 - 1, S.i0 + 10)]; E.i = 0; E.shot = null; T.cut(); r.frame(16, null, false);
        const c = r.cams.cam; const p = T.me[S.i0 + 10] || T.me[S.i0]; o[S.kind] = [${SEE}, Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2])]; }
      E.t = was; E.i = 0; E.shot = null; T.cut(); return JSON.stringify(o);`));
    check('never the same look from above twice running', await ev(`${R} const L = r.take.shots; return L.every((S, i) => !i || S.kind !== 'high' || L[i - 1].kind !== 'high' || S.ahead !== L[i - 1].ahead);`));
    check('and every lens of it sees the car past the smoke', Object.keys(seen).length > 2 && Object.values(seen).every(([a, b]) => a > 1 && Math.abs(a - b) < 2), JSON.stringify(seen));
    const saver = await ev("return [...document.querySelectorAll('.fs button, .fs a')].map((b) => b.textContent).join(', ')");
    check('with nothing on the web that saves it', !/save|download|export/i.test(saver), saver);
    await page.tap('Escape');
    check('Escape is the verdict again', await until(`${R} return !r.take.screen && !r.hud.panel.hidden && !document.body.classList.contains('is-film');`, 5000));
    await page.tap('KeyR');
    check('R is the line again', await until(`${R} return r.state === 'wait' && r.hud.panel.hidden;`, 5000));
    check('with the best run beside it as a ghost', await ev(`${R} return Boolean(r.ghostRun && r.ghostRun.total === ${run.total});`));
    /* HOW IT STANDS AGAINST THE BEST, bend by bend, while there is a run to save */
    const split = JSON.parse(await ev(`${R} const kept = (r.best.at || []).length; const S = r.splits; const o = { kept, places: S.places.length, held: Boolean(S.best) }; const H = r.hud; const under = () => [H.under.className, H.under.textContent];
      r.begin('run'); r.held = false; r.countSaid = 0; r.state = 'run'; o.first = under(); const b = S.best.slice(); S.best = b.map(() => 99); r.me.went = S.places[0] + 1; r.frame(16.7, null, false); o.down = under();
      S.best = b.map(() => -5); r.me.went = S.places[1] + 1; r.frame(16.7, null, false); o.up = under(); for (let i = 0; i < 216; i += 1) r.frame(16.7, null, false); o.after = under();
      const ink = () => { const c = H.mapG.canvas; const d = H.mapG.getImageData(0, 0, c.width, c.height).data; let q = 0; for (let i = 0; i < d.length; i += 4) q = (q * 31 + d[i] * 3 + d[i + 1]) | 0; return q; };
      H.fresh(); const bare = ink(); H.mark(0, 1); const lit = ink(); H.fresh(); o.map = [bare !== lit, ink() === bare]; r.held = true; r.grid(); return JSON.stringify(o);`));
    check('the best keeps how it stood at every bend', split.places > 1 && split.kept === split.places && split.held, JSON.stringify(split));
    check('a run is told where it is down on it and where it is up, and then it is as it was', /is-down/.test(split.down[0]) && /down on your best/.test(split.down[1]) && /is-up/.test(split.up[0]) && /up on your best/.test(split.up[1]) && split.after[0] === '' && !/on your best/.test(split.after[1]), JSON.stringify(split));
    check('a post that is met is lit on the map till the lap is new', split.map[0] && split.map[1], split.map.join(' '));
    /* round the wrong way after a spin: it is said, and not to who backs out of a wall */
    /* the tyres lit up on the line: with the gas down while a battle is
     * counted in, with brake and gas before a run, and by a bold rival */
    const burnt = JSON.parse(await ev(`${R} const kept = [r.readHands, r.manner, r.prefs.mode]; const o = {}; const spin = (e) => Math.max(e.car.wheels[2].omega, e.car.wheels[3].omega);
      const line = (mode, gas, brake, manner) => { r.begin(mode); r.held = false; r.manner = manner; r.readHands = () => Object.assign(r.me.input, { throttle: gas, brake, steer: 0, hand: 0, clutch: 0, shift: 0 }); const x = r.me.car.x; const z = r.me.car.z; let me = 0; let them = 0; for (let i = 0; i < 160; i += 1) { r.frame(16.7, null, false); me = Math.max(me, spin(r.me)); them = Math.max(them, r.them && mode === 'battle' ? spin(r.them) : 0); } return [r.state, me, them, Math.hypot(r.me.car.x - x, r.me.car.z - z)]; };
      o.battle = line('battle', 1, 0, 1); o.still = line('battle', 0, 0, 0); o.run = line('run', 1, 1, 0);
      [r.readHands, r.manner, r.prefs.mode] = kept; r.begin('run'); return JSON.stringify(o);`));
    check('the gas while a battle is counted in lights the tyres up, and the car waits', burnt.battle[0] === 'wait' && burnt.battle[1] > 40 && burnt.battle[2] < 2 && burnt.battle[3] < 2, JSON.stringify(burnt.battle));
    check('a bold rival does it too, and whoever does nothing sits still', burnt.still[1] < 2 && burnt.still[2] > 40 && burnt.still[3] < 0.05, JSON.stringify(burnt.still));
    check('brake and gas together do it before a run, which has not begun', burnt.run[0] === 'wait' && burnt.run[1] > 40 && burnt.run[3] < 2, JSON.stringify(burnt.run));
    /* the glass with the rival in it: there when you lead, on the side they are
     * on, bigger when they are near, turned as they are, and not when you follow */
    const glass = JSON.parse(await ev(`${R} r.begin('battle'); r.held = true; const M = r.mirror; const H = r.hud; const car = { x: 0, z: 0, hx: 1, hz: 0, slip: 0, speed: 12 };
      const put = (back, right, slip = 0, h = 0) => { M.frame({ ...car, slip }, { x: -back, z: right, hx: Math.cos(h), hz: Math.sin(h), slip: 0, speed: 12 }); const m = /translate\\(([-0-9.]+)px, *([-0-9.]+)px\\) scale\\(([0-9.]+)/.exec(M.them.style.transform); return m ? [Number(m[1]), Number(m[3]), M.last.f] : null; };
      const g = M.sheet.getContext('2d'); const w = M.sheet.width / 6; const h = M.sheet.height / 5; let full = 0; for (let i = 0; i < 27; i += 1) { const d = g.getImageData((i % 6) * w, Math.floor(i / 6) * h, w, h).data; let n = 0; for (let q = 3; q < d.length; q += 4) n += d[q] > 0 ? 1 : 0; if (n > w * h * 0.12 && n < w * h * 0.8) full += 1; }
      const o = { led: r.leading && !H.mir.hidden, near: put(5, 0), far: put(20, 0), right: put(6, 2), left: put(6, -2), nose: put(6, 0, 0, 0.6), ahead: put(-6, 0), full };
      r.score = [[{ total: 1 }, { total: 1 }]]; r.nextRound(); o.follow = !r.leading && H.mir.hidden; r.begin('run'); r.held = true; o.run = H.mir.hidden; return JSON.stringify(o);`));
    check('whoever leads has the rival in a mirror, near and far, on the side they are on', glass.led && glass.follow && glass.run && glass.full === 27 && glass.near[1] > glass.far[1] * 1.8 && glass.right[0] > glass.near[0] + 15 && glass.left[0] < glass.near[0] - 15 && glass.nose[2] > glass.near[2] + 2 && !glass.ahead, JSON.stringify(glass));
    const wrong = JSON.parse(await ev(`${R} const { at } = await import('/src/game/drift/course.js'); r.begin('run'); r.held = false; r.countSaid = 0; r.state = 'run'; const hands = r.readHands; r.readHands = () => Object.assign(r.me.input, { throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0 });
      const c = r.me.car; const told = []; const say = r.say; r.say = (t) => { told.push(t); }; const p = at(r.C, r.me.on.s + 30, 0, {});
      const go = (h, v) => { told.length = 0; c.reset({ x: p.x, z: p.z, y: p.y, hx: p.hx * h, hz: p.hz * h, speed: v }); for (let i = 0; i < 100; i += 1) r.frame(16.7, null, false); return told.includes('Wrong way'); };
      const o = [go(-1, 14), go(1, 14), go(1, -6)]; r.say = say; r.readHands = hands; r.held = true; r.grid(); return JSON.stringify(o);`));
    check('the wrong way round is said, and only then', wrong[0] && !wrong[1] && !wrong[2], wrong.join(' '));
    /* A crash is what the hit makes of it (src/car/tumble.js), and the car is
     * bent where it was hit, live and in the film alike. */
    const crash = JSON.parse(await ev(`${R} const { at } = await import('/src/game/drift/course.js');
      r.begin('run'); r.held = false; r.countSaid = 0; r.state = 'run'; const c = r.me.car; const hands = r.readHands;
      r.readHands = () => Object.assign(r.me.input, { throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0 });
      const go = (n) => { for (let i = 0; i < n; i += 1) r.frame(16.7, null, false); };
      const p = at(r.C, r.me.on.s, 0, {}); let side = 1; const gap = (k) => r.walls.ray(p.x, p.z, -p.hz * k, p.hx * k, 40);
      if (gap(-1) < gap(1)) side = -1;
      const d = gap(side); c.reset({ x: p.x, z: p.z, y: p.y, hx: p.hx, hz: p.hz, speed: 3 }); go(50);
      c.reset({ x: p.x, z: p.z, y: p.y, hx: -p.hz * side, hz: p.hx * side, speed: 22 }); go(50);
      const D = r.drawn.me; const sum = () => { let q = 0; const A = D.shell.geometry.attributes.position.array; for (let i = 0; i < A.length; i += 1) q = (q * 31 + Math.round(A[i] * 1e5)) | 0; return q; };
      const o = { d, hits: D.dents ? D.dents.blows.length : 0, hard: D.dents ? D.dents.blows[0] && D.dents.blows[0].hard : 0, v: c.speed, on: r.loose.bits.length, live: sum() };
      c.reset({ x: p.x, z: p.z, y: p.y, hx: p.hx, hz: p.hz, speed: 4 }); c.roll = Math.PI; c.y += 2.4; c.tumble.take(true); go(50);
      o.over = c.tumble.on && D.over && D.belly.visible && !D.shade.visible; o.roof = D.dents.blows.some((b) => b.top); { const P = D.dents.near.base.attributes.position.array; const M = D.dents.near.moved; o.down = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > 1.15) o.down = Math.min(o.down, M[i + 1]); } o.live = sum(); o.n = D.dents.blows.length;
      r.done(); go(2); o.whole = D.dents.blows.length; const e = r.take.edit; e.fined = true; e.t = e.end - 60; go(5); o.film = sum(); o.filmN = D.dents.blows.length; o.belly = D.belly.visible;
      r.readHands = hands; r.held = true; r.grid(); o.again = D.shell.geometry === D.shapes.shell; return JSON.stringify(o);`));
    check('a wall met square at eighty stops the car and bends it', crash.hits > 0 && crash.hard > 12 && crash.v < 8, JSON.stringify(crash));
    check('one on its roof is drawn on its roof, with an underneath and no shade', crash.over && crash.roof && crash.down < -0.01, JSON.stringify(crash));
    check('the film starts with a whole car and ends with the same bent one', crash.whole === 0 && crash.filmN === crash.n && crash.film === crash.live && crash.belly, JSON.stringify(crash));
    check('and the next run is in a whole one', crash.again);
    /* tandem: both halves and the verdict on the two of them */
    await ev("const m = await import('/src/game/minievents.js'); window.__told = []; m.onMini((e) => { if (e.kind === 'battle') window.__told.push(e.win); }); return 1;");
    const one = JSON.parse(await ev(drive('battle')));
    check('a tandem battle\'s first half is judged', one.state === 'done' && await ev(`${R} return Boolean(r.score[0] && r.score[0][0].total >= 0 && r.score[0][1].total >= 0) && r.round === 0;`), JSON.stringify(one));
    /* from the seat, who is behind is in the car's own mirrors: on the side they
     * are on, larger as they come, and not there for whoever chases */
    /* what hangs from the mirror: straight down at rest and at speed, out to
     * the outside of a bend, still again after it, and nowhere for a car that
     * was picked up and put down; and the needles are one thing to draw */
    const lucky = JSON.parse(await ev(`${R} r.seated(); const C = r.cabin; const S = C.sway; const p = new Float64Array(29); const go = (vx, vz, hx, hz, n = 1) => { p[27] = vx; p[28] = vz; p[3] = hx; p[4] = hz; for (let i = 0; i < n; i += 1) C.dangle(p, 1 / 60); return [S.side, S.on].map((q) => Math.round(q * 100) / 100); };
      const rest = go(20, 0, 1, 0, 900); let far = 0; for (let i = 0; i < 90; i += 1) { const a = i / 90; far = go(20 * Math.cos(a), 20 * Math.sin(a), Math.cos(a), Math.sin(a))[0]; } const still = go(20 * Math.cos(1), 20 * Math.sin(1), Math.cos(1), Math.sin(1), 900); const put = go(-40, 9, 1, 0); const n = []; C.panel.traverse((o) => { if (o.isMesh) n.push(o); });
      return JSON.stringify({ rest, far, still, put, needles: n.length, red: n.filter((o) => o.material === C.red).length });`));
    check('the little quad on the mirror hangs still on a straight and swings out in a bend', lucky.rest.every((q) => Math.abs(q) < 0.03) && lucky.far < -0.5 && lucky.still.every((q) => Math.abs(q) < 0.03) && lucky.put.every((q) => Math.abs(q) < 0.05) && lucky.red === 1, JSON.stringify(lucky));
    const glazed = JSON.parse(await ev(`${R} r.seated(); const C = r.cabin; const U = C.seen.uThem.value; const me = { x: 0, z: 0, hx: 1, hz: 0 }; C.behind.offset.x = 0; const see = (x, z) => { C.chased(r.mirror, me, { x, z, hx: 1, hz: 0 }); return [U[0], U[2], U[3]].map((n) => Math.round(n * 100) / 100); };
      const o = { near: see(-6, 0), far: see(-30, 0), right: see(-10, 3), ahead: see(9, 0) }; C.chased(null); o.none = U[3]; const P = r.posts.lean[0].m; const by = [P.x + 3, 1, P.z]; o.post = r.take.behindPost(by, [[P.x - 9, 0, P.z]]); o.clear = r.take.behindPost([P.x + 3, 1, P.z + 500], [[P.x + 9, 0, P.z + 500]]); return JSON.stringify(o);`));
    check('from the seat, whoever chases is in the mirrors, and nobody else is', glazed.near[2] > 0.5 && glazed.near[1] > glazed.far[1] * 1.8 && glazed.right[0] < glazed.near[0] - 0.05 && glazed.ahead[2] === 0 && glazed.none === 0, JSON.stringify(glazed));
    check('and no lens by the road stands with a post before it', glazed.post > 3 && glazed.clear === 0, JSON.stringify(glazed));
    /* ahead at half way was told as a battle won, and its trophy came up over
     * the second run of one that was lost */
    check('and half way is not a battle won', await ev(`${R} const was = r.score; const at = r.round; const say = (a, b) => { r.score = [[{ total: a[0] }, { total: a[1] }], b && [{ total: b[0] }, { total: b[1] }]]; r.round = b ? 1 : 0; return r.tally(); };
      const half = say([42.3, 42]); const lost = say([42.3, 42], [9.8, 64.4]); const won = say([30, 40], [60, 41]); r.score = was; r.round = at;
      return window.__told.length === 0 && !half.won && !half.last && !lost.won && lost.last && won.won;`));
    const led = await ev(`${R} return r.leading;`);
    /* a key in the first moments of a page is the end of the run's, not its answer */
    await sleep(400);
    await ev(`${R} r.menuKey('Enter'); return 1;`);
    check('and the second half swaps who leads', await ev(`${R} return r.leading !== ${led} && r.round === 1 && r.state === 'wait';`));
    /* a pad with no mouse beside it, back in the garage */
    await ev(`${R} r.toGarage(); window.__pad = { connected: true, mapping: 'standard', id: 'pad', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      navigator.getGamepads = () => [window.__pad];
      window.__press = async (i) => { const b = window.__pad.buttons[i]; b.pressed = true; b.value = 1; await new Promise((f) => setTimeout(f, 160)); b.pressed = false; b.value = 0; await new Promise((f) => setTimeout(f, 160)); };
      return 1;`);
    const c0 = await ev(`${R} r.sheet.at = r.rows().findIndex((q) => q.name === 'Car'); r.sheet.draw(); return r.prefs.car;`);
    await ev('await window.__press(15); return 1;');
    check('a pad turns the garage\'s rows', await ev(`${R} return r.prefs.car !== '${c0}';`));
    await ev('await window.__press(0); return 1;');
    check('and A starts', await until(`${R} return r.state === 'wait';`, 4000), await ev(`${R} return r.state;`));
    await ev(`${R} r.count = 0; const b = window.__pad.buttons[7]; b.pressed = true; b.value = 1; window.__pad.axes[0] = 0.9; return 1;`);
    check('the right trigger is the gas and the stick steers', await until(`${R} return r.state === 'run' && r.me.input.throttle > 0.9 && r.me.input.steer > 0.5;`, 15000));
    await ev("const b = window.__pad.buttons[7]; b.pressed = false; b.value = 0; window.__pad.axes[0] = 0; navigator.getGamepads = () => []; return 1;");
    /* in and out, over and over, leaves nothing behind */
    const scene = () => ev(`let n = 0; window.__downhill().carSet.group.traverse(() => { n += 1; }); return n + ' ' + document.querySelectorAll('.dr').length;`);
    await row('ride-stop');
    await until('return window.__ride() === null', 5000);
    const s0 = await scene();
    for (let i = 0; i < 3; i += 1) {
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 10000);
      await sleep(150);
      await ev("window.__ui.onRide('stop'); return 1;");
      await until('return window.__ride() === null', 5000);
    }
    check('in and out three times leaves nothing behind', await scene() === s0 && !(await ev("return document.body.classList.contains('is-driving') || document.body.classList.contains('is-riding')")), `${s0} then ${await scene()}`);
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    const back = await labels();
    check('and the pause has the way back in', /Drive it yourself/.test(back), back);
    await ev("window.__ui.act('ride-start'); return 1;");
    check('which is the car again', await until('return Boolean(window.__ride())', 10000));
    /* what a rival says is said on their card in a low window, and how far off
     * they are was half under it */
    await ev(`${R} r.begin('battle'); r.nextRound(); r.__hold = r.frame; r.frame = () => {}; const H = r.hud; H.vs.hidden = false; H.says('Get off my door!'); return 1;`);
    for (const [w, h] of [[1024, 600], [960, 500], [1280, 720]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await until(`return innerWidth === ${w} && innerHeight === ${h};`, 5000);
      await sleep(300);
      const card = await ev(`${R} const { vsLine, vsName, quip } = r.hud; vsName.textContent = 'Stay on Legend'; vsLine.textContent = '2 m ahead'; const q = quip.getBoundingClientRect(); const at = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        return { over: [vsName, vsLine].filter((e) => { const t = at(e); return !t.width || (q.top < t.bottom - 2 && q.bottom > t.top); }).map((e) => e.textContent), said: q.width > 60, led: r.hud.box.classList.contains('is-led') };`);
      check(`what a rival says is not over how far off they are, at ${w} by ${h}`, card.said && !card.led && !card.over.length, JSON.stringify(card));
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await ev(`${R} r.frame = r.__hold; return 1;`);
    await ev("window.__ui.act('pause'); window.__ui.act('title'); return 1;");
    check('Quit to title is out of the car', await until("return window.__ride() === null && window.__ui.screen === 'title'", 20000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* A page that draws nothing from here on. What these parts prove is hands and
 * cars and pages, and on a machine without a graphics card a frame of the
 * world is longer than a wheel's force is let last (QUIET_MS, wheel.js), so
 * the check would be of the rasteriser. */
const undrawn = (ev) => ev(`const P = WebGL2RenderingContext.prototype;
  for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[n] = () => {};
  return 1;`);

/*
 * THE STEERING WHEEL, one made of numbers (scripts/fakewheel.js) plugged
 * into the page: set up from nothing by moving it, as a driver would, and
 * then a car driven off the line with it, pushed back by the road.
 */
async function sceneDriveWheel() {
  console.log('drivewheel: a force feedback wheel, from the box to the road');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?map=drift&fly=1&unlock=1' });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const head = () => ev("const h = document.querySelector('.ct-big'); return h ? h.textContent : '';");
  const click = (text) => ev(`const b = [...document.querySelectorAll('.ct button')].find((x) => x.textContent === '${text}'); if (b) b.click(); return Boolean(b);`);
  const at = async (text, ms = 15000) => until(`const h = document.querySelector('.ct-big'); return Boolean(h && h.textContent === ${JSON.stringify(text)});`, ms);
  try {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'drift');", 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await undrawn(ev);
    const seen = () => ev("return performance.getEntriesByType('resource').filter((e) => /wheel/.test(e.name)).length");
    check('nothing of it is fetched for a pilot', await seen() === 0);
    await ev(`const { FakeBase, fakeNavigator } = await import('/scripts/fakewheel.js');
      const b = window.__base = new FakeBase('simagic', { nm: 12, flip: -1, count: -1 });
      window.__to = null;
      b.hands = (q) => (window.__to === null ? 0 : (window.__to - q.angle) * 50 - q.rate * 2);
      Object.defineProperty(navigator, 'hid', { configurable: true, value: fakeNavigator([b], { letIn: false }).hid });
      b.live(); window.__ui.onRide('start'); return 1;`);
    await until('return Boolean(window.__ride())', 20000);
    check('nor of the driver\'s part of it, for one with no wheel', await ev("return performance.getEntriesByType('resource').filter((e) => /input\\/wheel|controlspage/.test(e.name)).length") === 0);
    await ev(`${R} r.rows().find((q) => q.name === 'Controls').open(); return 1;`);
    await until("return Boolean(document.querySelector('.ct-kind[data-kind=wheel]'));", 15000);
    await ev("document.querySelector('.ct-kind[data-kind=wheel]').click(); return 1;");
    check('the garage\'s Controls row opens its page, and the wheel is one of five', await at('Connect your wheel'));
    await click('Connect');
    check('a press connects it', await at('Set it straight'), await head());
    await click('It is straight');
    await at('A quarter turn right');
    await ev('window.__to = Math.PI / 2; return 1;');
    check('a quarter turn says what it is set to', await until("return /900/.test(document.querySelector('.ct-said').textContent);", 15000), await ev("return document.querySelector('.ct-said').textContent"));
    await click('It is a quarter round');
    await at('Gas');
    await ev('window.__to = 0; return 1;');
    await until('return Math.abs(window.__base.angle) < 0.03', 8000);
    await sleep(800);
    check('the wheel let run back is not taken for the gas', await head() === 'Gas');
    const pedal = (i) => ev(`const W = (ms) => new Promise((f) => setTimeout(f, ms)); const b = window.__base; for (let k = 0; k <= 10; k += 1) { b.pedals[${i}] = k / 10; await W(50); } await W(500); for (let k = 10; k >= 0; k -= 1) { b.pedals[${i}] = k / 10; await W(50); } return 1;`);
    const button = async (i) => {
      await sleep(300);
      await ev(`window.__base.buttons = ${1 << i}; return 1;`);
      await sleep(500);
      await ev('window.__base.buttons = 0; return 1;');
    };
    for (const [name, i, next] of [['gas', 0, 'Brake'], ['brake', 1, 'Clutch'], ['clutch', 2, 'Hand brake']]) {
      await pedal(i);
      check(`the ${name} is learnt by pressing it`, await at(next), await head());
    }
    await button(2);
    await at('Gear up');
    await button(4);
    await at('Gear down');
    await button(5);
    check('and the hand brake and both paddles', await at('Hands off'), await head());
    await ev('window.__to = null; return 1;');
    await click('Hands are off');
    check('a nudge finds which way the motor runs', await until("return /All set|the right way/.test(document.querySelector('.ct-foot p').textContent);", 15000) && await ev("return JSON.parse(localStorage.getItem('fpv.wheel.v1')).flip;") === -1, await head());
    const kept = await ev("return JSON.parse(localStorage.getItem('fpv.wheel.v1'));");
    check('each control is what was moved', kept.range === 900 && kept.binds.steer.axis === 0 && kept.binds.steer.way === -1 && kept.binds.gas.axis === 1 && kept.binds.brake.axis === 2 && kept.binds.clutch.axis === 5 && kept.binds.hand.button === 2 && kept.binds.up.button === 4 && kept.binds.down.button === 5, JSON.stringify(kept.binds));
    await page.shot?.('drivewheel-set');
    await click('Done');
    check('Done is the garage again, with the wheel in it', await until("const g = document.querySelector('.gs.is-setup'); return Boolean(g && /Simagic EVO/.test(g.textContent) && /Force feedback on/.test(g.textContent) && !document.querySelector('.ct'));", 5000));
    /* to the road, by the paddle */
    await button(4);
    check('the gear up paddle goes to the line', await until(`${R} return r.state === 'wait';`, 5000));
    await sleep(500);
    await ev('window.__to = 0; window.__base.pedals[0] = 1; return 1;');
    check('the pedal drives it off', await until(`${R} return r.state === 'run' && r.hands.src === 'wheel' && r.me.car.speed > 9;`, 40000));
    await ev('window.__to = 0.9; return 1;');
    check('Assisted has a wheel too: the rim asks, the help drives, and it is pushed home lightly', await until(`${R} return r.prefs.help === true && r.helped === true && r.me.input.rim === null && r.ask.steer > 0.3 && r.wheel.live && r.wheel.sent < -0.03 && r.wheel.sent > -0.3;`, 15000), JSON.stringify(await ev(`${R} return [r.prefs.help, r.helped, r.me.input.rim, r.ask.steer, r.wheel.sent];`)));
    /* a rim held into every bend, and the gas: the whole run, as they are told */
    await ev(`${R} window.__base.pedals[0] = 0; r.restart(); return 1;`);
    await sleep(500);
    await ev(`${R} window.__base.pedals[0] = 1; window.__turn = setInterval(() => { window.__to = r.state === 'run' ? r.aid.bot.bendAt(r.me.car) * 2 : 0; }, 16); return 1;`);
    await until(`${R} return r.runMs > 30000 || r.state === 'done';`, 60000);
    const round = await ev(`${R} clearInterval(window.__turn); window.__to = 0; const { judge } = r.me; return { state: r.state, went: r.me.went, spins: judge.spins, slid: judge.angleT, s: r.runMs / 1000, pot: judge.pot };`);
    check('half a minute of the gas and a rim turned into every bend slides and does not spin', round.went > 250 && round.spins === 0 && round.slid > 2, JSON.stringify(round));
    await ev(`${R} window.__base.pedals = [0, 0, 0]; r.restart(); return 1;`);
    await sleep(400);
    await ev(`${R} r.prefs.help = false; window.__base.pedals[0] = 1; return 1;`);
    await until(`${R} return r.state === 'run' && r.me.car.speed > 9;`, 40000);
    await ev('window.__to = 0.7; return 1;');
    check('on Manual the front wheels are where the rim is, and it is pushed back to the left', await until(`${R} const c = r.me.car; return r.wheel.live && Math.abs(c.steerAt * c.rack() - r.wheel.angle) < 0.15 && r.wheel.angle > 0.4 && r.wheel.sent < -0.03;`, 15000), JSON.stringify(await ev(`${R} return [r.me.car.steerAt * r.me.car.rack(), r.wheel.angle, r.wheel.sent, window.__base.angle];`)));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    check('the pause lets go of the wheel', await until('return !window.__base.playing && window.__base.force === 0;', 3000));
    await ev("window.__ui.act('resume'); return 1;");
    check('and going on takes it up again', await until('return window.__base.playing;', 5000));
    /* What comes after a run, with nothing in hand but the rim. Its film had
     * no way out: a pad was read there and a rim was not. */
    const lit = () => ev("const b = document.querySelector('.fs') ? document.querySelector('.fs-end:not([hidden]) .is-pad') : document.querySelector('.dr-panel .is-pick'); return b ? b.textContent : '';");
    await ev(`${R} window.__base.pedals = [0, 0, 0]; r.finish(); return 1;`);
    check('the results come up lit on Drive again', await until(`${R} return r.state === 'done' && !r.hud.panel.hidden;`, 15000) && await lit() === 'Drive again', await lit());
    await sleep(900);
    for (let i = 0; i < 6 && await lit() !== 'Watch your film'; i += 1) {
      await button(5);
    }
    check('the gear down paddle walks them', await lit() === 'Watch your film', await lit());
    await button(4);
    check('the other one plays the film', await until(`${R} return Boolean(r.take.screen) && r.take.screen.playing;`, 10000));
    await sleep(300);
    await button(4);
    check('and holds it', await until(`${R} return r.take.screen && !r.take.screen.playing;`, 5000));
    await ev(`${R} r.take.screen.over(); return 1;`);
    for (let i = 0; i < 6 && await lit() !== 'Close'; i += 1) {
      await button(5);
    }
    check('at its end the rim walks to Close', await lit() === 'Close', await lit());
    await button(4);
    check('which is the results again', await until(`${R} return !r.take.screen && !r.hud.panel.hidden;`, 5000));
    await ev("window.__ui.onRide('stop'); return 1;");
    check('getting out lets go of it', await until('return !window.__base.playing && window.__base.force === 0;', 3000));
    await ev("window.__base.pedals = [0, 0, 0]; window.__to = 0; window.__ui.onRide('start'); return 1;");
    check('back in, it is there with nothing to press', await until("const g = document.querySelector('.gs.is-setup'); return Boolean(window.__ride() && g && /Force feedback on/.test(g.textContent));", 15000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * WHATEVER A CAR IS DRIVEN WITH: each kind of controls, made of numbers, taken
 * through the Controls page as a player would and then down the road in both
 * games. What is asserted is what the car is given, not what the page says.
 */
const RIGS = ['wheel', 'xbox', 'sony', 'stick', 'keys', 'mouse'];
async function sceneControls(game, only = RIGS) {
  console.log(`controls: ${game === 'gt' ? 'the race car' : 'the drift car'} with everything there is to drive it with`);
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: `/index.html?map=${game === 'gt' ? 'gtring' : 'drift'}&fly=1&unlock=1` });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  try {
    await until('const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready);', 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await undrawn(ev);
    await ev(`const { FakeBase, fakeNavigator } = await import('/scripts/fakewheel.js');
      const { Rig, theRig } = await import('/src/input/rig.js');
      const b = window.__base = new FakeBase('simagic', { nm: 12 });
      window.__to = 0;
      b.hands = (q) => (window.__to === null ? 0 : (window.__to - q.angle) * 50 - q.rate * 2);
      Object.defineProperty(navigator, 'hid', { configurable: true, value: fakeNavigator([b], { letIn: false }).hid });
      b.live();
      window.__pads = [];
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [0, 1, 2, 3].map((i) => window.__pads[i] || null) });
      window.__pad = (id, axes, n, mapping = '') => { const p = { id, index: window.__pads.length, connected: true, mapping, timestamp: 0, axes: Array(axes).fill(0), buttons: Array.from({ length: n }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: async () => { window.__shook = (window.__shook || 0) + 1; } } }; window.__pads.push(p); return p; };
      window.__wait = (ms) => new Promise((f) => setTimeout(f, ms));
      /* a button is down for as long as a thumb is, and for the pages' next few
       * looks at it: they look once a frame, and with three other browsers on
       * this machine one frame was longer than the press, which was then a
       * press nobody made */
      window.__held = (ms) => new Promise((f) => { const from = performance.now(); let n = 0; const look = () => { n += 1; if (n > 3 && performance.now() - from >= ms) f(); else requestAnimationFrame(look); }; look(); });
      /* a hand on an axis, a finger on a button, and both let go of */
      window.__axis = async (p, i, to, ms = 160) => { const a = p.axes[i]; for (let k = 1; k <= 8; k += 1) { p.axes[i] = a + ((to - a) * k) / 8; await window.__wait(ms / 8); } };
      window.__push = (p, i, v = 1) => { p.buttons[i] = { pressed: v > 0.5, value: v }; };
      window.__key = (code, on) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true }));
      window.__mouse = (type, o) => document.querySelector('#view').dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...o }));
      window.__clear = () => { localStorage.removeItem('fpv.drive.v1'); Object.assign(theRig().cfg, new Rig(null, {}).cfg); theRig().save(); };
      return 1;`);
    const big = () => ev("return (document.querySelector('.ct-big') || {}).textContent || '';");
    /* and time to read it: a button down in the very picture a question comes
     * up in is one that was down already, to the page, and is not the answer */
    const at = async (text) => {
      const up = await until(`return (document.querySelector('.ct-big') || {}).textContent === ${JSON.stringify(text)};`, 9000);
      await ev('await window.__held(150); return 1;');
      return up;
    };
    const click = (text) => ev(`const b = [...document.querySelectorAll('.ct button')].find((x) => x.textContent === ${JSON.stringify(text)}); if (b) b.click(); return Boolean(b);`);
    const pull = (dev, i, to, from = 0) => ev(`const p = window.__pads[${dev}]; await window.__axis(p, ${i}, ${to}); await window.__wait(120); await window.__axis(p, ${i}, ${from}); await window.__wait(420); return 1;`);
    const tap = (dev, i, ms = 160) => ev(`const p = window.__pads[${dev}]; window.__push(p, ${i}); await window.__held(${ms}); window.__push(p, ${i}, 0); await window.__held(120); return 1;`);
    const rim = (i) => ev(`window.__base.buttons = ${1 << i}; await window.__held(160); window.__base.buttons = 0; await window.__held(120); return 1;`);
    const key = (code) => ev(`window.__key('${code}', true); await window.__wait(120); window.__key('${code}', false); await window.__wait(80); return 1;`);

    /* what each of them is: how it is set up, and what a driver does with it */
    const KIT = {
      wheel: {
        kind: 'wheel',
        who: 'wheel',
        async plug() {
          await ev("window.__pad('SIMAGIC P1000 (Vendor: 3670 Product: 0905)', 3, 0); return 1;");
        },
        async setUp() {
          await at('Connect your wheel');
          await click('Connect');
          await at('Set it straight');
          await click('It is straight');
          await at('A quarter turn right');
          await ev('window.__to = Math.PI / 2; return 1;');
          await until("return /900/.test((document.querySelector('.ct-said') || {}).textContent);", 9000);
          await click('It is a quarter round');
          await at('Gas');
          await ev('window.__to = 0; await window.__wait(900); return 1;');
          /* its first word is the end it rests at */
          await ev('window.__pads[0].axes = [-1, -1, -1]; await window.__wait(200); return 1;');
          await pull(0, 0, 1, -1);
          check('pedals on a cable of their own are learnt', await at('Brake'), await big());
          await pull(0, 0, 1, -1);
          check('the gas pressed again is said to be the gas', await ev("return document.querySelector('.ct-said').classList.contains('is-no') && document.querySelector('.ct-big').textContent === 'Brake';"));
          await pull(0, 1, 1, -1);
          await at('Clutch');
          await pull(0, 2, 1, -1);
          await at('Hand brake');
          await rim(2);
          await at('Gear up');
          await rim(4);
          await at('Gear down');
          await rim(5);
          await at('Hands off');
          await ev('window.__to = null; return 1;');
          await click('Hands are off');
          await until("return /right way/.test(document.querySelector('.ct-foot p').textContent);", 9000);
          await ev('window.__to = 0; return 1;');
          for (const [name, i] of [['Camera', 6], [game === 'gt' ? 'Back on the track' : 'Start again', 7], ['Pause', 8]]) {
            await ev(`[...document.querySelectorAll('.ct-act')].find((r) => r.querySelector('span').textContent === '${name}').querySelector('button').click(); await window.__wait(250); return 1;`);
            await rim(i);
          }
          await click('Show me the menu buttons');
          for (const [name, i] of [['Up', 9], ['Down', 10], ['Left', 11], ['Right', 12], ['Choose', 13], ['Back', 14]]) {
            await at(name);
            await rim(i);
          }
          await until("return Boolean(document.querySelector('.ct-tabs'));", 5000);
          await rim(10);
          check('the rim\'s own buttons walk the page', await until("return Boolean(document.querySelector('.ct .is-pad'));", 3000));
        },
        gas: (v) => ev(`await window.__axis(window.__pads[0], 0, ${v * 2 - 1}); return 1;`),
        brake: (v) => ev(`await window.__axis(window.__pads[0], 1, ${v * 2 - 1}); return 1;`),
        clutch: (v) => ev(`await window.__axis(window.__pads[0], 2, ${v * 2 - 1}); return 1;`),
        steer: (v) => ev(`window.__to = ${v * 3}; await window.__wait(700); return 1;`),
        hand: (v) => ev(`window.__base.buttons = ${v ? 4 : 0}; return 1;`),
        up: () => rim(4), down: () => rim(5), view: () => rim(6), restart: () => rim(7), pause: () => rim(8),
      },
      stick: {
        kind: 'stick',
        who: 'stick',
        async plug() {
          await ev("window.__pad('T.16000M (Vendor: 044f Product: b10a)', 6, 16); return 1;");
        },
        async setUp() {
          await at('Found it');
          await ev("document.querySelector('.ct-found button').click(); return 1;");
          await at('Steering');
          await pull(0, 0, 1);
          await at('Gas');
          await pull(0, 1, -1);
          check('one lever for both pedals: the gas is one way of it', await at('Brake'), await big());
          await pull(0, 1, 1);
          check('and the brake the other', await at('Hand brake'), await big());
          await tap(0, 0);
          await at('Gear up');
          await tap(0, 3);
          await at('Gear down');
          await tap(0, 2);
          await at('Camera');
          await tap(0, 4);
          await until("return Boolean(document.querySelector('.ct-tabs'));", 5000);
          for (const [name, i] of [...(game === 'gt' ? [] : [['Clutch', 1]]), [game === 'gt' ? 'Back on the track' : 'Start again', 5], ['Pause', 6]]) {
            await ev(`[...document.querySelectorAll('.ct-act')].find((r) => r.querySelector('span').textContent === '${name}').querySelector('button').click(); await window.__wait(250); return 1;`);
            await tap(0, i);
          }
        },
        gas: (v) => ev(`await window.__axis(window.__pads[0], 1, ${-v}); return 1;`),
        brake: (v) => ev(`await window.__axis(window.__pads[0], 1, ${v}); return 1;`),
        clutch: (v) => ev(`window.__push(window.__pads[0], 1, ${v}); return 1;`),
        steer: (v) => ev(`await window.__axis(window.__pads[0], 0, ${v}); return 1;`),
        hand: (v) => ev(`window.__push(window.__pads[0], 0, ${v}); return 1;`),
        up: () => tap(0, 3), down: () => tap(0, 2), view: () => tap(0, 4), restart: () => tap(0, 5), pause: () => tap(0, 6),
      },
      keys: {
        kind: 'keys',
        who: 'keys',
        async setUp() {
          /* one of them moved, and driven from where it is now */
          await ev("[...document.querySelectorAll('.ct-act')].find((r) => r.querySelector('span').textContent === 'Hand brake').querySelector('button').click(); await window.__wait(150); return 1;");
          await key('KeyH');
        },
        gas: (v) => ev(`window.__key('KeyW', ${v > 0}); return 1;`),
        brake: (v) => ev(`window.__key('KeyS', ${v > 0}); return 1;`),
        clutch: (v) => ev(`window.__key('ShiftLeft', ${v > 0}); return 1;`),
        steer: (v) => ev(`window.__key('KeyD', ${v > 0}); return 1;`),
        hand: (v) => ev(`window.__key('KeyH', ${v > 0}); return 1;`),
        up: () => key('KeyE'), down: () => key('KeyQ'), view: () => key('KeyV'), restart: () => key('KeyR'), pause: () => key('Escape'),
      },
    };
    const pad = (id) => ({
      kind: 'pad',
      who: 'pad',
      async plug() {
        await ev(`window.__pad(${JSON.stringify(id)}, 4, 17, 'standard'); return 1;`);
      },
      async setUp() {
        await until("return Boolean(document.querySelector('.ct-tabs'));", 5000);
        await tap(0, 13);
        check('the pad walks the page, and it is told how in its own words', await until("return Boolean(document.querySelector('.ct .is-pad')) && document.querySelector('.ct-foot p').textContent.includes(" + JSON.stringify(/054c/.test(id) ? '\u25cb' : 'B') + ');', 7000), await ev("return document.querySelector('.ct-foot p').textContent;"));
      },
      leave: () => tap(0, 1),
      gas: (v) => ev(`window.__push(window.__pads[0], 7, ${v}); return 1;`),
      brake: (v) => ev(`window.__push(window.__pads[0], 6, ${v}); return 1;`),
      clutch: (v) => ev(`window.__push(window.__pads[0], 2, ${v}); return 1;`),
      steer: (v) => ev(`await window.__axis(window.__pads[0], 0, ${v}); return 1;`),
      hand: (v) => ev(`window.__push(window.__pads[0], 0, ${v}); return 1;`),
      up: () => tap(0, 5), down: () => tap(0, 4), view: () => tap(0, 3), restart: () => tap(0, game === 'gt' ? 12 : 8), pause: () => tap(0, 9),
    });
    KIT.xbox = pad('Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)');
    KIT.sony = pad('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)');
    KIT.mouse = {
      ...KIT.keys,
      kind: 'mouse',
      who: 'mouse',
      setUp: null,
      gas: (v) => ev(`window.__mouse('mouse${v ? 'down' : 'up'}', { button: 0 }); return 1;`),
      brake: (v) => ev(`window.__mouse('mouse${v ? 'down' : 'up'}', { button: 2 }); return 1;`),
      steer: (v) => ev(`window.__mouse('mousemove', { clientX: innerWidth * ${0.5 + v * 0.3}, clientY: 300 }); return 1;`),
      hand: (v) => ev(`window.__key('Space', ${v > 0}); return 1;`),
      up: () => ev("document.querySelector('#view').dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: -100 })); await window.__wait(150); return 1;"),
      down: () => ev("document.querySelector('#view').dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 100 })); await window.__wait(150); return 1;"),
    };

    const I = game === 'gt' ? 'r.hands.input' : 'r.me.input';
    const who = game === 'gt' ? 'r.hands.who' : 'r.hands.src';
    const car = game === 'gt' ? 'r.player.model' : 'r.me.car';
    const state = game === 'gt' ? 'race' : 'run';
    for (const name of only) {
      const K = KIT[name];
      const says = (text, ok, more) => check(`${name}: ${text}`, ok, ok ? '' : more);
      await ev('window.__clear(); window.__pads.length = 0; return 1;');
      if (K.plug) {
        await K.plug();
      }
      await ev("if (!window.__ride()) window.__ui.onRide('start'); return 1;");
      await until(`${R} return Boolean(r && r.state === 'garage' && r.sheet && !r.paging);`, 60000);
      await ev(`${R} const L = r.rows ? r.rows() : r.rowsOf(); L.find((q) => q.name === 'Controls').open(); return 1;`);
      await until("return Boolean(document.querySelector('.ct-kind'));", 15000);
      await ev(`document.querySelector('.ct-kind[data-kind=${K.kind}]').click(); await window.__wait(400); return 1;`);
      if (K.setUp) {
        await K.setUp();
      }
      says('it is what is driven with', await until(`${R} return r.rig.cfg.use === '${K.kind}' && /In use/.test(document.querySelector('.ct-kind.is-at').textContent);`, 4000), await ev(`${R} return JSON.stringify(r.rig.cfg).slice(0, 200);`));
      if (K.leave) {
        await K.leave();
      } else {
        await click('Done');
      }
      says('the garage is back', await until(`${R} return r.state === 'garage' && Boolean(r.sheet) && !document.querySelector('.ct');`, 5000));
      await ev(game === 'gt'
        ? `${R} r.prefs.help = 3; r.prefs.manual = true; r.prefs.cam = 'chase'; r.sheet && r.shut(); r.start(true); window.__saved = 0; const f = r.rescue.bind(r); r.rescue = (...a) => { window.__saved += 1; return f(...a); }; return 1;`
        : `${R} r.prefs.help = false; r.prefs.auto = false; r.prefs.sat = true; r.prefs.cam = 'chase'; r.begin('run'); r.me.car.auto = false; return 1;`);
      await ev('await window.__wait(700); return 1;');
      await K.gas(1);
      says('the gas drives it off', await until(`${R} return ${who} === '${K.who}' && ${I}.throttle > 0.9 && r.state === '${state}' && ${car}.speed > 4;`, 15000), await ev(`${R} return JSON.stringify([${who}, ${I}.throttle, r.state, ${car}.speed]);`));
      const gear = await ev(`${R} return ${car}.gear;`);
      await K.up();
      says('a gear up', await until(`${R} return ${car}.gear > ${gear};`, 3000), String(gear));
      await K.down();
      says('and down', await until(`${R} return ${car}.gear <= ${gear};`, 3000));
      await K.steer(0.8);
      says('right is right', await until(`${R} return ${I}.steer > 0.12;`, 3000), String(await ev(`${R} return ${I}.steer;`)));
      await K.steer(0);
      await K.gas(0);
      await K.brake(1);
      says('the brake', await until(`${R} return ${I}.brake > 0.8 && ${I}.throttle < 0.1;`, 3000), JSON.stringify(await ev(`${R} return [${I}.brake, ${I}.throttle];`)));
      await K.brake(0);
      await K.hand(1);
      says('the hand brake', await until(`${R} return ${I}.hand > 0.9;`, 3000));
      await K.hand(0);
      if (game !== 'gt' || name === 'wheel') {
        await K.clutch(1);
        says('the clutch', await until(`${R} return ${I}.clutch > 0.9;`, 3000));
        await K.clutch(0);
      }
      await K.view();
      says('the camera', await until(`${R} return r.prefs.cam !== 'chase';`, 3000));
      await K.restart();
      says(game === 'gt' ? 'back on the track' : 'start again', await until(game === 'gt' ? 'return window.__saved >= 1;' : `${R} return r.state === 'wait';`, 3000), await ev(`${R} return r.state;`));
      await K.pause();
      says('and the pause', await until("return window.__ui.screen === 'paused';", 4000), await ev('return window.__ui.screen;'));
      await K.pause();
      says('and going on by the same button', await until("return window.__ui.screen === 'flight';", 4000), await ev('return window.__ui.screen;'));
      await ev("if (window.__ui.screen !== 'paused') { window.__ui.act('pause'); window.__ui.show('paused'); } window.__ui.onRide('controls'); return 1;");
      says('with the same page over it', await until("return Boolean(document.querySelector('.ct-tabs'));", 8000));
      /* its seat, looked at while it is set */
      await ev("[...document.querySelectorAll('.ct-tabs button')].at(-1).click(); await window.__wait(300); const q = document.querySelector('.ct input[aria-label=\"Field of view\"]'); q.value = 40; q.dispatchEvent(new Event('input')); return 1;");
      says('its View tab is the seat itself, and what is set shows', await until(`${R} const c = r.cams ? r.cams.fov : r.fov; return Boolean(r.peek) && Math.abs(c - 40) < 6 && document.querySelector('.ct').classList.contains('is-peek');`, 4000), String(await ev(`${R} return r.cams ? r.cams.fov : r.fov;`)));
      await ev("[...document.querySelectorAll('.ct button')].find((x) => x.textContent === 'Back to as built').click(); return 1;");
      await click('Done');
      says('and Done puts the camera back', await until(`${R} return !r.peek && !document.querySelector('.ct') && !document.body.classList.contains('is-ctpeek');`, 3000));
      await ev("window.__ui.act('resume'); await window.__wait(200); window.__ui.onRide('garage'); return 1;");
    }
    await ev("window.__clear(); window.__pads.length = 0; window.__pad('A stick (Vendor: 044f Product: b10a)', 6, 16); window.__pad('Another stick (Vendor: 044f Product: b10b)', 6, 16); await window.__wait(1500); return 1;");
    check('two things plugged in do not bring the quad\'s joystick page up over the car', await ev("return window.__ui.screen;") === 'flight');
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * WHAT A BIKE IS RIDDEN WITH, AND A BOARD: the Controls page of both, by a pad
 * with nothing else and then by the keys with nothing else. Something is put on
 * another button and on another key, and what is asserted is what the rider is
 * given, that the old one gives nothing, and that it is so after a reload.
 */
const BODY = {
  ride: {
    map: 'dhsteps', ask: 'What are you riding with?', sheet: 'r.sheet', go: 'pedal', leg: 'hop', said: 'Pedal', legSaid: 'Hop', store: 'fpv.ride.v1',
  },
  surf: {
    map: 'surf', ask: 'What are you surfing with?', sheet: 'r.setup', go: 'drive', leg: 'pop', said: 'Speed', legSaid: 'Pop', store: 'fpv.surf.v1',
  },
};
const BODY_SEED = 'window.__shook = []; window.__stopped = 0;';
const SHAKES = "window.__pad.vibrationActuator = { playEffect: (n, o) => { window.__shook.push({ s: o.strongMagnitude, w: o.weakMagnitude, ms: o.duration }); return Promise.resolve('complete'); }, reset: () => { window.__stopped += 1; return Promise.resolve('complete'); } };";
/* On the bike or the board, its set up page up. */
async function mounted(page, g) {
  const { ev, until } = asks(page);
  await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${g.map}');`, 150000);
  await answerQuadPicker(page, 60000).catch(() => {});
  await until("return window.__ui.screen === 'flight'", 20000);
  await undrawn(ev);
  await ev("window.__ui.onRide('start'); return 1;");
  return until(`const r = window.__ride && window.__ride(); return Boolean(r && ${g.sheet} && document.querySelector('.gs.is-setup'));`, 90000);
}

async function sceneKeys(game) {
  const g = BODY[game];
  console.log(`keys-${game}: any button and any key on anything, by the pad alone and by the keys alone`);
  const page = await openPage({
    root: ROOT, width: 1280, height: 800, url: `/index.html?map=${g.map}&fly=1&unlock=1`, seed: [PAD_SEED, LOW_SEED, BODY_SEED, SHAKES],
  });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const frames = (n) => `for (let i = 0; i < ${n}; i += 1) await new Promise((k) => requestAnimationFrame(k));`;
  const down = (i, v = 1) => ev(`const b = window.__pad.buttons[${i}]; b.value = ${v}; b.pressed = ${v > 0.5}; window.__pad.timestamp += 1; ${frames(3)} return 1;`);
  const hit = async (i) => {
    await down(i);
    await down(i, 0);
  };
  const key = (type, code) => page.cdp.send('Input.dispatchKeyEvent', {
    type, code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: code === 'Space' ? 32 : code.charCodeAt(3),
  }, page.sessionId);
  /* what the rider is given now: how hard they go, and whether the legs are in */
  const given = () => ev(`${R} ${frames(3)} return [Number(r.sticks.${g.go}.toFixed(2)), Boolean(r.sticks.${g.leg})];`);
  const withPad = async (i) => {
    await down(i);
    const v = await given();
    await down(i, 0);
    return v;
  };
  const withKey = async (code) => {
    await key('keyDown', code);
    const v = await given();
    await key('keyUp', code);
    await ev(`${frames(3)} return 1;`);
    return v;
  };
  const slot = (id) => ev(`const e = document.querySelector('.ct [data-act=${id}] .ct-slots button'); return e ? e.textContent : 'no row';`);
  const foot = () => ev("return document.querySelector('.ct-foot p').textContent;");
  /* the mark, walked to a thing by the way it lies */
  const walk = async (sel) => {
    for (let i = 0; i < 70; i += 1) {
      const way = await ev(`const to = document.querySelector('${sel}'); const at = document.querySelector('.ct .is-pad'); if (!to) return 'gone'; if (!at) return 13; if (at === to) return 'there';
        const a = at.getBoundingClientRect(); const b = to.getBoundingClientRect(); const dy = b.top + b.height / 2 - a.top - a.height / 2; const dx = b.left + b.width / 2 - a.left - a.width / 2;
        return Math.abs(dy) > 12 ? (dy > 0 ? 13 : 12) : (dx > 0 ? 15 : 14);`);
      if (typeof way === 'string') {
        return way === 'there';
      }
      await hit(way);
    }
    return false;
  };
  const rowOf = (id) => `.ct [data-act=${id}] .ct-slots button`;
  /* the same with Tab */
  const tabTo = async (sel) => {
    for (let i = 0; i < 90; i += 1) {
      if (await ev(`return document.activeElement === document.querySelector('${sel}');`)) {
        return true;
      }
      await page.tap('Tab');
    }
    return false;
  };
  const words = () => ev("return document.querySelector('.gs.is-setup').textContent;");
  try {
    if (!check('its set up page is up', await mounted(page, g))) {
      return;
    }
    const plain = await words();
    check('with a Controls row on it, and the words it came with', /Controls/.test(plain) && !await ev(`return localStorage.getItem('${g.store}');`), plain.slice(-260));
    /* as it came */
    await hit(0);
    check('A is away', await until(`${R} return !(${g.sheet}) && !document.querySelector('.gs.is-setup');`, 8000));
    await until(`${R} return ['wait', 'tow', 'run'].includes(r.state);`, 20000);
    const was = [await withPad(7), await withPad(0), await withKey('KeyW'), await withKey('Space'), await withPad(2), await withKey('KeyF')];
    check('what it came with: RT and W go, A and Space are the legs, X and F are nothing', JSON.stringify(was) === '[[1,false],[0,true],[1,false],[0,true],[0,false],[0,false]]', JSON.stringify(was));
    await ev(`window.__ui.onRide('garage'); return 1;`);
    await until("return Boolean(document.querySelector('.gs.is-setup'));", 8000);

    /* BY THE PAD ALONE */
    await sleep(300);
    const lit = () => ev("const e = document.querySelector('.gs.is-setup .gs-row.is-on, .gs.is-setup button.is-on, .gs.is-setup .is-pick'); return e ? e.textContent : '';");
    for (let i = 0; i < 9 && !/^Controls/.test(await lit()); i += 1) {
      await hit(12);
    }
    check('the D-pad goes up to Controls', /^Controls/.test(await lit()), await lit());
    await hit(0);
    check('and A opens the page', await until("return Boolean(document.querySelector('.ct .ct-kind'));", 15000));
    await sleep(400);
    const face = await ev("return [document.querySelector('.ct-head h2').textContent, [...document.querySelectorAll('.ct-kind')].map((e) => e.dataset.kind).join(), document.querySelector('.ct-kind.is-at').dataset.kind, document.querySelector('.gs.is-setup') && getComputedStyle(document.querySelector('.gs.is-setup')).visibility];");
    check('it asks in this game\'s words, offers no wheel and no mouse, and is on the pad', face[0] === g.ask && face[1] === 'pad,stick,keys' && face[2] === 'pad' && face[3] === 'hidden', face.join(' / '));
    check('A does nothing there but be seen, with no mark on anything', await slot('hand') === 'A' && await ev("return document.querySelectorAll('.ct-ask').length === 0;"), await slot('hand'));
    check('the pad walks to the legs', await walk(rowOf('hand')));
    await hit(0);
    check('and A asks for a button', await until("return /Press it/.test((document.querySelector('.ct .is-wait') || {}).textContent);", 3000));
    await sleep(200);
    await hit(2);
    check('X is the legs from now on', await until(`return document.querySelector('${rowOf('hand')}').textContent === 'X';`, 3000), await slot('hand'));
    /* a clash: the camera is put on the trigger that goes */
    await walk(rowOf('view'));
    await hit(0);
    await sleep(250);
    await hit(7);
    check('a button that had a job is the new one\'s, and the page says what is on nothing now', await until(`return document.querySelector('${rowOf('view')}').textContent !== 'RB';`, 3000) && await slot('gas') === 'Nothing' && (await foot()).startsWith(`${g.said}: `), `${await slot('gas')}, ${await foot()}`);
    await walk(rowOf('gas'));
    await hit(0);
    await sleep(250);
    /* a pedal is learnt by all of its way and back */
    await down(5);
    await sleep(250);
    await down(5, 0);
    check('RB goes now', await until(`return document.querySelector('${rowOf('gas')}').textContent === 'Right bumper';`, 4000), await slot('gas'));
    await snap(page, `keys-${game}-pad-1280x800`);
    await hit(1);
    check('B is out of it, on the set up page', await until("const s = document.querySelector('.gs.is-setup'); return !document.querySelector('.ct') && Boolean(s) && getComputedStyle(s).visibility !== 'hidden';", 5000));
    const mine = await words();
    check('which says the new buttons and not the old', mine.includes(`Right bumper: ${g.said}`) && mine.includes(`X: ${g.legSaid}`) && mine.includes('Right trigger: Camera') && !/A hops|A is the pop/.test(mine), mine.slice(-300));
    await snap(page, `setup-${game}-pad`);
    for (let i = 0; i < 9 && await ev("const e = document.querySelector('.gs.is-setup .gs-row.is-on, .gs.is-setup button.is-on, .gs.is-setup .is-pick'); return !e || !e.classList.contains('gs-go');"); i += 1) {
      await hit(13);
    }
    await snap(page, `setup-${game}-go`);
    await hit(0);
    check('and A on it is away', await until(`${R} return !(${g.sheet});`, 8000));
    const is = [await withPad(5), await withPad(2), await withPad(0), await withPad(7)];
    check('RB goes and X is the legs, and neither A nor RT is either of them', JSON.stringify(is) === '[[1,false],[0,true],[0,false],[0,false]]', JSON.stringify(is));
    const cam = await ev(`${R} return r.camMode;`);
    await hit(7);
    check('RT is the camera', await until(`${R} return r.camMode !== '${cam}';`, 4000));
    if (game === 'surf') {
      check('and the lesson says them', await ev(`${R} return r.hand('go') + r.hand('crouch') === 'RBX';`), await ev(`${R} return r.hand('go') + r.hand('crouch');`));
    } else {
      check('and the tip at the gate says them', await ev(`${R} r.showTip(); return /Right bumper: Pedal.*X: Hop/.test(r.hud.tip.textContent);`), await ev(`${R} return r.hud.tip.textContent;`));
    }

    /* BY THE KEYS ALONE, from the pause */
    await page.tap('Escape');
    check('Escape is the pause', await until("return window.__ui.screen === 'paused';", 5000));
    for (let i = 0; i < 14 && await ev("const u = window.__ui; return (u.items()[u.cursor] || {}).label !== 'Controls';"); i += 1) {
      await page.tap('ArrowDown');
    }
    await page.tap('Enter');
    check('and Controls on it is the same page', await until("return Boolean(document.querySelector('.ct .ct-kind'));", 15000));
    await tabTo('.ct-kind[data-kind=keys]');
    await page.tap('Enter');
    check('Tab and Enter pick the keyboard', await until("return document.querySelector('.ct-kind.is-at').dataset.kind === 'keys' && Boolean(document.querySelector('.ct [data-act=left]'));", 4000));
    await tabTo(rowOf('hand'));
    await page.tap('Enter');
    await until("return Boolean(document.querySelector('.ct .is-wait'));", 3000);
    await press(page, 'KeyF', 'f', 70);
    check('F is the legs', await slot('hand') === 'F', await slot('hand'));
    await tabTo(rowOf('view'));
    await page.tap('Enter');
    await until("return Boolean(document.querySelector('.ct .is-wait'));", 3000);
    await press(page, 'KeyW', 'w', 87);
    check('W is the camera, and the up arrow alone still goes', await slot('view') === 'W' && await slot('gas') === '\u2191', `${await slot('view')}, ${await slot('gas')}`);
    check('which the page says too', await foot() === `${g.said}: \u2191`, await foot());
    await snap(page, `keys-${game}-keys-1280x800`);
    await page.tap('Escape');
    check('Escape is the pause again', await until("return !document.querySelector('.ct') && window.__ui.screen === 'paused';", 5000));
    const notes = await ev("return window.__ui.items().map((i) => (i && i.note) || '').join(' ');");
    check('whose camera row says W', /\bW\b/.test(notes) && !/\bV\b/.test(notes), notes.slice(0, 300));
    await page.tap('Escape');
    await until("return window.__ui.screen === 'flight';", 5000);
    await ev(`${R} r.keyHands = true; return 1;`);
    const keyed = [await withKey('KeyF'), await withKey('Space')];
    check('F is the legs and Space is not', JSON.stringify(keyed) === '[[0,true],[0,false]]', JSON.stringify(keyed));
    const cam2 = await ev(`${R} return r.camMode;`);
    const go2 = await withKey('KeyW');
    check('W is the camera and does not go', go2[0] === 0 && await ev(`${R} return r.camMode !== '${cam2}';`), JSON.stringify(go2));

    /* the page at the sizes there are */
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.onRide('controls'); return 1;");
    await until("return Boolean(document.querySelector('.ct .ct-kind'));", 15000);
    for (const [width, height] of [[1280, 800], [360, 640], [844, 390]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await until(`return innerWidth === ${width} && innerHeight === ${height};`, 5000);
      for (const kind of ['pad', 'stick', 'keys']) {
        await ev(`document.querySelector('.ct-kind[data-kind=${kind}]').click(); await new Promise((k) => setTimeout(k, 350)); return 1;`);
        const tabs = await ev("return Math.max(1, document.querySelectorAll('.ct-tabs button').length);");
        for (let t = 0; t < tabs; t += 1) {
          await ev(`const b = document.querySelectorAll('.ct-tabs button')[${t}]; if (b) b.click(); await new Promise((k) => setTimeout(k, 150)); return 1;`);
          const out = await ev(`const box = document.querySelector('.ct-sheet').getBoundingClientRect(); const bad = [];
            if (box.left < 0 || box.top < 0 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) bad.push('the sheet is ' + [box.left, box.top, box.right, box.bottom].map(Math.round).join());
            for (const e of document.querySelectorAll('.ct button, .ct p, .ct h2, .ct h3, .ct .ct-act > span, .ct input, .ct label, .ct small')) { if (!e.offsetParent) continue; const q = e.getBoundingClientRect(); if (q.left < box.left - 1 || q.right > box.right + 1 || (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && !e.classList.contains('ct-kind'))) bad.push(e.tagName + ' ' + e.textContent.slice(0, 30)); }
            const f = document.querySelector('.ct-foot .is-go').getBoundingClientRect(); if (f.bottom > innerHeight || f.top < 0) bad.push('Done');
            return bad.join(' | ');`);
          check(`${width} by ${height}, ${kind}${t ? `, tab ${t + 1}` : ''}: everything is inside it`, out === '', out);
          await snap(page, `keys-${game}-${kind}${t || ''}-${width}x${height}`);
        }
      }
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await page.tap('Escape');

    /* THE NEXT DAY */
    const kept = await ev(`return localStorage.getItem('${g.store}');`);
    /* by the address it was opened by: the page has tidied its own since */
    await ev(`location.href = '/index.html?map=${g.map}&fly=1&unlock=1'; return 1;`);
    await sleep(1500);
    check('it is all still there after a reload', await mounted(page, g) && await ev(`${R} return r.rig.codes('hand', 'keys')[0] === 'KeyF' && r.rig.padBinds('hand')[0].button === 2 && r.rig.padBinds('gas')[0].button === 5;`), String(kept).slice(0, 300));
    await page.tap('Enter');
    await until(`${R} return !(${g.sheet}) && ['wait', 'tow', 'run'].includes(r.state);`, 20000);
    await ev(`${R} r.keyHands = false; return 1;`);
    const again = [await withPad(5), await withPad(2), await withPad(7)];
    check('and rides so', JSON.stringify(again) === '[[1,false],[0,true],[0,false]]', JSON.stringify(again));
    /* and as it came */
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.onRide('controls'); return 1;");
    await until("return Boolean(document.querySelector('.ct .ct-kind'));", 15000);
    for (const kind of ['pad', 'keys']) {
      await ev(`document.querySelector('.ct-kind[data-kind=${kind}]').click(); await new Promise((k) => setTimeout(k, 300)); [...document.querySelectorAll('.ct button')].find((b) => b.textContent === 'Put them all back').click(); await new Promise((k) => setTimeout(k, 200)); return 1;`);
    }
    check('Put them all back does', await slot('hand') === 'Space' && await slot('gas') === 'W' && await slot('view') === 'V', await slot('hand'));
    await page.tap('Escape');
    await until("return !document.querySelector('.ct');", 5000);
    await ev(`window.__ui.act('resume'); ${R} r.keyHands = false; return 1;`);
    await sleep(300);
    const back = [await withPad(7), await withPad(0), await withPad(2), await withPad(5), await withKey('Space')];
    check('and it is what it came with', JSON.stringify(back) === '[[1,false],[0,true],[0,false],[0,false],[0,true]]', JSON.stringify(back));

    /* A JOYSTICK, taken through its questions: any of its axes will do */
    await ev(`window.__pad = { id: 'T.16000M (Vendor: 044f Product: b10a)', index: 0, mapping: '', connected: true, timestamp: 1, axes: [0, 0, 0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) }; window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.onRide('controls'); return 1;`);
    await until("return Boolean(document.querySelector('.ct .ct-kind'));", 15000);
    await ev("document.querySelector('.ct-kind[data-kind=stick]').click(); return 1;");
    await until("return Boolean(document.querySelector('.ct-found button'));", 5000);
    await snap(page, `keys-${game}-stick-found`);
    await ev("document.querySelector('.ct-found button').click(); return 1;");
    const pull = (i, to) => ev(`const p = window.__pad; for (const v of [0.3, 0.6, 1, 1, 0.6, 0.3, 0]) { p.axes[${i}] = v * ${to}; await new Promise((k) => setTimeout(k, 60)); } return 1;`);
    const asked = [];
    for (const [name, act] of [['Steering', () => pull(0, 1)], [g.said, () => pull(3, -1)], [game === 'ride' ? 'Brake' : 'Stall', () => pull(3, 1)], [g.legSaid, () => hit(0)], ...(game === 'ride' ? [['Whip', () => pull(5, 1)]] : []), ['Camera', () => hit(4)], ['Start again', () => hit(5)]]) {
      asked.push(await until(`return (document.querySelector('.ct-big') || {}).textContent === '${name}';`, 6000) ? '' : name);
      await sleep(250);
      await act();
    }
    check('a joystick is asked for each thing in turn', asked.join('') === '' && await until("return /In use/.test(document.querySelector('.ct-kind[data-kind=stick]').textContent) && Boolean(document.querySelector('.ct [data-act=gas]'));", 6000), asked.join());
    await snap(page, `keys-${game}-stick-set`);
    await page.tap('Escape');
    await until("return !document.querySelector('.ct');", 5000);
    await ev("window.__ui.act('resume'); return 1;");
    await sleep(300);
    await ev('window.__pad.axes[3] = -1; window.__pad.axes[0] = 1; return 1;');
    const stick = await given();
    const steer = await ev(`${R} return r.sticks.steer;`);
    await ev('window.__pad.axes[3] = 0; window.__pad.axes[0] = 0; return 1;');
    await down(0);
    const leg = await given();
    await down(0, 0);
    check('and what was shown to it is what drives', stick[0] === 1 && steer > 0.9 && leg[1] === true && leg[0] === 0, JSON.stringify([stick, steer, leg]));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * THE GROUND IN THE HANDS: a pad that can shake is asked to by stairs more
 * than by planks, by nothing in the air, on the set up page or while the game
 * is paused, and a landing is felt over it.
 */
async function sceneRumbleRide() {
  console.log('rumble-ride: the ground in the pad');
  const page = await openPage({
    root: ROOT, width: 640, height: 360, url: '/index.html?map=dhsteps&fly=1&unlock=1', seed: [PAD_SEED, LOW_SEED, BODY_SEED, SHAKES],
  });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const mean = (l) => l.reduce((n, q) => n + q.s + q.w, 0) / Math.max(1, l.length);
  try {
    if (!check('its set up page is up', await mounted(page, BODY.ride))) {
      return;
    }
    await sleep(900);
    check('and nothing shakes on it', await ev('return window.__shook.length;') === 0);
    await page.tap('Enter');
    await until(`${R} return !r.setup;`, 8000);
    /* held at a place and a speed: what is asked for there, a second of it */
    await ev(`${R} r.keyHands = false; const { surfaceOf } = await import('/src/game/ridemodel.js'); const { legAt } = await import('/src/maps/downhill/course.js'); r.held = false; r.state = 'run'; const m = r.model;
      window.__kind = (k) => { for (let s = 40; s < r.course.finishS - 60; s += 1) if (surfaceOf(r.course, legAt(r.course, s), m.onRamp(s), s).kind === k) return s; return 0; };
      window.__at = { s: 40, air: false }; m.step = () => { m.s = window.__at.s += 0.04; m.v = 11; m.air = window.__at.air; m.down = 0; m.slip = 0; m.event = ''; }; return 1;`);
    const on = async (kind, air = false) => {
      await ev(`window.__at = { s: window.__kind('${kind}') || 40, air: ${air} }; return 1;`);
      await sleep(400);
      await ev('window.__shook.length = 0; return 1;');
      await sleep(1500);
      return ev('return window.__shook;');
    };
    const stairs = await on('stairs');
    const stone = await on('stone');
    const air = await on('stairs', true);
    const most = Math.max(0, ...stairs.map((q) => Math.max(q.s, q.w)));
    check('stairs are felt, softly and not every frame', stairs.length > 2 && stairs.length < 16 && most > 0.1 && most < 0.65, `${stairs.length} in a second and a half, at most ${most.toFixed(2)}`);
    check('smooth stone much less', mean(stone) < mean(stairs) * 0.4, `${mean(stone).toFixed(2)} and ${mean(stairs).toFixed(2)}`);
    check('and the air not at all', air.length === 0, String(air.length));
    /* A HAND OFF, IN A ROOM: what is sent of a bike is a place and three
     * bits, and in the air and down at once is a trick. A friend's bike is put
     * as the wire would have it, and it is the hands, or a foot with the bike
     * laid over, back on again after, and never a fall */
    const wired = await ev(`${R} const m = r.model; const out = []; for (const [air, down, stunt] of [[true, 0, 0], [true, 0, 1], [false, 900, 0], [false, 0, 0]]) { const w = Object.assign(Object.create(Object.getPrototypeOf(m)), m, { air, down, stunt }); r.model = w; r.place(100); out.push((r.wire().air ? 1 : 0) + (r.wire().down ? 2 : 0)); } r.model = m; return out;`);
    check('a hand off is sent as in the air and down, which nobody is', JSON.stringify(wired) === '[1,3,2,0]', JSON.stringify(wired));
    /* the springs go by the page's clock and not by the one a put is given:
     * both are the same here, or how much of it was seen went by how fast this
     * machine ran the loop. And at eight pictures a second as well as sixty */
    for (const step of [16, 120]) {
      const seen = await ev(`const d = window.__downhill(); const { x, y, z } = window.__ride().pose; const own = performance.now; let now = performance.now(); const out = []; const id = 77 + ${step};
        const put = (ms, ride, lay) => { for (let t = 0; t < ms; t += ${step}) { now += ${step}; d.guest(id, { spinning: false, ride, flags: 0, resets: 0, clock: 0, px: x + 3 + (now % 1000) * 1e-4, py: y + 4, pz: z, qx: Math.sin(lay / 2), qy: 0, qz: 0, qw: Math.cos(lay / 2) }, 'Aki', now); } const g = d.bikes.guests.find((q) => q.id === id); const S = d.bikes.springsOf(g.k); out.push([S.free > 0.8 ? 1 : 0, Math.abs(S.foot) > 0.8 ? 1 : 0, g.down ? 1 : 0, S.free + Math.abs(S.foot) < 0.05 ? 1 : 0]); };
        performance.now = () => now;
        try { put(640, 0x60, 0); put(640, 0xE0, 0); put(960, 0x60, 0); put(640, 0xE0, 0.4); put(960, 0x60, 0.4); d.sweep(now + 1000); } finally { performance.now = own; } return out;`);
      check(`and a friend is seen to do it, a picture every ${step} ms: hands off, back on, a foot off in a whip, back on, and never a fall`, JSON.stringify(seen) === '[[0,0,0,1],[1,0,0,0],[0,0,0,1],[0,1,0,0],[0,0,0,1]]', JSON.stringify(seen));
    }
    await ev("window.__at = { s: window.__kind('stairs') || 40, air: false }; window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await sleep(300);
    const n = await ev('return window.__shook.length;');
    await sleep(900);
    check('nor while it is paused', await ev('return window.__shook.length;') === n);
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * THE SURF IN THE HANDS: a pad that can shake is asked to by a wave, softly,
 * and by a wipeout, hard, and by nothing while the game is paused, on its set
 * up page, or in a film.
 */
async function sceneRumbleSurf() {
  console.log('rumble-surf: the wave in the pad');
  const g = BODY.surf;
  const page = await openPage({
    root: ROOT, width: 800, height: 450, url: `/index.html?map=surf&fly=1&unlock=1`, seed: [PAD_SEED, LOW_SEED, BODY_SEED, SHAKES],
  });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const shaken = () => ev('return window.__shook.length;');
  try {
    if (!check('its set up page is up', await mounted(page, g))) {
      return;
    }
    await sleep(900);
    check('and nothing shakes on it', await shaken() === 0, String(await shaken()));
    /* a bot's hands on a wave for the ride's own frames, no faster than they
     * are: a shake lasts by the clock on the wall */
    await page.tap('Enter');
    await until(`${R} return !r.setup;`, 8000);
    await ev(`${R} r.keyHands = false; const { SurfBot } = await import('/src/game/surfbot.js'); const b = new SurfBot(0.9, 5); const real = r.read.bind(r);
      r.read = (...a) => { real(...a); return Object.assign(r.sticks, b.think(r.model, 1 / 60, r.t)); }; window.__bot = b; return 1;`);
    check('a wave is ridden', await until(`${R} return r.state === 'ride' && r.model.state === 'ride';`, 60000));
    await ev('window.__shook.length = 0; return 1;');
    await sleep(5000);
    const soft = await ev('return window.__shook;');
    const most = Math.max(0, ...soft.map((q) => Math.max(q.s, q.w)));
    check('and is felt, softly and not every frame', soft.length > 2 && soft.length < 80 && most < 0.75, `${soft.length} in five seconds, at most ${most.toFixed(2)}`);
    /* taken off it */
    await ev(`${R} window.__shook.length = 0; const m = r.model; const step = m.step; m.step = function (...a) { delete m.step; const v = step.apply(m, a); m.wipe('buried'); return v; }; return 1;`);
    check('a wipeout is asked for, hard', await until('return window.__shook.some((q) => q.s > 0.75);', 6000), JSON.stringify(await ev('return window.__shook.slice(0, 4);')));
    check('and the sea holds on to them after it', await until('return window.__shook.length > 3;', 4000), String(await shaken()));
    /* in the middle of a long one, asked for here: how soon the sea lets go of
     * them is the wave's own business, and on a slow machine it had */
    await ev(`${R} window.__stopped = 0; r.hands.rumble(0.5, 0.5, 900); window.__ui.act('pause'); window.__ui.show('paused'); return 1;`);
    await sleep(120);
    const n = await shaken();
    const cut = await ev('return window.__stopped;');
    await sleep(1200);
    check('the pause stops it there and then, and it stays stopped', cut > 0 && await shaken() === n, `${cut} stopped, ${n} then ${await shaken()}`);
    await ev("window.__ui.act('resume'); return 1;");
    /* off on the Controls page is off */
    await until(`${R} return r.state === 'ride' && r.model.state === 'ride';`, 60000);
    await ev(`${R} r.rig.shake = 0; window.__shook.length = 0; return 1;`);
    await sleep(2500);
    check('with Shake off there is none', await shaken() === 0, String(await shaken()));
    await ev(`${R} r.rig.shake = 1; return 1;`);
    check('and on again there is', await until('return window.__shook.length > 0;', 30000));
    await ev(`${R} r.restart(); window.__stopped = 0; r.hands.rumble(0.5, 0.5, 5000); window.__ui.onRide('stop'); return 1;`);
    await until('return !window.__ride();', 5000);
    const m = await shaken();
    await sleep(700);
    check('and off the board it is over', await ev('return window.__stopped > 0;') && await shaken() === m, String(await ev('return window.__stopped;')));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * ANOTHER HILL, FROM THE BIKE: the Track row of its set up page, as both cars
 * have one. On the web it opens the page with every hill on it and turns
 * nothing, there being one to ride; on Steam it turns, and Ride goes there and
 * is at that hill's gate, with no page to go through again.
 */
async function sceneRideTrack() {
  console.log('ridetrack: another hill, from the set up page');
  const R = 'const r = window.__ride();';
  for (const steam of [false, true]) {
    const page = await openPage({
      root: ROOT, width: 844, height: 390, url: `/index.html?map=dhsteps&fly=1${steam ? '&unlock=1' : ''}`, seed: steam ? [STEAM_SEED] : [],
    });
    const { ev, until } = asks(page);
    const at = steam ? 'on Steam' : 'on the web';
    try {
      await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'dhsteps');", 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      check(`${at} the page has a Track row, on this hill`, await until(`${R} return Boolean(r && r.sheet && r.sheet.s.rows[0].name === 'Track' && r.sheet.s.rows[0].value === 'Sakamichi Steps');`, 40000));
      const out = await ev("return [...document.querySelectorAll('.gs.is-setup button')].filter((e) => { const b = e.getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight; }).map((e) => e.textContent).join();");
      check(`${at} every button is on it at 844 by 390`, out === '', out);
      check(`${at} it ${steam ? 'turns' : 'does not turn'}`, await ev(`${R} return Boolean(r.sheet.s.rows[0].turn);`) === steam);
      await ev("document.querySelector('.gs.is-setup .gs-row .gs-open').click(); return 1;");
      check(`${at} it opens the page of every hill`, await until("return document.querySelectorAll('.tp-page').length === 1 && document.querySelector('.tp-page').textContent.includes('Kaiserhang');", 15000));
      await new Promise((r) => { setTimeout(r, 800); });
      await page.tap('Escape');
      check(`${at} and Escape is back on the set up page`, await until(`${R} return !document.querySelector('.tp-page') && Boolean(r.sheet);`, 5000));
      if (steam) {
        await ev(`${R} for (let i = 0; i < 12 && r.track !== 'dhridge'; i += 1) r.sheet.turn(0, 1); return 1;`);
        check('turned to another, its times are the ones asked for', await ev(`${R} return r.sheet.s.lists.list === 'dhridge' && r.course.id === 'dhsteps';`));
        await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
        check('Ride goes there, to its gate', await until(`${R} return Boolean(r && r.course.id === 'dhridge' && !r.sheet && r.state === 'wait' && window.__map().id === 'dhridge');`, 150000));
      }
      const errs = pageErrors(page);
      check(`${at} no errors on the page`, errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/* What stands still on a circuit is not placed again for every picture
 * (src/maps/gtring/index.js), so whatever moves it, or hangs something under
 * it, is not seen to. Each is worked out by hand here and held to where it is
 * drawn: how many there are, and the ones that are wrong, by name. */
const STILL = `const bad = []; let n = 0;
  window.__mapScene().traverse((o) => {
    const up = o.parent && o.parent.userData.still;
    if (!o.userData.still && !up) return;
    n += 1;
    const w = o.matrix.clone().compose(o.position, o.quaternion, o.scale).premultiply(o.parent.matrixWorld).elements;
    if (w.some((v, i) => !(Math.abs(v - o.matrixWorld.elements[i]) < 1e-3))) bad.push(o.name || o.type);
  });
  return JSON.stringify([n, bad.slice(0, 5)]);`;
const stood = (words, got) => {
  const [n, bad] = JSON.parse(got || '[0, []]');
  check(words, n > 100 && bad.length === 0, `${n} of them, wrong: ${bad.join(', ') || 'none'}`);
};

/*
 * A DRIFT CAR ON A CLASSIC CIRCUIT (src/game/drift/circuit.js): out of the race
 * car and into it from the set up page, onto another stretch, a judged run to
 * its verdict with the driver's seat for a camera, the whole lap in free
 * drive, and back into the race car with nothing of it left behind.
 */
async function sceneDriveCircuit() {
  console.log('drivecircuit: a drift car on a classic circuit');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?map=gteifelgp&fly=1&unlock=1' });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  const press = (text) => ev(`const b = [...document.querySelectorAll('.gs button')].find((x) => x.textContent === '${text}'); if (b) b.click(); return Boolean(b);`);
  const turn = (name) => ev(`${R} const i = r.rows().findIndex((q) => q.name === '${name}'); r.sheet.turn(i, 1); return 1;`);
  try {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'gteifelgp');", 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await ev("localStorage.removeItem('webfpv.drive.prefs.v1'); window.__ui.onRide('start'); return 1;");
    check('the race car is what a circuit gives first', await until(`${R} return Boolean(r && !r.parts && document.querySelector('.gs.is-setup'));`, 40000));
    const scene = () => ev('let n = 0; window.__mapScene().traverse(() => { n += 1; }); return n;');
    await ev("window.__gap = 0; const t = setInterval(() => { window.__gap += window.__ride() ? 0 : 1; }, 5); setTimeout(() => clearInterval(t), 20000); return 1;");
    check('its set up page has the drift cars', await press('Drift cars'));
    check('and that is the drift car, on a stretch of the road', await until(`${R} return Boolean(r && r.parts && r.parts.length > 1 && r.C.runLength > 200);`, 40000), await ev(`${R} return r && r.C ? r.C.name : 'nothing';`));
    check('with no quad between the two', await ev('return window.__gap;') === 0);
    for (const [width, height] of [[844, 390], [1280, 720]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await until(`return window.innerWidth === ${width} && window.innerHeight === ${height};`, 5000);
      await sleep(300);
      const out = await ev("return [...document.querySelectorAll('.gs.is-setup button')].filter((e) => { const b = e.getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight; }).map((e) => e.textContent).join();");
      check(`every button is on it at ${width} by ${height}`, out === '', out);
    }
    const first = await ev(`${R} return r.C.part;`);
    await turn('Stretch');
    check('the Stretch row is another one', await ev(`${R} return r.C.part !== '${first}' && Math.hypot(r.me.car.x - r.C.x[0], r.me.car.z - r.C.z[0]) < 12;`), await ev(`${R} return r.C.part;`));
    /* the light: everything that is lit turns with it, and all the way back */
    const lights = JSON.parse(await ev(`${R} const i = r.rows().findIndex((q) => q.name === 'Light');
      const is = () => { const u = r.drawn.me.material.userData.car; const f = r.fx.material.uniforms; r.neon(); return [u.uNight.value, u.uCarSky.value.getHexString(), u.uCarSun.value.getHexString(), f.uShade.value.getHexString(), r.dh.map.scene.fog.color.getHexString(), r.drawn.me.tube && r.drawn.me.tube.visible ? 'neon' : 'shade'].join(' '); };
      const saw = []; for (let k = 0; k < r.dh.hours.list.length; k += 1) { saw.push([r.rows()[i].value, is()]); r.sheet.turn(i, 1); } saw.push([r.rows()[i].value, is()]); return JSON.stringify(saw);`));
    check('the light it is driven in is picked, and the car, the smoke and the air are in it', lights.length === 6 && new Set(lights.map((q) => q[1])).size === 5 && lights[4][0] === 'Night' && lights[4][1].startsWith('2.2 ') && lights.every((q) => q[1].endsWith('neon') === /^(Night|Dusk)$/.test(q[0])), JSON.stringify(lights));
    check('and its own is again what it was', lights[5].join() === lights[0].join() && lights[0][1].startsWith('0 '), JSON.stringify([lights[0], lights[5]]));
    const run = JSON.parse(await ev(`${R}
      const { DriftBot, planOf } = await import('/src/game/drift/bot.js');
      r.prefs.cam = 'seat'; r.prefs.help = false; r.begin('run'); r.held = false; r.count = 0; r.countSaid = 0;
      const bot = new DriftBot(r.C, planOf(r.C, 1), 3);
      ${BARE} r.readHands = function () { const i = bot.drive(1 / 60, this.me.car, null); const I = this.me.input; I.throttle = i.throttle; I.brake = i.brake; I.steer = i.steer; I.hand = i.hand; I.clutch = 0; I.shift = 0; };
      let n = 0; let off = 0; let seat = 0; const T = [];
      while (r.state !== 'done' && n < 9000) {
        const t = performance.now(); r.frame(16.7, null, false); T.push(performance.now() - t); n += 1;
        off = Math.max(off, Math.abs(r.me.car.y - r.floor(r.me.car.x, r.me.car.z)));
        seat += r.me.cabin || (r.cams.cabin) ? 1 : 0;
        if (n % 400 === 0) await new Promise((f) => setTimeout(f, 0));
      }
      delete r.readHands; delete r.hold.step; r.held = true; T.sort((a, b) => a - b);
      return JSON.stringify({ state: r.state, n, off: +off.toFixed(2), total: r.result ? r.result.v.total : null, took: r.take.n, shots: r.take.shots.length, step: +T[T.length >> 1].toFixed(2) });`));
    check('a judged run on it reaches its verdict', run.state === 'done' && run.total > 30, JSON.stringify(run));
    /* the people beside the road: handed on by the circuit, or nobody is heard
     * and nobody has a camera, which is how it was for a day */
    const folk = JSON.parse(await ev(`${R} const c = r.me.car; const S = r.bulbs.seats; const n = r.bulbs.gone; const cam = [S[0] + 30, S[1], S[2], S[0], S[1], S[2]];
      r.bulbs.frame(1, [S[0] + 12, 0, S[2]], 1, true, cam); const all = r.bulbs.gone - n; const m = r.bulbs.gone; r.bulbs.frame(1, [S[0] + 12, 0, S[2]], 0, true, cam);
      return JSON.stringify({ knots: r.stands.cells.length, seats: r.bulbs.n, all, idle: r.bulbs.gone - m });`));
    check('who stands beside the road is there to be heard, and has a camera for a slide and none for a car going by', folk.knots > 3 && folk.seats > 50 && folk.all > 0 && folk.idle === 0, JSON.stringify(folk));
    const air = JSON.parse(await ev(`${R} const { fx } = r; const c = r.cams.cam; const go = () => { const n = fx.petalAt || 0; for (let k = 0; k < 40; k += 1) fx.fall(0.05, c, 20); return ((fx.petalAt || 0) - n + fx.petals) % fx.petals; };
      const kept = fx.litter; const { VENUES } = await import('/src/maps/gtring/venues.js'); fx.litter = { ...VENUES.drhoshi.litter, hues: [{ r: 1, g: 0.8, b: 0.9 }], always: false }; fx.clear(); fx.now = r.clock / 1000; const clean = go(); const alone = fx.until > fx.now; fx.smoke(c[3], c[4], c[5], 0, 0, 1); const was = [fx.until, fx.n]; const smoky = go(); const same = fx.until === was[0]; const apart = fx.n === was[1]; fx.clear(); fx.litter = kept;
      return JSON.stringify({ none: kept === null, clean, alone, smoky, same, apart });`));
    check('petals fall where there are trees for it, in the smoke\'s own draw and none of its room', air.none && air.clean === 0 && !air.alone && air.smoky > 0 && air.same && air.apart, JSON.stringify(air));
    /* WHO YOU ARE UP AGAINST: met once, and no longer than it is watched */
    const met = JSON.parse(await ev(`${R} const was = { ...r.prefs }; const hands = r.readHands; let gas = 0; r.readHands = () => { r.me.input.throttle = gas; r.me.input.brake = 0; }; r.toGarage(); r.prefs.mode = 'battle'; r.prefs.skill = 1; r.met = null;
      const go = (ms) => { for (let t = 0; t < ms; t += 33) r.frame(33, null, false); return [r.meet.who, r.count]; };
      const by = (p) => { const c = r.cams.cam; const f = ((c[0] - p[0]) * p[3] + (c[2] - p[2]) * p[4]); return [f, Math.hypot(c[0] - p[0], c[2] - p[2]), c[1] - r.floor(c[0], c[2])]; };
      r.press(); const told = r.hud.box.querySelector('.dr-meet b').textContent; const first = go(1000); const lens1 = by(r.rivalPose); const second = go(1900); const lens2 = by(r.me.pose); const after = go(1500); const left = r.hud.box.querySelectorAll('.dr-meet').length;
      r.press(); const again = r.meet.on; r.prefs.skill = 2; r.press(); const next = r.meet.on; go(600); gas = 1; const cut = go(66); const barred = [r.held, r.me.car.speed]; gas = 0; r.nextRound(); const half = r.meet.on;
      r.met = null; r.press(); const on = r.meet.on; r.restart(); const back = [on, r.meet.on, r.hud.box.classList.contains('is-meet')];
      r.toGarage(); r.prefs.mode = 'battle'; r.met = null; r.press(); const card = r.hud.box.querySelector('.dr-meet'); const way = card ? [card.querySelector('.dr-skip').textContent, getComputedStyle(card).pointerEvents] : []; if (card) card.querySelector('.dr-skip').click(); const tap = [...way, go(66)[0], r.meet.on, r.hud.box.querySelectorAll('.dr-meet').length];
      r.toGarage(); r.met = null; r.readHands = () => { Object.assign(r.me.input, { throttle: 0, brake: 0, hand: 0 }); }; r.press(); go(400); r.readHands = () => { Object.assign(r.me.input, { throttle: 0, brake: 0, hand: 1 }); }; const ab = [go(66)[0], r.meet.on]; r.readHands = () => { r.me.input.hand = 0; };
      r.readHands = hands; Object.assign(r.me.input, { throttle: 0, brake: 0, hand: 0, clutch: 0 }); Object.assign(r.prefs, was); r.toGarage(); return JSON.stringify({ told, first, second, after, left, again, next, cut, barred, half, back, lens1, lens2, tap, ab });`));
    check('a rival is met before the count, from in front, and then your own car, and nobody twice', met.told === 'Pro' && met.first.join() === 'them,3000' && met.second.join() === 'me,3000' && met.after[0] === '' && met.after[1] < 3000 && met.left === 0 && !met.again && met.next && !met.half && [met.lens1, met.lens2].every(([f, d, up]) => f > 2 && d < 8 && up > 0.3), JSON.stringify(met));
    check('a press on the card ends it too, and it says Skip: a phone has no pedals drawn while it is up', met.tap.join() === 'Skip,auto,,false,0', JSON.stringify(met.tap));
    check('and the hand brake, which is Space and a pad\'s A', met.ab.join() === ',false', JSON.stringify(met.ab));
    check('the gas ends it, and starts the count and not the car; so does going back to the line', met.cut[0] === '' && met.cut[1] > 2900 && met.barred[0] === true && met.barred[1] < 1 && met.back.join() === 'true,false,false', JSON.stringify([met.cut, met.barred, met.back]));
    const seen = JSON.parse(await ev(`${R} const V = { eye: [10, 60, 10], at: [80, 20, 40] }; const was = r.prefs.mode; r.toGarage(); r.prefs.mode = 'run'; r.press(); const unknown = r.meet.on;
      r.meet.track(V, r.hud.picture(), { kicker: 'Easy', name: 'Hoshizaka Drift Park', says: 'Start here.', tally: '540 m' }); const c = r.cams.cam; const go = (ms) => { for (let t = 0; t < ms; t += 33) r.frame(33, null, false); return [...c]; };
      const one = go(300); const two = go(2600); const words = r.hud.box.querySelector('.dr-meet').textContent; const map = r.hud.box.querySelectorAll('.dr-meet canvas').length; go(600); const p = r.me.pose; const back = [r.meet.on, Math.hypot(c[0] - p[0], c[2] - p[2]), r.state]; r.prefs.mode = was; r.toGarage();
      return JSON.stringify({ unknown, one, two, words, map, back });`));
    check('a track is seen from above before the first run on it, and then the lens is behind the car', !seen.unknown && Math.hypot(seen.one[0] - 10, seen.one[2] - 10) < 8 && Math.hypot(seen.two[0] - seen.one[0], seen.two[2] - seen.one[2]) > 8 && /Hoshizaka/.test(seen.words) && seen.map === 1 && !seen.back[0] && seen.back[1] < 12 && seen.back[2] === 'wait', JSON.stringify(seen));
    /* COMPANY on a free drive: follow, and past them lead. Whoever follows here
     * lifts when they are close, and still goes by one time in six where the car
     * in front is slow in a bend: for most of the time is what is asked */
    const pal = JSON.parse(await ev(`${R} const was = { ...r.prefs }; const hands = r.readHands; let stop = false; const set = (q) => Object.assign(r.me.input, { throttle: 0, brake: 0, hand: 0, clutch: 0, steer: 0 }, q);
      const { DriftBot, planOf, SKILLS } = await import('/src/game/drift/bot.js'); let B = null; r.readHands = () => { if (stop) { set({ brake: 1 }); return; } const q = B.drive(0.033, r.me.car); set({ throttle: Math.max(0.2, q.throttle * (r.apart < 8 ? 0.4 : 0.8)), brake: q.brake, steer: q.steer, hand: q.hand }); };
      const go = (ms, each = null) => { for (let t = 0; t < ms; t += 33) { r.frame(33, null, false); if (each) each(); } };
      r.prefs.mode = 'free'; r.prefs.help = false; r.prefs.pal = 0; r.toGarage(); r.relay(); r.begin('free'); B = new DriftBot(r.C, planOf(r.C, SKILLS[0]), 5); const alone = [r.pair, r.drawn.them ? r.drawn.them.visible : false, r.hud.vs.hidden];
      const closed = r.C.closed && !r.C.none; r.prefs.pal = 2; r.toGarage(); const row = r.rows().find((q) => q.name === 'Company'); stop = true; r.begin('free'); go(1500); const still = [r.pair, r.state, r.them.car.speed, r.leading, r.count]; stop = false; let far = 0; let led = 0; let n = 0; go(25000, () => { n += 1; led += r.leading ? 1 : 0; if (!r.leading) far = Math.max(far, r.apart); }); const follow = [led / n > 0.5, far, r.them.car.speed > 1, r.runMs > 20000];
      const s = r.them.on.s + 25; r.me.seat(s, 0, 9); go(1500); const lead = [r.leading, !r.hud.mir.hidden, r.hud.vsName.textContent, r.bot.plan === r.bot.behind];
      stop = true; let hit = 0; let past = false; go(16000, () => { hit = Math.max(hit, r.me.car.speed > 1.5 && r.idleMs > 2500 ? r.me.car.speed : 0); past = past || !r.leading; }); const idle = [past, hit];
      const film = r.take.ready && r.take.them.length === r.take.me.length; r.begin('run'); const run = [r.pair, r.drawn.them.visible, r.hud.vs.hidden, r.leading]; r.readHands = hands; set({}); Object.assign(r.prefs, was); r.toGarage(); r.relay();
      return JSON.stringify({ closed, alone, row: row && row.value, still, follow, lead, idle, film, run, skill: r.skill });`));
    check('company on a free drive waits for you to go, and is never lost while you follow', pal.closed && !pal.alone[0] && !pal.alone[1] && pal.alone[2] && pal.row === 'Pro' && pal.still[0] && pal.still[1] === 'wait' && pal.still[2] < 1 && !pal.still[3] && pal.still[4] === 0 && !pal.follow[0] && pal.follow[1] < 90 && pal.follow[2] && pal.follow[3], JSON.stringify(pal));
    check('once you are past they chase, and a car standing still is gone round and not run into', pal.lead[0] && pal.lead[1] && /chasing/.test(pal.lead[2]) && pal.lead[3] && pal.idle[0] && pal.idle[1] < 2, JSON.stringify([pal.lead, pal.idle]));
    check('and nobody of it is left for a run, but in the film', pal.film && !pal.run[0] && !pal.run[1] && pal.run[2] && pal.run[3], JSON.stringify([pal.film, pal.run]));
    /* A CUP: the three of them one after another, one lost on the way, and
     * put down half way through and taken up again */
    const cup = JSON.parse(await ev(`${R} const was = { ...r.prefs }; const kept = r.cups; const V = (t) => ({ total: t, line: 20, angle: 20, style: 20, points: 9000, best: 4000, topAngle: 0.9, topSpeed: 30, door: 2, fine: 0, bends: [], worst: null, run: t / 2, close: 20, copy: 15, spins: 0, hits: 0, grade: 'B' });
      const go = () => r.hud.panel.querySelector('.is-go, .gs-go, button').textContent; const said = [];
      const slaps = []; const paint = () => { r.drawn.me.mend(); const d = r.drawn.me.map.image.data; let h = 0; let shine = 0; for (let i = 0; i < d.length; i += 4) { h = (Math.imul(h, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; shine = (Math.imul(shine, 31) + d[i + 3]) | 0; } return [h, shine]; };
      const sky = []; const fight = (won) => { const old = paint(); r.score = [[V(won ? 70 : 30), V(50)], null]; r.round = 1; r.leading = false; r.state = 'run'; r.score[1] = [V(won ? 70 : 30), V(50)]; r.done(); said.push([r.skill, r.hour(), r.hud.panel.querySelector('.gs-tag').textContent, r.hud.panel.querySelector('.gs-title').textContent, go()]); sky.push(r.win && r.win.ok ? Boolean(r.win.rockets) : null); const now = paint(); slaps.push([Boolean(r.hud.panel.querySelector('.dr-stuck svg')), now[0] !== old[0], now[1] === old[1]]); };
      r.prefs.mode = 'cup'; r.prefs.hour = 'own'; r.prefs.cup = null; r.toGarage(); const first = r.skill;
      r.begin(); fight(true); r.begin(); fight(false); r.toGarage(); const back = [r.skill, r.rows().find((q) => q.name === 'Mode').value];
      r.begin(); r.state = 'run'; r.restart(); const again = [r.skill, r.prefs.cup.lost]; fight(true); r.begin(); const top = [r.bot.seed - 3, r.bot.wits.skill ?? null]; const bare = !r.trophy.mesh || !r.trophy.mesh.visible; const hands = r.readHands; r.readHands = () => { Object.assign(r.me.input, { throttle: 1, brake: 0, hand: 0, clutch: 0 }); }; r.count = 0; r.countSaid = 0; for (let t = 0; t < 6000; t += 33) r.frame(33, null, false); r.readHands = hands; fight(true);
      const w = r.win; for (let t = 0; t < 14000; t += 33) r.frame(33, null, false); const bow = [r.take.ready, w.rockets && w.rockets.n, w.still === true, w.car.car.speed < 0.3, r.cams.cam[1] < w.car.pose[1] + 1.2];
      /* and the first picture of its page: the car with the cup on it, under them */
      let leaf = null; if (r.take.edit) { r.take.paged = true; r.take.stills = null; let roofed = false; const got = r.take.still(0, (from) => { roofed = r.trophy.mesh.visible; const c = document.createElement('canvas'); c.width = 160; c.height = 90; c.getContext('2d').drawImage(from, 0, 0, 160, 90); return c; }); const c = await got; const d = c.getContext('2d').getImageData(0, 0, 160, 90).data; const tones = new Set(); for (let i = 0; i < d.length; i += 4) tones.add((d[i] >> 5) * 64 + (d[i + 1] >> 5) * 8 + (d[i + 2] >> 5)); leaf = [roofed, tones.size, Math.hypot(r.cams.cam[0] - w.car.pose[0], r.cams.cam[2] - w.car.pose[2]), !r.trophy.mesh.visible, !r.paper.live]; r.take.paged = null; }
      const won = [r.cupWon, r.prefs.cup]; r.toGarage(); r.frame(16.7, null, false); const roof = [r.cups, r.trophy.mesh.visible, r.trophy.mesh.parent === r.drawn.me.lean, r.trophy.mesh.position.y > 0.9];
      r.begin(); r.frame(16.7, null, false); const off = !r.trophy.mesh.visible; Object.assign(r.prefs, was); r.toGarage(); const worn = paint(); r.car(r.prefs.car, r.prefs.livery); const again3 = paint()[0] === worn[0]; const all = r.rivalry.kept; r.rivalry.kept = []; r.car(r.prefs.car, r.prefs.livery); const clean = paint()[0] !== worn[0]; r.rivalry.kept = all; r.car(r.prefs.car, r.prefs.livery); return JSON.stringify({ slaps, worn: [again3, clean], first, said, back, again, bare, won, roof, off, sky, bow, leaf, top, met: [0, 1, 2].map((k) => r.rivalry.of(k)).map((q) => [q.won, q.lost]), high: r.dh.quality === 'high', kept });`));
    check('a cup is Rookie, Pro and Legend, one after another, and a lost one is driven again', cup.first === 0 && cup.said.map((q) => q[0]).join() === '0,1,1,2' && cup.back[0] === 1 && /2 of 3/.test(cup.back[1]) && cup.again.join() === '1,2', JSON.stringify(cup));
    check('it is won in silver when one was lost, and it is on the roof of the car, but not of one that is driven', cup.won[0] === 1 && cup.won[1] === null && cup.said[3][3].startsWith('You win the Cup!') && cup.roof.join() === '1,true,true,true' && cup.bare && cup.off, JSON.stringify(cup.roof));
    check('whoever is met in it drives as well as they are said to, and remembers it', cup.top[0] === 2 && JSON.stringify(cup.met) === '[[1,0],[1,1],[1,0]]', JSON.stringify([cup.top, cup.met]));
    check('whoever is beaten for the first time leaves a sticker on the car, once, and it is there on the next one made', cup.slaps.map((q) => q.map(Number).join('')).join() === '111,001,111,111' && cup.worn.join() === 'true,true', JSON.stringify([cup.slaps, cup.worn]));
    check('rockets go up for a cup and for nothing less, and the car stops under them', cup.sky.join() === 'false,false,false,true' && cup.bow[1] > 5 && cup.bow[2] && cup.bow[3] && cup.bow[4], JSON.stringify([cup.sky, cup.bow]));
    check('its page of manga has the car with the cup on it, and nothing of that is left in the film', cup.leaf && cup.leaf[0] && cup.leaf[1] > 25 && cup.leaf[2] < 7 && cup.leaf[3] && cup.leaf[4], JSON.stringify(cup.leaf));
    check('the light goes down with it on High and stays as it is on the rest', cup.said.map((q) => q[1]).join() === (cup.high ? 'own,dusk,dusk,moonlit' : 'own,own,own,own'), JSON.stringify(cup.said));
    /* the next of a cup is made while the results are read, and the car before
     * it is let go only once the new one has been sent: made at the press it was
     * a late frame, and the card linked the car's program again every time */
    const next = JSON.parse(await ev(`${R} const was = { ...r.prefs }; const V = (t) => ({ total: t, line: 20, angle: 20, style: 20, points: 9000, best: 4000, topAngle: 0.9, topSpeed: 30, door: 2, fine: 0, bends: [], worst: null, run: t / 2, close: 20, copy: 15, spins: 0, hits: 0, grade: 'B' });
      const P = WebGL2RenderingContext.prototype; const link = P.linkProgram; let links = 0; P.linkProgram = function (...a) { links += 1; return link.apply(this, a); }; const go = (ms) => { for (let t = 0; t < ms; t += 33) r.frame(33, null, false); };
      r.prefs.mode = 'cup'; r.prefs.hour = 'midday'; r.prefs.cup = { on: r.C.id, at: 0, lost: 0 }; r.toGarage(); go(1500); r.begin(); const first = r.drawn.them; links = 0;
      r.score = [[V(70), V(50)], [V(70), V(50)]]; r.round = 1; r.leading = false; r.state = 'run'; r.done(); go(200); const soon = Boolean(r.next); go(2000); const made = r.next && [r.next.skill, r.next.car.visible, r.drawn.them === first]; const car = r.next && r.next.car;
      r.begin(); go(200); const met = [r.them.skill, r.drawn.them === car, car && car.visible, r.next, r.gone.length, first.root.parent]; P.linkProgram = link; Object.assign(r.prefs, was); r.toGarage(); return JSON.stringify({ soon, made, met, links });`));
    check('a cup\'s next rival is made ready while the results are read, and no program again', !next.soon && next.made && next.made.join() === '1,false,true' && next.met.join() === '1,true,true,,0,' && next.links === 0, JSON.stringify(next));
    /* CALLED OUT: whoever only ever drives alone is asked by the first of them
     * they have not beaten, not every time, whose car is made while they read
     * it, and by all three once they have; and one press is the battle */
    const call = JSON.parse(await ev(`${R} const was = { ...r.prefs }; const all = r.rivalry.kept; const cups = r.cups; const V = (t) => ({ total: t, line: 20, angle: 10, style: 10, points: 9000, best: 4000, topAngle: 0.9, topSpeed: 30, door: 0, fine: 0, bends: [], worst: null, run: t / 2, close: 0, copy: 0, spins: 0, hits: 0, grade: 'D' });
      const go = (ms) => { for (let t = 0; t < ms; t += 33) r.frame(33, null, false); }; const one = (won, marks = 40) => { r.rivalry.kept = [0, 1, 2].map((k) => ({ won: k < won ? 1 : 0, lost: 0, row: 1, by: 3, manner: 0 })); r.prefs.mode = 'run'; r.begin('run'); r.result = { v: V(marks), was: 99, pb: false, aided: true, help: true, late: false, top: {}, up: [] }; r.state = 'run'; r.done(); const b = r.hud.panel.querySelector('.dr-call'); return b && [b.querySelector('b').textContent, b.querySelector('q').textContent, r.result.call.manner]; };
      r.runs = 0; const asks = [one(0), one(0), one(0), one(0)].map(Boolean); r.runs = 0; const pro = one(1); r.runs = 0; r.recall = () => { r.cups = 0; }; const three = one(3); r.runs = 0; r.recall = () => { r.cups = 1; }; const none = one(3); delete r.recall; r.runs = 0; const poor = one(0, 4); r.runs = 0;
      const rookie = one(0); go(2200); const ready = r.next && r.next.skill === 0 ? true : r.them && r.them.skill === 0; const b = r.hud.panel.querySelector('.dr-call'); const inRow = b.getBoundingClientRect().height > 30; b.click(); const met = [r.mode, r.skill, r.manner === rookie[2], r.prefs.mode, r.caller];
      r.rivalry.kept = all; r.cups = cups; Object.assign(r.prefs, was); r.recall(); r.toGarage(); return JSON.stringify({ asks, pro, three, none, poor, rookie, ready, inRow, met });`));
    check('after a run alone whoever has not been beaten yet asks for a battle, once in three runs, and one press is it', call.asks.join() === 'true,false,false,true' && call.rookie && call.pro && call.three && /Rookie/.test(call.rookie[0]) && /Pro/.test(call.pro[0]) && call.three[0] === 'Cup' && !call.none && !call.poor && call.ready && call.inRow && call.met.join() === 'battle,0,true,battle,', JSON.stringify(call));
    /* THE CAMERA QUAD: up from the lights to the line, near the car and never
     * at the height of its road, clear of the lens, over the right way but for
     * a roll when the stands cheer, and at home where it has no business. It
     * is paid for: the wire and the strings are one thing to draw, and lamps a
     * place has none of are none */
    const wing = JSON.parse(await ev(`${R} const { DriftBot, planOf } = await import('/src/game/drift/bot.js'); const was = { ...r.prefs }; const W = () => r.wing; const V3 = W().up.constructor;
      const { kerbsideMeshes } = await import('/src/maps/gtring/venuemesh.js'); const { startLights } = await import('/src/maps/gtring/swept.js'); const string = { kind: 'string', a: [0, 5, 0], b: [9, 5, 0], sag: 1, pts: [] };
      const K = (list) => { const k = kerbsideMeshes({ kerbside: list }, null, true); const n = k.lines.length ? [k.lines.length, k.lines[0].name, k.lines[0].geometry.attributes.position.count] : 0; k.dispose(); return n; }; const L0 = startLights([]); const L1 = startLights([{ x: 0, y: 0, z: 0 }]);
      const paid = [K([string]), K([]), L0.mesh.visible, L1.mesh.visible]; L0.dispose(); L1.dispose(); const wired = r.flown() || r.wired; r.wired = true;
      r.prefs.cam = 'chase'; r.begin('run'); r.held = false; const bot = new DriftBot(r.C, planOf(r.C, 1), 3);
      ${BARE} r.readHands = function () { const i = bot.drive(1 / 60, this.me.car, null); const I = this.me.input; I.throttle = i.throttle; I.brake = i.brake; I.steer = i.steer; I.hand = i.hand; I.clutch = 0; I.shift = 0; };
      r.frame(16.7, null, false); const first = W().mesh.visible; let far = 0; let low = 99; let lens = 99; let least = 1; let gap = 0; let had = null; let shots = 0; let busy = 0; const u = new V3(); const real = W().flip; W().flip = () => {};
      for (let n = 0; n < 1300; n += 1) { if (r.state === 'wait') r.me.input.throttle = 1; r.frame(16.7, null, false); const X = W().mesh.position; const c = r.me.car; const C = r.cams.cam; if (n < 60) continue;
        far = Math.max(far, Math.hypot(X.x - c.x, X.z - c.z)); low = Math.min(low, X.y - c.y); lens = Math.min(lens, Math.hypot(X.x - C[0], X.y - C[1], X.z - C[2])); u.set(0, 1, 0).applyQuaternion(W().mesh.quaternion); least = Math.min(least, u.y);
        if (had) gap = Math.max(gap, Math.hypot(X.x - had[0], X.y - had[1], X.z - had[2])); had = [X.x, X.y, X.z]; shots = Math.max(shots, W().shot); busy = Math.max(busy, W().busy); }
      W().flip = real; const paint = W().mesh.geometry.attributes.color.array; const sum = () => paint.reduce((a, b) => a + b, 0); W().glow(undefined); const day = sum(); W().glow(1); const dark = sum() / day; W().glow(undefined); r.cheer(true); let over = 1; for (let n = 0; n < 90; n += 1) { r.frame(16.7, null, false); u.set(0, 1, 0).applyQuaternion(W().mesh.quaternion); over = Math.min(over, u.y); } const still = W().roll;
      r.prefs.cam = 'quad'; r.frame(16.7, null, false); const own = W().mesh.visible; r.prefs.cam = 'chase'; r.filmers.set('x', {}); r.frame(16.7, null, false); const friend = r.wing.mesh.visible; r.filmers.delete('x'); r.frame(16.7, null, false); const back = W().mesh.visible;
      delete r.readHands; delete r.hold.step; r.finish(); r.done(); const after = W().mesh.visible; Object.assign(r.prefs, was); r.toGarage(); const home = W().mesh.visible; r.wired = wired;
      return JSON.stringify({ dark, wired, paid, first, far, low, lens, least, gap, shots, busy, over, still, own, friend, back, after, home });`));
    check('a camera quad flies with the car, near it and over it, clear of the lens, and never jumps', wing.first && wing.far < 16 && wing.low > 1 && wing.lens > 1.6 && wing.least > 0.45 && wing.gap < 1.2 && wing.shots > 1 && wing.busy > 0.8 && wing.dark > 2, JSON.stringify(wing));
    check('it rolls right over when the stands cheer, and is not up in its own picture, beside a friend\'s quad, or after the run', wing.over < -0.8 && wing.still === 0 && !wing.own && !wing.friend && wing.back && !wing.after && !wing.home, JSON.stringify(wing));
    check('something else is no longer drawn for it, and where nothing was it stays at home', wing.paid.join() === '1,wire,28,0,false,true' && wing.wired === false, JSON.stringify([wing.paid, wing.wired]));
    /* a controller's lead pulled out mid run: the car waits, and says who has it */
    await ev(`${R} r.begin('run'); r.held = false; r.state = 'run'; window.__pads = navigator.getGamepads; const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, mapping: 'standard', connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
      navigator.getGamepads = () => [pad, null, null, null]; await new Promise((k) => setTimeout(k, 300)); pad.buttons[7] = { pressed: true, touched: true, value: 1 }; return 1;`);
    check('a controller is taken up on the road', await until(`${R} return r.hands.src === 'pad' && r.rig.had === 'pad';`, 15000));
    await ev('navigator.getGamepads = () => [null, null, null, null]; return 1;');
    check('pulled out, the run waits', await until("return window.__ui.screen === 'paused';", 15000));
    await ev("window.__ui.act('resume'); return 1;");
    check('and says who drives when it goes on', await until(`${R} return /unplugged/i.test(r.hud.flashBox.textContent) && r.hud.flashBox.classList.contains('is-on') && window.__ui.screen === 'flight';`, 15000), await ev(`${R} return [r.hands.src, r.state, r.hud.flashBox.textContent, window.__ui.screen].join();`));
    await ev(`${R} navigator.getGamepads = window.__pads; return 1;`);
    /* Tab, by a slip of the left hand, and then the hand brake: it presses no
     * button of the page (the form for a bug came up in the middle of a slide) */
    const slip = [];
    for (const word of ['Report', 'Pause']) {
      slip.push(await ev(`${R} r.begin('run'); r.held = false; r.state = 'run'; const b = [...document.querySelectorAll('button')].find((x) => x.textContent.startsWith('${word}') && x.getBoundingClientRect().width > 8); b.focus(); return document.activeElement === b;`));
      await page.tap('Space');
      await sleep(400);
      slip.push(await ev("return window.__ui.screen === 'flight' && document.activeElement === document.body && [...document.querySelectorAll('.name-dialog')].every((d) => d.hidden);"));
    }
    check('the hand brake presses no button that Tab has lit', slip.every(Boolean), slip.join());
    /* a road that does not come round again, on a free drive: at the foot of it R
     * put the car back where it was, with its nose to a barrier */
    const foot = await ev(`${R} const { C, me } = r; const was = C.closed; const hold = r.frame; const o = []; r.frame = () => {}; try {
      r.prefs.pal = 0; r.begin('free'); r.held = false; r.state = 'run'; C.closed = false; const low = () => { r.state = 'run'; me.seat(C.length - 25, 0, 0); };
      me.seat(C.length / 2, 0, 0); r.restart(); o.push(Math.abs(me.on.s - C.length / 2) < 3);
      low(); r.restart(); o.push(me.on.s < C.length / 2);
      low(); for (let i = 0; i < 50; i += 1) r.mind(0.1); o.push(me.on.s > C.length - 60); for (let i = 0; i < 20; i += 1) r.mind(0.1); o.push(me.on.s < C.length / 2);
      C.closed = true; low(); const were = me.on.s; r.restart(); o.push(Math.abs(me.on.s - were) < 3 || [were, me.on.s, C.length, r.state, r.mode]); } finally { C.closed = was; r.frame = hold; } return o.join();`);
    check('at the foot of a road that ends, R or standing about is the top of it again, and nowhere else', foot === 'true,true,true,true,true', foot);
    /* leaning on a wall just off the edge, wheels spinning and nowhere to go: a
     * car stood so for minutes, too near to be fetched */
    const lean = await ev(`${R} const { C, me } = r; const hold = r.frame; const o = []; r.frame = () => {}; try { r.begin('run'); r.held = false;
      const stand = (d, gas, n) => { r.state = 'run'; me.seat(30, d, 0); me.input.throttle = gas; me.input.brake = 0; for (let i = 0; i < n; i += 1) { me.car.vx = 0; me.car.vz = 0; me.car.speed = 0; r.mind(0.1); } return Math.abs(me.on.d - d) < 0.1; };
      o.push(stand(C.half + 1.2, 1, 45), !stand(C.half + 1.2, 1, 55), stand(C.half + 1.2, 0, 90), stand(C.half - 1, 1, 90)); me.input.throttle = 0; } finally { r.frame = hold; } return o.join();`);
    check('a car that is off the edge and gets nowhere with the gas on is put on the road again, and no other', lean === 'true,true,true,true', lean);
    await ev(`${R} r.toGarage(); return 1;`);
    check('with the car on the road all the way, up the hill and down', run.off < 0.6, `${run.off} m from it at most`);
    check('and a film of it', run.took > 300 && run.shots > 3, `${run.took} looks, ${run.shots} shots`);
    /* laid on the plane of the car, one in six was under a road with crests in it */
    const laid = await ev(`${R} const { sPos, sDark, sAll } = r.fx; const ask = r.dh.tyres().ground; const o = {}; let n = 0; let under = 0; let over = 0;
      for (let i = 0; i < sAll * 4; i += 1) { if (sDark.array[i] < 0.02) continue; const [x, y, z] = sPos.array.subarray(i * 3, i * 3 + 3); if (ask.forget) ask.forget(y); ask(x, z, o); n += 1; under += y < o.y ? 1 : 0; over += y > o.y + 0.06 ? 1 : 0; }
      return { n, under, over };`);
    check('and its tyres\' lines lie on the road, none under it', laid.n > 400 && laid.under < laid.n * 0.005 && laid.over < laid.n * 0.02, JSON.stringify(laid));
    /* a slide that went wide laid white smoke on the grass, or nothing */
    const dust = await ev(`${R} const { fx, me } = r; const { ground } = me.car.world; const p = me.pose.slice(); const o = {}; const F = r.C; const P = (await import('/src/car/drawncar.js')).P;
      let at = null; for (let i = 20; i < F.x.length && !at; i += 3) { for (const s of [1, -1]) { const x = F.x[i] - F.tz[i] * (F.half + 3) * s; const z = F.z[i] + F.tx[i] * (F.half + 3) * s; o.kind = 'tarmac'; if (ground.forget) ground.forget(); ground(x, z, o); if (o.kind === 'grass' || o.kind === 'gravel') { at = { x, y: o.y, z, hx: F.tx[i], hz: F.tz[i], x0: F.x[i], z0: F.z[i] }; break; } } }
      if (!at) return 'no grass';
      const go = (x, z, y) => { fx.clear(); p.fill(0); p.set([x, y, z, at.hx, at.hz]); p[P.speed] = 20; p[P.vx] = at.hx * 20; p[P.vz] = at.hz * 20; p[P.slip] = 0.5; p[P.smokeL] = 1; p[P.smokeR] = 1; p[P.throttle] = 1; const was = fx.next; for (let n = 0; n < 12; n += 1) fx.from(0, p, r.drawn.me.body, 1 / 60);
        const c = { white: 0, earth: 0, bits: 0 }; for (let i = was; i !== fx.next; i = (i + 1) % fx.most) { if (fx.look.array[i * 4 + 3] === 1) c.bits += 1; else if (fx.tint.array[i * 3 + 2] > 0.99) c.white += 1; else c.earth += 1; } return c; };
      o.kind = 'tarmac'; if (ground.forget) ground.forget(); ground(at.x0, at.z0, o); const road = go(at.x0, at.z0, o.y); const off = go(at.x, at.z, at.y); fx.clear(); return { road, off };`);
    check('a slide on the road smokes white, and off it throws up the ground', Boolean(dust.road) && dust.road.white > 4 && !dust.road.earth && !dust.road.bits && dust.off.earth > 4 && !dust.off.white && dust.off.bits > 0, JSON.stringify(dust));
    await ev(`${R} r.toGarage(); return 1;`);
    await ev(`${R} r.prefs.cam = 'chase'; r.prefs.mode = 'free'; r.relay(); r.sheet.draw(); return 1;`);
    check('free drive has the whole lap', await ev(`${R} return r.C.closed && r.C.length > 5000;`), await ev(`${R} return r.C.part + ', ' + Math.round(r.C.length) + ' m';`));
    check('begun where the stretch is', await ev(`${R} return Math.hypot(r.me.car.x - r.C.x[r.C.wrap(Math.round(r.C.startS / r.C.ds))], r.me.car.z - r.C.z[r.C.wrap(Math.round(r.C.startS / r.C.ds))]) < 12;`));
    await ev(`${R} r.prefs.mode = 'run'; r.relay(); return 1;`);
    /* there and back again leaves the scene as it was */
    const there = async () => {
      await press('Race cars');
      await until(`${R} return Boolean(r && !r.parts && document.querySelector('.gs.is-setup'));`, 40000);
      await sleep(300);
      return scene();
    };
    const s0 = await there();
    check('Race cars is the race car again', await ev(`${R} return Boolean(r && !r.parts);`));
    await press('Drift cars');
    await until(`${R} return Boolean(r && r.parts);`, 40000);
    await sleep(300);
    const s1 = await there();
    check('and there and back leaves nothing behind', s1 === s0, `${s0} then ${s1}`);
    stood('after two cars and a run, what stands still is where it is drawn', await ev(STILL));
    await ev("window.__ui.onRide('stop'); return 1;");
    check('out of it is a quad again', await until('return window.__ride() === null', 8000));
    const errs = pageErrors(page).filter((e) => !/assets\/cover\//.test(e));
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* The same car on the glass: each control in reach, on top and let go of. */
async function sceneDriveTouch() {
  for (const [w, h] of [[844, 390], [1024, 768]]) {
    console.log(`drivetouch: a drift car on the glass at ${w} by ${h}`);
    const page = await openPage({ root: ROOT, width: w, height: h, touch: true, url: '/index.html?map=drift&fly=1&unlock=1' });
    const { ev, until } = asks(page);
    const R = 'const r = window.__ride();';
    try {
      await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'drift');", 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 20000);
      await sleep(400);
      const box = (c) => `(() => { const e = document.querySelector('${c}'); if (!e) return null; const b = e.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2; const t = document.elementFromPoint(x, y); return { x, y, w: Math.round(b.width), h: Math.round(b.height), on: b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1, top: Boolean(t && (t === e || e.contains(t))) }; })()`;
      const go = JSON.parse(await ev(`return JSON.stringify(${box('.gs .gs-go')})`));
      check('the garage fits, with Drive in reach', go && go.on && go.top && go.h >= 36, JSON.stringify(go));
      await ev(`${R} r.begin('run'); return 1;`);
      await sleep(300);
      const at = JSON.parse(await ev(`return JSON.stringify({ steer: ${box('.dr-steer')}, gas: ${box('.dr-t-gas')}, brake: ${box('.dr-t-brake')}, hand: ${box('.dr-t-hand')}, again: ${box('.dr-t-again')}, cam: ${box('.dr-t-cam')} });`));
      check('steer, gas, brake, hand brake and restart are on the glass and on top', ['steer', 'gas', 'brake', 'hand', 'again', 'cam'].every((k) => at[k] && at[k].on && at[k].top && at[k].w >= 44 && at[k].h >= 36), JSON.stringify(at));
      const touch = (type, points) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points }, page.sessionId);
      const gas = { x: at.gas.x, y: at.gas.y, id: 1 };
      await touch('touchStart', [gas]);
      check('a thumb on Gas drives it off', await until(`${R} return r.state === 'run';`, 30000));
      await touch('touchStart', [gas, { x: at.steer.x, y: at.steer.y, id: 2 }]);
      await touch('touchMove', [gas, { x: at.steer.x + 60, y: at.steer.y, id: 2 }]);
      if (h < 480) {
        /* on a small phone the lesson's words ran out of their card, over Restart, and Skip lay under it */
        const card = "const c = document.querySelector('.surf-learn.is-lesson'); const b = c && c.getBoundingClientRect();";
        if (await until(`${card} return Boolean(b && b.width);`, 8000)) {
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: true }, page.sessionId);
          await until('return innerWidth === 667;', 5000);
          const out = await ev(`${card} const hit = (q) => q.width && q.left < b.right && q.right > b.left && q.top < b.bottom && q.bottom > b.top; return [...[...c.querySelectorAll('*')].filter((e) => { const q = e.getBoundingClientRect(); return q.right > b.right + 1 || q.bottom > b.bottom + 1; }), ...[...document.querySelectorAll('.dr-touch button, .dr-score')].filter((e) => hit(e.getBoundingClientRect()))].map((e) => (e.textContent || e.className).slice(0, 24)).join('; ');`);
          check('the lesson card holds its words at 667 by 375, and is on no button', out === '', out);
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
          await until(`return innerWidth === ${w};`, 5000);
        } else {
          check('the lesson card is there to be looked at', false);
        }
      }
      check('a drag right steers right, with Gas held', await until(`${R} return r.touch.steer > 0.5 && r.touch.gas;`, 5000));
      await touch('touchEnd', []);
      check('and thumbs off lets go of both', await until(`${R} return r.touch.steer === 0 && !r.touch.gas;`, 5000));
      /* one thumb has the gas and the hand brake to work, and the one is
       * wanted with the other: it rolls */
      const has = () => ev(`${R} await new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q))); const T = r.touch; return ['gas', 'hand', 'brake'].filter((k) => T[k]).join() + ' ' + [...document.querySelectorAll('.dr-touch .is-down')].map((b) => b.textContent).join();`);
      const seen = [];
      await touch('touchStart', [{ x: at.gas.x, y: at.gas.y, id: 4 }]);
      seen.push(await has());
      for (const to of ['hand', 'gas', 'brake', 'hand']) {
        await touch('touchMove', [{ x: (at.gas.x + at[to].x) / 2, y: (at.gas.y + at[to].y) / 2, id: 4 }]);
        await touch('touchMove', [{ x: at[to].x, y: at[to].y, id: 4 }]);
        seen.push(await has());
      }
      await touch('touchEnd', []);
      seen.push(await has());
      check('a thumb rolls from Gas on to the hand brake with the gas still down, back, and on to the brake with it let go', seen.join('|') === 'gas Gas|gas,hand Gas,Hand|gas Gas|brake Brake|hand Hand| ', seen.join('|'));
      const knocks = await ev(`${R} const own = navigator.vibrate; const said = []; navigator.vibrate = (n) => { said.push(n); return true; };
        const { car } = r.me; const was = [car.slip, car.speed, r.touch.used, r.frame]; r.frame = () => {}; r.touch.used = true; Object.defineProperty(car, 'slip', { value: 0, writable: true, configurable: true }); Object.defineProperty(car, 'speed', { value: 15, writable: true, configurable: true });
        r.felt.reset(); for (const slip of [0, 0, 0.5, 0.6, 0.6, 0.6, 0.05, 0.05]) { car.slip = slip; r.buzz(60); } const n = said.length;
        r.touch.used = false; for (const slip of [0.5, 0.05]) { car.slip = slip; r.buzz(60); }
        delete car.slip; delete car.speed; [, , r.touch.used, r.frame] = was; try { [car.slip, car.speed] = was; } catch (e) { /* read only there */ } navigator.vibrate = own; return [n, said.length, ...said];`);
      check('a phone knocks once as the tail lets go and once as it comes back, and only one that is driven by thumbs', knocks[0] === 2 && knocks[1] === 2 && knocks.slice(2).every((n) => n > 8 && n < 60), knocks.join());
      await touch('touchStart', [{ x: at.steer.x + 40, y: at.steer.y - 30, id: 6 }]);
      const nub = await ev("const b = document.querySelector('.dr-steer i').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2];");
      check('and the stick is under the thumb wherever it lands', Math.hypot(nub[0] - at.steer.x - 40, nub[1] - at.steer.y + 30) < 6, `${nub} for ${at.steer.x + 40},${at.steer.y - 30}`);
      await touch('touchEnd', []);
      await touch('touchStart', [{ x: at.hand.x, y: at.hand.y, id: 5 }]);
      await until(`${R} return r.touch.hand;`, 3000);
      await ev("document.querySelector('.dr-t-hand').dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 5 })); return 1;");
      check('and a thumb taken away lets the hand brake go', await ev(`${R} return !r.touch.hand;`));
      await touch('touchEnd', []);
      await page.shot?.(`drivetouch-${w}`);
      if (h < 480) {
        /* A phone with a notch: Pause stands in from it, so what is beside
         * Pause has to as well. Camera stood under it. */
        await page.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 47, bottom: 21, right: 47 } }, page.sessionId);
        await sleep(300);
        const bad = await ev(`const all = [...document.querySelectorAll('.touch-pause, .dr-touch button')].filter((e) => e.offsetParent).map((e) => { const b = e.getBoundingClientRect(); return { n: e.textContent, l: b.left, r: b.right, t: b.top, b: b.bottom }; });
          const out = all.filter((q) => q.l < 46 || q.r > innerWidth - 46).map((q) => q.n + ' in the notch');
          for (const q of all) for (const o of all) if (q !== o && !/Gas|Brake|Hand/.test(q.n) && q.l < o.r && o.l < q.r && q.t < o.b && o.t < q.b) out.push(q.n + ' over ' + o.n);
          return all.length + ' buttons ' + out.join(', ');`);
        check('beside a notch no button is in it or on another', bad === '6 buttons ', bad);
        await page.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} }, page.sessionId);
        /* At the lights of a battle a phone has to hold what to do, what the
         * rival says and the count, in the longest of the languages. The first
         * lay on the other two, which made the rival's words half a line and
         * the count nothing at all. */
        await ev(`${R} r.begin('battle'); return 1;`);
        await until(`${R} if (r.meet && r.meet.on) r.touch.gas = true; return !(r.meet && r.meet.on);`, 20000);
        await ev(`${R} r.touch.gas = false; r.count = 2500; r.__hold = r.frame; r.frame = () => {}; const H = r.hud;
          H.tip.textContent = '\u0422\u044b \u0432\u043f\u0435\u0440\u0435\u0434\u0438. \u0417\u0430\u0439\u043c\u0438 \u0442\u0440\u0430\u0435\u043a\u0442\u043e\u0440\u0438\u044e \u0438 \u0440\u0430\u043d\u043e \u0432\u0441\u0442\u0430\u043d\u044c \u0431\u043e\u043a\u043e\u043c.\\nDieser Rivale lauert hinten und schl\u00e4gt dann zu.'; H.tip.hidden = false; H.says('So you are the new one here.'); H.flash('2', '', '', 9000); return 1;`);
        for (const [pw, ph] of [[844, 390], [667, 375], [390, 844]]) {
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: pw, height: ph, deviceScaleFactor: 1, mobile: true }, page.sessionId);
          await until(`return innerWidth === ${pw};`, 5000);
          await sleep(350);
          const on = await ev(`const words = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
            const see = (c) => [...document.querySelectorAll(c)].filter((e) => e.offsetParent && e.textContent.trim());
            const tip = document.querySelector('.dr-tip').getBoundingClientRect(); const out = [];
            for (const e of [...see('.dr-quip, .dr-flash.is-on, .dr-touch button, .touch-pause'), document.querySelector('.dr-vs')]) { const q = e.className === 'dr-vs' ? e.getBoundingClientRect() : words(e); if (q.width && tip.left < q.right - 1 && q.left + 1 < tip.right && tip.top < q.bottom - 1 && q.top + 1 < tip.bottom) out.push(e.className + ' ' + e.textContent); }
            if (tip.left < 0 || tip.right > innerWidth || !tip.width) out.push('off the page'); return out.join(', ');`);
          check(`at the lights of a battle nothing lies on anything at ${pw} by ${ph}`, on === '', on);
        }
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
        await ev(`${R} r.frame = r.__hold; r.toGarage && r.toGarage(); return 1;`);
      }
      /* come to by a link to the map, never by the Mini games page */
      await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('title'); return 1;");
      check('Leave is the Mini games page, on its card', await until("const u = window.__ui; return u.screen === 'title' && u.onGate() && u.gatePageNow() === 'games' && (u.items()[u.cursor] || {}).card === 'mg-drive';", 15000),
        await ev("const u = window.__ui; return u.screen + ' ' + u.gatePageNow() + ' ' + (u.items()[u.cursor] || {}).card;"));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * SURF IT (src/game/surf.js): from the Mini games card's own door to the
 * rope, a wave let go of and ridden with real keys, the pause's rows, a heat
 * to its end with its edit, the film of it, and off the board into a sea a
 * quad can be lost in. The wave's and the surfer's own rules are in
 * scripts/surf-check.js.
 */
async function sceneSurf() {
  console.log('surf: from the card to the end of a heat');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1', seed: [PAD_SEED] });
  const { ev, until } = asks(page);
  const hit = async (i) => {
    /* down, a frame or two and up in one go: held while the answer came back,
     * a busy machine's five frames were a button held, and one step was two */
    await ev(`const b = window.__pad.buttons[${i}]; const set = async (on) => { b.pressed = on; b.value = on ? 1 : 0; window.__pad.timestamp += 1; for (let n = 0; n < 2; n += 1) { await new Promise((k) => requestAnimationFrame(k)); } }; await set(false); await set(true); await set(false); return 1;`);
  };
  const R = 'const r = window.__ride();';
  const row = (action) => ev(`window.__ui.act('pause'); window.__ui.act('${action}'); return 1;`);
  const key = (type, code) => page.cdp.send('Input.dispatchKeyEvent', {
    type, key: code.slice(3).toLowerCase(), code, windowsVirtualKeyCode: code.charCodeAt(3),
  }, page.sessionId);
  try {
    await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 5000);
    await ev("const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === 'mg-surf')); u.select(); return 1;");
    await until("return Boolean(document.querySelector('.tp-page'))", 30000);
    await sleep(500);
    await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
    const up = await until('return Boolean(window.__ride && window.__ride())', 180000);
    check('the card\'s Surf it is in the water, with no quad to pick', up, up ? '' : JSON.stringify(await ev('return { screen: window.__ui.screen, map: window.__map && window.__map().id };')));
    if (!up) {
      return;
    }
    check('the loading screen is gone', await until("return getComputedStyle(document.getElementById('loading')).display === 'none';", 60000));
    await onePaint(ev);
    check('the set up page is first, with somebody on those waves behind it', await until(`${R} return Boolean(r.setup) && r.state === 'page' && r.people.self.on;`, 10000));
    const sheet = await ev("return document.querySelector('.gs.is-setup').textContent;");
    check('with the waves, the colours, the help and the camera on it', ['Ryujin Point', 'Set up', 'Waves', 'Heavy', 'Colours', 'Assists', 'Assisted', 'Camera', 'Bot quad', 'Film it', 'lets go of the rope'].every((w) => sheet.includes(w)), sheet);
    await hit(12);
    await hit(12);
    await hit(12);
    await hit(12);
    await hit(12);
    await hit(15);
    check('a pad goes up to the colours and turns them', await until(`${R} return r.prefs.kit === 1 && r.people.all[r.people.SELF].kit === 1;`, 5000));
    await page.tap('KeyW');
    await page.tap('KeyD');
    check('keys to the waves: another size, and the sea behind it is that', await until(`${R} return r.at.brk.size.id === 'giant' && r.state === 'page' && r.people.self.on;`, 10000));
    await page.tap('KeyA');
    await until(`${R} return r.at.brk.size.id === 'heavy';`, 10000);
    await page.tap('Enter');
    check('Enter is away', await until(`${R} return !r.setup && !document.querySelector('.gs.is-setup');`, 5000));
    check('first a look at it coming, sat out there', await until(`${R} return r.state === 'sit' && r.people.self.sat && r.hud.tip.textContent.startsWith('The next wave is coming') && r.startAt - r.t < 4.5;`, 10000));
    await key('keyDown', 'KeyW');
    check('a press skips that, and does not let go of the rope as well', await until(`${R} return r.state !== 'sit';`, 1500) && await ev(`${R} return r.state === 'tow' && r.model.state === 'tow' && r.t - r.startAt < 1.4;`));
    await key('keyUp', 'KeyW');
    await sleep(200);
    check('on the rope, on the first wave', await until(`${R} return r.state === 'tow' && r.wave === 0;`, 30000));
    await key('keyDown', 'KeyW');
    check('W lets go of it', await until(`${R} return r.state === 'ride' || r.model.state === 'ride';`, 30000));
    await key('keyUp', 'KeyW');
    check('and the quad on the headland has not moved', await ev('return Boolean(window.__craftState().landed && !window.__craftState().flownThisRun);'));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await sleep(300);
    const held = await ev(`${R} return [r.t, r.model.z].join();`);
    await sleep(900);
    check('the pause holds the sea', await ev(`${R} return [r.t, r.model.z].join();`) === held);
    const rows = await ev("return window.__ui.items().map((i) => i.label).join(', ')");
    check('and its rows are the ones every game has', PAUSE_ROWS.test(rows) && rows.includes('Waves'), rows);
    check('with nothing of the game lying on them', await ev("return [...document.querySelectorAll('.ride-hud > *')].every((e) => getComputedStyle(e).display === 'none');"));
    check('and the page can be told what they are set to', JSON.stringify(await ev(`${R} return r.pauseValues();`)) === JSON.stringify({ 'ride-cam': 'Bot quad', 'ride-mode': 'Assisted', 'ride-size': 'Heavy' }));
    await ev("window.__ui.act('resume'); return 1;");
    await row('ride-cam');
    check('Change the camera is their own eyes', await ev(`${R} return r.camMode === 'board';`));
    await row('ride-cam');
    await row('ride-size');
    check('Change the waves is a new heat on the next size', await ev(`${R} return r.wave === 0 && r.marks.length === 0 && r.at.brk.size.id !== 'heavy';`));
    await ev(`${R} r.setSize('heavy'); return 1;`);
    /* a small window, in the words a Spanish pilot reads: what is said on a wave
     * lay on the score, and a shout on the tip under it */
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(150);
    const long = await ev(`${R} const H = r.hud; const was = [H.best, H.split, H.tip, H.note, H.words, H.flash].map((e) => [e, e.textContent, e.hidden]); const had = H.box.className; const off = H.learn.hidden; const how = H.flash.className;
      H.best.textContent = 'Ola 3 de 3, El bowl del oeste'; H.split.textContent = 'Bodhi va en cabeza. Necesitas 4.8'; H.words.textContent = 'Salta otra vez del labio y échate hacia atrás en el aire'; H.note.textContent = 'Empieza el giro en cuanto dejes el labio, y suelta Freno cuando hayas dado la vuelta.'; H.tip.textContent = 'Estás en el tubo. Velocidad si se cierra, Freno si te estás saliendo por delante.'; H.tip.hidden = false; H.learn.hidden = false;
      H.flash.textContent = '¡Se cierra!'; H.flash.append(Object.assign(document.createElement('small'), { textContent: 'Sal por delante' })); H.flash.classList.add('is-on'); H.flash.style.transition = 'none';
      for (const [c, on] of [['is-busy', true], ['is-over', false], ['is-rival', false], ['is-taught', true], ['is-eyes', false]]) H.box.classList.toggle(c, on);
      const at = (e) => { const g = document.createRange(); g.selectNodeContents(e); const q = e === H.flash ? g.getBoundingClientRect() : e.getBoundingClientRect(); return { left: q.left + 5, right: q.right - 5, top: q.top + 5, bottom: q.bottom - 5 }; };
      const all = ['.surf-learn', '.ride-top', '.surf-note', '.ride-tip', '.ride-flash'].map((c) => [c, at(document.querySelector('.surf-hud ' + c))]); const out = [];
      for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) { const [m, p] = [all[i][1], all[j][1]]; if (m.left < p.right && p.left < m.right && m.top < p.bottom && p.top < m.bottom) out.push(all[i][0] + ' and ' + all[j][0]); }
      H.box.className = had; H.learn.hidden = off; H.flash.className = how; H.flash.style.transition = ''; for (const [e, t, h] of was) { e.textContent = t; e.hidden = h; } r.hud.last = {}; return out;`);
    /* and between waves: the card of four and the word for the next wave, which
     * lay on its corner in a window 800 wide */
    const between = [];
    for (const [width, height] of [[800, 600], [800, 500], [1024, 600]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await sleep(150);
      between.push(...await ev(`const root = document.querySelector('.surf-hud'); const had = root.className; root.classList.remove('is-busy', 'is-taught'); root.classList.add('is-over');
        const card = document.createElement('div'); card.className = 'surf-heat'; card.style.animation = 'none';
        card.innerHTML = '<div class="surf-mark"><b>10.0</b><span>Bodhi</span></div><div><div class="surf-made" style="width:360px;height:150px"></div></div>'; root.append(card);
        const tip = root.querySelector('.ride-tip'); const was = [tip.textContent, tip.hidden]; tip.textContent = 'W para la siguiente ola'; tip.hidden = false;
        const a = card.getBoundingClientRect(), b = tip.getBoundingClientRect(); const out = [];
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push('on each other at ' + innerWidth + ' x ' + innerHeight);
        if (b.right > innerWidth || a.top < 0) out.push('off the glass at ' + innerWidth + ' x ' + innerHeight);
        card.remove(); [tip.textContent, tip.hidden] = was; root.className = had; return out;`));
    }
    check('and between waves the word for the next one is clear of the card', between.length === 0, between.join(', '));
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    check('and in a small window, in long words, nothing said on a wave lies on anything else', long.length === 0, long.join(', '));
    /* a whole heat, by the ride's own frames and a bot's hands */
    const done = await ev(`${R} const { SurfBot } = await import('/src/game/surfbot.js'); const b = new SurfBot(0.9, 5); const real = r.read;
      r.read = () => b.think(r.model, 1 / 60, r.t); let n = 0; window.__seen = [];
      while (r.state !== 'done' && n < 12000) { r.frame(1000 / 60, null, false); n += 1; if (n % 131 === 0 && r.state === 'ride') window.__seen.push([r.take[r.take.length - 1].t, r.model.x, r.model.y, r.model.z, r.t]); if (n % 200 === 0) await new Promise((q) => setTimeout(q, 0)); }
      r.read = real; return { state: r.state, marks: r.marks, n };`);
    check('a heat of three is surfed to its end', done.state === 'done' && done.marks.length === 3 && done.marks.some((m) => m > 3), JSON.stringify(done));
    check('then the results are up, over the edit', await until(`${R} return r.state === 'done' && Boolean(r.edit) && !r.hud.panel.hidden;`, 30000));
    const panel = await ev(`${R} return r.hud.panel.textContent;`);
    check('with the heat on them, and the way to the film', /Watch your film/.test(panel) && /Surf again/.test(panel), panel.slice(0, 200));
    const acts = await ev("return [...document.querySelectorAll('.surf-res .gs-acts button')].map((b) => b.textContent).join();");
    check('and the buttons every game has, in their order', acts === 'Surf again,Film it,Set up,Watch your film,Change track,Manga page,Leave', acts);
    /* a sitting is many heats, and each page of it was kept by the window until
     * somebody next sized it: 142 pieces for every look at Change track */
    const hears = async () => {
      await page.cdp.send('HeapProfiler.collectGarbage', {}, page.sessionId);
      await page.cdp.send('HeapProfiler.collectGarbage', {}, page.sessionId);
      return (await page.cdp.send('Memory.getDOMCounters', {}, page.sessionId)).jsEventListeners;
    };
    const pages = async (n) => {
      for (let i = 0; i < n; i += 1) {
        await ev(`${R} r.showPanel(); r.changeTrack(); return 1;`);
        await until("return Boolean(document.querySelector('.tp-card'));", 5000);
        /* a page just up takes no press */
        await sleep(700);
        await page.tap('Escape');
        await until("return !document.querySelector('.tp-card');", 5000);
      }
      await sleep(200);
      return hears();
    };
    await page.cdp.send('HeapProfiler.enable', {}, page.sessionId);
    const kept = [await pages(2), await pages(4)];
    check('results and Change track pages that are gone are let go of', kept[1] - kept[0] < 11, kept.join(' then '));
    /* A ROOM THAT IS FULL. Thirty of them on one wave: the card between two
     * waves ran off the top of the picture, and the results went on saying Best
     * in the water after a friend still out there had beaten it. */
    const full = await ev(`${R} const env = r.env; const had = { mates: env.mates, tell: env.tellMarks, was: r.mates, shared: r.shared, marks: r.marks, last: r.result }; const now = r.t; r.shared = () => now; env.tellMarks = () => {};
      let them = Array.from({ length: 29 }, (x, i) => ({ id: 'p' + i, name: 'Kite Runner the Third of Bells ' + i, marks: [80 - i, 31, 40] })); env.mates = () => them.map((m) => ({ ...m }));
      r.mates = env.mates(); r.marks = [4, 7.2, 8.8]; r.result = { ...r.result, pb: false, place: 1 }; r.showPanel(); const said = () => [r.badge.textContent, r.rows.children.length, (r.rows.querySelector('.is-me b') || {}).textContent].join(' / '); const out = [said()];
      const beat = (n) => { them = them.map((m, i) => (i < n ? { ...m, marks: [100, 98, 90] } : m)); r.askMs = 0; r.water(1); out.push(said()); }; beat(1); beat(21);
      const H = r.hud; H.panel.hidden = true; const state = r.state; r.state = 'sit'; r.showHeat(true); H.box.classList.remove('is-over', 'is-edit');
      return JSON.stringify(out) + (window.__put = () => { env.mates = had.mates; env.tellMarks = had.tell; r.mates = had.was; r.shared = had.shared; r.marks = had.marks; r.result = had.last; H.heat.hidden = true; r.state = state; r.hud.last = {}; r.showPanel(); }, '');`);
    const over = [];
    for (const [width, height] of [[1280, 720], [1366, 650], [844, 390], [390, 844]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await sleep(400);
      const q = await ev(`${R} const h = r.hud.heat; h.style.animation = 'none'; h.style.visibility = 'visible'; const b = h.getBoundingClientRect(); return [h.offsetParent ? 1 : 0, b.top, b.bottom, h.querySelectorAll('.surf-rows > div').length];`);
      if (!q[0] || q[1] < 0 || q[2] > height || q[3] !== 5) {
        over.push(`${width}x${height}: ${q.map(Math.round).join()}`);
      }
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await ev('window.__put(); return 1;');
    check('in a full room the results follow a friend who beats them', full === '["Best in the water / 8 / 1","Second in the water / 8 / 2","Place 22 / 8 / 22"]', full);
    check('and between two waves the best of thirty and the player are on the picture', over.length === 0, over.join(', '));
    /* all of what the heat did over the buttons, in the window of a small
     * laptop and on a phone on its side: it was under them, and nothing said so */
    const under = [];
    for (const [width, height] of [[1366, 650], [1024, 600], [844, 390]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await sleep(150);
      const at = await ev("const b = (s) => document.querySelector('.surf-res ' + s).getBoundingClientRect(); return [b('.surf-goals').bottom, b('.gs-foot').top];");
      if (at[0] > at[1] + 6) {
        under.push(`${width}x${height}: ${at.map(Math.round).join(' over ')}`);
      }
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    check('the goals are not under the buttons in a short window', under.length === 0, under.join(', '));
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(300);
    /* in the long words a Russian pilot reads, which English does not show */
    const flat = await ev("const bs = [...document.querySelectorAll('.surf-res .gs-foot button')]; const was = bs.map((b) => b.textContent); ['Ещё заплыв', 'Снимать', 'Подготовка', 'Смотреть фильм', 'Сменить трассу', 'Страница манги', 'Выйти'].forEach((t, i) => { if (bs[i]) bs[i].textContent = t; }); const go = document.querySelector('.surf-res .gs-go').getBoundingClientRect().width; const cut = bs.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent); bs.forEach((b, i) => { b.textContent = was[i]; }); return [Math.round(go), cut.join()];");
    check('and on a phone on its side, in Russian, Surf again is a button you can read and no word is cut', flat[0] >= 100 && !flat[1], JSON.stringify(flat));
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    const lit = () => ev("const b = document.querySelector('.surf-res .is-pick'); return b ? b.textContent : '';");
    check('a pad is on Surf again first', await lit() === 'Surf again', await lit());
    /* a page just up takes no arrow, from a hand still steering */
    await sleep(800);
    await hit(15);
    check('and one along is Film it', await lit() === 'Film it', await lit());
    await hit(15);
    check('then the set up page, on the row under them', await lit() === 'Set up', await lit());
    await hit(15);
    check('and the next is the film', await lit() === 'Watch your film', await lit());
    await page.tap('KeyG');
    check('G is the set up page, over the film of that heat', await until(`${R} return Boolean(r.setup) && Boolean(r.edit) && r.hud.panel.hidden;`, 5000));
    await page.tap('Escape');
    check('Escape is back on the results and not the pause', await until(`${R} return !r.setup && !r.hud.panel.hidden && window.__ui.screen === 'flight';`, 5000));
    /* the heat as a page of manga: three pictures of it, the surfer in
     * the red suit in each, and the film going on after */
    await ev(`${R} r.people.wear(0); document.querySelector('.surf-res .surf-page').click(); return 1;`);
    check('the heat is a page of manga when it is asked for', await until(`${R} return Boolean(r.paged && r.paged.ready);`, 30000));
    const manga = JSON.parse(await ev(`${R} const c = r.paged.canvas; const x = c.getContext('2d'); const z = c.width / 1080; const seen = [[80, 120, 900, 440], [60, 720, 300, 280], [500, 700, 480, 300]].map(([a, b, w, h]) => { const d = x.getImageData(a * z, b * z, w * z, h * z).data; const has = new Set(); let suit = 0; for (let i = 0; i < d.length; i += 4 * 7) { has.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); suit += d[i] > 90 && d[i] > 2 * d[i + 1] && d[i] > 1.6 * d[i + 2] ? 1 : 0; } return [has.size, suit]; }); return JSON.stringify({ seen, says: c.getAttribute('aria-label'), place: r.result.place, total: r.result.total.toFixed(1) });`));
    check('three pictures of it, with them in every one, and the marks', manga.seen.every(([n, suit]) => n > 60 && suit > 40) && manga.says.includes(`P${manga.place}`) && manga.says.includes(manga.total), JSON.stringify(manga));
    await snap(page, 'surf-manga');
    await ev("[...document.querySelectorAll('.rp button')].at(-1).click(); return 1;");
    check('and Back is the results, with the film going on', await until(`${R} return !r.paged && !document.querySelector('.rp') && !r.hud.panel.hidden && r.edit.rate > 0;`, 5000));
    /* and for whoever asks their computer for less movement: a picture for the
     * page once had the same name, and the film stopped at an error for them */
    const calm = JSON.parse(await ev(`${R} const was = r.still; r.still = true; const t = r.edit.t; await new Promise((go) => setTimeout(go, 700)); const on = r.edit.t; const kept = r.still === true; r.still = was; return JSON.stringify([t, on, kept]);`));
    check('and it goes on for whoever has asked for less movement', calm[1] !== calm[0] && calm[2], calm.join());
    await page.tap('KeyF');
    check('the film is up', await until("return Boolean(document.querySelector('.fs'));", 5000));
    const saves = await ev("return { video: document.querySelectorAll('video').length, link: document.querySelectorAll('a[download]').length, save: [...document.querySelectorAll('.fs button')].some((b) => b.textContent === 'Save film') };");
    check('with no file and no link to one on the web', !saves.video && !saves.link && !saves.save, JSON.stringify(saves));
    await ev(`${R} r.screen.seek(r.edit.end * 1000 - 200); r.screen.setPlaying(true); return 1;`);
    check('and the end of it says how to keep it', await until("const e = document.querySelector('.fs-steam'); return Boolean(e && e.offsetParent && /Get it on Steam/.test(e.textContent));", 20000));
    await page.tap('Escape');
    check('Escape is back on the results', await until(`${R} return !r.screen && !document.querySelector('.fs') && !r.hud.panel.hidden;`, 5000));
    await hit(0);
    check('A on Surf again is the next heat', await until(`${R} return ['tow', 'sit'].includes(r.state) && r.wave === 0 && r.hud.panel.hidden;`, 5000));
    /* the pad in the water: trigger, stick, the camera and the start again */
    await ev("const p = window.__pad; p.buttons[7].value = 1; p.buttons[7].pressed = true; p.axes[0] = 0.9; p.timestamp += 1; return 1;");
    check('the right trigger lets go of the rope, and the left stick steers', await until(`${R} return r.model.state === 'ride' && r.sticks.steer > 0.6 && r.sticks.drive > 0.9 && !r.sticks.pop;`, 30000));
    check('and the card says it in the pad\'s words', await ev(`${R} return r.hand('go') === 'RT' && r.hand('crouch') === 'A';`));
    /* a turn that was worth next to nothing says why, on the meter too */
    const why = JSON.parse(await ev(`${R} r.whyAt = -99; r.scored([{ kind: 'turn', name: 'Carve', pts: 0.15, ph: -2, part: 0, at: r.model.ride, secs: 0 }]); const said = [r.flash, r.gain]; let lit = false; for (let i = 0; i < 12 && !lit; i += 1) { await new Promise((k) => requestAnimationFrame(k)); lit = Boolean(document.querySelector('.surf-meter.is-told')); } said.push(lit, r.state, r.model.state, r.flash, Math.round(r.flashMs)); return JSON.stringify(said);`));
    check('a turn out on the shoulder says where it is worth more', why.slice(0, 3).join() === 'Carve!,Worth more in the pocket,true', why.join());
    await ev("const p = window.__pad; p.buttons[7].value = 0; p.buttons[7].pressed = false; p.axes[0] = 0; p.timestamp += 1; return 1;");
    const cam = await ev(`${R} return r.camMode;`);
    await hit(5);
    check('the right shoulder is the camera', await until(`${R} return r.camMode !== '${cam}';`, 5000));
    await hit(5);
    await ev("const b = window.__pad.buttons[3]; b.pressed = true; b.value = 1; return 1;");
    check('and Y held is the heat again', await until(`${R} return r.state === 'tow' && r.wave === 0 && r.goAt === 0;`, 8000));
    await ev("const b = window.__pad.buttons[3]; b.pressed = false; b.value = 0; return 1;");
    await page.tap('KeyR');
    check('R is a fresh heat, with no page before it', await until(`${R} return ['tow', 'sit'].includes(r.state) && r.wave === 0 && r.hud.panel.hidden && !r.setup;`, 5000));
    /* A SETTING CHANGED IN THE MIDDLE OF A HEAT. The map is built again for it,
     * and two good waves were gone, with the set up page in their place. */
    await ev(`${R} window.__was = r; r.marks = [6.1]; r.wave = 1; window.__who = r.field.all.map((q) => q.name).join(); window.__ui.act('pause'); window.__ui.show('paused'); const s = window.__ui.settings; s.graphicsAuto = false; s.graphics = s.graphics === 'low' ? 'medium' : 'low'; window.__ui.onSettings(s); return 1;`);
    await until("const m = window.__map(); return m && m.ready && window.__ride() !== window.__was;", 90000);
    await sleep(1000);
    await ev("window.__ui.act('resume'); return 1;");
    await until(`${R} return Boolean(r);`, 30000);
    const after = await ev(`${R} return r ? [r.state, r.wave, r.marks.join(), r.field.all.map((q) => q.name).join() === window.__who, Boolean(r.setup), r.k - r.at.brk.set.length].join(' ') : 'nobody';`);
    check('a graphics setting changed in a heat goes on with it: the same wave, marks and rivals', /^(tow|sit) 1 6.1 true false 1$/.test(after), after);
    await row('ride-stop');
    check('Film it is off the board', await until('return window.__ride() === null && !document.body.classList.contains("is-riding")', 5000));
    /* what a quad can and cannot do out there */
    const sea = await ev(`const D = window.__downhill(); const B = D.brk || null; const out = { deep: 0, dry: 0 };
      for (let i = 0; i < 40; i += 1) { if (D.wet(-60 + i * 3, -2, -20)) out.deep += 1; if (!D.wet(-60 + i * 3, 40, -20)) out.dry += 1; }
      for (let i = 0; i < 200 && !out.up; i += 1) { const f = D.bikes.all.find((q) => q && q.on && q.state !== 4); if (f) { out.up = true; out.hit = D.hit(f.x + f.nx * 0.9, f.y + f.ny * 0.9, f.z + f.nz * 0.9) !== null; out.miss = D.hit(f.x, f.y + 9, f.z) === null; } else await new Promise((q) => setTimeout(q, 100)); } return out;`);
    check('the sea is wet, the sky is not, and a surfer is solid', sea.deep === 40 && sea.dry === 40 && sea.hit && sea.miss, JSON.stringify(sea));
    await ev("window.__ui.act('pause'); window.__ui.act('title'); return 1;");
    check('Quit to title is home', await until("return window.__ride() === null && window.__ui.screen === 'title'", 20000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* Surfing on the glass: the drag that steers and the three pads. */
async function sceneSurfTouch() {
  for (const [w, h] of [[844, 390], [1024, 768], [740, 360], [360, 640]]) {
    console.log(`surftouch: surfing on the glass at ${w} by ${h}`);
    const page = await openPage({ root: ROOT, width: w, height: h, touch: true, url: '/index.html?map=surf&fly=1&unlock=1' });
    const { ev, until } = asks(page);
    const R = 'const r = window.__ride();';
    try {
      await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'surf');", 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 20000);
      await sleep(400);
      const page0 = JSON.parse(await ev("const b = document.querySelector('.gs.is-setup .gs-go').getBoundingClientRect(); const s = document.querySelector('.gs.is-setup'); return JSON.stringify({ x: b.left + b.width / 2, y: b.top + b.height / 2, on: b.top >= 0 && b.bottom <= innerHeight, all: s.scrollHeight <= s.clientHeight + 2 });"));
      check('the set up page is all there without a scroll', page0.on && page0.all, JSON.stringify(page0));
      await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: page0.x, y: page0.y }] }, page.sessionId);
      await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, page.sessionId);
      check('a tap on Surf is away', await until(`${R} return !r.setup;`, 5000));
      await sleep(300);
      const at = JSON.parse(await ev("const q = (c) => { const e = document.querySelector(c); if (!e) return null; const b = e.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2; const t = document.elementFromPoint(x, y); return { x, y, w: b.width, h: b.height, top: Boolean(t && (e === t || e.contains(t))), on: b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1 }; }; return JSON.stringify({ steer: q('.ride-steer'), pedal: q('.ride-t-pedal'), brake: q('.ride-t-brake'), hop: q('.ride-t-hop'), again: q('.ride-t-again'), cam: q('.ride-t-cam') });"));
      check('steer, speed, stall, pop, restart and camera are on the glass and on top', ['steer', 'pedal', 'brake', 'hop', 'again', 'cam'].every((k) => at[k] && at[k].on && at[k].top && at[k].w >= 44 && at[k].h >= 36), JSON.stringify(at));
      const clash = await ev("const m = (c) => { const e = document.querySelector(c); if (!e || !e.offsetParent) return null; return e.getBoundingClientRect(); }; const all = ['.surf-learn', '.ride-t-again', '.ride-t-cam', '.surf-meter', '.ride-gauge b', '.ride-t-hop', '.ride-t-brake', '.surf-hud .ride-top', '.touch-pause'].map((c) => [c, m(c)]).filter((q) => q[1]); const out = []; for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) { const [a, b] = [all[i][1], all[j][1]]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(all[i][0] + ' on ' + all[j][0]); } return out;");
      check('and nothing of it lies on anything else', clash.length === 0, clash.join(', '));
      const touch = (type, points) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points }, page.sessionId);
      const pedal = { x: at.pedal.x, y: at.pedal.y, id: 1 };
      await touch('touchStart', [pedal]);
      check('a thumb on Speed lets go of the rope', await until(`${R} return r.model.state === 'ride';`, 30000));
      await touch('touchStart', [pedal, { x: at.steer.x, y: at.steer.y, id: 2 }]);
      await touch('touchMove', [pedal, { x: at.steer.x + 50, y: at.steer.y, id: 2 }]);
      check('a drag right on the left half steers right, with Speed held', await until(`${R} return r.touch.steer > 0.5 && r.touch.drive;`, 5000));
      await touch('touchEnd', []);
      check('and thumbs off lets go of both', await until(`${R} return r.touch.steer === 0 && !r.touch.drive;`, 5000));
      if (w === 844) {
        /* the longest there is to say at once, in the middle of a wave, at the
         * sizes glass comes in: put up and measured in one go, by nobody's clock */
        const lie = [];
        for (const [a, b] of [[360, 640], [390, 844], [820, 1180], [1024, 1366], [1180, 820], [667, 375], [740, 360], [320, 568], [568, 320], [844, 390]]) {
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: a, height: b, deviceScaleFactor: 1, mobile: true }, page.sessionId);
          await sleep(250);
          lie.push(...await ev(`${R} const H = r.hud; const was = [H.best, H.split, H.tip, H.note, H.words, H.cap].map((e) => [e, e.textContent, e.hidden]); const had = H.box.className; const off = H.learn.hidden; const out = [];
            const at = (e) => { if (!e || e.hidden || !e.offsetParent || !e.textContent || getComputedStyle(e).opacity === '0') return null; const q = e.getBoundingClientRect(); return { left: q.left + 5, right: q.right - 5, top: q.top + 5, bottom: q.bottom - 5 }; };
            H.best.textContent = 'Wave 3 of 3, The west bowl'; H.split.textContent = 'Bodhi leads. You need 4.8'; H.note.textContent = 'Start the flip as soon as you leave the lip, and let Stall go once you are round.'; H.words.textContent = 'Jump off the lip again, then lean back in the air'; H.cap.textContent = 'Pop + Right';
            for (const taught of [true, false]) for (const eyes of [false, true]) {
              H.tip.textContent = taught ? 'Let go of Stall now, and ride it.' : 'You are in the barrel. Speed if it closes in, Stall if you are getting out in front.'; H.tip.hidden = false; H.learn.hidden = !taught;
              for (const [c, on] of [['is-busy', true], ['is-over', false], ['is-rival', false], ['is-taught', taught], ['is-eyes', eyes]]) H.box.classList.toggle(c, on);
              /* (the advice from a fall and a tip are never up together) */
              for (const less of [H.note, H.tip]) { const all = ['.surf-learn', '.surf-hud .ride-top', '.surf-note', '.surf-hud .ride-tip', '.ride-t-again', '.ride-t-cam', '.touch-pause', '.ride-t-hop', '.ride-t-brake', '.ride-t-pedal', '.surf-meter'].map((c) => [c, document.querySelector(c)]).filter((q) => q[1] !== less).map((q) => [q[0], at(q[1])]).filter((q) => q[1]);
                for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) { const [m, p] = [all[i][1], all[j][1]]; if (m.left < p.right && p.left < m.right && m.top < p.bottom && p.top < m.bottom) out.push('${a}x${b} ' + all[i][0] + ' and ' + all[j][0] + (eyes ? ' from the board' : '')); } }
            }
            H.box.className = had; H.learn.hidden = off; for (const [e, t, h] of was) { e.textContent = t; e.hidden = h; } r.hud.last = {}; return [...new Set(out)];`));
          /* the marks of the heat while a rival is on theirs: whose they are was one
           * letter each on a small phone, beside a wide slip */
          lie.push(...await ev(`const box = document.querySelector('.surf-hud'); const had = box.className; box.classList.remove('is-busy', 'is-taught'); box.classList.add('is-over'); const card = document.createElement('div'); card.className = 'surf-heat'; card.style.animation = 'none';
            card.innerHTML = '<div class="surf-mark"><b>10.0</b><span>Bodhi\\'s best wave</span></div><div><div class="surf-rows">' + ['Kaia', 'Tama', 'Bodhi', 'You'].map((n, i) => '<div><b>' + (i + 1) + '</b><span>' + n + '</span><i class="is-in">10.0</i><i class="is-in">10.0</i><i>9.9</i><em>20.0</em></div>').join('') + '</div></div>';
            box.append(card); const out = []; for (const e of card.querySelectorAll('.surf-rows span, .surf-rows i, .surf-rows em')) if (e.scrollWidth > e.clientWidth + 1) out.push('${a}x${b} ' + e.textContent + ' is cut'); const q = card.getBoundingClientRect(); if (q.left < 0 || q.right > innerWidth) out.push('${a}x${b} the card is off the glass'); card.remove(); box.className = had; return [...new Set(out)];`));
          /* and the page a spot comes up under: how many steps there are of it was
           * written over the end of a tip two lines long */
          lie.push(...await ev(`const { dressLoading } = await import('/src/ui/ridecover.js'); const L = document.getElementById('loading'); const hid = L.hidden; const up = { root: L, follow() {} }; dressLoading(up, 'surf'); L.hidden = false; const j = L.querySelector('.loading-joke'), s = L.querySelector('.loading-step'); const said = [j.textContent, s.textContent]; const out = [];
            s.textContent = 'Step 2 of 3'; for (const t of ['Go from one move straight into the next. While the flow bar is up, everything is worth more.', 'Go from one move straight into the next. While the flow bar is up, everything that you do on the wave is worth more, and the next wave as well.']) { j.textContent = t; const g = document.createRange(); g.selectNodeContents(j); const q = s.getBoundingClientRect();
              for (const m of g.getClientRects()) if (m.left < q.right && q.left < m.right && m.top + 2 < q.bottom && q.top + 2 < m.bottom) out.push('${a}x${b} the step is on the tip'); if (q.bottom > innerHeight) out.push('${a}x${b} the step is off the glass'); }
            [j.textContent, s.textContent] = said; L.hidden = hid; up.undress(); return [...new Set(out)];`));
        }
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
        await sleep(250);
        check('in the middle of a wave nothing said lies on anything else, on any glass', lie.length === 0, lie.join(', '));
        const early = await ev("const M = await import('/src/ui/minitoast.js'); const L = await import('/src/game/minilist.js'); M.showMiniToast(L.miniById('FILM_FIRST')); await new Promise((k) => setTimeout(k, 600)); return [Boolean(document.querySelector('.surf-hud.is-busy')), Boolean(document.querySelector('.mini-toast'))].join();");
        check('and an achievement waits for the wave to be over', early === 'true,false', early);
      }
      /* fallen off, with the marks up, what to do next time (once they are up
       * out of the water) and the way on */
      await ev(`${R} const real = r.read; r.read = () => Object.assign(r.sticks, { steer: 0, drive: r.model.state === 'tow' ? 1 : 0, stall: r.model.state === 'ride' ? 1 : 0, pop: false }); let n = 0; while (r.state !== 'over' && n < 6000) { r.frame(1000 / 60, null, false); n += 1; } for (let i = 0; i < 75 || (i < 420 && r.state === 'over' && !r.noteUp()); i += 1) r.frame(1000 / 60, null, false); r.read = real; return n;`);
      /* the marks come up from under the edge, and are measured once there:
       * when two looks in a row find them in one place, not after a time,
       * because a machine drawing three frames a second has them still on
       * the way up when half a second is out */
      const marksAt = () => ev("const e = document.querySelector('.surf-heat'); return e ? Math.round(e.getBoundingClientRect().top) : -1;");
      for (let i = 0, was = null; i < 40; i += 1) {
        await sleep(300);
        const now = await marksAt();
        if (now === was) {
          break;
        }
        was = now;
      }
      if (w === 844) {
        check('which is when it is said', await until("return Boolean(document.querySelector('.mini-toast'));", 6000));
      }
      const mess = await ev("const m = (c) => { const e = document.querySelector(c); if (!e || !e.offsetParent || !e.textContent || getComputedStyle(e).opacity === '0') return null; const b = e.getBoundingClientRect(); return { left: b.left + 5, right: b.right - 5, top: b.top + 5, bottom: b.bottom - 5 }; }; const all = ['.surf-heat', '.surf-note', '.ride-tip', '.surf-hud .ride-top', '.ride-t-again', '.ride-t-cam', '.ride-t-hop', '.ride-t-brake'].map((c) => [c, m(c)]).filter((q) => q[1]); const out = []; for (const [c, b] of all) if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) out.push(c + ' off the glass'); for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) { const [a, b] = [all[i][1], all[j][1]]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(all[i][0] + ' on ' + all[j][0]); } return { up: all.map((q) => q[0]), out };");
      check('between waves the marks, the advice and the way on are up, and apart', ['.surf-heat', '.surf-note', '.ride-tip'].every((c) => mess.up.includes(c)) && mess.out.length === 0, JSON.stringify(mess));
      if (w === 844) {
        /* the heat's results: another go and Film it are a line over the
         * rest, as in the other three games, with the goals above them (by
         * their middles: the sheet lies a little askew) */
        await ev(`${R} r.marks = [4.3, 2.4, 2.8]; r.finish(); return 1;`);
        const two = "const f = document.querySelector('.surf-res .gs-foot.is-results'); if (!f || !f.offsetParent) return null; const go = f.querySelector('.gs-go').getBoundingClientRect(); const rest = [...f.querySelectorAll('.gs-more button')].filter((b) => !b.hidden).map((b) => b.getBoundingClientRect()); const goals = document.querySelector('.surf-goals').getBoundingClientRect(); return JSON.stringify({ rest: rest.length, under: rest.every((b) => b.top + b.height / 2 >= go.bottom), wide: Math.round(go.width), clear: goals.bottom <= go.top + 2 });";
        await until(`${two.replace('return JSON.stringify', 'return Boolean').replace('return null', 'return false')}`, 15000);
        const got = JSON.parse(await ev(two) || '{}');
        check('on its results another go has a line over the rest, and the goals are clear of it', got.rest >= 3 && got.under && got.wide > 300 && got.clear, JSON.stringify(got));
        /* and on the smallest phone held sideways the fourth of four, who may be
         * the player, is over the buttons and not half under them */
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: true }, page.sessionId);
        await sleep(400);
        const four = JSON.parse(await ev("const rows = document.querySelector('.surf-res .surf-rows'); const was = rows.innerHTML; rows.innerHTML = [1, 2, 3, 4].map((n) => '<div><b>' + n + '</b><span>Bodhi</span><i class=\"is-in\">2.5</i><i>0.4</i><i>2.1</i><em>4.9</em></div>').join(''); const sheet = document.querySelector('.surf-res'); sheet.scrollTop = 0; const last = rows.lastElementChild.querySelector('span').getBoundingClientRect(); const foot = sheet.querySelector('.ride-b-post, .gs-foot').getBoundingClientRect(); const at = document.elementFromPoint(last.left + 8, last.bottom - 3); const out = { last: last.bottom, foot: foot.top, clear: rows.contains(at), over: at && at.className }; rows.innerHTML = was; return JSON.stringify(out);"));
        check('and all four of a heat are over the buttons on the smallest phone', four.clear, JSON.stringify(four));
      }
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * THE FILM OF A HEAT, in the Steam edition: that it is the heat that was
 * surfed, wave for wave, through its cuts and its slow parts, and that it is
 * saved to a file by the shell under the heat's own name.
 */
async function sceneSurfSave() {
  console.log('surfsave: a heat kept on Steam');
  const page = await openPage({
    root: ROOT, width: 960, height: 540, url: '/index.html?map=surf&fly=1&unlock=1', seed: [PAD_SEED, DESK_SEED],
  });
  const { ev, until } = asks(page);
  const R = 'const r = window.__ride();';
  try {
    await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'surf');", 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await ev("window.__ui.onRide('start'); return 1;");
    await until('return Boolean(window.__ride() && window.__ride().setup)', 20000);
    await page.tap('Enter');
    const done = await ev(`${R} const { SurfBot } = await import('/src/game/surfbot.js'); const b = new SurfBot(0.9, 5); const real = r.read;
      r.read = () => b.think(r.model, 1 / 60, r.t); let n = 0; window.__seen = [];
      while (r.state !== 'done' && n < 12000) { r.frame(1000 / 60, null, false); n += 1; const q = r.take[r.take.length - 1]; if (n % 47 === 0 && r.state === 'ride' && q) window.__seen.push([q.w, q.t, q.x, q.y, q.z]); if (n % 200 === 0) await new Promise((k) => setTimeout(k, 0)); }
      r.read = real; return { state: r.state, n };`);
    check('a heat is surfed', done.state === 'done', JSON.stringify(done));
    await page.tap('KeyF');
    check('its film is up, with Save film on it', await until("return [...document.querySelectorAll('.fs button')].some((b) => /Save film$/.test(b.textContent));", 5000));
    /* the film is a cut of the heat: a moment it leaves out has nothing to be held
     * to, and the best of it is shown again at the end, which is not the clock's
     * first time there. Only the same moment is held to itself: just before a cut
     * the next there is may be a twentieth of a second on, and that is two feet */
    const off = await ev(`${R} r.screen.setPlaying(false); let worst = 0; let n = 0; const S = r.people.self; for (const [w, t, x, y, z] of window.__seen) { const q = r.film.find((f) => f.w === w && !f.again && f.t >= t - 1e-6); if (!q || q.t - t > 0.002) continue; r.screen.seek(q.at * 1000); r.playEdit(0); n += 1; worst = Math.max(worst, Math.hypot(S.x - r.at.brk.crestX(q.k, r.t) - x, S.y - y, S.z - z)); } return [n, worst];`);
    check('it is the actual heat: the surfer is where they were', off[0] > 20 && off[1] < 0.4, off.join(' and '));
    check('with slow parts in it', await ev(`${R} return r.film.some((q) => q.pace < 0.6) && r.film.some((q) => q.pace > 0.99);`));
    /* a couple of seconds of it, or this check is an hour of drawing */
    await ev(`${R} const k = r.film.findIndex((q) => q.at > 2.4); r.film.length = k; r.edit.end = r.film[k - 1].at; r.edit.i = 0; r.screen.film.ms = r.edit.end * 1000; return 1;`);
    await ev("[...document.querySelectorAll('.fs button')].find((b) => /Save film$/.test(b.textContent)).click(); return 1;");
    check('a film goes to the shell', await until("return window.__desk.calls.includes('close');", 120000), await ev('return window.__desk.calls.join()'));
    const d = await ev('const D = window.__desk; return { bytes: D.bytes, open: D.calls[0] };');
    check('with a picture in it, under the heat\'s own name', d.bytes > 60000 && /^open webFPV Ryujin Point .*\.(mp4|webm)$/.test(d.open), JSON.stringify(d));
    check('the end of it says where, and nothing about buying', await until("const e = document.querySelector('.fs-end'); return !e.hidden && /Film saved/.test(e.textContent) && /Videos/.test(e.textContent) && !document.querySelector('.fs-steam');", 5000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * THE FILM (src/ui/filmscreen.js): the run a rider rode and the take a pilot
 * shot, watched back. That it is the actual run, moment for moment; that the
 * web offers nothing that saves it, no video, no link, no recorder fetched,
 * and says where it can be kept; and that the Steam edition has the button
 * and a file comes out of it.
 */
/* An Xbox pad by the browser's standard layout, pressed one button at a time
 * by hit(): down, long enough for a frame to see it, and up. */
const PAD_SEED = `window.__pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, mapping: 'standard', connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
navigator.getGamepads = () => [window.__pad, null, null, null];`;
/* The desktop shell's side of a film being saved (desktop/videos.cjs). */
const DESK_SEED = `window.__desk = { calls: [], bytes: 0, head: null, full: false };
window.webfpvDesktop = { app: {
  videoOpen: async (name) => { window.__desk.calls.push('open ' + name); window.__desk.bytes = 0; return { ok: true, id: 7 }; },
  videoWrite: async (id, b) => { if (window.__desk.full) return { ok: false, reason: 'ENOSPC', full: true }; window.__desk.calls.push('write'); if (!window.__desk.bytes) window.__desk.first = b.slice(0, 2048); window.__desk.bytes += b.length; return { ok: id === 7 }; },
  videoClose: async (id, head) => { window.__desk.calls.push('close'); window.__desk.head = head; return { ok: true, path: 'C:\\\\Users\\\\pilot\\\\Videos\\\\WebFPV\\\\film.mp4' }; },
  videoDrop: async () => { window.__desk.calls.push('drop'); return { ok: true }; },
  showFile: async (f) => { window.__desk.calls.push('show ' + f); return true; },
} };`;

async function sceneFilm() {
  const R = 'const r = window.__ride();';
  const press = (words) => `const b = [...document.querySelectorAll('.ride-done .gs-acts button, .df-result .df-btn, .fs button')].find((e) => e.lastChild && e.lastChild.textContent === '${words}' && e.offsetParent); if (b) b.click(); return Boolean(b);`;
  /* a whole run ridden by the ride's own frames, pedalling, off the clock */
  const RUN = `${R} const real = r.read; r.read = () => Object.assign(r.sticks, { pedal: 1, brake: 0, steer: 0, whip: 0, pop: false }); let n = 0; const seen = []; while (r.state !== 'done' && n < 9000) { r.frame(16, null, false); n += 1; if (n % 97 === 0 && r.state === 'run') { seen.push([r.runMs, r.pose.x, r.pose.y, r.pose.z]); } } r.read = real; r.held = true; window.__seen = seen; return r.state === 'done' && seen.length > 8;`;
  /* the web's own track, and one of the Steam edition's */
  for (const steam of [false, true]) {
    const hill = steam ? 'dhridge' : 'dhsteps';
    console.log(`film: a run watched back, ${steam ? 'in the Steam edition' : 'on the web'}`);
    const page = await openPage({
      root: ROOT, width: 960, height: 540, url: `/index.html?map=${hill}&fly=1&unlock=1`, seed: steam ? [PAD_SEED, DESK_SEED] : [PAD_SEED],
    });
    const { ev, until } = asks(page);
    const hit = async (i) => {
      const set = (on) => ev(`const b = window.__pad.buttons[${i}]; b.pressed = ${on}; b.value = ${on ? 1 : 0}; window.__pad.timestamp += 1; return new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => k(1)))));`);
      /* a frame first: a page that has only just come up learns what is held
       * before anything on it is a press */
      await set(false);
      await set(true);
      await set(false);
    };
    try {
      await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${hill}');`, 150000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      await until('return Boolean(window.__ride())', 20000);
      await ev('window.__ride().setDown(); return 1;');
      const text = (q) => ev(`const e = document.querySelector('${q}'); return e ? e.textContent : '';`);
      check('the loading screen is gone, and not a clear sheet over the game', await until("return getComputedStyle(document.getElementById('loading')).display === 'none';", 60000));
      check('a whole run is ridden', await ev(RUN));
      /* the pad on the results: nothing held is a press, then along the row */
      const lit = () => ev("const b = document.querySelector('.ride-done .is-pick'); return b ? b.textContent : '';");
      check('a pad is on Ride again first', await lit() === 'Ride again', await lit());
      /* a page just up takes no arrow, from a hand still steering */
      await sleep(800);
      for (let i = 0; i < 6 && await lit() !== 'Watch your film'; i += 1) {
        await hit(i < 3 ? 15 : 14);
      }
      check('and walks to the film', await lit() === 'Watch your film', await lit());
      await hit(0);
      check('A opens it', await until("return Boolean(document.querySelector('.fs'))", 5000));
      check('with the pad\'s letters on its buttons', await until("return [...document.querySelectorAll('.fs kbd')].map((k) => k.textContent).join('') .includes('A')", 5000));
      await hit(0);
      check('A pauses it, and the A that opened it did not', await ev(`${R} return r.edit.rate === 0;`));
      const was = await ev(`${R} return r.edit.t;`);
      await hit(15);
      check('right winds it on', await ev(`${R} return r.edit.t > ${was} + 2000;`));
      await hit(3);
      check('Y is the other camera', await ev(`${R} return r.edit.view === 1;`));
      /* and it is one: it asked the film for what only the bike knows, once,
       * and the picture stood still */
      check('and the helmet rides the film', await until(`${R} const e = r.edit; if (!e.ck) { e.ck = [e.t, ...r.cam.slice(0, 3)]; e.rate = 1; return false; } if (e.t < e.ck[0] + 700) return false; const p = r.pose; const far = Math.hypot(r.cam[0] - p.x, r.cam[1] - p.y, r.cam[2] - p.z); const went = Math.hypot(r.cam[0] - e.ck[1], r.cam[2] - e.ck[3]); e.rate = 0; return far < 2.5 && went > 1;`, 8000));
      await hit(3);
      await hit(1);
      check('B is back to the results, with the run not restarted', await until(`${R} return !r.screen && !r.hud.panel.hidden && r.state === 'done';`, 5000));
      check('the results offer the film', await ev(press('Watch your film')));
      const over = await until("const f = document.querySelector('.fs'); if (!f) return false; const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return Boolean(t && f.contains(t));", 5000);
      check('and it is up, over everything', over, over ? '' : await ev("const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return t ? t.tagName + '.' + t.className + ' in ' + t.parentNode.className : 'nothing'"));
      const off = await ev(`${R} let worst = 0; for (const q of window.__seen) { r.screen.seek(q[0]); r.playEdit(0); worst = Math.max(worst, Math.hypot(r.pose.x - q[1], r.pose.y - q[2], r.pose.z - q[3])); } return worst;`);
      check('it is the actual run: the rider is where they were', off < 0.35, `${off.toFixed(3)} m at worst`);
      /* WOUND ON, the rider is still there: a jump down the hill asked the
       * springs for all of the ground between, and the bike was gone from the
       * film for good, with the lens after it. */
      const lost = await ev(`${R} const { pointAt } = await import('/src/maps/downhill/course.js'); const { jointNow } = await import('/src/maps/downhill/rig.js'); const pn = performance.now; let ck = pn.call(performance); performance.now = () => ck; const out = [];
        try { let dist = r.bikes.bikes[r.k].went; let was = 0;
          for (const s of [30, 420, 60, 700, 120]) { const p = pointAt(r.course, s, {}); const y = r.course.surf(s); dist += s - was; was = s;
            for (let i = 0; i < 4; i += 1) { ck += 16; dist += 0.16; r.bikes.poseBike(r.k, p.x, p.z, p.hx, p.hz, { s: s + i * 0.16, d: 0, y, v: 10, pitch: 0, roll: 0, yaw: 0, air: 0, down: 0, steer: 0, brake: 0, pedal: false, load: 0, tuck: 0, flip: 0 }, dist, 0); }
            if (![...jointNow('head'), ...jointNow('wheelF'), ...r.bikes.bikes[r.k].head].every((v) => Math.abs(v) < 4)) out.push(s); } } finally { performance.now = pn; } r.bikes.bikes[r.k].springs.reset(); r.screen.seek(200); r.playEdit(0); return out.join(' ');`);
      check('and still there when the film is wound on and back', lost === '', lost && `gone at ${lost}`);
      await ev(press('The edit'));
      check('and from the helmet too', await until(`${R} return r.edit.view === 1 && r.useQuat && r.bikes.bikes[r.k].mesh.visible && r.bikes.bikes[r.k].mesh.inside === true;`, 5000));
      const saves = await ev("return { video: document.querySelectorAll('video').length, link: document.querySelectorAll('a[download]').length, save: [...document.querySelectorAll('.fs button')].some((b) => /Save film$/.test(b.textContent)), menu: !document.querySelector('.fs').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })), rec: performance.getEntriesByType('resource').some((e) => /filmsave/.test(e.name)) };");
      check('no video and no link to one on the page, and no right click', !saves.video && !saves.link && saves.menu && !saves.rec, JSON.stringify(saves));
      check(steam ? 'Steam has Save film' : 'the web has no Save film', saves.save === steam);
      if (steam) {
        const cut = (ms) => `${R} const k = r.take.findIndex((q) => q.t > ${ms}); r.take.length = k; r.edit.end = r.take[k - 1].t; r.edit.i = 0; r.screen.film.ms = r.edit.end; return 1;`;
        await hit(2);
        check('X on the pad saves, and says how far it is and how to stop', await until("const e = document.querySelector('.fs-saving'); return Boolean(e && /Saving \\d+%\\. B stops/.test(e.textContent));", 20000), await text(".fs-saving"));
        await hit(1);
        check('B stops it and nothing is left behind', await until(`${R} return !r.screen.saving && /Not saved/.test(r.screen.end.textContent) && window.__desk.calls.includes('drop') && !window.__desk.calls.includes('close');`, 20000), await ev('return window.__desk.calls.join()'));
        await ev(cut(2500));
        await ev('window.__desk.full = true; return 1;');
        await ev(press('Try again'));
        check('a full disk is said in words', await until("return /no room left on the disk/.test(document.querySelector('.fs-end').textContent) && !document.querySelector('.fs-end').hidden;", 60000));
        await ev('window.__desk.full = false; window.__desk.calls.length = 0; return 1;');
        await ev(press('Try again'));
        check('and with room a film goes to the shell', await until("return window.__desk.calls.includes('close');", 90000), await ev('return window.__desk.calls.join()'));
        const d = await ev("const D = window.__desk; const H = D.head; let ms = -1; if (H) { const v = new DataView(H.buffer, H.byteOffset); for (let i = 0; i + 40 < H.length; i += 1) { if (v.getUint32(i) === 0x6d766864) { ms = v.getUint8(i + 4) === 1 ? 1000 * Number(v.getBigUint64(i + 28)) / v.getUint32(i + 24) : 1000 * v.getUint32(i + 20) / v.getUint32(i + 16); break; } } } return { ms, bytes: D.bytes, open: D.calls[0], writes: D.calls.filter((c) => c === 'write').length };");
        check('with a picture in it, in pieces, under the run\'s own name', d.bytes > 60000 && d.writes > 1 && /^open webFPV Raijin Ridge .*\.(mp4|webm)$/.test(d.open), JSON.stringify(d));
        check('and its length in the front', !/mp4$/.test(d.open) || (d.ms > 2000 && d.ms < 60000), String(d.ms));
        /* the recorder's first piece is a few bytes on a machine with too much
         * to do, and the place for the length comes in the second */
        const front = await ev(`const F = await import('/src/share/filmsave.js'); const all = new Uint8Array(40000).map((_, i) => i % 251); const v = new DataView(all.buffer);
          v.setUint32(60, 0x6d766864); v.setUint32(64, 0); v.setUint32(76, 1000); v.setUint32(80, 0);
          const out = []; for (const cuts of [[40000], [24, 39976], [24, 50, 100, 20000, 19826]]) { let at = 0; let head = null; const parts = cuts.map((n) => { const b = all.slice(at, at + n); at += n; head = F.frontOf(head, b); return b; });
            const ok = F.writeMp4Duration(head, 4321); F.putFront(parts, head); const file = new Uint8Array(await new Blob(parts).arrayBuffer()); let odd = 0; for (let i = 0; i < all.length; i += 1) { odd += file[i] === all[i] || (i >= 80 && i < 84) ? 0 : 1; }
            out.push([ok, new DataView(file.buffer).getUint32(80), odd, head.length]); } return out;`);
        check('however small the pieces are that it came in', front.every(([ok, ms, odd, n]) => ok && ms === 4321 && odd === 0 && n === 16384), JSON.stringify(front));
        check('the end of it says where', await until("const e = document.querySelector('.fs-end'); return !e.hidden && /Film saved/.test(e.textContent) && /Videos/.test(e.textContent) && !/Try again|Save film/.test(e.textContent);", 5000));
        await ev(press('Show in folder'));
        check('and opens the folder', await until("return window.__desk.calls.some((c) => /^show .*film\\.mp4$/.test(c))", 3000));
        check('with no word about buying what they own', await ev("return !document.querySelector('.fs-steam')"));
      } else {
        check('the web says on the picture where films are kept', /Save your films on Steam/.test(await text('.fs-mark')));
        await ev(`${R} r.screen.seek(r.edit.end - 200); r.screen.setPlaying(true); return 1;`);
        check('the end of it says how to keep it', await until("const e = document.querySelector('.fs-steam'); return Boolean(e && e.offsetParent && /save your films/.test(e.textContent) && /Get it on Steam/.test(e.textContent));", 20000));
        check('and it can be watched again', await ev(press('Watch it again')) && await until(`${R} return r.edit.rate === 1 && document.querySelector('.fs-end').hidden;`, 3000));
      }
      await page.tap('Escape');
      check('Escape is back on the results, not the pause', await until(`${R} return !r.screen && !document.querySelector('.fs') && !r.hud.panel.hidden && window.__ui.screen === 'flight' && !document.body.classList.contains('is-film');`, 5000));
      /* THE END CARD PUT AWAY FROM THE PAD: the press is heard inside the
       * film's own frame, which then asked the screen it had just taken down
       * whether the film had run out, and the game stopped */
      await ev(press('Watch your film'));
      await until("return Boolean(document.querySelector('.fs'))", 5000);
      await ev(`${R} r.screen.seek(r.edit.end - 200); r.screen.setPlaying(true); return 1;`);
      check('the film runs out again', await until("const e = document.querySelector('.fs-end'); return Boolean(e) && !e.hidden;", 20000));
      await sleep(500);
      await hit(1);
      check('and B on its end card is the results, with the game still up', await until(`${R} return Boolean(r) && !r.screen && !r.hud.panel.hidden && !document.querySelector('.fs');`, 5000) && pageErrors(page).length === 0, pageErrors(page).slice(0, 2).join(' | '));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
  console.log('film: a take shot from the air, watched back');
  const { page, ev, until } = await flying('dhsteps');
  try {
    await ev("window.__ui.dogfight = { game: 'drift', bots: 0, skill: 'ace' }; return 1;");
    await until(`${G} return Boolean(g && g.film);`, 30000);
    await ev('window.__stick(0, 0, 0, 0.55); return 1;');
    await until(`${G} return g.startedMs >= 0;`, 20000);
    /* what the pilot saw, kept beside the tape to hold it to: once a
     * screen, where the shell may draw oftener, so the way between two of
     * them is the measure */
    await ev("window.__saw = []; const go = () => { const c = window.__camGround(); window.__saw.push([c.x, c.y, c.z]); if (window.__saw.length < 6000) requestAnimationFrame(go); }; requestAnimationFrame(go); return 1;");
    await until(`${G} return g.clockMs - g.startedMs > 7000;`, 200000);
    await ev(`${G} g.takeFrom -= g.takeMs + 1000; window.__filmCut(); return 1;`);
    await until(`${G} return g.over;`, 20000);
    await noteThenTable(ev, until);
    check('the table offers the film', await until("return [...document.querySelectorAll('.df-result .df-btn')].some((b) => b.textContent === 'Watch your film')", 20000));
    await ev(press('Watch your film'));
    check('and it is up', await until(`${R} return Boolean(r && r.film && document.querySelector('.fs'));`, 5000));
    const off = await ev(`${R} const T = r.tape; const S = window.__saw; let worst = 0; let at = 0; for (let i = 5; i < T.n; i += 1) { const o = i * T.stride; let best = 9; let k = at; for (let j = at; j + 1 < S.length; j += 1) { const A = S[j]; const B = S[j + 1]; const L = [0, 1, 2].map((m) => B[m] - A[m]); const l2 = L[0] ** 2 + L[1] ** 2 + L[2] ** 2; let u = l2 > 0 ? [0, 1, 2].reduce((q, m) => q + (T.data[o + 1 + m] - A[m]) * L[m], 0) / l2 : 0; u = Math.max(0, Math.min(1, u)); const d = Math.hypot(...[0, 1, 2].map((m) => A[m] + L[m] * u - T.data[o + 1 + m])); if (d < best) { best = d; k = j; } if (d < 1e-4) break; } at = k; worst = Math.max(worst, best); } const w = T.stride; return [T.n, T.ms, worst,  Math.hypot(T.data[(T.n - 1) * w + 1] - T.data[1], T.data[(T.n - 1) * w + 2] - T.data[2])];`);
    check('it is the actual take: the lens is where the pilot\'s was, all the way', off[0] > 10 && off[1] > 4000 && off[2] < 0.02 && off[3] > 1, JSON.stringify(off));
    const held = await ev(`${G} return g.sinceOverMs();`);
    await sleep(2500);
    check('and the next round waits for it', await ev(`${G} ${R} return g.over && Boolean(r && r.film);`), String(held));
    await page.tap('Escape');
    check('Escape is back to the table', await until("return window.__ride() === null && !document.querySelector('.fs') && !document.querySelector('.df-result').classList.contains('is-off') && window.__ui.screen === 'flight'", 5000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * THE RACE CARS (src/game/gt/gt.js), from the card to the results: the
 * garage, a lap of practice and the best it keeps, a race against the field,
 * the table and the times online, and the way out. The laps are driven by
 * one of the game's own drivers at the player's wheel and run off the clock.
 */
const GR = 'const r = window.__ride();';
/* A driver of the game's own put in the player's seat. It has its own hands, so
 * full help may not have the wheel as well: the two of them wove from side to
 * side at walking pace off the line in one start of three. */
const DRIVE = `window.__lapAt = async (secs, pace) => { ${GR} const m = await import('/src/game/gt/driver.js'); const c = r.player; if (!c.bot) { const d = new m.Driver(c.spec, { ...m.DRIVERS[0], name: 'x' }, pace || 0.9, 5); d.put(c.s, c.d, c.speed); c.model = d.car; c.bot = d; Object.defineProperty(d.car.aids, 'steer', { get: () => 0, set() {} }); } let n = 0; const top = Math.round(secs * 60); while (n < top && r.state === 'race') { r.frame(1000 / 60, null, false); n += 1; if (window.__stopAt && window.__stopAt(r)) break; } return n; };`;
const RIDES = `window.__rideSent = []; window.__rideAsked = [];
  const real = window.fetch;
  const rows = [['Moss', 'GB', 63950], ['Kiri T', 'NZ', 64200], ['Cy Wren', 'AU', 99900]].map(([name, flag, ms], i) => ({ id: 'ride-0000000' + i, name, flag, ms, crashes: 0 }));
  window.fetch = (url, opts) => {
    const u = String(url);
    if (!u.includes('/api/rides')) return real(url, opts);
    if (opts && opts.method === 'POST') { const b = JSON.parse(opts.body); window.__rideSent.push(b); rows.push({ id: 'ride-11111111', name: b.name, flag: b.flag, ms: b.ms, crashes: b.crashes }); rows.sort((x, y) => x.ms - y.ms); } else { window.__rideAsked.push(u); }
    const name = opts && opts.body ? JSON.parse(opts.body).name : ''; const me = rows.findIndex((q) => q.name === name);
    return Promise.resolve(new Response(JSON.stringify({ total: rows.length, world: rows, flagTotal: 0, local: [], me: me < 0 ? null : { ...rows[me], rank: me + 1 } }), { status: 200, headers: { 'content-type': 'application/json' } }));
  };`;

/* A key pressed for real, as long as asked. */
async function press(page, code, key, vk, ms = 60) {
  const send = (type) => page.cdp.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk }, page.sessionId);
  await send('keyDown');
  await sleep(ms);
  await send('keyUp');
}

/* A picture of the page, for somebody to look at: only where one is asked for. */
async function snap(page, name) {
  if (process.env.MG_SHOTS) {
    const { data } = await page.cdp.send('Page.captureScreenshot', { format: 'png' }, page.sessionId);
    await writeFile(`${process.env.MG_SHOTS}/${name}.png`, Buffer.from(data, 'base64'));
  }
}

/* Straight to the garage, by the map's own address. */
/* `unlock` opens the tracks that are the Steam game's, as they are there. */
async function garaged({ unlock = false, ...opts }) {
  const page = await openPage({ root: ROOT, url: `/index.html?map=gtring&fly=1${unlock ? '&unlock=1' : ''}`, ...opts });
  const { ev, until } = asks(page);
  await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'gtring');", 150000);
  await answerQuadPicker(page, 60000).catch(() => {});
  await until("return window.__ui.screen === 'flight'", 20000);
  await ev("window.__ui.onRide('start'); return 1;");
  await until(`${GR} return Boolean(r && r.state === 'garage');`, 60000);
  await ev(`${DRIVE} return 1;`);
  return { page, ev, until };
}

/* A browser told to keep nothing (cookies off for the site) throws at the very
 * name of its storage. One read of it outside a `try` in what boot runs, and
 * the whole site did not open there (2026-12-25): so it is opened with none,
 * and each of the four games is set up and gone out in. */
async function sceneNoStore() {
  const NONE = "for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('kept from here', 'SecurityError'); } });";
  for (const [map, out] of [['gtring', 'race'], ['drhoshi', 'wait'], ['dhsteps', 'wait'], ['surf', 'tow']]) {
    const page = await openPage({ root: ROOT, width: 960, height: 540, url: `/index.html?map=${map}&fly=1&unlock=1`, seed: [NONE] });
    const { ev, until } = asks(page);
    try {
      const open = await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 90000);
      check(`with nothing kept, the site opens on ${map}`, open, page.errors.slice(0, 2).join(' | ').slice(0, 200));
      if (!open) {
        continue;
      }
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      check('and its game does', await until("const r = window.__ride(); return Boolean(r && document.querySelector('.gs.is-setup .gs-go'));", 60000));
      await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
      check('and goes', await until(`const r = window.__ride(); return r.state === '${out}' || (r.state !== 'garage' && r.state !== 'page' && !document.querySelector('.gs.is-setup'));`, 30000), await ev('return window.__ride().state;'));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/* The card taken away and given back, as a closed lid or a new driver does
 * it: the shadow of all that stands still was drawn once and was gone for the
 * rest of the visit. On Low it is the only square map there is, so what is
 * wiped at that size after is it being drawn again (twice for one drawing: by
 * bake, and by three before it draws). */
async function sceneCardBack() {
  const low = "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ hasFlown: true, graphics: 'low', graphicsAuto: false }));";
  for (const map of ['gtring', 'dhsteps', 'surf']) {
    const page = await openPage({ root: ROOT, width: 640, height: 360, url: `/index.html?map=${map}&fly=1&unlock=1`, seed: [low] });
    const { ev, until } = asks(page);
    try {
      await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 90000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await sleep(500);
      await ev(`const gl = document.querySelector('canvas').getContext('webgl2'); window.__card = gl.getExtension('WEBGL_lose_context'); window.__maps = 0; window.__frames = 0;
        const clear = gl.clear.bind(gl); gl.clear = (b) => { const v = gl.getParameter(gl.VIEWPORT); if (v && v[2] === v[3] && v[2] >= 1024) window.__maps += 1; if (v && v[2] !== v[3]) window.__frames += 1; clear(b); }; return 1;`);
      await sleep(1500);
      const before = await ev('const n = window.__maps; window.__card.loseContext(); return n;');
      await sleep(800);
      await ev('window.__maps = 0; window.__frames = 0; window.__card.restoreContext(); return 1;');
      await until('return window.__frames > 12;', 60000);
      const [maps, frames] = await ev('return [window.__maps, window.__frames];');
      check(`${map}: given its card back, the shadows of what stands still are drawn again, once`, before === 0 && maps === 2, `${before} before, ${maps / 2} after, ${frames} pictures`);
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/* Alone on a quad, B gets in: the pause's own row and the line under the
 * takeoff said so in all four games and it worked only in a room. */
async function sceneGetIn(map) {
  console.log(`get in: B alone on ${map}`);
  const { page, ev, until } = await flying(map);
  try {
    await sleep(600);
    check('on a quad to begin with', await ev('return !window.__ride();'));
    check('told how to take off on a card of the game, not in the shell\'s amber line', await until("const b = window.__ui.banner; return b.textContent.includes('take off') && b.classList.contains('is-card') && getComputedStyle(b).backgroundImage === 'none' && getComputedStyle(b).borderTopWidth === '4px';", 5000), await ev('return `${window.__ui.banner.className}: ${window.__ui.banner.textContent}`;'));
    check('and who there is to chase, not that there is nothing to do', /Chase the (cars|riders|surfers)/.test(await ev('return window.__ui.banner.textContent;')), await ev('return window.__ui.banner.textContent;'));
    /* and somebody new is told how to move on a card too, small and high */
    await ev("window.__ui.settings.guidedFreestyle = false; window.__ui.guided = 'freestyle'; return 1;");
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 }, page.sessionId);
    const moved = await until("const b = window.__ui.banner; return b.textContent.includes('Tip forward') && b.classList.contains('is-card');", 12000);
    await page.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 }, page.sessionId);
    check('in the air a first flight is told how to move on that card', moved, await ev('return window.__ui.banner.textContent;'));
    await press(page, 'KeyB', 'b', 66);
    check('B gets in, on its first page', await until("return Boolean(window.__ride()) && document.body.classList.contains('is-riding');", 60000));
    await ev('window.__ride().setDown && window.__ride().setDown(); return 1;');
    await sleep(600);
    await press(page, 'KeyB', 'b', 66);
    const out = await until('return !window.__ride();', 8000);
    check('and out again', out, await ev('const r = window.__ride(); return r ? r.state : "";'));
    check('no page errors', pageErrors(page).length === 0, pageErrors(page).join(' | ').slice(0, 300));
  } finally {
    await page.close();
  }
}

async function sceneGt() {
  console.log('gt: from the card to the flag');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1' });
  const { ev, until } = asks(page);
  const row = (action) => ev(`window.__ui.act('pause'); window.__ui.act('${action}'); return 1;`);
  try {
    await until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 5000);
    await ev("const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === 'mg-gtring')); u.select(); return 1;");
    await until("return Boolean(document.querySelector('.tp-page'))", 30000);
    await sleep(500);
    const doors = await ev("return [...document.querySelectorAll('.tp-page .qp-btn')].map((e) => e.textContent).join(' / ')");
    check('the door offers the car', /Race it/.test(doors), doors.slice(0, 240));
    await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
    const up = await until(`${GR} return Boolean(r && r.state === 'garage');`, 180000);
    check('and Race it is the garage, with no quad to pick', up);
    if (!up) {
      return;
    }
    /* the pause can be opened over the garage, where there is no lap to ask
     * about: with the next medal's car picked it threw */
    const parked = await ev(`${GR} const was = r.prefs.ghost; try { r.prefs.ghost = 2; const v = r.pauseValues()['ride-ghost']; r.toggleGhost(); return v; } catch (e) { return String(e); } finally { r.prefs.ghost = was; r.save(); }`);
    check('the pause has its words in the garage too, whoever was picked to drive beside you', parked === 'Next medal', parked);
    /* what the card refuses to draw it says in the console and nowhere else:
     * a shadow map read before there was one was two hundred shapes unsent */
    check('and nothing the card was asked to draw on the way was refused', [...page.errors, ...page.warnings].filter((e) => /GL_INVALID/.test(e)).length === 0, [...page.errors, ...page.warnings].filter((e) => /GL_INVALID/.test(e)).slice(0, 1).join(''));
    await ev(`${RIDES} ${DRIVE} return 1;`);
    const labels = "return [...document.querySelectorAll('.gs.is-setup .gs-row > span, .gs.is-setup .gs-acts button')].map((e) => e.textContent).join(', ')";
    const short = await ev(labels);
    check('where, in what and with how much help, and no more than that to begin with', short === 'Track, Car, Paint, Assists, Controls, How to play, Race, Practice, Cup, Drift cars, Leaderboard, Film it, Leave', short);
    check('with the rest behind one button, which says how the nearest of them stand', await ev("const b = document.querySelector('.gs.is-setup .is-more button'); return Boolean(b) && /^More settings ?Laps .+Rivals .+How quick /.test(b.textContent);"), await ev("return (document.querySelector('.gs.is-setup .is-more') || {}).textContent || 'no button'"));
    await ev(`${GR} const at = r.sheet.at; document.querySelector('.gs.is-setup .is-more button').click(); r.sheet.at = at; r.sheet.draw(); return 1;`);
    const said = await ev(labels);
    check('the wheel and the pedals are set up from here, in words', /Wheel, pad, joystick or keys/.test(await ev("return document.querySelector('.gs.is-setup').textContent;")));
    check('a car, its paint, the race and the help to choose', said === 'Track, Car, Paint, Laps, Rivals, How quick, Starting grid, Start, Light, Assists, How much help, Gears, Controls, Driver\u2019s view, How to play, Race, Practice, Cup, Drift cars, Leaderboard, Film it, Leave', said);
    /* a lap of your own is a place on the grid, and none is the back of it */
    const grids = await ev(`${GR} const p = r.prefs; const at = 'webfpv.gt.best.v1.' + p.car + (p.help >= 3 ? '.raw' : ''); const own = localStorage.getItem(at); const was = p.grid; const said = [];
      const at0 = r.sheet.at; const look = () => { r.sheet.draw(); const L = [...document.querySelectorAll('.gs.is-setup .gs-row')]; r.sheet.at = L.findIndex((e) => e.firstElementChild.textContent === 'Starting grid'); r.sheet.draw(); said.push([r.gridAt(11), document.querySelector('.gs.is-setup').textContent]); };
      localStorage.removeItem(at); p.grid = 0; look(); p.grid = 1; look();
      for (const t of [62, 72, 90]) { localStorage.setItem(at, JSON.stringify({ t, splits: [t * 0.3, t * 0.65] })); look(); }
      p.grid = 2; look(); p.grid = was; r.sheet.at = at0; if (own) { localStorage.setItem(at, own); } else { localStorage.removeItem(at); } r.sheet.draw(); return said;`);
    check('the grid is in the pack, where your own best lap puts you, or at the back', grids[0][0] === 7 && /In the pack/.test(grids[0][1]) && grids[1][0] === 11 && /No lap yet: you start last/.test(grids[1][1])
      && grids[2][0] < grids[3][0] && grids[3][0] < grids[4][0] && /You start \d/.test(grids[3][1]) && grids[5][0] === 11 && /At the back/.test(grids[5][1]), JSON.stringify(grids.map((g) => [g[0], (/(No lap yet|You start).{0,16}/.exec(g[1]) || [''])[0]])));
    await ev(`${GR} document.querySelector('.gs.is-setup .is-more button').click(); r.page(); return 1;`);
    check('and Less puts them away again', await ev(labels) === short);
    /* a phone on its side, in the longest words any language has for these:
     * Leave was off the edge of the sheet and Assists half under its button */
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(350);
    /* the Steam edition has no Leaderboard here, so five beside Race: taken
     * off for the measuring, with Russian words, and put back */
    const long = await ev("const s = document.querySelector('.gs.is-setup'); const lb = [...s.querySelectorAll('.gs-foot button')].find((b) => b.textContent === 'Leaderboard'); const after = lb && lb.nextSibling; const home = lb && lb.parentNode; if (lb) lb.remove(); const spans = [...s.querySelectorAll('.gs-row > span')]; const bs = [...s.querySelectorAll('.gs-foot button')]; const was = [...spans, ...bs].map((e) => e.textContent); ['Помощники', 'Окраска', 'Помощники'].forEach((t, i) => { if (spans[i]) spans[i].textContent = t; }); ['Гонка', 'Тренировка', 'Кубок', 'Дрифт-машины', 'Снимать', 'Выйти'].forEach((t, i) => { if (bs[i]) bs[i].textContent = t; }); const edge = s.getBoundingClientRect().right; const off = bs.filter((b) => b.getBoundingClientRect().right > edge + 1).map((b) => b.textContent); const tight = spans.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent); [...spans, ...bs].forEach((e, i) => { e.textContent = was[i]; }); if (lb) home.insertBefore(lb, after); return [off.join(), tight.join(), bs.length];");
    check('on a phone on its side in Russian, no button is off the sheet and no label is clipped', !long[0] && !long[1], JSON.stringify(long));
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(350);
    check('with the race first under the finger', await ev("return document.querySelector('.gs.is-setup .gs-acts .is-on').textContent === 'Race'"));
    /* the keys */
    const car = await ev(`${GR} return r.prefs.car;`);
    const ups = await ev("return document.querySelectorAll('.gs.is-setup .gs-row').length - 1");
    for (let i = 0; i < ups; i += 1) {
      await press(page, 'ArrowUp', 'ArrowUp', 38);
    }
    await press(page, 'ArrowRight', 'ArrowRight', 39);
    const next = await ev(`${GR} return r.prefs.car;`);
    check('the arrows pick another car, and it is the one stood there', next !== car && await ev(`${GR} return document.querySelector('.gs.is-setup h2').textContent.length > 3 && r.cars.bikes[r.me].entry.car === r.prefs.car;`), `${car} then ${next}`);
    check('and it is kept', await ev("return JSON.parse(localStorage.getItem('webfpv.gt.prefs.v1')).car") === next);
    /* the paint shop: off its row, two colours, a pattern and a number, and
     * the car stood there is in them */
    const shopRow = (name) => `[...document.querySelectorAll('.gs.is-setup .gs-row')].find((r) => r.querySelector('span').textContent === '${name}')`;
    await ev(`${shopRow('Paint')}.querySelector('.gs-open').click(); return 1;`);
    const shop1 = await ev("return [document.querySelector('.gs-tag').textContent, ...[...document.querySelectorAll('.gs.is-setup .gs-row > span')].map((e) => e.textContent)].join(', ');");
    check('the paint shop is a press on the paint', shop1 === 'Paint shop, Paint, Number', shop1);
    const wearing = () => ev(`${GR} const b = r.cars.bikes[r.me]; return [b.mine || '', b.livery.num, b.car.material.map === b.car.map && b.car.rims.map === b.car.map, Boolean(b.asMade)].join();`);
    const before = await wearing();
    await ev(`${shopRow('Paint')}.querySelectorAll('.gs-paints i')[3].click(); return 1;`);
    await ev(`${shopRow('Main colour')}.querySelectorAll('.gs-paints i')[10].click(); return 1;`);
    await ev(`${shopRow('Second colour')}.querySelectorAll('.gs-paints i')[8].click(); return 1;`);
    for (const [name, times] of [['Pattern', 5], ['Number', 1]]) {
      for (let i = 0; i < times; i += 1) {
        await ev(`[...${shopRow(name)}.querySelectorAll('button')].at(-1).click(); return 1;`);
      }
    }
    const mixed = await wearing();
    const num = await ev(`${GR} return r.prefs.own.num;`);
    check('two colours pressed, a pattern and a number turned to: the car stood there is painted', before === `,${before.split(',')[1]},true,false` && mixed === `3.10.8.5.${num},${num},true,true` && num > 0, `${before} then ${mixed}`);
    const clash = await ev(`${GR} return r.cars.bikes.filter((b) => b.livery.num === ${num}).length;`);
    check('with a number nobody else on the grid has', clash === 1, `${clash} of ${num}`);
    await snap(page, 'gt-shop');
    await page.tap('Escape');
    const out = await ev("return document.querySelector('.gs-tag').textContent + ', ' + document.querySelector('.gs-row.is-on span').textContent;");
    check('Escape is the garage again, on that row', /^Ryusei Ring, Paint$/.test(out), out);
    const keptPaint = await ev("const p = JSON.parse(localStorage.getItem('webfpv.gt.prefs.v1')); return [p.livery, p.own.a, p.own.b, p.own.style].join();");
    check('and it is kept for next time', keptPaint === '3,10,8,5', keptPaint);
    /* another car takes it over, and leaves the one before as it was made */
    const was = await ev(`${GR} const at = r.me; const p = r.prefs; const car = p.car; p.car = car === 'okami' ? 'raiko' : 'okami'; r.changed(); const a = r.cars.bikes[at]; const b = r.cars.bikes[r.me]; const seen = [a.mine || '-', Boolean(a.asMade), a.livery.num !== ${num}, (b.mine || '').startsWith('3.10.8.5')].join(); p.car = car; r.changed(); return seen;`);
    check('and goes on whichever car is picked, off the one before', was === '-,false,true,true', was);

    /* practice, by hand first: the key goes down for real */
    const quadAt = () => ev('return JSON.stringify(window.__ground());');
    const still = await quadAt();
    await ev(`${GR} r.start(true); return 1;`);
    const v0 = await ev(`${GR} return r.player.speed;`);
    /* held till it has: how many frames that is, is the machine's business */
    const w = (type) => page.cdp.send('Input.dispatchKeyEvent', { type, key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
    await w('keyDown');
    await until(`${GR} return r.player.speed > ${v0} + 2;`, 12000);
    /* (read with the foot still down: off it, a car at forty is losing speed) */
    const v1 = await ev(`${GR} return r.player.speed;`);
    await w('keyUp');
    check('W is the right foot', v1 > v0 + 2, `${v0.toFixed(0)} then ${v1.toFixed(0)} m/s`);
    check('and the quad has not taken off or moved', await quadAt() === still);
    await press(page, 'KeyR', 'r', 82);
    check('R is the run up to the line again', await until(`${GR} const c = r.player; return c.lap === 0 && c.dist < 0 && c.dist > -200;`, 3000));
    const GHOST = `${GR} const g = r.cars.bikes[0].car.root.parent.getObjectByName('ghost');`;
    check('the ghost is made before there is a lap to chase, and out of sight', await ev(`${GHOST} return Boolean(g && !g.visible);`));
    /* nobody has a lap of their own to chase on their first: it is a car on
     * the time of the first medal that goes round with them */
    await ev("window.__stopAt = (r) => r.player.lap === 1 && r.player.dist > 330; await window.__lapAt(60); return 1;");
    await until("const d = document.querySelector('.gt-delta'); return Boolean(d && !d.hidden);", 3000);
    const first = await ev(`${GR} const b = r.beside(); const m = r.goal(); const d = document.querySelector('.gt-delta'); return { with: b && b.on && b.tint === m.colour, last: b && b.by[b.by.length - 1] < m.t && b.by[b.by.length - 1] > m.t - 4, medal: m.name, gap: d.hidden ? '' : d.textContent, best: Boolean(r.best) };`);
    check('on a first lap it is the car of the first medal that is beside you', first.with && first.last && first.medal === 'Bronze' && !first.best && /^[+-]\d+\.\d\d$/.test(first.gap), JSON.stringify(first));
    /* a lap, with all the help */
    await ev("window.__stopAt = (r) => r.player.lap === 2; await window.__lapAt(120); return 1;");
    const kept = await ev(`${GR} return { car: r.prefs.car, help: r.prefs.help, best: r.best && r.best.t, own: localStorage.getItem('webfpv.gt.best.v1.' + r.prefs.car), raw: localStorage.getItem('webfpv.gt.best.v1.' + r.prefs.car + '.raw'), last: r.player.last };`);
    check('a lap of practice is the best, and kept', kept.best > 55 && kept.best < 90 && JSON.parse(kept.own).t === kept.best && Math.abs(kept.best - kept.last) < 1e-6 && kept.help < 2, JSON.stringify(kept));
    check('with its own ghost to chase', await ev(`${GR} return Boolean(r.ghost && r.ghost.length > 20 && localStorage.getItem('webfpv.gt.ghost.v1.' + r.prefs.car));`));
    /* its first lap wins a newcomer a card, at the right, which lay over the
     * end of what the lap was and where to post it */
    const lapSaid = await ev("const n = document.querySelector('.gt-note'); const b = n.getBoundingClientRect(); return { text: n.hidden ? '' : n.textContent, right: Math.round(b.right), of: innerWidth };");
    check('and the word of it ends before a card at the right begins', /Post it/.test(lapSaid.text) && lapSaid.right < lapSaid.of * 0.675, JSON.stringify(lapSaid));
    /* seen through, and one car: cut full of holes, it was a black net under
     * the pen */
    /* (put where it is at its full strength: beside the car or in the lens
     * it goes, and where the last frame left it is by chance) */
    const seen = await ev(`${GHOST} if (g) r.cars.ghostPut(r.me, r.gp); const f = g && g.children[0]; return g && { through: g.material.transparent && g.material.opacity, cut: /discard/.test(g.material.onBeforeCompile), first: Boolean(f && f.renderOrder < g.renderOrder && f.material.depthWrite && !f.material.colorWrite && f.geometry === g.geometry) };`);
    check('a car seen through, with nothing cut out of it and its near side put down first', Boolean(seen && seen.through > 0.2 && seen.through < 0.8 && !seen.cut && seen.first), JSON.stringify(seen));
    /* the best goes by beside this lap from its first hundred metres, not
     * from where the ring's own metres begin */
    await ev("window.__stopAt = (r) => r.player.dist - (r.player.lap - 1) * r.R.length > 330; await window.__lapAt(30); return 1;");
    /* (the laps above are run off the page's clock and the gap is painted by it) */
    await until("const d = document.querySelector('.gt-delta'); return Boolean(d && !d.hidden);", 3000);
    const gap = await ev("const d = document.querySelector('.gt-delta'); return d && !d.hidden ? d.textContent : '';");
    check('the gap to the best is up a few hundred metres into the next', /^[+-]\d+\.\d\d$/.test(gap), gap);
    /* R again, now with a lap behind it: what comes next is an out lap */
    await press(page, 'KeyR', 'r', 82);
    await until(`${GR} return r.player.lap === 0;`, 3000);
    await ev("window.__stopAt = (r) => r.player.lap > 0 && r.player.dist % r.R.length > 90; await window.__lapAt(20); return 1;");
    const after = await ev(`${GR} return { best: r.best.t, kept: JSON.parse(localStorage.getItem('webfpv.gt.best.v1.' + r.prefs.car)).t, lap: r.player.lap };`);
    check('a run up to the line after R is not a lap of it', after.best === kept.best && after.kept === kept.best && after.lap === 1, JSON.stringify(after));

    /* the best laps, over the pause, and the lap put on the list from there */
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    check('practice has its best laps in the pause', /Best laps/.test(await ev("return window.__ui.items().map((i) => i.label).join(', ')")));
    await ev("window.__ui.act('ride-laps'); return 1;");
    const page2 = "const p = document.querySelector('.gt-over .gt-laps'); if (!p) return null; const b = p.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + 30); return { over: p.contains(t), text: p.textContent };";
    await until("return Boolean(document.querySelector('.gt-over .ride-b-post'))", 10000);
    const laps = await ev(page2);
    check('they are up over it: three times to beat, the lap that was done, and the list it is for', Boolean(laps && laps.over && /Bronze.*Silver.*Gold/.test(laps.text) && laps.text.includes((kept.best % 60).toFixed(3))), JSON.stringify(laps));
    await snap(page, 'gt-laps');
    const says = await ev("const b = [...document.querySelectorAll('.gt-over .ride-b-tabs button')].find((e) => e.textContent === 'World'); b.click(); return document.querySelector('.gt-over .gt-which').textContent;");
    check('Assisted, in words', /^Assisted laps/.test(says), says);
    const put = await ev("return document.querySelector('.gt-over .ride-b-post').textContent;");
    check('and a lap of practice can be posted', put.includes((kept.best % 60).toFixed(3)), put);
    await press(page, 'Escape', 'Escape', 27);
    check('Escape is the pause again', await until("return !document.querySelector('.gt-over') && window.__ui.screen === 'paused' && document.querySelectorAll('.gt-over').length === 0", 3000));
    await ev("window.__ui.act('resume'); return 1;");
    /* who that is, round and round: the best, the next medal's, nobody */
    const whos = [];
    await ev(`${GR} r.fast = r.best.t; r.best.t = 70; return 1;`);
    for (let i = 0; i < 7; i += 1) {
      if (i === 4) {
        /* and for whoever has gold there is no next */
        await ev(`${GR} r.best.t = 60; return 1;`);
      }
      whos.push(await ev(`${GR} const b = r.beside(); return [r.pauseValues()['ride-ghost'], b ? (b.path === r.ghost ? 'own' : b.tint === (r.goal() || {}).colour ? 'medal' : '?') : 'none'].join(': ');`));
      await ev(`${GR} r.toggleGhost(); return 1;`);
    }
    await ev(`${GR} r.best.t = r.fast; return 1;`);
    check('who drives beside you is your best, a car on the next medal\'s time, a lap off the list, or nobody', whos.join() === 'Your best: own,Next medal: medal,Next on the list: own,Nobody: none,Your best: own,Next on the list: own,Nobody: none' && await ev(`${GR} return r.prefs.ghost === 1;`), whos.join());
    /* and a lap off the list: the one next above, and when that is beaten the
     * one above it */
    await ev(`${GR} const { pacer } = await import('/src/game/gt/pacer.js'); const { setGhostSource, tapeOfLap } = await import('/src/share/rideghosts.js'); const L = r.R.length; const T = { a: 64.2, b: 68.5, c: 71.8 }; window.__keptLap = ['best', 'ghost'].map((k) => ['webfpv.gt.' + k + '.v1.' + r.prefs.car, localStorage.getItem('webfpv.gt.' + k + '.v1.' + r.prefs.car)]); const tape = (t) => tapeOfLap(pacer(r.player.spec, 1.03, 0, L, t, 100).path, 100, L, Math.round(t * 1000)); r.best.t = 68.9; localStorage.setItem(window.__keptLap[0][0], JSON.stringify(r.best)); setGhostSource({ list: async () => [['a', 'Moss Hopper'], ['b', 'Kite Runner'], ['c', 'Slow Coach']].map(([id, name]) => ({ id, name, ms: T[id] * 1000 })), read: async (id) => tape(T[id]) }); r.prefs.ghost = 2; r.toggleGhost(); return 1;`);
    const foeOne = await until(`${GR} return Boolean(r.rival) && r.beside().path === r.rival.path;`, 5000);
    const foeIs = await ev(`${GR} const b = r.rival.by; return [r.prefs.ghost, r.pauseValues()['ride-ghost'], b.length, Math.abs(b.at(-1) - 68.5) < 3, b.every((t, i) => !i || t > b[i - 1])].join();`);
    check('the lap of whoever is one above you on the list is beside you when it is asked for', foeOne && foeIs === '3,Kite Runner,26,true,true', foeIs);
    /* found from the best laps too, a press from going round with them */
    await ev(`${GR} r.prefs.ghost = 1; r.rival = null; r.bestLaps(); return 1;`);
    const foeAsk = await until("return Boolean(document.querySelector('.gt-over .gt-foe'));", 5000) ? await ev("return document.querySelector('.gt-over .gt-foe').textContent;") : '';
    await snap(page, 'gt-foe');
    await ev("document.querySelector('.gt-over .gt-foe').click(); return 1;");
    const foeOn = await until(`${GR} return !document.querySelector('.gt-over') && r.state === 'race' && r.race.practice && r.prefs.ghost === 3 && Boolean(r.rival) && r.rival.name === 'Kite Runner';`, 5000);
    check('and it is a press on the best laps', foeOn && foeAsk === 'Race Kite Runner, 1:08.500', foeAsk);
    await ev("window.__stopAt = (r) => r.player.lap === 1 && r.player.dist > 330; await window.__lapAt(40, 0.9); return 1;");
    await ev(`${GR} r.lapDone({ kind: 'lap', car: r.player, ok: true, time: 68.2, splits: [], n: 3 }); return 1;`);
    const foeSaid = await ev("return document.querySelector('.gt-call') ? document.querySelector('.gt-call').textContent : '';");
    const foeTwo = await until(`${GR} return r.rival && r.rival.name === 'Moss Hopper' && r.beside().path === r.rival.path;`, 5000);
    check('beaten, it says so and the one above them is next', foeTwo && /You beat Kite Runner!/.test(foeSaid), foeSaid);
    await ev(`${GR} const { setGhostSource } = await import('/src/share/rideghosts.js'); setGhostSource(undefined); for (const [k, v] of window.__keptLap) localStorage.setItem(k, v); r.best = JSON.parse(window.__keptLap[0][1]); r.ghost = JSON.parse(window.__keptLap[1][1]); r.prefs.ghost = 1; r.rival = null; return 1;`);
    /* what to press, for what is in the hand */
    const tips = await ev(`${GR} const was = r.hands.who; const first = r.hands.first; const o = {}; for (const k of ['keys', 'pad', 'radio', 'wheel', 'touch']) { r.hands.who = k; r.hands.first = false; o[k] = r.tips(); } r.hands.who = was; r.hands.first = first; return o;`);
    check('the tips are for the one thing in the hand', /^W to go/.test(tips.keys) && !/stick|trigger/i.test(tips.keys) && /^Right trigger/.test(tips.pad) && /^Stick forward/.test(tips.radio) && !/\bW\b/.test(tips.radio) && /^Pedals/.test(tips.wheel) && /^Drag/.test(tips.touch), JSON.stringify(tips));
    /* the help turned off is another list */
    const manual = await ev("return (await import('/src/game/gt/help.js')).MANUAL;");
    const flips = await ev(`${GR} const say = () => [r.prefs.help, r.pauseValues()['ride-assists'], r.hud.assists.all.isOn.textContent].join(' '); const o = [say()]; r.does('KeyX'); o.push(say()); r.does('KeyX'); o.push(say()); return o;`);
    check('X turns all the assists off, and on again as they were', flips[0] === flips[2] && / On On$/.test(flips[0]) && flips[1] === `${manual} Off Off`, flips.join());
    await row('ride-assists');
    await ev("window.__ui.act('resume'); return 1;");
    const chip = await ev(`${GR} const b = r.hud.assists.box; const say = () => [b.querySelector('b').textContent, b.querySelectorAll('u.is-on').length].join(' '); const o = [say()]; r.key('KeyM', false); o.push(say()); r.key('KeyN', false); r.key('KeyN', false); o.push(say()); return o.join();`);
    check('M is more assists and N is fewer, on the road', chip === 'Race car only 0,Some help 1,Race car only 0', chip);
    check('with the help off it is nobody\'s best yet', await ev(`${GR} return r.best === null && !r.player.lapOk;`));
    await ev("window.__over = [9, 0]; window.__stopAt = (r) => { const o = r.look.over; if (Number.isFinite(o)) window.__over = [Math.min(window.__over[0], o), Math.max(window.__over[1], o)]; return r.player.lap === 3; }; await window.__lapAt(200, 0.93); return 1;");
    const over = await ev('return window.__over;');
    check('from behind the car, the lens goes up where the road falls away and is down on the level', over[0] < 0.05 && over[1] > 0.5 && over[1] < 1.51, over.map((v) => v.toFixed(2)).join(' to '));
    const two = await ev(`${GR} const g = (k) => JSON.parse(localStorage.getItem('webfpv.gt.best.v1.' + r.prefs.car + k)); return { helped: g('').t, raw: g('.raw') && g('.raw').t, lap3: r.player.last };`);
    check('and a lap of it is kept apart, the helped one as it was', two.helped === kept.best && two.raw === two.lap3, JSON.stringify(two));

    /* the pause */
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    await sleep(250);
    const held = await ev(`${GR} return r.race.clock;`);
    await sleep(700);
    check('the pause holds the clock', await ev(`${GR} return r.race.clock;`) === held);
    const items = await ev("return window.__ui.items().map((i) => i.label).join(', ')");
    check('and its rows are the ones every game has', PAUSE_ROWS.test(items) && /Set up.*Assists, .*Camera, Arrows on the road, Controls, Beside you/.test(items), items);
    const cam = await ev(`${GR} return r.prefs.cam;`);
    await ev("window.__ui.act('ride-cam'); return 1;");
    check('Change the camera changes it', await ev(`${GR} return r.prefs.cam;`) !== cam);
    /* one bend, over and over: out of the best laps, and back to whole ones */
    const pick = (w) => ev(`const b = [...document.querySelectorAll('.gt-over .gt-bend')].find((e) => e.textContent.includes('${w}')); if (!b) return false; b.click(); return true;`);
    await ev("window.__ui.act('ride-laps'); return 1;");
    const picked = await pick('Taki');
    check('a bend picked there is the road again, short of that bend and at speed', picked && await until(`${GR} return window.__ui.screen === 'flight' && !document.querySelector('.gt-over') && r.state === 'race' && Boolean(r.drill) && r.drill.bend.name === 'Taki' && r.player.speed > 25 && r.drill.into(r.player) < r.drill.bend.up + 20;`, 5000));
    await ev("window.__stopAt = (r) => r.drill.over > 0; await window.__lapAt(40, 0.9); return 1;");
    const went = await ev(`${GR} const D = r.drill; const k = JSON.parse(localStorage.getItem('webfpv.gt.bends.v1.' + r.prefs.car + '.raw') || '{}'); return { ok: D.ok, time: D.time, kept: k.Taki, best: D.best, of: document.querySelector('.gt-pos').parentNode.parentNode.textContent, note: document.querySelector('.gt-note').textContent, lap: r.player.last };`);
    check('it is timed, and the best of it is kept', went.ok && went.time > 4 && went.time < 9 && Math.abs(went.kept - went.time) < 0.002 && went.best === went.time && went.note.includes('Taki: 0:0'), JSON.stringify(went));
    await ev("window.__stopAt = (r) => r.drill.run === 2 && r.drill.time > 1; await window.__lapAt(20, 0.9); return 1;");
    /* (the words are painted by the page's clock, and the lap is not run off it) */
    check('and there it is again, with the best to chase', await until(`${GR} return r.drill.run === 2 && r.drill.path.length > 40 && /Go 2/.test(document.querySelector('.gt').textContent);`, 3000));
    await press(page, 'KeyR', 'r', 82);
    check('R is another go', await until(`${GR} return r.drill.run === 3 && r.drill.time < 1;`, 3000));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('ride-laps'); return 1;");
    await snap(page, 'gt-bends');
    await pick('Whole laps again');
    check('Whole laps again is practice as it was', await until(`${GR} return window.__ui.screen === 'flight' && r.state === 'race' && !r.drill && r.race.practice;`, 5000));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); window.__ui.act('ride-garage'); return 1;");
    check('The garage is the garage', await until(`${GR} return r.state === 'garage' && window.__ui.screen === 'flight';`, 5000));

    /* a race: three laps, against the clubmen, to the flag */
    await ev(`${GR} r.prefs.lapsOn.gtring = 2; r.prefs.level = 0; r.prefs.help = 0; r.page(); document.querySelector('.gs.is-setup .gs-go').click(); return 1;`);
    const grid = await ev(`${GR} return { phase: r.race.phase, cars: r.race.cars.length, place: r.player.place, laps: r.laps };`);
    check('on the grid, behind the lights', grid.phase === 'grid' && grid.cars >= 6 && grid.place > 1, JSON.stringify(grid));
    await ev("window.__stopAt = null; await window.__lapAt(30, 0.97); return 1;");
    const cut = JSON.parse(await ev(`${GR} const c = r.player; const was = c.dist; const said = [];
      const shows = (far) => { c.dist = far; r.race.rank(); r.slowAt = 0; r.towerAt = 0; r.hud.last = {}; r.paint(16, performance.now(), false); said.push([...document.querySelectorAll('.gt-row')].filter((q) => !q.hidden).map((q) => q.querySelector('i').textContent + (q.classList.contains('is-me') ? 'me' : '')).join(' ') + (document.querySelector('.gt-tower').classList.contains('is-cut') ? ' cut' : '')); };
      shows(9e5); shows(-9e5); c.dist = was; r.race.rank(); r.towerAt = 0; return JSON.stringify([said, r.race.cars.length, r.hud.shown]);`));
    check('whoever leads is always the first row, and you are always one of them', /^1me /.test(cut[0][0]) && !/cut/.test(cut[0][0]) && /^1 /.test(cut[0][1]) && cut[0][1].includes(`${cut[1]}me`) && /cut/.test(cut[0][1]) === (cut[1] > cut[2]), JSON.stringify(cut));
    const mid = await ev(`${GR} return { phase: r.race.phase, tower: document.querySelectorAll('.gt-tower .gt-row').length, p: document.querySelector('.gt-pos').textContent, v: r.player.speed };`);
    /* off in a race: the lap is gone, and the page says so */
    await ev(`${GR} r.race.events.push({ kind: 'off', car: r.player, t: r.race.clock, lost: true }); r.frame(16, null, false); return 1;`);
    const lost = await ev("const n = document.querySelector('.gt-note'); return n.hidden ? '' : n.textContent;");
    check('off with all four in a race says the lap will not count', /will not count/.test(lost), lost);
    for (const [k, w] of [['yellow', /^Yellow flag/], ['blue', /^Blue flag/]]) {
      await ev(`${GR} r.race.flagFor = () => '${k}'; return 1;`);
      await until(`const e = document.querySelector('.gt-flag'); return !e.hidden && e.getBoundingClientRect().width > 40 && ${w}.test(e.textContent);`, 5000);
      const f = await ev("return document.querySelector('.gt-flag').textContent");
      await snap(page, `gt-${k}`);
      check(`the ${k} flag is held out`, w.test(f), f);
    }
    await ev(`${GR} delete r.race.flagFor; return 1;`);
    check('and put away when it is over', await until("return document.querySelector('.gt-flag').hidden", 5000));
    /* what to do about a rival, once somebody has sat behind them a while:
     * the race is held still, and only this is asked of it */
    const told = JSON.parse(await ev(`${GR} const { DRIVERS } = await import('/src/game/gt/driver.js'); const R = r.race; const c = r.player; const H = r.hud;
      const was = { clock: R.clock, lap: c.lap, speed: c.speed, corner: H.cornerMs, tell: H.tell, gap: R.gapOf, practice: R.practice };
      const said = []; H.tell = (t) => { said.push(t); }; R.gapOf = () => 0.5; R.practice = false; R.clock = 60; c.lap = 1; c.speed = 50; H.cornerMs = 0; H.note.hidden = true;
      const rival = (name) => { const who = DRIVERS.find((w) => w.name === name); return { name, done: false, bot: { who } }; };
      const [shut, late, plain] = ['Corvo', 'Kestrel', 'Aoki'].map(rival); r.habits = new Set(); r.habitAt = 0; r.after = null; r.before = null;
      const sit = (list, from, to) => { const n = said.length; for (let t = from; t <= to; t += 250) r.rivalry(list, list.indexOf(c), t); return said.slice(n); };
      const out = { soon: sit([shut, c], 0, 4750), then: sit([shut, c], 5000, 6000), again: sit([shut, c], 6250, 90000), behind: sit([c, late], 100000, 106000), plain: sit([plain, c], 200000, 230000) };
      R.gapOf = () => 3; out.far = sit([rival('Hinode'), c], 300000, 330000);
      Object.assign(R, { clock: was.clock, practice: was.practice }); Object.assign(c, { lap: was.lap, speed: was.speed }); delete R.gapOf; delete H.tell; if (R.gapOf !== was.gap) R.gapOf = was.gap; if (H.tell !== was.tell) H.tell = was.tell; H.cornerMs = was.corner; r.after = null; r.before = null;
      return JSON.stringify(out);`));
    check('five seconds behind a rival says what to do about them, and once', told.soon.length === 0 && told.then.length === 1 && /^Corvo shuts the inside/.test(told.then[0]) && told.again.length === 0, JSON.stringify(told));
    check('and so does one sat behind you, but not one far off or with nothing to tell', told.behind.length === 1 && /^Kestrel brakes late/.test(told.behind[0]) && told.plain.length === 0 && told.far.length === 0, JSON.stringify(told));
    check('away, with the order down the side and the place on the page', mid.phase === 'race' && mid.tower >= 6 && /P\d/.test(mid.p) && mid.v > 5, JSON.stringify(mid));
    await ev('await window.__lapAt(500, 0.97); return 1;');
    check('the flag is the results', await until(`${GR} return r.state === 'done' && Boolean(document.querySelector('.gt-res'));`, 10000));
    const res = await ev(`${GR} const c = r.player; const t = [...document.querySelectorAll('.gt-table div')].map((d) => d.textContent); return { place: r.result.place, mine: r.result.list.indexOf(c) + 1, title: document.querySelector('.gt-res h2').textContent, rows: t.length, me: [...document.querySelectorAll('.gt-table div')].findIndex((d) => d.classList.contains('is-me')) + 1, best: c.best, facts: document.querySelector('.gt-res .gs-facts').textContent, sorted: r.result.list.filter((q) => q.done).every((q, i, a) => !i || q.finLap < a[i - 1].finLap || q.time + q.penalty >= a[i - 1].time + a[i - 1].penalty) };`);
    const word = ['', '1st', '2nd', '3rd'][res.place] || `${res.place}th`;
    check('the place on the title is the place in the table', res.place === res.mine && res.me - res.place <= 1 && res.me >= res.place && (res.place === 1 ? /You win/ : new RegExp(word)).test(res.title), JSON.stringify(res));
    check('and which laps it was driven for', /, Assisted$/.test(await ev("return document.querySelector('.gt-res .gs-tag').textContent")), await ev("return document.querySelector('.gt-res .gs-tag').textContent"));
    check('the best place is kept for how quick they were', await ev(`${GR} return r.placeSaid(0);`) === `Your best here: ${word}`, await ev(`${GR} return r.placeSaid(0);`));
    const eachLap = await ev(`${GR} return { said: [...document.querySelectorAll('.gt-ran span')].map((d) => d.textContent), kept: r.ran.map((q) => q.place), best: document.querySelectorAll('.gt-ran .is-best').length };`);
    check('and how it went, lap by lap, with the place each time over the line', eachLap.said.length === 2 && eachLap.said.every((t, i) => t.endsWith(`P${eachLap.kept[i]}`)) && eachLap.kept[1] === res.place && eachLap.best === 1, JSON.stringify(eachLap));
    await snap(page, 'gt-results');
    check('a slower lap than the best is not called a new one', !/New best/.test(res.title) || res.best < kept.best, res.title);
    check('everybody is in it, in the order of their times', res.rows >= grid.cars && res.sorted);

    /* the film behind them opens on the best pass, and goes on to all of it */
    const film = JSON.parse(await ev(`${GR} const c = r.player; const T = r.log; const w = r.cars.FILM_STRIDE; const y = (i, k, j) => T.data[i * T.stride + 2 + k * w + j];
      /* when somebody was near, which a pass has to have */
      /* (and nobody else, from when it opens: with a third car where the lens
       * would ride it is seen from the quad, and who was near is the race's) */
      const far = (i, e) => (y(i, e.k, 0) ? Math.hypot(y(i, e.k, 1) - y(i, r.me, 1), y(i, e.k, 3) - y(i, r.me, 3)) : 1e9);
      let at = 0; let q = null; let near = 1e9; for (let i = 300; i < T.n - 300; i += 1) for (const e of r.race.cars) if (e !== c) { const d = far(i, e); if (d < near && r.race.cars.every((o) => o === c || o === e || (far(i, o) > 26 && far(i - 30, o) > 26 && far(i - 54, o) > 26))) { near = d; q = e; at = T.data[i * T.stride]; } }
      r.passes = [{ at: at - 9000, k: q.k, to: 4 }, { at, k: q.k, to: 2 }, { at: at + 5000, k: q.k, to: 3 }]; r.startReel();
      const from = at - r.reel.t; const slow = r.reel.rate; const go = (n) => { for (let i = 0; i < n; i += 1) r.playReel(1 / 30, true); };
      go(2); const p = r.cars.bikes[r.me].pose; const front = (r.cam[0] - p[0]) * p[3] + (r.cam[2] - p[2]) * p[4]; const back = (r.cam[3] - r.cam[0]) * p[3] + (r.cam[5] - r.cam[2]) * p[4];
      const best = r.finestPass().to; go(400); return JSON.stringify({ from, slow, front, back, best, near, then: r.reel.pass, t: r.reel.t, at });`));
    check('the film behind the results opens on the best pass, slowed, from the road in front of it', film.best === 2 && film.from > 1500 && film.from < 4000 && film.slow < 0.8 && film.front > 8 && film.back < 0, JSON.stringify(film));
    check('and then it is the film of the race', film.then === null && film.t < film.at, JSON.stringify(film));
    /* the race as a page of manga */
    await ev("document.querySelector('.gt-res .gt-page').click(); return 1;");
    check('the race is a page of manga when it is asked for', await until(`${GR} return Boolean(r.paged && r.paged.ready);`, 20000));
    const page1 = JSON.parse(await ev(`${GR} const c = r.paged.canvas; const x = c.getContext('2d'); const z = c.width / 1080; const seen = [[80, 120, 900, 440], [60, 720, 300, 280], [500, 700, 480, 300]].map(([a, b, w, h]) => { const d = x.getImageData(a * z, b * z, w * z, h * z).data; const has = new Set(); for (let i = 0; i < d.length; i += 4 * 97) has.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return has.size; }); return JSON.stringify({ seen, says: c.getAttribute('aria-label') });`));
    check('three pictures of it, with the place on them', page1.seen.every((n) => n > 60) && page1.says.includes(`P${res.place}`), JSON.stringify(page1));
    /* two cars abreast a hand from the wall, all the way round and on both
     * sides: a panel was once nothing but the wall between them and the lens */
    const eyes = JSON.parse(await ev(`${GR} return (async () => { const P = await import('/src/game/gt/page.js'); const { wallsOf } = await import('/src/game/gt/race.js'); const C = await import('/src/maps/gtring/course.js'); const R = C.ring(); const walls = wallsOf(); const o = { d: 0 }; let n = 0; const bad = [];
      for (let i = 0; i < R.n; i += Math.floor(R.n / 40)) for (const side of [0, 1]) { const g = side ? 1 : -1; const d = g * (R.edge[side][i] - 1.4);
        const put = (e, u) => [R.x[i] - R.hz[i] * e + R.hx[i] * u, R.y[i], R.z[i] + R.hx[i] * e + R.hz[i] * u, R.hx[i], R.hz[i]];
        for (const [me, them] of [[put(d, 0), put(d - g * 5, 2)], [put(d - g * 5, 0), put(d, 2)]]) for (let k = 0; k < 3; k += 1) { const [e] = P.lensOf(r, k, me, k === 1 ? null : them); n += 1; if (!walls(e[0], e[2], o) || o.d < 0.5) bad.push([i, side, k, o.d.toFixed(1)].join('/')); } }
      return JSON.stringify({ n, bad }); })();`));
    check('no lens of a page is the other side of a wall', eyes.n > 200 && eyes.bad.length === 0, `${eyes.bad.length} of ${eyes.n}: ${eyes.bad.slice(0, 8).join(' ')}`);
    await snap(page, 'gt-manga');
    await ev("[...document.querySelectorAll('.rp button')].at(-1).click(); return 1;");
    check('and Back is the results, with their film going on', await until(`${GR} return !r.paged && !document.querySelector('.rp') && Boolean(document.querySelector('.gt-res')) && r.reel.rate > 0;`, 5000));
    /* the times online */
    const text = (q) => ev(`const e = document.querySelector('${q}'); return e ? e.textContent : '';`);
    await until("return document.querySelectorAll('.ride-b-rows div').length === 3", 10000);
    const asked = await ev("return window.__rideAsked.at(-1) || ''");
    check('the world\'s laps are asked for, by the help this one had', /hill=gtring/.test(asked) && /mode=assist/.test(asked), asked);
    const offer = await text('.ride-b-post');
    const least = await ev("return Math.min(...['shiden', 'tengu', 'raiko', 'okami'].map((c) => JSON.parse(localStorage.getItem('webfpv.gt.best.v1.' + c) || '{\"t\":999}').t))");
    check('and the best of the player\'s laps is offered', offer.includes((least % 60).toFixed(3)) || offer.includes(`${Math.floor(least / 60)}:${(least % 60).toFixed(3).padStart(6, '0')}`), `${offer}, ${least}`);
    await ev("document.querySelector('.ride-b-post').click(); return 1;");
    await until("return !document.querySelector('.name-dialog').hidden", 5000);
    for (const k of ['r', 'g']) {
      await press(page, `Key${k.toUpperCase()}`, k, k.toUpperCase().charCodeAt(0));
    }
    check('a name with an r and a g in it is only a name', await ev(`${GR} return r.state === 'done' && Boolean(document.querySelector('.gt-res'));`));
    await ev("const i = document.querySelector('.name-dialog input'); i.value = 'Ring Girl'; i.dispatchEvent(new Event('input')); return 1;");
    await page.tap('Enter');
    check('then the lap goes up', await until(`const s = window.__rideSent[0]; return Boolean(s && s.hill === 'gtring' && s.mode === 'assist' && s.ms === ${Math.round(least * 1000)} && !s.crashes);`, 8000), JSON.stringify(await ev('return window.__rideSent')));
    const ran = await ev("const { lapOn } = await import('/src/share/rideghosts.js'); const { ghostWrong } = await import('/src/share/ridetape.js'); const { ring } = await import('/src/maps/gtring/course.js'); const s = window.__rideSent[0]; const g = lapOn(s.ghost, ring().length); return [typeof s.ghost, s.ghost ? ghostWrong(s.ghost, s.ms) : '-', g ? g.path.length / 4 : 0].join();");
    check('with the lap itself beside it, for whoever is one below', /^string,,[5-9]\d\d$/.test(ran), ran);

    await press(page, 'KeyG', 'g', 71);
    check('G is the garage', await until(`${GR} return r.state === 'garage';`, 5000));
    /* a lap no car could do, off the reset there used to be */
    const drop = await ev(`${GR} const k = 'webfpv.gt.best.v1.' + r.prefs.car; const was = localStorage.getItem(k); localStorage.setItem(k, JSON.stringify({ t: 21.4, splits: [], marks: [] })); r.sheet.draw(); const said = document.querySelector('.gs.is-setup').textContent; const gone = localStorage.getItem(k) === null; localStorage.setItem(k, was); r.sheet.draw(); return { gone, said };`);
    check('a best no car could have done is dropped, and there are times to beat', drop.gone && !/21\.4/.test(drop.said) && /To beat: Bronze/.test(drop.said), JSON.stringify(drop).slice(0, 300));
    /* over the line first with something to be added */
    const pen = await ev(`${GR} r.start(false); r.player.place = 1; r.player.penalty = 5; r.over({ car: r.player, time: 100 }); const t = [document.querySelector('.gt-call').textContent, document.querySelector('.gt-note').textContent]; r.player.penalty = 0; r.over({ car: r.player, time: 100 }); t.push(document.querySelector('.gt-call').textContent); r.garage(); return t;`);
    check('nobody has won with a penalty still to add', pen[0] === 'Finish!' && /^5 seconds to add/.test(pen[1]) && pen[2] === 'You win!', pen.join(' / '));
    check('which says the best lap in this car', await ev(`${GR} const b = JSON.parse(localStorage.getItem('webfpv.gt.best.v1.' + r.prefs.car)); return document.querySelector('.gs.is-setup').textContent.includes(b.t.toFixed(3).slice(-3));`));
    /* the arrow for a car alongside: for one that is not in the picture, on the
     * side it is on, and not over one that is */
    const arrows = JSON.parse(await ev(`${GR} r.start(false); r.lesson = null; const f = r.frame; r.frame = () => {}; const c = r.player; const q = r.race.cars.find((e) => e !== c); const cam = r.prefs.cam; const out = [];
      for (const [view, ahead] of [['cockpit', 4], ['cockpit', 1.6], ['cockpit', 0], ['cockpit', -4], ['chase', 1], ['chase', -4]]) for (const side of [2.6, -2.6]) {
        r.prefs.cam = view; for (const e of r.race.cars) if (e !== c && e !== q) r.race.placeCar(e, c.s + 200 + e.slot * 12, 0, 0);
        r.race.placeCar(c, 400, 0, 30); r.race.placeCar(q, 400 + ahead, side, 30); r.slowAt = 0; r.paint(16, performance.now(), false); out.push([view, ahead, side, r.hud.sideL.classList.contains('on'), r.hud.sideR.classList.contains('on')]);
      } r.prefs.cam = cam; r.frame = f; return JSON.stringify(out);`));
    check('an arrow for a car alongside, unless it is there to be seen', arrows.every(([view, ahead, side, l, rr]) => (view === 'cockpit' ? ahead < 1 : ahead < -3) ? (side < 0 ? l && !rr : rr && !l) : !l && !rr), JSON.stringify(arrows));
    /* what a race car's driver sets with the car moving, and only of a race car */
    const set = await ev(`${GR} const was = [r.prefs.help, JSON.stringify(r.prefs.sets)]; r.start(false); r.lesson = null; const m = r.player.model; const own = m.spec.bias; const out = [];
      /* (what is turned is on the car by itself: this used to put it there) */
      const look = () => { out.push([Math.round((m.bias - own) * 100), Math.round(m.aids.tc * 100), document.querySelector('.gt-note').textContent]); };
      r.prefs.sets = {}; r.prefs.help = 3; r.helpWith(m); look(); r.does('Digit3'); r.does('Digit3'); look(); r.does('Digit2'); look(); for (let i = 0; i < 12; i += 1) r.does('Digit1'); look();
      const p = r.pauseValues(); r.toggleSet('abs'); out.push([m.aids.abs, p['ride-abs'], r.pauseValues()['ride-abs']]); r.toggleSet('abs'); r.toggleSet('tc'); out.push([m.aids.abs > 0, m.aids.tc > 0]);
      const two = out.splice(4); r.prefs.help = 1; r.helpWith(m); look(); r.does('Digit4'); look(); out.push(two); r.prefs.help = was[0]; r.prefs.sets = JSON.parse(was[1]); r.save(); r.garage(); return out;`);
    check('traction control and brake balance are set from the wheel, on the car itself', set[0][0] === 0 && set[0][1] === 55 && set[1][0] === -2 && /^Brake balance: \d\d% front$/.test(set[1][2]) && set[2][1] === 66 && set[3][1] === 0 && /Off$/.test(set[3][2]), JSON.stringify(set));
    check('and ABS and traction control from the pause', JSON.stringify(set[6]) === '[[0,"On","Off"],[true,true]]', JSON.stringify(set[6]));
    check('and with help on the car is its own again, and says why', set[4][0] === 0 && set[4][1] === 100 && set[5][0] === 0 && /Race car only/.test(set[5][2]), JSON.stringify(set.slice(4, 6)));
    /* a wheel at speed is drawn with its spokes run together: another shape, and
     * nothing more to draw, no new program and no more triangles */
    const spun = await ev(`${GR} const d = r.cars.bikes[r.player.k].car; const kit = d.pose.slice(); const w = d.wheels; const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
      const at = (v) => { const p = kit.slice(); p[21] = v; d.put(p); return w.geometry; };
      const still = at(0); const out = { same: at(16) === still, fast: at(60) !== still, holds: at(16) !== still, back: at(10) === still };
      const quick = at(60); out.tris = [tris(still), tris(quick)]; out.like = [still, quick].map((g) => Object.keys(g.attributes).sort().join()); out.kb = Object.values(quick.attributes).reduce((n, a) => n + a.array.byteLength, 0) / 1024;
      d.thrown(kit); out.over = w.geometry === still; d.put(kit); return out;`);
    check('a wheel at speed is a blur, and one at a walk or on its roof is not', spun.same && spun.fast && spun.holds && spun.back && spun.over, JSON.stringify(spun));
    check('and it costs no more than the wheel it stands in for', spun.tris[1] <= spun.tris[0] && spun.like[0] === spun.like[1], JSON.stringify(spun));
    /* what was turned is on the dash as well, and a gap that is closing is told of */
    const dashed = await ev(`${GR} const was = r.prefs.help; const cam = r.prefs.cam; r.prefs.help = 3; r.prefs.cam = 'cockpit'; r.start(false); const out = [];
      for (let i = 0; i < 900 && !r.cockpit.says; i += 1) { r.cockpit.drawn = 0; r.frame(1000 / 60, null, false); }
      out.push(r.dashSet); r.does('Digit2'); out.push(r.dashSet); r.cockpit.drawn = 0; r.frame(1000 / 60, null, false); out.push(r.cockpit.says); r.does('Digit4'); out.push(r.dashSet); r.setTill = 0; out.push(r.dashSet);
      const R = r.race; const gaps = R.gapOf; const c = r.player; const [a, b] = R.cars.filter((q) => q !== c); const g = new Map([[a, -4], [b, 3]]); R.gapOf = (x, y) => g.get(y);
      const line = (n, ga, gb) => { c.sector = n; g.set(a, ga); g.set(b, gb); r.trends(c, a, b, 0); return r.news; };
      const sector = c.sector; const news = [line(0, -4, 3), line(1, -3.9, 2.9), line(2, -3.1, 2.9), line(0, -3.1, 1.6), line(1, -3.4, 1.9), line(1, -1, 0.9)];
      delete R.gapOf; c.sector = sector; r.prefs.help = was; r.prefs.cam = cam; r.prefs.sets = {}; r.save(); r.garage(); return { out, news, names: [a.name, b.name], same: R.gapOf === gaps };`);
    check('what is turned comes up on the dash, and goes again', dashed.out[0] === null && dashed.out[1][0] === 'TC' && /TC,\d/.test(dashed.out[2]) && dashed.out[3][0] === 'BB' && /^\d\d$/.test(dashed.out[3][1]) && dashed.out[4] === null, JSON.stringify(dashed.out));
    check('a gap that is closing is told of, and one that is not is let be', dashed.news.join('|') === ['', '', `Catching ${dashed.names[0]}: 3.1 s to go`, `${dashed.names[1]} is catching you: 1.6 s behind`, '', ''].join('|'), JSON.stringify(dashed.news));
    /* A race called before it was over, as a room's is when everybody else is
     * home: with the car stood still, which once stopped the game on every
     * frame of the film, and with next to nothing driven. The film goes, the
     * page is drawn and put away, and the game is there after it. */
    for (const [how, secs] of [['with the car stood still', 9], ['a second after the lights', 1]]) {
      await ev(`${GR} r.start(false); r.lesson = null; const I = { steer: 0, throttle: 0, brake: 1, hand: 0 }; for (let i = 0; i < 1800 && !(r.race.phase === 'race' && r.race.clock > ${secs}); i += 1) { r.race.step(1 / 60, I); r.heed(); r.log.put((r.race.clock + 2.5) * 1000, null); } return 1;`);
      await sleep(900);
      const stood = await ev(`${GR} const s = r.still; r.finish(); return { s: Boolean(s), v: r.player.speed };`);
      const goes = async () => {
        const at = () => ev(`${GR} return r && r.reel ? r.reel.t : -1;`);
        const was = await at();
        await sleep(700);
        const is = await at();
        return was >= 0 && is >= 0 && is !== was;
      };
      const film = await goes();
      await ev("document.querySelector('.gt-res .gt-page').click(); return 1;");
      const drawn = await until(`${GR} return Boolean(r && r.paged && r.paged.ready);`, 20000);
      const saved = await ev("const go = HTMLAnchorElement.prototype.click; let n = 0; HTMLAnchorElement.prototype.click = function click() { n += this.download ? 1 : 0; }; const b = document.querySelector('.rp button'); b.click(); await new Promise((d) => setTimeout(d, 1500)); HTMLAnchorElement.prototype.click = go; return [b.textContent, n].join(' ');");
      await ev("[...document.querySelectorAll('.rp button')].at(-1).click(); return 1;");
      const back = await until(`${GR} return !r.paged && !document.querySelector('.rp') && Boolean(document.querySelector('.gt-res'));`, 5000) && await goes();
      check(`a race called ${how} has its film, its page and the game after them`, (secs < 5 || stood.s) && film && drawn && back && pageErrors(page).length === 0, JSON.stringify({ ...stood, film, drawn, saved, back, errs: pageErrors(page).slice(0, 1) }));
    }
    await press(page, 'KeyG', 'g', 71);
    await until(`${GR} return r.state === 'garage';`, 5000);
    await row('ride-stop');
    check('Film it is out of the car', await until('return window.__ride() === null && !document.body.classList.contains("is-riding") && !document.body.classList.contains("is-gt")', 5000));
    /* twenty friends and twelve bodies, the far ones there first */
    const crowd = await ev(`const D = window.__downhill(); const cam = D.hours.map.post.camera.position; const C = D.course; let at = 0; for (let i = 0, b = 1e9; i < C.n; i += 1) { const d = Math.hypot(C.x[i] - cam.x, C.z[i] - cam.z); if (d < b) { b = d; at = i; } }
      const now = performance.now(); let out = []; for (let turn = 0; turn < 4; turn += 1) { out = []; for (let q = 19; q >= 0; q -= 1) { const i = (at + Math.round((8 + q * 14) / C.step)) % C.n; const yaw = Math.atan2(-C.hz[i], C.hx[i]); const pose = { ride: 0x20, spinning: false, resets: 0, px: C.x[i], py: C.y[i], pz: C.z[i], qx: 0, qy: Math.sin(yaw / 2), qz: 0, qw: Math.cos(yaw / 2) }; const drawn = D.guest(700 + q, pose, 'Friend ' + q, now + turn * 50, 0); out.push([Math.hypot(C.x[i] - cam.x, C.z[i] - cam.z), drawn]); } }
      const near = out.filter((o) => o[1]).map((o) => o[0]); const far = out.filter((o) => !o[1]).map((o) => o[0]); return { near: near.length, far: far.length, worst: Math.max(...near), best: Math.min(...far) };`);
    check('more friends than cars: the nearest are drawn, and the rest have no name in the air', crowd.near >= 8 && crowd.far > 0 && crowd.near + crowd.far === 20 && crowd.worst < crowd.best + 16, JSON.stringify(crowd));
    check('and the page of the car has gone with it', await ev("return !document.querySelector('.gt') && window.__ui.screen === 'flight'"));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    const back = await ev("return window.__ui.items().map((i) => i.label).join(', ')");
    check('the pause has the way back in', /Race it yourself/.test(back), back);
    await ev("window.__ui.act('ride-start'); return 1;");
    check('which is the garage again', await until(`${GR} return Boolean(r && r.state === 'garage');`, 10000));
    await ev("window.__ui.act('pause'); window.__ui.act('title'); return 1;");
    check('Quit to title is out of the car', await until("return window.__ride() === null && window.__ui.screen === 'title'", 20000));
    const words = await ev("window.__ui.act('gate-games'); await new Promise((d) => setTimeout(d, 900)); const e = document.querySelector('.gate-card-mg-gtring'); return e ? e.textContent : '';");
    check('and the card says the best lap', /lap 1:0\d\.\d/.test(words), words.slice(0, 160));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* What is seen while nobody is driving: the car from the front under the first
 * lights, and round to the front of it after the flag; and what the results
 * offer next. */
async function sceneGtShots() {
  console.log('gtshots: the grid, the flag and what to race next');
  const { page, ev, until } = await garaged({ width: 1280, height: 720 });
  /* how far in front of the car the lens is, m, and whether its own drawn
   * outside is there; the page's own frames stopped, so a step is a step */
  const see = () => ev(`${GR} const p = r.cars.bikes[r.me].pose; const [x, , z] = r.cam; return { ahead: Math.round(((x - p[0]) * p[3] + (z - p[2]) * p[4]) * 100) / 100, far: Math.round(Math.hypot(x - p[0], z - p[2]) * 100) / 100, t: r.t, state: r.state, phase: r.race && r.race.phase, shell: r.cars.bikes[r.me].car.shell.visible, dash: getComputedStyle(document.querySelector('.gt-dash')).visibility };`);
  const run = (n) => ev(`${GR} for (let i = 0; i < ${n}; i += 1) window.__go(1000 / 60, null, false); return 1;`);
  try {
    /* the pause can be up in the garage, before there is a race, and what it
     * has to say of who is beside you is pressed there too: it stopped on the
     * race there was not */
    const early = await ev(`${GR} const was = r.prefs.ghost; const all = []; try { for (let i = 0; i < 4; i += 1) { r.toggleGhost(); all.push(r.prefs.ghost); } } catch (e) { return e.message; } r.prefs.ghost = was; r.save(); return r.race ? 'a race' : [...new Set(all)].sort().join(' ');`);
    check('who is beside you can be picked in the garage', early === '0 1 2', early);
    /* the car in the garage is not behind the plan of the track, in the wide
     * windows of a rig either: the ends of its wing, as the lens has them, all
     * the way through its sway */
    const clear = [];
    let hidden = 0;
    for (const [w, h] of [[1280, 720], [1366, 768], [1280, 800], [1720, 720], [2580, 1080], [1900, 900]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await sleep(400);
      const q = await ev(`${GR} const b = document.querySelector('.gt-plan').getBoundingClientRect(); const p = r.cars.bikes[r.me].pose; for (let i = 0; i < 90; i += 1) r.frame(1000 / 30, null, false); const was = r.spinAt; let worst = 1e9;
        const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const unit = (v) => v.map((e) => e / Math.hypot(...v)); const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
        for (let k = 0; k < 24; k += 1) {
          r.spinAt = (k / 24) * (2 * Math.PI) / 0.16; for (let i = 0; i < 2; i += 1) r.frame(0.001, null, false);
          const c = r.cam; const f = unit([c[3] - c[0], c[4] - c[1], c[5] - c[2]]); const side = unit(cross(f, [0, 1, 0])); const up = cross(side, f);
          const half = Math.tan((r.fov * Math.PI) / 360); const wide = half * innerWidth / innerHeight; const turn = Math.atan(wide * r.shift);
          const F = f.map((e, i) => e * Math.cos(turn) - side[i] * Math.sin(turn)); const S = side.map((e, i) => e * Math.cos(turn) + f[i] * Math.sin(turn));
          for (const o of [-0.95, 0.95]) {
            const d = [p[0] - p[3] * 2.2 - p[4] * o - c[0], p[1] + 1.2 - c[1], p[2] - p[4] * 2.2 + p[3] * o - c[2]]; const z = dot(d, F);
            const x = innerWidth * (0.5 + dot(d, S) / z / wide / 2); const y = innerHeight * (0.5 - dot(d, up) / z / half / 2);
            if (x > b.left && x < b.right) worst = Math.min(worst, y - b.bottom);
          }
        } r.spinAt = was; return Math.round(worst);`);
      clear.push(`${w} by ${h}: ${q} px`);
      hidden += q < 0 ? 1 : 0;
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(400);
    check('the car in the garage has its wing clear of the plan of the track', hidden === 0, clear.join(', '));
    /* and on keys in a window half a screen wide nothing that is said lies on
     * anything: the lamps were on the clock, and the first tip one word a line */
    await ev(`${GR} r.lesson = null; r.start(false); r.lesson = null; r.frame(16, null, false); r.__hold = r.frame; r.frame = () => {}; return 1;`);
    for (const [w, h] of [[500, 850], [683, 650], [800, 600], [1000, 620], [1280, 720], [1920, 1080], [960, 540], [853, 480], [1093, 614], [1536, 730], [3440, 1440], [3840, 2160]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await until(`return innerWidth === ${w};`, 5000);
      await sleep(250);
      const lies = await ev(GT_LIES);
      const tall = await ev(`${GR} const t = r.hud.tip; const was = t.hidden; t.hidden = false; t.textContent = 'W to go, S to brake, A and D to steer.'; const n = t.getBoundingClientRect().height / (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-k')) || 1); t.hidden = was; return n;`);
      check(`nothing said on the road lies on anything on keys at ${w} by ${h}`, lies === '' && tall < 90, `${lies} ${Math.round(tall)}`);
    }
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(400);
    await ev(`${GR} delete r.frame; if (r.frame !== r.__hold) r.frame = r.__hold; r.garage(); return 1;`);
    await sleep(400);
    await ev(`${GR} const f = r.frame.bind(r); window.__go = f; r.frame = () => {}; r.prefs.cam = 'cockpit'; r.prefs.laps = 1; r.prefs.level = 1; r.prefs.next = -1; r.prefs.match = false; r.lesson = null; r.start(false); return 1;`);
    await run(12);
    const grid = await see();
    check('a race begins with the car from the front', grid.ahead > 3 && grid.shell && grid.dash === 'hidden' && grid.phase === 'grid', JSON.stringify(grid));
    const plate = "const v = (e) => !e.hidden && getComputedStyle(e).visibility === 'visible'; return [v(r.hud.plate), v(r.hud.tip), r.hud.plate.textContent].join('|');";
    const named = [await ev(`${GR} ${plate}`)];
    await run(125);
    const seat = await see();
    named.push(await ev(`${GR} ${plate}`));
    check('the race is named over that, and what to press is said from the seat', /^true\|false\|Ryusei Ring\d laps?[A-Z]\w+Assisted$/.test(named[0]) && /^false\|true/.test(named[1]), named.join(' '));
    check('and the seat is the driver\'s well before the lights are out', seat.ahead < 1 && seat.far < 1.5 && seat.phase === 'grid' && seat.t < 2.4 && seat.dash === 'visible', JSON.stringify(seat));
    await run(260);
    /* a race that is over a hundred metres on */
    const over = await ev(`${RIDES} ${DRIVE} ${GR} const f = r.frame; r.frame = window.__go; r.laps = 1; r.race.laps = 1; window.__stopAt = (g) => g.flagAt > 0; await window.__lapAt(200, 0.93); window.__stopAt = null; r.frame = f; return { flag: r.flagAt, end: r.endAt, home: r.home };`);
    /* what twelve cars left on it, laid on the road and not on their own planes
     * (each asked for afresh, as the cars do: they lie all round the lap, and
     * one that looks near the last of them is soon on another road) */
    const laid = await ev(`${GR} const { tyreGround } = await import('/src/maps/gtring/ground.js'); const { sPos, sDark, sAll, sMesh } = r.fx.fx; const ask = tyreGround(); const o = {}; let n = 0; let under = 0; let high = 0;
      for (let i = 0; sMesh && i < sAll * 4; i += 1) { if (sDark.array[i] < 0.02) continue; const [x, y, z] = sPos.array.subarray(i * 3, i * 3 + 3); if (ask.forget) ask.forget(y); ask(x, z, o); n += 1; under += y < o.y ? 1 : 0; high += y > o.y + 0.06 ? 1 : 0; } return { n, under, high, sets: Boolean(sMesh) };`);
    check('the lines and the ruts of a race lie on the road, not under it', !laid.sets || (laid.n > 200 && laid.under < laid.n * 0.005 && laid.high < laid.n * 0.02), JSON.stringify(laid));
    check('over the line', over.flag > 0 && over.end > over.flag + 3 && over.home === true, JSON.stringify(over));
    await run(20);
    const still = await see();
    const word = "const h = r.hud; const d = r.player; return { word: h.call.textContent, band: Boolean(h.band && h.band.isConnected), off: h.band ? h.band.classList.contains('is-off') : null, under: h.band ? Boolean(h.band.compareDocumentPosition(h.race) & 4) : false, paper: Boolean(h.paper), place: d.place, first: d.place <= 3 && !d.penalty };";
    const flags = [await ev(`${GR} ${word}`)];
    /* the button a pad chooses with is the hand brake on the road */
    const pad = await ev(`${GR} const was = r.endAt; const read = r.hands.read; const left = []; const on = (v) => { r.hands.read = function pads(...q) { return Object.assign(read.apply(this, q), { hand: v }); }; window.__go(1000 / 60, null, false); left.push(Math.round(r.endAt - r.t)); };
      on(1); r.endAt = r.t + 60; on(1); on(0); on(1); r.hands.read = read; r.endAt = was; return left.slice(1);`);
    check('a pad\'s own button brings the results, when it goes down and not while it is held', pad[0] === 60 && pad[1] === 60 && pad[2] < 2, pad.join());
    await run(90);
    /* (the words are looked at ten times a second, by the clock on the wall) */
    await new Promise((ok) => setTimeout(ok, 150));
    await run(1);
    flags.push(await ev(`${GR} ${word}`));
    await run(120);
    flags.push(await ev(`${GR} ${word}`));
    const round = await see();
    check('the lens stays a moment and then goes round to the front of it', still.ahead < 1 && round.ahead > 3 && round.shell && round.state === 'race' && round.dash === 'hidden', `${JSON.stringify(still)} ${JSON.stringify(round)}`);
    await snap(page, 'gt-flag');
    /* and with somebody beside the car the lens goes in at nobody's door */
    const beside = await ev(`${GR} const was = r.endAt; const c = r.player; const q = r.race.cars.find((k) => k.bot && k !== c); const out = [];
      for (const side of [-3.1, 3.1, -5.2, 5.2]) { r.endAt = r.t + 60; r.roundBy = side > 0 ? -1 : 1; r.overs = 0; r.flagAt = r.t - 0.4; let least = 9; let top = 0;
        const v = c.speed; for (let i = 0; i < 230; i += 1) { r.race.placeCar(q, c.s + 0.6 - i * 0.012, c.d + side, Math.max(5, c.speed)); window.__go(1000 / 60, null, false);
          const b = r.cars.bikes[q.k].pose; const x = r.cam[0] - b[0]; const z = r.cam[2] - b[2]; const on = Math.abs(x * b[3] + z * b[4]); const off = Math.abs(z * b[3] - x * b[4]); const up = r.cam[1] - b[1];
          least = Math.min(least, Math.hypot(Math.max(0, on - 2.4), Math.max(0, off - 1.05), Math.max(0, up - 1.3))); top = Math.max(top, r.cam[1] - c.y); }
        out.push(+least.toFixed(2), +top.toFixed(1), Math.round(v)); }
      /* and left to itself it goes round by the side with nobody on it */
      const i = r.R.startS / r.R.step + 60 | 0; const went = [];
      for (const side of [-4, 4]) { r.race.placeCar(c, i * r.R.step, 0, 30); r.race.placeCar(q, i * r.R.step, side, 30); for (const o of r.race.cars) if (o !== c && o !== q) r.race.placeCar(o, i * r.R.step + 400, 0, 30); r.race.lapOf(c, 0); r.race.lapOf(q, 0); went.push(r.clearSide ? r.clearSide() : 9); }
      r.endAt = was + (r.t - r.flagAt); return [...out, went.join()];`);
    check('round a car with another beside it, on either side, the lens is never in that one', [0, 3, 6, 9].every((k) => beside[k] > 0.25), beside.join(' '));
    check('and it goes round by the empty side if there is the road for it', beside[12] === '-1,1', beside[12]);
    await ev(`${GR} r.endAt = r.t + 60; r.prefs.next = -1; r.suggest = () => { r.prefs.next = 3; }; const w = r.race; const home = w.runHome.bind(w); w.runHome = () => { const l = home().filter((q) => q !== r.player); l.splice(1, 0, r.player); r.player.place = 2; return l; }; r.key('Enter'); return 1;`);
    await run(4);
    check('and the band is not over the results', await ev(`${GR} return !r.hud.band && !document.querySelector('.gt-band, .gt-paper');`));
    const res = await ev(`${GR} const b = document.querySelector('.gt-res .gs-next'); return { state: r.state, said: b ? b.textContent : '', in: b ? b.getBoundingClientRect().right <= document.querySelector('.gt-res').getBoundingClientRect().right : false, lit: (document.querySelector('.gt-res .is-pick') || {}).textContent, call: document.querySelector('.gt-call').classList.contains('on') };`);
    check('the flag is out over the road, with the place on it and paper in the air for one of the first three', flags[0].band && flags[0].under && !flags[0].off && /^(Finish!|You win!|Photo finish!)$/.test(flags[0].word) && flags.every((q) => q.paper === q.first) && (flags[0].word === 'You win!' || flags[1].word === `P${flags[1].place}` || (flags[1].place === 1 && flags[1].word === 'You win!')) && flags[2].off, JSON.stringify(flags));
    check('a press is the results there and then, with nothing left on the road', res.state === 'done' && !res.call, JSON.stringify(res));
    check('and quicker rivals are offered, by name, with Race again still under the finger', res.said === 'Quicker rivalsState' && res.in && /^Race again/.test(res.lit), JSON.stringify(res));
    await snap(page, 'gt-next');
    /* all twelve above the buttons, with the offer up there too, whatever the
     * window: the last of them was under Post, on a common screen too */
    /* (the row with Post in it is a file of its own, and comes when it comes) */
    check('the row to post it from is there', await until("return Boolean(document.querySelector('.gt-res .ride-b-foot'));", 30000));
    const hid = [];
    for (const [w, h] of [[1280, 720], [1366, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await sleep(350);
      const q = await ev("const p = document.querySelector('.gt-res'); const l = p.querySelectorAll('.gt-table div'); return { n: l.length, over: p.scrollHeight - p.clientHeight, under: Math.round(l[l.length - 1].getBoundingClientRect().bottom - p.querySelector('.ride-b-foot').getBoundingClientRect().top) };");
      if (q.n !== 12 || q.over > 2 || q.under > 6) hid.push(`${w} by ${h}: ${JSON.stringify(q)}`);
    }
    check('and all twelve are above the buttons in every window', hid.length === 0, hid.join(', '));
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(350);
    await ev("document.querySelector('.gt-res .gs-next').click(); return 1;");
    await run(6);
    const on = await see();
    check('which is a race against them, straight from the wheel', await ev(`${GR} return r.level === 3 && r.prefs.level === 3 && r.race.phase === 'grid';`) && on.ahead < 1, JSON.stringify(on));
    /* a best lap says by how much, and what is counted from it waits */
    const gap = await ev(`${GR} r.race.phase = 'race'; r.best = { t: 90, splits: [30, 60], by: [1, 2] }; r.lapGhost = []; r.marks = [1, 2]; r.player.lap = 2; r.player.lapStart = r.race.clock; r.hud.deltaMs = 0; r.race.events.push({ kind: 'lap', car: r.player, n: 1, time: 85, ok: true, splits: [28, 56] }); const out = []; for (let i = 0; i < 40; i += 1) { window.__go(1000 / 60, null, false); if (i % 13 === 12) { await new Promise((q) => setTimeout(q, 260)); out.push(document.querySelector('.gt-delta').textContent); } } return out;`);
    check('the gap to the last best stays to be read', gap.length === 3 && gap.every((q) => /5\.00/.test(q)), gap.join(' '));
    /* a word about steering is for the road, not for the sand by a wall */
    const word2 = await ev(`${GR} const m = r.player.model; const R = r.R; const n = (r.player.at.i + 40) % R.n; const tell = r.hud.tell; const said = []; r.hud.tell = (t) => said.push(t); r.driving = true; r.race.phase = 'race'; Object.defineProperty(r.wheel, 'alone', { configurable: true, get: () => 1, set: () => {} });
      const at = (d, v) => { r.steerSaid = true; m.reset({ x: R.x[n] - R.hz[n] * d, z: R.z[n] + R.hx[n] * d, hx: R.hx[n], hz: R.hz[n], speed: v }); window.__go(1000 / 60, null, false); r.steerSaid = false; said.length = 0; for (let i = 0; i < 2; i += 1) window.__go(1000 / 60, null, false); return said.some((q) => /Steer into/.test(q)); };
      const out = [at(0, 30), at(R.half[n] + 4, 30), at(0, 4)]; const was = r.lesson; const L = { said: true, now: null, over: false, quiet: 9, look: () => false }; r.lesson = L; out.push(at(0, 30)); L.said = false; out.push(at(0, 30), L.quiet === 0); r.lesson = was; r.hud.tell = tell; delete r.wheel.alone; r.wheel.alone = 0; return out;`);
    check('to steer into the bends is said to a car on the road and going, not to one in the sand', word2.slice(0, 3).join() === 'true,false,false', word2.join());
    check('and not under the lesson card that says it too: it waits for that to go, and the card for it', word2.slice(3).join() === 'false,true,true', word2.join());
    for (const [next, level, place, said] of [[1, 3, 9, 'Slower rivalsClub'], [1, 3, 4, ''], [4, 3, 3, 'Quicker rivalsNational'], [4, 3, 10, ''], [3, 3, 1, ''], [-1, 3, 1, '']]) {
      const b = await ev(`${GR} r.prefs.next = ${next}; r.level = ${level}; r.result = { place: ${place}, list: { length: 12 } }; const n = r.nearer(); return n ? n[0] + n[1] : '';`);
      check(`${place} of 12 at ${level} that says ${next} is offered ${said || 'nobody else'}`, b === said, b);
    }
    /* and Match me goes with them by itself */
    for (const [next, place, said] of [[4, 2, 'Race quicker rivals/Same rivalsRegional/4'], [1, 11, 'Race slower rivals/Same rivalsRegional/1'], [4, 9, 'Race again//2']]) {
      const b = await ev(`${GR} r.prefs.match = true; r.level = 2; r.prefs.level = 2; r.prefs.next = ${next}; r.result = { place: ${place}, list: r.race.rank().slice() }; if (r.fits()) r.prefs.level = r.prefs.next; const n = r.nearer(); r.results(); const go = document.querySelector('.gt-res .gs-go').textContent; const o = [go.replace(/R$/, ''), n ? n[0] + n[1] : '', r.prefs.level].join('/'); r.prefs.match = false; return o;`);
      check(`with Match me, ${place} of 12 that says ${next} is ${said}`, b === said, b);
      await snap(page, `gt-match${next}-${place}`);
    }
    /* Lost: dug in along a fence at a walk, which is not standing still and was
     * told nothing, and the wrong way round. With all of the help they are put
     * back; the rest are told, by what is in their hands. */
    const lost = await ev(`${GR} const read = r.hands.read.bind(r.hands); const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); const go = (n) => { for (let i = 0; i < n; i += 1) window.__go(1000 / 60, null, false); };
      const said = async () => { await wait(130); go(1); return r.hud.box.textContent; }; const out = [];
      r.hands.read = (...a) => Object.assign(read(...a), { throttle: 1, brake: 0, steer: 0, hand: 0 });
      for (const help of [0, 3]) {
        r.prefs.help = help; r.prefs.rivals = 0; r.lesson = null; r.start(true); r.laps = 9; for (let i = 0; i < 900 && r.race.phase === 'grid'; i += 1) go(1); go(300);
        const c = r.player; const m = c.model; const R = r.R; let backs = 0; const back = r.rescue; r.rescue = (own) => { backs += own ? 1 : 0; };
        /* on the road with the gas not touched it is told what to press */
        const gas = r.hands.read; r.hands.read = (...a) => Object.assign(gas(...a), { throttle: 0 }); r.race.placeCar(c, c.s, R.lineD[c.at.i], 0); r.hud.tip.hidden = true; r.tipMs = 0; r.hud.hush(); go(200); await wait(130); go(1); const go1 = r.hud.tip.hidden ? 'no tip' : r.hud.tip.textContent; await said(); const none = !r.hud.note.hidden; r.hands.read = gas; go(120); const gone = r.hud.tip.hidden;
        out.push(/to go/.test(go1) && !none && gone ? true : [go1, none, gone].join('~'));
        const crawl = async (secs, at) => { const x = m.x; const z = m.z; for (let i = 0; i < secs * 60; i += 1) { at(i); go(1); } };
        const [x, z] = [m.x, m.z]; const [hx, hz] = [m.hx, m.hz];
        /* a walk: seven metres there in five seconds, and shaken as it goes */
        await crawl(4, (i) => m.reset({ x: x + (hx * i * 1.3) / 60, z: z + (hz * i * 1.3) / 60, hx, hz, speed: i % 3 ? 1 : 2.4 }));
        const dug = /Back on the track/.test(await said()); const early = backs;
        await crawl(2, (i) => m.reset({ x: x + (hx * (240 + i) * 1.3) / 60, z: z + (hz * (240 + i) * 1.3) / 60, hx, hz, speed: 1 })); const dugBack = backs; backs = 0;
        await crawl(0.2, () => m.reset({ x, z, hx, hz, speed: 20 }));
        const k = c.at.i; const wrong = [];
        for (let i = 0; i < 60 * 9.5; i += 1) { c.wrong = i / 60; m.reset({ x, z, hx: -R.hx[k], hz: -R.hz[k], speed: 12 }); go(1); if (i === 120) { wrong.push(/Wrong way/.test(await said())); } if (i === 60 * 8) { wrong.push(/Back on the track/.test(await said())); } }
        out.push([help, dug, early, dugBack, ...wrong, backs].join()); r.rescue = back;
      }
      r.hands.read = read; return out;`);
    check('dug in or the wrong way round, all of the help puts them back', /^0,true,0,1,true,true,[1-9]/.test(lost[1]), lost[1]);
    check('and with less of it they are told how', /^3,true,0,0,true,true,0/.test(lost[3]), lost[3]);
    const words = await ev(`${GR} const H = r.hud; const c = r.player; const m = c.model; const R = r.R; const out = {};
      const go = (n) => { for (let i = 0; i < n; i += 1) window.__go(1000 / 60, null, false); };
      r.rescued = -99; r.rescue(); go(2); out.back = !H.note.hidden && H.note.textContent;
      H.tip.textContent = 'W to go'; H.tip.hidden = false; H.tell('Wrong way', 400, true); out.under = getComputedStyle(H.tip).visibility; H.tell('Ghost on', 1); go(4); out.over = getComputedStyle(H.tip).visibility; H.tip.hidden = true;
      const read = r.hands.read; r.hands.read = (...a) => Object.assign(read.apply(r.hands, a), { throttle: 0, brake: 1, steer: 0, hand: 0, clutch: 0, shift: 0 });
      const k = c.at.i; m.reset({ x: R.x[k], z: R.z[k], hx: R.hx[k], hz: R.hz[k], speed: 0 }); r.backing = 0; const { manual } = r.prefs; const was = r.driving; r.driving = true; r.prefs.manual = false; for (let i = 0; i < 240 && m.gear >= 0; i += 1) go(1); H.tick(5000); r.backing = 0; await new Promise((ok) => setTimeout(ok, 130)); go(2);
      out.gear = m.gear; out.box = H.dash.classList.contains('is-back'); out.told = !H.note.hidden && H.note.textContent; r.hands.read = (...a) => Object.assign(read.apply(r.hands, a), { throttle: 1, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0 });
      m.reset({ x: R.x[k], z: R.z[k], hx: -R.hx[k], hz: -R.hz[k], speed: 0 }); H.note.hidden = true; for (out.turned = 0; out.turned < 240 && !(c.wrong > 0.85); out.turned += 1) go(1);
      /* (what the picture shows is painted by the clock on the wall) */
      await new Promise((ok) => setTimeout(ok, 130)); go(2); out.back2 = !H.note.hidden && H.note.textContent;
      r.hands.read = read; r.prefs.manual = manual; r.driving = was; return out;`);
    /* a race car dives by half a degree: from behind it is shown as one that
     * moves on its springs, and to its own driver as it is */
    const sprung = await ev(`${GR} const { car } = r.cars.bikes[r.me]; const { POSE } = await import('/src/car/drawncar.js'); const was = car.sat; const p = new Float32Array(POSE); p[3] = 1;
      const B = car.body;
      /* (the road level under it, so that all of it is the springs') */
      const at = (sat, dive, roll) => { car.sat = sat; p[5] = dive; p[6] = roll; const a = (-(B.axleF - B.axleR) * dive) / 2; const b = (roll * (car.track[0] + car.track[1])) / 2; p.set([a - b, a + b, -a - b, b - a], 8); car.put(p); return [car.lean.rotation.z, car.lean.rotation.x, (car.lean.position.y + Math.sin(car.lean.rotation.z) * B.tail) * Math.PI / 1.8].map((v) => +((v * 180) / Math.PI).toFixed(2)); };
      const out = { dive: at(false, -0.0105, 0), most: at(false, -0.2, 0.3), roll: at(false, 0, 0.013), seat: at(true, -0.0105, 0.013) }; car.sat = was; return out;`);
    check('its springs are seen from outside, and are not a boat\'s', sprung.dive[0] < -1.1 && sprung.dive[0] > -1.9 && sprung.roll[1] > 1.2 && sprung.most[0] > -2.2 && sprung.most[1] < 2.8 && Math.abs(sprung.seat[0] + 0.78) < 0.03, JSON.stringify(sprung));
    check('on the brakes its tail comes up off its wheels, by what can be seen from behind it', sprung.dive[2] > 5 && sprung.dive[2] < 12 && Math.abs(sprung.seat[2]) < 4, `${sprung.dive[2]} cm, ${sprung.seat[2]} from the seat`);
    check('turned round and driven off, it says so before it is at speed', words.turned < 130 && words.back2 === 'Wrong way', `${(words.turned / 60).toFixed(1)} s from standing: ${words.back2}`);
    check('put back on the track, it says so', words.back === 'Back on the track', JSON.stringify(words));
    check('what to press is put aside while something is the matter', words.under === 'hidden' && words.over === 'visible');
    check('and reverse is a gear in a box of its own, and said', words.gear < 0 && words.box === true && words.told === 'Reverse gear');
    /* two wheels on the grass: the dust is off those two, and what they throw
     * is the colour of the ground here */
    const wide = await ev(`${GR} const T = r.fx; const { body } = r.cars.bikes[r.me].car; const { POSE, P } = await import('/src/car/drawncar.js'); const p = new Float32Array(POSE); p[3] = 1; p[P.speed] = 28; p[P.throttle] = 1;
      const [smoke, add, lift] = [T.fx.smoke, T.fx.add, T.fx.lift]; const at = []; const bits = []; T.fx.smoke = (x, y, z) => at.push(z); T.fx.add = (x, y, z, a, b, c, d, e, f, g, h, i, j, k) => bits.push([z, j > i && j > k]);
      const W = ['tarmac', 'grass', 'kerb', 'grass'].map((kind) => ({ kind })); T.out.delete(0); T.dust.delete(0);
      for (let i = 0; i < 60; i += 1) { T.clock += 1 / 60; T.dig(0, p, body, W, 'grass', 1 / 60); }
      const all = { get: () => ({ model: { wheels: [0, 1, 2, 3].map(() => ({ kind: 'tarmac' })) } }) }; const mist = []; const { own } = T;
      for (const [wet, slot, v, film] of [[70, 2, 50], [70, 0, 50], [70, 2, 9], [70, 0, 50, 1]]) { const n = bits.length; T.wet = wet; T.mist.delete(slot); T.own = slot ? -1 : 1; p[P.vx] = v; p[P.speed] = v; const road = { ...r.cars.bikes[r.me], on: true, k: 1, x: r.cam[0], z: r.cam[2], pose: p }; for (let i = 0; i < 60; i += 1) { T.frame([road], film ? null : all, 1 / 60); } mist.push(bits.length - n); }
      T.own = own; bits.length -= mist.reduce((a, b) => a + b); T.dye(1); T.turn = 0;
      Object.assign(T.fx, { smoke, add, lift }); T.fx.clear(); return { mist, dry: !T.wet, puffs: at.length, bits: bits.length, wrong: [...at, ...bits.map((q) => q[0])].filter((z) => z < 0.4).length, green: bits.some((q) => q[1]) };`);
    check('two wheels on the grass raise dust, and the two on the road none', wide.puffs > 20 && wide.bits > 10 && wide.wrong === 0 && wide.green, JSON.stringify(wide));
    check('where it is wet a car at speed trails spray, not a slow one, and the driver\'s own in the film only; and none where it is dry', wide.mist[3] > 25 && wide.mist[0] > 25 && wide.mist[0] < 60 && wide.mist[1] === 0 && wide.mist[2] === 0 && wide.dry, wide.mist.join());
    /* the cars that are flown over wear what their race did to them, and a race
     * of one's own starts with everybody straight; and what burns is drawn with
     * the shade it is under, or not at all */
    const worn = await ev(`${GR} const C = r.cars; const mine = C.bikes.filter((b) => b.held).map((b) => b.k); const blows = () => C.bikes.reduce((n, b) => n + (b.car.dents ? b.car.dents.blows.length : 0), 0);
      C.race(true, r.me, mine); const was = blows(); C.race(false); const flown = blows(); C.race(true, r.me, mine); const back = blows();
      const b = C.bikes.find((q) => q.flecks); const f = b.flecks; const g = b.car.shade.geometry; const n = () => Math.min(g.index.count, g.drawRange.count); f.rest(); const rest = n(); const spot = { x: 0.4, z: 0.95, nx: 0, nz: -1, hard: 2 };
      f.at(250, spot, 30, 30); const lit = n(); const A = [...g.attributes.position.array]; const ok = A.every(Number.isFinite) && Math.max(...A.map(Math.abs)) < 16 && Math.min(...A.filter((v, i) => i % 3 === 2)) > -0.2; f.at(900, spot, 30, 900); const out = n();
      return { was, flown, back, rest, lit, out, ok, both: b.car.shade.material.side };`);
    check('the cars that are filmed wear the marks of their race, and nobody on a grid does', worn.was === 0 && worn.flown > 0 && worn.back === 0, JSON.stringify(worn));
    check('sparks and flames are drawn with the shade of a car, and are not there when nothing burns', worn.rest === 6 && worn.lit > 200 && worn.out === 6 && worn.ok && worn.both === 0);
    check('one that has not touched the gas is told what to press, till it does', lost[0] === true && lost[2] === true, lost.join(' '));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* The film of the race: the race that was driven, from the lenses round the
 * track, from the seat, and gone from the web when it is over. */
async function sceneGtFilm() {
  for (const steam of [false, true]) {
    console.log(`gtfilm: a race watched back, ${steam ? 'in the Steam edition' : 'on the web'}`);
    const { page, ev, until } = await garaged({ width: 960, height: 540, seed: steam ? ['window.webfpvDesktop = {};'] : [] });
    const push = (words) => ev(`const b = [...document.querySelectorAll('.gt-res button, .fs button')].find((e) => e.textContent === ${JSON.stringify(words)} && e.offsetParent); if (b) b.click(); return Boolean(b);`);
    try {
      await ev(`${GR} r.prefs.lapsOn.gtring = 1; r.prefs.rivals = 1; r.prefs.level = 0; r.prefs.help = 0; r.start(false); r.laps = 1; r.race.laps = 1; window.__seen = []; let n = 0; window.__stopAt = (q) => { n += 1; if (n % 211 === 0 && q.race.phase === 'race' && !q.player.done) { const c = q.player.model; window.__seen.push([(q.race.clock + 2.5) * 1000, c.x, c.y, c.z]); } return false; }; await window.__lapAt(200, 0.93); return 1;`);
      check('a race is run', await until(`${GR} return r.state === 'done' && window.__seen.length > 8;`, 5000));
      check('the results offer the film', await push('Watch your film'));
      check('and it is up, over everything', await until("const f = document.querySelector('.fs'); if (!f) return false; const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return Boolean(t && f.contains(t));", 5000));
      const off = await ev(`${GR} let worst = 0; const at = []; const apart = (q, ms) => { r.screen.seek(q[0] + ms); r.frame(0, null, false); const p = r.cars.bikes[r.me].pose; return Math.hypot(p[0] - q[1], p[2] - q[3]); }; for (const q of window.__seen) { let d = apart(q, 0); if (d > 1.4) { /* put back on the track in that very frame, which the film cuts at: the frame either side has it */ d = Math.min(apart(q, 34), apart(q, -34)); } at.push(d.toFixed(2)); worst = Math.max(worst, d); } return [worst, at.join(' ')];`);
      check('it is the actual race: the car is where it was', off[0] < 1.4, `${off[0].toFixed(2)} m at worst: ${off[1]}`);
      /* one button, which says where the lens is and moves it on */
      for (const [name, view] of [['The broadcast', 1], ['Driver\'s seat', 2], ['Quad behind', 0]]) {
        const had = await push(name);
        check(`on from ${name}`, had && await until(`${GR} return r.reel.view === ${view};`, 3000));
        await sleep(300);
      }
      const saves = await ev("return { video: document.querySelectorAll('video').length, link: document.querySelectorAll('a[download]').length, save: [...document.querySelectorAll('.fs button')].some((b) => b.textContent === 'Save film'), menu: !document.querySelector('.fs').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })) };");
      check('no video and no link to one on the page, and no right click', !saves.video && !saves.link && saves.menu, JSON.stringify(saves));
      check(steam ? 'Steam has Save film' : 'the web has no Save film', saves.save === steam);
      if (!steam) {
        await ev(`${GR} r.screen.seek(r.log.ms - 200); r.screen.setPlaying(true); return 1;`);
        check('the end of it says how to keep it', await until("const e = document.querySelector('.fs-steam'); return Boolean(e && e.offsetParent && /save your films/.test(e.textContent) && /Get it on Steam/.test(e.textContent));", 20000));
        check('and it can be watched again', await push('Watch it again') && await until(`${GR} return r.reel.rate === 1 && document.querySelector('.fs-end').hidden;`, 3000));
      }
      await page.tap('Escape');
      check('Escape is back on the results, not the pause', await until(`${GR} return !r.screen && !document.querySelector('.fs') && Boolean(document.querySelector('.gt-res')) && window.__ui.screen === 'flight' && !document.body.classList.contains('is-film');`, 5000));
      await page.tap('Enter');
      check('and Enter is the race again', await until(`${GR} return r.state === 'race' && r.race.phase === 'grid' && !document.querySelector('.gt-res');`, 5000));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * A car that has been in the wall: dented, scraped and in pieces where it was
 * hit and nowhere else, whole again for the next race, and again in the film.
 * Looks only, so nothing the race goes by may move.
 */
async function sceneGtCrash() {
  for (const gfx of ['high', 'low']) {
    console.log(`gtcrash: race cars that hit things, on ${gfx}`);
    const { page, ev } = await garaged({ width: 960, height: 540, seed: [`localStorage.setItem('webfpv.settings.v3', JSON.stringify({ hasFlown: true, graphics: '${gfx}', graphicsAuto: false }));`] });
    try {
      await ev(`${GR} r.prefs.lapsOn.gtring = 1; r.prefs.rivals = 3; r.prefs.help = 0; r.start(false); r.race.laps = 1; r.laps = 1;
        window.__sum = (a) => { let h = 7; const v = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < v.length; i += 1) h = (Math.imul(h, 31) + v[i]) | 0; return h; };
        window.__car = () => r.cars.bikes[r.me].car;
        window.__other = () => r.cars.bikes.find((b) => b.car !== window.__car() && b.car.shapes === window.__car().shapes).car;
        window.__hit = (h) => window.__car().bump(h);
        window.__was = [window.__sum(window.__car().map.image.data), window.__sum(window.__other().map.image.data)];
        return 1;`);
      if (gfx === 'high') {
        /* The lens's own matrix is a frame old when it is asked, and that one
         * was another lens's: the box of them lay behind whoever drove. */
        const seen = await ev(`${GR} let sun = null; window.__mapScene().traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o; }); await new Promise((f) => setTimeout(f, 400));
          const [x, , z, ax, , az] = r.cam; const t = sun.target.position; return +(((t.x - x) * (ax - x) + (t.z - z) * (az - z)) / Math.hypot(ax - x, az - z)).toFixed(1);`);
        check('the sharp shadows are ahead of the lens', seen > 3, `${seen} m`);
      }
      const whole = await ev("const c = window.__car(); return c.shell.geometry === c.shapes.shell && Boolean(c.dents);");
      check('a car nobody has hit wears the shape they all share', whole);
      const front = await ev("const c = window.__car(); const o = window.__other(); const was = [o.shell.geometry, window.__sum(o.map.image.data)]; const gone = window.__hit({ x: 2.2, z: -0.8, nx: -0.95, nz: 0.3, hard: 9, scrape: 6 }); const a = c.shapes.shell.attributes.position.array; const b = c.shell.geometry.attributes.position.array; const parts = c.shapes.shell.userData.parts; const ix = c.shapes.shell.index.array; const off = new Set(); for (let i = parts.splitter[0]; i < parts.splitter[0] + parts.splitter[1]; i += 1) off.add(ix[i]); let far = 0; let near = 0; let back = 0; for (let i = 0; i < a.length; i += 3) { if (off.has(i / 3)) continue; const d = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); far = Math.max(far, d); if (a[i] < 0) back = Math.max(back, d); if (a[i] > 1.6 && a[i + 2] < -0.5 && a[i] - b[i] > 0.05) near += 1; } return { gone, own: c.shell.geometry !== c.shapes.shell, far, near, back, bad: b.some((v) => !Number.isFinite(v)), n: c.shell.geometry.attributes.normal.array.some((v) => !Number.isFinite(v)), other: o.shell.geometry === was[0] && window.__sum(o.map.image.data) === was[1] };");
      check('a corner put into a wall at 9 m/s goes in there', front.own && front.near > 20 && front.far > 0.12 && front.far < 0.36, JSON.stringify(front));
      check('and nowhere behind the doors, with every number a number', front.back < 0.001 && !front.bad && !front.n);
      check('its splitter came off', front.gone.includes('splitter'));
      check('the others of its make are as they were', front.other);
      check('the paint is scraped off, a patch and not the whole picture', await ev("const p = window.__car().dents.patches; const m = window.__car().map.image; return p.length > 0 && p.every((q) => q.w * q.h < m.width * m.height * 0.05) && window.__sum(m.data) !== window.__was[0];"));
      /* The scrape is sent from inside the picture, just before the car is
       * drawn. What broke off it wears the same paint, and drawn just before
       * the car it left the renderer thinking that paint was still on: the
       * whole car went black for that one picture. */
      const sent = await ev(`const T = await import('three'); const c = window.__car(); const w = new T.WebGLRenderer({ antialias: false }); w.setSize(320, 180, false);
        const s = new T.Scene(); s.add(new T.HemisphereLight(0xffffff, 0xffffff, 3)); const cam = new T.PerspectiveCamera(50, 16 / 9, 0.1, 50); const home = c.root.parent; s.add(c.root); c.root.updateMatrixWorld(true);
        const at = new T.Vector3().setFromMatrixPosition(c.lean.matrixWorld); cam.position.set(at.x - 6, at.y + 2, at.z - 1); cam.lookAt(at.x, at.y + 0.5, at.z);
        const bit = new T.Mesh(c.partOf('mirrorL').geometry, c.material); bit.position.copy(cam.position).lerp(at, 0.3); bit.position.y -= 0.8; s.add(bit);
        const order = []; bit.onBeforeRender = () => order.push('bit');
        const draw = () => { w.render(s, cam); const g = w.getContext(); const p = new Uint8Array(320 * 180 * 4); g.readPixels(0, 0, 320, 180, g.RGBA, g.UNSIGNED_BYTE, p); return p; };
        for (let i = 0; i < 20 && c.dents.post.length; i += 1) draw();
        draw(); c.bump({ x: -2.2, z: 0.2, nx: 1, nz: 0, hard: 2, scrape: 12 }); const posts = c.dents.post.length; order.length = 0;
        const hook = c.shell.onBeforeRender; c.shell.onBeforeRender = function go(...a) { order.push('car'); hook.apply(this, a); };
        const one = draw(); const left = c.dents.post.length; for (let i = 0; i < 20 && c.dents.post.length; i += 1) draw(); const two = draw();
        let lit = 0; let off = 0; for (let i = 0; i < one.length; i += 4) { const a = one[i] + one[i + 1] + one[i + 2]; const b = two[i] + two[i + 1] + two[i + 2]; if (b > 60) { lit += 1; if (Math.abs(a - b) > 90) off += 1; } }
        home.add(c.root); w.dispose(); return { posts, left, order: order.slice(0, 2).join(), lit, off };`);
      check('the picture a scrape is sent with has the car in its paint', sent.posts > 0 && sent.left === sent.posts - 1 && sent.order === 'bit,car' && sent.lit > 1500 && sent.off < sent.lit * 0.05, JSON.stringify(sent));
      /* and it goes on the paint, whatever the renderer had in its hand */
      const onto = await ev(`const T = await import('three'); const c = window.__car(); const w = new T.WebGLRenderer({ antialias: false }); w.setSize(320, 180, false); const g = w.getContext();
        while (c.dents.post.length) c.dents.send(w); c.bump({ x: -2.2, z: -0.5, nx: 1, nz: 0, hard: 2, scrape: 12 }); const posts = c.dents.post.length;
        w.initTexture(c.map); const tex = w.properties.get(c.map).__webglTexture; const up = g.texSubImage2D.bind(g); let on = 0; let off = 0;
        g.texSubImage2D = (...a) => { if (g.getParameter(g.TEXTURE_BINDING_2D) === tex) on += 1; else off += 1; return up(...a); };
        while (c.dents.post.length) { w.state.bindTexture(g.TEXTURE_2D, tex, g.TEXTURE0); w.state.activeTexture(g.TEXTURE3); c.dents.send(w); }
        const bad = g.getError(); w.dispose(); return { posts, on, off, bad };`);
      check('and every scrape goes on the paint, none beside it', onto.posts > 0 && onto.on === onto.posts * 4 && onto.off === 0 && onto.bad === 0, JSON.stringify(onto));
      const side = await ev("return [window.__hit({ x: 0.3, z: 1, nx: 0, nz: -1, hard: 4, scrape: 30 }), window.__hit({ x: -2.2, z: 0.6, nx: 1, nz: 0, hard: 5, scrape: 0 }), window.__car().dents.parts.wing, window.__hit({ x: -2.2, z: -0.4, nx: 1, nz: 0, hard: 5, scrape: 0 })];");
      check('a mirror goes with a knock on its own side', side[0].join() === 'mirrorR', JSON.stringify(side));
      check('a wing hangs after one from behind, and is gone after another', side[1].length === 0 && side[2] === 1 && side[3].join() === 'wing');
      const flies = await ev(`${GR} const c = window.__car(); const n = r.fx.loose.bits.length; r.fx.toss(c, 'wing', { vx: 30, vz: 0, w: 1, hard: 6, nx: 1, nz: 0 }); const b = r.fx.loose.bits[n]; if (!b) return { n: 0 }; const y = b.hold.position.y; let top = y; const x = b.hold.position.x; for (let i = 0; i < 480 && !b.still; i += 1) { r.fx.loose.frame(1 / 60); top = Math.max(top, b.hold.position.y); } const o = { n: 1, up: top - y, on: b.hold.position.x - x, still: b.still, share: b.hold.children[0].geometry.attributes.position === c.shapes.shell.attributes.position && b.hold.children[0].material === c.material }; for (let i = 0; i < 900; i += 1) r.fx.loose.frame(1 / 60); o.left = r.fx.loose.bits.length; return o;`);
      check(gfx === 'low' ? 'on Low nothing more is drawn for it' : 'it goes on the way the car was going, comes to rest and is cleared away', gfx === 'low' ? flies.n === 0 : flies.on > 5 && flies.still && flies.share && flies.left === 0, JSON.stringify(flies));
      if (gfx === 'high') {
        /* the car stopped dead and what came off it going on at forty: through
         * the cabin it was a black sheet over the whole picture */
        const clear = await ev(`${GR} const c = window.__car(); const p = c.pose; const L = r.fx.loose; const was = L.eye;
          const eye = [p[0] - 0.35 * p[3] + 0.35 * p[4], p[1] + 1.1, p[2] - 0.35 * p[4] - 0.35 * p[3]]; const out = [];
          for (const name of ['wing', 'mirrorL', 'mirrorR', 'splitter']) { for (const turn of [-0.5, 0, 0.5]) { L.clear(); L.eye = eye;
            const vx = 40 * (p[3] * Math.cos(turn) - p[4] * Math.sin(turn)); const vz = 40 * (p[4] * Math.cos(turn) + p[3] * Math.sin(turn));
            r.fx.toss(c, name, { vx, vz, w: 0, hard: 8, nx: -1, nz: 0 }); const b = L.bits[0]; let near = 99; let seen = 99; let inside = 0;
            for (let i = 0; i < 90 && b; i += 1) { L.frame(1 / 60); const q = b.hold.position; const d = Math.hypot(q.x - eye[0], q.y - eye[1], q.z - eye[2]); near = Math.min(near, d); if (b.hold.visible) seen = Math.min(seen, d - b.reach);
              const x = (q.x - p[0]) * p[3] + (q.z - p[2]) * p[4]; const z = (q.z - p[2]) * p[3] - (q.x - p[0]) * p[4]; if (x < c.body.nose - 0.05 && x > c.body.tail + 0.05 && Math.abs(z) < 0.9 && q.y - p[1] < 0.8 && q.y - p[1] > 0.35) inside += 1; }
            out.push([name, turn, near, seen, inside]); } }
          L.clear(); L.eye = was; return out;`);
        const worst = Math.min(...clear.map((q) => q[3]));
        check('what comes off a car goes over it or round it, not through the seat', clear.length === 12 && clear.every((q) => q[4] === 0), JSON.stringify(clear.filter((q) => q[4])));
        check('and none of it is drawn across the driver\'s eyes', worst >= 0.4, `${worst.toFixed(2)} m from the eye to the near end of one at least`);
      }
      const again = await ev("const c = window.__car(); const d = c.dents; const H = [{ x: 2, z: 1, nx: -0.7, nz: -0.7, hard: 8, scrape: 12 }, { x: 1.9, z: 0.8, nx: -1, nz: 0, hard: 6, scrape: 1 }, { x: 0, z: -1, nx: 0, nz: 1, hard: 1, scrape: 40 }]; const go = () => { c.mend(); for (const h of H) c.bump(h); return [window.__sum(c.shell.geometry.attributes.position.array), window.__sum(c.shell.geometry.attributes.normal.array), window.__sum(c.map.image.data)].join(); }; const one = go(); const two = go(); c.mend(); return { same: one === two, whole: c.shell.geometry === c.shapes.shell, paint: window.__sum(c.map.image.data) === window.__was[0], none: d.patches.length === 0 };");
      check('the same knocks are the same dents, to the bit', again.same);
      check('and mended it is as it was, paint and all', again.whole && again.paint && again.none, JSON.stringify(again));
      check('a hundred knocks go no further in than there is room, and stop scraping', await ev("const c = window.__car(); for (let i = 0; i < 100; i += 1) c.bump({ x: 2.2, z: -0.7, nx: -1, nz: 0, hard: 12, scrape: 5 }); const a = c.shapes.shell.attributes.position.array; const m = c.dents.near.moved; let far = 0; for (let i = 0; i < a.length; i += 3) far = Math.max(far, Math.hypot(m[i], m[i + 1], m[i + 2])); const n = c.dents.patches.length; c.mend(); return far < 0.341 && n <= 41;"));
      /* a real one, by the race's own hand, and then its film */
      await ev(`${GR} const I = { steer: 0, throttle: 0, brake: 0, hand: 0 }; for (let i = 0; i < 900 && r.race.phase !== 'race'; i += 1) r.race.step(1 / 60, I); const c = r.player; for (let i = 0; i < 180; i += 1) { r.race.step(1 / 60, I); r.heed(); r.log.put((r.race.clock + 2.5) * 1000, null); } const m = c.model; const R = r.R; const i = (c.at.i + 14) % R.n; const h = Math.atan2(R.hz[i], R.hx[i]) + 0.8; m.reset({ x: R.x[i], z: R.z[i], hx: Math.cos(h), hz: Math.sin(h), speed: 30 }); for (let k = 0; k < 240; k += 1) { r.race.step(1 / 60, I); r.heed(); r.log.put((r.race.clock + 2.5) * 1000, null); } window.__mine = r.knocks.all.filter((q) => q.k === r.me); window.__end = window.__sum(window.__car().shell.geometry.attributes.position.array); return 1;`);
      const real = await ev("return window.__mine.map((h) => [Math.round(h.ms), h.hard, h.x, h.z, h.nx, h.nz]);");
      check('a car driven into a wall is written down: where, how hard and which way', real.length > 0 && real[0][1] > 4 && real[0][2] > 1 && real[0][4] < 0, JSON.stringify(real[0]));
      const film = await ev(`${GR} r.startReel(); const c = window.__car(); const first = window.__mine[0].ms; r.knocks.play(first - 100); const before = c.shell.geometry === c.shapes.shell; r.knocks.play(1e9); const after = window.__sum(c.shell.geometry.attributes.position.array) === window.__end; r.knocks.play(first - 100); const back = c.shell.geometry === c.shapes.shell; return { before, after, back };`);
      check('the film has it whole before that and as bent as it was after, wound back or on', film.before && film.after && film.back, JSON.stringify(film));
      /* over: thrown on its side in the middle of the road, by the race's own
       * hand, and seen from behind and from the seat */
      await ev(`${GR} r.start(false); return 1;`);
      const over = await ev(`${GR} const { isOver, standOf } = await import('/src/car/drawncar.js'); const I = { steer: 0, throttle: 0, brake: 0, hand: 0 };
        const one = () => { r.race.step(1 / 60, I); r.heed(); r.log.put((r.race.clock + 2.5) * 1000, null); r.pose(0); r.lens(1 / 60, false); };
        for (let i = 0; i < 900 && r.race.phase !== 'race'; i += 1) r.race.step(1 / 60, I);
        for (let i = 0; i < 240; i += 1) one();
        const c = r.player; const m = c.model; const R = r.R; const i = (c.at.i + 14) % R.n; const pose = r.cars.bikes[r.me].pose;
        m.reset({ x: R.x[i], z: R.z[i], hx: R.hx[i], hz: R.hz[i], speed: 24 });
        r.prefs.cam = 'chase'; r.look.ready = false; one();
        m.y += 0.5; m.roll = 0.9; m.vRoll = 5; m.vHeave = 2.5; m.tumble.take(true);
        const from = r.race.clock; let out = 0; let low = 9; let spun = 0; let bad = false; let last = null; let roof = 0; let mid = 0;
        while (m.tumble.on && r.race.clock - from < 14) {
          one();
          const cam = r.cam; const a = Math.atan2(cam[5] - cam[2], cam[3] - cam[0]);
          if (last !== null) { let d = a - last; d -= Math.round(d / 6.2832) * 6.2832; spun = Math.max(spun, Math.abs(d) * 60); }
          last = a; bad = bad || !Array.from(cam).every(Number.isFinite) || !Array.from(pose).every(Number.isFinite);
          low = Math.min(low, cam[1] - r.dh.ground.floor(cam[0], cam[2]));
          if (isOver(pose)) { out += 1; }
          if (Math.abs(pose[6]) > 2.5) roof += 1;
          if (out === 20) { r.prefs.cam = 'cockpit'; r.look.ready = false; r.lens(1 / 60, false); const up = r.quat.toArray(); mid = 1 - 2 * (up[0] * up[0] + up[2] * up[2]); bad = bad || !up.every(Number.isFinite); r.prefs.cam = 'chase'; r.look.ready = false; }
        }
        const took = r.race.clock - from; const K = r.knocks.all.filter((q) => q.k === r.me);
        const top = r.cars.bikes[r.me].car; const A = top.shapes.shell.attributes.position.array; const B = top.shell.geometry.attributes.position.array; let dent = 0;
        if (B !== A) for (let q = 0; q < A.length; q += 3) if (A[q + 1] > 1.1 && Math.abs(A[q]) < 0.8) dent = Math.max(dent, Math.hypot(A[q] - B[q], A[q + 1] - B[q + 1], A[q + 2] - B[q + 2]));
        window.__down = [(from + 2.5) * 1000, (from + 2.5 + took) * 1000];
        return { took, out, roof, low, spun, bad, mid, dent, hits: K.map((q) => [q.hard, q.y, q.ny].map((v) => Math.round(v * 100) / 100)), free: c.free > 0, up: Math.abs(m.roll) < 0.4 && Number.isFinite(m.x), wing: top.dents.parts.wing || 0 };`);
      check('a car thrown on its side goes over and lands on its roof', over.roof > 10 && over.hits.some((h) => h[0] > 1.6 && h[1] > 1.1 && h[2] < -0.6), JSON.stringify(over));
      check('and its roof is dented, as far as its cage lets it', over.dent > 0.01 && over.dent < 0.2, String(over.dent));
      check('from behind it is watched and not spun with, from over the road', !over.bad && over.spun < 3 && over.low > 0.5, `${over.spun.toFixed(2)} rad/s, ${over.low.toFixed(2)} m up`);
      check('and the seat goes over with it', over.mid < 0.6, String(over.mid));
      check('it lies there to be seen, and then it is put back on its wheels', over.took > 2 && over.took < 11 && over.free && over.up, `${over.took.toFixed(1)} s`);
      const twice = await ev(`${GR} const { standOf } = await import('/src/car/drawncar.js'); const T = await import('three'); r.startReel(); const p = r.cars.bikes[r.me].pose; const q = new T.Quaternion(); const u = new T.Vector3(); let was = null; let most = 0; let over = 0; let bad = false; for (let ms = window.__down[0] + 120; ms < window.__down[1] - 120; ms += 4) { r.reel.t = ms; r.playReel(0); standOf(p, q); bad = bad || !Number.isFinite(q.x); if (was) most = Math.max(most, 2 * Math.acos(Math.min(1, Math.abs(was.dot(q)))) / 0.004); was = q.clone(); u.set(0, 1, 0).applyQuaternion(q); if (u.y < -0.5) over += 1; } return { most, over, bad };`);
      check('its film has it over as well, and turning no faster than it turned', !twice.bad && twice.over > 20 && twice.most < 14, JSON.stringify(twice));
      const tight = await ev(`${GR} const p = r.cars.bikes[r.me].pose; const was = [r.dh.clear, p[6]]; const go = (roll, clear) => { p[6] = roll; r.dh.clear = clear; const cam = [p[0] - 5.4, p[1] + 1.8, p[2]]; r.closeIn(p, cam); return [p[0] - cam[0], cam[1] - p[1]]; }; const wall = (a, b) => Math.abs(a[0] - b[0]) < 2; const o = { up: go(0, wall), over: go(1.6, wall), roof: go(1.6, (a, b) => wall(a, b) && b[1] - p[1] < 2.6), blind: go(1.6, () => false) }; r.dh.clear = was[0]; p[6] = was[1]; return o;`);
      check('a wall at its tail brings the lens in, and over a car that is on its side, but through no ceiling', tight.up[0] < 2 && tight.over[1] > 3 && tight.roof[1] < 2.6 && Math.abs(tight.blind[0] - 5.4) < 0.01, JSON.stringify(tight));
      const friend = await ev(`${GR} r.start(false); const c = r.race.cars.find((q) => q.k !== r.me); const b = r.cars.bikes[c.k]; b.pose[5] = 0; b.pose[6] = Math.PI; const f = { k: c.k, hx: b.pose[3], hz: b.pose[4], vx: 20, vz: 0, speed: 20, seenBack: 0 }; const n = r.knocks.all.length; for (let i = 0; i < 90; i += 1) r.knocks.friend(f, 1 / 60, i * 1000 / 60, -4); for (let i = 90; i < 110; i += 1) r.knocks.friend(f, 1 / 60, i * 1000 / 60, i < 96 ? -4 + (i - 89) * 0.6 : 0); const h = r.knocks.all.slice(n); b.pose[6] = 0; return h.map((q) => [q.x, q.y, q.z, q.ny, q.hard]);`);
      check("a friend's car that comes down on its roof is dented there", friend.length === 1 && friend[0][1] > 1.1 && friend[0][3] < -0.9 && Math.abs(friend[0][4] - 4) < 0.6, JSON.stringify(friend));
      await ev(`${GR} r.start(false); return 1;`);
      check('a new race has new cars', await ev(`${GR} return r.cars.bikes.every((b) => b.car.shell.geometry === b.car.shapes.shell || b.car.shell.geometry === b.car.shapes.far) && r.knocks.all.length === 0;`));
      await sleep(600);
      const errs = pageErrors(page);
      const bad = page.warnings.filter((e) => /GL_INVALID/.test(e));
      check('no errors on the page, and nothing refused by the card', errs.length === 0 && bad.length === 0, [...errs, ...bad].slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/* On the glass: every page fits, every thumb has its pedal. */
/* A steering wheel in the race car: set up before, so it is there with nothing
 * to press. The set up page itself is the drift cars' check (drivewheel). */
/* Every circuit up in a page, at the setting with least in it. What is drawn
 * is made in a page and nowhere else: `check:gt` passed 208 of 208 on a ring
 * that no longer loaded, for a colour the made up one has not got. */
async function sceneGtLoad() {
  console.log('gtload: every circuit comes up');
  for (const id of ['gtring', 'gteifel', 'gteifelgp', 'gtparco', 'gtardennes', 'gtreiho', 'gtmount', 'gtridge', 'gtnuit', 'drhoshi', 'drtoge']) {
    const page = await openPage({
      root: ROOT, width: 480, height: 270, url: `/index.html?map=${id}&fly=1&unlock=1`, seed: ["localStorage.setItem('webfpv.settings.v3', JSON.stringify({ hasFlown: true, graphics: 'low', graphicsAuto: false }));"],
    });
    try {
      const up = await asks(page).until(`return Boolean(window.__map && window.__map() && window.__map().ready && window.__map().id === '${id}');`, 120000);
      const bad = [...pageErrors(page), ...page.warnings.filter((e) => /GL_INVALID/.test(e))];
      check(`${id} comes up, with no error and nothing refused by the card`, up && bad.length === 0, bad.slice(0, 1).join('').slice(0, 240));
      /* The sky is painted after all that stands in front of it, and for a week
       * it went over the clouds too, which leave no depth: no track had one. */
      const sky = up ? await asks(page).ev(`let dome = null; let heaps = null;
        window.__mapScene().traverse((o) => { if (o.name === 'comicCumulus') heaps = o; else if (o.material && o.material.uniforms && o.material.uniforms.uTop) dome = o; });
        return Boolean(dome && heaps && heaps.visible && heaps.parent.visible) && [dome.renderOrder, heaps.renderOrder];`) : null;
      stood('what stands still is where it is drawn', up ? await asks(page).ev(STILL) : null);
      check('its clouds are drawn after its sky', Boolean(sky) && sky[1] > sky[0], JSON.stringify(sky));
      /* and no more of them than the lens is on: all the way round, they were
       * one triangle in six on Low */
      const some = up ? await asks(page).ev(`let o = null; window.__mapScene().traverse((q) => { if (q.name === 'comicCumulus') o = q; }); const { PerspectiveCamera, Vector3 } = await import('three');
        const { starts, heaps } = o.userData.puffs; const ix = o.geometry.index.array; const P = o.geometry.attributes.position; const v = new Vector3();
        const cam = new PerspectiveCamera(60, 16 / 9, 0.1, 9000); const was = { ...o.geometry.drawRange }; let least = 1; let lost = 0; const [x, y, z] = o.matrixWorld.elements.slice(12, 15);
        for (let k = 0; k < 6; k += 1) {
          cam.position.set(x, y, z); cam.lookAt(x + Math.cos(k * 1.047) * 9, y + 2, z + Math.sin(k * 1.047) * 9); cam.updateMatrixWorld(true);
          const seen = new Set(); for (let i = 0; i < heaps.length; i += 1) for (let n = starts[i]; n < starts[i + 1] && !seen.has(heaps[i]); n += 7) { v.fromBufferAttribute(P, ix[n]).applyMatrix4(o.matrixWorld).project(cam); if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) seen.add(heaps[i]); }
          const all = new Set(heaps).size; least = Math.min(least, seen.size / all);
          o.geometry.drawRange.count = -5; o.onBeforeRender({ info: { render: { frame: 0 } } }, null, cam); if (seen.size && o.geometry.drawRange.count <= 0) lost += 1; if (o.geometry.drawRange.count >= ix.length) lost += 1;
        }
        Object.assign(o.geometry.drawRange, was); return { least, lost };`) : null;
      check('and only those the lens is on', Boolean(some) && some.lost === 0 && some.least > 0 && some.least < 0.5, JSON.stringify(some));
      /* beside a wall the lens comes down to a centimetre, and what is far off
       * has few steps of depth left: clouds and sky came through each other in
       * shreds. The sky by itself, drawn from both */
      const torn = up ? await asks(page).ev(`const T = await import('three'); let dome = null; let heaps = null;
        window.__mapScene().traverse((o) => { if (o.name === 'comicCumulus') heaps = o; else if (o.material && o.material.uniforms && o.material.uniforms.uTop) dome = o; });
        const W = 480; const H = 270; const R = new T.WebGLRenderer(); R.setSize(W, H); const S = new T.Scene(); const at = heaps.getWorldPosition(new T.Vector3());
        for (const o of [dome, heaps]) { const m = new T.Mesh(o.geometry, o.material.clone()); m.renderOrder = o.renderOrder; m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld).setPosition(at); S.add(m); }
        const far = dome.geometry.parameters.radius * 1.8; const rt = new T.WebGLRenderTarget(W, H, { depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) }); const range = { ...heaps.geometry.drawRange }; heaps.geometry.setDrawRange(0, Infinity);
        const look = (near, k) => { const c = new T.PerspectiveCamera(70, W / H, near, far); c.position.copy(at); c.lookAt(at.x + Math.cos(k) * 9, at.y + 3.4, at.z + Math.sin(k) * 9); c.updateMatrixWorld(true); R.setRenderTarget(rt); R.clear(); R.render(S, c); const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); return px; };
        let odd = 0; let kinds = 0; for (let k = 0; k < 6; k += 1) { const a = look(0.2, k * 1.047); const b = look(0.01, k * 1.047); const seen = new Set(); for (let i = 0; i < a.length; i += 4) { if (Math.abs(a[i] - b[i]) > 12) odd += 1; seen.add(a[i] >> 3); } kinds = Math.max(kinds, seen.size); }
        Object.assign(heaps.geometry.drawRange, range); rt.dispose(); R.dispose(); return { odd, kinds };`) : null;
      check('nor are they torn by it with the lens beside a wall', Boolean(torn) && torn.kinds > 3 && torn.odd < 40, JSON.stringify(torn));
      /* a braking board has a back of its own: from the far side it was the
       * same number the wrong way round */
      const boards = up ? await asks(page).ev(`const { cellOf } = await import('/src/maps/gtring/prints.js'); const cells = ['b200', 'b150', 'b100'].map(cellOf); let n = 0; let bare = 0;
        window.__mapScene().traverse((o) => { const g = o.geometry; if (!o.isMesh || !g.attributes.uv || !g.attributes.normal || g.attributes.position.count > 65000 * 8) return; const { uv, normal: N, position: P } = g.attributes;
          for (let i = 0; i < uv.count; i += 1) if (cells.some((b) => Math.abs(uv.getX(i) - b.u0) < 1e-5 && Math.abs(uv.getY(i) - b.v0) < 1e-5)) { n += 1; let ok = false;
            for (let k = 0; k < uv.count && !ok; k += 1) ok = Math.hypot(P.getX(i) - P.getX(k), P.getY(i) - P.getY(k), P.getZ(i) - P.getZ(k)) < 0.06 && N.getX(i) * N.getX(k) + N.getZ(i) * N.getZ(k) < -0.9; if (!ok) bare += 1; } });
        return { n, bare };`) : null;
      check('and its braking boards are steel from behind', Boolean(boards) && boards.bare === 0 && (boards.n > 0 || /^dr/.test(id)), JSON.stringify(boards));
    } finally {
      await page.close();
    }
  }
  /* Pressing Race made the seat, the pictures, what bends and the engines, all
   * in one frame of a quarter of a second. It is made in the garage, a thing a
   * frame, while the car is looked at. */
  const { page, ev } = await garaged({ width: 480, height: 270 });
  try {
    const made = await ev(`${GR} const go = (n) => { for (let i = 0; i < n; i += 1) r.frame(1000 / 60, null, false); };
      r.prefs.rivals = 11; go(150); await new Promise((ok) => setTimeout(ok, 1500));
      const left = r.toMake ? r.toMake.length : -1; const seat = r.cockpit; const a = window.__gpuMemory(); const { ready } = await import('/src/car/carsound.js'); const A = window.__audio;
      const more = A && A.ctx ? ready(A.ctx, 'gt8') : false;
      r.start(false); go(120); await new Promise((ok) => setTimeout(ok, 1500)); const b = window.__gpuMemory(); return { left, more, same: seat === r.cockpit, programs: [a.programs, b.programs], pictures: [a.textures, b.textures] };`);
    check('looked at for two seconds, a car is all made', made.left === 0 && !made.more, JSON.stringify(made));
    check('and Race then makes no program and no picture', made.same && made.programs[0] === made.programs[1] && made.pictures[0] === made.pictures[1]);
    /* and then a race that nobody sees is run, so that the first one that is
     * seen is not the browser's first: its worst frame was twelve times the
     * second's */
    const tried = await ev(`${GR} const { rehearse } = await import('/src/game/gt/gt.js'); r.garage(); for (let i = 0; i < 40; i += 1) r.frame(1000 / 60, null, false); const more = rehearse(0);
      const was = [r.state, r.race && r.race.t, r.cars.bikes.length].join(); let n = 0; const t = performance.now(); while (performance.now() - t < 9000 && rehearse(0)) { r.frame(1000 / 60, null, false); n += 1; }
      return { more, done: !rehearse(0), n, same: was === [r.state, r.race && r.race.t, r.cars.bikes.length].join() };`);
    check('a race nobody sees is run in the garage and ends, and shows nowhere', tried.done && tried.same, JSON.stringify(tried));
    /* Race pressed before the card has made what draws the seat waits for it
     * in the garage, and never for long; and another car's seat is drawn by
     * the programs this one's was. */
    const soon = await ev(`${GR} const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); const go = (n) => { for (let i = 0; i < n; i += 1) r.frame(1000 / 60, null, false); };
      r.garage(); go(2); await wait(300); const link = r.dh.link; let open_ = null; let asks = 0; const out = [];
      r.dh.link = () => { asks += 1; link(); return new Promise((ok) => { open_ = ok; }); };
      r.me = (r.me + 1) % 4; go(50); await wait(400); const p0 = window.__gpuMemory().programs;
      r.begin(false); out.push(r.state); open_(); await wait(20); out.push(r.state);
      r.garage(); go(2); r.me = (r.me + 1) % 4; go(50); const p1 = window.__gpuMemory().programs; r.begin(true); out.push(r.state); await wait(900); out.push(r.state, r.race.practice);
      r.dh.link = link; r.garage(); go(2); return { out: out.join(), asks, olds: r.olds.length, programs: [p0, window.__gpuMemory().programs, p1] };`);
    check('Race pressed at once waits for the seat in the garage, and not for ever', soon.out === 'garage,race,garage,race,true' && soon.asks === 2, JSON.stringify(soon));
    check('and the race of the next car makes none either', soon.olds === 0 && soon.programs[0] === soon.programs[1]);
    stood('and after a race of it what stands still is where it is drawn', await ev(STILL));
  } finally {
    await page.close();
  }
}

async function sceneGtWheel() {
  console.log('gtwheel: the race car on a force feedback wheel');
  const { page, ev, until } = await garaged({ width: 1280, height: 720, seed: [KNOWS] });
  try {
    await undrawn(ev);
    check('nothing of a wheel is fetched for a driver without one', await ev("return performance.getEntriesByType('resource').filter((e) => /input\\/wheel|controlspage/.test(e.name)).length") === 0);
    await ev(`window.__ui.onRide('stop');
      const { FakeBase, fakeNavigator } = await import('/scripts/fakewheel.js');
      const b = window.__base = new FakeBase('simagic', { nm: 12 });
      window.__to = 0;
      b.hands = (q) => (window.__to === null ? 0 : (window.__to - q.angle) * 60 - q.rate * 2.5);
      Object.defineProperty(navigator, 'hid', { configurable: true, value: fakeNavigator([b], {}).hid });
      const dev = 'hid:3670:501';
      const pedal = (axis) => ({ dev, axis, from: 0.97, to: -0.97 });
      localStorage.setItem('fpv.wheel.v1', JSON.stringify({ range: 900, flip: 1, strength: 1, dev, binds: { steer: { dev, axis: 0, way: 1 }, gas: pedal(1), brake: pedal(2), up: { dev, button: 4 }, down: { dev, button: 5 }, view: { dev, button: 6 }, restart: { dev, button: 7 } } }));
      b.live(); window.__ui.onRide('start'); return 1;`);
    /* (its row is one of those behind More, and what a row says of itself is
     * said while it is in hand) */
    await until("return Boolean(document.querySelector('.gs.is-setup .is-more button'));", 30000);
    await ev(`${GR} r.sheet.at = r.sheet.s.rows.findIndex((q) => q.name === 'Controls'); r.sheet.draw(); return 1;`);
    check('it is in the garage by its name', await until("const g = document.querySelector('.gs.is-setup'); return Boolean(g && /Simagic EVO/.test(g.textContent) && /Force feedback on/.test(g.textContent));", 20000));
    const button = async (i) => {
      await ev(`window.__base.buttons = ${1 << i}; return 1;`);
      await sleep(400);
      await ev('window.__base.buttons = 0; return 1;');
      await sleep(200);
    };
    await ev(`${GR} r.sheet.at = r.sheet.s.rows.length; r.sheet.draw(); r.prefs.help = 3; r.prefs.manual = true; r.prefs.rivals = 0; return 1;`);
    await button(4);
    check('the gear up paddle starts the race', await until(`${GR} return r.state === 'race';`, 5000));
    await ev(`${GR} r.start(true); return 1;`);
    await ev('window.__base.pedals[0] = 1; return 1;');
    check('the pedal drives it, and the tip is for a wheel', await until(`${GR} return r.hands.who === 'wheel' && r.hands.input.throttle > 0.9 && /Pedals/.test(document.querySelector('.gt-tip').textContent);`, 10000));
    const g0 = await ev(`${GR} return r.player.model.gear;`);
    await button(5);
    check('the paddles are the gears', await until(`${GR} return r.player.model.gear < ${g0} || r.player.model.shiftTo < ${g0};`, 5000), String(g0));
    /* watched from in the page, every frame: held over at full throttle the
     * car is off the road in seconds, and a slow machine asking from out
     * here can miss the moment it is asking about */
    await ev(`
      window.__to = 0.5; window.__back = 0;
      const look = () => {
        const r = window.__ride(); const m = r && r.player && r.player.model;
        if (m && r.device && r.device.live && Math.abs(m.steerAt * m.rack() - r.device.angle) < 0.12 && r.device.angle > 0.3 && r.device.sent < -0.05 && r.device.oil > 0.5) window.__back += 1;
        if (window.__back < 3) requestAnimationFrame(look);
      };
      look(); return 1;`);
    const said = () => ev(`${GR} const m = r.player.model; return { front: m.steerAt * m.rack(), rim: r.device.angle, sent: r.device.sent, v: m.speed, oil: r.device.oil };`);
    check('the front wheels are where the rim is, and it is pushed back to the middle', await until('return window.__back >= 3;', 15000), JSON.stringify(await said()));
    const cam = await ev(`${GR} return r.prefs.cam;`);
    await button(6);
    check('a button of it changes the camera', await until(`${GR} return r.prefs.cam !== '${cam}';`, 4000));
    /* the view from the seat, set to the screen it is on */
    await ev(`${GR} r.prefs.cam = 'cockpit'; r.seatNow.fov = 0; r.camPos = null; r.look.ready = false; return 1;`);
    check('the seat sees wider as it goes quicker', await until(`${GR} return r.fov >= 62;`, 4000));
    await page.tap('Minus');
    await page.tap('Minus');
    check('two presses of minus are a view that stays where it is put', await until(`${GR} return r.seatNow.fov === 58 && r.fov === 58 && Math.abs(r.look.into) < 0.001;`, 4000), String(await ev(`${GR} return [r.seatNow.fov, r.fov, r.look.into];`)));
    check('and it is kept, for both car games, and the garage says so', await ev(`${GR} const q = r.rowsOf().find((o) => /view/.test(o.name)); return [q.value, JSON.parse(localStorage.getItem('webfpv.car.seat.v1')).fov].join();`) === 'Set your way,58');
    /* the rest of the seat: height and distance move the eye, and the wheel and the dash can be put away */
    const lift = await ev(`${GR} const S = r.seatNow; S.height = 0; r.lens(0, true); const y0 = r.cam[1]; S.height = 0.02; r.lens(0, true); const up = r.cam[1] - y0; S.near = 0.05; r.lens(0, true); S.near = 0; S.height = 0; return up;`);
    check('eye height lifts the eye by what it says, the same pose either side', Math.abs(lift - 0.02) < 0.004, String(lift));
    /* the driver's arms are the driver's, and not the wheel's: with the wheel
     * turned as far as it goes either way a cuff stands a hand over the edge
     * of the dash and no more, seven degrees under the way the road goes */
    const arms = JSON.parse(await ev(`${GR} const c = r.cockpit; const A = c.sleeves; const at = A.geometry.attributes.position; const v = c.eye.clone(); const e = c.eye; const up = (q) => Math.atan2(q.y - e.y, Math.hypot(q.x - e.x, q.z - e.z));
      const m = c.group.matrix.clone(); let most = -9; let where = 0; let elbow = 0; let strays = 0; const was = c.wheel.rotation.x;
      for (let k = -24; k <= 24; k += 1) { const a = (4.7 * k) / 24; c.arms(a, 1); c.arms(a, 1); c.arms(a, 1); for (let i = 0; i < 2; i += 1) { A.getMatrixAt(i, m); for (let q = 0; q < at.count; q += 1) { const h = up(v.fromBufferAttribute(at, q).applyMatrix4(m)); if (h > most) { most = h; where = a; } } elbow = Math.max(elbow, v.set(1, 0, 0).applyMatrix4(m).distanceTo(c.elbow[i])); strays = Math.max(strays, c.elbow[i].distanceTo(c.sits[i])); } }
      c.arms(was, 1); c.arms(was, 1); return JSON.stringify({ most, where, elbow, strays });`));
    check('no arm across the glass at any turn of the wheel, and each elbow stays by the seat', arms.most < -0.12 && arms.elbow < 0.001 && arms.strays < 0.1, JSON.stringify(arms));
    /* how fast is there to be read with the wheel straight or nearly, as it is
     * down a straight and through a quick bend: no thumb and no horn of the
     * wheel between the eye and any figure of it */
    const read = JSON.parse(await ev(`${GR} const T = await import('three'); const c = r.cockpit; const g = c.g; const put = g.fillText; let x = 0; let w = 0; let y = 0;
      g.fillText = function (t, a, b) { if (String(t) === '288') { x = a; y = b; w = g.measureText(t).width; } return put.call(g, t, a, b); };
      c.read(5, '6', '288', { place: 'P8', lap: '1/3', said: '', delta: 0 }); delete g.fillText;
      const was = c.wheel.rotation.x; const eye = c.group.localToWorld(c.eye.clone()); const ray = new T.Raycaster(); const out = [];
      for (const turn of [-0.24, -0.16, -0.08, 0, 0.04, 0.08]) { c.wheel.rotation.x = turn; c.group.updateMatrixWorld(true); let hid = 0; for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const v of [4, 30]) { const at = c.screen.localToWorld(new T.Vector3(((x + u * w) / 384 - 0.5) * 0.25, (0.5 - (y - v) / 192) * 0.125, 0)); const far = at.distanceTo(eye); ray.set(eye, at.sub(eye).normalize()); ray.far = far - 0.002; hid += ray.intersectObjects([c.wheel, c.gloves], true).length ? 1 : 0; } out.push(hid); }
      c.wheel.rotation.x = was; return JSON.stringify({ x, w: Math.round(w), out });`));
    check('how fast is not under a thumb', read.x > 0 && read.out.every((n) => n === 0), JSON.stringify(read));
    /* drawn, and for what it cost when it was boxes: six draws, and every
     * corner of it somewhere on its own sheet */
    const made = JSON.parse(await ev(`${GR} const c = r.cockpit; let draws = 0; let tri = 0; let bad = 0; let off = 0; const plain = [];
      c.group.traverse((o) => { if (!o.isMesh) return; draws += 1; const g = o.geometry; const p = g.attributes.position; const u = g.attributes.uv; tri += ((g.index ? g.index.count : p.count) / 3) * (o.isInstancedMesh ? o.count : 1);
        for (let i = 0; i < p.count * 3; i += 1) if (!Number.isFinite(p.array[i]) || !Number.isFinite(g.attributes.normal.array[i])) bad += 1;
        for (let i = 0; u && i < u.array.length; i += 1) if (!(u.array[i] >= 0 && u.array[i] <= 1)) off += 1;
        if (!o.material.map) plain.push(o.name || o.uuid.slice(0, 4)); });
      return JSON.stringify({ draws, tri, bad, off, plain });`));
    check('the cockpit is six draws, sound, and all of it drawn on', made.draws === 6 && made.tri < 24000 && made.bad === 0 && made.off === 0 && made.plain.length === 0, JSON.stringify(made));
    /* the mirrors: who is behind is in them, on its own side, and nobody else */
    const glass = JSON.parse(await ev(`${GR} const c = r.cockpit; const me = r.cars.bikes[r.me]; const P = c.inside.geometry.attributes.position; const g = c.glass;
      const at = (back, side) => ({ on: true, still: false, wears: 0, car: { visible: true }, x: me.x - me.hx * back - me.hz * side, z: me.z - me.hz * back + me.hx * side });
      const see = (list) => { c.behind(me, list); const out = g.map(() => []); const each = (P.count - c.first) / g.length; for (let i = c.first; i < P.count; i += 1) { const k = Math.floor((i - c.first) / each); if (P.getX(i)) out[k].push((P.getZ(i) - g[k].z) / (g[k].u * 1.5)); } return out; };
      const mid = (a) => a.reduce((x, y) => x + y, 0) / a.length; const left = g[0].out < 0 ? 0 : 1;
      const none = see([]); const ahead = see([at(-12, 0)]); const one = see([at(14, 0)]); const near = see([at(9, -1)]); const wide = see([at(20, -3)])[left]; const many = see(Array.from({ length: 11 }, (_, i) => at(6 + i * 5, (i % 3) - 1)));
      const all = [...one, ...near, ...many].flat(); const size = (a) => Math.max(...a) - Math.min(...a);
      return JSON.stringify({ none: none.flat().length, ahead: ahead.flat().length, one: one.map((a) => a.length), grows: size(near[left]) > size(one[left]), side: mid(wide) < mid(one[left]), in: all.every((q) => q > 0 && q < 1), many: many.map((a) => a.length) });`));
    check('the cars behind are in the mirrors, nearer larger and on their own side, and nobody ahead is', glass.none === 0 && glass.ahead === 0 && glass.one.join() === '6,6,6' && glass.grows && glass.side && glass.in && Math.max(...glass.many) <= 18, JSON.stringify(glass));
/* A hand on the rim is on it: whatever it holds goes round with the wheel
     * and it with that, and the two of them are never off it at once, nor on
     * the one piece of it. Turned from lock to lock slow, quick and by a jerk. */
    const hold = JSON.parse(await ev(`const { Hold } = await import('/src/car/wheelhands.js'); let slip = 0; let both = 0; let near = 9; let over = 0; let moves = 0; let same = 0;
      for (const rate of [1.5, 5, 14]) { const h = new Hold(); let a = 0; let held = null; for (let i = 0; i < 4000; i += 1) { const b = 4.7 * Math.sin((i / 100) * (rate / 4.7)); h.turn(b, 0.01);
        const at = [h.at[0], Math.PI + h.at[1]]; for (let k = 0; k < 2; k += 1) { if (held && !held.off[k] && !h.off[k] && h.hands[k].t >= 1 && held.t[k] >= 1) slip = Math.max(slip, Math.abs((h.at[k] - held.at[k]) - (b - a))); if (!h.off[k] && rate < 14) over = Math.max(over, Math.abs(h.at[k])); if (held && h.off[k] && !held.off[k]) moves += 1; }
        if (h.off[0] && h.off[1]) both += 1; if (!h.off[0] && !h.off[1]) { let d = Math.abs(at[0] - at[1]) % (2 * Math.PI); d = Math.min(d, 2 * Math.PI - d); near = Math.min(near, d); }
        held = { at: [...h.at], off: [...h.off], t: h.hands.map((q) => q.t) }; a = b; } }
      const h = new Hold(); h.turn(0.8, 0.01); same = h.still && h.at[0] === 0.8 && h.at[1] === 0.8; h.pull(true); h.turn(0.8, 0.05); const tap = [h.tap[0] > 0.3, h.tap[1] === 0]; for (let i = 0; i < 30; i += 1) h.turn(0.8, 0.01);
      return JSON.stringify({ slip, both, near, over, moves, same, tap, after: h.still });`));
    check('a hand on the wheel never slips on it, and past half a turn one lets go and takes hold again', hold.slip < 1e-9 && hold.both === 0 && hold.near > 0.6 && hold.over < 3.2 && hold.moves > 12 && hold.same, JSON.stringify(hold));
    check('a gear up is the right forefinger and nothing of the left hand', hold.tap[0] && hold.tap[1] && hold.after, JSON.stringify(hold));
    /* and in the game: whipped from lock to lock the frame after a wall, the
     * wheel in the seat and the front wheels outside turn as arms do */
    const whip = JSON.parse(await ev(`${GR} const c = r.player; const m = c.model; const rack = m.rack(); const keep = [m.steerAt, c.struck, m.wheels[0].steer, m.wheels[1].steer, c.wall, m.slip]; c.wall = 0; m.slip = 0; const I = r.hands.input; const rim = I.rim; const bot = c.bot; c.bot = null; const real = performance.now; const t0 = real.call(performance); const out = [];
      try { for (const [k, hit] of [false, true, true].entries()) { I.rim = k === 2 ? 0.1 : null; c.struck = hit ? r.race.clock : -99; r.arms = null; let was = null; let most = 0; for (let i = 0; i < 40; i += 1) { performance.now = () => t0 + (k + 1) * 1000 + i * 16; m.steerAt = Math.floor(i / 5) % 2 ? 0.4 : -0.4; m.wheels[0].steer = m.steerAt; m.wheels[1].steer = m.steerAt; r.pose(0); const at = r.cars.bikes[r.me].pose[7] * rack; if (was !== null && i > 1) most = Math.max(most, Math.abs(at - was) / 0.016); was = at; } out.push(Math.round(most)); } }
      finally { performance.now = real; I.rim = rim; c.bot = bot; [m.steerAt, c.struck, m.wheels[0].steer, m.wheels[1].steer, c.wall, m.slip] = keep; r.pose(0); } return JSON.stringify(out);`));
    check('whipped about after a wall it turns no faster than arms, and is the car\'s own at any other time and in real hands', whip[1] <= 9 && whip[0] > 100 && whip[2] > 100, whip.join(', '));
    /* the gloves drawn by hand come back to what they were, corner for corner */
    const back = JSON.parse(await ev(`${GR} const c = r.cockpit; const P = c.gloves.geometry.attributes.position.array; const was = c.wheel.rotation.x; const far = () => { let d = 0; for (let i = 0; i < P.length; i += 1) d = Math.max(d, Math.abs(P[i] - c.as[0][i])); return d; };
      for (let i = 0; i < 9; i += 1) c.arms(0.3, 1); const a = far(); c.arms(3.2, 0.1); c.arms(3.2, 0.1); const b = far(); for (let i = 0; i < 9; i += 1) c.arms(was, 1); return JSON.stringify({ a, b, c: far() });`));
    check('the gloves are put back as they were made once both hands are home', back.a === 0 && back.b > 0.01 && back.c === 0, JSON.stringify(back));
    /* THE HEAD: moved by what the car's own speed does, that way and no other,
     * and still again soon after */
    const neck = JSON.parse(await ev(`const { Neck } = await import('/src/car/neck.js'); const run = (f, dt = 1 / 60) => { const n = new Neck(); let v = [50, 0, 0]; const out = []; n.go(dt, ...v, 1, 0); for (let t = 0; t < 2; t += dt) { f(v, t, dt); n.go(dt, ...v, 1, 0); out.push([n.x, n.y, n.z]); } return out; };
      const last = (o) => o[o.length - 1]; const most = (o, k) => o.reduce((m, q) => (Math.abs(q[k]) > Math.abs(m) ? q[k] : m), 0);
      const brake = run((v, t, dt) => { v[0] -= 9.81 * dt; }); const right = run((v, t, dt) => { v[2] += 9.81 * dt; }); const even = run(() => {});
      const hit = (dt) => run((v, t) => { if (t >= 0.5 && !v.done) { v.done = true; v[2] -= 5; } }, dt); const h60 = hit(1 / 60); const h144 = hit(1 / 144); const put = run((v, t) => { if (t >= 0.5 && !v.done) { v.done = true; v[0] = -40; } });
      return JSON.stringify({ brake: last(brake), right: last(right), even: most(even, 0) + most(even, 2), hit: most(h60, 2), hit144: most(h144, 2), rest: Math.abs(last(h60)[2]), put: most(put, 0) });`));
    check('the head goes on when the car brakes, and out of a bend, by a steady g and no more', Math.abs(neck.brake[0] - 0.0217) < 0.001 && Math.abs(neck.brake[2]) < 1e-9 && Math.abs(neck.right[2] + 0.0157) < 0.001 && neck.even === 0, JSON.stringify(neck));
    check('a hit throws it to the side it came from, the same at any frame rate, inside its belts, and it is over soon', neck.hit > 0.04 && neck.hit < 0.07 && Math.abs(neck.hit - neck.hit144) < 0.006 && neck.rest < 0.002 && neck.put === 0, JSON.stringify(neck));
    const dash = () => ev("return document.querySelector('.gt-dash').getBoundingClientRect().width;");
    const small = await dash();
    const rows = JSON.parse(await ev(`${GR} const H = r.hud; const was = [H.rows, H.shown]; const n = (on) => { H.seated(on); return H.shown; }; H.rows = Array.from({ length: 12 }, () => ({ r: { hidden: false } })); const o = [n(false), n(true)]; [H.rows] = was; H.fit(); return JSON.stringify([...o, innerHeight]);`));
    check('the running order ends over the mirror from the seat', rows[1] >= 4 && 180 + rows[1] * 26 <= Math.max(284, rows[2] * 0.52) && rows[1] <= rows[0], rows.join(', '));
    check('and is the leader and those round you, never a wall of names', rows[0] === 6 && rows[1] <= 6, rows.join(', '));
    check('the gear and the speed are on its screen, and not a second time on the glass', small > 100 && small < 200 && await ev("return [...document.querySelectorAll('.gt-dash :is(.gt-gear, .gt-speed, .gt-revs, .gt-pedals)')].every((o) => o.getBoundingClientRect().width === 0);"), String(small));
    await ev(`${GR} r.seatNow.wheel = false; r.seatNow.dash = false; return 1;`);
    check('the wheel, the hands and the dash are put away', await until(`${GR} return r.cockpit && !r.cockpit.tilt.visible && !r.cockpit.inside.visible && r.cockpit.group.visible;`, 4000));
    check('and with the dash away they are as large as ever', await until("return document.querySelector('.gt-dash').getBoundingClientRect().width > 240;", 4000));
    await ev(`${GR} r.seatNow.wheel = true; r.seatNow.dash = true; r.seatNow.height = 0; return 1;`);
    check('and brought back', await until(`${GR} return r.cockpit.tilt.visible && r.cockpit.inside.visible;`, 4000));
    await ev(`${GR} r.prefs.cam = 'chase'; r.camPos = null; r.look.ready = false; return 1;`);
    await sleep(300);
    await page.tap('Minus');
    check('and from outside the car the key is nothing', await ev(`${GR} return r.seatNow.fov === 58 && r.fov !== 58;`));
    /* with all the help, and nobody's hands on it: the front wheels go with
     * the road, and the rim is turned after them */
    check('the race car only has the rim to itself', await ev(`${GR} return r.wheel.pull === 1 && r.wheel.show === 0;`));
    await ev(`${GR} r.prefs.help = 0; r.helpWith(r.player.model); r.start(true); window.__to = null; window.__with = 0; const look = () => { const q = window.__ride(); const m = q.player.model; if (m.speed > 14 && Math.abs(m.yawRate) > 0.12 && q.wheel.pull < 0.5 && q.wheel.show * m.yawRate > 0 && q.device.angle * m.yawRate > 0) window.__with += 1; if (window.__with < 5) requestAnimationFrame(look); }; look(); return 1;`);
    check('with all the help the rim shows the way round', await until('return window.__with >= 5;', 40000), JSON.stringify(await ev(`${GR} const m = r.player.model; return { v: m.speed, yaw: m.yawRate, rim: r.device.angle, show: r.wheel.show, pull: r.wheel.pull };`)));
    await ev("window.__ui.act('pause'); window.__ui.show('paused'); return 1;");
    check('the pause lets go of the wheel', await until('return !window.__base.playing && window.__base.force === 0;', 3000));
    await ev("window.__ui.act('resume'); return 1;");
    check('and going on takes it up again', await until('return window.__base.playing;', 5000));
    await ev("window.__ui.onRide('garage'); return 1;");
    check('so does the garage', await until('return !window.__base.playing && window.__base.force === 0;', 3000));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* One game, many circuits: another one from the garage, and each has its own
 * bests. The surveyed ones are the Steam game's, which has no board on the
 * page: that a list is asked for by its circuit is sceneGt's to say. */
async function sceneGtTrack() {
  console.log('gttrack: another circuit from the garage');
  const { page, ev, until } = await garaged({ width: 1280, height: 720, seed: ['window.webfpvDesktop = {};'] });
  const on = (id, state) => until(`${GR} return Boolean(r && r.R && r.R.id === '${id}' && r.state === '${state}');`, 150000);
  try {
    /* (which comes after which is the garage's own business) */
    await ev(`${GR} for (let i = 0; i < 12 && (!i || r.prefs.track !== 'gteifel'); i += 1) r.sheet.turn(0, 1); return 1;`);
    const said = await ev("return document.querySelector('.gt-plan').textContent + ' / ' + document.querySelector('.gs.is-setup').textContent;");
    const { TRACKS } = await import('../src/maps/tracks.js');
    const next = TRACKS.car.find((t) => t.id === 'gteifel');
    check('the Track row turns, and shows the circuit from above', said.startsWith(`${next.name}${next.facts[0]}`) && await ev("return document.querySelectorAll('.gt-plan path').length === 3"), said.slice(0, 120));
    check('and nothing is loaded for looking', await ev("return window.__map().id === 'gtring'"));
    await ev(`${GR} while (r.prefs.track !== 'gtparco') r.sheet.turn(0, 1); r.prefs.lapsOn.gtparco = 1; r.prefs.rivals = 0; r.prefs.help = 0; document.querySelector('.gs.is-setup .gs-go').click(); return 1;`);
    check('Race is the race on it, with no garage between', await on('gtparco', 'race'));
    await ev(`${RIDES} ${DRIVE} return 1;`);
    check('it is kept for the card on the menu', await ev("return JSON.parse(localStorage.getItem('webfpv.gt.prefs.v1')).track") === 'gtparco');
    await ev('window.__stopAt = null; await window.__lapAt(320, 0.9); return 1;');
    check('and it is run to the flag', await on('gtparco', 'done'));
    await onePaint(ev);
    const tag = await ev("return document.querySelector('.gt-res .gs-tag').textContent;");
    check('the results name it', /Parco Veloce, 1 lap/.test(tag), tag);
    check('and the Steam game asks the board for nothing', await ev("return document.querySelector('.ride-b-tabs') === null && window.__rideAsked.length === 0"));
    check('its place and its best are its own', await ev(`${GR} return /Your best here/.test(r.placeSaid(r.level)) && Object.keys(localStorage).some((k) => k.startsWith('webfpv.gt.best.v1.gtparco.'));`));
    await ev(`${GR} r.garage(); while (r.prefs.track !== 'gtring') r.sheet.turn(0, 1); [...document.querySelectorAll('.gs.is-setup .gs-acts button')].find((b) => b.textContent === 'Practice').click(); return 1;`);
    check('and back again, to practise', await on('gtring', 'race') && await ev(`${GR} return r.race.practice;`));
    const errs = pageErrors(page);
    check('no errors on the page, nor from a shader', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* The cup: five races on the circuits there are, from the garage's own button,
 * the points after each, and one that is begun gone on with. */
async function sceneGtCup() {
  console.log('gtcup: five races and the points for them');
  const { page, ev, until } = await garaged({ width: 1280, height: 720, seed: ['window.webfpvDesktop = {};'] });
  const button = (words) => ev(`const b = [...document.querySelectorAll('.gs button')].find((e) => e.textContent === ${JSON.stringify(words)} && e.offsetParent); if (b) b.click(); return Boolean(b);`);
  const on = (id, state) => until(`${GR} return Boolean(r && r.R && r.R.id === '${id}' && r.state === '${state}');`, 150000);
  const cup = () => ev("return JSON.parse(localStorage.getItem('webfpv.gt.cup.v1'))");
  try {
    await ev(`${GR} r.prefs.help = 0; r.prefs.level = 0; r.sheet.draw(); return 1;`);
    check('the garage has a cup', await button('Cup'));
    check('and it is a race, on the first of its circuits', await on('gtring', 'race'));
    const c = await cup();
    check('five of them, on five circuits', c.races.length === 5 && new Set(c.races.map((r) => r.id)).size === 5 && c.at === 0, JSON.stringify(c.races));
    await ev(`${GR} r.laps = 1; r.race.laps = 1; window.__stopAt = null; await window.__lapAt(200, 0.93); return 1;`);
    check('run to the flag', await on('gtring', 'done'));
    const one = await ev("const t = [...document.querySelectorAll('.gt-res .ride-b-tabs button')].map((b) => b.textContent); return { tabs: t.join(), tag: document.querySelector('.gt-res .gs-tag').textContent, go: document.querySelector('.gt-res .gs-go').textContent, board: Boolean(document.querySelector('.gt-board')) };");
    check('the results are a race of the cup, with the next one under the finger', one.tabs === 'Race,Cup' && one.tag === 'Cup, race 1 of 5' && one.go === 'Next race' && !one.board, JSON.stringify(one));
    await ev("[...document.querySelectorAll('.gt-res .ride-b-tabs button')][1].click(); return 1;");
    const table = await ev("return [...document.querySelectorAll('.gt-res .gt-table')].filter((t) => t.offsetParent).map((t) => [...t.children].map((d) => d.lastChild.textContent).join())");
    const kept = await cup();
    check('the cup is points for places', table.length === 1 && /^25,18,15/.test(table[0]) && kept.at === 1, `${table.join(' | ')}`);
    const rounds = await ev("return [...document.querySelectorAll('.gt-res .gt-rounds > div')].filter((d) => d.offsetParent).map((d) => [d.className, d.textContent].join(':'))");
    const inside = await ev("const a = document.querySelector('.gt-rounds').getBoundingClientRect(); const b = document.querySelector('.gt-res .gt-acts').getBoundingClientRect(); return a.bottom <= b.top + 1;");
    check('with its five circuits: your place in the one that is run, and the next by name', rounds.length === 5 && /^is-run:P\d+$/.test(rounds[0]) && /^is-next:Golden Ridge$/.test(rounds[1]) && rounds[4] === ':5' && inside, `${rounds.join(' | ')} ${inside}`);
    await snap(page, 'gt-cup');
    /* five races: a press of a pad away from the other buttons, and it asks */
    await button('End the cup');
    const asked = await ev("return [...document.querySelectorAll('.gt-res button')].some((b) => b.textContent === 'Sure? End it' && b.offsetParent)");
    check('ending the cup asks first, and keeps it', asked && (await cup()).at === 1, String(asked));
    await button('Set up');
    const garage = await ev("return [...document.querySelectorAll('.gs.is-setup .gs-acts button')].map((b) => b.textContent).join()");
    check('and the garage has it to go on with', /Cup, race 2 of 5/.test(garage), garage);
    await snap(page, 'gt-garage-cup');
    await button('Cup, race 2 of 5');
    check('which is the next circuit, and its race', await on(c.races[1].id, 'race') && await ev(`${GR} return r.cup.at === 1 && r.laps === ${c.races[1].laps} && r.race.cars.length === ${c.rivals + 1};`));
    /* who is nearest on points is on the grid beside you, and marked, and
     * where you are in the cup is beside the lap */
    const foe = await ev(`${GR} const f = r.foe; return { name: f && f.name, slot: f && r.player.slot - f.slot, said: r.stakes, dry: r.hud.timeD.textContent };`);
    check('the rival nearest on points starts right in front', foe.slot === 1 && foe.said.includes(foe.name) && foe.dry === '', JSON.stringify(foe));
    await until(`${GR} return /^Cup \\d+(st|nd|rd|th)$/.test(r.hud.timeD.textContent) && document.querySelectorAll('.gt-row.is-foe').length === 1;`, 30000);
    const live = await ev(`${GR} const a = r.hud.time.getBoundingClientRect(); const b = r.hud.tower.getBoundingClientRect(); return { cup: r.hud.timeD.textContent, foe: [...document.querySelectorAll('.gt-row.is-foe b')].map((q) => q.textContent).join(), clear: a.bottom <= b.top + 2 };`);
    check('marked in the running order, with your place in the cup as it stands', /^Cup \d+(st|nd|rd|th)$/.test(live.cup) && live.foe === foe.name && live.clear, JSON.stringify(live));
    await snap(page, 'gt-cup-race');
    /* and the last of them, as if the others had been run */
    await ev(`${RIDES} ${DRIVE} ${GR} r.cup.at = 4; r.cup.points[r.player.name] = 90; r.laps = 1; r.race.laps = 1; window.__stopAt = null; window.__cupSaid = ''; const say = r.hud.say.bind(r.hud); r.hud.say = (t, ...a) => { window.__cupSaid += t + '|'; return say(t, ...a); }; const go = r.finish.bind(r); r.finish = () => { window.__cupSaid += r.rockets ? r.rockets.n : -1; return go(); }; r.cupIs = { points: { ...r.cup.points }, wins: { ...r.cup.wins } }; await window.__lapAt(300, 0.93); return 1;`);
    check('the last race is the end of it', await on(c.races[1].id, 'done') && await cup() === null);
    const end = await ev("return { title: document.querySelector('.gt-res h2').textContent, go: document.querySelector('.gt-res .gs-go').textContent, on: document.querySelector('.gt-res .ride-b-tabs .is-on').textContent };");
    check('with a winner', /^You win the cup!/.test(end.title) && end.go === 'Another cup' && end.on === 'Cup', JSON.stringify(end));
    const line = await ev('return window.__cupSaid;');
    check('told at the line and not first on a page, with rockets up', /You win the cup!\|/.test(line) && Number(line.split('|').pop()) > 3, line);
    await snap(page, 'gt-cup-end');
    const won = await ev(`${GR} return { by: document.querySelectorAll('.gt-res h2 .gt-trophy').length, shelf: document.querySelectorAll('.gt-shelf .gt-trophy').length, kept: localStorage.getItem('webfpv.gt.trophies.v1'), place: r.cup.races.map((q) => q.place || 0).join() };`);
    check('and a trophy, that is kept', won.by === 1 && won.shelf === 1 && won.kept === '[1,0,0]', JSON.stringify(won));
    /* (with most frames not drawn, as a cap or a card that is behind leaves
     * them: what is on the canvas in one of those is the film behind the page,
     * and one cover in six was of that) */
    await ev('window.__fps = window.__ui.settings.fpsCap; window.__ui.settings.fpsCap = 8; return 1;');
    await button('Manga page');
    const cover = "const c = document.querySelector('.rp canvas[role=img]'); const b = document.querySelector('.rp .gs-go');";
    check('whose page is the front of a magazine', await until(`${cover} return Boolean(c && b && !b.disabled);`, 40000) && await ev(`${cover} return /^You win the cup!/.test(c.getAttribute('aria-label')) && Math.abs(c.width / c.height - 0.8) < 0.001;`), await ev(`${cover} return c ? c.getAttribute('aria-label') : 'none';`));
    /* the car is in it: its own yellow, where the picture is */
    const seen = await ev(`${cover} const w = 60; const h = 75; const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'); g.drawImage(c, 0, 0, w, h); const d = g.getImageData(4, 18, 34, 30).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] > 95 && d[i + 2] < 90) n += 1; return n;`);
    await ev('window.__ui.settings.fpsCap = window.__fps; return 1;');
    check('with the car on it', seen > 25, `${seen} of 1020`);
    await snap(page, 'gt-cup-cover');
    await button('Back');
    check('and Back is the results again', await ev("return !document.querySelector('.rp') && Boolean(document.querySelector('.gt-res'));"));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* A lap to qualify, picked in the garage: the others' laps on the board, this
 * one's place among them as it goes, and the race from there. */
async function sceneGtQuali() {
  console.log('gtquali: a lap for a place on the grid');
  const { page, ev, until } = await garaged({ width: 1280, height: 720 });
  const button = (words) => ev(`const b = [...document.querySelectorAll('.gs button')].find((e) => e.textContent === ${JSON.stringify(words)} && e.offsetParent); if (b) b.click(); return Boolean(b);`);
  const rows = `${GR} return [...document.querySelectorAll('.gt-row')].filter((q) => q.offsetParent).map((q) => ({ n: Number(q.querySelector('i').textContent), who: q.querySelector('b').textContent, t: q.querySelector('em').textContent, me: q.classList.contains('is-me') }));`;
  const secs = (t) => { const [m, q] = t.split(':'); return Number(m) * 60 + Number(q); };
  try {
    await ev(`${RIDES} ${DRIVE} ${GR} r.prefs.help = 1; r.prefs.level = 3; r.prefs.match = false; r.prefs.rivals = 11; r.sheet.draw(); return 1;`);
    const row = await ev(`${GR} const i = () => r.rowsOf().findIndex((q) => q.name === 'Starting grid'); for (let k = 0; k < 6 && r.rowsOf()[i()].value !== 'A lap to qualify'; k += 1) r.sheet.turn(i(), 1); const q = r.rowsOf()[i()]; return [q.value, q.small].join('|');`);
    check('the garage has a lap to qualify', row === 'A lap to qualify|One flying lap, then the race', row);
    await button('Race');
    check('and the race begins with one, alone on the road', await until(`${GR} return r.state === 'race' && Boolean(r.quali) && r.race.practice && r.race.cars.length === 1;`, 60000));
    await ev(`${GR} window.__stopAt = (g) => g.player.lap > 0 && g.race.clock - g.player.lapStart > 30; await window.__lapAt(80, 0.9); return 1;`);
    await until("return Boolean(document.querySelector('.gt-row.is-me em').textContent);", 20000);
    const on = await ev(rows);
    const said = await ev(`${GR} return { pos: r.hud.pos.textContent, of: r.hud.posOf.textContent, goal: r.hud.timeC.textContent, dots: r.hud.spotsOf.querySelectorAll('circle').length };`);
    const times = on.map((q) => secs(q.t));
    const me = on.find((q) => q.me);
    check('the others are on the board by their laps, and yours where it is on for', on.length === 6 && times.every((t, i) => !i || t >= times[i - 1]) && said.pos === `P${me.n}` && said.of === 'Qualifying', `${on.map((q) => `${q.n} ${q.who} ${q.t}`).join(', ')} ${JSON.stringify(said)}`);
    check('with somebody to beat, and nobody on the drawing who is not on the road', /: \d+:\d\d\.\d$/.test(said.goal) && said.dots === 1);
    await snap(page, 'gt-quali');
    /* and on a phone on its side: an empty line in the card had pushed the
     * last of it under the running order, and a word lay on its note. The word
     * leans three degrees across the whole window, so its box is not where it
     * is: what counts is its foot over the note */
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(500);
    const low = await ev(`${GR} const at = (e) => e.getBoundingClientRect(); const H = r.hud; const skip = [...document.querySelectorAll('.surf-learn button')].find((e) => e.textContent === 'Skip'); if (skip) { skip.click(); } H.say('Pole position!', 1500, 'good'); H.tell('1:54.317. You start 1st', 1500); await new Promise((k) => setTimeout(k, 500)); const call = document.querySelector('.gt-call'); const out = { under: Math.round(at(H.tower).top - at(H.timeC).bottom), note: Math.round(at(H.note).top - (at(call).top + at(call).bottom + call.offsetHeight + at(H.note).width * 0.052) / 2), said: H.timeC.textContent, shown: !H.note.hidden }; return out;`);
    await snap(page, 'gt-quali-low');
    check('on a phone on its side every line of the card is above the running order, and a word is clear of its note', low.said && low.shown && low.under >= 0 && low.note >= 0, JSON.stringify(low));
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(300);
    await ev(`${GR} window.__stopAt = (g) => g.quali.place; await window.__lapAt(200, 0.9); return 1;`);
    const lap = await ev(`${GR} const q = r.quali; return { place: q.place, lap: q.lap, on: ${times[on.indexOf(me)]}, names: q.rivals.map((k) => k.name).join(), want: q.rivals.filter((k) => k.t < q.lap).length + 1 };`);
    check('what it was on for is near what it was', lap.place === lap.want && Math.abs(lap.on - lap.lap) < lap.lap * 0.025, JSON.stringify(lap));
    check('and the race follows by itself', await until(`${GR} return r.state === 'race' && !r.race.practice && r.race.cars.length === 12;`, 30000));
    const grid = await ev(`${GR} const list = r.race.cars.slice().sort((a, b) => a.slot - b.slot); return { mine: r.player.slot + 1, names: list.filter((c) => c !== r.player).map((c) => c.name).join(), said: r.stakes };`);
    check('from that place, with the board as the grid', grid.mine === lap.place && grid.names === lap.names && grid.said.startsWith('You start '), JSON.stringify(grid));
    /* a lap over the road's edge is let go once, and once only */
    await ev(`${GR} r.garage(); return 1;`);
    await button('Race');
    await until(`${GR} return r.state === 'race' && Boolean(r.quali);`, 60000);
    const bad = `${GR} window.__stopAt = (g) => g.quali.gone > (window.__gone || 0); const f = r.frame.bind(r); r.frame = (...a) => { r.player.lapOk = false; return f(...a); }; await window.__lapAt(200, 0.9); delete r.frame; window.__gone = r.quali.gone; return { gone: r.quali.gone, place: r.quali.place, note: r.hud.note.textContent };`;
    const once = await ev(bad);
    const twice = await ev(bad);
    check('a lap that does not count is let go once, and then it is last', once.gone === 1 && !once.place && /One more$/.test(once.note) && twice.place === 12, JSON.stringify([once, twice]));
    check('last it is', await until(`${GR} return r.state === 'race' && !r.race.practice && r.player.slot === 11;`, 30000));
    /* and what is picked next in the garage has nothing to do with it */
    await ev(`${GR} r.garage(); r.prefs.grid = 0; r.drive(false); return 1;`);
    check('and a race without one is as it was', await ev(`${GR} return !r.quali && !r.race.practice && r.player.slot === 7 && !r.stakes;`));
    /* each race of a cup has its own, among the cup's rivals, and it stands for
     * that race however often it is begun again */
    await ev(`${GR} r.garage(); r.prefs.grid = 3; const names = new URLSearchParams(location.search).get('map'); r.env.toTrack = (id) => { window.__sentTo = id; }; r.startCup(); return 1;`);
    const cup = await ev(`${GR} const C = JSON.parse(localStorage.getItem('webfpv.gt.cup') || 'null'); return { cup: Boolean(r.cup), q: Boolean(r.quali && r.quali.cup), n: r.quali ? r.quali.rivals.length : 0, sent: window.__sentTo || '' };`);
    check('a race of the cup starts with a lap to qualify too', !cup.cup && cup.q && cup.n === 11, JSON.stringify(cup));
    await ev(`${GR} r.restart(); return 1;`);
    check('and that lap can be begun again', await ev(`${GR} return Boolean(r.quali && r.quali.cup) && r.race.practice && !r.quali.gone;`));
    const board = await ev(`${GR} window.__stopAt = (g) => g.quali.place; await window.__lapAt(200, 0.97); return { place: r.quali.place, names: r.quali.rivals.map((q) => q.name).join() };`);
    check('then the race of the cup', await until(`${GR} return r.state === 'race' && Boolean(r.cup) && !r.race.practice && r.race.cars.length === 12;`, 30000));
    const slots = `${GR} const list = r.race.cars.slice().sort((a, b) => a.slot - b.slot); return { place: r.player.slot + 1, names: list.filter((c) => c !== r.player).map((c) => c.name).join() };`;
    const first = await ev(slots);
    await ev(`${GR} r.restart(); return 1;`);
    const second = await ev(slots);
    check('from the place it won, and again from there', JSON.stringify(first) === JSON.stringify(board) && JSON.stringify(second) === JSON.stringify(board), JSON.stringify([board, first, second]));
    /* already moving, two by two: nobody's hands do anything before GO, and
     * the car is theirs from there, in their own gears */
    await ev(`${GR} r.garage(); r.prefs.grid = 0; r.prefs.manual = true; r.sheet.draw(); return 1;`);
    const start = await ev(`${GR} const i = r.rowsOf().findIndex((q) => q.name === 'Start'); r.sheet.turn(i, 1); return r.rowsOf()[i].value;`);
    const roll = await ev(`${GR} const f = r.frame.bind(r); r.frame = () => {}; r.drive(false); r.lesson = null; const go = (n, I) => { for (let i = 0; i < n; i += 1) { r.race.step(1 / 60, I); } }; const I = { throttle: 0, brake: 1, steer: 1, hand: 1, clutch: 1, shift: 0 };
      const from = r.player.speed; go(150, I); r.hud.lamp(3); r.hud.tell('The car is yours at GO!', 5000); await new Promise((k) => setTimeout(k, 200)); const at = (e) => e.getBoundingClientRect(); const clear = at(r.hud.note).top - at(document.querySelector('.gt-lights')).bottom; const mid = [r.player.speed, Math.abs(r.player.d - r.player.col)];
      while (r.race.phase === 'grid') { go(1, I); } const gear = r.player.model.gear; const auto = r.player.model.auto; const v = r.player.speed; go(60, { ...I, steer: 0, hand: 0, clutch: 0 }); const out = { from, mid, clear, auto, gear, v, braked: r.player.speed }; r.panels(''); out.green = r.dh.panels.now.filter((q) => q === 'green').length === r.dh.panels.list.length && r.dh.panels.list.length > 4; delete r.frame; return out;`);
    check('a rolling start is two rows at one pace, and the car is the driver\'s at GO', start === 'Rolling' && roll.from > 22 && Math.abs(roll.mid[0] - 23) < 1 && roll.mid[1] < 0.3 && Math.abs(roll.v - 23) < 1 && roll.braked < 16 && !roll.auto && roll.gear > 0, JSON.stringify(roll));
    check('and what is said then is not behind the lights', roll.clear >= 0);
    await ev(`${GR} r.garage(); r.prefs.manual = false; r.prefs.rolls = 0; return 1;`);
    check('the light panels are green at the off, and dark when the race is left', roll.green && await ev(`${GR} return r.dh.panels.now.every((q) => q === 'off');`));
    /* the lead of a pad pulled out in the middle of a race: it waits, and says
     * who drives now. A frame without it, which browsers do, is nothing */
    await ev(`${GR} r.drive(false); r.lesson = null; window.__pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, mapping: 'standard', connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad, null, null, null]; await new Promise((k) => setTimeout(k, 300)); Object.assign(window.__pad.buttons[7], { pressed: true, value: 1 }); return 1;`);
    check('a pad is taken up in the race', await until(`${GR} return r.hands.who === 'pad' && r.rig.had === 'pad';`, 15000), JSON.stringify(await ev(`${GR} return [r.state, r.hands.who, r.rig.had, r.rig.pad.on, r.rig.pad.moved, r.rig.cfg.use, window.__ui.screen, r.race && r.race.phase, Boolean(r.home)];`)));
    const blink = await ev(`const { Rig } = await import('/src/input/rig.js'); const g = { had: 'pad', without: 0, pad: { on: false }, stick: { on: false } }; const go = (on, who, dt) => { g.pad.on = on; return Rig.prototype.gone.call(g, who, null, dt); }; const one = [go(false, 'keys', 0.1), go(true, 'keys', 0.1), go(true, 'pad', 0.1)]; const put = [go(true, 'keys', 0.1), go(false, 'keys', 9)]; go(true, 'pad', 0.1); const out = [go(false, 'keys', 0.3), go(false, 'keys', 0.3), go(false, 'keys', 9)]; return [one, put, out].map((q) => q.map(Number).join('')).join(' ');`);
    check('one out for a moment or put down is not one pulled out, and that is told once', blink === '000 00 010', blink);
    await ev('navigator.getGamepads = () => [null, null, null, null]; return 1;');
    check('pulled out, the race waits', await until("return window.__ui.screen === 'paused';", 15000));
    await ev("window.__ui.act('resume'); return 1;");
    check('and says who drives when it goes on', await until("const n = document.querySelector('.gt-note'); return Boolean(n && !n.hidden && /unplugged/i.test(n.textContent)) && window.__ui.screen === 'flight';", 15000));
    /* two cars over the last line together: said, and the film behind the
     * results is of that, slowed down, with both of them clear of the page */
    await ev(`${DRIVE} ${GR} r.prefs.laps = 1; r.prefs.rivals = 5; r.prefs.level = 3; r.start(false); r.lesson = null; r.laps = 1; r.race.laps = 1; window.__said = ''; for (const k of ['say', 'tell']) { const f = r.hud[k].bind(r.hud); r.hud[k] = (t, ...as) => { window.__said += t + '|'; return f(t, ...as); }; }
      window.__stopAt = (g) => { const c = g.player; if (!window.__beside && c.dist > g.R.length - 90) { const q = g.race.cars.filter((o) => o !== c).sort((x, y) => Math.abs(x.dist - c.dist) - Math.abs(y.dist - c.dist))[0]; q.bot.put(c.s + 3, c.d > 0 ? c.d - 2.7 : c.d + 2.7, c.speed); q.hint = -1; window.__beside = q.name; } return false; }; await window.__lapAt(300, 0.93); window.__stopAt = null; return 1;`);
    const nose = await ev(`${GR} const f = r.frame.bind(r); r.frame = () => {}; const q = r.reel; let slow = 1; let n = 0; while (q.pass && q.t < q.pass.at && n < 2000) { f(1000 / 60, null, false); slow = Math.min(slow, q.rate); n += 1; }
      const cam = window.__downhill().hours.map.post.camera; r.aim(cam); cam.position.set(r.cam[0], r.cam[1], r.cam[2]); cam.lookAt(r.cam[3], r.cam[4], r.cam[5]); r.aim(cam); cam.updateMatrixWorld(true); const x = (k) => { const v = cam.position.clone(); const p = r.cars.bikes[k].pose; v.set(p[0], p[1] + 0.5, p[2]).project(cam); return (v.x + 1) / 2; };
      const out = { said: window.__said, by: r.nosed && r.nosed.by, name: window.__beside, pass: q.pass && q.pass.nose, slow, page: document.querySelector('.gt-res').getBoundingClientRect().right / window.innerWidth, at: r.nosed ? [x(r.me), x(r.nosed.k)] : [] }; r.frame = f; delete r.frame; return out;`);
    check('two cars over the line together is a photo finish, said with who and by how much', /Photo finish!/.test(nose.said) && nose.said.includes(nose.name) && Math.abs(nose.by) < 0.1, JSON.stringify([nose.said, nose.by, nose.name]));
    check('and the film behind the results is of it, slowed, both cars clear of the page', nose.pass && nose.slow < 0.15 && nose.at.every((x) => x > nose.page && x < 1), JSON.stringify([nose.slow, nose.page, nose.at]));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* The light a circuit is raced in, off the garage's row: every hour of it, the
 * lamps after dark, and the day put back as it was to the letter. */
async function sceneGtHours() {
  console.log('gthours: midday, overcast, dusk and night');
  const { page, ev, until } = await garaged({ width: 960, height: 540, seed: [STEAM_SEED] });
  /* the picture's middle, where the road ahead is, and the whole of it */
  const look = `const look = () => { const m = window.__downhill().hours.map; const r = m.post.renderer; const gl = r.getContext(); m.updateShadowFocus(m.post.camera.position); r.shadowMap.needsUpdate = true; m.post.render();
    const w = gl.drawingBufferWidth; const h = gl.drawingBufferHeight; const d = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
    const mean = (x0, x1, y0, y1) => { let t = 0; let n = 0; for (let y = Math.floor(y0 * h); y < y1 * h; y += 3) for (let x = Math.floor(x0 * w); x < x1 * w; x += 3) { const i = (y * w + x) * 4; t += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n += 1; } return t / n; };
    return { all: mean(0, 1, 0, 1), sky: mean(0.3, 0.7, 0.85, 1), road: mean(0.43, 0.57, 0.46, 0.52) }; };`;
  const state = "const m = window.__downhill().hours.map; const L = []; m.scene.traverse((o) => { if (o.isLight) L.push(o.color.getHexString(), o.intensity.toFixed(3)); }); return JSON.stringify([m.post.ink.mat.fragmentShader.length, m.post.grade.mat.fragmentShader.length, L, m.scene.fog.color.getHexString(), m.scene.children.filter((o) => o.material && o.material.uniforms && o.material.uniforms.uTop).map((o) => ['uTop', 'uMid', 'uHaze', 'uFog'].map((k) => o.material.uniforms[k].value.getHexString())), m.post.grade.mat.uniforms.uSaturation.value, window.__downhill().hours.sky.sun.at]);";
  try {
    const day = await ev(state);
    const names = [];
    const turn = `${GR} const i = r.rowsOf().findIndex((q) => q.name === 'Light'); r.sheet.turn(i, 1); return r.rowsOf()[i].value;`;
    const seen = {};
    await ev(`${GR} r.prefs.help = 0; r.prefs.rivals = 0; return 1;`);
    for (let i = 0; i < 5; i += 1) {
      const hour = await ev(`${GR} return r.prefs.hour;`);
      names.push(await ev(`${GR} return r.rowsOf().find((q) => q.name === 'Light').value;`));
      /* on the straight, the lens behind the car */
      await ev(`${GR} r.start(true); r.race.placeCar(r.player, 300, 0, 50); r.camPos = null; r.look.ready = false; for (let k = 0; k < 20; k += 1) r.frame(1000 / 60, null, false); return 1;`);
      /* the page's own frame puts the lens there: read before it on a busy
       * machine, the picture is the garage's and has no road in it */
      const there = await until(`${GR} const c = window.__downhill().hours.map.post.camera.position; return Math.hypot(c.x - r.player.x, c.z - r.player.z) < 20;`, 15000);
      if (!there) check(`the lens is behind the car at ${hour}`, false);
      seen[hour] = await ev(`${look} return look();`);
      if (hour === 'night') {
        const lit = seen.night.road;
        const dark = await ev(`${look} const u = window.__downhill().hours.map.post.ink.mat.uniforms.uGtBeam || window.__downhill().hours.map.post.grade.mat.uniforms.uGtBeam; const was = u.value.clone(); u.value.set(0, 0, 0); const a = look(); u.value.copy(was); return a;`);
        check('the lamps light the road ahead, and nothing of the sky', lit > dark.road * 1.6 && Math.abs(seen.night.sky - dark.sky) < 0.6, `road ${dark.road.toFixed(0)} to ${lit.toFixed(0)}, sky ${dark.sky.toFixed(0)} to ${seen.night.sky.toFixed(0)}`);
        check('and there is a light on in the pit building', await ev("const a = window.__downhill().hours.map.scene.getObjectByName('windows').geometry.attributes.dhSz.array; for (let q = 2; q < a.length; q += 4) if (a[q] % 8 < 4) return false; return a.length > 0;"));
      }
      await ev(`${GR} r.garage(); return 1;`);
      await ev(turn);
    }
    check('the Light row goes round the five of them', names.join(', ') === 'Golden hour, Midday, Overcast, Dusk, Night', names.join(', '));
    check('and each is as bright as it says', seen.night.all < seen.dusk.all * 0.8 && seen.dusk.all < seen.own.all * 0.8 && seen.midday.sky > seen.dusk.sky, Object.entries(seen).map(([k, v]) => `${k} ${v.all.toFixed(0)}`).join(', '));
    check('back round to the first, the day is what it was', await ev(state) === day);
    await ev(`${GR} r.prefs.hour = 'night'; r.changed(); return 1;`);
    check('it is kept', await ev("return JSON.parse(localStorage.getItem('webfpv.gt.prefs.v1')).hour") === 'night');
    await ev(`${GR} [...document.querySelectorAll('.gs.is-setup .gs-acts button')].find((b) => b.textContent === 'Drift cars').click(); return 1;`);
    check('the drift cars get the light they were last driven in, and not that of the race', await until("return window.__downhill().wheels === 'drift' && window.__downhill().hours.hour === 'own';", 60000));
    const errs = pageErrors(page);
    check('no errors on the page, nor from a shader', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* With the ink on, the car is driven with a pen of its own, made when the seat
 * is taken (flatPen in src/render/comic.js). Turned to night after that, the
 * lamps were laid on the other pen and lit nothing, on Medium and High, while
 * the scene above, which is drawn on Low, was well. */
async function sceneGtLamps() {
  console.log('gthours: turned to night in the garage, on High');
  const seed = "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ hasFlown: true, graphics: 'high', graphicsAuto: false }));";
  const { page, ev, until } = await garaged({ width: 960, height: 540, seed: [STEAM_SEED, seed] });
  const road = `const road = () => { const m = window.__downhill().hours.map; const r = m.post.renderer; const gl = r.getContext(); m.post.render();
    const w = gl.drawingBufferWidth; const h = gl.drawingBufferHeight; const d = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
    let t = 0; let n = 0; for (let y = Math.floor(0.46 * h); y < 0.52 * h; y += 2) for (let x = Math.floor(0.43 * w); x < 0.57 * w; x += 2) { const i = (y * w + x) * 4; t += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n += 1; } return t / n; };`;
  try {
    check('its seat is made in the garage, not when Race is pressed', await until(`${GR} return r.state === 'garage' && Boolean(r.cockpit) && r.cockpitOf === r.seatFor && !r.cockpit.group.visible && r.cars.bikes[r.me].car.shell.visible;`, 20000));
    check('it is the pen of a car that draws', await ev('const p = window.__downhill().hours.map.post; return p.enabled.ink && Boolean(p.lie) && p.ink.quad.material === p.lie;'));
    await ev(`${GR} r.prefs.help = 0; r.prefs.rivals = 0; const i = r.rowsOf().findIndex((q) => q.name === 'Light'); for (let k = 0; k < 5 && r.prefs.hour !== 'night'; k += 1) r.sheet.turn(i, 1);
      r.start(true); r.race.placeCar(r.player, 300, 0, 50); r.camPos = null; r.look.ready = false; for (let k = 0; k < 20; k += 1) r.frame(1000 / 60, null, false); return 1;`);
    const there = await until(`${GR} const c = window.__downhill().hours.map.post.camera.position; return Math.hypot(c.x - r.player.x, c.z - r.player.z) < 20;`, 15000);
    if (!there) check('the lens is behind the car', false);
    const [lit, dark] = await ev(`${road} const u = window.__downhill().hours.map.post.ink.mat.uniforms.uGtBeam; const a = road(); const was = u.value.clone(); u.value.set(0, 0, 0); const b = road(); u.value.copy(was); return [a, b];`);
    check('the lamps light the road ahead', lit > dark * 1.6, `road ${dark.toFixed(0)} to ${lit.toFixed(0)}`);
    const errs = pageErrors(page);
    check('no errors on the page, nor from a shader', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* What a race says, all of it at once, and what of it lies on what. */
const GT_LIES = `${GR} const H = r.hud; H.fit(); document.querySelector('.gt').classList.remove('is-dry'); const put = [['is-watched', '.gt .is-watched, .gt.is-watched'], ['on', '.gt .gt-plate.on']].map(([c, q]) => [c, [...document.querySelectorAll(q)]]); for (const [c, l] of put) l.forEach((e) => e.classList.remove(c)); const tyred = H.tyres.hidden; H.tyres.hidden = false; const out = [];
          const words = [['Last lap!', 'Marlow brakes late: cover the inside', 'Drag on the left to steer. Go and Brake are on the right.', 'The car is yours at GO!'],
            ['\u041f\u043e\u0441\u043b\u0435\u0434\u043d\u0438\u0439 \u043a\u0440\u0443\u0433!', 'Marlow \u0442\u043e\u0440\u043c\u043e\u0437\u0438\u0442 \u043f\u043e\u0437\u0434\u043d\u043e: \u043f\u0440\u0438\u043a\u0440\u043e\u0439 \u0432\u043d\u0443\u0442\u0440\u0435\u043d\u043d\u044e\u044e', '\u0412\u0435\u0434\u0438 \u043f\u0430\u043b\u044c\u0446\u0435\u043c \u0441\u043b\u0435\u0432\u0430, \u0447\u0442\u043e\u0431\u044b \u0440\u0443\u043b\u0438\u0442\u044c. \u0413\u0430\u0437 \u0438 \u0442\u043e\u0440\u043c\u043e\u0437 \u0441\u043f\u0440\u0430\u0432\u0430.', '\u041d\u0430 GO! \u043c\u0430\u0448\u0438\u043d\u0430 \u0442\u0432\u043e\u044f!']];
          const see = ['.gt-slip', '.gt-tower', '.gt-lights', '.gt-call.on', '.gt-note', '.gt-tip', '.gt-delta', '.gt-gear', '.gt-tyres', '.gt-map', '.gt-speed b', '.ac', '.gt-t-cam', '.gt-t-back', '.gt-t-gas', '.gt-t-brake'];
          const box = (e) => { if (e.matches('.gt-call, .gt-speed b')) { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); } return e.getBoundingClientRect(); };
          const look = (when) => { const on = see.map((c) => document.querySelector('.gt ' + c)).filter((e) => e && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width); const at = on.map(box);
            for (let i = 0; i < on.length; i += 1) { if (at[i].left < -2 || at[i].right > innerWidth + 2 || at[i].bottom > innerHeight + 2) out.push(when + ': off, ' + on[i].className); for (let j = i + 1; j < on.length; j += 1) { const [a, b] = [at[i], at[j]]; const x = Math.min(a.right, b.right) - Math.max(a.left, b.left); const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 5 && y > 5) out.push(when + ': ' + on[i].className + ' on ' + on[j].className + ' ' + Math.round(x) + 'x' + Math.round(y)); } } };
          for (const [call, note, tip, yours] of words) {
            H.lights.hidden = false; H.call.className = 'gt-call'; H.delta.hidden = true; H.note.hidden = true; H.tip.hidden = false; H.tip.textContent = tip; look('lights');
            H.lights.hidden = true; H.note.hidden = false; H.note.className = 'gt-note'; H.note.textContent = yours; look('rolling');
            H.call.className = 'gt-call on'; H.call.style.transition = 'none'; H.call.textContent = call; H.note.hidden = true; look('go');
            H.tip.hidden = true; H.note.hidden = false; H.note.textContent = note; H.delta.hidden = false; H.delta.textContent = '+0.61'; look('race');
          }
          H.call.className = 'gt-call'; H.call.style.transition = ''; H.note.hidden = true; H.delta.hidden = true; for (const [c, l] of put) l.forEach((e) => e.classList.add(c)); H.tyres.hidden = tyred; return out.join(', ');`;

async function sceneGtTouch() {
  for (const [w, h] of [[844, 390], [1024, 768], [390, 844]]) {
    console.log(`gttouch: the race car on the glass at ${w} by ${h}`);
    const { page, ev, until } = await garaged({ width: w, height: h, touch: true, seed: [KNOWS] });
    const q = (c) => `const e = document.querySelector('${c}'); if (!e) return null; const b = e.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2; const t = document.elementFromPoint(x, y); return { x, y, w: b.width, h: b.height, on: b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1, top: Boolean(t && (t === e || e.contains(t))), hit: t ? t.className : '' };`;
    const fits = () => ev("const p = document.querySelector('.gt .gs'); const b = p.getBoundingClientRect(); const s = getComputedStyle(p); const all = [...p.querySelectorAll('button')].map((e) => e.getBoundingClientRect()); return { on: b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1, scroll: /auto|scroll/.test(s.overflowY) || p.scrollHeight <= p.clientHeight + 1, small: all.filter((r) => r.height && r.height < 28).length, box: [b.left, b.top, b.right, b.bottom].map(Math.round).join(' ') };");
    try {
      const g = await fits();
      check('the garage is on the glass, with buttons a thumb can hit', g.on && g.scroll && !g.small, JSON.stringify(g));
      await ev(`${GR} r.start(true); return 1;`);
      await sleep(400);
      const at = {};
      for (const [k, c] of [['wheel', '.gt-wheel'], ['gas', '.gt-t-gas'], ['brake', '.gt-t-brake'], ['cam', '.gt-t-cam'], ['back', '.gt-t-back']]) {
        at[k] = await ev(q(c));
      }
      check('the wheel, both pedals, the camera and the reset are there and on top', Object.values(at).every((a) => a && a.on && a.top && a.w >= 44 && a.h >= 30), JSON.stringify(at));
      /* what is read is clear of what is pressed, and of the lamps */
      const over = (list) => ev(`const box = (c) => { const e = document.querySelector(c); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const b = e.getBoundingClientRect(); return b.width ? b : null; }; return ${JSON.stringify(list)}.filter(([a, b]) => { const p = box(a); const q = box(b); return !p || !q || (p.left < q.right - 2 && q.left < p.right - 2 && p.top < q.bottom - 2 && q.top < p.bottom - 2); }).map((q) => q.join(' and '));`);
      await snap(page, `gt-touch-${w}`);
      const hid = await over([['.gt-speed b', '.gt-t-brake'], ['.gt-speed b', '.gt-t-gas'], ['.gt-gear', '.gt-t-brake']]);
      check('the speed and the gear are clear of the pedals', hid.length === 0, hid.join(', '));
      await ev(`${GR} r.prefs.rivals = 5; r.start(false); return 1;`);
      await until(`${GR} return r.race.lights >= 2;`, 20000);
      await snap(page, `gt-lights-${w}`);
      const dark = await over([['.gt-tip', '.gt-lights'], ['.gt-tip', '.gt-slip'], ['.gt-tip', '.gt-t-gas'], ['.gt-lights', '.gt-slip'], ['.gt-lights', '.gt-tower'], ['.gt-slip', '.gt-t-back'], ['.gt-tip', '.gt-speed b']]);
      check('the first tip leaves the start lights, the place and the pedals to be seen', dark.length === 0, dark.join(', '));
      /* and nothing that is said on the road lies on anything else, in English
       * or in the longest of the languages. How to steer lay on GO!, and with
       * the phone upright a tip lay on one's place and lap, the gap was behind
       * Camera and the chip for the help was on the gear. */
      await ev(`${GR} r.lesson = null; r.__hold = r.frame; r.frame = () => {}; return 1;`);
      for (const [pw, ph] of { 844: [[844, 390], [667, 375], [1024, 768], [1180, 820]], 390: [[390, 844], [390, 664], [768, 1024], [820, 1180]] }[w] || [[w, h]]) {
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: pw, height: ph, deviceScaleFactor: 1, mobile: true }, page.sessionId);
        await until(`return innerWidth === ${pw} && innerHeight === ${ph};`, 5000);
        await sleep(250);
        const lies = await ev(GT_LIES);
        check(`nothing said on the road lies on anything at ${pw} by ${ph}`, lies === '', lies);
      }
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
      await until(`return innerWidth === ${w};`, 5000);
      await ev(`${GR} r.frame = r.__hold; r.hud.fit(); return 1;`);
      await ev(`${GR} r.start(true); return 1;`);
      await sleep(300);
      const plates = await ev("return [...document.querySelectorAll('.touch-plate')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && getComputedStyle(e).visibility !== 'hidden'; }).length");
      check('and the quad\'s thumb plates are put away', plates === 0, String(plates));
      const touch = (type, points) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points }, page.sessionId);
      const gas = { x: at.gas.x, y: at.gas.y, id: 1 };
      const v0 = await ev(`${GR} return r.player.speed;`);
      await touch('touchStart', [gas]);
      await touch('touchStart', [gas, { x: at.wheel.x, y: at.wheel.y, id: 2 }]);
      await touch('touchMove', [gas, { x: at.wheel.x + 50, y: at.wheel.y, id: 2 }]);
      check('a thumb on Go and one on the wheel are both felt', await until(`${GR} const t = r.hands.touch; return t.gas && t.steer > 0.4 && r.hands.input.throttle > 0.05;`, 5000));
      check('and the car goes', await until(`${GR} return r.player.speed > ${v0} + 1;`, 20000), String(await ev(`${GR} return r.player.speed;`)));
      await touch('touchEnd', []);
      check('thumbs off lets go of both', await until(`${GR} const t = r.hands.touch; return !t.gas && t.steer === 0;`, 5000));
      await touch('touchStart', [gas]);
      await until(`${GR} return r.hands.touch.gas;`, 3000);
      await ev("document.querySelector('.gt-t-gas').dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 5 })); return 1;");
      check('and a thumb taken away lets the pedal go', await ev(`${GR} return !r.hands.touch.gas;`));
      await touch('touchEnd', []);
      await ev(`${GR} r.prefs.rivals = 9; r.prefs.level = 0; r.start(false); r.laps = 1; r.race.laps = 1; window.__stopAt = null; await window.__lapAt(200, 0.93); return 1;`);
      await until("return Boolean(document.querySelector('.gt-res'))", 5000);
      /* (once it has popped in: on its way it is a little off its place) */
      await sleep(300);
      await until("return document.querySelector('.gt .gs').getAnimations().every((a) => a.playState !== 'running');", 5000);
      const f = await fits();
      await snap(page, `gt-touch-results-${w}`);
      check('the results are on the glass too', f.on && f.scroll && !f.small, JSON.stringify(f));
      const mine = "const [a, b] = ['b', 'span:last-child'].map((q) => document.querySelector(`.gt-table .is-me ${q}`).getBoundingClientRect()); return [a, b].every((r) => document.elementFromPoint(r.left + 4, r.top + r.height / 2)?.closest('.is-me'));";
      check('and one\'s own line in them is not left behind the buttons', await until(mine, 9000), await ev("return document.querySelector('.gt-res .gs-title').textContent;"));
      /* on the smallest there is on its side, where it read Add your ... */
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: true }, page.sessionId);
      await sleep(700);
      check('and the button for a flag says all it has to', await ev("const b = document.querySelector('.gt-res .ride-b-flag'); return !b || (b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1);"), await ev("const b = document.querySelector('.gt-res .ride-b-flag'); return b ? [b.textContent, b.scrollWidth, b.clientWidth].join(' ') : 'none';"));
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
      await sleep(400);
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/* The two questions every scene asks a page. */
/*
 * THE PAUSE IS ONE LIST FOR EVERY GAME ON THE GROUND (GROUND in
 * src/ui/ui.js): the same rows, in the same order, with the same words.
 */
const PAUSE_ROWS = /^Resume, Start again, (Set up, )?Film it, Change track, Leave, While you play, (Camera, Assists, |Assists, (How much help, |ABS, Traction control, )?Camera, )((Steady cam|Arrows on the road|Waves|Gears), )?(Controls, )?((Your best beside you|Beside you), )?(Best laps, )?Settings$/;

/*
 * THE REST OF THE SIMULATOR BESIDE THE GAMES: what a pilot who came to fly
 * meets of them. Freestyle opens on places to fly in, a place picked from it
 * loads behind the page's own screen and not a driving game's, a wheel on the
 * desk is named where joysticks are chosen, and on a small phone the tag that
 * says what a game is is not under the game's name.
 */
async function sceneFit() {
  console.log('fit: the menus of a pilot who came to fly, on a small phone');
  const page = await openPage({
    root: ROOT,
    width: 360,
    height: 640,
    url: '/index.html',
    seed: [`localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true }));
      const rig = { id: 'MOZA R9 Base (Vendor: 346e Product: 0002)', index: 0, connected: true, mapping: '', timestamp: 1, axes: [0, -1, -1, 0], buttons: [] };
      navigator.getGamepads = () => [rig];
      window.__dress = [];
      document.addEventListener('DOMContentLoaded', () => {
        const l = document.getElementById('loading');
        new MutationObserver(() => window.__dress.push(l.className)).observe(l, { attributes: true, attributeFilter: ['class'] });
      });`],
  });
  const { ev, until } = asks(page);
  const up = (id) => `const m = window.__map ? window.__map() : null; return Boolean(m && m.ready && m.id === '${id}' && getComputedStyle(document.getElementById('loading')).display === 'none');`;
  try {
    await until('return Boolean(window.__shellReady && window.__ui && window.__ui.onGate());', 150000);
    await ev("window.__ui.act('gate-games'); return 1;");
    await sleep(1500);
    const over = await ev(`const out = []; for (const c of document.querySelectorAll('.gate-page-games .gate-card')) { const k = c.querySelector('.gate-card-kicker'); const n = c.querySelector('.gate-card-name'); if (!k || !n || !k.offsetParent) continue; const a = k.getBoundingClientRect(); for (const e of [n, ...n.querySelectorAll('canvas')]) { const b = e.getBoundingClientRect(); /* the lettering's canvas has a margin of its own round the ink */ const top = e === n ? b.top : b.top + b.height * 0.12; if (top < a.bottom - 1) { out.push(n.textContent + ' ' + Math.round(a.bottom - top)); break; } } } return { cards: document.querySelectorAll('.gate-page-games .gate-card').length, out };`);
    check('no name is over its card\'s tag at 360 by 640', over.cards > 5 && over.out.length === 0, `${over.cards} cards: ${over.out.join(', ')}`);
    /* on its side, the longest track's name lay the music over Controls */
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 667, height: 375, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(900);
    const dock = await ev(`const d = document.querySelector('.music-dock'); if (!d || d.offsetParent === null) return 'no dock'; d.querySelector('.music-title').textContent = 'Neon Gate Take 2 (the long one)'; const a = d.getBoundingClientRect(); return [...document.querySelectorAll('.gate-tool, .gate-head button, .screen-title .title-tools button')].filter((e) => e.offsetParent).concat([...document.querySelectorAll('button')].filter((e) => /^(Settings|Controls)$/i.test(e.textContent.trim()) && e.offsetParent)).filter((e) => { const b = e.getBoundingClientRect(); return !(b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom); }).map((e) => e.textContent.trim()).join() || 'clear ' + Math.round(a.top);`);
    check('the music is over nothing that can be pressed, on a phone on its side', /^clear /.test(dock), dock);
    await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: false }, page.sessionId);
    await sleep(600);
    const stick = await ev("const u = window.__ui; u.act('controls'); await new Promise((q) => setTimeout(q, 300)); let r = u.items().find((i) => i.label === 'Choose joystick'); if (!r) { u.show('pilot'); r = u.items().find((i) => i.label === 'Choose joystick'); } return r ? r.note : u.screen;");
    check('a wheel on the desk is named beside Choose joystick', /^MOZA R9 Base is for driving\./.test(stick), stick);
    const list = await ev("const u = window.__ui; u.show('title'); u.act('way-freestyle-5inch'); for (let i = 0; i < 60 && !u.pickerLib; i += 1) await new Promise((q) => setTimeout(q, 250)); return u.pickerLib ? u.pickerLib.sortShelf(u.pickerEntries(), 'maps', 'rated').official.map((e) => e.item.action.slice(4)) : [u.screen];");
    const games = new Set(ALL_MAPS.filter((m) => /^(gt|dh|surf$|drift$|dock$|ekimae$)/.test(m.id)).map((m) => m.id));
    check('Freestyle opens on places to fly in, with the games\' tracks after them', list.length > 20 && list.slice(0, 20).every((id) => !games.has(id)) && list.some((id) => games.has(id)), list.join());
    await ev("const u = window.__ui; window.__dress.length = 0; u.pickerAction('fly', u.pickerEntries().find((e) => e.item.action === 'map:dhsteps')); return 1;");
    await answerQuadPicker(page, 12000).catch(() => {});
    check('a hill picked to fly on is loaded', await until(up('dhsteps'), 170000));
    const plain = await ev('return window.__dress;');
    check('behind the page\'s own loading screen', !plain.some((c) => /is-ride/.test(c)), plain.join('|'));
    const key = (type) => page.cdp.send('Input.dispatchKeyEvent', { type, key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }, page.sessionId);
    await until("return window.__ui.screen === 'flight' && window.__craftState().landed === true;", 15000);
    await sleep(600);
    check('and it waits on the deck, whatever the wheel\'s pedals say', await ev('return window.__craftState().landed === true;'));
    await key('keyDown');
    check('W flies it', await until('return window.__craftState().landed === false;', 15000), await ev('return window.__ui.screen;'));
    await key('keyUp');
    await ev("const u = window.__ui; u.act('title'); await new Promise((q) => setTimeout(q, 600)); window.__dress.length = 0; performance.clearResourceTimings(); u.rideAsk = true; u.playMapGame('surf', false); return 1;");
    check('and a player on the way into the surf', await until(up('surf'), 170000), await ev('return window.__ui.screen;'));
    const dressed = await ev('return window.__dress;');
    check('has the game\'s', dressed.some((c) => /is-ride/.test(c)), dressed.join('|'));
    const sets = await ev("const at = (t) => performance.getEntriesByType('resource').filter((e) => e.name.includes(t)); const cover = at('/src/ui/ridecover.js')[0]; const map = at('/src/maps/surf/').map((e) => e.startTime); return { cover: cover ? Math.round(cover.responseEnd) : -1, map: map.length ? Math.round(Math.min(...map)) : -1 };");
    check('and the wave\'s own files did not wait for its picture', sets.map > 0 && sets.cover > 0 && sets.map <= sets.cover, JSON.stringify(sets));
  } finally {
    await page.close();
  }
}

/* The Leaderboard's page loads when it is asked for. Asked for and left in
 * the same breath, it came up over the menu (the random tester, 2026-12-25). */
async function sceneListLate() {
  for (const [id, card] of [['surf', 'mg-surf'], ['gtring', 'mg-gtring']]) {
    console.log(`listlate: the Leaderboard asked for on the way out, ${id}`);
    const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1' });
    const { ev, until } = asks(page);
    const over = async (what) => {
      await until("return window.__ride() === null && window.__ui.screen === 'title' || Boolean(document.querySelector('.gl'));", 15000);
      await sleep(2500);
      const s = await ev("return [window.__ui.screen, document.querySelectorAll('.gl').length, document.body.className];");
      check(`${what}: no list comes up over the menu`, s[0] === 'title' && s[1] === 0 && !s[2].includes('is-lists'), s.join(' / '));
    };
    const pick = async () => {
      await ev("window.__ui.act('gate-games'); return 1;");
      await until("return window.__ui.gatePageNow() === 'games'", 8000);
      await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
      await until("return Boolean(document.querySelector('.tp-page .tp-board'));", 30000);
      await sleep(400);
    };
    const press = (word) => `[...document.querySelectorAll('.gs .gs-acts button')].find((b) => b.textContent === '${word}').click();`;
    try {
      await until("return Boolean(window.__shellReady && window.__ui && window.__ui.screen === 'title');", 150000);
      await pick();
      await ev("document.querySelector('.tp-page .tp-board').click(); [...document.querySelectorAll('.tp-page button')].find((b) => b.textContent === 'Back').click(); return 1;");
      await over('off the track page');
      await pick();
      await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
      await until("return Boolean(window.__ride() && document.querySelector('.gs.is-setup .gs-go'));", 150000);
      await sleep(400);
      await ev(`${press('Leaderboard')} ${press('Leave')} return 1;`);
      await over('off the set up page');
      check('no errors on the page', pageErrors(page).length === 0, pageErrors(page).slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/* What every game on the ground has the same (docs/mini-games-pattern.md):
 * its set up page with every button inside the window, whatever its height,
 * and what the pause list says beside each row. */
async function scenePattern() {
  for (const [id, first] of [['dhsteps', 'Ride'], ['surf', 'Surf'], ['drift', 'Drive'], ['gtring', 'Race']]) {
    console.log(`pattern: the set up page on ${id}`);
    const page = await openPage({ root: ROOT, width: 1280, height: 800, url: `/index.html?map=${id}&craft=5inch&fly=1&unlock=1` });
    const { ev, until } = asks(page);
    try {
      await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${id}');`, 150000);
      await answerQuadPicker(page);
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev("window.__ui.onRide('start'); return 1;");
      check('it starts on its set up page', await until("return Boolean(window.__ride && window.__ride() && document.querySelector('.gs.is-setup .gs-go'));", 60000));
      const has = await ev("const r = window.__ride(); return { setUp: typeof r.setUp, values: r.pauseValues ? Object.keys(r.pauseValues()) : [] };");
      check('with a camera and what it is set to for the pause list', has.setUp === 'function' && has.values.includes('ride-cam'), JSON.stringify(has));
      const go = await ev("return [...document.querySelectorAll('.gs.is-setup .gs-acts button')].map((b) => b.textContent);");
      check('its yellow button is the verb, and the way out is the last, after filming', go[0] === first && go.slice(-2).join() === 'Film it,Leave', go.join());
      check('and the Leaderboard is on it', go[go.length - 3] === 'Leaderboard', go.join());
      for (const [width, height] of [[1920, 1080], [1280, 800], [1280, 720], [1024, 600], [844, 390], [740, 360], [667, 375], [640, 320], [390, 844], [360, 640]]) {
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
        await until(`return window.innerWidth === ${width} && window.innerHeight === ${height};`, 5000);
        await sleep(300);
        /* the smallest have the rows scroll, and never the buttons under them */
        const small = height <= 320 || width < 640;
        const out = await ev(`const s = document.querySelector('.gs.is-setup'); const p = s.getBoundingClientRect(); return [...s.querySelectorAll('${small ? '.gs-acts button' : 'button'}')].filter((e) => { const b = e.getBoundingClientRect(); return b.top < Math.max(0, p.top) || b.bottom > Math.min(innerHeight, p.bottom) || b.left < p.left || b.right > p.right; }).map((e) => e.getAttribute('aria-label') || e.textContent);`);
        check(`every ${small ? 'button that starts something' : 'button'} is on it at ${width} by ${height}`, out.length === 0, out.join());
      }
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * WHAT IS LIT IS WHAT IS PRESSED, on every page of every game on the ground:
 * the Mini games page, the set up page, the pause, the results, the film and
 * its last card, first by a game pad and nothing else and then by the
 * keyboard and nothing else. The four games answered their results in four
 * ways, a pad could not pause any of them, and the film's last card lit one
 * button and pressed another (the review of 2026-12-23).
 */
const LOW_SEED = "localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframeAsked: true, musicLevel: 0 }));";
/* Every button that is pressed, by its words, and the one that is lit. */
const WATCH = `window.__pressed = []; window.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) window.__pressed.push(b.textContent); }, true);
  window.__lit = () => { const u = window.__ui; if (u.screen === 'paused') return (u.items()[u.cursor] || {}).label;
    const q = [...document.querySelectorAll('.fs-end .is-pad, .fs-end:not([hidden]) .is-pad, .gs .is-pick, .gs.is-setup .gs-row.is-on, .gs.is-setup button.is-on')].filter((e) => e.offsetParent);
    const f = q.find((e) => e.closest('.fs')) || q[0]; return f ? (f.classList.contains('gs-row') ? 'row ' + f.firstChild.textContent : f.textContent) + (q.length > 1 && !q.find((e) => e.closest('.fs')) ? ' and ' + (q.length - 1) + ' more' : '') : ''; };`;

async function sceneHands(map, card, verb) {
  console.log(`hands: every page of ${map} by a pad alone, then by the keys alone`);
  const page = await openPage({
    root: ROOT, width: 800, height: 450, url: '/index.html?unlock=1', seed: [PAD_SEED, LOW_SEED, WATCH],
  });
  const { ev, until } = asks(page);
  const wait = 'await new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k)));';
  const push = (what) => ev(`const P = window.__pad; const set = (on) => { ${what} P.timestamp += 1; }; ${wait} set(true); ${wait} set(false); ${wait} return window.__lit();`);
  const hit = (i) => push(`P.buttons[${i}].pressed = on; P.buttons[${i}].value = on ? 1 : 0;`);
  const stick = (i, v) => push(`P.axes[${i}] = on ? ${v} : 0;`);
  const BUTTON = {
    a: 0, b: 1, start: 9, up: 12, down: 13, left: 14, right: 15,
  };
  const PAD = {
    name: 'pad', go: () => hit(BUTTON.a), back: () => hit(BUTTON.b), pause: () => hit(BUTTON.start), way: (k) => hit(BUTTON[k]),
  };
  const tap = async (code) => {
    await page.tap(code);
    await sleep(60);
    return ev(`${wait} return window.__lit();`);
  };
  const KEYS = {
    name: 'keyboard', go: () => tap('Enter'), back: () => tap('Escape'), pause: () => tap('Escape'), way: (k) => tap(`Arrow${k[0].toUpperCase()}${k.slice(1)}`),
  };
  const lit = () => ev('return window.__lit();');
  /* to the button with those words, the way it lies, and never past where the
   * light can go */
  const walk = async (H, to) => {
    for (const k of ['down', 'right', 'right', 'right', 'right', 'down', 'left', 'left', 'left', 'left', 'up', 'right', 'right', 'right', 'right']) {
      const on = await lit();
      if (on === to) {
        return true;
      }
      /* (left and right on a row turn it: the walk went by Track and the race
       * after it was on another circuit, still loading when it was looked for) */
      if ((k === 'left' || k === 'right') && /^row /.test(String(on))) {
        continue;
      }
      await H.way(k);
    }
    return await lit() === to;
  };
  const up = (sel) => until(`const e = [...document.querySelectorAll('${sel}')].find((q) => q.offsetParent); return Boolean(e);`, 15000);
  const listening = () => until('const g = window.__ui.padGate; return !g.hot || !g.settling;', 8000);
  const S = 'window.__ui.screen';
  try {
    await until("return Boolean(window.__shellReady && window.__ui.onGate())", 120000);
    /* a machine this slow is offered a smaller picture in the pause, a row of
     * its own between two that are counted here */
    await ev("Object.defineProperty(window.__ui, 'perfOffer', { get: () => null, set() {} }); return 1;");
    await ev("window.__ui.act('gate-games'); return 1;");
    await until("return window.__ui.gatePageNow() === 'games'", 8000);
    await sleep(900);
    const at = () => ev("const u = window.__ui; const on = [...document.querySelectorAll('.gate-card.on')].filter((e) => e.offsetParent); return on.length === 1 ? (/gate-card-(mg-[a-z]+)/.exec(on[0].className) || [])[1] : on.length + ' lit';");
    await ev("window.__ui.setCursor(0); return 1;");
    const one = await at();
    await hit(BUTTON.right);
    const two = await at();
    await stick(1, 1);
    const under = await at();
    await stick(0, -1);
    const side = await at();
    await hit(BUTTON.up);
    check('the D-pad and the left stick walk the mini games the way they point', one === 'mg-gtring' && two === 'mg-drive' && under === 'mg-ribbon' && side === 'mg-dogfight' && await at() === 'mg-gtring', [one, two, under, side, await at()].join());
    await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); return 1;`);
    await hit(BUTTON.a);
    check('A opens the card on its tracks', await until("return Boolean(document.querySelector('.tp-page'))", 20000));
    await sleep(700);
    {
      const on = () => ev("return document.activeElement.textContent;");
      const onCard = () => ev("return document.activeElement.classList.contains('tp-card');");
      for (let i = 0; i < 6 && (!i || await onCard()); i += 1) {
        await hit(BUTTON.down);
      }
      check('the D-pad goes down to the buttons under the tracks', !await onCard(), await on());
      for (let i = 0; i < 6 && !await onCard(); i += 1) {
        await hit(BUTTON.up);
      }
      check('and up again to the track, where there is more than the one', await onCard() || await ev("return document.querySelectorAll('.tp-card').length === 1;"), await on());
    }
    await hit(BUTTON.a);
    const ready = "const r = window.__ride && window.__ride(); return Boolean(r && document.querySelector('.gs.is-setup .gs-go') && getComputedStyle(document.getElementById('loading')).display === 'none');";
    if (!check('and A again is its set up page', await until(ready, 170000))) {
      return;
    }
    for (const H of [PAD, KEYS]) {
      const by = `by ${H.name}`;
      await sleep(400);
      check(`the set up page lights ${verb}, ${by}`, await lit() === verb, await lit());
      check(`and the way out is on it, one walk away, ${by}`, await walk(H, 'Leave'), await lit());
      for (let i = 0; i < 3 && await lit() !== verb; i += 1) {
        await H.way('up');
      }
      check(`up again is ${verb}, ${by}`, await lit() === verb, await lit());
      await H.go();
      check(`and what is lit is what is pressed, ${by}`, await ev('return window.__pressed.at(-1);') === verb || !await ev("return Boolean(document.querySelector('.gs.is-setup'));"));
      check(`it is being played, ${by}`, await until(`return ${S} === 'flight' && !document.querySelector('.gs.is-setup');`, 8000), await ev(`return ${S} + (document.querySelector('.gs.is-setup') ? ', on the set up page' : '') + ', pressed ' + window.__pressed.slice(-3).join(', ');`));
      await sleep(300);
      /* the pause */
      await H.pause();
      check(`it pauses, on Resume, ${by}`, await until(`return ${S} === 'paused';`, 5000) && await lit() === 'Resume', await lit());
      if (H === PAD) {
        await H.pause();
        check('and Start carries on', await until(`return ${S} === 'flight';`, 5000));
        await H.pause();
        await listening();
      }
      await H.way('down');
      check(`down is Start again, ${by}`, await lit() === 'Start again', await lit());
      /* (in the first of its two groups, over While you play: it was the
       * fourth row until Change track came in above it, 2026-12-24) */
      const near = await ev("const u = window.__ui; const at = (w) => u.items().findIndex((q) => q && q.label === w); const i = at('Leave'); const e = [...document.querySelectorAll('.menu .row, .menu [role=menuitem], .menu button')].find((q) => /^Leave/.test(q.textContent.trim())); const b = e && e.getBoundingClientRect(); return i > 0 && i < at('Camera') && i - at('Change track') === 1 && Boolean(b) && b.bottom <= innerHeight && b.top >= 0;");
      check(`and Leave is in sight on it without scrolling, ${by}`, near);
      await H.go();
      check(`which starts again, ${by}`, await until(`return ${S} === 'flight';`, 5000));
      await sleep(200);
      await H.pause();
      await until(`return ${S} === 'paused';`, 5000);
      check(`and the next pause opens on Resume all the same, ${by}`, await lit() === 'Resume', await lit());
      await listening();
      await (H === PAD ? H.back() : H.go());
      check(`from where it is carried on, ${by}`, await until(`return ${S} === 'flight';`, 5000));
      /* the results */
      /* whole, and nobody but the player stops it: every second and third wave
       * of a heat paused itself for a quarter of an hour on 2026-12-25, and a
       * run of a few seconds never saw one */
      await ev("const { env } = window.__ride(); window.__stops = []; if (!window.__waits) { window.__waits = env.pause; env.pause = (...a) => { const g = window.__ride(); window.__stops.push(`${g.state} ${Number(g.t).toFixed(2)}`); return window.__waits.apply(env, a); }; } return 1;");
      check(`a run is run, ${by}`, await ev(RUN_OUT(map)) === 'done');
      const stops = await ev('return window.__stops.join();');
      check(`and nothing paused it from the start to the end, ${by}`, stops === '', stops);
      if (!check(`and its results are up, ${by}`, await up('.gs:not(.is-setup) .gs-go'))) {
        return;
      }
      await sleep(500);
      const go = await ev("return [...document.querySelectorAll('.gs:not(.is-setup) .gs-go')].find((q) => q.offsetParent).textContent;");
      const has = await ev("return [...document.querySelectorAll('.gs:not(.is-setup) .gs-foot button')].filter((q) => q.offsetParent).map((q) => q.textContent).join();");
      check(`the same buttons in the same order, ${by}`, /^[^,]+,(Same rivals[^,]*,)?Film it,Set up,Watch your film,(Leaderboard,)?(Change track,)?(Manga page,)?Leave$/.test(has), has);
      if (H === PAD && map === 'gtring') {
        /* the windows a laptop's browser leaves: twelve cars and the Post
         * button over the yellow one, which stood on top of it */
        /* with all it can have to say: what an answer that comes late, or
         * never, adds under the table was over the fold and only now and then
         * seen here */
        await until("return Boolean(document.querySelector('.gs:not(.is-setup) .ride-b-post ~ p'));", 4000);
        for (const [width, height] of [[1366, 768], [1366, 657], [1280, 720], [1280, 585]]) {
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
          await until(`return innerWidth === ${width} && innerHeight === ${height};`, 5000);
          await sleep(250);
          const deep = await ev("const e = [...document.querySelectorAll('.gs:not(.is-setup)')].find((q) => q.offsetParent); return e.scrollHeight - e.clientHeight;");
          check(`all of a race's results are in sight at ${width} by ${height}`, deep <= 1, `${deep} px under the fold`);
        }
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 1, mobile: false }, page.sessionId);
        await until('return innerWidth === 800;', 5000);
        await sleep(300);
      }
      if (H === PAD) {
        /* the same words in the nine other languages, longer than English more
         * often than not: a button that cuts one is one nobody can read */
        for (const [width, height] of [[1280, 720], [844, 390], [667, 375], [390, 844]]) {
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
          await until(`return innerWidth === ${width} && innerHeight === ${height};`, 5000);
          await sleep(250);
          const cut = await ev(`const { keyOf } = await import('/src/i18n/i18n.js'); const out = [];
            const all = [...document.querySelectorAll('.gs:not(.is-setup) .gs-foot button')].filter((q) => q.offsetParent && !q.querySelector('*')); const was = all.map((q) => q.textContent); const lang = document.documentElement.lang;
            for (const l of ['de', 'es', 'fr', 'hi', 'ja', 'ko', 'pt-BR', 'ru', 'zh-Hans']) {
              const words = (await import('/src/i18n/lang/' + l + '.js')).default; document.documentElement.lang = l;
              all.forEach((q, i) => { q.textContent = words[keyOf(was[i])] || was[i]; });
              await new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q)));
              for (const q of all) { const r = document.createRange(); r.selectNodeContents(q); const t = r.getBoundingClientRect(); const b = q.getBoundingClientRect(); if (t.width > b.width - 6 || t.height > b.height - 4) out.push(l + ' ' + q.textContent); }
            }
            all.forEach((q, i) => { q.textContent = was[i]; }); document.documentElement.lang = lang; return out.join(', ');`);
          check(`the results' buttons hold their words in every language at ${width} by ${height}`, cut === '', cut);
        }
        await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 1, mobile: false }, page.sessionId);
        await until('return innerWidth === 800;', 5000);
        await sleep(300);
      }
      check(`with the yellow one lit, ${by}`, await lit() === go, await lit());
      check(`the film is one walk away, ${by}`, await walk(H, 'Watch your film'), await lit());
      await H.go();
      check(`and it is what is pressed, ${by}`, await ev('return window.__pressed.at(-1);') === 'Watch your film' && await until("return Boolean(document.querySelector('.fs'));", 15000));
      await sleep(400);
      const say = await ev("return document.querySelector('.fs-keys').textContent;");
      check(`the film says what works it, ${by}`, say.length > 10, say);
      await (H === PAD ? H.go() : tap('Space'));
      check(`it pauses, ${by}`, await until("return /Play$/.test(document.querySelector('.fs-play').textContent);", 4000));
      const film = map === 'drhoshi' ? 'window.__ride().take.screen' : 'window.__ride().screen';
      await ev(`${film}.over(); return 1;`);
      const yellow = await ev("const g = document.querySelectorAll('.fs-end .is-go'); return g.length === 1 ? g[0].textContent : g.length + ' yellow';");
      check(`its last card lights the one yellow button, ${by}`, await lit() === yellow && yellow === 'Watch it again', `${await lit()}, ${yellow}`);
      await H.go();
      check(`and that is what is pressed, ${by}`, await ev('return window.__pressed.at(-1);') === 'Watch it again' && await until("return document.querySelector('.fs-end').hidden;", 3000));
      await ev(`${film}.over(); return 1;`);
      if (H === KEYS) {
        await tap('Tab');
        check('Tab moves the light too', await lit() === 'Close', await lit());
      }
      check(`Close is one walk away, ${by}`, await walk(H, 'Close'), await lit());
      await H.go();
      check(`and it closes, ${by}`, await ev('return window.__pressed.at(-1);') === 'Close' && await until("return !document.querySelector('.fs');", 4000));
      await sleep(400);
      check(`back on the results, with one button lit, ${by}`, await lit() === go, await lit());
      await H.back();
      check(`back once is the light on Leave, ${by}`, await lit() === 'Leave', await lit());
      check(`${go} is lit by going up to it, ${by}`, await walk(H, go), await lit());
      if (H === PAD) {
        await H.go();
        check('and pressed is another go', await ev('return window.__pressed.at(-1);') === go && await until("return !document.querySelector('.gs-foot') || !document.querySelector('.gs-foot').offsetParent;", 5000));
        await ev("window.__ui.act('pause'); window.__ui.act('ride-garage'); return 1;");
        await until(ready, 10000);
      } else {
        await H.back();
        await H.back();
        check('back twice is the Mini games page, on its card', await until("const u = window.__ui; return u.onGate() && u.gatePageNow() === 'games' && !window.__ride();", 15000) && await until(`const u = window.__ui; return u.items()[u.cursor].card === '${card}';`, 5000), await ev('const u = window.__ui; return (u.items()[u.cursor] || {}).card;'));
      }
    }
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/*
 * THE CARS ON WHAT A PILOT MADE (src/game/anywhere/): a map with a lap in it,
 * a track, a town with room for one, and roofs with room for none. Where a
 * car stands and what the bots can get round is `npm run check:anywhere`;
 * this is the way in and out, the pages and the words.
 */
/*
 * THE ACHIEVEMENTS PAGE (src/ui/minipage.js) from each game's track page, by
 * the mouse, the keys and a pad, and shut by Escape and by B without leaving
 * the track page; then one achievement earned in each game by playing it as
 * the game's own checks do, to see the toast and the kept record.
 */
async function sceneAchievements(only = ['car', 'drift', 'bike', 'surf']) {
  const { readFileSync } = await import('node:fs');
  const open = async () => {
    const page = await openPage({
      root: ROOT, width: 1280, height: 720, url: '/index.html?unlock=1',
      seed: [`${readFileSync(new URL('./fakepad-page.js', import.meta.url), 'utf8')}
        localStorage.setItem('webfpv.settings.v3', JSON.stringify({ hasFlown: true, mode3d: true }));`],
    });
    const at = asks(page);
    await at.until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await at.ev("window.__ui.act('gate-games'); return 1;");
    await at.until("return window.__ui.gatePageNow() === 'games'", 8000);
    return { page, ...at };
  };
  const P = "document.querySelector('.tp-page')";
  const MP = "document.querySelector('.mp-page')";
  const GAMES = {
    car: ['mg-gtring', 'GT_FIRST_LAP'], drift: ['mg-drive', 'DRIFT_FIRST'], bike: ['mg-dhsteps', 'BIKE_FIRST'], surf: ['mg-surf', 'SURF_FIRST'],
  };
  for (const game of only) {
    const [card, id] = GAMES[game];
    console.log(`achievements: ${game}, from its track page`);
    const { page, ev, until } = await open();
    const pad = async (b) => {
      await ev(`const p = window.__pad; const n = window.__boot ? window.__boot().frames : 0; p.buttons[${b}] = { pressed: true, touched: true, value: 1 };
        const end = performance.now() + 3000; while (performance.now() < end && window.__boot && window.__boot().frames < n + 2) await new Promise((r) => setTimeout(r, 5));
        p.buttons[${b}] = { pressed: false, touched: false, value: 0 };
        const m = window.__boot ? window.__boot().frames : 0; while (performance.now() < end && window.__boot && window.__boot().frames < m + 3) await new Promise((r) => setTimeout(r, 5)); return 1;`);
      await sleep(60);
    };
    const inPage = () => ev(`return Boolean(${P}) && Boolean(${P}.offsetParent);`);
    const shut = async (how) => {
      await sleep(250);
      return [await until(`return !${MP};`, 4000), await inPage(), await ev("return document.activeElement ? document.activeElement.textContent : '';")];
    };
    try {
      await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
      check(`${game}: the track page is up`, await until(`return Boolean(${P});`, 30000));
      await sleep(500);
      const label = await ev("return [...document.querySelectorAll('.tp-page .qp-head .qp-btn')].map((b) => b.textContent).join(' / ');");
      check(`${game}: it has a Leaderboard and an Achievements button beside its title`, label === 'Leaderboard / Achievements', label);
      /* the lists, from the same place and before a run: its own game's, on
       * the track that is lit, and the track page still there after */
      await ev("[...document.querySelectorAll('.tp-page .tp-board')][0].click(); return 1;");
      check(`${game}: the Leaderboard opens from here`, await until("return Boolean(document.querySelector('.gl-body .gl-head span')) && document.querySelector('.gl-body .gl-head').textContent.length > 3;", 10000));
      const lit = await ev("return document.querySelector('.tp-card.is-at > b').textContent;");
      const head = await ev("return document.querySelector('.gl-body .gl-head').textContent;");
      check(`${game}: on the track that is lit`, Boolean(lit) && (lit.includes(head) || head.includes(lit)), `${head} / ${lit}`);
      /* and on an upright phone: it took the set up sheet's 90 px drop and
       * hung off the bottom */
      const size = (width, height) => page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
      await size(390, 844);
      await sleep(300);
      const sheet = await ev("const r = document.querySelector('.gl .gs').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight];");
      check(`${game}: on an upright phone the list is all on the screen`, sheet[0] >= 0 && sheet[1] <= sheet[2], sheet.join(' '));
      await size(1280, 720);
      await sleep(300);
      await page.tap('Escape');
      check(`${game}: and Escape shuts it onto the track page`, await until(`return !document.querySelector('.gl-body') && Boolean(${P}) && Boolean(${P}.offsetParent) && document.activeElement.textContent === 'Leaderboard';`, 5000), await ev("return document.activeElement ? document.activeElement.textContent : '';"));
      /* and a track looked at there is the one picked when it shuts */
      await ev("document.querySelector('.tp-page .tp-board').click(); return 1;");
      await until("return Boolean(document.querySelector('.gl .gs-row'));", 10000);
      await ev("const b = document.querySelector('.gl .gs-row').querySelectorAll('button'); b[b.length - 1].click(); return 1;");
      const other = await ev("return document.querySelector('.gl-body .gl-head').textContent;");
      await page.tap('Escape');
      await until("return !document.querySelector('.gl-body');", 5000);
      const picked = await ev("return [document.querySelector('.tp-card.is-at > b').textContent, document.activeElement.className];");
      check(`${game}: a track turned to there is picked here, with the go button lit`, other !== head && (picked[0].includes(other) || other.includes(picked[0])) && picked[1].includes('qp-fly'), `${head} -> ${other} / ${picked.join(' / ')}`);
      /* nothing of the page is fetched until the button is pressed */
      check(`${game}: nothing of the page is fetched before it is asked for`, await ev("return performance.getEntriesByType('resource').filter((e) => /minipage|miniart/.test(e.name)).length;") === 0);
      const btn = "[...document.querySelectorAll('.tp-page .qp-btn')].find((b) => b.textContent === 'Achievements')";
      /* the mouse: a real press where the button is */
      const at = await ev(`const b = ${btn}.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2];`);
      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0], y: at[1], button: 'left', clickCount: 1 }, page.sessionId);
      await page.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at[0], y: at[1], button: 'left', clickCount: 1 }, page.sessionId);
      check(`${game}: the mouse opens it, on its own game's tab`, await until(`return Boolean(${MP}) && document.querySelector('.mp-tab.is-on').textContent !== 'All';`, 10000), await ev("const t = document.querySelector('.mp-tab.is-on'); return t ? t.textContent : '';"));
      await snap(page, `achievements-${game}`);
      const cards = await ev("return document.querySelectorAll('.mp-card').length;");
      check(`${game}: with its cards`, cards >= 7, String(cards));
      /* on an upright phone the whole page is on the screen, Back and the end
       * of the list with it: it hung 250 px below, sized by all its cards */
      await size(390, 844);
      await sleep(300);
      const fit = await ev(`const r = ${MP}.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight];`);
      check(`${game}: on an upright phone it is all on the screen`, fit[0] >= 0 && fit[1] <= fit[2], fit.join(' '));
      await size(1280, 720);
      await sleep(300);
      await page.tap('Escape');
      let r = await shut();
      check(`${game}: Escape shuts it and the track page is still there, the button under the finger`, r[0] && r[1] && r[2] === 'Achievements', JSON.stringify(r));
      /* the keys: along the buttons to it, and Enter */
      await ev(`${btn.replace('[...', '[...')}.blur(); document.querySelector('.tp-page .qp-fly').focus(); return 1;`);
      let got = '';
      for (let i = 0; i < 8 && got !== 'Achievements'; i += 1) {
        await page.tap('ArrowRight');
        await sleep(120);
        got = await ev("return document.activeElement ? document.activeElement.textContent : '';");
      }
      check(`${game}: the arrows reach it`, got === 'Achievements', got);
      await page.tap('Enter');
      check(`${game}: Enter opens it`, await until(`return Boolean(${MP});`, 10000));
      await page.tap('Escape');
      r = await shut();
      check(`${game}: and Escape shuts that too, the track page still up`, r[0] && r[1], JSON.stringify(r));
      /* With the page open the keys are its own: nothing gets through to the
       * track page under it, where Enter means drive. */
      const where = () => ev(`const e = document.activeElement; return [Boolean(e && e.closest('.mp-page')), e ? e.textContent.slice(0, 30) : ''];`);
      const openByEnter = async () => {
        await ev(`${btn}.focus(); return 1;`);
        await page.tap('Enter');
        await until(`return Boolean(${MP});`, 10000);
      };
      await openByEnter();
      await page.tap('ArrowRight');
      await sleep(120);
      let f = await where();
      check(`${game}: an arrow stays on the page, on a tab`, f[0] && f[1] === 'All', JSON.stringify(f));
      await page.tap('ArrowRight');
      await page.tap('Enter');
      await sleep(250);
      f = await ev("const t = document.querySelector('.mp-tab.is-on'); return [t ? t.textContent : '', document.activeElement === t];");
      check(`${game}: Enter on a tab turns to it, and stays on it`, f[0] === 'Driving' && f[1], JSON.stringify(f));
      await page.tap('ArrowLeft');
      await page.tap('Enter');
      await sleep(250);
      const scrolled = () => ev("return document.querySelector('.mp-list').scrollTop;");
      await page.tap('ArrowDown');
      await sleep(200);
      const down = await scrolled();
      await page.tap('ArrowUp');
      await sleep(200);
      check(`${game}: down and up scroll the list`, down > 0 && await scrolled() < down, `${down} then ${await scrolled()}`);
      await ev("document.querySelector('.mp-back').focus(); return 1;");
      await page.tap('Enter');
      r = await shut();
      check(`${game}: Enter on Back shuts it and starts no game`, r[0] && r[1] && r[2] === 'Achievements', JSON.stringify(r));
      /* a pad: A on the focused button, B to shut */
      await ev('window.__plugPad(); await new Promise((r) => setTimeout(r, 1200)); return 1;');
      await ev(`${btn}.focus(); return 1;`);
      await pad(0);
      check(`${game}: A on it opens it`, await until(`return Boolean(${MP});`, 10000));
      await pad(1);
      r = await shut();
      check(`${game}: B shuts it without leaving the track page`, r[0] && r[1], JSON.stringify(r));
      /* the d-pad: right is button 15, A picks, and A on Back is only Back */
      await ev(`${btn}.focus(); return 1;`);
      await pad(0);
      await until(`return Boolean(${MP});`, 10000);
      await sleep(400);
      await pad(15);
      f = await where();
      check(`${game}: the d-pad walks its tabs`, f[0] && f[1] === 'All', JSON.stringify(f));
      await pad(0);
      await sleep(200);
      f = await ev("const t = document.querySelector('.mp-tab.is-on'); return t ? t.textContent : '';");
      check(`${game}: and A turns to one`, f === 'All', f);
      await ev("document.querySelector('.mp-back').focus(); return 1;");
      await sleep(300);
      await pad(0);
      r = await shut();
      check(`${game}: A on Back shuts it and starts no game`, r[0] && r[1] && r[2] === 'Achievements', JSON.stringify(r));
      await ev(`${btn}.focus(); return 1;`);
      await pad(0);
      await until(`return Boolean(${MP});`, 10000);
      await page.tap('Escape');
      r = await shut();
      check(`${game}: and a pad's page shuts by Escape too`, r[0] && r[1], JSON.stringify(r));
      check(`${game}: the track page still takes B afterwards`, await (async () => { await ev(`document.querySelector('.tp-page .qp-fly').focus(); return 1;`); await pad(1); return until(`return !${P};`, 5000); })());
      check(`${game}: no page errors so far`, pageErrors(page).length === 0, pageErrors(page).slice(0, 3).join(' | '));

      /* ---- earning one for real, by playing the game the way its own scene does */
      await ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${card}')); u.select(); return 1;`);
      await until(`return Boolean(${P});`, 30000);
      await sleep(500);
      await ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
      const R = 'const r = window.__ride();';
      check(`${game}: in the game`, await until(`${R} return Boolean(r && r.state);`, 180000));
      await sleep(1500);
      if (game === 'car') {
        await ev(`${DRIVE} return 1;`);
        await ev(`${R} r.start(true); return 1;`);
        await ev('window.__stopAt = (r) => r.player.lap === 2; await window.__lapAt(150); return 1;');
      } else if (game === 'drift') {
        await ev(`${R} r.begin('run'); return 1;`);
        await until(`${R} return r.state === 'run' || r.state === 'count';`, 30000);
        await sleep(1500);
        /* the award asks for a run with a slide in it (minigoals.js), which
         * nobody drives here, so the judge is told of one */
        await ev(`${R} r.held = false; r.me.judge.best = 300; r.finish(); return 1;`);
      } else if (game === 'bike') {
        await page.tap('Enter');
        await until(`${R} return !r.sheet;`, 10000);
        await ev(`${R} r.restart(); r.held = false; r.model.reset(r.course.finishS - 18); r.model.v = 9; r.state = 'run'; r.clockMs = 151000; for (let i = 0; i < 400 && r.state === 'run'; i += 1) { r.frame(1000 / 60, null, false); } return 1;`);
        check(`${game}: the line is crossed`, await until(`${R} return r.state === 'out' || r.state === 'done';`, 30000), await ev(`${R} return r.state + ' ' + r.clockMs;`));
      } else {
        await until(`${R} return Boolean(r.setup) && r.state === 'page';`, 30000);
        await page.tap('Enter');
        await until(`${R} return !r.setup;`, 10000);
        await until(`${R} return r.state === 'tow' || r.state === 'ride';`, 60000);
        await ev(`${R} const { SurfBot } = await import('/src/game/surfbot.js'); const b = new SurfBot(0.9, 5); const real = r.read;
          r.read = () => b.think(r.model, 1 / 60, r.t); let n = 0;
          while (r.state !== 'done' && n < 12000) { r.frame(1000 / 60, null, false); n += 1; if (n % 200 === 0) await new Promise((q) => setTimeout(q, 0)); }
          r.read = real; return 1;`);
      }
      const kept = await until(`const k = JSON.parse(localStorage.getItem('webfpv.mini.v1') || 'null'); return Boolean(k && k.unlocked['${id}']);`, 15000);
      check(`${game}: playing it kept ${id}`, kept, await ev("return localStorage.getItem('webfpv.mini.v1');"));
      check(`${game}: and the toast said so`, await until("return Boolean(document.querySelector('.mini-toast'));", 8000));
      check(`${game}: no page errors`, pageErrors(page).length === 0, pageErrors(page).slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

/*
 * THE TRACK PAGE (src/ui/trackpage.js), which all four games on the ground are
 * entered by: each game's door, by a pad alone, by the keys alone and by
 * touch, a locked track and the free one, a friend's code, a map a player
 * made picked and driven, and the garage's Track row.
 */
async function sceneTracks() {
  const { readFileSync } = await import('node:fs');
  const { playerMaps } = await import('./player-maps.js');
  const { TRACKS } = await import('../src/maps/tracks.js');
  const doc = playerMaps().find((q) => q.id === 'levels').doc;
  const saved = { ...JSON.parse(JSON.stringify(doc)), id: 'trk-aaaa1111', name: 'My other town' };
  const open = async (url = '/index.html', opts = {}) => {
    const page = await openPage({
      root: ROOT, width: 1280, height: 720, url, ...opts,
      seed: [`${readFileSync(new URL('./fakepad-page.js', import.meta.url), 'utf8')}
        if (!sessionStorage.seated) { sessionStorage.seated = 1; localStorage.setItem('webfpv.trackbuilder.autosave.freestyle.v1', ${JSON.stringify(JSON.stringify(doc))}); }`],
    });
    const at = asks(page);
    await at.until("return Boolean(window.__ui && window.__ui.screen === 'title' && window.__ui.onGate())", 120000);
    await at.ev("window.__ui.act('gate-games'); return 1;");
    await at.until("return window.__ui.gatePageNow() === 'games'", 8000);
    return { page, ...at };
  };
  const P = "document.querySelector('.tp-page')";
  const on = "(document.activeElement || document.body).className";
  const card = "const c = document.querySelector('.tp-card.is-at > b'); return c ? c.textContent : '';";
  const press = (ev, id) => ev(`const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === '${id}')); u.select(); return 1;`);
  const up = async ({ until }) => { const ok = await until(`return Boolean(${P});`, 30000); await sleep(450); return ok; };
  const garage = (until) => until("const r = window.__ride && window.__ride(); return Boolean(r && document.querySelector('.gs.is-setup .gs-go'));", 180000);

  console.log('tracks: each game\'s door, by the keys');
  {
    const at = await open();
    const { page, ev, until } = at;
    try {
      const early = await ev("return performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /trackpage|trackplans|gate\\/road-/.test(n)).join(' ');");
      check('nothing of the page is fetched before it is asked for', early === '', early);
      const names = await ev("return window.__ui.items().map((i) => i.label).slice(0, 5).join(', ');");
      check('the race cars\' card is not one circuit\'s name', /^GT racing,/.test(names), names);
      for (const [id, game, go, first] of [['mg-gtring', 'car', 'Race it yourself', 'Ryusei Ring'], ['mg-drive', 'drift', 'Drive it yourself', 'Hoshizaka Drift Park'], ['mg-dhsteps', 'bike', 'Ride it yourself', 'Sakamichi Steps'], ['mg-surf', 'surf', 'Surf it yourself', 'Ryujin Point']]) {
        await press(ev, id);
        check(`${game}: its card opens the page`, await up(at));
        const has = JSON.parse(await ev(`const ways = [...document.querySelectorAll('.tp-page .qp-caption .qp-btn')].map((b) => b.textContent); return JSON.stringify({ ways, name: document.querySelector('.tp-pic h3').textContent, focus: ${on}, code: Boolean(document.querySelector('.tp-code')) });`));
        check(`${game}: on the free one, with the three ways, a code and Back`, has.name === first && has.ways[0] === go && /with friends$/.test(has.ways[1]) && has.ways[2] === 'Film it' && has.ways.at(-1) === 'Back' && has.code, JSON.stringify(has));
        check(`${game}: and something has the focus`, /tp-card|qp-fly/.test(has.focus), has.focus);
        for (const [width, height] of [[1920, 1080], [1440, 810], [1024, 768], [844, 390], [390, 844]]) {
          await page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.sessionId);
          await until(`return window.innerWidth === ${width} && window.innerHeight === ${height};`, 5000);
          await sleep(250);
          const out = await ev(`const p = ${P}.getBoundingClientRect(); const all = [...document.querySelectorAll('.tp-page :is(button, input)')].filter((e) => e.offsetParent && !e.classList.contains('is-off')); return [p.left < 0 || p.right > innerWidth || p.bottom > innerHeight ? 'page' : '', ...all.filter((e) => { const b = e.getBoundingClientRect(); return b.left < p.left || b.right > p.right || b.top < p.top || b.bottom > p.bottom || (e.parentNode.className.includes('qp-caption') && b.height < 40); }).map((e) => e.textContent || e.className)].filter(Boolean).join();`);
          check(`${game}: all of it is on it at ${width} by ${height}`, out === '', out);
        }
        await page.cdp.send('Emulation.clearDeviceMetricsOverride', {}, page.sessionId);
        await sleep(300);
        await page.tap('Escape');
        check(`${game}: Escape is the Mini games page, on its card`, await until(`const u = window.__ui; return !${P} && u.gatePageNow() === 'games' && (u.items()[u.cursor] || {}).card === '${id}';`, 5000));
        await sleep(450);
      }
      /* locked: looked at, offered, and let go of */
      await press(ev, 'mg-gtring');
      await up(at);
      const moving = "[...document.querySelectorAll('.tp-pic img, .tp-pic h3')].map((e) => e.getAnimations().length).join()";
      const came = await ev(`return ${moving};`);
      /* (counted as they start: a fifth of a second is over between two looks
       * on a busy machine) */
      await ev("window.__came = new Set(); const E = Element.prototype; const was = E.animate; E.animate = function (...a) { if (this.matches('.tp-pic img, .tp-pic h3')) { window.__came.add(this.tagName); } return was.apply(this, a); }; return 1;");
      await page.tap('ArrowRight');
      /* the next track settles in: its name at once, its picture as it loads */
      check('the next track arrives, where the first came with the page', came === '0,0' && await until('return window.__came.size === 2;', 4000) && await until(`return ${moving} === '0,0';`, 3000), came);
      const shut = JSON.parse(await ev(`return JSON.stringify({ name: document.querySelector('.tp-pic h3').textContent, go: document.querySelector('.tp-page .qp-fly').textContent, slip: !document.querySelector('.tp-pic .sl-slip').hidden, on: [...document.querySelectorAll('.tp-page .qp-caption > .qp-btn')].filter((b) => getComputedStyle(b).visibility !== 'hidden').map((b) => b.textContent).join() });`));
      check('a locked track says so and its button is the shop\'s', shut.slip && shut.go === 'Get it on Steam' && shut.on === 'Get it on Steam,Back', JSON.stringify(shut));
      const got = await ev(`const id = '${TRACKS.car.find((t) => t.name === shut.name).map}'; return performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(id) && !n.includes('assets/thumbs/')).join(' ');`);
      check('and nothing of it is fetched but its picture', got === '', got);
      await page.tap('Enter');
      check('Enter on it is the offer', await until("return Boolean(document.querySelector('.sl'));", 5000));
      await page.tap('Escape');
      check('and Escape is the page again, on the same card', await until(`return !document.querySelector('.sl') && Boolean(${P});`, 5000) && await ev(card) === shut.name);
      /* a code, typed from anywhere on it */
      await ev('window.__joined = []; window.__ui.onJoinCode = (c) => window.__joined.push(c); return 1;');
      const pasted = await ev("const c = document.querySelector('.tp-code'); const d = new DataTransfer(); d.setData('text', 'Come and race: https://webfpv.org/sim/?map=gtring&room=XYZ789'); c.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); const v = c.value; c.value = ''; return v;");
      check('a whole invite link pasted into the box leaves its code there', pasted === 'XYZ789', pasted);
      await ev("document.querySelector('.tp-code').focus(); return 1;");
      await page.cdp.send('Input.insertText', { text: 'abc234' }, page.sessionId);
      await page.tap('Enter');
      check('a friend\'s code is joined', await until("return window.__joined.join() === 'ABC234';", 5000), await ev('return window.__joined.join();'));
      await sleep(450);
      /* a map a player made, off the picker's own shelf, and back */
      await ev(`const m = await import('/src/trackbuilder/storage.js'); m.saveTrack(${JSON.stringify(saved)}); return 1;`);
      await press(ev, 'mg-gtring');
      await up(at);
      for (let i = 0; i < 20 && await ev(card) !== 'Your maps and tracks'; i += 1) {
        await page.tap('ArrowRight');
      }
      check('the last card is what players made, never locked', await ev(card) === 'Your maps and tracks' && await ev("return document.querySelector('.tp-page .qp-fly').textContent;") === 'Choose a map');
      await page.tap('Enter');
      check('which is the map picker\'s own shelf', await until("const u = window.__ui; return u.screen === 'freestyle' && Boolean(u.picker) && u.pickerEntries().length >= 2;", 20000), await ev("return window.__ui.screen;"));
      const shelf = await ev("const u = window.__ui; return u.pickerEntries().map((e) => e.name + (u.driveCant(e) ? ' no' : '')).join(', ');");
      check('with the player\'s own maps first and none of ours', /^Your map, My other town/.test(shelf), shelf);
      await sleep(600);
      await page.tap('Escape');
      check('Back is the page it came from', await until(`return Boolean(${P});`, 8000) && await ev(card) === 'Your maps and tracks');
      await sleep(450);
      await page.tap('Enter');
      await until("return window.__ui.screen === 'freestyle';", 8000);
      await sleep(600);
      await ev("window.__ui.picker.select('saved:trk-aaaa1111'); return 1;");
      await page.tap('Enter');
      check('and one picked is driven, in the race cars', await garage(until) && await ev("const r = window.__ride(); return Boolean(r.here) && window.__map().id === 'built' && /My other town/.test(document.querySelector('.gs.is-setup').textContent);"));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }

  console.log('tracks: back out of a friend\'s code, to the page it was typed on');
  {
    /* a board that is not there: no room is ever reached, only its pages */
    const at = await open('/index.html?unlock=1&board=http://127.0.0.1:9');
    const { page, ev, until } = at;
    const sheet = "document.querySelector('#tg.has-modal .tg-modal')";
    const join = async () => {
      await ev("const c = document.querySelector('.tp-code'); c.value = 'ABC234'; c.focus(); return 1;");
      await page.tap('Enter');
      return until(`return !${P} && Boolean(${sheet});`, 30000);
    };
    try {
      await press(ev, 'mg-drive');
      await up(at);
      await page.tap('ArrowRight');
      const was = await ev(card);
      check('a code from the track page opens the rooms\' own pages', await join());
      await sleep(450);
      await page.tap('Escape');
      check('Back from the first of them is the track page, on the same card', await until(`return Boolean(${P}) && !${sheet};`, 8000) && await ev(card) === was, `${was}: ${await ev(card)}`);
      await sleep(450);
      await join();
      await sleep(450);
      await ev("document.querySelector('#tg [data-k=\"keep\"]')?.click(); return 1;");
      check('met, the code is tried and the board is not there', await until(`const m = ${sheet}; return Boolean(m && m.querySelector('[data-k="door"]'));`, 30000), await ev(`const m = ${sheet}; return m ? m.textContent.slice(0, 80) : 'no sheet';`));
      /* A game's page asked for the code, so the card offers Back to it
       * and not the Rooms shelf or a solo flight. */
      check('and the card offers Back, not the Rooms shelf or a solo flight', await ev(`const m = ${sheet}; return !m.querySelector('[data-k="lobby"]') && !m.querySelector('[data-k="solo"]');`));
      await sleep(450);
      await page.tap('Escape');
      check('and Back from that card is the track page too', await until(`return Boolean(${P}) && !${sheet};`, 8000) && await ev(card) === was, await ev(card));
      await sleep(450);
      await join();
      await until(`const m = ${sheet}; return Boolean(m && m.querySelector('[data-k="door"]'));`, 30000);
      await sleep(450);
      await ev(`${sheet}.querySelector('[data-k="door"]').click(); return 1;`);
      check('and so does its Back button', await until(`return Boolean(${P}) && !${sheet};`, 8000) && await ev(card) === was, await ev(card));
      await sleep(450);
      await page.tap('Escape');
      check('and Back from there is Mini games, once', await until(`return !${P} && window.__ui.gatePageNow() === 'games';`, 8000));
      await sleep(800);
      check('with no second page behind it', await ev(`return !${P} && !${sheet};`));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }

  console.log('tracks: no flash of the maps cards on the way out of a page');
  {
    /* the cards are how a one map game is flown, and the gap before its next
     * page showed them for a moment */
    const at = await open('/index.html?unlock=1');
    const { page, ev, until } = at;
    try {
      await press(ev, 'mg-gtring');
      await up(at);
      /* looked at every few milliseconds from the press to the page it asks
       * for, because it is a flash that is being looked for */
      const seen = JSON.parse(await ev(`return new Promise((done) => { const shown = new Set(); let looked = 0; const from = performance.now();
        [...document.querySelectorAll('.tp-page .qp-btn')].find((b) => b.textContent === 'Film it').click();
        const look = () => {
          const next = window.__ui.screen === 'freestyle' && document.querySelector('.qp-page');
          if (window.__ui.screen === 'freestyle') { looked += 1; }
          if (!next) for (const e of document.querySelectorAll('.screen-freestyle > *, .screen-courses > *')) if (e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden') shown.add(e.className);
          if (next || performance.now() - from > 20000) done(JSON.stringify({ next: Boolean(next), looked, shown: [...shown] })); else setTimeout(look, 4);
        };
        look(); });`));
      check('from the press to the next page none of the maps screen is drawn', seen.next && seen.looked > 0 && seen.shown.length === 0, JSON.stringify(seen));
      check('and the hiding lets go by itself', await until("return !document.documentElement.classList.contains('is-gamepassing');", 8000));
      /* and back: looked at before every paint, for the Mini games page
       * drawn with no track page on it */
      await ev("window.__bare = 0; window.__back = 0; const look = () => { const tp = document.querySelector('.tp-page'); if (window.__ui.screen === 'title' && !tp) window.__bare += 1; if (window.__ui.screen === 'title' && tp) window.__back = 1; else requestAnimationFrame(look); }; requestAnimationFrame(look); return 1;");
      await page.tap('Escape');
      const back = await until('return window.__back === 1;', 20000);
      const bare = await ev('return window.__bare;');
      check('Back from it is the track page, with no frame of Mini games on its own first', back && bare === 0, `${back} ${bare}`);
    } finally {
      await page.close();
    }
  }

  console.log('tracks: with a pad and nothing else');
  {
    const at = await open('/index.html?unlock=1');
    const { page, ev, until } = at;
    /* a button, or an axis pushed, for as long as a thumb is: the page is
     * drawn in software here and a frame can be a fifth of a second, so it is
     * let go of as soon as it has been seen */
    const pad = async (what, v = 1) => {
      await ev(`const p = window.__pad; const n = window.__boot ? window.__boot().frames : 0; ${typeof what === 'number' ? `p.buttons[${what}] = { pressed: true, touched: true, value: 1 };` : `p.axes[${what.slice(1)}] = ${v};`}
        const end = performance.now() + 3000; while (performance.now() < end && window.__boot && window.__boot().frames < n + 2) await new Promise((r) => setTimeout(r, 5));
        ${typeof what === 'number' ? `p.buttons[${what}] = { pressed: false, touched: false, value: 0 };` : `p.axes[${what.slice(1)}] = 0;`}
        const m = window.__boot ? window.__boot().frames : 0; while (performance.now() < end && window.__boot && window.__boot().frames < m + 3) await new Promise((r) => setTimeout(r, 5)); return 1;`);
      await sleep(60);
    };
    try {
      await ev('window.__plugPad(); await new Promise((r) => setTimeout(r, 1200)); return 1;');
      await press(ev, 'mg-drive');
      check('the page is up', await up(at));
      await sleep(400);
      const seen = [];
      for (const [what, v] of [[15], ['a0', 1], ['a2', 1], [14], ['a0', -1], ['a2', -1]]) {
        await pad(what, v);
        seen.push(await ev(card));
      }
      check('its arrows and both its sticks walk the tracks', new Set(seen.slice(0, 3)).size === 3 && seen[5] === 'Hoshizaka Drift Park' && seen[3] === seen[1], seen.join(', '));
      /* the cards are in rows, and under the last of them the button */
      let down = '';
      for (let i = 0; i < 6 && !/qp-fly/.test(down); i += 1) {
        await pad(13);
        down = await ev(`return ${on};`);
      }
      check('down is the yellow button', /qp-fly/.test(down), down);
      /* and along from it a friend's code, which a pad has nothing to type with */
      await ev('window.__joined = []; window.__join = window.__ui.onJoinCode; window.__ui.onJoinCode = (c) => window.__joined.push(c); return 1;');
      for (let i = 0; i < 6 && !/tp-code/.test(down); i += 1) {
        await pad(15);
        down = await ev(`return ${on};`);
      }
      await pad(0);
      check('A on an empty code asks for somewhere to type one', /tp-code/.test(down) && await until(`return !${P} && JSON.stringify(window.__joined) === '[""]';`, 5000), await ev('return JSON.stringify(window.__joined);'));
      await ev('window.__ui.onJoinCode = window.__join; return 1;');
      await sleep(600);
      await press(ev, 'mg-drive');
      await up(at);
      await sleep(400);
      await pad(12);
      await pad(1);
      check('B is Back', await until(`return !${P};`, 5000));
      await sleep(600);
      await press(ev, 'mg-drive');
      await up(at);
      await sleep(400);
      await pad(0);
      check('and A gets in the car', await garage(until) && await ev("return window.__map().id === 'drhoshi';"));
      /* the garage's own row */
      await ev("const r = window.__ride(); r.sheet.at = r.rows().findIndex((q) => q.name === 'Track'); r.sheet.draw(); return 1;");
      await sleep(300);
      await pad(0);
      check('A on the Track row opens the page over the garage', await up(at));
      check('which wants a track and nothing else', await ev("return [...document.querySelectorAll('.tp-page .qp-caption button')].map((b) => b.textContent).join();") === 'Pick this track,Back');
      await sleep(300);
      await pad(15);
      const to = await ev(card);
      await pad(0);
      check('and A picks it, back in the garage', await until(`return !${P} && Boolean(window.__ride().sheet);`, 5000) && await ev("return document.querySelector('.gs.is-setup .gs-open').textContent;") === to, to);
      check('with nothing loaded for it yet', await ev("return window.__map().id === 'drhoshi' && window.__ride().state === 'garage';"));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }

  console.log('tracks: by touch, on a phone held upright');
  {
    const at = await open('/index.html?unlock=1', { width: 390, height: 844, touch: true });
    const { page, ev, until } = at;
    const tap = async (find) => {
      const p = await ev(`const e = ${find}; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2];`);
      await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] }, page.sessionId);
      await page.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, page.sessionId);
      await sleep(300);
    };
    try {
      await press(ev, 'mg-drive');
      await up(at);
      await tap("[...document.querySelectorAll('.tp-card')].find((c) => /Race circuits/.test(c.textContent))");
      check('a tap picks and does not start', Boolean(await ev(`return Boolean(${P});`)) && await ev(card) === 'Race circuits');
      check('the circuits have a stretch to pick', await until("const r = [...document.querySelectorAll('.tp-row')]; return r.length === 2 && r[1].querySelector('b').textContent.length > 3;", 20000));
      const was = await ev("return document.querySelectorAll('.tp-row b')[1].textContent;");
      await tap("document.querySelectorAll('.tp-row')[1].querySelectorAll('button')[1]");
      const now = await ev("return document.querySelectorAll('.tp-row b')[1].textContent;");
      check('which its arrow turns, on the outline too', now !== was && await ev("return document.querySelectorAll('.tp-plan path[stroke-dasharray]').length >= 1;"), `${was}, ${now}`);
      /* the page looked under a name no run was kept by: a stretch that had
       * been driven said Not tried yet, with its grade on the card above */
      await ev(`const m = await import('/src/game/drift/stretches.js'); const [id, L] = Object.entries(m.STRETCHES).find(([, q]) => q.some((x) => x[0] === ${JSON.stringify(now)})); localStorage.setItem('webfpv.drive.best.v1.' + m.stretchId(id, L.find((x) => x[0] === ${JSON.stringify(now)})), JSON.stringify({ total: 64.2, grade: 'C' })); return 1;`);
      await tap("document.querySelectorAll('.tp-row')[1].querySelectorAll('button')[0]");
      const other = await ev("return document.querySelector('.tp-best').textContent;");
      await tap("document.querySelectorAll('.tp-row')[1].querySelectorAll('button')[1]");
      const own = await ev("return document.querySelector('.tp-best').textContent;");
      check('a stretch says the best run on it, and the one beside it does not', own === 'Best run 64.2' && other === 'Not tried yet', `${own}, beside ${other}`);
      await tap("document.querySelector('.tp-page .qp-fly')");
      check('and the yellow button is the garage there, on that stretch', await garage(until) && await until(`const r = window.__ride(); return Boolean(r && r.parts && r.C.part === ${JSON.stringify(now)});`, 5000), await ev("const r = window.__ride(); return r && r.C ? r.C.name : '';"));
      const errs = pageErrors(page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

async function sceneAnywhere() {
  const { playerMaps } = await import('./player-maps.js');
  const docs = playerMaps();
  const R = 'const r = window.__ride();';
  const D = 'const d = window.__downhill();';
  const open = async (id) => {
    const { doc, track } = docs.find((q) => q.id === id);
    const map = track ? 'custom' : 'built';
    const page = await openPage({
      root: ROOT, width: 1280, height: 720, url: `/index.html?map=${map}&craft=5inch&fly=1&unlock=1`,
      seed: [`performance.setResourceTimingBufferSize(4000); if (!sessionStorage.seated) { sessionStorage.seated = 1; localStorage.setItem('webfpv.trackbuilder.autosave.${track ? '' : 'freestyle.'}v1', ${JSON.stringify(JSON.stringify(doc))}); }`],
    });
    const { ev, until } = asks(page);
    await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    return { page, ev, until, b: () => press(page, 'KeyB', 'b', 66) };
  };
  const labels = (ev) => ev("return window.__ui.items().map((i) => i.label).join(', ')");
  /* (every row: the race cars' page keeps most of them behind More) */
  const rows = (ev) => ev("const m = document.querySelector('.gs.is-setup .is-more button'); if (m && /^More/.test(m.textContent)) m.click(); return [...document.querySelectorAll('.gs.is-setup .gs-row')].map((e) => e.firstElementChild.textContent + ': ' + [...e.children].slice(1).map((c) => c.textContent).join('').replace(/[\\u2039\\u203a]/g, '')).join(', ')");
  const acts = (ev) => ev("return [...document.querySelectorAll('.gs.is-setup .gs-acts button')].map((e) => e.textContent).join(', ')");
  const setUp = (until) => until(`${R} return Boolean(r && r.state === 'garage' && document.querySelector('.gs.is-setup .gs-go'));`, 90000);
  const BOT = `const { DriftBot, planOf } = await import('/src/game/drift/bot.js'); const bot = new DriftBot(r.C, planOf(r.C, 1), 3);
    ${BARE} r.readHands = function () { const i = bot.drive(1 / 60, this.me.car, null); const I = this.me.input; I.throttle = i.throttle; I.brake = i.brake; I.steer = i.steer; I.hand = i.hand; I.clutch = 0; I.shift = 0; };`;
  /* one of them by itself: --only=anywhere --map=traffic */
  const one = (process.argv.find((a) => a.startsWith('--map=')) || '').slice(6);
  const run = async (name, id, go) => {
    if (one && one !== id) {
      return;
    }
    console.log(`anywhere: ${name}`);
    const at = await open(id);
    try {
      await go(at);
      const errs = pageErrors(at.page);
      check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await at.page.close();
    }
  };

  /* Every ordinary car a pilot can put on a road, driven into from behind and
   * from in front: a car went clean through all of them (2026-12-26). It is
   * measured against the car that is DRAWN, wherever that comes from. */
  await run('the cars and vans on its roads', 'traffic', async ({ ev, until, b }) => {
    await b();
    await setUp(until);
    /* nothing drawn: this is about where things are, and it goes ten times as fast */
    await ev("const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[k] = function () {}; return 1;");
    const RAM = `
      const box = (x, z, hx, hz, l, w) => ({ x, z, hx, hz, l: l / 2, w: w / 2 });
      const deep = (p, q) => { let least = 99; for (const [ux, uz] of [[p.hx, p.hz], [-p.hz, p.hx], [q.hx, q.hz], [-q.hz, q.hx]]) {
        const on = (o) => o.l * Math.abs(o.hx * ux + o.hz * uz) + o.w * Math.abs(-o.hz * ux + o.hx * uz);
        least = Math.min(least, on(p) + on(q) - Math.abs((p.x - q.x) * ux + (p.z - q.z) * uz)); } return least; };
      const ram = async (car, them, way, speed) => {
        const root = them.root; const at = () => { const a = root.rotation.y; return box(root.position.x, root.position.z, Math.cos(a), -Math.sin(a), them.length, them.width); };
        const q = at(); const back = way > 0 ? -12 : 20;
        if (car.world.ground.forget) car.world.ground.forget(root.position.y);
        car.reset({ x: q.x + q.hx * back, z: q.z + q.hz * back, hx: q.hx * way, hz: q.hz * way, speed });
        let most = 0; let gone = 0;
        for (let n = 0; n < 400 && gone < 2.2; n += 1) {
          const was = performance.now(); await new Promise((f) => requestAnimationFrame(f)); gone += Math.min(0.1, (performance.now() - was) / 1000);
          const t = at(); most = Math.max(most, deep(box(car.x, car.z, car.hx, car.hz, car.spec.length, car.spec.width), t));
        }
        return most;
      };
      const said = (o) => o.map((q) => q.name + ' ' + q.most.toFixed(2) + ' m in').join(', ');`;
    const all = (into, way, speed, which) => ev(`${R} ${RAM} const out = []; const car = ${into};
      for (const them of r.dh.carSet ? r.dh.carSet.cars : window.__cars) { if (${which}) { if (r.traffic) { r.traffic.back(); await new Promise((f) => setTimeout(f, 250)); } out.push({ name: them.style, most: await ram(car, them, ${way}, ${speed}) }); } }
      return JSON.stringify({ n: out.length, bad: said(out.filter((q) => q.most > 0.7)) });`).then(JSON.parse);
    await ev(`${R} r.begin('free'); if (r.lesson) r.lesson.skip && r.lesson.skip(); r.readHands = function () { Object.assign(this.me.input, { throttle: 0.4, brake: 0, steer: 0, hand: 0, clutch: 0 }); }; r.state = 'run'; r.held = false; window.__cars = r.dh.carSet.cars; return 1;`);
    let got = await all('r.me.car', 1, 24, 'true');
    check('driven into from behind, none of the eleven is gone through', got.n === 11 && !got.bad, got.bad || `${got.n}`);
    got = await all('r.me.car', -1, 14, 'true');
    check('nor from in front', got.n === 11 && !got.bad, got.bad || `${got.n}`);
    const hits = await ev(`${R} return Boolean(r.traffic) && r.traffic.list.filter((t) => t.car).length;`);
    check('and every one of them was thrown by it', hits === 11, String(hits));
    /* one that finds a car stood in its lane */
    const wait = JSON.parse(await ev(`${R} r.traffic && r.traffic.back(); ${BARE} r.readHands = function () { Object.assign(this.me.input, { throttle: 0, brake: 1, steer: 0, hand: 1, clutch: 1 }); };
      await new Promise((f) => setTimeout(f, 300)); const c = r.me.car; const them = window.__cars[2]; const p = them.root.position;
      const M = r.dh.carSet && window.__downhill().map.traffic; const P = M.roads[M.vehicles.find((v) => v.slot === them.slot).road].points; const near = (x, z) => P.reduce((k, q, i) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(P[k].x - x, P[k].z - z) ? i : k), 0);
      let i = near(p.x, p.z); for (let m = 0; m < 28; i = (i + 1) % P.length) m += Math.hypot(P[(i + 1) % P.length].x - P[i].x, P[(i + 1) % P.length].z - P[i].z);
      const q = P[(i + 1) % P.length]; const l = Math.hypot(q.x - P[i].x, q.z - P[i].z); c.world.ground.forget(p.y); c.reset({ x: P[i].x, z: P[i].z, hx: (q.x - P[i].x) / l, hz: (q.z - P[i].z) / l, speed: 0 }); r.putDown(); r.me.hit.n = 0; let hard = 0; let t = 0;
      while (t < 6) { const was = performance.now(); await new Promise((f) => requestAnimationFrame(f)); t += Math.min(0.1, (performance.now() - was) / 1000); hard = Math.max(hard, c.speed); }
      return JSON.stringify({ hard, gap: Math.hypot(p.x - c.x, p.z - c.z) });`));
    check('one that finds a car stood in its way stops short of it', wait.hard < 0.5 && wait.gap > 4.2 && wait.gap < 12, JSON.stringify(wait));
    const film = await ev(`${R} return r.take.r ? r.take.r.length === r.take.t.length && r.take.t.length > 5 : false;`);
    check('the film has them where they were', film);
    /* the race cars, by themselves on it */
    await b();
    await until('return !window.__ride();', 8000);
    await ev('await new Promise((f) => setTimeout(f, 300)); return 1;');
    const home = await ev('return window.__cars.every((c) => !c.on || Math.hypot(c.root.position.x - c.x, c.root.position.z - c.z) < 0.01 && c.root.rotation.x === 0);');
    check('with nobody at the wheel they are where a quad meets them', home);
    await ev("window.__ui.rideWheels = 'race'; window.__ui.rideAsk = true; return 1;");
    await until(`${R} return Boolean(r && r.state === 'garage' && r.drive && !r.linking);`, 90000);
    await ev(`${R} r.drive(true); r.hands.read = () => Object.assign(r.none || (r.none = {}), { throttle: 0.3, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, rim: null }); return 1;`);
    await until(`${R} return Boolean(r.player && r.player.model && r.race.clock > 0);`, 20000);
    got = await all('r.player.model', 1, 26, "['kei', 'van', 'boxtruck', 'minibus'].includes(them.style)");
    check('nor does a race car go through one', got.n === 4 && !got.bad, got.bad || `${got.n}`);
  });

  await run('a map with a lap in it', 'levels', async ({ page, ev, until, b }) => {
    const early = await ev("return performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /game\\/(anywhere\\/(?!attach)|gt\\/|drift\\/(drive|take|bot|hud|attach))|gtring\\/cars|car\\/(carmodel|carsound)/.test(n)).map((n) => n.split('/src/')[1]).join(' ')");
    check('nothing of it is fetched for a pilot who only flies', early === '', early);
    await page.tap('Escape');
    await until("return window.__ui.screen === 'paused'", 5000);
    const flat = await labels(ev);
    check('the pause has the way in', /Drive it yourself/.test(flat), flat);
    await ev("window.__ui.act('ride-start'); return 1;");
    check('which is the set up page', await setUp(until));
    check('a car, its paint, how and where', /^Car: .+, Paint: .+, Mode: .+, Where: Round the map/.test(await rows(ev)), await rows(ev));
    check('and both kinds of car, and the quad', await acts(ev) === 'Drive, Race cars, Leaderboard, Fly the quad, Leave', await acts(ev));

    /* a judged run, by the game's own driver */
    await ev(`${R} r.begin('run'); return 1;`);
    const judged = JSON.parse(await ev(`${R} ${BOT} let under = 0; let n = 0;
      for (; n < 60 * 25 && r.state !== 'done'; n += 1) { if (r.state === 'wait') r.me.input.throttle = 1; r.frame(16.7, null, false); under = Math.max(under, r.floor(r.me.car.x, r.me.car.z) - r.me.car.y); }
      delete r.readHands; delete r.hold.step; return JSON.stringify({ went: r.me.went, points: r.me.judge.points, under, n });`));
    check('a run round it is judged', judged.went > 120 && judged.points > 300, JSON.stringify(judged));
    check('with the car on the ground all the way', judged.under < 0.35, String(judged.under));

    /* anywhere else on it */
    await ev(`${R} r.begin('free'); return 1;`);
    const off = JSON.parse(await ev(`${R} r.readHands = function () { const I = this.me.input; I.throttle = 0.7; I.steer = 0.25; I.brake = 0; I.hand = 0; };
      for (let n = 0; n < 60 * 8; n += 1) r.frame(16.7, null, false);
      delete r.readHands; delete r.hold.step; const c = r.me.car; const a = [c.x, c.z]; return JSON.stringify({ a, state: r.state, y: c.y - r.floor(c.x, c.z) });`));
    check('it can be driven anywhere', off.state !== 'done' && Math.abs(off.y) < 0.6, JSON.stringify(off));
    await ev(`${R} const c = r.me.car; c.x += 4000; return 1;`);
    await until(`${R} return Math.abs(r.me.car.x) < 500;`, 8000);
    check('off the edge of the world is back on the last good ground', await ev(`${R} return Math.abs(r.me.car.x) < 500 && Math.abs(r.me.car.speed) < 3;`));
    await ev(`${R} for (let n = 0; n < 30; n += 1) r.frame(16.7, null, false); window.__put = 0; const was = r.putBack; r.putBack = function (...a) { window.__put += 1; return was.apply(this, a); }; return 1;`);
    await press(page, 'KeyR', 'r', 82);
    check('R puts the car back', await until(`${R} return window.__put === 1 && Math.abs(r.me.car.speed) < 1;`, 5000));

    /* what the pause says in the car */
    await ev(`${R} r.act('pause'); return 1;`);
    const inside = await labels(ev);
    check('its pause is the car\'s, with the quad and the title to go to', /Start again, Set up, Fly the quad, Leave, .*Camera/.test(inside) && !/Mini games|Film from/.test(inside), inside);
    await page.tap('Escape');
    await until("return window.__ui.screen === 'flight'", 5000);

    /* friends: a pose off the wire, and there is a car for it */
    const friend = (id, spinning) => `${D} const now = performance.now(); const S = d.map.spawn || { x: 0, y: 0, z: 0 };
      d.guest(${id}, { spinning: ${spinning}, ride: 0x20, flags: 0, resets: 0, clock: 0, px: S.x + 6, py: d.map.height(S.x + 6, S.z, S.y + 1) + 0.5, pz: S.z, qx: 0, qy: 0, qz: 0, qw: 1 }, 'Aki', now); d.sweep(now);`;
    check('a friend in a drift car has one', await until(`${friend(3, true)} return Boolean(d.drifters && d.drifters.guests.list.some((g) => g.on));`, 60000));

    /* the race cars, on the same lap */
    await b();
    check('B is out of the car', await until('return window.__ride() === null;', 5000));
    await b();
    check('and in again', await setUp(until));
    await ev("[...document.querySelectorAll('.gs.is-setup .gs-acts button')].find((e) => e.textContent === 'Race cars').click(); return 1;");
    check('the race cars are the other page', await until(`${R} return Boolean(r && r.here && r.state === 'garage');`, 90000));
    check('with the field and the lap', /Lap: Round the map/.test(await rows(ev)) && /Rivals: /.test(await rows(ev)) && /^Race, /.test(await acts(ev)), `${await rows(ev)} / ${await acts(ev)}`);
    check('a friend in a race car has one', await until(`${R} ${friend(4, false)} return r.dh.guests.some((g) => g.on);`, 30000));
    await sleep(6000);
    await ev(`${D} d.sweep(performance.now()); ${DRIVE} ${R} r.start(false); return 1;`);
    const raced = JSON.parse(await ev(`${R} await window.__lapAt(45); const c = r.player; return JSON.stringify({ cars: r.race.cars.length, went: c.lap * r.R.length + c.s, off: Math.abs(c.d), phase: r.race.phase, speed: c.speed, others: r.race.cars.filter((q) => q !== c).map((q) => Math.round(q.lap * r.R.length + q.s)) });`));
    check('a race goes round it, the others too', raced.cars > 1 && raced.went > 200 && raced.others.every((w) => w > 150), JSON.stringify(raced));
    /* to the flag: it once threw there and the race never ended */
    await ev(`${R} r.laps = r.race.laps = r.player.lap + 1; await window.__lapAt(150); return 1;`);
    check('and it ends, with who came where', await until(`${R} return r.state === 'done' && /You (came|win|won)/.test((document.querySelector('.gt-res') || {}).textContent || '');`, 6000), await ev(`${R} return r.state + ' ' + r.race.phase;`));
    const sent = await ev("return performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /api\\/rides/.test(n)).length");
    check('and nothing of it is asked of the board', sent === 0, String(sent));
    await b();
    check('B is back on the quad', await until("return window.__ride() === null && window.__ui.screen === 'flight' && !document.querySelector('.gs.is-setup');", 5000));

    /* straight in, as the list of the pilot's own maps asks for it */
    await ev("window.__ui.act('title'); return 1;");
    await sleep(500);
    await ev("return window.__ui.driveHere('built', 'race');");
    check('the list\'s own way in is straight to the race cars', await until(`${R} return Boolean(r && r.here && r.state === 'garage');`, 120000));
  });

  await run('a track', 'trk-0870b164', async ({ ev, until, b }) => {
    await b();
    await setUp(until);
    check('B on the ground is the set up page', await ev(`${R} return Boolean(r && r.state === 'garage');`));
    check('round the track', /Where: Round the track/.test(await rows(ev)), await rows(ev));
    const cue = 'const v = window.__downhill().map; return v.targetAim().active;';
    check('the pilot\'s next gate is dark for a driver', await ev(cue) === false);
    await ev(`${R} r.begin('run'); return 1;`);
    const went = await ev(`${R} ${BOT} for (let n = 0; n < 60 * 20 && r.state !== 'done'; n += 1) { if (r.state === 'wait') r.me.input.throttle = 1; r.frame(16.7, null, false); } delete r.readHands; delete r.hold.step; return r.me.went;`);
    check('and it can be driven', went > 150, String(went));
    await b();
    await until('return window.__ride() === null;', 5000);
    check('the quad is where it was, on its pads', await until("return window.__ui.screen === 'flight' && !window.__ride();", 3000));
    check('its next gate lit again', await ev(cue) === true);
    /* this machine draws no shadows, so the box is asked with a sun of ours */
    const box = await ev("const { Kit } = await import('/src/game/anywhere/play.js'); const lens = { right: 80, updateProjectionMatrix() {} }; const k = Object.assign(Object.create(Kit.prototype), { dh: { cue() {} }, map: { scene: { children: [{ isDirectionalLight: true, castShadow: true, shadow: { camera: lens } }] } } }); k.seated(true); const near = lens.right; k.seated(false); return `${near} ${lens.right} ${lens.left}`;");
    check('a driver\'s shadows are near ones, and the quad has its own back', box === '46 80 -80', box);
  });

  await run('a town with a lap too tight for a field', 'town', async ({ ev, until }) => {
    await ev("const u = window.__ui; u.rideWheels = 'race'; u.rideAsk = true; return 1;");
    check('the race cars', await until(`${R} return Boolean(r && r.here && r.state === 'garage');`, 90000));
    check('have a lap alone, and it says why', /^Drive/.test(await acts(ev)) && await ev("return /too tight for a field of cars/.test(document.querySelector('.gs.is-setup').textContent)"), await acts(ev));
  });

  await run('roofs with no way down', 'roofs', async ({ ev, until, b }) => {
    await b();
    check('says why there is no car', await until("return /no open ground here big enough for a car/.test(document.body.textContent)", 60000));
    check('and the quad is still there to fly', await ev("return !window.__ride() && window.__ui.screen === 'flight'"));
  });
}

/*
 * A race flown at night, driven: both kinds of car had the noon sky in their
 * paint there and their lamps off, on a field with nothing else lit.
 */
async function sceneNightCars() {
  console.log("anynight: a player's race at night, in both kinds of car");
  const { playerMaps } = await import('./player-maps.js');
  const { doc } = playerMaps().find((q) => q.track && !q.micro);
  for (const [time, lit] of [['night', true], ['day', false]]) {
    const page = await openPage({
      root: ROOT, width: 480, height: 270, url: '/index.html?map=custom&craft=5inch&fly=1&unlock=1',
      seed: [`localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true, raceTime: '${time}' })); localStorage.setItem('webfpv.trackbuilder.autosave.v1', ${JSON.stringify(JSON.stringify(doc))});`],
    });
    const { ev, until } = asks(page);
    const R = 'const r = window.__ride();';
    try {
      await until("const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === 'custom');", 110000);
      await answerQuadPicker(page, 60000).catch(() => {});
      await until("return window.__ui.screen === 'flight'", 20000);
      await ev('window.__ui.rideAsk = true; return 1;');
      check(`${time}: in a drift car`, await until(`${R} return Boolean(r && r.drawn && r.drawn.me);`, 90000));
      const car = JSON.parse(await ev(`${R} const c = r.drawn.me; return JSON.stringify({ lamps: Boolean(c.beam), night: c.material.userData.car.uNight.value });`));
      check(`${time}: its lamps are ${lit ? 'on' : 'off'}`, car.lamps === lit && (car.night > 0.5) === lit, JSON.stringify(car));
      await ev("[...document.querySelectorAll('.gs.is-setup .gs-acts button')].find((e) => e.textContent === 'Race cars').click(); return 1;");
      check(`${time}: in a race car`, await until(`${R} return Boolean(r && r.here && r.state === 'garage');`, 90000));
      const all = JSON.parse(await ev("const L = []; window.__downhill().map.scene.traverse((o) => { if (o.name === 'cars') o.traverse((q) => { if (/^car:/.test(q.name)) L.push(q.getObjectByName('carBeams') ? 1 : 0); }); }); return JSON.stringify(L);"));
      check(`${time}: and every one of theirs`, all.length > 4 && all.every((v) => Boolean(v) === lit), all.join(''));
      const errs = pageErrors(page);
      check(`${time}: no errors on the page`, errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally {
      await page.close();
    }
  }
}

function asks(page) {
  const ev = async (body) => {
    const r = await page.cdp.send('Runtime.evaluate', {
      expression: `(async()=>{${body}})()`, awaitPromise: true, returnByValue: true,
    }, page.sessionId);
    if (r.exceptionDetails) {
      throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900));
    }
    return r.result.value;
  };
  const until = async (body, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await ev(body)) {
        return true;
      }
      await sleep(200);
    }
    return false;
  };
  return { ev, until };
}

/*
 * THE FIRST RUN IS A LESSON (src/game/lesson.js), in the race cars, the drift
 * cars and on the bikes as it is in the surf: one move at a time, and no move
 * ticked by a button. Each game is played here by its own keys, off the page's
 * clock, by a player who reads the card and does what is on it.
 *
 *   start    onto the road, from the set up page
 *   idle     the keys that would do each of the moves, all held where none of
 *            them can: `wait` frames of it, and nothing is learnt
 *   play     one frame's keys: `K` what is down, `w` the move that is asked for
 *   order    what is learnt, in the order it is asked for, from the first run
 *   pad      the cap of the first move on a pad, and of the one after
 *   has      what the set up page's list has to have on it, for keys and glass
 *   hud      what the card may never lie over
 */
const LESSONS = {
  gt: {
    map: 'gtring',
    key: 'webfpv.gt.prefs.v1',
    start: 'r.start(false);',
    alone: 'r.start(true);',
    idle: ['KeyW', 'KeyS', 'KeyA'],
    waits: "r.race.phase === 'grid'",
    play: `const c = r.player; const { R } = r; const m = c.model; const v = c.speed; const j = (c.at.i + Math.round((7 + v * 0.52) / R.step)) % R.n; const l = R.lineD[j];
      const tx = R.x[j] - R.hz[j] * l - m.x; const tz = R.z[j] + R.hx[j] * l - m.z; const a = Math.atan2(m.hx * tz - m.hz * tx, m.hx * tx + m.hz * tz) - m.yawRate * 0.16;
      const want = r.speeds.v[(c.at.i + Math.round((v * 0.8) / R.step)) % R.n]; const hot = w === 'brake' && v > want * (K.has('KeyS') ? 0.9 : 1.03);
      set('KeyD', a > 0.03); set('KeyA', a < -0.03); set('KeyS', hot); set('KeyW', !hot);`,
    /* (with all the help it brakes by itself, so it is steered first) */
    order: ['go', 'steer', 'brake', 'view'],
    pad: ['Right trigger', 'gas'],
    remap: true,
    keys: ['Steer left', 'Steer right', 'Gas', 'Brake', 'Hand brake', 'Camera', 'Look back', 'Back on the track', 'Assists on and off', 'More assists', 'Fewer assists', 'Racing line', 'Ghost', 'Pause'],
    glass: ['Steering', 'Gas', 'Brake', 'Camera', 'Back on the track', 'Pause'],
    hud: ['.gt-slip', '.gt-tower', '.gt-lights', '.gt-dash', '.gt-map', '.gt-t-gas', '.gt-t-brake', '.gt-t-cam', '.gt-t-back', '.touch-pause'],
  },
  drift: {
    map: 'drhoshi',
    key: 'webfpv.drive.prefs.v1',
    start: "r.begin('run');",
    alone: "r.begin('run');",
    idle: ['Space', 'KeyA', 'KeyS'],
    waits: "r.state === 'wait'",
    play: `const b = r.aid.bot.bendAt(r.me.car); set('KeyW', true); set('KeyA', b === -1); set('KeyD', b === 1); set('Space', w === 'hand' && b !== 0 && n % 90 < 24);`,
    order: ['go', 'slide', 'hold', 'hand', 'view'],
    pad: ['Right trigger', 'gas'],
    remap: true,
    keys: ['Steer left', 'Steer right', 'Gas', 'Brake', 'Hand brake', 'Clutch', 'Camera', 'Horn', 'Start again', 'Assists on and off', 'More assists', 'Fewer assists', 'Automatic gears', 'Ghost', 'Pause'],
    glass: ['Steering', 'Gas', 'Brake', 'Hand brake', 'Camera', 'Start again', 'Pause'],
    hud: ['.dr-score', '.dr-slide', '.dr-dial', '.dr-map', '.dr-t-gas', '.dr-t-brake', '.dr-t-hand', '.dr-t-cam', '.dr-t-again', '.touch-pause'],
  },
  ride: {
    map: 'dhsteps',
    key: 'webfpv.downhill.ride',
    start: 'r.setDown();',
    alone: 'r.setDown(); r.restart();',
    idle: ['Space', 'KeyA', 'KeyS'],
    waits: "r.state === 'wait'",
    play: `const m = r.model; const b = m.bendAbout(m.s + m.v * 0.25, 1); set('KeyW', true); set('KeyD', w === 'steer' && b > 0.02); set('KeyA', w === 'steer' && b < -0.02);
      const hot = w === 'brake' && m.cornerSpeed(m.s, 14) < 30 && m.v > 3; set('KeyS', hot); if (hot) set('KeyW', false);
      set('Space', (w === 'jump' && !m.air && m.load < 0.9) || (w === 'pump' && !m.air && !(m.load > 0.4 && m.hollow(m.s) > 0.05)) || (w === 'stunt' && m.air && m.airMs > 60));`,
    order: ['go', 'steer', 'brake', 'jump', 'pump', 'stunt', 'view'],
    pad: ['Right trigger', 'gas'],
    remap: true,
    keys: ['Pedal', 'Brake', 'Steer left', 'Steer right', 'Jump, and pump the dips', 'Backflip, in the air', 'Whip left', 'Whip right', 'Camera', 'Start again', 'Assists on and off', 'Your best beside you', 'Steady cam', 'Pause'],
    glass: ['Pedal', 'Brake', 'Steering', 'Jump, and pump the dips', 'Backflip, in the air', 'Camera', 'Start again', 'Pause'],
    hud: ['.ride-top', '.ride-strip', '.ride-gauge', '.ride-t-pedal', '.ride-t-brake', '.ride-t-hop', '.ride-t-again', '.ride-t-cam', '.touch-pause'],
  },
};
/* What the card says, or '' where there is none to be seen. */
const CARD = "const card = () => { const e = document.querySelector('.surf-learn.is-lesson'); return e && e.offsetParent ? { move: e.dataset.move, cap: e.querySelector('b').textContent, says: e.querySelector('.surf-learn-says').textContent, ring: parseFloat(e.querySelector('.surf-ring').style.getPropertyValue('--r')) || 0, done: e.classList.contains('is-done') } : ''; };";
/* Whoever has been driven round here before is told what the first tip tells
 * them and not taught: for the scenes that are about that tip. */
const KNOWS = Object.values(LESSONS).map((l) => `if (!localStorage.getItem('${l.key}')) localStorage.setItem('${l.key}', '{"v":2,"lesson":-1}');`).join(' ');

async function onTheRoad(map, opts = {}) {
  const page = await openPage({
    root: ROOT, width: 1280, height: 800, url: `/index.html?map=${map}&fly=1&unlock=1`, seed: [LOW_SEED], ...opts,
  });
  const { ev, until } = asks(page);
  const up = async () => {
    await until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 150000);
    await answerQuadPicker(page, 60000).catch(() => {});
    await until("return window.__ui.screen === 'flight'", 20000);
    await ev("window.__ui.onRide('start'); return 1;");
    return until("return Boolean(window.__ride && window.__ride() && document.querySelector('.gs.is-setup .gs-go'));", 60000);
  };
  if (!await up()) {
    check(`${map} is on its set up page`, false, pageErrors(page).slice(0, 3).join(' | '));
  }
  return { page, ev, until, up };
}

/* The page behind the set up page, at the size the window is now. */
async function everyButton(ev, name, size, want, page) {
  /* as it opens: nothing scrolled, and nothing of the page's own over it */
  await ev("window.__ride().sheet.draw(); document.querySelector('.gs.is-setup').scrollTop = 0; return 1;");
  await sleep(300);
  const row = await ev("const s = document.querySelector('.gs.is-setup'); const e = s.querySelector('.is-howto'); if (!e) return null; const p = s.getBoundingClientRect(); const b = e.getBoundingClientRect(); const at = (x, y) => { const q = document.elementFromPoint(x, y); return Boolean(q && e.contains(q)); }; const x = b.left + b.width * 0.7; return { in: b.top >= p.top - 1 && b.bottom <= p.bottom + 1 && b.left >= p.left && b.right <= p.right && at(x, b.top + 14) && at(x, b.bottom - 14), h: Math.round(e.querySelector('.gs-open').getBoundingClientRect().height), b: [b.top, b.bottom, p.top, p.bottom].map(Math.round).join(' ') };");
  await snap(page, `lesson-${name}-setup-${size}`);
  check(`the set up page has How to play in reach at ${size}`, Boolean(row && row.in), JSON.stringify(row));
  await ev("document.querySelector('.gs.is-setup .is-howto .gs-open').click(); return 1;");
  await sleep(300);
  const list = await ev("const s = document.querySelector('.gs.is-setup'); const p = s.getBoundingClientRect(); const rows = [...s.querySelectorAll('.gs-list > div')]; return { names: rows.map((e) => e.querySelector('b').textContent), keys: rows.map((e) => e.querySelector('span').textContent), bad: rows.filter((e) => { const b = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || b.right > p.right || b.left < p.left; }).map((e) => e.textContent), out: [...s.querySelectorAll('.gs-acts button')].filter((e) => { const b = e.getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight || b.left < p.left || b.right > p.right; }).map((e) => e.textContent), win: p.top >= 0 && p.bottom <= innerHeight && p.left >= 0 && p.right <= innerWidth, scroll: s.scrollHeight - s.clientHeight };");
  await snap(page, `lesson-${name}-list-${size}`);
  const gone = want.filter((w) => !list.names.includes(w));
  check(`and behind it every button there is, at ${size}`, gone.length === 0 && list.keys.every(Boolean), gone.length ? `no ${gone.join(', ')} in ${list.names.join(', ')}` : `${list.names.length}: ${list.names.map((n, i) => `${n} ${list.keys[i]}`).join(', ')}`);
  check('none of it cut, and all of it to be seen', list.bad.length === 0 && list.out.length === 0 && list.win && list.scroll <= 1, JSON.stringify({ bad: list.bad, out: list.out, win: list.win, scroll: list.scroll }));
  await ev("[...document.querySelectorAll('.gs.is-setup .gs-acts button')].find((b) => b.textContent === 'Back').click(); return 1;");
  check('Back is the rows again', await ev("return document.querySelectorAll('.gs.is-setup .gs-list').length === 0 && document.querySelectorAll('.gs.is-setup .gs-row').length > 3;"));
}

async function sceneLesson(name) {
  console.log(`lesson: a first run of ${name}`);
  const G = LESSONS[name];
  const R = 'const r = window.__ride();';
  const { page, ev, until, up } = await onTheRoad(G.map);
  const kept = () => ev(`return JSON.parse(localStorage.getItem('${G.key}') || '{}');`);
  try {
    await everyButton(ev, name, '1280x800', G.keys, page);
    /* onto the road, and every key held where none of them is a move made */
    await ev(`${R} ${G.start} return 1;`);
    check('the lesson is there on a first run, and the old tip is not', await until(`${CARD} return card().move === 'go' && [...document.querySelectorAll('.gt-tip, .dr-tip, .ride-tip')].every((e) => !e.offsetParent);`, 5000), JSON.stringify(await ev(`${CARD} return card();`)));
    await snap(page, `lesson-${name}-first-1280`);
    const under = await ev(`const p = document.querySelector('.surf-learn.is-lesson').getBoundingClientRect(); return ${JSON.stringify(G.hud)}.filter((q) => { const e = document.querySelector(q); const b = e && e.offsetParent && e.getBoundingClientRect(); return b && b.width && p.left < b.right && b.left < p.right && p.top < b.bottom && b.top < p.bottom; });`);
    check('and it is over nothing', under.length === 0, under.join(', '));
    /* each move in turn the one that is asked for, for all its keys are down */
    const idle = await ev(`${R} const K = window.__input.keys; const L = r.lesson; const out = {}; let n = 0;
      for (const id of ${JSON.stringify(G.order.filter((q) => q !== 'view'))}) {
        L.done = new Set(L.moves.map((m) => m.id).filter((q) => q !== id)); L.tick = 0;
        for (const k of ${JSON.stringify(G.idle)}) K.add(k);
        for (let q = 0; q < 30 && ${G.waits}; q += 1) { r.frame(1000 / 60, null, false); n += 1; }
        for (const k of ${JSON.stringify(G.idle)}) K.delete(k);
        r.frame(1000 / 60, null, false);
        out[id] = L.done.has(id) ? 'ticked' : (L.now && L.now.id === id ? '' : 'not asked for');
      }
      L.done = new Set(); L.tick = 0; r.card.clear();
      return { n, waits: ${G.waits}, out };`);
    check('the buttons alone tick nothing', idle.n >= 30 * (G.order.length - 1) && idle.waits && Object.values(idle.out).every((q) => !q), JSON.stringify(idle));
    const onKeys = await ev(`${R} ${CARD} r.frame(16, null, false); return card();`);
    check('on the keys it says the keys', onKeys.cap === 'W', JSON.stringify(onKeys));
    if (G.remap) {
      await ev(`${R} r.rig.bind('keys', 'gas', 'KeyI'); r.card.clear(); r.frame(16, null, false); return 1;`);
      const moved = await ev(`${CARD} return card();`);
      check('and on a key of their own it says that one', moved.cap === 'I', JSON.stringify(moved));
      await ev(`${R} r.rig.cfg.keys.binds = {}; r.rig.save(); r.card.clear(); return 1;`);
    }
    /* the whole of it, a frame at a time */
    const ran = await ev(`${R} ${CARD} const K = window.__input.keys; const set = (k, on) => (on ? K.add(k) : K.delete(k));
      const log = []; const best = {}; let was = 0; let n = 0; const seen = {}; let ringed = 0; let over = 0;
      ${name === 'gt' ? 'r.start(true);' : 'r.held = false;'}
      let runs = 1;
      while (r.lesson && n < 15000) {
        if (r.state === 'done' || r.state === 'out') { runs += 1; if (runs > 3) break; ${name === 'gt' ? 'r.start(true);' : (name === 'drift' ? "r.begin('run');" : 'r.restart();')} r.held = false; }
        const L = r.lesson; const w = L.now && L.tick <= 0 ? L.now.id : '';
        { ${G.play} }
        if (w === 'view' && n % 60 === 0) r.key('KeyV');
        r.frame(1000 / 60, null, false); n += 1;
        const c = card(); if (c && !seen[c.move]) seen[c.move] = c.cap + ': ' + c.says;
        if (c && c.ring > 60 && c.ring < 350 && !c.done) ringed += 1;
        if (w) best[w] = Math.max(best[w] || 0, r.lesson ? Math.round(r.lesson.ring * 100) : 0);
        if (r.lesson && r.lesson.done.size !== was) { was = r.lesson.done.size; log.push([[...r.lesson.done].pop(), w, (n / 60).toFixed(1)]); }
        if (n % 200 === 0) await new Promise((f) => setTimeout(f, 0));
      }
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) K.delete(k);
      return { best, runs, log, seen, ringed, n, over: !r.lesson, card: card(), state: r.state };`);
    console.log(`        ${JSON.stringify(ran.seen)}`);
    const got = ran.log.map((q) => q[0]);
    check('every move is ticked, once, and only once it is done', G.order.every((id) => got.includes(id)) && got.length === new Set(got).size, `${ran.log.map((q) => q.join(' ')).join(', ')} in ${ran.runs} ${JSON.stringify(ran.best)}`);
    check('with the ring filling on the way there', ran.ringed > 20, String(ran.ringed));
    check('and the last card says how to get back', Boolean(ran.seen.bye), ran.seen.bye);
    check('after which it is gone, and kept as learnt', ran.over && ran.card === '' && (await kept()).lesson === -1, JSON.stringify({ ...ran, seen: 0, log: 0, kept: await kept() }));
    await ev(`${R} ${G.alone} return 1;`);
    await sleep(500);
    check('and the next run has the tip and no lesson', await ev(`${R} ${CARD} return !r.lesson && card() === '' && [...document.querySelectorAll('.gt-tip, .dr-tip, .ride-tip')].some((e) => e.offsetParent);`));
    await snap(page, `lesson-${name}-tip-1280`);
    /* asked for again, from the set up page, with a pad in the hands */
    await ev(`${R} ${PAD_SEED} r.setUp(); return 1;`);
    await sleep(400);
    await ev("const s = window.__ride().sheet; s.turnOver(true); return 1;");
    const again = await ev("return [...document.querySelectorAll('.gs.is-setup .gs-acts button')].map((b) => b.textContent).join(', ');");
    check('Show me how is on the page behind the set up page', /^Show me how, .*Back$/.test(again), again);
    await snap(page, `lesson-${name}-list-pad`);
    await ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
    check('and starts it again, on what is in the hands now', await until(`${CARD} return card().move === 'go' && card().cap === 'Right trigger';`, 8000), JSON.stringify(await ev(`${CARD} return card();`)));
    if (G.remap) {
      await ev(`${R} r.rig.bind('pad', 'gas', { button: 1 }); r.card.clear(); return 1;`);
      check('by the button it has been moved to', await until(`${CARD} return card().cap === 'B';`, 3000), JSON.stringify(await ev(`${CARD} return card();`)));
      await ev(`${R} r.rig.cfg.pad.binds = {}; r.rig.save(); return 1;`);
    }
    /* Skip, and it is gone for good */
    await ev("document.querySelector('.is-lesson .surf-skip').click(); return 1;");
    await sleep(300);
    check('Skip is the end of it', await ev(`${R} ${CARD} return !r.lesson && card() === '';`) && (await kept()).lesson === -1, JSON.stringify(await kept()));
    await ev(`setTimeout(() => { location.href = '/index.html?map=${G.map}&fly=1&unlock=1&then=1'; }, 50); return 1;`);
    await sleep(2500);
    check('opened again', await up(), JSON.stringify(await ev("return { at: location.href, screen: window.__ui && window.__ui.screen };")));
    await ev(`${R} ${G.start} return 1;`);
    await sleep(600);
    check('and stays so when the page is opened again', await ev(`${R} ${CARD} return !r.lesson && card() === '' && ${G.waits};`));
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* The same on glass, on a phone each way up: the card clear of everything that
 * is read and everything that is pressed, on every one of its moves. */
async function sceneLessonTouch(name) {
  const G = LESSONS[name];
  const R = 'const r = window.__ride();';
  console.log(`lesson-touch: ${name} on a phone`);
  const { page, ev, until } = await onTheRoad(G.map, { width: 844, height: 390, touch: true });
  try {
    for (const [w, h] of [[844, 390], [360, 640]]) {
      await page.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, page.sessionId);
      await until(`return window.innerWidth === ${w} && window.innerHeight === ${h};`, 5000);
      await sleep(400);
      await everyButton(ev, name, `${w}x${h}`, G.glass, page);
      await ev(`${R} ${G.start} return 1;`);
      await until(`${CARD} return card().move === 'go';`, 5000);
      await sleep(300);
      const seen = [];
      const over = [];
      const moves = await ev(`${R} return r.lesson.moves.filter((m) => r.lesson.has(m, r)).map((m) => m.id).concat(r.lesson.moves.filter((m) => m.id === 'again' && m.says).map((m) => m.id));`);
      for (const id of moves) {
        /* the card as it is on that move, held there for a look */
        const o = await ev(`${R} const L = r.lesson; const look = L.look; L.look = () => false; L.now = L.moves.find((m) => m.id === '${id}'); const c = document.querySelector('.surf-learn.is-lesson'); for (let q = 0; q < 200 && c.dataset.move !== '${id}'; q += 1) await new Promise((f) => setTimeout(f, 20));
          document.querySelectorAll('.dr-slide').forEach((e) => e.classList.add('is-on'));
          const box = (e) => { const b = e.getBoundingClientRect(); return b.width && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' ? b : null; };
          const p = box(c); const hit = [];
          for (const q of ${JSON.stringify(G.hud)}) { const e = document.querySelector(q); const b = e && box(e); if (b && p.left < b.right - 1 && b.left < p.right - 1 && p.top < b.bottom - 1 && b.top < p.bottom - 1) hit.push(q); }
          window.__look = look; return { cap: c.querySelector('b').textContent, says: c.querySelector('.surf-learn-says').textContent, hit, on: p.left >= 0 && p.right <= innerWidth && p.top >= 0 && p.bottom <= innerHeight * 0.45, cut: c.scrollWidth > c.clientWidth + 1, box: [p.left, p.top, p.right, p.bottom].map(Math.round).join(' ') };`);
        seen.push(`${o.cap}: ${o.says}`);
        if (o.hit.length || !o.on || o.cut) {
          over.push(`${id} ${JSON.stringify(o)}`);
        }
        if (id === 'go' || id === 'steer' || id === 'slide') {
          await snap(page, `lesson-${name}-${id}-${w}x${h}`);
        }
        await ev(`${R} r.lesson.look = window.__look; return 1;`);
      }
      check(`no card of it is over anything at ${w} by ${h}, or off the top of it`, over.length === 0, over.join('; '));
      check('and it names what is on the glass', seen.every((q) => !/^(W|S|V|R|Space|A \/ D|Q \/ E)\b/.test(q)), seen.join(' | '));
      await ev(`${R} r.setUp(); return 1;`);
      await sleep(500);
    }
    const errs = pageErrors(page);
    check('no errors on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally {
    await page.close();
  }
}

/* A banner is lines, each a sentence of its own. Said whole, the pattern
 * "Hold {0}" took the line under it and left both half in English: the
 * words a pilot sees getting out to film a race. The gate is enough for it. */
async function sceneWords() {
  console.log('words: a banner of two lines, in another language');
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html?edition=steam&lang=zh-Hans' });
  const { ev, until } = asks(page);
  try {
    await until('return Boolean(window.__shellReady && window.__ui && window.__ui.onGate());', 150000);
    const said = await ev("const u = window.__ui; u.setBanner('Hold W to take off\\nChase the cars, or pause and pick Race it yourself.'); const out = [u.banner.textContent, u.announcer.textContent]; u.setBanner(''); return out;");
    for (const [where, text] of [['banner', said[0]], ['screen reader\'s line', said[1]]]) {
      check(`both lines of the ${where} are said, each its own`, text.split('\n').length === 2 && !/take off|Chase|pause/.test(text) && /W/.test(text), JSON.stringify(text));
    }
  } finally {
    await page.close();
  }
  console.log('words: a long word on a phone stays inside its tile and its button, and is whole');
  /* the words of each thing against the edges of it */
  const OUT = (sel) => `return [...document.querySelectorAll('${sel}')].filter((e) => e.offsetParent).flatMap((e) => {
    const box = (e.closest('button') || e).getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(e);
    return [...r.getClientRects()].some((t) => t.right > box.right + 3 || t.left < box.left - 3) ? [e.textContent.trim()] : [];
  });`;
  for (const [lang, width, height] of [['de', 390, 844], ['ru', 390, 844], ['es', 844, 390]]) {
    const p = await openPage({ root: ROOT, width, height, url: `/index.html?unlock=1&edition=steam&lang=${lang}` });
    const q = asks(p);
    try {
      await q.until('return Boolean(window.__shellReady && window.__ui && window.__ui.onGate());', 150000);
      await q.ev("window.__ui.act('gate-games'); return 1;");
      await sleep(600);
      await q.ev("const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === 'mg-drive')); u.select(); return 1;");
      await q.until("return Boolean(document.querySelector('.tp-page .tp-card > b'));", 60000);
      await sleep(1200);
      if (lang !== 'es') {
        const tiles = await q.ev(OUT('.tp-page .tp-card > b'));
        check(`the tracks' names are inside their tiles (${lang})`, tiles.length === 0, tiles.join(', '));
      }
      if (lang !== 'de') {
        await q.ev("document.querySelector('.tp-page .qp-fly').click(); return 1;");
        await q.until("return Boolean(document.querySelector('.gs.is-setup .gs-go'));", 150000);
        await sleep(1200);
        await q.ev("document.querySelector('.gs.is-setup .gs-go').click(); return 1;");
        await sleep(8000);
      }
      if (lang === 'ru') {
        await q.ev('window.__ride().finish(); return 1;');
        await q.until("return Boolean(document.querySelector('.gs-foot.is-results'));", 60000);
        await sleep(1200);
        const out = await q.ev(OUT('.gs-foot.is-results button'));
        check('the buttons under the results keep their words (ru)', out.length === 0, out.join(', '));
      }
      if (lang === 'es') {
        await p.tap('Escape');
        await q.until("return window.__ui.screen === 'paused';", 15000);
        await sleep(800);
        const cut = await q.ev("return [...document.querySelectorAll('.screen-paused .row-value')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth).map((e) => e.textContent);");
        check('the pause\'s answers are whole on a phone held sideways (es)', cut.length === 0, cut.join(', '));
      }
    } finally {
      await p.close();
    }
  }
  console.log('words: a set up page and the Controls page keep their words in their buttons on small phones');
  for (const [map, lang] of [['gtring', 'en'], ['gtring', 'ru'], ['drhoshi', 'en']]) {
    const p = await openPage({ root: ROOT, width: 667, height: 375, url: `/index.html?map=${map}&fly=1&unlock=1${lang === 'en' ? '' : `&edition=steam&lang=${lang}`}` });
    const q = asks(p);
    try {
      await q.until(`const m = window.__map ? window.__map() : null; return Boolean(window.__shellReady && m && m.ready && m.id === '${map}');`, 150000);
      await answerQuadPicker(p, 60000).catch(() => {});
      await q.until("return window.__ui.screen === 'flight'", 20000);
      await q.ev("window.__ui.onRide('start'); return 1;");
      await q.until("return Boolean(document.querySelector('.gs.is-setup .gs-go'));", 60000);
      const at = async (sel, sizes, what) => {
        const out = [];
        for (const [w, h] of sizes) {
          await p.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }, p.sessionId);
          await sleep(900);
          out.push(...(await q.ev(OUT(sel).replaceAll('+ 3', '+ 1').replaceAll('- 3', '- 1'))).map((t) => `${w} by ${h}: ${t.slice(0, 24)}`));
        }
        check(`${what} (${map}, ${lang})`, out.length === 0, out.join(', '));
      };
      const all = [[667, 375], [640, 360], [390, 664], [360, 640]];
      await at('.gs.is-setup button', all, 'the set up page keeps its words in its buttons');
      if (map === 'gtring') {
        await q.ev('window.__ride().controls(); return 1;');
        await q.until("return Boolean(document.querySelector('.ct .ct-kind'));", 30000);
        await at('.ct .ct-kind', all, 'and the Controls page in its tiles');
      }
    } finally {
      await p.close();
    }
  }
  console.log('words: a medal on a tile does not lie across its name, on a small phone on its side');
  const seed = `(() => { for (const id of ['drhoshi','drkiri','drbowl','drfuta','drmomi','drharbor','drclay','drtoge']) localStorage.setItem('webfpv.drive.best.v1.' + id + ':0', JSON.stringify({ total: 98.7, grade: 'S', beat: 2 })); })();`;
  const m = await openPage({ root: ROOT, width: 667, height: 375, url: '/index.html?unlock=1&edition=steam', seed: [seed] });
  const n = asks(m);
  try {
    await n.until('return Boolean(window.__shellReady && window.__ui && window.__ui.onGate());', 150000);
    await n.ev("window.__ui.act('gate-games'); return 1;");
    await sleep(600);
    await n.ev("const u = window.__ui; u.setCursor(u.items().findIndex((i) => i.card === 'mg-drive')); u.select(); return 1;");
    await n.until("return Boolean(document.querySelector('.tp-page .tp-medal'));", 60000);
    await sleep(1200);
    const over = await n.ev(`return [...document.querySelectorAll('.tp-card')].filter((c) => {
      const tag = c.querySelector('.tp-medal'); const name = c.querySelector('b');
      if (!tag || !name) return false;
      const a = tag.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(name);
      return [...r.getClientRects()].some((k) => Math.min(k.right, a.right) - Math.max(k.left, a.left) > 2 && Math.min(k.bottom, a.bottom) - Math.max(k.top, a.top) > 2);
    }).map((c) => c.querySelector('b').textContent);`);
    const tagged = await n.ev("return document.querySelectorAll('.tp-card .tp-medal').length;");
    check('every tile name is clear of its medal', tagged > 0 && over.length === 0, `${tagged} medals; under one: ${over.join(', ')}`);
  } finally {
    await m.close();
  }
}

/* The web's Browser or Steam page with a pad and nothing else: A was dead on
 * it and the D-pad walked the menu behind it. */
async function sceneSteamPage() {
  console.log('steampage: the Browser or Steam page, with a pad');
  const seed = `window.__pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad]; window.__went = 0;
    addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[href*="store.steampowered"]')) { window.__went += 1; e.preventDefault(); } }, true);
    localStorage.setItem('webfpv.settings.v3', JSON.stringify({ graphics: 'low', graphicsAuto: false, airframe: '5inch', airframeAsked: true }));`;
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: '/index.html', seed: [seed] });
  const { ev, until } = asks(page);
  const press = async (i) => {
    await ev(`window.__pad.buttons[${i}] = { pressed: true, value: 1 }; window.__pad.timestamp += 1; return 1;`);
    await sleep(250);
    await ev(`window.__pad.buttons[${i}] = { pressed: false, value: 0 }; window.__pad.timestamp += 1; return 1;`);
    await sleep(700);
  };
  try {
    await until('return Boolean(window.__shellReady && window.__ui && window.__ui.onGate());', 150000);
    await sleep(1500);
    await ev("window.__ui.openSteamPage('title'); return 1;");
    await until("return Boolean(document.querySelector('.steam-page'));", 30000);
    await sleep(900);
    const before = await ev('return window.__ui.cursor;');
    await press(13);
    const at = await ev("return [window.__ui.cursor, Boolean(document.activeElement && document.activeElement.closest('.steam-page'))];");
    check('the D-pad walks the page, not the menu behind it', at[0] === before && at[1], `cursor ${before} to ${at[0]}`);
    await ev("document.querySelector('.steam-page-buy').focus(); return 1;");
    await press(0);
    check('A on the store\'s button goes to the store', await ev('return window.__went > 0;'));
    await press(1);
    check('and B closes the page', await ev("return !document.querySelector('.steam-page');"));
  } finally {
    await page.close();
  }
}

try {
  if (wanted('pattern')) await scenePattern();
  if (wanted('listlate')) await sceneListLate();
  if (wanted('steampage')) await sceneSteamPage();
  if (wanted('words')) await sceneWords();
  for (const [map, card, verb] of [['dhsteps', 'mg-dhsteps', 'Ride'], ['surf', 'mg-surf', 'Surf'], ['drhoshi', 'mg-drive', 'Drive'], ['gtring', 'mg-gtring', 'Race']]) {
    if ([wanted('hands'), picked(`hands-${map}`)].some(Boolean)) {
      await sceneHands(map, card, verb);
    }
  }
  for (const name of Object.keys(LESSONS)) {
    if (wanted(`lesson-${name}`)) await sceneLesson(name);
    if (wanted(`lesson-${name}-touch`)) await sceneLessonTouch(name);
  }
  if (wanted('ride')) await sceneRide();
  if (wanted('rideday')) await sceneRideDay();
  if (wanted('rideedges')) await sceneRideEdges();
  if (wanted('ridefall')) await sceneRideFall();
  if (wanted('rideherd')) await sceneRideHerd();
  if (wanted('rideloads')) await sceneRideLoads();
  if (wanted('ridebreaks')) await sceneRideBreaks();
  if (wanted('overpause') || ['gtring', 'drift'].map((id) => picked(`overpause-${id}`)).some(Boolean)) await sceneOverPause();
  if (wanted('pausetrack')) await scenePauseTrack();
  if (wanted('fit')) await sceneFit();
  if (wanted('ridetouch')) await sceneRideTouch();
  if (wanted('ridewords')) await sceneRideWords();
  if (wanted('cardwords')) await sceneCardWords();
  if (wanted('ridetrack')) await sceneRideTrack();
  if (wanted('drive')) await sceneDrive();
  if (wanted('drivetouch')) await sceneDriveTouch();
  if (wanted('drivewheel')) await sceneDriveWheel();
  for (const game of ['drift', 'gt']) {
    /* all of it, or one of them: --only=controls-gt-stick */
    const some = RIGS.filter((k) => [wanted('controls'), picked(`controls-${game}`), picked(`controls-${game}-${k}`)].some(Boolean));
    if (some.length) await sceneControls(game, some);
  }
  for (const game of ['ride', 'surf']) {
    if (wanted(`keys-${game}`)) await sceneKeys(game);
  }
  if (wanted('rumble-ride')) await sceneRumbleRide();
  if (wanted('rumble-surf')) await sceneRumbleSurf();
  if (wanted('drivecircuit')) await sceneDriveCircuit();
  if (wanted('drivering')) await sceneDriveRing();
  if (wanted('drivesound')) await sceneDriveSound();
  if (wanted('film')) await sceneFilm();
  for (const map of ['surf', 'gtring', 'dhsteps', 'drift']) {
    if (wanted(`getin-${map}`)) await sceneGetIn(map);
  }
  if (wanted('anywhere')) await sceneAnywhere();
  if (wanted('anynight')) await sceneNightCars();
  if (wanted('tracks')) await sceneTracks();
  /* Both names are asked every time, so each is one the list below knows. */
  const prizes = wanted('achievements');
  for (const g of ['car', 'drift', 'bike', 'surf']) {
    if (wanted(`achievements-${g}`) || prizes) await sceneAchievements([g]);
  }
  if (wanted('nostore')) await sceneNoStore();
  if (wanted('cardback')) await sceneCardBack();
  if (wanted('gt')) await sceneGt();
  if (wanted('gtsound')) await sceneGtSound();
  if (wanted('away')) await sceneAway();
  if (wanted('gtfilm')) await sceneGtFilm();
  if (wanted('gtcrash')) await sceneGtCrash();
  if (wanted('gttouch')) await sceneGtTouch();
  if (wanted('gtload')) await sceneGtLoad();
  if (wanted('gtwheel')) await sceneGtWheel();
  if (wanted('gttrack')) await sceneGtTrack();
  if (wanted('gtcup')) await sceneGtCup();
  if (wanted('gtquali')) await sceneGtQuali();
  if (wanted('gtshots')) await sceneGtShots();
  if (wanted('gthours')) {
    await sceneGtHours();
    await sceneGtLamps();
  }
  if (wanted('menu')) await sceneMenu();
  if (wanted('afterpause')) await sceneAfterPause();
  if (wanted('quadswap')) await sceneQuadSwap();
  if (wanted('frontdoor')) await sceneFrontDoor();
  if (wanted('load')) await sceneLoadKeys();
  if (wanted('yard')) await sceneYard();
  if (wanted('touch')) await sceneTouch();
  if (wanted('herd')) await sceneHerd();
  if (wanted('driftbots')) await sceneDriftBots();
  /* The two downhill courses are the same round on bikes. */
  if (wanted('downhill')) {
    await sceneDriftBots('dhsteps', 'Sakamichi Steps');
    await sceneDriftBots('dhridge', 'Raijin Ridge', [STEAM_SEED]);
  }
  /* Filming the race cars is that round too. */
  if (wanted('gtquad')) {
    await sceneDriftBots('gtring', 'Ryusei Ring');
  }
  /* and round the four real circuits, a scene each: they take their time */
  for (const [id, name] of [['gteifel', 'Eifelwald'], ['gtparco', 'Parco Veloce'], ['gtardennes', 'Ardennes'], ['gteifelgp', 'Eifelwald Short']]) {
    if (wanted(`quad-${id}`)) {
      await sceneDriftBots(id, name);
    }
  }
  if (wanted('surffilm')) await sceneDriftBots('surf', 'Ryujin Point');
  if (wanted('surf')) await sceneSurf();
  if (wanted('surfsave')) await sceneSurfSave();
  if (wanted('surftouch')) await sceneSurfTouch();
  /* The goat map's score box: its arrow at the garage is up in a fight
   * too, by the owner's word of 2026-11-11 (sceneHerd). */
  if (wanted('goats')) await sceneMapGame('goats', 'goat-box');
  if (wanted('drift')) await sceneMapGame('drift', 'film-hud', false);
  if (wanted('dogfight')) await sceneDogfight();
  if (wanted('ribbon')) await sceneRibbon();
  if (wanted('scale')) await sceneScale();
  const none = [...only].filter((name) => !known.has(name));
  check('every scene asked for is one there is', none.length === 0, none.length ? `no ${none.join(', ')} in ${[...known].join(' ')}` : '');
} catch (e) {
  failures += 1;
  console.log(`  FAIL  ${e.message}`);
}
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
