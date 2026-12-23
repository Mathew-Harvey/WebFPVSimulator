/*
 * trackdoc.js: read a track document and hand back a course the field can
 * build.
 *
 * This is the seam between the track builder and the game, and it is the
 * only one. The builder writes a document; schema.md describes it; this file
 * reads it. Nothing else in the game knows the document exists.
 *
 * THE DIRECTION OF THE DEPENDENCY IS DELIBERATE AND IT IS ONE WAY. This
 * module imports the builder's model.js, elements.js, geometry.js and
 * path.js, which are pure data and pure functions: no DOM, no canvas, no
 * Three.js, no imports of their own outside that set. The ground-mark
 * builder in guide.js is the same kind of thing, and lives on this side
 * of the seam so the renderer never has to read a document. The builder
 * still imports nothing from the game and must not. The alternative, a second
 * implementation of normalize() and of the aperture maths living here, is
 * exactly the drift schema.md exists to prevent: two readers of one format
 * disagreeing about what a tilted gate means is a bug nobody would find
 * until a course flew wrong.
 *
 * WHAT THIS FILE DOES NOT DO: it does not touch Three.js and it does not
 * place anything. It converts frames, applies the game's obstacle scale, and
 * returns plain data. src/render/scene.js does the building.
 *
 * THE TWO FRAMES.
 *
 *   Document: right handed, Z up, origin at the field's near left corner,
 *   so every point has x in [0, width] and y in [0, depth].
 *   Scene: Three.js, Y up, origin at the middle of the world.
 *
 * The conversion is the same one the builder's own 3D preview makes, and it
 * happens here exactly once:
 *
 *   sceneX =  docX - width / 2
 *   sceneZ = -(docY - depth / 2)
 *   sceneY =  terrain(sceneX, sceneZ) + docZ
 *
 * so a document's field is centred on the world's origin and its base
 * heights are measured from the ground under them. The Y is not applied
 * here, because the terrain is not known until the height field has been
 * built from the course this file returns. The scene adds it.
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

import { ELEMENTS, KIND, GATE_FLAG_POLE_R, apertureShapeOf, docModeOf, flagLeanSign, flagSideOf, flagSideSigns, frameSidesOf, unbuiltPolesOf, gateFlagHeight, hasMissingSides, isLetterPiece, isPvcPipe, isFloating, isDecor, isJoined, openingSizesOf, isPlain, isUnbuilt, letterOfPiece, trackClassOf, virtualApertureDims, MARKER_SCORE_REACH } from '../trackbuilder/elements.js';
import {
  normalize, elementById, aperturesOf, startPadsOf, logosOf, logoForDecal, dressOrder,
} from '../trackbuilder/model.js';
import { mirrorPolygon } from '../props/aperture.js';
import { seatFloating } from '../trackbuilder/seat.js';
import { buildPath } from '../trackbuilder/path.js';
import { apertureFrame } from '../trackbuilder/geometry.js';
import { wrapBetween, figureCueOf, upgradeStackedFigures } from '../trackbuilder/figures.js';
import { gateScaleFor, MICRO_SCALE } from './track.js';
import { gateAcross, gateUp } from './race.js';
import { ROOM_WIDTH, ROOM_DEPTH, ROOM_HEIGHT } from '../trackbuilder/racegow.js';
import { startBlockLaneOffset, startBlockDims } from '../art/startblock.js';
import { guideFromKnots } from './guide.js';

/*
 * How far behind the FIRST GATE the craft is parked when a track has no
 * start pads. The pads themselves are where the quad sits; they are not a
 * timing plane, so a course that has them parks on a stand, not behind it.
 *
 * This is the distance, not a third of it. It was 2.5 and multiplied by 3 at
 * its only use, which reads as though 2.5 m were the parking distance when
 * the quad has always been parked at 7.5.
 */
/*
 * How far behind the first gate a quad is parked when the track has no start
 * pads, in metres.
 *
 * 7.5 is a five inch's: far enough back to be lined up and rolling by the
 * gate. On a RaceGOW course the whole track fits in 1.42 by 2.13 m and the
 * room is 5 by 6, so 7.5 m behind the first gate is outside the building.
 * 1.2 is the same idea at the same scale: about two gate widths, which on a
 * whoop at 4 m/s is a second of run up.
 */
const SPAWN_BACK = 7.5;
const SPAWN_BACK_MICRO = 1.2;

/*
 * The direction of travel through a gate is MINUS its plane normal, which is
 * the game's existing convention and not a choice made here: src/game/race.js
 * builds its local frame that way and the field's own stations, whose yaw is
 * the curve tangent, are flown against it. Every heading below is computed to
 * satisfy it, so a document's gate and a figure eight's gate are flown by the
 * same arithmetic.
 */
export function headingForTravel(tx, tz) {
  const n = Math.hypot(tx, tz);
  if (!(n > 1e-9)) {
    return null;
  }
  return Math.atan2(-tx / n, -tz / n);
}

/*
 * AN APERTURE'S FOUR SIDES, IN THE FRAME ITS MESH IS BUILT IN.
 *
 * The document names a side in the element's own frame: 'left' is the
 * -widthAxis upright, 'top' the +heightAxis member (see FRAME_SIDES in
 * src/trackbuilder/elements.js). The race field does not build a gate in
 * that frame. It builds it facing the direction of travel through its first
 * pass (placements in src/render/scene.js), with local -z along the travel
 * and local +x on the pilot's right, so a gate flown along its own normal is
 * built mirrored: its local -x upright is the element's RIGHT. Reading a
 * side name straight into the mesh would take the pipe off the wrong side
 * of every such gate, and that is most gates, because the auto face rule
 * points a gate's normal along the course.
 *
 * So the names are turned into the mesh's own, here, once: xNeg and xPos
 * are its two uprights, top and bottom its members along local +y.
 *
 *   travel with a horizontal part   the mesh faces along it. Local +x is
 *                                   the element's +widthAxis when the
 *                                   travel runs against the normal and
 *                                   -widthAxis when it runs along it; local
 *                                   +y is the element's +heightAxis either
 *                                   way, for a standing gate or a tilted
 *                                   one.
 *   straight up or straight down    a flat dive gate: there is no heading,
 *                                   so the mesh takes the structure's own
 *                                   yaw, local +x is +widthAxis, and local
 *                                   +y is the element's +heightAxis flying
 *                                   down through it and -heightAxis flying
 *                                   up.
 *
 * A written document holds its pitch to six places, so a "flat" dive gate
 * read back is 1.570796 and its travel keeps a horizontal part of about
 * 3e-7: it takes the first branch, and so does the mesh, because
 * headingForTravel draws the same line at the same 1e-9 on the same tangent.
 *
 * Checked against the full rotation, group yaw then pivot pitch then scene
 * to document, over eight thousand yaws, tilts and entry signs, with no
 * disagreement; every dot product behind it is plus or minus one, so there
 * is no angle at which it is a coin toss. No trigonometry, so it cannot
 * differ between engines, and only a sign comes out of it.
 */
function meshFlipsX(el, t) {
  const n = apertureFrame(el.yaw, el.pitch).normal;
  return Math.hypot(t.x, t.y) > 1e-9 && (t.x * n.x + t.y * n.y) > 0;
}

/* A letter's hole, scaled as the world builds it and turned for the way it is flown (see the station above). */
function stationPolygon(poly, scale, along) {
  const flat = poly.map(([x, y]) => [x * scale, y * scale]);
  return along ? flat : mirrorPolygon(flat);
}

function meshSidesFor(el, t, sides, poles = []) {
  const n = apertureFrame(el.yaw, el.pitch).normal;
  let flipX;
  let flipY;
  if (Math.hypot(t.x, t.y) > 1e-9) {
    flipX = (t.x * n.x + t.y * n.y) > 0;
    flipY = false;
  } else {
    flipX = false;
    flipY = (t.x * n.x + t.y * n.y + t.z * n.z) > 0;
  }
  const out = {
    xNeg: flipX ? sides.right : sides.left,
    xPos: flipX ? sides.left : sides.right,
    top: flipY ? sides.bottom : sides.top,
    bottom: flipY ? sides.top : sides.bottom,
  };
  /* One opening's stretch of an upright, on a stack (unbuiltPolesOf in elements.js): the openings that have lost
   * one, each with the mesh's own two uprights, from the bottom. Written only when some stretch is gone, so every
   * gate with whole uprights hands the mesh what it always did. A flat dive gate's openings run the other way up
   * the mesh, which is why the index is turned with the same flip the top and bottom are. */
  if (poles.length) {
    const count = Math.max(1, Math.round(el.dims.levels));
    const gone = new Set(poles);
    out.stretches = [];
    for (let i = 0; i < count; i += 1) {
      const at = flipY ? count - 1 - i : i;
      const left = !gone.has(`left:${i}`);
      const right = !gone.has(`right:${i}`);
      out.stretches[at] = { xNeg: flipX ? right : left, xPos: flipX ? left : right };
    }
  }
  return out;
}

/*
 * THE HEADING AND THE TILT A GATE'S MESH IS BUILT AT, for a direction of travel
 * `t` through it (document frame): the mesh faces along the travel, and a
 * flat gate, which has no horizontal travel to face along, takes the
 * structure's own yaw. One definition for the stations, which have a line's
 * tangent to read it from, and for the faces of a group that no line goes
 * through, which are built facing along their own normal.
 */
function meshFrameFor(t, structure) {
  const travel = { x: t.x, y: t.z, z: -t.y };
  const heading = headingForTravel(travel.x, travel.z);
  return {
    yaw: heading == null ? structure.yaw : heading,
    /* The angle the direction of travel dips below the horizontal. */
    tilt: Math.asin(Math.max(-1, Math.min(1, travel.y))),
  };
}

/* Document yaw to scene yaw. A GATE's document yaw is a plane normal, so
 * the scene heading is a quarter turn on from it. Everything else (a wall,
 * a flag, the start pads) is a heading about up, and adding that quarter
 * turn is what stood every barrier 90 degrees off the builder's preview. */
function sceneYawFor(el, kind) {
  if (kind === KIND.APERTURE) {
    return el.yaw + Math.PI / 2;
  }
  if (kind === KIND.START) {
    const forward = { x: Math.cos(el.yaw), z: -Math.sin(el.yaw) };
    return headingForTravel(forward.x, forward.z) ?? 0;
  }
  return el.yaw;
}

/* Document point to scene point, horizontally. Height is the scene's job. */
/*
 * HOW MANY SCENE METRES ONE DOCUMENT METRE IS, for the course being built.
 *
 * One on the sixty metre field, where a document metre IS a scene metre.
 * MICRO_SCALE in a RaceGOW room, because the whoop flies the five inch's
 * plant and a five inch needs the space: see configs/airframes.js for the
 * derivation and src/game/track.js for the argument.
 *
 * IT IS MODULE STATE AND THAT IS DELIBERATE, because the alternative is
 * threading a factor through ten call sites and the one that gets missed is
 * a scale bug, which is a defect this project has shipped before. toScene is
 * the ONLY place a document position becomes a scene position, so a single
 * multiply here reaches every structure, station, knot, pad, sample, decal
 * and figure without any of them knowing. Set and restored by
 * courseFromDocument around one synchronous call; nothing here is async and
 * nothing else in the module may assign it.
 *
 * What it does NOT reach is elevation, which never passes through toScene
 * because a document's up axis is its z and the scene's is y. Every one of
 * those is multiplied by hand and they are the five `elev` calls below.
 */
let SCALE = 1;

function toScene(field, p) {
  return {
    x: (p.x - field.width / 2) * SCALE,
    z: -(p.y - field.depth / 2) * SCALE,
  };
}

/* A document elevation in scene metres. The vertical half of toScene. */
function elev(z) {
  return (z || 0) * SCALE;
}

/*
 * Every key in an element's dims that is a LENGTH, which is all of them bar
 * these two. A denylist rather than a list of lengths on purpose: an element
 * added later with a new length gets scaled by default, and the failure mode
 * of the other order is an obstacle that is the wrong size in a room.
 */
const DIMS_NOT_LENGTHS = new Set(['levels', 'pads']);

function scaledDims(dims, scale) {
  const out = {};
  for (const [k, v] of Object.entries(dims)) {
    out[k] = (typeof v === 'number' && !DIMS_NOT_LENGTHS.has(k)) ? v * scale : v;
  }
  return out;
}

/*
 * Every length in an obstacle, through the game's declared departure from
 * the published dimensions.
 *
 * THE OBSTACLE SCALE IS APPLIED HERE, and that is a decision worth stating.
 * A document holds MultiGP's own figures; the race field builds every
 * obstacle 15 percent larger, which src/game/track.js declares and explains
 * as a playability choice made with the rulebook still on the page. If a
 * custom course did not get the same treatment, the identical 5 ft gate
 * would be a different size on the two maps and a pilot's eye would have to
 * relearn the world every time they changed track. Positions are NOT scaled:
 * the layout is the author's and moving their gates is not a scale, it is a
 * redesign.
 *
 * A MICRO TRACK IS BUILT AT ONE TO ONE. gateScaleFor is the whole rule and
 * src/game/track.js carries the argument: the 15 percent was asked for
 * against a five inch on a sixty metre field, a RaceGOW gate is already half
 * again as generous against a whoop, and growing one inside a room that did
 * not grow makes the room smaller and the builder's own warnings wrong.
 */
function builtDims(dims, scale) {
  const out = {
    clearW: dims.clearW * scale,
    clearH: dims.clearH * scale,
    sillH: dims.sillH * scale,
    levelPitch: dims.levelPitch * scale,
    stack: Math.max(1, Math.round(dims.levels)),
  };
  /* A stack whose openings are not all one size carries every opening's own built size, bottom to top, and only then:
   * a gate and every stack that ever shipped has no key and is built exactly as it was. */
  const sizes = openingSizesOf(dims, out.stack);
  if (sizes) {
    out.openings = sizes.map((o) => ({
      clearW: (o.clearW ?? dims.clearW) * scale,
      clearH: (o.clearH ?? dims.clearH) * scale,
    }));
  }
  return out;
}

const FLOATING_DIVE_Z = 0.3;
const EMPTY_SILL = 0.05;

/*
 * Imported JSON that still carries a .trk mesh origin: a dive hoop
 * whose elevation is on position.z with an empty sill, or a flag whose
 * origin is halfway up the pole. Convert writes these planted; this is the
 * same fold so an old published course still flies. A dive with no
 * elevation at all is the MultiGP 15 ft hoop. Mutates the normalised copy,
 * never the caller's document.
 */
function plantImportedHeights(doc) {
  for (const el of doc.elements) {
    if (el.type === 'diveGate' && (el.dims.sillH || 0) < EMPTY_SILL) {
      if ((el.position.z || 0) > FLOATING_DIVE_Z) {
        el.dims.sillH = Math.max(0, el.position.z - (el.dims.clearH || 0) / 2);
      }
      if ((el.dims.sillH || 0) < EMPTY_SILL) {
        el.dims.sillH = ELEMENTS.diveGate.dims.sillH;
      }
      el.position.z = 0;
    }
    if ((el.type === 'flag' || el.type === 'cone')
        && el.position.z > 0
        && el.position.z < (el.dims.height || 2.5)) {
      el.position.z = 0;
    }
  }
}

/*
 * IS THIS A RACEGOW TRACK? One copy of the rule, read by Dan's corner
 * (src/maps/custom.js) and by the run's default lap count (racegowLaps in
 * src/ui/ui.js). A track is one when RaceGOW is anywhere in its credited
 * series or its name (the owner, 2026-11-06: "any track with racegow in the
 * name"), because the board's RaceGOW6 Track 1 and 2 were published with no
 * series and a pilot's own copy can carry the word anywhere in its name.
 * Takes the course this file builds, or anything with a series and a name.
 */
export function isRaceGowCourse(course) {
  if (!course) {
    return false;
  }
  return /racegow/i.test(course.series || '') || /racegow/i.test(course.name || '');
}

/*
 * Read a document and return a course.
 *
 *   structures  one per element on the field, whatever it is, with its scene
 *               position and orientation and its BUILT dimensions
 *   stations    one per APERTURE in the flying order, which is not the same
 *               list: a ladder flown twice is one structure and two stations
 *   spawn       where the quad is parked, from the start pads
 *   line        the racing line as scene points, which the terrain uses to
 *               flatten its corridor
 *   guide       the taut-string ground marks: dashes, sparse height-coded
 *               arrows (one stay low, two go up), isolated flag wraps
 *   warnings    anything the game itself could not honour
 *
 * Never throws. A document it cannot use yields a course with no stations,
 * which the shell already treats as a map with nothing to score.
 */
export function courseFromDocument(raw) {
  /* SCALE is module state for the reason given where it is declared. It is
   * set inside buildCourse, once the class is known, and put back here so a
   * course that threw halfway cannot leave a room's factor on a field. */
  try {
    return buildCourse(raw);
  } finally {
    SCALE = 1;
  }
}

function buildCourse(raw) {
  const { doc, repairs } = normalize(raw);
  upgradeStackedFigures(doc);
  plantImportedHeights(doc);
  /*
   * NOTHING BUILT STANDS IN THE AIR (src/trackbuilder/seat.js). Four flags
   * 20 m up and a gate 15 m up on FAI Turkiye 2024 hung in the sky with
   * nothing under them, because the source map they came from has a
   * rooftop and the field has not, and a pilot could clear them neither where
   * they hung nor where they should have stood. AFTER the dive hoops above,
   * which read a height off position.z that this would otherwise take away.
   * Silent, as that fold is: what is stored is not touched, so the board's
   * layout and the times set on it stay as they are, and the builder is where
   * an author is told. A track has only the ground to stand on; a map is
   * seated with what is under it by buildMap.
   */
  if (docModeOf(doc) !== 'freestyle') {
    seatFloating(doc);
  }
  const field = doc.field;
  /*
   * The track class travels with the course into the game, because almost
   * everything downstream of here is a length: the gate meshes, the pass
   * volumes, the spawn setback, the guide paint and the camera framing. A
   * course object that did not carry it would make every one of those guess.
   */
  const cls = trackClassOf(doc);
  /* Every position and every length from here down is scene metres. See the
   * declaration of SCALE for why a room's are not its document's. */
  SCALE = cls === 'micro' ? MICRO_SCALE : 1;
  /* How much larger than the author's figures this track is built. One on a
   * RaceGOW room, 15 percent on the field. See gateScaleFor. */
  const gateScale = gateScaleFor(cls);
  /* A MAP'S RACE (src/maps/built/gaterace.js) is scored through the gates the map stands up, and those are the
   * document's own size (src/props/course.js), not the field's 15 percent larger build, so the hole that scores
   * and the glow round it are the hole the pilot sees. Only the stations read this on a map; nothing builds a
   * race field from one. */
  const stationScale = docModeOf(doc) === 'freestyle' ? 1 : gateScale;
  const warnings = [...repairs];

  /* One structure per element. Markers stand on the field; flags and cones
   * also score, through a virtual square on the pass side. */
  const structures = [];
  const byElement = new Map();
  /* Which of the course's marks each dressed structure wears. Read off the
   * document by the one rule both renderers share, so the world and the
   * builder's preview cannot disagree about whose logo is on gate 7. */
  const dress = dressOrder(doc);
  for (const el of doc.elements) {
    const def = ELEMENTS[el.type];
    const kind = def.kind;
    if (kind === KIND.ANNOTATION) {
      /* A label is an authoring note. It is drawn on the plan and in the
       * builder's preview and it has no business standing on a race field. */
      continue;
    }
    if (kind === KIND.DECAL) {
      /* Paint, not furniture. It is collected below into course.decals,
       * where the renderer stamps it into the pitch's own surface, so it
       * never becomes a structure, never gets a collider and never reaches
       * the warning pass that tests the racing line against solid things. */
      continue;
    }
    const p = toScene(field, el.position);
    const s = {
      id: el.id,
      type: el.type,
      kind,
      name: el.name || def.label,
      x: p.x,
      z: p.z,
      baseY: elev(el.position.z),
      yaw: sceneYawFor(el, kind),
      /* Tilt of the aperture plane, radians, straight from the document.
       * Zero for everything that is not an aperture. */
      pitch: kind === KIND.APERTURE ? el.pitch : 0,
      dims: kind === KIND.APERTURE ? builtDims(el.dims, gateScale) : scaledDims(el.dims, SCALE),
    };
    /* What the opening is when it is not a square: 'circle' for a hoop, 'hex' for a hex gate.
     * Nothing is written for a gate, so a course that has none is the bytes it always was. */
    if (kind === KIND.APERTURE && apertureShapeOf(el) !== 'square') {
      s.shape = apertureShapeOf(el);
    }
    /* A letter says which one it is: the world builds its pipe from that and the size above
     * (src/props/letters.js), and the first pass through it decides which way round it is built, below. */
    if (kind === KIND.APERTURE && isLetterPiece(el)) {
      s.letter = letterOfPiece(el);
    }
    /* The openings that are a gap in the lattice and not a gate: no pipe
     * is built for them anywhere. See isUnbuilt in elements.js. */
    if (kind === KIND.APERTURE && isUnbuilt(el)) {
      s.unbuilt = true;
    }
    /* A length of frame pipe: white, and a bar with no legs. See isPvcPipe in elements.js. */
    if (isPvcPipe(el)) {
      s.pvc = true;
    }
    /* Hung in the air with no legs to the floor: see isFloating in elements.js. Nothing is written for any other gate. */
    if (kind === KIND.APERTURE && isFloating(el)) {
      s.floating = true;
    }
    /* Sides taken away one at a time, in the element's own frame. They are
     * turned into the mesh's frame below, once the first pass through the
     * structure is known, because that pass is what the mesh faces. */
    if (kind === KIND.APERTURE && hasMissingSides(el)) {
      s.frameSides = frameSidesOf(el);
      s.framePoles = unbuiltPolesOf(el);
    }
    /* The plain dress: no sleeves, a header board as wide as the frame. Nothing is written for a
     * gate in the MultiGP dress, so a course that has none is the bytes it always was. */
    if (kind === KIND.APERTURE && isPlain(el)) {
      s.plain = true;
    }
    const flagSide = flagSideOf(el);
    if (flagSide) {
      s.flagSigns = flagSideSigns(flagSide);
      /*
       * Which way each pennant's cloth and whip lean, alongside where its
       * mast stands. It is carried rather than re-derived in the renderer
       * because a mast on the CENTRE of the header has a sign of zero,
       * which says where it is and cannot say which way it hangs, and a
       * sail that hangs one way with a collider leaning the other is an
       * invisible wall. The rule lives in elements.js with the sides.
       */
      s.flagLeans = s.flagSigns.map(flagLeanSign);
      /* The author's mast, through the same obstacle scale every other
       * length on the structure goes through, so the flag grows with the
       * gate it stands on rather than shrinking against it. */
      s.flagH = gateFlagHeight(el.dims) * (kind === KIND.APERTURE ? gateScale : SCALE);
      s.flagPoleR = GATE_FLAG_POLE_R * (kind === KIND.APERTURE ? gateScale : SCALE);
    }
    /* A drift car says which car and which livery; nothing is written for any other piece. */
    if (el.type === 'trackCar') {
      s.style = el.style;
      s.livery = el.livery;
    }
    /* Null for anything that carries no printed vinyl. */
    s.dress = dress.has(el.id) ? dress.get(el.id) : null;
    structures.push(s);
    byElement.set(el.id, s);
  }

  /*
   * The stations, in flying order, read off the racing line the builder
   * derives rather than off doc.sequence directly. The line is where the
   * entry sign has already been turned into a direction of travel and a
   * marker's clearance has already been turned into a knot, so reading it
   * means the course the game flies is the course the builder drew.
   */
  const path = buildPath(doc);
  const stations = [];
  /* Which station each knot of the line made, so the race line (src/game/raceline.js) can tell a knot that is a
   * hole or a pole to be passed from one that only shapes the curve, without redoing this walk. */
  const knotStation = new Map();
  /* The structures whose pennants have been put in the mesh's frame. */
  const flagsTurned = new Set();
  for (const knot of path.knots) {
    if (!knot.seq) {
      continue;
    }
    const el = elementById(doc, knot.seq.elementId);
    const structure = byElement.get(knot.seq.elementId);
    if (!el || !structure) {
      continue;
    }

    if (knot.role === 'marker') {
      /*
       * A FLAG OR A CONE SCORES AS A VIRTUAL GATE on the pass side the
       * sequence named. The square sits on the racing-line knot, inner
       * edge on the pole, and the race field draws it as the same green
       * pane a real opening wears. Waypoints keep a clearance of zero
       * and are skipped: they pin the line, they are not a hole.
       */
      if (el.type === 'waypoint') {
        continue;
      }
      const clearance = knot.seq.clearance ?? 0;
      if (clearance < 0.05) {
        continue;
      }
      /*
       * THROUGH THE ROOM'S FACTOR, LIKE EVERY OTHER LENGTH ON A STATION.
       *
       * virtualApertureDims answers in the DOCUMENT's metres, which is right
       * for its other five callers: the two builder views, the card stage,
       * the path solver and the selftest all work on a document. This is the
       * only caller that builds a FLOWN course, and it dropped the factor.
       *
       * What that cost on a RaceGOW track, measured on Track 1: the square
       * came out 1.067 by 1.476 m where it should be 3.658 by 5.060, its
       * centre sat 0.43 m too close to the pole so the inner edge floated
       * 0.864 m OFF the pole instead of resting on it, and its vertical
       * centre was 1.79 m too low. The pole beside it was scaled, because a
       * marker's dims go through scaledDims with every other structure, so a
       * 5 m pipe stood next to a scoring window a third of its height. The
       * line the solver derives comes off a stacked gate at 3.75 m and
       * passes the pole above 2 m, over the top of a square that ended at
       * 1.476, so the pass could not register and the lap could not be
       * completed. Reported from the seat.
       *
       * Every key it returns is a length, which is why scaledDims is the
       * whole fix: clearW, clearH, sillH, centerH and outward. The check
       * that this is right is elements.js's own stated contract, that the
       * INNER EDGE STAYS ON THE POLE, and it only holds when the width and
       * the clearance it is measured against are in the same units.
       */
      const dims = scaledDims(virtualApertureDims(el, knot.seq, cls), SCALE);
      /*
       * WIDER THAN IT IS DRAWN ON THE FIVE INCH FIELD, so a flag rounded wide
       * on its pass side still counts. See MARKER_SCORE_REACH. The inner edge
       * stays on the pole: only the far edge and the top move, and `outward`
       * is worked out again from the new width so the centre is where that
       * edge needs it.
       */
      if (cls !== 'micro' && dims.clearW < MARKER_SCORE_REACH) {
        dims.clearW = MARKER_SCORE_REACH;
        dims.clearH = Math.max(dims.clearH, MARKER_SCORE_REACH);
        dims.centerH = dims.clearH * 0.5;
        dims.outward = dims.clearW * 0.5 - clearance * SCALE;
      }
      const t = knot.tangent;
      const travel = { x: t.x, y: t.z, z: -t.y };
      const heading = headingForTravel(travel.x, travel.z);
      const pos = toScene(field, knot.pos);
      /*
       * THE SQUARE'S CENTRE IS NOT THE KNOT ANY MORE.
       *
       * It was, while the square was exactly twice the clearance wide: the
       * inner edge landed on the pole and the centre landed on the racing
       * line by arithmetic. Now that the width carries MARKER_GATE_PAD on
       * top, the two have to be told apart, and the contract elements.js
       * states is that the INNER EDGE stays on the pole. So the centre is
       * pushed `outward` further along the pass direction, which is the
       * direction from the pole to the knot. The racing line does not move:
       * it still runs through the knot, now nearer the inner edge of a
       * wider hole, which is the whole point of widening it.
       */
      let ox = pos.x - structure.x;
      let oz = pos.z - structure.z;
      const on = Math.hypot(ox, oz);
      if (on > 1e-6) {
        ox /= on;
        oz /= on;
      } else {
        ox = 0;
        oz = 0;
      }
      knotStation.set(knot, stations.length);
      stations.push({
        elementId: el.id,
        structure,
        apertureIndex: 0,
        flyOrder: stations.length,
        x: pos.x + ox * dims.outward,
        z: pos.z + oz * dims.outward,
        /* The pole itself, scene coordinates, so the renderer can put the
         * pass side glow against the flag rather than guessing which edge
         * of the corridor the structure is on. */
        poleX: structure.x,
        poleZ: structure.z,
        /* The pole's foot, not the knot: the knot now carries the height
         * the lap passes the pole at, and the square stands on the floor. */
        baseY: elev(knot.markerPos ? knot.markerPos.z : knot.pos.z),
        centreY: dims.centerH,
        clearW: dims.clearW,
        clearH: dims.clearH,
        yaw: heading == null ? structure.yaw : heading,
        pitch: 0,
        name: structure.name,
        type: el.type,
        entry: 1,
        cue: '',
        virtual: true,
      });
      continue;
    }

    if (knot.role !== 'aperture') {
      continue;
    }
    const apertures = aperturesOf(el);
    const index = Math.min(Math.max(0, knot.seq.apertureIndex ?? 0), apertures.length - 1);
    const ap = apertures[index];

    /*
     * The travel direction, document frame to scene frame, and from it the
     * heading and the pitch.
     *
     * A flat dive gate has no horizontal travel at all, so there is no
     * heading to read off it. Fall back to the structure's own yaw, which is
     * still a real direction: it is the azimuth the opening's width runs
     * across, and with the pitch below it makes a complete frame.
     *
     * Pitch, as the angle the direction of travel dips below the horizontal.
     * The document's own pitch is a property of the PLANE and the entry sign
     * says which way through it; what the gate has to be built and scored
     * against is the direction the quad actually goes, so the two are folded
     * together here and the station carries one angle.
     */
    const { yaw, tilt } = meshFrameFor(knot.tangent, structure);

    /* The mesh is built facing the FIRST pass through it, so that pass is
     * the one that says which of its sides is which. */
    if (structure.frameSides && !structure.meshSides) {
      structure.meshSides = meshSidesFor(el, knot.tangent, structure.frameSides, structure.framePoles);
    }
    /*
     * THE PENNANTS ARE IN THE MESH'S FRAME TOO, which is the mirror of the document's for a gate flown
     * along its own normal, and that is most gates. The document says 'left' for the upright a person
     * standing in front of the gate sees on their left, and the mesh is built facing the pass, with its
     * local x on the pilot's right, so reading the sign straight into the mesh stood a 'left' pennant
     * on the builder's right upright of every such gate. The frame's sides were turned for exactly this
     * reason (meshSidesFor) and the pennants, which were written first, never were. A gate flown
     * against its normal is built unmirrored and keeps its signs.
     *
     * ONLY A PENNANT ON ONE UPRIGHT HAS A SIDE TO MOVE. Two pennants stand on both uprights whichever
     * way round the mesh is, and one in the middle is in the middle, so those are left exactly as they
     * were and every course that has only them is the objects it always was.
     */
    if (structure.flagSigns && !flagsTurned.has(structure.id)) {
      flagsTurned.add(structure.id);
      if (structure.flagSigns.length === 1 && structure.flagSigns[0] !== 0 && meshFlipsX(el, knot.tangent)) {
        structure.flagSigns = structure.flagSigns.map((v) => -v);
        structure.flagLeans = structure.flagLeans.map((v) => -v);
      }
    }

    /*
     * A LETTER'S HOLE IS NOT ON THE PIECE'S MIDDLE, always: an N has two, one to each side. The station stands at the
     * hole, so every reader of one (the guide, the glow, the number) is told where the hole is, and the mesh stands at
     * the piece (coursePlacements). For everything else the hole is on the middle and this is the position it was.
     *
     * AND IT IS BUILT FACING THE FIRST PASS, as every gate is, which for a letter decides which way round its pipe is
     * laid: a letter reads the right way round to a pilot flying along its normal (entry +1), so a first pass the other
     * way round is built turned about its axis, and every pass through it after that is scored in the frame it is
     * flown in. `along` is whether this pass is flown along the normal.
     */
    const letter = isLetterPiece(el);
    const along = letter ? meshFlipsX(el, knot.tangent) : false;
    if (letter && structure.letterMirror === undefined) {
      structure.letterMirror = !along;
    }
    /* The hole's own across offset is part of the letter and so goes through the obstacle scale with it, as the pipe
     * does. (Positions are never scaled: the piece stands where the author put it.) */
    const f = apertureFrame(el.yaw, el.pitch);
    const across = letter ? (ap.centerX ?? 0) * stationScale : 0;
    const pos = toScene(field, {
      x: el.position.x + f.widthAxis.x * across,
      y: el.position.y + f.widthAxis.y * across,
    });
    /*
     * THE GATES COMBINED INTO THIS ONE (isJoined in elements.js), as rectangles in this station's own frame: how far
     * across and up from this opening's centre each one's centre is, and its size. They are worked out in the frame
     * the pass is scored in (race.js's own axes, for the heading this pass is flown at), so a gate flown from the
     * other side has its members on the other hand without anything here knowing which way is which. The race tests a
     * crossing against this opening and then each of these, and any one of them is the gate. Nothing for a gate with
     * none, so every course that has never combined two is the object it was.
     */
    const also = [];
    if (!letter) {
      const ax = gateAcross(yaw);
      const ay = gateUp(yaw, tilt);
      const centreHere = elev(el.position.z) + ap.centerH * stationScale;
      for (const m of doc.elements) {
        if (m.joinedTo !== el.id || !isJoined(m)) {
          continue;
        }
        const apM = aperturesOf(m)[0];
        const at = toScene(field, m.position);
        const dx = at.x - pos.x;
        const dy = elev(m.position.z) + apM.centerH * stationScale - centreHere;
        const dz = at.z - pos.z;
        also.push({
          across: dx * ax.x + dy * ax.y + dz * ax.z,
          up: dx * ay.x + dy * ay.y + dz * ay.z,
          clearW: apM.clearW * stationScale,
          clearH: apM.clearH * stationScale,
        });
      }
    }
    knotStation.set(knot, stations.length);
    stations.push({
      elementId: el.id,
      structure,
      apertureIndex: index,
      flyOrder: stations.length,
      x: pos.x,
      z: pos.z,
      baseY: elev(el.position.z),
      /* Height of THIS opening's centre above the structure's base, built. */
      centreY: ap.centerH * stationScale,
      clearW: ap.clearW * stationScale,
      clearH: ap.clearH * stationScale,
      ...(also.length ? { also } : {}),
      ...(ap.shape ? { shape: ap.shape } : {}),
      /* The hole as this pass scores it: its corners about its own point, in the frame the pass test works in, which
       * is the document's across axis when the pass is along the normal and the other way round when it is not. */
      ...(ap.shape === 'poly' ? { poly: stationPolygon(ap.poly, stationScale, along) } : {}),
      yaw,
      pitch: tilt,
      name: structure.name,
      type: el.type,
      entry: knot.seq.entry,
      cue: '',
      virtual: false,
    });
  }

  /*
   * WHERE ON THE RACING LINE EACH STATION IS, as arc length in metres from
   * the line's start: the first sample of the segment that leaves the
   * station's knot. The flight line (src/render/flightline.js) draws the
   * stretch between two stations by these, so a gate the lap flies twice is
   * found at each of its two passes rather than at whichever sample happens
   * to be nearest its frame.
   */
  if (path.samples.length) {
    const firstOf = new Map();
    for (const sm of path.samples) {
      if (!firstOf.has(sm.segment)) {
        firstOf.set(sm.segment, sm.s);
      }
    }
    const lastS = path.samples[path.samples.length - 1].s;
    for (const [knot, idx] of knotStation) {
      const k = path.knots.indexOf(knot);
      let at = null;
      for (let seg = k; seg < path.knots.length - 1 && at == null; seg += 1) {
        at = firstOf.has(seg) ? firstOf.get(seg) : null;
      }
      stations[idx].lineS = at == null ? lastS : at;
    }
  }

  /*
   * THE FACES OF A GROUP THAT NO PASS GOES THROUGH, which are still built.
   *
   * The world builds a gate for every station and for nothing else, so a gate
   * the flying order leaves out is in the document, in the builder's room and
   * on the build sheet, and not on the field. That is what the line ignoring
   * it means, and it is the rule for a gate on its own. A cube is five gates
   * that are one object and are flown through two of their faces: the other
   * three are the sides of it, and a cube with two faces and a gap is not the
   * object. So a face that belongs to a group is built whether or not it is
   * flown, as solid pipe and with nothing to score, and this is the list of
   * them, built the way a station would build them if the line went through
   * the face along its own normal. A face with no pipe at all (a flat top or
   * bottom is a gap in the lattice) has nothing to build and is not listed.
   *
   * NO KEY AT ALL WHEN THERE IS NONE. A group is a new field, no track that
   * exists has one, and a course with nothing in this list is the object it
   * was before the list did.
   */
  const flown = new Set(stations.map((st) => st.elementId));
  const loose = [];
  for (const el of doc.elements) {
    const structure = byElement.get(el.id);
    if (!(el.group || isDecor(el)) || flown.has(el.id) || !structure || structure.kind !== KIND.APERTURE || structure.unbuilt) {
      continue;
    }
    const normal = apertureFrame(el.yaw, el.pitch).normal;
    const { yaw, tilt } = meshFrameFor(normal, structure);
    if (structure.frameSides && !structure.meshSides) {
      structure.meshSides = meshSidesFor(el, normal, structure.frameSides, structure.framePoles);
    }
    const ap = aperturesOf(el)[0];
    const pos = toScene(field, { x: el.position.x, y: el.position.y });
    loose.push({
      elementId: el.id,
      structure,
      x: pos.x,
      z: pos.z,
      baseY: elev(el.position.z),
      centreY: ap.centerH * gateScale,
      clearW: ap.clearW * gateScale,
      clearH: ap.clearH * gateScale,
      ...(ap.shape ? { shape: ap.shape } : {}),
      yaw,
      pitch: tilt,
      name: structure.name,
      type: el.type,
    });
  }

  /*
   * THE GATES COMBINED INTO A GATE THAT IS FLOWN. They have no pass of their own, and are built and lit with their head
   * (the scene hangs them on it), so they are listed here the way a face of a group is, with the same fields. A member
   * whose head is not flown is not built, as a gate the order leaves out is not.
   */
  const companions = [];
  for (const el of doc.elements) {
    const structure = byElement.get(el.id);
    if (!isJoined(el) || flown.has(el.id) || !flown.has(el.joinedTo) || !structure || structure.kind !== KIND.APERTURE) {
      continue;
    }
    const normal = apertureFrame(el.yaw, el.pitch).normal;
    const { yaw, tilt } = meshFrameFor(normal, structure);
    if (structure.frameSides && !structure.meshSides) {
      structure.meshSides = meshSidesFor(el, normal, structure.frameSides, structure.framePoles);
    }
    const ap = aperturesOf(el)[0];
    const pos = toScene(field, { x: el.position.x, y: el.position.y });
    companions.push({
      elementId: el.id,
      headId: el.joinedTo,
      structure,
      x: pos.x,
      z: pos.z,
      baseY: elev(el.position.z),
      centreY: ap.centerH * gateScale,
      clearW: ap.clearW * gateScale,
      clearH: ap.clearH * gateScale,
      ...(ap.shape ? { shape: ap.shape } : {}),
      yaw,
      pitch: tilt,
      name: structure.name,
      type: el.type,
    });
  }

  /* Where the quad is parked. On a launch stand when the track has pads,
   * otherwise behind the first gate the same way the field stands off its
   * own timing line. */
  const pads = startPadsOf(doc);
  let spawn = null;
  if (pads) {
    const p = toScene(field, pads.position);
    /*
     * THE PADS' YAW IS A HEADING, NOT A PLANE.
     *
     * A gate's document yaw points its plane NORMAL, so its scene yaw is
     * that angle plus a quarter turn; the start pads' document yaw points
     * the way the quad sets off. Reusing the gate formula here sent the quad
     * out backwards, with the first gate behind its right shoulder, which is
     * what the frame check in the harness caught. Running the pads' heading
     * through headingForTravel is not just the fix, it is the reason that
     * function exists: it is the one place the game's travel convention is
     * written down.
     */
    const forward = { x: Math.cos(pads.yaw), z: -Math.sin(pads.yaw) };
    const yaw = headingForTravel(forward.x, forward.z) ?? 0;
    /* Onto one stand in the row, using the same across-the-line offset the
     * mesh uses, so the craft sits on a block rather than in the grass
     * between two. Pitch matches the ramp so the front arms rest on the
     * foam. */
    const off = startBlockLaneOffset(pads.dims) * SCALE;
    spawn = {
      x: p.x + Math.cos(yaw) * off,
      z: p.z - Math.sin(yaw) * off,
      yaw,
      pitch: startBlockDims(pads.dims.padSize).tilt,
    };
  } else if (stations.length) {
    const first = stations[0];
    const back = (cls === 'micro' ? SPAWN_BACK_MICRO : SPAWN_BACK) * SCALE;
    spawn = {
      x: first.x + Math.sin(first.yaw) * back,
      z: first.z + Math.cos(first.yaw) * back,
      yaw: first.yaw,
    };
    warnings.push('No start pads in the track, so the quad is parked behind the first gate.');
  } else {
    spawn = { x: 0, z: 0, yaw: 0 };
  }

  /* The racing line in scene metres. The terrain flattens a corridor along
   * it. */
  const line = path.samples.map((s) => {
    const p = toScene(field, s.pos);
    return { x: p.x, y: elev(s.pos.z), z: p.z };
  });

  /*
   * Ground marks. Built from the knots, not from the Hermite samples: the
   * paint has to hug flags on the pass side the way a racer does, and the
   * cubic through gate-normal tangents does not. Scene XZ, so the renderer
   * never has to know a document existed.
   *
   * NOT IN A ROOM. The paint is athletics dressing for a 60 m field, where
   * the next gate can be 30 m away and a dashed line and an arrow are how a
   * pilot finds it. A RaceGOW track is three metres end to end and the whole
   * course is in shot from anywhere on it, so the marks are clutter under
   * the gates rather than help, and no real RaceGOW living room has paint on
   * the carpet. The owner asked for them off on the whoop, and they are off
   * here rather than in the renderer so that the plan, the share tile and
   * anything else reading a course sees the same absence.
   */
  const guide = cls === 'micro' ? null : guideFromKnots(sceneKnots(path.knots, field), cls);

  if (!stations.length) {
    warnings.push('This track has nothing to fly through, so there is no lap to time.');
  }

  const out = {
    id: 'custom',
    name: doc.name,
    documentId: doc.id,
    /*
     * The course's marks, in the order they are dealt out round the gates,
     * as bare data URLs. normalize() has already refused anything that is
     * not an embedded image, so what reaches the renderer is a list of data
     * URLs and the renderer never has to decide whether a string is safe to
     * hand a texture loader.
     */
    logos: logosOf(doc).map((l) => l.image),
    /* The marks painted on the grass, in scene metres. See groundDecals. */
    decals: groundDecals(doc, field),
    field: { width: field.width * SCALE, depth: field.depth * SCALE },
    /*
     * 'full' is a sixty metre field flown on a 5 inch; 'micro' is a RaceGOW
     * room flown on a 65 mm whoop. Everything the renderer, the race timer
     * and the guide paint do with a length has to read this.
     */
    trackClass: cls,
    /* The series the track is credited to, when it has one: the RaceGOW5
     * set's is what puts Dan in the room (src/maps/dan/). */
    series: doc.credit && doc.credit.series ? doc.credit.series : '',
    /* A night race, under a dark sky with LED strip on every gate (NIGHT in
     * src/render/scene.js). Only a full sized race track carries one. */
    ...(doc.night === true ? { night: true } : {}),
    structures,
    stations,
    ...(loose.length ? { loose } : {}),
    ...(companions.length ? { companions } : {}),
    spawn,
    line,
    guide,
    figures: stampFigures(doc, field, stations),
    warnings,
    /* Kept so a caller can report on the track without re-reading it. */
    lapLength: path.length,
    closed: path.closed,
    /* The race line's knots. A RaceGOW room only: the line is offered on the whoop and a course that is not one is
     * the object it always was. */
    ...(cls === 'micro' ? { knots: raceKnots(path.knots, field, knotStation) } : {}),
  };
  /* The room a RaceGOW course is flown in, which holds every piece of it.
   * See roomOf. A field course has no room and gets no key. */
  if (cls === 'micro') {
    out.room = roomOf(out);
  }
  out.samples = corridorSamples(out);
  return out;
}

/*
 * THE ROOM A MICRO COURSE IS FLOWN IN, in scene metres, and it holds the
 * whole course.
 *
 * The room is RaceGOW's 10 by 12 by 4 m hall (src/trackbuilder/racegow.js)
 * built MICRO_SCALE times life size, centred on the field's middle, which is
 * the origin trackdoc.js maps every position about. That was a constant in
 * every reader, and a constant room has no answer for a piece that stands
 * outside it. The builder lets a piece stand there: its warnings are
 * advisory by decision (src/trackbuilder/warnings.js, element-out-of-field),
 * and an author can resize a room's field in the inspector, which the
 * builder honours. So a published course could put a gate on the far side
 * of a wall the game builds solid, and it did: bug-dcc2264f, "The 8th door
 * is outside the room, the map is wrong", is "weaving practice"
 * (trk-65d4bdcc), whose second double stack stands 2.3 m past the 10 m
 * wall and a hex gate 0.8 m past it. Nobody could finish a lap of it.
 *
 * So the room is RaceGOW's, unchanged, for every course whose pieces all
 * stand inside it, and that is every course on the board but that one. A
 * piece whose CENTRE stands outside (the builder's own test, so a banner
 * hung flush on the wall does not count) grows the room, both walls of that
 * axis alike, because the room stays centred on the origin and every reader
 * draws it that way: far enough to take the outermost piece, its own half
 * width, and ROOM_RUNOFF of floor past it to turn in, rounded up to half a
 * metre. The height is RaceGOW's: nothing the builder places reaches it.
 *
 * Every reader of the room takes it from here: src/render/scene.js builds
 * the walls, ceiling, colliders, lamps and posters from it, src/game/
 * raceline.js solves the line inside it and src/share/orbit.js takes the
 * board's thumbnail from its corner. A course built before this had no
 * `room`, and each of those readers falls back to RaceGOW's for it.
 */
export const ROOM_RUNOFF = 2.0;

export function roomOf(course) {
  const K = MICRO_SCALE;
  const base = { width: ROOM_WIDTH * K, depth: ROOM_DEPTH * K, height: ROOM_HEIGHT * K };
  let halfW = base.width / 2;
  let halfD = base.depth / 2;
  const pieces = [...(course.structures ?? []), ...(course.loose ?? []), ...(course.companions ?? [])];
  let growW = 0;
  let growD = 0;
  for (const p of pieces) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) {
      continue;
    }
    const d = p.dims || (p.structure && p.structure.dims) || {};
    /* The piece's own reach from its centre, the larger of what it is
     * across: a gate's opening, a box's width or depth. A stack's levels
     * are upwards and do not count. */
    const across = Math.max(d.width || 0, d.depth || 0, d.clearW || 0, p.clearW || 0, (d.radius || 0) * 2, (d.baseRadius || 0) * 2);
    const reach = across / 2 + ROOM_RUNOFF * K;
    if (Math.abs(p.x) > halfW) {
      growW = Math.max(growW, Math.abs(p.x) + reach);
    }
    if (Math.abs(p.z) > halfD) {
      growD = Math.max(growD, Math.abs(p.z) + reach);
    }
  }
  /* Rounded up to half a true metre, so the hall is a size somebody could
   * have measured, and never smaller than RaceGOW's. */
  const tidy = (h) => Math.ceil((h / K) * 2 - 1e-9) / 2 * K;
  if (growW > 0) {
    halfW = Math.max(halfW, tidy(growW));
  }
  if (growD > 0) {
    halfD = Math.max(halfD, tidy(growD));
  }
  return { width: halfW * 2, depth: halfD * 2, height: base.height };
}

/*
 * The marks painted on the grass, converted to the scene's frame.
 *
 * WHICH MARK, BY INDEX. The document names it by id so that removing the
 * second of three sponsors cannot silently repaint somebody's decal; the
 * renderer wants a position in the list it was handed, because that is what
 * indexes its decoded images. The translation happens here, once, and a
 * decal naming a mark the course no longer carries is DROPPED rather than
 * defaulted: painting the wrong sponsor's logo on a field is worse than
 * painting none.
 *
 * `w` runs along the decal's own heading and `d` across it, which is the
 * same reading a barrier's dimensions get, so an author who has rotated one
 * has rotated the other the same way.
 */
function groundDecals(doc, field) {
  const logos = logosOf(doc);
  const out = [];
  for (const el of doc.elements) {
    if (ELEMENTS[el.type]?.kind !== KIND.DECAL) {
      continue;
    }
    const mark = logoForDecal(doc, el);
    const index = mark ? logos.indexOf(mark) : -1;
    if (index < 0) {
      continue;
    }
    /* Floored in the document's metres, then into the scene's: a decal is
     * paint on the floor and it has to grow with the floor it is on. */
    const w = Math.max(0.1, el.dims.width) * SCALE;
    const d = Math.max(0.1, el.dims.depth) * SCALE;
    const p = toScene(field, el.position);
    out.push({
      x: p.x, z: p.z, yaw: el.yaw, w, d, logo: index,
    });
  }
  return out;
}

/*
 * Name each stacked pass, and build the polyline the world draws as the
 * figure's hint: the openings in order, with a wrap between each pair so
 * the ribbon goes around the stack rather than through it.
 *
 * Mutates stations (writes `cue`). Returns the figures list.
 */
function stampFigures(doc, field, stations) {
  const figures = [];
  let i = 0;
  while (i < stations.length) {
    let j = i;
    while (j + 1 < stations.length && stations[j + 1].elementId === stations[i].elementId) {
      j += 1;
    }
    const run = stations.slice(i, j + 1);
    const el = elementById(doc, stations[i].elementId);
    if (el) {
      const seqs = run.map((st) => ({ apertureIndex: st.apertureIndex, entry: st.entry }));
      for (const st of run) {
        st.cue = figureCueOf(el, { apertureIndex: st.apertureIndex }, seqs);
      }
      if (run.length >= 2) {
        const points = [];
        for (let k = 0; k < run.length; k += 1) {
          const st = run[k];
          points.push({ x: st.x, y: st.baseY + st.centreY, z: st.z });
          if (k < run.length - 1) {
            const nxt = run[k + 1];
            const wrap = wrapBetween(el, seqs[k], seqs[k + 1]);
            const p = toScene(field, wrap.pos);
            points.push({
              x: p.x,
              y: (st.baseY + st.centreY + nxt.baseY + nxt.centreY) * 0.5,
              z: p.z,
            });
          }
        }
        figures.push({
          flyOrders: run.map((st) => st.flyOrder),
          points,
        });
      }
    }
    i = j + 1;
  }
  return figures;
}

/*
 * Knots the ground-mark builder wants, in the scene frame. A marker's fly
 * point is already offset; the pole and the clearance go with it so the
 * string line can wrap the peg instead of the Hermite bulge.
 */
function sceneKnots(knots, field) {
  return knots.map((k) => {
    const p = toScene(field, k.pos);
    const out = { role: k.role, x: p.x, z: p.z, y: elev(k.pos.z), radius: 0 };
    if (k.role === 'marker' && k.markerPos) {
      const pole = toScene(field, k.markerPos);
      out.poleX = pole.x;
      out.poleZ = pole.z;
      /* A document clearance, so through the same factor as the position it
       * is a radius about. Only the guide paint reads it and a room gets no
       * paint, so this is unreachable on a micro course today: it is scaled
       * because the next thing to turn the paint on indoors should not have
       * to find out that one field in this object was left in the author's
       * metres. */
      out.radius = (k.seq && k.seq.clearance != null ? k.seq.clearance : 1.5) * SCALE;
    }
    return out;
  });
}

/*
 * The racing line's knots in the scene frame, for the race line (src/game/raceline.js), which keeps what they say
 * about the lap (which way round every pole, which hole after which, where the author pinned a loop) and moves
 * where each one crosses. Everything a knot carries is kept: its place, the way it points, whether it is a hole to
 * pass, a pole to pass or only a shape for the curve, and for a pole, the pole.
 *
 * The closing knot, which repeats the first, is left out: the lap closes by going from the last back to the first.
 * `station` is the index into course.stations that this knot makes, or -1 for a knot that only shapes the curve
 * (a waypoint, a wrap round a stack, a steer round a gate the lap was not sent through).
 *
 * The tangent goes from the document's frame (up is z, north is y) to the scene's (up is y, north is minus z) the
 * way a position does, and a direction has no origin or scale to move.
 */
function raceKnots(knots, field, knotStation) {
  const out = [];
  for (const k of knots) {
    if (k.role === 'finish') {
      continue;
    }
    const p = toScene(field, k.pos);
    const t = k.tangent;
    const q = {
      role: k.role,
      x: p.x,
      y: elev(k.pos.z),
      z: p.z,
      tx: t.x,
      ty: t.z,
      tz: -t.y,
      station: knotStation.has(k) ? knotStation.get(k) : -1,
    };
    if (k.markerPos) {
      const m = toScene(field, k.markerPos);
      q.poleX = m.x;
      q.poleZ = m.z;
    }
    out.push(q);
  }
  return out;
}

/*
 * Points for the height field's flat corridor, in the shape it wants:
 * { x, z } along the course. The racing line is the right curve to flatten
 * against, because it is where the quad goes, but a line sampled every few
 * centimetres would make the height field's nearest point search 4000 deep
 * for every terrain vertex, so it is thinned to a stated spacing.
 */
export function corridorSamples(course, spacingM = 4) {
  const out = [];
  let last = null;
  for (const p of course.line) {
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) >= spacingM) {
      out.push({ x: p.x, z: p.z });
      last = p;
    }
  }
  /* Every structure gets one too, so a gate placed off the line still stands
   * on flat ground rather than half way up a hillside. */
  for (const s of course.structures) {
    out.push({ x: s.x, z: s.z });
  }
  if (course.spawn) {
    out.push({ x: course.spawn.x, z: course.spawn.z });
  }
  if (!out.length) {
    out.push({ x: 0, z: 0 });
  }
  return out;
}
