/*
 * yardtrack.js: a RaceGOW track standing in a house map's yard, timed. The
 * owner's ask of 2026-10-24: the board's RaceGOW6 track (./course.js, Track 3
 * then, Track 4 from 2026-11-07, Track 5 from 2026-11-21, Track 6 from 2026-12-05, Track 7 from
 * 2026-12-19)
 * "functional (with timer callout and gates etc) placed in heads front yard,
 * in nicks back yard and in josh bardwells yard near the wood chopping shed
 * out the back ... with logos on the floor of sponsors, i should be able to
 * just fly through the start gate and see a timer start with gate sensors,
 * if i fly too far away from the track the timer goes away and the track
 * resets".
 *
 * Pure data and arithmetic, no Three.js and no DOM, so a check can build the
 * track in Node, fly its line through the race and look for anything of the
 * yard standing in it (scripts/yardtrack-check.js).
 *
 * WHAT IT IS MADE OF, and why none of it is new machinery:
 *
 *   THE COURSE is the document read by courseFromDocument
 *            (src/game/trackdoc.js), the same reader a whoop room is built
 *            from, so every station, hole and flying order is the room's.
 *            It comes out in the room's metres, MICRO_SCALE times RaceGOW's,
 *            and is moved into the yard here: turned by quarter turns only,
 *            so every sine is exact and every box stays a box, scaled by the
 *            yard's own factor over MICRO_SCALE, and set down on the spot.
 *   THE GATES are four lengths of pipe each, as a RaceGOW gate is and as
 *            src/render/scene.js builds one for the room (obstacle(), its
 *            micro branch): two uprights from the ground to just over the
 *            top member, a member over the hole and one under it when the
 *            hole stands off the ground, and a stub foot each side. Here they
 *            are parts (src/props/parts.js), capsules drawn and solid from
 *            the same numbers, handed to the house as more of its own
 *            structure, so they bake into the batches the house already
 *            draws: no draw call of their own. The start gate is drawn in
 *            the yard's red (or yellow) so a pilot can find it.
 *   THE CLOCK is src/game/race.js's Race, fed by the shell the travel it
 *            already feeds the room's race, so a pass, a split, a lap and a
 *            record mean here exactly what they mean in a room.
 *
 * WHERE. A spot names the yard's point the course's middle goes on (world
 * metres, the course's own field centre), the quarter turns it is turned
 * by, and the yard's scale: the house maps are built S times life size and
 * the track goes in at S, so a 28 inch gate is a 28 inch gate against the
 * house; Bardwell's place is life size and its whoop is drawn at
 * MICRO_SCALE, so the track goes in at MICRO_SCALE there, a whoop room's
 * size against the whoop.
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

import { courseFromDocument } from '../../game/trackdoc.js';
import { MICRO_SCALE } from '../../game/track.js';
import { PIPE_OD } from '../../trackbuilder/racegow.js';
import { Parts } from '../../props/parts.js';
import { sincos, quarterTurns, quarterSinCos } from '../../props/trig.js';
import { courseDocument, GROUND_LOGOS, COURSE_ID, COURSE_NAME } from './course.js';

export { COURSE_ID, COURSE_NAME };

/*
 * HOW FAR FROM THE TRACK IS TOO FAR, in RaceGOW's real metres past the
 * furthest gate: the owner's "if i fly too far away from the track the
 * timer goes away and the track resets". Three metres is a wide turn round
 * the outside gate and a little more, and well short of the next thing in
 * any of the three yards worth flying to, so the clock is never lost on a
 * line through the track and never kept by somebody who has gone off to
 * fly the house.
 */
export const LEAVE_REAL_M = 3;
/* And over it: a whoop climbing four metres over the top of the tallest
 * gate has left the track as surely as one that flew off sideways. */
export const LEAVE_ABOVE_REAL_M = 4;
/*
 * THE LANDING ZONE where Bardwell's place asks a five inch pilot whether to
 * swap to the whoop (the owner, 2026-10-24: "if i get within a defined
 * boundary and land, it asks if i want to swap to a whoop"): the track's
 * own footprint and this many of RaceGOW's metres round it, painted on the
 * grass so the boundary is a thing a pilot can see. A foot: at
 * Bardwell's the zone then stops short of the map's own start pads.
 */
export const ASK_REAL_M = 0.3;

/* The gate's pipe, RaceGOW's 3/4 inch schedule 40, at the yard's scale. */
const pipeR = (scale) => (PIPE_OD * scale) / 2;

/* The yard's frame for the course: turn by quarter turns, scale, move. */
function framer(spot) {
  const k = spot.scale / MICRO_SCALE;
  const q = quarterTurns(spot.yaw ?? 0);
  const t = quarterSinCos(q);
  const y0 = spot.y ?? 0;
  return {
    k,
    q,
    turn: (q * Math.PI) / 2,
    /* A course point (x, z) to the yard's, as Object3D.rotation.y turns. */
    at(x, z) {
      return [spot.x + k * (x * t.c + z * t.s), spot.z + k * (-x * t.s + z * t.c)];
    },
    y(h) {
      return y0 + k * h;
    },
    /* A direction in the course, turned the same way (no move, no scale). */
    dir(x, z) {
      return [x * t.c + z * t.s, -x * t.s + z * t.c];
    },
  };
}

/* A heading's sin and cos, exact on a quarter turn, which every gate of
 * this track stands at. */
function headingSinCos(a, out) {
  const q = quarterTurns(a);
  if (Math.abs(a - (q * Math.PI) / 2) < 1e-5 || Math.abs(a - (q * Math.PI) / 2 + 2 * Math.PI) < 1e-5
    || Math.abs(a - (q * Math.PI) / 2 - 2 * Math.PI) < 1e-5) {
    return quarterSinCos(q, out);
  }
  return sincos(a, out);
}

/*
 * One RaceGOW gate's, or stack's, pipe as parts, in its own frame (x across
 * the hole, y up, z along travel) handed through `put` into the world. The
 * same members scene.js's micro obstacle() builds and makes solid: an upright
 * either side in runs of the openings that keep their stretch, a foot under
 * the lowest (none on a floating gate, whose uprights begin at its sill), and
 * a member over every opening plus one under a raised lowest. The sides a
 * piece has lost (`meshSides`, in its own frame) are left out the same way.
 * `r` is the pipe's radius in the course's metres, which the layout is
 * worked in, and `rw` in the world's, which the parts are.
 *
 * Returns the holes the pipe leaves, in the same frame and the course's
 * metres: { y, hw, hh }, a hole's middle height and its half sizes, one for
 * each opening that kept an upright either side of it. They are what the
 * yard's cat is kept out of (./cat.js), so they come from the pipe that is
 * built and not from where a lap is scored.
 */
function gatePipes(P, m, s, put, r, rw) {
  const d = s.dims;
  const stack = d.stack ?? 1;
  if (d.openings) {
    throw new Error(`yardtrack: ${s.id} is a stack sized opening by opening, which the yard does not build`);
  }
  if (stack > 1 && !(d.levelPitch > 0)) {
    throw new Error(`yardtrack: ${s.id} is a stack with no level pitch`);
  }
  const sides = s.meshSides || null;
  const postBuilt = (sx) => !sides || Boolean(sides[sx < 0 ? 'xNeg' : 'xPos']);
  const stretchBuilt = (sx, k) => postBuilt(sx)
    && (!sides?.stretches || Boolean(sides.stretches[k]?.[sx < 0 ? 'xNeg' : 'xPos'] ?? true));
  const sill = (k) => d.sillH + k * (d.levelPitch ?? 0);
  const upX = d.clearW / 2 + r;
  const upTop = sill(stack - 1) + d.clearH + 2 * r;
  const floating = s.floating === true && d.sillH > 0;
  const lo = (k) => (k === 0 ? (floating ? d.sillH - r : 0) : sill(k - 1) + d.clearH + r);
  const hi = (k) => (k === stack - 1 ? upTop : sill(k) + d.clearH + r);
  for (const sx of [-1, 1]) {
    if (!postBuilt(sx)) {
      continue;
    }
    /* Runs of openings that keep their stretch, one pipe each. */
    const runs = [];
    for (let k = 0; k < stack; k += 1) {
      if (!stretchBuilt(sx, k)) {
        continue;
      }
      const run = runs[runs.length - 1];
      if (run && run.to === k - 1) {
        run.to = k;
      } else {
        runs.push({ from: k, to: k });
      }
    }
    for (const run of runs) {
      P.cap(m, put(sx * upX, lo(run.from), 0), put(sx * upX, hi(run.to), 0), rw, { kind: 'gate', seg: 8, name: 'yard gate' });
    }
    if (!stretchBuilt(sx, 0) || floating) {
      continue;
    }
    /* The stub foot lying flat, in line with travel: one pipe thick, four
     * long, as in every photograph of one. */
    P.cap(m, put(sx * upX, r * 0.8, -r * 2), put(sx * upX, r * 0.8, r * 2), rw, { kind: 'obstacle', seg: 6, name: 'yard gate foot' });
  }
  const len = d.clearW + 4 * r;
  const members = [];
  for (let k = 0; k < stack; k += 1) {
    members.push(sill(k) + d.clearH + r);
  }
  if (d.sillH > 0) {
    members.push(d.sillH - r);
  }
  members.forEach((y, i) => {
    const built = !sides || (i === stack - 1 ? Boolean(sides.top) : (i === stack ? Boolean(sides.bottom) : true));
    if (built) {
      P.cap(m, put(-len / 2, y, 0), put(len / 2, y, 0), rw, { kind: 'gate', seg: 8, name: 'yard gate' });
    }
  });
  const holes = [];
  for (let k = 0; k < stack; k += 1) {
    if (stretchBuilt(-1, k) && stretchBuilt(1, k)) {
      holes.push({ y: sill(k) + d.clearH / 2, hw: d.clearW / 2, hh: d.clearH / 2 });
    }
  }
  return holes;
}

/*
 * The holes in the lattice, added to `openings` (see the call): per scored
 * station, the upright nearest each edge of its opening, and the hole is the
 * span between their faces. `r` is the pipe's radius, `S` the yard's scale.
 * Nothing is added that is already there.
 */
function latticeHoles(parts, gates, openings, S, r) {
  const posts = parts.filter((p) => p.name === 'yard gate' && Math.hypot(p.a[0] - p.b[0], p.a[2] - p.b[2]) < 1e-4);
  for (const gt of gates) {
    const a = gt.aperture;
    const ux = Math.cos(gt.heading);
    const uz = -Math.sin(gt.heading);
    const lo = gt.position.y + a.centreY - a.clearH / 2;
    const hi = lo + a.clearH;
    const stood = [-1, 1].map((s) => {
      const ex = gt.position.x + (s * ux * a.clearW) / 2;
      const ez = gt.position.z + (s * uz * a.clearW) / 2;
      let best = null;
      let bd = 1e9;
      for (const p of posts) {
        const d = Math.hypot(p.a[0] - ex, p.a[2] - ez);
        if (d < bd && d < 2.5 * r + 0.04 * S && Math.min(p.a[1], p.b[1]) < lo + 0.1 * S && Math.max(p.a[1], p.b[1]) > hi - 0.1 * S) {
          bd = d;
          best = p;
        }
      }
      return best;
    });
    if (!stood[0] || !stood[1]) {
      continue;
    }
    const [p, q] = stood;
    const wide = Math.hypot(q.a[0] - p.a[0], q.a[2] - p.a[2]);
    const o = {
      id: gt.elementId, x: (p.a[0] + q.a[0]) / 2, y: (lo + hi) / 2, z: (p.a[2] + q.a[2]) / 2,
      ux: (q.a[0] - p.a[0]) / wide, uz: (q.a[2] - p.a[2]) / wide, hw: wide / 2 - p.r, hh: a.clearH / 2,
    };
    if (!openings.some((e) => Math.hypot(e.x - o.x, e.z - o.z) < 0.05 * S && Math.abs(e.y - o.y) < 0.05 * S)) {
      openings.push(o);
    }
  }
}

/*
 * THE TRACK IN A YARD. spot: { x, z, y, yaw, scale, pipe, start, id }:
 *   x, z, y   where the course's middle stands, world metres
 *   yaw       quarter turns only (snapped)
 *   scale     the yard's world metres to a real metre for the track
 *   pipe      the material the pipe is drawn in, start the start gate's:
 *             both colours the yard already draws, so no batch is added
 *   id        the map's, for the record's key
 *
 * Returns { id, name, parts, gates, start, centre, leaveR, top, ask, logos,
 * scale }:
 *   parts    the pipe, the pole, world frame, for the house's structure
 *   gates    one per station in flying order, the shape Race takes
 *   start    { x, z, yaw }: where a run is set down, behind the start gate
 *   centre   { x, z }, leaveR the radius past which the run is reset, and
 *            top the height over which it is too
 *   ask      { x0, x1, z0, z1 }: the landing zone, world rectangle
 *   logos    { x, z, yaw, w, d } the ground logo pieces' rectangles
 *   openings { id, x, y, z, ux, uz, hw, hh }: every hole with pipe either
 *            side of it, in the world: its middle, the unit way across it
 *            over the ground, and its half width and half height
 */
export function yardTrack(spot) {
  const F = framer(spot);
  const course = courseFromDocument(courseDocument());
  if (course.trackClass !== 'micro') {
    throw new Error('yardtrack: the track on the board is not a RaceGOW track');
  }
  const P = new Parts();
  const r = pipeR(spot.scale);
  const sc = { s: 0, c: 1 };
  /* Each built gate faces the way its first station is flown, the mesh's
   * frame (scene.js coursePlacements), which is the frame its missing sides
   * are written in (meshSidesFor in src/game/trackdoc.js). */
  const firstYaw = new Map();
  for (const st of course.stations) {
    if (!firstYaw.has(st.elementId)) {
      firstYaw.set(st.elementId, st.yaw);
    }
  }
  const startEl = course.stations.find((st) => !st.virtual).elementId;
  const openings = [];
  for (const s of course.structures) {
    if ((s.type === 'gate' || s.type === 'doubleStack') && !s.unbuilt) {
      const yaw = (firstYaw.has(s.id) ? firstYaw.get(s.id) : s.yaw) + F.turn;
      headingSinCos(yaw, sc);
      const [cx, cz] = F.at(s.x, s.z);
      const base = F.y(s.baseY);
      const k = F.k;
      const put = (lx, ly, lz) => [cx + k * lx * sc.c + k * lz * sc.s, base + k * ly, cz - k * lx * sc.s + k * lz * sc.c];
      for (const h of gatePipes(P, s.id === startEl ? spot.start : spot.pipe, s, put, r / k, r)) {
        const [x, y, z] = put(0, h.y, 0);
        openings.push({ id: s.id, x, y, z, ux: sc.c, uz: -sc.s, hw: k * h.hw, hh: k * h.hh });
      }
    } else if (s.type === 'pole') {
      const [x, z] = F.at(s.x, s.z);
      P.cap(spot.pipe, [x, F.y(s.baseY), z], [x, F.y(s.baseY + s.dims.height), z], F.k * s.dims.poleRadius, { kind: 'pole', seg: 8, name: 'yard pole' });
    } else if (s.type === 'horizontalPole') {
      /* A bar lying at its own height, a pipe from end to end along its
       * heading (stage.js builds the same span in the document's frame).
       * Document y is the course's -z, so the heading's sine flips. */
      headingSinCos(s.yaw, sc);
      const hw = s.dims.width / 2;
      const rr = Math.max(s.dims.depth, s.dims.height) / 2;
      const [ax, az] = F.at(s.x - sc.c * hw, s.z + sc.s * hw);
      const [bx, bz] = F.at(s.x + sc.c * hw, s.z - sc.s * hw);
      const h = F.y(s.baseY + rr);
      P.cap(spot.pipe, [ax, h, az], [bx, h, bz], F.k * rr, { kind: 'obstacle', seg: 8, name: 'yard bar' });
    }
  }
  /* The stations, in the shape Race takes and scene.js hands it. */
  const gates = course.stations.map((st) => {
    if (st.poly) {
      throw new Error(`yardtrack: ${st.elementId} is a letter, which the yard does not build`);
    }
    const [x, z] = F.at(st.x, st.z);
    const ap = {
      shape: 'square', index: 0, sillH: 0, centreY: F.k * st.centreY, clearW: F.k * st.clearW, clearH: F.k * st.clearH,
    };
    return {
      position: { x, y: F.y(st.baseY), z },
      heading: st.yaw + F.turn,
      pitch: st.pitch ?? 0,
      aperture: ap,
      apertures: [ap],
      kindName: st.virtual ? 'virtualGate' : 'standardGate',
      elementId: st.elementId,
      apertureIndex: st.apertureIndex,
      flyOrder: st.flyOrder,
      virtual: Boolean(st.virtual),
    };
  });
  /* The gaps in the lattice that pipe happens to bound: a station of the
   * track that has no pipe of its own (an unbuilt gate) but has an upright
   * standing at each edge of its opening, the whole height of it, built by
   * the pieces round it. It is a hole with pipe either side as surely as a
   * gate's, so the yard's cat keeps out of it too (./catlawn.js). Found
   * from the pipe that was made, never from the document, so it is the
   * hole a pilot sees. */
  latticeHoles(P.list, gates, openings, spot.scale, r);
  /* The middle, the reach and the top, from everything built and scored. */
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  let top = -Infinity;
  const take = (x, z, h) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
    top = Math.max(top, h);
  };
  for (const p of P.list) {
    take(p.a[0], p.a[2], p.a[1] + p.r);
    take(p.b[0], p.b[2], p.b[1] + p.r);
  }
  for (const g of gates) {
    if (!g.virtual) {
      take(g.position.x, g.position.z, g.position.y + g.aperture.centreY + g.aperture.clearH / 2);
    }
  }
  /* And the racing line, which swings wide of the pipe on its turns. */
  const line = course.line.map((p) => {
    const [x, z] = F.at(p.x, p.z);
    return { x, y: F.y(p.y), z };
  });
  for (const p of line) {
    take(p.x, p.z, p.y);
  }
  const centre = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  const reach = Math.hypot((x1 - x0) / 2, (z1 - z0) / 2);
  const [sx, sz] = F.at(course.spawn.x, course.spawn.z);
  const pad = spot.scale * ASK_REAL_M;
  /* The ground logo pieces in the yard, document metres to the room's
   * (trackdoc.js's toScene, MICRO_SCALE about the field's middle) and on
   * into the yard's. */
  const field = course.field;
  const logos = GROUND_LOGOS.map((g) => {
    const cx = (g.position.x - 10 / 2) * MICRO_SCALE;
    const cz = -(g.position.y - 12 / 2) * MICRO_SCALE;
    const [x, z] = F.at(cx, cz);
    /* A piece lies a hair off a quarter turn in the document, and is laid
     * square, as the gates are. Its width runs along its own heading in the
     * document and its depth a quarter turn on from it, both flipped into
     * the course's z. */
    const pq = quarterTurns(g.yaw);
    const pc = quarterSinCos(pq);
    const [rx, rz] = F.dir(pc.c, -pc.s);
    const [ux, uz] = F.dir(-pc.s, -pc.c);
    return {
      id: g.id,
      mark: g.logo,
      x,
      z,
      yaw: F.turn + (pq * Math.PI) / 2,
      w: spot.scale * g.dims.width,
      d: spot.scale * g.dims.depth,
      right: [rx, 0, rz],
      up: [ux, 0, uz],
    };
  });
  return {
    id: spot.id,
    name: COURSE_NAME,
    courseId: COURSE_ID,
    scale: spot.scale,
    field,
    parts: P.list,
    gates,
    start: { x: sx, z: sz, yaw: course.spawn.yaw + F.turn },
    centre,
    leaveR: reach + spot.scale * LEAVE_REAL_M,
    top: top + spot.scale * LEAVE_ABOVE_REAL_M,
    y: spot.y ?? 0,
    ask: askZone(x0, x1, z0, z1, sx, sz, logos, pad),
    logos,
    openings,
    /* The racing line the room's guide is fitted through, in the yard, for
     * the check to fly, and the box everything above stands in. */
    line,
    box: { x0, x1, z0, z1, top },
  };
}

/*
 * The track on a map's plan: `worldAt(px, py, h)` is the map's own plan to
 * world (../heads/heads.js and its kin), `at` { px, py, q } the plan point
 * the course's middle stands on and its quarter turns, and the rest as
 * yardTrack's spot. Built once per map and kept, since the layout, the
 * index and the checks all ask for it.
 */
const BUILT = new Map();
export function yardTrackOn(worldAt, at, spot) {
  if (!BUILT.has(spot.id)) {
    const [x, y, z] = worldAt(at.px, at.py, 0);
    BUILT.set(spot.id, yardTrack({ ...spot, x, y, z, yaw: (at.q * Math.PI) / 2 }));
  }
  return BUILT.get(spot.id);
}

/* The landing zone: the track, its start and its floor logos, and `pad`
 * round them. */
function askZone(x0, x1, z0, z1, sx, sz, logos, pad) {
  const a = {
    x0: Math.min(x0, sx), x1: Math.max(x1, sx), z0: Math.min(z0, sz), z1: Math.max(z1, sz),
  };
  for (const g of logos) {
    const across = quarterTurns(g.yaw) % 2 !== 0;
    const hx = (across ? g.d : g.w) / 2;
    const hz = (across ? g.w : g.d) / 2;
    a.x0 = Math.min(a.x0, g.x - hx);
    a.x1 = Math.max(a.x1, g.x + hx);
    a.z0 = Math.min(a.z0, g.z - hz);
    a.z1 = Math.max(a.z1, g.z + hz);
  }
  return {
    x0: a.x0 - pad, x1: a.x1 + pad, z0: a.z0 - pad, z1: a.z1 + pad,
  };
}

/* Whether a craft has left the track, and whether a point is in the
 * landing zone, are the shell's questions and live with its timing
 * (src/game/yardrace.js), so the boot does not fetch the track to ask them. */
export { leftTrack, inAskZone } from '../../game/yardrace.js';

/*
 * THE TRACK'S OWN FLOOR LOGOS, the three its author published with it on the
 * board: weBLEEDfpv's, the AyyyKayyy mark and RaceGOW6, one to a ground
 * logo piece. The pictures are the board's own, saved as WebP
 * (assets/yardtrack/, NOTICE), fetched only by the three maps that stand
 * the track.
 *
 * The board stretches each picture over its piece. These are fitted inside
 * instead, at their own shape, centred on the piece and turned as the piece
 * is: the picture's right along the piece's width and its top along the
 * piece's depth.
 */
export const FLOOR_MARKS = [
  {
    key: 'webleedfpv', url: new URL('../../../assets/yardtrack/webleedfpv.webp', import.meta.url).href, aspect: 400 / 169,
  },
  {
    key: 'ayekay', url: new URL('../../../assets/yardtrack/ayekay.webp', import.meta.url).href, aspect: 353 / 256,
  },
  {
    key: 'racegow6', url: new URL('../../../assets/yardtrack/racegow6.webp', import.meta.url).href, aspect: 204 / 128,
  },
];

/* How much of its piece's room a picture may fill. */
const FLOOR_FILL = 0.94;

/*
 * Each floor mark as { key, cx, cz, up, w, h }: its middle in the world, the
 * world way its top faces, and its width and height. The yard says how high
 * (floorQuad).
 */
export function floorLogos(t) {
  return FLOOR_MARKS.map((m) => {
    const rect = t.logos.find((g) => g.mark === m.key);
    /* The room along the picture's width and up it. */
    const across = rect.w * FLOOR_FILL;
    const upward = rect.d * FLOOR_FILL;
    let w = across;
    let h = w / m.aspect;
    if (h > upward) {
      h = upward;
      w = h * m.aspect;
    }
    return {
      key: m.key, cx: rect.x, cz: rect.z, up: rect.up, w, h,
    };
  });
}

/*
 * A floor logo as the quad a logo mesh takes ({ cell, p, n, up, w, h }),
 * lying over the highest drawn top under any of it below `below`, PROUD
 * over it: the way the houses' own ground logos are aimed down (aimLogo in
 * ../heads/logos.js), so it never shares a plane with the paint it lies on.
 */
const PROUD = 0.012;
export function floorQuad(parts, f, below) {
  const sideways = Math.abs(f.up[0]) > 0.5;
  const hx = sideways ? f.h / 2 : f.w / 2;
  const hz = sideways ? f.w / 2 : f.h / 2;
  let y = 0;
  for (const b of parts) {
    if (b.t !== 'box' || !b.draw) {
      continue;
    }
    if (b.hi[1] < below && b.hi[1] > y && b.lo[0] < f.cx + hx && b.hi[0] > f.cx - hx && b.lo[2] < f.cz + hz && b.hi[2] > f.cz - hz) {
      y = b.hi[1];
    }
  }
  return {
    cell: f.key, p: [f.cx, y + PROUD, f.cz], n: [0, 1, 0], up: f.up, w: f.w, h: f.h,
  };
}

/* Every floor logo of `t` as a logo mesh's quad, on whatever `parts` draw
 * under it, its `cell` the mark's key. */
export function floorQuads(t, parts) {
  return floorLogos(t).map((f) => floorQuad(parts, f, t.y + 0.05));
}

/*
 * The floor marks' pictures, loaded, as { key: image }: an image that did
 * not come is left out, and its quad is drawn from a blank cell. Never
 * rejects. Browser only.
 */
export function loadFloorMarks() {
  return Promise.all(FLOOR_MARKS.map((m) => new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve([m.key, img]);
    img.onerror = () => resolve([m.key, null]);
    img.src = m.url;
  }))).then((pairs) => Object.fromEntries(pairs.filter(([, img]) => img)));
}

/*
 * The landing zone's boundary as paint on the grass: four strips a hand
 * wide round `ask`, each a box a whisker over the highest drawn top under
 * it, in a colour the yard already draws.
 */
export function askBoundary(t, m, lineW, hOver) {
  const P = new Parts();
  const a = t.ask;
  const h = hOver;
  P.box(m, a.x0, h, a.z0, a.x1, h + 0.012, a.z0 + lineW, { solid: false, cast: false, name: 'yard zone' });
  P.box(m, a.x0, h, a.z1 - lineW, a.x1, h + 0.012, a.z1, { solid: false, cast: false, name: 'yard zone' });
  P.box(m, a.x0, h, a.z0 + lineW, a.x0 + lineW, h + 0.012, a.z1 - lineW, { solid: false, cast: false, name: 'yard zone' });
  P.box(m, a.x1 - lineW, h, a.z0 + lineW, a.x1, h + 0.012, a.z1 - lineW, { solid: false, cast: false, name: 'yard zone' });
  return P.list;
}
