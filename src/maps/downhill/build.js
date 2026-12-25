/*
 * build.js: what a downhill course is built of, for both courses: the
 * faces a quad can fly into, the camera tower the pilot starts on, the
 * start hut, the finish arch, the tape down both sides of the line, and
 * then the place round it, the town (./town.js) or the mountain
 * (./mountain.js). Written into the North Pole's builder
 * (../northpole/frame.js Pole), whose parts are drawn and solid from the
 * same six numbers and whose shapes are drawn by the Squadding Quads maps'
 * drawIsle (../sqbando/draw.js).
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
import { courseOf, pointAt, legAt } from './course.js';
import {
  groundOf, hash2, noise, outOf, LEDGE_DEEP, ledgeTop,
} from './ground.js';
import { buildTown } from './town.js';
import { buildMountain } from './mountain.js';
import { planBarriers } from './barriers.js';

/* Along a leg's axis: the unit plan step, and the across axis. */
export function axisOf(axis) {
  switch (axis) {
    case 'x+': return { ax: 1, az: 0 };
    case 'x-': return { ax: -1, az: 0 };
    case 'z+': return { ax: 0, az: 1 };
    default: return { ax: 0, az: -1 };
  }
}

/*
 * A box square to a leg's axis: from s0 to s1 along it, from -w to +w
 * across it, y0 to y1 up. Returns the corner coordinates.
 */
export function legBox(course, leg, s0, s1, w0, w1) {
  const { ax, az } = axisOf(leg.axis);
  const p0 = pointAt(course, s0, {});
  const p1 = pointAt(course, s1, {});
  /* left of the line is (hz, -hx) */
  const lx = az;
  const lz = -ax;
  const xs = [p0.x + lx * w0, p0.x + lx * w1, p1.x + lx * w0, p1.x + lx * w1];
  const zs = [p0.z + lz * w0, p0.z + lz * w1, p1.z + lz * w0, p1.z + lz * w1];
  return {
    x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs),
  };
}

/* The lowest of the course's surface over [s0, s1]. */
export function lowestSurf(course, s0, s1) {
  let m = Infinity;
  for (let s = s0; s <= s1 + 1e-9; s += 0.05) {
    const v = course.surf(s);
    if (v < m) {
      m = v;
    }
  }
  return m;
}


/*
 * HOW FAR A POINT IS FROM THE COURSE: the distance to the nearest metre of
 * the line less that leg's half width, so 0 is the course's edge and a
 * negative number is on it. Plain arithmetic: it only places dressing.
 */
export function clearOf(course) {
  const P = course.points;
  const n = P.length;
  const xs = new Float64Array(n);
  const zs = new Float64Array(n);
  const hs = new Float64Array(n);
  for (let k = 0; k < n; k += 1) {
    xs[k] = P[k].x;
    zs[k] = P[k].z;
    hs[k] = course.legs[P[k].leg].half;
  }
  return (x, z) => {
    let best = Infinity;
    for (let k = 0; k < n; k += 1) {
      const dx = x - xs[k];
      const dz = z - zs[k];
      const d2 = dx * dx + dz * dz;
      if (d2 < (best + hs[k] + 1) * (best + hs[k] + 1)) {
        const d = Math.sqrt(d2) - hs[k];
        if (d < best) {
          best = d;
        }
      }
    }
    return best;
  };
}

/* Does a rectangle stay `gap` clear of the course? Tested on a lattice a
 * metre and a half apart over it, edges included. */
export function rectClear(clear, x0, z0, x1, z1, gap) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 1.5));
  const nz = Math.max(1, Math.ceil((z1 - z0) / 1.5));
  for (let i = 0; i <= nx; i += 1) {
    for (let j = 0; j <= nz; j += 1) {
      if (clear(x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz) < gap) {
        return false;
      }
    }
  }
  return true;
}

/* The ground's lowest and highest over a rectangle. */
export function spanOf(ground, x0, z0, x1, z1) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i <= 2; i += 1) {
    for (let j = 0; j <= 2; j += 1) {
      const h = ground.floor(x0 + ((x1 - x0) * i) / 2, z0 + ((z1 - z0) * j) / 2);
      lo = h < lo ? h : lo;
      hi = h > hi ? h : hi;
    }
  }
  return { lo, hi };
}

/* A list of claimed rectangles, so two things are never built in one
 * place. */
export function claims() {
  const list = [];
  return {
    list,
    take(x0, z0, x1, z1) {
      list.push({ x0, z0, x1, z1 });
    },
    free(x0, z0, x1, z1, pad = 0) {
      for (const r of list) {
        if (x1 + pad > r.x0 && x0 - pad < r.x1 && z1 + pad > r.z0 && z0 - pad < r.z1) {
          return false;
        }
      }
      return true;
    },
  };
}

/*
 * THE CROWD AND THE FURNITURE BOTH COURSES SHARE. A person is a place to
 * stand (B.people), drawn near the camera by ./crowd.js and gone on Low;
 * they stand behind a barrier that is solid, and a hidden box over each row
 * makes the crowd solid to its height, so what a quad sees there is what it
 * hits. A pine and a rock are lists too, drawn round by ./nature.js.
 */
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

export function person(B, R, x, y, z, cheer) {
  B.people.push({ x, y, z, cheer: Boolean(cheer) });
}

/* Whether somebody can stand here: no edge of a bank or a wall within a
 * boot's length either way, or their feet are over nothing. */
function level(ground, x, z, y) {
  for (let k = 0; k < 8; k += 1) {
    const [i, j] = ROUND[k];
    if (Math.abs(ground.floor(x + i * 0.42, z + j * 0.42) - y) > 0.42) {
      return false;
    }
  }
  return true;
}

/* A row of people from a to b ([x, z]) on the ground, `rows` deep towards
 * `back` (a unit [x, z]), behind a barrier on the front edge. */
export function crowd(B, R, ground, a, b, rows, back, opts = {}) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const L = Math.sqrt(dx * dx + dz * dz);
  const n = Math.max(1, Math.floor(L / 0.75));
  let top = -Infinity;
  let low = Infinity;
  B.dress(() => {
    for (let r = 0; r < rows; r += 1) {
      for (let i = 0; i < n; i += 1) {
        if (R.chance(0.12)) {
          continue;
        }
        const t = (i + 0.5 + R.range(-0.25, 0.25)) / n;
        const off = 0.7 + r * 0.8 + R.range(-0.1, 0.1);
        const x = a[0] + dx * t + back[0] * off;
        const z = a[1] + dz * t + back[1] * off;
        const g = ground.floor(x, z);
        if (!level(ground, x, z, g)) {
          continue;
        }
        const y = g + r * (opts.tier || 0);
        top = Math.max(top, y + 1.7);
        low = Math.min(low, y);
        person(B, R, x, y, z, R.chance(0.35));
      }
    }
  });
  /* the barrier, solid, on posts */
  const ya = ground.floor(a[0], a[1]);
  const yb = ground.floor(b[0], b[1]);
  const m = opts.barrier || 'dhMetal';
  B.cyl(m, [a[0], ya + 1.0, a[1]], [b[0], yb + 1.0, b[1]], 0.04, 5);
  B.cyl(m, [a[0], ya + 0.5, a[1]], [b[0], yb + 0.5, b[1]], 0.03, 4);
  for (let i = 0; i <= n; i += 3) {
    const t = i / n;
    const x = a[0] + dx * t;
    const z = a[1] + dz * t;
    B.post(m, x, z, ground.floor(x, z) - 0.2, ground.floor(x, z) + 1.0, 0.04);
  }
  const deep = 0.7 + rows * 0.8;
  const xs = [a[0] + back[0] * 0.4, b[0] + back[0] * 0.4, a[0] + back[0] * deep, b[0] + back[0] * deep];
  const zs = [a[1] + back[1] * 0.4, b[1] + back[1] * 0.4, a[1] + back[1] * deep, b[1] + back[1] * deep];
  if (top > -Infinity) {
    B.hidden(Math.min(...xs), low - 0.5, Math.min(...zs), Math.max(...xs), top, Math.max(...zs), 'wall', 'crowd');
  }
}

/* A market or team tent: four poles, a pitched canopy, a valance. */
export function tent(B, x, z, y, w, d, m, opts = {}) {
  const h = opts.h || 2.4;
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const z0 = z - d / 2;
  const z1 = z + d / 2;
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
    B.post('dhMetal', px, pz, y - 0.3, y + h, 0.04);
  }
  B.prism(m, 'x', [[z0 - 0.15, y + h], [z, y + h + 0.9], [z1 + 0.15, y + h], [z1 + 0.15, y + h - 0.06], [z, y + h + 0.84], [z0 - 0.15, y + h - 0.06]], x0 - 0.15, x1 + 0.15);
  B.box(m, x0 - 0.15, y + h - 0.35, z0 - 0.15, x1 + 0.15, y + h, z0 - 0.1, { solid: false });
  B.box(m, x0 - 0.15, y + h - 0.35, z1 + 0.1, x1 + 0.15, y + h, z1 + 0.15, { solid: false });
  B.hidden(x0 - 0.15, y + h - 0.35, z0 - 0.15, x1 + 0.15, y + h + 0.6, z1 + 0.15, 'wall', 'tent');
  if (opts.table) {
    /* a stall under it, a cloth to the ground and the catch laid out */
    const side = opts.table === 'z1' ? z1 - 1.0 : z0 + 0.3;
    B.box(m === 'dhTentRed' ? 'dhWhite' : 'dhNavy', x0 + 0.3, y - 0.3, side, x1 - 0.3, y + 0.82, side + 0.7, { name: 'stall' });
    B.box('dhTimber', x0 + 0.22, y + 0.82, side - 0.08, x1 - 0.22, y + 0.88, side + 0.78, { solid: false });
    B.dress(() => {
      for (let k = 0; k < 3; k += 1) {
        const c = x0 + 0.55 + k * ((x1 - x0 - 1.7) / 2 || 0.6);
        B.box('dhTimberDark', c, y + 0.88, side + 0.1, c + 0.62, y + 0.98, side + 0.6, { solid: false });
        for (let q = 0; q < 6; q += 1) {
          B.ball(['dhMetal', 'dhOrange', 'dhLime'][k], c + 0.12 + (q % 3) * 0.19, y + 1.0, side + 0.23 + Math.floor(q / 3) * 0.22, 0.09, 0.8);
        }
      }
    });
  }
}

/* A pine: a trunk you hit, a canopy you hit, and all that is drawn of it by
 * ./real/forest.js, from B.trees. Its canopy's capsule stands on the lowest tier, as the North
 * Pole's firs' (../northpole/plan.js fir). One in eight has turned: larches go gold
 * while the pines stay green, in drifts and not one here and one there. */
export function pine(B, R, x, z, y, h, maxR = Infinity) {
  const Rr = Math.min(h * R.range(0.22, 0.28), maxR);
  const rho = Rr * 0.42;
  const base = 1.3;
  B.post('dhBark', x, z, y - 0.4, y + base + 0.6, 0.2, { kind: 'tree', name: 'pine trunk', draw: false });
  B.cap('dhPine', [x, y + base + rho, z], [x, y + h * 0.66, z], rho, { kind: 'canopy', name: 'pine', draw: false });
  const pale = R.chance(0.45);
  const seed = hash2(Math.round(x * 7), Math.round(z * 7), 19);
  const gold = noise(x, z, 26, 41) * 0.7 + seed * 0.3 > 0.68;
  B.trees.push({
    kind: gold ? 'goldpine' : (pale ? 'palepine' : 'pine'), x, y, z, h, r: Rr, spin: seed * 6.28318,
  });
}

/* A blossom tree: a trunk, and a round crown you hit. */
export function blossom(B, R, x, z, y, h) {
  const r = h * R.range(0.3, 0.36);
  B.post('dhBark', x, z, y - 0.3, y + h * 0.55, 0.18, { kind: 'tree', name: 'trunk', draw: false });
  B.trees.push({
    kind: 'blossom', x, y, z, h, r: r * 1.12, spin: hash2(Math.round(x * 7), Math.round(z * 7), 19) * 6.28318,
  });
  B.cap('dhSakura', [x, y + h - r * 1.2, z], [x, y + h - r * 0.7, z], r * 0.75, { kind: 'canopy', name: 'crown', draw: false });
}

/* A rock: a boulder drawn by ./nature.js, solid to a box inside it. */
export function rock(B, R, x, z, y, r, h, m = 'dhRock') {
  B.rocks.push({ x, y, z, r, h, m, spin: R.range(0, 6.283) });
  const q = r * 0.6;
  B.hidden(x - q, y - 0.6, z - q, x + q, y + h * 0.8, z + q, 'wall', 'rock');
}

/*
 * THE PEOPLE DOWN THE COURSE, behind the barriers and the tape: in knots
 * along the straights, shoulder to shoulder on the outside of a corner, by
 * the stairs and the jumps, two deep where there is room. Each is a capsule
 * a quad hits. They are put down last, where nothing else stands.
 */
function lineWatchers(B, R, course, ground, K) {
  const taken = B.people.slice();
  const free = (x, z) => {
    if (!K.claimed.free(x, z, x, z, 0.3)) {
      return false;
    }
    for (const p of taken) {
      if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < 0.3) {
        return false;
      }
    }
    for (const t of B.trees) {
      if ((t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < 1.2) {
        return false;
      }
    }
    for (const k of B.rocks) {
      if ((k.x - x) * (k.x - x) + (k.z - z) * (k.z - z) < (k.r + 0.4) * (k.r + 0.4)) {
        return false;
      }
    }
    return true;
  };
  const near = (s, f) => f !== undefined && Math.abs(s - f) < 9;
  for (let s = 7; s < course.length - 2; s += 0.72) {
    const leg = legAt(course, s);
    if (leg.alley || leg.arcade || leg.hall || leg.slab) {
      continue;
    }
    const hole = course.flights.some((fl) => fl.kind === 'gap' && s > fl.a - 0.6 && s < fl.b + 0.6);
    if (hole) {
      continue;
    }
    const knot = Math.sin(s * 0.43) + Math.sin(s * 0.17 + 2);
    const hot = course.flights.some((fl) => near(s, fl.a) || near(s, fl.b));
    for (const side of [-1, 1]) {
      const outer = leg.turn && Math.sign(leg.turn) === side;
      const inner = leg.turn && !outer;
      let chance = knot * side > 0.35 ? 0.62 : 0.1;
      chance = hot ? Math.max(chance, 0.72) : chance;
      chance = outer ? 0.88 : (inner ? 0.12 : chance);
      const p = pointAt(course, s, {});
      for (let row = 0; row < 3; row += 1) {
        if (!R.chance(chance * (row === 0 ? 1 : (row === 1 ? 0.6 : 0.28)))) {
          continue;
        }
        const d = side * (leg.half + 0.95 + row * 0.68 + R.range(-0.08, 0.1));
        const u = R.range(-0.16, 0.16);
        const x = p.x + p.hz * d + p.hx * u;
        const z = p.z - p.hx * d + p.hz * u;
        if (K.clear(x, z) < 0.72 || !free(x, z)) {
          continue;
        }
        const y = ground.floor(x, z);
        /* nobody stands on a bank they would slide off, or far under or
         * over the line they are watching */
        if (!level(ground, x, z, y) || Math.abs(y - course.surf(s)) > 1.8) {
          continue;
        }
        person(B, R, x, y, z, R.chance(0.45));
        taken.push({ x, z });
        B.cap('dhNavy', [x, y + 0.24, z], [x, y + 1.5, z], 0.22, { kind: 'wall', name: 'spectator', draw: false });
      }
    }
  }
}

const LOOK = {
  dhsteps: {
    face: 'dhStone', tower: 'dhCedar', towerTop: 'dhCedarDark', tape: 'dhTape', tapeRed: 'dhTapeRed', post: 'dhMetal', banner: 'dhBanner', arch: 'dhRed', band: 'dhWhite',
  },
  dhridge: {
    face: 'dhTimberDark', tower: 'dhTimber', towerTop: 'dhTimberDark', tape: 'dhTape', tapeRed: 'dhTapeRed', post: 'dhTimberDark', banner: 'dhBanner', arch: 'dhNavy', band: 'dhYellow',
  },
};

/*
 * Build course `id`. Returns { parts, I, spawn, gaps, look, course,
 * ground, towers } where I is the Pole builder (its shapes for drawIsle)
 * and spawn the pads' { x, y, z, deg }.
 */
export function buildCourse(id, options = {}) {
  const course = courseOf(id);
  const ground = groundOf(id);
  const look = LOOK[id];
  const B = new Pole();
  B.people = [];
  B.trees = [];
  B.rocks = [];
  B.panes = [];
  B.prints = [];
  B.homes = [];
  B.sides = [];
  B.bunting = [];
  const R = rng(id === 'dhsteps' ? 41 : 73);

  /* THE FACES. Every sheer face of the course is a box under its top, so a
   * quad that flies into the face of a lip or a drop hits it. A lip's box
   * stands under the end of its ramp, a landing's under the start of the
   * landing, a drop's under the edge it falls from. */
  for (const f of course.faces) {
    const leg = course.legs[f.leg];
    const half = leg.half + 0.25;
    const back = f.face > 0;
    const s0 = back ? f.s - 0.6 : f.s;
    const s1 = back ? f.s : f.s + 0.6;
    const top = lowestSurf(course, s0 + 0.01, s1 - 0.01) - 0.03;
    const b = legBox(course, leg, s0, s1, -half, half);
    B.box(look.face, b.x0, f.bottom - 1, b.z0, b.x1, top, b.z1, { name: `${f.kind} face` });
    if (f.kind !== 'landing' || top - f.bottom < 2.2) {
      continue;
    }
    /* A LANDING'S END is the biggest flat thing a rider ever looks at, for
     * the whole of the gap: a banner across it, and on the mountain the
     * uprights and the beam that hold the boards. */
    const p = pointAt(course, s0, {});
    const wide = Math.min(half * 2 - 0.7, 4);
    const y = top - 0.3 - wide / 8;
    const word = B.prints.length % 2 ? 'brakes' : 'send';
    B.prints.push({ c: [p.x, p.z], face: [-p.hx, -p.hz], print: word, y, w: wide, h: wide / 4, d: 0.09 });
    const strip = (m, a, c, y0, y1, d) => {
      const q = legBox(course, leg, s0 - d, s0 + 0.05, a, c);
      B.box(m, q.x0, y0, q.z0, q.x1, y1, q.z1, { solid: false });
    };
    strip(look.banner, -wide / 2 - 0.05, wide / 2 + 0.05, y - wide / 8 - 0.05, y + wide / 8 + 0.05, 0.07);
    if (id === 'dhridge') {
      for (const u of [-half + 0.14, -half / 3, half / 3, half - 0.14]) {
        strip('dhTimber', u - 0.13, u + 0.13, f.bottom - 0.4, top - 0.02, 0.055);
      }
      strip('dhTimber', -half, half, f.bottom + (y - wide / 8 - f.bottom) * 0.45, f.bottom + (y - wide / 8 - f.bottom) * 0.45 + 0.26, 0.06);
      strip('dhTimber', -half, half, top - 0.2, top, 0.12);
    }
  }

  /* THE CAMERA TOWER, where the pilot starts: a scaffold on the left of
   * the first leg, its deck a little over the start gate, facing down the
   * course. */
  const p0 = pointAt(course, 6, {});
  const lx = p0.hz;
  const lz = -p0.hx;
  const tw = { x: p0.x + lx * 9, z: p0.z + lz * 9 };
  const floorAt = ground.floor(tw.x, tw.z);
  const deckY = Math.max(floorAt, course.start.h) + 3.2;
  B.box(look.towerTop, tw.x - 2.2, deckY - 0.3, tw.z - 2.2, tw.x + 2.2, deckY, tw.z + 2.2, { name: 'camera deck' });
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
    B.post(look.tower, tw.x + dx, tw.z + dz, floorAt - 2, deckY - 0.3, 0.12);
  }
  /* the rail round the deck, drawn only, and the ladder's stiles */
  B.dress(() => {
    for (const [ax, az, bx, bz] of [[-2.2, -2.2, 2.2, -2.2], [2.2, -2.2, 2.2, 2.2], [2.2, 2.2, -2.2, 2.2], [-2.2, 2.2, -2.2, -2.2]]) {
      B.cyl(look.tower, [tw.x + ax, deckY + 1, tw.z + az], [tw.x + bx, deckY + 1, tw.z + bz], 0.05, 5);
    }
  });
  const spawn = {
    x: tw.x, y: deckY, z: tw.z, deg: (Math.atan2(-p0.hz, p0.hx) * 180) / Math.PI,
  };

  /* THE START HUT: a roofed gate over the first metres of the line. */
  {
    const leg = course.legs[0];
    const half = leg.half + 0.4;
    const s0 = 0.2;
    const s1 = 4.2;
    const b = legBox(course, leg, s0 - 3, s1, -half, half);
    const y = course.start.h;
    B.box(look.tower, b.x0, y + 3.0, b.z0, b.x1, y + 3.3, b.z1, { name: 'start hut roof' });
    for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) {
      B.post(look.tower, x, z, y - 2, y + 3.0, 0.14);
    }
    /* its board, printed, read from up the hill and down it. The line has
     * no point above its first, so the hut's back is at 0, and the board's
     * is there with it: it hung 2.8 m behind once, read backwards from
     * under the roof. */
    const pf = pointAt(course, s1, {});
    const pb = pointAt(course, 0, {});
    const wide = Math.min(half * 2 - 0.4, 4);
    B.prints.push({ c: [pf.x, pf.z], face: [pf.hx, pf.hz], print: 'word', y: y + 3.32 + wide / 8, w: wide, h: wide / 4, d: 0.02 });
    B.prints.push({ c: [pb.x, pb.z], face: [-pf.hx, -pf.hz], print: 'word', y: y + 3.32 + wide / 8, w: wide, h: wide / 4, d: 0.02 });
    const hb = legBox(course, leg, s0 - 2.98, s1 - 0.02, -wide / 2, wide / 2);
    B.box(look.banner, hb.x0, y + 3.3, hb.z0, hb.x1, y + 3.3 + wide / 4 + 0.05, hb.z1, { name: 'start board' });
  }

  /* THE FINISH ARCH, square across the finish leg at the line. */
  {
    const leg = legAt(course, course.finishS);
    const half = leg.half + 0.6;
    const y = course.surf(course.finishS);
    const pa = pointAt(course, course.finishS, {});
    const lxa = pa.hz;
    const lza = -pa.hx;
    const left = [pa.x + lxa * half, pa.z + lza * half];
    const right = [pa.x - lxa * half, pa.z - lza * half];
    B.cap(look.arch, [left[0], y - 0.5, left[1]], [left[0], y + 4.6, left[1]], 0.3);
    B.cap(look.arch, [right[0], y - 0.5, right[1]], [right[0], y + 4.6, right[1]], 0.3);
    B.cap(look.arch, [left[0], y + 4.6, left[1]], [right[0], y + 4.6, right[1]], 0.4);
    /* its bands, as a blown up arch is sewn, and what holds its feet */
    for (const e of [left, right]) {
      for (const h of [0.9, 2.1, 3.3]) {
        B.cyl(look.band, [e[0], y + h, e[1]], [e[0], y + h + 0.36, e[1]], 0.315, 14);
      }
      B.cyl('dhIron', [e[0], y - 0.4, e[1]], [e[0], y + 0.22, e[1]], 0.44, 14);
    }
    for (const u of [0.12, 0.3, 0.7, 0.88]) {
      const px = left[0] + (right[0] - left[0]) * u;
      const pz = left[1] + (right[1] - left[1]) * u;
      B.cyl(look.band, [px - lxa * 0.2, y + 4.6, pz - lza * 0.2], [px + lxa * 0.2, y + 4.6, pz + lza * 0.2], 0.415, 14);
    }
    /* the board under the beam, printed on both sides, and a clock */
    const n = Math.max(1, Math.floor((half * 2 - 1) / 4));
    for (const dir of [1, -1]) {
      for (let k = 0; k < n; k += 1) {
        const u = (k - (n - 1) / 2) * 4;
        B.prints.push({
          c: [pa.x + lxa * u, pa.z + lza * u], face: [pa.hx * dir, pa.hz * dir], print: n > 1 && k !== (n - 1) / 2 && n % 2 ? 'word2' : 'finish', y: y + 3.95, w: 4, h: 1, d: 0.09,
        });
      }
    }
    {
      const e = [pa.x + lxa * n * 2, pa.z + lza * n * 2];
      const g = [pa.x - lxa * n * 2, pa.z - lza * n * 2];
      const t = 0.08;
      B.box(look.banner, Math.min(e[0], g[0]) - Math.abs(pa.hx) * t, y + 3.44, Math.min(e[1], g[1]) - Math.abs(pa.hz) * t, Math.max(e[0], g[0]) + Math.abs(pa.hx) * t, y + 4.46, Math.max(e[1], g[1]) + Math.abs(pa.hz) * t, { name: 'finish board' });
    }
    /* the line itself, a chequer painted across the road */
    const tiles = Math.floor(leg.half - 0.1);
    for (let k = 0; k < tiles; k += 1) {
      const u = (k - (tiles - 1) / 2) * 2;
      B.prints.push({
        c: [pa.x + lxa * u, pa.z + lza * u], face: [-pa.hx, -pa.hz], print: 'line', y: y + 0.02, w: 2, h: 0.75, d: 0, flat: true,
      });
    }
  }

  /* THE BARRIERS down both sides, solid, printed (./barriers.js), and
   * where there is none of them on the mountain, a tape on stakes. The tape
   * is drawn only: it is tape. */
  const barriers = planBarriers(B, course);
  B.barriers = barriers;
  if (id === 'dhridge') {
    const held = (x, z) => barriers.some((r) => r.pts.some((q) => (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < 5));
    B.dress(() => {
      for (const side of [-1, 1]) {
        let last = null;
        for (let s = 3; s < course.length - 2; s += 4) {
          const leg = legAt(course, s);
          const inHole = course.flights.some((fl) => fl.kind === 'gap' && s > fl.a - 1 && s < fl.b + 1);
          const p = pointAt(course, s, {});
          const off = (leg.half + 0.35) * side;
          const q = [p.x + p.hz * off, course.surf(s), p.z - p.hx * off];
          if (inHole || held(q[0], q[2])) {
            last = null;
            continue;
          }
          B.cyl(look.post, [q[0], q[1] - 0.2, q[2]], [q[0], q[1] + 1.0, q[2]], 0.035, 6);
          if (last) {
            B.wire(look.tapeRed, [last[0], last[1] + 0.9, last[2]], [q[0], q[1] + 0.9, q[2]], 0.06, 0.022);
            B.wire(look.tape, [last[0], last[1] + 0.6, last[2]], [q[0], q[1] + 0.6, q[2]], 0.07, 0.022);
          }
          last = q;
        }
      }
    });
  }

  const clear = clearOf(course);
  const claimed = claims();
  /* the tower's and the start's ground is taken */
  claimed.take(tw.x - 4, tw.z - 4, tw.x + 4, tw.z + 4);
  const K = {
    clear, claimed, tower: { ...tw, y: deckY }, person, crowd, tent, pine, blossom, rock, legBox, lowestSurf, axisOf, spanOf, rectClear,
  };

  /* THE TRENCHES' WALLS: each gap's street, canal or canyon is cut across
   * the hill, and the hill's grid meets the cut in a slope a cell wide.
   * A retaining wall along both edges, from the bed to the bank, stands
   * over that slope, square and solid, which is what a street cut into a
   * hill looks like and what the comic's ink wants. Never on the line. On the
   * mountain it is broken rock (./nature.js drawLedges), drawn inside the same
   * solid: a row of square blocks beside a jump is a toy's. */
  B.ledges = [];
  /* a piece of it: across the way `u`, its face at `front`, and going back
   * from that `sd`'s way. Where the mountain goes on up behind it is in three
   * steps that climb as the mountain does, or it was a slab as high as a house
   * stood in front of a cliff. */
  const wallOf = (m, box, t, top, piece) => {
    if (id !== 'dhridge') {
      B.box(m, box.x0, t.floor - 1, box.z0, box.x1, top + 0.15, box.z1, { name: 'trench wall' });
      return;
    }
    const { alongX, u0, u1, front, sd } = piece;
    const hill = (d) => (alongX ? ground.hill((u0 + u1) / 2, front + sd * d) : ground.hill(front + sd * d, (u0 + u1) / 2));
    const climb = Math.min(2.4, (hill(LEDGE_DEEP + 5) - hill(LEDGE_DEEP + 0.5)) / 4.5);
    const y1 = top + 0.15;
    const q = { ...piece, y0: t.floor - 1, y1, climb: climb > 0.6 ? climb : 0 };
    B.ledges.push(q);
    const n = q.climb ? 3 : 1;
    for (let k = 0; k < n; k += 1) {
      const a = front + (sd * LEDGE_DEEP * k) / n;
      const b = front + (sd * LEDGE_DEEP * (k + 1)) / n;
      const y = ledgeTop(q, (LEDGE_DEEP * (k + 1)) / n);
      if (alongX) {
        B.hidden(u0, q.y0, Math.min(a, b), u1, y, Math.max(a, b), 'wall', 'trench wall');
      } else {
        B.hidden(Math.min(a, b), q.y0, u0, Math.max(a, b), y, u1, 'wall', 'trench wall');
      }
    }
  };
  for (const t of ground.trenches) {
    const m = id === 'dhsteps' ? 'dhStone' : 'dhRockDark';
    const alongX = t.along === 'x';
    const a0 = alongX ? t.x0 : t.z0;
    const a1 = alongX ? t.x1 : t.z1;
    for (let u = a0; u < a1 - 0.5; u += 4) {
      const v = Math.min(u + 4, a1);
      for (const sd of [-1, 1]) {
        const edge = alongX ? (sd < 0 ? t.z0 : t.z1) : (sd < 0 ? t.x0 : t.x1);
        const lo = sd < 0 ? edge - 4.5 : edge - 0.3;
        const hi = sd < 0 ? edge + 0.3 : edge + 4.5;
        const box = alongX ? { x0: u, x1: v, z0: lo, z1: hi } : { x0: lo, x1: hi, z0: u, z1: v };
        if (!rectClear(clear, box.x0, box.z0, box.x1, box.z1, 0.25)) {
          continue;
        }
        /* where the peaks round the plot climb (ground.js, rim) a wall of
         * boxes is a stair of blocks up a mountain: the slope is the wall */
        if (outOf(ground.style, box.x0, box.z0) > ground.style.plot - 6 || outOf(ground.style, box.x1, box.z1) > ground.style.plot - 6) {
          continue;
        }
        let top = -Infinity;
        for (const w of [u, (u + v) / 2, v]) {
          const o = edge + sd * 5;
          const h = alongX ? ground.floor(w, o) : ground.floor(o, w);
          top = h > top ? h : top;
        }
        if (top > t.floor + 0.5) {
          wallOf(m, box, t, top, { alongX, u0: u, u1: v, front: edge - sd * 0.3, sd });
        }
      }
    }
  }

  /* and across both its ends, where the hill stands over them. The waterfall
   * comes over one of its gorge's, and makes its own. */
  for (const t of ground.trenches) {
    if (t.name === 'Waterfall gap') {
      continue;
    }
    const m = id === 'dhsteps' ? 'dhStone' : 'dhRockDark';
    const alongX = t.along === 'x';
    const v0 = alongX ? t.z0 : t.x0;
    const v1 = alongX ? t.z1 : t.x1;
    t.ends = [];
    for (const sd of [-1, 1]) {
      const edge = alongX ? (sd < 0 ? t.x0 : t.x1) : (sd < 0 ? t.z0 : t.z1);
      const lo = sd < 0 ? edge - 4.5 : edge - 0.3;
      const hi = sd < 0 ? edge + 0.3 : edge + 4.5;
      const box = alongX ? { x0: lo, x1: hi, z0: v0, z1: v1 } : { x0: v0, x1: v1, z0: lo, z1: hi };
      if (outOf(ground.style, box.x0, box.z0) > ground.style.plot - 6 || !rectClear(clear, box.x0, box.z0, box.x1, box.z1, 0.25)) {
        continue;
      }
      let top = -Infinity;
      for (const w of [v0 + 0.5, (v0 + v1) / 2, v1 - 0.5]) {
        const o = edge + sd * 5;
        const h = alongX ? ground.floor(o, w) : ground.floor(w, o);
        top = h > top ? h : top;
      }
      if (top > t.floor + 0.5) {
        /* on the mountain in pieces, each as high as the hill behind it is */
        const n = id === 'dhridge' ? Math.max(1, Math.round((v1 - v0) / 2.6)) : 1;
        for (let k = 0; k < n; k += 1) {
          const u0 = v0 + ((v1 - v0) * k) / n;
          const u1 = v0 + ((v1 - v0) * (k + 1)) / n;
          const o = edge + sd * 5;
          const own = n > 1 ? Math.max(t.floor + 0.6, ...[u0, u1].map((w) => (alongX ? ground.floor(o, w) : ground.floor(w, o)))) : top;
          wallOf(m, box, t, Math.min(top, own), { alongX: !alongX, u0, u1, front: edge - sd * 0.3, sd });
        }
        t.ends.push({ sd, at: edge - sd * 0.3, top });
      }
    }
  }

  /* THE PLACE. */
  const place = id === 'dhsteps' ? buildTown(B, course, ground, R, K) : buildMountain(B, course, ground, R, K);

  lineWatchers(B, R, course, ground, K);

  /* The named gaps, for the trick judge: every gap's hole, square across
   * its leg, from the floor to the lip. */
  const gaps = [];
  for (const fl of course.flights) {
    if (fl.kind !== 'gap') {
      continue;
    }
    const leg = legAt(course, (fl.a + fl.b) / 2);
    const mid = pointAt(course, (fl.a + fl.b) / 2, {});
    gaps.push({
      x: mid.x, z: mid.z, w: leg.half * 2, h0: fl.floor, h1: fl.ha, along: leg.axis[0] === 'x' ? 'z' : 'x', name: fl.name,
    });
  }
  return {
    parts: B.P.list, I: B, spawn, gaps, look, course, ground, place, tower: { ...tw, y: deckY },
  };
}
