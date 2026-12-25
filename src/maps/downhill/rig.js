/*
 * rig.js: where every moving part of a bike and its rider is, for one set
 * of ./shocks.js numbers. No browser in it: ./rider.js makes the shape that
 * hangs on it and ./bikes.js draws it.
 *
 * TWENTY NINE BONES, stood up from the ground: each wheel where its ground
 * is, the fork's lowers slid up their own axis to it, the swing arm turned
 * about its pivot to it, the shock between the arm and the frame as short as
 * that leaves it, and its coil squeezed to match. The feet are on the pedals
 * and the hands on the grips, wherever the cranks and the bars have them, and
 * the legs and arms are two lengths and a bend between those and the body, so
 * no bone in the rider ever changes length. When a leg will not reach the
 * hips come down to it, and when an arm will not the shoulders come forward.
 *
 * A BONE'S MATRIX HERE IS ALREADY A SKIN'S: how to get from where a point
 * lies on the bike stood still (REST) to where it is now.
 *
 * Metres, radians. x to the nose, y up, z to the right, the origin on the
 * ground between the wheels under the bottom bracket.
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

import { FRONT_X, REAR_X, WHEEL_R } from './shocks.js';

export const BONES = [
  'frame', 'steer', 'lowers', 'wheelF', 'arm', 'wheelR', 'damper', 'shaft', 'coil', 'cranks', 'pedalR', 'pedalL', 'pelvis', 'belly', 'chest', 'head', 'thighR', 'thighL', 'shinR', 'shinL', 'footR', 'footL', 'upperR', 'upperL', 'foreR', 'foreL', 'handR', 'handL', 'hem',
];
export const BONE = Object.fromEntries(BONES.map((n, i) => [n, i]));

/* THE BIKE, stood on its wheels with its rider on it: a 63 degree head
 * angle, a high pivot and a mullet's worth of nothing, 29 at both ends. */
export const BB = [0, 0.355, 0];
export const PIVOT = [0.015, 0.455, 0];
export const AXLE_F = [FRONT_X, WHEEL_R, 0];
export const AXLE_R = [REAR_X, WHEEL_R, 0];
export const AXIS = [-0.4540, 0.8910, 0];
/* a point the bars turn about, and the shock's two eyes */
export const HEAD = [0.482, 0.931, 0];
export const EYE_ARM = [-0.095, 0.665, 0];
export const EYE_FRAME = [0.262, 0.6, 0];
export const GRIP = [0.452, 1.062, 0.355];
export const CRANK = 0.168;
export const PEDAL_Z = 0.175;

/* THE RIDER, one metre seventy eight. */
export const HIP = [-0.25, 1.09, 0];
export const HIP_Z = 0.092;
export const TRUNK = 0.47;
export const SHOULDER = [0.12, 1.38, 0];
export const SHOULDER_Z = 0.188;
export const THIGH = 0.43;
export const SHIN = 0.425;
export const UPPER = 0.295;
export const FORE = 0.255;
/* the ankle over the pedal's middle and the wrist off the grip's */
export const ANKLE = [-0.105, 0.112, 0.004];
export const WRIST = [-0.068, 0.038, -0.004];
export const NECK = [0.075, 0.075, 0];
export const SKULL = [0.06, 0.128, 0];
/* how thick an arm is to the rider whose it is */
const SLIM = 0.76;
const SADDLE = 0.925;

const N = BONES.length;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* Matrices are sixteen numbers by columns, in one array for all the bones. */
const at = (b) => b * 16;

function frameOf(M, o, px, py, pz, xx, xy, xz, zx, zy, zz) {
  /* x along, z about: y is what is left */
  const xl = 1 / (Math.sqrt(xx * xx + xy * xy + xz * xz) || 1);
  const ax = xx * xl;
  const ay = xy * xl;
  const az = xz * xl;
  let bx = zy * az - zz * ay;
  let by = zz * ax - zx * az;
  let bz = zx * ay - zy * ax;
  const bl = 1 / (Math.sqrt(bx * bx + by * by + bz * bz) || 1);
  bx *= bl;
  by *= bl;
  bz *= bl;
  M[o] = ax;
  M[o + 1] = ay;
  M[o + 2] = az;
  M[o + 4] = bx;
  M[o + 5] = by;
  M[o + 6] = bz;
  M[o + 8] = ay * bz - az * by;
  M[o + 9] = az * bx - ax * bz;
  M[o + 10] = ax * by - ay * bx;
  M[o + 12] = px;
  M[o + 13] = py;
  M[o + 14] = pz;
  M[o + 15] = 1;
}

/* From three turns, yaw about y then pitch about z then roll about x. */
function turned(M, o, px, py, pz, yaw, pitch, roll) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  M[o] = cy * cp;
  M[o + 1] = sp;
  M[o + 2] = -sy * cp;
  M[o + 4] = -cy * sp * cr + sy * sr;
  M[o + 5] = cp * cr;
  M[o + 6] = sy * sp * cr + cy * sr;
  M[o + 8] = cy * sp * sr + sy * cr;
  M[o + 9] = -cp * sr;
  M[o + 10] = -sy * sp * sr + cy * cr;
  M[o + 12] = px;
  M[o + 13] = py;
  M[o + 14] = pz;
  M[o + 15] = 1;
}

/* A turned over B, into O at o: none of them may be the same place. */
function times(O, o, A, a, B, b) {
  for (let c = 0; c < 4; c += 1) {
    const x = B[b + c * 4];
    const y = B[b + c * 4 + 1];
    const z = B[b + c * 4 + 2];
    const w = c === 3 ? 1 : 0;
    O[o + c * 4] = A[a] * x + A[a + 4] * y + A[a + 8] * z + A[a + 12] * w;
    O[o + c * 4 + 1] = A[a + 1] * x + A[a + 5] * y + A[a + 9] * z + A[a + 13] * w;
    O[o + c * 4 + 2] = A[a + 2] * x + A[a + 6] * y + A[a + 10] * z + A[a + 14] * w;
    O[o + c * 4 + 3] = w;
  }
}

function over(M, o, x, y, z, out) {
  out[0] = M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12];
  out[1] = M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13];
  out[2] = M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14];
  return out;
}

/* The way back of a matrix that only turns and moves. */
function back(O, o, M) {
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      O[o + c * 4 + r] = M[o + r * 4 + c];
    }
    O[o + r * 4 + 3] = 0;
  }
  for (let r = 0; r < 3; r += 1) {
    O[o + 12 + r] = -(O[o + r] * M[o + 12] + O[o + 4 + r] * M[o + 13] + O[o + 8 + r] * M[o + 14]);
  }
  O[o + 15] = 1;
}

/*
 * Two lengths from p to q bent towards a pole: the joint into J, and both
 * bones' frames, x along each, z about the hinge.
 */
function limb(M, o1, o2, p, q, l1, l2, polx, poly, polz, side, J) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const dz = q[2] - p[2];
  const L = Math.max(1e-4, Math.sqrt(dx * dx + dy * dy + dz * dz));
  const ux = dx / L;
  const uy = dy / L;
  const uz = dz / L;
  const D = clamp(L, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.999);
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const k = polx * ux + poly * uy + polz * uz;
  let nx = polx - ux * k;
  let ny = poly - uy * k;
  let nz = polz - uz * k;
  const nl = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
  nx *= nl;
  ny *= nl;
  nz *= nl;
  J[0] = p[0] + ux * x + nx * h;
  J[1] = p[1] + uy * x + ny * h;
  J[2] = p[2] + uz * x + nz * h;
  /* the hinge */
  const zx = (uy * nz - uz * ny) * side;
  const zy = (uz * nx - ux * nz) * side;
  const zz = (ux * ny - uy * nx) * side;
  frameOf(M, o1, p[0], p[1], p[2], J[0] - p[0], J[1] - p[1], J[2] - p[2], zx, zy, zz);
  frameOf(M, o2, J[0], J[1], J[2], q[0] - J[0], q[1] - J[1], q[2] - J[2], zx, zy, zz);
}

const A = new Float64Array(16);
const v0 = [0, 0, 0];
const v1 = [0, 0, 0];
const ank = [[0, 0, 0], [0, 0, 0]];
const wri = [[0, 0, 0], [0, 0, 0]];
const hipJ = [0, 0, 0];
const shoJ = [0, 0, 0];
const J = [0, 0, 0];

/*
 * HOW FAR A LIMB GOES towards straight, of a length asked: all of it till it is
 * `soft` out and then less and less, up to `most`. A knee that is let go dead
 * straight comes out of it like a jackknife: the last two centimetres of a leg
 * are ten of its knee, and that was a twitch at every landing.
 */
const outTo = (d, soft, most) => (d <= soft ? d : most - (most - soft) * Math.exp((soft - d) / (most - soft)));

/* A joint too far from what its limb has hold of, brought towards it: a
 * shoulder comes forward out of a turned back, and a hip out of a pelvis. */
function within(j, w, most) {
  const d = Math.sqrt((w[0] - j[0]) ** 2 + (w[1] - j[1]) ** 2 + (w[2] - j[2]) ** 2);
  if (d > most) {
    const k = 1 - most / d;
    for (let q = 0; q < 3; q += 1) {
      j[q] += (w[q] - j[q]) * k;
    }
  }
}

/* A turn about AXIS through HEAD. */
function steered(M, o, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  const x = AXIS[0];
  const y = AXIS[1];
  M[o] = t * x * x + c;
  M[o + 1] = t * x * y;
  M[o + 2] = -s * y;
  M[o + 3] = 0;
  M[o + 4] = t * x * y;
  M[o + 5] = t * y * y + c;
  M[o + 6] = s * x;
  M[o + 7] = 0;
  M[o + 8] = s * y;
  M[o + 9] = -s * x;
  M[o + 10] = c;
  M[o + 11] = 0;
  M[o + 12] = HEAD[0] - (M[o] * HEAD[0] + M[o + 4] * HEAD[1]);
  M[o + 13] = HEAD[1] - (M[o + 1] * HEAD[0] + M[o + 5] * HEAD[1]);
  M[o + 14] = -(M[o + 2] * HEAD[0] + M[o + 6] * HEAD[1]);
  M[o + 15] = 1;
}

/*
 * Every bone's own frame for the numbers in `p` (a Shocks, or anything with
 * the same names), the bars turned by `steer`, left positive, and the wheels
 * rolled by `roll`, into M.
 */
export function stand(M, p, steer = 0, roll = 0) {
  /* THE FRAME, nosed up or down about the height of the axles */
  const F = at(BONE.frame);
  const ct = Math.cos(p.tilt);
  const st = Math.sin(p.tilt);
  turned(M, F, st * WHEEL_R, WHEEL_R + p.heave - ct * WHEEL_R, 0, 0, p.tilt, 0);

  /* THE FORK: turned, then slid up its axis to where the wheel is held */
  steered(A, 0, steer);
  const S = at(BONE.steer);
  times(M, S, M, F, A, 0);
  over(M, S, AXLE_F[0], AXLE_F[1], 0, v0);
  const ax = M[S] * AXIS[0] + M[S + 4] * AXIS[1];
  const ay = M[S + 1] * AXIS[0] + M[S + 5] * AXIS[1];
  const az = M[S + 2] * AXIS[0] + M[S + 6] * AXIS[1];
  const slid = clamp((WHEEL_R + p.front - v0[1]) / ay, -0.075, 0.175);
  const L = at(BONE.lowers);
  for (let i = 0; i < 12; i += 1) {
    M[L + i] = M[S + i];
  }
  M[L + 12] = M[S + 12] + ax * slid;
  M[L + 13] = M[S + 13] + ay * slid;
  M[L + 14] = M[S + 14] + az * slid;
  M[L + 15] = 1;
  turned(A, 0, AXLE_F[0], AXLE_F[1], 0, 0, roll, 0);
  times(M, at(BONE.wheelF), M, L, A, 0);

  /* THE SWING ARM, about its pivot until its axle is where its wheel is */
  over(M, F, PIVOT[0], PIVOT[1], 0, v0);
  const rx = AXLE_R[0] - PIVOT[0];
  const ry = AXLE_R[1] - PIVOT[1];
  const len = Math.sqrt(rx * rx + ry * ry);
  const want = clamp((WHEEL_R + p.rear - v0[1]) / len, -0.75, 0.75);
  /* the angle down from straight back, now and stood still */
  const turn = clamp(-(Math.asin(want) - Math.asin(ry / len)), p.tilt - 0.42, p.tilt + 0.24);
  const R = at(BONE.arm);
  const ca = Math.cos(turn);
  const sa = Math.sin(turn);
  turned(M, R, v0[0] - (ca * PIVOT[0] - sa * PIVOT[1]), v0[1] - (sa * PIVOT[0] + ca * PIVOT[1]), 0, 0, turn, 0);
  turned(A, 0, AXLE_R[0], AXLE_R[1], 0, 0, roll, 0);
  times(M, at(BONE.wheelR), M, R, A, 0);

  /* THE SHOCK, from the arm's eye to the frame's */
  over(M, R, EYE_ARM[0], EYE_ARM[1], 0, v0);
  over(M, F, EYE_FRAME[0], EYE_FRAME[1], 0, v1);
  const sx = v1[0] - v0[0];
  const sy = v1[1] - v0[1];
  const sl = Math.sqrt(sx * sx + sy * sy);
  frameOf(M, at(BONE.shaft), v0[0], v0[1], 0, sx, sy, 0, 0, 0, 1);
  frameOf(M, at(BONE.damper), v1[0], v1[1], 0, sx, sy, 0, 0, 0, 1);
  /* the coil's own is squeezed along it, so that one is not only a turn */
  const C = at(BONE.coil);
  frameOf(M, C, v0[0], v0[1], 0, sx, sy, 0, 0, 0, 1);
  p.squeeze = sl;

  /* THE CRANKS, and level pedals on the ends of them */
  turned(A, 0, BB[0], BB[1], 0, 0, -p.crank, 0);
  times(M, at(BONE.cranks), M, F, A, 0);
  const heel = -0.1 + p.tilt * 0.4;
  for (let i = 0; i < 2; i += 1) {
    const s = i ? -1 : 1;
    over(M, at(BONE.cranks), s * CRANK, 0, s * PEDAL_Z, v0);
    /* the foot behind lies toes down a little and the one in front heel down */
    const lie = heel * (0.5 + 0.9 * clamp((v0[0] * s) / CRANK, -1, 1) * s) + 0.12;
    turned(M, at(BONE.pedalR + i), v0[0], v0[1], v0[2], 0, lie, 0);
    /* off it and out to the side, the toes with it */
    const kick = p.foot && (p.foot < 0) === (i === 0) ? Math.abs(p.foot) : 0;
    /* or on the ground beside the bike, both of them, stood astride it */
    const g = p.park || 0;
    turned(M, at(BONE.footR + i), (v0[0] - kick * 0.2) * (1 - g) + 0.075 * g, (v0[1] + kick * 0.2) * (1 - g) + 0.012 * g, (v0[2] + s * kick * 0.52) * (1 - g) + s * 0.255 * g, -s * (0.07 + 0.5 * kick + 0.14 * g), (lie - 0.3 * kick) * (1 - g), 0);
    over(M, at(BONE.footR + i), ANKLE[0], ANKLE[1], s * ANKLE[2], ank[i]);
  }
  /* THE HANDS, on the grips */
  for (let i = 0; i < 2; i += 1) {
    const s = i ? -1 : 1;
    turned(A, 0, GRIP[0], GRIP[1], s * GRIP[2], s * 0.12, -0.5 + p.elbows * 0.1, s * 0.1);
    times(M, at(BONE.handR + i), M, S, A, 0);
    if (p.free > 0) {
      /* off them, up and out wide */
      const H = at(BONE.handR + i) + 12;
      M[H] += (0.02 - M[H]) * p.free;
      M[H + 1] += (1.62 - M[H + 1]) * p.free;
      M[H + 2] += (s * 0.78 - M[H + 2]) * p.free;
    }
    if (p.fist > 0 && !i) {
      /* one of them up in the air, and it is shaken a little */
      const H = at(BONE.handR) + 12;
      M[H] += (0.06 - M[H]) * p.fist;
      M[H + 1] += (2.0 + 0.05 * Math.sin(p.idle * 11) - M[H + 1]) * p.fist;
      M[H + 2] += (0.33 - M[H + 2]) * p.fist;
    }
    if (p.slap && (p.slap < 0) === (i === 0)) {
      /* out to the side, flat, for a hand that is held out to it */
      const H = at(BONE.handR + i) + 12;
      const k = Math.abs(p.slap);
      M[H] += (0.34 - M[H]) * k;
      M[H + 1] += (1.42 - M[H + 1]) * k;
      M[H + 2] += (s * 0.86 - M[H + 2]) * k;
    }
    over(M, at(BONE.handR + i), WRIST[0], WRIST[1], s * WRIST[2], wri[i]);
  }

  /* THE TRUNK: hips and shoulders where the springs have them, brought to
   * its own length between the two */
  let hx = HIP[0] + p.hipX;
  let hy = HIP[1] + p.hipY;
  const hz = p.hipZ * (1 - (p.park || 0));
  let cx = SHOULDER[0] + p.chestX;
  let cy = SHOULDER[1] + p.chestY;
  const cz = p.chestZ - 0.1 * (p.slap || 0);
  if (p.park) {
    /* in front of the saddle, straight up on both legs, a hand or two still on
     * the bars */
    hx += (0.05 - hx) * p.park;
    hy += (0.955 - hy) * p.park;
    cx += (0.21 - 0.05 * p.fist - cx) * p.park;
    cy += (1.4 - cy) * p.park;
  }
  /* over the saddle or behind it, never in it */
  const low = SADDLE + p.heave + p.tilt * hx;
  if (hy < low && !(p.park > 0.5)) {
    const by = low - hy;
    hx -= by * 1.1;
    hy = Math.max(hy, low - clamp((-0.4 - hx) * 1.6, 0, 0.2));
  }
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < 2; i += 1) {
      /* a leg that will not reach brings the hips down to it */
      const a = ank[i];
      const dx = hx - a[0];
      const dy = hy - a[1];
      const dz = hz + (i ? -HIP_Z : HIP_Z) - a[2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const soft = (THIGH + SHIN) * 0.86;
      if (d > soft && !(p.foot && (p.foot < 0) === (i === 0))) {
        const k = 1 - outTo(d, soft, (THIGH + SHIN) * 0.985) / d;
        hx -= dx * k;
        hy -= dy * k;
      }
    }
    const up = clamp(cy - hy, -0.02, TRUNK * 0.93);
    const wide = cz - hz;
    const on = Math.sqrt(Math.max(0.01, TRUNK * TRUNK - up * up - wide * wide));
    const off = on - (cx - hx);
    cy = hy + up;
    cx += off * 0.6;
    hx -= off * 0.4;
    for (let i = 0; i < 2; i += 1) {
      const w = wri[i];
      const dx = w[0] - cx;
      const dy = w[1] - cy;
      const dz = w[2] - cz - (i ? -SHOULDER_Z : SHOULDER_Z);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const soft = (UPPER + FORE) * 0.86;
      if (d > soft) {
        const k = (1 - outTo(d, soft, (UPPER + FORE) * 0.975) / d) * (p.free > 0 ? 1 - p.free : (p.fist > 0 && !i ? 1 - p.fist : (p.slap && (p.slap < 0) === (i === 0) ? 1 - Math.abs(p.slap) : 1)));
        cx += dx * k;
        cy += dy * k;
      } else if (d < 0.25) {
        /* nor a chest through the bars */
        const k = 1 - 0.25 / Math.max(0.05, d);
        cx += dx * k;
        cy += dy * k;
      }
    }
  }
  const lie = Math.atan2(cy - hy, cx - hx);
  const slew = -Math.atan2(cz - hz, 0.45);
  const lean = p.roll2 || 0;
  const hips = p.hips || 0;
  turned(M, at(BONE.pelvis), hx, hy, hz, slew * 0.4 + hips, lie + 0.2, lean * 0.45);
  const mid = 0.02 + 0.05 * clamp(1 - (cy - hy) / 0.3, 0, 1);
  const bx = (hx + cx) / 2 - Math.sin(lie) * mid;
  const by = (hy + cy) / 2 + Math.cos(lie) * mid;
  turned(M, at(BONE.belly), bx, by, (hz + cz) / 2, slew * 0.6 + (p.twist + hips) * 0.5, lie, lean * 0.75);
  const Ch = at(BONE.chest);
  turned(M, Ch, cx, cy, cz, slew * 0.5 + p.twist, lie - 0.22, lean);
  turned(M, at(BONE.hem), hx, hy, hz, slew * 0.4 + hips + (p.flapZ || 0), lie + 0.2 + (p.flap || 0), lean * 0.45);

  /* THE HEAD, level with the world and not with the back */
  over(M, Ch, NECK[0], NECK[1], 0, v0);
  turned(M, at(BONE.head), v0[0], v0[1], v0[2], p.lookYaw, p.lookPitch, p.lookRoll);

  /* THE LEGS AND THE ARMS */
  for (let i = 0; i < 2; i += 1) {
    const s = i ? -1 : 1;
    over(M, at(BONE.pelvis), 0, -0.02, s * HIP_Z, hipJ);
    within(hipJ, ank[i], (THIGH + SHIN) * 0.995);
    /* the inside knee opens to a corner and the outside one leans on the bike */
    limb(M, at(BONE.thighR + i), at(BONE.shinR + i), hipJ, ank[i], THIGH, SHIN, 1, 0.3, s * (0.42 + s * p.knees * 0.34), 1, J);
    over(M, Ch, 0, -0.012, s * SHOULDER_Z, shoJ);
    if (p.inside) {
      /* seen by their own eyes the arms come in from the sides and from
       * behind, past a pair of shoulders nobody can see, and not up through
       * the lens */
      const e = p.eyed ? p.eyed[i] : null;
      if (e) {
        shoJ[0] = e[0];
        shoJ[1] = e[1];
        shoJ[2] = e[2];
      } else {
        shoJ[0] -= 0.1;
        shoJ[1] -= 0.05;
        shoJ[2] += s * 0.1;
      }
    }
    within(shoJ, wri[i], (UPPER + FORE) * 0.99);
    /* the elbow out over its grip and hung from the shoulder, the outside one
     * the higher. Held up at the shoulder's height instead, both arms stood
     * straight out to the sides from behind, and nobody rides like that. */
    limb(M, at(BONE.upperR + i), at(BONE.foreR + i), shoJ, wri[i], UPPER, FORE, -0.4, -0.9 + 0.4 * p.elbows - s * p.knees * 0.16, s * 0.7, 1, J);
    if (p.inside) {
      /* an arm a foot from the eye is drawn half as wide again as it is felt
       * to be, so that eye is given thinner ones, and the arm on the high side
       * of a bike laid over comes up before the hill: thinner again */
      const slim = SLIM - 0.2 * (p.over || 0);
      for (const o of [at(BONE.upperR + i), at(BONE.foreR + i)]) {
        for (let k = 4; k < 11; k += 1) {
          M[o + k] *= slim;
        }
      }
    }
  }
  return M;
}

/*
 * THE RIDER OFF THE BIKE (./tumble.js): `at` is thirteen joints in the bike's
 * own frame, hips, shoulders, the middle of the head, elbows, wrists, knees and
 * ankles, the right hand one of each pair first, and every bone of the rider
 * is laid between them over what stand() made of M. `u` from 0 to 1 is how far
 * the hands and feet have come off the bike, whose turn they had.
 */
const U = [0, 0, 0];
const R3 = [0, 0, 0];
const B3 = [0, 0, 0];
const jo = (at0, i, out) => {
  out[0] = at0[i * 3];
  out[1] = at0[i * 3 + 1];
  out[2] = at0[i * 3 + 2];
  return out;
};
const unit = (v) => {
  const l = 1 / (Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1);
  v[0] *= l;
  v[1] *= l;
  v[2] *= l;
  return v;
};
/* A bone at p with x along `a` turned by `by` about z, z nearest `c`. */
function along(M, o, p, a, c, by) {
  frameOf(M, o, p[0], p[1], p[2], a[0], a[1], a[2], c[0], c[1], c[2]);
  const cb = Math.cos(by);
  const sb = Math.sin(by);
  /* z over again: `c` need not have been square to `a` */
  for (let k = 0; k < 3; k += 1) {
    const x = M[o + k];
    const y = M[o + 4 + k];
    M[o + k] = x * cb + y * sb;
    M[o + 4 + k] = y * cb - x * sb;
  }
}
/* A bone's place put so that (x, y, z) of its own is at `p`. */
function hang(M, o, p, x, y, z) {
  for (let k = 0; k < 3; k += 1) {
    M[o + 12 + k] = p[k] - M[o + k] * x - M[o + 4 + k] * y - M[o + 8 + k] * z;
  }
}
const KEPT = new Float64Array(9);
function eased(M, o, u) {
  if (u >= 1) {
    return;
  }
  for (let c = 0; c < 3; c += 1) {
    for (let k = 0; k < 3; k += 1) {
      M[o + c * 4 + k] = KEPT[c * 3 + k] + (M[o + c * 4 + k] - KEPT[c * 3 + k]) * u;
    }
  }
}
function keep(M, o) {
  for (let c = 0; c < 3; c += 1) {
    for (let k = 0; k < 3; k += 1) {
      KEPT[c * 3 + k] = M[o + c * 4 + k];
    }
  }
}
const NOD = Math.atan2(SKULL[1], SKULL[0]);
export function lay(M, p, at0, u = 1) {
  const hip = [jo(at0, 0, [0, 0, 0]), jo(at0, 1, [0, 0, 0])];
  const sho = [jo(at0, 2, [0, 0, 0]), jo(at0, 3, [0, 0, 0])];
  const H = [0, 0, 0];
  const C = [0, 0, 0];
  for (let k = 0; k < 3; k += 1) {
    H[k] = (hip[0][k] + hip[1][k]) / 2;
    C[k] = (sho[0][k] + sho[1][k]) / 2;
    U[k] = C[k] - H[k];
  }
  const tall = Math.sqrt(U[0] * U[0] + U[1] * U[1] + U[2] * U[2]);
  unit(U);
  /* a trunk shorter than it is has a back bent in it */
  const bow = clamp((TRUNK - tall) * 4, 0, 0.55);
  for (let k = 0; k < 3; k += 1) {
    R3[k] = hip[0][k] - hip[1][k];
  }
  square(R3, U);
  along(M, at(BONE.pelvis), H, U, R3, 0.2 + bow);
  along(M, at(BONE.hem), H, U, R3, 0.2 + bow);
  for (let k = 0; k < 3; k += 1) {
    B3[k] = hip[0][k] - hip[1][k] + (sho[0][k] - sho[1][k]) * 0.5;
  }
  square(B3, U);
  const Be = at(BONE.belly);
  along(M, Be, [(H[0] + C[0]) / 2, (H[1] + C[1]) / 2, (H[2] + C[2]) / 2], U, B3, 0);
  const mid = 0.02 + 0.1 * bow;
  for (let k = 0; k < 3; k += 1) {
    M[Be + 12 + k] += M[Be + 4 + k] * mid;
    R3[k] = sho[0][k] - sho[1][k];
  }
  square(R3, U);
  const Ch = at(BONE.chest);
  along(M, Ch, C, U, R3, -0.22 - bow);

  /* THE HEAD, on the end of its neck, facing the way the chest does */
  over(M, Ch, NECK[0], NECK[1], 0, v0);
  jo(at0, 4, v1);
  for (let k = 0; k < 3; k += 1) {
    v1[k] -= v0[k];
  }
  unit(v1);
  square(R3, v1);
  along(M, at(BONE.head), v0, v1, R3, -NOD);

  for (let i = 0; i < 2; i += 1) {
    const s = i ? -1 : 1;
    jo(at0, 11 + i, ank[i]);
    over(M, at(BONE.pelvis), 0, -0.02, s * HIP_Z, hipJ);
    jo(at0, 9 + i, v0);
    within(hipJ, ank[i], (THIGH + SHIN) * 0.995);
    const Pe = at(BONE.pelvis);
    /* straight, a knee says nothing about which way it bends: the front */
    limb(M, at(BONE.thighR + i), at(BONE.shinR + i), hipJ, ank[i], THIGH, SHIN, v0[0] - hipJ[0] - M[Pe + 4] * 0.03, v0[1] - hipJ[1] - M[Pe + 5] * 0.03, v0[2] - hipJ[2] - M[Pe + 6] * 0.03, 1, J);
    const Sh = at(BONE.shinR + i);
    const Fo = at(BONE.footR + i);
    keep(M, Fo);
    /* the toes hang off the shin: up it is the foot's y */
    along(M, Fo, ank[i], [M[Sh + 4], M[Sh + 5], M[Sh + 6]], [M[Sh + 8], M[Sh + 9], M[Sh + 10]], -0.5);
    eased(M, Fo, u);
    hang(M, Fo, ank[i], ANKLE[0], ANKLE[1], s * ANKLE[2]);

    jo(at0, 7 + i, wri[i]);
    jo(at0, 5 + i, v0);
    over(M, Ch, 0, -0.012, s * SHOULDER_Z, shoJ);
    within(shoJ, wri[i], (UPPER + FORE) * 0.99);
    limb(M, at(BONE.upperR + i), at(BONE.foreR + i), shoJ, wri[i], UPPER, FORE, v0[0] - shoJ[0] + M[Ch + 4] * 0.03, v0[1] - shoJ[1] + M[Ch + 5] * 0.03, v0[2] - shoJ[2] + M[Ch + 6] * 0.03, 1, J);
    const Fr = at(BONE.foreR + i);
    const Ha = at(BONE.handR + i);
    keep(M, Ha);
    /* the back of the hand to the back of the arm */
    along(M, Ha, wri[i], [M[Fr], M[Fr + 1], M[Fr + 2]], [-M[Fr + 8], -M[Fr + 9], -M[Fr + 10]], 0.15);
    eased(M, Ha, u);
    hang(M, Ha, wri[i], WRIST[0], WRIST[1], s * WRIST[2]);
  }
  return M;
}
function square(v, u) {
  const d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
  v[0] -= u[0] * d;
  v[1] -= u[1] * d;
  v[2] -= u[2] * d;
  return unit(v);
}

/* Everything that is nought on a bike stood still, but for these. */
export const REST = {
  heave: 0, tilt: 0, front: 0, rear: 0, hipX: 0, hipY: 0, hipZ: 0, chestX: 0, chestY: 0, chestZ: 0, twist: 0, lookYaw: 0, lookPitch: 0, lookRoll: 0, crank: 0, knees: 0, elbows: 0.62, sway: 0, squeeze: 0,
};
export const REST_AT = stand(new Float64Array(N * 16), REST);
const HOME = new Float64Array(N * 16);
for (let b = 0; b < N; b += 1) {
  back(HOME, at(b), REST_AT);
}
const LONG = REST.squeeze;

/* A point on the bike stood still, given in a bone's own frame. */
export const placed = (bone, x, y, z) => over(REST_AT, at(BONE[bone]), x, y, z, [0, 0, 0]);

/* The skin's matrices for `p`, into `out` (Float32Array, 16 a bone). */
const NOW = new Float64Array(N * 16);
export function pose(out, p, steer, roll, off = null, u = 1) {
  stand(NOW, p, steer, roll);
  if (off) {
    lay(NOW, p, off, u);
  }
  const c = at(BONE.coil);
  const k = p.squeeze / LONG;
  NOW[c] *= k;
  NOW[c + 1] *= k;
  NOW[c + 2] *= k;
  for (let b = 0; b < N; b += 1) {
    times(out, at(b), NOW, at(b), HOME, at(b));
  }
  return out;
}

/* The thirteen joints ./tumble.js begins from, of the last bike posed, into
 * `out` in the world by the bike's own matrix `W`. */
const JOINT_OF = [['pelvis', 0, -0.02, HIP_Z], ['pelvis', 0, -0.02, -HIP_Z], ['chest', 0, -0.012, SHOULDER_Z], ['chest', 0, -0.012, -SHOULDER_Z], ['head', SKULL[0], SKULL[1], 0], ['foreR', 0, 0, 0], ['foreL', 0, 0, 0], ['handR', WRIST[0], WRIST[1], WRIST[2]], ['handL', WRIST[0], WRIST[1], -WRIST[2]], ['shinR', 0, 0, 0], ['shinL', 0, 0, 0], ['footR', ANKLE[0], ANKLE[1], ANKLE[2]], ['footL', ANKLE[0], ANKLE[1], -ANKLE[2]]];
export function jointsNow(out, W) {
  for (let i = 0; i < JOINT_OF.length; i += 1) {
    const [bone, x, y, z] = JOINT_OF[i];
    over(NOW, at(BONE[bone]), x, y, z, v0);
    over(W, 0, v0[0], v0[1], v0[2], v1);
    out[i * 3] = v1[0];
    out[i * 3 + 1] = v1[1];
    out[i * 3 + 2] = v1[2];
  }
  return out;
}

/* Where a bone's own origin is on the last bike posed, for a check. */
export const jointNow = (bone) => [NOW[at(BONE[bone]) + 12], NOW[at(BONE[bone]) + 13], NOW[at(BONE[bone]) + 14]];
