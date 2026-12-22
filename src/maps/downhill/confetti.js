/*
 * confetti.js: what goes up when a rider crosses the finish: two bursts of
 * paper from the feet of the arch, turning over as they come down.
 *
 * One instanced mesh, drawn only while there is paper in the air, two or
 * three seconds a rider. It is dressing on the page's own clock: nothing
 * that is judged or timed reads it.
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

const LIFE = 3.6;
const COLOURS = [0xe2443c, 0xf4c22f, 0x2f5fb0, 0xf29db4, 0xf8f4e8, 0x2aa88a];

/* `at` is [{ x, y, z }, ...], where the bursts come from; `n` the pieces. */
export function buildConfetti(at, n) {
  const g = new THREE.PlaneGeometry(0.13, 0.085);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.name = 'confetti';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.Color();
  const P = new Float32Array(n * 7);
  for (let i = 0; i < n; i += 1) {
    mesh.setColorAt(i, col.setHex(COLOURS[i % COLOURS.length]));
  }
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  let t0 = -Infinity;
  return {
    mesh,
    fire(now) {
      if (now - t0 < 900) {
        return;
      }
      t0 = now;
      for (let i = 0; i < n; i += 1) {
        const q = at[i % at.length];
        const a = Math.random() * Math.PI * 2;
        const up = 6.5 + Math.random() * 5.5;
        const out = Math.random() * 3.4;
        P.set([q.x, q.y, q.z, Math.cos(a) * out, up, Math.sin(a) * out, Math.random() * 6], i * 7);
      }
      mesh.visible = true;
    },
    frame(now) {
      if (!mesh.visible) {
        return;
      }
      const t = (now - t0) / 1000;
      if (t > LIFE) {
        mesh.visible = false;
        return;
      }
      /* thrown, then caught by the air: the closed form of drag, so a
       * dropped frame moves nothing */
      const k = 1.9;
      const d = (1 - Math.exp(-k * t)) / k;
      const fall = 1.5;
      const size = Math.min(1, (LIFE - t) * 2.5);
      for (let i = 0; i < n; i += 1) {
        const o = i * 7;
        const w = P[o + 6];
        V.set(
          P[o] + P[o + 3] * d + 0.25 * Math.sin(t * 3 + w),
          P[o + 1] + P[o + 4] * d - fall * (t - d),
          P[o + 2] + P[o + 5] * d + 0.25 * Math.cos(t * 2.6 + w),
        );
        E.set(w + t * (5 + (i % 5)), w * 2 + t * 4, t * (3 + (i % 3)));
        M.compose(V, Q.setFromEuler(E), S.set(size, size, size));
        mesh.setMatrixAt(i, M);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      g.dispose();
      mat.dispose();
      mesh.dispose();
      mesh.removeFromParent();
    },
  };
}
