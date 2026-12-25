/*
 * rider.js: a downhill race bike and the rider on it, as one shape on
 * ./rig.js's bones, and the paint they are drawn in.
 *
 * ONE SKINNED MESH, wheels and all, so a rider is one draw call whatever
 * moves: the fork's lowers up and down their stanchions, the swing arm and
 * the coil it squeezes, cranks, wheels, and a body that folds at the knee
 * and the elbow with its cloth whole over both. It is modelled stood still
 * in the attack position, in metres, nose to +x with the ground at y 0, and
 * a part names the bone that carries it.
 *
 * WHAT A RACER HAS ON: a full face shell with its port, peak and goggles, a
 * loose jersey over a back guard, race trousers with a stretch knee, gloves
 * round the grips and flat shoes on the pins. The bike is a two crown fork,
 * a hydroformed frame, a coil shock in it, four pot brakes and tyres with
 * the blocks cut in them.
 *
 * THE PAINT is the town's toon light with three things more, off one picture
 * (./kitart.js): two colours a part with a drawn line between them, the sky
 * in whatever is polished, each reflection with an edge to it, and the hill's
 * own earth thrown up whatever is low down. No hatching.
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
import { FAMILY_MATERIALS } from '../../props/catalog.js';
import {
  ANKLE, AXIS, AXLE_F, AXLE_R, BB, BONES, CRANK, EYE_ARM, EYE_FRAME, FORE, GRIP, HEAD, HIP_Z, PEDAL_Z, PIVOT, REST, REST_AT, SHIN, SHOULDER_Z, THIGH, UPPER, WRIST, placed, pose,
} from './rig.js';
import { FRONT_X, REAR_X, WHEEL_R } from './shocks.js';
import { Mesh, SHINE, mix3 } from './mesh.js';
import { ART, kitPicture, renumber } from './kitart.js';

export { FRONT_X, REAR_X, WHEEL_R };

export const colourOf = (key) => (FAMILY_MATERIALS[key] ? FAMILY_MATERIALS[key].c : 0xffffff);

/* What does not change with the kit. */
const FIXED = {
  black: 0x24232b, soot: 0x18171d, tyre: 0x34323a, knob: 0x232228, rim: 0x2b2a33, metal: 0xb9bdc8, dark: 0x5b5e6b, gold: 0xd9a03c, white: 0xf4f0e6, grey: 0x8d8b96, lens: 0x3a4f8e, sole: 0x3a3842, skin: 0x3a2f2c, glow: 0xe8b04a,
};
/* A livery is [bike, jersey]; the rest of the kit is made from the two. */
function rolesOf(livery) {
  const F = new THREE.Color(colourOf(livery[0]));
  const K = new THREE.Color(colourOf(livery[1]));
  const pants = new THREE.Color(0x26262f).lerp(K, 0.1);
  const lit = (c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  /* the bike's name in cream on a dark frame and in ink on a pale one */
  const name = lit(F) > 0.4 ? new THREE.Color(0x24232b) : new THREE.Color(0xf6f0e2);
  const own = {
    frame: F, kit: K, pants, name, trim: Math.abs(lit(F) - lit(K)) > 0.08 ? F : new THREE.Color(0xf6f0e2), glove: K.clone().lerp(new THREE.Color(0x24232b), 0.72),
  };
  return (role) => own[role] || FIXED[role];
}

const T = SHINE;

/* A point `t` up the fork's legs from the front axle, `z` across. */
const leg = (t, z = 0) => [AXLE_F[0] + AXIS[0] * t, AXLE_F[1] + AXIS[1] * t, z];
/* A point `t` up the steering axis from HEAD, `on` ahead of it. */
const post = (t, on = 0, z = 0) => [HEAD[0] + AXIS[0] * t + AXIS[1] * on, HEAD[1] + AXIS[1] * t - AXIS[0] * on, z];

function frame(M, low) {
  const paint = {
    bone: 'frame', one: 'frame', two: 'name', shine: T.paint, mud: (s) => 0.28 + 0.3 * s, up: [0, 1, 0],
  };
  /* the down tube, deep and square shouldered, and its guard underneath */
  M.skin([
    { p: [0.478, 0.905, 0], a: 0.052, b: 0.034, n: 2.6 }, { p: [0.415, 0.822, 0], a: 0.05, b: 0.034, n: 3 }, { p: [0.29, 0.655, 0], a: 0.045, b: 0.038, n: 3.2 }, { p: [0.15, 0.488, 0], a: 0.046, b: 0.04, n: 3.2 }, { p: [0.03, 0.372, 0], a: 0.056, b: 0.044, n: 3 },
  ], {
    ...paint, up: [-0.76, 0.65, 0], round: 16, along: 10, uv: ART.down, turnUv: true,
  });
  M.skin([[0.33, 0.676, 0], [0.19, 0.498, 0], [0.06, 0.352, 0]].map((p, i) => ({ p, a: 0.014, b: [0.026, 0.032, 0.03][i], n: 2.6 })), {
    ...paint, one: 'black', two: 'black', shine: T.rubber, mud: 0.8, up: [-0.76, 0.65, 0], round: 8, along: 4,
  });
  /* the top tube, low slung, into the seat's cluster */
  M.skin([
    { p: [0.462, 0.952, 0], a: 0.034, b: 0.03, n: 2.6 }, { p: [0.34, 0.888, 0], a: 0.026, b: 0.026, n: 2.8 }, { p: [0.12, 0.79, 0], a: 0.021, b: 0.024, n: 2.8 }, { p: [-0.095, 0.708, 0], a: 0.024, b: 0.022, n: 2.4 },
  ], {
    ...paint, round: 12, along: 9, uv: ART.stay, turnUv: true,
  });
  /* the seat tube, bowed round the wheel, a gusset ahead of it, the post */
  M.skin([
    { p: [0.0, 0.36, 0], a: 0.036, b: 0.042, n: 2.6 }, { p: [-0.022, 0.52, 0], a: 0.026, b: 0.036, n: 2.6 }, { p: [-0.072, 0.655, 0], a: 0.02, b: 0.022 }, { p: [-0.11, 0.742, 0], a: 0.019, b: 0.019 },
  ], { ...paint, up: [1, 0.3, 0], round: 12, along: 8 });
  M.rod([[-0.104, 0.727, 0], [-0.112, 0.745, 0]], 0.0245, { bone: 'frame', one: 'black', shine: T.metal, round: 12 });
  M.rod([[-0.108, 0.735, 0], [-0.146, 0.818, 0]], 0.0145, { bone: 'frame', one: 'black', shine: T.plastic, round: 10 });
  /* the shell of the cranks and the pivot's boss */
  M.rod([[BB[0], BB[1], -0.052], [BB[0], BB[1], 0.052]], 0.041, { ...paint, two: 'frame', up: [1, 0, 0], round: 16, along: 1 });
  M.skin([{ p: [0.0, 0.385, 0], a: 0.05, b: 0.036, n: 3 }, { p: [0.028, 0.5, 0], a: 0.042, b: 0.032, n: 3 }], { ...paint, two: 'frame', up: [1, 0, 0], round: 10, along: 2 });
  /* the head tube, flared to its two bearings */
  M.skin([-0.068, -0.05, 0, 0.045, 0.062].map((t, i) => ({ p: post(t), a: [0.037, 0.034, 0.031, 0.031, 0.034][i] })), {
    ...paint, up: [1, 0, 0], two: 'frame', round: 18, along: 6, ends: ['flat', 'flat'],
  });
  for (const t of [-0.073, 0.064]) {
    M.rod([post(t), post(t + 0.007)], 0.0365, { bone: 'frame', one: 'metal', shine: T.metal, round: 16 });
  }
  /* where the shock bolts through */
  for (const s of [-1, 1]) {
    M.skin([{ p: [0.225, 0.555, s * 0.026], a: 0.036, b: 0.006, n: 3 }, { p: [EYE_FRAME[0], EYE_FRAME[1] + 0.006, s * 0.026], a: 0.017, b: 0.006 }], { ...paint, two: 'frame', up: [1, 0.4, 0], round: 8, along: 2 });
  }
  M.rod([[EYE_FRAME[0], EYE_FRAME[1], -0.036], [EYE_FRAME[0], EYE_FRAME[1], 0.036]], 0.009, { bone: 'frame', one: 'gold', shine: T.metal });
  /* THE SADDLE, a race one, nose level */
  M.skin([
    { p: [-0.285, 0.856, 0], a: 0.014, b: 0.058, n: 2.6 }, { p: [-0.25, 0.857, 0], a: 0.019, b: 0.068, n: 2.6 }, { p: [-0.18, 0.848, 0], a: 0.02, b: 0.046, n: 2.4 }, { p: [-0.09, 0.844, 0], a: 0.017, b: 0.022 }, { p: [-0.035, 0.838, 0], a: 0.012, b: 0.014 },
  ], {
    bone: 'frame', one: 'black', two: 'black', shine: T.soft, mud: 0.2, up: [0, 1, 0], round: 14, along: 9, dome: 0.7,
  });
  if (!low) {
    for (const s of [-1, 1]) {
      M.rod([[-0.25, 0.838, s * 0.026], [-0.2, 0.822, s * 0.022], [-0.12, 0.822, s * 0.02], [-0.06, 0.83, s * 0.008]], 0.0035, { bone: 'frame', one: 'metal', shine: T.metal, round: 5 });
    }
    M.brick(0.05, 0.018, 0.05, 0.004, { bone: 'frame', one: 'black', shine: T.metal }, [-0.15, 0.822, 0], [0, 0, 0.05]);
  }
}

function swing(M, low) {
  const o = {
    bone: 'arm', one: 'frame', two: 'name', shine: T.paint, mud: (s) => 0.85 - 0.45 * s, up: [0, 1, 0],
  };
  const [ax, ay] = AXLE_R;
  for (const s of [-1, 1]) {
    /* the chain stay, deep, bowed out round the tyre; the seat stay; the
     * strut that ties the two at the pivot */
    M.skin([
      { p: [ax, ay, s * 0.078], a: 0.02, b: 0.009, n: 3 }, { p: [ax + 0.1, ay + 0.008, s * 0.073], a: 0.021, b: 0.011, n: 3 }, { p: [ax + 0.27, ay + 0.05, s * 0.058], a: 0.021, b: 0.012, n: 3 }, { p: [PIVOT[0], PIVOT[1], s * 0.052], a: 0.028, b: 0.012, n: 2.6 },
    ], {
      ...o, round: 10, along: 8, uv: ART.stay, turnUv: true,
    });
    M.skin([
      { p: [ax, ay + 0.008, s * 0.078], a: 0.016, b: 0.008, n: 3 }, { p: [ax + 0.08, ay + 0.085, s * 0.068], a: 0.013, b: 0.009, n: 2.8 }, { p: [ax + 0.25, ay + 0.22, s * 0.05], a: 0.012, b: 0.009, n: 2.8 }, { p: [EYE_ARM[0] - 0.012, EYE_ARM[1] - 0.004, s * 0.036], a: 0.018, b: 0.009, n: 2.6 },
    ], { ...o, two: 'frame', up: [-0.6, 0.8, 0], round: 8, along: 8 });
    M.skin([
      { p: [PIVOT[0], PIVOT[1], s * 0.05], a: 0.026, b: 0.01, n: 2.8 }, { p: [-0.05, 0.565, s * 0.044], a: 0.014, b: 0.009, n: 2.8 }, { p: [EYE_ARM[0], EYE_ARM[1], s * 0.036], a: 0.019, b: 0.009, n: 2.6 },
    ], { ...o, two: 'frame', up: [1, 0.4, 0], round: 8, along: 5 });
    /* the axle's boss and the pivot's bolt */
    M.rod([[ax, ay, s * 0.066], [ax, ay, s * 0.092]], 0.021, { bone: 'arm', one: 'black', shine: T.metal, mud: 0.6, round: 12 });
    M.rod([[PIVOT[0], PIVOT[1], s * 0.05], [PIVOT[0], PIVOT[1], s * 0.069]], 0.02, { bone: 'arm', one: 'gold', shine: T.metal, round: 12 });
    M.rod([[EYE_ARM[0], EYE_ARM[1], s * 0.03], [EYE_ARM[0], EYE_ARM[1], s * 0.05]], 0.012, { bone: 'arm', one: 'gold', shine: T.metal, round: 10 });
  }
  /* the bridge over the tyre */
  M.rod([[ax + 0.25, ay + 0.222, -0.05], [ax + 0.25, ay + 0.222, 0.05]], 0.011, { ...o, two: 'frame', round: 8 });
  /* the brake's caliper, four pots of it, on the left */
  M.brick(0.05, 0.075, 0.03, 0.006, { bone: 'arm', one: 'black', shine: T.metal, mud: 0.5 }, [ax + 0.075, ay + 0.085, -0.062], [0, 0, -0.75]);
  M.rod([[ax + 0.075, ay + 0.085, -0.082], [ax + 0.075, ay + 0.085, -0.076]], 0.014, { bone: 'arm', one: 'gold', shine: T.metal, round: 10 });
  /* THE CHAIN: the cog, the run over and under, the mech and its cage */
  const cog = new THREE.CylinderGeometry(0.045, 0.045, 0.026, low ? 10 : 20, 1);
  cog.rotateX(Math.PI / 2);
  M.add(cog, { bone: 'arm', one: 'dark', shine: T.metal, mud: 0.4 }, [ax, ay, 0.05]);
  M.rod([[ax + 0.005, ay + 0.045, 0.052], [BB[0] - 0.01, BB[1] + 0.071, 0.052]], 0.0045, { bone: 'arm', one: 'dark', shine: T.metal, round: 4 });
  M.rod([[ax + 0.05, ay - 0.115, 0.054], [BB[0] - 0.01, BB[1] - 0.071, 0.052]], 0.0045, { bone: 'arm', one: 'dark', shine: T.metal, round: 4 });
  M.skin([{ p: [ax + 0.01, ay - 0.03, 0.082], a: 0.02, b: 0.013, n: 3 }, { p: [ax + 0.025, ay - 0.07, 0.074], a: 0.017, b: 0.016, n: 3 }], { bone: 'arm', one: 'black', shine: T.plastic, mud: 0.7, up: [1, 0, 0], round: 8, along: 2 });
  M.skin([{ p: [ax + 0.02, ay - 0.055, 0.056], a: 0.02, b: 0.006, n: 3 }, { p: [ax + 0.05, ay - 0.13, 0.056], a: 0.016, b: 0.006, n: 3 }], { bone: 'arm', one: 'metal', shine: T.metal, mud: 0.6, up: [1, 0, 0], round: 8, along: 2 });
}

function shock(M, low) {
  const dir = mix3(EYE_ARM, EYE_FRAME, 1).map((v, i) => v - EYE_ARM[i]);
  const L = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1]);
  const on = (t, up = 0, z = 0) => [EYE_ARM[0] + (dir[0] / L) * t - (dir[1] / L) * up, EYE_ARM[1] + (dir[1] / L) * t + (dir[0] / L) * up, z];
  const eye = (bone, t) => M.rod([on(t, 0, -0.024), on(t, 0, 0.024)], 0.0165, { bone, one: 'black', shine: T.metal, round: 12 });
  eye('shaft', 0);
  eye('damper', L);
  /* the shaft, bright, into the body, with a rubber to end against */
  M.rod([on(0.012), on(0.22)], 0.0068, { bone: 'shaft', one: 'metal', shine: T.metal, round: 8 });
  M.rod([on(0.045), on(0.062)], 0.0135, { bone: 'shaft', one: 'soot', shine: T.rubber, round: 10 });
  M.rod([on(0.02), on(0.03)], 0.036, { bone: 'shaft', one: 'gold', shine: T.metal, round: 16 });
  M.rod([on(0.16), on(0.3)], [0.021, 0.021], { bone: 'damper', one: 'gold', shine: T.metal, round: 14 });
  M.rod([on(0.29), on(L - 0.008)], [0.027, 0.022], { bone: 'damper', one: 'black', shine: T.metal, round: 14 });
  M.rod([on(0.262), on(0.276)], 0.037, { bone: 'damper', one: 'gold', shine: T.metal, round: 16 });
  /* its bottle, slung over it */
  M.skin([{ p: on(0.15, 0.056), a: 0.0205 }, { p: on(0.3, 0.056), a: 0.0205 }], { bone: 'damper', one: 'gold', two: 'black', shine: T.metal, up: [0, 1, 0], round: 14, along: 2, dome: 0.4 });
  M.brick(0.045, 0.07, 0.03, 0.006, { bone: 'damper', one: 'black', shine: T.metal }, on(0.315, 0.034), [0, 0, Math.atan2(dir[1], dir[0])]);
  /* THE COIL */
  const turns = 6.5;
  const n = low ? 40 : 84;
  const pts = [];
  for (let k = 0; k <= n; k += 1) {
    const a = (k / n) * turns * Math.PI * 2;
    pts.push(on(0.034 + (0.224 * k) / n, Math.cos(a) * 0.0315, Math.sin(a) * 0.0315));
  }
  M.skin(pts.map((p) => ({ p, a: 0.0062 })), {
    bone: 'coil', one: 'trim', shine: T.paint, up: dir, round: low ? 4 : 6, along: n, least: n, sides: 4, ends: ['flat', 'flat'],
  });
}

function fork(M, low) {
  for (const s of [-1, 1]) {
    const z = s * 0.067;
    /* the stanchion, gold, between the crowns and out of them */
    M.rod([leg(0.3, z), leg(0.712, z)], 0.0195, { bone: 'steer', one: 'gold', shine: T.metal, mud: 0.08, round: 16 });
    M.rod([leg(0.71, z), leg(0.722, z)], [0.021, 0.018], { bone: 'steer', one: s > 0 ? 'trim' : 'metal', shine: T.metal, round: 14 });
    /* the lower: a boot at the axle, a swell where the arch is, a wiper */
    M.skin([
      { p: leg(-0.03, z * 1.05), a: 0.026, b: 0.018, n: 2.4 }, { p: leg(0.02, z * 1.06), a: 0.031, b: 0.021, n: 2.6 }, { p: leg(0.08, z * 1.02), a: 0.0265, b: 0.0225 }, { p: leg(0.3, z), a: 0.026, b: 0.025 }, { p: leg(0.375, z), a: 0.029, b: 0.026 }, { p: leg(0.398, z), a: 0.0265, b: 0.0255 },
    ], {
      bone: 'lowers', one: 'black', two: 'white', shine: T.paint, mud: (t) => 0.85 - 0.5 * t, up: [1, 0, 0], round: 16, along: 12, uv: ART.fork, turnUv: true, ends: ['round', 'flat'],
    });
    M.rod([leg(0.397, z), leg(0.409, z)], 0.0235, { bone: 'lowers', one: 'soot', shine: T.rubber, round: 14 });
  }
  /* the arch, ahead of the legs, and the guard over the tyre */
  M.skin([[0.365, -0.064, 0.012], [0.415, -0.05, 0.034], [0.432, -0.024, 0.042], [0.436, 0, 0.044], [0.432, 0.024, 0.042], [0.415, 0.05, 0.034], [0.365, 0.064, 0.012]].map(([t, z, f]) => {
    const p = leg(t, z);
    return { p: [p[0] + f * AXIS[1], p[1] - f * AXIS[0], z], a: 0.016, b: 0.01, n: 2.8 };
  }), { bone: 'lowers', one: 'black', shine: T.paint, mud: 0.6, up: [0, 1, 0], round: 8, along: 12 });
  const R = WHEEL_R + 0.034;
  M.sheet((u, v) => {
    const a = 1.12 + v * 1.25;
    const z = (u - 0.5) * 2;
    const w = 0.046 + 0.012 * Math.sin(v * 3);
    const r = R - 0.016 * z * z;
    return [AXLE_F[0] + Math.cos(a) * r, AXLE_F[1] + Math.sin(a) * r, z * w];
  }, 6, 10, {
    bone: 'lowers', one: 'black', shine: T.plastic, mud: 0.7, other: false, under: { mud: 1 },
  }, 0.004);
  /* the axle and the brake on the left leg */
  M.rod([leg(0, -0.088), leg(0, 0.088)], 0.013, { bone: 'lowers', one: 'metal', shine: T.metal, mud: 0.5, round: 10 });
  M.brick(0.055, 0.085, 0.032, 0.006, { bone: 'lowers', one: 'black', shine: T.metal, mud: 0.4 }, [leg(0.14)[0] - 0.045, leg(0.14)[1] - 0.012, -0.058], [0, 0, 0.45]);
  M.rod([[leg(0.14)[0] - 0.045, leg(0.14)[1] - 0.012, -0.08], [leg(0.14)[0] - 0.045, leg(0.14)[1] - 0.012, -0.073]], 0.015, { bone: 'lowers', one: 'gold', shine: T.metal, round: 10 });

  /* THE CROWNS, forged, with their pinch bolts */
  for (const [t, back, h] of [[0.578, -0.082, 0.015], [0.694, 0.072, 0.012]]) {
    M.skin([[-0.09, 0], [-0.066, 0], [-0.03, 1], [0, 1], [0.03, 1], [0.066, 0], [0.09, 0]].map(([z, m]) => {
      const p = leg(t, z);
      const q = post(back, 0, z);
      return { p: m ? mix3(p, q, 0.72) : p, a: h, b: m ? 0.034 : 0.03, n: 3 };
    }), { bone: 'steer', one: 'black', shine: T.paint, mud: 0.1, up: AXIS, round: 12, along: 14, dome: 0.3 });
  }
}

/* THE BAR at z: level in the clamp, up through the bend, swept back. */
function bar(z) {
  const a = Math.abs(z);
  const u = a < 0.045 ? 0 : (a > 0.15 ? 1 : (a - 0.045) / 0.105);
  const e = u * u * (3 - 2 * u);
  return [0.506 - e * 0.016 - Math.max(0, a - 0.15) * 0.185, 1.03 + e * 0.022 + Math.max(0, a - 0.15) * 0.05, z];
}

function cockpit(M, low) {
  const run = [];
  const n = low ? 10 : 22;
  for (let k = -n; k <= n; k += 1) {
    const z = (k / n) * 0.398;
    run.push({ p: bar(z), a: Math.abs(z) < 0.06 ? 0.0165 : 0.0128 });
  }
  M.skin(run, { bone: 'steer', one: 'black', shine: T.paint, up: [0, 1, 0], round: 10, along: n * 2, least: 10, ends: ['flat', 'flat'] });
  /* the stem, bolted to the crown */
  M.brick(0.085, 0.032, 0.062, 0.007, { bone: 'steer', one: 'black', shine: T.metal }, [0.488, 1.012, 0], [0, 0, 0.18]);
  M.brick(0.04, 0.034, 0.052, 0.006, { bone: 'steer', one: 'trim', shine: T.metal }, [0.512, 1.034, 0], [0, 0, 0.2]);
  for (const s of [-1, 1]) {
    M.rod([bar(s * 0.29), bar(s * 0.345), bar(s * 0.394)], 0.0165, { bone: 'steer', one: 'soot', shine: T.rubber, round: 12, along: 4 });
    M.rod([bar(s * 0.282), bar(s * 0.29)], 0.0205, { bone: 'steer', one: 'gold', shine: T.metal, round: 12 });
    M.rod([bar(s * 0.392), bar(s * 0.402)], 0.0185, { bone: 'steer', one: 'gold', shine: T.metal, round: 12 });
    const m = bar(s * 0.24);
    /* the brake: clamp, master cylinder, blade, hose */
    M.rod([bar(s * 0.232), bar(s * 0.252)], 0.0205, { bone: 'steer', one: 'black', shine: T.metal, round: 10 });
    M.rod([[m[0] + 0.03, m[1] + 0.006, s * 0.175], [m[0] + 0.032, m[1] + 0.004, s * 0.255]], 0.0115, { bone: 'steer', one: 'black', shine: T.metal, round: 10 });
    M.skin([[0.036, 0.0, 0.25], [0.053, -0.01, 0.285], [0.049, -0.017, 0.34], [0.057, -0.018, 0.365]].map(([x, y, z]) => ({ p: [m[0] + x, m[1] + y, s * z], a: 0.0075, b: 0.0045 })), { bone: 'steer', one: 'metal', shine: T.metal, up: [0, 1, 0], round: 7, along: 7 });
    if (!low) {
      M.rod([[m[0] + 0.03, m[1] + 0.006, s * 0.175], [m[0] + 0.09, m[1] + 0.02, s * 0.12], [m[0] + 0.115, m[1] - 0.03, s * 0.07], [m[0] + 0.07, m[1] - 0.13, s * 0.05], leg(0.5, s * 0.05)], 0.0033, { bone: 'steer', one: 'soot', shine: T.plastic, round: 4, along: 12 });
    }
  }
  /* THE PLATE, bent a little, off the front of the bars */
  M.sheet((u, v) => {
    const z = (0.5 - u) * 0.185 * (v < 0.72 ? 1 : 1 - (v - 0.72) * 1.1);
    const y = 0.09 - v * 0.185;
    return post(0.09 + y * 0.96, 0.098 - z * z * 3.4 - y * 0.12, z);
  }, 6, 6, {
    bone: 'steer', one: 'white', two: 'trim', shine: T.plastic, mud: (s) => 0.2 + 0.45 * s, uv: ART.plate, other: true, under: { one: 'black', two: 'black' },
  }, 0.004);
}

function drive(M, low) {
  const ring = new THREE.TorusGeometry(0.066, 0.0065, low ? 4 : 6, low ? 14 : 34);
  M.add(ring, { bone: 'cranks', one: 'black', shine: T.metal, mud: 0.4 }, [BB[0], BB[1], 0.05]);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * Math.PI * 2 + 0.6;
    M.rod([[BB[0], BB[1], 0.05], [BB[0] + Math.cos(a) * 0.066, BB[1] + Math.sin(a) * 0.066, 0.05]], [0.012, 0.007], { bone: 'cranks', one: 'black', shine: T.metal, round: 5 });
  }
  M.rod([[BB[0], BB[1], -0.088], [BB[0], BB[1], 0.088]], 0.0145, { bone: 'cranks', one: 'metal', shine: T.metal, round: 10 });
  [1, -1].forEach((s, i) => {
    M.skin([
      { p: [BB[0], BB[1], s * 0.078], a: 0.022, b: 0.01, n: 2.6 }, { p: [BB[0] + s * CRANK * 0.5, BB[1], s * 0.086], a: 0.0155, b: 0.0095, n: 3 }, { p: [BB[0] + s * CRANK, BB[1], s * 0.094], a: 0.0165, b: 0.009, n: 2.6 },
    ], { bone: 'cranks', one: 'black', shine: T.paint, mud: 0.35, up: [0, 1, 0], round: 10, along: 6 });
    /* a flat pedal, its body and its pins */
    const bone = i ? 'pedalL' : 'pedalR';
    const at = (x, y, z) => placed(bone, x, y, z);
    const tilt = Math.atan2(REST_AT[BONES.indexOf(bone) * 16 + 1], REST_AT[BONES.indexOf(bone) * 16]);
    M.brick(0.104, 0.016, 0.1, 0.004, { bone, one: 'trim', shine: T.metal, mud: 0.4 }, at(0, 0, 0), [0, 0, tilt]);
    M.rod([at(0, 0, -s * 0.045), at(0, 0, -s * 0.085)], 0.009, { bone, one: 'metal', shine: T.metal, round: 8 });
    if (!low) {
      for (const x of [-0.045, 0.045]) {
        for (const z of [-0.036, 0, 0.036]) {
          M.rod([at(x, -0.0135, z), at(x, 0.0135, z)], 0.0022, { bone, one: 'metal', shine: T.metal, round: 3, ends: ['open', 'open'] });
        }
      }
    }
  });
}

/* A WHEEL about its axle: the tyre with its blocks, the rim, spokes laced
 * across, hub and disc. */
function wheel(M, bone, [ax, ay], rotor, low) {
  const TR = 0.0315;
  const R0 = WHEEL_R - TR - 0.004;
  const N = M.count(52, 22);
  const K = M.count(12, 6);
  const P = [];
  for (let i = 0; i <= K; i += 1) {
    /* round the tyre's section from bead to bead, the tread its middle */
    const w = -2.35 + (i / K) * 4.7;
    for (let j = 0; j <= N; j += 1) {
      const a = (j / N) * Math.PI * 2;
      const r = R0 + Math.cos(w) * TR;
      const box = low && Math.abs(w) < 0.8 ? ART.tread : ART.tyre;
      P.push({
        p: [ax + Math.cos(a) * r, ay + Math.sin(a) * r, Math.sin(w) * TR], s: Math.abs(w), a: w, uv: [box[0] + (box[2] - box[0]) * (1 - j / N), box[1] + (box[3] - box[1]) * (i / K)],
      });
    }
  }
  const mud = (s) => (s < 1 ? 0.95 : 0.95 - (s - 1) * 0.55);
  M.grid(P, K + 1, N + 1, {
    bone, one: 'tyre', two: 'grey', tone: (s) => (s < 0.9 ? 0.8 : 1.05), shine: T.rubber, mud,
  }, { flip: false });
  if (!low) {
    /* the blocks: pairs down the middle, one a side on the shoulder */
    const n = 42;
    for (let k = 0; k < n; k += 1) {
      for (const [w, off, l, wd, h] of [[-0.27, 0, 0.022, 0.0135, 0.0075], [0.27, 0, 0.022, 0.0135, 0.0075], [-1.05, 0.5, 0.022, 0.0125, 0.0085], [1.05, 0.5, 0.022, 0.0125, 0.0085]]) {
        const a = ((k + off) / n) * Math.PI * 2;
        block(M, bone, ax, ay, a, w, R0, TR, l, wd, h, k % 2);
      }
    }
  }
  /* the rim: a deep section, its name round it */
  const Q = [];
  const sec = [[-0.0145, 0.004], [-0.0155, -0.004], [-0.012, -0.022], [0, -0.031], [0.012, -0.022], [0.0155, -0.004], [0.0145, 0.004]];
  const RR = R0 - TR * 0.66;
  sec.forEach(([z, y], i) => {
    for (let j = 0; j <= N; j += 1) {
      const a = (j / N) * Math.PI * 2;
      const v = i / (sec.length - 1);
      Q.push({
        p: [ax + Math.cos(a) * (RR + y), ay + Math.sin(a) * (RR + y), z], s: v, a: 0, uv: [ART.rim[0] + (ART.rim[2] - ART.rim[0]) * (1 - j / N), ART.rim[1] + (ART.rim[3] - ART.rim[1]) * (v < 0.5 ? v : 1.5 - v)],
      });
    }
  });
  M.grid(Q, sec.length, N + 1, {
    bone, one: 'rim', two: 'trim', shine: T.paint, mud: 0.45,
  }, { flip: true });
  const spokes = low ? 10 : 28;
  for (let k = 0; k < spokes; k += 1) {
    const s = k % 2 ? 1 : -1;
    const a = (k / spokes) * Math.PI * 2;
    const h = a + (k % 4 < 2 ? 0.95 : -0.95);
    M.rod([[ax + Math.cos(h) * 0.025, ay + Math.sin(h) * 0.025, s * 0.03], [ax + Math.cos(a) * (RR - 0.026), ay + Math.sin(a) * (RR - 0.026), s * 0.004]], low ? 0.0026 : 0.0016, {
      bone, one: 'dark', shine: T.metal, round: 4, sides: 3, ends: ['open', 'open'],
    });
  }
  M.skin([{ p: [ax, ay, -0.045], a: 0.024 }, { p: [ax, ay, -0.03], a: 0.029 }, { p: [ax, ay, -0.016], a: 0.017 }, { p: [ax, ay, 0.016], a: 0.017 }, { p: [ax, ay, 0.03], a: 0.029 }, { p: [ax, ay, 0.045], a: 0.024 }], { bone, one: 'trim', shine: T.metal, mud: 0.3, up: [1, 0, 0], round: 14, along: 8, ends: ['flat', 'flat'] });
  /* the disc: a band with holes in its drawing, on five arms */
  const D = new THREE.RingGeometry(rotor - 0.017, rotor, low ? 16 : 40, 1);
  D.deleteAttribute('uv');
  const E = D.clone();
  E.rotateY(Math.PI);
  for (const [g, z] of [[D, -0.0525], [E, -0.0545]]) {
    M.add(g, { bone, one: 'metal', shine: T.metal, mud: 0.15 }, [ax, ay, z]);
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2;
    M.rod([[ax + Math.cos(a) * 0.02, ay + Math.sin(a) * 0.02, -0.05], [ax + Math.cos(a + 0.45) * (rotor - 0.014), ay + Math.sin(a + 0.45) * (rotor - 0.014), -0.0535]], 0.004, { bone, one: 'black', shine: T.metal, round: 4 });
  }
}

/* One block of a tyre, stood off its skin: a top and four sides. */
function block(M, bone, ax, ay, a, w, R0, TR, l, wd, h, odd) {
  const put = (da, dw, up) => {
    const an = a + da / WHEEL_R;
    const ww = w + dw / TR;
    const r = R0 + Math.cos(ww) * (TR + up);
    return [ax + Math.cos(an) * r, ay + Math.sin(an) * r, Math.sin(ww) * (TR + up)];
  };
  const x = l / 2;
  const y = wd / 2;
  const t = odd ? 0.8 : 1;
  const A = [put(-x, -y, -0.001), put(x, -y, -0.001), put(x, y, -0.001), put(-x, y, -0.001)];
  const B = [put(-x * 0.8 * t, -y * 0.8, h), put(x * 0.8, -y * 0.8, h), put(x * 0.8, y * 0.8, h), put(-x * 0.8 * t, y * 0.8, h)];
  const mid = put(0, 0, h * 0.4);
  const face = (q, o) => {
    M.grid([q[0], q[1], q[3], q[2]].map((p, i) => ({ p, s: 0, a: 0, uv: [0.01, 0.01 + i * 1e-4] })), 2, 2, o, { inside: mid });
  };
  face(B, { bone, one: 'knob', shine: T.rubber, tone: 1.5, mud: 0.75 });
  for (let k = 0; k < 4; k += 1) {
    face([A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]], { bone, one: 'soot', shine: T.rubber, mud: 0.95 });
  }
}

/* CLOTH over a joint: ridges that run across it, deepest in the crook. */
const fold = (n, deep, from, to, phase = 0) => (s, w) => {
  if (s < from || s > to) {
    return 0;
  }
  const u = (s - from) / (to - from);
  const env = Math.sin(u * Math.PI);
  return env * deep * (0.35 + 0.65 * Math.max(0, -Math.cos(w))) * Math.sin(u * n * Math.PI * 2 + Math.sin(w * 2 + phase) * 1.3);
};

function legs(M, low) {
  [1, -1].forEach((s, i) => {
    const S = i ? 'L' : 'R';
    const th = `thigh${S}`;
    const sh = `shin${S}`;
    const T1 = (x, y = 0, z = 0) => placed(th, x, y, z * s);
    const S1 = (x, y = 0, z = 0) => placed(sh, x, y, z * s);
    /* the front of the leg, down it: what the drawing's middle is */
    const up = [REST_AT[BONES.indexOf(th) * 16 + 4], REST_AT[BONES.indexOf(th) * 16 + 5], REST_AT[BONES.indexOf(th) * 16 + 6]];
    const dn = [REST_AT[BONES.indexOf(sh) * 16 + 4], REST_AT[BONES.indexOf(sh) * 16 + 5], REST_AT[BONES.indexOf(sh) * 16 + 6]];
    const f1 = fold(3.5, 0.0085, 0.28, 0.72, s);
    const f2 = fold(2.5, 0.006, 0.0, 0.3, 1 + s);
    const f3 = fold(3, 0.0055, 0.72, 1, 2);
    M.skin([
      { p: T1(-0.035, 0.0, 0.0), a: 0.094, b: 0.086, w: 0.45 }, { p: T1(0.05, 0.002, 0.004), a: 0.097, b: 0.088, w: 0.85 }, { p: T1(0.17, 0.004, 0.002), a: 0.09, b: 0.081, w: 1 }, { p: T1(0.29, 0.004), a: 0.079, b: 0.072, w: 1 }, { p: T1(0.375, 0.006), a: 0.073, b: 0.068, w: 1.12 }, { p: mix3(T1(THIGH, 0.012), S1(0, 0.012), 0.5), a: 0.071, b: 0.067, w: 1.5 }, { p: S1(0.06, 0.01), a: 0.068, b: 0.064, w: 1.88 }, { p: S1(0.14, -0.008), a: 0.069, b: 0.063, w: 2 }, { p: S1(0.24, -0.01), a: 0.062, b: 0.058, w: 2 }, { p: S1(0.33, -0.004), a: 0.053, b: 0.05, w: 2 }, { p: S1(0.392, 0), a: 0.047, b: 0.046, w: 2 },
    ], {
      chain: ['pelvis', th, sh], one: 'pants', two: 'trim', shine: T.cloth, mud: (t) => 0.12 + 0.72 * t * t, up: [up, up, up, up, up, mix3(up, dn, 0.5), dn, dn, dn, dn, dn], seam: Math.PI, uv: ART.leg, round: 20, along: 30, least: 11, sides: 9, dome: 0.5,
      tone: (t, w) => 1 - 0.22 * Math.max(0, Math.cos(w * 1 - Math.PI)) * (t < 0.7 ? 1 : 0.4),
      bump: low ? null : (t, w) => f1(t, w) + f2(t, w) + f3(t, w),
    });
    /* THE SHOE: ankle, upper, and the sole a flat pedal's pins bite */
    const ft = `foot${S}`;
    const F1 = (x, y, z = 0) => placed(ft, x, y, z * s);
    const fu = [REST_AT[BONES.indexOf(ft) * 16 + 4], REST_AT[BONES.indexOf(ft) * 16 + 5], REST_AT[BONES.indexOf(ft) * 16 + 6]];
    M.skin([{ p: S1(0.33, -0.004), a: 0.034, w: 0 }, { p: S1(0.4, 0), a: 0.036, w: 0.4 }, { p: F1(ANKLE[0], ANKLE[1] - 0.02), a: 0.04, w: 1 }], { bones: [sh, ft], one: 'black', shine: T.cloth, up: [1, 0, 0], round: 12, along: 5 });
    M.skin([
      { p: F1(-0.158, 0.062), a: 0.034, b: 0.028, n: 2.3 }, { p: F1(-0.13, 0.071), a: 0.05, b: 0.036, n: 2.3 }, { p: F1(-0.085, 0.07), a: 0.05, b: 0.0385, n: 2.4 }, { p: F1(-0.035, 0.058), a: 0.04, b: 0.042, n: 2.5 }, { p: F1(0.02, 0.048), a: 0.031, b: 0.046, n: 2.5 }, { p: F1(0.065, 0.042), a: 0.0255, b: 0.044, n: 2.5 }, { p: F1(0.098, 0.036), a: 0.018, b: 0.033, n: 2.3 },
    ], {
      bone: ft, one: 'black', two: 'trim', shine: T.soft, mud: 0.62, up: fu, seam: Math.PI, uv: ART.shoe, turnUv: true, round: 16, along: 14, sides: 8, dome: 0.55,
    });
    M.skin([
      { p: F1(-0.158, 0.021), a: 0.012, b: 0.03, n: 3 }, { p: F1(-0.1, 0.02), a: 0.0125, b: 0.0395, n: 3 }, { p: F1(-0.03, 0.02), a: 0.0125, b: 0.043, n: 3 }, { p: F1(0.04, 0.02), a: 0.0125, b: 0.05, n: 3 }, { p: F1(0.1, 0.024), a: 0.012, b: 0.036, n: 3 },
    ], { bone: ft, one: 'sole', two: 'sole', shine: T.rubber, mud: 0.9, up: fu, round: 10, along: 10, sides: 6, dome: 0.8 });
  });
}

function trunk(M, low) {
  const P1 = (x, y = 0, z = 0) => placed('pelvis', x, y, z);
  const B1 = (x, y = 0, z = 0) => placed('belly', x, y, z);
  const C1 = (x, y = 0, z = 0) => placed('chest', x, y, z);
  const y = (b) => [REST_AT[BONES.indexOf(b) * 16 + 4], REST_AT[BONES.indexOf(b) * 16 + 5], REST_AT[BONES.indexOf(b) * 16 + 6]];
  const neg = (v) => v.map((q) => -q);
  /* the seat of the trousers */
  M.skin([
    { p: P1(-0.09, 0.012), a: 0.082, b: 0.118, n: 2.4 }, { p: P1(-0.045, 0.014), a: 0.112, b: 0.158, n: 2.4 }, { p: P1(0.02, 0.012), a: 0.116, b: 0.166, n: 2.3 }, { p: P1(0.11, 0.002), a: 0.1, b: 0.148, n: 2.2 },
  ], { bone: 'pelvis', one: 'pants', two: 'pants', shine: T.cloth, mud: (s) => 0.65 - 0.5 * s, tone: 0.92, up: y('pelvis'), round: 20, along: 9, sides: 10, dome: 0.42 });
  /* THE JERSEY, its seam up the front, loose over the guard on the back */
  const pf = neg(y('pelvis'));
  const bf = neg(y('belly'));
  const cf = neg(y('chest'));
  const f1 = fold(3, 0.0075, 0.02, 0.5, 0.4);
  M.skin([
    { p: P1(-0.055, 0.02), a: 0.132, b: 0.182, n: 2.3, w: 0 }, { p: P1(0.0, 0.016), a: 0.13, b: 0.18, n: 2.3, w: 0.35 }, { p: P1(0.075, 0.008), a: 0.12, b: 0.168, n: 2.3, w: 1.1 }, { p: B1(0.0, 0.004), a: 0.12, b: 0.164, n: 2.3, w: 2 }, { p: C1(-0.16, 0.006), a: 0.126, b: 0.176, n: 2.3, w: 2.6 }, { p: C1(-0.085, 0.01), a: 0.13, b: 0.19, n: 2.3, w: 3 }, { p: C1(-0.01, 0.01), a: 0.12, b: 0.186, n: 2.2, w: 3 }, { p: C1(0.045, 0.014), a: 0.092, b: 0.132, n: 2.1, w: 3 }, { p: C1(0.082, 0.02), a: 0.066, b: 0.078, w: 3 },
  ], {
    chain: ['hem', 'pelvis', 'belly', 'chest'], one: 'kit', two: 'trim', shine: T.cloth, mud: (s, w) => 0.5 * (1 - s) * Math.max(0, -Math.cos(w)) + 0.06, up: [pf, pf, pf, bf, cf, cf, cf, cf, cf], uv: ART.torso, round: 28, along: 26, least: 9, sides: 12, ends: ['open', 'round'], dome: 0.12,
    tone: (s, w) => 1 - 0.2 * Math.max(0, Math.cos(w)),
    bump: low ? null : (s, w) => f1(s, w) + (s < 0.06 ? 0.006 * Math.sin(w * 7) * (1 - s / 0.06) : 0),
  });
  /* the inside of the hem, dark */
  M.skin([{ p: P1(-0.05, 0.02), a: 0.128, b: 0.178, n: 2.3 }, { p: P1(0.02, 0.012), a: 0.08, b: 0.12, n: 2.3 }], { bone: 'hem', one: 'soot', shine: T.cloth, up: pf, round: 18, along: 1, ends: ['open', 'flat'], sides: 10 });
  /* the collar and the neck, in a balaclava's black */
  M.skin([{ p: C1(0.07, 0.02), a: 0.068, b: 0.076, w: 0 }, { p: C1(0.1, 0.022), a: 0.061, b: 0.066, w: 0 }], { bone: 'chest', one: 'trim', shine: T.cloth, up: cf, round: 16, along: 2, ends: ['open', 'flat'] });
  M.skin([{ p: C1(0.05, 0.015), a: 0.064, w: 0 }, { p: placed('head', 0.012, 0.03, 0), a: 0.064, w: 0.5 }, { p: placed('head', 0.045, 0.09, 0), a: 0.066, w: 1 }], { bones: ['chest', 'head'], one: 'soot', shine: T.cloth, up: cf, round: 12, along: 4 });
}

function arms(M, low) {
  [1, -1].forEach((s, i) => {
    const S = i ? 'L' : 'R';
    const up = `upper${S}`;
    const fo = `fore${S}`;
    const ha = `hand${S}`;
    const U1 = (x, y = 0, z = 0) => placed(up, x, y, z * s);
    const F1 = (x, y = 0, z = 0) => placed(fo, x, y, z * s);
    const y1 = [4, 5, 6].map((k) => REST_AT[BONES.indexOf(up) * 16 + k]);
    const y2 = [4, 5, 6].map((k) => REST_AT[BONES.indexOf(fo) * 16 + k]);
    const f1 = fold(3, 0.0075, 0.3, 0.75, s);
    const f2 = fold(2.5, 0.005, 0.76, 1, 1);
    M.skin([
      { p: U1(-0.075, -0.012), a: 0.078, b: 0.082, w: 0 }, { p: U1(-0.02, 0.002), a: 0.083, b: 0.086, w: 0.45 }, { p: U1(0.05, 0.002), a: 0.076, b: 0.078, w: 1 }, { p: U1(0.14, 0.0), a: 0.067, b: 0.068, w: 1 }, { p: U1(0.235, 0.002), a: 0.061, b: 0.062, w: 1.08 }, { p: mix3(U1(UPPER, 0.008), F1(0, 0.008), 0.5), a: 0.059, b: 0.06, w: 1.5 }, { p: F1(0.055, 0.004), a: 0.058, b: 0.058, w: 1.92 }, { p: F1(0.12, 0), a: 0.053, b: 0.053, w: 2 }, { p: F1(0.18, 0), a: 0.044, b: 0.046, w: 2 }, { p: F1(0.222, 0), a: 0.037, b: 0.041, w: 2 },
    ], {
      chain: ['chest', up, fo], one: 'kit', two: 'trim', shine: T.cloth, mud: (t) => 0.06 + 0.4 * t, up: [y1, y1, y1, y1, y1, mix3(y1, y2, 0.5), y2, y2, y2, y2], seam: Math.PI, uv: ART.sleeve, ends: ['round', 'flat'], round: 16, along: 20, least: 10, sides: 8,
      tone: (t, w) => 1 - 0.18 * Math.max(0, -Math.cos(w)),
      bump: low ? null : (t, w) => f1(t, w) + f2(t, w),
    });
    glove(M, s, S, ha, fo, F1, low);
  });
}

/* A HAND ROUND THE GRIP: the back of it and the palm, three fingers round
 * the bar and one out on the brake, and a thumb under. */
function glove(M, s, S, ha, fo, F1, low) {
  const g = [GRIP[0], GRIP[1], s * GRIP[2]];
  const at = (x, y, z) => [g[0] + x, g[1] + y, g[2] + s * z];
  const wr = placed(ha, WRIST[0], WRIST[1], s * WRIST[2]);
  const o = {
    one: 'glove', two: 'trim', shine: T.soft, mud: 0.25, up: [0.3, 0.95, 0],
  };
  /* the cuff over the wrist */
  const y2 = [4, 5, 6].map((k) => REST_AT[BONES.indexOf(fo) * 16 + k] * (REST_AT[BONES.indexOf(fo) * 16 + 5] < 0 ? -1 : 1));
  M.skin([{ p: F1(FORE - 0.055), a: 0.029, b: 0.033, w: 0 }, { p: F1(FORE - 0.03), a: 0.031, b: 0.035, w: 0.2 }, { p: wr, a: 0.0325, b: 0.0405, n: 2.3, w: 1 }], { ...o, up: [y2, y2, o.up], bones: [fo, ha], two: 'glove', round: 12, along: 4, ends: ['flat', 'flat'] });
  M.skin([
    { p: wr, a: 0.026, b: 0.034, n: 2.4 }, { p: at(-0.04, 0.034, 0.002), a: 0.0255, b: 0.041, n: 2.5 }, { p: at(-0.008, 0.03, 0.004), a: 0.02, b: 0.043, n: 2.6 }, { p: at(0.012, 0.022, 0.004), a: 0.015, b: 0.041, n: 2.6 },
  ], {
    ...o, bone: ha, uv: ART.glove, seam: Math.PI, round: 14, along: 8, dome: 0.8, sides: 7,
  });
  if (low) {
    M.skin([{ p: at(0.012, 0.026, 0), a: 0.012, b: 0.042, n: 2.8 }, { p: at(0.03, 0.006, 0), a: 0.012, b: 0.041, n: 2.8 }, { p: at(0.014, -0.02, 0), a: 0.011, b: 0.039, n: 2.8 }], { ...o, bone: ha, two: 'glove', up: [1, 0.4, 0], round: 7, along: 3 });
    return;
  }
  for (const [z, r] of [[0.03, 0.0104], [0.008, 0.0112], [-0.0145, 0.0114]]) {
    M.skin([[0.004, 0.031], [0.025, 0.022], [0.0325, 0.0], [0.02, -0.021], [-0.004, -0.024]].map(([x, y], k) => ({ p: at(x, y, z), a: r * [1.08, 1.12, 1.04, 0.98, 0.85][k] })), { ...o, bone: ha, two: 'glove', up: [0, 0, 1], round: 7, along: 7, dome: 0.9, capRings: 2 });
  }
  M.skin([[-0.01, 0.03, -0.031], [0.026, 0.0295, -0.0345], [0.054, 0.016, -0.036], [0.077, 0.001, -0.0355], [0.084, -0.017, -0.034]].map(([x, y, z], k) => ({ p: at(x, y, z), a: [0.0128, 0.0126, 0.0118, 0.0106, 0.0094][k] })), { ...o, bone: ha, two: 'glove', up: [0, 0, 1], round: 7, along: 8, capRings: 2 });
  M.skin([[-0.05, 0.028, -0.016], [-0.031, 0.01, -0.036], [-0.012, -0.014, -0.046], [0.012, -0.024, -0.047]].map(([x, y, z], k) => ({ p: at(x, y, z), a: [0.02, 0.018, 0.0135, 0.0112][k] })), { ...o, bone: ha, two: 'glove', up: [0, 0, 1], round: 7, along: 6, capRings: 2 });
  /* the knuckles' guard */
  M.skin([[0.0, 0.0475, 0.034], [0.002, 0.0505, 0.01], [0.002, 0.0505, -0.014], [0.0, 0.0475, -0.034]].map((p) => ({ p: at(...p), a: 0.0055, b: 0.0095, n: 2.6 })), { ...o, bone: ha, one: 'trim', two: 'trim', shine: T.plastic, round: 8, along: 9 });
}

/* THE HELMET. Level by level: how far out at the brow, at the back and at
 * the side, and how pointed, off the middle of the skull. */
const SHELL = [
  /* y, front, back, side, square */
  [0.152, 0.012, 0.012, 0.012, 2], [0.146, 0.05, 0.055, 0.046, 2], [0.131, 0.088, 0.096, 0.078, 2.05], [0.105, 0.118, 0.128, 0.103, 2.1], [0.075, 0.134, 0.144, 0.116, 2.2], [0.05, 0.14, 0.15, 0.121, 2.25], [0.02, 0.146, 0.151, 0.1235, 2.25], [-0.012, 0.158, 0.149, 0.1235, 2.2], [-0.042, 0.18, 0.144, 0.122, 2.1], [-0.07, 0.2, 0.137, 0.118, 2], [-0.1, 0.2, 0.127, 0.112, 2], [-0.128, 0.178, 0.116, 0.104, 2.05],
];
const SKULL = [0.06, 0.128, 0];
function shellAt(row, a, grow = 0) {
  const [y, f, b, w, n] = SHELL[row];
  const c = Math.cos(a);
  const s = Math.sin(a);
  const e = 2 / n;
  const x = Math.sign(c) * Math.abs(c) ** e * ((c > 0 ? f : b) + grow);
  const z = Math.sign(s) * Math.abs(s) ** e * (w + grow);
  return [x, y, z];
}
function helmet(M, low) {
  const at = ([x, y, z]) => placed('head', SKULL[0] + x, SKULL[1] + y, z);
  const N = low ? 16 : 36;
  /* the port: from the brow's row to the chin's, sixty odd degrees a side */
  const wide = 0.36;
  const P = [];
  const rows = low ? [0, 2, 3, 5, 8, 9, 11] : SHELL.map((r, i) => i);
  for (const r of rows) {
    for (let j = 0; j <= N; j += 1) {
      const u = j / N;
      const a = (u - 0.5) * Math.PI * 2;
      const open = r > 5 && r < 8 && Math.abs(u - 0.5) < wide / 2 + 1e-6;
      P.push({
        p: at(shellAt(r, a)), s: r / 11, a, skip: open, uv: [ART.shell[2] + (ART.shell[0] - ART.shell[2]) * u, ART.shell[1] + (ART.shell[3] - ART.shell[1]) * (r / 11)],
      });
    }
  }
  if (low) {
    /* the two rows the port is between are next to each other here */
    const cols = N + 1;
    for (let j = 0; j <= N; j += 1) {
      const u = j / N;
      P[3 * cols + j].port = Math.abs(u - 0.5) < wide / 2 + 1e-6;
    }
  }
  const paint = {
    bone: 'head', one: 'trim', two: 'kit', shine: T.paint, mud: 0.14,
  };
  if (!low) {
    M.grid(P, rows.length, N + 1, paint, { loop: true, inside: at([0, 0, 0]) });
    /* its thickness, seen round the port and under the rim */
    M.skin(portLine(wide).map((p) => ({ p: at(p), a: 0.0062 })), { bone: 'head', one: 'soot', shine: T.rubber, up: [1, 0, 0], round: 5, along: 30, ends: ['flat', 'flat'] });
  } else {
    const cols = N + 1;
    M.grid(P.slice(0, 4 * cols), 4, cols, paint, { loop: false, inside: at([0, 0, 0]) });
    M.grid(P.slice(4 * cols), 3, cols, paint, { loop: false, inside: at([0, 0, 0]) });
    /* and the sides between them */
    for (const s of [-1, 1]) {
      const Q = [];
      for (const r of [5, 8]) {
        for (let j = 0; j <= 5; j += 1) {
          const u = 0.5 + s * (wide / 2 + (j / 5) * (0.5 - wide / 2));
          Q.push({ p: at(shellAt(r, (u - 0.5) * Math.PI * 2)), s: r / 11, a: 0, uv: [ART.shell[2] + (ART.shell[0] - ART.shell[2]) * u, ART.shell[1] + (ART.shell[3] - ART.shell[1]) * (r / 11)] });
        }
      }
      M.grid(Q, 2, 6, paint, { inside: at([0, 0, 0]) });
    }
  }
  const rim = [];
  for (let k = 0; k <= 24; k += 1) {
    rim.push(at(shellAt(11, (k / 24) * Math.PI * 2, -0.004)));
  }
  M.skin(rim.map((p) => ({ p, a: 0.0075 })), { bone: 'head', one: 'soot', shine: T.rubber, up: [0, 1, 0], round: 5, along: 24, ends: ['open', 'open'] });
  /* the dark inside it, and the face in the port */
  M.skin([{ p: at([-0.03, -0.11, 0]), a: 0.09, b: 0.088 }, { p: at([-0.005, -0.03, 0]), a: 0.112, b: 0.1 }, { p: at([-0.008, 0.045, 0]), a: 0.112, b: 0.104 }], { bone: 'head', one: 'soot', shine: T.cloth, up: [1, 0, 0], round: 14, along: 4, ends: ['flat', 'flat'] });
  /* THE GOGGLES: a frame, a lens bent round the face, a strap */
  const arc = (a, y, r) => at([Math.cos(a) * (0.128 + r) + 0.004, y, Math.sin(a) * (0.106 + r)]);
  M.sheet((u, v) => arc((u - 0.5) * 1.9, 0.034 - v * 0.066, 0.004 + 0.01 * Math.sin(v * Math.PI)), low ? 6 : 14, low ? 2 : 6, {
    bone: 'head', one: 'lens', two: 'glow', shine: T.glass,
  });
  for (const [y, k] of [[0.037, 1], [-0.034, -1]]) {
    const row = [];
    for (let j = 0; j <= 8; j += 1) {
      const a = (j / 8 - 0.5) * 2.02;
      const nose = k < 0 ? 0.012 * Math.exp(-((a * 4) ** 2)) : 0;
      row.push({ p: arc(a, y + nose, 0.004), a: 0.0085, b: 0.009 });
    }
    M.skin(row, { bone: 'head', one: 'kit', shine: T.plastic, up: [0, 1, 0], round: 7, along: 14 });
  }
  M.sheet((u, v) => {
    const a = 1.02 + (1 - u) * (Math.PI * 2 - 2.04);
    const p = shellAt(6, a, 0.0045);
    return at([p[0], p[1] + 0.017 - v * 0.034 - 0.012 * (1 - Math.cos(a)) * 0.5, p[2]]);
  }, low ? 10 : 28, 1, {
    bone: 'head', one: 'kit', two: 'black', shine: T.cloth, uv: ART.strap, other: true,
  });
  /* THE PEAK: out from the brow, arched, its two edges turned down */
  M.sheet((u, v) => {
    const z = (0.5 - u) * 2;
    const out = 0.085 + v * 0.17 - z * z * 0.035 * v;
    const w = 0.112 - v * 0.02;
    return at([out, 0.098 + v * 0.03 - z * z * (0.03 + 0.012 * v) - v * v * 0.014, z * w]);
  }, 12, 8, {
    bone: 'head', one: 'trim', two: 'trim', shine: T.paint, mud: 0.1, other: true, under: { one: 'black', two: 'black', shine: T.plastic },
  }, 0.006);
  /* a rib down it, the screws at its ends, the chin's vent */
  M.skin([[0.075, 0.108], [0.16, 0.121], [0.235, 0.118]].map(([x, y]) => ({ p: at([x, y, 0]), a: 0.006, b: 0.014, n: 2.6 })), { bone: 'head', one: 'kit', shine: T.paint, up: [0, 1, 0], round: 8, along: 6 });
  for (const s of [-1, 1]) {
    const p = shellAt(4, s * 1.25, 0.001);
    M.rod([at(p), at([p[0], p[1], p[2] + s * 0.006])], 0.0105, { bone: 'head', one: 'metal', shine: T.metal, round: 10 });
    M.skin([[0.187, -0.062, 0.03], [0.176, -0.066, 0.06], [0.148, -0.07, 0.085]].map(([x, y, z]) => ({ p: at([x, y - 0.012, s * z]), a: 0.0075, b: 0.006, n: 2.6 })), { bone: 'head', one: 'soot', shine: T.rubber, up: [0, 1, 0], round: 7, along: 6 });
  }
  M.skin([[0.196, -0.085, -0.026], [0.2045, -0.085, 0], [0.196, -0.085, 0.026]].map((p) => ({ p: at(p), a: 0.02, b: 0.006, n: 3 })), { bone: 'head', one: 'soot', shine: T.rubber, up: [0, 1, 0], round: 8, along: 6 });
}

/* Round the port, a little outside its edge. */
function portLine(wide) {
  const out = [];
  const a = wide * Math.PI;
  const lerpRow = (y0, y1, t, w) => mix3(shellAt(y0, w, 0.001), shellAt(y1, w, 0.001), t);
  for (let k = 0; k <= 12; k += 1) {
    out.push(shellAt(5, -a + (2 * a * k) / 12, 0.001));
  }
  out.push(lerpRow(5, 6, 1, a + 0.03), lerpRow(6, 7, 1, a + 0.03));
  for (let k = 0; k <= 12; k += 1) {
    out.push(shellAt(8, a - (2 * a * k) / 12, 0.001));
  }
  out.push(lerpRow(6, 7, 1, -a - 0.03), lerpRow(5, 6, 1, -a - 0.03), shellAt(5, -a, 0.001));
  return out;
}

const HIDDEN = new Set(['pelvis', 'belly', 'chest', 'hem', 'head'].map((n) => BONES.indexOf(n)));

const LEGS = new Set(['thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL'].map((n) => BONES.indexOf(n)));

/* The whole shape, stood still: `fine` is how many of its sides it has. */
export function riderMesh(low, fine = low ? 0.5 : 1) {
  const M = new Mesh(fine);
  frame(M, low);
  swing(M, low);
  shock(M, low);
  fork(M, low);
  cockpit(M, low);
  drive(M, low);
  wheel(M, 'wheelF', AXLE_F, 0.102, low);
  wheel(M, 'wheelR', AXLE_R, 0.1, low);
  legs(M, low);
  arms(M, low);
  trunk(M, low);
  helmet(M, low);
  /* the trunk and the helmet last, because all before them is what the rider
   * sees of the lot: and the tops of the sleeves with them, which
   * hang between a chest that is not drawn and an arm that comes from beside
   * the eye */
  const all = M.idx.length;
  const most = M.last((b1, b2) => LEGS.has(b1) || LEGS.has(b2));
  M.seen = M.last((b1, b2, w) => HIDDEN.has(b1) && (w < 0.96 || HIDDEN.has(b2)));
  /* and the legs before those, for a bike thrown flat under its rider */
  M.legless = M.seen - (all - most);
  return M;
}

/*
 * EVERY RIDER'S BIKE OFF ONE SHAPE. `skin(livery)` is a mesh of it in those
 * colours, `dress(mesh, livery)` puts another's on it, `pose` is the bones.
 */
export class RiderKit {
  constructor({
    low = false, fine, number = '27', sky, under, sun, dust = 0xb8956e, wet = false,
  } = {}) {
    this.low = low;
    this.mesh = riderMesh(low, fine);
    this.shape = this.mesh.bake();
    this.triangles = this.mesh.triangles;
    this.picture = kitPicture({ low, number });
    this.number = number;
    this.colours = new Map();
    this.made = [this.shape];
    this.bones = [];
    this.paint = {
      sky, under, sun, dust, wet, low,
    };
    this.material = riderMaterial(this.picture, this.paint);
    this.others = new Map();
    this.shadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  }

  /* The race number on every kit of it: 27, or a winner's 1. */
  wear(number) {
    if (number !== this.number) {
      this.number = number;
      renumber(this.picture, number);
    }
  }

  /* How muddy it is: 1 as somebody is who has ridden the hill, 0 out of the
   * wash. A number the paint has anyway, so it costs nothing to change. */
  grubby(k = 1) {
    this.material.userData.uniforms.uMud.value = (this.paint.wet ? 0.95 : 0.62) * k;
  }

  /* The same paint with another number on it, for a rider who stands beside
   * others: on a picture half the size, made once a number, at a page and
   * never in a run. */
  numbered(number) {
    let m = this.others.get(number);
    if (!m) {
      const picture = kitPicture({ low: true, number });
      m = riderMaterial(picture, this.paint);
      m.userData.picture = picture;
      this.others.set(number, m);
    }
    return m;
  }

  /* The two sets of colours of a livery, kept once made. */
  of(livery) {
    const key = livery.join('|');
    let c = this.colours.get(key);
    if (!c) {
      c = this.mesh.colours(rolesOf(livery));
      this.colours.set(key, c);
    }
    return c;
  }

  skin(livery) {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(this.shape.attributes)) {
      g.setAttribute(name, a);
    }
    g.setIndex(this.shape.index);
    g.boundingSphere = this.shape.boundingSphere;
    const [one, two] = this.of(livery);
    g.setAttribute('aOne', new THREE.BufferAttribute(one.slice(), 4, true));
    g.setAttribute('aTwo', new THREE.BufferAttribute(two.slice(), 4, true));
    this.made.push(g);
    return this.hang(g, this.material);
  }

  /* What the rider sees of it from inside the helmet, while `mesh.inside`:
   * the same buffers up to where the trunk and the helmet start, and up to the
   * legs in a whip, where a knee came up beside the eye. The shadow
   * is still everybody's whole. */
  within(mesh) {
    const g = mesh.geometry;
    const { seen, legless } = this.mesh;
    mesh.onBeforeRender = () => {
      if (mesh.inside) {
        g.setDrawRange(0, mesh.flung ? legless : seen);
      }
    };
    mesh.onAfterRender = () => {
      g.setDrawRange(0, Infinity);
    };
  }

  /* A geometry of this kit's on a set of bones of its own. */
  hang(g, material) {
    const m = new THREE.SkinnedMesh(g, material);
    const s = new Bones();
    this.bones.push(s);
    m.bindMode = 'detached';
    m.skeleton = s;
    /* given, or the renderer works one out by posing every point */
    m.boundingSphere = this.shape.boundingSphere.clone();
    m.customDepthMaterial = this.shadow;
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    return m;
  }

  dress(mesh, livery) {
    const [one, two] = this.of(livery);
    const a = mesh.geometry.attributes;
    a.aOne.array.set(one);
    a.aTwo.array.set(two);
    a.aOne.needsUpdate = true;
    a.aTwo.needsUpdate = true;
  }

  dispose() {
    for (const g of this.made) {
      g.dispose();
    }
    for (const b of this.bones) {
      b.dispose();
    }
    this.picture.dispose();
    this.material.dispose();
    for (const m of this.others.values()) {
      m.userData.picture.dispose();
      m.dispose();
    }
    this.shadow.dispose();
  }
}

/* What a skinned mesh wants of a skeleton, with ./rig.js in place of a tree
 * of joints: the matrices are written straight into its texture. */
export class Bones {
  constructor() {
    const size = Math.ceil(Math.sqrt(BONES.length * 4) / 4) * 4;
    this.boneMatrices = new Float32Array(size * size * 4);
    this.boneTexture = new THREE.DataTexture(this.boneMatrices, size, size, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
    this.bones = [];
    this.set({ ...REST }, 0, 0);
  }

  /* `off` the rider's own joints when they are off the bike (./tumble.js) */
  set(p, steer, roll, off = null, u = 1) {
    pose(this.boneMatrices, p, steer, roll, off, u);
    this.boneTexture.needsUpdate = true;
  }

  /* the renderer asks this of every skeleton, once a frame */
  update() {}

  dispose() {
    this.boneTexture.dispose();
  }
}

/*
 * THE PAINT. Two colours a point and ./kitart.js's picture to say which, the
 * town's light on it, and then what a thing is made of: 0 cloth to 1 glass.
 */
export function riderMaterial(picture, {
  sky = 0xcfe4f2, under = 0x6a6478, sun = 0xfff2d8, dust = 0xb8956e, wet = false, low = false,
} = {}) {
  const m = cel({
    color: 0xffffff, bands: 3, tint: 0x5c5680, cache: false,
  });
  m.name = 'rider';
  const u = {
    uKit: { value: picture },
    uDust: { value: new THREE.Color(dust) },
    uSkyOn: { value: new THREE.Color(sky) },
    uLowOn: { value: new THREE.Color(under) },
    uSunOn: { value: new THREE.Color(sun) },
    uMud: { value: wet ? 0.95 : 0.62 },
  };
  const was = m.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  m.onBeforeCompile = function riderPaint(sh, r) {
    if (user) {
      user.call(this, sh, r);
    }
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aOne;\nattribute vec4 aTwo;\nvarying vec4 vOne;\nvarying vec4 vTwo;\nvarying vec2 vKit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOne = vec4( aOne.rgb * aOne.rgb, aOne.a );\n  vTwo = vec4( aTwo.rgb * aTwo.rgb, aTwo.a );\n  vKit = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uKit;
uniform vec3 uDust;
uniform vec3 uSkyOn;
uniform vec3 uLowOn;
uniform vec3 uSunOn;
uniform float uMud;
varying vec4 vOne;
varying vec4 vTwo;
varying vec2 vKit;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec4 kit = texture2D( uKit, vKit );
  float shine = vOne.a;
  {
    vec3 c = mix( vOne.rgb, vTwo.rgb, smoothstep( 0.38, 0.62, kit.b ) );
    c *= 0.4 + 1.2 * kit.g;
    c = mix( c, c * 0.12 + vec3( 0.004, 0.003, 0.008 ), smoothstep( 0.25, 0.75, kit.r ) );
    float mud = smoothstep( 0.0, 0.1, vTwo.a * uMud - ( 1.0 - kit.a ) * 0.92 );
    float film = vTwo.a * uMud * 0.34;
    c = mix( c, uDust * ( 0.72 + 0.4 * kit.a ), max( mud * 0.86, film ) );
    shine *= 1.0 - max( mud, film );
    diffuseColor.rgb *= c;
  }`)
      .replace('#include <opaque_fragment>', `{
    vec3 V = normalize( vViewPosition );
    vec3 N = normalize( normal );
    vec3 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
    float f = 1.0 - max( dot( N, V ), 0.0 );
    f *= f;
    float hard = smoothstep( 0.42, 0.72, shine );
    float metal = smoothstep( 0.76, 0.84, shine ) * ( 1.0 - smoothstep( 0.92, 0.97, shine ) );
    float glass = smoothstep( 0.92, 0.98, shine );
    float h = dot( reflect( -V, N ), up );
    float over = smoothstep( -0.02, 0.05, h );
    float line = over * ( 1.0 - smoothstep( 0.22, 0.27, h ) );
    vec3 seen = mix( uLowOn, uSkyOn, over );
    float k = hard * ( 0.05 + 0.42 * f ) * mix( 0.45, 1.0, over );
    /* metal is mostly what is round it, in its own colour */
    vec3 plate = diffuseColor.rgb * mix( vec3( 0.42 ), vec3( 1.9 ), over ) + seen * line * 0.3;
    outgoingLight = mix( outgoingLight, outgoingLight * 0.5 + plate * 0.55, metal * 0.75 );
    outgoingLight = mix( outgoingLight, seen, clamp( k + glass * ( 0.16 + 0.3 * over * smoothstep( 0.1, 0.5, h ) ), 0.0, 0.8 ) );
    outgoingLight += seen * line * hard * 0.1;
    /* cloth takes the sky along its edges, softly, and no highlight */
    outgoingLight += diffuseColor.rgb * uSkyOn * ( 1.0 - hard ) * smoothstep( 0.2, 0.75, f ) * ( 0.32 + 0.3 * dot( N, up ) );
#if NUM_DIR_LIGHTS > 0
    vec3 H = normalize( directionalLights[ 0 ].direction + V );
    float s = max( dot( N, H ), 0.0 );
    float edge = mix( 0.93, 0.988, hard );
    s = smoothstep( edge, edge + 0.008, s );
    outgoingLight = mix( outgoingLight, uSunOn, s * smoothstep( 0.18, 0.7, shine ) * ( glass > 0.5 ? 0.85 : 0.6 ) );
#endif
  }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `dhRider:${low ? 1 : 0}`;
  m.userData.uniforms = u;
  return m;
}
