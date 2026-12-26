/*
 * moves.js: how somebody on a big wave board moves: which way every part of
 * them wants to be, from what the wave, the board and the hands on it are
 * doing, and how each of them gets there in its own time.
 *
 * A TURN GOES DOWN A SURFER FROM THE TOP. The eyes go to where they mean to be
 * next, the shoulders open after them, the arm in front goes with the shoulders
 * and the one behind is brought round by them, the hips come round under that,
 * the knees push, and the board is last. So there is no such thing here as how
 * far into a turn somebody is: the head and the shoulders go by what is asked
 * of the board, which is before it has done any of it, the hips by what is
 * between that and how far over it has got, and the legs by the board. It is
 * all for the eye: the board answers the hands exactly as it did
 * (../../game/surfmodel.js), and the body is only seen to have meant it.
 *
 * AND THEY SURF WITH THEIR LEGS: right down into a drop, folded up by what comes
 * through the board at the foot of it, long again up the wall, folded at the
 * very top so that the board can come round under them.
 *
 * Every part is on a spring with its own time, and arms are let go past where
 * they were going and come back, as arms do. Off the board nothing is a pose at
 * all: each hand and foot is a weight on the end of a slack limb, and the water
 * has them.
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
  ARCH, BACK, bonesOf, CHEST, CROWN, ELBOW, FOOT, frames, HAIR, HAND, HEEL, HIP, HIPS, KNEE, LOOK, POINT, row, SHUT, solve, TOES, TURN, UP, WIDE,
} from './body.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const soft = (v, a, b) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ---------------------------------------------------------------- */
/* The poses, each a whole person at the height of one thing         */
/* ---------------------------------------------------------------- */

/* On the wall and going along it: knees soft, hips back over the feet, chest
 * to the wave, the front hand on the line and the back one out over the tail. */
const TRIM = row({
  hip: [-0.1, 0.61, -0.13],
  chest: [0.1, 0.95, 0.06],
  hips: 30,
  turn: 44,
  up: [0.3, 1, 0.18],
  hand: [[0.62, 0.88, 0.4], [-0.52, 1.02, 0.12]],
  point: [[0.9, 0.12, 0.35], [-0.85, 0.35, 0.2]],
  elbow: [[0.05, -1, 0.1], [-0.2, -1, -0.5]],
  look: [1, 0.02, 0.4],
  heel: [0, 4],
});

const P = {
  /* DOWN THE DROP: sat right down over both feet, the chest over the front
   * knee, the arms wide for a wing */
  drop: row({
    hip: [-0.14, 0.46, -0.18],
    chest: [0.13, 0.74, 0.02],
    hips: 40,
    turn: 60,
    up: [0.52, 0.84, 0.08],
    arch: 0.06,
    knee: [[0.7, 0.35, 0.7], [-0.45, 0.25, 0.9]],
    hand: [[0.62, 0.92, -0.04], [-0.42, 1.14, 0.16]],
    point: [[0.85, 0.4, -0.2], [-0.7, 0.6, 0.3]],
    back: [[0, 1, 0], [0.3, 0.8, 0.2]],
    shut: [0.08, 0.1],
    elbow: [[0.1, -1, -0.3], [-0.4, -0.7, 0.3]],
    look: [1, -0.16, 0.22],
    heel: [0, 10],
  }),
  /* INTO THE BOTTOM TURN: folded right up, the front shoulder pulled across at
   * the wave and the chest shut over the knees, the back hand on the water it
   * all goes round, and the eyes up at the lip already */
  coil: row({
    hip: [-0.13, 0.43, 0.0],
    chest: [-0.01, 0.69, 0.3],
    hips: 20,
    turn: 6,
    up: [0.24, 0.66, 0.66],
    arch: 0.06,
    knee: [[0.65, 0.3, 0.8], [-0.35, 0.15, 1]],
    hand: [[0.44, 0.74, 0.72], [-0.44, 0.33, 0.67]],
    point: [[0.55, 0.45, 0.7], [-0.75, -0.35, 0.5]],
    back: [[-0.4, 0.8, -0.2], [-0.1, 0.9, -0.3]],
    shut: [0.05, 0],
    elbow: [[0.5, -1, 0.1], [-0.7, 0.1, -0.4]],
    look: [0.72, 0.45, 0.62],
    crown: [0, 0.85, 0.4],
    heel: [0, 14],
  }),
  /* AND UP OUT OF IT: the legs push, the chest opens to the sky and the front
   * arm is thrown at the place on the lip they are going for */
  reach: row({
    hip: [-0.04, 0.77, -0.04],
    chest: [0.06, 1.15, 0.1],
    hips: 32,
    turn: 30,
    up: [0.05, 1, 0.26],
    arch: 0.0,
    knee: [[0.75, 0.2, 0.7], [-0.2, 0.1, 1]],
    hand: [[0.42, 1.52, 0.42], [-0.5, 0.92, 0.38]],
    point: [[0.5, 0.85, 0.35], [-0.8, -0.3, 0.4]],
    back: [[-0.7, 0.5, -0.3], [0, 0.9, 0.2]],
    shut: [0.03, 0.1],
    elbow: [[0.5, -0.8, 0.3], [-0.5, -0.8, -0.4]],
    look: [0.62, 0.62, 0.42],
    heel: [0, 8],
  }),
  /* OFF THE TOP: the head and the shoulders gone right round and back down the
   * way they came, the front arm flung out behind them, the back one over the
   * nose after it, and the back leg shoving the tail round last of all */
  snap: row({
    hip: [0.02, 0.55, -0.17],
    chest: [0.11, 0.9, -0.24],
    hips: 74,
    turn: 142,
    up: [0.16, 1, -0.2],
    arch: -0.01,
    knee: [[1, 0.35, 0.25], [0.35, 0.1, 0.9]],
    hand: [[-0.26, 0.96, -0.72], [0.52, 1.14, -0.24]],
    point: [[-0.65, 0.2, -0.7], [0.75, 0.2, -0.55]],
    back: [[0.1, 1, -0.1], [-0.3, 0.9, 0.4]],
    shut: [0.05, 0.05],
    elbow: [[0.1, -0.9, -0.5], [0.6, -0.7, 0.6]],
    look: [0.3, -0.32, -0.9],
    crown: [0.1, 1, -0.05],
    heel: [0, 18],
  }),
  /* THE CUTBACK, and the way down from any turn: laid back over the heels, the
   * front hand down at the water on the inside of it, the back one up and over,
   * and the eyes on the white water they are going back to */
  cut: row({
    hip: [-0.1, 0.45, -0.21],
    chest: [0.02, 0.73, -0.4],
    hips: 62,
    turn: 116,
    up: [0.14, 0.86, -0.5],
    arch: 0.03,
    knee: [[0.95, 0.35, 0.2], [0.05, 0.25, 1]],
    hand: [[0.3, 0.47, -0.9], [0.05, 1.24, -0.16]],
    point: [[0.35, -0.5, -0.8], [0.35, 0.8, -0.35]],
    back: [[0.1, 0.8, -0.5], [-0.7, 0.4, 0.3]],
    shut: [0.03, 0.05],
    elbow: [[0.7, -0.3, 0.3], [0.1, 0.2, 0.9]],
    look: [-0.05, 0.02, -1],
    crown: [0, 0.95, -0.25],
    heel: [0, 6],
  }),
  /* THE BACK FOOT ON THE TAIL, waiting for the lip: sat back off the front
   * foot, a hand dragged in the wall behind */
  stall: row({
    hip: [-0.27, 0.53, -0.1],
    chest: [-0.21, 0.91, 0.04],
    hips: 24,
    turn: 40,
    up: [-0.05, 1, 0.14],
    knee: [[0.8, 0.45, 0.5], [-0.45, 0.2, 0.9]],
    hand: [[0.3, 1.02, 0.4], [-0.68, 0.6, 0.6]],
    point: [[0.85, 0.4, 0.35], [-0.6, -0.25, 0.75]],
    elbow: [[0.1, -1, -0.2], [-0.6, -0.6, -0.3]],
    look: [0.95, 0.25, 0.45],
  }),
  /* THE FRONT ONE LEANT ON, for speed: down over it, and the arms swept back */
  rush: row({
    hip: [0.02, 0.46, -0.14],
    chest: [0.28, 0.71, 0.0],
    hips: 46,
    turn: 64,
    up: [0.62, 0.78, 0.05],
    arch: 0.05,
    knee: [[0.85, 0.35, 0.55], [0.05, 0.2, 1]],
    hand: [[0.56, 0.5, -0.12], [-0.34, 0.86, 0.12]],
    point: [[0.8, -0.2, -0.2], [-0.8, 0.3, 0.2]],
    elbow: [[-0.3, -0.7, -0.7], [-0.3, 0.2, 0.8]],
    look: [1, 0.02, 0.2],
    heel: [0, 16],
  }),
  /* A LANDING, taken in the knees with the arms out for it */
  land: row({
    hip: [-0.11, 0.35, -0.16],
    chest: [0.12, 0.6, 0.04],
    hips: 38,
    turn: 52,
    up: [0.5, 0.85, 0.12],
    arch: 0.08,
    knee: [[0.7, 0.35, 0.8], [-0.55, 0.3, 0.9]],
    hand: [[0.62, 0.62, -0.02], [-0.5, 0.74, 0.2]],
    point: [[0.85, 0.1, -0.3], [-0.8, 0.25, 0.4]],
    shut: [0, 0],
    elbow: [[-0.1, 0.1, -0.9], [-0.4, 0.3, 0.7]],
    look: [1, -0.25, 0.3],
    heel: [0, 12],
  }),
  /* IN THE AIR: the knees brought up under them and the arms wide */
  air: row({
    hip: [-0.05, 0.45, -0.12],
    chest: [0.08, 0.8, 0.02],
    hips: 42,
    turn: 58,
    up: [0.3, 1, 0.1],
    arch: 0.04,
    knee: [[0.8, 0.5, 0.5], [-0.35, 0.4, 0.8]],
    hand: [[0.56, 1.1, -0.14], [-0.42, 1.2, 0.14]],
    point: [[0.8, 0.45, -0.3], [-0.75, 0.55, 0.3]],
    back: [[-0.3, 0.9, 0], [0.4, 0.8, 0]],
    shut: [0, 0],
    elbow: [[0.2, -0.8, -0.4], [-0.3, -0.8, 0.4]],
    look: [0.9, -0.42, 0.3],
  }),
  /* A HAND ON THE BOARD: folded up tight round it, the back hand on the
   * rail between the feet, the front one flung at the sky */
  grab: row({
    hip: [-0.2, 0.4, -0.2],
    chest: [-0.04, 0.63, 0.1],
    hips: 24,
    turn: 40,
    up: [0.3, 0.75, 0.55],
    arch: 0.09,
    knee: [[0.8, 0.6, 0.5], [-0.75, 0.5, 0.6]],
    hand: [[0.36, 1.18, -0.1], [-0.05, 0.07, 0.27]],
    point: [[0.35, 0.95, -0.2], [0.15, -0.95, -0.25]],
    back: [[-0.8, 0.3, -0.5], [0.0, 0.25, 1]],
    shut: [0.0, 0.85],
    elbow: [[0.6, -0.3, -0.8], [-0.5, 0.2, 0.9]],
    look: [0.92, -0.18, 0.4],
  }),
  /* IN THE BARREL: as small as they go, one hand out at the way out and the
   * other trailing in the wall behind them */
  tube: row({
    hip: [-0.13, 0.4, -0.02],
    chest: [0.13, 0.65, 0.18],
    hips: 36,
    turn: 46,
    up: [0.45, 0.8, 0.4],
    arch: 0.08,
    knee: [[0.75, 0.5, 0.55], [-0.35, 0.5, 0.8]],
    hand: [[0.66, 0.75, 0.24], [-0.36, 0.52, 0.62]],
    point: [[0.95, 0.24, 0.06], [-0.85, 0.3, 0.35]],
    back: [[0, 1, 0.1], [0.2, 0.5, -0.8]],
    shut: [0.12, 0.0],
    elbow: [[0, -1, 0.1], [-0.4, -0.1, -0.9]],
    look: [1, 0.06, 0.12],
    crown: [0, 0.9, 0.35],
    heel: [0, 14],
  }),
  /* BOTH ARMS UP: at the sky, or at everybody on the boats */
  claim: row({
    hip: [-0.05, 0.8, -0.08],
    chest: [0.0, 1.2, -0.04],
    hips: 40,
    turn: 62,
    up: [-0.05, 1, -0.12],
    arch: -0.04,
    hand: [[0.36, 1.74, -0.24], [-0.32, 1.76, 0.24]],
    point: [[0.3, 1, -0.1], [-0.3, 1, 0.1]],
    back: [[-0.4, 0.2, -0.9], [-0.4, 0.2, -0.9]],
    shut: [1, 1],
    elbow: [[0.9, -0.2, -0.7], [-0.9, -0.2, 0.7]],
    look: [0.95, 0.3, 0.3],
  }),
  /* BETWEEN TURNS nobody has their arms out all the time. Going fast they are
   * as small as they go, both hands in over the front knee and the chest down
   * on it, to be out of the wind */
  tuck: row({
    hip: [-0.14, 0.42, -0.1],
    chest: [0.19, 0.67, 0.02],
    hips: 34,
    turn: 40,
    up: [0.72, 0.68, 0.08],
    arch: 0.07,
    knee: [[0.8, 0.45, 0.5], [-0.4, 0.4, 0.85]],
    hand: [[0.56, 0.5, 0.2], [0.32, 0.42, 0.3]],
    point: [[0.95, -0.15, 0.1], [0.8, -0.45, 0.25]],
    back: [[0, 0.9, 0.3], [0.2, 0.8, 0.4]],
    shut: [0.2, 0.4],
    elbow: [[0.1, -0.7, -0.7], [-0.7, -0.3, 0.7]],
    look: [1, 0.06, 0.16],
    heel: [0, 12],
  }),
  /* with the wall beside them, the back hand laid on it behind and the front
   * one low: they feel for where the wave is, and stand a little up from it */
  touch: row({
    hip: [-0.12, 0.6, -0.06],
    chest: [-0.02, 0.93, 0.13],
    hips: 34,
    turn: 62,
    up: [0.06, 1, 0.34],
    arch: 0.03,
    hand: [[0.42, 0.62, -0.14], [-0.4, 0.78, 0.66]],
    point: [[0.75, -0.6, -0.1], [-0.75, 0.1, 0.6]],
    back: [[-0.1, 0.5, -0.8], [0.2, 0.6, -0.75]],
    shut: [0.25, 0],
    elbow: [[-0.3, -0.7, -0.6], [-0.5, -0.8, 0.0]],
    look: [0.85, 0.12, 0.6],
  }),
  /* and with time and room they stand up in it, the arms let down */
  easy: row({
    hip: [-0.05, 0.76, -0.1],
    chest: [0.0, 1.15, 0.0],
    hips: 36,
    turn: 56,
    up: [0.06, 1, 0.06],
    arch: -0.01,
    hand: [[0.3, 0.74, -0.12], [-0.32, 0.72, 0.1]],
    point: [[0.45, -0.85, 0.05], [-0.4, -0.9, 0.1]],
    back: [[0.3, 0.3, -0.9], [-0.5, 0.2, 0.85]],
    shut: [0.3, 0.3],
    elbow: [[-0.2, -0.4, -0.9], [-0.3, -0.3, 0.9]],
    look: [1, 0.08, 0.3],
    heel: [0, 3],
  }),
  /* A FIST UP, out of a barrel and still going: the front arm at the sky, the
   * other left where it is for the balance, and the chest open to whoever saw */
  proud: row({
    hip: [-0.08, 0.72, -0.12],
    chest: [0.03, 1.1, -0.02],
    hips: 34,
    turn: 58,
    up: [0.08, 1, -0.02],
    arch: -0.03,
    hand: [[0.5, 1.66, -0.22], [-0.55, 0.92, 0.2]],
    point: [[0.4, 1, -0.2], [-0.85, 0.2, 0.2]],
    back: [[-0.6, 0.2, -0.75], [-0.1, 0.9, 0.2]],
    shut: [1, 0.6],
    elbow: [[0.9, -0.2, -0.5], [-0.4, -0.9, -0.3]],
    look: [0.95, 0.2, 0.12],
  }),
  /* AND SAT DOWN after it, astride the board with their legs in the water and
   * their hands on it in front of them, looking back out at what is coming */
  sit: row({
    hip: [-0.1, 0.17, 0],
    chest: [-0.06, 0.56, 0.02],
    hips: 88,
    turn: 78,
    up: [0.1, 1, 0.04],
    arch: 0.03,
    knee: [[0.7, 0.75, -0.6], [0.7, 0.75, 0.6]],
    hand: [[0.27, 0.2, -0.13], [0.24, 0.2, 0.14]],
    point: [[0.6, -0.75, 0.1], [0.6, -0.75, -0.1]],
    back: [[0.6, 0.7, 0], [0.6, 0.7, 0]],
    shut: [0.1, 0.1],
    elbow: [[-0.3, -0.5, -0.9], [-0.3, -0.5, 0.9]],
    look: [0.5, 0.04, 0.86],
    foot: [[0.24, -0.33, -0.33], [0.2, -0.33, 0.33]],
    toes: [96, 84],
    heel: [20, 20],
  }),
  /* AND SAT THERE WITH BOTH ARMS UP, at somebody who is coming down the line */
  hoot: row({
    hip: [-0.1, 0.17, 0],
    chest: [-0.09, 0.6, 0.0],
    hips: 88,
    turn: 78,
    up: [-0.06, 1, 0.04],
    arch: -0.03,
    knee: [[0.7, 0.75, -0.6], [0.7, 0.75, 0.6]],
    hand: [[0.02, 1.2, -0.34], [0.02, 1.22, 0.36]],
    point: [[0.1, 1, -0.3], [0.1, 1, 0.3]],
    back: [[-0.9, 0.1, -0.3], [-0.9, 0.1, 0.3]],
    shut: [0.9, 0.9],
    elbow: [[0.1, -0.4, -0.9], [0.1, -0.4, 0.9]],
    look: [0.5, 0.1, 0.86],
    foot: [[0.24, -0.33, -0.33], [0.2, -0.33, 0.33]],
    toes: [96, 84],
    heel: [20, 20],
  }),
  /* ON THE ROPE: sat back against it with both arms out straight */
  rope: row({
    hip: [-0.34, 0.6, -0.08],
    chest: [-0.3, 1.0, 0.0],
    hips: 58,
    turn: 84,
    up: [-0.22, 1, 0.0],
    arch: 0.02,
    knee: [[0.9, 0.5, 0.45], [0.35, 0.4, 0.9]],
    hand: [[0.2, 0.99, -0.045], [0.2, 0.99, 0.085]],
    point: [[1, 0.05, 0], [1, 0.05, 0]],
    back: [[0, 1, 0], [0, 1, 0]],
    shut: [1, 1],
    elbow: [[0, -1, -0.3], [0, -1, 0.3]],
    look: [1, 0.02, 0.06],
  }),
};
/* OFF IT, and slack: where arms and legs hang when nothing has them. */
const SLACK = row({
  hip: [0.0, 0.84, 0.0],
  chest: [0.04, 1.2, 0.0],
  hips: 88,
  turn: 92,
  up: [0.02, 1, 0.0],
  arch: -0.02,
  knee: [[1, 0.2, -0.3], [1, 0.2, 0.3]],
  hand: [[0.22, 1.12, -0.46], [0.18, 1.2, 0.48]],
  point: [[0.3, 0.1, -0.95], [0.3, 0.2, 0.9]],
  back: [[0.2, 1, 0.1], [0.2, 1, -0.1]],
  shut: [0.35, 0.3],
  elbow: [[-0.6, -0.5, -0.4], [-0.6, -0.5, 0.4]],
  look: [0.97, -0.2, 0.05],
  crown: [0.1, 1, 0],
  foot: [[-0.04, 0.1, -0.16], [-0.02, 0.06, 0.16]],
  toes: [98, 82],
  heel: [28, 32],
});
const NAMES = Object.keys(P);
const AT = Object.freeze(Object.fromEntries(NAMES.map((n, i) => [n, i])));
const LIST = NAMES.map((n) => P[n]);

/* ---------------------------------------------------------------- */
/* The parts of a body, and the time each takes                      */
/* ---------------------------------------------------------------- */

/* In the order a turn goes down them. How quick a part is, 1/s, and how much of
 * that is let go of on the way (one is none past it). */
const EYES = 0;
const SHOULDERS = 1;
const FRONT = 2;
const BEHIND = 3;
const WAIST = 4;
const LEGS = 5;
const PARTS = [
  { w: 26, z: 0.95 },
  { w: 20, z: 0.86 },
  { w: 14, z: 0.68 },
  { w: 11, z: 0.62 },
  { w: 16, z: 0.88 },
  { w: 15, z: 0.95 },
];
const PART = new Uint8Array(WIDE);
{
  const of = (part, from, n) => PART.fill(part, from, from + n);
  of(EYES, LOOK, 6);
  of(EYES, HAIR, 2);
  of(SHOULDERS, CHEST, 3);
  of(SHOULDERS, TURN, 1);
  of(SHOULDERS, UP, 3);
  of(SHOULDERS, ARCH, 1);
  for (const [i, part] of [[0, FRONT], [1, BEHIND]]) {
    of(part, HAND + 3 * i, 3);
    of(part, POINT + 3 * i, 3);
    of(part, BACK + 3 * i, 3);
    of(part, ELBOW + 3 * i, 3);
    of(part, SHUT + i, 1);
  }
  of(WAIST, HIP, 3);
  of(WAIST, HIPS, 1);
  of(LEGS, KNEE, 6);
  of(LEGS, FOOT, 9);
  of(LEGS, HEEL, 2);
}
const GRAVITY = 9.80665;
/* What goes with a body that is laid on or back, and how much of the way. */
/* what is kept out of a wall that stands up beside them, and how far, m */
const KEPT = [[HIP, 0.2], [CHEST, 0.24], [HAND, 0.02], [HAND + 3, 0.02]];
const LIES = [[HIP, 0.7], [CHEST, 1], [UP, 0.9], [HAND, 0.8], [HAND + 3, 0.8]];
/* The longest a spring is asked to go in one step, s. */
const STEP = 1 / 90;
/* How long they stand there once the wave has gone, before they sit down, s. */
const SITS = 1.1;

/* What is asked of a body, for whoever has one to fill in. Every way here is on
 * the board, with the wave on its right: over to the wave is +. */
export const asks = () => ({
  /* what is asked of the board, and what it has done of it: -1 to 1 */
  want: 0,
  lean: 0,
  /* and where its rail is being sent, which with a hand to help is not always
   * what was asked */
  sent: 0,
  /* how fast it comes round, rad/s, and how fast it goes, of a good speed */
  yaw: 0,
  fast: 1,
  /* nought as the rope goes, and one once the drop is under them */
  free: 1,
  /* going up the wave or down it, of how fast they go */
  rise: 0,
  /* how much of a wall it is, -1 to 1 */
  wall: 0,
  /* and how far over on it their board is, rad */
  bank: 0,
  /* how far the deck is out from the water beside it, m */
  out: 0,
  /* what comes through the board, m/s2: up out of it, on along it, over it */
  ext: 0,
  on: 0,
  over: 0,
  crouch: 0,
  dig: 0,
  stall: 0,
  drive: 0,
  /* the way up in the world, on the board */
  sky: [0, 1, 0],
  /* 'ride' | 'tow' | 'air' | 'down' | 'out' */
  state: 'ride',
  tube: false,
  /* how much of the room over them they have to stand up in, 0 to 1 */
  room: 1,
  grab: 0,
  claim: false,
  /* how much of a fist is up for the barrel they have just come out of */
  proud: 0,
  /* sat out here from the start, and how much they are shouting for somebody */
  sat: false,
  hoot: 0,
  /* a hand up at whoever has a lens on them, and which way they are, on the board */
  hail: 0,
  to: [1, 0, 0],
  /* somebody else than the next one, so that no two are ever the same */
  who: 0,
  /* where the figure is in the world, for limbs with nobody holding them */
  at: null,
});

const W = new Float64Array(NAMES.length * 6);
const T = new Float64Array(WIDE);

/* the spring each number is on, by the part it is of */
const PULL = Float64Array.from(PART, (p) => PARTS[p].w ** 2);
const DRAG = Float64Array.from(PART, (p) => 2 * PARTS[p].z * PARTS[p].w);

/* How much of a turn of the chest the hands are taken along in. */
const TAKEN = 0.6;

/* ARMS HANG OFF THE SHOULDERS, so the hand at `h` goes round with them: by as
 * much as the chest is turned, about the middle of it. */
function carry(v, by, h) {
  const c = Math.cos(by);
  const s = Math.sin(by);
  const x = v[h] - v[CHEST];
  const z = v[h + 2] - v[CHEST + 2];
  v[h] = v[CHEST] + x * c + z * s;
  v[h + 2] = v[CHEST + 2] + z * c - x * s;
}

export class Moves {
  constructor() {
    this.v = Float64Array.from(TRIM);
    this.d = new Float64Array(WIDE);
    this.F = frames();
    /* the ends of each limb in the world, while the water has them: two hands,
     * two feet; where, and how fast */
    this.ends = new Float64Array(24);
    this.loose = false;
    this.ready = false;
    /* the arm that is waved, 0 the front one */
    this.hand = 0;
    this.hang = 0;
    /* how long they have asked for what the board is not doing, s */
    this.vain = 0;
    /* and since the wave went on without them, s */
    this.idle = 0;
  }

  /* how far down on the board they have sat, nought to one */
  get sat() {
    return soft(this.idle, SITS, SITS + 0.9);
  }

  reset() {
    this.idle = 0;
    this.vain = 0;
    this.ready = false;
    this.loose = false;
  }

  /* On by dt s to t, by what is asked of it (`asks`). */
  step(q, dt, t) {
    const { v, d } = this;
    const down = q.state === 'down';
    if (down) {
      T.set(SLACK);
      this.water(q, dt, t);
    } else {
      this.loose = false;
      /* A body winds itself up for a turn that is coming. For one that does not
       * come it unwinds again: a stick held over against a wall that will not
       * have it is not somebody stood on it looking over their shoulder. */
      const off = Math.abs(clamp(q.want, -1, 1) - q.lean);
      this.vain = clamp(this.vain + (off > 0.35 ? dt : -3 * dt), 0, 1.2);
      this.idle = q.state === 'out' ? (q.sat ? SITS + 1 : this.idle + dt) : 0;
      this.aim(q, t);
    }
    if (!this.ready || !(dt > 0) || dt > 0.25) {
      v.set(T);
      d.fill(0);
      this.ready = true;
    } else {
      const n = Math.ceil(dt / STEP);
      const h = dt / n;
      for (let s = 0; s < n; s += 1) {
        const was = v[TURN];
        for (let i = 0; i < WIDE; i += 1) {
          const g = d[i] + (PULL[i] * (T[i] - v[i]) - DRAG[i] * d[i]) * h;
          d[i] = g;
          v[i] += g * h;
        }
        if (!down) {
          /* the shoulders take the arms round with them, and what is left of the
           * way they go in their own time: a hand that was not taken was still
           * by the back hip when the chest had gone by it, and in the ribs */
          const by = (v[TURN] - was) * TAKEN;
          carry(v, by, HAND);
          carry(v, by, HAND + 3);
        }
      }
    }
  }

  /* Where every part of somebody on their board wants to be, into T. */
  aim(q, t) {
    W.fill(0);
    const give = (pose, part, k) => {
      W[pose * 6 + part] += k;
    };
    const all = (pose, k) => {
      for (let part = 0; part < 6; part += 1) {
        give(pose, part, k);
      }
    };
    const { state } = q;
    let free = 0;
    let arms = 0;
    if (state === 'tow') {
      all(AT.rope, 1);
    } else if (state === 'air') {
      const g = q.grab ? 1 : 0;
      all(AT.grab, g);
      all(AT.air, 1 - g);
    } else if (q.claim && this.idle < SITS + 1.6) {
      all(AT.claim, 1);
    } else if (state === 'ride') {
      const barrel = q.tube ? 1 : 0;
      const wet = 1 - barrel;
      const climb = soft(q.rise, 0.02, 0.5);
      const fall = soft(-q.rise, 0.05, 0.55);
      all(AT.tube, barrel);
      /*
       * THE TURN, down the body: the eyes and the shoulders have all of what is
       * asked, the arms are carried by them, the hips are half way between
       * that and the board, and the legs are the board's.
       */
      const ask = clamp(q.sent + (q.want - q.sent) * (1 - soft(this.vain, 0.4, 1)), -1, 1);
      const has = clamp(q.lean, -1, 1);
      const much = Math.min(1, 1.6 * Math.abs(ask));
      const fast = clamp(0.35 + 0.75 * q.fast, 0, 1);
      for (let part = 0; part < 6; part += 1) {
        const ahead = AHEAD[part] * much;
        const s = clamp((has + (ask - has) * ahead) * 1.15, -1, 1) * fast * wet;
        const to = Math.max(0, s);
        const off = Math.max(0, -s);
        /* going up the wall out of it they come up out of the crouch */
        give(AT.coil, part, to * (1 - 0.85 * climb));
        give(AT.reach, part, to * 0.85 * climb);
        /* round while it is still on its way up, and laid into it after */
        const over = soft(q.rise, -0.35, 0.12);
        give(AT.snap, part, off * over * q.free);
        give(AT.cut, part, off * (1 - over) * q.free);
        give(AT.drop, part, 1 - q.free);
      }
      const turn = Math.max(Math.abs(ask), Math.abs(has)) * fast;
      free = wet * (1 - clamp(turn, 0, 1));
      /* between turns it is the wave that says: right down on the way down it,
       * and up on the way up, with the eyes on the lip */
      all(AT.drop, free * 0.95 * fall);
      const up = free * 0.55 * climb;
      all(AT.reach, up);
      give(AT.reach, EYES, up * 0.5);
      const back = free * (1 - fall) * clamp(q.stall, 0, 1);
      all(AT.stall, back * 0.9);
      all(AT.rush, free * (1 - 0.6 * fall) * (1 - clamp(q.stall, 0, 1)) * clamp(q.drive, 0, 1) * 0.75);
      /*
       * AND WHAT IS LEFT OF IT is time: a few seconds of one way to stand, and
       * then the next. Which one goes by the wave, the speed and nobody's plan:
       * folded up when it is quick, a hand on the wall where there is one, stood
       * up in it where it is easy, and the arms out only some of the time.
       */
      const idle = free * (1 - fall) * (1 - 0.7 * climb) * (1 - clamp(q.stall, 0, 1)) * q.free;
      if (idle > 0) {
        const n = q.who * 2.4;
        const a = Math.sin(t * 0.9 + n) + 0.6 * Math.sin(t * 0.53 + 2 * n + 1);
        const b = Math.sin(t * 0.71 + 1.7 * n + 2.2) + 0.5 * Math.sin(t * 1.27 + n);
        const quick = soft(a + 1.6 * (q.fast - 0.75), 0.2, 0.6);
        const near = soft(b + 1.4 * (q.wall - 0.45), 0.1, 0.5) * (1 - quick);
        all(AT.tuck, 0.95 * idle * quick);
        all(AT.touch, 0.95 * idle * near);
        all(AT.easy, 0.9 * idle * (1 - quick) * (1 - near) * soft(-a, -0.1, 0.5));
      }
      const dig = clamp(q.dig, 0, 1);
      for (let part = 0; part < 6; part += 1) {
        give(AT.land, part, 1.4 * dig * wet);
      }
      arms = 1 - 0.25 * barrel;
      /* a hand that turns is a hand that is wanted back */
      const proud = clamp(q.proud, 0, 1) * wet * (1 - clamp(1.8 * turn - 0.4, 0, 1));
      if (proud > 0) {
        give(AT.proud, FRONT, 4 * proud);
        give(AT.proud, SHOULDERS, 0.9 * proud);
        give(AT.proud, WAIST, 0.6 * proud);
        give(AT.proud, EYES, 0.3 * proud);
        arms *= 1 - 0.6 * proud;
      }
    }
    if (state === 'out' && !(q.claim && this.idle < SITS + 1.6)) {
      /* it has gone on without them: they come up out of their crouch, and
       * stand there on what is left of it getting their breath */
      const down = this.sat;
      give(AT.claim, SHOULDERS, 0.12 * (1 - down));
      give(AT.reach, WAIST, 0.35 * (1 - down));
      give(AT.reach, LEGS, 0.35 * (1 - down));
      all(AT.sit, down * (1 - q.hoot));
      all(AT.hoot, down * q.hoot);
      free = 1;
      arms = 0.8 * (1 - down);
    }
    /* what they stand in between them, and no more than one of anybody */
    for (let part = 0; part < 6; part += 1) {
      let sum = 0;
      for (let p = 0; p < LIST.length; p += 1) {
        sum += W[p * 6 + part];
      }
      if (sum > 1) {
        for (let p = 0; p < LIST.length; p += 1) {
          W[p * 6 + part] /= sum;
        }
      }
    }
    T.set(TRIM);
    for (let p = 0; p < LIST.length; p += 1) {
      const o = p * 6;
      if (W[o] + W[o + 1] + W[o + 2] + W[o + 3] + W[o + 4] + W[o + 5] <= 0.001) {
        continue;
      }
      const pose = LIST[p];
      for (let i = 0; i < WIDE; i += 1) {
        const k = W[p * 6 + PART[i]];
        if (k > 0.001) {
          T[i] += (pose[i] - TRIM[i]) * k;
        }
      }
    }
    if (state === 'tow') {
      /* the chop comes up through the knees, and the rope is held through it */
      const b = 0.02 * Math.sin(t * 6.3 + q.who) + 0.014 * Math.sin(t * 9.1 + 2 * q.who);
      T[HIP + 1] += b;
      T[HIP] += 0.012 * Math.sin(t * 2.1 + q.who);
      return;
    }

    const { d } = this;
    if (state === 'ride') {
      this.balance(q);
    }
    /*
     * THE LEGS GIVE to what comes up through the board, and push back after:
     * heavy at the foot of a turn, and long when it all falls away from them.
     * What they feel is on the board's own way up, and one g of it is standing.
     */
    const push = clamp(q.ext + 0.55 * Math.abs(q.over), -12, 26);
    /* (the rope let go of, the board drops away under them: they are not
     * squashed on to it) */
    const give2 = clamp(push * 0.0075, -0.09, 0.13) * (0.25 + 0.75 * q.free) + 0.1 * clamp(q.crouch, 0, 1) * (1 - clamp(q.dig, 0, 1));
    const deep = Math.max(0, T[HIP + 1] - 0.31);
    const sink = Math.min(give2, deep);
    T[HIP + 1] -= sink;
    T[CHEST + 1] -= sink * 1.15;
    T[HEEL + 1] += Math.max(0, sink) * 1.4;
    for (const h of [HAND, HAND + 3]) {
      T[h + 1] -= sink * 0.6;
    }
    if (arms) {
      /*
       * ARMS ARE WEIGHTS on the ends of a body, and are what it balances with:
       * they are left behind by whatever it is shoved with, and thrown up as
       * the legs push.
       */
      const on = clamp(-q.on * 0.006, -0.12, 0.12);
      const over = clamp(-q.over * 0.004, -0.12, 0.12);
      const lift = clamp(d[HIP + 1] * 0.13, -0.09, 0.13) - clamp(q.ext * 0.0035, -0.07, 0.09);
      for (const h of [HAND, HAND + 3]) {
        T[h] += on;
        T[h + 1] += lift;
        T[h + 2] += over;
      }
      T[CHEST] += on * 0.35;
      T[CHEST + 2] += over * 0.35;
      /* and with nothing asked of them they are never quite still */
      const n = q.who * 2.4;
      const a = 0.35 + 0.65 * Math.max(free, q.tube ? 0.9 : 0);
      if (q.tube) {
        /* in there the hand in the wall is the brake: it is fed in and let out
         * again, the weight goes back and on with it, and the head is kept from
         * under the roof as it comes down */
        const f = Math.sin(t * 1.35 + n) + 0.45 * Math.sin(t * 2.9 + 2 * n);
        T[HIP] -= 0.045 * f;
        T[CHEST] -= 0.03 * f;
        T[HAND + 3] -= 0.05 * f;
        T[HAND + 4] += 0.07 * f;
        T[HAND + 5] += 0.05 * Math.sin(t * 2.2 + n);
        T[HAND + 2] -= 0.05 * f;
        T[HIP + 1] += 0.035 + 0.03 * Math.sin(t * 1.9 + n);
        T[TURN] += 0.12 * f;
        T[LOOK + 1] += 0.09 * Math.sin(t * 1.35 + n + 1);
      }
      const was = T[TURN];
      const s1 = Math.sin(t * 1.9 + n);
      const s2 = Math.sin(t * 2.7 + 1.3 * n + 1);
      const s3 = Math.sin(t * 1.15 + n + 2);
      T[HAND] += 0.02 * a * s2;
      T[HAND + 1] += 0.045 * a * s1 + 0.02 * a * s2;
      T[HAND + 2] += 0.03 * a * s3;
      T[HAND + 3] += 0.025 * a * s3;
      T[HAND + 4] += 0.05 * a * -s1 + 0.03 * a * s3;
      T[HAND + 5] += 0.035 * a * s2;
      T[TURN] += 0.07 * a * s3;
      T[HIPS] -= 0.04 * a * s3;
      T[HIP] += 0.022 * a * s3;
      T[HIP + 1] += 0.018 * a * s1;
      T[CHEST] += 0.018 * a * s2;
      T[LOOK + 1] += 0.04 * a * s2;
      if (state === 'ride' && !q.tube) {
        /*
         * GOING ALONG IT IS WORK. A board is only fast while somebody makes it
         * so: down on it and long again, about once a second, with the arms
         * thrown on and drawn back over it and the shoulders going with them.
         */
        const p = t * 5.1 + n;
        const k = free * q.free * (1 - soft(Math.abs(q.lean), 0.15, 0.6));
        /* never twice the same: a stronger one now and then, and one let go by */
        const hard = 1.2 + 0.45 * Math.sin(t * 0.83 + 2 * n) + 0.25 * s3;
        const beat = hard * (Math.sin(p) + 0.22 * Math.sin(2 * p + 0.6));
        const late = hard * Math.sin(p - 0.9);
        T[HIP + 1] += 0.085 * k * beat;
        T[CHEST + 1] += 0.115 * k * beat;
        T[HIP] += 0.035 * k * late;
        T[CHEST] -= 0.04 * k * beat;
        T[TURN] += 0.24 * k * late;
        T[HIPS] += 0.1 * k * late;
        T[HAND] += 0.11 * k * late;
        T[HAND + 1] += 0.17 * k * beat;
        T[HAND + 2] -= 0.09 * k * late;
        T[HAND + 3] += 0.09 * k * late;
        T[HAND + 4] += 0.15 * k * late;
        T[HAND + 5] -= 0.11 * k * beat;
        /* the chop on the face, through the board and up as far as the knees */
        T[HIP + 1] += 0.016 * q.fast * free * Math.sin(t * 15.7 + n) * Math.sin(t * 6.1);
        /* THE LIP IS BEHIND THEM, and every few seconds they look for it: the
         * head round over the shoulder and up, and the shoulders some of it */
        const g = k * soft(Math.sin(t * 1.05 + 1.7 * n), 0.62, 0.9);
        T[LOOK] -= 1.25 * g;
        T[LOOK + 1] += 0.4 * g;
        T[LOOK + 2] += 0.9 * g;
        T[TURN] += 0.35 * g;
      }
      carry(T, T[TURN] - was, HAND);
      carry(T, T[TURN] - was, HAND + 3);
    }
    if (state === 'air') {
      /* a spin is started by the shoulders, and the board comes round to them */
      const s = clamp(q.want * 0.6 + q.yaw * 0.12, -1, 1);
      T[TURN] -= 0.75 * s;
      T[HIPS] -= 0.25 * s;
      carry(T, -0.75 * s, HAND);
      if (!q.grab) {
        carry(T, -0.75 * s, HAND + 3);
      }
    }
    if (q.hail > 0.01) {
      this.wave(q, t);
    }
    /* hair goes with the wind of it, and flies on when the head stops */
    const still = this.sat;
    T[HAIR] = (0.1 * Math.sin(t * 7.3 + q.who) + clamp(q.fast, 0, 1) * 0.08) * (1 - 0.8 * still) - 0.42 * still;
    T[HAIR + 1] = 0.12 * (1 - 0.7 * still) * Math.sin(t * 5.1 + 2 * q.who) + clamp(d[TURN] * 0.09, -0.5, 0.5);
  }

  /*
   * HELLO TO THE CAMERA: the head and the shoulders round to it, as far as the
   * hips let them, and the arm on that side up and waved, over their head, where
   * it is to be seen from.
   */
  wave(q, t) {
    const k = q.hail;
    const { sky, to } = q;
    const about = Math.atan2(to[2], to[0]);
    const turn = Math.atan2(Math.sin(about - T[HIPS]), Math.cos(about - T[HIPS]));
    const round = (T[HIPS] + clamp(turn, -1.1, 1.1) - T[TURN]) * 0.55 * k;
    T[TURN] += round;
    carry(T, round, HAND + 3 - 3 * this.hand);
    for (let i = 0; i < 3; i += 1) {
      T[LOOK + i] += (to[i] - T[LOOK + i]) * k;
    }
    /* across the way they are looking, level: what a wave is waved along */
    const a = [sky[1] * to[2] - sky[2] * to[1], sky[2] * to[0] - sky[0] * to[2], sky[0] * to[1] - sky[1] * to[0]];
    const swing = 0.34 * Math.sin(t * 10.5);
    const h = 3 * this.hand;
    const r = [0, 1, 2].map((i) => 0.95 * sky[i] + 0.3 * to[i] + swing * a[i]);
    const l = 0.6 / (Math.hypot(...r) || 1);
    for (let i = 0; i < 3; i += 1) {
      T[HAND + h + i] += (T[CHEST + i] + 0.08 * to[i] + r[i] * l - T[HAND + h + i]) * k;
      T[POINT + h + i] += (r[i] - T[POINT + h + i]) * k;
      T[BACK + h + i] += (-to[i] - T[BACK + h + i]) * k;
    }
    T[SHUT + this.hand] *= 1 - k;
  }

  /*
   * A BODY LIES ALONG WHAT IT FEELS, which is its weight and the turn together,
   * or it falls over. The board can only be put so far over on the water it is
   * on, and the rest of the way is theirs to go: at the foot of a wave they are
   * laid out along the wall with a hand on it, and running along one, with
   * nothing to feel but their weight, they are upright whatever it does.
   */
  balance(q) {
    const { sky } = q;
    const gy = GRAVITY * sky[1] + q.ext;
    const gz = GRAVITY * sky[2] + q.over;
    let to = Math.atan2(gz, Math.max(2.5, gy));
    /* the water is this far round from the top of the board, on either side */
    const room = Math.PI / 2 - Math.abs(q.bank);
    const most = Math.max(0.1, (to * q.bank > 0 ? room : 1.2) - 0.32);
    to = clamp(to, -Math.min(most, 0.5), Math.min(most, 1.05)) * (q.tube ? 0.35 : 0.85);
    /* and in a barrel there is a roof on that side: they keep out from it */
    if (q.tube) {
      to -= 0.24 * soft(q.bank, 0.5, 1.1);
      to = Math.min(to, to * q.room - 0.8 * (1 - q.room));
    }
    /* the first of it off the rope is a drop, stood square over the board */
    to *= 0.3 + 0.7 * q.free;
    const has = Math.atan2(T[CHEST + 2], T[CHEST + 1]);
    const by = clamp(to - has, -0.6 - 0.4 * (1 - q.room), 0.75);
    const about = (at, a) => {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const y = T[at + 1];
      const z = T[at + 2];
      T[at + 1] = y * c - z * s;
      T[at + 2] = z * c + y * s;
    };
    /* the hips less than what is over them on the toes, where they are over the
     * knees, and all but as much on the heels, where they sit out behind them */
    about(HIP, by * (by > 0 ? 0.6 : 0.8));
    about(CHEST, by);
    about(UP, by * 0.85);
    about(HAND, by * 0.8);
    about(HAND + 3, by * 0.8);
    /* and back over the tail on the way down, or on over the nose for speed */
    const on = clamp(Math.atan2(GRAVITY * sky[0] + q.on, Math.max(2.5, gy)), -0.7, 0.7) * (q.tube ? 0.3 : 0.62) * (0.4 + 0.6 * q.free);
    const c = Math.cos(on);
    const s = Math.sin(on);
    for (const [at, k] of LIES) {
      const x = T[at];
      const y = T[at + 1];
      T[at] = x + (x * c + y * s - x) * k;
      T[at + 1] = y + (y * c - x * s - y) * k;
    }
    /*
     * AND NOBODY IS UPSIDE DOWN IN A TURN. However hard it is they lie out no
     * further than all but level: past that it was somebody falling off, their
     * head under their own feet and hung there.
     */
    {
      const l = Math.sqrt(T[CHEST] ** 2 + T[CHEST + 1] ** 2 + T[CHEST + 2] ** 2) || 1;
      const low = 0.42 * q.room - (T[CHEST] * sky[0] + T[CHEST + 1] * sky[1] + T[CHEST + 2] * sky[2]) / l;
      const lift = 0.6 * (low + Math.sqrt(low * low + 0.012));
      if (lift > 0.02) {
        for (const [at, k] of LIES) {
          const [x, y, z] = [T[at], T[at + 1], T[at + 2]];
          const r = Math.sqrt(x * x + y * y + z * z);
          const [a, b, e] = [x + sky[0] * lift * r * k, y + sky[1] * lift * r * k, z + sky[2] * lift * r * k];
          const m = r / (Math.sqrt(a * a + b * b + e * e) || 1);
          T[at] = a * m;
          T[at + 1] = b * m;
          T[at + 2] = e * m;
        }
      }
    }
    /* the hand on the inside is on the water, wherever that is from there */
    const wet = soft(Math.abs(q.lean), 0.45, 0.9) * soft(Math.abs(q.bank), 0.25, 0.6);
    if (wet > 0 && !q.tube) {
      const toes = q.bank > 0;
      const h = toes ? HAND + 3 : HAND;
      const r = toes ? 0.86 : 0.98;
      const up = r * Math.sin(Math.abs(q.bank)) + 0.03;
      const out = r * Math.cos(q.bank) * (toes ? 1 : -1);
      const k = wet * (toes ? 1 : 0.8);
      T[h] += ((toes ? -0.42 : 0.28) - T[h]) * k;
      T[h + 1] += (up - T[h + 1]) * k;
      T[h + 2] += (out - T[h + 2]) * k;
    }
    /* and none of them is in the wall: a knee goes toward the nose and not
     * out over the toes when there is water stood up there, and what is still
     * too near to it is kept off it */
    if (q.bank > 0.6) {
      const near = soft(q.bank, 0.7, 1.35);
      for (let k = KNEE + 2; k < KNEE + 6; k += 3) {
        T[k] *= 1 - 0.8 * near;
        T[k - 2] += 0.45 * near;
      }
      T[KNEE + 3] += 0.35 * near;
      const c = Math.cos(q.bank);
      const s = Math.sin(q.bank);
      for (const [at, r] of KEPT) {
        T[at + 2] = Math.min(T[at + 2], (Math.max(0, T[at + 1]) * c + q.out - r) / s);
      }
    }
    /* and the head is held level over all of it */
    for (let k = 0; k < 3; k += 1) {
      T[CROWN + k] += (sky[k] - T[CROWN + k]) * 0.6;
    }
  }

  /*
   * NOBODY HAS THEM. Each hand and foot is a weight in the world on a limb that
   * barely pulls: when the body is thrown one way they are still going the
   * other, and they trail out behind whichever way it turns over. The water
   * itself is never still round them.
   */
  water(q, dt, t) {
    const { at } = q;
    if (!at) {
      return;
    }
    const X = this.ends;
    const { v } = this;
    const fresh = !this.loose || !(dt > 0) || dt > 0.12;
    const m = at.m;
    const out = (i, x, y, z) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12];
    const big = m[0] * m[0] + m[1] * m[1] + m[2] * m[2];
    for (let i = 0; i < 4; i += 1) {
      const foot = i > 1;
      const c = foot ? FOOT + 3 * (i - 2) : HAND + 3 * i;
      const o = i * 6;
      if (fresh) {
        /* from where they were on the board */
        for (let k = 0; k < 3; k += 1) {
          X[o + k] = out(k, v[c], v[c + 1], v[c + 2] * at.side);
          X[o + 3 + k] = at.v[k];
        }
      } else {
        const w = foot ? 7.5 : 6;
        const n = Math.ceil(dt / STEP);
        const h = dt / n;
        const stir = foot ? 9 : 14;
        const s = q.who * 1.7 + i * 2.1;
        const ex = stir * Math.sin(t * 5.3 + s);
        const ey = stir * Math.sin(t * 4.1 + 1.7 * s);
        const ez = stir * Math.sin(t * 6.1 + 2.3 * s);
        for (let j = 0; j < n; j += 1) {
          const f = (j + 1) / n - 1;
          for (let k = 0; k < 3; k += 1) {
            const to = out(k, SLACK[c], SLACK[c + 1], SLACK[c + 2] * at.side) + at.v[k] * f * dt;
            const e = k === 0 ? ex : (k === 1 ? ey : ez);
            X[o + 3 + k] += (w * w * (to - X[o + k]) + 2 * 0.32 * w * (at.v[k] - X[o + 3 + k]) + e) * h;
            X[o + k] += X[o + 3 + k] * h;
          }
        }
      }
      /* and on the body again, no further off than the limb is long */
      const x = X[o] - m[12];
      const y = X[o + 1] - m[13];
      const z = X[o + 2] - m[14];
      let bx = (m[0] * x + m[1] * y + m[2] * z) / big;
      let by = (m[4] * x + m[5] * y + m[6] * z) / big;
      let bz = ((m[8] * x + m[9] * y + m[10] * z) / big) * at.side;
      const r = foot ? HIP : CHEST;
      const most = foot ? 0.9 : 0.62;
      const dx = bx - SLACK[r];
      const dy = by - SLACK[r + 1];
      const dz = bz - SLACK[r + 2];
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (l > most) {
        bx = SLACK[r] + (dx / l) * most;
        by = SLACK[r + 1] + (dy / l) * most;
        bz = SLACK[r + 2] + (dz / l) * most;
      }
      if (foot) {
        /* a leg does not go up past its hip behind */
        by = Math.min(by, SLACK[HIP + 1] + 0.05);
      }
      T[c] = bx;
      T[c + 1] = by;
      T[c + 2] = bz;
      if (!foot) {
        /* a slack hand hangs off the end of its arm */
        const p = POINT + 3 * i;
        T[p] = dx / l;
        T[p + 1] = dy / l;
        T[p + 2] = dz / l;
      } else {
        const p = KNEE + 3 * (i - 2);
        T[p] = SLACK[p];
        T[p + 1] = SLACK[p + 1] + 0.4 * clamp(dx * 2, -1, 1);
      }
    }
    this.loose = true;
    /* the back and the neck go the way the arms are being pulled */
    const px = (T[HAND] + T[HAND + 3]) / 2 - (SLACK[HAND] + SLACK[HAND + 3]) / 2;
    const pz = (T[HAND + 2] + T[HAND + 5]) / 2 - (SLACK[HAND + 2] + SLACK[HAND + 5]) / 2;
    const fx = (T[FOOT] + T[FOOT + 3]) / 2 - (SLACK[FOOT] + SLACK[FOOT + 3]) / 2;
    const bend = clamp((px + fx) * 0.55, -0.24, 0.34);
    T[CHEST] += bend;
    T[UP] += bend * 1.6;
    T[CHEST + 2] += clamp(pz * 0.4, -0.14, 0.14);
    T[UP + 2] += clamp(pz * 0.7, -0.3, 0.3);
    T[TURN] += clamp((T[HAND] - T[HAND + 3]) * 0.6, -0.5, 0.5);
    T[LOOK] += 0.2;
    T[LOOK + 1] -= clamp(px * 0.9, -0.5, 0.6);
    T[LOOK + 2] += clamp(pz, -0.5, 0.5);
    T[HAIR] = 0.5 * Math.sin(t * 4.3 + q.who);
    T[HAIR + 1] = 0.5 * Math.sin(t * 3.1 + 2 * q.who);
  }

  /* The bones of how they are now, as the card has them. */
  bones(out, left) {
    solve(this.v, this.F);
    return bonesOf(this.F, out, left);
  }
}

/* How much of what is asked for, over what the board has done, is in each part
 * of them already. */
const AHEAD = [1, 0.95, 0.9, 0.75, 0.6, 0.1];
