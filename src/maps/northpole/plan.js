/*
 * plan.js: the North Pole Workshop, written down. MOCK UP, stage 3 of the
 * owner's four (2026-12-06): enough of the map to fly and to take pictures
 * of, so the owner can say yes or no before it is built properly. What is
 * here is the layout and the models; the detail, the culling and the
 * checks come with the build.
 *
 * THE TOY HALL IS AT THE WHOOP'S SCALE. Its inside is written in an elf's
 * real metres (H below) and drawn S times life size, as Thomas More's Shop
 * and the houses are, so to a whoop it is a real workshop of benches, belts
 * and shelves, and to a five inch it is a giant's: a hall thirty metres to
 * the ridge to dive into through the bay doors. Everything outside it, the
 * village, the rink, the forest, the lake, the runway and the ridge, is at
 * life size for the five inch.
 *
 * THE WORLD FRAME is the three.js one: x east, y up, z south. North is -z.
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

import { Pole, rng, chunkOf } from './frame.js';
import { PARTNERS, MAP_ONLY_PARTNERS, PATRON_MAP_BRANDS, shownOn } from '../../partners/roster.js';
import { signAspect } from '../../art/partnermark.js';

/* ------------------------------------------------------------------ */
/* Shared shapes                                                       */
/* ------------------------------------------------------------------ */

/*
 * A pitched roof: drawn as one prism (a thin chevron, so it is the ceiling
 * from inside too) with a snow layer on it, and solid as boxes stepped up
 * under its slope, `n` a side, so what is hit is never more than a step
 * from what is drawn. `axis` is the way the ridge runs. Rooftop snow is its
 * own material so the roofs read white from the air, as a real village
 * after a fall does.
 */
function roof(I, m, cx, cz, len, dep, eaveY, ridgeY, o = {}) {
  const axis = o.axis ?? 'x';
  const over = o.over ?? 0.6;
  const th = o.th ?? 0.35;
  const n = o.n ?? 10;
  const snow = o.snow ?? 'npRoofSnow';
  const half = dep / 2;
  const k = (ridgeY - eaveY) / half;
  const drop = k * over;
  const run = half + over;
  const c = axis === 'x' ? cz : cx;
  const e0 = (axis === 'x' ? cx : cz) - len / 2 - over;
  const e1 = (axis === 'x' ? cx : cz) + len / 2 + over;
  const prof = (lift, t) => [
    [c - run, eaveY - drop + lift], [c, ridgeY + lift], [c + run, eaveY - drop + lift],
    [c + run, eaveY - drop + lift - t], [c, ridgeY + lift - t], [c - run, eaveY - drop + lift - t],
  ];
  I.prism(m, axis, prof(0, th), e0, e1);
  if (snow) {
    const ice = o.ice ?? 1;
    const lift = 0.28 * ice;
    I.prism(snow, axis, prof(lift, 0.3 * ice), e0 + 0.1, e1 - 0.1);
    /* A COMIC'S SNOW IS A BLANKET, not a slab: it rolls over the eave in
     * a round lip, and icicles hang from the lip. The lip is a cylinder
     * along each eave, so its silhouette is round and the two band ramp
     * gives it a lit top and a shaded belly with one ink line between,
     * which is how a manga page draws a snowy roof. The icicles are
     * dressing (near only, gone on Low); a hidden strip under each eave
     * makes the fringe solid to its mean length, so what is drawn there
     * is what is hit. */
    const roll = 0.24 * ice;
    const yE = eaveY - drop + lift - 0.3 * ice * 0.5;
    const r = rng(Math.round(Math.abs(cx * 31 + cz * 17 + eaveY * 7)) + 1);
    for (const sd of [-1, 1]) {
      const a = c + sd * (run - roll * 0.4);
      const A = axis === 'x' ? [e0 + 0.1, yE, a] : [a, yE, e0 + 0.1];
      const B = axis === 'x' ? [e1 - 0.1, yE, a] : [a, yE, e1 - 0.1];
      I.cyl(snow, A, B, roll, 8);
      const step = 0.55 * ice;
      const mean = 0.45 * ice;
      I.dress(() => {
        for (let u = e0 + 0.3 * ice; u < e1 - 0.3 * ice; u += step * r.range(0.7, 1.3)) {
          const len = mean * r.range(0.4, 1.8);
          const rad = 0.075 * ice * r.range(0.8, 1.3);
          const [x, z] = axis === 'x' ? [u, a] : [a, u];
          I.cone('npIce', x, yE - roll * 0.6, z, rad, -len, 5);
        }
      });
      if (axis === 'x') {
        I.hidden(e0 + 0.1, yE - roll - mean, a - roll, e1 - 0.1, yE + roll, a + roll, 'wall', 'snow lip');
      } else {
        I.hidden(a - roll, yE - roll - mean, e0 + 0.1, a + roll, yE + roll, e1 - 0.1, 'wall', 'snow lip');
      }
    }
  }
  const seg = run / n;
  for (let i = 0; i < n; i += 1) {
    const top = ridgeY + 0.28 - k * i * seg;
    const bot = ridgeY - th - k * (i + 1) * seg;
    for (const s of [-1, 1]) {
      const a0 = c + s * i * seg;
      const a1 = c + s * (i + 1) * seg;
      if (axis === 'x') {
        I.hidden(e0, bot, Math.min(a0, a1), e1, top, Math.max(a0, a1), 'wall', 'roof');
      } else {
        I.hidden(Math.min(a0, a1), bot, e0, Math.max(a0, a1), top, e1, 'wall', 'roof');
      }
    }
  }
}

/* A gable end: the triangle over a wall's top, drawn as a prism and solid
 * as stepped boxes. `at` is the wall's line across the ridge's axis. */
function gable(I, m, axis, at, t, c, half, eaveY, ridgeY, n = 8) {
  const prof = [[c - half, eaveY], [c, ridgeY], [c + half, eaveY]];
  I.prism(m, axis, prof, at - t / 2, at + t / 2);
  const k = (ridgeY - eaveY) / half;
  const seg = half / n;
  for (let i = 0; i < n; i += 1) {
    const top = ridgeY - k * i * seg;
    for (const s of [-1, 1]) {
      const a0 = c + s * i * seg;
      const a1 = c + s * (i + 1) * seg;
      if (axis === 'x') {
        I.hidden(at - t / 2, eaveY, Math.min(a0, a1), at + t / 2, top, Math.max(a0, a1), 'wall', 'gable');
      } else {
        I.hidden(Math.min(a0, a1), eaveY, at - t / 2, Math.max(a0, a1), top, at + t / 2, 'wall', 'gable');
      }
    }
  }
}

/*
 * A fir, Hyoura Island's (../arctic/cape.js fir): a trunk you hit, a
 * canopy you hit, three tiers of whorls with snow on them.
 *
 * THE CANOPY STANDS ON THE LOWEST TIER (bug-46355ba7, 2026-12-09: "I was
 * stuck under a tree, even x didnt let me out"). Its capsule's lower end
 * was at 1.6 m, so its round foot, the canopy's radius below that, hung 0.4
 * to 1.6 m under the lowest tier's base (FIR_BASE) and on the big firs
 * through the snow: round every trunk, under branches drawn at 1.1 m, a
 * dome of solid air from the ground up. A craft flown in under a fir met it
 * a body length from the trunk it could see, was set down beside it, met
 * it again on the way up and was set down again, by X as by the stuck
 * rule. The foot is now on the tier's base at the axis, the town's cone
 * rule (crownSolid in ../cedar/forest.js), which the whorl's underside is
 * drawn to cover (UNDER_Y in ../../props/kit.js). The radius and the top
 * are as they were and the lower end only rises, so the new solid is
 * inside the old one: nothing that was air is solid now.
 * scripts/northpole-check.js holds it, for both maps.
 */
export const FIR_BASE = 1.1;
function fir(I, x, z, h, r, m = null) {
  const R = h * r.range(0.26, 0.32);
  const rho = R * 0.42;
  I.post('npBark', x, z, -0.2, 1.6, 0.22, { kind: 'tree', name: 'fir trunk' });
  I.cap('npFir', [x, FIR_BASE + rho, z], [x, h * 0.62, z], rho, { kind: 'canopy', name: 'fir', draw: false });
  const mat = m ?? (r.chance(0.5) ? 'npFir' : 'npFirDark');
  for (let k = 0; k < 3; k += 1) {
    const rk = R * (1 - 0.26 * k);
    const base = FIR_BASE + k * h * 0.27;
    const th = h * (k === 2 ? 0.5 : 0.42);
    I.cone(mat, x, base, z, rk, th, 7);
    I.cone('npSnowTip', x, base + th * 0.42, z, rk * 0.66, th * 0.6, 7);
  }
}

/* A string of lights between two points: the wire, and a bulb every
 * `every` metres in the four colours. Drawn only, and only near. */
const BULBS = ['npBulbRed', 'npBulbGreen', 'npBulbGold', 'npBulbBlue'];
function lights(I, a, b, sag, every = 0.9, size = 0.12) {
  I.wire('npIron', a, b, sag, 0.025);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(2, Math.floor(len / every));
  I.dress(() => {
    for (let i = 1; i < n; i += 1) {
      const t = i / n;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      /* The same parabola wireCurve hangs (a quadratic with its control
       * point 2 sag under the middle): sag t(1-t) * 4 at t. */
      const y = a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t);
      const s = size;
      I.paint(BULBS[i % 4], x - s, y - 2 * s, z - s, x + s, y, z + s, true);
    }
  });
}

/* A candy stripe post: one solid capsule, drawn as bands of red and white. */
function candyPost(I, x, z, y0, y1, r, band = 0.6) {
  I.post('npCandyWhite', x, z, y0, y1, r, { kind: 'pole', name: 'candy cane', draw: false });
  let i = 0;
  for (let y = y0; y < y1 - 1e-6; y += band, i += 1) {
    I.cyl(i % 2 ? 'npCandyRed' : 'npCandyWhite', [x, y, z], [x, Math.min(y1, y + band), z], r, 8);
  }
}

/* A curve of capsules from a list of points, drawn in alternate bands. */
function candyCurve(I, pts, r, solid = true) {
  for (let i = 0; i + 1 < pts.length; i += 1) {
    I.cap('npCandyWhite', pts[i], pts[i + 1], r, { kind: 'pole', name: 'candy cane', draw: false, solid });
    I.cyl(i % 2 ? 'npCandyRed' : 'npCandyWhite', pts[i], pts[i + 1], r, 8);
  }
}

/* ------------------------------------------------------------------ */
/* The toy hall                                                        */
/* ------------------------------------------------------------------ */

/* The hall's scale and where it stands: its inside is an elf's 16 by 10 m
 * workshop, 6 m to the wall plate and 9.5 m to the ridge, drawn S times. */
export const S = 3.5;
export const HALL = { x: 0, z: -40, lx: 8, lz: 5, wall: 6, ridge: 9.5, t: 0.2 };
const wx = (lx) => HALL.x + S * lx;
const wz = (lz) => HALL.z + S * lz;
const wy = (ly) => S * ly;

/* A point of the hall's plan in the world. */
export function hallAt(lx, ly, lz) {
  return [wx(lx), wy(ly), wz(lz)];
}

/* The hall's openings, in its own metres: [along0, along1, up0, up1]. */
export const DOORS = {
  bay: [-1.4, 1.4, 0, 3.4],
  side: [1.0, 2.1, 0, 2.1],
  fire: [-0.7, 0.7, 0, 1.1],
};

/* Its pieces, in its own metres, for the gaps and the check. */
export const BELT = { x0: -6.5, x1: 5.0, z0: -2.2, z1: -1.4, top: 0.8 };
export const WRAP = [-3.5, 1.8];
export const WRAP_IN = { z0: -2.25, z1: -1.35, y0: 0.8, y1: 1.6 };
export const TRAIN = { x0: 1.5, x1: 6.5, z0: 1.2, z1: 3.6, top: 0.82 };
export const TUNNEL = { x0: 3.4, x1: 4.6, z0: 2.9, z1: 3.5, y1: 1.38 };
export const LOFT = { x0: 4.5, x1: 7.9, z0: -4.9, z1: -2.6, y: 2.6 };
export const FLUE = { x0: -0.75, x1: 0.75, z0: -6.35, z1: -5.25, top: 11 };
export const NUT = { x: 2.6, z: 4.2, gap: [2.4, 2.85], legTop: 0.9 };
export const SHELF = { x0: -5.6, x1: -5.0, z0: -4.4, z1: 0.4, slot: [-1.75, -1.0, 1.0, 1.9] };
export const DUCT = { x0: -7.6, x1: 1.0, z0: 3.8, z1: 4.4, y0: 4.2, y1: 4.8 };
export const TREE_IN = { x: -1.6, z: 1.6, r: 1.25, h: 5.4 };

function hallBox(I, m, x0, y0, z0, x1, y1, z1, opts) {
  return I.box(m, wx(x0), wy(y0), wz(z0), wx(x1), wy(y1), wz(z1), opts);
}
function hallPaint(I, m, x0, y0, z0, x1, y1, z1, fine = false) {
  return I.paint(m, wx(x0), wy(y0), wz(z0), wx(x1), wy(y1), wz(z1), fine);
}
function hallPost(I, m, x, z, y0, y1, r, opts) {
  return I.post(m, wx(x), wz(z), wy(y0), wy(y1), S * r, opts);
}
function hallCap(I, m, a, b, r, opts) {
  return I.cap(m, hallAt(...a), hallAt(...b), S * r, opts);
}

/* A wall of the hall with its holes: 'x' runs along lx at lz = at, 'z'
 * along lz at lx = at. holes [a0, a1, y0, y1]. */
function hallWall(I, m, axis, at, a0, a1, y0, y1, t, holes = []) {
  const map = axis === 'x' ? wx : wz;
  I.wall(m, {
    axis, at: axis === 'x' ? wz(at) : wx(at), t: S * t, from: map(a0), to: map(a1), y0: wy(y0), y1: wy(y1),
    holes: holes.map(([b0, b1, c0, c1]) => ({ from: map(b0), to: map(b1), y0: wy(c0), y1: wy(c1) })),
  }, { kind: 'wall', name: 'hall wall' });
}

/* A wrapped present, its ribbon both ways and a bow. Solid. */
const WRAPS = [['npRed', 'npGold'], ['npGreen', 'npRed'], ['npBlue', 'npWhite'], ['npGold', 'npRed'], ['npPurple', 'npGold'], ['npPink', 'npWhite']];
function present(I, x0, y0, z0, x1, y1, z1, k) {
  const [paper, ribbon] = WRAPS[k % WRAPS.length];
  I.box(paper, x0, y0, z0, x1, y1, z1, { kind: 'wall', name: 'present' });
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const rw = Math.min(x1 - x0, z1 - z0) * 0.09;
  const e = 0.01;
  I.paint(ribbon, cx - rw, y0, z0 - e, cx + rw, y1 + e, z1 + e, true);
  I.paint(ribbon, x0 - e, y0, cz - rw, x1 + e, y1 + e, cz + rw, true);
}

function hallShell(I) {
  const { lx, lz, wall, t } = HALL;
  /* South: the bay doors and two windows. */
  hallWall(I, 'npTimber', 'x', lz, -lx - t / 2, lx + t / 2, 0, wall, t, [
    DOORS.bay, [-5.6, -4.4, 1.4, 2.6], [4.4, 5.6, 1.4, 2.6],
  ]);
  /* North: the fireplace and two windows. */
  hallWall(I, 'npTimber', 'x', -lz, -lx - t / 2, lx + t / 2, 0, wall, t, [
    DOORS.fire, [-5.6, -4.4, 1.6, 2.8], [3.0, 4.0, 1.6, 2.8],
  ]);
  /* East: the side door and a window. */
  hallWall(I, 'npTimber', 'z', lx, -lz, lz, 0, wall, t, [DOORS.side, [-3.0, -2.0, 1.4, 2.6]]);
  /* West: two windows, one into the mail room. */
  hallWall(I, 'npTimber', 'z', -lx, -lz, lz, 0, wall, t, [[-2.4, -1.4, 1.4, 2.6], [3.2, 4.2, 1.4, 2.6]]);
  /* The gables and the roof. */
  for (const s of [-1, 1]) {
    gable(I, 'npTimber', 'x', wx(s * lx), S * t, wz(0), S * lz, wy(wall), wy(HALL.ridge));
  }
  roof(I, 'npRoof', wx(0), wz(0), S * 2 * lx, S * 2 * lz, wy(wall), wy(HALL.ridge), { over: S * 0.5, th: S * 0.12, n: 18, ice: 2 });
  /* The posts at the corners and the sill and head beams, outside, in the
   * dark timber: the frame the comic inks. */
  for (const [x, z] of [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]]) {
    hallBox(I, 'npBeam', x - 0.18, 0, z - 0.18, x + 0.18, wall, z + 0.18, { kind: 'wall', name: 'corner post' });
  }
  for (const z of [-lz, lz]) {
    hallPaint(I, 'npBeam', -lx, wall - 0.25, z - 0.13, lx, wall, z + 0.13);
    hallPaint(I, 'npBeam', -lx, 0, z - 0.13, lx, 0.3, z + 0.13);
  }
  /* The tie beams across, every two metres, at the wall plate: under them
   * the hall, over them the roof space, and every bay between them a gap. */
  for (let x = -6; x <= 6; x += 2) {
    hallBox(I, 'npBeam', x - 0.13, wall - 0.3, -lz, x + 0.13, wall, lz, { kind: 'wall', name: 'tie beam' });
    hallBox(I, 'npBeam', x - 0.1, wall, -0.1, x + 0.1, HALL.ridge - 0.15, 0.1, { kind: 'wall', name: 'king post' });
  }
  hallBox(I, 'npBeam', -lx, HALL.ridge - 0.45, -0.15, lx, HALL.ridge - 0.15, 0.15, { kind: 'wall', name: 'ridge beam' });
  /* The bay doors, swung open flat against the wall outside, and their
   * frame in green with a gold wreath over. */
  const [d0, d1, , dh] = DOORS.bay;
  hallBox(I, 'npGreen', d0 - 1.4, 0, lz + t / 2, d0, dh, lz + t / 2 + 0.12, { kind: 'wall', name: 'bay door' });
  hallBox(I, 'npGreen', d1, 0, lz + t / 2, d1 + 1.4, dh, lz + t / 2 + 0.12, { kind: 'wall', name: 'bay door' });
  hallPaint(I, 'npGreenDark', d0 - 0.12, 0, lz + t / 2, d0, dh + 0.12, lz + t / 2 + 0.05);
  hallPaint(I, 'npGreenDark', d1, 0, lz + t / 2, d1 + 0.12, dh + 0.12, lz + t / 2 + 0.05);
  hallPaint(I, 'npGreenDark', d0 - 0.12, dh, lz + t / 2, d1 + 0.12, dh + 0.12, lz + t / 2 + 0.05);
  const wreath = hallAt(0, dh + 0.7, lz + t / 2 + 0.1);
  I.cyl('npGreen', [wreath[0], wreath[1], wreath[2] - 0.2], [wreath[0], wreath[1], wreath[2] + 0.6], S * 0.42, 12);
  I.cyl('npRed', [wreath[0], wreath[1] - S * 0.3, wreath[2] + 0.4], [wreath[0], wreath[1] - S * 0.3, wreath[2] + 0.7], S * 0.12, 6);
  /* Window frames, green, and the light inside showing on their sills. */
  const frames = [
    ['x', lz, [-5.6, -4.4, 1.4, 2.6]], ['x', lz, [4.4, 5.6, 1.4, 2.6]],
    ['x', -lz, [-5.6, -4.4, 1.6, 2.8]], ['x', -lz, [3.0, 4.0, 1.6, 2.8]],
    ['z', lx, [-3.0, -2.0, 1.4, 2.6]], ['z', -lx, [-2.4, -1.4, 1.4, 2.6]], ['z', -lx, [3.2, 4.2, 1.4, 2.6]],
  ];
  for (const [axis, at, [a0, a1, c0, c1]] of frames) {
    const f = 0.08;
    const d = t / 2 + 0.04;
    if (axis === 'x') {
      hallPaint(I, 'npGreen', a0 - f, c0 - f, at - d, a1 + f, c0, at + d);
      hallPaint(I, 'npGreen', a0 - f, c1, at - d, a1 + f, c1 + f, at + d);
      hallPaint(I, 'npGreen', a0 - f, c0, at - d, a0, c1, at + d);
      hallPaint(I, 'npGreen', a1, c0, at - d, a1 + f, c1, at + d);
    } else {
      hallPaint(I, 'npGreen', at - d, c0 - f, a0 - f, at + d, c0, a1 + f);
      hallPaint(I, 'npGreen', at - d, c1, a0 - f, at + d, c1 + f, a1 + f);
      hallPaint(I, 'npGreen', at - d, c0, a0 - f, at + d, c1, a0);
      hallPaint(I, 'npGreen', at - d, c0, a1, at + d, c1, a1 + f);
    }
  }
  /* String lights along both eaves, outside. */
  for (const z of [-lz - 0.6, lz + 0.6]) {
    for (let x = -lx; x < lx; x += 4) {
      lights(I, hallAt(x, wall - 0.4, z), hallAt(x + 4, wall - 0.4, z), 0.9, 1.2, 0.22);
    }
  }
}

function lining(I) {
  const { lx, lz, wall, t } = HALL;
  const d = t / 2 + 0.012;
  const ins = [
    ['x', lz - d, [DOORS.bay, [-5.6, -4.4, 1.4, 2.6], [4.4, 5.6, 1.4, 2.6]], -lx, lx],
    ['x', -lz + d, [DOORS.fire, [-5.6, -4.4, 1.6, 2.8], [3.0, 4.0, 1.6, 2.8]], -lx, lx],
    ['z', lx - d, [DOORS.side, [-3.0, -2.0, 1.4, 2.6]], -lz, lz],
    ['z', -lx + d, [[-2.4, -1.4, 1.4, 2.6], [3.2, 4.2, 1.4, 2.6]], -lz, lz],
  ];
  for (const [axis, at, holes, a0, a1] of ins) {
    const pieces = [];
    I.P.wall('npLining', axis === 'x'
      ? { axis, at: wz(at), t: 0.02, from: wx(a0), to: wx(a1), y0: wy(0.3), y1: wy(wall - 0.3), holes: holes.map(([b0, b1, c0, c1]) => ({ from: wx(b0), to: wx(b1), y0: wy(c0), y1: wy(c1) })) }
      : { axis, at: wx(at), t: 0.02, from: wz(a0), to: wz(a1), y0: wy(0.3), y1: wy(wall - 0.3), holes: holes.map(([b0, b1, c0, c1]) => ({ from: wz(b0), to: wz(b1), y0: wy(c0), y1: wy(c1) })) },
    { solid: false, cast: false, name: 'lining' }).forEach((p) => pieces.push(I.tag(p)));
  }
}

/* The chimney on the north wall: a hollow stack from the fireplace up past
 * the ridge, open at the top, so a whoop drops down it into the hall. */
function chimney(I) {
  const { x0, x1, z0, z1, top } = FLUE;
  const w = 0.25;
  const hw = HALL.t / 2;
  const back = -HALL.lz - hw;
  /* West, east and north walls of the stack, full height. */
  hallBox(I, 'npBrick', x0 - w, 0, z0 - w, x0, top, back, { kind: 'wall', name: 'chimney' });
  hallBox(I, 'npBrick', x1, 0, z0 - w, x1 + w, top, back, { kind: 'wall', name: 'chimney' });
  hallBox(I, 'npBrick', x0 - w, 0, z0 - w, x1 + w, top, z0, { kind: 'wall', name: 'chimney' });
  /* South: the hall's wall is the stack's to the wall plate; over it the
   * stack has its own face up to the top. */
  hallBox(I, 'npBrick', x0 - w, HALL.wall, z1, x1 + w, top, back + 0.001 + w * 0.0, { kind: 'wall', name: 'chimney' });
  /* The cap: a corbel ring round the top. */
  hallPaint(I, 'npBrickDark', x0 - w - 0.08, top - 0.25, z0 - w - 0.08, x1 + w + 0.08, top, back + 0.08);
  /* Soot down the inside so the flue reads as a flue. */
  hallPaint(I, 'npSoot', x0, 0.01, z0, x1, 0.02, z1, true);
  /* Snow on the cap. */
  hallPaint(I, 'npRoofSnow', x0 - w - 0.08, top, z0 - w - 0.08, x0, top + 0.08, back + 0.08);
  hallPaint(I, 'npRoofSnow', x1, top, z0 - w - 0.08, x1 + w + 0.08, top + 0.08, back + 0.08);
}

/* The fireplace inside: the stone surround, the mantel, the stockings and
 * the fire's glow on the logs. */
function fireplace(I) {
  const face = -HALL.lz + HALL.t / 2;
  const [f0, f1, , fh] = DOORS.fire;
  hallBox(I, 'npStone', f0 - 0.5, 0, face, f0, fh + 0.3, face + 0.25, { kind: 'wall', name: 'surround' });
  hallBox(I, 'npStone', f1, 0, face, f1 + 0.5, fh + 0.3, face + 0.25, { kind: 'wall', name: 'surround' });
  hallBox(I, 'npStone', f0, fh, face, f1, fh + 0.3, face + 0.25, { kind: 'wall', name: 'surround' });
  /* The mantel shelf. */
  hallBox(I, 'npTimberDark', f0 - 0.65, 1.42, face, f1 + 0.65, 1.52, face + 0.38, { kind: 'wall', name: 'mantel' });
  /* Four stockings hung from it, the gaps between them half a metre. */
  const sock = ['npRed', 'npGreen', 'npRed', 'npGreen'];
  [-1.05, -0.35, 0.35, 1.05].forEach((x, i) => {
    hallBox(I, sock[i], x - 0.1, 1.0, face + 0.3, x + 0.1, 1.42, face + 0.4, { kind: 'wall', name: 'stocking' });
    hallBox(I, sock[i], x - 0.1, 1.0, face + 0.3, x + 0.2, 1.1, face + 0.4, { kind: 'wall', name: 'stocking toe' });
    hallPaint(I, 'npWhite', x - 0.11, 1.34, face + 0.29, x + 0.11, 1.42, face + 0.41);
  });
  /* The logs at the back of the hearth and the fire's glow over them. */
  hallBox(I, 'npTimberDark', f0 + 0.2, 0, -HALL.lz - 0.9, f1 - 0.2, 0.18, -HALL.lz - 0.6, { kind: 'wall', name: 'logs' });
  I.dress(() => {
    hallPaint(I, 'npFire', f0 + 0.3, 0.18, -HALL.lz - 0.85, f1 - 0.3, 0.45, -HALL.lz - 0.7, true);
  });
  /* A garland along the mantel. */
  hallPaint(I, 'npGreenDark', f0 - 0.6, 1.36, face + 0.36, f1 + 0.6, 1.42, face + 0.42, true);
}

/* The belt line with its two wrapping machines and presents riding it. */
function beltLine(I) {
  const { x0, x1, z0, z1, top } = BELT;
  hallBox(I, 'npBelt', x0, top - 0.12, z0, x1, top, z1, { kind: 'wall', name: 'belt' });
  hallPaint(I, 'npSteel', x0, top - 0.2, z0 - 0.05, x1, top - 0.12, z0);
  hallPaint(I, 'npSteel', x0, top - 0.2, z1, x1, top - 0.12, z1 + 0.05);
  for (let x = x0 + 0.15; x <= x1; x += 1.5) {
    for (const z of [z0 + 0.05, z1 - 0.05]) {
      hallPost(I, 'npSteel', x, z, 0, top - 0.12, 0.04, { kind: 'pole', name: 'belt leg' });
    }
  }
  /* The end rollers. */
  for (const x of [x0, x1]) {
    hallCap(I, 'npSteel', [x, top - 0.06, z0], [x, top - 0.06, z1], 0.07, { kind: 'pole', name: 'roller' });
  }
  /* The machines: two side walls, a lintel, a hopper and a paper roll. */
  WRAP.forEach((c, n) => {
    const { z0: i0, z1: i1, y1 } = WRAP_IN;
    hallBox(I, 'npRed', c - 0.5, 0, i0 - 0.25, c + 0.5, y1 + 0.3, i0, { kind: 'wall', name: 'wrapper' });
    hallBox(I, 'npRed', c - 0.5, 0, i1, c + 0.5, y1 + 0.3, i1 + 0.25, { kind: 'wall', name: 'wrapper' });
    hallBox(I, 'npRed', c - 0.5, y1, i0, c + 0.5, y1 + 0.3, i1, { kind: 'wall', name: 'wrapper' });
    hallPaint(I, 'npGold', c - 0.52, y1 + 0.22, i0 - 0.27, c + 0.52, y1 + 0.3, i1 + 0.27);
    hallPaint(I, 'npGold', c - 0.52, 0.0, i0 - 0.27, c + 0.52, 0.1, i1 + 0.27);
    const [hx, hy, hz] = hallAt(c, y1 + 0.3, (i0 + i1) / 2);
    I.cone('npSteel', hx, hy + S * 0.55, hz, S * 0.38, -S * 0.55, 8);
    hallCap(I, n ? 'npPink' : 'npGreen', [c - 0.45, y1 + 0.5, i0 - 0.05], [c + 0.45, y1 + 0.5, i0 - 0.05], 0.14, { kind: 'pole', name: 'paper roll' });
  });
  /* Presents riding the belt, clear of the machines' mouths. */
  let k = 0;
  for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.85) {
    if (WRAP.some((c) => Math.abs(x - c) < 0.85)) {
      continue;
    }
    const s = 0.22 + 0.08 * (k % 3);
    const [ax, ay, az] = hallAt(x - s / 2, top, -1.8 - s / 2);
    const [bx, by, bz] = hallAt(x + s / 2, top + s, -1.8 + s / 2);
    present(I, ax, ay, az, bx, by, bz, k);
    k += 1;
  }
}

/* The toy train table: the table, its track, the tunnel across the south
 * straight and the train standing on the north one. */
function trainTable(I) {
  const { x0, x1, z0, z1, top } = TRAIN;
  hallBox(I, 'npTimber', x0, top - 0.07, z0, x1, top, z1, { kind: 'wall', name: 'train table' });
  for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) {
    for (const z of [z0 + 0.1, z1 - 0.1]) {
      hallPost(I, 'npTimberDark', x, z, 0, top - 0.07, 0.05, { kind: 'pole', name: 'table leg' });
    }
  }
  /* The baize and the track: two straights and the ends, as paint. */
  hallPaint(I, 'npGreenDark', x0 + 0.05, top, z0 + 0.05, x1 - 0.05, top + 0.005, z1 - 0.05);
  for (const z of [1.6, 3.2]) {
    hallPaint(I, 'npIron', x0 + 0.5, top + 0.005, z - 0.07, x1 - 0.5, top + 0.02, z + 0.07, true);
  }
  for (const x of [x0 + 0.45, x1 - 0.45]) {
    hallPaint(I, 'npIron', x - 0.07, top + 0.005, 1.6, x + 0.07, top + 0.02, 3.2, true);
  }
  /* The tunnel: a rock hump with the south straight through it. */
  const { x0: t0, x1: t1, z0: tz0, z1: tz1, y1 } = TUNNEL;
  hallBox(I, 'npStone', t0, top, 2.55, t1, y1 + 0.25, tz0, { kind: 'wall', name: 'tunnel' });
  hallBox(I, 'npStone', t0, top, tz1, t1, y1 + 0.25, z1, { kind: 'wall', name: 'tunnel' });
  hallBox(I, 'npStone', t0, y1, tz0, t1, y1 + 0.25, tz1, { kind: 'wall', name: 'tunnel' });
  hallPaint(I, 'npRoofSnow', t0 - 0.02, y1 + 0.25, 2.53, t1 + 0.02, y1 + 0.3, z1 + 0.02);
  /* The train on the north straight: engine and three cars. */
  const cars = ['npRed', 'npGreen', 'npBlue', 'npGold'];
  cars.forEach((m, i) => {
    const xa = 2.4 + i * 0.5;
    hallBox(I, m, xa, top + 0.02, 1.45, xa + 0.42, top + 0.28, 1.75, { kind: 'wall', name: 'train car' });
    if (i === 0) {
      hallPost(I, 'npIron', xa + 0.1, 1.6, top + 0.28, top + 0.45, 0.05, { kind: 'pole', name: 'funnel' });
    }
  });
  /* Little firs on the table, the hump's own. */
  const r = rng(77);
  for (const [x, z] of [[2.0, 2.4], [2.5, 2.2], [5.6, 2.4], [6.0, 2.1], [5.2, 2.6]]) {
    const [fx, fy, fz] = hallAt(x, top, z);
    const h = S * r.range(0.25, 0.4);
    I.post('npBark', fx, fz, fy, fy + h * 0.3, S * 0.02, { kind: 'pole', name: 'toy fir' });
    I.cone('npFir', fx, fy + h * 0.2, fz, h * 0.32, h * 0.8, 7);
  }
}

/* The gift shelves on the west wall and the island shelf with its slot. */
function shelves(I) {
  /* Against the west wall: uprights, five shelves, presents. */
  const wx0 = -HALL.lx + HALL.t / 2;
  const wx1 = wx0 + 0.6;
  const levels = [0.1, 1.0, 1.9, 2.8, 3.7];
  for (const z of [-4.5, -2.5, -0.5, 1.5]) {
    hallBox(I, 'npTimberDark', wx0, 0, z - 0.05, wx1, 4.5, z + 0.05, { kind: 'wall', name: 'upright' });
  }
  for (const y of levels) {
    hallBox(I, 'npTimber', wx0, y, -4.5, wx1, y + 0.05, 1.5, { kind: 'wall', name: 'shelf' });
  }
  let k = 0;
  const r = rng(31);
  for (const y of levels) {
    for (let z = -4.4; z < 1.3; z += 0.55) {
      if (r.chance(0.25)) {
        continue;
      }
      const h = r.range(0.25, 0.6);
      const d = r.range(0.3, 0.5);
      const [ax, ay, az] = hallAt(wx0 + 0.05, y + 0.05, z);
      const [bx, by, bz] = hallAt(wx0 + 0.05 + d, y + 0.05 + h, z + 0.45);
      present(I, ax, ay, az, bx, by, bz, k);
      k += 1;
    }
  }
  /* The island shelf, open both sides, with one bay left empty and no
   * back: the slot. */
  const { x0, x1, z0, z1, slot } = SHELF;
  for (const z of [z0, -2.8, -1.75, -1.0, z1]) {
    hallBox(I, 'npTimberDark', x0, 0, z - 0.05, x1, 3.0, z + 0.05, { kind: 'wall', name: 'upright' });
  }
  for (const y of [0.1, 1.0, 1.9, 2.95]) {
    hallBox(I, 'npTimber', x0, y, z0, x1, y + 0.05, z1, { kind: 'wall', name: 'shelf' });
  }
  for (const y of [0.15, 1.05, 1.95]) {
    for (let z = z0 + 0.1; z < z1 - 0.4; z += 0.5) {
      const inSlot = z > slot[0] - 0.45 && z < slot[1] && y > slot[2] - 0.1 && y < slot[3];
      if (inSlot || r.chance(0.2)) {
        continue;
      }
      const h = r.range(0.3, 0.7);
      const [ax, ay, az] = hallAt(x0 + 0.05, y, z);
      const [bx, by, bz] = hallAt(x1 - 0.05, y + h, z + 0.4);
      present(I, ax, ay, az, bx, by, bz, k);
      k += 1;
    }
  }
}

/* The elves' loft over the north east corner: the floor on posts, its
 * rail, the ladder, two bunks, and the gift chute down to the floor. */
function loft(I) {
  const { x0, x1, z0, z1, y } = LOFT;
  hallBox(I, 'npTimber', x0, y, z0, x1, y + 0.15, z1, { kind: 'wall', name: 'loft floor' });
  for (const [x, z] of [[x0 + 0.1, z1 - 0.1], [x0 + 0.1, z0 + 0.1], [(x0 + x1) / 2, z1 - 0.1]]) {
    hallPost(I, 'npBeam', x, z, 0, y, 0.08, { kind: 'pole', name: 'loft post' });
  }
  /* The rail along its two open edges, a top rail on posts. */
  const ry = y + 0.15 + 0.9;
  hallCap(I, 'npBeam', [x0, ry, z1], [x1, ry, z1], 0.04, { kind: 'pole', name: 'rail' });
  hallCap(I, 'npBeam', [x0, ry, z0], [x0, ry, z1], 0.04, { kind: 'pole', name: 'rail' });
  for (let x = x0; x <= x1; x += 1.1) {
    if (x > 6.0 && x < 6.8) {
      continue;
    }
    hallPost(I, 'npBeam', x, z1, y + 0.15, ry, 0.035, { kind: 'pole', name: 'rail post' });
  }
  /* The ladder at the gap in the rail. */
  for (const x of [6.1, 6.6]) {
    hallCap(I, 'npTimberDark', [x, 0, z1 + 0.55], [x, ry, z1 + 0.02], 0.035, { kind: 'pole', name: 'ladder' });
  }
  for (let k = 1; k < 9; k += 1) {
    const t = k / 9;
    hallCap(I, 'npTimberDark', [6.1, ry * t, z1 + 0.55 * (1 - t)], [6.6, ry * t, z1 + 0.55 * (1 - t)], 0.025, { kind: 'pole', name: 'rung' });
  }
  /* Two bunks against the north wall, a metre apart. */
  const top = y + 0.15;
  for (const [b0, b1] of [[4.8, 5.9], [6.9, 7.85]]) {
    for (const x of [b0, b1]) {
      for (const z of [z0 + 0.05, z0 + 0.85]) {
        hallPost(I, 'npRed', x, z, top, top + 1.7, 0.04, { kind: 'pole', name: 'bunk post' });
      }
    }
    for (const h of [0.3, 1.3]) {
      hallBox(I, 'npRed', b0, top + h, z0 + 0.02, b1, top + h + 0.08, z0 + 0.88, { kind: 'wall', name: 'bunk' });
      hallBox(I, 'npCream', b0 + 0.05, top + h + 0.08, z0 + 0.05, b1 - 0.05, top + h + 0.2, z0 + 0.85, { kind: 'wall', name: 'mattress' });
      hallBox(I, 'npGreen', b0 + 0.3, top + h + 0.2, z0 + 0.05, b1 - 0.05, top + h + 0.24, z0 + 0.85, { kind: 'wall', name: 'blanket' });
    }
  }
  /* The gift chute: a trough from the loft's west edge down to the floor
   * by the fireplace. Drawn as its bed and two sides, solid as steps. */
  const c0 = -4.3;
  const c1 = -3.6;
  const xa = x0;
  const xb = 1.9;
  const ya = y + 0.15;
  const yb = 0.25;
  const bed = [];
  const bedR = [];
  const sideA = [];
  const sideAt = [];
  const sideB = [];
  const sideBt = [];
  const N = 10;
  for (let k = 0; k <= N; k += 1) {
    const t = k / N;
    const x = xa + (xb - xa) * t;
    const h = ya + (yb - ya) * t;
    bed.push(hallAt(x, h, c0));
    bedR.push(hallAt(x, h, c1));
    sideA.push(hallAt(x, h, c0));
    sideAt.push(hallAt(x, h + 0.25, c0));
    sideB.push(hallAt(x, h + 0.25, c1));
    sideBt.push(hallAt(x, h, c1));
  }
  I.ribbon('npGold', bedR, bed);
  I.ribbon('npRed', sideAt, sideA);
  I.ribbon('npRed', sideBt, sideB);
  for (let k = 0; k < N; k += 1) {
    const xA = xa + (xb - xa) * (k / N);
    const xB = xa + (xb - xa) * ((k + 1) / N);
    const hA = ya + (yb - ya) * (k / N);
    const hB = ya + (yb - ya) * ((k + 1) / N);
    hallBox(I, 'npGold', Math.min(xA, xB), hB - 0.06, c0, Math.max(xA, xB), hA, c1, { kind: 'wall', name: 'chute', draw: false });
  }
  /* Its feet, two trestles. */
  for (const x of [2.8, 3.7]) {
    const t = (x - xa) / (xb - xa);
    const h = ya + (yb - ya) * t;
    hallPost(I, 'npBeam', x, c0 + 0.08, 0, h, 0.04, { kind: 'pole', name: 'chute leg' });
    hallPost(I, 'npBeam', x, c1 - 0.08, 0, h, 0.04, { kind: 'pole', name: 'chute leg' });
  }
}

/* The mail room in the south west corner, its partition and hatch, the
 * sacks, and the letter duct that runs from it along the hall. */
function mailRoom(I) {
  const t = 0.1;
  /* East partition at lx -5, lz 2.6 to 5, with a hatch; north partition at
   * lz 2.6, lx -8 to -5, with a doorway. Both 3 m high, open over. */
  hallWall(I, 'npCream', 'z', -5.0, 2.6, HALL.lz - HALL.t / 2, 0, 3.0, t, [[3.3, 4.2, 1.0, 1.9]]);
  hallWall(I, 'npCream', 'x', 2.6, -HALL.lx + HALL.t / 2, -5.0 + t / 2, 0, 3.0, t, [[-6.9, -6.0, 0, 2.1]]);
  hallPaint(I, 'npRed', -5.0 - t / 2 - 0.01, 2.85, 2.6, -5.0 + t / 2 + 0.01, 3.0, HALL.lz - 0.1);
  /* The sacks, round and squat. */
  for (const [x, z, r] of [[-7.4, 4.4, 0.32], [-6.8, 4.5, 0.28], [-7.3, 3.6, 0.3]]) {
    const [bx, by, bz] = hallAt(x, r * 0.85, z);
    I.ball('npCream', bx, by, bz, S * r, 0.9);
    I.post('npCream', bx, bz, 0, by + S * r * 0.6, S * r * 0.85, { kind: 'wall', name: 'sack', draw: false });
  }
  /* Pigeonholes on the west wall, paint. */
  hallPaint(I, 'npTimberDark', -HALL.lx + HALL.t / 2, 1.0, 2.8, -HALL.lx + HALL.t / 2 + 0.05, 2.4, 3.1, true);
  /* The duct: a square tube on hangers, open at both ends. */
  const { x0, x1, z0, z1, y0, y1 } = DUCT;
  const w = 0.06;
  hallBox(I, 'npRed', x0, y0 - w, z0 - w, x1, y0, z1 + w, { kind: 'wall', name: 'duct' });
  hallBox(I, 'npRed', x0, y1, z0 - w, x1, y1 + w, z1 + w, { kind: 'wall', name: 'duct' });
  hallBox(I, 'npRed', x0, y0, z0 - w, x1, y1, z0, { kind: 'wall', name: 'duct' });
  hallBox(I, 'npRed', x0, y0, z1, x1, y1, z1 + w, { kind: 'wall', name: 'duct' });
  for (let x = x0 + 0.6; x < x1; x += 2.0) {
    hallPaint(I, 'npGold', x, y0 - w - 0.01, z0 - w - 0.01, x + 0.12, y1 + w + 0.01, z1 + w + 0.01);
    hallPost(I, 'npIron', x + 0.06, (z0 + z1) / 2, y1 + w, HALL.wall - 0.3, 0.02, { kind: 'pole', name: 'hanger' });
  }
}

/* The nutcracker by the door, legs apart: a gap a whoop threads. */
function nutcracker(I) {
  const { x, z, gap, legTop } = NUT;
  const [g0, g1] = gap;
  const d0 = z - 0.18;
  const d1 = z + 0.18;
  hallBox(I, 'npIron', g0 - 0.3, 0, d0 - 0.05, g0, 0.25, d1 + 0.08, { kind: 'wall', name: 'boot' });
  hallBox(I, 'npIron', g1, 0, d0 - 0.05, g1 + 0.3, 0.25, d1 + 0.08, { kind: 'wall', name: 'boot' });
  hallBox(I, 'npWhite', g0 - 0.26, 0.25, d0, g0, legTop, d1, { kind: 'wall', name: 'leg' });
  hallBox(I, 'npWhite', g1, 0.25, d0, g1 + 0.26, legTop, d1, { kind: 'wall', name: 'leg' });
  hallBox(I, 'npBlue', g0 - 0.3, legTop, d0 - 0.04, g1 + 0.3, legTop + 0.25, d1 + 0.04, { kind: 'wall', name: 'belt' });
  hallBox(I, 'npRed', g0 - 0.32, legTop + 0.25, d0 - 0.06, g1 + 0.32, legTop + 1.05, d1 + 0.06, { kind: 'wall', name: 'tunic' });
  hallPaint(I, 'npGold', x - 0.04, legTop + 0.25, d1 + 0.06, x + 0.04, legTop + 1.05, d1 + 0.08);
  for (const s of [-1, 1]) {
    const ax = s < 0 ? g0 - 0.32 : g1 + 0.32;
    hallBox(I, 'npRed', Math.min(ax, ax + s * 0.18), legTop + 0.4, d0, Math.max(ax, ax + s * 0.18), legTop + 1.0, d1, { kind: 'wall', name: 'arm' });
    hallPaint(I, 'npGold', Math.min(ax, ax + s * 0.2), legTop + 0.92, d0 - 0.02, Math.max(ax, ax + s * 0.2), legTop + 1.02, d1 + 0.02);
  }
  hallBox(I, 'npCream', x - 0.24, legTop + 1.05, d0 + 0.02, x + 0.24, legTop + 1.5, d1 - 0.02, { kind: 'wall', name: 'head' });
  hallPaint(I, 'npWhite', x - 0.2, legTop + 1.05, d1 - 0.04, x + 0.2, legTop + 1.2, d1 + 0.02);
  hallBox(I, 'npIron', x - 0.27, legTop + 1.5, d0 - 0.02, x + 0.27, legTop + 2.0, d1 + 0.02, { kind: 'wall', name: 'hat' });
  hallPaint(I, 'npGold', x - 0.28, legTop + 1.5, d0 - 0.03, x + 0.28, legTop + 1.58, d1 + 0.03);
}

/* The tree inside, to the tie beams, with its lights and star; the bench
 * and the toys round it. */
function hallTree(I) {
  const { x, z, r: R, h } = TREE_IN;
  const [tx, , tz] = hallAt(x, 0, z);
  /* The tub, the trunk, the canopy's solid, four tiers. */
  hallBox(I, 'npRed', x - 0.35, 0, z - 0.35, x + 0.35, 0.45, z + 0.35, { kind: 'wall', name: 'tub' });
  I.post('npBark', tx, tz, wy(0.45), wy(1.0), S * 0.08, { kind: 'tree', name: 'tree trunk' });
  for (let k = 0; k < 4; k += 1) {
    const rk = R * (1 - 0.22 * k);
    const base = 0.9 + k * (h - 1.0) * 0.23;
    const th = (h - 1.0) * (k === 3 ? 0.42 : 0.34);
    I.cone(k % 2 ? 'npTreeInDark' : 'npTreeIn', tx, wy(base), tz, S * rk, S * th, 20);
    /* The lowest tier's solid stands on its base, as a fir's canopy does
     * (see fir): its foot hung 0.54 m (1.9 world) under it, past the
     * tub's rim.
     * The tiers above stand in the tier under them, which is drawn. */
    const cr = k === 0 ? Math.min(rk * 0.55, th * 0.55) : rk * 0.55;
    const c0 = k === 0 ? base + cr : base + th * 0.1;
    I.post('npFir', tx, tz, wy(c0), wy(base + th * 0.55), S * cr, { kind: 'canopy', name: 'tree', draw: false });
  }
  /* The star. */
  const [sx, sy, sz] = hallAt(x, h + 0.15, z);
  I.ball('npStar', sx, sy, sz, S * 0.18, 1);
  I.post('npStar', sx, sz, sy - S * 0.15, sy + S * 0.15, S * 0.12, { kind: 'pole', name: 'star', draw: false });
  /* The baubles: flat lights on the tiers' rims. */
  I.dress(() => {
    const r = rng(9);
    for (let k = 0; k < 4; k += 1) {
      const rk = R * (1 - 0.22 * k) * 0.82;
      const base = 0.9 + k * (h - 1.0) * 0.23 + 0.15;
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * Math.PI * 2 + r.range(0, 0.6);
        const [bx, by, bz] = hallAt(x + rk * Math.cos(a), base, z + rk * Math.sin(a));
        I.ball(BULBS[(i + k) % 4], bx, by, bz, S * 0.07, 1, true);
      }
    }
  });
  /* The presents under it. */
  let k = 0;
  for (const [px, pz, s] of [[-2.6, 2.4, 0.4], [-0.9, 2.6, 0.35], [-2.3, 0.6, 0.3], [-0.6, 0.9, 0.45]]) {
    const [ax, ay, az] = hallAt(px - s / 2, 0, pz - s / 2);
    const [bx, by, bz] = hallAt(px + s / 2, s * 0.8, pz + s / 2);
    present(I, ax, ay, az, bx, by, bz, k + 2);
    k += 1;
  }
  /* The rocking horse and a teddy, toys at the whoop's scale. */
  hallCap(I, 'npRed', [-4.4, 0.08, 3.6], [-3.4, 0.08, 3.6], 0.06, { kind: 'pole', name: 'rocker' });
  hallCap(I, 'npRed', [-4.4, 0.08, 4.2], [-3.4, 0.08, 4.2], 0.06, { kind: 'pole', name: 'rocker' });
  hallBox(I, 'npCream', -4.2, 0.35, 3.75, -3.5, 0.7, 4.05, { kind: 'wall', name: 'horse' });
  hallBox(I, 'npCream', -3.65, 0.6, 3.8, -3.35, 1.05, 4.0, { kind: 'wall', name: 'horse neck' });
  hallPaint(I, 'npGold', -4.0, 0.7, 3.74, -3.7, 0.76, 4.06);
  for (const [lx, lz] of [[-4.1, 3.7], [-3.6, 3.7], [-4.1, 4.1], [-3.6, 4.1]]) {
    hallPost(I, 'npCream', lx, lz, 0.1, 0.35, 0.04, { kind: 'pole', name: 'horse leg' });
  }
  const [bx, by, bz] = hallAt(3.6, 0.3, -0.6);
  I.ball('npGinger', bx, by, bz, S * 0.3, 1.0);
  I.ball('npGinger', bx, by + S * 0.42, bz, S * 0.2, 1.0);
  I.post('npGinger', bx, bz, 0, by + S * 0.55, S * 0.28, { kind: 'wall', name: 'teddy', draw: false });
  /* Toy blocks, a stack by the belt's end. */
  const blocks = ['npRed', 'npBlue', 'npGold', 'npGreen'];
  blocks.forEach((m, i) => {
    hallBox(I, m, 5.6 + (i % 2) * 0.05, i * 0.3, -0.9, 5.9 + (i % 2) * 0.05, i * 0.3 + 0.3, -0.6, { kind: 'wall', name: 'block' });
  });
  /* The workbench by the mail room with its vice and a half made toy. */
  hallBox(I, 'npTimber', -4.4, 0.72, 2.9, -2.6, 0.8, 3.4, { kind: 'wall', name: 'bench' });
  for (const [lx, lz] of [[-4.3, 2.95], [-2.7, 2.95], [-4.3, 3.35], [-2.7, 3.35]]) {
    hallPost(I, 'npTimberDark', lx, lz, 0, 0.72, 0.04, { kind: 'pole', name: 'bench leg' });
  }
  hallBox(I, 'npIron', -4.3, 0.8, 2.95, -4.05, 0.95, 3.1, { kind: 'wall', name: 'vice' });
  hallBox(I, 'npBlue', -3.4, 0.8, 3.0, -3.0, 0.95, 3.25, { kind: 'wall', name: 'toy car' });
}

/* Lanterns and the string lights across the hall under the beams. */
function hallLights(I) {
  for (let x = -6; x <= 6; x += 4) {
    lights(I, hallAt(x, HALL.wall - 0.3, -HALL.lz + 0.2), hallAt(x + 2, HALL.wall - 0.3, HALL.lz - 0.2), 0.5, 0.6, 0.14);
  }
  I.dress(() => {
    for (const [x, z] of [[-4, -2.8], [0, 0], [4, 2.0], [-4, 2.0], [4, -0.8]]) {
      hallPaint(I, 'npWindow', x - 0.18, 4.3, z - 0.18, x + 0.18, 4.75, z + 0.18, true);
      hallPaint(I, 'npIron', x - 0.22, 4.75, z - 0.22, x + 0.22, 4.82, z + 0.22, true);
    }
  });
}

/* The hall: the shell first, so its chunk is everything outside it; the
 * inside in a chunk of its own. */
/* PLANKS THE PEN CAN DRAW. A wall of one flat colour is what read as a
 * polygon on the first mock up. A comic draws a timber wall's boards: the
 * battens outside, the lining's joints inside and the floor's boards, each
 * a strip a shade darker that the black pen outlines. All drawn only and
 * all in colours the hall already draws, so no new batch. */
const HALL_WALLS = () => {
  const { lx, lz } = HALL;
  return [
    ['x', lz, -lx, lx, [DOORS.bay, [-5.6, -4.4, 1.4, 2.6], [4.4, 5.6, 1.4, 2.6]], 1],
    ['x', -lz, -lx, lx, [DOORS.fire, [-5.6, -4.4, 1.6, 2.8], [3.0, 4.0, 1.6, 2.8]], -1],
    ['z', lx, -lz, lz, [DOORS.side, [-3.0, -2.0, 1.4, 2.6]], 1],
    ['z', -lx, -lz, lz, [[-2.4, -1.4, 1.4, 2.6], [3.2, 4.2, 1.4, 2.6]], -1],
  ];
};
function boards(I, m, side, step, w, y0, y1, fine, chimneyGap = false) {
  const { t } = HALL;
  for (const [axis, at, a0, a1, holes, out] of HALL_WALLS()) {
    const n = side * out;
    const f0 = at + n * (t / 2 + 0.005);
    const f1 = at + n * (t / 2 + 0.03);
    const [q0, q1] = [Math.min(f0, f1), Math.max(f0, f1)];
    for (let u = a0 + step; u < a1 - step * 0.5; u += step) {
      if (chimneyGap && axis === 'x' && out < 0 && u > FLUE.x0 - 0.1 && u < FLUE.x1 + 0.1) {
        continue;
      }
      let spans = [[y0, y1]];
      for (const [h0, h1, c0, c1] of holes) {
        if (u + w / 2 > h0 - 0.06 && u - w / 2 < h1 + 0.06) {
          spans = spans.flatMap(([s0, s1]) => [[s0, Math.min(s1, c0 - 0.1)], [Math.max(s0, c1 + 0.1), s1]]).filter(([s0, s1]) => s1 - s0 > 0.1);
        }
      }
      for (const [s0, s1] of spans) {
        if (axis === 'x') {
          hallPaint(I, m, u - w / 2, s0, q0, u + w / 2, s1, q1, fine);
        } else {
          hallPaint(I, m, q0, s0, u - w / 2, q1, s1, u + w / 2, fine);
        }
      }
    }
  }
}

function toyHall(I) {
  I.inChunk('npHallOut', () => {
    hallShell(I);
    chimney(I);
    boards(I, 'npTimberDark', 1, 0.7, 0.09, 0.3, HALL.wall - 0.25, false, true);
    drifts(I, wx(-HALL.lx) - 0.4, wz(-HALL.lz) - 0.4, wx(HALL.lx) + 0.4, wz(HALL.lz) + 0.4, null, null, [
      ['+z', wx(DOORS.bay[0] - 1.6), wx(DOORS.bay[1] + 1.6)],
      ['+x', wz(DOORS.side[0] - 0.3), wz(DOORS.side[1] + 0.3)],
      ['-z', wx(FLUE.x0 - 0.6), wx(FLUE.x1 + 0.6)],
    ]);
  });
  I.inChunk('npHallIn', () => {
    /* The floor's boards, paint on the ground. */
    hallPaint(I, 'npBoards', -HALL.lx, 0, -HALL.lz, HALL.lx, 0.004, HALL.lz);
    /* The lining on the walls' inside faces, a whisker proud, with the
     * same holes; and on the gables and the roof's underside. */
    lining(I);
    boards(I, 'npLiningDark', -1, 0.55, 0.035, 0.3, HALL.wall - 0.3, true);
    /* the wainscot rail at the height of an elf's hand */
    for (const [axis, at, a0, a1, holes, out] of HALL_WALLS()) {
      const q = at - out * (HALL.t / 2 + 0.04);
      const [q0, q1] = [Math.min(q, at - out * (HALL.t / 2)), Math.max(q, at - out * (HALL.t / 2))];
      let spans = [[a0, a1]];
      for (const [h0, h1, c0, c1] of holes) {
        if (c0 < 1.08 && c1 > 1.0) {
          spans = spans.flatMap(([s0, s1]) => [[s0, Math.min(s1, h0)], [Math.max(s0, h1), s1]]).filter(([s0, s1]) => s1 - s0 > 0.05);
        }
      }
      for (const [s0, s1] of spans) {
        if (axis === 'x') {
          hallPaint(I, 'npBeam', s0, 1.0, q0, s1, 1.08, q1, true);
        } else {
          hallPaint(I, 'npBeam', q0, 1.0, s0, q1, 1.08, s1, true);
        }
      }
    }
    /* the floor's boards */
    for (let z = -HALL.lz + 0.4; z < HALL.lz; z += 0.4) {
      hallPaint(I, 'npTimber', -HALL.lx, 0.004, z - 0.012, HALL.lx, 0.008, z + 0.012, true);
    }
    fireplace(I);
    beltLine(I);
    trainTable(I);
    shelves(I);
    loft(I);
    mailRoom(I);
    nutcracker(I);
    hallTree(I);
    hallLights(I);
  });
}

/* ------------------------------------------------------------------ */
/* The village                                                         */
/* ------------------------------------------------------------------ */

export const SQUARE = { x: 0, z: 30 };
export const MARKER = { x: 0, z: 2, h: 9, r: 0.45 };

/* A cottage: four walls, a lit window each side of a painted door, a
 * pitched roof with icing on its eaves. `face` is the way its door looks:
 * '+x', '-x', '+z', '-z'. Gingerbread or white. */
/* Snow drifted against a building's walls: squashed balls in a row a
 * little proud of each wall, round to the cel ramp, and a hidden strip of
 * their core so a skid along a wall's foot hits what it sees. `skip` is the
 * door's span [u0, u1] on the `face` side. */
function drifts(I, x0, z0, x1, z1, skip = null, face = null, more = []) {
  const r = rng(Math.round(Math.abs(x0 * 13 + z0 * 29)) + 3);
  const sides = [['-z', x0, x1, z0, -1], ['+z', x0, x1, z1, 1], ['-x', z0, z1, x0, -1], ['+x', z0, z1, x1, 1]];
  for (const [f, a0, a1, at, sgn] of sides) {
    const alongX = f === '-z' || f === '+z';
    let segs = [[a0, a1]];
    for (const [sf, s0, s1] of [...(skip ? [[face, skip[0], skip[1]]] : []), ...more]) {
      if (sf === f) {
        segs = segs.flatMap(([q0, q1]) => [[q0, Math.min(q1, s0)], [Math.max(q0, s1), q1]]);
      }
    }
    for (const [u0, u1] of segs) {
      if (u1 - u0 < 0.8) {
        continue;
      }
      for (let u = u0 + 0.5; u < u1 - 0.3; u += r.range(1.1, 1.7)) {
        const rad = r.range(0.7, 1.1);
        const off = at + sgn * rad * 0.35;
        const [x, z] = alongX ? [u, off] : [off, u];
        I.ball('npSnow', x, 0, z, rad, r.range(0.4, 0.6), true);
      }
      const h = 0.3;
      if (alongX) {
        I.hidden(u0, 0, Math.min(at, at + sgn * 0.55), u1, h, Math.max(at, at + sgn * 0.55), 'wall', 'drift');
      } else {
        I.hidden(Math.min(at, at + sgn * 0.55), 0, u0, Math.max(at, at + sgn * 0.55), h, u1, 'wall', 'drift');
      }
    }
  }
}

function cottage(I, cx, cz, face, o = {}) {
  const len = o.len ?? 8;
  const dep = o.dep ?? 7;
  const wallH = o.wall ?? 4.5;
  const ridge = o.ridge ?? 7.8;
  const wallM = o.wallM ?? 'npGinger';
  const roofM = o.roofM ?? 'npGingerDark';
  const alongX = face === '+z' || face === '-z';
  const sx = alongX ? len : dep;
  const sz = alongX ? dep : len;
  const x0 = cx - sx / 2;
  const x1 = cx + sx / 2;
  const z0 = cz - sz / 2;
  const z1 = cz + sz / 2;
  I.box(wallM, x0, 0, z0, x1, wallH, z1, { kind: 'wall', name: 'cottage' });
  roof(I, roofM, cx, cz, alongX ? sx : sz, alongX ? sz : sx, wallH, ridge, { axis: alongX ? 'x' : 'z', over: 0.5, th: 0.3, n: 8 });
  /* The gable ends. */
  if (alongX) {
    for (const x of [x0, x1]) {
      gable(I, wallM, 'x', x + (x === x0 ? 0.15 : -0.15), 0.3, cz, sz / 2, wallH, ridge, 5);
    }
  } else {
    for (const z of [z0, z1]) {
      gable(I, wallM, 'z', z + (z === z0 ? 0.15 : -0.15), 0.3, cx, sx / 2, wallH, ridge, 5);
    }
  }
  /* The icing along the eaves and the corners. */
  const e = 0.06;
  I.paint('npIcing', x0 - e, wallH - 0.25, z0 - e, x1 + e, wallH, z1 + e);
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
    I.paint('npIcing', x - 0.15, 0, z - 0.15, x + 0.15, wallH, z + 0.15);
  }
  /* The door and the windows on the face. */
  const n = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[face];
  const fc = [cx + n[0] * sx / 2, cz + n[1] * sz / 2];
  const pane = (along, y0, y1, w, m, d = 0.08) => {
    if (alongX) {
      I.paint(m, fc[0] + along - w / 2, y0, fc[1] - d, fc[0] + along + w / 2, y1, fc[1] + d);
    } else {
      I.paint(m, fc[0] - d, y0, fc[1] + along - w / 2, fc[0] + d, y1, fc[1] + along + w / 2);
    }
  };
  /* A line along the face at height y from along a0 to a1, standing
   * `out` proud of it: a sill's roll of snow. */
  const along = (a0, a1, y, out, r, m) => {
    const p0 = alongX ? [fc[0] + a0, y, fc[1] + n[1] * out] : [fc[0] + n[0] * out, y, fc[1] + a0];
    const p1 = alongX ? [fc[0] + a1, y, fc[1] + n[1] * out] : [fc[0] + n[0] * out, y, fc[1] + a1];
    I.cyl(m, p0, p1, r, 7, null, true);
  };
  const trim = o.trimM ?? 'npIcing';
  const shut = o.shutterM ?? (wallM === 'npWhite' ? 'npGreen' : 'npRed');
  pane(0, 0, 2.3, 1.2, o.doorM ?? 'npRed');
  pane(0, 2.3, 2.45, 1.4, trim, 0.1);
  /* The door's panels and its knob, so the pen has something to draw. */
  pane(0, 0.25, 1.05, 0.8, o.doorPanelM ?? 'npGingerDark', 0.1);
  pane(0, 1.25, 2.05, 0.8, o.doorPanelM ?? 'npGingerDark', 0.1);
  pane(0.42, 1.1, 1.22, 0.12, 'npGold', 0.13);
  const wins = o.windows ?? [-2.3, 2.3];
  for (const wa of wins) {
    pane(wa, 1.4, 2.8, 1.2, 'npWindow');
    /* the frame's cross: four panes */
    pane(wa, 2.06, 2.14, 1.2, trim, 0.1);
    pane(wa, 1.4, 2.8, 0.08, trim, 0.1);
    pane(wa, 1.25, 1.4, 1.5, trim, 0.1);
    pane(wa, 2.8, 2.95, 1.5, trim, 0.1);
    /* shutters, folded back */
    pane(wa - 0.95, 1.35, 2.85, 0.55, shut, 0.12);
    pane(wa + 0.95, 1.35, 2.85, 0.55, shut, 0.12);
    /* snow on the sill */
    along(wa - 0.72, wa + 0.72, 1.36, 0.16, 0.1, 'npSnow');
  }
  /* HALF TIMBERING (Santa's house): the dark frame on the white, every
   * line of it one the pen inks. Posts between the openings, a rail at
   * the sills and one at the heads, on every side. */
  if (o.timber) {
    const T = o.timber;
    const tw = 0.22;
    const sides = alongX
      ? [['z', z1, x0, x1, face === '+z'], ['z', z0, x0, x1, face === '-z'], ['x', x0, z0, z1, false], ['x', x1, z0, z1, false]]
      : [['x', x1, z0, z1, face === '+x'], ['x', x0, z0, z1, face === '-x'], ['z', z0, x0, x1, false], ['z', z1, x0, x1, false]];
    for (const [ax, at, a0, a1, front] of sides) {
      const mid = (a0 + a1) / 2;
      const open = front ? [[-0.8, 0.8], ...wins.map((w) => [w - 1.3, w + 1.3])] : [];
      const box = (u0, y0, u1, y1) => {
        const d = 0.1;
        if (ax === 'z') {
          I.paint(T, u0, y0, at - d, u1, y1, at + d, true);
        } else {
          I.paint(T, at - d, y0, u0, at + d, y1, u1, true);
        }
      };
      const L = a1 - a0;
      const nPost = Math.max(2, Math.round(L / 1.8));
      for (let i = 1; i < nPost; i += 1) {
        const u = a0 + (i * L) / nPost;
        const rel = u - mid;
        if (open.some(([q0, q1]) => rel > q0 - tw && rel < q1 + tw)) {
          continue;
        }
        box(u - tw / 2, 0.3, u + tw / 2, wallH - 0.2);
      }
      box(a0, 0, a1, 0.35);
      for (const y of [1.15, 3.05]) {
        let u = a0;
        const cuts = open.map(([q0, q1]) => [mid + q0, mid + q1]).sort((p, q) => p[0] - q[0]);
        for (const [c0, c1] of cuts) {
          if (c0 > u) {
            box(u, y, c0, y + tw);
          }
          u = Math.max(u, c1);
        }
        if (u < a1) {
          box(u, y, a1, y + tw);
        }
      }
    }
  }
  /* Icing scallops under the eaves, all round: a comic's gingerbread. */
  if (o.scallops !== false) {
    const sc = 0.5;
    const ring = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
    I.dress(() => {
      for (const [ax0, az0, ax1, az1] of ring) {
        const L = Math.hypot(ax1 - ax0, az1 - az0);
        const k = Math.round(L / sc);
        const ox = az1 === az0 ? 0 : (ax0 === x0 ? -1 : 1);
        const oz = az1 === az0 ? (az0 === z0 ? -1 : 1) : 0;
        for (let i = 0; i < k; i += 1) {
          const t = (i + 0.5) / k;
          I.ball(trim, ax0 + (ax1 - ax0) * t + ox * 0.08, wallH - 0.32, az0 + (az1 - az0) * t + oz * 0.08, 0.2, 0.75, true);
        }
      }
    });
  }
  /* Snow drifted against the walls, round mounds the two bands shade,
   * and solid to their core. Not across the door. */
  drifts(I, x0, z0, x1, z1, alongX ? [fc[0] - 1.2, fc[0] + 1.2] : [fc[1] - 1.2, fc[1] + 1.2], face);
  /* Gumdrops along the ridge. */
  if (o.gumdrops !== false) {
    const cols = ['npRed', 'npGreen', 'npGold', 'npPink'];
    const L = alongX ? sx : sz;
    for (let i = 0; i < 5; i += 1) {
      const a = -L / 2 + 0.8 + (i * (L - 1.6)) / 4;
      const [gx, gz] = alongX ? [cx + a, cz] : [cx, cz + a];
      I.dress(() => I.ball(cols[i % 4], gx, ridge + 0.55, gz, 0.32, 0.8));
    }
  }
}

function village(I) {
  /* The square's tree: big, lit, a star on top. Its canopy is solid. */
  const { x, z } = SQUARE;
  const r = rng(5);
  const H = 22;
  I.post('npBark', x, z, 0, 3, 0.7, { kind: 'tree', name: 'square tree trunk' });
  for (let k = 0; k < 5; k += 1) {
    const rk = 8 * (1 - 0.18 * k);
    const base = 2 + k * 3.8;
    const th = k === 4 ? 6.5 : 5.2;
    I.cone(k % 2 ? 'npFirDark' : 'npFir', x, base, z, rk, th, 18);
    I.cone('npSnowTip', x, base + th * 0.45, z, rk * 0.6, th * 0.58, 18);
    /* Baubles on the tier's hem, big enough to read across the square. */
    const nb = 7 - k;
    for (let b = 0; b < nb; b += 1) {
      const a = (b / nb) * Math.PI * 2 + k * 0.7;
      const rr = rk * 0.78;
      I.ball(b % 2 ? 'npRed' : 'npGold', x + rr * Math.cos(a), base + th * 0.12, z + rr * Math.sin(a), 0.45, 1, true);
    }
    /* The lowest tier's solid stands on its base, as a fir's canopy does
     * (see fir). Its foot hung 3.8 m under it, 1.8 m into the snow, a dome
     * 3.5 m round the trunk at the ground under branches drawn at 2 m. So
     * it is a ball on the old capsule's upper end with its foot on the
     * base, inside the old capsule. The tiers above stand in the tier
     * under them, which is drawn. */
    const cr = k === 0 ? Math.min(rk * 0.55, th * 0.5) : rk * 0.55;
    const c0 = k === 0 ? base + cr : base + 0.6;
    I.post('npFir', x, z, c0, base + th * 0.5, cr, { kind: 'canopy', name: 'square tree', draw: false });
  }
  I.ball('npStar', x, H + 1.0, z, 1.0, 1);
  I.post('npStar', x, z, H, H + 1.8, 0.8, { kind: 'pole', name: 'star', draw: false });
  /* Garlands of lights spiralling down it. */
  I.dress(() => {
    for (let i = 0; i < 140; i += 1) {
      const t = i / 140;
      const a = t * Math.PI * 2 * 4.5;
      const y = H - 1 - t * (H - 3.5);
      const rr = 1.0 + (H - y) * 0.36;
      I.ball(BULBS[i % 4], x + rr * Math.cos(a), y, z + rr * Math.sin(a), 0.22, 1, true);
    }
    void r;
  });
  /* The square's cobbles, a disc of stone paint. */
  const ring = [];
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    ring.push([x + 26 * Math.cos(a), z + 26 * Math.sin(a)]);
  }
  I.poly('npStone', 'npStone', ring, 0, 0.03);
  /* The North Pole marker: a striped pole with a gold ball, between the
   * hall's doors and the tree. */
  const m = MARKER;
  candyPost(I, m.x, m.z, 0, m.h, m.r, 0.5);
  I.ball('npGold', m.x, m.h + 1.0, m.z, 1.1, 1);
  I.post('npGold', m.x, m.z, m.h + 0.4, m.h + 1.6, 1.0, { kind: 'wall', name: 'pole ball', draw: false });
  /* The cottages round the square, facing in. */
  cottage(I, -40, 30, '+x');
  cottage(I, 40, 30, '-x', { wallM: 'npWhite', roofM: 'npRed', doorM: 'npGreen' });
  cottage(I, -26, 60, '-z', { wallM: 'npWhite', roofM: 'npGreen' });
  cottage(I, 26, 60, '-z');
  cottage(I, 0, 70, '-z', { wallM: 'npWhite', roofM: 'npRed', doorM: 'npGreen' });
  cottage(I, -40, 2, '+x', { len: 7, dep: 6 });
  cottage(I, 40, 2, '-x', { len: 7, dep: 6, wallM: 'npWhite', roofM: 'npGreen' });
  /* Lamp posts round the square, and lights from post to post. */
  const posts = [];
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const px = x + 24 * Math.cos(a);
    const pz = z + 24 * Math.sin(a);
    posts.push([px, pz]);
    I.post('npIron', px, pz, 0, 4.2, 0.12, { kind: 'pole', name: 'lamp post' });
    /* A lantern, not a box: an iron base, a glass that tapers out, a
     * pointed iron cap and a ring on top, and snow on the cap. */
    I.box('npWindow', px - 0.26, 4.25, pz - 0.26, px + 0.26, 4.9, pz + 0.26, { kind: 'wall', name: 'lantern' });
    I.paint('npIron', px - 0.32, 4.15, pz - 0.32, px + 0.32, 4.27, pz + 0.32);
    for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      I.paint('npIron', px + ex * 0.27 - 0.03, 4.25, pz + ez * 0.27 - 0.03, px + ex * 0.27 + 0.03, 4.9, pz + ez * 0.27 + 0.03);
    }
    I.cone('npIron', px, 4.9, pz, 0.44, 0.42, 4);
    I.cone('npSnow', px, 5.02, pz, 0.34, 0.34, 8, true);
    I.cyl('npIron', [px, 5.28, pz - 0.03], [px, 5.28, pz + 0.03], 0.09, 8, null, true);
  }
  for (let i = 0; i < posts.length; i += 1) {
    const a = posts[i];
    const b = posts[(i + 1) % posts.length];
    lights(I, [a[0], 4.6, a[1]], [b[0], 4.6, b[1]], 0.9, 1.0, 0.13);
  }
  /* Lights from the square to the hall's doors. */
  lights(I, [-8, 4.6, 6], hallAt(-1.6, 3.6, HALL.lz + 0.2), 1.2, 1.0, 0.13);
  lights(I, [8, 4.6, 6], hallAt(1.6, 3.6, HALL.lz + 0.2), 1.2, 1.0, 0.13);
}

/* Santa's house, west of the square: bigger, a porch you can fly under, a
 * chimney that smokes; and his sleigh shed, open fronted. */
export const SANTA = { x: -78, z: 10 };
function santasHouse(I) {
  const { x, z } = SANTA;
  cottage(I, x, z, '+x', { len: 16, dep: 11, wall: 6, ridge: 10.5, wallM: 'npCream', roofM: 'npRed', doorM: 'npGreen', gumdrops: false, timber: 'npBeam', trimM: 'npWhite', shutterM: 'npGreen', doorPanelM: 'npGreenDark', windows: [-5, -2.4, 2.4, 5], scallops: false });
  /* The porch: a roof on four posts in front of the door. */
  const px0 = x + 5.5;
  const px1 = x + 9.5;
  for (const pz of [z - 5, z + 5]) {
    for (const ppx of [px1]) {
      I.post('npCandyWhite', ppx, pz, 0, 3.8, 0.18, { kind: 'pole', name: 'porch post' });
    }
  }
  I.box('npRed', px0, 3.8, z - 5.4, px1 + 0.3, 4.2, z + 5.4, { kind: 'wall', name: 'porch roof' });
  I.paint('npRoofSnow', px0, 4.2, z - 5.4, px1 + 0.3, 4.45, z + 5.4);
  lights(I, [px1 + 0.3, 3.7, z - 5.4], [px1 + 0.3, 3.7, z + 5.4], 0.4, 0.7, 0.13);
  /* The chimney, closed. */
  I.box('npBrick', x - 3, 0, z - 6.2, x - 1, 13.5, z - 5.5, { kind: 'wall', name: 'chimney' });
  I.box('npBrick', x - 3, 9, z - 5.5, x - 1, 13.5, z - 3.5, { kind: 'wall', name: 'chimney' });
  I.paint('npRoofSnow', x - 3.1, 13.5, z - 6.3, x - 0.9, 13.75, z - 3.4);
  /* The sleigh shed, north of the house, open to the south. */
  const sx = x;
  const sz = z - 26;
  I.box('npTimber', sx - 7, 0, sz - 5, sx + 7, 5, sz - 4.6, { kind: 'wall', name: 'shed' });
  I.box('npTimber', sx - 7, 0, sz - 5, sx - 6.6, 5, sz + 4, { kind: 'wall', name: 'shed' });
  I.box('npTimber', sx + 6.6, 0, sz - 5, sx + 7, 5, sz + 4, { kind: 'wall', name: 'shed' });
  roof(I, 'npGreen', sx, sz - 0.5, 14, 9, 5, 7.5, { axis: 'x', over: 0.5, th: 0.3, n: 8 });
  for (const gx of [sx - 6.8, sx + 6.8]) {
    gable(I, 'npTimber', 'x', gx, 0.4, sz - 0.5, 4.5, 5, 7.5, 5);
  }
  for (const gx of [sx - 6.8, sx + 6.8]) {
    I.post('npTimberDark', gx, sz + 4, 0, 5, 0.2, { kind: 'pole', name: 'shed post' });
  }
}

/* The reindeer stable, east of the square: open to the south, stalls,
 * a hay loft along the back. */
export const STABLE = { x: 80, z: 6, len: 24, dep: 10, wall: 5, ridge: 8, loft: 3.4 };
function stable(I) {
  const { x, z, len, dep, wall, ridge, loft: ly } = STABLE;
  const x0 = x - len / 2;
  const x1 = x + len / 2;
  const z0 = z - dep / 2;
  const z1 = z + dep / 2;
  I.box('npTimber', x0, 0, z0, x1, wall, z0 + 0.4, { kind: 'wall', name: 'stable back' });
  I.box('npTimber', x0, 0, z0, x0 + 0.4, wall, z1, { kind: 'wall', name: 'stable end' });
  I.box('npTimber', x1 - 0.4, 0, z0, x1, wall, z1, { kind: 'wall', name: 'stable end' });
  for (let i = 1; i < 6; i += 1) {
    const px = x0 + (i * len) / 6;
    I.post('npTimberDark', px, z1 - 0.2, 0, wall, 0.18, { kind: 'pole', name: 'stable post' });
    I.box('npTimberDark', px - 0.1, 0, z0 + 0.4, px + 0.1, 1.5, z0 + 5.0, { kind: 'wall', name: 'stall' });
  }
  I.box('npBeam', x0, wall - 0.4, z1 - 0.4, x1, wall, z1, { kind: 'wall', name: 'stable beam' });
  /* The hay loft: a floor over the back half, hay on it. */
  I.box('npTimber', x0 + 0.4, ly, z0 + 0.4, x1 - 0.4, ly + 0.2, z0 + 4.6, { kind: 'wall', name: 'loft floor' });
  for (let i = 0; i < 7; i += 1) {
    const hx = x0 + 2 + i * 3.1;
    I.box('npHay', hx, ly + 0.2, z0 + 0.6, hx + 1.8, ly + 1.1, z0 + 2.0, { kind: 'wall', name: 'bale' });
  }
  roof(I, 'npRed', x, z, len, dep, wall, ridge, { axis: 'x', over: 0.6, th: 0.3, n: 8 });
  for (const gx of [x0 + 0.2, x1 - 0.2]) {
    gable(I, 'npTimber', 'x', gx, 0.4, z, dep / 2, wall, ridge, 5);
  }
  /* Battens on the back and the ends, outside, for the pen; twine on the
   * bales; drifts along the back and the ends. */
  for (let bx = x0 + 0.8; bx < x1 - 0.4; bx += 0.85) {
    I.paint('npTimberDark', bx - 0.06, 0.2, z0 - 0.04, bx + 0.06, wall - 0.1, z0, true);
  }
  for (const [ex, sg] of [[x0, -1], [x1, 1]]) {
    for (let bz = z0 + 0.8; bz < z1 - 0.4; bz += 0.85) {
      I.paint('npTimberDark', ex + (sg > 0 ? 0 : -0.04), 0.2, bz - 0.06, ex + (sg > 0 ? 0.04 : 0), wall - 0.1, bz + 0.06, true);
    }
  }
  for (let i = 0; i < 7; i += 1) {
    const hx = x0 + 2 + i * 3.1;
    for (const tw of [0.5, 1.3]) {
      I.paint('npTimberDark', hx + tw - 0.04, ly + 0.2, z0 + 0.58, hx + tw + 0.04, ly + 1.12, z0 + 2.02, true);
    }
  }
  drifts(I, x0, z0, x1, z1, null, null, [['+z', x0, x1]]);
  lights(I, [x0, wall - 0.3, z1 + 0.2], [x1, wall - 0.3, z1 + 0.2], 0.5, 1.0, 0.13);
  /* The reindeer at home, one a stall. */
  for (let i = 0; i < 6; i += 1) {
    const rx = x0 + (i + 0.5) * (len / 6);
    reindeerModel(I, rx, z0 + 3.6, 'z');
  }
}

/* A reindeer standing, as parts: body, neck, head, legs, antlers. Solid
 * where it is big enough to hit. `axis` the way it faces. */
function reindeerModel(I, x, z, axis) {
  const b = (ax0, ay0, az0, ax1, ay1, az1, m, solid = true) => {
    const [x0, z0, x1, z1] = axis === 'x' ? [x + ax0, z + az0, x + ax1, z + az1] : [x + az0, z + ax0, x + az1, z + ax1];
    I.box(m, x0, ay0, z0, x1, ay1, z1, { kind: 'wall', name: 'reindeer', solid });
  };
  b(-0.8, 0.9, -0.3, 0.8, 1.5, 0.3, 'npGingerDark');
  b(0.6, 1.4, -0.18, 1.0, 2.1, 0.18, 'npGingerDark');
  b(0.8, 2.0, -0.17, 1.4, 2.35, 0.17, 'npGinger');
  b(-0.6, 1.3, -0.31, -0.2, 1.5, 0.31, 'npIcing', false);
  for (const [lx, lz] of [[-0.6, -0.2], [-0.6, 0.2], [0.55, -0.2], [0.55, 0.2]]) {
    b(lx - 0.08, 0, lz - 0.08, lx + 0.08, 0.9, lz + 0.08, 'npGingerDark');
  }
  for (const s of [-1, 1]) {
    b(0.85, 2.35, s * 0.1, 0.95, 2.9, s * 0.18, 'npCream', false);
    b(0.6, 2.75, s * 0.12, 0.95, 2.82, s * 0.45, 'npCream', false);
  }
}

/* ------------------------------------------------------------------ */
/* The open snowfield                                                  */
/* ------------------------------------------------------------------ */

/* An ellipse's points. */
function ellipse(cx, cz, rx, rz, n) {
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    out.push([cx + rx * Math.cos(a), cz + rz * Math.sin(a)]);
  }
  return out;
}

/* The ice rink, south west: the ice, its boards, and lit arches over it,
 * the trainer's loop. */
export const RINK = { x: -60, z: 78, rx: 24, rz: 14 };
function rink(I) {
  const { x, z, rx, rz } = RINK;
  I.poly('npRinkIce', 'npWhite', ellipse(x, z, rx, rz, 32), 0, 0.05);
  const ring = ellipse(x, z, rx + 0.4, rz + 0.4, 32);
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    /* A gate in the boards at the west end. */
    if (i === 16) {
      continue;
    }
    I.cap(i % 2 ? 'npRed' : 'npWhite', [a[0], 0.55, a[1]], [b[0], 0.55, b[1]], 0.3, { kind: 'wall', name: 'boards' });
  }
  /* Five arches across the rink's long axis. */
  for (let i = 0; i < 5; i += 1) {
    const ax = x - 16 + i * 8;
    const half = rz * Math.sqrt(Math.max(0, 1 - ((ax - x) / rx) ** 2)) * 0.8;
    const h = 7;
    const pts = [];
    for (let k = 0; k <= 8; k += 1) {
      const t = k / 8;
      const a = Math.PI * t;
      pts.push([ax, h - 3 + 3 * Math.sin(a), z - half * Math.cos(a)]);
    }
    I.post('npWhite', ax, z - half, 0, h - 3, 0.25, { kind: 'pole', name: 'arch leg' });
    I.post('npWhite', ax, z + half, 0, h - 3, 0.25, { kind: 'pole', name: 'arch leg' });
    for (let k = 0; k < 8; k += 1) {
      I.cap('npWhite', pts[k], pts[k + 1], 0.22, { kind: 'pole', name: 'arch' });
      lights(I, [pts[k][0], pts[k][1] - 0.3, pts[k][2]], [pts[k + 1][0], pts[k + 1][1] - 0.3, pts[k + 1][2]], 0.05, 0.5, 0.15);
    }
  }
}

/* The candy cane forest, south east: a row of candy cane arches through
 * dense firs. */
export const CANES = { x: 75, z0: 50, n: 7, step: 11, half: 3.2, h: 6.5 };
function candyForest(I, r) {
  const { x, z0, n, step, half, h } = CANES;
  for (let i = 0; i < n; i += 1) {
    const z = z0 + i * step;
    const ax = x + (i % 2 ? 4 : -4);
    candyPost(I, ax - half, z, 0, h, 0.4);
    candyPost(I, ax + half, z, 0, h, 0.4);
    const pts = [];
    for (let k = 0; k <= 8; k += 1) {
      const a = Math.PI * (k / 8);
      pts.push([ax - half * Math.cos(a), h + half * 0.7 * Math.sin(a), z]);
    }
    candyCurve(I, pts, 0.4);
  }
  /* The firs round it, thick, the lane between kept open. */
  for (let fz = 35; fz < 140; fz += 6) {
    for (let fx = 45; fx < 120; fx += 6) {
      const px = fx + r.range(0, 6);
      const pz = fz + r.range(0, 6);
      if (Math.abs(px - x) < 13) {
        continue;
      }
      fir(I, px, pz, r.range(9, 15), r);
    }
  }
}

/* The frozen lake, west: the ice, three ice arches and a pressure ridge. */
export const LAKE = { x: -140, z: -30, rx: 46, rz: 32 };
export const ICE_ARCHES = [
  { x: -158, z: -40, span: 11, h: 7 },
  { x: -138, z: -24, span: 12, h: 8 },
  { x: -118, z: -38, span: 10, h: 6 },
];
function lake(I) {
  const { x, z, rx, rz } = LAKE;
  I.poly('npLakeIce', 'npIceDeep', ellipse(x, z, rx, rz, 40), -0.2, 0.04);
  /* A ROUND ARCH OF ICE, not posts and a lintel: two legs that spring
   * into a half ring, extruded through the arch's depth, a cap of snow on
   * its crown. Solid as the legs and a box for every twenty fourth of the ring,
   * each to that segment's corners, which keep out of the opening the
   * gap names (ICE ARCH in poleGaps): the legs spring at h - 1.5. */
  for (const a of ICE_ARCHES) {
    const hs = a.span / 2;
    const T = 2.6;
    const ys = a.h - 1.5;
    const N = 16;
    const ring = (r0, r1, f0, f1, lift = 0) => {
      const pts = [];
      for (let i = 0; i <= N; i += 1) {
        const t = Math.PI * (f0 + (f1 - f0) * (i / N));
        pts.push([a.x + r1 * Math.cos(t), ys + lift + r1 * Math.sin(t)]);
      }
      for (let i = N; i >= 0; i -= 1) {
        const t = Math.PI * (f0 + (f1 - f0) * (i / N));
        pts.push([a.x + r0 * Math.cos(t), ys + lift + r0 * Math.sin(t)]);
      }
      return pts;
    };
    I.prism('npIce', 'z', ring(hs, hs + T, 0, 1), a.z - 2, a.z + 2);
    I.prism('npSnow', 'z', ring(hs + T - 0.05, hs + T + 0.45, 0.22, 0.78), a.z - 2.15, a.z + 2.15);
    I.box('npIce', a.x - hs - T, 0, a.z - 2, a.x - hs, ys, a.z + 2, { kind: 'wall', name: 'ice leg' });
    I.box('npIce', a.x + hs, 0, a.z - 2, a.x + hs + T, ys, a.z + 2, { kind: 'wall', name: 'ice leg' });
    const K = 24;
    for (let i = 0; i < K; i += 1) {
      const t0 = Math.PI * (i / K);
      const t1 = Math.PI * ((i + 1) / K);
      const xs = [hs * Math.cos(t0), hs * Math.cos(t1), (hs + T) * Math.cos(t0), (hs + T) * Math.cos(t1)];
      const yv = [hs * Math.sin(t0), hs * Math.sin(t1), (hs + T) * Math.sin(t0), (hs + T) * Math.sin(t1)];
      /* the inner arc's chord is inside the drawn ring, so the box starts
       * there: from the higher of its two inner corners on the inside. */
      const inner = Math.min(hs * Math.sin(t0), hs * Math.sin(t1));
      const y0 = i === 0 || i === K - 1 ? 0 : inner;
      I.hidden(a.x + Math.min(...xs) * 0.98, ys + y0, a.z - 2, a.x + Math.max(...xs) * 0.98, ys + Math.max(...yv), a.z + 2, 'wall', 'ice arch');
    }
  }
  /* The pressure ridge: shards of lake ice shoved up in a line, leaning
   * every way, drawn like the ridge's crystals and solid as a post in
   * each. */
  const r = rng(12);
  for (let i = 0; i < 22; i += 1) {
    const px = x - 30 + i * 2.7 + r.range(-0.6, 0.6);
    const pz = z + 18 + r.range(-1.5, 1.5);
    const h = r.range(1.2, 3.4);
    const rad = r.range(0.8, 1.3);
    const m = i % 3 ? 'npIce' : 'npIceDeep';
    const top = [px + r.range(-0.8, 0.8), h, pz + r.range(-0.8, 0.8)];
    I.cyl(m, [px, 0, pz], top, rad, 5, rad * 0.6);
    I.cone(m, top[0], top[1], top[2], rad * 0.6, rad * 1.3, 5);
    I.post(m, (px + top[0]) / 2, (pz + top[2]) / 2, 0, h + rad * 0.5, rad * 0.75, { kind: 'wall', name: 'ice shard', draw: false });
  }
}

/* The sleigh runway, east: a long strip, lights down each side and five
 * hoops over it. */
export const RUNWAY = { x: 150, z0: -90, z1: 90, half: 9 };
export const HOOPS = [-60, -30, 0, 30, 60];
function runway(I) {
  const { x, z0, z1, half } = RUNWAY;
  I.paint('npStone', x - half, 0, z0, x + half, 0.03, z1);
  I.paint('npWhite', x - 0.3, 0.03, z0, x + 0.3, 0.05, z1, true);
  for (let z = z0; z <= z1; z += 6) {
    for (const s of [-1, 1]) {
      I.post('npIron', x + s * (half + 0.5), z, 0, 0.6, 0.08, { kind: 'pole', name: 'runway light' });
      I.paint(s > 0 ? 'npBulbGreen' : 'npBulbRed', x + s * (half + 0.5) - 0.18, 0.6, z - 0.18, x + s * (half + 0.5) + 0.18, 0.9, z + 0.18);
    }
  }
  /* The hoops: a ring of capsules on two legs, standing across the run. */
  const R = 6;
  const cy = 9;
  for (const hz of HOOPS) {
    const pts = [];
    for (let k = 0; k <= 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      pts.push([x + R * Math.cos(a), cy + R * Math.sin(a), hz]);
    }
    for (let k = 0; k < 16; k += 1) {
      I.cap(k % 2 ? 'npRed' : 'npGold', pts[k], pts[k + 1], 0.3, { kind: 'pole', name: 'hoop' });
    }
    I.post('npIron', x - R, hz, 0, cy, 0.2, { kind: 'pole', name: 'hoop leg' });
    I.post('npIron', x + R, hz, 0, cy, 0.2, { kind: 'pole', name: 'hoop leg' });
  }
}

/* The ice ridge along the north edge, cut through by a gorge with an ice
 * bridge over it; the weather station on its top. */
export const RIDGE = { z0: -150, z1: -215, gorge: [30, 46], bridge: [13, 17] };
function ridge(I) {
  const { z0, z1, gorge } = RIDGE;
  const r = rng(44);
  /*
   * Three ranks of ice peaks, each a jagged skyline profile extruded from
   * the back of the plot to its own face: the front rank lowest, the back
   * one highest, so the ridge reads as mountains of ice and not a wall.
   * Each rank is solid as boxes 5 m wide, each to the profile's mean over
   * its width, so nothing solid stands far over what is drawn.
   */
  const ranks = [
    { front: z0, base: 20, amp: 12, m: 'npIce', snow: 'npSnow' },
    { front: z0 - 14, base: 34, amp: 16, m: 'npIceDeep', snow: 'npSnow' },
    { front: z0 - 30, base: 52, amp: 22, m: 'npIceBlue', snow: 'npSnow' },
  ];
  ranks.forEach((k, n) => {
    const sides = n === 0 ? [[-215, gorge[0]], [gorge[1], 215]] : [[-215, 215]];
    for (const [a0, a1] of sides) {
      const pts = [];
      const step = 5;
      for (let x = a0; x <= a1 + 1e-6; x += step) {
        const peak = Math.abs(Math.sin(x * 0.045 + n * 1.7)) * k.amp + r.range(-3, 3);
        const fall = 1;
        pts.push([x, k.base * (0.55 + 0.45 * fall) + peak * fall]);
      }
      const prof = [[a0, 0], ...pts, [a1, 0]];
      I.prism(k.m, 'z', prof, z1, k.front);
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const top = (pts[i][1] + pts[i + 1][1]) / 2;
        I.hidden(pts[i][0], 0, z1, pts[i + 1][0], top, k.front, 'wall', 'ice ridge');
      }
      /* Snow on the peaks: the same skyline, a cap a few metres deep set a
       * hand in front of the face. */
      const cap = [...pts.map(([x, y]) => [x, y + 0.4]), ...[...pts].reverse().map(([x, y]) => [x, y - 3.5 - r.range(0, 2)])];
      I.prism(k.snow, 'z', cap, z1, k.front + 0.3);
      /* The cornice: snow rolled over the front edge of the skyline, a
       * round lip the two bands shade light on top and dark beneath. */
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        I.cyl(k.snow, [ax, ay - 0.6, k.front + 0.5], [bx, by - 0.6, k.front + 0.5], 1.1, 7, null, n > 0);
      }
      /* ICE SHARDS, the front rank only. The owner, 2026-12-06: the first
       * mock up's ridge was "poly world". A manga page draws an ice cliff
       * as a crowd of crystals, each a few flat faces that the two band
       * ramp puts in light or shade and the pen outlines, leaning out of
       * the mass. Each is a tapering five sided column with a point, close
       * enough to the next that no gap shows between them, and solid as a
       * post inside it. */
      if (n === 0) {
        const at = (x) => {
          for (let i = 0; i + 1 < pts.length; i += 1) {
            if (x >= pts[i][0] && x <= pts[i + 1][0]) {
              const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
              return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
            }
          }
          return pts[pts.length - 1][1];
        };
        for (let x = a0 + 2.5; x < a1 - 2; x += r.range(2.6, 4.2)) {
          const rad = r.range(2.2, 3.4);
          if (x + rad > gorge[0] - 1 && x - rad < gorge[1] + 1) {
            continue;
          }
          const h = at(x) * r.range(0.72, 1.0);
          const zc = k.front + r.range(0.4, 1.8);
          const lean = r.range(-1.2, 1.2);
          const m = r.chance(0.5) ? 'npIce' : 'npIceDeep';
          const top = [x + lean, h, zc + r.range(0.2, 1.2)];
          I.cyl(m, [x, 0, zc], top, rad, 5, rad * 0.62);
          const tip = rad * r.range(1.4, 2.2);
          I.cone(m, top[0], top[1], top[2], rad * 0.62, tip, 5);
          /* a snow cap on the shoulder of the tallest */
          if (h > 14) {
            I.cone('npSnowTip', top[0], top[1] + tip * 0.25, top[2], rad * 0.5, tip * 0.5, 10, true);
          }
          I.post(m, x + lean * 0.5, zc, 0, h + tip * 0.3, rad * 0.7, { kind: 'wall', name: 'ice shard', draw: false });
        }
      }
    }
  });
  /* The bridge over the gorge, in the front rank. */
  I.box('npIceDeep', gorge[0] - 2, RIDGE.bridge[0], -160, gorge[1] + 2, RIDGE.bridge[1], -153, { kind: 'wall', name: 'ice bridge' });
  I.paint('npSnow', gorge[0] - 2, RIDGE.bridge[1], -160, gorge[1] + 2, RIDGE.bridge[1] + 0.5, -153);
  /* The gorge's floor of blue ice, so the cut reads as a cut. */
  I.paint('npIceDeep', gorge[0], 0, z1, gorge[1], 0.05, z0);
  /* The weather station, on a shelf of the front rank: a hut and a
   * lattice mast. */
  const wsx = -120;
  const wsz = z0 + 6;
  const top = 0;
  I.box('npRed', wsx - 3, top, wsz - 2.5, wsx + 3, top + 4, wsz + 2.5, { kind: 'wall', name: 'station hut' });
  I.paint('npRoofSnow', wsx - 3.2, top + 4, wsz - 2.7, wsx + 3.2, top + 4.4, wsz + 2.7);
  I.paint('npWindow', wsx - 1, top + 1.2, wsz + 2.5, wsx + 1, top + 2.6, wsz + 2.6);
  const mx = wsx + 8;
  const legs = [[mx - 1.6, wsz - 1.6], [mx + 1.6, wsz - 1.6], [mx + 1.6, wsz + 1.6], [mx - 1.6, wsz + 1.6]];
  const mh = 30;
  for (const [lx, lz] of legs) {
    I.cap('npSteel', [lx, top, lz], [mx + (lx - mx) * 0.25, top + mh, wsz + (lz - wsz) * 0.25], 0.12, { kind: 'pole', name: 'mast' });
  }
  for (let y = 6; y < mh; y += 6) {
    const t = y / mh;
    const q = legs.map(([lx, lz]) => [lx + (mx - lx) * 0.75 * t, y, lz + (wsz - lz) * 0.75 * t]);
    for (let i = 0; i < 4; i += 1) {
      I.cap('npSteel', q[i], q[(i + 1) % 4], 0.07, { kind: 'pole', name: 'mast brace' });
    }
  }
  I.ball('npBulbRed', mx, top + mh + 0.5, wsz, 0.4, 1);
}

/* Fir belts round the edges, thick enough that the gaps are lines. */
function forest(I, r) {
  const inside = (x, z) => {
    if (Math.hypot(x - SQUARE.x, z - SQUARE.z) < 50) return true;
    if (Math.abs(x - HALL.x) < 45 && z > HALL.z - 32 && z < HALL.z + 30) return true;
    if (Math.abs(x - RUNWAY.x) < 18) return true;
    if (((x - LAKE.x) / (LAKE.rx + 6)) ** 2 + ((z - LAKE.z) / (LAKE.rz + 6)) ** 2 < 1) return true;
    if (((x - RINK.x) / (RINK.rx + 8)) ** 2 + ((z - RINK.z) / (RINK.rz + 8)) ** 2 < 1) return true;
    if (Math.abs(x - SANTA.x) < 20 && z > SANTA.z - 36 && z < SANTA.z + 12) return true;
    if (Math.abs(x - STABLE.x) < 20 && Math.abs(z - STABLE.z) < 12) return true;
    if (x > 40 && x < 125 && z > 30) return true;
    return z < RIDGE.z0 + 6;
  };
  /* The belts: the west edge, the south edge and the clumps between. */
  const belts = [
    { x0: -215, x1: -180, z0: -140, z1: 210 },
    { x0: -175, x1: 200, z0: 150, z1: 210 },
    { x0: -110, x1: -55, z0: -130, z1: -70 },
    { x0: 60, x1: 125, z0: -140, z1: -70 },
    { x0: -25, x1: 25, z0: 100, z1: 145 },
    { x0: 175, x1: 215, z0: -140, z1: 150 },
  ];
  const step = 6.5;
  for (const b of belts) {
    for (let z = b.z0; z < b.z1; z += step) {
      for (let x = b.x0; x < b.x1; x += step) {
        const fx = x + r.range(0, step);
        const fz = z + r.range(0, step);
        if (inside(fx, fz) || r.chance(0.18)) {
          continue;
        }
        fir(I, fx, fz, r.range(8, 16), r);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* The map                                                             */
/* ------------------------------------------------------------------ */

let LAYOUT = null;
/* ------------------------------------------------------------------ */
/* The partners' boards                                                */
/* ------------------------------------------------------------------ */

/*
 * THE VILLAGE NOTICE BOARDS the partners' signs hang on, as Hyoura
 * Island's harbour boards (../arctic/plan.js): round the square outside the
 * lamp ring, facing in, a timber frame with a snow cap on two legs a craft
 * can fly between. Each { x, z, face }, `face` the way its sign looks. In
 * the Steam edition, which shows no partner, they are plain boards.
 */
const BOARD = { w: 5.2, h: 2.6, t: 0.3, lift: 2.4 };
const BOARDS = [
  { x: -31, z: 18, face: '+x' }, { x: -31, z: 42, face: '+x' },
  { x: 31, z: 18, face: '-x' }, { x: 31, z: 42, face: '-x' },
  { x: -16, z: 2, face: '+z' }, { x: 16, z: 2, face: '+z' },
  { x: -13, z: 57, face: '-z' }, { x: 13, z: 57, face: '-z' },
];

function noticeBoards(I) {
  for (const b of BOARDS) {
    const alongZ = b.face === '-x' || b.face === '+x';
    const hw = BOARD.w / 2;
    const ht = BOARD.t / 2;
    const [x0, x1, z0, z1] = alongZ ? [b.x - ht, b.x + ht, b.z - hw, b.z + hw] : [b.x - hw, b.x + hw, b.z - ht, b.z + ht];
    const y0 = BOARD.lift;
    I.box('npCream', x0, y0, z0, x1, y0 + BOARD.h, z1, { kind: 'wall', name: 'notice board' });
    I.deco('npTimberDark', x0 - 0.08, y0 - 0.1, z0 - 0.08, x1 + 0.08, y0, z1 + 0.08);
    I.deco('npTimberDark', x0 - 0.08, y0 + BOARD.h, z0 - 0.08, x1 + 0.08, y0 + BOARD.h + 0.12, z1 + 0.08);
    /* a little pitched roof with snow on it */
    roof(I, 'npRed', b.x, b.z, BOARD.w + 0.4, 0.9, y0 + BOARD.h + 0.12, y0 + BOARD.h + 0.6, { axis: alongZ ? 'z' : 'x', over: 0.15, th: 0.1, n: 2, ice: 0.5 });
    for (const sd of [-1, 1]) {
      const [px, pz] = alongZ ? [b.x, b.z + sd * (hw - 0.4)] : [b.x + sd * (hw - 0.4), b.z];
      I.post('npTimberDark', px, pz, 0, y0, 0.14, { kind: 'pole', name: 'board leg' });
    }
  }
}

/* The brands that show on this map, partners first, as the roster lists. */
export const BRANDS = [...PARTNERS, ...MAP_ONLY_PARTNERS, ...PATRON_MAP_BRANDS].filter((p) => shownOn(p, 'northpole'));

/* Konex Drone's one hidden sign: on the hall's west wall inside, low under
 * the wainscot rail, between the front end of the gift racks and the mail
 * room's partition, facing the aisle. 13 cm off the wall's face, which
 * clears the lining's joints by 3 cm. It first stood in front of the west
 * window, in the air, which check:northpole caught. */
export const HIDDEN_KONEX = (() => {
  const [x, y, z] = hallAt(-HALL.lx + HALL.t / 2, 0.65, 2.05);
  return { p: [x + 0.13, y, z], n: [1, 0, 0], w: 2.4 };
})();

/* Each brand's sign on its board's face, as the pipeline's markSpots take
 * them, and the hidden one. */
export function poleMarkSpots(allowed = () => true) {
  const spots = BRANDS.filter((b) => b.slug !== 'konexdrone' && allowed(b.slug)).slice(0, BOARDS.length).map((brand, i) => {
    const b = BOARDS[i];
    const out = { '-x': [-1, 0, 0], '+x': [1, 0, 0], '-z': [0, 0, -1], '+z': [0, 0, 1] }[b.face];
    const ht = BOARD.t / 2;
    const x = b.x + out[0] * ht * 1.2;
    const z = b.z + out[2] * ht * 1.2;
    const y = BOARD.lift + BOARD.h / 2;
    const w = Math.min(BOARD.w - 0.5, (BOARD.h - 0.3) * signAspect(brand));
    return { slug: brand.slug, p: [x, y, z], n: out, up: [0, 1, 0], w, chunk: chunkOf(x, z) };
  });
  const konex = BRANDS.find((b) => b.slug === 'konexdrone');
  if (konex && allowed(konex.slug)) {
    const { p, n, w } = HIDDEN_KONEX;
    spots.push({ slug: konex.slug, key: 'northpole#konexdrone~hidden', p: [...p], n: [...n], up: [0, 1, 0], w, chunk: 'npHallIn' });
  }
  return spots;
}

export function poleLayout() {
  if (LAYOUT) {
    return LAYOUT;
  }
  const I = new Pole();
  const r = rng(2026);
  toyHall(I);
  village(I);
  noticeBoards(I);
  santasHouse(I);
  stable(I);
  rink(I);
  candyForest(I, r);
  lake(I);
  runway(I);
  ridge(I);
  forest(I, r);
  LAYOUT = { parts: [...I.P.list], I };
  return LAYOUT;
}

/* Where the pilot starts: in the square by the marker, facing north at the
 * hall's open doors. */
export const SPAWN = { x: 0, z: 14, y: 0, deg: 90 };

/* Where a whoop starts, the owner's whoop scale's own: inside the hall,
 * by the door, facing the tree. */
export const WHOOP_SPAWN = { at: [0, 0, 3.6], deg: 90 };

/*
 * THE NAMED GAPS, each { name, x, z, along, w, h0, h1, points }: the
 * middle of its window's foot in the world, the axis it is flown along,
 * its clear width and the bottom and top of its clear height.
 */
export function poleGaps() {
  const m = 0.05;
  const g = [];
  const hallGap = (name, points, along, cx, cz, a0, a1, h0, h1) => {
    const [x, , z] = hallAt(cx, 0, cz);
    g.push({ name, x, z, along, w: S * (a1 - a0 - 2 * m), h0: S * (h0 + m), h1: S * (h1 - m), points });
  };
  const [b0, b1, , bh] = DOORS.bay;
  hallGap('BAY DOORS', 100, 'z', 0, HALL.lz, b0, b1, 0, bh);
  const [s0, s1, , sh] = DOORS.side;
  hallGap('SIDE DOOR', 250, 'x', HALL.lx, (s0 + s1) / 2, s0, s1, 0, sh);
  const [f0, f1, , fh] = DOORS.fire;
  hallGap('CHIMNEY DROP', 1000, 'z', 0, -HALL.lz, f0, f1, 0, fh);
  hallGap('BELT TUNNEL', 500, 'x', WRAP[0], (WRAP_IN.z0 + WRAP_IN.z1) / 2, WRAP_IN.z0, WRAP_IN.z1, WRAP_IN.y0, WRAP_IN.y1);
  hallGap('TRAIN TUNNEL', 1000, 'x', TUNNEL.x0 + 0.2, (TUNNEL.z0 + TUNNEL.z1) / 2, TUNNEL.z0, TUNNEL.z1, TRAIN.top, TUNNEL.y1);
  hallGap('NUTCRACKER', 500, 'z', (NUT.gap[0] + NUT.gap[1]) / 2, NUT.z, NUT.gap[0], NUT.gap[1], 0.25, NUT.legTop);
  hallGap('SHELF SLOT', 500, 'x', (SHELF.x0 + SHELF.x1) / 2, (SHELF.slot[0] + SHELF.slot[1]) / 2, SHELF.slot[0] + 0.05, SHELF.slot[1] - 0.05, SHELF.slot[2] + 0.05, SHELF.slot[3]);
  hallGap('MAIL TUBE', 1000, 'x', DUCT.x1 - 0.2, (DUCT.z0 + DUCT.z1) / 2, DUCT.z0, DUCT.z1, DUCT.y0, DUCT.y1);
  hallGap('LOFT BUNKS', 250, 'z', 6.4, LOFT.z0 + 0.45, 5.94, 6.86, LOFT.y + 0.15, LOFT.y + 2.2);
  /* Outside. */
  const mk = MARKER;
  g.push({ name: 'UNDER THE PORCH', x: SANTA.x + 9.6, z: SANTA.z, along: 'x', w: 9.4, h0: 0.3, h1: 3.5, points: 250 });
  g.push({ name: 'UNDER THE HAYLOFT', x: STABLE.x, z: STABLE.z - STABLE.dep / 2 + 1.6, along: 'x', w: 2.0, h0: 1.7, h1: STABLE.loft - 0.2, points: 500 });
  g.push({ name: 'ICE ARCH', x: ICE_ARCHES[1].x, z: ICE_ARCHES[1].z, along: 'z', w: ICE_ARCHES[1].span - 1, h0: 0.5, h1: ICE_ARCHES[1].h - 0.5, points: 500 });
  g.push({ name: 'ICE BRIDGE', x: (RIDGE.gorge[0] + RIDGE.gorge[1]) / 2, z: -156.5, along: 'z', w: RIDGE.gorge[1] - RIDGE.gorge[0] - 2, h0: 1, h1: RIDGE.bridge[0] - 1, points: 1000 });
  g.push({ name: 'CANDY CANE ROW', x: CANES.x - 4, z: CANES.z0, along: 'z', w: CANES.half * 2 - 1.4, h0: 0.5, h1: CANES.h, points: 250 });
  g.push({ name: 'RUNWAY HOOP', x: RUNWAY.x, z: 0, along: 'z', w: 8, h0: 5, h1: 13, points: 250 });
  g.push({ name: 'RINK ARCH', x: RINK.x, z: RINK.z, along: 'x', w: 14, h0: 0.5, h1: 3.6, points: 100 });
  void mk;
  return g;
}

/* The title camera's tour: round the village and over the hall. */
export function tourPoints() {
  return [[0, 30, 60], [60, 18, 20], [70, 26, -50], [0, 50, -80], [-70, 26, -50], [-70, 18, 20], [-20, 14, 70], [30, 22, 60]];
}
