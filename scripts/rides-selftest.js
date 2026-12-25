/*
 * rides-selftest.js: a result of every game on the ground, all the way: the
 * page's own calls (src/share/rides.js) against the real board, list by
 * list. The page names the lists and the board decides which there are, in
 * two repositories, so a list only one of them knows is a post refused on
 * results a player has just ridden for. Then what the page says when the
 * board is away: a board that hangs, one that breaks, one that answers
 * nonsense and one that says no. And what it keeps: whose row is whose when
 * two riders have one name, the post that waited for the board, the result an
 * admin took off, and the one number a card and the results both say.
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

/* The browser's own keeping place, before anything reads it. */
const kept = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k), key: (i) => [...kept.keys()][i] ?? null, get length() { return kept.size; },
  },
});
const {
  asGood, fetchRides, mineOn, owe, owedOn, postRide, readList, sendOwed, valueOf,
} = await import('../src/share/rides.js');
const { bestOn, cardBests, clock, listById, sayValue } = await import('../src/share/ridelists.js');
const { ALL_LISTS, FREE, TRACKS } = await import('../src/maps/tracks.js');
const { STRETCHES, stretchId } = await import('../src/game/drift/stretches.js');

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
check('a time is as good when it is no longer', asGood({ ms: 130000 }, { ms: 130000 }) && !asGood({ ms: 130001 }, { ms: 130000 }));
check('marks are as good when they are no fewer', asGood({ points: 80 }, { points: 80 }) && !asGood({ points: 79 }, { points: 80 }));
check('a row is read by the number it has', valueOf({ ms: 5 }) === 5 && valueOf({ points: 0 }) === 0);

console.log('rides: one number, wherever it is read');
{
  check('a time never says sixty seconds', clock(119970) === '1:59.970' && clock(119999.6) === '2:00.000' && clock(59999) === '0:59.999', clock(119999.6));
  check('every track has its lists', Object.values(TRACKS).flat().every((t) => ALL_LISTS.some((l) => l.track === t.id)));
  /* A drift place is driven a stretch at a time, and a run is known by the
   * stretch: for a day not one of the eight places' lists could be posted to,
   * the free one's among them, because each was looked for by the place's own
   * name. The list is of the stretch that is judged there, the first. */
  const off = TRACKS.drift.filter((t) => STRETCHES[t.id]).filter((t) => {
    const l = listById(t.id);
    const S = STRETCHES[t.id][0];
    return !t.run || t.run.join() !== S.join() || l.run !== stretchId(t.id, S) || l.part !== S[0];
  }).map((t) => t.id);
  check('a drift place\'s list is of the stretch that is judged there, by the name its runs are kept by', off.length === 0 && TRACKS.drift.some((t) => t.run) && TRACKS.drift.every((t) => !t.run || STRETCHES[t.id]), off.join());
  kept.set(`webfpv.drive.best.v1.${stretchId(FREE.drift, STRETCHES[FREE.drift][0])}.assist`, JSON.stringify({ total: 36.7 }));
  check('so the free place\'s best is found for it', (bestOn(listById(FREE.drift), 'assist') || {}).points === 367);
  kept.clear();
  kept.set('webfpv.gt.best.v1.gteifel.shiden', JSON.stringify({ t: 404.8, splits: [] }));
  kept.set('webfpv.gt.best.v1.gtparco.raiko.raw', JSON.stringify({ t: 113.1, splits: [] }));
  check('a lap of a long circuit is on the card when that is the circuit it opens on', cardBests('gtparco')['mg-gtring'] === 'lap 1:53.100, Parco Veloce' && !cardBests()['mg-gtring'], JSON.stringify(cardBests('gtparco')));
  kept.set('webfpv.gt.best.v1.shiden', JSON.stringify({ t: 119.97, splits: [] }));
  kept.set('webfpv.gt.best.v1.okami', JSON.stringify({ t: 121.2, splits: [] }));
  kept.set('webfpv.downhill.best2.dhsteps.assist', JSON.stringify({ ms: 121340, splits: [1], crashes: 2 }));
  kept.set('webfpv.surf.best.v1', JSON.stringify({ 'heavy.assist': 17.2, 'clean.manual': 9.9, 'surfmotu:heavy.manual': 14.1, 'surfmotu:giant.manual': 18 }));
  kept.set('webfpv.drive.best.v1.gtring:2.assist', JSON.stringify({ total: 71 }));
  kept.set('webfpv.drive.best.v1.drift', JSON.stringify({ total: 58 }));
  const on = (id, way) => { const l = listById(id); const v = bestOn(l, way); return v ? sayValue(l, valueOf(v)) : ''; };
  const c = cardBests(FREE.car);
  check('the card says the lap the results have', c['mg-gtring'] === `lap ${on('gtring', 'assist')}, Ryusei Ring` && on('gtring', 'assist') === '1:59.970', c['mg-gtring']);
  check('and the run', c['mg-dhsteps'] === `ride ${on('dhsteps', 'assist')}, Sakamichi Steps` && on('dhsteps', 'assist') === '2:01.340' && bestOn(listById('dhsteps'), 'assist').crashes === 2, c['mg-dhsteps']);
  check('and the heat, on the waves that count, and says where', c['mg-surf'] === `heat ${on('surf-heavy', 'assist')}, Ryujin Point` && on('surf-heavy', 'assist') === '17.2' && !on('surf-heavy', 'manual') && on('surfmotu', 'manual') === '14.1', c['mg-surf']);
  check('and the drift, on any road', c['mg-drive'] === 'run 71.0' && on('drift', 'manual') === '58.0' && !on('drift', 'assist'), c['mg-drive']);
  check('nothing played is nothing said', !on('gteifelgp', 'manual') && !c['mg-dhridge']);
  kept.clear();
  /* and what was filmed from a quad on each game's tracks (src/ui/ui.js):
   * the drift cars' were on nobody's card */
  const { readGameBests } = await import('../src/ui/ui.js');
  for (const [map, card] of [[FREE.car, 'mg-gtring'], [FREE.drift, 'mg-drive'], [FREE.bike, 'mg-dhsteps'], [FREE.surf, 'mg-surf']]) {
    kept.set(`webfpv.drift.best.${map}:5inch`, '4200');
    const says = readGameBests();
    check(`a reel filmed on ${map} is on that game's card and no other`, says[card] === 'Best reel 4,200' && Object.keys(says).length === 1, JSON.stringify(says));
    kept.clear();
  }
}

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
    } else if (req.url.startsWith('/empty')) {
      say(200, '[]');
    } else if (req.url.startsWith('/half')) {
      say(200, '{"world":[],"total":0}');
    } else if (req.url.startsWith('/no')) {
      say(429, '{"error":"That is a lot of runs. Try again in a few minutes."}');
    } else {
      say(422, '{"error":"That name holds a word this board will not print.","code":"WORDS"}');
    }
  });
  await new Promise((k) => stub.listen(0, '127.0.0.1', k));
  const at = `http://127.0.0.1:${stub.address().port}`;
  const ride = { hill: 'dhridge', mode: 'assist', name: 'Rides test', flag: '', ms: 130000, crashes: 0 };
  const away = /^The board is not answering\. Your best is saved here/;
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
  /* It was handed on, and the results card stopped in the middle of painting
   * itself with "Reading the list" on it for good. */
  const empty = await said(fetchRides({ course: 'dhridge', mode: 'assist' }, `${at}/empty`));
  check('and one whose answer has no list in it', away.test(empty), empty);
  const half = await fetchRides({ course: 'dhridge', mode: 'assist' }, `${at}/half`);
  check('a list with no country half is a list still', Array.isArray(half.world) && Array.isArray(half.local));
  check('a refusal is said as the board wrote it', no === 'That is a lot of runs. Try again in a few minutes.', no);
  check('a name it will not print is said, with what to do', words === 'That name has a word in it that cannot go on the board. Pick another.', words);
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
    /* one nobody has: a port worked out from the process's own number was
     * another's now and then, on a machine with other checks running */
    const port = await new Promise((r) => {
      const s = http.createServer().listen(0, '127.0.0.1', () => { const { port: n } = s.address(); s.close(() => r(n)); });
    });
    const env = {
      ...process.env, PORT: String(port), BOARD_FILE: join(dir, 'board.json'), BOARD_ADMIN_TOKEN: 'rides-selftest-rides-selftest-rides',
    };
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
        check('a time on a list of marks is refused', /not a score/.test(await third({ hill: 'drift', mode: 'assist', ms: 130000 })));
        /* WHOSE ROW. Sam posts; another Sam, on another machine, is not told
         * they are the first one, and the first is still known by the row. */
        const L = { course: 'dhridge', mode: 'manual' };
        globalThis.window = { location: { search: `?board=${encodeURIComponent(at)}`, hostname: 'localhost' }, addEventListener() {} };
        kept.set('webfpv.pilot.name', 'Sam');
        const sam = { hill: 'dhridge', mode: 'manual', name: 'Sam', flag: '', ms: 136000, crashes: 0 };
        kept.set('webfpv.ride.owed.v1', '{}');
        owe(sam);
        check('a post that waits for the board is kept', owedOn('dhridge', 'manual')?.ms === 136000);
        owe({ ...sam, ms: 137000 });
        check('and a worse one does not take its place', owedOn('dhridge', 'manual')?.ms === 136000);
        await sendOwed();
        const seen = await readList(L);
        check('and goes up once it answers', !owedOn('dhridge', 'manual') && seen.mine?.ms === 136000 && !seen.other && mineOn('dhridge', 'manual').id === seen.mine.id, JSON.stringify(seen.mine));
        await sendOwed();
        check('and once only', (await fetchRides(L, at)).total === seen.total);
        const mineKept = kept.get('webfpv.ride.mine.v1');
        kept.delete('webfpv.ride.mine.v1');
        const namesake = await readList({ ...L, best: { ms: 139000, crashes: 0 } });
        check('somebody else with the name is not shown the row as theirs', !namesake.mine && namesake.other?.name === 'Sam', JSON.stringify(namesake.mine));
        const early = await readList({ ...L, best: { ms: 136000, crashes: 0 } });
        check('a row posted before ids were kept is known by its number', early.mine?.name === 'Sam' && Boolean(mineOn('dhridge', 'manual')));
        kept.set('webfpv.ride.mine.v1', mineKept);
        kept.set('webfpv.pilot.name', 'Samantha');
        check('and a rider who changes their name still has their row', (await readList(L)).mine?.name === 'Sam');
        const flagged = await postRide({ ...sam, flag: 'JP' }, at);
        check('a flag is changed on the row that is up', flagged.me.flag === 'JP' && flagged.me.id === seen.mine.id && !flagged.improved, JSON.stringify(flagged.me));
        const phone = await postRide({ ...sam, name: 'Call 0412345678', ms: 135000 }, at).then(() => null, (e) => e);
        check('a phone number is not a name, and is said to be the name', phone?.code === 'NAME' && /phone number/.test(phone.message), phone?.message);
        const soon = await postRide({ ...sam, hill: 'gtring', ms: 53999 }, at).then(() => null, (e) => e);
        check('a lap no car could do is refused, and says track', /track/.test(soon?.message || '') && !/course/.test(soon?.message || ''), soon?.message);
        check('more marks than there are is refused', /not a score/.test(await third({ hill: 'surf-heavy', mode: 'manual', points: 201 })));
        check('the waves for practice have no list', /not a list/.test(await third({ hill: 'surf-giant', mode: 'manual', points: 150 })));
        /* THE ONE AN ADMIN TOOK OFF: the browser still has it as its best. */
        const off = await fetch(`${at}/api/rides/${seen.mine.id}/remove`, { method: 'POST', headers: { authorization: 'Bearer rides-selftest-rides-selftest-rides' } });
        owe(sam);
        await sendOwed();
        check('a result that was taken off does not come back by itself', off.ok && !(await fetchRides({ ...L, name: 'Sam' }, at)).me && mineOn('dhridge', 'manual').off === 136000 && !owedOn('dhridge', 'manual'), `${off.status}`);
      }
    } finally {
      board.kill();
      rmSync(dir, { recursive: true, force: true });
    }
  }));
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
