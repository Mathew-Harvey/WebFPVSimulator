/*
 * collide.js: what the craft can hit, and whether it just hit it.
 *
 * Until this file existed the only solid thing in the world was the ground,
 * and it was solid in the crudest way: one point test against the terrain
 * height, no craft radius, no sweep. A gate was a scoring plane you could
 * fly straight through the middle of the frame, a tree was a picture, and a
 * cliff was scenery. The owner's words were "the gates need to be solid".
 *
 * ONE PRIMITIVE. Every solid thing in this world is a capsule: a segment
 * from a to b, plus a radius. A tree trunk is a vertical capsule, a gate
 * cross member is a horizontal one, a canopy blob is a capsule whose
 * segment has zero length, which is a sphere. Choosing one primitive means
 * one test, and one test that is correct is worth more than four that are
 * nearly correct.
 *
 * THE TEST IS EXACT, NOT SAMPLED. A sphere of radius CRAFT_WORLD_R swept along
 * the segment the craft travelled this frame intersects a capsule exactly
 * when the distance between the two segments is at most the sum of the two
 * radii. So the query is a segment to segment closest distance, which is
 * closed form. The first design for this sampled the travel at 0.1 m steps,
 * which needed a cap on the sample count, and the cap would have been a
 * tunnelling bug on any machine slower than the cap assumed. This container
 * renders at about two frames a second, so the craft can move fifteen
 * metres between frames, and a sampled sweep would have been wrong here
 * before it was ever wrong on real hardware.
 *
 * THE QUERY ALLOCATES NOTHING. Budget P8 says zero new objects in the
 * render loop and it is already failing; this is called every frame and
 * must not make it worse. Colliders live in flat Float32Arrays, the
 * broadphase grid holds Int32Arrays, and the duplicate rejection is a stamp
 * array rather than a Set. There is no array literal, no object literal and
 * no closure anywhere in hit().
 *
 * Everything here is in Three.js world space, y up, downstream of the
 * physics. The query itself does not write the plant. It reports a unit
 * outward normal and a closing parameter; the shell may call sim_contact
 * with those so a clip bounces, slides or rolls instead of tunnelling.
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

/* The only import, and it is a number rather than a renderer: the world is
 * built at WORLD_SCALE times the aircraft's own scale, and every query below
 * is against the world, so the craft has to be converted into the world's
 * metres exactly once. frame.js owns that conversion and has no dependencies
 * of its own. */
import { simLenToWorld } from '../render/frame.js';

/*
 * The craft's size, in metres, and the ONE place any of it is written down.
 *
 * A quad is named for its motor to motor diagonal, so a motor sits half of
 * that from the centre, and a 5 inch prop adds half of five inches of blade
 * beyond it. The disc a tumbling quad sweeps is the sum. Check 15
 * publishes that radius. The query itself is the four prop discs, not a
 * sphere, because a wall the craft meets square-on sees 0.141 m, not
 * 0.1735 m.
 *
 * THE OLD NUMBER WAS WRONG BY 8.6 PERCENT AND A SCALE CHECK IS WHAT CAUGHT IT.
 * CRAFT_R was typed as 0.1885, derived in its own comment from a 250 mm class
 * quad with a motor 0.125 m out. This airframe is not 250 mm: plant.c puts
 * the motors at arm_x = arm_y = 0.110 / sqrt(2), which is 0.110 m from the
 * centre and a 220 mm machine, and src/render/craft.js draws them there. So
 * the collision sphere was 0.1885 m around a craft that sweeps 0.1735 m, and
 * every gate in the course was scored against a quad 8.6 percent bigger than
 * the one on screen. It is derived here now, from the same two numbers the
 * model and the renderer use, so the three cannot disagree again.
 * tests/lib/checks.js check 15 asserts it against the drawn geometry.
 */
/*
 * THESE ARE `let`, AND THAT IS LOAD BEARING RATHER THAN SLOPPY.
 *
 * There are two airframes now and their dimensions differ by a factor of
 * three, so a craft radius fixed at module load would score a 65 mm whoop
 * against a 220 mm sweep. An ES module's exported binding is LIVE: an
 * importer that wrote `import { CRAFT_R } from './collide.js'` sees the
 * value this file currently holds, not the value it held when the import
 * was evaluated. So `setCraftAirframe` below re-seats every one of these and
 * main.js, craft.js, race.js and the checks all follow without any of them
 * learning that there is more than one aircraft.
 *
 * The five inch's numbers are the initial values, so a page that never calls
 * setCraftAirframe measures exactly what it always measured.
 */
export let CRAFT_ARM = 0.110;      /* motor centre to airframe centre */
export let CRAFT_PROP_R = 0.0635;  /* half of five inches */
/*
 * THE HULL, WHICH IS NOT ALWAYS THE PROP.
 *
 * Everything below sweeps the outermost thing the aircraft presents about
 * each motor. On a naked five inch that is the blade, so hull and prop are
 * one number and nothing here changed. On a DUCTED machine it is the duct,
 * which stands proud of the blade it encloses, and using the prop instead
 * swept a hull smaller than the aircraft on screen: on the 65 mm whoop, a
 * 0.0155 blade where the drawn duct is 0.0181, so the machine was 5.2 mm
 * narrower to the world than it looked, in every horizontal direction. A
 * pilot threading a 0.711 m gate or passing a 26.7 mm pole saw the ducts
 * overlap and felt nothing.
 *
 * CRAFT_PROP_R stays the BLADE, because src/render/herocraft.js draws the
 * disc from it and it is an aerodynamic number, not a size.
 */
export let CRAFT_HULL_R = 0.0635;
export let CRAFT_R = CRAFT_ARM + CRAFT_HULL_R;
/* Per-axis motor offset: the X sits on the diagonals, so a motor is
 * CRAFT_ARM / sqrt(2) along body x and along body z. The axis-aligned
 * half-width of the hull is this plus CRAFT_HULL_R, 0.1413 m on the five
 * inch where the hull is the blade, which is what a wall actually meets
 * when the quad is square to it. */

/*
 * The same airframe, in the world's metres rather than its own.
 *
 * Everything in this file is a query against the world: a collider box came
 * from a town whose doorways are 2 m, a gate capsule came from a 1.524 m
 * MultiGP opening, and the travel segment is a world space segment. So the
 * craft that sweeps through them has to be measured in the same metres, and
 * the world is WORLD_SCALE times the aircraft's own scale
 * (src/render/frame.js). Getting this wrong in either direction is the exact
 * class of bug the 0.1885 comment above records: a gate scored against a quad
 * that is not the one on screen.
 *
 * CRAFT_R and CRAFT_V_HALF above stay the airframe's TRUE dimensions, because
 * src/render/craft.js draws a real 5 inch machine from them and plant.c flies
 * one. Only the query is scaled.
 */
export let CRAFT_WORLD_R = simLenToWorld(CRAFT_R);
/*
 * The five inch's swept radius, frozen HERE, on the line after it is first
 * computed and before setCraftAirframe can ever run.
 *
 * One thing downstream needs it: the dirt band, which is a length about the
 * aircraft expressed as a multiple of this radius so that the five inch keeps
 * the exact band it was tuned with. Reading CRAFT_WORLD_R at that point
 * instead would work today and silently stop working the moment somebody
 * seats an airframe earlier, so it is taken while the answer is not in doubt.
 * If the defaults above ever stop being the five inch, this moves with them
 * and the band it anchors moves too, which is the whole reason it is spelled
 * out next to them rather than two thousand lines away.
 */
const FIVE_INCH_WORLD_R = CRAFT_WORLD_R;
export let CRAFT_WORLD_ARM_AXIS = simLenToWorld(CRAFT_ARM * Math.SQRT1_2);
export let CRAFT_WORLD_HULL = simLenToWorld(CRAFT_HULL_R);

/*
 * The craft's vertical semi-extent in level flight, about its own origin.
 *
 * A quad is an X, not a ball and not a filled disc. 0.347 m is the
 * diagonal from centre to a spinning blade tip; a wall the craft meets
 * square-on sees 0.141 m, the motor's axis offset plus the blade. Sweeping
 * CRAFT_R in every horizontal direction treated the empty air between the
 * arms as carbon, so a doorway and a shopfront both felt 3 cm fatter than
 * the airframe on screen, and the whole machine read as a ball.
 * Vertically the hull is NOT symmetric about the CG and this used to pretend
 * it was. It was one number, `vHalf`, chosen to cover whichever extent was
 * larger and then mirrored, which costs nothing on a craft that is about as
 * deep below as it is tall above and a great deal on one that is not. The
 * whoop is 18 mm of canopy over 10 mm of duct, so mirroring the canopy hung
 * 8 mm of collider under a machine that has nothing there, which is 30
 * percent of a RaceGOW pipe's diameter and is what the pilot reported as a
 * large hit box below the whoop.
 *
 * So the hull is a span, [-CRAFT_V_DOWN, +CRAFT_V_UP] about the CG, and it is
 * carried as the equivalent OFFSET CENTRE and HALF HEIGHT because that is
 * what an ellipsoid sweep takes. The extents themselves are plant.c's
 * hull_hz_down and hull_hz_up by way of configs/airframes.js, so the collider
 * and the plant that rests the craft on the ground now describe the same
 * machine instead of each carrying its own opinion of where its bottom is.
 *
 * The half height still grows toward CRAFT_R as the craft banks, because a
 * banked X does present a blade tip to the ground. The offset does not need
 * to: it is a BODY frame offset along the craft's own up axis, so it leans
 * with the craft and goes to nothing in the vertical at knife edge on its
 * own, which is right, a quad on its side is symmetric about its centre.
 */
export let CRAFT_V_DOWN = 0.033;
export let CRAFT_V_UP = 0.038;
export let CRAFT_V_HALF = (CRAFT_V_DOWN + CRAFT_V_UP) * 0.5;
/* Body frame, along the craft's own up axis: where the hull's geometric
 * centre sits relative to the CG. Negative on the five inch, which hangs
 * below its centre; positive on the whoop, which stands above it. */
export let CRAFT_V_OFF = (CRAFT_V_UP - CRAFT_V_DOWN) * 0.5;
export let CRAFT_WORLD_V_HALF = simLenToWorld(CRAFT_V_HALF);
export let CRAFT_WORLD_V_OFF = simLenToWorld(CRAFT_V_OFF);

/*
 * Seat an airframe's dimensions. Called by the shell when the aircraft
 * changes, between runs only, because every collision query in flight reads
 * these and changing them mid lap would move the hull under a craft that is
 * already resolving a contact.
 *
 * configs/airframes.js owns the numbers; this function owns the derivation,
 * so the sweep radius stays "arm plus blade" for every aircraft rather than
 * being typed twice.
 */
export function setCraftAirframe(dims) {
  if (!dims) {
    return;
  }
  CRAFT_ARM = dims.arm;
  CRAFT_PROP_R = dims.propR;
  /* An airframe that does not name a hull is one whose prop is its hull.
   * That is the five inch, and it is the safe reading for anything added
   * later without thinking about it. */
  CRAFT_HULL_R = dims.hullR ?? dims.propR;
  if (CRAFT_HULL_R < CRAFT_PROP_R) {
    /* A hull inside the blade sweeps less than the aircraft, which is the
     * defect this field was added to end. Loud rather than silent. */
    throw new Error(`collide: hullR ${CRAFT_HULL_R} is inside propR ${CRAFT_PROP_R}`);
  }
  CRAFT_R = CRAFT_ARM + CRAFT_HULL_R;
  /* An airframe that names only the old symmetric `vHalf` is read as being
   * that deep both ways, which is exactly what it used to mean. Nothing in
   * the repository does any more; this is here so a config written against
   * the old field cannot silently seat a hull of zero. */
  CRAFT_V_DOWN = dims.vHalfDown ?? dims.vHalf;
  CRAFT_V_UP = dims.vHalfUp ?? dims.vHalf;
  if (!(CRAFT_V_DOWN > 0) || !(CRAFT_V_UP > 0)) {
    throw new Error(`collide: airframe has no vertical extents (${CRAFT_V_DOWN}, ${CRAFT_V_UP})`);
  }
  CRAFT_V_HALF = (CRAFT_V_DOWN + CRAFT_V_UP) * 0.5;
  CRAFT_V_OFF = (CRAFT_V_UP - CRAFT_V_DOWN) * 0.5;
  CRAFT_WORLD_R = simLenToWorld(CRAFT_R);
  CRAFT_WORLD_ARM_AXIS = simLenToWorld(CRAFT_ARM * Math.SQRT1_2);
  CRAFT_WORLD_HULL = simLenToWorld(CRAFT_HULL_R);
  CRAFT_WORLD_V_HALF = simLenToWorld(CRAFT_V_HALF);
  CRAFT_WORLD_V_OFF = simLenToWorld(CRAFT_V_OFF);
  seatWorldLengths();
}

/*
 * THE CONTACT LENGTHS FOLLOW THE WORLD SCALE. Every length below that is a
 * fixed number (a clip depth, a travel gate, a set down ring) was tuned with
 * the world at the aircraft's own scale, which until the quad picker
 * (2026-10-28) was true of every pairing: a five inch on a life size map and
 * a whoop on a map built 3.5 times life size both fly at a world scale of 1.
 * The picker adds pairings where it is not, a five inch in a house and a
 * whoop in the town, and there each of these has to mean the same thing
 * about the AIRCRAFT that it meant before, so each is written in sim metres
 * and taken through the seam here. At a world scale of 1 simLenToWorld is
 * the identity, so every pairing that flew before reads the same numbers.
 * Called from setCraftAirframe, which the shell calls after every change of
 * world scale, between runs only.
 */
const SIM_BOUNCE_SEPARATION = 0.008;
const SIM_BURIED_MARGIN = 0.10;
const SIM_CLIP_CENTER_EPS = 0.010;
const SIM_CLIP_DEEP = 0.08;
const SIM_STUCK_TRAVEL_MAX = 0.40;
const SIM_BURIED_DEPTH = 0.22;
const SIM_THRASH_TRAVEL = 0.60;
const SIM_RECOVER_OUT = [0, 0.25, 0.5, 1.0, 1.5, 2.0, 2.75, 3.5];
const SIM_REST_MARGIN_DRAG = 1.0;
function seatWorldLengths() {
  BOUNCE_SEPARATION = simLenToWorld(SIM_BOUNCE_SEPARATION);
  BURIED_MARGIN = simLenToWorld(SIM_BURIED_MARGIN);
  CLIP_CENTER_EPS = simLenToWorld(SIM_CLIP_CENTER_EPS);
  CLIP_DEEP = simLenToWorld(SIM_CLIP_DEEP);
  STUCK_TRAVEL_MAX = simLenToWorld(SIM_STUCK_TRAVEL_MAX);
  BURIED_DEPTH = simLenToWorld(SIM_BURIED_DEPTH);
  THRASH_TRAVEL = simLenToWorld(SIM_THRASH_TRAVEL);
  for (let i = 0; i < SIM_RECOVER_OUT.length; i += 1) {
    RECOVER_OUT[i] = simLenToWorld(SIM_RECOVER_OUT[i]);
  }
  REST_MARGIN = simLenToWorld(SIM_REST_MARGIN);
  REST_MARGIN_DRAG = simLenToWorld(SIM_REST_MARGIN_DRAG);
}

/* The vertical semi-axis at a given tilt of the prop plane from level, in
 * WORLD metres, because that is the space every caller sweeps it through.
 * sinTilt is sqrt(1 - upY^2), symmetric in upY so an inverted craft is as
 * thin as an upright one.
 *
 * This is the half height of the hull SPAN, so it is only half the story:
 * the span is centred at craftVerticalOffset() along the craft's own up
 * axis, not on the CG. A caller that sweeps this without that offset is
 * sweeping a craft that is symmetric about its centre, which neither of
 * these aircraft is. */
export function craftVerticalHalf(sinTilt) {
  let s = sinTilt;
  if (s < 0) {
    s = 0;
  }
  if (s > 1) {
    s = 1;
  }
  return CRAFT_WORLD_V_HALF + (CRAFT_WORLD_R - CRAFT_WORLD_V_HALF) * s;
}

/*
 * Where that span's centre sits, in WORLD metres, measured along the craft's
 * own up axis. Pair it with craftVerticalHalf: together they are the hull.
 *
 * It is a BODY frame quantity and the collision query applies it along the
 * body up axis, so it needs no tilt argument. Level it is a vertical shift;
 * banked it leans with the craft and its vertical part falls away by the
 * cosine on its own; inverted it changes sign, which is correct, because an
 * inverted five inch hangs its 45 mm of hull upward and shows its 38 mm of
 * prop plane to the ground.
 */
export function craftVerticalOffset() {
  return CRAFT_WORLD_V_OFF;
}

/*
 * Names, in the order kind indices are assigned. Reported by stats().
 *
 * `wall` and `boom` are the city's, and they are boxes rather than capsules.
 * A city is authored as axis aligned rectangles because a walker only ever
 * meets their sides, and turning 2731 of them into capsules would either
 * inscribe them, letting a quad through the corners of every building, or
 * circumscribe them, putting an invisible cylinder around every wall. So the
 * box is a second primitive, and it earns its place: see addBox.
 */
/* `train` is the only MOVING solid in either world and it is a hard kind on
 * purpose: the city's three car set crosses the town at 23.5 m/s, and there
 * is no speed at which meeting it is a graze. */
/* Exported so src/game/obstacles.js can name a kind rather than keeping a
 * second copy of this list. `fkind` is an index into it. */
export const KINDS = ['gate', 'obstacle', 'tree', 'canopy', 'rock', 'cliff', 'pole', 'wall', 'boom', 'train'];

/*
 * The broadphase cell, in metres. The world is about 1700 m across and the
 * biggest collider is a cliff tier at 16 m of radius, so a cell much smaller
 * than that buys nothing: a fat collider lands in many cells either way. At
 * 8 m a query along a fast frame's travel touches a handful of cells, and
 * the whole grid for a few thousand colliders stays inside a megabyte.
 */
const CELL = 8;
/* Grid keys are packed integers rather than strings, because a string key is
 * an allocation per cell per frame. The world half extent in cells has to
 * fit in the packing, and 1024 cells at 8 m is 8192 m each way. */
const GRID_HALF = 512;
const GRID_SPAN = GRID_HALF * 2;

/*
 * Fold a cell index into the range the packing above can address.
 *
 * build() keys a cell as (cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF), so
 * no collider was ever registered outside +/-GRID_HALF and a query there can
 * only miss. Clamping rather than skipping keeps the walk one shape, and it
 * bounds the walk by the GRID instead of by how far from the origin the
 * craft happens to be: a query 1e12 m out asks about one edge cell and gets
 * the same answer, where the unclamped walk asked about 1e11 of them.
 */
function clampCell(c) {
  if (c < -GRID_HALF) {
    return -GRID_HALF;
  }
  if (c > GRID_HALF - 1) {
    return GRID_HALF - 1;
  }
  return c;
}

function clamp01(v) {
  if (v < 0) {
    return 0;
  }
  if (v > 1) {
    return 1;
  }
  return v;
}

/*
 * Signed depth of a point against an AABB. Positive is the distance to
 * the nearest face while the point is inside; zero is on a face; negative
 * is the Euclidean distance to the box while outside. No allocation.
 */
function boxPointInterior(x0, y0, z0, x1, y1, z1, x, y, z) {
  const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
  const dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
  const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
  if (dx === 0 && dy === 0 && dz === 0) {
    const ix = x - x0 < x1 - x ? x - x0 : x1 - x;
    const iy = y - y0 < y1 - y ? y - y0 : y1 - y;
    const iz = z - z0 < z1 - z ? z - z0 : z1 - z;
    let m = ix < iy ? ix : iy;
    if (iz < m) {
      m = iz;
    }
    return m;
  }
  return -Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function boxOppositeSides(x0, y0, z0, x1, y1, z1, ax, ay, az, bx, by, bz) {
  return (ax < x0 && bx > x1) || (ax > x1 && bx < x0)
    || (ay < y0 && by > y1) || (ay > y1 && by < y0)
    || (az < z0 && bz > z1) || (az > z1 && bz < z0);
}

/*
 * Closed segment vs AABB, slab method. Opposite-face ends of a long
 * drop through a 14 cm deck have their midpoint above the slab, so a
 * midpoint-inside test misses the punch the bounce then ejects the
 * wrong way on. This is the actual intersection.
 */
function segmentHitsAabb(x0, y0, z0, x1, y1, z1, ax, ay, az, bx, by, bz) {
  let tmin = 0;
  let tmax = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  if (dx > -1e-18 && dx < 1e-18) {
    if (ax < x0 || ax > x1) {
      return false;
    }
  } else {
    let u0 = (x0 - ax) / dx;
    let u1 = (x1 - ax) / dx;
    if (u0 > u1) {
      const tmp = u0;
      u0 = u1;
      u1 = tmp;
    }
    if (u0 > tmin) {
      tmin = u0;
    }
    if (u1 < tmax) {
      tmax = u1;
    }
    if (tmin > tmax) {
      return false;
    }
  }
  if (dy > -1e-18 && dy < 1e-18) {
    if (ay < y0 || ay > y1) {
      return false;
    }
  } else {
    let u0 = (y0 - ay) / dy;
    let u1 = (y1 - ay) / dy;
    if (u0 > u1) {
      const tmp = u0;
      u0 = u1;
      u1 = tmp;
    }
    if (u0 > tmin) {
      tmin = u0;
    }
    if (u1 < tmax) {
      tmax = u1;
    }
    if (tmin > tmax) {
      return false;
    }
  }
  if (dz > -1e-18 && dz < 1e-18) {
    if (az < z0 || az > z1) {
      return false;
    }
  } else {
    let u0 = (z0 - az) / dz;
    let u1 = (z1 - az) / dz;
    if (u0 > u1) {
      const tmp = u0;
      u0 = u1;
      u1 = tmp;
    }
    if (u0 > tmin) {
      tmin = u0;
    }
    if (u1 < tmax) {
      tmax = u1;
    }
    if (tmin > tmax) {
      return false;
    }
  }
  return true;
}

function clampRadius(v) {
  if (v < CRAFT_WORLD_HULL) {
    return CRAFT_WORLD_HULL;
  }
  if (v > CRAFT_WORLD_R) {
    return CRAFT_WORLD_R;
  }
  return v;
}

/*
 * HOW DEEP THE HULL IS INTO A FACE IT HAS NOT PUT ITS CENTRE THROUGH.
 *
 * (ox, oy, oz) is the componentwise vector from the box to the contact
 * point, which is zero on an axis the point lies within and the overhang
 * on an axis it does not. (rx, ry, rz) are the query ellipsoid's semi-axes.
 * The ellipsoid touches when sum((o_a / r_a)^2) <= 1, so along the overhang
 * direction its own radius is
 *
 *     r_along = 1 / sqrt(sum((o_hat_a / r_a)^2))
 *
 * and the overlap is r_along minus the distance, which is the same shape as
 * the capsule branch's `reach - dist` and is exact rather than a bound.
 *
 * IT EXISTS BECAUSE A WALL REPORTED NO PENETRATION AT ALL. hit() only wrote
 * hitPen for a box when the CONTACT POINT was inside it, which for an
 * ordinary wall contact it never is: the craft's centre stays outside the
 * masonry while its prop discs overlap. So contactSeparation() fell through
 * to a flat 8 mm for every face in the world, and a hull that arrived with
 * real overlap, which is what a rotation into a surface produces, was moved
 * 8 mm and asked again, and again, once per pass. Reporting the overlap
 * resolves it in one step, which is what the field was always for.
 *
 * Allocation free, and returns 0 when the ellipsoid does not reach.
 */
function ellipsoidPen(ox, oy, oz, rx, ry, rz) {
  const d2 = ox * ox + oy * oy + oz * oz;
  if (!(d2 > 1e-18)) {
    return 0;
  }
  const dist = Math.sqrt(d2);
  const ux = ox / dist;
  const uy = oy / dist;
  const uz = oz / dist;
  const ax = rx > 1e-9 ? ux / rx : 0;
  const ay = ry > 1e-9 ? uy / ry : 0;
  const az = rz > 1e-9 ? uz / rz : 0;
  const q = ax * ax + ay * ay + az * az;
  if (!(q > 1e-18)) {
    return 0;
  }
  const along = 1 / Math.sqrt(q);
  return along > dist ? along - dist : 0;
}

/*
 * Support of the four prop discs along a world direction n. Motors sit at
 * (±ARM, 0, ±ARM) in the body XZ plane. A thin disc of radius PROP in that
 * plane supports PROP * |n × up| along n. Check 15 still publishes
 * CRAFT_WORLD_R (the swept diagonal); this is only the query shape.
 */
function discSupport(nx, ny, nz, exx, exy, exz, ezx, ezy, ezz, ux, uy, uz) {
  const nl2 = nx * nx + ny * ny + nz * nz;
  if (nl2 < 1e-18) {
    return CRAFT_WORLD_R;
  }
  const inv = 1 / Math.sqrt(nl2);
  const x = nx * inv;
  const y = ny * inv;
  const z = nz * inv;
  const motor = CRAFT_WORLD_ARM_AXIS * (
    Math.abs(x * exx + y * exy + z * exz) + Math.abs(x * ezx + y * ezy + z * ezz)
  );
  const ndu = x * ux + y * uy + z * uz;
  let s2 = 1 - ndu * ndu;
  if (s2 < 0) {
    s2 = 0;
  }
  return motor + CRAFT_WORLD_HULL * Math.sqrt(s2);
}

/*
 * THE CONTACT PATCH, and why a wall tap used to spin the quad up.
 *
 * The plant resolves an obstacle contact with one impulse at one point.
 * Which point decides how much of that impulse becomes rotation: the
 * angular term is about two thirds of the effective mass at a full arm,
 * so the arm is not a detail, it is most of the answer. sim_contact
 * picked the hull OBB's support in the -n direction, and that support is
 * always an extreme corner, every half extent at once. A belly slapped
 * flat on a wall therefore solved as a corner strike, came out still
 * moving into the face, and picked up tens of radians a second of spin
 * out of a contact that should have produced none. Measured before this
 * existed: a 6 m/s flat arrival left at -4.4 m/s, still inbound, with
 * 41 rad/s of spin it did not arrive with.
 *
 * A real airframe meets a flat face on a patch, not a point. The shape
 * this file sweeps is already the four prop discs, so the patch is the
 * discs that are actually against the surface, and its centroid is the
 * honest place to put the impulse:
 *
 *   belly flat on a wall   four discs tied      centroid under the CG,
 *                                               no moment, it pushes off
 *   square into a wall     two discs tied       centroid on the centreline,
 *                                               no moment, it stops square
 *   one arm catches        one disc deepest     full moment, it spins
 *
 * which is what those three contacts do in the world.
 *
 * This is a patch CENTROID, not a support function, and the two differ on
 * purpose. Along the body axis the term is scaled by d . u rather than
 * its sign, so a craft that meets a wall edge on (d perpendicular to u)
 * contributes nothing there instead of half the body depth: taking the
 * sign would put the impulse a body half-height off the centreline and
 * invent exactly the moment this function exists to remove.
 *
 * Returns the offset from the craft centre to that centroid, in world
 * metres, written into out. Allocation free: called from the contact
 * pass, which runs on the sim clock.
 */
/* How close to the deepest disc another disc must be to count as sharing
 * the patch. A 220 mm airframe on a flat face ties all four inside a few
 * millimetres; a bank of more than about six degrees breaks the tie and
 * the contact becomes the offset hit it really is. */
export const CONTACT_PATCH_BAND = 0.015;

export function contactPatch(nx, ny, nz, qx, qy, qz, qw, out) {
  const r = out || { x: 0, y: 0, z: 0 };
  /* Into the solid. The patch is on the side of the hull facing that. */
  const dx = -nx;
  const dy = -ny;
  const dz = -nz;

  /* Body axes in world, from the attitude quaternion. Written out rather
   * than routed through Three.js because this file has no renderer in it
   * and must not grow one. */
  const xx = qx * qx;
  const yy = qy * qy;
  const zz = qz * qz;
  const xy = qx * qy;
  const xz = qx * qz;
  const yz = qy * qz;
  const wx = qw * qx;
  const wy = qw * qy;
  const wz = qw * qz;
  const exx = 1 - 2 * (yy + zz);
  const exy = 2 * (xy + wz);
  const exz = 2 * (xz - wy);
  const ux = 2 * (xy - wz);
  const uy = 1 - 2 * (xx + zz);
  const uz = 2 * (yz + wx);
  const ezx = 2 * (xz + wy);
  const ezy = 2 * (yz - wx);
  const ezz = 1 - 2 * (xx + yy);

  /* The four motors, on the diagonals of the body xz plane. */
  const A = CRAFT_WORLD_ARM_AXIS;
  let bestDepth = -Infinity;
  for (let i = 0; i < 4; i += 1) {
    const sx = (i & 1) ? A : -A;
    const sz = (i & 2) ? A : -A;
    const mx = exx * sx + ezx * sz;
    const my = exy * sx + ezy * sz;
    const mz = exz * sx + ezz * sz;
    const depth = mx * dx + my * dy + mz * dz;
    if (depth > bestDepth) {
      bestDepth = depth;
    }
  }
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  let n = 0;
  for (let i = 0; i < 4; i += 1) {
    const sx = (i & 1) ? A : -A;
    const sz = (i & 2) ? A : -A;
    const mx = exx * sx + ezx * sz;
    const my = exy * sx + ezy * sz;
    const mz = exz * sx + ezz * sz;
    const depth = mx * dx + my * dy + mz * dz;
    if (depth >= bestDepth - CONTACT_PATCH_BAND) {
      sumX += mx;
      sumY += my;
      sumZ += mz;
      n += 1;
    }
  }
  if (n > 0) {
    sumX /= n;
    sumY /= n;
    sumZ /= n;
  }

  /* Out to the hull, in the plane of the discs: the blade tip on a naked
   * airframe, the duct rim on a whoop. A disc meeting the face edge on
   * reaches a full hull radius; one lying flat against it reaches nothing,
   * because the contact is already the disc itself. */
  const du = dx * ux + dy * uy + dz * uz;
  const px = dx - du * ux;
  const py = dy - du * uy;
  const pz = dz - du * uz;
  const p2 = px * px + py * py + pz * pz;
  if (p2 > 1e-12) {
    const inv = CRAFT_WORLD_HULL / Math.sqrt(p2);
    sumX += px * inv;
    sumY += py * inv;
    sumZ += pz * inv;
  }

  /* And along the body axis, toward whichever face is against the wall. */
  sumX += CRAFT_WORLD_V_HALF * du * ux;
  sumY += CRAFT_WORLD_V_HALF * du * uy;
  sumZ += CRAFT_WORLD_V_HALF * du * uz;

  r.x = sumX;
  r.y = sumY;
  r.z = sumZ;
  return r;
}

export class Colliders {
  constructor() {
    /* Construction time storage. Plain arrays here on purpose: this runs
     * once while the scene is built, never per frame. */
    this.ax = [];
    this.ay = [];
    this.az = [];
    this.bx = [];
    this.by = [];
    this.bz = [];
    this.r = [];
    this.kind = [];
    /* 0 for a capsule, 1 for a box. A box stores its minimum corner in a and
     * its maximum corner in b, with r = 0. */
    this.box = [];
    this.built = false;
    this.grid = null;
    this.stamp = null;
    this.queryId = 0;
    this.maxR = 0;
    /* Query statistics, so a claim about the broadphase can be measured
     * rather than asserted. Written per query, never allocated. */
    this.lastCandidates = 0;
    this.queries = 0;
    this.candidateTotal = 0;
    /* The last hit, so the caller can say what it hit without a return
     * object. hit() returns a kind index or -1 and writes these. hitT is
     * the contact parameter along the travel, 0 at p and 1 at q. */
    this.hitIndex = -1;
    this.hitKind = -1;
    this.hitT = -1;
    /* How far the query ellipsoid overlaps the solid, in world metres, with
     * the craft's CENTRE still outside it. hitPen is the other question,
     * which is how far the centre itself is through a face. A surface bounce
     * has an overlap and no penetration; a tunnelled hull has both. */
    this.hitOverlap = 0;
    /*
     * How square the contact was: the absolute cosine between the direction of
     * travel and the contact normal, 0 for a pure graze along a surface and 1
     * for a head on hit. The shell multiplies it by the craft's speed to get a
     * closing speed, because brushing a PVC upright at 3 m/s is not the same
     * event as arriving at it at 30, and until now they were.
     */
    this.hitNormalDot = 0;
    /* Unit outward normal at the contact, Three.js world space, pointing
     * from the solid toward the craft (against inbound travel). Zero when
     * the last query missed. The shell converts this once, in frame.js. */
    this.hitNx = 0;
    this.hitNy = 0;
    this.hitNz = 0;
    this.hitMoving = -1;
    /* Scratch for axisToPoint, written per call, never allocated. */
    this.nx = 0;
    this.ny = 0;
    this.nz = 0;
    /* Scratch for axisAt: the nearest solid's own direction and the point on
     * its centre line nearest the query. Same rule, same reason. */
    this.axisFound = false;
    this.axisGap = Infinity;
    this.axisDx = 0;
    this.axisDy = 0;
    this.axisDz = 0;
    this.axisCx = 0;
    this.axisCy = 0;
    this.axisCz = 0;
    /*
     * MOVING boxes, outside the broadphase entirely.
     *
     * The grid is indexed on x and z, which is exactly why setBoxExtentY can
     * raise a level crossing boom and nothing can slide a box sideways: a
     * footprint that moves invalidates the grid. The city's train moves 59 m
     * of solid at 23.5 m/s and had no collision at all, so it needs a path
     * that never touches the grid. There are three of them, one per car, and
     * a handful of extra box tests per query costs less than one bucket of a
     * cell, so they are simply tested after the scan and folded into the same
     * earliest contact comparison. Same primitive, same solver, same answer.
     */
    this.movingHx = [];
    this.movingHy = [];
    this.movingHz = [];
    this.movingKind = [];
    this.movingCx = [];
    this.movingCy = [];
    this.movingCz = [];
    this.movingPx = [];
    this.movingPy = [];
    this.movingPz = [];
    this.movingCount = 0;
  }

  /*
   * Add a moving box by its half extents. Returns its index, for
   * setMovingCentre. Unlike a static box this may be added after build(),
   * because it is not in the grid and nothing about it is frozen.
   */
  addMoving(kindName, hx, hy, hz) {
    const k = KINDS.indexOf(kindName);
    if (k < 0) {
      throw new Error(`collide: unknown kind ${kindName}`);
    }
    const i = this.movingCount;
    this.movingHx.push(hx);
    this.movingHy.push(hy);
    this.movingHz.push(hz);
    this.movingKind.push(k);
    this.movingCx.push(0);
    this.movingCy.push(0);
    this.movingCz.push(0);
    this.movingPx.push(0);
    this.movingPy.push(0);
    this.movingPz.push(0);
    this.movingCount = i + 1;
    return i;
  }

  /*
   * Where a moving box is NOW. The previous centre is kept because the query
   * is solved in the box's own frame: a train crossing the town at 23.5 m/s
   * covers 0.39 m per frame at 60 Hz and twelve metres per frame on this
   * container, so a test against the box at rest would let the train pass
   * clean through a hovering quad between two frames. Differencing the two
   * centres against the two ends of the craft's travel makes the sweep exact
   * for the relative motion, which is the only motion that can touch.
   */
  setMovingCentre(i, x, y, z) {
    this.movingPx[i] = this.movingCx[i];
    this.movingPy[i] = this.movingCy[i];
    this.movingPz[i] = this.movingCz[i];
    this.movingCx[i] = x;
    this.movingCy[i] = y;
    this.movingCz[i] = z;
    return this;
  }

  /* Seat a moving box with no motion, so its first query cannot see a jump
   * from the origin as a frame of travel. */
  seatMoving(i, x, y, z) {
    this.movingCx[i] = x;
    this.movingCy[i] = y;
    this.movingCz[i] = z;
    this.movingPx[i] = x;
    this.movingPy[i] = y;
    this.movingPz[i] = z;
    return this;
  }

  /*
   * Add one capsule. kindName must be one of KINDS. A sphere is the same
   * call with a === b.
   */
  add(kindName, ax, ay, az, bx, by, bz, r) {
    const k = KINDS.indexOf(kindName);
    if (k < 0) {
      throw new Error(`collide: unknown kind ${kindName}`);
    }
    this.ax.push(ax);
    this.ay.push(ay);
    this.az.push(az);
    this.bx.push(bx);
    this.by.push(by);
    this.bz.push(bz);
    this.r.push(r);
    this.kind.push(k);
    this.box.push(0);
    if (r > this.maxR) {
      this.maxR = r;
    }
    return this;
  }

  /* A vertical capsule from y0 to y1 at (x, z): a trunk, a post, a leg. */
  addPost(kindName, x, z, y0, y1, r) {
    return this.add(kindName, x, y0, z, x, y1, z, r);
  }

  /* A sphere: a canopy blob, a rock. */
  addSphere(kindName, x, y, z, r) {
    return this.add(kindName, x, y, z, x, y, z, r);
  }

  /*
   * One axis aligned box, given as two opposite corners. Returns its index,
   * because the level crossing needs to raise and lower two of them.
   *
   * A BOX CONTRIBUTES NOTHING TO maxR, and that is load bearing rather than
   * incidental. hit() pads every broadphase query by CRAFT_WORLD_R + maxR so that a
   * fat capsule whose centre is outside the scanned cells is still found. A
   * box is registered in the grid over its OWN footprint, every cell of it,
   * so a query padded by CRAFT_WORLD_R alone already finds any box within reach.
   * Giving a box a radius equal to its half diagonal would be the natural
   * looking thing to do and would push maxR from the race field's 16 m cliff
   * tier to whatever the city's longest wall is, which would make every
   * frame's query scan a neighbourhood tens of metres across for nothing. So
   * a box carries r = 0 and the padding stays honest.
   */
  addBox(kindName, x0, y0, z0, x1, y1, z1) {
    const k = KINDS.indexOf(kindName);
    if (k < 0) {
      throw new Error(`collide: unknown kind ${kindName}`);
    }
    const i = this.ax.length;
    this.ax.push(Math.min(x0, x1));
    this.ay.push(Math.min(y0, y1));
    this.az.push(Math.min(z0, z1));
    this.bx.push(Math.max(x0, x1));
    this.by.push(Math.max(y0, y1));
    this.bz.push(Math.max(z0, z1));
    this.r.push(0);
    this.kind.push(k);
    this.box.push(1);
    return i;
  }

  /*
   * Move one box's vertical extent after build(). The broadphase grid is
   * indexed on x and z only, so changing a y extent cannot invalidate it,
   * which is exactly why the level crossing's booms can be a static collider
   * that raises and lowers rather than a second dynamic collision path.
   * Anything that changed a footprint would have to rebuild, and nothing
   * does.
   *
   * Both ends move through this one method BECAUSE the box distance solver
   * assumes lo <= hi on every axis and an inverted box is a silent wrong
   * answer: every query against it just misses, which for a crossing boom
   * means a barrier a quad flies through. The invariant used to be
   * maintained by convention across two files, with animation.js writing
   * fay directly; now the only path is guarded and a violation throws.
   */
  setBoxExtentY(index, y0, y1) {
    if (!this.built) {
      throw new Error('collide: setBoxExtentY before build');
    }
    if (!this.fbox[index]) {
      throw new Error(`collide: collider ${index} is not a box`);
    }
    if (!(y0 <= y1)) {
      throw new Error(`collide: inverted box extent ${y0} > ${y1} on collider ${index}`);
    }
    this.fay[index] = y0;
    this.fby[index] = y1;
    return this;
  }

  /* Move only the top. Guarded by the same invariant. */
  setBoxTop(index, top) {
    if (!this.built) {
      throw new Error('collide: setBoxTop before build');
    }
    if (!this.fbox[index]) {
      throw new Error(`collide: collider ${index} is not a box`);
    }
    if (!(this.fay[index] <= top)) {
      throw new Error(`collide: setBoxTop ${top} below bottom ${this.fay[index]} on collider ${index}`);
    }
    this.fby[index] = top;
    return this;
  }

  /*
   * Freeze into flat arrays and build the grid. Called once, after every
   * add. Everything the per frame path touches is allocated here.
   */
  build() {
    const n = this.ax.length;
    const f = (arr) => {
      const out = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        out[i] = arr[i];
      }
      return out;
    };
    this.fax = f(this.ax);
    this.fay = f(this.ay);
    this.faz = f(this.az);
    this.fbx = f(this.bx);
    this.fby = f(this.by);
    this.fbz = f(this.bz);
    this.fr = f(this.r);
    this.fkind = new Int32Array(n);
    this.fbox = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      this.fkind[i] = this.kind[i];
      this.fbox[i] = this.box[i];
    }
    /* Breakpoint scratch for the exact segment to box distance. Six axis
     * crossings plus the two segment ends, allocated once because hit() runs
     * every frame and P8 forbids an allocation there. */
    this.tBreaks = new Float64Array(8);

    /* Two passes so each cell's Int32Array is exactly the right length: a
     * per cell push array would be thousands of small allocations and would
     * leave the grid full of holes. */
    const counts = new Map();
    const cellOf = (v) => Math.floor(v / CELL);
    const key = (cx, cz) => (cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF);
    for (let i = 0; i < n; i += 1) {
      const rr = this.fr[i];
      const x0 = cellOf(Math.min(this.fax[i], this.fbx[i]) - rr);
      const x1 = cellOf(Math.max(this.fax[i], this.fbx[i]) + rr);
      const z0 = cellOf(Math.min(this.faz[i], this.fbz[i]) - rr);
      const z1 = cellOf(Math.max(this.faz[i], this.fbz[i]) + rr);
      for (let cx = x0; cx <= x1; cx += 1) {
        for (let cz = z0; cz <= z1; cz += 1) {
          const k = key(cx, cz);
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      }
    }
    const grid = new Map();
    for (const [k, c] of counts) {
      grid.set(k, new Int32Array(c));
    }
    const fill = new Map();
    for (let i = 0; i < n; i += 1) {
      const rr = this.fr[i];
      const x0 = cellOf(Math.min(this.fax[i], this.fbx[i]) - rr);
      const x1 = cellOf(Math.max(this.fax[i], this.fbx[i]) + rr);
      const z0 = cellOf(Math.min(this.faz[i], this.fbz[i]) - rr);
      const z1 = cellOf(Math.max(this.faz[i], this.fbz[i]) + rr);
      for (let cx = x0; cx <= x1; cx += 1) {
        for (let cz = z0; cz <= z1; cz += 1) {
          const k = key(cx, cz);
          const at = fill.get(k) ?? 0;
          grid.get(k)[at] = i;
          fill.set(k, at + 1);
        }
      }
    }
    this.grid = grid;
    this.stamp = new Int32Array(n);
    this.count = n;
    this.built = true;
    /* The construction arrays are dead now and they are the larger copy. */
    this.ax = null;
    this.ay = null;
    this.az = null;
    this.bx = null;
    this.by = null;
    this.bz = null;
    this.r = null;
    this.box = null;
    return this;
  }

  /*
   * Earliest parameter t in [0, 1] at which the ELLIPSOID with horizontal
   * semi-axis rx and vertical semi-axis ry, centred on the travel segment
   * p + t*d, touches box i, or -1 if it never does. rx = ry is the swept
   * sphere as a special case.
   *
   * NOT SAMPLED, for the same reason the capsule test is not, and EXACT for
   * the ellipsoid: per axis the distance outside the slab is
   *
   *     g(t) = max( lo - p(t), 0, p(t) - hi )
   *
   * piecewise linear with at most two breakpoints, and the ellipsoid touches
   * the box exactly when sum over axes of (g_axis / r_axis)^2 <= 1, which is
   * the same piecewise quadratic walk with each axis's contribution divided
   * by its semi-axis. Collect the breakpoints, sort them, and walk the
   * pieces IN ASCENDING t: the first piece whose start is already inside
   * gives its start, and the first piece whose quadratic dips inside gives
   * the earlier of its two roots. Seven pieces at the very worst, closed
   * form on each, and because the walk is in travel order the answer is the
   * first contact along the travel, not the closest approach.
   *
   * The alternative that suggests itself, testing the segment against the box
   * grown by the craft radius, is WRONG at a corner: the Minkowski sum of a
   * box and a sphere has rounded edges, so the grown box overstates the
   * reach by up to (sqrt(3) - 1) * CRAFT_WORLD_R, which is 0.102 m on a 0.1388 m
   * craft. That is a crash reported for a corner the pilot can see they
   * missed. It is used here only as a rejection test, where overstating is
   * safe.
   */
  boxEarliestT(i, px, py, pz, dx, dy, dz, rx, ry, rz) {
    return this.boxSlabWalk(
      this.fax[i], this.fay[i], this.faz[i],
      this.fbx[i], this.fby[i], this.fbz[i],
      px, py, pz, dx, dy, dz, rx, ry, rz,
    );
  }

  /* The same walk against extents passed in, so a MOVING box can use it
   * without living in the static arrays the broadphase grid indexes. */
  boxSlabWalk(lo0, lo1, lo2, hi0, hi1, hi2, px, py, pz, dx, dy, dz, rx, ry, rz) {
    const t = this.tBreaks;
    let n = 0;
    t[n] = 0; n += 1;
    t[n] = 1; n += 1;
    for (let axis = 0; axis < 3; axis += 1) {
      const d = axis === 0 ? dx : axis === 1 ? dy : dz;
      if (d === 0) {
        continue;
      }
      const p = axis === 0 ? px : axis === 1 ? py : pz;
      const lo = axis === 0 ? lo0 : axis === 1 ? lo1 : lo2;
      const hi = axis === 0 ? hi0 : axis === 1 ? hi1 : hi2;
      const ta = (lo - p) / d;
      if (ta > 0 && ta < 1) {
        t[n] = ta; n += 1;
      }
      const tb = (hi - p) / d;
      if (tb > 0 && tb < 1) {
        t[n] = tb; n += 1;
      }
    }
    /* Insertion sort over at most eight values, in place, no allocation. */
    for (let a = 1; a < n; a += 1) {
      const v = t[a];
      let b = a - 1;
      while (b >= 0 && t[b] > v) {
        t[b + 1] = t[b];
        b -= 1;
      }
      t[b + 1] = v;
    }

    for (let piece = 0; piece + 1 < n; piece += 1) {
      const t0 = t[piece];
      const t1 = t[piece + 1];
      if (t1 <= t0) {
        continue;
      }
      /* Which side of each slab this piece is on is constant across it, so
       * one probe at the midpoint settles all three branches. */
      const tm = (t0 + t1) * 0.5;
      let qa = 0;
      let qb = 0;
      let qc = 0;
      for (let axis = 0; axis < 3; axis += 1) {
        const p = axis === 0 ? px : axis === 1 ? py : pz;
        const d = axis === 0 ? dx : axis === 1 ? dy : dz;
        const lo = axis === 0 ? lo0 : axis === 1 ? lo1 : lo2;
        const hi = axis === 0 ? hi0 : axis === 1 ? hi1 : hi2;
        const r = axis === 0 ? rx : axis === 1 ? ry : rz;
        const m = p + d * tm;
        let A = 0;
        let B = 0;
        if (m < lo) {
          A = (lo - p) / r;
          B = -d / r;
        } else if (m > hi) {
          A = (p - hi) / r;
          B = d / r;
        } else {
          continue;
        }
        qa += B * B;
        qb += 2 * A * B;
        qc += A * A;
      }
      /* f(t) = qa*t^2 + qb*t + qc on [t0, t1], contact at f <= 1. Already
       * inside at the piece start means contact at or before t0; the walk is
       * ascending, so t0 is the earliest this query can resolve and it is
       * exact at t0 = 0, the start-inside case. */
      const f0 = qa * t0 * t0 + qb * t0 + qc;
      if (f0 <= 1) {
        return t0;
      }
      if (qa > 0) {
        const disc = qb * qb - 4 * qa * (qc - 1);
        if (disc >= 0) {
          const root = (-qb - Math.sqrt(disc)) / (2 * qa);
          if (root >= t0 && root <= t1) {
            return root;
          }
        }
      } else if (qb < 0) {
        /* Defensive, and the algebra says it cannot be reached: getting here
       * needs qa === 0 with qb < 0, and qa is a sum of squares that is zero
       * only for a zero length segment, which the caller has already dealt
       * with. Kept rather than deleted so a future change to the quadratic
       * above does not silently lose the linear case, but do not go hunting
       * for the input that runs it. */
        const root = (1 - qc) / qb;
        if (root >= t0 && root <= t1) {
          return root;
        }
      }
    }
    return -1;
  }

  /*
   * Earliest parameter t in [0, 1] at which the travel segment p + t*d comes
   * within reach of capsule i, or -1. Closed form: a capsule is exactly the
   * union of two full cap spheres and a finite cylinder, and the first
   * contact with a union is the earliest of the first contacts with its
   * parts. Each part is a quadratic in t; the finite cylinder additionally
   * intersects its radial-contact interval with the interval where the
   * contact point's axial projection lies on the segment, both closed form.
   * A contact that is already true at t = 0 returns 0.
   */
  capsuleEarliestT(i, px, py, pz, dx, dy, dz, a, reachSq) {
    const ex = this.fbx[i] - this.fax[i];
    const ey = this.fby[i] - this.fay[i];
    const ez = this.fbz[i] - this.faz[i];
    const mx = px - this.fax[i];
    const my = py - this.fay[i];
    const mz = pz - this.faz[i];
    const ee = ex * ex + ey * ey + ez * ez;

    /* Start-inside: distance from p to the axis segment at t = 0. */
    {
      let u = 0;
      if (ee > 1e-12) {
        u = (ex * mx + ey * my + ez * mz) / ee;
        u = clamp01(u);
      }
      const gx = mx - ex * u;
      const gy = my - ey * u;
      const gz = mz - ez * u;
      if (gx * gx + gy * gy + gz * gz <= reachSq) {
        return 0;
      }
    }
    if (a <= 1e-12) {
      return -1;
    }

    let best = -1;

    /* Cap spheres at both ends: |m' + t d|^2 = reachSq, m' measured from the
     * cap centre. end 0 is fa, end 1 is fb. */
    for (let end = 0; end < 2; end += 1) {
      const cx = end === 0 ? mx : px - this.fbx[i];
      const cy = end === 0 ? my : py - this.fby[i];
      const cz = end === 0 ? mz : pz - this.fbz[i];
      const qb = 2 * (dx * cx + dy * cy + dz * cz);
      const qc = cx * cx + cy * cy + cz * cz - reachSq;
      const disc = qb * qb - 4 * a * qc;
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        let tEnter = (-qb - sq) / (2 * a);
        const tExit = (-qb + sq) / (2 * a);
        if (tEnter < 0) {
          tEnter = 0;
        }
        if (tEnter <= 1 && tEnter <= tExit && (best < 0 || tEnter < best)) {
          best = tEnter;
        }
      }
    }

    /* Finite cylinder, only for a real segment. Radial contact:
     * |(m + t d) x e|^2 = reachSq * ee, quadratic in t. Axial validity:
     * u(t) = e . (m + t d) in [0, ee], linear in t. */
    if (ee > 1e-12) {
      const c0x = my * ez - mz * ey;
      const c0y = mz * ex - mx * ez;
      const c0z = mx * ey - my * ex;
      const c1x = dy * ez - dz * ey;
      const c1y = dz * ex - dx * ez;
      const c1z = dx * ey - dy * ex;
      const qa = c1x * c1x + c1y * c1y + c1z * c1z;
      const qb = 2 * (c0x * c1x + c0y * c1y + c0z * c1z);
      const qc = c0x * c0x + c0y * c0y + c0z * c0z - reachSq * ee;
      const em = ex * mx + ey * my + ez * mz;
      const ed = ex * dx + ey * dy + ez * dz;
      let r0 = -Infinity;
      let r1 = Infinity;
      let radialOk = true;
      if (qa > 1e-12) {
        const disc = qb * qb - 4 * qa * qc;
        if (disc < 0) {
          radialOk = false;
        } else {
          const sq = Math.sqrt(disc);
          r0 = (-qb - sq) / (2 * qa);
          r1 = (-qb + sq) / (2 * qa);
        }
      } else if (qc > 0) {
        /* Travel parallel to the axis and outside the radius: the side of
         * the cylinder is never touched, only the caps can be. */
        radialOk = false;
      }
      if (radialOk) {
        let u0 = -Infinity;
        let u1 = Infinity;
        let axialOk = true;
        if (ed > 1e-12 || ed < -1e-12) {
          const ta = (0 - em) / ed;
          const tb = (ee - em) / ed;
          u0 = ta < tb ? ta : tb;
          u1 = ta < tb ? tb : ta;
        } else if (em < 0 || em > ee) {
          axialOk = false;
        }
        if (axialOk) {
          let tEnter = r0 > u0 ? r0 : u0;
          const tExit = (r1 < u1 ? r1 : u1) < 1 ? (r1 < u1 ? r1 : u1) : 1;
          if (tEnter < 0) {
            tEnter = 0;
          }
          if (tEnter <= tExit && tEnter <= 1 && (best < 0 || tEnter < best)) {
            best = tEnter;
          }
        }
      }
    }
    return best;
  }

  /*
   * The travel parameter s in [0, 1] at which the segment p + s*d comes
   * closest to capsule i's axis segment. The classical closest pair of two
   * segments, closed form. Used to pick the direction for the ellipsoid
   * support refinement.
   */
  closestApproachS(i, px, py, pz, d1x, d1y, d1z, a) {
    const d2x = this.fbx[i] - this.fax[i];
    const d2y = this.fby[i] - this.fay[i];
    const d2z = this.fbz[i] - this.faz[i];
    const rx = px - this.fax[i];
    const ry = py - this.fay[i];
    const rz = pz - this.faz[i];
    const e = d2x * d2x + d2y * d2y + d2z * d2z;
    const fdot = d2x * rx + d2y * ry + d2z * rz;
    const c = d1x * rx + d1y * ry + d1z * rz;
    let s = 0;
    if (a <= 1e-12) {
      return 0;
    }
    if (e <= 1e-12) {
      return clamp01(-c / a);
    }
    const b = d1x * d2x + d1y * d2y + d1z * d2z;
    const denom = a * e - b * b;
    s = denom !== 0 ? clamp01((b * fdot - c * e) / denom) : 0;
    let t = (b * s + fdot) / e;
    if (t < 0) {
      s = clamp01(-c / a);
    } else if (t > 1) {
      s = clamp01((b - c) / a);
    }
    return s;
  }

  /*
   * THE GAP TO THE NEAREST SOLID at a point, in metres, or Infinity if
   * nothing is within `maxR`.
   *
   * `hit()` cannot answer this and it was tried: it is a SWEPT test that
   * reports the first thing the travel touches, so a stationary query
   * returns a hit with `hitPen` of zero and the caller reads the query
   * radius back as the distance. Measured against the training field's
   * wall, a point 0.1 m off its face came back as 2.0 m and a point 0.3 m
   * off it came back as nothing at all. A proximity test needs a distance,
   * and a distance is a different question from an intersection.
   *
   * Wall Ride and Reverse Wall Ride are the reason it exists: neither
   * touches the wall, so no contact fires, and their rotation signature, a
   * quarter roll out and a quarter roll back, is also what banking round a
   * corner looks like. The wall is the whole trick.
   *
   * Exact for both primitives and allocation free. A capsule's gap is the
   * length of the perpendicular from its axis less its radius; a box's is
   * the length of the componentwise outside vector, which is zero inside
   * it. The broadphase walk is the same grid `hit()` uses.
   */
  gapAt(px, py, pz, maxR) {
    if (!this.built) {
      return Infinity;
    }
    this.queryId += 1;
    const id = this.queryId;
    const pad = maxR + this.maxR;
    const cx0 = clampCell(Math.floor((px - pad) / CELL));
    const cx1 = clampCell(Math.floor((px + pad) / CELL));
    const cz0 = clampCell(Math.floor((pz - pad) / CELL));
    const cz1 = clampCell(Math.floor((pz + pad) / CELL));
    let best = Infinity;
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const bucket = this.grid.get((cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF));
        if (bucket === undefined) {
          continue;
        }
        for (let bi = 0; bi < bucket.length; bi += 1) {
          const i = bucket[bi];
          if (this.stamp[i] === id) {
            continue;
          }
          this.stamp[i] = id;
          let gap;
          if (this.fbox[i]) {
            /* Outside vector, componentwise. Zero on every axis means the
             * point is inside the box, which is a gap of zero. */
            const ox = Math.max(this.fax[i] - px, 0, px - this.fbx[i]);
            const oy = Math.max(this.fay[i] - py, 0, py - this.fby[i]);
            const oz = Math.max(this.faz[i] - pz, 0, pz - this.fbz[i]);
            gap = Math.sqrt(ox * ox + oy * oy + oz * oz);
          } else {
            this.axisToPoint(i, px, py, pz);
            const d = Math.sqrt(this.nx * this.nx + this.ny * this.ny + this.nz * this.nz);
            gap = d - this.fr[i];
          }
          if (gap < best) {
            best = gap < 0 ? 0 : gap;
          }
        }
      }
    }
    return best <= maxR ? best : Infinity;
  }

  /*
   * THE TOP OF THE BOX UNDER A POINT: the highest static box whose footprint
   * holds (px, pz) and whose top is no higher than fromY + step, or -Infinity.
   *
   * A set down needs to know a roof is somewhere to stand, and the city's
   * heightAt answers only for its platforms: under an ordinary building it
   * returns the street. Since 2026-09-24 the plant treats any box top under
   * the CG as ground, so a crash on a roof is common, and the set down that
   * follows it went back to the start line from the middle of a shop's roof
   * and to the street from its edges. This is the shell's side of the same
   * fact. Boxes are filed by their centres, so the walk pads by the largest,
   * the way gapAt does.
   */
  topAt(px, pz, fromY, step) {
    if (!this.built) {
      return -Infinity;
    }
    this.queryId += 1;
    const id = this.queryId;
    const pad = this.maxR;
    const cx0 = clampCell(Math.floor((px - pad) / CELL));
    const cx1 = clampCell(Math.floor((px + pad) / CELL));
    const cz0 = clampCell(Math.floor((pz - pad) / CELL));
    const cz1 = clampCell(Math.floor((pz + pad) / CELL));
    const ceiling = fromY + step;
    let best = -Infinity;
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const bucket = this.grid.get((cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF));
        if (bucket === undefined) {
          continue;
        }
        for (let bi = 0; bi < bucket.length; bi += 1) {
          const i = bucket[bi];
          if (this.stamp[i] === id) {
            continue;
          }
          this.stamp[i] = id;
          if (!this.fbox[i] || px < this.fax[i] || px > this.fbx[i] || pz < this.faz[i] || pz > this.fbz[i]) {
            continue;
          }
          const top = this.fby[i];
          if (top <= ceiling && top > best) {
            best = top;
          }
        }
      }
    }
    return best;
  }

  /*
   * THE NEAREST SOLID'S OWN DIRECTION, and where its middle is.
   *
   * gapAt answers "is there something there", which is enough to say a trick
   * had an object in it. It is not enough to say WHAT the craft did around
   * that object, and the reason is measured rather than argued: flown with
   * the sticks, a Matty Flip's path does not stay in one plane. The craft
   * yaws through the dive, so the raw turning of its path is not the half
   * turn a judge sees, while the SAME flight measured as winding about the
   * rail's own axis is a clean half lap. Projecting onto the object's
   * direction is what throws the heading wander away, because heading wander
   * is turning about world up and a rail is horizontal.
   *
   * So this reports, for the nearest solid within maxR: how far away it is,
   * which way it runs, and the point on its own centre line nearest the
   * query. A capsule runs along its segment, which is what a capsule IS. A
   * box runs along its longest dimension, which for a rail, a coping, a
   * parapet or a roof edge is the edge a pilot loops around, and for a post
   * is the post.
   *
   * Written into fields rather than returned as an object, the way
   * axisToPoint is, because this file allocates nothing that a query path
   * can reach. Returns whether anything was found.
   */
  axisAt(px, py, pz, maxR) {
    this.axisFound = false;
    this.axisGap = Infinity;
    if (!this.built) {
      return false;
    }
    this.queryId += 1;
    const id = this.queryId;
    const pad = maxR + this.maxR;
    const cx0 = clampCell(Math.floor((px - pad) / CELL));
    const cx1 = clampCell(Math.floor((px + pad) / CELL));
    const cz0 = clampCell(Math.floor((pz - pad) / CELL));
    const cz1 = clampCell(Math.floor((pz + pad) / CELL));
    let best = Infinity;
    let bestI = -1;
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const bucket = this.grid.get((cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF));
        if (bucket === undefined) {
          continue;
        }
        for (let bi = 0; bi < bucket.length; bi += 1) {
          const i = bucket[bi];
          if (this.stamp[i] === id) {
            continue;
          }
          this.stamp[i] = id;
          let gap;
          if (this.fbox[i]) {
            const ox = Math.max(this.fax[i] - px, 0, px - this.fbx[i]);
            const oy = Math.max(this.fay[i] - py, 0, py - this.fby[i]);
            const oz = Math.max(this.faz[i] - pz, 0, pz - this.fbz[i]);
            gap = Math.sqrt(ox * ox + oy * oy + oz * oz);
          } else {
            this.axisToPoint(i, px, py, pz);
            const d = Math.sqrt(this.nx * this.nx + this.ny * this.ny + this.nz * this.nz);
            gap = d - this.fr[i];
          }
          if (gap < best) {
            best = gap < 0 ? 0 : gap;
            bestI = i;
          }
        }
      }
    }
    if (bestI < 0 || best > maxR) {
      return false;
    }
    this.axisFound = true;
    this.axisGap = best;
    if (this.fbox[bestI]) {
      /* The longest dimension is the direction; the centre line runs through
       * the box along it, and the nearest point on that line is the query's
       * own coordinate clamped to the box's extent. */
      const w = this.fbx[bestI] - this.fax[bestI];
      const h = this.fby[bestI] - this.fay[bestI];
      const d = this.fbz[bestI] - this.faz[bestI];
      const mx = (this.fax[bestI] + this.fbx[bestI]) * 0.5;
      const my = (this.fay[bestI] + this.fby[bestI]) * 0.5;
      const mz = (this.faz[bestI] + this.fbz[bestI]) * 0.5;
      if (w >= h && w >= d) {
        this.axisDx = 1;
        this.axisDy = 0;
        this.axisDz = 0;
        this.axisCx = px < this.fax[bestI] ? this.fax[bestI]
          : (px > this.fbx[bestI] ? this.fbx[bestI] : px);
        this.axisCy = my;
        this.axisCz = mz;
      } else if (h >= w && h >= d) {
        this.axisDx = 0;
        this.axisDy = 1;
        this.axisDz = 0;
        this.axisCx = mx;
        this.axisCy = py < this.fay[bestI] ? this.fay[bestI]
          : (py > this.fby[bestI] ? this.fby[bestI] : py);
        this.axisCz = mz;
      } else {
        this.axisDx = 0;
        this.axisDy = 0;
        this.axisDz = 1;
        this.axisCx = mx;
        this.axisCy = my;
        this.axisCz = pz < this.faz[bestI] ? this.faz[bestI]
          : (pz > this.fbz[bestI] ? this.fbz[bestI] : pz);
      }
      return true;
    }
    const ex = this.fbx[bestI] - this.fax[bestI];
    const ey = this.fby[bestI] - this.fay[bestI];
    const ez = this.fbz[bestI] - this.faz[bestI];
    const el = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (!(el > 1e-9)) {
      /* A sphere has no direction. Say so rather than inventing one. */
      this.axisFound = false;
      return false;
    }
    this.axisDx = ex / el;
    this.axisDy = ey / el;
    this.axisDz = ez / el;
    let u = ((px - this.fax[bestI]) * ex + (py - this.fay[bestI]) * ey
      + (pz - this.faz[bestI]) * ez) / (el * el);
    u = clamp01(u);
    this.axisCx = this.fax[bestI] + ex * u;
    this.axisCy = this.fay[bestI] + ey * u;
    this.axisCz = this.faz[bestI] + ez * u;
    return true;
  }

  /*
   * Compute the vector from capsule i's axis to the point (cx, cy, cz),
   * into this.nx/ny/nz. This is the contact normal direction when the point
   * is a contact. Allocation free; scalar fields, not an object.
   */
  axisToPoint(i, cx, cy, cz) {
    const ex = this.fbx[i] - this.fax[i];
    const ey = this.fby[i] - this.fay[i];
    const ez = this.fbz[i] - this.faz[i];
    const ee = ex * ex + ey * ey + ez * ez;
    const mx = cx - this.fax[i];
    const my = cy - this.fay[i];
    const mz = cz - this.faz[i];
    let u = 0;
    if (ee > 1e-12) {
      u = clamp01((ex * mx + ey * my + ez * mz) / ee);
    }
    this.nx = mx - ex * u;
    this.ny = my - ey * u;
    this.nz = mz - ez * u;
  }

  /*
   * Write hitNx/hitNy/hitNz as a unit vector pointing out of the obstacle,
   * and hitNormalDot as the absolute cosine against travel (d1x,d1y,d1z).
   * A degenerate normal falls back to -travel so a bounce still has a
   * direction. Allocation free.
   */
  finishHitNormal(nx, ny, nz, d1x, d1y, d1z) {
    let nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
    const tl = Math.sqrt(d1x * d1x + d1y * d1y + d1z * d1z);
    if (nl <= 1e-9) {
      if (tl <= 1e-9) {
        this.hitNx = 0;
        this.hitNy = 1;
        this.hitNz = 0;
        this.hitNormalDot = 1;
        return;
      }
      nx = -d1x;
      ny = -d1y;
      nz = -d1z;
      nl = tl;
    }
    const inv = 1 / nl;
    nx *= inv;
    ny *= inv;
    nz *= inv;
    if (tl > 1e-9) {
      const along = d1x * nx + d1y * ny + d1z * nz;
      this.hitNormalDot = along < 0 ? -along / tl : along / tl;
      /* A buried centre already has an outward nearest-face. Flipping that
       * to oppose travel pushes the hull deeper and is the pose glitch.
       *
       * hitOverlap counts here for the same reason hitPen does. It is a
       * depth the caller will push the hull along this normal by, and a
       * depth applied along a flipped normal drives the craft INTO the face
       * rather than off it. The guard only knew about the centre-inside
       * depth because that was the only one this file reported. */
      if (along > 0 && this.hitPen <= 0 && this.hitOverlap <= 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    } else {
      this.hitNormalDot = 1;
    }
    this.hitNx = nx;
    this.hitNy = ny;
    this.hitNz = nz;
  }

  /*
   * Did the craft, travelling from p to q, touch anything? The craft is the
   * four prop discs at the motors: horizontally an X that yaws with the
   * airframe, vertically vh through the body. aqX..aqW is that attitude in
   * world space (Three.js Y-up). Omit it and the query is an identity-yaw
   * pancake, 0.141 m to a wall the quad meets square-on. CRAFT_WORLD_R stays
   * the published swept diagonal; check 15 reads that, not this shape.
   *
   * Exact for boxes (the slab walk is weighted per axis). For capsules the
   * first pass sweeps the conservative CRAFT_WORLD_R sphere, then the reach is
   * re-solved once with the four-disc support along the contact
   * direction, which is exact when the contact direction at the refined
   * parameter matches the first pass and a few millimetres conservative
   * when it rotates between the two, measured in the fuzz harness.
   *
   * Every candidate in the padded cell range is tested and the one with the
   * smallest contact parameter wins. It used to return the first collider
   * found in GRID SCAN ORDER, which meant that when two solid things sat in
   * one frame's travel, the reported one was whichever cell the broadphase
   * happened to reach first: a gate upright clipped at t = 0.85 could
   * swallow a tree hit at t = 0.15, and since graze against crash is
   * decided from the reported collider's kind and normal, the craft flew on
   * through the tree.
   */
  hit(px, py, pz, qx, qy, qz, vh = CRAFT_WORLD_R, aqX = 0, aqY = 0, aqZ = 0, aqW = 1,
    vOff = 0) {
    this.hitIndex = -1;
    this.hitKind = -1;
    this.hitNormalDot = 0;
    this.hitT = -1;
    this.hitNx = 0;
    this.hitNy = 0;
    this.hitNz = 0;
    this.hitPen = 0;
    this.hitOverlap = 0;
    this.hitMoving = -1;
    if (!this.built) {
      return -1;
    }
    /*
     * A query that is not a number cannot touch anything, and asking costs
     * the tab. Math.floor(Infinity / CELL) is Infinity, and `cx += 1` never
     * advances past it, so the cell walk below would spin forever with the
     * main thread in it: the page stops responding and the browser offers
     * to kill it. That is not a hypothetical. A quad handed an unbounded
     * impulse reaches 1e266 in six 1 ms steps and NaN in seven, so the
     * frame that catches it is holding either the infinity or the number
     * just short of it. Both are answered here.
     */
    if (
      !Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)
      || !Number.isFinite(qx) || !Number.isFinite(qy) || !Number.isFinite(qz)
    ) {
      return -1;
    }
    this.queryId += 1;
    const id = this.queryId;

    /* Body axes from the world quaternion. Identity is a level quad
     * pointing world -Z, motors on the diagonals of XZ.
     *
     * These are derived BEFORE the broadphase bounds because the hull's
     * centre is not the craft's centre and the offset between them is along
     * the body up axis, so the segment this query actually sweeps is not
     * known until the axes are. The block moved up, nothing in it changed. */
    const qxx = aqX * aqX;
    const qyy = aqY * aqY;
    const qzz = aqZ * aqZ;
    const qxy = aqX * aqY;
    const qxz = aqX * aqZ;
    const qyz = aqY * aqZ;
    const qwx = aqW * aqX;
    const qwy = aqW * aqY;
    const qwz = aqW * aqZ;
    const exx = 1 - 2 * (qyy + qzz);
    const exy = 2 * (qxy + qwz);
    const exz = 2 * (qxz - qwy);
    const ux = 2 * (qxy - qwz);
    const uy = 1 - 2 * (qxx + qzz);
    const uz = 2 * (qyz + qwx);
    const ezx = 2 * (qxz + qwy);
    const ezy = 2 * (qyz - qwx);
    const ezz = 1 - 2 * (qxx + qyy);
    const crx = clampRadius(discSupport(1, 0, 0, exx, exy, exz, ezx, ezy, ezz, ux, uy, uz));
    const crz = clampRadius(discSupport(0, 0, 1, exx, exy, exz, ezx, ezy, ezz, ux, uy, uz));

    /*
     * THE HULL'S CENTRE, WHICH IS NOT THE CRAFT'S CENTRE.
     *
     * vOff is how far along the craft's own up axis the swept ellipsoid sits
     * relative to the CG the caller hands us, so the whole segment shifts by
     * vOff times the body up axis and every test below runs on the hull
     * rather than on the origin the state block happens to use.
     *
     * The caller is not troubled by this and does not have to unwind it. A
     * constant translation of both endpoints leaves the travel direction and
     * its length alone, so hitT is the SAME parameter on the caller's own
     * segment that it always was, and interpolating the craft's centre at
     * that t still lands on the pose at first contact. The normal, the
     * penetration and the overlap are world quantities and do not care which
     * point on the rigid body we called the origin.
     *
     * interiorOfHit and crossedHit are NOT offset and that is deliberate, not
     * an omission. Both answer questions about the CRAFT'S CENTRE: is the
     * centre inside a solid, did the centre go in one face and out the far
     * one. That is the clip watch's own rule, the one CLIP_CENTER_EPS is
     * named for, and shifting them to the hull's centroid would quietly
     * change what "buried" and "punched through" mean.
     */
    if (vOff !== 0) {
      px += ux * vOff;
      py += uy * vOff;
      pz += uz * vOff;
      qx += ux * vOff;
      qy += uy * vOff;
      qz += uz * vOff;
    }

    const pad = CRAFT_WORLD_R + this.maxR;
    const cx0 = clampCell(Math.floor((Math.min(px, qx) - pad) / CELL));
    const cx1 = clampCell(Math.floor((Math.max(px, qx) + pad) / CELL));
    const cz0 = clampCell(Math.floor((Math.min(pz, qz) - pad) / CELL));
    const cz1 = clampCell(Math.floor((Math.max(pz, qz) + pad) / CELL));
    let candidates = 0;

    /* The travel segment, as d1 = q - p. */
    const d1x = qx - px;
    const d1y = qy - py;
    const d1z = qz - pz;
    const a = d1x * d1x + d1y * d1y + d1z * d1z;

    let bestT = Infinity;
    let bestI = -1;

    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const bucket = this.grid.get((cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF));
        if (bucket === undefined) {
          continue;
        }
        for (let bi = 0; bi < bucket.length; bi += 1) {
          const i = bucket[bi];
          if (this.stamp[i] === id) {
            continue;
          }
          this.stamp[i] = id;
          candidates += 1;

          if (this.fbox[i]) {
            /* Cheap rejection first: the segment against the box grown by
             * CRAFT_WORLD_R. The grown box contains the true Minkowski sum of
             * the box and the ellipsoid (vh <= CRAFT_WORLD_R), so a miss here is a
             * real miss and the exact test never runs for the thousands of
             * walls a city query sweeps past. */
            const gx0 = this.fax[i] - CRAFT_WORLD_R;
            const gy0 = this.fay[i] - CRAFT_WORLD_R;
            const gz0 = this.faz[i] - CRAFT_WORLD_R;
            const gx1 = this.fbx[i] + CRAFT_WORLD_R;
            const gy1 = this.fby[i] + CRAFT_WORLD_R;
            const gz1 = this.fbz[i] + CRAFT_WORLD_R;
            if (
              (px < gx0 && qx < gx0) || (px > gx1 && qx > gx1) ||
              (py < gy0 && qy < gy0) || (py > gy1 && qy > gy1) ||
              (pz < gz0 && qz < gz0) || (pz > gz1 && qz > gz1)
            ) {
              continue;
            }
            const t = this.boxEarliestT(i, px, py, pz, d1x, d1y, d1z, crx, vh, crz);
            if (t >= 0 && t < bestT) {
              bestT = t;
              bestI = i;
            }
          } else {
            const reach = this.fr[i] + CRAFT_WORLD_R;
            let t = this.capsuleEarliestT(i, px, py, pz, d1x, d1y, d1z, a, reach * reach);
            if (t >= 0) {
              /*
               * Support refinement: the conservative sphere touched; ask
               * whether the X does. Closest approach, not first sphere
               * contact: passing level under a tube, the sphere first
               * touches while the approach is still mostly horizontal.
               * Four-disc support along that direction, and vh when the
               * contact is more vertical than the X is thick.
               */
              const sCA = this.closestApproachS(i, px, py, pz, d1x, d1y, d1z, a);
              this.axisToPoint(i, px + d1x * sCA, py + d1y * sCA, pz + d1z * sCA);
              const nx = this.nx;
              const ny = this.ny;
              const nz = this.nz;
              const nl2 = nx * nx + ny * ny + nz * nz;
              if (nl2 > 1e-18) {
                let cr = discSupport(nx, ny, nz, exx, exy, exz, ezx, ezy, ezz, ux, uy, uz);
                const nyAbs = Math.abs(ny) / Math.sqrt(nl2);
                if (vh * nyAbs > cr) {
                  cr = vh * nyAbs;
                }
                if (cr > CRAFT_WORLD_R) {
                  cr = CRAFT_WORLD_R;
                }
                const reach2 = this.fr[i] + cr;
                if (reach2 < reach - 1e-9) {
                  t = this.capsuleEarliestT(i, px, py, pz, d1x, d1y, d1z, a, reach2 * reach2);
                }
              }
            }
            if (t >= 0 && t < bestT) {
              bestT = t;
              bestI = i;
            }
          }
        }
      }
    }

    /*
     * The moving boxes, in each one's OWN frame. Subtracting the box's
     * previous centre from the start of the travel and its current centre
     * from the end turns "a box moving past a moving craft" into "a static
     * box at the origin and a craft travelling the relative path", which the
     * same slab walk answers exactly. bestMoving is kept separate from bestI
     * so the static branch below can stay exactly as it was.
     */
    let bestMoving = -1;
    for (let i = 0; i < this.movingCount; i += 1) {
      const hx = this.movingHx[i];
      const hy = this.movingHy[i];
      const hz = this.movingHz[i];
      const rpx = px - this.movingPx[i];
      const rpy = py - this.movingPy[i];
      const rpz = pz - this.movingPz[i];
      const rqx = qx - this.movingCx[i];
      const rqy = qy - this.movingCy[i];
      const rqz = qz - this.movingCz[i];
      const t = this.boxSlabWalk(
        -hx, -hy, -hz, hx, hy, hz,
        rpx, rpy, rpz,
        rqx - rpx, rqy - rpy, rqz - rpz,
        crx, vh, crz,
      );
      if (t >= 0 && t < bestT) {
        bestT = t;
        bestMoving = i;
        bestI = -1;
      }
    }

    this.lastCandidates = candidates;
    this.queries += 1;
    this.candidateTotal += candidates;
    if (bestMoving >= 0) {
      /* Contact normal in the box's frame, which is the same direction in
       * world space because a moving box is axis aligned and never rotates. */
      const hx = this.movingHx[bestMoving];
      const hy = this.movingHy[bestMoving];
      const hz = this.movingHz[bestMoving];
      const rpx = px - this.movingPx[bestMoving];
      const rpy = py - this.movingPy[bestMoving];
      const rpz = pz - this.movingPz[bestMoving];
      const rdx = (qx - this.movingCx[bestMoving]) - rpx;
      const rdy = (qy - this.movingCy[bestMoving]) - rpy;
      const rdz = (qz - this.movingCz[bestMoving]) - rpz;
      const cxp = rpx + rdx * bestT;
      const cyp = rpy + rdy * bestT;
      const czp = rpz + rdz * bestT;
      let nx = cxp < -hx ? cxp + hx : cxp > hx ? cxp - hx : 0;
      let ny = cyp < -hy ? cyp + hy : cyp > hy ? cyp - hy : 0;
      let nz = czp < -hz ? czp + hz : czp > hz ? czp - hz : 0;
      this.hitIndex = -1;
      this.hitKind = this.movingKind[bestMoving];
      this.hitT = bestT;
      this.hitMoving = bestMoving;
      /*
       * A MOVING BOX REPORTED NO DEPTH OF ANY KIND, and the consequence was
       * written down and left: a craft inside a train car took a full
       * impulse on each of the pass's four retries, because the shell's
       * buried branch can only fire on a number this branch never wrote.
       * The overlap is the same ellipsoid question as a static face, and a
       * centre through the car's side is the same nearest-face exit.
       */
      if (nx === 0 && ny === 0 && nz === 0) {
        const dx0 = cxp + hx;
        const dx1 = hx - cxp;
        const dy0 = cyp + hy;
        const dy1 = hy - cyp;
        const dz0 = czp + hz;
        const dz1 = hz - czp;
        /*
         * AND THE WAY OUT, which the first version of this block computed a
         * depth for and then did not point anywhere. A depth with no normal
         * is worse than neither: finishHitNormal falls back to the reverse
         * of the travel when it is handed a zero vector, so the shell would
         * have pushed the craft a metre and a half back along the car rather
         * than out through its side. The nearest face is both the distance
         * and the direction, exactly as the static branch has it.
         */
        let best = dx0;
        let rAxis = crx;
        nx = -1;
        ny = 0;
        nz = 0;
        if (dx1 < best) { best = dx1; rAxis = crx; nx = 1; ny = 0; nz = 0; }
        if (dy0 < best) { best = dy0; rAxis = vh; nx = 0; ny = -1; nz = 0; }
        if (dy1 < best) { best = dy1; rAxis = vh; nx = 0; ny = 1; nz = 0; }
        if (dz0 < best) { best = dz0; rAxis = crz; nx = 0; ny = 0; nz = -1; }
        if (dz1 < best) { best = dz1; rAxis = crz; nx = 0; ny = 0; nz = 1; }
        this.hitPen = best + rAxis;
        if (this.hitPen > 8) {
          this.hitPen = 8;
        }
      } else {
        this.hitOverlap = ellipsoidPen(nx, ny, nz, crx, vh, crz);
        if (this.hitOverlap > 8) {
          this.hitOverlap = 8;
        }
      }
      this.finishHitNormal(nx, ny, nz, rdx, rdy, rdz);
      return this.hitKind;
    }
    if (bestI < 0) {
      return -1;
    }

    this.hitIndex = bestI;
    this.hitKind = this.fkind[bestI];
    this.hitT = bestT;
    this.hitMoving = -1;
    /* Contact normal at the earliest contact point. For a box it is the per
     * axis overhang; for a capsule it is the vector from the axis's closest
     * point to the contact point. A degenerate zero length contact counts as
     * head on, so it can never soften a real crash.
     *
     * INSIDE A BOX the overhang is zero on every axis, and the old path
     * fell back to -travel plus 8 mm of gap. That does not exit a tree
     * hull the craft has already tunneled into, so the next frame is
     * still inside, the fallback normal flips, and the pose glitches.
     * Nearest-face plus the ellipsoid semi-axis is the actual way out,
     * reported as hitPen so the host can depenetrate in one step. */
    const cxp = px + d1x * bestT;
    const cyp = py + d1y * bestT;
    const czp = pz + d1z * bestT;
    let nx;
    let ny;
    let nz;
    this.hitPen = 0;
    this.hitOverlap = 0;
    if (this.fbox[bestI]) {
      nx = cxp < this.fax[bestI] ? cxp - this.fax[bestI] : cxp > this.fbx[bestI] ? cxp - this.fbx[bestI] : 0;
      ny = cyp < this.fay[bestI] ? cyp - this.fay[bestI] : cyp > this.fby[bestI] ? cyp - this.fby[bestI] : 0;
      nz = czp < this.faz[bestI] ? czp - this.faz[bestI] : czp > this.fbz[bestI] ? czp - this.fbz[bestI] : 0;
      if (nx === 0 && ny === 0 && nz === 0) {
        const dx0 = cxp - this.fax[bestI];
        const dx1 = this.fbx[bestI] - cxp;
        const dy0 = cyp - this.fay[bestI];
        const dy1 = this.fby[bestI] - cyp;
        const dz0 = czp - this.faz[bestI];
        const dz1 = this.fbz[bestI] - czp;
        let best = dx0;
        nx = -1;
        ny = 0;
        nz = 0;
        let rAxis = crx;
        if (dx1 < best) {
          best = dx1;
          nx = 1;
          ny = 0;
          nz = 0;
          rAxis = crx;
        }
        if (dy0 < best) {
          best = dy0;
          nx = 0;
          ny = -1;
          nz = 0;
          rAxis = vh;
        }
        if (dy1 < best) {
          best = dy1;
          nx = 0;
          ny = 1;
          nz = 0;
          rAxis = vh;
        }
        if (dz0 < best) {
          best = dz0;
          nx = 0;
          ny = 0;
          nz = -1;
          rAxis = crz;
        }
        if (dz1 < best) {
          best = dz1;
          nx = 0;
          ny = 0;
          nz = 1;
          rAxis = crz;
        }
        this.hitPen = best + rAxis;
        if (this.hitPen > 8) {
          this.hitPen = 8;
        }
      } else {
        /* The centre is outside the face and the hull still overlaps it.
         * That is the ordinary wall contact, and it used to report nothing.
         * Reported as hitOverlap rather than as hitPen, because the two
         * answer different questions and one caller tells them apart: the
         * shell's buried branch means "the CENTRE is through the face, there
         * is no approach left to solve, just get out", and a hull overlap
         * with the centre outside is a contact that still has an impulse
         * owing. See ellipsoidPen. */
        this.hitOverlap = ellipsoidPen(nx, ny, nz, crx, vh, crz);
        if (this.hitOverlap > 8) {
          this.hitOverlap = 8;
        }
      }
    } else {
      this.axisToPoint(bestI, cxp, cyp, czp);
      nx = this.nx;
      ny = this.ny;
      nz = this.nz;
      const dist = Math.sqrt(nx * nx + ny * ny + nz * nz);
      let cr = discSupport(nx, ny, nz, exx, exy, exz, ezx, ezy, ezz, ux, uy, uz);
      const nyAbs = dist > 1e-18 ? Math.abs(ny) / dist : 1;
      if (vh * nyAbs > cr) {
        cr = vh * nyAbs;
      }
      if (cr > CRAFT_WORLD_R) {
        cr = CRAFT_WORLD_R;
      }
      const reach = this.fr[bestI] + cr;
      if (dist < reach) {
        this.hitPen = reach - dist;
        if (this.hitPen > 8) {
          this.hitPen = 8;
        }
        /* A capsule's hitPen has always BEEN the hull overlap: it is the
         * reach less the distance to the axis, not a depth of the centre.
         * Reported under both names so a caller that wants the overlap can
         * ask for it by name whatever primitive it hit. */
        this.hitOverlap = this.hitPen;
      }
    }
    this.finishHitNormal(nx, ny, nz, d1x, d1y, d1z);
    return this.hitKind;
  }

  /*
   * Signed depth of (x, y, z) into collider i. Positive means the POINT,
   * not the hull, is inside the solid. A surface bounce has the craft
   * centre outside (negative or zero) even while the props overlap.
   */
  interiorAt(i, x, y, z) {
    if (!this.built || i < 0 || i >= this.count) {
      return 0;
    }
    if (this.fbox[i]) {
      return boxPointInterior(
        this.fax[i], this.fay[i], this.faz[i],
        this.fbx[i], this.fby[i], this.fbz[i],
        x, y, z,
      );
    }
    this.axisToPoint(i, x, y, z);
    const d = Math.sqrt(this.nx * this.nx + this.ny * this.ny + this.nz * this.nz);
    return this.fr[i] - d;
  }

  /* Same number for whatever hit() last reported, static or moving. */
  interiorOfHit(x, y, z) {
    if (this.hitMoving >= 0) {
      const i = this.hitMoving;
      return boxPointInterior(
        this.movingCx[i] - this.movingHx[i],
        this.movingCy[i] - this.movingHy[i],
        this.movingCz[i] - this.movingHz[i],
        this.movingCx[i] + this.movingHx[i],
        this.movingCy[i] + this.movingHy[i],
        this.movingCz[i] + this.movingHz[i],
        x, y, z,
      );
    }
    if (this.hitIndex < 0) {
      return 0;
    }
    return this.interiorAt(this.hitIndex, x, y, z);
  }

  /*
   * Did the segment from a to b go in one face and out the opposite?
   * A bounce from outside has both ends on the SAME side. Flying over
   * a wall, along it, or past a pole does not count: opposite-face
   * ends still have to actually hit the solid, because a long chord's
   * midpoint often misses a thin slab. Used after bounce: if the craft
   * is still on the far side, the eject went the wrong way.
   */
  crossedStatic(i, ax, ay, az, bx, by, bz) {
    if (!this.built || i < 0 || i >= this.count) {
      return false;
    }
    if (this.fbox[i]) {
      if (!boxOppositeSides(
        this.fax[i], this.fay[i], this.faz[i],
        this.fbx[i], this.fby[i], this.fbz[i],
        ax, ay, az, bx, by, bz,
      )) {
        return false;
      }
      return segmentHitsAabb(
        this.fax[i], this.fay[i], this.faz[i],
        this.fbx[i], this.fby[i], this.fbz[i],
        ax, ay, az, bx, by, bz,
      );
    }
    if (this.interiorAt(i, ax, ay, az) >= 0 || this.interiorAt(i, bx, by, bz) >= 0) {
      return false;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const a = dx * dx + dy * dy + dz * dz;
    if (a <= 1e-18) {
      return false;
    }
    const s = this.closestApproachS(i, ax, ay, az, dx, dy, dz, a);
    this.axisToPoint(i, ax + dx * s, ay + dy * s, az + dz * s);
    const d = Math.sqrt(this.nx * this.nx + this.ny * this.ny + this.nz * this.nz);
    return this.fr[i] - d > CLIP_CENTER_EPS;
  }

  crossedMoving(i, ax, ay, az, bx, by, bz) {
    if (i < 0 || i >= this.movingCount) {
      return false;
    }
    const x0 = this.movingCx[i] - this.movingHx[i];
    const y0 = this.movingCy[i] - this.movingHy[i];
    const z0 = this.movingCz[i] - this.movingHz[i];
    const x1 = this.movingCx[i] + this.movingHx[i];
    const y1 = this.movingCy[i] + this.movingHy[i];
    const z1 = this.movingCz[i] + this.movingHz[i];
    if (!boxOppositeSides(x0, y0, z0, x1, y1, z1, ax, ay, az, bx, by, bz)) {
      return false;
    }
    return segmentHitsAabb(x0, y0, z0, x1, y1, z1, ax, ay, az, bx, by, bz);
  }

  crossedHit(ax, ay, az, bx, by, bz) {
    if (this.hitMoving >= 0) {
      return this.crossedMoving(this.hitMoving, ax, ay, az, bx, by, bz);
    }
    return this.crossedStatic(this.hitIndex, ax, ay, az, bx, by, bz);
  }

  /*
   * Does the straight line from a to b go THROUGH any solid at all? The
   * same per solid rule as crossedStatic and crossedMoving, in one face and
   * out of the opposite one, asked of every collider the line could reach.
   * An end that sits inside a solid does not count as crossing it, which is
   * right for its one caller: the crash recovery, digging a craft out.
   *
   * It exists because a spot can be clear and still be on the wrong side of
   * something. A craft pinned under a room's ceiling once found clear air
   * 0.6 m above itself, which was on top of the roof; a craft stuck in a
   * wall has a street on both sides of it. See findRestSpot.
   */
  segmentCrossesAny(ax, ay, az, bx, by, bz) {
    if (!this.built) {
      return false;
    }
    if (
      !Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)
      || !Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz)
    ) {
      return false;
    }
    this.queryId += 1;
    const id = this.queryId;
    const pad = this.maxR;
    const cx0 = clampCell(Math.floor((Math.min(ax, bx) - pad) / CELL));
    const cx1 = clampCell(Math.floor((Math.max(ax, bx) + pad) / CELL));
    const cz0 = clampCell(Math.floor((Math.min(az, bz) - pad) / CELL));
    const cz1 = clampCell(Math.floor((Math.max(az, bz) + pad) / CELL));
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const bucket = this.grid.get((cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF));
        if (bucket === undefined) {
          continue;
        }
        for (let bi = 0; bi < bucket.length; bi += 1) {
          const i = bucket[bi];
          if (this.stamp[i] === id) {
            continue;
          }
          this.stamp[i] = id;
          if (this.crossedStatic(i, ax, ay, az, bx, by, bz)) {
            return true;
          }
        }
      }
    }
    for (let i = 0; i < this.movingCount; i += 1) {
      if (this.crossedMoving(i, ax, ay, az, bx, by, bz)) {
        return true;
      }
    }
    return false;
  }

  /*
   * THE EYE'S SWEEP: the earliest t in [0, 1] at which a ball of radius r,
   * moved from a to b, first touches any solid, static or moving, or -1 if
   * it touches none. 0 when it already touches at a.
   *
   * It exists for the predicted view (src/main.js, predictView): the FPV
   * camera is moved on by up to PREDICT_MAX_MS of travel, which at 20 m/s
   * is 0.33 m, more than the craft's own radius, so the eye could be drawn
   * past a wall face on the frame before the craft reaches it. hit() is the
   * craft's four prop discs and too fat for one eye; segmentCrossesAny
   * counts a solid only when the line goes out the far side, and an eye
   * that stops inside a wall never does. This is the plain question, a
   * point with the near plane's radius, answered by the same two closed
   * forms hit() uses (boxSlabWalk with an equal radius on every axis, and
   * capsuleEarliestT with the reach grown by r). It writes no hit state,
   * so it cannot disturb a caller of hit(), and nothing in the step loop
   * calls it: it is render only, once per drawn frame.
   */
  sweepPoint(ax, ay, az, bx, by, bz, r) {
    if (!this.built) {
      return -1;
    }
    if (
      !Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)
      || !Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz)
    ) {
      return -1;
    }
    this.queryId += 1;
    const id = this.queryId;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const a = dx * dx + dy * dy + dz * dz;
    const pad = r + this.maxR;
    const cx0 = clampCell(Math.floor((Math.min(ax, bx) - pad) / CELL));
    const cx1 = clampCell(Math.floor((Math.max(ax, bx) + pad) / CELL));
    const cz0 = clampCell(Math.floor((Math.min(az, bz) - pad) / CELL));
    const cz1 = clampCell(Math.floor((Math.max(az, bz) + pad) / CELL));
    let best = -1;
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        const bucket = this.grid.get((cx + GRID_HALF) * GRID_SPAN + (cz + GRID_HALF));
        if (bucket === undefined) {
          continue;
        }
        for (let bi = 0; bi < bucket.length; bi += 1) {
          const i = bucket[bi];
          if (this.stamp[i] === id) {
            continue;
          }
          this.stamp[i] = id;
          let t;
          if (this.fbox[i]) {
            t = this.boxEarliestT(i, ax, ay, az, dx, dy, dz, r, r, r);
          } else {
            const reach = this.fr[i] + r;
            t = this.capsuleEarliestT(i, ax, ay, az, dx, dy, dz, a, reach * reach);
          }
          if (t >= 0 && (best < 0 || t < best)) {
            best = t;
          }
        }
      }
    }
    for (let i = 0; i < this.movingCount; i += 1) {
      const hx = this.movingHx[i];
      const hy = this.movingHy[i];
      const hz = this.movingHz[i];
      const t = this.boxSlabWalk(
        -hx, -hy, -hz, hx, hy, hz,
        ax - this.movingCx[i], ay - this.movingCy[i], az - this.movingCz[i],
        dx, dy, dz, r, r, r,
      );
      if (t >= 0 && (best < 0 || t < best)) {
        best = t;
      }
    }
    return best;
  }

  kindName(k) {
    return KINDS[k] ?? 'none';
  }

  /* Harness reporting. Not called per frame, so an object here is fine. */
  stats() {
    const byKind = {};
    for (const name of KINDS) {
      byKind[name] = 0;
    }
    if (this.fkind) {
      for (let i = 0; i < this.fkind.length; i += 1) {
        byKind[KINDS[this.fkind[i]]] += 1;
      }
    }
    let boxes = 0;
    if (this.fbox) {
      for (let i = 0; i < this.fbox.length; i += 1) {
        boxes += this.fbox[i];
      }
    }
    return {
      count: this.count ?? 0,
      byKind,
      boxes,
      capsules: (this.count ?? 0) - boxes,
      cellSize: CELL,
      cells: this.grid ? this.grid.size : 0,
      maxRadius: this.maxR,
      craftRadius: CRAFT_WORLD_R,
      moving: this.movingCount,
      queries: this.queries,
      meanCandidatesPerQuery: this.queries ? this.candidateTotal / this.queries : 0,
      lastCandidates: this.lastCandidates,
    };
  }
}

/*
 * Ground contact, and whether the craft can perch.
 *
 * The simulator has no ground plane of its own: the verification harness
 * measures free air behaviour, so a plant with a floor in it could not be
 * checked against terminal velocity or a step response. The ground lives
 * in the shell, which raises sim_set_ground; the plant then applies a
 * rigid-body contact against the airframe hull every 1 ms step.
 *
 * There is no crash lockout. A blade into the grass, a side arrival, a
 * wall tap: all of them bounce, slide or roll, and the pilot flies out.
 * The only special case is a PERCH: upright, slow, on the ground, which
 * is when the shell freezes the integrator so a takeoff starts from rest
 * rather than from leftover bounce. Everything else stays in the 1 kHz
 * loop, which is what lets a tumble become a turtle: inverted, seated
 * and still, the shell waits for a pitch or roll poke, then plays a
 * guaranteed flip back to upright.
 */
export const LAND_DESCENT_MAX = 4.0;    /* m/s downward, props up, perch envelope */
export const LAND_HORIZONTAL_MAX = 10.0; /* m/s, props up, historical skip gate */
export const LAND_TILT_MAX_DEG = 25;     /* where a blade first touches */
export const LAND_TILT_HARD_DEG = 50;    /* on its side, a roll not a perch */
export const LAND_TIP_SPEED_MAX = 3.0;

export const GROUND_TUMBLE = 0;
export const GROUND_LAND = 1;
export const GROUND_SLIDE = 2;
/* Aliases so a caller that still says CRASH or BOUNCE reads the new
 * meanings: a "crash" is a tumble you fly out of, a "bounce" is a slide. */
export const GROUND_CRASH = GROUND_TUMBLE;
export const GROUND_BOUNCE = GROUND_SLIDE;

/* Closing speed below which a touch is not announced on the OSD. */
export const GRAZE_SPEED_MAX = 4.0;
export const PROP_PLANE_MAX_UP_DOT = 0.5;
/* Historical strike speed. Hits above this used to wreck the craft; they
 * now tumble, and the number is only an OSD / audio threshold. */
export const BOUNCE_SPEED_MAX = 18.0;
export const BOUNCE_COOLDOWN_MS = 180;
export let BOUNCE_SEPARATION = 0.008;

/*
 * A CRASH IS A RESET, and the two lines it draws beside GRAZE_SPEED_MAX.
 * src/main.js, under CRASH IS A RESET, has the owner's words and the
 * argument. The lines live here so that a check in Node asks the question the
 * shell asks, with the shell's own numbers (scripts/world-check.js, "a wall
 * tap is judged the same whichever way the map faces").
 *
 * CRASH_BELLY_UP: a contact whose normal lies within about 45 degrees of the
 * craft's own up met the belly, which is a landing or a wall tap and stays
 * physics. CRASH_UNDERSIDE_NZ: a normal pointing more than 30 degrees below
 * level is a ceiling or a deck overhead, which gravity takes the craft off.
 */
export const CRASH_BELLY_UP = 0.7;
export const CRASH_UNDERSIDE_NZ = -0.5;

/*
 * IN 3D MODE BOTH SIDES ARE THE BASE. The owner, 2026-10-26: "In 3d mode
 * we should not differentiate between a quad base strike and a prop strike,
 * both sides of the quad around behave like a base strike". A 3D pilot
 * flies on its back as much as the right way up, so a touch on the top
 * plate within the same cone is a landing, a slide or a wall tap exactly as
 * a belly touch is, and not a crash. up is how far the contact normal (or
 * the ground's, for upZ) lies along the craft's own up, and both is whether
 * the run is in 3D. With both false this is the belly test it always was,
 * so normal mode reads the same number it did, bit for bit.
 */
export function onBase(up, both) {
  return up >= CRASH_BELLY_UP || (both === true && up <= -CRASH_BELLY_UP);
}

/*
 * How far a solid's contact normal lies along the craft's own up: 1 for the
 * belly flat on it, -1 for the top plate.
 *
 * TWO FRAMES MEET HERE. The attitude (qw, qx, qy, qz) is the plant's, from
 * the state block, and the plant flies about its own origin turned by the
 * spawn yaw. The normal (nx, ny, nz) is the world's: sim_world_report gives
 * it in the frame the solids were uploaded in, and src/native/world.c places
 * the plant in that frame as W = Rz(yaw) p + O. So the normal is turned back
 * by the yaw before it meets the attitude, exactly as world_to_plant_dir
 * does there. c and s are the cosine and sine of the yaw last handed to
 * sim_world_frame, from src/props/trig.js, because what this decides moves
 * the craft.
 *
 * Until 2026-09-25 the two frames were read as one, so a belly flat on a
 * wall scored cos(yaw) and not 1. The city spawns at yaw pi and read it as
 * the top plate. A built map spawns at its pads' yaw less a quarter turn, or
 * at -pi/2 with no pads, which read it as a side. Every set down reseats the
 * frame at the craft's own heading. The owner's belly first wall tap on
 * their own map was reset as a crash.
 */
export function bodyUpDotWorld(qw, qx, qy, qz, nx, ny, nz, c, s) {
  const px = c * nx + s * ny;
  const py = c * ny - s * nx;
  return 2 * (qx * qz + qw * qy) * px + 2 * (qy * qz - qw * qx) * py
    + (1 - 2 * (qx * qx + qy * qy)) * nz;
}

/*
 * The solid world's half of CRASH IS A RESET, read off one sim_world_report:
 * the frame or the lens touched, not a prop alone; something closed at
 * GRAZE_SPEED_MAX or more; and the normal the report carries (its strongest
 * contact, in the step that changed the craft's velocity most) is neither an
 * underside nor on the belly. rep is the report's eleven doubles, and the
 * attitude and (c, s) are bodyUpDotWorld's. both is onBase's: in 3D the top
 * plate is the belly too.
 */
export function solidContactCrash(rep, qw, qx, qy, qz, c, s, both) {
  return rep[8] > 0 && rep[1] >= GRAZE_SPEED_MAX && rep[6] > CRASH_UNDERSIDE_NZ
    && !onBase(bodyUpDotWorld(qw, qx, qy, qz, rep[4], rep[5], rep[6], c, s), both);
}

/*
 * sim_world_report's own sum, done in the shell: fold one read `rep` into a
 * running `acc`, exactly as src/native/world.c folds a step into the report
 * between two reads. Steps, prop steps and frame steps add; the closing speed
 * and the depth keep the larger; the velocity change keeps the larger or the
 * equal, later one, and the shape and normal go with it; the support box is
 * the latest read's. A read with no contact in it moves nothing but the
 * support. `acc` starts as emptyWorldReport leaves it. Reading the module
 * every step and folding here gives a frame the report the module would have
 * given it read once, to the bit: scripts/crash-pacing.js holds it to that.
 */
export function emptyWorldReport(acc) {
  acc.fill(0);
  acc[3] = -1;
  return acc;
}
export function foldWorldReport(acc, rep) {
  if (rep[0] > 0) {
    acc[0] += rep[0];
    if (rep[1] > acc[1]) {
      acc[1] = rep[1];
    }
    if (rep[2] >= acc[2]) {
      acc[2] = rep[2];
      acc[3] = rep[3];
      acc[4] = rep[4];
      acc[5] = rep[5];
      acc[6] = rep[6];
    }
    acc[7] += rep[7];
    acc[8] += rep[8];
    if (rep[9] > acc[9]) {
      acc[9] = rep[9];
    }
  }
  acc[10] = rep[10];
  return acc;
}

/* Body up's vertical component from a plant state block, clamped into
 * [-1, 1]: the shell's plantUpZ, here so the judge below reads the same
 * number the shell does. */
export function stateUpZ(st) {
  const x = st[8];
  const y = st[9];
  const u = 1 - 2 * (x * x + y * y);
  if (u > 1) {
    return 1;
  }
  return u < -1 ? -1 : u;
}

/*
 * THE CRASH JUDGE: CRASH IS A RESET's three rules (src/main.js has the
 * owner's words and the argument), asked of every physics step at that
 * step's own attitude, in one place that scripts/crash-pacing.js drives in
 * Node over the same input stream at several frame pacings.
 *
 * The shell's frame loop calls it at two points, and nothing else decides a
 * crash:
 *
 *   beginFrame()                           every frame, before anything
 *                                          else: clears what the last frame
 *                                          was told
 *   step(before, after, ground, rep, atMs, mayPerch)
 *                                          after each physics step: the
 *                                          state blocks either side of it,
 *                                          sim_ground_contacts, the step's
 *                                          own world report (read after the
 *                                          step, so it holds that step and
 *                                          nothing else), the sim clock it
 *                                          ended at, and whether the shell
 *                                          would perch a craft at rest on
 *                                          the ground (not while it takes
 *                                          off or waits in turtle). True
 *                                          means this step is a crash, and
 *                                          the step loop ends on it
 *
 * and after the steps reads what they found:
 *
 *   hit        the ground judged a smack this frame: hitClosing, hitSpeed,
 *              hitHard, hitCrash and hitAtMs, the step it was judged at
 *   solidHit   a solid judged a smack this frame, for the OSD's bounce
 *              count: solidHitClosing and solidHitAtMs, its step (see A
 *              SOLID'S BOUNCE in step())
 *   crash      '' or the rule that called the frame's crash, 'ground',
 *              'solid' or 'stop' (named in that order when a step meets
 *              more than one), and crashAtMs, its step
 *   stopHard   that crash is a STOP from BOUNCE_SPEED_MAX or more, a hard
 *              hit for the site's count that the ground did not count
 *
 * seat(c, s) is the plant frame's turn (see bodyUpDotWorld), from
 * seatWorldFrame; threeD(on) is whether the run is in 3D, where the top
 * plate counts as the belly in every rule (onBase); forget() is a set down
 * or a restart.
 *
 * EVERY STEP, ON THE SIM CLOCK. Until 2026-09-26 the rules were read once a
 * frame: the ground on the frame's peaks behind a cooldown on the WALL
 * clock, the solid rule on the frame's summed report against the attitude
 * at the frame's end, the STOP on the frame's largest step. So a tap at the
 * edge of the belly cone, and whether a second touch of the grass was
 * judged at all, depended on where the frames fell (PROGRESS.md,
 * 2026-09-25, "A belly first wall tap is not a crash", found on the way,
 * items 2 and 4), and a crash was reset on the frame's last step, wherever
 * that was. Now each step is judged alone, as the old reading would judge a
 * frame one step long:
 *
 *   ground   a step with a ground contact, BOUNCE_COOLDOWN_MS of sim clock
 *            after the last one judged, is judged on its own closing speed
 *            and speed going in and body up after it; unless it leaves the
 *            craft at rest where the shell perches it (canPerch), which is
 *            a landing and not a hit, as the frame's perch came before its
 *            ground judgement, and starts no cooldown
 *   solid    the step's report (its frame or lens contact, its closing
 *            speed, its normal) against the attitude after the step
 *   STOP     the step's own velocity change, body up after it, and no
 *            solid touched in that step
 *
 * The STOP counts as a hard hit unless the ground counted one within
 * BOUNCE_COOLDOWN_MS of sim clock before it: the same crash, once, as the
 * frame's "not twice in one frame" meant it.
 */
export class CrashJudge {
  constructor() {
    this.c = 1;
    this.s = 0;
    this.both = false;
    this.groundAtMs = -Infinity;
    this.hardAtMs = -Infinity;
    this.groundLastMs = -Infinity;
    this.solidAtMs = -Infinity;
    this.beginFrame();
  }

  seat(c, s) {
    this.c = c;
    this.s = s;
  }

  /* 3D mode, on or off: whether the top plate counts as the belly (onBase). */
  threeD(on) {
    this.both = on === true;
  }

  forget() {
    this.groundAtMs = -Infinity;
    this.hardAtMs = -Infinity;
    this.groundLastMs = -Infinity;
    this.solidAtMs = -Infinity;
  }

  /* A knock (solidContactKnock) in the step's report rep, with the state
   * after the step, in the frame seat() was given. */
  knock(rep, after) {
    return rep[0] > 0 && solidContactKnock(rep, after[7], after[8], after[9], after[10], this.c, this.s, this.both);
  }

  beginFrame() {
    this.hit = false;
    this.hitClosing = 0;
    this.hitSpeed = 0;
    this.hitHard = false;
    this.hitCrash = false;
    this.hitAtMs = 0;
    this.solidHit = false;
    this.solidHitClosing = 0;
    this.solidHitAtMs = 0;
    this.crash = '';
    this.crashAtMs = 0;
    this.stopHard = false;
    this.stepKind = '';
  }

  step(before, after, ground, rep, atMs, mayPerch) {
    const spdBefore = Math.sqrt(before[4] * before[4] + before[5] * before[5] + before[6] * before[6]);
    const upZ = stateUpZ(after);
    let kind = '';
    /* A landing: the shell's own perch test, on the state this step left,
     * with the tilt taken as the shell takes it. */
    const lands = ground > 0 && mayPerch && canPerch(
      (Math.acos(upZ) * 180) / Math.PI,
      Math.sqrt(after[4] * after[4] + after[5] * after[5] + after[6] * after[6]),
      Math.sqrt(after[11] * after[11] + after[12] * after[12] + after[13] * after[13]),
    );
    /* A SLIDE IS NOT A SMACK, since 2026-10-18 (PERCH_SPEED has the owner's
     * words). A step whose step before, one millisecond of sim clock back,
     * was on the ground too is the same contact going on, and while it is on
     * the belly its speed going in is a slide's and not an arrival's: only a
     * fresh closing speed can make it a hit. Judged on either, a belly slide
     * at 12 m/s was a hit every BOUNCE_COOLDOWN_MS until it slowed under
     * GRAZE_SPEED_MAX: a thump and a combo bump five times along one slide,
     * and from BOUNCE_SPEED_MAX a crash for the site's count each time. An
     * arrival, the first step of a contact, is judged as it always was, and
     * so is a slide that has gone over off the belly, which is a crash and
     * gets the dull bounce. A slide's steps are not judged at all, so they
     * neither start nor use up the cooldown: the step it goes over off the
     * belly is judged on the step it happens, BOUNCE_COOLDOWN_MS after the
     * arrival, and not on whichever step a cooldown happened to end at. */
    const closing = -before[6];
    const base = onBase(upZ, this.both);
    const sliding = ground > 0 && this.groundLastMs === atMs - 1 && base
      && closing < GRAZE_SPEED_MAX;
    if (ground > 0) {
      this.groundLastMs = atMs;
    }
    /* The ground. A clock that went backwards (a restart the shell did not
     * tell forget() about) ends the cooldown rather than stretching it. */
    if (ground > 0 && !lands && !sliding && (atMs - this.groundAtMs > BOUNCE_COOLDOWN_MS || atMs < this.groundAtMs)) {
      this.groundAtMs = atMs;
      if (closing >= GRAZE_SPEED_MAX || spdBefore >= GRAZE_SPEED_MAX) {
        const hard = closing >= BOUNCE_SPEED_MAX || spdBefore >= BOUNCE_SPEED_MAX;
        if (hard) {
          this.hardAtMs = atMs;
        }
        if (!base) {
          kind = 'ground';
        }
        /* The cooldown outlasts the longest frame (dt is capped at 100 ms),
         * so a frame holds one judged hit; the first is kept if ever not. */
        if (!this.hit) {
          this.hit = true;
          this.hitClosing = closing;
          this.hitSpeed = spdBefore;
          this.hitHard = hard;
          this.hitCrash = kind === 'ground';
          this.hitAtMs = atMs;
        }
      }
    }
    const solidTouched = rep[0] > 0;
    /*
     * A SOLID'S BOUNCE, for the OSD's count, on the ground's line and the
     * ground's clock. bug-3c840d7f: "when i crashed in the wall my bounces
     * went higher if i stayed on the surface", expected "the bounces should
     * go up by 1". The shell counted a wall's bounce on any frame whose
     * contact pass had applied an impulse, behind a cooldown of
     * BOUNCE_COOLDOWN_MS on the WALL clock, and a craft held against a face
     * takes an impulse every few milliseconds for as long as it stays there
     * (the knock buzz, solidContactKnock's KNOCK_CLOSING_MIN), so the count
     * climbed about five times a second until the pilot flew off or was set
     * down: 24 for one slow arrival held three seconds on the shopfront,
     * 14 to 17 for a smack held two, at a rate set by the frame rate.
     *
     * So it is judged here, each step, as the ground's smack is: a step
     * whose report closes on a face at GRAZE_SPEED_MAX or more, which is
     * the line under which a touch is not announced on the OSD and the one
     * solidContactCrash draws for a wall, and BOUNCE_COOLDOWN_MS of sim
     * clock after the last one counted. A craft buzzing on a face comes back
     * to it at the knock's walking pace, DULL_OUT_MIN to DULL_OUT_MAX and
     * whatever its thrust adds in a few milliseconds, never at a smack's, so
     * a crash held there is one bounce however long it is held, and a
     * deliberate Wall Tap, which the recogniser separates from a smack on
     * the same line, is none. A clock that went backwards ends the cooldown
     * as the ground's does. The impact cue, the sound and the shake, is the
     * shell's and is not judged here.
     */
    if (solidTouched && rep[1] >= GRAZE_SPEED_MAX
      && (atMs - this.solidAtMs > BOUNCE_COOLDOWN_MS || atMs < this.solidAtMs)) {
      this.solidAtMs = atMs;
      if (!this.solidHit) {
        this.solidHit = true;
        this.solidHitClosing = rep[1];
        this.solidHitAtMs = atMs;
      }
    }
    if (!kind && solidTouched && solidContactCrash(rep, after[7], after[8], after[9], after[10], this.c, this.s, this.both)) {
      kind = 'solid';
    }
    if (!kind && !solidTouched && !base) {
      const dvx = after[4] - before[4];
      const dvy = after[5] - before[5];
      const dvz = after[6] - before[6];
      if (Math.sqrt(dvx * dvx + dvy * dvy + dvz * dvz) >= GRAZE_SPEED_MAX) {
        kind = 'stop';
        if (!this.crash) {
          const counted = atMs >= this.hardAtMs && atMs - this.hardAtMs <= BOUNCE_COOLDOWN_MS;
          this.stopHard = spdBefore >= BOUNCE_SPEED_MAX && !counted;
        }
      }
    }
    this.stepKind = kind;
    if (!kind) {
      return false;
    }
    if (!this.crash) {
      this.crash = kind;
      this.crashAtMs = atMs;
    }
    return true;
  }
}

/*
 * A CRASH IS A DULL BOUNCE. The owner, 2026-10-16: "fix crashing to not be
 * annoying no reset, just dull bounce always". src/main.js, under the same
 * heading, has where it is applied; this is what it is, pure, so a check in
 * Node asks the same question with the same numbers.
 *
 * On a step the judge calls a crash, the contact solver has already done
 * its rigid body hit, and for a nose or a top plate first arrival that hit
 * is a corner strike: up to 46 rad/s of tumble off a 20 m/s wall, nearly
 * 5 m/s thrown upward, and a craft that slides down the face onto its nose
 * and waits there for stuckTick. That tumble is the annoying part. So the
 * step's outcome is replaced by a dead one: the spin goes, the speed along
 * the face is kept in part, and the craft leaves the face at a walking pace
 * whatever it arrived at. Its attitude is left exactly where it was, so the
 * picture never jumps and Betaflight holds it from there.
 *
 *   DULL_E           of the speed INTO the face, how much comes back out
 *   DULL_OUT_MIN     but never less than this, so a craft always leaves the
 *                    face and is never left resting on it to be crashed again
 *   DULL_OUT_MAX     and never more: a 20 m/s hit comes back at 1.2 m/s, a
 *                    thud and not a pinball
 *   DULL_TANGENT_KEEP of the speed ALONG the face: a glancing hit carries on
 *                    the way it was going, slower, which is the owner's
 *                    "keeps 60 to 80 percent" target in crash-check.js
 *
 * before is the state block going into the step (the arrival, before the
 * solver touched it), n the contact's outward normal in the PLANT frame,
 * unit. out gets the velocity to leave the step with, plant frame, and is
 * returned. Allocation free: it is called from the step loop.
 *
 * A FACE THAT MOVES is met at its own speed: surf, when given, is the
 * face's velocity in the plant frame, and the bounce is worked out on the
 * craft's velocity relative to it and handed back with the face's added.
 * Read against still air instead, a windmill's sail coming round at
 * 7.6 m/s into a craft hovering still sent it off at 0.3 m/s, and the sail
 * caught it again the next step, and the next: 96 bounces in 100 ms
 * (scripts/windmill-check.js fails on it), the craft shoved round in front
 * of the sail with a velocity of 0.3 m/s, and at 30 rpm carried 48 degrees
 * round and then thrown off at 34 m/s. Against the sail it is a craft hit
 * at 7.6 m/s, which leaves at the sail's speed and a thud more, once. No
 * surf (every fixed solid and the ground) is the arithmetic above
 * unchanged.
 */
export const DULL_E = 0.15;
export const DULL_OUT_MIN = 0.3;
export const DULL_OUT_MAX = 1.2;
export const DULL_TANGENT_KEEP = 0.75;

export function dullBounce(before, nx, ny, nz, out, surf = null) {
  let vx = before[4];
  let vy = before[5];
  let vz = before[6];
  if (surf) {
    vx -= surf[0];
    vy -= surf[1];
    vz -= surf[2];
  }
  const vn = vx * nx + vy * ny + vz * nz;
  let back = vn < 0 ? -vn * DULL_E : 0;
  if (back < DULL_OUT_MIN) {
    back = DULL_OUT_MIN;
  } else if (back > DULL_OUT_MAX) {
    back = DULL_OUT_MAX;
  }
  out[0] = (vx - vn * nx) * DULL_TANGENT_KEEP + back * nx;
  out[1] = (vy - vn * ny) * DULL_TANGENT_KEEP + back * ny;
  out[2] = (vz - vn * nz) * DULL_TANGENT_KEEP + back * nz;
  if (surf) {
    out[0] += surf[0];
    out[1] += surf[1];
    out[2] += surf[2];
  }
  return out;
}

/*
 * The bounce put on the module, for the shell's step loop and for
 * scripts/bounce-check.js alike, so the two cannot drift. kind is the
 * judge's rule ('solid' for a knock), before and after the state blocks
 * either side of the step, rep the step's world report, (gx, gy, gz) the
 * ground plane's normal the plant was handed for the step, plant frame,
 * and (c, s) the plant frame's turn (see bodyUpDotWorld). out is scratch
 * for three doubles.
 *
 * The solid's normal is the world's and is turned into the plant's by the
 * yaw, as bodyUpDotWorld does; the ground's, a roof's included, is the
 * plane's. The spin goes with sim_rest, and the velocity is written with
 * sim_contact_at: no arm, no restitution and no friction, against a
 * surface moving at the wanted velocity, which is a pure linear impulse
 * that leaves the craft moving at that velocity and turns nothing. The
 * position handed back is the one the step left. Returns false and touches
 * nothing for a report with no normal in it.
 *
 * surf is dullBounce's: a moving solid's velocity in the plant frame, or
 * null for one that stands still. Only a 'solid' bounce reads it.
 *
 * A KNOCK KEEPS A SPIN THAT TURNS THE CRAFT OFF THE FACE. A craft held
 * against a face buzzes on it every few milliseconds, and taking the spin
 * off at every buzz takes off the pilot's own pull away with it, a few
 * milliseconds of it at a time, while the craft is still touching the face
 * it is being pulled off. So for a knock (knock true) the spin is kept
 * when it is turning the thrust axis away from the face (turnsOffFace), and
 * only the velocity is written: the same impulse from the velocity the step
 * left, with no sim_rest before it. A spin winding the thrust axis INTO the
 * face is the solver's ratchet, and goes. A crash always loses its spin.
 */
export function putDullBounce(sim, kind, before, after, rep, gx, gy, gz, c, s, out, knock = false, surf = null) {
  let nx = gx;
  let ny = gy;
  let nz = gz;
  if (kind === 'solid') {
    nx = c * rep[4] + s * rep[5];
    ny = c * rep[5] - s * rep[4];
    nz = rep[6];
    const n2 = nx * nx + ny * ny + nz * nz;
    if (!(n2 > 1e-12)) {
      return false;
    }
    const inv = 1 / Math.sqrt(n2);
    nx *= inv;
    ny *= inv;
    nz *= inv;
  }
  dullBounce(before, nx, ny, nz, out, kind === 'solid' ? surf : null);
  /* From rest, or from the velocity the step left with its spin kept. */
  let vx = 0;
  let vy = 0;
  let vz = 0;
  if (knock && turnsOffFace(after, nx, ny, nz)) {
    vx = after[4];
    vy = after[5];
    vz = after[6];
  } else {
    sim.e.sim_rest();
  }
  const dx = out[0] - vx;
  const dy = out[1] - vy;
  const dz = out[2] - vz;
  const u = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (u > 1e-9) {
    const k = 1 / u;
    sim.e.sim_contact_at(
      dx * k, dy * k, dz * k, 0, 0,
      after[1], after[2], after[3],
      vx + dx, vy + dy, vz + dz,
      0, 0, 0,
    );
  }
  return true;
}

/*
 * Whether the state's spin is turning its thrust axis away from a face with
 * outward normal n (plant frame, unit): the rate of change of up . n, with
 * up the body z axis in the world and the body rates turned into the world
 * by the attitude.
 */
export function turnsOffFace(st, nx, ny, nz) {
  const w = st[7];
  const x = st[8];
  const y = st[9];
  const z = st[10];
  const p = st[11];
  const q = st[12];
  const r = st[13];
  /* Body to world, the attitude's rotation matrix. */
  const r00 = 1 - 2 * (y * y + z * z);
  const r01 = 2 * (x * y - w * z);
  const r02 = 2 * (x * z + w * y);
  const r10 = 2 * (x * y + w * z);
  const r11 = 1 - 2 * (x * x + z * z);
  const r12 = 2 * (y * z - w * x);
  const r20 = 2 * (x * z - w * y);
  const r21 = 2 * (y * z + w * x);
  const r22 = 1 - 2 * (x * x + y * y);
  const ox = r00 * p + r01 * q + r02 * r;
  const oy = r10 * p + r11 * q + r12 * r;
  const oz = r20 * p + r21 * q + r22 * r;
  /* up is the third column; d(up)/dt = omega x up. */
  const dux = oy * r22 - oz * r12;
  const duy = oz * r02 - ox * r22;
  const duz = ox * r12 - oy * r02;
  return dux * nx + duy * ny + duz * nz > 0;
}

/*
 * AND A SLOW KNOCK IS ONE TOO, on a solid. Under GRAZE_SPEED_MAX the judge
 * calls nothing, and a craft that comes back to the face after the bounce
 * (a pilot still pitched at it) touches at a walking pace, which the solver
 * answers as a corner strike again: the ratchet PRESS_UP_DOT's note below
 * measures, winding the nose onto the face until the craft stands on it and
 * stuckTick has to set it down. So the frame or the lens on a solid, off the
 * belly and not on an underside, is the same dull bounce at any speed. The
 * belly is left alone, so a wall ride, a wall tap and a landing on a roof
 * stay physics, and so is a prop alone under a smack's speed, so a clipped
 * gate still only costs rotor speed. A prop alone at GRAZE_SPEED_MAX or more
 * is a head on hit that met the front discs first, which the judge does not
 * call a crash (it wants the frame) and the solver winds onto the nose all
 * the same: measured at 12 m/s, 5.4 rad/s of pitch in 12 ms, so it bounces.
 * The ground is not in this: a craft at rest on its side would hop on the
 * spot for ever, where today it lies still and turtles.
 *
 * KNOCK_CLOSING_MIN is the closing speed it takes: a step that still
 * reports the face the bounce has just left closes at nothing, and a hull
 * resting against a face by a millimetre is the solver's to hold.
 */
export const KNOCK_CLOSING_MIN = 0.05;
export function solidContactKnock(rep, qw, qx, qy, qz, c, s, both) {
  return (rep[8] > 0 ? rep[1] >= KNOCK_CLOSING_MIN : rep[1] >= GRAZE_SPEED_MAX) && rep[6] > CRASH_UNDERSIDE_NZ
    && !onBase(bodyUpDotWorld(qw, qx, qy, qz, rep[4], rep[5], rep[6], c, s), both);
}

/*
 * A ROTOR PRESSED INTO A SURFACE CANNOT PULL AIR THROUGH IT.
 *
 * The report: "if you hit a wall i think its programmed to kick you off
 * like a pinball but it creates a situation where you constantly just get
 * stuck between 2 spots and bounce forever, constantly have to restart."
 *
 * Both halves of that sentence are one fault, and it is not restitution.
 * The contact impulse lands at the support point of the hull in the
 * direction of the face, and for a craft with any tilt at all that point
 * sits off the centre of mass on the side it is already tilted toward, so
 * the torque tilts it FURTHER. Measured on the training wall through
 * scripts/wall-check.js, with the normal impulse taken as one unit:
 *
 *     pitch      2 deg      -0.003      nose down
 *     pitch     30 deg      -0.053      nose down
 *     pitch     60 deg      -0.104      nose down
 *     pitch     80 deg      -0.132      nose down
 *     pitch     90 deg       0.000      the fixed point
 *
 * Monotonic, one signed, and zero only where the thrust axis has come
 * round square to the face. It is a ratchet with one stop in it, and the
 * stop is the attitude the pilot cannot fly out of.
 *
 * What happens at the stop is what the report describes. A level 6 m/s
 * arrival winds to 90 degrees nose down in about six tenths of a second,
 * and the craft is then holding its own thrust axis INTO the wall at
 * whatever throttle the pilot has in. At centred sticks the discs make
 * close to three times hover thrust pressed against the face, the wall's
 * own mu of 0.42 then holds 8.2 N against a 6.9 N aircraft, and the craft
 * hangs there taking a contact every twenty milliseconds, buzzing in and
 * out of the 8 mm separation: the two spots.
 * Flown in the rig, every stick a pilot has (full pitch either way, full
 * roll, hard yaw, full throttle) leaves it inside a centimetre of the face
 * after two whole seconds. It is not hard to leave, it cannot be left.
 *
 * None of the four clip-watch detectors sees it either. The centre is not
 * inside a solid, the bounce loop resolves every pass, the terrain is
 * nowhere near, and the thrash gate wants a spin or real throttle and gets
 * a craft sitting quietly at hover. So the pilot restarts, which is the
 * complaint.
 *
 * THE MISSING PHYSICS IS THE ROTORS, and the module already has the entry
 * point for it. A propeller makes thrust by accelerating air through the
 * disc. Press that disc flat onto masonry and there is no air to take: the
 * inflow is blocked, the blades are striking, and thrust collapses. The
 * simulation had the discs pressed against the wall at 12,600 rpm making
 * full thrust, which is the only reason the craft could hold itself there.
 * sim_prop_strike takes rotor speed out for exactly this reason, and the
 * shell already calls it on the bang of an arrival; what was missing is
 * that a rotor held against a surface keeps losing, for as long as it is
 * held.
 *
 * So: while a resolved contact's outward normal opposes the craft's own
 * thrust axis, the rotors bleed. Everything else is untouched, and the
 * test is the sign of one dot product:
 *
 *   thrust into the face      n . up <= -PRESS_UP_DOT     bleeds
 *   belly or side on a wall   n . up  >  0                a wall ride, free
 *   sitting on a roof         n . up ~ +1                 a perch, free
 *   pressed up on a ceiling   n . up ~ -1                 bleeds, correctly
 *
 * PRESS_UP_DOT is a 60 degree cone, the same number PROP_PLANE_MAX_UP_DOT
 * already uses to mean "the disc plane is against this", so a craft banked
 * through a gate is nowhere near it.
 *
 * PRESS_CONFIRM_MS is a tenth of a second and a half of being held. A tap,
 * a graze and a clipped gate are all over long before it, so nothing a
 * pilot does on purpose pays for this; only being held against a face
 * does. It is counted in sim milliseconds of the HELD STATE, not in
 * contacts: a pinned craft buzzes in and out of the 8 mm separation and
 * only actually touches on about one pass in six, so counting passes with
 * a contact in them would never reach any threshold worth setting.
 * PRESS_RELEASE_MS is what ends the hold, and it is three times the
 * measured buzz gap, so leaving the face ends it and buzzing against it
 * does not.
 *
 * PRESS_BLEED is per contact pass, so it compounds against the motor's own
 * spin up. The rotors recover about a fifth of the gap to the commanded
 * speed in each 4 ms pass (t63 is 18 ms), which puts the steady state at
 * 0.2k / (1 - 0.8k) of commanded for k = 1 - PRESS_BLEED: 0.53 of the
 * speed at 0.15, and thrust goes as the square, so 0.28 of the thrust. A
 * craft pinned at full throttle presses with about nine times its weight
 * and needs to fall under about a quarter of that before mu stops holding
 * it, which is what 0.15 buys and 0.10 does not.
 *
 * CRASHFLIP IS EXEMPT, and it has to be. Turtle mode's whole method is to
 * drive two rotors against whatever the craft is lying on, and a craft
 * upside down on a rooftop reads exactly like a craft pinned on a wall:
 * the roof's normal is up, the thrust axis is down, the dot product is
 * minus one. Bleeding there would take away the one control that gets the
 * pilot out of it. The shell gates on sim_crashflip_active(), which is
 * true for both the scripted turtle and the held key.
 */
export const PRESS_UP_DOT = 0.5;
export const PRESS_CONFIRM_MS = 150;
export const PRESS_RELEASE_MS = 60;
export const PRESS_BLEED = 0.15;

/*
 * Does this contact have the craft's own thrust pushing it into the face?
 *
 * n is the face's outward normal and up is the craft's thrust axis, both
 * world, both expected unit. Pure, allocation free: it is called from the
 * contact pass, which runs on the sim clock.
 */
export function thrustIntoFace(nx, ny, nz, ux, uy, uz) {
  return nx * ux + ny * uy + nz * uz <= -PRESS_UP_DOT;
}

/*
 * The fastest a SOLID SURFACE may be moving, in m/s, before the shell stops
 * calling it a speed.
 *
 * A moving box's surface velocity is differenced from its two centres, so it
 * is only a velocity while those centres are one frame of travel apart. A
 * collider that jumps instead, and the city's train does exactly that once a
 * lap when its wrapped coordinate folds, reports a number with the units of
 * a velocity and none of the meaning: 60 km/s, straight into the impulse
 * solver, which cheerfully launches the quad out of the world at 25 km/s and
 * into a plant divergence. The city's train is 23.5 m/s and it is the only
 * thing in either world that moves at all, so this is not a tuning knob: it
 * is the line between a train and a teleport.
 */
export const SURFACE_SPEED_MAX = 60.0;

/* Perch: freeze only when the hull is settled enough that a takeoff from
 * leftover bounce would be a lie.
 *
 * A SLIDE RUNS TO ITS OWN STOP, since 2026-10-18. The owner: "i want to be
 * able to slide the quad along the ground a bit, like a trick when you hit
 * the ground, there is some friction, but i can slide to a stop...at the
 * moment i grab the ground with a smack and stop jaringly". At 2 m/s the
 * perch was the jar: a belly slide on the grass was frozen dead from a
 * running pace the frame it dropped under it. At 0.5 the grass has already
 * done nearly all of the stopping (GROUND_MU below takes 0.5 m/s off in
 * about 85 ms), so what the perch freezes is a craft that has all but
 * stopped. A landing straight down still perches within a frame or two,
 * because the grass has no bounce and takes the descent out on the touch. */
export const PERCH_SPEED = 0.5;   /* m/s, linear */
export const PERCH_RATE = 2.5;    /* rad/s */

/* Grass / dirt. Restitution is zero: a real 5 inch on turf is a dead
 * thump, not a bounce. A props-down arrival is a full stop, not a slide.
 *
 * Mu was 1.40 until 2026-10-18, rubber on a dry road, and the owner's report
 * (PERCH_SPEED above has his words) was that touching down grabbed the
 * ground. It did twice over: the touch itself, where the friction cone is
 * mu times the normal impulse, took 1.4 m/s of run off for every 1 m/s of
 * descent in a millisecond, and the seated slide behind it stopped at 13.7
 * m/s^2, so a 12 m/s belly arrival was down to a walk in a fifth of a
 * second. 0.6 is a plastic and carbon belly on short turf: the touch keeps
 * most of its run, and the slide stops at 5.9 m/s^2, so 10 m/s runs about
 * 8.5 m over 1.7 s. It is the one number to move if the slide reads as ice
 * (higher) or still as glue (lower). The plant reads it for the touch, the
 * seated slide and the spin on the belly alike (src/native/sim.c), and it
 * still holds a parked craft on a 30 degree slope. */
export const GROUND_MU = 0.6;
export const GROUND_E = 0.0;

/*
 * Obstacle materials. PVC, carbon, masonry, bark: enough difference that
 * a gate tap and a tree are not the same event, not a damage model.
 */
/*
 * These fell when the contact patch landed. They were set while every hit
 * solved as a corner strike, which threw most of the impulse into spin, so
 * the numbers had been walked up to get any push-off at all and were well
 * past what the materials do: carbon and nylon on masonry is nearer 0.15
 * than 0.32. Now that a flat contact spends its impulse on separation the
 * old values read as a trampoline. The ORDER is unchanged and is what the
 * self-test pins: PVC bounces more and grips less than bark, and a train
 * is the deadest thing in either world.
 */
export function contactMaterial(kindName) {
  if (kindName === 'train') {
    return { e: 0.06, mu: 0.40 };
  }
  if (kindName === 'gate' || kindName === 'pole') {
    return { e: 0.22, mu: 0.30 };
  }
  if (kindName === 'tree' || kindName === 'canopy') {
    return { e: 0.12, mu: 0.50 };
  }
  if (kindName === 'wall' || kindName === 'boom' || kindName === 'cliff' || kindName === 'rock') {
    return { e: 0.15, mu: 0.42 };
  }
  return { e: 0.15, mu: 0.40 };
}

/*
 * Classify an obstacle contact. Every hit is a bounce: there is no wreck.
 * 'hard' is an OSD / audio distinction, not a lockout.
 */
export function hitOutcome(kindName, closing, _upDot = 0) {
  if (kindName === 'train' || !(closing < BOUNCE_SPEED_MAX)) {
    return 'hard';
  }
  return 'bounce';
}

/*
 * A pass through a gate is a flown opening, not a tumble on the dirt
 * and not a clip through the terrain. Inverted in the air still scores
 * (people punch gates inverted). A craft on its side or upside down ON
 * THE DECK does not: that is the crash that used to walk through the
 * timing gate and throw the results screen.
 *
 * TOUCHING THE FLOOR DOES NOT COST YOU THE GATE. The owner's words:
 * "its ok to bounce of the floor through a gate". Height alone used to
 * be the whole decision here, and it refused a pass flown anywhere
 * inside the band whatever the craft was doing, which meant a skip off
 * the floor and out through the hole, the most ordinary thing there is
 * on a whoop track, was silently not a gate. So the band no longer
 * refuses anything on its own. It says the craft is ON THE DECK, and
 * the attitude says whether being there is flight or an accident.
 *
 * That reverses what this comment used to argue, which was that an
 * upright slide is the same class of accident as an inverted one and
 * so attitude should not be read at all. It is not the same class any
 * more, by the owner's ruling, and DIRT_UPZ has gone from a dead
 * constant back to the decision.
 *
 * The cost of the ruling, written down rather than hidden: props up
 * and moving is a bounce, a skip and a skid all at once, because
 * nothing here can tell them apart, so an upright skid through a hole
 * now counts as a pass. A tumble, a craft on its side and a turtle
 * still do not, and neither does anything under the terrain.
 *
 * heightAt(x, z, y) is the surface under that sample, same contract as
 * view.height. margin is how far below that surface counts as buried.
 */
/*
 * Upright enough, on the deck, to be bouncing rather than crashing.
 *
 * This is the body up axis' world up component, so 1 is level, 0 is on its
 * side and -1 is inverted; 0.50 is 60 degrees of tilt. A quad skipping off
 * the floor and back out through a gate is nowhere near it, and a quad on
 * its side or upside down on the floor is well past it. It is the number
 * this file already carried for exactly this judgement, unused while the
 * clearance band was deciding on its own.
 */
export const DIRT_UPZ = 0.50;
/*
 * THE DIRT BAND IS A LENGTH ABOUT THE AIRCRAFT, NOT A LENGTH ABOUT THE WORLD.
 *
 * 0.22 m is the five inch's band and it stays exactly the five inch's band:
 * DIRT_SPAN is that number over FIVE_INCH_WORLD_R, so on the field the
 * arithmetic reduces to the constant it replaced and no lap time moves.
 *
 * It was a flat 0.22 m for every aircraft, and on the RaceGOW class it was
 * three and a half times too big. A whoop gate's bottom bar is ON THE FLOOR
 * and its opening is 0.711 m, so a flat band called the bottom 31 percent of
 * every hole on the track dirt, and a whoop threading the low line through a
 * gate, which is the line a whoop is FOR, was refused the pass. Refused
 * silently: no flash, no gate tone, no mark on the OSD, because a refusal
 * here is indistinguishable from never having flown the gate. The pilot's
 * report was that whoop gates sometimes do not register, and this is the
 * whole of it. The start gate is a ground gate too, so on a low launch the
 * same band could decline to start the lap at all.
 *
 * What the band means is that the craft cannot be flying clean this close to
 * the surface, and that is a claim about the MACHINE, which is why it now
 * scales with one. A quad banked hard presents its swept radius below its own
 * centre, so a centre inside that radius is a hull in the ground whatever the
 * attitude, and the band is that radius with clear air over it: 1.27 of it,
 * which is what 0.22 m was for the five inch and what this says in general.
 *
 * On the 65 mm whoop it comes out at 0.064 m. Level, that is a duct 4.6 cm off
 * the floor, which is a pass; on its side at the same height the duct is
 * 1.4 cm in the floor, which is the accident the band is for, and the band has
 * to cover the worse of the two because shouldScorePass is not given the
 * attitude. 91 percent of a RaceGOW opening now scores where 69 did.
 */
const DIRT_SPAN = 0.22 / FIVE_INCH_WORLD_R;
export let BURIED_MARGIN = 0.10;

/* The band for the airframe currently seated, in WORLD metres, because the
 * clearance every caller measures is a world height above a world surface. */
export function dirtClearance() {
  return CRAFT_WORLD_R * DIRT_SPAN;
}

/*
 * HOW LONG THE PLANT MUST HAVE BEEN OFF THE GROUND before a hard tilted craft
 * low in a gate is a craft flying low and not a craft lying on the deck, ms.
 *
 * A pilot, 2026-11-28, on WA State Champs 2026 (the owner's recording): "i
 * can fly under these gates". The gates stand on the grass. What the clip
 * shows is a dive at gate 8 from 4 m, nose down about 70 degrees (a 45
 * degree camera looking some 25 degrees below the horizon), through the
 * bottom of the opening at 0.2 to 0.3 m and 65 km/h, and the gate not
 * counted. 0.2 m is inside the five inch's 0.22 m band and 70 degrees is past
 * DIRT_UPZ, so the band called a clean low dive a craft on its side on the
 * dirt and threw the pass away, silently, and from the seat a gate that does
 * not count when the green is above you reads as a gate you went under. At
 * that attitude the hull's lowest point is 3.5 cm off the grass, the OSD had
 * the craft at 4.0 m a second before the gate, and the bounce counter did not
 * move until the craft touched the grass some 0.2 s after it.
 *
 * The band could not tell the two apart because it was a height and nothing
 * else, and the comment it replaced said why the plant's hit flag was not
 * read: a bounce can drop it for a frame. So the evidence is taken over time
 * rather than off one frame. The shell counts the milliseconds since any step
 * of the plant last reported a ground contact (every step of a frame, not the
 * last one), and a craft that has been off the ground this long, whose tilt
 * aware hull (craftVerticalHalf) is clear of the surface, and whose props are
 * on the upper side, is in the air, which is the rule this file already had
 * above the band.
 *
 * WHY THE PROPS MUST BE ON THE UPPER SIDE. Measured on the plant, 2026-11-28:
 * a five inch that settles on its back on the grass comes to rest about 14
 * degrees off flat, body up -0.97, with its centre 0.058 m up, and from then
 * on the plant reports NO ground contact at all, for as long as it lies
 * there. So for a craft upside down the count says nothing, and the hull test
 * alone keeps it out by 1.1 cm. Upside down in the bottom of a gate stays
 * refused whatever the count says, which is the old answer, and the pass a
 * pilot actually flies there, a dive or a hard banked turn, is props up.
 * Nothing settles on its side: the same rest test, from 60 to 180 degrees,
 * rolls every one either upright or onto its back.
 *
 * WHY THREE QUARTERS OF A SECOND. Measured on the plant the same day, one
 * step a frame (the most a frame can count, see src/main.js msSinceGround),
 * judged and dull bounced as the shell does: the eight crash-pacing
 * scenarios and 300 crashes into the grass (runs at 5 to 20 m/s from 0.5 to
 * 3 m, an acro stick of roll and pitch held into the ground at throttle 0, 0.3
 * and 0.7). At every step after the first contact where this would decide
 * (in the band, past DIRT_UPZ, props up, hull clear), the longest the craft
 * had been off the grass was 0.40 s at throttle 0 and 0.56 s at 0.3. At 0.7
 * it was 1.9 s, which is a pilot holding a flip at seven tenths throttle, and
 * that is flying: the same flip a metre higher scores already. The reported
 * dive had been off the ground for more than a second. scripts/dirt-air-check.js
 * holds the crashes under this and the dive over it.
 */
export const DIRT_AIR_MS = 750;

/*
 * `airMs` is how long the plant has been off the ground, in ms of sim time,
 * or 0 when that is unknown, which is the old rule exactly: a caller that does
 * not know is judged on the band and the tilt alone, the conservative answer.
 */
export function upsetOnDirt(upz, clearance, airMs = 0) {
  if (clearance >= dirtClearance()) {
    /* Off the deck. Whatever the attitude, this is flight, which is why
     * an inverted punch through a gate still scores. */
    return false;
  }
  /* On the deck. Props up is a bounce and it flies; on its side or
   * upside down is the accident this whole predicate exists for. */
  if (!(upz < DIRT_UPZ)) {
    return false;
  }
  /* Unless it is not on the deck at all: props up, off the ground long
   * enough, its hull clear of it at the attitude it is flying. See
   * DIRT_AIR_MS. */
  if (upz >= 0 && airMs >= DIRT_AIR_MS) {
    if (clearance > craftVerticalHalf(Math.sqrt(1 - upz * upz))) {
      return false;
    }
  }
  return true;
}

/*
 * `opts.airMs` is the plant's time off the ground (see DIRT_AIR_MS). A hit on
 * this frame, `opts.hits`, says the craft is on the ground now whatever the
 * count says, so it wins.
 */
export function shouldScorePass(prev, curr, opts) {
  const heightAt = opts.heightAt;
  let minClear = opts.clearance;
  if (typeof heightAt === 'function') {
    const n = 5;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const x = prev.x + (curr.x - prev.x) * t;
      const y = prev.y + (curr.y - prev.y) * t;
      const z = prev.z + (curr.z - prev.z) * t;
      const hy = heightAt(x, z, y);
      const c = y - hy;
      if (c < minClear) {
        minClear = c;
      }
      if (y < hy - BURIED_MARGIN) {
        return false;
      }
    }
  }
  if (upsetOnDirt(opts.upz, minClear, opts.hits > 0 ? 0 : (opts.airMs ?? 0))) {
    return false;
  }
  return true;
}

export function canPerch(tiltDeg, speed, rateMag) {
  if (tiltDeg > LAND_TILT_MAX_DEG) {
    return false;
  }
  if (speed > PERCH_SPEED) {
    return false;
  }
  if (rateMag > PERCH_RATE) {
    return false;
  }
  return true;
}

/*
 * Turtle is a shell recovery, not Betaflight crashflip. The mixer couple
 * fought the inverted bump and flickered. Any pitch or roll poke now
 * plays a fixed flip to heading-preserving upright. The plant does not
 * step during the wait or the flip.
 *
 * Enter only when flat on its back (body +z within about 18 deg of
 * straight down), seated on grass or a roof, and still. On-side is a tumble
 * you fly out of. An invert in the air is still flight. TURTLE_STICK_MIN
 * is a poke gate, not the mixer deadband: any throw past it starts the
 * flip, and the flip always finishes. turtleLift() is the extra centre
 * height at mid-flip so the arms and the lens stay above the surface.
 */
export const TURTLE_SPEED = 1.0;
export const TURTLE_RATE = 8.0;
export const TURTLE_EXIT_UPZ = 0.5;
/*
 * FLAT ON ITS BACK, since 2026-09-24. It was -0.35, about 110 degrees, when
 * the plant left a crashed craft wherever it landed and turtle was the only
 * way out. The owner then asked for a crash to tumble flat, always, and the
 * plant now does (TUMBLE FLAT, src/native/sim.c): it stops at 14 degrees
 * from flat. A gate at 110 degrees latched the first slow millisecond of that
 * tumble and froze it mid fall, so the gate is where the tumble ends.
 */
export const TURTLE_INVERT_UPZ = -0.95;
export const TURTLE_STICK_MIN = 0.08;
export const TURTLE_WAIT_RATE = 1.0;
export const TURTLE_FLIP_MS = 380;

/*
 * HELD STILL BY SOMETHING, the pose half of stuckTick in src/main.js, which
 * sets a craft down nearby once this has been true for STUCK_MS of sim time.
 * Still is under STUCK_SPEED and STUCK_RATE, as it always was there.
 *
 * Past 60 degrees from level (TURTLE_EXIT_UPZ) still is the whole test,
 * because a craft that far over cannot hold still in the air: if it is
 * still, something is holding it. In 3D, within 60 degrees of flat on its
 * back is its other base and is left alone, as one on its belly is.
 *
 * LEANING ON A SOLID, since 2026-10-29, bug-6c405527: "Whenever I hit a wall,
 * i sometimes glitch in and get stuck, forcing me to start over". Its report
 * had the craft 0.1 m up at the foot of a wall, 52 degrees over (upZ 0.62),
 * at 0 m/s, not landed, the sticks centred and the keyboard holding hover.
 * The 60 degree test never saw it, so nothing set it down, and nothing the
 * pilot could do got it out: flown through the real plant into a wall from
 * a low hover, the craft wedges in the corner of the wall and the ground,
 * where pitching either way drives a blade into one of the two faces and the
 * thrust presses it into the wall. Full pitch back with full throttle for a
 * second moves it under 5 mm (scripts/wallpin-check.js). Past the perch's own
 * tilt a craft cannot hold still in the air either, so the same argument
 * holds from LAND_TILT_MAX_DEG, but only beside a solid: that is what is
 * holding it. It keeps an upright craft pressed to a ceiling or a wall out of
 * this, which a pilot flies away from, and a craft resting on a steep
 * hillside, which the ground plane tilts under and which takes off again.
 *
 * BESIDE, NOT TOUCHING. onSolid is a solid within the craft's own swept
 * radius of its centre, the same reach the shell's set down spot has to be
 * clear by, and not the plant's contact report. A wedged craft rests on the
 * ground's two contacts and meets the wall only now and then: measured on
 * that crash, 336 of 2000 steps, and once nothing for 544 ms while it sat
 * still against it. Asked by contact, the clock broke on every gap.
 *
 * STUCK_LEAN_UPZ is cos(LAND_TILT_MAX_DEG) written as a number, so the test
 * is the same comparison on every engine; wallpin-check holds the two
 * together.
 */
export const STUCK_SPEED = 0.3;   /* m/s */
export const STUCK_RATE = 1.5;    /* rad/s */
export const STUCK_LEAN_UPZ = 0.9063;

/*
 * A KNOCK IS NOT A MOVE: stuckTick's clock, one frame at a time.
 *
 * Found on the bug board run of 2026-11-07, chasing bug-20d37c64 ("the screen
 * is stopped, I only hear it moving"): crash-check's own head on hit at 10 m/s
 * with the throttle cut, in the town, about one run in two. The craft drops
 * off the shopfront into the 10 cm slot between it and the wooden fence in
 * front of it, and lies there on its side (up 0.13 past vertical, 0.13 m up)
 * for good. Its position did not change by a millimetre in seven seconds, and
 * it was never set down, while the bounce counter ran on at about fifteen a
 * second, which is what the pilot hears.
 *
 * The reason is in two numbers. A knock (CrashJudge.knock) puts the craft off
 * the face at DULL_OUT_MIN, 0.3 m/s, and a craft is still only under
 * STUCK_SPEED, also 0.3 m/s. So every knock is a frame that is not still, the
 * frame trace shows them every few hundred milliseconds at exactly 0.300 m/s
 * and no spin, and the contact jitter between them reaches 1.75 rad/s against
 * STUCK_RATE's 1.5. Each one restarted the 1.5 s clock, and the craft that
 * the clock exists for, held where no stick does anything, could buzz in
 * place for ever.
 *
 * So the clock asks whether the craft MOVED, not whether this frame was
 * quiet. A quiet frame (under both limits) runs it as before and marks where
 * the craft lies. A frame that is not quiet runs it on only while the craft
 * is still within STUCK_DRIFT_M of that mark and its upZ within
 * STUCK_DRIFT_UPZ of it: a knock or a buzz where it lies. A tumble, a slide,
 * a flip or a pilot flying out moves it past either and stops the clock,
 * which is the rule's own sentence in src/main.js. The pose half is
 * heldStill's, asked with the motion taken out.
 *
 * Any frame in that pose starts the clock and marks the place, quiet or not,
 * because the same craft stood on edge across the slot is knocked on EVERY
 * frame (0.300 m/s and no spin, frame after frame) and never has a quiet one.
 * That is safe for the reason the rule was safe: a craft past the perch's
 * tilt beside a solid, or past 60 degrees anywhere, cannot stay within 5 cm
 * of one place for a second and a half in the air. Falling covers 5 cm in a
 * tenth of a second, and a craft in flight in any pose leaves the mark in a
 * frame or two.
 *
 * `c` is the clock: { since, x, y, z, upz }, since -1 when stopped, on the
 * caller's own time base. Returns whether the craft counts as held this
 * frame; the caller compares now with c.since. Allocation free.
 */
export const STUCK_DRIFT_M = 0.05;
export const STUCK_DRIFT_UPZ = 0.1;

export function stuckClockStep(c, nowMs, x, y, z, upz, posed, quiet) {
  if (!posed) {
    c.since = -1;
    return false;
  }
  if (c.since >= 0 && !quiet) {
    const dx = x - c.x;
    const dy = y - c.y;
    const dz = z - c.z;
    const du = upz - c.upz;
    if (dx * dx + dy * dy + dz * dz > STUCK_DRIFT_M * STUCK_DRIFT_M
      || du > STUCK_DRIFT_UPZ || du < -STUCK_DRIFT_UPZ) {
      c.since = -1;
      return false;
    }
    return true;
  }
  if (c.since < 0) {
    c.since = nowMs;
  }
  c.x = x;
  c.y = y;
  c.z = z;
  c.upz = upz;
  return true;
}

export function heldStill(upz, speed, rateMag, onSolid, threeD) {
  if (!(speed < STUCK_SPEED) || !(rateMag < STUCK_RATE)) {
    return false;
  }
  /* How upright it is on a base it can fly from: in 3D either face is one. */
  const base = threeD ? Math.abs(upz) : upz;
  if (base < TURTLE_EXIT_UPZ) {
    return true;
  }
  return Boolean(onSolid) && base < STUCK_LEAN_UPZ;
}

/*
 * THE HALO AND THE HOP ARE LENGTHS ABOUT THE AIRCRAFT, the same argument
 * DIRT_SPAN makes a hundred lines up, and for the same reason: both were
 * flat five inch numbers applied to a machine a third of the size.
 *
 * 0.15 m of halo is how far an inverted craft's CENTRE may be above the
 * surface and still count as resting on it rather than flying. On a five
 * inch that is 0.86 of the swept radius, generous over the 0.038 m its
 * canopy actually holds it at, and the slack is for slopes, for a roof the
 * height query cannot see and for the contact model's own 2 mm. On a 65 mm
 * whoop the same flat number is five times the whole machine: a whoop
 * inverted 14 cm up, which is a gate's height in the air, read as seated.
 *
 * 0.18 m of lift is the hop at mid flip that keeps the arms and the lens
 * out of the surface while the craft rolls over. On a five inch that is one
 * swept radius, which is exactly the reach it has to clear. On a whoop it
 * threw the machine most of a RaceGOW opening into the air to right itself.
 *
 * So both are spans over FIVE_INCH_WORLD_R, frozen at module load: on the
 * field the arithmetic reduces to the constants they replaced, to the last
 * bit, and the whoop gets 0.044 m of halo and a 0.053 m hop.
 */
const TURTLE_CLEARANCE_SPAN = 0.15 / FIVE_INCH_WORLD_R;
const TURTLE_LIFT_SPAN = 0.18 / FIVE_INCH_WORLD_R;

/* The halo for the airframe currently seated, in WORLD metres, because the
 * clearance every caller measures is a world height above a world surface. */
export function turtleClearance() {
  return CRAFT_WORLD_R * TURTLE_CLEARANCE_SPAN;
}
/* And the hop, same frame, same rule. */
export function turtleLift() {
  return CRAFT_WORLD_R * TURTLE_LIFT_SPAN;
}
export const SNAP_SPEED = TURTLE_SPEED;
export const SNAP_RATE = TURTLE_RATE;
export const snapClearance = turtleClearance;

export function shouldEnterTurtle(upz, speed, rateMag, inContact, clearance, skip) {
  if (skip) {
    return false;
  }
  /* Upside down, not on its side. A 60 deg bank is still flight. */
  if (!(upz < TURTLE_INVERT_UPZ)) {
    return false;
  }
  if (speed >= TURTLE_SPEED || rateMag >= TURTLE_RATE) {
    return false;
  }
  /* Contact, or seated within the clearance halo. Contact alone cannot
   * latch a settled turtle: the plant's inverted rest sits on the
   * contact slop with no impulse (ground_settle's seated_halo zeroes
   * velocity without a hit), so sim_ground_contacts() reads 0 for the
   * whole rest and a real crash never prompted. An invert in the air is
   * still flight: the speed gate has already refused anything that has
   * fallen more than a few centimetres, and the halo is centimetres, not
   * metres, on either aircraft. */
  return inContact || clearance < turtleClearance();
}

export function shouldSnapUpright(upz, speed, rateMag, inContact, clearance, skip) {
  return shouldEnterTurtle(upz, speed, rateMag, inContact, clearance, skip);
}

export function shouldExitTurtle(upz) {
  return upz > TURTLE_EXIT_UPZ;
}

export function shouldParkTurtle(waiting, stickMag, rateMag, inContact) {
  if (!waiting) {
    return false;
  }
  if (!inContact) {
    return false;
  }
  if (stickMag >= TURTLE_STICK_MIN) {
    return false;
  }
  if (rateMag >= TURTLE_WAIT_RATE) {
    return false;
  }
  return true;
}

export function turtleFlipEase(u) {
  if (u <= 0) {
    return 0;
  }
  if (u >= 1) {
    return 1;
  }
  return u * u * (3 - 2 * u);
}

export function turtleFlipLift(u) {
  if (u <= 0 || u >= 1) {
    return 0;
  }
  return 4 * u * (1 - u) * turtleLift();
}

/*
 * Spherical interpolation without a single transcendental.
 *
 * This writes a plant pose through sim_set_pose, so it is in the physics
 * path, and CLAUDE.md is explicit that JS Math.sin, Math.cos and friends
 * may not be: they are not specified to bit precision and V8 and
 * SpiderMonkey disagree in the last places. The old body used Math.acos
 * and Math.sin, which is a determinism hole PROGRESS.md has carried as
 * known since the flip was written: a replay that spanned a turtle was
 * engine dependent. There is no sin or cos in the compiled libm to route
 * it through either, because the plant does not own one: sim_sqrt is the
 * whole of it.
 *
 * So do it with square roots. The square root of a unit quaternion is the
 * half rotation, and it is sqrt-only:
 *
 *   sqrt(q) = normalise(q.w + 1, q.x, q.y, q.z)
 *
 * Halve the relative rotation N times to get d^(1/2^N), and any dyadic
 * power d^(k/2^N) is the product of the halvings named by the set bits of
 * k. Quantising t onto that grid costs 1/1024 of the flip, which is a
 * third of a millisecond of a 380 ms animation, and buys an interpolation
 * that is bit-identical on every engine.
 *
 * It is a real slerp, not an nlerp standing in for one: constant angular
 * velocity, so the flip does not rush its own middle.
 */
const SLERP_BITS = 10;

export function turtleSlerpQuat(aw, ax, ay, az, bw, bx, by, bz, t, out) {
  const q = out || [0, 0, 0, 0];
  let dot = aw * bw + ax * bx + ay * by + az * bz;
  if (dot < 0) {
    bw = -bw;
    bx = -bx;
    by = -by;
    bz = -bz;
    dot = -dot;
  }
  if (!(t > 0)) {
    q[0] = aw;
    q[1] = ax;
    q[2] = ay;
    q[3] = az;
    return q;
  }
  if (t >= 1) {
    q[0] = bw;
    q[1] = bx;
    q[2] = by;
    q[3] = bz;
    return q;
  }
  const steps = 1 << SLERP_BITS;
  const k = Math.round(t * steps);
  if (k <= 0) {
    q[0] = aw;
    q[1] = ax;
    q[2] = ay;
    q[3] = az;
    return q;
  }
  if (k >= steps) {
    q[0] = bw;
    q[1] = bx;
    q[2] = by;
    q[3] = bz;
    return q;
  }

  /* d = a^-1 * b, the rotation the flip has to travel. dot >= 0 above, so
   * d.w >= 0 and this is the short way round. */
  let dw = aw * bw + ax * bx + ay * by + az * bz;
  let dx = aw * bx - ax * bw - ay * bz + az * by;
  let dy = aw * by - ay * bw - az * bx + ax * bz;
  let dz = aw * bz - az * bw - ax * by + ay * bx;

  /* Accumulate d^(k/2^N) from the set bits of k, halving as we go. Bit i
   * of k is worth d^(1/2^(N-i)), so walk the bits from the top down and
   * halve once per step. */
  let rw = 1;
  let rx = 0;
  let ry = 0;
  let rz = 0;
  for (let bit = SLERP_BITS - 1; bit >= 0; bit -= 1) {
    /* Halve FIRST. Bit i is worth d^(2^i / 2^N), which is d^(1/2^(N-i)),
     * so the top bit wants one halving and the bottom bit wants N. Doing
     * the multiply before the halving is off by exactly one and lands the
     * midpoint of a flip on its endpoint. */
    const hw = dw + 1;
    const h2 = hw * hw + dx * dx + dy * dy + dz * dz;
    if (h2 > 1e-18) {
      const inv = 1 / Math.sqrt(h2);
      dw = hw * inv;
      dx *= inv;
      dy *= inv;
      dz *= inv;
    } else {
      /* d.w = -1: a full turn, which has no unique half. Unreachable from
       * a real attitude, and the identity is the honest answer. */
      dw = 1;
      dx = 0;
      dy = 0;
      dz = 0;
    }
    if ((k >> bit) & 1) {
      const nw = rw * dw - rx * dx - ry * dy - rz * dz;
      const nx = rw * dx + rx * dw + ry * dz - rz * dy;
      const ny = rw * dy + ry * dw + rz * dx - rx * dz;
      const nz = rw * dz + rz * dw + rx * dy - ry * dx;
      rw = nw;
      rx = nx;
      ry = ny;
      rz = nz;
    }
  }

  /* out = a * d^t. */
  const ow = aw * rw - ax * rx - ay * ry - az * rz;
  const ox = aw * rx + ax * rw + ay * rz - az * ry;
  const oy = aw * ry + ay * rw + az * rx - ax * rz;
  const oz = aw * rz + az * rw + ax * ry - ay * rx;
  const n2 = ow * ow + ox * ox + oy * oy + oz * oz;
  const inv = n2 > 0 ? 1 / Math.sqrt(n2) : 1;
  q[0] = ow * inv;
  q[1] = ox * inv;
  q[2] = oy * inv;
  q[3] = oz * inv;
  return q;
}

/*
 * Flatten roll and pitch. Keep the body-x projection on the plant
 * xy plane as heading. 180 about x leaves +x alone, so (0,1,0,0)
 * becomes identity rather than a degenerate w/z flatten.
 *
 * Sqrt only, for the reason turtleSlerpQuat is: this lands in the plant.
 * The old body went through Math.atan2 to get the heading and Math.cos
 * and Math.sin to halve it, three transcendentals to produce a
 * quaternion that the half-angle identities give exactly. cos h and
 * sin h are the normalised forward vector already, and
 *
 *   cos(h/2) = sqrt((1 + cos h) / 2),  sin(h/2) = sin h / (2 cos(h/2))
 *
 * closes it. cos(h/2) is zero only at h = 180 degrees, where the
 * quaternion is a half turn about z and is written down directly.
 */
export function uprightPlantQuat(qw, qx, qy, qz) {
  const fx = 1 - 2 * (qy * qy + qz * qz);
  const fy = 2 * (qx * qy + qw * qz);
  const m2 = fx * fx + fy * fy;
  if (!(m2 > 1e-12)) {
    return [1, 0, 0, 0];
  }
  const inv = 1 / Math.sqrt(m2);
  const c = fx * inv;
  const sn = fy * inv;
  let half = 0.5 * (1 + c);
  if (half < 0) {
    half = 0;
  }
  const ch = Math.sqrt(half);
  if (ch < 1e-9) {
    /* Pointing at exactly minus x: a half turn about z. */
    return [0, 0, 0, 1];
  }
  return [ch, 0, 0, sn / (2 * ch)];
}

/*
 * Classify a ground arrival. Pure function, no allocation.
 *
 *   land    perch envelope: upright, slow. The shell may freeze.
 *   slide   props up, moving. Friction on the hull, no freeze.
 *   tumble  on its side or a blade down with speed. Roll it out.
 */
export function groundOutcome(descentRate, horizontal, tiltDeg) {
  if (tiltDeg > LAND_TILT_HARD_DEG) {
    return GROUND_TUMBLE;
  }
  const up = descentRate > 0 ? descentRate : 0;
  const speed = Math.sqrt(up * up + horizontal * horizontal);
  if (tiltDeg > LAND_TILT_MAX_DEG) {
    /* Blade down. Speed behind it is a tumble you fly out of. Crawling
     * is still a perch classification: the shell will not freeze
     * (canPerch refuses extra tilt) so the integrator keeps running
     * and a turtle or a power-out can happen. */
    if (speed > LAND_TIP_SPEED_MAX) {
      return GROUND_TUMBLE;
    }
    return GROUND_LAND;
  }
  if (descentRate > LAND_DESCENT_MAX || horizontal > LAND_HORIZONTAL_MAX
      || speed > PERCH_SPEED) {
    return GROUND_SLIDE;
  }
  return GROUND_LAND;
}

/*
 * Clip-through / stuck catch.
 *
 * Bounce is still the rule. This is the exception for the one state
 * bounce cannot leave: the hull's CENTRE is inside a solid, the bounce
 * loop failed to eject and the craft is jittering in place, or the
 * craft has fallen through the terrain. The shell freezes, says
 * Crashed, and puts the quad back on the line.
 *
 * It must not fire on a bounce that clears, a perch, a turtle, a slide
 * along a wall, a roof sit, a graze, leftover hull overlap with the
 * centre still outside, or a single tunneled frame that the next bounce
 * rewinds. Deep centre-inside (CLIP_DEEP) fires on the first frame:
 * that is already through a face, not slop. The tests in suiteClipCatch
 * are the contract.
 *
 * CLIP_CENTER_EPS is a hair over BOUNCE_SEPARATION: start-inside only
 * nudges that far, so a centre more than that inside is not leftover
 * slop, it is through the face.
 */
export let CLIP_CENTER_EPS = 0.010;
export let CLIP_DEEP = 0.08;
export const CLIP_CONFIRM_MS = 180;
export const STUCK_UNRESOLVED_MS = 350;
export let STUCK_TRAVEL_MAX = 0.40;
export let BURIED_DEPTH = 0.22;
export const BURIED_CONFIRM_MS = 180;
export const CLIP_CRASH_HOLD_MS = 800;
export const CLIP_SPAWN_GRACE_MS = 500;

/*
 * THE THRASH CATCH: the state none of the three above can see.
 *
 * The owner's report was "when i start glitching and flipping around when
 * stuck on an obstacle or mesh and i can't turtle out nor can i right it".
 * Walk the three detectors against that and every one of them declines:
 *
 *   inside   the centre is not in a solid, it is wedged against one
 *   stuck    needs `unresolved`, and the bounce loop IS resolving, once
 *            per contact, over and over
 *   buried   the terrain is not above it
 *
 * and turtle declines too, because shouldEnterTurtle wants the craft
 * still (under TURTLE_RATE) and genuinely inverted, and a quad winding
 * itself up against a wall is neither. So the pilot has no way out. That
 * is the hole.
 *
 * What the state actually looks like from here is simple: the craft is in
 * contact, it is either spinning hard or the pilot is holding real
 * throttle, and it has gone nowhere for most of a second. Any one of
 * those alone is ordinary flying. Together they are not: a quad that has
 * been touching something and burning throttle for 700 ms without
 * covering 60 cm is not flying, whatever the attitude says.
 *
 * The travel gate is what keeps honest flying out of it. Sixty centimetres
 * is under two frames of a slow crawl and far under any scrape, so a wall
 * ride, a bounce that clears, a gate rub and a hard flip all leave.
 */
export const THRASH_RATE = 12.0;      /* rad/s, about 690 deg/s */
/*
 * Hover measures 0.28 on this plant (verify check 5). At 0.55 the rotors
 * are asking for close to four times hover thrust, so a craft that has not
 * covered 60 cm in 700 ms of that is being held, not underpowered. The
 * first draft used 0.35, which is barely above hover and fires on a pilot
 * sitting on a roof deciding what to do next.
 */
export const THRASH_THROTTLE = 0.55;
export const THRASH_MS = 700;
export let THRASH_TRAVEL = 0.60;

/*
 * WHERE A CRASHED CRAFT IS PUT BACK: SET DOWN ON A FLAT SURFACE, the ground
 * or a roof top, as near as possible to where the accident happened, so the
 * run carries on and the pilot takes off again from a standstill. The
 * owner's rule, 24 September: "recovery after crash should always be from a
 * flat surface (the ground or roof top)".
 *
 * It used to be the nearest clear AIR, handed back level and at rest. That
 * was a quad in mid air with its motors stopped, which sagged half a metre
 * before a pilot could catch it, and it found clear air on top of a room's
 * ceiling slab, where the whoop sat on the roof: see PROGRESS.md for both.
 * A craft that is set down does neither.
 *
 * `surfaceAt(x, z, fromY)` is the map's own contact surface, view.height:
 * the ground, a deck or a roof top that a craft at fromY over (x, z) would
 * come down on. It is the surface the landing judgement uses, so a craft set
 * down on it is simply landed. A solid that is only a collider, a car roof
 * or a room's ceiling slab, is not one, and is not a place to be put.
 *
 * A spot is a candidate when
 *   the surface is flat under the craft: every footprint sample is within
 *     half the rest height of it, so a kerb edge, a stair or a roof edge is
 *     not somewhere to be set down;
 *   the parked hull is clear of every collider. Touching is not overlap,
 *     so a roof whose solid top IS the surface is something to stand on.
 *     And a still box whose flat top sits within a rest height ABOVE the
 *     surface is what the craft stands on instead: it is seated on the box.
 *     Measured in the city, a roof reported at 6.2 m is a box whose top is
 *     6.233 m for fifteen metres of it; a landing meets the box first, and
 *     a recovery that refused the overlap sent the craft back to the start
 *     line from most of that roof;
 *   there is room over it to take off: the parked hull, lifted straight up
 *     by TAKEOFF_ROOM, meets nothing. Clear at rest is not the same thing.
 *     The owner, 2026-09-27: "if i crash under the base of a crane on a map
 *     i clip through the base of the crane, and get re positioned under the
 *     crane base stopping me from taking off again". Measured on Hibari
 *     Yard: the mast's lowest frame bar runs round its foot 0.19 m up, a
 *     parked five inch's hull stops 0.014 m under it, and a crash at the
 *     foot of the mast was set down there, clear of everything and unable
 *     to rise, 216 times in 2523 crash points around it;
 *   and it is on the pilot's side of everything: the straight line from
 *     `from`, the last place the craft's centre was in the open, to the
 *     parked craft goes through no solid. See segmentCrossesAny. `from` may
 *     be null, which skips this.
 *
 * Of the candidates straight down and on rings out to 3.5 m, the one nearest
 * the crash wins, measured in three dimensions: a craft that crashed over a
 * roof edge is set down on the roof a metre away, not on the street seven
 * metres below. The spot is written to out.x, out.y (the parked centre),
 * out.z and out.surface.
 *
 * `keepOut`, when given, is the map's traffic (src/maps/built/traffic.js
 * roadKeepOut): a spot in a car's path is not a candidate, because a landed
 * craft is not stepped and the car would drive through it, and the verge
 * square off each road from the crash is offered beside the rings, so a
 * crash on a road is set down on the nearest verge (the owner, 2026-09-26).
 * Null on every map without cars, which is set down exactly as before.
 */
/*
 * The rings start a quarter metre out. With only 1, 2 and 3.5 m, a craft
 * left standing on its nose at the foot of the city's shopfront (the state
 * stuckTick in main.js sets down automatically) had every candidate either
 * across the kerb step, unreachable in a straight line, or inside the shop,
 * and went back to the start line; the plain answer, the same pavement a
 * quarter metre out from the wall, was never asked. Measured 2026-09-24.
 */
const RECOVER_OUT = SIM_RECOVER_OUT.slice();
const RECOVER_DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
const FOOTPRINT = [[1, 0], [-1, 0], [0, 1], [0, -1],
  [Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2]];
const FLAT_TOL = 0.5;
/* A millimetre over a seated box top. Not behaviour, a margin: the boxes
 * are float32 and the hull is float64, and exactly touching read as clear
 * where this was measured, but a rounding the other way would refuse a
 * whole roof. It did, on 2026-12-09: the Quad Ball arena's pitch is a box
 * 0.06 m high, its top 0.0599999986 in float32, and a hull seated on it
 * touched it with no overlap at all, which the seat rule in restSpotAt did
 * not take, so X found no spot anywhere on the pitch and fell back to the
 * full reset. A touch (an overlap of nothing) is seated too now. */
const SEAT_CLEAR = 0.001;
/* How far the parked hull must be able to rise before it meets anything, in
 * swept radii: a whole swept diameter, which is room to lift off the surface
 * and lean the craft into a direction without an arm touching what is over
 * it. It is a length about the aircraft for the reason the turtle's halo is,
 * and both airframes are 0.1735 m swept in the world, so it is 0.347 m for
 * either. Under a bench, a car or a lattice's bottom bar is refused; under a
 * table, a deck or a room's ceiling is not. */
const TAKEOFF_ROOM_SPAN = 2;

/*
 * HOW MUCH ROOM A SET DOWN PREFERS ROUND THE PARKED HULL, sideways, in
 * metres: the same swept diameter the takeoff room above is, 0.347 m.
 * bug-fe9215c0, on a built map (measured here on Hibari Yard): "partially
 * clipping on to walls when crashing on them and stutters until it can
 * finally get away from the wall", expecting "respawn further from objects
 * and walls after a crash".
 *
 * The rule before this took the NEAREST spot whose parked hull, prop discs
 * included, was clear, and "touching is not overlap". Measured on 1434
 * crashes at the foot of the yard's 104 wall boxes, 0.12 m off each face at
 * three heights, through the shell's own search: every one was set down, the
 * least room round the parked hull was 1 cm, 5 percent had under 5 cm and 16
 * percent under 10, the median 15 cm. A craft parked a centimetre off a wall
 * leans a centimetre into it on the first touch of the sticks, and what a
 * pilot sees is a quad kissing the brick and being pushed off it again.
 *
 * So a spot with REST_MARGIN of open room on every side (eight directions,
 * see restRoomAt) is preferred to a nearer one without it, and when there is
 * none in reach the nearest clear spot is taken as before, so nothing that
 * was set down is now sent to the line. Measured on the same crashes: 1420
 * of 1434 had a spot with it, none was left with under 5 cm (70 were), the
 * median set down moved from 0.25 m to 0.50 m from the crash, the 90th
 * percentile did not move, and the room round the parked hull rose from 15
 * cm at the median to 47 cm. It is a preference, not a rule: the owner's "as
 * near as possible to where the accident happened" (24 September) still
 * picks among the spots that have room, and still wins when none has.
 *
 * AND THE PREFERENCE IS BOUNDED. A spot with room is taken only if it is
 * within REST_MARGIN_DRAG of the nearest clear spot, so that the wish for
 * room can never drag a craft far from where it crashed: in a narrow gap or a
 * tunnel the nearest clear spot is in the crash's own cell and a roomy one may
 * be at the far end of the search. With the bound at 0.75 m and above the
 * outcome on the 1434 crashes is the same as with none; at 0.5 m, 14 were
 * still left under 5 cm. One metre leaves the rings' widest step of 0.75 m
 * room to be crossed.
 */
/* REST_MARGIN was CRAFT_WORLD_R times the span, read once at module load,
 * when the five inch is seated: 0.347 m, and both airframes are that size
 * at a world scale of 1. It stays that number, in sim metres, and follows
 * the world scale through seatWorldLengths like the lengths above. */
const SIM_REST_MARGIN = CRAFT_WORLD_R * TAKEOFF_ROOM_SPAN;
let REST_MARGIN = SIM_REST_MARGIN;
let REST_MARGIN_DRAG = SIM_REST_MARGIN_DRAG;

/* Can a craft be set down on the surface under (px, pz), seen from fromY?
 * Writes the parked centre and the surface to `out` when it can. */
export function restSpotAt(colliders, surfaceAt, restHeight, px, pz, fromY, out) {
  const s = surfaceAt(px, pz, fromY);
  if (!Number.isFinite(s)) {
    return false;
  }
  const r = CRAFT_WORLD_R;
  const tol = restHeight * FLAT_TOL;
  for (let i = 0; i < FOOTPRINT.length; i += 1) {
    const h = surfaceAt(px + FOOTPRINT[i][0] * r, pz + FOOTPRINT[i][1] * r, fromY);
    if (!(Math.abs(h - s) <= tol)) {
      return false;
    }
  }
  let seat = s;
  if (colliders) {
    /* The level hull at y, or swept from y up by `rise`. */
    const hull = (y, rise = 0) => colliders.hit(px, y, pz, px, y + rise, pz, craftVerticalHalf(0), 0, 0, 0, 1, craftVerticalOffset());
    let kind = hull(seat + restHeight);
    if (kind >= 0 && colliders.hitMoving < 0 && colliders.hitIndex >= 0 && colliders.fbox[colliders.hitIndex] === 1
      && colliders.hitNy > 0.5 && colliders.hitPen === 0 && colliders.hitOverlap >= 0
      && colliders.hitOverlap <= restHeight) {
      seat += colliders.hitOverlap + SEAT_CLEAR;
      kind = hull(seat + restHeight);
    }
    if (kind >= 0) {
      return false;
    }
    if (hull(seat + restHeight, r * TAKEOFF_ROOM_SPAN) >= 0) {
      return false;
    }
  }
  out.x = px;
  out.y = seat + restHeight;
  out.z = pz;
  out.surface = seat;
  return true;
}

/*
 * Is there `margin` of open room on every side of a craft parked with its
 * centre at (x, y, z)? The parked hull, prop discs included, moved that far
 * in each of eight directions, meets nothing. Sideways only: the room over
 * it is restSpotAt's own rule. With no colliders there is nothing to be near.
 */
export function restRoomAt(colliders, x, y, z, margin = REST_MARGIN) {
  if (!colliders) {
    return true;
  }
  for (let i = 0; i < FOOTPRINT.length; i += 1) {
    const px = x + FOOTPRINT[i][0] * margin;
    const pz = z + FOOTPRINT[i][1] * margin;
    if (colliders.hit(px, y, pz, px, y, pz, craftVerticalHalf(0), 0, 0, 0, 1, craftVerticalOffset()) >= 0) {
      return false;
    }
  }
  return true;
}

const restProbe = { x: 0, y: 0, z: 0, surface: 0 };
const restNear = { x: 0, y: 0, z: 0, surface: 0 };

export function findRestSpot(colliders, surfaceAt, restHeight, x, y, z, from, out, keepOut = null) {
  /* The nearest spot that is clear, and the nearest that is clear AND has
   * REST_MARGIN of room: see REST_MARGIN. `out` takes the second as it is
   * found, and the first when there is no second or the second is more than
   * REST_MARGIN_DRAG farther from the crash. */
  let best = Infinity;
  let roomy = Infinity;
  const consider = (px, pz) => {
    if (!restSpotAt(colliders, surfaceAt, restHeight, px, pz, y, restProbe)) {
      return;
    }
    if (keepOut && keepOut.blocks(restProbe.x, restProbe.z, restProbe.surface, CRAFT_WORLD_R)) {
      return;
    }
    if (from && colliders
      && colliders.segmentCrossesAny(from.x, from.y, from.z, restProbe.x, restProbe.y, restProbe.z)) {
      return;
    }
    const dx = restProbe.x - x;
    const dy = restProbe.y - y;
    const dz = restProbe.z - z;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < best) {
      best = d;
      restNear.x = restProbe.x;
      restNear.y = restProbe.y;
      restNear.z = restProbe.z;
      restNear.surface = restProbe.surface;
    }
    if (d < roomy && restRoomAt(colliders, restProbe.x, restProbe.y, restProbe.z)) {
      roomy = d;
      out.x = restProbe.x;
      out.y = restProbe.y;
      out.z = restProbe.z;
      out.surface = restProbe.surface;
    }
  };
  for (let ri = 0; ri < RECOVER_OUT.length; ri += 1) {
    const r = RECOVER_OUT[ri];
    if (r === 0) {
      consider(x, z);
      continue;
    }
    for (let di = 0; di < RECOVER_DIR.length; di += 1) {
      consider(x + RECOVER_DIR[di][0] * r, z + RECOVER_DIR[di][1] * r);
    }
  }
  if (keepOut) {
    keepOut.verges(x, z, CRAFT_WORLD_R, consider);
  }
  if (roomy < Infinity && Math.sqrt(roomy) <= Math.sqrt(best) + REST_MARGIN_DRAG) {
    return true;
  }
  if (best < Infinity) {
    out.x = restNear.x;
    out.y = restNear.y;
    out.z = restNear.z;
    out.surface = restNear.surface;
    return true;
  }
  return false;
}

export function makeClipWatch() {
  return {
    insideMs: 0,
    stuckMs: 0,
    buriedMs: 0,
    ax: 0,
    ay: 0,
    az: 0,
    haveAnchor: false,
    thrashMs: 0,
    tx: 0,
    ty: 0,
    tz: 0,
    haveThrash: false,
  };
}

export function resetClipWatch(watch) {
  watch.insideMs = 0;
  watch.stuckMs = 0;
  watch.buriedMs = 0;
  watch.ax = 0;
  watch.ay = 0;
  watch.az = 0;
  watch.haveAnchor = false;
  watch.thrashMs = 0;
  watch.tx = 0;
  watch.ty = 0;
  watch.tz = 0;
  watch.haveThrash = false;
  return watch;
}

function clipWatchExempt(sample) {
  return Boolean(
    sample.launchStaging
    || sample.hold
    || sample.poseLock
    || sample.spawnGrace,
  );
}

function clipWatchSoft(sample) {
  return Boolean(sample.landed || sample.turtle);
}

/*
 * Advance the watch by one frame. sample:
 *   skip fields via clipWatchExempt (launch, hold, harness lock)
 *   landed / turtle still allow an INSIDE crash: a perch frozen
 *   inside a wall is the glitch, not a landing
 *   spawnGrace     just respawned; ignore leftover pad overlap
 *   interiorDepth  centre vs the last leftover solid, metres, signed
 *   unresolved     bounce loop ended still overlapping
 *   roofContact    leftover overlap, outward normal mostly up, centre
 *                  not inside. A deck sit, not a clip.
 *   buriedDepth    metres below height(), 0 if above
 *   x, y, z        world position, for the stuck travel gate
 *   contact        a solid contact was resolved this tick
 *   rateMag        body rate magnitude, rad/s
 *   throttle       throttle channel, 0 to 1
 * Returns 'inside' | 'stuck' | 'buried' | 'thrash' | null.
 */
export function clipWatchTick(watch, sample, dtMs) {
  if (clipWatchExempt(sample)) {
    resetClipWatch(watch);
    return null;
  }
  const dt = dtMs > 0 ? dtMs : 0;

  /* Through a face, not 8 mm of bounce slop. One frame is enough. */
  if (sample.interiorDepth >= CLIP_DEEP) {
    return 'inside';
  }

  if (sample.interiorDepth > CLIP_CENTER_EPS) {
    watch.insideMs += dt;
  } else {
    watch.insideMs = 0;
  }

  const soft = clipWatchSoft(sample);
  /*
   * Centre INSIDE the face. Hull overlap with the centre still outside is
   * a bounce leftover, not a stuck crash.
   *
   * This used to read `>= 0`, which is not that test and never was. The
   * signed reading only exists on the landed branch: a FLYING craft is
   * handed obsInterior, which starts at 0 and is only ever raised, so
   * "centre outside" arrives here as exactly 0 and `>= 0` accepted it.
   * The guard the comment describes therefore did not exist, and the rule
   * reduced to "still overlapping for 350 ms without moving 40 cm", which
   * is the definition of a wall ride.
   *
   * Measured on the town's training wall, flown at it head on through
   * Betaflight and the plant: SIX approaches from 4.0 to 11.3 m/s, six
   * crashes, every one of them clipCrashKind 'stuck', none of them a Wall
   * Tap. That is the owner's "the wall tap ended in a crash rather than a
   * tap", and it is not a recogniser fault at all: the run was already
   * over before the recogniser was asked.
   *
   * CLIP_CENTER_EPS rather than a bare 0, to match the insideMs
   * accumulator three lines up and to keep float noise on a resting
   * contact out of it. A craft actually buried still trips this, and
   * still trips insideMs and buriedMs besides.
   */
  const stuckCandidate = !soft
    && sample.unresolved
    && !sample.roofContact
    && sample.interiorDepth > CLIP_CENTER_EPS;
  if (stuckCandidate) {
    if (!watch.haveAnchor) {
      watch.ax = sample.x;
      watch.ay = sample.y;
      watch.az = sample.z;
      watch.haveAnchor = true;
      watch.stuckMs = 0;
    }
    watch.stuckMs += dt;
  } else {
    watch.haveAnchor = false;
    watch.stuckMs = 0;
  }

  if (!soft && sample.buriedDepth >= BURIED_DEPTH) {
    watch.buriedMs += dt;
  } else {
    watch.buriedMs = 0;
  }

  if (watch.insideMs >= CLIP_CONFIRM_MS) {
    return 'inside';
  }

  if (watch.haveAnchor && watch.stuckMs >= STUCK_UNRESOLVED_MS) {
    const dx = sample.x - watch.ax;
    const dy = sample.y - watch.ay;
    const dz = sample.z - watch.az;
    const travel = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (travel < STUCK_TRAVEL_MAX) {
      return 'stuck';
    }
    watch.ax = sample.x;
    watch.ay = sample.y;
    watch.az = sample.z;
    watch.stuckMs = 0;
  }

  if (watch.buriedMs >= BURIED_CONFIRM_MS) {
    return 'buried';
  }

  /* Thrash: in contact, spinning hard or under real throttle, and going
   * nowhere. Ordered last because it is the slowest to confirm and the
   * three above name the cause more precisely when they apply. */
  /* `contact` is an OBSTACLE contact, never a ground one. A quad on the
   * grass has its own ways out (fly off it, turtle, or the ground model's
   * own settle), and counting the ground here fired on two ordinary
   * states: a slow takeoff, which touches the plane at full throttle by
   * definition, and a hover low enough to brush it. takingOff is refused
   * outright for the same reason. */
  const thrashCandidate = !soft
    && !sample.takingOff
    && Boolean(sample.contact)
    && (sample.rateMag >= THRASH_RATE || sample.throttle >= THRASH_THROTTLE);
  if (thrashCandidate) {
    if (!watch.haveThrash) {
      watch.tx = sample.x;
      watch.ty = sample.y;
      watch.tz = sample.z;
      watch.haveThrash = true;
      watch.thrashMs = 0;
    }
    watch.thrashMs += dt;
    if (watch.thrashMs >= THRASH_MS) {
      const dx = sample.x - watch.tx;
      const dy = sample.y - watch.ty;
      const dz = sample.z - watch.tz;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < THRASH_TRAVEL) {
        return 'thrash';
      }
      /* It IS covering ground. Re-anchor and keep watching rather than
       * latching, the same way the stuck gate does. */
      watch.tx = sample.x;
      watch.ty = sample.y;
      watch.tz = sample.z;
      watch.thrashMs = 0;
    }
  } else {
    watch.haveThrash = false;
    watch.thrashMs = 0;
  }

  return null;
}

