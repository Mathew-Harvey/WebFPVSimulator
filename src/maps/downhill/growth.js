/*
 * growth.js: what grows on the two downhill maps, tufts of grass, ferns and
 * flowers, thick along the trail's edges where a wheel or a lens goes past
 * them, and thinner up the hill.
 *
 * Only what is near the camera is drawn: the plants are filed by eight metre
 * squares, and when the camera has moved a few metres the squares round it
 * are copied into one instance buffer a kind, so a hillside of twenty
 * thousand plants is three draw calls. A plant grows out of the ground over
 * the last few metres of the reach, so none of them pops in. They lean in a
 * breeze that runs across the hill, in the vertex shader, and they are lit
 * as the ground they stand on is, which is what makes grass read as a sward
 * and not as a box of green knives.
 *
 * Drawn only: a wheel or a quad goes through grass.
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
import { hash2 } from './ground.js';
import { pointAt } from './course.js';
import { GRASS_CODE } from './light.js';

const SQUARE = 8;
/* Metres drawn round the camera, and the share of the plants, a preset. */
const REACH = { low: 20, medium: 32, high: 46, ultra: 52 };
const SHARE = { low: 0.4, medium: 0.65, high: 1, ultra: 1 };

/* ------------------------------------------------------------------ */
/* The three plants                                                    */
/* ------------------------------------------------------------------ */

/* `leaf` puts one bent blade in: from the root, out along `a`, `len` long
 * and `w` wide, rising to `up`, in two pieces. `c0` and `c1` are how dark
 * the root is and how light the tip; `hue` 1 is the flower's colour. */
class Plant {
  constructor() {
    this.pos = [];
    this.col = [];
  }

  leaf(a, len, w, up, c0, c1, x0 = 0, z0 = 0, y0 = 0) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const L = [];
    for (const [t, k] of [[0, 0.75], [0.55, 1], [1, 0]]) {
      const r = len * t * (0.55 + 0.45 * t);
      const y = y0 + up * (1 - (1 - t) * (1 - t));
      L.push([[x0 + c * r - s * w * k, y, z0 + s * r + c * w * k], [x0 + c * r + s * w * k, y, z0 + s * r - c * w * k], c0 + (c1 - c0) * t]);
    }
    const put = (p, v) => {
      this.pos.push(...p);
      this.col.push(v, v, v);
    };
    put(L[0][0], L[0][2]);
    put(L[0][1], L[0][2]);
    put(L[1][0], L[1][2]);
    put(L[1][0], L[1][2]);
    put(L[0][1], L[0][2]);
    put(L[1][1], L[1][2]);
    put(L[1][0], L[1][2]);
    put(L[1][1], L[1][2]);
    put(L[2][0], L[2][2]);
  }

  /* a flat round head on a stalk: its colour is over 2, see the shader */
  head(x, y, z, r, v) {
    for (let k = 0; k < 5; k += 1) {
      /* five petals with a gap between, not one flat round */
      const a = ((k + 0.14) / 5) * 6.283;
      const b = ((k + 0.86) / 5) * 6.283;
      this.pos.push(x, y - r * 0.2, z, x + r * Math.cos(b), y + r * 0.2, z + r * Math.sin(b), x + r * Math.cos(a), y + r * 0.2, z + r * Math.sin(a));
      this.col.push(v + 0.75, v + 0.75, v + 0.75, v + 1, v + 1, v + 1, v + 1, v + 1, v + 1);
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    const n = new Float32Array(this.pos.length);
    for (let i = 1; i < n.length; i += 3) {
      n[i] = 1;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const v = new Float32Array(this.col.length / 3);
    for (let i = 0; i < v.length; i += 1) {
      v[i] = this.col[i * 3];
    }
    g.setAttribute('dhV', new THREE.BufferAttribute(v, 1));
    return g;
  }
}

const KINDS = {
  grass(low) {
    const p = new Plant();
    const n = low ? 5 : 9;
    for (let k = 0; k < n; k += 1) {
      const a = k * 2.4;
      const r = 0.03 + 0.05 * hash2(k, 1, 61);
      p.leaf(a, 0.1 + 0.13 * hash2(k, 2, 61), 0.012 + 0.008 * hash2(k, 4, 61), 0.24 + 0.2 * hash2(k, 3, 61), 0.78, 1.25, r * Math.cos(a), r * Math.sin(a));
    }
    return p.geometry();
  },
  fern() {
    const p = new Plant();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * 6.283 + 0.4 * hash2(k, 1, 67);
      p.leaf(a, 0.5 + 0.16 * hash2(k, 2, 67), 0.085, 0.36 + 0.14 * hash2(k, 3, 67), 0.7, 1.16);
    }
    return p.geometry();
  },
  bloom() {
    const p = new Plant();
    for (let k = 0; k < 5; k += 1) {
      const a = k * 2.4 + 0.3;
      const r = 0.05 + 0.13 * hash2(k, 1, 71);
      const y = 0.24 + 0.2 * hash2(k, 2, 71);
      const x = r * Math.cos(a);
      const z = r * Math.sin(a);
      p.leaf(a, 0.05, 0.008, y, 0.7, 1, x * 0.7, z * 0.7);
      p.head(x * 0.7 + 0.05 * Math.cos(a), y, z * 0.7 + 0.05 * Math.sin(a), 0.045 + 0.02 * hash2(k, 3, 71), 2);
      p.leaf(a + 1, 0.14, 0.02, 0.12, 0.65, 1.05);
    }
    return p.geometry();
  },
};

/* ------------------------------------------------------------------ */
/* Where they grow                                                     */
/* ------------------------------------------------------------------ */

const GREENS = {
  dhridge: { grass: [0x86a83e, 0x9ab648, 0xb4b450, 0x6f963c], fern: [0x4f8a42, 0x629a48, 0x78a04a], bloom: [0xffffff, 0xffd34d, 0xf07ab0, 0x9a7ae8] },
  dhsteps: { grass: [0x7aa04a, 0x8fae50, 0xa2b45a, 0x668e48], fern: [0x4c8450, 0x5f9552, 0x769c4e], bloom: [0xffffff, 0xffc83d, 0xf6739f, 0xe85a4a] },
};

/* Every plant: { k: kind, x, y, z, s, spin, c }. */
function plant(id, course, ground, spots, share, bare) {
  const { grid } = ground;
  const out = { grass: [], fern: [], bloom: [] };
  const nr = { s: 0, d: 0, half: 0, leg: 0 };
  const town = id === 'dhsteps';
  const slope = (x, z) => {
    const gx = (ground.hill(x + 2, z) - ground.hill(x - 2, z)) / 4;
    const gz = (ground.hill(x, z + 2) - ground.hill(x, z - 2)) / 4;
    return Math.sqrt(gx * gx + gz * gz);
  };
  const put = (kind, x, y, z, s, salt) => {
    const cs = GREENS[id][kind];
    out[kind].push({
      x, y, z, s, spin: hash2(salt, 3, 83) * 6.283, c: cs[Math.floor(hash2(salt, 4, 83) * cs.length) % cs.length],
    });
  };
  /* the footprints by the 8 m square, because a town of them is sixty
   * thousand and every tuft asks */
  const NET = 8;
  const at = (x, z) => (Math.floor(x / NET) + 512) * 1024 + Math.floor(z / NET) + 512;
  const net = new Map();
  for (const q of town ? spots : []) {
    for (let a = Math.floor((q.x - q.hx - 0.3) / NET); a <= Math.floor((q.x + q.hx + 0.3) / NET); a += 1) {
      for (let b = Math.floor((q.z - q.hz - 0.3) / NET); b <= Math.floor((q.z + q.hz + 0.3) / NET); b += 1) {
        const key = (a + 512) * 1024 + b + 512;
        const l = net.get(key);
        if (l) {
          l.push(q);
        } else {
          net.set(key, [q]);
        }
      }
    }
  }
  /* no tuft stands in a canal or a stream, nor in the wheel tracks of a road
   * under a gap */
  const cut = (x, z) => ground.trenches.some((t) => {
    if (x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1 || ground.hill(x, z) > t.floor + 0.7) {
      return false;
    }
    const v = t.along === 'x' ? Math.min(z - t.z0, t.z1 - z) : Math.min(x - t.x0, t.x1 - x);
    return t.water || v > 2.6;
  });
  const free = (x, z, r) => {
    for (const q of net.get(at(x, z)) || []) {
      if (Math.abs(q.x - x) < q.hx + r && Math.abs(q.z - z) < q.hz + r) {
        return false;
      }
    }
    return true;
  };
  let salt = 0;
  const P = {};
  /* down both sides of the trail */
  const per = Math.round(26 * share);
  for (let s = 2; s < course.length - 1; s += 1) {
    for (const sd of [1, -1]) {
      for (let k = 0; k < per; k += 1) {
        salt += 1;
        const along = s + hash2(salt, 1, 83);
        pointAt(course, along, P);
        const leg = course.legs[ground.near(P.x, P.z, nr) ? nr.leg : 0];
        const half = leg.half;
        const u = hash2(salt, 2, 83);
        /* most of them within a couple of metres of the edge */
        /* and on the hill one in three is a short one in the turf that comes
         * in over the edge, which bare was the flattest thing in a corner */
        const lip = !town && k % 3 === 0;
        const off = lip ? -0.5 + 0.55 * u : -0.22 + 8.5 * u * u;
        if (town && off < 0.02) {
          continue;
        }
        const x = P.x + P.hz * (half + off) * sd;
        const z = P.z - P.hx * (half + off) * sd;
        const on = ground.near(x, z, nr);
        if (on && nr.half - Math.abs(nr.d) > (lip ? 0.52 : 0.3)) {
          continue;
        }
        /* nothing grows out of a deck's boards or a bare slab */
        if (on && bare(nr.s)) {
          continue;
        }
        const g = slope(x, z);
        if (town ? (on || g < 0.45 || g > 1.2) : g > 0.85) {
          continue;
        }
        if (on && course.surf(nr.s) < course.rideH(nr.s) - 0.4) {
          continue;
        }
        const y = on ? course.surf(nr.s) : ground.hill(x, z);
        if ((town && !free(x, z, 0.25)) || (!on && cut(x, z))) {
          continue;
        }
        const r = hash2(salt, 5, 83);
        const kind = off > 0.7 && r > 0.93 ? 'fern' : (off > 0.2 && r > 0.86 ? 'bloom' : 'grass');
        put(kind, x, y - 0.03, z, (lip ? 0.32 : (on ? 0.5 : 0.75)) + (lip ? 0.3 : 0.6) * hash2(salt, 6, 83), salt);
      }
    }
  }
  /* and over the hill past them, in drifts */
  const reach = town ? 40 : 34;
  const step = 1.15 / Math.sqrt(share);
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  const line = [];
  for (let s = 0; s < course.length; s += 4) {
    pointAt(course, s, P);
    line.push([P.x, P.z]);
    x0 = Math.min(x0, P.x - reach);
    x1 = Math.max(x1, P.x + reach);
    z0 = Math.min(z0, P.z - reach);
    z1 = Math.max(z1, P.z + reach);
  }
  /* the line's points by the square as wide as the reach: the nearest within
   * it is in this one or the eight round it */
  const by = new Map();
  for (const q of line) {
    const key = (Math.floor(q[0] / reach) + 64) * 128 + Math.floor(q[1] / reach) + 64;
    by.set(key, by.get(key) || []);
    by.get(key).push(q);
  }
  const nearest = (x, z) => {
    const i = Math.floor(x / reach) + 64;
    const j = Math.floor(z / reach) + 64;
    let d2 = Infinity;
    for (let a = i - 1; a <= i + 1; a += 1) {
      for (let b = j - 1; b <= j + 1; b += 1) {
        const l = by.get(a * 128 + b);
        for (let k = 0; l && k < l.length; k += 1) {
          const dx = l[k][0] - x;
          const dz = l[k][1] - z;
          d2 = Math.min(d2, dx * dx + dz * dz);
        }
      }
    }
    return d2;
  };
  for (let gx = x0; gx < x1; gx += step) {
    for (let gz = z0; gz < z1; gz += step) {
      salt += 1;
      const x = gx + (hash2(salt, 7, 83) - 0.5) * step * 1.4;
      const z = gz + (hash2(salt, 8, 83) - 0.5) * step * 1.4;
      const d2 = nearest(x, z);
      if (d2 > reach * reach || hash2(salt, 9, 83) > 1.25 - Math.sqrt(d2) / reach || ground.near(x, z, nr)) {
        continue;
      }
      const g = slope(x, z);
      if (town ? (g < 0.45 || g > 1.2) : g > 0.8) {
        continue;
      }
      if ((town && !free(x, z, 0.25)) || cut(x, z)) {
        continue;
      }
      const drift = Math.sin(x * 0.21) + Math.sin(z * 0.17 + x * 0.05);
      const r = hash2(salt, 5, 89);
      const kind = drift > 0.9 && r > 0.5 ? 'bloom' : (drift < -0.6 && r > 0.55 ? 'fern' : 'grass');
      put(kind, x, ground.hill(x, z) - 0.03, z, 0.8 + 0.8 * hash2(salt, 6, 89), salt);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The meshes                                                          */
/* ------------------------------------------------------------------ */

/*
 * `spots` are the footprints nothing grows through, { x, z, hx, hz }, and
 * `bare(s)` is whether the course is boards or rock at s. `greens(share)` is
 * the plants themselves, where somebody else knows where they grow.
 * Returns { group, frame(eye, now, ahead), stats(), dispose() }; `ahead` the way the
 * camera looks, because what is behind it need not be sent to the card.
 */
export function buildGrowth({
  id, course, ground, spots, quality, bare = () => false, greens = null,
}) {
  const low = quality === 'low';
  const reach = REACH[quality] || REACH.high;
  const plants = greens ? greens(SHARE[quality] || 1) : plant(id, course, ground, spots, SHARE[quality] || 1, bare);
  const group = new THREE.Group();
  group.name = 'growth';
  const was = new THREE.Vector3();
  const time = { value: 0 };
  const eyeU = { value: new THREE.Vector3() };
  const kinds = [];
  const colour = new THREE.Color();
  for (const name of low ? ['grass'] : ['grass', 'fern', 'bloom']) {
    const list = plants[name];
    if (!list.length) {
      continue;
    }
    /* filed by square, each square's plants one run of floats: place and
     * size, then the turn and the colour */
    const cells = new Map();
    for (const p of list) {
      const key = (Math.floor(p.x / SQUARE) + 512) * 1024 + Math.floor(p.z / SQUARE) + 512;
      let c = cells.get(key);
      if (!c) {
        c = [];
        cells.set(key, c);
      }
      c.push(p);
    }
    const runs = [];
    for (const [key, c] of cells) {
      const a = new Float32Array(c.length * 8);
      c.forEach((p, i) => {
        colour.set(p.c);
        a.set([p.x, p.y, p.z, p.s, p.spin, colour.r, colour.g, colour.b], i * 8);
      });
      const i = Math.floor(key / 1024) - 512;
      runs.push({ x: (i + 0.5) * SQUARE, z: ((key % 1024) - 512 + 0.5) * SQUARE, a });
    }
    /* room for the most any place on the course can see */
    let most = 0;
    const far = (reach + SQUARE * 0.75) * (reach + SQUARE * 0.75);
    for (let s = 0; s < course.length; s += 6) {
      const P = pointAt(course, s, {});
      let n = 0;
      for (const r of runs) {
        if ((r.x - P.x) * (r.x - P.x) + (r.z - P.z) * (r.z - P.z) < far) {
          n += r.a.length;
        }
      }
      most = Math.max(most, n);
    }
    const base = KINDS[name](low);
    const g = new THREE.InstancedBufferGeometry();
    for (const k of ['position', 'normal', 'dhV']) {
      g.setAttribute(k, base.attributes[k]);
    }
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.ceil((most * 1.15) / 8) * 8), 8);
    buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('dhPut', new THREE.InterleavedBufferAttribute(buf, 4, 0));
    g.setAttribute('dhHue', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    g.instanceCount = 0;
    const m = cel({
      color: 0xffffff, bands: 2, tint: id === 'dhsteps' ? 0x545a78 : 0x4c5a68, flat: false, cache: false, side: THREE.DoubleSide,
    });
    const was = m.onBeforeCompile;
    const user = was && 'comicUser' in was ? was.comicUser : was;
    m.onBeforeCompile = function dhGrowth(shader, r) {
      if (user) {
        user.call(this, shader, r);
      }
      shader.uniforms.uDhTime = time;
      shader.uniforms.uDhEye = eyeU;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 dhPut;
attribute vec4 dhHue;
attribute float dhV;
uniform float uDhTime;
uniform vec3 uDhEye;
varying vec3 vDhC;`)
        .replace('#include <begin_vertex>', `
  float dhC = cos( dhHue.x );
  float dhS = sin( dhHue.x );
  float dhGrow = 1.0 - smoothstep( ${(reach * 0.72).toFixed(1)}, ${reach.toFixed(1)}, distance( dhPut.xz, uDhEye.xz ) );
  /* a tuft at the lens is five huge flat blades: it lies down as one comes */
  dhGrow *= mix( 0.34, 1.0, smoothstep( 0.8, 3.4, distance( dhPut.xyz, uDhEye ) ) );
  vec3 transformed = position * dhPut.w * dhGrow;
  transformed.xz = vec2( dhC * transformed.x - dhS * transformed.z, dhS * transformed.x + dhC * transformed.z );
  float dhGust = sin( uDhTime * 1.7 + dhPut.x * 0.31 + dhPut.z * 0.23 ) + 0.5 * sin( uDhTime * 4.1 + dhPut.x * 1.3 );
  transformed.xz += vec2( 0.16, 0.09 ) * dhGust * position.y * position.y * 2.2 * dhPut.w;
  transformed += dhPut.xyz;
  float dhB = dhV > 1.9 ? dhV - 2.0 : dhV;
  vDhC = dhV > 1.9 ? dhHue.yzw * dhB : ${name === 'bloom' ? 'vec3( 0.21, 0.36, 0.07 )' : 'dhHue.yzw'} * dhB;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDhC;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vDhC;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n  gl_FragColor.a = ${GRASS_CODE.toFixed(2)};`)
        /* both faces are lit as the ground is */
        .replace('#include <normal_fragment_begin>', `float faceDirection = 1.0;
  vec3 normal = normalize( vNormal );
  vec3 nonPerturbedNormal = normal;`);
    };
    m.customProgramCacheKey = () => `dhGrowth:${name === 'bloom' ? 1 : 0}:${reach}`;
    m.name = 'dhGrowth';
    const mesh = new THREE.Mesh(g, m);
    mesh.name = `growth:${name}`;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    kinds.push({ g, buf, runs, m, total: list.length, tris: base.attributes.position.count / 3 });
  }
  let lx = 1e9;
  let lz = 1e9;
  let shown = 0;
  return {
    group,
    frame(eye, now, ahead) {
      time.value = (now / 1000) % 3600;
      eyeU.value.copy(eye);
      const dx = eye.x - lx;
      const dz = eye.z - lz;
      if (dx * dx + dz * dz < 9 && ahead.dot(was) > 0.92) {
        return;
      }
      lx = eye.x;
      lz = eye.z;
      was.copy(ahead);
      const far = (reach + SQUARE * 0.75 + 3) * (reach + SQUARE * 0.75 + 3);
      shown = 0;
      for (const k of kinds) {
        const to = k.buf.array;
        let at = 0;
        for (const r of k.runs) {
          const ex = r.x - lx;
          const ez = r.z - lz;
          const d2 = ex * ex + ez * ez;
          /* the widest lens sees 75 degrees off its middle; 110 leaves the
           * turn since the last look, and a square's own width */
          if (d2 < far && at + r.a.length <= to.length
            && ex * ahead.x + ez * ahead.z + (r.a[1] - eye.y) * ahead.y > -0.34 * Math.sqrt(d2) - SQUARE - 2) {
            to.set(r.a, at);
            at += r.a.length;
          }
        }
        k.g.instanceCount = at / 8;
        k.buf.clearUpdateRanges();
        k.buf.addUpdateRange(0, at);
        k.buf.needsUpdate = at > 0;
        shown += (at / 8) * k.tris;
      }
    },
    stats: () => ({ plants: kinds.reduce((n, k) => n + k.total, 0), triangles: shown }),
    dispose() {
      for (const k of kinds) {
        k.g.dispose();
        k.m.dispose();
      }
    },
  };
}
