/*
 * runners.js: the fan who runs beside you. Where a downhill track is slow
 * enough for it there is always somebody who tries: they see a rider come,
 * they run along the tape shouting for as long as they can keep up, and then
 * they stand there with their fists in the air.
 *
 * WHERE. lanesOf walks along the track from everybody at the tape, on their
 * own side of it and as far from it as they stand, and keeps who could run on
 * for RUN metres: ground a person can run on, no part of the trail, nothing
 * solid and nobody else in the way. That is worked out on the set up page, a
 * millisecond a frame, and only for somebody who rides. Nobody runs while a quad
 * is up: the solid somebody has stays where they stood, and in the air that
 * would be a person in the way who is not there.
 *
 * WHO is drawn as the others are (./crowd.js: their shirt, their hair, their
 * face), in a stride of eight poses. The mesh is moved and the instance
 * in it is not, because the shader tells one person from another by where
 * their instance stands, and somebody who changed shirts as they ran would
 * be noticed.
 *
 * For the latency rule: one person is drawn by a mesh of their own while they
 * run, and not by the crowd's; the crowd meanwhile draws who claps with who
 * has a fist up, one draw fewer, so that a frame has no more of them than it
 * had. Nothing is worked out for anybody who does not run.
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
import { legAt, pointAt } from './course.js';
import { person } from './crowd.js';

/* How far somebody runs, m, how fast, m/s, and how soon they are at it, s. */
export const RUN = 17;
export const PACE = 6.6;
const UP = 0.7;
const DOWN = 0.8;
/* A person's width at the shoulder, and what they keep between them. */
const ROOM = 0.3;
const APART = 0.62;
const FOLK = new Set(['spectator', 'crowd']);
/* A step of the walk that looks for lanes, m, and how much ground may rise or
 * fall in one. */
const STEP = 0.8;
const RISE = 0.42;

/* And how far apart they are, m of the track. */
const SPREAD = 60;

/* Whether somebody at x, y, z stands in a solid. */
export function inside(p, x, y, z) {
  for (const up of [0.45, 1, 1.6]) {
    if (p.t === 'box') {
      if (x > p.lo[0] - ROOM && x < p.hi[0] + ROOM && z > p.lo[2] - ROOM && z < p.hi[2] + ROOM && y + up > p.lo[1] - 0.1 && y + up < p.hi[1] + 0.1) {
        return true;
      }
    } else if (p.a && p.b) {
      const d = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]];
      const w = [x - p.a[0], y + up - p.a[1], z - p.a[2]];
      const l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      const t = l > 0 ? Math.max(0, Math.min(1, (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / l)) : 0;
      const q = (w[0] - d[0] * t) ** 2 + (w[1] - d[1] * t) ** 2 + (w[2] - d[2] * t) ** 2;
      if (q < (p.r + ROOM) ** 2) {
        return true;
      }
    }
  }
  return false;
}

/*
 * `people` is the crowd's list ({ x, y, z }), `parts` the map's solids. Goes
 * through them a few at a time, a yield between, and leaves in `out`
 * [{ who (their number in the list), s, pts: [[x, y, z]...] }], a point every
 * STEP metres of the track, in the order of the track.
 */
export function* lanesOf(people, course, ground, parts, out = []) {
  const half = (s) => (course.halfAt ? course.halfAt(s) : legAt(course, s).half);
  const c = {};
  const at = [];
  for (let who = 0; who < people.length; who += 1) {
    const p = people[who];
    let best = 12 * 12;
    let s0 = -1;
    for (const q of course.points) {
      const d = (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z);
      if (d < best) {
        best = d;
        s0 = q.s;
      }
    }
    if (s0 >= 40 && s0 + RUN + 4 < course.finishS) {
      at.push([s0, who]);
    }
    if (who % 40 === 39) {
      yield;
    }
  }
  at.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const solid = parts.filter((p) => p.solid && !FOLK.has(p.name) && (p.t === 'box' || (p.a && p.b)));
  yield;
  /* who stands where a stretch has its runner already is not looked at */
  for (const [s0, who] of at) {
    if (!out.length || s0 > out[out.length - 1].s + SPREAD) {
      const pts = laneFrom(people[who], s0);
      if (pts) {
        out.push({ who, s: s0, pts });
      }
      yield;
    }
  }
  return out;

  function laneFrom(p, s0) {
    pointAt(course, s0, c);
    const off = (p.x - c.x) * c.hz - (p.z - c.z) * c.hx;
    const side = off < 0 ? -1 : 1;
    const gap = Math.abs(off) - half(s0);
    if (gap < 0.4 || gap > 3.4) {
      return null;
    }
    const pts = [[p.x, p.y, p.z]];
    for (let u = STEP; u <= RUN + STEP; u += STEP) {
      pointAt(course, s0 + u, c);
      const o = side * (half(s0 + u) + gap);
      const [x, z] = [c.x + c.hz * o, c.z - c.hx * o];
      const y = ground.floor(x, z);
      const was = pts[pts.length - 1];
      if (Math.abs(y - was[1]) > RISE || (x - was[0]) ** 2 + (z - was[2]) ** 2 > 1.44) {
        return null;
      }
      pts.push([x, y, z]);
    }
    const [x0, x1] = [Math.min(...pts.map((q) => q[0])) - 1, Math.max(...pts.map((q) => q[0])) + 1];
    const [z0, z1] = [Math.min(...pts.map((q) => q[2])) - 1, Math.max(...pts.map((q) => q[2])) + 1];
    const near = (x, z, r) => pts.some((a) => (a[0] - x) ** 2 + (a[2] - z) ** 2 < r * r);
    /* no part of the trail, this one or the one below the next bend */
    for (const q of course.points) {
      if (q.x > x0 - 6 && q.x < x1 + 6 && q.z > z0 - 6 && q.z < z1 + 6 && near(q.x, q.z, half(q.s) + 0.3)) {
        return null;
      }
    }
    for (const q of people) {
      if (q !== p && q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1 && near(q.x, q.z, APART)) {
        return null;
      }
    }
    for (const q of solid) {
      const [a, b] = q.t === 'box' ? [q.lo, q.hi] : [q.a, q.b];
      const r = q.t === 'box' ? 0 : q.r;
      if (Math.max(a[0], b[0]) + r > x0 && Math.min(a[0], b[0]) - r < x1 && Math.max(a[2], b[2]) + r > z0 && Math.min(a[2], b[2]) - r < z1
        && pts.some((w) => inside(q, w[0], w[1], w[2]))) {
        return null;
      }
    }
    return pts;
  }
}

/*
 * A STRIDE, eight poses of it: how far forward the thigh is and how far the
 * knee is bent, degrees, from the foot coming down through the push to the
 * knee coming up again. The other leg is half a stride behind. One arm goes
 * with it and the other has a flag up.
 */
const LEG = [[30, 18], [8, 34], [-14, 20], [-28, 16], [-16, 74], [20, 102], [46, 88], [46, 46]];
const UPPER = 0.43;
const LOWER = 0.42;
const HIP = 0.92;
function strides() {
  const rad = Math.PI / 180;
  return LEG.map((_, k) => {
    const legs = [0, 4].map((o) => {
      const [t, b] = LEG[(k + o) % 8];
      const knee = [UPPER * Math.sin(t * rad), HIP - UPPER * Math.cos(t * rad)];
      const shin = (t - b) * rad;
      return { knee, foot: [knee[0] + LOWER * Math.sin(shin), knee[1] - LOWER * Math.cos(shin)], toe: shin * 0.75 };
    });
    const swing = 46 * rad * Math.cos(((k + 0.5) / 8) * Math.PI * 2);
    const e = [0.27 * Math.sin(swing), 1.368 - 0.27 * Math.cos(swing), 0.235];
    const f = swing + 1.55;
    const pose = {
      shout: true, lean: 0.13, legs, arms: [{ e, h: [e[0] + 0.24 * Math.sin(f), e[1] - 0.24 * Math.cos(f), 0.17] },
        { e: [0.05, 1.55, 0.25], h: [0.08 + 0.03 * Math.sin((k / 4) * Math.PI), 1.81, 0.22], hold: 'flag' }],
    };
    /* the lower foot is what stands on the ground */
    pose.low = Math.min(...legs.map((l) => l.foot[1])) - 0.09;
    return pose;
  });
}
/* A stride's length, m, and how far they are off the ground in the middle of
 * each half of it. */
const STRIDE = 3.3;
const HOP = 0.05;

/* How soon somebody is off again, ms: it is a treat, not a rule. */
const REST = 24000;
/* A rider this slow is walking and this quick is gone, m/s. */
const SLOW = 5;
const FAST = 13;

/*
 * `crowd` is what buildCrowd gave. Returns { group, look(ms) (goes on finding
 * lanes for so long, true when it is done), frame(rider, now), stats(),
 * dispose() }.
 */
export function buildRunner(crowd, course, ground, parts, low) {
  const lanes = [];
  let search = lanesOf(crowd.list, course, ground, parts, lanes);
  let geos = null;
  let mesh = null;
  const group = new THREE.Group();
  group.name = 'runner';
  const M = new THREE.Matrix4();
  const size = new THREE.Vector3();
  const run = { lane: null, t: 0, d: 0, v: 0, face: 0, end: false };
  let last = 0;
  let free = -Infinity;
  let started = 0;
  let shownTo = 0;
  const poses = strides();
  const at = [0, 0, 0, 0];
  /* where they are, d metres along, and which way that goes */
  const place = (pts, d) => {
    const u = Math.min(pts.length - 1.001, d / STEP);
    const i = Math.floor(u);
    const [a, b] = [pts[i], pts[i + 1]];
    for (let k = 0; k < 3; k += 1) {
      at[k] = a[k] + (b[k] - a[k]) * (u - i);
    }
    at[3] = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  };
  const make = () => {
    if (!mesh) {
      mesh = new THREE.InstancedMesh(geos[0], crowd.mat, 1);
      mesh.name = 'runner';
      /* (till look() shows it: taken for shown already, the first stride was
       * never waited for and nobody ever ran) */
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3).fill(1), 3);
      group.add(mesh);
    }
  };
  const home = () => {
    if (run.lane) {
      crowd.away(null);
      run.lane = null;
      mesh.visible = false;
    }
  };
  return {
    group,
    lanes,
    look(ms) {
      const till = performance.now() + ms;
      for (let k = 0; search && k < 80 && performance.now() < till; k += 1) {
        if (search.next().done) {
          search = null;
        }
      }
      if (!search && !geos) {
        geos = [];
      } else if (geos && geos.length < poses.length && lanes.length) {
        geos.push(person(poses[geos.length], low, low));
      }
      if (geos && geos.length === poses.length && shownTo < geos.length) {
        /* each drawn once, as nothing, so that the card has them all before
         * anybody runs. The next one when this one is there: not every frame
         * of a page is a picture */
        make();
        const g = geos[shownTo];
        if (mesh.geometry !== g || !mesh.visible) {
          g.attributes.position.onUpload(() => {
            shownTo += 1;
          });
          mesh.geometry = g;
          mesh.setMatrixAt(0, M.makeScale(0, 0, 0));
          mesh.instanceMatrix.needsUpdate = true;
          mesh.visible = true;
        }
        return false;
      }
      if (mesh && !run.lane) {
        mesh.visible = false;
      }
      return Boolean(geos && (geos.length === poses.length || !lanes.length));
    },
    home,
    /* `rider` is a bike as bikes.js has it: x, z, v, on, and `fell` while down */
    frame(rider, now) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      /* not before the card has had every stride: on a machine that was slow over
       * the page before the ride it was given them in the middle of it */
      if (!geos || shownTo < poses.length || !lanes.length) {
        return;
      }
      if (!rider || !rider.on) {
        home();
        return;
      }
      if (!run.lane) {
        if (mesh && mesh.visible && rider.v > 1) {
          mesh.visible = false;
        }
        if (now < free || rider.fell || rider.v < SLOW || rider.v > FAST) {
          return;
        }
        /* off so soon that they are out in front, where a rider looks, the
         * whole way, and are caught as they stop: the quicker the rider, the
         * sooner */
        const from = Math.max(6, rider.v * 2.9 - 9);
        for (const l of lanes) {
          const [a, b] = [l.pts[0], l.pts[2]];
          const [dx, dz] = [a[0] - rider.x, a[2] - rider.z];
          const along = dx * (b[0] - a[0]) + dz * (b[2] - a[2]);
          const n = Math.sqrt((b[0] - a[0]) ** 2 + (b[2] - a[2]) ** 2);
          if (along > 0 && along / n < from && along / n > from - 2 && dx * dx + dz * dz < (from + 6) * (from + 6)) {
            make();
            const p = crowd.list[l.who];
            Object.assign(run, { lane: l, p, t: 0, d: 0, v: 0, face: p.face, end: false });
            mesh.setColorAt(0, p.shirt);
            mesh.instanceColor.needsUpdate = true;
            mesh.visible = true;
            crowd.away(p);
            started += 1;
            break;
          }
        }
        if (!run.lane) {
          return;
        }
      }
      const { lane, p } = run;
      run.t += dt;
      /* they stop where the lane does, or where they are when somebody falls */
      const left = RUN - run.d;
      run.end = run.end || left < 0.05 || rider.fell;
      const want = run.end ? 0 : Math.min(PACE, Math.sqrt(2 * (PACE / DOWN) * left) + 0.3);
      run.v += Math.max(-(PACE / DOWN) * dt * 1.4, Math.min((PACE / UP) * dt, want - run.v));
      run.d = Math.min(RUN, run.d + run.v * dt);
      place(lane.pts, run.d);
      const [dx, dz] = [rider.x - at[0], rider.z - at[2]];
      if (dx * dx + dz * dz > 65 * 65) {
        home();
        free = now + REST;
        return;
      }
      const going = run.v > 1.2;
      let turn = (going ? at[3] : Math.atan2(-dz, dx)) - run.face;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      run.face += Math.max(-7 * dt, Math.min(7 * dt, turn));
      let up = 0;
      if (going) {
        const k = Math.floor((run.d / STRIDE) * 8) % 8;
        mesh.geometry = geos[k];
        up = HOP * Math.abs(Math.sin((run.d / STRIDE) * Math.PI * 2)) - poses[k].low;
      } else {
        const beat = Math.sin(run.t * 9);
        mesh.geometry = crowd.poseOf(rider.fell ? 6 : (beat > -0.5 ? 1 : 3));
        up = rider.fell ? 0 : 0.24 * Math.max(0, beat);
      }
      /* the instance stays at home and only turns: see the top of this file */
      M.makeRotationY(run.face).scale(size.setScalar(p.size)).setPosition(p.x, p.y, p.z);
      mesh.setMatrixAt(0, M);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.position.set(at[0] - p.x, at[1] - p.y + up * p.size, at[2] - p.z);
    },
    /* `ready`: nothing more of them is to be found or made */
    stats: () => ({ lanes: lanes.length, ready: !search && (!lanes.length || shownTo === poses.length), started, on: Boolean(run.lane), d: run.d, v: run.v, at: [...at] }),
    dispose() {
      (geos || []).forEach((g) => g.dispose());
      if (mesh) {
        mesh.dispose();
      }
      group.removeFromParent();
    },
  };
}
