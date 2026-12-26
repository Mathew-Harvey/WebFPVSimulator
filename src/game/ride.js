/*
 * ride.js: the downhill courses ridden, not filmed. The owner's ask of
 * 2026-12-22: "your job is to chase and film the riders with quads... or...
 * you can ride and be filmed either on by a bot flying or in multi player".
 *
 * This is the ride in the shell: the bike's model (./ridemodel.js), the
 * rider drawn on the map's sixth bike, the view from the helmet with the
 * bike itself in it or from the bot quad behind, the
 * sounds (./ridesound.js), the clock with its splits, the screen, and the
 * edit, the run played back as the bot quad filmed it.
 *
 * ONE RIDER ON THE TRACK, against the clock (the owner, 2026-12-23). Alone it
 * is this one, with their own best run as a see-through ghost if they turn it
 * on. In a room the riders take turns (./rideturns.js): the gate is held
 * while somebody else is on their way down.
 *
 * IN A ROOM the others see the bike (wire(), which the shell sends in place
 * of the quad's pose, src/net/pose.js FLAG_RIDE) and film it. Whoever is
 * filming is handed in every frame (filmer()): their quad is one more
 * camera on V, live, and what it saw is kept with the run, so the edit is
 * cut from their footage wherever they had the rider in frame.
 *
 * FOR THE LATENCY RULE. The quad's plant is held where it stands (the
 * shell's poseLock) and this module is only fetched when somebody rides, so
 * a flight costs one null check a frame for all of it. The ride's own path
 * from stick to screen is one frame: the sticks are read, the model stepped
 * and the lens placed in the frame they are drawn in, and nothing here is
 * smoothed that the rider steers by.
 *
 * THE STICKS, as the quad's on a radio:
 *   pitch forward  pedal          pitch back   brake, and a pop off a lip
 *   roll           steer          yaw          whip the bike in the air
 * and on a game pad as every game on wheels has it (../input/bodyhands.js reads
 * it, and the Controls page moves any of this to another key or button):
 * the right trigger pedals and the left one brakes, the left stick steers,
 * A hops, the right stick whips, the right shoulder is the camera and Y held
 * is the top of the hill. On a keyboard, the way every bike game has them: W or up to pedal, S,
 * down or Space to brake, A and D or left and right to steer, Q and E to
 * whip. On a phone, a drag on the left steers and two buttons on the right.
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
import { pointAt, legAt } from '../maps/downhill/course.js';
import { NUMBERS, WHO } from '../maps/downhill/riders.js';
import { HOURS } from '../maps/downhill/hours.js';
import { RideModel, RIDE_STEP, surfaceOf } from './ridemodel.js';
import { RideSound } from './ridesound.js';
import { earOf } from './ridecrowd.js';
import { BodyHands, HIT } from '../input/bodyhands.js';
import { controlsRow } from '../input/rig.js';
import { FilmScreen } from '../ui/filmscreen.js';
import { SetupSheet, make, resultActs, sheetLook } from '../ui/gamesheet.js';
import {
  ghostAt, ghostList, ghostOn, ghostRead, hasGhostList, keepGhost, ownGhost, tapeOfTake,
} from '../share/rideghosts.js';
import { rehearse } from '../ui/rehearse.js';
import { speedLines } from '../ui/speedlines.js';
import { paceOf } from './ridepace.js';
import { Turns } from './rideturns.js';
import { dayOf, fieldOf, keepDay, leadOf, placeAt, rowsOf, tableOf } from './raceday.js';
import { MEDALS, coach, medalTimes, medalsOf, mostToFind, nextMedal } from './ridegoals.js';
import { closePadRow, litNow, padFaces, padRowKey } from '../ui/padkeys.js';
import { HighFive } from './highfive.js';
import { tr, trf } from '../i18n/i18n.js';
import { mini } from './minievents.js';
import { locked, tracksOf } from '../share/steamlock.js';
import {
  LessonCard, RIDE_MOVES, bodyButtons, capOf, kindName, lessonFor, lessonPrefs, teachAgain,
} from './lesson.js';

export const MODE_NAMES = { assist: 'Assisted', manual: 'Manual' };

/* Whether somebody stood at q has their head, or the hands over it, between a
 * lens and what it looks at, or is so near the lens as to fill it. */
export function inWay(lens, to, q) {
  const dx = to[0] - lens[0];
  const dz = to[2] - lens[2];
  const l2 = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((q.x - lens[0]) * dx + (q.z - lens[2]) * dz) / l2));
  const [ex, ez] = [lens[0] + dx * u - q.x, lens[2] + dz * u - q.z];
  const far = u * Math.sqrt(l2);
  const y = lens[1] + (to[1] - lens[1]) * u;
  return u < 0.97 && ex * ex + ez * ez < (far < 1.5 ? 1.2 : 0.2) && y < q.y + 2 && y > q.y - 0.3;
}

/* Whether a banner stands between a lens and a bike: `runs` are the barriers'
 * own lines, their feet, and a banner is a metre high. The solids there are
 * two rails, which hide nothing, so a lens set down low behind one had a
 * helmet going along the top of a sheet for its picture. */
export function behindBanner(lens, to, runs) {
  const [ax, az] = [lens[0], lens[2]];
  const [dx, dz] = [to[0] - ax, to[2] - az];
  for (const pts of runs) {
    for (let i = 1; i < pts.length; i += 1) {
      const [p, q] = [pts[i - 1], pts[i]];
      const [ex, ez] = [q.x - p.x, q.z - p.z];
      const n = dx * ez - dz * ex;
      if (n > -1e-6 && n < 1e-6) {
        continue;
      }
      const u = ((p.x - ax) * ez - (p.z - az) * ex) / n;
      const v = ((p.x - ax) * dz - (p.z - az) * dx) / n;
      /* down to the bike's axles, not only to the rider's chest */
      if (u > 0 && u < 1 && v >= 0 && v <= 1 && lens[1] + (to[1] - 0.6 - lens[1]) * u < p.y + (q.y - p.y) * v + 1.02) {
        return true;
      }
    }
  }
  return false;
}

/* This browser's own bests, one a course a mode: { ms, splits }. A track laid
 * out again is another track: a best with another number of splits in it was
 * ridden on the old one, and nobody would ever beat it. */
const BEST_KEY = 'webfpv.downhill.best2.';
const PREF_KEY = 'webfpv.downhill.ride';
/* Round the rider on the set up page: how far off their nose the camera is, and
 * to which side; and what of them it has to see, m across and up. */
const STANDS = [[0.52, 1], [0.52, -1], [0.85, 1], [0.85, -1], [0.25, 1], [1.2, 1], [1.2, -1]];
const LOOKED = [[0, 0.4], [0, 1], [0, 1.6], [-0.8, 0.9], [0.8, 0.9]];
/* What is still owed of a step no bike could make (owe() in the ride), after
 * one more of the model's: `by` is the step, `most` what is let go of it. */
const PAID = Math.exp(-RIDE_STEP * 9);
const PAID_MOST = 0.06;
const owing = (o, by, most) => {
  const all = o + (by > most ? by - most : (by < -most ? by + most : 0));
  /* and no more of a big one at once than a hard landing moves anybody */
  const n = all - Math.max(-PAID_MOST, Math.min(PAID_MOST, all * (1 - PAID)));
  return n < 0.004 && n > -0.004 ? 0 : n;
};
/* How much of the hill is on a rider at the gate, at the line, and more for
 * each time on the ground. */
const CLEAN = 0.08;
const DIRTY = 1.7;
const FALLEN = 0.3;
function readBest(id, mode, splits) {
  try {
    const key = `${BEST_KEY}${id}.${mode}`;
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    if (v && Array.isArray(v.splits) && v.splits.length !== splits) {
      localStorage.removeItem(key);
      return null;
    }
    return v && v.ms > 0 && Array.isArray(v.splits) && v.splits.every(Number.isFinite) ? v : null;
  } catch (e) {
    return null;
  }
}
function writeBest(id, mode, best) {
  try {
    localStorage.setItem(`${BEST_KEY}${id}.${mode}`, JSON.stringify(best));
  } catch (e) {
    /* private mode: the best lasts the session */
  }
}
/* The most style in one run, a track, whichever mode. */
const STYLE_KEY = 'webfpv.downhill.style.v1.';
function readStyle(id) {
  try {
    const n = Number(localStorage.getItem(STYLE_KEY + id));
    return n > 0 ? Math.round(n) : 0;
  } catch (e) {
    return 0;
  }
}
function writeStyle(id, n) {
  try {
    localStorage.setItem(STYLE_KEY + id, String(n));
  } catch (e) {
    /* the most of the session */
  }
}
/* The light a track is ridden in (../maps/downhill/hours.js), and what its own
 * is called. One whose own is as good as one of the others has not that one
 * as well, and the one in the rain is never in the sun. */
const HOUR_NAMES = {
  midday: 'Midday', overcast: 'Overcast', dusk: 'Dusk', night: 'Night',
};
const OWN_HOUR = {
  dhsteps: 'Golden hour', dhridge: 'Golden hour', dhboreal: 'Midday', dhkaiser: 'Sundown', dhedel: 'After the rain',
  dhloup: 'Overcast', dhstein: 'Late afternoon', dhours: 'Midday', dhrenard: 'Golden hour', dhhollow: 'Morning',
};
const hoursAt = (id) => HOURS.filter((h) => HOUR_NAMES[h] !== OWN_HOUR[id] && !(id === 'dhloup' && h === 'midday'));
const hourAt = (id, h) => (hoursAt(id).includes(h) ? h : 'own');

function readPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    return {
      mode: p.mode === 'manual' ? 'manual' : 'assist', steady: Boolean(p.steady), taught: Number(p.taught) || 0, ghost: p.ghost === true, cam: p.cam === 'helmet' ? 'helmet' : 'chase', hour: HOURS.includes(p.hour) ? p.hour : 'own', kit: Number.isInteger(p.kit) ? p.kit : 0,
      ...lessonPrefs(p),
    };
  } catch (e) {
    return { mode: 'assist', steady: false, taught: 0, ghost: false, cam: 'chase', hour: 'own', kit: 0 };
  }
}
function writePrefs(p) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch (e) {
    /* the choice lasts the session */
  }
}

/* Whether there is a run of anything in this browser: whoever did one before
 * there was a lesson is not given it. */
function rode() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith(BEST_KEY));
  } catch (e) {
    return false;
  }
}

/* To the thousandth, which is what the lists go by: two times that read the
 * same are the same. Whole milliseconds first, or 59.9996 s reads 0:60.000.
 * The clock on the way down goes by hundredths. */
export function fmt(ms, places = 3) {
  const t = Math.max(0, Math.round(ms));
  const s = String(Math.floor(t / 1000) % 60).padStart(2, '0');
  const f = String(t % 1000).padStart(3, '0').slice(0, places);
  return `${Math.floor(t / 60000)}:${s}.${f}`;
}
/* Points as they are read: 12,480. */
const many = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const delta = (ms) => `${ms < 0 ? '-' : '+'}${(Math.abs(ms) / 1000).toFixed(2)}`;

/* The camera's own words, radians: how far the head looks down past the
 * bike, and the two lenses, vertical degrees. */
const HEAD_DOWN = 0.37;
const FOV_HELMET = 88;
/* where the rider's eye is on the bike, stood on it on the level */
const EYE = [0.08, 1.5, 0];
/* where the shoulders are from it as it looks: right, down and behind */
const SHOULDERS = [0.27, -0.46, 0.06];
const FOV_FAST = 9;
/* how far to the side of a rider who has come off the lens stays, m */
const FALL_BESIDE = 2.8;
/* How badly each thing between it and them hides them: a wall, a banner or a
 * gate's leg, somebody watching. */
const FALL_HID = [40, 14, 9];
const FALL_ROUND = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);
const FOV_CHASE = 68;
/* a little nearer to somebody who is down: they lie flat, and at the wide end
 * they were a smudge in the grass */
const FOV_FALL = 56;
/* and nearer still as they come to rest: so much of the picture's height is
 * round them, m, which has somebody flat on the ground across a third of it */
const FALL_TALL = 2.3;
/* the sweep of ink between lying there and rolling again: this long before
 * the bike is back, ms */
const WIPE_MS = 170;
const FOV_FRIEND = 78;
const LENS_AHEAD = 0.6;
/* How long a move of the lesson that nobody makes stays up, s: the hill is
 * under it. */
const TIP_S = 8;

/* A friend's lens: the tilt a filming quad's camera is given, and what
 * counts as having the rider in frame: near enough, far enough, and inside
 * this much of where the quad looks (a cosine). A filmer not heard for
 * FILMER_GONE_MS has landed or left. */
const FILM_TILT = (25 * Math.PI) / 180;
const FILM_NEAR = 1.2;
const FILM_FAR = 46;
const FILM_COS = 0.42;
const FILMER_GONE_MS = 600;
/* The bot quad's shots between the features, by turns: how far along the
 * course from the rider, how high, how long a lens and where on the rider it
 * looks. And how far down the hill the drop in is watched from. */
const SHOTS = ['chase', 'lead', 'low', 'high'];
const RIGS = {
  lead: { ds: 6.2, up: 1.35, fov: 48, look: 0.95 },
  low: { ds: -3.4, up: 0.62, fov: 62, look: 1.05 },
  high: { ds: -9, up: 5.6, fov: 33, look: 0.7 },
};
const SHOT_MS = 2700;
/* how much trail a lens beside it holds, m */
const SIDE_LONG = 27;
const OPEN_S = 9;
/* THE BIG ONES, in the film of a run: how many of its jumps are let run
 * slowly, no nearer each other than this, the shortest worth it, and how
 * slowly the middle of one goes. It leaves the lip and comes back to the
 * ground at the speed it was ridden, so a landing still lands. */
const BIG_MOST = 3;
const BIG_APART_MS = 9000;
const BIG_MS = 620;
const BIG_PACE = 0.36;
/* A shot shorter than this is a glitch and longer than that is dull. */
const SHOT_MIN_MS = 1100;
const SHOT_MAX_MS = 6500;
/* How many moments of a run are kept, five minutes of them at 30 a second.
 * A rider who wanders the hill all evening does not fill the tab's memory:
 * past this every other one goes, and the rest are kept half as often. */
const TAKE_MAX = 9000;
const TAKE_MS = 33;
/* A ghost's one colour: mint for the rider's own best, and pink for somebody
 * else's run. */
const OWN_TINT = 0x5cf0b4;
const RIVAL_TINT = 0xff8fc7;
/* What is known of the list a ghost is picked from, before it is read. */
const unread = () => ({ rows: [], read: false, reading: false, why: '' });
/* The splits written out on the results. */
const SPLIT_LINES = 6;
/* A race day's results: how long after the page the next rider's first split
 * is in, and between one and another, ms; and how many of them are told. */
const DAY_FIRST = 1100;
const DAY_NEXT = 620;
const DAY_SPLITS = 4;
/* And how much of their run is seen, before the line and after it, ms. */
const CALL_IN = 2300;
const CALL_ON = 1300;
/* and how near the lens they come, m */
const CALL_NEAR = 3.1;
/* The first three stay on the steps so long, ms, and that many times paper goes
 * up. */
const STEPS_MS = 15000;
const PAPER = [150, 1500, 3100, 6500];
/* the track whose race day was asked for while another one was up */
let dayAt = '';
/* How long a radio's stick is held forward to press what is picked, ms. */
const PRESS_MS = 450;
/* one asking of the pad to shake with the ground */
const BUZZ_MS = 120;
/* The first runs are told more, by hand where to brake: this many, and how
 * much too fast is too fast, m/s. */
const TAUGHT = 3;
const TOO_FAST = 1.6;
/* The helmet's eye: how near the edge of the trail it comes, metres, and how
 * much of the bike's lean goes out sideways with it. */
const EYE_IN = 0.15;
const EYE_LEAN = 0.72;
/* What to try, said when the same place has thrown a rider twice. */
const HINTS = {
  'Into the wall': 'Brake sooner, then steer',
  'Off the line': 'Brake sooner, then steer',
  'Hit the lip': 'Pedal all the way to the lip',
  'Cased it': 'Pedal all the way to the lip',
  'Too early': 'Let go at the lip',
  'Too deep': 'Take a little speed off first',
  'Landed sideways': 'Straighten up before you land',
  'Over rotated': 'Let go of the flip sooner',
  'Under rotated': 'Hold the flip for longer',
};
const AXIS_X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = tr(text);
  return e;
};
/* The words here are put in the player's language where they are written:
 * the page's own watcher (src/ui/ui.js) stands down in flight. In English
 * tr() hands its string straight back. */
const sheetNode = (tag, cls, text) => (text === undefined ? make(tag, cls) : make(tag, cls, tr(text)));
/* The people who filmed it: one, two, or a list and the last. */
const both = (names) => {
  const all = names.map(tr);
  return all.length > 1 ? trf('{0} and {1}', all.slice(0, -1).join(', '), all[all.length - 1]) : all[0];
};
/* Lines of their own, each with a translation of its own. */
const lines = (text) => text.split('\n').map(tr).join('\n');
/* How wide a line is, in letters: a Japanese one is two of ours. */
const wide = (text) => [...text].reduce((n, c) => n + (c > '\u2e80' ? 2 : 1), 0);
/* The set up page's words, all of them (src/ui/gamesheet.js puts up what it
 * is handed). */
const said = (s) => ({
  ...s,
  title: tr(s.title),
  line: tr(s.line),
  rows: s.rows.map((r) => ({ ...r, name: tr(r.name), value: tr(r.value), small: r.small && tr(r.small) })),
  go: { ...s.go, label: tr(s.go.label) },
  more: s.more.map((m) => ({ ...m, label: tr(m.label) })),
  keys: lines(s.keys),
});

/*
 * frame(dtMs, channels, paused) once a frame; `cam` is where the shell puts
 * its lens, [x, y, z, lookX, lookY, lookZ], and aim(camera) turns it.
 */
export class Ride {
  constructor(dh, root, env = {}) {
    this.dh = dh;
    this.course = dh.course;
    this.env = env;
    this.prefs = readPrefs();
    this.lesson = lessonFor(RIDE_MOVES, this.prefs, () => this.prefs.taught > 0 || rode(), TIP_S);
    this.card = null;
    this.mode = this.prefs.mode;
    this.camMode = this.prefs.cam;
    this.steady = this.prefs.steady;
    this.model = new RideModel(dh.course, this.mode);
    this.five = dh.people && dh.people.length ? new HighFive(dh.people, dh.course) : null;
    this.bikes = dh.bikes;
    this.k = dh.playerBike;
    this.sticks = {
      pedal: 0, brake: 0, steer: 0, whip: 0, hop: false, flip: 0, keys: false,
    };
    this.cam = [0, 0, 0, 0, 0, 1];
    this.quat = new THREE.Quaternion();
    this.useQuat = false;
    this.fov = FOV_HELMET;
    this.acc = 0;
    this.pose = {};
    /* scratch for the chase lens, and how far back it is let */
    this.eyeAt = [0, 0, 0];
    this.lensAt = [0, 0, 0];
    this.pull = 1;
    this.camPos = null;
    /* the trail a moment on, and the way from the rider to it */
    this.onAt = { x: 0, y: 0, z: 0 };
    this.way = [0, 0, 0];
    this.look = { yaw: 0, pitch: 0, roll: 0, sag: 0, sagV: 0, back: -1, lift: -1, edge: -1, t: 0, ready: false };
    /* a room's: whoever is filming, by id, the one V has picked, and the
     * moment a round's gate drops, on performance.now()'s clock */
    this.filmers = new Map();
    this.friend = 0;
    this.turns = new Turns(this.course);
    this.turnSaid = '';
    this.gateUntil = 0;
    this.gateSaid = 0;
    this.sent = {
      x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, air: false, down: false,
    };
    this.fm = new THREE.Matrix4();
    this.fq = new THREE.Quaternion();
    this.fl = new THREE.Quaternion();
    this.fv = new THREE.Vector3();
    this.fm = new THREE.Matrix4();
    this.state = 'wait';
    this.clockMs = 0;
    /* the same clock for the take, which runs on over the line */
    this.runMs = 0;
    this.outMs = 0;
    this.crashes = 0;
    this.mud = CLEAN;
    this.owed = [0, 0, 0, 0, 0];
    this.wasAt = [0, 0, 0, 0, true, false, 0];
    this.splits = [];
    this.flash = '';
    this.flashMs = 0;
    this.take = [];
    this.takeMs = TAKE_MS;
    this.edit = null;
    /* the results from a radio: the brake let go of, and the pedal held */
    this.brakeUp = false;
    this.pedalUp = false;
    this.pressMs = 0;
    this.touch = {
      steer: 0, pedal: false, brake: false, hop: false,
    };
    /* where the clock is split: the top of each feature the course names */
    this.marks = dh.course.zones.filter((z) => z.s0 > 20 && z.s0 < dh.course.finishS - 10).map((z) => ({ s: z.s0, name: z.name }));
    this.best = readBest(this.course.id, this.mode, this.marks.length);
    this.bestGhost = this.ownBest();
    this.rivals = unread();
    this.rival = null;
    /* a race day, { F, lead, place } (./raceday.js), or null */
    this.day = null;
    this.calling = null;
    this.steps = null;
    this.armGhost();
    this.gp = {};
    this.dress(this.prefs.kit);
    this.hands = new BodyHands('ride');
    /* the shell leaves a rider's own keys to them by this (main.js) */
    this.rig = this.hands.rig;
    this.sheet = null;
    this.againMs = 0;
    this.sound = env.audio ? new RideSound(env.audio, dh.crowds, false, dh.course.id) : null;
    dh.night.bang = (hard) => this.sound && this.sound.event('boom', hard);
    this.hud = root ? this.mountHud(root) : null;
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.v3 = new THREE.Vector3();
    this.bikes.solo(this.k);
    /* on the ramp from the first, so nobody is told of a bike at nowhere */
    this.model.pose(this.pose);
    this.place(0);
    if (dayAt === this.course.id) {
      this.makeDay();
    }
    dayAt = '';
    this.showTip();
    this.paint();
  }

  /* ---------------------------------------------------------------- */
  /* The screen                                                        */
  /* ---------------------------------------------------------------- */

  mountHud(root) {
    const box = el('div', 'ride-hud is-bike');
    sheetLook();
    const rush = el('div', 'ride-rush');
    rush.append(speedLines(0), speedLines(1));
    const top = el('div', 'ride-top');
    const time = el('div', 'ride-time', '0:00.00');
    const best = el('div', 'ride-best', '');
    const split = el('div', 'ride-split', '');
    top.append(time, best, split);
    const gauge = el('div', 'ride-gauge');
    const speed = el('b', '', '0');
    const unit = el('span', '', 'km/h');
    const style = el('em', '', '');
    gauge.append(speed, unit, style);
    const strip = el('div', 'ride-strip');
    const dot = el('i', 'ride-dot');
    const L = this.course.finishS;
    this.stops = [];
    for (const z of this.marks) {
      const t = el('span', '', z.name);
      t.style.top = `${(100 * z.s) / L}%`;
      strip.append(t);
      this.stops.push(t);
    }
    strip.append(dot);
    const flash = el('div', 'ride-flash', '');
    const tip = el('div', 'ride-tip', '');
    const panel = el('div', 'gs ride-done');
    panel.hidden = true;
    const credit = el('div', 'ride-credit', '');
    const wipe = el('div', 'ride-wipe', '');
    box.append(rush, wipe, top, gauge, strip, flash, credit, tip, panel);
    const H = {
      box, credit, rush, wipe, time, best, split, speed, style, dot, flash, tip, panel, last: {},
    };
    this.mountTouch(box);
    root.append(box);
    return H;
  }

  /* A phone's hands: a drag on the left half steers, two pads on the right
   * pedal and brake, and a corner button for the camera. */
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
    const move = (e) => {
      if (e.pointerId !== id) {
        return;
      }
      const u = Math.max(-1, Math.min(1, (e.clientX - x0) / 70));
      this.touch.steer = u;
      nub.style.transform = `translateX(${u * 48}px)`;
    };
    const up = (e) => {
      if (e.pointerId === id) {
        id = null;
        this.touch.steer = 0;
        nub.style.transform = '';
      }
    };
    steer.addEventListener('pointerdown', (e) => {
      if (id !== null) {
        /* the other thumb, landed on the same half: the first one steers */
        return;
      }
      id = e.pointerId;
      x0 = e.clientX;
      steer.setPointerCapture(id);
      e.preventDefault();
    });
    steer.addEventListener('pointermove', move);
    steer.addEventListener('pointerup', up);
    steer.addEventListener('pointercancel', up);
    /* a sheet that opens over a thumb takes the pointer with no word of it */
    steer.addEventListener('lostpointercapture', up);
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
      b.addEventListener('lostpointercapture', off);
      return b;
    };
    const again = el('button', 'ride-t-again', 'Restart');
    again.type = 'button';
    again.addEventListener('click', () => this.restart());
    pad.append(steer, hold('ride-t-pedal', 'Pedal', 'pedal'), hold('ride-t-brake', 'Brake', 'brake'), hold('ride-t-hop', 'Hop', 'hop'), again);
    const cam = el('button', 'ride-t-cam', 'Camera');
    cam.type = 'button';
    cam.addEventListener('click', () => this.toggleCam());
    pad.append(cam);
    box.append(pad);
    this.hasTouch = true;
  }

  showTip() {
    if (!this.hud) {
      return;
    }
    const own = this.hasTouch ? '' : this.ownWords(true);
    const words = this.hasTouch
      ? 'Drag on the left to steer. Hold Pedal to drop in.\nHold Hop and let go at a lip. Brake in the air is a backflip.\nTurn hard just before a lip to whip.'
      : this.hands.kind() !== 'keys'
      ? 'Right trigger to drop in, left trigger to brake, left stick to steer.\nHold A and let go at a lip to pop. In the air the left trigger is a backflip.\nTurn hard just before a lip to whip.'
      : `W or stick forward to drop in. Hold Space and let go at a lip to pop.\nTurn hard just before a lip to whip.\n${this.mode === 'assist' ? 'In the air S is a backflip. Q and E whip: let go before you land.' : 'Brake before the corners, with S or stick back, and steer through them.'}${this.env.room && this.env.room() ? '\nV: your friends\' cameras. B: film instead.' : ''}`;
    const view = this.rig.pauseKeys() ? this.rig.word('view', 'keys') : 'V';
    const day = this.day && `${trf('Race day. {0} down, {1} to come after you.', this.day.F.down.length, this.day.F.coming.length)}\n${trf('In the hot seat: {0}, {1}', this.day.lead.name, fmt(this.day.lead.ms))}`;
    this.hud.tip.textContent = day || this.turnSaid ? day || `${this.turnSaid}\n${tr('V: watch them. B: film them from a quad.').replace(/\bV\b/, view || '-')}` : own || lines(words);
    this.hud.box.classList.toggle('is-room', Boolean(this.env.room && this.env.room()));
    this.hud.last.wait = null;
  }

  /* ---------------------------------------------------------------- */
  /* The lesson (./lesson.js), and every button there is               */
  /* ---------------------------------------------------------------- */

  /* What they are holding: a key anywhere is the keyboard's until a stick or
   * a trigger is moved. */
  holding() {
    const kind = this.keyHands ? 'keys' : this.hands.kind();
    if (this.hasTouch && kind === 'keys' && !this.keyHands) {
      return 'touch';
    }
    return kind !== 'keys' || this.keyHands || !this.env.keyboard || this.env.keyboard() ? kind : 'radio';
  }

  /* The word for a button, as it is on what they are holding and wherever they
   * have put it. Starting again is held down on a pad, not to be hit by
   * accident on the way to the hop. */
  said(key, who = this.holding()) {
    const w = capOf(this.rig, 'ride', who, key);
    return key === 'restart' && (who === 'pad' || who === 'stick') ? trf('Hold {0}', w) : w;
  }

  buttons() {
    const who = this.holding();
    const rows = bodyButtons(this.rig, 'ride', who, {
      hand: 'Jump, and pump the dips', restart: this.said('restart', who),
    });
    rows.push([tr('Backflip, in the air'), this.said('brake', who)]);
    return rows;
  }

  howTo(away) {
    const room = Boolean(this.env.room && this.env.room());
    return {
      kind: kindName(this.holding()),
      list: () => this.buttons(),
      learn: room ? null : () => {
        teachAgain(this.prefs);
        this.dropCard();
        this.lesson = lessonFor(RIDE_MOVES, this.prefs, rode, TIP_S);
        writePrefs(this.prefs);
        if (away) {
          this.env.toTrack(this.track);
        } else {
          this.setDown();
        }
      },
      skip: this.lesson && !room ? () => this.skipLesson() : null,
      change: this.hasTouch && !this.hands.pad() ? null : () => this.controls(),
    };
  }

  /* Once a frame on the hill, after the bike has been stepped. In a room the
   * hill is everybody's, and nobody is taught on it. */
  teach(dt, st) {
    const L = this.lesson;
    if ((this.env.room && this.env.room()) || (this.state !== 'run' && this.state !== 'wait')) {
      this.dropCard();
      return;
    }
    L.gas = st.pedal;
    L.brake = st.brake;
    L.steer = st.steer;
    L.who = this.holding();
    L.easy = this.mode === 'assist';
    if (dt > 0 && L.look(this, dt)) {
      writePrefs(this.prefs);
      if (this.sound) {
        this.sound.event('tick');
      }
    }
    L.load = this.model.load;
    if (L.over) {
      this.dropCard();
      this.lesson = null;
      return;
    }
    if (this.hud) {
      if (!this.card) {
        this.layCard();
      }
      this.card.show(L, this, this.capped);
    }
  }

  /* A jump is one that was asked for and that was landed: off the ground with
   * the legs loaded, and down again on both wheels. */
  jumped(what) {
    const L = this.lesson;
    if (what === 'pump') {
      L.did('pump');
    } else if (what === 'lip') {
      L.popped = L.load > 0.25;
    } else if (what === 'land' && L.popped) {
      L.popped = false;
      L.did('jump');
    } else {
      L.popped = false;
    }
  }

  skipLesson() {
    this.lesson.finish();
    this.lesson = null;
    this.dropCard();
    writePrefs(this.prefs);
  }

  dropCard() {
    if (this.card) {
      this.card.drop();
      this.card = null;
    }
  }

  /* The rider's own buttons, where they have moved any, and '' where the words
   * the game came with are right: what does what, and with `how` the two things
   * nobody finds out for themselves. */
  ownWords(how = false) {
    const H = this.hands;
    const { rig } = this;
    const kind = H.kind();
    if (!H.own(kind)) {
      return '';
    }
    const keyed = kind === 'keys';
    const [hop, back, again] = ['hand', 'brake', 'restart'].map((id) => tr(rig.word(id, kind)));
    const first = rig.hints(kind, 'gas', 'brake', ...(keyed ? ['left', 'right'] : ['steer']), 'hand', ...(how ? [] : ['whip', 'whipL', 'whipR']));
    if (how) {
      return hop && back ? `${first}\n${trf('Hold {0} and let go at a lip to pop. {1} in the air is a backflip.', hop, back)}` : first;
    }
    const held = again && !keyed ? trf('Hold {0}: {1}', again, tr('Start again')) : '';
    return [first, [rig.hints(kind, ...(keyed ? ['restart'] : []), 'view', 'ghost'), held].filter(Boolean).join(', ')].filter(Boolean).join('\n');
  }

  /* The Controls page, over the set up page or over the pause (`then`). */
  controls(then = null) {
    const { sheet } = this;
    this.hands.page(this.env.root || this.hud.box, then ? null : sheet, () => {
      this.showTip();
      if (this.card) {
        this.card.clear();
      }
      if (then) {
        then();
      } else if (sheet && sheet === this.sheet) {
        sheet.draw();
      }
    }, then && this.env.onPause);
  }

  say(text, ms = 1300) {
    this.flash = tr(text);
    this.flashMs = ms;
    this.small = false;
    this.fiving = false;
    /* riding: under the clock, clear of the bend that comes next */
    this.aside = this.state === 'run';
  }

  /* ---------------------------------------------------------------- */
  /* What the rider can change                                         */
  /* ---------------------------------------------------------------- */

  /* The helmet, the bot quad, then in a room each filmer's own camera. */
  toggleCam() {
    const live = this.live();
    if (this.lesson) {
      this.lesson.did('view');
    }
    if (this.state === 'wait' && this.turns.out) {
      /* somebody else's run: their bike from behind, until it is this one's
       * turn or the lens is asked for back */
      this.watching = !this.watching;
      this.camPos = null;
      this.look.ready = false;
      this.say(this.watching ? trf('Watching {0}', this.turns.out.name) : 'Your helmet', 900);
      return;
    }
    if (this.camMode === 'helmet') {
      this.camMode = 'chase';
    } else {
      const at = this.camMode === 'friend' ? live.findIndex((f) => f.id === this.friend) + 1 : 0;
      if (at < live.length) {
        this.camMode = 'friend';
        this.friend = live[at].id;
        this.camPos = null;
        this.look.ready = false;
        this.say(trf('{0}\'s camera', tr(live[at].name)), 900);
        return;
      }
      this.camMode = 'helmet';
    }
    this.prefs.cam = this.camMode;
    writePrefs(this.prefs);
    this.camPos = null;
    this.look.ready = false;
    this.say(this.camMode === 'chase' ? 'Bot quad cam' : 'Helmet cam', 800);
  }

  /* ---------------------------------------------------------------- */
  /* Who is filming                                                    */
  /* ---------------------------------------------------------------- */

  /* One of the room's quads this frame, as it is drawn: where it is and
   * how it is turned, nose along -z. `bot` is the host's or anybody's. */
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

  /* Everybody filming now, people before bots. */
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

  /* Whose lens has the rider at x, y, z, or null: a person's before a
   * bot's, then the nearest. */
  inFrame(x, y, z) {
    let best = null;
    let most = Infinity;
    for (const f of this.filmers.values()) {
      const dx = x - f.x;
      const dy = y - f.y;
      const dz = z - f.z;
      const m = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (m < FILM_NEAR || m > FILM_FAR) {
        continue;
      }
      this.fv.set(0, 0, -1).applyQuaternion(this.fq.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(f.q));
      if ((this.fv.x * dx + this.fv.y * dy + this.fv.z * dz) / m < FILM_COS) {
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

  /* The lens where a filmer's quad is: their own view, brought part of the
   * way round to the rider, all the way for a bot, whose camera is on a
   * gimbal. With the rider behind them it is their own view alone. */
  through(x, y, z, q, bot, tx, ty, tz) {
    const cam = this.cam;
    cam[0] = x;
    cam[1] = y;
    cam[2] = z;
    cam[3] = tx;
    cam[4] = ty;
    cam[5] = tz;
    this.useQuat = true;
    this.fov = FOV_FRIEND;
    this.quat.setFromAxisAngle(AXIS_X, FILM_TILT).premultiply(q);
    this.v3.set(x, y, z);
    this.fv.set(tx, ty, tz);
    this.fm.lookAt(this.v3, this.fv, UP);
    this.fl.setFromRotationMatrix(this.fm);
    const off = this.quat.angleTo(this.fl);
    this.quat.slerp(this.fl, bot ? 1 : (off < 1.25 ? 0.6 : 0));
    /* the glass is on the front of their quad: from its middle the picture
     * had its own frame and props in it */
    this.v3.set(0, 0, -LENS_AHEAD).applyQuaternion(this.quat);
    cam[0] += this.v3.x;
    cam[1] += this.v3.y;
    cam[2] += this.v3.z;
    this.bikes.inside(false);
  }

  /* The bike as the room is told of it: the last place the rider was, and
   * not where the edit is playing. */
  wire() {
    return this.sent;
  }

  /*
   * SOMEBODY BESIDE YOU, see through and on the same clock, for whoever asks:
   * your own best run, or the run of somebody on the track's list
   * (src/share/rideghosts.js). A time trial is one rider and the hill, so it
   * starts off. Not in a room, where the others on the hill are people, not
   * over a film, and not when it is in the rider's own lap: nearer than a bike's
   * length it is put away.
   */
  toggleGhost() {
    this.prefs.ghost = !this.prefs.ghost;
    writePrefs(this.prefs);
    this.armGhost();
    const r = this.rival;
    this.say(!this.prefs.ghost ? 'Nobody beside you' : (r ? r.name : (this.bestGhost ? 'Your best beside you' : 'Your best beside you, once you have one')), 1000);
  }

  /* The splits are against the next medal while there is one to win, and
   * against your own best after that. */
  armGhost() {
    const id = this.course.id;
    const ms = this.best ? this.best.ms : 0;
    const P = nextMedal(id, this.mode, ms) ? paceOf(this.course, this.mode, medalsOf(id, this.mode, ms), this.marks) : null;
    this.ghost = this.prefs.ghost ? (this.rival ? this.rival.tape : this.bestGhost) : null;
    if (this.ghost) {
      this.bikes.ghostTint(this.rival ? RIVAL_TINT : OWN_TINT);
    }
    this.versus = P ? P.splits : (this.best ? this.best.splits : null);
    if (this.day) {
      this.versus = this.day.lead.splits;
    }
  }

  /*
   * RACE DAY (./raceday.js): twelve riders one at a time, this one tenth. The
   * clock and the splits are against whoever sits in the hot seat, and it is
   * not over at the line: two more come down while the results are up. The
   * field is made at the press and never looks at the run. Starting again from
   * the gate is the same day over again; Race again is another one.
   */
  canRace() {
    return this.marks.length > 1 && !(this.env.room && this.env.room());
  }

  makeDay() {
    const id = this.course.id;
    const pace = this.canRace() ? paceOf(this.course, this.mode, 2, this.marks) : null;
    if (!pace) {
      return;
    }
    const [bronze, , gold] = medalTimes(id, this.mode);
    const F = fieldOf(pace, { gold, bronze, best: this.best ? this.best.ms : 0, seed: (Math.floor(performance.now() * 7) % 1000000) + 1 });
    this.day = { F, lead: leadOf(F.down), place: 0 };
    this.aimMs = -1;
    this.armGhost();
  }

  raceDay() {
    this.makeDay();
    if (this.sheet) {
      this.setDown();
    } else {
      this.restart();
    }
  }

  /* Off the results before the last of them was down: it counts as it ended. */
  settleDay() {
    const r = this.result;
    if (r && r.day && !r.day.kept) {
      r.day.kept = keepDay(this.course.id, r.mode, tableOf(r.day.F, r.ms, r.day.F.coming.length).find((q) => q.you).place);
    }
  }

  /*
   * SEEN TO COME: the last seconds of one of that rider's own filmed runs, one
   * with no fall in it, over the line and into the lens the finish has. `then`
   * is called as they cross it. With no film behind the results, or no place
   * for the lens, it is only the wait.
   */
  callIn(name, glad, then) {
    this.callEnd();
    const { riders, course } = this.dh;
    const e = this.edit;
    const who = WHO.findIndex((w) => w[0] === name);
    const run = riders.runs.findIndex((r) => r.who === who && !r.falls.length);
    const line = course.finishS;
    const eye = run >= 0 && e && !this.screen && !this.paged ? this.gloryShot({ s0: line - 14, s1: Math.min(course.length, line + 7) }) : null;
    if (!eye) {
      setTimeout(then, CALL_IN);
      return;
    }
    const q = {};
    let t = riders.runs[run].over;
    while (t > 0 && riders.rideAt(run, t - 20, q).s > line) {
      t -= 20;
    }
    this.calling = { run, eye, glad, t: t - CALL_IN, at: t, end: Math.min(riders.runs[run].len, t + CALL_ON), then };
  }

  /* They are gone, or something else is wanted on the page: whoever waits for
   * them is told. */
  callEnd() {
    this.stepsEnd();
    const c = this.calling;
    if (!c) {
      return;
    }
    this.calling = null;
    this.bikes.callOver();
    if (c.then) {
      c.then();
    }
  }

  playCall(dtMs) {
    const c = this.calling;
    c.t += dtMs;
    this.dh.time.pace = 1;
    if (c.t >= c.at && c.then) {
      const { then } = c;
      c.then = null;
      then();
    }
    const p = this.calling === c && c.t < c.end ? this.bikes.call(c.run, c.t, c.glad) : null;
    /* and gone before they are so near that there is only a knee to see */
    const far = p ? Math.sqrt((c.eye[0] - p.x) ** 2 + (c.eye[1] - p.y - 0.9) ** 2 + (c.eye[2] - p.z) ** 2) : 0;
    if (!p || (c.t > c.at && far < CALL_NEAR)) {
      this.callEnd();
      return false;
    }
    this.bikes.hide(this.k);
    this.useQuat = false;
    this.bikes.inside(false);
    const { cam } = this;
    [cam[0], cam[1], cam[2]] = c.eye;
    [cam[3], cam[4], cam[5]] = [p.x, p.y + 0.9, p.z];
    this.fov = Math.max(12, Math.min(46, (2 * Math.atan(3.1 / Math.max(1, far)) * 180) / Math.PI));
    this.editV = p.v;
    this.editAir = p.air > 0;
    /* the film goes on from the line again when they have gone */
    this.edit.shot = -1;
    this.camPos = null;
    this.paint();
    return true;
  }

  /*
   * ON THE STEPS (src/maps/downhill/podium.js): a race day ended in the first
   * three is seen, the three of them across the run out with the arch behind.
   * Answers whether there is a place to see it from, `all` being the day's
   * table.
   */
  stepUp(all) {
    const { edit: e, course, dh } = this;
    if (!e || this.screen || this.paged || !dh.podiumAt) {
      return false;
    }
    const spare = WHO.map((_, i) => i).filter((i) => !all.slice(0, 3).some((q) => q.name === WHO[i][0]));
    const list = all.slice(0, 3).map((q) => {
      const who = WHO.findIndex((w) => w[0] === q.name);
      return q.you ? { you: true } : (who < 0 ? { who: spare.shift(), number: String(17 + (q.name.length * 7 + q.name.charCodeAt(1)) % 60) } : { who, number: NUMBERS[who] });
    });
    const banners = dh.banners || [];
    for (const on of [7, 5.5, 8.5, 4.5, 10]) {
      const s = course.finishS + on;
      if (s > course.length - 1.5) {
        continue;
      }
      const at = dh.podiumAt(s);
      const c = at[0];
      for (const [f, side, up] of [[6.6, 1.1, 1], [6.6, -1.1, 1], [6.6, 2.4, 1.3], [6.6, -2.4, 1.3], [5.6, 0, 1.5]]) {
        const [x, z] = [c.x + c.hx * f + c.hz * side, c.z + c.hz * f - c.hx * side];
        const eye = [x, Math.max(c.y + up, dh.ground.floor(x, z) + 0.7), z];
        const see = at.flatMap((q) => [[q.x, q.y + 0.2, q.z], [q.x, q.y + 1.8, q.z]]);
        if (see.every((t) => (!this.env.clear || this.env.clear(eye, t, true)) && !behindBanner(eye, t, banners))) {
          this.steps = { t: 0, at, eye, side, paper: 0 };
          dh.podium(at);
          this.bikes.stageOn(list.map((q, i) => ({ ...q, ...at[i] })));
          return true;
        }
      }
    }
    return false;
  }

  stepsEnd() {
    if (this.steps) {
      this.steps = null;
      this.bikes.stageOff();
      this.dh.podium(null);
      if (this.edit) {
        this.edit.shot = -1;
        this.camPos = null;
      }
    }
  }

  playSteps(dtMs) {
    const S = this.steps;
    S.t += dtMs;
    if (S.t > STEPS_MS) {
      this.stepsEnd();
      return false;
    }
    this.dh.time.pace = 1;
    while (S.paper < PAPER.length && S.t > PAPER[S.paper]) {
      S.paper += 1;
      this.dh.paper();
    }
    this.useQuat = false;
    this.bikes.inside(false);
    this.bikes.stageGo(S.t / 1000);
    const { cam } = this;
    const c = S.at[0];
    /* across in front of them as slowly as somebody with a camera walks */
    const w = (S.side < 0 ? 1 : -1) * 0.9 * (S.t / STEPS_MS);
    const near = 1 - 0.06 * (S.t / STEPS_MS);
    cam[0] = c.x + (S.eye[0] - c.x) * near + c.hz * w;
    cam[1] = S.eye[1];
    cam[2] = c.z + (S.eye[2] - c.z) * near - c.hx * w;
    [cam[3], cam[4], cam[5]] = [c.x, c.y + 0.62, c.z];
    this.fov = this.wideOf(4.8, Math.sqrt((cam[0] - c.x) ** 2 + (cam[2] - c.z) ** 2));
    this.editV = 0;
    this.editAir = false;
    this.paint();
    return true;
  }

  /* The view up and down, degrees, that has `w` metres `far` off in it across
   * what the results leave free of the picture. */
  wideOf(w, far) {
    const { innerWidth: x, innerHeight: y } = window;
    const free = x / y > 1.2 ? 0.46 : 0.94;
    return Math.max(18, Math.min(66, (2 * Math.atan(Math.max(1.55, (w / free) * (y / x) * 0.5) / Math.max(1, far)) * 180) / Math.PI));
  }

  noDay() {
    this.day = null;
    this.aimMs = -1;
  }

  /*
   * WHOSE. The row goes from nobody to your own best and on down the track's
   * list, and the list is read when it is first turned past your best. The run
   * itself comes when they are picked, and joins in wherever it is by then if
   * the rider has already dropped in.
   */
  besideRow() {
    const P = this.prefs;
    const r = this.rival;
    const L = this.rivals;
    const more = hasGhostList(Boolean(this.env.board)) && this.track === this.course.id;
    const at = !P.ghost ? 0 : (r ? 2 + Math.max(0, L.rows.findIndex((q) => q.id === r.id)) : 1);
    let small = 'You and the clock.';
    if (P.ghost && r) {
      small = r.none ? 'That run did not come. Pick another.' : `${fmt(r.ms, 2)}. See through, on the same clock.`;
    } else if (P.ghost) {
      small = L.reading ? 'Reading the list' : (L.why || (this.bestGhost ? 'See through, on the same clock.' : 'There from your next best run on.'));
    }
    return {
      name: 'Beside you',
      value: !P.ghost ? 'Nobody' : (r ? r.name : 'Your best run'),
      own: Boolean(P.ghost && r),
      small,
      turn: (d) => {
        const all = 2 + L.rows.length;
        L.why = '';
        if (more && !L.read && (d > 0 ? at === 1 : at === 0)) {
          /* on past your own best, or back from nobody to the end of it */
          P.ghost = true;
          this.pickRival(null);
          this.readRivals(d);
          return;
        }
        const to = (at + d + all) % all;
        P.ghost = to > 0;
        this.pickRival(to > 1 ? L.rows[to - 2] : null);
      },
    };
  }

  async readRivals(d) {
    const L = this.rivals;
    const { mode } = this;
    L.reading = true;
    const got = await ghostList({ track: this.course.id, mode, web: Boolean(this.env.board) });
    if (L !== this.rivals || this.gone) {
      return;
    }
    L.reading = false;
    L.read = !got.away;
    /* your own run is there already, as your best */
    L.rows = got.rows.filter((r) => !(this.best && r.ms === this.best.ms && this.bestGhost));
    L.why = got.away ? 'The list is not answering.' : (L.rows.length ? '' : 'Nobody on the list has left a run yet.');
    if (L.rows.length && this.prefs.ghost && !this.rival) {
      this.pickRival(L.rows[d > 0 ? 0 : L.rows.length - 1]);
    }
    if (this.sheet) {
      this.sheet.draw();
    }
  }

  pickRival(row) {
    this.rival = row ? { ...row, tape: null, none: false } : null;
    writePrefs(this.prefs);
    this.armGhost();
    const r = this.rival;
    if (r) {
      ghostRead(row, Boolean(this.env.board)).then((tape) => {
        if (this.rival !== r || this.gone) {
          return;
        }
        r.tape = ghostOn(tape, this.course);
        r.none = !r.tape;
        this.armGhost();
        if (r.none && this.sheet) {
          this.sheet.draw();
        }
      });
    }
  }

  race() {
    const g = this.ghost;
    if (!g || this.edit || (this.state !== 'run' && this.state !== 'wait') || (this.env.room && this.env.room())) {
      this.bikes.ghostHide();
      return;
    }
    const p = this.gp;
    if (!ghostAt(g, this.state === 'wait' ? 0 : this.clockMs + this.acc * 1000, p)) {
      this.bikes.ghostHide();
      return;
    }
    const lead = p.s - this.model.s;
    const side = p.d - this.model.d;
    if (lead > -2.6 && lead < 1.6 && side < 0.9 && side > -0.9) {
      this.bikes.ghostHide();
      return;
    }
    const { s, d, y } = p;
    pointAt(this.course, s, p);
    p.s = s;
    p.d = d;
    p.y = y;
    p.lay = p.air ? -p.whip * 0.72 : 0;
    this.bikes.ghostPut(p.x + p.hz * d, p.z - p.hx * d, p.hx, p.hz, p, s, 0);
  }

  ownBest() {
    return this.best ? ghostOn(ownGhost(this.course.id, this.mode, this.best.ms), this.course) : null;
  }

  toggleSteady() {
    this.steady = !this.steady;
    this.prefs.steady = this.steady;
    writePrefs(this.prefs);
    this.say(this.steady ? 'Steady cam on' : 'Steady cam off', 800);
  }

  setMode(mode) {
    this.takeMode(mode);
    this.restart();
    this.say(MODE_NAMES[this.mode], 900);
  }

  takeMode(mode) {
    this.mode = mode === 'manual' ? 'manual' : 'assist';
    this.prefs.mode = this.mode;
    writePrefs(this.prefs);
    this.model.mode = this.mode;
    this.noDay();
    this.best = readBest(this.course.id, this.mode, this.marks.length);
    this.bestGhost = this.ownBest();
    this.next = null;
    /* the two ways to ride it have a list each */
    this.rivals = unread();
    this.rival = null;
    this.armGhost();
  }


  layCard() {
    this.card = new LessonCard(this.hud.box, this.hud.box, RIDE_MOVES, () => this.skipLesson());
    this.capped = (key) => this.said(key);
  }

  toggleMode() {
    this.setMode(this.mode === 'assist' ? 'manual' : 'assist');
  }

  dress(kit) {
    this.prefs.kit = this.bikes.dress(kit);
  }

  /* Whoever has won a race day on a track rides it with number 1 from then on.
   * Put on at the gate and on the set up page, never under way. */
  numbered() {
    const room = this.env.room && this.env.room();
    this.bikes.wear(!room && dayOf(this.course.id, this.mode).won > 0 ? '1' : '27');
  }

  /*
   * THE PAGE BEFORE THE RIDE (src/ui/gamesheet.js, docs/mini-games-pattern.md):
   * on the way in and when it is asked for, never between one run and the
   * next. The rider stands at the gate beside it, in the kit it says.
   */
  setUp() {
    if (!this.hud || this.sheet) {
      return;
    }
    this.noDay();
    this.restart();
    this.camPos = null;
    this.sheetMs = 0;
    this.track = this.course.id;
    this.setLight();
    this.sheet = new SetupSheet(this.hud.box, () => said(this.sheetSays()), {
      turned: () => {
        if (this.sound) {
          this.sound.event('tick');
        }
      },
    });
    this.hud.box.classList.add('is-setup');
    this.rehearse();
  }

  /*
   * WHAT COMES UP IN THE MIDDLE OF A RUN, painted once behind the page before
   * it (src/ui/rehearse.js): a word at each of its three sizes with what it
   * was worth under it, a split either way, the pedal's glow and the lesson's
   * card. Each was drawn for the first time at speed, which is a few frames of
   * the graphics card's while it works out how. In a box of its own, because
   * the page hides everything in the ride's.
   */
  rehearse() {
    const H = this.hud;
    if (this.lesson && !this.card) {
      this.layCard();
    }
    const host = el('div', 'ride-hud is-bike');
    host.style.pointerEvents = 'none';
    H.box.parentNode.append(host);
    setTimeout(() => host.remove(), 600);
    const card = this.card ? [this.card.el, this.card.el] : [];
    const now = rehearse('ride', host, [H.flash, H.flash, H.flash, H.split.parentNode, H.split.parentNode, H.speed.parentNode, ...card], (c, n) => {
      if (n < 3) {
        c.textContent = tr(n ? 'Sent it' : 'Finish!');
        c.append(el('small', '', '+250'));
        c.classList.add('is-on', ...(n ? ['is-aside'] : []), ...(n === 2 ? ['is-small'] : []));
      } else if (n < 5) {
        const split = c.querySelector('.ride-split');
        split.textContent = n === 3 ? '-0.42' : '+0.42';
        split.classList.add(...(n === 3 ? ['is-up', 'is-odd'] : ['is-down', 'is-even']));
      } else if (n === 5) {
        c.classList.add('is-push');
        c.querySelector('b').textContent = '48';
        c.querySelector('em').textContent = 'x2';
      } else {
        c.classList.toggle('is-done', n === 7);
        c.querySelector('.surf-ring b').textContent = 'W';
        c.querySelector('.surf-learn-says').textContent = tr('Lean into the bend, and hold it');
      }
    });
    /* done before: nothing was put in it, so it does not stay for the clock */
    if (!now) {
      host.remove();
    }
    return now;
  }

  /* The page is done with: to the gate, the pedal up first. */
  setDown() {
    if (!this.sheet) {
      return;
    }
    this.hands.shut();
    this.sheet.close();
    this.sheet = null;
    this.hud.box.classList.remove('is-setup');
    this.held = true;
    this.camPos = null;
    this.look.ready = false;
    this.showTip();
  }

  /* The line under the set up page's title: where they are and what is next. */
  goal() {
    const ms = this.best ? this.best.ms : 0;
    const next = nextMedal(this.course.id, this.mode, ms);
    const n = medalsOf(this.course.id, this.mode, ms);
    const D = dayOf(this.course.id, this.mode);
    const day = D.won ? ` ${trf('Race days won: {0}.', D.won)}` : (D.best ? ` ${trf('Best place on a race day: {0}.', D.best)}` : '');
    const after = (next ? ` ${trf('{0} is {1}.', tr(next.name), fmt(next.ms, 1))}` : '') + day;
    if (!ms) {
      return tr('No time yet.') + after;
    }
    return (n ? trf('Your best is {0}, {1}.', fmt(ms), tr(MEDALS[n - 1])) : trf('Your best is {0}.', fmt(ms))) + after;
  }

  /* The hills this copy may ride, for the Track row: none in a room, whose
   * hill is the host's. The page it opens shows the locked ones as well. */
  tracks() {
    if (!this.env.toTrack || !this.env.pickTrack || (this.env.room && this.env.room())) {
      return [];
    }
    return tracksOf('bike').filter((t) => !locked('bike', t.id));
  }

  /* The row that picks one: turned a hill at a time, or on the page with all
   * of them. Ride goes there, and the rider is at its gate when it is up. */
  trackRow() {
    const all = this.tracks();
    if (!all.length) {
      return [];
    }
    const i = Math.max(0, all.findIndex((t) => t.map === this.track));
    return [{
      name: 'Track',
      value: all[i].name,
      small: all[i].facts.map((f) => tr(f)).join(', '),
      turn: all.length > 1 ? (d) => {
        this.track = all[(i + d + all.length) % all.length].map;
      } : null,
      open: () => this.env.pickTrack('bike', { at: this.track, sheet: this.sheet }).then((to) => {
        if (to && this.sheet) {
          this.track = to.map;
          this.sheet.draw();
        }
      }),
    }];
  }

  /* Change track, from the pause or the results: the set up page with its
   * track page over it, locked ones and their film among them. A room's hill
   * is the host's. */
  canChangeTrack() {
    return Boolean(this.env.toTrack && this.env.pickTrack) && !(this.env.room && this.env.room());
  }

  /* From the pause the track is picked already (Ui.changeTrack), and the set
   * up page comes with it chosen. From the results it is asked over them, so
   * Back is the results, and only another track ends them. */
  changeTrack(picked = null) {
    if (!picked && this.state === 'done') {
      this.env.pickTrack('bike', { at: this.course.id, sheet: {} }).then((to) => {
        if (to && to.map !== this.course.id && this.state === 'done') {
          this.changeTrack(to);
        }
      });
      return;
    }
    this.setUp();
    if (!this.sheet) {
      return;
    }
    if (picked) {
      this.track = picked.map;
      this.sheet.draw();
      return;
    }
    const row = this.trackRow()[0];
    if (row) {
      row.open();
    }
  }

  /* To the quad, in the light that was picked. */
  filmIt() {
    this.filming = true;
    this.env.onFilm();
  }

  /* The hour picked, on the hill that is up: another's comes with it. */
  setLight(own = false) {
    if (this.dh.hours && (own || this.track === this.course.id)) {
      this.dh.hours.set(own ? 'own' : hourAt(this.course.id, this.prefs.hour));
    }
  }

  sheetSays() {
    const P = this.prefs;
    const away = this.track !== this.course.id;
    const kits = this.bikes.kits;
    const live = this.camMode === 'friend';
    const pad = this.hands.kind() !== 'keys';
    return {
      tag: this.course.name,
      title: 'Set up',
      line: away ? '' : this.goal(),
      rows: [
        ...this.trackRow(),
        {
          name: 'Kit',
          value: kits[P.kit][0],
          paints: kits.map((k, i) => {
            const [a, b] = this.bikes.kitColours(i).map((c) => `#${c.toString(16).padStart(6, '0')}`);
            return `linear-gradient(90deg, ${a} 50%, ${b} 50%)`;
          }),
          paint: P.kit,
          turn: (d) => {
            this.dress((P.kit + d + kits.length) % kits.length);
            writePrefs(P);
          },
        },
        {
          name: 'Assists',
          value: MODE_NAMES[this.mode],
          small: this.mode === 'assist' ? 'It brakes for the corners. You pick the line.' : 'The brakes and the line are both yours.',
          level: [this.mode === 'assist' ? 1 : 0, 1],
          turn: (d) => this.takeMode(d > 0 ? 'assist' : 'manual'),
        },
        {
          name: 'Camera',
          value: this.camMode === 'helmet' ? 'Your helmet' : (live ? 'A friend' : 'The bot quad'),
          small: this.camMode === 'helmet' ? 'Bars, gloves and all.' : 'Behind you, as it films you.',
          turn: () => {
            this.camMode = this.camMode === 'helmet' ? 'chase' : 'helmet';
            P.cam = this.camMode;
            writePrefs(P);
          },
        },
        {
          name: 'Light',
          value: HOUR_NAMES[hourAt(this.track, P.hour)] || OWN_HOUR[this.track],
          small: P.hour === 'night' || P.hour === 'dusk' ? 'With a lamp on your bars.' : '',
          turn: (d) => {
            const all = hoursAt(this.track);
            P.hour = all[(all.indexOf(hourAt(this.track, P.hour)) + d + all.length) % all.length];
            writePrefs(P);
            this.setLight();
          },
        },
        this.besideRow(),
        ...(this.hasTouch && !this.hands.pad() ? [] : [controlsRow(this.rig, null, () => this.controls(), !pad && !this.rig.cfg.use && Boolean(this.env.keyboard) && !this.env.keyboard())]),
      ],
      go: { label: 'Ride', act: () => (away ? this.env.toTrack(this.track) : this.setDown()) },
      lists: { list: this.track, way: this.mode },
      more: [
        ...(this.canRace() ? [{
          label: 'Race day',
          act: () => {
            if (away) {
              dayAt = this.track;
              this.env.toTrack(this.track);
            } else {
              this.raceDay();
            }
          },
        }] : []),
        ...(this.env.onFilm ? [{ label: 'Film it', act: () => this.filmIt() }] : []),
      ],
      howto: this.howTo(away),
      keys: this.hasTouch
        ? 'Drag on the left to steer. Pedal, Brake and Hop are on the right.'
        : this.ownWords() || (pad
        ? 'Right trigger pedals, left trigger brakes, left stick steers. A hops.\nRight shoulder: camera. Hold Y: start again.'
        : 'W pedals, S brakes, A and D steer. Q and E whip.\nHold Space and let go over a roller for speed, or at a lip to jump.\nR: start again. V: camera. G: your best.'),
    };
  }

  /* What the pause menu's rows are set to now, by their action. */
  pauseValues() {
    const f = this.camMode === 'friend' ? this.filmers.get(this.friend) : null;
    return {
      'ride-cam': f ? f.name : (this.camMode === 'chase' ? 'The bot quad' : 'Your helmet'),
      'ride-mode': MODE_NAMES[this.mode],
      /* as the set up page says it */
      'ride-ghost': !this.prefs.ghost ? 'Nobody' : (this.rival ? this.rival.name : 'Your best run'),
      'ride-steady': this.steady ? 'On' : 'Off',
    };
  }

  /* Hands on something else: a name being typed, a flag being picked. */
  busy() {
    const at = typeof document === 'undefined' ? null : document.activeElement;
    return Boolean((at && /^(INPUT|SELECT|TEXTAREA)$/.test(at.tagName)) || (this.env.busy && this.env.busy()));
  }

  /* Neither the keys nor a game pad: a radio, whose sticks are the bike's. */
  radio() {
    return !this.keyHands && !this.hands.pad();
  }

  /*
   * THE RESULTS FROM A RADIO: its stick walks them with every other hand's
   * (src/ui/padkeys.js), and the pedal presses what is lit, so a rider on one
   * with no button to spare never has to reach for the mouse. It presses by
   * being held there a moment, and only after it has been let go of since the
   * page came up, because what a rider crossing the line has their stick on
   * is the pedal. In the film the brake comes back out.
   */
  choose(st, paused, dtMs = 0) {
    if (paused || this.paged || this.busy() || !this.radio()) {
      return;
    }
    if (this.screen) {
      if (st.brake > 0.7 && this.brakeUp && !this.screen.saving) {
        this.unwatch();
      }
      this.brakeUp = st.brake < 0.2;
      return;
    }
    this.brakeUp = false;
    /* the pedal that ran the course is still forward when the page comes up:
     * it is let go of first, and one push is one press */
    this.pedalUp = this.pedalUp || st.pedal < 0.2;
    this.pressMs = this.pedalUp && st.pedal > 0.6 ? this.pressMs + dtMs : 0;
    if (this.pressMs > PRESS_MS) {
      this.pressMs = 0;
      this.pedalUp = false;
      const at = litNow();
      this.held = true;
      if (at) {
        at.click();
      } else {
        this.restart();
        this.held = false;
      }
    }
  }

  /* A key the ride owns, true if it was one. */
  key(code) {
    if (this.busy()) {
      return true;
    }
    if (this.sheet) {
      return this.sheet.key(code);
    }
    /* the results answer as every game's do (src/ui/padkeys.js) */
    if (this.hud && !this.hud.panel.hidden && !this.screen && padRowKey(code)) {
      return true;
    }
    return this.does(this.rig.canon(code));
  }

  /* On the hill, by the key a thing came on. */
  does(code) {
    switch (code) {
      case 'KeyG':
        if (!this.edit) {
          this.toggleGhost();
        }
        return true;
      case 'KeyR':
        this.restart();
        return true;
      case 'KeyV':
        this.toggleCam();
        return true;
      case 'KeyC':
        this.toggleSteady();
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
    return Boolean(this.sheet);
  }

  restart() {
    if (this.paged && this.paged.close) {
      this.paged.close();
    }
    this.paged = null;
    if (this.screen) {
      this.screen.dispose();
      this.screen = null;
    }
    if (this.hud) {
      this.hud.credit.textContent = '';
      this.hud.last.credit = '';
    }
    this.settleDay();
    if (this.hud) {
      this.hud.panel.hidden = true;
    }
    this.callEnd();
    this.numbered();
    this.model.fresh();
    if (this.dh.herd) {
      this.dh.herd.run();
    }
    if (this.lesson) {
      this.lesson.again();
    }
    /* the film's last picture may have had an arm up in it */
    this.pose.cheer = 0;
    this.pose.slap = 0;
    if (this.five) {
      this.five.fresh();
    }
    this.state = 'wait';
    this.clockMs = 0;
    this.crashes = 0;
    this.mud = CLEAN;
    this.owed = [0, 0, 0, 0, 0];
    this.wasAt = [0, 0, 0, 0, true, false, 0];
    this.splits = [];
    this.camPos = null;
    this.look.ready = false;
    this.take = [];
    this.takeMs = TAKE_MS;
    this.edit = null;
    if (this.next) {
      this.bestGhost = this.next;
      this.next = null;
    }
    this.armGhost();
    this.beepMs = 0;
    this.held = true;
    if (this.hud) {
      this.hud.panel.hidden = true;
      closePadRow(this.hud.panel);
      this.hud.split.textContent = '';
    }
    this.showTip();
  }

  /* ---------------------------------------------------------------- */
  /* The hands                                                         */
  /* ---------------------------------------------------------------- */

  read(ch) {
    const st = this.sticks;
    const H = this.hands;
    const keyboard = Boolean(this.env.keyboard) && this.env.keyboard();
    /* what nothing else may ride with, where the rider has said so */
    const lock = H.locked();
    const k = H.keys((!lock || lock === 'keys') && this.env.keys ? this.env.keys() : null);
    if (k.any || this.keyHands || lock === 'keys') {
      /* a key anywhere is the keyboard's hands until a stick is moved: the
       * quad's own channels follow the same keys and would answer twice */
      this.keyHands = true;
      st.pedal = k.up ? 1 : 0;
      st.brake = k.down ? 1 : 0;
      st.steer = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      st.whip = (k.whipR ? 1 : 0) - (k.whipL ? 1 : 0);
      st.hop = k.hand;
      st.keys = true;
      if (!k.any && this.env.keyboard && !keyboard && lock !== 'keys') {
        this.keyHands = false;
      }
    } else if (this.padRead(st)) {
      st.keys = false;
    } else if (H.deaf(keyboard)) {
      st.pedal = 0;
      st.brake = 0;
      st.steer = 0;
      st.whip = 0;
      st.hop = false;
      st.keys = false;
    } else {
      st.pedal = ch.pitch < -0.08 ? Math.min(1, -ch.pitch * 1.15) : 0;
      st.brake = ch.pitch > 0.08 ? Math.min(1, ch.pitch * 1.15) : 0;
      st.steer = Math.abs(ch.roll) > 0.04 ? Math.max(-1, Math.min(1, ch.roll)) : 0;
      st.whip = Math.abs(ch.yaw) > 0.08 ? ch.yaw : 0;
      st.keys = false;
      /* the throttle stick is the legs: up loads a hop, down lets it go. A
       * radio left with the stick up is not a rider crouching: it is seen
       * down first. */
      if (ch.throttle < 0.55) {
        this.legs = true;
      }
      st.hop = Boolean(this.legs) && ch.throttle > 0.7;
    }
    if (this.hasTouch) {
      const T = this.touch;
      if (T.steer || T.pedal || T.brake || T.hop) {
        st.keys = false;
        st.hop = T.hop;
        st.flip = T.brake ? 1 : 0;
        st.steer = T.steer;
        st.pedal = T.pedal ? 1 : 0;
        st.brake = T.brake ? 1 : 0;
      }
    }
    if (this.sheet) {
      /* the page has the hands */
      st.pedal = 0;
      st.brake = 0;
      st.steer = 0;
      st.whip = 0;
      st.hop = false;
      this.held = true;
      st.flip = 0;
      st.trick = false;
      /* and what is pressed on it is not a press for the hill after it */
      H.take();
      return st;
    }
    st.flip = st.brake;
    st.trick = st.hop;
    /* a restart held on the pedal waits for the foot to come up first, so
     * a rider who finished pedalling does not drop straight back in */
    if (this.held) {
      if (st.pedal > 0) {
        st.pedal = 0;
      } else {
        this.held = false;
      }
    }
    return st;
  }

  /* A game pad, or a joystick that was set up, read here and now and not
   * through the quad's channels, which put the bike on the wrong stick. True if
   * there is one. */
  padRead(st) {
    const P = this.hands.read();
    if (!P) {
      return false;
    }
    st.pedal = P.gas;
    st.brake = P.stop;
    st.steer = P.x;
    st.whip = P.whip;
    st.hop = P.hand;
    this.padAgain = P.again;
    return true;
  }

  /* The lead came out, or the battery is flat: the run waits, as it does for
   * Esc, and says what rides when it goes on. In a room, which waits for
   * nobody, it is only said. */
  unplugged(dt, st) {
    if (this.lost) {
      this.lost = false;
      if (!this.hands.pad()) {
        this.say('Controller unplugged. The keys drive now', 4000);
      }
    }
    if (this.hands.pulled(dt, st.keys) && !this.edit) {
      this.lost = true;
      if (this.env.pause && !(this.env.room && this.env.room())) {
        this.env.pause();
      }
    }
  }

  /* The pad's own buttons, on the bike and off a page. */
  padPresses(dt) {
    const hits = this.hands.take();
    if (hits && !this.edit) {
      if (hits & HIT.view) {
        this.toggleCam();
      }
      if (hits & HIT.steady) {
        this.toggleSteady();
      }
      if (hits & HIT.ghost) {
        this.toggleGhost();
      }
      if (hits & HIT.help) {
        this.toggleMode();
      }
      if (hits & HIT.pause && this.env.pause) {
        this.env.pause();
      }
    }
    this.againMs = this.padAgain && !this.edit ? this.againMs + dt : 0;
    if (this.againMs > 450) {
      this.againMs = -1e9;
      this.restart();
    }
  }

  /* ---------------------------------------------------------------- */
  /* The frame                                                         */
  /* ---------------------------------------------------------------- */

  /* How long a round's gate has left to stand. */
  gateMs() {
    return this.gateUntil > 0 ? this.gateUntil - performance.now() : 0;
  }

  /* A room's round: back to the top, and the gate drops at `at`. */
  gate(at) {
    this.setDown();
    this.restart();
    this.held = false;
    this.gateUntil = at;
    this.gateSaid = 0;
  }

  /*
   * WHOSE TURN IT IS, in a room: who else is on a bike and where on the hill,
   * and so whether this gate opens. Read ten times a second and not every
   * frame, because each rider is looked for along the whole line.
   */
  queue(dtMs) {
    const R = this.env.room && this.env.room() ? this.bikes.guests : null;
    const T = this.turns;
    if (!R) {
      T.clear();
    } else {
      const seat = this.env.seat ? this.env.seat() : null;
      T.look(dtMs, R, seat ? seat.you : 0, {
        wait: this.state === 'wait', run: this.state === 'run', s: this.model.s,
      });
    }
    if (T.yield && this.state === 'run') {
      /* both off the gate in the same breath: one of the two goes back */
      this.restart();
      this.say(trf('{0} was first away', T.yield), 2200);
      T.yield = '';
      return;
    }
    const says = this.state !== 'wait' || !T.held ? ''
      : (T.out ? (T.next ? trf('{0} is on the track. {1} goes next.', T.held, T.next) : trf('{0} is on the track. Your turn is next.', T.held))
        : trf('{0} goes next. Your turn is coming.', T.held));
    if (this.turnSaid !== says) {
      const was = this.turnSaid;
      this.turnSaid = says;
      this.showTip();
      if (was && !says && this.state === 'wait') {
        this.watching = false;
        this.camPos = null;
        this.look.ready = false;
        this.say('The track is yours', 1500);
        if (this.sound) {
          this.sound.event('go');
        }
      }
    }
    if (this.state === 'wait') {
      /* side by side at the gate, and in the middle of it when it opens */
      const to = T.beside * Math.min(0.95, legAt(this.course, this.model.s).half - 0.5);
      this.model.d += (to - this.model.d) * Math.min(1, dtMs / 160);
    }
  }

  countdown() {
    if (!this.gateUntil) {
      return;
    }
    const n = Math.ceil(this.gateMs() / 1000);
    if (n <= 0) {
      this.gateUntil = 0;
      this.say('Go!', 900);
      this.aside = false;
      if (this.sound) {
        this.sound.event('go');
      }
    } else if (n !== this.gateSaid) {
      this.gateSaid = n;
      this.say(n > 3 ? 'At the gate' : String(n), 1100);
    }
  }

  /* THE START BEEPS, as at any race: four a second apart and a long one, for
   * as long as somebody stands there. Nobody waits for them: the clock starts
   * when the bike does, as it does on the hill. */
  beeps(dt) {
    if (this.state !== 'wait' || this.held || this.gateUntil || this.turns.held) {
      this.beepMs = 0;
      return;
    }
    const was = this.beepMs || 0;
    this.beepMs = was + dt;
    for (let i = 0; i < 5; i += 1) {
      const at = 900 + i * 1000;
      if (was < at && this.beepMs >= at && this.sound) {
        this.sound.event('beep', i === 4 ? 1 : 0);
      }
    }
  }

  frame(dtMs, ch, paused) {
    this.countdown();
    const st = this.read(ch);
    const dt = Math.min(100, dtMs);
    this.queue(dt);
    this.dh.time.pace = 1;
    if (this.hud) {
      this.hud.box.classList.toggle('is-paused', paused);
    }
    if (this.sheet) {
      this.dropCard();
      this.stand(paused ? 0 : dt);
      return;
    }
    if (!paused) {
      this.padPresses(dt);
      this.unplugged(dt, st);
    } else if (this.hands.take() & HIT.pause && this.env.menu && !this.hands.paging) {
      /* a button of the rider's own that paused it goes on again */
      this.env.menu('Escape');
    }
    if (this.edit) {
      this.choose(st, paused, dt);
      if (!this.edit) {
        /* what was pressed was another run */
        return;
      } else {
        this.playEdit(paused ? 0 : dt);
        if (this.sound) {
          this.sound.frame(dt, this.heard(true, dt), paused || this.edit.rate === 0);
        }
        return;
      }
    }
    const m = this.model;
    if (!paused) {
      this.beeps(dt);
      this.acc += dt / 1000;
      while (this.acc >= RIDE_STEP) {
        this.acc -= RIDE_STEP;
        if (this.state === 'out') {
          /* over the line: the rider sits up and brakes */
          st.pedal = 0;
          st.brake = m.v > 2.5 ? 0.5 : 0;
          st.hop = false;
          st.flip = 0;
          this.outMs -= RIDE_STEP * 1000;
        }
        if (this.state === 'wait' && (st.pedal < 0.1 || this.gateMs() > 0 || this.turns.held)) {
          /* a foot down at the gate: the ramp does not roll the bike off,
           * or start the clock, before the rider does */
          continue;
        }
        m.step(st);
        if (this.state === 'wait' && m.v > 0.3) {
          this.state = 'run';
          this.watching = false;
          this.clockMs = 0;
          this.runMs = 0;
          if (this.sound) {
            this.sound.event('go');
          }
          if (this.hud) {
            this.hud.tip.hidden = true;
          }
        }
        this.runMs += RIDE_STEP * 1000;
        if (this.state === 'run') {
          this.warn();
          this.clockMs += RIDE_STEP * 1000;
          this.owe();
          this.record();
          this.split();
        }
        if (m.down > 0) {
          /* how long until they are up, which a foot on the pedal shortens */
          const F = m.fell1;
          if ((m.up1 && st.pedal > 0.5 ? m.down - F.ms + F.least : m.down) < WIPE_MS) {
            this.wipe();
          }
        }
        if (m.event) {
          this.happen(m.event);
        }
        if (m.tricks.length) {
          this.scored(m.tricks);
          m.tricks.length = 0;
        }
        if (this.state === 'run' && m.s >= this.course.finishS) {
          this.finish();
        }
        if (this.state === 'out') {
          this.record();
          if (this.outMs <= 0 || m.s > this.course.length - 2.5) {
            this.state = 'done';
            this.flashMs = 0;
            this.startEdit();
            this.showPanel();
            break;
          }
        }
      }
      this.flashMs -= dt;
    }
    /* drawn where the bike is by now and not at the last whole step: on a
     * screen of 144 a second the steps in a frame are one or two by turns,
     * and that beat was a shiver in everything near */
    m.pose(this.pose, paused || this.state === 'wait' ? 0 : this.acc);
    this.shied();
    this.pose.cheer = this.glad();
    this.greet(paused ? 0 : dt);
    this.soil(paused ? 0 : dt);
    this.place(m.distance + m.v * this.acc);
    this.race();
    this.lens(dt, paused);
    if (!paused) {
      this.buzz();
    }
    if (this.sound) {
      this.sound.frame(dt, this.heard(false, dt), paused);
    }
    this.paint();
    if (this.lesson) {
      this.teach(paused ? 0 : dt / 1000, st);
    }
  }

  /* WHAT THE MODEL PUTS RIGHT AT ONCE is drawn put right over a moment. A rider
   * at the very edge of a street that runs into a narrow flight of stairs, one
   * who comes down a hand short and catches the landing's edge, one knocked
   * straight by the tape: each is somewhere else from one picture to the next.
   * It is right about where they are, and it looked like a fault. So a step no
   * bike could make is kept as what is still owed, and paid in a fifth of a
   * second. The run itself knows nothing of it. */
  owe() {
    const m = this.model;
    const O = this.owed;
    const W = this.wasAt;
    const yaw = -m.whip - m.psi - m.tail;
    const fresh = W[4] || this.state !== 'run' || m.down > 0 || Math.abs(m.s - W[0]) > 4;
    const go = Math.max(m.v, Math.abs(m.vy)) * RIDE_STEP * 1.4;
    O[0] = fresh ? 0 : owing(O[0], m.s - W[0], 0.06 + go);
    O[1] = fresh ? 0 : owing(O[1], m.d - W[1], 0.06 + go);
    O[2] = fresh ? 0 : owing(O[2], m.y - W[2], (W[5] ? 0.06 : 0.3) + go);
    O[3] = fresh ? 0 : owing(O[3], yaw - W[3], 0.1);
    /* off the ground again the moment it touched: a whip begins from straight,
     * and the last one was still in the bike */
    O[4] = fresh ? 0 : owing(O[4], m.whip - W[6], 0.06);
    W[6] = m.whip;
    W[0] = m.s;
    W[1] = m.d;
    W[2] = m.y;
    W[3] = yaw;
    W[4] = this.state !== 'run' || m.down > 0;
    /* on its wheels it goes down flights of stairs a step at a time */
    W[5] = m.air;
  }

  /* The pose with that still to come. */
  shied() {
    const O = this.owed;
    const p = this.pose;
    if (this.model.down > 0 || (!O[0] && !O[1] && !O[2] && !O[3] && !O[4])) {
      return;
    }
    p.s -= O[0];
    p.d -= O[1];
    p.x -= p.hx * O[0] + p.hz * O[1];
    p.z -= p.hz * O[0] - p.hx * O[1];
    p.y -= O[2];
    p.yaw -= O[3];
    p.whip -= O[4];
    p.roll += O[4] * 0.72;
    p.lay += this.model.air ? O[4] * 0.72 : 0;
  }

  /* THE MUD: out of the wash at the gate, and by the line the hill is all over
   * the kit and the bike. Each time on the ground is a good deal more of it.
   * Only a number the paint has anyway. */
  soil(ms) {
    const m = this.model;
    const to = Math.min(2.4, CLEAN + (DIRTY - CLEAN) * Math.min(1, m.s / this.course.finishS) + FALLEN * this.crashes);
    this.mud += Math.max(0, to - this.mud) * Math.min(1, ms / 260);
    this.bikes.grubby(this.mud);
  }

  /* A hand out to whoever stands at the tape within reach (./highfive.js). */
  greet(ms) {
    const F = this.five;
    if (!F) {
      return;
    }
    if (this.state !== 'run') {
      F.out = 0;
    } else if (ms && F.step(this.model, this.pose.y, ms, this.runMs)) {
      if (this.sound) {
        this.sound.event('five');
        if (F.row % 4 === 1) {
          this.sound.cheer(false, 0.6);
        }
      }
      this.rumble(0.15, 0.4, 60);
      /* over nothing that is still being said */
      if (this.flashMs <= 0 || this.fiving) {
        this.say(trf('{0}!', tr('High five')), 800);
        this.small = true;
        this.fiving = true;
        this.gain = F.row > 1 ? `x${F.row}` : '';
      }
    }
    this.pose.slap = F.value;
  }

  /* Over the line with a best, or a medal not had before: an arm goes up,
   * 0 to 1. Nought all the way down. */
  glad() {
    return this.state === 'out' && this.result.glad && this.model.down <= 0 ? Math.min(1, (1900 - this.outMs) / 260) : 0;
  }

  record() {
    const m = this.model;
    const T = this.take;
    const last = T.length ? T[T.length - 1] : null;
    if (T.length >= TAKE_MAX) {
      let n = 0;
      for (let i = 0; i < T.length; i += 2) {
        T[n] = T[i];
        n += 1;
      }
      T.length = n;
      this.takeMs *= 2;
    }
    if (!last || this.runMs - last.t >= this.takeMs) {
      const p = m.pose(this.pose);
      T.push({
        t: this.runMs, s: m.s - this.owed[0], d: m.d - this.owed[1], v: m.v, y: p.y - this.owed[2], pitch: p.pitch, roll: p.roll + this.owed[4] * 0.72, yaw: p.yaw - this.owed[3], whip: p.whip - this.owed[4], lay: p.lay + (p.air ? this.owed[4] * 0.72 : 0), air: p.air, steer: p.steer, flip: p.flip, tuck: p.tuck, stunt: p.stunt || 0, cheer: this.glad(), slap: this.five ? this.five.value : 0, mud: this.mud, dist: m.distance, bend: m.bend || 0, bar: m.bar, down: m.down, fell: m.down > 0 ? m.fell1 : null, on: m.air ? 0 : 1, brake: m.braking || 0, pedal: m.pedalling > 0, f: this.filmers.size ? this.shot(p) : null,
      });
    }
  }

  /* What a friend's lens saw at this moment of the run, or null. */
  shot(p) {
    const f = this.inFrame(p.x, p.y + 0.9, p.z);
    return f ? {
      id: f.id, name: f.name, bot: f.bot, x: f.x, y: f.y, z: f.z, q: [f.q.x, f.q.y, f.q.z, f.q.w],
    } : null;
  }

  split() {
    const i = this.splits.length;
    if (i >= this.marks.length || this.model.s < this.marks[i].s) {
      return;
    }
    this.splits.push(this.clockMs);
    const was = this.versus && this.versus[i];
    const H = this.hud;
    if (H) {
      H.split.textContent = `${tr(this.marks[i].name)} ${was ? delta(this.clockMs - was) : fmt(this.clockMs, 2)}`;
      H.split.classList.toggle('is-up', Boolean(was) && this.clockMs < was);
      H.split.classList.toggle('is-down', Boolean(was) && this.clockMs >= was);
      H.split.classList.toggle('is-odd', Boolean(was) && i % 2 === 1);
      H.split.classList.toggle('is-even', Boolean(was) && i % 2 === 0);
    }
    if (this.day) {
      const { place } = this.day;
      this.day.place = placeAt(this.day.F.down, i, this.clockMs);
      this.aimMs = -1;
      /* in front of the best of them, and was not at the last split: heard */
      if (this.day.place === 1 && place !== 1 && this.sound) {
        this.sound.cheer(true, 0.7);
      }
    }
    if (this.sound) {
      this.sound.event('split', !was || this.clockMs < was ? 1 : 0);
    }
  }

  happen(what) {
    const m = this.model;
    if (this.lesson) {
      this.jumped(what);
    }
    const L = this.look;
    if (what === 'crash') {
      this.crashes += 1;
      this.say(trf('{0}!', tr(m.why)), 1400);
      L.sagV += 1.4;
      if (this.sound) {
        this.sound.event('crash');
      }
      this.rumble(1, 0.8, 380);
    } else if (what === 'land' || what === 'touch') {
      const hard = Math.min(1, m.hit / 10);
      L.sagV += 0.5 + 1.5 * hard;
      if (this.sound) {
        this.sound.event('land', hard);
      }
      this.rumble(hard, hard * 0.5, 90 + 120 * hard);
      if (what === 'land' && this.sound && m.landed > 700) {
        this.sound.cheer(false);
      }
    } else if (what === 'wobble') {
      this.say(trf('{0}!', tr(m.why)), 700);
      this.small = true;
      L.sagV += 1.1;
      if (this.sound) {
        this.sound.event('land', 0.8);
      }
      this.jolt = 1;
      this.rumble(0.7, 0.9, 260);
    } else if (what === 'brush') {
      /* the boards: a knock through the bars, and the scrape goes on for as
       * long as they are leant on */
      this.say(trf('{0}!', tr(m.course.id === 'dhridge' ? 'Off the line' : 'Into the wall')), 600);
      this.small = true;
      this.jolt = 0.8;
      L.sagV += 0.9;
      if (this.sound) {
        this.sound.event('thud', 0.7);
      }
      this.rumble(0.8, 0.6, 160);
    } else if (what === 'pump') {
      /* a "+" by the clock, and no more: it is one of forty */
      this.say('+', 360);
      this.small = true;
      L.sagV -= 0.45;
      if (this.sound) {
        this.sound.event('lip');
      }
    } else if (what === 'lip') {
      L.sagV -= 0.6;
      if (this.sound) {
        this.sound.event('lip');
      }
    } else if (what === 'respawn') {
      if (m.past) {
        this.say('Past that one. Carry on', 2200);
      } else if (!m.why0) {
        this.say('Rolling again, from just above', 2000);
      } else if ((m.falls > 1 || this.prefs.taught < TAUGHT) && HINTS[m.why0]) {
        this.say(HINTS[m.why0], 2200);
      }
      this.camPos = null;
      L.ready = false;
      this.wipe(true);
      this.wiped = false;
    }
  }

  /* BY HAND, the first few times down: said when it is time to brake for
   * what is coming, and once for each corner. */
  warn() {
    const m = this.model;
    if (this.mode !== 'manual' || !(this.prefs.taught < TAUGHT) || m.air || m.down > 0) {
      return;
    }
    const over = m.v - m.cornerSpeed(m.s + m.v * 0.35, 32, 0.8, 5.5);
    if (over > TOO_FAST && !this.warned && !(this.flashMs > 200)) {
      this.warned = true;
      this.say('Brake', 520);
      this.small = true;
    } else if (over < 0) {
      this.warned = false;
    }
  }

  /* What was just landed, or slid: the biggest called under the clock,
   * and everything it was worth beside it. */
  /* A sweep of ink across the picture from lying in the grass to rolling again:
   * over it as the bike is put back, and off it in a sixth of a second. It was
   * a cut in the middle of nothing. `at` is the moment itself, for a rider who
   * was up before it had begun: that has only the going. */
  wipe(at = false) {
    const W = this.hud && this.hud.wipe;
    if (!W || this.wiped) {
      return;
    }
    this.wiped = true;
    if (typeof W.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const over = [{ transform: 'skewX(-14deg) translateX(-125%)', visibility: 'visible' }, { transform: 'skewX(-14deg)', visibility: 'visible' }];
    const off = [{ transform: 'skewX(-14deg)', visibility: 'visible' }, { transform: 'skewX(-14deg) translateX(125%)', visibility: 'visible' }];
    if (!at) {
      W.animate(over, { duration: WIPE_MS - 20, easing: 'ease-out', fill: 'forwards' });
    }
    /* and off it quickly: the bike is rolling again under it */
    W.animate(off, { duration: 160, delay: at ? 0 : WIPE_MS }).onfinish = () => W.getAnimations().forEach((a) => a.cancel());
  }

  scored(list) {
    let top = null;
    let pts = 0;
    let flow = 1;
    for (const q of list) {
      pts += q.pts;
      flow = q.flow;
      if (!top || q.pts > top.pts) {
        top = q;
      }
    }
    const what = list.filter((q) => q.name !== 'Air' && q.name !== 'Good pop').map((q) => q.name);
    this.say(trf('{0}!', what.length > 1 ? what.map(tr).join(' + ') : tr(top.name === 'Air' ? 'Clean' : top.name)), 950);
    this.gain = `+${many(pts)}${flow > 1 ? `, ${trf('flow x{0}', flow)}` : ''}`;
    /* a corner is called small: there are seven of them, and the next one is
     * where the eyes are */
    this.small = top.name === 'Tight line' || top.name === 'Air' || top.name === 'Flat out';
    if (this.sound) {
      if (pts / flow > 300) {
        this.sound.cheer(pts / flow > 480);
      }
      if (top.name !== 'Air' && top.name !== 'Sent it') {
        this.sound.event('flow', flow);
      }
    }
  }

  /* A pad that can shake, does: a landing, a crash. Asked for only then. */
  rumble(strong, weak, ms) {
    if (!this.keyHands) {
      this.hands.rumble(strong, weak, ms);
    }
  }

  /*
   * THE GROUND, in the hands: stones, roots and stairs by how rough it is and
   * how fast it goes by, more of it as the springs are pushed in, the brakes
   * dragging, and a tyre that has let go. No two stones are the same size. It
   * is quiet, so that a landing is felt over it, there is none of it in the
   * air, which is how a jump is felt, and it waits for whatever was asked for
   * last to be over: ten a second at the most, and none without a pad.
   */
  buzz() {
    const H = this.hands;
    const m = this.model;
    if (this.keyHands || !H.live || !H.calm || this.state !== 'run' || m.air || m.down > 0) {
      return;
    }
    const fast = Math.min(1, m.v / 13);
    const P = this.bikes.springsOf(this.k);
    const stone = 0.55 + 0.45 * Math.sin(m.s * 2.3) * Math.sin(m.s * 0.71);
    const rough = surfaceOf(this.course, legAt(this.course, m.s), m.onRamp(m.s), m.s).rough * fast * stone;
    const slip = Math.min(1, m.slip || 0) * Math.min(1, m.v / 5);
    const weak = 0.34 * rough + 0.3 * slip + 0.1 * (m.braking || 0) * fast + (m.scrape > 0 ? 0.25 : 0);
    const strong = rough > 0.25 ? 0.24 * rough * (0.6 + 4 * Math.max(0, P.fork)) : 0;
    if (strong + weak > 0.03) {
      H.rumble(Math.min(0.6, strong), Math.min(0.6, weak), BUZZ_MS);
    }
  }

  /* What the sound needs of this frame. */
  heard(replay, dt) {
    const m = this.model;
    const H = this.hearing || (this.hearing = { fork: 0, shock: 0, ear: { x: 0, z: 0, rx: 1, rz: 0 } });
    const s = replay ? this.editS || 0 : m.s;
    const leg = legAt(this.course, s);
    const S = surfaceOf(this.course, leg, m.onRamp(s), s);
    H.v = replay ? (this.editV || 0) * this.dh.time.pace : m.v;
    H.air = replay ? this.editAir : m.air;
    H.surface = S.kind;
    H.braking = replay ? this.pose.brake || 0 : m.braking;
    /* the cranks and the springs as they are drawn, in a film of it too */
    const P = this.bikes.springsOf(this.k);
    const [f, b] = [P.fork, P.shock];
    H.jolt = dt > 0 && !H.air ? Math.max(f - H.fork, b - H.shock) * 1000 / dt : 0;
    H.fork = f;
    H.shock = b;
    H.pedalling = P.spins ? 1 : 0;
    H.lean = Math.min(1, Math.abs(this.pose.roll || 0));
    H.scrape = replay ? 0 : m.scrape;
    H.slip = replay ? 0 : m.slip;
    H.down = replay ? this.pose.down > 0 : m.down > 0;
    H.crowd = this.crowdAt(this.pose.x, this.pose.z);
    earOf(H.ear, this.cam, this.useQuat ? this.quat : null);
    H.dark = this.dh.night.group.visible;
    H.still = Boolean(this.sheet) || this.state === 'wait';
    H.walls = leg.hall ? 1 : (leg.arcade ? 0.85 : (leg.alley ? 0.5 : 0));
    return H;
  }

  crowdAt(x, z) {
    const C = this.dh.crowds;
    if (!C) {
      return 0;
    }
    let c = 0;
    for (let i = 0; i < C.length; i += 1) {
      const dx = C[i].x - x;
      const dz = C[i].z - z;
      c += C[i].n / (12 + dx * dx + dz * dz);
    }
    return c > 1 ? 1 : c;
  }

  /* What the back wheel is doing to the ground, for the dust of it: this run,
   * or the one that is being shown again. */
  dust() {
    const m = this.model;
    const again = Boolean(this.edit);
    if (!again && (this.state !== 'run' || m.down > 0)) {
      return;
    }
    const s = again ? this.editS || 0 : m.s;
    const lean = again ? -(this.pose.roll || 0) : m.lean;
    const dig = Math.min(1, Math.abs(lean) * 1.2 + (again ? 0 : (m.slip || 0) + (m.braking || 0) * 0.6));
    this.bikes.kickMine(this.k, again ? this.editV || 0 : m.v, again ? this.editAir : m.air, dig, lean < 0 ? 1 : -1, surfaceOf(this.course, legAt(this.course, s), m.onRamp(s), s).kind);
  }

  place(dist) {
    const p = this.pose;
    /* on the set up page they stand astride it, and at the gate they are ready */
    p.park = this.sheet && !this.edit ? 1 : 0;
    this.bikes.poseBike(this.k, p.x, p.z, p.hx, p.hz, p, dist, p.steer || 0);
    this.dust();
    /* OFF IT: whoever looks at the rider looks where they are now */
    const T = this.bikes.fallen(this.k);
    if (T) {
      const [x, y, z] = T.middle();
      p.x = x;
      p.y = y - 0.9;
      p.z = z;
      this.thuds(this.bikes.bikes[this.k]);
    }
    if (this.edit) {
      return;
    }
    const m = this.model;
    const w = this.sent;
    /* off the bike as it is drawn, which a flip has turned over its wheels */
    const M = this.bikes.bikes[this.k].mesh.matrix;
    w.x = M.elements[12];
    w.y = M.elements[13];
    w.z = M.elements[14];
    this.fq.setFromRotationMatrix(M);
    w.qx = this.fq.x;
    w.qy = this.fq.y;
    w.qz = this.fq.z;
    w.qw = this.fq.w;
    /* in the air AND down is nobody's bike, so the two together are how the
     * room is told of a hand or a foot off: not a byte more is sent for it */
    const off = m.air && m.stunt > 0.35;
    w.air = Boolean(m.air);
    w.down = m.down > 0 || off;
    const S = this.dh.self;
    S.on = true;
    S.x = p.x;
    S.y = p.y;
    S.z = p.z;
    S.hx = p.hx;
    S.hz = p.hz;
    S.vx = p.hx * m.v;
    S.vy = 0;
    S.vz = p.hz * m.v;
  }

  /* ---------------------------------------------------------------- */
  /* The lens                                                          */
  /* ---------------------------------------------------------------- */

  lens(dtMs, paused) {
    if (this.watching && this.state === 'wait' && this.turns.out) {
      this.behind(this.turns.out.g, dtMs, paused);
      return;
    }
    if (this.camMode === 'friend') {
      const f = this.filmers.get(this.friend);
      if (f && performance.now() - f.at < FILMER_GONE_MS) {
        const p = this.pose;
        this.through(f.x, f.y, f.z, f.q, f.bot, p.x, p.y + 0.9, p.z);
        return;
      }
      /* they landed or left: the helmet, and no word of it */
      this.camMode = 'helmet';
      this.look.ready = false;
    }
    if (this.camMode === 'helmet' && !this.edit) {
      this.helmet(dtMs, paused);
    } else {
      this.chase(dtMs, paused);
    }
  }

  /*
   * THE HELMET. The eye is on the bike, so it goes where the bike goes the
   * frame it goes there; only the head is slow. The head stays leveller
   * than the bike in a corner and looks into the bend a little, it shakes
   * with the ground and the speed, and a landing pushes it down into the
   * rider's arms and back. Steady takes most of the shake out.
   */
  helmet(dtMs, paused, m = this.model) {
    const T = this.bikes.fallen(this.k);
    if (T) {
      this.thrown(T, dtMs, paused);
      return;
    }
    const p = this.pose;
    const L = this.look;
    const dt = paused ? 0 : dtMs / 1000;
    const bike = this.bikes.bikes[this.k].mesh;
    this.useQuat = true;
    /* and in a whip it is the bike that goes round: the eyes stay on the
     * landing, or it would be the whole hill that swung */
    const whip = p.whip || 0;
    const lay = p.lay || 0;
    const yaw = Math.atan2(-p.hz, p.hx) + (p.yaw + whip) * 0.8 - whip * 0.1;
    const bend = m.air ? 0 : (m.bend || 0);
    /* where the corner comes out, not where the wheel is: half of it is the
     * bend a moment on */
    const on = m.air ? bend : (this.model.bendAbout(m.s + m.v * 0.55, m.v * 0.2) + bend) / 2;
    const into = -(on * 2.1 + m.bar * 0.06) * Math.min(1, m.v / 6);
    /* a flip the head goes round with, whole */
    const flip = p.flip || 0;
    /* and up from the front wheel to where the corner goes, the more of it the
     * further the bike is over: the bars tip up under a head that does not */
    const over = Math.min(1, Math.abs(p.roll - (p.lay || 0)) / 0.7);
    /* and in a whip, for the same reason and one more: it is the landing that
     * is looked for, and not the bike */
    const flung = Math.min(1, Math.abs(lay) / 0.7);
    const pitch = p.pitch * 0.72 - HEAD_DOWN + 0.16 * over + 0.15 * flung;
    /* A HEAD STAYS LEVEL while the bike goes over under it: a little of a lean,
     * and less of it the further that goes, so the hill never tips by more than
     * a head does. At a third of the lean it was twenty degrees in a corner,
     * which is what makes people ill. */
    const tip = (p.roll - lay) * 0.3 + lay * 0.12;
    const roll = tip / (1 + Math.abs(tip) / 0.28);
    if (!L.ready) {
      L.into = into;
      L.pitch = pitch;
      L.roll = roll;
      L.dive = 0;
      L.back = -1;
      L.edge = -1;
      L.lift = -1;
      L.ready = true;
    }
    const near = (k) => 1 - Math.exp(-dt * k);
    L.into += (into - L.into) * near(5);
    L.pitch += (pitch - L.pitch) * near(this.steady ? 5 : 9);
    L.roll += (roll - L.roll) * near(this.steady ? 6 : 12);
    /* the weight goes forward onto the bars under the brakes, and the fork
     * takes it */
    L.dive += ((m.air ? 0 : m.braking * Math.min(1, m.v / 5)) - L.dive) * near(9);
    L.t += dt * (4 + m.v * 1.15);
    /* the shake: three slow sines a rider's neck lets through, scaled by
     * the ground's roughness and the speed */
    const leg = legAt(this.course, m.s);
    const rough = m.air ? 0.04 : surfaceOf(this.course, leg, this.model.onRamp(m.s), m.s).rough;
    const amp = (0.12 + rough) * Math.min(1, m.v / 12) * (this.steady ? 0.22 : 1);
    const t = L.t;
    const sx = (Math.sin(t * 3.1) + 0.6 * Math.sin(t * 5.3 + 1)) * 0.0042 * amp;
    const sy = (Math.sin(t * 3.7 + 2) + 0.7 * Math.sin(t * 6.1)) * 0.0085 * amp;
    const sr = Math.sin(t * 2.3 + 1.3) * 0.009 * amp;
    /* THE EYE GOES WITH THE HEAD, which the legs and the arms hold up over
     * all that the bike is doing under it (../maps/downhill/shocks.js) */
    const body = this.bikes.bikes[this.k].head;
    const much = this.steady ? 0.3 : 0.72;
    this.v3.set(EYE[0] + body[0] * much, EYE[1] + body[1] * much + sy, EYE[2] + body[2] * much * 0.5 + sx);
    this.v3.applyMatrix4(bike.matrix);
    /* The bike leans and the rider's head does not go all the way with it,
     * and it is never over the edge of the trail: with the inside of a
     * corner held it used to be through the barrier. */
    {
      const rx = this.v3.x - p.x;
      const rz = this.v3.z - p.z;
      const out = rx * p.hz - rz * p.hx;
      /* (where one street runs into another it is wider or narrower in a step:
       * a narrower one is come in for on the way to it) */
      const next = m.s + m.v * 0.2;
      const wide = Math.min(this.model.halfAt(m.s, legAt(this.course, m.s)), this.model.halfAt(next, legAt(this.course, next))) - EYE_IN;
      L.edge = L.edge < 0 ? wide : wide > L.edge ? L.edge + (wide - L.edge) * near(6) : Math.max(wide, L.edge - dt * 8);
      const edge = L.edge;
      /* (where the bike is drawn, which after a narrower street has begun is
       * still on its way in: by the model's own place the eye was back over it
       * in one picture) */
      const at = Math.max(-edge, Math.min(edge, p.d + out * EYE_LEAN)) - p.d;
      this.v3.x += p.hz * (at - out);
      this.v3.z -= p.hx * (at - out);
      /* and stood up by as much as they are not over with it: an eye that went
       * down with the bike looked along the arm on the high side */
      const tall = EYE[1] * EYE[1];
      this.v3.y += Math.sqrt(Math.max(0, tall - (out * EYE_LEAN) ** 2)) - Math.sqrt(Math.max(0, tall - out * out));
    }
    /* never into the ground, however the bike lies */
    let floor = this.dh.ground.floor(this.v3.x, this.v3.z) + 0.35;
    /* a landing they are coming in under has its face in front of them: the eye
     * keeps back from it. Lifted onto the deck it was a metre up in one
     * picture, and looking at what they were about to hit from above. It is
     * looked for a tenth of a second ahead and gone back to over as long: all
     * at once was a third of a metre in one picture, on every wall of steps. */
    let keep = 0;
    for (const soon of [0, 0.5, 1]) {
      const on = m.v * 0.12 * soon;
      for (let k = keep; k < 3; k += 1) {
        const off = on - k * 0.35;
        if (this.dh.ground.floor(this.v3.x + p.hx * off, this.v3.z + p.hz * off) + 0.35 - this.v3.y - m.vy * 0.12 * soon < 0.5) {
          break;
        }
        keep = k + 1;
      }
    }
    L.back = L.back < 0 ? keep * 0.35 : L.back + (keep * 0.35 - L.back) * near(16);
    if (L.back > 0.004) {
      this.v3.x -= p.hx * L.back;
      this.v3.z -= p.hz * L.back;
      floor = this.dh.ground.floor(this.v3.x, this.v3.z) + 0.35;
    }
    /* and up off what is under them as fast as a neck goes, not in a picture */
    const lift = Math.max(0, floor - this.v3.y);
    L.lift = L.lift < 0 ? lift : Math.min(lift, Math.max(L.lift, lift - 0.1) + dt * 9);
    this.v3.y += L.lift;
    this.cam[0] = this.v3.x;
    this.cam[1] = this.v3.y;
    this.cam[2] = this.v3.z;
    /* a knock: the head goes with it, and is back in a third of a second */
    this.jolt = this.jolt > 0.02 ? this.jolt * Math.exp(-dt * 8) : 0;
    const jar = this.jolt * (this.steady ? 0.3 : 1);
    this.e.set(L.pitch + flip + sy * 1.4 - L.dive * (this.steady ? 0.012 : 0.034) + jar * 0.045 * Math.sin(this.jolt * 9), yaw + L.into - Math.PI / 2, L.roll + sr + jar * 0.075 * Math.sin(this.jolt * 14));
    this.quat.setFromEuler(this.e);
    /* THE ARMS COME IN FROM BESIDE THE EYE, wherever the lean has put it:
     * shoulders kept to the bike went through the lens in a corner */
    const eyed = this.bikes.bikes[this.k].springs.eyed || (this.bikes.bikes[this.k].springs.eyed = [[0, 0, 0], [0, 0, 0]]);
    this.fm.copy(bike.matrix).invert();
    /* and further down and behind them when the bike is thrown, or the high arm
     * lay across a third of the picture with its open end in it */
    for (let i = 0; i < 2; i += 1) {
      this.v3.set(i ? -SHOULDERS[0] : SHOULDERS[0], SHOULDERS[1] - 0.1 * flung, SHOULDERS[2] + 0.22 * flung).applyQuaternion(this.quat);
      this.v3.x += this.cam[0];
      this.v3.y += this.cam[1];
      this.v3.z += this.cam[2];
      this.v3.applyMatrix4(this.fm).toArray(eyed[i]);
    }
    /* a look point too, for whatever in the shell reads one */
    this.cam[3] = this.cam[0] + p.hx * 8;
    this.cam[4] = this.cam[1] + Math.sin(L.pitch + flip) * 8;
    this.cam[5] = this.cam[2] + p.hz * 8;
    const fast = Math.max(0, Math.min(1, (m.v - 5) / 12));
    this.kick = (this.kick || 0) + ((m.push > 0 ? 4 : 0) - (this.kick || 0)) * near(5);
    this.fov = FOV_HELMET + FOV_FAST * fast + this.kick;
    this.bikes.inside(true, Math.max(flung, over * 0.6), flung);
  }

  /* THE RIDER AT THE GATE, beside the page before the ride: from in front and
   * to one side, drifting across as a camera on a crane does. */
  stand(dtMs) {
    this.sheetMs += dtMs;
    this.model.pose(this.pose, 0);
    this.place(this.model.distance);
    const p = this.pose;
    const cam = this.cam;
    const t = this.sheetMs / 1000;
    const in1 = 1 - Math.exp(-t * 2.2);
    /* further back where the page leaves little room beside it */
    const back = this.beside > 0.55 ? 1.45 : 1;
    if (!this.stood || this.stood.back !== back || this.stood.s !== this.model.s) {
      this.stood = this.standAt(p, back);
    }
    const a = this.stood.a + 0.2 * Math.sin(t * 0.33);
    const far = (3.7 + 0.5 * (1 - in1)) * back;
    const ds = far * Math.cos(a);
    const sd = far * Math.sin(a) * this.stood.side;
    cam[0] = p.x + p.hx * ds + p.hz * sd;
    cam[2] = p.z + p.hz * ds - p.hx * sd;
    cam[1] = Math.max(p.y + 0.95, this.dh.ground.floor(cam[0], cam[2]) + 0.6);
    cam[3] = p.x;
    cam[4] = p.y + 0.9;
    cam[5] = p.z;
    this.useQuat = false;
    this.bikes.inside(false);
    this.fov = 38;
    if (this.sound) {
      this.sound.frame(dtMs, this.heard(false, dtMs), dtMs === 0);
    }
    this.paint();
  }

  /* Where that camera stands: the gate of a hill is a hut with posts to it, and
   * from the usual place one of them stood across half the picture and the
   * rider. So the usual place, or the first with a clear view of them all the
   * way across its drift. */
  standAt(p, back) {
    const s = this.model.s;
    let best = { a: 0.52, side: 1, back, s };
    let least = Infinity;
    if (!this.env.clear) {
      return best;
    }
    const from = this.eyeAt;
    const to = this.lensAt;
    for (const [a, side] of STANDS) {
      let hid = 0;
      for (const sway of [-0.2, -0.1, 0, 0.1, 0.2]) {
        const c = Math.cos(a + sway);
        const n = Math.sin(a + sway) * side;
        const fx = p.hx * c + p.hz * n;
        const fz = p.hz * c - p.hx * n;
        from[0] = p.x + fx * 4.1 * back;
        from[2] = p.z + fz * 4.1 * back;
        from[1] = Math.max(p.y + 0.95, this.dh.ground.floor(from[0], from[2]) + 0.6);
        for (const [over, up] of LOOKED) {
          to[0] = p.x - fz * over;
          to[1] = p.y + up;
          to[2] = p.z + fx * over;
          /* (a gate's own legs are let through where a lens only passes them) */
          hid += this.env.clear(to, from) && (!this.env.clear.small || this.env.clear.small(to, from)) ? 0 : 1;
        }
      }
      if (hid < least) {
        least = hid;
        best = { a, side, back, s };
      }
    }
    return best;
  }

  /* Somebody else's run, from behind their bike, while this rider waits. */
  behind(g, dtMs, paused) {
    const cam = this.cam;
    this.useQuat = false;
    this.bikes.inside(false);
    this.fov = FOV_CHASE;
    const w = [g.x - g.hx * 5, g.y + 2.3, g.z - g.hz * 5];
    if (!this.camPos) {
      this.camPos = w;
    } else if (!paused) {
      const a = 1 - Math.exp((-dtMs / 1000) * 7);
      for (let k = 0; k < 3; k += 1) {
        this.camPos[k] += (w[k] - this.camPos[k]) * a;
      }
    }
    const floor = this.dh.ground.floor(this.camPos[0], this.camPos[2]) + 1;
    cam[0] = this.camPos[0];
    cam[1] = Math.max(this.camPos[1], floor);
    cam[2] = this.camPos[2];
    cam[3] = g.x + g.hx * 2.5;
    cam[4] = g.y + 0.95;
    cam[5] = g.z + g.hz * 2.5;
  }

  /* How much of the way from the rider to the lens has nothing in it, 1 all
   * of it, looked at `aside` to one side; or, with `only`, whether the last of
   * the way is clear, from that share of it on. */
  seen(aside, only) {
    if (!this.env.clear) {
      return 1;
    }
    const p = this.pose;
    const from = this.eyeAt;
    const to = this.lensAt;
    const L = this.camPos;
    const x = p.x - p.hz * aside;
    const y = p.y + 1.35;
    const z = p.z + p.hx * aside;
    const dx = L[0] - p.x;
    const dy = L[1] - y;
    const dz = L[2] - p.z;
    from[0] = x + dx * (only || 0);
    from[1] = y + dy * (only || 0);
    from[2] = z + dz * (only || 0);
    let u = 1;
    for (; u > 0.3; u -= 0.17) {
      to[0] = x + dx * (u + 0.06);
      to[1] = y + dy * (u + 0.06);
      to[2] = z + dz * (u + 0.06);
      if (this.env.clear(to, from)) {
        break;
      }
      if (only) {
        return 0;
      }
    }
    return u;
  }

  /* THE BOT QUAD: back and up, lagging as a pilot does, never under the
   * ground, closer and lower the faster it goes. */
  chase(dtMs, paused) {
    const T = this.bikes.fallen(this.k);
    if (T) {
      this.thrown(T, dtMs, paused);
      return;
    }
    const p = this.pose;
    const cam = this.cam;
    this.useQuat = false;
    this.bikes.inside(false);
    const v = this.edit ? this.editV || 0 : this.model.v;
    const fast = Math.max(0, Math.min(1, (v - 5) / 11));
    this.fov = FOV_CHASE + 14 * fast;
    /* near enough to see the bike work, and level with the hill and not with
     * the sky, so the trail past the rider is not the crown of their helmet */
    const dt = paused ? 0 : dtMs / 1000;
    const L = this.look;
    /* IN THE AIR IT IS LET GO OF A LITTLE: the bike comes up and round at the
     * lens in a whip, and from this near a head was as big as the bike */
    L.far = (L.far || 0) + ((p.air ? 1 : 0) - (L.far || 0)) * (1 - Math.exp(-dt * (p.air ? 3.2 : 2.2)));
    /* AND A BEND IS FILMED FROM ITS OUTSIDE. Straight behind them the rider's
     * own back is what there is to see of a hairpin: so the quad looks to
     * where the trail will be a moment on, goes round the rider that way and
     * up, and the way out of the corner is over their shoulder. */
    const swing = this.swing(v, p);
    L.swing = this.camPos ? (L.swing || 0) + (swing - (L.swing || 0)) * (1 - Math.exp(-dt * 3.4)) : swing;
    const tight = Math.min(1, Math.abs(L.swing) / 0.75);
    const cs = Math.cos(L.swing);
    const sn = Math.sin(L.swing);
    const bx = p.hx * cs - p.hz * sn;
    const bz = p.hz * cs + p.hx * sn;
    /* FAST IS WIDE AND NEAR AND LOW. The lens opens as the bike runs and comes
     * in by as much, so the rider is as big as they were and what stands beside
     * the trail goes by a good deal quicker. */
    const back = 2.5 + 0.85 * L.far + 0.9 * tight - 0.55 * fast * (1 - L.far) * (1 - tight);
    const fall = v > 2 && !p.air ? Math.max(-0.7, Math.min(0.45, Math.tan(p.pitch))) : (L.fall || 0);
    L.fall = (L.fall || 0) + (fall - (L.fall || 0)) * (1 - Math.exp(-dt * 3.2));
    const wx = p.x - bx * back;
    const wy = p.y + 1.72 - 0.16 * fast * (1 - tight) + 1.5 * tight - L.fall * back * 0.75;
    const wz = p.z - bz * back;
    const fresh = !this.camPos;
    if (fresh) {
      this.camPos = [wx, wy, wz];
      this.tip = 0;
    } else if (!paused) {
      /* the faster, the nearer it keeps: a lag is a distance here. Up and
       * down it is slower, so a drop is the bike going away from the lens
       * and a landing is the lens catching it up. */
      const a = 1 - Math.exp(-dt * (8 + 0.6 * v));
      this.camPos[0] += (wx - this.camPos[0]) * a;
      this.camPos[1] += (wy - this.camPos[1]) * (1 - Math.exp(-dt * (5.5 + 0.4 * v)));
      this.camPos[2] += (wz - this.camPos[2]) * a;
    }
    /* it banks a little with the bike, and a landing goes through it */
    this.tip += ((p.roll - (p.lay || 0)) * (this.steady ? 0.05 : 0.14) - this.tip) * (1 - Math.exp(-dt * 4));
    L.sagV += (-L.sag * 190 - L.sagV * 11) * dt;
    L.sag = Math.max(-0.05, Math.min(0.12, L.sag + L.sagV * dt));
    const jar = this.steady ? 0.2 : 0.6;
    const floor = this.dh.ground.floor(this.camPos[0], this.camPos[2]) + 1;
    if (this.camPos[1] < floor) {
      this.camPos[1] = floor;
    }
    /* never through a wall or a roof: where something stands between the
     * lens and the rider, the quad is in closer, and backs off slowly. A post
     * or a trunk is not a wall: there is a view past both sides of it, it is
     * gone by the next picture, and coming in for it threw the lens at the
     * rider's back in the hairpins. And it comes in as a quad does, all at
     * once only where the lens itself would be in the wall. */
    let u = this.seen(0);
    if (u < 1 && this.seen(0.45) === 1 && this.seen(-0.45) === 1) {
      u = 1;
    }
    const near = u < this.pull && !this.seen(0, 0.88);
    this.pull = near ? u : this.pull + (u - this.pull) * (1 - Math.exp(-dtMs / 1000 * (u < this.pull ? 9 : 2.5)));
    cam[0] = p.x + (this.camPos[0] - p.x) * this.pull;
    cam[1] = p.y + 1.35 + (this.camPos[1] - p.y - 1.35) * this.pull - L.sag * jar;
    cam[2] = p.z + (this.camPos[2] - p.z) * this.pull;
    /* in close behind somebody who only just made the deck, it is over the deck
     * too: it came up through the edge of it */
    cam[1] = Math.max(cam[1], this.dh.ground.floor(cam[0], cam[2]) + 0.3);
    cam[3] = p.x + bx * 2.5;
    cam[4] = p.y + 1.05 + L.fall * 1.3 - L.sag * jar * 0.5;
    cam[5] = p.z + bz * 2.5;
    /* and past them to the trail itself, which is lower than they are. The
     * lens comes round to it: a step in the trail there, or where the rider
     * lands, was four degrees in one picture. */
    const way = this.way;
    const y = Math.max(p.y - 3, Math.min(p.y + 1, this.onAt.y)) + 0.6;
    L.deep = (L.deep || 0) + ((this.deep || 0) - (L.deep || 0)) * (1 - Math.exp(-dt * 3.4));
    const k = 0.34 * tight + 0.25 * L.deep;
    for (let i = 0; i < 3; i += 1) {
      const to = (i ? (i > 1 ? this.onAt.z : y) : this.onAt.x) - cam[3 + i];
      way[i] = fresh ? to : way[i] + (to - way[i]) * (1 - Math.exp(-dt * 9));
      cam[3 + i] += way[i] * k;
    }
  }

  /* How far round from the way the bike points the way on is, rad, the way
   * from +x to +z: most of the way to where the trail is a second and a bit
   * on, and nothing for a bend too slight to hide its own way out. */
  swing(v, p) {
    const at = (this.edit ? this.editS : this.model.s) || 0;
    const q = pointAt(this.course, at + 4 + v * 0.75, this.onAt);
    q.y = this.course.surf(at + 4 + v * 0.75);
    if (p.air || v < 1) {
      return this.look.swing || 0;
    }
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    if (dx * dx + dz * dz < 9) {
      return this.look.swing || 0;
    }
    const a = Math.atan2(p.hx * dz - p.hz * dx, p.hx * dx + p.hz * dz);
    /* SOME OF A HAIRPIN AND LITTLE OF A BEND: seventeen degrees of it in an
     * open one that hides nothing had the front wheel out to the left of the
     * picture in a right hander, which is a bike steering out of the corner
     * that it leans into. And of a hairpin half as much as it was: at
     * fifty degrees round, a bike hard over to the right had its front wheel
     * at the wall on the left. The way out is in the picture without it. */
    const t = Math.max(0, Math.min(1, (Math.abs(a) - 0.3) / 0.95));
    /* A SWITCHBACK IS MORE OF A BEND THAN A HAIRPIN: at Plan du Loup the way
     * out was at the very edge of the picture. There it comes a little further
     * round, and looks along the way out as well, which turns nobody's wheel. */
    const u = Math.max(0, Math.min(1, (Math.abs(a) - 0.7) / 0.6));
    this.deep = u * u * (3 - 2 * u);
    return Math.sign(a) * (0.4 * t * t * (3 - 2 * t) + 0.2 * this.deep);
  }

  /* How far right of the middle the middle of what a page leaves is, of half
   * the screen. Measured when the page or the window is new, not every frame. */
  besides() {
    const page = this.sheet ? this.sheet.el : this.hud.panel;
    if (this.besideW !== window.innerWidth || this.besideOf !== page) {
      this.besideW = window.innerWidth;
      this.besideOf = page;
      this.beside = Math.min(0.72, Math.max(0.2, page.getBoundingClientRect().right / window.innerWidth));
    }
    return this.beside;
  }

  /* What a fall sounds and feels like after the first of it, a few a second
   * at the most. */
  thuds(bike) {
    const now = performance.now();
    if (bike.thud > 2 && now - (this.thudAt || 0) > 90) {
      this.thudAt = now;
      const hard = Math.min(1, bike.thud / 9);
      if (this.sound && (!this.edit || this.edit.rate > 0)) {
        this.sound.event('thud', hard);
      }
      if (!this.edit) {
        this.rumble(0.7 * hard, 0.5 * hard, 90);
      }
    }
    bike.thud = 0;
  }

  /*
   * A FALL IS WATCHED. Out of the helmet, or on from where the bot quad was,
   * the lens goes to a little behind and beside the rider and keeps them in
   * the middle while they and the bike go their two ways: from inside a
   * helmet that is rolling nobody sees anything, and is ill.
   */
  thrown(T, dtMs, paused) {
    const L = this.look;
    const cam = this.cam;
    const p = this.pose;
    const bike = this.bikes.bikes[this.k];
    const dt = paused ? 0 : dtMs / 1000;
    const [x, y, z] = T.middle();
    if (this.fallOf !== bike.fell) {
      this.fallOf = bike.fell;
      L.fallT = 0;
      L.fallLeft = 1;
      /* what the lens was turned to until now */
      if (!this.useQuat) {
        this.quat.setFromRotationMatrix(this.fm.lookAt(this.v3.fromArray(cam, 0), this.fv.fromArray(cam, 3), UP));
      }
      this.fallQ = (this.fallQ || new THREE.Quaternion()).copy(this.quat);
      this.camPos = [cam[0], cam[1], cam[2]];
      this.fallAt = [x, y, z];
      this.fallFov = this.fov;
      this.pull = 1;
      this.fallFrom = null;
      L.fallAsk = 0;
      /* the side with more room beside it */
      const open = (s) => (this.env.clear ? [0, 5, 10].filter((d) => this.env.clear([x + p.hx * (d - 2.6) - p.hz * 1.7 * s, y + 1.5, z + p.hz * (d - 2.6) + p.hx * 1.7 * s], [x + p.hx * d, y + 1.2, z + p.hz * d])).length : 0);
      this.fallSide = open(1) >= open(-1) ? 1 : -1;
    }
    L.fallT += dt;
    const A = this.fallAt;
    const at = 1 - Math.exp(-dt * 14);
    A[0] += (x - A[0]) * at;
    A[1] += (y - A[1]) * at;
    A[2] += (z - A[2]) * at;
    /* beside them, and not out over the tape with it across the lens: how far
     * to the left of the line they lie, and how far that leaves */
    const c = this.fallC || (this.fallC = {});
    let on = this.edit ? this.editS : this.model.s;
    pointAt(this.course, on, c);
    on += Math.max(0, (A[0] - c.x) * c.hx + (A[2] - c.z) * c.hz);
    pointAt(this.course, on, c);
    const left = (A[0] - c.x) * c.hz - (A[2] - c.z) * c.hx;
    const edge = this.model.halfAt(on, legAt(this.course, on)) - 0.35;
    const to = Math.max(-edge, Math.min(edge, left - this.fallSide * 1.5));
    /* but where they have gone on down the hill it goes after them, over the
     * tape: from the trail there was nothing to see but the brow they went
     * over, and the tape across it. As high as the heads it goes between. */
    const s = Math.max(-FALL_BESIDE, Math.min(FALL_BESIDE, left - to));
    const gone = Math.max(0, Math.abs(left - to) - FALL_BESIDE);
    const up = Math.min(1, gone) * 0.8;
    const put = [-p.hx * 2.4 - p.hz * s, 1.75 + up, -p.hz * 2.4 + p.hx * s];
    /* AND WHERE IT CAN SEE THEM: over the banner they lie against, round the
     * leg of a gate, beside the stairs they went off. Asked ten times a second,
     * and only when there is something in the way is anywhere else looked at:
     * all round them at three heights, and the one that sees the most from
     * nearest to where it would have been. */
    L.fallAsk = (L.fallAsk || 0) - dt;
    if (L.fallAsk <= 0) {
      L.fallAsk = 0.1;
      const near = (q, d) => (q.x - A[0]) ** 2 + (q.z - A[2]) ** 2 < d * d;
      const by = (this.dh.heads || []).filter((q) => near(q, 6));
      const runs = (this.dh.banners || []).filter((pts) => pts.some((q) => near(q, 25)));
      const { clear } = this.env;
      /* (what they lie against is no wall before the lens: looked at from a
       * little toward it, or a rider at the foot of a tree was hidden from
       * everywhere, and the lens went in to them and into the trunk) */
      const off = (eye, b) => b.map((q, k) => q + (eye[k] - q) * 0.2);
      const hid = (eye, b) => (clear && !clear(eye, off(eye, b)) ? FALL_HID[0] : 0)
        + (behindBanner(eye, [b[0], b[1] + 0.3, b[2]], runs) || (clear && !clear.small(eye, b)) ? FALL_HID[1] : 0)
        + (by.some((q) => inWay(eye, b, q)) ? FALL_HID[2] : 0);
      /* where they are, and where they are sliding to */
      const bad = (q) => {
        const eye = [A[0] + q[0], A[1] + q[1], A[2] + q[2]];
        eye[1] = Math.max(eye[1], this.dh.ground.floor(eye[0], eye[2]) + 1.2);
        return hid(eye, [A[0], A[1] + 0.4, A[2]]) + hid(eye, [x + (x - A[0]) * 3, y + 0.4, z + (z - A[2]) * 3]);
      };
      if (bad(put) === 0) {
        this.fallFrom = null;
      } else if (!this.fallFrom || bad(this.fallFrom) > 0) {
        let least = Infinity;
        for (let i = 0; i < 48; i += 1) {
          const [ch, sh] = FALL_ROUND[i % 16];
          const far = [3.1, 2.7, 1.9][i >> 4];
          const q = [ch * far, [1.5, 2.6, 3.4][i >> 4], sh * far];
          /* (a cut to somebody already down has no lens yet: from where it would be) */
          const c = this.camPos || [A[0] + put[0], A[1] + put[1], A[2] + put[2]];
          const cost = bad(q) + Math.sqrt((q[0] - put[0]) ** 2 + (q[1] - put[1]) ** 2 + (q[2] - put[2]) ** 2)
            + 0.6 * Math.sqrt((A[0] + q[0] - c[0]) ** 2 + (A[1] + q[1] - c[1]) ** 2 + (A[2] + q[2] - c[2]) ** 2);
          if (cost < least) {
            least = cost;
            this.fallFrom = q;
          }
        }
      }
    }
    const from = this.fallFrom || put;
    const w = [A[0] + from[0], A[1] + from[1], A[2] + from[2]];
    const a = 1 - Math.exp(-dt * 9);
    /* a cut to somebody who is already down: a film whose own shot was blind
     * comes here with no lens to ease from */
    this.camPos = this.camPos || w.slice();
    /* no quicker than an eye can follow, whichever side it has to go round to */
    const go = [0, 1, 2].map((k) => (w[k] - this.camPos[k]) * a);
    const quick = Math.sqrt(go[0] * go[0] + go[1] * go[1] + go[2] * go[2]);
    const slow = Math.min(1, ((11 + this.model.v) * dt) / Math.max(1e-6, quick));
    for (let k = 0; k < 3; k += 1) {
      this.camPos[k] += go[k] * slow;
    }
    const floor = this.dh.ground.floor(this.camPos[0], this.camPos[2]) + 1.2 + Math.min(1, gone) * 1.2;
    /* and over them, not through them, on its way round */
    const off = (this.camPos[0] - A[0]) ** 2 + (this.camPos[2] - A[2]) ** 2;
    this.camPos[1] = Math.max(this.camPos[1], floor, off < 2.9 ? A[1] + Math.sqrt(2.9 - off) : -Infinity);
    let u = 1;
    if (this.env.clear && L.fallT > 0.2) {
      const them = [A[0], A[1] + 0.4, A[2]];
      const out = them.map((q, k) => q + (this.camPos[k] - q) * 0.2);
      for (; u > 0.3; u -= 0.17) {
        if (this.env.clear(them.map((q, k) => q + (this.camPos[k] - q) * (u + 0.06)), out)) {
          break;
        }
      }
    }
    this.pull = u < this.pull ? u : this.pull + (u - this.pull) * (1 - Math.exp(-dt * 2.5));
    for (let k = 0; k < 3; k += 1) {
      const q = A[k] + (k === 1 ? 0.4 : 0);
      cam[k] = q + (this.camPos[k] - q) * this.pull;
    }
    /* IN A FILM IT DOES NOT GO THROUGH A TREE to get there: on its way round it
     * was in the trunk of a pine for eight pictures, and in a wall of logs they
     * had come to rest against. A film can cut, so it is there at once, and
     * stands there and turns with them for the rest of that fall. */
    let cut = false;
    const { clear } = this.env;
    if (this.edit && clear && clear.nose) {
      const held = this.fallHeld;
      const t = this.edit.t;
      if (held && t >= held.t && t - held.t < 120) {
        held.t = t;
        for (let k = 0; k < 3; k += 1) {
          this.camPos[k] = held.at[k];
          cam[k] = held.at[k];
        }
        this.pull = 1;
      } else if (u < 0.5 || !clear.nose(cam, [cam[0], cam[1] + 0.02, cam[2]])) {
        w[1] = Math.max(w[1], this.dh.ground.floor(w[0], w[2]) + 1.2 + Math.min(1, gone) * 1.2);
        cut = clear.nose(w, [w[0], w[1] + 0.02, w[2]]) && clear(w, [A[0], A[1] + 0.4, A[2]].map((q, k) => q + (w[k] - q) * 0.2));
        if (cut) {
          this.fallHeld = { t, at: w };
          this.camPos = w.slice();
          this.pull = 1;
          for (let k = 0; k < 3; k += 1) {
            cam[k] = w[k];
          }
        }
      }
    }
    /* mostly the rider, and a little of where their bike has got to: never so
     * much of it that they are out toward the edge of the picture, which gets
     * narrower as they come to rest */
    const b = T.bike;
    const [bx, by, bz] = [(b[12] - A[0]) * 0.22, (b[13] - A[1]) * 0.22, (b[14] - A[2]) * 0.22];
    const most = 0.2 * Math.sqrt((cam[0] - x) ** 2 + (cam[1] - y) ** 2 + (cam[2] - z) ** 2) * Math.tan((this.fov * Math.PI) / 360) * 2;
    const some = Math.min(1, most / Math.max(0.01, Math.sqrt(bx * bx + by * by + bz * bz)));
    cam[3] = A[0] + bx * some;
    cam[4] = A[1] + by * some;
    cam[5] = A[2] + bz * some;
    const e = Math.min(1, L.fallT / 0.4);
    this.quat.setFromRotationMatrix(this.fm.lookAt(this.v3.fromArray(cam, 0), this.fv.fromArray(cam, 3), UP));
    /* on from where it looked a picture ago, by the share of the way that is
     * due: from where it looked as they fell, a rider half way through a flip
     * had it look round the one way and then, in one picture, the other */
    const due = 1 - e * e * (3 - 2 * e);
    /* and no quicker round than can be watched, from however far off */
    const turned = (10 * dt) / Math.max(1e-4, this.fallQ.angleTo(this.quat));
    this.fallQ.slerp(this.quat, cut ? 1 : Math.min(1, turned, L.fallLeft > 0.001 ? 1 - due / L.fallLeft : 1));
    L.fallLeft = due;
    this.quat.copy(this.fallQ);
    this.useQuat = true;
    const dist = Math.sqrt((cam[0] - x) ** 2 + (cam[1] - y) ** 2 + (cam[2] - z) ** 2);
    const tight = Math.max(20, Math.min(FOV_FALL, (Math.atan(FALL_TALL / 2 / Math.max(1, dist)) * 360) / Math.PI));
    const rest = Math.max(0, Math.min(1, (L.fallT - 0.45) / 0.65));
    this.fov = this.fallFov + (FOV_FALL - this.fallFov) * e + (tight - FOV_FALL) * rest * rest * (3 - 2 * rest);
    /* not from inside their own head on the way out of it */
    const dx = cam[0] - x;
    const dy = cam[1] - y;
    const dz = cam[2] - z;
    this.bikes.inside(dx * dx + dy * dy + dz * dz < 1);
  }

  /* The shell's camera, after it has been put at `cam`. */
  aim(camera) {
    if (this.useQuat) {
      camera.quaternion.copy(this.quat);
    } else if (this.tip && this.camMode === 'chase' && !this.edit) {
      camera.rotateZ(this.tip);
    }
    if (this.hud && (this.sheet || (this.edit && !this.paged && !this.hud.panel.hidden)) && camera.aspect > 1.2) {
      /* the results are on the left: the rider goes in the right of the
       * frame while they are up */
      camera.rotateY(Math.atan(Math.tan((this.fov * Math.PI) / 360) * camera.aspect * this.besides()));
    } else if (this.screen && !this.paged && this.edit && this.edit.shot >= 0 && !this.useQuat) {
      /* THE FILM'S LENS BESIDE THE TRACK leaves room in front of the rider, as
       * whoever holds one does: across the picture they are on the side they
       * come from, and in its middle coming at it or going away. Always in the
       * middle is what a machine that points a camera looks like. */
      const { cam, pose: p } = this;
      const fx = cam[3] - cam[0];
      const fz = cam[5] - cam[2];
      const over = (p.hz * fx - p.hx * fz) / Math.max(0.5, Math.sqrt(fx * fx + fz * fz));
      camera.rotateY(-Math.atan(Math.tan((this.fov * Math.PI) / 360) * camera.aspect * 0.3 * over));
    }
    if (Math.abs(camera.fov - this.fov) > 0.02) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }

  /* ---------------------------------------------------------------- */
  /* The finish and the edit                                           */
  /* ---------------------------------------------------------------- */

  finish() {
    const ms = Math.round(this.clockMs);
    if (this.lesson && !(this.env.room && this.env.room())) {
      this.lesson.ran();
      this.lesson = this.lesson.over ? null : this.lesson;
      writePrefs(this.prefs);
    }
    this.state = 'out';
    this.outMs = 1900;
    const was = this.best;
    const pb = !was || ms < was.ms;
    if (pb) {
      this.best = { ms, splits: this.splits.map(Math.round), crashes: this.crashes, secs: this.best ? this.best.secs : null };
      writeBest(this.course.id, this.mode, this.best);
      /* raced from the next run: this one still has the last best beside it */
      const tape = tapeOfTake(this.take, this.course, ms);
      keepGhost(this.course.id, this.mode, ms, tape);
      this.next = ghostOn(tape, this.course);
    }
    const most = readStyle(this.course.id);
    const styled = most > 0 && this.model.style > most;
    if (this.model.style > most) {
      writeStyle(this.course.id, this.model.style);
    }
    if (this.prefs.taught < TAUGHT) {
      this.prefs.taught += 1;
      writePrefs(this.prefs);
    }
    const possible = this.sections();
    const medals = medalsOf(this.course.id, this.mode, ms);
    this.result = {
      possible,
      find: mostToFind(this.splits, this.versus, this.marks),
      ms, pb, was: was ? was.ms : 0, crashes: this.crashes, style: this.model.style, styled, tight: this.model.tight, stunts: this.model.stunts, corners: this.course.legs.filter((l) => l.turn).length, mode: this.mode, splits: this.splits.slice(), top: this.take.reduce((a, q) => Math.max(a, q.v), 0),
    };
    /* a medal not had before is the news, and then a best */
    const won = medals > medalsOf(this.course.id, this.mode, was ? was.ms : 0);
    const D = this.day;
    if (D) {
      D.place = placeAt(D.F.down, this.marks.length, ms);
      this.aimMs = -1;
      this.result.day = { F: D.F, n: 0, kept: null };
    }
    const seat = Boolean(D && D.place === 1);
    this.result.glad = won || pb || seat;
    this.say(D ? (seat ? 'In the hot seat!' : trf('Place {0} of {1}', D.place, D.F.down.length + 1)) : (won ? trf('{0}!', tr(MEDALS[medals - 1])) : (pb && was ? 'New best!' : 'Finish!')), 1700);
    this.gain = `${fmt(ms, 2)}${was ? `  ${delta(ms - was.ms)}` : ''}`;
    if (this.sound) {
      if (won) {
        this.sound.event('medal', medals);
      }
      this.sound.cheer(true, 0.6);
    }
    mini({
      game: 'bike', kind: 'run', track: this.course.id, mode: this.mode, ms, pb, medals, crashes: this.crashes, style: this.model.style, stunts: this.model.stunts,
    });
    if (this.env.onFinish) {
      this.env.onFinish(this.result);
    }
  }

  /*
   * THE BEST OF EACH STRETCH, between one split and the next, over every run
   * there has been: kept with the best time. Added up they are the run this
   * rider could have had, ms, or 0 while that is no more than the best.
   */
  sections() {
    const b = this.best;
    const ends = [...this.splits.map(Math.round), Math.round(this.clockMs)];
    const own = ends.map((t, i) => t - (i ? ends[i - 1] : 0));
    const was = Array.isArray(b.secs) && b.secs.length === own.length ? b.secs : own;
    b.secs = own.map((t, i) => Math.min(t, was[i] > 0 ? was[i] : t));
    writeBest(this.course.id, this.mode, b);
    const all = b.secs.reduce((a, t) => a + t, 0);
    return all < b.ms - 50 ? all : 0;
  }

  /* The three medals and their times, the ones `ms` has won filled in. */
  medalRow(mode, ms) {
    const row = sheetNode('div', 'ride-medals');
    const won = medalsOf(this.course.id, mode, ms);
    medalTimes(this.course.id, mode).forEach((t, i) => {
      const b = sheetNode('span', `is-m${i}${i < won ? ' is-won' : ''}`);
      b.append(sheetNode('i'), sheetNode('b', '', MEDALS[i]), fmt(t, 1));
      row.append(b);
    });
    return row;
  }

  showPanel() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const r = this.result;
    const P = H.panel;
    this.pedalUp = false;
    this.pressMs = 0;
    P.replaceChildren();
    P.append(sheetNode('span', 'gs-tag', `${this.course.name}, ${tr(r.day ? 'Race day' : MODE_NAMES[r.mode])}`));
    const big = sheetNode('h2', 'gs-title is-big', fmt(r.ms));
    if (r.day) {
      big.append(sheetNode('span', 'gs-badge'));
    } else if (r.pb) {
      big.append(sheetNode('span', 'gs-badge', r.was ? trf('New best, {0}', delta(r.ms - r.was)) : 'First time down'));
    }
    P.append(big);
    if (this.edit && this.edit.by.size) {
      const names = [...this.edit.by];
      P.append(sheetNode('p', 'gs-line is-by', trf('Filmed by {0}', names.length > 2 ? trf('{0} and {1} more', names.slice(0, 2).map(tr).join(', '), names.length - 2) : both(names))));
    }
    const facts = sheetNode('div', 'gs-facts');
    const cell = (k, v) => {
      const c = sheetNode('div');
      c.append(sheetNode('b', '', v), tr(k));
      facts.append(c);
    };
    cell('Top speed', `${Math.round(r.top * 3.6)} km/h`);
    cell(r.styled ? 'Style points, your most' : 'Style points', many(r.style));
    cell('Crashes', String(r.crashes));
    if ((!r.pb || r.day) && r.was) {
      cell('To your best', delta(r.ms - r.was));
    }
    if (r.possible) {
      cell('Your best stretches added up', fmt(r.possible));
    }
    P.append(facts, this.medalRow(r.mode, r.ms), sheetNode('p', 'gs-line', coach(this.course.id, r)));
    const { find } = r;
    /* a two minute track is split at twenty places, which is right on the way
     * down and a wall of numbers afterwards: SPLIT_LINES of them, evenly */
    const list = el('div', r.day ? 'ride-p-splits is-race' : 'ride-p-splits');
    const n = this.marks.length;
    const rows = Math.min(n, SPLIT_LINES);
    for (let j = 1; !r.day && j <= rows; j += 1) {
      let i = Math.round((j * n) / rows) - 1;
      /* and the stretch with the most to find is one of them */
      const here = find && find.i > Math.round(((j - 1) * n) / rows) - 1 && find.i <= i;
      i = here ? find.i : i;
      if (r.splits[i] !== undefined) {
        /* (how much there is to find is said over the list: beside the name as
         * well, it cut the name short) */
        const line = el('div', here ? 'is-find' : '');
        line.append(el('span', '', this.marks[i].name), el('b', '', fmt(r.splits[i])));
        list.append(line);
      }
    }
    const slot = el('div', 'ride-p-board', '');
    const acts = resultActs(P, {
      go: r.day ? ['Race again', () => this.raceDay()] : ['Ride again', () => this.restart()], setUp: () => this.setUp(), film: () => this.watch(), pedal: true,
      extra: this.canChangeTrack() ? ['Change track', () => this.changeTrack()] : null,
      quad: this.env.onFilm ? ['Film it', () => this.filmIt()] : null,
    });
    if (this.edit && this.env.canvas) {
      const b = sheetNode('button', 'ride-page', 'Manga page');
      b.type = 'button';
      b.addEventListener('click', () => this.page(() => {
        if (this.edit && !H.panel.hidden) {
          acts.open();
        }
      }));
      const more = acts.foot.querySelector('.gs-more');
      more.insertBefore(b, more.lastChild);
    }
    const lists = el('div', 'ride-done-list');
    lists.append(list, slot);
    P.append(lists, acts.foot);
    P.hidden = false;
    acts.open();
    /* the next medal's rider is ridden now, over the film: at the gate it
     * would be a held frame */
    const next = nextMedal(this.course.id, this.mode, this.best ? this.best.ms : 0);
    if (next) {
      setTimeout(() => paceOf(this.course, this.mode, medalsOf(this.course.id, this.mode, this.best ? this.best.ms : 0), this.marks), 600);
    }
    if (this.env.board) {
      this.env.board({
        host: slot, splits: list, course: this.course.id, mode: r.mode, best: this.best, run: r.ms, fmt, ...(r.day ? { own: 'Race day' } : {}),
      });
    }
    if (r.day) {
      this.dayGoes(r, big.lastChild, P.querySelector('.gs-line:not(.is-by)'), list);
    }
  }

  /*
   * THE LAST TWO DOWN, on the results: a rider at a time, the gap to whoever is
   * in the hot seat at split after split, and then where that leaves everybody.
   * Nothing waits for it: every button is there from the first, and coming back
   * to the page from the film goes on from where it was.
   */
  dayGoes(r, badge, line, list) {
    const D = r.day;
    line.classList.add('is-day');
    const here = () => this.result === r && !this.gone && line.isConnected && !this.hud.panel.hidden;
    const table = () => {
      const all = tableOf(D.F, r.ms, D.n);
      const own = all.find((q) => q.you).place;
      const over = D.n === D.F.coming.length;
      badge.textContent = over && own === 1 ? tr('You win!') : (own === 1 ? tr('In the hot seat') : trf('Place {0}', own));
      list.replaceChildren(...rowsOf(all, SPLIT_LINES).map((q) => {
        const row = el('div', q.you ? 'is-find' : '');
        const name = el('span', '', q.you ? 'You' : '');
        if (!q.you) {
          name.textContent = q.name;
        }
        name.prepend(`${q.place}. `);
        row.append(name, el('b', '', fmt(q.ms)));
        return row;
      }));
      return { own, all };
    };
    const end = () => {
      const { own, all } = table();
      if (!D.kept) {
        D.kept = keepDay(this.course.id, r.mode, own);
        if (this.sound && own <= 3) {
          this.sound.event('medal', 4 - own);
          this.sound.cheer(true, own === 1 ? 1 : 0.6);
        }
        /* and the film behind it goes back to the line for a winner: the arm
         * up, the paper and the crowd */
        const e = this.edit;
        if (own === 1) {
          this.numbered();
        }
        if (own <= 3 && this.stepUp(all)) {
          /* and on the steps first, whoever is on them */
        } else if (own === 1 && e && e.glory && !this.screen && !this.paged) {
          e.t = e.glory.t0;
          e.i = 0;
          e.shot = -1;
          this.camPos = null;
          this.look.ready = false;
        }
      }
      line.textContent = own === 1
        ? trf('You win race day, {0} s clear of {1}. Number 1 is yours.', ((all[1].ms - r.ms) / 1000).toFixed(2), all[1].name)
        : trf('{0} wins race day. You were {1} s behind.', all[0].name, ((r.ms - all[0].ms) / 1000).toFixed(2));
    };
    const next = () => {
      if (!here()) {
        return;
      }
      const q = D.F.coming[D.n];
      if (!q) {
        end();
        return;
      }
      /* against whoever sits there now, who may be the player */
      const best = tableOf(D.F, r.ms, D.n)[0];
      const seat = best.you ? { ms: r.ms, splits: r.splits } : [...D.F.down, ...D.F.coming].find((o) => o.name === best.name);
      line.replaceChildren(trf('Still to come: {0}', q.name));
      const n = q.splits.length;
      const told = Math.min(DAY_SPLITS, n);
      const tell = (k) => {
        if (!here()) {
          return;
        }
        if (k > told) {
          this.callIn(q.name, q.ms < seat.ms, () => {
            if (!here()) {
              return;
            }
            D.n += 1;
            table();
            line.append(' ', el('i', q.ms < seat.ms ? 'is-under' : 'is-over', delta(q.ms - seat.ms)));
            if (this.sound) {
              this.sound.event('split', q.ms < seat.ms ? 0 : 1);
              this.sound.cheer(q.ms < seat.ms, 0.6);
            }
            setTimeout(next, DAY_FIRST + CALL_ON);
          });
          return;
        }
        const i = Math.round((k * n) / (told + 1));
        const gap = q.splits[i] - seat.splits[i];
        if (k === 1) {
          line.replaceChildren(trf('{0} on the track:', q.name));
        }
        line.append(' ', el('i', gap < 0 ? 'is-under' : 'is-over', delta(gap)));
        setTimeout(() => tell(k + 1), DAY_NEXT);
      };
      setTimeout(() => tell(1), DAY_FIRST);
    };
    table();
    next();
  }

  /*
   * THE EDIT: the run just ridden, played back from the bot quad's
   * cameras, cut between a chase, a low side angle at each feature and a
   * wide from above, as a filmer would cut it. Pedalling ends it.
   */
  startEdit() {
    if (this.take.length < 10) {
      return;
    }
    this.bikes.ghostHide();
    this.edit = { t: 0, end: this.take[this.take.length - 1].t, i: 0, shot: -1, rate: 1, view: 0 };
    this.footage();
    this.big();
    this.plan();
    /* beside the results it begins with the end of it */
    if (this.edit.glory) {
      this.edit.t = this.edit.glory.t0;
    }
    this.camPos = null;
    this.held = true;
  }

  /*
   * THE FILM, on its own screen (src/ui/filmscreen.js): the same run from
   * the top, with the strip, and two ways to see it: as it was cut, or from
   * the helmet it was ridden in.
   */
  watch() {
    if (!this.edit || this.screen || typeof document === 'undefined') {
      return;
    }
    const H = this.hud;
    const e = this.edit;
    H.panel.hidden = true;
    this.callEnd();
    e.t = 0;
    e.i = 0;
    e.shot = -1;
    e.view = 0;
    e.rate = 1;
    this.camPos = null;
    this.look.ready = false;
    const cuts = this.cutsOf();
    const by = [...e.by];
    this.screen = new FilmScreen(this.env.root || H.box.parentNode, {
      kicker: tr('Your run'),
      title: this.course.name,
      line: by.length ? trf('Filmed by {0}', both(by)) : `${tr(MODE_NAMES[this.result.mode])}, ${fmt(this.result.ms)}`,
      ms: e.end,
      cuts,
      views: [tr('The edit'), tr('Helmet cam')],
      canvas: this.env.canvas,
      audio: this.env.audio,
      file: `webFPV ${this.course.name} ${fmt(this.result.ms).replace(':', '.')}`,
    }, {
      seek: (t) => {
        e.t = t;
        e.i = 0;
        e.shot = -1;
        this.camPos = null;
        this.look.ready = false;
      },
      play: (on) => {
        e.rate = on ? 1 : 0;
      },
      view: (i) => {
        e.view = i;
        e.shot = -1;
        this.camPos = null;
        this.look.ready = false;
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
    /* the key that closed it is not a pedal */
    this.held = true;
    if (this.edit) {
      this.edit.rate = 1;
      this.edit.view = 0;
      this.edit.shot = -1;
      this.camPos = null;
      this.showPanel();
    }
  }

  /*
   * WHICH JUMPS ARE THE BIG ONES: the longest in the air, and one with a turn
   * over, a whip or a hand off in it before one that only went far. q.big is
   * the stretch a moment of one is in, { s0, s1, t0, t1 }, all of it held by
   * one lens beside it where there is a place for one: no cut comes in the
   * middle of it. A jump that ended in a fall is not one.
   */
  big() {
    const T = this.take;
    const all = [];
    for (let i = 0; i < T.length; i += 1) {
      T[i].big = null;
    }
    for (let i = 0; i < T.length; i += 1) {
      if (T[i].air > 0 && !T[i].down) {
        let j = i;
        let show = 0;
        while (j + 1 < T.length && T[j + 1].air > 0 && !T[j + 1].down) {
          j += 1;
          show = Math.max(show, Math.abs(T[j].flip) / 6, Math.abs(T[j].whip), Math.abs(T[j].stunt));
        }
        const ms = T[j].t - T[i].t;
        const fell = T.slice(j, j + 20).some((q) => q.down > 0);
        if (ms >= BIG_MS && !fell && T[j].s - T[i].s > 3) {
          all.push({ i, j, worth: ms * (1 + show), s0: T[i].s - 5, s1: T[j].s + 3, t0: T[i].t, t1: T[j].t });
        }
        i = j;
      }
    }
    all.sort((a, b) => b.worth - a.worth);
    const kept = [];
    for (const q of all) {
      if (kept.length < BIG_MOST && kept.every((k) => Math.abs(k.t0 - q.t0) > BIG_APART_MS)) {
        kept.push(q);
        for (let k = q.i; k >= 0 && T[k].s >= q.s0 && T[k].t > q.t0 - 900; k -= 1) {
          T[k].big = q;
        }
        for (let k = q.i; k < T.length && T[k].s <= q.s1 && T[k].t < q.t1 + 500; k += 1) {
          T[k].big = q;
        }
      }
    }
    this.edit.big = kept;
    /* AND THE END OF IT, over the line, from in front of them with the arch
     * and the stands behind: slowly, and slower */
    const over = T.findIndex((q) => q.s >= this.course.finishS);
    const last = T[T.length - 1];
    if (over > 0 && last.t - T[over].t > 300) {
      const glory = { s0: T[over].s, s1: last.s, t0: T[over].t, t1: last.t, glory: true };
      for (let k = over; k < T.length; k += 1) {
        T[k].big = glory;
      }
      this.edit.glory = glory;
    }
  }

  /* Where the lens for that stands: ahead of where they stop, a little to one
   * side, with nothing between, or null. */
  gloryShot(q) {
    const C = this.course;
    const see = [0.1, 0.5, 1].map((u) => this.over(q.s0 + (q.s1 - q.s0) * u));
    const banners = this.dh.banners || [];
    for (const on of [5.5, 4, 2.6]) {
      for (const side of [1.7, -1.7, 2.8, -2.8]) {
        for (const up of [1.15, 1.9]) {
          const at = pointAt(C, Math.min(C.length, q.s1), {});
          const x = at.x + at.hx * on + at.hz * side;
          const z = at.z + at.hz * on - at.hx * side;
          const c = [x, this.dh.ground.floor(x, z) + up, z];
          if (see.every((t) => (!this.env.clear || this.env.clear(c, t, true)) && !behindBanner(c, t, banners))) {
            return c;
          }
        }
      }
    }
    return null;
  }

  /* How fast the film runs at t: 1, but for the middle of a big one. */
  pace(t) {
    const g = this.edit.glory;
    if (g && t > g.t0) {
      return Math.max(0.14, Math.min(1 - (0.58 * (t - g.t0)) / 160, 0.42, 0.14 + (0.28 * (g.t1 - t)) / 300));
    }
    for (const q of this.edit.big) {
      if (t > q.t0 && t < q.t1) {
        const a = Math.min(1, Math.max(0, (t - q.t0 - 60) / 170));
        const b = Math.min(1, Math.max(0, (q.t1 - 50 - t) / 170));
        const u = Math.min(a, b);
        return 1 - (1 - BIG_PACE) * u * u * (3 - 2 * u);
      }
    }
    return 1;
  }

  /*
   * THE BOT QUAD'S OWN SHOTS, one to every moment no friend was filming: the
   * drop in from in front, a hover beside each feature, and between those
   * the angles in SHOTS by turns, none of them held long enough to be dull.
   * q.shot is which, and q.set the number of the set up, so a change of it
   * is a cut.
   */
  plan() {
    const T = this.take;
    let set = 0;
    let turn = 0;
    let from = 0;
    let was = '';
    let left = 0;
    for (let i = 0; i < T.length; i += 1) {
      const q = T[i];
      const z = q.cut < 0 ? q.big || this.sideAt(q.s) : null;
      const what = q.cut >= 0 ? `f${q.cut}` : (z ? `z${z.s0}` : (q.s < OPEN_S ? 'open' : 'run'));
      if (what !== was) {
        set += 1;
        was = what;
        from = q.t;
        if (what === 'run') {
          /* how long this stretch is, cut into even shots near SHOT_MS */
          let j = i;
          while (j < T.length && T[j].cut < 0 && !T[j].big && !this.sideAt(T[j].s)) {
            j += 1;
          }
          const ms = T[j - 1].t - q.t;
          left = ms / Math.max(1, Math.round(ms / SHOT_MS));
          turn += 1;
        }
      } else if (what === 'run' && q.t - from >= left) {
        set += 1;
        from = q.t;
        turn += 1;
      }
      q.set = set;
      q.shot = what === 'run' ? SHOTS[turn % SHOTS.length] : (what === 'open' ? 'open' : '');
    }
  }

  /* The moments the film changes camera, for the strip. */
  cutsOf() {
    const T = this.take;
    return T.filter((q, i) => i > 0 && q.set !== T[i - 1].set).map((q) => q.t);
  }

  /*
   * One of the bot quad's moving shots, for this frame. LEAD flies ahead of
   * the rider and looks back at them; LOW is a hand off the ground behind
   * the wheel; HIGH is over the course with the hill below it. All of them
   * are on the course's own line, where nothing stands.
   */
  shoot(kind, s, dtMs) {
    if (kind === 'chase') {
      this.chase(dtMs, false);
      return;
    }
    const p = this.pose;
    const cam = this.cam;
    const S = kind === 'open' ? { ds: OPEN_S - s + 3.4, up: 1.15, fov: 42, look: 1 } : RIGS[kind];
    const C = this.course;
    const at = Math.max(1, Math.min(C.length - 1, s + S.ds));
    const g = pointAt(C, at, this.rigAt || (this.rigAt = {}));
    const half = legAt(C, at).half * 0.55;
    const side = kind === 'open' ? half : Math.max(-half, Math.min(half, this.rigD || 0));
    const x = g.x + g.hz * side;
    const z = g.z - g.hx * side;
    const y = Math.max(C.rideH(at), this.dh.ground.floor(x, z)) + S.up;
    const near = 1 - Math.exp(-dtMs / 1000 * 7);
    if (!this.camPos) {
      this.camPos = [x, y, z];
    } else {
      this.camPos[0] += (x - this.camPos[0]) * near;
      this.camPos[1] += (y - this.camPos[1]) * near;
      this.camPos[2] += (z - this.camPos[2]) * near;
      /* easing up to the top of a step it is not yet over is through the step */
      this.camPos[1] = Math.max(this.camPos[1], this.dh.ground.floor(this.camPos[0], this.camPos[2]) + 0.3);
    }
    this.useQuat = false;
    this.bikes.inside(false);
    this.fov = S.fov;
    const from = [p.x, p.y + 1, p.z];
    const c = this.camPos;
    /* and what is thin is let through, unless the lens itself goes through it */
    const nose = [c[0] + (p.x - c[0]) * 0.12, c[1] + (p.y + 1 - c[1]) * 0.12, c[2] + (p.z - c[2]) * 0.12];
    if (this.env.clear && (!this.env.clear(c, from, true) || (this.env.clear.nose && !this.env.clear.nose(c, nose)))) {
      /* something came between: the chase, which looks after itself */
      if (this.blind !== this.edit.shot) {
        this.camPos = null;
      }
      this.blind = this.edit.shot;
    }
    if (this.blind === this.edit.shot) {
      this.chase(dtMs, false);
      return;
    }
    cam[0] = this.camPos[0];
    cam[1] = this.camPos[1];
    cam[2] = this.camPos[2];
    cam[3] = p.x;
    cam[4] = p.y + S.look;
    cam[5] = p.z;
  }

  zoneAt(s) {
    return this.course.zones.find((z) => s > z.s0 - 6 && s < z.s1 + 3);
  }

  /* The stretch a lens beside the trail has the rider for, from s0 to s1, or
   * null where a moving shot has them. A feature on a real hill is a hundred
   * metres of it, and one lens in the middle had a rider a finger high for
   * most of that: so it is cut into stretches a lens can hold, and every
   * other one is ridden with. */
  sideAt(s) {
    const z = this.zoneAt(s);
    if (!z) {
      return null;
    }
    const from = z.s0 - 6;
    const long = z.s1 + 3 - from;
    const n = Math.max(1, Math.round(long / SIDE_LONG));
    const k = Math.min(n - 1, Math.floor(((s - from) / long) * n));
    return k % 2 ? null : { s0: from + (long * k) / n, s1: from + (long * (k + 1)) / n };
  }

  /*
   * THE FRIENDS' FOOTAGE, sorted into shots: each run of the take where one
   * filmer had the rider in frame with nothing between, long enough to be a
   * shot and cut before it is a dull one. q.cut is the shot a moment is in,
   * or -1 for the bot quad's own cameras. After each long shot the edit goes
   * back to those for a moment, so a run filmed end to end still cuts.
   */
  footage() {
    const T = this.take;
    const seen = (q) => {
      if (!q.f || !this.env.clear) {
        return Boolean(q.f);
      }
      const p = pointAt(this.course, q.s, {});
      return this.env.clear([q.f.x, q.f.y, q.f.z], [p.x + p.hz * q.d, q.y + 1, p.z - p.hx * q.d]);
    };
    let shot = 0;
    this.edit.by = new Set();
    for (const q of T) {
      q.cut = -1;
    }
    for (let i = 0; i < T.length;) {
      if (!seen(T[i])) {
        i += 1;
        continue;
      }
      const first = T[i];
      let j = i + 1;
      /* the ray is asked every third moment, a tenth of a second */
      while (j < T.length && T[j].f && T[j].f.id === first.f.id && T[j].t - first.t < SHOT_MAX_MS && (j % 3 || seen(T[j]))) {
        j += 1;
      }
      if (T[j - 1].t - first.t >= SHOT_MIN_MS) {
        for (let k = i; k < j; k += 1) {
          T[k].cut = shot;
        }
        shot += 1;
        this.edit.by.add(first.f.name);
        if (j < T.length && T[j].t - first.t >= SHOT_MAX_MS) {
          const rest = T[j].t + 2200;
          while (j < T.length && T[j].t < rest) {
            j += 1;
          }
        }
      }
      i = j;
    }
  }

  playEdit(dtMs) {
    if (this.paged) {
      /* its page is over everything: the film stands but for its pictures */
      if (this.snap) {
        this.snapped();
      }
      return;
    }
    this.playCut(dtMs);
  }

  /*
   * YOUR RUN AS A PAGE OF MANGA, off its results: three moments of it, taken
   * one a frame by lenses of their own (./ridepage.js), and drawn into a page
   * to keep (../ui/runpage.js).
   */
  page(back) {
    if (this.paged || this.screen || !this.edit) {
      return;
    }
    this.callEnd();
    this.paged = true;
    const over = () => {
      this.paged = null;
      this.snap = null;
      if (this.edit) {
        Object.assign(this.edit, { t: 0, i: 0, shot: -1 });
        this.camPos = null;
      }
      if (!this.gone) {
        back();
      }
    };
    Promise.all([import('../ui/runpage.js'), import('./ridepage.js'), import('../ui/lettering.js')]).then(([m, P, L]) => {
      if (this.paged !== true || !this.edit) {
        return;
      }
      const r = this.result;
      const { got, deg, ms } = P.momentsOf(this.take);
      const won = medalsOf(this.course.id, r.mode, r.ms);
      const fell = got.some((g) => g.kind === 'fall');
      this.lensOf = P.lensOf;
      this.placeOf = P.placeOf;
      this.paged = m.openPage(this.env.root || this.hud.box.parentNode, {
        take: (k) => (got[k] ? new Promise((done) => {
          this.snap = { k, ...got[k], done };
        }) : Promise.resolve(null)),
        words: {
          place: tr(this.course.name),
          big: fmt(r.ms),
          badge: '',
          line: [tr(MODE_NAMES[r.mode]), won ? tr(MEDALS[won - 1]) : '', this.styled(r.style, 1)].filter(Boolean).join(' \u00b7 '),
          call: deg >= 20 ? `${deg}\u00b0` : (ms > 300 ? `${(ms / 1000).toFixed(1)} s` : ''),
          said: fell ? tr('Still counts.') : (r.pb ? tr('Again. Faster.') : ''),
          sound: L.SFX.gap,
        },
        file: `webfpv-${this.course.id}-${fmt(r.ms).replace(/[:.]/g, '-')}`,
        back: over,
      });
    }).catch((e) => {
      console.warn('ride: the page did not load', e);
      over();
    });
  }

  /* One of its pictures: the run played up to that moment, so that the
   * springs, the body and a fall are where they were, a lens for it, and the
   * frame that is drawn next. */
  snapped() {
    const { snap, sound } = this;
    this.snap = null;
    const e = this.edit;
    const to = this.take[snap.i].t;
    Object.assign(e, { t: Math.max(0, to - 1100), i: 0, rate: 1, view: 0, shot: -1 });
    this.sound = null;
    /* at its own speed all the way: let run slowly, it never quite gets there */
    e.even = true;
    while (e.t < to) {
      this.playCut(Math.min(33, to - e.t));
    }
    e.even = false;
    this.sound = sound;
    const p = this.pose;
    const near = (q, r) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < r * r;
    const by = (this.dh.heads || []).filter((q) => near(q, 12));
    const banners = (this.dh.banners || []).filter((pts) => pts.some((q) => near(q, 40)));
    const sees = (eye, at) => (!this.env.clear || this.env.clear(eye, at, true)) && !by.some((q) => inWay(eye, at, q)) && !behindBanner(eye, at, banners);
    const { canvas } = this.env;
    const [eye, at, fov] = this.lensOf(snap.kind, snap.k, p, (x, z) => this.dh.ground.floor(x, z), sees, canvas.width / canvas.height);
    [this.cam[0], this.cam[1], this.cam[2]] = eye;
    [this.cam[3], this.cam[4], this.cam[5]] = at;
    this.useQuat = false;
    this.fov = fov;
    this.bikes.inside(false);
    /* it is drawn when this frame's work is done, and still there after it */
    queueMicrotask(() => {
      const c = document.createElement('canvas');
      const h = canvas.height;
      const w = Math.min(canvas.width, Math.round(h * 2));
      const u = Math.min(1, 1300 / w);
      c.width = Math.round(w * u);
      c.height = Math.round(h * u);
      c.getContext('2d').drawImage(canvas, (canvas.width - w) / 2, 0, w, h, 0, 0, c.width, c.height);
      /* their head, for what they say to come from */
      c.marks = [this.placeOf(eye, at, fov, [p.x, p.y + (snap.kind === 'fall' ? 0.5 : 1.45), p.z], w / h)];
      snap.done(c);
    });
  }

  playCut(dtMs) {
    const e = this.edit;
    this.flashMs -= dtMs;
    if ((this.calling && this.playCall(dtMs)) || (this.steps && this.playSteps(dtMs))) {
      return;
    }
    /* the helmet's own is as it was ridden, and so is what a picture is taken of */
    const pace = e.view === 1 || e.even ? 1 : this.pace(e.t);
    this.dh.time.pace = pace;
    dtMs *= e.rate * pace;
    e.t = this.screen ? Math.min(e.end, e.t + dtMs) : e.t + dtMs;
    const T = this.take;
    while (e.i + 1 < T.length && T[e.i + 1].t <= e.t) {
      e.i += 1;
    }
    const a = T[e.i];
    const b = T[Math.min(T.length - 1, e.i + 1)];
    const u = b.t > a.t ? Math.min(1, Math.max(0, (e.t - a.t) / (b.t - a.t))) : 0;
    const mix = (k) => a[k] + (b[k] - a[k]) * u;
    /* a crash puts the rider back up the hill: never slide between */
    const jump = Math.abs(b.s - a.s) > 3;
    const s = jump ? a.s : mix('s');
    const p = pointAt(this.course, s, this.pose);
    const d = jump ? a.d : mix('d');
    p.x += p.hz * d;
    p.z -= p.hx * d;
    p.y = jump ? a.y : mix('y');
    p.pitch = mix('pitch');
    p.roll = mix('roll');
    p.yaw = mix('yaw');
    p.whip = mix('whip');
    p.lay = mix('lay');
    p.steer = mix('steer');
    p.air = a.air;
    p.tuck = mix('tuck');
    p.stunt = a.stunt * b.stunt < 0 ? 0 : mix('stunt');
    p.cheer = mix('cheer');
    p.slap = a.slap * b.slap < 0 ? 0 : mix('slap');
    this.bikes.grubby(mix('mud'));
    p.s = s;
    p.d = d;
    p.v = mix('v');
    p.down = a.down > 0 ? Math.max(0.01, a.down - (e.t - a.t)) : 0;
    p.fell = a.fell;
    p.load = p.tuck;
    p.brake = mix('brake');
    p.pedal = a.pedal;
    /* landed, a whole turn is none: never unwound backwards */
    p.flip = Math.abs(b.flip - a.flip) > 2 ? a.flip : mix('flip');
    if (Math.abs(s - this.editS) > 3) {
      /* put back up the hill: the film cuts there, the lens does not fly */
      this.camPos = null;
      this.pull = 1;
    }
    this.editS = s;
    this.editV = mix('v');
    this.editAir = a.air > 0;
    this.place(mix('dist'));
    /* the shot: a feature gets the lens beside it, the rest the moving ones */
    const zone = a.big || this.sideAt(s);
    const cam = this.cam;
    const head = e.view === 1;
    const credit = a.cut >= 0 && !head ? trf('Filmed by {0}', tr(a.f.name)) : '';
    if (this.hud && this.hud.last.credit !== credit) {
      this.hud.last.credit = credit;
      this.hud.credit.textContent = credit;
    }
    if (head) {
      const G = this.seen || (this.seen = {});
      G.air = !a.on;
      G.bend = mix('bend');
      G.bar = mix('bar');
      G.v = this.editV;
      G.braking = 0;
      G.s = s;
      G.d = d;
      G.distance = mix('dist');
      if (jump) {
        this.look.ready = false;
      }
      this.helmet(dtMs, false, G);
    } else if (a.cut >= 0) {
      const g = a.f;
      const h = b.cut === a.cut && !jump ? b.f : g;
      e.shot = -2;
      this.camPos = null;
      this.fq.fromArray(g.q).slerp(this.fl.fromArray(h.q), h === g ? 0 : u);
      const uu = h === g ? 0 : u;
      this.through(g.x + (h.x - g.x) * uu, g.y + (h.y - g.y) * uu, g.z + (h.z - g.z) * uu, this.fq, g.bot, p.x, p.y + 0.9, p.z);
    } else if (zone && this.sideLens(zone)) {
      this.useQuat = false;
      this.bikes.inside(false);
      /* a long lens on somebody far off, as at any race: they are as tall in
       * the picture wherever they are on the stretch, near enough */
      const far = Math.sqrt((e.fixed[0] - p.x) ** 2 + (e.fixed[1] - p.y - 0.9) ** 2 + (e.fixed[2] - p.z) ** 2);
      this.fov = Math.max(12, Math.min(46, (2 * Math.atan(3.1 / Math.max(1, far)) * 180) / Math.PI));
      cam[0] = e.fixed[0];
      cam[1] = e.fixed[1];
      cam[2] = e.fixed[2];
      cam[3] = p.x;
      cam[4] = p.y + 0.9;
      cam[5] = p.z;
    } else {
      if (e.shot !== `s${a.set}`) {
        e.shot = `s${a.set}`;
        this.camPos = null;
        this.pull = 1;
        this.rigD = d;
      }
      this.rigD += (d - this.rigD) * (1 - Math.exp(-dtMs / 1000 * 2));
      this.shoot(a.shot || 'chase', s, dtMs);
    }
    if (this.screen) {
      this.screen.frame(e.t, credit || tr(head ? 'Helmet cam' : 'Filmed by the bot quad'));
      /* a pad's B or Close is heard inside frame, and takes the screen */
      if (this.screen && e.t >= e.end && e.rate > 0) {
        this.screen.over();
      }
    } else if (e.t >= e.end + 1400) {
      e.t = 0;
      e.i = 0;
      this.camPos = null;
    }
    this.paint();
  }

  /* The lens for a stretch, set when the film comes to it. False where there
   * is none worth having. */
  sideLens(zone) {
    const e = this.edit;
    if (e.side !== zone.s0) {
      e.side = zone.s0;
      e.fixed = (zone.glory && this.gloryShot(zone)) || this.sideShot(zone);
    }
    if (e.fixed && e.shot !== zone.s0) {
      e.shot = zone.s0;
      this.camPos = null;
      this.pull = 1;
    }
    return Boolean(e.fixed);
  }

  /*
   * A hover beside a stretch: of the places either side of it, near and far
   * and low and high, the first with a clear view of all of it past the
   * shell's own solids and over the heads of whoever stands there. Failing
   * that, the one that loses the least, and none if that is more than a
   * little: set down behind a tree, or among a finish's crowd, it filmed bark
   * and the backs of people's hair.
   */
  sideShot(zone) {
    const long = zone.s1 - zone.s0;
    const mid = zone.s0 + long / 2;
    const at = pointAt(this.course, mid, {});
    const half = legAt(this.course, mid).half;
    const y = this.course.rideH(mid);
    const see = [0.5, 0.06, 0.94, 0.28, 0.72].map((u) => this.over(zone.s0 + long * u));
    const by = (this.dh.heads || []).filter((q) => (q.x - at.x) ** 2 + (q.z - at.z) ** 2 < 900);
    const banners = (this.dh.banners || []).filter((pts) => pts.some((q) => (q.x - at.x) ** 2 + (q.z - at.z) ** 2 < 2500));
    let pick = null;
    let least = 1.5;
    for (const up of [1.6, 3.4, 6, 9]) {
      for (const side of (Math.floor(zone.s0) % 2 ? [1, -1] : [-1, 1])) {
        for (const off of [half + 5, half + 2.2, half + 0.4]) {
          const x = at.x + at.hz * off * side;
          const z = at.z - at.hx * off * side;
          const c = [x, Math.max(this.dh.ground.floor(x, z) + 1.4, y + up), z];
          /* only just over a banner is its grey back across half the picture */
          let lost = behindBanner(c, [see[0][0], see[0][1] - 1, see[0][2]], banners) ? 0.6 : 0;
          for (let k = 0; k < see.length && lost < least; k += 1) {
            if (this.env.clear && !this.env.clear(c, see[k], true)) {
              /* the middle of it is what the shot is of */
              lost += k ? 1 : 2;
            } else if (by.some((q) => inWay(c, see[k], q))) {
              lost += 0.4;
            } else if (behindBanner(c, see[k], banners)) {
              lost += 0.5;
            }
          }
          if (lost < least) {
            least = lost;
            pick = c;
          }
          if (!lost) {
            return c;
          }
        }
      }
    }
    return pick;
  }

  over(s) {
    const p = pointAt(this.course, s, {});
    return [p.x, this.course.rideH(s) + 1, p.z];
  }

  /* The style so far, made again only when it changes. */
  styled(pts, flow) {
    if (this.styleAt !== pts || this.styleBy !== flow) {
      this.styleAt = pts;
      this.styleBy = flow;
      this.styleSays = `${trf('Style {0}', many(pts))}${flow > 1 ? `, x${flow}` : ''}`;
    }
    return this.styleSays;
  }

  /* Under the clock: this rider's best, and the medal after it. Worked out
   * when one of them changes and not every frame. */
  aims() {
    const ms = this.best ? this.best.ms : 0;
    if (this.aimMs !== ms || this.aimMode !== this.mode) {
      this.aimMs = ms;
      this.aimMode = this.mode;
      const next = nextMedal(this.course.id, this.mode, ms);
      const D = this.day;
      if (D) {
        this.aim1 = `${trf('Hot seat {0}', fmt(D.lead.ms, 1))}\n${D.place ? trf('Place {0} of {1}', D.place, D.F.down.length + 1) : D.lead.name}`;
        return this.aim1;
      }
      const mine = ms ? trf('Best {0}', fmt(ms)) : tr(MODE_NAMES[this.mode]);
      this.aim1 = `${mine}\n${next ? `${tr(next.name)} ${fmt(next.ms, 1)}` : tr('Gold')}`;
    }
    return this.aim1;
  }

  paint() {
    const H = this.hud;
    if (!H) {
      return;
    }
    const m = this.model;
    const put = (k, node, text) => {
      if (H.last[k] !== text) {
        H.last[k] = text;
        /* the words are written over in the text that is there: textContent
         * takes a node out and puts one in, and the page then works out the
         * whole HUD's styles again, for the clock, every frame */
        const was = node.firstChild;
        if (text && was && was.nodeType === 3 && !was.nextSibling) {
          was.data = text;
        } else {
          node.textContent = text;
        }
      }
    };
    const replay = Boolean(this.edit);
    if (H.last.replay !== replay) {
      H.last.replay = replay;
      H.box.classList.toggle('is-edit', replay);
    }
    /* over the line the time is said large, and on a phone the clock under it goes */
    const line = this.state === 'out' || this.state === 'done';
    if (H.last.line !== line) {
      H.last.line = line;
      H.box.classList.toggle('is-line', line);
    }
    /* the how to is the gate's: it goes with the first turn of the cranks,
     * and the speed, which it would lie over, comes with it */
    const wait = this.state === 'wait';
    if (H.last.wait !== wait) {
      H.last.wait = wait;
      H.box.classList.toggle('is-wait', wait);
      /* a first run has the lesson and not this */
      H.tip.hidden = !wait || Boolean(this.lesson && !(this.env.room && this.env.room()));
    }
    const v = replay ? this.editV || 0 : m.v;
    put('time', H.time, fmt(replay ? Math.min(this.edit.t, this.result.ms) : (this.state === 'wait' ? 0 : this.clockMs), 2));
    put('best', H.best, this.aims());
    put('speed', H.speed, String(Math.round(v * 3.6)));
    put('style', H.style, m.style > 0 ? this.styled(m.style, m.flow) : '');
    const at = Math.round(1000 * Math.min(1, (replay ? this.editS || 0 : m.s) / this.course.finishS)) / 10;
    if (H.last.at !== at) {
      H.last.at = at;
      H.dot.style.top = `${at}%`;
      /* the strip names what is next and nothing else */
      const s = replay ? this.editS || 0 : m.s;
      const next = this.marks.findIndex((k) => k.s > s);
      if (H.last.next !== next) {
        H.last.next = next;
        this.stops.forEach((n, i) => n.classList.toggle('is-next', i === next));
      }
    }
    const rush = this.camMode === 'helmet' && !replay ? Math.round(20 * Math.max(0, Math.min(1, (m.v - 9) / 9 + (m.push > 0 ? 0.45 : 0)))) / 20 : 0;
    /* THE SPEED'S LINES ARE PAINTED ONCE AT THE GATE, too thin to be seen: what
     * a browser needs for a ring of them it makes the first time it draws one,
     * and the first time was at nine metres a second */
    const drawn = wait && !replay && this.camMode === 'helmet' ? 0.015 : rush;
    const pushed = !replay && m.push > 0.05;
    if (H.last.pushed !== pushed) {
      H.last.pushed = pushed;
      H.speed.parentNode.classList.toggle('is-push', pushed);
    }
    if (H.last.rush !== drawn) {
      H.last.rush = drawn;
      H.rush.style.opacity = String(drawn * (this.steady ? 0.35 : 0.8));
    }
    const show = this.flashMs > 0 ? this.flash : '';
    if (H.last.flash !== show) {
      H.last.flash = show;
      H.flash.textContent = show;
      H.flash.classList.toggle('is-on', Boolean(show));
      H.flash.classList.toggle('is-small', Boolean(this.small));
      H.flash.classList.toggle('is-aside', Boolean(this.aside));
      H.flash.classList.toggle('is-long', !this.small && wide(show) > 22);
      /* what it was worth, under the word that was called for it */
      if (show && this.gain) {
        H.flash.append(el('small', '', this.gain));
      }
      this.gain = '';
    }
  }

  dispose() {
    this.gone = true;
    this.hands.dispose();
    if (this.paged && this.paged.close) {
      this.paged.close();
    }
    this.paged = null;
    if (this.screen) {
      this.screen.dispose();
      this.screen = null;
    }
    if (this.sheet) {
      this.sheet.close();
      this.sheet = null;
    }
    closePadRow();
    this.dh.time.pace = 1;
    this.dh.night.bang = null;
    this.dh.self.on = false;
    if (!this.filming) {
      this.setLight(true);
    }
    this.stepsEnd();
    this.bikes.callOver();
    this.bikes.solo(-1);
    this.bikes.wear('27');
    this.bikes.grubby();
    this.bikes.ghostHide();
    this.bikes.hide(this.k);
    if (this.sound) {
      this.sound.dispose();
    }
    if (this.hud) {
      this.hud.box.remove();
    }
  }
}
