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
 *   sharp     1 where High reads the drawn ground as plainly as Medium does.
 *             On a slant a sharper read is up to four, and where a map is one
 *             bare hillside with little to save on it, that is a slower frame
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

/*
 * The race field by day (./scene.js), whose own sky, fog and lights are its
 * own too, so what it wants of them is here with the rest: a clear late
 * afternoon, blue overhead where it was beige. The gates are what a pilot
 * looks for, so the haze is thin and starts far off, and the grass is kept a
 * step darker than anything standing on it.
 */
export const SUN_FIELD = Object.freeze({
  ...AIR,
  warm: 0xffcf94,
  cool: 0xa8cdf0,
  dir: [0.60, 0.40, 0.62],
  sun: { color: 0xffe2b8, intensity: 2.5 },
  hemi: { sky: 0x7ea8f0, ground: 0x8a7a58, intensity: 0.95 },
  airDensity: 0.0022,
  airMax: 0.4,
  sky: { horizon: 0xdfe9ee, high: 0x2f7fdc },
});

/*
 * Every other map built from a document, by the hour its author gave it
 * (TIMES in ../maps/built/looks.js), the sun kept on the side of the sky it
 * was on. Lower than it was at golden hour, for shadows with some reach; high
 * and white at noon, but off the zenith it stood near, because a sun straight
 * overhead lights roofs and leaves every wall the same.
 *
 * Dusk's sun is on the horizon and the light is the sky's, violet from above.
 * Overcast has no beam to speak of: a pale sun with a faint soft shadow, no
 * shafts and a grey air.
 */
const SUN_BY_TIME = {
  golden: {
    ...AIR,
    warm: 0xffc07c,
    dir: [-52, 38, 56],
    sun: { color: 0xffe7cf, intensity: 3.7 },
    hemi: { sky: 0x8fb4ee, ground: 0xc99a72, intensity: 1.85 },
    airDensity: 0.005,
    airMax: 0.36,
    airHorizon: 0.42,
    rays: { color: 0xffc07c, gain: 0.7 },
    /* Nearer white than the yard's: these maps are more sky than ground, and
     * a yellow light over the lot turned its blue to a grey green. */
    grade: { shadowTint: 0xaeb4ea, lightTint: 0xfff6ec, saturation: 1.15, lift: 0.93 },
  },
  noon: {
    warm: 0xffedcc,
    cool: 0xa9cdf2,
    airHorizon: 0.36,
    dir: [-46, 62, 52],
    sun: { color: 0xfff4e4, intensity: 3.6 },
    hemi: { sky: 0x9cc2f4, ground: 0xc4a888, intensity: 1.95 },
    airDensity: 0.004,
    airMax: 0.28,
    rays: { color: 0xffedcc, gain: 0.4 },
    grade: { shadowTint: 0xacb6e6, lightTint: 0xfffaf0, saturation: 1.14, lift: 0.9 },
  },
  dusk: {
    warm: 0xff9a52,
    cool: 0x6f78b8,
    airHorizon: 0.5,
    dir: [-86, 24, 38],
    sun: { color: 0xff9c4a, intensity: 3.4 },
    hemi: { sky: 0x6f7cd0, ground: 0x6a4e6c, intensity: 1.7 },
    airDensity: 0.005,
    airMax: 0.42,
    rays: { color: 0xff9a52, gain: 0.7 },
    grade: { shadowTint: 0x8783cc, lightTint: 0xffe6cc, saturation: 1.16, lift: 1 },
  },
  overcast: {
    warm: 0xe2dfe6,
    cool: 0xb9bdd2,
    airHorizon: 0.6,
    dir: [-30, 60, 40],
    sun: { color: 0xeeeaf2, intensity: 1.2 },
    hemi: { sky: 0xdcdef2, ground: 0xb3a59c, intensity: 2.6 },
    airDensity: 0.007,
    airMax: 0.5,
    rays: { color: 0xe2dfe6, gain: 0 },
    grade: { shadowTint: 0xb0aecc, lightTint: 0xf3f2f6, saturation: 1, lift: 1 },
  },
};

/*
 * Indoors there is no sky to be lit by and the walls are what the light comes
 * off, so where a map is mostly rooms the sky light is near white both ways
 * and a shadow is a shade and not a blue. The sun still comes in at the
 * windows, because the roof is what stops it.
 */
const ROOMS = { sky: 0xb9c8e6, ground: 0xc6bab4, intensity: 1.95 };

/* Snow under a warm sun goes the colour of custard. A whiter sun, a bluer
 * sky and the snow's own light coming back up. */
export const SUN_SNOW = Object.freeze({
  snow: true,
  warm: 0xffd9b0,
  sun: { color: 0xfff1e4, intensity: 3.2 },
  hemi: { sky: 0x93b8f6, ground: 0xb8bcd8, intensity: 1.8 },
  airMax: 0.32,
});

/* A map's hour, with whatever of it that map does its own way. */
export function sunLookOf(timeId, { indoor = false, own = null } = {}) {
  return Object.freeze({
    ...(SUN_BY_TIME[timeId] || SUN_BY_TIME.golden), ...(indoor ? { hemi: ROOMS } : null), ...own,
  });
}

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
 * were sky. Nothing drawn in the town or the yard stands past 230 m but the
 * dome and its clouds, so the line is brought in to there. A bigger map's
 * dome is further off by `radius`, and its line with it.
 */
export function paintSunPost(pipeline, look, radius = 500) {
  const g = pipeline.grade.mat.uniforms;
  g.uShadowTint.value.set(look.grade.shadowTint);
  g.uLightTint.value.set(look.grade.lightTint);
  g.uSaturation.value = look.grade.saturation;
  g.uLift.value *= look.grade.lift;
  pipeline.ink.mat.uniforms.uSkyDepth.value *= 0.55 * Math.min(1.8, radius / 500);
}
