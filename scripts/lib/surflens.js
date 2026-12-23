/*
 * surflens.js: a long lens on a surf spot, for the pictures and the films of
 * them (scripts/surf-pictures.js, scripts/lib/teaserpage.js). In the page.
 *
 * A LONG LENS BRINGS A THING NEAR, and four things have to know. All of them
 * go by how far off something is, for the lens a pilot has:
 *   the pen    what is drawn round in ink, and what is taken for the sky and
 *              glows as it does. A fort through a long lens is as big in the
 *              picture as one across the road, and had no line on it.
 *   the place  a boat, a crowd and a tree far off are drawn plainer
 *              (src/maps/surf/build.js, as the scene is drawn): the bell buoy,
 *              filling a quarter of the picture, was drawn with no legs. So
 *              while that is asked, and only then, the camera is as near as its
 *              lens makes it.
 *   the water  its paint is plainer the further off it is, and a swell well
 *              out is let go flat (src/maps/surf/sea.js, `dist`), which through
 *              the longest lens was the wave the picture is of. It has no
 *              number of its own for a lens, so it is given one here.
 *   the air    a photograph from a mile off waits for the day it is: `air` is
 *              how many times clearer than it is.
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

/* The line of the sea's shader that says how far off a piece of it is. */
const DIST = 'vec3 dir = to / dist;';
/* The lens the distances were set for, degrees from top to bottom. */
const USUAL = 60;
const half = (deg) => Math.tan((deg * Math.PI) / 360);

export class SurfLens {
  /* `pen` is the ink's uniforms, where the page has them to give; the game's
   * own page does not, and they are seen going by as the picture is drawn. */
  constructor(scene, pen = null) {
    this.scene = scene;
    this.pen = pen;
    this.close = null;
    this.reach = { value: 1 };
    this.was = { near: scene.fog.near, far: scene.fog.far, pen: null, seas: new Map() };
    const asked = scene.onBeforeRender;
    scene.onBeforeRender = (r, s, camera, ...all) => {
      if (!this.pen) {
        this.watch(r);
      }
      if (!this.close) {
        asked.call(scene, r, s, camera, ...all);
        return;
      }
      const eye = camera.position;
      const { x, y, z } = eye;
      eye.set(...this.close);
      asked.call(scene, r, s, camera, ...all);
      eye.set(x, y, z);
    };
    let found = 0;
    scene.traverse((o) => {
      const m = o.material;
      if (m && m.fragmentShader && m.fragmentShader.includes(DIST) && !m.uniforms.uReach) {
        m.uniforms = { ...m.uniforms, uReach: this.reach };
        m.fragmentShader = `uniform highp float uReach;\n${m.fragmentShader.replace(DIST, `${DIST}\n  dist /= uReach;`)}`;
        m.needsUpdate = true;
        found += 1;
      }
    });
    if (!found) {
      throw new Error('surflens: the sea no longer says how far off it is in the words this looks for (src/maps/surf/sea.js, dist)');
    }
  }

  watch(r) {
    if (this.watching) {
      return;
    }
    this.watching = true;
    const { render } = r;
    r.render = (what, camera) => {
      if (!this.pen && what.traverse && what !== this.scene) {
        what.traverse((o) => {
          const u = o.material && o.material.uniforms;
          if (u && u.uFadeStart && u.uFadeEnd && u.uSkyDepth && u.uFar) {
            this.pen = u;
          }
        });
        if (this.pen) {
          r.render = render;
          this.set(this.last);
        }
      }
      render.call(r, what, camera);
    };
  }

  /* From `eye` at `at`, `fov` degrees from top to bottom, through air `air`
   * times clearer than it is; and nothing is a pilot's own again. `about` is
   * what has to be drawn whole, where that is not what is looked at: a bell in
   * front of somebody half a mile behind it. */
  set(lens) {
    this.last = lens;
    const { eye, at, fov = 0, air = 1, about = at } = lens || {};
    const near = fov ? Math.max(1, half(USUAL) / half(fov)) : 1;
    this.close = near > 1 ? about.map((v, i) => v + (eye[i] - v) / near) : null;
    this.reach.value = near;
    const { pen, was } = this;
    if (pen) {
      was.pen = was.pen || { start: pen.uFadeStart.value, end: pen.uFadeEnd.value, sky: pen.uSkyDepth.value };
      pen.uFadeStart.value = was.pen.start * near;
      pen.uFadeEnd.value = was.pen.end * near;
      pen.uSkyDepth.value = near > 1 ? Math.min(was.pen.sky * near, pen.uFar.value * 0.9) : was.pen.sky;
    }
    const { fog } = this.scene;
    if (air === 1 && !this.thin) {
      return;
    }
    this.thin = air !== 1;
    fog.near = was.near * air;
    fog.far = was.far * air;
    this.scene.traverse((o) => {
      const u = o.material && o.material.uniforms && o.material.uniforms.uAir;
      if (u) {
        const v = was.seas.get(u) || u.value.clone();
        was.seas.set(u, v);
        u.value.set(v.x * air, v.y * air, v.z / air, v.w);
      }
    });
  }
}
