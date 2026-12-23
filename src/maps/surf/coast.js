/*
 * coast.js: a real coast's paint, and everything past it.
 *
 *   coastPaint(ground, look, opts)   the materials: `hill` for what a quad
 *                                    can reach, `away` for the mountains
 *   landMeshes(ground, mat, opts)    the ground itself, in squares
 *   farMesh(data, mat, low)          the land out to nine kilometres
 *   rimMesh(data, look, R)           what stands past that, as shapes
 *
 * THE LONG LENS. A mountain five kilometres off is part of what makes one of
 * these places itself, and the sky's dome stands at two. So past WARP metres
 * a corner is drawn along the same line of sight but nearer: the picture is
 * the same to the pixel and only the depth is squeezed. The sea is squeezed
 * by the same sum (./sea.js), so an island still stands in it.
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

import * as THREE from 'three';
import { VIEW_READS, landPaint } from '../downhill/land.js';
import { sheet, unpack } from './ground.js';

/* Where the squeeze starts, and how much room everything past it gets. */
export const WARP = 1200;
export const ROOM = 640;
/* Where the furthest shapes stand: past all of it and inside the dome. */
export const RIM = WARP + ROOM + 60;

const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
/* clip space of a place in the world, squeezed */
export const LONG_LENS = `
vec4 longLens( vec3 at ) {
  vec3 r = at - cameraPosition;
  float d = length( r );
  if ( d > ${f(WARP)} ) r *= ( ${f(WARP)} + ${f(ROOM)} * ( 1.0 - ${f(WARP)} / d ) ) / d;
  return projectionMatrix * viewMatrix * vec4( cameraPosition + r, 1.0 );
}
`;

/* The order of a coast's colours in the shader. */
const INKS = ['grassLit', 'grass', 'grassDeep', 'leafLit', 'leaf', 'leafDeep', 'fieldLit', 'field', 'sand', 'sandDeep', 'rockLit', 'rock', 'road', 'roadEdge'];
const FARS = ['low', 'lowDeep', 'leafLit', 'leaf', 'high', 'highDeep', 'rockLit', 'rock'];

/* The colours a coast has where its own `look` has none. */
export const LOOK = {
  near: {
    grassLit: 0x9db657, grass: 0x76a64c, grassDeep: 0x5a9448, leafLit: 0x5d9a62, leaf: 0x33705a, leafDeep: 0x234f49, fieldLit: 0xb0653f, field: 0x96502f, sand: 0xf0d9a6, sandDeep: 0xe2c48c, rockLit: 0x8d8478, rock: 0x776f72, road: 0xcfc6b8, roadEdge: 0xa89c88,
  },
  far: {
    low: 0x7ea85a, lowDeep: 0x5f8f50, leafLit: 0x4d8a5c, leaf: 0x2f6a58, high: 0x5d8a58, highDeep: 0x3f6c56, rockLit: 0x8d8478, rock: 0x6f6a72,
  },
  /* how steep before it is bare rock, and how high the sea keeps it wet */
  bare: 0.7,
  wet: 2.6,
  /* bands across a cliff: how thick one is in metres, and how strong */
  band: 7,
  banded: 0.35,
  /* the far land: where its woods start and end, its tops, and how steep
   * before those are rock */
  woods: [20, 700],
  tops: 900,
  crag: 1.3,
  /* how big its patches are */
  patch: 900,
};

const HILL = (I, low) => `
    float st = vDhAt.x + ( n1.r - 0.5 ) * 0.4 + ( n2.g - 0.5 ) * 0.2;
    float dist = distance( vDhP, cameraPosition );
    float hand = 1.0 - smoothstep( 40.0, 170.0, dist );
    float fine = mix( 0.5, n2.g, hand );
    vec4 cv = texture( uCover, ( vDhP.xz - uCoverAt.xy ) * uCoverAt.zw );
    /* no line on the map is a ruled one on the ground */
    float wob = ( n1.g - 0.5 ) * 0.34 + ( n2.r - 0.5 ) * 0.3;
    /* the grass: three greens in long drifts, deeper as it steepens */
    float drift = n1.g * 0.62 + n1.r * 0.2 + fine * 0.18 - 0.28 * clamp( vDhAt.x, 0.0, 1.0 );
    c = mix( uInk[ 2 ], uInk[ 1 ], dhE( drift - 0.34, 0.02 ) );
    c = mix( c, uInk[ 0 ], dhE( drift - 0.55, 0.02 ) );
    /* turned earth, its rows drawn where they are near enough to be seen */
    float till = dhE( cv.g - 0.5 + wob * 0.3, 0.02 );
    vec3 earth = dhTones( mix( uInk[ 7 ], uInk[ 6 ], dhE( n1.r - 0.48, 0.03 ) ), fine * 0.6 + n1.g * 0.4 );
    ${low ? '' : `float row = abs( fract( dot( vDhP.xz, uRow ) ) - 0.5 );
    earth *= 1.0 - 0.2 * dhE( row - 0.27, 0.03 ) * ( 1.0 - smoothstep( 90.0, 260.0, dist ) );`}
    c = mix( c, earth, till );
    /* the sand, its foot dark where the last wave was */
    float dry = dhE( cv.a - 0.74 + wob * 0.16, 0.02 );
    vec3 sand = dhTones( mix( uInk[ 8 ], uInk[ 9 ], dhE( n1.r - 0.5, 0.03 ) ), fine * 0.7 + n1.g * 0.3 );
    sand *= mix( vec3( 0.6, 0.65, 0.72 ), vec3( 1.0 ), dhE( vDhAt.y - uCoast.w - n1.g * 0.6, 0.04 ) );
    c = mix( c, sand, dry );
    /* a road, and the worn ground along it */
    float way = dhE( cv.b - 0.52 + wob * 0.08, 0.02 );
    float edge = dhE( cv.b - 0.3 + wob * 0.3, 0.02 );
    c = mix( c, uInk[ 13 ], edge * ( 1.0 - dry ) * ( 1.0 - till ) );
    c = mix( c, uInk[ 12 ] * ( 0.94 + 0.12 * fine ), way );
    /* the woods: a dark mass with a scalloped edge, its crowns lit */
    float crowns = abs( n2.r - 0.5 ) * 2.0;
    float wood = cv.r - 0.5 + wob * 0.55 - 0.14 * crowns + 0.05;
    float trees = dhE( wood, 0.012 ) * ( 1.0 - way );
    float tuft = mix( 0.62, n2.g + 0.25 * n2.r, 0.45 + 0.55 * hand ) + 0.5 * ( n1.g - 0.5 );
    vec3 leaf = mix( uInk[ 5 ], uInk[ 4 ], dhE( tuft - 0.56, 0.03 ) );
    leaf = mix( leaf, uInk[ 3 ], dhE( tuft + 0.1 * ( n1.r - 0.5 ) - 0.76, 0.03 ) );
    c *= 1.0 - 0.3 * ( 1.0 - trees ) * smoothstep( -0.1, 0.0, wood );
    c = mix( c, leaf, trees );
    /* rock, where it is too steep to hold anything and where it is bare */
    float up = max( st - uCoast.x - 0.5 * trees, ( 0.3 - cv.a ) * 3.0 + wob * 0.5 );
    float scree = dhE( up, 0.015 );
    float wall = dhE( st - uCoast.x - 0.35, 0.02 );
    vec3 rock = mix( dhTones( uInk[ 10 ], n2.g ), dhTones( uInk[ 11 ], n1.g * 0.5 + n2.r * 0.5 ), wall );
    float bed = fract( vDhAt.y * uBand.x + n1.r * 1.3 + n1.g * 0.6 );
    rock *= 1.0 - uBand.y * wall * dhE( bed - 0.58, 0.03 );
    rock *= 1.0 + 0.5 * uBand.y * wall * ( 1.0 - dhE( bed - 0.16, 0.03 ) );
    float wet = 1.0 - dhE( vDhAt.y - uCoast.y - n1.r * uCoast.y, 0.05 );
    rock *= mix( vec3( 1.0 ), vec3( 0.4, 0.46, 0.54 ), wet );
    c = mix( c, rock, scree );
    c *= 1.0 - 0.36 * scree * ( 1.0 - smoothstep( 0.0, 0.07, up ) );
    bool hard = up > 0.0;
    bool soft = dry > 0.5 || till > 0.5 || edge > 0.5;
    c = dhMark( c, uv, hard ? ${I.rock.at} : ( soft ? ${I.dirt.at} : ${I.grass.at} ), hard ? ${I.rock.k} : ${I.grass.k}, hard ? 0.95 * scree : ( soft ? 0.12 : ${I.grass.ink} * ( 1.0 - trees ) ) * hand, hard ? ${I.rock.far} : 0.0 );`;

const AWAY = () => `
    float st = vDhAt.x + ( n2.r - 0.5 ) * 0.5;
    float h = vDhAt.y + ( n1.g - 0.5 ) * 0.5 * uFarAt.y + ( n2.g - 0.5 ) * 0.2 * uFarAt.y;
    c = mix( uFar[ 1 ], uFar[ 0 ], dhE( n1.r * 0.6 + n2.g * 0.4 - 0.48, 0.03 ) );
    vec3 leaf = mix( uFar[ 3 ], uFar[ 2 ], dhE( n2.g * 0.6 + n1.g * 0.4 - 0.5 - 0.16 * clamp( vDhAt.x - 0.4, 0.0, 1.0 ), 0.03 ) );
    c = mix( c, leaf, dhE( max( h - uFarAt.x, ( vDhAt.x - 0.34 ) * 200.0 ), 3.0 ) );
    vec3 top = mix( uFar[ 5 ], uFar[ 4 ], dhE( n2.r - 0.48, 0.03 ) );
    c = mix( c, top, dhE( h - uFarAt.z, 6.0 ) );
    vec3 rock = mix( uFar[ 7 ], uFar[ 6 ], dhE( n2.g - 0.5, 0.03 ) );
    c = mix( c, rock, dhE( st - uFarAt.w, 0.04 ) );`;

/* The class map as four soft masks: woods, turned earth, roads, and sand
 * above the half with bare rock below it. */
function coverTexture(C, anisotropy) {
  const { nx, nz, k } = C;
  const d = new Uint8Array(nx * nz * 4);
  const one = [
    [0, 0, 0, 128], [255, 0, 0, 128], [0, 255, 0, 128], [0, 0, 0, 128], [0, 0, 255, 128], [0, 0, 0, 255], [0, 0, 0, 0], [0, 0, 255, 128],
  ];
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = (j * nx + i) * 4;
      for (let c = 0; c < 4; c += 1) {
        /* a road keeps its width, the rest are softened by their neighbours */
        if (c === 2) {
          const q = one[k[j * nx + i]][c];
          let near = 0;
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            near += one[k[Math.max(0, Math.min(nz - 1, j + b)) * nx + Math.max(0, Math.min(nx - 1, i + a))]][c];
          }
          d[o + c] = q * 0.8 + near * 0.05;
          continue;
        }
        let s = 0;
        for (let b = -1; b <= 1; b += 1) {
          for (let a = -1; a <= 1; a += 1) {
            s += one[k[Math.max(0, Math.min(nz - 1, j + b)) * nx + Math.max(0, Math.min(nx - 1, i + a))]][c];
          }
        }
        d[o + c] = s / 9;
      }
    }
  }
  const t = new THREE.DataTexture(d, nx, nz, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

const list = (names, own, base) => names.map((n) => new THREE.Color(own && own[n] !== undefined ? own[n] : base[n]));

/*
 * `look` is a coast's own of LOOK, and `sand` the height the sea wets a
 * beach to, `row` the way a field is ploughed (radians). Returns land.js's
 * { hill, away, dispose }.
 */
export function coastPaint(ground, look, { low, anisotropy = 1, sun }) {
  const L = { ...LOOK, ...look };
  const C = ground.kinds;
  const cover = coverTexture(C, anisotropy);
  const row = (L.row || 0.4);
  const paint = landPaint({
    id: 'coast',
    low,
    sun,
    anisotropy,
    own: {
      hill: { body: HILL, tint: L.shade || 0x5c5878, reads: VIEW_READS },
      away: {
        body: AWAY,
        tint: L.shade || 0x5c5878,
        reads: (l) => `vec2 far = vDhP.xz + uFarAt2.x * 0.14 * sin( vDhP.zx / ( uFarAt2.x * 0.41 ) );
    vec4 n1 = texture( uDhLand, far / uFarAt2.x );
    vec4 n2 = ${l ? 'n1.grba' : 'texture( uDhLand, far.yx / ( uFarAt2.x * 0.31 ) )'};`,
      },
    },
    head: `
uniform sampler2D uCover;
uniform vec4 uCoverAt;
uniform vec3 uInk[ ${INKS.length} ];
uniform vec3 uFar[ ${FARS.length} ];
uniform vec4 uCoast;
uniform vec4 uBand;
uniform vec4 uFarAt;
uniform vec4 uFarAt2;
uniform vec2 uRow;
`,
    vert: [LONG_LENS, '\n  gl_Position = longLens( vDhP );\n'],
    uniforms: {
      uCover: { value: cover },
      uCoverAt: { value: new THREE.Vector4(C.x0, C.z0, 1 / (C.nx * C.step), 1 / (C.nz * C.step)) },
      uInk: { value: list(INKS, L.near, LOOK.near) },
      uFar: { value: list(FARS, L.far, LOOK.far) },
      uCoast: { value: new THREE.Vector4(L.bare, L.wet, 0, L.sandWet === undefined ? 0.9 : L.sandWet) },
      uBand: { value: new THREE.Vector4(1 / L.band, L.banded, 0, 0) },
      uFarAt: { value: new THREE.Vector4(L.woods[0], L.woods[1] - L.woods[0], L.tops, L.crag) },
      uFarAt2: { value: new THREE.Vector4(L.patch, 0, 0, 0) },
      uRow: { value: new THREE.Vector2(Math.cos(row) / 3.4, Math.sin(row) / 3.4) },
    },
  });
  return {
    ...paint,
    look: L,
    dispose() {
      cover.dispose();
      paint.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* The meshes                                                          */
/* ------------------------------------------------------------------ */

const SIDE = 32;
const SKIRT = 1.6;

/* One square of a grid, every `s` corners, with a skirt under its edge so
 * that no crack shows where the next one is cut another way. */
function square(g, i0, j0, s, skip) {
  const i1 = Math.min(g.nx - 1, i0 + SIDE);
  const j1 = Math.min(g.nz - 1, j0 + SIDE);
  const cols = [];
  const rows = [];
  for (let i = i0; i < i1; i += s) {
    cols.push(i);
  }
  cols.push(i1);
  for (let j = j0; j < j1; j += s) {
    rows.push(j);
  }
  rows.push(j1);
  const n = cols.length;
  const pos = [];
  const nor = [];
  const at = [];
  const put = (i, j, drop) => {
    const h = g.H[j * g.nx + i];
    const [gx, gz] = g.slope(i, j, 1);
    const [wx, wz] = g.slope(i, j, 2);
    const l = Math.sqrt(gx * gx + gz * gz + 1);
    pos.push(g.x0 + i * g.step, h - drop, g.z0 + j * g.step);
    nor.push(-gx / l, 1 / l, -gz / l);
    at.push(Math.sqrt(wx * wx + wz * wz), h, 0, 0);
  };
  for (const j of rows) {
    for (const i of cols) {
      put(i, j, 0);
    }
  }
  const idx = [];
  const y = (o) => pos[o * 3 + 1];
  const like = (a, b) => nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2];
  const tri = (a, b, c) => {
    if (Math.max(y(a), y(b), y(c)) > -2.5) {
      idx.push(a, b, c);
    }
  };
  for (let q = 0; q + 1 < rows.length; q += 1) {
    for (let p = 0; p + 1 < n; p += 1) {
      if (skip && skip(g.x0 + (cols[p] + cols[p + 1]) * 0.5 * g.step, g.z0 + (rows[q] + rows[q + 1]) * 0.5 * g.step)) {
        continue;
      }
      const a = q * n + p;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      /* cut between the two corners that face most alike, so the edge of
       * the light runs along the cuts */
      if (like(a, d) >= like(b, c)) {
        tri(a, d, b);
        tri(a, c, d);
      } else {
        tri(a, c, b);
        tri(b, c, d);
      }
    }
  }
  if (!idx.length) {
    return null;
  }
  /* the skirt */
  const rim = [];
  for (let p = 0; p < n; p += 1) {
    rim.push([p, cols[p], rows[0]]);
  }
  for (let q = 1; q < rows.length; q += 1) {
    rim.push([q * n + n - 1, i1, rows[q]]);
  }
  for (let p = n - 2; p >= 0; p -= 1) {
    rim.push([(rows.length - 1) * n + p, cols[p], j1]);
  }
  for (let q = rows.length - 2; q >= 0; q -= 1) {
    rim.push([q * n, i0, rows[q]]);
  }
  let was = null;
  for (const [o, i, j] of rim) {
    const low = pos.length / 3;
    put(i, j, SKIRT);
    if (was) {
      idx.push(was[0], o, was[1], o, low, was[1]);
    }
    was = [o, low];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('dhAt', new THREE.Float32BufferAttribute(at, 4));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/* How far the square is from what every other corner of it would draw. */
function plain(g, i0, j0, most) {
  const i1 = Math.min(g.nx - 1, i0 + SIDE);
  const j1 = Math.min(g.nz - 1, j0 + SIDE);
  if ((i1 - i0) % 2 || (j1 - j0) % 2) {
    return false;
  }
  for (let j = j0; j <= j1; j += 1) {
    for (let i = i0; i <= i1; i += 1) {
      const a = i - (i - i0) % 2;
      const b = j - (j - j0) % 2;
      const c = Math.min(i1, a + 2);
      const d = Math.min(j1, b + 2);
      const u = (i - a) / 2;
      const v = (j - b) / 2;
      const h = g.H[b * g.nx + a] * (1 - u) * (1 - v) + g.H[b * g.nx + c] * u * (1 - v) + g.H[d * g.nx + a] * (1 - u) * v + g.H[d * g.nx + c] * u * v;
      if (Math.abs(h - g.H[j * g.nx + i]) > most) {
        return false;
      }
    }
  }
  return true;
}

export function landMeshes(ground, mat, { low = false, cast = true } = {}) {
  const group = new THREE.Group();
  group.name = 'land';
  let tris = 0;
  for (const g of ground.grids) {
    const near = g === ground.fine;
    const inside = near ? null : (x, z) => ground.fine.has(x, z);
    for (let j = 0; j + 1 < g.nz; j += SIDE) {
      for (let i = 0; i + 1 < g.nx; i += SIDE) {
        const geo = square(g, i, j, near && plain(g, i, j, low ? 0.4 : 0.16) ? 2 : 1, inside);
        if (!geo) {
          continue;
        }
        const m = new THREE.Mesh(geo, mat);
        m.name = 'hill';
        m.receiveShadow = true;
        m.castShadow = cast && near;
        m.renderOrder = 1;
        m.matrixAutoUpdate = false;
        group.add(m);
        tris += geo.index.count / 3;
      }
    }
  }
  group.userData.triangles = tris;
  return group;
}

/* The land out to the hills behind. Its corners under the near grids are
 * dropped below them, so the two meet and never cross. */
export function farMesh(data, ground, mat, low) {
  const d = data.far;
  if (!d) {
    return null;
  }
  const s = low ? 2 : 1;
  const H = sheet(d.h, d.nx, d.nz, d.unit);
  const nx = Math.floor((d.nx - 1) / s) + 1;
  const nz = Math.floor((d.nz - 1) / s) + 1;
  const st = d.step * s;
  const h = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * s * d.nx + Math.max(0, Math.min(nx - 1, i)) * s];
  const pos = new Float32Array(nx * nz * 3);
  const nor = new Float32Array(nx * nz * 3);
  const at = new Float32Array(nx * nz * 4);
  const dry = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = j * nx + i;
      const x = d.x0 + i * st;
      const z = d.z0 + j * st;
      const y = h(i, j);
      const gx = (Math.max(0, h(i + 1, j)) - Math.max(0, h(i - 1, j))) / (2 * st);
      const gz = (Math.max(0, h(i, j + 1)) - Math.max(0, h(i, j - 1))) / (2 * st);
      const l = Math.sqrt(gx * gx + gz * gz + 1);
      const under = ground.mid.has(x, z);
      dry[o] = y > 0 ? 1 : 0;
      pos.set([x, under ? ground.mid.at(x, z) - 24 : Math.max(-1, y), z], o * 3);
      nor.set([-gx / l, 1 / l, -gz / l], o * 3);
      at.set([Math.sqrt(gx * gx + gz * gz), Math.max(0, y), 0, 0], o * 4);
    }
  }
  const cells = [];
  for (let j = 0; j + 1 < nz; j += 1) {
    for (let i = 0; i + 1 < nx; i += 1) {
      const a = j * nx + i;
      if (dry[a] + dry[a + 1] + dry[a + nx] + dry[a + nx + 1] === 0) {
        continue;
      }
      const x = d.x0 + (i + 0.5) * st;
      const z = d.z0 + (j + 0.5) * st;
      const q = ground.mid;
      if (x - st / 2 > q.x0 && x + st / 2 < q.x1 && z - st / 2 > q.z0 && z + st / 2 < q.z1) {
        continue;
      }
      cells.push([Math.hypot(x, z), a]);
    }
  }
  /* the furthest first: where the squeezed depth cannot tell two ridges
   * apart, the nearer is drawn over the other */
  cells.sort((a, b) => b[0] - a[0]);
  const idx = [];
  for (const [, a] of cells) {
    const [b, c, e] = [a + 1, a + nx, a + nx + 1];
    if (Math.abs(pos[a * 3 + 1] - pos[e * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) {
      idx.push(a, e, b, a, c, e);
    } else {
      idx.push(a, c, b, b, c, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('dhAt', new THREE.BufferAttribute(at, 4));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mat);
  m.name = 'away';
  m.frustumCulled = false;
  m.renderOrder = 1;
  m.matrixAutoUpdate = false;
  return m;
}

/*
 * WHAT STANDS PAST THAT, in three rows of flat shapes: how high the land is
 * on every bearing, nearest first. They ride with the lens. `colours` is one
 * for each row; `lit` how much paler the side toward the sun is.
 */
export function rimMesh(data, colours, sun) {
  const rows = (data.rim || []).map((t) => {
    let v = 0;
    return unpack(t).map((q) => {
      v += q;
      return v / 8000;
    });
  });
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const way = Math.atan2(sun[2], sun[0]);
  for (let k = rows.length - 1; k >= 0; k -= 1) {
    const r = RIM + k * 8;
    const a = rows[k];
    const n = a.length;
    for (let i = 0; i < n; i += 1) {
      const u = a[i];
      const v = a[(i + 1) % n];
      if (u <= 0 && v <= 0) {
        continue;
      }
      const p0 = (i / n) * Math.PI * 2;
      const p1 = ((i + 1) / n) * Math.PI * 2;
      const at = (p, t) => [Math.cos(p) * r, t * r, Math.sin(p) * r];
      const foot = -0.03;
      /* a slope that faces the sun is a step paler, as a print has it */
      const face = (v - u) * Math.sin(way - p0);
      c.set(colours[k]);
      c.multiplyScalar(face > 0.0004 ? 1.07 : (face < -0.0004 ? 0.93 : 1));
      for (const q of [at(p0, foot), at(p0, u), at(p1, v), at(p0, foot), at(p1, v), at(p1, foot)]) {
        pos.push(...q);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  if (!pos.length) {
    return null;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  mesh.name = 'rim';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}
