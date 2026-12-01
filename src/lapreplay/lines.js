/*
 * lines.js: your lap and the ghost's as lines in the room, and the gates
 * they fly through, for the replay (src/lapreplay/view.js).
 *
 * A LINE is one shape for both: { t, x, y, z, qx, qy, qz, qw }, ms from the
 * lap's start, scene positions and the scene attitude. A trace
 * (src/lapreplay/trace.js) and a ghost (src/game/ghost.js) are each made one.
 *
 * EVERY OPENING AS THE RACE SCORES IT. A station's opening is the
 * rectangle the race tests a pass against (Race.local in
 * src/game/race.js): centred centreY above the station, its sides along
 * the station's own across and up axes (ax, ay), which a dive gate's tilt
 * turns. The replay's timeline marks a gate where a line went through that
 * opening (throughPlane).
 *
 * ONE FRAME. Everything here is the scene's: Y up, world metres, the frame
 * src/game/race.js scores in, a trace stores and a ghost stores. Nothing is
 * converted here.
 *
 * PURE. scripts/lapreplay-lines-selftest.js drives it in Node.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import { gateAcross, gateUp, travelAxis } from '../game/race.js';
import { F } from './trace.js';

/* ------------------------------------------------------------------ *
 * the inputs, made one shape: { t, x, y, z, qx, qy, qz, qw }, ms from the
 * lap's start, scene positions and the scene attitude (the replay turns
 * its quads by it and draws its lines through the positions)
 * ------------------------------------------------------------------ */

function emptyLine(n) {
  const a = () => new Float64Array(n);
  return { t: a(), x: a(), y: a(), z: a(), qx: a(), qy: a(), qz: a(), qw: a() };
}

/* A trace (src/lapreplay/trace.js). */
export function lineOfTrace(trace) {
  const n = trace.count;
  const l = emptyLine(n);
  for (let i = 0; i < n; i += 1) {
    l.t[i] = trace.at(i, F.T);
    l.x[i] = trace.at(i, F.PX); l.y[i] = trace.at(i, F.PY); l.z[i] = trace.at(i, F.PZ);
    l.qx[i] = trace.at(i, F.QX); l.qy[i] = trace.at(i, F.QY); l.qz[i] = trace.at(i, F.QZ); l.qw[i] = trace.at(i, F.QW);
  }
  return l;
}

/* A ghost (src/game/ghost.js): a pose on a grid from the lap's start. */
export function lineOfGhost(ghost) {
  const n = ghost.count;
  const l = emptyLine(n);
  for (let i = 0; i < n; i += 1) {
    l.t[i] = (i * 1000) / ghost.rateHz;
    l.x[i] = ghost.pos[i * 3]; l.y[i] = ghost.pos[i * 3 + 1]; l.z[i] = ghost.pos[i * 3 + 2];
    l.qx[i] = ghost.quat[i * 4]; l.qy[i] = ghost.quat[i * 4 + 1]; l.qz[i] = ghost.quat[i * 4 + 2]; l.qw[i] = ghost.quat[i * 4 + 3];
  }
  return l;
}

/*
 * The stations the race scores (race.gates in src/game/race.js, already in
 * flying order), from the timing gate: a lap's splits count from there, so
 * station 0 is that gate. Each is its first opening, as Race.local tests a
 * pass: its centre centreY above the station, and the station's own axes,
 * ax across the opening, ay up it, az the way it is flown.
 */
export function stationsOfRaceGates(gates) {
  const t = Math.max(0, gates.findIndex((g) => !g.virtual));
  return gates.slice(t).concat(gates.slice(0, t)).map((g) => {
    const ap = (g.apertures && g.apertures[0]) || {};
    return {
      x: g.x, y: g.y + (ap.centreY ?? 0), z: g.z,
      ax: g.ax, ay: g.ay, az: g.az,
      clearW: ap.clearW ?? 2.4, clearH: ap.clearH ?? 2.4,
      virtual: Boolean(g.virtual),
    };
  });
}

/* A station made the way the race makes one from a heading and a tilt
 * (gateAcross, gateUp and travelAxis in src/game/race.js), with its
 * opening's centre at (x, y, z). For the selftest. */
export function stationOf({ x, y, z, heading = 0, pitch = 0, clearW = 2.4, clearH = 2.4, virtual = false }) {
  return { x, y, z, ax: gateAcross(heading), ay: gateUp(heading, pitch), az: travelAxis(heading, pitch), clearW, clearH, virtual };
}

/* A point in a station's own frame, as Race.local reads a pass: x across
 * the opening, y up it, z along the way it is flown, from its centre. A
 * line that goes through the opening is at z = 0 there with |x| and |y|
 * inside half the opening. */
export function localOf(st, p) {
  const dx = p[0] - st.x; const dy = p[1] - st.y; const dz = p[2] - st.z;
  return {
    x: dx * st.ax.x + dy * st.ax.y + dz * st.ax.z,
    y: dx * st.ay.x + dy * st.ay.y + dz * st.ay.z,
    z: dx * st.az.x + dy * st.az.y + dz * st.az.z,
  };
}

/* ------------------------------------------------------------------ *
 * the geometry
 * ------------------------------------------------------------------ */

/*
 * When a line went through a station's opening: the first time at or after
 * `ms` (less a sample) that it crosses the opening's plane forwards, within
 * `lookMs`, or `ms` when it does not.
 *
 * WHY NOT THE SPLIT ITSELF. The race credits a gate on entering a box that
 * stands PASS_DEPTH either side of its opening (src/game/race.js: half a
 * metre, 4.5 cm on a micro track), so a lap's split is the moment the
 * craft reached the box, not the opening. A section drawn from split to
 * split stopped that far short of each gate, and on a dive or a split S
 * the lines looked to miss it (the contributor's 15 gate track,
 * 2026-11-21: "unaligned?"). The replay's timeline marks each gate where
 * the line went through its opening, not at the split.
 */
export function throughPlane(line, st, ms, lookMs = 1000) {
  const n = line.t.length;
  const z = (i) => localOf(st, [line.x[i], line.y[i], line.z[i]]).z;
  let i = 0;
  while (i + 1 < n && line.t[i + 1] <= ms) {
    i += 1;
  }
  for (; i + 1 < n && line.t[i] <= ms + lookMs; i += 1) {
    const a = z(i);
    const b = z(i + 1);
    if (a < 0 && b >= 0) {
      return line.t[i] + ((line.t[i + 1] - line.t[i]) * -a) / (b - a);
    }
  }
  return ms;
}
