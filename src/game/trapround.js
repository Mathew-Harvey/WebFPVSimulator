/*
 * trapround.js: Quad Trap's FLY half as the flying shell plays it: you are
 * the clay, on any map, and three gunners stand round where you took off
 * and shoot at your quad (src/game/quadtrap.js is the game, this is its
 * adapter to the shell's one contract for a round, the dogfight's).
 *
 * THE SHELL'S CONTRACT is the dogfight's, as goatround.js and quadball.js
 * keep it: `step(me, teleported)` once every DOGFIGHT_EVERY ms of the lap
 * clock, `eventCount` and `events`, `reset(round)`, `setRules`, `over`,
 * `dismissed`, `sinceOverMs()`, `pops[ME]` (here the score, which is what
 * the shell saves as a best), `k` and `buildMs`. Nothing else of the
 * dogfight is used, so this does not extend it.
 *
 * THE FRAMES. The game is in metres with the take off point at the origin
 * and Y up; the shell's world is in world units from wherever the map put
 * the spawn, `world.k` of them to a metre. This file converts at that
 * edge and nowhere else: a pose in, an event out in world units.
 *
 * THE GUNNERS stand on a ring round the take off point, 14 m out where that
 * is free ground, further or nearer where it is not, and never inside a
 * solid. They do not shoot through the map (the world's own `blocked`),
 * nor does a pellet, and they do not shoot a quad that is still on the
 * ground.
 *
 * The round does not start until the quad is in the air, as the other
 * games' do. When the pilot is popped the shell puts the quad back at the
 * spawn (it reads the `pop` event for ME), and the game gives two seconds
 * of shield after the three seconds it keeps a popped pilot out.
 *
 * PURE: no Three.js, no DOM.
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

import { QuadTrap, normaliseTrapRules, TRAP_EVERY } from './quadtrap.js';
import { ME } from './dogfight.js';

export { TRAP_EVERY };

const EVENTS = 96;
/* Unit vectors round the ring: three, a third of a turn apart. */
const RING = [[0, 1], [0.866025, -0.5], [-0.866025, -0.5]];
const RADII = [14, 20, 10, 26, 7, 32];
const EYE = 1.7;

export function normaliseTrapFlyRules(raw) {
  const r = normaliseTrapRules({ ...(raw && typeof raw === 'object' ? raw : {}), mode: 'fly' });
  return { ...r, game: 'trap' };
}

export class TrapRound {
  /*
   * world: the shell's fightWorld (k, cx, cy, cz, radius, floorAt, blocked,
   * inside). rules: normaliseTrapFlyRules. seed: the round's.
   */
  constructor(world, rules, seed) {
    this.world = world;
    this.rules = normaliseTrapFlyRules(rules);
    this.seed = seed >>> 0;
    this.room = false;
    this.dismissed = false;
    this.buildMs = 0;
    this.pops = new Int32Array(1);
    this.events = [];
    for (let i = 0; i < EVENTS; i += 1) {
      this.events.push({
        type: '', to: -1, by: -1, kind: '', x: 0, y: 0, z: 0, n: 0, pts: 0, gunner: -1, big: false,
      });
    }
    this.eventCount = 0;
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.havePrev = false;
    this.me = {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grounded: true,
    };
    this.build(0);
  }

  get k() {
    return this.world.k;
  }

  /* The shell asks for this to know it is Quad Trap's round. */
  get trapRules() {
    return this.rules;
  }

  /* ---- Frames ---- */

  gx(wx) {
    return (wx - this.world.cx) / this.world.k;
  }

  gy(wy) {
    return (wy - this.world.cy) / this.world.k;
  }

  gz(wz) {
    return (wz - this.world.cz) / this.world.k;
  }

  wx(x) {
    return this.world.cx + x * this.world.k;
  }

  wy(y) {
    return this.world.cy + y * this.world.k;
  }

  wz(z) {
    return this.world.cz + z * this.world.k;
  }

  /* The ground under a game point, metres above the take off height. */
  floorG(x, z) {
    const w = this.world;
    return (w.floorAt(this.wx(x), w.cy + w.k, this.wz(z)) - w.cy) / w.k;
  }

  /* ---- Building a round ---- */

  /* Where the three gunners stand: out on the ring, on the ground, not in
   * anything, and not on a drop. */
  placeGunners() {
    const w = this.world;
    const out = [];
    for (let i = 0; i < RING.length; i += 1) {
      let spot = null;
      for (const r of RADII) {
        const x = RING[i][0] * r;
        const z = RING[i][1] * r;
        const f = this.floorG(x, z);
        if (!Number.isFinite(f) || Math.abs(f) > 4) {
          continue;
        }
        const y = f + EYE;
        if (w.inside(this.wx(x), this.wy(y), this.wz(z)) || w.inside(this.wx(x), this.wy(f + 0.4), this.wz(z))) {
          continue;
        }
        spot = { x, y, z };
        break;
      }
      /* Nowhere free on that bearing: on the take off point's own side of
       * it, high, as a sniper in a tree. */
      out.push(spot || { x: RING[i][0] * 6, y: EYE + 3, z: RING[i][1] * 6 });
    }
    return out;
  }

  build(round) {
    const w = this.world;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.gunners = this.placeGunners();
    const reach = Math.max(35, Math.min(70, (w.radius || 60 * w.k) / w.k * 0.7));
    this.inner = new QuadTrap(this.rules, (this.seed ^ Math.imul(round + 1, 2654435761)) >>> 0, {
      floorAt: (x, z) => this.floorG(x, z),
      blocked: (ax, ay, az, bx, by, bz) => w.blocked(this.wx(ax), this.wy(ay), this.wz(az), this.wx(bx), this.wy(by), this.wz(bz)),
      gunners: this.gunners,
      centre: { x: 0, z: 0 },
      finishR: reach,
    });
    this.finishR = reach;
    this.started = false;
    this.over = false;
    this.dismissed = false;
    this.havePrev = false;
    this.eventCount = 0;
    this.pops[0] = 0;
    this.buildMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
    /* A serial, so a view built before the gunners moved redraws them. */
    this.layout = (this.layout || 0) + 1;
  }

  reset(round = 0) {
    this.build(round);
  }

  setRules(rules) {
    this.rules = normaliseTrapFlyRules(rules);
    this.build(0);
  }

  /* ---- Reading it ---- */

  get score() {
    return this.inner.score;
  }

  get lives() {
    return this.inner.lives;
  }

  get state() {
    return this.inner.state;
  }

  leftMs() {
    return this.inner.leftMs();
  }

  countMs() {
    return this.inner.countMs();
  }

  sinceOverMs() {
    return this.inner.sinceOverMs();
  }

  /* ---- The step ---- */

  push(type, x, y, z, extra) {
    if (this.eventCount >= EVENTS) {
      return;
    }
    const e = this.events[this.eventCount];
    this.eventCount += 1;
    e.type = type;
    e.to = extra.to === undefined ? -1 : extra.to;
    e.by = extra.by === undefined ? -1 : extra.by;
    e.kind = extra.kind || '';
    e.x = x;
    e.y = y;
    e.z = z;
    e.n = extra.n || 0;
    e.pts = extra.pts || 0;
    e.gunner = extra.gunner === undefined ? -1 : extra.gunner;
    e.big = Boolean(extra.big);
  }

  /*
   * One feed. me: the shell's pilot ({x, y, z} in world units, `flying`).
   * The velocity is read from the last feed, the pose being all the shell
   * gives; a put back (teleported) has none.
   */
  step(me, teleported = false) {
    const m = this.me;
    const x = this.gx(me.x);
    const y = this.gy(me.y);
    const z = this.gz(me.z);
    if (this.havePrev && !teleported) {
      const inv = 1 / (TRAP_EVERY / 1000);
      m.vx = (x - this.px) * inv;
      m.vy = (y - this.py) * inv;
      m.vz = (z - this.pz) * inv;
    } else {
      m.vx = 0;
      m.vy = 0;
      m.vz = 0;
    }
    this.px = x;
    this.py = y;
    this.pz = z;
    this.havePrev = true;
    m.x = x;
    m.y = y;
    m.z = z;
    m.grounded = !me.flying;
    if (!this.started) {
      if (me.flying) {
        this.started = true;
      } else {
        return;
      }
    }
    const g = this.inner;
    g.step(null, m);
    for (let i = 0; i < g.eventCount; i += 1) {
      const e = g.events[i];
      const wx = this.wx(e.x);
      const wy = this.wy(e.y);
      const wz = this.wz(e.z);
      switch (e.type) {
        case 'shot':
          this.push('shot', wx, wy, wz, { by: e.id - 1, gunner: e.id - 1 });
          break;
        case 'peck':
          this.push('peck', wx, wy, wz, { to: ME });
          break;
        case 'pop':
          this.push('pop', wx, wy, wz, { to: ME, n: e.n });
          break;
        case 'close':
          this.push('close', wx, wy, wz, { n: e.n, pts: e.pts });
          break;
        case 'finish':
          this.push('finish', wx, wy, wz, { n: e.n, pts: e.pts });
          break;
        case 'back':
          this.push('back', wx, wy, wz, {});
          break;
        case 'go':
          this.push('go', wx, wy, wz, {});
          break;
        case 'over':
          this.push('over', wx, wy, wz, { n: e.n });
          break;
        default:
          break;
      }
    }
    g.drain();
    this.pops[0] = g.score;
    if (g.over && !this.over) {
      this.over = true;
    }
  }
}
