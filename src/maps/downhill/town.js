/*
 * town.js: the town round Sakamichi Steps, a harbour town stacked up a
 * hill, the course run down through it from the shrine at the top to the
 * fish market on the quay. Houses stand shoulder to shoulder along the
 * line, close in the washing alley and on the stairs, back from it on the
 * lanes; the tram street and the canal are the two gaps, cut across the
 * hill; the bathhouse is the roof the course rides across; the railway's
 * viaduct is the arcade; torii stand over the long stairs.
 *
 * Every house is one solid box and the roof over it, so the town is a few
 * hundred parts, and every window, cloth and lantern is set dressing, near
 * the camera only and gone on Low. A house is placed only where a lattice
 * over its footprint stays clear of the line, so nothing built here stands
 * on the course.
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

import { pointAt } from './course.js';

const WALLS = ['dhPlaster', 'dhPlasterOchre', 'dhPlasterPink', 'dhPlasterBlue', 'dhPlaster', 'dhPlasterOchre', 'dhConcrete'];
const ROOFS = ['dhTileBlue', 'dhTileTerra', 'dhTileGrey', 'dhTileTerra'];
const CLOTHS = ['dhLaundry', 'dhLaundryBlue', 'dhLaundryPink', 'dhWhite'];
const STOREY = 3.0;

/* ------------------------------------------------------------------ */
/* A house                                                             */
/* ------------------------------------------------------------------ */

/*
 * A gable roof over x0..x1, z0..z1 from eave height `eave`, its ridge
 * along the longer side: drawn as a prism, solid as stepped hidden boxes
 * under its slopes (the North Pole's roofs, ../northpole/plan.js roof).
 */
function gableRoof(B, m, x0, z0, x1, z1, eave, pitch = 0.55) {
  const axis = x1 - x0 >= z1 - z0 ? 'x' : 'z';
  const over = 0.45;
  const th = 0.3;
  const c = axis === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const half = axis === 'x' ? (z1 - z0) / 2 : (x1 - x0) / 2;
  const e0 = (axis === 'x' ? x0 : z0) - over;
  const e1 = (axis === 'x' ? x1 : z1) + over;
  const ridge = eave + half * pitch;
  const run = half + over;
  const drop = pitch * over;
  B.prism(m, axis, [
    [c - run, eave - drop], [c, ridge], [c + run, eave - drop],
    [c + run, eave - drop - th], [c, ridge - th], [c - run, eave - drop - th],
  ], e0, e1);
  /* the gable ends, in the wall's colour, under the roof */
  const n = 3;
  const seg = half / n;
  for (let i = 0; i < n; i += 1) {
    const top = ridge - pitch * i * seg;
    for (const sd of [-1, 1]) {
      const a0 = c + sd * i * seg;
      const a1 = c + sd * (i + 1) * seg;
      if (axis === 'x') {
        B.hidden(e0, eave - 0.1, Math.min(a0, a1), e1, top, Math.max(a0, a1), 'wall', 'roof');
      } else {
        B.hidden(Math.min(a0, a1), eave - 0.1, e0, Math.max(a0, a1), top, e1, 'wall', 'roof');
      }
    }
  }
  return { axis, ridge, c };
}

/*
 * The windows on one face of a house: `face` is { n: 'x' or 'z' (the
 * face's normal axis), at, sign, a0, a1 } and the storeys run from y0 to
 * y1. Paint, a few centimetres proud, near only.
 */
function windows(B, R, face, y0, y1, every = 2.4) {
  const span = face.a1 - face.a0;
  const cols = Math.max(1, Math.floor((span - 1.2) / every));
  const pad = (span - (cols - 1) * every) / 2;
  const t0 = face.at;
  const t1 = face.at + face.sign * 0.07;
  B.dress(() => {
    for (let y = y0; y + 1.5 < y1; y += STOREY) {
      for (let k = 0; k < cols; k += 1) {
        const u = face.a0 + pad + k * every;
        const m = R.chance(0.14) ? 'dhWindowLit' : 'dhWindow';
        const shutter = R.chance(0.35);
        if (face.n === 'x') {
          B.paint(m, Math.min(t0, t1), y, u - 0.45, Math.max(t0, t1), y + 1.4, u + 0.45, true);
          if (shutter) {
            B.paint('dhPlant', Math.min(t0, t1) - 0.01, y, u - 0.85, Math.max(t0, t1) + 0.01, y + 1.4, u - 0.5, true);
          }
        } else {
          B.paint(m, u - 0.45, y, Math.min(t0, t1), u + 0.45, y + 1.4, Math.max(t0, t1), true);
          if (shutter) {
            B.paint('dhPlant', u - 0.85, y, Math.min(t0, t1) - 0.01, u - 0.5, y + 1.4, Math.max(t0, t1) + 0.01, true);
          }
        }
      }
    }
  });
}

/* The four faces of a rectangle, each with its outward normal. */
function facesOf(x0, z0, x1, z1) {
  return [
    { n: 'x', at: x0, sign: -1, a0: z0, a1: z1 },
    { n: 'x', at: x1, sign: 1, a0: z0, a1: z1 },
    { n: 'z', at: z0, sign: -1, a0: x0, a1: x1 },
    { n: 'z', at: z1, sign: 1, a0: x0, a1: x1 },
  ];
}

/*
 * A house on x0..x1, z0..z1: a box from under the ground's lowest corner
 * to `storeys` over its highest, a tiled gable or a flat roof with a tank,
 * windows on the faces `show` picks, and on the face towards the line, if
 * it is given, a shop's curtain and awning at the street.
 */
function house(B, R, K, ground, x0, z0, x1, z1, o = {}) {
  const { lo, hi } = K.spanOf(ground, x0, z0, x1, z1);
  const storeys = o.storeys ?? R.int(2, 4);
  const top = hi + storeys * STOREY + 0.5;
  const wall = o.wall ?? R.pick(WALLS);
  B.box(wall, x0, lo - 1.2, z0, x1, top, z1, { name: 'house' });
  /* the cornice, a band a hand proud of the wall */
  B.deco('dhConcreteDark', x0 - 0.12, top - 0.3, z0 - 0.12, x1 + 0.12, top, z1 + 0.12);
  if (o.flat ?? R.chance(0.3)) {
    B.box('dhConcreteDark', x0 + 0.2, top, z0 + 0.2, x1 - 0.2, top + 0.15, z1 - 0.2, { name: 'roof' });
    if (R.chance(0.6)) {
      const tx = x0 + (x1 - x0) * R.range(0.25, 0.75);
      const tz = z0 + (z1 - z0) * R.range(0.25, 0.75);
      B.post('dhMetal', tx, tz, top, top + 1.2, 0.1);
      B.cyl('dhConcrete', [tx, top + 1.2, tz], [tx, top + 2.6, tz], 0.9, 8);
      B.hidden(tx - 0.75, top + 1.2, tz - 0.75, tx + 0.75, top + 2.6, tz + 0.75, 'wall', 'tank');
    }
  } else {
    gableRoof(B, o.roof ?? R.pick(ROOFS), x0, z0, x1, z1, top, R.range(0.45, 0.7));
  }
  const show = o.show ?? (() => true);
  for (const f of facesOf(x0, z0, x1, z1)) {
    if (show(f)) {
      windows(B, R, f, hi + 3.4, top - 0.4, o.every ?? 2.4);
    }
  }
  if (o.front) {
    shopFront(B, R, ground, o.front, o.awning !== false);
  }
  return { top, lo, hi };
}

/* A shop at street level on face f: a curtain over the door, and an
 * awning a metre out, solid, if there is room for one. */
function shopFront(B, R, ground, f, awning) {
  const mid = (f.a0 + f.a1) / 2;
  const fx = f.n === 'x' ? f.at : mid;
  const fz = f.n === 'x' ? mid : f.at;
  const y = ground.floor(fx + (f.n === 'x' ? f.sign * 0.5 : 0), fz + (f.n === 'z' ? f.sign * 0.5 : 0));
  const w = Math.min(1.6, (f.a1 - f.a0) / 2 - 0.4);
  const cloth = R.chance(0.5) ? 'dhNorenRed' : 'dhNorenIndigo';
  const t0 = f.at;
  const t1 = f.at + f.sign * 0.08;
  B.dress(() => {
    if (f.n === 'x') {
      B.paint('dhWindowLit', Math.min(t0, t1), y, mid - w, Math.max(t0, t1), y + 2.2, mid + w, true);
      B.paint(cloth, Math.min(t0, t1) - 0.02, y + 1.3, mid - w, Math.max(t0, t1) + 0.02, y + 2.2, mid + w, true);
    } else {
      B.paint('dhWindowLit', mid - w, y, Math.min(t0, t1), mid + w, y + 2.2, Math.max(t0, t1), true);
      B.paint(cloth, mid - w, y + 1.3, Math.min(t0, t1) - 0.02, mid + w, y + 2.2, Math.max(t0, t1) + 0.02, true);
    }
  });
  if (awning) {
    const a = R.chance(0.5) ? 'dhAwning' : 'dhAwningStripe';
    const out = f.at + f.sign * 1.0;
    if (f.n === 'x') {
      B.box(a, Math.min(f.at, out), y + 2.5, mid - w - 0.3, Math.max(f.at, out), y + 2.7, mid + w + 0.3, { name: 'awning' });
    } else {
      B.box(a, mid - w - 0.3, y + 2.5, Math.min(f.at, out), mid + w + 0.3, y + 2.7, Math.max(f.at, out), { name: 'awning' });
    }
  }
}

/* ------------------------------------------------------------------ */
/* The set pieces                                                      */
/* ------------------------------------------------------------------ */

/* A torii square across a leg at s: two posts outside the line, the two
 * beams over it. Solid: the riders ride under it, a quad flies through. */
function torii(B, course, leg, s, y) {
  const p = pointAt(course, s, {});
  const lx = p.hz;
  const lz = -p.hx;
  const w = leg.half + 0.75;
  const L = [p.x + lx * w, p.z + lz * w];
  const Rt = [p.x - lx * w, p.z - lz * w];
  B.post('dhTorii', L[0], L[1], y - 1.5, y + 4.6, 0.2);
  B.post('dhTorii', Rt[0], Rt[1], y - 1.5, y + 4.6, 0.2);
  const o = w + 1.1;
  B.cap('dhTorii', [p.x - lx * w, y + 3.8, p.z - lz * w], [p.x + lx * w, y + 3.8, p.z + lz * w], 0.13);
  B.cap('dhCedarDark', [p.x - lx * o, y + 4.7, p.z - lz * o], [p.x + lx * o, y + 4.7, p.z + lz * o], 0.22);
}

/* A stone lantern: a post, a lamp box and a cap. */
function stoneLantern(B, x, z, y) {
  B.box('dhStone', x - 0.35, y - 0.3, z - 0.35, x + 0.35, y + 0.25, z + 0.35, { name: 'lantern' });
  B.post('dhStone', x, z, y + 0.25, y + 1.2, 0.14);
  B.box('dhStone', x - 0.32, y + 1.2, z - 0.32, x + 0.32, y + 1.75, z + 0.32, { name: 'lantern' });
  B.dress(() => {
    B.paint('dhWindowLit', x - 0.33, y + 1.35, z - 0.2, x + 0.33, y + 1.6, z + 0.2, true);
  });
  B.cone('dhStoneDark', x, y + 1.75, z, 0.55, 0.45, 6);
  B.hidden(x - 0.4, y + 1.75, z - 0.4, x + 0.4, y + 2.1, z + 0.4, 'wall', 'lantern cap');
}

/* A tall banner on a pole, a festival's nobori. */
function nobori(B, x, z, y, m) {
  B.post('dhCedarDark', x, z, y - 0.3, y + 4.2, 0.05);
  B.dress(() => {
    B.box(m, x - 0.03, y + 1.2, z - 0.3, x + 0.03, y + 4.0, z + 0.3, { solid: false, fine: true });
  });
}

/* The shrine at the top, behind the start: a hall on a stone platform,
 * its great roof, a torii in front, lanterns and blossom. */
function shrine(B, R, K, ground, course) {
  const st = course.start;
  const cx = st.x - 17;
  const cz = st.z;
  const x0 = cx - 5;
  const x1 = cx + 5;
  const z0 = cz - 6;
  const z1 = cz + 6;
  K.claimed.take(x0 - 3, z0 - 4, st.x + 1, z1 + 4);
  const { lo, hi } = K.spanOf(ground, x0, z0, x1, z1);
  const deck = hi + 0.9;
  B.box('dhStone', x0 - 1, lo - 1.5, z0 - 1, x1 + 1, deck, z1 + 1, { name: 'shrine platform' });
  B.box('dhCedar', x0 + 0.6, deck, z0 + 0.6, x1 - 0.6, deck + 4.2, z1 - 0.6, { name: 'shrine hall' });
  for (const x of [x0, cx, x1]) {
    for (const z of [z0, z1]) {
      B.post('dhTorii', x, z, deck, deck + 4.4, 0.22);
    }
  }
  B.dress(() => {
    B.paint('dhNorenIndigo', x1 - 0.55, deck + 2.6, cz - 2.5, x1 - 0.5, deck + 3.6, cz + 2.5, true);
    B.paint('dhWindowLit', x1 - 0.62, deck, cz - 1.4, x1 - 0.56, deck + 2.6, cz + 1.4, true);
  });
  gableRoof(B, 'dhTileGrey', x0 - 0.8, z0 - 0.8, x1 + 0.8, z1 + 0.8, deck + 4.4, 0.75);
  /* the gate and the approach */
  const tx = x1 + 3.5;
  const ty = ground.floor(tx, cz);
  B.post('dhTorii', tx, cz - 2.6, ty - 1, ty + 4.8, 0.22);
  B.post('dhTorii', tx, cz + 2.6, ty - 1, ty + 4.8, 0.22);
  B.cap('dhTorii', [tx, ty + 4.0, cz - 2.6], [tx, ty + 4.0, cz + 2.6], 0.14);
  B.cap('dhCedarDark', [tx, ty + 4.9, cz - 3.8], [tx, ty + 4.9, cz + 3.8], 0.24);
  for (const z of [cz - 4.2, cz + 4.2]) {
    stoneLantern(B, x1 + 1.2, z, ground.floor(x1 + 1.2, z));
  }
  for (const [dx, dz] of [[-8, -9], [-2, -10], [-9, 8], [1, 10], [-12, 0]]) {
    const x = cx + dx;
    const z = cz + dz;
    if (K.clear(x, z) > 4) {
      K.blossom(B, R, x, z, ground.floor(x, z), R.range(5.5, 7.5));
    }
  }
}

/* The washing alley: lines strung across from wall to wall, the washing
 * on them, and paper lanterns. Drawn only: cloth is what a quad flies
 * through in a real alley too. */
function washing(B, R, course, leg) {
  B.dress(() => {
    for (let s = leg.s0 + 2; s < leg.s1 - 1; s += R.range(3, 4.5)) {
      const p = pointAt(course, s, {});
      const lx = p.hz;
      const lz = -p.hx;
      const w = leg.half + 0.3;
      const y = course.surf(s) + R.range(3.8, 6.2);
      const a = [p.x + lx * w, y, p.z + lz * w];
      const b = [p.x - lx * w, y + R.range(-0.4, 0.4), p.z - lz * w];
      B.wire('dhWire', a, b, 0.25, 0.015);
      const n = R.int(2, 4);
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.5) / n;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[2] + (b[2] - a[2]) * t;
        const yy = a[1] + (b[1] - a[1]) * t - 0.25 * 4 * t * (1 - t);
        const ww = R.range(0.25, 0.4);
        const hh = R.range(0.5, 0.9);
        B.box(R.pick(CLOTHS), x - ww * Math.abs(p.hx) - 0.03, yy - hh, z - ww * Math.abs(p.hz) - 0.03, x + ww * Math.abs(p.hx) + 0.03, yy, z + ww * Math.abs(p.hz) + 0.03, { solid: false, fine: true });
      }
      if (R.chance(0.35)) {
        const x = (a[0] + b[0]) / 2;
        const z = (a[2] + b[2]) / 2;
        B.ball('dhLantern', x, y - 0.6, z, 0.25, 1.3);
      }
    }
  });
}

/* The tram street, under the first gap: rails, the wires over them and
 * two trams parked clear of the jump, a crowd on both sides of the line. */
function tramStreet(B, R, K, ground, course, t) {
  const y = t.floor;
  const cx = (t.x0 + t.x1) / 2;
  K.claimed.take(t.x0 - 0.5, t.z0, t.x1 + 0.5, t.z1);
  const lineZ = pointAt(course, (course.legs.find((l) => l.name === 'Tram street gap').s0), {}).z;
  B.dress(() => {
    for (const dx of [-0.72, 0.72]) {
      B.paint('dhRail', cx + dx - 0.05, y + 0.02, t.z0 + 2, cx + dx + 0.05, y + 0.1, t.z1 - 2, true);
    }
  });
  /* the overhead line on its posts */
  for (let z = t.z0 + 6; z < t.z1 - 4; z += 16) {
    if (Math.abs(z - lineZ) < 6) {
      continue;
    }
    for (const x of [t.x0 + 0.8, t.x1 - 0.8]) {
      B.post('dhPole', x, z, y - 0.5, y + 6.4, 0.12);
    }
    B.wire('dhWire', [t.x0 + 0.8, y + 6.0, z], [t.x1 - 0.8, y + 6.0, z], 0.3, 0.02);
  }
  B.wire('dhWire', [cx, y + 5.6, t.z0 + 6], [cx, y + 5.6, lineZ - 6], 0.4, 0.02);
  B.wire('dhWire', [cx, y + 5.6, lineZ + 6], [cx, y + 5.6, t.z1 - 4], 0.4, 0.02);
  /* the trams */
  const tram = (z, m) => {
    B.box(m, cx - 1.25, y + 0.35, z - 5.5, cx + 1.25, y + 3.2, z + 5.5, { name: 'tram' });
    B.box('dhWhite', cx - 1.1, y + 3.2, z - 5.2, cx + 1.1, y + 3.5, z + 5.2, { name: 'tram roof' });
    B.dress(() => {
      for (const sd of [-1, 1]) {
        B.paint('dhWindow', cx + sd * 1.25 - 0.04, y + 1.7, z - 4.8, cx + sd * 1.25 + 0.04, y + 2.7, z + 4.8, true);
      }
      B.cyl('dhIron', [cx, y + 3.5, z], [cx, y + 5.5, z - 0.8], 0.04, 4);
    });
  };
  tram(lineZ + 26, 'dhTeal');
  tram(lineZ - 30, 'dhYellow');
  /* the crowd on the street, either side of the line, faced in */
  K.crowd(B, R, ground, [t.x0 + 1.5, lineZ + 7], [t.x1 - 1.5, lineZ + 7], 3, [0, 1]);
  K.crowd(B, R, ground, [t.x0 + 1.5, lineZ - 7], [t.x1 - 1.5, lineZ - 7], 3, [0, -1]);
}

/* The canal, under the second gap: water on its bed (the hill's paint),
 * moored boats, and two stone bridges a quad can fly under. */
function canal(B, R, K, ground, course, t) {
  const y = t.floor;
  K.claimed.take(t.x0, t.z0 - 0.5, t.x1, t.z1 + 0.5);
  const cz = (t.z0 + t.z1) / 2;
  const lineX = pointAt(course, course.legs.find((l) => l.name === 'Canal gap').s0, {}).x;
  const boat = (x, m) => {
    B.box(m, x - 3, y - 0.2, cz - 0.9, x + 3, y + 0.7, cz + 0.9, { name: 'boat' });
    B.box('dhWhite', x - 1, y + 0.7, cz - 0.6, x + 1.2, y + 1.8, cz + 0.6, { name: 'boat cabin' });
  };
  boat(lineX + 14, 'dhCedar');
  boat(lineX - 19, 'dhNavy');
  boat(lineX + 45, 'dhRed');
  for (const bx of [lineX + 28, lineX - 32]) {
    const za = t.z0 - 2.5;
    const zb = t.z1 + 2.5;
    const top = Math.max(ground.floor(bx, za), ground.floor(bx, zb)) + 0.3;
    B.box('dhStone', bx - 2.2, top - 0.7, za, bx + 2.2, top, zb, { name: 'bridge' });
    for (const sd of [-1, 1]) {
      B.box('dhStoneDark', bx + sd * 2.2 - (sd > 0 ? 0.3 : 0), top, za, bx + sd * 2.2 + (sd < 0 ? 0.3 : 0), top + 0.9, zb, { name: 'parapet' });
    }
    for (const z of [za, zb]) {
      const g = ground.floor(bx, z);
      B.box('dhStone', bx - 2.2, g - 2, z - (z === za ? 1.2 : 0), bx + 2.2, top - 0.7, z + (z === zb ? 1.2 : 0), { name: 'bridge pier' });
    }
    K.claimed.take(bx - 3, za - 2, bx + 3, zb + 2);
  }
  /* people on the near bridge watching the gap */
  const nb = lineX + 28;
  const top = Math.max(ground.floor(nb, t.z0 - 2.5), ground.floor(nb, t.z1 + 2.5)) + 0.3;
  B.dress(() => {
    for (let z = t.z0 - 1; z < t.z1 + 1; z += 0.9) {
      if (R.chance(0.6)) {
        K.person(B, R, nb - 1.7, top, z, R.chance(0.4));
      }
    }
  });
}

/* The bathhouse whose roof the course crosses: a block under the roof leg,
 * its chimney, its curtain on the lane side. */
function bathhouse(B, R, K, ground, course, leg) {
  const w = leg.half + 5;
  const a = leg.s0 + 5.5;
  const b = leg.s1 - 0.05;
  const top = K.lowestSurf(course, a, b) - 0.03;
  const box = K.legBox(course, leg, a, b, -w, w);
  const { lo } = K.spanOf(ground, box.x0, box.z0, box.x1, box.z1);
  B.box('dhPlasterBlue', box.x0, lo - 1.5, box.z0, box.x1, top, box.z1, { name: 'bathhouse' });
  B.paint('dhConcreteDark', box.x0, top, box.z0, box.x1, top + 0.02, box.z1);
  /* the ramp's shoulders */
  for (const sd of [-1, 1]) {
    const s = K.legBox(course, leg, leg.s0 - 1, a, sd < 0 ? -w : leg.half + 0.3, sd < 0 ? -(leg.half + 0.3) : w);
    const sp = K.spanOf(ground, s.x0, s.z0, s.x1, s.z1);
    B.box('dhPlasterBlue', s.x0, sp.lo - 1.5, s.z0, s.x1, top, s.z1, { name: 'bathhouse' });
  }
  const all = K.legBox(course, leg, leg.s0 - 1, b, -w, w);
  K.claimed.take(all.x0 - 1, all.z0 - 1, all.x1 + 1, all.z1 + 1);
  /* the chimney */
  const p = pointAt(course, (a + b) / 2, {});
  const cxx = p.x - p.hz * (leg.half + 3.4);
  const czz = p.z + p.hx * (leg.half + 3.4);
  B.post('dhStoneDark', cxx, czz, top, top + 15, 0.85);
  B.dress(() => {
    B.cyl('dhRed', [cxx, top + 13.5, czz], [cxx, top + 14.2, czz], 0.9, 8);
  });
  /* the lane side: windows and the curtain */
  for (const f of facesOf(all.x0, all.z0, all.x1, all.z1)) {
    windows(B, R, f, lo + 1.4, top - 0.4, 3.0);
  }
}

/* The railway's viaduct over the arcade: a deck on stone piers, the rails
 * on it and a train standing there, lanterns hung under it. */
function viaduct(B, R, K, ground, course, leg) {
  const top = course.surf(leg.s0) + 4.8;
  const w = leg.half + 1.6;
  const ext = 6;
  /* the deck is square to the leg and runs on past its ends, over the
   * berms, so its ends come from the leg's own axis and not the line's */
  const p0 = pointAt(course, leg.s0, {});
  const p1 = pointAt(course, leg.s1, {});
  const ax = leg.axis[0];
  const lo0 = ax === 'x' ? Math.min(p0.x, p1.x) - ext : p0.x - w;
  const hi0 = ax === 'x' ? Math.max(p0.x, p1.x) + ext : p0.x + w;
  const lo1 = ax === 'x' ? p0.z - w : Math.min(p0.z, p1.z) - ext;
  const hi1 = ax === 'x' ? p0.z + w : Math.max(p0.z, p1.z) + ext;
  B.box('dhStone', lo0, top - 0.9, lo1, hi0, top, hi1, { name: 'viaduct' });
  for (const sd of [-1, 1]) {
    if (ax === 'x') {
      const z = sd < 0 ? lo1 : hi1 - 0.25;
      B.box('dhStoneDark', lo0, top, z, hi0, top + 0.8, z + 0.25, { name: 'viaduct wall' });
    } else {
      const x = sd < 0 ? lo0 : hi0 - 0.25;
      B.box('dhStoneDark', x, top, lo1, x + 0.25, top + 0.8, hi1, { name: 'viaduct wall' });
    }
  }
  K.claimed.take(lo0 - 0.5, lo1 - 0.5, hi0 + 0.5, hi1 + 0.5);
  /* the piers, wherever they stand clear of the line */
  const len = ax === 'x' ? hi0 - lo0 : hi1 - lo1;
  for (let u = 1; u < len; u += 5) {
    for (const sd of [-1, 1]) {
      const along = (ax === 'x' ? lo0 : lo1) + u;
      const across = (ax === 'x' ? p0.z : p0.x) + sd * (leg.half + 0.75);
      const x = ax === 'x' ? along : across;
      const z = ax === 'x' ? across : along;
      if (K.clear(x, z) < 0.35) {
        continue;
      }
      const g = ground.floor(x, z);
      B.box('dhStone', x - 0.35, g - 1, z - 0.35, x + 0.35, top - 0.9, z + 0.35, { name: 'viaduct pier' });
    }
  }
  /* the rails and a train */
  const c = ax === 'x' ? p0.z : p0.x;
  B.dress(() => {
    for (const d of [-0.72, 0.72]) {
      if (ax === 'x') {
        B.paint('dhRail', lo0, top, c + d - 0.05, hi0, top + 0.12, c + d + 0.05, true);
      } else {
        B.paint('dhRail', c + d - 0.05, top, lo1, c + d + 0.05, top + 0.12, hi1, true);
      }
    }
  });
  const mid = ax === 'x' ? (lo0 + hi0) / 2 : (lo1 + hi1) / 2;
  if (ax === 'x') {
    B.box('dhWhite', mid - 8, top + 0.4, c - 1.35, mid + 6, top + 3.6, c + 1.35, { name: 'train' });
    B.paint('dhTeal', mid - 8.02, top + 1.0, c - 1.37, mid + 6.02, top + 1.4, c + 1.37);
  } else {
    B.box('dhWhite', c - 1.35, top + 0.4, mid - 8, c + 1.35, top + 3.6, mid + 6, { name: 'train' });
    B.paint('dhTeal', c - 1.37, top + 1.0, mid - 8.02, c + 1.37, top + 1.4, mid + 6.02);
  }
  B.dress(() => {
    for (let s = leg.s0 + 2; s < leg.s1; s += 4) {
      const p = pointAt(course, s, {});
      B.cyl('dhWire', [p.x, top - 0.9, p.z], [p.x, top - 1.5, p.z], 0.01, 3);
      B.ball('dhLantern', p.x, top - 1.8, p.z, 0.28, 1.3);
    }
  });
}

/* The fish market at the finish: the crowd behind the barriers on both
 * sides, the stalls behind them, the banners. */
function market(B, R, K, ground, course, leg) {
  const w = leg.half;
  const all = K.legBox(course, leg, leg.s0, leg.s1 + 14, -(w + 13), w + 13);
  K.claimed.take(all.x0, all.z0, all.x1, all.z1);
  for (const sd of [-1, 1]) {
    const pa = pointAt(course, leg.s0 + 2, {});
    const pb = pointAt(course, leg.s1 - 1, {});
    const lx = pa.hz * sd;
    const lz = -pa.hx * sd;
    const d = w + 0.6;
    K.crowd(B, R, ground, [pa.x + lx * d, pa.z + lz * d], [pb.x + lx * d, pb.z + lz * d], 3, [lx, lz]);
    for (let s = leg.s0 + 3; s < leg.s1 + 10; s += 5) {
      const p = pointAt(course, Math.min(s, leg.s1 - 0.1), {});
      const run = s > leg.s1 - 0.1 ? s - (leg.s1 - 0.1) : 0;
      const x = p.x + p.hx * run + lx * (w + 7.5);
      const z = p.z + p.hz * run + lz * (w + 7.5);
      K.tent(B, x, z, ground.floor(x, z), 4, 4, R.chance(0.5) ? 'dhTent' : 'dhTentRed', { table: true });
    }
    for (let s = leg.s0 + 1; s < leg.s1; s += 6) {
      const p = pointAt(course, s, {});
      nobori(B, p.x + lx * (w + 0.25), p.z + lz * (w + 0.25), course.surf(s), R.chance(0.5) ? 'dhBannerYellow' : 'dhRed');
    }
  }
}

/* A line of utility poles down one side of a leg, the wires between. */
function poles(B, R, K, ground, course, leg, side) {
  let last = null;
  for (let s = leg.s0 + 3; s < leg.s1 - 1; s += 13) {
    const p = pointAt(course, s, {});
    const d = (leg.half + 1.15) * side;
    const x = p.x + p.hz * d;
    const z = p.z - p.hx * d;
    if (K.clear(x, z) < 0.9) {
      last = null;
      continue;
    }
    const y = ground.floor(x, z);
    B.post('dhPole', x, z, y - 0.5, y + 8.5, 0.13);
    B.cyl('dhPole', [x - p.hx * 0.9, y + 7.8, z - p.hz * 0.9], [x + p.hx * 0.9, y + 7.8, z + p.hz * 0.9], 0.05, 4);
    K.claimed.take(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
    if (last) {
      for (const k of [-0.7, 0, 0.7]) {
        B.wire('dhWire', [last.x + p.hx * k, last.y + 7.8, last.z + p.hz * k], [x + p.hx * k, y + 7.8, z + p.hz * k], 0.45, 0.02);
      }
    }
    last = { x, y, z };
  }
}

/* A vending machine, face to the line. */
function vending(B, x, z, y, face) {
  const hx = face[0] !== 0 ? 0.375 : 0.45;
  const hz = face[0] !== 0 ? 0.45 : 0.375;
  B.box('dhVending', x - hx, y - 0.2, z - hz, x + hx, y + 1.85, z + hz, { name: 'vending machine' });
  B.dress(() => {
    const fx = x + face[0] * (hx + 0.02);
    const fz = z + face[1] * (hz + 0.02);
    if (face[0] !== 0) {
      B.paint('dhWindowLit', fx - 0.03, y + 0.9, z - 0.35, fx + 0.03, y + 1.7, z + 0.35, true);
    } else {
      B.paint('dhWindowLit', x - 0.35, y + 0.9, fz - 0.03, x + 0.35, y + 1.7, fz + 0.03, true);
    }
  });
}

/* ------------------------------------------------------------------ */
/* The town                                                            */
/* ------------------------------------------------------------------ */

/* How far back from the line the houses along each kind of leg stand. */
function frontGap(leg) {
  if (leg.alley) return 0.3;
  if (leg.f && leg.f.kind === 'stairs') return 1.4;
  return 2.2;
}

export function buildTown(B, course, ground, R, K) {
  const legNamed = (name) => course.legs.find((l) => l.name === name);

  /* THE SET PIECES, which take their ground first. */
  shrine(B, R, K, ground, course);
  for (const t of ground.trenches) {
    if (t.water) {
      canal(B, R, K, ground, course, t);
    } else {
      tramStreet(B, R, K, ground, course, t);
    }
  }
  bathhouse(B, R, K, ground, course, legNamed('Bathhouse roof'));
  viaduct(B, R, K, ground, course, legNamed('Railway arcade'));
  market(B, R, K, ground, course, legNamed('Fish market finish'));
  washing(B, R, course, legNamed('Washing alley'));

  /* the torii up the long stairs, and lanterns down the temple lane */
  {
    const leg = legNamed('Long stairs');
    for (let s = leg.s0 + 2.5; s < leg.s1 - 1; s += 6.5) {
      torii(B, course, leg, s, course.surf(s));
    }
    const lane = legNamed('Temple lane');
    for (let s = lane.s0 + 3; s < lane.s1 - 1; s += 6) {
      const p = pointAt(course, s, {});
      for (const sd of [-1, 1]) {
        const d = (lane.half + 1.0) * sd;
        const x = p.x + p.hz * d;
        const z = p.z - p.hx * d;
        if (K.clear(x, z) > 0.5) {
          if (((s - lane.s0) / 6) % 2 < 1) {
            stoneLantern(B, x, z, ground.floor(x, z));
          } else {
            nobori(B, x, z, ground.floor(x, z), sd > 0 ? 'dhRed' : 'dhBannerYellow');
          }
          K.claimed.take(x - 0.5, z - 0.5, x + 0.5, z + 0.5);
        }
      }
    }
  }

  /* poles and vending machines along the open legs */
  let vend = 0;
  for (const leg of course.legs) {
    if (!leg.axis || leg.alley || leg.arcade || (leg.f && ['roof', 'finish', 'stairs', 'gap'].includes(leg.f.kind)) || leg.name === 'Temple lane') {
      continue;
    }
    const side = leg.index % 2 === 0 ? 1 : -1;
    poles(B, R, K, ground, course, leg, side);
    const s = (leg.s0 + leg.s1) / 2 + 2;
    const p = pointAt(course, s, {});
    const d = (leg.half + 1.0) * -side;
    const x = p.x + p.hz * d;
    const z = p.z - p.hx * d;
    if (vend < 6 && K.clear(x, z) > 0.55 && K.claimed.free(x - 0.5, z - 0.5, x + 0.5, z + 0.5)) {
      vending(B, x, z, ground.floor(x, z), [-p.hz * -side, p.hx * -side]);
      K.claimed.take(x - 0.5, z - 0.5, x + 0.5, z + 0.5);
      vend += 1;
    }
  }

  /* THE STREET FRONTS: houses shoulder to shoulder down both sides of
   * every straight leg, their shop fronts to the line. */
  let houses = 0;
  for (const leg of course.legs) {
    if (!leg.axis || (leg.f && ['roof', 'finish'].includes(leg.f.kind))) {
      continue;
    }
    const g = leg.arcade ? 2.4 : frontGap(leg);
    for (const side of [-1, 1]) {
      let s = leg.s0 - (leg.alley ? 0 : 1);
      while (s < leg.s1) {
        const len = Math.min(R.range(5.5, 9), leg.s1 + 1 - s);
        if (len < 4) {
          break;
        }
        const depth = R.range(7, 11);
        const w0 = side > 0 ? leg.half + g : -(leg.half + g + depth);
        const w1 = side > 0 ? leg.half + g + depth : -(leg.half + g);
        const b = K.legBox(course, leg, s, s + len, w0, w1);
        s += len + (leg.alley ? 0 : R.range(0, 0.8));
        if (!K.claimed.free(b.x0, b.z0, b.x1, b.z1, 0.1) || !K.rectClear(K.clear, b.x0, b.z0, b.x1, b.z1, g - 0.25)) {
          continue;
        }
        const p = pointAt(course, s - len / 2, {});
        const toLine = [-p.hz * side, p.hx * side];
        const front = facesOf(b.x0, b.z0, b.x1, b.z1).find((f) => (f.n === 'x' ? f.sign === Math.sign(toLine[0]) && Math.abs(toLine[0]) > 0.5 : f.sign === Math.sign(toLine[1]) && Math.abs(toLine[1]) > 0.5));
        house(B, R, K, ground, b.x0, b.z0, b.x1, b.z1, {
          storeys: leg.alley ? R.int(3, 5) : R.int(2, 5),
          front: front && !leg.alley && !(leg.f && leg.f.kind === 'stairs') && R.chance(0.7) ? front : null,
          awning: g > 1.5,
          show: (f) => f !== undefined && (f === front || R.chance(0.5)),
        });
        K.claimed.take(b.x0, b.z0, b.x1, b.z1);
        houses += 1;
      }
    }
  }

  /* THE HILLSIDE: the rest of the town, a lattice of lots, each a house
   * where it stands clear of the line and of everything built so far,
   * fewer and lower the further out. */
  const step = 11.5;
  for (let gz = -200; gz < 200; gz += step) {
    for (let gx = -200; gx < 200; gx += step) {
      const x = gx + R.range(-1.2, 1.2);
      const z = gz + R.range(-1.2, 1.2);
      const r = Math.sqrt(x * x + z * z);
      if (r > 205 || R.chance(0.1)) {
        continue;
      }
      const w = R.range(7, 10);
      const d = R.range(7, 10);
      const x0 = x - w / 2;
      const z0 = z - d / 2;
      const x1 = x + w / 2;
      const z1 = z + d / 2;
      const c = K.clear(x, z);
      if (c < 3 || !K.claimed.free(x0, z0, x1, z1, 0.6)) {
        continue;
      }
      if (c < 18 && !K.rectClear(K.clear, x0, z0, x1, z1, 2.2)) {
        continue;
      }
      if (c > 14 && c < 40 && R.chance(0.08)) {
        K.blossom(B, R, x, z, ground.floor(x, z), R.range(5, 7));
        K.claimed.take(x - 3, z - 3, x + 3, z + 3);
        continue;
      }
      house(B, R, K, ground, x0, z0, x1, z1, {
        storeys: c < 30 ? R.int(2, 5) : R.int(1, 3),
        show: c < 45 ? () => R.chance(0.6) : () => false,
        every: 2.8,
      });
      K.claimed.take(x0, z0, x1, z1);
      houses += 1;
    }
  }
  return { houses };
}
