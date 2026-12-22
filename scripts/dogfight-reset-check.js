/*
 * dogfight-reset-check.js: a reset in a dogfight, in the real shell
 * (headless Chromium). bug-946e931d, 2026-12-08, filed on the Quad Ball
 * arena: "You can just click R when a missile is coming at you, and it
 * wont hit you." The rule is the game's (caughtOnReset in
 * src/game/dogfight.js, held in Node by scripts/dogfight-selftest.js);
 * this is the shell's half of it: R reaches the game as a teleport and the
 * missile on the pilot catches them, R with nothing on them costs nothing,
 * and the set down (X) puts the craft down where it was on the arena's
 * pitch and reaches the game as a teleport too, because every move of the
 * craft goes through resetCraft in src/main.js.
 *
 * The missile is put on the game by its own methods rather than waited for
 * from a bot: where a bot fires from is its brain's business and the seeded
 * Node arena's to prove. Its shooter is held still, down the pitch from
 * the spawn, so the spawn is behind the missile's nose and a reset that was
 * read as flight would lose it, as it did on main e9e1e50.
 *
 *   node scripts/dogfight-reset-check.js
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
import { answerQuadPicker, openPage } from '../tests/lib/page.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const sleep = (ms) => new Promise((r) => {
  setTimeout(r, ms);
});

let failures = 0;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`  PASS  ${name}${detail ? `: ${detail}` : ''}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `: ${detail}` : ''}`);
  }
}

const G = 'const g = window.__dogfight();';
const KEY = (code, key) => `window.dispatchEvent(new KeyboardEvent('keydown', { code: '${code}', key: '${key}' }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code: '${code}', key: '${key}' })); return 1;`;

/* A page on map `id` (its view's id `viewId`), with a dogfight of one bot
 * held still, the round running, and `body` run against it. A link to the
 * arena flies at once; a map whose link opens on the title is put in
 * flight by the first placing of the craft. */
async function session(id, viewId, body) {
  const page = await openPage({ root: ROOT, width: 1280, height: 720, url: `/index.html?map=${id}&fly=1` });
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
  try {
    check('the shell comes up', await until('return !!window.__shellReady', 120000));
    check(`the map is ready: ${id}`, await until(`const m = window.__map ? window.__map() : null; return Boolean(m && m.ready && m.id === '${viewId}');`, 150000));
    await sleep(2500);
    if (await ev("const d = document.querySelector('.name-dialog'); return Boolean(d && !d.hidden && document.querySelector('.qp-page'));")) {
      await answerQuadPicker(page, 15000).catch(() => {});
    }
    if (id === 'ball') {
      check('in flight', await until("return window.__ui.screen === 'flight'", 30000));
    }
    await ev("window.__ui.dogfight = { bots: 1, skill: 'rookie', round: '3m', hits: 'arcade' }; return 1;");
    check('a dogfight builds', await until(`${G} return Boolean(g) && !g.room && g.inCount === 2 && g.constructor.name === 'Dogfight';`, 60000));
    await sleep(800);
    /* Where the spawn is, and which way down the pitch, while the craft
     * still sits on it. */
    const spawn = await ev(`${G} const n = Math.hypot(g.fx[0], g.fz[0]) || 1; return { x: g.x[0], y: g.y[0], z: g.z[0], fx: g.fx[0] / n, fz: g.fz[0] / n, k: g.k };`);
    const { fx, fz, k } = spawn;
    const sx = -fz;
    const sz = fx;
    const at = (along, side, up) => [spawn.x + (fx * along + sx * side) * k, spawn.y + up * k, spawn.z + (fz * along + sz * side) * k];
    /* Up in the air down the pitch, hovering, until the round runs and the
     * pilot's takeoff shield is spent. */
    const fly = async (along, side, up) => {
      const [x, y, z] = at(along, side, up);
      await ev(`window.__placeCraft(${x}, ${y}, ${z}); window.__stick(0, 0, 0, 0.5); return 1;`);
      return until(`${G} return g.running && g.live(0);`, 15000);
    };
    /* The bot held still, a shooter only. */
    await ev(`${G} g.isBot[1] = 0; return 1;`);
    check('the round runs once the pilot is up', await fly(35, 8, 5));
    await ev(`${G} g.shieldUntil[0] = 0; return 1;`);

    await body({ ev, until, at, fly, spawn });
    const errs = page.errors.filter((e) => !/api\/|ERR_CONNECTION_REFUSED|Failed to load resource/.test(e));
    check('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally {
    await page.close();
  }
}

async function main() {
  /* The ticket's map: R, with nothing on the pilot and with a missile. */
  await session('ball', 'ball', async ({
    ev, until, at, fly, spawn,
  }) => {
    /* R with nothing on the pilot. */
    const before = await ev(`${G} return { hp: g.hp[0], popped: g.popped[0], round: g.round };`);
    await ev(KEY('KeyR', 'r'));
    await sleep(1200);
    const after = await ev(`${G} return { hp: g.hp[0], popped: g.popped[0], d: Math.hypot(g.x[0] - ${spawn.x}, g.z[0] - ${spawn.z}) / g.k, round: g.round };`);
    check('R with nothing on the pilot costs nothing', after.hp === before.hp && after.popped === before.popped, JSON.stringify({ before, after }));
    check('and puts them back on the spawn, the round going on', after.d < 1 && after.round === before.round, JSON.stringify({ before, after }));

    /* R with a locked missile on the pilot, the spawn behind its nose: the
     * shooter is 27 m back down the pitch, so the missile flies away from
     * the spawn and R puts the pilot behind it. */
    check('up again', await fly(35, 8, 5));
    const fired = await ev(`${G} const [x, y, z] = ${JSON.stringify(at(8, 8, 5))};
      g.x[1] = x; g.y[1] = y; g.z[1] = z; g.xPrev[1] = x; g.yPrev[1] = y; g.zPrev[1] = z;
      g.fx[1] = ${spawn.fx}; g.fy[1] = 0; g.fz[1] = ${spawn.fz}; g.alive[1] = 1;
      g.hp[0] = g.hpMax; g.shieldUntil[0] = 0; g.dodged[0] = 0;
      g.lockOn[1] = 0; g.lockMs[1] = 10000; g.rack[1] = 4; g.missileAt[1] = 0;
      const was = { hits: g.hits[1] };
      const ok = g.launch(1, g.clockMs);
      ${KEY('KeyR', 'r').replace(/return 1;$/, '')}
      let s = -1; for (let m = 0; m < g.mAlive.length; m += 1) if (g.mAlive[m] && g.mTarget[m] === 0) s = m;
      return { ok, was, hp: g.hp[0], missile: s };`);
    check('a locked missile leaves for the pilot, and R is pressed with it in the air', fired.ok && fired.missile >= 0, JSON.stringify(fired));
    await sleep(1500);
    const caught = await ev(`${G} let on = 0; for (let m = 0; m < g.mAlive.length; m += 1) if (g.mAlive[m] && g.mTarget[m] === 0) on += 1;
      return { hp: g.hp[0], max: g.hpMax, dodged: g.dodged[0], hits: g.hits[1], on, d: Math.hypot(g.x[0] - ${spawn.x}, g.z[0] - ${spawn.z}) / g.k };`);
    check('R does not shake it: the missile catches the pilot, a direct hit', caught.hp === caught.max - 55 && caught.hits === fired.was.hits + 1 && caught.on === 0, JSON.stringify(caught));
    check('and it is not counted a dodge', caught.dodged === 0, JSON.stringify(caught));
    check('the pilot is back on the spawn', caught.d < 1, JSON.stringify(caught));

    /* The set down reaches the game as a teleport, here on the arena's
     * pitch, where until 2026-12-09 it found no spot at all and fell back
     * to the full reset (restSpotAt's seat rule, held in Node by check:clip).
     * The craft is put low and X pressed at once, inside the set down's
     * reach: left to hover it climbs out of it. */
    await ev(`${G} const step = g.step.bind(g); g.__teleports = 0; g.step = (m, t) => { if (t) g.__teleports += 1; return step(m, t); }; return 1;`);
    check('up again, for the set down', await fly(20, -8, 3));
    await ev(`${G} g.__teleports = 0; return 1;`);
    await sleep(400);
    const quiet = await ev(`${G} return g.__teleports;`);
    const low = at(20, -8, 1.5);
    await ev(`window.__placeCraft(...${JSON.stringify(low)}); ${KEY('KeyX', 'x')}`);
    await sleep(1200);
    const setDown = await ev(`${G} const c = window.__craftState(); return { teleports: g.__teleports, landed: c.landed,
      fromPlace: Math.hypot(c.worldX - ${low[0]}, c.worldZ - ${low[2]}) / g.k, fromSpawn: Math.hypot(c.worldX - ${spawn.x}, c.worldZ - ${spawn.z}) / g.k };`);
    check('flying on, no feed is a teleport', quiet === 0, `${quiet}`);
    check('X over the pitch sets the craft down where it was, not back on the spawn', setDown.fromPlace < 1 && setDown.fromSpawn > 10, JSON.stringify(setDown));
    check('and the game is told it was put there', setDown.teleports >= 1, JSON.stringify(setDown));
  });
  console.log(failures ? `${failures} failed` : 'all passed');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
