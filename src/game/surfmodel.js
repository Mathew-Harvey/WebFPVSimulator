/*
 * surfmodel.js: the surfer, no browser in it, so the checks can surf in Node
 * (scripts/surf-check.js) and the bots on the other waves can be surfed by
 * the same body as the pilot (src/maps/surf/takes.js).
 *
 * THE SURFER IS NOT THE PLANT. The quad's plant is held where it stands
 * while a pilot surfs, and nothing here reaches it.
 *
 * WHAT IS REAL. There is no speed the game gives you and no rail you run
 * on. The board is a point with a nose on a moving hill (../maps/surf/wave.js)
 * whose water runs up it, and four things push it:
 *
 *   gravity     down the face, which is where all the speed comes from
 *   the water   what little a planing hull drags, along the board
 *   the rail    a great deal, across it: the board goes where its nose is
 *               turned, as fast as the rail will hold and no faster
 *   the hill    whatever keeps it out of the water, and nothing that would
 *               hold it down, so a board run off the top flies
 *
 * So the things a surfer does work because they work. Dropping makes speed
 * and climbing spends it; a bottom turn keeps it; standing on the tail lets
 * the wave catch up and the lip come over; a high line in a barrel is fast
 * and is also where the water going up the wall takes you round with it.
 *
 *   assist  with the stick let go the board trims itself along the wall a
 *           little ahead of the lip, and it is turned back before the top
 *           unless it is sent there
 *   manual  the rail is the rider's alone
 *
 * THE STICKS: steer -1 to 1 (left to right as the surfer sees it), drive
 * (weight forward: quicker), stall (weight back: slower), and pop, held to
 * crouch and let go to spring. What a spring does is up to where it is let
 * go: low on the face the legs push the board along it, which is a pump, and
 * high on it they throw it off the top. Weight back in a turn off the top
 * lets the fins go and the tail comes round. In the air pop is a hand on the
 * board, held for as long as you dare and let go before the water, and
 * weight back throws the board over: a flip.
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

import {
  C_BACK, C_CREST, C_FACE, C_ROOF, C_TIP, COLS,
} from '../maps/surf/wave.js';

export const SURF_STEP = 1 / 240;
export const SURF_MODES = ['assist', 'manual'];
const G = 9.81;
/* The hull: what it drags at speed and slowly, the most the rail holds, and
 * how quickly it takes hold, m/s2, 1/s. */
const DRAG = 0.0105;
const DRAG_SLOW = 0.1;
const DRIVE = 0.3;
const STALL = 0.026;
const STALL_SLOW = 0.3;
const RAIL = 34;
const RAIL_K = 9;
/* How much of what a turn takes sideways it gives back along the board: the
 * water a set rail throws goes out past the tail. Without it a bottom turn
 * came out at half the speed it went in at, and the wave went by. */
const CARVE = 0.6;
/* The most a board is turned, rad/s, and how much of the rail a turn may
 * ask for. */
const TURN = 2.9;
const TURN_G = 27;
const LEAN_RATE = 9;
/* How far off the water still counts as on it, and how hard a landing a pair
 * of legs takes, m/s. */
const TOUCH = 0.22;
const LAND_HARD = 15;
const LAND_HELPED = 18.5;
/* Letting go of a crouch: the spring, m/s, and how long one takes to load. */
const POP = 3.4;
const LOAD_S = 0.28;
/* A pump: legs that push down as the hill turns up put speed into the board,
 * m/s for a whole crouch let go at the right moment, and none past the speed
 * a hull can plane at. How low on the face it still is one. */
const PUMP = 3.6;
const PUMP_FAST = 25;
const PUMP_LOW = 0.46;
/* The fins let go: how much of the rail is left, and how much faster the
 * board comes round on it. */
const SLIDE_GRIP = 0.3;
const SLIDE_TURN = 1.55;
/* The spin in the air by the rail, and over by the back foot, rad/s. */
const SPIN = 5.6;
const FLIP = 6.6;
/* The fastest a lip throws anybody up, m/s, where the spot does not say. */
const AIR_UP = 8.4;
/* Where the rope has the surfer: which column of the wave, and how long
 * before the lip they may still be holding it. */
const TOW_U = 45;
const TOW_LAST = -0.95;
const TOW_V = 8;
/* and, where the spot has a ski that whips them in, how far down the face it
 * has them pointing when it does, radians, and which column they let go from:
 * nearer the top, for there is no drop from half way down. */
const TOW_DOWN = -1.0;
const TOW_HIGH = 48;
export const TOW_FROM = -3.3;
/* Head height, stood and crouched. */
const TALL = 1.55;
const LOW = 1.0;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
/* A panel that has no favourites. */
const EVEN = {};

export const WHY = {
  lip: 'The lip got you',
  falls: 'Over the falls',
  shut: 'It shut on you',
  foam: 'Caught by the white water',
  hard: 'Landed too hard',
  side: 'Landed sideways',
  curtain: 'Through the curtain',
  grab: 'Still holding the board',
  over: 'Landed upside down',
};

/*
 * step(dt, sticks, t) with t the sea's own clock, seconds. What a page reads:
 *   x y z, vx vy vz      in the world
 *   fx fy fz, nx ny nz   the nose and the way up off the deck
 *   mode, phase          'tow', 'ride', 'air', 'down', 'out'
 *   event                what happened in the last step, or ''
 *   tricks               what was scored since it was last emptied
 */
/*
 * A KEY AS A HAND. On a stick the rail goes over as far as it is pushed; a
 * key is all or nothing, and in Manual, where nobody trims for you, all is
 * a throw. So there a key is half a hand at a tap and the whole of it once
 * it is held. `held` is how long it has been, in seconds.
 */
export function keyHand(way, held) {
  return way * (0.5 + 0.5 * clamp((held - 0.3) / 0.3, 0, 1));
}

export class SurfModel {
  constructor(brk, mode = 'assist') {
    this.on(brk);
    this.mode = mode;
    this.tricks = [];
    this.S = {};
    this.S2 = {};
    this.tip = {};
    this.reset(0, 0);
  }

  /* The sea to ride. A left is ridden as the right it is in a mirror
   * (../maps/surf/wave.js), and whoever draws this turns it back: `dir`. */
  on(brk) {
    this.brk = brk.raw;
    this.dir = brk.dir;
    /* the board and the rope that suit it (../maps/surf/wave.js) */
    const { size, spot } = this.brk;
    this.glide = size.glide || 1;
    this.rope = size.rope || 0;
    this.lift = spot.lift || AIR_UP;
    /* and what the panel is there to see. The slowest a helping hand lets them go: the water comes up a big quick
     * wave faster than that does, and takes a board that is slower with it */
    this.panel = spot.panel || EVEN;
    this.least = size.rope ? 0.8 * size.speed : 9;
  }

  /* On the rope, on wave k. */
  reset(k, t) {
    this.k = k;
    this.state = 'tow';
    this.u = this.rope ? TOW_HIGH : TOW_U;
    this.x = 0;
    this.y = 0;
    this.z = this.brk.towZ;
    this.vx = this.brk.speed;
    this.vy = 0;
    this.vz = TOW_V;
    this.fx = 0.8;
    this.fy = 0;
    this.fz = 0.6;
    this.nx = 0;
    this.ny = 1;
    this.nz = 0;
    this.lean = 0;
    this.load = 0;
    this.loaded = false;
    this.crouch = 0;
    this.ph = TOW_FROM;
    this.high = 0.7;
    this.tube = 0;
    this.deep = 0;
    this.rel = 0;
    this.speed = this.brk.speed;
    this.event = '';
    this.why = '';
    this.tricks.length = 0;
    this.airMs = 0;
    this.spun = 0;
    this.hit = 0;
    this.slip = 0;
    this.ride = 0;
    this.lost = 0;
    this.climb = 0;
    this.held = 0;
    this.round = false;
    this.quit = 0;
    this.legs = 0;
    this.flip = 0;
    this.over = 0;
    this.overs = 0;
    this.slide = 0;
    this.slid = 0;
    this.pumped = 0;
    this.neat = false;
    this.grab = '';
    this.gripS = 0;
    this.gripped = false;
    this.ready = false;
    this.yaw = 0;
    this.pit = 0;
    this.foam = 0;
    this.drop = null;
    this.top = 0;
    this.turn = {
      up: 0, yaw: 0, peak: 0, was: 0,
    };
    this.made = false;
    this.downMs = 0;
    this.seatTow(t, 0);
  }

  seatTow(t, dt, steer = 0) {
    const B = this.brk;
    /* the rope can be swung a little along the wave: deeper, or wider */
    this.vz += (TOW_V + steer * 4 - this.vz) * (1 - Math.exp(-3 * dt));
    this.z = Math.min(this.z + this.vz * dt, B.zIn + 90);
    const S = B.point(this.S, this.k, this.u, this.z, t);
    this.x = S.x;
    this.y = S.y;
    this.vx = B.speed;
    this.vy = 0;
    this.nx = S.nx;
    this.ny = S.ny;
    this.nz = S.nz;
    this.vx = B.speed + S.q * S.tx * 0.2;
    this.point(0.5, 0, 0.86);
    this.ph = S.ph;
    if (this.rope) {
      /* on a big wave they look down it before they let go */
      const w = clamp((S.ph - TOW_FROM) / 1.2, 0, 1);
      this.aim(TOW_DOWN * w * w * (3 - 2 * w));
    }
    this.h = S.h;
    this.high = S.y / S.h;
    this.speed = Math.hypot(this.vx, this.vz);
    this.rel = Math.hypot(S.q, this.vz);
  }

  /* The nose along (x, y, z), laid in the deck's plane. */
  point(x, y, z) {
    const d = x * this.nx + y * this.ny + z * this.nz;
    x -= this.nx * d;
    y -= this.ny * d;
    z -= this.nz * d;
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    this.fx = x / l;
    this.fy = y / l;
    this.fz = z / l;
  }

  /* The nose `tip` radians up the face from along the crest. */
  aim(tip) {
    const { S } = this;
    this.point(0.12, 0, 1);
    const c = Math.cos(tip);
    const s = Math.sin(tip);
    this.point(this.fx * c + S.tx * s, this.fy * c + S.ty * s, this.fz * c);
  }

  /* Turned by `a` about the way up, to the surfer's right. */
  yawBy(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const {
      fx, fy, fz, nx, ny, nz,
    } = this;
    /* right of the nose: f x n */
    const rx = fy * nz - fz * ny;
    const ry = fz * nx - fx * nz;
    const rz = fx * ny - fy * nx;
    this.fx = fx * c + rx * s;
    this.fy = fy * c + ry * s;
    this.fz = fz * c + rz * s;
  }

  letGo(t) {
    if (this.state !== 'tow') {
      return;
    }
    this.state = 'ride';
    this.event = 'go';
    if (this.rope) {
      /*
       * THE SKI WHIPS THEM IN. The water goes up a tall wave as fast as a car,
       * and a board let go no quicker than that hangs under the lip with its
       * nose down for four or five seconds, going nowhere, which is no drop
       * at all: so it is let go at the speed the ski had it over the water.
       */
      const { S } = this;
      this.vx = this.brk.speed + S.q * S.tx + this.fx * this.rope;
      this.vy = S.q * S.ty + this.fy * this.rope;
      this.vz = this.fz * this.rope;
    }
    this.drop = { ph: this.ph, y0: this.y, h: this.h, v0: this.speed, done: false };
    this.t0 = t;
  }

  /*
   * WHERE THE RAIL WOULD LIKE TO BE, for assist and for the bots: a steer
   * that carries the board to `want` of the face's height, along the wave.
   * A pure sum of where it is: the nose it should have is along the crest,
   * tipped up or down by how far it has to go.
   */
  trim(want, ahead) {
    const { S } = this;
    /* the water carries a board up the face at its own speed, so standing
     * still on a wall is pointing down it: that first, then the way to go */
    const go = clamp((want - this.high) * this.h * 1.5, -15, 19);
    let tip = clamp((go - S.q) / Math.max(7, this.rel), -1.2, 1.1);
    tip = clamp(tip + ahead, -1.35, 1.35);
    return this.nose(tip);
  }

  /* The rail that brings the nose to `tip` radians up the face from along
   * the crest. */
  nose(tip) {
    const { S } = this;
    const ux = S.tx;
    const uy = S.ty;
    const c = Math.cos(tip);
    const s = Math.sin(tip);
    /* along the crest, as the hill has it there */
    let ax = 0.12;
    let ay = 0;
    let az = 1;
    const d = ax * this.nx + ay * this.ny + az * this.nz;
    ax -= this.nx * d;
    ay -= this.ny * d;
    az -= this.nz * d;
    const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
    const wx = (ax / l) * c + ux * s;
    const wy = (ay / l) * c + uy * s;
    const wz = (az / l) * c;
    const rx = this.fy * this.nz - this.fz * this.ny;
    const ry = this.fz * this.nx - this.fx * this.nz;
    const rz = this.fx * this.ny - this.fy * this.nx;
    const off = Math.atan2(wx * rx + wy * ry + wz * rz, wx * this.fx + wy * this.fy + wz * this.fz);
    return clamp(off * 2.1, -1, 1);
  }

  step(dt, st, t) {
    this.event = '';
    const B = this.brk;
    if (this.state === 'tow') {
      this.seatTow(t, dt, st.steer);
      if (st.drive > 0.4 || this.ph > TOW_LAST) {
        this.letGo(t);
      }
      return;
    }
    if (this.state === 'down' || this.state === 'out') {
      this.tumble(dt, t);
      return;
    }
    this.ride += dt;

    /* THE HANDS, eased: a rail takes a moment to set */
    const ease = 1 - Math.exp(-LEAN_RATE * dt);
    let steer = clamp(st.steer, -1, 1);
    this.want = steer;
    const riding = this.state === 'ride';
    if (riding && this.mode === 'assist') {
      steer = this.help(steer, st, dt);
    }
    this.lean += (steer - this.lean) * ease;
    this.quit = clamp(st.stall, 0, 1);
    this.brake = this.quit;
    this.gas = clamp(st.drive, 0, 1);
    if (riding && this.mode === 'assist') {
      /* the back foot lets up before the board is too slow to stay on the
       * wall, and the front one leans in when the barrel is shutting */
      this.brake *= clamp((this.ride - 1.2) * 2, 0, 1) * clamp((this.rel - this.least) / 2.5, 0, 1) * clamp((0.9 - this.high) / 0.2, 0, 1);
      /* out ahead of it, the weight comes back a little by itself: the wave is
       * worth surfing where it is breaking */
      if (this.gas < 0.3) {
        this.brake = Math.max(this.brake, 0.8 * clamp((-0.9 - this.ph) * 0.6, 0, 1) * clamp((this.rel - 11) / 3, 0, 1) * clamp((this.ride - 3) / 3, 0, 1));
      }
      this.gas = Math.max(this.gas, 0.8 * clamp((this.ph - 1.05) / 0.7, 0, 1));
      /* and the last of the wave is left in front of it: past there it shuts
       * all at once, on whoever is still waiting for one more barrel */
      const last = clamp((this.z - this.brk.last) / 20, 0, 1) * clamp((this.ph + 0.9) / 0.6, 0, 1);
      this.gas = Math.max(this.gas, last);
      this.brake *= 1 - last;
    }
    let spring = 0;
    if (!riding) {
      this.reach(st, dt);
    } else if (this.gripped) {
      /* the hand that held it is not a crouch until it has been let go */
      this.gripped = Boolean(st.pop);
    } else if (st.pop) {
      this.load = Math.min(1, this.load + dt / LOAD_S);
      this.loaded = true;
    } else if (this.loaded) {
      spring = riding ? POP * (0.45 + 0.55 * this.load) : 0;
      this.loaded = false;
      this.load = 0;
    }
    const low = Math.max(this.load, this.tube > 0 ? 0.85 : 0, st.drive * 0.35, !riding && (this.grab || this.over % 6.28 > 0.05) ? 0.95 : 0);
    this.crouch += (low - this.crouch) * (1 - Math.exp(-8 * dt));

    if (riding) {
      this.onWater(dt, st, t, spring);
    } else {
      this.inAir(dt, t);
    }
    if (this.state === 'ride' || this.state === 'air') {
      this.danger(t);
    }
    this.speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy + this.vz * this.vz);
    this.top = Math.max(this.top, this.speed);
    if (this.state === 'ride') {
      this.judge(dt, t);
    }
  }

  /*
   * A GRAB: the hand goes down to the rail, and which rail by the feet:
   * weight forward the nose, back the tail, neither the middle. It is worth
   * the time it is held. Assisted lets go for them as the water comes up.
   */
  reach(st, dt) {
    if (!st.pop) {
      this.ready = true;
      this.gripped = false;
      return;
    }
    if (!this.ready && this.airMs > 90 && !this.loaded) {
      this.ready = true;
    }
    if (!this.ready || this.airMs < 90) {
      return;
    }
    if (this.mode === 'assist' && this.vy < -2 && this.y - this.S.y < 1.6 + 0.1 * -this.vy) {
      this.gripped = false;
      return;
    }
    if (!this.grab) {
      this.grab = st.drive > 0.4 ? 'Nose grab' : (st.stall > 0.4 ? 'Tail grab' : 'Rail grab');
    }
    this.gripped = true;
    this.gripS += dt;
  }

  onWater(dt, st, t, spring) {
    const B = this.brk;
    let S = B.point(this.S, this.k, this.u, this.z, t);
    const {
      nx, ny, nz,
    } = S;
    this.nx = nx;
    this.ny = ny;
    this.nz = nz;
    this.point(this.fx, this.fy, this.fz);
    /* the water: in with the wave, and up it */
    const wx = B.speed + S.q * S.tx;
    const wy = S.q * S.ty;
    const rx = this.vx - wx;
    const ry = this.vy - wy;
    const rz = this.vz;
    const { fx, fy, fz } = this;
    const bx = fy * nz - fz * ny;
    const by = fz * nx - fx * nz;
    const bz = fx * ny - fy * nx;
    const along = rx * fx + ry * fy + rz * fz;
    const across = rx * bx + ry * by + rz * bz;
    this.rel = along;
    this.slip = across;
    const al = along < 0 ? -along : along;
    /* turning, as tight as the speed lets the rail hold */
    const fast = Math.max(4, al);
    /* the back foot down in a turn off the top: the fins let go, the tail
     * comes round and the board slides until it bites again */
    const loose = this.quit > 0.5 && this.lean < -0.35 && this.high > 0.5 && this.tube === 0 && al > 7 && this.slid < 0.75 ? 1 : 0;
    this.slide += (loose - this.slide) * (1 - Math.exp(-(loose ? 12 : 7) * dt));
    this.slid = this.slide > 0.5 ? this.slid + dt : this.slid;
    const yaw = this.lean * Math.min(TURN, TURN_G / fast) * clamp(al / 5, 0.25, 1) * (1 + (SLIDE_TURN - 1) * this.slide);
    this.yaw = yaw;
    this.yawBy(yaw * dt);
    const drive = this.gas;
    const stall = this.brake * (1 - 0.8 * this.slide) * (this.mode === 'assist' && this.quit > 0.5 ? 1.6 : 1);
    const kd = DRAG * this.glide * (1 - DRIVE * drive) + STALL * stall + S.foam * 0.006;
    const hold = along * (kd * al + DRAG_SLOW * this.glide + STALL_SLOW * stall);
    const bite = 1 + (SLIDE_GRIP - 1) * this.slide;
    const rail = clamp(across * RAIL_K * bite, -RAIL * bite, RAIL * bite);
    const give = al > 6 ? (CARVE * (1 - this.slide) * (1 - this.quit) * rail * across) / al : 0;
    const push = give - hold;
    this.vx += (fx * push - bx * rail) * dt;
    this.vy += (fy * push - by * rail - G) * dt;
    this.vz += (fz * push - bz * rail) * dt;
    if (spring > 0 && this.high < PUMP_LOW && S.ph < 1.2) {
      /* along the nose, and most of all while the board is being turned up
       * or down the hill, when there is something to push against */
      const load = (spring / POP - 0.45) / 0.55;
      const set = 0.4 + 0.6 * clamp(Math.abs(this.lean) * 1.3 + Math.abs(this.climb) * 0.05, 0, 1);
      const more = PUMP * load * set * clamp((PUMP_FAST - al) / 6, 0, 1);
      this.vx += fx * more;
      this.vy += fy * more;
      this.vz += fz * more;
      this.pumped = more;
      this.event = 'pump';
      spring = 0;
    } else if (spring > 0) {
      this.vx += nx * spring * 0.4;
      this.vy += ny * spring + (ny < 0.5 ? spring * 0.5 : 0);
      this.event = 'pop';
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    /* back onto the hill, wherever it has got to */
    this.u = B.nearest(this.k, this.x, this.y, this.z, t + dt, this.u, 1, C_BACK + 6);
    S = B.point(this.S, this.k, this.u, this.z, t + dt);
    const was = B.point(this.S2, this.k, this.u, this.z, t);
    const sx = (S.x - was.x) / dt;
    const sy = (S.y - was.y) / dt;
    const off = (this.x - S.x) * S.nx + (this.y - S.y) * S.ny;
    const away = (this.vx - sx) * S.nx + (this.vy - sy) * S.ny + this.vz * S.nz;
    this.away = away;
    const lipward = this.u > C_ROOF - 1 && S.ph > -1.2;
    /* assist: knees that keep it on the water through a turn off the top */
    const legs = this.mode === 'assist' && spring === 0 ? this.legs : 0;
    if (legs > 0 && S.ph < 1 && this.climb > 0) {
      const k = this.climb * (1 - Math.exp(-4.5 * legs * dt));
      this.vx -= S.tx * k;
      this.vy -= S.ty * k;
      /* and what they take off the climb goes down the line. Thrown away, it
       * left the board dead under anybody who held the rail over hard */
      this.vz = Math.sqrt(this.vz * this.vz + 0.5 * (1 - this.quit) * k * (2 * this.climb - k)) * (this.vz < -2 ? -1 : 1);
    }
    if (legs > 0.3 && off < 0.9 && this.u < C_TIP - 2) {
      /* stays down */
    } else if (off > TOUCH || (off > 0.01 && away > 1.6) || (lipward && this.vy > 2.5) || (spring > 0 && away > 0.8)) {
      this.takeOff(S);
      return;
    }
    this.x = S.x;
    this.y = S.y;
    if (away < 0) {
      this.vx -= S.nx * away;
      this.vy -= S.ny * away;
      this.vz -= S.nz * away;
    } else {
      this.vx -= S.nx * away * 0.5;
      this.vy -= S.ny * away * 0.5;
      this.vz -= S.nz * away * 0.5;
    }
    this.seen(S);
  }

  /* What the last look at the wave says, for everybody who asks. */
  seen(S) {
    this.ph = S.ph;
    this.h = S.h;
    this.pit = S.pit;
    this.high = S.h > 0.5 ? S.y / S.h : 0;
    this.climb = (this.vx - this.brk.speed) * S.tx + this.vy * S.ty;
    this.foam = S.foam;
  }

  takeOff(S) {
    this.state = 'air';
    this.airMs = 0;
    this.spun = 0;
    this.over = 0;
    this.slide = 0;
    this.grab = '';
    this.gripS = 0;
    this.gripped = false;
    this.ready = false;
    this.loaded = false;
    this.load = 0;
    this.airFrom = { y: this.y, ph: S.ph, high: this.high };
    this.airTop = this.y;
    /* a lip only throws so far, and a board leaving it is pushed out as well
     * as up: enough to come down on the face it left. Leaning on the
     * tail as it goes over the top pulls it off the back: a kick out */
    if (this.vy > this.lift) {
      this.vy = this.lift;
    }
    const need = this.brk.speed + 0.8 + 0.16 * Math.max(0, this.vy);
    if (this.high > 0.55 && this.vy > 2 && this.vx < need && this.quit < 0.3) {
      this.vx = need;
    }
    this.event = this.event || 'lip';
  }

  inAir(dt, t) {
    const B = this.brk;
    this.airMs += dt * 1000;
    this.vy -= G * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    this.airTop = Math.max(this.airTop, this.y);
    const w = this.lean * SPIN * dt;
    this.spun += w;
    const tip = this.flipping(dt);
    /* the deck comes back level under the feet */
    const k = tip ? 0 : 1 - Math.exp(-3.2 * dt);
    this.nx += (0.25 - this.nx) * k;
    this.ny += (1 - this.ny) * k;
    this.nz += (0 - this.nz) * k;
    const l = Math.sqrt(this.nx * this.nx + this.ny * this.ny + this.nz * this.nz) || 1;
    this.nx /= l;
    this.ny /= l;
    this.nz /= l;
    this.yawBy(w);
    /* a body in the air comes round to the way it is falling, over the water
     * it is going to land on, unless it is being thrown round */
    const still = tip ? 0 : 1 - Math.min(1, Math.abs(this.lean) * 2.5);
    if (still > 0) {
      const S = this.S;
      const ax = this.vx - B.speed - S.q * S.tx;
      const ay = this.vy - S.q * S.ty - 3;
      const az = this.vz;
      const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
      const a = (1 - Math.exp(-(this.mode === 'assist' ? 5 : 2.6) * dt)) * still;
      this.point(this.fx + (ax / al) * a, this.fy + (ay / al) * a, this.fz + (az / al) * a);
    } else {
      this.point(this.fx, this.fy, this.fz);
    }
    const d = B.depth(this.x, this.y, this.z, t + dt);
    if (!d.wet || this.airMs < 40) {
      return;
    }
    if (d.k !== this.k) {
      this.finish(t, true);
      return;
    }
    this.land(t + dt);
  }

  /* How long there is before the water, near enough, s: as if it came up to
   * where the board left it, so if anything too soon. */
  airLeft() {
    const v = this.vy;
    return (v + Math.sqrt(Math.max(0, v * v + 2 * G * Math.max(0.2, this.y - this.S.y)))) / G;
  }

  /*
   * OVER THE BACK FOOT. Nose up and on round, for as long as the weight is
   * back and no hand is on the board. Assisted only begins one there is the
   * height for and sees it through; in Manual it stops where it is left.
   */
  flipping(dt) {
    const mine = this.quit > 0.5 && !this.gripped && this.airMs > 90;
    const easy = this.mode === 'assist';
    const on = this.over % (2 * Math.PI);
    let go = mine;
    if (easy) {
      go = on > 0.05 || (mine && this.airLeft() > (2 * Math.PI) / FLIP - 0.05);
    }
    if (!go) {
      return on > 0.05 && on < 2 * Math.PI - 0.05;
    }
    let a = FLIP * dt;
    if (easy && !mine && on + a >= 2 * Math.PI) {
      a = 2 * Math.PI - on + 1e-6;
    }
    this.over += a;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const {
      fx, fy, fz, nx, ny, nz,
    } = this;
    this.fx = fx * c + nx * s;
    this.fy = fy * c + ny * s;
    this.fz = fz * c + nz * s;
    this.nx = nx * c - fx * s;
    this.ny = ny * c - fy * s;
    this.nz = nz * c - fz * s;
    return true;
  }

  land(t) {
    const B = this.brk;
    const over = this.over % (2 * Math.PI);
    const wrong = Math.min(over, 2 * Math.PI - over);
    this.overs = Math.floor((this.over + 0.9) / (2 * Math.PI));
    let best = 1e9;
    let at = this.u;
    for (let i = 2; i < COLS - 2; i += 1) {
      const S = B.point(this.S2, this.k, i, this.z, t);
      const d = (S.x - this.x) ** 2 + (S.y - this.y) ** 2;
      if (d < best) {
        best = d;
        at = i;
      }
    }
    this.u = B.nearest(this.k, this.x, this.y, this.z, t, at, 1, C_BACK + 6);
    const S = B.point(this.S, this.k, this.u, this.z, t);
    const wx = B.speed + S.q * S.tx;
    const wy = S.q * S.ty;
    const into = -((this.vx - B.speed) * S.nx + this.vy * S.ny + this.vz * S.nz);
    this.hit = Math.max(0, into);
    this.x = S.x;
    this.y = S.y;
    this.nx = S.nx;
    this.ny = S.ny;
    this.nz = S.nz;
    this.point(this.fx, this.fy, this.fz);
    /* which way it is going over the water, and which way it points */
    const rx = this.vx - wx;
    const ry = this.vy - wy;
    const rz = this.vz;
    const r = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
    const go = (rx * this.fx + ry * this.fy + rz * this.fz) / r;
    this.seen(S);
    if (this.u > C_CREST) {
      this.finish(t, true);
      return;
    }
    if (this.airMs > 220 && this.hit > (this.mode === 'assist' ? LAND_HELPED : LAND_HARD)) {
      this.wipe('hard');
      return;
    }
    const easy = this.mode === 'assist';
    if (wrong > (easy ? 1.5 : 0.9)) {
      this.wipe('over');
      return;
    }
    if (this.gripped && this.airMs > 420 && !easy) {
      this.wipe('grab');
      return;
    }
    const back = go < (easy ? -0.2 : -0.6);
    if (this.airMs > 260 && r > 5 && !back && go < (easy ? 0.1 : 0.3)) {
      this.wipe('side');
      return;
    }
    if (back) {
      /* landed the wrong way round, which is a way to land: the tail leads
       * and becomes the nose */
      this.fx = -this.fx;
      this.fy = -this.fy;
      this.fz = -this.fz;
      this.flip = 1;
    } else if (easy && go < 0.85) {
      /* helped round to the way it is going */
      this.point(this.fx * 0.4 + (rx / r) * 0.6, this.fy * 0.4 + (ry / r) * 0.6, this.fz * 0.4 + (rz / r) * 0.6);
    }
    this.vx += S.nx * this.hit;
    this.vy += S.ny * this.hit;
    this.vz += S.nz * this.hit;
    this.state = 'ride';
    this.event = this.airMs > 180 ? 'land' : this.event;
    const up = this.airTop - this.airFrom.y;
    if (this.airMs > 480 && this.u < C_TIP) {
      const turns = Math.round(Math.abs(this.spun) / Math.PI);
      const s = this.airMs / 1000;
      const spin = turns >= 2 ? `Air ${turns * 180}` : (turns === 1 ? 'Air reverse' : 'Air');
      const flips = this.overs;
      const name = flips ? `${flips > 1 ? 'Double backflip' : 'Backflip'}${turns >= 2 ? ` ${turns * 180}` : ''}` : spin;
      /* set down along the way it is going, on the slope, and not dropped */
      this.neat = this.hit < 7 && Math.abs(go) > 0.93 && wrong < 0.35;
      const held = this.gripS > 0.18 ? this.gripS : 0;
      /* A hop is not an air. Hands hitting every key at once left the water
       * for three quarters of a second two or three times a wave, were turned
       * half round by whatever was held, and beat somebody surfing it: 6.2 to
       * 4.1.
       * It is worth all of it from a second and more off the water. */
      const real = clamp((s - 0.5) / 0.6, 0.2, 1);
      /* and one the helping hand had to turn round at the water is not one
       * that was put down */
      const down = clamp(0.5 + (Math.abs(go) - 0.45) * 1.25, 0.5, 1);
      this.score('air', held ? `${name}, ${this.grab.toLowerCase()}` : name, real * down * (0.4 + 0.8 * Math.min(1.8, s) + 0.15 * Math.max(0, up) + 0.65 * turns + 0.95 * flips + (held ? 0.3 + 0.5 * Math.min(1.4, held) : 0) + (this.neat ? 0.35 : 0)));
      Object.assign(this.tricks[this.tricks.length - 1], {
        spins: turns, held, grab: held ? this.grab : '', flips, neat: this.neat,
      });
    }
    this.turn.yaw = 0;
    this.turn.peak = 0;
  }

  /*
   * ASSIST. Let go and the board trims: along the wall, mid face, a little
   * ahead of the lip. The stick is then where to point and not how hard to
   * turn: right is up the face and left is down it, so a key held down is a
   * line and not a spin. Two things are left to the rider. Held left at the
   * bottom, out ahead of it, it goes on round, back towards the lip, which is
   * a cutback. And at the top it is turned back down, unless it is crouched to
   * go off it.
   */
  help(steer, st, dt) {
    const S = this.S;
    const a = steer < 0 ? -steer : steer;
    this.held = steer < -0.6 && (this.held > 0 || this.high < 0.3) ? this.held + dt : 0;
    /* It goes round only with the room to: a hand still on the key that let
     * them down the first drop was turned back into the white water and was
     * off in four seconds, doing what the card said. */
    this.round = this.held > 0 && this.tube === 0 && (this.round ? this.ph < -1.4 : this.held > 0.6 && this.ph < -2.2);
    const late = clamp((this.ph + 0.25) * 0.5, -0.5, 0.7);
    const line = this.trim(this.tube > 0 ? 0.34 : 0.42 + 0.16 * late, 0);
    let out = line;
    if (this.round) {
      out = -1;
    } else if (a > 0.04) {
      const aim = this.nose(steer * (steer > 0 ? 1.15 : 1.25));
      const w = Math.min(1, a * 1.7);
      out = line + (aim - line) * w;
      /* and down is the foot of the wall and along it, not off it on to the
       * flat, where it is slow and the white water is quicker */
      if (steer < 0) {
        const low = clamp((0.24 - this.high - this.climb * 0.03) / 0.14, 0, 1);
        out += (Math.max(out, this.trim(0.16, 0)) - out) * low;
      }
    }
    /* how high it may go: less of the wall once the lip is on its way */
    const top = this.ph > -0.7 ? clamp(0.7 - (this.ph + 0.7) * 0.22, 0.5, 0.7) : 0.7;
    let near = st.pop || (st.stall > 0.5 && steer > 0.5 && this.ph < -0.9 && this.ride > 2.5) ? 0 : clamp((this.high - top + this.climb * 0.014) / 0.1, 0, 1);
    if (this.ph > -0.3) {
      /* under the lip a height says little, since the wall leans out over
       * itself: how far round it the board has got is what matters */
      near = Math.max(near, clamp((this.u - (C_ROOF - 13) + this.climb * 0.55) / 5, 0, 1));
    }
    if (near > 0) {
      out += (Math.min(out, this.trim(0.35, -0.3)) - out) * near;
    }
    this.legs = near;
    return clamp(out, -1, 1);
  }

  /* ---- what can go wrong ---- */

  danger(t) {
    const B = this.brk;
    const S = this.S;
    const T = B.point(this.tip, this.k, C_TIP, this.z, t);
    const ph = T.ph;
    const riding = this.state === 'ride';
    const inFront = this.x > T.x;
    if (riding && ph > 0.35 && ph < 2.6 && !inFront && this.u >= C_FACE - 6 && this.u < C_ROOF && T.pit > 0.35) {
      this.tube += SURF_STEP;
      this.deep = Math.max(this.deep, ph);
    } else if (this.tube > 0 && riding && this.rope && ph > 0.35 && !inFront && this.u >= C_FACE - 6 && this.u < C_ROOF) {
      /* The section went soft over them: they are behind the lip yet and have
       * come out of nothing. It counts when they do. Counted at once, a hand
       * asleep on one key on the biggest waves was paid for a barrel half a
       * second before the white water had it. */
      this.deep = Math.max(this.deep, ph);
    } else if (this.tube > 0 && riding) {
      if (this.tube > 0.45) {
        this.score('tube', this.tube > 2.4 ? 'Deep barrel' : 'Barrel', this.tubeWorth(), this.tube);
        this.event = 'spat';
      }
      this.tube = 0;
      this.deep = 0;
    }
    if (!riding) {
      if (this.y < -3) {
        this.wipe('hard');
      }
      return;
    }
    const tall = TALL + (LOW - TALL) * this.crouch;
    if (ph > 0.25 && ph < 1.2 && this.u < C_ROOF) {
      const dx = T.x - this.x;
      const dy = T.y - this.y;
      if (dx > -0.7 && dx < 0.7 && dy < tall && dy > -0.8) {
        this.wipe('lip');
        return;
      }
    }
    if (this.u >= C_ROOF - 4 && this.u < C_TIP + 2 && ph > 0.1 && this.ny < -0.25) {
      this.wipe('falls');
      return;
    }
    if (ph > 2.35 && !inFront && this.u < C_ROOF) {
      this.wipe(T.pit > 0.4 ? 'shut' : 'foam');
      return;
    }
    if (T.pit < 0.45 && ph > 0.75 && this.u < C_TIP) {
      /* the crumbling edge comes down the face onto them */
      const dx = this.x - T.x;
      if (this.y < T.y + 0.4 && dx < 0.8 + 0.4 * ph) {
        this.wipe('foam');
        return;
      }
    }
    if (ph > 1 && inFront && this.x - T.x < 0.8 + 0.6 * Math.min(2, ph)) {
      this.wipe(this.tubeWas ? 'curtain' : 'foam');
      return;
    }
    this.tubeWas = this.tube > 0;
    /* over the top and down the other side, or off the end: ridden */
    if (this.u > C_CREST + 2) {
      this.finish(t, true);
      return;
    }
    const gone = ph < -7.2 || (this.rel < 3 && this.ride > 2) || S.h < 2.2;
    this.lost = gone ? this.lost + SURF_STEP : 0;
    if (this.lost > 0.8 || this.z > B.zOut + 40) {
      this.finish(t, this.z > B.zOut - 40);
    }
  }

  wipe(why) {
    this.state = 'down';
    this.why = why;
    this.event = 'wipe';
    this.downMs = 0;
    this.tubeLost = this.tube;
    this.tube = 0;
    this.spin = 6 + this.speed * 0.2;
  }

  /* A wave ridden to its end. `clean` says it was ridden out and not lost. */
  finish(t, clean) {
    if (this.state === 'out') {
      return;
    }
    this.state = 'out';
    this.clean = clean;
    this.made = clean && this.z > this.brk.zOut - 70;
    if (this.made) {
      /* all the way down the point is worth something on its own */
      this.score('made', 'All the way', 1.25);
    }
    this.event = 'out';
    this.downMs = 0;
  }

  /* After it: into the water and up again, or a glide to a stop. */
  tumble(dt, t) {
    const B = this.brk;
    this.downMs += dt * 1000;
    const down = this.state === 'down';
    if (down) {
      /* rolled in with the white water, under it and then out of it */
      const S = B.point(this.S, this.k, C_TIP + 5, this.z, t);
      const k = 1 - Math.exp(-2.4 * dt);
      const under = this.downMs < 1300 ? -0.9 : 0.25;
      this.vx += (B.speed * (this.downMs < 1300 ? 0.8 : 0.15) - this.vx) * k;
      this.vz += (0 - this.vz) * k;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      const d = B.depth(this.x, 60, this.z, t);
      const y = d.top + under;
      this.y += (y - this.y) * (1 - Math.exp(-6 * dt));
      void S;
      this.yawBy(this.spin * dt * Math.exp(-this.downMs / 700));
      this.nx = Math.sin(this.downMs * 0.006) * Math.exp(-this.downMs / 900);
      this.ny = 1;
      this.nz = Math.cos(this.downMs * 0.005) * Math.exp(-this.downMs / 900) * 0.8;
      const l = Math.sqrt(this.nx * this.nx + 1 + this.nz * this.nz);
      this.nx /= l;
      this.ny /= l;
      this.nz /= l;
      this.point(this.fx, this.fy, this.fz);
    } else {
      const k = 1 - Math.exp(-0.9 * dt);
      this.vx -= this.vx * k;
      this.vz -= this.vz * k;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      const d = B.depth(this.x, 60, this.z, t);
      this.y += (d.top - this.y) * (1 - Math.exp(-9 * dt));
      const q = 1 - Math.exp(-4 * dt);
      this.nx -= this.nx * q;
      this.nz -= this.nz * q;
      this.ny += (1 - this.ny) * q;
      this.point(this.fx, this.fy, this.fz);
    }
    this.speed = Math.sqrt(this.vx * this.vx + this.vz * this.vz);
  }

  /* ---- what is worth something ---- */

  /* What the barrel they are in is worth so far. */
  tubeWorth() {
    return Math.min(6.5, 0.5 + this.tube * 1.15 + 0.5 * Math.max(0, this.deep - 0.8)) * (this.panel.tube || 1);
  }

  score(kind, name, pts, secs = 0) {
    this.tricks.push({
      kind, name, pts: kind === 'tube' ? pts : pts * (this.panel[kind] || 1), secs, at: this.ride, ph: this.ph, h: this.h, v: this.speed,
    });
  }

  /*
   * A turn is counted where the board stops going up the face and starts
   * down it, or the other way: how far it came round, how fast it was going,
   * how high up and how near the lip. That is what the judges look for, "the
   * most critical part of the wave".
   */
  judge(dt, t) {
    const D = this.drop;
    if (D && !D.done && (this.high < 0.12 || this.climb > 1.5)) {
      D.done = true;
      const fell = (D.y0 - this.y) / 10;
      const late = clamp((D.ph + 4) / 3, 0, 1);
      /* Off a ski it is worth what of the wave they went down, and nothing
       * to somebody who turned up at once. A wave ridden half way up and let
       * die used to be a drop at the end of it, eighteen seconds late. */
      const share = this.rope ? clamp((fell * 10) / (0.45 * D.h), 0, 1) * (this.ride < 8 ? 1 : 0) : 1;
      if (share > 0.2) {
        this.score('drop', late > 0.85 ? 'Late drop' : 'The drop', share === 1 ? 0.4 + 0.9 * fell + 0.9 * late * late : (0.4 + 0.9 * late * late) * share + 0.9 * fell);
      }
    }
    const Q = this.turn;
    /* one turn at a time: rolling onto the other rail begins another */
    if (this.yaw * Q.yaw < 0 && Math.abs(this.yaw) > 0.35) {
      Q.old = Q.yaw;
      Q.yaw = 0;
      Q.peak = 0;
    }
    Q.yaw += this.yaw * dt;
    Q.peak = Math.max(Q.peak, Math.abs(this.yaw) * Math.max(0, this.rel));
    const way = this.climb > 0.9 ? 1 : (this.climb < -0.9 ? -1 : 0);
    if (way && way !== Q.was) {
      const round = Math.abs(Q.yaw);
      if (Q.was !== 0 && round > 0.8 && this.ride > 0.8 && this.tube === 0) {
        const near = Math.exp(-(((this.ph + 0.2) / 1.7) ** 2));
        const hard = clamp((Q.peak - 7) / 18, 0, 1);
        if (way < 0) {
          const crit = clamp((this.high - 0.35) / 0.55, 0, 1);
          const pts = (0.25 + 1.15 * crit) * (0.35 + 0.65 * near) * (0.35 + 0.65 * hard) * Math.min(1.5, 0.55 + round * 0.32);
          const name = this.slid > 0.18 ? 'Tail slide' : this.fz < -0.15 ? 'Cutback' : (crit > 0.72 && near > 0.5 ? 'Off the lip' : (hard > 0.55 ? 'Carve' : 'Top turn'));
          if (pts > 0.12) {
            /* turned by the knees and not by the rider: half the turn */
            this.score('turn', name, (this.legs > 0.6 && this.want > 0.3 ? pts * 0.45 : pts) * (this.slid > 0.18 ? 1.25 : 1));
            this.event = this.event || 'carve';
          }
        } else if (hard > 0.35 && this.high < 0.4) {
          this.score('base', 'Bottom turn', 0.22 * hard);
        }
      }
      Q.was = way;
      this.slid = 0;
      Q.yaw = 0;
      Q.peak = 0;
    }
  }
}

