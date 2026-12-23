/*
 * specs-drift.js: the drift cars, as numbers for ./carmodel.js. Every one is
 * SI: metres, kilograms, seconds, newtons, radians; the torque curve is
 * [rpm, N m].
 *
 * A DRIFT CAR IS SET UP WRONG ON PURPOSE. The front has more tyre than the
 * back and turns three times as far as a road car's, because it is steered
 * with the front pointed down the road while the back goes sideways; the
 * differential is welded or near it, so both back wheels light up as one;
 * and there is twice the torque the back tyres hold in the gear a corner is
 * taken in, so the right foot is a second steering wheel.
 *
 * The sizes are the drawn cars' (src/art/cars.js MODEL), so a wheel is
 * where it is seen to be.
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

const BASE = {
  length: 4.45, width: 1.8,
  mass: 1240, inertia: 1900, inertiaP: 1650, inertiaR: 460,
  wheelbase: 2.615, frontShare: 0.53, trackF: 1.56, trackR: 1.54, cg: 0.46,
  tyreR: 0.315, wheelI: 1.15,
  /* the tyres: what they hold of what presses on them, where along each way
   * that is, and how gently they let go past it */
  gripF: 1.32, gripR: 1.16, peakF: 0.135, peakR: 0.09, peakX: 0.11,
  floor: 0.8, fade: 7, sensitivity: 0.12, rolling: 0.014, stopX: 0.88,
  /* The back pair is much the stiffer for what it carries, as a wide tyre
   * with no steering in it is: Stanford's drift car was measured at 28 a
   * radian behind and 11 in front. It is what makes a car that will slide
   * for as long as it is asked to answer the wheel at once and run straight
   * by itself the rest of the time. It was the other way about here, and the
   * car took most of a second to turn and would not hold a line at 110.
   *   relax          how far a tyre rolls before it holds sideways
   *   rcF, rcR       how high each axle leans about
   *   anti...        the weight that goes through the arms and not the springs
   *   hub, tyre      each wheel's own weight on its own rubber
   *   damp...        a damper that gives to a kerb and not to the body */
  relax: 0.38, rcF: 0.05, rcR: 0.1, antiSquat: 0.3, antiDive: 0.15, antiLift: 0.2,
  hubF: 38, hubR: 42, tyreK: 240000, tyreC: 1500, dampKnee: 0.15, dampFast: 0.5,
  springF: 62000, springR: 46000, dampF: 4700, dampR: 3900, barF: 21000, barR: 7000, travel: 0.085,
  lock: 1.05, ackermann: 0.05, steerRate: 9, caster: 0.92, steerDamp: 0.42, steerSlow: 0.52, steerFast: 0.3, steerMost: 0.72,
  /* what a real wheel feels: the rim's turn from straight to full lock, a
   * turn and a quarter as a drift car's quick rack has it; the caster's arm,
   * long, for a wheel that finds the slide by itself; the tyre's own; the
   * scrub; and what the pump leaves for the hands. See feel(). */
  rim: 7.85, trail: 0.034, tyreTrail: 0.045, scrub: 0.03, boostRack: 0.25,
  brake: 7600, bias: 0.76, handbrake: 5200,
  idle: 950, launch: 5200, redline: 7800, engineI: 0.17, friction: 24, pumping: 95,
  clutch: 1150, shiftTime: 0.13,
  diff: { preload: 700, lock: 1.4 },
  gears: [2.92, 1.98, 1.44, 1.12, 0.9], reverse: 2.9, final: 3.9,
  cda: 0.78, downF: 0.35, downR: 0.55,
};

export const DRIFT_CARS = {
  /* Six cylinders in line and one big turbo: nothing, then all of it. */
  r32: {
    ...BASE, id: 'r32', name: 'Six', voice: 'six',
    torque: [[900, 230], [2500, 330], [3600, 480], [4500, 575], [5800, 580], [6800, 520], [7800, 430], [8400, 250]],
    boost: { from: 2200, full: 4300, rise: 4.2, share: 0.42 },
  },
  /* Shorter, lighter at the back and quicker to swap sides. */
  e82: {
    ...BASE, id: 'e82', name: 'Coupe', voice: 'four',
    mass: 1190, inertia: 1720, wheelbase: 2.66, frontShare: 0.52, trackF: 1.55, trackR: 1.55, cg: 0.45,
    torque: [[900, 300], [2000, 460], [3000, 530], [5000, 530], [6200, 490], [7300, 410], [8000, 240]],
    redline: 7300,
    boost: { from: 1500, full: 3000, rise: 7, share: 0.3 },
  },
  /* A big eight with nothing to wait for, and the weight of it: slow to turn
   * in, slow to come back, and it pulls in any gear at all. */
  v8: {
    ...BASE, id: 'v8', name: 'Eight', voice: 'eight',
    length: 4.55, width: 1.86,
    mass: 1350, inertia: 2120, inertiaP: 1900, inertiaR: 530,
    wheelbase: 2.74, frontShare: 0.54, trackF: 1.6, trackR: 1.61, cg: 0.48,
    gripR: 1.18, springF: 66000, springR: 50000, dampF: 5100, dampR: 4300,
    torque: [[800, 430], [1800, 560], [3200, 660], [4600, 690], [5600, 650], [6500, 540], [7000, 300]],
    idle: 820, launch: 4200, redline: 6600, engineI: 0.23, final: 3.5, brake: 8200,
    /* what a bot leaves in hand for the weight of it */
    poise: 0.96,
  },
};
