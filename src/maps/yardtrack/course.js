/*
 * course.js: the yard track, RaceGOW6 Track 6 by (CircleS), as the
 * board published it (trk-7467ede5, by andAgainFPV, last changed on the
 * board at 2026-12-05T01:56:35Z). It took the place of Track 5 in the
 * three yards on the owner's ask of 2026-12-05: "update the bardwell , heads
 * and nick burns map with track 6 , keep the cat". Earlier tracks are in
 * git history. All are 10 by 12 metre micro fields, so the same spots hold
 * them.
 *
 * A copy and not a fetch, for two reasons. The house maps are built with no
 * network in the loop, so a board that is down cannot take the track out of
 * the yard; and the owner pays for what is served, so the track's logo
 * pictures are not carried in the document but saved beside it as WebP
 * (assets/yardtrack/). Only the pieces and the flying order are kept, in
 * the document's own RaceGOW metres, exactly as published, and the ground
 * logo pieces as rectangles, where the yard lays those pictures
 * (./yardtrack.js). A later change to the board's copy does not reach here
 * until this file is copied again.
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

/* The document, as courseFromDocument (src/game/trackdoc.js) reads one.
 * Handed out as a fresh copy each time (courseDocument), because a reader
 * may repair what it is given in place. */
const COURSE_DOCUMENT = {
  id: 'trk-7467ede5',
  name: "RaceGOW6 Track6 sponsored by Damagd and designed by (CircleS)",
  schemaVersion: 3,
  trackClass: 'micro',
  field: {depth: 12, width: 10, gridSize: 0.0254},
  settings: {tangentScale: 1.1, minCurveRadius: 0.45, samplesPerSegment: 48},
  elements: [
    {id: 'el-1', yaw: 1.570796, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, position: {x: 4.6736, y: 4.953, z: 0}, yawOverridden: true},
    {id: 'el-2', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, position: {x: 5.0546, y: 5.334, z: 0}, unbuiltSides: ['right'], yawOverridden: true},
    {id: 'el-3', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, position: {x: 5.0546, y: 6.096, z: 0}, unbuiltSides: ['left'], yawOverridden: true},
    {id: 'el-4', yaw: 0, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, floating: true, position: {x: 5.0546, y: 6.096, z: 0}, yawOverridden: true},
    {id: 'el-5', yaw: 0, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, position: {x: 5.0546, y: 5.334, z: 0}, unbuiltSides: ['bottom', 'left', 'right'], yawOverridden: true},
    {id: 'el-6', yaw: 0, dims: {sillH: 1.4986, clearH: 0.7112, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, position: {x: 5.08, y: 5.6642, z: 0}, unbuiltSides: ['top', 'bottom', 'left'], yawOverridden: true},
    {id: 'el-7', yaw: 1.570796, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, position: {x: 4.6736, y: 6.477, z: 0}, unbuiltSides: ['top'], yawOverridden: true},
    {id: 'el-8', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 2, levelPitch: 0.762}, name: '', type: 'doubleStack', decor: true, pitch: 0, position: {x: 4.2926, y: 6.858, z: 0}, unbuiltSides: ['top', 'bottom'], yawOverridden: true},
    {id: 'el-9', yaw: 1.570796, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, position: {x: 4.6736, y: 7.239, z: 0}, unbuiltSides: ['bottom'], yawOverridden: true},
    {id: 'el-10', yaw: 1.570796, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', decor: true, pitch: 0, position: {x: 5.4356, y: 7.239, z: 0}, unbuiltSides: ['bottom', 'left'], yawOverridden: true},
    {id: 'el-11', yaw: 1.570796, dims: {sillH: 0.762, clearH: 0.7112, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.0546, y: 7.239, z: 0}, yawOverridden: true},
    {id: 'el-12', yaw: 3.141593, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.2926, y: 6.858, z: 0}, yawOverridden: true},
    {id: 'el-13', yaw: 0.959931, dims: {sillH: 0, clearH: 1.778, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 3.6576, y: 7.6708, z: 0}, yawOverridden: true},
    {id: 'el-14', yaw: 0, dims: {sillH: 1.524, clearH: 0.7112, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.0546, y: 5.6896, z: 0}, yawOverridden: true},
    {id: 'el-15', yaw: -0.74709, dims: {height: 0.35, clearance: 0, poleRadius: 0.008}, name: '', type: 'waypoint', pitch: 0, position: {x: 5.203496, y: 6.644448, z: 1.473354}, yawOverridden: false},
    {id: 'el-16', yaw: 0, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.08, y: 6.096, z: 0}, yawOverridden: true},
    {id: 'el-17', yaw: -2.792527, dims: {sillH: 0, clearH: 1.397, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.9784, y: 6.8072, z: 0}, yawOverridden: true},
    {id: 'el-18', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.0546, y: 5.7404, z: 0}, yawOverridden: true},
    {id: 'el-19', yaw: 3.141593, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.2926, y: 6.858, z: 0}, yawOverridden: true},
    {id: 'el-20', yaw: -1.570796, dims: {sillH: 0.762, clearH: 0.7112, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.08, y: 7.239, z: 0}, yawOverridden: true},
    {id: 'el-21', yaw: 0.592378, dims: {height: 0.35, clearance: 0, poleRadius: 0.008}, name: '', type: 'waypoint', pitch: 0, position: {x: 4.125704, y: 7.445668, z: 0.806287}, yawOverridden: false},
    {id: 'el-22', yaw: 1.570796, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.6736, y: 7.239, z: 0}, yawOverridden: true},
    {id: 'el-23', yaw: -1.570796, dims: {sillH: 0, clearH: 0.7112, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.7912, y: 7.239, z: 0}, yawOverridden: true},
    {id: 'el-24', yaw: 3.141593, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.2926, y: 6.858, z: 0}, yawOverridden: true},
    {id: 'el-25', yaw: 0, dims: {sillH: 1.524, clearH: 0.7112, clearW: 1.5494, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.08, y: 5.7404, z: 0}, yawOverridden: true},
    {id: 'el-26', yaw: 0, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.0546, y: 6.096, z: 0}, yawOverridden: true},
    {id: 'el-27', yaw: -1.570796, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.6736, y: 4.953, z: 0}, yawOverridden: true},
    {id: 'el-28', yaw: -1.635673, dims: {height: 0.35, clearance: 0, poleRadius: 0.008}, name: '', type: 'waypoint', pitch: 0, position: {x: 3.752098, y: 4.750626, z: 0.691332}, yawOverridden: false},
  ],
  sequence: [
    {id: 'sq-1', entry: 1, passSide: null, clearance: null, elementId: 'el-1', overridden: true, apertureIndex: 0},
    {id: 'sq-2', entry: 1, passSide: null, clearance: null, elementId: 'el-11', overridden: false, apertureIndex: 0},
    {id: 'sq-4', entry: -1, passSide: null, clearance: null, elementId: 'el-13', overridden: true, apertureIndex: 0},
    {id: 'sq-3', entry: -1, passSide: null, clearance: null, elementId: 'el-12', overridden: true, apertureIndex: 0},
    {id: 'sq-6', entry: null, passSide: 'left', clearance: 0, elementId: 'el-15', overridden: false, apertureIndex: null},
    {id: 'sq-5', entry: -1, passSide: null, clearance: null, elementId: 'el-14', overridden: true, apertureIndex: 0},
    {id: 'sq-7', entry: 1, passSide: null, clearance: null, elementId: 'el-16', overridden: true, apertureIndex: 0},
    {id: 'sq-8', entry: 1, passSide: null, clearance: null, elementId: 'el-17', overridden: true, apertureIndex: 0},
    {id: 'sq-9', entry: 1, passSide: null, clearance: null, elementId: 'el-18', overridden: true, apertureIndex: 0},
    {id: 'sq-10', entry: 1, passSide: null, clearance: null, elementId: 'el-19', overridden: true, apertureIndex: 0},
    {id: 'sq-12', entry: null, passSide: 'left', clearance: 0, elementId: 'el-21', overridden: false, apertureIndex: null},
    {id: 'sq-11', entry: 1, passSide: null, clearance: null, elementId: 'el-20', overridden: true, apertureIndex: 0},
    {id: 'sq-13', entry: 1, passSide: null, clearance: null, elementId: 'el-22', overridden: true, apertureIndex: 0},
    {id: 'sq-14', entry: 1, passSide: null, clearance: null, elementId: 'el-23', overridden: true, apertureIndex: 0},
    {id: 'sq-15', entry: 1, passSide: null, clearance: null, elementId: 'el-24', overridden: false, apertureIndex: 0},
    {id: 'sq-16', entry: 1, passSide: null, clearance: null, elementId: 'el-25', overridden: true, apertureIndex: 0},
    {id: 'sq-17', entry: -1, passSide: null, clearance: null, elementId: 'el-26', overridden: true, apertureIndex: 0},
    {id: 'sq-19', entry: null, passSide: 'right', clearance: 0, elementId: 'el-28', overridden: false, apertureIndex: null},
    {id: 'sq-18', entry: -1, passSide: null, clearance: null, elementId: 'el-27', overridden: true, apertureIndex: 0},
  ],
};

/* The ground logo pieces: where each lies, how it is turned, its size and
 * the picture it wears (./yardtrack.js FLOOR_MARKS), document metres. */
export const GROUND_LOGOS = [
  {id: 'el-29', logo: 'damagd', position: {x: 4.6736, y: 5.7404, z: 0}, yaw: 1.570796, dims: {depth: 0.508, width: 1.27}},
  {id: 'el-30', logo: 'circles', position: {x: 4.6736, y: 7.6708, z: 0}, yaw: 0, dims: {depth: 0.762, width: 0.762}},
  {id: 'el-31', logo: 'racegow6', position: {x: 4.6736, y: 4.750626, z: 0}, yaw: 0, dims: {depth: 0.381, width: 0.762}},
];

export const COURSE_ID = COURSE_DOCUMENT.id;
export const COURSE_NAME = 'RaceGOW6 Track 6';

export function courseDocument() {
  return JSON.parse(JSON.stringify(COURSE_DOCUMENT));
}
