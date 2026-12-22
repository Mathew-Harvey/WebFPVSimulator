/*
 * bikes.js: the downhill riders, drawn. One mesh a rider and bike, the
 * wheels of every bike in one instanced batch, and the dust off the rear
 * tyres in one batch of cel dust clouds: Ridgeline MX's way
 * (../moto/bikes.js), with a downhill bike and a rider stood up on it.
 *
 * THE BODY IS ONE VERTEX COLOURED MESH a rider, bike and all (./rider.js),
 * in six poses blended by five numbers this file works out each frame: low
 * after a landing and through a berm, long in the air, stood up out of the
 * lean, the cranks going round. Drawn in the town's cel material, so the
 * post pass inks every silhouette as it inks a car's. The wheels are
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
 * the dust. Per frame on the CPU: the riders' matrices and five numbers
 * each, nothing allocated.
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
import { Smoke } from '../built/cars.js';
import { hash01 } from './riders.js';
import {
  FRONT_X, REAR_X, WHEEL_R, riderGeometry, wheelGeometry,
} from './rider.js';

export { WHEEL_R };

/* The pilot's own kit, in none of the pack's colours. */
const PLAYER_LIVERY = ['dhYellow', 'dhRed'];

const DUST_EVERY = 64;

/*
 * The riders. `R` is ./riders.js ridersOf's answer. Returns { group,
 * place(prev, curr, alpha, now), emit(step, poses), clear(), gapAt(x, y,
 * z, reach), stats(), dispose(), mats }.
 */
export function buildRiders(look, R, low = false) {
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
    const geo = riderGeometry(b.livery, low);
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
      slot: b.slot, element: b.element, number: b.number, label: b.name, mesh, on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, air: 0, wasAir: 0, crouch: 0, stretch: 0, lean: 0, spin: 0, flew: false, at: 0, went: 0,
    };
  });

  const wheelGeo = wheelGeometry(low);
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

  /*
   * HOW THE BODY RIDES IT, for the eye only: springs on the page's own
   * clock, so nothing here is read by anything that is judged or timed. A
   * landing drives the rider down and they come up again; in the air they
   * reach; in a corner they are low and stand up out of the bike's lean; and
   * under fourteen metres a second on the level they pedal.
   */
  function limber(bike, rd, distance) {
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - bike.at) / 1000));
    bike.at = now;
    const air = rd.air > 0;
    const rolled = rd.roll < 0 ? -rd.roll : rd.roll;
    if (bike.flew && !air) {
      bike.crouch = 1.15;
    }
    bike.flew = air;
    const ease = (v, to, rate) => v + (to - v) * (1 - Math.exp(-rate * dt));
    bike.crouch = ease(bike.crouch, air ? 0.1 : Math.min(0.8, rolled * 0.9 + (rd.tuck || 0)), 5);
    bike.stretch = ease(bike.stretch, air ? 0.85 : 0, air ? 6 : 14);
    bike.lean = ease(bike.lean, Math.max(-1, Math.min(1, rd.roll * 1.25)), 9);
    const went = distance - bike.went;
    bike.went = distance;
    const v = dt > 0.001 ? went / dt : 0;
    const pedals = !air && rolled < 0.22 && (rd.pedal === undefined ? v > 0.5 && v < 11 : rd.pedal);
    if (pedals && went > 0 && went < 3) {
      bike.spin += went * 1.35;
    } else {
      /* level feet, by the short way round */
      const k = Math.round(bike.spin / TAU) * TAU;
      bike.spin = ease(bike.spin, k, 9);
    }
    const m = bike.mesh.morphTargetInfluences;
    m[0] = bike.crouch;
    m[1] = bike.stretch;
    m[2] = bike.lean;
    m[3] = (1 - Math.cos(bike.spin)) / 2;
    m[4] = -Math.sin(bike.spin);
  }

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
    limber(bike, rd, distance);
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
