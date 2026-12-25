/*
 * bikes.js: the downhill riders, drawn: one mesh a rider with their bike and
 * its wheels, and what comes off the back tyres.
 *
 * THE SHAPE IS ./rider.js, THE SPRINGS ./shocks.js, THE BONES ./rig.js. A
 * bike is put where its ride has it (poseOn), the ground under each of its
 * wheels is looked up there, and the fork, the shock, the legs and the arms
 * do what that ground makes of them. So a wheel is drawn on what is drawn
 * under it, a stair or a stone or a rut, and the rider is what moves last.
 *
 * RENDER READS THE POSE THE PHYSICS USED. place() is handed two
 * readVehicles arrays (src/game/plantworld.js) and draws each rider between
 * them, on top of what ./riders.js says the rider does over the ground: up
 * the stairs' line, in the air off a lip, laid over in a berm, the back
 * wheel thrown out in a whip. A rider on the way back under the hill is
 * not drawn.
 *
 * For the latency rule: one draw call a rider and one for the dust. Per
 * frame on the CPU: the springs' few steps and twenty nine bones a rider that
 * is drawn, nothing allocated, and nothing here is read by a ride.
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
import { legAt, pointAt, rampsOf } from './course.js';
import { NUMBERS, WHO, hash01 } from './riders.js';
import { Roost } from './roost.js';
import { KEEPS, Shocks, beneath, primed } from './shocks.js';
import { RiderKit, WHEEL_R, colourOf } from './rider.js';
import { Afoot, GRIPS } from './afoot.js';
import { UP_MS } from './filmed.js';
import { AXLE_F, AXLE_R, REST, jointNow, jointsNow, pose } from './rig.js';
import { BODY_N, Tumble } from './tumble.js';

export { WHEEL_R };

/* What a flip turns about, over the wheels, as src/game/ridemodel.js has it. */
const FLIP_AXIS = 0.85;
const LAY_AXIS = 0.8;
/* The head of a rider stood still. */
const SCRATCH = new Float32Array(1024);
pose(SCRATCH, { ...REST }, 0, 0);
const HEAD_AT = jointNow('head');

/* The pilot's own kits, [name, bike, jersey]: the first is in none of the
 * pack's colours, and the rest are there to be picked before a ride. */
export const KITS = [
  ['Marigold', 'dhYellow', 'dhRed'], ['Harbour', 'dhTeal', 'dhOrange'], ['Wisteria', 'dhPurple', 'dhWhite'], ['Festival', 'dhRed', 'dhWhite'], ['Bamboo', 'dhLime', 'dhNavy'], ['Night bus', 'dhNavy', 'dhYellow'], ['First snow', 'dhWhite', 'dhTeal'],
];
/* A kit's two colours, the bike's and the jersey's, as numbers. */
export const kitColours = (k) => [colourOf(KITS[k][1]), colourOf(KITS[k][2])];
const PLAYER_LIVERY = KITS[0].slice(1);

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const DUST_EVERY = 32;
/*
 * WHAT COMES OFF THE BACK TYRE (./roost.js). How much each kind of ground has
 * to give, 0 to 1: boards, steps and wet roots give none. A little every
 * DUST_EVERY at a run, more when the tyre is digging, and a lot off a
 * landing. In the wet it is mud and water and there is no dust.
 */
const LOOSE = {
  dirt: 1, hard: 0.7, loam: 0.35, grass: 0.3, rock: 0.18, cobble: 0.06,
};

/* A room's riders: how many of the others are drawn on bikes at once, and
 * their kits, in the order they come. */
export const GUESTS = 8;
const GUEST_LIVERIES = [
  ['dhTeal', 'dhOrange'], ['dhWhite', 'dhPurple'], ['dhLime', 'dhNavy'], ['dhRed', 'dhYellow'], ['dhNavy', 'dhLime'], ['dhPurple', 'dhWhite'], ['dhOrange', 'dhTeal'], ['dhWhite', 'dhNavy'],
];

/*
 * The riders. `R` is ./riders.js ridersOf's answer. Returns { group,
 * place(prev, curr, alpha, now), emit(step, poses), clear(), gapAt(x, y,
 * z, reach), lit(uniforms), stats(), dispose(), mats }.
 */
export function buildRiders(look, R, low = false, light = {}) {
  /* the hill's own time (./index.js), which a film can let run slowly */
  const told = light.clock || (() => performance.now());
  const group = new THREE.Group();
  group.name = 'riders';
  const owned = { materials: [] };
  const earth = R.course.spec && R.course.spec.look;
  const wet = Boolean(earth && earth.wet);
  const kit = new RiderKit({
    low, wet, dust: earth ? earth.loose : 0xb8956e, ...light,
  });

  /* One bike more than the movers: the pilot's own, for the ride mode
   * (src/game/ride.js), drawn only while somebody is on it. */
  const build = (b) => {
    const mesh = kit.skin(b.livery);
    mesh.name = `rider:${b.element}`;
    mesh.castShadow = true;
    mesh.receiveShadow = !low;
    mesh.visible = false;
    group.add(mesh);
    return {
      slot: b.slot, element: b.element, number: b.number, label: b.name, mesh, on: false, x: 0, y: 0, z: 0, hx: 1, hz: 0, air: 0, wasAir: 0, brake: 0, lean: 0, steer: 0, roll: 0, head: [0, 0, 0], springs: new Shocks(), at: 0, went: 0, v: 0, vy: 0, ax: 0, bend: 0, py: 0, phx: 1, phz: 0,
    };
  };
  const bikes = [...R.riders, { slot: -1, element: 'you', number: 0, name: 'You', livery: PLAYER_LIVERY }].map(build);
  const own = bikes.length;
  kit.within(bikes[own - 1].mesh);

  const town = R.course.id === 'dhsteps';
  /* a hill's dust is its own earth's colour, and paler: it is as fine as flour
   * and the light goes through it, and any darker it was smoke. In the rain it
   * is clods */
  const pale = (hex, k) => new THREE.Color(hex).lerp(new THREE.Color(0xfff2dc), k).getHex();
  const soil = town ? 0xb9b0a6 : (earth ? new THREE.Color(earth.dirt).lerp(new THREE.Color(earth.loose), 0.3).getHex() : 0xb8956e);
  const dust = new Roost({
    max: low ? 220 : 640, fill: pale(soil, 0.3), shade: pale(new THREE.Color(soil).multiplyScalar(0.7).getHex(), 0.12), clod: new THREE.Color(soil).multiplyScalar(wet ? 0.5 : 0.62).getHex(), thick: low ? 0.6 : 0.72, fine: !low,
  });
  group.add(dust.mesh);

  const ride = {
    on: false, lap: 0, s: 0, d: 0, x: 0, y: 0, z: 0, hx: 1, hz: 0, pitch: 0, roll: 0, yaw: 0, air: 0, style: 0, still: false, pedal: undefined,
  };
  const E = new THREE.Euler();
  const Q = new THREE.Quaternion();
  const ONE = new THREE.Vector3(1, 1, 1);
  const POS = new THREE.Vector3();
  const BODY = new THREE.Matrix4();
  const TAU = Math.PI * 2;

  /* Which one bike is ridden alone, -1 for the pack. */
  let soloK = -1;
  const hide = (k) => {
    const bike = bikes[k];
    if (bike.on) {
      bike.on = false;
      bike.mesh.visible = false;
    }
  };

  /*
   * HOW IT ALL RIDES IT, for the eye only: nothing here is read by anything
   * that is judged or timed. Everything is off the bike's own way over the
   * ground and not off the clock, so a slow frame is no bump, a film run at
   * half speed has its springs at half speed, and a pause stops them.
   */
  const G = { front: 0, rear: 0 };
  const OF = {
    v: 0, vy: 0, ax: 0, front: 0, rear: 0, air: false, down: 0, roll: 0, yaw: 0, pitch: 0, steer: 0, bend: 0, ahead: 0, brake: 0, pedal: 0, load: 0, flip: 0, at: 0, stunt: 0, cheer: 0, slap: 0, park: 0, whip: 0,
  };
  const course = R.course;
  const FA = {};
  const FB = {};
  function springs(bike, rd, distance, steer) {
    const S = bike.springs;
    const now = told();
    const clock = Math.min(0.1, Math.max(0, (now - bike.at) / 1000));
    bike.at = now;
    let went = distance - bike.went;
    const cut = went > 4 || went < -0.5 || rd.cut;
    if (cut || clock === 0.1) {
      S.reset();
      bike.vy = 0;
      bike.ax = 0;
      bike.bend = 0;
      bike.v = rd.v || 0;
      bike.went = distance;
      bike.py = rd.y;
      bike.phx = bike.hx;
      bike.phz = bike.hz;
      /* somewhere else on the hill, a film wound on or a rider put back: none
       * of the ground between was ridden, and asking the springs for it at once
       * threw them past any number there is, for good */
      went = cut ? 0 : went;
    }
    const v = rd.v === undefined ? (clock > 0.001 ? went / clock : bike.v) : rd.v;
    /* a rider who is down slides on with no distance counted: the clock's */
    const dt = v > 2 && !(rd.down > 0) ? Math.min(0.1, Math.max(0, went) / v) : clock;
    if (went > 0.004) {
      const turn = bike.phx * bike.hz - bike.phz * bike.hx;
      const k = 1 - Math.exp(-went * 1.4);
      bike.bend += (turn / went - bike.bend) * k;
      bike.vy = (v * (rd.y - bike.py)) / went;
      bike.phx = bike.hx;
      bike.phz = bike.hz;
      bike.py = rd.y;
    } else if (v < 0.5) {
      bike.vy = 0;
    }
    if (dt > 0) {
      bike.ax += (Math.max(-12, Math.min(12, (v - bike.v) / dt)) - bike.ax) * (1 - Math.exp(-dt * 14));
      bike.v = v;
    }
    bike.went = distance;
    const air = rd.air > 0;
    const rolled = rd.roll < 0 ? -rd.roll : rd.roll;
    const brake = rd.brake === undefined ? Math.max(0, Math.min(1, (-bike.ax - 1.5) / 6)) : rd.brake;
    /* past ten metres a second it goes by turns: half a dozen hard strokes,
     * and down over the bars with level feet and the hub singing until they
     * are worth making again. Past fifteen the hill does it. */
    const turns = v < 10 || (v < 15 && S.idle % 3.3 < 1.7);
    const ready = air || !(rd.s >= 0) ? -1 : primed(course.flights, rd.s, v);
    const pedal = !air && ready < 0 && rolled < 0.25 && brake < 0.1 && (rd.pedal === undefined ? v > 0.5 && v < 11.5 && bike.ax > -0.8 : rd.pedal && turns);
    OF.v = v;
    OF.vy = bike.vy;
    OF.ax = bike.ax;
    OF.air = air;
    OF.roll = -rd.roll;
    OF.yaw = rd.yaw;
    OF.pitch = rd.pitch;
    OF.steer = steer;
    OF.bend = bike.bend;
    OF.ahead = bike.bend;
    if (rd.s >= 0 && v > 1) {
      /* where the trail goes in the half second to come, which is what a rider
       * is looking at */
      const w = 1.5 + v * 0.15;
      const at = rd.s + v * 0.5;
      pointAt(course, at - w, FA);
      pointAt(course, at + w, FB);
      OF.ahead = (FA.hx * FB.hz - FA.hz * FB.hx) / (2 * w);
    }
    OF.brake = brake;
    OF.pedal = pedal ? 1 : 0;
    OF.load = Math.max(rd.load === undefined ? (rd.tuck || 0) : rd.load, ready * 0.8);
    OF.flip = rd.flip || 0;
    OF.stunt = rd.stunt || 0;
    OF.cheer = rd.cheer || 0;
    OF.slap = rd.slap || 0;
    OF.park = rd.park || 0;
    OF.whip = rd.whip || 0;
    OF.at = rd.s >= 0 ? rd.s : 0;
    /* the ground under it, at every hand's breadth between the last picture
     * and this one, so that no stone is stepped over */
    const s = rd.s;
    const known = s >= 0;
    const n = known && went > 0 ? Math.min(low ? 2 : 4, 1 + Math.floor(went / 0.1)) : 1;
    for (let i = 1; i <= n; i += 1) {
      if (known) {
        const b = went * (1 - i / n);
        beneath(course, s - b, rd.d || 0, rd.y - (bike.vy / Math.max(1, v)) * b, rd.pitch, G);
        OF.down = Math.max(0, -Math.max(G.front, G.rear));
      } else {
        G.front = 0;
        G.rear = 0;
        OF.down = air ? 1 : 0;
      }
      OF.front = G.front;
      OF.rear = G.rear;
      S.go(dt / n, OF);
    }
    S.turn(dt, went, pedal, air ? 0 : OF.roll);
    drape(S, v, now);
  }

  /* The tail of the jersey in the wind of it. */
  function drape(p, v, now) {
    const w = Math.min(1, v / 14);
    const t = now * 0.001;
    p.flap = w * (0.05 + 0.055 * Math.sin(t * 31) + 0.03 * Math.sin(t * 47.3 + 1)) - (p.hipY - p.chestY) * 0.3;
    p.flapZ = w * 0.05 * Math.sin(t * 23.7 + 2);
  }

  /* Pose rider k's body and wheels from a ride and its place. Exported
   * through the returned object for the ride mode and the edit, which pose
   * a bike that is not a mover. */
  function poseBike(k, x, z, hx, hz, rd, distance, steer) {
    poseOn(bikes[k], x, z, hx, hz, rd, distance, steer);
  }
  function poseOn(bike, x, z, hx, hz, rd, distance, steer) {
    if (rd.down > 0 && rd.fell && tumbled(bike, rd, distance, x, z, hx, hz)) {
      bike.did = 0;
      return;
    }
    /* WHAT THE CROWD JUMPS FOR (./crowd.js): something done in the air, all
     * the way over, well sideways or a hand off, and then a landing */
    if (rd.air > 0) {
      bike.did = Math.max(bike.did || 0, Math.abs(rd.flip || 0) / 3, Math.abs(rd.whip || 0) / 0.5, Math.abs(rd.stunt || 0));
    } else if (bike.did) {
      if (bike.did >= 1 && !(rd.down > 0)) {
        bike.wow = told();
      }
      bike.did = 0;
    }
    bike.fell = null;
    bike.on = true;
    bike.x = x;
    bike.z = z;
    bike.y = rd.y;
    bike.hx = hx;
    bike.hz = hz;
    bike.air = rd.air;
    bike.brake = rd.brake || 0;
    bike.lean = rd.roll;
    const yaw = Math.atan2(-hz, hx) + rd.yaw;
    /* a flip turns about the middle of rider and bike, and the wheels with
     * it, not about where the tyres touch */
    const flip = rd.flip || 0;
    /* (a friend's own roll comes with it in) */
    const tells = rd.rocked ? 0 : 1;
    E.set(-rd.roll + tells * bike.springs.rock, yaw + tells * bike.springs.kick, rd.pitch + flip, 'YZX');
    Q.setFromEuler(E);
    const on = flip ? FLIP_AXIS * Math.sin(flip) : 0;
    /* and laid over in the air it goes under the rider, who goes straight on */
    const lay = rd.lay || 0;
    const aside = lay ? LAY_AXIS * Math.sin(lay) : 0;
    POS.set(x + hx * on - hz * aside, rd.y + (flip ? FLIP_AXIS * (1 - Math.cos(flip)) : 0) + (lay ? LAY_AXIS * (1 - Math.cos(lay)) : 0), z + hz * on + hx * aside);
    BODY.compose(POS, Q, ONE);
    bike.mesh.matrix.copy(BODY);
    bike.mesh.matrixWorldNeedsUpdate = true;
    bike.mesh.visible = true;
    springs(bike, rd, distance, steer);
    const turn = WHEEL_R * TAU;
    bike.steer = steer;
    bike.roll = -((distance - Math.floor(distance / turn) * turn) / WHEEL_R);
    bike.mesh.skeleton.set(bike.springs, steer, bike.roll);
    /* how far the head is from where it is on a bike stood still */
    const j = jointNow('head');
    for (let i = 0; i < 3; i += 1) {
      bike.head[i] = j[i] - HEAD_AT[i];
    }
  }
  /*
   * OFF IT. `rd.fell` is one fall, the same thing for as long as it lasts,
   * { v, vy, turn, over, dug, ms, at }: at is how the bike was stood when it
   * began, the first four how it moved, and ms how long they are down, of which rd.down is still to come.
   * It is worked out from there by its own clock (./tumble.js), so a pause
   * stops it, a film at half speed has it at half speed, and one wound back
   * falls again.
   */
  let floorAt = null;
  let around = null;
  const JOINTS = new Float64Array(BODY_N * 3);
  const FELL = new THREE.Matrix4();
  function tumbled(bike, rd, distance, x, z, hx, hz) {
    const f = rd.fell;
    if (!floorAt || !f.at) {
      return false;
    }
    const t = (f.ms - rd.down) / 1000;
    const T = bike.tumble || (bike.tumble = new Tumble());
    if (bike.fell !== f || t < T.t - 0.02) {
      bike.fell = null;
      const a = f.at;
      bike.springs.inside = false;
      poseOn(bike, a.x, a.z, a.hx, a.hz, Object.assign(a, { down: 0 }), distance, a.steer || 0);
      jointsNow(JOINTS, bike.mesh.matrix.elements);
      /* the way it was going, which is not the way of the trail */
      const c = Math.cos(f.psi || 0);
      const n = Math.sin(f.psi || 0);
      const gx = a.hx * c - a.hz * n;
      const gz = a.hz * c + a.hx * n;
      /* nose up is about what is to the right of it */
      f.spin = [-gz * (f.over || 0), f.turn || 0, gx * (f.over || 0)];
      T.start(bike.mesh.matrix.elements, JOINTS, f, gx, gz, floorAt, around ? around(a.x + a.hx * 5, a.z + a.hz * 5, 14) : null);
      bike.fell = f;
      bike.spin = f.v / WHEEL_R;
      bike.fellAt = 0;
    }
    const dt = Math.max(0, t - bike.fellAt);
    bike.fellAt = t;
    /* and no further than till they lie: from there they get up by themselves */
    T.to(Math.min(t, f.ms / 1000));
    /* the springs go home, the wheels run down, the bars fall over */
    const p = bike.springs;
    const k = 1 - Math.exp(-dt * 9);
    for (const n of KEEPS) {
      if (n !== 'crank') {
        p[n] += ((REST[n] || 0) - p[n]) * k;
      }
    }
    /* (whoever fell with a hand off has none of that to put back) */
    p.free -= p.free * k;
    p.foot -= p.foot * k;
    p.slap -= p.slap * k;
    bike.spin *= Math.exp(-dt * 0.9);
    bike.roll -= bike.spin * dt;
    bike.steer += (T.flop - bike.steer) * (1 - Math.exp(-dt * 5));
    bike.vy = 0;
    bike.went = distance;
    bike.at = told();
    lain(bike, T.bike, T.joints, Math.min(1, t / 0.18));
    if (rd.up > 0) {
      stood(bike, x, z, hx, hz, rd);
    }
    for (const h of T.hits) {
      bump(bike, h);
    }
    bike.thud = T.hits.reduce((m, h) => Math.max(m, h.heavy ? h.hard : h.hard * 0.5), 0);
    T.hits.length = 0;
    return true;
  }
  /* AND UP AGAIN (./afoot.js): on their feet, over to the bike, the bike up and
   * on. It begins from how the fall left the two of them and ends as they sit
   * where the run goes on from, which is what a recording has here. */
  function stood(bike, x, z, hx, hz, rd) {
    const T = bike.tumble;
    const A = bike.afoot || (bike.afoot = new Afoot());
    if (bike.risen !== rd.fell) {
      bike.risen = rd.fell;
      A.lain = new THREE.Vector3();
      A.lainQ = new THREE.Quaternion();
      FELL.fromArray(T.bike).decompose(A.lain, A.lainQ, POS);
      for (let i = 0; i < JOINTS.length; i += 3) {
        POS.fromArray(T.joints, i).applyMatrix4(FELL).toArray(JOINTS, i);
      }
      POS.set((AXLE_F[0] + AXLE_R[0]) / 2, WHEEL_R, 0).applyMatrix4(FELL);
      A.begin(JOINTS, POS.x, POS.z, { x, z, hx, hz }, UP_MS / 1000, floorAt);
      /* how they sit on it, in the bike's own frame */
      const { steer, roll, springs: p } = bike;
      const kept = KEEPS.map((n) => p[n]);
      p.inside = false;
      pose(SCRATCH, p, 0, roll);
      jointsNow(JOINTS, FELL.identity().elements);
      A.seat = Float64Array.from(JOINTS);
      KEEPS.forEach((n, k) => {
        p[n] = kept[k];
      });
      bike.steer = steer;
      A.went = 0;
      A.yaw = Math.atan2(-hz, hx);
    }
    const moved = (B) => {
      const nose = floorAt(B.x + hx * 0.6, B.z + hz * 0.6);
      const tail = floorAt(B.x - hx * 0.6, B.z - hz * 0.6);
      E.set(0, A.yaw, Math.atan2(nose - tail, 1.2), 'YZX');
      Q.setFromEuler(E);
      POS.set(B.x, (nose + tail) / 2, B.z);
      if (B.up < 1) {
        Q.slerpQuaternions(A.lainQ, Q, B.up);
        POS.lerpVectors(A.lain, POS, B.up);
      }
      BODY.compose(POS, Q, ONE);
      bike.steer *= 1 - B.up;
      bike.roll -= (B.gone - A.went) / WHEEL_R;
      A.went = B.gone;
    };
    const grips = () => GRIPS.map((g) => POS.set(...g).applyMatrix4(BODY).toArray());
    const sat = (out) => {
      for (let i = 0; i < out.length; i += 3) {
        POS.fromArray(A.seat, i).applyMatrix4(BODY).toArray(out, i);
      }
    };
    const t = (rd.up * UP_MS) / 1000;
    A.to(t, moved, grips, sat);
    FELL.copy(BODY).invert();
    for (let i = 0; i < JOINTS.length; i += 3) {
      POS.fromArray(A.now, i).applyMatrix4(FELL).toArray(JOINTS, i);
    }
    lain(bike, BODY.elements, JOINTS, clamp((UP_MS / 1000 - t) / 0.2, 0, 1));
  }

  function lain(bike, M, joints, u) {
    FELL.fromArray(M);
    bike.mesh.matrix.copy(FELL);
    bike.mesh.matrixWorldNeedsUpdate = true;
    bike.mesh.visible = true;
    bike.on = true;
    bike.air = 0;
    bike.x = M[12];
    bike.y = M[13];
    bike.z = M[14];
    bike.mesh.skeleton.set(bike.springs, bike.steer, bike.roll, joints, u);
  }
  /* What a body or a wheel knocks up where it lands. */
  function bump(bike, h) {
    const loose = LOOSE[kindUnder(bike)] || 0;
    const now = told();
    let seed = 0;
    const r = () => {
      seed += 1;
      return hash01(Math.floor(now), Math.floor(h.x * 50), seed);
    };
    const much = Math.min(1, h.hard / 7) * (h.heavy ? 1 : 0.45);
    const lumps = (low ? 4 : 11) * much * (0.25 + loose) * (wet ? 1.6 : 1);
    for (let i = 0; i < lumps; i += 1) {
      const a = r() * TAU;
      const v = (0.6 + 2.4 * r()) * (0.5 + much);
      dust.put(clock, h.x, h.y - 0.05, h.z, Math.cos(a) * v, 0.8 + 2.6 * r() * much, Math.sin(a) * v, 0.4 + 0.4 * r(), 0.007 + 0.02 * r() * r(), 0, r() * 6.28, wet && r() < 0.6 ? 2 : 1);
    }
    if (!wet && loose > 0.1 && h.heavy) {
      dust.put(clock, h.x, h.y - 0.05, h.z, (r() - 0.5) * 1.4, 0.35 + 0.4 * r(), (r() - 0.5) * 1.4, 0.7 + 0.7 * r(), 0.12 + 0.12 * much, 1.8 + 2.2 * much, r() * 6.28, 0.42 * (1 - Math.min(1, much * (0.4 + loose))));
    }
  }
  /* Where the middle of a rider who is off their bike is, or null. */
  const fallen = (k) => (bikes[k].fell ? bikes[k].tumble : null);

  /* The pilot's own seen from inside its rider's helmet, or from outside, and
   * how far the bike is over under it, 0 to 1, by a whip or by anything. */
  function inside(on, over = 0, flung = 0) {
    bikes[own - 1].springs.inside = on;
    bikes[own - 1].springs.over = over;
    bikes[own - 1].mesh.inside = on;
    bikes[own - 1].mesh.flung = flung > 0.3;
  }

  /*
   * ONE RIDER AT A TIME, and the next is somebody else: WHO by turns, in two
   * bikes' worth of mesh. The colours of all of them are made with the bikes,
   * so a change of rider is one small buffer, while that bike is hidden.
   */
  for (const w of WHO) {
    kit.of(w.slice(1));
  }
  function wearWho(bike, n) {
    if (bike.who !== n) {
      bike.who = n;
      bike.label = WHO[n][0];
      kit.dress(bike.mesh, WHO[n].slice(1));
    }
  }

  /* The pilot's own bike in another of KITS, before a ride and never in one:
   * the same shape with other colours in it. */
  let kitNow = 0;
  function dress(pick) {
    const n = KITS[pick] ? pick : 0;
    if (n !== kitNow) {
      kitNow = n;
      kit.dress(bikes[own - 1].mesh, KITS[n].slice(1));
    }
    return n;
  }

  /*
   * THE GHOST OF A BEST RUN (src/game/ride.js): the pilot's own bike again,
   * in one flat mint cut full of holes, so it is seen through without
   * anything being blended, and never inked. Made under the
   * loading screen, because a program linked in the first second of a run is
   * a hitch in it, and one draw call while it is raced.
   */
  let ghost = null;
  function ghostReady() {
    if (!ghost) {
      const holed = () => {
        const flat = new THREE.MeshBasicMaterial({ color: 0x5cf0b4 });
        flat.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGhost;')
            .replace('#include <project_vertex>', '#include <project_vertex>\n  vGhost = 0.5 + 0.5 * normalize( transformedNormal ).y;');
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
      const mesh = kit.hang(bikes[own - 1].mesh.geometry, holed());
      group.add(mesh);
      ghost = { mesh, bike: { ...bikes[own - 1], mesh, head: [0, 0, 0], springs: new Shocks(), tumble: null, fell: null } };
      mesh.visible = false;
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
    poseOn(ghost.bike, x, z, hx, hz, rd, distance, steer);
  }
  function ghostHide() {
    if (ghost && ghost.mesh.visible) {
      ghost.mesh.visible = false;
    }
  }

  const at = { on: true, run: 0, t: 0 };
  /*
   * ANOTHER RIDER ON A HILL THAT IS ONE RIDER'S, for a few seconds of their
   * run: the last two of a race day, coming over the line behind the results
   * (src/game/ride.js). In the first of the two bikes that are filmed, which
   * stands by while somebody rides, and pleased with it only if `glad`. Answers
   * where they are, or null.
   */
  let calling = -1;
  let wear = null;
  const numberOn = (bike, number) => {
    const was = kit.others.size;
    bike.mesh.material = number ? kit.numbered(number) : kit.material;
    if (kit.others.size > was && wear) {
      wear(bike.mesh);
    }
  };
  function call(run, t, glad) {
    calling = bikes.findIndex((b) => b.slot >= 0);
    const bike = bikes[calling];
    at.run = run;
    at.t = t;
    R.ride(at, ride);
    if (!ride.on) {
      hide(calling);
      return null;
    }
    if (!glad) {
      ride.cheer = 0;
    }
    wearWho(bike, ride.who);
    numberOn(bike, NUMBERS[ride.who]);
    poseBike(calling, ride.x, ride.z, ride.hx, ride.hz, ride, ride.s, ride.steer);
    return ride;
  }
  function callOver() {
    if (calling >= 0) {
      hide(calling);
      numberOn(bikes[calling], null);
      calling = -1;
    }
  }

  /*
   * THE FIRST THREE OF A RACE DAY, stood on the steps (./podium.js) astride
   * their bikes: `list` is who is on each, { who (of WHO), number, or `you`,
   * x, y, z, hx, hz }, the first of them the winner. `stageGo` every frame while they are
   * up there, t in seconds since they came.
   */
  let stage = null;
  const still = { y: 0, pitch: 0, roll: 0, yaw: 0, air: 0, v: 0, s: -1, d: 0, brake: 1, pedal: false, load: 0, cheer: 0, park: 1 };
  function stageOn(list) {
    callOver();
    stage = list.map((q) => ({ ...q }));
    let next = 0;
    for (const q of stage) {
      if (q.you) {
        q.k = own - 1;
      } else {
        while (bikes[next].slot < 0) {
          next += 1;
        }
        q.k = next;
        next += 1;
        wearWho(bikes[q.k], q.who);
        numberOn(bikes[q.k], q.number);
      }
    }
  }
  function stageGo(t) {
    stage.forEach((q, i) => {
      /* the winner's arm goes up and stays up, the others' go up in turn */
      const up = i === 0 ? t * 2 : 1.6 * Math.sin(t * 1.5 - i * 1.7);
      still.y = q.y;
      still.cheer = Math.max(0, Math.min(1, up));
      still.pedal = false;
      poseBike(q.k, q.x, q.z, q.hx, q.hz, still, 0, [0.12, -0.2, 0.16][i]);
    });
  }
  function stageOff() {
    if (stage) {
      for (const q of stage) {
        if (!q.you) {
          hide(q.k);
          numberOn(bikes[q.k], null);
        }
      }
      stage = null;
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
        if (k !== calling && !stage) {
          hide(k);
        }
        continue;
      }
      const q = curr[bike.slot];
      const p = prev[bike.slot] && prev[bike.slot].on ? prev[bike.slot] : q;
      if (!q || !q.on) {
        hide(k);
        continue;
      }
      /* the same run a step on, and drawn at the moment between: a bike's two
       * places are not put together, its run is asked again */
      at.run = q.run;
      at.t = p.run === q.run ? p.t * b + q.t * a : q.t;
      R.ride(at, ride);
      if (!ride.on || away) {
        hide(k);
        continue;
      }
      wearWho(bike, ride.who);
      poseBike(k, ride.x, ride.z, ride.hx, ride.hz, ride, ride.s, ride.steer);
    }
    dust.draw(now, bikes[threw]);
  }

  /* How far down the course a bike is, looked for from where it last was,
   * and what it is on there. */
  const P = R.course.points;
  let threw = 0;
  const ramps = R.course.open ? [] : rampsOf(R.course);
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
    const s = P[i].s === undefined ? i : P[i].s;
    for (let n = 0; n < ramps.length; n += 1) {
      if (s >= ramps[n][0] && s <= ramps[n][1]) {
        return 'boards';
      }
    }
    const leg = legAt(R.course, s);
    return town ? 'cobble' : (leg.rocks || leg.slab ? 'rock' : 'dirt');
  }

  /*
   * WHAT A BACK WHEEL THROWS at clock t, by where the bike is drawn: v how
   * fast, dig 0 to 1 how hard the tyre is working (over in a corner, sliding,
   * braking), landed when it has just come down. All of it goes back off the
   * wheel and to the outside of the corner, so it hides nothing the rider is
   * about to need.
   */
  function kick(t, k, v, dig, landed, side, kind) {
    const bike = bikes[k];
    threw = k;
    const loose = LOOSE[kind] || 0;
    if (!loose || v < 3) {
      return;
    }
    let seed = k * 31;
    const h = () => {
      seed += 7;
      return hash01(t, k, seed);
    };
    const at = -0.5;
    const x = bike.x + bike.hx * at;
    const y = bike.y + (bike.springs.rear || 0) + 0.03;
    const z = bike.z + bike.hz * at;
    const fast = Math.min(1, v / 14);
    const up = Math.max(-6, Math.min(4, bike.vy || 0));
    const work = Math.min(1, dig * 1.1 + fast * 0.25);
    /* THE CLODS, half of what it takes on Low */
    const lumps = (landed ? 16 : 1 + 7 * dig) * (0.3 + 0.7 * loose) * (wet ? 1.7 : 1) * (low ? 0.4 : 1);
    for (let i = 0; i < lumps; i += 1) {
      if (i > lumps - 1 && h() > lumps - i) {
        break;
      }
      const drop = wet && h() < 0.6;
      const on = v * (0.3 + 0.5 * h());
      const wide = (h() - 0.5) * (landed ? 6 : 1.6 + 2 * dig) + side * dig * (1 + 4 * h());
      dust.put(t - h() * DUST_EVERY, x, y, z, bike.hx * on - bike.hz * wide, up * 0.7 + (0.8 + 3.4 * h() * (0.4 + 0.6 * work)) * (landed ? 0.8 : 1), bike.hz * on + bike.hx * wide, 0.35 + 0.45 * h(), (drop ? 0.006 : 0.007) + (drop ? 0.008 : 0.02) * h() * h(), 0, h() * 6.28, drop ? 2 : 1);
    }
    if (wet) {
      return;
    }
    /* THE DUST. Stone has none of its own: what a tyre has carried onto it
     * comes off where it lands or digs, thin and soon gone. It was a brown
     * cloud all the way over a slab, and in the shade that looked like the
     * smoke of an engine. */
    const stone = loose < 0.25;
    if (stone && !landed && (dig < 0.45 || h() < 0.6)) {
      return;
    }
    const n = landed ? (low || stone ? 3 : 6) : 1;
    for (let i = 0; i < n; i += 1) {
      const wide = landed ? (i - (n - 1) / 2) * 1.5 + (h() - 0.5) : (h() - 0.5) * 0.9 + side * dig * 2.4;
      const on = v * (0.2 + 0.15 * h());
      const much = (0.35 + 0.65 * work) * (stone ? 0.2 : 0.35 + 0.65 * loose);
      dust.put(t, x + (h() - 0.5) * 0.1, y - 0.04, z + (h() - 0.5) * 0.1, bike.hx * on - bike.hz * wide, up * 0.18 + 0.25 + 0.5 * h(), bike.hz * on + bike.hx * wide, (0.7 + 1.1 * h()) * (0.6 + 0.6 * much), 0.1 + 0.16 * much, 1.8 + 3 * much + (landed ? 1.2 : 0), h() * 6.28, 0.42 * (1 - Math.min(1, much * (landed ? 1.6 : 1.15))));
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
      R.ride(pose, ride);
      if (!ride.on || ride.still || ride.down > 0 || ride.up > 0) {
        continue;
      }
      const landed = bike.wasAir > 0 && ride.air === 0;
      bike.wasAir = ride.air;
      if (ride.air > 0) {
        continue;
      }
      const lean = Math.min(1, Math.abs(ride.roll) * 1.4);
      if (landed || lean > 0.35 || ((step / DUST_EVERY) | 0) % 2 === k % 2) {
        kick(step, k, pose.speed, lean, landed, ride.roll < 0 ? -1 : 1, kindUnder(bike));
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
  const GN = {};
  const grd = {
    rocked: true,
    y: 0, pitch: 0, roll: 0, yaw: 0, air: 0, s: -1, d: 0, stunt: 0, whip: 0,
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
        id: -1, k: bikes.length, name: '', on: false, seen: 0, dist: 0, yaw: 0, steer: 0, x: 0, y: 0, z: 0, hx: 1, hz: 0, vx: 0, vy: 0, vz: 0, at: 0, down: false, air: false, off: 0,
      };
      bikes.push(build({
        slot: -1, element: `guest-${n}`, number: 0, name: '', livery: GUEST_LIVERIES[n % GUEST_LIVERIES.length],
      }));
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
    /* both at once is a hand off, or a foot if the bike is over on its side
     * (ride.js, where it is sent) */
    const trick = (pose.ride & 0xC0) === 0xC0;
    g.down = Boolean(pose.ride & 0x80) && !trick;
    grd.y = pose.py;
    grd.pitch = GE.z;
    grd.roll = -GE.x;
    grd.air = g.air ? 0.5 : 0;
    g.kind = trick ? g.kind || (Math.abs(GE.x) > 0.2 ? -1 : 1) : 0;
    g.off += (g.kind - g.off) * (fresh || !(dt > 0) ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 11));
    grd.stunt = Math.abs(g.off) > 0.01 ? g.off : 0;
    /* (a whip lays the bike over the other way) */
    grd.whip = g.air ? -grd.roll / 0.72 : 0;
    /* THE WIRE says that they fell and not how: the rest is worked out here,
     * from the way they were going */
    if (g.down && !g.fell) {
      const v = Math.sqrt(g.vx * g.vx + g.vz * g.vz);
      g.fell = {
        v, vy: g.vy, turn: 0, over: 0, dug: true, ms: 1e6, from: now, at: {
          x: pose.px, y: pose.py, z: pose.pz, hx, hz, s: -1, d: 0, v, pitch: GE.z, roll: -GE.x, yaw: 0, air: 0, steer: g.steer,
        },
      };
    } else if (!g.down) {
      g.fell = null;
    }
    grd.fell = g.fell;
    grd.down = g.down ? Math.max(1, g.fell.ms - (now - g.fell.from)) : 0;
    /* where on the trail that is, so their springs work on the same stones */
    const on = !g.air && !g.down && light.near && light.near(pose.px, pose.pz, GN);
    grd.s = on ? GN.s : -1;
    grd.d = on ? GN.d : 0;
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
   * air or 0 for not there, where it is, two of its three axes, the bars, the
   * wheels' roll and what its springs and its rider were at. While one plays, the pack's
   * own bikes are left where the film puts them, and the dust is the film's.
   */
  const FILM_STRIDE = 12 + KEEPS.length;
  const FILM_MOST = own + GUESTS;
  /* And after them the one who is off their bike: which, from 1, and their
   * joints. One at a time: a second is drawn sitting on theirs. */
  const FILM_MORE = 1 + BODY_N * 3;
  const FELL_AT = FILM_MOST * FILM_STRIDE;
  const LAID = new Float64Array(BODY_N * 3);
  let filming = false;
  let dustAt = -1;
  const near = {
    k: -1, d: 0, v: 0, air: false,
  };
  function filmSave(out, at) {
    const f = at + FELL_AT;
    const k0 = bikes.findIndex((b, k) => k < FILM_MOST && b.on && b.fell);
    out[f] = k0 + 1;
    if (k0 >= 0) {
      /* in the bike's own frame, so that both are read off one matrix */
      out.set(bikes[k0].tumble.joints, f + 1);
    }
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
      out[o + 10] = bike.steer;
      out[o + 11] = bike.roll;
      for (let j = 0; j < KEEPS.length; j += 1) {
        out[o + 12 + j] = bike.springs[KEEPS[j]];
      }
    }
  }
  const AX = new THREE.Vector3();
  const AY = new THREE.Vector3();
  const AZ = new THREE.Vector3();
  function filmShow(D, a, b, u, t, eye) {
    const puff = Math.floor(t / DUST_EVERY);
    const puffs = puff !== dustAt && dustAt >= 0;
    dustAt = puff;
    near.k = -1;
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
      const p = bike.springs;
      for (let j = 0; j < KEEPS.length; j += 1) {
        p[KEEPS[j]] = at(12 + j);
      }
      let turn = D[e + 11] - D[o + 11];
      turn -= Math.round(turn / TAU) * TAU;
      const v = went < 2 ? went / Math.max(0.004, filmGap / 1000) : 0;
      drape(p, v, t);
      const lies = D[a + FELL_AT] === k + 1;
      if (lies) {
        const both = D[b + FELL_AT] === k + 1 ? w : 0;
        for (let j = 0; j < LAID.length; j += 1) {
          const f = a + FELL_AT + 1 + j;
          LAID[j] = D[f] + (D[b + FELL_AT + 1 + j] - D[f]) * both;
        }
      }
      bike.mesh.skeleton.set(p, at(10), D[o + 11] + turn * w, lies ? LAID : null);
      const ex = bike.x - eye[0];
      const ey = bike.y - eye[1];
      const ez = bike.z - eye[2];
      const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (d < near.d) {
        near.k = k;
        near.d = d;
        near.v = v;
        near.air = bike.air > 0;
      }
      const landed = bike.wasAir > 0 && bike.air === 0 && went < 2;
      bike.wasAir = bike.air;
      if ((puffs || landed) && v > 3 && bike.air === 0) {
        const lean = Math.min(1, Math.abs(AZ.y) * 1.4);
        if (landed || lean > 0.35 || puff % 2 === k % 2) {
          kick(landed ? t : puff * DUST_EVERY, k, v, lean, landed, AZ.y < 0 ? -1 : 1, kindUnder(bike));
        }
      }
    }
    dust.draw(t, bikes[threw]);
    return near;
  }
  let filmGap = 16;

  return {
    group,
    bikes,
    FILM_STRIDE,
    FILM_MOST,
    FILM_MORE,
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
      inside(false);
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
    /* the ground and what stands on it, for whoever comes off */
    fallOn(floor, near1) {
      floorAt = floor;
      around = near1;
    },
    fallen,
    ghostReady,
    dress,
    wear: (number) => kit.wear(number),
    call,
    callOver,
    stageOn,
    stageGo,
    stageOff,
    /* what lights a material made after the map was lit */
    wearWith(f) {
      wear = f;
    },
    kits: KITS,
    kitColours,
    ghostPut,
    ghostTint,
    grubby: (k) => kit.grubby(k),
    ghostHide,
    hide,
    inside,
    playerBike: own - 1,
    friendOut,
    /* what a bike's springs and cranks are at, for what it sounds of */
    springsOf: (k) => bikes[k].springs,
    under: (k) => kindUnder(bikes[k]),
    solo(k) {
      soloK = k;
    },
    clear() {
      dust.clear();
      lastStep = -1;
    },
    gapAt,
    lit: (u) => dust.lit(u),
    dust: dust.material,
    stats() {
      return { riders: bikes.length, meshes: bikes.length + 1, triangles: kit.triangles * bikes.length };
    },
    dispose() {
      kit.dispose();
      for (const m of owned.materials) {
        m.dispose();
      }
      dust.dispose();
      group.clear();
    },
  };
}
