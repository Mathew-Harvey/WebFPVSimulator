#!/usr/bin/env node
/*
 * lapreplay-lines-selftest.js: src/lapreplay/lines.js, driven in Node. The
 * replay drawn from it is checked in the browser by
 * scripts/lapreplay-check.js.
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

import { F, TRACE_FIELDS, TraceLap } from '../src/lapreplay/trace.js';
import { gateAcross, gateUp, travelAxis } from '../src/game/race.js';
import { lineOfGhost, lineOfTrace, localOf, stationOf, stationsOfRaceGates, throughPlane } from '../src/lapreplay/lines.js';

let failures = 0;

function check(name, cond, detail = '') {
  if (cond) {
    console.log(`  pass  ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? `  (${detail})` : ''}`);
  }
}

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

console.log('the lines');
{
  const count = 5;
  const data = new Float32Array(count * TRACE_FIELDS);
  for (let i = 0; i < count; i += 1) {
    data[i * TRACE_FIELDS + F.T] = i * 10 - 20;
    data[i * TRACE_FIELDS + F.PX] = i;
    data[i * TRACE_FIELDS + F.PY] = 2 * i;
    data[i * TRACE_FIELDS + F.PZ] = 3 * i;
  }
  const trace = new TraceLap({ rateHz: 100, durationMs: 20, splits: [20], cuts: [], lead: 2, count, data, worldScale: 1, meta: {} });
  const line = lineOfTrace(trace);
  check('a trace gives its times and positions', line.t[0] === -20 && line.t[4] === 20 && line.x[3] === 3 && line.y[3] === 6 && line.z[3] === 9);
  const ghost = { rateHz: 30, count: 3, pos: new Float32Array([0, 0, 0, 1, 1, 1, 2, 2, 2]), quat: new Float32Array([0, 0, 0, 1, 0, 0, 0.6, 0.8, 0, 0, 0, 1]) };
  const g = lineOfGhost(ghost);
  check('a ghost gives its grid of times and its positions', near(g.t[1], 1000 / 30) && g.x[2] === 2 && g.z[1] === 1);
  check('and its attitude', near(g.qz[1], 0.6, 1e-6) && near(g.qw[1], 0.8, 1e-6) && g.qw[0] === 1);
}

console.log('the stations, as the race scores them');
{
  /* Gates as src/game/race.js makes them: a heading, a tilt, and the axes
   * made from them. Heading 0 is flown towards -z. */
  const gate = (x, z, heading, pitch, extra = {}) => ({
    x, y: 1, z, ax: gateAcross(heading), ay: gateUp(heading, pitch), az: travelAxis(heading, pitch),
    apertures: [{ centreY: 0.5, clearW: 2, clearH: 1.5 }], ...extra,
  });
  const st = stationsOfRaceGates([gate(0, 0, 0, 0, { virtual: true }), gate(1, 0, 0, 0), gate(2, 0, Math.PI / 2, 0)]);
  check('they start at the timing gate, the first that is not a flag', st[0].x === 1 && st[2].x === 0 && st[2].virtual === true);
  check('the opening is the first aperture, centred above the station', st[0].y === 1.5 && st[0].clearW === 2 && st[0].clearH === 1.5);
  check('with the race\'s own axes', near(st[1].az.x, -1) && near(st[0].az.z, -1) && near(st[0].ay.y, 1));

  const up = stationOf({ x: 0, y: 1, z: 0, clearW: 2, clearH: 1 });
  check('a point through an upright opening is z = 0 at its centre, ahead is +z', near(localOf(up, [0, 1, 0]).z, 0) && near(localOf(up, [0, 1, -0.3]).z, 0.3) && near(localOf(up, [0.4, 1.2, 0]).x, -0.4) && near(localOf(up, [0.4, 1.2, 0]).y, 0.2));
  const dive = stationOf({ x: 0, y: 2, z: 0, pitch: Math.PI / 2, clearW: 2, clearH: 1 });
  check('through a dive gate, ahead is up', near(localOf(dive, [0, 2.5, 0]).z, 0.5));
}

console.log('a gate is marked where the line went through its opening');
{
  /* An upright gate at z = 0 flown towards -z, and a line through it at a
   * metre a second: z from +1 to -1 over two seconds. The race credits it
   * half a metre early, at 500 ms. */
  const gate = stationOf({ x: 0, y: 1, z: 0 });
  const line = { t: [], x: [], y: [], z: [] };
  for (let i = 0; i <= 200; i += 1) {
    line.t.push(i * 10); line.x.push(0.1); line.y.push(1); line.z.push(1 - i / 100);
  }
  check('from a split at the box\'s edge, the plane half a metre on', near(throughPlane(line, gate, 500), 1000, 1e-6), `${throughPlane(line, gate, 500)}`);
  check('from a split at the plane, the plane', near(throughPlane(line, gate, 1000), 1000, 1e-6));
  check('between two samples, interpolated', near(throughPlane(line, gate, 995), 1000, 1e-6));
  check('a line that never reaches it within the look keeps the split', throughPlane(line, gate, 500, 100) === 500);
  const away = { t: [0, 10, 20], x: [0, 0, 0], y: [1, 1, 1], z: [-1, 0, 1] };
  check('a line flown through backwards does not count', throughPlane(away, gate, 0) === 0);
  const dive = stationOf({ x: 0, y: 2, z: 0, pitch: Math.PI / 2 });
  const up = { t: [0, 100, 200], x: [0, 0, 0], y: [1.5, 2, 2.5], z: [0, 0, 0] };
  check('and through a dive gate, the level it lies at', near(throughPlane(up, dive, 0), 100, 1e-6));
}


console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
