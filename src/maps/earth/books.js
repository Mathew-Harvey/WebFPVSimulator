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

import { sash, arch, pair, shop, door, blank } from './facade.js';
import { seeded, westEnd } from './styles.js';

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
  const old = walls.old && b.h < 48;
  const glassy = !old && type < (walls.glass ?? 0.34);
  const rep = glassy
    ? [sash(3.1, h - 0.9, 0.45, { bay: 3.6, dress: false, panes: 3 })]
    : old
      ? [arch(1.2, h - 2, 1, { bay: 3.2 })]
    : type < 0.7
      ? [sash(1.5, h - 1.5, 0.8, { bay: 2.9, dress: false, panes: 1 })]
      : [sash(4.6, h * 0.36, h * 0.1, { bay: 5.2, dress: false, panes: 4 })];
  if (!glassy && !old && type >= 0.7) {
    rep[0].holes.push({ ...rep[0].holes[0], y: h * 0.57 });
  }
  return {
    dome: walls.old ? pick(walls.old, r(42)) : null,
    wall: glassy ? pick(['ewSlate', 'ewGrey', 'ewBlue', 'ewDark'], r(33)) : wall, trim: glassy ? 'ewGrey' : pick(['ewIvory', 'ewWhite', 'ewGrey'], r(34)), frame: glassy ? 'ewGrey' : 'ewDark', roof: 'flat',
    floors: stack(k, { h, rep: [shop({ bay: 5, h: h - 1.4 })], course: 0.5 }, (i) => ({ h, rep, course: glassy ? 0.18 : 0.34, pil: !glassy && i > 0 && r(35) < 0.4 ? { w: 0.4 } : null })),
    cornice: false, parapet: { h: 1.2 }, plain: false,
    sign: walls.signs && r(36) < 0.8 ? { m: pick(SIGNS, r(37)), rim: 'ewDark', n: 3, more: [pick(SIGNS, r(38)), pick(SIGNS, r(39))] } : null,
    boards: walls.signs && r(40) < 0.6 ? pick(SIGNS, r(41)) : null,
  };
}

const BOOKS = {
  /* Tiled houses and pencil thin blocks, signs up the corner. */
  japan(b, area, r) {
    const n = storeys(b, 3.2, area < 130 ? 2 : 2 + Math.floor(r(1) * 3));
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
  britain(b, area, r) {
    const n = storeys(b, 3.1, area < 160 ? 2 : 2 + Math.floor(r(1) * 2.2));
    const wall = pick(['ewRed', 'ewBrown', 'ewClay', 'ewPlum', 'ewStone', 'ewIvory', 'ewOrange', 'ewWhite'], r(2));
    const win = sash(1.05, 1.75, 0.7, { bay: 2.7, tw: 0.13 });
    return {
      wall, trim: pick(['ewIvory', 'ewWhite', 'ewStone'], r(3)), frame: 'ewWhite', roof: 'hip', pitch: 0.85, eaves: 0.3, cover: pick(['ewSlate', 'ewSlate', 'ewTile', 'ewBrown'], r(4)),
      floors: stack(n, area > 160 && r(5) < 0.7 ? { h: 3.6, rep: [shop({ bay: 4, h: 2.4, y: 0.4, frame: pick(['ewGreen', 'ewDark', 'ewSignRed', 'ewSignBlue', 'ewPlum'], r(6)) }), door(1.1, 2.4, { bay: 2 })], course: 0.4 } : { h: 3, rep: [door(1, 2.2, { bay: 2.2, door: pick(['ewSignRed', 'ewSignBlue', 'ewGreen', 'ewDark', 'ewYellow'], r(7)) }), sash(1.5, 1.7, 0.6, { bay: 3, panes: 2, tw: 0.13 })], course: 0.12 }, () => ({ h: 2.9, rep: [win], course: 0 })),
      cornice: { h: 0.25, out: 0.25, dentils: false }, parapet: null,
    };
  },
  /* Walk ups in brick and stone, and board houses with a porch. */
  america(b, area, r) {
    const n = storeys(b, 3.4, area < 220 ? 1 + Math.round(r(1)) : area > 1200 ? 1 : 2);
    if (n <= 2 && area < 260) {
      const wall = pick(['ewWhite', 'ewBlue', 'ewIvory', 'ewGrey', 'ewMint', 'ewCream', 'ewRed', 'ewOlive', 'ewBuff'], r(2));
      return {
        wall, trim: 'ewWhite', frame: 'ewWhite', roof: 'hip', pitch: 0.75, eaves: 0.45, cover: pick(['ewSlate', 'ewBrown', 'ewDark', 'ewGreenRoof'], r(3)),
        floors: stack(n, { h: 3, rep: [sash(1.2, 1.6, 0.7, { bay: 2.8, tw: 0.13 }), door(1.1, 2.2, { bay: 2.2, door: pick(['ewSignRed', 'ewGreen', 'ewTimber', 'ewSignBlue'], r(4)) })], course: 0.14 }, () => ({ h: 2.8, rep: [sash(1.1, 1.5, 0.7, { bay: 3, tw: 0.13 })], course: 0 })),
        cornice: false, parapet: null, porch: r(5) < 0.7 ? { floors: 1, deck: 2.7, d: 2, post: 'ewWhite', iron: 'ewWhite', roof: 'ewSlate' } : null,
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
    const n = storeys(b, 3.4, 1);
    if (n > 1 || area > 700) {
      return b.h && n > 1 ? westEnd(b, area) : {
        ...westEnd({ ...b, f: 1 }, area), cover: pick(['ewIronRoof', 'ewRedRoof', 'ewGreenRoof'], r(1)), eaves: 0.3,
      };
    }
    const wall = pick(['ewRed', 'ewCream', 'ewWhite', 'ewBuff', 'ewClay', 'ewStone', 'ewOlive', 'ewMint', 'ewIvory'], r(2));
    return {
      wall, trim: 'ewWhite', frame: 'ewWhite', roof: 'hip', pitch: 0.55, eaves: 0.5, cover: pick(['ewIronRoof', 'ewRedRoof', 'ewGreenRoof', 'ewTile', 'ewIronRoof'], r(3)),
      floors: [{ h: 3, rep: [sash(1.5, 1.5, 0.8, { bay: 3.4, panes: 2, tw: 0.12 }), door(1, 2.2, { bay: 2.2 })], course: 0 }],
      cornice: false, parapet: null, porch: r(4) < 0.75 ? { floors: 1, deck: 2.55, d: 2.4, post: 'ewWhite', iron: 'ewWhite', roof: 'ewIronRoof' } : null,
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
  /* The warm wet belt: loud paint, tin roofs, deep shade. */
  tropic(b, area, r) {
    const n = storeys(b, 3.2, 1 + Math.floor(r(1) * 2.6));
    const wall = pick(['ewPink', 'ewYellow', 'ewMint', 'ewBlue', 'ewOrange', 'ewWhite', 'ewCream', 'ewGrey', 'ewClay'], r(2));
    const tin = n < 3 && r(3) < 0.65;
    return {
      wall, trim: 'ewWhite', frame: pick(['ewDark', 'ewTimber', 'ewWhite', 'ewGreen'], r(4)), roof: tin ? 'hip' : 'flat', pitch: 0.5, eaves: 0.6, cover: pick(['ewIronRoof', 'ewRedRoof', 'ewTile', 'ewGreenRoof'], r(5)),
      floors: stack(n, { h: 3.3, rep: r(6) < 0.6 ? [shop({ bay: 4, h: 2.5, y: 0.1, glass: 'ewShade' })] : [door(1.2, 2.4, { bay: 2.6 }), sash(1.4, 1.4, 0.9, { bay: 3, dress: false, panes: 2 })], course: 0.2 }, () => ({ h: 3.1, rep: [sash(1.5, 1.6, 0.6, { bay: 3.2, dress: false, panes: 2 })], course: 0.1, balcony: r(7) < 0.45 ? { d: 1.1, m: 'ewWhite' } : null })),
      cornice: false, parapet: tin ? null : { h: 0.9, face: wall }, awning: r(8) < 0.7 ? { d: 2, y: 2.8, h: 0.2, rise: 0.4, face: 'ewIronRoof', roof: pick(['ewIronRoof', 'ewRedRoof', 'ewSignBlue'], r(9)) } : null,
      sign: r(10) < 0.3 ? { m: pick(SIGNS, r(11)), rim: 'ewDark', n: 1, more: [] } : null,
    };
  },
};

const WALLS = { japan: Object.assign(['ewWhite', 'ewGrey', 'ewIvory', 'ewStone', 'ewClay', 'ewBlue', 'ewBuff'], { glass: 0.2, signs: true }), america: ['ewStone', 'ewBuff', 'ewBrown', 'ewIvory', 'ewRed', 'ewGrey'], europe: Object.assign(['ewIvory', 'ewWhite', 'ewStone'], { old: ['ewSlate', 'ewIvory', 'ewWhite'], glass: 0.3 }), britain: Object.assign(['ewStone', 'ewBuff', 'ewIvory'], { old: ['ewSlate', 'ewStone'], glass: 0.4 }), desert: ['ewStone', 'ewBuff', 'ewSandWall', 'ewGrey'] };

/* Which book, from a latitude and longitude. */
export function regionOf([lat, lon]) {
  const box = (a, b, c, d) => lat >= a && lat <= b && lon >= c && lon <= d;
  if (box(30, 46, 129, 146) || box(24, 30, 123, 131)) return 'japan';
  if (box(49.8, 61, -11, 1.8)) return 'britain';
  if (box(36, 72, -11, 45) && !(lat < 37.2 && lon > -2 && lon < 12) && !(lat < 42 && lon > 36)) return 'europe';
  if (box(45, 75, 45, 180)) return 'europe';
  if (box(24.5, 75, -170, -50)) return 'america';
  if (box(-48, -10, 112, 180)) return 'south';
  if (box(12, 45, -18, 75) && !box(5, 30, 68, 75)) return 'desert';
  if (box(33, 45, 75, 105) || box(-32, -15, 13, 26) || box(-30, -14, -76, -66)) return 'desert';
  return 'tropic';
}

/* The recipe for one building of a live place. */
export function bookFor(place) {
  const region = regionOf(place.at);
  return (b, area) => {
    const r = (k) => seeded(b.id, k);
    const tall = b.h > (region === 'japan' ? 34 : 26);
    const R = tall ? tower(b, r, WALLS[region] || ['ewStone', 'ewGrey', 'ewIvory', 'ewBuff']) : BOOKS[region](b, area, r, place.at);
    const paint = paintOf(b.tint);
    if (paint) {
      R.wall = paint;
    }
    /* as tall as it is said to be */
    const sum = R.floors.reduce((t, f) => t + f.h, 0);
    if (b.h > 2 && !tall) {
      const k = Math.max(0.72, Math.min(1.5, b.h / sum));
      R.floors = R.floors.map((f) => ({ ...f, h: f.h * k }));
    }
    return R;
  };
}
