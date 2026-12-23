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

import { GRASS_CODE } from './light.js';
import * as THREE from 'three';
import { cel } from '../city/vendored/core/toon.js';
import { Smoke } from '../built/cars.js';
import { legAt } from './course.js';
import { ROLL, WHO, hash01 } from './riders.js';
import { wornOf } from './skin.js';
import {
  FRONT_X, REAR_X, WHEEL_R, colourOf, riderColours, riderGeometry, wheelGeometry,
} from './rider.js';

export { WHEEL_R };

/* What a flip turns about, over the wheels, as src/game/ridemodel.js has it. */
const FLIP_AXIS = 0.85;

/* The pilot's own kits, [name, bike, jersey]: the first is in none of the
 * pack's colours, and the rest are there to be picked before a ride. */
export const KITS = [
  ['Marigold', 'dhYellow', 'dhRed'], ['Harbour', 'dhTeal', 'dhOrange'], ['Wisteria', 'dhPurple', 'dhWhite'], ['Festival', 'dhRed', 'dhWhite'], ['Bamboo', 'dhLime', 'dhNavy'], ['Night bus', 'dhNavy', 'dhYellow'], ['First snow', 'dhWhite', 'dhTeal'],
];
/* A kit's two colours, the bike's and the jersey's, as numbers. */
export const kitColours = (k) => [colourOf(KITS[k][1]), colourOf(KITS[k][2])];
const PLAYER_LIVERY = KITS[0].slice(1);

const DUST_EVERY = 32;
/*
 * THE DUST. How much comes off each kind of ground, 0 to 1: boards, steps,
 * stone and wet roots give none. A puff every DUST_EVERY at a run, two when
 * the tyre is digging, and BURST of them off a landing.
 */
const LOOSE = {
  dirt: 1, hard: 0.7, loam: 0.35, grass: 0.35, rock: 0.22, cobble: 0.16,
};
const BURST = 5;

/* A room's riders: how many of the others are drawn on bikes at once, and
 * their kits, in the order they come. */
export const GUESTS = 8;
const GUEST_LIVERIES = [
  ['dhTeal', 'dhOrange'], ['dhWhite', 'dhPurple'], ['dhLime', 'dhNavy'], ['dhRed', 'dhYellow'], ['dhNavy', 'dhLime'], ['dhPurple', 'dhWhite'], ['dhOrange', 'dhTeal'], ['dhWhite', 'dhNavy'],
];

/*
 * The riders. `R` is ./riders.js ridersOf's answer. Returns { group,
 * place(prev, curr, alpha, now), emit(step, poses), clear(), gapAt(x, y,
 * z, reach), stats(), dispose(), mats }.
 */
export function buildRiders(look, R, low = false) {
  const group = new THREE.Group();
  group.name = 'riders';
  const owned = { geometries: [], materials: [] };
  const paint = () => {
    const m = cel({
      color: 0xffffff, vertexColors: true, bands: 2, tint: 0x5c5680, cache: false,
    });
    owned.materials.push(m);
    return [m, wornOf(m)];
  };
  const [mat, unworn] = paint();
  /* The wheels' own, though it is the same paint: a material on one drawn
   * thing and on many at once is two programs, and the renderer works out
   * which from nothing twice a frame. */
  const [wheelMat, unwornWheels] = paint();

  /* One bike more than the movers: the pilot's own, for the ride mode
   * (src/game/ride.js), drawn only while somebody is on it. */
  const build = (b) => {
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
  };
  const bikes = [...R.riders, { slot: -1, element: 'you', number: 0, name: 'You', livery: PLAYER_LIVERY }].map(build);
  const own = bikes.length;

  const wheelGeo = wheelGeometry(low);
  owned.geometries.push(wheelGeo);
  const wheels = new THREE.InstancedMesh(wheelGeo, wheelMat, (own + GUESTS) * 2);
  wheels.count = own * 2;
  wheels.name = 'riderWheels';
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheels.frustumCulled = false;
  wheels.castShadow = true;
  const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < (own + GUESTS) * 2; i += 1) {
    wheels.setMatrixAt(i, HIDDEN);
  }
  group.add(wheels);

  const town = R.course.id === 'dhsteps';
  /* a hill's dust is its own earth's colour, and in the rain it is clods */
  const earth = R.course.spec && R.course.spec.look;
  const wet = Boolean(earth && earth.wet);
  /* paler than what it came off, with that for its shade: the same colour as
   * the ground, a puff with a line round it is a stone */
  const pale = (hex) => new THREE.Color(hex).lerp(new THREE.Color(0xf6ead6), 0.4).getHex();
  const dust = new Smoke(THREE, look, {
    max: low ? 90 : 200, life: wet ? 0.45 : 1.1, fill: town ? 0xd8d0c4 : (earth ? pale(earth.loose) : 0xe2c8a6), shade: town ? 0xa8a094 : (earth ? earth.loose : 0xb8956e), name: 'dust',
  });
  /* it stands in front of what is behind it for the pen too, which works from
   * depth: without this every outline behind a cloud was drawn over it, and
   * the grass and the crowd showed through as scribble. The pen draws its
   * outline then, so it needs no rim of its own, and puffs close enough to
   * run into each other are one cloud with one line round it. */
  dust.mesh.material.depthWrite = true;
  dust.mesh.material.uniforms.uInk.value.copy(dust.mesh.material.uniforms.uFill.value);
  group.add(dust.mesh);

  const ride = {
    on: false, lap: 0, s: 0, x: 0, y: 0, z: 0, hx: 1, hz: 0, pitch: 0, roll: 0, yaw: 0, air: 0, style: 0, still: false, pedal: undefined,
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
    poseOn(bikes[k], wheels, k * 2, x, z, hx, hz, rd, distance, steer);
  }
  function poseOn(bike, set, at, x, z, hx, hz, rd, distance, steer) {
    bike.on = true;
    bike.x = x;
    bike.z = z;
    bike.y = rd.y;
    bike.hx = hx;
    bike.hz = hz;
    bike.air = rd.air;
    const yaw = Math.atan2(-hz, hx) + rd.yaw;
    /* a flip turns about the middle of rider and bike, and the wheels with
     * it, not about where the tyres touch */
    const flip = rd.flip || 0;
    E.set(-rd.roll, yaw, rd.pitch + flip, 'YZX');
    Q.setFromEuler(E);
    const on = flip ? FLIP_AXIS * Math.sin(flip) : 0;
    POS.set(x + hx * on, rd.y + (flip ? FLIP_AXIS * (1 - Math.cos(flip)) : 0), z + hz * on);
    BODY.compose(POS, Q, ONE);
    bike.mesh.matrix.copy(BODY);
    bike.mesh.matrixWorldNeedsUpdate = true;
    bike.mesh.visible = true;
    limber(bike, rd, distance);
    const turn = WHEEL_R * TAU;
    const roll = -((distance - Math.floor(distance / turn) * turn) / WHEEL_R);
    bike.steer = steer;
    bike.roll = roll;
    wheel(set, at, steer, roll);
  }

  /* A bike's two wheels, at `at` in their set, where BODY has it. */
  function wheel(set, at, steer, roll) {
    for (let w = 0; w < 2; w += 1) {
      E.set(0, w === 0 ? steer : 0, roll, 'YXZ');
      Q.setFromEuler(E);
      POS.set(w === 0 ? FRONT_X : REAR_X, WHEEL_R, 0);
      LOCAL.compose(POS, Q, ONE);
      WM.multiplyMatrices(BODY, LOCAL);
      set.setMatrixAt(at + w, WM);
    }
    set.instanceMatrix.needsUpdate = true;
  }

  /*
   * ONE RIDER AT A TIME, and the next is somebody else: WHO by turns, in two
   * bikes' worth of mesh. The colours of all of them are made with the bikes,
   * so a change of rider is one small buffer, while that bike is hidden.
   */
  const whoColours = WHO.map((w) => riderColours(w.slice(1), low).array);
  let shift = 0;
  function wearWho(bike, lap) {
    const n = (R.who(bike.slot, lap) + shift) % WHO.length;
    if (bike.who !== n) {
      bike.who = n;
      bike.label = WHO[n][0];
      const c = bike.mesh.geometry.attributes.color;
      c.array.set(whoColours[n]);
      c.needsUpdate = true;
    }
  }

  /* The pilot's own bike in another of KITS, before a ride and never in one:
   * the same shape with other colours in it. */
  let kitNow = 0;
  function dress(kit) {
    const n = KITS[kit] ? kit : 0;
    if (n !== kitNow) {
      kitNow = n;
      const c = bikes[own - 1].mesh.geometry.attributes.color;
      c.array.set(riderColours(KITS[n].slice(1), low).array);
      c.needsUpdate = true;
    }
    return n;
  }

  /*
   * THE GHOST OF A BEST RUN (src/game/ride.js): the pilot's own bike again,
   * in one flat mint cut full of holes, so it is seen through without
   * anything being blended, and never inked. Made under the
   * loading screen, because a program linked in the first second of a run is
   * a hitch in it, and two draw calls while it is raced.
   */
  let ghost = null;
  function ghostReady() {
    if (!ghost) {
      const holed = () => {
        const flat = new THREE.MeshBasicMaterial({ color: 0x5cf0b4 });
        flat.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGhost;')
            .replace('#include <project_vertex>', '#include <project_vertex>\n  vGhost = 0.5 + 0.5 * normalize( normalMatrix * normal ).y;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGhost;')
            .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 gd = mod( vec2( gl_FragCoord.x + gl_FragCoord.y, gl_FragCoord.x - gl_FragCoord.y ), 6.0 ) - 3.0;
  if ( dot( gd, gd ) > 5.2 ) discard;
  diffuseColor.rgb *= vGhost > 0.45 ? 1.0 : 0.55;`)
            .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n  gl_FragColor.a = ${GRASS_CODE.toFixed(2)};`);
        };
        flat.customProgramCacheKey = () => 'dhGhost';
        owned.materials.push(flat);
        return flat;
      };
      /* one for the bike and one for its wheels, of a single colour: see
       * wheelMat above */
      const flat = holed();
      const flatRims = holed();
      flatRims.color = flat.color;
      const mesh = new THREE.Mesh(bikes[own - 1].mesh.geometry, flat);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      const rims = new THREE.InstancedMesh(wheelGeo, flatRims, 2);
      rims.frustumCulled = false;
      rims.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh, rims);
      ghost = { mesh, rims, bike: { ...bikes[own - 1], mesh } };
      mesh.visible = false;
      rims.visible = false;
    }
  }
  /* Its one colour: mint for the player's own best, a medal's for a rider
   * on that medal's time. */
  function ghostTint(hex) {
    ghostReady();
    ghost.mesh.material.color.setHex(hex);
  }
  function ghostPut(x, z, hx, hz, rd, distance, steer) {
    ghostReady();
    poseOn(ghost.bike, ghost.rims, 0, x, z, hx, hz, rd, distance, steer);
    ghost.rims.visible = true;
  }
  function ghostHide() {
    if (ghost && ghost.mesh.visible) {
      ghost.mesh.visible = false;
      ghost.rims.visible = false;
    }
  }

  function place(prev, curr, alpha, now, eye = null) {
    clock = now;
    if (filming) {
      return;
    }
    const a = alpha > 0 ? (alpha < 1 ? alpha : 1) : 0;
    const b = 1 - a;
    const away = friendOut();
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
      if (!ride.on || away) {
        hide(k);
        continue;
      }
      wearWho(bike, ride.lap);
      if (ride.still || ride.s < ROLL) {
        /* on the line itself, off a stand (riders.js) */
        ride.pedal = ride.still ? false : undefined;
        poseBike(k, ride.x, ride.z, ride.hx, ride.hz, ride, ride.s, 0);
        continue;
      }
      ride.pedal = undefined;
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
    dust.draw(now, eye);
  }

  /* How far down the course a bike is, looked for from where it last was,
   * and what it is on there. */
  const P = R.course.points;
  function kindUnder(bike) {
    const off = (i) => (P[i].x - bike.x) * (P[i].x - bike.x) + (P[i].z - bike.z) * (P[i].z - bike.z);
    let i = bike.under || 0;
    let best = off(i);
    if (best > 400) {
      for (let j = 0; j < P.length; j += 4) {
        const d = off(j);
        if (d < best) {
          best = d;
          i = j;
        }
      }
    }
    for (let step = 1; step <= 40; step += 1) {
      const j = i + 1 < P.length && off(i + 1) < off(i) ? i + 1 : (i > 0 && off(i - 1) < off(i) ? i - 1 : i);
      if (j === i) {
        break;
      }
      i = j;
    }
    bike.under = i;
    if (R.course.open) {
      return R.course.groundAt(i);
    }
    const leg = legAt(R.course, P[i].s === undefined ? i : P[i].s);
    return town ? 'cobble' : (leg.rocks || leg.slab ? 'rock' : 'dirt');
  }

  /*
   * WHAT A BACK WHEEL THROWS at clock t, by where the bike is drawn: v how
   * fast, dig 0 to 1 how hard the tyre is working (over in a corner, sliding,
   * braking), landed when it has just come down. All of it goes low and
   * behind, and to the outside of the corner, so it hides nothing the rider
   * is about to need.
   */
  function kick(t, k, v, dig, landed, side, kind) {
    const bike = bikes[k];
    const loose = LOOSE[kind] || 0;
    if (!loose || v < 3) {
      return;
    }
    const n = landed ? (low ? 3 : BURST) : 1;
    const size = 1.35 * (0.1 + 0.09 * Math.min(1, v / 14) + 0.17 * dig + (landed ? 0.02 : 0)) * (0.5 + 0.5 * loose) * (wet ? 0.45 : 1);
    const back = -0.62;
    for (let i = 0; i < n; i += 1) {
      const h1 = hash01(t, k, 3 + i * 5);
      const h2 = hash01(t + 7, k, 11 + i * 5);
      const h3 = hash01(t + 13, k, 17 + i * 5);
      const out = side * dig * 5;
      /* a landing goes out flat to both sides: heaped up behind the wheel it
       * was a boulder */
      const wide = landed ? (i - (n - 1) / 2) * 3.4 + (h3 - 0.5) * 2 : 0;
      dust.put(t, bike.x + bike.hx * back, bike.y + 0.08, bike.z + bike.hz * back,
        bike.hx * v * 0.35 - bike.hz * (out + wide), bike.hz * v * 0.35 + bike.hx * (out + wide), size, h1, h2, h3);
    }
  }

  /* The pilot's own, by the frame: src/game/ride.js says how it is ridden. */
  let clock = 0;
  let mineAt = -1;
  let mineAir = false;
  function kickMine(k, v, air, dig, side, kind) {
    const landed = mineAir && !air;
    mineAir = air;
    const at = Math.floor(clock / DUST_EVERY);
    if (landed) {
      kick(clock, k, v, 0.5, true, side, kind);
    }
    if (air || at === mineAt) {
      return;
    }
    mineAt = at;
    if (dig > 0.25 || at % 2 === 0) {
      kick(clock, k, v, dig, false, side, kind);
    }
  }

  /* The dust's feed, at every multiple of 8 steps; only DUST_EVERY's put
   * a puff down. */
  let lastStep = -1;
  function emit(step, poses) {
    if (!(step >= 0) || filming) {
      return;
    }
    if (step < lastStep) {
      dust.clear();
    }
    lastStep = step;
    if (step % DUST_EVERY !== 0 || friendOut()) {
      return;
    }
    for (let k = 0; k < bikes.length; k += 1) {
      const bike = bikes[k];
      const pose = soloK >= 0 || bike.slot < 0 ? null : poses[bike.slot];
      if (!pose || !pose.on || !(pose.speed > 3)) {
        continue;
      }
      R.rideOf(bike.slot, pose, ride);
      if (!ride.on || ride.still) {
        continue;
      }
      const landed = bike.wasAir > 0 && ride.air === 0;
      bike.wasAir = ride.air;
      if (ride.air > 0) {
        continue;
      }
      const lean = Math.min(1, Math.abs(ride.roll) * 1.4);
      if (landed || lean > 0.35 || ((step / DUST_EVERY) | 0) % 2 === k % 2) {
        kick(step, k, pose.speed, lean, landed, ride.roll < 0 ? 1 : -1, kindUnder(bike));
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

  /*
   * THE OTHERS IN A ROOM WHO ARE RIDING (src/net/pose.js FLAG_RIDE), drawn
   * from what the wire carries: where the bike is, how it is turned, and
   * whether it is in the air. How far the wheels have rolled and how the
   * bars are turned are read off the way it moves. A bike is built the first
   * time somebody gets on one, so a page with nobody riding has none.
   */
  const guests = [];
  const GE = new THREE.Euler();
  const GQ = new THREE.Quaternion();
  const grd = {
    y: 0, pitch: 0, roll: 0, yaw: 0, air: 0,
  };
  /* Whether somebody in the room is on a bike: the hill is theirs, and the
   * page's own rider stays off it. */
  function friendOut() {
    for (let i = 0; i < guests.length; i += 1) {
      if (guests[i].on) {
        return true;
      }
    }
    return false;
  }
  function guestPut(id, pose, name, now) {
    if (filming) {
      return;
    }
    let g = guests.find((q) => q.id === id) || guests.find((q) => q.id < 0);
    if (!g) {
      if (guests.length >= GUESTS) {
        return;
      }
      const n = guests.length;
      g = {
        id: -1, k: bikes.length, name: '', on: false, seen: 0, dist: 0, yaw: 0, steer: 0, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vy: 0, vz: 0, at: 0, down: false, air: false,
      };
      bikes.push(build({
        slot: -1, element: `guest-${n}`, number: 0, name: '', livery: GUEST_LIVERIES[n % GUEST_LIVERIES.length],
      }));
      wheels.count = bikes.length * 2;
      guests.push(g);
    }
    const fresh = g.id !== id || !g.on;
    g.id = id;
    g.name = name;
    g.seen = now;
    g.on = true;
    GQ.set(pose.qx, pose.qy, pose.qz, pose.qw);
    GE.setFromQuaternion(GQ, 'YZX');
    const yaw = GE.y;
    const hx = Math.cos(yaw);
    const hz = -Math.sin(yaw);
    const dt = (now - g.at) / 1000;
    if (fresh || pose.cut || !(dt > 0) || dt > 0.5) {
      g.vx = 0;
      g.vy = 0;
      g.vz = 0;
    } else {
      const dx = pose.px - g.x;
      const dy = pose.py - g.y;
      const dz = pose.pz - g.z;
      const went = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (went < 3) {
        g.dist += went;
        const a = 1 - Math.exp(-dt * 12);
        g.vx += (dx / dt - g.vx) * a;
        g.vy += (dy / dt - g.vy) * a;
        g.vz += (dz / dt - g.vz) * a;
        let turn = yaw - g.yaw;
        turn -= Math.round(turn / TAU) * TAU;
        const bend = went > 0.01 ? turn / went : 0;
        const to = (pose.ride & 0x40) ? 0 : Math.max(-0.5, Math.min(0.5, Math.atan(1.3 * bend)));
        g.steer += (to - g.steer) * a;
      }
    }
    g.x = pose.px;
    g.y = pose.py;
    g.z = pose.pz;
    g.yaw = yaw;
    g.hx = hx;
    g.hz = hz;
    g.at = now;
    g.air = Boolean(pose.ride & 0x40);
    g.down = Boolean(pose.ride & 0x80);
    grd.y = pose.py;
    grd.pitch = GE.z;
    grd.roll = -GE.x;
    grd.air = g.air ? 0.5 : 0;
    poseBike(g.k, pose.px, pose.pz, hx, hz, grd, g.dist, g.steer);
  }
  /* Once a frame, after the puts: whoever was not put is off their bike. */
  function guestSweep(now) {
    if (filming) {
      return;
    }
    for (const g of guests) {
      if (g.on && g.seen !== now) {
        g.on = false;
        g.id = -1;
        hide(g.k);
      }
    }
  }

  /*
   * A FILM OF THEM (src/game/reel.js): every bike as it is drawn, into a row
   * of numbers and back. FILM_STRIDE to a bike: 1 on the ground, 2 in the
   * air or 0 for not there, where it is, two of its three axes, the body's
   * five shapes, the bars and the wheels' roll. While one plays, the pack's
   * own bikes are left where the film puts them, and the dust is the film's.
   */
  const FILM_STRIDE = 17;
  const FILM_MOST = own + GUESTS;
  let filming = false;
  let dustAt = -1;
  const near = { d: 0, v: 0, air: false };
  function filmSave(out, at) {
    for (let k = 0; k < FILM_MOST; k += 1) {
      const o = at + k * FILM_STRIDE;
      const bike = bikes[k];
      if (!bike || !bike.on) {
        out[o] = 0;
        continue;
      }
      const m = bike.mesh.matrix.elements;
      out[o] = bike.air > 0 ? 2 : 1;
      out[o + 1] = m[12];
      out[o + 2] = m[13];
      out[o + 3] = m[14];
      out[o + 4] = m[0];
      out[o + 5] = m[1];
      out[o + 6] = m[2];
      out[o + 7] = m[4];
      out[o + 8] = m[5];
      out[o + 9] = m[6];
      const f = bike.mesh.morphTargetInfluences;
      for (let j = 0; j < 5; j += 1) {
        out[o + 10 + j] = f[j];
      }
      out[o + 15] = bike.steer;
      out[o + 16] = bike.roll;
    }
  }
  const SEEN = new THREE.Vector3();
  const AX = new THREE.Vector3();
  const AY = new THREE.Vector3();
  const AZ = new THREE.Vector3();
  function filmShow(D, a, b, u, t, eye) {
    const puff = Math.floor(t / DUST_EVERY);
    const puffs = puff !== dustAt && dustAt >= 0;
    dustAt = puff;
    near.d = 99;
    near.v = 0;
    near.air = false;
    for (let k = 0; k < bikes.length; k += 1) {
      const o = a + k * FILM_STRIDE;
      if (k >= FILM_MOST || !D[o]) {
        hide(k);
        continue;
      }
      const e = b + k * FILM_STRIDE;
      const dx = D[e + 1] - D[o + 1];
      const dy = D[e + 2] - D[o + 2];
      const dz = D[e + 3] - D[o + 3];
      const went = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const w = D[e] && went < 2 ? u : 0;
      const at = (j) => D[o + j] + (D[e + j] - D[o + j]) * w;
      const bike = bikes[k];
      AX.set(at(4), at(5), at(6)).normalize();
      AY.set(at(7), at(8), at(9));
      AZ.crossVectors(AX, AY).normalize();
      AY.crossVectors(AZ, AX);
      BODY.makeBasis(AX, AY, AZ);
      bike.on = true;
      bike.x = at(1);
      bike.y = at(2);
      bike.z = at(3);
      BODY.setPosition(bike.x, bike.y, bike.z);
      const hl = Math.sqrt(AX.x * AX.x + AX.z * AX.z) || 1;
      bike.hx = AX.x / hl;
      bike.hz = AX.z / hl;
      bike.air = D[o] > 1 ? 0.5 : 0;
      bike.mesh.matrix.copy(BODY);
      bike.mesh.matrixWorldNeedsUpdate = true;
      bike.mesh.visible = true;
      const f = bike.mesh.morphTargetInfluences;
      for (let j = 0; j < 5; j += 1) {
        f[j] = at(10 + j);
      }
      let turn = D[e + 16] - D[o + 16];
      turn -= Math.round(turn / TAU) * TAU;
      wheel(wheels, k * 2, at(15), D[o + 16] + turn * w);
      const v = went < 2 ? went / Math.max(0.004, filmGap / 1000) : 0;
      const ex = bike.x - eye[0];
      const ey = bike.y - eye[1];
      const ez = bike.z - eye[2];
      const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (d < near.d) {
        near.d = d;
        near.v = v;
        near.air = bike.air > 0;
      }
      const landed = bike.wasAir > 0 && bike.air === 0 && went < 2;
      bike.wasAir = bike.air;
      if ((puffs || landed) && v > 3 && bike.air === 0) {
        const lean = Math.min(1, Math.abs(AZ.y) * 1.4);
        if (landed || lean > 0.35 || puff % 2 === k % 2) {
          kick(landed ? t : puff * DUST_EVERY, k, v, lean, landed, AZ.y < 0 ? 1 : -1, kindUnder(bike));
        }
      }
    }
    SEEN.set(eye[0], eye[1], eye[2]);
    dust.draw(t, SEEN);
    return near;
  }
  let filmGap = 16;

  return {
    group,
    bikes,
    FILM_STRIDE,
    FILM_MOST,
    filmSave,
    /* gap: how long between the two moments, ms */
    filmShow(D, a, b, u, t, eye, gap = 16) {
      filmGap = gap;
      return filmShow(D, a, b, u, t, eye);
    },
    filmCut() {
      dust.clear();
      dustAt = -1;
    },
    filmOn(on) {
      filming = on;
      dust.clear();
      dustAt = -1;
      lastStep = -1;
      if (!on) {
        for (let k = 0; k < bikes.length; k += 1) {
          hide(k);
        }
      }
    },
    guests,
    guestPut,
    guestSweep,
    place,
    emit,
    kickMine,
    poseBike,
    ghostReady,
    dress,
    kits: KITS,
    kitColours,
    ghostPut,
    ghostTint,
    ghostHide,
    hide,
    /* the helmet view draws its own front wheel (src/game/ridebars.js) */
    hideWheels(k) {
      wheels.setMatrixAt(k * 2, HIDDEN);
      wheels.setMatrixAt(k * 2 + 1, HIDDEN);
      wheels.instanceMatrix.needsUpdate = true;
    },
    playerBike: own - 1,
    friendOut,
    /* the next take is somebody else's: who, by the take */
    turn(n) {
      shift = n;
    },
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
      unworn();
      unwornWheels();
      dust.dispose();
      group.clear();
    },
  };
}
