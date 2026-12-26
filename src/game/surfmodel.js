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
 *           unless it is sent there. How much of that there is, `net`, is
 *           the page's to say, 1 all of it and 0 the least there is
 *   manual  the rail is the rider's alone, and a board nobody is on the rail
 *           of runs flat, down the hill and out of the wave. One thing is
 *           done for them: a key held down the face does not turn them round
 *           into the white water where there is no room to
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
  C_BACK, C_CREST, C_FACE, C_ROOF, C_TIP, COLS, stepAt, stepOut,
} from '../maps/surf/wave.js';
import { Fall, WAIST } from './surffall.js';

export const SURF_STEP = 1 / 240;
export const SURF_MODES = ['assist', 'manual'];
const G = 9.81;
/* The hull: what it drags at speed and slowly, the most the rail holds, and
 * how quickly it takes hold, m/s2, 1/s. */
const DRAG = 0.0105;
const DRAG_SLOW = 0.1;
const DRIVE = 0.3;
const STALL = 0.026;
/* A barrel blows out of its own end, hardest from the back, and weight forward
 * takes them along on it: how much of the drag that is. Without it a big one
 * could be got into and not out of, for the lip ran as fast as they did. */
const BLOWN = 0.6;
/* and how much of the foam's hold on the tail it breaks. */
const LET_GO = 0.45;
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
/* How quickly the rail goes over and how quickly it comes back, 1/s: a push is
 * seen on the board in the next picture or two, and let go of it rolls back as
 * a body does. At nine both ways a hand that pushed waited a quarter of a
 * second for nine tenths of it, and thought it had not been heard. */
const LEAN_IN = 14;
const LEAN_OUT = 9;
/* How far off the water still counts as on it, and how hard a landing a pair
 * of legs takes with all the help there is, m/s. What they take without is by
 * the size of the wave, in HAND. */
const TOUCH = 0.22;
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
const TOW_SOONEST = -2.5;
/* How fast the ski runs down the line, as a share of how fast the wave breaks
 * along it, and how far at most, m. At a speed of its own it all but kept pace
 * with a slow one: eight seconds on the rope with nothing to do, and the best
 * of a short wave gone by before anybody was on it. */
const TOW_PACE = 0.3;
const TOW_RUN = 56;
/* and how fast they are going down the line when they let go, m/s, where no ski
 * whips them in. */
const TOW_V = 8;
/* and, where the spot has a ski that whips them in, how far down the face it
 * has them pointing when it does, radians, and which column they let go from:
 * nearer the top, for there is no drop from half way down. */
const TOW_DOWN = -1.0;
const TOW_HIGH = 48;
export const TOW_FROM = -3;
/* How long the ski takes to whip them in, s: six g of it on the arms and nine
 * at the worst, and not twelve metres a second in no time at all. */
const WHIP_S = 0.15;
/* Head height, stood and crouched. */
const TALL = 1.55;
const LOW = 1.0;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
/* A panel that has no favourites. */
const EVEN = {};
/* A board left to itself: how long before it starts to run flat, and how long
 * that takes, s, in Manual, and with the least help in Assisted. */
const FLAT_AT = 0.9;
const FLAT_IN = 1.1;
const FLAT_HELPED = 2.6;
/* and how long a key held down the face is kept from going round, s. */
const HELD = 8;
/* The far side of the lip, and how wide the fold it is before it goes may be,
 * m. */
const C_OVER = 70;
const FOLD = 0.6;
/* and before which phase of the wave there is no lip to speak of, and over how
 * much of one before that it comes to be one. */
const WHOLE = -0.3;
const WHOLE_IN = 0.35;
/* How far under itself the water may lean before a board comes away from it. */
const HANGS = -0.4;
const DAYS = ['clean', 'heavy', 'giant'];
/*
 * MANUAL, BY THE DAY. What a wave does for whoever is riding it with no help,
 * and it does less the bigger it is: a small one is a wall to learn on, and
 * there is chop on a big one.
 *   hold    a board let go of holds the line it was left on, up, down or in a
 *           barrel: how much of the rail that is. Without it, on keys, which
 *           are all or nothing, everybody went up and down between the foot of
 *           it and the lip till one of the two had them
 *   knees   how much of Assisted's knees, at the top
 *   turn    how much of the rail is given back for a top they are going up to
 *           faster than a hand can stop
 *   push    how hard a barrel pushes whoever is not in the middle of it, m/s2
 *           for a phase of the lip out
 *   land    how hard a landing the legs take, m/s: off a giant everybody comes
 *           down from higher, and on to a longer hill. (Eighteen till they were
 *           put down where they came down, and not up to four metres off it,
 *           which was as often the softer of the two)
 *   under   how long a key held down the face near the lip is down and not
 *           round, s
 */
const HAND = {
  clean: { hold: 0.75, knees: 0.12, turn: 1.1, push: 6, land: 15, under: 0.9 },
  heavy: { hold: 0.28, knees: 0.13, turn: 0.5, push: 8, land: 16, under: 0.35 },
  giant: { hold: 0.2, knees: 0.12, turn: 0.55, push: 11, land: 19, under: 0.35 },
};
/* How high a wave each of those was set on, m: a slab of six metres on its
 * heavy day goes from the foot of it to the lip in the time a small one does,
 * and wants a small one's hand. Never less of one than the day has. */
const HAND_AT = [8, 13, 19];
function handFor(day, h) {
  const [a, b, c] = HAND_AT;
  const at = Math.min(Math.max(0, DAYS.indexOf(day)), clamp((h - a) / (b - a), 0, 1) + clamp((h - b) / (c - b), 0, 1));
  const lo = HAND[DAYS[Math.floor(at)]];
  const hi = HAND[DAYS[Math.min(2, Math.floor(at) + 1)]];
  const u = at - Math.floor(at);
  return Object.fromEntries(Object.keys(lo).map((k) => [k, lo[k] + (hi[k] - lo[k]) * u]));
}
/* and in a barrel how much of that: which line to take in there is the ride. */
const IN_TUBE = 0.2;
/* How far ahead it sees the top coming, s, and how much of the rail it takes
 * back for it. */
const SEES = 0.5;
/* and by the wall there is, m, but never less than this: a slab head high is gone
 * up in the time it takes to let go of a key. */
const SMALL = 5;
/* How fast it lets them go up with a metre of wall to go, 1/s. */
const STOP = 5;
/* How far they can see down a barrel, m, and how much of it getting out takes,
 * in what the peel does in a phase: to get going, and for every phase they are
 * back in it, which is by how much quicker than the lip a board can go: a
 * section that races is twice as long to get out of as one that waits. As it
 * was measured, from slow. It is looked at every LOOK metres: at six the way
 * out between one barrel and the next went by between two looks. */
const SIGHT = 150;
const LOOK = 3;
const AHEAD = 27;
const WAY_GO = 0.4;
const WAY_OUT = 1.15;
const WAY_FAST = 1.36;
/* How long it takes the helping hand to bring a nose down from the top, s. */
const NOSE_S = 0.26;
/*
 * WHAT THINGS ARE WORTH, in the panel's own points (./surfjudge.js). A
 * second in the barrel, deep in it, for the first five and after; what coming
 * out of it adds, of what it was; and a drop, steep and late, by the root of how many
 * metres it was: a second ten of them is not a second drop.
 */
const TUBE = 1.5;
const TUBE_ON = 1.3;
const TUBE_KNEE = 5;
const TUBE_OUT = 0.4;
const LED = 0.6;
/* How hard a barrel pushes on somebody who is not in the middle of it, m/s2 for
 * a phase of the lip out, in Manual. Half of it at most with help. */
const TIPPY = 5;
/* What a foot stamped down the wrong way leaves of how still they were, with
 * help and with none. */
const STAMP = 0.3;
const STAMP_HAND = 0.4;
const DROP_M = 0.8;
/* THE RUN, where the wave crumbles and there is no barrel: a second of it right
 * in front of the white water and going, for the first six and after. Two of
 * three seconds are worth less than one of six. */
const RUN = 0.36;
const RUN_ON = 0.04;
const RUN_KNEE = 6;
/* What is left of a turn there is hardly any of, and how much of one is one. */
const TURN_LEAST = 0.4;
/* A nose this far round from the way the wave runs is looking at the white water. */
const BACK = -0.15;
const TURN_FULL = 1.4;
/* A step in the face: how long the air is that it throws them into, before the
 * height of it, s, and how much a drop is worth for each one taken. */
const STEP_AIR = 0.6;
const STEP_WORTH = 0.3;
/* A wave is three parts, and each is judged afresh. */
export const PARTS = 3;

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
 *   event                what happened in the last step, or '': 'go', 'bottom'
 *                        (the drop is made), 'pump', 'pop', 'lip', 'step' (a
 *                        stair in the wave threw them, `jolt` how hard, m/s),
 *                        'land', 'carve', 'spat', 'ran', 'wipe', 'out'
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

/*
 * HOW LONG A WAVE IS STAYED WITH once it is over. A glide out is seen in three
 * and a half seconds. A fall is as long as the wave makes it: it holds them
 * down, and lets them go when it has gone over, so it is not left before they
 * have been seen to come up, or not for a good while.
 */
export function seenOut(m) {
  return m.downMs > 4000 && (m.state !== 'down' || m.upS > 0.6 || m.downMs > 6900);
}

export class SurfModel {
  constructor(brk, mode = 'assist') {
    this.on(brk);
    this.mode = mode;
    /* how much of Assisted's help there is, 1 to 0: ./surf.js says */
    this.net = 1;
    this.tricks = [];
    this.S = {};
    this.S2 = {};
    this.S3 = {};
    this.pool = { wet: false, top: 0, under: 0, rise: 0, nx: 0, ny: 1, white: 0 };
    this.kept = false;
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
    const P = spot.panel || EVEN;
    this.panel = P[size.id] ? { ...P, ...P[size.id] } : P;
    const H = spot.hand || EVEN;
    this.hand = { ...handFor(size.id, size.h), ...H, ...H[size.id] };
    this.least = size.rope || size.h > 15 ? 0.8 * size.speed : 9;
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
    this.vz = TOW_PACE * this.brk.size.peel;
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
    this.deepS = 0;
    this.calm = 0.6;
    this.foot = 0;
    this.stamp = 0;
    this.left = SIGHT;
    this.look = 0;
    this.safe = 9;
    this.due = 0;
    this.led = 0;
    this.run = 0;
    this.runS = 0;
    this.runGap = 0;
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
    this.came = false;
    this.quit = 0;
    this.hasten = 0;
    this.legs = 0;
    this.flip = 0;
    this.over = 0;
    this.overs = 0;
    this.whip = 0;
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
      up: 0, yaw: 0, peak: 0, was: 0, by: 0, back: 1, cut: false, waits: null,
    };
    /* how long a hand has been on it, and how long since one was; what has
     * been paid for */
    /* the steps they are under, one bit each, and whether one has them */
    this.trod = 0;
    this.thrown = false;
    this.jolt = 0;
    this.hands = 0;
    this.idle = 0;
    this.rail = 1;
    this.first = true;
    this.down = false;
    this.rose = false;
    this.asked = false;
    this.moves = 0;
    this.made = false;
    this.downMs = 0;
    this.wet = false;
    this.wetS = 0;
    this.upS = 0;
    this.seatTow(t, 0);
  }

  seatTow(t, dt, steer = 0) {
    const B = this.brk;
    /* the rope can be swung a little along the wave: deeper, or wider */
    this.vz += (TOW_PACE * B.size.peel + steer * 3 - this.vz) * (1 - Math.exp(-3 * dt));
    this.z = Math.min(this.z + this.vz * dt, B.towZ + TOW_RUN);
    const S = B.point(this.S, this.k, this.u, this.z, t);
    this.x = S.x;
    this.y = S.y;
    this.vx = B.speed;
    this.vy = 0;
    this.nx = S.nx;
    this.ny = S.ny;
    this.nz = S.nz;
    this.point(0.5, 0, 0.86);
    this.ph = S.ph;
    if (this.rope) {
      /* on a big wave they look down it before they let go */
      const w = clamp((S.ph - TOW_FROM) / 1.2, 0, 1);
      this.aim(TOW_DOWN * w * w * (3 - 2 * w));
    }
    this.h = S.h;
    this.high = S.y / S.h;
    /* over the ground they go with the wave; over the water, which is what the
     * panel says, they are pulled up it as well */
    this.speed = Math.hypot(B.speed + S.q * S.tx * 0.2, this.vz);
    this.rel = Math.hypot(S.q, this.vz);
  }

  /*
   * THE WATER UNDER THE BOARD, at column u: the sea's own, but for the top of a
   * wall whose lip has not gone. The lip is there already, folded in a hand's
   * width, and two metres of board go over a hand's width as they go over a
   * kerb: from the wall to the crest is one straight piece to them. On the fold
   * itself the deck turned right over and back in a twentieth of a second.
   */
  under(out, u, z, t) {
    const B = this.brk;
    const S = B.point(out, this.k, u, z, t);
    if (u > C_ROOF && u < C_OVER && S.ph < WHOLE) {
      const a = B.point(this.S3, this.k, C_ROOF, z, t);
      const {
        x, y, nx, ny, nz,
      } = a;
      const b = B.point(this.S3, this.k, C_OVER, z, t);
      const f = (u - C_ROOF) / (C_OVER - C_ROOF);
      const dx = b.x - x;
      const dy = b.y - y;
      const l = Math.sqrt(dx * dx + dy * dy) || 1;
      /* As the lip goes it is let be what it is: all at once it was a hand's
       * width from where it had been, and a hand's width in one step of the
       * clock was a board leaving at a hundred and thirty */
      const g = clamp((WHOLE - S.ph) / WHOLE_IN, 0, 1);
      const real = [S.nx, S.ny, S.nz];
      S.x += (x + dx * f - S.x) * g;
      S.y += (y + dy * f - S.y) * g;
      S.tx += (dx / l - S.tx) * g;
      S.ty += (dy / l - S.ty) * g;
      const tl = Math.sqrt(S.tx * S.tx + S.ty * S.ty) || 1;
      S.tx /= tl;
      S.ty /= tl;
      /* along the crest it is as steep as it is at the two ends of it, and
       * across it as the piece between them is */
      const across = Math.sqrt(1 - ((nz + b.nz) / 2) ** 2);
      S.nz = (nz + b.nz) / 2;
      S.nx = (dy / l) * across;
      S.ny = (-dx / l) * across;
      /* and it comes in over a hand's width of either end */
      const w = Math.min(1, 6 * Math.min(f, 1 - f));
      const e = f < 0.5 ? [nx, ny] : [b.nx, b.ny];
      S.nx = e[0] + (S.nx - e[0]) * w;
      S.ny = e[1] + (S.ny - e[1]) * w;
      S.nx = real[0] + (S.nx - real[0]) * g;
      S.ny = real[1] + (S.ny - real[1]) * g;
      S.nz = real[2] + (S.nz - real[2]) * g;
      const n = Math.sqrt(S.nx * S.nx + S.ny * S.ny + S.nz * S.nz);
      S.nx /= n;
      S.ny /= n;
      S.nz /= n;
    }
    return S;
  }

  /* The column of it a place is nearest, from the last one. */
  place(x, y, z, t) {
    const B = this.brk;
    const over = this.u > C_ROOF - 1 && this.u < C_OVER + 1 && this.ph < WHOLE;
    if (over) {
      const a = B.point(this.S3, this.k, C_ROOF, z, t);
      const ax = a.x;
      const ay = a.y;
      const b = B.point(this.S3, this.k, C_OVER, z, t);
      const dx = b.x - ax;
      const dy = b.y - ay;
      const f = ((x - ax) * dx + (y - ay) * dy) / Math.max(1e-6, dx * dx + dy * dy);
      if (f > 0 && f < 1) {
        return C_ROOF + (C_OVER - C_ROOF) * f;
      }
      return f <= 0 ? Math.min(C_ROOF, B.nearest(this.k, x, y, z, t, C_ROOF - 0.5, 1, C_ROOF)) : Math.max(C_OVER, B.nearest(this.k, x, y, z, t, C_OVER + 0.5, C_OVER, C_BACK + 6));
    }
    return B.nearest(this.k, x, y, z, t, this.u, 1, C_BACK + 6);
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
      this.vx = this.brk.speed;
      this.wx = S.q * S.tx + this.fx * this.rope;
      this.wy = S.q * S.ty + this.fy * this.rope;
      this.wz = this.fz * this.rope - this.vz;
    } else {
      this.wx = 0;
      this.wy = 0;
      this.wz = Math.max(0, TOW_V - this.vz);
    }
    this.whip = WHIP_S;
    this.drop = {
      ph: this.ph, y0: this.y, h: this.h, v0: this.speed, low: this.y, steep: 0, rail: 0, round: 0, steps: 0, for: 0, done: false,
    };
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
    this.clock = t;
    const B = this.brk;
    if (this.state === 'tow') {
      this.seatTow(t, dt, st.steer);
      /* on a big wave the ski does not let go of anybody where it is still a
       * hill with a flat top: asked to there, it does as soon as it is not */
      this.asked = this.asked || st.drive > 0.4;
      if ((this.asked && (!this.rope || this.ph > TOW_SOONEST)) || this.ph > TOW_LAST) {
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
    let steer = clamp(st.steer, -1, 1);
    this.want = steer;
    const riding = this.state === 'ride';
    /* a foot stamped down on the board, front or back: what it does to the line
     * they are standing on is for settle() */
    const foot = st.stall > 0.6 ? -1 : (st.drive > 0.6 ? 1 : (st.stall < 0.3 && st.drive < 0.3 ? 0 : this.foot));
    this.stamp = foot === this.foot ? 0 : foot;
    this.foot = foot;
    const on = steer > 0.05 || steer < -0.05 || st.stall > 0.3 || st.pop;
    this.hands += on ? dt : 0;
    /* on Manual a foot on the tail is not a hand on the rail */
    this.idle = on && (this.mode === 'assist' || steer > 0.05 || steer < -0.05) ? 0 : this.idle + dt;
    /* and how much of the last few seconds there was one there, 0 to 1 */
    this.rail += ((steer > 0.05 || steer < -0.05 ? 1 : 0) - this.rail) * dt * 0.4;
    if (riding && this.mode === 'assist') {
      steer = this.help(steer, st, dt);
    } else if (riding) {
      steer = this.alone(steer, st, dt);
      /* and knees that give at the top, half as much as they are helped to in
       * Assisted: with none, a board on its way up was off the lip before
       * anybody could see it was there. Crouched for it, or back on the tail to
       * go over, they do not */
      this.legs = st.pop || this.loaded || st.stall > 0.5 ? 0 : this.hand.knees * clamp((this.high - 0.7 + (this.climb * 0.22) / Math.max(SMALL, this.h)) / 0.12, 0, 1);
    }
    /* (where the rail is being sent, for the body over it: nothing here reads it) */
    this.sent = steer;
    const over = steer * this.lean < 0 || steer * steer > this.lean * this.lean;
    this.lean += (steer - this.lean) * (1 - Math.exp(-(over ? LEAN_IN : LEAN_OUT) * dt));
    this.quit = clamp(st.stall, 0, 1);
    this.brake = this.quit;
    this.gas = clamp(st.drive, 0, 1);
    this.hasten = this.gas;
    if (riding && this.mode === 'assist') {
      /* the back foot lets up before the board is too slow to stay on the
       * wall, and the front one leans in when the barrel is shutting */
      this.brake *= clamp((this.ride - 1.2) * 2, 0, 1) * clamp((this.rel - this.least) / 2.5, 0, 1) * clamp((0.9 - this.high) / 0.2, 0, 1);
      /* out ahead of it, the weight comes back a little by itself: the wave is
       * worth surfing where it is breaking */
      if (this.gas < 0.3) {
        this.brake = Math.max(this.brake, 0.8 * clamp((-0.9 - this.ph) * 0.6, 0, 1) * clamp((this.rel - Math.min(11, this.least)) / 3, 0, 1) * clamp((this.ride - 3) / 3, 0, 1));
      }
      /* sooner where it crumbles, for the white water comes down on to them long
       * before a lip would have shut. Not with their weight back: they are
       * letting it come, and it does */
      const soon = 1.5 * clamp((0.6 - this.pit) / 0.25, 0, 1) * (1 - this.quit);
      this.gas = Math.max(this.gas, (0.2 + 0.6 * this.net) * clamp((this.ph - 1.05 + soon) / 0.7, 0, 1));
      /* and the last of the wave is left in front of it: past there it shuts
       * all at once, on whoever is still waiting for one more barrel */
      const last = clamp((this.z - this.brk.last) / 20, 0, 1) * clamp((this.ph + 0.9) / 0.6, 0, 1);
      this.gas = Math.max(this.gas, last);
      this.brake *= 1 - last;
      /* and so is the end of a barrel, while the net is all there: a barrel is
       * shorter than it looks from the back of it */
      const go = this.due * this.net;
      this.gas = Math.max(this.gas, go);
      this.brake *= 1 - go;
    } else if (riding && this.hand.foot) {
      /* A SLAB sucks the water up its face at ten metres a second and more, and
       * a key is all of the back foot: held through the turn at the foot of it,
       * for the second it takes a hand to see what it did, it took a board from
       * seventeen to four, and the wave took the board over the back with it.
       * So in that turn the foot lets up while there is still way on. On the
       * wall it is all their own: that is how anybody gets into the barrel. */
      const low = clamp(this.lean * 2.5, 0, 1) * clamp((0.35 - this.high) / 0.2, 0, 1);
      const deep = this.tube > 0 ? clamp((this.ph - 0.75) / 0.35, 0, 1) : 0;
      this.brake *= 1 - Math.max(low, deep) * (1 - clamp((this.rel - this.hand.foot) / 3, 0, 1));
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
    if (!st.pop || this.thrown) {
      this.ready = !this.thrown;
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
      /* the helping hand has let go for them, and it is not worth what doing
       * it themselves would have been */
      this.gripS *= this.gripped ? 0.5 : 1;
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
    if (this.whip > 0) {
      const a = Math.min(dt, this.whip) / WHIP_S;
      this.vx += this.wx * a;
      this.vy += this.wy * a;
      this.vz += this.wz * a;
      this.whip -= dt;
    }
    let S = this.under(this.S, this.u, this.z, t);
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
    const blow = this.tube > 0 ? BLOWN * clamp((S.ph - 0.4) / 0.6, 0, 1) : 0;
    const kd = DRAG * this.glide * (1 - (DRIVE + blow) * drive) + STALL * stall + S.foam * 0.006;
    const hold = along * (kd * al + DRAG_SLOW * this.glide + STALL_SLOW * stall);
    const bite = 1 + (SLIDE_GRIP - 1) * this.slide;
    const rail = clamp(across * RAIL_K * bite, -RAIL * bite, RAIL * bite);
    const give = al > 6 ? (CARVE * (1 - this.slide) * (1 - this.quit) * rail * across) / al : 0;
    const push = give - hold;
    this.vx += (fx * push - bx * rail) * dt;
    this.vy += (fy * push - by * rail - G) * dt;
    this.vz += (fz * push - bz * rail) * dt;
    const tippy = this.mode === 'assist' ? 0.5 * TIPPY * (1 - this.net) : this.hand.push;
    if (this.tube > 0 && tippy > 0) {
      /* Too deep and the foam has the tail and holds it; too far out and there
       * is nothing but clean wall to run on. So it does not keep anybody who is
       * not looking: left to its own it was as steady as a bath, and hands on a
       * beat sat in one for fourteen seconds on the biggest waves there are.
       * Weight forward is what gets the tail out of it, so the way out is a
       * key somebody can hold and feel working: with the foam pulling as hard
       * whatever they did, five seconds of doing as they were told got nobody
       * a metre nearer the light. */
      const deep = clamp(0.95 - S.ph, -0.6, 0.6);
      this.vz += tippy * deep * (deep < 0 ? 1 - LET_GO * drive : 1) * dt;
    }
    const sheds = this.tube > 0 && ny < -0.05 && B.spot.sheds ? B.spot.sheds[B.size.id] : 0;
    if (sheds) {
      /* The wall of this one's barrel leans out over whoever is high in it, and
       * there is nothing up there to hold a board. They sat under the lip for
       * two seconds at a time all the same, and stood through the roof of it:
       * the further it leans the harder they come down it, to where it does. */
      const down = sheds * (-0.05 - ny);
      this.vx -= S.tx * down * dt;
      this.vy -= S.ty * down * dt;
    }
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
    this.u = this.place(this.x, this.y, this.z, t + dt);
    if (this.u > C_ROOF && this.u < C_OVER && S.ph < 0.2 && S.ph >= WHOLE) {
      /* The lip before it goes is the top of the wall, folded in a hand's
       * width, and the slope of a fold is any slope at all: a board coming
       * back down over it stood there on nothing until it went over with it.
       * It is a lip to stand on once there is room to. */
      const a = B.point(this.S2, this.k, C_ROOF, this.z, t + dt);
      const ax = a.x;
      const ay = a.y;
      const b = B.point(this.S2, this.k, C_OVER, this.z, t + dt);
      if ((b.x - ax) ** 2 + (b.y - ay) ** 2 < FOLD * FOLD) {
        this.u = this.climb > 0 && !(this.legs > 0.3) ? C_OVER : C_ROOF;
        if (this.u === C_OVER && this.vy > 2.5) {
          /* going up that fast they are off the top of it from where they are,
           * and are not set down on the far side of it first */
          this.takeOff(this.S);
          return;
        }
      }
    }
    S = this.under(this.S, this.u, this.z, t + dt);
    const was = this.under(this.S2, this.u, this.z, t);
    const sx = (S.x - was.x) / dt;
    const sy = (S.y - was.y) / dt;
    const off = (this.x - S.x) * S.nx + (this.y - S.y) * S.ny;
    const away = (this.vx - sx) * S.nx + (this.vy - sy) * S.ny + this.vz * S.nz;
    this.away = away;
    const lipward = this.u > C_ROOF - 1 && S.ph > -1.2;
    if (S.ny < HANGS && this.tube === 0 && S.ph < 0.1 && this.u < C_OVER) {
      /* Nobody hangs from the ceiling. Under the edge of a lip that has not gone
       * yet, or of a stair, there is nothing to hold a board up and it comes
       * away: it used to ride along underneath, upside down, and turn right
       * over in one picture when the water let go of it */
      this.x = S.x + S.nx * 0.04;
      this.y = S.y + S.ny * 0.04;
      const out = Math.max(0, 0.8 - away);
      this.vx += S.nx * out;
      this.vy += S.ny * out;
      this.takeOff(S);
      this.thrown = Boolean(B.spot.step) && this.high < 0.6;
      return;
    }
    /* assist: knees that keep it on the water through a turn off the top */
    const legs = spring === 0 ? this.legs : 0;
    if (legs > 0 && S.ph < 1 && this.climb > 0) {
      let k = this.climb * (1 - Math.exp((-45 / Math.min(10, S.h)) * legs * dt));
      if (legs > 0.3 && S.ph < -0.2 && this.u < C_ROOF + 1) {
        /* and never quicker than there is wall left to stop in: a hand a
         * quarter of a second late on the key went over the back of a small
         * wave with the help all on, three seconds after the rope */
        const top = B.point(this.S2, this.k, C_ROOF - 1, this.z, t + dt).y;
        k = Math.max(k, (this.climb - Math.max(0.3, (top - S.y) * STOP)) * legs);
      }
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
      /* down a stair, off the foot of one step and on to the next, is the same
       * fall whichever of the two ways it began */
      if (B.spot.step && spring <= 0 && this.climb < -1) {
        this.thrown = true;
      }
      return;
    }
    if (B.spot.step && this.stair(S)) {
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

  /*
   * THE STAIR. Where the wave has a step in its face the water drops away
   * under a board that comes down on to it: it is thrown out over the edge and
   * comes down below, on a face as steep as the one it left. The step is the
   * one that is drawn (stepAt, stepOut in ../maps/surf/wave.js). Ridden as so
   * much more hill it was a shelf, and they stood on it.
   */
  stair(S) {
    const W = this.brk.spot.step;
    const out = stepOut(W, S.ph) * S.h;
    const high = S.y / S.h;
    const down = (this.vx - this.brk.speed) * S.tx + this.vy * S.ty;
    for (let n = 0; n < W.n; n += 1) {
      /* a column of the wave above its edge, where it begins to level out */
      const at = stepAt(W, n, S.ph) + 0.09;
      const bit = 1 << n;
      if (high > at + 0.1) {
        this.trod &= ~bit;
      } else if (high < at && !(this.trod & bit)) {
        this.trod |= bit;
        if (out > 0.4 && down < -0.4 && high > at - 0.15 && this.tube === 0) {
          this.takeOff(S);
          this.thrown = true;
          this.vx = this.brk.speed + clamp(this.vx - this.brk.speed, 0, 0.5) + out / STEP_AIR;
          this.vy = Math.max(-1, 0.3 * this.vy) + 0.9 + 0.35 * out;
          this.jolt = 1.5 + 0.5 * out - 0.35 * down;
          this.event = 'step';
          if (this.drop && !this.drop.done) {
            this.drop.steps += 1;
          }
          return true;
        }
      }
    }
    return false;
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
    this.counted();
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
    /* and off the very top of it further out, while the net is all there */
    const top = this.mode === 'assist' && this.u > C_TIP ? 2 * this.net : 0;
    const need = this.brk.speed + 0.8 + top + 0.16 * Math.max(0, this.vy);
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
    /* off a step it is all they can do to stay over the board */
    const w = this.lean * SPIN * dt * (this.thrown ? 0.12 : 1);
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
    const still = tip ? 0 : 1 - Math.min(1, this.thrown ? 0 : Math.abs(this.lean) * 2.5);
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
    const mine = this.quit > 0.5 && !this.gripped && this.airMs > 90 && !this.thrown;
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
    let S = B.point(this.S, this.k, this.u, this.z, t);
    if ((S.x - this.x) ** 2 + (S.y - this.y) ** 2 > best + 0.01) {
      /* It looks along the wave from where it is told to begin, and from inside
       * the top of a wall the way it looked was down the back of it: they were
       * put four metres from where they came down. */
      this.u = at;
      S = B.point(this.S, this.k, at, this.z, t);
    }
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
    const easy = this.mode === 'assist';
    /* thrown off a step the body has done nothing but come down over it */
    const off = this.thrown;
    this.thrown = false;
    /* how much of the help with it there is: half of it is always there */
    const soft = easy ? 0.5 + 0.5 * this.net : 0;
    if (this.airMs > 220 && this.hit > this.hand.land + (LAND_HELPED - this.hand.land) * soft) {
      this.wipe('hard');
      return;
    }
    if (wrong > 0.9 + 0.6 * soft) {
      this.wipe('over');
      return;
    }
    if (this.gripped && this.airMs > 420 && !easy) {
      this.wipe('grab');
      return;
    }
    const back = !off && go < (easy ? -0.2 : -0.6);
    if (!off && this.airMs > 260 && r > 5 && !back && go < 0.3 - 0.2 * soft) {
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
    } else if ((easy || off) && go < 0.85) {
      /* helped round to the way it is going */
      this.point(this.fx * 0.4 + (rx / r) * 0.6, this.fy * 0.4 + (ry / r) * 0.6, this.fz * 0.4 + (rz / r) * 0.6);
    }
    /* off a step they stay down where they touch: a board that skipped off
     * the edge it had just come down over was across the hill a moment later,
     * and that was the ride over a second after the rope, nothing done wrong */
    const stop = off ? into : this.hit;
    this.vx += S.nx * stop;
    this.vy += S.ny * stop;
    this.vz += S.nz * stop;
    this.state = 'ride';
    this.event = this.airMs > 180 ? 'land' : this.event;
    const up = this.airTop - this.airFrom.y;
    if (this.airMs > 480 && this.u < C_TIP && !off) {
      const turns = Math.round(Math.abs(this.spun) / Math.PI);
      const s = this.airMs / 1000;
      const spin = turns >= 2 ? `Air ${turns * 180}` : (turns === 1 ? 'Air reverse' : 'Air');
      const flips = this.overs;
      const name = flips ? `${flips > 1 ? 'Double backflip' : 'Backflip'}${turns >= 2 ? ` ${turns * 180}` : ''}` : spin;
      /* set down along the way it is going, on the slope, and not dropped */
      this.neat = this.hit < 7 && Math.abs(go) > 0.93 && wrong < 0.35;
      const held = this.gripS > 0.18 ? this.gripS : 0;
      /*
       * AN AIR IS WORTH HOW HIGH IT WENT AND WHERE IT LEFT FROM. Off the lip
       * as it goes over is the place, and a second out on the shoulder is a
       * hop, however long it lasts. It was paid by the clock, and a beat of
       * two keys with the eyes shut was nine points a wave.
       */
      const from = this.airFrom;
      const lip = Math.exp(-(((from.ph + 0.45) / 0.6) ** 2)) * clamp((from.high - 0.45) / 0.35, 0, 1);
      const tall = clamp((up - 0.5) / 2.4, 0, 1.2);
      /* and one the helping hand had to turn round at the water is not one
       * that was put down */
      const down = clamp(0.5 + (Math.abs(go) - 0.45) * 1.25, 0.5, 1);
      const did = 0.2 * Math.min(4, turns) + 0.55 * flips + (held ? 0.15 + 0.35 * Math.min(1.4, held) : 0) + (this.neat ? 0.2 : 0);
      this.score('air', held ? `${name}, ${this.grab.toLowerCase()}` : name, down * (0.12 + 0.88 * lip) * (0.35 + 0.65 * tall) * (0.7 + did));
      Object.assign(this.tricks[this.tricks.length - 1], {
        spins: turns, held, grab: held ? this.grab : '', flips, neat: this.neat,
      });
    }
    this.turn.yaw = 0;
    this.turn.peak = 0;
    this.turn.by = 0;
  }

  /*
   * MANUAL. The rail is the rider's, but for two things a wave does.
   *
   * A board nobody is on the rail of has only its fins to hold it on a wall,
   * and they do not: it runs flat, down the hill, and is out in front of the
   * wave with no speed when the lip comes. Without that, hands off was four
   * points a wave for standing still, which was more than somebody learning.
   *
   * And down the first face is down, and not round. With the lip close behind,
   * the water coming up the wall straightens a board that has turned past the
   * way down it: held, the key goes to the foot of the wall and along it, until
   * they have turned up it once. It used to turn on round, into the white
   * water, in two to seven seconds, on every wave there is, which was what the
   * first card says to press. It is seconds to read the next card in and not a
   * way to surf: held on and on it does let them round, and once they have
   * made the turn at the bottom the rail is all their own.
   */
  alone(steer, st, dt) {
    this.held = steer < -0.3 ? this.held + dt : 0;
    this.first = this.first && !(steer > 0.3 && this.high < 0.5) && this.ride < HELD + 3;
    if (this.first && steer < -0.05) {
      const down = -0.1 - 1.2 * clamp((this.high - 0.12) / 0.3, 0, 1);
      const firm = 1 - clamp((this.held - HELD) / 1.5, 0, 1);
      return Math.max(steer, steer + (this.nose(down) - steer) * firm);
    }
    this.down = this.down || this.high < 0.45 || this.ride > 3;
    if (!this.down && steer > 0.05) {
      /* nor up, before they have been down: that was over the back of it and
       * the end of the wave a second after they let go of the rope */
      return Math.min(steer, this.trim(0.3, 0));
    }
    /* A key is the whole rail or none of it, and a hand is a quarter of a
     * second behind what it sees: going up faster than that leaves room to
     * stop in, some of the turn is given back. Crouched to go off the top,
     * none of it is, nor at the end of the wave, where over the back of it is
     * where they are going. */
    if (steer > 0.05 && !st.pop && !this.loaded && this.tube === 0 && this.z < this.brk.zOut - 24) {
      const over = clamp((this.high + (Math.max(0, this.climb) * SEES) / Math.max(SMALL, this.h) - 0.75) / 0.2, 0, 1);
      steer = Math.min(steer, steer + (this.trim(0.7, 0) - steer) * over * this.hand.turn);
    }
    if (!st.pop && !this.loaded && this.z < this.brk.zOut - 24) {
      /* On a slab all of that is over in half a second, in the barrel as well
       * as out of it, and half of a hand's keys come after they were wanted:
       * so there the knees see the roof coming, for as long as there is
       * somebody at the rail: a second after the last key they do not. */
      if (this.hand.save) {
        const over = clamp((this.high + (Math.max(0, this.climb) * SEES) / Math.max(SMALL, this.h) - 0.75) / 0.2, 0, 1);
        steer = Math.min(steer, steer + (this.trim(0.5, 0) - steer) * over * this.hand.save * (1 - clamp((this.idle - 0.4) / 0.4, 0, 1)));
      }
      /* and the first turn at the foot of one is along it and up, never
       * straight up, which stopped them dead under it. Once they have been up
       * the wall again the rail is all their own. */
      this.rose = this.rose || (!this.first && this.down && this.high > 0.4 && this.climb > 0);
      if (this.hand.tip && !this.rose && steer > 0.05) {
        steer = Math.min(steer, Math.max(0, this.nose(this.hand.tip)));
      }
    }
    /* And with the lip on its way the same key is down and not round: out on the
     * open wall it goes on into a cutback, and here a cutback is back under
     * what is about to fall on them. Held on and on it does let them. */
    if (steer < -0.05 && this.tube === 0) {
      const near = clamp((this.ph + 1.05) / 0.35, 0, 1) * (1 - clamp((this.held - this.hand.under) / 0.4, 0, 1));
      steer = Math.max(steer, steer + (this.nose(-1.2) - steer) * near);
    }
    const flat = clamp((this.idle - FLAT_AT) / FLAT_IN, 0, 1);
    if (flat > 0) {
      return flat * 0.6 * this.nose(-1.35);
    }
    /* Until then, and between one touch and the next, the fins hold the line
     * they were left on. The water goes up a wall at ten metres a second and
     * took a board with it over the top in the time it takes to change keys */
    const loose = 1 - clamp((steer < 0 ? -steer : steer) / 0.06, 0, 1);
    if (loose <= 0) {
      return steer;
    }
    const hold = this.trim(this.high, 0);
    return this.climb > 0 && this.tube === 0 ? steer + loose * Math.min(0, hold) : steer + loose * (this.down && this.ride > 2 ? this.hand.hold * (this.tube > 0 ? IN_TUBE : 1) * hold : 0);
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
    /* Round till they are looking at it, and from there the hand brings them
     * back out along the wall: with the key still down it went on into the
     * white water, and nobody ever had a cutback on Assisted that they rode
     * away from. The next is another press. */
    const been = this.round;
    this.round = this.held > 0 && this.tube === 0 && (this.round ? this.ph < -1.4 && this.fz > -0.3 : this.held > 0.6 && this.ph < -2.2 && !this.came);
    this.came = this.held > 0 && (this.came || (been && !this.round));
    const late = clamp((this.ph + 0.25) * 0.5, -0.5, 0.7);
    const line = this.trim(this.tube > 0 ? 0.34 : 0.42 + 0.16 * late, 0);
    let out = line;
    if (this.round) {
      out = -1;
    } else if (this.came) {
      out = line;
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
    /* Up before they have been down at all is a board hung under the lip, with
     * the water going up as fast as it does, and over the falls in four
     * seconds: on a big wave the hand takes them to the bottom first */
    this.down = this.down || this.high < 0.4 || this.ride > 4;
    if (!this.down && this.rope && (steer > 0.05 || st.pop)) {
      out += (this.trim(0.05, 0) - out) * this.net;
    }
    /* how high it may go: less of the wall once the lip is on its way */
    const top = this.ph > -0.7 ? clamp(0.76 - (this.ph + 0.7) * 0.24, 0.5, 0.76) : 0.76;
    /* and how far ahead of itself: knees take the way off a board in so many
     * metres, and there are not many on a small wave */
    const soon = 0.22 / Math.max(10, this.h);
    /* a crouch is asking to go off the top, and is let: but not up into a lip
     * that is on its way down */
    const jump = st.pop && (this.ph < 0.15 || this.net < 0.5);
    let near = jump || (st.stall > 0.5 && steer > 0.5 && this.ph < -0.9 && this.ride > 2.5) ? 0 : clamp((this.high - top + this.climb * soon) / 0.1, 0, 1);
    if (this.ph > -0.3) {
      /* under the lip a height says little, since the wall leans out over
       * itself: how far round it the board has got is what matters */
      near = Math.max(near, clamp((this.u - (C_ROOF - 13) + this.climb * 0.55) / 5, 0, 1));
    }
    /* and the nose sooner than the knees, for it takes longer to come round */
    const nose = jump ? 0 : Math.max(near, clamp((this.high - top + (this.climb * NOSE_S) / this.h) / 0.15, 0, 1));
    if (nose > 0) {
      out += (Math.min(out, this.trim(0.35, -0.3)) - out) * nose;
    }
    /* THE NET, THINNED, for somebody who has had a few heats: it is a little
     * slow to turn them back from the top, and a board nobody is on the rail
     * of begins to sink off its line, which in the end is out of the wave */
    if (this.net < 1) {
      const less = 1 - this.net;
      near *= 1 - 0.35 * less;
      const flat = less * 0.5 * clamp((this.idle - FLAT_HELPED) / 2, 0, 1);
      if (flat > 0) {
        out += (this.nose(-1.35) - out) * flat;
      }
    }
    this.legs = near;
    return clamp(out, -1, 1);
  }

  /*
   * HOW MUCH BARREL IS LEFT, down the line from here, m, and how late it is to
   * be where they are in it, 0 to 1 (`due`): coming out from further back takes
   * more of it, and on a big wave a great deal more. For the helping hand, and
   * for the page to say it by.
   */
  seeOut() {
    const B = this.brk;
    const open = (far) => this.z + far < B.last + 14 && B.lineAt(this.k, this.z + far)[2] > 0.55;
    let d = LOOK;
    let from = 0;
    /* and with one about to open in front of them it is that one: the hand that
     * leads people out of a barrel was running them past the start of it */
    if (this.tube === 0) {
      while (d < AHEAD && !open(d)) d += LOOK;
      if (d >= AHEAD) d = LOOK;
      else from = d;
    }
    while (d < SIGHT && open(d)) d += LOOK;
    this.left = d;
    /* the furthest back in it they can be and still see the light */
    const { peel } = B.size;
    const phase = B.fall * peel;
    const out = WAY_OUT / (WAY_FAST - Math.min(1.16, 1 / (peel * B.lineAt(this.k, this.z + Math.min(d, 40) / 2)[3])));
    this.safe = 0.1 + (d / phase - WAY_GO) / out;
    const need = phase * (WAY_GO + out * Math.max(0, this.ph - 0.1));
    this.due = from > 0 ? 0 : this.tube > 0 || this.ph > 0.2 ? clamp((1.15 * need - d) / (0.3 * need), 0, 1) : 0;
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
      this.deepS += SURF_STEP * this.inside(ph);
      this.led += SURF_STEP * (this.mode === 'assist' && this.due > 0.4 ? 1 - this.hasten : 0);
      this.deep = Math.max(this.deep, ph);
    } else if (this.tube > 0 && riding && this.rope && ph > 0.35 && !inFront && this.u >= C_FACE - 6 && this.u < C_ROOF) {
      /* The section went soft over them: they are behind the lip yet and have
       * come out of nothing. It counts when they do. Counted at once, a hand
       * asleep on one key on the biggest waves was paid for a barrel half a
       * second before the white water had it. */
      this.deep = Math.max(this.deep, ph);
    } else if (this.tube > 0 && riding) {
      if (this.tube > 0.45 && this.hands > 0.15) {
        /* out of the end of it, in front of the lip and going: that is the
         * last of the mark. One that went soft over them is what it was */
        const out = inFront || ph <= 0.35 ? 1 + TUBE_OUT * clamp((this.rel - 6) / 5, 0, 1) : 1.1;
        this.score('tube', this.tube > 2.4 ? 'Deep barrel' : 'Barrel', this.tubeWorth() * out, this.tube);
        this.tricks[this.tricks.length - 1].clean = out > 1.3;
        this.event = 'spat';
      }
      this.tube = 0;
      this.deep = 0;
      this.deepS = 0;
      this.led = 0;
      this.calm = 0.6;
    }
    if (!riding) {
      if (this.y < -3) {
        this.wipe('hard');
      }
      return;
    }
    this.look -= 1;
    if (this.look <= 0) {
      this.look = 24;
      this.seeOut();
    }
    this.chase(T, inFront);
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

  /*
   * THE RUN. A wave that crumbles has no barrel to be in, and what is ridden
   * there is the white water: close in front of it, with all the speed there
   * is, for as long as it is dared. It is paid when they are clear of it. A
   * board trimmed out on the shoulder is not running from anything.
   */
  chase(T, inFront) {
    const { ph } = T;
    const near = T.pit > 0.5 || this.tube > 0 ? 0 : (ph < 0.6 ? clamp((ph + 0.02) / 0.35, 0, 1) : (inFront ? clamp((11 - this.x + T.x) / 6, 0, 1) : 1));
    const fast = clamp((this.rel - 0.8 * this.brk.speed) / (0.25 * this.brk.speed), 0, 1);
    if (near * fast > 0.25) {
      this.run += SURF_STEP;
      /* with their weight forward: one the helping hand is keeping them ahead
       * in is not one they are running, and one held back in, with the hand
       * doing all of it, was worth more than surfing it (holding the brake down
       * from end to end was a five and a half). In Manual the board holds its
       * own line with every key up, and that is a rest and not a run: a clock
       * that let go for a second and a half in every three was paid for them */
      const mine = this.mode === 'assist' ? (0.25 + 0.75 * this.hasten) * (1 - Math.min(1, this.quit))
        : 1 - 0.75 * clamp((this.idle - 0.4) / 0.4, 0, 1) * (1 - clamp(8 * Math.max(this.hasten, this.quit), 0, 1));
      this.runS += near * fast * mine * this.settle(ph, -0.1, 0.65) * SURF_STEP;
      this.runGap = 0;
    } else if (this.run > 0) {
      this.runGap += SURF_STEP;
      if (this.runGap > 0.5) {
        this.ran();
      }
    }
  }

  ran() {
    if (this.run > 1.2 && this.hands > 0.15) {
      this.score('run', this.run > 4 ? 'Long run' : 'White water run', this.runWorth(), this.run);
      this.event = this.event || 'ran';
    }
    this.run = 0;
    this.runS = 0;
    this.runGap = 0;
  }

  /* What it is worth so far. */
  runWorth() {
    const s = this.runS;
    return (RUN * Math.min(s, RUN_KNEE) * Math.sqrt(Math.min(1, s / RUN_KNEE)) + RUN_ON * Math.max(0, s - RUN_KNEE)) * (this.panel.run || 1);
  }

  wipe(why) {
    this.counted();
    const was = this.state;
    this.state = 'down';
    this.why = why;
    this.event = 'wipe';
    this.downMs = 0;
    this.tubeLost = this.tube;
    this.tube = 0;
    this.deepS = 0;
    this.led = 0;
    this.wet = false;
    this.wetS = 0;
    this.upS = 0;
    this.sea = this.y;
    /* and what happens then is up to the water: see ./surffall.js */
    this.fall = this.fall || new Fall();
    this.fall.start(this, this.brk, this.clock);
  }

  /* A wave ridden to its end. `clean` says it was ridden out and not lost. */
  finish(t, clean) {
    if (this.state === 'out') {
      return;
    }
    this.counted();
    this.ran();
    this.state = 'out';
    this.clean = clean;
    /* Carried there is not ridden there: it takes one move that counted, or a
     * hand on the rail most of the way. */
    const did = Math.min(PARTS, this.moves + (this.hands > 0.4 * this.ride ? 1 : 0));
    this.made = clean && this.z > this.brk.zOut - 70 && did > 0;
    /* Being carried there is worth a little all the same: somebody who held on
     * for half a minute, the length of a wave three storeys high, was told
     * nought. It is still the least a wave can be worth. */
    if (this.made || (clean && this.z > this.brk.zOut - 70)) {
      this.score('made', 'All the way', Math.max(0.5, 0.2 * did));
    }
    this.event = 'out';
    this.downMs = 0;
  }

  /* Turned a little, `a` in all about (x, y, z), nose and deck together. */
  roll(x, y, z, a) {
    const l = Math.sqrt(x * x + y * y + z * z);
    if (l < 1e-6 || a === 0) {
      return;
    }
    x /= l;
    y /= l;
    z /= l;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const {
      fx, fy, fz, nx, ny, nz,
    } = this;
    const f = (x * fx + y * fy + z * fz) * (1 - c);
    this.fx = fx * c + (y * fz - z * fy) * s + x * f;
    this.fy = fy * c + (z * fx - x * fz) * s + y * f;
    this.fz = fz * c + (x * fy - y * fx) * s + z * f;
    const n = (x * nx + y * ny + z * nz) * (1 - c);
    this.nx = nx * c + (y * nz - z * ny) * s + x * n;
    this.ny = ny * c + (z * nx - x * nz) * s + y * n;
    this.nz = nz * c + (x * ny - y * nx) * s + z * n;
  }

  /* Drawn round till (a, b, c), which is part of them, points at the sky. */
  toSky(a, b, c, rate, dt) {
    const off = Math.acos(clamp(b, -1, 1));
    this.roll(-c, 0, a, off * (1 - Math.exp(-rate * dt)));
  }

  /* The deck turned till it faces (x, y), across the wave. */
  toward(x, y, rate, dt) {
    const { nx, ny, nz } = this;
    const [a, b, c] = [-nz * y, nz * x, nx * y - ny * x];
    const l = Math.hypot(a, b, c);
    if (l > 1e-4) {
      this.roll(a / l, b / l, c / l, Math.atan2(l, nx * x + ny * y) * (1 - Math.exp(-rate * dt)));
    }
  }

  /* The water where they are, `up` over them, asked for one step in four: it
   * is as many sums as all the rest of a fall and it is no further on in one. */
  sea2(up, t) {
    const n = Math.round(this.downMs / (1000 * SURF_STEP));
    if (n % 4 === 1) {
      const d = this.brk.depth(this.x, this.y + up, this.z, t);
      const { pool } = this;
      const was = pool.wet ? pool.top : pool.under;
      pool.wet = d.wet;
      pool.top = d.top;
      pool.under = d.under;
      /* how fast the top of it is going up under them, m/s, which way it faces
       * and how white it is. A lip come down over them is not water going up. */
      const rise = ((d.wet ? d.top : d.under) - was) / (4 * SURF_STEP);
      pool.rise = n > 4 && Math.abs(rise) < 22 ? rise : 0;
      const P = this.brk.point(this.bed || (this.bed = {}), d.k, d.wet ? d.u : d.v, this.z, t);
      pool.nx = P.nx;
      pool.ny = P.ny;
      pool.white = P.foam * clamp((P.ph - 0.4) / 0.5, 0, 1);
    }
    return this.pool;
  }

  /* After it: into the water and up again, or a glide to a stop. */
  tumble(dt, t) {
    this.downMs += dt * 1000;
    if (this.state === 'down') {
      this.fallen(dt, t);
    } else {
      this.glide1(dt, t);
    }
    this.speed = Math.sqrt(this.vx * this.vx + this.vz * this.vz);
  }

  /*
   * A FALL (./surffall.js): the surfer is a body in the water of the wave, and
   * so is the board, on its leash. What is kept here is where that has them:
   * the deck they would be standing on, and which way their chest and their
   * head are, which is what is drawn (`gone` in ../maps/surf/surfer.js).
   */
  fallen(dt, t) {
    const { fall } = this;
    fall.step(dt, t);
    const b = fall.body;
    const { R } = b;
    this.fx = R[0];
    this.fy = R[3];
    this.fz = R[6];
    this.nx = R[1];
    this.ny = R[4];
    this.nz = R[7];
    this.x = b.x - this.nx * WAIST;
    this.y = b.y - this.ny * WAIST;
    this.z = b.z - this.nz * WAIST;
    const ox = R[0] * b.wx + R[1] * b.wy + R[2] * b.wz;
    const oy = R[3] * b.wx + R[4] * b.wy + R[5] * b.wz;
    const oz = R[6] * b.wx + R[7] * b.wy + R[8] * b.wz;
    this.vx = b.vx - (oy * this.nz - oz * this.ny) * WAIST;
    this.vy = b.vy - (oz * this.nx - ox * this.nz) * WAIST;
    this.vz = b.vz - (ox * this.ny - oy * this.nx) * WAIST;
    this.sea = b.sea.top;
    if (!this.wet && fall.wetFrom >= 0) {
      this.wet = true;
      this.event = 'splash';
    }
    if (this.wet) {
      this.wetS += dt;
      this.upS += this.wetS > 0.3 && fall.headUp() > 0 ? dt : 0;
    }
  }

  /* Off the back of it, or off the end: down on to whatever water is under
   * them, and to a stop on it. White water that has got over them is come up
   * through, and not sprung to the top of. But a wave that goes by under them
   * without breaking takes them up it and lets them down behind it, board to
   * the water: held to the same five metres a second, it went through them,
   * three metres of it over their heads, and left them seven up in the air. */
  glide1(dt, t) {
    const k = 1 - Math.exp(-0.9 * dt);
    this.vx -= this.vx * k;
    this.vz -= this.vz * k;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const d = this.sea2(0.5, t);
    const off = (d.wet ? d.top : d.under) - this.y;
    const clean = d.white < 0.5 && off < 1.5;
    if (off < -0.06) {
      /* (off the top of one their knees take up what it threw them with) */
      if (this.kept) {
        this.vy = Math.min(this.vy, 2);
      }
      this.vy = Math.max(this.vy - G * dt, off / dt);
    } else if (clean) {
      this.vy += (d.rise + off * 9 - this.vy) * (1 - Math.exp(-30 * dt));
    } else {
      this.vy += (Math.min(5, off * 9) - this.vy) * (1 - Math.exp(-14 * dt));
    }
    this.kept = clean && off >= -0.06;
    this.y += this.vy * dt;
    /* laid to it while they are on it, and not all of the way: they have knees */
    if (clean && off > -0.4 && d.ny > 0.2) {
      const l = Math.hypot(0.75 * d.nx, d.ny);
      this.toward((0.75 * d.nx) / l, d.ny / l, 6, dt);
    } else {
      this.toSky(this.nx, this.ny, this.nz, 3.5, dt);
    }
  }

  /* ---- what is worth something ---- */

  /*
   * HOW STILL A LINE they are standing on, 0 to 1, in a barrel or in front of
   * the white water. A board being thrown up and down the wall is not
   * standing on one, nor is somebody with their weight on the wrong foot: back
   * when it is over them already (`hi`), forward when they are nearly out of
   * it (`lo`). It goes at once and is a second coming back. Hands on a fixed
   * beat, held in there by the net, had ten seconds of barrel and a nine
   * without ever looking: what they cannot do is leave it alone, or know which
   * foot it wants. A foot put down is as good as it was needed: back while the
   * middle of it is still to come, forward once it is past, or as soon as it is
   * time to be out (`go`, 0 to 1). Without that, somebody who was told to get
   * out and did, from no further back than the lip, had the wrong foot down
   * for the whole of it: three seconds of barrel at the slab were worth a tenth
   * of a point, and half a second more was worth five.
   */
  settle(ph, lo, hi, go = 0) {
    const lean = this.lean < 0 ? -this.lean : this.lean;
    const want = this.want < 0 ? -this.want : this.want;
    if (this.stamp) {
      const wrong = clamp(0.5 - (this.stamp * (ph - (lo + hi) / 2)) / 0.4, 0, 1) * (this.stamp > 0 ? 1 - go : 1);
      this.calm *= 1 - wrong * (1 - (this.mode === 'assist' ? STAMP : STAMP_HAND));
      this.stamp = 0;
    }
    const wrong = Math.max(this.quit * clamp((ph - hi) / 0.2, 0, 1), this.hasten * (1 - go) * clamp((lo - ph) / 0.2, 0, 1));
    /* with the stick held over, or nobody on it for five seconds, the helping
     * hand is doing the standing. There is none in Manual, but there are fins,
     * and a second and more with no key down and no foot is theirs: a clock
     * that let go for three seconds in four had nines out of the giants, and
     * one that leant on the front foot and tapped the rail for a seventh of a
     * second now and then had eights on the slabs */
    const held = this.mode === 'assist' ? Math.max(clamp((want - 0.5) / 0.2, 0, 1), clamp(this.idle - 5, 0, 1))
      : Math.max(clamp((0.2 - this.rail) / 0.08, 0, 1), clamp((this.idle - 1.1) / 0.6, 0, 1) * (1 - clamp(8 * Math.max(this.hasten, this.quit), 0, 1)));
    /* a rail tapped on a key is over further than a thumb would have it, and
     * in Manual that is how a line is held */
    const off = Math.max(wrong, held, clamp((lean - (this.mode === 'assist' ? 0.3 : 0.5)) / 0.3, 0, 1));
    this.calm += off > 0 ? -this.calm * off * 14 * SURF_STEP : (1 - this.calm) * SURF_STEP;
    return this.calm;
  }

  /* What a moment in the barrel counts for, 0 to 1: how far back in it they
   * are, and how still. Just under the lip is a cover up and not a barrel. */
  inside(ph) {
    const w = clamp((ph - 0.45) / 0.8, 0, 1);
    return (0.15 + 0.85 * w * w * (3 - 2 * w)) * this.settle(ph, 0.75, 1.15, clamp(this.due / 0.4, 0, 1));
  }

  /*
   * What the barrel they are in is worth so far, for a mark that ticks up as
   * they stand there: ten seconds of it, deep, is a nine on its own, and what
   * coming out adds is the rest. It stopped at five seconds, so twenty was
   * worth what five was and less than hopping. One the helping hand had to
   * lead them out of (`led`, how long it did, s) is worth less than half: a
   * beat of taps on the brake with the eyes shut was seven points a wave.
   *
   * Nobody knows how much of the way out will be the hand's until they are out,
   * and a mark that goes down in the middle of a barrel is nothing anybody did
   * wrong: so with help the one that ticks up (`sure`) is what they have
   * whatever happens, and coming out of it by themselves is the jump.
   */
  tubeWorth(sure = false) {
    const s = this.deepS;
    return (TUBE * Math.min(s, TUBE_KNEE) + TUBE_ON * Math.max(0, s - TUBE_KNEE)) * (this.panel.tube || 1) * (1 - LED * (sure && this.mode === 'assist' ? 1 : clamp((this.led - 0.4) / 1.2, 0, 1)));
  }

  /* Which part of the wave they are in, 0 to PARTS - 1. */
  part() {
    const { brk } = this;
    return clamp(Math.floor((PARTS * (this.z - brk.towZ)) / (brk.zOut - 20 - brk.towZ)), 0, PARTS - 1);
  }

  score(kind, name, pts, secs = 0) {
    if (kind !== 'base' && kind !== 'made') {
      this.moves += 1;
    }
    this.tricks.push({
      kind, name, pts: kind === 'tube' || kind === 'run' ? pts : pts * (this.panel[kind] || 1), secs, most: this.panel.most || 1, at: this.ride, part: this.part(), ph: this.ph, h: this.h, v: this.speed,
    });
  }

  /* The turn that was waited for, given. */
  counted() {
    const Q = this.turn;
    const W = Q.waits;
    if (W) {
      Q.waits = null;
      Q.cut = W.name === 'Cutback';
      this.score('turn', W.name, W.pts);
      this.event = this.event || 'carve';
    }
  }

  /*
   * A turn is counted where the board stops going up the face and starts
   * down it, or the other way: how far it came round, how fast it was going,
   * how high up and how near the lip. That is what the judges look for, "the
   * most critical part of the wave".
   */
  judge(dt, t) {
    /*
     * THE DROP is how far down they came, how steep it was and how late they
     * went, and it is paid at the bottom of it, when they have turned and are
     * on their way up again. It was paid at the top, a twentieth of a second
     * after they let go, whatever happened next.
     */
    const D = this.drop;
    if (D && !D.done) {
      if (this.y > D.y0 && this.ride < 4) {
        /* the water took them higher first: it is a drop from there */
        D.y0 = this.y;
        D.low = this.y;
      }
      D.for = this.y < D.low ? 0 : D.for + dt;
      D.low = Math.min(D.low, this.y);
      D.steep = Math.max(D.steep, this.climb < -1 ? this.S.ty : 0);
      if (this.want > 0.15 && this.high < 0.4) {
        D.rail = Math.max(D.rail, this.yaw * this.rel);
        D.round += Math.max(0, this.yaw) * dt;
      }
      const fell = D.y0 - D.low;
      if (this.ride > 12) {
        D.done = true;
      } else if ((this.climb > 1.5 || D.for > 0.8) && this.hands > 0.15 && this.idle < 1.2 && fell > 0.2 * D.h) {
        D.done = true;
        const late = clamp((D.ph + 4) / 3, 0, 1);
        const all = clamp(fell / (0.6 * D.h), 0, 1);
        /* the turn at the bottom of it, on the rider's own rail, hard and all
         * the way round: more than half of what a drop is worth is what they
         * did with it. A tap that the helping hand finished was as good */
        const mine = clamp((D.rail - 6) / 16, 0, 1) * clamp((D.round - 0.15) / 0.6, 0, 1);
        this.score('drop', late > 0.85 ? 'Late drop' : 'The drop', all * (DROP_M * Math.sqrt(fell) - 0.3) * (0.5 + 0.5 * D.steep) * (0.55 + 0.5 * late * late) * (0.3 + 0.7 * mine) * (1 + STEP_WORTH * D.steps));
        Object.assign(this.tricks[this.tricks.length - 1], { fell, late, steps: D.steps });
        this.event = this.event || 'bottom';
      } else if (this.climb > 1.5 && this.ride > 1 && fell < 0.1 * D.h && this.high > 0.75) {
        /* turned up at once: there was no drop */
        D.done = true;
      }
    }
    const Q = this.turn;
    /* one turn at a time: rolling onto the other rail begins another */
    if (this.yaw * Q.yaw < 0 && Math.abs(this.yaw) > 0.35) {
      Q.old = Q.yaw;
      Q.yaw = 0;
      Q.peak = 0;
      Q.by = 0;
    }
    Q.yaw += this.yaw * dt;
    /* how much of it was not theirs: brought round at the top by the helping
     * hand, or in Manual by a board running flat, with nothing pressed or with
     * the key that sent them up still down */
    Q.by += this.yaw < 0 && this.want > -0.2 ? Math.abs(this.yaw) * dt : 0;
    Q.peak = Math.max(Q.peak, Math.abs(this.yaw) * Math.max(0, this.rel));
    Q.back = Math.min(Q.back, this.fz);
    /*
     * A CUTBACK is known by how it ends, with the nose at the white water, and
     * a turn is counted where it comes off the top: so one that is still going
     * round is waited for, up to a second, and then it is said by its name.
     */
    const W = Q.waits;
    if (W) {
      W.for += dt;
      if (this.fz < BACK) {
        W.name = W.name === 'Tail slide' ? W.name : 'Cutback';
      }
      if (this.fz < BACK || W.for > 1 || this.yaw * W.way <= 0.5 || this.tube > 0) {
        this.counted();
      }
    }
    const way = this.climb > 0.9 ? 1 : (this.climb < -0.9 ? -1 : 0);
    if (way && way !== Q.was) {
      const round = Math.abs(Q.yaw);
      if (Q.was !== 0 && round > 0.8 && this.ride > 0.8 && this.tube === 0) {
        /* where the lip is going over is where a turn counts, and out on the
         * shoulder is where it is easy */
        const near = Math.exp(-(((this.ph + 0.35) / (this.ph < -0.35 ? 0.8 : 0.5)) ** 2));
        const hard = clamp((Q.peak - 7) / 18, 0, 1);
        if (way < 0) {
          const crit = clamp((this.high - 0.4) / 0.4, 0, 1);
          const pts = (0.1 + 1.8 * crit) * (0.07 + 0.93 * near) * (0.2 + 0.8 * hard) * Math.min(1.5, 0.55 + round * 0.45);
          const name = this.slid > 0.18 ? 'Tail slide' : this.fz < BACK ? 'Cutback' : (crit > 0.8 && near > 0.6 ? 'Off the lip' : (hard > 0.55 ? 'Carve' : 'Top turn'));
          if (pts > 0.12) {
            /* one good one is worth more than two halves of one: a wave of
             * quick small turns was as good as a wave surfed */
            const full = pts * (this.slid > 0.18 ? 1.25 : 1) * (1 - 0.85 * clamp(Q.by / round, 0, 1));
            Q.waits = {
              name, pts: full * Math.min(1, TURN_LEAST + (1 - TURN_LEAST) * (full / TURN_FULL)), way: this.yaw > 0 ? 1 : -1, for: 0,
            };
          }
        } else if (hard > 0.35 && this.high < 0.4) {
          /* (the foot of a cutback off the top is the same cutback) */
          this.score('base', Q.back < BACK && !Q.cut ? 'Cutback' : 'Bottom turn', 0.14 * hard);
        }
      }
      Q.was = way;
      Q.back = 1;
      Q.cut = way < 0 && Q.cut;
      this.slid = 0;
      Q.yaw = 0;
      Q.peak = 0;
      Q.by = 0;
    }
  }
}

