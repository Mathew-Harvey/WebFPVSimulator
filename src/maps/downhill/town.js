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
import { atFace, coach, dressFace, freshFacades, styleOf } from './facade.js';

const WALLS = ['dhPlaster', 'dhPlasterOchre', 'dhPlasterPink', 'dhPlasterBlue', 'dhPlaster', 'dhPlasterRust', 'dhPlasterGreen', 'dhPlasterOchre'];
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
  /* its fronts: ./facade.js. A house by the line gets the lot. */
  const show = o.show ?? (() => true);
  const st = styleOf(o.alley);
  for (const f of facesOf(x0, z0, x1, z1)) {
    if (!show(f)) {
      continue;
    }
    const mid = atFace(f, (f.a0 + f.a1) / 2, 0.4);
    const front = o.front === f || (o.front && o.front.n === f.n && o.front.sign === f.sign);
    dressFace(B, ground, f, front ? ground.floor(mid[0], mid[1]) : hi, top, st, {
      near: Boolean(o.near), front, shop: front && o.shop, room: o.room ?? 3,
    });
  }
  return { top, lo, hi };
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
  B.paint('dhWindowLit', x - 0.33, y + 1.35, z - 0.2, x + 0.33, y + 1.6, z + 0.2, true);
  /* the cap, eaves out and a ball on top, in the lantern's own stone: a
   * plain dark cone behind a banner read as a rock */
  B.cone('dhStone', x, y + 1.75, z, 0.5, 0.2, 12);
  B.cone('dhStone', x, y + 1.86, z, 0.26, 0.3, 12);
  B.ball('dhStone', x, y + 2.2, z, 0.1, 1.1);
  B.hidden(x - 0.4, y + 1.75, z - 0.4, x + 0.4, y + 2.1, z + 0.4, 'wall', 'lantern cap');
}

/* A tall banner on a pole, a festival's nobori. */
function nobori(B, x, z, y, m) {
  B.post('dhCedarDark', x, z, y - 0.3, y + 4.2, 0.05);
  B.dress(() => {
    B.box(m, x - 0.03, y + 1.2, z - 0.32, x + 0.03, y + 4.0, z + 0.32, { solid: false, fine: true });
    B.box('dhCedarDark', x - 0.02, y + 4.0, z - 0.36, x + 0.02, y + 4.05, z + 0.36, { solid: false, fine: true });
  });
  /* its picture, three times down the cloth, both sides */
  const print = m === 'dhRed' ? 'flower' : 'fish';
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k += 1) {
      B.prints.push({
        c: [x, z], face: [s, 0], print, y: y + 1.75 + k * 0.85, w: 0.5, h: 0.5, d: 0.045,
      });
    }
  }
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
  const tram = (z, colour, line) => {
    coach(B, 'z', z - 5.5, z + 5.5, cx, 1.25, y + 0.35, y + 3.2, { colour, line, roof: 'dhConcreteDark', name: 'tram' });
    B.dress(() => {
      B.cyl('dhIron', [cx, y + 3.5, z], [cx, y + 5.5, z - 0.8], 0.04, 4);
    });
  };
  tram(lineZ + 26, 'dhTeal', 'dhNavy');
  tram(lineZ - 30, 'dhYellow', 'dhRed');
  /* the crowd on the street, either side of the line, faced in */
  K.crowd(B, R, ground, [t.x0 + 1.5, lineZ + 7], [t.x1 - 1.5, lineZ + 7], 3, [0, 1]);
  K.crowd(B, R, ground, [t.x0 + 1.5, lineZ - 7], [t.x1 - 1.5, lineZ - 7], 3, [0, -1]);
}

/* A canal under a gap: water on its bed (the hill's paint), moored boats,
 * and two stone bridges a quad can fly under. The slipway's is the same
 * water lower down, with the fishing boats on it. */
function canal(B, R, K, ground, course, t) {
  const y = t.floor;
  K.claimed.take(t.x0, t.z0 - 0.5, t.x1, t.z1 + 0.5);
  const cz = (t.z0 + t.z1) / 2;
  const lineX = pointAt(course, course.legs.find((l) => l.name === t.name).s0, {}).x;
  const fleet = t.name === 'Slipway gap';
  const boat = (x, m) => {
    B.box(m, x - 3, y - 0.2, cz - 0.9, x + 3, y + 0.7, cz + 0.9, { name: 'boat' });
    B.box('dhWhite', x - 1, y + 0.7, cz - 0.6, x + 1.2, y + 1.8, cz + 0.6, { name: 'boat cabin' });
  };
  if (fleet) {
    for (const [dx, m] of [[11, 'dhTeal'], [19, 'dhWhite'], [-12, 'dhRed'], [-20, 'dhNavy'], [-44, 'dhTeal'], [38, 'dhCedar']]) {
      boat(lineX + dx, m);
      fishing(B, lineX + dx, y, cz, dx > 0 ? 1 : -1);
    }
  } else {
    boat(lineX + 14, 'dhCedar');
    boat(lineX - 19, 'dhNavy');
    boat(lineX + 45, 'dhRed');
  }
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

/* What makes a boat a fishing boat: its mast and boom, a lamp for the squid
 * along the rail, and a net heaped in the stern. `dir` is the way she lies. */
function fishing(B, x, y, z, dir) {
  B.post('dhMetal', x - dir * 1.4, z, y + 0.6, y + 4.6, 0.06);
  B.dress(() => {
    B.cyl('dhMetal', [x - dir * 1.4, y + 1.7, z], [x - dir * 3.4, y + 3.1, z], 0.04, 5);
    B.wire('dhWire', [x - dir * 1.4, y + 4.5, z], [x - dir * 3.4, y + 3.1, z], 0.02, 0.012);
    B.wire('dhWire', [x - dir * 1.4, y + 4.5, z], [x + dir * 2.9, y + 1.0, z], 0.05, 0.012);
    for (let k = 0; k < 4; k += 1) {
      B.ball('dhLantern', x + dir * (0.2 + k * 0.7), y + 2.3 - k * 0.12, z, 0.12, 1.2);
    }
    for (const [dx, dz, r] of [[-2.2, -0.2, 0.42], [-2.5, 0.25, 0.36], [-1.9, 0.3, 0.3]]) {
      B.ball('dhNet', x + dir * dx, y + 0.78, z + dz, r, 0.6);
    }
  });
}

/* CHERRY AVENUE, the way into the town from the shrine: a row of trees
 * down each side whose crowns meet over the riders, and lanterns strung
 * from trunk to trunk between them. */
function cherries(B, R, K, ground, course, leg) {
  const last = {};
  for (let s = leg.s0 + 2.5; s < leg.s1 - 0.5; s += 5.4) {
    const p = pointAt(course, s, {});
    for (const sd of [-1, 1]) {
      const d = (leg.half + 1.7 + R.range(-0.15, 0.25)) * sd;
      const x = p.x + p.hz * d + p.hx * (sd > 0 ? 1.6 : 0);
      const z = p.z - p.hx * d + p.hz * (sd > 0 ? 1.6 : 0);
      if (!K.claimed.free(x - 0.4, z - 0.4, x + 0.4, z + 0.4)) {
        continue;
      }
      const y = ground.floor(x, z);
      K.blossom(B, R, x, z, y, R.range(7.2, 8.4));
      K.claimed.take(x - 1.2, z - 1.2, x + 1.2, z + 1.2);
      const was = last[sd];
      if (was) {
        B.wire('dhWire', [was.x, was.y + 3.2, was.z], [x, y + 3.2, z], 0.5, 0.015);
        B.dress(() => {
          for (const t of [0.25, 0.5, 0.75]) {
            B.ball(t === 0.5 ? 'dhLantern' : 'dhSignWhite', was.x + (x - was.x) * t, was.y + (y - was.y) * t + 3.0 - 0.5 * 4 * t * (1 - t), was.z + (z - was.z) * t, 0.2, 1.3);
          }
        });
      }
      last[sd] = { x, y, z };
    }
  }
}

/* LANTERN STREET, under the first gap: a street of stalls on a festival
 * night, strings of paper lanterns from wall to wall all down it, and
 * everybody in it looking up. The riders go over the lot, so nothing hangs
 * within a rider's reach of the line. */
function lanternStreet(B, R, K, ground, course, t) {
  const y = t.floor;
  const cz = (t.z0 + t.z1) / 2;
  K.claimed.take(t.x0, t.z0 - 0.5, t.x1, t.z1 + 0.5);
  const lineX = pointAt(course, course.legs.find((l) => l.name === t.name).s0, {}).x;
  for (const sd of [-1, 1]) {
    K.crowd(B, R, ground, [lineX + sd * 5.5, t.z0 + 1.2], [lineX + sd * 5.5, t.z1 - 1.2], 3, [sd, 0]);
    for (let k = 0; k < 4; k += 1) {
      const x = lineX + sd * (12 + k * 6);
      const side = k % 2 ? 1 : -1;
      if (x - 2.4 < t.x0 || x + 2.4 > t.x1) {
        continue;
      }
      K.tent(B, x, cz + side * 2.2, y, 4, 2.8, (k + (sd > 0 ? 1 : 0)) % 2 ? 'dhTent' : 'dhTentRed', { table: side > 0 ? 'z1' : 'z0', h: 2.3 });
    }
  }
  for (let x = t.x0 + 3; x < t.x1 - 1; x += 4.2) {
    if (Math.abs(x - lineX) < 4.5) {
      continue;
    }
    const a = [x, y + 4.3, t.z0 + 0.35];
    const b = [x, y + 4.3, t.z1 - 0.35];
    B.wire('dhWire', a, b, 0.5, 0.02);
    B.dress(() => {
      for (let k = 0; k < 5; k += 1) {
        const u = (k + 0.5) / 5;
        B.ball(k % 2 ? 'dhSignWhite' : 'dhLantern', x, y + 4.02 - 0.5 * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u, 0.24, 1.25);
      }
    });
  }
}

/*
 * THE ICE HOUSE, ridden through from end to end: the long shed on the
 * quay where the ice for the catch is cut and kept. Boarded walls well out
 * from the line, windows high in them, trusses overhead and a roof laid in
 * bays with a slot of sky between each and the next, so the sun comes in in
 * bars across the floor. Solid all of it, and open at both ends and tall
 * enough under the trusses for a quad to follow a rider in.
 */
function iceHouse(B, R, K, ground, course, leg) {
  const w = leg.half + 2.7;
  const a = leg.s0 + 1.2;
  const b = leg.s1 - 1.2;
  const eave = course.surf(leg.s0) + 4.7;
  const ridge = eave + 2.7;
  const { ax, az } = K.axisOf(leg.axis);
  const p0 = pointAt(course, a, {});
  const P = (u, d) => [p0.x + ax * u + az * d, p0.z + az * u - ax * d];
  const L = b - a;
  const all = K.legBox(course, leg, a, b, -w - 0.4, w + 0.4);
  K.claimed.take(all.x0 - 0.8, all.z0 - 0.8, all.x1 + 0.8, all.z1 + 0.8);
  const rect = (m, s0, s1, d0, d1, y0, y1, o) => {
    const q = K.legBox(course, leg, s0, s1, d0, d1);
    B.box(m, q.x0, y0, q.z0, q.x1, y1, q.z1, o);
  };
  const bays = 5;
  const bay = L / bays;
  for (const sd of [-1, 1]) {
    const d0 = sd < 0 ? -w - 0.25 : w;
    const d1 = sd < 0 ? -w : w + 0.25;
    for (let k = 0; k < bays; k += 1) {
      const s0 = a + k * bay;
      const s1 = s0 + bay;
      const q = K.legBox(course, leg, s0, s1, d0, d1);
      const { lo } = K.spanOf(ground, q.x0, q.z0, q.x1, q.z1);
      /* a sill of stone, boards to the windows, a gap, boards to the eaves */
      rect('dhStone', s0, s1, d0 - 0.06, d1 + 0.06, lo - 1.2, course.surf(s0) + 0.55, { name: 'ice house wall' });
      rect('dhPlasterBlue', s0, s1, d0, d1, course.surf(s0) + 0.55, eave - 1.45, { name: 'ice house wall' });
      rect('dhCedar', s0, s1, d0, d1, eave - 0.3, eave, { name: 'ice house wall' });
      for (const u of [0, 0.25, 0.5, 0.75]) {
        rect('dhCedar', s0 + u * bay, s0 + u * bay + 0.22, d0, d1, eave - 1.45, eave - 0.3, { name: 'ice house wall' });
      }
    }
    /* what is stacked along it: ice under straw, crates, tubs */
    for (let s = a + 0.8; s < b - 2; s += R.range(2.3, 3.1)) {
      const y = course.surf(s + 1.5) - 0.3;
      const g = ground.floor(...P(s - a + 0.9, sd * (w - 0.8)));
      const pick = R.range(0, 1);
      const in0 = sd * (w - 1.35);
      const in1 = sd * (w - 0.12);
      const d2 = Math.min(in0, in1);
      const d3 = Math.max(in0, in1);
      const base = Math.min(g, y) - 0.4;
      const top = Math.max(g, y + 0.3);
      if (pick < 0.42) {
        rect('dhWhite', s, s + 1.7, d2, d3, base, top + 0.62, { name: 'ice' });
        rect('dhPlasterBlue', s + 0.12, s + 1.5, d2 + 0.1, d3 - 0.1, top + 0.62, top + 1.24, { name: 'ice' });
        if (R.chance(0.6)) {
          rect('dhWhite', s + 0.3, s + 1.1, d2 + 0.2, d3 - 0.2, top + 1.24, top + 1.8, { name: 'ice' });
        }
      } else if (pick < 0.8) {
        rect('dhTimber', s, s + 0.95, d2 + 0.1, d3 - 0.1, base, top + 0.6, { name: 'crates' });
        rect('dhTimberDark', s + 1.02, s + 1.95, d2 + 0.15, d3 - 0.05, base, top + 0.6, { name: 'crates' });
        rect('dhTimber', s + 0.4, s + 1.4, d2 + 0.15, d3 - 0.15, top + 0.6, top + 1.2, { name: 'crates' });
      } else {
        const [x, z] = P(s - a + 0.8, sd * (w - 0.8));
        B.cyl('dhTeal', [x, base, z], [x, top + 0.85, z], 0.55, 14);
        B.cyl('dhIron', [x, top + 0.66, z], [x, top + 0.74, z], 0.57, 14);
        B.hidden(x - 0.45, base, z - 0.45, x + 0.45, top + 0.85, z + 0.45, 'wall', 'tub');
      }
    }
  }
  /* the trusses, a lamp under each, and the roof between them */
  for (let k = 0; k <= bays; k += 1) {
    const u = Math.min(L - 0.13, Math.max(0.13, k * bay));
    const l = P(u, w + 0.1);
    const r = P(u, -w - 0.1);
    const c = P(u, 0);
    B.cap('dhCedarDark', [l[0], eave, l[1]], [r[0], eave, r[1]], 0.13);
    B.cap('dhCedarDark', [l[0], eave, l[1]], [c[0], ridge - 0.12, c[1]], 0.11);
    B.cap('dhCedarDark', [r[0], eave, r[1]], [c[0], ridge - 0.12, c[1]], 0.11);
    B.cap('dhCedarDark', [c[0], eave, c[1]], [c[0], ridge - 0.2, c[1]], 0.09);
    for (const sd of [-1, 1]) {
      const e = P(u, sd * (w - 0.14));
      B.post('dhCedarDark', e[0], e[1], ground.floor(e[0], e[1]) - 0.5, eave, 0.14);
    }
    if (k > 0 && k < bays) {
      B.dress(() => {
        B.cyl('dhWire', [c[0], eave - 0.1, c[1]], [c[0], eave - 0.62, c[1]], 0.012, 4);
        B.cone('dhIron', c[0], eave - 0.72, c[1], 0.34, 0.2, 14);
        B.ball('dhWindowLit', c[0], eave - 0.76, c[1], 0.13, 1);
      });
    }
  }
  const run = w + 0.7;
  const rise = (ridge - eave) / w;
  const cross = az === 0 ? p0.z : p0.x;
  const along = az === 0 ? p0.x : p0.z;
  const way = az === 0 ? ax : az;
  for (let k = 0; k < bays; k += 1) {
    const u0 = k * bay + (k === 0 ? -0.6 : 0.32);
    const u1 = (k + 1) * bay + (k === bays - 1 ? 0.6 : -0.32);
    const e0 = Math.min(along + way * u0, along + way * u1);
    const e1 = Math.max(along + way * u0, along + way * u1);
    const low = eave - 0.7 * rise;
    B.prism(k % 2 ? 'dhTileGrey' : 'dhTileBlue', az === 0 ? 'x' : 'z', [
      [cross - run, low], [cross, ridge], [cross + run, low], [cross + run, low - 0.16], [cross, ridge - 0.16], [cross - run, low - 0.16],
    ], e0, e1);
    /* solid under its slopes, a step at a time */
    const n = 5;
    for (let i = 0; i < n; i += 1) {
      for (const sd of [-1, 1]) {
        const c0 = cross + sd * (run * i) / n;
        const c1 = cross + sd * (run * (i + 1)) / n;
        const hi = ridge - (rise * run * i) / n;
        const lo = ridge - (rise * run * (i + 1)) / n - 0.16;
        const q0 = Math.min(c0, c1);
        const q1 = Math.max(c0, c1);
        if (az === 0) {
          B.hidden(e0, lo, q0, e1, hi, q1, 'wall', 'roof');
        } else {
          B.hidden(q0, lo, e0, q1, hi, e1, 'wall', 'roof');
        }
      }
    }
  }
  /* its board over the way in, and a curtain either side of it */
  for (const [u, dir] of [[-0.12, -1], [L + 0.12, 1]]) {
    const c = P(u, 0);
    const y = eave - 0.75;
    const q = K.legBox(course, leg, dir < 0 ? a - 0.12 : b, dir < 0 ? a : b + 0.12, -2.1, 2.1);
    B.box('dhBanner', q.x0, y - 0.55, q.z0, q.x1, y + 0.55, q.z1, { name: 'ice house board' });
    B.prints.push({ c: [c[0], c[1]], face: [ax * dir, az * dir], print: 'word2', y, w: 4, h: 1, d: 0.02 });
    for (const sd of [-1, 1]) {
      const v = K.legBox(course, leg, dir < 0 ? a - 0.06 : b, dir < 0 ? a : b + 0.06, Math.min(sd * 2.4, sd * w), Math.max(sd * 2.4, sd * w));
      B.box(sd > 0 ? 'dhNorenIndigo' : 'dhNorenRed', v.x0, eave - 1.7, v.z0, v.x1, eave - 0.1, v.z1, { solid: false });
    }
  }
}

/* THE NET LOFT'S YARD, inside the last hairpin: boats turned over on
 * trestles, nets drying on their poles, a crowd at the rail. */
function netYard(B, R, K, ground, course, leg) {
  const a = pointAt(course, leg.s0, {});
  const b = pointAt(course, leg.s1, {});
  const cx = (a.x + b.x) / 2;
  const cz = (a.z + b.z) / 2;
  const back = [-a.hx, -a.hz];
  const at = (u, d) => [cx - back[0] * u + a.hz * d, cz - back[1] * u - a.hx * d];
  const free = (x, z, r) => K.clear(x, z) > r && K.claimed.free(x - r, z - r, x + r, z + r);
  let k = 0;
  for (const [u, d] of [[1.4, 0], [-2.4, 1.8], [-2.6, -2.0], [-7, 0.4]]) {
    const [x, z] = at(u, d);
    if (!free(x, z, 1.5)) {
      continue;
    }
    const y = ground.floor(x, z);
    const m = ['dhTeal', 'dhRed', 'dhWhite', 'dhNavy'][k % 4];
    k += 1;
    /* bottom up: the hull's a ridge, on two trestles */
    B.prism(m, 'x', [[z - 0.75, y + 0.62], [z - 0.5, y + 1.18], [z, y + 1.36], [z + 0.5, y + 1.18], [z + 0.75, y + 0.62]], x - 1.7, x + 1.7);
    B.box('dhTimberDark', x - 1.85, y + 1.28, z - 0.05, x + 1.85, y + 1.44, z + 0.05, { solid: false });
    B.hidden(x - 1.7, y - 0.2, z - 0.7, x + 1.7, y + 1.3, z + 0.7, 'wall', 'boat');
    for (const dx of [-1.1, 1.1]) {
      B.box('dhTimber', x + dx - 0.07, y - 0.3, z - 0.72, x + dx + 0.07, y + 0.64, z + 0.72, { solid: false });
    }
    K.claimed.take(x - 1.8, z - 0.9, x + 1.8, z + 0.9);
  }
  const rack = [at(-5, -4.6), at(-5, 4.6)];
  if (rack.every(([x, z]) => free(x, z, 0.5))) {
    const y = rack.map(([x, z]) => ground.floor(x, z));
    rack.forEach(([x, z], i) => B.post('dhCedarDark', x, z, y[i] - 0.4, y[i] + 3.2, 0.08));
    B.wire('dhWire', [rack[0][0], y[0] + 3.1, rack[0][1]], [rack[1][0], y[1] + 3.1, rack[1][1]], 0.25, 0.025);
    B.dress(() => {
      for (let i = 0; i < 9; i += 1) {
        const t = (i + 0.5) / 9;
        const x = rack[0][0] + (rack[1][0] - rack[0][0]) * t;
        const z = rack[0][1] + (rack[1][1] - rack[0][1]) * t;
        const top = y[0] + (y[1] - y[0]) * t + 3.05 - 0.25 * 4 * t * (1 - t);
        const hang = 1.5 + 0.7 * Math.abs(((i * 5) % 7) / 7 - 0.5);
        B.box(i % 3 === 1 ? 'dhTeal' : 'dhNet', x - 0.05, top - hang, z - 0.46, x + 0.05, top, z + 0.46, { solid: false });
        B.ball('dhOrange', x, top - hang, z + 0.2, 0.11, 1);
      }
    });
  }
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
    dressFace(B, ground, f, lo - 2, top - 0.2, { ...styleOf(false), kind: 'lattice', w: 1.5, h: 1.2 }, { near: true, front: false, room: 0 });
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
  coach(B, ax, mid - 8, mid + 6, c, 1.35, top + 0.4, top + 3.6, { colour: 'dhTeal', line: 'dhOrange', roof: 'dhConcreteDark', name: 'train' });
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
      if (!K.rectClear(K.clear, x - 2.2, z - 2.2, x + 2.2, z + 2.2, 0.8)) {
        continue;
      }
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
  if (leg.name === 'Cherry avenue') return 4.6;
  return 2.2;
}

export function buildTown(B, course, ground, R, K) {
  const legNamed = (name) => course.legs.find((l) => l.name === name);

  freshFacades();

  /* THE SET PIECES, which take their ground first. */
  shrine(B, R, K, ground, course);
  for (const t of ground.trenches) {
    if (t.water) {
      canal(B, R, K, ground, course, t);
    } else if (t.name === 'Lantern street gap') {
      lanternStreet(B, R, K, ground, course, t);
    } else {
      tramStreet(B, R, K, ground, course, t);
    }
  }
  bathhouse(B, R, K, ground, course, legNamed('Bathhouse roof'));
  viaduct(B, R, K, ground, course, legNamed('Railway arcade'));
  market(B, R, K, ground, course, legNamed('Fish market finish'));
  washing(B, R, course, legNamed('Washing alley'));
  cherries(B, R, K, ground, course, legNamed('Cherry avenue'));
  iceHouse(B, R, K, ground, course, legNamed('Ice house'));
  netYard(B, R, K, ground, course, legNamed('Net loft hairpin'));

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
    if (!leg.axis || leg.alley || leg.arcade || leg.hall || (leg.f && ['roof', 'finish', 'stairs', 'gap'].includes(leg.f.kind)) || leg.name === 'Temple lane' || leg.name === 'Cherry avenue') {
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
    if (!leg.axis || leg.hall || (leg.f && ['roof', 'finish'].includes(leg.f.kind))) {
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
          front,
          shop: !leg.alley && !(leg.f && leg.f.kind === 'stairs') && R.chance(0.6),
          room: g,
          alley: leg.alley,
          near: true,
          show: (f) => f.n !== (front ? front.n : '') || f.sign === (front ? front.sign : 0),
        });
        K.claimed.take(b.x0, b.z0, b.x1, b.z1);
        houses += 1;
      }
    }
  }

  /* BUNTING across the lanes, wall to wall, over the riders' heads. */
  for (const leg of course.legs) {
    if (!leg.axis || leg.alley || leg.arcade || leg.hall || leg.name === 'Cherry avenue' || (leg.f && ['roof', 'stairs', 'gap'].includes(leg.f.kind))) {
      continue;
    }
    for (let s = leg.s0 + 3.5; s < leg.s1 - 1; s += 7) {
      const p = pointAt(course, s, {});
      const w = leg.half + frontGap(leg) + (leg.f && leg.f.kind === 'finish' ? 2.5 : 0);
      const y = course.surf(s) + 6.4;
      const d = R.range(-1.4, 1.4);
      B.bunting.push({
        a: [p.x + p.hz * w + p.hx * d, y + R.range(-0.4, 0.5), p.z - p.hx * w + p.hz * d],
        b: [p.x - p.hz * w - p.hx * d, y + R.range(-0.4, 0.5), p.z + p.hx * w - p.hz * d],
        sag: 0.7,
      });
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
        /* past the front row the panes draw their own frames */
        near: c < 11,
      });
      K.claimed.take(x0, z0, x1, z1);
      houses += 1;
    }
  }
  return { houses };
}
