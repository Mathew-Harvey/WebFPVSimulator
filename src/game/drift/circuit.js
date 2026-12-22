/*
 * DRIFT CARS ON THE CLASSIC CIRCUITS: the same cars, runs, battles and film as
 * on a map that was built for them (./drive.js), on the road of
 * ../../maps/gtring/.
 *
 * A circuit is five kilometres and the longest is twenty, and most of it is no
 * place to be sideways. So what is judged is a STRETCH of it: a few bends that
 * follow each other close enough to be one run, a run up before the first and
 * a line after the last. Free drive is the whole lap.
 *
 * The road is the ring's own, as ../../maps/gtring/course.js has it: where it
 * goes, how wide it is there, how high, and where its walls stand. The ground
 * under each tyre is what the race cars drive on.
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

import { ring } from '../../maps/gtring/course.js';
import { tyreGround } from '../../maps/gtring/ground.js';
import { CarFx } from '../../car/fx.js';
import { Drive } from './drive.js';
import { Walls, courseOf } from './course.js';

/* The stretches of each: [name, from, to], metres round the lap. `to` past the
 * lap's length goes on over the line. The first is the one to begin on. */
export const STRETCHES = {
  gtring: [['Suzume and Kabuto', 1690, 2612], ['Torii', 1110, 1420], ['Tobari', 640, 960]],
  gteifel: [['Karussell', 14370, 15110], ['Hatzenbach', 3780, 4560], ['Wehrseifen', 10130, 10990], ['Adenau Forest', 8010, 8330]],
  gtparco: [['Triple Kink', 4000, 4440], ['Chestnut Bend', 2920, 3200], ['First Chicane', 960, 1250]],
  gtardennes: [['Woodcutters to Foresters', 2470, 3560], ['Fir Chicane to Quarry Bend', 4590, 5290], ['Bus Halt', 6780, 7090]],
  gteifelgp: [['The Arena', 730, 1560], ['The Hollow', 2500, 3210], ['Chapel Bend', 4640, 5260]],
};
const LAP = 'The whole lap';
const RIM = 0.14;

function piece(R, i0, m, opts) {
  const pts = [];
  const wide = [];
  for (let k = 0; k < m; k += 1) {
    const i = (((i0 + k) % R.n) + R.n) % R.n;
    pts.push({ x: R.x[i], z: R.z[i] });
    wide.push(R.half[i]);
  }
  wide.sort((a, b) => a - b);
  return courseOf(pts, { ...opts, half: wide[Math.floor(wide.length * 0.1)] });
}

/* The course for a stretch, or for the lap when `which` is below 0. */
export function circuitCourse(id, name, which) {
  const R = ring();
  if (which < 0) {
    const C = piece(R, 0, R.n, { id: `${id}:lap`, name, closed: true, laps: 1, start: 0 });
    C.startS = (R.startS / R.length) * C.length;
    C.runLength = C.length;
    C.part = LAP;
    C.i0 = 0;
    C.m = R.n;
    return C;
  }
  const S = STRETCHES[id];
  const [part, a, b] = S[which % S.length];
  const i0 = Math.round(a / R.step);
  const m = Math.round((b - a) / R.step) + 1;
  const C = piece(R, i0, m, { id: `${id}:${a}`, name: `${name}, ${part}`, closed: false });
  C.part = part;
  C.i0 = i0;
  C.m = m;
  return C;
}

/* What stands either side of it, and of what leads on from both its ends. */
export function circuitWalls(C) {
  const R = ring();
  const W = new Walls();
  const on = C.closed ? 0 : 30;
  for (let side = 0; side < 2; side += 1) {
    const g = side ? 1 : -1;
    let px = 0;
    let pz = 0;
    for (let k = -on; k <= C.m + on; k += 1) {
      const i = (((C.i0 + k) % R.n) + R.n) % R.n;
      const d = g * R.edge[side][i];
      const x = R.x[i] - R.hz[i] * d;
      const z = R.z[i] + R.hx[i] * d;
      if (k > -on) {
        W.add(px, pz, x, z, RIM);
      }
      px = x;
      pz = z;
    }
  }
  return W;
}

/* A circuit's `map.downhill`, as the drift game asks for one. */
export function driftOf(dh, map) {
  const low = dh.quality === 'low';
  const { name } = map;
  return {
    kind: 'drift',
    id: dh.id,
    course: { name },
    map,
    quality: dh.quality,
    light: {
      sky: map.sky.mid, low: 0x5d5a74, sun: 0xfff0cf, cheap: low,
    },
    /* the race's own cars are out of the way while this one is out */
    carSet: { hide: (on) => dh.bikes.race(on, -1, []) },
    guests: { list: [], hold() {}, save: () => null },
    self: dh.self,
    clear: dh.clear,
    fxFor: (most) => {
      const fx = new CarFx({
        light: 0xf4efe6, shade: 0xaea4cc, ink: 0x2a2438, most, skids: true,
      });
      if (dh.veil) {
        dh.veil(fx);
      }
      return fx;
    },
    floor: (x, z) => dh.ground.floor(x, z),
    tyres: () => tyreGround(),
    parts: STRETCHES[dh.id].map((s) => s[0]),
    courseFor: (which) => circuitCourse(dh.id, name, which),
    wallsFor: circuitWalls,
  };
}

/* The class src/main.js is given for a circuit's drift cars. */
export function circuitDrive(map) {
  return class extends Drive {
    constructor(dh, root, env) {
      super(driftOf(dh, map), root, env);
    }
  };
}
