/*
 * nearshade.js: THE SHADOWS OF A BUILT MAP, FOR SOMEBODY ON ITS ROAD.
 *
 * A map's shadow picture is laid as wide as its view, up to 160 m from edge
 * to edge, for somebody who sees it from the air. From the road that is a
 * blur under one's own car and a saw tooth under every balcony, so while
 * there is a driver the same picture is laid over the ground they can see
 * the shadows of. It holds fewer things, so it costs no more. The quad has
 * its own back when they get out. A circuit has its own box for this
 * (src/maps/downhill/light.js) and is never asked.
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

/* Half the box while somebody drives, m. */
const NEAR = 46;

/* near(true) for a driver, near(false) for the quad again. */
export function nearShade(scene) {
  const sun = scene.children.find((o) => o.isDirectionalLight && o.castShadow);
  if (!sun) {
    return () => {};
  }
  const lens = sun.shadow.camera;
  const half = lens.right;
  return (on) => {
    const h = on ? Math.min(half, NEAR) : half;
    if (lens.right !== h) {
      lens.right = h;
      lens.top = h;
      lens.left = -h;
      lens.bottom = -h;
      lens.updateProjectionMatrix();
    }
  };
}
