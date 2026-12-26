/*
 * custom.js: the track you built, as a map.
 *
 * This is the thin end of the integration, and it is deliberately thin. The
 * race field already knows how to build a world around a course; the track
 * builder already knows how to write a document; src/game/trackdoc.js already
 * knows how to turn one into the other. All that is left is to fetch the
 * document and hand it over, which is what this file does and all it does.
 *
 * WHICH TRACK. A published course imported from the public board, if one is
 * sitting in the share seat, otherwise the one open in the builder. Flying
 * a course this browser published writes the share seat from the canvas, so
 * a time can still go back to the same listing. A remix of someone else's
 * course clears that seat, so the canvas is what flies, and the menus offer
 * to publish it under a new name.
 *
 * An optional third argument `{ document }` injects a course without touching
 * either seat. The public board's orbit thumbnail uses that so several cards
 * can show several courses at once.
 *
 * NO TRACK IS NOT AN ERROR. A player who picks this map having never opened
 * the builder gets the world with nothing in it and a note saying so, the
 * same way a freestyle map is a map with no gates rather than a broken race.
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

import { NIGHT, buildFieldScene } from '../render/scene.js';
import { yieldToPaint } from '../ui/loading.js';
/* The composer wrap and its dispose live with the field map, which is the
 * same world this one dresses with a designed course. */
import { attachComposer } from './field.js';
import { courseFromDocument, isRaceGowCourse } from '../game/trackdoc.js';
import { readAutosave } from '../trackbuilder/storage.js';
import { activeTrackClass, courseSeatKey, readShareImport } from '../share/session.js';
import { tuningFor } from '../trackbuilder/elements.js';
import { qualityFor } from '../render/quality.js';

/*
 * The document that will be built, or null. A share import wins, then the
 * builder's autosave. Never throws: a corrupt entry yields null and the map
 * says there is no track rather than refusing to boot, which is the same
 * rule the builder applies to its own reads.
 */
export function workingDocument() {
  try {
    const share = readShareImport();
    if (share && share.document) {
      return share.document;
    }
    const saved = readAutosave();
    return saved && saved.doc ? saved.doc : null;
  } catch (e) {
    return null;
  }
}

/*
 * Report a phase AND give the loading screen a frame to draw it in.
 *
 * buildFieldScene awaits whatever its progress callback returns, so this is
 * where the map decides that a report is worth a paint. It is: without it
 * the seven phases inside the build all land in one blocked run of the main
 * thread and the bar shows none of them. Two frames and a task is the
 * shortest sequence that guarantees the pixels are actually on screen; see
 * yieldToPaint in src/ui/loading.js for why one is not enough.
 */
function reporter(progress) {
  return async (f) => {
    progress(f);
    await yieldToPaint();
  };
}

export async function buildMap(shell, onProgress, options) {
  const progress = onProgress ?? (() => {});
  const opts = options || {};
  const q = qualityFor(opts.quality);
  const injected = Object.prototype.hasOwnProperty.call(opts, 'document');
  const share = injected ? null : readShareImport();
  const doc = injected ? opts.document : workingDocument();
  const course = doc ? courseFromDocument(doc) : emptyCourse();
  /* A clean replay (src/main.js) shows no sponsor art. The course carries
   * the flag, and every painter that could draw a mark reads it: see
   * SPONSOR ART in src/render/scene.js. */
  if (opts.hideSponsors) {
    course.hideSponsors = true;
  }
  /*
   * DAY OR NIGHT, THE PILOT'S PICK (Settings, Race time; the owner's ask of
   * 2026-11-03, "make it so I can race night or day on any 5 inch track").
   * 'track' flies what the author chose, 'day' and 'night' override it. A
   * five inch race track only: a whoop room has its lights on, and the
   * renderer refuses a room anyway. Only the picture changes, never a gate,
   * a collider or the clock, so a lap at night is the same lap.
   */
  const raceTimeApplies = course.trackClass === 'full' && !(doc && doc.mode === 'freestyle');
  if (raceTimeApplies) {
    if (opts.raceTime === 'night') {
      course.night = true;
    } else if (opts.raceTime === 'day') {
      delete course.night;
    }
  }
  const map = await buildFieldScene(shell, reporter(progress), course, q);
  /* So the shell rebuilds this world for a Race time change only when the
   * pick can change its picture (loadMap and worldMatchesSettings in
   * src/main.js; bugs.md BUG-11). */
  map.raceTimeApplies = raceTimeApplies;
  /* Dan, in the corner of a RaceGOW room, judging the pilot. Loaded only for
   * a RaceGOW track, his picture included: see src/maps/dan/index.js. A track
   * is one by its credited series or by its name, because the board's
   * RaceGOW6 tracks were published with no series. */
  if (isRaceGowCourse(course)) {
    /* Dan stands in a room, two metres in from its walls, so a full size
     * track with RaceGOW in its name gets the laps and not him. */
    if (course.trackClass === 'micro') {
      const { attachDan } = await import('./dan/index.js');
      await attachDan(shell, map);
    }
    /* And the run's default: a RaceGOW track flies non stop unless the
     * pilot picked a lap count for them (racegowLaps in src/ui/ui.js). */
    map.racegow = true;
  }
  map.share = share
    ? { id: share.id, name: share.name || doc.name, author: share.author, board: share.board }
    : null;
  /* Stamped from the document this build actually read, not from the seat
   * at adopt time: a second pick during a swap must not claim the first
   * world's geometry is already the new course. */
  map.courseKey = courseSeatKey(share, doc);
  /* for a car, if one is ever driven here (src/game/anywhere/attach.js) */
  map.made = doc && course.trackClass !== 'micro' ? { doc, race: true, look: course.night ? nightLook() : null } : null;
  return attachComposer(shell, map, q);
}

/*
 * A night race as a car's paint is told of it, in the words of the freestyle
 * maps' own hours (src/maps/built/looks.js). Without it a car on a race at
 * night had the noon sky in its paint and its lamps off, on a field where
 * nothing else is lit.
 */
function nightLook() {
  return {
    groundId: 'grass',
    time: {
      night: true,
      /* darker than any freestyle map's evening, so less is given back */
      lamps: 1.8,
      sky: { mid: NIGHT.hemiSky },
      hemi: { ground: NIGHT.hemiGround },
      sun: { color: NIGHT.moon, at: NIGHT.moonDir.toArray() },
      fog: { color: NIGHT.horizon },
      flats: [0.13, 0.15, 0.25],
      ink: 0x10132a,
    },
  };
}

/*
 * A course with nothing in it, so the world still builds and the shell still
 * has one shape of map object to work with.
 *
 * IT STILL HAS A CLASS. An empty course is the FIRST thing a new visitor
 * sees, because nobody has built anything yet, and it was the one place the
 * class did not reach: hard coded to a sixty metre field, so a pilot who
 * chose the whoop on the front page got the sixty metre paddock behind it
 * with a 65 mm aircraft in the middle of it. Reported in exactly those
 * words. buildFieldScene reads trackClass to decide between a paddock and a
 * room, and attractOrbit reads it again to keep the title camera inside the
 * room, so those two lines are the whole of the fix.
 *
 * The class comes from the seated aircraft rather than from a document,
 * because there is no document. That is what activeTrackClass is for.
 */
function emptyCourse() {
  const cls = activeTrackClass();
  const T = tuningFor(cls);
  const micro = cls === 'micro';
  return {
    id: 'custom',
    name: 'No track yet',
    documentId: null,
    trackClass: cls,
    field: { width: T.fieldWidth, depth: T.fieldDepth },
    structures: [],
    stations: [],
    spawn: { x: 0, z: 0, yaw: 0 },
    line: [],
    samples: [{ x: 0, z: 0 }],
    guide: { samples: [], dashes: [], arrows: [], flagArcs: [], length: 0 },
    warnings: [micro
      ? 'Nothing has been built yet. Choose Build a track in Tracks, place some gates in the room, then come back.'
      : 'Nothing has been built yet. Choose Build a track in Tracks, place some gates, then come back.'],
    lapLength: 0,
    closed: false,
  };
}
