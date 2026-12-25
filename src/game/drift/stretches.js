/*
 * THE STRETCHES of the classic circuits that are driven sideways, as courses
 * for the drift game (./circuit.js), and the walls beside them. Nothing here
 * is drawn, so a check can drive them without a screen.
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

import { CIRCUITS } from '../../maps/gtring/circuits.js';
import { perRing, pointAt, ring } from '../../maps/gtring/course.js';
import { circuitGround } from '../../maps/gtring/ground.js';
import { buildLayout } from '../../maps/gtring/layout.js';
import { Walls, courseOf } from './course.js';

/* The stretches of each: [name, from, to], metres round the lap. `to` past the
 * lap's length goes on over the line. Each
 * has a run up on a straight and is laid over the corners as they were
 * surveyed (`corner` in ../../maps/gtring/real/): a circuit that is measured
 * again has its stretches looked at again. */
const PIECES = {
  gtring: [['Suzume and Kabuto', 1690, 2612], ['Torii', 1110, 1420], ['Tobari', 640, 960]],
  gteifel: [['The Teacup', 14370, 15110], ['Otter Brook', 3800, 4560], ['Millers Drop', 10130, 10990], ['Owl Wood', 8010, 8330]],
  gtparco: [['Chestnut Bend', 2745, 3000], ['Fountain Chicane', 2010, 2290]],
  gtardennes: [['Woodcutters to Foresters', 2390, 3470], ['Lantern Hairpin', 350, 600], ['Quarry Bend', 4890, 5160], ['Tollgate', 6690, 6975]],
  gteifelgp: [['The Bowl', 595, 1400], ['The Hollow', 2355, 2700], ['Chapel Bend', 4735, 5060], ['Duckpond Bend', 1640, 2060], ['Castle', 3355, 3830]],
  gtreiho: [['Kasumi to Yuhi', 3010, 3840], ['Kappa Hairpin', 1880, 2140], ['Ishidan', 2715, 3260]],
  gtridge: [['The Laundry Chute', 2540, 3080], ['Dry Lake', 520, 860], ['Last Fence', 3370, 3610]],
  gtmount: [['Snakebite and Boomerang', 3850, 4160], ['Magpie Corner', 400, 650]],
  gtnuit: [['La Cuvette and Le Hameau', 9960, 10530], ['Porte du Ciel', 970, 1270], ['Rond-Point', 7880, 8110]],
  /* and the drift places (../../maps/gtring/venues.js): what is judged there
   * first */
  drhoshi: [['The Wall and the Bowl', 48, 330], ['Hilltop to the Drop', 376, 600], ['The Wall to the Climb', 40, 420]],
  drkiri: [['The Judged Run', 730, 1304], ['The Horseshoe', 48, 330], ['Pylon Bend', 290, 508], ['Quarry Bend and the Hook', 730, 1018], ['The Long Right', 440, 700]],
  drtoge: [['The Five Hairpins', 2620, 3440], ['The Long Hairpin', 1840, 2360], ['The Top Hairpin', 1000, 1236], ['Fox Bend', 740, 1236], ['The Lookout', 220, 710]],
  drbowl: [['The Full Run', 640, 1358], ['The Small Bank', 296, 592], ['The Island', 480, 720], ['The Big Bank', 640, 1008]],
  drfuta: [['The Judged Run', 110, 760], ['The Bridge', 760, 1110], ['The Far Hairpin', 1150, 1450]],
  drmomi: [['The Judged Run', 270, 700], ['The Snake', 560, 960], ['The Way Home', 1440, 1700], ['Stone Bend', 1140, 1376]],
  drharbor: [['The Arena Run', 2440, 2960], ['The Gate', 2440, 2836], ['Pier Street', 1560, 1790], ['Arcade Corner', 1120, 1350]],
  drclay: [['Down to the Bridge', 3440, 4070], ['The Far End', 1920, 2340]],
};
/* Whose lap has a fast bend that is judged, and how far round it goes, rad (`FAST` in ./course.js). */
const SWEEPS = { drfuta: 1.4, drclay: 0.6, drtoge: 0.55 };
const LAP = 'The whole lap';
const ROAD = 'The whole road';
/* A road with two ends and no lap. */
const ENDS = new Set(['drtoge']);

/*
 * THE WHOLE LAP IS FIRST, and what a judged run and a battle are unless
 * somebody picks a piece of it. A run was one stretch, 280 m and sixteen
 * seconds on the free place, and the results came up in the middle of the lap:
 * "the driftt game seems to end early" (the owner, 2026-12-24). It has no end
 * of its own, so `to` is Infinity, and it begins where the first stretch does.
 */
export const STRETCHES = Object.fromEntries(Object.entries(PIECES).map(([id, list]) => [
  id, [[ENDS.has(id) ? ROAD : LAP, ENDS.has(id) ? 0 : list[0][1], Infinity], ...list],
]));
export const isLap = (S) => S[2] === Infinity;
/* What a stretch is known by, in a pilot's bests and in a room: both its ends,
 * because two of them may begin at the same metre. */
export const stretchId = (id, S) => (isLap(S) ? `${id}:lap` : `${id}:${S[1]}-${S[2]}`);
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
  const C = courseOf(pts, { ...opts, half: wide[Math.floor(wide.length * 0.1)] });
  /* how the road climbs, a share, and how it tips, positive for its right
   * side low: the bots drive by both */
  C.rise = new Float32Array(C.n);
  C.lean = new Float32Array(C.n);
  /* and how far off the middle they go to clip, where the lane is very wide */
  C.roam = CIRCUITS[R.id] ? CIRCUITS[R.id].roam || 0 : 0;
  const per = C.length / (opts.closed ? m : m - 1);
  for (let i = 0; i < C.n; i += 1) {
    const at = i0 + Math.round((i * C.ds) / per);
    const a = (((at - 4) % R.n) + R.n) % R.n;
    const b = (((at + 4) % R.n) + R.n) % R.n;
    C.rise[i] = (R.y[b] - R.y[a]) / (8 * R.step);
    C.lean[i] = R.bank[((at % R.n) + R.n) % R.n];
  }
  return C;
}

/* The course for a stretch, or for the lap when `which` is below 0, begun
 * where stretch `from` does: a lap's own line is on its longest straight, and
 * that is the last place to be handed a drift car. Judged, a short lap is
 * gone round more than once (courseOf); a free drive has no end to count to. */
export function circuitCourse(id, name, which, from = -1) {
  const R = ring();
  const S = STRETCHES[id];
  const judged = which >= 0 && isLap(S[which % S.length]);
  if ((which < 0 || judged) && R.gone) {
    /* a road with two ends: the whole of it is from the one to the other */
    const m = Math.floor(R.end / R.step) - 4;
    const C = piece(R, 2, m, { id: `${id}:lap`, name, closed: false, fast: SWEEPS[id] });
    C.part = ROAD;
    C.i0 = 2;
    C.m = m;
    return C;
  }
  if (which < 0 || judged) {
    const s = !judged && from < 0 ? R.startS : S[(judged ? which : from) % S.length][1];
    const C = piece(R, 0, R.n, {
      id: judged ? `${id}:lap` : `${id}:free:${from}`, name, closed: true, laps: judged ? 0 : 1, start: s, fast: SWEEPS[id],
    });
    C.part = LAP;
    C.i0 = 0;
    C.m = R.n;
    return C;
  }
  const [part, a, b] = S[which % S.length];
  const i0 = Math.round(a / R.step);
  const m = Math.round((b - a) / R.step) + 1;
  const C = piece(R, i0, m, { id: stretchId(id, S[which % S.length]), name: `${name} · ${part}`, closed: false, fast: SWEEPS[id] });
  /* the road goes on behind it: where a room's cars line up */
  C.before = (back, d) => pointAt(a - back, d, {});
  C.part = part;
  C.i0 = i0;
  C.m = m;
  return C;
}

/* What stands at a drift place, as ./course.js takes it: every solid of its
 * layout, two ends and a radius, or the two corners of a box. */
const solids = perRing(() => {
  const { parts } = buildLayout();
  const K = {
    ax: [], ay: [], az: [], bx: [], by: [], bz: [], r: [], box: [],
  };
  for (const p of parts) {
    if (p.solid === false) {
      continue;
    }
    const [a, b, r] = p.t === 'box' ? [p.lo, p.hi, 0] : [p.a, p.b, p.r];
    K.ax.push(a[0]);
    K.ay.push(a[1]);
    K.az.push(a[2]);
    K.bx.push(b[0]);
    K.by.push(b[1]);
    K.bz.push(b[2]);
    K.r.push(r);
    K.box.push(p.t === 'box' ? 1 : 0);
  }
  return K;
});

/* What stands either side of it, and of what leads on from both its ends. */
export function circuitWalls(C) {
  const R = ring();
  if (R.venue) {
    return Walls.of(solids(), C, circuitGround().floor, 34);
  }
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
