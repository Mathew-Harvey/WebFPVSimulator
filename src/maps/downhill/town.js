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
import { atFace, coach, dressFace, freshFacades, streets, styleOf } from './facade.js';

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
  B.homes.push([x0, z0, x1, z1]);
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
    /* its windows start over the street at the front, and over the highest
     * the hill comes on any other side: on a steep hill that is storeys
     * below the ground at the back, and a blank wall if they start there.
     * The sides the track does not pass are panes and no more. */
    const foot = Math.max(...[f.a0, (f.a0 + f.a1) / 2, f.a1].map((u) => ground.floor(...atFace(f, u, 0.4))));
    const plain = !o.near || (o.front ? !front : K.clear(mid[0], mid[1]) > 9);
    const from = front ? ground.floor(mid[0], mid[1]) : (plain ? hi - Math.max(0, Math.floor((hi - foot) / STOREY)) * STOREY : hi);
    dressFace(B, ground, f, from, top, st, {
      near: !plain, front, shop: front && o.shop, room: o.room ?? 3, seen: plain && K.clear(mid[0], mid[1]) < 16,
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

/* An alley, and what is strung across it from wall to wall. Drawn only:
 * cloth, paper and rope are what a quad flies through in a real alley too.
 * Each has its own: washing, a noodle street's lanterns and curtains, kites,
 * and by the harbour ropes with floats and nets on them. */
const HANGS = {
  'Washing alley': 'washing', 'Noodle alley': 'noodles', 'Kite alley': 'kites', 'Rope alley': 'ropes',
};
const KITES = ['dhRed', 'dhYellow', 'dhTeal', 'dhWhite', 'dhPurple', 'dhOrange'];
function strung(B, R, course, leg) {
  const what = HANGS[leg.name] || 'washing';
  const every = what === 'washing' ? [3, 4.5] : (what === 'noodles' ? [2.4, 3.2] : [2.8, 4]);
  B.dress(() => {
    for (let s = leg.s0 + 2; s < leg.s1 - 1; s += R.range(every[0], every[1])) {
      const p = pointAt(course, s, {});
      const lx = p.hz;
      const lz = -p.hx;
      const w = leg.half + 0.3;
      const y = course.surf(s) + R.range(3.8, 6.2);
      const a = [p.x + lx * w, y, p.z + lz * w];
      const b = [p.x - lx * w, y + R.range(-0.4, 0.4), p.z - lz * w];
      B.wire('dhWire', a, b, 0.25, what === 'ropes' ? 0.03 : 0.015);
      const n = R.int(2, 4);
      const wx = Math.abs(p.hx);
      const wz = Math.abs(p.hz);
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.5) / n;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[2] + (b[2] - a[2]) * t;
        const yy = a[1] + (b[1] - a[1]) * t - 0.25 * 4 * t * (1 - t);
        if (what === 'washing') {
          const ww = R.range(0.25, 0.4);
          const hh = R.range(0.5, 0.9);
          B.box(R.pick(CLOTHS), x - ww * wx - 0.03, yy - hh, z - ww * wz - 0.03, x + ww * wx + 0.03, yy, z + ww * wz + 0.03, { solid: false, fine: true });
        } else if (what === 'noodles') {
          B.cyl('dhIron', [x, yy - 0.12, z], [x, yy - 0.04, z], 0.09, 8);
          B.ball(i % 2 ? 'dhLantern' : 'dhSignWhite', x, yy - 0.42, z, 0.27, 1.25);
          B.cyl('dhIron', [x, yy - 0.8, z], [x, yy - 0.72, z], 0.08, 8);
        } else if (what === 'kites') {
          /* a diamond, faced up and down the alley, with a tail */
          const q = R.range(0.34, 0.5);
          const m = R.pick(KITES);
          B.prism(m, wx > 0.5 ? 'x' : 'z', wx > 0.5
            ? [[z - q * 0.8, yy - q], [z, yy], [z + q * 0.8, yy - q], [z, yy - q * 2.5]]
            : [[x - q * 0.8, yy - q], [x, yy], [x + q * 0.8, yy - q], [x, yy - q * 2.5]], (wx > 0.5 ? x : z) - 0.02, (wx > 0.5 ? x : z) + 0.02, true);
          for (let k = 0; k < 3; k += 1) {
            B.box(k % 2 ? 'dhWhite' : m, x - 0.05, yy - q * 2.5 - 0.22 - k * 0.24, z - 0.05, x + 0.05, yy - q * 2.5 - 0.08 - k * 0.24, z + 0.05, { solid: false, fine: true });
          }
        } else {
          B.ball(['dhOrange', 'dhWhite', 'dhTeal'][i % 3], x, yy - 0.22, z, 0.2, 1.1);
          if (i % 2 === 0) {
            B.box('dhNet', x - 0.45 * Math.abs(lx) - 0.02, yy - 1.25, z - 0.45 * Math.abs(lz) - 0.02, x + 0.45 * Math.abs(lx) + 0.02, yy - 0.02, z + 0.45 * Math.abs(lz) + 0.02, { solid: false, fine: true });
            for (const f of [-1, 1]) {
              B.prints.push({ c: [x, z], face: [p.hx * f, p.hz * f], print: 'fish', y: yy - 0.68, w: 0.74, h: 0.74, d: 0.045 });
            }
          }
        }
      }
      if (what === 'washing' && R.chance(0.35)) {
        B.ball('dhLantern', (a[0] + b[0]) / 2, y - 0.6, (a[2] + b[2]) / 2, 0.25, 1.3);
      }
      if (what === 'noodles' && R.chance(0.6)) {
        /* a shop's curtain out over the way, to one side, over a rider's head */
        const sd = R.chance(0.5) ? 1 : -1;
        const cx = p.x + lx * (w - 0.5) * sd;
        const cz = p.z + lz * (w - 0.5) * sd;
        const cy = course.surf(s) + 3.1;
        B.box(R.chance(0.5) ? 'dhNorenRed' : 'dhNorenIndigo', cx - 0.5 * Math.abs(lx) - 0.02, cy - 0.7, cz - 0.5 * Math.abs(lz) - 0.02, cx + 0.5 * Math.abs(lx) + 0.02, cy, cz + 0.5 * Math.abs(lz) + 0.02, { solid: false });
        /* with what they sell on it: a curtain with nothing on it is a card */
        for (const f of [-1, 1]) {
          B.prints.push({ c: [cx, cz], face: [p.hx * f, p.hz * f], print: sd > 0 ? 'bowl' : 'fish', y: cy - 0.35, w: 0.6, h: 0.6, d: 0.045 });
        }
      }
    }
  });
}

/*
 * A CUT, in its own directions: u along it, away from the line on both
 * sides, and v across it. Every street and canal under a gap is built in
 * these, whichever way the track crosses it.
 */
function cutOf(course, t) {
  const leg = course.legs.find((l) => l.name === t.name);
  const p = pointAt(course, leg.s0, {});
  const x = t.along === 'x';
  const line = x ? p.x : p.z;
  return {
    x,
    line,
    leg,
    y: t.floor,
    u0: (x ? t.x0 : t.z0) - line,
    u1: (x ? t.x1 : t.z1) - line,
    v0: x ? t.z0 : t.x0,
    v1: x ? t.z1 : t.x1,
    v: x ? (t.z0 + t.z1) / 2 : (t.x0 + t.x1) / 2,
    at: (u, v) => (x ? [line + u, v] : [v, line + u]),
    box(B, m, u0, y0, v0, u1, y1, v1, o) {
      B.box(m, x ? line + u0 : v0, y0, x ? v0 : line + u0, x ? line + u1 : v1, y1, x ? v1 : line + u1, o);
    },
    out: (sd) => (x ? [sd, 0] : [0, sd]),
  };
}

/* What stands across a cut's end: a picture for a street, and for a canal
 * the gate its water comes in by, shut. */
function endWalls(B, course, t, C) {
  for (const e of t.ends) {
    const u = e.at - C.line;
    const high = e.top - C.y;
    if (t.water) {
      const w = (C.v1 - C.v0) * 0.3;
      const h = Math.min(high - 0.4, 2.6);
      if (h < 1) {
        continue;
      }
      const f = (m, d, y0, y1, v0, v1) => C.box(B, m, Math.min(u, u - e.sd * d), y0, v0, Math.max(u, u - e.sd * d), y1, v1, { solid: false });
      f('dhTimberDark', 0.12, C.y - 0.2, C.y + h, C.v - w, C.v + w);
      for (let k = 0; k <= 4; k += 1) {
        const v = C.v - w + (k * w) / 2;
        f('dhIron', 0.2, C.y - 0.2, C.y + h + 0.2, v - 0.07, v + 0.07);
      }
      f('dhStoneDark', 0.3, C.y + h, C.y + h + 0.4, C.v - w - 0.4, C.v + w + 0.4);
    } else if (high > 2) {
      const w = Math.min(C.v1 - C.v0 - 1.2, (high - 0.7) * 4, 6);
      const [x, z] = C.at(u, C.v);
      B.prints.push({
        c: [x, z], face: C.out(-e.sd), print: 'word2', y: C.y + Math.min(high * 0.55, 1.9), w, h: w / 4, d: 0.04,
      });
    }
  }
}

/* The tram street under a gap: rails, the wires over them and a tram
 * standing clear of the jump on each side, and a crowd between it and the
 * line. The bus street is the same street with buses on it and no rails. */
function tramStreet(B, R, K, ground, course, t) {
  const C = cutOf(course, t);
  const { y, v } = C;
  const bus = t.name === 'Bus street gap';
  K.claimed.take(t.x0 - (C.x ? 0 : 0.5), t.z0 - (C.x ? 0.5 : 0), t.x1 + (C.x ? 0 : 0.5), t.z1 + (C.x ? 0.5 : 0));
  B.dress(() => {
    for (const d of bus ? [] : [-0.72, 0.72]) {
      const a = C.at(C.u0 + 0.5, v + d - 0.05);
      const b = C.at(C.u1 - 0.5, v + d + 0.05);
      B.paint('dhRail', Math.min(a[0], b[0]), y + 0.02, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y + 0.1, Math.max(a[1], b[1]), true);
    }
    for (let u = C.u0 + 1.5; bus && u < C.u1 - 1; u += 3) {
      const a = C.at(u, v - 0.08);
      const b = C.at(u + 1.5, v + 0.08);
      B.paint('dhLine', Math.min(a[0], b[0]), y + 0.03, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y + 0.05, Math.max(a[1], b[1]), true);
    }
  });
  for (const sd of [-1, 1]) {
    const end = sd < 0 ? C.u0 : C.u1;
    /* the overhead line on its posts, or the street's lamps */
    for (const u of [sd * 6.6, end - sd * 1.2]) {
      for (const w of [C.v0 + 0.8, C.v1 - 0.8]) {
        const [x, z] = C.at(u, w);
        B.post('dhPole', x, z, y - 0.5, y + (bus ? 4.6 : 6.4), 0.12);
        if (bus) {
          const [lx, lz] = C.at(u, w + (w < v ? 0.8 : -0.8));
          B.dress(() => {
            B.cyl('dhPole', [x, y + 4.5, z], [lx, y + 4.6, lz], 0.05, 5);
            B.ball('dhLantern', lx, y + 4.4, lz, 0.2, 0.9);
          });
        }
      }
      if (!bus) {
        const a = C.at(u, C.v0 + 0.8);
        const b = C.at(u, C.v1 - 0.8);
        B.wire('dhWire', [a[0], y + 6.0, a[1]], [b[0], y + 6.0, b[1]], 0.3, 0.02);
      }
    }
    if (!bus) {
      const a = C.at(sd * 6.6, v);
      const b = C.at(end - sd * 1.2, v);
      B.wire('dhWire', [a[0], y + 5.6, a[1]], [b[0], y + 5.6, b[1]], 0.15, 0.02);
    }
    /* what stands on it: as much of it as the street has room for */
    const far = Math.abs(end) - 0.6;
    const near = Math.max(8.6, far - (bus ? 9 : 11));
    const lo = C.line + Math.min(sd * near, sd * far);
    const hi = C.line + Math.max(sd * near, sd * far);
    coach(B, C.x ? 'x' : 'z', lo, hi, v, 1.25, y + 0.35, y + 3.2, sd > 0
      ? { colour: bus ? 'dhRed' : 'dhTeal', line: bus ? 'dhWhite' : 'dhNavy', roof: 'dhConcreteDark', name: bus ? 'bus' : 'tram' }
      : { colour: bus ? 'dhWhite' : 'dhYellow', line: bus ? 'dhTeal' : 'dhRed', roof: 'dhConcreteDark', name: bus ? 'bus' : 'tram' });
    if (!bus) {
      const a = C.at((sd * (near + far)) / 2, v);
      B.dress(() => B.cyl('dhIron', [a[0], y + 3.5, a[1]], [a[0], y + 5.5, a[1]], 0.04, 4));
    }
    /* the crowd in the street between it and the line, faced in */
    K.crowd(B, R, ground, C.at(sd * 5.4, C.v0 + 1.5), C.at(sd * 5.4, C.v1 - 1.5), 3, C.out(sd));
  }
  endWalls(B, course, t, C);
}

/* THE BACK LANE between two roofs: narrow, bins and crates and a machine
 * down it, washing strung under the jump, people looking up. */
function backLane(B, R, K, ground, course, t) {
  const C = cutOf(course, t);
  const { y } = C;
  K.claimed.take(t.x0, t.z0, t.x1, t.z1);
  for (const sd of [-1, 1]) {
    K.crowd(B, R, ground, C.at(sd * 4.2, C.v0 + 1.2), C.at(sd * 4.2, C.v1 - 1.2), 2, C.out(sd));
    for (const [u, w, m, h] of [[2.6, 0.9, 'dhTimber', 0.7], [3.3, 0.8, 'dhTeal', 1.0], [1.4, -1.0, 'dhTimberDark', 0.6]]) {
      const v = w > 0 ? C.v0 + w : C.v1 + w;
      C.box(B, m, sd * u - 0.4, y - 0.2, v - 0.4, sd * u + 0.4, y + h, v + 0.4, { name: 'crates' });
    }
  }
  B.dress(() => {
    for (const u of [-1.7, 0.2, 1.8]) {
      const a = C.at(u, C.v0 + 0.2);
      const b = C.at(u, C.v1 - 0.2);
      B.wire('dhWire', [a[0], y + 3.0, a[1]], [b[0], y + 3.0, b[1]], 0.35, 0.02);
      for (let k = 0; k < 4; k += 1) {
        const q = (k + 0.6) / 4.2;
        const [x, z] = C.at(u, C.v0 + 0.2 + (C.v1 - C.v0 - 0.4) * q);
        const top = y + 3.0 - 0.35 * 4 * q * (1 - q);
        B.box(CLOTHS[(k + Math.round(u + 2)) % 4], x - (C.x ? 0.02 : 0.34), top - 0.75, z - (C.x ? 0.34 : 0.02), x + (C.x ? 0.02 : 0.34), top, z + (C.x ? 0.34 : 0.02), { solid: false, fine: true });
      }
    }
  });
}

/* A canal under a gap: water on its bed (the hill's paint), boats moored on
 * it and a stone bridge at each end with people on it. The slipway's is the
 * same water lower down, with the fishing boats on it, and the boat shed's
 * a dock too short for a bridge. */
function canal(B, R, K, ground, course, t) {
  const C = cutOf(course, t);
  const { y, v } = C;
  K.claimed.take(t.x0 - (C.x ? 0 : 0.5), t.z0 - (C.x ? 0.5 : 0), t.x1 + (C.x ? 0 : 0.5), t.z1 + (C.x ? 0.5 : 0));
  const fleet = t.name !== 'Canal gap';
  const short = Math.min(-C.u0, C.u1) < 17;
  const boat = (u, w, m) => {
    /* her hull: a bow that comes to a point away from the line, a stern
     * drawn in, a strake round it and a deck; solid as the box inside it */
    const e = Math.sign(u);
    const hull = (long, wide) => [[-long, -wide * 0.78], [-long, wide * 0.78], [long * 0.1, wide], [long * 0.62, wide * 0.72], [long, 0], [long * 0.62, -wide * 0.72], [long * 0.1, -wide]].map(([a, b]) => C.at(u + e * a, w + b));
    B.poly('dhTimber', m, hull(3.0, 1.0), y - 0.25, y + 0.62);
    B.poly('dhWhite', 'dhWhite', hull(3.12, 1.09), y + 0.46, y + 0.6);
    C.box(B, m, u - 2.5, y - 0.2, w - 0.75, u + 2.5, y + 0.6, w + 0.75, { name: 'boat', draw: false });
    C.box(B, 'dhWhite', u - 1.3, y + 0.62, w - 0.55, u + 0.7, y + 1.75, w + 0.55, { name: 'boat cabin' });
    C.box(B, 'dhWindow', u - 1.33, y + 1.12, w - 0.58, u + 0.73, y + 1.5, w + 0.58, { solid: false });
    C.box(B, m, u - 1.5, y + 1.75, w - 0.7, u + 0.9, y + 1.85, w + 0.7, { solid: false });
    if (fleet) {
      const [x, z] = C.at(u, w);
      fishing(B, x, y, z, u > 0 ? 1 : -1, C.x);
    }
  };
  /* two a side where the water is wide enough, clear of the line */
  const wide = C.v1 - C.v0 > 10.5;
  [[8.4, 'dhTeal', 'dhWhite'], [-8.4, 'dhRed', 'dhNavy']].forEach(([u, a, b]) => {
    boat(u, wide ? v - 2.4 : v, a);
    if (wide) {
      boat(u + Math.sign(u) * 1.4, v + 2.3, b);
    }
  });
  if (!short) {
    for (const sd of [-1, 1]) {
      const u = (sd < 0 ? C.u0 : C.u1) - sd * 2.6;
      const za = C.v0 - 2.5;
      const zb = C.v1 + 2.5;
      const ends = [za, zb].map((w) => ground.floor(...C.at(u, w)));
      const top = Math.max(...ends) + 0.3;
      C.box(B, 'dhStone', u - 1.8, top - 0.7, za, u + 1.8, top, zb, { name: 'bridge' });
      for (const e of [-1, 1]) {
        C.box(B, 'dhStoneDark', u + e * 1.8 - (e > 0 ? 0.3 : 0), top, za, u + e * 1.8 + (e < 0 ? 0.3 : 0), top + 0.9, zb, { name: 'parapet' });
      }
      [za, zb].forEach((w, i) => {
        C.box(B, 'dhStone', u - 1.8, ends[i] - 2, w - (i ? 0 : 1.2), u + 1.8, top - 0.7, w + (i ? 1.2 : 0), { name: 'bridge pier' });
      });
      const p = C.at(u - 2.4, za - 1.6);
      const q = C.at(u + 2.4, zb + 1.6);
      K.claimed.take(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]));
      /* people on it watching the gap */
      B.dress(() => {
        for (let w = C.v0 - 1; w < C.v1 + 1; w += 0.85) {
          if (R.chance(0.62)) {
            const [x, z] = C.at(u - sd * 1.15, w);
            K.person(B, R, x, top, z, R.chance(0.4));
          }
        }
      });
    }
  }
  endWalls(B, course, t, C);
}

/* What makes a boat a fishing boat: its mast and boom, a lamp for the squid
 * along the rail, and a net heaped in the stern. `dir` is the way she lies. */
function fishing(B, x0, y, z0, dir, alongX) {
  /* everything in it is on her keel, or a little either side */
  const at = (u, h, w) => (alongX ? [x0 + u, y + h, z0 + w] : [x0 + w, y + h, z0 + u]);
  const mast = at(-dir * 1.4, 0, 0);
  B.post('dhMetal', mast[0], mast[2], y + 0.6, y + 4.6, 0.06);
  B.dress(() => {
    B.cyl('dhMetal', at(-dir * 1.4, 1.7, 0), at(-dir * 3.4, 3.1, 0), 0.04, 5);
    B.wire('dhWire', at(-dir * 1.4, 4.5, 0), at(-dir * 3.4, 3.1, 0), 0.02, 0.012);
    B.wire('dhWire', at(-dir * 1.4, 4.5, 0), at(dir * 2.9, 1.0, 0), 0.05, 0.012);
    for (let k = 0; k < 4; k += 1) {
      B.ball('dhLantern', ...at(dir * (0.2 + k * 0.7), 2.3 - k * 0.12, 0), 0.12, 1.2);
    }
    for (const [du, dw, r] of [[-2.2, -0.2, 0.42], [-2.5, 0.25, 0.36], [-1.9, 0.3, 0.3]]) {
      B.ball('dhNet', ...at(dir * du, 0.78, dw), r, 0.6);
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
  const C = cutOf(course, t);
  const { y, v } = C;
  K.claimed.take(t.x0 - (C.x ? 0 : 0.5), t.z0 - (C.x ? 0.5 : 0), t.x1 + (C.x ? 0 : 0.5), t.z1 + (C.x ? 0.5 : 0));
  for (const sd of [-1, 1]) {
    K.crowd(B, R, ground, C.at(sd * 5.2, C.v0 + 1.2), C.at(sd * 5.2, C.v1 - 1.2), 3, C.out(sd));
    for (let k = 0; k < 2; k += 1) {
      const side = k % 2 ? 1 : -1;
      const [x, z] = C.at(sd * (10.6 + k * 5), v + side * 2.2);
      K.tent(B, x, z, y, C.x ? 4 : 2.8, C.x ? 2.8 : 4, (k + (sd > 0 ? 1 : 0)) % 2 ? 'dhTent' : 'dhTentRed', { table: side > 0 ? 'z1' : 'z0', h: 2.3 });
    }
  }
  for (let u = C.u0 + 2; u < C.u1 - 1; u += 3.6) {
    if (Math.abs(u) < 4.5) {
      continue;
    }
    const a = C.at(u, C.v0 + 0.35);
    const b = C.at(u, C.v1 - 0.35);
    B.wire('dhWire', [a[0], y + 4.3, a[1]], [b[0], y + 4.3, b[1]], 0.5, 0.02);
    B.dress(() => {
      for (let k = 0; k < 5; k += 1) {
        const q = (k + 0.5) / 5;
        B.ball(k % 2 ? 'dhSignWhite' : 'dhLantern', a[0] + (b[0] - a[0]) * q, y + 4.02 - 0.5 * 4 * q * (1 - q), a[1] + (b[1] - a[1]) * q, 0.24, 1.25);
      }
    });
  }
  endWalls(B, course, t, C);
}

/* WISTERIA WALK: a pergola of cedar over the lane for its whole length,
 * posts outside the riders on both sides, beams over their heads, and the
 * flowers hanging through it in ropes. The posts and the beams are solid. */
function pergola(B, R, K, ground, course, leg) {
  const w = leg.half + 0.75;
  const bays = Math.round((leg.s1 - leg.s0 - 2) / 4);
  const bay = (leg.s1 - leg.s0 - 2) / bays;
  let last = null;
  for (let k = 0; k <= bays; k += 1) {
    const s = leg.s0 + 1 + k * bay;
    const p = pointAt(course, s, {});
    const y = course.surf(s) + 4.4;
    const L = [p.x + p.hz * w, y, p.z - p.hx * w];
    const Rt = [p.x - p.hz * w, y, p.z + p.hx * w];
    for (const q of [L, Rt]) {
      B.post('dhCedar', q[0], q[2], ground.floor(q[0], q[2]) - 0.5, y, 0.13);
      K.claimed.take(q[0] - 0.3, q[2] - 0.3, q[0] + 0.3, q[2] + 0.3);
    }
    const o = 0.7 / w;
    B.cap('dhCedarDark', [L[0] + (L[0] - p.x) * o, y + 0.12, L[2] + (L[2] - p.z) * o], [Rt[0] + (Rt[0] - p.x) * o, y + 0.12, Rt[2] + (Rt[2] - p.z) * o], 0.11);
    if (last) {
      for (const d of [-w, 0, w]) {
        B.cap('dhCedar', [last.p.x + last.p.hz * d, last.y + 0.3, last.p.z - last.p.hx * d], [p.x + p.hz * d, y + 0.3, p.z - p.hx * d], 0.09);
      }
      B.dress(() => {
        /* the leaves lie along the top, and the flowers come down through it
         * in ropes, long at the sides and short over the line */
        for (let i = 0; i < 4; i += 1) {
          const u = (i + 0.5) / 4;
          const d = w * (i % 2 ? 0.62 : -0.62) + R.range(-0.4, 0.4);
          const x = last.p.x + (p.x - last.p.x) * u;
          const z = last.p.z + (p.z - last.p.z) * u;
          const r = R.range(1.0, 1.25);
          B.trees.push({
            kind: 'vine', x: x + p.hz * d, y: y + 0.24, z: z - p.hx * d, h: r * 0.9, r: r * 1.25, spin: i * 2.1,
          });
        }
        for (let i = 0; i < 11; i += 1) {
          const u = (i + R.range(0.1, 0.9)) / 11;
          const e = R.range(-1, 1);
          const d = w * e;
          const x = last.p.x + (p.x - last.p.x) * u + p.hz * d;
          const z = last.p.z + (p.z - last.p.z) * u - p.hx * d;
          const long = 0.5 + 0.75 * Math.abs(e) + R.range(0, 0.25);
          const m = i % 3 ? 'dhWisteria' : 'dhWisteriaPale';
          B.ball(m, x, y + 0.15 - long / 2, z, 0.2, long / 0.4);
        }
      });
    }
    last = { p, y };
  }
}

/* BAMBOO LANE: the canes stand thick down both sides, bare for three metres
 * and leaning together over the lane at the top. Each cane is solid. */
function bamboo(B, R, K, ground, course, leg) {
  for (let s = leg.s0 + 0.6; s < leg.s1 - 0.4; s += 0.95) {
    for (const sd of [-1, 1]) {
      for (let row = 0; row < 3; row += 1) {
        if (row && R.chance(0.25)) {
          continue;
        }
        const p = pointAt(course, s + R.range(-0.35, 0.35), {});
        const d = sd * (leg.half + 0.95 + row * 0.85 + R.range(-0.2, 0.25));
        const x = p.x + p.hz * d;
        const z = p.z - p.hx * d;
        if (K.clear(x, z) < 0.6 || !K.claimed.free(x - 0.1, z - 0.1, x + 0.1, z + 0.1)) {
          continue;
        }
        const y = ground.floor(x, z);
        const h = R.range(7.5, 10.5);
        const lean = sd * R.range(0.5, 1.5);
        const tx = x - p.hz * lean;
        const tz = z + p.hx * lean;
        B.cap(R.chance(0.3) ? 'dhBambooPale' : 'dhBamboo', [x, y - 0.3, z], [tx, y + h, tz], R.range(0.05, 0.08), { kind: 'tree', name: 'bamboo' });
        B.dress(() => {
          if (row < 2 || R.chance(0.5)) {
            const kind = R.chance(0.4) ? 'cane' : 'canepale';
            const r = R.range(1.0, 1.5);
            B.trees.push({
              kind, x: tx, y: y + h - 0.5 - r * 0.9, z: tz, h: r * 1.8, r: r * 1.2, spin: s * 3 + row,
            });
          }
        });
      }
    }
  }
  /* the lane's own ground is taken, so no house stands in the canes */
  const b = K.legBox(course, leg, leg.s0, leg.s1, -(leg.half + 3.2), leg.half + 3.2);
  K.claimed.take(b.x0, b.z0, b.x1, b.z1);
}

/* FESTIVAL LANE: stalls shoulder to shoulder down both sides, lanterns
 * strung over the lane between them, and everybody out. */
function festival(B, R, K, ground, course, leg) {
  const gap = leg.half + 3.0;
  for (const sd of [-1, 1]) {
    let k = 0;
    for (let s = leg.s0 + 2.6; s < leg.s1 - 2; s += 4.7) {
      const p = pointAt(course, s, {});
      const x = p.x + p.hz * gap * sd;
      const z = p.z - p.hx * gap * sd;
      k += 1;
      if (!K.rectClear(K.clear, x - 2, z - 1.7, x + 2, z + 1.7, 0.9) || !K.claimed.free(x - 2, z - 1.7, x + 2, z + 1.7)) {
        continue;
      }
      const { lo } = K.spanOf(ground, x - 2, z - 1.5, x + 2, z + 1.5);
      const alongX = Math.abs(p.hx) > 0.5;
      const back = alongX ? (z > p.z ? 'z1' : 'z0') : 'z1';
      K.tent(B, x, z, lo + 0.1, alongX ? 4 : 3, alongX ? 3 : 4, ['dhTentRed', 'dhTent', 'dhBannerYellow', 'dhAwning'][(k + (sd > 0 ? 2 : 0)) % 4], { table: back, h: 2.5 });
      K.claimed.take(x - 2.1, z - 1.8, x + 2.1, z + 1.8);
    }
  }
  for (let s = leg.s0 + 2; s < leg.s1 - 1; s += 3.1) {
    const p = pointAt(course, s, {});
    const w = leg.half + 1.2;
    const y = course.surf(s) + 5.1;
    const a = [p.x + p.hz * w, y, p.z - p.hx * w];
    const b = [p.x - p.hz * w, y, p.z + p.hx * w];
    B.wire('dhWire', a, b, 0.55, 0.02);
    B.dress(() => {
      for (let k = 0; k < 5; k += 1) {
        const u = (k + 0.5) / 5;
        B.ball(k % 2 ? 'dhSignWhite' : 'dhLantern', a[0] + (b[0] - a[0]) * u, y - 0.28 - 0.55 * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u, 0.25, 1.25);
      }
    });
    for (const q of [a, b]) {
      if (K.clear(q[0], q[2]) > 0.7) {
        B.post('dhCedarDark', q[0], q[2], ground.floor(q[0], q[2]) - 0.3, y + 0.1, 0.06);
      }
    }
  }
}

/* THE SCAFFOLD the line is carried over the lane on: standards every three
 * metres down both sides, ledgers and braces between them, boards for a
 * deck, which is the track's own slab, and green netting on the outside. */
function scaffold(B, R, K, ground, course, leg) {
  const n = Math.round((leg.s1 - leg.s0 - leg.f.ramp) / 3);
  const step = (leg.s1 - 0.15 - leg.s0 - leg.f.ramp) / n;
  for (const sd of [-1, 1]) {
    let last = null;
    for (let k = 0; k <= n; k += 1) {
      const s = leg.s0 + leg.f.ramp + k * step;
      const p = pointAt(course, s, {});
      const d = sd * (leg.half + 0.62);
      const x = p.x + p.hz * d;
      const z = p.z - p.hx * d;
      const g = ground.floor(x, z);
      const y = course.surf(s);
      B.post('dhMetal', x, z, g - 0.3, y + 1.15, 0.055);
      B.dress(() => {
        B.cyl('dhIron', [x, g, z], [x, g + 0.09, z], 0.16, 10);
        if (!last) {
          return;
        }
        for (const [a, b] of [[y - 0.15, last.y - 0.15], [(y + g) / 2, (last.y + last.g) / 2]]) {
          B.cyl('dhMetal', [last.x, b, last.z], [x, a, z], 0.045, 6);
        }
        B.cyl('dhMetal', [last.x, last.g + 0.2, last.z], [x, y - 0.2, z], 0.035, 6);
      });
      last = { x, y, z, g };
    }
  }
}

/* A TOWER over a flight of stairs: the clock tower, or the lighthouse. Put
 * down beside the stairs, on whichever side there is room. */
function tower(B, R, K, ground, course, leg, light) {
  for (const f of [0.5, 0.3, 0.7, 0.1, 0.9]) {
    for (const sd of [1, -1]) {
      const s = leg.s0 + (leg.s1 - leg.s0) * f;
      const p = pointAt(course, s, {});
      const d = sd * (leg.half + 4.2);
      const x = p.x + p.hz * d;
      const z = p.z - p.hx * d;
      const q = 2.5;
      if (!K.rectClear(K.clear, x - q, z - q, x + q, z + q, 1.1) || !K.claimed.free(x - q, z - q, x + q, z + q)) {
        continue;
      }
      K.claimed.take(x - q, z - q, x + q, z + q);
      const { lo, hi } = K.spanOf(ground, x - q, z - q, x + q, z + q);
      if (light) {
        B.box('dhStone', x - 2.4, lo - 1, z - 2.4, x + 2.4, hi + 1.0, z + 2.4, { name: 'lighthouse' });
        const y = hi + 1.0;
        const bands = 5;
        for (let k = 0; k < bands; k += 1) {
          const r0 = 1.75 - k * 0.13;
          B.cyl(k % 2 ? 'dhRed' : 'dhWhite', [x, y + k * 2.4, z], [x, y + (k + 1) * 2.4, z], r0, 22, r0 - 0.13);
        }
        const top = y + bands * 2.4;
        B.cap('dhWhite', [x, y, z], [x, top, z], 1.35, { kind: 'wall', name: 'lighthouse', draw: false });
        B.cyl('dhConcreteDark', [x, top, z], [x, top + 0.24, z], 1.65, 22);
        B.hidden(x - 1.3, top, z - 1.3, x + 1.3, top + 2.4, z + 1.3, 'wall', 'lamp room');
        B.cyl('dhWindowLit', [x, top + 0.24, z], [x, top + 1.7, z], 0.85, 16);
        B.dress(() => {
          for (let k = 0; k < 10; k += 1) {
            const a = k * 0.6283;
            const c = [Math.cos(a), Math.sin(a)];
            B.cyl('dhIron', [x + c[0] * 0.95, top + 0.24, z + c[1] * 0.95], [x + c[0] * 0.95, top + 1.7, z + c[1] * 0.95], 0.045, 5);
            B.cyl('dhMetal', [x + c[0] * 1.55, top + 0.24, z + c[1] * 1.55], [x + c[0] * 1.55, top + 1.1, z + c[1] * 1.55], 0.03, 5);
          }
        });
        B.cone('dhRed', x, top + 1.7, z, 1.3, 0.95, 22);
        B.ball('dhIron', x, top + 2.75, z, 0.16, 1.2);
      } else {
        const top = hi + 13;
        B.box('dhStone', x - 1.95, lo - 1, z - 1.95, x + 1.95, hi + 2.4, z + 1.95, { name: 'clock tower' });
        B.box('dhPlasterRust', x - 1.7, hi + 2.4, z - 1.7, x + 1.7, top - 3.6, z + 1.7, { name: 'clock tower' });
        B.box('dhPlaster', x - 1.85, top - 3.6, z - 1.85, x + 1.85, top, z + 1.85, { name: 'clock tower' });
        for (const y of [hi + 2.4, top - 3.6, top]) {
          B.deco('dhConcreteDark', x - 2.05, y - 0.16, z - 2.05, x + 2.05, y + 0.16, z + 2.05);
        }
        /* four faces, a hand past ten to three on each */
        for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const c = [x + fx * 1.86, top - 1.8, z + fz * 1.86];
          const e = [x + fx * 1.98, top - 1.8, z + fz * 1.98];
          B.cyl('dhIron', c, [x + fx * 1.94, top - 1.8, z + fz * 1.94], 1.32, 28);
          B.cyl('dhSignWhite', c, e, 1.16, 28);
          B.dress(() => {
            for (let k = 0; k < 12; k += 1) {
              const a = k * 0.5236;
              const u = Math.cos(a) * 0.95;
              const h = Math.sin(a) * 0.95;
              const w = k % 3 ? 0.05 : 0.09;
              B.box('dhIron', x + fx * 2.0 - fz * u - w * Math.abs(fz) - 0.015, top - 1.8 + h - w, z + fz * 2.0 + fx * u - w * Math.abs(fx) - 0.015, x + fx * 2.0 - fz * u + w * Math.abs(fz) + 0.015, top - 1.8 + h + w, z + fz * 2.0 + fx * u + w * Math.abs(fx) + 0.015, { solid: false });
            }
            const o = [x + fx * 2.03, top - 1.8, z + fz * 2.03];
            B.cyl('dhIron', o, [o[0] - fz * 0.5, o[1] + 0.3, o[2] + fx * 0.5], 0.055, 5);
            B.cyl('dhIron', o, [o[0] + fz * 0.72, o[1] + 0.42, o[2] - fx * 0.72], 0.04, 5);
          });
        }
        gableRoof(B, 'dhTileBlue', x - 1.9, z - 1.9, x + 1.9, z + 1.9, top, 1.15);
      }
      return;
    }
  }
}

/*
 * THE HALLS, ridden through from end to end. The ice house is the long shed
 * on the quay where the ice for the catch is cut and kept; the covered
 * market is the same frame in the market's paint, with the stalls down both
 * sides and lanterns under its trusses. Boarded walls well out
 * from the line, windows high in them, trusses overhead and a roof laid in
 * bays with a slot of sky between each and the next, so the sun comes in in
 * bars across the floor. Solid all of it, and open at both ends and tall
 * enough under the trusses for a quad to follow a rider in.
 */
const HALLS = {
  'Ice house': { wall: 'dhPlasterBlue', roof: ['dhTileGrey', 'dhTileBlue'], name: 'ice house', board: 'dhBanner' },
  'Covered market': { wall: 'dhPlasterOchre', roof: ['dhTileTerra', 'dhAwning'], name: 'market', board: 'dhNorenRed', stalls: true },
};
function hall(B, R, K, ground, course, leg) {
  const look = HALLS[leg.name];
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
      rect('dhStone', s0, s1, d0 - 0.06, d1 + 0.06, lo - 1.2, course.surf(s0) + 0.55, { name: `${look.name} wall` });
      rect(look.wall, s0, s1, d0, d1, course.surf(s0) + 0.55, eave - 1.45, { name: `${look.name} wall` });
      rect('dhCedar', s0, s1, d0, d1, eave - 0.3, eave, { name: `${look.name} wall` });
      for (const u of [0, 0.25, 0.5, 0.75]) {
        rect('dhCedar', s0 + u * bay, s0 + u * bay + 0.22, d0, d1, eave - 1.45, eave - 0.3, { name: `${look.name} wall` });
      }
    }
    /* its walls inside, a post at every bay and a rail, and a race's banner in
     * one and the house's own picture in the next: from end to end they were
     * one colour, and a rider sees more of them than of anything else in here */
    for (let k = 0; k <= bays; k += 1) {
      const s0 = Math.min(a + k * bay, b - 0.16);
      rect('dhCedarDark', s0, s0 + 0.16, sd * w - (sd > 0 ? 0.09 : 0), sd * w + (sd < 0 ? 0.09 : 0), course.surf(s0) + 0.55, eave - 0.3, { solid: false, fine: true });
      if (k < bays) {
        const c = P((k + 0.5) * bay, sd * w);
        const wide = Math.min(4.6, bay - 0.5);
        const flag = (k + (sd > 0 ? 1 : 0)) % 2 === 0;
        const mid = (course.surf(s0) + course.surf(s0 + bay)) / 2;
        rect('dhCedarDark', s0, s0 + bay, sd * w - (sd > 0 ? 0.05 : 0), sd * w + (sd < 0 ? 0.05 : 0), eave - 1.56, eave - 1.45, { solid: false, fine: true });
        B.prints.push({
          c: [c[0], c[1]], face: [-az * sd, ax * sd], print: flag ? ['send', 'hold', 'word', 'brakes', 'word'][k] : ['fish', 'flower', 'fish', 'cup', 'flower'][k], y: Math.min(eave - 2.15, mid + 1.95), w: flag ? wide : 1.5, h: flag ? wide / 4 : 1.5, d: 0.03,
        });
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
      if (look.stalls) {
        /* a stall: a cloth to the floor, a board, boxes of what is sold */
        rect(['dhNorenIndigo', 'dhWhite', 'dhNorenRed'][Math.floor(pick * 3)], s, s + 2.0, d2 + 0.12, d3, base, top + 0.78, { name: 'stall' });
        rect('dhTimber', s - 0.06, s + 2.06, sd > 0 ? d2 + 0.04 : d2, sd > 0 ? d3 : d3 + 0.08, top + 0.78, top + 0.84, { solid: false });
        /* a second cloth hung in points over the first, and what is sold
         * painted on it: a bare box of one colour reads as a crate */
        const hem = ['dhWhite', 'dhNorenRed', 'dhYellow'][Math.floor(pick * 3)];
        for (let k = 0; k < 5; k += 1) {
          rect(hem, s + k * 0.4 + 0.02, s + k * 0.4 + 0.38, sd > 0 ? d2 + 0.1 : d2, sd > 0 ? d3 : d3 + 0.02, top + 0.6 - (k % 2) * 0.05, top + 0.78, { solid: false, fine: true });
        }
        const [sx, sz] = P(s - a + 1, sd > 0 ? d2 + 0.12 : d3);
        B.prints.push({ c: [sx, sz], face: [-az * sd, ax * sd], print: ['fruit', 'flower', 'cup'][Math.floor(pick * 3)], y: top + 0.3, w: 0.42, h: 0.42, d: 0.012 });
        B.dress(() => {
          for (let k = 0; k < 3; k += 1) {
            const m = [['dhRed', 'dhLime', 'dhOrange'], ['dhYellow', 'dhRed', 'dhPurple'], ['dhOrange', 'dhLime', 'dhYellow']][Math.floor(pick * 3)][k];
            for (let q = 0; q < 6; q += 1) {
              const [x, z] = P(s - a + 0.3 + k * 0.66 + (q % 2) * 0.24, sd * (w - 0.35 - Math.floor(q / 2) * 0.27));
              B.ball(m, x, top + 0.94, z, 0.125, 0.9);
            }
          }
        });
      } else if (pick < 0.42) {
        /* the catch on ice, in foam boxes: each has a lid that stands proud,
         * a strap over it and the market's fish on the side the bikes pass,
         * because a bare white block reads as a part nobody finished */
        const foam = (m, s0, s1, e0, e1, y0, y1) => {
          rect(m, s0, s1, e0, e1, y0, y1, { name: 'ice' });
          rect('dhWhite', s0 - 0.03, s1 + 0.03, e0 - 0.03, e1 + 0.03, y1 - 0.15, y1 + 0.01, { solid: false, fine: true });
          const mid = (s0 + s1) / 2;
          for (const u of [-0.32, 0.32]) {
            const c = mid + u * (s1 - s0);
            rect('dhTeal', c - 0.035, c + 0.035, e0 - 0.04, e1 + 0.04, Math.max(y0, y1 - 0.62), y1 + 0.02, { solid: false, fine: true });
          }
          const [x, z] = P(mid - a, sd > 0 ? e0 : e1);
          B.prints.push({ c: [x, z], face: [-az * sd, ax * sd], print: 'fish', y: y1 - 0.36, w: 0.4, h: 0.4, d: 0.012 });
        };
        foam('dhWhite', s, s + 1.7, d2, d3, base, top + 0.62);
        foam('dhPlasterBlue', s + 0.12, s + 1.5, d2 + 0.1, d3 - 0.1, top + 0.62, top + 1.24);
        if (R.chance(0.6)) {
          foam('dhWhite', s + 0.3, s + 1.1, d2 + 0.2, d3 - 0.2, top + 1.24, top + 1.8);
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
        if (look.stalls) {
          B.ball('dhLantern', c[0], eave - 0.95, c[1], 0.34, 1.25);
          return;
        }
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
    B.prism(look.roof[(k + 1) % 2], az === 0 ? 'x' : 'z', [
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
    B.box(look.board, q.x0, y - 0.55, q.z0, q.x1, y + 0.55, q.z1, { name: `${look.name} board` });
    B.prints.push({ c: [c[0], c[1]], face: [ax * dir, az * dir], print: 'word2', y, w: 4, h: 1, d: 0.02 });
    /* and its back, which is what a rider sees all the way through */
    const back = P(dir < 0 ? 0 : L, 0);
    B.prints.push({ c: back, face: [-ax * dir, -az * dir], print: 'send', y, w: 4, h: 1, d: 0.02 });
    for (const sd of [-1, 1]) {
      /* in four widths on a rod, the way such a cloth is cut to walk through,
       * and the house's crest across the middle two, seen from both ends */
      const m = sd > 0 ? 'dhNorenIndigo' : 'dhNorenRed';
      const s0 = dir < 0 ? a - 0.06 : b;
      const wide = (w - 2.4) / 4;
      for (let k = 0; k < 4; k += 1) {
        const e0 = sd * (2.4 + k * wide + 0.03);
        const e1 = sd * (2.4 + (k + 1) * wide - 0.03);
        rect(m, s0, s0 + 0.06, Math.min(e0, e1), Math.max(e0, e1), eave - 1.7 - (k % 2) * 0.05, eave - 0.1, { solid: false });
      }
      rect('dhCedarDark', s0 - 0.02, s0 + 0.08, Math.min(sd * 2.3, sd * w), Math.max(sd * 2.3, sd * w), eave - 0.16, eave - 0.06, { solid: false, fine: true });
      const m0 = P(s0 + 0.03 - a, sd * (2.4 + 2 * wide));
      for (const f of [-1, 1]) {
        B.prints.push({ c: m0, face: [ax * f, az * f], print: sd > 0 ? 'fish' : 'flower', y: eave - 0.92, w: 1.1, h: 1.1, d: 0.045 });
      }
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

/* A block whose roof the track crosses, from s0 to s1: walls down to the
 * street, windows on them, and where `ramp` says the track climbs on to it,
 * its shoulders either side of the climb. The bathhouse has its chimney,
 * the block across the lane its water tank and washing, the warehouse its
 * skylights. */
function roofBlock(B, R, K, ground, course, leg, s0, s1, kind) {
  const w = leg.half + 5;
  const top = K.lowestSurf(course, s0, s1) - 0.03;
  const box = K.legBox(course, leg, s0, s1, -w, w);
  const m = { bath: 'dhPlasterBlue', flats: 'dhPlasterPink', warehouse: 'dhPlasterRust' }[kind];
  const name = { bath: 'bathhouse', flats: 'flats', warehouse: 'warehouse' }[kind];
  const { lo } = K.spanOf(ground, box.x0 - 0.5, box.z0 - 0.5, box.x1 + 0.5, box.z1 + 0.5);
  B.box(m, box.x0, lo - 1.5, box.z0, box.x1, top, box.z1, { name });
  B.paint('dhConcreteDark', box.x0, top, box.z0, box.x1, top + 0.02, box.z1);
  let from = s0;
  if (kind !== 'flats') {
    /* the climb's shoulders */
    from = leg.s0 - 0.5;
    for (const sd of [-1, 1]) {
      const s = K.legBox(course, leg, from, s0, sd < 0 ? -w : leg.half + 0.3, sd < 0 ? -(leg.half + 0.3) : w);
      const sp = K.spanOf(ground, s.x0, s.z0, s.x1, s.z1);
      B.box(m, s.x0, sp.lo - 1.5, s.z0, s.x1, top, s.z1, { name });
      B.paint('dhConcreteDark', s.x0, top, s.z0, s.x1, top + 0.02, s.z1);
    }
  }
  const all = K.legBox(course, leg, from, s1, -w, w);
  K.claimed.take(all.x0 - 1, all.z0 - 1, all.x1 + 1, all.z1 + 1);
  const mid = (s0 + s1) / 2;
  const at = (s, d) => {
    const p = pointAt(course, s, {});
    return [p.x + p.hz * d, p.z - p.hx * d];
  };
  const out = leg.half + 3.2;
  if (kind === 'bath') {
    const [x, z] = at(mid, -out - 0.2);
    B.post('dhStoneDark', x, z, top, top + 15, 0.85);
    B.dress(() => {
      B.cyl('dhRed', [x, top + 13.5, z], [x, top + 14.2, z], 0.9, 8);
    });
  } else if (kind === 'flats') {
    const [x, z] = at(mid - 0.5, out);
    B.post('dhMetal', x, z, top, top + 1.4, 0.12);
    B.cyl('dhConcrete', [x, top + 1.4, z], [x, top + 3.2, z], 1.05, 16);
    B.hidden(x - 0.85, top + 1.4, z - 0.85, x + 0.85, top + 3.2, z + 0.85, 'wall', 'tank');
    const a = at(s0 + 0.8, -out);
    const b = at(s1 - 0.8, -out);
    for (const q of [a, b]) {
      B.post('dhMetal', q[0], q[1], top, top + 2.1, 0.05);
    }
    B.wire('dhWire', [a[0], top + 2.05, a[1]], [b[0], top + 2.05, b[1]], 0.12, 0.02);
    B.dress(() => {
      for (let k = 0; k < 5; k += 1) {
        const u = (k + 0.6) / 5.2;
        const x1 = a[0] + (b[0] - a[0]) * u;
        const z1 = a[1] + (b[1] - a[1]) * u;
        const ax = Math.abs(b[0] - a[0]) > 0.5;
        B.box(CLOTHS[k % 4], x1 - (ax ? 0.36 : 0.02), top + 1.05, z1 - (ax ? 0.02 : 0.36), x1 + (ax ? 0.36 : 0.02), top + 2.0, z1 + (ax ? 0.02 : 0.36), { solid: false, fine: true });
      }
    });
  } else {
    for (const sd of [-1, 1]) {
      for (let s = s0 + 1.6; s < s1 - 3; s += 5) {
        const q = K.legBox(course, leg, s, s + 3.2, Math.min(sd * (leg.half + 1.4), sd * (leg.half + 4.2)), Math.max(sd * (leg.half + 1.4), sd * (leg.half + 4.2)));
        gableRoof(B, 'dhMetal', q.x0, q.z0, q.x1, q.z1, top + 0.7, 0.55);
        B.box('dhConcrete', q.x0, top, q.z0, q.x1, top + 0.7, q.z1, { name: 'skylight' });
      }
    }
  }
  for (const f of facesOf(all.x0, all.z0, all.x1, all.z1)) {
    dressFace(B, ground, f, lo - 0.5, top - 0.2, { ...styleOf(false), kind: 'lattice', w: 1.5, h: 1.2 }, { near: true, front: false, room: 0 });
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
  if (leg.stalls) return 5;
  if (leg.bamboo) return 3.4;
  if (leg.wisteria) return 2.6;
  return 2.2;
}

/* A leg with a dress of its own: no poles down it and no bunting over it. */
const dressed = (leg) => Boolean(leg.alley || leg.arcade || leg.hall || leg.stalls || leg.bamboo || leg.wisteria || leg.name === 'Cherry avenue');

export function buildTown(B, course, ground, R, K) {
  const legNamed = (name) => course.legs.find((l) => l.name === name);

  freshFacades();

  /* THE SET PIECES, which take their ground first. */
  shrine(B, R, K, ground, course);
  const STREETS = { 'Lantern street gap': lanternStreet, 'Rooftop gap': backLane };
  for (const t of ground.trenches) {
    (t.water ? canal : (STREETS[t.name] || tramStreet))(B, R, K, ground, course, t);
  }
  for (const leg of course.legs) {
    if (leg.f && leg.f.kind === 'roof') {
      if (leg.f.crib) {
        scaffold(B, R, K, ground, course, leg);
        continue;
      }
      /* its roof runs on to the drop, or to the lip of a gap across to the
       * next one's */
      const gap = course.legs[leg.index + 1];
      const over = gap.f && gap.f.kind === 'gap';
      const lip = over ? gap.s0 + gap.f.at + gap.f.ramp : gap.s0;
      roofBlock(B, R, K, ground, course, leg, leg.s0 + leg.f.ramp + 0.5, lip - 0.05, leg.name === 'Warehouse roof' ? 'warehouse' : 'bath');
      if (over) {
        roofBlock(B, R, K, ground, course, gap, lip + gap.f.gap + 0.05, gap.s1 - 0.05, 'flats');
      }
    } else if (leg.alley) {
      strung(B, R, course, leg);
    } else if (leg.hall) {
      hall(B, R, K, ground, course, leg);
    } else if (leg.arcade) {
      viaduct(B, R, K, ground, course, leg);
    } else if (leg.wisteria) {
      pergola(B, R, K, ground, course, leg);
    } else if (leg.bamboo) {
      bamboo(B, R, K, ground, course, leg);
    } else if (leg.stalls) {
      festival(B, R, K, ground, course, leg);
    }
  }
  market(B, R, K, ground, course, legNamed('Fish market finish'));
  cherries(B, R, K, ground, course, legNamed('Cherry avenue'));
  netYard(B, R, K, ground, course, legNamed('Net loft hairpin'));
  tower(B, R, K, ground, course, legNamed('Clock tower stairs'), false);
  tower(B, R, K, ground, course, legNamed('Lighthouse stairs'), true);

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
    if (!leg.axis || dressed(leg) || (leg.f && ['roof', 'finish', 'stairs', 'gap'].includes(leg.f.kind)) || leg.name === 'Temple lane') {
      continue;
    }
    const side = leg.index % 2 === 0 ? 1 : -1;
    poles(B, R, K, ground, course, leg, side);
    const s = (leg.s0 + leg.s1) / 2 + 2;
    const p = pointAt(course, s, {});
    const d = (leg.half + 1.0) * -side;
    const x = p.x + p.hz * d;
    const z = p.z - p.hx * d;
    if (vend < 10 && K.clear(x, z) > 0.55 && K.claimed.free(x - 0.5, z - 0.5, x + 0.5, z + 0.5)) {
      vending(B, x, z, ground.floor(x, z), [-p.hz * -side, p.hx * -side]);
      K.claimed.take(x - 0.5, z - 0.5, x + 0.5, z + 0.5);
      vend += 1;
    }
  }

  /* THE STREET FRONTS: houses shoulder to shoulder down both sides of
   * every straight leg, their shop fronts to the line. */
  let houses = 0;
  for (const leg of course.legs) {
    if (!leg.axis || leg.hall || (leg.f && (['roof', 'finish'].includes(leg.f.kind) && !leg.f.crib))) {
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
    if (!leg.axis || dressed(leg) || (leg.f && ['roof', 'stairs', 'gap'].includes(leg.f.kind))) {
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
  const far = ground.style.plot;
  for (let gz = -far + 5; gz < far - 5; gz += step) {
    for (let gx = -far + 5; gx < far - 5; gx += step) {
      const x = gx + R.range(-1.2, 1.2);
      const z = gz + R.range(-1.2, 1.2);
      const r = Math.sqrt(x * x + z * z);
      if (r > far || R.chance(0.1)) {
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
  return { houses, streets: streets(B, course) };
}
