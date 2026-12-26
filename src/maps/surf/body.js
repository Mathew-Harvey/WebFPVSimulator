/*
 * body.js: the bones of somebody on a big wave board. A pose is where the hips,
 * the chest, the hands and the feet are and which way each of them faces; from
 * that every joint is worked out, so an arm is as long bent as it is straight,
 * and a knee is where a knee would have to be.
 *
 * It used to be eight whole poses melted into each other by the card, and half
 * way from one to the next was a body whose shoulders, hips and hands had all
 * gone the same half of the way. Nobody turns like that. With joints, each of
 * them goes in its own time (./moves.js).
 *
 * Everything here is on the board: nose +x, up +y, the right rail +z, the deck
 * at nought, the left foot in front. Somebody with the other foot in front is
 * the same person in a mirror, which is done last of all.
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

export const THIGH = 0.46;
export const SHIN = 0.45;
export const UPPER = 0.3;
export const FORE = 0.27;

/* ---------------------------------------------------------------- */
/* A pose, as a row of numbers                                       */
/* ---------------------------------------------------------------- */

/* Where each thing is in the row. Of a pair the front one is first. */
export const HIP = 0;
export const CHEST = 3;
/* the way the hips and the chest face, rad: nought is at the right rail and a
 * quarter turn is at the nose */
export const HIPS = 6;
export const TURN = 7;
export const UP = 8;
export const KNEE = 11;
export const HAND = 17;
export const POINT = 23;
export const BACK = 29;
export const SHUT = 35;
export const ELBOW = 37;
export const LOOK = 43;
export const CROWN = 46;
export const FOOT = 49;
export const TOES = 55;
export const ARCH = 57;
/* a heel lifted off the deck, rad */
export const HEEL = 58;
/* the hair, blown back and to a side, rad */
export const HAIR = 60;
export const WIDE = 62;

/* STANDING, and every other pose is what is different from it: where the hips
 * and the chest are, the way each faces, the way the chest is up, where the
 * knees go, where each hand is, the way its fingers and the back of it point,
 * how far they are shut, where each elbow goes, and the way they look. */
export const STAND = {
  hip: [-0.07, 0.62, -0.13],
  chest: [0.12, 0.95, 0.05],
  hips: 28,
  turn: 46,
  up: [0.3, 1, 0.2],
  knee: [[0.75, 0.1, 0.8], [-0.12, 0.1, 1]],
  hand: [[0.62, 0.78, 0.3], [-0.42, 0.93, 0.2]],
  point: [[0.95, 0.0, 0.2], [-0.85, 0.05, 0.4]],
  back: [[0, 1, 0.2], [0.1, 1, 0.1]],
  shut: [0.25, 0.3],
  elbow: [[-0.2, -1, -0.3], [-0.2, -0.8, -0.8]],
  look: [1, -0.06, 0.32],
  crown: [0, 1, 0.05],
  foot: [[0.37, 0.0, -0.02], [-0.43, 0.0, 0.0]],
  toes: [42, 8],
  arch: 0.05,
  heel: [0, 0],
};
const rad = (d) => (d * Math.PI) / 180;

/* A pose written out as above, as its row. */
export function row(over = {}) {
  const q = { ...STAND, ...over };
  const v = new Float64Array(WIDE);
  v.set(q.hip, HIP);
  v.set(q.chest, CHEST);
  v[HIPS] = rad(q.hips);
  v[TURN] = rad(q.turn);
  const u = Math.hypot(...q.up);
  v.set(q.up.map((c) => c / u), UP);
  for (let i = 0; i < 2; i += 1) {
    const one = (a) => {
      const l = Math.hypot(...a) || 1;
      return a.map((c) => c / l);
    };
    v.set(one(q.knee[i]), KNEE + 3 * i);
    v.set(q.hand[i], HAND + 3 * i);
    v.set(one(q.point[i]), POINT + 3 * i);
    v.set(one(q.back[i]), BACK + 3 * i);
    v[SHUT + i] = q.shut[i];
    v.set(one(q.elbow[i]), ELBOW + 3 * i);
    v.set(q.foot[i], FOOT + 3 * i);
    v[TOES + i] = rad(q.toes[i]);
    v[HEEL + i] = rad(q.heel[i]);
  }
  const l = Math.hypot(...q.look);
  v.set(q.look.map((c) => c / l), LOOK);
  const c = Math.hypot(...q.crown);
  v.set(q.crown.map((k) => k / c), CROWN);
  v[ARCH] = q.arch;
  return v;
}

/* THE POSE THE FIGURE IS MADE IN: every joint about half way through what it
 * can do, so that none of them is ever bent far from how it was drawn. */
export const MADE = row({
  hip: [-0.05, 0.63, -0.1],
  chest: [0.04, 0.99, 0.0],
  hips: 45,
  turn: 52,
  up: [0.16, 1, 0.1],
  hand: [[0.5, 0.92, 0.12], [-0.34, 0.95, 0.28]],
  point: [[0.9, 0.1, 0.25], [-0.6, 0.05, 0.75]],
  back: [[0, 1, 0], [0, 1, 0]],
  shut: [0.3, 0.3],
  elbow: [[0.1, -1, -0.4], [-0.5, -0.8, -0.3]],
  look: [0.8, 0, 0.6],
  arch: 0.03,
});

/* ---------------------------------------------------------------- */
/* The bones                                                         */
/* ---------------------------------------------------------------- */

export const BOARD = 0;
export const PELVIS = 1;
export const BELLY = 2;
export const RIBS = 3;
export const NECK = 4;
export const HEAD = 5;
export const LOCKS = 6;
/* and these have a front one and a back one after it */
export const THIGHS = 7;
export const SHINS = 9;
export const FEET = 11;
export const UPPERS = 13;
export const FORES = 15;
export const WRISTS = 17;
export const HANDS = 19;
export const FINGERS = 21;
export const TIPS = 23;
export const BONES = 25;

/* A bone's own axes: where it starts, the way across, along and out in front. */
export const FW = 12;
export const frames = () => new Float64Array(BONES * FW);

/* The knuckles from the wrist, and the next joint from the knuckles, m. */
const PALM = 0.082;
const JOINT = 0.042;
/* The ball of a foot, ahead of the heel of it, m. */
const BALL = 0.11;
/* A leg is never quite straight. */
const REACH = (THIGH + SHIN) * 0.985;
/* and a wrist, and a neck, only go so far: the cosines of it */
const WRIST = 0.45;
const NECKS = 0.12;
/* and nothing goes nearer the middle of a chest than this, m */
const ROUND = 0.22;
/* how soon one is kept from going past the middle of it, m */
const OWN = 0.06;

const { sqrt, sin, cos, atan2 } = Math;

/* The frame at o: along (tx, ty, tz), in front as near (bx, by, bz) as goes. */
function face(F, i, x, y, z, tx, ty, tz, bx, by, bz) {
  const o = i * FW;
  let l = 1 / (sqrt(tx * tx + ty * ty + tz * tz) || 1);
  const ux = tx * l;
  const uy = ty * l;
  const uz = tz * l;
  const d = bx * ux + by * uy + bz * uz;
  let vx = bx - ux * d;
  let vy = by - uy * d;
  let vz = bz - uz * d;
  l = sqrt(vx * vx + vy * vy + vz * vz);
  if (l < 1e-6) {
    vx = uy;
    vy = -ux;
    vz = 0;
    l = sqrt(vx * vx + vy * vy) || 1;
  }
  vx /= l;
  vy /= l;
  vz /= l;
  F[o] = x;
  F[o + 1] = y;
  F[o + 2] = z;
  F[o + 3] = vy * uz - vz * uy;
  F[o + 4] = vz * ux - vx * uz;
  F[o + 5] = vx * uy - vy * ux;
  F[o + 6] = ux;
  F[o + 7] = uy;
  F[o + 8] = uz;
  F[o + 9] = vx;
  F[o + 10] = vy;
  F[o + 11] = vz;
}

/* Two bones from a to b with the joint out toward `pole`, each to its own
 * length whatever is asked; the frames of both, in F at i and j. */
const E = [0, 0, 0];
function limb(F, i, j, ax, ay, az, bx, by, bz, la, lb, px, py, pz) {
  let dx = bx - ax;
  let dy = by - ay;
  let dz = bz - az;
  let L = sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
  dx /= L;
  dy /= L;
  dz /= L;
  L = Math.max(Math.abs(la - lb) + 0.12, Math.min((la + lb) * 0.995, L));
  const x = (la * la - lb * lb + L * L) / (2 * L);
  const h = sqrt(Math.max(0, la * la - x * x));
  const d = px * dx + py * dy + pz * dz;
  let qx = px - dx * d;
  let qy = py - dy * d;
  let qz = pz - dz * d;
  const l = sqrt(qx * qx + qy * qy + qz * qz) || 1;
  qx /= l;
  qy /= l;
  qz /= l;
  const jx = ax + dx * x + qx * h;
  const jy = ay + dy * x + qy * h;
  const jz = az + dz * x + qz * h;
  E[0] = ax + dx * L;
  E[1] = ay + dy * L;
  E[2] = az + dz * L;
  /* the way out of the joint is in front of both */
  face(F, i, ax, ay, az, jx - ax, jy - ay, jz - az, qx, qy, qz);
  face(F, j, jx, jy, jz, E[0] - jx, E[1] - jy, E[2] - jz, qx, qy, qz);
}

/*
 * Every bone of the pose `v`, into F. Where it asks for what a body cannot do,
 * the body does what it can: the hips come down till both feet are on the
 * board, and a hand stops at the end of its arm.
 */
export function solve(v, F) {
  face(F, BOARD, 0, 0, 0, 0, 1, 0, 0, 0, 1);
  let hx = v[HIP];
  let hy = v[HIP + 1];
  let hz = v[HIP + 2];
  let cx = v[CHEST];
  let cy = v[CHEST + 1];
  let cz = v[CHEST + 2];

  /* THE BACK. The chest is as far from the hips as a back is long. */
  let lx = cx - hx;
  let ly = cy - hy;
  let lz = cz - hz;
  let long = sqrt(lx * lx + ly * ly + lz * lz) || 1e-5;
  lx /= long;
  ly /= long;
  lz /= long;
  const back = Math.max(0.36, Math.min(0.42, long));
  cx = hx + lx * back;
  cy = hy + ly * back;
  cz = hz + lz * back;
  long = back;
  let l = sqrt(v[UP] * v[UP] + v[UP + 1] * v[UP + 1] + v[UP + 2] * v[UP + 2]) || 1;
  const ux = v[UP] / l;
  const uy = v[UP + 1] / l;
  const uz = v[UP + 2] / l;
  /* the way the hips are up: some of the way the back goes */
  let sx = lx * 0.65;
  let sy = ly * 0.65 + 0.35;
  let sz = lz * 0.65;
  l = sqrt(sx * sx + sy * sy + sz * sz) || 1;
  sx /= l;
  sy /= l;
  sz /= l;
  const hs = sin(v[HIPS]);
  const hc = cos(v[HIPS]);

  /* THE LEGS, from feet that are on the board: so the hips are no further from
   * either than a leg is long. */
  for (let turn = 0; turn < 2; turn += 1) {
    face(F, PELVIS, hx, hy, hz, sx, sy, sz, hs, 0, hc);
    const p = PELVIS * FW;
    for (let i = 0; i < 2; i += 1) {
      const s = i === 0 ? -0.088 : 0.088;
      const x = hx + F[p + 3] * s - sx * 0.05;
      const y = hy + F[p + 4] * s - sy * 0.05;
      const z = hz + F[p + 5] * s - sz * 0.05;
      const t = v[TOES + i];
      const tx = sin(t);
      const tz = cos(t);
      const up = v[HEEL + i];
      /* the heel goes up about the ball of the foot */
      const cu = cos(up);
      const su = sin(up);
      const f = FOOT + 3 * i;
      const bx = v[f] + tx * (BALL - 0.05 - BALL * cu);
      const by = v[f + 1] + BALL * su;
      const bz = v[f + 2] + tz * (BALL - 0.05 - BALL * cu);
      /* up out of the foot, and the ankle over the heel of it */
      const ox = tx * su;
      const oy = cu;
      const oz = tz * su;
      face(F, FEET + i, bx, by, bz, ox, oy, oz, tx * cu, -su, tz * cu);
      const kx = bx + ox * 0.085;
      const ky = by + oy * 0.085;
      const kz = bz + oz * 0.085;
      const dx = kx - x;
      const dy = ky - y;
      const dz = kz - z;
      const d = sqrt(dx * dx + dy * dy + dz * dz);
      if (d > REACH && turn === 0) {
        const k = (d - REACH) / d;
        hx += dx * k;
        hy += dy * k;
        hz += dz * k;
        cx += dx * k;
        cy += dy * k;
        cz += dz * k;
      }
      if (turn === 1) {
        const n = KNEE + 3 * i;
        limb(F, THIGHS + i, SHINS + i, x, y, z, kx, ky, kz, THIGH, SHIN, v[n], v[n + 1], v[n + 2]);
      }
    }
  }

  const ts = sin(v[TURN]);
  const tc = cos(v[TURN]);
  face(F, RIBS, cx, cy, cz, ux, uy, uz, ts, 0, tc);
  /* half way up, half way round, and bent as the whole of it is */
  const mx = (hx + cx) / 2 + ((sx - ux) * long) / 8;
  const my = (hy + cy) / 2 + ((sy - uy) * long) / 8;
  const mz = (hz + cz) / 2 + ((sz - uz) * long) / 8;
  const wx = 1.5 * (cx - hx) - 0.25 * (sx + ux) * long;
  const wy = 1.5 * (cy - hy) - 0.25 * (sy + uy) * long;
  const wz = 1.5 * (cz - hz) - 0.25 * (sz + uz) * long;
  face(F, BELLY, mx, my, mz, wx, wy, wz, hs + ts, 0, hc + tc);
  {
    const b = BELLY * FW;
    for (let k = 0; k < 3; k += 1) {
      F[b + k] -= F[b + 9 + k] * v[ARCH];
    }
  }

  /* THE HEAD, which goes only as far round as a neck does */
  const r = RIBS * FW;
  const ax = F[r + 3];
  const ay = F[r + 4];
  const az = F[r + 5];
  const fx = F[r + 9];
  const fy = F[r + 10];
  const fz = F[r + 11];
  l = sqrt(v[LOOK] * v[LOOK] + v[LOOK + 1] * v[LOOK + 1] + v[LOOK + 2] * v[LOOK + 2]) || 1;
  let ex = v[LOOK] / l;
  let ey = v[LOOK + 1] / l;
  let ez = v[LOOK + 2] / l;
  const ahead = ex * fx + ey * fy + ez * fz;
  if (ahead < NECKS) {
    ex += fx * (NECKS - ahead);
    ey += fy * (NECKS - ahead);
    ez += fz * (NECKS - ahead);
    l = sqrt(ex * ex + ey * ey + ez * ez) || 1;
    ex /= l;
    ey /= l;
    ez /= l;
  }
  let nx = v[CROWN] * 0.7 + ux * 0.3;
  let ny = v[CROWN + 1] * 0.7 + uy * 0.3;
  let nz = v[CROWN + 2] * 0.7 + uz * 0.3;
  const e = nx * ex + ny * ey + nz * ez;
  nx -= ex * e;
  ny -= ey * e;
  nz -= ez * e;
  l = sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= l;
  ny /= l;
  nz /= l;
  let ox = ux + nx;
  let oy = uy + ny;
  let oz = uz + nz;
  l = sqrt(ox * ox + oy * oy + oz * oz) || 1;
  ox /= l;
  oy /= l;
  oz /= l;
  const px = cx + ux * 0.185;
  const py = cy + uy * 0.185;
  const pz = cz + uz * 0.185;
  const qx = px + ox * 0.128 + ex * 0.028;
  const qy = py + oy * 0.128 + ey * 0.028;
  const qz = pz + oz * 0.128 + ez * 0.028;
  face(F, NECK, px, py, pz, ox, oy, oz, ex + fx, ey + fy, ez + fz);
  face(F, HEAD, qx, qy, qz, nx, ny, nz, ex, ey, ez);
  {
    /* and the locks on it, blown about the crown of it */
    const h = HEAD * FW;
    const p1 = v[HAIR];
    const p2 = v[HAIR + 1];
    const rx = F[h + 3];
    const ry = F[h + 4];
    const rz = F[h + 5];
    face(F, LOCKS, qx + nx * 0.06, qy + ny * 0.06, qz + nz * 0.06, nx + ex * p1, ny + ey * p1, nz + ez * p1, ex + rx * p2 - nx * p1, ey + ry * p2 - ny * p1, ez + rz * p2 - nz * p1);
  }

  /* THE ARMS */
  for (let i = 0; i < 2; i += 1) {
    /* across a body is out to its right, and the front one is the left */
    const s = i === 0 ? -0.178 : 0.178;
    const h = HAND + 3 * i;
    let x = cx + ux * 0.062 + ax * s;
    let y = cy + uy * 0.062 + ay * s;
    let z = cz + uz * 0.062 + az * s;
    let ox1 = v[h];
    let oy1 = v[h + 1];
    let oz1 = v[h + 2];
    /* a hand stays on its own side of the chest: from one turn into the other the
     * shoulders are there before the hands are */
    const side = i === 0 ? -1 : 1;
    const past = -side * ((ox1 - cx) * ax + (oy1 - cy) * ay + (oz1 - cz) * az);
    const keep = (side * (past + sqrt(past * past + OWN * OWN))) / 2;
    ox1 += ax * keep;
    oy1 += ay * keep;
    oz1 += az * keep;
    /* and goes round it and not through it */
    let dx = ox1 - cx;
    let dy = oy1 - cy;
    let dz = oz1 - cz;
    /* (below it, round the back there is and not the way the chest leans) */
    const low = dx * lx + dy * ly + dz * lz < 0;
    const kx1 = low ? lx : ux;
    const ky1 = low ? ly : uy;
    const kz1 = low ? lz : uz;
    const high = dx * kx1 + dy * ky1 + dz * kz1;
    dx -= kx1 * high;
    dy -= ky1 * high;
    dz -= kz1 * high;
    const out = sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
    if (out < ROUND && high > -0.4 && high < 0.3) {
      const k = (ROUND - out) / out;
      ox1 += dx * k;
      oy1 += dy * k;
      oz1 += dz * k;
    }
    dx = ox1 - x;
    dy = oy1 - y;
    dz = oz1 - z;
    l = sqrt(dx * dx + dy * dy + dz * dz) || 1;
    /* a shoulder goes with its arm */
    const rise = Math.max(0, (dx * ux + dy * uy + dz * uz) / l) * 0.05;
    const on = ((dx * fx + dy * fy + dz * fz) / l) * 0.04;
    x += ux * rise + fx * on;
    y += uy * rise + fy * on;
    z += uz * rise + fz * on;
    const p = POINT + 3 * i;
    l = sqrt(v[p] * v[p] + v[p + 1] * v[p + 1] + v[p + 2] * v[p + 2]) || 1;
    let gx = v[p] / l;
    let gy = v[p + 1] / l;
    let gz = v[p + 2] / l;
    const w = ELBOW + 3 * i;
    limb(F, UPPERS + i, FORES + i, x, y, z, ox1 - gx * 0.03, oy1 - gy * 0.03, oz1 - gz * 0.03, UPPER, FORE, v[w], v[w + 1], v[w + 2]);
    const f = (FORES + i) * FW;
    const vx = F[f + 6];
    const vy = F[f + 7];
    const vz = F[f + 8];
    const d = gx * vx + gy * vy + gz * vz;
    if (d < WRIST) {
      gx -= vx * d;
      gy -= vy * d;
      gz -= vz * d;
      l = sqrt(gx * gx + gy * gy + gz * gz) || 1;
      const k = sqrt(1 - WRIST * WRIST) / l;
      gx = gx * k + vx * WRIST;
      gy = gy * k + vy * WRIST;
      gz = gz * k + vz * WRIST;
    }
    const b = BACK + 3 * i;
    const ix = E[0];
    const iy = E[1];
    const iz = E[2];
    face(F, HANDS + i, ix, iy, iz, gx, gy, gz, v[b], v[b + 1], v[b + 2]);
    /* a forearm is twisted along the half of it nearest the hand */
    const g = (HANDS + i) * FW;
    const kx = F[g + 9];
    const ky = F[g + 10];
    const kz = F[g + 11];
    const a1 = atan2(kx * F[f + 3] + ky * F[f + 4] + kz * F[f + 5], kx * F[f + 9] + ky * F[f + 10] + kz * F[f + 11]);
    const was = TWIST[i];
    let by = a1 - was;
    by -= 2 * Math.PI * Math.round(by / (2 * Math.PI));
    const c = cos(by / 2);
    const n = sin(by / 2);
    face(F, WRISTS + i, F[f] + vx * FORE * 0.5, F[f + 1] + vy * FORE * 0.5, F[f + 2] + vz * FORE * 0.5, vx, vy, vz, F[f + 9] * c + F[f + 3] * n, F[f + 10] * c + F[f + 4] * n, F[f + 11] * c + F[f + 5] * n);
    /* and the fingers shut on what they hold */
    const shut = Math.max(0, Math.min(1, v[SHUT + i]));
    const q1 = 0.95 * shut;
    const q2 = 2.35 * shut;
    const tx = F[g + 6];
    const ty = F[g + 7];
    const tz = F[g + 8];
    const x0 = ix + tx * PALM;
    const y0 = iy + ty * PALM;
    const z0 = iz + tz * PALM;
    const c1 = cos(q1);
    const s1 = sin(q1);
    const c2 = cos(q2);
    const s2 = sin(q2);
    face(F, FINGERS + i, x0, y0, z0, tx * c1 - kx * s1, ty * c1 - ky * s1, tz * c1 - kz * s1, kx * c1 + tx * s1, ky * c1 + ty * s1, kz * c1 + tz * s1);
    const c3 = cos(q1 + 0.12);
    const s3 = sin(q1 + 0.12);
    face(F, TIPS + i, x0 + (tx * c3 - kx * s3) * JOINT, y0 + (ty * c3 - ky * s3) * JOINT, z0 + (tz * c3 - kz * s3) * JOINT, tx * c2 - kx * s2, ty * c2 - ky * s2, tz * c2 - kz * s2, kx * c2 + tx * s2, ky * c2 + ty * s2, kz * c2 + tz * s2);
  }
  return F;
}

/* How far round a hand is from its elbow in the pose they were made in. */
const TWIST = [0, 0];
/* The figure as it was made. */
export const REST = frames();
solve(MADE, REST);
for (let i = 0; i < 2; i += 1) {
  const f = (FORES + i) * FW;
  const g = (HANDS + i) * FW;
  const at = (o) => REST[g + 9] * REST[f + o] + REST[g + 10] * REST[f + o + 1] + REST[g + 11] * REST[f + o + 2];
  TWIST[i] = atan2(at(3), at(9));
}
solve(MADE, REST);

/*
 * What each bone does to the corners that hang on it, sixteen numbers a bone as
 * the card has them: from how the figure was made to how the frames `F` have it.
 * `left` is the figure with the other foot forward, in its mirror.
 */
export function bonesOf(F, out, left = false) {
  for (let i = 0; i < BONES; i += 1) {
    const f = i * FW;
    const o = i * 16;
    const ox = REST[f];
    const oy = REST[f + 1];
    const oz = REST[f + 2];
    for (let r = 0; r < 3; r += 1) {
      const a = F[f + 3 + r];
      const t = F[f + 6 + r];
      const b = F[f + 9 + r];
      const m0 = a * REST[f + 3] + t * REST[f + 6] + b * REST[f + 9];
      const m1 = a * REST[f + 4] + t * REST[f + 7] + b * REST[f + 10];
      const m2 = a * REST[f + 5] + t * REST[f + 8] + b * REST[f + 11];
      const s = left && r === 2 ? -1 : 1;
      out[o + r] = m0 * s;
      out[o + 4 + r] = m1 * s;
      out[o + 8 + r] = left ? -m2 * s : m2;
      out[o + 12 + r] = (F[f + r] - m0 * ox - m1 * oy - m2 * oz) * s;
    }
    out[o + 3] = 0;
    out[o + 7] = 0;
    out[o + 11] = 0;
    out[o + 15] = 1;
  }
  return out;
}

/* A frame's place and axes, for whoever wants one: [o, across, along, front]. */
export function frameOf(F, i) {
  const o = i * FW;
  const at = (k) => [F[o + k], F[o + k + 1], F[o + k + 2]];
  return {
    o: at(0), a: at(3), t: at(6), b: at(9),
  };
}
