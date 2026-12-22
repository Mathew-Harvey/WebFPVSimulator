/*
 * sunlooks.js: how the one low sun stands over each map that has it.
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
 * The numbers ./sunworld.js and ./glow.js light a map with, one row a map,
 * picked by eye from pictures at the views the map is flown from. They
 * replace the four lights the town was authored under: one warm sun about 26
 * degrees up, and a sky light that is blue from above and warm off the ground.
 * What is not in the sun is lit by the sky alone, so a shadow is blue and has
 * a shape in it, and is not a paler copy of the lit side.
 *
 *   dir       toward the sun, world axes, any length
 *   sun, hemi the two lights
 *   warm, cool, airDensity, airMax, airHorizon   the air: see sunworld.js
 *   glare     the sun's halo in the dome
 *   rays      colour and strength of the light shafts, High only
 *   grade     what the grade pass is set to, over the map's own
 *
 * The blossom is the reason the warmth stops where it does: another step
 * toward orange and the town's cherry trees turn peach.
 */
const AIR = { warm: 0xffb45e, cool: 0x9cc4ec, airHorizon: 0.55 };
const GRADE = { shadowTint: 0xb0b4e6, lightTint: 0xfff1d6, saturation: 1.1, lift: 0.9 };

export const SUN_TOWN = Object.freeze({
  ...AIR,
  dir: [-34, 34, 62],
  sun: { color: 0xffe9e2, intensity: 3.9 },
  hemi: { sky: 0x8fb4ee, ground: 0xc99a72, intensity: 1.9 },
  airDensity: 0.011,
  airMax: 0.5,
  rays: { color: 0xffb45e, gain: 0.9 },
  grade: { ...GRADE, lightTint: 0xfff5ea },
});

export const SUN_YARD = Object.freeze({
  ...AIR,
  dir: [70, 36, -26],
  sun: { color: 0xffe7cf, intensity: 3.7 },
  hemi: { sky: 0x8fb4ee, ground: 0xc99a72, intensity: 1.85 },
  airDensity: 0.006,
  airMax: 0.45,
  rays: { color: 0xffb45e, gain: 0.85 },
  grade: GRADE,
});

/* The two lights, set. */
export function paintSun({ sun, hemi }, look) {
  sun.color.set(look.sun.color);
  sun.intensity = look.sun.intensity;
  hemi.color.set(look.hemi.sky);
  hemi.groundColor.set(look.hemi.ground);
  hemi.intensity = look.hemi.intensity;
}

/*
 * The post chain, set. The ink pass calls everything past `uSkyDepth` the
 * sky, by its depth into the screen and not its distance, so at the edges of
 * a wide lens the dome itself, 500 m off, came in under the 420 m line and
 * was taken for land: nobody could see it until the rays asked which pixels
 * were sky. Nothing drawn here stands past 230 m but the dome and its clouds,
 * so the line is brought in to there.
 */
export function paintSunPost(pipeline, look) {
  const g = pipeline.grade.mat.uniforms;
  g.uShadowTint.value.set(look.grade.shadowTint);
  g.uLightTint.value.set(look.grade.lightTint);
  g.uSaturation.value = look.grade.saturation;
  g.uLift.value *= look.grade.lift;
  pipeline.ink.mat.uniforms.uSkyDepth.value *= 0.55;
}
