/*
 * dart.js: the arrow a HUD draws at the edge of the picture to point at
 * something that is off it, as one shape for every HUD built from markup.
 *
 * WHY A DART. A pointer has to say which way it points by its outline
 * alone, at a glance, at the edge of a picture that is moving. Both of the
 * markup HUD's pointers were CSS border triangles: the career's next target
 * marker 30 px wide and 26 high, which is equilateral, every corner 60
 * degrees, and the race's gate chevron 30 by 27, within two degrees of it.
 * A triangle like that turned a third of a turn is the same triangle, so
 * once it is turned to point at a ring it points at three places, and the
 * pilot has to guess which corner is the tip (bug-b2b4f75e, lesson 2-1:
 * "it's presented as a triangle, so it's hard to understand which
 * direction it's pointing").
 *
 * The mini games drew a dart on canvas from the start (edgeArrow in
 * src/ui/dogfighthud.js): a point, two barbs swept back, and a notch
 * between them. The notch says which end is the back. It has one mirror
 * line, through the point, and no turn short of a whole one lands it on
 * itself, so it can only be read one way. This is that dart, in the mini
 * games' proportions, so a pilot sees one pointer across the game.
 *
 * DART is the outline in units of its radius, pointing up (negative y, the
 * screen's way), about the point it is turned on: every caller turns it
 * clockwise from up, as a CSS rotate does. scripts/dart-check.js holds the
 * outline to that and holds both HUDs to drawing it.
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

/* The point, the right barb, the notch, the left barb. */
export const DART = Object.freeze([
  Object.freeze([0, -1]),
  Object.freeze([0.8, 0.6]),
  Object.freeze([0, 0.2]),
  Object.freeze([-0.8, 0.6]),
]);

/* Two decimals is a hundredth of a CSS pixel, and keeps the markup short. */
const num = (v) => String(Math.round(v * 100) / 100);

/*
 * The dart as an SVG string of radius `r` CSS pixels, on a square centred
 * on the point it turns about, so a caller that centres the square on its
 * anchor turns the dart about the anchor. `line` is the width of an outline
 * in `stroke`, drawn round the fill as the career's ink is; none by
 * default, for a mark that takes its edge from a shadow instead. The fill
 * defaults to currentColor, so a mark coloured by a class stays one class.
 */
export function dartSvg(r, { fill = 'currentColor', stroke = '', line = 0 } = {}) {
  const half = Math.ceil(r + line);
  const points = DART.map(([x, y]) => `${num(x * r)},${num(y * r)}`).join(' ');
  const edge = stroke && line > 0
    ? ` stroke="${stroke}" stroke-width="${num(line)}" stroke-linejoin="round"`
    : '';
  return `<svg viewBox="${-half} ${-half} ${2 * half} ${2 * half}" width="${2 * half}" height="${2 * half}"`
    + ` aria-hidden="true" focusable="false"><polygon points="${points}" fill="${fill}"${edge}/></svg>`;
}
