/*
 * styles.js: a front for a building nobody has photographed.
 *
 * The map data gives the true footprint anywhere, a height or a storey
 * count for some, and a use for a few. What a front looks like has to come
 * from the place: this is its art book, a handful of house types with their
 * own colours, bays and tops, dealt by a seed from the building's own id so
 * the same street is the same street every time it is flown. A region is
 * one book; a second region is a second book, not a change to this one.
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

import { sash, arch, pair, shop, door, blank } from './facade.js';

/* A stable number in [0, 1) from a string and a salt. */
export function seeded(id, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i += 1) {
    h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

export function storeysOf(b, area) {
  if (b.f) {
    return Math.max(1, Math.min(60, Math.round(b.f)));
  }
  if (b.h) {
    return Math.max(1, Math.round(b.h / 3.8));
  }
  return area < 90 ? 1 : 1 + Math.round(seeded(b.id, 5) * 1.3);
}

/*
 * THE WEST END: gold rush Fremantle, 1890 to 1910. Render and limestone,
 * painted; brick banded with cream; shops under an awning, warehouses with
 * loading doors; everything to the street line with a parapet on top.
 */
const PAINT = [
  ['ewCream', 'ewWhite'], ['ewWhite', 'ewIvory'], ['ewIvory', 'ewWhite'], ['ewStone', 'ewIvory'], ['ewYellow', 'ewWhite'],
  ['ewBuff', 'ewIvory'], ['ewRed', 'ewIvory'], ['ewOrange', 'ewCream'], ['ewBlue', 'ewWhite'], ['ewGrey', 'ewWhite'], ['ewBrown', 'ewIvory'], ['ewBlush', 'ewWhite'],
];
const TOPS = [{ h: 1 }, { h: 1.3 }, { kind: 'balustrade', h: 1 }, { h: 0.7 }];

export function westEnd(b, area) {
  const n = storeysOf(b, area);
  const r = (k) => seeded(b.id, k);
  const [wall, trim] = pick(PAINT, r(1));
  const frame = pick(['ewWhite', 'ewDark', 'ewTimber', 'ewGreen'], r(2));
  if (n >= 5) {
    /* a later block: bands of glass between plain spandrels */
    return {
      wall: pick(['ewIvory', 'ewGrey', 'ewClay'], r(3)), trim: 'ewWhite', frame: 'ewDark', roof: 'flat',
      floors: Array.from({ length: n }, (_, i) => ({ h: i ? 3.1 : 4, rep: i ? [sash(2.6, 1.7, 0.9, { bay: 3.6, dress: false, panes: 2 })] : [shop({ bay: 4 })], course: 0.24 })),
      cornice: null, parapet: { h: 1 },
    };
  }
  const type = r(4);
  if (type < 0.36 || area > 900) {
    /* a warehouse: arched, piered, few and big openings */
    const up = r(6) < 0.5 ? arch(1.2, 2, 0.9, { bay: 3.6 }) : sash(1.2, 1.9, 0.9, { bay: 3.6 });
    return {
      wall, trim, frame, roof: 'hip',
      floors: Array.from({ length: n }, (_, i) => (i ? { h: 3.8, rep: [up], pil: { w: 0.5 } } : { h: 4.4, rep: [arch(1.5, 2.7, 0.8, { bay: 3.6 }), arch(1.5, 2.7, 0.8, { bay: 3.6 }), door(2.4, 3.2, { arch: 0.6, bay: 3.8, door: pick(['ewGreen', 'ewTimber', 'ewPlum'], r(7)) })], pil: { w: 0.5 } })),
      parapet: pick(TOPS, r(8)), gables: r(9) < 0.6 ? [{ at: 0.5, w: 5, h: 1.8, kind: pick(['tri', 'seg', 'step'], r(10)), fill: wall }] : [],
    };
  }
  const upper = pick([arch(1, 2.2, 0.8, { bay: 3 }), pair(0.9, 2.1, 0.8, { bay: 3.6 }), sash(1.1, 2.1, 0.8, { bay: 3, hood: 'flat' }), sash(1.1, 2.1, 0.8, { bay: 2.8, hood: 'tri' })], r(6));
  return {
    wall, trim, frame, roof: 'hip',
    floors: Array.from({ length: n }, (_, i) => (i ? { h: 3.8, rep: [upper], quoins: r(11) < 0.4, pil: r(11) > 0.7 ? { w: 0.38 } : null } : { h: 4.1, wall: 'ewStone', rep: [shop({ bay: 4, frame }), door(1.3, 2.8, { bay: 2.2 })] })),
    parapet: pick(TOPS, r(8)), gables: r(9) < 0.4 ? [{ at: 0.5, w: 4.4, h: 1.6, kind: pick(['tri', 'seg', 'dutch'], r(10)), fill: wall }] : [],
    awning: { d: 2.6, y: 3.4, h: 0.45, face: pick(['ewWhite', 'ewDark', 'ewGreen'], r(12)) },
  };
}

/* The side and the back of anything: its own walls, plain windows. */
export function plain(R, live = false) {
  if (R.proud) {
    return R;
  }
  if (R.work) {
    /* a tank or a hall is the same all round, less the big doors */
    return { ...R, floors: R.floors.map((f) => ({ ...f, rep: [...f.rep.filter((x) => !(x.holes ?? [])[0]?.door), blank(4)] })) };
  }
  if (live) {
    /* the same storeys, without the shop, the porch and the signs */
    const tall = R.plain === false;
    return {
      wall: R.sides ?? R.wall, trim: R.trim, frame: R.frame, cornice: false, parapet: R.parapet,
      floors: R.floors.map((f, i) => ({ h: f.h, decks: tall ? f.decks : null, wall: tall ? null : f.wall, course: tall ? f.course : 0, rep: tall ? R.floors[Math.min(1, R.floors.length - 1)].rep : [i ? sash(1, 1.4, 0.9, { bay: 4.4, tw: 0.1 }) : sash(1, 1.2, 1.1, { bay: 6, tw: 0.1 })] })),
    };
  }
  return {
    wall: R.sides ?? (R.wall === 'ewWhite' ? 'ewIvory' : R.wall), trim: R.trim, frame: R.frame, cornice: null, parapet: { h: 0.45, face: R.wall, m: R.trim },
    floors: R.floors.map((f, i) => ({ h: f.h, course: 0, rep: [i ? sash(1, 1.7, 1, { bay: 5, dress: false }) : blank(5)] })),
  };
}
