/*
 * crowd.js: the people beside both downhill courses, drawn. The town and
 * the mountain say where somebody stands (B.people, ./build.js); this draws
 * the ones near the camera, faced to the line and cheering.
 *
 * A PERSON IS DRAWN ROUND: legs, a body, arms with hands and a head with
 * hair or a cap, swept and rounded (./shape.js), in six poses. The poses
 * are six instanced meshes, close and far, so a crowd is a dozen draw calls
 * however big it is, and a shirt, trousers, hair and skin are picked an instance at a time
 * from a hash of where the person stands.
 *
 * THEY MOVE ON THREES, twelve poses a second, as a drawn crowd does: a
 * bounce, a sway and arms that go up and down, faster and higher the nearer
 * a rider is. It is a few multiplies a person for the people within reach
 * and nothing for the rest, on a clock of its own that never reaches the
 * physics. Everybody's solid is the box or the capsule the builder put where
 * they stand, which does not move.
 *
 * For the latency rule: six draw calls at most, at most MAX people in reach
 * (on Low MAX_LOW, each a few hundred triangles, because a person who is
 * solid has to be seen), and nothing at all on the frames between two
 * poses. No shadow is cast.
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
import { cel } from '../city/vendored/core/toon.js';
import { Parts, block } from './shape.js';

const MAX = 320;
const MAX_LOW = 70;
const CLOSE = 13;
const TICK_MS = 83;

/* Colours that stand for "this person's own", read by the shader. */
const SHIRT = 0xffffff;
const PANTS = 0x0000ff;
const HAIR = 0x00ff00;
const SKIN = 0xff0000;
const SHOE = 0x2a2a34;
const PHONE = 0x20222c;
const BELL = 0xe0a63c;

const SHIRTS = [0xf07a2a, 0x26346a, 0x2aa49a, 0xf4cc3a, 0xf6f0e2, 0x9ad43a, 0x7a4ab8, 0xd23c3a, 0xf6a8bc, 0x3a8acb].map((h) => new THREE.Color(h));

/* One person, feet at the origin, facing +x, 1.72 m tall. */
function person(pose, lite) {
  const P = new Parts();
  if (lite) {
    /* the same person in a few hundred triangles, for further off and for
     * Low: no face */
    const tube = P.tube.bind(P);
    P.tube = (hex, pts, rad, opts) => {
      const small = typeof rad === 'number' ? rad < 0.03 && !(opts && opts.keep) : false;
      if (!small) {
        tube(hex, pts, rad, { ...opts, round: typeof rad !== 'number' && Math.max(...rad) > 0.09 ? 10 : 6, along: pts.length - 1, caps: 1 });
      }
    };
  }
  const o = { round: 9 };
  for (const s of [-1, 1]) {
    const z = s * 0.1;
    P.tube(SHOE, [[-0.05, 0.05, z], [0.13, 0.045, z * 1.15]], [0.055, 0.045], { ...o, along: 2, flat: 0.8 });
    P.tube(PANTS, [[0, 0.07, z], [0.012, 0.44, z * 0.92], [0, 0.82, z * 0.66]], [0.055, 0.068, 0.07], { ...o, along: 4 });
  }
  const lean = pose.lean || 0;
  const at = (x, y, z) => [x + lean * (y - 0.85), y, z];
  P.tube(PANTS, [at(0, 0.8, 0), at(0, 0.92, 0)], [0.118, 0.122], { ...o, round: 12, along: 1, flat: 0.72 });
  /* the hem stands clear of the legs all round, at six sides as at
   * fourteen, or a leg comes through it and it reads as torn */
  P.tube(SHIRT, [at(0, 0.78, 0), at(0.012, 1.08, 0), at(0.0, 1.32, 0), at(-0.006, 1.42, 0)], [0.182, 0.164, 0.17, 0.1], { round: 14, along: 6, flat: 0.72 });
  P.tube(SKIN, [at(0, 1.42, 0), at(0.01, 1.5, 0)], [0.05, 0.048], { ...o, along: 1 });
  const hx = 0.015 + lean * 0.75;
  P.tube(SKIN, [[hx, 1.535, 0], [hx + 0.008, 1.66, 0]], [0.088, 0.096], { round: 14, along: 3 });
  if (pose.cap) {
    P.tube(HAIR, [[hx - 0.012, 1.645, 0], [hx - 0.012, 1.715, 0]], [0.108, 0.09], { round: 14, along: 2 });
    P.tube(HAIR, [[hx + 0.05, 1.667, 0], [hx + 0.185, 1.65, 0]], [0.07, 0.055], { ...o, along: 2, flat: 0.18 });
  } else {
    P.tube(HAIR, [[hx - 0.03, 1.56, 0], [hx - 0.028, 1.68, 0], [hx + 0.004, 1.735, 0]], [0.088, 0.112, 0.085], { round: 14, along: 4 });
    P.tube(HAIR, [[hx + 0.07, 1.7, -0.05], [hx + 0.088, 1.705, 0.045]], [0.036, 0.03], { ...o, along: 2 });
  }
  /* the eyes, the brows and a shut mouth are the shader's (FACE, below) */
  if (pose.shout) {
    P.tube(0x8a2c34, [[hx + 0.088, 1.572, 0], [hx + 0.096, 1.572, 0]], 0.022, { round: 8, along: 1 });
  }
  pose.arms.forEach((a, i) => {
    const s = i ? 1 : -1;
    const sh = at(0, 1.36, s * 0.175);
    const el = at(a.e[0], a.e[1], s * a.e[2]);
    const ha = at(a.h[0], a.h[1], s * a.h[2]);
    P.tube(SHIRT, [sh, [(sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, (sh[2] + el[2]) / 2 + s * 0.008], el], [0.062, 0.055, 0.048], { ...o, along: 4 });
    P.tube(SKIN, [el, ha], [0.042, 0.034], { ...o, along: 2 });
    P.tube(SKIN, [ha, [ha[0] + (ha[0] - el[0]) * 0.22, ha[1] + (ha[1] - el[1]) * 0.22, ha[2] + (ha[2] - el[2]) * 0.22]], [0.045, 0.034], { ...o, along: 2 });
    if (a.hold === 'phone') {
      P.tube(PHONE, [[ha[0] + 0.05, ha[1] - 0.01, ha[2] - 0.05], [ha[0] + 0.05, ha[1] + 0.12, ha[2] - 0.05]], 0.05, { round: 4, along: 1, flat: 0.25 });
    } else if (a.hold === 'bell') {
      P.tube(BELL, [[ha[0], ha[1] + 0.05, ha[2]], [ha[0], ha[1] + 0.19, ha[2]]], [0.035, 0.075], { round: 10, along: 2 });
    } else if (a.hold === 'flag') {
      /* the pole, and the flag hung from it as three boards of a wave */
      P.tube(SHOE, [[ha[0], ha[1] - 0.08, ha[2]], [ha[0], ha[1] + 0.62, ha[2]]], 0.013, { round: 6, along: 1, keep: true });
      for (let k = 0; k < 3; k += 1) {
        P.add(block(0.16, 0.28 - 0.02 * k, 0.012, 0.003, SHIRT), [ha[0] - 0.075 - 0.145 * k, ha[1] + 0.46 - 0.012 * k, ha[2] + (k === 1 ? 0 : 0.018)], [0, k === 1 ? 0.24 : -0.24, 0]);
      }
    }
  });
  return P.bake();
}

const down = { e: [-0.03, 1.12, 0.225], h: [0.05, 0.9, 0.225] };
const POSES = [
  { arms: [down, { e: [0.04, 1.12, 0.21], h: [0.16, 1.02, 0.1] }] },
  { shout: true, cap: true, arms: [{ e: [0.02, 1.52, 0.29], h: [0.03, 1.78, 0.25] }, { e: [0.02, 1.52, 0.29], h: [0.03, 1.79, 0.25] }] },
  { arms: [down, { e: [0.12, 1.36, 0.23], h: [0.27, 1.55, 0.14], hold: 'phone' }] },
  { shout: true, arms: [{ e: [0.13, 1.17, 0.2], h: [0.27, 1.27, 0.05] }, { e: [0.13, 1.17, 0.2], h: [0.27, 1.27, 0.05] }], lean: 0.06 },
  { shout: true, cap: true, arms: [{ e: [0.1, 1.12, 0.24], h: [0.24, 1.0, 0.2] }, { e: [0.05, 1.5, 0.27], h: [0.1, 1.74, 0.22], hold: 'bell' }], lean: 0.12 },
  { shout: true, arms: [down, { e: [0.04, 1.53, 0.26], h: [0.06, 1.8, 0.24], hold: 'flag' }] },
];

const DECL = `
vec3 dhPick( vec3 c, vec3 own, float h ) {
  if ( c.r > 0.98 && c.g > 0.98 && c.b > 0.98 ) return own;
  if ( c.b > 0.98 && c.r < 0.02 ) return h < 0.4 ? vec3( 0.03, 0.045, 0.11 ) : ( h < 0.7 ? vec3( 0.29, 0.22, 0.14 ) : vec3( 0.05, 0.05, 0.06 ) );
  if ( c.g > 0.98 && c.r < 0.02 ) { float k = fract( h * 7.0 ); return k < 0.4 ? vec3( 0.018, 0.015, 0.022 ) : ( k < 0.65 ? vec3( 0.13, 0.05, 0.02 ) : ( k < 0.85 ? vec3( 0.5, 0.09, 0.07 ) : vec3( 0.72, 0.5, 0.16 ) ) ); }
  if ( c.r > 0.98 && c.g < 0.02 ) { float k = fract( h * 13.0 ); return k < 0.55 ? vec3( 0.84, 0.55, 0.36 ) : ( k < 0.8 ? vec3( 0.61, 0.33, 0.18 ) : vec3( 0.26, 0.12, 0.07 ) ); }
  return c;
}
`;

/*
 * THE FACE AND THE CLOTHES, a pixel at a time, off where the pixel is on the
 * person: two eyes with a light in them, brows, a mouth, a flush on the
 * cheek; a stripe, a band, an open jacket or a number on the shirt, the
 * hem and the collar turned, folds in the trousers, a shine on the hair. It
 * is no triangle, and it is why a hundred people are not one mannequin.
 */
const LOOK = `
  if ( vDhWho > 0.5 && vDhWho < 1.5 ) {
    /* the shirt */
    float k = fract( vDhOwn * 17.0 );
    vec3 c = diffuseColor.rgb;
    vec3 two = dot( c, vec3( 0.33 ) ) > 0.42 ? c * vec3( 0.22, 0.26, 0.42 ) : mix( c, vec3( 1.0, 0.95, 0.84 ), 0.82 );
    float front = step( 0.0, vDhL.x );
    float body = 1.0 - smoothstep( 0.168, 0.176, abs( vDhL.z ) );
    if ( k < 0.2 ) c = mix( c, two, dhAt( fract( vDhL.y * 8.5 ) - 0.55 ) );
    else if ( k < 0.36 ) c = mix( c, two, dhAt( vDhL.y - 1.13 ) * dhAt( 1.24 - vDhL.y ) );
    else if ( k < 0.54 ) c = mix( c, vec3( 0.86, 0.82, 0.74 ), front * dhAt( 0.05 - abs( vDhL.z ) ) * body );
    else if ( k < 0.68 ) c = mix( two, c, body );
    else if ( k < 0.82 ) c = mix( c, two, dhAt( 0.062 - length( vec2( vDhL.z, vDhL.y - 1.2 ) ) ) - dhAt( 0.034 - length( vec2( vDhL.z, vDhL.y - 1.2 ) ) ) * front );
    c *= 1.0 - 0.28 * body * ( 1.0 - dhAt( vDhL.y - 0.815 ) ) - 0.25 * dhAt( vDhL.y - 1.39 ) * body;
    diffuseColor.rgb = c;
  } else if ( vDhWho > 1.5 && vDhWho < 2.5 && vDhL.y > 1.5 ) {
    /* the face */
    vec2 p = vec2( abs( vDhL.z ), vDhL.y );
    float front = step( 0.045, vDhL.x - vDhHx );
    vec3 c = diffuseColor.rgb;
    c = mix( c, c * vec3( 1.12, 0.62, 0.52 ), 0.55 * front * dhAt( 0.016 - length( ( p - vec2( 0.056, 1.592 ) ) * vec2( 1.0, 1.4 ) ) ) );
    c = mix( c, vec3( 0.95, 0.92, 0.88 ), front * dhAt( 0.0168 - length( ( p - vec2( 0.035, 1.627 ) ) * vec2( 1.0, 0.82 ) ) ) );
    float eye = dhAt( 0.0105 - length( ( p - vec2( 0.033, 1.626 ) ) * vec2( 1.0, 0.72 ) ) );
    float spark = dhAt( 0.0046 - length( vec2( vDhL.z - sign( vDhL.z ) * 0.034 - 0.004, vDhL.y - 1.6325 ) ) );
    float brow = dhAt( 0.0042 - abs( p.y - 1.659 + ( p.x - 0.034 ) * ( p.x - 0.034 ) * 9.0 ) ) * dhAt( 0.019 - abs( p.x - 0.036 ) );
    float smile = dhAt( 0.0034 - abs( p.y - 1.568 - p.x * p.x * 14.0 ) ) * dhAt( 0.03 - p.x );
    c = mix( c, vec3( 0.03, 0.02, 0.03 ), front * max( eye, max( brow * 0.85, smile * 0.8 ) ) );
    c = mix( c, vec3( 1.0 ), front * spark );
    diffuseColor.rgb = c;
  } else if ( vDhWho > 2.5 && vDhWho < 3.5 ) {
    /* trousers: a fold behind the knee and a turned hem */
    diffuseColor.rgb *= 1.0 - 0.3 * dhAt( 0.006 - abs( vDhL.y - 0.45 - vDhL.x * 0.5 ) ) - 0.25 * dhAt( 0.13 - vDhL.y );
  } else if ( vDhWho > 3.5 ) {
    /* hair, or a cap: the light round the crown */
    diffuseColor.rgb += ( diffuseColor.rgb * 0.7 + 0.035 ) * dhAt( 0.008 - abs( vDhL.y - 1.692 - 0.012 * sin( vDhL.z * 60.0 ) ) );
  }
`;

/*
 * `people` is [{ x, y, z, cheer }], `course` the line they watch. Returns
 * { group, frame(eye, riders, now), stats(), dispose() }: `riders` a list of
 * { on, x, z } the crowd warms to.
 */
export function buildCrowd(people, course, low = false) {
  const most = low ? MAX_LOW : MAX;
  const reach = low ? 2 : 4;
  const group = new THREE.Group();
  group.name = 'crowd';
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function dhCrowd(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${DECL}
varying vec3 vDhL;
flat varying float vDhWho;
flat varying float vDhOwn;
flat varying float vDhHx;`)
      .replace('#include <color_vertex>', `
        vDhL = position;
        vDhOwn = 0.0;
        vDhHx = 0.015;
        vDhWho = color.r > 0.98 && color.g > 0.98 ? 1.0 : ( color.r > 0.98 && color.g < 0.02 ? 2.0 : ( color.b > 0.98 && color.r < 0.02 ? 3.0 : ( color.g > 0.98 && color.r < 0.02 ? 4.0 : 0.0 ) ) );
        #ifdef USE_INSTANCING
          vDhOwn = fract( instanceMatrix[ 3 ].x * 3.17 + instanceMatrix[ 3 ].z * 5.71 );
        #endif
        vColor = vec3( 1.0 );
        #ifdef USE_INSTANCING_COLOR
          vColor = dhPick( color, instanceColor, fract( instanceMatrix[ 3 ].x * 3.17 + instanceMatrix[ 3 ].z * 5.71 ) );
        #else
          vColor = color;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDhL;
flat varying float vDhWho;
flat varying float vDhOwn;
flat varying float vDhHx;
float dhAt( float v ) { float w = max( fwidth( v ), 1e-4 ) * 0.7; return smoothstep( -w, w, v ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>${LOOK}`);
  };
  mat.customProgramCacheKey = () => 'dhCrowd';

  /* the first six are drawn whole and stand close, the rest are the light
   * ones, past CLOSE; Low has only those */
  const geos = low ? POSES.map((p) => person(p, true)) : [...POSES.map((p) => person(p, false)), ...POSES.map((p) => person(p, true))];
  const far = low ? 0 : POSES.length;
  const meshes = geos.map((g, k) => {
    const m = new THREE.InstancedMesh(g, mat, most);
    m.name = `crowd:${k}`;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);
    return m;
  });

  /* everybody's own: which way they face, their shirt, size and temper */
  const hash = (a, b, c) => {
    const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
    return v - Math.floor(v);
  };
  const list = people.map((p) => {
    let best = Infinity;
    let face = 0;
    for (const q of course.points) {
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        /* a little up the course, where the next rider comes from */
        face = Math.atan2(-(dz - q.hz * 1.6), dx - q.hx * 1.6);
      }
    }
    const h = hash(p.x, p.z, 1);
    return {
      ...p, face: face + (hash(p.x, p.z, 2) - 0.5) * 0.5, h, size: 0.9 + 0.17 * hash(p.x, p.z, 3), shirt: SHIRTS[Math.floor(hash(p.x, p.z, 4) * SHIRTS.length) % SHIRTS.length], pose: Math.floor(hash(p.x, p.z, 5) * 6),
    };
  });
  /* filed by 16 m squares, so the people near the camera are a few lists */
  const CELL = 16;
  const cells = new Map();
  for (const p of list) {
    const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    if (!cells.has(k)) {
      cells.set(k, []);
    }
    cells.get(k).push(p);
  }
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  const POS = new THREE.Vector3();
  const SC = new THREE.Vector3();
  const near = [];
  const counts = new Array(meshes.length).fill(0);
  let last = -Infinity;
  let shown = 0;
  return {
    group,
    list,
    frame(eye, riders, now) {
      if (now - last < TICK_MS && now >= last) {
        return;
      }
      last = now;
      const t = now / 1000;
      near.length = 0;
      const ci = Math.floor(eye.x / CELL);
      const cj = Math.floor(eye.z / CELL);
      /* nearest squares first, so the cap drops the far ones */
      for (let ring = 0; ring <= reach && near.length < most; ring += 1) {
        for (let i = -ring; i <= ring; i += 1) {
          for (let j = -ring; j <= ring; j += 1) {
            if (Math.max(Math.abs(i), Math.abs(j)) !== ring) {
              continue;
            }
            const c = cells.get(`${ci + i},${cj + j}`);
            if (c) {
              for (let k = 0; k < c.length && near.length < most; k += 1) {
                near.push(c[k]);
              }
            }
          }
        }
      }
      counts.fill(0);
      for (const p of near) {
        let heat = 0.18;
        for (let k = 0; k < riders.length; k += 1) {
          const r = riders[k];
          if (r.on) {
            const dx = r.x - p.x;
            const dz = r.z - p.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < 900) {
              heat = Math.max(heat, 1 - d2 / 1100);
            }
          }
        }
        const ph = p.h * 40;
        const beat = Math.sin(t * (7 + 4 * p.h) + ph);
        const jump = (p.cheer || heat > 0.45 ? 1 : 0.15) * heat * 0.2 * (beat > 0 ? beat : 0);
        /* a pose changes with the beat: arms up on the jump */
        let pose = p.pose;
        if (heat > 0.4 && pose !== 2) {
          pose = beat > -0.2 ? (p.pose === 0 ? 1 : p.pose) : (p.pose === 1 ? 3 : p.pose);
        } else if (heat <= 0.4 && (pose === 1 || pose === 5) && p.h > 0.35) {
          pose = 0;
        }
        const ex = p.x - eye.x;
        const ez = p.z - eye.z;
        if (ex * ex + ez * ez > CLOSE * CLOSE) {
          pose += far;
        }
        const m = meshes[pose];
        const at = counts[pose];
        counts[pose] += 1;
        E.set(0, p.face, Math.sin(t * 2.1 + ph) * 0.03 + beat * 0.035 * heat);
        Q.setFromEuler(E);
        SC.set(p.size, p.size * (1 + (jump > 0.02 ? 0.03 : -0.015 * heat)), p.size);
        M.compose(POS.set(p.x, p.y + jump, p.z), Q, SC);
        m.setMatrixAt(at, M);
        m.setColorAt(at, p.shirt);
      }
      shown = near.length;
      for (let k = 0; k < meshes.length; k += 1) {
        const m = meshes[k];
        m.count = counts[k];
        m.visible = counts[k] > 0;
        if (counts[k]) {
          m.instanceMatrix.needsUpdate = true;
          m.instanceColor.needsUpdate = true;
        }
      }
    },
    stats: () => ({ people: list.length, shown, triangles: geos.map((g) => (g.index ? g.index.count : g.attributes.position.count) / 3) }),
    dispose() {
      for (const g of geos) {
        g.dispose();
      }
      for (const m of meshes) {
        m.dispose();
      }
      mat.dispose();
      group.removeFromParent();
    },
  };
}
