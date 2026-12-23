/*
 * line.js: how fast a GT3 car can go round Ryusei Ring, worked out from the
 * car's own numbers: the racing line of src/maps/gtring/course.js with a
 * speed at every point of it. The bots drive to it, the braking marks on the
 * road are painted from it, the grid is spread by it, and the ghost of a
 * perfect lap is timed by it.
 *
 * It is worked out the way a race engineer's lap simulation does it: at each
 * point the most speed the bend allows, with the wing's hold growing as the
 * square of it; then once round forwards, never gaining faster than the
 * engine or the tyres allow, and once backwards, never having to lose it
 * faster than the brakes and tyres can. What a tyre is asked for sideways it
 * cannot give along, so the two share a circle.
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
import {
  circuit, leanAt, perRing, pressed, ring, roadHeight,
} from '../../maps/gtring/course.js';

const G = 9.81;
const SWAP = 24;
const RHO = 1.22;

/* The racing line itself: x z y, heading, its own bend, the distance along
 * it to the next point, at the ring's own points. */
export const racePath = perRing((R) => {
  const { n } = R;
  const P = {
    n, x: new Float64Array(n), z: new Float64Array(n), y: new Float64Array(n), k: new Float64Array(n), ds: new Float64Array(n), hx: new Float64Array(n), hz: new Float64Array(n), crest: new Float64Array(n), grade: new Float64Array(n), length: 0,
  };
  for (let i = 0; i < n; i += 1) {
    const d = R.lineD[i];
    P.x[i] = R.x[i] - R.hz[i] * d;
    P.z[i] = R.z[i] + R.hx[i] * d;
    P.y[i] = R.dip ? roadHeight(R, i, i, 0, d) : R.y[i] - R.bank[i] * d;
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    P.ds[i] = Math.hypot(P.x[j] - P.x[i], P.z[j] - P.z[i]);
    P.length += P.ds[i];
  }
  const G2 = 3;
  for (let i = 0; i < n; i += 1) {
    const a = (i + n - G2) % n;
    const b = (i + G2) % n;
    const dx = P.x[b] - P.x[a];
    const dz = P.z[b] - P.z[a];
    const l = Math.hypot(dx, dz);
    P.hx[i] = dx / l;
    P.hz[i] = dz / l;
    P.grade[i] = (P.y[b] - P.y[a]) / l;
  }
  for (let i = 0; i < n; i += 1) {
    const a = (i + n - G2) % n;
    const b = (i + G2) % n;
    const l = Math.hypot(P.x[b] - P.x[a], P.z[b] - P.z[a]);
    P.k[i] = (P.hx[a] * P.hz[b] - P.hz[a] * P.hx[b]) / l;
    P.crest[i] = (P.grade[b] - P.grade[a]) / l;
  }
  /* where the line climbs in or out of a trough over its lip the road tips
   * under the car faster than its springs can follow, and for a car's length
   * or two it is on two wheels: what is left of the grip there */
  P.firm = new Float64Array(n).fill(1);
  if (R.dip) {
    for (let i = 0; i < n; i += 1) {
      const a = (i + n - 1) % n;
      const tip = Math.abs(leanAt(R, i, R.lineD[i]) - leanAt(R, a, R.lineD[a]));
      if (tip > 0.05) {
        for (let q = -4; q <= 8; q += 1) {
          const j = (i + n + q) % n;
          P.firm[j] = Math.min(P.firm[j], 1 - Math.min(0.3, tip * 1.6));
        }
      }
    }
  }
  return P;
});

/* What the engine pushes the car with at v, N, in the best gear for it. */
export function pushAt(spec, v) {
  let best = 0;
  for (const g of spec.gears) {
    const rpm = (v / spec.tyreR) * g * spec.final * (30 / Math.PI);
    if (rpm > spec.redline * 0.985) {
      continue;
    }
    const C = spec.torque;
    let t = C[0][1];
    for (let i = 1; i < C.length; i += 1) {
      if (rpm <= C[i][0]) {
        t = rpm < C[0][0] ? C[0][1] : C[i - 1][1] + ((C[i][1] - C[i - 1][1]) * (rpm - C[i - 1][0])) / (C[i][0] - C[i - 1][0]);
        break;
      }
    }
    best = Math.max(best, (t * g * spec.final) / spec.tyreR);
  }
  return best;
}

/*
 * The speeds: { v, time, lat, thr } with v at every point of the ring.
 * `grip` is how much of what the tyres hold the driver uses, 1 is all of it.
 */
const KEPT = perRing(() => new Map());
export function speedsFor(spec, grip = 1) {
  const key = `${spec.id}:${grip.toFixed(3)}`;
  if (KEPT().has(key)) {
    return KEPT().get(key);
  }
  const P = racePath();
  const R = ring();
  const { n } = P;
  const m = spec.mass;
  const mu = Math.min(spec.gripF, spec.gripR) * 0.87 * grip * (circuit().care || 1);
  const down = 0.5 * RHO * (spec.downF + spec.downR);
  const drag = 0.5 * RHO * spec.cda;
  const top = 92;
  /* less of a hurry where a chicane is so tight that a car thrown from one
   * side of it to the other is still going the first way */
  const swap = circuit().swap || SWAP;
  const v = new Float64Array(n);
  const hold = (i, s) => mu * P.firm[i] * pressed(R, i, R.lineD[i]) * Math.max(2, G + (down * s * s) / m + P.crest[i] * s * s);
  for (let i = 0; i < n; i += 1) {
    const k = Math.abs(P.k[i]);
    const help = Math.sign(P.k[i]) * leanAt(R, i, R.lineD[i]) * G;
    let s = top;
    for (let q = 0; q < 30 && k > 1e-5; q += 1) {
      s = Math.min(top, Math.sqrt((hold(i, s) + help) / k)) * 0.5 + s * 0.5;
    }
    /* from one lock to the other takes a car a moment, whatever its tyres
     * would hold: how quickly the push from the side may change, m/s3 */
    const turn = Math.abs(P.k[(i + 4) % n] - P.k[(i + n - 4) % n]) / (8 * R.step);
    v[i] = Math.min(s, Math.cbrt(swap / Math.max(1e-6, turn)));
  }
  const spare = (i, s) => {
    const a = hold(i, s);
    const y = Math.min(a, s * s * Math.abs(P.k[i]));
    return Math.sqrt(Math.max(0, a * a - y * y));
  };
  /* twice each way, so where the lap was begun from does not show */
  for (let q = 0; q < 2 * n; q += 1) {
    const i = q % n;
    const j = (i + 1) % n;
    const s = v[i];
    const eng = Math.min((pushAt(spec, Math.max(8, s)) * 0.95) / m, spare(i, s) * 0.62);
    const a = eng - (drag * s * s) / m - G * P.grade[i] - 0.12;
    v[j] = Math.min(v[j], Math.sqrt(Math.max(25, s * s + 2 * a * P.ds[i])));
  }
  for (let q = 2 * n; q > 0; q -= 1) {
    const j = q % n;
    const i = (j + n - 1) % n;
    const s = v[j];
    /* (the feet are not as good at it with the car leaning as they are in a
     * straight line, and a bend that tightens is met too fast for them) */
    const lean = Math.min(1, (s * s * Math.abs(P.k[i])) / hold(i, s));
    const a = Math.min(spare(i, s) * (spec.stopX * (0.965 - 0.18 * lean * lean)), (spec.brake / spec.tyreR / m)) + (drag * s * s) / m + G * P.grade[i];
    v[i] = Math.min(v[i], Math.sqrt(s * s + 2 * a * P.ds[i]));
  }
  let time = 0;
  for (let i = 0; i < n; i += 1) {
    time += P.ds[i] / ((v[i] + v[(i + 1) % n]) / 2);
  }
  const out = { v, time, grip };
  KEPT().set(key, out);
  return out;
}
