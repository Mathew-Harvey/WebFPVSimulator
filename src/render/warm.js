/*
 * warm.js: build a map's shader programs before its first frame, in the
 * context its frames draw in.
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
 * WHY THE TARGET IS AN ARGUMENT.
 *
 * three keeps one program per material per draw context, and the context it
 * reads is whatever the renderer has bound at the moment it is asked. With
 * nothing bound the output is the canvas and the fragment shader converts to
 * sRGB; with a render target bound it writes linear and converts nothing.
 * Every map here draws its scene into a target (the field's composer, the
 * town's and the yard's pipeline) and converts on a pass of its own at the
 * end, so the programs its frames use are the linear ones.
 *
 * renderer.compile(scene, camera) with nothing bound, which is how the field
 * did this, builds the other set. It was measured on the field at Medium:
 * 21 of its 46 programs were sRGB variants compiled for nothing and never
 * drawn, while the 25 that were drawn compiled one at a time in the first
 * frame, each blocking until its own link finished. The town and the yard
 * compiled nothing ahead at all, so a prop's program was built the first
 * time a frame drew that prop: between the first frame and the end of a
 * twelve second flight the yard linked 36 more programs and the town 21,
 * each a stall the pilot earned by turning their head. The reason the
 * compile existed, which scene.js states at length, was exactly that.
 *
 * WHY IT IS AWAITED.
 *
 * compileAsync links every program in one burst and then asks each whether
 * it has finished without waiting for it. Where the browser has
 * KHR_parallel_shader_compile the links run side by side on the GPU
 * process's own threads and the loading screen keeps painting while they
 * do; the first frame then finds them done. Where it has not (a software
 * rasteriser, an old driver) three waits one timer tick and the first frame
 * pays as it always did, so nothing here can make a world load slower than
 * it did. It could not be measured on the machine this was written on,
 * which is a software rasteriser: see PROGRESS.md.
 *
 * WHAT IT DOES NOT REACH. compile walks the scene's own materials. The
 * prepass override materials, the shadow depth variants and the fullscreen
 * passes are not on any object, so they still link on the first frame that
 * draws them, which is under the loading screen: the last stage of loading
 * is that frame.
 */
export async function warmPrograms(renderer, scene, camera, target) {
  /* three logs a warning on every compileAsync where the extension is missing, and the page's console must stay
   * clean (verify's world-scale reads it), so there the links are made synchronously with the target bound, as
   * main always did. */
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  /* A warm up is an optimisation, so a failure here may cost the first
   * frame its compile and must never cost the pilot the map. */
  try {
    const prior = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    let pending;
    try {
      /* compileAsync reads the bound target in its synchronous part, when it
       * makes the programs, and only polls afterwards, so the target can go
       * back before the wait. */
      if (parallel) {
        pending = renderer.compileAsync(scene, camera);
      } else {
        renderer.compile(scene, camera);
      }
    } finally {
      renderer.setRenderTarget(prior);
    }
    await pending;
  } catch (e) {
    console.warn('warmPrograms: the programs will compile on the first frame instead', e);
  }
}

/*
 * AND FOR WHAT A GAME HAS HUNG IN A WORLD SINCE IT WAS BUILT: the programs of
 * its smoke and its cars, and their pictures, which would otherwise be sent on
 * the first frame that shows them. Asked for where a late frame is not felt
 * (on the grid, before the clock), and cheap when nothing is new.
 */
export function warmScene(renderer, scene, camera, target) {
  const send = (t) => {
    if (t && t.isTexture && t.image && !t.isRenderTargetTexture && !(renderer.properties.get(t).__version === t.version)) {
      renderer.initTexture(t);
    }
  };
  scene.traverse((o) => {
    for (const m of o.material ? [o.material].flat() : []) {
      Object.values(m).forEach(send);
      for (const u of Object.values(m.uniforms || {})) {
        send(u && u.value);
      }
    }
  });
  /* and the buffers, once the programs are there: the yard went to the card a
   * piece at a time through the first lap of it, up to a megabyte in a frame */
  return warmPrograms(renderer, scene, camera, target).then(() => {
    if (target && scene.children.length) {
      sendAll(renderer, scene, camera, target, null, true);
    }
  }).catch((e) => {
    console.warn('warmScene: what is new will be sent as it is met', e);
  });
}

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
