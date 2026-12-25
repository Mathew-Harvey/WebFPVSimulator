/*
 * A TRACK ON REAL GROUND, as ../course.js has any other: the same object, so
 * the bike, the riders, the camera and the judge need not know which they are
 * on. What it is made of is measured (ID.data.js, by scripts/downhill-tracks.py)
 * and what it is called and built with is written by hand (ID.js).
 *
 * The ones laid out by hand are legs, each with one bend and one width. A
 * trail worn into a hill has neither, so this course says more, and what reads
 * a course asks for it where it is there:
 *   bendAt(s)      how sharply it turns there, a metre, right positive
 *   halfAt(s)      half its width
 *   riseAt(s, d)   how far the ground d metres to the left stands over the
 *                  middle: the bank of a corner, the fall of a hillside
 *   bankAt(s, d)   how steeply that rises to the left
 *   holdAt(s)      what the ground is to a tyre, 1 for good dirt
 *   roughAt(s)     how rough it rides, 0 to 1
 *   open           true: a bike leaves this ground wherever it falls away
 *                  faster than the bike does (../../../game/ridemodel.js)
 * The legs are still there, cut where the line starts and stops turning, for
 * what wants to know a corner from a straight.
 *
 * Plain arithmetic only, as in ../course.js: the plant's floor is made of it.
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

/* The bytes of scripts/downhill-tracks.py's pack(). */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function unpack(text, count) {
  const back = new Uint8Array(128);
  for (let i = 0; i < 64; i += 1) {
    back[B64.charCodeAt(i)] = i;
  }
  const n = Math.floor((text.length * 3) / 4) - (text.endsWith('==') ? 2 : (text.endsWith('=') ? 1 : 0));
  const b = new Uint8Array(n);
  for (let i = 0, j = 0; j < n; i += 4) {
    const v = (back[text.charCodeAt(i)] << 18) | (back[text.charCodeAt(i + 1)] << 12) | (back[text.charCodeAt(i + 2)] << 6) | back[text.charCodeAt(i + 3)];
    b[j] = v >> 16;
    b[j + 1] = (v >> 8) & 255;
    b[j + 2] = v & 255;
    j += 3;
  }
  const out = new Int32Array(count === undefined ? n : count);
  let k = 0;
  for (let i = 0; i < n; i += 1) {
    if (b[i] === 255) {
      out[k] = ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) - 8388608;
      i += 3;
    } else {
      out[k] = b[i] - 128;
    }
    k += 1;
  }
  return count === undefined ? out.subarray(0, k) : out;
}

/* Steps added up, once or twice. */
export function added(v, times = 1) {
  for (let q = 0; q < times; q += 1) {
    for (let i = 1; i < v.length; i += 1) {
      v[i] += v[i - 1];
    }
  }
  return v;
}

/* A grid put back from what each node is over the plane of its neighbours. */
export function planed(v, w, h, at = 0) {
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = at + j * w + i;
      v[k] += j > 0 ? (i > 0 ? v[k - w] + v[k - 1] - v[k - w - 1] : v[k - w]) : (i > 0 ? v[k - 1] : 0);
    }
  }
  return v;
}

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* A list held as a mean over w either side, twice. */
function eased(v, w) {
  const n = v.length;
  let a = v;
  for (let q = 0; q < 2; q += 1) {
    const b = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      let t = 0;
      let c = 0;
      for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k += 1) {
        t += a[k];
        c += 1;
      }
      b[i] = t / c;
    }
    a = b;
  }
  return a;
}

/* Where a list a metre a place is read between two of them. */
const read = (v, s) => {
  const t = s < 0 ? 0 : (s > v.length - 1.0001 ? v.length - 1.0001 : s);
  const i = Math.floor(t);
  return v[i] + (v[i + 1] - v[i]) * (t - i);
};

/* The value a list of stretches { s0, s1, ... } has for key at s, or
 * other. The last one that holds s speaks. */
export function stretch(list, s, key, other) {
  let out = other;
  for (const q of list || []) {
    if (s >= q.s0 && s < q.s1 && q[key] !== undefined) {
      out = q[key];
    }
  }
  return out;
}

/* How sharp a bend is a corner, a metre, and the shortest one, metres. */
const CORNER = 1 / 34;
const CORNER_M = 5;
/* Half the trail: no narrower than there is room to pick a line in and no
 * wider than a taped track is. */
const HALF_MIN = 1.55;
const HALF_MAX = 3.4;
/* No lip a bike is sent off climbs steeper than this, and nothing turns up
 * quicker than KINK a metre: past either it is a survey's edge, a deck read
 * half on and half off, and would throw a rider at the sky. */
const FACE = 0.62;
const KINK = 0.5;

/* Heights a half metre apart, eased where they do either. */
function faired(v) {
  const a = Float64Array.from(v);
  const n = a.length;
  for (let q = 0; q < 200; q += 1) {
    let bad = false;
    for (let i = 4; i < n - 4; i += 1) {
      const up = (a[i + 1] - a[i - 1]) / 100;
      const was = (a[i - 1] - a[i - 3]) / 100;
      if (up > FACE || (up - was > KINK && up > 0.2)) {
        bad = true;
        for (let k = i - 3; k <= i + 3; k += 1) {
          a[k] += ((a[k - 1] + a[k + 1]) / 2 - a[k]) * 0.5;
        }
      }
    }
    if (!bad) {
      break;
    }
  }
  return a;
}

/*
 * spec is ID.js's: { id, name, data, flights, zones, gaps, hold, rough, wide,
 * finish, ... }. Returns the course.
 */
export function realCourse(spec) {
  const D = spec.data;
  const length = D.length;
  const n = length + 1;
  const xs = added(unpack(D.x, n), 2);
  const zs = added(unpack(D.z, n), 2);
  const ups = faired(added(unpack(D.up, 2 * length + 1), 2));
  const halves = added(unpack(D.half, n));
  const W = D.cutN;
  const mid = (W - 1) / 2;
  const cut = Float64Array.from(planed(unpack(D.cut, n * W), W, n));
  /* and what was dug and packed on it for the race since: a bank `up` metres
   * high along the outside of a corner, on the side a rider goes out to */
  for (const q of spec.berms || []) {
    for (let i = Math.max(0, q.s0); i < Math.min(n, q.s1); i += 1) {
      const a = clamp(Math.min(i - q.s0, q.s1 - i) / 4, 0, 1);
      for (let k = 0; k < W; k += 1) {
        const t = clamp((q.side * (k - mid) * D.cutStep + 0.4) / 3, 0, 1);
        cut[i * W + k] += 50 * q.up * a * t * (0.4 + 0.6 * t);
      }
    }
  }

  /* THE LINE, and which way it goes at each metre of it. */
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    let hx = xs[b] - xs[a];
    let hz = zs[b] - zs[a];
    const l = Math.sqrt(hx * hx + hz * hz) || 1;
    hx /= l;
    hz /= l;
    points.push({
      x: xs[i] / 100, z: zs[i] / 100, hx, hz, s: i, base: 0, leg: 0,
    });
  }
  const raw = new Float64Array(n);
  for (let i = 1; i < n - 1; i += 1) {
    const a = points[i - 1];
    const b = points[i + 1];
    raw[i] = (a.hx * b.hz - a.hz * b.hx) / 2;
  }
  const bend = eased(raw, 1);
  const bendAt = (s) => read(bend, s);

  /* ITS WIDTH. */
  let half = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const w = stretch(spec.wide, i, 'half', halves[i] / 20);
    half[i] = clamp(w, HALF_MIN, HALF_MAX);
  }
  half = eased(half, 3);
  const halfAt = (s) => read(half, s);

  /*
   * WHAT IS RIDDEN, the height every half metre, and what has been built on
   * it since it was measured or that no survey sees: a gap is { s0, s1, lip,
   * ramp, deep }, a kicker lip metres high over ramp metres of run up,
   * then nothing under the wheels until s1.
   */
  const PS = [];
  const PH = [];
  const gaps = (spec.gaps || []).slice().sort((a, b) => a.s0 - b.s0);
  const bare = (s) => {
    const t = clamp(s, 0, length - 1e-6) * 2;
    const i = Math.floor(t);
    return (ups[i] + (ups[i + 1] - ups[i]) * (t - i)) / 100;
  };
  const lifts = spec.lifts || [];
  const built = (s) => {
    let h = bare(s);
    for (const g of gaps) {
      const ramp = g.ramp || 5;
      if (g.lip && s > g.s0 - ramp && s <= g.s0) {
        const t = (s - (g.s0 - ramp)) / ramp;
        h += g.lip * t * t;
      }
      const land = g.land || 6;
      if (g.up && s >= g.s1 && s < g.s1 + land) {
        const t = 1 - (s - g.s1) / land;
        h += g.up * t * t * (3 - 2 * t);
      }
    }
    /* a table, a roller, a step up: up metres over s0 to s1, at full
     * height from t0 to t1 of the way along */
    for (const q of lifts) {
      if (s > q.s0 && s < q.s1) {
        const t = (s - q.s0) / (q.s1 - q.s0);
        const t0 = q.t0 === undefined ? 0.4 : q.t0;
        const t1 = q.t1 === undefined ? 0.6 : q.t1;
        const u = t < t0 ? t / t0 : (t > t1 ? (1 - t) / (1 - t1) : 1);
        h += q.up * u * u * (3 - 2 * u);
      }
    }
    return h;
  };
  const faces = [];
  const push = (s, h) => {
    PS.push(s);
    PH.push(h);
  };
  let g = 0;
  for (let k = 0; k <= 2 * length; k += 1) {
    const s = k / 2;
    while (g < gaps.length && gaps[g].s0 <= s) {
      const q = gaps[g];
      const top = built(q.s0);
      const under = (u) => Math.min(bare(u), top - (q.deep || 1.2) * 0.98);
      push(q.s0, top);
      push(q.s0, under(q.s0));
      for (let u = Math.ceil(q.s0 * 2 + 0.01) / 2; u < q.s1; u += 0.5) {
        push(u, under(u));
      }
      const land = built(q.s1);
      push(q.s1, under(q.s1));
      push(q.s1, land);
      faces.push({
        s: q.s0, top, bottom: under(q.s0), leg: 0, kind: 'lip', face: 1,
      });
      faces.push({
        s: q.s1, top: land, bottom: under(q.s1), leg: 0, kind: 'landing', face: -1,
      });
      k = Math.max(k, Math.ceil(q.s1 * 2 + 0.01));
      g += 1;
    }
    if (k <= 2 * length && k / 2 > PS[PS.length - 1] - 1e-9 || !PS.length) {
      push(k / 2, built(k / 2));
    }
  }
  /* read by bisection: a sheer place is two heights at one s */
  const surf = (s) => {
    const m = PS.length;
    if (s <= PS[0]) {
      return PH[0];
    }
    if (s >= PS[m - 1]) {
      return PH[m - 1];
    }
    let lo = Math.max(0, Math.min(m - 2, Math.floor(s * 2) - 2));
    let hi = Math.min(m - 1, lo + 5);
    if (!(PS[lo] <= s && PS[hi] > s)) {
      lo = 0;
      hi = m - 1;
    }
    while (hi - lo > 1) {
      const q = (lo + hi) >> 1;
      if (PS[q] <= s) {
        lo = q;
      } else {
        hi = q;
      }
    }
    const span = PS[hi] - PS[lo];
    return span > 1e-9 ? PH[lo] + (PH[hi] - PH[lo]) * ((s - PS[lo]) / span) : PH[hi];
  };

  /* THE CUT ACROSS, metres over the middle at d to the left. A deck or a
   * bridge is level across whatever is under it. */
  const flat = [];
  for (let i = 0; i < n; i += 1) {
    flat.push(stretch(spec.decks, i, 'flat', 1));
  }
  const node = (i, k) => (cut[i * W + k] / 50) * flat[i];
  const riseAt = (s, d) => {
    const t = clamp(s, 0, length - 1e-6);
    const i = Math.floor(t);
    const f = t - i;
    const u = clamp(d / D.cutStep + mid, 0, W - 1.0001);
    const k = Math.floor(u);
    const e = u - k;
    const a = node(i, k) + (node(i, k + 1) - node(i, k)) * e;
    const b = node(i + 1, k) + (node(i + 1, k + 1) - node(i + 1, k)) * e;
    return a + (b - a) * f;
  };
  const bankAt = (s, d) => {
    /* over a bike's own length and a bar's width: not one stone's */
    let t = 0;
    for (let q = -1; q <= 1; q += 1) {
      t += riseAt(s + q, d + 0.6) - riseAt(s + q, d - 0.6);
    }
    return t / 3.6;
  };

  /* THE LEGS: a corner is where it turns one way hard enough for long
   * enough, and what is between two is a straight. */
  const kind = new Int8Array(n);
  for (let i = 0; i < n; i += 1) {
    kind[i] = bend[i] > CORNER ? 1 : (bend[i] < -CORNER ? -1 : 0);
  }
  const runs = [];
  for (let i = 0; i < n - 1; i += 1) {
    const r = runs[runs.length - 1];
    if (r && r.kind === kind[i]) {
      r.s1 = i + 1;
    } else {
      runs.push({ kind: kind[i], s0: i, s1: i + 1 });
    }
  }
  const legs = [];
  for (const r of runs) {
    const was = legs[legs.length - 1];
    const k = r.kind !== 0 && r.s1 - r.s0 >= CORNER_M ? r.kind : 0;
    if (was && (was.kind === k || (k === 0 && r.s1 - r.s0 < 3))) {
      was.s1 = r.s1;
    } else {
      legs.push({ kind: k, s0: r.s0, s1: r.s1 });
    }
  }
  const finishS = spec.finish || length - 24;
  legs.forEach((l, index) => {
    let turn = 0;
    let wide = 0;
    for (let i = l.s0; i < l.s1; i += 1) {
      turn += bend[i];
      wide += half[i];
    }
    l.index = index;
    l.len = l.s1 - l.s0;
    l.turn = l.kind ? (turn * 180) / 3.141592653589793 : 0;
    l.half = wide / l.len;
    l.grade = (surf(l.s0) - surf(l.s1)) / l.len;
    l.berm = l.kind;
    l.axis = null;
    l.f = index === 0 ? { kind: 'start' } : (finishS >= l.s0 && finishS < l.s1 ? { kind: 'finish', at: finishS - l.s0 } : null);
    for (let i = l.s0; i <= l.s1; i += 1) {
      points[i].leg = index;
    }
  });
  for (const f of faces) {
    f.leg = points[Math.floor(f.s)].leg;
  }
  for (const p of points) {
    p.base = surf(p.s);
  }

  /* THE FLIGHTS a good rider makes of it, ridden once and written down
   * (scripts/downhill-run.js): where the riders the page sends are drawn. */
  const flights = (spec.flights || []).map((f) => ({
    a: f[0], b: f[1], ha: Math.max(surf(f[0] - 1e-6), surf(f[0] - 0.06)) + 0.05, hb: surf(f[1] + 1e-6) + 0.05, apex: f[2], kind: gaps.some((q) => q.s0 >= f[0] - 1 && q.s0 < f[1]) ? 'gap' : 'jump', name: '', floor: surf((f[0] + f[1]) / 2), depth: 1,
  }));
  const rideH = (s) => {
    for (let i = 0; i < flights.length; i += 1) {
      const f = flights[i];
      if (s > f.a && s < f.b) {
        const t = (s - f.a) / (f.b - f.a);
        const h = f.ha + (f.hb - f.ha) * t + 4 * f.apex * t * (1 - t);
        const u = surf(s);
        return h > u ? h : u;
      }
    }
    return surf(s);
  };

  const hold = new Float64Array(n);
  const rough = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    hold[i] = stretch(spec.ground, i, 'hold', 1);
    rough[i] = stretch(spec.ground, i, 'rough', 0.3);
  }
  const holds = eased(hold, 2);
  const roughs = eased(rough, 2);
  return {
    id: spec.id,
    name: spec.name,
    spec,
    open: true,
    start: { x: points[0].x, z: points[0].z, h: surf(0), heading: 0 },
    length,
    points,
    profile: { S: PS, H: PH },
    surf,
    rideH,
    rideLine: rideH,
    legs,
    flights,
    faces,
    gaps,
    zones: (spec.zones || []).map((z) => ({ kind: 'feature', ...z })),
    startS: 0,
    finishS,
    bend,
    bendAt,
    halfAt,
    riseAt,
    bankAt,
    /* ./relief.js puts its own here once the ground is built */
    reliefAt: () => 0,
    holdAt: (s) => read(holds, s),
    roughAt: (s) => read(roughs, s),
    groundAt: (s) => stretch(spec.ground, s, 'kind', 'dirt'),
  };
}
