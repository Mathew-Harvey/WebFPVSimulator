/*
 * rides-selftest.js: a result of every game on the ground, all the way: the
 * page's own calls (src/share/rides.js) against the real board, list by
 * list. The page names the lists and the board decides which there are, in
 * two repositories, so a list only one of them knows is a post refused on
 * results a player has just ridden for. Then what the page says when the
 * board is away: a board that hangs, one that breaks, one that answers
 * nonsense and one that says no.
 *
 * The board half needs a checkout of the leaderboard beside this one, or
 * NET_BOARD naming it, and says it did not run without one.
 *
 *   npm run check:rides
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

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALL_LISTS } from '../src/maps/tracks.js';
import { asGood, fetchRides, postRide, valueOf } from '../src/share/rides.js';

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;
function check(name, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  failed += ok ? 0 : 1;
}
const said = (p) => p.then(() => '', (e) => e.message);

/* Every list there is, from the tracks themselves, and a result a good player
 * of it could have; a track with no line here is given ten minutes. */
const GOOD = {
  dhsteps: 128000, dhridge: 137000, gtring: 98000, gtparco: 118000, gtardennes: 149000, gteifelgp: 128000, gteifel: 421000,
  gtreiho: 109000, gtmount: 131000, gtridge: 94000, gtnuit: 246000,
};
const TIMES = ALL_LISTS.filter((l) => !l.marks).flatMap((l) => [[l.id, 'assist', (GOOD[l.id] || 600000) + 3000], [l.id, 'manual', GOOD[l.id] || 600000]]);
const MARKS = ALL_LISTS.filter((l) => l.marks).flatMap((l) => [[l.id, 'assist', 143], [l.id, 'manual', 158]]);

console.log('rides: numbers');
check('a time is as good when it is no longer', asGood({ ms: 90000 }, { ms: 90000 }) && !asGood({ ms: 90001 }, { ms: 90000 }));
check('marks are as good when they are no fewer', asGood({ points: 80 }, { points: 80 }) && !asGood({ points: 79 }, { points: 80 }));
check('a row is read by the number it has', valueOf({ ms: 5 }) === 5 && valueOf({ points: 0 }) === 0);

console.log('rides: a board that is not well');
{
  const held = [];
  const stub = http.createServer((req, res) => {
    const say = (code, body, type = 'application/json') => {
      res.writeHead(code, { 'content-type': type });
      res.end(body);
    };
    if (req.url.startsWith('/hang')) {
      held.push(res);
    } else if (req.url.startsWith('/broken')) {
      say(500, '{"error":"relation \\"rides\\" does not exist"}');
    } else if (req.url.startsWith('/page')) {
      say(200, '<html>a sign in page</html>', 'text/html');
    } else if (req.url.startsWith('/old')) {
      say(404, '{"error":"Nothing at that address."}');
    } else if (req.url.startsWith('/no')) {
      say(429, '{"error":"That is a lot of runs. Try again in a few minutes."}');
    } else {
      say(422, '{"error":"That name holds a word this board will not print.","code":"WORDS"}');
    }
  });
  await new Promise((k) => stub.listen(0, '127.0.0.1', k));
  const at = `http://127.0.0.1:${stub.address().port}`;
  const ride = { hill: 'dhridge', mode: 'assist', name: 'Rides test', flag: '', ms: 90000, crashes: 0 };
  const away = /^The board is not answering\. Your best is kept here/;
  const from = Date.now();
  const [hang, broken, page, no, words, off, old] = await Promise.all([
    said(postRide(ride, `${at}/hang`)), said(postRide(ride, `${at}/broken`)), said(postRide(ride, `${at}/page`)),
    said(postRide(ride, `${at}/no`)), said(postRide(ride, `${at}/words`)), said(postRide(ride, 'http://127.0.0.1:9')),
    said(postRide(ride, `${at}/old`)),
  ]);
  check('one that hangs is given up on', away.test(hang) && Date.now() - from < 15000, `${Date.now() - from} ms, "${hang}"`);
  check('one that breaks is away, in our words', away.test(broken), broken);
  check('so is one that answers with a page', away.test(page), page);
  check('and one that is not there', away.test(off), off);
  check('and one from before there were rides', away.test(old), old);
  check('a refusal is said as the board wrote it', no === 'That is a lot of runs. Try again in a few minutes.', no);
  check('a name it will not print is said shortly', words === 'That name is not allowed. Pick another.', words);
  held.forEach((r) => r.destroy());
  await new Promise((k) => stub.close(k));
}

const boardDir = [process.env.NET_BOARD, join(here, '..', '..', 'webfpvsimulator-leaderboard'), join(here, '..', '..', 'WebFPVSimulator-LeaderBoard')]
  .find((d) => d && existsSync(join(d, 'src', 'server.js')));
if (!boardDir) {
  console.log('rides: the real board NOT RUN, no checkout of the leaderboard beside this one (NET_BOARD names one)');
} else {
  console.log('rides: every list on the real board');
  /* The board takes thirty posts from one address and then asks for a rest,
   * which is right for a rider and short for this, so each few lists have a
   * board of their own. */
  const all = [...TIMES.map((l) => ['ms', ...l]), ...MARKS.map((l) => ['points', ...l])];
  const groups = [];
  for (let i = 0; i < all.length; i += 6) {
    groups.push(all.slice(i, i + 6));
  }
  await Promise.all(groups.map(async (lists, g) => {
    const dir = mkdtempSync(join(tmpdir(), 'rides-'));
    const port = 20000 + ((process.pid * 7 + g) % 20000);
    const env = { ...process.env, PORT: String(port), BOARD_FILE: join(dir, 'board.json') };
    delete env.DATABASE_URL;
    const board = spawn(process.execPath, [join(boardDir, 'src', 'server.js')], { env, stdio: 'ignore' });
    const at = `http://127.0.0.1:${port}`;
    try {
      let up = false;
      for (let i = 0; i < 150 && !up; i += 1) {
        up = await fetch(`${at}/api/rides?hill=dhridge&mode=assist`).then((r) => r.ok, () => false);
        if (!up) {
          await new Promise((k) => setTimeout(k, 100));
        }
      }
      if (!up) {
        check('the board is up', false);
        return;
      }
      for (const [kind, hill, mode, v] of lists) {
        const worse = kind === 'ms' ? v + 4000 : v - 9;
        const ride = (name, value) => ({
          hill, mode, name, flag: 'AU', [kind]: value, crashes: 0,
        });
        try {
          await postRide(ride('First rider', worse), at);
          const mine = await postRide(ride('Second rider', v), at);
          const kept = await postRide(ride('Second rider', worse), at);
          const read = await fetchRides({
            course: hill, mode, flag: 'AU', name: 'second rider',
          }, at);
          const order = read.world.map((r) => `${r.name} ${valueOf(r)}`).join(', ');
          check(`${hill} ${mode}`, mine.me.rank === 1 && kept.improved === false && valueOf(read.me) === v
            && read.me.flagRank === 1 && read.total === 2 && order === `Second rider ${v}, First rider ${worse}`
            && asGood(read.me, { [kind]: v }), order);
        } catch (e) {
          check(`${hill} ${mode}`, false, e.message);
        }
      }
      if (g === 0) {
        const third = (r) => said(postRide({ name: 'Third rider', crashes: 0, ...r }, at));
        check('a mark on a list of times is refused', /not a time/.test(await third({ hill: 'dhridge', mode: 'assist', points: 90 })));
        check('a time on a list of marks is refused', /not a score/.test(await third({ hill: 'drift', mode: 'assist', ms: 90000 })));
        check('more marks than there are is refused', /not a score/.test(await third({ hill: 'surf-heavy', mode: 'manual', points: 201 })));
        check('the waves for practice have no list', /not a list/.test(await third({ hill: 'surf-giant', mode: 'manual', points: 150 })));
      }
    } finally {
      board.kill();
      rmSync(dir, { recursive: true, force: true });
    }
  }));
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
