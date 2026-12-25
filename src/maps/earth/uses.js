/*
 * uses.js: what a building is for, and how that shows.
 *
 * The map says where the shops are, the churches, the schools and the petrol
 * stations: a point each, inside the walls it belongs to. A street is known
 * by them more than by its houses. A building with a use is dressed for it
 * (dress, over its region's own book in ./books.js), and what a use puts
 * on its roof is built apart (crown): the spire a town is known by from two
 * kilometres off has to be there from two kilometres off.
 *
 * No name of any shop is read or shown.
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

import { arch, blank, door, sash, shop } from './facade.js';
import { seeded } from './styles.js';

const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

/* The map's word for a thing, as a use. What is not here is a house. */
const FOOD = ['restaurant', 'fast_food', 'cafe', 'bakery', 'ice_cream', 'bar', 'beer', 'pub'];
const SHOPS = ['shop', 'clothing_store', 'hairdresser', 'pharmacy', 'alcohol_shop', 'laundry', 'butcher', 'bank', 'bicycle', 'post', 'music'];
const FAITH = { christian: 'church', muslim: 'mosque', hindu: 'mandir', buddhist: 'temple', shinto: 'temple', taoist: 'temple' };
const NOT = ['post_box', 'parcel_locker', 'bicycle_parking', 'charging_station', 'atm', 'biergarten'];
export function useOf({ class: c, subclass: s }) {
  if (NOT.includes(s)) {
    return '';
  }
  if (c === 'place_of_worship') {
    return FAITH[s] || '';
  }
  if (s === 'supermarket' || s === 'department_store' || s === 'mall') {
    return 'store';
  }
  if (c === 'school' || c === 'college') {
    return 'school';
  }
  return c === 'fuel' ? 'fuel' : FOOD.includes(c) ? 'food' : SHOPS.includes(c) ? 'shop' : '';
}
/* When one building has several: a shop under a school is a school. */
export const RANK = ['', 'shop', 'food', 'store', 'school', 'temple', 'mandir', 'mosque', 'church'];

/* A hall's walls, to its eaves. */
const eavesOf = (b, area) => (b.h ? Math.max(5, Math.min(18, b.h * 0.6)) : Math.max(4.6, Math.min(13, 3 + Math.sqrt(area) * 0.3)));

const BRIGHT = ['ewSignRed', 'ewSignBlue', 'ewSignGreen', 'ewOrange', 'ewYellow', 'ewPlum', 'ewGreen'];

/* A region's recipe R, for a building with a use. `round` is
 * what its other walls wear: a hall is itself all the way round, where a house keeps its good face for the street. */
export function dress(R, b, area, region, stone = null) {
  const r = (k) => seeded(b.id, k + 300);
  const paint = pick(BRIGHT, r(1));
  /* a supermarket in an old high street is a shop like its neighbours */
  if (b.use === 'shop' || b.use === 'food' || (b.use === 'store' && (area < 700 || b.h > 9.5))) {
    const first = R.floors[0];
    const front = [shop({ bay: 3.8, h: 2.5, y: 0.25, frame: pick(['ewDark', 'ewWhite', paint], r(2)) }), door(1.2, 2.6, { bay: 2 })];
    const cloth = b.use === 'food' ? r(3) < 0.8 : r(3) < 0.4;
    return Object.assign(R, {
      floors: [{ ...first, h: Math.max(3.5, first.h), rep: front, course: 0.3 }, ...R.floors.slice(1)],
      porch: null,
      awning: cloth ? { d: 1.5, y: 2.95, h: 0.35, rise: 0.4, face: paint, stripes: [paint, 'ewWhite'] } : R.awning,
      sign: r(4) < 0.55 ? { m: paint, rim: 'ewDark', n: 1, more: [] } : R.sign,
    });
  }
  if (b.use === 'store') {
    /* a big one: plain walls, a band of its colour, glass at the front */
    const h = b.h ? Math.max(5, Math.min(b.h, 14)) : 6.4;
    return {
      asis: true, wall: pick(['ewIvory', 'ewWhite', 'ewBuff', 'ewGrey', 'ewStone'], r(5)), trim: 'ewWhite', frame: 'ewDark', roof: 'flat', deck: 'ewGrey',
      floors: [
        { h: h - 1.8, rep: [shop({ bay: 6, h: Math.min(3.1, h - 2.4), y: 0.1, frame: 'ewDark' }), blank(3), shop({ bay: 6, h: Math.min(3.1, h - 2.4), y: 0.1, frame: 'ewDark' })], course: 0 },
        { h: 1.8, wall: paint, rep: [blank(5)], course: 0.16 },
      ],
      cornice: false, parapet: { h: 0.6, face: paint }, round: { awning: null, floors: [{ h: h - 1.8, rep: [blank(4), shop({ bay: 5, h: 1.2, y: 1.6, frame: 'ewDark' }), blank(4)], course: 0 }, { h: 1.8, wall: paint, rep: [blank(6)], course: 0.16 }] },
      awning: { d: 2.4, y: Math.min(3.4, h - 2), h: 0.4, rise: 0.05, face: paint, roof: 'ewGrey' },
    };
  }
  if (b.use === 'school') {
    const n = b.h ? Math.max(1, Math.min(6, Math.round(b.h / 3.6))) : area > 1400 ? 2 : 1;
    const win = sash(2.5, 1.7, 0.95, { bay: 3.5, panes: 4, dress: false });
    return Object.assign(R, {
      wall: region === 'desert' ? 'ewSandWall' : pick(stone ?? ['ewRed', 'ewBuff', 'ewCream', 'ewBrown', 'ewIvory', 'ewClay'], r(6)), trim: 'ewIvory', frame: 'ewWhite',
      floors: Array.from({ length: n }, (_, i) => ({ h: 3.6, rep: i ? [win] : [win, win, door(1.9, 2.5, { bay: 3, door: paint })], course: 0.22 })),
      porch: null, awning: null, sign: null, boards: null, cornice: { h: 0.3, out: 0.3, dentils: false }, round: {},
    });
  }
  const h = eavesOf(b, area);
  const tall = Math.min(h - 2, 5.4);
  if (b.use === 'church') {
    const wood = area < 260 && ['america', 'nordic', 'south'].includes(region);
    return {
      asis: true, wall: wood ? pick(['ewWhite', 'ewWhite', 'ewIvory'], r(7)) : pick(stone || { south: ['ewStone', 'ewRed', 'ewBuff'], latin: ['ewWhite', 'ewCream', 'ewYellow'], europe: ['ewStone', 'ewIvory', 'ewBuff'], africa: ['ewWhite', 'ewCream', 'ewStone'] }[region] || ['ewStone', 'ewGrey', 'ewRed', 'ewIvory'], r(7)),
      trim: wood ? 'ewWhite' : 'ewIvory', frame: 'ewWhite', roof: 'hip', gabled: true, pitch: ['latin', 'africa', 'south'].includes(region) ? 0.85 : 1.15, eaves: 0.3,
      cover: pick(['latin', 'europe'].includes(region) ? ['ewTile', 'ewRedRoof', 'ewSlate'] : ['ewSlate', 'ewSlate', 'ewDark', 'ewGreenRoof'], r(8)),
      floors: [{ h, rep: [arch(1.3, tall, 1.3, { bay: 3.4, tw: 0.16 })], course: 0.3 }], cornice: false, parapet: null, round: {},
      faith: { h, side: Math.max(2.6, Math.min(6.4, Math.sqrt(area) * 0.24)), end: r(9) < 0.5 ? 1 : -1 },
    };
  }
  if (b.use === 'mosque') {
    return {
      asis: true, wall: pick(['ewWhite', 'ewIvory', 'ewCream', 'ewSandWall'], r(7)), trim: 'ewWhite', frame: 'ewGreen', roof: 'flat', deck: 'ewIvory',
      floors: [{ h, rep: [arch(1.3, tall, 1, { bay: 3 })], course: 0.35 }], cornice: { h: 0.4, out: 0.3, dentils: false }, parapet: { h: 0.7 }, round: {},
      faith: { h, dome: pick(['ewGreen', 'ewYellow', 'ewWhite', 'ewBlue'], r(8)), end: r(9) < 0.5 ? 1 : -1 },
    };
  }
  if (b.use === 'mandir') {
    return {
      asis: true, wall: pick(['ewCream', 'ewOrange', 'ewWhite', 'ewPink', 'ewYellow'], r(7)), trim: 'ewSignRed', frame: 'ewSignRed', roof: 'flat', deck: 'ewCream',
      floors: [{ h: Math.min(h, 6), rep: [arch(1.4, 2.8, 0.2, { bay: 3.2 })], course: 0.35 }], cornice: { h: 0.4, out: 0.4 }, parapet: { h: 0.6 }, round: {},
      faith: { h: Math.min(h, 6), steps: pick(['ewCream', 'ewOrange', 'ewClay', 'ewWhite'], r(8)) },
    };
  }
  return {
    asis: true, wall: pick(['ewWhite', 'ewTimber', 'ewSignRed', 'ewCream'], r(7)), trim: 'ewTimber', frame: 'ewTimber', roof: 'hip', gabled: r(8) < 0.4, pitch: 0.95, eaves: 1.3, cover: pick(['ewSlate', 'ewDark', 'ewGreenRoof', 'ewTile'], r(9)),
    floors: [{ h: Math.min(h, 5), rep: [door(1.8, 2.6, { bay: 2.6 }), sash(1.6, 1.6, 0.9, { bay: 2.6, dress: false, panes: 4 })], course: 0.2 }], cornice: false, parapet: null, round: {},
  };
}

/* What stands on the roof, or beside it: M a Mason (./landmarks.js), L the
 * building's own lie, { c, u, a, b }, and g the ground it stands on. */
export function crown(M, R, L, g) {
  const o = R.faith;
  if (!o || !L || L.b < 2) {
    return;
  }
  const F = (a, b) => [L.c[0] + L.u[0] * a - L.u[1] * b, L.c[1] + L.u[1] * a + L.u[0] * b];
  const top = g + o.h;
  const ring = (a, b, r, n, turn = 0) => Array.from({ length: n }, (_, i) => F(a + Math.cos(((i + turn) / n) * 6.28319) * r, b + Math.sin(((i + turn) / n) * 6.28319) * r));
  const box = (a, b, r) => [F(a - r, b - r), F(a + r, b - r), F(a + r, b + r), F(a - r, b + r)];
  if (o.side) {
    /* a tower at one end, flush with it but for a hand, with its bells and its spire */
    const s = Math.min(o.side, L.b * 1.2) / 2;
    const a = o.end * (L.a - s + 0.3);
    const up = top + o.h * 0.75 + 2.5;
    M.prism(R.wall, box(a, 0, s), g - 1.5, up, { solid: 1.5 });
    M.prism(R.trim, box(a, 0, s + 0.18), up, up + 0.35, { top: R.trim, solid: 0 });
    if (M.level < 2) {
      const lo = up - Math.min(3.4, s * 1.7);
      for (let k = 0; k < 4; k += 1) {
        const G = (x, y) => F(a + [x, -y, -x, y][k], [y, x, -y, -x][k]);
        const [p, q] = [G(s + 0.04, -s * 0.42), G(s + 0.04, s * 0.42)];
        M.quad('ewShade', [...p, lo], [...q, lo], [...q, up - 0.6], [...p, up - 0.6]);
      }
    }
    const tip = up + 0.35 + s * (['ewTile', 'ewRedRoof'].includes(R.cover) ? 1.7 : 4.2);
    M.prism(R.cover, box(a, 0, s + 0.1), up + 0.35, tip, { into: box(a, 0, 0.05), solid: 0 });
    for (let k = 0; k < 4; k += 1) {
      const t = (k + 0.5) / 4;
      const q = box(a, 0, s * (1 - t) * 0.72);
      const h0 = up + ((tip - up) * k) / 4;
      M.solid(Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), h0, Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1])), h0 + (tip - up) / 4);
    }
    if (M.level < 2) {
      const c = F(a, 0);
      M.beam('ewIron', [...c, tip - 0.2], [...c, tip + 1.7], 0.07);
      M.beam('ewIron', [...F(a, -0.5), tip + 1.1], [...F(a, 0.5), tip + 1.1], 0.07);
    }
    return;
  }
  if (o.dome) {
    const rad = Math.min(L.b * 0.62, 11);
    const n = M.level < 2 ? 12 : 8;
    const at = (k) => [rad * Math.cos((k / 4) * 1.5) ** 0.75, top + 0.6 + rad * 1.1 * Math.sin((k / 4) * 1.5)];
    M.prism(R.wall, ring(0, 0, rad * 1.04, n), top - 0.5, top + 0.6, { solid: 0 });
    for (let k = 0; k < 4; k += 1) {
      const [[r0, h0], [r1, h1]] = [at(k), at(k + 1)];
      M.prism(o.dome, ring(0, 0, r0, n), h0, h1, { into: ring(0, 0, Math.max(0.05, r1), n), solid: 0 });
      const s = ((r0 + r1) / 2) * 0.72;
      const q = box(0, 0, s);
      M.solid(Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), h0, Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1])), h1);
    }
    if (o.alone) {
      return;
    }
    const [a, b] = [o.end * (L.a - 1.6), L.b - 1.6];
    const high = top + o.h * 1.3 + 7;
    M.prism(R.wall, ring(a, b, 1.15, 8), g - 1, high, { into: ring(a, b, 0.95, 8), solid: 1 });
    M.prism(R.trim, ring(a, b, 1.75, 8), high - 3, high - 2.4, { top: R.trim, solid: 1 });
    M.prism(o.dome, ring(a, b, 1.15, 8), high, high + 2.8, { into: ring(a, b, 0.05, 8), solid: 0 });
    return;
  }
  /* a tower of steps, each drawn in from the one under it */
  const w = Math.min(L.b * 0.6, 5);
  const x = L.a - w - 0.4;
  for (let k = 0; k < 6; k += 1) {
    const h0 = top + 0.4 + k * w * 0.5;
    M.prism(k % 2 ? R.trim : o.steps, box(x, 0, w * (1 - k * 0.145)), h0, h0 + w * 0.5, { into: box(x, 0, w * (1 - k * 0.145) * 0.93), top: o.steps, solid: 1.2 });
  }
}

/* A petrol station's roof on its posts, open on every side, and the pumps
 * under it. `f` is { c, u, a, b } like a building's lie. */
export function forecourt(M, f, g) {
  const F = (a, b) => [f.c[0] + f.u[0] * a - f.u[1] * b, f.c[1] + f.u[1] * a + f.u[0] * b];
  const q = (a, b, x, y) => [F(a - x, b - y), F(a + x, b - y), F(a + x, b + y), F(a - x, b + y)];
  const paint = pick(BRIGHT, seeded(f.name, 1));
  const [lo, hi] = [g + 4.7, g + 5.6];
  M.prism(paint, q(0, 0, f.a, f.b), lo, hi, { top: 'ewWhite', solid: 1.5 });
  const under = q(0, 0, f.a, f.b);
  M.quad('ewIvory', ...[...under].reverse().map((p) => [...p, lo]));
  if (M.level > 1) {
    return;
  }
  const n = Math.max(2, Math.round(f.a / 4));
  for (let k = 0; k < n; k += 1) {
    const a = ((k + 0.5) / n) * 2 * f.a - f.a;
    M.prism('ewGrey', q(a, 0, 1.3, 0.6), g - 0.3, g + 0.18, { top: 'ewGrey', solid: 0 });
    M.prism('ewWhite', q(a, 0, 0.2, 0.2), g, lo, { solid: 0.4 });
    for (const s of [-1, 1]) {
      M.prism('ewWhite', q(a + s * 0.8, 0, 0.32, 0.26), g + 0.18, g + 1.5, { solid: 0.5 });
      M.prism(paint, q(a + s * 0.8, 0, 0.34, 0.28), g + 1.5, g + 1.95, { top: paint, solid: 0.5 });
    }
  }
}
