/*
 * attach.js: driving on a map or a track a pilot made. This is what such a map
 * carries for it, `map.downhill`, in the shape src/main.js asks a map with
 * something to drive for, and it is all there is of it until somebody gets in:
 * no more than a few functions. What finds the roads and the walls, what is
 * laid and both games themselves are fetched by the first of them (./play.js).
 *
 * A map with a drift car on it already has a `downhill` of its own
 * (../drift/attach.js). That one is kept, for its friends and its film, and
 * is given what is new here: the race cars, and the rest of the map to drive.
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

const WORDS = 'Press B to get in a car and drive here,\nwith your friends or while they film you.';

/*
 * `made` is what the map was built from: { doc, look, carSet, traffic, low,
 * race }. Null where nothing is driven: a room, where a car is bigger than
 * the way in.
 */
export function attachAnywhere(map, made) {
  if (!made || !made.doc) {
    return map.downhill || null;
  }
  const K = map.colliders;
  const had = map.downhill || null;
  const dh = had || {
    course: { name: made.doc.name },
    words: made.race ? null : WORDS,
    map,
    traffic: made.traffic || null,
    look: made.look || null,
    quality: map.graphics,
    bikes: null,
    self: {
      on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vy: 0, vz: 0,
    },
    clear: (a, b) => !K || !K.segmentCrossesAny(a[0], a[1], a[2], b[0], b[1], b[2]),
    drifters: null,
  };
  const { guest, sweep, dispose } = had || {};
  /* the page's own car, the friends' cars, what was found here */
  let kit = null;
  let gone = false;
  const fetched = () => {
    if (!kit) {
      kit = import('./play.js').then((m) => new m.Kit(dh, map, made, Boolean(had)));
      kit.catch(() => {
        kit = null;
      });
    }
    return kit;
  };
  /* THE PILOT'S NEXT GATE, its glow and the ribbon through the air to it, is
   * not the driver's: put out while there is one, and whatever it is by then
   * lit again for the quad. */
  let lit = true;
  const cues = ['setNextGate', 'setTrackGate'].filter((k) => map[k]).map((k) => {
    const light = map[k];
    let last = [-1, -1];
    map[k] = (...to) => {
      last = to;
      if (lit) {
        light(...to);
      }
    };
    return () => light(...(lit ? last : [-1, -1]));
  });
  dh.cue = (on) => {
    if (on !== lit) {
      lit = on;
      cues.forEach((f) => f());
    }
  };
  dh.own = true;
  /* its own drift cars to film from the air, or only the quad to go back to */
  dh.films = Boolean(had);
  dh.quiet = Boolean(made.race);
  dh.wheels = '';
  Object.defineProperty(dh, 'kind', { get: () => (dh.wheels === 'race' ? 'gt' : 'drift'), configurable: true });
  dh.play = () => fetched().then((k) => k.play(dh.wheels));
  /* A friend at the wheel. The bit that is a quad's spinning props is a drift
   * car's here and not a race car's, as on the circuits (src/net/pose.js). */
  let friends = null;
  dh.guest = (id, pose, handle, now, paint) => {
    if (had && pose.spinning) {
      return guest(id, pose, handle, now, paint);
    }
    if (friends) {
      return friends.guest(id, pose, handle, now, paint);
    }
    fetched().then((k) => {
      friends = gone ? null : k;
    }).catch(() => {});
    return false;
  };
  dh.sweep = (now) => {
    if (sweep) {
      sweep(now);
    }
    if (friends) {
      friends.sweep(now);
    }
  };
  if (made.race) {
    /* a track's world knows nothing of cars: they go when it does */
    const world = map.dispose;
    map.dispose = () => {
      dh.dispose();
      world.call(map);
    };
  }
  dh.dispose = () => {
    gone = true;
    if (kit) {
      kit.then((k) => k.dispose()).catch(() => {});
    }
    if (dispose) {
      dispose();
    }
  };
  return dh;
}
