/*
 * race.js: the race. Gate sequencing, lap timing, best lap, and gate
 * frame contact.
 *
 * Scoring aperture is the glowing RING, not the outer frame: the ring is
 * what a pilot aims at. Detection is a swept box in the gate's local
 * frame, the opening extruded a short way along the direction of travel,
 * so a line through the hole at an angle still counts and a dive gate
 * scores against the same plane the mesh stands in.
 *
 * Lap times run on the SIMULATION clock, interpolated to the crossing
 * point, not on the wall clock: a frame hitch freezes the quad, and a
 * scoreboard that keeps counting while the physics stands still would
 * punish slow machines. The whole project is built on deterministic
 * physics; the timing is only honest if it reads the same clock.
 *
 * Touching a gate frame voids the lap rather than destroying the craft:
 * no real race kills you for a gate tap, the penalty is your lap.
 *
 * All of this runs in Three.js world space (y up), downstream of the
 * physics. Nothing here feeds back into the simulation.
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

/*
 * The scoring aperture is the aperture the pilot can SEE, taken from the
 * scene's own measured openings rather than restated here.
 *
 * This file used to carry its own copy of the gate's geometry: GATE_HALF_W
 * 3.0, GATE_H 5.0, RING_R 1.9, CRAFT_R 0.25. Three of those four disagreed
 * with what scene.js drew, and the scoring test subtracted the craft radius
 * from the torus CENTRELINE while ignoring the tube, so a craft could be
 * credited with a clean pass while its body passed through the ring. A gate
 * that scores differently from how it looks is a gate the pilot cannot learn.
 *
 * Frame contact used to live here too and it voided the lap. It does not any
 * more: the frame is solid, collision is src/game/collide.js, and hitting
 * one is a crash. The owner's words were that the gates need to be solid.
 *
 * The scoring hole is the visible opening, minus a fingernail of margin.
 * Folding the craft radius in on top of that was a second shrink: a 1.75 m
 * gate offered 1.40 m, and a clean line near the stile did not count.
 * Collision already owns a clip of the tube.
 */
import { fastestLap, fastestThreeConsecutive, MICRO_SCALE } from './track.js';
/* What an opening is when it is not a rectangle: pure arithmetic, no Three.js, shared with the
 * scene that draws the frame and the builder that draws the ring. */
import {
  clipToPolygon, clipToShape, insetPolygon, insidePolygon, insideShape,
} from '../props/aperture.js';

/*
 * How far the scoring volume sticks out either side of the opening, metres.
 *
 * A zero-thickness plane is exact when you fly square through the middle
 * and silent when you do not: a dive, a split-S, a line that clips the
 * near edge of a thick hoop, all cross the midplane outside the rectangle
 * even though the craft went through the hole the pilot can see. Half a
 * metre of depth is the frame's own thickness plus a little, enough that
 * a path through the visible opening intersects the box, not enough that
 * flying past the gate to one side can clip it.
 */
const PASS_DEPTH = 0.5;
/*
 * The same, on a micro track, and half a metre there is not a little, it is
 * most of a lap.
 *
 * A RaceGOW gate is 0.711 m square out of 26.7 mm pipe, and the adjacent
 * gate rule puts the next one 0.762 m away centre to centre. A 0.5 m depth
 * either side is a ONE METRE deep box round a 0.711 m hole, so the scoring
 * volumes of two gates in a legal side by side pair OVERLAP, and a pass
 * through one would credit the other.
 *
 * 0.045 is the frame's own thickness plus a little, on the same reasoning
 * the full sized figure gives: the pipe is 26.7 mm, so a path through the
 * visible opening intersects the box, and two gates 0.762 m apart keep
 * 0.672 m of clear air between their boxes.
 */
const PASS_DEPTH_MICRO = 0.045;
/* Keep the scoring hole a fingernail inside the PVC so a pass credited
 * here is a pass that did not have to tunnel the tube. Collision already
 * owns a real clip. This is not the craft radius: folding that in stole
 * 35 cm off a 1.75 m opening and made a clean edge line miss. */
const PASS_MARGIN = 0.02;
/*
 * 2 cm is a hundredth of a 1.75 m opening and it is a THIRTY FIFTH of a
 * 0.711 m one, which is a different rule about a different aircraft. The
 * fingernail this is meant to be is a fingernail of the PIPE, and the pipe
 * is 26.7 mm rather than 33, so 8 mm is the same proportion of the same
 * object. A whoop that shaves the tube by 8 mm has already hit it, and
 * collision owns that.
 */
const PASS_MARGIN_MICRO = 0.008;

/*
 * THE LEAST FLYING BETWEEN TWO STATIONS, which is one pass depth.
 *
 * A pass is credited anywhere in a box that reaches the pass depth either
 * side of an opening's plane, and nothing asked the craft to have gone
 * anywhere between one credit and the next. Two stations whose boxes share
 * ground could therefore both be credited from one spot. The Orbit course
 * on the board is two flags at one pole, (30, 24); as its line is solved
 * they score one square, passed one way and then the other, and a craft
 * rocking in that square was credited both in two frames. The board holds
 * 10 ms and 15 ms laps of it (the owner, 2026-09-26, POLISH-PLAN.md item 5).
 *
 * So after a credit the next station waits for this much more flying. One
 * pass depth is what takes a craft from the face of a box, where it is
 * credited, to the opening's own plane. It is the smallest length that
 * separates two credits by real travel, and it has to stay under the box's
 * whole depth, because two stations at one point with one direction of
 * travel are flown as ONE pass: RaceGOW6 Track 1 has two gates standing on
 * the same spot in its order, its racing line has no length between them,
 * and a longer rule would refuse every lap its board holds. At one pass
 * depth that straight pass is credited at the face and at the plane, with
 * the other half of the box to spare.
 *
 * Measured against every course in tracks/ and all 41 on the board, the
 * shortest racing line leg between two DIFFERENT points is 0.28 m (a flag
 * standing just in front of a gate on WCMRC Round 5 and 2022 MultiGP GQ),
 * and that pair is still credited with 0.78 m to spare, because the gate's
 * box starts before the flag's plane. Flown on their racing lines, three
 * laps each, every course credits every station it did and closes the
 * same laps; where two boxes overlap the second credit comes up to 35 ms
 * later in the lap, which moves a split and not a lap time. PROGRESS.md,
 * 2026-09-26, has the run.
 *
 * Distance and not time, because the race is timed on the sim clock and a
 * rule in milliseconds would move with the craft's speed. It counts only
 * the travel the race is judging (see update's `allow`).
 */
const LEG_MIN_DEPTHS = 1;

/*
 * THE SAME OPENING TWICE IN A ROW IS TWO PASSES, NOT ONE.
 *
 * 2022 AU Nationals flies its gate "32-36" twice running: through it, round
 * a loop its document marks with three waypoints, and through it again. The
 * rule above cannot tell that from RaceGOW6 Track 1's pair of different
 * gates on one spot, which ARE flown as one pass, because a distance is all
 * it looks at: one straight pass through 32-36 was credited at the box's
 * face and again at its plane, and the lap skipped the loop (the owner,
 * 2026-09-26: "fix the au nats track").
 *
 * What does tell them apart is the opening itself. An opening credited
 * while the craft is still inside its box is HELD, and a held opening is not
 * credited again until the craft has left that box, by any way out. Two
 * different openings on one spot are two openings, and nothing about them
 * changes. The opening is its element and hole (openingKey); a station with
 * no element (the built in circuit) is its own opening. A one gate course is
 * the same case as 32-36, and was a lap in half a metre.
 */
function openingKey(g, k) {
  return g.elementId != null ? `${g.elementId}#${g.apertureIndex ?? k}` : `@${g.idx}#${k}`;
}

/*
 * The same length in a DOCUMENT's metres, for the builder's warning that
 * two stations of a flying order stand closer than it
 * (src/trackbuilder/warnings.js). A room's constants are RaceGOW's own
 * metres, which are its document's; the race pays MICRO_SCALE on them once,
 * in the constructor, for the room as built.
 */
export function stationLegMin(trackClass = 'full') {
  return (trackClass === 'micro' ? PASS_DEPTH_MICRO : PASS_DEPTH) * LEG_MIN_DEPTHS;
}

const DEFAULT_KEY = 'webfpv.bestLapMs';

/*
 * PRACTICE: a run with no lap limit, offered on the launch card beside 1, 3
 * and 5 laps.
 *
 * It is a lap count of zero, stored in the same `laps` setting, on the rule
 * FPS_CAPS in src/ui/ui.js already uses for uncapped. A word would read
 * better in localStorage and would not survive there: loadSettings keeps a
 * stored value only when its type matches the default's, and the default
 * is a number, so a stored 'practice' would quietly come back as 3.
 *
 * Nothing in the Race changes for it. A practice lap is timed, split,
 * flashed and held against the record exactly as a counted one is, because
 * a lap is a lap. What practice takes away is the END of the run, and with
 * it the results screen, and the public board: submitBoardTime in
 * src/main.js will not send a lap flown in practice.
 */
export const PRACTICE_LAPS = 0;
/* How far outside a hole, in its half sizes, a crossing of the gate's plane
 * is still a miss of it and not a flight past it: see missedGate. */
const MISS_REACH = 2.2;

/*
 * Is a run of `runLaps` over once `lapsDone` clean laps are in?
 *
 * One copy of the rule. main.js ends the run on it, and
 * src/trackbuilder/selftest.js checks it, which used to write the
 * comparison out again beside the laps it was checking.
 */
export function runComplete(lapsDone, runLaps) {
  return runLaps !== PRACTICE_LAPS && lapsDone >= runLaps;
}

/*
 * A gate's own frame, from its heading and pitch. Exported because
 * render/scene.js had travelAxis written out again, and the direction of
 * travel through a gate deciding two different things in two files is how a
 * dive gate ends up drawn along one axis and scored along another. The game
 * owns this: the renderer imports it, never the other way round.
 */
export function gateAcross(heading) {
  return { x: -Math.cos(heading), y: 0, z: Math.sin(heading) };
}

export function gateUp(heading, pitch) {
  const sp = Math.sin(pitch);
  return { x: sp * Math.sin(heading), y: Math.cos(pitch), z: sp * Math.cos(heading) };
}

export function travelAxis(heading, pitch) {
  const cp = Math.cos(pitch);
  return { x: -cp * Math.sin(heading), y: Math.sin(pitch), z: -cp * Math.cos(heading) };
}

/*
 * THE OPENINGS OF THE GATES COMBINED INTO A STATION, as the race scores them: one rectangle for each, as a polygon
 * about the head's own centre (centreY is the height of that centre in the frame the race works in) and the smallest
 * box about the same centre that holds it, which is what the race clips a crossing to before it tests the corners.
 * `first` is the index the first one takes, after the head's own opening. The same function builds them for the
 * game and for the checks, so a check that passes is a check of the openings a pilot flies.
 */
export function alsoOpenings(centreY, also, first = 1) {
  return (also ?? []).map((m, k) => {
    const hw = m.clearW * 0.5;
    const hh = m.clearH * 0.5;
    return {
      shape: 'poly',
      index: first + k,
      sillH: centreY + m.up - hh,
      centreY,
      clearW: (Math.abs(m.across) + hw) * 2,
      clearH: (Math.abs(m.up) + hh) * 2,
      poly: [
        [m.across - hw, m.up - hh], [m.across + hw, m.up - hh], [m.across + hw, m.up + hh], [m.across - hw, m.up + hh],
      ],
    };
  });
}

/* The same shape ui.js formatTime writes: no leading "0:" under a minute.
 * The flash and the results table used to spell one lap two ways. */
export function fmt(ms) {
  if (ms == null || !Number.isFinite(ms)) {
    return '--:--.--';
  }
  /* Hundredths first, then the minute carried, as formatTime: 59.996 s is
   * 1:00.00, never 60.00. */
  const cs = Math.round(ms / 10);
  const m = Math.floor(cs / 6000);
  const s = ((cs - m * 6000) / 100).toFixed(2);
  if (m > 0) {
    return `${m}:${s.padStart(5, '0')}`;
  }
  return s;
}

export class Race {
  /* gates: [{ position: Vector3 (base, on terrain), heading: rad }] in
   * scene order along the curve. The first non-virtual gate times the lap.
   *
   * The craft spawns facing opposite the curve's parameter direction
   * (verified numerically: spawn forward dot tangent = -1), so the course
   * as flown runs 0, 7, 6, ... 1, 0. The gates are stored in that flying
   * order, and each heading is flipped so local +z is the direction of
   * travel. */
  constructor(gates, trackClass = 'full') {
    /*
     * The track class, and it reaches here for one reason: the scoring
     * volume. Everything else about a race is class free, because a lap is a
     * lap and three consecutive is three consecutive whatever size the
     * aircraft is. But the box a pass is measured against is a LENGTH, and
     * the full sized one is wider than the gap RaceGOW leaves between two
     * gates.
     */
    this.micro = trackClass === 'micro';
    /* Set by the shell on a RaceGOW track of any size: see lastThreeBest. */
    this.callThree = false;
    /*
     * THE WEIGHT THE LAPS ARE FLOWN AT, the shell's Weight slider, stamped on
     * every clean lap in the log so the board is told the weight of the lap
     * it is sent (boardRow below). The shell keeps it equal to the weight
     * the module is flying (setWeight, from applySettings in main.js, which
     * a lap the change lands in carries on and is filed Tuned, see this.mixed). Null until the shell
     * says, and the shell says before anything can be flown.
     */
    this.weight = null;
    /*
     * WHETHER THE LAPS ARE FLOWN OFF THE STOCK AIR OR MOTORS, flight feel
     * tuning's two sliders (src/share/tune.js), stamped on a lap the same way
     * and for the same reason as the weight. Unlike the weight it is not
     * printed on the board: a lap flown on a quad that grips the air or pulls
     * differently is a lap on another aircraft, and the board has nowhere to
     * say which, so such a lap was left out of boardRow altogether; it now goes up tagged. The shell
     * keeps it equal to what the module is flying (setTuned, from
     * applySettings in main.js, which voids a lap the change lands in).
     */
    this.tuned = false;
    /*
     * A SETTING CHANGED INSIDE THE RUNNING LAP. It used to void the lap; the
     * owner overruled that on 2026-10-24 ("they will never go fast cause they
     * had to stop to change the setting"). The lap carries on and counts, but
     * it was flown on two machines, so it is filed as Tuned and goes up the
     * way a tuned lap does. Cleared when the next lap starts.
     */
    this.mixed = false;
    /*
     * THROUGH THE ROOM'S FACTOR, BECAUSE BOTH MICRO FIGURES ARE DERIVED FROM
     * RACEGOW'S REAL PIPE AND THE PIPE IS NOT BUILT AT THAT SIZE.
     *
     * Read the two derivations above: the depth is "the frame's own thickness
     * plus a little" against 26.7 mm pipe, and the margin is "a fingernail of
     * the PIPE" at the same proportion. A micro course is built MICRO_SCALE
     * times life size now, so that pipe is 91.5 mm as built and a 45 mm box
     * is THINNER THAN THE FRAME IT IS MEANT TO ENCLOSE. The clip in
     * openingHits is a proper swept segment test, so nothing can tunnel it
     * whatever the depth, but a steeply angled line through the visible hole
     * can cross outside a box that thin, which is the exact failure the
     * constant exists to prevent.
     *
     * The reason not to overlap survives the scaling untouched, because the
     * thing it is measured against scales too: rule 3 puts adjacent gates
     * 0.762 m apart, which is 2.613 m as built, and two boxes 0.154 m deep
     * either side leave 2.304 m of clear air between them. That is the same
     * ratio the unscaled pair had, which is what a change of units means.
     *
     * The constants stay in RaceGOW's own metres where their derivations can
     * be checked against the rulebook, and the factor is paid here, once.
     */
    const k = this.micro ? MICRO_SCALE : 1;
    this.passDepth = (this.micro ? PASS_DEPTH_MICRO : PASS_DEPTH) * k;
    this.passMargin = (this.micro ? PASS_MARGIN_MICRO : PASS_MARGIN) * k;
    /* The flying a station waits for after the last credit. See
     * LEG_MIN_DEPTHS. */
    this.legMin = this.passDepth * LEG_MIN_DEPTHS;
    /*
     * A map with no gates is a freestyle map, and it is not an error.
     *
     * This constructor used to dereference gates[0] unconditionally, which is
     * why the shell could not boot a gateless map: `new Race([])` threw before
     * the first frame. Every method below already reads this.gates, so making
     * an empty course a real state costs one flag and a handful of guards, and
     * it means the shell has ONE run object rather than a race and a null
     * object that have to be kept in step. Nothing in a freestyle run is
     * scored: there is no next gate, no lap, no clock and no record.
     */
    this.freestyle = gates.length === 0;
    if (this.freestyle) {
      this.gates = [];
      this.key = DEFAULT_KEY;
      this.bestMs = null;
      this.reset();
      return;
    }
    /*
     * FLYING ORDER COMES FROM THE GATES, NOT FROM AN ASSUMPTION.
     *
     * This used to be `[0, n-1, n-2, ... 1]`, which is right for the built in
     * circuit and right for nothing else. It is right there because that
     * circuit lays its stations along a curve and the craft spawns facing
     * against the curve's parameter, so array order happens to BE reverse
     * flying order. A course somebody designed has its own order, written
     * down in the document, and inferring one from an array index would fly
     * it backwards.
     *
     * The scene has always stamped `flyOrder` on every gate. Sorting by it
     * produces exactly the old sequence for the built in field, which
     * tests/lib/checks.js asserts rather than takes on trust, and the right
     * one everywhere else.
     */
    const order = gates
      /* g.flyOrder, with no fallback. It used to default to
       * `idx === 0 ? 0 : gates.length - idx`, which is scene.js's built in
       * circuit ordering written out a second time, in the one file that
       * must not have its own opinion about flying order. Every caller has
       * supplied flyOrder for a while; a course that does not is a bug in
       * the caller and should read as one rather than being silently
       * scored in an order nobody chose. */
      .map((g, idx) => ({ idx, flyOrder: g.flyOrder }))
      .sort((a, b) => a.flyOrder - b.flyOrder)
      .map((e) => e.idx);
    this.gates = order.map((idx) => {
      const g = gates[idx];
      /*
       * THE APERTURE FRAME.
       *
       * A gate's plane is fixed by a heading and, on a dive gate, a tilt.
       * The frame below is the gate's own axes in world space, with the
       * direction of travel as local +z, which is MINUS the plane normal:
       * that convention is the field's, set by stations whose heading is the
       * curve tangent, and every consumer of it is here.
       *
       *   yaw h alone gives normal (sin h, 0, cos h).
       *   tilting by p about the gate's own x takes it to
       *   (cos p sin h, -sin p, cos p cos h).
       *
       * At p = 0 every term below collapses to the two cosines and sines
       * this used to carry, so the built in circuit is scored by identical
       * arithmetic and the same lap times come out.
       */
      const h = g.heading;
      const p = g.pitch ?? 0;
      const ax = gateAcross(h);
      const ay = gateUp(h, p);
      const az = travelAxis(h, p);
      return {
        idx,
        x: g.position.x,
        y: g.position.y,
        z: g.position.z,
        ax,
        ay,
        az,
        /* Every opening this STATION scores. A standard gate has one. The
         * built in circuit's ladders pass every opening and count the
         * structure as one gate. A designed stack names the hole, so the
         * scene hands one aperture per station and a double stack flown as
         * a spiral is two gates, not one. */
        apertures: g.apertures ?? [g.aperture],
        kindName: g.kindName ?? 'standardGate',
        /* Same structure id on every station of a stacked gate. Null on the
         * built in circuit, which has one station per obstacle. */
        elementId: g.elementId ?? null,
        apertureIndex: g.apertureIndex ?? null,
        /* A flag or a cone scores as a square on its pass side, with no
         * PVC. The first real opening is still the timing gate. */
        virtual: Boolean(g.virtual),
      };
    });
    this.timingIdx = 0;
    for (let i = 0; i < this.gates.length; i += 1) {
      if (!this.gates[i].virtual) {
        this.timingIdx = i;
        break;
      }
    }
    this.key = DEFAULT_KEY;
    this.bestMs = this.loadBest();
    this.reset();
  }

  loadBest() {
    try {
      const v = Number(localStorage.getItem(this.key));
      return Number.isFinite(v) && v > 0 ? v : null;
    } catch (e) {
      return null;
    }
  }

  /* The Weight slider the next lap is flown at. See this.weight. */
  setWeight(weight) {
    this.weight = weight;
  }

  /* A setting moved while a lap was running: see this.mixed. */
  noteChange() {
    if (this.lapStartMs != null) {
      this.mixed = true;
    }
  }

  /* Whether the next lap is flown off the stock air or motors. See this.tuned. */
  setTuned(tuned) {
    this.tuned = Boolean(tuned);
  }

  /* Whether any lap this run counted was flown off stock, for the results
   * row that says why the board was not offered it. */
  hasTunedLaps() {
    return this.log.some((e) => e.ms != null && e.tuned === true);
  }

  /* Best laps are only comparable on the same config and pack voltage;
   * the shell keys the record accordingly and swaps it here. */
  setRecordKey(key) {
    /*
     * THE SAME KEY AGAIN IS NOTHING TO DO. A new record is written to
     * storage off the flight frame (the requestIdleCallback in tryPass),
     * up to two seconds after the lap, so reading the key back inside that
     * window got the OLD best: a settings nudge or a reset straight after a
     * record lap put the slower time back on the HUD, and the next lap
     * between the two was called New track record and written over the
     * real one. The best in memory is already this key's, so a key that
     * has not moved keeps it.
     */
    if (this.freestyle || key === this.key) {
      return;
    }
    this.key = key;
    this.bestMs = this.loadBest();
  }

  reset() {
    this.next = 0;
    /* The station last credited in this run, for a retry from it: see
     * retryFrom. -1 with none. */
    this.lastPassed = -1;
    /* Metres flown since the last credited pass: infinite with none, so
     * the first station of a run is never kept waiting. See LEG_MIN_DEPTHS. */
    this.flownM = Infinity;
    /* Openings credited that the craft has not yet left the box of: see
     * openingKey. */
    this.held = [];
    this.lap = 0;
    this.lapStartMs = null; /* sim clock */
    this.mixed = false;
    this.lastLapMs = null;
    this.lastLapRecord = false; /* whether lastLapMs set the record */
    /*
     * THE RUN'S BEST THREE IN A ROW, as it is flown (the owner, 2026-11-06:
     * "best three laps called as you get a new 3 lap record and have it
     * just keep picking your best 3 laps"). A room is scored on three
     * consecutive clean laps, so on a micro track every lap that closes a
     * faster window of three than any before it in this run sets
     * lastThreeBest to that total, and the flash and the spoken call say
     * so. Null on every other lap, and always on the field, which is scored
     * on one lap, unless the shell sets callThree for a RaceGOW track
     * (lapsForRun's rule in src/main.js). Kept as a running total rather than read with
     * fastestThreeConsecutive on each lap, because a lap only ever closes
     * one new window: the last three entries of the log.
     */
    this.runThreeMs = null;
    this.lastThreeBest = null;
    this.prevSimMs = null;
    this.flash = null; /* { text, untilMs } on the wall clock */
    /*
     * Gate times inside the RUNNING lap, ms from its start, one per
     * crossing in flying order, ending with the finish. The ghost chase
     * reads these: the k-th entry against the ghost's k-th split is the gap
     * the OSD shows at each gate. lastSplits is the finished lap's list,
     * which is what a recorded ghost carries.
     */
    this.splits = [];
    this.lastSplits = [];
    /* Every attempt at a lap, in order: { n, ms } for a clean lap and
     * { n, ms: null, reason } for one thrown away. The results screen
     * needs the thrown away ones too, or a run whose second lap was
     * voided reports its third lap as lap two, which is a lie about what
     * the player just did. */
    this.log = [];
    this.laps = [];         /* completed clean lap times, in order */
    /* The record as this run began. The live best updates on a faster
     * lap, and the results screen needs the old figure to say whether
     * this run beat it and by how much. */
    this.recordAtStart = this.bestMs;
  }

  /* Number of the lap now being flown, counting voided attempts. */
  lapNumber() {
    return this.log.length + 1;
  }

  /*
   * A hit the pilot flies out of rather than a lap thrown away.
   *
   * Hitting something used to void the lap AND send the craft to the start
   * line. Then it became a 1.4 s lockout plus a standing start on the
   * course. There is no lockout now: the clock never stops, the plant
   * keeps stepping, and the only cost is the time it takes to bounce,
   * roll, or turtle back to flying. `next` is untouched.
   */
  recover(reason, wallMs) {
    this.flash = { text: reason, untilMs: wallMs + 1800 };
  }

  /*
   * Throw the running lap away and send the order back to the timing gate.
   *
   * NOTHING CALLS THIS ANY MORE and that is a statement of the rules rather
   * than an oversight. A gate tap bounces and costs time, not the lap;
   * flying a gate out of sequence costs nothing at all, by the owner's
   * instruction; see update(). It stays because voiding a lap is a real
   * operation on the run, the results screen still knows how to show one, and
   * the next rule that needs it should not have to reinvent the bookkeeping.
   */
  voidLap(reason, wallMs) {
    if (this.freestyle) {
      /* Nothing to void, but a crash still says so. The shell calls this from
       * one place for both maps on purpose: two crash paths is how the two
       * drift apart. */
      this.flash = { text: reason, untilMs: wallMs + 1800 };
      return;
    }
    if (this.lapStartMs != null) {
      this.log.push({ n: this.lapNumber(), ms: null, reason });
    }
    this.lapStartMs = null;
    this.mixed = false;
    this.splits = [];
    this.next = 0;
    this.flownM = Infinity;
    this.flash = { text: reason, untilMs: wallMs + 1800 };
  }

  /*
   * RETRY FROM THE LAST GATE (the owner's pick of 2026-11-05, idea 4 of the
   * sweep): practice a section without flying the whole lap to get back to
   * it. The shell puts the craft down just past the station this run last
   * credited, and this throws the running lap away, as voidLap does, and
   * keeps the order where it was: the next station to fly is the one after
   * that gate. A thrown away lap is logged, so the results say so, and the
   * clock starts again only at the next timing gate crossing, which is how
   * a retried section can never post a lap it did not fly.
   *
   * Returns the station retried from, or null when there is none to retry
   * from (nothing credited yet this run, or freestyle).
   *
   * EXCEPT AT THE TIMING GATE. When the station last credited is the one
   * that starts and ends the lap, which it is from the first crossing of
   * every lap to the second gate, a seat past it would leave the clock
   * stopped for a whole untimed lap before the next timing crossing. So the
   * shell seats the craft just BEFORE it instead (retrySeatsBefore), and the
   * next station to fly is that gate itself: the next crossing starts the
   * clock, as a run's first does.
   */
  retrySeatsBefore() {
    return this.lastPassed === this.timingIdx;
  }

  retryFrom(reason, wallMs) {
    if (this.freestyle || this.lastPassed < 0 || this.lastPassed >= this.gates.length) {
      return null;
    }
    const g = this.gates[this.lastPassed];
    if (this.lapStartMs != null) {
      this.log.push({ n: this.lapNumber(), ms: null, reason });
    }
    this.lapStartMs = null;
    this.mixed = false;
    this.splits = [];
    this.next = this.retrySeatsBefore() ? this.timingIdx : (this.lastPassed + 1) % this.gates.length;
    this.flownM = Infinity;
    this.held = [];
    this.prevSimMs = null;
    this.flash = { text: reason, untilMs: wallMs + 1800 };
    return g;
  }

  /*
   * World point into an OPENING's local frame: x across it, y up it in its
   * own plane, z along the direction of travel, with the origin at the
   * opening's centre.
   *
   * The origin moved from the gate's base to the opening's centre when the
   * tilt arrived, because a tilted plane pivots about the hole rather than
   * about the ground under it. For an upright gate the two frames differ by
   * a shift along y that the caller used to make itself, so the test is the
   * same one.
   */
  local(g, centreY, px, py, pz) {
    const dx = px - g.x;
    const dy = py - (g.y + centreY);
    const dz = pz - g.z;
    return {
      x: dx * g.ax.x + dy * g.ax.y + dz * g.ax.z,
      y: dx * g.ay.x + dy * g.ay.y + dz * g.ay.z,
      z: dx * g.az.x + dy * g.az.y + dz * g.az.z,
    };
  }

  /*
   * Did the travel from `prev` to `curr` go through the plane of gate `idx`,
   * the way it is flown, outside every one of its holes but within
   * MISS_REACH times a hole's half size of one? That is a missed gate as a
   * pilot means it, and Dan says so (src/maps/dan/). Read BEFORE update()
   * scores the travel, with the target as it stood then, so a pass that
   * counts is never one: a travel through a hole is not a miss whatever the
   * race made of it (flown on the ground, or through a hole still held).
   * Reads nothing and changes nothing.
   */
  missedGate(idx, prev, curr) {
    const g = this.gates[idx];
    if (!g) {
      return false;
    }
    let crossed = false;
    for (const ap of g.apertures) {
      const a = this.local(g, ap.centreY, prev.x, prev.y, prev.z);
      const b = this.local(g, ap.centreY, curr.x, curr.y, curr.z);
      if (!(a.z < 0 && b.z >= 0)) {
        continue;
      }
      const t = a.z / (a.z - b.z);
      const x = Math.abs(a.x + (b.x - a.x) * t);
      const y = Math.abs(a.y + (b.y - a.y) * t);
      const halfW = ap.clearW * 0.5;
      const halfH = ap.clearH * 0.5;
      if (x <= halfW && y <= halfH) {
        return false;
      }
      if (x <= halfW * MISS_REACH && y <= halfH * MISS_REACH) {
        crossed = true;
      }
    }
    return crossed;
  }

  /*
   * Does the travel from local point a to local point b hit this opening?
   * The opening is an AABB: the visible rectangle extruded PASS_DEPTH either
   * side of the plane. Forward motion only, so a reverse pass does not
   * count. Returns the parameter t in [0, 1] at first contact, or -1.
   *
   * `tMin` is the earliest t that may count, 0 unless the station is still
   * waiting for LEG_MIN_DEPTHS of flying: the contact is then the first
   * point of the box at or after it, so a travel that is already inside the
   * box when the wait runs out is credited there and not refused.
   *
   * `shape` is what is left of the rectangle: a hoop's hole is the ellipse inscribed in it and a
   * hex gate's is the hexagon (src/props/aperture.js). The travel is clipped against the
   * rectangle as always and then, exactly, against the shape, so a line through the corner of the
   * box that holds a hoop goes past the ring and does not score. A square, which is every gate
   * there ever was, never reaches that second clip.
   *
   * `poly` is a hole that is a list of corners and not a shape inscribed in a box: a letter's. It is
   * the whole of the hole, and it is not centred on anything, so the box is not asked about at all
   * and only the depth and the polygon are (halfW and halfH are not read). Left out, as it is for
   * every opening that ever was, nothing about this changes.
   */
  openingHits(a, b, halfW, halfH, tMin = 0, shape = 'square', poly = null) {
    if (!poly && (!(halfW > 0) || !(halfH > 0))) {
      return -1;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    if (dz <= 1e-9) {
      return -1;
    }
    let t0 = tMin;
    let t1 = 1;
    const clip = (p, d, lo, hi) => {
      if (Math.abs(d) < 1e-12) {
        return p >= lo && p <= hi;
      }
      let u0 = (lo - p) / d;
      let u1 = (hi - p) / d;
      if (u0 > u1) {
        const tmp = u0;
        u0 = u1;
        u1 = tmp;
      }
      if (u0 > t0) {
        t0 = u0;
      }
      if (u1 < t1) {
        t1 = u1;
      }
      return t0 <= t1;
    };
    if (!poly) {
      if (!clip(a.x, dx, -halfW, halfW)) {
        return -1;
      }
      if (!clip(a.y, dy, -halfH, halfH)) {
        return -1;
      }
    }
    if (!clip(a.z, dz, -this.passDepth, this.passDepth)) {
      return -1;
    }
    if (poly) {
      const inside = clipToPolygon(poly, a.x, a.y, dx, dy, t0, t1);
      if (!inside) {
        return -1;
      }
      t0 = inside[0];
      t1 = inside[1];
    } else if (shape !== 'square') {
      const inside = clipToShape(shape, halfW, halfH, a.x, a.y, dx, dy, t0, t1);
      if (!inside) {
        return -1;
      }
      t0 = inside[0];
      t1 = inside[1];
    }
    /* Prefer the midplane if the clipped segment actually crosses it, so a
     * square-on pass times the hole the pilot can see. An angled line that
     * only clips the thick volume, never z = 0 inside the rectangle, still
     * counts at first contact. */
    const tz = -a.z / dz;
    if (tz >= t0 && tz <= t1) {
      return tz;
    }
    return t0;
  }

  /*
   * A POLYGON HOLE AS IT SCORES: the hole the pilot sees, pushed in by the fingernail every other opening
   * is shrunk by (a rectangle takes it off each half width, a hoop scales by it). It is the same push on
   * every edge, the ground's and an open side's included, which costs a centimetre or two nobody can
   * fly and keeps one rule. Worked out once per opening and kept, because a pass is tested every frame.
   */
  holeOf(ap) {
    if (!this.holes) {
      this.holes = new WeakMap();
    }
    let hole = this.holes.get(ap);
    if (!hole) {
      hole = insetPolygon(ap.poly, this.passMargin);
      this.holes.set(ap, hole);
    }
    return hole;
  }

  /* Whether a point is inside opening k of station g's box, the same box
   * openingHits clips against. */
  insideOpening(g, k, p) {
    const ap = g.apertures[k];
    const q = this.local(g, ap.centreY, p.x, p.y, p.z);
    if (ap.shape === 'poly') {
      return insidePolygon(this.holeOf(ap), q.x, q.y) && Math.abs(q.z) <= this.passDepth;
    }
    const halfW = ap.clearW * 0.5 - this.passMargin;
    const halfH = ap.clearH * 0.5 - this.passMargin;
    if (ap.shape === 'circle' || ap.shape === 'hex') {
      return insideShape(ap.shape, halfW, halfH, q.x, q.y) && Math.abs(q.z) <= this.passDepth;
    }
    return Math.abs(q.x) <= halfW && Math.abs(q.y) <= halfH && Math.abs(q.z) <= this.passDepth;
  }

  /* Let go of every held opening the craft is no longer inside. */
  leaveOpenings(p) {
    if (this.held.length) {
      this.held = this.held.filter((h) => this.insideOpening(h.g, h.k, p));
    }
  }

  /* Segment prev to curr against the next gate. A pass is the travel
   * intersecting the opening's box in the direction of travel. Returns
   * the sim time of first contact, or null. */
  tryPass(prev, curr, prevSimMs, simMs, wallMs) {
    const g = this.gates[this.next];
    /*
     * THE WAIT FOR LEG_MIN_DEPTHS OF FLYING, as the earliest point of this
     * travel that may count: where the flying since the last credit reaches
     * it. Past the end of the travel nothing in it counts, and the travel
     * is added to the flying.
     */
    const len = Math.hypot(curr.x - prev.x, curr.y - prev.y, curr.z - prev.z);
    let tMin = 0;
    if (this.flownM < this.legMin) {
      tMin = len > 0 ? (this.legMin - this.flownM) / len : 2;
    }
    /*
     * Every opening is tested in ITS OWN frame. On an upright stack all of
     * them share one plane, so this is the single crossing test it always
     * was, run once per opening against identical arithmetic. On a tilted
     * one the planes are parallel but offset, because each hole leans about
     * its own centre, and testing them against a plane through the base
     * would score a dive gate against a hole that is not where it is.
     *
     * A square opening scores as a square. The test is a swept box, the
     * visible hole extruded a short way along travel, so a line through
     * the opening at an angle still counts. The craft radius is not
     * folded in: collision already owns a clip of the tube, and shrinking
     * the hole by that radius made a clean edge line miss.
     */
    /*
     * An opening still held from its last credit is not tested at all: the
     * travel starts inside its box, and a straight travel that starts
     * inside a box cannot leave it and come back. See openingKey.
     */
    let used = -1;
    let t = 0;
    for (let k = 0; k < g.apertures.length && tMin <= 1; k += 1) {
      if (this.held.some((h) => h.key === openingKey(g, k))) {
        continue;
      }
      const ap = g.apertures[k];
      const a = this.local(g, ap.centreY, prev.x, prev.y, prev.z);
      const b = this.local(g, ap.centreY, curr.x, curr.y, curr.z);
      const halfW = ap.clearW * 0.5 - this.passMargin;
      const halfH = ap.clearH * 0.5 - this.passMargin;
      const tk = ap.shape === 'poly'
        ? this.openingHits(a, b, halfW, halfH, tMin, 'poly', this.holeOf(ap))
        : this.openingHits(a, b, halfW, halfH, tMin, ap.shape === 'circle' || ap.shape === 'hex' ? ap.shape : 'square');
      if (tk < 0) {
        continue;
      }
      used = k;
      t = tk;
      break;
    }
    this.leaveOpenings(curr);
    if (used < 0) {
      this.flownM += len;
      return null;
    }
    /* Held while the travel ends inside the box it was credited in. */
    if (this.insideOpening(g, used, curr)) {
      this.held.push({ key: openingKey(g, used), g, k: used });
    }
    /* The flying for the next station starts from this crossing. */
    this.flownM = (1 - t) * len;
    const crossMs = prevSimMs + (simMs - prevSimMs) * t;
    const passed = this.next;
    this.next = (this.next + 1) % this.gates.length;
    this.lastPassed = passed;
    /* A crossing inside a running lap is a split, timed the same way the
     * lap is: interpolated on the sim clock. The finish is the last one. */
    if (this.lapStartMs != null) {
      this.splits.push(crossMs - this.lapStartMs);
    }
    if (passed === this.timingIdx) {
      if (this.lapStartMs != null) {
        this.lastLapMs = crossMs - this.lapStartMs;
        this.lastSplits = this.splits;
        this.lap += 1;
        this.laps.push(this.lastLapMs);
        /* `tuned` only when it is, so a stock lap's entry is the shape it
         * always was. */
        /* `splits` is the lap's own gate times, the array this lap just
         * finished filling and that is never written again (a new one is
         * made for the next lap below), so keeping it costs a reference.
         * The results screen reads it for the gate by gate breakdown. */
        this.log.push(this.tuned || this.mixed
          ? { n: this.lapNumber(), ms: this.lastLapMs, weight: this.weight, tuned: true, splits: this.lastSplits }
          : { n: this.lapNumber(), ms: this.lastLapMs, weight: this.weight, splits: this.lastSplits });
        let msgText = `Lap ${this.log.length}   ${fmt(this.lastLapMs)}`;
        /* Kept for the shell's spoken call (src/render/voice.js), so the
         * voice reads the flash's decision rather than making its own. */
        this.lastLapRecord = this.bestMs == null || this.lastLapMs < this.bestMs;
        if (this.lastLapRecord) {
          this.bestMs = this.lastLapMs;
          msgText += '\nNew track record';
          /* Off the flight frame. This runs from the render loop, and a
           * synchronous localStorage write lands on exactly the frame the
           * pilot is watching their personal best appear. */
          const record = String(Math.round(this.bestMs));
          const store = () => {
            try {
              localStorage.setItem(this.key, record);
            } catch (e) {
              /* private mode: best lap simply does not persist */
            }
          };
          if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(store, { timeout: 2000 });
          } else {
            setTimeout(store, 0);
          }
        }
        this.lastThreeBest = null;
        if ((this.micro || this.callThree) && this.log.length >= 3) {
          const w = this.log.slice(-3);
          /* Three clean laps at ONE weight, the rule boardRow keeps, so the
           * total called is one the board would take: a Weight moved
           * between laps makes three laps that are not one run of three. */
          if (w[0].ms != null && w[1].ms != null && w[2].ms != null
            && w[0].weight === w[2].weight && w[1].weight === w[2].weight) {
            const total = w[0].ms + w[1].ms + w[2].ms;
            if (this.runThreeMs == null || total < this.runThreeMs) {
              this.runThreeMs = total;
              this.lastThreeBest = total;
              msgText += `\nBest three   ${fmt(total)}`;
            }
          }
        }
        this.flash = { text: msgText, untilMs: wallMs + 2600 };
      }
      this.lapStartMs = crossMs;
      this.mixed = false;
      this.splits = [];
    }
    return passed;
  }

  /* Per frame. simMs is the simulation clock at the rendered state,
   * wallMs the wall clock (flash expiry only). Returns
   * { passed: gateIndex|null, hitFrame: bool }; a frame hit voids the
   * running lap, it does not crash the craft. */
  update(prev, curr, simMs, wallMs, allow = true) {
    if (this.freestyle) {
      return { passed: null, hitFrame: false };
    }
    /*
     * allow is the shell's judgement that this travel was flown, not a
     * clip through the dirt or an inverted tumble on the grass. False
     * still advances the clock so the next legal pass is not timed
     * across the burial. Its travel is not flying, so it does not count
     * towards LEG_MIN_DEPTHS either. It still carries the craft wherever it
     * went, so out of a held opening's box is out of it (openingKey).
     */
    if (!allow) {
      this.prevSimMs = simMs;
      this.leaveOpenings(curr);
      return { passed: null, hitFrame: false };
    }
    const prevSimMs = this.prevSimMs ?? simMs;
    this.prevSimMs = simMs;
    const passed = this.tryPass(prev, curr, prevSimMs, simMs, wallMs);
    /*
     * FLYING THROUGH A GATE THAT IS NOT THE TARGET COSTS NOTHING.
     *
     * This used to void the lap, on MultiGP's own rule, which track.js quotes
     * verbatim: "If any obstacle is entered out of sequence or direction at
     * any time the run is invalid." The owner has overruled it: "if i go
     * through other gates that are not the target gate, then that is fine, no
     * penalty, the lap can still be completed, assuming i run through the
     * correct gate."
     *
     * It is the right call for this simulator even though it departs from the
     * rulebook. These courses are imported from a .trk file and several of
     * them are dense: 2025 WA States has a five gate tunnel the lap crosses
     * on the way to somewhere else, and WCMRC Round 5 flies one gate five
     * times in a lap. On a course like that an incidental crossing is a
     * feature of the geometry rather than a shortcut, and voiding for it
     * punishes the pilot for the layout. Nothing is gained by cutting a gate
     * either: the sequence still has to be flown in order, so an out of
     * sequence pass advances nothing and only costs the time it took.
     *
     * The rule stays quoted in track.js because it is a citation of what
     * MultiGP says, and this is a citation of what we do instead.
     */
    /* hitFrame is gone. The frame is solid geometry now and touching it is a
     * crash, decided by src/game/collide.js in the shell, not a lap penalty
     * decided here. The return shape keeps its second field so the shell's
     * call site does not have to care which round it is. */
    return { passed, hitFrame: false };
  }

  /* UTT is scored on one lap and chapter racing on three consecutive, so
   * both are reported. A voided lap breaks a run of three, which is what
   * the word consecutive means, and fastestThreeConsecutive enforces it by
   * reading the log rather than the clean list. */
  bestLapMs() {
    return fastestLap(this.laps);
  }

  /* At ONE weight as well, the rule the running call and boardRow keep:
   * three clean laps with the Weight slider moved between them are not one
   * run of three, so the results screen used to show a best three the call
   * had not made and the board would not take. fastestThreeConsecutive in
   * track.js stays the MultiGP rule it cites, and is used when the log
   * names no weight, which is a log from before weights were kept. */
  bestThreeMs() {
    if (!this.log.some((e) => e.weight != null)) {
      return fastestThreeConsecutive(this.log);
    }
    let best = null;
    for (let i = 2; i < this.log.length; i += 1) {
      const a = this.log[i - 2];
      const b = this.log[i - 1];
      const c = this.log[i];
      if (a.ms == null || b.ms == null || c.ms == null || a.weight !== c.weight || b.weight !== c.weight) {
        continue;
      }
      const total = a.ms + b.ms + c.ms;
      if (best == null || total < best) {
        best = total;
      }
    }
    return best;
  }

  /*
   * WHAT THIS RUN PUTS ON THE PUBLIC BOARD: { lapMs, threeMs, weight }, or
   * null when it flew no clean lap.
   *
   * A board row carries ONE weight, and a run need not have flown one. The
   * Weight slider applies at once and voids the lap it lands in, so each
   * clean lap was flown at one weight, and three clean laps in a row at the
   * same one, because between two consecutive laps a lap is always running.
   * But the laps either side of a change were flown on two different quads,
   * and a run's fastest lap and its fastest three need not be on the same
   * side. So the row is taken from one weight. A room's is its fastest three
   * with the fastest lap flown at THEIR weight beside it, since three laps
   * are what a room is ranked on. A field's is its fastest lap, with that
   * lap's own weight. A room run with no three in a row puts its fastest
   * lap up alone, which the board stores and does not rank, as it always
   * has. A window of three whose stamps disagree is not counted, so the
   * rule above breaking somewhere would cost a row rather than label one
   * wrongly.
   */
  boardRow() {
    /* A lap flown off the stock air or motors is on the menu too, since the
     * owner's ask of 2026-10-16 ("open up all laps, but give them tags"),
     * and the row says so: `tuned` is true when the lap, or any of the three
     * in a row, was flown off stock, and the shell sends it as a tag. */
    const clean = this.log.filter((e) => e.ms != null);
    if (!clean.length) {
      return null;
    }
    if (this.micro) {
      let best = null;
      let run = [];
      for (const e of this.log) {
        if (e.ms == null) {
          run = [];
          continue;
        }
        run.push(e);
        if (run.length > 3) {
          run.shift();
        }
        if (run.length === 3 && run[0].weight === run[2].weight && run[1].weight === run[2].weight) {
          const total = run[0].ms + run[1].ms + run[2].ms;
          if (best == null || total < best.threeMs) {
            best = { threeMs: total, weight: run[2].weight, tuned: run.some((r) => r.tuned === true) };
          }
        }
      }
      if (best) {
        const lapMs = fastestLap(clean.filter((e) => e.weight === best.weight).map((e) => e.ms));
        return {
          lapMs, threeMs: best.threeMs, weight: best.weight,
          tuned: best.tuned || clean.some((e) => e.ms === lapMs && e.weight === best.weight && e.tuned === true),
        };
      }
    }
    let pick = clean[0];
    for (const e of clean) {
      if (e.ms < pick.ms) {
        pick = e;
      }
    }
    return { lapMs: pick.ms, threeMs: null, weight: pick.weight, tuned: pick.tuned === true };
  }

  /* Scene index of the gate the race wants next, for highlighting. */
  nextSceneIndex() {
    return this.freestyle ? -1 : this.gates[this.next].idx;
  }

  /*
   * Scene index of the gate AFTER the one the race wants next, so the
   * renderer can put it on a quieter tier than the target.
   *
   * A pilot needs one gate of lookahead to choose an exit line, and the
   * built in circuit was given fourteen stations for exactly that reason.
   * The renderer cannot work this out for itself: flying order is the
   * race's, not the scene's, and on the built in circuit scene index i is
   * flown as gateCount - i. Wraps, because the last gate of a lap is
   * followed by the first gate of the next one.
   */
  followSceneIndex() {
    if (this.freestyle || this.gates.length < 2) {
      return -1;
    }
    return this.gates[(this.next + 1) % this.gates.length].idx;
  }

  flashText(wallMs) {
    if (this.flash && wallMs < this.flash.untilMs) {
      return this.flash.text;
    }
    return null;
  }

  /* Running lap time on the sim clock, or null before the first gate. */
  currentLapMs(simMs) {
    if (this.freestyle) {
      return null;
    }
    return this.lapStartMs != null ? simMs - this.lapStartMs : null;
  }
}
