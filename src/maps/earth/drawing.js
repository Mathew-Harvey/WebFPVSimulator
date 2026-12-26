/*
 * drawing.js: what the pen draws on the real world.
 *
 * A wall of one flat colour is a toy's wall, however well it is lit, and a
 * whole city of them was a table of plastic houses. Here every surface has
 * its marks: bricks, ribs of iron, rows of tiles, cracks, tufts, leaves, off
 * hand drawn tiles like the ones the new art style has (src/render/surfaces.js).
 *
 * What it costs: a byte of each vertex that was sent before with nothing in
 * it, and one read of one small texture a pixel. No vertex is added, no
 * draw, and nothing is kept but the texture.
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

import { LAYER as EVERY, SURFACES } from '../../render/surfaces.js';

const S = 512;
const drawn = (name) => SURFACES[EVERY[name]];

/*
 * THE WORLD'S OWN TILES, beside the ones it shares with every map. A street
 * here is seen from the air as often as from the ground and there are
 * thousands of them, so a wall is inked the way a page is: a few bricks here
 * and there and the rest left to the eye. A joint round every block of every
 * wall would be hatching by another name, and a crack in every wall a ruin.
 */
export const WORLD = [
  drawn('none'), drawn('concrete'), drawn('asphalt'), drawn('slab'), drawn('tile'),
  drawn('board'), drawn('dirt'), drawn('leaf'), drawn('bark'),

  /* Render: brushed in broad flats, rain off the sills, one old crack. */
  { name: 'stucco', m: 9, draw: (p) => {
    p.wash(26, 60, 170, 0.09);
    for (let i = 0; i < 14; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(26, 80), p.r(12, 34), i % 2 ? p.r(1.06, 1.13) : p.r(0.86, 0.94), 0.8);
    }
    for (let i = 0; i < 11; i += 1) {
      p.run(p.r(S), p.r(S), p.r(6, 18), p.r(70, 200), 0.78, 0.65);
    }
    p.crack(140, 90, 110, 1.9, 1.1);
    for (let i = 0; i < 3; i += 1) {
      p.chip(p.r(S), p.r(S), p.r(3, 5));
    }
  } },

  /* Cut stone: big quiet blocks, and a joint inked where the pen felt so. */
  { name: 'ashlar', m: 5.6, draw: (p) => {
    p.wash(24, 50, 150, 0.09);
    const h = S / 12;
    const b = S / 6;
    for (let i = 0; i < 12; i += 1) {
      for (let k = 0; k < 6; k += 1) {
        const u = p.r();
        const [x, y] = [(k + (i % 2) / 2) * b, i * h];
        if (u < 0.34) {
          p.set(u < 0.17 ? 0.92 : 1.1);
          const st = p.g.fillStyle;
          p.wrap(x, y, x + b, y + h, (g) => {
            g.fillStyle = st;
            g.fillRect(x, y, b, h);
          });
        }
        if (u < 0.4) {
          p.pen([[x + 3, y + h], [x + b * 0.5, y + h + p.r(-1, 1)], [x + b - 3, y + h]], 2.2, 0.56);
        }
        if (u > 0.12 && u < 0.4) {
          p.pen([[x + b, y + 3], [x + b, y + h]], 2.2, 0.56);
        }
      }
    }
    for (let i = 0; i < 5; i += 1) {
      p.run(p.r(S), Math.floor(p.r(12)) * h, p.r(10, 22), p.r(60, 150), 0.84, 0.5);
    }
  } },

  { name: 'brick', m: 3.4, draw: (p) => {
    p.wash(26, 50, 150, 0.1);
    const h = S / 18;
    const b = S / 8;
    for (let i = 0; i < 18; i += 1) {
      for (let k = 0; k < 8; k += 1) {
        const u = p.r();
        const [x, y] = [(k + (i % 2) / 2) * b, i * h];
        if (u < 0.4) {
          p.set(u < 0.22 ? 0.86 : 1.16);
          const st = p.g.fillStyle;
          p.wrap(x, y, x + b, y + h, (g) => {
            g.fillStyle = st;
            g.fillRect(x + 1, y + 1, b - 2, h - 2);
          });
        }
        if (u < 0.5) {
          p.pen([[x + 2, y + h], [x + b * 0.5, y + h + p.r(-1, 1)], [x + b - 2, y + h]], 2.8, 0.46);
          p.pen([[x + b, y + 1], [x + b, y + h]], 2.6, 0.46);
        }
      }
    }
    for (let i = 0; i < 5; i += 1) {
      p.run(p.r(S), p.r(S), p.r(12, 26), p.r(80, 190), 0.84, 0.5);
    }
  } },

  /* Ribbed iron: a rib every hand's breadth, a lap across, rust under it. */
  { name: 'ribbed', m: 3.6, draw: (p) => {
    p.wash(20, 60, 160, 0.07);
    const n = 12;
    const w = S / n;
    for (let k = 0; k < n; k += 1) {
      p.set(1.14);
      p.g.fillRect(k * w + w * 0.18, 0, w * 0.26, S);
      p.set(0.84);
      p.g.fillRect(k * w + w * 0.78, 0, w * 0.22, S);
      p.joint(k * w, 0, k * w, S, 2.4, 0.6);
    }
    p.joint(0, 140, S, 140, 4, 0.42);
    p.set(1.16);
    p.g.fillRect(0, 143, S, 4);
    for (let i = 0; i < 6; i += 1) {
      p.run(p.r(S), 146, p.r(14, 34), p.r(60, 200), 0.78, 0.55);
    }
    for (let i = 0; i < 5; i += 1) {
      p.chip(p.r(S), 132 + p.r(-6, 6), p.r(4, 8));
    }
  } },

  /* Rock: broken faces, each its own tone, and the pen in the breaks. */
  { name: 'rock', m: 26, draw: (p) => {
    p.wash(30, 60, 180, 0.12);
    for (let i = 0; i < 26; i += 1) {
      const [x, y, r] = [p.r(S), p.r(S), p.r(26, 80)];
      p.patch(x + 3, y + 5, r, r * 0.7, 0.72, 0.8, 7, 0.4);
      p.patch(x, y, r, r * 0.66, i % 3 ? 1.12 : 0.92, 0.95, 7, 0.4);
    }
    for (let i = 0; i < 16; i += 1) {
      const [x, y, l] = [p.r(S), p.r(S), p.r(50, 150)];
      const a = 1.2 + p.r(-0.5, 0.5);
      p.pen([[x, y], [x + Math.cos(a) * l * 0.4 + p.r(-9, 9), y + Math.sin(a) * l * 0.4], [x + Math.cos(a) * l * 0.7 + p.r(-9, 9), y + Math.sin(a) * l * 0.7], [x + Math.cos(a) * l, y + Math.sin(a) * l]], p.r(3, 6), 0.4);
    }
  } },

  /* Open grass from the air: broad pools of two greens with a cut edge, and
   * tussocks in drifts, not spread like a carpet's. */
  { name: 'turf', m: 21, draw: (p) => {
    p.wash(20, 80, 200, 0.1);
    for (let i = 0; i < 20; i += 1) {
      p.patch(p.r(S), p.r(S), p.r(40, 96), p.r(34, 76), i % 2 ? 0.88 : 1.12, 0.85, 19, 0.45);
    }
    for (let i = 0; i < 16; i += 1) {
      const [cx, cy] = [p.r(S), p.r(S)];
      for (let j = 0; j < 7; j += 1) {
        const [x, y, h] = [cx + p.r(-46, 46), cy + p.r(-22, 22), p.r(6, 11)];
        p.patch(x, y, h * 0.8, h * 0.45, j % 4 ? 0.74 : 1.26, 0.9, 5, 0.5);
        p.patch(x - 1, y - h * 0.3, h * 0.45, h * 0.3, j % 4 ? 0.9 : 1.34, 0.9, 5, 0.5);
      }
    }
  } },

  /* Sand and snow: long soft swells with the wind's edge on them. */
  { name: 'sand', m: 34, draw: (p) => {
    p.wash(20, 90, 220, 0.07);
    for (let i = 0; i < 9; i += 1) {
      const [x, y, r] = [p.r(S), p.r(S), p.r(90, 170)];
      p.patch(x, y + r * 0.1, r, r * 0.4, 0.955, 0.8, 23, 0.4);
      p.patch(x + p.r(-20, 20), y, r * 0.96, r * 0.36, 1.03, 0.8, 23, 0.4);
    }
    /* the wind's edges, thin and long */
    for (let i = 0; i < 9; i += 1) {
      const [x, y, l] = [p.r(S), p.r(S), p.r(60, 140)];
      p.pen([[x, y], [x + l * 0.35, y - p.r(5, 12)], [x + l * 0.7, y - p.r(2, 9)], [x + l, y + p.r(2, 8)]], 3, 0.84);
    }
  } },
];
/* The same two drawn nearer and further: a boulder's face and a whole wood
 * seen from the next valley. */
WORLD.push({ ...WORLD.find((s) => s.name === 'rock'), name: 'boulder', m: 6 }, { ...drawn('leaf'), name: 'canopy', m: 15 });
const LAYER = Object.fromEntries(WORLD.map((s, i) => [s.name, i]));

/* Laid on from straight above, from the east or from the south: the land by
 * the first, and what is round by whichever its facet is nearest. Anything
 * else is laid on along its own face. */
export const AS_PLAN = 128;
const [AS_EAST, AS_SOUTH] = [64, 192];
export function wayOf(x, y, z) {
  const [a, b, c] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  return b > a && b > c ? AS_PLAN : a > c ? AS_EAST : AS_SOUTH;
}

/* By the paint: [on a wall, on a slope, on the flat]. */
const wall = (w) => [w, 'ribbed', 'slab'];
const ON = {};
const say = (names, ...by) => names.split(' ').forEach((n) => {
  ON[`ew${n}`] = (by.length === 1 ? [by[0], by[0], by[0]] : by).map((t) => LAYER[t]);
});
say('White Ivory Cream Yellow Buff Blush Pink Blue Mint Olive Sky', ...wall('stucco'));
say('Mud', 'stucco', 'boulder', 'slab');
say('SandWall', 'stucco', 'stucco', 'slab');
say('Stone', 'ashlar', 'tile', 'slab');
say('Grey', 'concrete', 'ribbed', 'slab');
say('Red Orange Plum Brown', 'brick', 'tile', 'slab');
say('Clay', 'brick', 'tile', 'slab');
say('Timber', 'board');
say('Green', 'stucco', 'ribbed', 'slab');
say('IronRoof RedRoof GreenRoof', 'ribbed', 'ribbed', 'slab');
say('Tile Slate BlueTile Turquoise', 'stucco', 'tile', 'slab');
say('Sand Snow', 'sand');
say('Kerb', 'none');
say('Pave Path', 'slab');
say('Road Asphalt', 'asphalt');
say('Grass Meadow Turf Crop CropPale CropDeep Wheat Stubble', 'turf');
say('Earth Soil Scrub Cinder', 'dirt');
say('Rock Cliff', 'rock');
say('Leaf LeafDeep LeafGold Pine Gum Blossom', 'leaf');
say('Bark Pale', 'bark');

/* `big` is the land and the far woods. */
export function drawnOn(mat, up, big) {
  const by = ON[mat];
  const k = by ? by[up > 0.93 ? 2 : up > 0.2 ? 1 : 0] : LAYER.none;
  return k === LAYER.rock && !big ? LAYER.boulder : k === LAYER.leaf && big ? LAYER.canopy : k;
}

/* The vertex's part: where on its tile it is. The byte comes as the colour's
 * fourth, which three.js has always declared for it (USE_COLOR_ALPHA). */
export const DRAWN_VERT_HEAD = `
varying vec2 vDrawnAt;
const float DRAWN_M[${WORLD.length}] = float[${WORLD.length}](${WORLD.map((s) => (1 / s.m).toFixed(5)).join(', ')});`;
export const DRAWN_VERT = `
#ifdef USE_COLOR_ALPHA
  {
    float k = floor( color.a * 255.0 + 0.5 );
    vec3 p = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
    float f = length( normal.xz );
    if ( k > 191.5 ) {
      vDrawnAt = p.xy;
    } else if ( k > 127.5 || ( k < 63.5 && f < 0.3 ) ) {
      vDrawnAt = p.xz;
    } else if ( k > 63.5 ) {
      vDrawnAt = p.zy;
    } else {
      vDrawnAt = vec2( p.z * normal.x - p.x * normal.z, p.y ) / f;
    }
    vDrawnAt *= DRAWN_M[ int( mod( k, 64.0 ) ) ];
  }
#endif`;
/* And the pixel's: ink a little blue, a chip a little warm, on the paint
 * that is there, as in src/render/drawn.js. */
export const DRAWN_FRAG_HEAD = `
uniform mediump sampler2DArray uDrawnTile;
varying vec2 vDrawnAt;`;
export const DRAWN_FRAG = `
#ifdef USE_COLOR_ALPHA
  float drawnK = mod( floor( vColor.a * 255.0 + 0.5 ), 64.0 );
  float drawnV = texture( uDrawnTile, vec3( vDrawnAt, drawnK ), -0.5 ).r;
  diffuseColor.rgb *= drawnV * vec3( 2.024, 2.008, 1.828 ) + vec3( -0.016, 0.0, 0.082 );
#endif`;
/* The line between lit and shaded breaks leaf by leaf: a pale leaf leans to
 * the sun and a deep one away. */
export const DRAWN_NORMAL = `
#if defined( USE_COLOR_ALPHA ) && NUM_DIR_LIGHTS > 0
  if ( drawnK == ${LAYER.leaf}.0 || drawnK == ${LAYER.canopy}.0 ) {
    normal = normalize( normal + directionalLights[ 0 ].direction * ( drawnV * 2.0 - 1.0 ) * 1.3 );
  }
#endif`;
