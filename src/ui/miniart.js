/*
 * miniart.js: one drawing for each of the games' achievements, as SVG: a
 * picture of the game (a car, a sliding car, a bike, a wave, a camera) and a
 * small round badge in its corner for what was done, inside a ring of the
 * game's colour. The toast draws them at 56 pixels, and the page at about
 * twice that, earned and unearned (slate on a darker ground).
 *
 * Plain colours and flat fills under a heavy ink outline, the palette's
 * cream, sakura, amber, mint and slate, as the rest of the furniture has it.
 * Nothing here loads a font or a picture: it is strings.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */


const INK = '#0b1116';
const CREAM = '#f3ead4';
const SAKURA = '#e8a8b8';
const AMBER = '#ffd45c';
const MINT = '#7dffb4';
const SLATE = '#9db3c8';
const DEEP = '#141c16';
const GOLD = '#ffd45c';

function numeral(text, fill, size = 26, y = 41) {
  return `<text x="32" y="${y}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-weight="900" font-size="${size}" fill="${fill}" stroke="${INK}" stroke-width="2.5" paint-order="stroke">${text}</text>`;
}

/*
 * THE FOUR GAMES ON THE GROUND, drawn from a picture and a badge: the picture
 * (a car, a sliding car, a bike, a wave, a camera) says which game, and the
 * badge in its corner says what was done. One set of drawings, so forty
 * achievements read as four families at 56 px.
 */
/* A low car, nose to the left, so that what tells the one from the other, a
 * wing on its posts or a cloud at the back tyre, is clear of the badge. (It was
 * a small hatchback, which nobody races.) */
const coupe = (c, paint) => `<path d="M4 43.5 L6 38.5 Q13 34 21.5 33 L28.5 27 Q34 24.6 40 26.4 L50 32 L57.5 33 L58.5 43.5 Z" fill="${paint}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M6.5 39.5 Q14 36.4 24 36 L56 35" fill="none" stroke="${INK}" stroke-width="1.4"/>
    <path d="M25 33 L30 28.8 Q34.5 27.4 39 29 L44 32.6 Z" fill="${c.cream}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M2.5 44.6 H57" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    ${[15.5, 47].map((x) => `<circle cx="${x}" cy="43" r="6.2" fill="${INK}"/><circle cx="${x}" cy="43" r="2.9" fill="${c.slate}"/>`).join('')}`;
const PICTURES = {
  car: (c) => `<g transform="translate(4.6 1.5) scale(0.87)"><path d="M50 33 L50.6 24 M55 33.5 L55.6 24" stroke="${c.slate}" stroke-width="1.8"/>${coupe(c, c.amber)}
    <path d="M45 21.5 L60 19 V23.6 L45.6 25.4 Z" fill="${c.amber}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="33.5" cy="38" r="4.2" fill="${c.cream}" stroke="${INK}" stroke-width="1.8"/></g>`,
  drift: (c) => `<circle cx="51" cy="30" r="6.4" fill="${c.cream}" opacity="0.7"/><circle cx="43" cy="22" r="4.6" fill="${c.cream}" opacity="0.5"/><circle cx="52.5" cy="18.5" r="3.4" fill="${c.cream}" opacity="0.35"/>
    <g transform="translate(5 -1) scale(0.84) rotate(12 30 40)">${coupe(c, c.sakura)}<path d="M50 32.5 L58 28.5 L58.5 33.5 Z" fill="${c.sakura}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/></g>`,
  bike: (c) => `<circle cx="18" cy="42" r="9" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="48" cy="42" r="9" fill="none" stroke="${INK}" stroke-width="4"/>
    <circle cx="18" cy="42" r="9" fill="none" stroke="${c.mint}" stroke-width="1.5"/><circle cx="48" cy="42" r="9" fill="none" stroke="${c.mint}" stroke-width="1.5"/>
    <path d="M18 42 L28 28 H40 L48 42 M28 28 L34 42 H18 M40 28 L38 22 M36 22 H42" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18 42 L28 28 H40 L48 42 M28 28 L34 42 H18" fill="none" stroke="${c.cream}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  wave: (c) => `<path d="M6 46 C8 22 26 10 44 14 C36 16 34 24 40 30 C46 36 56 36 58 46 Z" fill="${c.mint}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M14 46 C16 32 26 24 36 24" fill="none" stroke="${c.cream}" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="30" cy="48" rx="15" ry="3.5" fill="${c.amber}" stroke="${INK}" stroke-width="2"/>`,
  camera: (c) => `<rect x="10" y="22" width="34" height="24" rx="4" fill="${c.slate}" stroke="${INK}" stroke-width="2.5"/>
    <path d="M44 30 L56 24 V44 L44 38 Z" fill="${c.cream}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="27" cy="34" r="8" fill="${INK}"/><circle cx="27" cy="34" r="4.5" fill="${c.mint}"/><circle cx="16" cy="27" r="2" fill="${c.amber}"/>`,
};
/* The small round badge in the picture's lower right corner. */
const badge = (text, c, fill, size = 11) => {
  /* a star and a tick are drawn, not typed: a font may not have them */
  let mark;
  if (text === '*') {
    mark = `<path d="M48 41 l2.2 4.6 l5 .6 l-3.7 3.4 l1 5 l-4.5 -2.5 l-4.5 2.5 l1 -5 l-3.7 -3.4 l5 -.6 Z" fill="${INK}"/>`;
  } else if (text === 'v') {
    mark = `<path d="M42 48 L46.5 52.5 L55 43" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    mark = `<text x="48" y="${48 + size * 0.36}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-weight="900" font-size="${size}" fill="${INK}">${text}</text>`;
  }
  return `<circle cx="48" cy="48" r="11" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>${mark}`;
};
const mini = (picture, text, fill, size) => (c) => `${PICTURES[picture](c)}${text ? badge(text, c, c[fill], size) : ''}`;



const GLYPHS = {
  gtlap: mini('car', '', 'amber'),
  gtflag: mini('car', 'F', 'cream', 12),
  gtpodium: mini('car', '3', 'sakura', 13),
  gtwin: mini('car', '1', 'gold', 13),
  gtmanual: mini('car', 'M', 'mint', 12),
  gtpole: mini('car', 'P1', 'gold', 10),
  gtnose: mini('car', '.01', 'mint', 8),
  gtgold: mini('car', '*', 'gold', 12),
  gtelite: mini('car', 'E', 'sakura', 12),
  gttour: mini('car', '9', 'cream', 13),
  gtlaps: mini('car', '100', 'mint', 8),
  drfirst: mini('drift', '', 'amber'),
  drb: mini('drift', 'B', 'cream', 12),
  dra: mini('drift', 'A', 'mint', 12),
  drs: mini('drift', 'S', 'gold', 12),
  drmanual: mini('drift', 'M', 'mint', 12),
  drclean: mini('drift', 'v', 'cream', 12),
  drbattle: mini('drift', '1', 'gold', 13),
  drtour: mini('drift', '8', 'cream', 13),
  bkfirst: mini('bike', '', 'amber'),
  bkmedal: mini('bike', '*', 'cream', 12),
  bkgold: mini('bike', '*', 'gold', 12),
  bkclean: mini('bike', 'v', 'cream', 12),
  bkmanual: mini('bike', 'M', 'sakura', 12),
  bktour: mini('bike', '10', 'cream', 9),
  bkruns: mini('bike', '50', 'mint', 10),
  sffirst: mini('wave', '', 'amber'),
  sftube: mini('wave', 'O', 'cream', 13),
  sfsolid: mini('wave', '6', 'cream', 13),
  sfperfect: mini('wave', '10', 'gold', 9),
  sfwin: mini('wave', '1', 'gold', 13),
  sfmanual: mini('wave', 'M', 'sakura', 12),
  sfbig: mini('wave', 'XL', 'sakura', 9),
  sftour: mini('wave', '9', 'cream', 13),
  sfwaves: mini('wave', '100', 'mint', 8),
  fmfirst: mini('camera', '', 'amber'),
  fmcar: mini('camera', 'GT', 'amber', 9),
  fmdrift: mini('camera', 'D', 'sakura', 12),
  fmbike: mini('camera', 'B', 'mint', 12),
  fmsurf: mini('camera', 'W', 'cream', 12),
  fms: mini('camera', 'S', 'gold', 12),
  fmmoney: mini('camera', 'M', 'gold', 12),
  fmsmoke: mini('camera', 'SM', 'cream', 9),
  fmall: mini('camera', '4', 'mint', 13),
  fmtakes: mini('camera', '10', 'cream', 9),
  mgall: (c) => `<g transform="translate(2 4) scale(0.5)">${PICTURES.car(c)}</g><g transform="translate(30 4) scale(0.5)">${PICTURES.drift(c)}</g><g transform="translate(2 30) scale(0.5)">${PICTURES.bike(c)}</g><g transform="translate(30 30) scale(0.5)">${PICTURES.wave(c)}</g>`,
  mgeverything: (c) => `<path d="M32 10 L38 25 L54 26 L42 36 L46 52 L32 43 L18 52 L22 36 L10 26 L26 25 Z" fill="${c.gold}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <text x="32" y="38" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-weight="900" font-size="11" fill="${INK}">ALL</text>`,
};

const EARNED = {
  ink: INK, cream: CREAM, sakura: SAKURA, amber: AMBER, mint: MINT, slate: SLATE, gold: GOLD,
};
const LOCKED = {
  ink: INK, cream: '#7d8a96', sakura: '#5d6874', amber: '#8a949e', mint: '#6c7984', slate: '#4a5560', gold: '#8a949e',
};

/* The ring of each group: a game one colour each, the films cream. */
const RING = {
  car: AMBER, drift: SAKURA, bike: MINT, surf: SLATE, film: CREAM, all: GOLD,
};

/* The whole badge for an achievement of src/game/minilist.js, on a 64 unit
 * square. \`earned\` false draws the unearned one. */
export function miniSvg(a, earned = true) {
  const c = earned ? EARNED : LOCKED;
  const ring = earned ? (RING[a.group] || CREAM) : '#3a444e';
  const ground = earned ? DEEP : '#151a1f';
  const glyph = (GLYPHS[a.glyph] || GLYPHS.gtlap)(c);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
  <rect x="0" y="0" width="64" height="64" fill="${ground}"/>
  <rect x="3" y="3" width="58" height="58" rx="10" fill="none" stroke="${ring}" stroke-width="4"/>
  <rect x="1" y="1" width="62" height="62" rx="12" fill="none" stroke="${INK}" stroke-width="2"/>
  ${glyph}
</svg>`;
}

export const MINI_GLYPHS = Object.freeze(Object.keys(GLYPHS));
