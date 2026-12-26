/*
 * carmodel.js: a car, as a driver feels one. Pure: no Three.js, no DOM, no
 * clock of its own and nothing allocated on a step, so a check drives it in
 * Node (scripts/car-check.js) and a page drives a dozen of them at once.
 *
 * THIS IS NOT THE PLANT. The quad's plant is held where it stands while a
 * pilot drives, and nothing here reaches it, so nothing here touches the
 * flight's determinism.
 *
 * WHAT IS MODELLED, and why each part is here: a drift is what is left when
 * all of them are, and none of it is an animation.
 *
 *   FOUR TYRES, each with its own spin. What a tyre gives is one force, set
 *   against the way its contact patch slips over the road, along and across
 *   together. So a rear tyre lit up by the engine has little left to hold the
 *   tail with, which is the throttle steering a slide, and a front one turned
 *   down the road the car is going pulls it there. More load gives more grip,
 *   but not in proportion, so weight moved off an axle is grip lost overall.
 *   THE BODY on four springs, pitching, rolling and rising on them: lift off
 *   and the nose goes down and the front bites, flick the car and it rolls
 *   back over the other way with everything it was thrown with.
 *   THE DRIVE LINE: an engine with a torque curve and inertia of its own, a
 *   clutch that slips when it is asked for more than it holds, a gearbox, and
 *   a differential, open, limited or welded. A clutch kick is the engine's
 *   spin let into the back wheels at once, because that is what it is.
 *   THE STEERING, with a front axle that turns itself toward where it is
 *   going (caster), as fast as a driver letting the wheel run through their
 *   hands lets it. That is how a real slide is caught, and `aids.steer` is
 *   how much of it a pad or a keyboard is given.
 *
 * THE FRAME is the maps': metres, x and z the ground, y up. A heading is
 * (hx, hz) and the right of it is (-hz, hx), as src/maps/built/cars.js draws
 * a car. RIGHT IS POSITIVE for everything with a side: steer, yaw rate, side
 * force, the slip of the body, roll (leaning out of a left hander). In the
 * body: u is forward, v to the right.
 *
 *   new CarModel(spec, { ground(x, z, out) })
 *     ground answers per wheel: out.y, the normal nx ny nz, grip (1 is dry
 *     tarmac), rough (0 to 1, m of chatter in hundredths), drag (m/s2 a
 *     loose surface takes), kind (a word, for the caller). `out` comes with
 *     those of flat tarmac at 0, so a flat map writes nothing.
 *   reset({ x, z, hx, hz, speed, gear })
 *   step(dt, input)  a fixed step, CAR_STEP; good to twice that
 *     input: throttle, brake, hand, clutch 0 to 1; steer -1 to 1; shift -1,
 *     0 or 1, acted on once each time it leaves 0; rim, for a driver with a
 *     real steering wheel, how far it is turned in radians, right positive,
 *     which the front wheels then follow and `steer` is not read. gear, for
 *     a real gate of a gearbox: the gear the lever is in, 0 out of all of
 *     them, null for none; most, for hands that hold an angle themselves, the
 *     slip past which the help winds the wheels on against it (steerMost)
 *   push(jx, jz, px, pz)  an impulse, N s, at a point of the world: a wall
 *     or another car
 *
 * WHAT A STEERING WHEEL FEELS is `rim`, N m on it, right positive, and
 * `rimK`, how that changes for each radian it is turned, which is what lets
 * a wheel be answered between two frames. See feel().
 *
 * SETTABLE at any time: aids { abs, tc, esc, steer } each 0 to 1, and `even`
 * for whoever steers with a stick (hands), `auto`
 * (the gearbox changes for itself), `tow` (what is left of the air ahead,
 * 1 in the clear).
 *
 * WHAT A SPEC MAY SAY AND NEED NOT. Each is off where the spec is silent, and
 * such a car drives to the last digit as it did before there was any of it:
 *   relax            m a tyre rolls before it holds sideways, at rest's weight
 *   rcF, rcR         how high each axle's roll centre is, m
 *   antiDive, antiLift, antiSquat   shares of the weight the arms take
 *   tyreK, tyreC, hubF, hubR        a tyre's spring N/m and damper, and what
 *                    a wheel weighs, kg: all four or none
 *   dampKnee, dampFast   m/s past which a damper gives, and to what share
 *   aeroF, aeroR     share more downforce for each m an axle sits lower
 *   diff.coast       the differential's lock with the engine holding back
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

export const CAR_STEP = 1 / 480;
const G = 9.81;
const RHO = 1.22;
const RAD_RPM = 60 / (2 * Math.PI);

/* Under this speed, m/s, a slip is measured against it and not the car's
 * own, so a car at rest is held by its tyres and does not ring. */
const V_SLIP = 2.2;
/* Under this, rad/s, a brake holds a wheel as treacle would. */
const W_HOLD = 1.2;
/* how far a tyre is pressed before its rim is on the road, m */
const RIM = 0.09;

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/*
 * What a tyre gives of its best at a slip of `q` peaks: up to its best at
 * one along a curve that leaves at half as steep again as a straight line to
 * it, then down to `floor`, half of the way in `fade` peaks more.
 */
export function gripOf(q, floor, fade) {
  if (q <= 1) {
    return q * (1.5 - 0.5 * q * q);
  }
  const e = (q - 1) / fade;
  return 1 - (1 - floor) * (e * e) / (1 + e * e);
}

/* The torque curve, straight between its points: [rpm, N m]. */
function curveAt(C, rpm) {
  const n = C.length;
  if (rpm <= C[0][0]) {
    return C[0][1];
  }
  for (let i = 1; i < n; i += 1) {
    if (rpm < C[i][0]) {
      const a = C[i - 1];
      const b = C[i];
      return a[1] + ((b[1] - a[1]) * (rpm - a[0])) / (b[0] - a[0]);
    }
  }
  return C[n - 1][1];
}

const NO_BOOST = {
  from: 0, full: 1, rise: 1, share: 0,
};

/* All of a stick, of the slip the front tyres hold most at. */
const EVEN = 1.12;

export class CarModel {
  constructor(spec, world = {}) {
    this.world = world;
    this.wheels = [];
    for (let i = 0; i < 4; i += 1) {
      this.wheels.push({
        /* where it is on the car, forward and right */
        ax: 0, ay: 0, front: i < 2, right: i % 2 === 1,
        /* on the ground, the world's */
        x: 0, y: 0, z: 0, kind: 'tarmac', grip: 1, rough: 0,
        /* what its own heat leaves of its grip, whose game has tyres that
         * have any (../game/gt/tyres.js) */
        warm: 1,
        /* and what is left of its brake's bite (../game/gt/wear.js) */
        bite: 1,
        steer: 0, omega: 0, spin: 0, load: 0, comp: 0,
        /* the slip, along and across, in shares of the road speed; how many
         * peaks of it; and the speed the rubber slides over the road, m/s */
        slipR: 0, slipA: 0, slide: 0, speed: 0, push: 0,
        fx: 0, fy: 0,
        /* and what step() works out for itself on the way. Every one of them
         * is here from the start, and a number from the start: a field that
         * comes later, or was once nothing at all, has every number written to
         * it made a new thing for the collector to pick up */
        gy: NaN, rise: 0, nx: 0, nz: 0, cos: 1, sin: 0, along: 0, fxNow: 0, stiff: 0, most: 0, brake: 0, hot: 0,
        /* what the car leans on it with, N; how high the wheel is and how fast
         * it moves, for a car whose wheels are things of their own; and the
         * slip its carcass has taken up, for a tyre that has to roll for it */
        sus: 0, hub: NaN, vHub: 0, vb: NaN, lag: 0,
      });
    }
    this.out = {
      y: 0, nx: 0, ny: 1, nz: 0, grip: 1, rough: 0, drag: 0, kind: 'tarmac',
    };
    this.aids = {
      abs: 0, tc: 0, esc: 0, steer: 1,
    };
    this.auto = true;
    this.tow = 1;
    this.shifts = 0;
    this.driveT = 0;
    this.setSpec(spec);
    this.reset({});
  }

  setSpec(spec) {
    this.spec = spec;
    const s = spec;
    /* the front pair's share of the pedal: the car's own, until its driver
     * sets another */
    this.bias = s.bias;
    const a = s.wheelbase * (1 - s.frontShare);
    const b = s.wheelbase * s.frontShare;
    this.a = a;
    this.b = b;
    for (let i = 0; i < 4; i += 1) {
      const w = this.wheels[i];
      w.ax = w.front ? a : -b;
      w.ay = (w.right ? 0.5 : -0.5) * (w.front ? s.trackF : s.trackR);
    }
    /* what each corner carries at rest, and how far its spring is pressed */
    this.restF = (s.mass * G * s.frontShare) / 2;
    this.restR = (s.mass * G * (1 - s.frontShare)) / 2;
    /* ground with more than one level has to know how high its car is */
    if (this.world.ground && this.world.ground.of) {
      this.world.ground.of(this);
    }
    if (s.aids) {
      Object.assign(this.aids, s.aids);
    }
    /* The blower's numbers, here and not looked up through the spec in step():
     * half the cars have none, and the browser's compiler could take that
     * look up for one it knew nothing of, throw step() away and make it again,
     * over and over, at seven times the time for every car in the race. */
    const t = s.boost || NO_BOOST;
    this.bFrom = t.from;
    this.bOver = t.full - t.from;
    this.bRise = t.rise;
    this.bShare = t.share;
  }

  reset({
    x = 0, z = 0, hx = 1, hz = 0, speed = 0, gear = 0,
  } = {}) {
    const s = this.spec;
    const h = Math.sqrt(hx * hx + hz * hz) || 1;
    this.x = x;
    this.z = z;
    this.hx = hx / h;
    this.hz = hz / h;
    this.vx = this.hx * speed;
    this.vz = this.hz * speed;
    this.yawRate = 0;
    /* the body: how far over the ground under it than at rest, nose up,
     * right side down, and their rates */
    this.heave = 0;
    this.pitch = 0;
    this.roll = 0;
    this.vHeave = 0;
    this.vPitch = 0;
    this.vRoll = 0;
    const o = this.ask(x, z);
    this.y = o.y;
    /* on the slope it stands on */
    this.pitch = -(o.nx * this.hx + o.nz * this.hz) / o.ny;
    this.roll = (-o.nx * this.hz + o.nz * this.hx) / o.ny;
    /* and going along it, not off the end of it */
    this.vHeave = this.pitch * speed;
    this.steerAt = 0;
    this.rim = 0;
    this.rimK = 0;
    this.gear = gear || (speed > 1 ? this.gearFor(speed) : 1);
    this.shiftT = 0;
    this.shiftTo = 0;
    this.wasShift = 0;
    this.cut = 0;
    this.boost = 0;
    this.blow = 0;
    this.limitT = 0;
    this.clutchAt = 1;
    this.throttleAt = 0;
    this.tcCut = 0;
    this.holdT = 0;
    this.u = speed;
    this.v = 0;
    this.slip = 0;
    this.speed = speed;
    this.accX = 0;
    this.accY = 0;
    /* the side force a balance on the back tyres means, over the mass */
    this.held = 0;
    this.eased = 0;
    /* the side force of each axle and the push along, a step ago */
    this.sideF = 0;
    this.sideR = 0;
    this.shove = 0;
    this.air = false;
    if (this.tumble) {
      this.tumble.reset();
    }
    for (const w of this.wheels) {
      w.omega = speed / s.tyreR;
      w.spin = 0;
      w.load = w.front ? this.restF : this.restR;
      w.comp = 0;
      w.gy = NaN;
      w.rise = 0;
      w.sus = w.load;
      w.hub = NaN;
      w.vHub = 0;
      w.vb = NaN;
      w.lag = 0;
      w.push = 0;
      w.fx = 0;
      w.fy = 0;
      w.slipR = 0;
      w.slipA = 0;
      w.slide = 0;
      w.speed = 0;
      w.steer = 0;
    }
    this.wEngine = Math.max(s.idle / RAD_RPM, (speed / s.tyreR) * this.ratio());
    this.rpm = this.wEngine * RAD_RPM;
  }

  ask(x, z) {
    const o = this.out;
    o.y = 0;
    o.nx = 0;
    o.ny = 1;
    o.nz = 0;
    o.grip = 1;
    o.rough = 0;
    o.drag = 0;
    o.kind = 'tarmac';
    if (this.world.ground) {
      this.world.ground(x, z, o);
    }
    return o;
  }

  /* Engine turns to a wheel's one, in this gear: reverse is -1, 0 neutral. */
  ratio(gear = this.gear) {
    const s = this.spec;
    if (gear === 0) {
      return 0;
    }
    return (gear < 0 ? -s.reverse : s.gears[gear - 1]) * s.final;
  }

  /* The gear that has the engine in the middle of its work at `v`. */
  gearFor(v) {
    const s = this.spec;
    for (let g = 1; g <= s.gears.length; g += 1) {
      if ((v / s.tyreR) * this.ratio(g) * RAD_RPM < s.redline * 0.8) {
        return g;
      }
    }
    return s.gears.length;
  }

  shift(to) {
    const top = this.spec.gears.length;
    const g = to < -1 ? -1 : (to > top ? top : to);
    if (g === this.gear || this.shiftT > 0) {
      return false;
    }
    this.shiftTo = g;
    this.shiftT = this.spec.shiftTime;
    this.shifts = (this.shifts || 0) + 1;
    return true;
  }

  /* An impulse at a point of the world, `up` m over the road where that is
   * known: over the car's middle it leans the car away, under it trips it. */
  push(jx, jz, px, pz, up) {
    const m = this.spec.mass;
    this.vx += jx / m;
    this.vz += jz / m;
    const rx = px - this.x;
    const rz = pz - this.z;
    /* about the middle, right positive: the arm forward times the push to
     * the right less the arm to the right times the push forward */
    const ax = rx * this.hx + rz * this.hz;
    const ay = -rx * this.hz + rz * this.hx;
    const fx = jx * this.hx + jz * this.hz;
    const fy = -jx * this.hz + jz * this.hx;
    this.yawRate += (ax * fy - ay * fx) / this.spec.inertia;
    if (up !== undefined) {
      const arm = up - this.spec.cg;
      this.vPitch -= (arm * fx) / this.spec.inertiaP;
      this.vRoll += (arm * fy) / this.spec.inertiaR;
    }
  }

  /*
   * THE HANDS. What is asked for is an angle of the front wheels, and what
   * limits it is how fast hands and rack move. With help, the ask is made
   * off the way the front axle is really going and not off straight ahead:
   * let go and the wheels run round to it, as they do in a real car, and the
   * slide is damped as a driver's hands damp it.
   */
  hands(dt, input, u, v, r) {
    const steer = clamp(input.steer || 0, -1, 1);
    const hand = clamp(input.hand || 0, 0, 1);
    const s = this.spec;
    const k = this.aids.steer;
    const lock = s.lock;
    if (typeof input.rim === 'number') {
      /* a wheel in the driver's hands is the wheels' own: no help, and no
       * hurry but its own. The rate is what a rack stands. */
      const want = clamp(input.rim / this.rack(), -lock, lock);
      const most = 40 * dt;
      this.steerAt += clamp(want - this.steerAt, -most, most);
      this.point();
      return;
    }
    const vf = v + r * this.a;
    let want = steer * lock;
    const speed = Math.sqrt(u * u + v * v);
    if (k > 0 && u > 0.5) {
      const go = Math.atan2(vf, Math.max(u, 1.5));
      /* how much more than the path's own the body is turning: the rate the
       * slide's angle grows at. The path's from what the back tyres hold
       * and where they are on the car, because the front's answer to these
       * very hands and would chase its own tail */
      const path = speed > 3 ? this.held / speed : r;
      const on = clamp((speed - 2) / 5, 0, 1);
      const reach = s.steerSlow + (s.steerFast - s.steerSlow) * clamp((speed - 5) / 25, 0, 1);
      /* a driver throwing a car in, on the lever or on the wheel, does not
       * fight the turn they asked for: that is for the catch */
      const more = steer * r > 0 ? 1 - 0.45 * Math.abs(steer) : 1;
      const free = steer * reach + go * s.caster + (path - r) * s.steerDamp * more * (1 - 0.8 * hand);
      /* past the angle a slide can be held at, the help stops asking for
       * more of it and winds the wheels on against it */
      const most = input.most || s.steerMost;
      const past = this.slip > most ? this.slip - most : (this.slip < -most ? this.slip + most : 0);
      if (this.aids.even) {
        /* A STICK IS A SHARE OF WHAT THE FRONT TYRES HAVE. All of it is them a
         * little past their best, whatever the speed and wherever the axle is
         * going, and none of it is the wheels run round by the caster, as much
         * of that as there is help. As an angle it was all they had by six
         * tenths of the way, and twice that and more at the end of it: so most
         * of the stick did nothing, and the rest of it did everything. */
        const own = k * s.caster;
        /* (on grass what the back tyres hold is another number every step, and
         * the hands that listened to each of them shook the wheel by thirty
         * degrees, fifteen times a second) */
        this.eased += (path - this.eased) * (1 - Math.exp(-dt / 0.07));
        const share = go * (own + (1 - own) * Math.sqrt(Math.abs(steer))) + steer * s.peakF * EVEN;
        const calm = ((this.eased - r) * s.steerDamp * more * (1 - 0.8 * hand) + past * 2.5) * k;
        want += (share + calm - want) * on;
      } else {
        const helped = steer * reach * (1 - on) + (free + past * 2.5) * on;
        want += (helped - want) * k;
      }
    }
    want = clamp(want, -lock, lock);
    const rate = s.steerRate * dt;
    this.steerAt += clamp(want - this.steerAt, -rate, rate);
    this.point();
  }

  /* Turns of the rim to one of the front wheels. */
  rack() {
    const s = this.spec;
    return (s.rim || 7.85) / s.lock;
  }

  point() {
    const s = this.spec;
    /* Ackermann, a little of it: the inside wheel turns further */
    const t = this.steerAt * s.ackermann * Math.abs(this.steerAt);
    this.wheels[0].steer = this.steerAt - t;
    this.wheels[1].steer = this.steerAt + t;
  }

  /*
   * WHAT THE RIM FEELS, from the same forces the car is moved by.
   *
   * Each front wheel turns about a leaning axis that meets the road ahead of
   * where the tyre stands on it. Its side force therefore pulls it back
   * straight to the way it is GOING, by two arms:
   *   the caster's, `trail`, which is the suspension's and always there. It
   *   is what spins the rim through a driver's hands into the slide;
   *   the tyre's own, `tyreTrail`, because a rolling tyre is pressed most at
   *   the back of its patch. It is all there in a small slip and gone just
   *   as the tyre gives its best, so the rim goes light in the hands a
   *   moment before the front lets go. That is how a driver knows.
   * Beside them: what pushes a wheel back or forward has the arm `scrub`,
   * which a brake on both wheels cancels out and one wheel on a kerb does
   * not; the weight on the leaning axis brings it home at a walk; and a bump
   * is a push back too.
   * All of it goes through the rack, and through the car's own help, which
   * is `boostRack`, the share that is left for the hands.
   */
  feel() {
    const s = this.spec;
    const trail = s.trail === undefined ? 0.03 : s.trail;
    const own = s.tyreTrail === undefined ? 0.035 : s.tyreTrail;
    const scrub = s.scrub === undefined ? 0.02 : s.scrub;
    let k = 0;
    let stiff = 0;
    for (let i = 0; i < 2; i += 1) {
      const w = this.wheels[i];
      const m = w.push;
      const arm = trail + own * clamp(1 - m / 1.12, -0.05, 1);
      k -= w.fy * arm;
      const knock = -w.load * clamp(w.rise / Math.max(Math.abs(this.u), 3), -0.35, 0.35);
      k += (w.right ? -1 : 1) * (w.fx + knock) * scrub;
      k -= w.load * scrub * 0.22 * w.sin;
      if (m < 1 && this.speed > 1) {
        stiff += (w.most * 1.5 * (1 - m) * arm) / s.peakF;
      }
    }
    const n = this.rack();
    const left = s.boostRack === undefined ? 0.25 : s.boostRack;
    this.rim = (k / n) * left;
    /* how the pull changes with the rim, for a wheel to go by until the next
     * picture. A tyre that has to roll before it holds has given only a part
     * of its answer in the hundredth of a second that is */
    const rolled = this.speed * 0.012;
    this.rimK = (-stiff / (n * n)) * left * (s.relax ? rolled / (rolled + s.relax) : 1);
  }

  /* A damper, N, at `v` m/s of its wheel up to the car. A racing one is
   * stiff while the body moves, which is slow, and gives past `dampKnee`,
   * which only a kerb or a bump can ask of it. */
  damp(v, c) {
    const s = this.spec;
    if (s.dampKnee === undefined) {
      return c * v;
    }
    const a = Math.abs(v);
    const f = a < s.dampKnee ? c * a : c * (s.dampKnee + (a - s.dampKnee) * s.dampFast);
    return v < 0 ? -f : f;
  }

  /* THE GEARBOX: a change takes shiftTime with the drive cut, and on its own
   * it changes by the road's speed and not by the wheels', so a slide is held
   * in the gear it was thrown in with. */
  box(dt, input) {
    const s = this.spec;
    const ask = input.shift || 0;
    if (ask !== 0 && this.wasShift === 0) {
      this.holdT = 1.6;
      this.shift(this.gear + (ask > 0 ? 1 : -1));
    }
    this.wasShift = ask;
    if (typeof input.gear === 'number') {
      /* a lever in a gate: the car is in the gear it is in, and in none on
       * the way between two */
      const g = clamp(input.gear, -1, s.gears.length);
      this.shiftT = 0;
      if (g !== this.gear) {
        this.gear = g;
        this.shiftTo = g;
        this.shifts = (this.shifts || 0) + (g !== 0 ? 1 : 0);
      }
      return;
    }
    if (this.holdT > 0) {
      this.holdT -= dt;
    }
    if (this.shiftT > 0) {
      this.shiftT -= dt;
      if (this.shiftT <= 0) {
        this.gear = this.shiftTo;
        this.shiftT = 0;
      }
      return;
    }
    if (!this.auto || this.gear < 1 || this.holdT > 0) {
      return;
    }
    const top = s.gears.length;
    const wheel = Math.abs(this.u) / s.tyreR;
    const road = Math.sqrt(this.u * this.u + this.v * this.v) / s.tyreR;
    const here = road * this.ratio() * RAD_RPM;
    if (this.gear < top) {
      const next = road * this.ratio(this.gear + 1) * RAD_RPM;
      const spun = this.limitT > 0.22 && next > s.redline * 0.46;
      if (here > s.redline * 0.93 || (spun && this.throttleAt > 0.6)) {
        this.limitT = 0;
        this.shift(this.gear + 1);
        return;
      }
    }
    if (this.gear > 1) {
      const down = road * this.ratio(this.gear - 1) * RAD_RPM;
      const low = Math.abs(this.slip) > 0.25 ? s.redline * 0.56 : s.redline * 0.68;
      if (down < low && wheel >= 0) {
        this.shift(this.gear - 1);
      }
    }
  }

  /*
   * THE ARMS. A wheel is not held to the car by its spring alone: what it
   * pushes sideways or along goes through the arms, and where those point
   * says how much of the weight moves over them at once, before the body has
   * begun to lean. `rcF` and `rcR` are how high over the road each axle leans
   * about, m; `antiDive`, `antiLift` and `antiSquat` the shares of the weight
   * a brake or the engine throws that the arms take. With none of it a car is
   * a moment late into every bend, and dips and rolls like a boat.
   */
  arms(own) {
    const s = this.spec;
    const W = this.wheels;
    const t = (-this.shove * s.cg) / s.wheelbase / 2;
    const front = t > 0 ? t * (s.antiDive || 0) : 0;
    const back = t > 0 ? -t * (s.antiLift || 0) : -t * (s.antiSquat || 0);
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      const over = w.front ? (this.sideF * s.rcF) / s.trackF : (this.sideR * s.rcR) / s.trackR;
      const f = (w.right ? -over : over) + (w.front ? front : back);
      if (own) {
        w.sus += f;
      } else {
        w.load = Math.max(0, w.load + f);
      }
    }
  }

  /* THE WHEELS on their tyres, each solved for where its own two springs and
   * dampers will have it at the end of the step, or one this light would ring
   * at these step lengths. */
  hubs(dt) {
    const s = this.spec;
    const W = this.wheels;
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      const m = w.front ? s.hubF : s.hubR;
      const on = w.load > 0 ? 1 : 0;
      const kt = on * s.tyreK;
      const k = w.front ? s.springF : s.springR;
      const d = w.front ? s.dampF : s.dampR;
      const c = d + on * s.tyreC;
      const vb = this.vHeave + this.vPitch * w.ax - this.vRoll * w.ay;
      /* (the body does not stand still while the wheel is solved for: what it
       * gained in the step before it is gaining in this one, or a wheel on
       * its way over a crest would weigh half as much again as it does) */
      const gain = Number.isNaN(w.vb) ? 0 : vb - w.vb;
      w.vb = vb;
      const pull = w.load - w.sus - dt * (kt * (w.vHub - w.rise) + k * (w.vHub - vb)) + gain * (d + dt * k);
      w.vHub += (dt * pull) / (m + dt * c + dt * dt * (kt + k));
      w.hub += w.vHub * dt;
    }
  }

  step(dt, input) {
    if (this.tumble && this.tumble.on) {
      this.tumble.step(dt);
      return;
    }
    const s = this.spec;
    const W = this.wheels;
    const { hx, hz } = this;
    const rx = -hz;
    const rz = hx;
    const u = this.vx * hx + this.vz * hz;
    const v = this.vx * rx + this.vz * rz;
    const r = this.yawRate;
    this.u = u;
    this.v = v;
    const speed = Math.sqrt(u * u + v * v);
    this.speed = speed;
    this.slip = speed > 1 ? Math.atan2(v, Math.abs(u) > 0.01 || v !== 0 ? u : 1) : 0;

    this.box(dt, input);
    this.hands(dt, input, u, v, r);

    /* ---------------- the body on its springs, and the loads ---------- */
    const q = 0.5 * RHO * speed * speed;
    const face = speed > 0.1 ? (u * u) / (speed * speed) : 1;
    /* sideways a wing is a board: it drags more and holds down less */
    const cosA = Math.max(0, u) / Math.max(speed, 0.1);
    /* (a wing in somebody's wake holds less, by a share a car can say) */
    let downF = q * s.downF * (s.wake === undefined ? this.tow : 1 - (1 - this.tow) * s.wake) * cosA * cosA;
    let downR = q * s.downR * cosA * cosA;
    if (s.aeroF !== undefined) {
      /* and a floor that runs nearer the road pulls harder at it: the nose
       * goes down on the brakes and takes the balance forward with it, and
       * gives it back as the pedal comes up */
      downF *= clamp(1 + s.aeroF * (W[0].comp + W[1].comp) * 0.5, 0.7, 1.35);
      downR *= clamp(1 + s.aeroR * (W[2].comp + W[3].comp) * 0.5, 0.7, 1.35);
    }
    const own = s.tyreK > 0;
    const drag = q * s.cda * this.tow * (1 + 0.9 * (1 - face));
    let sumN = 0;
    let mPitch = 0;
    let mRoll = 0;
    let fX = 0;
    let fZ = 0;
    let under = 0;
    let loose = 0;
    let onGround = 0;
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      w.x = this.x + hx * w.ax + rx * w.ay;
      w.z = this.z + hz * w.ax + rz * w.ay;
      const o = this.ask(w.x, w.z);
      w.kind = o.kind;
      w.grip = o.grip * w.warm;
      w.rough = o.rough;
      const chat = o.rough > 0 ? o.rough * 0.01 * Math.sin((w.x * 7.3 + w.z * 5.1)) : 0;
      const gy = o.y + chat;
      under += gy * 0.25;
      const corner = this.y + this.pitch * w.ax - this.roll * w.ay;
      let comp = gy - corner;
      let rise = Number.isNaN(w.gy) ? 0 : (gy - w.gy) / dt;
      w.gy = gy;
      /* a step in the ground is not a wall, so what it can throw a wheel at is
       * held: past the hill's own slope, which is no step. Held on its own,
       * the dampers of a car going fast down a steep one pushed it up off
       * the road. */
      const hill = -(o.nx * this.vx + o.nz * this.vz) / o.ny;
      rise = clamp(rise, hill - 3, hill + 3);
      w.rise = rise;
      const vb = this.vHeave + this.vPitch * w.ax - this.vRoll * w.ay;
      let vc = rise - vb;
      const k = w.front ? s.springF : s.springR;
      const c = w.front ? s.dampF : s.dampR;
      const rest = w.front ? this.restF : this.restR;
      if (own) {
        /* the wheel is a weight of its own between two springs: the tyre's
         * under it and the car's over it */
        if (Number.isNaN(w.hub)) {
          w.hub = gy;
        }
        comp = w.hub - corner;
        vc = w.vHub - vb;
      }
      let load = rest + k * comp + this.damp(vc, c);
      /* the bump stop, and the wheel hanging */
      if (comp > s.travel) {
        /* (a car with wheels of their own comes off its stops with a tenth of
         * what went into them, as rubber does: all of it back, off a roof, and
         * it was still bouncing metres high six seconds later) */
        load += k * 6 * (comp - s.travel) * (own && vc < 0 ? 0.1 : (own ? 1.4 : 1));
      }
      w.comp = comp;
      if (own) {
        w.sus = load;
        /* and past the tyre's own height it is the rim that takes it */
        const flat = Math.max(0, gy - w.hub - RIM);
        load = rest + s.tyreK * (gy - w.hub + flat * (w.vHub > rise ? -0.9 : 2)) + s.tyreC * (rise - w.vHub);
      }
      if (load < 0) {
        load = 0;
      }
      w.load = load;
      w.nx = o.nx;
      w.nz = o.nz;
      if (o.ny < 0.85) {
        /* no road is this steep: a bank, and somebody has gone into it. What
         * holds a car up there is a share more than its weight, and without
         * that share a bank threw a car higher than it had the speed for. */
        const all = 1 + (1 / o.ny - 1) * Math.min(1, (0.85 - o.ny) * 10);
        w.nx *= all;
        w.nz *= all;
      }
      loose += o.drag * load;
      if (load > 0) {
        onGround += 1;
      }
    }
    /* the bars across each axle: load moved from the wheel that hangs to the
     * one that is pressed */
    for (let i = 0; i < 4; i += 2) {
      const L = W[i];
      const R = W[i + 1];
      const bar = (i === 0 ? s.barF : s.barR) * (R.comp - L.comp);
      if (own) {
        R.sus += bar;
        L.sus -= bar;
        continue;
      }
      const f = clamp(bar, -R.load, L.load);
      R.load += f;
      L.load -= f;
      if (R.load < 0) {
        R.load = 0;
      }
      if (L.load < 0) {
        L.load = 0;
      }
    }
    if (s.rcF !== undefined) {
      this.arms(own);
    }
    if (own) {
      this.hubs(dt);
    }
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      const on = own ? w.sus : w.load;
      sumN += on;
      mPitch += on * w.ax;
      mRoll -= on * w.ay;
      fX += w.load * w.nx;
      fZ += w.load * w.nz;
    }
    this.air = onGround === 0;

    /* ---------------- the pedals and the engine ----------------------- */
    let throttle = clamp(input.throttle || 0, 0, 1);
    let brake = clamp(input.brake || 0, 0, 1);
    const hand = clamp(input.hand || 0, 0, 1);
    if (this.aids.tc > 0 && throttle > 0 && u > 1) {
      const over = Math.max(W[2].slipR, W[3].slipR) - 0.09;
      if (over > 0) {
        /* a little slip is trimmed by as much as the driver has asked for,
         * and a wheel that has let go altogether is shut down whatever they
         * asked for, or on loose ground it would never bite again */
        const tc = this.aids.tc * clamp(over / 0.12, 0, 1);
        throttle *= 1 - tc - (1 - tc) * clamp((over - 0.3) / 0.7, 0, 1);
      }
    }
    if (s.tcSide && this.aids.tc > 0 && u > 1) {
      /* And where the car's own numbers ask for it (a race car's do), on
       * what the back tyres are asked for in all: one leaning on a bend is
       * at its best long before it spins, and the power that puts it past
       * is the power that turns the car round. The more the car leans the
       * sooner it is cut, quickly in and slowly out, and the less aid the
       * more of a slide is let by first. */
      const A = W[2];
      const B = W[3];
      const push = (A.push * A.load + B.push * B.load) / (A.load + B.load + 1);
      const lean = Math.min(1, Math.abs(this.accY) / (G * 1.2));
      const let0 = 1.12 + s.tcSide * (1 - this.aids.tc) - 0.22 * lean;
      /* (straight on, and out of the gravel, the one above is all there is) */
      const cut = clamp((push - let0) / 0.3, 0, 1) * Math.min(1, lean * 2.4);
      this.tcCut += (cut - this.tcCut) * Math.min(1, dt * (cut > this.tcCut ? 40 : 5));
      throttle *= 1 - this.tcCut;
    }
    let yawBrake = 0;
    if (this.aids.esc > 0 && speed > 6) {
      const over = Math.abs(this.slip) - 0.07;
      if (over > 0) {
        const e = this.aids.esc * clamp(over / 0.2, 0, 1);
        throttle *= 1 - e;
        yawBrake = e * 0.5 * Math.sign(this.slip);
      }
    }
    this.throttleAt = throttle;
    const top = s.redline / RAD_RPM;
    const G0 = this.shiftT > 0 ? 0 : this.ratio();
    /* the clutch: the driver's foot, the hand brake's switch, and at a crawl
     * whatever keeps the engine turning */
    let hold = 1 - clamp(input.clutch || 0, 0, 1);
    if (hand > 0.1 || G0 === 0) {
      hold = 0;
    }
    const idleW = s.idle / RAD_RPM;
    /* from rest it is slipped: enough of it that the engine is held at the
     * revs the right foot asks for until the wheels have caught it up */
    const axleW = Math.abs(((W[2].omega + W[3].omega) / 2) * G0);
    const away = idleW * 1.15 + (s.launch / RAD_RPM - idleW * 1.15) * Math.sqrt(throttle);
    if (axleW < away) {
      hold *= throttle < 0.02 || brake > 0.5 ? clamp((axleW - idleW * 1.05) / (idleW * 0.4), 0, 1) : clamp((this.wEngine - away * 0.92) / (away * 0.16), 0, 1);
    }
    this.clutchAt = hold;

    const rpm = this.wEngine * RAD_RPM;
    if (this.cut > 0) {
      this.cut -= dt;
    }
    if (rpm > s.redline) {
      this.cut = 0.035;
      this.limitT += 0.035;
    } else if (rpm < s.redline * 0.9) {
      this.limitT = 0;
    }
    if (s.boost) {
      const feed = throttle * clamp((rpm - this.bFrom) / this.bOver, 0, 1);
      const was = this.boost;
      this.boost += (feed - this.boost) * Math.min(1, dt * (feed > this.boost ? this.bRise : 9));
      this.blow = was > 0.45 && throttle < 0.2 ? was : this.blow * (1 - 4 * dt);
    }
    let feed = this.cut > 0 || (this.shiftT > 0 && this.shiftTo > this.gear) ? 0 : throttle;
    if (this.shiftT > 0 && this.shiftTo < this.gear && this.shiftTo > 0) {
      /* the blip of a change down, up to what the next gear turns at */
      const next = (Math.abs(u) / s.tyreR) * Math.abs(this.ratio(this.shiftTo));
      feed = this.wEngine < Math.min(next, top * 0.95) ? 1 : 0;
    }
    const full = curveAt(s.torque, rpm) * (s.boost ? 1 - this.bShare * (1 - this.boost) : 1);
    const rub = s.friction + s.pumping * (rpm / s.redline) * (1 - feed);
    let tE = full * feed - rub;
    if (this.wEngine < idleW) {
      tE += (idleW - this.wEngine) * 4 + rub;
    }

    /* ---------------- each tyre's slip, and how it holds -------------- */
    const Rw = s.tyreR;
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      const ux = u - r * w.ay;
      const uy = v + r * w.ax;
      const c = Math.cos(w.steer);
      const n = Math.sin(w.steer);
      const along = ux * c + uy * n;
      const across = -ux * n + uy * c;
      const roll = w.omega * Rw;
      const ref = Math.max(Math.abs(along), Math.abs(roll), V_SLIP);
      const sx = (roll - along) / ref;
      let sy = -across / ref;
      const peakA = w.front ? s.peakF : s.peakR;
      w.slipA = sy;
      if (s.relax !== undefined) {
        /*
         * A tyre holds sideways by being bent sideways, and it has to roll a
         * part of a turn before it is: `relax` metres at the weight of a car
         * at rest, more under more, and next to nothing once it slides, when
         * there is nothing left to bend. Along the road it is as good as at
         * once. At a crawl it goes, or a parked car would sway on its tyres.
         */
        const va = Math.max(Math.abs(along), Math.abs(roll));
        const p = w.push;
        const left = p > 0.02 ? gripOf(p, s.floor, s.fade) / (1.5 * p) : 1;
        const len = s.relax * left * clamp(w.load / (s.mass * G * 0.25), 0.2, 2.2);
        const slow = va < 5 ? (va * va) / 25 : 1;
        w.lag += ((sy - w.lag) * dt) / ((len * slow) / Math.max(va, 0.5) + dt);
        sy = w.lag;
      }
      const qx = sx / s.peakX;
      const qy = sy / peakA;
      const m = Math.sqrt(qx * qx + qy * qy);
      const slide = Math.sqrt((roll - along) * (roll - along) + across * across);
      const base = (w.front ? s.gripF : s.gripR) * w.grip;
      const load0 = s.mass * G * 0.25;
      /* the share lost to being pressed hard */
      const mu = base * (1 - s.sensitivity * (w.load / load0 - 1));
      const most = Math.max(0.2 * base, mu) * w.load;
      const f = most * gripOf(m, s.floor, s.fade);
      /* which way: by the shares of each peak while it holds, straight
       * against the slide once it is only sliding */
      let dx;
      let dy;
      if (m > 1e-6) {
        const kx = qx / m;
        const ky = qy / m;
        const sm = Math.sqrt(sx * sx + sy * sy);
        const t = clamp((m - 1) / 3, 0, 1);
        dx = kx + (sx / sm - kx) * t;
        dy = ky + (sy / sm - ky) * t;
        const l = Math.sqrt(dx * dx + dy * dy) || 1;
        dx /= l;
        dy /= l;
      } else {
        dx = 0;
        dy = 0;
      }
      if (sx < 0 && s.stopX !== undefined) {
        /* a tyre being braked gives less along the road than the same one
         * does across it: the pads and the aid work it either side of its
         * best and not on it. Only a car whose own numbers say so (../car/
         * specs-gt3.js); a drift car's are as they were. */
        dx *= s.stopX;
      }
      w.cos = c;
      w.sin = n;
      w.along = along;
      w.fy = f * dy;
      w.fxNow = f * dx;
      /* how stiffly it answers its own spin: the force for each m/s of the
       * roll over the road, which the wheels' own sum below needs to be
       * solved with and not after, or a wheel this light would ring */
      const dv = roll - along;
      w.stiff = Math.abs(dv) > 0.02 ? (f * dx) / dv : (most * 1.5) / (s.peakX * ref);
      if (!(w.stiff >= 0)) {
        w.stiff = 0;
      }
      w.slipR = sx;
      w.slide = slide;
      w.push = m;
      w.most = most;
      w.speed = Math.sqrt(ux * ux + uy * uy);
      /* the brakes: the pedal's by its balance, the lever on the back pair,
       * eased off a wheel that is about to lock where the car has the aid */
      let bt = brake * s.brake * w.bite * (w.front ? this.bias : 1 - this.bias) * 0.5;
      if (this.aids.abs > 0 && sx < -0.09 && speed > 3) {
        bt *= 1 - this.aids.abs * clamp((-sx - 0.09) / 0.07, 0, 1);
      }
      if (yawBrake !== 0 && w.front && (w.right ? yawBrake > 0 : yawBrake < 0)) {
        bt += Math.abs(yawBrake) * s.brake * 0.6;
      }
      if (!w.front) {
        bt += hand * s.handbrake * 0.5;
      }
      w.brake = bt / Math.max(Math.abs(w.omega), W_HOLD);
      w.hot = (w.hot || 0) + (bt * Math.abs(w.omega) * 2.4e-6 - (w.hot || 0) * 0.28) * dt;
    }

    /* ---------------- the front pair, free ---------------------------- */
    for (let i = 0; i < 2; i += 1) {
      const w = W[i];
      const k = w.stiff * Rw;
      w.omega = (s.wheelI * w.omega + dt * k * w.along) / (s.wheelI + dt * (k * Rw + w.brake));
    }

    /*
     * THE DRIVEN PAIR, the engine and the clutch between them, solved at
     * once for where they all are at the end of the step: the clutch and the
     * differential hold what they can hold and slip at that when asked for
     * more, found by trying them held first.
     */
    const A = W[2];
    const B = W[3];
    const kA = A.stiff * Rw;
    const kB = B.stiff * Rw;
    const Iw = s.wheelI;
    const Je = s.engineI;
    const aA = Iw + dt * (kA * Rw + A.brake);
    const aB = Iw + dt * (kB * Rw + B.brake);
    const bA = Iw * A.omega + dt * kA * A.along;
    const bB = Iw * B.omega + dt * kB * B.along;
    const most = s.clutch * hold;
    let tc = 0;
    let wE = this.wEngine;
    let clutchHeld = most > 0;
    let diffT = 0;
    let diffHeld = true;
    let oA = A.omega;
    let oB = B.omega;
    const gg = G0;
    /*
     * Each is tried held, let slip when it is asked for more than it holds,
     * and tried held again if letting it slip would have had it drag the
     * wrong way, which the other one's letting go can bring about. What
     * drags the wrong way makes speed out of nothing. Six tries settle it;
     * if they have not, both are held, which can only ever lose energy.
     */
    let backC = false;
    let backD = false;
    for (let pass = 0; pass < 7; pass += 1) {
      if (pass === 6) {
        clutchHeld = most > 0;
        diffHeld = true;
      }
      /* the clutch locked: the engine's spin is the axle's */
      const j = clutchHeld ? Je * gg * gg : 0;
      const drive = clutchHeld ? gg * (Je * this.wEngine + dt * tE) : dt * tc * gg;
      if (diffHeld) {
        /* both wheels one: w = sum of everything on both */
        const o = (bA + bB + drive) / (aA + aB + j);
        oA = o;
        oB = o;
      } else {
        /* half the drive each, and the differential's own rub between them:
         * two equations in the two wheels */
        const m11 = aA + j / 4;
        const m22 = aB + j / 4;
        const m12 = j / 4;
        const y1 = bA + drive / 2 - dt * diffT;
        const y2 = bB + drive / 2 + dt * diffT;
        const det = m11 * m22 - m12 * m12;
        oA = (y1 * m22 - m12 * y2) / det;
        oB = (m11 * y2 - m12 * y1) / det;
      }
      const axle = (oA + oB) / 2;
      if (clutchHeld) {
        wE = axle * gg;
        tc = tE - (Je * (wE - this.wEngine)) / dt;
      } else {
        wE = this.wEngine + (dt * (tE - tc)) / Je;
      }
      if (pass === 6) {
        break;
      }
      let ok = true;
      if (clutchHeld && Math.abs(tc) > most && !backC) {
        tc = Math.sign(tc) * most;
        clutchHeld = false;
        ok = false;
      } else if (!clutchHeld && most > 0 && (wE - axle * gg) * tc < 0) {
        clutchHeld = true;
        backC = true;
        ok = false;
      }
      /* (ramps of their own for off the power, where a car has them) */
      const can = s.diff.preload + (tc * gg < 0 && s.diff.coast !== undefined ? s.diff.coast : s.diff.lock) * Math.abs(tc * gg);
      if (diffHeld && !backD) {
        /* what holding them together took, over an even split */
        const t = (bA + (clutchHeld ? dt * tc * gg : drive) / 2 - aA * oA) / dt;
        if (ok && Math.abs(t) > can) {
          diffT = Math.sign(t) * can;
          diffHeld = false;
          ok = false;
        }
      } else if (ok && !diffHeld && (oA - oB) * diffT < 0) {
        diffHeld = true;
        backD = true;
        ok = false;
      }
      if (ok) {
        break;
      }
    }
    A.omega = oA;
    B.omega = oB;
    this.wEngine = Math.max(wE, idleW * 0.5);
    this.rpm = this.wEngine * RAD_RPM;
    this.driveT = tc * gg;

    /* ---------------- what the tyres push the car with ---------------- */
    let bx = 0;
    let by = 0;
    let mz = 0;
    for (let i = 0; i < 4; i += 1) {
      const w = W[i];
      /* the force along at the spin the step ended with */
      let fx = w.stiff * (w.omega * Rw - w.along);
      let cap = (w.front ? s.gripF : s.gripR) * w.grip * w.load * 1.15;
      if (fx < 0 && s.stopX !== undefined) {
        /* (a car slowing hard has slowed by the end of the step, and what it
         * slid by at the start of it would say a part more than there is) */
        cap = w.most * s.stopX;
      }
      fx = clamp(fx, -cap, cap);
      w.fx = fx;
      const px = fx * w.cos - w.fy * w.sin;
      const py = fx * w.sin + w.fy * w.cos;
      bx += px;
      by += py;
      if (i === 1) {
        this.sideF = by;
      }
      mz += w.ax * py - w.ay * px;
      w.spin += w.omega * dt;
    }
    this.sideR = by - this.sideF;
    this.shove = bx;
    this.feel();
    /* the air, rolling, and loose ground */
    if (speed > 0.01) {
      const slow = drag + (s.rolling * sumN) + (loose / G) * Math.min(1, speed);
      const k = Math.min(slow / speed, (s.mass / dt) * 0.5);
      bx -= u * k;
      by -= v * k;
    }
    this.held = ((W[2].fy + W[3].fy) * s.wheelbase) / this.a / s.mass;
    this.accX = bx / s.mass;
    this.accY = by / s.mass;
    const wx = bx * hx + by * rx + fX;
    const wz = bx * hz + by * rz + fZ;
    this.vx += (wx / s.mass) * dt;
    this.vz += (wz / s.mass) * dt;
    this.yawRate += (mz / s.inertia) * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const da = this.yawRate * dt;
    const nx = hx - hz * da;
    const nz = hz + hx * da;
    const l = Math.sqrt(nx * nx + nz * nz);
    this.hx = nx / l;
    this.hz = nz / l;

    /* ---------------- the body: rise, pitch and roll ------------------ */
    const lift = sumN - s.mass * G - downF - downR;
    this.vHeave += (lift / (own ? s.mass - 2 * (s.hubF + s.hubR) : s.mass)) * dt;
    /* the tyres push at the road and the car is over it: nose up under
     * power, over to the outside in a corner */
    const P = mPitch + bx * s.cg - downF * this.a + downR * this.b;
    const Q = mRoll - by * s.cg;
    this.vPitch += (P / s.inertiaP) * dt;
    this.vRoll += (Q / s.inertiaR) * dt;
    this.y += this.vHeave * dt;
    this.heave = this.y - under;
    this.pitch += this.vPitch * dt;
    this.roll += this.vRoll * dt;
    if (this.tumble) {
      /* on its way over (./tumble.js): the springs let go of it here, and
       * have it back when it is down on its wheels */
      if (this.tumble.tips()) {
        this.tumble.take();
      }
      return;
    }
    if (this.roll > 0.5 || this.roll < -0.5) {
      this.roll = clamp(this.roll, -0.5, 0.5);
      this.vRoll *= -0.2;
    }
    if (this.pitch > 0.6 || this.pitch < -0.6) {
      this.pitch = clamp(this.pitch, -0.6, 0.6);
      this.vPitch *= -0.2;
    }
  }
}
