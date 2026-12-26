/*
 * shocks.js: what the bike's springs and the rider's body do over the
 * ground, as numbers for ./rig.js to stand the parts by. No browser in it.
 *
 * FOUR WEIGHTS ON SPRINGS. The frame rides on the fork and the shock, the
 * hips on the frame through the legs, the shoulders on the hips through the
 * back and on the bars through the arms, and each wheel follows the ground
 * by itself. The ground under a wheel is what a wheel that size can touch of
 * it, so a stone lifts it before its middle is there and a stair's edge is
 * rolled over. When the ground turns up under the bike everything above it
 * wants to keep going down, which is all a landing is, and a compression, a
 * roller and a kerb, so none of those is a case of its own here.
 *
 * WHERE THE RIDER WANTS TO BE is a set of places by what is going on: low and
 * back under the brakes, over the front to pedal, legs long before a landing,
 * upright while the bike lies over. They get there at a body's pace.
 *
 * IT IS FOR THE EYE. The bike's line, speed and height are ../../game/
 * ridemodel.js's and ./riders.js's and nothing here is read by either.
 *
 * Metres, seconds, radians. x to the nose, y up, z to the right, on the
 * bike's own ground line; every number is off the rest shape, which is the
 * bike with its rider stood on it on the level.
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

/* A 29 inch wheel, and the axles either side of the bottom bracket: a race
 * bike's short back end and long front. */
export const WHEEL_R = 0.37;
export const FRONT_X = 0.82;
export const REAR_X = -0.455;
/* The wheels' travel, and how much of it the rider's weight uses standing. */
export const TRAVEL_F = 0.2;
export const TRAVEL_R = 0.205;
export const SAG_F = 0.05;
export const SAG_R = 0.065;

const G = 9.81;
const STEP = 1 / 480;
/* kg: the frame with its cranks, the hips and legs, the back and head. */
const FRAME = 15;
const HIPS = 42;
const CHEST = 30;
const INERTIA = 4.2;
/* N/m, N s/m. The dampers let go past a speed, as real ones do, or a stone
 * would throw the frame as if there were none. */
const FORK_K = 8200;
const SHOCK_K = 10800;
const DAMP = 1050;
const DAMP_V = 0.75;
const LEG_K = 3300;
const LEG_C = 640;
const BACK_K = 3600;
const BACK_C = 420;
const ARM_K = 1500;
const ARM_C = 330;
/* How deep the legs and the arms fold and how far they reach. */
const FOLD = -0.34;
const REACH = 0.24;
const BOW = -0.16;
/* and from how much of the way there it gets hard. */
const SOFT = 0.35;
/* The fastest the frame comes back up: past this it would be a hop. */
const FLY = 0.9;
/* How quickly a wheel that has lost the ground drops back to it, m/s2. */
const DROP = 95;

/* The names of what comes out, in the order a film keeps them. */
export const KEEPS = [
  'heave', 'tilt', 'front', 'rear', 'hipX', 'hipY', 'hipZ', 'chestX', 'chestY', 'chestZ', 'twist', 'lookYaw', 'lookPitch', 'lookRoll', 'crank', 'knees', 'elbows', 'sway', 'roll2', 'hips',
];

/* how far the bike goes over under somebody sprinting, rad */
const ROCK = 0.13;

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const ease1 = (v, to, k) => v + (to - v) * Math.min(1, k);
const smooth = (t) => (t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t)));
const damped = (v) => (DAMP * v) / (1 + (v < 0 ? -v : v) / DAMP_V);

/* A wheel's rim at so far either side of the axle, metres under level. */
const TOUCH = [-0.22, -0.11, 0, 0.11, 0.22].map((x) => [x, WHEEL_R - Math.sqrt(WHEEL_R * WHEEL_R - x * x)]);
/*
 * How high a wheel stands with its axle at s, on ground `h(s)`: the highest
 * any of its rim is held.
 */
export function rolls(h, s) {
  let y = -Infinity;
  for (let i = 0; i < TOUCH.length; i += 1) {
    const q = h(s + TOUCH[i][0]) - TOUCH[i][1];
    y = q > y ? q : y;
  }
  return y;
}

/*
 * The ground under each wheel of a bike `s` down a course and `d` to the left
 * of its line, whose own ground line is at y and nosed up by `pitch`: into
 * out { front, rear }, metres over that line. The course's own ground and
 * not the smoothed one a bike is ridden on, so stairs are stairs here, with
 * what lies on it (real/relief.js).
 */
export function beneath(course, s, d, y, pitch, out) {
  const last = course.length - 0.01;
  const h = (q) => {
    const at = q < 0 ? 0 : (q > last ? last : q);
    return course.surf(at) + (course.riseAt ? course.riseAt(at, d) : 0) + (course.reliefAt ? course.reliefAt(at, d) : 0);
  };
  const up = Math.sin(pitch);
  const on = Math.cos(pitch);
  out.front = rolls(h, s + FRONT_X * on) - y - FRONT_X * up;
  out.rear = rolls(h, s + REAR_X * on) - y - REAR_X * up;
  return out;
}

/*
 * READY FOR A LIP: how far down on the bike a rider gets for the jump they are
 * coming to, 0 to 1, and -1 with none near. Down into the face of it and up
 * again before the wheel is off, whoever is riding, because that is how
 * anybody leaves the ground. `flights` are a course's, { a, b } in order.
 */
export function primed(flights, s, v) {
  for (let i = 0; i < flights.length; i += 1) {
    const f = flights[i];
    if (f.a >= s) {
      const t = (f.a - s) / Math.max(4, v);
      if (t > 0.75 || f.b - f.a < 3) {
        return -1;
      }
      return smooth((0.62 - t) / 0.24) * (1 - smooth((0.2 - t) / 0.14));
    }
  }
  return -1;
}

export class Shocks {
  constructor() {
    this.idle = 0;
    this.live = 0;
    this.rock = 0;
    this.kick = 0;
    this.free = 0;
    this.fist = 0;
    this.slap = 0;
    this.park = 0;
    this.foot = 0;
    this.lean = 1;
    for (const k of KEEPS) {
      this[k] = 0;
    }
    this.reset();
  }

  reset() {
    for (const k of KEEPS) {
      if (k !== 'crank') {
        this[k] = 0;
      }
    }
    this.rock = 0;
    this.kick = 0;
    this.free = 0;
    this.fist = 0;
    this.slap = 0;
    this.foot = 0;
    this.vHeave = 0;
    this.vTilt = 0;
    this.vFront = 0;
    this.vRear = 0;
    this.vHip = 0;
    this.vChest = 0;
    this.vCrank = 0;
    this.sHipX = 0;
    this.sHipZ = 0;
    this.sChestX = 0;
    this.sChestZ = 0;
    this.vy = 0;
    this.aloft = 0;
    this.calm = 1;
    this.high = 0;
    this.near = 0;
    this.owed = 0;
    this.fresh = true;
    this.left = 0;
  }

  /*
   * On by dt with the bike as `o` has it:
   *   v, vy     along the ground and up, m/s        ax   along, m/s2
   *   front, rear   how high each wheel's ground is over the bike's line
   *   air       wheels off the ground     down   metres to the ground, in it
   *   roll, yaw, pitch, steer   the drawn bike's, left and nose up positive
   *   bend      the way it is turning, 1/m, right positive
   *   ahead     and the way it will be in half a second
   *   brake, pedal, load   0 to 1    flip   how far round, rad
   *   at        how far down the trail, m, if it is known
   */
  go(dt, o) {
    if (this.fresh) {
      this.fresh = false;
      this.vy = o.vy;
      /* within a wheel's own reach here as below: a start at the edge of a
       * drop had the bike up in the air with its wheel, and climbing */
      this.front = o.air ? 0 : clamp(o.front, -0.5, 0.26);
      this.rear = o.air ? 0 : clamp(o.rear, -0.5, 0.26);
    }
    /* what the ground did to the bike's own way since the last time, given
     * to the springs over a few hundredths: a tyre and a rim give that much */
    this.owed += o.vy - this.vy;
    this.vy = o.vy;
    if (this.owed > 14 || this.owed < -14) {
      this.owed = 0;
    }
    this.left = Math.min(0.1, this.left + dt);
    if (this.left < STEP) {
      return;
    }

    /* WHERE THE BODY WOULD BE. A wheel over a hole hangs, and one that is
     * said to be half a wheel deep in the ground is at a hole's edge. */
    const air = o.air;
    const front = clamp(o.front, -0.5, 0.26);
    const rear = clamp(o.rear, -0.5, 0.26);
    const roll = clamp(o.roll, -1.1, 1.1);
    const roll1 = roll < 0 ? -roll : roll;
    const fast = clamp((o.v - 9) / 7, 0, 1);
    const brake = air ? 0 : o.brake;
    const pedal = air || this.calm < 0.4 || brake > 0.1 || roll1 > 0.3 ? 0 : o.pedal;
    this.sway += ((pedal ? clamp(1.25 - fast * 0.7, 0.5, 1) : 0) - this.sway) * Math.min(1, dt * 5);
    const low = clamp(o.load * 1.05 + (air ? 0.5 : 0.8) * roll1 + fast * (1 - this.sway) * 0.4 + brake * 0.3, 0, 1.15);
    /* coming down to land the legs go out to meet it, and going up they bring
     * the bike with them */
    /* A JUMP IS THREE THINGS: long off the lip, with the bike pushed away from
     * them; then the knees and the elbows fold and it comes up under them; and
     * the legs go out again to be long when the ground gets there. How soon
     * that is goes by how fast the ground is coming. */
    if (air) {
      const near = clamp((this.high - o.down) / Math.max(1e-4, dt), 0, 14);
      this.near += (near - this.near) * Math.min(1, dt * 20);
      this.aloft += dt;
    } else {
      this.near = 0;
      this.calm = this.aloft > 0.22 ? 0 : this.calm + dt;
      this.aloft = 0;
    }
    this.high = o.down;
    const meet = air && o.vy < 0 && this.near > 0.4 ? smooth(1.3 - o.down / (this.near * 0.34)) : 0;
    /* less of it by far for eyes that are in that helmet: the bars would come
     * up in front of the landing */
    const float = air ? smooth(this.aloft / 0.34) * (1 - meet) * (this.inside ? 0.35 : 1) : 0;
    const off = air ? (1 - smooth(this.aloft / 0.26)) * (1 - meet) : 0;
    const turned = o.flip ? 1 : 0;
    /* and the bike is brought level with the ground it comes down to: whoever
     * lands on the front wheel has the bars knocked back out of their hands */
    const match = turned ? 0 : meet * clamp((o.front - o.rear) / (FRONT_X - REAR_X), -0.28, 0.3);
    const steep = clamp(o.pitch, -0.75, 0.5);
    /* AND AT SPEED THEY GET DOWN: chest over the bars, elbows out, hips back */
    const tuck = air || this.calm < 0.5 ? 0 : clamp((o.v - 8) / 5, 0, 1) * (1 - this.sway) * (1 - clamp(roll1 * 1.6, 0, 1));
    const hard = this.sway * (this.inside ? 0.2 : 1);
    /* STOOD ON THE PEDALS the bike goes from side to side under them, away
     * from the foot that pushes, the shoulders come down over the bars and the
     * hips go up and down with the legs. With none of it a sprint was somebody
     * standing at a bus stop with their feet going round. */
    /* AND A JUMP IS NEVER DEAD STRAIGHT. With nobody asking for a whip the bike
     * still goes a little one way under them and comes back for the ground, a
     * knee out on that side and the hips over: one way on one jump and the
     * other on the next, more of it the longer they are up. */
    if (air && this.aloft <= dt * 1.5) {
      /* (by where the jump is, so the film of a run has it as it was) */
      this.lean = Math.sin(Math.floor((o.at || 0) / 8) * 2.4) > 0 ? 1 : -1;
    }
    const pose = air && !turned ? this.lean * smooth((this.aloft - 0.05) / 0.42) * (1 - 0.7 * smooth((this.aloft - 0.6) / 0.7)) * (1 - meet) * (1 - clamp((roll1 + (o.yaw < 0 ? -o.yaw : o.yaw)) * 3, 0, 1)) * (this.inside ? 0.25 : 1) : 0;
    /* AND NOBODY HOLDS STILL, on the straightest of trails: with level feet the
     * bike is let move under them, a little over to one side and back, the hips
     * go the other way and after them the shoulders, and the knees and the
     * elbows give and take. It was a statue on wheels from behind as soon as
     * the pedalling stopped. Less of it hard over in a bend, which is work
     * enough, and little for eyes that are in that helmet. */
    this.idle += dt;
    const w = this.idle;
    this.live = ease1(this.live, air || this.calm < 0.3 ? 0 : (1 - this.sway) * clamp((o.v - 2) / 7, 0, 1) * (1 - clamp(roll1 * 1.8, 0, 0.8)) * (1 - 0.5 * brake) * (this.inside ? 0.2 : 1), dt * 5);
    const loose = this.live * (0.62 * Math.sin(w * 3.7) + 0.38 * Math.sin(w * 6.9 + 1.7));
    const after = this.live * (0.62 * Math.sin(w * 3.7 - 0.9) + 0.38 * Math.sin(w * 6.9 + 0.6));
    const flex = this.live * (0.5 * Math.sin(w * 4.3 + 0.4) + 0.5 * Math.sin(w * 2.3));
    this.rock = air ? ease1(this.rock, 0.2 * pose, dt * 9) : -ROCK * hard * Math.sin(this.crank) + 0.13 * loose;
    this.kick = ease1(this.kick, 0.2 * pose, dt * 9);
    const find = air ? pose * 1.1 : (1 - this.sway) * clamp(o.v / 8, 0, 1) * (Math.sin(this.idle * 1.9) + 0.7 * Math.sin(this.idle * 3.7 + 1));
    /* HANDS OFF, OR A FOOT: it is as far out as the run says, sat up and back
     * with the arms wide, or over to the side the other foot is on */
    this.free = o.stunt > 0 ? smooth(o.stunt) : 0;
    /* over the line and pleased with it: one arm up, and sat up under it */
    this.fist = o.cheer > 0 ? smooth(o.cheer) : 0;
    /* a hand out to somebody at the tape, above nothing for the left one */
    this.slap = o.slap ? Math.sign(o.slap) * smooth(Math.abs(o.slap)) : 0;
    /* stood still with both feet on the ground */
    this.park = o.park > 0 ? smooth(o.park) : 0;
    if (o.stunt < 0) {
      this.foot = (this.foot ? this.foot > 0 : o.whip > 0) ? smooth(-o.stunt) : -smooth(-o.stunt);
    } else {
      this.foot = 0;
    }
    const hipX = -0.06 * tuck - 0.05 * low - 0.13 * brake + 0.05 * this.sway + steep * (air ? 0.2 : 0.36) - 0.17 * float + 0.02 * meet + 0.03 * off + 0.06 * this.free - 0.05 * this.fist;
    const hipY = -0.07 * tuck - 0.15 * low - 0.05 * brake + 0.06 * this.sway + 0.022 * hard * Math.cos(this.crank * 2) - 0.27 * float + 0.12 * meet + 0.15 * off - 0.1 * turned + 0.06 * this.free + 0.05 * flex;
    const chestX = 0.05 * tuck + 0.03 * low - 0.07 * brake + 0.09 * this.sway + steep * (air ? 0.14 : 0.24) + 0.02 * float - 0.03 * meet - 0.05 * turned - 0.2 * this.free - 0.24 * this.fist;
    const chestY = -0.12 * tuck - 0.17 * low - 0.03 * brake - 0.07 * this.sway - 0.3 * float + 0.1 * meet + 0.12 * off - 0.08 * turned + 0.2 * this.free + 0.16 * this.fist + 0.03 * flex + 0.03 * after;
    /* THE BIKE LEANS AND THE RIDER DOES NOT, or not as far: it is pushed down
     * under them into the corner, and they stay up over the tyres. So on the
     * bike, whose way up this is measured in, they are to the outside of it. In
     * the air it is the same, and a whip is the bike laid over under a rider
     * who goes straight on. */
    const stay = roll / (1 + 0.5 * roll1) + this.rock;
    const hipZ = -0.3 * stay + 0.022 * find + 0.07 * this.foot - 0.05 * after;
    const chestZ = -0.2 * stay + 0.03 * find + 0.055 * after;

    /* the ground, turned up under a corner taken fast, is heavier */
    const heavy = air ? 0 : clamp(1 / Math.max(0.45, Math.cos(roll)) - 1, 0, 1.2) * G * 0.8;
    const push = -(FRAME + HIPS + CHEST) * clamp(o.ax, -9, 6) * 0.62;
    let n = 0;
    while (this.left >= STEP) {
      this.left -= STEP;
      n += 1;
      const give = this.owed * 0.2;
      this.owed -= give;
      this.vHeave -= give;
      this.vHip -= give;
      this.vChest -= give;

      /* each wheel on its ground, or on its way back down to it */
      let f0 = this.front;
      let r0 = this.rear;
      if (air || this.front > front + 1e-4) {
        this.vFront -= DROP * STEP;
        this.front += this.vFront * STEP;
      }
      /* (either wheel is on the ground when it is, also while the other is
       * still coming down to it) */
      const onF = !air || (o.down <= 0 && o.vy < 0 && this.front <= front);
      const onR = !air || (o.down <= 0 && o.vy < 0 && this.rear <= rear);
      if (onF && this.front <= front) {
        this.front = front;
        this.vFront = clamp((front - f0) / STEP, -4, 4);
      }
      if (air || this.rear > rear + 1e-4) {
        this.vRear -= DROP * STEP;
        this.rear += this.vRear * STEP;
      }
      if (onR && this.rear <= rear) {
        this.rear = rear;
        this.vRear = clamp((rear - r0) / STEP, -4, 4);
      }
      /* THE FORK AND THE SHOCK, how far in */
      const nose = this.heave + this.tilt * FRONT_X;
      const tail = this.heave + this.tilt * REAR_X;
      let cf = SAG_F + this.front - nose;
      let cr = SAG_R + this.rear - tail;
      if (cf < 0) {
        this.front -= cf;
        this.vFront = this.vHeave + this.vTilt * FRONT_X;
        cf = 0;
      }
      if (cr < 0) {
        this.rear -= cr;
        this.vRear = this.vHeave + this.vTilt * REAR_X;
        cr = 0;
      }
      f0 = this.vFront - this.vHeave - this.vTilt * FRONT_X;
      r0 = this.vRear - this.vHeave - this.vTilt * REAR_X;
      const end = (c, t) => (c > t * 0.78 ? 60000 * (c - t * 0.78) * ((c - t * 0.78) / (t * 0.22)) : 0);
      let Ff = cf > 0 || onF ? FORK_K * (cf - SAG_F) + end(cf, TRAVEL_F) + damped(f0) : -FORK_K * SAG_F;
      let Fr = cr > 0 || onR ? SHOCK_K * (cr - SAG_R) + end(cr, TRAVEL_R) + damped(r0) : -SHOCK_K * SAG_R;
      /* nothing under a wheel: its spring pushes a wheel and not a hill */
      Ff *= onF ? 1 : 0.12;
      Fr *= onR ? 1 : 0.12;
      /* THE LEGS, THE BACK, THE ARMS */
      const dh = this.hipY - this.heave - hipY;
      const vh = this.vHip - this.vHeave;
      /* nobody's knees go shut like a door: past half way every further bit of
       * the bend is dearer, and so is every further bit of a back */
      const knee = clamp((FOLD * SOFT - this.hipY + this.heave) / (-FOLD * (1 - SOFT)), 0, 1);
      const L = -LEG_K * dh - LEG_C * ((air ? 0.55 : (vh > 0 ? 1.7 : 1)) + (vh < 0 && !air ? 5 * knee : 0)) * vh;
      const ds = this.chestY - this.hipY - (chestY - hipY);
      const vs = this.vChest - this.vHip;
      const curl = clamp((BOW * SOFT - this.chestY + this.hipY) / (-BOW * (1 - SOFT)), 0, 1);
      const S = -BACK_K * ds - BACK_C * (1 + (vs < 0 && !air ? 6 * curl : 0)) * vs;
      const bar = this.heave + this.tilt * 0.45;
      const vBar = this.vHeave + this.vTilt * 0.45;
      const A = -ARM_K * (this.chestY - bar - chestY) - ARM_C * (this.vChest - vBar);
      let aH = (Ff + Fr - L - A) / FRAME - heavy;
      let aP = (L - S) / HIPS - heavy;
      let aC = (S + A) / CHEST - heavy;
      if (air) {
        /* all of it together goes where the bike's own flight goes */
        const y = (this.heave * FRAME + this.hipY * HIPS + this.chestY * CHEST) / (FRAME + HIPS + CHEST);
        const v = (this.vHeave * FRAME + this.vHip * HIPS + this.vChest * CHEST) / (FRAME + HIPS + CHEST);
        const back = -(y + 0.05) * 70 - v * 14;
        aH += back;
        aP += back;
        aC += back;
      }
      const aT = (Ff * FRONT_X + Fr * REAR_X - A * 0.45 + (air ? 0 : push)) / INERTIA - this.vTilt * 5 - (air ? (this.tilt - match) * (90 + 110 * meet) + this.vTilt * 9 * meet : 0);
      this.vHeave += aH * STEP;
      this.vHip += aP * STEP;
      this.vChest += aC * STEP;
      this.vTilt += aT * STEP;
      this.heave += this.vHeave * STEP;
      this.hipY += this.vHip * STEP;
      this.chestY += this.vChest * STEP;
      this.tilt = clamp(this.tilt + this.vTilt * STEP, -0.3, 0.3);
      /* never through the stops */
      const over = SAG_F + this.front - this.heave - this.tilt * FRONT_X - TRAVEL_F;
      const under = SAG_R + this.rear - this.heave - this.tilt * REAR_X - TRAVEL_R;
      if (over > 0 || under > 0) {
        const o1 = over > 0 ? over : 0;
        const u1 = under > 0 ? under : 0;
        const t1 = (o1 - u1) / (FRONT_X - REAR_X);
        this.tilt += t1;
        this.heave += o1 - t1 * FRONT_X;
        this.vHeave = this.vHeave < 0 ? this.vHeave * 0.4 : this.vHeave;
        this.vTilt *= 0.5;
      }
      /* nor a leg or a back past what it folds: what is left of the fall is
       * the frame's as well then, and nothing comes back out of it */
      const fold = this.hipY - this.heave;
      const past = fold < FOLD ? FOLD - fold : (fold > REACH ? REACH - fold : 0);
      if (past !== 0) {
        this.hipY += past;
        if (past * (this.vHip - this.vHeave) < 0) {
          this.vHip = this.vHeave;
        }
      }
      const bow = this.chestY - this.hipY;
      const far = bow < BOW ? BOW - bow : (bow > -BOW ? -BOW - bow : 0);
      if (far !== 0) {
        this.chestY += far;
        if (far * (this.vChest - this.vHip) < 0) {
          this.vChest = this.vHip;
        }
      }
      if (this.vHeave > FLY) {
        this.vHeave = FLY;
      }
      const w = STEP;
      this.sHipX += ((hipX - this.hipX) * 95 - this.sHipX * 14 - o.ax * 0.25) * w;
      this.hipX += this.sHipX * w;
      this.sHipZ += ((hipZ - this.hipZ) * 110 - this.sHipZ * 16) * w;
      this.hipZ += this.sHipZ * w;
      this.sChestX += ((chestX - this.chestX) * 120 - this.sChestX * 14 - o.ax * 0.5) * w;
      this.chestX += this.sChestX * w;
      this.sChestZ += ((chestZ - this.chestZ) * 90 - this.sChestZ * 13) * w;
      this.chestZ += this.sChestZ * w;
    }
    const t = n * STEP;
    const ease = (v, to, k) => v + (to - v) * (1 - Math.exp(-k * t));
    /* INTO A CORNER FROM THE TOP DOWN: the head has turned to where the
     * corner comes out before there is any corner, the shoulders go after it,
     * and the hips after them. In the air all three stay with where it is going
     * and the bike turns under them, the hips the most of the way with it. */
    const on = o.ahead === undefined ? o.bend : o.ahead;
    const into = air ? 0 : clamp(-(o.bend * 1.6 + on * 2.6), -0.42, 0.42);
    this.twist = ease(this.twist, clamp(o.steer * 0.4 - (o.yaw + this.kick) * 0.62 + into, -0.85, 0.85), 8);
    this.hips = ease(this.hips, clamp(this.twist * 0.6, -0.5, 0.5), 5);
    this.lookYaw = ease(this.lookYaw, clamp((air ? 0 : -on * 7) - o.yaw - this.kick, -1.15, 1.15), 9);
    this.lookPitch = ease(this.lookPitch, turned ? 0.35 : clamp(-o.pitch * 0.75 - this.tilt, -0.6, 0.7), 8);
    this.lookRoll = ease(this.lookRoll, clamp(-roll * 0.82, -0.8, 0.8), 8);
    this.roll2 = ease(this.roll2, clamp(-roll * 0.5 - this.rock * 0.9 + 0.045 * find, -0.45, 0.45), 9);
    this.knees = ease(this.knees, clamp(roll * 1.3 + 0.14 * find, -1, 1), 7);
    this.elbows = ease(this.elbows, clamp(0.55 + 0.45 * low - 0.45 * tuck - 0.15 * this.sway - 0.35 * meet, 0, 1), 7);
  }

  /* How far in each end is, 0 to 1. */
  get fork() {
    return clamp((SAG_F + this.front - this.heave - this.tilt * FRONT_X) / TRAVEL_F, 0, 1);
  }

  get shock() {
    return clamp((SAG_R + this.rear - this.heave - this.tilt * REAR_X) / TRAVEL_R, 0, 1);
  }

  /* The cranks: round with the ground while they push, else level feet by
   * the short way, and the foot on the outside of a corner lower than the
   * one on the inside, which is the one that would touch. */
  turn(dt, went, pedals, roll = 0) {
    const TAU = 6.283185307179586;
    /* nobody pedals out of a landing until they are up off it again */
    this.spins = Boolean(pedals) && this.calm > 0.4 && went > 0 && went < 3;
    if (this.spins) {
      /* up through the gears, and no legs go round faster than that */
      const on = Math.min(went * 1.15, dt * 11.5);
      /* a leg gets going, and does not have a speed all at once */
      this.vCrank += clamp(on / Math.max(dt, 1e-4) - this.vCrank, -60 * dt, 60 * dt);
      this.crank += this.vCrank * dt;
    } else {
      /* they roll on to level from the speed they had, or back if it is
       * nearer: a foot that was sent straight there went eight centimetres
       * in one frame */
      const drop = clamp(-roll * 1.3, -0.62, 0.62);
      const k = Math.round((this.crank + this.vCrank * 0.12 - drop) / TAU) * TAU + drop;
      const h = Math.min(dt, 0.05);
      this.vCrank = clamp(this.vCrank + ((k - this.crank) * 110 - this.vCrank * 19) * h, -11, 11);
      this.crank += this.vCrank * h;
    }
  }
}
