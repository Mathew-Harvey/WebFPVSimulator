/*
 * plan.js: Squadding Quads' tree field, as a MOCK UP for the owner's
 * approval (2026-12-15). Not for main: the owner asked for mock ups of both
 * Squadding Quads maps before anything is built.
 *
 * WHERE IT COMES FROM. Nothing Gaz sent says where the field is, so this is
 * drawn from his footage alone (five shorts, summer 2026): a hilltop of dry
 * grass, mown paths and worn tracks curling across it, uncut strips of long
 * grass, and oaks standing alone, in pairs and in a clump of three, each
 * with a ring of long grass round its foot where the mower does not go. A
 * line of trees and a hedge along the top, and the town's roofs below the
 * slope. The lines in his videos are the trees': the knife edge between a
 * pair of trunks, the flip under a low limb, the gap through the clump's
 * crowns, the power loop over a lone oak. Each of those is a named gap or a
 * tree built for it here, and they move to where the real trees stand once
 * Gaz sends a pin.
 *
 * THE HILL. The plant's ground is flat at zero, so the field is a plateau
 * H metres up whose edge falls away to the town as a drawn slope over
 * stepped solids, which is how the footage reads: the field on top, the
 * houses below.
 *
 * World: x east, z south, y up, metres, the field's middle at the origin.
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

/* The hilltop's height, and where its edge starts to fall (south). */
export const H = 14;
export const EDGE = { z: 95, foot: 150 };

/*
 * AN OAK, broad and low, as the field's are: a short thick trunk, three to
 * five limbs, and a crown of lumps with air between them. Every lump is
 * solid as a capsule a little inside what is drawn, every limb as it is
 * drawn, so a gap that shows between two lumps is a gap a quad can take.
 *
 *   o.low   a low limb reaching out level at that height, to flip under
 *   o.lean  the crown's lean, radians, toward o.dir
 */
function oak(I, x, z, h, r, o = {}) {
  const y = H;
  const trunkTop = y + h * (o.split ?? 0.26);
  const tr = 0.3 + h * 0.028;
  I.cap('sqBark', [x, y - 0.2, z], [x, trunkTop, z], tr, { kind: 'tree', name: 'oak trunk' });
  /* the crown: an ellipsoid of lumps, wide and deep, its skirt low */
  const R = h * (o.spread ?? 0.46);
  const Rv = h * 0.34;
  const cy = y + h * 0.6;
  const limbs = o.limbs ?? r.int(3, 5);
  const a0 = r.range(0, Math.PI * 2);
  for (let k = 0; k < limbs; k += 1) {
    const a = a0 + (k / limbs) * Math.PI * 2 + r.range(-0.3, 0.3);
    const d = R * r.range(0.35, 0.55);
    I.cap('sqBark', [x, trunkTop - 0.3, z], [x + Math.cos(a) * d, cy - Rv * 0.2, z + Math.sin(a) * d], tr * 0.5, { kind: 'tree', name: 'oak limb' });
  }
  if (o.low) {
    const a = o.lowDir ?? a0 + 0.5;
    const e = [x + Math.cos(a) * R * 1.0, y + o.low + 0.35, z + Math.sin(a) * R * 1.0];
    I.cap('sqBark', [x, y + o.low, z], e, 0.17, { kind: 'tree', name: 'low limb' });
    I.ball('sqOakDark', e[0], e[1] + 1.0, e[2], 1.4, 0.7);
    I.cap('sqOak', [e[0], e[1] + 1.0, e[2]], [e[0], e[1] + 1.05, e[2]], 0.8, { kind: 'canopy', name: 'low leaves', draw: false });
  }
  /* one tone a tree: the crown is shaded as one mass (see crownLump in
   * ../sqbando/draw.js), so lumps of three greens would read as patches */
  const tones = ['sqOak', 'sqOakDark', 'sqOakLight', 'sqOak'];
  const tone = tones[r.int(0, 3)];
  /* the core, solid, and the lumps round it on the ellipsoid's skin */
  I.ball(tone, x, cy, z, R * 0.62, Rv / R);
  Object.assign(I.balls[I.balls.length - 1], { crown: [x, cy, z], crownSy: Rv / R });
  I.cap('sqOak', [x, cy - Rv * 0.04, z], [x, cy + Rv * 0.04, z], Math.min(R, Rv) * 0.5, { kind: 'canopy', name: 'oak crown', draw: false });
  const n = o.lumps ?? 7;
  for (let k = 0; k < n; k += 1) {
    const az = a0 + (k / n) * Math.PI * 2 * 2.618;
    const el = Math.asin(r.range(-0.55, 0.95));
    const lr = R * r.range(0.42, 0.55);
    const lx = x + Math.cos(az) * Math.cos(el) * (R - lr * 0.55);
    const lz = z + Math.sin(az) * Math.cos(el) * (R - lr * 0.55);
    const ly = cy + Math.sin(el) * (Rv - lr * 0.4);
    I.ball(tone, lx, ly, lz, lr, 0.85);
    Object.assign(I.balls[I.balls.length - 1], { crown: [x, cy, z], crownSy: Rv / R });
    I.cap('sqOak', [lx, ly - 0.05, lz], [lx, ly + 0.05, lz], lr * 0.7, { kind: 'canopy', name: 'oak crown', draw: false });
  }
  /* the ring of uncut grass round its foot */
  I.poly('sqStrawLong', 'sqStrawLong', blob(x, z, 2.4 + h * 0.08, 9, r), y, y + 0.06);
}

/* An irregular ring of points round (x, z), radius about `rad`. */
function blob(x, z, rad, n, r) {
  const out = [];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2;
    const d = rad * r.range(0.8, 1.15);
    out.push([x + Math.cos(a) * d, z + Math.sin(a) * d]);
  }
  return out;
}

function circle(x, z, rad, n) {
  const out = [];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2;
    out.push([x + Math.cos(a) * rad, z + Math.sin(a) * rad]);
  }
  return out;
}

/*
 * THE FORKED OAK of the knife edge: one trunk to `fork` metres, then two
 * stems leaning apart in x, so the V between them is a slot a quad takes on
 * its edge (0.7 m clear at 3 m up, wider above). Each stem carries half
 * the crown.
 */
export function forkStem(p, sd, y) {
  return p.x + sd * (0.12 + (y - p.fork) * 0.22);
}
const STEM_R = 0.24;
function forked(I, p, r) {
  const y = H;
  I.cap('sqBark', [p.x, y - 0.2, p.z], [p.x, y + p.fork, p.z], 0.42, { kind: 'tree', name: 'oak trunk' });
  const topY = p.h * 0.55;
  for (const sd of [-1, 1]) {
    const tx = forkStem(p, sd, topY);
    I.cap('sqBark', [p.x + sd * 0.12, y + p.fork, p.z], [tx, y + topY, p.z], STEM_R, { kind: 'tree', name: 'oak stem' });
    for (const [dx, dy, dz, rr] of [[0.6, 1.4, 0, 2.6], [1.8, 0.4, 1.2, 1.9], [0.4, 0.6, -1.8, 2.0], [-0.6, 2.4, 0.4, 1.8]]) {
      const lx = tx + sd * dx;
      const ly = y + topY + dy;
      const lz = p.z + dz;
      I.ball(sd < 0 ? 'sqOak' : 'sqOakDark', lx, ly, lz, rr, 0.75);
      Object.assign(I.balls[I.balls.length - 1], { crown: [tx + sd * 0.6, y + topY + 1.2, p.z], crownSy: 0.85 });
      I.cap('sqOak', [lx, ly - 0.03, lz], [lx, ly + 0.03, lz], rr * 0.6, { kind: 'canopy', name: 'oak crown', draw: false });
    }
  }
  I.poly('sqStrawLong', 'sqStrawLong', circle(p.x, p.z, 2.6, 10), y, y + 0.12);
}

/*
 * THE TREES OF THE FIELD, the ones the lines are flown round. Each is
 * { x, z, h, ... } and named for the line it is in the footage for.
 */
export const LONE_OAK = { x: -10, z: 5, h: 13, low: 1.7, lowDir: 0.3 };
export const PAIR = { x: 45, z: -35, h: 10, fork: 1.0 };
export const CLUMP = { x: -60, z: -40, h: 11 };
export const SOLO = [
  { x: 70, z: 35, h: 13 }, { x: -85, z: 40, h: 11 }, { x: 15, z: -80, h: 10 },
  { x: 110, z: -20, h: 12 }, { x: -120, z: -10, h: 13 }, { x: 95, z: 75, h: 9 }, { x: -40, z: 70, h: 10 },
  { x: 30, z: 20, h: 9 }, { x: -30, z: -25, h: 11 }, { x: 85, z: -70, h: 12 }, { x: -100, z: -75, h: 11 },
  { x: 140, z: 30, h: 10 }, { x: -140, z: 70, h: 12 }, { x: 55, z: 80, h: 8 }, { x: -70, z: 15, h: 9 },
  { x: 5, z: -40, h: 8 },
];

function fieldTrees(I, r) {
  oak(I, LONE_OAK.x, LONE_OAK.z, LONE_OAK.h, r, { low: LONE_OAK.low, lowDir: LONE_OAK.lowDir, limbs: 5, spread: 0.48 });
  forked(I, PAIR, r);
  /* the clump of three: crowns that meet with a window between them */
  const c = CLUMP;
  oak(I, c.x - 4, c.z, c.h, r, { spread: 0.3, limbs: 3 });
  oak(I, c.x + 4, c.z + 1, c.h * 0.9, r, { spread: 0.3, limbs: 3 });
  oak(I, c.x + 1, c.z + 7, c.h * 0.85, r, { spread: 0.3, limbs: 3 });
  for (const s of SOLO) {
    oak(I, s.x, s.z, s.h, r);
  }
}

/* The tree line along the top (north) and the hedge under it, and the
 * woodland clumps at the field's west and east ends. */
function treeLine(I, r) {
  for (let x = -200; x < 200; x += r.range(7, 11)) {
    oak(I, x, -128 + r.range(-4, 4), r.range(9, 14), r, { limbs: 3 });
  }
  I.box('sqHedge', -210, H, -121, 210, H + 2.2, -118.5, { name: 'hedge' });
  for (const [cx, cz] of [[-170, 20], [-165, 60], [175, -30], [170, 20]]) {
    for (let k = 0; k < 7; k += 1) {
      oak(I, cx + r.range(-14, 14), cz + r.range(-14, 14), r.range(9, 13), r, { limbs: 3 });
    }
  }
}

/* The ground: the hilltop, straw coloured, its mown paths and worn tracks
 * paler, and the uncut strips; the slope down to the town south of it. */
function ground(I, r) {
  I.poly('sqStraw', 'sqStraw', [[-600, -600], [600, -600], [600, EDGE.z], [-600, EDGE.z]], H - 0.3, H);
  /* bare worn patches and tufts of longer grass all over */
  for (let k = 0; k < 60; k += 1) {
    const cx = r.range(-170, 170);
    const cz = r.range(-115, 90);
    I.poly(r.chance(0.6) ? 'sqStrawLong' : 'sqMown', 'sqStrawLong', blob(cx, cz, r.range(2, 7), 7, r), H, H + 0.03);
  }
  /* the mower's stripes across the open middle, so the field reads as a
   * field from the air and gives a pilot something to read speed off */
  for (let z = -100; z < 88; z += 16) {
    I.poly('sqMown', 'sqMown', [[-170, z], [170, z + 3], [170, z + 9], [-170, z + 6]], H, H + 0.01);
  }
  /* greener hollows where the grass held on */
  for (let k = 0; k < 14; k += 1) {
    const cx = r.range(-160, 160);
    const cz = r.range(-110, 85);
    I.poly('sqGrassAutumn', 'sqGrassAutumn', blob(cx, cz, r.range(8, 20), 8, r), H, H + 0.02);
  }
  /* the slope down: drawn as one prism along x, solid as steps */
  I.prism('sqStraw', 'x', [[EDGE.z, H], [EDGE.foot, 0], [EDGE.z, 0]], -600, 600);
  I.prism('sqStraw', 'x', [[EDGE.z, 0], [EDGE.foot, 0], [EDGE.z, H]], -600, 600);
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    const z0 = EDGE.z + (EDGE.foot - EDGE.z) * (i / n);
    const z1 = EDGE.z + (EDGE.foot - EDGE.z) * ((i + 1) / n);
    I.hidden(-600, -1, z0, 600, H * (1 - i / n), z1, 'wall', 'hillside');
  }
  I.hidden(-600, -1, -600, 600, H, EDGE.z, 'wall', 'hilltop');
  /* the worn track along the east side, and the mown paths curling across */
  const path = (pts, w, m) => {
    for (let k = 0; k + 1 < pts.length; k += 1) {
      const [ax, az] = pts[k];
      const [bx, bz] = pts[k + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const nx = (-(bz - az) / L) * w / 2;
      const nz = ((bx - ax) / L) * w / 2;
      I.poly(m, m, [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], H, H + 0.03);
    }
  };
  path([[140, -115], [135, -60], [125, -10], [128, 40], [140, 92]], 2.2, 'sqTrack');
  path([[-150, 80], [-90, 55], [-30, 30], [20, 25], [70, 5], [125, -10]], 3.5, 'sqMown');
  path([[-140, -100], [-100, -70], [-60, -55], [0, -50], [50, -60], [100, -90], [135, -100]], 3.5, 'sqMown');
  path([[-30, 30], [-25, -10], [-35, -55]], 3, 'sqMown');
  /* the uncut long grass: strips the mower left, drawn as low slabs with
   * tufts on them near the camera */
  for (const [x0, z0, x1, z1] of [[-150, -110, -70, -75], [20, -110, 120, -95], [-140, 0, -60, 25], [30, 40, 110, 70], [-20, 60, 60, 85]]) {
    I.poly('sqStrawLong', 'sqStrawLong', [[x0, z0], [x1, z0 + r.range(-4, 4)], [x1 + r.range(-6, 6), z1], [x0 + r.range(-6, 6), z1 + r.range(-3, 3)]], H, H + 0.04);
  }
}

/* The town below the hill: rows of brick semis with dark roofs, and its
 * trees, drawn only, past the slope. */
function town(I, r) {
  for (let row = 0; row < 6; row += 1) {
    const z = EDGE.foot + 20 + row * 28;
    for (let x = -360; x < 360; x += r.range(14, 20)) {
      if (r.chance(0.15)) continue;
      const w = r.range(9, 12);
      const d = 8;
      const m = r.chance(0.7) ? 'sqHouse' : 'sqHouseCream';
      I.box(m, x, 0, z, x + w, 6, z + d, { solid: false, fine: false });
      I.prism('sqHouseRoof', 'x', [[z - 0.3, 6], [z + d / 2, 8.6], [z + d + 0.3, 6]], x - 0.2, x + w + 0.2);
    }
  }
}

/* The named gaps: the lines in Squadding Quads' footage. */
export function treeGaps() {
  const g = [];
  const p = PAIR;
  /* the V's clear width at its foot, 3 m up, between the stems' skins */
  const y0 = 3;
  const w = 2 * (forkStem(p, 1, y0) - p.x) - 2 * STEM_R - 0.05;
  g.push({ name: 'KNIFE EDGE', x: p.x, z: p.z, along: 'z', w, h0: H + y0, h1: H + 4.6, points: 1000 });
  g.push({ name: 'UNDER THE LIMB', x: LONE_OAK.x + Math.cos(LONE_OAK.lowDir) * 3.2, z: LONE_OAK.z + Math.sin(LONE_OAK.lowDir) * 3.2, along: 'z', w: 3, h0: H + 0.3, h1: H + LONE_OAK.low - 0.25, points: 500 });
  g.push({ name: 'THE CLUMP', x: CLUMP.x - 1.6, z: CLUMP.z + 1.5, along: 'z', w: 2.4, h0: H + 0.5, h1: H + 3.2, points: 500 });
  return g;
}

export const SPAWN = { x: -20, z: 60, deg: 90 };
export function spawnAt() {
  return { x: SPAWN.x, z: SPAWN.z, y: H + 0.05, deg: SPAWN.deg };
}

export function tourPoints() {
  return [[-20, H + 10, 60], [40, H + 14, 20], [60, H + 8, -30], [-50, H + 16, -60], [-80, H + 10, 10], [0, H + 20, 40]];
}

let LAYOUT = null;
export function treesLayout() {
  if (LAYOUT) {
    return LAYOUT;
  }
  const I = new Pole();
  const r = rng(2026);
  ground(I, r);
  fieldTrees(I, r);
  treeLine(I, r);
  town(I, r);
  LAYOUT = { parts: [...I.P.list], I };
  return LAYOUT;
}
