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

/* How far the cone curls over, in radians at its tip: a Santa hat's flop. */
const CURL = 1.9;

/*
 * The hat's parts, base centred on the origin and flat, y up, front at -z,
 * `size` the base radius in metres: [{ geo, hex }], each a non-indexed
 * geometry of position and normal, moved to (x, y, z). The caller paints
 * and merges them. The cone curls back toward the tail as it rises, so a
 * wide hat stays low (the roof craft-check pins) and still reads as a hat
 * from behind and above. About 0.7 x size tall with the bobble.
 */
export function santaHatParts(size, x, y, z) {
  const out = [];
  const h = size * 1.15;
  const rise = (t) => (h * Math.sin(CURL * t)) / CURL;
  const back = (t) => (h * (1 - Math.cos(CURL * t))) / CURL;
  const finish = (geo) => {
    geo.deleteAttribute('uv');
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.clearGroups();
    return g;
  };
  /* The cone, open at the bottom, which the plate hides: three bands, each
   * ring carried along the curl. */
  const cone = finish(new THREE.CylinderGeometry(size * 0.12, size, h, 8, 3, true));
  {
    const p = cone.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const t = p.getY(i) / h + 0.5;
      p.setXYZ(i, p.getX(i), rise(t), p.getZ(i) + back(t));
    }
    cone.computeVertexNormals();
    cone.translate(x, y, z);
  }
  out.push({ geo: cone, hex: SANTA_RED });
  /* The band round its foot, flat on the plate, a little proud of the cone. */
  const bandH = size * 0.26;
  const band = finish(new THREE.CylinderGeometry(size * 1.08, size * 1.08, bandH, 8, 1, true));
  band.translate(x, y + bandH / 2, z);
  out.push({ geo: band, hex: SANTA_WHITE });
  /* The bobble at the curled tip, a little further along it. */
  const bob = finish(new THREE.IcosahedronGeometry(size * 0.22, 0));
  bob.translate(
    x,
    y + rise(1) + size * 0.08 * Math.cos(CURL),
    z + back(1) + size * 0.08 * Math.sin(CURL),
  );
  out.push({ geo: bob, hex: SANTA_WHITE });
  return out;
}
