/*
 * ridebars.js: what a rider sees of the bike from inside the helmet: the
 * bars and their controls, the crown and the fork, the front wheel turning
 * under them, the top tube, and the rider's own gloves and sleeves.
 *
 * The body and bike seen from outside (../maps/downhill/bikes.js) are drawn
 * for a camera metres away, a few dozen boxes and tubes. From the helmet the
 * same parts fill a third of the frame, so these are their own: every tube
 * is swept smooth along a curve, every finger is one, and the cel ramp and
 * the pen do the rest. Drawn in the town's cel material, vertex coloured,
 * three meshes: the frame (still on the bike), the bars (turned by the
 * steering) and the wheel (turned and rolling).
 *
 * For the latency rule: three draw calls and about 33,000 triangles, only
 * while somebody rides in the helmet view. Built when the first ride starts
 * and thrown away with it, so a flight never pays for any of it.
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
import { cel } from '../maps/city/vendored/core/toon.js';
import { paint, block, Parts } from '../maps/downhill/shape.js';

/* The rig's own places, metres, nose +x, y up, right +z, on the bike's
 * origin: a real downhill bike's front centre, a little long, so the wheel
 * is seen past the bars as it is from a chin mount. */
const AXLE = [0.96, 0.42, 0];
const CROWN = [0.5, 0.93, 0];
const CLAMP = [0.4, 1.075, 0];
const WHEEL_R = 0.38;
export const EYE = [-0.03, 1.52, 0];

const C = {
  bar: 0x23232b, alloy: 0xc9ccd6, gold: 0xe0a63c, black: 0x1d1d25, grip: 0xc77a4a, frame: 0xf0b62c, frameDark: 0xc4861e, decal: 0xfbf6e8, tyre: 0x4a4955, knob: 0x23222b, rim: 0x34343f, spoke: 0xb9bcc8, rotor: 0xd6d8e0, cable: 0x15151b, glove: 0xf4efe2, palm: 0x2a2a34, gloveAccent: 0xe2443c, sleeve: 0x27407c, band: 0xf6b6c8, bandB: 0xfbf6e8, cuff: 0x1c2b57, bolt: 0xeceef4, blue: 0x2f9fd8, guard: 0x24242c,
};

/* The steering axis, up the head tube. */
const AXIS = new THREE.Vector3(CLAMP[0] - AXLE[0] * 0.98, CLAMP[1] - AXLE[1], 0).normalize();

function frameParts(fine) {
  const P = new Parts(fine);
  /* the top tube, fat, its decal along it, and the down tube under */
  P.tube(C.frame, [[0.47, 0.9, 0], [0.2, 0.84, 0], [-0.12, 0.76, 0]], [0.05, 0.044, 0.036], { round: 28, along: 8 });
  P.tube(C.frame, [[0.5, 0.82, 0], [0.24, 0.56, 0], [0, 0.36, 0]], [0.056, 0.058, 0.05], { round: 14, along: 8 });
  P.tube(C.decal, [[0.36, 0.886, 0], [0.2, 0.855, 0], [0.06, 0.818, 0]], [0.018, 0.02, 0.016], { round: 8, along: 6, flat: 0.8 });
  /* the head tube with its two bearing cups */
  P.tube(C.frameDark, [[0.53, 0.8, 0], [0.492, 0.9, 0]], 0.047, { round: 16, along: 3 });
  /* the seat's nose, low and behind, as a glance down would catch it */
  P.tube(C.black, [[-0.16, 0.86, 0], [-0.32, 0.88, 0]], [0.03, 0.06], { round: 10, along: 4, flat: 0.6 });
  return P.bake();
}

function barParts(fine) {
  const P = new Parts(fine);
  const half = 0.405;
  /* THE BAR: level through the clamp, up through the bend, back at the
   * ends, a wide downhill bar */
  const bar = (z) => {
    const a = Math.abs(z);
    const u = a < 0.07 ? 0 : (a > 0.17 ? 1 : (a - 0.07) / 0.1);
    const e = u * u * (3 - 2 * u);
    return [CLAMP[0] - e * 0.012 - Math.max(0, a - 0.17) * 0.13, CLAMP[1] + e * 0.032 + Math.max(0, a - 0.17) * 0.05, z];
  };
  const run = [];
  for (let k = -12; k <= 12; k += 1) {
    run.push(bar((k / 12) * half));
  }
  P.tube(C.bar, run, 0.0135, { along: 30, round: 10 });
  /* the fatter middle and a graphic either side of it */
  P.tube(C.bar, [bar(-0.075), bar(0), bar(0.075)], 0.0168, { along: 6, round: 14 });
  P.tube(C.decal, [bar(0.12), bar(0.155), bar(0.2)], 0.0143, { along: 8, round: 12 });
  P.tube(C.gloveAccent, [bar(-0.2), bar(-0.155), bar(-0.12)], 0.0143, { along: 8, round: 12 });
  /* THE STEM: a direct mount block, its faceplate and four bolts */
  P.add(block(0.075, 0.034, 0.066, 0.006, C.black), [CLAMP[0] + 0.022, CLAMP[1] - 0.026, 0], [0, 0, -0.32]);
  P.add(block(0.04, 0.03, 0.056, 0.005, C.alloy), [CLAMP[0] - 0.004, CLAMP[1] + 0.012, 0], [0, 0, 0.3]);
  for (const z of [-0.02, 0.02]) {
    for (const x of [-0.012, 0.012]) {
      P.tube(C.bolt, [[CLAMP[0] - 0.006 + x, CLAMP[1] + 0.02, z], [CLAMP[0] - 0.008 + x, CLAMP[1] + 0.03, z]], 0.0042, { along: 1, round: 8 });
    }
  }
  /* THE CROWN: a plate from leg to leg, and the caps of the fork's legs */
  const top = CROWN[1] + 0.085;
  P.add(block(0.1, 0.022, 0.2, 0.007, C.black), [CROWN[0] - 0.035, top - 0.012, 0], [0, 0, -0.42]);
  for (const s of [-1, 1]) {
    const z = s * 0.078;
    const up = [CROWN[0] - 0.05, top + 0.012, z];
    P.tube(C.black, [[up[0] + 0.012, up[1] - 0.03, z], [up[0] - 0.002, up[1] + 0.004, z]], 0.027, { along: 2, round: 16 });
    P.tube(s < 0 ? C.blue : C.gloveAccent, [[up[0] - 0.002, up[1] + 0.004, z], [up[0] - 0.007, up[1] + 0.016, z]], 0.017, { along: 1, round: 14 });
    /* the stanchion, gold, into the lower, down to the axle */
    P.tube(C.gold, [[up[0] + 0.012, up[1] - 0.03, z], [0.72, 0.7, z]], 0.0195, { along: 4, round: 14 });
    P.tube(C.black, [[0.708, 0.715, z], [0.79, 0.615, z], [AXLE[0], AXLE[1], z * 1.02]], [0.0265, 0.026, 0.023], { along: 6, round: 14 });
  }
  /* the arch between the lowers and the mudguard over the tyre */
  P.tube(C.black, [[0.735, 0.69, -0.078], [0.75, 0.735, -0.045], [0.755, 0.75, 0], [0.75, 0.735, 0.045], [0.735, 0.69, 0.078]], 0.0135, { along: 12, round: 8 });
  {
    const g = [];
    for (let k = 0; k <= 6; k += 1) {
      const a = 1.75 + (k / 6) * 1.1;
      g.push([AXLE[0] + Math.cos(a) * (WHEEL_R + 0.028), AXLE[1] + Math.sin(a) * (WHEEL_R + 0.028), 0]);
    }
    P.tube(C.guard, g, [0.02, 0.05, 0.056, 0.05, 0.03], { along: 14, round: 12, flat: 0.16 });
  }
  /* THE CONTROLS: a grip, its locks, the brake's body, blade and hose */
  for (const s of [-1, 1]) {
    const g0 = bar(s * 0.275);
    const g1 = bar(s * half);
    P.tube(C.grip, [g0, bar(s * 0.34), g1], 0.0178, { along: 10, round: 14 });
    for (let k = 0; k < 9; k += 1) {
      const q = bar(s * (0.284 + k * 0.0135));
      P.tube(C.grip, [[q[0], q[1], q[2] - 0.002], [q[0], q[1], q[2] + 0.002]], 0.0196, { along: 1, round: 14 });
    }
    P.tube(C.alloy, [bar(s * 0.262), bar(s * 0.275)], 0.0205, { along: 1, round: 14 });
    P.tube(C.alloy, [bar(s * 0.398), bar(s * 0.409)], 0.0205, { along: 1, round: 14 });
    const m = bar(s * 0.215);
    P.tube(C.black, [[m[0], m[1], m[2] - 0.012], [m[0], m[1], m[2] + 0.012]], 0.0205, { along: 1, round: 12 });
    P.tube(C.black, [[m[0] + 0.028, m[1] + 0.012, s * 0.175], [m[0] + 0.03, m[1] + 0.012, s * 0.25]], 0.0125, { along: 4, round: 12 });
    P.tube(C.gold, [[m[0] + 0.028, m[1] + 0.012, s * 0.17], [m[0] + 0.028, m[1] + 0.012, s * 0.178]], 0.0135, { along: 1, round: 12 });
    P.tube(C.alloy, [[m[0] + 0.036, m[1] + 0.005, s * 0.24], [m[0] + 0.062, m[1] - 0.006, s * 0.275], [m[0] + 0.058, m[1] - 0.012, s * 0.33], [m[0] + 0.066, m[1] - 0.012, s * 0.355]], [0.006, 0.0072, 0.0072, 0.0065], { along: 10, round: 8, flat: 0.7 });
    P.tube(C.cable, [[m[0] + 0.03, m[1] + 0.012, s * 0.17], [m[0] + 0.085, m[1] + 0.022, s * 0.12], [m[0] + 0.12, m[1] - 0.03, s * 0.07], [CROWN[0] + 0.07, CROWN[1] - 0.02, s * -0.03], [0.74, 0.73, s * 0.07]], 0.0042, { along: 20, round: 6 });
  }
  /* the gear cable, looping wider, and the shifter's pod on the right */
  P.tube(C.black, [[CLAMP[0] + 0.004, CLAMP[1] + 0.012, 0.19], [CLAMP[0] - 0.012, CLAMP[1] + 0.002, 0.205]], 0.018, { along: 2, round: 10 });
  P.tube(C.cable, [[CLAMP[0] + 0.02, CLAMP[1] + 0.02, 0.18], [CLAMP[0] + 0.12, CLAMP[1] + 0.03, 0.13], [CLAMP[0] + 0.15, CLAMP[1] - 0.05, 0.03], [CROWN[0] + 0.02, CROWN[1] - 0.08, 0.03]], 0.0038, { along: 16, round: 6 });

  /* THE HANDS. Each is a palm over the grip, a thumb under it, three
   * fingers wrapped round it and one out on the brake. */
  for (const s of [-1, 1]) {
    const h = (z) => bar(s * z);
    const mid = h(0.335);
    const hand = (pts) => pts.map(([x, y, z]) => [mid[0] + x, mid[1] + y, s * z]);
    P.tube(C.glove, hand([[-0.075, 0.004, 0.352], [-0.045, 0.026, 0.342], [-0.012, 0.031, 0.334]]), [0.032, 0.042, 0.037], { along: 8, round: 16, flat: 0.52 });
    P.tube(C.gloveAccent, hand([[-0.052, 0.036, 0.368], [-0.028, 0.044, 0.36], [-0.008, 0.043, 0.352]]), [0.007, 0.011, 0.008], { along: 5, round: 8, flat: 0.6 });
    P.tube(C.palm, hand([[-0.052, 0.034, 0.316], [-0.03, 0.043, 0.312], [-0.01, 0.043, 0.308]]), [0.006, 0.01, 0.007], { along: 5, round: 8, flat: 0.6 });
    const fingers = [[0.375, 0.0118], [0.349, 0.0128], [0.323, 0.013]];
    for (const [z, r] of fingers) {
      P.tube(C.glove, hand([[-0.018, 0.031, z], [0.012, 0.032, z], [0.03, 0.01, z], [0.02, -0.018, z], [-0.004, -0.024, z]]), [r * 1.1, r * 1.12, r * 1.06, r, r * 0.9], { along: 12, round: 10 });
      P.tube(C.gloveAccent, hand([[0.004, 0.0425, z], [0.016, 0.037, z]]), r * 0.62, { along: 2, round: 8, flat: 0.7 });
    }
    /* the brake finger, over the bar and out to the blade */
    P.tube(C.glove, hand([[-0.018, 0.03, 0.297], [0.016, 0.034, 0.292], [0.048, 0.02, 0.29], [0.066, -0.002, 0.292], [0.056, -0.016, 0.294]]), [0.014, 0.0138, 0.0128, 0.012, 0.0105], { along: 12, round: 10 });
    P.tube(C.gloveAccent, hand([[0.008, 0.0465, 0.293], [0.024, 0.0435, 0.291]]), 0.0084, { along: 2, round: 8, flat: 0.7 });
    /* the thumb, round the inside */
    P.tube(C.glove, hand([[-0.045, 0.012, 0.302], [-0.022, -0.008, 0.287], [0.004, -0.022, 0.284], [0.022, -0.022, 0.29]]), [0.0165, 0.0155, 0.0135, 0.0115], { along: 8, round: 10 });
    /* THE ARM: the glove's cuff, the wrist and the sleeve with its bands,
     * back and out to the elbow, which is past the frame's corner */
    const wr = [mid[0] - 0.088, mid[1] + 0.0, s * 0.358];
    const el = [mid[0] - 0.36, mid[1] - 0.11, s * 0.52];
    const on = (t, lift = 0) => [wr[0] + (el[0] - wr[0]) * t, wr[1] + (el[1] - wr[1]) * t + lift, wr[2] + (el[2] - wr[2]) * t];
    P.tube(C.cuff, [on(-0.06), on(0.08)], [0.033, 0.0375], { along: 3, round: 18, flat: 0.86 });
    P.tube(C.gloveAccent, [on(-0.02), on(0.02)], 0.0385, { along: 1, round: 18, flat: 0.86 });
    P.tube(C.sleeve, [on(0.06), on(0.3, 0.008), on(0.62, 0.006), on(1)], [0.039, 0.049, 0.056, 0.064], { along: 10, round: 28, flat: 0.92 });
    P.tube(C.band, [on(0.2, 0.006), on(0.27, 0.008)], [0.0478, 0.05], { along: 2, round: 28, flat: 0.92 });
    P.tube(C.bandB, [on(0.32, 0.008), on(0.37, 0.008)], [0.0513, 0.0525], { along: 2, round: 28, flat: 0.92 });
    P.tube(C.band, [on(0.42, 0.008), on(0.49, 0.008)], [0.0535, 0.0548], { along: 2, round: 28, flat: 0.92 });
  }
  return P.bake();
}

function wheelParts(fine) {
  const P = new Parts(fine);
  const tyre = paint(new THREE.TorusGeometry(WHEEL_R - 0.046, 0.046, fine < 1 ? 9 : 14, fine < 1 ? 36 : 56), C.tyre);
  P.add(tyre);
  P.add(paint(new THREE.TorusGeometry(WHEEL_R - 0.094, 0.0145, fine < 1 ? 5 : 10, fine < 1 ? 32 : 48), C.rim));
  P.add(paint(new THREE.TorusGeometry(WHEEL_R - 0.072, 0.03, fine < 1 ? 5 : 8, fine < 1 ? 32 : 48), C.rim));
  /* the knobs: a centre pair, then the shoulders, staggered round it */
  const N = 38;
  for (let k = 0; k < N; k += 1) {
    const a = (k / N) * Math.PI * 2;
    const put = (off, r, w, l, tilt) => {
      const g = paint(new THREE.BoxGeometry(l, 0.015, w), C.knob);
      const c = Math.cos(a + (off ? Math.PI / N : 0));
      const s = Math.sin(a + (off ? Math.PI / N : 0));
      P.add(g, [c * r, s * r, off * 0.034], [tilt, 0, a + (off ? Math.PI / N : 0) - Math.PI / 2, 'ZXY']);
    };
    put(0, WHEEL_R + 0.003, 0.034, 0.026, 0);
    put(-1, WHEEL_R - 0.01, 0.017, 0.024, -0.72);
    put(1, WHEEL_R - 0.01, 0.017, 0.024, 0.72);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2 + (s > 0 ? 0.26 : 0);
      P.tube(C.spoke, [[Math.cos(a) * 0.024, Math.sin(a) * 0.024, s * 0.036], [Math.cos(a + 0.12) * (WHEEL_R - 0.1), Math.sin(a + 0.12) * (WHEEL_R - 0.1), 0]], 0.0016, { along: 1, round: 4 });
    }
  }
  const hub = paint(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 14, 1), C.alloy);
  hub.rotateX(Math.PI / 2);
  P.add(hub);
  const rotor = paint(new THREE.TorusGeometry(0.088, 0.0085, 4, 32), C.rotor);
  rotor.scale(1, 1, 0.3);
  P.add(rotor, [0, 0, -0.045]);
  return P.bake();
}

/*
 * The rig. Its `group` takes the bike's own matrix each frame (set); the
 * bars turn on the head tube's axis, the fork's travel lifts the wheel.
 */
export class RideBars {
  /* `fine` under one for Low: fewer sides, the same shapes. */
  constructor(fine = 1) {
    this.mat = cel({
      color: 0xffffff, vertexColors: true, bands: 3, tint: 0x5c5680, cache: false,
    });
    this.group = new THREE.Group();
    this.group.name = 'rideBars';
    this.group.matrixAutoUpdate = false;
    this.geos = [frameParts(fine), barParts(fine), wheelParts(fine)];
    const mesh = (g) => {
      const m = new THREE.Mesh(g, this.mat);
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      /* nearest the eye, so first: what they cover is then never shaded */
      m.renderOrder = -20;
      return m;
    };
    this.frame = mesh(this.geos[0]);
    this.turn = new THREE.Group();
    this.turn.matrixAutoUpdate = false;
    this.bars = mesh(this.geos[1]);
    this.wheel = mesh(this.geos[2]);
    this.wheel.matrixAutoUpdate = false;
    this.turn.add(this.bars, this.wheel);
    this.group.add(this.frame, this.turn);
    this.q = new THREE.Quaternion();
    this.m = new THREE.Matrix4();
    this.t0 = new THREE.Matrix4().makeTranslation(CROWN[0], CROWN[1], 0);
    this.t1 = new THREE.Matrix4().makeTranslation(-CROWN[0], -CROWN[1], 0);
    this.e = new THREE.Euler();
    this.p = new THREE.Vector3();
    this.one = new THREE.Vector3(1, 1, 1);
  }

  /* The rig in a kit's two colours, the bike's and the jersey's: what is seen
   * from the helmet is what the film shows from outside. */
  kit(frame, jersey) {
    const F = new THREE.Color(frame);
    const J = new THREE.Color(jersey);
    const to = [
      [C.frame, F], [C.frameDark, F.clone().multiplyScalar(0.62)], [C.sleeve, J], [C.cuff, J.clone().multiplyScalar(0.55)], [C.band, F], [C.gloveAccent, J],
    ].map(([hex, c]) => [new THREE.Color(hex), c]);
    this.plain = this.plain || this.geos.map((g) => g.attributes.color.array.slice());
    this.geos.forEach((g, n) => {
      const was = this.plain[n];
      const a = g.attributes.color;
      for (let i = 0; i < was.length; i += 3) {
        const hit = to.find(([h]) => Math.abs(h.r - was[i]) + Math.abs(h.g - was[i + 1]) + Math.abs(h.b - was[i + 2]) < 1e-4);
        if (hit) {
          a.array[i] = hit[1].r;
          a.array[i + 1] = hit[1].g;
          a.array[i + 2] = hit[1].b;
        }
      }
      a.needsUpdate = true;
    });
  }

  /* `body` the bike's matrix, `steer` radians (left +), `roll` the wheel's
   * angle, `sag` the fork's travel used, metres, `rise` how far the bars
   * have rattled up. */
  set(body, steer, roll, sag, rise = 0) {
    this.group.matrix.copy(body).multiply(this.m.makeTranslation(0, rise, 0));
    this.group.matrixWorldNeedsUpdate = true;
    this.q.setFromAxisAngle(AXIS, steer);
    this.turn.matrix.copy(this.t0).multiply(this.m.makeRotationFromQuaternion(this.q)).multiply(this.t1);
    this.turn.matrixWorldNeedsUpdate = true;
    this.e.set(0, 0, roll);
    this.q.setFromEuler(this.e);
    this.p.set(AXLE[0] + AXIS.x * sag, AXLE[1] + AXIS.y * sag, 0);
    this.wheel.matrix.compose(this.p, this.q, this.one);
    this.wheel.matrixWorldNeedsUpdate = true;
  }

  stats() {
    let tris = 0;
    for (const g of this.geos) {
      tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    }
    return { meshes: 3, triangles: Math.round(tris) };
  }

  dispose() {
    this.group.removeFromParent();
    for (const g of this.geos) {
      g.dispose();
    }
    this.mat.dispose();
  }
}
