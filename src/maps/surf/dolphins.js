/*
 * dolphins.js: once a heat, for eight seconds, three of them in the wave with
 * whoever is surfing it. They keep a little way ahead down the line, in the
 * face of it, and leap out of it by turns.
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
import { Parts, sweep } from '../downhill/shape.js';

const POD = 3;
/* A leap and the swim to the next, s, and how many each has. */
const LEAP = 1.75;
const LEAPS = 4;
/* One after another. */
const APART = 0.42;
export const STAY = LEAP * LEAPS + APART * (POD - 1);
/* How far out of the water, and under it, the middle of one goes, m. */
const HIGH = 1.75;
const SUNK = 0.45;
/* Metres ahead of the surfer down the line, and column of the wave's slice:
 * about as high up the face as they are, from just over its foot. */
const AHEAD = [7.5, 9.6, 12];
const UP = [43, 47, 40];
const BIG = 1.35;
/* How far a leap goes across the picture each way, m, and how much they turn to it. */
const ACROSS = 1.7;
const OUT = 9;

/* Lighter than one is: in their own blue they were nowhere to be seen. */
const BACK = 0x8fa9c4;
const PALE = 0xfff8ea;
const INK = 0x14141c;

/* One of them, two and a half metres, nose along +x, bent as it is in a leap. */
export function dolphinGeometry(low) {
  const P = new Parts(low ? 0.5 : 1);
  const bent = (x, y = 0, z = 0) => [x, y - 0.13 * x * x, z];
  const swim = (hex, down, thin) => P.tube(hex, [1.13, 1.06, 0.92, 0.55, 0, -0.6, -1.18].map((x) => bent(x, x > 1 ? down * 0.6 : down)), [0.13, 0.26, 0.32, 0.33, 0.275, 0.17, 0.08].map((r) => r * thin), { along: 14, round: 14 });
  swim(BACK, 0.015, 1);
  swim(PALE, -0.075, 0.94);
  /* The beak is short and low, with the forehead round and well over it: a
   * long thin one made a swordfish of them. And it smiles. */
  P.tube(BACK, [bent(1.02, -0.05), bent(1.24, -0.075), bent(1.4, -0.07)], [0.13, 0.083, 0.05], { along: low ? 4 : 5, round: 10 });
  if (!low) {
    P.tube(PALE, [bent(1.02, -0.1), bent(1.22, -0.115), bent(1.36, -0.105)], [0.12, 0.075, 0.045], { along: 5, round: 10 });
  }
  /* a fin is a tube squashed flat: across it (z) or from above (y) */
  const fin = (pts, rad, at, y, z) => {
    const g = sweep(pts, rad, { along: low ? 3 : 6, round: low ? 5 : 10, caps: 2, hex: BACK });
    g.scale(1, y, z);
    g.translate(...at);
    P.add(g);
  };
  fin([[0.2, 0, 0], [0.02, 0.24, 0], [-0.2, 0.4, 0], [-0.42, 0.44, 0]], [0.2, 0.15, 0.085, 0.015], bent(-0.1, 0.22), 1, 0.24);
  for (const s of [-1, 1]) {
    fin([[0.1, 0, 0], [-0.08, -0.5, s * 0.2], [-0.3, -1.1, s * 0.34]], [0.13, 0.09, 0.02], bent(0.42, -0.12, s * 0.2), 0.3, 1);
    fin([[0.1, 0, 0], [-0.06, 0, s * 0.2], [-0.3, 0, s * 0.42]], [0.12, 0.11, 0.02], bent(-1.2), 0.22, 1);
    P.tube(INK, [bent(0.83, 0.02, s * 0.225), bent(0.79, 0.02, s * 0.235)], 0.036, { along: 1, round: 8 });
    if (!low) {
      P.tube(INK, [bent(1.36, -0.085, s * 0.045), bent(1.18, -0.095, s * 0.09), bent(1.0, -0.06, s * 0.165)], 0.013, { along: 4, round: 4 });
    }
  }
  return P.bake();
}

/*
 * `mat` is what the ski is painted with, which is on nothing else in the water
 * while somebody rides: so they are one drawn thing and no new program.
 */
export function buildDolphins(at, mat, low) {
  const geometry = dolphinGeometry(low);
  const mesh = new THREE.InstancedMesh(geometry, mat, POD);
  mesh.name = 'dolphins';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.visible = false;
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const M = new THREE.Matrix4();
  const S = {};
  const was = new Array(POD).fill(0);
  /* where each of those drawn is, for whoever wants to know */
  const seen = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let many = 0;
  const pod = { k: NaN, from: 0, t: 0, z: 0, v: 0 };

  const gone = () => {
    pod.k = NaN;
    many = 0;
    mesh.visible = false;
  };
  return {
    mesh,
    geometry,
    seen,
    get many() {
      return many;
    },
    get out() {
      return pod.k === pod.k;
    },
    gone,
    /* In the wave that `q`, whoever is surfing, is on, from now. */
    come(q, t) {
      Object.assign(pod, {
        k: q.k, from: t, t, z: q.z, v: q.vz,
      });
      was.fill(-1);
    },
    /* A frame of them; false once they have gone. */
    frame(q, t) {
      const dt = t - pod.t;
      if (pod.k !== q.k || !(dt >= 0 && dt < 0.5) || t > pod.from + STAY) {
        gone();
        return false;
      }
      const { brk } = at;
      const { dir } = brk;
      pod.t = t;
      /* with the surfer, and not with every turn of theirs */
      pod.v += (q.vz + (q.z - pod.z) * 0.9 - pod.v) * Math.min(1, 1.6 * dt);
      pod.z += pod.v * dt;
      const fast = Math.max(8, Math.abs(pod.v));
      let n = 0;
      for (let i = 0; i < POD; i += 1) {
        const s = t - pod.from - i * APART;
        if (s < 0 || s > LEAP * LEAPS) {
          continue;
        }
        /* it starts and ends at the bottom of a leap, under water */
        const a = (s / LEAP) * Math.PI * 2;
        const h = -HIGH * Math.cos(a) - SUNK;
        const up = (HIGH * Math.sin(a) * Math.PI * 2) / LEAP;
        /* never nearer than a board is long, whatever the surfer does */
        const ahead = Math.max(AHEAD[i] + 0.1 * s + (pod.z - q.z) * dir, 5.5);
        const z = q.z + dir * ahead;
        brk.point(S, q.k, UP[i], z, t);
        /* out of the face, and up */
        Y.set(S.nx, S.ny + 0.9, S.nz).normalize();
        const splash = h > -0.1 !== was[i] > -0.1;
        was[i] = h;
        /* and across it, from the wall to over the foot of it: whoever surfs
         * goes the same way as fast, so what is seen of a leap is this much,
         * and straight on down the line they were three tails */
        const over = S.nx < 0 ? -1 : 1;
        X.set(over * OUT * Math.max(0.55, -Math.cos(a)), 0, dir * fast * 0.5).addScaledVector(Y, up * 0.75);
        Z.crossVectors(X, Y).normalize();
        X.normalize();
        const { x, y } = S;
        const [ox, oy, oz] = [Y.x * h - over * ACROSS * Math.sin(a), Y.y * h, Y.z * h];
        if (splash && at.spray) {
          for (let k = 0; k < (low ? 4 : 14); k += 1) {
            const r = Math.random;
            at.spray.put(t, x + ox, y + oy, S.z + oz, S.nx * 2 + (r() - 0.5) * 3, 2 + 4 * r(), dir * fast * (0.5 + 0.3 * r()), 0.2 + 0.4 * r(), 0.75, r() < 0.3);
          }
        }
        if (h < -0.9) {
          continue;
        }
        Y.crossVectors(Z, X);
        M.makeBasis(X.multiplyScalar(BIG), Y.multiplyScalar(BIG), Z.multiplyScalar(BIG));
        seen[n][0] = x + ox;
        seen[n][1] = y + oy;
        seen[n][2] = S.z + oz;
        M.setPosition(...seen[n]);
        mesh.setMatrixAt(n, M);
        n += 1;
      }
      many = n;
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = n > 0;
      return true;
    },
    dispose() {
      geometry.dispose();
      mesh.dispose();
    },
  };
}
