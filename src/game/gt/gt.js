/*
 * THE GT3 GAME ON RYUSEI RING: the garage a car is picked in, a race against
 * eleven others or a clear track and a clock, and the film of it. The shell
 * drives it exactly as it drives a ride (rideTick in src/main.js, and
 * ../ride.js, which this answers the same questions as): the quad is held
 * where it is parked, `frame` is called once a frame, `cam` is where the lens
 * goes and `aim` turns it.
 *
 * What a race is, is ./race.js; how a car drives is ../../car/carmodel.js;
 * who else is in it is ./driver.js. This file is the pilot's own seat.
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
import {
  P, POSE, isOver, poseOf, standOf,
} from '../../car/drawncar.js';
import { Fireworks } from '../drift/fireworks.js';
import { mini } from '../minievents.js';
import { CarSound, heardOf, ready } from '../../car/carsound.js';
import { Neck } from '../../car/neck.js';
import { Arms } from '../../car/wheelhands.js';
import { GT3_CARS, GT3_ORDER, GT3_VOICE } from '../../car/specs-gt3.js';
import { GT3_BODIES } from '../../car/cars-gt3.js';
import { COLOURS, NUMBERS, PATTERNS, heardPaint, markOf, nextNumber, saidPaint } from '../../car/ownpaint.js';
import { paintOf, takenBut } from '../../car/paintshop.js';
import {
  circuit, nearest, pointAt, ring,
} from '../../maps/gtring/course.js';
import { HOURS } from '../../maps/gtring/hours.js';
import { blink } from '../../maps/gtring/cars.js';
import { landOf } from '../../maps/gtring/paint.js';
import { lookAgain } from './cockart.js';
import { BOT_ID_FIRST } from '../../net/roombots.js';
import { FilmScreen } from '../../ui/filmscreen.js';
import { AssistChip } from '../../ui/assistchip.js';
import { SetupSheet, make, press, resultActs } from '../../ui/gamesheet.js';
import { closePadRow, openPadRow, padRowKey } from '../../ui/padkeys.js';
import { GT_RINGS, mapById } from '../../maps/registry.js';
import { FREE } from '../../maps/tracks.js';
import { locked, offer, slip } from '../../share/steamlock.js';
import {
  Race, LEVELS, LEVELS_WERE, gridOf, inOrder, slotIn, stepAt, stepFor, wallsOf,
} from './race.js';
import {
  CUP_RACES, FLOOR, Night, TARGETS, cupFoe, cupNeeds, cupNow, cupRun, cupTable, cupWon, keepPlace, newCup, ordinal, placeAt, reached, readCup, saveCup, targetsFor, trophies,
} from './keep.js';
import { Heard, Teller } from './tell.js';
import {
  Driver, DRIVERS, habitOf, nothingKnown, rememberedBy, soreOf,
} from './driver.js';
import { racePath, speedsFor } from './line.js';
import { Quali } from './quali.js';
import { ADVICE, Coach } from './coach.js';
import { Drill, bendsOf } from './drill.js';
import {
  ghostList, ghostRead, hasGhostList, keepGhost, lapOn, ownGhost, tapeOfLap,
} from '../../share/rideghosts.js';
import { pacer } from './pacer.js';
import {
  AIDS, BIAS_MOST, HELP_WERE, MANUAL, Nowhere, SET, TC_MOST, WING_MOST, Wheel, assist, mind, setCar, setOf, wildOf, winged,
} from './help.js';
import { Hands, padFeel } from './hands.js';
import {
  Hud, Plan, colourOf, el, fmt, lapLong, roundsOf, signed, says,
} from './hud.js';
import { Cockpit } from './cockpit.js';
import {
  SEAT_KEY, seatView, setSeat, seatRow, seatKey, eyeAt, dress, through, whole,
} from '../../car/seatview.js';
import {
  Director, HEAD, Log, cutsOf, nearestS,
} from './replay.js';
import { DriveLine } from './driveline.js';
import { TrackFx, smoking } from './trackfx.js';
import { Knocks } from './knocks.js';
import { PLANS } from './plans.js';
import { trophy } from './trophy.js';
import { tr, trf } from '../../i18n/i18n.js';
import {
  MENU, MOUSE_SAYS, OWN, actionOf, controlsRow, drivenWith, menuPress, pausePress,
} from '../../input/rig.js';
import {
  GT_MOVES, LessonCard, capOf, carButtons, handsNow, kindName, lessonFor, lessonPrefs, teachAgain,
} from '../lesson.js';

/* How much of the driving is done for whoever is at the wheel. */
/* How loud a race car is: as loud as the drift cars once the field is round
 * it, which is what is held by scripts/loud-check.js. */
export const LOUD = 0.27;
/* And how much of the pilot's music is left under it: see Music.setUnder. */
const UNDER = 0.5;
export const HELP = [
  { id: 'full', name: 'Full help', about: 'It brakes, you steer.' },
  { id: 'steer', name: 'Steering help', about: 'You brake. It keeps you on the line.' },
  { id: 'some', name: 'Some help', about: 'You brake. The car keeps itself tidy.' },
  { id: 'none', name: 'Race car only', about: 'ABS and traction control, as the real one has. Tyres wear, brakes fade and fuel weighs, for everyone.' },
];
/* Where the picked car stands to be looked at: on the road, in the sun, with
 * the mountain behind it. */
export const STAND = {
  s: 1960, d: 0.6, turn: -2.8, steer: -0.32, look: 0.56,
};
/* The laps a race may be, up to about an hour's quarter of driving. */
const LAPS = [1, 2, 3, 5, 8, 12];
const FAR = 50;
const RIVALS = [3, 5, 7, 9, 11];
/* Where the grid has you: with half a dozen to pass, where your own best lap
 * of the circuit would have put you, or last. */
const GRIDS = ['In the pack', 'By your best lap', 'At the back', 'A lap to qualify'];
const QUALIFY = 3;
/* And how it gets away: from the lights, or already moving, two by two. */
const STARTS = ['Standing', 'Rolling'];
/* What is left of a rival's temper when it is spoken of: not over the knock. */
const SORE_READ = 57;
/* What sets the car while it is driven (src/input/rig.js has the buttons). */
const SET_KEYS = {
  Digit1: ['tc', -1, 'Traction control'], Digit2: ['tc', 1, 'Traction control'], Digit3: ['bias', -1, 'Brake balance'], Digit4: ['bias', 1, 'Brake balance'],
};
/* The circuits, as the garage turns through them: every one there is, in the
 * registry's own order. */
const TRACKS = Object.keys(GT_RINGS).filter((id) => mapById(id).id === id);
/* The pass the film behind the results opens on: this much before it and this
 * much after, ms of the race, and how much slowed. */
const PASS_FROM = 2600;
const PASS_TO = 1900;
const PASS_RATE = 0.5;
/* Over the last line this near to another car, in seconds, is a photo finish:
 * the film behind the results is of that, and slower still as they cross. */
const NOSE = 0.1;
const NOSE_RATE = 0.12;
/* What was asked for on a circuit that was not up yet: 'race', 'practice' or 'cup',
 * kept here while its map is built (toTrack in src/main.js). */
let then = '';
/* where a steering wheel's set up is kept: src/input/wheel.js */
const WHEEL_KEY = 'fpv.wheel.v1';
/* The car while its driver is in the menu of a room that races on. */
const ROLL = {
  throttle: 0, brake: 0.3, steer: 0, rim: null,
};
/* Which of the four it is, in the bits a pose has for a bike's falls and
 * jumps (../../net/pose.js). */
const rideOf = (car) => {
  const i = Math.max(0, GT3_ORDER.indexOf(car));
  return 0x20 | ((i & 1) << 6) | ((i & 2) << 6);
};
/* (outlives the game: a room goes from one track to another) */
const NIGHT = new Night();
const CAMS = ['chase', 'far', 'bonnet', 'cockpit'];
/* How the seat is set up, its height, its distance, its field of view, what
 * is drawn in front of it, is the shared ../../car/seatview.js. */
const CAM_NAMES = {
  chase: 'Chase', far: 'Far chase', bonnet: 'Bonnet', cockpit: 'Cockpit',
};

/* How long the car is seen from the front before a race, s, under the first
 * two of its lights; and how long after the flag the lens stays where it was. */
const OPENING = 2.2;
const ROUND = 0.5;
/* what goes up for a cup that is won */
const GOLD = [[1, 0.74, 0.22], [1, 0.95, 0.72], [1, 0.42, 0.62], [0.44, 0.89, 0.72]];
const stillPlease = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const PREF_KEY = 'webfpv.gt.prefs.v1';
const PREF_V = 2;
const BEST_KEY = 'webfpv.gt.best.v1.';
const GHOST_KEY = 'webfpv.gt.ghost.v1.';
/* and the best through each bend driven by itself: { its name: s } */
const BENDS_KEY = 'webfpv.gt.bends.v1.';
const MARK = 100;
/* A line that is not the kind of thing it should be (half written, or changed
 * by hand) is none (./keep.js). */
const kind = (v) => (Array.isArray(v) ? 'list' : typeof v);
const read = (key, or) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v === null || (or !== null && kind(v) !== kind(or)) ? or : v;
  } catch (e) {
    return or;
  }
};
const write = (key, v) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch (e) {
    /* full, or private: it lasts the session */
  }
};
/* How many laps there are to pick from on a circuit, and the one it opens
 * on: its own race distance, src/maps/gtring/circuits.js. */
const lapsFor = (id) => LAPS.filter((n) => n === 1 || n * PLANS[id].km <= FAR);
const usual = { gteifel: 1, gtardennes: 2 };
function readPrefs(id) {
  const p = read(PREF_KEY, {}) || {};
  const int = (v, n, or) => (Number.isInteger(v) && v >= 0 && v < n ? v : or);
  /* picked while there were four steps of rival and three of help: whichever
   * of today's is nearest */
  const old = !(p.v >= PREF_V);
  const step = (v, were, n) => (old && int(v, were.length, -1) >= 0 ? were[v] : int(v, n, 0));
  return {
    v: PREF_V,
    track: id,
    lapsOn: p.lapsOn && typeof p.lapsOn === 'object' ? p.lapsOn : {},
    sets: Object.fromEntries(GT3_ORDER.filter((c) => p.sets && p.sets[c]).map((c) => [c, setOf(p.sets[c])])),
    car: GT3_ORDER.includes(p.car) ? p.car : 'shiden',
    /* one of its three paints, or the fourth, which is `own`: two colours, how
     * the second is laid on, and the number on it (0 the paint's own) */
    livery: int(p.livery, 4, 0),
    own: ((o) => ({ a: int(o.a, COLOURS.length, 7), b: int(o.b, COLOURS.length, 2), style: int(o.style, PATTERNS.length, 0), num: int(o.num, NUMBERS + 1, 0) }))(p.own || {}),
    rivals: int(p.rivals, RIVALS.length, 4),
    level: step(p.level, LEVELS_WERE, LEVELS.length),
    help: step(p.help, HELP_WERE, HELP.length),
    /* how much there was of it when it was last on */
    helpOn: int(p.helpOn, MANUAL, 0),
    grid: int(p.grid, GRIDS.length, 0),
    rolls: int(p.rolls, STARTS.length, 0),
    next: old ? -1 : int(p.next, LEVELS.length, -1),
    /* the rivals go with the driver: whoever the last race says, unless one of
     * the nine is picked by hand */
    match: p.match !== false,
    manual: p.manual === true,
    line: p.line !== false,
    /* who is beside you in practice: nobody, your best lap, a car on the next
     * medal's time, or whoever is one above you on the track's list */
    ghost: p.ghost === 2 || p.ghost === 3 ? p.ghost : (p.ghost === false || p.ghost === 0 ? 0 : 1),
    cam: CAMS.includes(p.cam) ? p.cam : 'chase',
    hour: HOURS.includes(p.hour) ? p.hour : 'own',
    ...lessonPrefs(p),
  };
}
/* Whether there is a lap of anything in this browser: whoever did one before
 * there was a lesson is not given it. */
function drove() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith(BEST_KEY));
  } catch (e) {
    return false;
  }
}
/* The light a circuit is raced in (../../maps/gtring/hours.js), and what its
 * own is called: each has the hour it is photographed at. */
const HOUR_NAMES = {
  midday: 'Midday', overcast: 'Overcast', dusk: 'Dusk', night: 'Night',
};
const OWN_HOUR = {
  gtring: 'Golden hour', gtparco: 'Golden hour', gteifel: 'Morning', gteifelgp: 'Morning', gtardennes: 'After the rain',
  gtreiho: 'Winter morning', gtmount: 'Midday', gtridge: 'Late afternoon', gtnuit: 'Sundown',
};

/* A lap with the brakes done for you, or the car kept tidy, is not a lap in
 * the race car only: each has a best and a ghost of its own. And so has each
 * circuit; Ryusei Ring, which was the first, has the short name. */
export const modeOf = (help) => (help >= MANUAL ? 'manual' : 'assist');
/* The two, in a driver's words, and what is in each. */
const LISTS = {
  assist: ['Assisted laps', 'Everything but Race car only shares this list.'],
  manual: ['Manual laps', 'Race car only.'],
};
const listOf = (car, help, id = ring().id) => `${id === 'gtring' ? '' : `${id}.`}${car}${help >= MANUAL ? '.raw' : ''}`;
/* The lap this car could do here if nobody ever got anything wrong, seconds,
 * or 0 where it is not known: another circuit's road is not up, and a map
 * somebody made has shorter ways round than its road. */
export const idealOf = (car, id = ring().id) => (id === ring().id && PLANS[id] ? speedsFor(GT3_CARS[car], 1).time : 0);
export function bestOf(car, help = 0, id = ring().id) {
  const key = listOf(car, help, id);
  const b = read(BEST_KEY + key, null);
  if (!(b && b.t > (PLANS[id] ? 20 : 5) && b.t < 1800 && Array.isArray(b.splits))) {
    return null;
  }
  const ideal = idealOf(car, id);
  if (b.t < FLOOR * ideal) {
    /* no lap of it: it goes, and so does its ghost */
    try {
      localStorage.removeItem(BEST_KEY + key);
      localStorage.removeItem(GHOST_KEY + key);
    } catch (e) {
      /* it is not shown, whatever is kept */
    }
    return null;
  }
  /* The medal it is good for, kept with it, so that the page a track is
   * picked on can show it with the road not up (src/ui/trackpage.js). */
  const m = ideal ? reached(b.t, ideal) : 0;
  if (ideal && m !== (b.m || 0)) {
    b.m = m;
    write(BEST_KEY + key, b);
  }
  return b;
}
/* A ghost is a place every tenth of a second, and a quarter where a lap is
 * minutes long. */
const ghostMs = () => (ring().length > 9000 ? 250 : 100);
const GHOST_BEND = 60;
/* a paint in little, for a row that picks one */
const half = (a, b) => `linear-gradient(90deg, ${[a, b].map((n) => `#${n.toString(16).padStart(6, '0')} 55%`).join(', ')})`;
const OWN_GHOST = 0x5cf0b4;
const RIVAL_GHOST = 0xff7fb0;
const GHOSTS = ['Nobody', 'Your best', 'Next medal', 'Next on the list'];

/* What a friend's lens is given, and what it counts as having in frame:
 * as ../ride.js has it, for something longer and quicker than a bike. */
const FILM_TILT = (25 * Math.PI) / 180;
const FILM_COS = 0.42;
const FILM_FAR = 95;
const FILMER_GONE_MS = 600;
const AXIS_X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/* a car's middle, m over the road it stands on */
const MIDDLE = 0.42;

/*
 * A RACE NOBODY SEES, run while its car is still being chosen.
 *
 * The browser makes a function quick by watching it run, and throws that away
 * the first time it meets something new: a wheel that slides, a car alongside,
 * a corner, a lap that ends. All of that is new in the seconds after the lights go out, which
 * is when a late frame is felt the most: the first race on a page took three
 * times the time of the second for its first ten seconds, with one frame of
 * eleven thousandths of a second in it. So the first race is this one. It is
 * worked a few thousandths of a second at a time, it is nobody's, and what it
 * does is seen by nothing: a race made after it runs as it would have.
 *
 * Says true while there is more of it to do.
 */
const TRIED = { race: null, n: 0 };
const TRY_STEPS = 3000;

export function rehearse(ms) {
  const T = TRIED;
  if (T.n >= TRY_STEPS) {
    return false;
  }
  if (!T.race) {
    T.race = new Race({
      laps: 3, bots: 11, level: 5, seed: 1, goIn: 0.3, wear: true, match: true, player: { slot: 11 },
    });
    T.hands = {
      throttle: 0.2, brake: 0, steer: 0, hand: 0, clutch: 0, shift: 0,
    };
    return true;
  }
  const till = performance.now() + ms;
  do {
    T.race.step(1 / 60, T.hands);
    T.race.events.length = 0;
    T.n += 1;
  } while (T.n < TRY_STEPS && performance.now() < till);
  if (T.n >= TRY_STEPS) {
    T.race = null;
  }
  return T.n < TRY_STEPS;
}

export class GtGame {
  constructor(dh, root, env = {}) {
    this.dh = dh;
    this.env = env;
    this.cars = dh.bikes;
    this.here = dh.here || null;
    this.prefs = readPrefs(ring().id);
    this.lesson = lessonFor(GT_MOVES, this.prefs, drove);
    this.card = null;
    this.migrate();
    this.save();
    this.hands = new Hands();
    this.rig = this.hands.rig;
    this.rig.game = 'gt';
    this.rig.watchMouse(this.rig.cfg.use === 'mouse');
    this.wheel = new Wheel();
    this.nowhere = new Nowhere();
    this.hud = root ? new Hud(root) : null;
    if (this.hud) {
      this.hud.assists = new AssistChip(this.hud.race, (d) => this.assist(d), () => this.toggleAssists());
    }
    this.cam = [0, 0, 0, 0, 0, 1];
    this.quat = new THREE.Quaternion();
    this.useQuat = false;
    this.fov = 60;
    this.t = 0;
    this.state = 'garage';
    this.race = null;
    this.ghostMs = ghostMs();
    this.me = -1;
    this.filmers = new Map();
    this.friend = 0;
    this.camPos = null;
    /* (all of what any lens asks of it: one of them missing, by whatever way
     * the seat is come to, is a picture of nothing) */
    this.neck = new Neck();
    this.look = {
      yaw: 0, dip: 0, dipV: 0, lean: 0, into: 0, fore: 0, pull: 0, up: 0, over: 0, near: -1, t: 0, ready: false,
    };
    this.sent = {
      x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, air: false, down: false, backs: 0,
    };
    this.teller = new Teller((marks, kit) => this.env.tellMarks(marks, kit));
    this.heardOf = new Heard();
    this.kit = 0;
    /* a friend's own paint, by who they are */
    this.looks = new Map();
    this.lookSaid = [];
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.e2 = new THREE.Euler(0, 0, 0, 'YZX');
    this.q1 = new THREE.Quaternion();
    this.q2 = new THREE.Quaternion();
    this.v1 = new THREE.Vector3();
    this.v2 = new THREE.Vector3();
    this.m1 = new THREE.Matrix4();
    this.R = ring();
    this.path = racePath();
    /* the film round's own clock and table are a filmer's: ./hud.js */
    if (typeof document !== 'undefined') {
      document.body.classList.add('is-gt');
    }
    this.sounds = new Map();
    this.others = [];
    this.fx = new TrackFx(env.scene, dh.quality);
    this.fx.floor = (x, z, y) => dh.ground.floor(x, z) ?? y;
    this.knocks = new Knocks(this.cars, this.fx);
    if (dh.veil) {
      dh.veil(this.fx.fx);
    }
    this.line = new DriveLine(env.scene, dh.quality);
    this.director = new Director(dh.clear, (x, z) => dh.ground.floor(x, z), dh.lens, (x, y, z, reach) => this.cars.gapAt(x, y, z, reach));
    this.cockpit = null;
    this.olds = [];
    this.linking = null;
    /* a race asked for while they are on their way: practice, or not */
    this.held = null;
    this.mountTouch();
    /* a wheel set up on this machine before is woken; without one, nothing
     * of it is fetched */
    this.device = null;
    if (typeof window !== 'undefined' && read(WHEEL_KEY, null)) {
      this.wake().then(() => {
        if (this.sheet) {
          this.sheet.draw();
        }
      }).catch(() => {});
    }
    this.setLight();
    this.garage();
    const go = then;
    then = '';
    if (go && !(env.seat && env.seat())) {
      if (go === 'cup') {
        this.startCup();
      } else {
        this.drive(go === 'practice');
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* The garage                                                        */
  /* ---------------------------------------------------------------- */

  entryOf(car, livery) {
    /* (a paint of their own is put on the first of the three) */
    return this.cars.entries.findIndex((e) => e.car === car && e.livery === livery % 3);
  }

  /* What the pause and the other games call it. */
  setUp() {
    this.garage();
  }

  /* Change track, from the pause or the results: the set up page with its
   * track page over it, locked ones and their film among them. A player's own
   * road and a cup keep the road they are on. */
  canChangeTrack() {
    return !this.here && !this.cup && Boolean(this.env.toTrack && this.env.pickTrack) && !(this.env.seat && this.env.seat());
  }

  /* From the pause the circuit is picked already (Ui.changeTrack), and the set
   * up page comes with it chosen. From the results it is asked over them, so
   * Back is the results, and only another circuit ends them. */
  changeTrack(picked = null) {
    if (!picked && this.state === 'done') {
      this.env.pickTrack('car', { at: this.R.id, sheet: {} }).then((to) => {
        if (to && to.map !== this.R.id && this.state === 'done') {
          this.changeTrack(to);
        }
      });
      return;
    }
    this.garage();
    if (!this.sheet) {
      return;
    }
    if (picked) {
      this.prefs.track = picked.map;
      this.changed();
      this.sheet.draw();
      return;
    }
    const row = this.sheet.s.rows.find((r) => r.name === 'Track');
    if (row && row.open) {
      row.open();
    }
  }

  garage() {
    this.leaveRace();
    this.state = 'garage';
    this.camPos = null;
    this.me = this.entryOf(this.prefs.car, this.prefs.livery);
    this.cars.race(true, this.me);
    this.spinAt = this.spinAt || 0;
    if (this.hud) {
      this.hud.race.hidden = true;
      this.hud.lamp(-1);
      this.hud.tip.hidden = true;
      this.hud.hurry(0);
      this.page();
    }
    this.dh.self.on = false;
    this.stand();
  }

  /* The car that is picked, on the grid's own slot with the stand over it. */
  stand() {
    const b = this.cars.bikes[this.me];
    this.finer();
    const s = this.dh.stand || STAND.s;
    pointAt(s, STAND.d, this.v1);
    const p = b.pose;
    p.fill(0);
    p[P.x] = this.v1.x;
    p[P.y] = this.v1.y;
    p[P.z] = this.v1.z;
    const i = Math.round(s / this.R.step);
    /* on the circuits of the world it is turned so the lens has the sun over
     * one shoulder, wherever the road happens to be going */
    const { sun } = this.dh;
    const turn = this.dh.stand
      ? Math.atan2(sun[2], sun[0]) + 0.5 + STAND.look - Math.atan2(this.R.hz[i], this.R.hx[i])
      : STAND.turn;
    const c = Math.cos(turn);
    const n = Math.sin(turn);
    p[P.hx] = this.R.hx[i] * c - this.R.hz[i] * n;
    p[P.hz] = this.R.hz[i] * c + this.R.hx[i] * n;
    /* on its four wheels, whichever way the road leans there */
    const f = (a, b) => this.dh.ground.floor(p[0] + p[3] * a - p[4] * b, p[2] + p[4] * a + p[3] * b);
    p[P.pitch] = Math.atan((f(1.3, 0) - f(-1.3, 0)) / 2.6);
    p[P.roll] = -Math.atan((f(0, 0.8) - f(0, -0.8)) / 1.6);
    p[P.steer] = STAND.steer;
    this.cars.show(b);
  }

  /* The laps this race would be, by the circuit that is picked. */
  get lapsNow() {
    const { track, lapsOn } = this.prefs;
    const all = this.lapsOf(track);
    const own = this.here ? this.here.usual : usual[track] || 3;
    return all.includes(lapsOn[this.here ? 'own' : track]) ? lapsOn[this.here ? 'own' : track] : own;
  }

  /* On a map somebody made (dh.here) the lap is that map's: how many of it a
   * race may be, and how many cars there is room for. */
  lapsOf(track) {
    return this.here ? this.here.laps : lapsFor(track);
  }

  get rivals() {
    return this.here ? this.here.rivals : RIVALS;
  }

  get many() {
    return this.rivals[Math.min(this.prefs.rivals, this.rivals.length - 1)] || 0;
  }

  planOf(track) {
    return this.here ? this.here.plan : PLANS[track];
  }

  rowsOf() {
    const p = this.prefs;
    const spec = GT3_CARS[p.car];
    const turn = (list, v, d) => (v + d + list.length) % list.length;
    const seat = this.env.seat ? this.env.seat() : null;
    const paints = GT3_BODIES[p.car].liveries;
    const plan = this.planOf(p.track);
    const race = !this.here || this.here.race;
    const rows = [
      ...(this.here ? [{
        name: 'Lap', value: this.here.name, small: `${lapLong(plan)}${this.here.why ? `. ${this.here.why}` : ''}`,
      }] : []),
      ...(seat || this.here || !this.env.toTrack ? [] : [{
        name: 'Track',
        value: plan.name,
        small: lapLong(plan),
        turn: TRACKS.length > 1 ? (d) => {
          p.track = TRACKS[turn(TRACKS, TRACKS.indexOf(p.track), d)];
        } : null,
        open: () => this.env.pickTrack('car', { at: p.track, sheet: this.sheet }).then((to) => {
          if (to && this.sheet) {
            p.track = to.map;
            this.changed();
            this.sheet.draw();
          }
        }),
      }]),
      {
        name: 'Car',
        value: spec.name,
        turn: (d) => {
          p.car = GT3_ORDER[turn(GT3_ORDER, GT3_ORDER.indexOf(p.car), d)];
        },
      },
      {
        name: 'Paint',
        value: p.livery > 2 ? 'Your own' : paints[p.livery].name,
        paints: paints.map((L) => half(L.body, L.accent)).concat(half(COLOURS[p.own.a].hue, COLOURS[p.own.b].hue)),
        paint: p.livery,
        small: 'Your own colours and number',
        turn: (d) => {
          p.livery = (p.livery + d + 4) % 4;
        },
        open: () => this.toShop(true),
      },
    ];
    if (!seat && race) {
      const all = this.lapsOf(p.track);
      rows.push({
        name: 'Laps',
        value: String(this.lapsNow),
        turn: (d) => {
          p.lapsOn[this.here ? 'own' : p.track] = all[turn(all, all.indexOf(this.lapsNow), d)];
        },
      }, {
        name: 'Rivals',
        value: String(this.many),
        turn: (d) => {
          p.rivals = turn(this.rivals, Math.min(p.rivals, this.rivals.length - 1), d);
        },
      });
    }
    if ((!seat || seat.host) && race) {
      rows.push({
        name: 'How quick',
        value: p.match ? 'Match me' : LEVELS[p.level].name,
        small: p.match ? trf('{0} now, and quicker or slower as you are', tr(LEVELS[p.level].name)) : this.levelSaid(p.level) + (this.placeSaid(p.level) ? `. ${this.placeSaid(p.level)}` : ''),
        turn: (d) => {
          /* (the first of the ten, and the nine by name after it) */
          const n = LEVELS.length + 1;
          const to = ((p.match ? 0 : p.level + 1) + Math.sign(d) + n) % n;
          p.match = to === 0;
          if (to) {
            p.level = to - 1;
          }
        },
      });
    }
    if (!seat && race && !this.here) {
      rows.push({
        name: 'Starting grid',
        value: GRIDS[p.grid],
        small: this.gridSaid(),
        turn: (d) => {
          p.grid = turn(GRIDS, p.grid, d);
        },
      }, {
        name: 'Start',
        value: STARTS[p.rolls],
        small: p.rolls ? 'Two by two, already moving. The car is yours at GO!' : '',
        turn: (d) => {
          p.rolls = turn(STARTS, p.rolls, d);
        },
      });
    }
    if (this.dh.hours) {
      rows.push({
        name: 'Light',
        value: HOUR_NAMES[p.hour] || OWN_HOUR[ring().id],
        small: p.hour === 'night' || p.hour === 'dusk' ? 'Headlights on' : '',
        turn: (d) => {
          p.hour = HOURS[turn(HOURS, HOURS.indexOf(p.hour), d)];
        },
      });
    }
    rows.push({
      name: 'Assists',
      value: p.help === MANUAL ? 'Off' : 'On',
      small: HELP[p.help].about,
      keep: true,
      turn: () => {
        this.flip();
      },
    }, ...(p.help === MANUAL ? [] : [{
      name: 'How much help',
      value: HELP[p.help].name,
      level: [MANUAL - p.help, MANUAL],
      keep: true,
      turn: (d) => {
        p.help = clamp(p.help - Math.sign(d), 0, MANUAL - 1);
      },
    }]), ...(p.help === MANUAL ? [
      ['tc', 'Traction control', 'Less lets the back slide on the power'],
      ['abs', 'ABS', 'Without it a stamp on the pedal locks the wheels'],
      ['bias', 'Brake balance', 'Back turns in better, forward is steadier'],
      ['wing', 'Rear wing', 'More holds in fast bends, less is quicker on the straights'],
    ] : []).map(([id, name, small]) => ({
      name, value: this.setSaid(id), small, turn: (d) => this.turnSet(id, d),
    })), {
      name: 'Gears',
      value: p.manual ? 'By hand' : 'Automatic',
      turn: () => {
        p.manual = !p.manual;
      },
    });
    const w = this.device;
    const set = Boolean(w && w.ready);
    if (!this.hasTouch || set || this.hands.pad()) {
      rows.push({ ...controlsRow(this.rig, w, () => this.controls()), keep: true });
    }
    if (set || !this.hasTouch) {
      rows.push(seatRow(() => this.controls(null, 'view')));
    }
    return rows;
  }

  /* THE PAINT SHOP (../../car/paintshop.js), from the row that picks a paint:
   * the same page with other rows, and the car stood beside it wearing what
   * they say. */
  toShop(on) {
    this.shop = on;
    this.sheet.at = on ? 0 : this.sheet.read().rows.findIndex((r) => r.name === 'Paint');
    this.sheet.draw();
  }

  shopPage() {
    const p = this.prefs;
    const o = p.own;
    const paints = GT3_BODIES[p.car].liveries;
    const L = paintOf(p.car, p.livery, o) || paints[p.livery];
    const go = (v, d, n) => (v + d + n) % n;
    /* (it lies over the back of the car) */
    if (this.plan) {
      this.plan.hide();
    }
    const hue = (name, key) => ({
      name,
      value: COLOURS[o[key]].name,
      paints: COLOURS.map((c) => half(c.hue, c.hue)),
      paint: o[key],
      pick: true,
      turn: (d) => {
        o[key] = go(o[key], d, COLOURS.length);
      },
    });
    return {
      tag: 'Paint shop',
      title: GT3_CARS[p.car].name,
      rows: [{
        name: 'Paint',
        value: p.livery > 2 ? 'Your own' : paints[p.livery].name,
        paints: paints.map((q) => half(q.body, q.accent)).concat(half(COLOURS[o.a].hue, COLOURS[o.b].hue)),
        paint: p.livery,
        pick: true,
        turn: (d) => {
          p.livery = go(p.livery, d, 4);
        },
      }, ...(p.livery > 2 ? [hue('Main colour', 'a'), hue('Second colour', 'b'), {
        name: 'Pattern',
        value: PATTERNS[o.style],
        turn: (d) => {
          o.style = go(o.style, d, PATTERNS.length);
        },
      }] : []), {
        name: 'Number',
        value: String(L.num),
        /* (somebody who keeps on pressing is on their way to one far off) */
        turn: (d) => {
          const now = performance.now();
          this.turns = now - (this.turnedAt || 0) < 260 ? this.turns + 1 : 0;
          this.turnedAt = now;
          for (let i = this.turns > 5 ? 5 : 1; i > 0; i -= 1) {
            o.num = nextNumber(o.num || L.num, d, takenBut(this.me));
          }
        },
      }],
      go: { label: 'Done', act: () => this.toShop(false) },
      more: [],
      leave: false,
    };
  }

  /* What the player's own car is painted with, and what tells one from another. */
  painted() {
    const p = this.prefs;
    const L = paintOf(p.car, p.livery, p.own);
    if (this.wore !== undefined && this.wore !== this.me) {
      this.cars.paintAs(this.wore);
    }
    this.wore = this.me;
    this.cars.paintAs(this.me, L, L ? markOf(p.livery, p.own, L.num) : '', this.dh.quality === 'low' ? 1024 : 2048);
    this.lookSaid = saidPaint(p.livery, p.own);
  }

  /* A friend's own paint, which they have said: on their car the next time
   * nobody here is driving, in the garage or stood on the grid, and one at a
   * time. Until then it is in the nearest of its three. */
  paintFriends(dt) {
    this.mixing = Math.max(0, (this.mixing || 0) - dt);
    const R = this.race;
    if (!this.looks.size || this.mixing || (R && (R.phase !== 'grid' || R.clock > -1.5))) {
      return;
    }
    for (const g of this.dh.guests) {
      const b = g.id >= 0 && g.on && g.k >= 0 ? this.cars.bikes[g.k] : null;
      const look = b && b.entry.car === g.car ? this.looks.get(g.id) : null;
      const L = look && paintOf(g.car, look.livery, look.own);
      const mark = L ? markOf(look.livery, look.own, L.num) : '';
      if (b && (b.mine || '') !== mark) {
        this.cars.paintAs(g.k, L, mark);
        this.mixing = 0.25;
        return;
      }
    }
  }

  /* The car whose seat it is, and its paint. */
  get seatFor() {
    return `${this.me} ${this.cars.bikes[this.me].mine || ''}`;
  }

  /* Off to it, on the circuit that is picked: here, or on its own map once
   * that is up. */
  begin(practice) {
    this.oneBend = '';
    if (!this.here && this.prefs.track !== this.R.id && this.env.toTrack) {
      then = practice ? 'practice' : 'race';
      this.save();
      this.env.toTrack(this.prefs.track);
      return;
    }
    if (this.linking) {
      /* the seat's programs are a tenth of a second from ready, and a race
       * begun now would stand still for them */
      this.held = practice;
      return;
    }
    this.drive(practice);
  }

  /* On to the road: to practise, to race, or to qualify for the race first. */
  drive(practice) {
    this.qualify = !practice && !this.here && this.prefs.grid === QUALIFY;
    this.start(practice || this.qualify);
  }

  /* The seat's settings, shared with the drift game (../../car/seatview.js). */
  get seatNow() {
    return seatView();
  }

  /* The field of view used to live here: carried over to the seat's own
   * store the first time, and the old number let go. */
  migrate() {
    const old = read(PREF_KEY, {}) || {};
    let had = false;
    try {
      had = localStorage.getItem(SEAT_KEY) !== null;
    } catch (e) {
      had = true;
    }
    if (!had && Number.isInteger(old.fov) && old.fov >= 20 && old.fov <= 75) {
      setSeat({ fov: old.fov });
    }
  }

  save() {
    write(PREF_KEY, this.prefs);
  }

  /* THE CUP (./keep.js): the next race of the one that is on, or the first of
   * a new one. Its rivals and how quick they are were picked when it began. */
  get cups() {
    return !this.here && Boolean(this.env.toTrack) && TRACKS.length > 2;
  }

  startCup() {
    const p = this.prefs;
    const c = readCup(TRACKS) || newCup(TRACKS, (id) => PLANS[id].km, {
      level: p.level, rivals: this.many, seed: (Math.floor(performance.now() * 7) % 9000) + 1,
    });
    saveCup(c);
    const r = c.races[c.at];
    if (r.id !== this.R.id) {
      then = 'cup';
      p.track = r.id;
      this.save();
      this.env.toTrack(r.id);
      return;
    }
    /* a lap to qualify for each of its races, for whoever starts by one; and
     * the one that has been done stands for as long as the race has not */
    this.qualify = p.grid === QUALIFY && !this.cupSlot(c);
    this.start(this.qualify, null, c);
  }

  /* Where the lap that was done for this race of the cup has put the player,
   * from 1; or 0. */
  cupSlot(cup) {
    const Q = this.cupLap;
    return Q && Q.on === `${cup.seed} ${cup.at}` ? Q.place : 0;
  }

  /* The place on a grid with `n` rivals of `level`, from 0. Whoever is to
   * stand where their own lap puts them and has not done one stands last. */
  gridAt(n) {
    const p = this.prefs;
    if (this.here || !p.grid) {
      return Math.round(n * 0.65);
    }
    /* (another race after the one that was qualified for: the lap stands) */
    const Q = this.qualified;
    const best = p.grid === 1 ? bestOf(p.car, p.help) : (p.grid === QUALIFY && Q && Q.t && Q.on === this.R.id + p.car ? Q : null);
    return best ? gridOf(p.level, n, best.t / idealOf(p.car)) : n;
  }

  gridSaid() {
    const p = this.prefs;
    if (p.grid === QUALIFY) {
      return 'One flying lap, then the race';
    }
    if (p.grid !== 1) {
      return '';
    }
    if (!bestOf(p.car, p.help, p.track)) {
      return 'No lap yet: you start last';
    }
    /* (another circuit's road is not up to be reckoned with) */
    return p.track === this.R.id ? `You start ${ordinal(this.gridAt(this.many) + 1)}` : '';
  }

  /* What the row that picks the rivals can say of the ones picked. */
  placeSaid(level) {
    const n = this.here ? 0 : placeAt(this.prefs.track, LEVELS[level].id);
    return n ? `Your best here: ${ordinal(n)}` : '';
  }

  /* The best lap and the next time to beat, in a line. */
  bestSaid(best) {
    const ideal = this.here ? 0 : idealOf(this.prefs.car, this.prefs.track);
    const T = ideal ? targetsFor(ideal) : [];
    if (!best) {
      return T.length ? `To beat: ${T.map((q) => `${q.name} ${fmt(q.t, 1)}`).join(', ')}` : '';
    }
    const n = ideal ? reached(best.t, ideal) : 0;
    const next = T[n];
    return `Your best lap ${fmt(best.t)}${n ? `. ${T[n - 1].name}` : ''}${next ? `. ${next.name} is ${fmt(next.t, 1)}` : ''}`;
  }

  setting() {
    if (this.shop) {
      return this.shopPage();
    }
    const p = this.prefs;
    const spec = GT3_CARS[p.car];
    const best = bestOf(p.car, p.help, p.track);
    const seat = this.env.seat ? this.env.seat() : null;
    /* each against the other three: the bars say which, not how much */
    const of = (name, f, c) => {
      const all = GT3_ORDER.map((id) => f(GT3_CARS[id]));
      const lo = Math.min(...all);
      return [name, 0.42 + (0.58 * (f(spec) - lo)) / (Math.max(...all) - lo || 1), c];
    };
    const race = {
      label: seat ? 'Race, everybody' : 'Race',
      act: () => {
        if (!seat) {
          this.begin(false);
        } else if (!this.env.begin()) {
          this.start(true);
        }
      },
    };
    const clock = this.here && !this.here.race;
    const alone = { label: seat ? 'Get on the road' : (clock ? 'Drive' : 'Practice'), act: () => this.begin(true) };
    const film = this.env.onFilm ? [{ label: this.here ? 'Fly the quad' : 'Film it', act: () => this.env.onFilm() }] : [];
    /* the drift cars know these roads too (../drift/circuit.js) */
    if (this.env.swap) {
      /* but on the web only the drift game's own free place is theirs, so
       * there this is what a locked track's button is (src/share/steamlock.js).
       * A map a player made is never locked. */
      const shut = !this.here && locked('drift', this.dh.id);
      film.unshift({
        label: 'Drift cars',
        mark: shut ? slip() : null,
        act: () => {
          if (!shut) {
            this.env.swap('drift');
            return;
          }
          offer({ game: 'drift', track: this.dh.id, free: !seat }).then((v) => {
            if (v === 'free' && this.sheet) {
              this.env.toTrack(FREE.drift);
            }
          });
        },
      });
    }
    const guest = seat && !seat.host;
    const cup = [];
    if (!seat && this.cups) {
      const c = readCup(TRACKS);
      cup.push({ label: c ? `Cup, race ${c.at + 1} of ${CUP_RACES}` : 'Cup', act: () => this.startCup() });
    }
    /* the room picked the circuit, and its own card is where the plan goes */
    if (this.plan && !seat) {
      this.plan.show(this.here ? this.here.plan : p.track, best ? best.t : 0);
    }
    return {
      tag: this.planOf(p.track).name,
      title: spec.name,
      line: spec.about,
      bars: [
        of('Power', (q) => Math.max(...q.torque.map(([rpm, t]) => rpm * t)) / q.mass, '#ffc83d'),
        of('Turning', (q) => -q.inertia / q.mass, '#58e6a8'),
        of('Brakes', (q) => q.gripF * (q.downF + q.downR + 8), '#ff7a62'),
        of('Steady', (q) => q.frontShare * 6 + q.gripR - q.gripF, '#7fb8f0'),
      ],
      best: this.bestSaid(best),
      rows: this.rowsOf(),
      go: guest || clock ? alone : race,
      more: guest || clock ? [...cup, ...film] : [alone, ...cup, ...film],
      lists: { list: p.track, way: modeOf(p.help) },
      keys: says(this.keysText()),
      howto: this.howTo(seat),
    };
  }

  /* Every button there is, and the lesson, a press from the set up page. */
  howTo(seat) {
    return {
      kind: kindName(this.holding()),
      list: () => carButtons(this.rig, 'gt', this.holding(), this.prefs.manual),
      learn: seat ? null : () => {
        teachAgain(this.prefs);
        this.dropCard();
        this.lesson = lessonFor(GT_MOVES, this.prefs, drove);
        this.save();
        this.begin(true);
      },
      skip: this.lesson && !seat ? () => this.skipLesson() : null,
      change: this.hasTouch ? null : () => this.controls(),
    };
  }

  /* What they are holding while nothing has been touched yet. */
  holding() {
    const kind = drivenWith(this.rig, this.device);
    if (kind === 'keys' && this.hasTouch) {
      return 'touch';
    }
    return kind === 'keys' && this.rig.cfg.use !== 'keys' && this.env.keyboard && !this.env.keyboard() ? 'radio' : kind;
  }

  /*
   * THE LESSON (../lesson.js), on a first drive that is nobody's race but the
   * driver's own: a room's grid does not wait for anybody. `I` is what the
   * hands ask for, looked at before the help has changed any of it.
   */
  teach(I) {
    const L = this.lesson;
    L.gas = I.throttle;
    L.brake = I.brake;
    L.steer = I.steer;
    L.easy = this.prefs.help === 0;
    L.waiting = this.race.phase === 'grid';
    L.who = handsNow(L, this.hands.who, this.rig, this.hasTouch, !this.env.keyboard || this.env.keyboard());
  }

  taught(dt) {
    const L = this.lesson;
    if (this.inRoom || this.player.done) {
      this.dropCard();
      return;
    }
    if (dt > 0 && L.look(this, dt)) {
      this.save();
      const S = this.sounds.get('me');
      if (S) {
        S.event('good');
      }
    }
    if (L.over) {
      this.dropCard();
      this.lesson = null;
      return;
    }
    if (this.hud) {
      if (!this.card) {
        this.card = new LessonCard(this.hud.box, this.hud.race, GT_MOVES, () => this.skipLesson());
        this.capped = (key) => capOf(this.rig, 'gt', L.who, key);
      }
      this.card.show(L, this, this.capped);
    }
  }

  skipLesson() {
    this.lesson.finish();
    this.lesson = null;
    this.dropCard();
    this.save();
  }

  dropCard() {
    if (this.card) {
      this.card.drop();
      this.card = null;
    }
  }

  /* The page before the race, the one every game in here has. */
  page(at = null) {
    if (!this.hud) {
      return;
    }
    this.shop = false;
    if (this.sheet) {
      this.sheet.close();
    }
    this.hud.showPage(null);
    if (!this.plan) {
      this.plan = new Plan(this.hud.box);
    }
    this.sheet = new SetupSheet(this.hud.box, () => this.setting(), {
      turned: () => this.changed(),
      first: ['Lap', 'Track', 'Car', 'Paint', 'Assists', 'Controls', 'Main colour', 'Second colour', 'Pattern', 'Number'],
      back: () => {
        const was = this.shop;
        if (was) {
          this.toShop(false);
        }
        return was;
      },
    });
    if (at !== null) {
      this.sheet.at = at;
      this.sheet.draw();
    }
  }

  /* The page away, and the pad's hold on it. */
  shut() {
    const page = this.paged;
    this.paged = null;
    if (page && page.close) {
      page.close();
    }
    if (this.sheet) {
      this.sheet.close();
      this.sheet = null;
    }
    if (this.plan) {
      this.plan.hide();
    }
    if (this.panel) {
      closePadRow(this.panel);
      this.panel = null;
      this.hud.showPage(null);
    }
  }

  changed() {
    this.save();
    this.setLight();
    const k = this.entryOf(this.prefs.car, this.prefs.livery);
    if (k !== this.me) {
      this.cars.hide(this.me);
      this.me = k;
      this.cars.race(true, k);
      this.stand();
    }
    this.painted();
  }

  /* The hour picked: only this page's, so in a room everybody has their own. */
  setLight() {
    const h = this.dh.hours;
    if (h) {
      h.set(this.prefs.hour);
      this.fx.lit(1 - 0.72 * h.sky.night, h.sky.fog.color);
      this.behind();
    }
  }

  /* The steering wheel, and the page that sets it up. */
  async wake() {
    if (!this.device) {
      const m = await import('../../input/wheel.js');
      this.device = m.theWheel();
      this.hands.device = this.device;
      this.rig.wheel = this.device;
      await this.device.wake();
    }
    return this.device;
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
      if (this.gone || garage !== (this.state === 'garage') || (then && !this.env.onPause())) {
        this.paging = null;
        if (then) {
          then();
        }
        return;
      }
      /* one page at a time: this one shuts, and is back on the same row */
      const at = garage && this.sheet ? this.sheet.at : null;
      if (garage) {
        this.shut();
      }
      this.calm();
      this.paging = m.openControls(this.env.root || this.hud.root, {
        rig: this.rig,
        game: 'gt',
        wheel: () => this.wake(),
        set: this.device,
        peek: (w) => this.peekAt(w),
        tab,
        done: () => {
          this.paging = null;
          this.dropCard();
          this.hands.first = true;
          this.wheelWas = null;
          if (then) {
            then();
          } else if (this.state === 'garage' && !this.gone) {
            this.page(at);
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
        this.page();
      }
    }
  }

  /* The eye in the driver's seat while the Controls page sets it up. */
  peekAt(w) {
    if (!w) {
      whole();
      this.inside(false);
    }
    if (Boolean(w) !== Boolean(this.peek)) {
      this.look.ready = false;
      this.camPos = null;
    }
    this.peek = w;
  }

  /* The car stands, and while the slider for the head is moved it is in a
   * bend and on its brakes, or there would be nothing of it to see. */
  peekSeat(dt) {
    const b = this.cars.bikes[this.me];
    const bend = this.peek.show === 'head';
    const m = this.peekCar || (this.peekCar = { rpm: 0, gear: 1, spec: { redline: 1 } });
    m.speed = bend ? 14 : 0;
    m.steerAt = bend ? 0.25 : 0;
    m.yawRate = 0;
    this.shift = 0;
    this.inside(true);
    this.neck.lean(0, bend ? 0.9 : 0);
    this.seat(dt, false, true, m, b.pose, b);
  }

  /* The set up page and the results from a radio's sticks and a wheel's
   * paddles. A pad is the pages' own (src/ui/padkeys.js). */
  menu(ch) {
    const hits = this.hands.take();
    if (this.busy() || this.paging) {
      return;
    }
    const W = this.device && this.device.ready ? this.device.read() : null;
    if (W && W.on) {
      const was = this.wheelWas || (this.wheelWas = {});
      const k = menuPress(W, was, this.state === 'garage' || 'Tab');
      if (k) {
        this.menuKey(k);
      }
    }
    for (const h of hits) {
      if (MENU[h]) {
        this.menuKey(MENU[h]);
      }
    }
    if (this.screen || !ch || this.rig.stick.on || (this.env.keyboard && this.env.keyboard()) || this.hands.pad()) {
      return;
    }
    /* the pages walk by its roll and pitch themselves; its yaw presses */
    const k = Math.abs(ch.yaw) > 0.7 ? 1 : 0;
    const was = this.sticks || 0;
    this.sticks = k;
    if (k && !was && this.stuck) {
      this.menuKey('Enter');
    }
    this.stuck = true;
  }

  menuKey(code) {
    if (this.state === 'garage') {
      return Boolean(this.sheet && this.sheet.key(code));
    }
    if (this.screen) {
      this.screen.press(code);
      return true;
    }
    /* the results answer as every game's do (src/ui/padkeys.js) */
    return (this.state === 'done' || this.table) && padRowKey(code);
  }

  /* ---------------------------------------------------------------- */
  /* The race                                                          */
  /* ---------------------------------------------------------------- */

  /* The light panels by the road, ten times a second: what they are for is
   * the race's to say, and a colour is sent only when one of them changes. */
  panels(flag) {
    const P = this.dh.panels;
    if (!P) {
      return;
    }
    const R = this.race;
    if (this.litFor !== R) {
      this.litFor = R;
      this.lit = P.list.map(() => null);
      this.stood = [];
    }
    if (R.practice || R.phase !== 'race') {
      P.rest();
      return;
    }
    R.troubles(this.stood);
    P.list.forEach((p, k) => {
      const what = R.panelFor(p.s, this.stood, flag, this.lit[k]);
      if (what === 'yellow') {
        this.lit[k] = R.clock;
      }
      P.show(k, what);
    });
  }

  leaveRace() {
    if (this.dh.panels) {
      this.dh.panels.rest();
    }
    this.unwatch(true);
    this.dropCard();
    this.shut();
    this.calm();
    if (this.cockpit) {
      this.cockpit.show(false);
    }
    this.useQuat = false;
    this.race = null;
    this.quali = null;
    this.raceAt = 0;
    this.log = null;
    this.reel = null;
    this.cars.ghostHide();
    this.fx.clear();
    this.knocks.start();
    this.line.show(false);
    this.quiet();
  }

  quiet() {
    /* the rivals hold an engine each as well, or it drones on over the menu
     * and every race leaves thirty more nodes for the life of the page */
    for (const o of this.others) {
      if (o.sound) {
        o.sound.dispose();
      }
    }
    for (const s of this.sounds.values()) {
      s.dispose();
    }
    this.sounds.clear();
    if (this.env.audio) {
      this.env.audio.music.setUnder(1);
    }
    this.others = [];
  }

  /* `room`, if it is one: { goIn, slot, n, bots: [{ id, name }] }, from
   * `gate`. Whoever else is in it is let in as they are seen. */
  start(practice, room = null, cup = null) {
    /* a lap to qualify first; or the race one has just been done for, with
     * those who were on its board */
    const first = Boolean(this.qualify && practice);
    const from = !practice && !room && this.quali && this.quali.place && this.quali.cup === cup ? this.quali : null;
    this.qualify = false;
    this.quali = null;
    this.leaveRace();
    this.waiting = 0;
    /* (another go goes straight to the wheel) */
    this.opening = (this.state === 'garage' || from) && !practice && !room && !stillPlease();
    this.flagAt = 0;
    this.roundBy = 0;
    this.rockets = null;
    if (cup && from) {
      this.cupLap = { on: `${cup.seed} ${cup.at}`, place: from.place };
    }
    /* (it is not a race of the cup until the lap for it is done) */
    this.cup = first ? null : cup;
    this.cupOver = false;
    const p = this.prefs;
    this.level = cup ? cup.level : p.level;
    /* (a cup's rivals are in the same cars all the way) */
    const seed = room ? room.n * 977 + 13 : (cup ? cup.seed : (from ? from.seed : (Math.floor(performance.now() * 7) % 100000) + 1));
    this.me = this.entryOf(p.car, p.livery);
    const free = this.cars.entries.map((e, k) => k).filter((k) => k !== this.me && !(this.cars.bikes[k].guest >= 0));
    /* the ones there are, in an order that is this race's own */
    for (let i = free.length - 1; i > 0; i -= 1) {
      const j = (seed * (i + 7) * 31 + i * 13) % (i + 1);
      [free[i], free[j]] = [free[j], free[i]];
    }
    if (room) {
      /* and one of each make left standing for as long as there can be, for a
       * friend who gets in after */
      for (let i = 0; i < free.length; i += 1) {
        const rest = free.slice(i);
        const count = (k) => rest.filter((q) => this.cars.entries[q].car === this.cars.entries[k].car).length;
        const to = rest.reduce((a, k) => (count(k) > count(a) ? k : a));
        free.splice(free.indexOf(to), 1);
        free.splice(i, 0, to);
      }
    }
    const bots = practice ? 0 : (room ? room.bots.length : (cup ? cup.rivals : this.many));
    const field = free.slice(0, bots);
    const n = field.length + 1;
    /* a room's race is the circuit's own distance: long enough to pass in,
     * short enough to go again */
    this.laps = room ? circuit().laps || 3 : (cup ? cup.races[cup.at].laps : this.lapsNow);
    this.inRoom = Boolean(room);
    this.table = false;
    this.newBest = false;
    this.ran = [];
    /* what the rivals have learnt of whoever drives, on this road */
    if (!this.known || this.known.id !== this.R.id) {
      this.known = { id: this.R.id, by: nothingKnown() };
    }
    this.race = new Race({
      laps: this.laps,
      level: this.level,
      practice,
      wear: p.help === MANUAL,
      match: p.match && !room && !cup,
      rolling: p.rolls === 1 && !practice && !room && !this.here,
      known: room || practice ? null : this.known.by,
      seed: cup ? seed + (cup.at + 1) * 1009 : seed,
      bots: field.length,
      field: field.map((k, i) => ({ car: this.cars.entries[k].car, k, ...(room ? room.bots[i] : null) })),
      shuffle: seed % DRIVERS.length,
      player: {
        car: p.car, slot: room ? room.slot : (cup ? (this.cupSlot(cup) || Math.round((n - 1) * 0.65) + 1) - 1 : (from ? from.place - 1 : this.gridAt(n - 1))), livery: p.livery,
      },
      ...(room ? { goIn: Math.max(0.05, room.goIn), you: room.you } : null),
    });
    if (room) {
      /* past the last of its own field: theirs are on it, or will be */
      this.race.player.slot = room.slot;
      this.race.toGrid(this.race.player);
    }
    this.player = this.race.player;
    this.player.k = this.me;
    this.forCup(this.cup);
    if (first) {
      const them = free.slice(0, cup ? cup.rivals : this.many).map((k, i) => ({ k, name: DRIVERS[(i + (seed % DRIVERS.length)) % DRIVERS.length].name }));
      this.quali = new Quali(them, {
        level: this.level, seed, ideal: idealOf(p.car), spec: this.player.spec,
      });
      this.quali.cup = cup;
    }
    if (from && !this.stakes) {
      this.stakes = from.lap ? `You start ${ordinal(from.place)}, with ${fmt(from.lap)}` : 'No lap that counts: you start last';
    }
    this.roundN = room ? room.n : -1;
    this.kit = GT3_ORDER.indexOf(p.car) * 3 + (p.livery % 3);
    this.teller.clear();
    this.teller.fresh();
    this.heardOf = new Heard();
    this.claim = 0;
    this.medalAt = 0;
    this.waving = '';
    this.guestOf = new Map();
    this.driving = true;
    this.state = 'race';
    /* what a race will want is made on the grid, and not at the first puff
     * of smoke or the first look from the seat, where it is a late frame */
    this.seated();
    if (this.dh.warm && this.warmed !== this.cockpit) {
      this.cars.ghostMake(this.me);
      this.dh.warm(this.cars.bikes[this.me].car.root);
      this.warmed = this.cockpit;
    }
    this.unseat();
    this.t = 0;
    this.heatSaid = 0;
    this.wornSaid = false;
    this.habits = new Set();
    this.recalls = new Set();
    this.sores = new Set();
    this.habitAt = 0;
    this.trendAt = -1;
    this.trend = null;
    this.news = '';
    this.setTill = 0;
    this.steerSaid = false;
    this.wheel = new Wheel();
    this.nowhere = new Nowhere();
    this.off = 0;
    this.lead = 0;
    this.camPos = null;
    this.look.ready = false;
    this.result = null;
    this.endAt = 0;
    this.lapGhost = [];
    this.marks = [];
    this.top = 0;
    const m = this.player.model;
    m.auto = !p.manual;
    this.hands.car = m;
    this.helpWith(m);
    this.speeds = speedsFor(this.player.spec, 0.94);
    this.passes = [];
    this.nosed = null;
    /* and the hardest each of the others has been met, and the times off */
    this.met = new Map();
    this.offs = 0;
    this.coach = this.here ? null : new Coach(this.player.spec);
    this.toFind = 0;
    this.drill = null;
    this.recall();
    this.gi = 0;
    if (first) {
      this.toBeat();
    }
    /* one bend of it, if that is what was asked for */
    const bend = practice && !room && this.coach && this.oneBend ? bendsOf(m.spec).find((q) => q.name === this.oneBend) : null;
    this.oneBend = bend ? bend.name : '';
    this.drill = bend ? new Drill(bend) : null;
    if (bend) {
      const b = (read(BENDS_KEY + listOf(p.car, p.help), {}) || {})[bend.name];
      this.drill.best = b > bend.ideal * 0.9 ? b : 0;
      this.drill.path = null;
    }
    this.pacers = practice && !first && !room && this.coach ? this.paced(this.player.spec, bend) : null;
    if (bend) {
      this.fromTop();
    }
    this.cars.race(true, this.me, field);
    this.finer();
    this.knocks.brace([this.me, ...field]);
    this.fx.loose.walls = circuit().touch ? null : wallsOf();
    this.fx.loose.eye = this.cam;
    this.rail = circuit().touch ? null : wallsOf();
    this.byK = new Map(this.race.cars.map((c) => [c.k, c]));
    const lap = speedsFor(this.player.spec, 1).time;
    this.log = new Log(this.cars, practice ? Math.max(420, lap * 1.8) : this.laps * lap * 1.45 + 60);
    this.line.show(p.line && p.help < MANUAL);
    if (this.hud) {
      const H = this.hud;
      H.race.hidden = false;
      H.dry();
      H.hush();
      this.chipped();
      this.fieldOf();
      H.lamp(practice ? -1 : 0);
      if (first) {
        H.say('Qualifying', 1800);
      }
      H.named(this.opening ? this.R.name : '', this.opening ? [this.cup ? `Cup, race ${this.cup.at + 1} of ${CUP_RACES}` : '', this.stakes, ...this.raced()].filter(Boolean) : []);
      if (this.stakes && !this.opening) {
        H.tell(this.stakes, 6000);
      } else if (this.race.rolls) {
        H.tell('The car is yours at GO!', 5000);
      }
      /* a first drive has the lesson and not these */
      const told = this.lesson && !room;
      H.tip.hidden = Boolean(told);
      H.tip.textContent = says(this.tips());
      this.tipMs = told ? 0 : (practice ? 7000 : 9000);
      if (bend) {
        H.tip.hidden = true;
        this.tipMs = 0;
        H.say(bend.name, 1500);
      }
    }
    this.mountSound();
    this.pose(0);
    this.cars.park();
    this.lens(0, false);
  }

  /* WHO IT IS AGAINST, in a cup. The points were on the results, and in the
   * car the last race of five was a race like any other. Whoever is nearest on
   * them starts right in front, so that it is them who is raced; and what it
   * will take is said on the grid. */
  forCup(cup) {
    const me = this.player;
    const R = this.race;
    this.cupIs = cup && cup.at ? { points: { ...cup.points }, wins: { ...cup.wins } } : null;
    this.cupPlace = 0;
    this.stakes = '';
    const foe = cup ? cupFoe(cup, me.name) : null;
    this.foe = foe && R.cars.find((c) => c.name === foe.name && c.bot);
    if (!this.foe) {
      return;
    }
    /* (not where the grid is by the laps that were done for it) */
    const next = this.cupSlot(cup) ? null : R.cars.find((c) => c.slot === me.slot - 1);
    if (next && next !== this.foe) {
      [next.slot, this.foe.slot] = [this.foe.slot, next.slot];
      R.toGrid(next);
      R.toGrid(this.foe);
    }
    const n = cup.at === CUP_RACES - 1 ? cupNeeds(cup, me.name, R.cars.length) : 0;
    const by = Math.abs(foe.by);
    const points = `${by} point${by === 1 ? '' : 's'}`;
    if (n === R.cars.length) {
      this.stakes = 'The cup is yours already';
    } else if (n > 1) {
      this.stakes = `${ordinal(n)} or better wins the cup`;
    } else if (n === 1) {
      this.stakes = 'Win this and you win the cup';
    } else if (!by) {
      this.stakes = `Level on points with ${foe.name}`;
    } else {
      this.stakes = foe.by > 0 ? `You lead ${foe.name} by ${points}` : `${points} behind ${foe.name}`;
    }
  }

  /* And as it stands, while it is run. */
  cupLive(list, now) {
    const H = this.hud;
    if (!this.cupIs || this.race.phase === 'grid') {
      H.put('cu', H.timeD, '');
      return;
    }
    const was = this.cupPlace;
    this.cupPlace = cupNow(this.cupIs, list, this.player);
    H.put('cu', H.timeD, `Cup ${ordinal(this.cupPlace)}`);
    H.flag('c1', H.timeD, 'is-first', this.cupPlace === 1);
    if (was && this.cup.at === CUP_RACES - 1 && this.race.clock > 25 && (was === 1) !== (this.cupPlace === 1)) {
      this.news = was === 1 ? 'As it stands you lose the cup' : 'As it stands you win the cup';
      this.newsTill = now + 14000;
    }
  }

  /* The best lap in this car with this much help, and in practice the car
   * that drove it. */
  recall() {
    const p = this.prefs;
    this.best = bestOf(p.car, p.help);
    if (this.prefs.ghost === 3 && this.listed && !this.oneBend) {
      this.findRival();
    }
    this.ghost = this.race.practice && this.best ? read(GHOST_KEY + listOf(p.car, p.help), null) : null;
    this.gi = 0;
  }

  fieldOf() {
    this.byK = new Map(this.race.cars.map((c) => [c.k, c]));
    if (this.hud) {
      const all = this.race.cars.map((c) => ({ player: c.player, colour: this.colour(c) }));
      /* (on the board and not on the road, or on the drawing of it) */
      this.hud.setField(this.quali ? all.concat(this.quali.rivals.map((c) => ({ off: true, colour: this.colour(c) }))) : all);
    }
  }

  colour(c) {
    return this.cars.bikes[c.k] ? this.cars.bikes[c.k].livery.body : 0x888888;
  }

  /* The controls for the hands there are, at the foot of the set up page. */
  keysText() {
    const more = 'V camera, C look back, R back on the track, X assists, G ghost.';
    const c = this.rig.cfg;
    const kind = drivenWith(this.rig, this.device);
    const on = this.rig.hints(kind, 'view', 'back', 'restart', 'help', 'less', 'ghost', 'pause');
    if (OWN[kind] && (kind === 'stick' || this.rig.changed(kind))) {
      return `${OWN[kind]}\n${on}`;
    }
    if (kind === 'mouse') {
      return `${MOUSE_SAYS}\n${on}`;
    }
    if (kind === 'wheel') {
      return `Your wheel and pedals drive it, the paddles change gear.\n${on}`;
    }
    if (this.hasTouch) {
      return 'Drag on the left to steer. Go and Brake are on the right.';
    }
    if (kind === 'pad') {
      return `Triggers for gas and brake, left stick steers.\n${on}`;
    }
    if (c.use !== 'keys' && this.env.keyboard && !this.env.keyboard()) {
      return `Pitch is gas and brake, roll steers. ${more}`;
    }
    return `W gas, S brake, A and D steer${this.prefs.manual ? ', E and Q gears' : ''}.\n${more}`;
  }

  /* What to press, for the thing that was touched last. */
  tips() {
    const h = this.prefs.help;
    const { who } = this.hands;
    const on = (...ids) => this.rig.hints(who, ...ids);
    const gears = this.prefs.manual ? ['down', 'up'] : [];
    if (who === 'touch' || (this.hasTouch && who === 'keys')) {
      return `Drag on the left to steer. Go${h === 0 ? ', and it brakes for the corners' : ' and Brake are on the right'}.`;
    }
    if (who === 'wheel') {
      return `Pedals to go and stop, your wheel to steer. ${h === 0 ? 'It brakes for the corners if you do not.' : (h < MANUAL ? 'Red arrows are where to brake.' : '')}\n${this.prefs.manual ? 'Paddles change gear. ' : ''}${on('view', 'restart')}`;
    }
    const brakes = h === 0 ? 'It brakes for the corners, you pick the line.' : 'Follow the arrows on the road: red is where to brake.';
    if (OWN[who] && (who === 'stick' || this.rig.changed(who))) {
      return `${OWN[who]} ${h < MANUAL ? brakes : ''}\n${on('view', 'back', 'restart', ...gears)}`;
    }
    if (who === 'mouse') {
      return `${MOUSE_SAYS} ${h < MANUAL ? brakes : ''}\n${on('view', 'back', 'restart')}`;
    }
    if (who === 'pad') {
      return `Right trigger to go, left to brake, stick to steer. ${h < MANUAL ? brakes : ''}\n${on('view', 'back', 'hand', 'restart', ...gears)}`;
    }
    /* a radio, by what it has touched or, before that, by what flies here */
    if (who === 'radio' || (this.hands.first && this.env.keyboard && !this.env.keyboard())) {
      return `Stick forward to go, back to brake, left and right to steer.\n${h < MANUAL ? `${brakes}\n` : ''}${on('view', 'back', 'restart')}${this.prefs.manual ? ' The other stick, left and right: gears.' : ''}`;
    }
    return `W to go, S to brake, A and D to steer.\n${h < MANUAL ? `${brakes}\n` : ''}${on('view', 'back', 'restart', ...gears)}`;
  }

  /* What the row that picks the rivals says of the step picked: which it is,
   * and what the last race made of the driver. */
  levelSaid(level) {
    const { next } = this.prefs;
    return `Level ${level + 1} of ${LEVELS.length}${next < 0 ? '' : (next === level ? '. About right for you' : `. Your last race says ${LEVELS[next].name}`)}`;
  }

  /* What this car's driver has set it to: ./help.js. */
  get set() {
    return this.prefs.sets[this.prefs.car] || SET;
  }

  turnSet(id, d) {
    const q = { ...this.set };
    if (id === 'abs') {
      q.abs = !q.abs;
    } else {
      const [least, most] = { tc: [0, TC_MOST], bias: [-BIAS_MOST, BIAS_MOST], wing: [-WING_MOST, WING_MOST] }[id];
      q[id] = clamp((q[id] || 0) + d, least, most);
    }
    this.prefs.sets[this.prefs.car] = q;
    if (id === 'wing') {
      return;
    }
    /* the car being driven, and not only the next one */
    if (this.race && this.driving && !this.player.bot && this.prefs.help === MANUAL) {
      setCar(this.player.model, q);
    }
    /* and it comes up on the dash, as it does in the real ones */
    this.setNow = id;
    this.setTill = performance.now() + 1700;
  }

  /* What the dash shows of the one just turned: its short name and where it is. */
  get dashSet() {
    if (!(performance.now() < this.setTill)) {
      return null;
    }
    const q = this.set;
    const id = this.setNow;
    if (id === 'bias') {
      return ['BB', String(Math.round((GT3_CARS[this.prefs.car].bias * 100) + q.bias))];
    }
    return id === 'tc' ? ['TC', String(q.tc)] : ['ABS', q.abs ? '1' : '0'];
  }

  setSaid(id) {
    const q = this.set;
    if (id === 'tc') {
      return q.tc ? `${q.tc} / ${TC_MOST}` : 'Off';
    }
    if (id === 'wing') {
      return `${(q.wing || 0) + WING_MOST + 1} / ${2 * WING_MOST + 1}`;
    }
    return id === 'abs' ? (q.abs ? 'On' : 'Off') : `${Math.round((GT3_CARS[this.prefs.car].bias * 100) + q.bias)}% front`;
  }

  helpWith(m) {
    if (this.player.bot) {
      /* past the line, and driven home for them: that hand has aids of its own */
      return;
    }
    Object.assign(m.aids, AIDS[this.prefs.help]);
    setCar(m, this.prefs.help === MANUAL ? this.set : null);
    this.player.wear.built(winged(this.player.spec, this.prefs.help === MANUAL ? this.set.wing : 0));
    /* with all of it on the tyres hold as they do at their best, and a foot
     * that is flat before the lights go out is as good a start as any */
    this.player.easy = this.prefs.help === 0;
    this.player.tyres.steady = this.player.easy;
    /* and the race car as it is wears as it does, theirs with it */
    this.race.rules(this.prefs.help === MANUAL);
  }

  frame(dtMs, ch, paused) {
    /* (a clock put back is a frame of nothing, and not one of less) */
    const dt = clamp(dtMs / 1000, 0, 0.1);
    const now = performance.now();
    const H = this.hud;
    /* the pause is the shell's, and a rim and a joystick walk it too */
    if (paused && !this.paging && this.env.menu) {
      const W = this.device && this.device.ready ? this.device.read() : null;
      for (const k of pausePress(this.rig, W, this.pausedAs || (this.pausedAs = {}))) {
        this.env.menu(k);
      }
    } else if (!paused) {
      this.pausedAs = null;
    }
    if (H) {
      H.flag('paused', H.box, 'is-paused', paused);
    }
    /* one car stood still and looked at from close by: the sharp shadows go
     * no further than round it, and its own is twice as fine for it */
    this.closeShade(this.state === 'garage' && !this.peek);
    if (this.state === 'garage') {
      if (!paused) {
        this.hands.read(dt, null, ch, true, 0);
        this.menu(ch);
        this.spinAt += dt;
      }
      if (this.state === 'garage') {
        this.showroom(dt);
        this.paintFriends(dt);
        return;
      }
    }
    if (this.reel) {
      if (!paused) {
        this.hands.read(dt, null, ch, true, 0);
        this.menu(ch);
      }
      if (this.reel) {
        /* a picture being taken for the manga page. Not `still`: that is how
         * long the car has stood, and a race that ended with it stood still
         * called a number on every frame and froze */
        if (this.shooting) {
          this.shooting.snapped();
        } else {
          this.playReel(paused ? 0 : dt);
        }
        if (H) {
          H.tick(dtMs);
        }
        return;
      }
    }
    const R = this.race;
    const c = this.player;
    const m = c.model;
    /* a room does not stop for one driver: with the menu up, the car is
     * let roll to a stop and everybody's bots race on */
    const away = paused && Boolean(this.env.seat && this.env.seat());
    if (away) {
      paused = false;
    }
    if (this.dh.guests) {
      this.roomCars(R, paused ? 0 : dt);
      this.paintFriends(dt);
      this.talk(dtMs);
    }
    if (this.waiting) {
      R.sync((now - this.waiting) / 1000);
    }
    if (!paused) {
      const keys = this.env.keys && !this.busy() ? this.env.keys() : null;
      const I = away ? Object.assign(this.hands.read(dt, null, null, true, m.speed), ROLL) : this.hands.read(dt, keys, ch, this.env.keyboard && this.env.keyboard(), m.speed);
      for (const h of this.hands.take()) {
        this.act(h);
      }
      /* the button a pad chooses with is the hand brake on the road, and the
       * race is over: it is for the results, as Space is */
      if (I.hand > 0.5 && !this.handed && this.home) {
        this.does('Space');
      }
      this.handed = I.hand > 0.5;
      /* the lead came out: the race waits, as it does for Esc, and in a room,
       * which waits for nobody, it is only said */
      if (this.unplugged && H) {
        this.unplugged = false;
        if (this.hands.who === 'keys' && !this.home) {
          H.tell('Controller unplugged. The keys drive now', 5000);
        }
      }
      if (this.hands.gone && !this.home) {
        this.unplugged = true;
        if (!(this.env.seat && this.env.seat())) {
          this.act('pause');
        }
      }
      if (this.hands.who !== this.lastWho) {
        this.lastWho = this.hands.who;
        if (this.tipMs > 0 && H) {
          H.tip.textContent = says(this.tips());
        }
      }
      const named = H ? H.assists.hands(this.hands.who, this.rig) : '';
      if (named !== this.chipFor) {
        this.chipFor = named;
        this.chipped();
      }
      if (this.lesson) {
        this.teach(I);
      }
      if (this.driving && !away && this.prefs.help === 0 && R.phase === 'race') {
        const { at } = c;
        assist(I, m, at.i, this.speeds, this.R.n, this.R.step, c.d - this.R.lineD[at.i], I.rim === null ? this.wheel.alone : 0);
        if (this.nowhere.step(I, m, dt) || c.wrong > 9) {
          /* against something, or the wrong way round and no sign of knowing */
          c.wrong = 0;
          this.rescue(true);
        }
        /* (not to someone who has just been into a wall) */
        /* (nor under the lesson's card, which says the same in other words: it
         * waits for the card to go, and the card for it) */
        const T = this.lesson;
        if (I.rim === null && this.wheel.alone === 1 && !this.steerSaid && H && m.speed > 12 && Math.abs(c.d) < this.R.half[at.i] && !(T && T.said)) {
          this.steerSaid = true;
          if (T) {
            T.quiet = 0;
          }
          H.tell('Steer into the bends yourself to go faster', 3200);
        }
        mind(I, c, R.cars, R.L);
      } else if (this.driving && !away && R.phase === 'race') {
        this.nowhere.step(I, m, dt);
      }
      this.reverse(I, m, dt);
      if (this.driving) {
        this.wheelFor(I, m, c, dt);
      }
      R.step(dt, I);
      if (this.coach && this.driving) {
        const L = this.R.length;
        this.coach.frame(((c.dist % L) + L) % L, c.speed, R.clock);
      }
      if (this.drill && this.driving) {
        this.drilled(this.drill.frame(R, c));
      }
      this.heed();
      this.t += dt;
      this.feel(m, dt);
      this.push(m, dt);
    } else {
      this.calm();
    }
    this.pose(paused ? 0 : R.acc);
    if (!paused) {
      if (R.clock > -2.5) {
        this.log.put((R.clock + 2.5) * 1000, this.filmers.size ? this.shotOf(c) : null);
      }
      this.keepGhost(c);
    }
    this.chaseGhost(c);
    this.fx.eye = this.cam;
    this.fx.own = this.me;
    if (!this.useQuat && !this.hands.back && this.driving) {
      /* nobody's smoke is drawn over the car that is driven */
      const p = this.cars.bikes[this.me].pose;
      this.fx.fx.clearOf(p[P.x], p[P.y], p[P.z], p[P.hx], p[P.hz], this.cam);
    }
    if (this.rockets && !paused) {
      /* (drift's go up behind a car that stands still. This one drives away
       * from them at forty metres a second, so further off) */
      const p = this.cars.bikes[this.me].pose;
      const k = 24 / Math.max(1, Math.hypot(this.cam[3] - this.cam[0], this.cam[5] - this.cam[2]));
      this.rockets.frame(dt, [p[P.x] + (this.cam[3] - this.cam[0]) * k, p[P.y], p[P.z] + (this.cam[5] - this.cam[2]) * k], this.cam);
    }
    this.fx.frame(this.cars.bikes, this.byK, paused ? 0 : dt);
    this.line.frame(c, m.speed, this.speeds, this.prefs.line && this.prefs.help < MANUAL && !c.done && !this.opening, dt);
    this.lens(dt, paused);
    this.hear(dtMs, paused);
    this.paint(dtMs, now, paused);
    if (this.lesson) {
      this.taught(paused ? 0 : dt);
    }
    if (this.claim && this.t > this.claim) {
      this.claim = 0;
      if (c.place === 1 && H && !this.table) {
        H.say('You win!', 2400, 'good');
      }
    }
    if (!paused && this.raceAt && this.t > this.raceAt) {
      this.raceAt = 0;
      if (this.quali && this.state === 'race') {
        this.start(false, null, this.quali.cup);
        return;
      }
    }
    if (!paused && this.endAt && this.t > this.endAt) {
      if (this.inRoom) {
        this.endAt = this.t + 1;
        this.standings();
      } else {
        this.finish();
      }
    }
  }

  /* What this page tells the room, and what it has been told: the car and the
   * paint, and every finish by the page that drove it (./tell.js). */
  talk(dtMs) {
    if (!this.env.tellMarks || !this.env.room || !this.env.room()) {
      return;
    }
    this.teller.frame(dtMs, this.kit, this.lookSaid);
    const said = this.env.heardMarks ? this.env.heardMarks() : null;
    if (!said) {
      return;
    }
    for (const m of said) {
      if (m.marks.length !== 2) {
        const look = m.marks.length === 3 ? heardPaint(m.marks) : null;
        if (look) {
          this.looks.set(m.by, look);
        } else {
          this.looks.delete(m.by);
        }
      }
    }
    if (!this.inRoom) {
      return;
    }
    const seat = this.env.seat();
    let moved = false;
    for (const m of said) {
      const f = this.heardOf.hear(m.by, m.marks, this.roundN);
      if (f && (!f.who || (seat && m.by === seat.hostId))) {
        this.race.told(f.who ? BOT_ID_FIRST + f.who - 1 : m.by, this.laps - f.down, f.time, f.penalty);
        moved = true;
      }
    }
    if (moved && this.table) {
      this.standings();
    }
  }

  /* Whoever else in the room is at the wheel, onto the same road. */
  roomCars(R, dt) {
    let fresh = false;
    for (const g of this.dh.guests) {
      if (g.id < 0 || !g.on) {
        continue;
      }
      const q = this.gq || (this.gq = {});
      q.x = g.dx;
      q.y = g.dy;
      q.z = g.dz;
      q.hx = g.hx;
      q.hz = g.hz;
      q.vx = g.vx;
      q.vz = g.vz;
      q.name = g.name;
      q.k = g.k;
      q.car = g.car;
      q.back = g.back;
      const c = this.guestOf.get(g.id);
      const k = c ? c.k : -2;
      if (R.guest(g.id, q)) {
        /* they have only just come: they have not heard what this car is */
        this.teller.fresh();
        this.guestOf.set(g.id, R.cars.find((e) => e.guest && e.id === g.id));
        fresh = true;
      } else if (k !== g.k) {
        fresh = true;
      }
      this.knocks.friend(this.guestOf.get(g.id), dt, (R.clock + 2.5) * 1000, g.vy);
    }
    for (const c of R.cars) {
      if (c.guest && c.on && !this.dh.guests.some((g) => g.on && g.id === c.id)) {
        R.gone(c.id);
        fresh = true;
      }
    }
    if (fresh) {
      this.fieldOf();
    }
  }

  /* The tyres on the glass, for whoever drives without all of the help; and
   * a word when a pair of them has been asked for too much, not often. */
  warmth() {
    const heat = this.driving && this.prefs.help > 0 ? this.player.tyres : null;
    const wear = heat && this.race.wears ? this.player.wear : null;
    this.hud.warmth(heat, wear);
    if (!heat || this.t < (this.heatSaid || 0)) {
      return;
    }
    if (wear && wear.hot(true) > 1) {
      this.heatSaid = this.t + 40;
      this.hud.tell('Front brakes too hot: brake sooner', 2800, true);
      return;
    }
    if (wear && !this.wornSaid && Math.min(wear.tread(0), wear.tread(1), wear.tread(2), wear.tread(3)) < 0.45) {
      this.wornSaid = true;
      this.heatSaid = this.t + 20;
      this.hud.tell(wear.tread(0) + wear.tread(1) < wear.tread(2) + wear.tread(3) ? 'Front tyres half gone: less wheel, more patience' : 'Back tyres half gone: easy on the power out of bends', 2800, true);
      return;
    }
    const front = Math.max(heat.state(0), heat.state(1)) > 1;
    if (front || Math.max(heat.state(2), heat.state(3)) > 1) {
      this.heatSaid = this.t + 40;
      this.hud.tell(front ? 'Front tyres too hot: turn in slower' : 'Back tyres too hot: go easier on the power', 2600, true);
    }
  }

  /* The wheel, by what is in the driver's hands: ./help.js. */
  wheelFor(I, m, c, dt) {
    this.wheel.hold(this.hands.who, this.prefs.help, I, m, c, this.R, dt);
  }

  /* Stopped, and the brake still held: backwards, as every road car's game
   * has it; and off it again when the driver asks to go. */
  reverse(I, m, dt) {
    if (!this.driving || this.race.phase !== 'race') {
      return;
    }
    if (m.gear === -1) {
      if (I.throttle > 0.1 && m.u > -1.5) {
        m.gear = 1;
        m.shiftT = 0;
        return;
      }
      const go = I.brake;
      I.brake = I.throttle;
      I.throttle = go * 0.6;
    } else if (I.brake > 0.5 && m.u < 0.7 && m.speed < 1.2) {
      this.backT = (this.backT || 0) + dt;
      if (this.backT > 0.2) {
        this.backT = 0;
        m.gear = -1;
        m.shiftT = 0;
      }
    } else {
      this.backT = 0;
    }
  }

  /* What a body in the seat is told that the eye is not: the car's weight
   * going over its nose and its side, and what is under the wheels. */
  feel(m, dt) {
    const L = this.look;
    const g = 9.81;
    const near = (k) => 1 - Math.exp(-dt * k);
    L.fore = (L.fore || 0) + ((m.accX || 0) / g - (L.fore || 0)) * near(7);
    let rough = 0;
    let loose = 0;
    for (const w of m.wheels) {
      rough += w.rough;
      loose += w.kind === 'grass' || w.kind === 'gravel' ? 0.25 : 0;
    }
    this.rough = rough / 4;
    this.loose = loose;
    this.kerb = m.wheels.some((w) => w.kind === 'kerb');
    this.top = Math.max(this.top, m.speed);
    this.shake = Math.max(0, (this.shake || 0) - dt * 3);
    if (this.kerb && m.speed > 12) {
      this.shake = Math.max(this.shake, 0.32);
    }
    this.rumbleT = (this.rumbleT || 0) - dt;
    if (this.rumbleT <= 0) {
      this.rumbleT = 0.1;
      const { input } = this.hands;
      const F = padFeel(m, input.brake, input.throttle);
      const shift = m.gear !== this.wasGear;
      this.wasGear = m.gear;
      if (shift && m.speed > 6 && F.strong < 0.3) {
        this.hands.rumble(0.35, 0.2, 90);
      } else if (F.strong > 0.03 || F.weak > 0.03 || F.left > 0.03 || F.right > 0.03) {
        this.hands.rumble(F.strong, F.weak, 110, F.left, F.right);
      }
    }
  }

  /*
   * What a force feedback wheel is given, once a frame after the car has
   * been stepped: the car's own torque at the rim, from the same forces it is
   * moved by (feel in src/car/carmodel.js), a knock for a wall or another
   * car, and the buzz of a kerb and of a front tyre let go or locked, which
   * are quicker than the rim's own torque says. Not after the flag, when
   * somebody else is driving.
   */
  push(m, dt) {
    const w = this.device;
    if (!w || this.hands.who !== 'wheel') {
      return;
    }
    if (!this.driving) {
      w.calm();
      return;
    }
    w.setLock((m.rack() * m.spec.lock * 180) / Math.PI);
    const j = this.jolt || 0;
    this.jolt = j * Math.exp(-dt / 0.045);
    const F = m.wheels;
    const v = clamp(m.speed / 30, 0, 1);
    const kerb = (F[0].kind === 'kerb' ? 1 : 0) + (F[1].kind === 'kerb' ? 1 : 0);
    const loose = (F[0].kind === 'gravel' || F[0].kind === 'grass' ? 1 : 0) + (F[1].kind === 'gravel' || F[1].kind === 'grass' ? 1 : 0);
    const lock = Math.max(F[0].slide, F[1].slide) > 1.4 && this.hands.input.brake > 0.3 ? 1 : 0;
    const buzz = (kerb * 0.55 + loose * 0.35 + lock * 0.5) * v;
    /* made in the wheel's own loop and not here, sixty times a second, which
     * is too few for it; and the teeth of a kerb go by as fast as the car */
    const { pull, show } = this.wheel;
    w.push(m.rim * pull + show + j, m.rimK * pull, m.spec.oil * Math.min(1, m.speed / 40), buzz, kerb ? clamp(m.speed * 5.5, 60, 240) : 120);
    w.lights(m.rpm / m.spec.redline);
  }

  calm() {
    this.jolt = 0;
    if (this.device) {
      this.device.calm();
    }
  }

  /* What has happened since last frame, to the ear, the eye and the hand. */
  heed() {
    const R = this.race;
    const me = this.player;
    const H = this.hud;
    const S = this.sounds.get('me');
    for (const e of R.events) {
      const mine = e.car === me;
      switch (e.kind) {
        case 'light':
          if (H) {
            H.lamp(e.n);
          }
          if (S) {
            S.event('count');
          }
          break;
        case 'go':
          if (H) {
            H.lamp(-1);
            H.say('GO!', 900, 'good');
          }
          if (S) {
            S.event('go');
            S.cheer(true);
          }
          break;
        case 'place':
          if (mine && R.clock > 4) {
            this.passed(e);
          }
          if (mine && R.clock > 4 && H) {
            const up = e.to < e.from;
            H.pos.className = `gt-pos ${up ? 'is-up' : 'is-down'}`;
            this.posMs = 900;
            if (S && up) {
              S.event('good');
            }
          }
          break;
        case 'sector':
          if (mine && H && this.best && this.best.splits[e.n]) {
            H.gapTo(e.time - this.best.splits[e.n]);
          }
          break;
        case 'away':
          if (mine && this.coach) {
            this.coach.begin();
          }
          break;
        case 'lap':
          if (mine) {
            this.lapDone(e);
          } else if (e.fast && R.fastest && H && me.lap > 1) {
            H.tell(`Fastest lap: ${e.car.name}, ${fmt(e.time)}`);
          }
          break;
        case 'off':
          if (mine && H && !R.practice) {
            this.offs += 1;
          }
          if (mine && e.lost && H) {
            H.tell('All four wheels off: this lap will not count', 2000, true);
          }
          break;
        case 'warn':
          if (mine && H && e.n % 3) {
            H.tell(`Track limits, warning ${e.n % 3} of 2`, 2200, true);
          }
          break;
        case 'penalty':
          if (mine && H) {
            H.tell(`Track limits: ${e.s} seconds added`, 2800, true);
            if (S) {
              S.event('lose');
            }
          }
          break;
        case 'hit': {
          const near = mine || e.other === me;
          this.fx.hit(e, this.cars.bikes[e.car.k]);
          this.knocks.hit(e, (R.clock + 2.5) * 1000);
          if (near) {
            const who = mine ? e.other : e.car;
            if (who) {
              this.met.set(who, Math.max(e.hard, this.met.get(who) || 0));
            }
            const h = clamp(e.hard / 9, 0, 1);
            if (S) {
              S.event(h > 0.12 ? 'hit' : 'post', h);
            }
            this.shake = Math.max(this.shake || 0, 0.4 + h * 1.6);
            this.hands.rumble(0.4 + h, h, 90 + 200 * h);
            /* to the side it came from: a wall on the right throws the
             * rim to the left */
            const side = Math.sign((e.z - me.z) * me.hx - (e.x - me.x) * me.hz) || 1;
            this.jolt = clamp((this.jolt || 0) - side * h * 7, -8, 8);
          }
          break;
        }
        case 'finish':
          if (this.inRoom && e.car.model) {
            /* the page that drove it says what it did */
            this.teller.finish(this.roundN, mine ? 0 : e.car.id - BOT_ID_FIRST + 1, this.laps, e.car);
          }
          if (mine) {
            this.over(e);
          }
          this.byANose();
          break;
        default:
      }
    }
    R.events.length = 0;
  }

  lapDone(e) {
    const H = this.hud;
    const p = this.prefs;
    const was = this.best;
    const ideal = this.here ? 0 : idealOf(p.car);
    const better = e.ok && (!was || e.time < was.t) && e.time >= FLOOR * ideal;
    const medal = better && ideal ? reached(e.time, ideal) : 0;
    const fresh = medal > (was && ideal ? reached(was.t, ideal) : 0);
    if (better) {
      this.best = { t: e.time, splits: e.splits, by: this.marks, m: medal };
      /* the best there was before this race, for how much was taken off it */
      this.bestWas = this.newBest ? this.bestWas : (was ? was.t : 0);
      write(BEST_KEY + listOf(p.car, p.help), this.best);
      if (this.lapGhost.length > 60) {
        write(GHOST_KEY + listOf(p.car, p.help), this.lapGhost);
        if (this.race.practice) {
          this.ghost = this.lapGhost;
        }
      }
      this.newBest = true;
    }
    mini({
      game: 'car', kind: 'lap', track: this.R.id, ok: Boolean(e.ok), time: e.time, better: Boolean(better), medal, practice: Boolean(this.race.practice),
    });
    this.lapGhost = [];
    this.marks = [];
    this.gi = 0;
    if (!this.race.practice) {
      this.ran.push({ t: e.time, ok: e.ok, place: this.player.place });
    }
    /* past the one above them on the list: who is next */
    const foe = better && this.who() === 3 ? this.rival : null;
    const beat = foe && Math.round(e.time * 1000) < foe.ms ? `You beat ${foe.name}!` : '';
    if (beat) {
      this.findRival();
    }
    if (this.coach) {
      this.coach.lap(e.time, this.player.lapStart, e.ok, e.n === 1 && !this.race.practice);
      /* a lap of practice is told of by itself, once its time has been read */
      this.toFind = this.race.practice ? this.t + 4.4 : 0;
    }
    if (this.quali && !this.quali.place) {
      this.qualified = null;
      this.toFind = 0;
      this.qualDone(e);
      return;
    }
    if (!H) {
      return;
    }
    const last = !this.race.practice && e.n >= this.laps;
    if (!e.ok) {
      H.tell(`Lap ${e.n} did not count: ${fmt(e.time)}`, 2600, true);
    } else {
      if (was) {
        H.gapTo(e.time - was.t, 3600);
      }
      const fast = e.fast && !this.race.practice;
      if (fresh) {
        H.say(`${TARGETS[medal - 1].name} lap!`, 1700, 'good');
      } else if (better && beat) {
        H.say(beat, 1700, 'good');
      } else if (better && was) {
        H.say(fast ? 'Fastest lap!' : 'New best!', 1300, 'good');
      }
      /* a lap of practice has no results page to be put on a list from */
      if (!last) {
        H.tell(beat && fresh ? `Lap ${e.n}: ${fmt(e.time)}. ${beat}` : better && this.race.practice && this.env.board && !this.here ? `Lap ${e.n}: ${fmt(e.time)}. Post it from Best laps, in the pause` : `Lap ${e.n}: ${fmt(e.time)}`, better && this.race.practice ? 4200 : 2600);
      }
    }
    const S = this.sounds.get('me');
    if (S && better) {
      S.event('bank');
    }
    if (!this.race.practice && e.n === this.laps - 1 && !this.player.done) {
      H.say('Last lap!', 1500);
    }
  }

  /* The one to go for on the lap to qualify: whoever is next above the best
   * lap there is, or half way up the board without one. With nobody above it
   * is the best of them, who may do it again. */
  toBeat() {
    const Q = this.quali;
    const { spec } = this.player;
    const at = this.best ? Math.max(0, Q.placeOf(this.best.t) - 2) : Q.rivals.length >> 1;
    const who = Q.rivals[Math.min(at, Q.rivals.length - 1)];
    const tint = this.colour(who);
    Q.goal = {
      ...pacer(spec, who.t / Q.ideal, 0, this.R.length, who.t, this.ghostMs, MARK), who: who.name, name: at ? who.name : 'On pole', t: who.t, tint, colour: colourOf(tint),
    };
  }

  /* The lap to qualify is over: where it stands, and to the grid with it. */
  qualDone(e) {
    const Q = this.quali;
    const H = this.hud;
    const over = Q.over(e.time, e.ok);
    if (over) {
      this.raceAt = this.t + (Q.lap ? 5 : 3.6);
      this.qualified = { t: Q.lap, on: this.R.id + this.prefs.car };
      if (Q.place === 1) {
        mini({
          game: 'car', kind: 'pole', track: this.R.id, cars: Q.rivals.length + 1,
        });
      }
    }
    if (H && !over) {
      H.tell('That lap did not count. One more', 4200, true);
    } else if (H && !Q.lap) {
      H.tell('No lap that counts: you start last', 3400, true);
    } else if (H) {
      H.say(Q.place === 1 ? 'Pole position!' : `P${Q.place}`, 2600, Q.place <= 3 ? 'good' : '');
      H.tell(`${fmt(Q.lap)}. You start ${ordinal(Q.place)}`, 4600);
    }
    const S = this.sounds.get('me');
    if (S && Q.lap && Q.place <= 3) {
      S.event('bank');
    }
  }

  /* The board while it is on: the others' laps, and this one among them by
   * what it is on for. */
  board(H) {
    const Q = this.quali;
    const c = this.player;
    const R = this.race;
    const t = Q.lap || (Q.place || c.lap < 1 ? 0 : Q.onFor(R.clock - c.lapStart, c.at.i, Math.round(this.R.startS / this.R.step) % this.R.n));
    const at = Q.place || (t ? Q.placeOf(t) : 0);
    H.put('p', H.pos, at ? `P${at}` : '');
    const list = Q.rivals.map((r) => ({ name: r.name, k: r.k, t: r.t }));
    list.splice(at ? at - 1 : list.length, 0, { name: 'You', me: true, k: c.k, t });
    const mine = list.findIndex((q) => q.me);
    const from = clamp(mine - (H.shown >> 1), 0, list.length - H.shown);
    H.flag('cut', H.tower, 'is-cut', from > 0);
    for (let i = 0; i < H.shown; i += 1) {
      const n = i ? from + i : 0;
      const q = list[n];
      H.row(i, n + 1, q.name, this.colour(q), q.t ? fmt(q.t, 1) : '', Boolean(q.me));
    }
  }

  /* Over the line in a race of one's own, and the results not up yet. */
  get home() {
    return Boolean(this.flagAt && this.endAt && this.state === 'race' && !this.inRoom);
  }

  /* The flag: the car is driven on by somebody who knows the way, and the
   * others are given time to come home. */
  over(e) {
    if (this.lesson && !this.inRoom) {
      this.lesson.ran();
      this.save();
      this.lesson = this.lesson.over ? null : this.lesson;
    }
    const c = this.player;
    this.driving = false;
    this.endAt = this.t + 5.2;
    this.flagAt = this.t;
    this.toSay = true;
    /* first over the line has won if there is nothing to be added to it, and
     * in a room when the others have had the time to say when they were */
    const first = c.place === 1 && !c.penalty;
    this.claim = first && this.inRoom ? this.t + 3.2 : 0;
    /* and the last race of a cup, when nobody still out there can take it: said
     * here and not first on a page, with rockets over the road */
    const won = Boolean(this.cupIs && this.cup.at === CUP_RACES - 1 && !c.penalty && cupWon(this.cupIs, this.race.cars, c));
    if (won) {
      this.endAt = this.t + 8;
      this.toSay = false;
      /* (seen from further off than drift's are, by day as well: twice the star) */
      const { fx } = this.fx;
      this.rockets = new Fireworks({ add: (x, y, z, vx, vy, vz, life, size, ...as) => fx.add(x, y, z, vx, vy, vz, life, size * 2, ...as) }, this.sounds.get('me'), GOLD);
    }
    if (this.hud) {
      this.hud.say(won ? 'You win the cup!' : (first && !this.inRoom ? 'You win!' : 'Finish!'), this.inRoom ? 1800 : (won ? 4200 : 2600), c.place <= 3 ? 'good' : '');
      this.hud.named('', []);
      this.hud.noteMs = Math.min(this.hud.noteMs, 1);
      this.hud.flagged(c.penalty ? 0 : c.place);
      if (c.penalty) {
        this.hud.tell(`${c.penalty} seconds to add for track limits`, 4000, true);
      }
      this.hud.tip.hidden = true;
      this.hud.wave('');
    }
    const S = this.sounds.get('me');
    if (S) {
      S.event('bank');
      S.cheer(true);
    }
    void e;
    this.handOver(c);
  }

  /* A place made on the road, off somebody who was there to be passed: what
   * the film behind the results opens on. One lost again at once was none. */
  passed(e) {
    const at = (this.race.clock + 2.5) * 1000;
    const c = this.player;
    if (e.to > e.from) {
      const was = this.passes[this.passes.length - 1];
      if (was && at - was.at < 1500) {
        this.passes.pop();
      }
      return;
    }
    const q = this.race.cars.find((o) => o.place === e.to + 1) || null;
    if (q && Math.hypot(q.x - c.x, q.z - c.z) < 9) {
      this.passes.push({ at, k: q.k, to: e.to });
    }
  }

  /* Over the last line with another car beside it: said as soon as both of them
   * are, whichever was first. Among friends each page has its own idea of the
   * others' hundredths, and nothing is said. */
  byANose() {
    const c = this.player;
    const R = this.race;
    if (this.nosed || !c || !c.done || c.penalty || this.inRoom || R.practice) {
      return;
    }
    const near = R.cars.filter((o) => o !== c && o.done && !o.penalty && o.finLap === c.finLap && Math.abs(o.time - c.time) < NOSE);
    if (!near.length) {
      return;
    }
    const q = near.reduce((a, b) => (Math.abs(b.time - c.time) < Math.abs(a.time - c.time) ? b : a));
    const by = q.time - c.time;
    this.nosed = { k: q.k, by };
    this.passes.push({
      at: (Math.max(q.time, c.time) + 2.5) * 1000, k: q.k, to: 0, nose: true,
    });
    if (this.hud) {
      const s = Math.max(0.01, Math.abs(by)).toFixed(2);
      if (!this.rockets) {
        this.hud.say('Photo finish!', 2200, by > 0 ? 'good' : '');
        this.claim = c.place === 1 ? this.t + 2.3 : 0;
      }
      this.hud.tell(by > 0 ? `You beat ${q.name} by ${s} s` : `${q.name} beat you by ${s} s`, 4200);
    }
  }

  /* The best of them: for the highest place, and the last of those. */
  finestPass() {
    return (this.passes || []).reduce((a, b) => (!a || b.to <= a.to ? b : a), null);
  }

  /* Where there is time to be found in a lap, against the next medal up. */
  finds(lap) {
    if (!this.coach || !lap) {
      return [];
    }
    const { ideal } = this.coach;
    const next = targetsFor(ideal)[reached(lap.time, ideal)];
    return this.coach.say(next ? next.t : ideal, this.prefs.help === 0, lap);
  }

  /* A lap on one's own is for the next medal up: it, or nothing in a race and
   * with all three. In the garage there is no race yet, and the pause page can be
   * opened there and asks: it says what a lap of practice would have. */
  goal() {
    if (this.quali) {
      return this.quali.goal;
    }
    const t = (this.drill ? this.drill.best : this.best && this.best.t) || 1e9;
    if (this.goalFor !== t || this.goalIn !== this.race) {
      this.goalFor = t;
      this.goalIn = this.race;
      const ideal = this.drill ? this.drill.bend.ideal : ((!this.race || this.race.practice) && !this.here ? idealOf(this.prefs.car) : 0);
      this.goalIs = ideal ? targetsFor(ideal)[reached(t, ideal)] || null : null;
    }
    return this.goalIs;
  }

  handOver(c) {
    const who = { ...DRIVERS[0], name: c.name };
    const D = new Driver(c.spec, who, 0.72, 5);
    D.put(c.s, c.d, c.speed);
    const m = c.model;
    D.car = m;
    m.world.ground = D.ground;
    D.ground.forget();
    m.auto = true;
    Object.assign(m.aids, {
      steer: 0, abs: 1, tc: 1, esc: 0.6,
    });
    if (m.gear < 1) {
      m.gear = 1;
    }
    c.bot = D;
  }

  finish() {
    this.endAt = 0;
    const R = this.race;
    /* the rest of them are run home in their absence */
    const list = R.runHome().slice();
    this.result = { list, place: this.player.place };
    mini({
      game: 'car', kind: 'race', track: this.R.id, place: this.player.place, cars: list.length, laps: this.laps, practice: Boolean(R.practice), level: this.inRoom ? '' : LEVELS[this.level].id, mode: modeOf(this.prefs.help), room: Boolean(this.inRoom), nose: Boolean(this.nosed && this.nosed.by > 0),
    });
    this.state = 'done';
    this.table = false;
    if (this.hud) {
      this.hud.hush();
    }
    if (!this.inRoom) {
      this.keepResult();
    }
    if (this.cup) {
      this.cup.races[this.cup.at].place = this.player.place;
      this.cupOver = cupRun(this.cup, list.map((c) => c.name));
      saveCup(this.cupOver ? null : this.cup);
      if (this.cupOver) {
        this.shelf = trophies(cupTable(this.cup).findIndex((q) => q.name === this.player.name) + 1);
      }
    }
    this.startReel();
    this.results();
  }

  /* A room's table, over the race it is about while the last of them come
   * home, written again every second until they have. */
  standings() {
    const R = this.race;
    if (R.finished()) {
      this.endAt = 0;
    }
    const list = R.rank().slice();
    this.result = { list, place: this.player.place };
    if (this.table && this.list) {
      const next = this.tableOf();
      this.list.replaceChildren(...next.childNodes);
      if (this.titled) {
        this.titled.textContent = this.titleOf();
      }
      if (this.night) {
        this.tonight();
      }
      return;
    }
    this.table = true;
    this.results();
  }

  /* The best laps online, in the table's place when they are asked for, under
   * a word on which of the two lists this lap is for. */
  online(node) {
    if (!this.env.board) {
      return;
    }
    if (this.here) {
      node.append(make('p', 'gs-line', 'There is no world list here. Your best is kept on this machine.'));
      return;
    }
    const mode = modeOf(this.prefs.help);
    const laps = GT3_ORDER.map((car) => bestOf(car, this.prefs.help)).filter(Boolean).map((b) => b.t);
    this.tapeBest();
    const which = el('p', 'gt-which');
    which.append(el('b', '', LISTS[mode][0]), el('span', '', LISTS[mode][1]));
    const host = el('div', 'gt-board');
    node.append(which, host);
    this.env.board({
      host, splits: this.list, course: this.R.id, mode, best: laps.length ? { ms: Math.round(Math.min(...laps) * 1000), crashes: 0 } : null, run: this.player && this.player.best < 1e6 ? Math.round(this.player.best * 1000) : 0, fmt: (ms) => fmt(ms / 1000), own: this.race && !this.race.practice && this.result ? 'Race' : 'Yours',
    });
  }

  /*
   * THE BEST LAPS, from the garage or over the pause of a practice: this
   * driver's in each of the four cars and what there is to beat, and the
   * board's, with a lap that is not on it yet to be put there. `then` is told
   * when it is shut; without it, it is the garage's page that comes back.
   */
  bestLaps(done = null) {
    if (this.paging || !this.hud) {
      return;
    }
    const at = this.state === 'garage' && this.sheet ? this.sheet.at : null;
    const p = this.prefs;
    if (this.state === 'garage') {
      this.shut();
    }
    const N = make('div', 'gs is-wide gt-res gt-laps');
    const left = N.appendChild(make('div', 'gt-said'));
    left.append(make('span', 'gs-tag', this.R.name), make('h2', 'gs-title', 'Best laps'));
    const ideal = this.here ? 0 : idealOf(p.car);
    if (ideal) {
      const facts = make('div', 'gs-facts');
      for (const q of targetsFor(ideal)) {
        const d = el('div');
        d.append(el('b', '', fmt(q.t, 1)), q.name);
        facts.append(d);
      }
      left.append(make('p', 'gs-line', `To beat in the ${GT3_CARS[p.car].name}`), facts);
    }
    let bends = null;
    if (ideal && !(this.env.seat && this.env.seat())) {
      const row = el('div', 'gt-bends');
      this.bendButtons(row, null, () => close(true));
      const whole = Boolean(this.drill && this.race);
      if (whole) {
        row.prepend(press('Whole laps again', () => {
          this.oneBend = '';
          close(true);
        }, 'gt-bend is-whole'));
      }
      bends = el('div', 'gt-one');
      bends.append(make('p', 'gs-line', 'Practise one bend, over and over'), row);
    }
    const right = N.appendChild(make('div', 'gt-list'));
    this.list = el('div', 'gt-table');
    GT3_ORDER.forEach((car, i) => {
      const b = bestOf(car, p.help);
      const n = b && !this.here ? reached(b.t, idealOf(car)) : 0;
      const d = el('div', car === p.car ? 'is-me' : '');
      const u = el('u');
      u.style.background = n ? TARGETS[n - 1].colour : 'none';
      d.append(el('i', '', String(i + 1)), u, el('b', '', GT3_CARS[car].name), el('span', '', n ? TARGETS[n - 1].name : ''), el('span', '', b ? fmt(b.t) : '-'));
      this.list.append(d);
    });
    right.append(this.list);
    const shade = el('div', 'gt gt-over');
    const close = (go = false) => {
      window.removeEventListener('keydown', keys, true);
      window.removeEventListener('keyup', keys, true);
      closePadRow(N);
      shade.remove();
      this.paging = null;
      this.hands.first = true;
      if (go === true && this.linking) {
        /* (as in begin) */
        this.held = true;
      } else if (go === true) {
        this.start(true);
      }
      if (done) {
        done(go === true);
      } else if (this.state === 'garage' && !this.gone) {
        this.page(at);
      }
    };
    /* typing a name over it is the name's own business */
    const keys = (e) => {
      if (this.env.busy && this.env.busy()) {
        return;
      }
      const at2 = document.activeElement;
      if (at2 && /^(INPUT|SELECT|TEXTAREA)$/.test(at2.tagName) && e.code !== 'Escape') {
        return;
      }
      e.stopPropagation();
      if (e.code === 'Enter' && at2 && at2.tagName === 'BUTTON' && N.contains(at2)) {
        return;
      }
      if (e.type === 'keydown' && !e.repeat && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Backspace')) {
        e.preventDefault();
        close();
      }
    };
    const acts = make('div', 'gs-acts');
    acts.append(press('Back', () => close(), 'gs-go'));
    if (bends) {
      N.append(bends);
      /* and whoever is one above them on the list, once that has been read */
      if (hasGhostList(Boolean(this.env.board))) {
        this.nextUp().then(({ row }) => {
          if (row && shade.isConnected) {
            acts.append(press(`Race ${row.name}, ${fmt(row.ms / 1000)}`, () => {
              p.ghost = 3;
              this.save();
              this.oneBend = '';
              close(true);
            }, 'gt-foe'));
          }
        });
      }
    }
    N.appendChild(make('div', 'gt-acts')).append(acts);
    this.paging = { close };
    shade.append(N);
    (this.env.root || this.hud.root).append(shade);
    window.addEventListener('keydown', keys, true);
    window.addEventListener('keyup', keys, true);
    openPadRow(N, { first: acts.firstChild, back: close });
    this.online(right);
  }

  /* From the table: a race again. In a room that is the host's to start,
   * and everybody else has the road to themselves till they do. */
  again() {
    const seat = this.env.seat ? this.env.seat() : null;
    if (this.cup) {
      this.startCup();
    } else if (!seat) {
      this.start(this.race.practice);
    } else if (!seat.host || !this.env.begin()) {
      this.start(true);
    }
  }

  keepResult() {
    this.suggest();
    if (!this.here) {
      keepPlace(this.R.id, LEVELS[this.level].id, this.player.place);
    }
  }

  /* Which of the rivals to race next, off how this one went. */
  suggest() {
    const { race, player: c } = this;
    /* (the quickest of the others: whoever won it is not a mile in front of
     * themselves, and went up one at a time) */
    const w = this.result.list.find((q) => q !== c);
    const was = LEVELS.indexOf(race.level);
    if (!this.inRoom && w && c.done && race.cars.length > 3 && was >= 0) {
      /* (rivals who came round to this driver on the way are another step's by
       * the end, and it is that one the race was against) */
      const now = stepAt(was, race.settled);
      this.prefs.next = stepFor(now, (c.time + c.penalty) / c.finLap, (w.time + w.penalty) / w.finLap);
      if (this.prefs.match && !this.cup) {
        this.prefs.level = this.fits() ? this.prefs.next : now;
      }
      this.save();
    }
  }

  /* Who came where, by how much, and everybody's best lap. */
  tableOf() {
    const R = this.race;
    const c = this.player;
    const { list } = this.result;
    const T = el('div', 'gt-table');
    const lead = list[0].time + list[0].penalty;
    /* whoever did fewer laps than the winner is that many behind, whatever
     * the clock said when they came home */
    const said = (q, i) => {
      if (!q.done && !(q.est && !this.table)) {
        return q.on && !q.late ? `Lap ${Math.max(1, q.lap)}` : 'Out';
      }
      const down = list[0].finLap - q.finLap;
      return down > 0 ? `+${down} lap${down === 1 ? '' : 's'}` : (i ? signed(q.time + q.penalty - lead, 1) : fmt(q.time + q.penalty, 1));
    };
    const fast = R.fastest && R.fastest.car;
    list.forEach((q, i) => {
      const d = el('div', `${q === c ? 'is-me' : ''}${q === fast ? ' is-fast' : ''}`);
      const u = el('u');
      u.style.background = colourOf(this.colour(q));
      d.append(el('i', '', String(i + 1)), u, el('b', '', `${q.name}${q.penalty ? `  +${q.penalty} s` : ''}`),
        el('span', '', said(q, i)), el('span', '', q.best < 1e6 ? fmt(q.best) : ''));
      T.append(d);
    });
    /* and how it went, lap by lap: the time, and the place over the line. The
     * table had one lap of it, the best */
    const all = this.ran;
    const most = Math.min(...all.filter((q) => q.ok).map((q) => q.t));
    if (all.length > 1 && all.length <= 10) {
      const p = el('p', 'gt-ran');
      p.append(make('b', '', 'Your laps'));
      all.forEach((q) => {
        const d = el('span', q.t === most ? 'is-best' : (q.ok ? '' : 'is-void'));
        d.append(fmt(q.t, 1), el('i', '', `P${q.place}`));
        p.append(d);
      });
      T.append(p);
    }
    return T;
  }

  /* The cup so far: everybody's points, and what this race was worth. */
  cupOf() {
    const T = el('div', 'gt-table');
    const by = new Map(this.race.cars.map((c) => [c.name, c]));
    cupTable(this.cup).forEach((q, i) => {
      const c = by.get(q.name);
      const d = el('div', c && c.player ? 'is-me' : '');
      const u = el('u');
      u.style.background = c ? colourOf(this.colour(c)) : 'none';
      d.append(el('i', '', String(i + 1)), u, el('b', '', q.name), el('span', '', q.got ? `+${q.got}` : ''), el('span', '', String(q.points)));
      T.append(d);
    });
    return T;
  }

  /* The room's own cup: who has the most points since this player came in. */
  tonight() {
    const seat = this.env.seat && this.env.seat();
    const { list } = this.result;
    NIGHT.run(seat ? seat.room : '', this.race, list.filter((q) => q.done).map((q) => ({ key: q.player ? 'me' : (q.bot ? q.name : `${q.id} ${q.name}`), name: q.name, me: q.player })));
    const all = NIGHT.table();
    const mine = all.findIndex((q) => q.me);
    this.night.replaceChildren(make('b', '', trf('Points after {0} races', NIGHT.races.length)));
    all.forEach((q, i) => {
      if (i < 4 || i === mine) {
        const line = el('p', q.me ? 'is-me' : '');
        line.append(el('b', '', `${i + 1}  ${q.name}`), el('i', '', String(q.points)));
        this.night.append(line);
      }
    });
    this.night.hidden = NIGHT.races.length < 2;
  }

  titleOf() {
    const { place } = this.result;
    if (this.cupOver) {
      const n = cupTable(this.cup).findIndex((q) => q.name === this.player.name) + 1;
      return n === 1 ? 'You win the cup!' : `You came ${ordinal(n)} in the cup`;
    }
    return place === 1 ? 'You win!' : `You came ${ordinal(place)}`;
  }

  /* How far, against whom and with how much help. */
  raced() {
    return [`${this.laps} lap${this.laps === 1 ? '' : 's'}`, this.inRoom ? '' : LEVELS[this.level].name, modeOf(this.prefs.help) === 'manual' ? 'Manual' : 'Assisted'].filter(Boolean);
  }

  results() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const R = this.race;
    const c = this.player;
    const { place } = this.result;
    this.shut();
    const N = make('div', 'gs is-wide gt-res');
    const left = N.appendChild(make('div', 'gt-said'));
    const raced = [this.R.name, ...this.raced()].join(', ');
    left.append(make('span', 'gs-tag', this.cup ? `Cup, race ${this.cup.at} of ${CUP_RACES}` : raced));
    const h = make('h2', 'gs-title');
    this.titled = h.appendChild(make('span', '', this.titleOf()));
    if (this.cupOver) {
      const won = cupTable(this.cup).findIndex((q) => q.name === c.name) + 1;
      if (won <= 3) {
        h.prepend(trophy(won));
        h.classList.add('has-cup');
      }
    }
    if (this.newBest) {
      h.append(make('span', 'gs-badge', this.bestWas && this.best ? trf('New best, {0}', (this.best.t - this.bestWas).toFixed(2)) : 'New best lap'));
    }
    left.append(h);
    if (this.cup) {
      left.append(make('p', 'gs-line', raced));
    }
    const facts = make('div', 'gs-facts');
    const fact = (k, v) => {
      const d = el('div');
      d.append(el('b', '', v), k);
      facts.append(d);
    };
    fact('Best lap', c.best < 1e6 ? fmt(c.best) : 'None');
    /* slower than the best there is: by how much, as the hill's results say
     * it. A new one has its badge over this instead */
    if (!this.newBest && this.best && c.best < 1e6 && c.best > this.best.t) {
      fact('To your best', `+${(c.best - this.best.t).toFixed(2)}`);
    }
    fact('Top speed', `${Math.round(this.top * 3.6)} km/h`);
    const up = c.slot + 1 - place;
    fact(up < 0 ? 'Places lost' : 'Places made', String(Math.abs(up)));
    fact('Contacts', String(c.bumps));
    const ideal = this.here ? 0 : idealOf(this.prefs.car);
    left.append(facts);
    /* the three laps to beat, the ones there have been filled in, drawn as
     * the bikes' are (index.html) */
    if (ideal) {
      const won = this.best ? reached(this.best.t, ideal) : 0;
      const row = make('div', 'ride-medals');
      targetsFor(ideal).forEach((q, i) => {
        const m = el('span', `is-m${i}${i < won ? ' is-won' : ''}`);
        m.append(el('i'), make('b', '', q.name), fmt(q.t, 1));
        row.append(m);
      });
      left.append(row);
    }
    this.night = null;
    if (this.inRoom) {
      this.night = make('div', 'gt-find gt-night');
      this.tonight();
      left.append(this.night);
    }
    const finds = this.night && !this.night.hidden ? [] : this.finds(this.coach && this.coach.best);
    if (finds.length) {
      const box = make('div', 'gt-find');
      const alone = !this.cup && !this.inRoom;
      box.append(make('b', '', alone ? 'Time to find: pick a bend to practise it' : 'Time to find'));
      if (alone) {
        /* a press on one is off to practise it */
        this.bendButtons(box, finds, () => this.start(true));
      }
      for (const q of alone ? [] : finds) {
        const line = el('p');
        line.append(make('b', '', q.name), make('i', '', `${q.s.toFixed(1)} s`), make('span', '', q.do ? ADVICE[q.do] : ''));
        box.append(line);
      }
      left.append(box);
    }
    const right = N.appendChild(make('div', 'gt-list'));
    this.list = this.tableOf();
    right.append(this.list);
    if (this.cup) {
      this.cupTabs(right);
    }
    const seat = this.inRoom && this.env.seat ? this.env.seat() : null;
    const row = resultActs(N, {
      go: [this.cup ? (this.cupOver ? 'Another cup' : 'Next race') : !seat ? (this.matched() ? (this.prefs.level > this.level ? 'Race quicker rivals' : 'Race slower rivals') : 'Race again') : (seat.host ? 'Race again, everybody' : 'Practice till the next one'), () => this.again()],
      next: this.nearer(),
      setUp: () => this.garage(),
      film: () => this.showFilm(),
      extra: this.cup && !this.cupOver ? ['End the cup', () => this.endCup(row.foot)]
        : (seat || !this.canChangeTrack() ? null : ['Change track', () => this.changeTrack()]),
      quad: this.env.onFilm ? [this.here ? 'Fly the quad' : 'Film it', () => this.env.onFilm()] : null,
    });
    row.foot.classList.add('gt-acts');
    this.acts = row;
    if (this.reel && this.env.canvas) {
      const more = row.foot.querySelector('.gs-more');
      more.insertBefore(this.pageButton(), more.lastChild);
    }
    N.append(row.foot);
    H.race.hidden = true;
    H.hurry(0);
    H.showPage(N);
    this.panel = N;
    /* a paddle still held from the last corner is not a press on this page */
    this.wheelWas = null;
    row.open();
    if (!this.cup) {
      this.online(right);
    }
    clearTimeout(this.toMine);
    this.toMine = setTimeout(() => this.mine(N, row.foot), 1500);
  }

  /* On a phone the end of the table is behind the buttons, and whoever came
   * home eleventh was not in it: once the title has been read, the page goes
   * down as far as their own line, unless they have moved it themselves. */
  mine(page, foot) {
    const line = page.isConnected && page.scrollTop < 1 ? [...page.querySelectorAll('.gt-table .is-me')].find((e) => e.offsetParent) : null;
    /* (what posts the lap stands over the buttons) */
    const over = [foot, page.querySelector('.ride-b-foot')].filter((e) => e && e.offsetParent).map((e) => e.getBoundingClientRect().top);
    const under = line ? line.getBoundingClientRect().bottom + 8 - Math.min(...over) : 0;
    if (under > 0) {
      page.scrollTo({ top: under, behavior: stillPlease() ? 'auto' : 'smooth' });
    }
  }

  /* The race and the cup, one at a time, as the board's lists are. */
  cupTabs(right) {
    const cup = this.cupOf();
    const race = this.list;
    const tabs = el('div', 'ride-b-tabs');
    const show = (on) => {
      race.hidden = on === 1;
      cup.hidden = on === 0;
      [...tabs.children].forEach((b, i) => b.classList.toggle('is-on', i === on));
    };
    tabs.append(press('Race', () => show(0)), press('Cup', () => show(1)));
    right.prepend(tabs);
    right.append(cup, roundsOf(this.cup));
    if (this.cupOver && this.shelf) {
      /* and all there have ever been, on a shelf of their own */
      const shelf = el('div', 'gt-shelf');
      this.shelf.forEach((n, i) => {
        if (n) {
          const d = el('div');
          d.append(trophy(i + 1, 200), n > 1 ? el('b', '', `\u00d7${n}`) : '');
          shelf.append(d);
        }
      });
      right.append(shelf);
    }
    show(this.cupOver ? 1 : 0);
  }

  /* A cup is five races, and its button stands among the others, one press of
   * a pad from any of them: it goes on the second. */
  endCup(foot) {
    const b = [...foot.querySelectorAll('button')].find((q) => q.textContent === tr('End the cup') || q.dataset.sure);
    if (b && !b.dataset.sure) {
      b.dataset.sure = '1';
      b.textContent = tr('Sure? End it');
      setTimeout(() => {
        delete b.dataset.sure;
        b.textContent = tr('End the cup');
      }, 5000);
      return;
    }
    saveCup(null);
    this.garage();
  }

  /* The race as a page of manga, to keep, beside the film of it. */
  pageButton() {
    const b = press('Manga page', () => {
      if (this.paged || !this.reel) {
        return;
      }
      this.paged = true;
      const over = () => {
        const on = Boolean(this.paged);
        this.paged = null;
        if (on && this.state === 'done' && this.acts) {
          this.acts.open();
        }
      };
      import('./page.js').then((m) => {
        if (this.paged === true && this.reel) {
          this.paged = m.racePage(this, over);
        }
      }).catch((e) => {
        console.warn('gt: the page did not load', e);
        over();
      });
    });
    b.classList.add('gt-page');
    return b;
  }

  /* The film, from the results: in a room, over the rest of the race. */
  /* Not `film`: the shell takes a game with one of those for a film being
   * watched, and stops telling the room where its car is. */
  showFilm() {
    if (this.table) {
      this.finish();
    }
    this.watch();
  }

  /* A car on the time of each medal (./pacer.js), of a lap or of one bend. */
  paced(spec, bend) {
    const ideal = bend ? bend.ideal : this.coach.ideal;
    return targetsFor(ideal).map((q) => ({
      ...q, ...pacer(spec, q.share, bend ? bend.from : 0, bend ? bend.end : this.R.length, q.t, bend ? GHOST_BEND : this.ghostMs, MARK),
    }));
  }

  /* Who is beside the player in practice: { path, from, ms, tint, by }, `from`
   * on the race's clock. Their best, or the next medal's car if that is asked
   * for or there is no best yet. */
  beside() {
    const one = this.drill;
    const c = this.player;
    if (!this.race.practice || !this.prefs.ghost || !(one || c.lap > 0)) {
      return null;
    }
    const B = this.besides || (this.besides = {});
    const own = one ? one.path : this.ghost;
    const goal = this.pacers && this.goal();
    if (this.quali && this.quali.goal) {
      /* whoever's lap is there to be beaten, in their own paint's colour */
      const q = this.quali.goal;
      B.path = q.path;
      B.by = q.by;
      B.tint = q.tint;
      B.who = q.who;
      B.hue = '#fff6dc';
      B.from = c.lapStart;
      B.on = true;
      B.ms = this.ghostMs;
      return B;
    }
    const r = this.prefs.ghost === 3 && !one ? this.rival : null;
    if (r && r.path) {
      B.path = r.path;
      B.by = r.by;
      B.tint = RIVAL_GHOST;
      B.who = r.name;
      B.hue = '#ff9ec4';
      B.from = c.lapStart;
      B.on = true;
      B.ms = r.step;
      return B;
    }
    if (goal && (this.prefs.ghost === 2 || !Array.isArray(own))) {
      const p = this.pacers.find((q) => q.id === goal.id);
      B.path = p.path;
      B.by = p.by;
      B.tint = p.colour;
      B.who = tr(p.name);
      B.hue = p.colour;
      /* (in a bend it comes to where the clock starts as the player does) */
      B.from = one ? one.t0 : c.lapStart;
      B.on = !one || one.t0 >= 0;
    } else {
      B.path = own;
      B.by = this.best && this.best.by;
      B.tint = OWN_GHOST;
      B.who = tr('Your best');
      B.hue = '#7ff5c4';
      B.from = one ? one.began : c.lapStart;
      B.on = Array.isArray(own) && own.length >= (one ? 12 : 240);
    }
    B.ms = one ? GHOST_BEND : this.ghostMs;
    return B;
  }

  /* One bend, over and over (./drill.js): the car before it again. */
  fromTop() {
    const c = this.player;
    this.drill.put(this.race, c);
    this.knocks.whole(this.me, (this.race.clock + 2.5) * 1000);
    this.lapGhost = [];
    this.marks = [];
    this.camPos = null;
    this.look.ready = false;
    this.fade();
  }

  /* A frame of black, over a car that has been put somewhere else. */
  fade() {
    if (this.hud) {
      this.hud.black.classList.add('on');
      requestAnimationFrame(() => requestAnimationFrame(() => this.hud && this.hud.black.classList.remove('on')));
    }
  }

  drilled(what) {
    const D = this.drill;
    const H = this.hud;
    if (what === 'again') {
      this.fromTop();
    } else if (what === 'lost' && H) {
      H.tell('Another go', 1400);
    } else if (what === 'done') {
      const { bend, time, best } = D;
      const better = D.ok && (!best || time < best);
      const n = better ? reached(time, bend.ideal) : 0;
      if (better) {
        const key = BENDS_KEY + listOf(this.prefs.car, this.prefs.help);
        const all = read(key, {}) || {};
        all[bend.name] = Math.round(time * 1000) / 1000;
        write(key, all);
        D.best = time;
        D.path = this.lapGhost;
      }
      const S = this.sounds.get('me');
      if (S && better) {
        S.event('bank');
      }
      if (!H) {
        return;
      }
      if (!D.ok) {
        H.tell('Off the road: that one does not count', 1500, true);
        return;
      }
      if (best) {
        H.gapTo(time - best, 2600);
      }
      if (n > (best ? reached(best, bend.ideal) : 0)) {
        H.say(`${TARGETS[n - 1].name}!`, 1400, 'good');
      } else if (better && best) {
        H.say('New best!', 1200, 'good');
      }
      H.tell(`${bend.name}: ${fmt(time)}`, 1500);
    }
  }

  /* The bends of this circuit, to be driven one at a time, as buttons for a
   * page: [{ name, s, do }] with something under each, or every one there is
   * with its medal and the best through it. */
  bendButtons(box, list, go) {
    const p = this.prefs;
    const all = read(BENDS_KEY + listOf(p.car, p.help), {}) || {};
    for (const q of list || bendsOf(GT3_CARS[p.car])) {
      const b = press('', () => {
        this.oneBend = q.name;
        go();
      }, 'gt-bend');
      const won = q.ideal && all[q.name] ? reached(all[q.name], q.ideal) : 0;
      const dot = el('u');
      dot.style.background = won ? TARGETS[won - 1].colour : 'none';
      b.append(...(list ? [] : [dot]), make('b', '', q.name), el('i', '', list ? `${q.s.toFixed(1)} s` : (all[q.name] ? fmt(all[q.name]) : '')), ...(list && q.do ? [make('span', '', ADVICE[q.do])] : []));
      box.append(b);
    }
    return box;
  }

  /* R: back on the track, where it was left; and in practice the run up to the
   * line again, for a lap that starts there. */
  rescue(byItself = false) {
    const R = this.race;
    if (!R || this.state !== 'race' || !this.driving || R.phase !== 'race') {
      return;
    }
    const c = this.player;
    if (this.drill) {
      this.fromTop();
      return;
    }
    if (R.practice && this.here) {
      /* somewhere on a map with no edge to it: on the lap again, at the
       * place it was left */
      R.bringBack(c);
      c.lapOk = false;
    } else if (R.practice) {
      /* (it used to go on with the lap it had left, clock and all, from short
       * of the line: a lap of six seconds) */
      R.outLap(c);
      this.knocks.whole(this.me, (R.clock + 2.5) * 1000);
      this.lapGhost = [];
      this.marks = [];
      this.gi = 0;
    } else {
      if (this.t - (this.rescued || -9) < 2.5) {
        return;
      }
      this.rescued = this.t;
      R.bringBack(c);
      c.model.reset({
        x: c.x, z: c.z, hx: this.R.hx[c.at.i], hz: this.R.hz[c.at.i], speed: 8,
      });
    }
    this.camPos = null;
    this.look.ready = false;
    if (this.lesson && !byItself) {
      this.lesson.did('again');
    }
    this.fade();
    if (this.hud) {
      /* it is one frame of black and a car that has moved a little: said */
      this.hud.tell('Back on the track', 1600);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Where the cars are drawn                                          */
  /* ---------------------------------------------------------------- */

  /* The front wheels of the player's car as they are drawn, and with them the
   * wheel in the cockpit, the hands on it and the film: the car's own, and in
   * a crash no faster than a driver's arms (src/car/wheelhands.js). The car
   * itself is not asked to wait for it, and a wheel that somebody is really
   * holding is where they hold it. */
  armsOf(c, now) {
    const m = c.model;
    const A = this.arms || (this.arms = new Arms());
    const dt = Math.min(0.1, (now - (this.armsT || 0)) / 1000);
    this.armsT = now;
    const wild = typeof this.hands.input.rim === 'number' ? 0 : wildOf(c, this.race.clock);
    const rack = m.rack();
    return A.turn(m.steerAt * rack, dt, wild) / rack;
  }

  /* Drawn where they are by now and not at the last whole step. */
  pose(ahead) {
    const R = this.race;
    const now = performance.now();
    for (const c of R.cars) {
      const b = this.cars.bikes[c.k];
      if (!b || !c.model) {
        continue;
      }
      const m = c.model;
      poseOf(m, c.player && !c.bot ? this.hands.input : (c.bot && c.bot.input), b.pose);
      if (c === this.player && !c.bot) {
        b.pose[P.steer] = this.armsOf(c, now);
      }
      b.pose[P.x] += m.vx * ahead;
      b.pose[P.z] += m.vz * ahead;
      if (m.tumble && m.tumble.on) {
        b.pose[P.y] += m.vHeave * ahead;
        b.pose[P.pitch] += m.vPitch * ahead;
        b.pose[P.roll] += m.vRoll * ahead;
      }
      const W = m.wheels;
      b.pose[P.smokeL] = smoking(W[2]);
      b.pose[P.smokeR] = smoking(W[3]);
      b.pose[P.smokeF] = Math.max(smoking(W[0]), smoking(W[1]));
      if (R.phase === 'grid' && !R.rolls) {
        b.pose[P.brake] = 1;
      }
      b.name = c.name;
      this.cars.show(b);
      if (c.free > 0) {
        /* put back, and nobody's to run into yet */
        b.hid = !blink(now);
      }
    }
    const b = this.cars.bikes[this.me];
    const p = b.pose;
    const m = this.player.model;
    const S = this.dh.self;
    S.on = true;
    S.x = p[P.x];
    S.y = p[P.y];
    S.z = p[P.z];
    S.hx = p[P.hx];
    S.hz = p[P.hz];
    S.vx = m.vx;
    S.vy = 0;
    S.vz = m.vz;
    const w = this.sent;
    w.x = S.x;
    w.y = S.y;
    w.z = S.z;
    this.e2.set(p[P.roll], Math.atan2(-p[P.hz], p[P.hx]), p[P.pitch], 'YZX');
    this.q1.setFromEuler(this.e2);
    w.qx = this.q1.x;
    w.qy = this.q1.y;
    w.qz = this.q1.z;
    w.qw = this.q1.w;
    const r = rideOf(this.prefs.car);
    w.air = Boolean(r & 0x40);
    w.down = Boolean(r & 0x80);
    /* how often it has been put back, so nobody's page smooths it there */
    w.backs = this.player.backs;
  }

  /* Null in the garage: the room is told of the quad, where it stands, and
   * not of a car on the road that nobody is in. */
  wire() {
    return this.state === 'garage' ? null : this.sent;
  }

  /* The best lap, `ghostMs` at a time: x, z and the way it faces,
   * whole centimetres. */
  keepGhost(c) {
    if (this.drill) {
      const n = this.lapGhost.length / 4;
      if (!this.drill.over && (this.race.clock - this.drill.began) * 1000 >= n * GHOST_BEND && n < 1200) {
        this.lapGhost.push(Math.round(c.x * 100), Math.round(c.z * 100), Math.round(c.hx * 1000), Math.round(c.hz * 1000));
      }
      return;
    }
    if (!(c.lap > 0) || c.done) {
      return;
    }
    const t = this.race.clock - c.lapStart;
    /* and when each hundred metres of it was gone by, for the gap to it: from
     * the line, which is not where the ring's own metres are counted from */
    const at = Math.floor((c.dist - (c.lap - 1) * this.R.length) / MARK);
    while (this.marks.length <= at && this.marks.length < 400) {
      this.marks.push(Math.round(t * 1000) / 1000);
    }
    const i = this.lapGhost.length / 4;
    if (t * 1000 >= i * this.ghostMs && i < 2600) {
      this.lapGhost.push(Math.round(c.x * 100), Math.round(c.z * 100), Math.round(c.hx * 1000), Math.round(c.hz * 1000));
    }
  }

  chaseGhost(c) {
    const B = this.beside();
    if (!B || !B.on) {
      this.cars.ghostHide();
      return;
    }
    const D = B.path;
    const t = ((this.race.clock - B.from) * 1000) / B.ms;
    const i = Math.floor(t);
    if (i < 0 || (i + 2) * 4 > D.length) {
      this.cars.ghostHide();
      return;
    }
    const u = t - i;
    const at = (k) => D[i * 4 + k] + (D[i * 4 + 4 + k] - D[i * 4 + k]) * u;
    const x = at(0) / 100;
    const z = at(1) / 100;
    /* gone where it is in the player's own car, and where it is in the lens:
     * a length behind them it was a green sheet over the bottom of the picture */
    const e = this.cam;
    const there = Math.min(1, (Math.hypot(x - c.x, z - c.z) - 4) / 3, (Math.hypot(x - e[0], z - e[2]) - 4.5) / 4);
    if (!(there > 0.05)) {
      this.cars.ghostHide();
      return;
    }
    const g = this.gp || (this.gp = [0, 0, 0, 1, 0]);
    g[0] = x;
    g[1] = this.dh.ground.floor(x, z);
    g[2] = z;
    g[3] = at(2) / 1000;
    g[4] = at(3) / 1000;
    this.cars.ghostPut(this.me, g, B.tint, there);
  }

  /* ---------------------------------------------------------------- */
  /* The lens                                                          */
  /* ---------------------------------------------------------------- */

  /* How much of the window's width the page takes, from the left: measured
   * twice a second, for its size is the player's window's and language's. */
  pageTo(dt) {
    const S = this.pageAt || (this.pageAt = { to: 0.4, in: 0 });
    S.in -= dt;
    if (S.in <= 0) {
      S.in = 0.5;
      const e = this.sheet ? this.sheet.el : (this.state === 'done' && this.titled ? this.titled.closest('.gt-res') : null);
      const w = window.innerWidth;
      const box = e ? e.getBoundingClientRect() : null;
      const right = box ? box.right / w : 0.4;
      S.to = right > 0.75 ? 0.4 : right;
      S.foot = box ? box.bottom / window.innerHeight : 1;
    }
    return S.to;
  }

  showroom(dt) {
    if (this.peek) {
      this.peekSeat(dt);
      return;
    }
    /* its seat is drawn and built here, once a car has been looked at for a
     * moment, and not when Race is pressed. The first car's at once: some
     * press Race as soon as there is one. */
    if (this.cockpitOf !== this.seatFor || !this.cockpit) {
      this.eyed = this.eyedAt === this.seatFor ? this.eyed + dt : 0;
      this.eyedAt = this.seatFor;
      if (this.eyed > 0.7 || !this.cockpit) {
        this.seated();
        this.link();
      }
    } else {
      this.make();
    }
    const p = this.cars.bikes[this.me].pose;
    const a = STAND.look + Math.sin(this.spinAt * 0.16) * 0.55;
    const fx = p[P.hx];
    const fz = p[P.hz];
    const c = Math.cos(a);
    const s = -Math.sin(a);
    const dx = fx * c - fz * s;
    const dz = fz * c + fx * s;
    const cam = this.cam;
    /* as far off as shows the whole of it beside the page: with the page over
     * its nose half of what is being chosen was not to be seen */
    const page = this.pageTo(dt);
    /* The paint shop on a phone held upright lay over the whole of what was
     * being painted: there the lens goes back until all of the car is in, and
     * the view is tipped so that it stands in the room under the page. */
    const under = this.shop && window.innerWidth < window.innerHeight && this.pageAt.foot < 0.82;
    /* (a tenth less than the page's foot: what is looked at is over the car) */
    this.tip = under ? Math.atan((this.pageAt.foot - 0.1) * Math.tan((38 * Math.PI) / 360)) : 0;
    const r = under ? 15 : clamp(4.55 / (1.84 * (1 - page) * Math.tan(0.3316) * (window.innerWidth / window.innerHeight)), 7.3, 11);
    cam[0] = p[P.x] + dx * r;
    cam[1] = p[P.y] + 1.35 + 0.25 * Math.sin(this.spinAt * 0.11);
    cam[2] = p[P.z] + dz * r;
    cam[3] = p[P.x];
    /* (lower in a window that is nearly square, or half full of the page, where the
     * plan of the track would lie over the half of it; and in a very wide one,
     * where the car stands large and its wing was under the plan) */
    const wide = window.innerWidth / window.innerHeight;
    cam[4] = p[P.y] + (page > 0.5 ? 1.3 : (wide > 1.72 && wide < 2.05 ? 0.62 : 1.14));
    cam[5] = p[P.z];
    this.useQuat = false;
    this.shift = Math.max(0.4, page);
    this.fov = 38;
    this.fx.frame(null, null, dt);
    if (this.dh.hours) {
      /* after dark, a lamp on a stand beside the lens */
      this.dh.hours.stand(cam[0] - dz * 3.2, cam[1] + 1.3, cam[2] + dx * 3.2, cam[3], cam[4], cam[5]);
    }
  }

  /*
   * WHAT A RACE NEEDS MADE, made while its car is being looked at, one thing a
   * frame: this car's finer picture, what a knock will bend on each car, the
   * engines of all of them and the tyres, and then every picture and program
   * sent. Pressing Race did the lot at once, a quarter of a second of it.
   * Whoever presses it sooner has what is left made there, as before.
   */
  make() {
    if (this.madeFor !== this.cockpit) {
      this.madeFor = this.cockpit;
      this.warmed = null;
      this.toMake = [
        () => this.finer(),
        ...this.cars.bikes.map((b, k) => () => this.knocks.brace([k])),
        () => this.engines(),
        () => {
          if (this.dh.warm) {
            this.cars.ghostMake(this.me);
            this.dh.warm(this.cars.bikes[this.me].car.root);
          }
          this.warmed = this.cockpit;
          this.unseat();
        },
      ];
    }
    /* (one that says true has more of it to do) */
    if (!this.toMake.length) {
      rehearse(3);
    } else if (!this.toMake[0]()) {
      this.toMake.shift();
    }
  }

  finer() {
    this.painted();
    this.cars.hero(this.me, this.dh.quality === 'low' ? 1024 : 2048);
  }

  engines() {
    const A = this.env.audio;
    if (!A || !A.ctx) {
      return false;
    }
    const mine = GT3_VOICE[GT3_CARS[this.prefs.car].engine];
    return ready(A.ctx, mine, true) || Object.values(GT3_VOICE).some((v) => ready(A.ctx, v));
  }

  toggleCam() {
    const live = this.live();
    let mode = this.prefs.cam;
    if (this.lesson) {
      this.lesson.did('view');
    }
    if (this.camMode === 'friend') {
      const i = live.findIndex((f) => f.id === this.friend) + 1;
      if (i < live.length) {
        this.friend = live[i].id;
        this.say(`${live[i].name}'s camera`);
        return;
      }
      this.camMode = '';
      mode = CAMS[0];
    } else {
      const i = CAMS.indexOf(mode) + 1;
      if (i >= CAMS.length && live.length) {
        this.camMode = 'friend';
        this.friend = live[0].id;
        this.say(`${live[0].name}'s camera`);
        return;
      }
      mode = CAMS[i % CAMS.length];
    }
    this.prefs.cam = mode;
    this.save();
    this.camPos = null;
    this.look.ready = false;
    this.say(CAM_NAMES[mode]);
    if ((mode === 'bonnet' || mode === 'cockpit') && !this.fovSaid && this.hud && ['keys', 'mouse'].includes(this.hands.who) && !this.hasTouch) {
      this.fovSaid = true;
      this.hud.tell('Minus and equals: field of view. Square brackets: height', 2800);
    }
  }

  say(text) {
    if (this.hud) {
      this.hud.tell(text, 1100);
    }
  }

  /* A car that is over points every way there is, and a lens that went by that
   * would be thrown about with it: it goes by the way the car pointed when it
   * went, and by where its middle is. (The eye in the car goes with the car.) */
  steady(p) {
    const H = this.held || (this.held = { p: new Float32Array(POSE), x: 1, z: 0 });
    if (!isOver(p)) {
      H.x = p[P.hx];
      H.z = p[P.hz];
      return p;
    }
    const o = H.p;
    o.set(p);
    o[P.y] += MIDDLE * (Math.cos(p[P.pitch]) * Math.cos(p[P.roll]) - 1);
    o[P.hx] = H.x;
    o[P.hz] = H.z;
    o[P.pitch] = 0;
    o[P.roll] = 0;
    return o;
  }

  lens(dt, paused) {
    const c = this.player;
    const m = c.model;
    const b = this.cars.bikes[this.me];
    const p = this.steady(b.pose);
    b.car.sat = false;
    this.shift = 0;
    if (this.peek) {
      this.peekSeat(0.016);
      return;
    }
    if (this.camMode === 'friend') {
      const f = this.filmers.get(this.friend);
      if (f && performance.now() - f.at < FILMER_GONE_MS) {
        this.inside(false);
        this.through(f.x, f.y, f.z, f.q, f.bot, p[0], p[1] + 0.6, p[2]);
        return;
      }
      this.camMode = '';
      this.look.ready = false;
    }
    const mode = this.prefs.cam;
    const shown = this.shown(dt, paused, mode, m, p);
    if (this.hud) {
      this.hud.watched(shown);
    }
    if (shown) {
      return;
    }
    const inside = mode === 'cockpit' && !this.hands.back;
    this.inside(inside);
    if (this.hands.back) {
      this.useQuat = false;
      const cam = this.cam;
      cam[0] = p[0] + p[3] * 0.2;
      cam[1] = p[1] + 1.55;
      cam[2] = p[2] + p[4] * 0.2;
      cam[3] = p[0] - p[3] * 20;
      cam[4] = p[1] + 0.7;
      cam[5] = p[2] - p[4] * 20;
      this.fov = 66;
      this.camPos = null;
      this.look.ready = false;
      return;
    }
    if (inside || mode === 'bonnet') {
      b.car.sat = true;
      this.seat(dt, paused, inside, m, b.pose, b);
    } else {
      this.chase(dt, paused, mode === 'far', m, p);
    }
  }

  /*
   * THE TWO SHOTS NOBODY IS DRIVING IN: the car from the front, low, with the
   * grid behind it, for the first of the lights; and, once the flag is out,
   * round from behind it to the front, by the side with the most road. Both
   * are while the car is not theirs to drive, so neither is ever between a
   * hand and the road, and neither for whoever asked for less movement.
   */
  shown(dt, paused, mode, m, p) {
    const c = this.player;
    const { cam } = this;
    if (this.opening && (this.race.phase !== 'grid' || this.t > OPENING)) {
      this.opening = false;
      this.look.ready = false;
    }
    if (this.opening) {
      const u = this.t / OPENING;
      const side = c.d < 0 ? -1 : 1;
      const on = 6 - u * 1.1;
      const out = side * (2.5 - u * 0.35);
      this.inside(false);
      this.useQuat = false;
      cam[0] = p[0] + p[3] * on - p[4] * out;
      cam[1] = p[1] + 0.5 + u * 0.35;
      cam[2] = p[2] + p[4] * on + p[3] * out;
      cam[3] = p[0] - p[3] * 0.9;
      cam[4] = p[1] + 0.72;
      cam[5] = p[2] - p[4] * 0.9;
      this.fov = 47 - u * 3;
      return true;
    }
    const after = this.flagAt ? this.t - this.flagAt - ROUND : 0;
    if (after <= 0 || stillPlease()) {
      return false;
    }
    if (!this.roundBy) {
      this.roundBy = this.clearSide() || (c.d < 0 ? -1 : 1);
      this.overs = 0;
      this.look.ready = this.look.ready && (mode === 'chase' || mode === 'far');
    }
    this.inside(false);
    this.chase(dt, paused, mode === 'far', m, p);
    let u = Math.min(1, after / 3.4);
    u = u * u * (3 - 2 * u);
    const a = this.roundBy * 2.55 * u;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const x = cam[0] - p[0];
    const z = cam[2] - p[2];
    const k = 1 + (6.2 / Math.max(1, Math.hypot(x, z)) - 1) * u;
    cam[0] = p[0] + (x * cos - z * sin) * k;
    cam[1] += (p[1] + 1.05 - cam[1]) * u;
    cam[2] = p[2] + (z * cos + x * sin) * k;
    /* it is looking at the car before it is beside it */
    const at = Math.min(1, u * 2.6);
    cam[3] += (p[0] - cam[3]) * at;
    cam[4] += (p[1] + 0.7 - cam[4]) * at + (this.rockets ? 1.15 * u : 0);
    cam[5] += (p[2] - cam[5]) * at;
    this.overs += (this.inWay(cam, p) * u ** 0.25 - this.overs) * Math.min(1, dt * 7);
    cam[1] = Math.max(cam[1], cam[1] + (p[1] + 3.1 - cam[1]) * this.overs);
    this.lift(cam);
    this.fov += (46 - this.fov) * u;
    return true;
  }

  /* After a close finish there is somebody beside the car, and the way round
   * it went in at their door and out of their nose. Round by the side with
   * nobody on it, if there is the road for that before the wall: 1 by the
   * left, -1 by the right, or nought if that is both of them or neither. */
  clearSide() {
    const c = this.player;
    const { edge } = this.R;
    const { i } = c.at;
    const near = edge ? [edge[0][i] + c.d < 8, edge[1][i] - c.d < 8] : [false, false];
    const walls = near.slice();
    for (const q of this.race.cars) {
      const on = (q.x - c.x) * c.hx + (q.z - c.z) * c.hz;
      const out = (q.z - c.z) * c.hx - (q.x - c.x) * c.hz;
      if (q !== c && q.on !== false && Math.abs(on) < 11 && Math.abs(out) > 1 && Math.abs(out) < 8) {
        near[out > 0 ? 1 : 0] = true;
      }
    }
    if (near[0] === near[1]) {
      return walls[0] === walls[1] ? 0 : (walls[1] ? 1 : -1);
    }
    return near[1] ? 1 : -1;
  }

  /* And whoever comes between the lens and the car all the same is looked
   * over: how much they are in the way of it, 0 to 1. */
  inWay(cam, p) {
    const lx = p[0] - cam[0];
    const lz = p[2] - cam[2];
    const l = lx * lx + lz * lz || 1;
    let most = 0;
    for (const q of this.race.cars) {
      if (q !== this.player && q.on !== false) {
        const b = this.cars.bikes[q.k].pose;
        const u = clamp(((b[P.x] - cam[0]) * lx + (b[P.z] - cam[2]) * lz) / l, 0, 1);
        const d = Math.hypot(b[P.x] - cam[0] - lx * u, b[P.z] - cam[2] - lz * u);
        most = Math.max(most, clamp((5.4 - d) / 2.2, 0, 1) * clamp((1 - u) * 4, 0, 1));
      }
    }
    return most;
  }

  /* The seat of the car being driven, out of sight until it is looked from. */
  seated() {
    if (this.cockpit && this.cockpitOf !== this.seatFor) {
      this.cockpit.show(false);
      this.olds.push(this.cockpit);
      this.cockpit = null;
    }
    if (!this.cockpit) {
      this.cockpit = new Cockpit(this.cars.bikes[this.me].car, landOf(this.dh.hours && this.dh.hours.sky));
      this.cockpitOf = this.seatFor;
      this.cockpitHour = this.dh.hours && this.dh.hours.hour;
    }
  }

  /* The hour has been turned with the seat made: its mirrors look back at the
   * new one. In the garage, where the light is changed. */
  behind() {
    const h = this.dh.hours;
    if (this.cockpit && this.cockpitHour !== h.hour) {
      this.cockpitHour = h.hour;
      lookAgain(this.cockpit.art, landOf(h.sky));
    }
  }

  /* Another car's seat, let go only when this one's has asked for the same
   * programs: with nobody left to use them they were made all over again. */
  unseat() {
    for (const c of this.olds) {
      c.dispose();
    }
    this.olds.length = 0;
  }

  /* What draws the seat, asked for the moment there is one and before the
   * rest of make(): the card makes it beside the garage, all of it at once,
   * and a race begun first stood still for a sixth of a second. Never waited
   * for longer than a moment, whatever the card has to say. */
  link() {
    if (!this.dh.link) {
      return;
    }
    const mine = {};
    const done = () => {
      if (this.linking !== mine) {
        return;
      }
      this.linking = null;
      const { held } = this;
      this.held = null;
      if (held !== null && this.state === 'garage') {
        this.drive(held);
      }
    };
    this.linking = mine;
    setTimeout(done, 700);
    this.dh.link().then(done, done);
    this.unseat();
  }

  inside(on) {
    if (on) {
      this.seated();
    }
    if (this.cockpit) {
      this.cockpit.show(on);
      if (on) {
        dress(this.cockpit);
      }
    }
    /* its own screen says the gear and the speed, till the wheel is turned over
     * it: on the glass they are small, and off the car's own name */
    if (this.hud) {
      this.hud.seated(Boolean(on && this.cockpit.screen.visible));
    }
  }

  /*
   * THE CHASE: behind the way the car is going more than the way it points,
   * so a slide is seen from outside it; further back as it accelerates and
   * nearer as it brakes, wider and lower with speed. It is hung on the car
   * and not after it: what lags is the angle, never the distance, so the car
   * is as sharp on the screen at two hundred and forty as it is on the grid.
   */
  chase(dt, paused, far, m, p) {
    const cam = this.cam;
    const L = this.look;
    this.useQuat = false;
    const v = m.speed;
    let yaw = Math.atan2(p[4], p[3]);
    if (v > 4 && m.u > 0) {
      yaw += clamp(m.slip, -0.5, 0.5) * -0.42;
    }
    if (!L.ready) {
      L.yaw = yaw;
      L.pull = 0;
      L.up = p[1];
      L.near = -1;
      L.over = this.crest(5.35, 1.95);
      L.ready = true;
    }
    let d = yaw - L.yaw;
    d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
    const near = (k) => (paused ? 0 : 1 - Math.exp(-dt * k));
    L.yaw += d * near(6.5 + v * 0.07);
    L.pull += (clamp((L.fore || 0) * 0.4, -0.72, 0.5) - L.pull) * near(3.4);
    L.up += (p[1] - L.up) * near(14);
    /* whoever is on your tail, or behind you on the grid, is where the lens
     * would be, and the foot of the picture is their bonnet: it comes in over
     * your own car, and up, as far as it takes */
    const hung = (far ? 7.6 : 5.35) + L.pull;
    let room = hung;
    for (const b of this.cars.bikes) {
      if (b.on && b.k !== this.me) {
        const x = b.x - p[0];
        const z = b.z - p[2];
        const tail = -(x * p[3] + z * p[4]);
        if (tail > 2 && tail < hung + 2.6 && Math.abs(z * p[3] - x * p[4]) < 1.7) {
          room = Math.min(room, Math.max(4, tail - 2.7));
        }
      }
    }
    L.near = L.near < 0 ? hung - room : L.near + (hung - room - L.near) * near(5);
    const back = hung - L.near;
    const high = (far ? 2.55 : 1.82) + Math.min(0.42, L.near * 0.32);
    L.over += (this.crest(back, high + 0.13) - L.over) * near(2.6);
    const hx = Math.cos(L.yaw);
    const hz = Math.sin(L.yaw);
    const fast = clamp((v - 12) / 58, 0, 1);
    const t = (L.t += paused ? 0 : dt);
    const q = (this.shake || 0) * 0.02 + fast * fast * 0.006 + (this.loose || 0) * 0.02 * clamp(v / 20, 0, 1);
    const jx = q * Math.sin(t * 61);
    const jy = q * Math.sin(t * 73 + 1);
    cam[0] = p[0] - hx * back + jx * hz;
    cam[1] = L.up + high + L.over - fast * 0.16 - L.pull * 0.22 + jy;
    cam[2] = p[2] - hz * back + jx * hx;
    if (this.here) {
      this.closeIn(p, cam);
    }
    this.lift(cam);
    cam[3] = p[0] + hx * 6;
    /* (come in because of a car on one's tail, it looks down and wider, or all
     * there is of one's own car is its roof) */
    cam[4] = L.up + (far ? 1.05 : 0.98) - L.near * 0.5 - L.over * 0.12 + jy * 0.5;
    cam[5] = p[2] + hz * 6;
    this.fov = (far ? 52 : 57) + 15 * fast + L.near * 3;
  }

  /* How far up the lens has to go for the road ahead to be seen over one's
   * own car: none on the level, and most of a metre and a half as the road
   * falls away over a crest, which is where the wing hid the whole bend. */
  crest(back, high) {
    const R = this.R;
    if (!R.y || !this.player || this.here) {
      return 0;
    }
    const at = (s) => R.y[Math.floor((((s % R.length) + R.length) % R.length) / R.step) % R.n];
    const s = this.player.s;
    const y = at(s);
    let up = 0;
    for (let d = 14; d < 50; d += 12) {
      const k = back / (back + d);
      up = Math.max(up, (1.42 - (at(s + d) - y) * k) / (1 - k) - high);
    }
    return Math.min(up, 1.5);
  }

  /* The lens over the ground, and over a wall. */
  lift(cam) {
    let floor = this.dh.ground.floor(cam[0], cam[2]) + 0.7;
    const W = this.behind || (this.behind = { d: 0, top: 0 });
    if (this.rail && this.rail(cam[0], cam[2], W) && W.d < 0.4) {
      /* its tail to a wall, as a crash leaves it: over the wall, not from
       * behind it */
      floor = Math.max(floor, W.top + 1.5 * clamp((0.4 - W.d) / 2.5, 0, 1));
    }
    cam[1] = Math.max(cam[1], floor);
  }

  /* On a map somebody made there is a house where the run off would be: the
   * lens comes in over the car as far as it takes to see it. */
  closeIn(p, cam) {
    const a = this.roofAt || (this.roofAt = [0, 0, 0]);
    a[0] = p[0];
    a[1] = p[1] + 1.35;
    a[2] = p[2];
    if (!this.dh.clear(a, a)) {
      /* a slanting rail is kept as an upright box, far fatter than it is: from
       * inside one nothing is clear, and that says nothing */
      return;
    }
    const x = cam[0] - a[0];
    const y = cam[1] - a[1];
    const z = cam[2] - a[2];
    let u = 1;
    while (u > 0.3 && !this.dh.clear(a, cam)) {
      u -= 0.12;
      cam[0] = a[0] + x * u;
      cam[1] = a[1] + y * u + (1 - u) * 0.7;
      cam[2] = a[2] + z * u;
    }
    if (u < 0.7 && isOver(this.cars.bikes[this.me].pose)) {
      /* a car on its side stands taller than its roof, and its nose comes
       * round to here: over it, if there is no ceiling */
      const low = cam[1];
      cam[1] += (1 - u) * 2;
      if (!this.dh.clear(a, cam)) {
        cam[1] = low;
      }
    }
  }

  /* From the seat, or from the bonnet: the eye goes where the car goes, and
   * only the head on its neck is late: down as it brakes, over in a corner,
   * and looking a little into where it is being steered. */
  seat(dt, paused, inside, m, p, b) {
    const L = this.look;
    const near = (k) => (paused ? 0 : 1 - Math.exp(-dt * k));
    if (!L.ready) {
      L.into = 0;
      L.ready = true;
      this.neck.rest();
    }
    const v = m.speed;
    const N = this.neck;
    if (!paused && m.world) {
      N.go(dt, m.vx, m.vHeave, m.vz, m.hx, m.hz);
    }
    /* a fixed view is a screen on a desk: it moves as the car does */
    const S = seatView();
    const { fov } = S;
    /* a fixed field of view is a screen on a desk, and the head is bolted to it */
    const neck = fov ? 0 : S.head;
    const into = neck * clamp(m.steerAt * 1.1 + m.yawRate * 0.13, -0.3, 0.3) * clamp(v / 12, 0, 1);
    L.into += (into - L.into) * near(5);
    L.t += paused ? 0 : dt;
    const t = L.t;
    /* (what a hit does to the head is the neck's; this is the seat's buzz) */
    const rough = Math.min(this.shake || 0, 0.32);
    const q = rough * 0.006 + clamp(v / 70, 0, 1) * 0.0016 + (this.loose || 0) * 0.006;
    const car = b.car;
    if (inside) {
      eyeAt(this.v1, this.cockpit.eye);
      this.v1.x += neck * N.x;
      this.v1.y += neck * (N.y - Math.abs(N.x) * 0.2) + q * Math.sin(t * 67);
      this.v1.z += neck * N.z;
    } else {
      this.v1.set(car.body.axleF - 0.2, 1.06, 0);
      this.v1.x += S.near;
      this.v1.y += S.height;
      this.v1.y += q * 0.6 * Math.sin(t * 67);
    }
    car.root.updateMatrixWorld(true);
    this.v1.applyMatrix4(car.lean.matrixWorld);
    this.cam[0] = this.v1.x;
    this.cam[1] = this.v1.y;
    this.cam[2] = this.v1.z;
    const yaw = Math.atan2(-p[4], p[3]);
    /* the horizon is half the driver's own neck's to keep */
    this.e.set(p[5] * (1 - 0.3 * neck) - neck * N.x * 0.55 - (inside ? 0.055 : 0.05) + (S.tilt * Math.PI) / 180 + q * Math.sin(t * 53), yaw - L.into - Math.PI / 2, -p[6] * (1 - 0.45 * neck) - neck * N.z * 0.75);
    this.quat.setFromEuler(this.e);
    if (isOver(p)) {
      /* over with it, strapped in */
      this.e.set(-0.05 + (S.tilt * Math.PI) / 180, -Math.PI / 2, 0);
      this.quat.setFromEuler(this.e).premultiply(standOf(p, this.q1));
    }
    this.useQuat = true;
    this.cam[3] = this.cam[0] + p[3] * 10;
    this.cam[4] = this.cam[1];
    this.cam[5] = this.cam[2] + p[4] * 10;
    this.fov = fov || (inside ? 62 : 66) + 9 * clamp((v - 14) / 56, 0, 1);
    if (inside) {
      const c = this.race ? this.player : null;
      const D = this.dial || (this.dial = {});
      D.revs = m.rpm / m.spec.redline;
      D.gear = m.gear;
      D.goes = m.shiftT > 0 ? m.shiftTo : m.gear;
      D.dt = paused ? 0 : dt;
      D.kick = paused ? 0 : (rough + (this.loose || 0) * 0.5) * 0.05 * Math.sin(t * 47) * clamp(v / 12, 0, 1);
      D.v = v;
      D.place = !c || this.race.practice ? '' : `P${c.place}`;
      D.lap = !c || this.race.practice ? '' : `${clamp(c.lap, 1, this.laps)}/${this.laps}`;
      D.said = '';
      D.set = this.dashSet;
      this.cockpit.set(m.world ? p[P.steer] : m.steerAt, D, performance.now());
      this.cockpit.behind(b, this.cars.bikes);
    }
  }

  through(x, y, z, q, bot, tx, ty, tz) {
    const cam = this.cam;
    cam[0] = x;
    cam[1] = y;
    cam[2] = z;
    cam[3] = tx;
    cam[4] = ty;
    cam[5] = tz;
    this.useQuat = true;
    this.fov = 78;
    this.quat.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(q);
    this.v1.set(x, y, z);
    this.v2.set(tx, ty, tz);
    this.m1.lookAt(this.v1, this.v2, UP);
    this.q2.setFromRotationMatrix(this.m1);
    const off = this.quat.angleTo(this.q2);
    this.quat.slerp(this.q2, bot ? 1 : (off < 1.25 ? 0.6 : 0));
  }

  aim(camera) {
    if (this.useQuat) {
      camera.quaternion.copy(this.quat);
    }
    /* a page is on the left: what it is about goes to the right of it */
    through(camera, this.peek);
    if (!this.peek && (this.state === 'garage' || this.table || (this.reel && !this.screen && !this.paged)) && camera.aspect > 1.2) {
      camera.rotateY(Math.atan(Math.tan((this.fov * Math.PI) / 360) * camera.aspect * (this.shift || 0.36)));
    }
    if (!this.peek && this.state === 'garage' && this.tip) {
      camera.rotateX(this.tip);
    }
    if (Math.abs(camera.fov - this.fov) > 0.02) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }

  /* ---------------------------------------------------------------- */
  /* Friends filming                                                   */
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

  /* What the nearest friend's lens has of the car now, or null. */
  shotOf(c) {
    let best = null;
    let most = Infinity;
    for (const f of this.live()) {
      const dx = c.x - f.x;
      const dy = c.y + 0.6 - f.y;
      const dz = c.z - f.z;
      const m = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (m > FILM_FAR || m < 1.5) {
        continue;
      }
      this.v1.set(0, 0, -1).applyQuaternion(this.q1.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(f.q));
      if ((this.v1.x * dx + this.v1.y * dy + this.v1.z * dz) / m < FILM_COS) {
        continue;
      }
      const w = m + (f.bot ? 1000 : 0);
      if (w < most) {
        most = w;
        best = f;
      }
    }
    return best ? {
      id: best.id, name: best.name, bot: best.bot, x: best.x, y: best.y, z: best.z, q: [best.q.x, best.q.y, best.q.z, best.q.w],
    } : null;
  }

  /* ---------------------------------------------------------------- */
  /* The film                                                          */
  /* ---------------------------------------------------------------- */

  /*
   * WHO TO RACE NEXT. The race has said which step of rival is a match for
   * this driver (stepFor), and it was said on a row that is folded away on
   * the page before a race, where nobody who had just won would look. So there
   * is a button for it on the results, when there is another that is nearer.
   * "Race again" is the same rivals, for whoever wants those.
   */
  nearer() {
    const { next, match, level } = this.prefs;
    if (this.matched()) {
      /* they are the ones Race again is against: these are the way back */
      return ['Same rivals', LEVELS[this.level].name, () => {
        this.prefs.level = this.level;
        this.save();
        this.start(false);
      }];
    }
    if ((match && level === this.level) || !this.fits()) {
      return null;
    }
    return [next > this.level ? 'Quicker rivals' : 'Slower rivals', LEVELS[next].name, () => {
      this.prefs.level = next;
      this.save();
      this.start(false);
    }];
  }

  /* Whether the ones the last race says would be more of a race. */
  fits() {
    const { next } = this.prefs;
    if (this.inRoom || this.cup || this.race.practice || next < 0 || next === this.level) {
      return false;
    }
    /* a lap may be quick enough and the race still lost: nobody who came
     * tenth is asked if they would like it harder, or who came third easier */
    const { list, place } = this.result;
    return next > this.level ? place <= 3 : place > list.length / 2;
  }

  /* Whether they already are the next ones, for whoever goes by Match me. */
  matched() {
    return this.prefs.match && !this.inRoom && !this.cup && !this.race.practice && this.prefs.level !== this.level;
  }

  startReel() {
    if (!this.log || this.log.n < 20) {
      return;
    }
    this.inside(false);
    this.cars.ghostHide();
    this.line.show(false);
    this.fx.clear();
    this.knocks.mend();
    const pass = this.finestPass();
    const from = pass ? pass.at - PASS_FROM : 0;
    if (this.dh.panels) {
      this.dh.panels.rest();
    }
    this.reel = {
      t: pass && from > 0 ? from : 0, i: 0, rate: pass && from > 0 ? PASS_RATE : 1, view: 0, lap: 0, last: 0, hint: 0, pass: from > 0 ? pass : null,
    };
    this.director.key = '';
    this.pageAt = null;
  }

  playReel(dt, quiet = false) {
    const r = this.reel;
    const T = this.log;
    const D = T.data;
    const w = T.stride;
    if (r.pass && r.pass.nose && r.rate > 0) {
      /* (slower and slower up to the line, and away from it again) */
      r.rate = NOSE_RATE + (PASS_RATE - NOSE_RATE) * clamp((Math.abs(r.t - r.pass.at) - 120) / 500, 0, 1);
    }
    r.t += dt * 1000 * r.rate;
    if (r.pass && r.t > r.pass.at + PASS_TO) {
      /* that was the best of it, and now all of it */
      Object.assign(r, {
        t: 0, i: 0, rate: 1, lap: 0, last: 0, pass: null,
      });
      this.fx.clear();
    }
    if (r.t > T.ms) {
      if (this.screen) {
        r.t = T.ms;
        if (r.rate > 0) {
          this.screen.over();
        }
      } else {
        r.t = 0;
        r.i = 0;
        r.lap = 0;
      }
    }
    r.i = T.find(r.t, r.i);
    const a = r.i * w;
    const b = Math.min(T.n - 1, r.i + 1) * w;
    const u = D[b] > D[a] ? clamp((r.t - D[a]) / (D[b] - D[a]), 0, 1) : 0;
    /* (two cars side by side stood half of them behind the results) */
    this.shift = this.screen || this.paged ? 0 : this.pageTo(dt);
    const eye = this.cam;
    this.cars.filmShow(D, a + HEAD, b + HEAD, u, r.t, eye);
    this.knocks.play(r.t);
    const me = this.cars.bikes[this.me];
    const p = me.pose;
    r.hint = nearestS(this.R, p[0], p[2], r.hint);
    const s = r.hint * this.R.step;
    if (r.last > this.R.length * 0.8 && s < this.R.length * 0.2) {
      r.lap += 1;
    }
    r.last = s;
    const S = D[a + 1];
    let by = '';
    this.useQuat = false;
    if (r.view === 1 && this.cockpitOf !== undefined) {
      this.inside(true);
      const m = this.player.model;
      const seen = this.seen || (this.seen = {});
      Object.assign(seen, {
        speed: p[P.speed], steerAt: p[P.steer], yawRate: 0, rpm: p[P.revs] * m.spec.redline, spec: m.spec, gear: Math.round(p[P.gear]),
      });
      this.look.fore = 0;
      this.neck.rest();
      this.shake = 0;
      this.loose = 0;
      this.seat(dt, false, true, seen, p, me);
      by = 'From the driver\'s seat';
    } else if (r.view === 0 && S >= 0 && !r.pass) {
      this.inside(false);
      const f = T.shots[S];
      const g = D[b + 1] >= 0 && T.shots[D[b + 1]].id === f.id ? T.shots[D[b + 1]] : f;
      const v = g === f ? 0 : u;
      this.q1.fromArray(f.q).slerp(this.q2.fromArray(g.q), v);
      this.v2.set(f.x + (g.x - f.x) * v, f.y + (g.y - f.y) * v, f.z + (g.z - f.z) * v);
      this.through(this.v2.x, this.v2.y, this.v2.z, this.q1, f.bot, p[0], p[1] + 0.6, p[2]);
      this.director.key = '';
      by = `Filmed by ${f.name}`;
    } else {
      this.inside(false);
      const cam = this.director.frame(this.steady(p), s, r.lap, dt * r.rate, r.pass ? 'duel' : (r.view === 2 ? 'quad' : null), r.pass ? this.cars.bikes[r.pass.k].pose : null);
      for (let i = 0; i < 6; i += 1) {
        this.cam[i] = cam[i];
      }
      this.fov = this.director.fov;
      by = 'Filmed by the circuit';
    }
    this.fx.eye = this.cam;
    this.fx.frame(this.cars.bikes, null, dt * r.rate);
    if (!quiet) {
      this.hearReel(dt * 1000, r.rate === 0 || dt === 0);
    }
    if (this.screen) {
      this.screen.frame(r.t, by);
    }
  }

  watch() {
    if (!this.reel || this.screen || typeof document === 'undefined') {
      return;
    }
    const r = this.reel;
    if (!this.cockpit) {
      this.inside(true);
      this.inside(false);
    }
    r.t = 0;
    r.i = 0;
    r.lap = 0;
    r.last = 0;
    r.view = 0;
    r.rate = 1;
    r.pass = null;
    const H = this.hud;
    this.shut();
    H.box.classList.add('is-film');
    const place = this.result.place;
    const names = [...new Set(this.log.shots.map((f) => f.name))];
    this.screen = new FilmScreen(this.env.root || H.root, {
      kicker: 'Your race',
      title: this.R.name,
      line: names.length ? `Filmed by ${names.slice(0, 3).join(', ')}` : `${this.player.spec.name}, ${place === 1 ? 'the winner' : `P${place}`}`,
      ms: this.log.ms,
      cuts: cutsOf(this.log, this.me, this.director),
      views: ['The broadcast', 'Driver\'s seat', 'Quad behind'],
      canvas: this.env.canvas,
      audio: this.env.audio,
      file: `webFPV ${this.R.name} P${place}`,
    }, {
      seek: (t) => {
        r.t = t;
        r.i = 0;
        r.last = 0;
        r.lap = 0;
        this.director.key = '';
        this.look.ready = false;
        this.fx.clear();
      },
      play: (on) => {
        r.rate = on ? 1 : 0;
      },
      view: (i) => {
        r.view = i;
        this.director.key = '';
        this.look.ready = false;
      },
      close: () => this.unwatch(),
    });
  }

  unwatch(quietly = false) {
    if (!this.screen) {
      return;
    }
    this.screen.dispose();
    this.screen = null;
    if (this.hud) {
      this.hud.box.classList.remove('is-film');
    }
    if (this.reel) {
      this.reel.rate = 1;
      this.reel.view = 0;
      this.director.key = '';
    }
    if (!quietly) {
      this.results();
    }
  }

  /* ---------------------------------------------------------------- */
  /* What is heard                                                     */
  /* ---------------------------------------------------------------- */

  mountSound() {
    const A = this.env.audio;
    if (!A) {
      return;
    }
    A.music.setUnder(UNDER);
    const spec = this.player.spec;
    this.sounds.set('me', new CarSound(A, { voice: GT3_VOICE[spec.engine], redline: spec.redline, level: LOUD, echo: true }));
    if (this.race.cars.length > 1) {
      /* two others, the nearest: anybody further is under these */
      for (let i = 0; i < 2; i += 1) {
        this.others.push({ sound: null, of: null });
      }
    }
  }

  crowdAt(x, z) {
    const C = this.dh.crowds || [];
    let c = 0;
    for (let i = 0; i < C.length; i += 1) {
      const dx = C[i].x - x;
      const dz = C[i].z - z;
      c += C[i].n / (30 + dx * dx + dz * dz);
    }
    return Math.min(1, c * 1.4);
  }

  hear(dtMs, paused) {
    const S = this.sounds.get('me');
    if (!S) {
      return;
    }
    const m = this.player.model;
    const h = this.heard || (this.heard = {});
    heardOf(m, h);
    h.inside = this.prefs.cam === 'cockpit' ? 1 : (this.prefs.cam === 'bonnet' ? 0.4 : 0);
    h.loose = this.loose || 0;
    h.scrape = clamp(1 - (this.race.clock - (this.player.wall || -9)) * 6, 0, 1);
    h.crowd = this.crowdAt(this.player.x, this.player.z);
    h.pop = m.throttleAt < 0.05 && m.rpm > m.spec.redline * 0.62 && Math.sin(this.t * 9.7) > 0.72;
    h.kerb = (h.ribs > 0 ? 0.4 + 0.6 * h.ribs : 0) * clamp(m.speed / 40, 0.2, 1);
    this.around(h);
    S.frame(dtMs, h, paused);
    this.hearOthers(dtMs, paused, this.player.x, this.player.z, m.vx, m.vz, -this.player.hz, this.player.hx);
  }

  /* What stands by the road to be heard in: the wall on either side, and
   * whether there is a roof. That is asked once for each four metres of a lap
   * and kept, a little in front of the car, and never twice in a frame. */
  around(h) {
    const R = this.R;
    const c = this.player;
    if (this.here || !R.edge) {
      return;
    }
    const { i } = c.at;
    h.wallL = R.edge[0][i] + c.d;
    h.wallR = R.edge[1][i] - c.d;
    const n = Math.max(1, Math.round(4 / R.step));
    const roofs = this.roofs || (this.roofs = new Int8Array(Math.ceil(R.n / n)));
    const a = Math.floor(((i + Math.round((c.speed * 0.25) / R.step)) % R.n) / n);
    if (!roofs[a]) {
      const p = this.roofAt || (this.roofAt = [0, 0, 0]);
      const q = this.roofTo || (this.roofTo = [0, 0, 0]);
      const j = a * n;
      p[0] = R.x[j];
      p[1] = R.y[j] + 2;
      p[2] = R.z[j];
      q[0] = p[0];
      q[1] = p[1] + 11;
      q[2] = p[2];
      roofs[a] = this.dh.clear(p, q) ? 1 : 2;
    }
    h.roof = roofs[Math.floor(i / n)] === 2 ? 1 : 0;
  }

  hearOthers(dtMs, paused, x, z, vx, vz, rx, rz) {
    const S = this.sounds.get('me');
    if (!this.others.length) {
      return;
    }
    /* the two nearest, whoever was already one of them keeping its voice */
    let one = null;
    let two = null;
    for (const c of this.race.cars) {
      const b = this.cars.bikes[c.k];
      if (c === this.player || !c.on || !b) {
        continue;
      }
      c.ear = (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z);
      if (!one || c.ear < one.ear) {
        two = one;
        one = c;
      } else if (!two || c.ear < two.ear) {
        two = c;
      }
    }
    for (const o of this.others) {
      o.n = o.of && (o.of === one || o.of === two) ? o.of : null;
      if (o.n === one) {
        one = null;
      } else if (o.n === two) {
        two = null;
      }
    }
    for (const o of this.others) {
      if (!o.n && (one || two)) {
        o.n = one || two;
        if (o.n === one) {
          one = null;
        } else {
          two = null;
        }
        const { spec } = o.n;
        if (!o.sound || o.voice !== spec.engine) {
          if (o.sound) {
            o.sound.dispose();
          }
          o.sound = new CarSound(this.env.audio, { voice: GT3_VOICE[spec.engine], redline: spec.redline, lite: true, level: LOUD * 0.85 });
          o.voice = spec.engine;
        }
        o.of = o.n;
      }
      if (!o.sound) {
        continue;
      }
      if (!o.n) {
        o.sound.frame(dtMs, o.h, true);
        continue;
      }
      const c = o.n;
      const b = this.cars.bikes[c.k];
      const dx = b.x - x;
      const dz = b.z - z;
      const d = Math.sqrt(c.ear);
      const h = o.h || (o.h = {});
      const p = b.pose;
      if (c.model) {
        heardOf(c.model, h);
      } else {
        /* a friend's is only what comes over the wire */
        h.rpm = p[P.revs] * c.spec.redline;
        h.load = p[P.throttle];
        h.v = p[P.speed];
        const smoke = Math.max(p[P.smokeL], p[P.smokeR]);
        h.howl = smoke > 0 ? 1.7 + 6 * smoke : 0;
        h.pushL = undefined;
        h.cut = 0;
      }
      /* (and under one's own tyres while those are at it: the whole field is
       * on the power as the first of them brakes) */
      h.near = clamp(1.2 / (1 + (d / 9) ** 1.5), 0, 0.95) * (this.prefs.cam === 'cockpit' ? 0.8 : 1) * (1 - 0.35 * (S.cry || 0));
      h.d = d;
      h.side = d > 0.5 ? (dx * rx + dz * rz) / d : 0;
      const ov = c.model ? c.model.vx : c.vx;
      const oz = c.model ? c.model.vz : c.vz;
      h.closing = d > 0.5 ? -((ov - vx) * dx + (oz - vz) * dz) / d : 0;
      o.sound.frame(dtMs, h, paused || d > 90);
    }
  }

  /* A film is heard from where it is seen. */
  hearReel(dtMs, still) {
    const S = this.sounds.get('me');
    if (!S) {
      return;
    }
    const p = this.cars.bikes[this.me].pose;
    const d = Math.hypot(p[0] - this.cam[0], p[1] - this.cam[1], p[2] - this.cam[2]);
    const h = this.heard || (this.heard = {});
    const k = 1 / (1 + (d / 24) ** 1.4);
    const v = p[P.speed];
    const to = d > 1 ? ((this.cam[0] - p[0]) * p[P.hx] + (this.cam[2] - p[2]) * p[P.hz]) / d : 0;
    /* past the lens and gone: the note falls as it goes by */
    h.rpm = p[P.revs] * this.player.spec.redline * (1 + clamp((v * to) / 340, -0.17, 0.2) * (this.reel.view === 1 ? 0 : 1));
    h.load = p[P.throttle] * k;
    h.boost = 0;
    h.blow = 0;
    h.cut = 0;
    h.gear = Math.round(p[P.gear]);
    h.v = v * k;
    const smoke = Math.max(p[P.smokeL], p[P.smokeR], p[P.smokeF]);
    h.howl = smoke > 0 ? 1.7 + 6 * smoke : 0;
    h.pushL = undefined;
    h.spin = 0;
    h.inside = this.reel.view === 1 ? 1 : 0;
    h.loose = 0;
    h.scrape = 0;
    h.kerb = 0;
    h.crowd = this.crowdAt(this.cam[0], this.cam[2]);
    h.pop = false;
    S.level = 0.9 * (0.12 + 0.88 * k);
    S.frame(dtMs, h, still);
    for (const o of this.others) {
      if (o.sound) {
        o.sound.frame(dtMs, o.h || {
          rpm: 1000, load: 0, v: 0, howl: 0, near: 0,
        }, true);
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* The screen                                                        */
  /* ---------------------------------------------------------------- */

  paint(dtMs, now, paused) {
    const H = this.hud;
    if (!H) {
      return;
    }
    const R = this.race;
    const c = this.player;
    const m = c.model;
    if (!paused) {
      H.tick(dtMs);
      if (this.tipMs > 0) {
        /* (read on the grid, and off the wheel and the road by the time it is
         * going at any speed: it lay over the rev counter to the first bend) */
        this.tipMs = R.phase === 'race' && !R.practice && c.speed > 24 ? Math.min(this.tipMs, 1) : this.tipMs - dtMs;
        if (this.tipMs <= 0) {
          H.tip.hidden = true;
        }
      }
      if (this.posMs > 0) {
        this.posMs -= dtMs;
        if (this.posMs <= 0) {
          H.pos.className = 'gt-pos';
        }
      }
    }
    H.gauges(m, this.hands.input);
    this.warmth();
    const one = this.drill;
    const t = one ? one.time : (c.done ? c.time : (c.lap > 0 ? R.clock - c.lapStart : 0));
    const B = R.practice && !one ? this.beside() : null;
    const M = B ? B.by : (!one && this.best && this.best.by);
    if (M && this.marks.length && this.marks.length <= M.length && c.lap > 0 && !c.done && now - (this.gapAt || 0) > 200 && !(H.deltaMs > 1200)) {
      this.gapAt = now;
      H.gapTo(this.marks[this.marks.length - 1] - M[this.marks.length - 1], 1200, B ? B.who : tr('Your best'), B ? B.hue : '');
    }
    H.put('t', H.timeN, c.done ? fmt(c.time + c.penalty, 1) : fmt(t, one && one.over ? 2 : 1));
    H.flag('void', H.time, 'is-void', one ? !one.ok : !c.lapOk && !c.done && c.lap > 0 && R.practice);
    const most = one ? one.best : (this.best ? this.best.t : 0);
    H.put('tb', H.timeB, most ? `Best ${fmt(most)}` : '');
    H.goal(this.goal());
    H.hurry((m.speed - 52) / 26);
    if (now - (this.slowAt || 0) < 100) {
      return;
    }
    this.slowAt = now;
    if (!this.quali) {
      H.put('p', H.pos, `P${c.place}`);
    }
    H.put('po', H.posOf, one ? `Go ${one.run}` : R.practice ? (c.lap > 0 ? (this.quali ? 'Qualifying' : `Lap ${c.lap}`) : 'Out lap') : `Lap ${clamp(c.lap, 1, this.laps)} of ${this.laps}`);
    this.whereNow(c);
    if (this.toFind && this.t > this.toFind && H.note.hidden) {
      this.toFind = 0;
      const [q] = this.finds(this.coach.last);
      if (q) {
        H.tell(`Most to find: ${q.name}, ${q.s.toFixed(1)} s${q.do ? `. ${ADVICE[q.do]}` : ''}`, 4200);
      }
    }
    /* An arrow is for whoever is there and not to be seen: in the picture
     * already, it was one more thing in front of them. From the seat that is
     * until its tail is by the driver's shoulder, or on their own side, where
     * it fills the window, its nose; and from behind the car, where it is all
     * in the picture alongside, until it is well back. */
    let l = false;
    let r = false;
    const L = this.R.length;
    const back = this.prefs.cam === 'chase' || this.prefs.cam === 'far';
    R.cars.forEach((q, i) => {
      H.spot(i, q.x, q.z);
      if (q !== c) {
        let g = q.s - c.s;
        g -= Math.round(g / L) * L;
        const d = q.d - c.d;
        if (g < (back ? -3.7 : (d < 0 ? 0.2 : 1)) && g > -5.4 && Math.abs(d) < 4.6 && Math.abs(d) > 1.5 && c.speed > 4) {
          l = l || d < 0;
          r = r || d > 0;
        }
      }
    });
    H.flag('sl', H.sideL, 'on', l);
    H.flag('sr', H.sideR, 'on', r);
    /* a flag is held out for a moment after what it was for */
    const wave = R.flagFor(c);
    if (wave || now - (this.wavedAt || 0) > 900) {
      this.wavedAt = wave ? now : this.wavedAt;
      H.wave(wave);
    }
    this.panels(wave);
    /* and where that was, once the word has been read */
    if (this.toSay && this.flagAt && this.t > this.flagAt + 1.5 && !this.claim) {
      this.toSay = false;
      if (this.state === 'race' && !(c.place === 1 && !c.penalty)) {
        H.say(`P${c.place}`, 2000, c.place <= 3 ? 'good' : '');
      }
    }
    /* told what is wrong, and then, if it goes on, what to do about it */
    const how = c.wrong > 4 && c.wrong % 5 > 2.5;
    if (c.wrong > 0.8 && !how) {
      H.tell('Wrong way', 400, true);
    }
    /* the brake held at a stop is reverse, and nobody who has not driven one
     * of these knows why they are going backwards */
    if (m.gear < 0 && !(this.backing > 0)) {
      if (H.note.hidden && !this.prefs.manual) {
        H.tell('Reverse gear', 1300);
      }
      this.backing = 1;
    } else if (m.gear > 0) {
      this.backing = 0;
    }
    /* stood still with the race on: against a wall, or in the gravel, and one
     * that is digging its way through that at a walk */
    this.still = R.clock > 4 && !c.done && c.speed < 1.5 ? (this.still || now) : 0;
    /* on the road, pointed down it, and nobody has touched the gas: it is what
     * to press that is wanted, and not a way back to where it is already */
    if (R.phase === 'race' && R.clock > 2.5 && !c.done && !this.lesson && m.gear > 0 && m.throttleAt < 0.05 && c.speed < 3 && !(c.wrong > 0) && Math.abs(c.d) < R.R.half[c.at.i]) {
      if (H.tip.hidden) {
        H.tip.textContent = says(this.tips());
        H.tip.hidden = false;
      }
      this.tipMs = Math.max(this.tipMs, 1500);
    } else if (how || (this.still && now - this.still > 2500) || (R.clock > 4 && !c.done && this.nowhere.t > 2.5)) {
      /* the device the lesson's card names: a pad that has not moved yet was
       * told to press R */
      const who = handsNow(this.lesson || {}, this.hands.who, this.rig, this.hasTouch, !this.env.keyboard || this.env.keyboard());
      H.tell(who === 'touch' ? 'Tap Reset to get back' : (this.rig.hints(who === 'radio' ? 'keys' : who, 'restart') || 'R: back on the track'), 400, true);
    }
    if (now - (this.towerAt || 0) < 260) {
      return;
    }
    this.towerAt = now;
    if (this.quali) {
      this.board(H);
      return;
    }
    const list = R.order || R.cars;
    /* where there is not the height for everybody, the ones round the player */
    const from = clamp(list.indexOf(c) - (H.shown >> 1), 0, list.length - H.shown);
    H.flag('cut', H.tower, 'is-cut', from > 0);
    /* The gaps are timed at a place on the road, and two who have changed
     * places since the last of those are the other way about by it: whoever is
     * further up the list is never shown as nearer. */
    const rows = [];
    for (let i = 0; i < H.shown; i += 1) {
      const q = list[i ? from + i : 0];
      rows.push(q === c || q.done || Math.trunc((R.went(q) - R.went(c)) / L) || R.phase === 'grid' ? 0 : R.gapOf(c, q));
    }
    inOrder(rows, Math.max(0, list.indexOf(c) - from));
    for (let i = 0; i < H.shown; i += 1) {
      const n = i ? from + i : 0;
      const q = list[n];
      let gap = '';
      if (q !== c && q.done && c.done) {
        gap = signed(q.time + q.penalty - c.time - c.penalty, 1);
      } else if (q !== c && R.phase !== 'grid') {
        const laps = Math.trunc((R.went(q) - R.went(c)) / L);
        gap = laps ? `${laps > 0 ? '+' : ''}${laps} lap${Math.abs(laps) === 1 ? '' : 's'}` : signed(q.done ? R.gapOf(c, q) : rows[i], 1).replace('-0.0', '0.0').replace('+0.0', '0.0');
      }
      H.row(i, n + 1, q.player ? 'You' : q.name, this.colour(q), gap, q === c, q === this.foe);
    }
    this.cupLive(list, now);
    this.rivalry(list, list.indexOf(c), now);
  }

  /* WHO IT IS. The rivals are not one driver eleven times, and somebody who
   * has sat behind one of them for a while is told what to do about them:
   * once a race for each, on the way down a straight, and not in the crowd of
   * the first bends. */
  rivalry(list, i, now) {
    const c = this.player;
    const R = this.race;
    if (R.practice || c.done || R.clock < 25 || c.lap < 1) {
      return;
    }
    this.trends(c, list[i - 1], list[i + 1], now);
    const near = (q, ahead) => (q && q.bot && !q.done && Math.abs(R.gapOf(c, q)) < (ahead ? 0.9 : 0.6) ? q : null);
    const a = near(list[i - 1], true);
    const b = near(list[i + 1], false);
    /* for five seconds together */
    this.after = a && this.after && this.after.q === a ? this.after : { q: a, t: now };
    this.before = b && this.before && this.before.q === b ? this.before : { q: b, t: now };
    /* one that knows where you went by it last time, as it shuts that door */
    const learnt = a && this.hud.note.hidden && !this.recalls.has(a.name) ? rememberedBy(a) : '';
    if (learnt) {
      this.recalls.add(a.name);
      this.hud.tell(learnt, 2600);
      return;
    }
    /* one you have driven into, once a race, when you are behind them again */
    if (a && a.bot.sore > 0 && a.bot.sore < SORE_READ && this.hud.note.hidden && !this.sores.has(a.name)) {
      this.sores.add(a.name);
      this.hud.tell(soreOf(a), 3200);
      return;
    }
    if (now < (this.habitAt || 0) || !this.hud.note.hidden || this.hud.cornerMs > 0 || c.speed < 35) {
      return;
    }
    for (const [e, ahead] of [[this.after, true], [this.before, false]]) {
      const said = e.q && now - e.t > 5000 && !this.habits.has(e.q.name) ? habitOf(e.q.bot.who, ahead) : '';
      if (said) {
        this.habits.add(e.q.name);
        this.habitAt = now + 25000;
        this.hud.tell(said, 3600);
        return;
      }
    }
    if (this.news && now < this.newsTill) {
      this.hud.tell(this.news, 3000);
      this.news = '';
    }
  }

  /* AND HOW IT IS GOING. The gaps are in the running order, and which way they
   * are going is not: at each timing line the car in front and the one behind
   * are looked at against the last one, and a gap that is closing is said, on
   * the next straight. A part of a lap that shut a third of a second or more. */
  trends(c, a, b, now) {
    const at = c.lap * 4 + c.sector;
    if (at === this.trendAt) {
      return;
    }
    this.trendAt = at;
    const was = this.trend || [];
    const look = (q) => (q && !q.done ? { q, g: Math.abs(this.race.gapOf(c, q)) } : null);
    this.trend = [look(a), look(b)];
    const [to, by] = this.trend.map((e, k) => (e && was[k] && was[k].q === e.q && was[k].g - e.g >= 0.3 ? e : null));
    this.newsTill = now + 14000;
    if (by && by.g > 0.5 && by.g < 2.5) {
      this.news = `${by.q.name} is catching you: ${by.g.toFixed(1)} s behind`;
    } else if (to && to.g > 0.8 && to.g < 9) {
      this.news = `Catching ${to.q.name}: ${to.g.toFixed(1)} s to go`;
    } else {
      this.news = '';
    }
  }

  /* The name of the corner that is coming, as the road gets to it. */
  whereNow(c) {
    const C = this.R.corners;
    const s = c.s + clamp(c.speed * 2.2, 20, 130);
    let at = null;
    for (let i = 0; i < C.length; i += 1) {
      if (C[i].name && s >= C[i].s0 && c.s < C[i].s1) {
        at = C[i];
        break;
      }
    }
    if (at && at.name !== this.corner) {
      this.corner = at.name;
      this.hud.where(at.name);
    }
  }

  /* ---------------------------------------------------------------- */
  /* What the shell and a room ask                                      */
  /* ---------------------------------------------------------------- */

  busy() {
    const at = typeof document === 'undefined' ? null : document.activeElement;
    return Boolean((at && /^(INPUT|SELECT|TEXTAREA)$/.test(at.tagName)) || (this.env.busy && this.env.busy()));
  }

  key(code) {
    if (this.busy() || this.screen || this.paging) {
      return true;
    }
    if (this.state === 'garage' || this.state === 'done' || this.table) {
      if (code !== 'Escape') {
        this.menuKey(code);
        return true;
      }
      return false;
    }
    return this.does(this.rig.canon(code));
  }

  /* On the road, by the key a thing came on. */
  does(code) {
    if (this.home && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
      /* they have seen it: the results, now */
      this.endAt = Math.min(this.endAt, Math.max(this.t, this.flagAt + 0.9));
      return true;
    }
    if (code === 'KeyR') {
      this.rescue();
      return true;
    }
    if (code === 'KeyV') {
      this.toggleCam();
      return true;
    }
    if (code === 'KeyG' && this.race && this.race.practice) {
      this.toggleGhost();
      return true;
    }
    if (this.prefs.cam === 'cockpit' || this.prefs.cam === 'bonnet') {
      /* the seat, set while driving: field of view, height, distance, wheel */
      const said = seatKey(code, 60);
      if (said) {
        if (this.hud) {
          this.hud.tell(said, 1400);
        }
        return true;
      }
    }
    if (code === 'KeyL') {
      this.toggleSteady();
      return true;
    }
    const set = SET_KEYS[code];
    if (set && this.race) {
      if (this.prefs.help === MANUAL) {
        this.turnSet(set[0], set[1]);
        this.save();
      }
      this.hud.tell(this.prefs.help === MANUAL ? `${set[2]}: ${this.setSaid(set[0])}` : 'Only with assists at Race car only', 1600);
      return true;
    }
    if (code === 'KeyX') {
      this.toggleAssists();
      return true;
    }
    if (code === 'KeyM' || code === 'KeyN') {
      this.assist(code === 'KeyM' ? 1 : -1);
      return true;
    }
    return false;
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
    if (this.env.seat && this.env.seat()) {
      this.rescue();
      return;
    }
    if (this.cup && this.state === 'race') {
      this.start(false, null, this.cup);
      return;
    }
    /* (a lap to qualify is begun again, and not a practice) */
    this.qualify = Boolean(this.quali && this.race && this.race.practice);
    this.start(this.race ? this.race.practice : false, null, this.qualify ? this.quali.cup : null);
  }

  /* A button of a pad, a joystick, a rim or a mouse, by its name in the rig:
   * the key that does the same. The gears are levels and not presses here, and
   * a rim's menu buttons have no menu on the road. */
  act(id) {
    if (id === 'pause') {
      if (this.env.pause) {
        this.env.pause();
      }
      return;
    }
    const a = id === 'up' || id === 'down' || id === 'back' ? null : actionOf(id);
    if (a && a.code) {
      this.does(a.code);
    }
  }

  /* What the pause's rows are set to now, by what each does. */
  pauseValues() {
    const p = this.prefs;
    return {
      keys: ['', 'keys', 'mouse', 'touch', 'radio'].includes(this.hands.who),
      'ride-cam': this.camMode === 'friend' ? 'A friend' : CAM_NAMES[p.cam],
      'ride-assists': p.help === MANUAL ? 'Off' : 'On',
      'ride-mode': p.help === MANUAL ? false : HELP[p.help].name,
      'ride-abs': p.help === MANUAL ? this.setSaid('abs') : false,
      'ride-tc': p.help === MANUAL ? this.setSaid('tc') : false,
      'ride-steady': p.line ? 'On' : 'Off',
      'ride-ghost': this.who() === 3 && this.rival ? this.rival.name : GHOSTS[this.who()],
      /* only of practice, which has no results to have them on */
      'ride-laps': this.race && this.race.practice && !this.here && !(this.env.room && this.env.room()) ? (this.best ? fmt(this.best.t) : 'None yet') : false,
    };
  }

  /* the pause page's rows: the help, the line on the road, the ghost */
  toggleMode() {
    this.setHelp((this.prefs.help + 1) % MANUAL);
  }

  /* All of it off, or back on as much as there was. */
  flip() {
    const p = this.prefs;
    if (p.help === MANUAL) {
      p.help = p.helpOn;
    } else {
      p.helpOn = p.help;
      p.help = MANUAL;
    }
    return p.help;
  }

  toggleAssists() {
    this.setHelp(this.flip());
  }

  /* The pause's two for a car with none of it on. */
  toggleSet(id) {
    this.turnSet(id, id === 'tc' && this.set.tc >= TC_MOST ? -TC_MOST : 1);
    this.save();
  }

  /* One more assist or one fewer, on the road. */
  assist(d) {
    const to = clamp(this.prefs.help - d, 0, HELP.length - 1);
    if (to === this.prefs.help) {
      this.say(d > 0 ? 'That is all the assists there are' : 'Every assist is off already');
      return;
    }
    this.setHelp(to);
  }

  /* What the chip on the road says (src/ui/assistchip.js). */
  chipped() {
    if (this.hud) {
      const who = this.hud.assists.hands(this.hands.who, this.rig);
      const n = HELP.length - 1;
      this.hud.assists.set(n - this.prefs.help, n, HELP[this.prefs.help].name, who === 'touch' ? ['', '', ''] : ['less', 'help', 'assists'].map((id) => this.rig.word(id, who === 'radio' || !who ? 'keys' : who)));
    }
  }

  setHelp(to) {
    this.prefs.help = to;
    if (to !== MANUAL) {
      this.prefs.helpOn = to;
    }
    this.save();
    this.chipped();
    if (this.race && this.driving) {
      this.helpWith(this.player.model);
      /* the lap it was changed on is neither one thing nor the other */
      this.player.lapOk = false;
      this.lapGhost = [];
      this.recall();
    }
    this.say(to === MANUAL ? 'Assists off' : HELP[to].name);
  }

  toggleSteady() {
    this.prefs.line = !this.prefs.line;
    this.save();
    this.say(this.prefs.line ? 'Arrows on the road: on' : 'Arrows on the road: off');
  }

  /* (0 nobody, 1 the best, 2 the next medal's: which is the best again for
   * whoever has all three) */
  who() {
    const g = this.prefs.ghost;
    return (g === 2 && !this.goal()) || (g === 3 && !this.listed) ? 1 : g;
  }

  toggleGhost() {
    const all = [0, 1, ...(this.goal() ? [2] : []), ...(this.listed ? [3] : [])];
    const to = all[(all.indexOf(this.who()) + 1) % all.length];
    this.prefs.ghost = to;
    this.save();
    if (to === 3) {
      this.findRival(true);
      return;
    }
    this.say(['Nobody beside you', this.best ? 'Your best beside you' : 'Your best beside you, once you have one', 'The next medal beside you'][to]);
  }

  /*
   * THE NEXT ONE UP (../../share/rideghosts.js): the lap of whoever is one
   * above this driver on the track's list, or, for somebody who is not on it,
   * the last there is. Beaten, it is the one above that. The list and then the
   * one lap are read when they are asked for, and it joins in wherever it is
   * by then. Until it has, or if there is nobody, it is the best that is there.
   */
  get listed() {
    return Boolean(this.race && this.race.practice && !this.drill && !this.here && !this.inRoom && hasGhostList(Boolean(this.env.board)));
  }

  /* { row } of the list, or { why } there is none. */
  async nextUp() {
    const got = await ghostList({ track: this.R.id, mode: modeOf(this.prefs.help), web: Boolean(this.env.board) });
    const top = this.quickest();
    const mine = top ? Math.round(top.b.t * 1000) : Infinity;
    const rows = got.rows.filter((r) => r.ms !== mine).sort((a, b) => a.ms - b.ms);
    const row = rows.filter((r) => r.ms < mine).at(-1) || null;
    return { row, why: got.away ? 'The list is not answering' : (rows.length ? 'Nobody on the list is quicker than you' : 'Nobody on the list has left a lap yet') };
  }

  async findRival(tell = false) {
    const ask = {};
    this.asking = ask;
    const web = Boolean(this.env.board);
    const mode = modeOf(this.prefs.help);
    const { id } = this.R;
    const say = (w) => {
      if (tell) {
        this.say(w);
      }
    };
    if (this.rival && (this.rival.mode !== mode || this.rival.track !== id)) {
      this.rival = null;
    }
    if (!this.rival) {
      say('Reading the list');
    }
    const { row, why } = await this.nextUp();
    if (this.asking !== ask || this.gone) {
      return;
    }
    if (!row) {
      this.rival = null;
      say(why);
      return;
    }
    if (!this.rival || this.rival.id !== row.id) {
      const lap = lapOn(await ghostRead(row, web), this.R.length);
      if (this.asking !== ask || this.gone) {
        return;
      }
      this.rival = lap && {
        id: row.id, name: row.name, ms: row.ms, mode, track: id, path: lap.path, step: lap.ms, by: this.passedBy(lap.path, lap.ms),
      };
    }
    say(this.rival ? `${this.rival.name} beside you, ${fmt(row.ms / 1000)}` : 'That lap did not come');
  }

  /* When a lap that is only places went by each hundred metres. */
  passedBy(path, step) {
    const by = [0];
    const q = { i: -1 };
    const L = this.R.length;
    let was = 0;
    for (let i = 1; i * 4 < path.length; i += 1) {
      if (nearest(path[i * 4] / 100, path[i * 4 + 1] / 100, q.i, q) || nearest(path[i * 4] / 100, path[i * 4 + 1] / 100, -1, q)) {
        const at = (((q.s - this.R.startS) % L) + L) % L;
        /* (the first of it can be a hair short of the line) */
        const to = i < 20 && at > L / 2 ? 0 : at;
        while (to > was && by.length * MARK <= to && by.length * MARK > was - 1) {
          by.push(((i - 1 + (by.length * MARK - was) / (to - was)) * step) / 1000);
        }
        was = Math.max(was, to);
      }
    }
    return by;
  }

  /* The quickest lap in this browser on the list these assists are for, and
   * the car it was in; and that lap beside its time, for the list. */
  quickest() {
    return GT3_ORDER.map((car) => ({ car, b: bestOf(car, this.prefs.help) })).filter((q) => q.b).sort((a, b) => a.b.t - b.b.t)[0] || null;
  }

  tapeBest() {
    const top = this.quickest();
    const mode = modeOf(this.prefs.help);
    const ms = top ? Math.round(top.b.t * 1000) : 0;
    if (top && !ownGhost(this.R.id, mode, ms)) {
      const path = read(GHOST_KEY + listOf(top.car, this.prefs.help), null);
      keepGhost(this.R.id, mode, ms, Array.isArray(path) ? tapeOfLap(path, this.ghostMs, this.R.length, ms) : '');
    }
  }

  /* A room's race, counted in: `at` on this page's clock, the room's `n`th,
   * and `rows` who the board says is in it. The host's bots are in front and
   * the people behind them, turn about from one race to the next, and every
   * page works it out from the board's list: who is on whose road already is
   * different on each, and two friends were put in the same place. */
  gate(at, n = 1, rows = null) {
    const seat = this.env.seat ? this.env.seat() : null;
    if (!seat) {
      return;
    }
    const bots = seat.bots.slice().sort((a, b) => a.id - b.id);
    const ids = rows && rows.length ? rows.map((r) => r.id) : [seat.you, ...bots.map((b) => b.id)];
    this.start(false, {
      goIn: (at - performance.now()) / 1000, slot: slotIn(ids, seat.you, n), n, you: seat.you, bots: seat.host ? bots.map((b) => ({ id: b.id, name: b.name })) : [],
    });
    this.waiting = at;
  }

  /* A room's bots, in the race this page runs: each one's place, its nose
   * and its up to `tell`, as a pilot's of its number. False where there is
   * no such race, and they are on their quads. */
  racers(tell) {
    const R = this.race;
    if (!R || !this.inRoom || this.state !== 'race' || R.practice) {
      return false;
    }
    let any = false;
    for (const c of R.cars) {
      if (!c.bot || c.player) {
        continue;
      }
      any = true;
      const p = this.cars.bikes[c.k].pose;
      this.e2.set(p[P.roll], Math.atan2(-p[P.hz], p[P.hx]), p[P.pitch], 'YZX');
      this.q1.setFromEuler(this.e2);
      const n = this.v1.set(1, 0, 0).applyQuaternion(this.q1);
      const u = this.v2.set(0, 1, 0).applyQuaternion(this.q1);
      tell(c.id, p[P.x], p[P.y], p[P.z], u.y * n.z - u.z * n.y, u.z * n.x - u.x * n.z, u.x * n.y - u.y * n.x, u.x, u.y, u.z, rideOf(c.spec.id) | ((c.backs & 3) << 3));
    }
    return any;
  }

  mountTouch() {
    if (!this.hud || typeof window === 'undefined' || !window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    const T = this.hands.touch;
    const pad = el('div', 'gt-touch');
    const wheel = el('div', 'gt-wheel');
    const nub = wheel.appendChild(el('i'));
    let id = null;
    let x0 = 0;
    wheel.addEventListener('pointerdown', (e) => {
      if (id !== null) {
        return;
      }
      id = e.pointerId;
      x0 = e.clientX;
      wheel.setPointerCapture(id);
      e.preventDefault();
    });
    /* A browser holds a move back to the next picture. Where it will say so
     * as it happens (../../input/touchsticks.js) the wheels have it a picture
     * sooner; what is drawn under the thumb can wait for the picture. */
    const turn = (e) => {
      if (e.pointerId === id) {
        T.steer = clamp((e.clientX - x0) / 78, -1, 1);
      }
    };
    if ('onpointerrawupdate' in window) {
      wheel.addEventListener('pointerrawupdate', turn);
    }
    wheel.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) {
        turn(e);
        nub.style.transform = `translateX(${T.steer * 52}px)`;
      }
    });
    const up = (e) => {
      if (e.pointerId === id) {
        id = null;
        T.steer = 0;
        nub.style.transform = '';
      }
    };
    wheel.addEventListener('pointerup', up);
    wheel.addEventListener('pointercancel', up);
    wheel.addEventListener('lostpointercapture', up);
    const hold = (cls, text, key) => {
      const b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => {
        T[key] = true;
        b.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      const off = () => {
        T[key] = false;
      };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('lostpointercapture', off);
      return b;
    };
    const tap = (cls, text, fn) => {
      const b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('click', fn);
      return b;
    };
    pad.append(wheel, hold('gt-t-gas', 'Go', 'gas'), hold('gt-t-brake', 'Brake', 'brake'),
      tap('gt-t-cam', 'Camera', () => this.toggleCam()), tap('gt-t-back', 'Reset', () => this.rescue()));
    this.hud.race.append(pad);
    this.hud.box.classList.add('has-touch');
    this.hasTouch = true;
    this.hands.who = 'touch';
  }

  closeShade(on) {
    if (on === Boolean(this.shadeIn)) {
      return;
    }
    this.shadeIn = on;
    if (on) {
      this.dh.shadows?.(14, 10);
    } else {
      this.dh.shadows?.();
    }
  }

  dispose() {
    this.gone = true;
    this.closeShade(false);
    if (this.paging && this.paging.close) {
      this.paging.close();
    }
    if (typeof document !== 'undefined') {
      document.body.classList.remove('is-gt');
    }
    this.rig.watchMouse(false);
    this.leaveRace();
    this.unseat();
    this.linking = null;
    if (this.cockpit) {
      this.cockpit.dispose();
      this.cockpit = null;
    }
    this.fx.dispose();
    this.line.dispose();
    this.dh.self.on = false;
    this.cars.race(false);
    if (this.hud) {
      this.hud.dispose();
      this.hud = null;
    }
  }
}
