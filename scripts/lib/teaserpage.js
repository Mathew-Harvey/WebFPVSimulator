/*
 * teaserpage.js: the half of scripts/teaser.js that runs in the page: a race,
 * a drift, a ride or a wave played well with nobody at the controls, wound
 * through with nothing drawn, and then the game's own film of it stood at any
 * moment with a lens on it. The page is in capture mode (src/capture.js).
 *
 * Each game is an adapter, and what they have in common is the film: every
 * one of the four keeps a take of what was played and can put it back on the
 * road as it was. So where the car will be is known before the camera is put
 * down, which is what lets a lens stand beside the road ahead of it.
 *
 *   play()       plays it to its end and puts the film up, silent and with
 *                none of its pages
 *   path         what it did: { t, u, x, y, z, hx, hz, v }, t in the film's
 *                own ms, u the fraction of the lap, the run or the wave
 *   seek(t)      the film from there
 *   view(cam)    the game's own lens for a cut that uses one
 *   rate(r)      how fast the film goes
 *   best         where the fractions worth filming are, for a track with no
 *                file of its own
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

const HANDS_OFF = { roll: 0, pitch: 0, yaw: 0, throttle: 0 };
const NO_SCREEN = { frame() {}, over() {}, dispose() {} };
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const wrapA = (d) => d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;

/* The ride's own frame, over and over, until `done`. */
function run(r, seconds, done) {
  const n = window.__capture.wind(Math.round(seconds * 60), (ms) => {
    r.frame(ms, HANDS_OFF, false);
    if (A && A.settle) {
      A.settle();
    }
    return done && done();
  });
  if (done && n >= Math.round(seconds * 60)) {
    throw new Error('the run never came to its end');
  }
}

/* Fractions of the way along what was ridden, for a road that is not a lap. */
function alongPath(path) {
  let sum = 0;
  for (let i = 1; i < path.length; i += 1) {
    const step = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    sum += step < 8 ? step : 0;
    path[i].u = sum;
  }
  path[0].u = 0;
  for (const p of path) {
    p.u /= sum || 1;
  }
  return path;
}

/* ---- the race cars ---- */

async function car(r, set) {
  const [D, H, L] = await Promise.all([import('/src/game/gt/driver.js'), import('/src/game/gt/replay.js'), import('/src/maps/gtring/course.js')]);
  const R = L.ring();
  const p = r.prefs;
  p.lapsOn = { [p.track]: set.laps || 1 };
  p.rivals = set.rivals === undefined ? 4 : set.rivals;
  p.level = set.level === undefined ? 2 : set.level;
  p.help = 0;
  p.manual = false;
  p.line = false;
  p.car = set.car || p.car;
  p.livery = set.livery || 0;
  r.results = () => {};
  r.keepResult = () => {};
  r.shut();
  r.start(false);
  /* the player's car is driven as the best of the rest are */
  const c = r.player;
  const who = new D.Driver(c.spec, { ...D.DRIVERS[0], name: c.name }, set.pace || 0.96, 5);
  who.put(c.s, c.d, c.speed);
  c.model = who.car;
  c.bot = who;
  r.driving = false;
  run(r, 900, () => Boolean(r.reel));
  r.screen = NO_SCREEN;
  r.hud.box.hidden = true;
  const path = [];
  const w = r.log.stride;
  const at = H.HEAD + r.me * r.cars.FILM_STRIDE + 1;
  let hint = 0;
  let was = 0;
  let lap = 0;
  for (let i = 0; i < r.log.n; i += 1) {
    const d = r.log.data.subarray(i * w, i * w + w);
    const [x, y, z, hx, hz] = d.subarray(at, at + 5);
    hint = H.nearestS(R, x, z, hint);
    const s = hint * R.step;
    if (i === 0) {
      lap = s > R.length / 2 ? -1 : 0;
    } else if (was - s > R.length / 2) {
      lap += 1;
    }
    was = s;
    path.push({
      t: d[0], u: lap + s / R.length, x, y, z, hx, hz, v: 0,
    });
  }
  /* the lights are not in it: the race is from where the car is away */
  const [g0] = path;
  path.splice(0, Math.max(0, path.findIndex((q) => Math.hypot(q.x - g0.x, q.z - g0.z) > 5)));
  path[0].u = Math.max(0, Math.min(path[0].u, 0));
  const bends = R.corners.map((q) => ({ u: (((q.apex - 45) % R.length) + R.length) % R.length / R.length, turn: Math.abs(wrapA(Math.atan2(R.hz[Math.round(q.s1 / R.step) % R.n], R.hx[Math.round(q.s1 / R.step) % R.n]) - Math.atan2(R.hz[Math.round(q.s0 / R.step) % R.n], R.hx[Math.round(q.s0 / R.step) % R.n]))) })).sort((a, b) => b.turn - a.turn);
  return {
    path,
    seek: (t) => {
      const e = r.reel;
      e.t = t;
      e.i = 0;
      e.last = 0;
      e.lap = 0;
      r.director.key = '';
      r.look.ready = false;
      r.fx.clear();
    },
    view: (cam) => {
      r.reel.view = cam === 'seat' ? 1 : 2;
    },
    rate: (k) => {
      r.reel.rate = k;
    },
    lens: (v) => {
      r.fov = v;
    },
    clear: (a, b) => (!r.dh.clear || r.dh.clear(a, b)) && H.overWalls(a, b),
    floor: (x, z) => r.dh.ground.floor(x, z),
    size: 4.6,
    aim: 0.55,
    /* across the road from its middle, past the wall */
    stand: [9, 13, 18],
    up: [1.5, 3.2, 6, 10],
    heli: [17, 9.5, 11],
    best: [0, ...bends.slice(0, 3).map((q) => q.u)],
  };
}

/* ---- the drift cars: two of them, one on the other's door ---- */

async function drift(r, set) {
  const B = await import('/src/game/drift/bot.js');
  const p = r.prefs;
  p.help = false;
  p.skill = set.level === undefined ? 1 : set.level;
  /* asked of the game and not written in its settings, where a car that is
   * already on the road never reads it */
  r.car(set.car || p.car, set.livery || 0);
  p.ghost = false;
  r.panel = () => {};
  r.begin('battle');
  const mine = new B.DriftBot(r.C, B.planOf(r.C, 2), set.seed || 7);
  r.readHands = () => {};
  const other = r.drive.bind(r);
  r.drive = (dt) => {
    other(dt);
    const q = mine.drive(dt, r.me.car, null);
    Object.assign(r.me.input, {
      throttle: q.throttle, brake: q.brake, steer: q.steer, hand: q.hand, clutch: q.clutch, shift: 0,
    });
  };
  run(r, 300, () => r.state === 'done');
  const T = r.take;
  T.screen = NO_SCREEN;
  r.hud.box.hidden = true;
  /* the camera is this file's, and the smoke is thinned for it */
  let slips = [];
  const path = alongPath(T.me.map((q, i) => ({
    t: T.t[i] - T.t[0], x: q[0], y: q[1], z: q[2], hx: q[3], hz: q[4], v: q[21], slip: Math.abs(q[20]),
  })));
  slips = path.filter((q) => q.u > 0.03 && q.u < 0.95 && q.v > 9).sort((a, b) => b.slip - a.slip);
  const best = [];
  for (const q of slips) {
    if (best.length < 4 && best.every((u) => Math.abs(u - q.u) > 0.12)) {
      best.push(q.u);
    }
  }
  return {
    path,
    seek: (t) => {
      const e = T.edit;
      e.t = t;
      e.i = 0;
      e.shot = null;
      T.cut();
      r.fx.clear();
    },
    view: (cam) => {
      T.edit.view = cam === 'seat' ? 2 : 1;
    },
    rate: (k) => {
      T.edit.rate = k;
    },
    lens: (v) => {
      r.cams.fov = v;
      r.cams.roll = 0;
      r.cams.useQuat = false;
    },
    clear: (a, b) => r.dh.clear(a, b),
    floor: (x, z) => r.floor(x, z),
    size: 5.2,
    aim: 0.6,
    stand: [6.5, 9, 13],
    up: [0.6, 1.7, 3.6],
    heli: [9, 6, 7.5],
    best: best.map((u) => u - 0.012),
  };
}

/* ---- the bikes ---- */

async function bike(r, set) {
  const M = await import('/src/game/ridemodel.js');
  r.showPanel = () => {};
  r.takeMode('assist');
  r.setDown();
  r.restart();
  r.held = false;
  const st = {};
  const flips = set.flips !== false;
  r.read = () => {
    const m = r.model;
    M.riderSticks(m, set.pace || 0.9, st);
    /* loaded before each lip and let go off it; and over once on the big ones */
    st.hop = !m.air && m.lips.some((f) => f.s > m.s && f.s - m.s < 5);
    st.flip = flips && m.air && m.airMs > 90 && m.airLeft() > 0.75 ? 1 : 0;
    st.keys = false;
    return st;
  };
  run(r, 400, () => Boolean(r.edit));
  r.screen = NO_SCREEN;
  r.hud.box.hidden = true;
  r.zoneAt = () => null;
  for (const q of r.take) {
    q.cut = -1;
    q.set = 1;
    q.shot = 'chase';
  }
  const C = await import('/src/maps/downhill/course.js');
  const path = r.take.map((q) => {
    const p = C.pointAt(r.course, q.s, {});
    return {
      t: q.t, u: clamp(q.s / r.course.finishS, 0, 1), x: p.x + p.hz * q.d, y: q.y, z: p.z - p.hx * q.d, hx: p.hx, hz: p.hz, v: q.v, air: q.air > 0,
    };
  });
  /* the longest times off the ground */
  const jumps = [];
  for (let i = 0; i < path.length; i += 1) {
    if (path[i].air) {
      let j = i;
      while (j + 1 < path.length && path[j + 1].air) {
        j += 1;
      }
      jumps.push({ long: path[j].t - path[i].t, t: path[i].t - 700 });
      i = j;
    }
  }
  jumps.sort((a, b) => b.long - a.long);
  /* how fast it goes is this film's to say */
  r.edit.even = true;
  return {
    path,
    seek: (t) => {
      const e = r.edit;
      e.t = t;
      e.i = 0;
      e.shot = -1;
      r.camPos = null;
      r.look.ready = false;
    },
    view: (cam) => {
      r.edit.view = cam === 'seat' ? 1 : 0;
      if (cam !== 'seat') {
        r.bikes.bikes[r.k].mesh.visible = true;
      }
    },
    rate: (k) => {
      r.edit.rate = k;
    },
    lens: (v) => {
      r.fov = v;
      r.useQuat = false;
      r.bikes.inside(false);
    },
    clear: (a, b) => (!r.env.clear || r.env.clear(a, b)) && !crowded(r.dh.people || [], a, b),
    floor: (x, z) => r.dh.ground.floor(x, z),
    size: 3,
    aim: 0.95,
    stand: [4.5, 7, 11],
    up: [0.5, 1.4, 3, 6],
    heli: [9, 5.5, 6],
    best: jumps.slice(0, 4).map((q) => fractionAt(path, q.t)),
  };
}

/* ---- the surfers ---- */

/*
 * Which of the set, and by which hand, is the wave to show: every one of them
 * ridden here first with no picture. What is wanted of it is `set.want`, how
 * much each thing in it is worth: `tube` a second in the barrel (six of them
 * at most), `air` a second off the lip, `turn` how hard the hardest three are,
 * `long` a second of ride. The barrel, where it does not say.
 */
async function bestWave(brk, set) {
  const [M, B, J] = await Promise.all([import('/src/game/surfmodel.js'), import('/src/game/surfbot.js'), import('/src/game/surfjudge.js')]);
  const want = { tube: 1, air: 0, turn: 0, long: 0, ...(set.want || {}) };
  const all = [];
  const ks = set.wave === undefined ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [set.wave];
  for (const k of ks) {
    for (let seed = 1; seed <= (set.wave === undefined ? 6 : 24); seed += 1) {
      const m = new M.SurfModel(brk, 'manual');
      const card = new J.WaveCard();
      const bot = new B.SurfBot(set.pace || 0.95, seed);
      let t = k * brk.period + M.TOW_FROM * brk.fall + brk.lineAt(k, brk.towZ)[0];
      m.reset(k, t);
      let tube = 0;
      let air = 0;
      const turns = [];
      for (let i = 0; i < 240 * 70 && m.state !== 'down' && m.state !== 'out'; i += 1) {
        m.step(M.SURF_STEP, bot.think(m, M.SURF_STEP, t), t);
        t += M.SURF_STEP;
        tube += m.tube > 0 ? M.SURF_STEP : 0;
        air += m.state === 'air' ? M.SURF_STEP : 0;
        for (const q of m.tricks) {
          card.add(q);
          if (q.kind === 'turn') {
            turns.push(q.pts);
          }
        }
        m.tricks.length = 0;
      }
      const hard = turns.sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
      const made = m.state === 'out';
      all.push({
        k, seed, made, tube, air, hard, long: m.ride, mark: made ? card.mark() + Math.min(tube, 6) * want.tube + air * want.air + hard * want.turn + m.ride * want.long : 0,
      });
    }
  }
  all.sort((a, b) => b.mark - a.mark);
  return { ...all[0], all };
}

/*
 * A LENS PUT DOWN ON PURPOSE, `cam: "lens"`, which only a wave has: the other
 * games' lenses find their own place beside a road that is always there, and a
 * wave is somewhere else every second, in front of the one thing its place is
 * known by.
 *   eye, to       where it is at the start of the cut and at the end of it
 *   on            what those are from: "world" (metres, y up, as the map has
 *                 it), "wave" (the curl: x on from the crest, y over the sea,
 *                 z down the line from where the lip is going over) or
 *                 "surfer" (the middle of their line, a second of it). On a
 *                 left z is turned over for both of the last two
 *   look, lookTo, lookOn   where it looks, the same way; the surfer, where it
 *                 does not say
 *   past, off, up instead of an eye: over the top of one thing in the world, a
 *                 bell, a fort, a crowd, at them. `past` is where it stands,
 *                 and the lens is put down `off` metres behind it and `up`
 *                 over the sea, in line with where they are half way through
 *                 but for `by` metres to the right of that
 *   fov, fovTo    degrees from top to bottom, or
 *   fill          how much of the picture's height the surfer is, and the zoom
 *                 is held to that
 *   air           how many times clearer than it is the air is
 * What it asks for is looked into before it is filmed: the lens in the water
 * or in a hill, somebody hidden or out of the picture, is said and is a fault.
 */
function lensOf(H, m, cut) {
  const { brk, floor } = H;
  const F = H.path;
  const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  /* the middle of their line, a bell a second wide */
  const middle = (t) => {
    let x = 0;
    let y = 0;
    let z = 0;
    let n = 0;
    for (let d = -900; d <= 900; d += 100) {
      const q = at(t + d);
      const w = Math.exp(-((d / 420) ** 2));
      x += (q.x - brk.crestX(H.k, q.sea)) * w;
      y += q.y * w;
      z += q.z * w;
      n += w;
    }
    return [x / n, y / n, z / n];
  };
  const place = (on, v, t) => {
    const { sea } = at(t);
    if (on === 'world') {
      return v;
    }
    if (on === 'wave') {
      const z = brk.peelZ(H.k, sea);
      return [brk.crestX(H.k, sea) - brk.bow(z) + v[0], v[1], z + v[2] * brk.dir];
    }
    const c = middle(t);
    return [brk.crestX(H.k, sea) + c[0] + v[0], c[1] + v[1], c[2] + v[2] * brk.dir];
  };
  let { eye: from, on } = m;
  if (m.past) {
    const q = at((cut.t0 + cut.t1) / 2);
    const [x, , z] = m.past;
    const d = Math.hypot(x - q.x, z - q.z);
    const a = [(x - q.x) / d, (z - q.z) / d];
    const by = m.by || 0;
    from = [x + a[0] * m.off + a[1] * by, m.up || 5, z + a[1] * m.off - a[0] * by];
    on = 'world';
  }
  const see = (t) => {
    const u = clamp((t - cut.t0) / Math.max(1, cut.t1 - cut.t0), -0.2, 1.05);
    const eye = place(on || 'surfer', m.to ? mix(from, m.to, u) : from, t);
    const look = m.look || [0, 0.9, 0];
    const aim = place(m.lookOn || 'surfer', m.lookTo ? mix(look, m.lookTo, u) : look, t);
    let fov = m.fovTo ? m.fov + (m.fovTo - m.fov) * u : m.fov || 40;
    if (m.fill) {
      const c = place('surfer', [0, 0, 0], t);
      const d = Math.hypot(eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]);
      fov = clamp((360 / Math.PI) * Math.atan(H.tall / (2 * m.fill * d)), 1.5, 75);
    }
    return { eye, aim, fov, about: m.past };
  };
  /* what is wrong with it, in words, from the start of the cut to the end */
  const audit = () => {
    const bad = {};
    const say = (k) => {
      bad[k] = (bad[k] || 0) + 1;
    };
    let small = 9;
    let large = 0;
    const N = 24;
    const seen = [];
    for (let i = 0; i <= N; i += 1) {
      const t = cut.t0 + ((cut.t1 - cut.t0) * i) / N;
      const q = at(t);
      const { eye, aim, fov } = see(t);
      const D = brk.depth(eye[0], eye[1], eye[2], q.sea);
      const top = D.wet ? D.top : D.under;
      if (D.wet || eye[1] < top + 0.35) {
        say('in the water');
      }
      if (floor(eye[0], eye[2]) > eye[1] - 0.4) {
        say('in a hill');
      }
      const f = [aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]];
      const fl = Math.hypot(...f);
      const g = f.map((v) => v / fl);
      const rl = Math.hypot(g[0], g[2]) || 1;
      const r = [-g[2] / rl, 0, g[0] / rl];
      const up = [r[1] * g[2] - r[2] * g[1], r[2] * g[0] - r[0] * g[2], r[0] * g[1] - r[1] * g[0]];
      const c = [q.x - eye[0], q.y + H.tall * 0.45 - eye[1], q.z - eye[2]];
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const d = dot(c, g);
      const h = Math.tan((fov * Math.PI) / 360);
      const sx = dot(c, r) / d / h / (16 / 9);
      const sy = dot(c, up) / d / h;
      const big = H.tall / (2 * d * h);
      small = Math.min(small, big);
      large = Math.max(large, big);
      if (d < 1 || Math.abs(sx) > 0.93 || Math.abs(sy) > 0.97 - big) {
        say('out of the picture');
      }
      const far = Math.hypot(...c);
      let hid = false;
      for (let a = 1.5; a < far - 1.6 && !hid; a += a > far - 90 ? 0.7 : 4) {
        const p = [0, 1, 2].map((j) => eye[j] + (c[j] * a) / far);
        hid = floor(p[0], p[2]) > p[1] || brk.depth(p[0], p[1], p[2], q.sea).wet;
      }
      if (hid) {
        say('hidden');
      }
      seen.push(`${sx.toFixed(2)},${sy.toFixed(2)}`);
    }
    return { bad, small, large, first: seen[0], last: seen[N] };
  };
  return { see, audit };
}

async function surf(r, set) {
  const [M, B, T, L] = await Promise.all([import('/src/game/surfmodel.js'), import('/src/game/surfbot.js'), import('/src/maps/surf/takes.js'), import('/scripts/lib/surflens.js')]);
  r.showPanel = () => {};
  r.showHeat = () => {};
  if (set.size) {
    r.setSize(set.size);
  }
  if (Number.isInteger(set.kit)) {
    r.wear(set.kit);
  }
  r.shutPages();
  /* how this spot's bots surf it, for one wave that has something to show */
  Object.assign(r.at.brk.raw.spot.bots || {}, set.bots || {});
  const pick = set.wave === undefined || set.seed === undefined ? await bestWave(r.at.brk.raw, set) : { k: set.wave, seed: set.seed };
  r.mode = 'manual';
  r.newHeat();
  /* the rope as long as it was when the wave was picked */
  Object.defineProperty(r, 'old', { value: 9 });
  /* nobody is moved over for a page that is not up */
  Object.defineProperty(r, 'aside', { get: () => 0, set: () => {} });
  r.beside = () => 0;
  r.k = pick.k;
  r.take = [];
  r.nextWave(true);
  const m = r.model;
  const bot = new B.SurfBot(set.pace || 0.95, pick.seed);
  const step = M.SurfModel.prototype.step;
  m.step = (dt, st, at) => step.call(m, dt, bot.think(m, dt, at), at);
  r.read = () => HANDS_OFF;
  run(r, 200, () => r.state === 'over' && r.overMs > 2500);
  r.result = { size: r.at.brk.size, total: 0, marks: r.marks };
  r.people.alone(true);
  r.held = true;
  r.off = null;
  r.state = 'done';
  r.screen = NO_SCREEN;
  r.hud.box.hidden = true;
  /* THE WHOLE OF IT, and not the game's own edit, which leaves out whatever
   * nothing happened in and shows the best twice */
  const F = r.take.filter((q) => q.w === r.take[0].w);
  const t0 = F[0].t;
  for (const q of F) {
    q.at = q.t - t0;
  }
  r.film = F;
  r.edit = {
    t: 0, end: F[F.length - 1].at, i: 0, rate: 1, view: 0, set: -1, by: new Set(), q: {},
  };
  let name = 'chase';
  const go = Math.max(0, F.findIndex((q) => q.since >= 0));
  let over = F.findIndex((q) => q.since >= 0 && q.state >= T.DOING.down);
  over = over < 0 ? F.length - 1 : over;
  const span = F[over].at - F[go].at;
  const { brk, ground } = r.at;
  const path = F.map((q) => ({
    t: q.at * 1000, u: clamp((q.at - F[go].at) / span, 0, 1), x: q.x + brk.crestX(q.k, q.t), y: q.y, z: q.z, hx: 0, hz: 1, v: q.rel, tube: q.tube, air: q.state === T.DOING.air, sea: q.t, lean: q.lean,
  }));
  /* when each thing in it is, for whoever writes the file, and for a cut that
   * is put down by one of them */
  const things = [];
  const marks = [];
  const thing = (word, said, q) => {
    things.push(`${said} ${q.u.toFixed(3)}`);
    marks.push({ word, t: q.t });
  };
  for (let i = go; i < over; i += 1) {
    const q = path[i];
    const p = path[i - 1] || q;
    if (q.tube !== p.tube) {
      thing(q.tube ? 'in' : 'out', `${q.tube ? 'in' : 'out of'} the barrel`, q);
    }
    if (q.air !== p.air) {
      thing(q.air ? 'off' : 'down', `${q.air ? 'off' : 'down on'} the water`, q);
    }
    if (i > go + 20 && i < over - 20 && Math.abs(q.lean) * q.v > 9 && path.slice(i - 20, i + 21).every((o) => Math.abs(o.lean) * o.v <= Math.abs(q.lean) * q.v)) {
      const top = q.y > brk.size.h * 0.5;
      thing(top ? 'top' : 'bottom', `turn at the ${top ? 'top' : 'bottom'}`, q);
    }
  }
  /* THE SECOND OF A CUT THAT SAYS WHAT IT IS OF. A surfer is ridden by a bot
   * through a model, both are made better now and then, and every fraction in
   * the file is then a little out: a cut of somebody coming out of the barrel
   * is of an empty wall. So `after` names the thing, "in" or "out" (of the
   * barrel, the longest there is), "off" or "down" (the water, the last), "top"
   * or "bottom" (a turn, the first), with a number after it for another one of
   * them, "off 0" the first and "off -1" the last, and `wait` is how many
   * seconds after it the cut opens, or before it. `at` is what is left where
   * the ride has no such thing in it. */
  const when = (m) => {
    const [word, nth] = String(m.after).split(' ');
    let of = marks.filter((q) => q.word === word);
    if (!of.length) {
      return null;
    }
    let one = nth === undefined ? null : of.at(Number(nth));
    if (!one && (word === 'in' || word === 'out')) {
      of = marks.filter((q) => q.word === 'in' || q.word === 'out');
      let long = -1;
      of.forEach((q, i) => {
        const b = of[i + 1];
        if (q.word === 'in' && b && b.t - q.t > long) {
          long = b.t - q.t;
          one = word === 'in' ? q : b;
        }
      });
    }
    one = one || of[word === 'top' || word === 'bottom' ? 0 : of.length - 1];
    return one.t + (m.wait || 0) * 1000;
  };
  const lensed = new L.SurfLens(window.__mapScene());
  /* the barrel first, then the drop and the turns */
  const tube = path.filter((q) => q.tube);
  const best = tube.length > 20 ? [0.03, tube[0].u - 0.02, tube[Math.floor(tube.length * 0.6)].u] : [0.03, 0.3, 0.55];
  const H = {
    brk, k: pick.k, path, floor: (x, z) => (ground && ground.floor ? ground.floor(x, z) : -99), tall: 2.1,
  };
  return {
    path,
    pick: {
      k: pick.k, seed: pick.seed, all: pick.all, seconds: span, things,
    },
    own: { heli: 'high', trackside: 'boat', chase: 'chase', lip: 'lip', ahead: 'ahead', side: 'side', tube: 'tube', mouth: 'mouth' },
    keys: ['sea'],
    /* what is thrown up and the line behind a board are made as the sea is
     * drawn, and there are three seconds of a line: so while the film is run up
     * to and nothing is drawn, they are made all the same */
    lead: 3200,
    settle: () => {
      r.people.frame(r.t);
      r.at.spray.frame(r.t, 0);
    },
    when,
    put: (cut, w) => lensOf(H, w, cut),
    shot: (w, cut) => lensed.set(w && { eye: w.eye, at: w.aim, fov: w.fov, air: cut.air, about: w.about }),
    lens: (v) => {
      r.fov = v;
      r.useQuat = false;
    },
    seek: (t) => {
      const e = r.edit;
      e.t = t / 1000;
      e.i = 0;
      e.set = -1;
      r.off = null;
      if (r.head) {
        r.head.ready = false;
      }
      r.people.filmCut();
    },
    view(cam) {
      r.edit.view = cam === 'seat' ? 1 : 0;
      name = this.own[cam] || 'chase';
      F.forEach((q, i) => {
        q.shot = name;
        q.cut = false;
        q.set = 1;
        /* where the lens hangs from: the middle of their line */
        let x = 0;
        let y = 0;
        let n = 0;
        for (let j = Math.max(0, i - 14); j <= Math.min(F.length - 1, i + 14); j += 1) {
          x += F[j].x;
          y += F[j].y;
          n += 1;
        }
        q.cx = name === 'tube' ? q.x : x / n;
        q.cy = name === 'tube' ? q.y : y / n;
      });
    },
    rate: (k) => {
      r.edit.rate = k;
    },
    best,
  };
}

/* ---------------------------------------------------------------- */

function fractionAt(path, t) {
  let i = 0;
  while (i < path.length - 1 && path[i].t < t) {
    i += 1;
  }
  return path[i].u;
}

/* Whether somebody in the crowd stands between a lens at a and what it looks
 * at, or so near the lens that they are half the picture. */
function crowded(people, a, b) {
  const vx = b[0] - a[0];
  const vz = b[2] - a[2];
  const l2 = vx * vx + vz * vz || 1;
  const l = Math.sqrt(l2);
  for (const q of people) {
    const px = q.x - a[0];
    const pz = q.z - a[2];
    const u = (px * vx + pz * vz) / l2;
    if (u < -1 / l || u > 1 - 1.5 / l) {
      continue;
    }
    const off = Math.abs(px * vz - pz * vx) / l;
    const y = a[1] + (b[1] - a[1]) * Math.max(0, u);
    /* the nearer the lens, the more of the picture they are */
    if (off < 0.6 + Math.max(0, 1 - (u * l) / 6) * 0.9 && y < q.y + 2.3 && y > q.y - 0.4) {
      return true;
    }
  }
  return false;
}

const G = { car, drift, bike, surf };
let A = null;
let ride = null;
let lens = null;

function at(t) {
  const { path } = A;
  let i = 0;
  let j = path.length - 1;
  while (j - i > 1) {
    const m = (i + j) >> 1;
    if (path[m].t <= t) {
      i = m;
    } else {
      j = m;
    }
  }
  const a = path[i];
  const b = path[j];
  const far = Math.hypot(b.x - a.x, b.z - a.z) > 8;
  const w = b.t > a.t && !far ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
  const q = {};
  for (const k of ['x', 'y', 'z', ...(A.keys || [])]) {
    q[k] = a[k] + (b[k] - a[k]) * w;
  }
  return q;
}

/* The way it is going at t, evened out over a second and a bit of it. */
function way(t) {
  const a = at(t - 650);
  const b = at(t + 650);
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  if (l < 0.5) {
    const p = A.path.find((q) => q.t >= t) || A.path[A.path.length - 1];
    return Math.atan2(p.hz, p.hx);
  }
  return Math.atan2(b.z - a.z, b.x - a.x);
}

const looksAt = (t) => {
  const q = at(t);
  return [q.x, q.y + A.aim, q.z];
};

/* A place beside the road with a long lens: past where the car will be, in
 * plain sight of it from the start of the cut to the end. */
function beside(cut) {
  const ts = [0, 0.14, 0.28, 0.42, 0.57, 0.71, 0.85, 1].map((u) => cut.t0 + (cut.t1 - cut.t0) * u);
  let best = null;
  for (const u of [0.45, 0.6, 0.75, 0.9]) {
    const t = cut.t0 + (cut.t1 - cut.t0) * u;
    const q = at(t);
    const a = way(t);
    for (const side of cut.side ? [cut.side] : [-1, 1]) {
      for (const off of A.stand) {
        const x = q.x - Math.sin(a) * side * off * cut.far;
        const z = q.z + Math.cos(a) * side * off * cut.far;
        const base = Math.max(A.floor(x, z), q.y - 5);
        for (const up of A.up) {
          const eye = [x, base + up * cut.high, z];
          let score = 0;
          let near = 1e9;
          for (const s of ts) {
            const c = looksAt(s);
            const d = Math.hypot(eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]);
            near = Math.min(near, d);
            /* looked up at, it is a car or a bike against nothing but sky */
            const under = Math.max(0, (c[1] - eye[1]) / Math.max(1, d) - 0.22);
            score += A.clear(eye, c) ? 1 - Math.max(0, d - 60) / 220 - under * 1.6 : -1.4;
          }
          score -= Math.abs(up - A.up[1]) * 0.06;
          score -= near < A.size ? 4 : 0;
          if (!best || score > best.score) {
            best = { eye, score, near };
          }
        }
      }
    }
  }
  return best;
}

/* Up with the lens on it, going the way it goes, round it a little. */
function above(cut) {
  let best = null;
  const [back, over, up] = A.heli;
  for (const [b, w] of [[1, 0.5], [-0.75, 0.25], [0.35, 0]]) {
    for (const side of cut.side ? [cut.side] : [-1, 1]) {
      for (const h of [1, 1.35, 0.7]) {
        const o = [back * b * cut.far, over * side * cut.far, up * h * cut.high];
        let score = w - Math.abs(h - 1) * 0.6;
        for (let k = 0; k <= 7; k += 1) {
          const t = cut.t0 + ((cut.t1 - cut.t0) * k) / 7;
          const c = looksAt(t);
          score += A.clear(hung(o, t, cut), c) ? 1 : -1.2;
        }
        if (!best || score > best.score) {
          best = { o, score };
        }
      }
    }
  }
  return best;
}

function hung(o, t, cut) {
  const q = at(t);
  const u = (t - cut.t0) / Math.max(1, cut.t1 - cut.t0) - 0.5;
  const a = way(t) + u * 0.5 * Math.sign(o[1]);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = q.x - c * o[0] - s * o[1];
  const z = q.z - s * o[0] + c * o[1];
  return [x, Math.max(q.y + o[2], A.floor(x, z) + 1.6), z];
}

/* What the picture is taken with, this moment of the cut. */
function eyeOf(cut) {
  const t = cut.now;
  if (cut.set.see) {
    return cut.set.see(t);
  }
  const c = looksAt(t);
  if (cut.cam === 'trackside') {
    const eye = cut.set.eye;
    const d = Math.hypot(eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]);
    /* it grows as it comes, and not as much as it would: somebody's hand is on
     * the zoom */
    const w = A.size * 1.5 * (0.55 + 0.45 * Math.sqrt(Math.max(8, cut.set.near) / Math.max(8, d)) + 0.25);
    const fov = clamp((360 / Math.PI) * Math.atan((w * 0.5625) / d), 8, 52);
    return { eye, aim: c, fov: cut.fov || fov };
  }
  const h = way(t);
  const eye = hung(cut.set.o, t, cut);
  const lead = cut.set.o[0] > 0 ? A.size * 1.1 : 0;
  return { eye, aim: [c[0] + Math.cos(h) * lead, c[1], c[2] + Math.sin(h) * lead], fov: cut.fov || 40 };
}

/* The game asked for, played to its end and its film up. */
export async function play(game, set = {}) {
  ride = window.__ride();
  A = await G[game](ride, set);
  const frame = ride.frame.bind(ride);
  ride.frame = (ms, ch, paused) => {
    frame(ms, ch, paused);
    if (lens) {
      lens.now += ms * lens.speed;
      const w = eyeOf(lens);
      for (let i = 0; i < 3; i += 1) {
        ride.cam[i] = w.eye[i];
        ride.cam[i + 3] = w.aim[i];
      }
      lens.last = w.fov;
      if (A.shot) {
        A.shot(w, lens);
      }
      A.lens(w.fov);
    }
  };
  const last = A.path[A.path.length - 1];
  return { best: A.best.filter((u) => u >= 0 && u < 0.97), ms: last.t, points: A.path.length, pick: A.pick || null };
}

/* The film at one cut: `at` the fraction it opens on. A second and a half of
 * it is run up to first, so the smoke and the dust there would be are. */
export function cue(m) {
  const { path } = A;
  const said = m.after && A.when ? A.when(m) : null;
  const i = path.findIndex((q) => (said === null ? q.u >= m.at : q.t >= said));
  const speed = m.speed || 1;
  const t0 = path[i < 0 ? path.length - 1 : i].t;
  const cut = {
    cam: m.cam, t0, t1: Math.min(path[path.length - 1].t, t0 + m.seconds * 1000 * speed), air: m.air || 1, side: m.side === 'left' ? -1 : (m.side === 'right' ? 1 : 0), far: m.far || 1, high: m.high || 1, fov: m.fov || 0, speed, now: 0, set: null,
  };
  const own = m.cam !== 'lens' && (Boolean(A.own) || m.cam === 'chase' || m.cam === 'seat');
  if (m.cam === 'lens') {
    cut.set = A.put(cut, m);
  } else if (!own) {
    cut.set = m.cam === 'trackside' ? beside(cut) : above(cut);
  }
  A.view(m.cam);
  const from = Math.max(0, t0 - (A.lead || 1500));
  A.seek(from);
  A.rate(1);
  cut.now = from;
  cut.speed = 1;
  lens = own ? null : cut;
  if (own && A.shot) {
    A.shot(null);
  }
  run(ride, (t0 - from) / 1000);
  A.rate(speed);
  cut.speed = speed;
  return { at: path[i < 0 ? path.length - 1 : i].u, t0: Math.round(t0), t1: Math.round(cut.t1), score: cut.set && cut.set.score !== undefined ? Number(cut.set.score.toFixed(2)) : null, look: cut.set && cut.set.audit ? cut.set.audit() : null };
}

/* On by so many thirtieths of a second with nothing drawn, for stills. */
export function skip(frames) {
  if (frames > 0) {
    run(ride, frames / 30);
  }
}
