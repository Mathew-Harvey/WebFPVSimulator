/*
 * santahat.js: a small festive hat for every quad, in season.
 *
 * WHAT IT COSTS. Nothing per frame and no draw call. The hat is three tiny
 * parts (a red cone, a white band, a white bobble, about forty triangles in
 * all) that the three craft builders MERGE into a mesh they already draw:
 * the five inch's vinyl finish (src/render/herocraft.js), the whoop's body
 * (src/render/whoopcraft.js) and the room craft's one instanced airframe
 * (src/render/roomcraft.js). It is built once when the craft is built.
 *
 * WHERE IT SITS. On top of the stack, behind the camera, leaning back. The
 * FPV lens is at the nose and looks forward and up, so everything the hat
 * is made of is behind the lens plane at every camera angle the shell
 * offers: it never shows in the pilot's picture and cannot block it.
 * scripts/santahat-check.js holds that, the triangle count and the roof.
 *
 * WHEN. 1 December to 6 January, by the local date when the craft is built.
 * `?hat=0` or `?hat=1` in the page's address forces it off or on, for a
 * pilot who wants it gone or a tester who wants it out of season. Taking it
 * out for good is deleting SANTA_FROM and SANTA_UNTIL's window, nothing else.
 * Never read by physics: the date only decides what is drawn.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY, without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */
import * as THREE from 'three';

export const SANTA_RED = 0xc8322c;
export const SANTA_WHITE = 0xf4f0e6;
/* The season, as [month, day] (1 based): 1 December to 6 January. */
export const SANTA_FROM = [12, 1];
export const SANTA_UNTIL = [1, 6];

/* True in the season, or when the address says so. `date` and `search` are
 * parameters so a check can ask about any day. */
export function santaSeason(date = new Date(), search = globalThis.location?.search ?? '') {
  const force = /[?&]hat=([01])(?:&|$)/.exec(search);
  if (force) {
    return force[1] === '1';
  }
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  const from = SANTA_FROM[0] * 100 + SANTA_FROM[1];
  const until = SANTA_UNTIL[0] * 100 + SANTA_UNTIL[1];
  return from > until ? (md >= from || md <= until) : (md >= from && md <= until);
}

/* Leaned back (toward +z, the tail) by this much. */
const LEAN = 0.38;

/*
 * The hat's parts, base centred on the origin, y up, front at -z, `size`
 * the base radius in metres: [{ geo, hex }], each a non-indexed geometry of
 * position and normal, already leaned, scaled and moved to (x, y, z). The
 * caller paints and merges them. Height is 1.25 x size, bobble included
 * about 1.5 x size.
 */
export function santaHatParts(size, x, y, z) {
  const out = [];
  const lean = (geo, lift) => {
    geo.deleteAttribute('uv');
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.clearGroups();
    g.translate(0, lift, 0);
    g.rotateX(LEAN);
    g.translate(x, y, z);
    return g;
  };
  const h = size * 1.25;
  /* The cone: open at the bottom, which the plate hides. */
  out.push({ geo: lean(new THREE.CylinderGeometry(size * 0.12, size, h, 8, 1, true), h / 2), hex: SANTA_RED });
  /* The band round its foot, a little proud of the cone. */
  const bandH = size * 0.30;
  out.push({ geo: lean(new THREE.CylinderGeometry(size * 1.08, size * 1.08, bandH, 8, 1, true), bandH / 2), hex: SANTA_WHITE });
  /* The bobble on the tip. */
  out.push({ geo: lean(new THREE.IcosahedronGeometry(size * 0.2, 0), h + size * 0.06), hex: SANTA_WHITE });
  return out;
}
