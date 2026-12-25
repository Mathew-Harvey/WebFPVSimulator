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

/* The picture's colour, and the shade in its corners, as the pen's pass has
 * them. Where there is neither, nothing is changed. */
const COL = 'vec3 col = texture2D( tDiffuse, vUv ).rgb;';
const SHADE = 'comicAo( vUv, aoP, aoN )';
/* and as ../render/shade.js has it on High, from a picture of its own */
const SHADED = 'texture2D( tShade, vUv ).r';
const OFF = 'max( step( abs( veilOf.a - 0.1 ), 0.0025 ), smoothstep( 0.58, 0.85, veilOf.a ) )';

/* THE PEN OF EVERY OTHER BUILT MAP, and of a player's own (../render/comic.js):
 * its alpha is spoken for. Leaves have a number each from a quarter up, and
 * what the sun is on is over eight tenths, so smoke that only thinned what was
 * there would pass for leaves. It writes a number of its own instead, under
 * all of those: how thick it is, of this much. */
const CODE = 0.24;
const PLAIN = '      edge *= uStrength;';
const CENTRE = 'vec4 comicCentre = texture2D( tDiffuse, vUv );';
const THICK = (a) => `float veilK = ${a} < 0.245 ? smoothstep( 0.15, 0.44, ${a} * ${(1 / CODE).toFixed(3)} ) : 0.0;`;

function veilPlain(F) {
  const own = F.includes(CENTRE);
  if (!F.includes(PLAIN) || !(own || F.includes(COL))) {
    return null;
  }
  return (own ? F.replace(CENTRE, `${CENTRE}\n      ${THICK('comicCentre.a')}`)
    : F.replace(COL, `vec4 veilOf = texture2D( tDiffuse, vUv );\n      vec3 col = veilOf.rgb;\n      ${THICK('veilOf.a')}`))
    .replace(PLAIN, `${PLAIN}\n      edge *= 1.0 - 0.96 * veilK;`)
    .replace(SHADE, `mix( ${SHADE}, 1.0, veilK )`)
    .replace(SHADED, `mix( ${SHADED}, 1.0, veilK )`);
}

/* `post` the map's, `fx` a CarFx. False where there is no such ink (Low),
 * and the smoke is left as it was. */
export function veilInk(post, fx) {
  const mat = post && ((post.ink && post.ink.mat) || (post.outline && post.outline.material));
  if (!mat) {
    return false;
  }
  if (!mat.userData.veiled) {
    const F = mat.fragmentShader;
    const plain = AT.test(F) || F.includes(TRACK) ? null : veilPlain(F);
    if (plain) {
      mat.fragmentShader = plain;
      mat.userData.veilCode = true;
    } else if (AT.test(F)) {
      mat.fragmentShader = F.replace(AT, 'edge *= mix( 0.04, 1.0, smoothstep( 0.56, 0.85, dhG ) );');
    } else if (F.includes(TRACK)) {
      mat.fragmentShader = F.replace(TRACK, `edge *= smoothstep(0.1, 0.7, base.a);\n      ${TRACK}`);
    } else {
      return false;
    }
    /* nor is there a corner between two puffs for the shade that lies in
     * corners (../render/comic.js, High): seen from inside a cloud, every puff
     * near by had a dirty ring round it, and the small ones at the tyre a weave
     * all over. The same look at the picture as it takes anyway. What grass
     * writes there (../maps/downhill/light.js GRASS_CODE) is as low as smoke,
     * and keeps its corners: it is that number and no other. */
    mat.fragmentShader = plain || mat.fragmentShader
      .replace(COL, 'vec4 veilOf = texture2D( tDiffuse, vUv );\n      vec3 col = veilOf.rgb;')
      .replace(SHADE, `mix( 1.0, ${SHADE}, ${OFF} )`)
      .replace(SHADED, `mix( 1.0, ${SHADED}, ${OFF} )`);
    mat.userData.veiled = true;
    mat.needsUpdate = true;
  }
  const m = fx.material;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.SrcAlphaFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  if (mat.userData.veilCode) {
    m.blendSrcAlpha = THREE.ConstantAlphaFactor;
    m.blendDstAlpha = THREE.ZeroFactor;
    m.blendAlpha = CODE;
  }
  m.needsUpdate = true;
  return true;
}
