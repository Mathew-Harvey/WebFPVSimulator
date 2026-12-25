/*
 * pose.js: where in a car's pose each thing about it is (./drawncar.js, which
 * draws one). On its own because a check that runs without a picture asks too.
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

/* A pose, by place. Angles are radians, lengths metres, the rest shares. */
export const P = {
  x: 0, y: 1, z: 2, hx: 3, hz: 4, pitch: 5, roll: 6, steer: 7,
  comp: 8, spin: 12, brake: 16, throttle: 17, revs: 18, gear: 19,
  slip: 20, speed: 21, smokeL: 22, smokeR: 23, flame: 24, hot: 25, smokeF: 26, vx: 27, vz: 28,
};
export const POSE = 29;
