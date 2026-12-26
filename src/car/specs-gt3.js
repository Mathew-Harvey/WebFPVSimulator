/*
 * specs-gt3.js: the GT3 cars, as numbers for ./carmodel.js. SI throughout,
 * the torque curve is [rpm, N m].
 *
 * WHAT MAKES A GT3 CAR is wide slicks and a wing: a grip that is a car and
 * a half of weight at walking pace and two at the end of a straight, so a
 * fast corner can be taken flat by somebody who believes it and a slow one
 * cannot; brakes that would stand it on its nose; and an engine that is not
 * the point of it. It carries a gearbox that changes in a blink, and an
 * anti lock and a traction control a driver turns up and down.
 *
 * FOUR CARS, ONE LAP TIME. The class is balanced, so each is quick in its
 * own place: where the engine sits is where the weight is, and that is how
 * each turns. The marques are ours; nobody else's.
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
  length: 4.62, width: 1.98,
  mass: 1340, inertia: 1950, inertiaP: 1750, inertiaR: 480,
  wheelbase: 2.68, frontShare: 0.48, trackF: 1.7, trackR: 1.68, cg: 0.39,
  tyreR: 0.345, wheelI: 1.35,
  gripF: 1.64, gripR: 1.685, peakF: 0.095, peakR: 0.086, peakX: 0.09,
  floor: 0.76, fade: 3.2, sensitivity: 0.09, rolling: 0.012,
  /* THE SUSPENSION, worked out for each car below from what race engineers
   * set one by (scripts/car-rig.js holds it to them): how often the body
   * would bob on each axle, spring and tyre together, 3.45 a second in front
   * and 3.05 behind; dampers
   * at 0.68 of what would stop it dead; the front leaning on its springs and
   * bar for 7 points more than its share of the weight. The tyre is a spring
   * too, as stiff as the makers' tables of a slick this size say. */
  springF: 220000, springR: 172000, dampF: 10600, dampR: 9800, barF: 32000, barR: 20000, travel: 0.05,
  relax: 0.24, tyreK: 320000, tyreC: 1000, hubF: 42, hubR: 46,
  rcF: 0.035, rcR: 0.075, antiDive: 0.28, antiLift: 0.3, antiSquat: 0.3, dampKnee: 0.12, dampFast: 0.5,
  lock: 0.42, ackermann: 0.03, steerRate: 4.2, caster: 0.94, steerDamp: 0.34, steerSlow: 0.34, steerFast: 0.115, steerMost: 0.16,
  /* what a real wheel feels: a race car's rim is quick, half a turn and a
   * half from lock to lock, and heavy with the wings: see feel(). `oil` is
   * the damper on the rack, N m for each radian a second at speed: without
   * one a rim let go of at 200 shakes itself to the stops. */
  rim: 4.7, trail: 0.024, tyreTrail: 0.034, scrub: 0.012, boostRack: 0.2, oil: 1.4,
  brake: 11200, stopX: 0.845, bias: 0.7, handbrake: 5000,
  idle: 1500, launch: 5200, redline: 8200, engineI: 0.12, friction: 28, pumping: 60,
  clutch: 1300, shiftTime: 0.055,
  diff: { preload: 90, lock: 0.45, coast: 0.45 },
  gears: [2.7, 1.96, 1.54, 1.27, 1.08, 0.94], reverse: 2.7, final: 3.72,
  /* the middle of the wings and the floor is behind the middle of the weight,
   * which is what keeps a car straight at speed; the nose going down on the
   * brakes brings it forward, and that is what turns it in */
  cda: 1.14, downF: 1.55, downR: 2.19, aeroF: 4, aeroR: 2.5, wake: 0.4,
  /* traction control that knows the car is in a bend; how many peaks of slip
   * more it lets by at none of the aid than at all of it */
  tcSide: 2,
  aids: { abs: 1, tc: 0.8, esc: 0, steer: 1 },
};

/* The engines are 530 to 565 horsepower at the crank, which is what a real
 * field's are held to: with less every circuit that is mostly straights was
 * two or three seconds slow while the ones that are mostly bends were right. */
export const GT3_CARS = {
  /* Front engine, long nose, all torque: calm, and early on the power. */
  tengu: {
    ...BASE, id: 'tengu', name: 'Tengu V8', engine: 'v8', about: 'Front V8. Steady, strong out of slow corners.',
    wheelbase: 2.72, frontShare: 0.505, inertia: 2080, gripF: 1.65, gripR: 1.695, stopX: 0.82, aeroF: 3, downF: 1.43, downR: 2.01,
    springF: 247000, springR: 156000, dampF: 11600, dampR: 9100, barF: 34000, barR: 18000,
    torque: [[1000, 391], [2500, 515], [4000, 603], [5500, 628], [6500, 603], [7300, 536], [7900, 412]],
    redline: 7600, final: 3.42, launch: 2700,
  },
  /* Ten cylinders in the middle: turns the moment it is asked. */
  shiden: {
    ...BASE, id: 'shiden', name: 'Shiden V10', engine: 'v10', about: 'Mid V10. Turns in now, wants a tidy right foot.',
    wheelbase: 2.65, frontShare: 0.445, inertia: 1800, peakF: 0.092, peakR: 0.082, gripF: 1.66, downF: 1.42, downR: 2.32,
    springF: 193000, springR: 191000, dampF: 9600, dampR: 10700, barF: 30000, barR: 23000,
    tcSide: 1.4,
    torque: [[1000, 309], [3000, 433], [4500, 505], [6500, 551], [7800, 515], [8600, 433], [9000, 309]],
    redline: 8650, final: 3.96, launch: 4100,
  },
  /* Six flat behind the back axle: brakes late, drives out hard. */
  raiko: {
    ...BASE, id: 'raiko', name: 'Raiko Six', engine: 'flat6', about: 'Rear flat six. Brakes latest, pushes in fast corners.',
    wheelbase: 2.5, frontShare: 0.41, inertia: 1850, gripF: 1.68, gripR: 1.755, trackF: 1.68, bias: 0.68, downF: 1.29, downR: 2.45,
    springF: 166000, springR: 214000, dampF: 8500, dampR: 11800, barF: 32000, barR: 26000,
    torque: [[1000, 288], [3000, 412], [4500, 469], [6300, 515], [7800, 500], [9000, 433], [9500, 309]],
    redline: 9150, final: 4.16,
  },
  /* A straight six and two turbos: long legs, and it leans on its wing. */
  okami: {
    ...BASE, id: 'okami', name: 'Okami Turbo', engine: 'i6t', about: 'Front turbo six. Quick on the straights, soft over the kerbs.',
    wheelbase: 2.86, frontShare: 0.5, inertia: 2180, stopX: 0.82, aeroF: 3.5, downF: 1.63, downR: 2.11, cda: 1.09,
    springF: 226000, springR: 148000, dampF: 10600, dampR: 8600, barF: 35000, barR: 19000,
    torque: [[1000, 340], [2200, 536], [3200, 659], [5000, 680], [6000, 628], [6800, 515], [7300, 391]],
    redline: 7050, final: 3.2, launch: 2700,
    boost: { from: 1500, full: 2600, rise: 11, share: 0.25 },
  },
};
/* What each engine is called by ./carsound.js. */
export const GT3_VOICE = {
  v8: 'gt8', v10: 'gt10', flat6: 'gtflat', i6t: 'gt6t',
};
export const GT3_ORDER = ['shiden', 'tengu', 'raiko', 'okami'];
