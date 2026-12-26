/*
 * whale.js: now and then, while the rope has somebody and there is nothing to
 * do but look, one of the big ones comes right up out of the sea a long way
 * down the line, lies over on the air and goes back in on its side.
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

/* From well under to well under again, s, when it is highest, and how high the
 * middle of it is then, m. It falls as anything does. */
export const UP_S = 3.5;
const TOP_S = 1.6;
const HIGH = 5.4;
const G = 9.4;
/* How long it is, m. */
const LONG = 14;
/* Where: on the shoulder of the wave, behind the ski, which is what a lens on
 * whoever is on the rope looks at; out in the flat in front, it was off the
 * side of the picture. Metres in front of them when it is highest and on down
 * the line, and how much of the wave's speed it has, the way it is going. */
const OUT = 2;
const ALONG = 58;
const ON = 0.5;

const BACK = 0x4a6484;
const PALE = 0xfff4dc;
const LINE = 0xb9b7b0;
const INK = 0x14141c;

const TAU = Math.PI * 2;
const lift = (s) => HIGH - (G / 2) * (s - TOP_S) ** 2;

/* It, a metre long in all, nose along +x, belly down, bent back a little. */
export function whaleGeometry(low) {
  const P = new Parts(low ? 0.5 : 1);
  const bent = (x, y = 0, z = 0) => [x, y + 0.16 * x * x, z];
  const body = (hex, down, thin) => P.tube(hex, [0.5, 0.46, 0.36, 0.2, 0, -0.2, -0.38, -0.5].map((x) => bent(x, down)), [0.035, 0.07, 0.1, 0.118, 0.115, 0.08, 0.038, 0.02].map((r) => r * thin), { along: 14, round: 14 });
  body(BACK, 0.012, 1);
  /* the throat and the belly, and the folds down it */
  P.tube(PALE, [0.485, 0.42, 0.3, 0.14, 0, -0.12].map((x) => bent(x, -0.02)), [0.03, 0.068, 0.096, 0.112, 0.1, 0.05], { along: 10, round: 14 });
  if (!low) {
    for (let i = -3; i <= 3; i += 1) {
      const a = i * 0.27;
      P.tube(LINE, [0.42, 0.3, 0.16, 0.02].map((x, j) => {
        const r = [0.07, 0.0965, 0.1125, 0.1025][j];
        return bent(x, -0.02 - r * Math.cos(a), r * Math.sin(a));
      }), 0.0035, { along: 5, round: 4 });
    }
  }
  const fin = (hex, pts, rad, at, y, z) => {
    const g = sweep(pts, rad, { along: low ? 3 : 7, round: low ? 5 : 10, caps: 2, hex });
    g.scale(1, y, z);
    g.translate(...at);
    P.add(g);
  };
  /* the small one on its back, and the two long ones it is known by */
  fin(BACK, [[0.04, 0, 0], [-0.01, 0.03, 0], [-0.06, 0.045, 0]], [0.04, 0.025, 0.006], bent(-0.16, 0.09), 1, 0.4);
  for (const s of [-1, 1]) {
    fin(PALE, [[0, 0, 0], [-0.02, -0.01, s * 0.12], [-0.07, 0, s * 0.24], [-0.13, 0.02, s * 0.33]], [0.03, 0.034, 0.026, 0.008], bent(0.2, -0.05, s * 0.09), 0.4, 1);
    fin(BACK, [[0.03, 0, 0], [-0.02, 0, s * 0.08], [-0.09, 0, s * 0.17]], [0.03, 0.034, 0.006], bent(-0.49), 0.3, 1);
    P.tube(INK, [bent(0.345, -0.02, s * 0.1), bent(0.335, -0.02, s * 0.1)], 0.008, { along: 1, round: 8 });
  }
  return P.bake();
}

/*
 * `mat` is the ski's, as the dolphins' is: no new program, and it is drawn for
 * three seconds and a half in the place of whoever would be sat out there.
 */
export function buildWhale(at, mat, low) {
  const geometry = whaleGeometry(low);
  const mesh = new THREE.InstancedMesh(geometry, mat, 1);
  mesh.name = 'whale';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.visible = false;
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const M = new THREE.Matrix4();
  const from = { t: NaN, x: 0, z: 0, s: 0, thrown: 0, fell: 0 };
  /* where the middle of it is */
  const seen = [0, 0, 0];
  const r = Math.random;
  const gone = () => {
    from.t = NaN;
    mesh.visible = false;
  };
  /* A sheet of water off the sea round (x, z), `n` of it as hard as v. */
  const throws = (t, x, y, z, wide, n, v, big) => {
    for (let k = 0; k < n && at.spray; k += 1) {
      const a = (k * TAU) / n + r();
      const w = wide * (0.5 + 0.7 * r());
      at.spray.put(t, x + Math.cos(a) * w, y + 0.2, z + Math.sin(a) * w * 0.6, ON * at.brk.speed + Math.cos(a) * v * 0.5, v * (0.5 + 0.7 * r()), Math.sin(a) * v * 0.4, big * (0.5 + 0.7 * r()), 0.9 + 0.7 * r(), false);
    }
  };
  return {
    mesh,
    geometry,
    seen,
    get out() {
      return from.t === from.t;
    },
    /* how many times one has gone back in, for whoever makes the sound of it */
    get fell() {
      return from.fell;
    },
    gone,
    /* Up it comes, from now, for `q` on the rope. */
    come(q, t) {
      const { brk } = at;
      Object.assign(from, {
        t, s: 0, thrown: 0, x: q.x + brk.speed * TOP_S + OUT, z: q.z + brk.dir * ALONG,
      });
    },
    /* A frame of it; false once it has gone. */
    frame(t) {
      const s = t - from.t;
      if (!(s >= 0 && s < UP_S) || s > from.s + 0.5) {
        gone();
        return false;
      }
      from.s = s;
      const { dir } = at.brk;
      /* nose up as it comes out, and it lies over backwards as it goes */
      const over = Math.min(1, Math.max(0, (s - 0.9) / 2.1));
      const ease = over * over * (3 - 2 * over);
      const up = 1.16 - 0.95 * ease;
      const roll = 0.5 + 1.9 * ease;
      const h = Math.cos(up);
      X.set(h * 0.96, Math.sin(up), h * 0.28 * dir);
      Y.set(-Math.sin(up) * 0.96, h, -Math.sin(up) * 0.28 * dir);
      Z.crossVectors(X, Y);
      /* the belly of it round to whoever is looking */
      const c = Math.cos(roll);
      const n = Math.sin(roll) * dir;
      Y.multiplyScalar(c).addScaledVector(Z, n).normalize();
      Z.crossVectors(X, Y);
      const x = from.x + ON * at.brk.speed * (s - TOP_S);
      /* the sea there, and the middle of it over that */
      const sea = at.brk.depth(x, 60, from.z, t).under;
      const y = lift(s);
      seen[0] = x;
      seen[1] = sea + y;
      seen[2] = from.z;
      M.makeBasis(X.multiplyScalar(LONG), Y.multiplyScalar(LONG), Z.multiplyScalar(LONG));
      M.setPosition(...seen);
      mesh.setMatrixAt(0, M);
      mesh.count = 1;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = y > -8;
      /* the water it brings up with it, and what it goes back in on */
      const many = low ? 0.35 : 1;
      if (from.thrown === 0 && y > -5) {
        from.thrown = 1;
        throws(t, x, sea, from.z, 2.2, Math.round(16 * many), 9, 1.5);
      } else if (from.thrown === 1 && y > 1) {
        from.thrown = 2;
        throws(t, x - 1.5, sea, from.z, 1.8, Math.round(10 * many), 5, 1.1);
      } else if (from.thrown === 2 && s > TOP_S && y < 0.8) {
        from.thrown = 3;
        from.fell += 1;
        throws(t, x + 2, sea, from.z, 5.5, Math.round(38 * many), 13, 2.1);
      }
      return true;
    },
    dispose() {
      geometry.dispose();
      mesh.dispose();
    },
  };
}
