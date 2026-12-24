/*
 * afloat.js: a stiff body in and out of water. What a quad is once it has hit
 * the sea, what a surfer is once the board has gone, and what the board is.
 *
 * NOTHING HERE IS PLAYED BACK. A body is a weight, how hard it is to turn, and a
 * handful of pads: each pad has a place on it, the water it pushes out of the
 * way, and how broad it is seen from the side, from over it and from the front.
 * Every step each pad that is in water is pushed up by what it displaces
 * (Archimedes) and held back by the square of its own speed through that water
 * (drag, with the breadth it shows to the way it is going), and the pushes are
 * summed where they act. So a quad that comes in flat and fast skips, because
 * its belly is broad and its edge is not; one that digs an arm in goes over it;
 * one that drops nose first goes deep; a board goes up like a cork and stands on
 * its tail if somebody is tied to it; and all of them stop as fast as water
 * stops them. The water has its own way to go too (`flow`), which is what a wave
 * does to whoever is in it.
 *
 * What is left out: the hole a fast thing drags down behind it, and how the
 * water it goes with is heavier than it is, but for one number (`along`).
 *
 * Its axes are the picture's: x right, y up, z back.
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

export const G = 9.81;
/* Sea water, kg/m3. */
export const RHO = 1025;

/*
 * `mass` kg; `turn` how hard it is to turn about each of its own axes, kg m2;
 * `along` the water that has to be moved with it, a share of its weight; and
 * `pads`, each [x, y, z, litres, side, top, front, r]: where it is from the
 * middle of the weight, m; what it displaces; how broad, m2, with the shape's
 * own drag already in it; how far from dry to under, m; and, for an arm or a leg
 * that hangs by a joint, the most of a push it passes on before it gives, N.
 */
export class Afloat {
  constructor({
    mass, turn, along = 0.3, pads, step = 1 / 960,
  }) {
    this.m = mass;
    this.I = turn;
    this.along = along;
    this.h = step;
    this.n = pads.length;
    this.pads = Float64Array.from(pads.flatMap((p) => [...p, p[8] || Infinity].slice(0, 9)));
    /* where, how fast, how it lies (a unit quaternion) and how it turns, in its
     * own axes, rad/s */
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.q = [0, 0, 0, 1];
    this.wx = 0;
    this.wy = 0;
    this.wz = 0;
    /* a push from outside this step, N and Nm, the world's axes: a leash */
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.tx = 0;
    this.ty = 0;
    this.tz = 0;
    /* how much of it is under, 0 to 1, and what the water has taken out of it
     * so far, J: that is what goes up again as a splash */
    this.under = 0;
    this.given = 0;
    this.left = 0;
    this.R = new Float64Array(9);
    this.sea = {
      top: 0, vx: 0, vy: 0, vz: 0, thin: 1,
    };
    this.lift = 1;
  }

  put(x, y, z, vx, vy, vz, q, wx = 0, wy = 0, wz = 0) {
    Object.assign(this, {
      x, y, z, vx, vy, vz, wx, wy, wz, under: 0, given: 0, left: 0,
    });
    this.q = [q[0], q[1], q[2], q[3]];
    this.axes();
  }

  axes() {
    const [a, b, c, d] = this.q;
    const { R } = this;
    R[0] = 1 - 2 * (b * b + c * c);
    R[1] = 2 * (a * b - c * d);
    R[2] = 2 * (a * c + b * d);
    R[3] = 2 * (a * b + c * d);
    R[4] = 1 - 2 * (a * a + c * c);
    R[5] = 2 * (b * c - a * d);
    R[6] = 2 * (a * c - b * d);
    R[7] = 2 * (b * c + a * d);
    R[8] = 1 - 2 * (a * a + b * b);
  }

  /* On by dt s, in steps short enough for water at forty metres a second.
   * `sea(x, y, z, out)` says what the water is there: `top` how high, how fast
   * it goes, and `thin` how much of it is water and not air, 0 to 1. It is asked
   * for once a call and once a pad is not needed: a body is small beside a wave. */
  step(dt, sea) {
    this.left += dt;
    sea(this.x, this.y, this.z, this.sea);
    while (this.left >= this.h) {
      this.left -= this.h;
      this.one(this.h);
    }
    this.axes();
  }

  one(h) {
    const { R, pads, sea, m, I } = this;
    this.axes();
    const rho = RHO * sea.thin;
    let fx = this.px;
    let fy = this.py - m * G;
    let fz = this.pz;
    let tx = this.tx;
    let ty = this.ty;
    let tz = this.tz;
    let wet = 0;
    let lost = 0;
    /* its turning, in the world's axes */
    const ox = R[0] * this.wx + R[1] * this.wy + R[2] * this.wz;
    const oy = R[3] * this.wx + R[4] * this.wy + R[5] * this.wz;
    const oz = R[6] * this.wx + R[7] * this.wy + R[8] * this.wz;
    const least = Math.min(I[0], I[1], I[2]);
    for (let i = 0; i < this.n; i += 1) {
      const o = i * 9;
      const a = pads[o];
      const b = pads[o + 1];
      const c = pads[o + 2];
      const rx = R[0] * a + R[1] * b + R[2] * c;
      const ry = R[3] * a + R[4] * b + R[5] * c;
      const rz = R[6] * a + R[7] * b + R[8] * c;
      let s = (sea.top - this.y - ry) / (2 * pads[o + 7]) + 0.5;
      if (s <= 0) {
        continue;
      }
      s = s > 1 ? 1 : s;
      wet += s;
      /* through the water, not over the ground */
      const ux = this.vx + oy * rz - oz * ry - sea.vx;
      const uy = this.vy + oz * rx - ox * rz - sea.vy;
      const uz = this.vz + ox * ry - oy * rx - sea.vz;
      const v = Math.sqrt(ux * ux + uy * uy + uz * uz);
      const la = R[0] * ux + R[3] * uy + R[6] * uz;
      const lb = R[1] * ux + R[4] * uy + R[7] * uz;
      const lc = R[2] * ux + R[5] * uy + R[8] * uz;
      const k = 0.5 * rho * v * s;
      const ka = k * pads[o + 4];
      const kb = k * pads[o + 5];
      const kc = k * pads[o + 6];
      /* and never so hard that it would come out the other way: the push this
       * step is what it would be by the end of it */
      const most = (ka > kb ? (ka > kc ? ka : kc) : (kb > kc ? kb : kc));
      let j = 1 / (1 + h * most * (1 / m + (a * a + b * b + c * c) / least));
      const gives = pads[o + 8];
      if (gives < Infinity) {
        const f = j * Math.sqrt(ka * la * ka * la + kb * lb * kb * lb + kc * lc * kc * lc);
        j = f > gives ? (j * gives) / f : j;
      }
      const da = -ka * la * j;
      const db = -kb * lb * j;
      const dc = -kc * lc * j;
      const gx = R[0] * da + R[1] * db + R[2] * dc;
      const gy = R[3] * da + R[4] * db + R[5] * dc + rho * G * pads[o + 3] * 0.001 * s * this.lift;
      const gz = R[6] * da + R[7] * db + R[8] * dc;
      lost -= (da * la + db * lb + dc * lc) * h;
      fx += gx;
      fy += gy;
      fz += gz;
      tx += ry * gz - rz * gy;
      ty += rz * gx - rx * gz;
      tz += rx * gy - ry * gx;
    }
    this.under = wet / this.n;
    this.given += lost;
    const heavy = 1 + this.along * this.under;
    this.vx += (fx / (m * heavy)) * h;
    this.vy += (fy / (m * heavy)) * h;
    this.vz += (fz / (m * heavy)) * h;
    this.x += this.vx * h;
    this.y += this.vy * h;
    this.z += this.vz * h;
    /* and round, in its own axes, where how hard it is to turn stands still */
    const ta = R[0] * tx + R[3] * ty + R[6] * tz;
    const tb = R[1] * tx + R[4] * ty + R[7] * tz;
    const tc = R[2] * tx + R[5] * ty + R[8] * tz;
    const { wx, wy, wz } = this;
    this.wx += ((ta - (I[2] - I[1]) * wy * wz) / (I[0] * heavy)) * h;
    this.wy += ((tb - (I[0] - I[2]) * wz * wx) / (I[1] * heavy)) * h;
    this.wz += ((tc - (I[1] - I[0]) * wx * wy) / (I[2] * heavy)) * h;
    const { q } = this;
    const [qa, qb, qc, qd] = q;
    const w = h * 0.5;
    q[0] = qa + w * (qd * this.wx + qb * this.wz - qc * this.wy);
    q[1] = qb + w * (qd * this.wy + qc * this.wx - qa * this.wz);
    q[2] = qc + w * (qd * this.wz + qa * this.wy - qb * this.wx);
    q[3] = qd - w * (qa * this.wx + qb * this.wy + qc * this.wz);
    const l = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    q[0] *= l;
    q[1] *= l;
    q[2] *= l;
    q[3] *= l;
  }

  /* A push of f (N, the world's) at a place on it, for this step only. */
  pull(a, b, c, fx, fy, fz) {
    const { R } = this;
    const rx = R[0] * a + R[1] * b + R[2] * c;
    const ry = R[3] * a + R[4] * b + R[5] * c;
    const rz = R[6] * a + R[7] * b + R[8] * c;
    this.px += fx;
    this.py += fy;
    this.pz += fz;
    this.tx += ry * fz - rz * fy;
    this.ty += rz * fx - rx * fz;
    this.tz += rx * fy - ry * fx;
  }

  letGo() {
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.tx = 0;
    this.ty = 0;
    this.tz = 0;
  }
}

/*
 * A QUAD, from what it weighs and how far it is across its props. A five inch is
 * 0.71 kg and 0.29 m tip to tip. It is carbon, copper and battery, which sink,
 * and what holds water out is little: together they are well over twice as heavy
 * as the water they push away. The battery is the heaviest of it and lies on top,
 * and four motors stand out at the corners, each under a prop that has stopped
 * dead, for a prop in water has no more to turn it than a hand holding it.
 */
export function quadBody(mass, across) {
  const k = across / 0.29;
  const s = k * k;
  const arm = 0.078 * k;
  const litres = (mass * 1000) / RHO / 2.5;
  const pads = [
    /* the plates and what is between them, and the battery on top */
    [0, 0, 0, litres * 0.36, 0.006 * s, 0.0095 * s, 0.004 * s, 0.018 * k],
    [0, 0.03 * k, 0.004 * k, litres * 0.4, 0.004 * s, 0.0045 * s, 0.002 * s, 0.018 * k],
  ];
  for (const a of [-arm, arm]) {
    for (const c of [-arm, arm]) {
      pads.push([a, 0.006 * k, c, litres * 0.06, 0.0009 * s, 0.0036 * s, 0.0009 * s, 0.014 * k]);
    }
  }
  /* 0.0032, 0.0056, 0.0036 kg m2 is a 0.71 kg five inch */
  const i = (mass / 0.71) * s;
  return new Afloat({
    mass, turn: [0.0034 * i, 0.0058 * i, 0.0036 * i], along: 0.35, pads, step: 1 / 1920,
  });
}
