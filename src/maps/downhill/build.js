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
import { groundOf } from './ground.js';
import { buildTown } from './town.js';
import { buildMountain } from './mountain.js';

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

const LOOK = {
  dhsteps: {
    face: 'dhStone', tower: 'dhCedar', towerTop: 'dhCedarDark', tape: 'dhTape', tapeRed: 'dhTapeRed', post: 'dhMetal', banner: 'dhBanner', arch: 'dhRed',
  },
  dhridge: {
    face: 'dhTimberDark', tower: 'dhTimber', towerTop: 'dhTimberDark', tape: 'dhTape', tapeRed: 'dhTapeRed', post: 'dhTimberDark', banner: 'dhBanner', arch: 'dhNavy',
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
    B.dress(() => {
      B.box(look.banner, b.x0, y + 2.4, b.z0, b.x1, y + 3.0, b.z1, { solid: false });
    });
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
    B.dress(() => {
      B.cyl(look.banner, [left[0], y + 3.9, left[1]], [right[0], y + 3.9, right[1]], 0.35, 4, null);
    });
    /* the line itself */
    for (let k = -1; k <= 1; k += 2) {
      const a = [pa.x + lxa * (leg.half - 0.1), pa.z + lza * (leg.half - 0.1)];
      const c = [pa.x - lxa * (leg.half - 0.1), pa.z - lza * (leg.half - 0.1)];
      void k;
      B.ribbon('dhLine', [[a[0] + pa.hx * 0.2, y + 0.03, a[1] + pa.hz * 0.2]], [[c[0] + pa.hx * 0.2, y + 0.03, c[1] + pa.hz * 0.2]]);
    }
  }

  /* THE TAPE: a post every few metres down both sides of the line, the
   * tape between them, red where the course turns. Drawn only, so the
   * riders' line is the only thing a quad meets on the course. */
  B.dress(() => {
    const every = 4;
    let last = null;
    for (let s = 3; s < course.length - 2; s += every) {
      const leg = legAt(course, s);
      if (leg.alley || leg.arcade || (leg.f && (leg.f.kind === 'roof'))) {
        last = null;
        continue;
      }
      const inHole = course.flights.some((fl) => fl.kind === 'gap' && s > fl.a - 1 && s < fl.b + 1);
      if (inHole) {
        last = null;
        continue;
      }
      const p = pointAt(course, s, {});
      const y = course.surf(s);
      const off = leg.half + 0.35;
      const pts = [-1, 1].map((side) => [p.x + p.hz * off * side, y, p.z - p.hx * off * side]);
      for (const q of pts) {
        B.cyl(look.post, [q[0], q[1] - 0.2, q[2]], [q[0], q[1] + 1.0, q[2]], 0.03, 4);
      }
      if (last) {
        const red = (leg.turn || 0) !== 0;
        for (let i = 0; i < 2; i += 1) {
          const a = last[i];
          const b = pts[i];
          B.cyl(red ? look.tapeRed : look.tape, [a[0], a[1] + 0.85, a[2]], [b[0], b[1] + 0.85, b[2]], 0.025, 3);
        }
      }
      last = pts;
    }
  });

  /* THE PLACE. */
  const place = id === 'dhsteps' ? buildTown(B, course, ground, R, options) : buildMountain(B, course, ground, R, options);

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
