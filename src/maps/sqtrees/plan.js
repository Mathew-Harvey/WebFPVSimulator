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

/*
 * A FIELD OAK, the owner's of 2026-12-15 12:30Z on the open crowns: "we
 * need to work on the trees, they look trash" (a crown of separate clumps
 * on bare sticks read as lollipops). So back to the full, low, broad crown
 * he passed ("the field is good"), done better: a trunk that flares at the
 * root and tapers, limbs that grow out of it thick and thin out into the
 * crown so no cut end shows, and a crown of big overlapping lumps round a
 * core, shaded as one mass (crownLump). Drawn round, solid a little inside.
 *
 *   o.window  'x' or 'z': a tunnel through the crown's middle along that
 *             axis, roofed by the crown, lumps and cores kept out of it (a
 *             named gap, measured by scripts/squad-check.js)
 *   o.lift    (x, y, z, r) => y, to raise a lump clear of something (the
 *             swing, which hangs under the crown's east side)
 *   o.low     a low limb reaching out level at that height, to flip under
 */
const WIN_HALF = 0.21;
function openOak(I, x, z, h, r, o = {}) {
  const y = H;
  const R = h * (o.spread ?? 0.52);
  const Rv = h * 0.31;
  const cy = y + h * 0.6;
  const split = y + h * 0.27;
  const tr = 0.32 + h * 0.03;
  /* the trunk: a flare at the root, then a taper to the split */
  I.cyl('sqBark', [x, y - 0.1, z], [x, y + 0.8, z], tr * 1.55, 9, tr * 1.05);
  I.cyl('sqBark', [x, y + 0.8, z], [x, split + 0.35, z], tr * 1.05, 9, tr * 0.82);
  I.cap('sqBark', [x, y - 0.2, z], [x, split, z], tr * 0.82, { kind: 'tree', name: 'oak trunk', draw: false });
  const tone = ['sqOak', 'sqOakDark', 'sqOakLight', 'sqOak'][r.int(0, 3)];
  const crown = { crown: [x, cy, z], crownSy: Rv / R };
  /* the window, if any: its axis, and a test for a ball that would show in it */
  const wx = o.window === 'x';
  const winLo = cy - Rv * 0.08 - 0.15;
  const winHi = cy + Rv * 0.32 + 0.15;
  const inWindow = (lx, ly, lz, lr, sy) => {
    if (!o.window) {
      return false;
    }
    const lat = Math.abs(wx ? lz - z : lx - x);
    const reach = lr * 0.95;
    return lat - reach < R * WIN_HALF + 0.15 && ly - reach * sy < winHi && ly + reach * sy > winLo;
  };
  const leaf = (lx, ly, lz, lr, sy = 0.85) => {
    if (inWindow(lx, ly, lz, lr, sy)) {
      /* not dropped, moved: out to the window's side, a little smaller, so
       * the crown keeps its mass and the window is a slot through it */
      lr *= 0.85;
      const lat = wx ? lz - z : lx - x;
      const sd = lat === 0 ? (lx + lz > x + z ? 1 : -1) : Math.sign(lat);
      const want = sd * (R * WIN_HALF + 0.2 + lr * 0.95);
      if (wx) {
        lz = z + want;
      } else {
        lx = x + want;
      }
    }
    if (o.lift) {
      ly = o.lift(lx, ly, lz, lr);
    }
    I.ball(tone, lx, ly, lz, lr, sy);
    Object.assign(I.balls[I.balls.length - 1], crown);
    I.cap('sqOak', [lx, ly - 0.04, lz], [lx, ly + 0.04, lz], lr * 0.58 * Math.min(1, sy / 0.85), { kind: 'canopy', name: 'oak crown', draw: false });
  };
  /* the limbs' bearings: evenly round, or in the two sides clear of the
   * window so none crosses it */
  const limbs = o.limbs ?? r.int(4, 6);
  const a0 = r.range(0, Math.PI * 2);
  const bearings = [];
  const axA = wx ? 0 : Math.PI / 2;
  if (o.window) {
    const per = Math.max(2, Math.round(limbs / 2));
    for (const side of [1, -1]) {
      for (let k = 0; k < per; k += 1) {
        const t = per === 1 ? 0.5 : k / (per - 1);
        bearings.push(axA + side * (Math.PI / 2 + (t - 0.5) * 1.1));
      }
    }
  } else {
    for (let k = 0; k < limbs; k += 1) {
      bearings.push(a0 + (k / limbs) * Math.PI * 2 + r.range(-0.3, 0.3));
    }
  }
  /* each limb: out of the trunk's top, thick, thinning, a bend half way so
   * it reaches out more than up, its end buried in the crown */
  for (const a of bearings) {
    const d = R * r.range(0.5, 0.62);
    const m = [x + Math.cos(a) * d * 0.45, split + (cy - split) * 0.55, z + Math.sin(a) * d * 0.45];
    const e = [x + Math.cos(a) * d, cy - Rv * r.range(0.05, 0.25), z + Math.sin(a) * d];
    I.cyl('sqBark', [x, split - 0.2, z], m, tr * 0.62, 7, tr * 0.45);
    I.cyl('sqBark', m, e, tr * 0.45, 7, tr * 0.24);
    I.cap('sqBark', [x, split - 0.2, z], m, tr * 0.45, { kind: 'tree', name: 'oak limb', draw: false });
    I.cap('sqBark', m, e, tr * 0.24, { kind: 'tree', name: 'oak limb', draw: false });
    /* a lump on the limb's end, low, so the crown's skirt sits on its limbs */
    leaf(e[0], e[1] + Rv * 0.1, e[2], R * r.range(0.32, 0.4));
  }
  /* the core: one big mass, or two either side of a window */
  if (o.window) {
    const ox = wx ? 0 : 1;
    const oz = wx ? 1 : 0;
    for (const sd of [-1, 1]) {
      const off = R * (WIN_HALF + 0.36);
      leaf(x + ox * sd * off, cy, z + oz * sd * off, R * 0.34, 0.95);
    }
    /* and the crown's roof over it, a row of lumps along the window,
     * their undersides clear of it, so the slot reads as a tunnel */
    for (const t of [-0.5, 0, 0.5]) {
      const lr = R * 0.44;
      const ly = winHi + 0.1 + lr * 0.95 * 0.75;
      leaf(x + ox * 0 + (wx ? t * R : 0), ly, z + (wx ? 0 : t * R), lr, 0.75);
    }
  } else {
    leaf(x, cy, z, R * 0.62, Rv / R);
  }
  /* the lumps on the crown's skin, overlapping into one mass */
  const n = o.lumps ?? (o.window ? 22 : 18);
  for (let k = 0; k < n; k += 1) {
    const az = a0 + (k / n) * Math.PI * 2 * 2.618;
    const el = Math.asin(r.range(-0.45, 0.95));
    const lr = R * r.range(0.29, 0.38);
    const lx = x + Math.cos(az) * Math.cos(el) * (R - lr * 0.55);
    const lz = z + Math.sin(az) * Math.cos(el) * (R - lr * 0.55);
    const ly = cy + Math.sin(el) * (Rv - lr * 0.3);
    leaf(lx, ly, lz, lr);
  }
  if (o.low) {
    const a = o.lowDir ?? a0 + 0.5;
    const e = [x + Math.cos(a) * R * 1.0, y + o.low + 0.35, z + Math.sin(a) * R * 1.0];
    I.cyl('sqBark', [x, y + o.low, z], e, 0.24, 7, 0.15);
    I.cap('sqBark', [x, y + o.low, z], e, 0.15, { kind: 'tree', name: 'low limb', draw: false });
    /* its leaves: a little cluster of the tree's own green, not one ball */
    const lc = { crown: [e[0], e[1] + 0.9, e[2]], crownSy: 0.75 };
    for (const [dx, dy, dz, lr] of [[0, 1.0, 0, 1.15], [0.9, 0.75, 0.5, 0.8], [-0.6, 0.8, -0.7, 0.8], [0.2, 1.55, -0.2, 0.75]]) {
      I.ball(tone, e[0] + dx, e[1] + dy, e[2] + dz, lr, 0.8);
      Object.assign(I.balls[I.balls.length - 1], lc);
    }
    I.cap('sqOak', [e[0], e[1] + 1.0, e[2]], [e[0], e[1] + 1.05, e[2]], 0.6, { kind: 'canopy', name: 'low leaves', draw: false });
  }
  I.poly('sqStrawLong', 'sqStrawLong', blob(x, z, 2.4 + h * 0.08, 16, r), y, y + 0.02);
  return { x, z, cy, R, Rv };
}

/*
 * THE DEAD OAK: stag headed, bare, silver grey, every limb and branch a
 * line to thread. Built like an open oak's skeleton with a third order of
 * twigs and no leaf, its limbs kept off one axis so there is a window
 * through its middle (DEAD OAK, a named gap).
 */
export const DEAD_OAK = { x: 62, z: -12, h: 12, window: 'x' };
function deadOak(I, r) {
  const { x, z, h, window } = DEAD_OAK;
  const y = H;
  const R = h * 0.46;
  const Rv = h * 0.34;
  const cy = y + h * 0.6;
  const split = y + h * 0.26;
  const tr = 0.3 + h * 0.026;
  /* a stag headed oak: a short gnarled bole, limbs that go out nearly level
   * and then turn up, thinning into crooked branches and twigs */
  I.cyl('sqDeadwood', [x, y - 0.1, z], [x, y + 0.7, z], tr * 1.5, 8, tr * 1.05);
  I.cyl('sqDeadwood', [x, y + 0.7, z], [x, split + 0.3, z], tr * 1.05, 8, tr * 0.85);
  I.cap('sqDeadwood', [x, y - 0.2, z], [x, split, z], tr * 0.85, { kind: 'tree', name: 'dead oak', draw: false });
  const seg = (p, q, r0, r1, name) => {
    I.cyl('sqDeadwood', p, q, r0, 6, r1);
    I.cap('sqDeadwood', p, q, r1, { kind: 'tree', name, draw: false });
  };
  const ax = window === 'x' ? 0 : Math.PI / 2;
  const bearings = [ax + Math.PI / 2 - 0.45, ax + Math.PI / 2 + 0.5, ax - Math.PI / 2 + 0.4, ax - Math.PI / 2 - 0.5, ax - Math.PI / 2 + 0.05];
  bearings.forEach((a, i) => {
    const out = R * r.range(0.32, 0.42);
    const k = [x + Math.cos(a) * out, split + r.range(0.6, 1.4), z + Math.sin(a) * out];
    seg([x, split - 0.2, z], k, tr * 0.6, tr * 0.42, 'dead limb');
    if (i === 4) {
      /* a limb that broke off short */
      return;
    }
    const e = [x + Math.cos(a) * R * r.range(0.55, 0.7), cy + Rv * r.range(0.05, 0.4), z + Math.sin(a) * R * r.range(0.55, 0.7)];
    seg(k, e, tr * 0.42, tr * 0.24, 'dead limb');
    for (let b = 0; b < 3; b += 1) {
      const ba = a + (b - 1) * 0.45 + r.range(-0.15, 0.15);
      const t = [e[0] + Math.cos(ba) * R * r.range(0.25, 0.4), e[1] + r.range(0.3, 1.8), e[2] + Math.sin(ba) * R * r.range(0.25, 0.4)];
      seg(e, t, Math.max(0.08, tr * 0.2), 0.07, 'dead branch');
      for (let q = 0; q < 2; q += 1) {
        const ta = ba + (q ? 0.5 : -0.5) + r.range(-0.2, 0.2);
        const tw = [t[0] + Math.cos(ta) * r.range(0.8, 1.5), t[1] + r.range(-0.2, 0.9), t[2] + Math.sin(ta) * r.range(0.8, 1.5)];
        I.cap('sqDeadwood', t, tw, 0.045, { kind: 'tree', name: 'dead twig' });
      }
    }
  });
  I.poly('sqStrawLong', 'sqStrawLong', blob(x, z, 3.2, 16, r), y, y + 0.02);
  return { x, z, cy, R, Rv };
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
export const TRIG = [-46, 16];
export const HEDGE_GATE = { x: -4, w: 3.6 };
export const SWING = { x: -85, z: 40, h: 11, reach: 4.6, y: 4.4 };
export const GOAL = { x: 8, z: 42, w: 5, h: 2.1 };
export const LONE_OAK = { x: -10, z: 5, h: 13, low: 1.7, lowDir: 0.3, window: 'x' };
export const PAIR = { x: 45, z: -35, h: 10, fork: 1.0 };
export const CLUMP = { x: -60, z: -40, h: 11 };
export const SOLO = [
  { x: 70, z: 35, h: 13, window: 'z', name: 'CROWN WINDOW' },  { x: 15, z: -80, h: 10 },
  { x: 110, z: -20, h: 12 }, { x: -120, z: -10, h: 13, window: 'x', name: 'WEST CROWN' }, { x: 95, z: 75, h: 9 }, { x: -40, z: 70, h: 10 },
  { x: 30, z: 20, h: 9 }, { x: -30, z: -25, h: 11 }, { x: 85, z: -70, h: 12 }, { x: -100, z: -75, h: 11 },
  { x: 140, z: 30, h: 10 }, { x: -140, z: 70, h: 12 }, { x: 55, z: 80, h: 8 }, { x: -70, z: 15, h: 9 },
  { x: 5, z: -40, h: 8 },
];

const CROWNS = [];
function fieldTrees(I, r) {
  CROWNS.length = 0;
  const L = LONE_OAK;
  CROWNS.push({ name: 'THROUGH THE CROWN', along: L.window, ...openOak(I, L.x, L.z, L.h, r, { low: L.low, lowDir: L.lowDir, limbs: 4, spread: 0.5, window: L.window }) });
  forked(I, PAIR, r);
  /* the clump of three: crowns that meet with a window between them */
  const c = CLUMP;
  openOak(I, c.x - 4, c.z, c.h, r, { spread: 0.32, limbs: 3 });
  openOak(I, c.x + 4, c.z + 1, c.h * 0.9, r, { spread: 0.32, limbs: 3 });
  openOak(I, c.x + 1, c.z + 7, c.h * 0.85, r, { spread: 0.32, limbs: 3 });
  /* the swing oak: a level limb out east, and a rope swing under it */
  {
    const sw = SWING;
    openOak(I, sw.x, sw.z, sw.h, r, { limbs: 4, lift: (lx, ly, lz, lr) => (lx + lr > sw.x + sw.reach - 1.6 && Math.abs(lz - sw.z) - lr < 1.4 ? Math.max(ly, H + sw.y + 0.7 + lr * 0.85) : ly) });
    const lx = sw.x + sw.reach;
    I.cap('sqBark', [sw.x, H + sw.y - 0.6, sw.z], [lx + 0.8, H + sw.y + 0.15, sw.z], 0.19, { kind: 'tree', name: 'swing limb' });
    for (const dz of [-0.55, 0.55]) {
      I.cap('sqStrawLong', [lx, H + 1.15, sw.z + dz], [lx, H + sw.y + 0.05, sw.z + dz], 0.025, { kind: 'pole', name: 'swing rope' });
    }
    I.box('sqBark', lx - 0.14, H + 1.05, sw.z - 0.62, lx + 0.14, H + 1.15, sw.z + 0.62, { name: 'swing seat' });
    I.poly('sqTrack', 'sqTrack', blob(lx, sw.z, 1.3, 8, r), H, H + 0.03);
  }
  CROWNS.push({ name: 'DEAD OAK', along: DEAD_OAK.window, ...deadOak(I, r) });
  for (const s of SOLO) {
    const t = openOak(I, s.x, s.z, s.h, r, { window: s.window });
    if (s.window) {
      CROWNS.push({ name: s.name, along: s.window, ...t });
    }
  }
}

/* The tree line along the top (north) and the hedge under it, and the
 * woodland clumps at the field's west and east ends. */
function treeLine(I, r) {
  for (let x = -200; x < 200; x += r.range(7, 11)) {
    oak(I, x, -128 + r.range(-4, 4), r.range(9, 14), r, { limbs: 3 });
  }
  /* the hedge, with the field gate in it, swung open against the hedge:
   * a line out of the field and back (HEDGE GATE) */
  const g0 = HEDGE_GATE.x - HEDGE_GATE.w / 2;
  const g1 = HEDGE_GATE.x + HEDGE_GATE.w / 2;
  I.box('sqHedge', -210, H, -121, g0 - 0.35, H + 2.2, -118.5, { name: 'hedge' });
  I.box('sqHedge', g1 + 0.35, H, -121, 210, H + 2.2, -118.5, { name: 'hedge' });
  /* its top, scalloped, not sawn flat: lumps along it, solid as the box */
  for (let x = -208; x < 208; x += r.range(1.5, 2.1)) {
    if (x > g0 - 1.2 && x < g1 + 1.2) continue;
    const lr = r.range(0.95, 1.25);
    I.ball('sqHedge', x, H + 1.75, -119.75 + r.range(-0.2, 0.2), lr, 0.7);
    Object.assign(I.balls[I.balls.length - 1], { crown: [x, H + 1.2, -119.75], crownSy: 0.7 });
  }
  for (const x of [g0 - 0.2, g1 + 0.2]) {
    I.post('sqBark', x, -119.75, H, H + 1.5, 0.13, { kind: 'pole', name: 'gate post' });
  }
  /* the gate, five bars, open flat along the hedge's field side */
  for (let k = 0; k < 5; k += 1) {
    const y = H + 0.25 + k * 0.27;
    I.box('sqFrame', g1 + 0.45, y, -117.9, g1 + 0.45 + HEDGE_GATE.w, y + 0.09, -117.75, { name: 'gate bar' });
  }
  for (const x of [g1 + 0.45, g1 + 0.45 + HEDGE_GATE.w]) {
    I.box('sqFrame', x - 0.05, H + 0.1, -117.9, x + 0.05, H + 1.45, -117.75, { name: 'gate stile' });
  }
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
    I.poly(r.chance(0.6) ? 'sqStrawLong' : 'sqMown', 'sqStrawLong', blob(cx, cz, r.range(2, 7), 14, r), H, H + 0.015);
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
    I.poly('sqGrassAutumn', 'sqGrassAutumn', blob(cx, cz, r.range(8, 20), 16, r), H, H + 0.02);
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

/*
 * THE DETAIL PASS, the owner's of 2026-12-15 ("the field is good, now we
 * need to add details that make it aaa quality map"). What a walker sees on
 * the hill, each solid where it is drawn and each a thing to fly round:
 * benches on the mown paths, a bin and the footpath's waymark posts, a
 * fallen oak limb by the clump, gorse and hawthorn along the brow of the
 * hill, molehills, wild flowers and tufts in the uncut strips (drawn only,
 * dropped on Low), and a line of pylons across the far fields.
 */
function details(I, r, keepOut) {
  const bench = (x, z, yaw) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    /* axis aligned: a bench faces along z (yaw 0) or along x */
    const along = Math.abs(c) > Math.abs(s);
    const L = 0.9;
    const D = 0.22;
    const box = (m, a0, y0, b0, a1, y1, b1, o) => (along
      ? I.box(m, x + a0, y0, z + b0, x + a1, y1, z + b1, o)
      : I.box(m, x + b0, y0, z + a0, x + b1, y1, z + a1, o));
    const back = (along ? c : s) > 0 ? -1 : 1;
    box('sqBark', -L, H + 0.42, -D, L, H + 0.5, D, { name: 'bench seat' });
    box('sqBark', -L, H + 0.6, back * D, L, H + 0.95, back * (D + 0.07), { name: 'bench back' });
    for (const a of [-L + 0.15, L - 0.15]) {
      box('sqSteel', a - 0.04, H, -D, a + 0.04, H + 0.42, D, { name: 'bench leg' });
      box('sqSteel', a - 0.04, H + 0.42, back * D, a + 0.04, H + 0.95, back * (D + 0.05), { name: 'bench leg' });
    }
  };
  bench(-88, 52, 0);
  bench(18, 22, 0);
  bench(-58, -60, Math.PI);
  bench(92, -84, Math.PI / 2);
  /* the bin by the first bench, and waymark posts where the paths meet */
  I.post('sqFence', -85.6, 52.8, H, H + 0.9, 0.24, { kind: 'pole', name: 'bin' });
  I.cyl('sqSteel', [-85.6, H + 0.9, 52.8], [-85.6, H + 0.96, 52.8], 0.27, 8);
  for (const [x, z] of [[-30, 30], [125, -10], [-35, -55], [138, 88]]) {
    I.post('sqBark', x + 2, z + 2, H, H + 1.25, 0.07, { kind: 'pole', name: 'waymark post' });
    I.dress(() => {
      I.box('sqFlowerY', x + 1.93, H + 1.0, z + 1.86, x + 2.07, H + 1.14, z + 1.93, { solid: false });
    });
  }
  /* the kids' goal on the mown grass by the start, no net: shoot it */
  {
    const gl = GOAL;
    for (const x of [gl.x - gl.w / 2, gl.x + gl.w / 2]) {
      I.post('sqWhite', x, gl.z, H, H + gl.h, 0.06, { kind: 'pole', name: 'goal post' });
      I.cap('sqWhite', [x, H + gl.h, gl.z], [x, H + 0.05, gl.z - 1.4], 0.04, { kind: 'pole', name: 'goal stay' });
      I.cap('sqWhite', [x, H + 0.05, gl.z], [x, H + 0.05, gl.z - 1.4], 0.04, { kind: 'pole', name: 'goal stay' });
    }
    I.cap('sqWhite', [gl.x - gl.w / 2, H + gl.h, gl.z], [gl.x + gl.w / 2, H + gl.h, gl.z], 0.06, { kind: 'pole', name: 'crossbar' });
    I.cap('sqWhite', [gl.x - gl.w / 2, H + 0.05, gl.z - 1.4], [gl.x + gl.w / 2, H + 0.05, gl.z - 1.4], 0.04, { kind: 'pole', name: 'goal stay' });
    I.poly('sqTrack', 'sqTrack', blob(gl.x, gl.z + 1.5, 2.2, 8, r), H, H + 0.025);
    I.ball('sqWhite', gl.x + 3.5, H + 0.11, gl.z + 4, 0.11, 1);
  }
  /* the trig point on the hill's top, white, its brass plate on top */
  {
    const [tx, tz] = TRIG;
    I.cyl('sqWhite', [tx, H, tz], [tx, H + 1.25, tz], 0.46, 4, 0.32);
    I.cyl('sqSteel', [tx, H + 1.25, tz], [tx, H + 1.3, tz], 0.12, 8);
    I.post('sqWhite', tx, tz, H, H + 1.25, 0.3, { kind: 'pole', name: 'trig point', draw: false });
    I.poly('sqTrack', 'sqTrack', blob(tx, tz, 1.4, 8, r), H, H + 0.03);
  }
  /* a fallen limb in the grass by the clump: hop it or thread under its
   * raised end */
  I.cap('sqBark', [CLUMP.x - 14, H + 0.35, CLUMP.z + 10], [CLUMP.x - 6, H + 1.6, CLUMP.z + 14], 0.32, { kind: 'tree', name: 'fallen limb' });
  I.cap('sqBark', [CLUMP.x - 9, H + 0.8, CLUMP.z + 12.4], [CLUMP.x - 8.2, H + 2.2, CLUMP.z + 10.6], 0.12, { kind: 'tree', name: 'snag' });
  /* gorse and hawthorn along the brow, where the mower never goes */
  for (let x = -190; x < 190; x += r.range(9, 18)) {
    const z = EDGE.z - r.range(1.5, 5);
    if (keepOut(x, z)) continue;
    const big = r.range(1.1, 1.9);
    const m = r.chance(0.35) ? 'sqHedge' : 'sqOakDark';
    I.ball(m, x, H + big * 0.55, z, big, 0.75);
    Object.assign(I.balls[I.balls.length - 1], { crown: [x, H + big * 0.4, z], crownSy: 0.75 });
    I.cap(m, [x, H + big * 0.5, z], [x, H + big * 0.6, z], big * 0.55, { kind: 'canopy', name: 'gorse', draw: false });
    if (m === 'sqHedge' && r.chance(0.6)) {
      I.dress(() => {
        for (let k = 0; k < 5; k += 1) {
          const a = r.range(0, Math.PI * 2);
          I.box('sqFlowerY', x + Math.cos(a) * big * 0.85 - 0.08, H + big * r.range(0.4, 0.9) - 0.08, z + Math.sin(a) * big * 0.85 - 0.08,
            x + Math.cos(a) * big * 0.85 + 0.08, H + big * r.range(0.4, 0.9) + 0.08, z + Math.sin(a) * big * 0.85 + 0.08, { solid: false });
        }
      });
    }
  }
  /* molehills, low mounds of bare earth */
  for (let k = 0; k < 36; k += 1) {
    const x = r.range(-150, 150);
    const z = r.range(-110, 85);
    if (keepOut(x, z)) continue;
    I.ball('sqTrack', x, H, z, r.range(0.3, 0.45), 0.5);
  }
  /* wild flowers and tufts of seed heads in the uncut strips, where the
   * mower left them: drawn only, thin blades that lean (no cone tufts,
   * which read as little pyramids), dropped on Low */
  const strips = [[-150, -110, -70, -75], [20, -110, 120, -95], [-140, 0, -60, 25], [30, 40, 110, 70], [-20, 60, 60, 85]];
  I.dress(() => {
    for (const [x0, z0, x1, z1] of strips) {
      const n = Math.round(((x1 - x0) * (z1 - z0)) / 22);
      for (let k = 0; k < n; k += 1) {
        const x = r.range(x0 + 2, x1 - 2);
        const z = r.range(z0 + 2, z1 - 2);
        if (keepOut(x, z)) continue;
        if (r.chance(0.35)) {
          const m = r.chance(0.6) ? 'sqFlowerY' : 'sqFlowerW';
          for (let j = 0; j < 4; j += 1) {
            const fx = x + r.range(-0.5, 0.5);
            const fz = z + r.range(-0.5, 0.5);
            const fy = H + r.range(0.3, 0.5);
            I.cyl('sqStrawLong', [fx, H, fz], [fx, fy, fz], 0.015, 3);
            I.box(m, fx - 0.06, fy, fz - 0.06, fx + 0.06, fy + 0.08, fz + 0.06, { solid: false });
          }
        } else {
          for (let j = 0; j < 6; j += 1) {
            const a = r.range(0, Math.PI * 2);
            const lean = r.range(0.08, 0.25);
            const tall = r.range(0.45, 0.85);
            I.cyl(j % 3 ? 'sqStrawLong' : 'sqStraw', [x, H, z], [x + Math.cos(a) * lean, H + tall, z + Math.sin(a) * lean], 0.025, 3);
          }
        }
      }
    }
  });
  /* pylons across the far fields to the east, wires between, drawn only */
  const pyl = [[260, -200], [300, -80], [340, 40], [380, 160]];
  for (const [px, pz] of pyl) {
    I.dress(() => {
      for (const [dx, dz] of [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]]) {
        I.cyl('sqPylon', [px + dx, H, pz + dz], [px + dx * 0.25, H + 34, pz + dz * 0.25], 0.18, 4);
      }
      for (const y of [H + 22, H + 28]) {
        I.cyl('sqPylon', [px - 7, y, pz], [px + 7, y, pz], 0.16, 4);
      }
      I.cone('sqPylon', px, H + 34, pz, 1.2, 4, 4);
    });
  }
  for (let k = 0; k + 1 < pyl.length; k += 1) {
    for (const dx of [-6.5, 6.5]) {
      I.wire('sqSteel', [pyl[k][0] + dx, H + 21.5, pyl[k][1]], [pyl[k + 1][0] + dx, H + 21.5, pyl[k + 1][1]], 6, 0.05);
    }
  }
}

/* The town below the hill: rows of brick semis with dark roofs, and its
 * trees, drawn only, past the slope. */
function town(I, r) {
  /* the streets between the rows, and a street tree or two */
  for (let row = 0; row < 6; row += 1) {
    const z = EDGE.foot + 11 + row * 28;
    I.poly('sqTarmac', 'sqTarmac', [[-380, z], [380, z], [380, z + 6], [-380, z + 6]], 0, 0.03);
    for (let x = -350; x < 350; x += r.range(24, 40)) {
      const tx = x + r.range(-3, 3);
      I.post('sqBark', tx, z + 7.2, 0, 3.4, 0.16, { kind: 'tree', name: 'street tree' });
      I.ball(r.chance(0.5) ? 'sqOak' : 'sqOakLight', tx, 4.6, z + 7.2, 2.1, 0.9);
      Object.assign(I.balls[I.balls.length - 1], { crown: [tx, 4.6, z + 7.2], crownSy: 0.9 });
      I.cap('sqOak', [tx, 4.55, z + 7.2], [tx, 4.65, z + 7.2], 1.1, { kind: 'canopy', name: 'street tree crown', draw: false });
    }
  }
  /* the parish church's spire over the roofs, the town's landmark */
  I.box('sqStone', 58, 0, EDGE.foot + 60, 66, 16, EDGE.foot + 68, { name: 'church tower' });
  I.cone('sqHouseRoof', 62, 16, EDGE.foot + 64, 5.2, 14, 8);
  I.cap('sqHouseRoof', [62, 16, EDGE.foot + 64], [62, 24, EDGE.foot + 64], 1.4, { kind: 'pole', name: 'spire', draw: false });
  I.box('sqStone', 66, 0, EDGE.foot + 61, 86, 9, EDGE.foot + 67, { name: 'church nave' });
  I.prism('sqHouseRoof', 'x', [[EDGE.foot + 60.6, 9], [EDGE.foot + 64, 12.5], [EDGE.foot + 67.4, 9]], 66, 86.3);
  I.hidden(66, 9, EDGE.foot + 62.5, 86, 11.5, EDGE.foot + 65.5, 'wall', 'roof');
  for (let row = 0; row < 6; row += 1) {
    const z = EDGE.foot + 20 + row * 28;
    for (let x = -360; x < 360; x += r.range(14, 20)) {
      if (r.chance(0.15)) continue;
      const w = r.range(9, 12);
      const d = 8;
      const m = r.chance(0.7) ? 'sqHouse' : 'sqHouseCream';
      /* solid, as everything drawn is: the slope can be flown down to them */
      I.box(m, x, 0, z, x + w, 6, z + d, { name: 'house' });
      I.prism('sqHouseRoof', 'x', [[z - 0.3, 6], [z + d / 2, 8.6], [z + d + 0.3, 6]], x - 0.2, x + w + 0.2);
      I.hidden(x, 6, z + 1.5, x + w, 7.6, z + d - 1.5, 'wall', 'roof');
      /* a chimney stack on the ridge, and a front path and gate post */
      if (r.chance(0.7)) {
        const cx = x + w * r.range(0.2, 0.8);
        I.box('sqBrickDark', cx - 0.4, 7.4, z + d / 2 - 0.4, cx + 0.4, 9.4, z + d / 2 + 0.4, { name: 'chimney stack' });
      }
    }
  }
}

/* The named gaps: the lines in Squadding Quads' footage. */
export function treeGaps() {
  treesLayout();
  const g = [];
  const p = PAIR;
  /* the V's clear width at its foot, 3 m up, between the stems' skins */
  const y0 = 3;
  const w = 2 * (forkStem(p, 1, y0) - p.x) - 2 * STEM_R - 0.05;
  g.push({ name: 'KNIFE EDGE', x: p.x, z: p.z, along: 'z', w, h0: H + y0, h1: H + 4.6, points: 1000 });
  g.push({ name: 'UNDER THE LIMB', x: LONE_OAK.x + Math.cos(LONE_OAK.lowDir) * 3.2, z: LONE_OAK.z + Math.sin(LONE_OAK.lowDir) * 3.2, along: 'z', w: 3, h0: H + 0.3, h1: H + LONE_OAK.low - 0.25, points: 500 });
  /* the windows through the open crowns, at the crown's middle, the
   * width the limbs and clumps leave (squad-check measures it) */
  for (const c of CROWNS) {
    const w = c.R * 0.42;
    g.push({ name: c.name, x: c.x, z: c.z, along: c.along, w, h0: c.cy - c.Rv * 0.08, h1: c.cy + c.Rv * 0.32, points: 750 });
  }
  g.push({ name: 'THE SWING', x: SWING.x + SWING.reach, z: SWING.z, along: 'x', w: 1.0, h0: H + 1.3, h1: H + SWING.y - 0.35, points: 1500 });
  g.push({ name: 'THE GOAL', x: GOAL.x, z: GOAL.z, along: 'z', w: GOAL.w - 0.2, h0: H + 0.2, h1: H + GOAL.h - 0.1, points: 250 });
  g.push({ name: 'HEDGE GATE', x: HEDGE_GATE.x, z: -119.75, along: 'z', w: HEDGE_GATE.w, h0: H + 0.2, h1: H + 2.8, points: 250 });
  g.push({ name: 'THE CLUMP', x: CLUMP.x - 1.6, z: CLUMP.z + 1.5, along: 'z', w: 2.4, h0: H + 0.5, h1: H + 3.2, points: 500 });
  return g;
}

export const SPAWN = { x: -20, z: 60, deg: 90 };
export function spawnAt() {
  return { x: SPAWN.x, z: SPAWN.z, y: H + 0.05, deg: SPAWN.deg };
}

export function tourPoints() {
  return [[-20, H + 10, 60], [40, H + 14, 20], [60, H + 13, -30], [-50, H + 16, -60], [-80, H + 10, 10], [0, H + 20, 40]];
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
  /* the details keep off the start, the trees' feet and the named gaps */
  const near = (x, z, px, pz, d) => (x - px) ** 2 + (z - pz) ** 2 < d * d;
  const keepOut = (x, z) => near(x, z, SPAWN.x, SPAWN.z, 8)
    || near(x, z, LONE_OAK.x, LONE_OAK.z, 9) || near(x, z, PAIR.x, PAIR.z, 9) || near(x, z, CLUMP.x, CLUMP.z + 3, 12)
    || SOLO.some((t) => near(x, z, t.x, t.z, 6)) || near(x, z, SWING.x + 2, SWING.z, 9) || near(x, z, GOAL.x, GOAL.z, 7) || near(x, z, DEAD_OAK.x, DEAD_OAK.z, 8) || near(x, z, TRIG[0], TRIG[1], 3);
  details(I, r, keepOut);
  LAYOUT = { parts: [...I.P.list], I };
  return LAYOUT;
}
