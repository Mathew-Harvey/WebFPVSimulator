/*
 * course.js: the yard track, RaceGOW6 Track 7 by AyyyKayyy, as the
 * board published it (trk-6f6fbfdb, by andAgainFPV, last changed on the
 * board at 2026-12-19T02:53:07Z). It took the place of Track 6 in the
 * three yards on the owner's ask of 2026-12-19: "we need to replace the
 * track in bardwells , heads and nicks freestyle maps with this one".
 * Earlier tracks are in git history. All are 10 by 12 metre micro fields,
 * so the same spots hold them.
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
  id: 'trk-6f6fbfdb',
  name: "RaceGOW6 Track7 sponsored by weBLEEDfpv and designed by AyyyKayyy",
  schemaVersion: 3,
  trackClass: 'micro',
  field: {depth: 12, width: 10, gridSize: 0.0254},
  settings: {tangentScale: 1.1, minCurveRadius: 0.45, samplesPerSegment: 48},
  elements: [
    {id: 'el-1', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, position: {x: 4.318, y: 6.6802, z: 0}, yawOverridden: true},
    {id: 'el-4', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, position: {x: 5.8166, y: 6.6802, z: 0}, yawOverridden: true},
    {id: 'el-5', yaw: 1.570796, dims: {depth: 0.02667, width: 0.762, height: 0.02667}, name: '', type: 'horizontalPole', pitch: 0, position: {x: 4.318, y: 5.9182, z: 0}, yawOverridden: true},
    {id: 'el-6', yaw: 3.141593, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, position: {x: 4.318, y: 5.207, z: 0}, yawOverridden: true},
    {id: 'el-7', yaw: -1.570796, dims: {height: 1.5, clearance: 0.3556, poleRadius: 0.013335}, name: '', type: 'pole', decor: true, pitch: 0, position: {x: 4.318, y: 4.8514, z: 0}, yawOverridden: false},
    {id: 'el-8', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, position: {x: 5.8166, y: 5.9182, z: 0}, yawOverridden: true},
    {id: 'el-9', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, position: {x: 5.8166, y: 5.1562, z: 0}, yawOverridden: true},
    {id: 'el-10', yaw: 0, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, position: {x: 5.8166, y: 5.1562, z: 0}, yawOverridden: true},
    {id: 'el-11', yaw: -1.570796, dims: {height: 2.286, clearance: 0.3556, poleRadius: 0.013335}, name: '', type: 'pole', decor: true, pitch: 0, position: {x: 5.8166, y: 5.5626, z: 0}, yawOverridden: false},
    {id: 'el-12', yaw: 1.570796, dims: {height: 1.5, clearance: 0.3556, poleRadius: 0.013335}, name: '', type: 'pole', decor: true, pitch: 0, position: {x: 5.8166, y: 7.0358, z: 0}, yawOverridden: false},
    {id: 'el-13', yaw: -2.268928, dims: {sillH: 0, clearH: 2.286, clearW: 2.286, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 6.7056, y: 4.0386, z: 0}, yawOverridden: true},
    {id: 'el-14', yaw: 2.356194, dims: {sillH: 0, clearH: 1.524, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.2578, y: 4.2418, z: 0}, yawOverridden: true},
    {id: 'el-15', yaw: 0, dims: {sillH: 0.762, clearH: 1.524, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.8166, y: 6.2992, z: 0}, yawOverridden: true},
    {id: 'el-16', yaw: 2.268928, dims: {sillH: 0, clearH: 1.524, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 6.4262, y: 7.5438, z: 0}, yawOverridden: true},
    {id: 'el-17', yaw: 0, dims: {sillH: 0.762, clearH: 1.524, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.8166, y: 6.2992, z: 0}, yawOverridden: true},
    {id: 'el-18', yaw: -1.570796, dims: {sillH: 0, clearH: 2.286, clearW: 2.286, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 7.0104, y: 4.7752, z: 0}, yawOverridden: true},
    {id: 'el-19', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.8166, y: 5.1562, z: 0.762}, yawOverridden: true},
    {id: 'el-20', yaw: 3.141593, dims: {sillH: 0, clearH: 1.524, clearW: 2.286, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.8166, y: 3.6322, z: 0}, yawOverridden: true},
    {id: 'el-21', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.8166, y: 5.1562, z: 0}, yawOverridden: true},
    {id: 'el-22', yaw: -2.443461, dims: {sillH: 0, clearH: 1.524, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 6.2992, y: 4.2418, z: 0}, yawOverridden: true},
    {id: 'el-23', yaw: 0, dims: {sillH: 0, clearH: 1.524, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.7752, y: 3.937, z: 0}, yawOverridden: true},
    {id: 'el-24', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.8166, y: 5.1562, z: 0}, yawOverridden: true},
    {id: 'el-25', yaw: 3.141593, dims: {sillH: 0.762, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 5.842, y: 5.207, z: 0}, yawOverridden: true},
    {id: 'el-26', yaw: 2.094395, dims: {sillH: 0, clearH: 2.286, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 6.5278, y: 7.4168, z: 0}, yawOverridden: true},
    {id: 'el-27', yaw: -1.570796, dims: {sillH: 0, clearH: 2.286, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.9784, y: 5.9182, z: 0}, yawOverridden: true},
    {id: 'el-28', yaw: -3.141593, dims: {sillH: 0, clearH: 1.524, clearW: 1.524, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.2926, y: 4.0132, z: 0}, yawOverridden: true},
    {id: 'el-29', yaw: 0, dims: {sillH: 0, clearH: 0.7112, clearW: 0.7112, levels: 1, levelPitch: 0.762}, name: '', type: 'gate', pitch: 0, unbuilt: true, position: {x: 4.2926, y: 6.6802, z: 0}, yawOverridden: true},
  ],
  sequence: [
    {id: 'sq-1', entry: 1, passSide: null, clearance: null, elementId: 'el-1', overridden: true, apertureIndex: 0},
    {id: 'sq-4', entry: 1, passSide: null, clearance: null, elementId: 'el-4', overridden: false, apertureIndex: 0},
    {id: 'sq-5', entry: 1, passSide: null, clearance: null, elementId: 'el-13', overridden: true, apertureIndex: 0},
    {id: 'sq-6', entry: 1, passSide: null, clearance: null, elementId: 'el-10', overridden: true, apertureIndex: 0},
    {id: 'sq-7', entry: -1, passSide: null, clearance: null, elementId: 'el-9', overridden: false, apertureIndex: 0},
    {id: 'sq-8', entry: -1, passSide: null, clearance: null, elementId: 'el-14', overridden: true, apertureIndex: 0},
    {id: 'sq-9', entry: -1, passSide: null, clearance: null, elementId: 'el-15', overridden: true, apertureIndex: 0},
    {id: 'sq-10', entry: 1, passSide: null, clearance: null, elementId: 'el-8', overridden: true, apertureIndex: 0},
    {id: 'sq-11', entry: 1, passSide: null, clearance: null, elementId: 'el-16', overridden: true, apertureIndex: 0},
    {id: 'sq-12', entry: 1, passSide: null, clearance: null, elementId: 'el-17', overridden: true, apertureIndex: 0},
    {id: 'sq-13', entry: 1, passSide: null, clearance: null, elementId: 'el-18', overridden: false, apertureIndex: 0},
    {id: 'sq-14', entry: 1, passSide: null, clearance: null, elementId: 'el-19', overridden: true, apertureIndex: 0},
    {id: 'sq-15', entry: 1, passSide: null, clearance: null, elementId: 'el-20', overridden: true, apertureIndex: 0},
    {id: 'sq-16', entry: 1, passSide: null, clearance: null, elementId: 'el-21', overridden: true, apertureIndex: 0},
    {id: 'sq-17', entry: 1, passSide: null, clearance: null, elementId: 'el-22', overridden: true, apertureIndex: 0},
    {id: 'sq-18', entry: 1, passSide: null, clearance: null, elementId: 'el-6', overridden: false, apertureIndex: 0},
    {id: 'sq-19', entry: 1, passSide: null, clearance: null, elementId: 'el-23', overridden: true, apertureIndex: 0},
    {id: 'sq-20', entry: -1, passSide: null, clearance: null, elementId: 'el-24', overridden: true, apertureIndex: 0},
    {id: 'sq-21', entry: -1, passSide: null, clearance: null, elementId: 'el-25', overridden: true, apertureIndex: 0},
    {id: 'sq-22', entry: 1, passSide: null, clearance: null, elementId: 'el-26', overridden: true, apertureIndex: 0},
    {id: 'sq-23', entry: 1, passSide: null, clearance: null, elementId: 'el-27', overridden: false, apertureIndex: 0},
    {id: 'sq-24', entry: 1, passSide: null, clearance: null, elementId: 'el-28', overridden: true, apertureIndex: 0},
    {id: 'sq-25', entry: 1, passSide: null, clearance: null, elementId: 'el-29', overridden: true, apertureIndex: 0},
  ],
};

/* The ground logo pieces: where each lies, how it is turned, its size and
 * the picture it wears (./yardtrack.js FLOOR_MARKS), document metres. */
export const GROUND_LOGOS = [
  {id: 'el-30', logo: 'webleedfpv', position: {x: 5.08, y: 5.4864, z: 0}, yaw: -1.570796, dims: {depth: 1.27, width: 2.032}},
  {id: 'el-31', logo: 'ayekay', position: {x: 5.08, y: 7.2136, z: 0}, yaw: -1.570796, dims: {depth: 1.016, width: 1.016}},
  {id: 'el-32', logo: 'racegow6', position: {x: 4.9784, y: 3.6322, z: 0}, yaw: -1.50194, dims: {depth: 1.016, width: 1.016}},
];

export const COURSE_ID = COURSE_DOCUMENT.id;
export const COURSE_NAME = 'RaceGOW6 Track 7';

export function courseDocument() {
  return JSON.parse(JSON.stringify(COURSE_DOCUMENT));
}
