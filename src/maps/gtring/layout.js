/*
 * layout.js: everything that stands at a circuit, and at Ryusei Ring: the walls round the
 * lap, the pits, the stands, the bridges, the gallery through the ridge, the
 * shrine at Torii, the gate in the sea, the lighthouse, the trees and the
 * people. Pure data on the North Pole's builder (../northpole/frame.js), so
 * the solids are built and checked in Node; ./index.js draws it.
 *
 * WHERE THINGS ARE. x runs east and z south. The start straight goes west
 * along the harbour at z 234, the pits on its right (north, z 190 to 222),
 * the stands on its left with the sea behind them. The lap climbs the west
 * side to the shrine, runs east along the ridge through the gallery and
 * under the tyre bridge, and falls back to the harbour down the east side.
 *
 * EVERY GAP A PILOT CAN SEE IS ONE THEY CAN FLY: under both bridges and the
 * gantry, down the gallery and out between its columns, through the stands'
 * stairs and under their roofs, through the great gate in the sea, and round
 * the lighthouse. What is drawn is solid, off the same numbers.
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
import { Pole, rng } from '../northpole/frame.js';
import {
  circuit, nearest, perRing, pointAt, offEdge, RAIL,
} from './course.js';
import { circuitGround, quayZ, SEA } from './ground.js';
import { plant } from './plant.js';
import { quay } from './quay.js';
import { lightPanels } from './panels.js';
import { dressReal, offRoad } from './trackside.js';
import { furnish, Yard } from './places.js';
import { sightsOf } from './sights.js';
import { venueLayout } from './venuelayout.js';
import { openGaps } from './clear.js';

/* The squares things are filed under: big for what is seen from afar, small
 * for dressing drawn only near the camera. */
export function chunkAt(x, z) {
  return `gt${Math.floor((x + 700) / 175)}_${Math.floor((z + 525) / 175)}`;
}
const nearAt = (x, z) => `nn${Math.floor((x + 700) / 60)}_${Math.floor((z + 525) / 60)}`;
export function fileUnder(p, x, z) {
  return (p && p.chunk) || (p && p.near ? nearAt(x, z) : chunkAt(x, z));
}

/* The garages and the stands' own measures; how far along they run is the
 * circuit's (./circuits.js). */
export const PIT = {
  wall: 224.6, z0: 190, z1: 207, bay: 16.6,
};
export const STAND = { z0: 251, rows: 11, deep: 0.95, rise: 0.52, roof: 14.6 };
/* The gallery along the ridge, by the lap. */
export const GALLERY = { a: 1308, b: 1392 };
export const TYRE = 1470;
export const FOOT = 610;
export const GATE = { x: -520, z: 352, w: 30, h: 27 };
export const LIGHT = { x: 470, z: 262 };

/* How far past the circuit's own ground a place is; 99 when nowhere near. */
const at = { s: 0, d: 0, i: 0, j: 0, t: 0, at: 0 };
export function beyond(x, z) {
  const G = circuitGround();
  if (!nearest(x, z, -1, at)) {
    return 99;
  }
  return Math.abs(at.d) - G.rim[at.d < 0 ? 0 : 1][at.i];
}

export const buildLayout = perRing((C) => {
  const B = new Pole();
  const R = rng(3107);
  const G = circuitGround();
  const set = circuit();
  B.people = [];
  B.fans = [];
  B.trees = [];
  B.rocks = [];
  B.barriers = [];
  B.prints = [];
  B.bunting = [];
  B.tyres = [];
  B.fences = [];
  B.panes = [];
  B.lamps = [];
  B.parked = [];
  /* what ./kit.js draws, the windows, the fences and the trees that go with
   * it, and the ground each thing keeps to itself, turned as it is */
  B.fab = [];
  B.lights = [];
  B.wire = [];
  B.fenced = new Set();
  B.plots = [];
  B.clear = [];
  B.moving = [];
  B.far = [];
  const gaps = [];
  const taken = [];
  const take = (x0, z0, x1, z1) => taken.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  const free = (x, z, r) => {
    for (const t of taken) {
      if (x > t[0] - r && x < t[2] + r && z > t[1] - r && z < t[3] + r) {
        return false;
      }
    }
    for (const t of B.plots) {
      const u = (x - t.x) * t.hx + (z - t.z) * t.hz;
      const v = (z - t.z) * t.hx - (x - t.x) * t.hz;
      if (u > -t.a - r && u < t.a + r && v > -t.c - r && v < t.c + r) {
        return false;
      }
    }
    return true;
  };
  const person = (x, y, z, cheer) => B.people.push({ x, y, z, cheer: Boolean(cheer) });

  /* A circuit that has been surveyed has its own pits, stands and bridges,
   * where they are (./places.js); the others have the ones here. One whose
   * survey found none is still not the harbour's: without the second half
   * of this Golden Ridge never loaded. */
  const known = C.things.length > 0 || Boolean(set.real && !set.venue);
  const tools = {
    gaps, person, take, free, flag: (x, y, z, h, m) => flag(B, x, y, z, h, m), teams: TEAMS,
  };
  let spawn = null;
  if (set.venue) {
    /* a small place has none of a big one's furniture: ./venues.js */
    spawn = venueLayout(B, C, set, R, G, { gaps, person, take, free, beyond });
  } else {
    walls(B, C, set, known);
  }
  if (known) {
    const Y = new Yard(B, C, R, tools);
    B.yard = Y;
    const own = sightsOf(Y);
    furnish(Y, own.take);
    own.rest();
  } else if (!set.venue) {
    pits(B, C, set, R, gaps, person, take);
    stands(B, set, R, gaps, person, take);
    gantry(B, C, gaps, take);
  }
  if (set.venue) {
    /* and it has dressed itself */
  } else if (set.real) {
    dressReal(B, C, set, R, G, tools);
    plant(B, C, set, R, G, { free, beyond });
  } else {
    bridges(B, C, R, gaps, take);
    gallery(B, C, R, gaps, take);
    shrine(B, C, R, G, gaps, person, take);
    harbour(B, C, R, G, gaps, take);
    quay(B, C, set, G, { person, take, free });
    banks(B, C, R, G, person, take, free);
    forest(B, C, R, G, free);
  }

  if (!set.venue) {
    lightPanels(B, C, free, offRoad);
  }

  if (known) {
    openGaps(gaps, B.P.list);
  }

  /* filed by where they are */
  const file = (p, x, z) => {
    if (!p.chunk) {
      p.chunk = fileUnder(p, x, z);
    }
  };
  for (const p of B.P.list) {
    if (p.t === 'box') {
      file(p, (p.lo[0] + p.hi[0]) / 2, (p.lo[2] + p.hi[2]) / 2);
    } else {
      file(p, (p.a[0] + p.b[0]) / 2, (p.a[2] + p.b[2]) / 2);
    }
  }
  for (const p of B.prisms) {
    const m = (p.e0 + p.e1) / 2;
    const am = p.profile.reduce((s, [a]) => s + a, 0) / p.profile.length;
    file(p, p.axis === 'x' ? m : am, p.axis === 'x' ? am : m);
  }
  for (const p of B.cyls) {
    file(p, (p.a[0] + p.b[0]) / 2, (p.a[2] + p.b[2]) / 2);
  }
  for (const list of [B.cones, B.balls, B.rocks]) {
    for (const p of list) {
      file(p, p.x, p.z);
    }
  }
  for (const p of B.polys) {
    file(p, p.pts[0][0], p.pts[0][1]);
  }
  for (const w of B.wires) {
    w.chunk = fileUnder(w, (w.a[0] + w.b[0]) / 2, (w.a[2] + w.b[2]) / 2);
  }

  return {
    B, parts: B.P.list, gaps, spawn: spawn || spawnOf(C, G), G, C,
  };
});

/* The pads: in the pit lane, a little short of the line, looking down the
 * straight the way the cars go. */
function spawnOf(C, G) {
  let own = null;
  for (const t of C.things) {
    if (t[0] === 'pits' && (!own || t[5] > own[5])) {
      own = t;
    }
  }
  if (own) {
    const [, , , , , along, across, , s, d] = own;
    const side = d < 0 ? 0 : 1;
    const off = (q) => ((q % C.length) + C.length * 1.5) % C.length - C.length / 2;
    const at = own[8] + Math.max(-along + 12, Math.min(along - 12, off(C.startS - 30 - s)));
    const wall = C.edge[side][Math.floor((((at % C.length) + C.length) % C.length) / C.step) % C.n];
    const front = Math.abs(d) - across;
    const p = pointAt(at, (side ? 1 : -1) * Math.max(wall + 3.4, wall + (front - wall) * 0.42), {});
    return { x: p.x, y: G.floor(p.x, p.z) + 0.02, z: p.z, deg: C.east ? 0 : 180 };
  }
  const p = pointAt(C.startS - 34, 0, {});
  return { x: p.x, y: 6.02, z: 215.4, deg: 180 };
}

/* ------------------------------------------------------------------ */
/* The walls                                                           */
/* ------------------------------------------------------------------ */

/*
 * ROUND THE WHOLE LAP, on both hands, a metre high: concrete along the
 * harbour, steel everywhere else, and printed vinyl over most of it. A row
 * of tyres stands in front of it where a car is going to arrive. The solid
 * is a run of capsules along its foot and its rail, sunk so their faces
 * stand where the wall's does.
 */
function walls(B, C, set, known) {
  const n = C.n;
  const { every, back } = RAIL;
  /* the last places a car can be, all the way round, by the eight metre
   * square they are in */
  const rims = new Map();
  const near = {};
  for (let i = 0; known && i < n * 2; i += 0.5) {
    const j = Math.floor(i / 2);
    for (let side = 0; side < 2; side += 1) {
      const e = C.edge[side];
      const f = i / 2 - j;
      /* half way is enough where the edge runs with the road, and four to a
       * step where it cuts across it */
      if (f % 0.5 && Math.abs(e[(j + 1) % n] - e[j]) < 1) {
        continue;
      }
      pointAt((i / 2) * C.step, (side ? 1 : -1) * (e[j] + (e[(j + 1) % n] - e[j]) * f - 0.7), near);
      const key = Math.floor(near.x / 8) * 10007 + Math.floor(near.z / 8);
      if (!rims.has(key)) {
        rims.set(key, []);
      }
      rims.get(key).push(near.x, near.z);
    }
  }
  for (let side = 0; side < 2; side += 1) {
    const sg = side ? 1 : -1;
    let pts = [];
    const at = { d: 0, r: 0 };
    const foot = (i) => {
      const d = sg * (C.edge[side][i] + (known ? offEdge(C, side, i, at).d : back));
      return [C.x[i] - C.hz[i] * d, C.z[i] + C.hx[i] * d];
    };
    /* a length that would lie off the edge, where the run off opens out all
     * at once, is cut in short ones that do not */
    const short = (i) => {
      const j = i + every < n ? i + every : 0;
      const [ax, az] = foot(i);
      const [bx, bz] = foot(j);
      const l = Math.hypot(bx - ax, bz - az) || 1;
      for (let q = i + 1; q < Math.min(n, i + every); q += 1) {
        const [x, z] = foot(q);
        if (Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) > 0.12 * l) {
          return true;
        }
      }
      return false;
    };
    let cut = false;
    for (let i = 0; i < n; i += 1) {
      if (i % every === 0) {
        cut = known && short(i);
      } else if (!cut) {
        continue;
      }
      const [x, z] = foot(i);
      const p = pointAt(i * C.step, sg * C.edge[side][i], {});
      pts.push({
        x,
        y: p.y,
        z,
        i,
        s: i * C.step,
        tyre: known ? C.tyre[side][i] > 0 : C.trap[side][i] > 0 && C.edge[side][i] > C.half[i] + 13,
        city: known ? set.walls === 'concrete' || C.edge[side][i] < C.half[i] + 2.6 : z > 205 && z < 260 && x > set.flat[0] - 60 && x < set.flat[1] + 60,
      });
    }
    if (known) {
      pts = outerOf(C, side, pts);
    }
    /* where the wall runs straight, one length does for several */
    const straight = (k, m) => {
      const a = pts[k];
      const b = pts[(k + m) % pts.length];
      for (let q = 1; q < m; q += 1) {
        const p = pts[(k + q) % pts.length];
        const t = q / m;
        const [ex, ey, ez] = [a.x + (b.x - a.x) * t - p.x, a.y + (b.y - a.y) * t - p.y, a.z + (b.z - a.z) * t - p.z];
        if (ex * ex + ez * ez > 0.0016 || ey * ey > 0.0036) {
          return false;
        }
      }
      return true;
    };
    /* and it is no fatter than leaves a car at the edge of the run off
     * beside it, there or on another part of the lap that comes by */
    const thin = (a, b) => {
      let r = Math.min(offEdge(C, side, a.i, at).r, offEdge(C, side, b.i, at).r);
      const [lx, lz] = [b.x - a.x, b.z - a.z];
      const l2 = lx * lx + lz * lz || 1;
      for (let u = Math.floor((Math.min(a.x, b.x) - 1) / 8); u <= Math.floor((Math.max(a.x, b.x) + 1) / 8); u += 1) {
        for (let v = Math.floor((Math.min(a.z, b.z) - 1) / 8); v <= Math.floor((Math.max(a.z, b.z) + 1) / 8); v += 1) {
          const list = rims.get(u * 10007 + v) || [];
          for (let q = 0; q < list.length; q += 2) {
            const t = Math.max(0, Math.min(1, ((list[q] - a.x) * lx + (list[q + 1] - a.z) * lz) / l2));
            r = Math.min(r, Math.hypot(list[q] - a.x - lx * t, list[q + 1] - a.z - lz * t) - 0.27);
          }
        }
      }
      return r;
    };
    for (let k = 0, m = 1; k < pts.length; k += m) {
      m = 1;
      if (pts[k].gone) {
        continue;
      }
      while (known && m < 5 && k + m < pts.length && !pts[k + m].gone && straight(k, m + 1)) {
        m += 1;
      }
      const a = pts[k];
      const b = pts[(k + m) % pts.length];
      const thick = known ? thin(a, b) : 0.3;
      /* the inside of a hairpin tighter than half its own road is wide is a
       * place and not a line: the road goes round a post, and no wall */
      const tiny = Math.hypot(b.x - a.x, b.z - a.z) < 0.35 * ((b.i - a.i + n) % n) * C.step;
      if ((thick < 0.03 || tiny) && [a, b].some((q) => C.open[side][q.i]) && [a, b].every((q) => C.edge[side][q.i] < C.half[q.i] + 1.6)) {
        a.gone = true;
        a.tyre = false;
        continue;
      }
      const r = Math.max(0.02, thick);
      for (const h of r < 0.22 ? [0.16, 0.42, 0.68, 0.94] : [0.28, 0.78]) {
        B.cap('dhMetal', [a.x, a.y + h, a.z], [b.x, b.y + h, b.z], r, { name: 'barrier', kind: 'wall', draw: false });
      }
    }
    B.barriers.push({ side: sg, pts });
  }
}

/*
 * ONLY THE OUTSIDE OF IT. Where the run off is deep on the inside of a bend
 * the wall of one stretch runs out across the run off of the next, and comes
 * back: a loop of rail in the middle of the tarmac. What lies on ground a
 * car may well be on is left out, up to where the two cross. A point that is
 * `gone` has no wall from it to the next.
 */
function outerOf(C, side, pts) {
  const own = (x, z) => nearest(x, z, -1, at) && Math.abs(at.d) < C.edge[at.d < 0 ? 0 : 1][at.i] - 3;
  const inside = pts.map((p) => own(p.x, p.z));
  const out = [];
  for (let k = 0; k < pts.length; k += 1) {
    const j = (k + 1) % pts.length;
    if (!inside[k]) {
      out.push(pts[k]);
    }
    if (inside[k] === inside[j]) {
      continue;
    }
    const [a, b] = inside[k] ? [pts[j], pts[k]] : [pts[k], pts[j]];
    let [t0, t1] = [0, 1];
    for (let q = 0; q < 7; q += 1) {
      const t = (t0 + t1) / 2;
      if (own(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) {
        t1 = t;
      } else {
        t0 = t;
      }
    }
    const e = (n) => a[n] + (b[n] - a[n]) * t0;
    out.push({ ...a, x: e('x'), y: e('y'), z: e('z'), tyre: false, gone: !inside[k] });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The pits                                                            */
/* ------------------------------------------------------------------ */

const TEAMS = ['dhRed', 'dhNavy', 'dhTeal', 'dhYellow', 'dhOrange', 'dhPurple', 'dhLime', 'dhWhite'];

function pits(B, C, set, R, gaps, person, take) {
  const y = 6;
  const { z0, z1, bay } = PIT;
  const { x0, x1 } = set.pit;
  take(x0 - 30, z0 - 8, x1 + 30, 226);
  const n = Math.floor((x1 - x0) / bay);
  /* the garages: a floor, piers between the doors, a back wall, and the
   * deck over them; each bay is open at the front and at the back */
  for (let k = 0; k <= n; k += 1) {
    const x = x0 + k * bay;
    B.box('dhWhite', x - 0.5, y - 1, z0, x + 0.5, y + 4.4, z1, { name: 'pit pier' });
    B.box(TEAMS[k % TEAMS.length], x - 0.56, y + 3.1, z1 - 0.1, x + 0.56, y + 4.4, z1 + 0.06, { solid: false });
  }
  for (let k = 0; k < n; k += 1) {
    const a = x0 + k * bay + 0.5;
    const b = a + bay - 1;
    const team = TEAMS[(k * 3 + 1) % TEAMS.length];
    /* the back wall with a door a quad goes through */
    B.wall('dhPlaster', {
      axis: 'x', at: z0 + 0.15, t: 0.3, from: a, to: b, y0: y - 0.5, y1: y + 4.4, holes: k % 2 ? [{ from: a + 5, to: b - 5, y0: y, y1: y + 3.2 }] : [],
    });
    /* the shutter, rolled most of the way up, and the team's band over it */
    B.box(team, a, y + 3.7, z1 - 0.25, b, y + 4.4, z1 + 0.02, { name: 'pit head' });
    B.dress(() => {
      B.box('dhConcrete', a, y, z0 + 0.4, b, y + 0.02, z1 + 0.4, { solid: false });
      B.box(team, a + 0.4, y, z0 + 0.35, a + 3.4, y + 2.1, z0 + 0.95, {});
      B.box('dhIron', a + 0.5, y + 1.0, z0 + 0.96, a + 3.3, y + 1.06, z0 + 1.0, {});
      B.box('dhMetal', b - 3.2, y, z0 + 0.4, b - 0.6, y + 1.0, z0 + 1.1, {});
      B.box('dhIron', b - 3.0, y + 1.2, z0 + 0.36, b - 0.9, y + 2.4, z0 + 0.46, {});
      for (let q = 0; q < 3; q += 1) {
        B.cyl('dhIron', [a + 4.4 + q * 0.1, y + 0.1 + q * 0.34, z0 + 1.2], [a + 4.4 + q * 0.1, y + 0.42 + q * 0.34, z0 + 1.2], 0.35, 12);
        B.cyl('dhIron', [b - 4.4, y + 0.1 + q * 0.34, z0 + 1.2], [b - 4.4, y + 0.42 + q * 0.34, z0 + 1.2], 0.35, 12);
      }
      /* the team's colour round the walls with a white line over it, the car's
       * place painted on the floor, and two lengths of lamp overhead */
      for (const [y0, y1, c] of [[0, 1.2, team], [1.2, 1.34, 'dhWhite']]) {
        B.box(c, a, y + y0, z0 + 0.3, a + 0.03, y + y1, z1 - 0.3, { solid: false });
        B.box(c, b - 0.03, y + y0, z0 + 0.3, b, y + y1, z1 - 0.3, { solid: false });
      }
      const mid = (a + b) / 2;
      B.box('dhWhite', mid - 1.75, y + 0.02, z1 - 9, mid + 1.75, y + 0.03, z1 - 2.8, { solid: false });
      B.box(team, mid - 1.62, y + 0.03, z1 - 8.87, mid + 1.62, y + 0.04, z1 - 2.93, { solid: false });
      for (const u of [-3, 3]) {
        B.box('dhWhite', mid + u - 0.14, y + 4.3, z0 + 1.5, mid + u + 0.14, y + 4.38, z1 - 1.5, { solid: false });
      }
      if (k % 3 !== 1) {
        person(mid - 2.4, y, z1 - 4.4, false);
        person(mid + 2.2, y, z1 - 7.6, false);
      }
    });
    if (k % 3 !== 1) {
      B.parked.push({ x: (a + b) / 2, y, z: z1 - 6 + R.range(-0.6, 0.4), hx: 0, hz: 1, livery: k });
    }
    if (k % 8 === 3) {
      gaps.push({ x: (a + b) / 2, z: z0 + 0.15, w: bay - 11, h0: y, h1: y + 3.2, along: 'x', name: `Garage ${k + 1}` });
    }
  }
  /* the deck, the glass over it and the roof */
  B.box('dhConcrete', x0 - 1, y + 4.4, z0 - 0.6, x1 + 1, y + 4.9, z1 + 3.4, { name: 'pit deck' });
  B.box('dhWhite', x0 - 1, y + 4.9, z1 + 3.2, x1 + 1, y + 5.9, z1 + 3.4, { name: 'pit rail' });
  B.box('dhPlaster', x0 + 2, y + 4.9, z0, x1 - 2, y + 9.2, z1 - 4.2, { name: 'pit club' });
  B.box('dhWhite', x0 - 2, y + 9.2, z0 - 2, x1 + 2, y + 9.7, z1 + 1.6, { name: 'pit roof' });
  B.box('dhRed', x0 - 2.02, y + 9.3, z1 + 1.6, x1 + 2.02, y + 9.6, z1 + 1.66, { solid: false });
  for (let x = x0 + 6; x < x1 - 4; x += 8.2) {
    B.panes.push({ x: x + 2, y: y + 7.1, z: z1 - 4.18, w: 6.6, h: 3.2, face: 'z+' });
    B.box('dhFrame', x - 1.5, y + 4.9, z1 - 4.2, x - 1.2, y + 9.2, z1 - 4.0, { solid: false, fine: true });
  }
  for (let x = x0 + 2; x <= x1; x += bay * 2) {
    B.post('dhWhite', x, z1 + 1.2, y + 4.9, y + 9.2, 0.14, { name: 'pit post' });
  }
  /* people on the deck, over the garages */
  for (let x = x0 + 3; x < x1 - 3; x += 1.05) {
    if (R.chance(0.42)) {
      person(x, y + 4.9, z1 + 2.5 + R.range(-0.2, 0.3), R.chance(0.3));
    }
  }
  /* the tower, at the line's end of it: race control */
  const tx = C.x[Math.round(C.startS / C.step)] - 9;
  B.box('dhWhite', tx - 5.5, y + 9.7, z0 + 1, tx + 5.5, y + 13.4, z1 - 1, { name: 'tower' });
  B.box('dhWindow', tx - 5.7, y + 13.4, z0 + 0.8, tx + 5.7, y + 16.8, z1 - 0.8, { name: 'tower glass' });
  B.panes.push({ x: tx, y: y + 15.1, z: z1 - 0.76, w: 11, h: 3, face: 'z+' });
  B.box('dhWhite', tx - 6.6, y + 16.8, z0, tx + 6.6, y + 17.5, z1, { name: 'tower roof' });
  B.box('dhRed', tx - 6.62, y + 17, z1, tx + 6.62, y + 17.3, z1 + 0.05, { solid: false });
  B.post('dhMetal', tx, (z0 + z1) / 2, y + 17.5, y + 27, 0.09, { name: 'mast' });
  B.prints.push({ x: tx, y: y + 11.6, z: z1 - 0.96, w: 10.6, h: 2.6, face: 'z+', print: 'ring' });

  /* the pit wall's perches and the board over the straight */
  for (let k = 0; k < n; k += 2) {
    const x = x0 + (k + 0.5) * bay;
    const z = 221.4;
    const team = TEAMS[(k * 3 + 1) % TEAMS.length];
    B.box(team, x - 1.6, y, z - 0.6, x + 1.6, y + 1.1, z + 0.6, { name: 'perch' });
    B.box(team, x - 1.8, y + 2.5, z - 1, x + 1.8, y + 2.7, z + 1, { name: 'perch roof' });
    for (const q of [-1.6, 1.6]) {
      B.post('dhMetal', x + q, z - 0.8, y, y + 2.5, 0.05, { name: 'perch post' });
    }
    B.dress(() => {
      B.box('dhIron', x - 1.4, y + 1.1, z + 0.1, x + 1.4, y + 1.9, z + 0.2, {});
    });
    person(x - 0.7, y, z - 1.1, false);
    person(x + 0.6, y, z - 1.2, false);
  }

  /* the paddock behind: transporters in rows, awnings, tents */
  for (let k = 0; k < set.trucks.n; k += 1) {
    const x = set.trucks.x + k * 38;
    const team = TEAMS[(k * 5 + 2) % TEAMS.length];
    for (const z of [150, 168]) {
      const q = x + (z > 160 ? 6 : 0) + R.range(-1.5, 1.5);
      truck(B, q, y, z, team, k % 2 ? 'dhWhite' : team);
      take(q - 9, z - 3, q + 9, z + 3);
    }
  }
}

/* A transporter side on: a box, a cab and its wheels, 15 m long. */
function truck(B, x, y, z, m, box) {
  B.box(box, x - 6.8, y + 0.9, z - 1.27, x + 4.6, y + 4, z + 1.27, { name: 'trailer' });
  B.box(m, x - 6.84, y + 1.6, z - 1.3, x + 4.64, y + 2.3, z + 1.3, { solid: false });
  B.box(m, x + 5.0, y + 0.7, z - 1.2, x + 7.3, y + 3.5, z + 1.2, { name: 'cab' });
  B.box('dhWindow', x + 6.2, y + 2.2, z - 1.22, x + 7.34, y + 3.1, z + 1.22, { solid: false });
  B.box('dhIron', x - 6.6, y + 0.55, z - 1.0, x + 7.2, y + 0.92, z + 1.0, { solid: false });
  for (const q of [-5.6, -4.4, -3.2, 3.6, 6.1]) {
    B.cyl('dhIron', [x + q, y + 0.5, z - 1.26], [x + q, y + 0.5, z + 1.26], 0.5, 12);
  }
}

/* ------------------------------------------------------------------ */
/* The stands                                                          */
/* ------------------------------------------------------------------ */

function stands(B, set, R, gaps, person, take) {
  const y = 6;
  const { z0, rows, deep, rise, roof } = STAND;
  const z1 = z0 + rows * deep;
  const from = set.stands[0][0] - 2;
  const to = set.stands[set.stands.length - 1][1] + 2;
  take(from - 9, 244, to + 9, 284);
  set.stands.forEach(([left, right, words], si) => {
    const s = { x0: left, x1: right };
    const cols = [];
    /* the seats: a step a row, each its own solid, in blocks with a stair
     * between them */
    for (let r = 0; r < rows; r += 1) {
      const a = z0 + r * deep;
      const h = y + 1.5 + r * rise;
      B.box('dhConcrete', s.x0, y - 1, a, s.x1, h, a + deep, { name: 'stand step' });
    }
    const block = 13;
    const n = Math.floor((s.x1 - s.x0) / block);
    const w = (s.x1 - s.x0) / n;
    for (let k = 0; k < n; k += 1) {
      const a = s.x0 + k * w + 0.8;
      const b = s.x0 + (k + 1) * w - 0.8;
      const m = ['dhRed', 'dhWhite', 'dhTeal', 'dhNavy'][(k + si) % 4];
      for (let r = 0; r < rows; r += 1) {
        const z = z0 + r * deep;
        const h = y + 1.5 + r * rise;
        B.box(m, a, h, z + 0.42, b, h + 0.4, z + 0.86, { solid: false, cast: false });
        if (r > 0) {
          /* behind the front row they are drawn on strips (./fans.js) */
          B.fans.push({ x0: a, x1: b, y: h + 0.02, z: z + 0.4 });
          continue;
        }
        for (let x = a + 0.35; x < b - 0.2; x += 0.62) {
          if (R.chance(0.8)) {
            person(x + R.range(-0.08, 0.08), h + 0.02, z + 0.36, R.chance(0.4));
          }
        }
      }
      cols.push(s.x0 + k * w);
    }
    cols.push(s.x1);
    /* the back wall, the columns and the roof over it, held from behind */
    B.box('dhPlaster', s.x0, y - 1, z1, s.x1, y + 1.5 + rows * rise + 0.6, z1 + 0.5, { name: 'stand back' });
    for (let k = 0; k < cols.length; k += 2) {
      const x = cols[k];
      B.box('dhWhite', x - 0.3, y - 1, z1 + 0.6, x + 0.3, y + roof + 1.2, z1 + 1.4, { name: 'stand column' });
      B.prism('dhWhite', 'x', [[z1 + 1, y + roof + 1.1], [z1 + 1, y + roof + 0.3], [z0 - 2.2, y + roof - 0.7], [z0 - 2.2, y + roof - 0.45]], x - 0.16, x + 0.16);
      B.hidden(x - 0.16, y + roof - 0.7, z0 - 2.2, x + 0.16, y + roof + 0.8, z1 + 1, 'wall', 'stand beam');
    }
    B.prism('dhRed', 'x', [[z1 + 2.2, y + roof + 1.42], [z0 - 3, y + roof - 0.3], [z0 - 3, y + roof - 0.5], [z1 + 2.2, y + roof + 1.2]], s.x0 - 1, s.x1 + 1);
    const slab = 5;
    for (let q = 0; q < slab; q += 1) {
      const a = z0 - 3 + ((z1 + 5.2 - z0) * q) / slab;
      const b = z0 - 3 + ((z1 + 5.2 - z0) * (q + 1)) / slab;
      const ha = y + roof - 0.5 + (1.7 * q) / slab;
      B.hidden(s.x0 - 1, ha, a, s.x1 + 1, ha + 0.45, b, 'wall', 'stand roof');
    }
    B.box('dhWhite', s.x0 - 1.02, y + roof - 0.72, z0 - 3.06, s.x1 + 1.02, y + roof - 0.2, z0 - 2.9, { name: 'stand fascia' });
    B.prints.push({ x: (s.x0 + s.x1) / 2, y: y + roof + 0.9, z: z0 - 2.98, w: 34, h: 2.5, face: 'z-', print: words, board: true });
    B.box('dhNavy', (s.x0 + s.x1) / 2 - 17.2, y + roof - 0.4, z0 - 2.94, (s.x0 + s.x1) / 2 + 17.2, y + roof + 2.25, z0 - 2.7, { name: 'stand board' });
    gaps.push({
      x: (s.x0 + s.x1) / 2, z: z0 - 1, w: 40, h0: y + 4, h1: y + roof - 1, along: 'x', name: set.stands.length === 3 ? ['West stand', 'Main stand', 'East stand'][si] : (si ? 'East stand' : 'Main stand'),
    });
    for (let k = 0; k < 9; k += 1) {
      flag(B, s.x0 + 4 + (k * (s.x1 - s.x0 - 8)) / 8, y + roof + 1.3, z1 + 1.6, 4.4, TEAMS[(k + si * 3) % TEAMS.length]);
    }
  });
  /* the two ways up between them, open from the harbour to the road */
  for (let k = 0; k + 1 < set.stands.length; k += 1) {
    const a = set.stands[k][1];
    const b = set.stands[k + 1][0];
    const nm = k ? 'East steps' : 'West steps';
    gaps.push({ x: (a + b) / 2, z: 262, w: 16, h0: 6.2, h1: 17, along: 'x', name: nm });
  }
  /* the catch fence before the stands and along the pit wall: posts and
   * wire you can see through and a quad cannot fly through */
  B.fences.push({ x0: from, x1: to, z: 247.6, y, h: 4.2 });
  for (let x = from; x < to; x += 20.6) {
    B.hidden(x, y, 247.52, Math.min(to, x + 20.6), y + 4.2, 247.68, 'wall', 'catch fence');
  }
}

function flag(B, x, y, z, h, m) {
  B.post('dhMetal', x, z, y - 0.5, y + h, 0.045, { name: 'flag pole' });
  B.pennants = B.pennants || [];
  B.pennants.push({ x, y: y + h, z, m });
}

/* ------------------------------------------------------------------ */
/* Over the road                                                       */
/* ------------------------------------------------------------------ */

/* THE GANTRY: the lights, square over the line */
function gantry(B, C, gaps, take) {
  {
    const p = pointAt(C.startS - 1.5, 0, {});
    const y = p.y;
    const a = p.z - 14.2;
    const b = p.z + 12.6;
    for (const z of [a, b]) {
      for (const q of [-0.7, 0.7]) {
        B.box('dhIron', p.x + q - 0.16, y - 0.6, z - 0.16, p.x + q + 0.16, y + 8.6, z + 0.16, { name: 'gantry leg' });
      }
    }
    B.box('dhIron', p.x - 0.9, y + 6.6, a - 0.3, p.x + 0.9, y + 6.9, b + 0.3, { name: 'gantry' });
    B.box('dhIron', p.x - 0.9, y + 8.7, a - 0.3, p.x + 0.9, y + 9, b + 0.3, { name: 'gantry' });
    B.box('dhNavy', p.x - 0.75, y + 6.9, a, p.x + 0.75, y + 8.7, b, { name: 'gantry board' });
    B.prints.push({ x: p.x + 0.8, y: y + 7.8, z: p.z, w: 22, h: 1.62, face: 'x+', print: 'ring' });
    B.prints.push({ x: p.x - 0.8, y: y + 7.8, z: p.z, w: 22, h: 1.62, face: 'x-', print: 'webfpv' });
    /* five lights, two high, hung under it for the cars behind the line */
    B.box('dhIron', p.x + 0.5, y + 5.5, p.z - 3.2, p.x + 0.86, y + 6.6, p.z + 3.2, { name: 'start lights' });
    for (let k = 0; k < 5; k += 1) {
      B.lamps.push({ x: p.x + 0.9, y: y + 6.05, z: p.z - 2.4 + k * 1.2, n: k });
    }
    take(p.x - 2, a - 1, p.x + 2, b + 1);
    gaps.push({ x: p.x, z: p.z, w: 18, h0: y + 0.4, h1: y + 5.4, along: 'z', name: 'Start lights' });
  }
}

function bridges(B, C, R, gaps, take) {
  /* THE FOOTBRIDGE, before Tobari, with the harbour behind it */
  {
    const p = pointAt(FOOT, 0, {});
    const y = p.y;
    const a = p.z - 15;
    const b = p.z + 14.4;
    for (const z of [a, b]) {
      B.box('dhConcrete', p.x - 2.2, y - 1, z - 1.4, p.x + 2.2, y + 7.2, z + 1.4, { name: 'footbridge tower' });
      B.prism('dhTileBlue', 'z', [[p.x - 2.9, y + 10.4], [p.x, y + 11.9], [p.x + 2.9, y + 10.4]], z - 2, z + 2);
      B.hidden(p.x - 2.6, y + 10.4, z - 2, p.x + 2.6, y + 11.3, z + 2, 'wall', 'footbridge roof');
      for (const q of [-2, 2]) {
        for (const w of [-1.2, 1.2]) {
          B.post('dhRed', p.x + q, z + w, y + 7.2, y + 10.5, 0.11, { name: 'bridge post' });
        }
      }
    }
    B.box('dhRed', p.x - 2, y + 6.5, a, p.x + 2, y + 7.2, b, { name: 'footbridge' });
    B.box('dhRed', p.x - 2.05, y + 8.2, a, p.x - 1.9, y + 8.35, b, { name: 'bridge rail' });
    B.box('dhRed', p.x + 1.9, y + 8.2, a, p.x + 2.05, y + 8.35, b, { name: 'bridge rail' });
    for (let z = a + 2; z < b; z += 2.4) {
      B.box('dhRed', p.x - 2.02, y + 7.2, z - 0.05, p.x - 1.93, y + 8.2, z + 0.05, { solid: false, fine: true });
      B.box('dhRed', p.x + 1.93, y + 7.2, z - 0.05, p.x + 2.02, y + 8.2, z + 0.05, { solid: false, fine: true });
    }
    B.prints.push({ x: p.x + 2.08, y: y + 6.86, z: p.z, w: 20, h: 1.1, face: 'x+', print: 'one' });
    take(p.x - 4, a - 3, p.x + 4, b + 3);
    gaps.push({ x: p.x, z: p.z, w: 18, h0: y + 0.4, h1: y + 6.3, along: 'z', name: 'Red bridge' });
  }
  /* THE TYRE: half of one, over the road on the ridge, as every old circuit
   * has. Drawn in ./index.js off this; solid as an arch of short boxes. */
  {
    const p = pointAt(TYRE, 0, {});
    const r0 = 11.6;
    const r1 = 14.8;
    const wide = 2.6;
    B.tyreArch = {
      x: p.x, y: p.y - 1.2, z: p.z, hx: p.hx, hz: p.hz, r0, r1, wide,
    };
    const N = 26;
    for (let k = 0; k < N; k += 1) {
      const a0 = (Math.PI * k) / N;
      const a1 = (Math.PI * (k + 1)) / N;
      const am = (a0 + a1) / 2;
      const rm = (r0 + r1) / 2;
      const f = (a, r, o) => [p.x - p.hz * r * Math.cos(a) + p.hx * o, p.y - 1.2 + r * Math.sin(a), p.z + p.hx * r * Math.cos(a) + p.hz * o];
      B.cap('dhIron', f(am, rm, -wide + 1.5), f(am, rm, wide - 1.5), 1.55, { draw: false, name: 'tyre bridge', kind: 'wall' });
    }
    take(p.x - 16, p.z - 16, p.x + 16, p.z + 16);
    gaps.push({ x: p.x, z: p.z, w: 13, h0: p.y + 0.4, h1: p.y + 8.2, along: 'z', name: 'Big tyre' });
  }
}

/* ------------------------------------------------------------------ */
/* The gallery                                                         */
/* ------------------------------------------------------------------ */

/*
 * A ROOF OVER THE RIDGE ROAD against falling stones, as mountain roads in
 * Japan have: a wall on the mountain's hand, square columns on the valley's
 * and the low sun coming through between them in bars across the road.
 */
function gallery(B, C, R, gaps, take) {
  const L = GALLERY.b - GALLERY.a;
  const n = 14;
  const a = pointAt(GALLERY.a, 0, {});
  const b = pointAt(GALLERY.b, 0, {});
  const p = {};
  for (let k = 0; k <= n; k += 1) {
    pointAt(GALLERY.a + (L * k) / n, 0, p);
    /* the valley is on the right hand, south */
    const x = p.x;
    const zr = p.z + (C.edge[1][p.i || 0] ? 12.6 : 12.6);
    B.box('dhConcrete', x - 0.55, p.y - 1.5, zr, x + 0.55, p.y + 6.2, zr + 0.9, { name: 'gallery column' });
    B.box('dhConcrete', x - 0.35, p.y + 6.1, p.z - 12.6, x + 0.35, p.y + 6.9, zr + 1.4, { name: 'gallery beam' });
    if (k < n) {
      const q = pointAt(GALLERY.a + (L * (k + 1)) / n, 0, {});
      const y = (p.y + q.y) / 2;
      B.box('dhConcrete', x, y + 6.8, p.z - 14.4, q.x, y + 7.5, zr + 2, { name: 'gallery roof' });
      B.box('dhConcreteDark', x, y - 1.5, p.z - 14.4, q.x, y + 6.8, p.z - 12.6, { name: 'gallery wall' });
      B.box('dhYellow', x + 0.5, y + 1.2, p.z - 12.6, q.x - 0.5, y + 1.5, p.z - 12.54, { solid: false });
      if (k % 2) {
        B.box('dhWindowLit', (x + q.x) / 2 - 1, y + 6.62, p.z - 6, (x + q.x) / 2 + 1, y + 6.8, p.z - 5.7, { solid: false });
        B.box('dhWindowLit', (x + q.x) / 2 - 1, y + 6.62, p.z + 3, (x + q.x) / 2 + 1, y + 6.8, p.z + 3.3, { solid: false });
      }
      /* scree on the roof */
      if (R.chance(0.7)) {
        B.rocks.push({
          x: x + R.range(1, 5), y: y + 7.4, z: p.z - R.range(6, 13), r: R.range(0.5, 1.3), h: R.range(0.4, 1), m: 'dhRockGrey', spin: R.range(0, 6.28), near: false,
        });
      }
    }
  }
  take(Math.min(a.x, b.x) - 4, a.z - 18, Math.max(a.x, b.x) + 4, a.z + 17);
  B.prints.push({ x: a.x - 0.4, y: a.y + 7.15, z: a.z, w: 12, h: 0.9, face: 'x-', print: 'two' });
  gaps.push({ x: a.x - 0.5, z: a.z, w: 22, h0: a.y + 0.4, h1: a.y + 5.9, along: 'z', name: 'Ridge gallery' });
  const m = pointAt(GALLERY.a + (L * 5.5) / n, 0, {});
  gaps.push({ x: m.x, z: m.z + 13, w: 4.4, h0: m.y + 1.2, h1: m.y + 6, along: 'x', name: 'Between the columns' });
}

/* ------------------------------------------------------------------ */
/* The shrine at Torii                                                 */
/* ------------------------------------------------------------------ */

/* A gate: two posts, two lintels, the top one swept up at its ends. */
function torii(B, x, z, y, w, h, along, m = 'dhTorii', name = 'torii') {
  const t = h * 0.045;
  const ax = along === 'x';
  const put = (a, y0, b, y1, d) => (ax ? B.box(m, x + a, y0, z - d, x + b, y1, z + d, { name }) : B.box(m, x - d, y0, z + a, x + d, y1, z + b, { name }));
  for (const s of [-1, 1]) {
    B.cap(m, ax ? [x + (s * w) / 2, y - 1, z] : [x, y - 1, z + (s * w) / 2], ax ? [x + s * w * 0.475, y + h * 0.9, z] : [x, y + h * 0.9, z + s * w * 0.475], t, { name, seg: 14 });
    B.cyl('dhIron', ax ? [x + (s * w) / 2, y - 1, z] : [x, y - 1, z + (s * w) / 2], ax ? [x + (s * w) / 2, y + h * 0.09, z] : [x, y + h * 0.09, z + (s * w) / 2], t * 1.35, 14);
  }
  put(-w * 0.58, y + h * 0.7, w * 0.58, y + h * 0.76, t * 0.62);
  put(-w * 0.045, y + h * 0.76, w * 0.045, y + h * 0.88, t * 0.5);
  put(-w * 0.68, y + h * 0.88, w * 0.68, y + h * 0.945, t * 0.95);
  const top = [[-w * 0.74, y + h * 1.03], [-w * 0.36, y + h * 0.955], [w * 0.36, y + h * 0.955], [w * 0.74, y + h * 1.03], [w * 0.72, y + h * 1.09], [w * 0.34, y + h * 1.015], [-w * 0.34, y + h * 1.015], [-w * 0.72, y + h * 1.09]];
  const at2 = ax ? z : x;
  B.prism('dhIron', ax ? 'z' : 'x', top.map(([a, b]) => [(ax ? x : z) + a, b]), at2 - t * 1.25, at2 + t * 1.25);
  if (ax) {
    B.hidden(x - w * 0.7, y + h * 0.945, z - t, x + w * 0.7, y + h * 1.04, z + t, 'wall', name);
  } else {
    B.hidden(x - t, y + h * 0.945, z - w * 0.7, x + t, y + h * 1.04, z + w * 0.7, 'wall', name);
  }
}

function shrine(B, C, R, G, gaps, person, take) {
  /* a gate over nothing, up on the bank outside the corner, and a line of
   * smaller ones up to the hall */
  const x = -424;
  const z = -262;
  const y = G.floor(x, z);
  torii(B, x + 22, z + 8, G.floor(x + 22, z + 8), 13, 11.5, 'z');
  gaps.push({ x: x + 22, z: z + 8, w: 10, h0: G.floor(x + 22, z + 8) + 0.4, h1: G.floor(x + 22, z + 8) + 7.6, along: 'z', name: 'Shrine gate' });
  for (let k = 0; k < 7; k += 1) {
    const q = x + 15 - k * 3.4;
    const w = z + 6 - k * 1.6;
    torii(B, q, w, G.floor(q, w), 4.4, 4.8, 'z');
  }
  gaps.push({ x: x + 5, z: z + 1.2, w: 3.4, h0: G.floor(x + 5, z + 1) + 0.3, h1: G.floor(x + 5, z + 1) + 3.1, along: 'z', name: 'Row of gates' });
  /* the hall */
  const hx = x - 22;
  const hz = z - 6;
  const hy = Math.max(G.floor(hx, hz), G.floor(hx + 7, hz), G.floor(hx, hz + 6)) + 0.4;
  B.box('dhStone', hx - 8, hy - 8, hz - 7, hx + 8, hy, hz + 7, { name: 'shrine base' });
  B.box('dhPlaster', hx - 5.4, hy, hz - 4.4, hx + 5.4, hy + 4, hz + 4.4, { name: 'shrine' });
  for (const q of [-5.6, -1.9, 1.9, 5.6]) {
    B.post('dhTorii', hx + 5.9, hz + q, hy, hy + 4, 0.2, { name: 'shrine post' });
  }
  B.prism('dhTileGrey', 'z', [[hx - 8.6, hy + 4], [hx - 4, hy + 5.6], [hx, hy + 9.2], [hx + 4, hy + 5.6], [hx + 8.6, hy + 4], [hx + 8.4, hy + 3.7], [hx - 8.4, hy + 3.7]], hz - 7, hz + 7);
  B.hidden(hx - 6, hy + 4, hz - 6.6, hx + 6, hy + 5.8, hz + 6.6, 'wall', 'shrine roof');
  B.hidden(hx - 2.4, hy + 5.8, hz - 6.6, hx + 2.4, hy + 8, hz + 6.6, 'wall', 'shrine roof');
  take(x - 34, z - 16, x + 30, z + 18);
  void y;
}

/* ------------------------------------------------------------------ */
/* The harbour                                                         */
/* ------------------------------------------------------------------ */

function harbour(B, C, R, G, gaps, take) {
  /* THE GREAT GATE, standing in the sea past the end of the straight */
  torii(B, GATE.x, GATE.z, SEA, GATE.w, GATE.h, 'z', 'dhTorii', 'sea gate');
  gaps.push({ x: GATE.x, z: GATE.z, w: 22, h0: SEA + 1, h1: SEA + 18, along: 'z', name: 'Gate in the sea' });

  /* THE QUAY: the harbour wall's face down into the water */
  for (let x = -300; x < 350; x += 10) {
    B.box('dhStoneDark', x, -4, 311.2, x + 10, 6.1, 312.4, { name: 'quay' });
    B.box('dhConcrete', x, 6.1, 310.4, x + 10, 6.35, 312.5, { name: 'quay kerb' });
    if (x % 30 === 0) {
      B.cyl('dhIron', [x + 3, 6.3, 311.4], [x + 3, 6.95, 311.4], 0.24, 10);
    }
  }
  /* THE LIGHTHOUSE, on the point outside the last corner */
  {
    const { x, z } = LIGHT;
    const y = G.floor(x, z);
    const h = 27;
    B.box('dhStone', x - 5, y - 6, z - 5, x + 5, y + 1, z + 5, { name: 'lighthouse base' });
    const bands = 5;
    for (let k = 0; k < bands; k += 1) {
      const a = y + 1 + (h * k) / bands;
      const b = y + 1 + (h * (k + 1)) / bands;
      B.cyl(k % 2 ? 'dhRed' : 'dhWhite', [x, a, z], [x, b, z], 3.1 - k * 0.27, 24, 3.1 - (k + 1) * 0.27);
    }
    B.cap('dhWhite', [x, y, z], [x, y + h - 1, z], 2.3, { draw: false, name: 'lighthouse', kind: 'wall' });
    B.cyl('dhIron', [x, y + 1 + h, z], [x, y + 1.5 + h, z], 3, 24);
    B.cyl('dhWindowLit', [x, y + 1.5 + h, z], [x, y + 4.2 + h, z], 1.35, 14);
    B.cone('dhRed', x, y + 4.2 + h, z, 2.1, 1.8, 20);
    B.cap('dhIron', [x, y + h + 1, z], [x, y + h + 4.4, z], 1.7, { draw: false, name: 'lighthouse', kind: 'wall' });
    take(x - 7, z - 7, x + 7, z + 7);
  }
  /* boats at the quay, and a breakwater with its light */
  for (const [x, w, m] of [[-250, 15, 'dhWhite'], [-214, 11, 'dhTeal'], [238, 14, 'dhWhite'], [270, 10, 'dhOrange'], [298, 13, 'dhNavy']]) {
    boat(B, x, 320 + R.range(0, 4), w, m);
  }
  for (let k = 0; k < 22; k += 1) {
    const x = -90 + k * 13.5;
    B.box('dhStoneDark', x, -4, 402 + Math.abs(k - 10) * -0.6, x + 13.7, 2.4, 410 + Math.abs(k - 10) * -0.6, { name: 'breakwater' });
  }
  B.cyl('dhWhite', [-86, 2.4, 400], [-86, 9.4, 400], 1, 14, 0.7);
  B.cyl('dhRed', [-86, 9.4, 400], [-86, 11.4, 400], 0.8, 12);
  B.cap('dhWhite', [-86, 2, 400], [-86, 10.6, 400], 0.75, { draw: false, name: 'breakwater light', kind: 'wall' });
}

function boat(B, x, z, w, m) {
  const d = w * 0.3;
  const pts = [[x - w / 2, z - d / 2], [x + w * 0.28, z - d / 2], [x + w / 2, z], [x + w * 0.28, z + d / 2], [x - w / 2, z + d / 2]];
  B.poly('dhTimber', m, pts, -0.8, 1.3);
  B.hidden(x - w / 2, -1, z - d / 2, x + w * 0.36, 1.3, z + d / 2, 'wall', 'boat');
  B.box('dhWhite', x - w * 0.28, 1.3, z - d * 0.32, x + w * 0.06, 3.5, z + d * 0.32, { name: 'boat cabin' });
  B.box('dhWindow', x - w * 0.24, 2.3, z - d * 0.33, x + w * 0.065, 3.1, z + d * 0.33, { solid: false });
  B.post('dhMetal', x - w * 0.1, z, 3.5, 3.5 + w * 0.38, 0.05, { name: 'boat mast' });
}

/* ------------------------------------------------------------------ */
/* The banks, and who sits on them                                     */
/* ------------------------------------------------------------------ */

function banks(B, C, R, G, person, take, free) {
  /* knots of people behind the wall on the outside of the corners worth
   * watching, and a tent or two behind them */
  const spots = [
    [752, -1, 60, 5], [992, -1, 40, 4], [1222, -1, 66, 5], [1712, -1, 60, 4], [1838, 1, 66, 5], [2112, -1, 60, 5], [2204, -1, 40, 3], [2464, -1, 50, 4], [40, -1, 56, 4], [1540, -1, 60, 3],
  ];
  const p = {};
  for (const [s0, side, len, rows] of spots) {
    for (let r = 0; r < rows; r += 1) {
      for (let q = -len / 2; q < len / 2; q += 0.95) {
        if (R.chance(0.3)) {
          continue;
        }
        const s = s0 + q + R.range(-0.2, 0.2);
        const i = Math.floor((((s % C.length) + C.length) % C.length) / C.step) % C.n;
        const d = side * (C.edge[side < 0 ? 0 : 1][i] + 3 + r * 1.35 + R.range(-0.2, 0.2));
        pointAt(s, d, p);
        const y = G.floor(p.x, p.z);
        if (!free(p.x, p.z, 0.5) || p.z > quayZ(p.x) - 2) {
          continue;
        }
        person(p.x, y, p.z, R.chance(0.35));
      }
    }
    /* flags stuck in the bank */
    for (let q = -len / 2; q <= len / 2; q += len / 4) {
      const i = Math.floor((((s0 + q) % C.length + C.length) % C.length) / C.step) % C.n;
      pointAt(s0 + q, side * (C.edge[side < 0 ? 0 : 1][i] + 2.3), p);
      if (free(p.x, p.z, 1)) {
        flag(B, p.x, G.floor(p.x, p.z), p.z, 5.4, TEAMS[Math.floor(R.next() * TEAMS.length)]);
      }
    }
  }
  /* the marshals' posts: an orange hut at each corner, a panel of light */
  for (const c of C.corners) {
    const side = c.dir > 0 ? 0 : 1;
    const i = Math.floor(((c.s0 - 24 + C.length) % C.length) / C.step) % C.n;
    const d = (side ? 1 : -1) * (C.edge[side][i] + 2.6);
    pointAt(i * C.step, d, p);
    if (!free(p.x, p.z, 2)) {
      continue;
    }
    const y = G.floor(p.x, p.z);
    B.box('dhOrange', p.x - 0.9, y - 0.5, p.z - 0.9, p.x + 0.9, y + 2.3, p.z + 0.9, { name: 'marshal post' });
    B.box('dhWhite', p.x - 1.1, y + 2.3, p.z - 1.1, p.x + 1.1, y + 2.5, p.z + 1.1, { name: 'marshal post' });
    take(p.x - 1.4, p.z - 1.4, p.x + 1.4, p.z + 1.4);
  }
  /* the braking boards, 200 150 100, before the three big stops */
  for (const c of C.corners.filter((k) => [1, 5, 8, 10, 12].includes(k.no))) {
    const side = c.dir > 0 ? 0 : 1;
    [200, 150, 100].forEach((m, k) => {
      const s = c.s0 - m + 18;
      const i = Math.floor((((s % C.length) + C.length) % C.length) / C.step) % C.n;
      const d = (side ? 1 : -1) * (C.edge[side][i] + 1.1);
      pointAt(s, d, p);
      B.prints.push({ x: p.x, y: p.y + 1.75, z: p.z, w: 0.9, h: 1.3, print: `b${m}`, hx: -p.hx, hz: -p.hz, post: true });
      B.post('dhMetal', p.x + p.hx * 0.07, p.z + p.hz * 0.07, p.y - 0.4, p.y + 2.3, 0.05, { name: 'brake board' });
      void k;
    });
  }
}

/* ------------------------------------------------------------------ */
/* What grows                                                          */
/* ------------------------------------------------------------------ */

function pine(B, R, x, z, y, h, near) {
  const Rr = h * R.range(0.2, 0.27);
  const rho = Rr * 0.42;
  B.post('dhBark', x, z, y - 0.4, y + 1.9, 0.22, { kind: 'tree', name: 'pine trunk' });
  B.cap('dhPine', [x, y + 1.3 + rho, z], [x, y + h * 0.66, z], rho, { kind: 'canopy', name: 'pine', draw: false });
  /* the coast's pine by the road and the sea, the cedar up the mountain,
   * and a green head here and there in both */
  const high = y > 24 || z < -300;
  const kind = R.chance(high ? 0.14 : 0.2) ? 'round' : (R.chance(high ? 0.8 : 0.22) ? 'sugi' : 'matsu');
  B.trees.push({
    kind, x, y, z, h: kind === 'sugi' ? h * 1.18 : h * 0.86, near, seed: B.trees.length * 97 + 13,
  });
}
function blossom(B, R, x, z, y, h, m) {
  const r = h * R.range(0.3, 0.37);
  B.post('dhBark', x, z, y - 0.3, y + h * 0.6, 0.2, { kind: 'tree', name: 'trunk' });
  B.cap(m, [x, y + h * 0.52, z], [x, y + h * 0.62, z], r * 0.8, { kind: 'canopy', name: 'crown', draw: false });
  B.trees.push({
    kind: 'sakura', x, y, z, h, near: true, seed: B.trees.length * 97 + 13,
  });
}

function forest(B, C, R, G, free) {
  const put = [];
  const roomy = (x, z, r) => put.every(([a, b]) => (a - x) * (a - x) + (b - z) * (b - z) > r * r);
  /* the blossom: along the inside of the straight's far end, round the
   * shrine and over the last corner */
  const rows = [];
  for (let k = 0; k < 11; k += 1) {
    rows.push([-384 + R.range(-3, 3) + (k % 3) * 9, -300 + k * 7 + R.range(-2, 2)]);
  }
  for (let k = 0; k < 9; k += 1) {
    rows.push([-268 + k * 9.5 + R.range(-2, 2), 112 + R.range(-6, 6)]);
  }
  for (let k = 0; k < 10; k += 1) {
    rows.push([356 + (k % 4) * 9 + R.range(-3, 3), 128 + Math.floor(k / 4) * 11 + R.range(-3, 3)]);
  }
  for (const [x, z] of rows) {
    if (beyond(x, z) > 4 && free(x, z, 3) && roomy(x, z, 5)) {
      put.push([x, z]);
      blossom(B, R, x, z, G.floor(x, z), R.range(6.5, 9.5), 'dhSakura');
    }
  }
  /* the pines: thick on the mountain's foot, thinner by the road, none on
   * the flats by the harbour */
  let tries = 0;
  let n = 0;
  while (n < 760 && tries < 16000) {
    tries += 1;
    const x = R.range(-610, 610);
    const z = R.range(-430, 190);
    const past = beyond(x, z);
    if (past < 5) {
      continue;
    }
    const y = G.floor(x, z);
    const wild = z < -262 || x < -430 || x > 452;
    const far = Math.max(-z - 262, -x - 430, x - 452);
    if (far > 120 && R.chance(0.6)) {
      continue;
    }
    if (!wild && !(past < 24 && R.chance(0.5)) && R.chance(0.62)) {
      continue;
    }
    if (!free(x, z, 3.5) || !roomy(x, z, wild ? 6.2 : 7.4) || (x > -280 && x < 340 && z > 120)) {
      continue;
    }
    put.push([x, z]);
    n += 1;
    pine(B, R, x, z, y, R.range(9, 17) * (far > 60 ? 1.15 : 1), past < 30);
  }
  /* rocks, on the banks and in the sea off the point */
  for (let k = 0; k < 150; k += 1) {
    const x = R.range(-560, 560);
    const z = R.range(-400, 120);
    if (beyond(x, z) < 4 || !free(x, z, 3) || !roomy(x, z, 2.5) || (x > -290 && x < 350 && z > 100)) {
      continue;
    }
    const r = R.range(0.7, 2.6);
    rock(B, R, x, z, G.floor(x, z), r, r * R.range(0.6, 1.1), R.chance(0.6) ? 'dhRockGrey' : 'dhRock');
  }
  for (let k = 0; k < 26; k += 1) {
    const e = R.chance(0.5);
    const x = e ? R.range(380, 560) : R.range(-600, -330);
    const z = quayZ(x) + R.range(4, 34);
    if (Math.abs(x - GATE.x) < 8 && Math.abs(z - GATE.z) < 22) {
      continue;
    }
    const r = R.range(1.6, 5);
    rock(B, R, x, z, SEA - 1, r, r * R.range(0.7, 1.3), 'dhRockGrey');
  }
}

function rock(B, R, x, z, y, r, h, m) {
  B.rocks.push({ x, y, z, r, h, m, spin: R.range(0, 6.283) });
  const q = r * 0.6;
  B.hidden(x - q, y - 0.6, z - q, x + q, y + h * 0.8, z + q, 'wall', 'rock');
}
