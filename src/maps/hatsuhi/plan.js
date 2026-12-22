/*
 * plan.js: Hatsuhi Shrine, the New Year map of January 2027. Built on the
 * owner's word of 2026-12-22 ("do them all ... execute completely on each
 * task without my involvement"), to follow the North Pole Workshop when
 * its season ends on 6 January. Built the North Pole Workshop's way
 * (../northpole/plan.js): every solid is a Parts part the map's colliders
 * read, everything drawn that a pilot can touch is solid where it is drawn,
 * and every gap that shows is one a quad can take.
 *
 * WHAT IT IS. A mountain shrine on the first morning of the year, the
 * hatsumode visit: the great torii over the approach, the New Year stalls,
 * a red drum bridge over the frozen pond, the stone stair to the precinct
 * with its hall, bell tower and five storey pagoda, then the tunnel of a
 * hundred torii climbing the hill to the inner shrine at the top, and the
 * temple's stage standing out over the valley on a lattice of posts, with
 * a frozen fall beside it. Kites fly over the field to the south east.
 *
 * THE LINES, each a named gap or a tunnel measured by
 * scripts/hatsuhi-check.js: through the great torii, under the drum bridge,
 * through the second torii, under the bell, round the pagoda between its
 * eaves, through the worship hall, up the torii tunnel end to end, through
 * the inner shrine's torii, and under and through the stage's lattice.
 *
 * THE HILL. The plant's ground is flat at zero, so the precinct is a
 * terrace T1 up behind an ishigaki wall, the hill climbs from its back edge
 * to the summit T2 as a drawn slope over stepped solids (as the Squadding
 * Quads field's edge is), and the summit falls to the valley in the west as
 * a rock face, which is where the stage stands.
 *
 * World: x east, z south, y up, metres, the precinct's front at z 40.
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

import { Pole, rng, chunkOf } from '../northpole/frame.js';
import { PARTNERS, MAP_ONLY_PARTNERS, PATRON_MAP_BRANDS, shownOn } from '../../partners/roster.js';
import { signAspect } from '../../art/partnermark.js';

/* ------------------------------------------------------------------ */
/* The ground                                                          */
/* ------------------------------------------------------------------ */

/* The precinct's terrace, and the summit. */
export const T1 = 7;
export const T2 = 34;
/* The precinct: its ishigaki wall faces south at z1 and east and west. */
export const PREC = { x0: -50, x1: 50, z0: -62, z1: 40 };
/* The hill: from the precinct's back edge (z0, T1) up to the summit's
 * edge (z1, T2), and on north to `back`; its west face at x0. */
export const HILL = { x0: -90, x1: 340, z0: -62, z1: -132, back: -340 };

/* The hill's drawn surface at z (the slope, or a terrace). */
export function slopeY(z) {
  if (z >= HILL.z0) {
    return T1;
  }
  if (z <= HILL.z1) {
    return T2;
  }
  return T1 + ((HILL.z0 - z) / (HILL.z0 - HILL.z1)) * (T2 - T1);
}

/* The ground's top at (x, z), as drawn: where a tree or a post stands. */
export function groundY(x, z) {
  if (x >= PREC.x0 && x <= PREC.x1 && z >= PREC.z0 && z <= PREC.z1) {
    return T1;
  }
  if (x >= HILL.x0 && z <= HILL.z0) {
    return slopeY(z);
  }
  return 0;
}

/* ------------------------------------------------------------------ */
/* The builder: the North Pole's, with hip roofs and measured lines     */
/* ------------------------------------------------------------------ */

/*
 * A ROOF here is the hip roof of a Japanese hall, drawn by ./index.js:
 * an eave of outer half widths (ax, az) whose top is at y, a fascia t deep
 * under it, a flat soffit, the four slopes rising `rise` to an inner
 * rectangle (bx, bz), a ridge where bz is small, and the corners turned
 * up by `up`. The slopes' outer third is the roof's own colour and the
 * rest is under snow. Solid as the fascia's box and four steps inside the
 * slopes (roofSolids), so it is solid only inside what is drawn.
 */
class Shrine extends Pole {
  constructor() {
    super();
    this.roofs = [];
    this.lines = [];
  }

  roof(o) {
    /* A temple roof is steep and sweeps: half again the plan's rise, and
     * a concave curve (roofLift) the drawing and the solids share. */
    o = { ...o, rise: o.rise * ROOF_STEEP };
    this.roofs.push({ ...o, ...this.flags(o.fine) });
    roofSolids(this, o);
  }
}

/* The sweep of a roof: the height, as a share of its rise, at a share f of
 * the way from the eave to the ridge. Convex in f, so the drawn roof, which
 * runs straight between rings on this curve, lies above every step of the
 * solid below it. */
export const ROOF_STEEP = 1.45;
export const ROOF_RINGS = [0, 0.3, 0.62, 1];
export function roofLift(f) {
  return f * Math.sqrt(f);
}

function roofSolids(I, o) {
  const name = o.name || 'roof';
  I.box(o.m, o.x - o.ax, o.y - o.t, o.z - o.az, o.x + o.ax, o.y, o.z + o.az, { draw: false, kind: 'wall', name });
  const n = 4;
  for (let j = 0; j < n; j += 1) {
    const wx = o.ax - ((j + 1) * (o.ax - o.bx)) / n;
    const wz = o.az - ((j + 1) * (o.az - o.bz)) / n;
    I.box(o.m, o.x - wx, o.y + roofLift(j / n) * o.rise, o.z - wz, o.x + wx, o.y + roofLift((j + 1) / n) * o.rise, o.z + wz, { draw: false, kind: 'wall', name });
  }
}

/* A rope hung between two points, sagging: drawn as the wire's tube and
 * solid as capsules along the same curve, a little inside it. */
function rope(I, m, a, b, sag, r) {
  I.wire(m, a, b, sag, r);
  const n = 10;
  const at = (t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  for (let i = 0; i < n; i += 1) {
    I.cap(m, at(i / n), at((i + 1) / n), r * 0.85, { kind: 'pole', name: 'rope', draw: false });
  }
  return at;
}

/* A box that is drawn and solid, in the frame of an axis: `axis` 'x'
 * means u runs along x and w along z, 'z' the other way about. */
function frameOf(axis, x, z) {
  return axis === 'x'
    ? { at: (u, w) => [x + u, z + w], box: (I, m, u0, y0, w0, u1, y1, w1, o) => I.box(m, x + u0, y0, z + w0, x + u1, y1, z + w1, o) }
    : { at: (u, w) => [x + w, z + u], box: (I, m, u0, y0, w0, u1, y1, w1, o) => I.box(m, x + w0, y0, z + u0, x + w1, y1, z + u1, o) };
}

/* ------------------------------------------------------------------ */
/* Torii                                                               */
/* ------------------------------------------------------------------ */

/*
 * A MYOJIN TORII, the shrine gate: two pillars on black sleeves, the nuki
 * tie beam through them, the shimaki under the cap and the black kasagi on
 * top, curving up at its ends. `axis` is the way the beams run (a gate
 * spanning x is flown through along z). Returns the nuki's underside, the
 * top of the gate's window.
 *
 *   span  pillar centre to centre    H  the shimaki's underside
 *   r     the pillar's radius        plaque  a name board between the beams
 */
export function toriiNuki(o) {
  return o.y + o.H * 0.76;
}
function torii(I, o) {
  const { y, span, H, r } = o;
  const f = frameOf(o.axis, o.x, o.z);
  const m = o.m || 'hsVermilion';
  const top = o.top || 'hsBlack';
  const seg = r > 0.3 ? 12 : 8;
  for (const sd of [-1, 1]) {
    const [px, pz] = f.at(sd * span / 2, 0);
    I.cyl(m, [px, y, pz], [px, y + H, pz], r * 1.06, seg, r * 0.94);
    I.cap(m, [px, y + r, pz], [px, y + H - r, pz], r * 0.92, { kind: 'pole', name: 'torii pillar', draw: false });
    /* the black sleeve at the foot */
    I.cyl(top, [px, y, pz], [px, y + Math.max(0.25, H * 0.07), pz], r * 1.22, seg);
  }
  /* the nuki, through the pillars and out past them */
  const ny = toriiNuki(o);
  const nh = r * 1.3;
  f.box(I, m, -(span / 2 + r * 2.6), ny, -r * 0.55, span / 2 + r * 2.6, ny + nh, r * 0.55, { kind: 'wall', name: 'nuki' });
  /* the strut, or the name board, between the nuki and the shimaki */
  if (o.plaque) {
    f.box(I, top, -r * 1.7, ny + nh + r * 0.3, -r * 0.45, r * 1.7, y + H - r * 0.3, r * 0.45, { kind: 'wall', name: 'name board' });
    f.box(I, 'hsGold', -r * 1.35, ny + nh + r * 0.6, -r * 0.5, r * 1.35, y + H - r * 0.6, r * 0.5, { solid: false, cast: false });
  } else {
    f.box(I, m, -r * 0.7, ny + nh, -r * 0.4, r * 0.7, y + H, r * 0.4, { kind: 'wall', name: 'strut' });
  }
  /* the shimaki, and the kasagi on it curving up at its ends */
  const sh = r * 1.0;
  f.box(I, m, -(span / 2 + r * 3.8), y + H, -r * 0.75, span / 2 + r * 3.8, y + H + sh, r * 0.75, { kind: 'wall', name: 'shimaki' });
  const L = span / 2 + r * 5.2;
  const kb = y + H + sh;
  const kh = r * 1.35;
  const s = r * 1.8;
  const us = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1];
  const topEdge = us.map((t) => [t * L, kb + kh + s * t * t]);
  const lift = (t) => (Math.abs(t) > 0.7 ? s * 0.7 * ((Math.abs(t) - 0.7) / 0.3) : 0);
  const bottomEdge = us.map((t) => [t * L, kb + lift(t)]).reverse();
  const along = o.axis === 'x' ? o.x : o.z;
  const profile = [...topEdge, ...bottomEdge].map(([u, h]) => [along + u, h]);
  const across = o.axis === 'x' ? o.z : o.x;
  I.prism(top, o.axis === 'x' ? 'z' : 'x', profile, across - r * 0.85, across + r * 0.85);
  f.box(I, top, -0.7 * L, kb, -r * 0.85, 0.7 * L, kb + kh, r * 0.85, { kind: 'wall', name: 'kasagi', draw: false });
  for (const sd of [-1, 1]) {
    const [u0, u1] = sd < 0 ? [-L, -0.7 * L] : [0.7 * L, L];
    f.box(I, top, u0, kb + s * 0.7, -r * 0.85, u1, kb + kh, r * 0.85, { kind: 'wall', name: 'kasagi', draw: false });
  }
  return ny;
}

/* ------------------------------------------------------------------ */
/* Small things                                                         */
/* ------------------------------------------------------------------ */

/* A stone lantern, its firebox lit. */
function toro(I, x, z, y, s = 1) {
  I.cyl('hsStone', [x, y, z], [x, y + 0.28 * s, z], 0.46 * s, 6);
  I.box('hsStone', x - 0.33 * s, y, z - 0.33 * s, x + 0.33 * s, y + 0.28 * s, z + 0.33 * s, { draw: false, kind: 'pole', name: 'lantern' });
  I.cyl('hsStone', [x, y + 0.28 * s, z], [x, y + 1.15 * s, z], 0.17 * s, 6);
  I.cap('hsStone', [x, y + 0.3 * s, z], [x, y + 1.1 * s, z], 0.14 * s, { kind: 'pole', name: 'lantern', draw: false });
  I.cyl('hsStone', [x, y + 1.15 * s, z], [x, y + 1.36 * s, z], 0.38 * s, 6);
  I.box('hsStone', x - 0.27 * s, y + 1.15 * s, z - 0.27 * s, x + 0.27 * s, y + 1.36 * s, z + 0.27 * s, { draw: false, kind: 'pole', name: 'lantern' });
  I.box('hsStone', x - 0.25 * s, y + 1.36 * s, z - 0.25 * s, x + 0.25 * s, y + 1.82 * s, z + 0.25 * s, { kind: 'pole', name: 'lantern' });
  for (const [dx, dz] of [[1, 0], [0, 1]]) {
    I.paint('hsLantern', x - (dx ? 0.26 : 0.13) * s, y + 1.46 * s, z - (dz ? 0.26 : 0.13) * s, x + (dx ? 0.26 : 0.13) * s, y + 1.72 * s, z + (dz ? 0.26 : 0.13) * s);
  }
  I.cyl('hsStoneDark', [x, y + 1.82 * s, z], [x, y + 2.12 * s, z], 0.52 * s, 6, 0.12 * s);
  I.box('hsStoneDark', x - 0.27 * s, y + 1.82 * s, z - 0.27 * s, x + 0.27 * s, y + 1.95 * s, z + 0.27 * s, { draw: false, kind: 'pole', name: 'lantern' });
  I.ball('hsStoneDark', x, y + 2.2 * s, z, 0.11 * s, 1.3);
}

/* New Year's pine and bamboo by a gate: three bamboo cut on the slant in
 * a straw wrapped base, pine round their feet. */
function kadomatsu(I, x, z, y) {
  I.cyl('hsStraw', [x, y, z], [x, y + 0.7, z], 0.46, 8, 0.42);
  I.cap('hsStraw', [x, y + 0.42, z], [x, y + 0.5, z], 0.42, { kind: 'pole', name: 'kadomatsu', draw: false });
  for (const [dx, dz, h] of [[0.12, 0, 1.75], [-0.08, 0.1, 1.45], [-0.06, -0.12, 1.25]]) {
    I.cyl('hsBamboo', [x + dx, y + 0.5, z + dz], [x + dx, y + h, z + dz], 0.085, 7);
    I.cap('hsBamboo', [x + dx, y + 0.6, z + dz], [x + dx, y + h - 0.08, z + dz], 0.075, { kind: 'pole', name: 'bamboo', draw: false });
    I.cyl('hsPaper', [x + dx, y + h, z + dz], [x + dx, y + h + 0.01, z + dz], 0.07, 7);
  }
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2;
    I.ball('hsPine', x + Math.cos(a) * 0.3, y + 0.78, z + Math.sin(a) * 0.3, 0.2, 0.8, true);
  }
  I.box('hsRed', x - 0.47, y + 0.3, z - 0.47, x + 0.47, y + 0.38, z + 0.47, { solid: false, cast: false });
}

/* Shide, the zigzag paper on a sacred rope: four bends of white. */
function shide(I, x, y, z, alongX) {
  for (let k = 0; k < 4; k += 1) {
    const o = (k % 2 ? 0.06 : -0.06);
    const y1 = y - k * 0.16;
    if (alongX) {
      I.box('hsPaper', x + o - 0.07, y1 - 0.16, z - 0.015, x + o + 0.07, y1, z + 0.015, { kind: 'pole', name: 'shide' });
    } else {
      I.box('hsPaper', x - 0.015, y1 - 0.16, z + o - 0.07, x + 0.015, y1, z + o + 0.07, { kind: 'pole', name: 'shide' });
    }
  }
}

/* A sugi, the shrine's cedar, under snow: tiers of whorls up a trunk,
 * a cap of snow on each. Solid as its trunk and a capsule up its middle,
 * inside the tiers. */
function sugi(I, x, z, h, r) {
  const y = groundY(x, z);
  const R = h * r.range(0.2, 0.25);
  const base = y + 1.3;
  I.post('npBark', x, z, y - 0.2, base + 0.6, 0.2 + h * 0.008, { kind: 'tree', name: 'cedar trunk' });
  /* solid in two capsules up the middle, each as wide as the narrowest
   * waist of the tiers it stands in, just under the tier above */
  I.cap('npFir', [x, base + R * 0.25 + 0.05, z], [x, base + h * 0.4 - R * 0.25, z], R * 0.25, { kind: 'canopy', name: 'cedar', draw: false });
  I.cap('npFir', [x, base + h * 0.4 + R * 0.15, z], [x, base + h * 0.79 - R * 0.15, z], R * 0.15, { kind: 'canopy', name: 'cedar', draw: false });
  const mat = r.chance(0.5) ? 'npFir' : 'npFirDark';
  const tiers = 4;
  /* Low draws these cones as whorls; Medium and High draw the same tiers as
   * drooping, scalloped boughs under lumps of snow (drawCedars in
   * ./index.js), the same extents, so the solids above stay inside both. */
  const tree = { x, z, base, h, R, m: mat, spin: Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 * Math.PI * 2, tiers: [] };
  for (let k = 0; k < tiers; k += 1) {
    const rk = R * (1 - 0.2 * k);
    const b = base + k * h * 0.2;
    const th = h * (k === tiers - 1 ? 0.36 : 0.3);
    I.cone(mat, x, b, z, rk, th, 7);
    I.cones[I.cones.length - 1].cedar = true;
    I.cone('npSnowTip', x, b + th * 0.45, z, rk * 0.62, th * 0.55, 7);
    I.cones[I.cones.length - 1].cedar = true;
    tree.tiers.push({ b, th, rk });
  }
  tree.cell = I.cones[I.cones.length - 1];
  (I.cedars || (I.cedars = [])).push(tree);
}

/* ------------------------------------------------------------------ */
/* The approach                                                         */
/* ------------------------------------------------------------------ */

export const SPAWN = { x: 0, z: 170, deg: 90 };
export const GREAT_TORII = { x: 0, z: 152, y: 0, span: 13, H: 14.5, r: 0.62, axis: 'x', plaque: true };
export const POND = { x0: -46, x1: 46, z0: 83, z1: 101 };
export const BRIDGE = { x: 0, z0: 80, z1: 104, top: 3.4, hw: 1.7, deck: 0.45 };
export const STAIRS = { hw: 6, z0: 62, z1: 40 };

/* The drum bridge's deck top at z. */
export function bridgeTop(z) {
  const b = BRIDGE;
  const mid = (b.z0 + b.z1) / 2;
  const half = (b.z1 - b.z0) / 2;
  const t = Math.max(-1, Math.min(1, (z - mid) / half));
  return 0.25 + (b.top - 0.25) * (1 - t * t);
}

/* Drifts of snow heaped by the paths and at the walls' feet: low
 * mounds, solid a little inside what is drawn. */
function drifts(I) {
  const r = rng(7);
  const spots = [];
  for (let k = 0; k < 40; k += 1) {
    const sd = r.chance(0.5) ? -1 : 1;
    spots.push([sd * r.range(4.6, 11), r.range(64, 168)]);
  }
  for (let k = 0; k < 30; k += 1) {
    spots.push([r.range(PREC.x0 + 2, PREC.x1 - 2), PREC.z1 + r.range(0.8, 3)]);
  }
  for (const [x, z] of spots) {
    if (Math.abs(x) < 7.2 && z < STAIRS.z0 + 1) continue;
    if (z > POND.z0 - 3 && z < POND.z1 + 3) continue;
    if (Math.abs(z - GREAT_TORII.z) < 2.5 && Math.abs(Math.abs(x) - GREAT_TORII.span / 2) < 2.5) continue;
    if (z > STALLS[0] - 3 && z < STALLS[STALLS.length - 1] + 3 && Math.abs(x) < 10) continue;
    if (Math.abs(z - 57) < 3.5 || Math.abs(z - 48) < 3.5) continue;
    const rr = r.range(0.7, 1.6);
    I.ball('npSnow', x, 0, z, rr, 0.45);
    I.cap('npSnow', [x - rr * 0.3, 0, z], [x + rr * 0.3, 0, z], rr * 0.4, { kind: 'wall', name: 'snow drift', draw: false });
  }
}

function approach(I) {
  drifts(I);
  /* the paved way from the town to the stair */
  I.poly('hsPaving', 'hsPaving', [[-4, STAIRS.z0], [4, STAIRS.z0], [4, 215], [-4, 215]], 0, 0.03);
  torii(I, GREAT_TORII);
  for (const sd of [-1, 1]) {
    kadomatsu(I, sd * 8.6, GREAT_TORII.z + 2, 0);
  }
  /* stone lanterns either side, from the torii to the pond and the pond
   * to the stair */
  for (const z of [64, 72, 142, 158, 166]) {
    for (const sd of [-1, 1]) {
      toro(I, sd * 5.4, z, 0, 1.1);
    }
  }
  pondAndBridge(I);
  stalls(I);
  frontStairs(I);
}

function pondAndBridge(I) {
  const p = POND;
  /* the frozen pond, its stone edge, and the bridge's arch over it */
  I.poly('npLakeIce', 'hsStoneDark', [[p.x0, p.z0], [p.x1, p.z0], [p.x1, p.z1], [p.x0, p.z1]], 0, 0.05);
  for (const [x0, z0, x1, z1] of [[p.x0 - 0.6, p.z0 - 0.6, p.x1 + 0.6, p.z0], [p.x0 - 0.6, p.z1, p.x1 + 0.6, p.z1 + 0.6], [p.x0 - 0.6, p.z0, p.x0, p.z1], [p.x1, p.z0, p.x1 + 0.6, p.z1]]) {
    I.box('hsStone', x0, 0, z0, x1, 0.35, z1, { name: 'pond edge' });
  }
  /* snow heaped on the ice in drifts, and the stones standing out of it */
  for (const [x, z, rr] of [[-30, 88, 1.2], [-22, 96, 0.8], [26, 90, 1.0], [36, 97, 0.7], [-38, 93, 0.6]]) {
    I.ball('hsRock', x, 0.15, z, rr, 0.6);
    I.cap('hsRock', [x, 0.15, z], [x, 0.2, z], rr * 0.55, { kind: 'wall', name: 'pond stone', draw: false });
    I.ball('npSnow', x, 0.15 + rr * 0.45, z, rr * 0.7, 0.35);
  }
  /* THE DRUM BRIDGE: a deck on an arch, vermilion rails with their
   * capped posts. Drawn as prisms across the bridge, solid as boxes a
   * metre long inside the deck and caps along the rails. */
  const b = BRIDGE;
  const zs = [];
  for (let z = b.z0; z <= b.z1 + 1e-9; z += 1) {
    zs.push(z);
  }
  const deck = [...zs.map((z) => [z, bridgeTop(z)]), ...[...zs].reverse().map((z) => [z, bridgeTop(z) - b.deck])];
  I.prism('hsVermilion', 'x', deck, b.x - b.hw, b.x + b.hw);
  I.prism('hsTimber', 'x', zs.map((z) => [z, bridgeTop(z) + 0.02]).concat([...zs].reverse().map((z) => [z, bridgeTop(z) - 0.02])), b.x - b.hw + 0.15, b.x + b.hw - 0.15);
  for (let k = 0; k + 1 < zs.length; k += 1) {
    const za = zs[k];
    const zb = zs[k + 1];
    const top = Math.min(bridgeTop(za), bridgeTop(zb));
    const bot = Math.max(bridgeTop(za), bridgeTop(zb)) - b.deck;
    I.box('hsVermilion', b.x - b.hw, Math.min(bot, top - 0.05), za, b.x + b.hw, top, zb, { draw: false, kind: 'wall', name: 'bridge deck' });
  }
  /* the arch's legs at each end, into the bank */
  for (const sd of [-1, 1]) {
    I.box('hsStoneDark', b.x - b.hw - 0.2, 0, sd < 0 ? b.z0 - 1 : b.z1, b.x + b.hw + 0.2, 0.3, sd < 0 ? b.z0 : b.z1 + 1, { name: 'bridge abutment' });
  }
  for (const sd of [-1, 1]) {
    const x = b.x + sd * (b.hw - 0.08);
    for (const [h, rr] of [[1.0, 0.07], [0.55, 0.05]]) {
      const pts = zs.map((z) => [x, bridgeTop(z) + h, z]);
      for (let k = 0; k + 1 < pts.length; k += 1) {
        I.cap('hsVermilion', pts[k], pts[k + 1], rr, { kind: 'pole', name: 'bridge rail' });
      }
    }
    for (let k = 0; k < zs.length; k += 3) {
      const z = zs[k];
      const y0 = bridgeTop(z);
      I.cyl('hsVermilion', [x, y0, z], [x, y0 + 1.15, z], 0.09, 8);
      I.cap('hsVermilion', [x, y0 + 0.1, z], [x, y0 + 1.05, z], 0.085, { kind: 'pole', name: 'rail post', draw: false });
      I.ball('hsGold', x, y0 + 1.22, z, 0.1, 1.4);
    }
  }
}

/* The drum bridge's underside at z, for the gap under it. */
export function bridgeUnder(z) {
  return bridgeTop(z) - BRIDGE.deck;
}

/* A New Year stall on the approach: a counter, a back, a striped awning
 * and a red valance, its side to the path `side` (+1 east, -1 west). */
export const STALLS = [110, 115.6, 121.2, 126.8, 132.4, 138];
function stall(I, z, side, k) {
  const xa = side * 5.9;
  const xb = side * 9.3;
  const lo = (a, b) => Math.min(a, b);
  const hi = (a, b) => Math.max(a, b);
  const zl = z - 1.7;
  const zh = z + 1.7;
  /* the counter at the front, its white top */
  const xc = xa + side * 0.7;
  I.box('hsTimber', lo(xa, xc), 0, zl + 0.05, hi(xa, xc), 0.95, zh - 0.05, { name: 'stall counter' });
  I.box('hsWhite', lo(xa, xc) - 0.04, 0.95, zl, hi(xa, xc) + 0.04, 1.02, zh, { name: 'stall counter' });
  /* the back wall, the sides open */
  I.box('hsWhite', lo(xb, xb - side * 0.15), 0, zl + 0.05, hi(xb, xb - side * 0.15), 2.0, zh - 0.05, { name: 'stall back' });
  I.box('hsRed', lo(xb, xb - side * 0.15), 2.0, zl + 0.05, hi(xb, xb - side * 0.15), 2.5, zh - 0.05, { name: 'stall back' });
  for (const zz of [zl + 0.08, zh - 0.08]) {
    I.post('hsTimberDark', xa + side * 0.08, zz, 1.0, 2.5, 0.06, { kind: 'pole', name: 'stall post' });
  }
  /* the awning: red and white stripes front to back, out over the path */
  const xr = xa - side * 0.5;
  for (let s = 0; s < 6; s += 1) {
    const z0 = zl - 0.15 + (s * (zh - zl + 0.3)) / 6;
    const z1 = zl - 0.15 + ((s + 1) * (zh - zl + 0.3)) / 6;
    I.box(s % 2 ? 'hsWhite' : 'hsRed', lo(xr, xb), 2.5, z0, hi(xr, xb), 2.62, z1, { name: 'stall awning' });
  }
  /* the valance at the front, the stall's colour, and what is for sale */
  const mats = ['hsRed', 'hsIndigo', 'hsRed', 'hsIndigo', 'hsRed', 'hsIndigo'];
  I.box(mats[k % mats.length], lo(xr, xr + side * 0.04), 2.05, zl - 0.15, hi(xr, xr + side * 0.04), 2.5, zh + 0.15, { name: 'stall valance' });
  I.paint('hsWhite', lo(xr, xr) - 0.03, 2.15, z - 0.5, hi(xr, xr) + 0.03, 2.4, z + 0.5);
  const goods = [['hsKiteYellow', 'hsRed', 'hsWhite'], ['hsWhite', 'hsGold', 'hsWhite'], ['hsRed', 'hsKiteYellow', 'hsBamboo']][k % 3];
  for (let g = 0; g < 3; g += 1) {
    const gz = zl + 0.6 + g * 1.05;
    I.box(goods[g], lo(xa, xc) + 0.12, 1.02, gz - 0.3, hi(xa, xc) - 0.12, 1.02 + 0.18 + (g % 2) * 0.12, gz + 0.3, { name: 'stall goods' });
  }
}

/* Paper lanterns on strings behind the stalls, between poles. */
function lanternStrings(I) {
  for (const sd of [-1, 1]) {
    const x = sd * 10.6;
    const zs = [106, 113, 120, 127, 134, 141];
    for (const z of zs) {
      I.post('hsTimberDark', x, z, 0, 4.6, 0.08, { kind: 'pole', name: 'lantern pole' });
    }
    for (let k = 0; k + 1 < zs.length; k += 1) {
      const at = rope(I, 'hsBlack', [x, 4.4, zs[k]], [x, 4.4, zs[k + 1]], 0.45, 0.02);
      for (let i = 1; i < 5; i += 1) {
        const [lx, ly, lz] = at(i / 5);
        const m = i % 2 ? 'hsLanternRed' : 'hsLantern';
        I.ball(m, lx, ly - 0.35, lz, 0.2, 1.35);
        I.cap(m, [lx, ly - 0.42, lz], [lx, ly - 0.28, lz], 0.17, { kind: 'pole', name: 'chochin', draw: false });
        I.box('hsBlack', lx - 0.1, ly - 0.66, lz - 0.1, lx + 0.1, ly - 0.6, lz + 0.1, { kind: 'pole', name: 'chochin' });
      }
    }
  }
}

function stalls(I) {
  STALLS.forEach((z, i) => {
    stall(I, z, 1, i);
    stall(I, z, -1, i + 1);
  });
  lanternStrings(I);
}

/* The stone stair from the approach up the ishigaki to the precinct:
 * steps and stepped cheek walls, drawn and solid as they are. */
function frontStairs(I) {
  const s = STAIRS;
  const n = 24;
  const run = (s.z0 - s.z1) / n;
  const rise = T1 / n;
  for (let k = 0; k < n; k += 1) {
    const z1 = s.z0 - k * run;
    const z0 = z1 - run;
    const top = (k + 1) * rise;
    I.box('hsStone', -s.hw, Math.max(0, top - 1.2), z0, s.hw, top, z1, { name: 'stair' });
    for (const sd of [-1, 1]) {
      I.box('hsWall', sd < 0 ? -s.hw - 1.1 : s.hw, Math.max(0, top - 1.2), z0, sd < 0 ? -s.hw : s.hw + 1.1, top + 0.7, z1, { name: 'stair cheek' });
    }
  }
}

/* ------------------------------------------------------------------ */
/* The precinct                                                         */
/* ------------------------------------------------------------------ */

export const NINO_TORII = { x: 0, z: 35.5, y: T1, span: 8, H: 7.2, r: 0.34, axis: 'x' };
export const BELL = { x: 27, z: 16, base: 0.8, post: 2.4 };
export const PAGODA = { x: -31, z: -14, kidan: 1.2 };
export const HAIDEN = { x: 0, z: -22, hw: 13, hd: 9, floor: 1.2 };
export const HONDEN = { x: 0, z: -52 };
export const SHINBOKU = { x: -38, z: 24 };

function precinct(I, r) {
  const p = PREC;
  /* the terrace: an ishigaki wall all round, snow on top, the paving */
  I.box('hsWall', p.x0, 0, p.z0, p.x1, T1, p.z1, { name: 'ishigaki' });
  I.paint('npSnow', p.x0, T1, p.z0, p.x1, T1 + 0.04, p.z1);
  /* a coping of dark stone along the wall's top */
  for (const [x0, z0, x1, z1] of [[p.x0 - 0.3, p.z1 - 0.6, -STAIRS.hw - 1.1, p.z1 + 0.3], [STAIRS.hw + 1.1, p.z1 - 0.6, p.x1 + 0.3, p.z1 + 0.3], [p.x0 - 0.3, p.z0, p.x0 + 0.6, p.z1], [p.x1 - 0.6, p.z0, p.x1 + 0.3, p.z1]]) {
    I.box('hsStoneDark', x0, T1, z0, x1, T1 + 0.35, z1, { name: 'coping' });
  }
  /* the paving: the stair's top to the hall, and across to the bell and
   * the pagoda, and on to the torii tunnel */
  const pave = (x0, z0, x1, z1) => I.box('hsPaving', x0, T1, z0, x1, T1 + 0.06, z1, { solid: false, cast: false });
  pave(-3.5, HAIDEN.z + HAIDEN.hd + 3, 3.5, p.z1);
  pave(-29, 12, 24, 16);
  pave(-33, -6, -29, 12);
  pave(24, 12, 30, 20);
  pave(3.5, -44, TUNNEL.x + 1.6, -41);
  pave(TUNNEL.x - 1.6, TUNNEL.z0 - 2, TUNNEL.x + 1.6, -41);
  torii(I, NINO_TORII);
  for (const sd of [-1, 1]) {
    kadomatsu(I, sd * 5.6, 37.6, T1);
    komainu(I, sd * 6.8, 31, sd);
    for (const z of [26, 19, 5, -2]) {
      toro(I, sd * 4.6, z, T1, 1.15);
    }
  }
  chozuya(I);
  bellTower(I);
  pagoda(I);
  haiden(I);
  honden(I);
  emaRack(I, 18, -4, 'hsEma');
  emaRack(I, 26, -4, 'hsPaper');
  shinboku(I);
  noticeBoards(I);
  kaguraden(I);
  amuletShop(I);
  sakeBarrels(I);
  dondo(I);
  ishigakiCourses(I);
  /* a few cedars along the precinct's back and sides */
  for (const [x, z, h] of [[-62, -52, 18], [-62, -34, 16], [-62, 4, 15], [62, 24, 15], [62, 4, 17], [62, -20, 16], [-20, -56, 17], [22, -56, 16]]) {
    sugi(I, x, z, h, r);
  }
}

function komainu(I, x, z, sd) {
  I.box('hsStone', x - 0.55, T1, z - 0.7, x + 0.55, T1 + 1.25, z + 0.7, { name: 'komainu pedestal' });
  I.box('hsStoneDark', x - 0.62, T1 + 1.25, z - 0.77, x + 0.62, T1 + 1.35, z + 0.77, { name: 'komainu pedestal' });
  const y = T1 + 1.35;
  I.box('hsStone', x - 0.32, y, z - 0.5, x + 0.32, y + 0.55, z + 0.4, { name: 'komainu' });
  I.box('hsStone', x - 0.3, y + 0.4, z + 0.05, x + 0.3, y + 1.1, z + 0.45, { name: 'komainu' });
  I.ball('hsStone', x, y + 1.15, z + 0.3, 0.34, 0.9);
  I.cap('hsStone', [x, y + 1.1, z + 0.3], [x, y + 1.18, z + 0.3], 0.26, { kind: 'pole', name: 'komainu', draw: false });
  I.ball('hsStoneDark', x, y + 1.25, z + 0.12, 0.3, 0.85);
  I.ball('hsStone', x - sd * 0.18, y + 0.1, z + 0.55, 0.13, 1, true);
  I.box('hsRed', x - 0.3, y + 0.82, z + 0.44, x + 0.3, y + 1.0, z + 0.47, { solid: false, cast: false });
}

function chozuya(I) {
  const x = -18;
  const z = 22;
  I.box('hsStone', x - 1.3, T1, z - 0.65, x + 1.3, T1 + 0.8, z + 0.65, { name: 'water basin' });
  I.paint('npLakeIce', x - 1.15, T1 + 0.8, z - 0.5, x + 1.15, T1 + 0.83, z + 0.5);
  for (const [dx, dz] of [[-1.9, -1.3], [1.9, -1.3], [-1.9, 1.3], [1.9, 1.3]]) {
    I.post('hsVermilion', x + dx, z + dz, T1, T1 + 2.9, 0.13, { kind: 'pole', name: 'chozuya post' });
  }
  I.roof({ m: 'hsCopper', snow: 'npRoofSnow', under: 'hsTimberDark', x, z, y: T1 + 3.2, ax: 3.0, az: 2.4, bx: 1.7, bz: 0.25, rise: 1.3, t: 0.3, up: 0.25, name: 'chozuya roof' });
}

function bellTower(I) {
  const b = BELL;
  const P = T1 + b.base;
  I.box('hsStone', b.x - 3.3, T1, b.z - 3.3, b.x + 3.3, P, b.z + 3.3, { name: 'bell platform' });
  for (const dx of [-b.post, b.post]) {
    for (const dz of [-b.post, b.post]) {
      I.post('hsVermilion', b.x + dx, b.z + dz, P, P + 4.9, 0.2, { kind: 'pole', name: 'bell tower post' });
    }
  }
  for (const sd of [-1, 1]) {
    I.box('hsVermilionDark', b.x - b.post - 0.25, P + 4.5, b.z + sd * b.post - 0.16, b.x + b.post + 0.25, P + 4.9, b.z + sd * b.post + 0.16, { name: 'bell tower beam' });
    I.box('hsVermilionDark', b.x + sd * b.post - 0.16, P + 4.5, b.z - b.post - 0.25, b.x + sd * b.post + 0.16, P + 4.9, b.z + b.post + 0.25, { name: 'bell tower beam' });
  }
  /* the cross beam the bell hangs from, and the bell */
  I.box('hsTimberDark', b.x - b.post, P + 4.5, b.z - 0.17, b.x + b.post, P + 4.85, b.z + 0.17, { name: 'bell beam' });
  I.cyl('hsBlack', [b.x, P + 4.5, b.z], [b.x, P + 4.25, b.z], 0.14, 8);
  I.cyl('hsBronze', [b.x, P + 2.55, b.z], [b.x, P + 4.1, b.z], 0.78, 14, 0.68);
  I.ball('hsBronze', b.x, P + 4.1, b.z, 0.68, 0.32);
  I.box('hsBronze', b.x - 0.5, P + 2.55, b.z - 0.5, b.x + 0.5, P + 4.25, b.z + 0.5, { draw: false, kind: 'wall', name: 'bell' });
  for (let k = 0; k < 3; k += 1) {
    I.cyl('hsGold', [b.x, P + 2.75 + k * 0.5, b.z], [b.x, P + 2.8 + k * 0.5, b.z], 0.785 - k * 0.035, 14, 0.785 - k * 0.035);
  }
  /* the striking log, hung on two ropes east of the bell */
  I.cap('hsTimber', [b.x + 1.05, P + 3.25, b.z], [b.x + 2.05, P + 3.25, b.z], 0.15, { kind: 'pole', name: 'striking log' });
  for (const dx of [1.25, 1.85]) {
    I.cap('hsStraw', [b.x + dx, P + 3.35, b.z], [b.x + dx, P + 4.5, b.z], 0.025, { kind: 'pole', name: 'bell rope' });
  }
  I.roof({ m: 'hsBark', snow: 'npRoofSnow', under: 'hsTimberDark', x: b.x, z: b.z, y: P + 5.5, ax: 4.3, az: 4.3, bx: 1.4, bz: 0.35, rise: 2.4, t: 0.45, up: 0.4, name: 'bell tower roof' });
  /* the brackets between the beams and the eave */
  I.box('hsTimberDark', b.x - b.post - 0.3, P + 4.9, b.z - b.post - 0.3, b.x + b.post + 0.3, P + 5.05, b.z + b.post + 0.3, { name: 'bell tower bracket' });
}

/*
 * THE FIVE STOREY PAGODA. Five cores each narrower than the last, each
 * under a roof that reaches well out past it: the line is the ring between
 * two eaves, under one roof and over the next (BETWEEN THE EAVES). The
 * spire on top, its nine rings.
 */
export function pagodaStoreys() {
  const p = PAGODA;
  const out = [];
  let base = T1 + p.kidan;
  for (let k = 0; k < 5; k += 1) {
    const c = 4.0 - 0.34 * k;
    const h = k === 0 ? 4.4 : 3.6;
    const t = 0.65;
    const y = base + h + t;
    const R = c + 3.0;
    const cin = k < 4 ? 4.0 - 0.34 * (k + 1) + 0.25 : 1.0;
    out.push({ k, c, base, top: base + h, y, R, cin, rise: 1.3, t });
    base = y + 1.3 - 0.3;
  }
  return out;
}

function pagoda(I) {
  const p = PAGODA;
  I.box('hsStone', p.x - 6.6, T1, p.z - 6.6, p.x + 6.6, T1 + p.kidan, p.z + 6.6, { name: 'pagoda base' });
  /* its steps on the south */
  for (let k = 0; k < 3; k += 1) {
    I.box('hsStone', p.x - 1.8, T1, p.z + 6.6 + k * 0.45, p.x + 1.8, T1 + p.kidan - k * 0.4, p.z + 7.05 + k * 0.45, { name: 'pagoda step' });
  }
  for (const s of pagodaStoreys()) {
    const { c } = s;
    /* the core, white between vermilion corner posts, a door each side */
    I.box('hsPlaster', p.x - c, s.base, p.z - c, p.x + c, s.top + s.t, p.z + c, { name: 'pagoda storey' });
    for (const dx of [-c, c]) {
      for (const dz of [-c, c]) {
        I.box('hsVermilion', p.x + dx - 0.22, s.base, p.z + dz - 0.22, p.x + dx + 0.22, s.top, p.z + dz + 0.22, { name: 'pagoda post' });
      }
    }
    for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const w = Math.min(0.9, c * 0.3);
      const hh = (s.top - s.base) * 0.7;
      if (fx) {
        I.paint('hsVermilionDark', p.x + fx * c - 0.04, s.base + 0.2, p.z - w, p.x + fx * c + 0.04, s.base + 0.2 + hh, p.z + w);
      } else {
        I.paint('hsVermilionDark', p.x - w, s.base + 0.2, p.z + fz * c - 0.04, p.x + w, s.base + 0.2 + hh, p.z + fz * c + 0.04);
      }
    }
    /* the brackets under the eave */
    I.box('hsTimberDark', p.x - c - 0.35, s.top - 0.4, p.z - c - 0.35, p.x + c + 0.35, s.top - 0.02, p.z + c + 0.35, { name: 'pagoda bracket' });
    I.roof({ m: 'hsBark', snow: 'npRoofSnow', under: 'hsVermilionDark', x: p.x, z: p.z, y: s.y, ax: s.R, az: s.R, bx: s.cin, bz: s.cin, rise: s.rise, t: s.t, up: 0.8, name: 'pagoda roof' });
  }
  /* the spire: a pole through nine rings to a flame */
  const last = pagodaStoreys()[4];
  const y0 = last.y + last.rise;
  I.box('hsBronze', p.x - 0.75, y0 - 0.1, p.z - 0.75, p.x + 0.75, y0 + 0.5, p.z + 0.75, { name: 'spire base' });
  I.cyl('hsBronze', [p.x, y0 + 0.5, p.z], [p.x, y0 + 8.2, p.z], 0.16, 8);
  for (let k = 0; k < 9; k += 1) {
    const y = y0 + 1.4 + k * 0.6;
    I.cyl('hsGold', [p.x, y, p.z], [p.x, y + 0.14, p.z], 0.58 - k * 0.02, 12);
  }
  I.cap('hsBronze', [p.x, y0 + 1.4 + 0.4, p.z], [p.x, y0 + 1.4 + 8 * 0.6 + 0.14 - 0.35, p.z], 0.38, { kind: 'pole', name: 'spire rings', draw: false });
  I.cap('hsBronze', [p.x, y0 + 0.5, p.z], [p.x, y0 + 8.1, p.z], 0.15, { kind: 'pole', name: 'spire', draw: false });
  I.ball('hsGold', p.x, y0 + 8.5, p.z, 0.32, 1.4);
  I.cap('hsGold', [p.x, y0 + 8.4, p.z], [p.x, y0 + 8.6, p.z], 0.25, { kind: 'pole', name: 'spire flame', draw: false });
}

/* The worship hall: a raised floor open front and back under a big roof,
 * the sacred rope over its front, the bell rope and the offering box. */
function haiden(I) {
  const h = HAIDEN;
  const F = T1 + h.floor;
  I.box('hsTimberDark', h.x - h.hw, T1, h.z - h.hd, h.x + h.hw, F, h.z + h.hd, { name: 'hall floor' });
  I.paint('hsTimber', h.x - h.hw + 0.1, F, h.z - h.hd + 0.1, h.x + h.hw - 0.1, F + 0.03, h.z + h.hd - 0.1);
  /* the front steps */
  for (let k = 0; k < 4; k += 1) {
    I.box('hsTimber', h.x - 2.6, T1, h.z + h.hd + k * 0.6, h.x + 2.6, F - k * 0.3, h.z + h.hd + (k + 1) * 0.6, { name: 'hall step' });
  }
  for (const zz of [h.z + h.hd - 0.3, h.z - h.hd + 0.3]) {
    for (const xx of [-11, -4, 4, 11]) {
      I.post('hsVermilion', h.x + xx, zz, F, F + 5.3, 0.26, { kind: 'pole', name: 'hall post' });
    }
  }
  /* the side walls, white between timber */
  for (const sd of [-1, 1]) {
    const x = h.x + sd * (h.hw - 0.3);
    I.box('hsPlaster', x - 0.15, F, h.z - h.hd + 0.6, x + 0.15, F + 5.3, h.z + h.hd - 0.6, { name: 'hall wall' });
    for (const zz of [h.z - h.hd + 0.4, h.z, h.z + h.hd - 0.4]) {
      I.box('hsVermilion', x - 0.22, F, zz - 0.22, x + 0.22, F + 5.3, zz + 0.22, { name: 'hall post' });
    }
    I.box('hsTimberDark', x - 0.2, F + 2.8, h.z - h.hd + 0.6, x + 0.2, F + 3.0, h.z + h.hd - 0.6, { name: 'hall rail' });
  }
  /* the beams over the open fronts */
  for (const zz of [h.z + h.hd - 0.3, h.z - h.hd + 0.3]) {
    I.box('hsVermilionDark', h.x - h.hw, F + 4.75, zz - 0.2, h.x + h.hw, F + 5.3, zz + 0.2, { name: 'hall beam' });
  }
  I.roof({ m: 'hsBark', snow: 'npRoofSnow', under: 'hsTimberDark', x: h.x, z: h.z, y: F + 5.9, ax: h.hw + 2.6, az: h.hd + 2.8, bx: h.hw - 4, bz: 0.5, rise: 5.4, t: 0.6, up: 0.8, name: 'hall roof' });
  /* the sacred rope across the front, its shide, the bell and the box */
  const zr = h.z + h.hd + 0.15;
  const at = rope(I, 'hsStraw', [h.x - 8.5, F + 4.65, zr], [h.x + 8.5, F + 4.65, zr], 0.7, 0.32);
  for (const t of [0.25, 0.5, 0.75]) {
    const [x, y] = at(t);
    shide(I, x, y - 0.3, zr, true);
  }
  for (const t of [0.12, 0.88]) {
    const [x, y] = at(t);
    I.cap('hsStraw', [x, y - 0.25, zr], [x, y - 0.95, zr], 0.07, { kind: 'pole', name: 'rope tassel' });
  }
  I.ball('hsGold', h.x, F + 4.15, zr - 0.6, 0.32, 1);
  for (let k = 0; k < 6; k += 1) {
    I.cap(k % 2 ? 'hsWhite' : 'hsRed', [h.x, F + 3.85 - k * 0.47, zr - 0.6], [h.x, F + 3.85 - (k + 1) * 0.47, zr - 0.6], 0.05, { kind: 'pole', name: 'bell rope' });
  }
  I.box('hsTimberDark', h.x - 1.6, F, h.z + h.hd - 1.6, h.x + 1.6, F + 0.9, h.z + h.hd - 0.8, { name: 'offering box' });
  for (let k = 0; k < 6; k += 1) {
    I.paint('hsTimber', h.x - 1.5 + k * 0.52, F + 0.9, h.z + h.hd - 1.55, h.x - 1.3 + k * 0.52, F + 0.94, h.z + h.hd - 0.85);
  }
  /* big paper lanterns hung under the front eave, outside the window */
  for (const sd of [-1, 1]) {
    const x = h.x + sd * 6;
    I.cyl('hsBlack', [x, F + 5.3, zr + 0.4], [x, F + 5.05, zr + 0.4], 0.32, 10);
    I.ball('hsLanternRed', x, F + 4.55, zr + 0.4, 0.5, 1.1);
    I.cap('hsLanternRed', [x, F + 4.45, zr + 0.4], [x, F + 4.65, zr + 0.4], 0.45, { kind: 'pole', name: 'big lantern', draw: false });
    I.cyl('hsBlack', [x, F + 4.0, zr + 0.4], [x, F + 3.95, zr + 0.4], 0.3, 10);
  }
  for (const sd of [-1, 1]) {
    kadomatsu(I, h.x + sd * 3.6, h.z + h.hd + 2.8, T1);
  }
}

/* The main sanctuary behind, raised high and closed, in its fence. */
function honden(I) {
  const x = HONDEN.x;
  const z = HONDEN.z;
  I.box('hsTimberDark', x - 4.4, T1, z - 4.6, x + 4.4, T1 + 2.0, z + 4.6, { name: 'sanctuary floor' });
  I.box('hsPlaster', x - 3.8, T1 + 2.0, z - 4.0, x + 3.8, T1 + 5.6, z + 4.0, { name: 'sanctuary' });
  for (const dx of [-3.8, 0, 3.8]) {
    for (const dz of [-4.0, 4.0]) {
      I.box('hsVermilion', x + dx - 0.2, T1 + 2.0, z + dz - 0.2, x + dx + 0.2, T1 + 5.6, z + dz + 0.2, { name: 'sanctuary post' });
    }
  }
  I.paint('hsGold', x - 1.0, T1 + 2.4, z + 4.0, x + 1.0, T1 + 4.6, z + 4.06);
  I.paint('hsBlack', x - 0.9, T1 + 2.5, z + 4.06, x + 0.9, T1 + 4.5, z + 4.1);
  const ridge = T1 + 5.9 + 2.6;
  I.roof({ m: 'hsCopper', snow: 'npRoofSnow', under: 'hsTimberDark', x, z, y: T1 + 5.9, ax: 5.8, az: 6.6, bx: 4.4, bz: 0.3, rise: 2.6, t: 0.4, up: 0.35, name: 'sanctuary roof' });
  /* the katsuogi logs on the ridge and the chigi crossed at its ends */
  for (let k = -2; k <= 2; k += 1) {
    I.cap('hsGold', [x + k * 1.4, ridge + 0.3, z - 0.75], [x + k * 1.4, ridge + 0.3, z + 0.75], 0.22, { kind: 'pole', name: 'katsuogi' });
  }
  for (const sd of [-1, 1]) {
    for (const dz of [-1, 1]) {
      I.cap('hsCopper', [x + sd * 4.4, ridge - 0.2, z], [x + sd * 4.75, ridge + 1.3, z + dz * 0.85], 0.1, { kind: 'pole', name: 'chigi' });
    }
  }
  /* the tamagaki fence, a gate in its front */
  const fx = 7.2;
  const fz0 = z - 7.2;
  const fz1 = z + 7.2;
  const rail = (x0, z0, x1, z1) => {
    for (const yy of [0.55, 1.25]) {
      I.box('hsVermilion', x0, T1 + yy, z0, x1, T1 + yy + 0.12, z1, { name: 'fence rail' });
    }
  };
  rail(x - fx, fz0 - 0.06, x + fx, fz0 + 0.06);
  rail(x - fx - 0.06, fz0, x - fx + 0.06, fz1);
  rail(x + fx - 0.06, fz0, x + fx + 0.06, fz1);
  rail(x - fx, fz1 - 0.06, x - 1.6, fz1 + 0.06);
  rail(x + 1.6, fz1 - 0.06, x + fx, fz1 + 0.06);
  const posts = [];
  for (let u = -fx; u <= fx + 1e-6; u += 1.8) {
    posts.push([x + u, fz0]);
    if (Math.abs(u) >= 1.6) {
      posts.push([x + u, fz1]);
    }
  }
  for (let v = fz0 + 1.8; v < fz1 - 0.5; v += 1.8) {
    posts.push([x - fx, v], [x + fx, v]);
  }
  for (const [px, pz] of posts) {
    I.box('hsVermilion', px - 0.1, T1, pz - 0.1, px + 0.1, T1 + 1.55, pz + 0.1, { name: 'fence post' });
    I.box('hsBlack', px - 0.12, T1 + 1.55, pz - 0.12, px + 0.12, T1 + 1.65, pz + 0.12, { name: 'fence post' });
  }
}

/* The kagura stage, where the shrine maidens dance at New Year: a raised
 * floor open on every side under its roof, flown straight through
 * (THE DANCE STAGE). */
export const KAGURA = { x: 21, z: -47, hw: 4.5, hd: 3.5, floor: 1.0 };
function kaguraden(I) {
  const k = KAGURA;
  const F = T1 + k.floor;
  I.box('hsTimberDark', k.x - k.hw, T1, k.z - k.hd, k.x + k.hw, F, k.z + k.hd, { name: 'dance stage' });
  I.paint('hsEma', k.x - k.hw + 0.1, F, k.z - k.hd + 0.1, k.x + k.hw - 0.1, F + 0.03, k.z + k.hd - 0.1);
  for (const dx of [-k.hw + 0.2, 0, k.hw - 0.2]) {
    for (const dz of [-k.hd + 0.2, k.hd - 0.2]) {
      I.post('hsVermilion', k.x + dx, k.z + dz, F, F + 3.8, 0.18, { kind: 'pole', name: 'dance stage post' });
    }
  }
  for (const dz of [-k.hd + 0.2, k.hd - 0.2]) {
    I.box('hsVermilionDark', k.x - k.hw, F + 3.5, k.z + dz - 0.15, k.x + k.hw, F + 3.8, k.z + dz + 0.15, { name: 'dance stage beam' });
  }
  /* the steps up its south side, a curtain of red and white along its
   * floor's edge */
  for (let s = 0; s < 3; s += 1) {
    I.box('hsTimber', k.x - 1.2, T1, k.z + k.hd + s * 0.4, k.x + 1.2, F - s * 0.33, k.z + k.hd + (s + 1) * 0.4, { name: 'dance stage step' });
  }
  for (let s = 0; s < 18; s += 1) {
    const x0 = k.x - k.hw + (s * 2 * k.hw) / 18;
    I.paint(s % 2 ? 'hsWhite' : 'hsRed', x0, T1 + 0.1, k.z + k.hd, x0 + (2 * k.hw) / 18, F - 0.05, k.z + k.hd + 0.04);
  }
  I.roof({ m: 'hsCopper', snow: 'npRoofSnow', under: 'hsTimberDark', x: k.x, z: k.z, y: F + 4.2, ax: k.hw + 1.6, az: k.hd + 1.6, bx: k.hw - 1.2, bz: 0.3, rise: 2.4, t: 0.4, up: 0.45, name: 'dance stage roof' });
  /* the paper lanterns along its front beam */
  for (const dx of [-3, -1, 1, 3]) {
    I.ball('hsLantern', k.x + dx, F + 3.1, k.z + k.hd - 0.2, 0.22, 1.3);
    I.cap('hsLantern', [k.x + dx, F + 3.05, k.z + k.hd - 0.2], [k.x + dx, F + 3.15, k.z + k.hd - 0.2], 0.19, { kind: 'pole', name: 'lantern', draw: false });
  }
}

/* The amulet office east of the stair's top: a long low hall, its west
 * front a counter under a red curtain. */
function amuletShop(I) {
  const x0 = 17;
  const x1 = 23;
  const z0 = 23;
  const z1 = 33;
  I.box('hsPlaster', x0, T1, z0, x1, T1 + 3.2, z1, { name: 'amulet office' });
  I.box('hsTimberDark', x0 - 0.05, T1, z0 - 0.05, x1 + 0.05, T1 + 0.9, z1 + 0.05, { name: 'amulet office' });
  I.paint('hsRed', x0 - 0.06, T1 + 1.9, z0 + 0.5, x0, T1 + 2.8, z1 - 0.5);
  I.paint('hsWhite', x0 - 0.06, T1 + 1.0, z0 + 0.5, x0, T1 + 1.9, z1 - 0.5);
  for (let k = 0; k < 6; k += 1) {
    I.paint(['hsGold', 'hsRed', 'hsIndigo', 'hsWhite', 'hsKiteYellow', 'hsBamboo'][k], x0 - 0.1, T1 + 1.15, z0 + 1.2 + k * 1.4, x0 - 0.06, T1 + 1.6, z0 + 1.9 + k * 1.4);
  }
  for (const z of [z0, (z0 + z1) / 2, z1]) {
    I.box('hsVermilion', x0 - 0.2, T1, z - 0.2, x0 + 0.2, T1 + 3.2, z + 0.2, { name: 'amulet office post' });
  }
  I.roof({ m: 'hsCopper', snow: 'npRoofSnow', under: 'hsTimberDark', x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: T1 + 3.6, ax: (x1 - x0) / 2 + 1.2, az: (z1 - z0) / 2 + 1.0, bx: 0.3, bz: (z1 - z0) / 2 - 1.5, rise: 1.8, t: 0.35, up: 0.3, name: 'amulet office roof' });
}

/* Kazaridaru: the wall of sake barrels given to the shrine, three
 * shelves of them under a little roof, each wrapped in its brewer's
 * colours. Solid as the stack, which is all barrel. */
function sakeBarrels(I) {
  const x0 = -22;
  const x1 = -12;
  const z = 3;
  I.box('hsTimberDark', x0, T1, z - 0.6, x1, T1 + 3.0, z + 0.6, { draw: false, kind: 'wall', name: 'sake barrels' });
  for (let row = 0; row < 3; row += 1) {
    I.box('hsTimberDark', x0 - 0.1, T1 + row * 1.0, z - 0.6, x1 + 0.1, T1 + row * 1.0 + 0.1, z + 0.6, { solid: false });
    for (let k = 0; k < 11; k += 1) {
      const bx = x0 + 0.45 + k * 0.91;
      const y = T1 + row * 1.0 + 0.1;
      I.cyl('hsStraw', [bx, y, z], [bx, y + 0.86, z], 0.44, 10, 0.42);
      const lab = ['hsRed', 'hsIndigo', 'hsGold', 'hsBlack', 'hsRed', 'hsBamboo', 'hsIndigo'][(k + row * 3) % 7];
      I.paint(lab, bx - 0.26, y + 0.2, z + 0.4, bx + 0.26, y + 0.66, z + 0.45);
      I.cyl('hsBlack', [bx, y + 0.1, z], [bx, y + 0.16, z], 0.45, 10);
    }
  }
  for (const x of [x0 - 0.15, x1 + 0.15]) {
    I.post('hsTimberDark', x, z, T1, T1 + 3.6, 0.1, { kind: 'pole', name: 'barrel rack post' });
  }
  I.roof({ m: 'hsBark', snow: 'npRoofSnow', under: 'hsTimberDark', x: (x0 + x1) / 2, z, y: T1 + 3.7, ax: (x1 - x0) / 2 + 0.8, az: 1.3, bx: (x1 - x0) / 2 - 0.4, bz: 0.15, rise: 0.8, t: 0.25, up: 0.2, name: 'barrel rack roof' });
}

/*
 * DONDO-YAKI: the tower of bamboo the New Year's pine and charms are
 * burnt in, in mid January. Ten poles leant to a point, tied in three
 * rings, the gaps at its foot wide enough to fly in one side and out the
 * other (THROUGH THE DONDO).
 */
export const DONDO = { x: -26, z: -46, R: 3.8, h: 11, poles: 10 };
function dondo(I) {
  const d = DONDO;
  const apex = [d.x, T1 + d.h, d.z];
  for (let k = 0; k < d.poles; k += 1) {
    const a = ((k + 0.5) / d.poles) * Math.PI * 2;
    const foot = [d.x + Math.cos(a) * d.R, T1, d.z + Math.sin(a) * d.R];
    const top = [d.x + Math.cos(a) * 0.35, T1 + d.h + 1.2, d.z + Math.sin(a) * 0.35];
    I.cap('hsBamboo', foot, top, 0.12, { kind: 'pole', name: 'dondo pole' });
  }
  for (const [y, rr] of [[0.35, 0.09], [0.6, 0.09], [0.82, 0.07]]) {
    const rad = d.R * (1 - y) + 0.15;
    for (let k = 0; k < d.poles; k += 1) {
      const a0 = ((k + 0.5) / d.poles) * Math.PI * 2;
      const a1 = ((k + 1.5) / d.poles) * Math.PI * 2;
      I.cap('hsStraw', [d.x + Math.cos(a0) * rad, T1 + d.h * y, d.z + Math.sin(a0) * rad], [d.x + Math.cos(a1) * rad, T1 + d.h * y, d.z + Math.sin(a1) * rad], rr, { kind: 'pole', name: 'dondo rope' });
    }
  }
  /* the pine and the charms bound in round its waist */
  I.lines.push({ name: 'THROUGH THE DONDO, IN AND OUT', a: [d.x - d.R - 1.5, T1 + 0.8, d.z], b: [d.x + d.R + 1.5, T1 + 0.8, d.z], r: 0.55 });
  I.ball('hsPine', apex[0], T1 + d.h * 0.72, apex[2], 1.0, 1.4);
  I.cap('hsPine', [apex[0], T1 + d.h * 0.66, apex[2]], [apex[0], T1 + d.h * 0.78, apex[2]], 0.75, { kind: 'wall', name: 'dondo pine', draw: false });
  I.paint('hsPaving', d.x - d.R - 1.2, T1, d.z - d.R - 1.2, d.x + d.R + 1.2, T1 + 0.05, d.z + d.R + 1.2);
}

/* The ishigaki's courses: lines of darker stone round its three faces. */
function ishigakiCourses(I) {
  const p = PREC;
  for (const y of [1.6, 3.3, 5.0]) {
    I.paint('hsStoneDark', p.x0 - 0.03, y, p.z0, p.x0, y + 0.12, p.z1);
    I.paint('hsStoneDark', p.x1, y, p.z0, p.x1 + 0.03, y + 0.12, p.z1);
    I.paint('hsStoneDark', p.x0, y, p.z1, -STAIRS.hw - 1.1, y + 0.12, p.z1 + 0.03);
    I.paint('hsStoneDark', STAIRS.hw + 1.1, y, p.z1, p.x1, y + 0.12, p.z1 + 0.03);
  }
  /* the corners' long and short stones, interlocking up each corner */
  for (const [x, z] of [[p.x0, p.z1], [p.x1, p.z1]]) {
    for (let k = 0; k < 6; k += 1) {
      const y = 0.15 + k * 1.15;
      const long = k % 2 === 0;
      const sx = x < 0 ? 1 : -1;
      I.paint('hsStone', Math.min(x, x + sx * (long ? 2.2 : 1.1)), y, z, Math.max(x, x + sx * (long ? 2.2 : 1.1)), y + 0.95, z + 0.05);
      I.paint('hsStone', x - (x < 0 ? 0.05 : 0) , y, z - (long ? 1.1 : 2.2), x + (x < 0 ? 0 : 0.05), y + 0.95, z);
    }
  }
}

/* A rack of ema, the wooden wishes, or of omikuji papers tied on. */
function emaRack(I, x, z, m) {
  for (const dx of [-3, 3]) {
    I.post('hsTimberDark', x + dx, z, T1, T1 + 2.2, 0.09, { kind: 'pole', name: 'rack post' });
  }
  for (const y of [1.0, 1.6]) {
    I.box('hsTimber', x - 3, T1 + y, z - 0.05, x + 3, T1 + y + 0.07, z + 0.05, { name: 'rack bar' });
  }
  I.prism('hsBark', 'x', [[z - 0.55, T1 + 2.15], [z, T1 + 2.55], [z + 0.55, T1 + 2.15], [z + 0.55, T1 + 2.1], [z, T1 + 2.48], [z - 0.55, T1 + 2.1]], x - 3.4, x + 3.4);
  I.box('hsBark', x - 3.4, T1 + 2.12, z - 0.2, x + 3.4, T1 + 2.3, z + 0.2, { draw: false, kind: 'wall', name: 'rack roof' });
  /* the hung boards or papers fill the rack: solid as the rack's panel */
  I.box(m, x - 2.9, T1 + 0.8, z - 0.1, x + 2.9, T1 + 1.62, z + 0.1, { draw: false, kind: 'wall', name: 'ema' });
  I.dress(() => {
    for (const [y, row] of [[1.0, 0], [1.6, 1]]) {
      for (let k = 0; k < 24; k += 1) {
        const ex = x - 2.8 + k * 0.243 + (row ? 0.12 : 0);
        for (const sd of [-1, 1]) {
          const ez = z + sd * 0.07;
          if (m === 'hsEma') {
            I.box('hsEma', ex - 0.09, T1 + y - 0.18, ez - 0.012, ex + 0.09, T1 + y - 0.02, ez + 0.012);
          } else {
            I.box('hsPaper', ex - 0.03, T1 + y - 0.1, ez - 0.03, ex + 0.03, T1 + y + 0.04, ez + 0.03);
          }
        }
      }
    }
  });
}

/* The sacred tree: a great cedar with a rope round its trunk. */
function shinboku(I) {
  const { x, z } = SHINBOKU;
  const y = T1;
  I.cyl('npBark', [x, y - 0.1, z], [x, y + 2, z], 1.6, 12, 1.25);
  I.cyl('npBark', [x, y + 2, z], [x, y + 14, z], 1.25, 12, 0.8);
  I.cap('npBark', [x, y, z], [x, y + 13.5, z], 0.8, { kind: 'tree', name: 'sacred tree', draw: false });
  I.cap('npBark', [x, y + 0.9, z], [x, y + 1.8, z], 1.2, { kind: 'tree', name: 'sacred tree', draw: false });
  const tiers = 6;
  /* drawn as the forest's cedars are on Medium and High (./index.js) */
  const sacred = { x, z, base: y + 6, h: 6 * 4.2 + 6.2, R: 7.5, m: 'npFirDark', spin: 0.7, tiers: [] };
  for (let k = 0; k < tiers; k += 1) {
    const rk = 7.5 * (1 - 0.14 * k);
    const b = y + 6 + k * 4.2;
    I.cone('npFirDark', x, b, z, rk, 6.2, 9);
    I.cones[I.cones.length - 1].cedar = true;
    I.cone('npSnowTip', x, b + 2.8, z, rk * 0.62, 3.4, 9);
    I.cones[I.cones.length - 1].cedar = true;
    sacred.tiers.push({ b, th: 6.2, rk });
  }
  sacred.cell = I.cones[I.cones.length - 1];
  (I.cedars || (I.cedars = [])).push(sacred);
  I.cap('npFir', [x, y + 9, z], [x, y + 20, z], 2.4, { kind: 'canopy', name: 'sacred tree crown', draw: false });
  /* the rope round the trunk and its shide */
  const n = 14;
  const R = 1.48;
  const yr = y + 3.2;
  for (let k = 0; k < n; k += 1) {
    const a0 = (k / n) * Math.PI * 2;
    const a1 = ((k + 1) / n) * Math.PI * 2;
    I.cap('hsStraw', [x + Math.cos(a0) * R, yr, z + Math.sin(a0) * R], [x + Math.cos(a1) * R, yr, z + Math.sin(a1) * R], 0.2, { kind: 'pole', name: 'tree rope' });
  }
  for (const a of [Math.PI * 0.35, Math.PI * 0.6, Math.PI * 0.85]) {
    shide(I, x + Math.cos(a) * (R + 0.2), yr - 0.15, z + Math.sin(a) * (R + 0.2), false);
  }
  /* a low stone fence round it */
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2;
    I.post('hsStone', x + Math.cos(a) * 3.4, z + Math.sin(a) * 3.4, y, y + 0.8, 0.14, { kind: 'pole', name: 'tree fence' });
  }
}

/* ------------------------------------------------------------------ */
/* The torii tunnel                                                     */
/* ------------------------------------------------------------------ */

/*
 * SENBON TORII, the tunnel of a hundred gates: small torii a pace apart
 * from the precinct's back up the hill's stair to the summit. The tunnel
 * is measured end to end by scripts/hatsuhi-check.js as two straight
 * lines (I.lines): across the precinct, and up the stair.
 */
export const TUNNEL = { x: 34, z0: -44, zEnd: -137, span: 2.9, H: 3.0, r: 0.13, pitch: 1.3, tread: 0.8 };
const STEPS = Math.round((HILL.z0 - HILL.z1) / TUNNEL.tread);
const RISE = (T2 - T1) / STEPS;

/* The tunnel's floor at z: the precinct, a stair step, or the summit. */
export function tunnelFloor(z) {
  if (z >= HILL.z0) {
    return T1;
  }
  if (z <= HILL.z1) {
    return T2;
  }
  const k = Math.min(STEPS - 1, Math.floor((HILL.z0 - z) / TUNNEL.tread));
  return T1 + (k + 1) * RISE;
}

function tunnel(I) {
  const t = TUNNEL;
  const hw = t.span / 2 + 0.35;
  /* the stair, stone steps on the slope */
  for (let k = 0; k < STEPS; k += 1) {
    const z1 = HILL.z0 - k * t.tread;
    const z0 = z1 - t.tread;
    const top = T1 + (k + 1) * RISE;
    I.box('hsStone', t.x - hw, top - 1.0, z0, t.x + hw, top, z1, { name: 'tunnel stair' });
  }
  I.box('hsPaving', t.x - hw, T2 - 0.2, t.zEnd - 4, t.x + hw, T2 + 0.03, HILL.z1, { solid: false, cast: false });
  let n = 0;
  for (let z = t.z0; z >= t.zEnd - 1e-9; z -= t.pitch) {
    const y = tunnelFloor(z);
    torii(I, { x: t.x, z, y, span: t.span, H: t.H, r: t.r, axis: 'x', fine: false });
    n += 1;
  }
  /* small fox shrines at the tunnel's foot, and lanterns along it */
  for (const sd of [-1, 1]) {
    toro(I, t.x + sd * 2.6, t.z0 + 2.5, T1, 0.9);
  }
  I.lines.push(
    { name: 'TORII TUNNEL, PRECINCT', a: [t.x, T1 + 1.25, t.z0 + 1], b: [t.x, T1 + 1.25, HILL.z0], r: 0.85 },
    { name: 'TORII TUNNEL, UP THE HILL', a: [t.x, T1 + 1.25, HILL.z0], b: [t.x, T2 + 1.25, HILL.z1], r: 0.85 },
    { name: 'TORII TUNNEL, SUMMIT', a: [t.x, T2 + 1.25, HILL.z1], b: [t.x, T2 + 1.25, t.zEnd - 1], r: 0.85 },
  );
  return n;
}

/* ------------------------------------------------------------------ */
/* The hill, the summit and the stage                                  */
/* ------------------------------------------------------------------ */

export const STAGE = { x0: -112, x1: -90, z0: -184, z1: -158, cols: [-110.5, -105, -99.5, -94], rows: [-182.5, -176.75, -171, -165.25, -159.5], levels: [6, 12, 18, 24, 29.5], post: 0.34, beam: 0.34 };
export const OKU = { x: TUNNEL.x, z: -153, torii: -141.5 };
export const FALL = { z0: -214, z1: -203 };

function hill(I) {
  const h = HILL;
  /* drawn: the slope and the summit as one prism of snow, the west face
   * as a skin of rock, and solid as steps under the slope */
  const profile = [[h.z0, 0], [h.z0, T1], [h.z1, T2], [h.back, T2], [h.back, 0]];
  I.prism('hsSnowHill', 'x', profile, h.x0, h.x1);
  I.prism('hsRock', 'x', profile, h.x0 - 0.5, h.x0);
  const n = 44;
  const dz = (h.z0 - h.z1) / n;
  for (let i = 0; i < n; i += 1) {
    const za = h.z0 - i * dz;
    I.hidden(h.x0 - 0.5, -1, za - dz, h.x1, slopeY(za), za, 'wall', 'hillside');
  }
  I.hidden(h.x0 - 0.5, -1, h.back, h.x1, T2, h.z1, 'wall', 'summit');
  /* THE CLIFFS AS A MANGAKA DRAWS THEM. The owner, 2026-12-22: "less poly
   * world". A flat wall of rock with a few boxes on it is the poly world
   * cliff. A drawn one is a run of rock columns shouldered against each
   * other, each a chamfered block with a ledge of snow on top and a
   * narrower block above it, so the pen finds an edge every few metres and
   * the ramp a lit and a shaded side on each. Down the whole west face and
   * along the 7 m foot of the slope either side of the precinct. Each
   * level is solid as a box inside its chamfers; kept clear of the stage's
   * posts and the frozen fall. */
  const br = rng(91);
  const column = (face, a0, a1, base, top, out, snowTop) => {
    /* face 'w': the west face at x = h.x0 - 0.5, out toward -x, along z;
     * face 's': the slope's foot at z = h.z0, out toward +z, along x */
    const c = Math.min(out, a1 - a0) * br.range(0.25, 0.45);
    const P = (o, t) => (face === 'w' ? [h.x0 - 0.5 - o, t] : [t, h.z0 + o]);
    const pts = [P(0, a0), P(out - c, a0), P(out, a0 + c), P(out, a1 - c), P(out - c, a1), P(0, a1)];
    I.poly(snowTop ? 'npSnow' : 'hsRock', ['hsStone', 'hsWall', 'hsStoneDark'][Math.floor(br.range(0, 2.999))], pts, base, top);
    const o0 = 0;
    const o1 = out - c * 0.5;
    const [x0, z0] = P(o0, a0 + c * 0.5);
    const [x1, z1] = P(o1, a1 - c * 0.5);
    I.hidden(Math.min(x0, x1), base, Math.min(z0, z1), Math.max(x0, x1), top, Math.max(z0, z1), 'wall', 'cliff');
  };
  for (let z = h.z0 - 0.5; z > h.back + 3;) {
    const w = br.range(2.2, 4.6);
    const z0 = z - w;
    const skip = z > FALL.z0 - 3 && z0 < FALL.z1 + 3;
    /* behind the stage's posts, shallow, a clear metre and more from them */
    const behind = z > STAGE.z0 - 4 && z0 < STAGE.z1 + 4;
    if (!skip) {
      const face = Math.min(slopeY(z), slopeY(z0));
      const out = behind ? br.range(0.6, 1.6) : br.range(1.4, 4.2);
      const t1 = face * br.range(0.3, 0.85);
      column('w', z0, z, 0, t1, out, true);
      if (br.chance(0.75)) {
        column('w', z0 + w * 0.1, z - w * 0.1, t1, face * br.range(0.82, 0.98), out * br.range(0.35, 0.65), true);
      }
    }
    z = z0 - br.range(0, 0.3);
  }
  for (const [xa, xb] of [[h.x0 - 0.5, PREC.x0 - 2], [PREC.x1 + 2, h.x1]]) {
    for (let x = xa; x < xb;) {
      const w = br.range(2.4, 4.8);
      const x1 = Math.min(xb, x + w);
      const out = br.range(0.7, 1.8);
      const t1 = T1 * br.range(0.5, 0.85);
      column('s', x, x1, 0, t1, out, true);
      if (br.chance(0.7)) {
        column('s', x + w * 0.1, x1 - w * 0.1, t1, T1 * br.range(0.88, 1.0), out * br.range(0.35, 0.6), true);
      }
      x = x1 + br.range(0, 0.3);
    }
  }
  /* rock outcrops on the west face, so it is not one flat wall */
  for (const [z, y, rr] of [[-80, 3, 2.4], [-110, 6, 3.0], [-140, 9, 2.6], [-165, 5, 3.2], [-215, 12, 2.8], [-250, 7, 3.4], [-285, 15, 3.0]]) {
    I.ball('hsRock', h.x0 - 0.5, y, z, rr, 1.4);
    I.cap('hsRock', [h.x0 - 0.5, y - rr * 0.6, z], [h.x0 - 0.5, y + rr * 0.6, z], rr * 0.62, { kind: 'wall', name: 'outcrop', draw: false });
  }
}

/*
 * THE STAGE: a deck out from the summit over the valley, on a lattice of
 * posts tied by nuki at three heights, every cell of it a window a quad
 * can thread. The hall behind it stands on the summit.
 */
function stage(I) {
  const s = STAGE;
  I.box('hsTimber', s.x0, T2 - 0.6, s.z0, s.x1, T2, s.z1, { name: 'stage deck' });
  I.paint('hsEma', s.x0 + 0.1, T2, s.z0 + 0.1, s.x1, T2 + 0.03, s.z1 - 0.1);
  for (const x of s.cols) {
    for (const z of s.rows) {
      I.post('hsTimber', x, z, 0, T2 - 0.6, s.post, { kind: 'pole', name: 'stage post' });
      I.box('hsStone', x - 0.55, 0, z - 0.55, x + 0.55, 0.45, z + 0.55, { name: 'post footing' });
    }
  }
  for (const y of s.levels) {
    for (const z of s.rows) {
      I.box('hsTimberDark', s.x0 + 0.5, y, z - s.beam / 2, s.x1 - 0.02, y + s.beam, z + s.beam / 2, { name: 'stage nuki' });
    }
    for (const x of s.cols) {
      I.box('hsTimberDark', x - s.beam / 2, y, s.z0 + 0.5, x + s.beam / 2, y + s.beam, s.z1 - 0.5, { name: 'stage nuki' });
    }
  }
  /* the rail round the deck's three open sides */
  const rail = (x0, z0, x1, z1) => {
    I.box('hsVermilion', x0, T2 + 0.95, z0, x1, T2 + 1.1, z1, { name: 'stage rail' });
    I.box('hsVermilion', x0, T2 + 0.45, z0, x1, T2 + 0.55, z1, { name: 'stage rail' });
  };
  rail(s.x0, s.z0, s.x0 + 0.15, s.z1);
  rail(s.x0, s.z0, s.x1, s.z0 + 0.15);
  rail(s.x0, s.z1 - 0.15, s.x1, s.z1);
  for (let z = s.z0; z <= s.z1 + 1e-6; z += 2.6) {
    I.box('hsVermilion', s.x0, T2, z - 0.08, s.x0 + 0.16, T2 + 1.15, z + 0.08, { name: 'stage rail post' });
  }
  for (let x = s.x0 + 2.6; x < s.x1; x += 2.6) {
    for (const z of [s.z0 + 0.08, s.z1 - 0.08]) {
      I.box('hsVermilion', x - 0.08, T2, z - 0.08, x + 0.08, T2 + 1.15, z + 0.08, { name: 'stage rail post' });
    }
  }
  /* the hall behind, its roof out over the deck's back */
  const hx = -76;
  const hz = (s.z0 + s.z1) / 2;
  I.box('hsPlaster', -89.6, T2, hz - 15, -62, T2 + 7, hz + 15, { name: 'stage hall' });
  for (let z = hz - 15; z <= hz + 15 + 1e-6; z += 5) {
    I.box('hsVermilion', -89.9, T2, z - 0.3, -89.3, T2 + 7, z + 0.3, { name: 'stage hall post' });
  }
  I.paint('hsTimberDark', -89.7, T2 + 0.4, hz - 12, -89.6, T2 + 5.4, hz + 12);
  I.roof({ m: 'hsBark', snow: 'npRoofSnow', under: 'hsTimberDark', x: hx, z: hz, y: T2 + 7.6, ax: 16.0, az: 18.0, bx: 7.0, bz: 8.0, rise: 6.2, t: 0.7, up: 0.8, name: 'stage hall roof' });
  /* the frozen fall down the face south of the stage, and its pool */
  const f = FALL;
  I.box('npIce', HILL.x0 - 1.3, 0, f.z0, HILL.x0 - 0.5, T2 - 0.1, f.z1, { name: 'frozen fall' });
  I.box('npIceDeep', HILL.x0 - 2.0, 0, f.z0 + 1.5, HILL.x0 - 1.3, T2 * 0.6, f.z1 - 1.5, { name: 'frozen fall' });
  I.box('npIceBlue', HILL.x0 - 2.5, 0, f.z0 + 3, HILL.x0 - 2.0, T2 * 0.3, f.z1 - 3, { name: 'frozen fall' });
  I.poly('npLakeIce', 'hsRock', [[HILL.x0 - 14, f.z0 - 6], [HILL.x0 - 0.5, f.z0 - 6], [HILL.x0 - 0.5, f.z1 + 6], [HILL.x0 - 14, f.z1 + 6]], 0, 0.06);
  I.box('npIce', HILL.x0 - 1.0, T2 - 1.8, f.z0 - 6, HILL.x0 - 0.5, T2, f.z1 + 6, { draw: false, kind: 'wall', name: 'icicles' });
  I.dress(() => {
    for (let z = f.z0 - 5.5; z < f.z1 + 5.5; z += 0.7) {
      const len = 0.6 + ((Math.abs(z * 7.3) % 1) * 1.1);
      I.cone('npIce', HILL.x0 - 0.75, T2, z, 0.16, -len, 5);
    }
  });
}

/* The inner shrine at the top of the tunnel, its torii and its foxes. */
function okunoin(I) {
  const o = OKU;
  I.box('hsStone', o.x - 4.6, T2, o.z - 4.8, o.x + 4.6, T2 + 0.6, o.z + 4.8, { name: 'inner shrine base' });
  I.box('hsPlaster', o.x - 3.6, T2 + 0.6, o.z - 3.8, o.x + 3.6, T2 + 4.0, o.z + 3.8, { name: 'inner shrine' });
  for (const dx of [-3.6, 3.6]) {
    for (const dz of [-3.8, 3.8]) {
      I.box('hsVermilion', o.x + dx - 0.2, T2 + 0.6, o.z + dz - 0.2, o.x + dx + 0.2, T2 + 4.0, o.z + dz + 0.2, { name: 'inner shrine post' });
    }
  }
  I.paint('hsVermilionDark', o.x - 1.2, T2 + 0.8, o.z + 3.8, o.x + 1.2, T2 + 3.2, o.z + 3.86);
  I.roof({ m: 'hsCopper', snow: 'npRoofSnow', under: 'hsTimberDark', x: o.x, z: o.z, y: T2 + 4.4, ax: 5.4, az: 6.2, bx: 3.4, bz: 0.3, rise: 2.4, t: 0.4, up: 0.4, name: 'inner shrine roof' });
  torii(I, { x: o.x, z: o.torii, y: T2, span: 4.4, H: 4.4, r: 0.2, axis: 'x' });
  for (const sd of [-1, 1]) {
    const x = o.x + sd * 3.4;
    const z = o.z + 6.6;
    I.box('hsStone', x - 0.45, T2, z - 0.6, x + 0.45, T2 + 1.1, z + 0.6, { name: 'fox pedestal' });
    I.box('hsStone', x - 0.22, T2 + 1.1, z - 0.4, x + 0.22, T2 + 1.75, z + 0.2, { name: 'fox' });
    I.ball('hsStone', x, T2 + 1.9, z + 0.05, 0.22, 1.1);
    I.cap('hsStone', [x, T2 + 1.85, z + 0.05], [x, T2 + 1.95, z + 0.05], 0.16, { kind: 'pole', name: 'fox', draw: false });
    for (const ex of [-0.11, 0.11]) {
      I.cone('hsStone', x + ex, T2 + 2.05, z + 0.05, 0.07, 0.22, 4);
    }
    I.cap('hsStone', [x, T2 + 1.25, z - 0.4], [x - sd * 0.1, T2 + 1.9, z - 0.75], 0.08, { kind: 'pole', name: 'fox tail' });
    I.box('hsRed', x - 0.24, T2 + 1.42, z - 0.05, x + 0.24, T2 + 1.62, z + 0.23, { solid: false, cast: false });
  }
}

/* ------------------------------------------------------------------ */
/* The town, the field and the kites                                   */
/* ------------------------------------------------------------------ */

/* A town house: plaster over a timber ground floor, a tiled hip roof
 * under snow. Axis aligned, its ridge along `ridge`. */
function house(I, x0, z0, x1, z1, h, r) {
  const ridge = x1 - x0 > z1 - z0 ? 'x' : 'z';
  I.box('hsHouse', x0, 0, z0, x1, h, z1, { name: 'house' });
  I.box('hsHouseWood', x0 - 0.05, 0.3, z0 - 0.05, x1 + 0.05, Math.min(2.6, h * 0.45), z1 + 0.05, { solid: false });
  /* the upper floor's lattice windows, on every face */
  const wy0 = Math.min(2.6, h * 0.45) + 0.6;
  const wy1 = Math.min(h - 0.5, wy0 + 1.2);
  if (wy1 > wy0 + 0.4) {
    for (const [a0, a1, fixed, alongX, out] of [[x0, x1, z0, true, -1], [x0, x1, z1, true, 1], [z0, z1, x0, false, -1], [z0, z1, x1, false, 1]]) {
      const n = Math.max(1, Math.floor((a1 - a0) / 3.2));
      for (let k = 0; k < n; k += 1) {
        const c = a0 + ((k + 0.5) * (a1 - a0)) / n;
        /* the window, and the lattice's plaster bars across it, a line
         * for the pen every hand's width */
        const f0 = fixed + (out < 0 ? -0.06 : 0);
        const f1 = fixed + (out < 0 ? 0 : 0.06);
        const g0 = fixed + (out < 0 ? -0.1 : 0);
        const g1 = fixed + (out < 0 ? 0 : 0.1);
        if (alongX) {
          I.paint('hsHouseWood', c - 0.8, wy0, f0, c + 0.8, wy1, f1);
        } else {
          I.paint('hsHouseWood', f0, wy0, c - 0.8, f1, wy1, c + 0.8);
        }
        for (let b = -0.6; b <= 0.61; b += 0.3) {
          if (alongX) {
            I.paint('hsHouse', c + b - 0.04, wy0, g0, c + b + 0.04, wy1, g1, true);
          } else {
            I.paint('hsHouse', g0, wy0, c + b - 0.04, g1, wy1, c + b + 0.04, true);
          }
        }
      }
    }
  }
  /* the frame the plaster is laid in: a post at each corner and a beam
   * under the eave, a hand proud of the wall */
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
    I.paint('hsHouseWood', px - 0.14, 0, pz - 0.14, px + 0.14, h, pz + 0.14, true);
  }
  I.paint('hsHouseWood', x0 - 0.08, h - 0.35, z0 - 0.08, x1 + 0.08, h, z1 + 0.08, true);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const ax = (x1 - x0) / 2 + 0.7;
  const az = (z1 - z0) / 2 + 0.7;
  I.roof({
    m: 'hsTile', snow: 'npRoofSnow', under: 'hsHouseWood', x: cx, z: cz, y: h + 0.3, ax, az,
    bx: ridge === 'x' ? ax * 0.55 : 0.25, bz: ridge === 'z' ? az * 0.55 : 0.25, rise: Math.min(ax, az) * 0.55, t: 0.3, up: 0.15, name: 'house roof',
  });
  if (r.chance(0.5)) {
    I.box('hsHouse', x0 + 0.5, 0, z0 - 1.4, x0 + 1.9, 0.9, z0, { name: 'house step' });
  }
}

function town(I, r) {
  /* the street up to the great torii, houses either side of the start */
  for (const sd of [-1, 1]) {
    for (let z = 158; z < 214; z += r.range(9, 12)) {
      const x0 = sd * 12.5;
      const x1 = sd * (12.5 + r.range(8, 11));
      house(I, Math.min(x0, x1), z, Math.max(x0, x1), z + r.range(6.5, 8.5), r.range(5, 7.5), r);
    }
  }
  /* along the approach, either side, behind the lanterns */
  for (const sd of [-1, 1]) {
    for (let z = 106; z < 146; z += r.range(9, 12)) {
      const x0 = sd * 13.5;
      const x1 = sd * (13.5 + r.range(8, 11));
      house(I, Math.min(x0, x1), z, Math.max(x0, x1), z + r.range(6.5, 8.5), r.range(5, 7), r);
    }
  }
  /* the town south of the great torii */
  for (let row = 0; row < 3; row += 1) {
    const z = 178 + row * 15;
    for (let x = -200; x < 200; x += r.range(13, 17)) {
      if (Math.abs(x + 5) < 40 || r.chance(0.12)) {
        continue;
      }
      house(I, x, z, x + r.range(8, 11), z + r.range(7, 9), r.range(4.5, 7), r);
    }
  }
}

export const KITES = [
  { x: 34, y: 26, z: 118, m: 'hsKiteRed', face: 'hsWhite', at: [58, 168] },
  { x: 58, y: 20, z: 98, m: 'hsKiteBlue', face: 'hsKiteYellow', at: [80, 150] },
  { x: -38, y: 30, z: 128, m: 'hsWhite', face: 'hsKiteRed', at: [-60, 176] },
  { x: 76, y: 32, z: 136, m: 'hsKiteYellow', face: 'hsKiteRed', at: [96, 182] },
  { x: -64, y: 22, z: 104, m: 'hsKiteYellow', face: 'hsKiteBlue', at: [-84, 158] },
];

/* Kites over the field: a frame of bamboo, a painted face, a tail, and
 * the string down to a stake in the snow. Each is solid as drawn. */
function kites(I) {
  for (const k of KITES) {
    const w = 3.6;
    const h = 4.5;
    I.box(k.m, k.x - w / 2, k.y - h / 2, k.z - 0.04, k.x + w / 2, k.y + h / 2, k.z + 0.04, { name: 'kite' });
    I.box(k.face, k.x - 1.1, k.y - 0.9, k.z + 0.04, k.x + 1.1, k.y + 1.2, k.z + 0.07, { name: 'kite' });
    I.box('hsBlack', k.x - 0.55, k.y + 0.1, k.z + 0.07, k.x + 0.55, k.y + 0.55, k.z + 0.09, { name: 'kite' });
    I.box('hsBlack', k.x - 0.12, k.y - 0.6, k.z + 0.07, k.x + 0.12, k.y + 0.05, k.z + 0.09, { name: 'kite' });
    for (const [a, b] of [[[k.x - w / 2, k.y + h / 2, k.z - 0.08], [k.x + w / 2, k.y - h / 2, k.z - 0.08]], [[k.x + w / 2, k.y + h / 2, k.z - 0.08], [k.x - w / 2, k.y - h / 2, k.z - 0.08]]]) {
      I.cap('hsBamboo', a, b, 0.03, { kind: 'pole', name: 'kite frame' });
    }
    for (const dx of [-0.6, 0.6]) {
      for (let j = 0; j < 4; j += 1) {
        const sw = (j % 2 ? 0.15 : -0.15);
        I.box(j % 2 ? k.face : k.m, k.x + dx + sw - 0.1, k.y - h / 2 - (j + 1) * 0.8, k.z - 0.02, k.x + dx + sw + 0.1, k.y - h / 2 - j * 0.8, k.z + 0.02, { name: 'kite tail' });
      }
    }
    I.wire('hsWhite', [k.x, k.y - 0.2, k.z + 0.1], [k.at[0], 1.0, k.at[1]], 3.5, 0.015);
    I.post('hsTimberDark', k.at[0], k.at[1], 0, 1.05, 0.06, { kind: 'pole', name: 'kite stake' });
  }
}

/* The cedar forest: the slope, the summit, the valley under the stage and
 * the grove west of the precinct, kept off the lines and the buildings. */
function forest(I, r) {
  const keep = (x, z) => {
    if (Math.abs(x - TUNNEL.x) < 8 && z < TUNNEL.z0 + 3) return true;
    if (x > OKU.x - 12 && x < OKU.x + 12 && z > OKU.z - 12 && z < HILL.z1 + 2) return true;
    if (x > STAGE.x0 - 14 && x < -55 && z > STAGE.z0 - 14 && z < STAGE.z1 + 12) return true;
    if (x > HILL.x0 - 22 && x < HILL.x0 + 3 && z > FALL.z0 - 14 && z < FALL.z1 + 10) return true;
    if (x > PREC.x0 - 8 && x < PREC.x1 + 8 && z > PREC.z0 - 6 && z < PREC.z1 + 25) return true;
    if (Math.abs(x - HILL.x0) < 3) return true;
    if (x > PREC.x1 - 4 && x < PREC.x1 + 6 && z > PREC.z0 - 4 && z < PREC.z0 + 4) return true;
    return false;
  };
  const belts = [
    { x0: -86, x1: 215, z0: -148, z1: -66, step: 9 },
    { x0: -86, x1: 215, z0: -230, z1: -152, step: 9 },
    { x0: -215, x1: -96, z0: -260, z1: -66, step: 10 },
    { x0: -215, x1: -80, z0: -60, z1: 72, step: 10 },
    { x0: 78, x1: 215, z0: -60, z1: 40, step: 11 },
  ];
  for (const b of belts) {
    for (let z = b.z0; z < b.z1; z += b.step) {
      for (let x = b.x0; x < b.x1; x += b.step) {
        const fx = x + r.range(0, b.step * 0.8);
        const fz = z + r.range(0, b.step * 0.8);
        if (keep(fx, fz) || r.chance(0.22)) {
          continue;
        }
        /* not across the hill's west edge, where one would hang in air */
        if (fx < HILL.x0 + 3 && fx > HILL.x0 - 4 && fz < HILL.z0) {
          continue;
        }
        sugi(I, fx, fz, r.range(11, 19), r);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* The partners' boards                                                */
/* ------------------------------------------------------------------ */

/* Donor boards at the stair's foot, as a shrine lists its donors, each
 * with a little roof: the partners' marks hang on their faces. */
const BOARD = { w: 4.2, h: 2.2, t: 0.26, lift: 1.0 };
const BOARDS = [
  { x: -12.6, z: 57, face: '+x' },
  { x: 12.6, z: 57, face: '-x' },
  { x: -12.6, z: 48, face: '+x' },
  { x: 12.6, z: 48, face: '-x' },
];

function noticeBoards(I) {
  for (const b of BOARDS) {
    const hw = BOARD.w / 2;
    const ht = BOARD.t / 2;
    const y0 = BOARD.lift;
    I.box('hsEma', b.x - ht, y0, b.z - hw, b.x + ht, y0 + BOARD.h, b.z + hw, { kind: 'wall', name: 'donor board' });
    I.deco('hsTimberDark', b.x - ht - 0.06, y0 - 0.1, b.z - hw - 0.06, b.x + ht + 0.06, y0, b.z + hw + 0.06);
    I.box('hsTimberDark', b.x - ht - 0.06, y0 - 0.1, b.z - hw - 0.06, b.x + ht + 0.06, y0, b.z + hw + 0.06, { draw: false, kind: 'wall', name: 'donor board' });
    for (const sd of [-1, 1]) {
      I.post('hsTimberDark', b.x, b.z + sd * (hw - 0.3), 0, y0 + BOARD.h + 0.3, 0.12, { kind: 'pole', name: 'board leg' });
    }
    const yt = y0 + BOARD.h + 0.25;
    I.prism('hsBark', 'z', [[b.x - 0.75, yt], [b.x, yt + 0.5], [b.x + 0.75, yt], [b.x + 0.75, yt - 0.08], [b.x, yt + 0.42], [b.x - 0.75, yt - 0.08]], b.z - hw - 0.3, b.z + hw + 0.3);
    I.box('hsBark', b.x - 0.3, yt - 0.02, b.z - hw - 0.3, b.x + 0.3, yt + 0.2, b.z + hw + 0.3, { draw: false, kind: 'wall', name: 'board roof' });
    I.box('hsTimberDark', b.x - 0.1, y0 + BOARD.h, b.z - hw, b.x + 0.1, yt, b.z + hw, { name: 'board top' });
  }
}

/* The brands that show on this map, partners first, as the roster lists. */
export const BRANDS = [...PARTNERS, ...MAP_ONLY_PARTNERS, ...PATRON_MAP_BRANDS].filter((p) => shownOn(p, 'hatsuhi'));

/* Konex Drone's one hidden sign: on the pagoda's first storey, its north
 * face, beside the door, where only a pilot who rounds the pagoda low
 * finds it. 4 cm off the plaster. */
export const HIDDEN_KONEX = (() => {
  const s = pagodaStoreys()[0];
  return { p: [PAGODA.x + 1.9, s.base + 1.4, PAGODA.z - s.c - 0.04], n: [0, 0, -1], w: 1.2 };
})();

/* Each brand's sign on its board's face, as the pipeline's markSpots take
 * them, and the hidden one. */
export function shrineMarkSpots(allowed = () => true) {
  const spots = BRANDS.filter((b) => b.slug !== 'konexdrone' && allowed(b.slug)).slice(0, BOARDS.length).map((brand, i) => {
    const b = BOARDS[i];
    const out = { '-x': [-1, 0, 0], '+x': [1, 0, 0] }[b.face];
    const x = b.x + out[0] * BOARD.t / 2 * 1.2;
    const y = BOARD.lift + BOARD.h / 2;
    const w = Math.min(BOARD.w - 0.5, (BOARD.h - 0.3) * signAspect(brand));
    return { slug: brand.slug, p: [x, y, b.z], n: out, up: [0, 1, 0], w, chunk: chunkOf(x, b.z) };
  });
  const konex = BRANDS.find((b) => b.slug === 'konexdrone');
  if (konex && allowed(konex.slug)) {
    const { p, n, w } = HIDDEN_KONEX;
    spots.push({ slug: konex.slug, key: 'hatsuhi#konexdrone~hidden', p: [...p], n: [...n], up: [0, 1, 0], w, chunk: chunkOf(p[0], p[2]) });
  }
  return spots;
}

/* ------------------------------------------------------------------ */
/* The named gaps, the start, the tour                                  */
/* ------------------------------------------------------------------ */

export function shrineGaps() {
  shrineLayout();
  const g = [];
  const gt = GREAT_TORII;
  g.push({ name: 'THE GREAT TORII', x: gt.x, z: gt.z, along: 'z', w: gt.span - 2 * gt.r - 1.0, h0: 0.3, h1: toriiNuki(gt) - 0.4, points: 250 });
  const bm = (BRIDGE.z0 + BRIDGE.z1) / 2;
  g.push({ name: 'UNDER THE DRUM BRIDGE', x: BRIDGE.x, z: bm, along: 'x', w: 6, h0: 0.35, h1: bridgeUnder(bm + 3) - 0.25, points: 750 });
  const nt = NINO_TORII;
  g.push({ name: 'THE SECOND TORII', x: nt.x, z: nt.z, along: 'z', w: nt.span - 2 * nt.r - 0.8, h0: T1 + 0.4, h1: toriiNuki(nt) - 0.3, points: 250 });
  const P = T1 + BELL.base;
  g.push({ name: 'UNDER THE BELL', x: BELL.x, z: BELL.z, along: 'x', w: 3.6, h0: P + 0.3, h1: P + 2.3, points: 1000 });
  const st = pagodaStoreys();
  const lo = st[2];
  const up = st[3];
  const u0 = up.c + 0.55;
  const u1 = up.R - 0.35;
  g.push({ name: 'BETWEEN THE EAVES', x: PAGODA.x, z: PAGODA.z + (u0 + u1) / 2, along: 'x', w: u1 - u0, h0: lo.y + lo.rise + 0.12, h1: up.y - up.t - 0.12, points: 1500 });
  const F = T1 + HAIDEN.floor;
  g.push({ name: 'THROUGH THE HALL', x: HAIDEN.x - 7.5, z: HAIDEN.z + HAIDEN.hd - 0.3, along: 'z', w: 5.2, h0: F + 0.4, h1: F + 3.5, points: 500 });
  const t = TUNNEL;
  g.push({ name: 'THE TORII TUNNEL', x: t.x, z: t.z0, along: 'z', w: t.span - 2 * t.r - 0.5, h0: T1 + 0.3, h1: T1 + t.H * 0.76 - 0.2, points: 1000 });
  g.push({ name: 'INNER SHRINE TORII', x: OKU.x, z: OKU.torii, along: 'z', w: 4.4 - 0.4 - 0.6, h0: T2 + 0.3, h1: T2 + 4.4 * 0.76 - 0.25, points: 250 });
  const kg = KAGURA;
  const KF = T1 + kg.floor;
  g.push({ name: 'THE DANCE STAGE', x: kg.x, z: kg.z, along: 'x', w: 2 * kg.hd - 1.2, h0: KF + 0.4, h1: KF + 3.2, points: 500 });
  const d = DONDO;
  const ga = Math.PI / d.poles;
  g.push({ name: 'THROUGH THE DONDO', x: d.x - d.R * Math.cos(ga) + 0.4, z: d.z, along: 'x', w: 1.3, h0: T1 + 0.3, h1: T1 + 1.35, points: 1000 });
  const s = STAGE;
  const gx = (s.cols[1] + s.cols[2]) / 2;
  const gz = (s.rows[1] + s.rows[2]) / 2;
  const cw = s.cols[2] - s.cols[1] - 2 * s.post - 0.8;
  g.push({ name: 'UNDER THE STAGE', x: gx, z: gz, along: 'z', w: cw, h0: 0.8, h1: s.levels[0] - 0.3, points: 750 });
  g.push({ name: 'THE STAGE LATTICE', x: gx, z: gz, along: 'z', w: cw, h0: s.levels[1] + s.beam + 0.3, h1: s.levels[2] - 0.3, points: 1500 });
  return g;
}

export function spawnAt() {
  return { x: SPAWN.x, z: SPAWN.z, y: 0.05, deg: SPAWN.deg };
}

/* The attract camera's tour: up the approach, over the precinct, round
 * the pagoda, up the hill and out past the stage. */
export function tourPoints() {
  return [
    [0, 9, 175], [0, 12, 120], [0, 9, 92], [0, 14, 50], [-12, 20, 10], [-36, 26, 6],
    [-20, 24, -30], [30, 22, -40], [46, 26, -100], [20, 38, -170], [-60, 36, -210],
    [-125, 22, -190], [-120, 30, -110], [-60, 26, 60], [0, 14, 150],
  ];
}

let LAYOUT = null;
export function shrineLayout() {
  if (LAYOUT) {
    return LAYOUT;
  }
  const I = new Shrine();
  const r = rng(2027);
  approach(I);
  precinct(I, r);
  tunnel(I);
  hill(I);
  stage(I);
  okunoin(I);
  town(I, r);
  kites(I);
  forest(I, r);
  LAYOUT = { parts: [...I.P.list], I };
  return LAYOUT;
}
