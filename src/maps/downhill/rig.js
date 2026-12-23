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
export const SKULL = [0.135, 0.185, 0];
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
    turned(M, at(BONE.footR + i), v0[0], v0[1], v0[2], -s * 0.07, lie, 0);
    over(M, at(BONE.footR + i), ANKLE[0], ANKLE[1], s * ANKLE[2], ank[i]);
  }
  /* THE HANDS, on the grips */
  for (let i = 0; i < 2; i += 1) {
    const s = i ? -1 : 1;
    turned(A, 0, GRIP[0], GRIP[1], s * GRIP[2], s * 0.12, -0.5 + p.elbows * 0.1, s * 0.1);
    times(M, at(BONE.handR + i), M, S, A, 0);
    over(M, at(BONE.handR + i), WRIST[0], WRIST[1], s * WRIST[2], wri[i]);
  }

  /* THE TRUNK: hips and shoulders where the springs have them, brought to
   * its own length between the two */
  let hx = HIP[0] + p.hipX;
  let hy = HIP[1] + p.hipY;
  const hz = p.hipZ;
  let cx = SHOULDER[0] + p.chestX;
  let cy = SHOULDER[1] + p.chestY;
  const cz = p.chestZ;
  /* OFF IT, in a fall: hands and feet let go of the bike, the body goes on
   * ahead of it down the trail and lies along that, limbs anyhow */
  const f = p.fall || 0;
  if (f > 0) {
    hx += 1.35 * f;
    hy += (0.62 - hy) * f;
    cx += (hx + 0.44 - cx) * f;
    cy += (0.8 - cy) * f;
    for (let i = 0; i < 2; i += 1) {
      const s = i ? -1 : 1;
      const [wr, an] = [wri[i], ank[i]];
      const to = [cx + (i ? 0.34 : 0.1), cy + (i ? 0.2 : -0.38), cz + s * 0.3];
      const at1 = [hx - (i ? 0.72 : 0.5), hy - (i ? 0.02 : 0.42), hz + s * 0.16];
      for (let q = 0; q < 3; q += 1) {
        wr[q] += (to[q] - wr[q]) * f;
        an[q] += (at1[q] - an[q]) * f;
      }
      turned(M, at(BONE.handR + i), wr[0] - WRIST[0], wr[1] - WRIST[1], wr[2] - s * WRIST[2], s * 0.12, -0.5 * (1 - f), s * 0.1);
      turned(M, at(BONE.footR + i), an[0] - ANKLE[0], an[1] - ANKLE[1], an[2] - s * ANKLE[2], -s * 0.3 * f, -0.9 * f, 0);
    }
  }
  /* over the saddle or behind it, never in it */
  const low = SADDLE + p.heave + p.tilt * hx;
  if (hy < low && f === 0) {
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
      const most = (THIGH + SHIN) * 0.985;
      if (d > most) {
        const k = 1 - most / d;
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
      const most = (UPPER + FORE) * 0.975;
      if (d > most) {
        const k = 1 - most / d;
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
  turned(M, at(BONE.pelvis), hx, hy, hz, slew * 0.4 + p.twist * 0.25, lie + 0.2, lean * 0.4);
  const mid = 0.02 + 0.05 * clamp(1 - (cy - hy) / 0.3, 0, 1);
  const bx = (hx + cx) / 2 - Math.sin(lie) * mid;
  const by = (hy + cy) / 2 + Math.cos(lie) * mid;
  turned(M, at(BONE.belly), bx, by, (hz + cz) / 2, slew * 0.6 + p.twist * 0.6, lie, lean * 0.7);
  const Ch = at(BONE.chest);
  turned(M, Ch, cx, cy, cz, slew * 0.5 + p.twist, lie - 0.22, lean);
  turned(M, at(BONE.hem), hx, hy, hz, slew * 0.4 + p.twist * 0.25 + (p.flapZ || 0), lie + 0.2 + (p.flap || 0), lean * 0.4);

  /* THE HEAD, level with the world and not with the back */
  over(M, Ch, NECK[0], NECK[1], 0, v0);
  turned(M, at(BONE.head), v0[0], v0[1], v0[2], p.lookYaw, p.lookPitch, p.lookRoll);

  /* THE LEGS AND THE ARMS */
  for (let i = 0; i < 2; i += 1) {
    const s = i ? -1 : 1;
    over(M, at(BONE.pelvis), 0, -0.02, s * HIP_Z, hipJ);
    within(hipJ, ank[i], (THIGH + SHIN) * 0.995);
    /* the inside knee comes out in a corner and the outside one leans in */
    limb(M, at(BONE.thighR + i), at(BONE.shinR + i), hipJ, ank[i], THIGH, SHIN, 1, 0.3, s * (0.42 - s * p.knees * 0.3), 1, J);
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
    limb(M, at(BONE.upperR + i), at(BONE.foreR + i), shoJ, wri[i], UPPER, FORE, -0.42, -0.55 + 0.75 * p.elbows, s * 0.95, 1, J);
  }
  return M;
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
export function pose(out, p, steer, roll) {
  stand(NOW, p, steer, roll);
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

/* Where a bone's own origin is on the last bike posed, for a check. */
export const jointNow = (bone) => [NOW[at(BONE[bone]) + 12], NOW[at(BONE[bone]) + 13], NOW[at(BONE[bone]) + 14]];
