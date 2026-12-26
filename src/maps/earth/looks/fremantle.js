/*
 * fremantle.js: how the real buildings of High Street, Fremantle look, one
 * recipe each (../facade.js draws them), keyed by OpenStreetMap id.
 *
 * WRITTEN FROM PHOTOGRAPHS, NOT MADE OUT OF THEM. Each recipe is what a
 * person sees in openly licensed photographs of that building on Wikimedia
 * Commons: how many storeys and windows, what shape, which colours, what is
 * on the parapet. No picture, and no part of one, is in this repository or
 * in the game. The photographs read are named in PHOTOS so the reading can
 * be checked, and business names of today are left off on purpose.
 *
 * A recipe is for every street front of its building; `faces` changes one
 * side by its compass point in the site's own frame (N is up High Street's
 * left hand side when looking east, S the right).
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

import { sash, arch, pair, open, shop, door, blank } from '../facade.js';

export const PHOTOS = {
  r17256639: ['P&O Hotel, Fremantle, May 2026 01 and 02 (Calistemon, CC BY-SA 4.0)', 'AUS Perth, Fremantle, High Street 012, 031, 033, 034 (-wuppertaler, CC BY 4.0)'],
  w79622212: ['AUS Perth, Fremantle, High Street 009, 010, 035 and Henry Street 001 (-wuppertaler, CC BY 4.0)', 'Bar Orient, January 2026 (01) (CC BY-SA 4.0)'],
  w164418321: ['33-37 High Street frontage (2) (CC BY-SA 4.0)', 'AUS Perth, Fremantle, High Street 036 (-wuppertaler, CC BY 4.0)'],
  w173025708: ['Cleopatra Hotel, Fremantle, May 2026 01 and 02 (Calistemon, CC BY-SA 4.0)', 'AUS Perth, Fremantle, High Street 020 (-wuppertaler, CC BY 4.0)'],
  w173025697: ['Adelec Buildings, Fremantle, May 2026 (Calistemon, CC BY-SA 4.0)', 'AUS Perth, Fremantle, High Street 019 (-wuppertaler, CC BY 4.0)'],
  w1050973978: ['Marich Buildings 001 and 003 (2013) (CC BY-SA 4.0)'],
  w674860144: ['Union Stores Building, Fremantle, May 2026 (Calistemon, CC BY-SA 4.0)', 'AUS Perth, Fremantle, High Street 008 and 038 (-wuppertaler, CC BY 4.0)'],
  w1050973979: ['Rialto Suits 44 High Street, Fremantle, May 2026 01 (Calistemon, CC BY-SA 4.0)'],
  w1050973977: ['Commercial Building 48 High Street, Fremantle, May 2026 01 (Calistemon, CC BY-SA 4.0)'],
  w1050973976: ['Commercial Building 48 High Street, Fremantle, May 2026 01 (Calistemon, CC BY-SA 4.0)'],
  w142222983: ['Buffalo Club 02 (Sam Wilson, CC BY-SA 4.0)'],
  w1315652061: ["Hooper's Building 2025 (CC BY-SA 4.0)"],
  w228773947: ["Hooper's Building 2025 (CC BY-SA 4.0)", 'High Street Fremantle West End (CC BY 4.0)'],
  w250488498: ['66 High Street Fremantle (Hughesdarren, CC BY-SA 4.0)'],
  w250488497: ['66 High Street Fremantle (Hughesdarren, CC BY-SA 4.0)'],
  w250488491: ['Commercial Hotel Fremantle (CC BY-SA 4.0)'],
  w250488490: ['82 High Street Fremantle (Hughesdarren, CC BY-SA 4.0)'],
  w250488492: ['Union Bank building, Fremantle, 2016 (Sam Wilson, CC BY-SA 4.0)'],
  w1050973974: ['Bank of Australasia and 18 High Street Fremantle (CC BY-SA 4.0)'],
  w122218682: ['High and Mouat streets (CC BY-SA 4.0)', 'Commercial Bank building, Jan 2023 (CC BY-SA 4.0)'],
  w122218689: ['16 High Street Fremantle (CC BY-SA 4.0)'],
  w1050973972: ['Commercial Building, 12 High Street (CC BY-SA 4.0)'],
  w1050973971: ['8 and 10 High Street (CC BY-SA 4.0)'],
  w122218685: ['8 and 10 High Street (CC BY-SA 4.0)'],
  w122218684: ['High Street, Fremantle, seen from Cliff Street, May 2026 (CC BY-SA 4.0)'],
  w79622209: ["Owston's Buildings, Fremantle, May 2026 01 (Calistemon, CC BY-SA 4.0)", 'AUS Perth, Fremantle, High Street 028 (-wuppertaler, CC BY 4.0)'],
  w1050973980: ['AUS Perth, Fremantle, High Street 027 (-wuppertaler, CC BY 4.0)'],
  w173025706: ['Cleopatra Hotel, Fremantle, May 2026 01 (Calistemon, CC BY-SA 4.0)', '18 High Street Fremantle (CC BY-SA 4.0)'],
};

const DECK = { iron: 'ewWhite', post: 'ewWhite', d: 3.1, deck: 4.1, top: 7.7, every: 3.5 };

/* The P&O: oxide brick banded cream, Dutch gables along the parapet, a drum
 * on the corner, and white iron lace round both streets. */
const po = {
  wall: 'ewRed', trim: 'ewIvory', frame: 'ewIvory', roof: 'hip',
  floors: [
    { h: 4.4, bands: { n: 4, lo: 0.14, hi: 0.74 }, rep: [arch(1.5, 2.9, 0.7, { tw: 0.3 }), arch(1.5, 2.9, 0.7, { tw: 0.3 }), door(1.5, 3.3, { arch: true, tw: 0.3, bay: 3 })] },
    { h: 4.2, rep: [arch(1.5, 2.9, 0.1, { tw: 0.3 }), arch(1.2, 2.3, 0.6, { tw: 0.26 })] },
  ],
  parapet: { kind: 'balustrade', h: 1 },
};
const dutch = (s, w = 5.2) => ({ s, w, h: 3.3, kind: 'dutch', fill: 'ewRed', lights: 3 });

const orientFloors = (open3, n) => [
  { h: 4.4, wall: 'ewBuff', trim: 'ewIvory', bands: { n: 6, lo: 0.06, hi: 0.86, h: 0.07, m: 'ewIvory' }, rep: [door(1.7, 3.3, { arch: true, bay: 3.4, door: 'ewTimber' }), arch(1.3, 2.7, 0.7, { bay: 2.8 })] },
  { h: 4.1, wall: 'ewBuff', trim: 'ewIvory', rep: [sash(1.2, 2.6, 0.2, { bay: 3 })] },
  { h: 3.9, wall: 'ewBlush', trim: 'ewIvory', bays: open3 ? [pair(1, 2, 0.8, { bay: 4.4 }), ...Array.from({ length: n }, () => open(1.5, 2.9, { bay: 2.1, y: 0.05 })), pair(1, 2, 0.8, { bay: 4.4 })] : [sash(1.1, 2, 0.8, { bay: 3.4 })], quoins: 'ewPink' },
];
/* The Orient: three pale storeys with pink quoins, a loggia of small arches
 * under the roof, pediments at both ends and a dark blue verandah. */
const orient = {
  wall: 'ewBlush', trim: 'ewIvory', frame: 'ewDark', plinth: 'ewStone', roof: 'hip',
  floors: orientFloors(true, 5), cornice: { h: 0.6, out: 0.7 }, parapet: { h: 0.35, face: 'ewIron', m: 'ewIron' },
  faces: {
    N: { gables: [{ s: 2.6, w: 5.2, h: 2.3, fill: 'ewBlush', ball: true }, { s: 21.6, w: 5.4, h: 2.3, fill: 'ewBlush', ball: true }], verandah: { ...DECK, iron: 'ewIron', post: 'ewIron', soffit: 'ewIvory', from: 5.2, to: 24.3 } },
    E: { gables: [{ s: 2.8, w: 5.2, h: 2.3, fill: 'ewBlush', ball: true }, { s: 30.6, w: 5.2, h: 2.3, fill: 'ewBlush', ball: true }], floors: orientFloors(true, 9), verandah: { ...DECK, iron: 'ewIron', post: 'ewIron', soffit: 'ewIvory', from: 3, to: 28.5 } },
  },
};

const unionStores = {
  wall: 'ewOrange', trim: 'ewIvory', frame: 'ewDark', roof: 'hip',
  floors: [
    { h: 4.3, wall: 'ewGreen', trim: 'ewIvory', rep: [shop({ bay: 4, frame: 'ewTimber' })] },
    { h: 4.5, rep: [sash(1.1, 2.4, 0.9, { bay: 2.4, hood: 'flat' }), sash(2.8, 2.7, 0.9, { bay: 4.4, arch: 0.95, key: true }), sash(1.1, 2.4, 0.9, { bay: 2.4, hood: 'flat' })], pil: { w: 0.55 } },
  ],
  cornice: { h: 0.7, out: 0.55 }, parapet: { h: 1.1 },
  awning: { d: 3.2, y: 3.4, h: 0.75, face: 'ewWhite', stripes: ['ewGreen', 'ewCream'], rise: 0.45, posts: 'ewGreen' },
};

const cleopatra = {
  wall: 'ewPlum', trim: 'ewCream', frame: 'ewCream', roof: 'hip',
  floors: [
    { h: 4.6, bands: { n: 3, lo: 0.2, hi: 0.66, h: 0.5 }, bays: [sash(4, 3.3, 0.5, { bay: 5.9, arch: true, tw: 0.5 }), open(2, 3.3, { bay: 2.7 }), open(2, 3.3, { bay: 2.7 }), open(2, 3.3, { bay: 2.7 }), sash(4, 3.3, 0.5, { bay: 5.9, arch: true, tw: 0.5 })] },
    { h: 4.4, bands: { n: 3, lo: 0.2, hi: 0.66, h: 0.5 }, bays: [pair(1, 2, 1.1, { bay: 5.9, arch: true, gap: 0.45, tw: 0.24 }), open(2, 3.2, { bay: 2.7, rail: true }), open(2, 3.2, { bay: 2.7, rail: true }), open(2, 3.2, { bay: 2.7, rail: true }), pair(1, 2, 1.1, { bay: 5.9, arch: true, gap: 0.45, tw: 0.24 })] },
  ],
  cornice: { h: 0.7, out: 0.5 }, parapet: { kind: 'balustrade', h: 1.1, every: 3.3 }, gables: [{ at: 0.5, w: 5, h: 1.9, fill: 'ewYellow' }],
};

const owston = {
  wall: 'ewYellow', trim: 'ewWhite', frame: 'ewWhite', roof: 'hip',
  floors: [
    { h: 4.2, wall: 'ewStone', rep: [shop({ bay: 4.2 }), shop({ bay: 4.2 }), door(1.6, 3, { bay: 2.4 })] },
    { h: 4, rep: [arch(0.95, 2.2, 0.8, { bay: 3 }), arch(0.95, 2.2, 0.8, { bay: 3 }), arch(0.95, 2.2, 0.8, { bay: 3 })], quoins: true },
  ],
  parapet: { kind: 'balustrade', h: 0.95 }, awning: { d: 3, y: 3.5, h: 0.45 },
};

export const LOOKS = {
  r17256639: {
    ...po,
    drum: { corner: 2, r: 2.9, h: 3.1, wall: 'ewRed', trim: 'ewIvory' },
    faces: {
      N: { gables: [dutch(3.4, 6), dutch(21, 5.4), dutch(26.6, 5.4)], verandah: { ...DECK, wrap: ['r'], to: 39.4 } },
      W: { gables: [dutch(7.4), dutch(29, 5)], verandah: { ...DECK, wrap: ['l'], from: -3.1 } },
    },
  },
  w79622212: orient,
  w164418321: {
    wall: 'ewWhite', trim: 'ewWhite', frame: 'ewIvory', roof: 'flat',
    floors: [
      { h: 4.3, bays: [shop({ bay: 4 }), shop({ bay: 2.4, y: 0.05, h: 3 }), shop({ bay: 4 })] },
      { h: 4.4, bays: [pair(1, 2.4, 0.8, { bay: 3.4, gap: 0.12 }), pair(1, 2.4, 0.8, { bay: 3.4, gap: 0.12 }), pair(1, 2.4, 0.8, { bay: 3.4, gap: 0.12 })], pil: { w: 0.42, twin: true } },
    ],
    cornice: { h: 0.8, out: 0.6 }, parapet: { kind: 'balustrade', h: 1.1, every: 2.7 }, awning: { d: 2.9, y: 3.7, h: 0.5, roof: 'ewWhite' },
  },
  w173025708: cleopatra,
  w173025706: {
    wall: 'ewBlue', trim: 'ewGrey', frame: 'ewWhite', roof: 'hip',
    floors: [
      { h: 4.5, rep: [arch(1.2, 2.9, 0.7, { bay: 3 })], bands: { n: 6, lo: 0.06, hi: 0.86, h: 0.07 }, pil: { w: 0.4 } },
      { h: 4.3, rep: [arch(1.2, 2.5, 0.8, { bay: 3, key: true })], pil: { w: 0.4 } },
    ],
    cornice: { h: 0.8, out: 0.6 }, parapet: { kind: 'balustrade', h: 1 },
  },
  w173025697: {
    wall: 'ewWhite', trim: 'ewWhite', frame: 'ewDark', roof: 'hip',
    floors: [
      { h: 4.2, wall: 'ewStone', rep: [shop({ bay: 4.6, frame: 'ewDark' })] },
      { h: 4.1, rep: [pair(0.95, 2.3, 0.7, { bay: 4.6, arch: true, gap: 0.2 })], pil: { w: 0.4 } },
    ],
    cornice: { h: 0.6, out: 0.5 }, parapet: { h: 0.7 }, awning: { d: 3, y: 3.5, h: 0.5, face: 'ewDark', roof: 'ewDark' },
  },
  w1050973978: {
    wall: 'ewPink', trim: 'ewBlush', frame: 'ewWhite', roof: 'hip',
    floors: [
      { h: 4.1, wall: 'ewStone', rep: [shop({ bay: 4, frame: 'ewTimber' }), door(1.8, 3, { bay: 2.6, frame: 'ewTimber' })] },
      { h: 3.8, rep: [arch(1.1, 2.1, 0.8, { bay: 3.3, key: true })] },
    ],
    cornice: { h: 0.5, out: 0.4 }, parapet: { h: 0.9, face: 'ewPink' }, awning: { d: 3.1, y: 3.5, h: 0.45 },
    urns: true,
  },
  w1050973979: {
    wall: 'ewPlum', trim: 'ewPlum', frame: 'ewTimber', roof: 'flat',
    floors: [
      { h: 4, wall: 'ewStone', trim: 'ewIvory', bays: [shop({ bay: 2.2, frame: 'ewTimber' }), shop({ bay: 2.6, frame: 'ewTimber', y: 0.05, h: 2.9 }), shop({ bay: 2.2, frame: 'ewTimber' })] },
      { h: 3.6, bays: [blank(1), sash(1.7, 2.6, 0.1, { bay: 3, dress: false, panes: 4, frame: 'ewTimber' }), sash(1.7, 2.6, 0.1, { bay: 3, dress: false, panes: 4, frame: 'ewTimber' }), blank(1)] },
      { h: 3.1, bays: [blank(1), sash(4.6, 2, 0.6, { bay: 6, dress: false, panes: 4 }), blank(1)] },
    ],
    cornice: { h: 0.3, out: 0.25, dentils: false }, parapet: { h: 0.5 }, gables: [{ at: 0.5, w: 6, h: 1.1, kind: 'seg', fill: 'ewPlum' }],
    verandah: { ...DECK, deck: 3.9, top: 7.1, every: 2.7 },
  },
  w1050973977: {
    wall: 'ewIvory', trim: 'ewWhite', frame: 'ewDark', roof: 'flat',
    floors: [{ h: 4.1, bays: [shop({ bay: 4.6 }), door(1.3, 2.8, { bay: 2 })] }, { h: 4.4, bays: [sash(1, 2.2, 0.9, { bay: 2 }), sash(2.2, 1.9, 0.9, { bay: 3, panes: 3 }), sash(1, 2.2, 0.9, { bay: 2 })], pil: { w: 0.4, at: 'ends' } }],
    parapet: { h: 1 }, gables: [{ at: 0.5, w: 3.4, h: 1.9, kind: 'step', fill: 'ewIvory' }], awning: { d: 2.9, y: 3.4, h: 0.6 },
  },
  w1050973976: {
    wall: 'ewWhite', trim: 'ewWhite', frame: 'ewDark', roof: 'flat',
    floors: [{ h: 4.1, bays: [shop({ bay: 4.6 }), door(1.3, 2.8, { bay: 2 })] }, { h: 4.8, bays: [sash(3.2, 2.1, 0.9, { bay: 6, panes: 4, hood: 'flat' })], pil: { w: 0.5, at: 'ends' } }],
    parapet: { h: 1.2 }, gables: [{ at: 0.5, w: 4.2, h: 2.2, kind: 'step', fill: 'ewWhite' }], awning: { d: 2.9, y: 3.4, h: 0.6 },
  },
  w142222983: {
    wall: 'ewMint', trim: 'ewMint', frame: 'ewDark', roof: 'flat',
    floors: [
      { h: 4.6, bays: [sash(3, 2.9, 0.7, { bay: 4, trim: 'ewDark', panes: 3 }), door(3.4, 2.7, { bay: 8 }), sash(3, 2.9, 0.7, { bay: 4, trim: 'ewDark', panes: 3 })] },
      { h: 4.4, bays: [sash(3, 3, 0.4, { bay: 4, trim: 'ewDark', panes: 2 }), sash(6.6, 2.3, 1.2, { bay: 8, trim: 'ewDark', panes: 3 }), sash(3, 3, 0.4, { bay: 4, trim: 'ewDark', panes: 2 })], course: 0 },
    ],
    cornice: null, parapet: { h: 1.5, face: 'ewMint', m: 'ewMint' }, awning: { from: 4, to: 12, d: 1.4, y: 3.1, h: 0.25, face: 'ewDark' },
  },
  w142222988: {
    wall: 'ewMint', trim: 'ewWhite', frame: 'ewDark', roof: 'hip',
    floors: [{ h: 4.2, wall: 'ewStone', rep: [shop({ bay: 4.2 })] }, { h: 4, rep: [sash(1.1, 2.3, 0.8, { bay: 3, hood: 'flat' })] }],
    parapet: { kind: 'balustrade', h: 1 }, awning: { d: 3, y: 3.5, h: 0.45 },
  },
  w674860144: {
    ...unionStores,
    faces: {
      N: { gables: [{ at: 0.2, w: 6.6, h: 2, fill: 'ewBuff' }, { at: 0.56, w: 6.6, h: 2.2, kind: 'seg', fill: 'ewBuff' }, { at: 0.88, w: 6, h: 1.7, fill: 'ewBuff' }] },
      W: { gables: [{ at: 0.5, w: 6, h: 1.9, fill: 'ewBuff' }] },
    },
  },
  w1315652061: {
    wall: 'ewCream', trim: 'ewWhite', frame: 'ewDark', roof: 'flat',
    floors: [{ h: 4, wall: 'ewStone', rep: [shop({ bay: 3.4, frame: 'ewDark' })] }, { h: 4, bays: [sash(1.2, 2, 0.9, { bay: 3.3, tw: 0.26 }), sash(1.2, 2, 0.9, { bay: 3.3, tw: 0.26 })], pil: { w: 0.42, at: 'ends' } }],
    parapet: { h: 1.2, face: 'ewCream' }, awning: { d: 3, y: 3.4, h: 0.65 },
  },
  w228773947: {
    wall: 'ewWhite', trim: 'ewIvory', frame: 'ewDark', roof: 'hip',
    floors: [{ h: 4, wall: 'ewStone', rep: [shop({ bay: 4, frame: 'ewDark' })] }, { h: 4, rep: [sash(1.1, 2.1, 0.9, { bay: 3.4, hood: 'flat' })], pil: { w: 0.36 } }],
    parapet: { kind: 'balustrade', h: 1 }, awning: { d: 3, y: 3.5, h: 0.45 }, gables: [{ at: 0.5, w: 4, h: 1.5, fill: 'ewWhite' }],
  },
  /* 66 High Street: stone cream, twin arches between pilasters, a rounded
   * corner with its own arch. */
  w250488498: {
    wall: 'ewStone', trim: 'ewIvory', frame: 'ewPlum', roof: 'hip', plinth: 'ewStone',
    floors: [
      { h: 4.6, rep: [arch(1.3, 3.1, 0.6, { bay: 3.1, key: true })], bands: { n: 7, lo: 0.06, hi: 0.9, h: 0.07 } },
      { h: 4.3, rep: [pair(0.85, 2.5, 0.8, { bay: 3.1, arch: true, gap: 0.14 })], pil: { w: 0.34 } },
    ],
    cornice: { h: 0.8, out: 0.6 }, parapet: { kind: 'balustrade', h: 1.1, every: 3 },
  },
  w250488497: {
    wall: 'ewGrey', trim: 'ewIvory', frame: 'ewWhite', roof: 'hip',
    floors: [{ h: 4.2, wall: 'ewStone', rep: [shop({ bay: 4 })] }, { h: 3.9, rep: [arch(1, 2.3, 0.8, { bay: 2.5 })], pil: { w: 0.3 } }, { h: 3.7, rep: [arch(1, 2, 0.8, { bay: 2.5 })], pil: { w: 0.3 } }],
    parapet: { h: 1 }, gables: [{ at: 0.5, w: 5, h: 1.8, fill: 'ewGrey' }], awning: { d: 3, y: 3.5, h: 0.5 },
  },
  /* The old Commercial Hotel: brick striped cream like a layer cake. */
  w250488491: {
    wall: 'ewRed', trim: 'ewIvory', frame: 'ewTimber', roof: 'hip',
    floors: [
      { h: 4.4, bands: { n: 6, lo: 0.05, hi: 0.85, h: 0.3 }, bays: [open(1.9, 3.3, { bay: 3 }), open(1.9, 3.3, { bay: 3 }), open(1.9, 3.3, { bay: 3 }), open(1.9, 3.3, { bay: 3 }), open(1.9, 3.3, { bay: 3 })] },
      { h: 3.9, bands: { n: 5, lo: 0.1, hi: 0.8, h: 0.28 }, bays: Array.from({ length: 5 }, () => sash(1.3, 2.5, 0.5, { bay: 3, hood: 'flat' })) },
      { h: 3.9, bands: { n: 5, lo: 0.1, hi: 0.8, h: 0.28 }, bays: Array.from({ length: 5 }, () => sash(1.3, 2.5, 0.5, { bay: 3, hood: 'flat' })) },
    ],
    cornice: { h: 0.8, out: 0.6 }, parapet: { h: 1.2, face: 'ewCream' }, gables: [{ at: 0.5, w: 6.4, h: 1.9, up: 0.9, fill: 'ewCream' }], awning: { d: 3, y: 3.9, h: 0.6, face: 'ewGreen', posts: 'ewGreen' },
  },
  /* 82 High Street: a bank with its columns in its mouth. */
  w250488490: {
    wall: 'ewCream', trim: 'ewIvory', frame: 'ewDark', roof: 'flat',
    floors: [
      { h: 8.4, bays: [sash(1.4, 2.4, 5, { bay: 3.4, arch: 0.4 }), { w: 8.6, open: true, holes: [{ w: 8, h: 6.8, y: 0.02, dress: false }] }, sash(1.4, 2.4, 5, { bay: 3.4, arch: 0.4 })], columns: true },
    ],
    cornice: { h: 0.5, out: 0.35 }, parapet: { h: 1.4, face: 'ewCream' }, temple: { from: 3.3, to: 12.3, y: 6.8, h: 1.3, n: 4 },
  },
  w250488492: {
    wall: 'ewOlive', trim: 'ewStone', frame: 'ewTimber', roof: 'hip',
    floors: [
      { h: 4.6, rep: [arch(1.4, 3, 0.7, { bay: 3.2, key: true })], bands: { n: 6, lo: 0.05, hi: 0.9, h: 0.07 } },
      { h: 4.2, rep: [sash(1.2, 2.4, 0.8, { bay: 3.2, hood: 'flat' })], pil: { w: 0.42, at: 'ends' } },
    ],
    cornice: { h: 0.8, out: 0.65 }, parapet: { kind: 'balustrade', h: 1 },
  },
  w1050973974: {
    wall: 'ewWhite', trim: 'ewWhite', frame: 'ewTimber', roof: 'flat', plinth: 'ewShade',
    floors: [
      { h: 4.8, bays: [door(1.7, 3.6, { arch: true, bay: 3.2, door: 'ewDark', key: true }), arch(1.5, 2.9, 1, { bay: 3.1, key: true }), arch(1.5, 2.9, 1, { bay: 3.1, key: true })], bands: { n: 6, lo: 0.08, hi: 0.9, h: 0.07 } },
      { h: 4.6, bays: [open(2, 3.7, { bay: 3.2, rail: true }), open(2, 3.7, { bay: 3.1, rail: true }), open(2, 3.7, { bay: 3.1, rail: true })], pil: { w: 0.4 } },
    ],
    cornice: { h: 0.8, out: 0.7 }, parapet: { kind: 'balustrade', h: 1.1, every: 3 }, gables: [{ s: 7.7, w: 3.4, h: 1.2, up: -4.7, t: 0.02, fill: 'ewWhite' }],
  },
  w122218682: {
    wall: 'ewIvory', trim: 'ewWhite', frame: 'ewDark', roof: 'hip',
    floors: [
      { h: 4.6, rep: [arch(1.1, 2.6, 0.9, { bay: 3, key: true })], bands: { n: 6, lo: 0.05, hi: 0.9, h: 0.07 } },
      { h: 4.3, rep: [sash(1.1, 2.4, 0.8, { bay: 3, hood: 'tri' })], quoins: true },
    ],
    cornice: { h: 0.8, out: 0.65 }, parapet: { kind: 'balustrade', h: 1 },
  },
  w1050973980: {
    wall: 'ewRed', trim: 'ewRed', frame: 'ewDark', roof: 'tile',
    floors: [{ h: 4.8, trim: 'ewRed', bays: [door(1.3, 2.8, { arch: true, bay: 2.6, door: 'ewTimber' }), arch(0.9, 2.2, 1.6, { bay: 4 }), arch(0.9, 2.2, 1.6, { bay: 4 }), arch(0.9, 2.2, 1.6, { bay: 4 })], pil: { w: 0.5 } }],
    parapet: { h: 0.25 },
  },
  w122218689: {
    wall: 'ewBlush', trim: 'ewIvory', frame: 'ewTimber', roof: 'flat',
    floors: [
      { h: 4.8, wall: 'ewBuff', bays: [sash(1.3, 2.8, 1, { bay: 3.4, hood: 'flat' }), door(1.7, 3.5, { arch: true, bay: 3.4, door: 'ewPlum' }), sash(1.3, 2.8, 1, { bay: 3.4, hood: 'flat' })], bands: { n: 7, lo: 0.05, hi: 0.9, h: 0.07 } },
      { h: 4.4, bays: [sash(1.2, 2.5, 0.8, { bay: 3.4 }), sash(1.2, 2.5, 0.8, { bay: 3.4 }), sash(1.2, 2.5, 0.8, { bay: 3.4 })] },
    ],
    cornice: { h: 0.6, out: 0.7 }, parapet: { h: 0.4 }, gables: [{ at: 0.5, w: 4.4, h: 1.8, fill: 'ewBlush' }],
  },
  w1050973972: {
    wall: 'ewBlue', trim: 'ewWhite', frame: 'ewDark', roof: 'flat',
    floors: [
      { h: 4.4, trim: 'ewWhite', bays: [sash(0.7, 2.6, 0.7, { bay: 1.3, trim: 'ewBlue' }), arch(2.2, 2.9, 0.7, { bay: 3, key: true }), sash(0.7, 2.6, 0.7, { bay: 1.3, trim: 'ewBlue' }), door(1, 3, { arch: true, bay: 1.7, door: 'ewDark' })] },
      { h: 4.2, trim: 'ewBlue', bays: [sash(0.8, 1.9, 1, { bay: 1.6 }), sash(1.7, 2, 1, { bay: 2.6, panes: 3 }), sash(0.8, 1.9, 1, { bay: 1.6 }), blank(1.1)] },
    ],
    parapet: { kind: 'balustrade', h: 0.9, m: 'ewBlue', every: 2 }, gables: [{ at: 0.44, w: 3.4, h: 1.5, rim: 'ewWhite', fill: 'ewBlue' }],
  },
  w1050973971: {
    wall: 'ewWhite', trim: 'ewWhite', frame: 'ewDark', roof: 'flat',
    floors: [
      { h: 4.6, bays: [sash(3.6, 3.4, 0.6, { bay: 5, arch: 1.1, tw: 0.4 })], pil: { w: 0.5, at: 'ends' } },
      { h: 4.2, bays: [sash(0.95, 2.1, 0.9, { bay: 1.7 }), sash(0.95, 2.1, 0.9, { bay: 1.7 }), sash(0.95, 2.1, 0.9, { bay: 1.7 })], pil: { w: 0.4, at: 'ends' } },
    ],
    parapet: { h: 0.4 }, gables: [{ at: 0.5, w: 5.2, h: 2, fill: 'ewGrey', up: 0.3 }],
  },
  w122218685: {
    wall: 'ewCream', trim: 'ewIvory', frame: 'ewDark', roof: 'flat',
    floors: [
      { h: 4.6, wall: 'ewIvory', bays: [open(3.4, 3.9, { bay: 5 })] },
      { h: 4, wall: 'ewRed', bands: { n: 4, lo: 0.1, hi: 0.8, h: 0.34 }, bays: [pair(1, 2.4, 0.7, { bay: 5, arch: true, gap: 0.3 })], pil: { w: 0.45, at: 'ends' } },
    ],
    parapet: { h: 0.5 }, gables: [{ at: 0.5, w: 4.8, h: 2.8, kind: 'step', fill: 'ewRed', ball: true }],
  },
  w122218684: {
    wall: 'ewIvory', trim: 'ewCream', frame: 'ewTimber', roof: 'hip',
    floors: [
      { h: 4.4, wall: 'ewStone', rep: [sash(1.4, 2.6, 0.8, { bay: 3.4 }), door(1.6, 3.2, { bay: 3 })] },
      { h: 4, rep: [arch(1.2, 2.6, 0.5, { bay: 3.2, key: true })] },
      { h: 3.6, rep: [sash(1.1, 2, 0.8, { bay: 3.2 })] },
    ],
    cornice: { h: 0.6, out: 0.5 }, parapet: { h: 0.9 },
  },
  w79622209: {
    ...owston,
    faces: { N: { gables: [{ at: 0.24, w: 4.6, h: 1.8, fill: 'ewYellow' }, { at: 0.62, w: 5, h: 2.1, kind: 'seg', fill: 'ewYellow', ball: true }, { at: 0.88, w: 4, h: 1.6, fill: 'ewYellow' }] } },
  },
};
LOOKS.w1050973978.parapet.urns = true;
