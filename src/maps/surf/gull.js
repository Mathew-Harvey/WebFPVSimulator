/*
 * gull.js: once a heat, while whoever has surfed sits in the water and waits
 * for the ski, a gull comes down and lands on their head. It folds its wings,
 * looks about it, says what it thinks, and is off when the ski comes.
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
import { Parts } from '../downhill/shape.js';

/* In from over there, s, how long it then sits, and off again, s. */
const IN_S = 1.3;
const SITS = 1.9;
const OFF_S = 2;
/* From how far off it comes, m: across, and up. */
const FAR = 11;
const HIGH = 5.5;
/* Its feet over the eyes of whoever it is on: on the hair of them. */
const PERCH = 0.17;
/* Bigger than one is, to be a gull from where the lens is. */
const BIG = 1.35;

const WHITE = 0xfffaf0;
const GREY = 0x8f9fb8;
const INK = 0x14141c;
const BEAK = 0xffb52e;

/* It without its wings, two feet at nought, looking along +x. */
export function gullGeometry(low) {
  const P = new Parts(low ? 0.6 : 1);
  P.tube(WHITE, [[-0.17, 0.15, 0], [-0.08, 0.155, 0], [0.04, 0.17, 0], [0.13, 0.205, 0], [0.165, 0.26, 0]], [0.035, 0.078, 0.094, 0.07, 0.05], { round: 10, along: 8 });
  /* the head, round and too big for it, and a beak with a hook on it */
  P.tube(WHITE, [[0.12, 0.31, 0], [0.155, 0.325, 0], [0.2, 0.325, 0], [0.235, 0.315, 0]], [0.03, 0.062, 0.064, 0.03], { round: 10, along: 6 });
  P.tube(BEAK, [[0.235, 0.318, 0], [0.29, 0.314, 0], [0.32, 0.298, 0]], [0.026, 0.02, 0.006], { round: 7, along: 3 });
  /* the tail, flat, and dark at the end */
  P.tube(WHITE, [[-0.14, 0.15, 0], [-0.24, 0.135, 0]], [0.05, 0.06], { round: 6, along: 1, flat: 0.3 });
  P.tube(INK, [[-0.24, 0.135, 0], [-0.285, 0.13, 0]], [0.06, 0.05], { round: 6, along: 1, flat: 0.3 });
  for (const s of [-1, 1]) {
    P.tube(BEAK, [[0.0, 0.11, s * 0.035], [0.012, 0.05, s * 0.04], [0, 0, s * 0.04]], 0.009, { round: 4, along: 2 });
    P.tube(BEAK, [[-0.012, 0.004, s * 0.04], [0.05, 0.004, s * 0.045]], [0.012, 0.024], { round: 4, along: 1, flat: 0.35 });
    /* an eye, and a cross little brow over it */
    P.tube(INK, [[0.2, 0.337, s * 0.052], [0.203, 0.337, s * 0.068]], 0.0125, { round: 7, along: 1 });
    if (!low) {
      P.tube(INK, [[0.17, 0.362, s * 0.05], [0.226, 0.348, s * 0.05]], [0.004, 0.008], { round: 4, along: 1 });
    }
  }
  return P.bake();
}

/* A wing, from its shoulder out along +z. The other is this one turned over. */
export function wingGeometry(low) {
  const P = new Parts(low ? 0.6 : 1);
  P.tube(GREY, [[0, 0, 0], [0.05, 0, 0.2], [0.01, 0, 0.42]], [0.075, 0.08, 0.05], { round: 7, along: 5, flat: 0.2 });
  P.tube(INK, [[0.01, 0, 0.42], [-0.09, 0, 0.6]], [0.05, 0.01], { round: 6, along: 2, flat: 0.25 });
  return P.bake();
}

const soft = (v) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};

/*
 * `mat` is the ski's, as the dolphins' is: no new program, two draws, and only
 * between one wave and the next.
 */
export function buildGull(mat, low) {
  const body = new THREE.InstancedMesh(gullGeometry(low), mat, 1);
  const wings = new THREE.InstancedMesh(wingGeometry(low), mat, 2);
  for (const m of [body, wings]) {
    m.frustumCulled = false;
    m.castShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.visible = false;
  }
  body.name = 'gull';
  wings.name = 'gull wings';
  body.count = 1;
  wings.count = 2;
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const C = new THREE.Vector3();
  const N = new THREE.Vector3();
  const W = new THREE.Vector3();
  const M = new THREE.Matrix4();
  const seen = [0, 0, 0];
  const g = {
    from: NaN, t: 0, way: 0, face: 0, said: 0, on: false, x: 0, y: 0, z: 0, off: 0,
  };
  const gone = () => {
    g.from = NaN;
    g.on = false;
    body.visible = false;
    wings.visible = false;
  };
  return {
    body,
    wings,
    seen,
    get out() {
      return g.from === g.from;
    },
    /* whether it is sat on them */
    get on() {
      return g.on;
    },
    /* how often one has called, for whoever makes the sound of it */
    get said() {
      return g.said;
    },
    /* and how long since it was off again, s, or -1 */
    get left() {
      return g.off ? g.t - g.off : -1;
    },
    gone,
    /* From now, in from the side `way` (radians from +x toward +z). */
    come(t, way) {
      Object.assign(g, {
        from: t, t, way, face: way + Math.PI, off: 0, on: false,
      });
    },
    /* A frame of it, over a head at x, y, z; false once it has gone. */
    frame(x, y, z, t) {
      const s = t - g.from;
      const dt = t - g.t;
      if (!(dt >= 0 && dt < 0.5) || (g.off && t - g.off > OFF_S)) {
        gone();
        return false;
      }
      g.t = t;
      if (!g.off && s > IN_S + SITS) {
        g.off = t;
        g.said += 1;
        g.on = false;
      }
      let far;
      let high;
      let flap;
      let fold = 0;
      let nose;
      if (g.off) {
        /* up off them with a push, and away the way it is looking */
        const a = t - g.off;
        far = -(1.2 * a + 3.4 * a * a);
        high = 1.5 * a + 0.9 * a * a;
        flap = 0.15 + 0.85 * Math.sin(a * 21);
        nose = 0.35;
      } else {
        const a = Math.max(0, 1 - s / IN_S);
        far = FAR * a ** 1.7;
        high = HIGH * a ** 2.2 + 0.25 * Math.sin(Math.PI * Math.min(1, s / IN_S)) * a;
        /* a glide, and then hard back on its wings to stop */
        const stops = soft((s - IN_S * 0.5) / (IN_S * 0.4));
        flap = a > 0 ? 0.28 + stops * (0.2 + 0.75 * Math.sin(s * 24)) : 0;
        nose = -0.18 + 0.95 * stops * soft(a * 5 + 0.05);
        const sat = s - IN_S;
        if (sat >= 0) {
          fold = soft((sat - 0.12) / 0.34);
          flap = 0.9 * (1 - fold);
          nose = 0.05 * Math.sin(sat * 5) + 0.12 * Math.exp(-5 * sat);
          g.on = true;
          /* it looks one way, and the other, all at once as they do; and once it
           * puts its head back and says so */
          const turn = [0, 0.95, 0.95, -0.7, -0.7, 0.25][Math.min(5, Math.floor(sat / 0.42))];
          g.face += (g.way + Math.PI + turn - g.face) * Math.min(1, 16 * dt);
          const calls = soft((sat - 1.0) / 0.12) * (1 - soft((sat - 1.75) / 0.15));
          nose += calls * (0.42 + 0.1 * Math.sin(sat * 34));
          if (g.calls !== g.from && sat > 1.05) {
            g.calls = g.from;
            g.said += 1;
          }
        }
      }
      if (g.off) {
        /* with where they are let go of, or it was towed along by a head */
        g.y += Math.max(0, y - g.y) * Math.min(1, 4 * dt);
      } else {
        g.x = x;
        g.y = y;
        g.z = z;
      }
      const cx = Math.cos(g.way);
      const cz = Math.sin(g.way);
      const ca = Math.cos(g.off ? g.way + Math.PI : g.face);
      const sa = Math.sin(g.off ? g.way + Math.PI : g.face);
      const c = Math.cos(nose);
      X.set(ca * c, Math.sin(nose), sa * c);
      Y.set(-ca * Math.sin(nose), c, -sa * Math.sin(nose));
      Z.crossVectors(X, Y);
      seen[0] = g.x + cx * far;
      seen[1] = g.y + PERCH + high;
      seen[2] = g.z + cz * far;
      M.makeBasis(C.copy(X).multiplyScalar(BIG), N.copy(Y).multiplyScalar(BIG), W.copy(Z).multiplyScalar(BIG));
      M.setPosition(...seen);
      body.setMatrixAt(0, M);
      for (let i = 0; i < 2; i += 1) {
        const side = i ? 1 : -1;
        /* out: along Z, up by the flap; folded: back along it, flat to its side */
        const o = 1 - fold;
        W.set(0, 0, 0).addScaledVector(Z, side * (Math.cos(flap) * o + 0.1 * fold)).addScaledVector(Y, Math.sin(flap) * o - 0.05 * fold).addScaledVector(X, -fold).normalize();
        C.copy(X).multiplyScalar(o).addScaledVector(Y, -0.95 * fold);
        C.addScaledVector(W, -C.dot(W)).normalize();
        N.crossVectors(W, C);
        M.makeBasis(C.multiplyScalar(BIG), N.multiplyScalar(BIG), W.multiplyScalar(BIG));
        const at = (o3, x, y, z) => o3 + BIG * (0.07 * x + 0.215 * y + side * 0.062 * z);
        M.setPosition(at(seen[0], X.x, Y.x, Z.x), at(seen[1], X.y, Y.y, Z.y), at(seen[2], X.z, Y.z, Z.z));
        wings.setMatrixAt(i, M);
      }
      body.instanceMatrix.needsUpdate = true;
      wings.instanceMatrix.needsUpdate = true;
      body.visible = true;
      wings.visible = true;
      return true;
    },
    dispose() {
      for (const m of [body, wings]) {
        m.geometry.dispose();
        m.dispose();
      }
    },
  };
}
