/*
 * room.js: a flight shared with other pilots, as the shell sees it.
 *
 * Three jobs, none of which touch the physics. It sends this pilot's
 * rendered pose twenty times a second, read from the same interpolated
 * world pose the hero craft is drawn at; it keeps a RemotePilot for every
 * other pilot in the room and feeds it the poses the board relays; and it
 * answers "where is each of them now" once a frame for the renderer. The
 * connection itself is src/net/link.js, and the craft they are drawn as is
 * src/render/roomcraft.js. Stage 2 of the multiplayer plan, behind ?mp=1.
 *
 * SENDING NOTHING IS A FEATURE. A pose that has not changed since the last
 * one sent is not sent again: a pilot parked on the pad, paused or reading
 * a menu costs the board and everyone in the room nothing, and the board
 * already gives a pilot who arrives later the last pose it holds. "Not
 * changed" is under a pose unit of movement and a hundredth of a degree of
 * turn, which is below what the wire carries anyway.
 *
 * The pilot's own clock is performance.now, the same clock the frame loop
 * runs on, sent as its low sixteen bits; remote.js learns each sender's
 * clock from their poses, so no clocks are ever set or compared.
 *
 * DIRECT LINKS (stage 5, src/net/peers.js) sit beside the board, not in
 * place of it: every pose still goes up to the board, which needs it to
 * choose who is near and to relay it to the far pilots, and the same 16
 * bytes go to each pilot this one is linked to. A pose that comes both ways
 * while a link comes up or goes down is dropped the second time by its
 * sender clock, so the remote pilot never sees it twice.
 *
 * No three.js here either, so scripts/net-selftest.js can put a session
 * through a real board in Node.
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

import { RoomLink } from './link.js';
import { Peers } from './peers.js';
import {
  I16_MAX, KIND_POSE, POSE_ENTRY_BYTES, POSE_UP_BYTES, SCALES, decodeFrame, decodePoseAt, encodePose, poseFlags,
} from './pose.js';
import { RemotePilot } from './remote.js';

/* Twenty a second, the board's relay rate for near pilots. */
export const POSE_INTERVAL_MS = 50;
const POSE_SLACK_MS = 4;
/* Under a hundredth of a degree of turn the attitude counts as unchanged.
 * The dot of two unit quaternions is the cosine of half the turn between
 * them, and one minus the cosine of half a hundredth of a degree is about
 * 3.8e-9. */
const SAME_TURN_DOT = 1 - 3.8e-9;
/* A rider at rest is said again this often, where a quad at rest is said once
 * and then not at all. A car nobody has heard from for QUIET_MS
 * (src/game/rideround.js) is taken off the road, and one waiting on the grid
 * has to stay on it. */
const RIDER_REST_MS = 300;
/* How often the links are looked at for a retry. */
const PEER_TICK_MS = 1000;
/*
 * A NEW POSE UNIT, when the host swaps the room's quad (swapQuad in
 * src/net/together.js): the board sends every pilot the room with the new
 * scale, and a pose sent by a pilot who has not heard it yet is in the old
 * unit, which reads at twice or half the distance. So for UNIT_SETTLE_MS
 * after hearing it no pose is read or sent and the ones held are dropped,
 * and then every pilot sends once whether or not it moved, because a quad
 * parked on the spawn sends nothing and would stay unseen. The first pose
 * after the moment always lands after the moment has ended for whoever
 * reads it: it left later than the room reached its sender, and came by
 * the board, which sent both pilots the room at once. An old pose is only
 * read late by a pilot whose own link takes over a quarter of the moment
 * each way. The splash over the swap lasts longer.
 */
const UNIT_SETTLE_MS = 600;

export class RoomSession {
  /*
   * url, key, handle, avatar: as RoomLink. onEvent hears the link's
   * events, after the session has acted on them. now: the frame clock.
   */
  constructor({
    url, key, handle, avatar, pick = null, onEvent = () => {}, now = () => performance.now(), WebSocketImpl,
    RTC = globalThis.RTCPeerConnection || null,
  }) {
    this.now = now;
    this.onEvent = onEvent;
    this.units = SCALES[0];
    this.unitsAt = -Infinity;
    this.resendAt = 0;
    this.remotes = new Map();
    /* what a place is said in on a map too big for the usual (./lapwire.js),
     * and the last that came of everybody, as it came: whoever is parked has
     * said so once, and may have before this page had the map to read it by */
    this.wire = null;
    this.raw = new Map();
    this.up = new Uint8Array(POSE_UP_BYTES);
    this.lastSentAt = -Infinity;
    this.last = {
      flags: -1, ix: 0, iy: 0, iz: 0, qx: 0, qy: 0, qz: 0, qw: 1, still: true,
    };
    this.posesSent = 0;
    this.posesHeard = 0;
    this.scratch = {
      px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, qw: 1, cut: false, spinning: false, resets: 0,
    };
    this.link = new RoomLink({
      url,
      key,
      handle,
      avatar,
      pick,
      WebSocketImpl,
      onEvent: (name, data) => this.heard(name, data),
      onPoses: (bytes) => this.poses(bytes),
    });
    this.peers = new Peers({
      link: this.link,
      RTC,
      onPose: (id, bytes) => this.peerPose(id, bytes),
    });
    this.peerTickAt = 0;
    this.peerPoses = 0;
  }

  /* The map this page is on now, by its `wire`, or null for one that needs
   * none. */
  lay(wire) {
    const to = wire || null;
    if (to === this.wire) {
      return;
    }
    this.wire = to;
    this.remotes.clear();
    this.last.flags = -1;
    this.last.still = false;
    if (!to) {
      return;
    }
    const at = this.now();
    for (const [id, bytes] of this.raw) {
      if (this.link.pilots.has(id) || this.link.bots.has(id)) {
        this.take(id, bytes, 0, at);
      }
    }
  }

  /* A pose for the wire, whoever's: this pilot's or a bot's. */
  encode(out, clockMs, flags, px, py, pz, qx, qy, qz, qw, who = 0) {
    return this.wire ? this.wire.encode(out, this.units, clockMs, flags, px, py, pz, qx, qy, qz, qw, who)
      : encodePose(out, this.units, clockMs, flags, px, py, pz, qx, qy, qz, qw);
  }

  /* The fifteen bytes of a pose at `at` of a frame, on a map with a wire of
   * its own or kept for when there is one. */
  take(id, u8, at, now) {
    let r = this.remotes.get(id);
    if (!r) {
      r = new RemotePilot(id);
      this.remotes.set(id, r);
    }
    const view = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    return r.push(this.wire.decode(view, at, this.units, this.wireScratch || (this.wireScratch = {})), now);
  }

  /* The last of theirs, as it came. */
  keep(id, u8, at) {
    let b = this.raw.get(id);
    if (!b) {
      b = new Uint8Array(POSE_ENTRY_BYTES - 1);
      this.raw.set(id, b);
    }
    for (let i = 0; i < b.length; i += 1) {
      b[i] = u8[at + i];
    }
  }

  get inRoom() {
    return this.link.inRoom;
  }

  get you() {
    return this.link.you;
  }

  get room() {
    return this.link.room;
  }

  get invite() {
    return this.link.invite;
  }

  host(room) {
    this.link.host(room);
  }

  join(code, opts) {
    this.link.join(code, opts);
  }

  away(on) {
    this.link.away(on);
  }

  look(avatar, handle, pick) {
    return this.link.look(avatar, handle, pick);
  }

  leave() {
    this.peers.reset();
    this.link.leave();
    this.remotes.clear();
    this.raw.clear();
  }

  /* Stage 4: a quick chat word, a typed line, a report. */
  say(line) {
    return this.link.say(line);
  }

  chat(text, face) {
    return this.link.chat(text, face);
  }

  report(id, why) {
    return this.link.report(id, why);
  }

  claim(stop) {
    return this.link.claim(stop);
  }

  unname(id) {
    return this.link.unname(id);
  }

  heard(name, data) {
    if (name === 'welcome' || name === 'room') {
      const units = data.room && data.room.scale;
      if (SCALES.includes(units) && units !== this.units) {
        this.units = units;
        if (name === 'room') {
          const t = this.now();
          this.unitsAt = t;
          this.resendAt = t + UNIT_SETTLE_MS;
          this.remotes.clear();
          this.raw.clear();
        }
      }
      if (name === 'welcome') {
        /* A resume after a deploy can come back with other ids; the poses
         * held for the old ones would be drawn at the wrong pilots, and the
         * links are to the old ids too. */
        this.remotes.clear();
        this.raw.clear();
        this.last.flags = -1;
        this.peers.reset();
        this.peers.setIce(data.ice, data.you);
      }
    } else if (name === 'bots') {
      /* A seat gone is a pilot gone. */
      for (const id of [...this.remotes.keys()]) {
        if (id > 200 && !this.link.bots.has(id)) this.remotes.delete(id);
      }
      for (const id of [...this.raw.keys()]) {
        if (id > 200 && !this.link.bots.has(id)) this.raw.delete(id);
      }
    } else if (name === 'left') {
      this.remotes.delete(data.id);
      this.raw.delete(data.id);
      this.peers.drop(data.id, false);
    } else if (name === 'ice') {
      this.peers.setIce(data.ice, this.link.you);
      this.peers.tick();
    } else if (name === 'peers') {
      this.peers.want(data.ids);
    } else if (name === 'signal') {
      this.peers.signal(data.from, data.data);
    }
    this.onEvent(name, data);
  }

  /* A pose that came over a direct link: the 16 bytes the pilot sent. */
  peerPose(id, bytes) {
    if (!this.link.pilots.has(id) || bytes.length !== POSE_UP_BYTES || bytes[0] !== KIND_POSE || this.settling()) {
      return;
    }
    this.keep(id, bytes, 1);
    if (this.wire) {
      if (this.take(id, bytes, 1, this.now())) {
        this.posesHeard += 1;
        this.peerPoses += 1;
      }
      return;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const pose = decodePoseAt(view, 1, this.units, this.peerScratch || (this.peerScratch = {}));
    let r = this.remotes.get(id);
    if (!r) {
      r = new RemotePilot(id);
      this.remotes.set(id, r);
    }
    if (r.push(pose, this.now())) {
      this.posesHeard += 1;
      this.peerPoses += 1;
    }
  }

  /* Inside UNIT_SETTLE_MS of a new pose unit. */
  settling() {
    return this.now() - this.unitsAt < UNIT_SETTLE_MS;
  }

  poses(bytes) {
    if (this.settling()) {
      return;
    }
    const at = this.now();
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let e = 0;
    decodeFrame(u8, this.units, (id, pose) => {
      const from = 2 + e * POSE_ENTRY_BYTES;
      e += 1;
      if (id === this.link.you || !(this.link.pilots.has(id) || this.link.bots.has(id))) {
        return;
      }
      this.keep(id, u8, from);
      if (this.wire) {
        this.posesHeard += this.take(id, u8, from, at) ? 1 : 0;
        return;
      }
      let r = this.remotes.get(id);
      if (!r) {
        r = new RemotePilot(id);
        this.remotes.set(id, r);
      }
      if (r.push(pose, at)) {
        this.posesHeard += 1;
      }
    });
  }

  /*
   * This pilot's pose, every frame, in scene world metres, whether the
   * props are turning, how many times the craft has been put back, and, on a
   * bike, the bike's bits (pose.js FLAG_RIDE).
   * Sends at most one pose every POSE_INTERVAL_MS, and none when nothing
   * changed but the one copy that says a moving craft stopped. Returns true when one went. Positional, so the frame loop
   * that calls it allocates nothing.
   */
  uplink(px, py, pz, qx, qy, qz, qw, spinning = false, resets = 0, ride = 0) {
    /* While the board is being reconnected, the direct links carry on:
     * the nearest pilots are still here. */
    if (!this.link.inRoom && !this.peers.links.size) {
      return false;
    }
    const t = this.now();
    /* Frames do not land on 50 ms, so three 16.7 ms frames can measure
     * 49.9 and a 60 Hz display would send every fourth: 15 a second. The
     * slack keeps it at every third, and the board's limit of 40 a second
     * is still a long way off. */
    if (t - this.lastSentAt < POSE_INTERVAL_MS - POSE_SLACK_MS) {
      return false;
    }
    /* Nobody reads a pose in the moment after a new unit, so none goes. */
    if (this.settling()) {
      return false;
    }
    const L = this.last;
    if (this.resendAt && t >= this.resendAt) {
      this.resendAt = 0;
      L.flags = -1;
    }
    const flags = poseFlags(spinning, resets, ride);
    const ix = Math.round(px * this.units);
    const iy = Math.round(py * this.units);
    const iz = Math.round(pz * this.units);
    const dot = Math.abs(qx * L.qx + qy * L.qy + qz * L.qz + qw * L.qw);
    /*
     * Unchanged since the last one sent: nothing goes, except once. The
     * reader carries a pilot on along the last segment past the newest
     * pose (src/net/remote.js, sample), so a craft that stops dead would
     * be drawn up to 150 ms of its last speed past where it stopped, for
     * as long as it stays parked. One more copy of the resting pose, with
     * the time it was still at, makes the last segment a standing one,
     * and that is all a stop costs: one pose.
     */
    const same = flags === L.flags && ix === L.ix && iy === L.iy && iz === L.iz && dot >= SAME_TURN_DOT;
    if (same && L.still && !(ride && t - this.lastSentAt >= RIDER_REST_MS)) {
      return false;
    }
    this.encode(this.up, Math.round(t), flags, px, py, pz, qx, qy, qz, qw);
    /* a circuit's own wire (lapwire.js) reaches as far as its circuit does */
    const out = !this.wire && Math.max(Math.abs(px), Math.abs(py), Math.abs(pz)) * this.units >= I16_MAX;
    if (out !== Boolean(this.isOut)) {
      this.isOut = out;
      if (out) {
        this.onEvent('far', {});
      }
    }
    const viaBoard = this.link.sendPose(this.up);
    const viaLinks = this.peers.send(this.up);
    if (t - this.peerTickAt > PEER_TICK_MS) {
      this.peerTickAt = t;
      this.peers.tick();
    }
    if (!viaBoard && !viaLinks) {
      return false;
    }
    this.lastSentAt = t;
    /* A first pose, or the first after a new unit, is the only one its
     * readers hold, and one pose is drawn where it is: nothing to resend. */
    L.still = same || L.flags === -1;
    if (same) {
      this.posesSent += 1;
      return true;
    }
    L.flags = flags;
    L.ix = ix;
    L.iy = iy;
    L.iz = iz;
    L.qx = qx;
    L.qy = qy;
    L.qz = qz;
    L.qw = qw;
    this.posesSent += 1;
    return true;
  }

  /*
   * Every other pilot's pose for this frame: calls draw(id, pose, pilot)
   * for each one with a pose to draw, pose being one reused object and
   * pilot the board's { id, handle, avatar, away }.
   */
  eachRemote(draw) {
    const t = this.now();
    for (const r of this.remotes.values()) {
      const pilot = this.link.pilots.get(r.id) || this.link.bots.get(r.id);
      if (pilot && r.sample(t, this.scratch)) {
        /* how long ago the last word from them was, for whoever draws a
         * rider that must not stand on the road unheard of */
        this.scratch.quiet = t - r.lastArrival;
        draw(r.id, this.scratch, pilot);
      }
    }
  }
}
