/*
 * sendall.js: every shape in a scene sent to the card in one frame, under the
 * loading screen, so none of it is sent while somebody is racing past it.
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

/*
 * AND EVERYTHING SENT AT ONCE. What a first look round a map did not see is
 * still sent to the GPU by the first frame that does, up to most of a megabyte
 * of a house in the middle of a run, and the riders with it at the finish.
 * So one frame has every mesh there is in it, whatever hides it, one
 * triangle of each: the buffers go now, and it costs a draw apiece.
 *
 * `only` is a group in the scene to send by itself, for what is hung in it
 * after the map is up. The lights stay as they are, because how many there
 * are is part of the program. `still` leaves the shadows' map as it is, for a
 * scene that is being looked at.
 */
export function sendAll(renderer, scene, camera, target, only = null, still = Boolean(only)) {
  const was = [];
  const cut = new Map();
  const masks = [];
  if (only) {
    const mine = new Set();
    only.traverse((o) => mine.add(o));
    scene.traverse((o) => {
      if (!o.isLight && !mine.has(o)) {
        masks.push([o, o.layers.mask]);
        o.layers.mask = 0;
      }
    });
  }
  /* the shadows are nobody's business here: a pass with the scene masked out
   * would leave an empty map behind for the next frame */
  const shadows = renderer.shadowMap;
  const { autoUpdate, needsUpdate } = shadows;
  if (still) {
    shadows.autoUpdate = false;
    shadows.needsUpdate = false;
  }
  (only || scene).traverse((o) => {
    if (o.isLight) {
      /* one more light on is another program for everything it falls on */
      return;
    }
    was.push([o, o.visible, o.frustumCulled, o.count]);
    o.visible = true;
    o.frustumCulled = false;
    const g = o.geometry;
    if (g && g.isBufferGeometry) {
      if (!cut.has(g)) {
        cut.set(g, [g.drawRange.start, g.drawRange.count]);
        g.setDrawRange(0, 3);
      }
      if (o.isInstancedMesh) {
        o.count = Math.min(1, o.instanceMatrix.count);
      }
    }
  });
  const prior = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(prior);
    if (still) {
      shadows.autoUpdate = autoUpdate;
      shadows.needsUpdate = needsUpdate;
    }
    for (const [o, mask] of masks) {
      o.layers.mask = mask;
    }
    for (const [o, visible, culled, count] of was) {
      o.visible = visible;
      o.frustumCulled = culled;
      if (o.isInstancedMesh) {
        o.count = count;
      }
    }
    for (const [g, [start, count]] of cut) {
      g.setDrawRange(start, count);
    }
  }
  return cut.size;
}
