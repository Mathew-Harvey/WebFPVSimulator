/*
 * bikes.js: the downhill riders, drawn. One mesh a rider and bike, the
 * wheels of every bike in one instanced batch, and the dust off the rear
 * tyres in one batch of cel dust clouds: Ridgeline MX's way
 * (../moto/bikes.js), with a downhill bike and a rider stood up on it.
 *
 * THE BODY IS ONE VERTEX COLOURED MESH a rider, built from a few dozen
 * boxes and tubes: the frame in the team's colour, the long travel fork,
 * the shock, the bars and the cranks, and the rider stood on the pedals in
 * the attack position, elbows out, chin over the stem, in a jersey, pads
 * and a full face helmet with goggles. Drawn in the town's cel material, so
 * the post pass inks every silhouette as it inks a car's. The wheels are
 * instances of one tyre, rim and spokes.
 *
 * RENDER READS THE POSE THE PHYSICS USED. place() is handed two
 * readVehicles arrays (src/game/plantworld.js) and draws each rider between
 * them, on top of what ./riders.js says the rider does over the ground: up
 * the stairs' line, in the air off a lip, laid over in a berm, the back
 * wheel thrown out in a whip. A rider on the way back under the hill is
 * not drawn.
 *
 * For the latency rule: one draw call a rider, one for the wheels, one for
 * the dust; about 700 triangles a rider. Per frame on the CPU: the riders'
 * matrices, nothing allocated.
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
import { bake } from '../city/vendored/core/util.js';
import { FAMILY_MATERIALS } from '../../props/catalog.js';
import { Smoke } from '../built/cars.js';
import { hash01 } from './riders.js';

/* Metres: a 29 inch wheel, the axles' x either side of the bottom bracket. */
export const WHEEL_R = 0.37;
/* The pilot's own kit, in none of the pack's colours. */
const PLAYER_LIVERY = ['dhYellow', 'dhRed'];
const FRONT_X = 0.68;
const REAR_X = -0.6;
const TYRE_W = 0.07;

const COL = {
  tyre: 0x24232a, rim: 0x2c2c34, hub: 0x9a9ca6, metal: 0xb4b8c2, gold: 0xd9a441, black: 0x26262e, skin: 0xebc6a2, visor: 0x1b2230, pad: 0x2e2e36, glove: 0x2a2a30, shoe: 0x2a2a30, pants: 0x2c2e3a,
};

const DUST_EVERY = 64;

const colourOf = (key) => (FAMILY_MATERIALS[key] ? FAMILY_MATERIALS[key].c : 0xffffff);

function painted(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    col[3 * i] = c.r;
    col[3 * i + 1] = c.g;
    col[3 * i + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _y = new THREE.Vector3(0, 1, 0);

function pieces() {
  const out = [];
  const box = (hex, x0, y0, z0, x1, y1, z1) => {
    const g = painted(new THREE.BoxGeometry(1, 1, 1), hex);
    _p.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    _s.set(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
    out.push({ geometry: g, matrix: new THREE.Matrix4().compose(_p, _q.identity(), _s) });
  };
  const tube = (hex, a, b, r, seg = 6, rTop = null) => {
    _a.set(a[0], a[1], a[2]);
    _b.set(b[0], b[1], b[2]);
    const dir = _b.clone().sub(_a);
    const len = dir.length();
    if (len < 1e-6) {
      return;
    }
    const g = painted(new THREE.CylinderGeometry(rTop === null ? r : rTop, r, len, seg, 1), hex);
    _q.setFromUnitVectors(_y, dir.normalize());
    _p.copy(_a).add(_b).multiplyScalar(0.5);
    out.push({ geometry: g, matrix: new THREE.Matrix4().compose(_p, _q, _s.set(1, 1, 1)) });
  };
  const ball = (hex, c, rx, ry, rz) => {
    const g = painted(new THREE.SphereGeometry(1, 8, 6), hex);
    _p.set(c[0], c[1], c[2]);
    out.push({ geometry: g, matrix: new THREE.Matrix4().compose(_p, _q.identity(), _s.set(rx, ry, rz)) });
  };
  return {
    out, box, tube, ball,
  };
}

/*
 * One downhill bike and its rider, nose +x, y up, z to the right, the
 * wheels' ground line at the origin, in `livery` = [frame, jersey].
 */
export function riderGeometry(livery) {
  const frame = colourOf(livery[0]);
  const kit = colourOf(livery[1]);
  const {
    out, box, tube, ball,
  } = pieces();
  const R = WHEEL_R;
  const bb = [0, 0.36, 0];
  const head = [0.5, 1.02, 0];
  const seat = [-0.2, 0.9, 0];
  /* the frame: down tube, top tube, seat tube, the stays to the rear axle */
  tube(frame, bb, head, 0.045);
  tube(frame, [-0.14, 0.82, 0], [0.46, 0.96, 0], 0.035);
  tube(frame, bb, seat, 0.04);
  for (const side of [-1, 1]) {
    tube(frame, [REAR_X, R, side * 0.06], [bb[0] - 0.04, bb[1] + 0.02, side * 0.05], 0.025);
    tube(frame, [REAR_X, R, side * 0.06], [-0.12, 0.74, side * 0.03], 0.02);
  }
  /* the shock, gold, from the top tube to the swing link */
  tube(COL.gold, [-0.02, 0.72, 0], [-0.24, 0.5, 0], 0.035);
  box(COL.black, -0.3, 0.88, -0.06, -0.1, 0.94, 0.06);
  /* the fork: dual crown, gold stanchions into black lowers */
  for (const side of [-1, 1]) {
    const z = side * 0.075;
    tube(COL.black, [FRONT_X, R, z], [0.58, 0.68, z], 0.028);
    tube(COL.gold, [0.58, 0.68, z], [0.47, 1.08, z], 0.022);
  }
  box(COL.black, 0.44, 1.04, -0.11, 0.54, 1.1, 0.11);
  /* bars, wide, and the stem */
  tube(COL.black, [0.47, 1.1, 0], [0.43, 1.16, 0], 0.03);
  tube(COL.black, [0.42, 1.16, -0.4], [0.42, 1.16, 0.4], 0.016);
  /* cranks and pedals, level, as a rider stood on them holds them */
  tube(COL.metal, [-0.17, 0.36, 0.12], [0.17, 0.36, -0.12], 0.02);
  box(COL.black, 0.12, 0.33, -0.2, 0.24, 0.37, -0.12);
  box(COL.black, -0.24, 0.33, 0.12, -0.12, 0.37, 0.2);
  /* THE RIDER, in the attack position: feet on the pedals, knees bent and
   * out, hips back over the rear wheel, back flat, elbows up. */
  const hip = [-0.22, 1.02, 0];
  for (const side of [-1, 1]) {
    const z = side * 0.16;
    const foot = side < 0 ? [0.18, 0.39, -0.16] : [-0.18, 0.39, 0.16];
    const knee = [foot[0] + 0.2, 0.74, z * 1.25];
    box(COL.shoe, foot[0] - 0.1, 0.38, foot[2] - 0.05, foot[0] + 0.12, 0.45, foot[2] + 0.05);
    tube(COL.pants, [foot[0], 0.44, foot[2]], knee, 0.06);
    box(COL.pad, knee[0] - 0.06, knee[1] - 0.1, knee[2] - 0.06, knee[0] + 0.07, knee[1] + 0.06, knee[2] + 0.06);
    tube(COL.pants, knee, [hip[0], hip[1], z * 0.8], 0.08);
    /* the arm: shoulder, elbow out and up, hand on the grip */
    const sh = [0.18, 1.42, side * 0.2];
    const el = [0.22, 1.28, side * 0.42];
    const hand = [0.42, 1.17, side * 0.36];
    ball(kit, sh, 0.09, 0.085, 0.085);
    tube(kit, sh, el, 0.055);
    tube(kit, el, hand, 0.045);
    box(COL.glove, hand[0] - 0.05, hand[1] - 0.04, hand[2] - 0.05, hand[0] + 0.06, hand[1] + 0.05, hand[2] + 0.05);
  }
  /* hips and the back, flat and forward */
  box(COL.pants, hip[0] - 0.14, hip[1] - 0.08, -0.17, hip[0] + 0.12, hip[1] + 0.1, 0.17);
  tube(kit, [hip[0] + 0.02, hip[1] + 0.06, 0], [0.2, 1.44, 0], 0.17, 8, 0.2);
  /* a stripe across the jersey in the bike's colour */
  tube(frame, [0.0, 1.27, 0], [0.04, 1.32, 0], 0.205, 8);
  /* the head and the full face helmet, goggles on */
  tube(kit, [0.22, 1.48, 0], [0.3, 1.55, 0], 0.06);
  const helmet = frame;
  ball(helmet, [0.36, 1.64, 0], 0.15, 0.145, 0.14);
  box(helmet, 0.42, 1.52, -0.08, 0.52, 1.6, 0.08);
  box(COL.visor, 0.42, 1.6, -0.12, 0.5, 1.68, 0.12);
  box(0xf1eee6, 0.3, 1.66, -0.145, 0.44, 1.7, 0.145);
  box(helmet, 0.34, 1.76, -0.07, 0.6, 1.78, 0.07);
  const geo = bake(out);
  out.forEach((p) => p.geometry.dispose());
  geo.computeBoundingSphere();
  return geo;
}

/* One wheel: tyre, rim, hub and spokes, axis along z, vertex coloured. */
export function wheelGeometry() {
  const { out } = pieces();
  const tyre = painted(new THREE.TorusGeometry(WHEEL_R - 0.035, 0.035, 5, 18), COL.tyre);
  out.push({ geometry: tyre });
  const rim = painted(new THREE.TorusGeometry(WHEEL_R - 0.075, 0.014, 4, 18), COL.rim);
  out.push({ geometry: rim });
  const hub = painted(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 6, 1), COL.hub);
  hub.rotateX(Math.PI / 2);
  out.push({ geometry: hub });
  for (let k = 0; k < 4; k += 1) {
    const sp = painted(new THREE.BoxGeometry((WHEEL_R - 0.07) * 2, 0.008, 0.008), COL.hub);
    sp.rotateZ((k * Math.PI) / 4);
    out.push({ geometry: sp });
  }
  const geo = bake(out);
  out.forEach((p) => p.geometry.dispose());
  return geo;
}

/*
 * The riders. `R` is ./riders.js ridersOf's answer. Returns { group,
 * place(prev, curr, alpha, now), emit(step, poses), clear(), gapAt(x, y,
 * z, reach), stats(), dispose(), mats }.
 */
export function buildRiders(look, R) {
  const group = new THREE.Group();
  group.name = 'riders';
  const owned = { geometries: [], materials: [] };
  const mat = cel({
    color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
  });
  owned.materials.push(mat);

  /* One bike more than the movers: the pilot's own, for the ride mode
   * (src/game/ride.js), drawn only while somebody is on it. */
  const bikes = [...R.riders, { slot: -1, element: 'you', number: 0, name: 'You', livery: PLAYER_LIVERY }].map((b) => {
    const geo = riderGeometry(b.livery);
    owned.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `rider:${b.element}`;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.visible = false;
    group.add(mesh);
    return {
      slot: b.slot, element: b.element, number: b.number, label: b.name, mesh, on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, air: 0, wasAir: 0,
    };
  });

  const wheelGeo = wheelGeometry();
  owned.geometries.push(wheelGeo);
  const wheels = new THREE.InstancedMesh(wheelGeo, mat, bikes.length * 2);
  wheels.name = 'riderWheels';
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheels.frustumCulled = false;
  wheels.castShadow = true;
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < bikes.length * 2; i += 1) {
    wheels.setMatrixAt(i, HIDDEN);
  }
  group.add(wheels);

  const town = R.course.id === 'dhsteps';
  const dust = new Smoke(THREE, look, {
    max: 200, life: 0.8, fill: town ? 0xd8d0c4 : 0xd6b48c, shade: town ? 0xa8a094 : 0xa88562, name: 'dust',
  });
  group.add(dust.mesh);

  const ride = {
    on: false, lap: 0, s: 0, y: 0, pitch: 0, roll: 0, yaw: 0, air: 0, style: 0,
  };
  const E = new THREE.Euler();
  const Q = new THREE.Quaternion();
  const ONE = new THREE.Vector3(1, 1, 1);
  const POS = new THREE.Vector3();
  const BODY = new THREE.Matrix4();
  const LOCAL = new THREE.Matrix4();
  const WM = new THREE.Matrix4();
  const TAU = Math.PI * 2;

  /* Which one bike is ridden alone, -1 for the pack. */
  let soloK = -1;
  const hide = (k) => {
    const bike = bikes[k];
    if (bike.on) {
      bike.on = false;
      bike.mesh.visible = false;
      wheels.setMatrixAt(k * 2, HIDDEN);
      wheels.setMatrixAt(k * 2 + 1, HIDDEN);
      wheels.instanceMatrix.needsUpdate = true;
    }
  };

  /* Pose rider k's body and wheels from a ride and its place. Exported
   * through the returned object for the ride mode and the edit, which pose
   * a bike that is not a mover. */
  function poseBike(k, x, z, hx, hz, rd, distance, steer) {
    const bike = bikes[k];
    bike.on = true;
    bike.x = x;
    bike.z = z;
    bike.y = rd.y;
    bike.hx = hx;
    bike.hz = hz;
    bike.air = rd.air;
    const yaw = Math.atan2(-hz, hx) + rd.yaw;
    E.set(-rd.roll, yaw, rd.pitch, 'YZX');
    Q.setFromEuler(E);
    POS.set(x, rd.y, z);
    BODY.compose(POS, Q, ONE);
    bike.mesh.matrix.copy(BODY);
    bike.mesh.matrixWorldNeedsUpdate = true;
    bike.mesh.visible = true;
    const turn = WHEEL_R * TAU;
    const roll = -((distance - Math.floor(distance / turn) * turn) / WHEEL_R);
    for (let w = 0; w < 2; w += 1) {
      E.set(0, w === 0 ? steer : 0, roll, 'YXZ');
      Q.setFromEuler(E);
      POS.set(w === 0 ? FRONT_X : REAR_X, WHEEL_R, 0);
      LOCAL.compose(POS, Q, ONE);
      WM.multiplyMatrices(BODY, LOCAL);
      wheels.setMatrixAt(k * 2 + w, WM);
    }
    wheels.instanceMatrix.needsUpdate = true;
  }

  function place(prev, curr, alpha, now) {
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    const b = 1 - a;
    for (let k = 0; k < bikes.length; k += 1) {
      const bike = bikes[k];
      if (bike.slot < 0) {
        continue;
      }
      if (soloK >= 0) {
        hide(k);
        continue;
      }
      const q = curr[bike.slot];
      const p = prev[bike.slot] && prev[bike.slot].on ? prev[bike.slot] : q;
      if (!q || !q.on) {
        hide(k);
        continue;
      }
      const dist = p.distance * b + q.distance * a;
      R.rideAt(bike.slot, dist, p.speed * b + q.speed * a, (p.curvature || 0) * b + (q.curvature || 0) * a, ride);
      if (!ride.on) {
        hide(k);
        continue;
      }
      const x = p.x * b + q.x * a;
      const z = p.z * b + q.z * a;
      let hx = p.hx * b + q.hx * a;
      let hz = p.hz * b + q.hz * a;
      const hl = Math.sqrt(hx * hx + hz * hz);
      if (hl > 1e-9) {
        hx /= hl;
        hz /= hl;
      } else {
        hx = q.hx;
        hz = q.hz;
      }
      let steer = Math.atan(1.3 * ((p.curvature || 0) * b + (q.curvature || 0) * a));
      steer = steer > 0.5 ? 0.5 : (steer < -0.5 ? -0.5 : steer);
      poseBike(k, x, z, hx, hz, ride, dist, steer);
    }
    dust.draw(now);
  }

  /* The dust's feed, at every multiple of 8 steps; only DUST_EVERY's put
   * a puff down. */
  let lastStep = -1;
  function emit(step, poses) {
    if (!(step >= 0)) {
      return;
    }
    if (step < lastStep) {
      dust.clear();
    }
    lastStep = step;
    if (step % DUST_EVERY !== 0) {
      return;
    }
    for (let k = 0; k < bikes.length; k += 1) {
      const bike = bikes[k];
      const pose = soloK >= 0 || bike.slot < 0 ? null : poses[bike.slot];
      if (!pose || !pose.on || !(pose.speed > 3)) {
        continue;
      }
      R.rideOf(bike.slot, pose, ride);
      if (!ride.on) {
        continue;
      }
      const landed = bike.wasAir > 0 && ride.air === 0;
      bike.wasAir = ride.air;
      if (ride.air > 0) {
        continue;
      }
      const lean = ride.roll < 0 ? -ride.roll : ride.roll;
      const dig = (lean > 0.3 ? 0.5 : 0) + (landed ? 1 : 0);
      if (dig === 0 && ((step / DUST_EVERY) | 0) % 3 !== k % 3) {
        continue;
      }
      const h1 = hash01(step, bike.slot, 3);
      const h2 = hash01(step + 7, bike.slot, 11);
      const h3 = hash01(step + 13, bike.slot, 17);
      const back = 0.62;
      dust.put(step, pose.x - pose.hx * back, ride.y + 0.2, pose.z - pose.hz * back,
        -pose.vx * 0.3, -pose.vz * 0.3, 0.08 + 0.14 * (dig > 1 ? 1 : dig), h1, h2, h3);
      if (landed) {
        dust.put(step, pose.x, ride.y + 0.25, pose.z, -pose.vx * 0.4, -pose.vz * 0.4, 0.28, h2, h3, h1);
      }
    }
  }

  function gapAt(px, py, pz, reach) {
    let best = reach;
    for (let k = 0; k < bikes.length; k += 1) {
      const c = bikes[k];
      if (!c.on) {
        continue;
      }
      const dx = px - c.x;
      const dz = pz - c.z;
      const along = dx * c.hx + dz * c.hz;
      const across = -dx * c.hz + dz * c.hx;
      const ea = Math.max(0, (along < 0 ? -along : along) - 0.95);
      const ec = Math.max(0, (across < 0 ? -across : across) - 0.4);
      const ey = py < c.y ? c.y - py : Math.max(0, py - (c.y + 1.8));
      const d = Math.sqrt(ea * ea + ec * ec + ey * ey);
      if (d < best) {
        best = d;
      }
    }
    return best;
  }

  return {
    group,
    bikes,
    place,
    emit,
    poseBike,
    hide,
    /* the helmet view draws its own front wheel (src/game/ridebars.js) */
    hideWheels(k) {
      wheels.setMatrixAt(k * 2, HIDDEN);
      wheels.setMatrixAt(k * 2 + 1, HIDDEN);
      wheels.instanceMatrix.needsUpdate = true;
    },
    playerBike: bikes.length - 1,
    solo(k) {
      soloK = k;
    },
    clear() {
      dust.clear();
      lastStep = -1;
    },
    gapAt,
    stats() {
      let tris = 0;
      for (const g of owned.geometries) {
        tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      }
      return { riders: bikes.length, meshes: bikes.length + 2, triangles: Math.round(tris) };
    },
    dispose() {
      for (const g of owned.geometries) {
        g.dispose();
      }
      for (const m of owned.materials) {
        m.dispose();
      }
      dust.dispose();
      group.clear();
    },
  };
}
