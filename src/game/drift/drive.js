/*
 * drive.js: the drift mode. The pilot in a drift car instead of behind a
 * quad: a judged run against their own best, a tandem battle against a bot
 * that drives the same physics, or the road to themselves, alone or with a
 * room.
 *
 * It is what src/main.js drives a ride by (src/game/ride.js is the other
 * one): frame, cam, aim, key, wire, gate, filmer, dispose, and the plant is
 * held where it stands for as long as this lasts, so nothing here reaches
 * the flight.
 *
 * WHAT THE HANDS DO REACHES THE TYRES THE SAME FRAME. The keys, the pad and
 * the radio are read at the top of frame(), the car is stepped 480 times a
 * second up to now, and what is drawn is the car carried on over the last
 * part of a step, so there is no frame between a hand and the picture.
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

import * as THREE from 'three';
import { mini } from '../minievents.js';
import { CarModel, CAR_STEP } from '../../car/carmodel.js';
import { Loose } from '../../car/loose.js';
import { DRIFT_CARS } from '../../car/specs-drift.js';
import { DRIFT_BODIES, kitOf } from '../../car/cars-drift.js';
import {
  DrawnCar, POSE, P, poseOf, showOf,
} from '../../car/drawncar.js';
import { CarSound, heardOf } from '../../car/carsound.js';
import {
  Walls, at, driftCourse, find, lastBend, room, wrapS,
} from './course.js';
import { bodied, carToCar, newHit } from './contact.js';
import { Crashes } from './crashes.js';
import {
  DriftBot, LEVELS, SKILLS, levelKey, levelOf, planOf,
} from './bot.js';
import { Mirror } from './mirror.js';
import { Meet, helmet } from './meet.js';
import { Rivalry } from './rivalry.js';
import { badge, stick } from './stickers.js';
import { MANNERS, Wits, mannered } from './wits.js';
import { Banter } from './banter.js';
import { Horn } from './horn.js';
import { Donut } from './donut.js';
import { Felt } from './felt.js';
import {
  RAINBOW, SMOKES, dyeOf, rivalDye, saidOf, toldOf,
} from './smokes.js';
import { Win } from './win.js';
import { Tryout } from './tryout.js';
import {
  CABINET, Help, cabinetPull, eased, rimAsks, stopAt,
} from './help.js';
import { Hold, MOST, foot } from './hold.js';
import { Splits } from './splits.js';
import { Levels, roadKey } from './levels.js';
import {
  Judge, nextGrade, seatMarks, SLIDE, tenth,
} from './judge.js';
import { Bulbs } from './bulbs.js';
import { Paper } from './paper.js';
import { Trophy } from './trophy.js';
import { Posts } from './posts.js';
import { Wingman } from './wingman.js';
import { Tarmac } from './tarmac.js';
import { Cabin } from './cabin.js';
import { tr, trf } from '../../i18n/i18n.js';
import { Cams, CAMS, CAM_NAMES } from './cams.js';
import {
  seatView, seatRow, seatKey, dress, through, whole,
} from '../../car/seatview.js';
import { DriveHud, big, el } from './hud.js';
import { Take } from './take.js';
import { Stands } from './stands.js';
import { AssistChip } from '../../ui/assistchip.js';
import { SetupSheet, make, resultActs } from '../../ui/gamesheet.js';
import {
  MENU, MOUSE_SAYS, OWN, actionOf, controlsRow, drivenWith, menuPress, pausePress, theRig,
} from '../../input/rig.js';
import { RoadCars } from '../../car/roadcars.js';
import { closePadRow, padRowKey } from '../../ui/padkeys.js';
import { LOCKED_GO, locked, offer, tracksOf } from '../../share/steamlock.js';
import { FREE, TRACKS, listsOf } from '../../maps/tracks.js';
import {
  DRIFT_MOVES, DRIFT_OWN_MOVES, LessonCard, capOf, carButtons, handsNow, kindName, lessonFor, lessonPrefs, teachAgain,
} from '../lesson.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const PREFS = 'webfpv.drive.prefs.v1';
const BEST = 'webfpv.drive.best.v1.';
const GHOST = 'webfpv.drive.ghost.v1.';
const RIVALS = 'webfpv.drive.rivals.v1';
/* The light it is driven in (./circuit.js, hoursFor), and what a track's own
 * is called: the words are the race's (src/game/gt/gt.js). */
const HOUR_NAMES = {
  midday: 'Midday', overcast: 'Overcast', dusk: 'Dusk', moonlit: 'Night',
};
const OWN_HOUR = {
  drhoshi: 'Golden hour', drkiri: 'After the rain', drfuta: 'Morning', drmomi: 'Late afternoon', drharbor: 'Morning', drclay: 'Late afternoon',
  drtoge: 'Night', drbowl: 'Dusk',
  gtring: 'Golden hour', gtparco: 'Golden hour', gteifel: 'Morning', gteifelgp: 'Morning', gtardennes: 'After the rain',
  gtreiho: 'Winter morning', gtmount: 'Midday', gtridge: 'Late afternoon', gtnuit: 'Sundown',
};
/* A run asked for on a circuit that was not up yet: kept here while its map
 * is built (toTrack in src/main.js). */
let then = false;
/* And a car that was on the road when its map was built again under it, for a
 * graphics setting changed on the pause: { map, id, mode }. It carries on from
 * the start line, not from the set up page. */
let again = null;
const JUDGE_EVERY = 8;
/* How far back the chasing car starts, m, and how near two totals are when
 * nobody has won: they run it again. */
const GRID_GAP = 9;
const AGAIN = 2;
/* A room lines up two abreast, this far each side of the middle and this far
 * apart down the road, m, for as many as a room holds. */
const ABREAST = 1.7;
const ROW = 6;
const PLACES = 16;
/* A run has a clock: this many times what the road is driven in by somebody in
 * no hurry. With this much of it left it is said, s. And how long a chase goes
 * on for once the car ahead is home, ms. */
const PAR = 3;
const LEFT = 10;
const HOME_MS = 5000;
/* The steering damper a rim is given, N m for a radian a second: less than a race
 * car's 1.4, because a rim has to run round by itself into a slide. */
const OIL = 0.5;
const DEGREES = 180 / Math.PI;
/* The brake held at a stop is reverse after this long, s. */
const BACK_S = 0.22;
/* Stood still on the gas for this long, ms, it is said how to back out. */
const STUCK_MS = 1300;
/* How long a car that went over is left where it ended. */
const LIES_MS = 2200;
/* And the longest anybody has to watch one slide down a hill on its roof. */
const DOWN_MS = 9000;
/* So far past the edge, m, for so long and getting nowhere along the road, and
 * a car is put back on it as well. */
const DITCH = 2;
const DITCH_MS = 5000;
/* the last of a road that ends, m, and how long a car stands there before it is
 * put on the start line, ms: long enough to turn round and drive back up */
const FOOT = 60;
const FOOT_MS = 6000;
/* How loud the cars are: over a quad by enough to be the star and not by so
 * much that a pilot reaches for the volume, with the music under it still
 * heard. All four games on the ground are held to that beside each other by
 * scripts/loud-check.js. */
const LOUD = 0.26;
/* and how much of itself the record is under them: the car and its tyres come
 * first (../../render/music.js) */
const UNDER = 0.5;
const COUNT_MS = 3000;
/* TYRES LIT UP ON THE LINE, as they are before a run: the gas down, and as much
 * brake as holds the front of the car and not the back of it. It is the car's
 * own physics (it creeps a metre while it does it), not a picture of one. */
const BURN = 0.47;
const burns = (I) => {
  I.brake = BURN;
  I.hand = 0;
  I.clutch = 0;
};
/* how often a room is told which car this is and what it has scored */
const TELL_MS = 6000;
/* what is added to the stretch a room is told of when the run had help */
/* the cameras with the car, and its smoke, in front of them */
const BEHIND = new Set(['chase', 'low', 'quad']);
const OUT_MS = 1700;
/* THE LINE, SLOWED: over it time goes at this much of itself, and the lens goes
 * round the car while it does (`round` in ./cams.js). So the run ends on what
 * the car was doing, and not on it rolling to a stop. */
const SLOWED = 0.2;
const SLOW_MS = 2100;
/* and the paper that is thrown there, so much of time as it is */
const PAPER = 0.95;
/* which is where the car will be when it comes down, m on */
const PAPERED = 7;
/* where a steering wheel's set up is kept: src/input/wheel.js */
const WHEEL = 'fpv.wheel.v1';
const FILMER_GONE_MS = 600;
/* what the rivals of a pilot's own road drive by, how many roads of them are
 * kept, and what of a frame in the garage goes on finding them, ms */
const ROADS = 'webfpv.drive.roads.v1';
const ROADS_KEPT = 60;
const SETTLE_MS = 3;
/* the lens in the garage, degrees, and how long a car is seen from it with
 * a little air at both ends, m */
const SIT_FOV = 46;
const SIT_LONG = 5.4;
/* how long the set up page stands still before the next run is made ready, ms:
 * somebody going through the paints is not made to wait at each */
const READY_MS = 350;
/* the style, of thirty, of a run with every bend slid from end to end with all
 * of the help: 14 to 19 for somebody new, 19 to 25 for whoever has the hang */
const SLID_ALL = 20;
const READ_MS = 900;
const PAINT_MS = 900;
const FILM_TILT = (25 * Math.PI) / 180;
const AXIS_X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const CARS = Object.keys(DRIFT_CARS);
/* The maps that ship, which carry no name of their own in their document. */
const NAMES = { drift: 'Drift Matsuri', ekimae: 'Ekimae Drift', dock: 'Kamome Wharf' };
/* The roads the board keeps a list for, by what it calls them. A track driven
 * a stretch at a time has one, of the stretch that is judged there. The yard is
 * the starter map alone (STARTER_ID, src/maps/built/starter.js): any other
 * built map is a pilot's own road, and a score on it is theirs. */
const YARD = 'm:trk-1b4a7d00';
const BOARDS = Object.fromEntries(listsOf('drift').map((l) => [l.id === 'built' ? YARD : l.run || l.id, l.id]));
/* The list of a track, whichever of its stretches is picked, or none. */
const listFor = (id) => listsOf('drift').find((l) => l.track === String(id).split(':')[0]) || null;

/* the tracks that have been looked at from above since the page was opened */
const toured = new Set();

/* what each car is like, in a line */
const SAID = {
  r32: 'Long, square, one big turbo. It lets go slowly.',
  e82: 'Short and light. Quick to swap sides.',
  v8: 'Big, heavy and no turbo. It pulls the moment you ask.',
};

/* How wide a road has to be, from its middle, for a donut to be offered on, m:
 * on a pass it is a nose in the rail. */
const DONUT_ROOM = 4.4;
/* what a horn says in a manga, which nobody translates */
const HONK = '\u30d7\u30c3\u30d7\u30fc!';
/* What of a judge's a rival has something to say about (./banter.js). */
const YOURS = ['spin', 'off', 'hit', 'bang'];

const MODES = [
  ['run', 'Judged run', 'Line, angle and style, out of 100'],
  ['battle', 'Tandem battle', 'Lead one, chase one, against a bot'],
  ['cup', 'Cup', 'Rookie, then Pro, then Legend'],
  ['free', 'Free drive', 'No clock, no judges'],
];

/* THE LIGHT GOES DOWN AS A CUP GOES ON: the place's own for the first of the
 * three, dusk for the second, night for the last, on High and where no light
 * was picked. Lamps cost a picture something, and nobody on a machine that has
 * to watch it asked for them. */
const CUP_HOURS = ['own', 'dusk', 'moonlit'];

/* The three amounts of help, from the most to the none. */
const HELPS = [
  [true, 'Assisted', 'Hold the gas and steer into the bend. It holds the slide.', 'It holds the slide'],
  ['half', 'Halfway', 'The slide is yours. It brakes for the bends and catches a spin.', 'It only catches you'],
  [false, 'Manual', 'The slide is yours to hold, and to lose.', 'The slide is yours'],
];
const helpOf = (h) => HELPS.find((q) => q[0] === h) || HELPS[0];
/* One more of it or one fewer, as far as there is; and how many of how many. */
const moreHelp = (h, d) => HELPS[clamp(HELPS.indexOf(h) - Math.sign(d), 0, HELPS.length - 1)];
/* What a run is, on the page: a lap and how many of them, or a stretch. */
const longOf = (C) => {
  const n = C.corners.length;
  return C.runLength >= 1000 ? `${C.laps > 1 ? `${C.laps} laps` : `${n} bends`}, ${(C.runLength / 1000).toFixed(1)} km` : `${n} ${n === 1 ? 'bend' : 'bends'}, ${Math.round(C.runLength / 10) * 10} m`;
};
const assistsOf = (h) => [HELPS.length - 1 - HELPS.indexOf(h), HELPS.length - 1];
/* A mark out of a hundred, as it is shown. */
const mark = (n) => (Number(n) || 0).toFixed(1);

/* What a new driver is told on the line, by what is in their hands and how much
 * help they have. A tip that says "the gas" to somebody at a keyboard has told
 * them nothing. */
const TIPS = {
  keys: ['Hold W all the way round.\nSteer into each bend with A and D and the car slides through it.', 'Hold W to go. Going into a bend, steer and tap Space to throw the tail out,\nthen hold A or D for more angle and let it go for less.'],
  pad: ['Hold the right trigger all the way round.\nSteer into each bend with the left stick and the car slides through it.', 'Right trigger to go. Going into a bend, steer and press A to throw the tail out,\nthen the further over the stick, the more angle.'],
  touch: ['Hold Gas all the way round.\nSteer into each bend and the car slides through it.', 'Hold Gas to go. Going into a bend, steer and tap Hand to throw the tail out,\nthen the further you drag, the more angle.'],
  wheel: ['Hold the gas all the way round.\nSteer into each bend and the car slides through it.', 'Gas to go. Pull the hand brake going into the bend to throw the tail out,\nthen steer the way you are sliding and hold it there with the gas.'],
  other: ['Hold the gas all the way round.\nSteer into each bend and the car slides through it.', 'Gas to go. Pull the hand brake going into the bend to throw the tail out,\nthen the further over the stick, the more angle.'],
};
/* and how to get a car off a wall it has its nose in */
const BACKS = {
  keys: 'Hold S to back up, or press R to start again.',
  pad: 'Hold the left trigger to back up, or hold Y to start again.',
  touch: 'Hold Brake to back up.',
  wheel: 'Hold the brake to back up.',
  other: 'Hold the brake to back up.',
};

const read = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null') ?? d;
    /* a line that should be a map and is not (half written, or changed by
     * hand) is none */
    return d && (typeof v !== 'object' || Array.isArray(v) !== Array.isArray(d)) ? d : v;
  } catch (e) {
    return d;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {
    /* private, or full: it lasts the session */
  }
};
/* What the one in the other car says for themselves, from under their helmet. */
function spoken(manner, k) {
  const row = make('div', 'dr-said');
  row.append(make('q', '', manner.end[k]));
  row.insertAdjacentHTML('beforeend', helmet(manner.hat));
  return row;
}

function prefs() {
  const p = read(PREFS, {}) || {};
  return {
    car: CARS.includes(p.car) ? p.car : CARS[0],
    livery: Number.isFinite(p.livery) ? p.livery : 0,
    smoke: SMOKES[p.smoke] && (p.smoke !== RAINBOW || p.rainbow === true) ? p.smoke : 0,
    rainbow: p.rainbow === true,
    mode: MODES.some((m) => m[0] === p.mode) ? p.mode : 'run',
    skill: clamp(Math.round(p.skill) || 0, 0, SKILLS.length - 1),
    auto: p.auto !== false,
    /* all of it, true, half of it, or none, false */
    help: p.help === 'half' ? 'half' : p.help !== false,
    /* how much there was of it when it was last on */
    helpOn: p.helpOn === 'half' ? 'half' : true,
    cam: CAMS.includes(p.cam) ? p.cam : 'chase',
    ghost: p.ghost !== false,
    pal: clamp(Math.round(p.pal) || 0, 0, SKILLS.length),
    hour: typeof p.hour === 'string' ? p.hour : 'own',
    part: p.part && typeof p.part === 'object' ? p.part : {},
    ring: typeof p.ring === 'string' ? p.ring : '',
    /* how much the driver's head turns into a slide. The rest of the seat is
     * both car games' (src/car/seatview.js) */
    glance: Number.isFinite(p.glance) ? clamp(p.glance, 0, 1) : 0.5,
    sat: p.sat === true,
    /* how often what a straight is for has been said: twice at most, and not
     * to whoever has done it */
    swung: clamp(Math.round(p.swung) || 0, 0, 2),
    donuts: clamp(Math.round(p.donuts) || 0, 0, 999),
    /* a cup that is not over: on which road, how far, and how many were lost */
    cup: p.cup && typeof p.cup.on === 'string' && SKILLS[p.cup.at] ? { on: p.cup.on, at: p.cup.at, lost: Math.round(p.cup.lost) || 0 } : null,
    ...lessonPrefs(p),
  };
}
/* Whether there is a run of anything in this browser: whoever did one before
 * there was a lesson is not given it. */
function drove() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith(BEST));
  } catch (e) {
    return false;
  }
}

/* One car on the course: its physics, its place, its contact, its pose. */
/* a battle nobody sees (./tryout.js), once for as long as the page is open, and
 * how much of a picture of the set up page it may have, ms */
let tried = false;
const TRY_MS = 3;

class Entry {
  constructor(id, D) {
    this.id = id;
    this.on = { i: -1, s: 0, d: 0 };
    this.probe = { i: -1, s: 0, d: 0 };
    const { C } = D;
    this.car = new CarModel(DRIFT_CARS[id], D.dh.tyres ? D.dh.tyres() : {
      ground: (x, z, out) => {
        find(C, x, z, this.probe);
        const off = Math.abs(this.probe.d) - C.half - D.verge;
        out.grip = off > 0 ? D.off.grip : 1;
        out.rough = off > 0 ? D.off.rough : 0;
        out.drag = off > 0 ? D.off.drag : 0;
        out.kind = off > 0 ? D.off.kind : 'tarmac';
      },
    });
    this.hit = newHit();
    this.contact = bodied(this.car, D.walls);
    this.pose = new Float32Array(POSE);
    this.input = {
      throttle: 0, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0, most: 0,
    };
    this.judge = new Judge(C);
    this.went = 0;
    this.touchT = 0;
    this.C = C;
  }

  posed() {
    poseOf(this.car, this.input, this.pose);
  }

  /* At s along and d across, or at `where`, a place of its own off the end of
   * the road's line. How far it has come is from the start line, so a car set
   * down behind it has that to drive as well, and everybody finishes at one. */
  seat(s, d, speed = 0, where = null) {
    const p = where || at(this.C, s, d, {});
    const { ground } = this.car.world;
    if (ground.forget) {
      /* it looks for the road from where it last was */
      ground.forget();
    }
    this.car.reset({ ...p, speed });
    this.on.i = -1;
    this.probe.i = -1;
    find(this.C, this.car.x, this.car.z, this.on, true);
    this.went = this.on.s - this.C.startS;
    if (this.C.closed) {
      this.went -= Math.round(this.went / this.C.length) * this.C.length;
    }
  }

  /* Where it is now, and how much further round that is. */
  place() {
    const was = this.on.s;
    find(this.C, this.car.x, this.car.z, this.on);
    let d = this.on.s - was;
    if (this.C.closed) {
      const L = this.C.length;
      d -= Math.round(d / L) * L;
    }
    if (Math.abs(d) < 5) {
      this.went += d;
    }
  }

  draw(ahead) {
    const { car } = this;
    poseOf(car, this.input, this.pose);
    const p = this.pose;
    /* on over the part of a step that is left, or a screen's beat against
     * the steps' is seen in everything near */
    p[P.x] += car.vx * ahead;
    p[P.z] += car.vz * ahead;
    const a = car.yawRate * ahead;
    const hx = p[P.hx] - p[P.hz] * a;
    const hz = p[P.hz] + p[P.hx] * a;
    const l = Math.hypot(hx, hz);
    p[P.hx] = hx / l;
    p[P.hz] = hz / l;
    return p;
  }
}

export class Drive {
  constructor(dh, root, env = {}) {
    this.dh = dh;
    this.env = env;
    this.root = root;
    if (dh.low) {
      dh.low(true);
    }
    this.prefs = prefs();
    this.lesson = null;
    this.card = null;
    /* a circuit is driven a stretch at a time, or all of it (./circuit.js):
     * which stretch of which is remembered */
    this.parts = dh.parts || null;
    this.floor = dh.floor || (() => 0);
    /* a car's lean is drawn a little more than it is, but not the hill's */
    this.sway = 1.3;
    this.verge = 1.2;
    const g = dh.look ? dh.look.groundId : 'concrete';
    this.off = g === 'grass' || g === 'dirt'
      ? { grip: 0.62, rough: 1.6, drag: 1.6, kind: g === 'dirt' ? 'gravel' : 'grass' }
      : { grip: 0.94, rough: 0.2, drag: 0, kind: 'tarmac' };
    this.lite = dh.quality === 'low';
    /* what the rivals remember */
    this.rivalry = new Rivalry(read(RIVALS, null));
    this.group = new THREE.Group();
    this.group.name = 'drive';
    (env.scene || dh.map.scene).add(this.group);
    this.fx = dh.fxFor(this.lite ? 200 : 700);
    this.group.add(this.fx.group);
    this.fx.roads = dh.tyres ? () => dh.tyres().ground : null;
    this.fx.digs = true;
    this.fx.litter = dh.litter ? { hues: dh.litter.hues.map((h) => new THREE.Color(h)), much: dh.litter.much, always: dh.quality === 'high' } : null;
    /* and the cameras in the stand */
    this.bulbs = new Bulbs(this.fx, dh.seats, this.lite ? 0.4 : 1);
    /* a rival is seen from right behind (src/car/fx.js from); it is more smoke,
     * so Low and Medium have what they had */
    this.fx.pairs = dh.quality === 'high';
    this.cams = new Cams((a, b) => dh.clear(a, b), this.floor, Boolean(dh.floor));
    this.cam = this.cams.cam;
    this.take = new Take(this);
    this.acc = 0;
    this.n = 0;
    this.clock = 0;
    this.hands = { hand: 0, steer: 0, src: '' };
    this.rig = theRig();
    this.rig.game = 'drift';
    this.rig.watchMouse(this.rig.cfg.use === 'mouse');
    this.touch = { steer: 0, gas: false, brake: false, hand: false };
    this.keysHeld = new Set();
    this.filmers = new Map();
    this.friend = 0;
    /* a room's scores (tellRoom) */
    this.tonight = { best: -1, last: -1, part: 0 };
    this.tonightAt = null;
    this.mates = [];
    this.pal = 0;
    this.tellMs = 0;
    this.askMs = 0;
    this.underMs = 0;
    this.mate = null;
    this.mateMs = 0;
    this.toldKit = kitOf(this.prefs.car, this.prefs.livery);
    this.gateUntil = 0;
    this.gateSaid = 0;
    this.sent = {
      x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, air: false, down: false, grab: false,
    };
    this.fq = new THREE.Quaternion();
    this.fm = new THREE.Matrix4();
    this.fv = new THREE.Vector3();
    this.fl = new THREE.Quaternion();
    this.v3 = new THREE.Vector3();
    this.me = null;
    this.them = null;
    this.drawn = {};
    this.loose = new Loose(this.group, { low: 0, medium: 2 }[dh.quality] ?? 8);
    this.crashes = new Crashes([() => this.drawn.me, () => this.drawn.them], this.loose, (x, z, y) => this.floor(x, z) ?? y);
    dh.carSet.hide(true);
    if (typeof document !== 'undefined') {
      document.body.classList.add('is-driving');
    }
    this.hud = root ? new DriveHud(root) : null;
    this.meet = this.hud ? new Meet(this.hud.box, (a, b) => dh.clear(a, b), this.floor) : null;
    if (this.hud) {
      this.hud.assists = new AssistChip(this.hud.box, (d) => this.assist(d), () => this.toggleAssists());
      this.hud.play.push(this.hud.assists.box);
    }
    if (this.hud) {
      this.mountTouch();
    }
    this.sound = null;
    this.horn = new Horn();
    this.answered = false;
    this.honkMs = 0;
    this.honkBy = -1;
    /* a cup's next rival, and cars to be let go (sendOff) */
    this.next = null;
    this.gone = [];
    /* who is beside the road, heard */
    this.stands = new Stands(env.audio, dh.crowds);
    this.sound2 = null;
    this.wheel = null;
    this.jolt = 0;
    this.setLight();
    this.lay();
    /* a wheel set up on this machine before is woken; without one, nothing
     * of it is fetched */
    if (read(WHEEL, null)) {
      this.wake().then(() => {
        if (this.sheet) {
          this.sheet.draw();
        }
      });
    }
    this.toGarage();
    const back = again;
    again = null;
    if (back && back.id === dh.id && back.map !== dh.map && performance.now() - back.at < 120000) {
      this.begin(back.mode);
    }
    const go = then;
    then = false;
    if (this.parts && !dh.own) {
      this.prefs.ring = dh.id;
      write(PREFS, this.prefs);
      if (go && !this.friends()) {
        this.begin();
      }
    }
  }

  /* The circuit that is picked, when it is not the one that is up. */
  away() {
    return (this.track && this.track !== this.dh.id && !this.friends() && this.tracks().find((q) => q.id === this.track)) || null;
  }

  /*
   * A place anybody may fly and film, and on the web only the Steam edition
   * may drive (src/maps/tracks.js). The page the tracks are picked on has said
   * so from the start; B on the ground there got you in the car all the same,
   * and drove. A room is let be: its host picked the place.
   */
  shut() {
    return !this.dh.own && !this.friends() && !this.away() && locked('drift', this.dh.id);
  }

  /* Every track of ours this copy may drift on, for the Track row: the drift
   * places, then the race circuits. Only a circuit that is up knows the
   * stretches of the others (`parts`), and a map a player made has none. */
  tracks() {
    if (this.dh.own || !this.env.toTrack || !this.env.pickTrack) {
      return [];
    }
    if (!this.trackList) {
      const near = this.dh.tracks || [];
      this.trackList = [...tracksOf('drift'), ...tracksOf('car')].filter((t) => !locked('drift', t.id))
        .map((t) => near.find((q) => q.id === t.map) || { id: t.map, name: t.name, parts: null, best: [t.id] });
    }
    return this.trackList;
  }

  /* Change track, from the pause or the results: the set up page with its
   * track page over it, locked ones and their film among them. A room's road
   * is the host's, and a player's own map has none of ours to offer. */
  canChangeTrack() {
    return !this.dh.own && !this.friends() && Boolean(this.env.toTrack && this.env.pickTrack);
  }

  /* From the pause the road is picked already (Ui.changeTrack), and the set up
   * page comes with it chosen. From the results it is asked over them, so Back
   * is the results, and only another road or stretch of it ends them. */
  changeTrack(picked = null) {
    if (!picked && this.state === 'done') {
      this.env.pickTrack('drift', { at: this.dh.id, sheet: {} }).then((to) => {
        if (to && (to.map !== this.dh.id || to.restretched) && this.state === 'done') {
          this.changeTrack(to);
        }
      });
      return;
    }
    this.toGarage();
    this.pickTrack(picked);
  }

  /* The page they are picked on, over the garage. */
  async pickTrack(picked = null) {
    const to = picked || await this.env.pickTrack('drift', { at: this.track || this.dh.id, sheet: this.sheet });
    if (!to || !this.sheet) {
      return;
    }
    const f = this.prefs;
    this.track = to.map;
    if (to.part >= 0) {
      f.part = { ...f.part, [to.map]: to.part };
      if (to.map === this.dh.id && this.parts) {
        this.relay();
      }
    }
    write(PREFS, f);
    this.sheet.draw();
  }

  /* The road to be driven now: the map's own, or the stretch that is picked. */
  part(id = this.dh.id, n = this.parts.length) {
    return clamp(Math.round((this.prefs.part || {})[id]) || 0, 0, n - 1);
  }

  road() {
    const { dh, prefs: f } = this;
    if (this.parts) {
      const i = this.part();
      return f.mode === 'free' ? dh.courseFor(-1, i) : dh.courseFor(i);
    }
    const id = dh.id === 'built' ? `m:${dh.map.documentId}` : dh.id;
    return driftCourse(dh.traffic, { id, name: (dh.course && dh.course.name) || NAMES[id] || 'This road' });
  }

  /* Everything that is made for one road: its walls, its marks, its best, and
   * the cars, which know what they stand on. */
  lay() {
    const { dh } = this;
    const C = this.road();
    this.C = C;
    this.walls = dh.wallsFor ? dh.wallsFor(C) : Walls.of(dh.map.colliders, C);
    room(C, this.walls);
    if (this.traffic === undefined) {
      /* the map's own cars and vans, to be run into (../../car/roadcars.js) */
      this.traffic = dh.tyres ? RoadCars.of(dh.carSet, dh.map.traffic, {
        tyres: dh.tyres,
        walls: this.walls,
        floor: dh.under || ((x, z) => this.floor(x, z)),
        toot: (k, far) => this.horn.friend(this.sound, k, far),
      }) : null;
    }
    seatMarks(C, at);
    this.aid = new Help(C);
    this.hold = new Hold();
    this.donut = new Donut();
    this.felt = new Felt();
    /* what the road takes somebody in no hurry, s, and so what a run may */
    const P1 = this.aid.plan;
    let par = 0;
    for (let i = 0; i < C.n; i += 1) {
      par += C.ds / Math.max(5, P1.speed[i]);
    }
    this.limitMs = 1000 * PAR * (4 + (par * C.runLength) / C.length);
    if (this.posts) {
      this.paper.dispose();
      this.trophy.dispose();
      this.wing.dispose();
      this.posts.dispose();
    }
    this.posts = new Posts(C, this.floor);
    this.paper = new Paper(this.posts.mat, this.floor);
    this.posts.group.add(this.paper.mesh);
    this.trophy = new Trophy(this.posts.mat);
    this.wing = new Wingman(this.posts.mat, this.floor, (a, b) => this.dh.clear(a, b), this.dh.id);
    this.posts.group.add(this.wing.mesh);
    this.group.add(this.posts.group);
    /* a road nobody can see the stones of is a road at no speed; a circuit's
     * own has them */
    if (this.tarmac) {
      this.tarmac.dispose();
    }
    this.tarmac = this.lite || (dh.paved ? !dh.paved(C) : dh.tyres) ? null : new Tarmac(C, planOf(C, 2));
    if (this.tarmac) {
      this.group.add(this.tarmac.mesh);
    }
    if (this.env.wear) {
      this.env.wear(this.posts.group, 0.25, 0);
    }
    this.recall();
    if (this.hud) {
      this.hud.course(C);
    }
    if (this.drawn.them) {
      this.drawn.them.dispose();
      this.drawn.them = null;
    }
    this.sendOff(true);
    this.them = null;
    this.car(this.prefs.car, this.prefs.livery);
  }

  /*
   * WITH THE HELP AND WITHOUT are two lists, a driver's own and the world's:
   * the other seat has a driver in it in one of them. A run with any help in
   * it is an Assisted one, and what was kept before there was any is Manual.
   */
  list(aided = this.willHelp(), id = this.C.id) {
    return aided ? `${id}.assist` : id;
  }

  willHelp() {
    return Boolean(this.prefs.help);
  }

  /* With all the help a real wheel only asks, as a stick does: ./help.js. */
  cabinet() {
    return this.prefs.help === true;
  }

  recall(aided = this.willHelp()) {
    this.best = read(BEST + this.list(aided), null);
    const b = [this.best, read(BEST + this.list(!aided), null)].map((q) => (q && Number.isFinite(q.beat) ? q.beat : -1));
    this.wins = Math.max(...b);
    this.cups = Math.max(...[this.best, read(BEST + this.list(!aided), null)].map((q) => (q && q.cup) || 0));
    /* before the first bend: another list's best is another run to beat */
    if (this.splits && !this.splits.at.length) {
      this.splits.start(this.best && this.best.at);
    }
  }

  /* Onto another road, when what was turned on the set up page asks for one. */
  relay() {
    if (this.parts && this.road().id !== this.C.id) {
      this.fx.clear(true);
      this.lay();
    }
  }

  friends() {
    return Boolean(this.env.room && this.env.room());
  }

  /*
   * WHAT A ROOM IS TOLD of this driver: the car and its paint, so everybody
   * draws the one that is driven, and the judged runs, the best since coming
   * in and the last, with which stretch of a circuit they were on. Said on
   * getting in, on every way onto the road and after a run, and again every
   * few seconds for whoever comes in later. Changing paints in the garage says
   * nothing: each one would be a car built on somebody's screen in flight.
   */
  tellRoom() {
    this.tellMs = TELL_MS;
    if (this.friends() && this.env.tellMarks) {
      const {
        best, last, part, aided,
      } = this.tonight;
      this.env.tellMarks(saidOf(best, last, part, aided, this.toldSmoke || 0, this.honked || 0), this.toldKit);
    }
  }

  roomFrame(dt) {
    if (!this.env.mates || !this.friends()) {
      return;
    }
    if (this.underMs > 0) {
      this.underMs -= dt;
      if (this.underMs <= 0) {
        this.hud.text('under', this.hud.under, this.underLine());
      }
    }
    this.tellMs -= dt;
    if (this.tellMs <= 0) {
      this.tellRoom();
    }
    this.askMs -= dt;
    if (this.askMs > 0) {
      return;
    }
    this.askMs = 700;
    const now = this.env.mates(true).map((m) => ({
      id: m.id, name: m.name, key: m.marks.join(), ...toldOf(m.marks),
    }));
    let moved = now.length !== this.mates.length;
    for (const m of now) {
      const was = this.mates.find((q) => q.id === m.id);
      if (!was || was.key !== m.key) {
        moved = true;
        if (was && m.last >= 0 && this.hud && (this.state === 'run' || this.state === 'wait')) {
          this.underMs = 5000;
          /* a pilot's name is nobody's to translate */
          this.hud.last.under = null;
          this.hud.under.textContent = `${m.name}: ${m.last}`;
        }
      }
    }
    this.mates = now;
    if (moved && this.tonightAt) {
      this.roomTable(this.tonightAt);
    }
  }

  /* Everybody driving here and what the judges gave them, best first. */
  roomTable(host) {
    const {
      best, last, part, aided,
    } = this.tonight;
    const rows = [{
      name: tr('You'), me: true, best, last, aided,
    }, ...this.mates.map((m) => (m.part === part ? m : { name: m.name, best: -1, last: -1 }))];
    rows.sort((a, b) => b.best - a.best || (a.me ? -1 : 1));
    host.replaceChildren(el('p', 'dr-room-t', tr('In this room')));
    rows.forEach((r, i) => {
      const row = el('div', r.me ? 'is-me' : '');
      row.dataset.i18n = 'off';
      row.append(el('b', '', r.best >= 0 ? String(i + 1) : ''), el('span', '', r.name), el('i', '', [r.last >= 0 && r.last !== r.best ? trf('Last {0}', r.last) : '', r.best >= 0 && r.aided ? tr('Assisted') : ''].filter(Boolean).join(', ')), el('em', '', r.best >= 0 ? String(r.best) : tr('No run yet')));
      host.append(row);
    });
  }

  /* What everybody you have beaten left on it (./stickers.js), or just `one`
   * of them, on to a car that has the rest. */
  sticks(one = -1) {
    stick(this.drawn.me, this.prefs.car, SKILLS.map((q, k) => (one < 0 || one === k) && this.rivalry.of(k).won > 0));
  }

  /* The car in the garage, and its paint. */
  car(id, livery) {
    const n = DRIFT_BODIES[id].liveries.length;
    this.prefs.car = id;
    this.prefs.livery = ((livery % n) + n) % n;
    write(PREFS, this.prefs);
    this.unseat();
    if (this.drawn.me) {
      this.leaves(this.drawn.me);
    }
    this.drawn.me = new DrawnCar(id, this.prefs.livery, { size: this.lite ? 1024 : 2048, light: this.dh.light, beam: true });
    this.sticks();
    this.dress(this.drawn.me);
    this.me = new Entry(id, this);
    this.me.car.auto = this.prefs.auto;
    this.me.seat(this.C.startS, 0);
    this.voice('sound', id);
    if (this.hud) {
      this.hud.engine(DRIFT_CARS[id].redline);
    }
  }

  /* The sound of the car that is being driven, or of the other one: each car
   * has its own engine, so another car in the seat is another sound. */
  voice(slot, id) {
    const { audio } = this.env;
    const { voice, redline } = DRIFT_CARS[id];
    if (!audio || (this[slot] && this[slot].voiceName === voice)) {
      return;
    }
    if (this[slot]) {
      this[slot].dispose();
    }
    if (slot === 'sound' && audio.music && audio.music.setUnder) {
      audio.music.setUnder(UNDER);
    }
    this[slot] = new CarSound(audio, { voice, redline, ...(slot === 'sound' ? { level: LOUD } : { lite: true, level: LOUD * 0.85 }) });
  }

  /* The light that was picked, or the place's own where there is no such one. */
  hour() {
    const { hours, quality } = this.dh;
    const want = this.cup && this.prefs.hour === 'own' && quality === 'high' ? CUP_HOURS[this.cup.at] : this.prefs.hour;
    return hours && hours.list.includes(want) ? want : 'own';
  }

  /* Who there is to beat: the one picked, or a cup's next. */
  get skill() {
    return this.cup ? this.cup.at : (this.pal > 0 ? this.pal - 1 : this.prefs.skill);
  }

  /* COMPANY on a free drive: somebody who goes round with you, in front while
   * you follow and behind once you are past. 0 is nobody. Only on a road that
   * comes round again, and never among friends, who are company. */
  company(mode) {
    return mode === 'free' && this.C.closed && !this.C.none && !this.friends() ? this.prefs.pal : 0;
  }

  /* Whether there is another car on the road that this page drives. */
  get pair() {
    return this.mode === 'battle' || this.pal > 0;
  }

  /* A cup, from where it was left on this road or from the first of them, for
   * as long as that is what is picked. */
  nextCup(on = this.prefs.mode === 'cup') {
    const { cup } = this.prefs;
    this.cup = on ? (cup && cup.on === this.C.id ? { ...cup } : { on: this.C.id, at: 0, lost: 0 }) : null;
    this.setLight();
  }

  /* The hour picked (./circuit.js, HOURS): only this page's, so in a room
   * everybody has their own. The place turns to it, and with it whatever was
   * made in the light before: the cars, the smoke, and the mirrors. */
  setLight() {
    const { hours, light, guests } = this.dh;
    const hour = this.hour();
    if (!hours || hours.now === hour) {
      return;
    }
    const to = hours.set(hour);
    Object.assign(light, { night: 0, lamps: false }, to.light);
    this.fx.hour(to.smoke);
    guests.lit(light, to.smoke);
    for (const k of ['me', 'them', 'ghost']) {
      if (this.drawn[k]) {
        this.drawn[k].lit(light);
      }
    }
    if (this.mirror) {
      this.glass();
    }
    this.unseat();
  }

  dress(car) {
    this.group.add(car.root);
    if (this.env.wear) {
      this.env.wear(car.root, 0.25, 0);
    }
  }

  /* The rival in the mirrors, drawn from their car in the light there is. */
  glass() {
    if (this.mirror) {
      this.mirror.dispose();
    }
    this.mirror = this.hud ? new Mirror(this.hud.mir, this.drawn.them, this.dh.land, this.theirs) : null;
  }

  /* The other car, in a paint of its own for each of the three. */
  otherCar(skill) {
    const id = CARS[(CARS.indexOf(this.prefs.car) + 1) % CARS.length];
    const car = new DrawnCar(id, [1, 3, 0][skill], { size: 1024, light: this.dh.light, beam: true });
    this.dress(car);
    return { id, skill, mine: this.prefs.car, car };
  }

  /* A CUP'S NEXT RIVAL is known while the results are read, and their car is
   * made then: made at the press it was a late frame, just as they are met. */
  coming() {
    const { prefs, next } = this;
    const call = this.mode === 'run' && this.result ? this.result.call : null;
    const skill = call ? call.skill : (prefs.mode === 'cup' && prefs.cup && this.them ? prefs.cup.at : -1);
    if (skill < 0 || (this.them && skill === this.them.skill) || (next && next.skill === skill && next.mine === prefs.car)) {
      return;
    }
    this.sendOff(true);
    this.next = this.otherCar(skill);
    this.next.car.visible = false;
    this.warmed = null;
  }

  /* Somebody going through the cars leaves one behind at every press: two of
   * them wait, and no more. */
  leaves(car) {
    (car.root || car.group).removeFromParent();
    this.gone.push(car);
    if (this.gone.length > 3) {
      this.gone.shift().dispose();
    }
  }

  /* Cars nobody is in any more, and the seat of one. Not before the new one has been sent to the
   * graphics card: the last car of a kind takes the programs it is drawn with
   * along, and the card made them all again for the next. `all`: and whoever
   * was to come. */
  sendOff(all = false) {
    for (const car of this.gone.splice(0)) {
      car.dispose();
    }
    if (all && this.next) {
      this.next.car.dispose();
      this.next = null;
    }
  }

  rival() {
    if (!this.them || this.them.skill !== this.skill || this.them.mine !== this.prefs.car || this.them.dye !== this.theirs) {
      if (this.drawn.them) {
        this.leaves(this.drawn.them);
      }
      const { next } = this;
      const was = next && next.skill === this.skill && next.mine === this.prefs.car;
      const { id, car } = was ? next : this.otherCar(this.skill);
      if (was) {
        this.next = null;
        car.lit(this.dh.light);
        car.visible = true;
      }
      this.drawn.them = car;
      this.them = new Entry(id, this);
      this.them.skill = this.skill;
      this.them.mine = this.prefs.car;
      this.them.dye = this.theirs;
      this.bot = null;
      this.lead = {};
      this.voice('sound2', id);
      this.glass();
    }
    if (!this.bot || this.bot.manner !== (this.manner ?? 0)) {
      const { C, manner = 0 } = this;
      const { skill } = this;
      const ahead = planOf(C, mannered(levelOf(C, skill), manner));
      this.bot = new DriftBot(C, ahead, 3 + skill);
      this.bot.manner = manner;
      this.bot.ahead = ahead;
      this.bot.behind = planOf(C, mannered(SKILLS[skill], manner));
      this.bot.wits = new Wits(C, skill, manner, 1 + Math.floor(Math.random() * 1e6));
    }
    return this.them;
  }

  /* ---------------------------------------------------------------- */
  /* The garage                                                        */
  /* ---------------------------------------------------------------- */

  toGarage() {
    this.pal = this.company(this.prefs.mode);
    this.take.close();
    if (this.meet) {
      this.meet.stop();
    }
    this.dropCard();
    this.state = 'garage';
    this.recall();
    this.cupWon = 0;
    this.nextCup();
    this.spin = this.spin ?? 0.7;
    this.paper.clear();
    this.fx.clear();
    this.me.seat(this.C.startS, 0);
    this.me.judge.reset();
    this.crashes.start([]);
    if (this.them) {
      this.drawn.them.visible = false;
    }
    this.hideGhost();
    if (this.hud) {
      this.hud.flash('', '', '', 0);
      this.hud.playing(false);
      this.hud.vs.hidden = true;
      this.hud.panel.hidden = true;
      this.hud.tip.hidden = true;
      this.sheets();
    }
    /* The lists the results have are fetched here, where nobody is driving, and
     * not as the verdict opens: its page came up without them and then grew. */
    if (this.env.board && BOARDS[this.C.id]) {
      import('../../share/rides.js').catch(() => {});
    }
  }

  /* Set up, from the pause and from the verdict: the shell knows it by both
   * names. */
  setUp() {
    this.toGarage();
  }

  garage() {
    this.toGarage();
  }

  /* The set up page, the one every game in here has. */
  sheets(at = null) {
    if (this.sheet) {
      this.sheet.close();
    }
    this.sheet = new SetupSheet(this.hud.box, () => this.setting(), {
      turned: () => {
        write(PREFS, this.prefs);
        if (this.sound) {
          this.sound.event('count');
        }
      },
    });
    if (at !== null) {
      this.sheet.at = at;
      this.sheet.draw();
    }
  }

  setting() {
    const f = this.prefs;
    const s = DRIFT_CARS[f.car];
    const rows = this.rows();
    const power = Math.max(...s.torque.map(([n, q]) => (n * q) / 9549));
    const away = this.away();
    const best = away ? read(BEST + this.list(undefined, away.best[away.parts ? this.part(away.id, away.parts.length) : 0]), null) : this.best;
    const cups = f.mode === 'cup' ? (away ? this.bestThere(away, 'cup') || 0 : this.cups) : 0;
    const said = f.mode === 'cup' ? ['', 'The cup is yours here, in silver', 'The cup is yours here, in gold'][cups] : f.mode === 'battle' || (away && f.mode === 'free') ? '' : (best && best.total ? `Best here: ${mark(best.total)}, ${best.grade}` : '');
    return {
      tag: away ? away.name : this.C.name,
      title: s.name,
      /* (there is a prize for the last of the rivals, and this is where it is said) */
      line: cups === 1 ? 'Lose to none of the three and the cup is gold.' : (f.mode === 'cup' || (f.mode === 'battle' && f.skill === SKILLS.length - 1)) && !f.rainbow ? 'Beat Legend and your smoke turns rainbow.' : SAID[f.car],
      bars: [['Power', power / 430, '#f0567f'], ['Quick to turn', 1.9 - s.inertia / 1500, '#ffb03a']],
      best: said,
      rows,
      go: { label: this.shut() ? LOCKED_GO : 'Drive', act: () => this.press() },
      more: [
        ...(this.parts && this.env.swap && !this.dh.only && (!this.dh.own || this.dh.raceable) ? [{ label: 'Race cars', act: () => this.env.swap(this.dh.own ? 'race' : '') }] : []),
        ...(this.env.onFilm ? [{ label: this.dh.own && !this.dh.films ? 'Fly the quad' : 'Film it', act: () => this.env.onFilm() }] : []),
      ],
      lists: { list: (away ? null : BOARDS[this.C.id]) || (listFor(away ? away.id : this.C.id) || {}).id || FREE.drift, way: this.willHelp() ? 'assist' : 'manual' },
      keys: this.help(),
      howto: this.howTo(),
    };
  }

  /* Every button there is, and the lesson, a press from the set up page. */
  howTo() {
    const kind = this.holding();
    const f = this.prefs;
    return {
      kind: kindName(kind),
      list: () => [
        ...carButtons(this.rig, 'drift', kind, !f.auto),
        ...(kind === 'keys' && f.mode === 'free' ? [[tr('Watch your film'), 'F']] : []),
      ],
      learn: this.friends() || this.shut() ? null : () => {
        teachAgain(f);
        this.begin(f.mode === 'battle' || f.mode === 'cup' ? 'run' : f.mode);
      },
      skip: this.friends() || !lessonFor(DRIFT_MOVES, f, drove) ? null : () => {
        lessonFor(DRIFT_MOVES, f, drove).finish();
        write(PREFS, f);
      },
      change: this.hasTouch ? null : () => this.controls(),
    };
  }

  /* What they are holding while nothing has been touched yet. */
  holding() {
    const kind = drivenWith(this.rig, this.wheel);
    if (kind === 'keys' && this.hasTouch) {
      return 'touch';
    }
    return kind === 'keys' && this.rig.cfg.use !== 'keys' && this.env.keyboard && !this.env.keyboard() ? 'radio' : kind;
  }

  /*
   * THE LESSON (../lesson.js), on a first drive alone: a room has a round to
   * run, and a tandem has somebody to chase. What the hands ask for is
   * `this.ask`, as it was before the help had it.
   */
  school() {
    this.dropCard();
    this.lesson = this.friends() || this.pair ? null
      : lessonFor(this.prefs.help === true && this.inHand() !== 'wheel' ? DRIFT_MOVES : DRIFT_OWN_MOVES, this.prefs, drove);
    return Boolean(this.lesson);
  }

  /* A LONG STRAIGHT is not a rest: what can be done with one is said on the
   * first two of them, once the lesson is over, to whoever has not done it. */
  swings(dt) {
    this.swingT = (this.swingT || 0) - dt;
    const { me, C } = this;
    if (this.swingT > 0 || this.sweep.on || this.sweep.saidMs > 0 || this.prefs.swung > 1 || this.lesson || this.pair || me.judge.sliding || me.car.speed < 14 || C.half < 4) {
      return;
    }
    this.swingT = 0.5;
    for (let q = 0; q < 170; q += 4) {
      if (Math.abs(C.k[C.wrap(Math.round((me.on.s + q) / C.ds))]) > 0.005) {
        return;
      }
    }
    this.swingT = 25;
    this.prefs.swung += 1;
    write(PREFS, this.prefs);
    this.say('A long straight!', 'Hand brake, then steer left, right, left', '', 3200);
  }

  /* ROUND AND ROUND ON THE SPOT (./donut.js), in free drive: counted out loud,
   * and offered to whoever stops and has never done one. */
  donuts(dt) {
    const D = this.donut;
    const n = D.rounds;
    if (n > 0 && n !== this.rounds) {
      this.say(n === 1 ? 'Donut!' : `Donut x${n}`, '', 'good', 1100);
      if (this.sound) {
        this.sound.event('good');
        this.cheer(n % 3 === 0);
      }
    }
    if (this.rounds && !D.on && this.rounds > this.prefs.donuts) {
      if (this.rounds > 1 && this.prefs.donuts > 0) {
        this.say(`Donut x${this.rounds}`, 'New best!', 'good', 1900);
      }
      this.prefs.donuts = this.rounds;
      write(PREFS, this.prefs);
    }
    this.rounds = D.on ? n : 0;
    this.stopped = this.me.car.speed < 1.5 ? (this.stopped || 0) + dt : Math.min(0, this.stopped || 0);
    if (this.stopped > 1.2 && !this.prefs.donuts && !this.lesson && !D.on && this.C.half > DONUT_ROOM) {
      this.stopped = -25;
      this.say('Try a donut', 'Gas, steer all the way and pull the hand brake', '', 3600);
    }
  }

  /*
   * THE FAST ONES (`fast` in ./course.js) look like more straight from the
   * driver's seat, and are the best slide of a lap for whoever throws the car in
   * before they come. So each is called ahead, the first two times it is met,
   * and what it was gone round at is said on the way out.
   */
  sweeps(dt) {
    const Q = this.sweep;
    const { C, me } = this;
    Q.saidMs -= dt;
    Q.ms -= dt;
    if (Q.ms > 0 || this.state !== 'run' || this.mode === 'free' || !me.on || (this.mode === 'battle' && !this.leading)) {
      return;
    }
    Q.ms = 60;
    const v = me.car.speed;
    const J = me.judge;
    let on = null;
    for (const c of C.corners) {
      if (!c.fast) {
        continue;
      }
      const to = C.closed ? wrapS(C, c.s0 - me.on.s) : c.s0 - me.on.s;
      const in0 = C.closed ? wrapS(C, me.on.s - c.s0) : me.on.s - c.s0;
      if (in0 >= 0 && in0 < c.length + 12) {
        on = c;
      } else if (to > v * 0.9 && to < v * 1.9 && v > 14 && !J.sliding && Q.near !== c && (Q.told[c.i] || 0) < 2) {
        Q.near = c;
        Q.told[c.i] = (Q.told[c.i] || 0) + 1;
        this.say(c.dir > 0 ? 'Fast right!' : 'Fast left!', 'Throw it in early and stay on the gas', 'good', 1700);
      }
    }
    if (on && J.sliding && Math.abs(me.car.slip) > 0.3) {
      Q.held += 0.06;
      Q.top = Math.max(Q.top, v);
    }
    if (!on && Q.on) {
      if (Q.held > 0.9 && Q.top > 25) {
        Q.said = trf('Sideways at {0} km/h', Math.round(Q.top * 3.6));
        Q.saidMs = 1500;
        this.say(Q.said, '', 'good', 1500);
        if (this.sound) {
          this.cheer(true);
        }
      }
      Q.held = 0;
      Q.top = 0;
      Q.near = null;
    }
    Q.on = on;
  }

  teach(dt) {
    const L = this.lesson;
    const A = this.ask;
    if (this.state !== 'run' && this.state !== 'wait') {
      this.dropCard();
      return;
    }
    L.gas = A.throttle;
    L.steer = A.steer;
    L.hand = A.hand;
    L.who = handsNow(L, this.hands.src, this.rig, this.hasTouch, !this.env.keyboard || this.env.keyboard());
    L.easy = this.prefs.help === true && L.who !== 'wheel';
    /* rolling to a stop with nothing held: "keep it sliding" is not true of
     * that, and what is wanted first is the gas */
    L.waiting = this.state === 'run' && A.throttle < 0.1 && this.me.car.speed < (L.waiting ? 7 : 5.5);
    if (dt > 0 && L.look(this, dt)) {
      write(PREFS, this.prefs);
      if (this.sound) {
        this.sound.event('good');
      }
    }
    if (L.over) {
      this.dropCard();
      this.lesson = null;
      return;
    }
    if (this.hud) {
      if (!this.card) {
        this.card = new LessonCard(this.hud.box, this.hud.box, L.moves, () => {
          this.lesson.finish();
          this.lesson = null;
          this.dropCard();
          write(PREFS, this.prefs);
        });
        this.capped = (key) => capOf(this.rig, 'drift', this.lesson.who, key);
      }
      this.card.show(L, this, this.capped);
    }
  }

  dropCard() {
    if (this.card) {
      this.card.drop();
      this.card = null;
    }
  }

  /* The best on the stretch that is picked, on a circuit that is not up. */
  bestThere(q, what) {
    const b = read(BEST + this.list(undefined, q.best[q.parts ? this.part(q.id, q.parts.length) : 0]), null);
    return b && Number.isFinite(b[what]) ? b[what] : null;
  }

  /* What the pause's rows are set to now, by what each does. */
  pauseValues() {
    return {
      keys: ['', 'keys', 'mouse', 'touch', 'radio'].includes(this.hands.src),
      'ride-cam': this.camFriend ? 'A friend' : CAM_NAMES[this.prefs.cam],
      'ride-assists': this.prefs.help ? 'On' : 'Off',
      'ride-mode': this.prefs.help ? helpOf(this.prefs.help)[1] : false,
      'ride-steady': this.prefs.auto ? 'Automatic' : 'Manual',
      'ride-ghost': this.prefs.ghost ? 'On' : 'Off',
    };
  }

  /* In a room the others are the rivals: there is no battle with a bot. */
  modes() {
    if (this.dh.freeOnly) {
      return [MODES[3]];
    }
    return this.friends() ? [MODES[3], MODES[0]] : MODES;
  }

  rows() {
    const f = this.prefs;
    const all = this.modes();
    if (!all.some((q) => q[0] === f.mode)) {
      f.mode = all[0][0];
    }
    const m = all.find((q) => q[0] === f.mode);
    const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
    const paints = DRIFT_BODIES[f.car].liveries;
    const smokes = f.rainbow ? SMOKES.length : RAINBOW;
    const rows = [
      { name: 'Car', value: DRIFT_CARS[f.car].name, turn: (d) => this.car(CARS[(CARS.indexOf(f.car) + d + CARS.length) % CARS.length], f.livery) },
      {
        name: 'Paint',
        value: paints[f.livery].name,
        paints: paints.map((L) => `linear-gradient(90deg, ${hex(L.body)} 55%, ${hex(L.accent)} 55%)`),
        paint: f.livery,
        turn: (d) => this.car(f.car, f.livery + d),
      },
      {
        name: 'Smoke',
        value: SMOKES[f.smoke][0],
        paints: SMOKES.slice(0, smokes).map((q) => q[1]),
        paint: f.smoke,
        turn: (d) => {
          f.smoke = (f.smoke + d + smokes) % smokes;
          /* the seat has it in its mirrors */
          this.unseat();
        },
      },
      {
        name: 'Mode',
        value: this.cup && !this.away() && this.cup.at ? `Cup, race ${this.cup.at + 1} of ${SKILLS.length}` : m[1],
        small: m[2],
        turn: (d) => {
          const i = all.findIndex((q) => q[0] === f.mode);
          f.mode = all[(i + d + all.length) % all.length][0];
          this.relay();
          this.nextCup();
        },
      },
    ];
    const away = this.away();
    const roads = this.friends() ? [] : this.tracks();
    if (roads.length) {
      /* the one it stands on may not be one of them: see shut */
      const i = roads.findIndex((q) => q.id === (this.track || this.dh.id));
      rows.unshift({
        name: 'Track',
        value: i < 0 ? this.C.name : roads[i].name,
        small: i < 0 ? 'In webFPV on Steam' : '',
        turn: roads.length > 1 || i < 0 ? (d) => {
          this.track = roads[(Math.max(i, d > 0 ? i : 0) + d + roads.length) % roads.length].id;
        } : null,
        open: () => this.pickTrack(),
      });
    }
    if (away && away.parts) {
      const n = away.parts.length;
      const i = this.part(away.id, n);
      rows.push({
        name: 'Stretch',
        value: f.mode === 'free' ? 'The whole lap' : away.parts[i],
        turn: (d) => {
          f.part = { ...f.part, [away.id]: (i + d + n) % n };
        },
      });
    } else if (!away && this.parts) {
      const free = f.mode === 'free';
      const n = this.parts.length;
      const i = this.part();
      rows.push(this.dh.own ? this.wayRow(free, n, i) : {
        name: 'Stretch',
        value: this.C.part,
        small: free ? `${(this.C.length / 1000).toFixed(1)} km${n > 1 ? `, from ${this.parts[i]}` : ''}` : longOf(this.C),
        turn: (d) => {
          f.part = { ...f.part, [this.dh.id]: (i + d + n) % n };
          this.relay();
        },
      });
    }
    if (f.mode === 'battle') {
      const met = this.rivalry.of(f.skill);
      rows.push({
        name: 'Rival',
        value: SKILLS[f.skill].name,
        small: `${tr((away ? this.bestThere(away, 'beat') ?? -1 : this.wins) >= f.skill ? 'Beaten here' : 'Not beaten here yet')}${met.won + met.lost ? `. ${trf('You {0}, them {1}', met.won, met.lost)}` : ''}`,
        turn: (d) => {
          f.skill = (f.skill + d + SKILLS.length) % SKILLS.length;
        },
      });
    }
    if (f.mode === 'free' && this.C.closed && !this.C.none && !this.friends()) {
      rows.push({
        name: 'Company',
        value: f.pal ? SKILLS[f.pal - 1].name : 'Nobody',
        small: f.pal ? 'Goes round with you: follow, or lead' : 'The track to yourself',
        turn: (d) => {
          f.pal = (f.pal + d + SKILLS.length + 1) % (SKILLS.length + 1);
          this.pal = this.company('free');
        },
      });
    }
    const h = helpOf(f.help);
    rows.push({
      /* (how much of it is on the road and in the pause: the page has no room
       * on a phone for a row more) */
      name: 'Assists',
      value: h[0] ? 'On' : 'Off',
      small: h[2],
      keep: true,
      turn: () => {
        f.help = h[0] ? false : f.helpOn;
        this.recall();
      },
    }, {
      name: 'Gears',
      value: f.auto ? 'Automatic' : 'Manual',
      small: f.auto ? '' : this.rig.hints(drivenWith(this.rig, this.wheel), 'down', 'up'),
      turn: () => {
        f.auto = !f.auto;
        this.me.car.auto = f.auto;
      },
    });
    if (this.dh.hours && !away) {
      const { list } = this.dh.hours;
      const hour = this.hour();
      const said = HOUR_NAMES[hour] || OWN_HOUR[this.dh.id] || 'Midday';
      rows.push({
        name: 'Light',
        value: said,
        small: said === 'Night' || said === 'Dusk' ? 'Headlights on' : '',
        turn: (d) => {
          f.hour = list[(list.indexOf(hour) + d + list.length) % list.length];
          this.setLight();
        },
      });
    }
    const w = this.wheel;
    if (!this.hasTouch || (w && w.ready) || this.pad()) {
      rows.push(controlsRow(this.rig, w, () => this.controls()));
    }
    if (!this.hasTouch) {
      rows.push(seatRow(() => this.controls(null, 'view')));
    }
    return rows;
  }

  /* On a map a player made: which way round it, or where a free drive of all
   * of it begins. */
  wayRow(free, n, i) {
    const { C, dh } = this;
    const w = C.way;
    const long = `${Math.round(C.length / 10) * 10} m`;
    return {
      name: free ? 'Start on' : 'Where',
      value: C.part,
      small: dh.freeOnly || dh.refused ? dh.why : (free ? 'Then go anywhere on the map' : (w && w.of ? `${w.by} of ${w.of} gates, ${long}` : `${C.corners.length} ${C.corners.length === 1 ? 'bend' : 'bends'}, ${long}`)),
      ...(n > 1 ? {
        turn: (d) => {
          this.prefs.part = { ...this.prefs.part, [dh.id]: (i + d + n) % n };
          this.relay();
        },
      } : {}),
    };
  }

  /* The steering wheel, and the page that sets it up. */
  async wake() {
    if (!this.wheel) {
      const m = await import('../../input/wheel.js');
      this.wheel = m.theWheel();
      this.rig.wheel = this.wheel;
      await this.wheel.wake();
    }
    return this.wheel;
  }

  /* The Controls page, over the garage or over the pause. */
  async controls(then = null, tab = '') {
    if (this.paging) {
      return;
    }
    const garage = this.state === 'garage';
    this.paging = true;
    try {
      const m = await import('../../ui/controlspage.js');
      if (this.over || garage !== (this.state === 'garage') || (then && !this.env.onPause())) {
        this.paging = null;
        if (then) {
          then();
        }
        return;
      }
      /* one page at a time: this one shuts, and is back on the same row */
      const at = garage && this.sheet ? this.sheet.at : null;
      if (garage && this.sheet) {
        this.sheet.close();
        this.sheet = null;
      }
      if (this.wheel) {
        this.wheel.calm();
      }
      this.prefs.keep = () => write(PREFS, this.prefs);
      this.paging = m.openControls(this.root, {
        rig: this.rig,
        game: 'drift',
        wheel: () => this.wake(),
        set: this.wheel,
        seat: this.prefs,
        peek: (w) => this.peekAt(w),
        tab,
        done: () => {
          this.paging = null;
          this.dropCard();
          this.hands.src = '';
          this.wheelWas = null;
          if (then) {
            then();
          } else if (this.state === 'garage' && !this.over) {
            this.sheets(at);
          }
        },
      });
    } catch (e) {
      this.paging = null;
      /* it never came: the pause under it has let go of its pad till then */
      if (then) {
        then();
      }
      if (this.state === 'garage' && !this.sheet) {
        this.sheets();
      }
    }
  }

  /* The eye in the driver's seat while the Controls page sets it up. */
  peekAt(w) {
    if (!w) {
      whole();
    }
    if (Boolean(w) !== Boolean(this.peek)) {
      this.cams.cut();
    }
    this.peek = w;
  }

  /* The car as it stands, or, while the slider for it is moved, as it would be
   * in a slide: how far the head looks round is nothing to see at a stand. */
  peekPose(p) {
    if (this.peek.show !== 'glance' && this.peek.show !== 'head') {
      return p;
    }
    const q = this.peekP || (this.peekP = []);
    for (let i = 0; i < p.length; i += 1) {
      q[i] = p[i];
    }
    const a = Math.atan2(p[4], p[3]) + 0.7;
    q[P.speed] = 14;
    q[P.vx] = Math.cos(a) * 14;
    q[P.vz] = Math.sin(a) * 14;
    return q;
  }

  help() {
    const { rig } = this;
    const kind = drivenWith(rig, this.wheel);
    const on = rig.hints(kind, 'hand', 'clutch', 'view', 'restart', 'help', 'less', 'steady', 'ghost', 'pause');
    if (kind === 'stick' || (OWN[kind] && rig.changed(kind))) {
      return `${tr(OWN[kind])}\n${on}`;
    }
    if (kind === 'mouse') {
      return `${tr(MOUSE_SAYS)}\n${on}`;
    }
    if (kind === 'wheel') {
      return `${tr(this.cabinet() ? TIPS.wheel[0] : 'Turn in, pull the hand brake, let the wheel run round into the slide and catch it with the gas.')}\n${rig.hints(kind, 'up', 'view', 'restart', 'pause')}`;
    }
    if (this.hasTouch) {
      return 'Drag on the left to steer. Hold Gas on the right.\nHold Hand to throw the tail out, then steer the way you slide.';
    }
    if (kind === 'pad') {
      return `${tr('Triggers for gas and brake, left stick steers.')}\n${on}`;
    }
    if (rig.cfg.use !== 'keys' && this.env.keyboard && !this.env.keyboard()) {
      return 'Throttle is gas and roll steers. Pitch back brakes,\npitch forward is the hand brake. R restart, V camera, X assists, L gears, G ghost.';
    }
    return 'W gas, S brake, A and D steer, Space hand brake,\nShift clutch. R restart, V camera, X assists, L gears, G ghost.';
  }

  /* ---------------------------------------------------------------- */
  /* A run                                                             */
  /* ---------------------------------------------------------------- */

  begin(mode = this.prefs.mode, together = false) {
    if (this.state === 'garage' && this.away()) {
      then = true;
      write(PREFS, this.prefs);
      this.env.toTrack(this.track, 'drift');
      return;
    }
    if (this.shut()) {
      offer({ game: 'drift', track: this.dh.id, free: Boolean(this.env.toTrack) }).then((v) => {
        if (v === 'free' && this.sheet) {
          this.env.toTrack(FREE.drift, 'drift');
        }
      });
      return;
    }
    this.nextCup(mode === 'cup');
    this.cupWon = 0;
    this.stuck = false;
    this.mode = mode === 'cup' ? 'battle' : mode;
    this.pal = this.company(mode);
    this.round = 0;
    this.score = [null, null];
    /* another battle, another way of driving it: never the one before, but for
     * a rival it has just worked for (./rivalry.js) */
    this.manner = this.caller ?? this.rivalry.manner(this.skill, MANNERS.length, this.manner);
    this.caller = null;
    this.grid(together);
  }

  /* The big button of a page: the same, and whoever has not been met yet is met
   * first (./meet.js). */
  press() {
    this.begin();
    if (!this.hud || this.state !== 'wait' || this.friends()) {
      return;
    }
    if (this.mode !== 'battle') {
      const { view } = this.dh;
      const T = TRACKS.drift.find((t) => t.map === this.dh.id);
      if (view && T && !toured.has(T.id)) {
        toured.add(T.id);
        this.meet.track(view, this.hud.picture(), {
          kicker: T.level, name: T.name, says: T.line, tally: T.facts.map((f) => tr(f)).join(', '),
        });
      }
      return;
    }
    if (this.met === this.skill) {
      return;
    }
    this.met = this.skill;
    const { won, lost } = this.rivalry.of(this.skill);
    const spec = DRIFT_CARS[this.prefs.car];
    this.meet.rival({
      hat: MANNERS[this.manner].hat,
      name: SKILLS[this.skill].name,
      says: this.greeting,
      tally: won + lost ? trf('You {0}, them {1}', won, lost) : '',
    }, { name: spec.name, says: SAID[this.prefs.car] });
    /* said once, and not again in the corner */
    this.greeting = '';
  }

  /* Under the score: what there is to beat, or what this is. */
  underLine() {
    if (this.mode === 'run') {
      return this.best && this.best.total ? `Best ${mark(this.best.total)}, ${this.best.grade}` : 'First run';
    }
    if (this.mode === 'battle') {
      return this.leading ? 'You lead' : 'You chase';
    }
    return this.hasTouch || !['', 'keys', 'mouse'].includes(this.hands.src) ? 'Free drive' : 'F: watch your film';
  }

  /*
   * WHERE A ROOM'S CARS STAND. Everybody sat on the start line's one spot, and
   * two cars on one spot do not come apart on full gas. So they line up two
   * abreast behind it, in the order of who they are in the room, which every
   * page knows the same without being told; coming back on their own, the first
   * of those places nobody is standing in. On a stretch of a circuit the road
   * behind the line is the circuit's (C.before); where there is none, the ones
   * at the back share a place with somebody, and drive out of it.
   */
  place(n) {
    const { C } = this;
    let back = Math.floor(n / 2) * ROW;
    const d = n % 2 ? ABREAST : -ABREAST;
    const first = C.startS - 0.5;
    if (!C.closed && back > first) {
      if (C.before) {
        return { ...C.before(back - C.startS, d), s: 0, d };
      }
      back = (Math.floor(n / 2) % (1 + Math.floor(first / ROW))) * ROW;
    }
    const s = wrapS(C, C.startS - back);
    return { ...at(C, s, d, {}), s, d };
  }

  lineUp(together) {
    const { me, C } = this;
    const who = this.friends() && this.env.seat ? this.env.seat() : null;
    if (!who) {
      me.seat(C.startS, 0);
      return;
    }
    const here = this.dh.guests.list.filter((g) => g.on && g.id >= 0);
    const all = new Set([who.you, ...here.map((g) => g.id), ...(this.env.mates ? this.env.mates(true).map((m) => m.id) : [])]);
    let n = [...all].sort((a, b) => a - b).indexOf(who.you) % PLACES;
    if (!together) {
      for (let k = 0; k < PLACES; k += 1) {
        const p = this.place((n + k) % PLACES);
        if (!here.some((g) => (g.x - p.x) ** 2 + (g.z - p.z) ** 2 < 14)) {
          n = (n + k) % PLACES;
          break;
        }
      }
    }
    const p = this.place(n);
    me.seat(p.s, p.d, 0, p);
  }

  /* This car has been put somewhere: whoever it has been put in the middle of
   * is not there to be hit until it has once been clear of them. */
  putDown() {
    for (const g of this.dh.guests.list) {
      g.clear = false;
    }
    if (this.traffic) {
      this.traffic.putDown();
    }
  }

  /* Who the map's traffic has to look out for, the driver first. */
  about() {
    const all = this.abouts || (this.abouts = []);
    all.length = 0;
    all.push(this.me.car);
    if (this.pair) {
      all.push(this.them.car);
    }
    for (const g of this.dh.guests.list) {
      if (g.on) {
        all.push(g);
      }
    }
    return all;
  }

  /* Whether a friend's car can be run into. */
  solid(g) {
    if (!g.on) {
      return false;
    }
    if (!g.clear) {
      const { car } = this.me;
      const dx = car.x - g.x;
      const dz = car.z - g.z;
      const f = Math.abs(dx * g.hx + dz * g.hz);
      const r = Math.abs(-dx * g.hz + dz * g.hx);
      g.clear = f > 4.8 || r > 2.2;
      /* and a car across another is longer sideways than it is wide */
      if (g.clear && f <= 4.8 && r < 3.4 && Math.abs(car.hx * g.hx + car.hz * g.hz) < 0.9) {
        g.clear = false;
      }
    }
    /* somebody stood still in a judged run is reading their results */
    return g.clear && !(this.mode === 'run' && g.still > 2);
  }

  /* Onto the line, for whichever run it is. `together` when a whole room is. */
  grid(together = false) {
    this.take.close();
    if (this.meet) {
      this.meet.stop();
    }
    const kit = kitOf(this.prefs.car, this.prefs.livery);
    if (kit !== this.toldKit || this.prefs.smoke !== this.toldSmoke) {
      this.toldKit = kit;
      this.toldSmoke = this.prefs.smoke;
      this.tellMs = 0;
    }
    const { C, me } = this;
    const battle = this.mode === 'battle';
    const duel = this.pair;
    this.leading = battle ? this.round % 2 === 0 : !duel;
    if (battle) {
      me.seat(wrapS(C, C.startS - (this.leading ? 0 : GRID_GAP)), 0);
    } else {
      this.lineUp(together);
    }
    this.putDown();
    if (this.traffic) {
      /* and the road is closed for a battle: a rival has no eyes for a van */
      this.traffic.show(null);
      this.traffic.back(battle);
    }
    me.judge.reset();
    if (!this.splits || this.splits.C !== C) {
      this.splits = new Splits(C);
    }
    this.splits.start(null);
    this.splitMs = 0;
    this.hud.fresh();
    this.hold.reset();
    this.donut.reset();
    this.felt.reset();
    this.stopped = 0;
    this.aid.free = this.mode === 'free';
    this.aid.reset();
    this.helped = false;
    this.urged = {
      ms: 0, bend: 0, gone: 0, over: false,
    };
    /* what is known of the fast bends: those called, and the one it is in */
    this.sweep = {
      ms: 0, told: (this.sweep && this.sweep.C === this.C && this.sweep.told) || [], C: this.C, near: null, on: null, held: 0, top: 0, said: '', saidMs: 0,
    };
    this.passed = false;
    this.passedMs = 0;
    this.late = false;
    this.toldLate = false;
    this.homeMs = 0;
    this.noseMs = 0;
    this.wrongMs = 0;
    this.aided = false;
    this.recall();
    if (duel) {
      const t = this.rival();
      t.seat(wrapS(C, C.startS - (battle ? (this.leading ? GRID_GAP : 0) : -GRID_GAP)), 0);
      t.judge.reset();
      this.bot.reset();
      this.idleMs = 0;
      this.bot.plan = this.leading ? this.bot.behind : this.bot.ahead;
      this.aid.chase(this.leading ? null : this.bot.plan);
      this.drawn.them.visible = true;
      this.drawn.them.put(t.draw(0));
    } else {
      this.aid.chase(null);
      if (this.them) {
        this.drawn.them.visible = false;
      }
    }
    this.crown(0);
    this.crashes.start(duel ? [0, 1] : [0]);
    /* the road keeps what was laid on it by the runs before */
    this.fx.clear();
    this.paper.clear();
    this.cams.cut();
    this.take.clear();
    if (this.dh.back) {
      this.dh.back.clear();
    }
    this.runMs = 0;
    this.outMs = 0;
    this.slow = false;
    this.held = true;
    this.countSaid = 0;
    this.count = battle ? COUNT_MS : 0;
    this.state = 'wait';
    this.wing.home();
    this.wing.glow(this.dh.light.night);
    if (duel || this.friends()) {
      this.shadows(14, 9, 3);
    } else {
      this.shadows(10, 6.5, 2.5);
    }
    this.ghostRun = this.mode === 'run' && this.prefs.ghost && !this.friends() ? this.readGhost() : null;
    if (!this.ghostRun) {
      this.hideGhost();
    }
    this.warm();
    const H = this.hud;
    if (!H) {
      return;
    }
    H.rehearse();
    if (this.sheet) {
      this.sheet.close();
      this.sheet = null;
    }
    H.panel.hidden = true;
    closePadRow(H.panel);
    H.text('credit', H.credit, '');
    H.playing(true);
    this.chipped();
    H.last.on = null;
    H.slide.classList.remove('is-on');
    H.vs.hidden = !duel;
    H.mir.hidden = !duel || !this.leading;
    H.box.classList.toggle('is-led', !H.mir.hidden);
    H.box.classList.toggle('is-room', this.friends());
    H.score.hidden = false;
    this.underMs = 0;
    this.mate = null;
    this.mateMs = 0;
    H.text('under', H.under, this.underLine());
    if (duel) {
      this.titled();
      H.gapBar.hidden = false;
      this.banter = this.banter || new Banter();
      this.banter.start(MANNERS[this.manner].id);
      this.greeting = battle ? this.rivalry.greets(this.skill) : '';
    }
    H.says('');
    H.tip.textContent = battle
      ? `${this.cup && this.leading ? `${tr(`Cup, race ${this.cup.at + 1} of ${SKILLS.length}`)}\n` : ''}${tr(this.leading ? 'You lead. Take the line, and be sideways early.' : 'You chase. Copy the angle and stay on the door, and do not hit it.')}\n${tr(MANNERS[this.manner].says)}`
      : this.tip();
    H.tip.hidden = this.school();
  }

  /* Who is where, on the card. */
  titled() {
    const H = this.hud;
    const { name } = SKILLS[this.skill];
    H.text('vsName', H.vsName, this.leading ? `${name} is chasing` : `Stay on ${name}`);
  }

  /* COMPANY changes places as they pass each other: whoever is in front leads.
   * `gap` is how far along the road they are in front, m, the short way round.
   * It is a moment before it counts, or two side by side would swap and swap. */
  beside2(gap, dt) {
    const { bot, me } = this;
    this.passed = this.leading ? gap > 1.2 : gap < -1.2;
    this.pastMs = this.passed ? (this.pastMs || 0) + dt * 1000 : 0;
    if (this.pastMs > 800) {
      this.pastMs = 0;
      this.passed = false;
      this.leading = !this.leading;
      bot.plan = this.leading ? bot.behind : bot.ahead;
      this.horn.ask(this.sound);
      this.aid.chase(this.leading ? null : bot.plan);
      const H = this.hud;
      if (H) {
        this.titled();
        H.mir.hidden = !this.leading;
        H.box.classList.toggle('is-led', this.leading);
      }
    }
    /* somebody doing donuts is gone round, and not queued behind */
    this.idleMs = me.car.speed < 3 ? this.idleMs + dt * 1000 : 0;
    const past = this.idleMs > 1200 && gap > -45 && gap < 8;
    const side = me.on.d > 0 ? -1 : 1;
    bot.aside += clamp((past ? side * Math.max(0, 3.1 - Math.abs(me.on.d)) : 0) - bot.aside, -dt * 2.4, dt * 2.4);
    /* in front, and out of sight round the next bend but one: they ease off
     * till they are caught, and by more than a rival would */
    const ease = this.leading ? 0 : clamp((gap - 12) / 60, 0, 1) * 0.55;
    bot.wait += clamp(ease - bot.wait, -0.3 * dt, 0.14 * dt);
  }

  /* What is said on the line: how it is driven with this much help, and under
   * that the hand brake, the camera and the way back to here, which nobody on
   * Assisted was ever told there were. */
  tip() {
    const who = this.inHand();
    const kind = drivenWith(this.rig, this.wheel);
    const moved = (who === 'keys' || who === 'pad') && this.rig.changed(who);
    let how = tr(TIPS[moved ? 'other' : who][this.prefs.help === true && who !== 'wheel' ? 0 : 1]);
    if (this.mode === 'free' && this.C.half > DONUT_ROOM) {
      how += `\n${tr('From a stop: gas, all of the steering and the hand brake is a donut.')}`;
    }
    if (who === 'touch') {
      return `${how}\n${tr('Hand is the hand brake. Camera and Restart are at the top.')}`;
    }
    return this.holding() === 'radio' ? `${how}\n${tr('Stick forward')}: ${tr('Hand brake')}, ${this.rig.hints('keys', 'view', 'restart')}` : `${how}\n${this.rig.hints(kind, 'hand', 'view', 'horn', 'restart')}`;
  }

  /* What is in the driver's hands, as the page's words have it. */
  inHand() {
    if (this.hands.src === 'wheel') {
      return 'wheel';
    }
    const kind = drivenWith(this.rig, this.wheel);
    if (kind === 'wheel' || kind === 'pad') {
      return kind;
    }
    if (this.hasTouch) {
      return 'touch';
    }
    return kind === 'keys' && (this.rig.cfg.use === 'keys' || !this.env.keyboard || this.env.keyboard()) ? 'keys' : 'other';
  }

  /* Whether the set up page is what is up: the pause over it has no run to
   * start again and no set up to go to. */
  onSetUp() {
    return this.state === 'garage';
  }

  restart() {
    if (this.state === 'garage') {
      return;
    }
    if (this.lesson && this.state === 'run' && this.lesson.did('again')) {
      write(PREFS, this.prefs);
    }
    if (this.mode === 'free' && this.state === 'run' && this.dh.back) {
      this.putBack();
      return;
    }
    if (this.mode === 'free' && this.state === 'run' && !this.spent()) {
      /* put back on the road where it is, pointing along it */
      const s = this.me.on.s;
      this.me.seat(s, 0, 0);
      this.putDown();
      this.hold.reset();
      this.me.judge.lose('back');
      this.me.judge.events.length = 0;
      this.crashes.whole(0, this.runMs);
      this.cams.cut();
      return;
    }
    if (this.mode === 'battle') {
      /* the pair of runs is the battle: half of one is not driven again until
       * it comes out right, and a cup's is one lost */
      if (this.cup && this.state === 'run') {
        this.cupped(false);
      }
      this.begin(this.cup ? 'cup' : 'battle');
      return;
    }
    this.grid();
  }

  /* At the foot of a road that does not come round again there is a barrier and
   * nothing to do: put back where it was, a car had its nose to that barrier
   * for good. From there it is the top again, by R or by standing about. */
  spent() {
    const { C, me } = this;
    return !C.closed && !C.none && !this.dh.back && me.on.s > C.length - FOOT;
  }

  /* On a map with no edge to it: back on the last place that was good to
   * stand on, or on the way there is, or where it all began. */
  putBack() {
    const { me, C, dh } = this;
    const p = dh.back.take(me.car, this.clock);
    if (p) {
      me.car.world.ground.forget(p.y);
      me.car.reset(p);
      me.on.i = -1;
      find(C, me.car.x, me.car.z, me.on, true);
    } else {
      me.seat(C.none ? 0 : me.on.s, 0, 0);
    }
    this.putDown();
    this.hold.reset();
    me.judge.lose('back');
    me.judge.events.length = 0;
    this.crashes.whole(0, this.runMs);
    this.stuckMs = 0;
    this.cams.cut();
  }

  /* Watched while it is driven there: where it could be put back, and
   * whether it is off the map, or on its side and going nowhere. */
  mind(dt) {
    const { me, dh } = this;
    const { car } = me;
    if (dh.back) {
      dh.back.see(dt, car, me.hit.n > 0 || car.tumble.on);
    }
    /* Where a car ends is where it ends: on its roof, on its side or leaning
     * on a wall. It is left there long enough to be seen, and then put on
     * the road again. */
    this.stuckMs = car.tumble.on && car.speed < 1.5 ? (this.stuckMs || 0) + dt * 1000 : 0;
    this.overMs = car.tumble.on ? (this.overMs || 0) + dt * 1000 : 0;
    /* and down a bank with its wheels spinning it gets nowhere either */
    const { on } = me;
    const out = this.state === 'run' && this.mode !== 'free' && !car.tumble.on && Math.abs(on.d) > this.C.half + DITCH;
    if (!out || Math.abs(me.went - this.ditchAt) > 12) {
      this.ditchAt = me.went;
      this.ditchMs = 0;
    }
    this.ditchMs += dt * 1000;
    /* and between the edge and a wall, nearer than that, one that leans on the
     * wall with the wheel hard over spins and stays: gas or brake on, and
     * nowhere for as long */
    if (this.state !== 'run' || this.mode === 'free' || car.speed > 1.5 || Math.abs(on.d) < this.C.half) {
      this.leanMs = 0;
    } else if (me.input.throttle > 0.3 || me.input.brake > 0.3) {
      this.leanMs = (this.leanMs || 0) + dt * 1000;
    }
    const ditched = this.ditchMs > DITCH_MS || this.leanMs > DITCH_MS;
    this.footMs = this.mode === 'free' && this.state === 'run' && car.speed < 3 && this.spent() ? (this.footMs || 0) + dt * 1000 : 0;
    if (this.footMs > FOOT_MS && !this.friends()) {
      this.footMs = 0;
      this.grid();
      return;
    }
    if (this.stuckMs > LIES_MS || this.overMs > DOWN_MS || ditched || (dh.gone && dh.gone(car))) {
      if (this.mode === 'free' && dh.back) {
        this.putBack();
      } else {
        me.seat(me.on.s, 0, 0);
        this.putDown();
        this.hold.reset();
        me.judge.lose('back');
        if (this.mode === 'free') {
          this.crashes.whole(0, this.runMs);
        }
        this.stuckMs = 0;
        this.overMs = 0;
        this.ditchMs = 0;
        this.leanMs = 0;
        this.cams.cut();
        if (ditched) {
          this.say('Back on the track', '', '', 1200);
        }
      }
    }
  }

  /* How much of the run a car has driven, give or take where the other one of
   * two was when the first of them was home. */
  share(e) {
    return clamp((e.went + 25) / this.C.runLength, 0, 1);
  }

  /* How fast time goes: as it does, but for the moment after the line. */
  rate() {
    if (this.state !== 'out' || !this.slow) {
      return 1;
    }
    const u = clamp((SLOW_MS - this.outMs) / 180, 0, 1);
    return 1 + (SLOWED - 1) * u;
  }

  /* The line, crossed as often as the run asks, or the clock run out. */
  finish() {
    this.state = 'out';
    if (this.lesson) {
      this.lesson.ran();
      write(PREFS, this.prefs);
    }
    this.nosing = false;
    this.hideTip();
    const { C, me } = this;
    /* (a run that was out of time has nothing to be looked at again) */
    this.slow = !this.late && !me.car.tumble.on;
    this.outMs = this.slow ? SLOW_MS : OUT_MS;
    me.judge.bank();
    const duel = this.mode === 'battle';
    if (!duel) {
      const v = me.judge.verdict(C.laps, this.share(me));
      this.recall(this.aided);
      const old = this.best || {};
      const was = old.total || 0;
      const pb = v.total > was;
      /* each of the three has a best of its own, for a run whose faults took
       * all of it: a driver new to doing it themselves has eight of those
       * before the first that counts, and every one of them was nothing */
      const top = {};
      const up = [];
      for (const k of ['line', 'angle', 'style']) {
        const b = Number.isFinite(old[k]) ? old[k] : 0;
        top[k] = Math.max(b, v[k]);
        if (v[k] > b && b > 0) {
          up.push(k);
        }
      }
      this.result = {
        v, was, pb, aided: this.aided, help: this.helped, late: this.late, top, up,
      };
      this.best = { ...old, ...top, beat: this.wins };
      if (pb) {
        Object.assign(this.best, {
          total: v.total, grade: v.grade, points: Math.max(v.points, old.points || 0), at: this.late ? null : this.splits.at,
        });
        this.take.ghost(GHOST + this.list(this.aided), v.total);
      }
      write(BEST + this.list(this.aided), this.best);
      const part = this.parts ? this.part() : 0;
      const T = this.tonight;
      mini({
        game: 'drift', kind: 'run', track: C.id, mode: this.aided ? 'assist' : 'manual', total: v.total, grade: v.grade, spins: v.spins, hits: v.hits, slide: v.best, pb, late: Boolean(this.late),
      });
      this.tonight = { best: T.part === part ? Math.max(T.best, v.total) : v.total, last: v.total, part, aided: this.aided };
      this.tellRoom();
      this.say(this.late ? 'Out of time' : (pb && was ? 'New best!' : 'Finish!'), `${mark(v.total)} points`, this.late ? 'bad' : 'good', 1600);
    } else {
      this.them.judge.bank();
      const mine = this.leading ? me.judge.verdict(C.laps, this.share(me)) : me.judge.chaseVerdict(C.laps, this.share(me));
      const theirs = this.leading ? this.them.judge.chaseVerdict(C.laps, this.share(this.them)) : this.them.judge.verdict(C.laps, this.share(this.them));
      this.score[this.round % 2] = [mine, theirs];
      /* both runs of it, and not the one just driven: ahead at half way was
       * told as a battle won, and the trophy came up over the one then lost */
      const D = this.tally();
      if (D.last && !D.tie) {
        mini({
          game: 'drift', kind: 'battle', track: C.id, win: D.won && !this.late,
        });
      }
      /* the one that settles it says so there and then, with both runs in it */
      if (D.last && !this.late) {
        const big = D.tie ? 'One more time' : (D.won ? (this.cup && this.cup.at === SKILLS.length - 1 ? 'You win the Cup!' : 'You win') : `${SKILLS[this.skill].name} wins`);
        this.say(big, `${mark(D.mine)} to ${mark(D.theirs)}`, D.won ? 'good' : '', 2000);
      } else {
        this.say(this.late ? 'Out of time' : 'Finish!', `${mark(mine.total)} to ${mark(theirs.total)}`, mine.total >= theirs.total ? 'good' : '', 1600);
      }
    }
    const D = duel ? this.tally() : null;
    const proud = !this.late && (duel ? D.last && D.won && !D.tie : this.result.pb);
    if (proud) {
      at(C, wrapS(C, me.on.s + PAPERED), 0, this.lineAt || (this.lineAt = {}));
      this.paper.burst(this.lineAt, Math.min(C.half + 0.7, 5.5));
    }
    if (this.sound) {
      this.cheer(true, proud ? 1 : 0.5);
    }
  }

  /* Every bend that has marks, by its number, as full as what it gave: where
   * the next run is to be won. Not for a whole lap of a long circuit, which
   * has seventy. */
  bends(v) {
    if (v.bends.length < 2 || v.bends.length > 24) {
      return null;
    }
    const n = v.bends.length;
    const B = el('div', `dr-bends${n > 9 ? ' is-many' : ''}${n > 15 ? ' is-lots' : ''}`);
    B.append(el('span', '', tr('Bend by bend')));
    for (const { bend, q } of v.bends) {
      const b = el('b', q === null ? 'is-off' : (q > 0.7 ? 'is-good' : (q > 0.35 ? '' : 'is-bad')), String(bend));
      b.style.setProperty('--q', `${Math.round(100 * (q || 0))}%`);
      if (v.worst && v.worst.bend === bend) {
        b.classList.add('is-worst');
      }
      B.append(b);
    }
    return B;
  }

  /* A film was closed: back to the verdict, or to the road. */
  filmOver() {
    this.held = true;
    if (this.state === 'film') {
      this.state = 'run';
      this.take.clear();
      this.crashes.play(this.runMs);
      this.fx.clear();
      this.cams.cut();
      if (this.hud) {
        this.hud.playing(true);
      }
    } else if (this.state === 'done' && this.hud) {
      this.hud.panel.hidden = false;
      this.acts.open();
    }
  }

  say(text, small = '', tone = '', ms = 1100) {
    if (this.hud) {
      this.hud.flash(text, small, tone, ms);
    }
  }

  /* A car of the same kind as the one in the seat, for what is not the run. */
  spare(id) {
    return new Entry(id, this);
  }

  done() {
    this.state = 'done';
    this.wing.home();
    this.paper.clear();
    this.take.start();
    const T = this.mode === 'battle' && !this.late ? this.tally() : null;
    if (this.cup && !(T && T.last && T.tie) && (this.round % 2 === 1)) {
      this.cupped(Boolean(T) && T.won);
    }
    if (T && T.last && !T.tie) {
      this.rivalry.told(this.skill, T.mine - T.theirs, this.manner);
      if (T.won && this.rivalry.of(this.skill).won === 1) {
        /* beaten for the first time: on it now, for the picture behind the
         * results. Nobody is driving */
        this.stuck = true;
        this.sticks(this.skill);
      }
      write(RIVALS, this.rivalry.kept);
    }
    this.win = T && T.last && !T.tie ? new Win(this, T.won) : null;
    this.take.stand = this.cupWon && this.win && this.win.ok ? this.win : null;
    if (this.hud) {
      this.rounding = false;
      this.hud.box.classList.remove('is-line');
      this.hud.playing(false);
      this.hud.vs.hidden = true;
      this.panel();
    }
  }

  /* One of a cup's three is settled: on to the next, or that one again, and
   * after the last it is kept with the best of this road. */
  cupped(won) {
    const { cup } = this;
    if (won && cup.at === SKILLS.length - 1) {
      this.cupWon = cup.lost ? 1 : 2;
      this.prefs.cup = null;
      this.recall(this.aided);
      if (this.cupWon > this.cups) {
        this.cups = this.cupWon;
        this.best = { ...(this.best || {}), cup: this.cups };
        write(BEST + this.list(this.aided), this.best);
      }
      mini({
        game: 'drift', kind: 'cup', track: this.C.id, gold: this.cupWon === 2,
      });
    } else {
      this.prefs.cup = { on: cup.on, at: cup.at + (won ? 1 : 0), lost: cup.lost + (won ? 0 : 1) };
    }
    write(PREFS, this.prefs);
  }

  /* The cup on the roof: on the set up page of a road it was won on, and
   * behind the results it was won in. Nobody drives with it. */
  crown(kind) {
    this.trophy.on(this.drawn.me, kind, this.dh.light.night);
  }

  panel() {
    const H = this.hud;
    const N = H.panel;
    N.replaceChildren();
    this.tonightAt = null;
    let go = null;
    const tag = (text) => N.append(make('span', 'gs-tag', text));
    /* what it came to, and what it was made of: side by side on a phone */
    const two = make('div', 'dr-two');
    const left = make('div');
    const right = make('div');
    two.append(left, right);
    const line = (text, to = left) => to.append(make('p', 'gs-line', text));
    /* (a phone on its side has the room for some of it in the other column) */
    const spare = window.innerHeight < 480 ? right : left;
    /* and where the best of each there has been stands on its bar */
    const bars = (rows) => {
      const B = el('div', 'dr-bars');
      for (const [k, n, of, top] of rows) {
        const r = el('div');
        const u = el('u');
        const i = el('i');
        i.style.transform = `scaleX(${clamp(n / of, 0, 1)})`;
        u.append(i);
        if (top > n + 0.05) {
          const t = el('s');
          t.style.left = `${clamp((100 * top) / of, 0, 100).toFixed(1)}%`;
          u.append(t);
        }
        r.append(el('span', '', tr(k)), u, el('em', '', `${mark(n)} / ${of}`));
        B.append(r);
      }
      return B;
    };
    const facts = (list) => {
      const F = make('div', 'gs-facts');
      for (const [k, v] of list) {
        const d = el('div');
        d.append(el('b', '', v), tr(k));
        F.append(d);
      }
      return F;
    };
    if (this.mode !== 'battle') {
      const {
        v, was, pb, help, late, up, top: best,
      } = this.result;
      tag(`${this.C.name} · ${helpOf(help)[1]}`);
      const top = make('h2', 'gs-title is-big', mark(v.total));
      top.append(el('i', `dr-grade is-${v.grade[0].toLowerCase()}`, v.grade));
      if (pb) {
        top.append(make('span', 'gs-badge', was ? `New best, up ${mark(v.total - was)}` : 'Your first score here'));
      } else if (up.length) {
        top.append(make('span', 'gs-badge', { line: 'Best line yet', angle: 'Best angle yet', style: 'Best style yet' }[up[0]]));
      }
      left.append(top);
      if (late) {
        line('Out of time. A run is worth as much of the road as was driven.');
      } else if (!pb) {
        line(was ? trf('Best {0}', mark(was)) : (v.line + v.angle + v.style > 8 ? 'The faults took all of it. What it was worth without them is below.' : 'Get it sideways to score'));
      }
      /* not 'Angle' alone: that is a flight mode's name, and stays English */
      const three = bars([['Line', v.line, 40, best.line], ['Drift angle', v.angle, 30, best.angle], ['Style', v.style, 30, best.style]]);
      const list = el('div', 'dr-board');
      left.append(facts([
        ['Points', big(v.points)], ['Best slide', big(v.best)], ['Most angle', `${Math.round(v.topAngle * 57.3)}\u00b0`],
        ['Top speed', `${Math.round(v.topSpeed * 3.6)} km/h`], ...(v.door > 0.5 ? [['On the door', `${v.door.toFixed(1)} s`]] : []), ...(v.fine ? [['Faults', `-${mark(v.fine)}`]] : []),
      ]));
      const next = nextGrade(v.total);
      const call = this.called(v, pb);
      if (next && v.total > 8 && !call) {
        line(trf('{0} more for grade {1}.', mark(next.more), next.grade));
      }
      const told = make('p', 'gs-line is-told', this.advice(v));
      left.append(told);
      if (call) {
        left.append(call);
      }
      right.append(three);
      const got = this.bends(v);
      if (got) {
        three.append(got);
      }
      if (this.friends()) {
        this.tonightAt = el('div', 'dr-room');
        this.roomTable(this.tonightAt);
        right.append(this.tonightAt);
      }
      right.append(list);
      if (this.mode === 'run' && this.env.board && !BOARDS[this.C.id]) {
        const at = listFor(this.C.id);
        right.append(make('p', 'gs-line', at ? trf('The world list here is for {0}. Your best on this one is kept on this machine.', tr(at.part)) : 'There is no world list here. Your best is kept on this machine.'));
      }
      go = ['Drive again', () => this.restart()];
    } else {
      const [a, b] = this.score;
      const name = SKILLS[this.skill].name;
      const { last, mine, theirs, tie, won } = this.tally();
      if (won && this.skill > this.wins) {
        this.recall(this.aided);
        this.wins = this.skill;
        this.best = { ...(this.best || {}), beat: this.wins };
        write(BEST + this.list(this.aided), this.best);
      }
      /* the best of them beaten, for the first time anywhere: it is on the
       * car at once, for the donuts behind this page (./smokes.js) */
      const gift = last && won && !tie && this.skill === SKILLS.length - 1 && !this.prefs.rainbow;
      if (gift) {
        this.prefs.rainbow = true;
        this.prefs.smoke = RAINBOW;
        write(PREFS, this.prefs);
      }
      tag(this.cup ? `Cup, race ${this.cup.at + 1} of ${SKILLS.length}` : `${this.C.name}, against ${name}`);
      left.append(make('h2', `gs-title${last && !tie ? (won ? ' is-won' : ' is-lost') : ''}`, !last ? 'First run' : (tie ? 'One more time' : (won ? (this.cupWon ? 'You win the Cup!' : 'You win') : `${name} wins`))));
      if (this.cupWon) {
        left.lastChild.append(make('span', 'gs-badge', this.cupWon === 2 ? 'Gold' : 'Silver'));
      }
      if (this.stuck) {
        left.lastChild.insertAdjacentHTML('beforeend', `<span class="dr-stuck">${badge(this.skill)}</span>`);
      }
      const D = el('div', 'dr-duel');
      const pair = (x, y, z, kind = 'span') => D.append(el(kind, '', x), el('em', '', y), el(kind, '', z));
      pair(tr('You'), '', name);
      pair(mark(a[0].total), tr('you led'), mark(a[1].total), 'b');
      if (b) {
        pair(mark(b[0].total), tr('you chased'), mark(b[1].total), 'b');
        pair(mark(mine), tr('together'), mark(theirs), 'b');
      }
      left.append(D);
      if (!tie && !this.late) {
        spare.append(spoken(MANNERS[this.manner], !last ? 0 : (won ? 1 : 2)));
      }
      if (this.late) {
        line('Out of time. A run is worth as much of the road as was driven.');
      }
      if (last && !tie) {
        /* a win goes nowhere but here, so here is where all of them are */
        const W = el('div', 'dr-wins');
        SKILLS.forEach((q, k) => W.append(el('span', k <= this.wins ? 'is-beat' : '', q.name)));
        spare.append(W);
      }
      const v = (b || a)[0];
      right.append(b
        ? bars([['Run', v.run, 50], ['Closeness', v.close, 30], ['Copying', v.copy, 20]])
        : bars([['Line', v.line, 40], ['Drift angle', v.angle, 30], ['Style', v.style, 30]]));
      if (!last && !this.late) {
        /* what the second run is for */
        const by = mine - theirs;
        line(Math.abs(by) <= AGAIN ? 'Nothing in it. The second run decides.' : trf(by > 0 ? 'You are {0} ahead. Stay close and it is yours.' : 'You are {0} behind. Sit on their door to win it back.', mark(Math.abs(by))));
      }
      /* (what to do better has no room under what they said, on the smallest
       * phone, when it is settled) */
      const told = b && this.passedMs > 1500;
      if (gift) {
        left.append(make('p', 'gs-line dr-gift', 'Rainbow smoke is yours!'));
      } else if (this.cupWon) {
        left.append(make('p', 'gs-line dr-gift', this.cupWon === 2 ? 'In gold: you lost to none of them.' : 'In silver. Lose to none of the three and the cup is gold.'));
      } else if (this.stuck) {
        left.append(make('p', 'gs-line dr-gift is-one', 'Their sticker is on your car now.'));
      } else if (spare === left || tie || !last || told) {
        line(told ? 'You went past them. A chase is paid behind the car ahead, never in front of it.' : (b && v.close < 14 ? 'Closer: put your nose on their door and match the angle.' : this.advice(v)), b ? spare : left);
      }
      if (!last || tie) {
        go = [last ? 'One more time' : 'Now you chase', () => this.nextRound()];
      } else {
        /* a win is the way to the next one up */
        const up = won && this.skill < SKILLS.length - 1;
        go = up ? [`Take on ${SKILLS[this.skill + 1].name}`, () => {
          if (!this.cup) {
            this.prefs.skill += 1;
            write(PREFS, this.prefs);
          }
          this.press();
        }] : [this.cupWon ? 'Another cup' : 'Drive again', () => this.press()];
      }
      if (this.sound && last && !tie) {
        this.sound.event(won ? 'bank' : 'lose');
        if (won) {
          this.cheer(true, 0.5);
        }
      }
    }
    if (this.take.by.size) {
      line(`Filmed by ${[...this.take.by].join(', ')}`);
    }
    /* another road is one press from here, where Set up and its first row are two */
    this.acts = resultActs(N, {
      go,
      setUp: () => this.toGarage(),
      film: () => this.take.watch(),
      extra: this.canChangeTrack() ? ['Change track', () => this.changeTrack()] : null,
      quad: this.env.onFilm ? [this.dh.own && !this.dh.films ? 'Fly the quad' : 'Film it', () => this.env.onFilm()] : null,
    });
    if (this.take.ready && this.env.canvas) {
      const more = this.acts.foot.querySelector('.gs-more');
      more.insertBefore(this.pageButton(), more.lastChild);
    }
    N.append(two, this.acts.foot);
    N.hidden = false;
    N.scrollTop = 0;
    /* a paddle still held from the last bend is not a press on this page */
    this.wheelWas = null;
    this.acts.open();
    const course = BOARDS[this.C.id];
    if (this.mode === 'run' && this.env.board && course && this.best && this.best.total) {
      this.env.board({
        host: N.querySelector('.dr-board'), splits: N.querySelector('.dr-bars'), course, mode: this.result.aided ? 'assist' : 'manual', best: { points: Math.round(this.best.total * 10), crashes: 0 }, run: Math.round(this.result.v.total * 10), fmt: (n) => mark(n / 10), own: 'Verdict',
      });
    }
  }

  /*
   * CALLED OUT. A battle, the cup and everything won in them were behind an
   * arrow of one row of the set up page, and whoever only pressed Drive never
   * met anybody. So after a run worth something one of them has been watching,
   * sounds their horn and says so, and this is the way to them. After the
   * first, a best, and one run in three: they ask, and do not go on about it.
   */
  called(v, best) {
    const R = this.result;
    if (R.call === undefined) {
      this.runs = (this.runs || 0) + 1;
      const may = this.mode === 'run' && v.total > 8 && !R.late && !this.friends() && !this.dh.freeOnly && window.innerHeight >= 480;
      R.call = may && (best || this.runs % 3 === 1) ? this.rivalry.calls(this.cups) : null;
      if (R.call) {
        R.call.manner = this.rivalry.manner(R.call.by, MANNERS.length, this.manner);
      }
    }
    const { call } = R;
    if (!call) {
      return null;
    }
    const manner = MANNERS[call.manner];
    const b = make('button', 'dr-call');
    b.type = 'button';
    b.innerHTML = helmet(manner.hat);
    b.append(make('q', '', call.says), make('b', '', call.cup ? 'Cup' : `Take on ${SKILLS[call.skill].name}`));
    b.addEventListener('animationstart', () => this.horn.call(this.sound, manner.id), { once: true });
    b.addEventListener('click', () => {
      this.prefs.mode = call.cup ? 'cup' : 'battle';
      this.prefs.skill = call.cup ? this.prefs.skill : call.skill;
      write(PREFS, this.prefs);
      this.caller = call.cup ? null : call.manner;
      this.press();
    });
    return b;
  }

  /* The run as a page of manga, to keep, beside the film of it. */
  pageButton() {
    const b = make('button', 'dr-page');
    b.type = 'button';
    b.textContent = tr('Manga page');
    b.addEventListener('click', () => {
      const car = this.me.car.spec.name;
      const most = this.take.most();
      const words = { place: tr(this.C.name).replace(' \u00b7 ', ', '), call: most ? `${most}\u00b0` : '', badge: '', said: '' };
      if (this.mode === 'battle') {
        const { last, mine, theirs, tie, won } = this.tally();
        words.big = mark(mine);
        words.other = mark(theirs);
        words.against = tr(SKILLS[this.skill].name);
        words.line = `${tr(this.cup ? 'Cup' : 'Tandem battle')} \u00b7 ${tr(!last ? 'First run' : (tie ? 'One more time' : (won ? 'You win' : `${SKILLS[this.skill].name} wins`)))} \u00b7 ${car}`;
        if (this.cupWon) {
          /* its own page: the car with the cup on it, and that it was won */
          words.call = tr('You win the Cup!');
          words.room = 760;
          words.line = `${tr('Cup')} \u00b7 ${tr(this.cupWon === 2 ? 'Gold' : 'Silver')} \u00b7 ${car}`;
          words.sound = this.take.stand ? '\u30c9\u30fc\u30f3' : '';
        }
        words.said = tie || this.late ? '' : tr(MANNERS[this.manner].end[!last ? 0 : (won ? 1 : 2)]);
      } else {
        words.big = mark(this.result.v.total);
        words.badge = this.result.v.grade;
        words.line = `${tr('Judged run')} \u00b7 ${car}`;
      }
      this.take.page(words, `webfpv-${this.C.id}-${Math.round(this.mode === 'battle' ? this.tally().mine : this.result.v.total)}`, () => {
        if (this.state === 'done' && this.acts) {
          this.acts.open();
        }
      });
    });
    return b;
  }

  /* One thing to do next time: whatever cost the most. */
  advice(v) {
    /* by the help this run HAD, not by what the row is turned to since, and to
     * the next step down and never two */
    const clean = !v.spins && v.hits < 2 && this.mode !== 'battle';
    const good = v.total >= 60 && clean;
    /* WITH ALL OF THE HELP the line round a bend is the help's: somebody good
     * gets 43 to 58 for it by the road, as somebody does in their first hour,
     * and was sent to a post they could not steer for. What is theirs is when,
     * and once every bend is a slide the next thing is Halfway. */
    if (this.helped === true && clean && (good || v.style >= SLID_ALL)) {
      return 'That was a drift. Set Assists to Halfway when you want more angle, and the points that come with it.';
    }
    if (good && this.helped === 'half') {
      return 'You held that yourself. Set Assists to Manual, and it is all yours.';
    }
    if (this.helped === true && !v.spins && v.hits < 2) {
      return 'Steer into every bend a little sooner, and hold it there until the road is straight.';
    }
    const miss = [
      [40 - v.line, !v.worst ? 'More line: the nose by the posts inside each bend, the tail over the pink paint outside it.'
        : trf(v.worst.kind === 'clip' ? 'Most to gain at bend {0}: put the nose by the post on the inside of it.' : 'Most to gain at bend {0}: hang the tail over the pink paint on the outside of it.', v.worst.bend)],
      [(30 - v.angle) * 1.15, 'More angle: throw it in harder, and hold it with the gas and not with the wheel.'],
      [30 - v.style, 'More style: link the bends without straightening up, and keep the speed in.'],
      [v.spins ? 16 : 0, 'It came right round: off the gas and steer the way you slide as soon as it feels too far.'],
      [v.hits > 1 ? 14 : 0, 'Fewer walls: brake a little sooner, and let the slide do the slowing.'],
    ];
    miss.sort((a, b) => b[0] - a[0]);
    return miss[0][1];
  }

  nextRound() {
    if (this.round % 2 === 1) {
      this.round = 0;
      this.score = [null, null];
    } else {
      this.round += 1;
    }
    this.grid();
  }

  /* ---------------------------------------------------------------- */
  /* The hands                                                         */
  /* ---------------------------------------------------------------- */

  mountTouch() {
    if (typeof window === 'undefined' || !window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    const pad = el('div', 'dr-touch');
    const steer = el('div', 'dr-steer');
    const nub = el('i');
    steer.append(nub);
    let id = null;
    let x0 = 0;
    steer.addEventListener('pointerdown', (e) => {
      if (id !== null) {
        return;
      }
      id = e.pointerId;
      x0 = e.clientX;
      /* the stick comes to the thumb, wherever on that side it lands */
      const r = steer.getBoundingClientRect();
      nub.style.left = `${((x0 - r.left) / r.width) * 100}%`;
      nub.style.bottom = `${Math.max(8, ((r.bottom - e.clientY) / r.height) * steer.offsetHeight - 33)}px`;
      steer.classList.add('is-down');
      steer.setPointerCapture(id);
      e.preventDefault();
    });
    steer.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) {
        this.touch.steer = clamp((e.clientX - x0) / 76, -1, 1);
        nub.style.transform = `translateX(${this.touch.steer * 52}px)`;
      }
    });
    const up = (e) => {
      if (e.pointerId === id) {
        id = null;
        this.touch.steer = 0;
        nub.style.transform = '';
        nub.style.left = '';
        nub.style.bottom = '';
        steer.classList.remove('is-down');
      }
    };
    steer.addEventListener('pointerup', up);
    steer.addEventListener('pointercancel', up);
    /* a sheet over it takes the thumb away and says only this */
    steer.addEventListener('lostpointercapture', up);
    /* THREE BUTTONS AND ONE THUMB. The hand brake is wanted with the gas on, and
     * the thumb that would press it is the one on the gas. So a thumb rolls from
     * one to another without being lifted: on to the hand brake with the gas
     * still down, on to the brake with it let go, and back. `on` is where each
     * thumb is, by the button it came down on. */
    const on = { gas: null, brake: null, hand: null };
    const keys = Object.keys(on);
    const face = {};
    const round = {};
    const press = () => {
      for (const key of keys) {
        const down = keys.some((k) => on[k] && (on[k].at === key || (key === 'gas' && on[k].gas && on[k].at === 'hand')));
        if (down !== this.touch[key]) {
          this.touch[key] = down;
          face[key].classList.toggle('is-down', down);
        }
      }
    };
    const hold = (cls, text, key) => {
      const b = el('button', cls, text);
      b.type = 'button';
      face[key] = b;
      b.addEventListener('pointerdown', (e) => {
        /* where they are is asked as a thumb comes down, never as it moves */
        for (const k of keys) {
          const r = face[k].getBoundingClientRect();
          round[k] = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
        }
        on[key] = { id: e.pointerId, at: key, gas: key === 'gas' };
        this.touch.used = true;
        press();
        b.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      b.addEventListener('pointermove', (e) => {
        const me = on[key];
        if (!me || me.id !== e.pointerId) {
          return;
        }
        const to = keys.find((k) => Math.hypot(e.clientX - round[k].x, e.clientY - round[k].y) < round[k].r);
        if (to && to !== me.at) {
          me.gas = to === 'gas' || (to === 'hand' && me.gas);
          me.at = to;
          press();
        }
      });
      const off = () => {
        on[key] = null;
        press();
      };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('lostpointercapture', off);
      return b;
    };
    pad.append(steer, hold('dr-t-gas', 'Gas', 'gas'), hold('dr-t-brake', 'Brake', 'brake'), hold('dr-t-hand', 'Hand', 'hand'), this.hud.button('Camera', () => this.toggleCam(), 'dr-t-cam'), this.hud.button('Restart', () => this.restart(), 'dr-t-again'));
    this.hud.box.insertBefore(pad, this.hud.panel);
    this.hud.play.push(pad);
    this.hasTouch = true;
  }

  /* A game pad with triggers; null for a radio, which comes through the
   * channels like a quad's. */
  pad() {
    return this.rig.padNow();
  }

  /*
   * BACKWARDS. Stopped with the brake still down is reverse, and the gas is
   * first again, as every road car's game has it: with a nose in a wall there
   * was no way out of it but to start again, and nothing said so. A driver who
   * has the gears finds reverse with them.
   */
  backUp(I, dt) {
    const { car } = this.me;
    if (car.gear < 0) {
      if (I.throttle > 0.12 && car.u > -1.5) {
        car.gear = 1;
        car.shiftT = 0;
        this.hold.reset();
        return;
      }
      const go = I.brake;
      I.brake = I.throttle;
      I.throttle = go * 0.6;
    } else if (I.brake > 0.5 && I.throttle < 0.12 && car.u < 0.7 && car.speed < 1.2) {
      this.backT = (this.backT || 0) + dt;
      if (this.backT > BACK_S) {
        this.backT = 0;
        car.gear = -1;
        car.shiftT = 0;
      }
    } else {
      this.backT = 0;
    }
  }

  /* The lead came out, or the battery ran down (rig.gone): the car waits, as it
   * does for Esc, and once it goes on it is said who has it. A room waits for
   * nobody, and there it is said at once. */
  unplugged(now, src) {
    if (this.leadOut) {
      this.leadOut = false;
      if (src === 'keys') {
        this.say('Controller unplugged. The keys drive now', '', 'told', 4500);
      }
    }
    if (now && (this.state === 'run' || this.state === 'wait')) {
      this.leadOut = true;
      if (this.state === 'run' && !this.friends()) {
        this.act('pause');
      }
    }
  }

  readHands(ch, dt) {
    const I = this.me.input;
    const h = this.hands;
    const K = this.env.keys ? this.env.keys() : null;
    const { rig } = this;
    rig.game = 'drift';
    rig.read(K);
    const Q = rig.keys;
    const W = this.wheel && this.wheel.ready ? this.wheel.read() : null;
    const grab = Boolean(W && W.on && (W.gas > 0.1 || W.brake > 0.1 || W.clutch > 0.2 || (h.src !== 'wheel' && Math.abs(W.angle - (h.rim || 0)) > 0.5)));
    const was = h.src;
    h.src = rig.whose(was, W, grab);
    const lead = rig.gone(h.src, W, dt);
    if (!h.src || (h.src === 'keys' && !Q.moved && rig.cfg.use !== 'keys' && !rig.pad.on && !rig.stick.on)) {
      /* nobody in particular: the shell knows whether that is a radio */
      h.src = this.env.keyboard && this.env.keyboard() ? 'keys' : 'radio';
    }
    this.unplugged(lead, h.src);
    if (h.src === 'wheel' && !this.prefs.sat) {
      /* the first time a real wheel is turned, the seat is where to be */
      this.prefs.sat = true;
      if (this.prefs.cam !== 'seat') {
        this.prefs.cam = 'seat';
        this.cams.cut();
      }
      write(PREFS, this.prefs);
    }
    let steer = 0;
    let gas = 0;
    let brake = 0;
    let hand = 0;
    let clutch = 0;
    I.rim = null;
    I.gear = null;
    if (h.src !== 'wheel' && W) {
      h.rim = W.angle;
    }
    if (h.src === 'wheel') {
      const { car } = this.me;
      steer = W.steer;
      if (this.cabinet()) {
        steer = rimAsks(W.angle);
      } else {
        I.rim = steer * car.rack() * car.spec.lock;
      }
      gas = W.gas;
      brake = W.brake;
      clutch = W.clutch;
      hand = W.hand;
      I.gear = W.gear;
      this.wheelPress(W);
    } else if (h.src === 'pad' || h.src === 'stick') {
      const S = rig[h.src];
      steer = S.x;
      ({ gas, brake } = S);
      hand = S.hand > 0.5 ? 1 : 0;
      clutch = S.clutch > 0.5 ? 1 : 0;
    } else if (h.src === 'radio') {
      if (ch.throttle < 0.4) {
        h.seen = true;
      }
      gas = h.seen ? clamp((ch.throttle - 0.04) / 0.92, 0, 1) : 0;
      steer = Math.abs(ch.roll) > 0.03 ? clamp(ch.roll, -1, 1) : 0;
      brake = ch.pitch > 0.1 ? Math.min(1, (ch.pitch - 0.1) * 1.3) : 0;
      hand = ch.pitch < -0.45 ? 1 : 0;
      clutch = Math.abs(ch.yaw) > 0.7 ? 1 : 0;
    } else {
      ({
        gas, brake, hand, clutch,
      } = Q);
      if (h.src === 'mouse' && !Q.turns) {
        /* a hand that is put where it is wanted, as a pad's thumb is */
        h.steer = rig.aim();
      } else {
        /* a key is all or nothing and a wheel is not: it is turned, quicker
         * back than out, and less far the faster the road goes by */
        const to = this.prefs.help === true ? eased(this.me.car, Q.x) : Q.x;
        const rate = (to === 0 || to * h.steer < 0 ? 9 : 4.6) * rig.cfg.keys.speed;
        h.whole = true;
        h.steer += clamp(to - h.steer, -rate * dt, rate * dt);
      }
      steer = h.steer;
    }
    if (h.src !== 'keys' && (h.src !== 'mouse' || !Q.turns)) {
      h.whole = false;
    }
    for (const id of rig.takeHits()) {
      if (id === 'view' && h.src === 'pad') {
        /* the camera, and start again when it is held, as it is in the other
         * games: the camera waits for it to be let go */
        this.viewAt = performance.now();
      } else {
        this.act(id);
      }
    }
    if (this.viewAt) {
      if (!rig.pad.view) {
        this.viewAt = 0;
        this.toggleCam();
      } else if (performance.now() - this.viewAt > 600) {
        this.viewAt = 0;
        this.restart();
      }
    }
    if (h.src !== 'keys') {
      h.steer = steer;
    }
    const T = this.touch;
    if (T.used || T.steer) {
      steer = T.steer ? (this.prefs.help === true ? eased(this.me.car, T.steer) : T.steer) : steer;
      h.whole = T.steer ? false : h.whole;
      gas = T.gas ? 1 : gas;
      brake = T.brake ? 1 : brake;
      hand = T.hand ? 1 : hand;
    }
    if (h.src === 'keys' || h.src === 'mouse' || T.used) {
      h.gas = foot(h.gas || 0, gas, dt, 'gas');
      h.brake = foot(h.brake || 0, brake, dt, 'brake');
      ({ gas, brake } = h);
    }
    if (this.held) {
      /* a pedal still down from the last run is let up first */
      if (gas > 0.12) {
        gas = 0;
      } else {
        this.held = false;
      }
    }
    const named = this.hud ? this.hud.assists.hands(h.src, rig) : '';
    if (named !== this.chipFor) {
      /* the chip has the buttons of what is in their hands now */
      this.chipFor = named;
      this.chipped();
    }
    I.steer = steer;
    I.throttle = gas;
    I.brake = brake;
    I.hand = hand;
    I.clutch = clutch;
    I.shift = this.shiftAsk || 0;
    this.shiftAsk = 0;
    if (this.prefs.auto && I.gear === null && (this.state === 'run' || this.state === 'out')) {
      this.backUp(I, dt);
    }
  }

  /* A button of a pad, a joystick, a rim or a mouse, by its name in the rig:
   * the key that does the same. A rim's menu buttons have no menu here. */
  act(id) {
    if (id === 'pause') {
      if (this.env.pause) {
        this.env.pause();
      }
      return;
    }
    const a = actionOf(id);
    if (a && a.code) {
      this.does(a.code);
    }
  }

  /* The buttons of a rim that are pressed and not held. */
  wheelPress(W) {
    const was = this.wheelWas || (this.wheelWas = {});
    const M = W.menu;
    if (W.up && !was.up) {
      this.act('up');
    }
    if (W.down && !was.down) {
      this.act('down');
    }
    was.up = W.up;
    was.down = W.down;
    for (const k of Object.keys(M)) {
      if (M[k] && !was[k]) {
        this.act(k);
      }
      was[k] = M[k];
    }
  }

  /* What the rim is given, once a frame after the car has been stepped: the
   * car's own torque, and a knock for a wall or another car. */
  feel(dt) {
    this.buzz(dt);
    const w = this.wheel;
    if (!w || this.hands.src !== 'wheel') {
      return;
    }
    const { car } = this.me;
    this.rimLock = stopAt(this.rimLock, (this.cabinet() ? CABINET : car.rack() * car.spec.lock) * DEGREES, dt);
    w.setLock(this.rimLock);
    /* and what is under the front pair, as the race cars have it (push() in
     * src/game/gt/gt.js): the ribs of a kerb, loose ground, a front wheel
     * locked, each quicker than the rim's own torque says, and the oil in the
     * rack that a tremble dies in */
    const [L, R] = car.wheels;
    const of = (a, b) => (L.kind === a || L.kind === b ? 1 : 0) + (R.kind === a || R.kind === b ? 1 : 0);
    const kerb = of('kerb', 'kerb');
    const lock = Math.max(L.slide, R.slide) > 1.4 && this.me.input.brake > 0.3 ? 1 : 0;
    const buzz = (kerb * 0.55 + of('gravel', 'grass') * 0.35 + lock * 0.5) * clamp(car.speed / 22, 0, 1);
    if (this.cabinet()) {
      const o = cabinetPull(w.angle, car.speed, car.slip);
      w.push(o.nm + this.jolt, o.k, OIL, buzz, kerb ? 170 : 120);
    } else {
      w.push(car.rim + this.jolt, car.rimK, OIL * Math.min(1, car.speed / 30), buzz, kerb ? 170 : 120);
    }
    w.lights(car.rpm / car.spec.redline);
    this.jolt *= Math.exp(-dt / 45);
  }

  /* The set up page and the results from the paddles: the one for a gear up
   * goes, and the other walks the rows. A pad is the pages' own. */
  padMenu() {
    if (this.paging) {
      return;
    }
    const W = this.wheel && this.wheel.ready ? this.wheel.read() : null;
    if (W && W.on) {
      const k = menuPress(W, this.wheelWas || (this.wheelWas = {}), this.state === 'garage' || 'Tab');
      if (k) {
        this.menuKey(k);
      }
    }
    if (this.rig.cfg.stick.binds) {
      this.rig.readStick();
      for (const h of this.rig.takeHits()) {
        if (MENU[h]) {
          this.menuKey(MENU[h]);
        }
      }
    }
  }

  menuKey(code) {
    if (this.state === 'garage') {
      return Boolean(this.sheet && this.sheet.key(code));
    }
    if (this.take.screen) {
      this.take.screen.press(code);
      return true;
    }
    /* the results answer as every game's do (src/ui/padkeys.js) */
    return this.state === 'done' && padRowKey(code);
  }

  busy() {
    const a = typeof document === 'undefined' ? null : document.activeElement;
    return Boolean((a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) || (this.env.busy && this.env.busy()));
  }

  key(code) {
    if (this.busy() || this.paging) {
      return true;
    }
    const on = document.activeElement;
    const lit = on && on.tagName === 'BUTTON' ? on : null;
    if (this.state === 'garage' && lit && (code === 'Space' || code === 'Enter' || code === 'NumpadEnter')) {
      /* a button that Tab has lit is what these press, and not the page's own
       * choice as well: one press, one thing */
      if (!this.sheet || !this.sheet.el || !this.sheet.el.contains(lit)) {
        return true;
      }
      lit.blur();
    }
    if (this.state === 'garage' || this.state === 'done') {
      return this.menuKey(code);
    }
    /* Tab is next to where a driver's left hand lies, and it puts the page's
     * light on a button: the hand brake then pressed it, and in the middle of a
     * slide the form for a bug came up. A button is let go of as any key of the
     * car's goes down, before it comes up, which is when Space would count. */
    if (lit) {
      lit.blur();
    }
    return this.does(this.rig.canon(code));
  }

  /* On the road, by the key a thing came on. */
  does(code) {
    switch (code) {
      case 'KeyR':
        this.restart();
        return true;
      case 'KeyV':
        this.toggleCam();
        return true;
      case 'KeyG':
        this.toggleGhost();
        return true;
      case 'KeyX':
        this.toggleAssists();
        return true;
      case 'KeyM':
        this.assist(1);
        return true;
      case 'KeyN':
        this.assist(-1);
        return true;
      case 'KeyH':
        this.toot();
        return true;
      case 'KeyL':
        this.toggleSteady();
        return true;
      case 'KeyF':
        /* what a free drive has been, up to now */
        if (this.mode === 'free' && this.state === 'run' && this.take.ready) {
          this.state = 'film';
          this.wing.home();
          this.take.start();
          this.take.watch();
          if (this.hud) {
            this.hud.playing(false);
          }
        }
        return true;
      case 'KeyQ':
        this.shiftAsk = -1;
        return true;
      case 'KeyE':
        this.shiftAsk = 1;
        return true;
      default: {
        /* the seat, set while driving it */
        const said = this.prefs.cam === 'seat' ? seatKey(code, 64) : '';
        if (said) {
          this.say(said, '', 'good', 1100);
        }
        return Boolean(said);
      }
    }
  }

  /* The pause's row goes round them. */
  toggleMode() {
    this.setHelp(helpOf(this.prefs.help === true ? 'half' : true));
  }

  /* All of it off, or back on as much as there was. */
  toggleAssists() {
    this.setHelp(helpOf(this.prefs.help ? false : this.prefs.helpOn));
  }

  /* One more assist or one fewer, on the road. */
  assist(d) {
    const was = helpOf(this.prefs.help);
    const h = moreHelp(was, d);
    if (h === was) {
      this.say(h[1], d > 0 ? 'That is all the assists there are' : 'Every assist is off already', 'good', 1100);
      return;
    }
    this.setHelp(h);
  }

  setHelp(h) {
    [this.prefs.help] = h;
    if (h[0]) {
      [this.prefs.helpOn] = h;
    }
    this.aid.reset();
    this.hold.reset();
    write(PREFS, this.prefs);
    /* not off the line yet: the other list's best, and its ghost */
    if (this.state === 'garage' || this.state === 'wait') {
      this.recall();
      if (this.ghostRun) {
        this.hideGhost();
      }
      this.ghostRun = this.state === 'wait' && this.mode === 'run' && this.prefs.ghost && !this.friends() ? this.readGhost() : null;
    } else if (this.splits) {
      this.splits.best = null;
    }
    this.say(h[0] ? h[1] : 'Assists off', h[3], 'good', 1000);
    this.chipped();
  }

  /* What the chip on the road says (src/ui/assistchip.js). */
  chipped() {
    if (this.hud) {
      const h = helpOf(this.prefs.help);
      const { src } = this.hands;
      const who = src === 'keys' ? src : this.hud.assists.hands(this.inHand(), this.rig);
      this.hud.assists.set(...assistsOf(h), h[1], who === 'touch' ? ['', '', ''] : ['less', 'help', 'assists'].map((id) => this.rig.word(id, who === 'other' ? 'keys' : who)));
    }
  }

  /* The pause's second row that only changes a setting is the gearbox here. */
  toggleSteady() {
    this.prefs.auto = !this.prefs.auto;
    this.me.car.auto = this.prefs.auto;
    write(PREFS, this.prefs);
    this.say(this.prefs.auto ? 'Automatic' : 'Manual gears', '', 'good', 800);
  }

  toggleGhost() {
    this.prefs.ghost = !this.prefs.ghost;
    write(PREFS, this.prefs);
    if (!this.prefs.ghost) {
      this.ghostRun = null;
      this.hideGhost();
    }
    this.say(this.prefs.ghost ? 'Ghost on from the next run' : 'Ghost off', '', 'good', 900);
  }

  toggleCam() {
    if (this.lesson) {
      this.lesson.did('view');
    }
    const live = this.live();
    const i = CAMS.indexOf(this.prefs.cam);
    if (this.camFriend) {
      const k = live.findIndex((f) => f.id === this.friend) + 1;
      if (k > 0 && k < live.length) {
        this.friend = live[k].id;
        this.say(`${live[k].name}'s camera`, '', 'good', 900);
        return;
      }
      this.camFriend = false;
      this.prefs.cam = CAMS[0];
    } else if (i === CAMS.length - 1 && live.length) {
      this.camFriend = true;
      this.friend = live[0].id;
      this.say(`${live[0].name}'s camera`, '', 'good', 900);
      return;
    } else {
      this.prefs.cam = CAMS[(i + 1) % CAMS.length];
    }
    write(PREFS, this.prefs);
    this.cams.cut();
    this.say(CAM_NAMES[this.prefs.cam], '', 'good', 800);
  }

  /* ---------------------------------------------------------------- */
  /* The room                                                          */
  /* ---------------------------------------------------------------- */

  filmer(id, name, bot, x, y, z, qx, qy, qz, qw, now) {
    let f = this.filmers.get(id);
    if (!f) {
      f = { id, q: new THREE.Quaternion() };
      this.filmers.set(id, f);
    }
    f.name = name || 'A friend';
    f.bot = bot;
    f.x = x;
    f.y = y;
    f.z = z;
    f.q.set(qx, qy, qz, qw);
    f.at = now;
  }

  live() {
    const now = performance.now();
    const out = [];
    for (const f of this.filmers.values()) {
      if (now - f.at < FILMER_GONE_MS) {
        out.push(f);
      } else {
        this.filmers.delete(f.id);
      }
    }
    return out.sort((a, b) => (a.bot - b.bot) || (a.id - b.id));
  }

  /* Whose lens has the car: a person's before a bot's, then the nearest. */
  inFrame(p) {
    let best = null;
    let most = Infinity;
    for (const f of this.filmers.values()) {
      const dx = p[0] - f.x;
      const dy = p[1] + 0.7 - f.y;
      const dz = p[2] - f.z;
      const m = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (m < 1.5 || m > 60) {
        continue;
      }
      this.fv.set(0, 0, -1).applyQuaternion(this.fq.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(f.q));
      if ((this.fv.x * dx + this.fv.y * dy + this.fv.z * dz) / m < 0.42) {
        continue;
      }
      const w = m + (f.bot ? 1000 : 0);
      if (w < most) {
        most = w;
        best = f;
      }
    }
    return best;
  }

  /* A friend's own lens, brought part of the way round to the car. */
  through(x, y, z, q, bot, p) {
    const C = this.cam;
    C[0] = x;
    C[1] = y;
    C[2] = z;
    C[3] = p[0];
    C[4] = p[1] + 0.7;
    C[5] = p[2];
    this.cams.useQuat = true;
    this.cams.fov = 78;
    this.cams.quat.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(q);
    this.v3.set(x, y, z);
    this.fv.set(C[3], C[4], C[5]);
    this.fm.lookAt(this.v3, this.fv, UP);
    this.fl.setFromRotationMatrix(this.fm);
    const off = this.cams.quat.angleTo(this.fl);
    this.cams.quat.slerp(this.fl, bot ? 1 : (off < 1.25 ? 0.6 : 0));
  }

  /* The car as the room is told of it: smoking, and braking. Null on the set up
   * page: a car stood on the start line with nobody in it is one that nobody
   * can start past. */
  wire() {
    return this.state === 'garage' ? null : this.sent;
  }

  tell(p) {
    const w = this.sent;
    const S = this.drawn.me.root;
    w.x = p[0];
    w.y = p[1];
    w.z = p[2];
    this.fq.copy(S.quaternion).multiply(this.fl.copy(this.drawn.me.lean.quaternion));
    w.qx = this.fq.x;
    w.qy = this.fq.y;
    w.qz = this.fq.z;
    w.qw = this.fq.w;
    w.air = Math.max(p[P.smokeL], p[P.smokeR]) > 0.12;
    w.down = p[P.brake] > 0.2;
    /* on a circuit, where a race car is the other thing it could be */
    w.grab = Boolean(this.parts);
    const q = this.dh.self;
    q.on = this.state !== 'garage';
    q.x = p[0];
    q.y = p[1];
    q.z = p[2];
    q.hx = p[3];
    q.hz = p[4];
    q.vx = p[P.vx];
    q.vz = p[P.vz];
    const o = this.pair && this.them ? this.them.car : null;
    q.show = showOf(p[P.speed], p[P.slip], o ? Math.hypot(o.x - p[0], o.z - p[2]) : 99);
  }

  /* A room's round is counted in: a judged run, off the line at `when`. */
  gate(when) {
    this.begin('run', true);
    this.held = false;
    this.gateUntil = when;
    this.gateSaid = 0;
  }

  /* ---------------------------------------------------------------- */
  /* The frame                                                         */
  /* ---------------------------------------------------------------- */

  frame(dtMs, ch, paused) {
    const dt = Math.min(100, dtMs);
    this.dh.guests.eye = this.cam;
    this.dh.guests.busy = this.state === 'run' || this.state === 'out';
    this.roomFrame(dt);
    /* the pause is the shell's, and a rim and a joystick walk it too */
    if (paused && !this.paging && this.env.menu) {
      const W = this.wheel && this.wheel.ready ? this.wheel.read() : null;
      for (const k of pausePress(this.rig, W, this.pausedAs || (this.pausedAs = {}))) {
        this.env.menu(k);
      }
    } else if (!paused) {
      this.pausedAs = null;
    }
    if (this.hud && this.hud.last.paused !== paused) {
      this.hud.last.paused = paused;
      this.hud.box.classList.toggle('is-paused', paused);
    }
    if (this.state === 'done' || this.state === 'film') {
      if (this.win && (this.state !== 'done' || this.take.screen || !this.take.edit || (!this.take.paged && !this.win.play(paused ? 0 : dt)))) {
        this.win = null;
        this.paper.clear();
        if (this.take.edit && !this.take.screen) {
          this.take.top();
        }
      }
      if (!this.win || this.take.paged) {
        this.take.play(paused ? 0 : dt);
      }
      if (this.state === 'done') {
        this.ready(dt);
        this.settle();
      }
      if (!paused) {
        this.padMenu();
      }
      return;
    }
    if (this.state === 'garage') {
      this.sit(paused ? 0 : dt);
      this.ready(dt);
      this.settle();
      return;
    }
    if (!paused) {
      this.readHands(ch, dt / 1000);
      this.counting(dt);
      this.outMs -= this.state === 'out' ? dt : 0;
      this.step(dt * this.rate());
      this.feel(dt);
    } else if (this.wheel) {
      this.wheel.calm();
    }
    this.show(dt / 1000, paused);
    if (this.lesson && this.ask) {
      this.teach(paused ? 0 : dt / 1000);
    } else if (!paused && this.state === 'run') {
      this.swings(dt / 1000);
      if (this.mode === 'free') {
        this.donuts(dt / 1000);
      }
    }
    if (!paused) {
      this.urge(dt);
      this.sweeps(dt);
    }
  }

  /*
   * NOBODY GOES ROUND WITHOUT A SLIDE. On Assisted the gas alone drives the
   * road, gripping, and a first timer held it for three laps under a card that
   * asked for the other thing, finished, and had not drifted. Two bends let go
   * by with no slide yet, and each one after is called as it comes, in the
   * middle of the screen: which way, and on what. Four in a row, and then
   * every third: told 27 times in three laps, it was a nag.
   */
  urge(dt) {
    const U = this.urged;
    if (this.state !== 'run' || this.prefs.help !== true || this.mode === 'free' || U.over) {
      return;
    }
    const J = this.me.judge;
    if (J.best >= 150 || J.pot >= 150) {
      U.over = true;
      return;
    }
    U.ms -= dt;
    if (U.ms > 0) {
      return;
    }
    U.ms = 100;
    const bend = this.aid.bot.bendAt(this.me.car);
    if (U.bend && !bend) {
      U.gone += 1;
    }
    const came = bend && bend !== U.bend;
    U.bend = bend;
    if (came) {
      U.came = (U.came || 0) + 1;
    }
    if (came && U.gone >= 2 && !J.sliding && (U.came <= 6 || U.came % 3 === 0)) {
      const who = handsNow(this.lesson || {}, this.hands.src, this.rig, this.hasTouch, !this.env.keyboard || this.env.keyboard());
      const key = who === 'keys' || who === 'radio' ? tr(this.rig.word(bend > 0 ? 'right' : 'left', 'keys')) : '';
      this.say(bend > 0 ? 'Steer right, now!' : 'Steer left, now!', key ? trf('Hold {0} and stay on the gas', key) : tr('Hold it over and stay on the gas'), 'good', 1500);
    }
  }

  /*
   * RIVALS A STEP APART on a road a pilot made (./levels.js). They drive it
   * unseen while somebody is in the garage, SETTLE_MS of a frame, and what was
   * found is remembered for the next time. Whoever is quicker than that to the
   * line has the three as they stand, once.
   */
  settle() {
    const { C, dh } = this;
    if (this.settled === C) {
      return;
    }
    if (!this.levels || this.levels.C !== C) {
      const kept = (read(ROADS, {}) || {})[roadKey(C)];
      const own = dh.own || C.id.startsWith('m:');
      if (!own || dh.freeOnly || LEVELS[levelKey(C)] || !C.corners.length || !C.marks.length || Array.isArray(kept)) {
        this.levelled(kept);
        return;
      }
      this.levels = new Levels(C, (id) => new Entry(id, this));
    }
    if (this.levels.run(SETTLE_MS)) {
      const { found } = this.levels;
      const all = read(ROADS, {}) || {};
      all[roadKey(C)] = found;
      /* the oldest go: a road is a tenth of a kilobyte, and a pilot who builds
       * them makes a new one of it every time it is touched */
      const names = Object.keys(all);
      names.slice(0, Math.max(0, names.length - ROADS_KEPT)).forEach((k) => delete all[k]);
      write(ROADS, all);
      this.levelled(found);
    }
  }

  levelled(found) {
    const { C } = this;
    this.settled = C;
    this.levels = null;
    if (Array.isArray(found) && found.length === 3 && found.every((T) => Array.isArray(T) && T.length === 3 && T.every(Number.isFinite))) {
      LEVELS[levelKey(C)] = found;
      if (this.them) {
        /* made again the next time one is wanted */
        this.them.skill = -1;
      }
    }
  }

  /* THE CAR'S OWN SHADOW IS SHARP. The map it is in went thirty metres to
   * every side, for a race: three centimetres to a texel, which under a low sun
   * is an edge in scallops a hand long, beside the one thing that is always
   * looked at. The same map over less ground costs nothing, and less again for
   * a car on its own than for two. What stands further off has the far map's,
   * as it had past thirty. The three are light.js `reach`'s own. */
  shadows(...box) {
    if (this.dh.shadows) {
      this.dh.shadows(...box);
    }
  }

  /* How much of the window's width the page over the garage has, from the
   * left. Read once for a page and a width of window: it asks for a layout. */
  beside() {
    const page = this.sheet && this.sheet.el;
    if (!page) {
      return 0;
    }
    if (this.besideOf !== page || this.besideW !== window.innerWidth) {
      this.besideOf = page;
      this.besideW = window.innerWidth;
      const n = page.getBoundingClientRect().right / window.innerWidth;
      /* a page that has it all leaves nothing to stand in */
      this.besideIs = n > 0.86 ? 0 : clamp(n, 0, 0.76);
    }
    return this.besideIs;
  }

  /* In the garage: the car on the line, looked at from all round. */
  sit(dt) {
    this.padMenu();
    if (this.peek) {
      const q = this.me.draw(0);
      this.drawn.me.put(q);
      this.inside(true, q, dt / 1000, this.me);
      this.cams.drive('seat', this.peekPose(q), dt / 1000);
      return;
    }
    this.inside(false);
    this.shadows(9, 0);
    this.spin += dt * 0.00016;
    const p = this.me.draw(0);
    p[P.steer] = 0.42;
    this.drawn.me.put(p);
    this.neon();
    this.crown(this.friends() || this.away() ? 0 : this.cups);
    const C = this.cam;
    const a = this.spin;
    /* IT STANDS IN WHAT THE PAGE LEAVES FREE, and as far off as it takes to be
     * in there whole. It was moved aside by the same metre and a third whatever
     * the page took, so half of it stood behind the paper, and on a phone,
     * where the page takes three quarters, there was no car at all. */
    const t = Math.tan((SIT_FOV / 360) * Math.PI);
    const across = t * (window.innerWidth / Math.max(1, window.innerHeight));
    const from = this.beside();
    /* what stands off to one side of a lens is drawn longer than in the middle
     * of it: without that the tail was under the page in a small window */
    const off = across * from;
    const r = clamp((SIT_LONG * (1 + off * off)) / ((1 - from) * 2 * across), 5.6, 11);
    C[0] = p[0] + Math.cos(a) * r;
    C[1] = p[1] + 0.55 + r * 0.14;
    C[2] = p[2] + Math.sin(a) * r;
    const k = r * off * 0.95;
    C[3] = p[0] + Math.sin(a) * -k;
    C[4] = p[1] + 0.62;
    C[5] = p[2] + Math.cos(a) * k;
    this.cams.useQuat = false;
    this.cams.roll = 0;
    this.cams.fov = SIT_FOV;
    this.clock += dt;
    this.fx.frame(this.clock);
    this.tell(p);
    if (this.sound) {
      this.sound.frame(dt, this.heard(this.me, true), true);
    }
  }

  counting(dt) {
    if (this.meet && this.meet.on) {
      const I = this.me.input;
      const { who } = this.meet;
      /* the hand brake too: Space and a pad's A, what a finger goes to to get past a card */
      if (this.meet.frame(dt, Math.max(I.throttle, I.brake), I.hand)) {
        if (this.meet.who !== who) {
          /* and the stands are yours */
          this.cheer(true, 0.4);
        }
        this.countSaid = 9;
        return;
      }
      this.cams.cut();
    }
    let left = this.count;
    if (this.gateUntil) {
      left = this.gateUntil - performance.now();
      if (left <= 0) {
        this.gateUntil = 0;
        this.go();
      }
    } else if (this.count > 0) {
      this.count -= dt;
      left = this.count;
      if (left <= 0) {
        this.count = 0;
        this.go();
        this.state = 'run';
        this.hideTip();
      }
    }
    const n = left > 0 ? Math.ceil(left / 1000) : 0;
    if (n > 0 && n !== this.countSaid) {
      this.say(n > 3 ? 'On the line' : String(n), '', '', 900);
      if (n <= 3 && this.sound) {
        this.sound.event('count');
      }
    }
    this.countSaid = n;
  }

  go() {
    /* whoever has the gas down as the count ends means to go */
    this.held = false;
    this.say('Go!', '', 'good', 800);
    if (this.sound) {
      this.sound.event('go');
    }
  }

  hideTip() {
    if (this.hud) {
      this.hud.tip.hidden = true;
    }
  }

  step(dt) {
    const { me, them, C } = this;
    const duel = this.pair;
    const I = me.input;
    const barred = this.countSaid > 0;
    const gas = I.throttle;
    this.acc += dt / 1000;
    this.clock += dt;
    if (barred) {
      /* on the line with the clutch in: the engine is the driver's */
      I.brake = 1;
      I.hand = 1;
      I.clutch = 1;
      if (gas > 0.6) {
        burns(I);
      }
    } else if (this.state === 'wait' && gas > 0.6 && I.brake > 0.4) {
      burns(I);
    } else if (this.state === 'wait' && gas > 0.12) {
      this.state = 'run';
      this.hideTip();
    } else if (this.state === 'wait') {
      I.brake = 1;
    }
    if (this.state === 'out' && !this.slow) {
      I.throttle *= 0.25;
      if (me.car.speed > 9) {
        I.brake = Math.max(I.brake, 0.35);
      }
    }
    /* What the hands ask for, and what the car is given for it. With no help
     * a real wheel is the driver's own; anything else holds an angle
     * (./hold.js). What help there is stands behind either (./help.js).
     * Backing up is only ever steered. */
    const rim = typeof I.rim === 'number';
    const help = (this.state === 'run' || this.slow) && me.car.gear >= 0 ? this.prefs.help : false;
    const own = (rim && !help) || me.car.gear < 0;
    I.most = rim || own || help === true ? 0 : MOST;
    /* A key, a trigger or a thumb cannot feel a wheel lock, and one that has
     * locked does not steer: the brake into a bend took the car straight on.
     * A real pedal is the driver's own, unless there is help with it. */
    me.car.aids.abs = own ? 0 : 1;
    if (help) {
      this.aided = true;
      this.helped = help === true || this.helped === true ? true : 'half';
    }
    const A = this.ask || (this.ask = {
      throttle: 0, brake: 0, steer: 0, hand: 0,
    });
    A.throttle = I.throttle;
    A.brake = I.brake;
    A.steer = rim ? rimAsks(I.rim) : I.steer;
    A.hand = I.hand;
    A.rim = rim ? I.rim : null;
    const { traffic } = this;
    if (traffic) {
      traffic.begin(dt / 1000, this.about());
    }
    while (this.acc >= CAR_STEP) {
      this.acc -= CAR_STEP;
      this.n += 1;
      if (!own && this.n % 2 === 0) {
        if (this.mode === 'free' && this.state === 'run' && this.donut.step(CAR_STEP * 2, me.car, A, I)) {
          I.most = MOST;
        } else if (!help) {
          I.steer = this.hold.step(CAR_STEP * 2, me.car, A, this.hands.whole);
        } else {
          const o = help === true
            ? this.aid.step(CAR_STEP * 2, me.car, A, duel && !this.leading ? this.ahead() : null)
            : this.aid.half(CAR_STEP * 2, me.car, A, this.hold, this.hands.whole);
          I.throttle = o.throttle;
          I.brake = o.brake;
          I.steer = o.steer;
          I.hand = o.hand;
          if (rim && help !== true) {
            I.rim = o.rim;
          }
        }
      }
      me.car.step(CAR_STEP, I);
      I.shift = 0;
      if (duel) {
        /* company goes when you do */
        const stays = barred || (this.pal > 0 && this.state === 'wait');
        if (this.n % 2 === 0 && !stays) {
          this.drive(CAR_STEP * 2);
        }
        if (stays) {
          const T = them.input;
          T.throttle = 0.5 + 0.2 * Math.sin(this.clock * 0.004);
          T.brake = 1;
          T.hand = 1;
          T.clutch = 1;
          T.steer = 0;
          if (this.meet && this.meet.on ? this.meet.who === 'them' && this.meet.ms > 500 : this.count < 2300 && this.showy) {
            T.throttle = 1;
            burns(T);
          }
        }
        them.car.step(CAR_STEP, them.input);
      }
      if (this.n % 2 === 0) {
        me.contact.car1(me.car, me.hit);
        if (duel) {
          them.contact.car1(them.car, them.hit);
          this.bumped = carToCar(me.car, them.car, me.hit, them.hit) || this.bumped;
        }
        for (const g of this.dh.guests.list) {
          if (this.solid(g)) {
            carToCar(me.car, g, me.hit);
          }
        }
        if (traffic) {
          traffic.step(CAR_STEP * 2);
          traffic.meet(me.car, me.hit);
          if (duel) {
            traffic.meet(them.car, them.hit);
          }
          for (const g of this.dh.guests.list) {
            if (g.on) {
              traffic.friend(g);
            }
          }
        }
      }
      if (this.n % JUDGE_EVERY === 0) {
        this.look(CAR_STEP * JUDGE_EVERY, duel);
      }
    }
    /* the wheel in the cabin is turned as far as the one in the hands */
    I.rim = A.rim;
    if (this.state === 'run' && this.mode !== 'free') {
      const left = this.limitMs - this.runMs;
      if (left < LEFT * 1000 && !this.toldLate && me.went < C.runLength) {
        this.toldLate = true;
        this.say(trf('{0} seconds left', LEFT), '', 'bad', 1600);
      }
      /* the car ahead is home: whoever is still behind has a few seconds */
      this.homeMs = duel && !this.leading && them.went >= C.runLength ? this.homeMs + dt : 0;
      this.nosed(dt, gas);
      if (me.went >= C.runLength || (duel && this.leading && them.went >= C.runLength + 30) || this.homeMs > HOME_MS || left <= 0) {
        this.late = left <= 0 && me.went < C.runLength;
        this.finish();
      }
    } else if (this.state === 'out' && this.outMs <= 0) {
      this.done();
    }
  }

  /* Nose against something with the gas down: how to get out of it, once. */
  nosed(dt, gas) {
    const { car } = this.me;
    const back = this.prefs.auto && this.me.input.gear === null;
    this.noseMs = back && gas > 0.5 && car.gear > 0 && car.speed < 1 && this.runMs > 2500 ? this.noseMs + dt : 0;
    if (this.noseMs > STUCK_MS && this.hud) {
      this.hud.tip.textContent = tr(BACKS[this.inHand()]);
      this.hud.tip.hidden = false;
      this.nosing = true;
    } else if (this.nosing && (car.speed > 3 || this.state !== 'run')) {
      this.nosing = false;
      this.hideTip();
    }
    /* and round the wrong way, where a spin leaves them: nothing is paid there
     * and nothing said so. Driving that way, and not backing out of a wall */
    const { on } = this.me;
    const along = car.vx * on.hx + car.vz * on.hz;
    const wrong = along < -4 && car.hx * on.hx + car.hz * on.hz < -0.4 && !car.tumble.on;
    this.wrongMs = wrong ? this.wrongMs + dt : 0;
    if (this.wrongMs > 1200) {
      this.wrongMs = -1300;
      this.say('Wrong way', '', 'bad', 1500);
    }
  }

  /* The car ahead, as a driver behind it is told of it (./bot.js). */
  ahead() {
    const { them } = this;
    const L = this.chased || (this.chased = {});
    L.x = them.car.x;
    L.z = them.car.z;
    L.vx = them.car.vx;
    L.vz = them.car.vz;
    L.s = them.on.s;
    L.d = them.on.d;
    L.slip = them.car.slip;
    return L;
  }

  /* Whether a rival is one to light their tyres up on the line: the bold and
   * the late ones, who have something to say with them. */
  get showy() {
    return ['bold', 'late'].includes(MANNERS[this.manner].id);
  }

  /* The bot's hands, and it put back on the road when it has lost it. */
  drive(dt) {
    const { me, them, bot } = this;
    /* the player, as the rival is told of them, in front or behind */
    const L = this.lead;
    L.x = me.car.x;
    L.z = me.car.z;
    L.vx = me.car.vx;
    L.vz = me.car.vz;
    L.s = me.on.s;
    L.d = me.on.d;
    L.slip = me.car.slip;
    if (!this.leading && this.state === 'run' && !this.pal) {
      bot.waitFor(this.passed ? 0 : this.apart || 0, this.skill);
    }
    /* (nobody is chased who is standing still) */
    const after = this.leading && !(this.pal > 0 && this.idleMs > 1200);
    const q = bot.drive(dt, them.car, after ? L : null, this.leading ? null : L);
    const I = them.input;
    I.throttle = q.throttle;
    I.brake = q.brake;
    I.steer = q.steer;
    I.hand = q.hand;
    I.clutch = q.clutch;
    I.shift = 0;
    if (this.state === 'out' && !this.slow) {
      I.throttle *= 0.3;
    }
    if (bot.lost && (!them.car.tumble.on || them.car.tumble.down)) {
      const s = them.on.s;
      const went = them.went;
      them.seat(s + 2, 0, 6);
      them.went = went + 2;
      bot.stuck = 0;
      bot.t = 0;
      them.judge.lose('back');
    }
  }

  /* How near the tail is to the wall it is swung at. */
  tail(car) {
    const side = car.slip < 0 ? -1 : 1;
    const hl = car.spec.length / 2;
    const hw = car.spec.width / 2;
    /* the slide's outside: the way it is going, seen from the car */
    const rx = -car.hz * side;
    const rz = car.hx * side;
    return this.walls.ray(car.x - car.hx * hl * 0.92 + rx * hw, car.z - car.hz * hl * 0.92 + rz * hw, rx, rz, 3);
  }

  /*
   * IN A ROOM, a friend's car just ahead is one to be chased: sitting on
   * their door pays into the slide the way it does behind a bot. It is never
   * in the hundred, which is for the road and the same with nobody about.
   */
  mateAhead() {
    const { car } = this.me;
    let best = null;
    let near = 13;
    for (const g of this.dh.guests.list) {
      if (!g.on) {
        continue;
      }
      const dx = g.x - car.x;
      const dz = g.z - car.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const v = Math.sqrt(g.vx * g.vx + g.vz * g.vz);
      /* ahead is the way this car is going, not the way it points */
      if (d < near && v > 4 && dx * car.vx + dz * car.vz > 0.3 * d * car.speed) {
        near = d;
        best = g;
      }
    }
    this.mate = best;
    if (!best) {
      return null;
    }
    this.lead = this.lead || {};
    this.lead.slip = Math.atan2(-best.vx * best.hz + best.vz * best.hx, best.vx * best.hx + best.vz * best.hz);
    this.lead.gap = Math.max(0, near - 3.1);
    this.lead.passed = false;
    return this.lead;
  }

  look(dt, duel) {
    const { me, them } = this;
    me.place();
    let lead = null;
    if (duel) {
      them.place();
      const dx = them.car.x - me.car.x;
      const dz = them.car.z - me.car.z;
      this.apart = Math.max(0, Math.sqrt(dx * dx + dz * dz) - 3.1);
      /* whoever chases is behind, or they are not chasing */
      const front = this.leading ? them : me;
      const other = this.leading ? me : them;
      /* side by side it is which nose is ahead; further off than a bend it is
       * how far each has come, or a hairpin turns it round */
      if (this.pal > 0) {
        const half = this.C.length / 2;
        this.beside2(this.apart > 12 ? wrapS(this.C, them.on.s - me.on.s + half) - half : dx * me.on.hx + dz * me.on.hz, this.state === 'run' ? dt : 0);
      } else {
        this.passed = this.apart > 12 ? front.went > other.went
          : (front.car.x - other.car.x) * other.on.hx + (front.car.z - other.car.z) * other.on.hz > 1.2;
      }
      if (this.leading) {
        lead = null;
      } else {
        lead = this.lead;
        lead.slip = them.car.slip;
        lead.gap = this.apart;
        lead.passed = this.passed;
        this.passedMs += this.passed && this.state === 'run' ? dt * 1000 : 0;
      }
    } else {
      lead = this.mateAhead();
    }
    if (this.posts.touch(me.car) && this.sound) {
      this.sound.event('post');
    }
    if (duel) {
      this.posts.touch(them.car);
    }
    this.struck(me, dt, true);
    if (duel) {
      this.struck(them, dt, false);
    }
    if (this.state !== 'run') {
      me.hit.v = 0;
      me.hit.n = 0;
      return;
    }
    this.runMs += dt * 1000;
    this.mind(dt);
    const gap = Math.abs(me.car.slip) > SLIDE ? this.tail(me.car) : 9;
    /* round and round on the spot is nobody's spin */
    if (!this.donut.on) {
      me.judge.step(dt, me.car, me.on, me.hit, gap, lead, me.went);
    }
    if (duel) {
      const L = this.lead2 || (this.lead2 = {});
      L.slip = me.car.slip;
      L.gap = this.apart;
      L.passed = this.passed;
      them.judge.step(dt, them.car, them.on, them.hit, 9, this.leading ? L : null, them.went);
      them.judge.events.length = 0;
    }
    me.hit.n = 0;
    me.hit.v = 0;
    this.heardJudge();
    this.take.put(this.runMs, me, duel ? them : null);
  }

  /* What a touch looks, sounds and feels like. */
  struck(e, dt, mine) {
    const h = e.hit;
    e.touchT -= dt;
    this.crashes.struck(mine ? 0 : 1, e, this.runMs, this.state === 'run');
    if (h.n > 0 && h.v > 0.6) {
      const k = clamp(h.v / 7, 0, 1);
      if (e.touchT <= 0 || h.v > 2.5) {
        e.touchT = 0.09;
        this.fx.sparks(h.x, h.y, h.z, e.car.vx, e.car.vz, Math.round(3 + 12 * k));
        if (mine) {
          this.cams.bump(0.25 + 0.7 * k);
          if (this.sound) {
            this.sound.event('hit', k);
          }
          this.rumble(0.3 + 0.7 * k, 0.5, 90 + 180 * k);
          /* and in the wheel: the front thrown aside, less so the tail */
          const c = e.car;
          const ahead = (h.x - c.x) * c.hx + (h.z - c.z) * c.hz > 0 ? 1 : 0.4;
          this.jolt = (-h.nx * c.hz + h.nz * c.hx > 0 ? 1 : -1) * ahead * Math.min(9, h.v * 2.4);
        }
      }
      e.scrape = 1;
    } else {
      e.scrape = Math.max(0, (e.scrape || 0) - dt * 6);
      if (h.n > 0 && h.rub > 4) {
        e.scrape = clamp(h.rub / 14, 0, 1);
        if (e.touchT <= 0) {
          e.touchT = 0.05;
          this.fx.sparks(h.x || e.car.x, h.y || e.car.y + 0.3, h.z || e.car.z, e.car.vx, e.car.vz, 2);
        }
      }
    }
    h.rub = 0;
    if (!mine) {
      h.n = 0;
      h.v = 0;
      h.car = false;
    }
  }

  heardJudge() {
    const J = this.me.judge;
    const S = this.sound;
    const B = this.pair ? this.banter : null;
    for (const e of J.events) {
      if (B && YOURS.includes(e.kind)) {
        B.hear('yours');
      } else if (B && ((e.kind === 'clip' && e.q > 0.9) || (e.kind === 'bank' && e.n > 2500))) {
        B.hear('wow');
      }
      switch (e.kind) {
        case 'start':
          this.swungN = 0;
          break;
        case 'link': {
          if (e.free && this.prefs.swung < 2) {
            this.prefs.swung = 2;
            write(PREFS, this.prefs);
          }
          /* swung down a straight it is counted, on the first and every third:
           * it was a dozen of the same three words in half a minute */
          this.swungN = e.free ? (this.swungN || 0) + 1 : 0;
          const n = e.free ? this.swungN : e.n;
          if (!e.free || n === 1 || n % 3 === 0) {
            this.say(e.free && n === 1 ? 'Side to side!' : n > 2 ? `Link x${n}` : 'Linked!', '', '', 700);
          }
          S && S.event('link');
          break;
        }
        case 'clip':
          if (this.hud) {
            this.hud.mark(e.i, e.q);
          }
          if (e.q > 0.55) {
            this.say(e.q > 0.9 ? 'Perfect clip!' : 'Clip!', '', 'good', 750);
            this.rumble(0.15, 0.3 + 0.4 * e.q, 70);
            S && S.event('good');
          }
          break;
        case 'zone':
          if (this.hud) {
            this.hud.mark(e.i, e.q);
          }
          if (e.q > 0.55) {
            this.say(e.q > 0.85 ? 'Zone filled!' : 'Zone!', '', 'good', 750);
            S && S.event('good');
          }
          break;
        case 'box':
          this.say(`+${big(e.n)}`, '', e.row ? 'good' : '', 650);
          S && S.event('good');
          break;
        case 'brush':
          this.say('Wall kiss!', '', '', 850);
          S && this.cheer(false);
          break;
        case 'doors':
          this.say('On the door!', '', '', 850);
          S && this.cheer(false);
          break;
        case 'bank':
          /* and the best of a run so far whatever it came to, or somebody new
           * holds their first slide and is told nothing */
          if (e.n > 900 || (e.n > 150 && e.n >= J.best)) {
            /* a fast bend's own word is on the screen as often as not, or about
             * to be, and one is not to wipe the other off it */
            const Q = this.sweep;
            const fast = Q.saidMs > 0 ? Q.said : (Q.held > 0.9 && Q.top > 25 ? trf('Sideways at {0} km/h', Math.round(Q.top * 3.6)) : '');
            this.say(`+${big(e.n)}`, fast || (e.x > 1 ? `x${Math.floor(e.x)}` : ''), '', fast ? 1700 : 950);
            if (fast) {
              Q.held = 0;
              Q.saidMs = 0;
            }
            S && S.event('bank');
            S && this.cheer(e.n > 6000);
          }
          break;
        case 'spin':
          this.say('Spun!', e.n > 200 ? `${big(e.n)} lost` : '', 'bad', 1000);
          S && S.event('lose');
          break;
        case 'off':
          this.say('Off the road!', '', 'bad', 1000);
          break;
        case 'slow':
          this.say('Too slow to slide', '', '', 1000);
          break;
        case 'hit':
        case 'bang':
          this.say(e.kind === 'bang' ? 'Contact!' : 'Wall!', e.n > 200 ? `${big(e.n)} lost` : '', 'bad', 1000);
          break;
        default:
      }
    }
    J.events.length = 0;
  }

  /* A pad has no rim to say it with: what the car does (./felt.js), rough
   * ground and a gear going in are in the hands instead, looked at twenty times
   * a second and said ten. */
  buzz(dt) {
    const glass = this.onGlass();
    if (this.hands.src !== 'pad' && !glass) {
      return;
    }
    const { car } = this.me;
    this.shifted = this.shifted || car.gear !== this.wasGear;
    this.wasGear = car.gear;
    this.buzzMs = (this.buzzMs || 0) - dt;
    this.feltMs = (this.feltMs || 0) + dt;
    if (this.feltMs < 50) {
      return;
    }
    const F = this.felt.step(this.feltMs / 1000, car, this.me.input.throttle, this.me.input.brake, this.me.judge && this.me.judge.paint);
    this.feltMs = 0;
    if (F.thump) {
      this.buzzMs = 90;
      this.rumble(F.strong, F.weak, 80);
    } else if (glass) {
      /* a phone in the hand has one motor and no strength to it: it knocks as
       * the tail lets go and comes back, and says nothing else */
      this.shifted = false;
    } else if (this.shifted && car.speed > 2) {
      this.buzzMs = 110;
      this.rumble(0.35, 0.2, 90);
    } else if (this.buzzMs <= 0 && Math.max(F.strong, F.weak, F.left, F.right) > 0.03) {
      this.buzzMs = 100;
      this.rumble(F.strong, F.weak, 110, F.left, F.right);
    }
    this.shifted = false;
  }

  /* Driven by thumbs, and by nothing with a motor of its own. */
  onGlass() {
    return Boolean(this.hasTouch && this.touch.used && this.hands.src !== 'pad' && this.hands.src !== 'wheel');
  }

  /* A pad that can shake, does, and one that can shake its triggers too has
   * `left` and `right` in them. */
  rumble(strong, weak, ms, left = 0, right = 0) {
    if (this.hands.src !== 'pad') {
      if (this.onGlass() && this.rig.cfg.pad.shake > 0 && navigator.vibrate) {
        navigator.vibrate(Math.round(Math.min(160, 8 + ms * strong * 0.5)));
      }
      return;
    }
    const g = this.pad();
    const a = g && g.vibrationActuator;
    const k = this.rig.cfg.pad.shake;
    if (a && a.playEffect && k > 0) {
      const own = (left > 0 || right > 0) && a.effects && a.effects.includes('trigger-rumble');
      a.playEffect(own ? 'trigger-rumble' : 'dual-rumble', {
        startDelay: 0,
        duration: ms,
        weakMagnitude: Math.min(1, weak * k),
        strongMagnitude: Math.min(1, strong * k),
        ...(own ? { leftTrigger: Math.min(1, left * k), rightTrigger: Math.min(1, right * k) } : null),
      }).catch(() => {});
    }
  }

  /* What the sound needs of a car. */
  /* What a car is heard by. Nothing of this page is read, so a check can ask. */
  heard(e, idle = false) {
    const H = e.hears || (e.hears = {});
    const c = e.car;
    const W = c.wheels;
    heardOf(c, H);
    if (idle) {
      H.rpm = c.spec.idle;
      H.load = 0;
    }
    H.loose = W[2].kind === 'tarmac' ? 0 : 1;
    H.scrape = e.scrape || 0;
    H.pop = c.throttleAt < 0.1 && c.rpm > c.spec.redline * 0.55 && (c.boost > 0.25 || c.blow > 0.2);
    H.crowd = 0.25;
    return H;
  }

  /* What a car drops this frame. */
  trail(slot, e, body, dt) {
    const p = e.pose;
    this.fx.from(slot, p, body, dt, slot === 0 ? this.dye : this.theirs);
    const h = this.heard(e);
    e.popT = (e.popT || 0) - dt;
    if ((h.pop || (e.car.limitT > 0 && e.car.throttleAt > 0.6)) && e.popT <= 0) {
      e.popT = 0.06 + 0.1 * Math.random();
      const [x, z] = body.pipe;
      /* down a hill the end of the pipe is high, and up one it is low */
      this.fx.flame(p[0] + p[3] * x - p[4] * z, p[1] + 0.3 + p[P.pitch] * x - p[P.roll] * z, p[2] + p[4] * x + p[3] * z, e.car.vx, e.car.vz, 0.075 + 0.07 * Math.random());
    }
  }

  show(dt, paused) {
    const { me, them } = this;
    const duel = this.pair;
    const ahead = paused ? 0 : this.acc;
    const p = me.draw(ahead);
    const lens = dt;
    dt *= this.rate();
    this.drawn.me.put(p, this.sway);
    if (duel) {
      this.rivalPose = them.draw(ahead);
      this.drawn.them.put(this.rivalPose, this.sway);
    }
    this.neon();
    if (!paused) {
      this.trail(0, me, this.drawn.me.body, dt);
      if (duel) {
        this.trail(1, them, this.drawn.them.body, dt);
      }
      this.posts.frame(dt);
      /* paper comes down at its own pace, whatever the time does over the line */
      this.paper.frame(lens * PAPER, this.cams.cam);
      this.loose.frame(dt);
      this.race();
      this.bulbs.frame(dt, p, this.dh.self.show, this.dh.light.night > 0.5, this.cams.cam);
      this.fx.fall(dt, this.cams.cam, p[P.speed]);
      this.wing.frame(dt, p, this.state === 'wait', this.flown(), !BEHIND.has(this.prefs.cam));
    }
    this.fx.frame(this.clock);
    this.tell(p);
    this.lens(p, paused ? 0 : lens);
    this.noise(lens * 1000, paused);
    if (this.hud && !paused) {
      this.paint(lens * 1000);
    }
  }

  /* Whether the camera quad is up (./wingman.js): while you drive, on a map
   * whose fences and lamps paid for it, and not where a friend's own is, nor when the
   * picture is a quad's already. */
  flown() {
    if (this.wired === undefined) {
      this.wired = Boolean((this.env.scene || this.dh.map.scene).getObjectByName('wire'));
    }
    return this.wired && (this.state === 'wait' || this.state === 'run' || this.state === 'out') && this.prefs.cam !== 'quad' && !(this.meet && this.meet.on) && this.filmers.size === 0;
  }

  /* After dark there is a light under both cars, in the colour of their smoke,
   * or of their second paint where that is white. */
  neon() {
    const { light } = this.dh;
    this.drawn.me.neon(light, this.dye);
    if (this.drawn.them) {
      this.drawn.them.neon(light, this.theirs);
    }
  }

  /* How the battle stands, by both runs of it. */
  tally() {
    const [a, b] = this.score;
    const last = this.round % 2 === 1;
    const mine = tenth(a[0].total + (b ? b[0].total : 0));
    const theirs = tenth(a[1].total + (b ? b[1].total : 0));
    const tie = last && Math.abs(mine - theirs) <= AGAIN;
    return { last, mine, theirs, tie, won: last && !tie && mine > theirs };
  }

  lens(p, dt) {
    if (this.camFriend) {
      const f = this.filmers.get(this.friend);
      if (f && performance.now() - f.at < FILMER_GONE_MS) {
        this.inside(false);
        this.through(f.x, f.y, f.z, f.q, f.bot, p);
        return;
      }
      this.camFriend = false;
      this.cams.cut();
    }
    const near = this.pair && this.them && this.drawn.them && this.drawn.them.visible ? this.rivalPose : null;
    if (this.peek) {
      this.inside(true, p, dt, this.me);
      this.cams.drive('seat', this.peekPose(p), 0.016);
      return;
    }
    if (this.meet && this.meet.on) {
      this.inside(false);
      this.cams.shape = window.innerWidth / Math.max(1, window.innerHeight);
      this.meet.lens(this.cams, p, near);
      return;
    }
    const round = this.state === 'out' && this.slow;
    if (this.hud && round !== this.rounding) {
      this.rounding = round;
      this.hud.box.classList.toggle('is-line', round);
    }
    this.inside(this.prefs.cam === 'seat' && !round, p, dt, this.me);
    if (round) {
      this.cams.round(p, dt, clamp((SLOW_MS - this.outMs) / (SLOW_MS - 350), 0, 1), near);
    } else {
      this.cams.still = this.donut.on;
      this.cams.drive(this.prefs.cam, p, dt, this.leading ? null : near, this.leading ? near : null);
    }
    const from = round || BEHIND.has(this.prefs.cam) ? this.cams.cam : null;
    if (from) {
      this.fx.clearOf(p[P.x], p[P.y], p[P.z], p[P.hx], p[P.hz], from, p[P.roll], p[P.pitch]);
      if (this.dh.guests && this.dh.guests.fx) {
        this.dh.guests.fx.clearOf(p[P.x], p[P.y], p[P.z], p[P.hx], p[P.hz], from, p[P.roll], p[P.pitch]);
      }
    }
  }

  /* Into the driver's seat, or out of it. The cabin is built the first time
   * somebody sits in it. `who` is null for a car that is being watched back,
   * whose hands are told from how its wheels were turned. */
  inside(on, p = null, dt = 0, who = null) {
    /* the car's own dials are there to be read, so the page's is put away:
     * the gear and the speed stay */
    if (this.hud) {
      const own = on && who !== null;
      if (own !== this.dialled) {
        this.dialled = own;
        this.hud.box.classList.toggle('is-seat', own);
      }
    }
    if (!on) {
      if (this.cabin) {
        this.cabin.show(false);
      }
      return;
    }
    this.seated();
    this.cabin.show(true);
    dress(this.cabin);
    this.cams.wide = seatView().fov || 64;
    this.cams.glance = this.prefs.glance * seatView().head;
    let K = null;
    if (who) {
      K = this.rimNow || (this.rimNow = { rim: null, hand: 0, boost: 0 });
      K.rim = who.input.rim !== null && who.input.rim !== undefined ? who.input.rim : null;
      K.hand = who.input.hand;
      K.boost = who.car.boost || 0;
    }
    this.cabin.set(p, dt, K);
    const M = who && this.pair && this.leading ? this.mirror : null;
    this.cabin.chased(M, M && who.car, M && this.them.car);
  }

  seated() {
    if (!this.cabin) {
      this.cabin = new Cabin(this.drawn.me, this.dh.land, this.dye);
      this.cabin.show(false);
      this.cams.cabin = this.cabin;
    }
  }

  /*
   * THE NEXT RUN, MADE READY WHILE THE SET UP PAGE IS UP: the seat, the smoke
   * and the cars, made and sent to the card. Left to the first slide or the
   * first look from the seat, each is a late frame in the middle of it, and
   * left to the press of Drive (as it was) they are one frame of a fifth of a
   * second at the start of the run, on a fast card too. So it is done when the
   * page has stood still a moment, and a moment after the results are open, where
   * the run after the first best one has a ghost to draw. The start still asks,
   * for whoever is quicker than the page.
   */
  ready(dt) {
    const f = this.prefs;
    if (this.state === 'garage') {
      this.pal = this.company(f.mode);
    }
    /* once the loading page is off this one: under it, nothing is painted */
    this.sat = (this.sat || 0) + dt;
    if (this.sat > PAINT_MS && this.hud) {
      this.hud.rehearse();
    }
    const now = this.state === 'done' ? `${this.mode} ` : `${f.mode} ${f.car} ${f.livery} ${f.smoke} ${this.skill} ${f.ghost} ${f.pal} ${this.C.id} ${f.help} ${this.hour()}`;
    if (now !== this.asked) {
      this.asked = now;
      /* (under the results it waits till they are open and being read) */
      this.askedMs = this.state === 'done' ? READ_MS : (this.sentAll ? READY_MS : 0);
      this.isReady = false;
    }
    this.askedMs -= dt;
    if (this.isReady && !tried && this.state !== 'done') {
      /* everything is made: what is left is to have driven once */
      this.tryout = this.tryout || new Tryout(this, planOf(this.C, 1));
      if (!this.tryout.go(TRY_MS)) {
        tried = true;
        this.tryout = null;
      }
    }
    if (this.isReady || this.askedMs > 0 || !this.env.warm) {
      return;
    }
    this.isReady = true;
    const mode = this.state === 'done' ? this.mode : (f.mode === 'cup' ? 'battle' : f.mode);
    const ghost = mode === 'run' && f.ghost && !this.friends() ? this.readGhost() : null;
    if ((mode === 'battle' || this.pal > 0) && this.state === 'garage') {
      this.rival();
      this.drawn.them.visible = false;
    }
    if (this.state === 'done') {
      this.coming();
    }
    this.warm(mode, ghost);
  }

  warm(mode = this.mode, ghost = this.ghostRun) {
    const key = `${this.me.id} ${this.prefs.livery} ${this.hour()} ${mode === 'battle' || this.pal > 0 ? this.skill : ''} ${ghost ? this.ghostOf(ghost) : ''}`;
    if (this.warmed === key || !this.env.warm) {
      this.sendOff();
      return;
    }
    /* all there is, the once, and after that only what this game hung in it */
    const all = !this.sentAll;
    this.warmed = key;
    this.seated();
    if (ghost) {
      this.ghostCar(ghost);
    }
    /* and the shapes a first knock bends, a copy of the car's own */
    this.drawn.me.brace();
    if ((mode === 'battle' || this.pal > 0) && this.drawn.them) {
      this.drawn.them.brace();
      /* (nobody in it yet, and the picture of them sent) */
      this.cabin.chased(this.mirror, this.me.car, this.me.car);
    }
    this.env.warm(all ? null : this.group);
    this.sentAll = true;
    this.sendOff();
  }

  unseat() {
    this.warmed = null;
    if (this.cabin) {
      this.cabin.show(false);
      this.leaves(this.cabin);
      this.cabin = null;
      this.cams.cabin = null;
    }
  }

  /* What is in your own tyres, and nobody else's. */
  get theirs() {
    return rivalDye(this.skill, this.prefs.smoke);
  }

  get dye() {
    return dyeOf(this.prefs.smoke, performance.now());
  }

  /* The nearest friend's car, by what can be told of it from outside: how
   * fast it goes, whether it smokes, and gears guessed from the speed. */
  heardFriend() {
    const C = this.cam;
    let best = null;
    let most = 70 * 70;
    for (const g of this.dh.guests.list) {
      const d = (g.x - C[0]) ** 2 + (g.z - C[2]) ** 2;
      if (g.on && d < most) {
        most = d;
        best = g;
      }
    }
    if (!best) {
      return null;
    }
    const p = best.car.pose;
    const H = best.hears || (best.hears = { car: { x: 0, z: 0, vx: 0, vz: 0 } });
    const v = p[P.speed];
    const smoke = p[P.smokeR];
    const top = [0, 11, 18, 26, 36, 60];
    let gear = 1;
    while (gear < 5 && v > top[gear] * 0.92) {
      gear += 1;
    }
    H.id = DRIFT_CARS[best.body.id] ? best.body.id : CARS[0];
    const S = DRIFT_CARS[H.id];
    H.rpm = clamp(smoke > 0.1 ? 0.62 + 0.3 * (v / 30) : v / top[gear], 0.16, 1) * S.redline;
    H.load = p[P.throttle];
    H.boost = smoke > 0.1 ? 0.7 : 0.2;
    H.blow = 0;
    H.cut = 0;
    H.gear = gear;
    H.v = v;
    H.howl = smoke > 0.02 ? 2.2 + 8 * smoke : 0;
    H.loose = 0;
    H.scrape = 0;
    H.pop = false;
    H.crowd = 0;
    H.car.x = best.x;
    H.car.z = best.z;
    H.car.vx = best.vx;
    H.car.vz = best.vz;
    return H;
  }

  /* The horn. Whoever is near answers with theirs, and a few of the people
   * have their cameras out. */
  toot() {
    if ((this.state !== 'wait' && this.state !== 'run') || !this.horn.toot(this.sound)) {
      return;
    }
    this.bulbs.pop(3);
    this.stands.roar(false);
    if (this.friends()) {
      this.honked = ((this.honked || 0) % 4) + 1;
      this.tellRoom();
      /* and once more: a room takes only so many words a second, and the one
       * just before this may have been the last of them */
      this.tellMs = 500;
    }
  }

  /* A friend's horn, and for a moment who it was. */
  tooted(ms, quiet) {
    this.honkMs -= ms;
    for (const g of this.dh.guests.list) {
      if (g.honks !== g.heard) {
        const had = g.heard !== undefined;
        g.heard = g.honks;
        if (had && g.on && !quiet) {
          this.horn.friend(this.sound, g.id, Math.hypot(g.x - this.me.car.x, g.z - this.me.car.z));
          this.honkMs = 1100;
          this.honkBy = g.id;
        }
      }
    }
  }

  /* The people beside the road let go: those who saw it, and at the end of a
   * run, `least`, somebody always did. */
  cheer(big, least = 0) {
    this.wing.flip(big);
    this.bulbs.pop(big ? 12 : 4);
    if (!this.stands.roar(big, least)) {
      this.sound.cheer(big);
    }
  }

  noise(ms, quiet) {
    this.tooted(ms, quiet);
    if (!quiet) {
      this.answered = this.horn.frame(ms, this.pair ? this.apart || 0 : Infinity, this.pair ? MANNERS[this.manner].id : '');
    }
    if (this.sound) {
      const H = this.heard(this.me);
      const { car } = this.me;
      this.stands.frame(ms, this.cam, this.cams.useQuat ? this.cams.quat : null, this.dh.self.show, false, quiet);
      if (this.stands.ready) {
        H.crowd = 0;
      }
      H.slow = 0.45 + 0.55 * this.rate();
      H.inside = this.rate() < 1 ? 0 : (this.prefs.cam === 'seat' ? 1 : (this.prefs.cam === 'bonnet' ? 0.4 : 0));
      this.sound.frame(ms, H, quiet);
    }
    const mate = !this.pair && this.env.audio && this.dh.guests.list.length ? this.heardFriend() : null;
    if (mate) {
      this.voice('sound2', mate.id);
    }
    if (this.sound2) {
      const e = mate || this.them;
      if (!e) {
        this.sound2.frame(ms, this.heard(this.me), true);
        return;
      }
      const on = Boolean(mate) || (this.pair && this.state !== 'garage');
      const h = mate || this.heard(e);
      const C = this.cam;
      const dx = e.car.x - C[0];
      const dz = e.car.z - C[2];
      const d = Math.sqrt(dx * dx + dz * dz) || 1;
      h.slow = mate ? 1 : 0.45 + 0.55 * this.rate();
      h.near = on ? 1 / (1 + (d * d) / 120) : 0;
      const fx = C[3] - C[0];
      const fz = C[5] - C[2];
      const l = Math.sqrt(fx * fx + fz * fz) || 1;
      h.side = (-dx * fz + dz * fx) / (l * d);
      h.closing = -((e.car.vx - this.me.car.vx) * dx + (e.car.vz - this.me.car.vz) * dz) / d;
      this.sound2.frame(ms, h, quiet || !on);
    }
  }

  paint(ms) {
    const H = this.hud;
    const { me, them } = this;
    H.frame(ms, me.car, me.judge, me.car.spec);
    if (this.seenFrom !== this.prefs.cam) {
      this.seenFrom = this.prefs.cam;
      H.box.classList.toggle('is-high', this.prefs.cam === 'quad');
    }
    const L = this.places || (this.places = []);
    L.length = 0;
    L.push({ x: me.car.x, z: me.car.z, kind: '' });
    if (this.pair) {
      L.push({ x: them.car.x, z: them.car.z, kind: 'them' });
      const lead = this.leading ? them : me;
      const near = lead.judge.near || 0;
      if (this.leading && this.mirror) {
        this.mirror.frame(me.car, them.car);
      }
      H.gapTo(near, near > 0.62 ? '#7fd3b4' : (near > 0.3 ? '#ffb03a' : '#ff6a5c'));
      H.text('vsLine', H.vsLine, this.apart === undefined ? '' : (this.passed && !this.leading ? 'Drop back behind them' : `${Math.round(this.apart)} m ${this.leading ? (this.passed ? 'ahead' : 'behind you') : 'ahead'}`));
      if (this.state === 'run' && this.countSaid === 0) {
        H.says(this.banter.frame(ms, this.leading, near, this.passed ? 0 : this.apart || 0, this.bot.wits.slips));
      } else if (this.round === 0) {
        H.says(this.count > 900 ? this.greeting : '');
      }
      if (this.answered) {
        H.says(HONK);
      }
    } else if (this.mate && this.state === 'run') {
      const near = clamp(1 - (this.lead.gap - 0.9) / 8, 0, 1);
      this.mateMs = 1200;
      H.vs.hidden = false;
      if (H.last.vsName !== this.mate.name) {
        H.last.vsName = this.mate.name;
        H.vsName.textContent = this.mate.name;
      }
      H.gapTo(near, near > 0.62 ? '#7fd3b4' : (near > 0.3 ? '#ffb03a' : '#ff6a5c'));
      H.text('vsLine', H.vsLine, `${Math.round(this.lead.gap)} m ahead`);
      H.says(this.honkMs > 0 && this.honkBy === this.mate.id ? HONK : '');
    } else if (this.mateMs > 0) {
      this.mateMs -= ms;
      H.vs.hidden = this.mateMs <= 0;
    }
    for (const g of this.dh.guests.list) {
      if (g.on) {
        L.push({ x: g.x, z: g.z, kind: 'friend' });
      }
    }
    H.put(L);
    if ((this.mode === 'run' || this.mode === 'battle') && this.state === 'run' && this.C.corners.length > 1) {
      /* the end is said before it comes: a run that only stopped was one that
       * "seems to end early" (the owner, 2026-12-24) */
      if (me.went < 20) {
        this.warned = false;
        this.lastAt = lastBend(this.C);
      } else if (!this.warned && me.went > this.lastAt - 25) {
        this.warned = true;
        this.say('Last bend!', '', 'good', 1300);
      }
    }
    /* and at the end of every bend, how it stands against the best */
    if (this.mode === 'run' && this.state === 'run') {
      const Q = this.splits.pass(me.went, me.judge);
      if (Q && Q.by !== null) {
        this.splitMs = 3400;
        H.split(Q.by, Q.by === 0 ? tr('Level with your best') : trf(Q.by > 0 ? '{0} up on your best' : '{0} down on your best', mark(Math.abs(Q.by))));
      } else if (this.splitMs > 0) {
        this.splitMs -= ms;
        if (this.splitMs <= 0) {
          H.split(null, this.underLine());
        }
      }
    }
    if ((this.mode === 'run' || this.mode === 'battle') && this.state === 'run' && this.C.laps > 1 && !(this.underMs > 0) && !(this.splitMs > 0)) {
      const lap = Math.min(this.C.laps, 1 + Math.floor(me.went / this.C.length));
      if (lap !== this.onLap) {
        /* over the line: they are told, or a lap is only a small number that
         * changed in a corner of the screen */
        if (lap > 1 && lap > this.onLap) {
          this.say(lap === this.C.laps ? 'Last lap!' : `Lap ${lap}`, `${big(me.judge.points)} points`, 'good', 1300);
          H.fresh();
        }
        this.onLap = lap;
      }
      H.text('under', H.under, `Lap ${lap} of ${this.C.laps}${this.mode === 'run' && this.best && this.best.total ? `, best ${mark(this.best.total)}` : ''}`);
    }
  }

  /* ---------------------------------------------------------------- */
  /* The best run beside this one                                      */
  /* ---------------------------------------------------------------- */

  readGhost() {
    const g = read(GHOST + this.list(), null);
    return g && Array.isArray(g.at) && g.at.length > 70 && g.at.length % 7 === 0 && g.at.every(Number.isFinite) ? g : null;
  }

  hideGhost() {
    if (this.drawn.ghost) {
      this.drawn.ghost.visible = false;
    }
  }

  ghostOf(g) {
    return `${g.car} ${g.livery}`;
  }

  /* The car the ghost is drawn as, out of sight until it is raced. */
  ghostCar(g) {
    const kind = this.ghostOf(g);
    if (this.drawn.ghost && this.ghostKind !== kind) {
      /* the best run is another car's since */
      this.drawn.ghost.dispose();
      this.drawn.ghost = null;
    }
    if (!this.drawn.ghost) {
      this.ghostKind = kind;
      const c = new DrawnCar(g.car && DRIFT_BODIES[g.car] ? g.car : this.prefs.car, g.livery || 0, { size: 512, light: { ...this.dh.light, cheap: true }, shadow: false });
      for (const m of [c.material, c.rims]) {
        m.transparent = true;
        m.opacity = 0.34;
        m.depthWrite = false;
        m.userData.ghost = true;
      }
      c.shade.visible = false;
      c.visible = false;
      this.drawn.ghost = c;
      this.ghostPose = new Float32Array(POSE);
      this.group.add(c.root);
    }
  }

  race() {
    const g = this.ghostRun;
    if (!g || this.state === 'out') {
      this.hideGhost();
      return;
    }
    this.ghostCar(g);
    const D = g.at;
    const t = this.runMs;
    const n = D.length / 7;
    let i = clamp(this.gi || 0, 0, n - 2);
    if (D[i * 7] > t) {
      i = 0;
    }
    while (i < n - 2 && D[(i + 1) * 7] <= t) {
      i += 1;
    }
    this.gi = i;
    const a = i * 7;
    const u = clamp((t - D[a]) / Math.max(1, D[a + 7] - D[a]), 0, 1);
    const mix = (k) => D[a + k] + (D[a + 7 + k] - D[a + k]) * u;
    const p = this.ghostPose;
    p[0] = mix(1) / 100;
    p[2] = mix(2) / 100;
    const hx = mix(3);
    const hz = mix(4);
    const l = Math.hypot(hx, hz) || 1;
    p[3] = hx / l;
    p[4] = hz / l;
    /* its height is not kept, so it leans and no more: it drives on */
    p[6] = clamp(mix(5) / 1000, -0.4, 0.4);
    p[7] = mix(6) / 100;
    /* in the driver's own lap it is in the way */
    const near = Math.hypot(p[0] - this.me.car.x, p[2] - this.me.car.z) < 3.4;
    this.drawn.ghost.visible = !near && i < n - 2;
    this.drawn.ghost.put(p, 1);
  }

  aim(camera) {
    this.cams.aim(camera);
    through(camera, this.peek);
    if (this.state === 'done' && this.hud && !this.hud.panel.hidden && !this.take.paged && camera.aspect > 1.2) {
      /* the verdict is on the left: the car goes in the right of the frame */
      camera.rotateY(Math.atan(Math.tan((this.cams.fov * Math.PI) / 360) * camera.aspect * 0.42));
    }
  }

  get useQuat() {
    return this.cams.useQuat;
  }

  dispose() {
    this.over = true;
    this.shadows();
    if (this.dh.hours) {
      /* whoever flies here next has the place as it is */
      this.dh.hours.set('own');
    }
    this.dh.guests.eye = null;
    this.dh.guests.busy = false;
    again = this.state === 'garage' || this.state === 'film' ? null : {
      map: this.dh.map, id: this.dh.id, mode: this.cup ? 'cup' : this.mode, at: performance.now(),
    };
    if (this.dh.low) {
      this.dh.low(false);
    }
    if (this.sheet) {
      this.sheet.close();
    }
    if (this.hud) {
      closePadRow(this.hud.panel);
    }
    if (this.paging && this.paging.close) {
      this.paging.close();
    }
    if (this.wheel) {
      this.wheel.calm();
    }
    this.rig.watchMouse(false);
    this.take.dispose();
    this.dh.carSet.hide(false);
    if (this.traffic) {
      this.traffic.dispose();
      this.traffic = null;
    }
    if (typeof document !== 'undefined') {
      document.body.classList.remove('is-driving');
    }
    this.dh.self.on = false;
    this.unseat();
    for (const k of ['me', 'them', 'ghost']) {
      if (this.drawn[k]) {
        this.drawn[k].dispose();
        this.drawn[k] = null;
      }
    }
    this.sendOff(true);
    this.fx.dispose();
    this.loose.dispose();
    this.paper.dispose();
    this.trophy.dispose();
    this.wing.dispose();
    this.posts.dispose();
    if (this.tarmac) {
      this.tarmac.dispose();
    }
    this.group.removeFromParent();
    if (this.sound) {
      this.sound.dispose();
      if (this.env.audio.music && this.env.audio.music.setUnder) {
        this.env.audio.music.setUnder(1);
      }
    }
    this.stands.dispose();
    if (this.sound2) {
      this.sound2.dispose();
    }
    if (this.hud) {
      this.hud.dispose();
    }
  }
}
