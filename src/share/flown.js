/*
 * flown.js: how long a pilot flew each map and track, and when to ask them
 * to rate it.
 *
 * The owner's ask of 2026-12-16: "allow people to rate a track or map out
 * of 5 stars, prompt the player on leaving a track or map in web to rate
 * it. Then offer a filter by popularity (how many hours flight in each
 * map), rating or newest". So this file does two small things for the web
 * edition, and nothing in the Steam edition, which keeps its own consent
 * for every byte it sends (the caller checks STEAM_EDITION).
 *
 * THE CLOCK. A flight's seconds are counted from the screen changes the
 * menus already make (src/ui/ui.js show): the clock starts when the pilot
 * is in the air and stops on the pause menu, the results page or anything
 * else. Nothing is read per frame, nothing is sent while flying, and no
 * timer runs: the sum is a subtraction at a screen change. It goes to the
 * board when the pilot leaves the map or track (back to the title or a
 * picker, another map, or closing the tab), as ONE small post per visit
 * to that place (POST /api/flown, src/share/board.js postFlown), which the
 * board adds to a total per item. The board keeps no row per flight and
 * nothing about who flew, so the pilot's privacy is the same as before.
 *
 * THE ASK. On leaving, after two minutes or more in the air there, if this
 * browser has not rated it: one small dialog with five stars and Not now.
 * Never in the air, never twice for the same place inside two weeks, at
 * most once a visit, and after three Not nows in a row it goes quiet for a
 * month, because a pilot who keeps saying no has answered.
 *
 * LATENCY. None in flight: the only work is at a screen change, a few
 * subtractions and, on leaving, one localStorage read and one post.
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

export const ASK_KEY = 'webfpv.rateask.v1';

/* Two minutes in the air before a place is worth asking about. */
export const ASK_AFTER_S = 120;
/* The same place is not asked about again inside two weeks. */
export const ASK_AGAIN_MS = 14 * 24 * 3600 * 1000;
/* Three Not nows in a row and the ask is quiet for thirty days. */
export const QUIET_AFTER = 3;
export const QUIET_MS = 30 * 24 * 3600 * 1000;
/* The board adds no less than this, and no more than this in one post. */
export const POST_MIN_S = 10;
export const POST_MAX_S = 3600;

/*
 * The worlds that are not places to rate: the pilot's own map (its seat is
 * a board map when one is seated, which is rated as that map) and the mini
 * games' arenas, which the board's world list leaves out too (NOT_WORLDS
 * in its public/app.js). Nor is any other place on Earth (`place`), which
 * is somewhere else for every pilot. Their seconds are not counted either.
 */
export const UNRATED_WORLDS = new Set(['built', 'custom', 'goats', 'ball', 'school', 'place']);

/*
 * What is being flown, as { kind, id, name } or null, from what the menus
 * know: a board track seated on the race world, a board map seated on Your
 * map, or a shipped world.
 */
export function subjectOf({
  map, share, sharedMap, worldName,
}) {
  if (map === 'custom') {
    return share && share.id ? { kind: 'track', id: String(share.id), name: share.name || 'this track' } : null;
  }
  if (map === 'built') {
    return sharedMap && sharedMap.id ? { kind: 'map', id: String(sharedMap.id), name: sharedMap.name || 'this map' } : null;
  }
  if (!map || UNRATED_WORLDS.has(map)) {
    return null;
  }
  return { kind: 'world', id: String(map), name: worldName || 'this map' };
}

function keyOf(subject) {
  return subject ? `${subject.kind}:${subject.id}` : '';
}

/*
 * The clock. `now` is milliseconds, handed in, so a check can drive it.
 * fly(subject, now) when the pilot is in the air, land(now) when they are
 * not, and leave(now) when they have left the place: it returns what was
 * flown there, { subject, seconds }, or null, and starts afresh.
 */
export function createFlightClock() {
  let subject = null;
  let since = null;
  let ms = 0;
  const land = (now) => {
    if (since != null) {
      ms += Math.max(0, now - since);
      since = null;
    }
  };
  const leave = (now) => {
    land(now);
    const out = subject && ms > 0 ? { subject, seconds: Math.floor(ms / 1000) } : null;
    subject = null;
    ms = 0;
    return out;
  };
  return {
    /* In the air. A different place first closes the one before and hands
     * it back, so its seconds are not lost to the new one. */
    fly(next, now) {
      let left = null;
      if (keyOf(next) !== keyOf(subject)) {
        left = leave(now);
        subject = next;
      }
      if (subject && since == null) {
        since = now;
      }
      return left;
    },
    land,
    leave,
    subject: () => subject,
    seconds: (now) => Math.floor((ms + (since != null ? Math.max(0, now - since) : 0)) / 1000),
  };
}

/* What a post to the board carries, or null when there is nothing worth
 * sending: under POST_MIN_S is a spawn and a crash, not a flight. */
export function flownPost(left) {
  if (!left || !left.subject || !(left.seconds >= POST_MIN_S)) {
    return null;
  }
  return {
    kind: left.subject.kind,
    id: left.subject.id,
    seconds: Math.min(POST_MAX_S, Math.floor(left.seconds)),
  };
}

function readAsk(storage) {
  try {
    const raw = JSON.parse(storage.getItem(ASK_KEY) || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return {
        items: raw.items && typeof raw.items === 'object' ? raw.items : {},
        nos: Number.isInteger(raw.nos) ? raw.nos : 0,
        quietUntil: Number.isFinite(raw.quietUntil) ? raw.quietUntil : 0,
      };
    }
  } catch (e) {
    /* Unreadable reads as never asked. */
  }
  return { items: {}, nos: 0, quietUntil: 0 };
}

function writeAsk(storage, held, now) {
  /* Only the places asked about in the last two weeks are kept, so the
   * record cannot grow without end. */
  for (const [k, t] of Object.entries(held.items)) {
    if (!(now - t < ASK_AGAIN_MS)) {
      delete held.items[k];
    }
  }
  try {
    storage.setItem(ASK_KEY, JSON.stringify(held));
  } catch (e) {
    /* Storage refused: the visit's own once still holds. */
  }
}

/*
 * Whether to ask about what was just left. `rated` is the stars this
 * browser has already given it (src/share/rating.js myStars), `asked` is
 * whether this visit has asked already.
 */
export function shouldAsk(left, {
  rated = 0, asked = false, now = Date.now(), storage = null,
} = {}) {
  if (asked || rated || !left || !left.subject || !(left.seconds >= ASK_AFTER_S)) {
    return false;
  }
  if (!storage) {
    return true;
  }
  const held = readAsk(storage);
  if (now < held.quietUntil) {
    return false;
  }
  const last = held.items[keyOf(left.subject)];
  return !(Number.isFinite(last) && now - last < ASK_AGAIN_MS);
}

/* The ask was shown: remember the place, and count a Not now. */
export function noteAsked(subject, { said, now = Date.now(), storage = null } = {}) {
  if (!storage || !subject) {
    return;
  }
  const held = readAsk(storage);
  held.items[keyOf(subject)] = now;
  if (said === 'rated') {
    held.nos = 0;
  } else {
    held.nos += 1;
    if (held.nos >= QUIET_AFTER) {
      held.nos = 0;
      held.quietUntil = now + QUIET_MS;
    }
  }
  writeAsk(storage, held, now);
}
