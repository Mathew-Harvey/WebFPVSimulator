/*
 * flown-check.js: the picker's orders and the ask on leaving.
 *
 * The owner's ask of 2026-12-16: maps and tracks sorted into official and
 * pilot made, Newest that works, stars for every map and track, an ask to
 * rate on leaving one in the web game, and an order by hours flown. This
 * is the check for the parts that are not on the board (the board's own
 * npm test covers its routes):
 *
 *   1. every freestyle world has the day it shipped (WORLD_ADDED), or
 *      Newest cannot place it;
 *   2. sortShelf keeps the official half above the pilots' half in every
 *      order, sorts the worlds with the board's official maps (on the base
 *      Newest left the newest world behind every older one), puts a
 *      host's lead first, and Most flown orders by hours on every shelf;
 *   3. the flight clock counts the air and not the pause, hands back the
 *      place left when the pilot flies another, and a post is capped;
 *   4. the ask comes after two minutes and not before, never for a place
 *      already rated, once a visit, not again for that place inside two
 *      weeks, and goes quiet after three Not nows.
 *
 * Node only, no browser, seconds. Run it as `npm run check:flown`.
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

import { ALL_MAPS, MAPS, WORLD_ADDED } from '../src/maps/registry.js';
import { PICKER_ORDERS, entriesFrom, sortShelf } from '../src/picker/picker.js';
import { TRACKS } from '../src/maps/tracks.js';
import {
  ASK_AFTER_S, POST_MAX_S, createFlightClock, flownPost, noteAsked, shouldAsk, subjectOf,
} from '../src/share/flown.js';

let failed = 0;
function check(what, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  if (!ok) {
    failed += 1;
  }
}

/* 1 */
const worlds = MAPS.filter((m) => m.mode === 'freestyle');
const missing = worlds.filter((m) => !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(WORLD_ADDED[m.id] || ''));
check(`every freestyle world (${worlds.length}) has the day it shipped${missing.length ? `: missing ${missing.map((m) => m.id).join(', ')}` : ''}`, !missing.length);

/* 2 */
check('Most flown is offered on the maps shelf too', PICKER_ORDERS.some((o) => o.id === 'flown') && !PICKER_ORDERS.some((o) => o.tracksOnly));
const entries = entriesFrom({
  worlds: [
    { id: 'city', name: 'The town', added: WORLD_ADDED.city, flownSeconds: 90000, rating: { count: 4, avg: 4, score: 3.75 } },
    { id: 'northpole', name: 'North Pole', added: WORLD_ADDED.northpole, lead: true },
    { id: 'sqbando', name: 'Squadding Quads Bando', added: WORLD_ADDED.sqbando, flownSeconds: 4000 },
    { id: 'alps', name: 'Raicho Ridge', added: WORLD_ADDED.alps, rating: { count: 9, avg: 4.9, score: 4.6 } },
  ],
  maps: [
    { id: 'map-off', name: 'Infinity Loops', official: true, publishedUtc: '2026-10-15T00:00:00.000Z', flownSeconds: 100 },
    { id: 'map-new', name: 'Fresh pilot map', publishedUtc: '2026-12-16T00:00:00.000Z', flownSeconds: 999999, rating: { count: 50, avg: 5, score: 4.9 } },
    { id: 'map-old', name: 'Old pilot map', publishedUtc: '2026-11-01T00:00:00.000Z', flownSeconds: 7200 },
  ],
  tracks: [
    { id: 'trk-a', name: 'A', times: 50, flownSeconds: 3600 },
    { id: 'trk-b', name: 'B', times: 5, flownSeconds: 72000 },
    { id: 'trk-c', name: 'C', times: 9 },
  ],
});
const ids = (half) => half.map((e) => e.id).join(',');
const newest = sortShelf(entries, 'maps', 'newest');
check(`Newest: lead first, then the worlds and official maps newest first (${ids(newest.official)})`,
  ids(newest.official) === 'northpole,sqbando,alps,map-off,city');
check('Newest: a pilot map never rises above the official half', ids(newest.pilots) === 'map-new,map-old');
const flown = sortShelf(entries, 'maps', 'flown');
check(`Most flown on maps orders by hours (${ids(flown.official)} / ${ids(flown.pilots)})`,
  ids(flown.official) === 'northpole,city,sqbando,map-off,alps' && ids(flown.pilots) === 'map-new,map-old');
const rated = sortShelf(entries, 'maps', 'rated');
check(`Top rated sorts a world by its stars (${ids(rated.official)})`, rated.official[1].id === 'alps' && rated.official[2].id === 'city');
/* No stars yet, which is how a new player's Freestyle opens: the mini games'
 * tracks are the newest worlds there are, and led it with nine circuits. */
{
  const games = new Set(Object.values(TRACKS).flat().map((t) => t.map));
  const worlds = ALL_MAPS.filter((m) => m.mode === 'freestyle')
    .map((m) => ({ id: m.id, name: m.name, added: WORLD_ADDED[m.id], ground: games.has(m.id) }));
  const bare = sortShelf(entriesFrom({ worlds }), 'maps', 'rated').official;
  const first = bare.findIndex((e) => e.ground);
  check(`with no stars the places made to fly in come before the games' tracks (${bare.slice(0, 3).map((e) => e.id).join(',')} first, ${bare.length - first} tracks last)`,
    first > 20 && bare.slice(first).every((e) => e.ground));
  const starred = sortShelf(entriesFrom({ worlds: worlds.map((w) => (w.id === 'gtring' ? { ...w, rating: { count: 9, avg: 5, score: 4.8 } } : w)) }), 'maps', 'rated').official;
  check('and a track pilots gave stars to is placed by its stars', starred[0].id === 'gtring');
}
check('Most flown on tracks is hours first, times posted as the tie', ids(sortShelf(entries, 'five', 'flown').pilots) === 'trk-b,trk-a,trk-c');
check('an entry over an hour says how many hours, under an hour says nothing',
  entries.find((e) => e.id === 'city').facts.includes('25 hours flown') && !entries.find((e) => e.id === 'map-off').facts.some((f) => /flown/.test(f)));

/* 3 */
const town = subjectOf({ map: 'city', worldName: 'The town' });
check('a world is a subject, Your map and the mini games are not',
  town && town.kind === 'world' && !subjectOf({ map: 'built' }) && !subjectOf({ map: 'goats' }) && !subjectOf({ map: 'custom' }));
check('a seated board track and a seated board map are subjects',
  subjectOf({ map: 'custom', share: { id: 'trk-1', name: 'T' } }).kind === 'track'
  && subjectOf({ map: 'built', sharedMap: { id: 'm1', name: 'M' } }).kind === 'map');
const clock = createFlightClock();
check('first take off leaves nothing', clock.fly(town, 0) === null);
clock.land(60000);
clock.fly(town, 600000);
clock.land(660000);
const left = clock.leave(700000);
check(`the pause is not counted (${left && left.seconds} s)`, left && left.seconds === 120);
const c2 = createFlightClock();
c2.fly(town, 0);
const other = c2.fly(subjectOf({ map: 'alps', worldName: 'Raicho Ridge' }), 30000);
check('flying another place hands back the one left', other && other.subject.id === 'city' && other.seconds === 30);
check('a post under ten seconds is not sent', flownPost({ subject: town, seconds: 4 }) === null);
check('a post is capped', flownPost({ subject: town, seconds: 99999 }).seconds === POST_MAX_S);

/* 4 */
const mem = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const store = mem();
const long = { subject: town, seconds: ASK_AFTER_S };
check('not asked before two minutes', !shouldAsk({ subject: town, seconds: ASK_AFTER_S - 1 }, { storage: store }));
check('asked after two minutes', shouldAsk(long, { storage: store, now: 1e12 }));
check('never for a place already rated', !shouldAsk(long, { storage: store, rated: 4 }));
check('once a visit', !shouldAsk(long, { storage: store, asked: true }));
noteAsked(town, { said: 'later', storage: store, now: 1e12 });
check('not again inside two weeks', !shouldAsk(long, { storage: store, now: 1e12 + 13 * 864e5 }));
check('again after two weeks', shouldAsk(long, { storage: store, now: 1e12 + 15 * 864e5 }));
const alps = { subject: subjectOf({ map: 'alps' }), seconds: 999 };
const sq = { subject: subjectOf({ map: 'sqbando' }), seconds: 999 };
noteAsked(alps.subject, { said: 'later', storage: store, now: 1e12 + 1 });
noteAsked(sq.subject, { said: 'later', storage: store, now: 1e12 + 2 });
check('quiet for a month after three Not nows', !shouldAsk({ subject: subjectOf({ map: 'dock' }), seconds: 999 }, { storage: store, now: 1e12 + 20 * 864e5 }));
check('and asks again after it', shouldAsk({ subject: subjectOf({ map: 'dock' }), seconds: 999 }, { storage: store, now: 1e12 + 31 * 864e5 }));

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
