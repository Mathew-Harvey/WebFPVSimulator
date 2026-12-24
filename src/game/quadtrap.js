/*
 * quadtrap.js: Quad Trap, clay shooting with quads for clays, as a pure game.
 *
 * The owner, 2026-12-24: "make the game work in vr and add a clay shooting
 * mini game except instead of clay disks you shoot or fly quads", then, of
 * the proposal, "build the quad trap". Two ways to play it:
 *
 *   SHOOT   You stand on the firing line with a pump shotgun and call
 *           "Pull!". Quads come out of the trap houses downrange, singly,
 *           then in pairs, then three at once, and fly off across the field.
 *           A whoop is tiny and twitchy, a five inch is fast, a cinewhoop is
 *           big and slow, and a freestyle quad flinches from a shot that was
 *           aimed at it. Break them for points.
 *   FLY     You are the clay. Three gunners on the firing line shoot at your
 *           quad as you fly the range. Get through, pass them close, and do
 *           not get popped.
 *
 * THE JOIN WITH THE HEADSET. This file knows nothing about how it is drawn or
 * where an aim comes from. Everything a pilot does reaches it as one plain
 * object each step, `aim`:
 *
 *   { ox, oy, oz,  the muzzle, metres, in the range's frame (Y up)
 *     dx, dy, dz,  where the barrel points, any length but zero
 *     fire,        1 while the trigger is held
 *     pump,        1 on the press that works the pump (reload when empty)
 *     reload }     1 on the press that tops the magazine up early
 *
 * and, in FLY, `me`, the pilot's quad: { x, y, z, vx, vy, vz }. A mouse, a
 * pad stick, a phone's drag and a Quest controller's ray all make the same
 * object, so VR is a different hand on the same game: nothing in here has to
 * change for it. What comes out is plain numbers too: the quads' poses
 * (`quads`), the pellets (`pellets`), the score and a small queue of events
 * (see `drain`) for the view, the sounds, the rumble and the HUD.
 *
 * PURE, as the dogfight is (./dogfight.js): no Three.js, no DOM, no JS
 * trigonometry (a spread is drawn inside a disc by rejection, so no sine
 * and no cosine), nothing allocated on a step, integer arithmetic for the
 * random stream. The same seed and the same aims give the same round in
 * every engine. Its own clock moves TRAP_EVERY ms a step; the shell feeds
 * it as it feeds the dogfight, on the lap clock, never on a frame's time.
 *
 * LATENCY. It is never run unless the game is chosen. A step is a handful of
 * quads and at most PELLETS pellets, a few hundred multiplies.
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

export const TRAP_EVERY = 10;
const DT = TRAP_EVERY / 1000;
const G = 9.81;

/* The range, metres, Y up, the firing line at the origin looking down +Z.
 * Houses sit downrange and the quads are thrown away from the line. */
export const RANGE = {
  eye: 1.7,
  houses: [
    { x: -9, y: 0.8, z: 22 },
    { x: 0, y: 0.8, z: 25 },
    { x: 9, y: 0.8, z: 22 },
  ],
  /* Past this, in z or in radius from the line, a quad has got away. */
  farZ: 95,
  farR: 110,
  /* Where the three gunners stand in FLY, and the finish line. */
  gunners: [
    { x: -13, y: 1.7, z: 2 },
    { x: 0, y: 1.7, z: -1 },
    { x: 13, y: 1.7, z: 2 },
  ],
  finishZ: 92,
};

/*
 * THE QUADS. r: how close a pellet has to pass to count, metres, the
 * frame's size and a little more because a pellet is not a point. hp: how
 * many pellets break it. speed: m/s once it has levelled out. weave: how
 * hard it wanders, m/s. agile: how sharply it follows what it wants, 1/s.
 * dodge: the chance it flinches from a barrel pointed at it. pts: what it is
 * worth. Whoops are small and twitchy and pay most, as they should.
 */
export const QUADS = {
  whoop: {
    r: 0.17, hp: 1, speed: 13, weave: 6.5, agile: 5, dodge: 0.2, pts: 150,
  },
  five: {
    r: 0.3, hp: 2, speed: 24, weave: 3, agile: 3, dodge: 0, pts: 100,
  },
  cine: {
    r: 0.45, hp: 3, speed: 15, weave: 1.2, agile: 2, dodge: 0, pts: 70,
  },
  free: {
    r: 0.27, hp: 2, speed: 22, weave: 5, agile: 4.5, dodge: 0.8, pts: 200,
  },
};
export const KINDS = Object.keys(QUADS);

/* THE GUN. A pump with a tube of six. `spread` is the half angle of the
 * pattern as a tangent (about 2 degrees: a full choke, which is what a
 * trap gun wears). Pellets slow fast in air, which is what limits a
 * shotgun's reach: a pellet is good for about 60 m. */
export const GUN = {
  pellets: 24,
  spread: 0.034,
  speed: 380,
  drag: 4,
  pelletR: 0.03,
  life: 0.55,
  tube: 6,
  cycleMs: 420,
  reloadMs: 1900,
};
const PELLETS = 256;
const MAX_Q = 8;
const EVENTS = 64;

/* How hard the game is on its quads and how well the gunners shoot. speed:
 * a share of each quad's speed. dodge: a share of its dodge chance. The
 * gunners' miss is the half angle their pattern is aimed off by, as a
 * tangent, react how long a pilot must be in view before they fire, ms. */
export const SKILLS = {
  rookie: {
    speed: 0.8, dodge: 0.4, miss: 0.16, react: 700, everyMs: 1500,
  },
  pilot: {
    speed: 1, dodge: 1, miss: 0.1, react: 450, everyMs: 1100,
  },
  ace: {
    speed: 1.2, dodge: 1.25, miss: 0.055, react: 260, everyMs: 800,
  },
};

export const MODES = ['shoot', 'fly'];
/* Rounds: how many calls the trap makes, or in FLY how long and how many
 * lives. A call can be a single, a pair or a trio. */
export const ROUNDS = {
  short: { calls: 12, ms: 60000 },
  full: { calls: 25, ms: 120000 },
};
export const LIVES = 3;
export const COUNT_MS = 3000;
export const RESULT_MS = 9000;
const GAP_MS = 1400;
const DOWN_MS = 1800;
const LIFE_MS = 7500;

export const BOT_NAMES = ['MOCHI', 'GIZMO', 'PIP'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* The rules, every field checked, so a stored setting from an older build
 * or a hand edit cannot break a round. */
export function normaliseTrapRules(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  return {
    game: 'trap',
    mode: MODES.includes(r.mode) ? r.mode : 'shoot',
    skill: has(SKILLS, r.skill) ? r.skill : 'pilot',
    round: has(ROUNDS, r.round) ? r.round : 'full',
    quads: r.quads === 'mixed' || has(QUADS, r.quads) ? r.quads : 'mixed',
  };
}

const STATE = { COUNT: 0, RUN: 1, OVER: 2 };
export const TRAP_STATE = STATE;

export class QuadTrap {
  /*
   * rules: normaliseTrapRules. seed: the round's. world: optional, for a
   * range that is not this file's:
   *   floorAt(x, z)                    the ground's height
   *   blocked(ax,ay,az, bx,by,bz)      the first solid on a segment, as a
   *                                    share of it in (0, 1], or -1; gunners
   *                                    do not shoot through walls, nor do
   *                                    pellets
   *   gunners [{x,y,z}]                where the FLY gunners stand
   *   centre {x,z}, finishR            FLY's progress is how far out from
   *                                    the centre the pilot gets, and
   *                                    finishR is the line that counts as
   *                                    through (a lap)
   * All of it in the game's own metres and frame.
   */
  constructor(rules, seed = 1, world = null) {
    this.rules = normaliseTrapRules(rules);
    this.seed = seed >>> 0;
    this.floorAt = world && typeof world.floorAt === 'function' ? world.floorAt : () => 0;
    this.blocked = world && typeof world.blocked === 'function' ? world.blocked : null;
    this.gunners = world && Array.isArray(world.gunners) && world.gunners.length ? world.gunners : RANGE.gunners;
    this.centre = world && world.centre ? world.centre : { x: 0, z: 24 };
    this.finishR = world && world.finishR > 0 ? world.finishR : 70;
    /* Quads: preallocated. */
    this.quads = [];
    for (let i = 0; i < MAX_Q; i += 1) {
      this.quads.push({
        live: false, down: false, kind: 'five', call: 0,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        wx: 0, wy: 0, wz: 0, hx: 0, hy: 0, hz: 0, jwx: 0, jwz: 0,
        hp: 0, born: 0, wobbleAt: 0, jinkAt: 0, jinkUntil: 0, jx: 0, jz: 0, downAt: 0, dist: 0,
      });
    }
    /* Pellets. */
    this.pellets = {
      alive: new Uint8Array(PELLETS),
      owner: new Int8Array(PELLETS),
      x: new Float64Array(PELLETS),
      y: new Float64Array(PELLETS),
      z: new Float64Array(PELLETS),
      xPrev: new Float64Array(PELLETS),
      yPrev: new Float64Array(PELLETS),
      zPrev: new Float64Array(PELLETS),
      vx: new Float64Array(PELLETS),
      vy: new Float64Array(PELLETS),
      vz: new Float64Array(PELLETS),
      age: new Float64Array(PELLETS),
      next: 0,
    };
    this.events = [];
    for (let i = 0; i < EVENTS; i += 1) {
      this.events.push({
        type: '', id: -1, kind: '', x: 0, y: 0, z: 0, n: 0, pts: 0,
      });
    }
    this.eventCount = 0;
    /* The pilot's quad in FLY, and the gunners. */
    this.me = {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, alive: false, backAt: 0, shieldUntil: 0, hits: 0, seenMs: 0, grounded: false,
    };
    this.guns = [];
    for (let i = 0; i < this.gunners.length; i += 1) {
      this.guns.push({ nextAt: 0, tube: GUN.tube, reloadAt: 0, seenMs: 0 });
    }
    this.reset();
  }

  reset() {
    this.rand = rng(this.seed);
    this.now = 0;
    this.state = STATE.COUNT;
    this.stateAt = 0;
    this.over = false;
    this.calls = 0;
    this.callsTotal = ROUNDS[this.rules.round].calls;
    this.callAt = COUNT_MS;
    this.pendingAt = -1;
    this.pendingKinds = [];
    this.pendingHouses = [];
    this.lastCallEndAt = 0;
    /* The shotgun. */
    this.tube = GUN.tube;
    this.nextShotAt = 0;
    this.reloadAt = -1;
    this.pumpOwed = false;
    this.fireWas = 0;
    this.pumpWas = 0;
    this.reloadWas = 0;
    /* Score. */
    this.score = 0;
    this.broken = 0;
    this.missed = 0;
    this.thrown = 0;
    this.shots = 0;
    this.pelletsHit = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.doubles = 0;
    this.lastBreakAt = -99999;
    this.lastBreakCall = -1;
    this.closeCalls = 0;
    this.lastCloseAt = -9999;
    this.popped = 0;
    this.lives = LIVES;
    this.distance = -1;
    this.armed = true;
    this.laps = 0;
    this.grade = '';
    for (const q of this.quads) {
      q.live = false;
      q.down = false;
    }
    this.pellets.alive.fill(0);
    this.pellets.next = 0;
    this.eventCount = 0;
    this.me.alive = this.rules.mode === 'fly';
    this.me.hits = 0;
    this.me.backAt = 0;
    this.me.shieldUntil = COUNT_MS + 1500;
    for (const g of this.guns) {
      g.nextAt = 0;
      g.tube = GUN.tube;
      g.reloadAt = -1;
      g.seenMs = 0;
    }
  }

  event(type, id, kind, x, y, z, n = 0, pts = 0) {
    if (this.eventCount >= EVENTS) {
      return;
    }
    const e = this.events[this.eventCount];
    this.eventCount += 1;
    e.type = type;
    e.id = id;
    e.kind = kind;
    e.x = x;
    e.y = y;
    e.z = z;
    e.n = n;
    e.pts = pts;
  }

  /* The shell reads each event and calls this when it has. */
  drain() {
    this.eventCount = 0;
  }

  /* Milliseconds left of the count in, of the result, of the round. */
  countMs() {
    return this.state === STATE.COUNT ? Math.max(0, COUNT_MS - this.now) : 0;
  }

  leftMs() {
    if (this.rules.mode !== 'fly') {
      return 0;
    }
    return Math.max(0, ROUNDS[this.rules.round].ms - (this.now - COUNT_MS));
  }

  sinceOverMs() {
    return this.state === STATE.OVER ? this.now - this.stateAt : 0;
  }

  liveQuads() {
    let n = 0;
    for (const q of this.quads) {
      if (q.live && !q.down) {
        n += 1;
      }
    }
    return n;
  }

  /* ---- Calling and throwing ---- */

  /* What a call is, from how far into the round it is: singles first, then
   * pairs, then trios, the later ones likelier to be the twitchy kinds. */
  planCall() {
    const rand = this.rand;
    const f = this.calls / Math.max(1, this.callsTotal - 1);
    let n = 1;
    const roll = rand();
    if (f > 0.7 && roll < 0.45) {
      n = 3;
    } else if (f > 0.3 && roll < 0.55) {
      n = 2;
    }
    if (this.rules.mode === 'shoot') {
      this.pendingKinds.length = 0;
      this.pendingHouses.length = 0;
      let h = Math.floor(rand() * RANGE.houses.length);
      for (let i = 0; i < n; i += 1) {
        let kind;
        if (this.rules.quads !== 'mixed') {
          kind = this.rules.quads;
        } else {
          const k = rand();
          if (f < 0.25) {
            kind = k < 0.5 ? 'five' : 'cine';
          } else if (f < 0.6) {
            kind = k < 0.3 ? 'five' : (k < 0.5 ? 'cine' : (k < 0.8 ? 'whoop' : 'free'));
          } else {
            kind = k < 0.25 ? 'five' : (k < 0.45 ? 'whoop' : 'free');
          }
        }
        this.pendingKinds.push(kind);
        this.pendingHouses.push(h);
        h = (h + 1 + (rand() < 0.5 ? 1 : 0)) % RANGE.houses.length;
      }
    }
    /* "Pull!" is called, then a beat, never the same, then they fly. */
    this.pendingAt = this.now + 250 + Math.floor(rand() * 900);
    this.calls += 1;
    this.event('pull', this.calls, '', 0, 0, 0, n);
  }

  throwQuad(kind, houseIx, call) {
    let q = null;
    for (const c of this.quads) {
      if (!c.live) {
        q = c;
        break;
      }
    }
    if (!q) {
      return;
    }
    const rand = this.rand;
    const spec = QUADS[kind];
    const sk = SKILLS[this.rules.skill];
    const h = RANGE.houses[houseIx];
    q.live = true;
    q.down = false;
    q.kind = kind;
    q.call = call;
    q.hp = spec.hp;
    q.x = h.x;
    q.y = h.y;
    q.z = h.z;
    /* Out and away from the line, fanned by where it was thrown from. */
    const side = (rand() * 2 - 1) * 0.5 + (houseIx - 1) * 0.35;
    const hx = side;
    const hz = 1;
    const hl = Math.sqrt(hx * hx + hz * hz);
    q.hx = hx / hl;
    q.hy = 0;
    q.hz = hz / hl;
    const sp = spec.speed * sk.speed;
    q.wx = q.hx * sp;
    q.wy = 0;
    q.wz = q.hz * sp;
    /* Thrown up first: it climbs out of the house, then levels off. */
    q.vx = q.hx * sp * 0.5;
    q.vy = 9 + rand() * 4;
    q.vz = q.hz * sp * 0.5;
    q.born = this.now;
    q.wobbleAt = this.now + 200;
    q.jinkAt = -1;
    q.jinkUntil = 0;
    q.jx = 0;
    q.jz = 0;
    q.dist = 0;
    this.thrown += 1;
    this.event('launch', this.quads.indexOf(q), kind, q.x, q.y, q.z, call);
  }

  /* ---- The step ---- */

  /*
   * One step of TRAP_EVERY ms. aim: see the header. me: FLY's quad, or null.
   * Returns nothing; read the fields and the events.
   */
  step(aim, me = null) {
    this.now += TRAP_EVERY;
    const mode = this.rules.mode;
    if (this.state === STATE.OVER) {
      this.stepPellets();
      this.stepQuads();
      return;
    }
    if (this.state === STATE.COUNT && this.now >= COUNT_MS) {
      this.state = STATE.RUN;
      this.stateAt = this.now;
      this.event('go', 0, '', 0, 0, 0);
    }
    if (me && mode === 'fly') {
      this.feedMe(me);
    }
    if (this.state === STATE.RUN) {
      if (mode === 'shoot') {
        this.stepCalls();
        this.stepGun(aim);
      } else {
        this.stepFly();
      }
    } else if (mode === 'shoot' && aim) {
      /* You can swing the gun and pump it in the count, not fire it. */
      this.fireWas = aim.fire ? 1 : 0;
    }
    this.stepPellets();
    this.stepQuads();
    if (this.state === STATE.RUN) {
      this.checkEnd();
    }
  }

  stepCalls() {
    const idle = this.liveQuads() === 0 && this.pendingAt < 0;
    if (idle && this.calls < this.callsTotal && this.now >= Math.max(this.callAt, this.lastCallEndAt + GAP_MS)) {
      this.planCall();
    }
    if (this.pendingAt >= 0 && this.now >= this.pendingAt) {
      this.pendingAt = -1;
      const n = this.pendingKinds.length;
      for (let i = 0; i < n; i += 1) {
        this.throwQuad(this.pendingKinds[i], this.pendingHouses[i], this.calls);
      }
      this.callAt = this.now + GAP_MS;
    }
  }

  checkEnd() {
    const mode = this.rules.mode;
    let done = false;
    if (mode === 'shoot') {
      done = this.calls >= this.callsTotal && this.pendingAt < 0 && this.liveQuads() === 0;
    } else {
      done = this.lives <= 0 || this.leftMs() <= 0;
    }
    if (done) {
      this.finish();
    }
  }

  finish() {
    this.state = STATE.OVER;
    this.stateAt = this.now;
    this.over = true;
    this.grade = this.gradeOf();
    this.event('over', 0, '', 0, 0, 0, this.score);
  }

  /* S to D: the share of the quads thrown that were broken in SHOOT, the
   * score against what a clean round pays in FLY. */
  gradeOf() {
    if (this.rules.mode === 'shoot') {
      const f = this.thrown ? this.broken / this.thrown : 0;
      return f >= 0.92 ? 'S' : f >= 0.8 ? 'A' : f >= 0.6 ? 'B' : f >= 0.4 ? 'C' : 'D';
    }
    const s = this.score;
    return s >= 9000 ? 'S' : s >= 6000 ? 'A' : s >= 3500 ? 'B' : s >= 1500 ? 'C' : 'D';
  }

  accuracy() {
    return this.shots ? Math.min(1, this.broken / this.shots) : 0;
  }

  /* ---- The shotgun ---- */

  stepGun(aim) {
    if (!aim) {
      return;
    }
    const now = this.now;
    const fire = aim.fire ? 1 : 0;
    const pump = aim.pump ? 1 : 0;
    const reload = aim.reload ? 1 : 0;
    if (this.reloadAt >= 0 && now >= this.reloadAt) {
      this.reloadAt = -1;
      this.tube = GUN.tube;
      this.event('loaded', 0, '', aim.ox, aim.oy, aim.oz, this.tube);
    }
    if (reload && !this.reloadWas && this.reloadAt < 0 && this.tube < GUN.tube) {
      this.reloadAt = now + GUN.reloadMs;
      this.event('reload', 0, '', aim.ox, aim.oy, aim.oz);
    }
    this.reloadWas = reload;
    /* A pump press cycles the action sooner than waiting, and on an empty
     * gun it starts the reload. */
    if (pump && !this.pumpWas && this.reloadAt < 0) {
      if (this.tube <= 0) {
        this.reloadAt = now + GUN.reloadMs;
        this.event('reload', 0, '', aim.ox, aim.oy, aim.oz);
      } else if (this.pumpOwed) {
        this.pumpOwed = false;
        this.nextShotAt = Math.min(this.nextShotAt, now + 120);
        this.event('pump', 0, '', aim.ox, aim.oy, aim.oz);
      }
    }
    this.pumpWas = pump;
    if (fire && !this.fireWas) {
      if (this.reloadAt >= 0) {
        /* Shells going in: the trigger does nothing. */
      } else if (this.tube <= 0) {
        this.event('empty', 0, '', aim.ox, aim.oy, aim.oz);
        this.reloadAt = now + GUN.reloadMs;
        this.event('reload', 0, '', aim.ox, aim.oy, aim.oz);
      } else if (now >= this.nextShotAt) {
        this.shoot(aim, 0);
        this.tube -= 1;
        this.shots += 1;
        this.nextShotAt = now + GUN.cycleMs;
        this.warn(aim);
      }
    }
    this.fireWas = fire;
    /* A held trigger is not a machine gun: one shell a press. */
  }

  /* Pellets out of a muzzle, a pattern drawn in a disc across the barrel. */
  shoot(aim, owner) {
    const rand = this.rand;
    let dx = aim.dx;
    let dy = aim.dy;
    let dz = aim.dz;
    const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= dl;
    dy /= dl;
    dz /= dl;
    /* Two axes across the barrel, no trigonometry: up is the world's. */
    let ax = dz;
    let ay = 0;
    let az = -dx;
    let al = Math.sqrt(ax * ax + az * az);
    if (al < 1e-6) {
      ax = 1;
      az = 0;
      al = 1;
    }
    ax /= al;
    az /= al;
    const bx = dy * az - dz * ay;
    const by = dz * ax - dx * az;
    const bz = dx * ay - dy * ax;
    const p = this.pellets;
    for (let i = 0; i < GUN.pellets; i += 1) {
      let u;
      let v;
      do {
        u = rand() * 2 - 1;
        v = rand() * 2 - 1;
      } while (u * u + v * v > 1);
      /* Denser in the middle, as a choked pattern is: the offset is
       * squared away from the centre. */
      const s = GUN.spread * Math.sqrt(u * u + v * v);
      const k = p.next;
      p.next = (p.next + 1) % PELLETS;
      p.alive[k] = 1;
      p.owner[k] = owner;
      p.x[k] = aim.ox;
      p.y[k] = aim.oy;
      p.z[k] = aim.oz;
      p.xPrev[k] = aim.ox;
      p.yPrev[k] = aim.oy;
      p.zPrev[k] = aim.oz;
      const tx = dx + (ax * u + bx * v) * s;
      const ty = dy + (ay * u + by * v) * s;
      const tz = dz + (az * u + bz * v) * s;
      const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
      const sp = GUN.speed * (0.96 + rand() * 0.08);
      p.vx[k] = (tx / tl) * sp;
      p.vy[k] = (ty / tl) * sp;
      p.vz[k] = (tz / tl) * sp;
      p.age[k] = 0;
    }
    this.event('shot', owner, '', aim.ox, aim.oy, aim.oz, 0);
  }

  /* A freestyle quad or a whoop that feels a barrel on it flinches, a beat
   * after the trigger, not before: a dodge is a reaction. */
  warn(aim) {
    const sk = SKILLS[this.rules.skill];
    const dl = Math.sqrt(aim.dx * aim.dx + aim.dy * aim.dy + aim.dz * aim.dz) || 1;
    for (const q of this.quads) {
      if (!q.live || q.down) {
        continue;
      }
      const spec = QUADS[q.kind];
      if (spec.dodge <= 0) {
        continue;
      }
      const rx = q.x - aim.ox;
      const ry = q.y - aim.oy;
      const rz = q.z - aim.oz;
      const along = (rx * aim.dx + ry * aim.dy + rz * aim.dz) / dl;
      if (along < 4) {
        continue;
      }
      const cx = rx - (aim.dx / dl) * along;
      const cy = ry - (aim.dy / dl) * along;
      const cz = rz - (aim.dz / dl) * along;
      const off = Math.sqrt(cx * cx + cy * cy + cz * cz);
      if (off < 2.2 + along * 0.03 && this.rand() < spec.dodge * sk.dodge) {
        q.jinkAt = this.now + 160;
        /* To whichever side it is already off the barrel on. */
        const sgn = (cx * aim.dz - cz * aim.dx) >= 0 ? 1 : -1;
        q.jx = -aim.dz / dl * sgn;
        q.jz = aim.dx / dl * sgn;
      }
    }
  }

  /* ---- Pellets and quads ---- */

  stepPellets() {
    const p = this.pellets;
    const mode = this.rules.mode;
    for (let k = 0; k < PELLETS; k += 1) {
      if (!p.alive[k]) {
        continue;
      }
      p.xPrev[k] = p.x[k];
      p.yPrev[k] = p.y[k];
      p.zPrev[k] = p.z[k];
      const slow = 1 - GUN.drag * DT;
      p.vx[k] *= slow;
      p.vy[k] = p.vy[k] * slow - G * DT;
      p.vz[k] *= slow;
      p.x[k] += p.vx[k] * DT;
      p.y[k] += p.vy[k] * DT;
      p.z[k] += p.vz[k] * DT;
      p.age[k] += DT;
      if (p.age[k] > GUN.life || p.y[k] < this.floorAt(p.x[k], p.z[k])) {
        p.alive[k] = 0;
        continue;
      }
      if (this.blocked && this.blocked(p.xPrev[k], p.yPrev[k], p.zPrev[k], p.x[k], p.y[k], p.z[k]) >= 0) {
        p.alive[k] = 0;
        continue;
      }
      if (p.owner[k] === 0 && mode === 'shoot') {
        this.pelletVsQuads(k);
      } else if (p.owner[k] > 0 && mode === 'fly') {
        this.pelletVsMe(k);
      }
    }
  }

  /* Closest approach of the pellet's segment this step to a point, squared. */
  segDist2(k, x, y, z) {
    const p = this.pellets;
    const sx = p.x[k] - p.xPrev[k];
    const sy = p.y[k] - p.yPrev[k];
    const sz = p.z[k] - p.zPrev[k];
    const l2 = sx * sx + sy * sy + sz * sz;
    let t = l2 > 0 ? ((x - p.xPrev[k]) * sx + (y - p.yPrev[k]) * sy + (z - p.zPrev[k]) * sz) / l2 : 0;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const cx = p.xPrev[k] + sx * t - x;
    const cy = p.yPrev[k] + sy * t - y;
    const cz = p.zPrev[k] + sz * t - z;
    return cx * cx + cy * cy + cz * cz;
  }

  pelletVsQuads(k) {
    for (let i = 0; i < MAX_Q; i += 1) {
      const q = this.quads[i];
      if (!q.live || q.down) {
        continue;
      }
      const r = QUADS[q.kind].r + GUN.pelletR;
      if (this.segDist2(k, q.x, q.y, q.z) <= r * r) {
        this.pellets.alive[k] = 0;
        this.pelletsHit += 1;
        q.hp -= 1;
        this.event('peck', i, q.kind, q.x, q.y, q.z);
        if (q.hp <= 0) {
          this.breakQuad(i);
        }
        return;
      }
    }
  }

  breakQuad(i) {
    const q = this.quads[i];
    const spec = QUADS[q.kind];
    q.down = true;
    q.downAt = this.now;
    this.broken += 1;
    this.streak += 1;
    if (this.streak > this.bestStreak) {
      this.bestStreak = this.streak;
    }
    /* A pair or trio that all go down inside a couple of seconds pays more. */
    const dbl = q.call === this.lastBreakCall && this.now - this.lastBreakAt < 2200;
    if (dbl) {
      this.doubles += 1;
    }
    const range = Math.sqrt(q.x * q.x + q.z * q.z);
    const far = Math.min(0.6, range / 100);
    const mult = 1 + Math.min(this.streak - 1, 10) * 0.1;
    const pts = Math.round(spec.pts * (1 + far) * mult * (dbl ? 1.5 : 1));
    this.score += pts;
    this.lastBreakAt = this.now;
    this.lastBreakCall = q.call;
    this.lastCallEndAt = this.now;
    this.event('break', i, q.kind, q.x, q.y, q.z, dbl ? 2 : 1, pts);
  }

  stepQuads() {
    const mode = this.rules.mode;
    for (let i = 0; i < MAX_Q; i += 1) {
      const q = this.quads[i];
      if (!q.live) {
        continue;
      }
      if (q.down) {
        /* A broken quad falls where it was going. */
        q.vy -= G * DT;
        q.x += q.vx * DT;
        q.y += q.vy * DT;
        q.z += q.vz * DT;
        const fl = this.floorAt(q.x, q.z);
        if (q.y < fl) {
          q.y = fl;
          q.vy = 0;
          q.vx *= 0.5;
          q.vz *= 0.5;
        }
        if (this.now - q.downAt > DOWN_MS) {
          q.live = false;
        }
        continue;
      }
      const spec = QUADS[q.kind];
      const age = this.now - q.born;
      /* A fresh wobble, a few times a second. */
      if (this.now >= q.wobbleAt) {
        q.wobbleAt = this.now + 350 + Math.floor(this.rand() * 300);
        const k = spec.weave * SKILLS[this.rules.skill].speed;
        q.wy = (this.rand() * 2 - 1) * k * 0.6;
        q.jwx = (this.rand() * 2 - 1) * k;
        q.jwz = (this.rand() * 2 - 1) * k * 0.4;
      }
      if (q.jinkAt >= 0 && this.now >= q.jinkAt) {
        q.jinkAt = -1;
        q.jinkUntil = this.now + 650;
      }
      const sk = SKILLS[this.rules.skill];
      const sp = spec.speed * sk.speed;
      let wantX = q.hx * sp + (q.jwx || 0);
      let wantY = q.wy;
      let wantZ = q.hz * sp + (q.jwz || 0);
      /* Out of the house for a second, then levelled at 6 to 14 m. */
      if (age < 1100) {
        wantY = 7;
      } else if (q.y < 6) {
        wantY += 4;
      } else if (q.y > 14) {
        wantY -= 4;
      }
      if (this.now < q.jinkUntil) {
        wantX += q.jx * 14;
        wantZ += q.jz * 14;
        wantY += 4;
      }
      const a = Math.min(1, spec.agile * DT);
      q.vx += (wantX - q.vx) * a;
      q.vy += (wantY - q.vy) * a;
      q.vz += (wantZ - q.vz) * a;
      q.x += q.vx * DT;
      q.y += q.vy * DT;
      q.z += q.vz * DT;
      const fl = this.floorAt(q.x, q.z);
      if (q.y < fl + 0.5) {
        q.y = fl + 0.5;
        if (q.vy < 0) {
          q.vy = 0;
        }
      }
      if (mode === 'shoot' && (age > LIFE_MS || q.z > RANGE.farZ || (q.x * q.x + q.z * q.z) > RANGE.farR * RANGE.farR)) {
        q.live = false;
        this.missed += 1;
        this.streak = 0;
        this.lastCallEndAt = this.now;
        this.event('escape', i, q.kind, q.x, q.y, q.z);
      }
    }
  }

  /* ---- FLY: you are the clay ---- */

  /* How far out from the range's centre, metres, across the ground. */
  radial(m) {
    return Math.hypot(m.x - this.centre.x, m.z - this.centre.z);
  }

  feedMe(me) {
    const m = this.me;
    m.x = me.x;
    m.y = me.y;
    m.z = me.z;
    m.vx = me.vx || 0;
    m.vy = me.vy || 0;
    m.vz = me.vz || 0;
    m.grounded = Boolean(me.grounded);
    if (this.state !== STATE.RUN || !m.alive) {
      return;
    }
    const r = this.radial(m);
    if (this.distance < 0) {
      this.distance = r;
    }
    /* Progress outward pays, once, as far as the furthest point. */
    if (r > this.distance) {
      this.score += Math.round((r - this.distance) * 4);
      this.distance = r;
    }
    if (this.armed && r >= this.finishR) {
      this.armed = false;
      this.laps += 1;
      this.score += 1200;
      this.event('finish', 0, '', m.x, m.y, m.z, this.laps, 1200);
    } else if (!this.armed && r < this.finishR * 0.3) {
      /* Back in close: the next run out counts. */
      this.armed = true;
      this.distance = r;
    }
  }

  stepFly() {
    const now = this.now;
    const m = this.me;
    const sk = SKILLS[this.rules.skill];
    if (!m.alive) {
      if (now >= m.backAt && this.lives > 0) {
        m.alive = true;
        m.shieldUntil = now + 2000;
        this.distance = -1;
        this.armed = true;
        this.event('back', 0, '', m.x, m.y, m.z);
      }
      return;
    }
    const sh = now < m.shieldUntil;
    for (let i = 0; i < this.guns.length; i += 1) {
      const g = this.guns[i];
      const at = this.gunners[i];
      if (g.reloadAt >= 0 && now >= g.reloadAt) {
        g.reloadAt = -1;
        g.tube = GUN.tube;
      }
      /* In its view for the reaction time before it fires: a quad in front
       * of the line, within reach. */
      const dx = m.x - at.x;
      const dy = m.y - at.y;
      const dz = m.z - at.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      let inView = d2 < 70 * 70 && d2 > 4;
      /* Not through a wall. */
      if (inView && this.blocked && this.blocked(at.x, at.y, at.z, m.x, m.y, m.z) >= 0) {
        inView = false;
      }
      /* A pilot still on the ground is not a clay yet. */
      g.seenMs = inView && !sh && !m.grounded ? g.seenMs + TRAP_EVERY : 0;
      if (g.seenMs >= sk.react && g.reloadAt < 0 && now >= g.nextAt) {
        if (g.tube <= 0) {
          g.reloadAt = now + GUN.reloadMs;
          continue;
        }
        /* Leads the quad by the time the pattern takes to get there, and
         * misses by the skill's cone: the better the gunner the tighter. */
        const d = Math.sqrt(d2);
        const t = d / (GUN.speed * 0.6);
        const lx = m.x + m.vx * t;
        const ly = m.y + m.vy * t + 0.5 * G * t * t * 0.4;
        const lz = m.z + m.vz * t;
        const aim = this.scratch || (this.scratch = {
          ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 1,
        });
        aim.ox = at.x;
        aim.oy = at.y;
        aim.oz = at.z;
        const ex = (this.rand() * 2 - 1) * sk.miss * d;
        const ey = (this.rand() * 2 - 1) * sk.miss * d * 0.7;
        aim.dx = lx - at.x + ex;
        aim.dy = ly - at.y + ey;
        aim.dz = lz - at.z;
        this.shoot(aim, i + 1);
        g.tube -= 1;
        g.nextAt = now + sk.everyMs;
        this.shots += 1;
      }
    }
  }

  pelletVsMe(k) {
    const m = this.me;
    if (!m.alive || this.now < m.shieldUntil) {
      return;
    }
    const d2 = this.segDist2(k, m.x, m.y, m.z);
    const r = 0.22 + GUN.pelletR;
    if (d2 <= r * r) {
      this.pellets.alive[k] = 0;
      m.hits += 1;
      this.pelletsHit += 1;
      this.event('peck', -1, 'me', m.x, m.y, m.z);
      /* Two pellets pop a quad: one is a ping, two is a hole in a frame. */
      if (m.hits >= 2) {
        m.hits = 0;
        m.alive = false;
        m.backAt = this.now + 3000;
        this.lives -= 1;
        this.popped += 1;
        this.event('pop', -1, 'me', m.x, m.y, m.z, this.lives);
      }
    } else if (d2 <= 1.3 * 1.3) {
      /* A pellet that went by within a metre and a bit: a close call, once
       * per volley, and only worth anything at speed. */
      const sp = Math.sqrt(m.vx * m.vx + m.vy * m.vy + m.vz * m.vz);
      if (sp > 12 && this.now - this.lastCloseAt > 700) {
        this.lastCloseAt = this.now;
        this.closeCalls += 1;
        this.score += 60;
        this.event('close', -1, 'me', m.x, m.y, m.z, this.closeCalls, 60);
      }
    }
  }
}
