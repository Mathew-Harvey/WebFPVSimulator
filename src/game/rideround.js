/*
 * rideround.js: what the four games on the ground (GT cars, drift cars, the
 * big waves and the hill bikes) are to a multiplayer room, said once for all
 * of them: what a room's round is there and how long it may be, whether this
 * page's rider is still in it, and when a rider has gone quiet.
 *
 * A GAME IS ASKED FOR WHAT IT ALREADY KEEPS: its `state`, and the page it has
 * up. 'done' is home in all four, 'out' is over the line and rolling, and a
 * GT car in a room says it on the car (`player.done`), because its race goes
 * on round it till the last of them is in.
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

/* A rider nothing has been heard of for this long is not drawn and not there
 * to be hit: their page is in a menu, in another tab or gone. Long enough for
 * a bad moment on a phone's network, which the room draws through. */
export const QUIET_MS = 1200;

/* What a round is on a map with a game on the ground, for the board and for
 * whoever comes in late: about how long it runs, and the longest it is worth
 * holding the room for somebody still out there. By the metre on a road, at
 * a new driver's pace and at a walking one. */
export function roundOf(dh, riders = 1) {
  const len = dh && dh.course && dh.course.length > 0 ? dh.course.length : 0;
  let about = 120;
  let most = 480;
  if (dh && dh.kind === 'drift') {
    about = 60;
    most = 240;
  } else if (dh && dh.laps > 0 && len) {
    about = (dh.laps * len) / 32;
    most = (dh.laps * len) / 13 + 60;
  } else if (dh && dh.id === 'surf') {
    about = 180;
  } else if (len) {
    /* down a hill they go one at a time (rideturns.js), so it is a ride each */
    about = (len / 11) * riders;
    most = (len / 3 + 60) * riders;
  }
  return { about: Math.round(about) * 1000, most: Math.round(most) * 1000 };
}

/* Whether a ride's page is up over it: a set up page, the results, a film. */
export function reading(ride) {
  return Boolean(ride.sheet || ride.setup || ride.edit || ride.reel || ride.table)
    || ride.state === 'garage' || ride.state === 'done' || ride.state === 'film' || ride.state === 'page';
}

/* Whether this page's rider is still to come home in the round they were
 * counted into. */
export function stillOut(ride) {
  if (ride.race && ride.player) {
    return ride.state === 'race' && Boolean(ride.inRoom) && !ride.player.done;
  }
  return !reading(ride) && ride.state !== 'out';
}

/*
 * WHEN TO STOP TELLING THE ROOM where this rider is. With a page up or the
 * game paused a car that has come to rest is nobody's: it was told all the
 * same, and stood on the road for every friend to hit. One that is rolling to
 * a stop is told till it has, and one its driver is sitting in is always told,
 * stopped or not, because it really is in the way.
 */
export class Parked {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.since = 0;
  }

  /* `w` is what the room would be told; true while it should not be. */
  at(w, idle, now) {
    const d = Math.abs(w.x - this.x) + Math.abs(w.y - this.y) + Math.abs(w.z - this.z);
    this.x = w.x;
    this.y = w.y;
    this.z = w.z;
    if (!idle || d > 0.02) {
      this.since = now;
    }
    return now - this.since > 400;
  }
}
