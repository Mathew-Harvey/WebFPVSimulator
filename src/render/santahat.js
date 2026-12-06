/*
 * santahat.js: a small festive hat for every quad, in season.
 *
 * WHAT IT COSTS. Nothing per frame and no draw call. The hat is three tiny
 * parts (a red cone, a white roll, a white bobble, 280 triangles in all) that the three craft builders MERGE into a mesh they already draw:
 * the five inch's vinyl finish (src/render/herocraft.js), the whoop's body
 * (src/render/whoopcraft.js) and the room craft's one instanced airframe
 * (src/render/roomcraft.js). It is built once when the craft is built.
 *
 * WHERE IT SITS. On the top plate behind the camera, flopping to the
 * pilot's right so it clears the antenna at the tail. The FPV lens is at
 * the nose and looks forward and up, and every part of the hat is more than
 * 85 degrees off its axis at every tilt the shell offers, so it never shows
 * in the pilot's picture, even on the widest lens. It stands over the
 * collider's roof on purpose: it is paint, like the antenna, and
 * scripts/craft-check.js measures the aircraft with ?hat=0.
 * scripts/santahat-check.js holds the view, the antenna and the count.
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

/* How far the cone curls over, in radians at its tip: a Santa hat's flop,
 * to the pilot's right, so it clears the antenna at the tail and the camera
 * at the nose. Past a right angle, so the bobble hangs. */
const CURL = 2.05;

/*
 * The hat's parts, base centred on the origin and flat, y up, front at -z,
 * `size` the base radius in metres: [{ geo, hex }], each a non-indexed
 * geometry of position and normal, moved to (x, y, z). The caller paints
 * and merges them.
 *
 * A Santa hat as people draw one: a plush white roll round the foot, a red
 * cone half again as tall as it is wide that flops over to one side, and a
 * white bobble hanging off the end. Normals are smooth (made before the
 * parts are unindexed), so it shades as cloth and not as a faceted cone.
 */
export function santaHatParts(size, x, y, z) {
  const out = [];
  const h = size * 1.5;
  const rise = (t) => (h * Math.sin(CURL * t)) / CURL;
  const side = (t) => (h * (1 - Math.cos(CURL * t))) / CURL;
  const finish = (geo) => {
    geo.deleteAttribute('uv');
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.clearGroups();
    g.translate(x, y, z);
    return g;
  };
  /* The cone, open at the bottom, which the roll and the plate hide. Each
   * ring is carried along the curl and turned with it, so the cone bends
   * like cloth instead of shearing. */
  const cone = new THREE.CylinderGeometry(size * 0.10, size * 0.92, h, 10, 5, true);
  {
    const p = cone.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      const t = p.getY(i) / h + 0.5;
      const a = CURL * t;
      const rx = p.getX(i);
      p.setXYZ(i, side(t) + rx * Math.cos(a), rise(t) - rx * Math.sin(a), p.getZ(i));
    }
    cone.computeVertexNormals();
  }
  out.push({ geo: finish(cone), hex: SANTA_RED });
  /* The roll round its foot: a fat ring sat on the plate. */
  const tube = size * 0.2;
  const roll = new THREE.TorusGeometry(size * 0.92, tube, 5, 10);
  roll.rotateX(Math.PI / 2);
  roll.translate(0, tube * 0.9, 0);
  out.push({ geo: finish(roll), hex: SANTA_WHITE });
  /* The bobble, hung off the end of the flop. */
  const r = size * 0.26;
  const bob = new THREE.IcosahedronGeometry(r, 1);
  bob.translate(side(1) + r * 0.6 * Math.sin(CURL), rise(1) + r * 0.6 * Math.cos(CURL), 0);
  out.push({ geo: finish(bob), hex: SANTA_WHITE });
  return out;
}
