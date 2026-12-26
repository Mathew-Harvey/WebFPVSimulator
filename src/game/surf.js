/*
 * surf.js: the big wave, surfed. The owner's ask of 2026-12-22: "make a big
 * wave surfing mini game, where i can chase and film or surf".
 *
 * A HEAT IS THREE WAVES. A ski has the surfer on a rope; they let go, drop, and
 * ride until the wave is done with them or the other way round. A panel marks
 * each wave out of ten for what was done on it and how near the lip, and the
 * best two are the heat, against three riders whose own waves were surfed by
 * the same sums (src/maps/surf/takes.js). Then the film of it, cut as the bot
 * quad filmed it, or from the board.
 *
 * This is the game in the shell: the model (./surfmodel.js) and what it does to
 * the figure on the map (src/maps/surf/surfers.js), the lens, the sounds, the
 * screen and the edit. It is the shape src/game/ride.js is, so main.js drives
 * the two alike, and like it is only fetched when somebody surfs.
 *
 * THE SEA'S CLOCK IS THIS GAME'S while it is on: the wave asked for next is the
 * wave that comes, and a pause holds the sea. In a room it is everybody's, and
 * the next wave is the next there is.
 *
 * FOR THE LATENCY RULE. The sticks are read, the board stepped and the lens
 * placed in the frame they are drawn in; the lens is eased about the surfer and
 * never behind them; and a flight costs nothing for any of it.
 *
 * THE STICKS, as the quad's on any radio or pad:
 *   roll           the rail: right is up the face, left is down it
 *   pitch forward  weight on the front foot, faster     back  stall
 *   throttle       up is a crouch, let down it is a spring, and in the air up
 *                  again is a hand on the board
 * and on a keyboard A and D, W, S and Space. The Controls page moves any of a
 * pad's buttons and any key to another (../input/bodyhands.js reads them).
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
  SurfModel, SURF_STEP, TOW_FROM, WHY, keyHand,
  seenOut,
} from './surfmodel.js';
import { WAIST } from './surffall.js';
import { Field, RIVALS } from './surfheat.js';
import {
  COUNT, WAVES, WaveCard, heatOf, judgesOf,
} from './surfjudge.js';
import { GOALS, SurfGoals } from './surfgoals.js';
import { SHOTS, planEdit } from './surfedit.js';
import { bodyButtons, kindName } from './lesson.js';
import { MOVES, SurfLesson } from './surflesson.js';
import { keepMine, myWave, unpackWave } from './surfmine.js';
import { SurfSound, whereSea } from './surfsound.js';
import { KITS } from '../maps/surf/surfer.js';
import {
  earns, proud,
  DOING, HZ, NAMES, WIDE, takeAt,
} from '../maps/surf/takes.js';
import { OFF_SEA, satWire, toWire } from '../maps/surf/wire.js';
import { SIZES, C_TIP } from '../maps/surf/wave.js';
import { LOCKED_GO, locked, offer, tracksOf } from '../share/steamlock.js';
import { tr, translating, trf } from '../i18n/i18n.js';
import { FilmScreen } from '../ui/filmscreen.js';
import { SetupSheet, make, resultActs, sheetLook } from '../ui/gamesheet.js';
import { mini } from './minievents.js';
import {
  closePadRow, padFaces, padRowKey, standardPad,
} from '../ui/padkeys.js';
import { BodyHands, HIT } from '../input/bodyhands.js';
import { controlsRow } from '../input/rig.js';

export const MODE_NAMES = { assist: 'Assisted', manual: 'Manual' };
const SIZE_IDS = Object.keys(SIZES);
/* The one size a spot's list is of (the board's src/rides.js): the others are
 * for practice, and go nowhere. */
const COUNTS = 'heavy';
/* The list a spot's heats go on, by the board's own name for it: the first
 * spot's was here before there were others. */
const listFor = (spot) => (spot === 'surf' ? `surf-${COUNTS}` : spot);
/* What the set up page says of each thing there is to pick. */
const SIZE_SAYS = {
  clean: 'Room to learn', heavy: 'Big, with barrels', giant: 'The biggest there is',
};
const MODE_SAYS = { assist: 'Holds your line when you let go', less: 'Holds your line a little', manual: 'It is all you' };
const CAM_NAMES = { chase: 'Bot quad', board: 'Your own eyes' };
const KIT_NAMES = ['Sunrise', 'Plum', 'Tangerine', 'Blossom', 'Lemon', 'Paper'];
/* Which way round a hand is said on a wave that breaks to the left. */
const OTHER = { left: 'right', right: 'left' };
/* How long a pad has to be away to be unplugged, ms. */
const LEAD_MS = 500;
/* A hand of the lesson's: what it is on the glass, on a radio, and by the name
 * the Controls page has for it (src/input/rig.js). */
const ON_GLASS = {
  go: 'Speed', back: 'Stall', left: 'Left', right: 'Right', crouch: 'Pop',
};
const ON_RADIO = {
  go: 'Stick forward', back: 'Stick back', left: 'Stick left', right: 'Stick right', crouch: 'Throttle up',
};
const RIGGED = {
  go: 'gas', back: 'brake', left: 'left', right: 'right', crouch: 'hand',
};
/* How long one breath of the water under the board lasts in a pad, ms: a new
 * one is asked for when the last is over, seven or eight a second. And how long
 * the sea holds on to somebody it has taken off. */
const BUZZ_MS = 120;
const HELD_MS = 1900;
/* How fast down is a drop and not only trim, m/s, and how hard round is a rail
 * in the water, m/s2. A bot's wave is under both of these for two thirds of it,
 * and at 6 and 27 where it is steepest and hardest. */
const DROP_V = 1.8;
const RAIL_G = 9;
/* What a mark is called. Never by a word that is also a size of wave: "HEAVY"
 * on a day called Heavy said nothing. */
const MARK_SAYS = [[9.5, 'PERFECT'], [8, 'HUGE'], [6, 'FIRING'], [4, 'SOLID'], [2, 'NOT BAD'], [0, 'PADDLE BACK']];
const markSays = (v) => MARK_SAYS.find(([least]) => v >= least)[1];
/* A wave the beach shouts for is one the judges hold their cards up for: from
 * what mark, when the first is up and how long after it the next, and when the
 * mark comes down, ms. */
const SHOUTED = 6;
const CARD_MS = 350;
const CARDS_MS = 210;
const STAMP_MS = 1650;
/* One thing to try, for whoever has just seen what a wave was made of. */
const TRY = {
  steer: 'Steer it. A board left alone scores nothing.',
  run: 'Slow down until the white water is right behind you, then stay just ahead of it.',
  tube: 'Slow down when the lip hangs over, and get in the barrel.',
  turn: 'Go up to the lip and throw it round at the top.',
  air: 'Hold the jump on the way up and let go at the lip.',
  mix: 'The same move again pays less. Mix them up.',
  stay: 'Stay near the lip. That is where the marks are.',
  more: 'Fill the flow bar: move after move, with no rest.',
};
/* A list, and names with an and, in the pilot's language. */
const listOf = (...all) => all.map(tr).reduce((a, b) => trf('{0}, {1}', a, b));
/* A move's name. The catalogue's own "Air" is the flight clock's. */
const moveOf = (name) => (translating() ? tr(name.replace(/^Air(?=,|$)/, 'An air')) : name);
const andOf = (names) => (names.length > 1 ? trf('{0} and {1}', names.slice(0, -1).join(', '), names[names.length - 1]) : names[0] || '');
const css = (n) => `#${n.toString(16).padStart(6, '0')}`;

/* What to do about each way of falling off, said once it has happened. */
/* {go} and {back} are said as whatever is in the pilot's hands. */
const NEXT_TIME = {
  lip: 'Turn down before it lands, or get in deeper and let it go over you.',
  falls: 'You went up with the lip. Turn sooner under it.',
  shut: 'Go faster inside: hold {go} and aim for the light.',
  foam: 'The white water caught you. Stay ahead of it.',
  hard: 'Too high to land. Come down on the steep part of the face.',
  side: 'Straighten the board before it touches.',
  curtain: 'Stay behind the curtain until it opens in front of you.',
  grab: 'Let go of the board before you land.',
  over: 'Start the flip as soon as you leave the lip, and let {back} go once you are round.',
  /* the same falls with the board held back all the while, which is what the
   * barrel is taught with: it was that and not the turn */
  lipSlow: 'You held {back} too long, and it landed on you. Let go sooner and stay ahead of it.',
  fallsSlow: 'You held {back} too long, and the lip took you up with it. Let go as soon as it is over you.',
  shutSlow: 'You held {back} too long inside. Let go once you are covered, then {go} for the light.',
  foamSlow: 'You held {back} until the white water had you. Let go sooner.',
  /* and with no hand on it at all */
  still: 'It caught you up. Steer along the wave, or hold {go} to stay ahead.',
};

const PREF_KEY = 'webfpv.surf.v1';
/* Between two spots: the heat was asked for on the page of the last one, so
 * it is not asked for again when the next is up. */
let straight = false;
/* A heat that was on when its map was taken down, for the same map built again
 * a moment later: a graphics setting changed on the pause. Two good waves and
 * the set up page in their place is what that was. */
let kept = null;
const BEST_KEY = 'webfpv.surf.best.v1';
function readJson(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch (e) {
    return {};
  }
}
function writeJson(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch (e) {
    /* private mode: it lasts the session */
  }
}

/* How long a tip is up, how long before the same one is said again, and how
 * long before another may take its place, s. */
const TIP_READ = 3.2;
const TIP_REST = 14;
const TIP_HELD = 0.9;
/* The lenses, vertical degrees, and where the bot quad hangs, metres off the
 * surfer: out from the face, up, and back down the line. */
const FOV = 66;
const FOV_FAST = 9;
const FOV_BOARD = 90;
/* How far on from the eyes, and over them, their own view is taken from, m:
 * wound up for a turn they look out past a shoulder and an elbow, and half the
 * picture was sleeve. */
const EYES_ON = 0.16;
const EYES_UP = 0.08;
/* and how far off the wall of the wave, m */
const WALL_OFF = 0.65;
/* The film's tripod on the land: how high over it and how far out from where the
 * quads take off, m, and how far away somebody on a wave is still somebody. */
const STAND = 14;
const FAR_LAND = 700;
/* How far right of the middle whoever has just surfed is, in halves of the
 * screen, with the card of what it was made of on the left of it. */
const ASIDE = 0.5;
const ABOVE = 0.44;
const FOV_FRIEND = 78;
const LENS_AHEAD = 0.6;
/* How long the rope has them before the drop, in a room's round. */
const ROPE_S = 4;
/* and how long before the lip a heat's second and third waves begin, in the
 * wave's own time (surfmodel.js TOW_FROM). */
const ROPE_NEXT = -2.6;
/* Sat out there watching the first one come, seconds. */
const OPEN_S = 5;
const HANG = {
  tow: [7.5, 3.2, -7],
  ride: [4, 1.75, -5.1],
  tube: [2.3, 0.5, -3.5],
  air: [7.4, 1.2, -7.4],
  down: [6.2, 3, -6],
  out: [5, 2.1, -5.6],
};

/* What is added to the ride's as the lip comes over: out, up, along, and how
 * much less far ahead it looks. */
const LIP = [1.5, -0.3, 2.3, -2.2];

/*
 * HOW BIG IT IS is how small whoever is on it looks, and how much of it goes up
 * out of the top of the picture. Hung as close to them on a wave of thirty
 * metres as on one of ten, the two looked the same: so the lens goes back
 * faster than the wave grows (this many times HANG), and lower, and looks up,
 * and they sit lower down the picture with the wall over them. In a barrel
 * there is no room to, and no need. It was a fifth further back again until
 * whoever is on it had a body worth seeing.
 */
const hangs = (h) => 0.72 + h * 0.0085 + h * h * 0.0004;
/* and how much lower on a tall one, and how far over their heads, m. */
const LOW = 1;
const LOW_ROPE = 4;
const OVER = 1.7;

/* How long the look of it takes to come round, s. */
const LOOK_S = 0.3;
/* and how far it goes ahead of a turn, m, on to where the nose will be in
 * LEAD_S: whoever films a turn looks into it before it is made. */
const LEAD = 1.5;
/* How long after the water has them the picture goes out the back of it, s, if
 * it has not had their head under by then: over the falls it is a while. */
const AFTER_S = 2.2;
/* How long after a ride is over the ski starts back for them, ms. */
const RIDDEN_MS = 1300;
/* and before that, if it has them under, it goes down with them: from when, and
 * for how long at the most, s. The splash is seen from outside first. */
const DOWN_FROM = 0.25;
/* (and sooner from in front, where they have gone in and there is only the hole) */
const DOWN_SOON = 0.08;
const DOWN_S = 1.15;
const LEAD_S = 0.3;
/* How fast a head goes round, on the board, rad/s. */
const HEAD_ROUND = 5;
/* and how far up or down it looks, rad. */
const LOOKS_UP = 0.85;
/* How far ahead it sees the water coming at it, s, how long it takes to be out
 * of the way of it, out from in it, and to come back, s, and how much room it
 * wants, m. */
const SEES_IT = 0.45;
const RISE_S = 0.38;
const OUT_S = 0.2;
const SINK_S = 1.1;
const DRY = 0.9;
/* and over the top of the heaps of it, m. */
const HEAPS = 1.7;
/* how fast it goes up for that, m/s: quick, and never a cut */
const RAISES = 20;
/*
 * WHERE ELSE A FALL IS SEEN FROM: out from them, along the line, and over the
 * water there, m. Hung behind somebody going over with the lip, the lens has
 * the lip between them: over 160 falls it had them in sight 44 parts in a
 * hundred. Low down the line and looking back at it is where a photographer in
 * the water would be, with the whole of the wave coming down behind them.
 */
const FRONTS = [[9, 8, 1.7], [13, 5, 1.9], [4, 9, 1.9], [13, -3, 2.4], [1, 9, 3]];
/* and how long they are out of sight before it is seen from there, s. */
const LOST_S = 0.07;
/* And from there it is let run slowly, from so long before they hit, for so long
 * at the most, s, and at so much of its own speed. There is nothing to steer
 * then, and at full speed half of these were a third of a second long. */
const HITS_IN = 0.4;
const EASED_S = 1.3;
const EASED = 0.4;
/* and how far it goes up for that before it comes in closer instead, m. */
const CLOSER = 1.4;
/* and never nearer to them than this: with the last of a wave coming down on
 * somebody at the top of it, closer and higher at once was in their ribs. */
const ROOM = 3.7;

/* A friend's lens, as src/game/ride.js has it. */
const FILM_TILT = (25 * Math.PI) / 180;
const FILM_NEAR = 1.5;
const FILM_FAR = 60;
const FILM_COS = 0.42;
const FILMER_GONE_MS = 600;
const AXIS_X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

const TAKE_EVERY = 1 / 30;
/* How often a page in a room says its marks again, with nothing new. */
const TELL_MS = 6000;
/* how many of a full room are listed, between two waves and on the results */
const CARDED = 5;
const LISTED = 8;
/*
 * A ROOM'S SEA AFTER A HITCH. A page that stood still for less than LATE_MOST
 * seconds catches up, as fast as CATCH_UP over the usual, with the surfer on
 * the wave they were on; past that the wave has gone by and the next is taken.
 */
const LATE_MOST = 3;
const CATCH_UP = 0.5;
/* And a page whose every picture is a hitch: past this many seconds each, all
 * of one counts. A frame is a tenth of a second at the most to the rest of the
 * game, and at four a second a surfer was left behind for good, half a second
 * out from everybody else on that wave. */
const SLOW_PAGE = 0.07;
/* How much wider the lens is on a phone held upright. */
const TALL = 1.18;
/* Where the marks end and the meter begins there, of half the picture. */
const UNDER = 0.26;
const OVER_METER = 0.34;
/* A rival's best wave, between two of the player's: how long, s. */
const RIVAL_S = 5;
/* Their mark for it, if nobody has heard it yet, is given this far into it: what
 * they do best comes at about 3.4 s, and there is time after it to see who
 * they went past. */
const RIVAL_TELL = 3.7;
/* where a lens fits in a barrel in front of whoever is in it, off them: out from
 * the wave, up, and on down the line; the one with the most to see first, and
 * under them last, for somebody high on a wall that leans out over them, m */
const IN_THERE = [
  [2.4, 0.55, 7], [1.6, 0.55, 7], [2.4, 0.55, 5.2], [1.6, 0.5, 5.2], [0.8, 0.5, 5.2],
  [2.4, 0.5, 4], [1.6, 0.5, 4], [0.8, 0.45, 4], [0.1, 0.45, 5.2], [0.1, 0.4, 4],
  [3, 0.4, 3], [2, 0.4, 3], [0.8, 0.4, 3], [0.1, 0.4, 3],
  [3.2, -0.6, 5], [2, -0.6, 5], [3.2, -0.8, 3.4], [2, -0.8, 3.4], [1, -0.8, 3.4],
  [3.2, -1.6, 4], [2, -1.6, 4], [3.2, -1.8, 2.6], [2, -1.6, 2.6], [1.2, -1.2, 2.6], [2.4, -0.4, 2.2], [1.4, -0.3, 2.2],
];
/* How far up the picture they are at the most, 0 its middle and 1 its top. */
const HIGHEST = 0.24;
/* And one they came off: what there is before it and after it, s of the sea's
 * own time, and the moment itself let run slowly, from a little before they go
 * to where they have hit. */
const FALL_FROM = 2.2;
const FALL_TO = 1.7;
const FALL_SLOW = 0.36;
const slowly = (s) => 1 - (1 - FALL_SLOW) * clamp((s + 0.35) / 0.2, 0, 1) * clamp((0.95 - s) / 0.35, 0, 1);
/* What the panel gives a run ahead of the white water for it to be a move worth
 * teaching: twice the plain wave's, which are the spots without a barrel. */
const RUNS_PAY = 2;
/* The first heat is against people about as good as this, a heat's marks, and
 * every other against the player's own last LAST of them (RIVALS in
 * ./surfheat.js). */
const FIRST_HEAT = 6;
const LAST = 3;
/* The meter: which phases of the wave it runs from and to, and where the
 * barrel shuts on whoever is in it (surfmodel.js danger()). */
const METER_FROM = -3.6;
const METER_TO = 2.9;
const SHUTS = 2.35;
/* Where the wave only crumbles: from where being chased is paid for, and where
 * the white water has them. */
const RUN_FROM = -0.1;
/* Out past this is the shoulder: the meter says so, and so does a turn on it. */
const SHOULDER = -1.2;
const CATCHES = 0.5;
/* A key held since before the wave is a key pressed after this long, s. */
const MEANT_S = 1.5;
/* What a frame behind the set up page gives to working out who is out there, and
 * what one on the rope or after a wave gives to the next of the other three. */
const DEMO_MS = 5;
const HEAT_MS = 1;
/* and more of a longer frame: by the frame alone, a computer at twenty a second
 * had done a third of it by the time it was wanted, and the rest was one stop. */
const HEAT_SHARE = 0.06;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const mark = (n) => n.toFixed(1);

/* p[i] drawn to `to` in about `T` seconds, on a spring that never goes past
 * it: it sets off as gently as it arrives, where easing starts with a jerk. */
function spring(p, v, i, to, T, dt) {
  const w = 2 / T;
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const c = p[i] - to;
  const q = (v[i] + w * c) * dt;
  v[i] = (v[i] - w * q) * e;
  p[i] = to + (c + q) * e;
}

/* Written over in the text that is there: textContent takes a node out and puts
 * another in, and the page then works out the styles of the whole HUD again, a
 * millisecond of it, for every tick of the mark. */
function write(node, text) {
  const was = node.firstChild;
  if (text && was && was.nodeType === 3 && !was.nextSibling) {
    was.data = text;
  } else {
    node.textContent = text;
  }
}

/* Whether a wave is remembered for how they came off it. A mark is for all of it
 * up to there, and whoever has had a nine out of two barrels before the third
 * one shut on them surfed the wave of the heat: "Kaia wipes out", it said, and
 * 9.7 beside it. */
const WELL = 5;
const spilt = (take) => !take.made && !(take.mark >= WELL);

/* Where the good part of a rider's take begins, seconds into it: the end of
 * their longest barrel, or the last jump they landed, or the middle, and for
 * whoever only fell, that. */
function bestOf(take) {
  if (take.good === undefined) {
    const { rows, n } = take;
    let at = n * 0.45;
    let most = 0;
    let run = 0;
    for (let i = 0; i < n; i += 1) {
      const tube = rows[i * WIDE + 13] > 0;
      run = tube ? run + 1 : 0;
      if (run > most) {
        most = run;
        at = i;
      } else if (!most && rows[i * WIDE + 12] === DOING.air) {
        at = i;
      }
    }
    const go = take.go - take.from + 0.6;
    if (spilt(take)) {
      /* or how they came off it */
      at = Math.floor(rows.findIndex((v, i) => i % WIDE === 12 && v >= DOING.down) / WIDE);
      if (at > 0) {
        take.falls = at / HZ;
        take.good = Math.max(go, take.falls - FALL_FROM);
        return take.good;
      }
    }
    take.good = clamp(at / HZ - RIVAL_S + 1.6, go, Math.max(go, n / HZ - RIVAL_S - 0.2));
  }
  return take.good;
}

export class Surf {
  constructor(at, root, env = {}) {
    this.at = at;
    this.env = env;
    this.course = at.course;
    this.prefs = { mode: 'assist', size: 'heavy', cam: 'chase', heats: 0, kit: 0, ...readJson(PREF_KEY) };
    if (!SIZES[this.prefs.size]) {
      this.prefs.size = 'heavy';
    }
    this.mode = this.prefs.mode === 'manual' ? 'manual' : 'assist';
    this.camMode = this.prefs.cam === 'board' ? 'board' : 'chase';
    /* the last heats' marks in each kind of help, and how many there were in
     * Manual, which is learnt from the start again */
    const last = this.prefs.last || {};
    const marks = (l) => (Array.isArray(l) ? l.filter((v) => Number.isFinite(v)).slice(-LAST) : []);
    this.prefs.last = { assist: marks(last.assist), manual: marks(last.manual) };
    this.prefs.byHand = Math.max(0, Math.floor(this.prefs.byHand) || 0);
    /* the spot the set up page is on: here, until it is turned */
    this.spot = at.course.id;
    /* the mini games' card comes back here next time (src/ui/ui.js, lastWave) */
    this.moved = this.prefs.spot !== this.spot;
    this.prefs.spot = this.spot;
    /* (marks and nothing else: one spoilt in the store kept the whole game shut) */
    this.bests = Object.fromEntries(Object.entries(readJson(BEST_KEY)).filter(([, v]) => Number.isFinite(v)));
    this.goals = new SurfGoals();
    this.teach();
    this.did = [];
    this.pumpMs = 0;
    this.still = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.shake = 0;
    this.aside = 0;
    this.deep = 0;
    this.sunk = 0;
    this.roomy = null;
    this.squat = null;
    this.above = 0;
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) {
      this.roomy = window.matchMedia('(min-width: 761px) and (min-height: 481px)');
    }
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.squat = window.matchMedia('(max-height: 480px) and (min-width: 481px)');
    }
    /* everybody in a room is on the one sea, and it is the middle one */
    this.shared = at.clock.share || null;
    at.setSize(this.shared ? 'heavy' : this.prefs.size);
    this.model = new SurfModel(at.brk, this.mode);
    /* the surfer as the world has them (seen) */
    this.W = {};
    this.people = at.bikes;
    this.hands = new BodyHands('surf');
    /* what they were surfing with, how long it has been gone, and whether they
     * are still to be told so */
    this.withWhat = '';
    this.withoutMs = 0;
    this.unplugged = false;
    /* the shell leaves a surfer's own keys to them by this (main.js) */
    this.rig = this.hands.rig;
    this.sticks = {
      steer: 0, drive: 0, stall: 0, pop: false,
    };
    this.touch = {
      steer: 0, drive: false, stall: false, pop: false,
    };
    this.cam = [0, 5, 0, 0, 0, 1];
    this.off = null;
    this.look = null;
    this.quat = new THREE.Quaternion();
    this.useQuat = false;
    this.eyes = false;
    /* how high the water is over a lens that is in it, m, or null */
    this.lensLevel = null;
    this.gone = false;
    /* where a fall is seen from in front from, how long they have been out of
     * sight, s, and how fast the sea is being let run */
    this.front = null;
    this.lostS = 0;
    this.eased = 1;
    this.fov = FOV;
    this.saidAt = new Map();
    this.give = 0;
    this.pull = 1;
    this.eyes = false;
    this.filmers = new Map();
    this.friend = 0;
    this.sent = {
      x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, air: false, down: false,
    };
    this.fq = new THREE.Quaternion();
    this.fl = new THREE.Quaternion();
    this.fv = new THREE.Vector3();
    this.v3 = new THREE.Vector3();
    this.fm = new THREE.Matrix4();
    this.acc = 0;
    this.t = this.shared ? this.shared() : at.clock.t;
    /* when the last frame was, ms, and how long they are lately, s */
    this.wallAt = 0;
    this.wall = 0;
    this.pace = 0;
    this.flash = '';
    this.flashMs = 0;
    this.note = '';
    this.noteMs = 0;
    this.card = new WaveCard();
    this.edit = null;
    this.take = [];
    this.gateUntil = 0;
    this.keyWay = 0;
    this.toldLast = -1;
    this.toldEnd = -1;
    this.keyFrom = 0;
    this.footFrom = 0;
    this.gateSaid = 0;
    this.k = this.shared ? 0 : Math.floor(this.t / at.brk.period) + 1;
    this.k -= this.nth(this.k);
    at.clock.from = () => this.t;
    if (at.fleet) {
      at.fleet.keepClear(true);
    }
    this.sound = env.audio ? new SurfSound(env.audio) : null;
    this.hud = root ? this.mountHud(root) : null;
    this.setup = null;
    this.mates = [];
    this.askMs = 0;
    this.rows = null;
    this.wear(this.prefs.kit);
    this.newHeat();
    this.lens(0, true);
    /* a room's sea does not wait for anybody to read a page */
    const was = kept;
    kept = null;
    if (env.again && was && was.key === this.heatKey()) {
      this.carryOn(was);
    } else if (!this.shared && !straight) {
      this.setUp();
    } else {
      this.opens();
    }
    straight = false;
    this.paint();
  }

  /* ---------------------------------------------------------------- */
  /* The screen                                                        */
  /* ---------------------------------------------------------------- */

  mountHud(root) {
    const box = el('div', 'ride-hud surf-hud');
    const wipe = el('div', 'surf-wipe');
    const word = el('b');
    wipe.append(el('i'), el('i'), el('i'));
    wipe.lastChild.append(word);
    const top = el('div', 'ride-top');
    const time = el('div', 'ride-time', '0.0');
    const best = el('div', 'ride-best', '');
    const split = el('div', 'ride-split', '');
    /* flow: fills with each move and runs out between them */
    const flow = el('div', 'surf-flow');
    const fill = el('i');
    const times = el('b', '', '');
    flow.append(fill, el('span', '', 'Flow'), times);
    top.append(best, time, flow, split);
    const gauge = el('div', 'ride-gauge');
    const speed = el('b', '', '0');
    const unit = el('span', '', 'km/h');
    const style = el('em', '', '');
    gauge.append(speed, unit, style);
    /* where the lip is, against the surfer: the one thing to steer by */
    const meter = el('div', 'surf-meter');
    const share = (a, b) => `${((b - a) / (METER_TO - METER_FROM)) * 100}%`;
    /* and over again for a part of the wave that only crumbles: there is no
     * barrel to be behind the lip in there, and what is paid for is how close
     * in front of the white water they are. Said to be a barrel, it was where
     * they were caught. */
    for (const [w, from, to, cls] of [
      ['Shoulder', METER_FROM, SHOULDER, 'is-a'],
      ['Pocket', SHOULDER, 0.35, 'is-b is-pit'], ['Barrel', 0.35, SHUTS, 'is-c is-pit'], ['Shut', SHUTS, METER_TO, 'is-d is-pit'],
      ['Pocket', SHOULDER, RUN_FROM, 'is-b is-soft'], ['', RUN_FROM, CATCHES, 'is-c is-soft'], ['White water', CATCHES, METER_TO, 'is-d is-soft'],
    ]) {
      const part = el('span', cls, w);
      part.style.width = share(from, to);
      meter.append(part);
    }
    /* it is carried along by something as wide as the meter: moved by itself it
     * was a new layout of the page a frame */
    const dot = el('i', 'surf-at');
    dot.append(el('i', 'ride-dot'));
    meter.append(dot);
    const flash = el('div', 'ride-flash', '');
    const note = el('div', 'surf-note', '');
    const tip = el('div', 'ride-tip', '');
    /* one move to learn, its key in a ring that fills as it is made */
    const learn = el('div', 'surf-learn');
    learn.hidden = true;
    const ring = el('div', 'surf-ring');
    const cap = el('b', '', '');
    ring.append(cap);
    const words = el('div', 'surf-learn-says', '');
    const dots = el('div', 'surf-dots');
    for (const m of MOVES) {
      dots.append(el('i', this.lesson.done.has(m.id) ? 'is-done' : ''));
    }
    const skip = el('button', 'surf-skip', 'Skip');
    skip.type = 'button';
    skip.addEventListener('click', () => {
      this.lesson.skip();
      this.learnt();
    });
    const col = el('div');
    col.append(words, dots);
    learn.append(ring, col, skip);
    const heat = el('div', 'surf-heat');
    sheetLook();
    const panel = el('div', 'gs surf-res');
    panel.hidden = true;
    heat.hidden = true;
    const credit = el('div', 'ride-credit', '');
    /* on the Set up page, whose wave that is behind it */
    const mine = el('div', 'surf-mine');
    mine.hidden = true;
    const kept = el('b', '', '');
    mine.append(el('span', '', 'Your best wave here'), kept);
    box.append(top, gauge, meter, heat, flash, note, credit, tip, learn, wipe, panel, mine);
    const H = {
      box, flow, fill, times, credit, time, best, split, speed, style, dot, meter, flash, note, tip, learn, ring, cap, words, dots, heat, wipe, word, panel, mine, kept, last: {},
    };
    this.mountTouch(box);
    root.append(box);
    return H;
  }

  mountTouch(box) {
    if (typeof window === 'undefined' || !window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) {
      return;
    }
    const pad = el('div', 'ride-touch');
    const steer = el('div', 'ride-steer');
    const nub = el('i');
    steer.append(nub);
    let id = null;
    let x0 = 0;
    const up = (e) => {
      if (e.pointerId === id) {
        id = null;
        this.touch.steer = 0;
        nub.style.transform = '';
      }
    };
    steer.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      x0 = e.clientX;
      steer.setPointerCapture(id);
      e.preventDefault();
    });
    steer.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) {
        const u = clamp((e.clientX - x0) / 70, -1, 1);
        this.touch.steer = u;
        nub.style.transform = `translateX(${u * 48}px)`;
      }
    });
    steer.addEventListener('pointerup', up);
    steer.addEventListener('pointercancel', up);
    const hold = (cls, text, key) => {
      const b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('pointerdown', (e) => {
        this.touch[key] = true;
        b.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      const off = () => {
        this.touch[key] = false;
      };
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      return b;
    };
    const again = el('button', 'ride-t-again', 'Restart');
    again.type = 'button';
    again.addEventListener('click', () => this.restart());
    this.againButton = again;
    const view = el('button', 'ride-t-cam', 'Camera');
    view.type = 'button';
    view.addEventListener('click', () => this.toggleCam());
    pad.append(steer, view, hold('ride-t-pedal', 'Speed', 'drive'), hold('ride-t-brake', 'Stall', 'stall'), hold('ride-t-hop', 'Pop', 'pop'), again);
    box.append(pad);
    this.hasTouch = true;
  }

  /* The pilot's own word for a hand: a key, a button or a stick. */
  hand(name) {
    const key = this.model.dir < 0 ? OTHER[name] || name : name;
    if (this.hasTouch) {
      return ON_GLASS[key];
    }
    const H = this.hands;
    const pad = this.pad === undefined ? standardPad() : this.pad;
    if (this.keyHands || !(this.stickSeen || pad)) {
      return H.word('keys', RIGGED[key]) || '-';
    }
    return H.from === 'stick' || pad ? H.word(H.from === 'stick' ? 'stick' : 'pad', RIGGED[key]) || '-' : ON_RADIO[key];
  }

  /* The same in the pilot's language. What is written on the water while
   * somebody is surfing is translated here, where it is written: in the air
   * the page's watcher is told of nothing but what is added (src/i18n). */
  said(key) {
    return tr(this.hand(key));
  }

  learnt() {
    this.prefs[this.mode === 'manual' ? 'learntHand' : 'learnt'] = [...this.lesson.done];
    this.savePrefs();
    this.dot();
  }

  dot() {
    if (this.hud) {
      MOVES.forEach((m, i) => {
        const d = this.hud.dots.children[i];
        d.hidden = Boolean(m.runs) && !this.lesson.runs;
        d.classList.toggle('is-done', this.lesson.done.has(m.id));
      });
    }
  }

  /* The cards still to come, for the help that is picked. What the rail does
   * is learnt again in Manual, where it is another thing to do; what was
   * learnt in Assisted and is the same there is not. */
  teach() {
    const { learnt = [], learntHand = [] } = this.prefs;
    const known = Array.isArray(learnt) ? learnt : [];
    this.lesson = new SurfLesson(this.mode === 'manual' ? [...(Array.isArray(learntHand) ? learntHand : []), ...known.filter((id) => MOVES.some((m) => m.id === id && !m.hand))] : known);
    this.taught = this.mode;
    this.dot();
  }

  /* How many heats these hands have had with this help. */
  get old() {
    return this.mode === 'manual' ? this.prefs.byHand : this.prefs.heats - this.prefs.byHand;
  }

  /*
   * TAUGHT BY DOING IT: the moves by the card (surflesson.js), and here the
   * one line for where the surfer is now that a card is too slow for.
   */
  coach() {
    const m = this.model;
    if (this.state === 'over' || this.state === 'rival') {
      return this.overMs > 600 && this.wave + 1 < WAVES && !this.shared ? trf('{0} for the next wave', this.said('go')) : '';
    }
    if (this.state !== 'ride' || this.old >= 5) {
      return '';
    }
    if (m.state === 'air') {
      return m.gripped ? tr('Let go before you land.') : (m.airMs > 250 && m.vy > -3 && this.lesson.done.has('air') && m.over === 0 ? trf('{0} to grab the board. {1} to flip.', this.said('crouch'), this.said('back')) : '');
    }
    if (this.old >= 3 || m.state !== 'ride') {
      return '';
    }
    if (m.tube > 0) {
      if (this.slow > 0.5) {
        return trf('Let go of {0} now, and ride it.', this.said('back'));
      }
      /* the end of a barrel is not to be seen from inside one, and a big one
       * takes a second or two to get out of: said when it is time to go */
      if (this.ending) {
        const line = trf('Get out now: hold {0}.', this.said('go'));
        if (this.ending === 1) {
          /* however lately it was said on the way in */
          this.ending = 2;
          this.saidAt.delete(line);
        }
        return line;
      }
      return trf('You are in the barrel. {0} if it closes in, {1} if you are getting out in front.', this.said('go'), this.said('back'));
    }
    /* with a barrel there it is what they are waiting for, till it is over
     * them: told to go at the last moment, they went, and there was none */
    const barrel = m.brk.lineAt(m.k, m.z + 24)[2] > 0.7;
    if (this.lesson.now === 'run' && !this.lesson.far) {
      /* the card is saying it */
      return '';
    }
    if (m.ph > (barrel ? 0.35 : 0.2)) {
      return trf('The lip is right behind you. {0}, and keep going.', this.said('go'));
    }
    /* what nobody does for them in Manual, said before it is a fall */
    if (this.mode === 'manual' && m.high < 0.12 && m.climb < 1) {
      return trf('Level out: tap {0}.', this.said('right'));
    }
    if (this.mode === 'manual' && m.high > 0.8 && m.climb > 2.5) {
      return trf('Nearly at the top. Tap {0} to come back down.', this.said('left'));
    }
    if (this.lesson.now) {
      return '';
    }
    if (m.ph < -3) {
      return trf('You are out ahead of it. Hold {0} to turn back to the lip.', this.said('left'));
    }
    if (!barrel) {
      return this.lesson.runs && m.ph < -0.6 && m.run < 0.2 ? tr(TRY.run) : '';
    }
    /* the lip takes a few seconds to catch up, and a hand that is doing it
     * right is told so before it gives up */
    return trf(m.ph > -0.9 && m.quit > 0.5 ? 'Keep holding {0}. The lip is nearly over you.' : 'A barrel is coming. Hold {0} and let it cover you.', this.said('back'));
  }

  /*
   * A line is read once and then it is in the way: it is up for as long as it
   * takes to read, and the same one is not said again for a while. What to
   * press for the next wave stays, because nothing else is going on. And one
   * that came up is up for long enough to be seen, for as long as they are
   * where it was said: in and out by a hair at the end of a barrel two of them
   * took turns, three in a tenth of a second.
   */
  brief(text) {
    const m = this.model;
    const at = this.state === 'ride' ? m.state + (m.tube > 0) : '';
    const L = this.hud.last;
    if (at && at === L.tipIn && L.tip && text !== L.tip && this.t - L.tipAt < TIP_HELD && this.t >= L.tipAt && !this.ending) {
      return L.tip;
    }
    const line = this.once(text);
    if (line !== L.tip) {
      L.tipAt = this.t;
      L.tipIn = at;
    }
    return line;
  }

  once(text) {
    const R = this.saidAt;
    if (!text || this.state !== 'ride') {
      return text;
    }
    const was = R.get(text);
    const now = this.t;
    if (was === undefined || now < was || now - was > TIP_REST) {
      R.set(text, now);
      return text;
    }
    return now - was < TIP_READ ? text : '';
  }

  say(text, ms = 1300, gain = '') {
    this.flash = text;
    this.flashMs = ms;
    this.gain = gain;
    /* (`gain` is gone once it is written up, a picture later) */
    this.given = Boolean(gain);
    this.pit = false;
  }

  /* ---------------------------------------------------------------- */
  /* The heat                                                          */
  /* ---------------------------------------------------------------- */

  newHeat() {
    this.wave = 0;
    this.marks = [];
    this.steered = false;
    this.late = '';
    this.tellMs = 0;
    this.notes = [];
    this.falls = 0;
    this.got = [];
    this.fresh = [];
    this.take = [];
    this.edit = null;
    this.result = null;
    /* Every heat on these waves is on the same three of them, the first of the
     * set, for everybody: a list of marks is of one thing, and there is no
     * better draw to be had by starting again. A room's sea is the room's. */
    if (!this.shared) {
      this.k = this.at.brk.set.length;
    }
    if (this.taught !== this.mode) {
      this.teach();
    }
    this.thin();
    if (this.moved) {
      this.moved = false;
      this.savePrefs();
    }
    /* Three riders, about as good as this player has been: a heat is a race
     * whoever is in it. From there on it is their own surfing (./surfheat.js). */
    this.people.learn();
    this.meet(DEMO_MS);
    this.rivals = this.shared ? [] : this.field.all;
    for (const R of this.rivals) {
      R.seen = false;
    }
    this.shutPages();
    if (this.hud) {
      this.hud.heat.hidden = true;
      this.hud.credit.textContent = '';
      this.hud.last.credit = '';
    }
    this.people.alone(false);
    this.nextWave(true);
  }

  /* The heat that was on, on the map it was on, built again: the marks so far,
   * whoever it is against, and the wave they were on from its start. */
  heatKey() {
    return [this.course.id, this.at.brk.size.id, this.mode, Boolean(this.shared)].join();
  }

  carryOn(was) {
    Object.assign(this, was.heat);
    this.wave = this.marks.length;
    if (!this.shared) {
      this.field.brk = this.at.brk;
      this.rivals = this.field.all;
      this.k = this.at.brk.set.length + this.wave;
    }
    this.nextWave(true);
  }

  /*
   * WHO IS IN THE NEXT HEAT, and the first wave of each of them. Behind the set
   * up page it is worked out `ms` at a time, so nothing waits for it at the
   * start; and whoever was met there is who turns up.
   */
  meet(ms = Infinity) {
    if (this.shared) {
      return;
    }
    const heats = this.prefs.last[this.mode];
    const each = (heats.length ? heats.reduce((a, b) => a + b, 0) / heats.length : FIRST_HEAT) / COUNT;
    const key = [this.course.id, this.at.brk.size.id, this.mode, each].join();
    if (!this.field || this.field.key !== key || this.field.n > 1) {
      const who = NAMES.map((q, i) => i);
      for (let i = 0; i < 3; i += 1) {
        const j = i + Math.floor(Math.random() * (who.length - i));
        [who[i], who[j]] = [who[j], who[i]];
      }
      const turn = Math.floor(Math.random() * RIVALS.length);
      this.field = new Field(this.at.brk, who.slice(0, 3), each, RIVALS.map((q, i) => RIVALS[(i + turn) % RIVALS.length]), 1 + Math.floor(Math.random() * 1e9));
      this.field.key = key;
      for (const R of this.field.all) {
        R.name = NAMES[R.who];
        R.kit = 1 + (R.who % (KITS.length - 1));
        R.seen = false;
      }
    }
    this.field.learn(1, [], ms);
  }

  /*
   * HOW MUCH OF ASSISTED'S HELP THERE IS (surfmodel.js): all of it for the
   * first three heats and for anybody still finding their feet, and less for
   * somebody the last three went well for. They are told the once.
   */
  thin() {
    const l = this.prefs.last.assist;
    this.net = this.old < 3 || l.length < LAST ? 1 : clamp((15 - l.reduce((a, b) => a + b, 0) / l.length) / 7, 0, 1);
    this.tellNet = this.mode === 'assist' && this.net < 0.7 && !this.prefs.told;
  }

  /* Which of the set wave k is. */
  nth(k) {
    const n = this.at.brk.set.length;
    return ((k % n) + n) % n;
  }

  /* The wave after this one, or in a room the next to come. */
  nextWave(first = false) {
    this.front = null;
    this.people.outside(false);
    this.eased = 1;
    this.crestUp = 0;
    const B = this.at.brk;
    /* On the rope long enough to look at it the first time, and by the second
     * wave of a heat they have: what there is to do then is let go. */
    const rope = this.shared ? TOW_FROM : (first ? TOW_FROM - (this.old ? 0 : 0.5) : ROPE_NEXT);
    const lead = (k) => k * B.period + B.raw.lineAt(k, B.towZ)[0] + rope * B.fall;
    if (this.shared) {
      let k = Math.floor(this.t / B.period) - 1;
      /* a round's first wave: on the rope through the count, up at GO */
      const go = (this.gateUntil - performance.now()) / 1000 - ROPE_S;
      while (lead(k) < this.t + Math.max(0.4, go)) {
        k += 1;
      }
      this.k = k;
      this.startAt = lead(k);
    } else {
      this.k += first ? 0 : 1;
      this.startAt = lead(this.k);
      this.t = this.startAt;
    }
    this.people.keep(this.k);
    /* (and on the rope for the last wave of every other heat, a whale) */
    /* the dolphins are on the second wave of a heat, or the third if nobody was
     * up long enough on that one for them to have come */
    this.podDue = this.wave === 0 || (this.podDue && !this.people.met);
    this.people.with(this.shared || !this.field ? null : this.field.all.map((R) => R.kit), this.wave > 0 && this.podDue, this.wave === COUNT - 1 && this.prefs.heats % 2 === 0);
    /* and a gull, after the first wave of one heat and the second of the next, or
     * the first after that which leaves somebody to land on */
    const S = this.people.self;
    S.gull = !this.shared && (this.wave === this.prefs.heats % 2 || (this.wave > 0 && S.gull === true));
    if (this.rival) {
      this.rival = null;
      this.wear(this.prefs.kit);
      this.people.filmCut();
    }
    /* one that was left half way, for the set up page in a room or a setting, is
     * surfed again from its start, and the film has it once */
    if (this.take.some((q) => q.w === this.wave)) {
      this.take = this.take.filter((q) => q.w !== this.wave);
    }
    this.model.on(B);
    this.model.reset(this.k, this.startAt);
    this.lesson.runs = (this.model.panel.run || 1) >= RUNS_PAY;
    this.lead = this.wanted();
    this.dot();
    this.model.mode = this.mode;
    this.model.net = this.net;
    this.card.reset();
    this.filled = false;
    this.shake = 0;
    this.state = this.t < this.startAt - 0.01 ? 'sit' : 'tow';
    this.acc = 0;
    this.off = null;
    this.look = null;
    this.goAt = 0;
    this.goZ = undefined;
    this.overMs = 0;
    /* when the picture goes, once that is known, by the same clock */
    this.leaveAt = -1;
    this.slow = 0;
    this.busyS = 0;
    this.pitS = 0;
    this.near = 0;
    this.held = true;
    this.heldKeys = true;
    this.lastTake = -1;
    if (!first && this.hud) {
      this.hud.heat.hidden = true;
    }
    this.say(tr(B.set[this.nth(this.k)].name), 1700, trf('Wave {0} of {1}', this.wave + 1, WAVES));
    if (this.tellNet && !this.setup) {
      this.tellNet = false;
      this.prefs.told = true;
      this.savePrefs();
      this.note = tr('You are getting good at this, so Assisted helps a little less now.');
      this.noteMs = 4200;
      this.flashMs = 0;
    }
  }

  /* The wave is over: what the panel gave it. */
  waveOver() {
    const m = this.model;
    const v = this.card.mark();
    this.marks.push(v);
    if (!this.shared) {
      /* (the others' is long worked out: this is for a machine that has not) */
      this.field.learn(this.marks.length, this.marks);
    }
    this.tellMs = 0;
    this.falls = (this.falls || 0) + (m.state === 'down' ? 1 : 0);
    const best = this.card.best();
    this.notes.push(best ? best.name : 'Nothing yet');
    this.state = 'over';
    this.overMs = 0;
    this.letGo = false;
    this.leaveAt = -1;
    const fell = m.state === 'down';
    this.fell = fell;
    /* (the cards as they go up and the shout for them are heard in `cardUp`) */
    this.judged = v >= SHOUTED ? { v, up: 0, ...judgesOf(v, this.t + this.wave) } : null;
    if (this.sound && !this.judged) {
      this.sound.event('mark');
    }
    const early = !fell && m.z < m.brk.zIn + 0.66 * (m.brk.zOut - m.brk.zIn);
    this.toldWhy = fell || early;
    if (this.toldWhy) {
      this.note = fell ? tr(NEXT_TIME[this.fault || m.why] || '').replace(/\{(\w+)\}/g, (a, k) => this.said(k)) : tr(m.u > 76 ? 'You went over the back. Turn down before the top.' : 'It ran away from you. Stay near the lip, where it is steep.');
      this.noteMs = 3600;
    }
    const steered = m.hands > 0.15;
    this.steered = this.steered || steered;
    mini({
      game: 'surf', kind: 'wave', track: this.course.id, mark: v, tube: this.card.tube, fell, made: m.made, size: this.at.brk.size.id, mode: this.mode,
    });
    this.won('on', {
      list: this.card.list, mark: v, tube: this.card.tube, fell, made: m.made, full: this.filled, size: this.at.brk.size.id, mode: this.mode, steered,
    });
    this.showHeat();
  }

  /* The cards go up one at a time, and then the mark comes down. */
  cardUp() {
    const J = this.judged;
    if (!J || J.up > 5 || this.overMs < (J.up < 5 ? CARD_MS + J.up * CARDS_MS : STAMP_MS)) {
      return;
    }
    J.up += 1;
    if (!this.sound) {
      return;
    }
    if (J.up <= 5) {
      this.sound.event('tick');
    } else {
      this.sound.event('mark');
      this.cheers(J.v >= 8);
    }
  }

  /* Whether the note is up. What to do about a fall is said once they are up
   * out of the water and sat on the board: over the fall it hid the fall, and
   * nobody reads while they are thrown about. Whoever is back on the rope
   * before that is told there, once the name of the wave has gone. */
  noteUp() {
    const m = this.model;
    return this.noteMs > 0 && !(this.state === 'over' && this.fell && m.state === 'down' && !(m.upS > 0.3 || m.downMs > 5200))
      && !(this.state === 'tow' && this.flashMs > 0);
  }

  /* Goals done by that, kept for the panel and said under the marks. */
  won(kind, what) {
    const got = this.goals.tell(kind, what);
    this.got.push(...got);
    this.fresh = got;
    return got;
  }

  /*
   * FRIENDS IN THE WATER. A room is one sea, so whoever else is on it is in
   * the same heat: each page says what its own surfer has been given, after
   * each wave and every few seconds for whoever has only just come, and the
   * table is everybody. The next best mark is called out as it lands.
   */
  water(dtMs) {
    if (!this.shared || !this.env.mates) {
      return;
    }
    this.tellMs -= dtMs;
    this.askMs -= dtMs;
    if (this.tellMs <= 0) {
      this.tellMs = TELL_MS;
      this.env.tellMarks(this.marks.map((v) => Math.round(v * 10)), this.prefs.kit);
    }
    if (this.askMs <= 0) {
      this.askMs = 700;
      const now = this.env.mates();
      let moved = now.length !== this.mates.length;
      for (const m of now) {
        const was = this.mates.find((q) => q.id === m.id);
        moved = moved || !was || was.marks.join() !== m.marks.join();
        if (was && m.marks.length > was.marks.length && this.noteMs <= 0) {
          this.note = `${m.name}: ${mark(m.marks[m.marks.length - 1] / 10)}`;
          this.noteMs = 2400;
        }
      }
      this.mates = now;
      if (moved && this.rows && !this.hud.panel.hidden) {
        this.rows.replaceChildren();
        this.table(this.rows, LISTED);
        /* and what was said of it: a friend still out there took the heat, and
         * the page went on calling this one the best in the water */
        this.result.place = this.standings().findIndex((q) => q.me) + 1;
        this.badge.textContent = this.slip();
      }
    }
  }

  /* WHAT THIS WAVE IS FOR, which is the only number anybody in a heat is
   * thinking of: what it takes to lead, or by how much they do. Said while there
   * is a wave to do something about it on. */
  wanted() {
    if (!this.marks.length) {
      return '';
    }
    /* the player goes last on each wave of the set, so what it takes is what it
     * takes: against marks still to come it was a promise nobody kept */
    const n = this.marks.length + 1;
    let [top, who] = [0, ''];
    for (const r of this.shared ? this.mates : this.rivals) {
      const { total } = heatOf(this.shared ? r.marks.map((v) => v / 10) : r.marks.slice(0, n));
      if (total > top) {
        [top, who] = [total, r.name];
      }
    }
    const mine = heatOf(this.marks).total;
    if (!top) {
      return '';
    }
    if (mine > top) {
      return trf('You lead by {0}', mark(mine - top));
    }
    const need = top - Math.max(...this.marks) + 0.1;
    /* and by whom: they went before this one, and the last table had them under
     * the player */
    return need <= 10 ? trf('{0} leads. You need {1}', who, mark(need)) : '';
  }

  /* The heat as it stands, after each wave. */
  standings() {
    const n = this.marks.length;
    const rows = [{ name: 'You', me: true, marks: this.marks }, ...(this.shared ? this.mates.map((r) => ({ name: r.name, marks: r.marks.map((v) => v / 10) })) : this.rivals.map((r) => ({
      /* (and not what somebody has only just gone out for: see showRival) */
      name: r.name, marks: r.marks.slice(0, this.rival && this.rival.who === r && !this.rival.told ? this.rival.on : n),
    })))];
    for (const r of rows) {
      const h = heatOf(r.marks);
      r.total = h.total;
      r.counted = h.counted;
    }
    return rows.sort((a, b) => b.total - a.total || (a.me ? -1 : 1));
  }

  /* `most` rows and no more, the player's own always among them with the place
   * they have: a room holds thirty, and the card stood taller than a phone. */
  table(host, most = CARDED) {
    const all = this.standings();
    const last = all.findIndex((r) => r.me) < most ? most : most - 1;
    all.forEach((r, i) => {
      if (i >= last && !r.me) {
        return;
      }
      const row = el('div', r.me ? 'is-me' : '');
      row.append(el('b', '', String(i + 1)), el('span', '', r.name));
      if (!r.me) {
        row.children[1].dataset.i18n = 'off';
      }
      for (let k = 0; k < WAVES; k += 1) {
        row.append(el('i', r.counted.includes(k) ? 'is-in' : '', r.marks[k] === undefined ? '' : mark(r.marks[k])));
      }
      row.append(el('em', '', mark(r.total)));
      host.append(row);
    });
  }

  /*
   * BETWEEN TWO WAVES: first what the last one was made of, then who is where.
   * `R` is the rival whose wave is on behind the table, and without one, in a
   * room with a while to wait, it is the heat so far.
   */
  showHeat(table = false) {
    const H = this.hud;
    if (!H) {
      return;
    }
    const R = this.rival;
    const v = R ? R.mark : (table ? heatOf(this.marks).total : this.marks[this.marks.length - 1]);
    H.heat.replaceChildren();
    const cards = !R && !table && Boolean(this.judged);
    H.heat.classList.toggle('is-judged', cards);
    H.box.classList.toggle('is-judged', cards);
    const big = el('div', 'surf-mark');
    const word = el('span', '', R ? trf(R.passes ? '{0} passes you' : (R.falls ? '{0} wipes out' : '{0}\'s best wave'), R.name) : (table ? 'Heat so far' : (this.fell && v < WELL ? 'WIPEOUT' : (v < 2 && !this.toldWhy ? 'MADE IT' : markSays(v)))));
    /* nobody is told that they are about to come off, or what they are about to
     * be given for it */
    big.append(el('b', '', R && !R.told ? '?' : mark(v)));
    if (R && !R.told) {
      const who = el('span', '', R.name);
      who.dataset.i18n = 'off';
      big.append(who);
    } else {
      big.append(word);
      big.classList.toggle('is-told', Boolean(R));
    }
    const right = el('div');
    if (table) {
      const rows = el('div', 'surf-rows');
      this.table(rows);
      right.append(rows);
      const why = R ? this.whyThat(R.who, R.on) : '';
      if (why) {
        right.append(el('p', 'surf-why', why));
      }
    } else {
      const J = this.judged;
      if (J) {
        const row = el('div', 'surf-judges');
        J.marks.forEach((q, i) => {
          const card = el('b', J.out.includes(i) ? 'is-struck' : '', mark(q));
          card.style.setProperty('--at', `${CARD_MS + i * CARDS_MS}ms`);
          row.append(card);
        });
        H.heat.style.setProperty('--stamp', `${STAMP_MS}ms`);
        right.append(row);
      }
      right.append(this.madeOf());
      for (const g of this.fresh.slice(0, 2)) {
        right.append(el('div', 'surf-goal is-done', g.says));
      }
    }
    H.heat.append(big, right);
    H.heat.hidden = false;
  }

  /* What they were after with it: how many they let go by for this one, or what
   * they had to have from it. */
  whyThat(R, on) {
    if (R.needs[on] > 1 && R.push[on] > 0.6) {
      return trf('Needed {0} and went for it', mark(Math.min(10, R.needs[on])));
    }
    const n = R.let[on];
    return n > 1 ? trf('They let {0} waves go by to wait for this one', n) : (n ? tr('They let one go by to wait for this one') : '');
  }

  /* The moves that made a mark, the best of them first and each with what it
   * added, what doing one again did not, and one thing to try. */
  madeOf() {
    const box = el('div', 'surf-made');
    const by = new Map();
    let lost = 0;
    for (const q of this.card.list) {
      if (q.kind === 'base') {
        continue;
      }
      const b = by.get(q.name) || { name: q.name, n: 0, plus: 0 };
      b.n += 1;
      b.plus += q.plus;
      by.set(q.name, b);
      lost += Math.max(0, (q.whole || q.plus) - q.plus);
    }
    const row = (name, v, cls = '') => {
      const d = el('div', cls);
      d.append(el('span', '', name), el('b', '', v));
      box.append(d);
    };
    const best = [...by.values()].filter((b) => b.plus >= 0.05).sort((a, b) => b.plus - a.plus).slice(0, 3);
    for (const b of best) {
      row(b.n > 1 ? `${moveOf(b.name)} x${b.n}` : moveOf(b.name), `+${mark(b.plus)}`);
    }
    if (!best.length) {
      row(tr('Nothing yet'), '');
    }
    if (lost >= 0.3) {
      row(tr('Lost on repeats'), mark(lost), 'is-lost');
    }
    /* somebody who has just come off is told why, over this, and one thing
     * at a time is enough */
    if (!this.toldWhy && !this.judged) {
      box.append(el('p', '', this.tryNext(lost)));
    }
    return box;
  }

  tryNext(lost) {
    const { card, model: m } = this;
    const has = (kind) => card.list.some((q) => q.kind === kind);
    if (m.hands < 0.15) {
      return TRY.steer;
    }
    if (lost > 0.8) {
      return TRY.mix;
    }
    if (this.near < 0.45 * m.ride) {
      return TRY.stay;
    }
    if (!has('tube') && this.pitS > 1) {
      return TRY.tube;
    }
    if (!has('run') && this.lesson.runs) {
      return TRY.run;
    }
    return has('turn') ? (has('air') ? TRY.more : TRY.air) : TRY.turn;
  }

  /* Where this device keeps its best: Ryujin Point's were here first. */
  bestKey(spot = this.course.id) {
    const at = spot === 'surf' ? '' : `${spot}:`;
    return `${at}${this.at.brk.size.id}.${this.mode}`;
  }

  finish() {
    const h = heatOf(this.marks);
    const key = this.bestKey();
    const was = this.bests[key] || 0;
    const pb = h.total > was;
    if (pb) {
      this.bests[key] = h.total;
      writeJson(BEST_KEY, this.bests);
    }
    this.prefs.heats += 1;
    if (this.mode === 'manual') {
      this.prefs.byHand += 1;
    }
    this.prefs.last[this.mode] = [...this.prefs.last[this.mode], h.total].slice(-LAST);
    this.savePrefs();
    const place = this.standings().findIndex((r) => r.me) + 1;
    this.result = {
      total: h.total, counted: h.counted, was, pb, place, mode: this.mode, best: this.bests[key] || 0, sizeId: this.at.brk.size.id, size: this.at.brk.size.name, top: this.top || 0, tube: this.tubeS || 0,
    };
    mini({
      game: 'surf', kind: 'heat', track: this.course.id, total: h.total, place, pb, size: this.at.brk.size.id, mode: this.mode, falls: this.falls, tube: this.tubeS || 0, alone: !this.shared,
    });
    this.won('heat', {
      total: h.total, place, alone: !this.shared, falls: this.falls, size: this.at.brk.size.id, mode: this.mode, steered: this.steered,
    });
    this.top = 0;
    this.tubeS = 0;
    this.state = 'done';
    this.flashMs = 0;
    this.noteMs = 0;
    if (this.hud) {
      this.hud.heat.hidden = true;
    }
    this.startEdit();
    this.showPanel();
    if (this.sound && place === 1 && !this.shared) {
      this.cheers(true);
    }
  }

  /* The one thing to say of a heat beside its mark. */
  slip() {
    const r = this.result;
    if (r.pb && r.was) {
      return `New best, up from ${mark(r.was)}`;
    }
    if (!this.shared) {
      return ['', 'You won the heat', 'Second in the heat', 'Third in the heat', 'Fourth in the heat'][r.place];
    }
    if (!this.mates.length) {
      return r.pb ? 'New best' : `Your best ${mark(r.was)}`;
    }
    const k = r.place % 10; /* there is no 21th */
    return ['', 'Best in the water', 'Second in the water', 'Third in the water'][r.place] || (r.place > 20 && k > 0 && k < 4 ? trf('Place {0}', r.place) : `${r.place}th in the water`);
  }

  /* The results, on the sheet every game has them on (src/ui/gamesheet.js):
   * where and how, the mark, the list, what the heat did, what is next, and
   * last the buttons. */
  showPanel() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const r = this.result;
    const P = H.panel;
    const big = make('h2', 'gs-title is-big', mark(r.total));
    this.badge = make('span', 'gs-badge', this.slip());
    big.append(this.badge);
    const rows = el('div', 'surf-rows');
    this.table(rows, LISTED);
    this.rows = rows;
    const board = el('div', 'ride-p-board', '');
    const facts = make('div', 'gs-facts');
    const fact = (k, v) => {
      if (v) {
        const c = el('div', '', k);
        c.prepend(el('b', '', v));
        facts.append(c);
      }
    };
    fact('Top speed', `${Math.round(r.top * 3.6)} km/h`);
    fact('In the barrel', `${r.tube.toFixed(1)} s`);
    fact('Best move', moveOf(this.notes[r.counted[0]] || ''));
    if (this.edit && this.edit.by.size) {
      const names = [...this.edit.by];
      fact('Filmed you', names.length > 2 ? trf('{0} and {1} more', names.slice(0, 2).join(', '), names.length - 2) : andOf(names));
    }
    /* what this heat did, then what there is to do next */
    const goals = el('div', 'surf-goals');
    goals.append(el('b', '', `Goals, ${this.goals.done.size} of ${GOALS.length}`));
    const did = this.got.slice(-2);
    for (const g of did) {
      goals.append(el('div', 'surf-goal is-done', g.says));
    }
    for (const g of this.goals.up().slice(0, 3 - Math.min(1, did.length))) {
      goals.append(el('div', 'surf-goal', g.says));
    }
    /* the other sizes are practice, and it is said where the list would be */
    if (this.env.board && r.sizeId !== COUNTS) {
      board.append(el('p', 'surf-practice', 'Practice waves, so this mark stays with you. Surf Heavy for a place on the list.'));
    }
    const acts = resultActs(P, {
      go: ['Surf again', () => this.restart()], setUp: () => this.setUp(), film: this.edit ? () => this.watch() : null,
      /* another of the surf's own spots, without going out through the menus */
      extra: this.canChangeTrack() ? ['Change track', () => this.changeTrack()] : null,
      quad: this.env.onFilm ? ['Film it', () => this.env.onFilm()] : null,
    });
    if (this.edit && this.env.canvas) {
      const more = acts.foot.lastChild;
      more.insertBefore(this.pageButton(), more.lastChild);
    }
    this.acts = acts;
    P.replaceChildren(make('span', 'gs-tag', listOf(this.course.name, r.size, MODE_NAMES[r.mode])), big, rows, board, facts, goals, acts.foot);
    P.hidden = false;
    P.scrollTop = 0;
    acts.open();
    P.scrollTop = 0;
    /* The panel's best heats, kept where the bikes' times are: in points, a
     * tenth of a mark each, and more of them is better. */
    if (this.env.board && r.best > 0 && r.sizeId === COUNTS) {
      this.env.board({
        host: board, splits: rows, course: listFor(this.course.id), mode: r.mode, own: 'Heat', best: { points: Math.round(r.best * 10), crashes: 0 }, run: Math.round(r.total * 10), fmt: (p) => mark(p / 10),
      });
    }
  }

  /* The heat as a page of manga, to keep, beside the film of it. */
  pageButton() {
    const b = make('button', 'surf-page', 'Manga page');
    b.type = 'button';
    b.addEventListener('click', () => {
      if (this.paged || !this.edit || this.screen) {
        return;
      }
      this.paged = true;
      const over = () => {
        const on = Boolean(this.paged);
        this.paged = null;
        if (on && this.state === 'done' && this.acts && this.hud && !this.hud.panel.hidden) {
          this.acts.open();
        }
      };
      import('./surfpage.js').then((m) => {
        if (this.paged === true && this.edit) {
          this.paged = m.heatPage(this, over);
        }
      }).catch((e) => {
        console.warn('surf: the page did not load', e);
        over();
      });
    });
    return b;
  }

  modeName(mode) {
    return MODE_NAMES[mode];
  }

  bestMove() {
    return this.notes[this.result.counted[0]] || '';
  }

  /* Whatever page is up is put away. */
  shutPages() {
    if (this.paged && this.paged.close) {
      const it = this.paged;
      this.paged = null;
      it.close();
    }
    this.paged = null;
    this.hands.shut();
    if (this.setup) {
      this.setup.close();
      this.setup = null;
      this.escape(false);
    }
    if (this.hud && !this.hud.panel.hidden) {
      this.hud.panel.hidden = true;
      closePadRow(this.hud.panel);
    }
  }

  /*
   * THE PAGE BEFORE THE FIRST HEAT, the shared one (src/ui/gamesheet.js):
   * what to surf, in what colours and with how much help. Behind it somebody
   * in those colours is on those waves. It is up on the way in and when it is
   * asked for, and never between one heat and the next.
   */
  setUp() {
    if (!this.hud || this.setup) {
      return;
    }
    if (this.screen) {
      this.unwatch();
    }
    this.shutPages();
    this.hud.heat.hidden = true;
    this.spot = this.course.id;
    this.wasMode = this.mode;
    if (!this.edit) {
      this.demo();
    }
    this.setup = new SetupSheet(this.hud.box, () => this.page(), {
      /* back to the results, while there are any, or to the room's sea */
      back: () => {
        if (!this.edit) {
          if (this.shared) {
            this.backIn();
            return true;
          }
          return false;
        }
        this.shutPages();
        this.showPanel();
        return true;
      },
      turned: () => {
        this.savePrefs();
        if (this.sound) {
          this.sound.event('tick');
        }
      },
    });
    this.escape(true);
  }

  /* From the page to the room's sea, which did not wait: the next wave there
   * is, in the same heat, or in a new one where the help is another now and
   * the marks so far are not of the same thing. */
  backIn() {
    if (this.edit || this.mode !== this.wasMode) {
      this.restart();
      return;
    }
    this.shutPages();
    this.people.filmCut();
    this.wave = this.marks.length;
    if (this.wave >= WAVES) {
      this.finish();
      return;
    }
    this.nextWave(true);
  }

  /* The yellow button: here, on another spot once its map is up, or what to
   * do about one that is not in this copy. */
  surf() {
    if (this.spot === this.course.id || !this.env.toTrack) {
      if (this.shared) {
        this.backIn();
      } else {
        this.restart();
        this.opens();
      }
      return;
    }
    if (locked('surf', this.spot)) {
      offer({ game: 'surf', track: this.spot }).then((v) => {
        if (v === 'free' && this.setup) {
          this.spot = tracksOf('surf').find((t) => !locked('surf', t.id)).id;
          this.setup.draw();
        }
      });
      return;
    }
    straight = true;
    this.prefs.spot = this.spot;
    this.savePrefs();
    this.env.toTrack(this.spot);
  }

  /* Escape on the page goes back to the results it came from, before the
   * shell has it for the pause; with none behind it, it is the pause. */
  escape(on) {
    if (typeof window === 'undefined') {
      return;
    }
    if (!this.onEscape) {
      this.onEscape = (e) => {
        if (e.code === 'Escape' && (this.edit || this.shared) && !this.paused && !this.busy() && !this.hands.paging) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.setup.key('Escape');
        }
      };
    }
    window[on ? 'addEventListener' : 'removeEventListener']('keydown', this.onEscape, true);
  }

  /* Change track, from the pause or the results: the set up page with its
   * track page over it, locked ones and their film among them. A room's sea
   * is the host's. */
  canChangeTrack() {
    return !this.shared && Boolean(this.env.toTrack && this.env.pickTrack);
  }

  /* From the pause the wave is picked already (Ui.changeTrack), and the set
   * up page comes with it chosen. From the results it is asked over them, so
   * Back is the results, and only another wave ends them. */
  changeTrack(picked = null) {
    if (!picked && this.state === 'done') {
      this.env.pickTrack('surf', { at: this.course.id, sheet: {} }).then((to) => {
        if (to && to.map !== this.course.id && this.state === 'done') {
          this.changeTrack(to);
        }
      });
      return;
    }
    this.setUp();
    if (!this.setup) {
      return;
    }
    if (picked) {
      this.spot = picked.map;
      this.setup.draw();
      return;
    }
    const row = this.page().rows.find((r) => r.name === 'Track');
    if (row && row.open) {
      row.open();
    }
  }

  page() {
    const id = this.at.brk.size.id;
    const best = this.bests[this.bestKey(this.spot)] || 0;
    const round = (list, now, d) => list[(list.indexOf(now) + d + list.length) % list.length];
    const kit = this.prefs.kit;
    /* Every spot there is, the ones that are not in this copy among them, and
     * the same lock and the same offer as every other game's. A room is on
     * the one its host picked. */
    const spots = this.shared || !this.env.toTrack ? [] : tracksOf('surf');
    const spot = spots.find((t) => t.id === this.spot);
    const shut = Boolean(spot) && locked('surf', spot.id);
    /* The arrows turn through the spots this copy may surf, as the track row
     * of every other game here does; the rest are on the page behind it. */
    const mine = spots.filter((t) => !locked('surf', t.id)).map((t) => t.id);
    return {
      tag: spot ? spot.name : this.course.name,
      title: 'Set up',
      line: spot ? spot.line : '',
      best: best ? `Your best heat here is ${mark(best)}` : '',
      say: id === COUNTS || this.shared ? '' : 'These waves are for practice. A place on the list is won on Heavy.',
      lists: { list: listFor(this.spot), way: this.mode },
      rows: [
        ...(spots.length > 1 ? [{
          name: 'Track',
          value: spot.name,
          small: shut ? 'On Steam' : spot.facts[0],
          turn: mine.some((t) => t !== this.spot) ? (d) => {
            this.spot = round(mine, this.spot, d);
          } : null,
          /* and all of them to look at, with their pictures */
          open: this.env.pickTrack ? () => this.env.pickTrack('surf', { at: this.spot, sheet: this.setup }).then((to) => {
            if (to && this.setup) {
              this.spot = to.map;
              this.setup.draw();
            }
          }) : null,
        }] : []),
        ...(this.shared ? [] : [{
          name: 'Waves', value: this.at.brk.sizes[id].name, small: SIZE_SAYS[id], turn: (d) => this.swell(round(SIZE_IDS, id, d)),
        }]),
        {
          name: 'Colours', value: KIT_NAMES[kit], paints: KITS.map((k) => `linear-gradient(90deg, ${css(k.suit)} 50%, ${css(k.board)} 50%)`), paint: kit, turn: (d) => this.wear(round(KITS.map((k, i) => i), kit, d)),
        },
        {
          name: 'Assists',
          value: MODE_NAMES[this.mode],
          small: this.mode === 'assist' && this.net < 0.7 ? MODE_SAYS.less : MODE_SAYS[this.mode],
          level: [this.mode === 'assist' ? 1 : 0, 1],
          turn: (d) => {
            this.mode = d > 0 ? 'assist' : 'manual';
          },
        },
        {
          name: 'Camera',
          value: CAM_NAMES[this.camMode] || CAM_NAMES.chase,
          turn: () => {
            this.camMode = this.camMode === 'board' ? 'chase' : 'board';
          },
        },
        ...(this.hasTouch && !standardPad() ? [] : [controlsRow(this.rig, null, () => this.controls(), this.hands.kind() === 'keys' && !this.rig.cfg.use && Boolean(this.env.keyboard) && !this.env.keyboard())]),
      ],
      go: { label: shut ? LOCKED_GO : 'Surf', act: () => this.surf() },
      more: this.env.onFilm ? [{ label: 'Film it', act: () => this.env.onFilm() }] : [],
      keys: this.controlsSaid(),
      howto: this.howTo(shut),
    };
  }

  /* Restart's word is a long one in some languages (Recommencer), and on a
   * phone held sideways the card ran under it, its Skip with it. */
  clearOfRestart() {
    const c = this.hud.learn;
    const b = this.againButton;
    if (!b) {
      return;
    }
    c.style.right = '';
    if (c.hidden) {
      return;
    }
    const card = c.getBoundingClientRect();
    const r = b.getBoundingClientRect();
    const over = card.right - r.left + 10;
    if (r.width && over > 0 && card.top < r.bottom) {
      c.style.right = `${Math.ceil(parseFloat(getComputedStyle(c).right) + over)}px`;
    }
  }

  /* Every button there is, and the lesson from its first card again, a press
   * from the set up page: the page every one of these games has (./lesson.js). */
  howTo(shut) {
    const pad = this.hands.pad();
    const kind = this.keyHands ? 'keys' : this.hands.kind();
    const who = kind !== 'keys' || this.keyHands ? kind
      : (this.hasTouch ? 'touch' : (this.env.keyboard && !this.env.keyboard() ? 'radio' : 'keys'));
    const again = this.rig.word('restart', kind);
    return {
      kind: kindName(who),
      list: () => bodyButtons(this.rig, 'surf', who, {
        restart: again && (who === 'pad' || who === 'stick') ? trf('Hold {0}', tr(again)) : '',
      }),
      learn: this.shared || shut ? null : () => {
        this.prefs[this.mode === 'manual' ? 'learntHand' : 'learnt'] = [];
        if (this.mode === 'manual') {
          this.prefs.learnt = [];
        }
        this.savePrefs();
        this.teach();
        this.surf();
      },
      /* as the other three games offer it, while there is a card to come */
      skip: this.shared || !this.lesson || this.lesson.over ? null : () => {
        this.lesson.skip();
        this.learnt();
      },
      change: this.hasTouch && !pad ? null : () => this.controls(),
    };
  }

  /* The Controls page, over the pause (`then`, main.js) or over the set up page. */
  controls(then) {
    const { setup } = this;
    this.hands.page(this.env.root || this.hud.box, then ? null : setup, () => {
      if (then) {
        then();
      } else if (setup && setup === this.setup) {
        setup.draw();
      }
    }, then && this.env.onPause);
  }

  /* The controls, for the hands this player has. */
  controlsSaid() {
    if (this.hasTouch) {
      return 'Drag on the left to steer. Speed lets go of the rope, then goes faster. Stall slows you for a barrel. Hold Pop and let go to jump.';
    }
    const H = this.hands;
    const kind = H.kind();
    if (H.own(kind)) {
      /* where they have put them, and not where they were */
      const keyed = kind === 'keys';
      const again = this.rig.word('restart', kind);
      return [
        this.rig.hints(kind, 'gas', 'brake', ...(keyed ? ['left', 'right'] : ['steer']), 'hand'),
        [this.rig.hints(kind, ...(keyed ? ['restart'] : []), 'view'), again && !keyed ? trf('Hold {0}: {1}', tr(again), tr('Start again')) : ''].filter(Boolean).join(', '),
      ].filter(Boolean).join('\n');
    }
    const g = standardPad();
    if (g && kind === 'pad' && !this.keyHands) {
      const F = padFaces(g);
      return trf('Left stick steers. RT lets go of the rope, then goes faster. LT slows you for a barrel. Hold {0} and let go to jump. RB is the camera, {1} held starts again.', F.a, F.y);
    }
    if (!this.keyHands && (this.env.keyboard && !this.env.keyboard())) {
      return 'Steer with the stick. Forward lets go of the rope, then goes faster. Back slows you for a barrel. Throttle up and let go to jump.';
    }
    return 'A and D steer. W lets go of the rope, then goes faster. S slows you for a barrel. Hold Space and let go to jump. V is the camera.';
  }

  /* The pilot's own colours, on their figure wherever this page draws it. */
  wear(i) {
    this.prefs.kit = Number.isInteger(i) && KITS[i] ? i : 0;
    this.people.wear(this.prefs.kit);
  }

  /* Another sea, picked on the page: a heat surfed on the last one is over. */
  swell(id) {
    if (this.shared || !SIZES[id]) {
      return;
    }
    this.prefs.size = id;
    this.at.setSize(id);
    this.edit = null;
    this.demo();
  }

  /*
   * What is going on behind the page: one of the lineup's own rides on these
   * waves, by a figure in the pilot's colours, from the bot quad.
   */
  demo() {
    this.state = 'page';
    this.rival = null;
    this.wear(this.prefs.kit);
    this.ridden = null;
    this.peeling = false;
    this.people.self.on = false;
    this.people.alone(false);
    this.people.with(null);
    this.people.filmCut();
    this.off = null;
    this.goAt = 0;
    /* and first of all, their own best wave here, if there is one on these */
    this.mine = this.shared ? null : unpackWave(myWave(this.course.id), this.at.brk);
  }

  /* The next of them there is, and none until one is known. */
  nextDemo() {
    const n = this.at.brk.set.length;
    const own = this.mine;
    this.mine = null;
    if (own) {
      let k = this.k + 1;
      while (this.nth(k) !== own.k) {
        k += 1;
      }
      this.showDemo(own, k);
      return;
    }
    const T = this.people.learnSome(DEMO_MS);
    let k = this.k + 1;
    while (k < this.k + 1 + n && !T[((k % n) + n) % n]) {
      k += 1;
    }
    const take = T[((k % n) + n) % n];
    if (!take) {
      return;
    }
    this.showDemo(take, k);
  }

  showDemo(take, k) {
    this.k = k;
    const from = k * this.at.brk.period;
    this.ridden = { take, end: from + take.from + (take.n - 1) / HZ - (take.made ? 1.5 : 3) };
    this.t = from + take.go + 1.2;
    this.people.keep(k);
    this.people.filmCut();
    this.off = null;
  }

  /* The wave itself going over, until there is somebody to be seen on it. */
  peel(dt) {
    const B = this.at.brk;
    const from = this.k * B.period;
    /* down the line, whichever way that is */
    const a = B.zIn + (B.zOut - B.zIn) * 0.26;
    let z = B.raw.peelZ(this.k, this.t);
    if (!this.peeling || z > B.zOut - (a - B.zIn)) {
      this.peeling = true;
      this.t = from + B.raw.lineAt(this.k, a)[0];
      z = a;
    }
    this.t += dt;
    this.along(z);
  }

  /* Behind the page in a room, the sea everybody is on: it goes on, and the
   * lens goes down the line with the last wave to have come in. */
  overSea() {
    const B = this.at.brk;
    this.t = this.shared();
    const a = B.zIn + (B.zOut - B.zIn) * 0.12;
    const k = Math.floor((this.t - B.raw.lineAt(0, a)[0]) / B.period);
    this.k = k;
    this.along(Math.max(a, Math.min(B.zOut, B.raw.peelZ(k, this.t))));
  }

  /* The lens out in front of wave k, by where it is breaking. */
  along(z) {
    const B = this.at.brk;
    const cam = this.cam;
    const x = B.crestX(this.k, this.t) - B.raw.bow(z + 20);
    this.useQuat = false;
    this.eyes = false;
    cam[0] = x + 30 + B.size.h * 1.6;
    cam[1] = 3.5 + B.size.h * 0.2;
    cam[2] = (z + 52) * B.dir;
    this.dry(cam, this.people.self, false, -1);
    cam[3] = x;
    cam[4] = B.size.h * 0.5;
    cam[5] = (z + 6) * B.dir;
    this.fov = 48;
  }

  playDemo(dt) {
    if (this.shared) {
      this.overSea();
      return;
    }
    if (!this.ridden || this.t + dt > this.ridden.end) {
      this.nextDemo();
      if (!this.ridden) {
        this.peel(dt);
        return;
      }
    }
    this.people.learnSome(DEMO_MS);
    if (this.people.learnt()) {
      this.meet(DEMO_MS);
    }
    this.t += dt;
    this.follow(dt, this.ridden.take, this.k);
  }

  /* One of the lineup's own rides on wave k, by the figure, from in front.
   * `fell` is how long ago they came off it, s, for one that is watched for
   * that: from nearer, and low till they have hit the water. */
  follow(dt, take, k0, fell) {
    const S = this.people.self;
    takeAt(take, this.at.brk, k0, this.t, S);
    S.k = k0;
    S.claim = false;
    S.since = this.t - k0 * this.at.brk.period - take.go;
    S.z0 = S.z;
    this.useQuat = false;
    this.eyes = false;
    /* out in front of them and off the wave, with the lip coming after */
    const cam = this.cam;
    const cut = !this.off || this.of !== take;
    this.of = take;
    if (!this.off) {
      this.off = [S.x, S.y, S.z];
    }
    const k = dt > 0 ? 1 - Math.exp(-dt * 2.2) : 0;
    this.off[0] += (S.x - this.off[0]) * k;
    this.off[1] += (S.y - this.off[1]) * k;
    this.off[2] = S.z;
    /* and in at the mouth of it while they are in a barrel: from out there the
     * lip is between them and the lens */
    const o = 0.82 + this.at.brk.size.h * 0.014;
    this.deep = dt > 0 && !cut ? this.deep + ((S.tube ? 1 : 0) - this.deep) * k : (S.tube ? 1 : 0);
    const near = fell === undefined ? 1 : 0.62;
    const out = 11 * near;
    const up = 2.6 * near;
    cam[0] = this.off[0] + out + (S.x + 5.2 * o - this.off[0] - out) * this.deep;
    cam[1] = this.off[1] + up + (S.y + 0.2 * o - this.off[1] - up) * this.deep;
    cam[2] = S.z + (13 * near + (8.8 * o - 13 * near) * this.deep) * this.at.brk.dir;
    /* and up over the white of it once they are under that */
    this.sunk = dt > 0 && !cut ? this.sunk + ((S.state === DOING.down && !(fell < 0.9) ? 1 : 0) - this.sunk) * Math.min(1, k * 2) : 0;
    cam[0] += 5 * this.sunk;
    cam[1] += (3 + 0.45 * this.at.brk.size.h) * this.sunk;
    cam[2] += 4 * this.sunk * this.at.brk.dir;
    /*
     * AND ON IN FRONT OF THE WAVE that has them. They stop where they went in
     * and it does not: it came over the lens, which went up through it, and the
     * last second of a fall was the back of a lip (Hundred Mile Bank).
     */
    if (cut || !(fell > 0)) {
      this.ahead = cam[0];
    } else {
      this.ahead += this.at.brk.speed * dt;
      cam[0] = Math.max(cam[0], this.ahead);
    }
    this.dry(cam, S, false, cut ? -1 : dt);
    const into = this.within(S, cam, cut ? -1 : dt);
    cam[3] = S.x;
    /* above the card that says who it is, where there is one */
    const w = fell > 0 ? 0.3 * Math.min(1, fell / 0.5) : 0;
    cam[4] = S.y * (0.7 + w) + this.off[1] * (0.3 - w) + (this.state === 'rival' ? -1.8 : 1.4);
    cam[5] = S.z - this.at.brk.dir;
    if (this.state === 'rival') {
      /* and no further up than that: at the foot of a tall wave they were
       * against the top of it, over half a picture of dark water */
      const mid = Math.atan2(S.y + S.ny * 0.9 - cam[1], Math.hypot(S.x + S.nx * 0.9 - cam[0], S.z - cam[2])) - Math.atan(HIGHEST * Math.tan((24 * Math.PI) / 180));
      cam[4] = Math.max(cam[4], cam[1] + Math.tan(mid) * Math.hypot(cam[3] - cam[0], cam[5] - cam[2]));
    }
    /* (in there it is their middle, over the card) */
    cam[4] += (S.y + S.ny * 0.9 + (this.state === 'rival' ? -0.5 : 0.1) - cam[4]) * into;
    this.fov = 48 + 20 * into;
  }

  /*
   * IN THERE WITH THEM. The mouth of a barrel is where it is looked into from,
   * and somebody four metres inside of one is behind the curtain from there: the
   * best wave of a heat, a six second barrel, was two seconds of white water
   * with a mark on it (Foghorn Ledge, 2026-12-25). So while there is water in
   * the way the lens is in under the lip in front of them, wherever of these
   * there is room for it and nothing between, and it is out again as they are.
   * How much of the way in it is comes back, 0 to 1.
   */
  within(S, cam, dt) {
    const cut = dt < 0;
    const I = this.inn || (this.inn = { k: 0, to: -1, blind: 0, ask: -1, at: [0, 0, 0] });
    if (cut) {
      I.k = 0;
      I.to = -1;
      I.blind = 0;
    }
    const sees = (x, y, z, room) => {
      const B = this.at.brk;
      if (room && (B.depth(x, y - 0.2, z, this.t).wet || B.depth(x, y + 0.2, z, this.t).wet)) {
        return false;
      }
      const dx = S.x + S.nx * 0.9 - x;
      const dy = S.y + S.ny * 0.9 - y;
      const dz = S.z + S.nz * 0.9 - z;
      for (let j = 1; j < 11; j += 1) {
        if (B.depth(x + (dx * j) / 11.5, y + (dy * j) / 11.5, z + (dz * j) / 11.5, this.t).wet) {
          return false;
        }
      }
      return true;
    };
    const { dir } = this.at.brk;
    const at = (q) => sees(S.x + q[0], S.y + q[1], S.z + q[2] * dir, true);
    if (S.tube) {
      I.blind = sees(cam[0], cam[1], cam[2], false) ? Math.max(0, I.blind - Math.abs(dt)) : I.blind + (cut ? 1 : dt);
      if (I.blind > 0.08 && !(I.to >= 0 && at(IN_THERE[I.to]))) {
        /* (a few of them a picture, for they are asked of the sea; and where
         * there is none it stays where it was: the lip is down) */
        for (let n = cut ? IN_THERE.length : 5; n > 0; n -= 1) {
          I.ask = (I.ask + 1) % IN_THERE.length;
          if (at(IN_THERE[I.ask])) {
            I.to = I.ask;
            I.ask = -1;
            break;
          }
        }
      }
    }
    const want = S.tube && I.to >= 0 && I.blind > 0 ? 1 : 0;
    if (I.to >= 0) {
      const q = IN_THERE[I.to];
      const by = cut || I.k < 0.01 ? 1 : 1 - Math.exp(-dt * 5);
      for (let i = 0; i < 3; i += 1) {
        I.at[i] += (q[i] - I.at[i]) * by;
      }
    }
    I.k = cut ? want : I.k + (want - I.k) * (1 - Math.exp(-dt * (want ? 9 : 3.5)));
    if (I.k > 0.002) {
      cam[0] += (S.x + I.at[0] - cam[0]) * I.k;
      cam[1] += (S.y + I.at[1] - cam[1]) * I.k;
      cam[2] += (S.z + I.at[2] * dir - cam[2]) * I.k;
    }
    return I.k;
  }

  /* ---------------------------------------------------------------- */
  /* What the surfer can change                                        */
  /* ---------------------------------------------------------------- */

  savePrefs() {
    writeJson(PREF_KEY, {
      spot: this.prefs.spot, mode: this.mode, size: this.prefs.size, cam: this.camMode === 'board' ? 'board' : 'chase', heats: this.prefs.heats, kit: this.prefs.kit, learnt: this.prefs.learnt || [], learntHand: this.prefs.learntHand || [], byHand: this.prefs.byHand, last: this.prefs.last, told: Boolean(this.prefs.told),
    });
  }

  setSize(id) {
    if (this.shared || !SIZES[id]) {
      return;
    }
    this.prefs.size = id;
    this.at.setSize(id);
    this.savePrefs();
    this.restart();
  }

  /* What the pause page's rows are set to now, by what each one does. */
  pauseValues() {
    const f = this.camMode === 'friend' ? this.filmers.get(this.friend) : null;
    return {
      'ride-cam': f ? f.name : CAM_NAMES[this.camMode] || CAM_NAMES.chase,
      'ride-mode': MODE_NAMES[this.mode],
      'ride-size': this.at.brk.size.name,
    };
  }

  nextSize() {
    this.setSize(SIZE_IDS[(SIZE_IDS.indexOf(this.at.brk.size.id) + 1) % SIZE_IDS.length]);
  }

  setMode(mode) {
    this.mode = mode === 'manual' ? 'manual' : 'assist';
    this.savePrefs();
    this.restart();
    this.say(tr(MODE_NAMES[this.mode]), 1200);
  }

  toggleMode() {
    this.setMode(this.mode === 'assist' ? 'manual' : 'assist');
  }

  /* The bot quad, the board, then in a room each filmer's own camera. */
  toggleCam() {
    const live = this.live();
    if (this.camMode === 'chase') {
      this.camMode = 'board';
    } else {
      const i = this.camMode === 'friend' ? live.findIndex((f) => f.id === this.friend) + 1 : 0;
      if (i < live.length) {
        this.camMode = 'friend';
        this.friend = live[i].id;
        this.say(trf('{0}\'s camera', live[i].name), 900);
        return;
      }
      this.camMode = 'chase';
    }
    this.off = null;
    this.look = null;
    this.savePrefs();
    this.say(tr(this.camMode === 'chase' ? 'Bot quad cam' : 'Board cam'), 800);
  }

  toggleSteady() {}

  toggleGhost() {}

  busy() {
    const at = typeof document === 'undefined' ? null : document.activeElement;
    return Boolean((at && /^(INPUT|SELECT|TEXTAREA)$/.test(at.tagName)) || (this.env.busy && this.env.busy()));
  }

  key(code) {
    if (this.busy()) {
      return true;
    }
    if (this.setup) {
      return this.setup.key(code);
    }
    /* the results answer as every game's do (src/ui/padkeys.js) */
    if (this.hud && !this.hud.panel.hidden && padRowKey(code)) {
      return true;
    }
    return this.does(this.rig.canon(code));
  }

  /* On the water, by the key a thing came on. */
  does(code) {
    switch (code) {
      case 'KeyR':
        this.restart();
        return true;
      case 'Enter':
      case 'NumpadEnter':
        if (this.state === 'rival') {
          this.nextWave();
        }
        return true;
      case 'KeyV':
        this.toggleCam();
        return true;
      case 'KeyM':
        this.toggleMode();
        return true;
      default:
        return false;
    }
  }

  /* Whether the set up page is what is up: the pause over it has no run to
   * start again and no set up to go to. */
  onSetUp() {
    return Boolean(this.setup);
  }

  restart() {
    this.hands.still();
    if (this.screen) {
      this.screen.dispose();
      this.screen = null;
    }
    if (this.shared) {
      this.t = this.shared();
    }
    this.people.filmCut();
    this.newHeat();
  }

  /* ---------------------------------------------------------------- */
  /* The hands                                                         */
  /* ---------------------------------------------------------------- */

  read(ch) {
    const st = this.sticks;
    const H = this.hands;
    const keyboard = Boolean(this.env.keyboard) && this.env.keyboard();
    /* what nothing else may surf with, where the surfer has said so */
    const lock = H.locked();
    const k = H.keys((!lock || lock === 'keys') && this.env.keys ? this.env.keys() : null);
    if (k.any || this.keyHands || lock === 'keys') {
      /* the keyboard's hands until a stick is moved: the quad's channels
       * follow the same keys and would answer twice */
      this.keyHands = true;
      const way = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      if (way !== this.keyWay) {
        this.keyWay = way;
        this.keyFrom = this.t;
      }
      st.steer = this.mode === 'manual' ? keyHand(way, this.t - this.keyFrom) : way;
      st.drive = k.up ? 1 : 0;
      st.stall = k.down ? 1 : 0;
      st.pop = k.hand;
      if (!k.any && lock !== 'keys' && ((this.env.keyboard && !keyboard) || H.moved())) {
        this.keyHands = false;
      }
    } else {
      const P = H.read();
      this.pad = H.at;
      if (H.deaf(keyboard) || H.from === 'stick' || (P && H.rightOwn)) {
        st.steer = 0;
        st.drive = 0;
        st.stall = 0;
        st.pop = false;
      } else {
        st.steer = Math.abs(ch.roll) > 0.04 ? clamp(ch.roll, -1, 1) : 0;
        this.stickSeen = this.stickSeen || Math.abs(ch.roll) > 0.3 || Math.abs(ch.pitch) > 0.3;
        st.drive = ch.pitch < -0.12 ? Math.min(1, -ch.pitch * 1.15) : 0;
        st.stall = ch.pitch > 0.12 ? Math.min(1, ch.pitch * 1.15) : 0;
        if (ch.throttle < 0.55) {
          this.legs = true;
        }
        st.pop = Boolean(this.legs) && ch.throttle > 0.7;
      }
      if (P) {
        this.padHands(st, P);
      }
    }
    if (this.hasTouch) {
      const T = this.touch;
      if (T.steer || T.drive || T.stall || T.pop) {
        st.steer = T.steer;
        st.drive = T.drive ? 1 : 0;
        st.stall = T.stall ? 1 : 0;
        st.pop = T.pop;
      }
    }
    /* A key for the weight back, in Manual, is a foot: half of it as it goes
     * down and all of it if it is meant. All at once, at the bottom of a small
     * steep one, it stopped the board in half a second, and the water took
     * whoever had only meant to wait up and over with it. In the air it is a
     * flip, and at once. */
    if (!k.down && !(this.hasTouch && this.touch.stall)) {
      this.footFrom = this.t;
    } else if (this.mode === 'manual' && this.model.state === 'ride') {
      st.stall = keyHand(1, this.t - this.footFrom);
    }
    /* A key still down from the last wave does not let go of the next rope, till
     * it has been down so long that it is meant: a child who is told W, and has
     * it down already, only holds it harder. */
    if (this.held) {
      if ((st.drive > 0 || st.pop) && !(this.state === 'tow' && this.t - this.startAt > MEANT_S)) {
        st.drive = 0;
        st.pop = false;
      } else {
        this.held = false;
      }
    }
    /* the model rides every wave as a right */
    st.steer *= this.model.dir;
    return st;
  }

  /*
   * A game pad, held as in every game on the ground: the left stick steers,
   * the right trigger goes and the left one slows, A is the legs. The right
   * stick still does what the quad's does, for whoever came from flying.
   */
  padHands(st, P) {
    if (P.x !== 0) {
      st.steer = P.x;
    }
    st.drive = Math.max(st.drive, P.gas);
    st.stall = Math.max(st.stall, P.stop);
    /* the left stick is the quad's throttle too, and pushing it is no jump */
    st.pop = P.hand;
    if (P.x !== 0 || P.gas > 0 || P.stop > 0 || P.hand) {
      this.stickSeen = true;
    }
  }

  /*
   * THE LEAD CAME OUT, or the battery ran down: the wave waits, as it does for
   * Esc, and once it goes on it is said who has the board. It used to go on with
   * nobody's hands on it and nobody told. A room waits for nobody, and there it
   * is only said. Whoever has taken up the keys has only changed their mind, and
   * a browser leaves a pad out for a frame now and then, so one frame is nothing.
   */
  leadOut(dtMs, paused) {
    const from = this.hands.from || (this.stickSeen && this.env.keyboard && !this.env.keyboard() ? 'radio' : '');
    if (this.keyHands || from) {
      this.withWhat = this.keyHands ? '' : from;
      this.withoutMs = 0;
    } else if (this.withWhat) {
      this.withoutMs += dtMs;
      if (this.withoutMs > LEAD_MS) {
        this.withWhat = '';
        this.unplugged = this.state !== 'done';
        if (this.unplugged && !paused && !this.setup && !this.edit && !this.shared && (this.state === 'tow' || this.state === 'ride') && this.env.pause) {
          this.env.pause();
          return;
        }
      }
    }
    if (this.unplugged && !paused && (this.state === 'tow' || this.state === 'ride')) {
      this.unplugged = false;
      if (!from) {
        /* and what is asked of them is asked in keys */
        this.keyHands = !this.hasTouch;
        this.note = tr('Controller unplugged. The keys surf now');
        this.noteMs = 5000;
      }
    }
  }

  /* Its buttons that are a press: the camera, and the heat again for Y held.
   * One that was down when a page went is not one. */
  padPress(dtMs, off) {
    const H = this.hands;
    if (this.keyHands || !H.from) {
      H.forget();
      this.padY = -1;
      return;
    }
    const hits = H.take();
    if (off) {
      this.padY = -1;
      if (hits & HIT.pause && this.paused && this.env.menu && !H.paging) {
        /* a button of the surfer's own that paused it goes on again */
        this.env.menu('Escape');
      }
      return;
    }
    if (hits & HIT.view) {
      this.toggleCam();
    }
    if (hits & HIT.help) {
      this.toggleMode();
    }
    if (hits & HIT.pause && this.env.pause) {
      this.env.pause();
    }
    if (!H.out.again) {
      this.padY = 0;
    } else if (this.padY >= 0) {
      this.padY += dtMs;
      if (this.padY > 450) {
        this.padY = -1;
        this.restart();
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* Who is filming                                                    */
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

  /* Whose lens has the surfer, a person's before a bot's, or null. */
  inFrame(x, y, z) {
    let best = null;
    let most = Infinity;
    for (const f of this.filmers.values()) {
      const dx = x - f.x;
      const dy = y - f.y;
      const dz = z - f.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < FILM_NEAR || d > FILM_FAR) {
        continue;
      }
      this.fv.set(0, 0, -1).applyQuaternion(this.fq.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(f.q));
      if ((this.fv.x * dx + this.fv.y * dy + this.fv.z * dz) / d < FILM_COS) {
        continue;
      }
      const w = d + (f.bot ? 1000 : 0);
      if (w < most) {
        most = w;
        best = f;
      }
    }
    return best;
  }

  /* Through a filmer's own lens, brought most of the way round to them. */
  through(x, y, z, q, bot, tx, ty, tz) {
    const cam = this.cam;
    cam[0] = x;
    cam[1] = y;
    cam[2] = z;
    cam[3] = tx;
    cam[4] = ty;
    cam[5] = tz;
    this.useQuat = true;
    this.eyes = false;
    this.fov = FOV_FRIEND;
    this.quat.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(q);
    this.fm.lookAt(this.v3.set(x, y, z), this.fv.set(tx, ty, tz), UP);
    this.fl.setFromRotationMatrix(this.fm);
    const off = this.quat.angleTo(this.fl);
    this.quat.slerp(this.fl, bot ? 1 : (off < 1.25 ? 0.6 : 0));
    /* the glass is on the front of their quad: from its middle the picture
     * had its own frame and props in it */
    this.v3.set(0, 0, -LENS_AHEAD).applyQuaternion(this.quat);
    cam[0] += this.v3.x;
    cam[1] += this.v3.y;
    cam[2] += this.v3.z;
  }

  /* Where the surfer is and which way they are, in the world: the model rides
   * a left as the right it is in a mirror. */
  seen(m) {
    const q = this.W;
    const d = m.dir;
    q.x = m.x;
    q.y = m.y;
    q.z = m.z * d;
    q.fx = m.fx;
    q.fy = m.fy;
    q.fz = m.fz * d;
    q.nx = m.nx;
    q.ny = m.ny;
    q.nz = m.nz * d;
    q.vx = m.vx;
    q.vy = m.vy;
    q.vz = m.vz * d;
    q.crouch = m.crouch;
    q.lean = m.lean * d;
    /* what is asked of them, which the body does before the board can */
    q.want = (m.want || 0) * d;
    q.sent = (m.sent || 0) * d;
    q.stall = m.quit || 0;
    q.drive = m.gas || 0;
    q.yaw = (m.yaw || 0) * d;
    q.rel = m.rel;
    q.u = m.u;
    q.board = null;
    if (m.state === 'down') {
      /* and the board, which is somewhere of its own */
      this.loose = this.loose || new Float64Array(9);
      this.loose.set(m.fall.at);
      for (let i = 2; i < 9; i += 3) {
        this.loose[i] *= d;
      }
      q.board = this.loose;
    }
    return q;
  }

  /* As the room is told of it: a place on a wave (src/maps/surf/wire.js). */
  wire() {
    const m = this.model;
    const w = this.sent;
    if (!this.edit) {
      const q = this.seen(m);
      w.x = toWire(this.at.brk, m.k, m.x, this.t);
      w.y = m.y;
      w.z = q.z;
      this.fm.fromArray(this.basis(q));
      this.fq.setFromRotationMatrix(this.fm);
      w.qx = this.fq.x;
      w.qy = this.fq.y;
      w.qz = this.fq.z;
      w.qw = this.fq.w;
      w.air = m.state === 'air';
      w.down = m.state === 'down';
      w.grab = m.state === 'air' && m.gripped;
      /* Sat waiting, they are where they sit, off the crest that is nearest:
       * a friend saw them stood on their next wave, a long way out, all the
       * while. (src/maps/surf/surfers.js guestPut() has them sit.) */
      const S = this.people.self;
      if (this.state === 'sit' && S.sat) {
        w.x = satWire(this.at.brk, m.k, S.x, this.t);
        w.y = S.y;
        w.z = S.z;
        this.fq.setFromRotationMatrix(this.fm.fromArray(this.basis(S)));
        w.qx = this.fq.x;
        w.qy = this.fq.y;
        w.qz = this.fq.z;
        w.qw = this.fq.w;
      }
    }
    /* with a page up, or looking at their film, there is nobody on that wave:
     * they are sent from under the sea, where nobody is drawn */
    if (this.edit || this.setup) {
      w.y = OFF_SEA;
      w.air = false;
      w.down = false;
    }
    return w;
  }

  basis(m) {
    const E = this.els || (this.els = new Float64Array(16));
    const zx = m.fy * m.nz - m.fz * m.ny;
    const zy = m.fz * m.nx - m.fx * m.nz;
    const zz = m.fx * m.ny - m.fy * m.nx;
    E.set([m.fx, m.fy, m.fz, 0, m.nx, m.ny, m.nz, 0, zx, zy, zz, 0, 0, 0, 0, 1]);
    return E;
  }

  /* A room's round: a fresh heat, off the next wave after GO. */
  gate(at) {
    this.gateUntil = at;
    this.restart();
  }

  /* ---------------------------------------------------------------- */
  /* The frame                                                         */
  /* ---------------------------------------------------------------- */

  frame(dtMs, ch, paused) {
    const st = this.read(ch);
    const dt = Math.min(100, dtMs) / 1000;
    this.paused = paused;
    /* a pad shakes for whoever is on a board and for nobody else */
    this.hands.live = !paused && !this.edit && !this.setup && (this.state === 'tow' || this.state === 'ride' || this.state === 'over');
    if (!this.hands.live) {
      this.hands.still();
    }
    if (this.hud) {
      this.hud.box.classList.toggle('is-paused', paused);
    }
    if (this.shared) {
      const now = performance.now();
      this.wall = this.wallAt ? Math.min(2, (now - this.wallAt) / 1000) : 0;
      this.wallAt = now;
      this.pace += (Math.min(1, this.wall) - this.pace) * 0.15;
    }
    this.water(dtMs);
    this.padPress(dtMs, paused || Boolean(this.edit || this.setup) || this.busy());
    this.leadOut(dtMs, paused);
    if (this.edit) {
      if (this.snap) {
        this.snap.snapped();
      } else {
        this.playEdit(paused ? 0 : dt);
      }
      this.hear(dtMs, paused || this.edit.rate === 0);
      this.paint();
      return;
    }
    if (this.setup) {
      this.playDemo(paused ? 0 : dt);
      this.hear(dtMs, paused);
      this.paint();
      return;
    }
    /* THE OTHERS' NEXT WAVE, a little of it a frame while nobody is surfing:
     * once a wave is well over, and till this player lets go of the rope. */
    if (!this.shared && (this.state === 'sit' || this.state === 'tow' || this.state === 'rival' || (this.state === 'over' && this.overMs > 900))) {
      this.field.learn(Math.min(WAVES, this.marks.length + 1), this.marks, clamp(dtMs * HEAT_SHARE, HEAT_MS, 4));
    }
    if (this.state === 'rival') {
      if (!paused) {
        this.playRival(dt, st);
      }
      this.aside = 0;
      this.above = 0;
      this.hear(dtMs, paused);
      this.paint();
      return;
    }
    if (this.state === 'sit' && !this.shared && !paused && (st.drive > 0 || st.pop)) {
      /* (and that press is spent: it does not let go of the rope as well) */
      this.t = this.startAt;
      this.held = true;
      st.drive = 0;
      st.pop = false;
    }
    if (!paused || this.shared) {
      this.advance(dt, st);
      this.flashMs -= dtMs;
      this.pumpMs -= dtMs;
      if (!this.lesson.over && this.state !== 'sit') {
        const m = this.model;
        if (this.lesson.look(dt, m, m.brk.lineAt(m.k, m.z + 24)[2], this.did, st)) {
          this.learnt();
          if (this.sound) {
            this.sound.event('tick');
          }
        }
      }
      this.did.length = 0;
      if (this.noteUp()) {
        this.noteMs -= dtMs;
      }
      this.buzz();
    }
    if (this.state !== 'rival') {
      this.show();
      if (!paused) {
        this.rain();
      }
      this.lens(paused ? 0 : dt, false);
    }
    const card = this.state === 'over' && this.roomy && this.roomy.matches ? ASIDE * (this.at.brk.dir < 0 ? 1.25 : 1) : 0;
    /* (on a wave that breaks to the right they are on the card's own side) */
    /* and where there is no room beside the card they are over it: a phone had
     * its score, and nobody to be seen who had got it */
    const over = this.state === 'over' && this.squat && this.squat.matches ? ABOVE : 0;
    this.above += (over - this.above) * (over ? 1 - Math.exp(-dt * 3) : 1);
    this.aside += (card - this.aside) * (card ? 1 - Math.exp(-dt * (this.at.brk.dir < 0 ? 5.5 : 3)) : 1);
    this.hear(dtMs, paused);
    this.paint();
  }

  /* How fast the sea goes, of its own speed: all of it, but for a fall that is
   * being seen from in front, till they are in. Never in a room, where it is everybody's. */
  ease(dt) {
    const Q = this.front;
    const m = this.model;
    let to = 1;
    if (Q && !this.shared && m.state === 'down' && this.lensLevel === null && !this.gone && Q[7] < EASED_S && !(m.wet && m.wetS > 0.05)) {
      const b = m.fall.body;
      const fall = b.y - this.at.brk.depth(b.x, b.y, b.z, this.t).under;
      if (m.wet || Q[7] > 0 || fall < Math.max(1, -b.vy) * HITS_IN) {
        to = EASED;
        Q[7] += dt;
      }
    }
    this.eased += (to - this.eased) * (1 - Math.exp(-dt * 14));
    if (to === 1 && this.eased > 0.98) {
      this.eased = 1;
    }
    return this.eased;
  }

  /* The sea goes on by dt, and the surfer with it. */
  advance(dt, st) {
    if (this.shared) {
      /* on the room's clock: nudged, or after a hitch caught up with, and
       * jumped only where it is too far off for that or there is no wave to
       * lose by it */
      if (this.pace > SLOW_PAGE) {
        dt = Math.max(dt, this.wall);
      }
      const off = this.shared() - (this.t + dt);
      const idle = this.state === 'over' || this.state === 'done' || (this.state === 'sit' && this.t + off < this.startAt);
      if (Math.abs(off) > (idle ? 0.5 : LATE_MOST)) {
        this.t += off;
        if (!idle) {
          this.nextWave(true);
          this.note = tr('Your game stopped for a moment and that wave went by. Take this one.');
          this.noteMs = 4200;
          this.flashMs = 0;
        }
      } else {
        dt += clamp(off * (Math.abs(off) > 0.12 ? 1 : 0.04), -dt * CATCH_UP, dt * CATCH_UP);
      }
    }
    const m = this.model;
    dt *= this.ease(dt);
    const from = this.t;
    this.t += dt;
    if (this.state === 'sit') {
      if (this.t < this.startAt) {
        return;
      }
      this.state = 'tow';
      /* (behind the page that wipes across: a cut, and not a lens on its way) */
      this.off = null;
      this.look = null;
      this.acc = this.t - this.startAt;
    } else {
      this.acc += dt;
    }
    let at = Math.max(from, this.t - this.acc);
    while (this.acc >= SURF_STEP) {
      this.acc -= SURF_STEP;
      m.step(SURF_STEP, st, at);
      at += SURF_STEP;
      if (m.event) {
        this.happen(m.event, at);
      }
      if (m.tricks.length) {
        this.scored(m.tricks);
        m.tricks.length = 0;
      }
      if (this.state === 'tow' && m.state !== 'tow') {
        this.state = 'ride';
      }
      if (this.state === 'ride') {
        this.top = Math.max(this.top || 0, m.speed);
        const c = this.card;
        if (m.tube > 0 || m.state === 'air') {
          c.hold(m.ride);
        }
        if (m.tube > 0) {
          this.tubeS = (this.tubeS || 0) + SURF_STEP;
        }
        if (m.state === 'ride' || m.state === 'air') {
          this.feel(SURF_STEP, st);
        }
        /* the end of the line, said to anybody it could shut on, and not over
         * what they have just been given for the barrel before it */
        if (this.toldLast !== m.k && m.z > m.brk.last && m.ph > -0.9 && !(this.given && this.flashMs > 250)) {
          this.toldLast = m.k;
          this.say(tr('Shutting down!'), 1200, tr('Get out in front'));
        }
        /* and with a few seconds of it left and room to use them, a word that
         * they are there: they were spent stood still, waiting for it to end */
        const left = m.brk.zOut - m.z;
        if (this.toldEnd !== m.k && m.state === 'ride' && !m.tube && left < 44 && left > 26 && m.ph < -0.5 && m.ph > -3 && this.flashMs < 100) {
          this.toldEnd = m.k;
          this.say(tr('One more!'), 1300, tr('Throw it round at the top'));
        }
      }
    }
    this.record(at);
    if (this.state === 'ride' && (m.state === 'down' || m.state === 'out') && m.downMs > 500) {
      this.waveOver();
    }
    if (this.state === 'over') {
      this.overMs += dt * 1000;
      this.cardUp();
      /* after a fall, straight back out: nobody wants to read about it */
      /* (a press, and not the key that was down when they came off: held on, it
       * took them out of the water before anybody had seen them go under it) */
      this.letGo = this.letGo || st.drive < 0.2;
      const hurry = this.overMs > (this.judged ? STAMP_MS + 500 : (this.fell ? 600 : 1300)) && this.letGo && st.drive > 0.4;
      /* (the page starts over the picture 0.7 s before this, and it came up over
       * what somebody who fell had been given to read, and stood there till they
       * would have read it) */
      if (this.leaveAt < 0 && seenOut(m) && !(this.fell && this.noteMs > 1900) && !this.perched()) {
        this.leaveAt = Math.max(this.overMs, this.judged ? STAMP_MS + 900 : 0) + 700;
      }
      if ((this.leaveAt > 0 && this.overMs > this.leaveAt && !(this.fell && this.noteMs > 1200)) || hurry) {
        this.keepWave();
        this.wave += 1;
        if (this.wave >= WAVES) {
          this.finish();
        } else if (hurry || !this.showRival()) {
          this.nextWave();
        }
      }
    }
  }

  /* Their best wave at a spot is put by, as the page is turned after it. */
  keepWave() {
    const w = this.marks.length - 1;
    if (w < 0 || this.edit || !this.model.made || this.keptK === this.model.k) {
      return;
    }
    this.keptK = this.model.k;
    keepMine(this.course.id, this.take.filter((q) => q.k === this.model.k), this.at.brk, this.marks[w]);
  }

  /* Whether there is a gull on them that has not been seen off yet. */
  perched() {
    const { gull } = this.people;
    return gull.out && gull.left < 0.25;
  }

  /* What the hands have been at, for the moment something has to be said of
   * it: how much of the last second the board was held back, and how much of
   * it anything was held. And where on the wave the ride has been. */
  feel(dt, st) {
    const k = 1 - Math.exp(-dt * 1.8);
    this.slow += ((st.stall > 0.4 ? 1 : 0) - this.slow) * k;
    this.busyS += ((Math.abs(st.steer) > 0.3 || st.pop || st.stall > 0.4 || st.drive > 0.4 ? 1 : 0) - this.busyS) * k;
    const m = this.model;
    this.pitS += m.pit > 0.6 && m.tube === 0 ? dt : 0;
    this.near += m.ph > -2.2 ? dt : 0;
  }

  /* Why they came off, by what their hands were doing and not only by what
   * the wave did. */
  faultOf(why) {
    if (this.slow > 0.45 && NEXT_TIME[`${why}Slow`]) {
      return `${why}Slow`;
    }
    return this.busyS < 0.08 && (why === 'lip' || why === 'falls' || why === 'foam') ? 'still' : why;
  }

  /* Whether r has gone by the player on this wave of the heat, who was in front
   * of them after the one before it. */
  passes(r) {
    const n = this.marks.length;
    const of = (l, k) => heatOf(l.slice(0, k)).total;
    return n > 1 && of(r.marks, n - 1) <= of(this.marks, n - 1) && of(r.marks, n) > of(this.marks, n);
  }

  /* Whose wave that is to be, and which of theirs. */
  nextRival() {
    let who = null;
    let on = 0;
    if (this.shared) {
      return { who, on, take: null };
    }
    let most = 0;
    for (const r of this.rivals) {
      /* the wave somebody went past the player on, whoever has been seen: the
       * table had them in front, over the best wave of somebody who was not */
      const last = this.marks.length - 1;
      if (r.seen !== last && !spilt(r.rides[last]) && this.passes(r) && r.marks[last] + 20 > most) {
        [who, on, most] = [r, last, r.marks[last] + 20];
      }
      for (let i = 0; i < this.marks.length && !Number.isInteger(r.seen); i += 1) {
        /* a fall is worth more to look at than a mark, the wave it was, and one
         * of them a heat is enough: after it, somebody good */
        const fell = i === this.marks.length - 1 && spilt(r.rides[i]) && !this.rivals.some((q) => Number.isInteger(q.seen)) ? 10 : 0;
        if (!who || r.marks[i] + fell > most) {
          who = r;
          on = i;
          most = r.marks[i] + fell;
        }
      }
    }
    return { who, on, take: who && who.rides[on] };
  }

  /* What is written on the page that is turned between two waves. */
  pageSays() {
    if (this.state === 'over') {
      if (this.wave + 1 >= WAVES) {
        return '';
      }
      const { who, take } = this.nextRival();
      return take ? who.name : trf('Wave {0} of {1}', this.wave + 2, WAVES);
    }
    if (this.state === 'sit' && !this.shared && this.startAt - this.t > 1) {
      return this.course.name;
    }
    return this.rival && this.overMs < 500 ? this.rival.name : trf('Wave {0} of {1}', this.wave + 1, WAVES);
  }

  /*
   * A RIVAL'S WAVE. Who is winning is a surfer and not a number: the best
   * wave of one of the other three so far, the good part of it, between two
   * of the player's. One press and it is their own next wave.
   */
  showRival() {
    const { who, on, take } = this.nextRival();
    if (!take) {
      return false;
    }
    who.seen = on;
    let k = this.k + 1;
    while (this.nth(k) !== this.nth(take.k)) {
      k += 1;
    }
    const from = k * this.at.brk.period + take.from + bestOf(take);
    const falls = take.falls ? k * this.at.brk.period + take.from + take.falls : 0;
    this.rival = {
      take, k, who, on, name: who.name, mark: who.marks[on], passes: on === this.marks.length - 1 && !spilt(take) && this.passes(who), falls, told: on < this.marks.length - 1 && !falls, tell: falls || from + RIVAL_TELL, end: falls ? falls + FALL_TO : from + RIVAL_S,
    };
    this.state = 'rival';
    this.overMs = 0;
    this.held = true;
    this.t = from;
    this.off = null;
    this.noteMs = 0;
    this.flashMs = 0;
    this.people.keep(k);
    this.people.filmCut();
    this.people.wear(who.kit === this.prefs.kit ? 1 + (who.kit % (KITS.length - 1)) : who.kit);
    this.showHeat(true);
    return true;
  }

  playRival(dt, st) {
    const R = this.rival;
    this.overMs += dt * 1000;
    if (this.t + dt > R.end || (this.overMs > 250 && (st.drive > 0.4 || st.pop))) {
      this.nextWave();
      return;
    }
    this.t += dt * (R.falls ? slowly(this.t - R.falls) : 1);
    if (!R.told && this.t > R.tell) {
      /* and it is said when it happens */
      R.told = true;
      this.showHeat(true);
      if (this.sound) {
        this.sound.event(R.falls ? 'wipe' : 'mark', 0.7);
      }
    }
    this.follow(dt, R.take, R.k, R.falls ? this.t - R.falls : undefined);
  }

  /*
   * HOW A VISIT OPENS, alone: a few seconds sat out there with your own eyes on
   * the horizon, and the first wave of the heat standing up in it. The heat
   * began on the rope with the wave already up, and how big it is was never
   * seen from the water. Once a visit; whoever surfs again goes straight to it,
   * and so does whoever presses go or jumps.
   */
  opens() {
    if (this.shared || this.opened) {
      return;
    }
    this.opened = true;
    this.state = 'sit';
    this.t = this.startAt - OPEN_S;
    this.head = null;
    this.held = true;
  }

  /*
   * BETWEEN TWO WAVES IN A ROOM, whose sea is everybody's and waits for nobody:
   * sat on the board where the rope will be, looking out at what is coming, up
   * and over every wave that is not theirs. It was eleven seconds of a sea with
   * nobody in it (2026-12-25).
   */
  waits(S) {
    const { brk } = this.at;
    const top = (x, z) => brk.depth(x, 0, z, this.t).top;
    const a = (top(S.x + 1, S.z) - top(S.x - 1, S.z)) / 2;
    const l = Math.hypot(1, a);
    S.y = top(S.x, S.z);
    S.fx = -1 / l;
    S.fy = -a / l;
    S.fz = 0;
    S.nx = -a / l;
    S.ny = 1 / l;
    S.nz = 0;
    S.vx = 0;
    S.vy = 0;
    S.vz = 0;
    S.lean = 0;
    S.yaw = 0;
    S.want = 0;
    S.sent = 0;
    S.rel = 0;
    S.crouch = 0;
    S.state = DOING.out;
    S.tube = false;
    S.grab = 0;
    S.claim = false;
    S.proud = 0;
    /* (the ski and its rope are with their wave, and it is a long way out) */
    S.since = 99;
    S.z0 = S.z;
    S.pick = -1;
  }

  /* The figure, a part of a step on from the model's last. */
  show() {
    const m = this.model;
    const S = this.people.self;
    const a = this.acc;
    S.on = true;
    Object.assign(S, this.seen(m));
    S.k = m.k;
    S.sat = this.state === 'sit';
    if (S.sat) {
      this.waits(S);
      return;
    }
    S.x += S.vx * a;
    S.y += S.vy * a;
    S.z += S.vz * a;
    if (S.board) {
      const b = m.fall.board;
      S.board[0] += b.vx * a;
      S.board[1] += b.vy * a;
      S.board[2] += b.vz * m.dir * a;
    }
    if (m.state === 'ride' || m.state === 'tow') {
      /* on the face as it is now, and not where a straight line has it */
      const P = m.under(this.P || (this.P = {}), m.u, S.z * m.dir, this.t);
      S.x = P.x;
      S.y = P.y;
    }
    S.state = DOING[m.state];
    S.tube = m.tube > 0;
    S.grab = m.state === 'air' && m.gripped ? 1 : 0;
    S.claim = m.state === 'out' && this.card.score > 5.5;
    S.proud = proud(this.t - (this.proudAt || -9));
    S.since = this.goAt ? this.t - this.goAt : -1;
    S.z0 = this.goZ;
    S.pick = this.fetched(m);
    this.people.steady(S, this.t);
    if (this.camMode === 'board' && !this.edit) {
      this.nearly = true;
    }
  }

  /* How long the ski has been on its way back for them, s, or -1: as soon as a
   * wave they rode out has gone by, or one they did not has let go of them. */
  fetched(m) {
    if (m.state !== 'out' && m.state !== 'down') {
      this.fetchAt = 0;
      return -1;
    }
    if (!this.fetchAt) {
      const by = m.state === 'out' ? m.downMs > RIDDEN_MS : m.wet && (m.upS > 0 || m.wetS > 0.45);
      this.fetchAt = by ? this.t : 0;
    }
    return this.fetchAt ? this.t - this.fetchAt : -1;
  }

  record(at) {
    const T = this.take;
    if (at - this.lastTake < TAKE_EVERY || T.length > 30 * 240) {
      return;
    }
    this.lastTake = at;
    const m = this.model;
    const q = this.seen(m);
    const crest = this.at.brk.crestX(m.k, at);
    T.push({
      ...q, board: q.board ? q.board.map((v, i) => (i ? v : v - crest)) : null, t: at, w: this.wave, k: m.k, x: m.x - crest, ph: m.ph, h: m.h, state: DOING[m.state], in: m.state === 'down' && m.wet ? m.wetS : 0, tube: m.tube > 0, grab: m.state === 'air' && m.gripped ? 1 : 0, claim: m.state === 'out' && this.card.score > 5.5, proud: proud(at - (this.proudAt || -9)), since: this.goAt ? at - this.goAt : -1, z0: this.goZ, f: this.filmers.size ? this.shotOf(q) : null,
    });
  }

  shotOf(q) {
    const f = this.inFrame(q.x, q.y + 1, q.z);
    return f ? {
      id: f.id, name: f.name, bot: f.bot, x: f.x, y: f.y, z: f.z, q: [f.q.x, f.q.y, f.q.z, f.q.w],
    } : null;
  }

  happen(what, at) {
    const m = this.model;
    const S = this.sound;
    if (what === 'go') {
      this.did.push('rope');
      this.goAt = at;
      this.goZ = m.z * m.dir;
      this.say(tr('Go!'), 700);
    } else if (what === 'wipe') {
      this.fault = this.faultOf(m.why);
      this.say(trf('{0}!', tr(WHY[m.why])), 1900);
      this.rumble(1, 0.9, 520);
      this.shake = 1;
    } else if (what === 'land') {
      this.rumble(clamp(m.hit / 12, 0.2, 1), 0.4, 160);
      this.shake = Math.max(this.shake, clamp(m.hit / 16, 0, 0.8));
    } else if (what === 'pump') {
      this.did.push('pump');
      this.pumpMs = 700;
      this.rumble(0.2, 0.5, 90);
    } else if (what === 'carve') {
      /* off the lip it is the lip that hits back */
      const lip = clamp((m.high - 0.55) * 3, 0, 1);
      this.rumble(0.25 + 0.4 * lip, 0.4 + 0.2 * lip, 110 + 60 * lip);
    } else if (what === 'bottom') {
      this.rumble(0.45, 0.25, 170);
    } else if (what === 'lip') {
      this.rumble(0.3, 0.55, 100);
    } else if (what === 'spat') {
      this.rumble(0.5, 0.7, 280);
      this.shake = Math.max(this.shake, 0.4);
    }
    if (S) {
      const hard = what === 'land' ? clamp(m.hit / 12, 0, 1) : clamp(m.rel / 20, 0, 1);
      S.event(what, hard);
    }
  }

  /* Judged as it happens: the word for it, and what it put on the wave. */
  scored(list) {
    let top = null;
    let plus = 0;
    let out = false;
    for (const q of list) {
      const row = this.card.add(q);
      if (row.kind === 'turn' || row.kind === 'air') {
        this.did.push(row.kind);
        /* nobody jumps off a lip they have not been up to: on a long low
         * shoulder they were still being asked to, all the way down again */
        if (row.kind === 'air') {
          this.did.push('up');
        }
      }
      if (row.kind === 'tube' && earns(row.secs)) {
        this.proudAt = this.t;
      }
      if (row.flips) {
        this.did.push('flip');
      }
      /* down the face and called for it: asked to drop down it next, from the
       * bottom, is what the lesson did for three waves at the tallest spots */
      if (row.kind === 'drop') {
        this.did.push('down');
      }
      plus += row.plus;
      if (!top || row.plus > top.plus) {
        top = row;
        out = q.ph < SHOULDER;
      }
    }
    if (!this.filled && this.card.full >= 1) {
      this.filled = true;
      /* on the last move of a wave there is nothing left for it to be worth */
      if (this.state === 'ride' && this.model.state !== 'out') {
        this.say(tr('In the flow!'), 1100, tr('Every move is worth more'));
        this.cheers(true);
        return;
      }
    }
    /*
     * A good turn that was worth next to nothing, and why: a whole wave can be
     * carved out on the shoulder, turn after turn, for a mark and a half, and
     * all it said was the name of them, or not even that. The place is one of
     * those on the meter, which shows it for as long as this is up.
     */
    if (top && top.kind === 'turn' && plus < 0.15 && !(Math.abs(this.t - this.whyAt) < 8)) {
      const why = out ? tr('Worth more in the pocket') : (top.whole > 2.5 * top.plus ? tr('Something new is worth more') : '');
      if (why) {
        this.whyAt = this.t;
        this.say(trf('{0}!', moveOf(top.name)), 1600, why);
        this.pit = out;
        return;
      }
    }
    if (top && top.kind !== 'base' && plus >= 0.05) {
      this.say(top.kind === 'tube' ? trf('{0}! {1} s', moveOf(top.name), top.secs.toFixed(1)) : trf('{0}!', moveOf(top.name)), top.kind === 'tube' && top.secs > 2 ? 1500 : 950, top.neat ? trf('{0}, clean landing', `+${plus.toFixed(1)}`) : (top.clean ? trf('{0}, clean exit', `+${plus.toFixed(1)}`) : `+${plus.toFixed(1)}`));
      /* a barrel come out of is cheered whatever it was worth */
      if (plus > 1.4 || (top.kind === 'tube' && top.secs > 1)) {
        this.cheers(plus > 2.4 || (top.kind === 'tube' && top.secs > 2.4));
      }
    }
  }

  rumble(strong, weak, ms) {
    if (!this.keyHands) {
      this.hands.rumble(strong, weak, ms);
    }
  }

  /*
   * WHAT THE WATER DOES TO THE BOARD, in the hands: the drop, the chop that
   * comes up through it with the speed, the rail in a hard turn, the hollow
   * roar of a barrel, and after a fall the sea rolling them over until it lets
   * go. Quiet, so that what happens is felt over it, and nothing at all in the
   * air. It waits for whatever was asked for last to be over.
   */
  buzz() {
    const H = this.hands;
    const m = this.model;
    if (this.keyHands || !H.live || !H.calm) {
      return;
    }
    let strong = 0;
    let weak = 0;
    if (m.state === 'down') {
      const left = clamp(1 - m.downMs / HELD_MS, 0, 1);
      strong = 0.8 * left * (0.7 + 0.3 * Math.sin(this.t * 9));
      weak = 0.5 * left;
    } else if (m.state === 'ride' && this.state === 'ride') {
      const chop = 0.5 + 0.5 * Math.sin(this.t * 23) * Math.sin(this.t * 7.3);
      const drop = clamp((-m.vy - DROP_V) / 4.5, 0, 1);
      const rail = clamp((Math.abs(m.yaw) * m.rel - RAIL_G) / 18, 0, 1);
      weak = 0.16 * clamp((m.rel - 9) / 14, 0, 1) * chop + 0.12 * drop;
      strong = 0.3 * drop + 0.3 * rail;
      if (m.tube > 0) {
        strong = Math.max(strong, 0.16 + 0.1 * chop);
        weak = Math.max(weak, 0.14);
      }
    }
    if (strong + weak > 0.03) {
      H.rumble(strong, weak, BUZZ_MS);
    }
  }

  /* Whoever is out there saw that: `big` has the boats sound off as well. It
   * comes from the nearest of them, and is asked for only when there is one. */
  cheers(big) {
    if (!this.sound) {
      return;
    }
    const cam = this.cam;
    const ax = cam[3] - cam[0];
    const az = cam[5] - cam[2];
    const al = Math.hypot(ax, az) || 1;
    let far = 400;
    let from = 0;
    const near = (x, z) => {
      const d = Math.hypot(x - cam[0], z - cam[2]) + 0.01;
      if (d < far) {
        far = d;
        from = (ax * (z - cam[2]) - az * (x - cam[0])) / (al * d);
      }
    };
    for (const p of this.at.crowds) {
      near(p.x, p.z);
    }
    for (const b of this.at.fleet ? this.at.fleet.boats : []) {
      if (b.kind !== 'mark') {
        near(b.at[0], b.at[2]);
      }
    }
    this.sound.cheer(big, far, from);
  }

  hear(dtMs, quiet) {
    if (!this.sound) {
      return;
    }
    const S = this.people.self;
    const H = this.hearing || (this.hearing = {});
    const q = this.edit ? this.edit.q : this.model;
    const cam = this.cam;
    H.v = this.state === 'sit' && !this.edit && !this.setup ? 0 : q.rel || 0;
    H.high = q.h || 8;
    H.lean = q.lean;
    H.tube = S.tube;
    H.air = S.state === DOING.air;
    H.down = S.state === DOING.down;
    /* (the lens goes down with them for a second: the ear with it) */
    H.under = this.lensLevel !== null;
    /* what is heard is where the lens is, and not where the surfer is */
    const ax = cam[3] - cam[0];
    const az = cam[5] - cam[2];
    const al = Math.hypot(ax, az) || 1;
    whereSea(this.at.brk, this.at.clock.t, cam[0], cam[1], cam[2], -az / al, ax / al, H);
    let c = 0;
    H.folk = true;
    for (const p of this.at.crowds) {
      const dx = p.x - cam[0];
      const dz = p.z - cam[2];
      c += p.n / (200 + dx * dx + dz * dz);
    }
    H.crowd = Math.min(1, c);
    /* the ski, for as long as there is one: not in a film, whose surfers have
     * let go of it */
    /* a whale going back in, a long way off */
    const { fell } = this.people.whale;
    const { said } = this.people.gull;
    if (said !== this.mewed) {
      if (this.mewed !== undefined && !this.edit) {
        this.sound.event('gull');
      }
      this.mewed = said;
    }
    if (fell !== this.whaled) {
      if (this.whaled !== undefined && !this.edit) {
        this.sound.event('whale');
        this.cheers(false);
      }
      this.whaled = fell;
    }
    const T = this.people.tug;
    H.ski = 0;
    if (!this.edit && S.on && Math.abs(this.t - T.t) < 0.1) {
      const dx = T.x - cam[0];
      const dy = T.y - cam[1];
      const dz = T.z - cam[2];
      const d = Math.hypot(dx, dy, dz) + 0.01;
      H.ski = 1 / (1 + (d / 26) ** 1.7);
      H.skiSide = (ax * dz - az * dx) / (al * d);
      H.pull = S.since;
      /* come back for them, it is off the gas as it gets to them */
      H.idle = S.pick >= 0 ? clamp((S.pick - 1.5) / 0.8, 0, 1) : 0;
    }
    this.sound.frame(dtMs, H, quiet);
  }

  /* ---------------------------------------------------------------- */
  /* The lens                                                          */
  /* ---------------------------------------------------------------- */

  lens(dt, first) {
    const S = this.people.self;
    if (this.camMode === 'friend' && !first) {
      const f = this.filmers.get(this.friend);
      if (f && performance.now() - f.at < FILMER_GONE_MS) {
        this.through(f.x, f.y, f.z, f.q, f.bot, S.x, S.y + 1, S.z);
        return;
      }
      this.camMode = 'chase';
      this.off = null;
    }
    /* (and what they look like having done it is not to be seen from in there) */
    if (this.state === 'sit' && !this.shared) {
      /* (their eyes are where their body is, and it has only just sat down) */
      if (this.t < this.startAt - OPEN_S + 0.25) {
        this.head = null;
      }
      this.board(dt, S);
      return;
    }
    if (this.camMode === 'board' && S.on && this.state !== 'over' && S.state !== DOING.down && S.state !== DOING.tow) {
      this.board(dt, S);
      return;
    }
    this.chase(dt, S);
  }

  /*
   * THE LIP'S RAIN. What is about to come down on them is above and behind
   * the picture, and what falls off the front of it is not: drops from the
   * tip of it on to the face ahead, a few at first and then a lot, and it is
   * the one warning that is where a rider is looking.
   */
  rain() {
    const m = this.model;
    const { spray, brk } = this.at;
    if (!spray || m.state !== 'ride' || m.tube > 0 || m.ph < -1.1 || m.ph > 0.6) {
      return;
    }
    const lots = clamp((m.ph + 1.1) / 1.1, 0, 1);
    const L = this.L || (this.L = {});
    for (let i = Math.random() < lots ? 2 : 1; i > 0; i -= 1) {
      const z = m.z + 0.5 + 8 * Math.random();
      brk.point(L, m.k, C_TIP - 1, z * brk.dir, this.t);
      if (Math.random() < lots + 0.15) {
        spray.put(this.t, L.x + 0.6 * Math.random(), L.y - 0.2, L.z, brk.speed * 1.5 + 5 * Math.random(), -0.5 - 1.5 * Math.random(), brk.dir * 2 * Math.random(), 0.05 + 0.08 * Math.random() + 0.03 * lots, 0.8 + 0.5 * Math.random(), true);
      }
    }
  }

  /*
   * THE BOT QUAD. It hangs off the surfer and not off the world: what is
   * eased is where it hangs, so it is never behind them and never swings.
   * Out from the face and back down the line, so the lip is over one
   * shoulder and what is coming is over the other. In a barrel it is in
   * there too, behind them, looking out at the light.
   */
  chase(dt, S) {
    const B = this.at.brk;
    const kind = S.tube ? 'tube' : (S.state === DOING.tow ? 'tow' : (S.state === DOING.air ? 'air' : (S.state === DOING.down ? 'down' : (S.state === DOING.out ? 'out' : 'ride'))));
    const H = HANG[kind];
    const m = this.model;
    this.useQuat = false;
    this.eyes = false;
    const { h } = B.size;
    /*
     * GONE UNDER: a cut, to a quad out the back of it. In front of the wave
     * there is a wall of white between the lens and whoever is under it, and
     * the whole of a wipeout was looking at that (filmed 2026-12-24). From
     * behind, the wave goes on without them, and there is the wash it left,
     * and the board standing in it on its tail, and then them.
     */
    if (kind === 'down' && m.wet) {
      if (this.going()) {
        this.people.outside(false);
        this.down(dt);
        return;
      }
      this.lensLevel = null;
      if (this.gone) {
        this.people.outside(false);
        this.after(dt, S, h);
        return;
      }
    } else {
      this.gone = false;
      this.lensLevel = null;
    }
    if (kind !== 'down') {
      if (this.front) {
        this.people.outside(false);
      }
      this.front = null;
      this.lostS = 0;
    } else if (this.fromFront(dt, S, h)) {
      return;
    }
    if (this.behind) {
      this.behind = null;
      this.off = null;
    }
    const tall = kind === 'tube' || kind === 'down' || kind === 'out' ? 0 : clamp((h - 8) / 14, 0, 1.4);
    const big = kind === 'tube' ? 0.82 + h * 0.014 : (kind === 'down' || kind === 'out' ? 1 + h * 0.012 : hangs(h));
    /* the nose has a little of the say in where it looks from */
    const w = kind === 'ride' ? clamp((1 - S.fz * B.dir) * 0.5, 0, 0.75) : 0;
    /*
     * THE LIP IS WHAT KNOCKS THEM OFF, and hung behind them it was never in
     * the picture. As it comes over, the quad goes out from the face and up
     * the line a little, and looks a little less far ahead: the lip has the
     * top corner behind them. And it is in close and low again by the time
     * the lip is down, or it would be out in the sun with a curtain of water
     * between it and whoever has just got into the barrel.
     */
    const near = kind === 'ride' ? clamp((m.ph + 1.8) / 1.2, 0, 1) : 0;
    const n = near * near * (3 - 2 * near);
    /* (up at the very top there is no barrel to go down into: the lip goes from
     * under them, and it is seen from over the wave, which the quad is up at by
     * the time it does) */
    const crown = clamp((m.high - 0.68) / 0.14, 0, 1) * clamp((m.ph + 0.7) / 0.5, 0, 1) * (kind === 'ride' ? 1 : 0);
    const duck = n * clamp((m.ph + 0.4) / 0.4, 0, 1) * (1 - crown);
    const tx = H[0] * big + w * 1.8 * (1 - n) + (n - duck) * (LIP[0] + 0.12 * h) - duck * 1.3;
    /* and in a barrel lower than somebody who is up under the roof of it */
    const roof = kind === 'tube' ? Math.max(0, m.high - 0.3) * h * 0.4 : 0;
    const ty = H[1] * big - (kind === 'tow' ? LOW_ROPE : LOW) * tall - roof + (kind === 'ride' ? 1.6 * clamp(0.45 - m.high, -0.5, 0.45) : 0) + n * LIP[1] - duck * Math.max(0, m.high - 0.3) * h * 0.42 + crown * (1.4 + 0.17 * h);
    const tz = H[2] * big + w * 2 + n * LIP[2];
    const cut = !this.off;
    if (cut) {
      this.off = [tx, ty, tz];
      this.offV = [0, 0, 0];
      this.look = [0, 1, 3.2];
      this.lookV = [0, 0, 0];
      /* (a fall can be the first there is to see: a page over a film that opens
       * on one, straight from their own eyes. It was no place at all then, and
       * the picture was empty until they were up) */
      this.lift = 0.3;
      this.raised = 0;
    }
    const T = kind === 'tube' ? 0.4 : 0.45;
    spring(this.off, this.offV, 0, tx, T, dt);
    spring(this.off, this.offV, 1, ty, T, dt);
    spring(this.off, this.offV, 2, tz, T, dt);
    const cam = this.cam;
    /* and it hangs from the top of the water once they are down through it: it
     * went down after them, and for a third of a second the whole foot of the
     * picture was the sea from underneath, which is nothing at all */
    const sy = kind === 'down' && m.wet ? Math.max(S.y, m.sea - 0.5) : S.y;
    cam[0] = S.x + this.off[0];
    cam[1] = sy + this.off[1];
    cam[2] = S.z + this.off[2] * B.dir;
    /*
     * OUT OVER THE BACK OF IT the wave goes by between them and the lens, and
     * for two thirds of a second whoever had just been given a nine, with both
     * arms up, was the inside of a wave. It goes up and over with them: as high
     * as it takes to see them, now and for most of a second from now.
     */
    if (kind === 'out' || this.crestUp > 0.01) {
      let up = 0;
      if (kind === 'out') {
        this.mid = this.people.middle(this.mid || [0, 0, 0]);
        while (up < 7 && (this.hidden(cam[0], cam[1] + up, cam[2], 0) || this.hidden(cam[0], cam[1] + up, cam[2], 0, 0.4) || this.hidden(cam[0], cam[1] + up, cam[2], 0, 0.8))) {
          up += 1.5;
        }
      }
      this.crestUp = (this.crestUp || 0) + (up - (this.crestUp || 0)) * (1 - Math.exp(-dt * (up > this.crestUp ? 4.5 : 1.6)));
      cam[1] += this.crestUp;
    }
    this.dry(cam, S, kind === 'tube', cut ? -1 : dt);
    if (kind === 'down') {
      /* and clear of the heaps the white water is drawn in, which are no part of
       * where the water is said to be: a step at a time, for out of a barrel it
       * comes from under them */
      this.lift += (HEAPS - this.lift) * (1 - Math.exp(-dt * 10));
      const D = B.depth(cam[0], cam[1], cam[2], this.t);
      const up = clamp((D.wet ? D.top : D.under) + this.lift - cam[1], 0, 4);
      this.raised = cut ? up : Math.min(up, this.raised + dt * RAISES);
      cam[1] += this.raised;
    } else {
      this.lift = 0.3;
      this.raised = 0;
    }
    /* looking past them down the line: at the shoulder in the open, at the
     * way out in a barrel */
    /* and where the nose is about to be, which is right of it by the turn */
    const far = kind === 'ride' ? LEAD : 0;
    const by = clamp(m.yaw * LEAD_S, -0.8, 0.8) * B.dir;
    const lx = kind === 'tube' ? -0.2 : -0.5 - 0.6 * w + far * (S.fx + (S.fy * S.nz - S.fz * S.ny) * by);
    const ly = kind === 'tube' ? 0.95 : 1.15 + OVER * tall + far * (S.fy + (S.fz * S.nx - S.fx * S.nz) * by);
    const lz = kind === 'tube' ? 5 : (kind === 'down' ? 0 : 3.4 + n * LIP[3] - 0.7 * far + far * B.dir * (S.fz + (S.fx * S.ny - S.fy * S.nx) * by));
    /* and with a gull on them, at that: in close, and on their head */
    const g = this.people.gull.out && (kind === 'out' || kind === 'down') ? 1 : 0;
    spring(this.look, this.lookV, 0, lx * (1 - g), LOOK_S, dt);
    spring(this.look, this.lookV, 1, ly + (0.9 - ly) * g, LOOK_S, dt);
    spring(this.look, this.lookV, 2, lz * (1 - g), LOOK_S, dt);
    cam[3] = S.x + this.look[0];
    cam[4] = sy + this.look[1];
    cam[5] = S.z + this.look[2] * B.dir;
    const fast = clamp((m.rel - 10) / 14, 0, 1);
    /* (and in on them as it goes up over a wave that has gone by) */
    const want = (FOV + FOV_FAST * fast + (kind === 'tube' ? 9 : 0)) * (1 - 0.055 * (this.crestUp || 0)) * (1 - 0.48 * g);
    this.fov += (want - this.fov) * (1 - Math.exp(-dt * 4));
    /* and never so far under them that their head is out of the top of it: on a
     * wall that stands straight up the water has the lens in under their feet */
    if (kind === 'ride' || kind === 'tube') {
      /* (where their head is, and not where one would be over the board: up a
       * wall they lean out from it, and a metre of that at three is the hair
       * of them behind what is written along the top) */
      const E = this.people.eyes(this.top3 || (this.top3 = [0, 0, 0]));
      const far2 = Math.hypot(S.x - cam[0], S.z - cam[2]) + 0.3;
      const to = Math.hypot(cam[3] - cam[0], cam[5] - cam[2]) + 0.3;
      const at = Math.atan2(cam[4] - cam[1], to);
      const half = this.fov * (Math.PI / 360);
      const over = Math.atan2(S.y + E[1] + 0.34 - cam[1], Math.hypot(S.x + E[0] - cam[0], S.z + E[2] - cam[2]) + 0.1) - at - half * 0.68;
      /* nor so far over them that the board is off the bottom: out of a drop
       * the foot of the wave puts the lens up on top of whoever is turning */
      const under = at - half * 0.8 - Math.atan2(S.y - 0.1 - cam[1], far2);
      const lift = 0.5 * (over + Math.sqrt(over * over + 0.004)) - 0.5 * (under + Math.sqrt(under * under + 0.004));
      cam[4] += to * (Math.tan(clamp(at + lift, -1.3, 1.3)) - Math.tan(at));
    }
    this.jolt(dt, cam, S.tube ? clamp((m.ph - 1) / 1.2, 0, 1) * 0.35 : 0);
  }

  /* How much water there is between a place and them, of nine looks along it, or
   * will be `ahead` s from now. */
  hidden(x, y, z, drop, ahead = 0) {
    const [to, high, on] = this.mid;
    const up = high - drop;
    let n = 0;
    for (let i = 0; i < 9; i += 1) {
      n += this.at.brk.depth(x + ((to - x) * i) / 9, y + ((up - y) * i) / 9, z + ((on - z) * i) / 9, this.t + ahead).wet ? 1 : 0;
    }
    return n;
  }

  /*
   * GOING OVER, FROM IN FRONT OF IT: a cut, for somebody the lens has lost
   * behind the lip, to the first of FRONTS that has them in sight now and two
   * metres further down. It goes along with them from there and stays low, and
   * the next cut is the one to their own eyes. Whether it has them is only
   * asked while they fall. True if it is there.
   */
  fromFront(dt, S, h) {
    const m = this.model;
    const { dir } = this.at.brk;
    const B = this.at.brk;
    const cam = this.cam;
    this.mid = this.people.middle(this.mid || [0, 0, 0]);
    let Q = this.front;
    const over = (x, z) => {
      const D = B.depth(x, S.y, z, this.t);
      return D.wet ? D.top : D.under;
    };
    if (!Q) {
      const at = [0, 1, 2].map((i) => this.mid[i] - cam[i]);
      const to = [0, 1, 2].map((i) => cam[3 + i] - cam[i]);
      const aim = (at[0] * to[0] + at[1] * to[1] + at[2] * to[2]) / (Math.hypot(...at) * Math.hypot(...to) + 1e-6);
      this.lostS = this.off && (aim < 0.88 || this.hidden(cam[0], cam[1], cam[2], 0) > 0) ? this.lostS + dt : 0;
      /* (a barrel that has shut is as white from in front as from in it) */
      if (this.lostS < LOST_S || m.wet || m.why === 'shut') {
        return false;
      }
      let least = 3;
      const big = 0.8 + 0.018 * h;
      for (const [x, z, y] of FRONTS) {
        const [ax, az] = [S.x + x * big, S.z + z * big * dir];
        const ay = over(ax, az) + y;
        const n = this.hidden(ax, ay, az, 0) + this.hidden(ax, ay, az, 2);
        if (n < least) {
          least = n;
          Q = [x * big, ay, z * big * dir, y, ...this.mid, 0, 0];
        }
      }
      if (!Q) {
        this.lostS = -0.1;
        return false;
      }
      this.front = Q;
      this.people.outside(true);
    }
    const k = 1 - Math.exp(-dt * 9);
    cam[0] = S.x + Q[0];
    cam[2] = S.z + Q[2];
    const up = over(cam[0], cam[2]);
    Q[1] = Math.max(Q[1] + (up + Q[3] - Q[1]) * k, up + 0.7);
    cam[1] = Q[1];
    /* (they are put out in front of it a picture after it is) */
    Q[8] += 1;
    for (let i = 0; i < 3; i += 1) {
      Q[4 + i] += (this.mid[i] - Q[4 + i]) * (Q[8] < 4 ? 1 : k);
    }
    /* them a little over the middle of it: the card comes up at the foot */
    cam[3] = Q[4];
    cam[4] = Q[5] - 0.6;
    cam[5] = Q[6];
    /* as big in it from any of them */
    const far = Math.hypot(cam[3] - cam[0], cam[4] - cam[1], cam[5] - cam[2]);
    this.fov = clamp((360 / Math.PI) * Math.atan(6 / Math.max(far, 1)), 32, 60);
    this.jolt(dt, cam, 0);
    return true;
  }

  /* From out the back, low over the wash and coming down to them: it goes with
   * them and looks at the water they are under, and not at them down in it. */
  after(dt, S, h) {
    const m = this.model;
    const { dir } = this.at.brk;
    const cut = !this.behind;
    /* them, and not the deck they would be standing on */
    const x = S.x + S.nx * WAIST;
    const y = S.y + S.ny * WAIST;
    const z = S.z + S.nz * WAIST;
    if (cut) {
      this.behind = [x, m.sea, z, 0, m.sea + 1.1, 0];
    }
    const Q = this.behind;
    const k = cut ? 0 : 1 - Math.exp(-dt * 5);
    Q[0] += (x - Q[0]) * k;
    Q[1] += (m.sea - Q[1]) * k * 0.6;
    Q[2] += (z - Q[2]) * k;
    Q[3] += dt;
    /* at the water, and then at them as they come to the top of it */
    Q[4] += ((m.sea - y < 1.5 ? y : Q[1] + 1.1) - Q[4]) * k;
    const near = 1 - Math.exp(-Q[3] * 0.9);
    const cam = this.cam;
    cam[0] = Q[0] - (12 + 0.3 * h) + (6.5 + 0.2 * h) * near;
    cam[1] = Q[1] + 6 + 0.4 * h - (3.8 + 0.34 * h) * near;
    cam[2] = Q[2] - (4 - 2 * near) * dir;
    /* and as much higher as it takes to see over the top of the wave, for
     * whoever the white water has carried on down the front of it */
    let up = 0;
    while (up < 14 && !this.clear(cam[0], cam[1] + up, cam[2], Q[0], m.sea + 0.5, Q[2])) {
      up += 2;
    }
    Q[5] = cut ? up : Q[5] + (up - Q[5]) * (1 - Math.exp(-dt * (up > Q[5] ? 5 : 1.5)));
    cam[1] += Q[5];
    this.dry(cam, S, false, cut ? -1 : dt);
    cam[3] = Q[0] + 2.5 - 2.5 * near;
    cam[4] = Q[4];
    cam[5] = Q[2] + 0.5 * dir;
    this.fov = 58;
    this.jolt(dt, cam, 0);
  }

  /*
   * DOWN WITH THEM. For a second the picture is their own eyes, wherever the
   * water has their head: as deep as it has it, and round as it turns them, if
   * not as quickly, for a neck and a stomach both give. What it looks like in
   * there is the shell's (../render/splash.js), by `lensLevel`.
   */
  down(dt) {
    const m = this.model;
    const b = m.fall.body;
    const { R } = b;
    const cut = this.lensLevel === null;
    const D = cut ? (this.dive = [m.fx, m.fy, m.fz, 0]) : this.dive;
    const k = this.still || cut ? 0 : 1 - Math.exp(-dt * 3.5);
    D[3] += dt;
    const cam = this.cam;
    cam[0] = b.x + R[1] * 0.84;
    cam[1] = b.y + R[4] * 0.84;
    cam[2] = b.z + R[7] * 0.84;
    /* thrown about to begin with, and then they look for the way up, which is
     * the way their leash goes: at the board, or at the light if it has broken */
    const find = clamp((D[3] - 0.15) / 0.45, 0, 0.85);
    const { board: o, snapped } = m.fall;
    const [ux, uy, uz] = snapped ? [R[0], 1.2, R[6]] : [o.x - cam[0], o.y - cam[1], o.z - cam[2]];
    const l = Math.hypot(ux, uy, uz) || 1;
    D[0] += (R[0] + (ux / l - R[0]) * find - D[0]) * k;
    D[1] += (R[3] + (uy / l - R[3]) * find - D[1]) * k;
    D[2] += (R[6] + (uz / l - R[6]) * find - D[2]) * k;
    /* never straight up or down, where there is no telling which way is up */
    const flat = Math.hypot(D[0], D[2]);
    cam[3] = cam[0] + (flat > 0.05 ? D[0] : 0.05);
    cam[4] = cam[1] + clamp(D[1], -1.6 * Math.max(flat, 0.05), 1.6 * Math.max(flat, 0.05));
    cam[5] = cam[2] + D[2];
    this.lensLevel = m.sea;
    this.eyes = true;
    this.fov = 82;
  }

  /* What they see down there but the water: ../render/splash.js draws it. */
  get lensSees() {
    const Q = this.sees || (this.sees = { at: new Float64Array(9), kit: null, tied: true, s: 0 });
    this.people.leash(Q.at);
    Q.kit = this.people.wearing;
    Q.tied = !(this.model.fall && this.model.fall.snapped);
    [, , , Q.s] = this.dive;
    return Q;
  }

  /* Whether it is with them down there now. */
  going() {
    const m = this.model;
    if (this.gone || !m.fall || m.wetS < (this.front ? DOWN_SOON : DOWN_FROM)) {
      return false;
    }
    const under = m.fall.headUp() < (this.lensLevel === null ? -0.15 : 0.1);
    this.gone = this.lensLevel === null ? m.wetS > AFTER_S && !under : !under || this.dive[3] > DOWN_S;
    return under && !this.gone;
  }

  /* Whether there is no water between two places. */
  clear(ax, ay, az, bx, by, bz) {
    for (let i = 1; i < 10; i += 1) {
      const u = i / 10;
      if (this.at.brk.depth(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u, this.t).wet) {
        return false;
      }
    }
    return true;
  }

  /* A landing, a wipeout and a barrel closing are felt in the lens: where it
   * looks is knocked a hand's breadth about, and never when it is seen. */
  jolt(dt, cam, always) {
    this.shake *= Math.exp(-dt * 4.5);
    const a = Math.max(this.shake, always);
    if (this.still || a < 0.02) {
      return;
    }
    const t = this.t * 31;
    cam[3] += Math.sin(t * 1.3) * 0.16 * a;
    cam[4] += (Math.sin(t) + Math.sin(t * 2.17)) * 0.13 * a;
    cam[5] += Math.sin(t * 0.83 + 1) * 0.12 * a;
  }

  /* Never under the water, or in it: up out of the face, or in a barrel out
   * from the wall of it, where there is room, and only with none there in
   * toward the surfer. The wall comes at a lens hung behind somebody going in
   * faster than the lens would ease away from it, so it gives at once and
   * takes its time coming back. `dt` under nought is a cut: there is no last
   * picture for it to come on from, and it is put where it would end up. */
  dry(cam, S, inside, dt) {
    const B = this.at.brk;
    const cut = dt < 0;
    if (cut) {
      this.give = 0;
      this.pull = 1;
      this.up = [0];
      this.upV = [0];
      this.nearV = [0];
      this.off2 = [0];
      this.off2V = [0];
    }
    const O = this.off2 || (this.off2 = [0]);
    const OV = this.off2V || (this.off2V = [0]);
    const back = 1 - Math.exp(-Math.max(0, dt) * 1.6);
    const L = this.up || (this.up = [0]);
    const V = this.upV || (this.upV = [0]);
    if (inside) {
      /* no going up and over in there: whatever it was up by is let down */
      spring(L, V, 0, 0, RISE_S, dt);
      cam[1] += L[0];
      /*
       * Room is looked for a step out from the wall, and where there is none,
       * for the barrel is shut back there, nearer to the surfer. It is walked
       * to and not jumped to, and quicker if the lens is in the water already:
       * all of it at once turned the whole picture in one frame.
       */
      const x = cam[0];
      const y = cam[1];
      const z = cam[2];
      let u = 1;
      let out = 0;
      for (; u > 0.3; u -= 0.14) {
        out = 0;
        while (out < 1.8 && this.walled(S, u, out - 1.2)) {
          out += 0.2;
        }
        if (out < 1.8) {
          break;
        }
      }
      out = Math.min(out, 1.8);
      const wet = cut ? 1e3 : (this.walled(S, this.pull, this.give - 0.25) ? 3 : 1);
      const step = wet * Math.abs(dt);
      const give = out > this.give ? Math.min(out, this.give + 6 * step) : this.give + (out - this.give) * back;
      const pull = u < this.pull ? Math.max(u, this.pull - 2.4 * step) : this.pull + (u - this.pull) * back;
      this.give = give;
      this.pull = pull;
      const y0 = Math.min(S.y + 0.9, y);
      spring(O, OV, 0, 0, SINK_S, dt);
      cam[0] = S.x + (x - S.x) * pull + give + O[0];
      cam[1] = y0 + (y - y0) * pull;
      cam[2] = S.z + (z - S.z) * pull;
      return;
    }
    this.give -= this.give * back;
    cam[0] += this.give;
    /*
     * OVER THE WATER, and before it gets there. The lens hangs back along the
     * line, and the line is what is falling down: it was let alone till the
     * white water had it, and then it was on top of it, up to nineteen metres
     * in one picture. The sea says what it is about to be. So with the lip on
     * its way the quad is closer in to whoever it is filming, where the wave has
     * not broken yet; and where there is no closer to go it is on its way up
     * over it, as whoever flew one would be.
     */
    const x = cam[0];
    const y = cam[1];
    const z = cam[2];
    const y0 = Math.min(S.y + 1.2, y);
    let to = 1;
    /* (what is coming is looked at in one picture and what is there in the
     * next: it is a hundred sums, and neither is ever a surprise) */
    this.odd = !this.odd;
    if (cut || this.odd) {
      this.soon = this.wants(x + S.vx * SEES_IT, y, z + S.vz * SEES_IT, this.t + SEES_IT);
    }
    let { soon } = this;
    if (soon > CLOSER && S.state !== DOING.down) {
      for (to = 0.85; to > 0.36; to -= 0.12) {
        const cx = S.x + (x - S.x) * to + S.vx * SEES_IT;
        const cz = S.z + (z - S.z) * to + S.vz * SEES_IT;
        if (this.wants(cx, y0 + (y - y0) * to, cz, this.t + SEES_IT) < CLOSER) {
          break;
        }
      }
    }
    const W = this.near2 || (this.near2 = [0]);
    W[0] = this.pull;
    this.nearV = this.nearV || [0];
    if (cut) {
      W[0] = to;
    } else {
      spring(W, this.nearV, 0, to, to < W[0] ? RISE_S : SINK_S, dt);
    }
    this.pull = clamp(W[0], 0.3, 1);
    if (this.pull < 0.999) {
      cam[0] = S.x + (x - S.x) * this.pull;
      cam[1] = y0 + (y - y0) * this.pull;
      cam[2] = S.z + (z - S.z) * this.pull;
      soon = this.wants(cam[0] + S.vx * SEES_IT, cam[1], cam[2] + S.vz * SEES_IT, this.t + SEES_IT);
    }
    if (cut || !this.odd || this.here > 0 || L[0] > 0.05) {
      this.here = this.wants(cam[0], cam[1], cam[2], this.t);
    }
    const now = this.here;
    /* and not up into the roof of it, where there is a roof */
    const roof = now === 0 && L[0] > 0.3 && B.depth(cam[0], cam[1] + L[0] + 0.4, cam[2], this.t).wet;
    const want = roof ? 0 : Math.max(now, soon);
    /* in it, it is out as quickly as there is to be out and no quicker: a burst
     * through white water, where it was a cut to another place */
    if (cut) {
      L[0] = want;
    } else {
      spring(L, V, 0, want, roof || L[0] < now - DRY ? OUT_S : (want > L[0] ? RISE_S : SINK_S), dt);
    }
    cam[1] += L[0];
    /* out from the wave, which is where there is always room */
    const a = cam[0] - S.x;
    const b = (cam[1] - S.y - 1) ** 2 + (cam[2] - S.z) ** 2;
    const by = a * a + b < ROOM * ROOM ? Math.sqrt(ROOM * ROOM - b) - a : 0;
    if (cut) {
      O[0] = by;
    } else {
      spring(O, OV, 0, by, by > O[0] ? OUT_S : SINK_S, dt);
    }
    cam[0] += O[0];
  }

  /* How far up the lens would have to go from there to be well clear of the
   * water at t. */
  wants(x, y, z, t) {
    const D = this.at.brk.depth(x, y, z, t);
    return Math.max(0, (D.wet ? D.top : D.under) + DRY - y);
  }

  /* Is the lens in the water, `u` of its way out from the surfer and `out`
   * more from the wall? */
  walled(S, u, out) {
    const cam = this.cam;
    const y0 = Math.min(S.y + 0.9, cam[1]);
    return this.at.brk.depth(S.x + (cam[0] - S.x) * u + out, y0 + (cam[1] - y0) * u, S.z + (cam[2] - S.z) * u, this.t).wet;
  }

  /*
   * THE BOARD: the surfer's own eyes. The head goes where the board goes and
   * looks where it is pointed, held up a little toward level.
   */
  board(dt, S) {
    const L = this.head || (this.head = { f: new THREE.Vector3(), n: new THREE.Vector3(), ready: false });
    const k = L.ready && dt > 0 ? 1 - Math.exp(-dt * 9) : (L.ready ? 0 : 1);
    L.ready = true;
    /* the eyes go down the line, where the wave is going, more than the board
     * does: in the barrel that is the way out of it */
    const fx = S.fx + (S.tube ? 0.25 : 0);
    const fz = S.fz + (S.tube ? 1 : 0.35) * this.at.brk.dir;
    /*
     * Round and up are two things, and a head does the one at a time: never
     * straight up a wall or down one, for there is no way up in that and the
     * picture went right over on its way past it, and never round faster than a
     * head goes. A board landed tail first turned the lot about in one picture.
     */
    const steep = Math.sqrt(fx * fx + fz * fz);
    const way = Math.atan2(fx, fz);
    const high = clamp(Math.atan2(S.fy * (S.tube ? 0.15 : 0.5), steep), -LOOKS_UP, LOOKS_UP);
    if (k === 1 || L.way === undefined) {
      L.way = way;
      L.high = high;
    }
    let by = way - L.way;
    by -= 2 * Math.PI * Math.round(by / (2 * Math.PI));
    L.way += clamp(by * k, -HEAD_ROUND * dt, HEAD_ROUND * dt);
    L.high += clamp((high - L.high) * k, -HEAD_ROUND * dt, HEAD_ROUND * dt);
    L.f.set(Math.sin(L.way) * Math.cos(L.high), Math.sin(L.high), Math.cos(L.way) * Math.cos(L.high));
    /* A head stays nearly upright over a board that does not, and the more so
     * in a barrel, where the board is on a wall: leant over with it there, the
     * roof and the way out were off the top of the picture. */
    const lean = S.tube ? 0.16 : 0.2;
    this.v3.set(S.nx * lean, S.ny * lean + 1 - lean, S.nz * lean).normalize();
    L.n.lerp(this.v3, S.tube ? k * 0.4 : k).normalize();
    /* and in there they look out over their hands, and not at their feet */
    /* nor when it is going down that they are: a drop was a picture of a lap,
     * with the wave they were dropping down off the top of it */
    const down = S.tube ? -1.2 : -3.6 * (1 - 0.8 * clamp(-S.fy / 0.55, 0, 1));
    L.d = L.d === undefined ? down : L.d + (down - L.d) * k * 0.4;
    const cam = this.cam;
    /* IN THEIR HEAD, where the body has it: so it goes down as they crouch and
     * out over the rail as they lean, and their own arms and knees are where
     * they would be seen. The body is on springs, and a head rides on top of
     * it easier than that. */
    const E = this.people.eyes(L.e || (L.e = [0, 0, 0]));
    L.h = L.h || [...E];
    for (let i = 0; i < 3; i += 1) {
      L.h[i] += (E[i] - L.h[i]) * (k === 1 ? 1 : 1 - Math.exp(-dt * 22));
    }
    /* and in a barrel where they are, for the hand held out in front */
    const on = S.tube ? 0 : EYES_ON;
    L.on = L.on === undefined ? on : L.on + (on - L.on) * k * 0.6;
    const at = L.at || (L.at = [0, 0, 0]);
    at[0] = L.h[0] + L.f.x * L.on + L.n.x * EYES_UP;
    at[1] = L.h[1] + L.f.y * L.on + L.n.y * EYES_UP;
    at[2] = L.h[2] + L.f.z * L.on + L.n.z * EYES_UP;
    /* clear of their own knees and elbows: there quickly, and back at leisure */
    const [ax, ay, az] = at;
    this.people.clear(at);
    const O = L.off || (L.off = [0, 0, 0]);
    const far = (at[0] - ax) ** 2 + (at[1] - ay) ** 2 + (at[2] - az) ** 2;
    const out = k === 1 ? 1 : 1 - Math.exp(-dt * (far > O[0] * O[0] + O[1] * O[1] + O[2] * O[2] ? 30 : 5));
    O[0] += (at[0] - ax - O[0]) * out;
    O[1] += (at[1] - ay - O[1]) * out;
    O[2] += (at[2] - az - O[2]) * out;
    cam[1] = S.y + ay + O[1];
    cam[2] = S.z + az + O[2];
    /* and a head's breadth off the wall beside them, or the lens cuts it open
     * and there is sky where the wave was */
    let room = 0;
    while (room < 1 && this.at.brk.depth(S.x + ax + O[0] + room - WALL_OFF, cam[1], cam[2], this.t).wet) {
      room += 0.2;
    }
    L.room = L.room === undefined || k === 1 ? room : L.room + (room - L.room) * (1 - Math.exp(-dt * (room > L.room ? 14 : 3)));
    cam[0] = S.x + ax + O[0] + L.room;
    this.v3.copy(L.f).multiplyScalar(8);
    this.fv.set(cam[0], cam[1], cam[2]);
    this.v3.add(this.fv).addScaledVector(L.n, L.d);
    cam[3] = this.v3.x;
    cam[4] = this.v3.y;
    cam[5] = this.v3.z;
    this.fm.lookAt(this.fv, this.v3, L.n);
    this.quat.setFromRotationMatrix(this.fm);
    this.useQuat = true;
    this.eyes = true;
    this.fov = FOV_BOARD;
  }

  /* How far right of the middle that is, in halves of the screen. Measured
   * when a page comes up or the window changes, and not each frame. */
  beside() {
    const page = this.setup ? this.setup.el : this.hud.panel;
    const w = window.innerWidth;
    const now = performance.now();
    if (this.sideOf !== page || this.sideW !== w) {
      this.sideOf = page;
      this.sideW = w;
      /* and again for a moment: a phone that is turned lays its page out late */
      this.sideTill = now + 600;
    }
    if (now < this.sideTill) {
      this.side = clamp(page.getBoundingClientRect().right / w, 0.3, 0.8);
    }
    return this.side;
  }

  aim(camera) {
    this.people.inside(this.eyes);
    if (this.useQuat) {
      camera.quaternion.copy(this.quat);
    }
    if (this.hud && (this.setup || (this.edit && !this.paged && !this.hud.panel.hidden)) && camera.aspect > 1.2) {
      /* the page is on the left: the surfer goes in the middle of what it
       * leaves, however much of a phone it takes */
      camera.rotateY(Math.atan(Math.tan((this.fov * Math.PI) / 360) * camera.aspect * this.beside()));
    }
    if (this.aside > 0.002) {
      camera.rotateY(Math.atan(Math.tan((this.fov * Math.PI) / 360) * camera.aspect * this.aside));
    }
    if (this.above > 0.002) {
      camera.rotateX(-Math.atan(Math.tan((this.fov * Math.PI) / 360) * this.above));
    }
    const tall = camera.aspect < 0.9 && !this.eyes && !this.setup && !this.edit;
    const fov = this.fov * (tall ? TALL : 1);
    if (Math.abs(camera.fov - fov) > 0.02) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (tall) {
      this.middle(camera);
    }
  }

  /*
   * A PHONE HELD UPRIGHT is a third as wide as the picture the lens was set for,
   * and whoever stood a third of the way over in that was half out of this one:
   * it is turned to them by as much as they are too far over, and is a little
   * wider, for the marks are over their head there and not beside them.
   */
  middle(camera) {
    const S = this.people.self;
    const e = camera.matrixWorld.elements;
    if (!S.on) {
      return;
    }
    const x = S.x + S.nx * 0.9 - camera.position.x;
    const y = S.y + S.ny * 0.9 - camera.position.y;
    const z = S.z + S.nz * 0.9 - camera.position.z;
    camera.updateMatrixWorld();
    const over = x * e[0] + y * e[1] + z * e[2];
    const deep = -(x * e[8] + y * e[9] + z * e[10]);
    if (deep > 1) {
      const most = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 0.3;
      const by = over / deep;
      camera.rotateY(Math.atan(clamp(by, -most, most)) - Math.atan(by));
      /* and so that their head is out from under the marks, for as long as the
       * board is over the meter: at the top of a turn it was nobody's */
      const half = Math.tan((camera.fov * Math.PI) / 360);
      const E = this.people.eyes(this.top3 || (this.top3 = [0, 0, 0]));
      const h = (E[0] - S.nx * 0.9) * e[4] + (E[1] + 0.3 - S.ny * 0.9) * e[5] + (E[2] - S.nz * 0.9) * e[6];
      const up = (x * e[4] + y * e[5] + z * e[6]) / deep;
      const head = up + h / deep - UNDER * half;
      const foot = up - 1.1 / deep + OVER_METER * half;
      const by2 = clamp(head, 0, Math.max(0, foot));
      if (by2 > 0 && this.state !== 'over' && this.state !== 'rival') {
        camera.rotateX(Math.atan(up) - Math.atan(up - by2));
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* The film                                                          */
  /* ---------------------------------------------------------------- */

  /*
   * THE EDIT: the heat's waves one after another on the film's own clock,
   * seconds, `at` a moment of it. A friend's footage where they had the
   * surfer in frame, and the bot quad's shots by turns between.
   */
  startEdit() {
    if (this.take.length < 20) {
      return;
    }
    this.people.alone(true);
    /* The best of them last, the next best first, and whatever went wrong
     * between the two: a film is not in the order the heat was. */
    const by = [...new Set(this.take.map((q) => q.w))].sort((a, b) => (this.marks[b] || 0) - (this.marks[a] || 0));
    const T = (by.length > 2 ? [by[1], ...by.slice(2), by[0]] : by.reverse()).flatMap((w) => this.take.filter((q) => q.w === w));
    const last = T[T.length - 1].w;
    const first = Boolean(this.result && this.result.place === 1);
    /* each wave from a moment before the rope is let go */
    const keep = [];
    let clock = 0;
    let was = null;
    for (let i = 0; i < T.length; i += 1) {
      const q = T[i];
      const soon = T[i + 45];
      if (q.since < 0 && !(soon && soon.w === q.w && soon.since >= 0)) {
        continue;
      }
      if (q.since >= 0 && q.state >= DOING.down && q.over === undefined) {
        q.over = was && was.w === q.w && was.over !== undefined ? was.over + (q.t - was.t) : 0;
      }
      /* and no longer than there is something to see: a fall till they are
       * under, and somebody off the back of it hardly at all; but whoever has
       * won the heat has both arms in the air at the end of it */
      const won = q.state === DOING.out && q.w === last && first;
      if (won) {
        q.claim = true;
      }
      if (q.in > 0.25 || q.over > (q.state === DOING.down ? 2.4 : (won ? 2.6 : 0.7))) {
        continue;
      }
      clock += was && was.w === q.w ? q.t - was.t : (was ? 0.001 : 0);
      q.at = clock;
      keep.push(q);
      was = q;
    }
    if (keep.length < 20) {
      return;
    }
    this.film = keep;
    this.edit = {
      t: 0, end: 0, i: 0, rate: 1, view: 0, set: -1, by: new Set(), q: {},
    };
    this.edit.end = planEdit(keep, this.edit.by, (q) => this.fromLand(q), (q) => this.seenAhead(q));
    this.held = true;
    this.off = null;
  }

  playEdit(dt) {
    const e = this.edit;
    const F = this.film;
    e.t = this.screen ? Math.min(e.end, e.t + dt * e.rate) : e.t + dt * e.rate;
    if (F[e.i].at > e.t) {
      e.i = 0;
    }
    while (e.i + 1 < F.length && F[e.i + 1].at <= e.t) {
      e.i += 1;
    }
    const a = F[e.i];
    const b = F[Math.min(F.length - 1, e.i + 1)];
    if (e.sea !== undefined && Math.abs(a.t - e.sea) > 0.6) {
      /* cut to another part of the sea: the spray of the last one is not in it */
      this.people.filmCut();
    }
    e.sea = a.t;
    const jump = b.w !== a.w || b.t - a.t > 0.2 || b.t < a.t;
    const u = jump || b.at <= a.at ? 0 : clamp((e.t - a.at) / (b.at - a.at), 0, 1);
    const mix = (k) => a[k] + (b[k] - a[k]) * u;
    const S = this.people.self;
    this.t = mix('t');
    S.on = true;
    S.k = a.k;
    S.x = mix('x') + this.at.brk.crestX(a.k, this.t);
    const flip = a.fx * b.fx + a.fy * b.fy + a.fz * b.fz < 0;
    for (const k of ['fx', 'fy', 'fz']) {
      S[k] = flip ? a[k] : mix(k);
    }
    for (const k of ['y', 'z', 'nx', 'ny', 'nz', 'vx', 'vy', 'vz', 'crouch', 'lean', 'want', 'sent', 'stall', 'drive', 'yaw', 'rel', 'u']) {
      S[k] = mix(k);
    }
    S.state = a.state;
    S.tube = a.tube;
    S.grab = a.grab;
    S.claim = a.claim;
    S.proud = a.proud || 0;
    S.since = a.since;
    S.z0 = a.z0;
    /* and their board where it was then: it was left wherever the heat ended,
     * and whoever fell in the film was tied to it from half a bay away */
    S.pick = -1;
    S.board = a.board ? (this.filmed = this.filmed || new Float64Array(9)) : null;
    if (a.board) {
      const c = b.board || a.board;
      for (let i = 0; i < 9; i += 1) {
        S.board[i] = a.board[i] + (c[i] - a.board[i]) * u;
      }
      S.board[0] += this.at.brk.crestX(a.k, this.t);
    } else {
      this.people.outside(true, this.t);
    }
    this.people.steady(S, this.t);
    Object.assign(e.q, {
      rel: S.rel, h: a.h, ph: a.ph, lean: S.lean,
    });
    const head = e.view === 1;
    const credit = a.cut && !head ? trf('Filmed by {0}', a.f.name) : '';
    if (this.hud && this.hud.last.credit !== credit) {
      this.hud.last.credit = credit;
      this.hud.credit.textContent = credit;
    }
    if (head && a.state !== DOING.down) {
      this.board(dt, S);
    } else if (a.cut && !head) {
      const g = a.f;
      const h = b.cut && b.set === a.set ? b.f : g;
      const v = h === g ? 0 : u;
      this.fq.fromArray(g.q).slerp(this.fl.fromArray(h.q), v);
      this.through(g.x + (h.x - g.x) * v, g.y + (h.y - g.y) * v, g.z + (h.z - g.z) * v, this.fq, g.bot, S.x, S.y + 1, S.z);
    } else {
      const W = SHOTS[head ? 'chase' : a.shot] || SHOTS.chase;
      const one = b.set === a.set;
      this.shoot(W, a, S, dt, e, one ? mix('cx') - mix('x') : a.cx - a.x, one ? mix('cy') : a.cy);
    }
    if (this.screen) {
      this.screen.frame(e.t * 1000, credit || tr(head ? 'Board cam' : 'Filmed by the bot quad'));
      /* a pad's B or Close is heard inside frame, and takes the screen */
      if (this.screen && e.t >= e.end && e.rate > 0) {
        this.screen.over();
      }
    } else if (e.t >= e.end + 1) {
      e.t = 0;
      e.i = 0;
    }
  }

  /* The tripod: over the heads of whoever is about where the quads take off,
   * and a few steps toward the sea from it. */
  tripod(x, z) {
    const p = this.at.spawn;
    const far = Math.hypot(x - p.x, z - p.z) || 1;
    const L = this.stand || (this.stand = [0, 0, 0]);
    L[0] = p.x + ((x - p.x) * STAND) / far;
    L[1] = p.y + STAND;
    L[2] = p.z + ((z - p.z) * STAND) / far;
    return L;
  }

  /* Whether a moment of the take is seen from there, with no land in the way
   * and near enough to be somebody. */
  fromLand(q) {
    const g = this.at.ground;
    if (!this.at.spawn || !g || !g.floor) {
      return false;
    }
    const x = q.x + this.at.brk.crestX(q.k, q.t);
    const [a, b, c] = this.tripod(x, q.z);
    if (Math.hypot(x - a, q.z - c) > FAR_LAND) {
      return false;
    }
    for (let u = 0.02; u < 0.96; u += 0.03) {
      if (g.floor(a + (x - a) * u, c + (q.z - c) * u) > b + (q.y - b) * u - 1.5) {
        return false;
      }
    }
    /* nor the wave itself: somebody deep on it is behind the white of it */
    const far = Math.hypot(x - a, q.z - c);
    for (let m = 1.6; m < 60; m += m < 30 ? 0.8 : 6) {
      const u = 1 - m / far;
      if (this.at.brk.depth(a + (x - a) * u, b + (q.y + 1 - b) * u, c + (q.z - c) * u, q.t).wet) {
        return false;
      }
    }
    return true;
  }

  /* And whether they are from out in front of the wave, with none of it between. */
  seenAhead(q) {
    const B = this.at.brk;
    const x = q.x + B.crestX(q.k, q.t);
    return ![2, 4, 7, 11].some((d) => B.depth(x + d, q.y + 1, q.z, q.t).wet);
  }

  /* One of the bot quad's: hung off the middle of the surfer's line, `mx`
   * across from them and at height `my`, drifting in a little. */
  shoot(W, a, S, dt, e, mx, my) {
    const B = this.at.brk;
    const cam = this.cam;
    this.useQuat = false;
    this.eyes = false;
    this.fov = W.fov;
    let cut = false;
    if (e.set !== a.set) {
      e.set = a.set;
      e.from = a.at;
      cut = true;
    }
    if (W.land) {
      /* from the land: a wave and a half high is the picture, and it is
       * followed as a hand on a tripod does, a little behind */
      const L = this.tripod(S.x, S.z);
      const { h } = B.size;
      cam[0] = L[0];
      cam[1] = L[1];
      cam[2] = L[2];
      this.fov = (360 / Math.PI) * Math.atan((h * 0.8) / Math.hypot(L[0] - S.x, L[2] - S.z));
      cam[3] = S.x + mx;
      cam[4] = h * 0.42;
      cam[5] = S.z + h * 0.3 * B.dir;
      return;
    }
    if (!W.at) {
      /* a ski out on the shoulder with a long lens, on the swell: it keeps
       * its distance, and the lens keeps the wave's height in the frame */
      cam[1] = 4.5 + 0.5 * Math.sin(this.t * 0.9);
      cam[2] = Math.min(B.zOut + 50, S.z * B.dir + 64) * B.dir;
      /* clear of the same wave's front further down the line, which bows */
      cam[0] = S.x + 34 + Math.max(0, B.bow(S.z) - B.bow(cam[2]));
      const far = Math.hypot(cam[0] - S.x, cam[2] - S.z);
      this.fov = (360 / Math.PI) * Math.atan((B.size.h * 0.62) / far);
    } else {
      const drift = 1 - 0.05 * clamp((e.t - e.from) / 2.9, 0, 1.6);
      const o = drift * (W === SHOTS.tube || W === SHOTS.mouth ? 0.82 + B.size.h * 0.014 : hangs(B.size.h));
      cam[0] = S.x + mx + W.at[0] * o;
      if (W.low) {
        my = Math.min(my, W.low * a.h);
      }
      cam[1] = my + W.at[1] * o;
      cam[2] = S.z + W.at[2] * o * B.dir;
    }
    /* whoever falls is drawn on the outside of what has them */
    const out = S.board ? this.people.out : 0;
    cam[0] += out;
    this.dry(cam, S, W === SHOTS.tube, cut ? -1 : dt);
    /* the lens is most of the way with them, and never quite */
    cam[3] = S.x + out + mx * 0.35 + W.look[0];
    /* and off the ski not so far over their head that a small wave leaves them
     * under the bottom of it. (Nor so far under their feet when the water has
     * put it in beside them: from low in front of a wave that has not stood up
     * yet, which is the drop at a place where they start high, there was no
     * room for it, and what it looked at was the water under the board.) */
    const near = W.at ? clamp((this.pull - 0.3) / 0.5, 0, 1) : 1;
    cam[4] = S.y + (my - S.y) * 0.35 * near + W.look[1] * (W.at ? 1 : Math.min(1, B.size.h / 14));
    cam[5] = S.z + W.look[2] * B.dir;
  }

  watch() {
    if (!this.edit || this.screen || typeof document === 'undefined') {
      return;
    }
    const H = this.hud;
    const e = this.edit;
    this.shutPages();
    const top = () => {
      e.i = 0;
      e.set = -1;
      this.off = null;
      if (this.head) {
        this.head.ready = false;
      }
      this.people.filmCut();
    };
    e.t = 0;
    e.view = 0;
    e.rate = 1;
    top();
    const F = this.film;
    const by = [...e.by];
    this.screen = new FilmScreen(this.env.root || H.box.parentNode, {
      kicker: 'Your heat',
      title: this.course.name,
      line: by.length ? trf('Filmed by {0}', andOf(by)) : listOf(this.result.size, mark(this.result.total)),
      ms: e.end * 1000,
      cuts: F.filter((q, i) => i > 0 && q.set !== F[i - 1].set).map((q) => q.at * 1000),
      views: ['The edit', 'Board cam'],
      canvas: this.env.canvas,
      audio: this.env.audio,
      file: `webFPV ${this.course.name} ${mark(this.result.total)}`,
    }, {
      seek: (t) => {
        e.t = t / 1000;
        top();
      },
      play: (on) => {
        e.rate = on ? 1 : 0;
      },
      view: (i) => {
        e.view = i;
        e.set = -1;
        if (this.head) {
          this.head.ready = false;
        }
      },
      close: () => this.unwatch(),
    });
  }

  unwatch() {
    if (!this.screen) {
      return;
    }
    this.screen.dispose();
    this.screen = null;
    this.held = true;
    if (this.edit) {
      this.edit.rate = 1;
      this.edit.view = 0;
      this.edit.set = -1;
      this.showPanel();
    }
  }

  /* ---------------------------------------------------------------- */

  paint() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const m = this.model;
    const L = H.last;
    const put = (k, node, text) => {
      if (L[k] !== text) {
        L[k] = text;
        write(node, text);
      }
    };
    const word = (k, node, text) => {
      if (L[k] !== text) {
        L[k] = text;
        write(node, tr(text));
      }
    };
    const flag = (k, node, cls, on) => {
      if (L[k] !== on) {
        L[k] = on;
        node.classList.toggle(cls, on);
      }
    };
    const page = Boolean(this.edit || this.setup);
    flag('replay', H.box, 'is-edit', page);
    /* in a room, with a while to wait, who is where is up over the sea */
    if (this.shared && this.state === 'sit' && this.marks.length && H.heat.hidden && this.startAt - this.t > 2.5) {
      this.showHeat(true);
    } else if ((this.state === 'tow' || this.state === 'ride') && !H.heat.hidden) {
      H.heat.hidden = true;
    }
    flag('rival', H.box, 'is-rival', Boolean(this.rival));
    flag('sit', H.box, 'is-sat', !page && this.state === 'sit');
    flag('eyes', H.box, 'is-eyes', this.camMode === 'board' || (this.state === 'sit' && !this.shared));
    flag('busy', H.box, 'is-busy', !page && (this.state === 'tow' || this.state === 'ride'));
    flag('over', H.box, 'is-over', !page && (this.state === 'over' || !H.heat.hidden));
    const own = this.setup && this.ridden && this.ridden.take.mine ? this.ridden.take : null;
    if (L.own !== own) {
      L.own = own;
      H.mine.hidden = !own;
      if (own) {
        H.kept.textContent = mark(own.mark);
      }
    }
    if (page) {
      H.wipe.hidden = true;
      L.wipe = -1;
      return;
    }
    word('best', H.best, `Wave ${Math.min(WAVES, this.wave + 1)} of ${WAVES}, ${this.at.brk.set[this.nth(m.k)].name}`);
    /* a barrel is worth more the longer they are in it, and it is seen to be:
     * the mark goes up as they stand there, and what it is worth so far is
     * under the speed */
    const now = this.card.running(m);
    put('time', H.time, mark(this.state === 'over' ? this.marks[this.marks.length - 1] : now));
    const h = heatOf(this.marks);
    if (this.lead && (this.state === 'tow' || this.state === 'ride')) {
      put('split', H.split, this.lead);
    } else {
      word('split', H.split, this.marks.length ? `Best ${COUNT} so far: ${mark(h.total)}` : (this.state === 'ride' ? '' : `${this.at.brk.size.name}, ${MODE_NAMES[this.mode]}`));
    }
    put('speed', H.speed, String(Math.round(m.speed * 3.6)));
    if (m.tube > 0) {
      const more = mark(now - this.card.score);
      put('style', H.style, more > 0 ? `${tr('Barrel')} +${more}` : tr('Barrel'));
    } else {
      word('style', H.style, this.pumpMs > 0 ? 'Pump' : '');
    }
    const fl = Math.round(this.card.flow(m.ride) * 40) / 40;
    if (L.fl !== fl) {
      L.fl = fl;
      H.fill.style.transform = `scaleX(${fl})`;
      put('times', H.times, fl > 0 ? `x${this.card.times(m.ride).toFixed(1)}` : '');
    }
    flag('full', H.flow, 'is-full', fl > 0.95);
    /* the meter: the shoulder, the pocket, the barrel, and where it shuts */
    const u = Math.round(clamp((m.ph - METER_FROM) / (METER_TO - METER_FROM), 0, 1) * 200) / 2;
    if (L.u !== u) {
      L.u = u;
      H.dot.style.transform = `translateX(${u}%)`;
    }
    /* once it is time to go it is, till there is time to spare: at the very
     * edge of it the word and the colours went on and off */
    this.ending = this.state === 'ride' && m.tube > 0 && m.due > (this.ending ? 0.05 : 0.3) ? this.ending || 1 : 0;
    flag('hot', H.meter, 'is-hot', m.tube > 0 && m.ph < SHUTS - 0.5 && !this.ending);
    /* coming down on them, or about to shut on them, or in a barrel that is
     * about to end with them in it, which is not to be seen from in there */
    if (this.state === 'tow' || this.state === 'ride') {
      const pit = m.brk.lineAt(m.k, m.z + 8)[2];
      this.soft = m.tube > 0 ? false : (this.soft ? pit < 0.55 : pit < 0.35);
    }
    flag('soft', H.meter, 'is-soft', Boolean(this.soft));
    flag('told', H.meter, 'is-told', Boolean(this.pit) && this.flashMs > 0);
    flag('now', H.meter, 'is-now', m.tube > 0 ? m.ph >= SHUTS - 0.5 || this.ending > 0 : m.ph >= (this.soft ? 0.4 : 0.25));
    /* the white water that wipes one wave off and the next one on */
    /* sitting out the back in a room, the wave is still to come: the sea is
     * seen till the last half second before it */
    const R = this.rival;
    const w = this.state === 'over' ? (this.leaveAt > 0 ? clamp((this.overMs - this.leaveAt + 700) / 600, 0, 1) : 0)
      : (R ? clamp(1 - Math.min(this.overMs / 1000, R.end - this.t) / 0.4, 0, 1) : clamp(1 - (this.t < this.startAt ? Math.min((this.startAt - this.t) / 0.5, this.shared ? 1 : (this.t - this.startAt + OPEN_S) / 0.4) : (this.t - this.startAt) / 0.3), 0, 1));
    const wipe = Math.round(w * 40) / 40;
    if (L.wipe !== wipe) {
      if (wipe > 0 && !(L.wipe > 0)) {
        H.word.textContent = this.pageSays();
      }
      L.wipe = wipe;
      H.wipe.style.setProperty('--w', String(wipe));
      H.wipe.hidden = wipe <= 0;
    }
    const sit = this.state === 'sit' ? trf('The next wave is coming: {0}', Math.max(1, Math.ceil(this.startAt - this.t))) : this.brief(this.coach());
    if (L.tip !== sit) {
      L.tip = sit;
      H.tip.textContent = sit;
      H.tip.hidden = !sit;
    }
    /* the one that cannot wait, and is read out of the corner of an eye */
    flag('out', H.tip, 'is-now', Boolean(sit && this.ending && m.tube > 0));
    const Q = this.lesson;
    /* (nobody going over the falls is told how to turn) */
    const move = this.state === 'tow' || (this.state === 'ride' && m.state !== 'down') ? Q.now : null;
    /* another pair of hands picked up mid lesson has its own key said */
    const wet = m.state !== 'air';
    /* the width too, for a phone turned over while a card is up */
    const said = move && `${move} ${wet} ${Q.far} ${this.mode} ${this.hand('go')} ${window.innerWidth}`;
    if (L.move !== said) {
      L.move = said;
      const all = MOVES.find((x) => x.id === move);
      const hand = this.mode === 'manual' && all && all.hand;
      const w = all && wet && all.first ? all.first : (all && all.far && Q.far ? all.far : all);
      H.learn.hidden = !w;
      H.box.classList.toggle('is-taught', Boolean(w));
      if (w) {
        H.cap.textContent = this.said(w.key) + (w.then ? ` + ${this.said(w.then)}` : '');
        H.words.textContent = tr(hand || w.says);
      }
      this.clearOfRestart();
    }
    if (move) {
      const ring = Math.round(Q.ring * 48) / 48;
      if (L.ring !== ring) {
        L.ring = ring;
        H.ring.style.setProperty('--r', `${ring * 100}%`);
      }
      flag('ticked', H.learn, 'is-done', Q.tick > 0);
      flag('mixed', H.learn, 'is-wrong', Q.wrong);
    }
    flag('taught', H.box, 'is-taught', Boolean(move));
    put('note', H.note, this.noteUp() ? this.note : '');
    const show = this.flashMs > 0 ? this.flash : '';
    if (L.flash !== show) {
      L.flash = show;
      H.flash.textContent = show;
      H.flash.classList.toggle('is-on', Boolean(show));
      if (show && this.gain) {
        H.flash.append(el('small', '', this.gain));
      }
      this.gain = '';
    }
  }

  dispose() {
    const { marks, notes, falls, got, steered, top, tubeS, take, field } = this;
    kept = this.setup || this.edit || this.result || marks.length >= WAVES ? null : {
      key: this.heatKey(),
      heat: { marks, notes, falls, got, steered, top, tubeS, field, take },
    };
    this.hands.dispose();
    if (this.screen) {
      this.screen.dispose();
      this.screen = null;
    }
    const P = this.people;
    P.self.on = false;
    P.keep(null);
    P.alone(false);
    P.with(null);
    P.filmCut();
    P.wear(0);
    P.learnRest();
    this.shutPages();
    this.at.clock.from = null;
    this.at.clock.t = this.t;
    if (this.at.fleet) {
      this.at.fleet.keepClear(false);
    }
    if (this.sound) {
      this.sound.dispose();
    }
    if (this.hud) {
      this.hud.box.remove();
    }
  }
}
