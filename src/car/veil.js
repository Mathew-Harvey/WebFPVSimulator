/*
 * NO INK THROUGH THE SMOKE. The ink pass draws its lines off the depth of
 * the solid world, after the smoke (./fx.js) has been drawn over it, so a
 * wall's edges and a stand's every seat were lined on the front of a cloud
 * that hid them. The frame's alpha is the way out: every surface leaves its
 * sun there (src/render/comic.js, LIT_BASE), grass leaves next to nothing,
 * and the pen lifts where it reads next to nothing (gradeOf in
 * ../maps/downhill/light.js). So smoke takes the alpha down as it goes over,
 * by as much as it hides, and the pen lifts for it by the same rule, eased
 * in here so a line fades as a cloud thickens. No fetch is added.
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
import * as THREE from 'three';

const AT = /if \( dhG < 0\.14 \) edge \*= 0\.14;/;
/* The race track's own pass (../render/post.js), which draws the line last
 * and has the picture's alpha in hand. */
const TRACK = 'edge *= step(d0, 0.999)';

/* `post` the map's, `fx` a CarFx. False where there is no such ink (Low),
 * and the smoke is left as it was. */
export function veilInk(post, fx) {
  const mat = post && ((post.ink && post.ink.mat) || (post.outline && post.outline.material));
  if (!mat) {
    return false;
  }
  if (!mat.userData.veiled) {
    const F = mat.fragmentShader;
    if (AT.test(F)) {
      mat.fragmentShader = F.replace(AT, 'edge *= mix( 0.06, 1.0, smoothstep( 0.1, 0.4, dhG ) );');
    } else if (F.includes(TRACK)) {
      mat.fragmentShader = F.replace(TRACK, `edge *= smoothstep(0.1, 0.7, base.a);\n      ${TRACK}`);
    } else {
      return false;
    }
    mat.userData.veiled = true;
    mat.needsUpdate = true;
  }
  const m = fx.material;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.SrcAlphaFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  /* smoke is seen through (./fx.js) and still has no line across it: by its
   * own thinness the pen would lift a third where it lets a third be seen */
  m.blendDstAlpha = THREE.ConstantAlphaFactor;
  m.blendAlpha = 0.3;
  m.needsUpdate = true;
  return true;
}
