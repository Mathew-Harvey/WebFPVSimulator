/*
 * books.js: how a front looks where nobody has written one, by the part of
 * the world it stands in.
 *
 * One art book a region (what walls are made of, how tall a storey is, what
 * a window, a roof and a shop are like), and one for tall buildings that all
 * of them share. The map gives the footprint and often the height; the book
 * gives the rest, dealt by a seed from the building's own id. A colour
 * somebody has mapped is used where there is one.
 *
 * The regions are drawn with a thick pencil on purpose: a wrong border is a
 * street that looks like the next country's, and a finer one is an edit
 * here. Styles are never a claim about a building.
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

import { steep } from './above.js';
import { sash, arch, shop, door, blank } from './facade.js';
import { seeded, westEnd } from './styles.js';
import { climateOf, isles } from './climate.js';
import { dress } from './uses.js';
import { lieOf, roundOf } from './plan.js';

const pick = (list, r) => list[Math.floor(r * list.length) % list.length];

/* A mapped colour, by name or by hex, as the nearest paint there is. */
const PAINTS = {
  ewWhite: 0xf4f1e8, ewIvory: 0xeee2c4, ewCream: 0xe9d5a0, ewYellow: 0xecc873, ewBuff: 0xd9c095, ewPink: 0xe9ac9c, ewStone: 0xd8c8a6, ewGrey: 0xb9bcc0, ewBlue: 0x9fb6c6,
  ewMint: 0xb9d8a8, ewOlive: 0xb0aa88, ewRed: 0xb2402f, ewOrange: 0xcf6440, ewPlum: 0x7c3644, ewBrown: 0x9a6248, ewClay: 0xc4684a, ewSlate: 0x5d6680, ewDark: 0x2c2a36,
};
const WORDS = {
  white: 'ewWhite', beige: 'ewStone', cream: 'ewCream', yellow: 'ewYellow', pink: 'ewPink', gray: 'ewGrey', grey: 'ewGrey', lightgray: 'ewGrey', lightgrey: 'ewGrey', silver: 'ewGrey',
  blue: 'ewBlue', lightblue: 'ewBlue', green: 'ewMint', red: 'ewRed', orange: 'ewOrange', brown: 'ewBrown', maroon: 'ewPlum', tan: 'ewBuff', black: 'ewSlate', darkgray: 'ewSlate', darkgrey: 'ewSlate',
};
function paintOf(tint) {
  const t = String(tint || '').toLowerCase().replace(/[ _]/g, '');
  if (WORDS[t]) {
    return WORDS[t];
  }
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
  if (!m) {
    return '';
  }
  const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1];
  const v = parseInt(h, 16);
  let best = '';
  let least = Infinity;
  for (const [k, p] of Object.entries(PAINTS)) {
    const d = [16, 8, 0].reduce((s, q) => s + (((v >> q) & 255) - ((p >> q) & 255)) ** 2, 0);
    if (d < least) {
      [least, best] = [d, k];
    }
  }
  return best;
}

/* How many storeys, if the height does not say. */
const storeys = (b, tall, guess) => (b.h ? Math.max(1, Math.round(b.h / tall)) : guess);
const stack = (n, ground, upper) => Array.from({ length: n }, (_, i) => (i ? upper(i) : ground));

const SIGNS = ['ewSignRed', 'ewSignBlue', 'ewYellow', 'ewWhite', 'ewSignGreen', 'ewOrange', 'ewPink'];

/* TALL ONES. Two storeys or more to a panel, so forty of them cost what
 * fourteen do: glass between fins, bands of windows, or a stone grid. */
function tower(b, r, walls) {
  const k = Math.max(4, Math.min(14, Math.round(b.h / 7)));
  const h = b.h / k;
  const type = r(31);
  const wall = pick(walls, r(32));
  /* an old town's tall ones are towers and spires, not offices */
  const old = walls.old && b.h < Math.max(48, 0.3 * Math.max(b.box[2] - b.box[0], b.box[3] - b.box[1]));
  const glassy = !old && type < (walls.glass ?? 0.34);
  const rep = glassy
    ? [sash(3.1, h - 0.9, 0.45, { bay: 3.6, dress: false, panes: 3 })]
    : old
      ? [arch(1.2, h - 2, 1, { bay: 3.2 })]
    : type < 0.7
      ? [sash(1.5, h - 1.5, 0.8, { bay: 2.9, dress: false, panes: 1 })]
      : [sash(4.6, h - 1.4, 0.8, { bay: 5.2, dress: false, panes: 4 })];
  return {
    dome: old && b.p.length > 7 && b.h > 1.8 * roundOf(b).rad ? pick(walls.old, r(42)) : null,
    wall: glassy ? pick(walls.glasses ?? ['ewSlate', 'ewGrey', 'ewBlue', 'ewIvory'], r(33)) : wall, trim: glassy ? 'ewGrey' : pick(['ewIvory', 'ewWhite', 'ewGrey'], r(34)), frame: glassy ? 'ewGrey' : 'ewDark', roof: 'flat',
    floors: stack(k, { h, rep: [shop({ bay: 5, h: h - 1.4 })], course: 0.5 }, (i) => ({ h, rep, decks: old ? null : { n: Math.max(1, Math.round(h / 3.5)), t: glassy ? 0.5 : type < 0.7 ? 1.2 : 1.5 }, course: glassy ? 0.18 : 0.34, pil: !glassy && i > 0 && r(35) < 0.4 ? { w: 0.4 } : null })),
    cornice: false, parapet: { h: 1.2 }, plain: false,
    sign: walls.signs && r(36) < 0.8 ? { m: pick(SIGNS, r(37)), rim: 'ewDark', n: 3, more: [pick(SIGNS, r(38)), pick(SIGNS, r(39))] } : null,
    boards: walls.signs && r(40) < 0.6 ? pick(SIGNS, r(41)) : null,
  };
}

/* A bell tower: walls nearly blank, a slit to each stage, open arches where
 * the bells hang and a spire on the lot, all within the height it is said to
 * be. Offices are never as thin as this in an old country. */
const slim = (b, area, old) => area < (old ? 260 : 70) && b.h > 3.2 * Math.sqrt(area);
function belfry(b, r, walls, area) {
  const side = Math.sqrt(area);
  const round = b.p.length > 8;
  const covers = walls.old ?? ['ewSlate', 'ewIvory', 'ewGreenRoof'];
  const spire = round || b.under ? 0 : Math.min(b.h * 0.24, side * (0.7 + r(43) * 1.3));
  const k = Math.max(4, Math.min(9, Math.round((b.h - spire) / 9)));
  const h = (b.h - spire) / k;
  const wall = pick(['ewRed', 'ewStone', 'ewClay', 'ewBuff', 'ewIvory'], r(32));
  const slit = [arch(0.7, Math.min(2.4, h * 0.4), h * 0.35, { bay: Math.max(4, side), dress: false })];
  const bells = [arch(side * 0.2, h * 0.68, h * 0.12, { bay: side * 0.32 })];
  return {
    wall, trim: 'ewIvory', frame: 'ewDark', dome: round ? pick(covers, r(42)) : null,
    ...(spire ? { roof: 'hip', pitch: spire / (side / 2), eaves: 0.2, gabled: false } : { roof: 'flat' }), cover: pick(covers, r(42)), belfry: true,
    floors: stack(k, { h, rep: [door(1.6, 3, { bay: Math.max(4, side) })], course: 0.3 }, (i) => ({ h, rep: i === k - 1 ? bells : slit, course: i > k - 3 ? 0.4 : 0 })),
    cornice: false, parapet: spire ? null : { h: 1 }, plain: false,
  };
}

/* The last part of a thin tower: a spire as high as it is said to be, or a
 * slab with one on it, since the map often leaves the slope out. */
function spireOf(R, b, area, east) {
  const half = Math.sqrt(area) / 2;
  const whole = b.h > half * 1.6;
  /* a minaret is a shaft with a pencil's point */
  const h = !whole ? b.h : east ? Math.max(0.5, b.h - half * 4) : 0.5;
  return { ...R, roof: 'hip', gabled: false, pitch: whole ? (b.h - h) / half : 2.6, eaves: 0.15, parapet: null, dome: null, belfry: true, floors: [{ h, rep: [], course: h > 3 ? 0.6 : 0 }] };
}

/* A dome as high as it is said to be, on as much drum as that leaves. */
/* Those everybody knows are gold: Jerusalem, the Invalides, St Isaac's. */
const GOLD = [[31.778, 35.2354], [48.855, 2.3125], [59.9341, 30.3062]];
function domeOf(R, b, area, r, gold) {
  const rad = Math.sqrt(area / Math.PI);
  /* one that stands on the ground has its dome in its height, drawn up to a
   * point as the great ones are */
  const rise = b.low ? Math.min(b.h - 0.4, rad * 1.05) : Math.min(b.h * 0.5, rad * 1.6);
  const h = b.h - rise;
  return { ...R, roof: 'flat', parapet: null, dome: gold ? 'ewYellow' : b.top || pick(['ewSlate', 'ewGreenRoof', 'ewIronRoof', 'ewIvory'], r(42)), rise, floors: [{ h, rep: h > 2.6 ? [arch(1.1, h * 0.55, h * 0.2, { bay: 3 })] : [], course: 0.3 }] };
}

/* A great church, all of it: tall windows between buttresses, steep roofs,
 * and towers that end in a spire. `key` is the same for every part. */
function minster(b, area, r, walls) {
  const q = (k) => seeded(b.minster, k);
  const wall = pick(['ewStone', 'ewBuff', 'ewIvory', 'ewStone'], q(1));
  const cover = pick(['ewSlate', 'ewSlate', 'ewGreenRoof', 'ewIronRoof'], q(2));
  if (b.h > 2.1 * Math.sqrt(area)) {
    /* a broad one ends flat, as the pair at Notre-Dame and at York do */
    const flat = b.h < 6 * Math.sqrt(area);
    return { ...belfry(flat ? { ...b, under: true } : b, r, walls, area), wall, cover, dome: null };
  }
  const steep = !b.under && b.p.length < 11 && area < 1800 && !b.holes.length;
  const lie = steep ? lieOf(b.p, area) : null;
  const rise = lie ? Math.min(6.5, lie.b * 1.1, b.h * 0.4) : 0;
  const k = Math.max(1, Math.round((b.h - rise) / 13));
  const h = (b.h - rise) / k;
  const rep = h > 4 ? [arch(Math.min(1.7, h * 0.3), h * 0.64, h * 0.16, { bay: 4.8 })] : [];
  return {
    wall, cover, trim: 'ewIvory', frame: 'ewDark', dome: null, cornice: false, plain: false,
    ...(lie ? { roof: 'hip', gabled: true, pitch: rise / lie.b, eaves: 0.3, parapet: null } : { roof: 'flat', deck: cover, parapet: { h: 1 } }),
    floors: stack(k, { h, rep, course: 0.4, pil: h > 4 ? { w: 0.6 } : null }, () => ({ h, rep, course: 0.3, pil: { w: 0.6 } })),
  };
}

/* A house nine metres high is two floors and a loft, and not three with a
 * shop below: nine in ten that size in Portland and Kyoto have a ridge. The
 * three floors with a flat top are the old cities' of the American east. */
const lofty = (b, area, n, most = 9.5) => (area < 260 && b.h > 0 && b.h < most ? Math.min(2, n) : n);

/* A porch as most houses have it: a beam on posts, and for half of them over
 * one end of the front and no further. */
const newer = (r, share) => (r(17) < share ? { bare: true, part: r(18) < 0.55 ? 0.35 + 0.25 * r(19) : 1, left: r(20) < 0.5 } : {});

const BOOKS = {
  /* Tiled houses and pencil thin blocks, signs up the corner. */
  japan(b, area, r) {
    const n = lofty(b, area, storeys(b, 3.2, area < 130 ? 2 : 2 + Math.floor(r(1) * 3)));
    if (n <= 2 && area < 260) {
      const wall = pick(['ewIvory', 'ewWhite', 'ewStone', 'ewGrey', 'ewBuff', 'ewBrown', 'ewOlive', 'ewTimber'], r(2));
      return {
        wall, trim: 'ewIvory', frame: 'ewDark', pitch: 0.55, eaves: 0.6, roof: 'hip', cover: pick(['ewSlate', 'ewSlate', 'ewBlueTile', 'ewDark', 'ewTile'], r(3)),
        floors: stack(n, { h: 2.9, wall: r(4) < 0.35 ? 'ewTimber' : null, rep: [door(1.7, 2.1, { bay: 2.8, dress: false }), sash(1.8, 1.7, 0.5, { bay: 3, dress: false, panes: 2 })], course: 0.12 }, () => ({ h: 2.8, rep: [sash(1.7, 1.2, 0.9, { bay: 3.2, dress: false, panes: 2 })], course: 0 })),
        cornice: false, parapet: null, awning: r(5) < 0.5 ? { d: 0.9, y: 2.5, h: 0.2, rise: 0.35, face: 'ewDark', roof: 'ewSlate' } : null,
      };
    }
    const wall = pick(['ewWhite', 'ewGrey', 'ewIvory', 'ewStone', 'ewBrown', 'ewSlate', 'ewBuff', 'ewClay', 'ewBlue'], r(2));
    const flats = r(6) < 0.4;
    return {
      wall, trim: pick(['ewWhite', 'ewGrey', 'ewIvory'], r(7)), frame: 'ewDark', roof: 'flat',
      floors: stack(n, { h: 3.5, rep: [shop({ bay: 4, h: 2.4, y: 0.2 })], course: 0.3 }, () => (flats
        ? { h: 3.1, rep: [sash(2.2, 2, 0.15, { bay: 3.4, dress: false, panes: 2 })], course: 0, balcony: { d: 1.1, m: r(8) < 0.5 ? 'ewWhite' : wall } }
        : { h: 3.2, rep: [sash(2.7, 1.6, 0.8, { bay: 3.3, dress: false, panes: 3 })], course: 0.16 })),
      cornice: false, parapet: { h: 1 }, awning: r(9) < 0.6 ? { d: 1.2, y: 2.9, h: 0.55, face: pick(SIGNS, r(10)) } : null,
      sign: r(11) < 0.75 ? { m: pick(SIGNS, r(12)), rim: 'ewDark', n: 1 + Math.floor(r(13) * 3), more: [pick(SIGNS, r(14)), pick(SIGNS, r(15))] } : null,
    };
  },
  /* Render and stone in tight blocks, shutters, steep roofs. */
  europe(b, area, r, at) {
    if (alpine(at) && area < 420 && b.h < 15) {
      const k = storeys(b, 2.9, 2 + Math.round(r(1)));
      const over = pick(['ewTimber', 'ewBrown', 'ewTimber', 'ewIvory', 'ewWhite'], r(2));
      const pane = sash(1.1, 1.4, 0.7, { bay: 2.7, tw: 0.13, shut: r(4) < 0.6 ? pick(['ewGreen', 'ewTimber', 'ewSignRed'], r(3)) : null });
      return {
        wall: over, trim: 'ewIvory', frame: 'ewWhite', roof: 'hip', pitch: 0.5, eaves: 1, cover: pick(['ewBrown', 'ewSlate', 'ewDark', 'ewTile'], r(7)),
        floors: stack(k, { h: 3, wall: pick(['ewWhite', 'ewIvory', 'ewStone'], r(6)), rep: [door(1.2, 2.3, { bay: 2.4, door: 'ewTimber' }), pane], course: 0.16 }, (i) => ({ h: 2.8, rep: [pane], course: 0, balcony: i === 1 && r(8) < 0.7 ? { d: 0.9, m: 'ewTimber', thin: true } : null })),
        cornice: false, parapet: null,
      };
    }
    const south = at[0] < 45.5;
    const north = at[0] > 52.8 || at[1] > 14;
    const n = storeys(b, 3.3, area < 120 ? 2 : 3 + Math.floor(r(1) * 2.4));
    const wall = pick(south ? ['ewYellow', 'ewCream', 'ewOrange', 'ewPink', 'ewClay', 'ewIvory', 'ewBuff', 'ewStone'] : north ? ['ewIvory', 'ewRed', 'ewYellow', 'ewMint', 'ewBlue', 'ewCream', 'ewOrange', 'ewGrey'] : ['ewIvory', 'ewStone', 'ewCream', 'ewStone', 'ewWhite', 'ewBuff'], r(2));
    const shut = south || r(3) < 0.45 ? pick(['ewGreen', 'ewBlue', 'ewWhite', 'ewTimber', 'ewGrey'], r(4)) : null;
    const win = sash(1.05, 1.9, 0.7, { bay: shut ? 2.9 : 2.5, hood: !shut && r(5) < 0.4 ? 'flat' : null, shut });
    return {
      wall, trim: pick(['ewIvory', 'ewWhite', 'ewStone'], r(6)), frame: 'ewWhite', roof: 'hip', pitch: south ? 0.5 : 0.95, eaves: 0.35, cover: south ? 'ewTile' : pick(north ? ['ewTile', 'ewRedRoof', 'ewSlate'] : ['ewSlate', 'ewSlate', 'ewIronRoof'], r(7)),
      floors: stack(n, area < 120 || r(8) < 0.3 ? { h: 3.4, wall: 'ewStone', rep: [door(1.3, 2.5, { bay: 2.6, arch: r(9) < 0.4 }), win], course: 0.24 } : { h: 3.9, wall: 'ewStone', rep: [shop({ bay: 3.8, h: 2.7, y: 0.3, frame: pick(['ewDark', 'ewGreen', 'ewPlum', 'ewSignBlue', 'ewTimber'], r(10)) }), door(1.4, 2.9, { bay: 2.4 })], course: 0.34 }, (i) => ({ h: 3.3, rep: [win], course: i === n - 1 ? 0.2 : 0.14, balcony: !south && i === 2 && n > 4 ? { d: 0.6, m: 'ewIron', thin: true } : null })),
      cornice: { h: 0.4, out: 0.4 }, parapet: null, awning: r(11) < 0.35 ? { d: 1.5, y: 2.9, h: 0.35, rise: 0.4, face: 'ewWhite', stripes: [pick(['ewRed', 'ewGreen', 'ewSignBlue'], r(12)), 'ewWhite'] } : null,
    };
  },
  /* Brick terraces and chimneys' country. */
  britain(b, area, r, at) {
    const n = storeys(b, 3.1, area < 160 ? 2 : 2 + Math.floor(r(1) * 2.2));
    const wall = pick(quarried(at) ?? ['ewRed', 'ewBrown', 'ewClay', 'ewPlum', 'ewStone', 'ewIvory', 'ewOrange', 'ewWhite'], r(2));
    const win = sash(1.05, 1.75, 0.7, { bay: 2.7, tw: 0.13 });
    return {
      wall, trim: pick(['ewIvory', 'ewWhite', 'ewStone'], r(3)), frame: 'ewWhite', roof: 'hip', pitch: 0.85, eaves: 0.3, cover: pick(['ewSlate', 'ewSlate', 'ewTile', 'ewBrown'], r(4)),
      floors: stack(n, area > 160 && r(5) < 0.7 ? { h: 3.6, rep: [shop({ bay: 4, h: 2.4, y: 0.4, frame: pick(['ewGreen', 'ewDark', 'ewSignRed', 'ewSignBlue', 'ewPlum'], r(6)) }), door(1.1, 2.4, { bay: 2 })], course: 0.4 } : { h: 3, rep: [door(1, 2.2, { bay: 2.2, door: pick(['ewSignRed', 'ewSignBlue', 'ewGreen', 'ewDark', 'ewYellow'], r(7)) }), sash(1.5, 1.7, 0.6, { bay: 3, panes: 2, tw: 0.13 })], course: 0.12 }, () => ({ h: 2.9, rep: [win], course: 0 })),
      cornice: { h: 0.25, out: 0.25, dentils: false }, parapet: null,
    };
  },
  /* Walk ups in brick and stone, and board houses with a porch. */
  america(b, area, r, at) {
    /* the south west builds low and wide */
    const low = b.home && at[0] < 37.5 && at[1] < -100;
    const n = lofty(b, area, storeys(b, 3.4, low ? 1 + Math.round(r(1) * 0.7) : area < 220 ? 1 + Math.round(r(1)) : area > 1200 ? 1 : 2), b.home && at[1] < -90 ? 11.5 : 9.5);
    if (n <= 2 && area < 260) {
      const wall = pick(['ewWhite', 'ewBlue', 'ewIvory', 'ewGrey', 'ewMint', 'ewCream', 'ewRed', 'ewOlive', 'ewBuff'], r(2));
      return {
        wall, trim: 'ewWhite', frame: 'ewWhite', roof: 'hip', pitch: 0.75, eaves: 0.45, cover: pick(['ewSlate', 'ewBrown', 'ewDark', 'ewGreenRoof'], r(3)),
        floors: stack(n, { h: 3, rep: [sash(1.2, 1.6, 0.7, { bay: 2.8, tw: 0.13 }), door(1.1, 2.2, { bay: 2.2, door: pick(['ewSignRed', 'ewGreen', 'ewTimber', 'ewSignBlue'], r(4)) })], course: 0.14 }, () => ({ h: 2.8, rep: [sash(1.1, 1.5, 0.7, { bay: 3, tw: 0.13 })], course: 0 })),
        cornice: false, parapet: null, porch: r(5) < 0.7 ? { floors: 1, deck: 2.7, d: 2, post: 'ewWhite', iron: 'ewWhite', roof: 'ewSlate', ...newer(r, 0.85) } : null,
      };
    }
    const wall = pick(['ewRed', 'ewBrown', 'ewStone', 'ewClay', 'ewPlum', 'ewBuff', 'ewIvory', 'ewGrey'], r(2));
    const win = r(6) < 0.7 ? sash(1.15, 1.9, 0.75, { bay: 2.6, hood: r(7) < 0.5 ? 'flat' : null, tw: 0.13 }) : arch(1.1, 2.1, 0.7, { bay: 2.7 });
    return {
      wall, trim: pick(['ewStone', 'ewIvory', 'ewBrown', 'ewWhite'], r(8)), frame: pick(['ewDark', 'ewWhite', 'ewGreen'], r(9)), roof: 'flat',
      floors: stack(n, { h: 4.1, wall: r(10) < 0.4 ? 'ewStone' : null, rep: [shop({ bay: 4.4, h: 2.9, y: 0.35, frame: 'ewDark' }), door(1.4, 2.8, { bay: 2.2 })], course: 0.4 }, () => ({ h: 3.3, rep: [win], course: 0.1 })),
      cornice: { h: 0.7, out: 0.7 }, parapet: { h: 0.8, face: wall }, awning: r(11) < 0.6 ? { d: 1.6, y: 3.1, h: 0.4, rise: 0.4, face: pick(['ewGreen', 'ewSignRed', 'ewDark', 'ewSignBlue'], r(12)), roof: pick(['ewGreenRoof', 'ewRedRoof', 'ewSlate'], r(12)) } : null,
    };
  },
  /* Australia and New Zealand: the West End's shops, and iron roofed houses. */
  south(b, area, r) {
    const n = storeys(b, 3.4, b.home && r(5) < 0.2 ? 2 : 1);
    if (!(b.home && n < 3) && (n > 1 || area > 700)) {
      return b.h && n > 1 ? westEnd(b, area) : {
        ...westEnd({ ...b, f: 1 }, area), cover: pick(['ewIronRoof', 'ewRedRoof', 'ewGreenRoof'], r(1)), eaves: 0.3,
      };
    }
    const wall = pick(['ewRed', 'ewCream', 'ewWhite', 'ewBuff', 'ewClay', 'ewStone', 'ewOlive', 'ewMint', 'ewIvory'], r(2));
    return {
      wall, trim: 'ewWhite', frame: 'ewWhite', roof: 'hip', pitch: 0.55, eaves: 0.5, cover: pick(['ewIronRoof', 'ewRedRoof', 'ewGreenRoof', 'ewTile', 'ewIronRoof'], r(3)),
      floors: stack(n, { h: 3, rep: [sash(1.5, 1.5, 0.8, { bay: 3.4, panes: 2, tw: 0.12 }), door(1, 2.2, { bay: 2.2 })], course: 0 }, () => ({ h: 2.8, rep: [sash(1.5, 1.3, 0.8, { bay: 3.6, panes: 2, tw: 0.12 })], course: 0.14 })),
      cornice: false, parapet: null, porch: r(4) < 0.75 ? { floors: 1, deck: 2.55, d: 2.4, post: 'ewWhite', iron: 'ewWhite', roof: 'ewIronRoof', ...newer(r, 0.75) } : null,
    };
  },
  /* Mud brick and plaster: small windows, flat roofs to land on. */
  desert(b, area, r) {
    const n = storeys(b, 3.2, 1 + Math.round(r(1) * 1.4));
    const wall = pick(['ewMud', 'ewSandWall', 'ewStone', 'ewBuff', 'ewMud', 'ewIvory', 'ewSandWall', 'ewBlush'], r(2));
    const win = r(3) < 0.5 ? arch(0.8, 1.3, 1.1, { bay: 3.4, tw: 0.12 }) : sash(0.8, 1.1, 1.2, { bay: 3.6, tw: 0.12, shut: r(4) < 0.4 ? pick(['ewBlue', 'ewGreen', 'ewTimber'], r(5)) : null });
    return {
      wall, trim: pick([wall, 'ewWhite', 'ewStone'], r(6)), frame: pick(['ewTimber', 'ewBlue', 'ewGreen', 'ewDark'], r(7)), roof: 'flat', deck: 'ewSandWall',
      floors: stack(n, { h: 3.3, rep: [door(1.3, 2.4, { bay: 3.4, arch: r(8) < 0.6, door: pick(['ewTimber', 'ewSignBlue', 'ewGreen'], r(9)) }), win, blank(1.6)], course: 0 }, () => ({ h: 3.1, rep: [win, blank(1)], course: 0.1 })),
      cornice: false, parapet: { h: 0.8, face: wall }, awning: r(10) < 0.25 ? { d: 1.8, y: 2.7, h: 0.15, face: 'ewTimber', posts: 'ewTimber' } : null,
    };
  },
  /* The north: painted boards and steep dark roofs, and squares of colour
   * on every upper floor. */
  nordic(b, area, r) {
    const n = storeys(b, 3.1, area < 170 ? 1 + Math.round(r(1)) : 2 + Math.floor(r(1) * 2));
    const wall = pick(['ewRed', 'ewWhite', 'ewYellow', 'ewRed', 'ewIvory', 'ewBlue', 'ewOlive', 'ewSlate', 'ewMint'], r(2));
    const win = sash(1.15, 1.45, 0.8, { bay: 2.9, panes: 2, tw: 0.16 });
    return {
      wall, trim: 'ewWhite', frame: 'ewWhite', roof: 'hip', gabled: true, pitch: 1.05, eaves: 0.45, cover: pick(['ewSlate', 'ewDark', 'ewRedRoof', 'ewIronRoof', 'ewTile'], r(3)),
      floors: stack(n, area > 260 && r(4) < 0.6 ? { h: 3.6, wall: 'ewStone', rep: [shop({ bay: 4, h: 2.4, y: 0.4, frame: 'ewWhite' }), door(1.2, 2.4, { bay: 2.2 })], course: 0.2 } : { h: 3, rep: [win, door(1, 2.1, { bay: 2.4, door: pick(['ewGreen', 'ewSignBlue', 'ewTimber', 'ewSignRed'], r(5)) }), win], course: 0.14 }, () => ({ h: 2.9, rep: [win], course: 0.1 })),
      cornice: false, parapet: null, porch: area < 170 && r(6) < 0.4 ? { floors: 1, deck: 2.6, d: 1.8, post: 'ewWhite', iron: 'ewWhite', roof: 'ewSlate' } : null,
    };
  },
  /* China and Korea, and the old streets of both: grey brick under tile,
   * and rows of flats over shops. */
  china(b, area, r) {
    const n = storeys(b, 3.1, area < 180 ? 1 + Math.round(r(1)) : 4 + Math.floor(r(1) * 3));
    if (n <= 2) {
      return {
        wall: pick(['ewGrey', 'ewWhite', 'ewGrey', 'ewStone', 'ewPlum'], r(2)), trim: 'ewIvory', frame: pick(['ewSignRed', 'ewTimber', 'ewDark'], r(3)), roof: 'hip', gabled: r(4) < 0.7, pitch: 0.62, eaves: 0.8, cover: pick(['ewSlate', 'ewSlate', 'ewDark', 'ewBlueTile'], r(5)),
        floors: stack(n, { h: 3.2, rep: [door(1.9, 2.4, { bay: 3.4, door: pick(['ewSignRed', 'ewTimber'], r(6)) }), sash(1.7, 1.6, 0.8, { bay: 2.8, dress: false, panes: 3 })], course: 0.12 }, () => ({ h: 2.9, rep: [sash(1.6, 1.4, 0.8, { bay: 2.8, dress: false, panes: 3 })], course: 0 })),
        cornice: false, parapet: null,
      };
    }
    const wall = pick(['ewIvory', 'ewBlush', 'ewWhite', 'ewBuff', 'ewGrey', 'ewCream', 'ewClay'], r(2));
    return {
      wall, trim: pick(['ewWhite', 'ewIvory', 'ewGrey'], r(7)), frame: 'ewDark', roof: 'flat',
      floors: stack(n, { h: 3.8, rep: [shop({ bay: 4, h: 2.7, y: 0.15 })], course: 0.3 }, () => ({ h: 3, rep: [sash(1.8, 1.6, 0.7, { bay: 3.1, dress: false, panes: 2 })], course: 0.08, balcony: r(8) < 0.45 ? { d: 1, m: r(9) < 0.5 ? 'ewWhite' : wall } : null })),
      cornice: false, parapet: { h: 1 }, awning: r(10) < 0.6 ? { d: 1.3, y: 3.1, h: 0.5, face: pick(SIGNS, r(11)) } : null,
      sign: r(12) < 0.6 ? { m: pick(['ewSignRed', 'ewSignRed', 'ewYellow', 'ewSignBlue', 'ewWhite'], r(13)), rim: 'ewDark', n: 1 + Math.floor(r(14) * 2), more: [pick(SIGNS, r(15)), pick(SIGNS, r(16))] } : null,
    };
  },
  /* The subcontinent: painted concrete with a deep balcony and a flat roof
   * to live on. */
  india(b, area, r) {
    const n = storeys(b, 3.2, 1 + Math.floor(r(1) * 3.2));
    const wall = pick(['ewYellow', 'ewBlush', 'ewWhite', 'ewMint', 'ewBlue', 'ewPink', 'ewCream', 'ewOrange', 'ewGrey', 'ewClay'], r(2));
    return {
      wall, trim: pick(['ewWhite', 'ewCream', 'ewClay'], r(3)), frame: pick(['ewTimber', 'ewDark', 'ewGreen', 'ewSignBlue'], r(4)), roof: 'flat', deck: 'ewStone',
      floors: stack(n, { h: 3.4, rep: !b.home && r(5) < 0.55 ? [shop({ bay: 3.4, h: 2.5, y: 0.1, glass: 'ewShade' })] : [door(1.2, 2.3, { bay: 2.8 }), sash(1.3, 1.4, 0.9, { bay: 2.9, panes: 2 })], course: 0.24 }, () => ({ h: 3.1, rep: [sash(1.3, 1.5, 0.7, { bay: 3, panes: 2 }), door(1, 2.2, { bay: 2.4 })], course: 0.16, balcony: r(6) < 0.6 ? { d: 1.2, m: pick(['ewWhite', wall], r(7)) } : null })),
      cornice: false, parapet: { h: 1.1, face: wall }, awning: r(8) < 0.5 ? { d: 1.8, y: 2.8, h: 0.2, rise: 0.3, face: 'ewIronRoof', roof: pick(['ewSignBlue', 'ewIronRoof', 'ewRedRoof'], r(9)) } : null,
      sign: r(10) < 0.35 ? { m: pick(SIGNS, r(11)), rim: 'ewDark', n: 1, more: [] } : null,
    };
  },
  /* Mexico to Patagonia: one long painted wall with tall doors on the
   * street, tile over it. */
  latin(b, area, r) {
    const n = storeys(b, 3.4, area < 260 ? 1 + Math.round(r(1) * 0.8) : 1 + Math.floor(r(1) * 2.6));
    const wall = pick(['ewYellow', 'ewWhite', 'ewOrange', 'ewPink', 'ewBlue', 'ewCream', 'ewClay', 'ewMint', 'ewIvory', 'ewRed'], r(2));
    const tile = r(3) < 0.55;
    const tall = sash(1.1, 2.1, 0.4, { bay: 2.8, hood: r(4) < 0.4 ? 'flat' : null, shut: r(5) < 0.35 ? pick(['ewGreen', 'ewTimber', 'ewWhite'], r(6)) : null });
    return {
      wall, trim: 'ewWhite', frame: pick(['ewTimber', 'ewGreen', 'ewWhite', 'ewDark'], r(7)), roof: tile ? 'hip' : 'flat', pitch: 0.42, eaves: 0.5, cover: pick(['ewTile', 'ewTile', 'ewClay'], r(8)), deck: 'ewStone',
      floors: stack(n, { h: 3.7, rep: !b.home && r(9) < 0.4 ? [shop({ bay: 4, h: 2.7, y: 0.1 }), door(1.3, 2.7, { bay: 2.6 })] : [door(1.3, 2.7, { bay: 2.8, arch: r(10) < 0.4 }), tall], course: 0.3 }, () => ({ h: 3.4, rep: [tall], course: 0.2, balcony: r(11) < 0.5 ? { d: 0.8, m: 'ewIron', thin: true } : null })),
      cornice: { h: 0.3, out: 0.25 }, parapet: tile ? null : { h: 0.8, face: wall },
    };
  },
  /* Africa south of the sand: low, wide, iron roofed, with a deep porch. */
  africa(b, area, r) {
    const n = storeys(b, 3.2, area < 240 ? 1 : 1 + Math.floor(r(1) * 2));
    const wall = pick(['ewMud', 'ewCream', 'ewClay', 'ewWhite', 'ewSandWall', 'ewYellow', 'ewBlue', 'ewOrange', 'ewMint', 'ewIvory'], r(2));
    const flat = n > 1 && r(3) < 0.6;
    return {
      wall, trim: pick(['ewWhite', wall, 'ewBrown'], r(4)), frame: pick(['ewDark', 'ewTimber', 'ewSignBlue', 'ewGreen'], r(5)), roof: flat ? 'flat' : 'hip', pitch: 0.36, eaves: 0.7, cover: pick(['ewIronRoof', 'ewIronRoof', 'ewRedRoof', 'ewClay', 'ewGreenRoof'], r(6)),
      floors: stack(n, { h: 3.2, rep: !b.home && r(7) < 0.4 ? [shop({ bay: 3.8, h: 2.4, y: 0.1, glass: 'ewShade', frame: pick(SIGNS, r(8)) })] : [door(1.1, 2.2, { bay: 2.8 }), sash(1.2, 1.2, 1, { bay: 3, panes: 2 })], course: 0.12 }, () => ({ h: 3.1, rep: [sash(1.3, 1.4, 0.8, { bay: 3.2, panes: 2 })], course: 0.12, balcony: r(9) < 0.5 ? { d: 1.2, m: 'ewWhite' } : null })),
      cornice: false, parapet: flat ? { h: 0.9, face: wall } : null, awning: r(10) < 0.5 ? { d: 2.2, y: 2.7, h: 0.16, rise: 0.4, face: 'ewIronRoof', roof: pick(['ewIronRoof', 'ewRedRoof', 'ewSignBlue'], r(11)), posts: 'ewTimber' } : null,
    };
  },
  /* The warm wet belt: loud paint, tin roofs, deep shade. */
  tropic(b, area, r) {
    const n = storeys(b, 3.2, 1 + Math.floor(r(1) * 2.6));
    const wall = pick(['ewPink', 'ewYellow', 'ewMint', 'ewBlue', 'ewOrange', 'ewWhite', 'ewCream', 'ewGrey', 'ewClay'], r(2));
    const tin = n < 3 && r(3) < 0.65;
    return {
      wall, trim: 'ewWhite', frame: pick(['ewDark', 'ewTimber', 'ewWhite', 'ewGreen'], r(4)), roof: tin ? 'hip' : 'flat', pitch: 0.5, eaves: 0.6, cover: pick(['ewIronRoof', 'ewRedRoof', 'ewTile', 'ewGreenRoof'], r(5)),
      floors: stack(n, { h: 3.3, rep: !b.home && r(6) < 0.6 ? [shop({ bay: 4, h: 2.5, y: 0.1, glass: 'ewShade' })] : [door(1.2, 2.4, { bay: 2.6 }), sash(1.4, 1.4, 0.9, { bay: 3, dress: false, panes: 2 })], course: 0.2 }, () => ({ h: 3.1, rep: [sash(1.5, 1.6, 0.6, { bay: 3.2, dress: false, panes: 2 })], course: 0.1, balcony: r(7) < 0.45 ? { d: 1.1, m: 'ewWhite' } : null })),
      cornice: false, parapet: tin ? null : { h: 0.9, face: wall }, awning: r(8) < 0.7 ? { d: 2, y: 2.8, h: 0.2, rise: 0.4, face: 'ewIronRoof', roof: pick(['ewIronRoof', 'ewRedRoof', 'ewSignBlue'], r(9)) } : null,
      sign: r(10) < 0.3 ? { m: pick(SIGNS, r(11)), rim: 'ewDark', n: 1, more: [] } : null,
    };
  },
};

/* WORKS: tanks in white steel, and iron halls with doors a truck fits. */
function works(b, area, r) {
  if (b.work === 'tank') {
    const tall = b.h || Math.min(18, 5 + Math.sqrt(area) * 0.35);
    const k = Math.max(1, Math.round(tall / 3));
    return { work: true, wall: pick(['ewWhite', 'ewWhite', 'ewIvory', 'ewMint'], r(2)), trim: 'ewIvory', frame: 'ewGrey', roof: 'flat', deck: 'ewIvory', floors: stack(k, { h: tall / k, rep: [blank(4)], course: 0.1 }, () => ({ h: tall / k, rep: [blank(4)], course: 0.1 })), cornice: false, parapet: null };
  }
  const tall = b.h || Math.min(16, 5 + Math.sqrt(area) * 0.1 + r(1) * 2);
  const wall = pick(['ewIronRoof', 'ewGrey', 'ewIvory', 'ewWhite', 'ewBlue', 'ewCream', 'ewMint', 'ewStone', 'ewSlate'], r(2));
  const low = Math.min(tall, 6);
  const more = Math.max(0, Math.round((tall - low) / 6));
  const slab = r(5) < 0.3 ? pick(['ewSignBlue', 'ewSignRed', 'ewSignGreen', 'ewYellow'], r(6)) : null;
  return {
    work: true, wall, trim: 'ewWhite', frame: 'ewDark', roof: area < 9000 ? 'hip' : 'flat', gabled: true, pitch: 0.2, eaves: 0.2, cover: pick(['ewIronRoof', 'ewIronRoof', 'ewGreenRoof', 'ewWhite', 'ewSlate', 'ewRedRoof'], r(3)), deck: 'ewIronRoof',
    floors: [
      { h: low, rep: [blank(3), door(4, Math.min(4.4, low - 0.8), { bay: 6, dress: false, door: pick(['ewSlate', 'ewSignBlue', 'ewGreen', 'ewGrey'], r(4)) }), blank(4), door(1, 2.1, { bay: 2, dress: false, door: 'ewDark' })], course: 0 },
      ...Array.from({ length: more }, (_, i) => ({ h: (tall - low) / more, wall: i === more - 1 ? slab : null, rep: i % 2 ? [blank(5)] : [sash(4, 1.1, 1.6, { bay: 5.4, dress: false, panes: 4 })], course: 0.12 })),
    ],
    cornice: false, parapet: area < 9000 ? null : { h: 0.9, face: wall },
    /* now and then a works has its chimney, seen for miles */
    stack: area > 500 && r(8) < 0.1 ? { h: tall + 18 + r(9) * 34, r: 1.5 + r(10), m: pick(['ewIvory', 'ewGrey', 'ewClay'], r(11)) } : null,
  };
}

const DIM = ['ewStone', 'ewBuff', 'ewIvory', 'ewGrey', 'ewClay', 'ewWhite'];
const WALLS = {
  japan: Object.assign(['ewWhite', 'ewGrey', 'ewIvory', 'ewStone', 'ewClay', 'ewBlue', 'ewBuff'], { glass: 0.2, signs: true }),
  china: Object.assign(['ewIvory', 'ewWhite', 'ewBlush', 'ewStone', 'ewGrey', 'ewBuff', 'ewCream'], { glass: 0.3, signs: true }),
  america: Object.assign(['ewStone', 'ewBuff', 'ewBrown', 'ewIvory', 'ewRed', 'ewGrey', 'ewClay', 'ewWhite'], { glass: 0.36, glasses: ['ewSlate', 'ewGrey', 'ewBlue', 'ewDark', 'ewIvory', 'ewMint', 'ewBrown'] }),
  europe: Object.assign(['ewIvory', 'ewWhite', 'ewStone'], { old: ['ewSlate', 'ewIvory', 'ewWhite'], glass: 0.3 }),
  nordic: Object.assign(['ewIvory', 'ewWhite', 'ewRed', 'ewGrey'], { old: ['ewSlate', 'ewGreenRoof'], glass: 0.4 }),
  britain: Object.assign(['ewStone', 'ewBuff', 'ewIvory'], { old: ['ewSlate', 'ewStone'], glass: 0.4 }),
  desert: Object.assign(['ewStone', 'ewBuff', 'ewSandWall', 'ewGrey', 'ewIvory', 'ewWhite'], { glass: 0.4, glasses: ['ewBlue', 'ewGrey', 'ewIvory', 'ewMint', 'ewSlate', 'ewSandWall'] }),
  india: Object.assign(['ewCream', 'ewWhite', 'ewBlush', 'ewYellow', 'ewGrey', 'ewClay'], { glass: 0.16 }),
  /* Medellin, La Paz and Sao Paulo are flats of brick and painted concrete,
   * and glass is for a bank */
  latin: Object.assign(['ewRed', 'ewClay', 'ewRed', 'ewBuff', 'ewWhite', 'ewStone', 'ewCream', 'ewBrown'], { glass: 0.12 }),
  africa: Object.assign(['ewCream', 'ewWhite', 'ewBuff', 'ewGrey', 'ewClay', 'ewYellow'], { glass: 0.18 }),
  tropic: Object.assign(['ewWhite', 'ewCream', 'ewIvory', 'ewGrey', 'ewBlush', 'ewMint'], { glass: 0.22 }),
};

/* What Britain and Ireland dig out of their own hills, before the brick: a
 * box of latitude and longitude to a wall, the first that fits. */
const QUARRIES = [
  /* honey stone, from Dorset by Bath and the Cotswolds to Rutland */
  [51.55, 52.1, -2.25, -1.45, ['ewBuff', 'ewStone', 'ewSandWall', 'ewBuff']],
  [51.33, 51.43, -2.42, -2.28, ['ewBuff', 'ewStone', 'ewBuff']],
  /* white harbours and grey granite */
  [49.8, 50.75, -6.5, -4.3, ['ewWhite', 'ewGrey', 'ewIvory', 'ewWhite', 'ewStone']],
  /* Edinburgh, Glasgow, Aberdeen and the glens */
  [55.2, 61, -8, -1.7, ['ewStone', 'ewGrey', 'ewBuff', 'ewStone', 'ewGrey', 'ewWhite', 'ewClay']],
  /* the Lakes and the Dales */
  [53.95, 54.8, -3.6, -1.75, ['ewGrey', 'ewStone', 'ewGrey', 'ewWhite']],
  /* slate towns of Wales, and the west of Ireland */
  [51.6, 53.5, -5.4, -3.2, ['ewGrey', 'ewWhite', 'ewStone', 'ewGrey', 'ewIvory']],
  [51.3, 55.4, -11, -7.2, ['ewWhite', 'ewIvory', 'ewYellow', 'ewBlue', 'ewWhite', 'ewGrey', 'ewBlush']],
];
function quarried([lat, lon]) {
  return QUARRIES.find(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d)?.[4];
}

/* Towns the world knows by the colour of their walls: a latitude, a longitude,
 * how far it goes in degrees each way, and the walls. `flat` where nothing is
 * under tiles, `lid` for what is on top. The first that fits. */
const BRIGHTS = ['ewSky', 'ewPink', 'ewYellow', 'ewMint', 'ewOrange', 'ewSignRed', 'ewWhite'];
const WARMS = ['ewOrange', 'ewPink', 'ewYellow', 'ewClay', 'ewBlush'];
const PLANKS = ['ewSignRed', 'ewSky', 'ewYellow', 'ewMint', 'ewOrange', 'ewWhite'];
const FAMED = [
  /* Jaipur, Jodhpur, Jaisalmer */
  [26.924, 75.825, 0.016, 0.022, ['ewPink', 'ewClay', 'ewPink', 'ewPink']], [26.296, 73.02, 0.014, 0.016, ['ewSky', 'ewSky', 'ewSky', 'ewWhite', 'ewBlue']], [26.914, 70.913, 0.02, 0.02, ['ewSandWall', 'ewBuff']],
  /* Chefchaouen, Marrakech, Juzcar */
  [35.169, -5.264, 0.01, 0.01, ['ewSky', 'ewSky', 'ewWhite', 'ewBlue']], [31.63, -7.995, 0.07, 0.08, ['ewPink', 'ewClay', 'ewPink', 'ewBlush']], [36.625, -5.17, 0.006, 0.006, ['ewSky']],
  /* Jerusalem, Malta, Sanaa, Lamu and Zanzibar */
  [31.78, 35.215, 0.08, 0.08, ['ewStone', 'ewBuff', 'ewStone', 'ewIvory']], [35.93, 14.4, 0.17, 0.25, ['ewBuff', 'ewSandWall', 'ewStone']], [15.355, 44.21, 0.02, 0.02, ['ewBrown', 'ewClay']], [-2.27, 40.9, 0.01, 0.01, ['ewWhite', 'ewIvory']], [-6.163, 39.19, 0.006, 0.006, ['ewWhite', 'ewIvory', 'ewCream', 'ewYellow']],
  /* Burano, the Cinque Terre and Portofino, Bologna, Siena, Toulouse, Ostuni */
  [45.4853, 12.4168, 0.004, 0.006, BRIGHTS], [44.125, 9.69, 0.045, 0.08, WARMS], [44.303, 9.21, 0.01, 0.01, WARMS], [44.494, 11.343, 0.016, 0.022, ['ewOrange', 'ewClay', 'ewYellow', 'ewRed']], [43.318, 11.331, 0.01, 0.01, ['ewClay', 'ewRed', 'ewBuff']], [43.604, 1.443, 0.02, 0.025, ['ewClay', 'ewRed', 'ewPink']], [40.75, 17.45, 0.15, 0.35, ['ewWhite', 'ewWhite', 'ewIvory']],
  /* the white towns of Andalusia and the south of Portugal */
  [36.55, -4.4, 0.45, 1.9, ['ewWhite', 'ewWhite', 'ewWhite', 'ewIvory']], [37.95, -8, 0.95, 0.95, ['ewWhite', 'ewWhite', 'ewWhite', 'ewYellow']],
  /* Nyhavn, and the painted boards of the far north */
  [55.68, 12.591, 0.0012, 0.003, ['ewYellow', 'ewOrange', 'ewSky', 'ewRed', 'ewWhite']], [78.22, 15.64, 0.03, 0.12, PLANKS], [64.18, -51.72, 0.04, 0.06, PLANKS], [47.565, -52.71, 0.012, 0.015, PLANKS], [44.377, -64.31, 0.008, 0.01, PLANKS],
  /* the Bo Kaap, and the old towns of the Caribbean */
  [-33.9205, 18.4145, 0.0025, 0.003, BRIGHTS], [12.105, -68.935, 0.008, 0.012, BRIGHTS], [18.466, -66.115, 0.005, 0.01, BRIGHTS], [10.425, -75.549, 0.007, 0.007, WARMS], [32.3, -64.78, 0.12, 0.15, ['ewPink', 'ewYellow', 'ewWhite', 'ewMint', 'ewBlush'], { lid: 'ewWhite' }],
  /* Izamal, Guanajuato, Salvador, Valparaiso, La Boca */
  [20.932, -89.018, 0.012, 0.012, ['ewYellow']], [21.017, -101.255, 0.014, 0.018, BRIGHTS], [-12.972, -38.509, 0.005, 0.005, BRIGHTS], [-33.045, -71.625, 0.014, 0.022, BRIGHTS], [-34.6385, -58.3625, 0.003, 0.003, BRIGHTS],
  /* the French Quarter: iron lace on two floors, over the pavement */
  [29.9585, -90.0645, 0.007, 0.008, ['ewYellow', 'ewPink', 'ewClay', 'ewMint', 'ewCream', 'ewBlush', 'ewBlue', 'ewRed'], { lace: true }],
  /* Miami Beach; Santa Fe and Taos in mud brick */
  [25.782, -80.132, 0.014, 0.006, ['ewWhite', 'ewMint', 'ewPink', 'ewYellow', 'ewBlush', 'ewWhite']], [35.68, -105.95, 0.06, 0.08, ['ewSandWall', 'ewMud', 'ewMud', 'ewBuff'], { flat: true }], [36.407, -105.573, 0.03, 0.03, ['ewSandWall', 'ewMud'], { flat: true }],
];
function famed([lat, lon]) {
  return FAMED.find(([a, b, up, side]) => Math.abs(lat - a) < up && Math.abs(lon - b) < side);
}

/* What houses are clad in, where one book has half a continent to cover: a
 * box of latitude and longitude, the walls, and what is on top where that is
 * known. Brick in Texas and round Toronto, render in Florida and California,
 * brick under tile in Perth and Melbourne, boards under iron in Brisbane and
 * Auckland. The first that fits; painted boards everywhere else over there. */
const BRICKS = ['ewRed', 'ewBrown', 'ewClay', 'ewRed', 'ewBuff', 'ewStone'];
const RENDER = ['ewCream', 'ewIvory', 'ewBuff', 'ewWhite', 'ewBlush', 'ewSandWall'];
const BOARDS = ['ewWhite', 'ewCream', 'ewIvory', 'ewWhite', 'ewMint', 'ewGrey', 'ewBlue'];
const CLAD = {
  america: [
    [24, 30.6, -83.2, -79.5, RENDER], [32.4, 38.9, -123.5, -114, RENDER, ['ewTile', 'ewBrown', 'ewTile', 'ewDark']],
    [25.7, 37, -101.5, -93.8, BRICKS],
    /* Chicago, St Louis, Detroit, Philadelphia, Baltimore */
    [41.6, 42.1, -87.95, -87.5, BRICKS], [38.5, 38.8, -90.4, -90.17, BRICKS], [42.25, 42.5, -83.35, -82.9, BRICKS], [39.85, 40.1, -75.28, -75.03, BRICKS], [39.2, 39.4, -76.75, -76.5, BRICKS],
    /* Toronto and Montreal */
    [43.2, 44.5, -81, -78.9, BRICKS], [45.35, 45.72, -74, -73.4, BRICKS],
    /* half and half from the Carolinas to the Mississippi */
    [31, 37.5, -91, -77.5, ['ewRed', 'ewClay', 'ewWhite', 'ewBrown', 'ewIvory', 'ewRed', 'ewGrey', 'ewCream']],
  ],
  south: [
    [-36, -20, 112, 129, ['ewRed', 'ewClay', 'ewCream', 'ewBuff', 'ewIvory', 'ewBrown', 'ewRed'], ['ewTile', 'ewRedRoof', 'ewIronRoof', 'ewTile', 'ewBrown', 'ewIronRoof']],
    [-29, -10, 129, 154.5, BOARDS, ['ewIronRoof', 'ewIronRoof', 'ewRedRoof', 'ewGreenRoof', 'ewTile']],
    [-39.3, -29, 129, 154.5, ['ewRed', 'ewBrown', 'ewClay', 'ewCream', 'ewBuff', 'ewStone'], ['ewTile', 'ewRedRoof', 'ewBrown', 'ewTile', 'ewDark', 'ewIronRoof']],
    [-48, -33, 160, 180, BOARDS, ['ewIronRoof', 'ewRedRoof', 'ewGreenRoof', 'ewDark', 'ewIronRoof']],
  ],
};
function cladOf([lat, lon], region) {
  return CLAD[region]?.find(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d);
}

/* The high valleys of the Alps, between the plains on either side: a house
 * there is timber over a white ground floor, under a wide low roof. */
function alpine([lat, lon]) {
  return (lat > 45.7 && lat < 47.75 && lon > 6.4 && lon < 14.2) && !(lat > 47.15 && lon < 8.7) && !(lat < 46 && lon > 8.2);
}

/* Whose way of building, from a latitude and longitude: a country or a run
 * of them to a box, the first that fits. */
const WAYS = [
  ['japan', 30, 46, 129.4, 146], ['japan', 24, 30, 123, 131],
  ['nordic', 59, 72, -56, -11], ['nordic', 55, 72, 4.5, 31.6], ['nordic', 60.5, 72, 31, 45], ['nordic', 72, 84, -75, 40],
  ['britain', 49.8, 61, -11, 1.8],
  ['europe', 35.97, 37.2, -9.2, -1.5], ['europe', 36.5, 37.2, 12.2, 15.5], ['europe', 34.5, 35.75, 32.2, 34.6],
  ['desert', 27, 37.2, -14, 45], ['desert', 12, 37.2, 34.5, 61], ['desert', 36.4, 42, 26.5, 45], ['desert', 12, 27, -18, 34.5],
  ['europe', 34.5, 72, -11, 45], ['europe', 42, 75, 45, 87], ['europe', 50, 75, 87, 180], ['europe', 42, 50, 130, 146],
  ['desert', 24, 45, 45, 68], ['desert', 34, 47, 60, 97],
  ['india', 5, 36, 68, 92], ['china', 18, 50, 92, 129.4], ['china', 21.7, 26, 119, 123],
  ['america', 24.5, 32.3, -98, -78], ['america', 32.3, 75, -170, -50], ['america', 18, 23, -161, -154],
  ['latin', -56, 32.4, -118, -34],
  ['south', -48, -10, 112, 180],
  ['africa', -36, 16, -18, 52],
];
export function regionOf([lat, lon]) {
  const hit = WAYS.find(([, a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d);
  return hit ? hit[0] : 'tropic';
}

/* What a house set back from its street is taken to be the size of, so that
 * a big one is a big house and not a row of shops. */
const SMALL = { europe: 115, britain: 150, nordic: 165, china: 170, latin: 200 };

/* The roof that is really there, as far as anybody can say: a note on the map,
 * or its colour from above (./above.js) and what is noted of its neighbours
 * (`near`, ./world.js), against what is usual in the country. Tiles are on a
 * slope wherever they are, and a big white roof is a flat one. */
function roofed(R, b, area, tall, region) {
  const tiled = ['ewTile', 'ewRedRoof'].includes(b.top);
  const read = b.seen && !R.work && b.use !== 'church' && ['europe', 'nordic', 'britain'].includes(region);
  const usual = R.roof === 'flat' ? (tiled && area < 420 ? 1.5 : -1) : b.top === 'ewWhite' && area > 500 && !R.work ? -1 : 1;
  const near = R.work || b.use === 'church' ? 0 : b.near || 0;
  const flat = b.shape ? b.shape === 'flat' : (read ? steep(b.seen, area) : usual) + 3 * near < 0;
  if (b.top) {
    R.cover = b.top;
    R.deck = { ewTile: 'ewClay', ewRedRoof: 'ewClay', ewIronRoof: 'ewGrey' }[b.top] ?? b.top;
  }
  if (tall || R.asis || R.dome || b.low) {
    return;
  }
  if (flat !== (R.roof === 'flat')) {
    Object.assign(R, flat ? { roof: 'flat', parapet: R.parapet || { h: 0.4 } } : { roof: 'hip', pitch: 0.5, eaves: 0.5, parapet: null });
  }
  /* four in five end in a gable, over the roofs noted in thirty cities of
   * Europe, America and Japan. Elsewhere nobody has written them down. */
  const often = ['europe', 'nordic', 'britain', 'america', 'japan'].includes(region) ? 0.78 : 0.45;
  R.gabled = b.shape && !flat ? b.shape === 'gabled' : Math.abs(b.gables || 0) > 0.3 ? b.gables > 0 : R.gabled ?? seeded(b.id, 43) < often;
}

/* How high a house is that nobody has measured, in metres, where a city is
 * known for it, or 0. The Nile's are brick and concrete, five floors on every
 * lane, and old Sana'a's are towers of mud. */
export function reach(b, [lat, lon]) {
  const nile = lat > 23.9 && lat < 31.7 && lon > 29.6 && lon < 33;
  const sanaa = Math.abs(lat - 15.355) < 0.012 && Math.abs(lon - 44.213) < 0.012;
  /* a city on an island of its own, five floors to every house */
  const male = Math.abs(lat - 4.1755) < 0.007 && Math.abs(lon - 73.509) < 0.011;
  return (nile || sanaa || male) && b.area > 45 ? (3 + Math.round(seeded(b.id, 1) * 3.4)) * 3.2 : 0;
}

/*
 * And where the survey says how high the street stands (./rises.js): `mean`,
 * in metres. Held against 57,000 buildings of known height in eighteen
 * cities, a small house is three fifths of its street's mean and a large one
 * a tenth more, and where the mean is over twenty one in eight is a tower
 * among the rest. Three floors and under is what a house gets anyway.
 */
export function risen(b, mean) {
  if (!(mean > 8) || b.area < 40 || b.work || b.low || ['church', 'fuel', 'school'].includes(b.use)) {
    return 0;
  }
  const size = b.area < 80 ? 0.6 : b.area < 200 ? 0.78 : b.area < 500 ? 1 : 1.1;
  const own = seeded(b.id, 71);
  const tower = mean > 20 && b.area > 220 && b.area < 1800 && own > 0.87 ? 1.55 : 1;
  /* a low town is surveyed higher than it is: York and Fremantle at twelve
   * metres stand at eight */
  const sure = mean - Math.max(0, 20 - mean) * 0.35;
  /* nobody builds a pencil */
  const h = Math.min(sure * size * (0.78 + 0.44 * seeded(b.id, 72)) * tower, 4.5 * Math.sqrt(b.area));
  const floors = Math.round(h / 3.2);
  return floors > 3 ? floors * 3.2 + 0.4 : 0;
}

/*
 * The dead cities, [lat, lon, how far round in metres]. The map has their
 * houses as it has any others, and Pompeii was a suburb with balconies and
 * Machu Picchu a street of shops. Each is its walls, open to the sky.
 */
const RUINS = [
  [-13.1635, -72.545, 450], [40.7505, 14.487, 760], [40.8059, 14.348, 170], [37.94, 27.341, 900], [41.7555, 12.2915, 750], [41.8905, 12.4862, 330],
  [29.9352, 52.891, 320], [32.28, 35.891, 600], [34.5515, 38.269, 800], [38.4824, 22.501, 260], [37.6383, 21.63, 260], [35.298, 25.1631, 130],
  [19.692, -98.844, 1100], [20.683, -88.5686, 500], [17.222, -89.6237, 600], [27.329, 68.1386, 600], [34.0725, -5.555, 500], [32.638, 14.29, 700],
  [30.329, 35.444, 800], [37.927, 29.128, 450], [-13.5095, -71.9817, 300], [20.3587, -87.4527, 300],
];
const within = (list, [lat, lon]) => list.some(([a, b, r]) => Math.hypot((lat - a) * 111200, (lon - b) * 111200 * Math.cos(a / 57.2958)) < r);
export const ruined = (at) => within(RUINS, at);

function ruin(b, r) {
  const wall = pick(['ewStone', 'ewStone', 'ewBuff', 'ewSandWall', 'ewCliff'], r(2));
  return { asis: true, work: true, ruin: true, wall, trim: wall, frame: 'ewDark', roof: 'flat', deck: pick(['ewPath', 'ewMeadow', 'ewTurf'], r(3)), floors: [{ h: 0.35, rep: [blank(4)], course: 0 }], cornice: false, parapet: { h: 1 + r(4) ** 2 * 3, face: wall, m: wall } };
}

/*
 * The tiled squares of Samarkand, Bukhara, Isfahan and the rest, [lat, lon,
 * how far round in metres]: a gate is a slab of brick as high as an office,
 * and was drawn as one, in glass. It has one great pointed door, a band of
 * tile over it, and the domes are turquoise.
 */
const TILED = [
  [39.6547, 66.9758, 170], [39.6608, 66.9795, 170], [39.6628, 66.988, 220], [39.6484, 66.9693, 110], [39.7758, 64.4145, 170], [39.7733, 64.4205, 220],
  [41.3783, 60.36, 420], [32.6575, 51.6777, 330], [32.6697, 51.6854, 170], [31.9013, 54.3686, 130], [36.288, 59.6157, 380], [34.343, 62.1964, 170],
  [43.2979, 68.2712, 150], [36.7087, 67.1109, 170], [38.0737, 46.2932, 90], [29.6096, 52.5433, 110],
];
export const tiled = (at) => within(TILED, at);

function iwan(b, r, area) {
  const wall = pick(['ewBuff', 'ewSandWall', 'ewBuff'], r(2));
  const long = Math.max(b.box[2] - b.box[0], b.box[3] - b.box[1]);
  const base = { asis: true, proud: true, wall, trim: 'ewIvory', frame: 'ewBlueTile', roof: 'flat', cornice: false, plain: false };
  const band = { rep: [], course: 0.3 };
  if (b.p.length > 8 && b.h > 1.4 * Math.sqrt(area)) {
    /* a minaret, ringed with tile */
    const h = b.h / 6;
    return { ...base, dome: 'ewTurquoise', parapet: null, floors: Array.from({ length: 6 }, (_, k) => ({ ...band, h, wall: k % 2 ? 'ewTurquoise' : null })) };
  }
  if (b.h > 14) {
    const door = Math.min(long * 0.52, b.h * 0.5);
    return { ...base, parapet: { h: 0.8 }, floors: [
      { h: b.h * 0.82, rep: [arch(door, b.h * 0.7, 0.1, { bay: Math.max(5, long * 0.8), dress: false })], course: 0.4 }, { ...band, h: b.h * 0.12, wall: 'ewTurquoise' }, { ...band, h: b.h * 0.06, wall: 'ewBlueTile' },
    ] };
  }
  const n = Math.max(1, Math.round(b.h / 5.2));
  return { ...base, parapet: { h: 0.9 }, floors: Array.from({ length: n }, () => ({ h: b.h / n, rep: [arch(2.6, (b.h / n) * 0.74, 0.3, { bay: 4.6, dress: false })], course: 0.35 })) };
}

/* The recipe for one building of a live place. */
export function bookFor(place) {
  const isle = isles(place.at);
  const dead = ruined(place.at);
  const blue = tiled(place.at);
  const fame = famed(place.at);
  /* flat roofs and small windows, as over the water */
  const region = isle ? 'desert' : regionOf(place.at);
  const clad = cladOf(place.at, region);
  const book = (full, area) => {
    /* a part that begins above the ground is as tall as itself */
    const b = { ...full, h: full.h - (full.low || 0), top: isle ? '' : full.top };
    const r = (k) => seeded(b.id, k);
    if (dead && !b.low && !['church', 'shop', 'food', 'fuel'].includes(full.use) && area < 6000 && b.h < 14) {
      return ruin(b, r);
    }
    if (blue && (b.h > 8.5 || b.domed) && !b.spire && !['shop', 'food', 'fuel'].includes(full.use)) {
      return b.domed ? domeOf({ asis: true, wall: 'ewBuff', trim: 'ewIvory', frame: 'ewBlueTile', cornice: false }, { ...b, top: 'ewTurquoise' }, area, r) : iwan(b, r, area);
    }
    const tall = b.h > (region === 'japan' || region === 'china' ? 34 : 26);
    let R = full.work ? works(b, area, r) : tall ? (!['japan', 'china', 'america', 'south'].includes(region) && slim(b, area, WALLS[region]?.old) ? belfry(b, r, WALLS[region] || DIM, area) : tower(b, r, WALLS[region] || DIM)) : BOOKS[region](b, full.home ? Math.min(area, SMALL[region] ?? 215) : area, r, place.at);
    if (full.use && !full.work && (!tall || !['shop', 'food'].includes(full.use))) {
      R = dress(R, b, area, region, region === 'britain' ? quarried(place.at) : null);
    } else if (full.home && !tall && !full.work) {
      Object.assign(R, { sign: null, boards: null }, region === 'europe' ? { awning: null } : null);
      if (clad && b.h < 12) {
        Object.assign(R, { wall: pick(clad[4], r(2)) }, clad[5] && R.roof !== 'flat' ? { cover: pick(clad[5], r(3)) } : null);
      }
      if (region === 'america' && climateOf(place.at) === 'desert') {
        /* stucco under tile, where it hardly rains */
        Object.assign(R, { wall: pick(['ewBuff', 'ewStone', 'ewIvory', 'ewSandWall', 'ewCream', 'ewBlush'], r(2)), cover: pick(['ewTile', 'ewClay', 'ewBrown', 'ewTile'], r(3)), pitch: 0.42 });
      }
    }
    if (clad?.[4] === RENDER && !full.home && !full.use && !tall && !full.work && r(48) < 0.85) {
      /* flats and shops are rendered there as well, and hardly ever brick */
      const wall = pick(RENDER, r(2));
      Object.assign(R, { wall, parapet: R.parapet && { ...R.parapet, face: wall } });
    }
    if (isle && !tall && !full.work) {
      const white = r(2) < 0.86 ? 'ewWhite' : pick(['ewIvory', 'ewCream', 'ewBlush'], r(44));
      Object.assign(R, { wall: white, trim: 'ewWhite', frame: pick(['ewSignBlue', 'ewBlue', 'ewTimber', 'ewSignBlue'], r(7)), deck: 'ewWhite', parapet: R.parapet && { ...R.parapet, face: white } });
      if (full.use === 'church') {
        Object.assign(R, { wall: 'ewWhite', roof: 'flat', faith: { h: R.faith.h, dome: pick(['ewSignBlue', 'ewSignBlue', 'ewBlue', 'ewWhite'], r(8)), alone: true } });
      }
    }
    if (fame && !tall && !full.work && !isle && !['church', 'mosque', 'temple', 'mandir', 'store'].includes(full.use) && r(45) < 0.97) {
      const [, , , , walls, more = {}] = fame;
      /* over a stone ground floor too, where a book gives one */
      Object.assign(R, { wall: pick(walls, r(46)), floors: R.floors.map((f) => ({ ...f, wall: null })) }, more.lid ? { cover: more.lid } : null, more.flat ? { roof: 'flat', eaves: 0, parapet: { h: 0.7 } } : null, more.lace && r(47) < 0.7 ? { porch: { floors: 2, d: 1.7, post: 'ewIron', iron: 'ewIron', roof: 'ewSlate' }, awning: null, sign: null } : null);
    }
    if (b.low) {
      R.floors = R.floors.map(() => R.floors[Math.min(1, R.floors.length - 1)]).map((f) => ({ ...f, wall: null, rep: f.rep.filter((x) => !(x.holes ?? [])[0]?.door) }));
      Object.assign(R, { porch: null, awning: null, sign: null, boards: null });
    }
    const great = full.minster && WALLS[region]?.old && !full.work && !(full.home && !tall);
    if (great) {
      R = minster(b, area, r, WALLS[region]);
    }
    const stem = b.stem ? book(b.stem, b.stem.area) : null;
    const paint = paintOf(b.tint) || stem?.wall;
    if (paint) {
      R.wall = paint;
    }
    if (b.low && b.under) {
      Object.assign(R, { roof: 'flat', parapet: null, dome: null });
    }
    if (b.spire) {
      return spireOf({ ...R, cover: stem?.cover ?? 'ewSlate' }, b, area, ['desert', 'india', 'africa'].includes(region));
    }
    /* one drawn whole, as Florence's is, stands 4 times its reach high: a wide
     * hall with eight sides is no dome, nor is a round office */
    const slope = tall && WALLS[region]?.old && area > 260 && !full.under ? b.h / roundOf(b).rad : 0;
    if (b.domed || (slope > 2.8 && slope < 4.6)) {
      return domeOf(R, b, area, r, GOLD.some(([lat, lon]) => Math.abs(lat - place.at[0]) < 0.0015 && Math.abs(lon - place.at[1]) < 0.0015));
    }
    if (great) {
      return R;
    }
    roofed(R, b, area, tall, region);
    /* as tall as it is said to be */
    const sum = R.floors.reduce((t, f) => t + f.h, 0);
    if ((b.h > 2 || b.low) && !tall && !R.work && !R.asis) {
      const k = b.low ? b.h / sum : Math.max(0.72, Math.min(1.5, b.h / sum));
      if (k < 0.72) {
        R.floors.forEach((f) => { f.rep = []; });
      }
      R.floors = R.floors.map((f) => ({ ...f, h: f.h * k }));
    }
    if (R.porch?.floors === 2) {
      /* its deck is the first floor's, and its roof is over that */
      const [one, two] = R.floors;
      R.porch = two ? { ...R.porch, deck: one.h, top: one.h + two.h - 0.2 } : { ...R.porch, floors: 1, deck: one.h - 0.4 };
    }
    return R;
  };
  return book;
}
