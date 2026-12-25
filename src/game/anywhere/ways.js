/*
 * ways.js: what there is to drive on a map nobody laid out for cars. Pure: no
 * Three.js, no DOM.
 *
 * THREE KINDS OF WAY, best first, and a map has every one it can.
 *   road    a road of the map's own, all the way round it or from end to end
 *   gates   the way round the map's gates, in the order they are flown: through
 *           each one a car fits through and past the side of the rest
 *   lap     a lap laid round what is open, so an empty field has one
 * Each is a line down its middle, how wide it is, and whether it can be raced
 * on: a loop, long and wide enough, that never meets itself.
 *
 * HOW A WAY IS FOUND. The plot is looked at on a grid: how far each place is
 * from the nearest thing that would stop a car. A route is walked from place
 * to place on it, and then the line is worked like a band of rubber: eased
 * until no bend is tighter than a car turns, pushed off whatever it is too
 * near, and held to its places while it can be. A place that cannot be got to,
 * or that makes a bend no car could take, is left out and the rest is walked
 * again. What comes back has been measured, and nothing is promised that was
 * not.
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

/* The tightest a way bends, m, and the least half of a way is wide. */
const TIGHT = 9;
const THIN = 2.4;
const WIDE = 5;
/* A gate this open, m, is driven through; another is passed this far off. */
const THROUGH = 4.2;
const BESIDE = 4;
/* What a judged run and a race want of a way, m. */
const RUN_LEAST = 80;
const LAP_LEAST = 90;
const RACE_LEAST = 170;
const RACE_HALF = 3.2;
const SPACE = 2;
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));

/* The least distance from (x, z) to a wall that meets a car there. */
function gapTo(S, x, z, y, most) {
  let best = most;
  const { d } = S;
  S.at(y).each(x, z, (i) => {
    const o = i * 6;
    const ex = d[o + 2] - d[o];
    const ez = d[o + 3] - d[o + 1];
    const L = ex * ex + ez * ez;
    const u = L > 0 ? clamp(((x - d[o]) * ex + (z - d[o + 1]) * ez) / L, 0, 1) : 0;
    const dx = x - d[o] - ex * u;
    const dz = z - d[o + 1] - ez * u;
    const q = Math.sqrt(dx * dx + dz * dz) - d[o + 4];
    if (q < best) {
      best = q;
    }
  });
  return best;
}

/* The plot on a grid: room to the nearest thing, m, at each place. */
export class Plan {
  constructor(G, S, { x0, z0, x1, z1 }) {
    this.G = G;
    this.S = S;
    const wide = x1 - x0;
    const deep = z1 - z0;
    this.g = Math.max(1, Math.sqrt((wide * deep) / 42000));
    this.x0 = x0;
    this.z0 = z0;
    this.x1 = x1;
    this.z1 = z1;
    this.nx = Math.max(2, Math.floor(wide / this.g) + 1);
    this.nz = Math.max(2, Math.floor(deep / this.g) + 1);
    const n = this.nx * this.nz;
    this.room = new Float32Array(n);
    for (let j = 0; j < this.nz; j += 1) {
      for (let i = 0; i < this.nx; i += 1) {
        this.room[j * this.nx + i] = this.look(x0 + i * this.g, z0 + j * this.g);
      }
    }
  }

  look(x, z) {
    const { G } = this;
    const edge = Math.min(x - this.x0, this.x1 - x, z - this.z0, this.z1 - z);
    if (edge < 1) {
      return 0;
    }
    const y = G.floor(x, z);
    if (G.within(x, z, y)) {
      return 0;
    }
    if (G.land) {
      const e = 1.5;
      const sx = (G.open(x + e, z) - G.open(x - e, z)) / (2 * e);
      const sz = (G.open(x, z + e) - G.open(x, z - e)) / (2 * e);
      if (sx * sx + sz * sz > 0.1) {
        return 0;
      }
    }
    return Math.max(0, Math.min(edge, gapTo(this.S, x, z, y, 6)));
  }

  /* The room at (x, z), read off the grid. */
  at(x, z) {
    const f = clamp((x - this.x0) / this.g, 0, this.nx - 1.001);
    const h = clamp((z - this.z0) / this.g, 0, this.nz - 1.001);
    const i = Math.floor(f);
    const j = Math.floor(h);
    const u = f - i;
    const v = h - j;
    const R = this.room;
    const k = j * this.nx + i;
    return (R[k] * (1 - u) + R[k + 1] * u) * (1 - v) + (R[k + this.nx] * (1 - u) + R[k + this.nx + 1] * u) * v;
  }

  cell(x, z) {
    const i = clamp(Math.round((x - this.x0) / this.g), 0, this.nx - 1);
    const j = clamp(Math.round((z - this.z0) / this.g), 0, this.nz - 1);
    return j * this.nx + i;
  }

  place(k) {
    return { x: this.x0 + (k % this.nx) * this.g, z: this.z0 + Math.floor(k / this.nx) * this.g };
  }

  /* Every place that can be got to from a place, `need` m wide: marked. */
  spread(from, need, mark, into) {
    const { nx, nz, room } = this;
    if (room[from] < need) {
      return 0;
    }
    const q = [from];
    into[from] = mark;
    for (let h = 0; h < q.length; h += 1) {
      const k = q[h];
      const i = k % nx;
      const j = (k - i) / nx;
      const go = (m) => {
        if (!into[m] && room[m] >= need) {
          into[m] = mark;
          q.push(m);
        }
      };
      if (i > 0) go(k - 1);
      if (i < nx - 1) go(k + 1);
      if (j > 0) go(k - nx);
      if (j < nz - 1) go(k + nx);
    }
    return q.length;
  }

  /* The biggest place there is, and the nearest of it to the start. */
  open(near, need = 1.7) {
    const n = this.nx * this.nz;
    const into = new Uint16Array(n);
    let mark = 0;
    let best = 0;
    let most = 0;
    let mine = 0;
    let far = Infinity;
    for (let k = 0; k < n && mark < 60000; k += 1) {
      if (!into[k] && this.room[k] >= need) {
        mark += 1;
        const size = this.spread(k, need, mark, into);
        if (size > most) {
          most = size;
          best = mark;
        }
      }
    }
    this.zone = into;
    this.main = best;
    this.area = most * this.g * this.g;
    if (!near) {
      return -1;
    }
    /* flat, and with room to turn round in if there is any such place */
    for (const want of [4, 2.6, need]) {
      mine = -1;
      far = Infinity;
      for (let k = 0; k < n; k += 1) {
        if (into[k] === best && this.room[k] >= want) {
          const p = this.place(k);
          const d = (p.x - near.x) ** 2 + (p.z - near.z) ** 2;
          if (d < far) {
            far = d;
            mine = k;
          }
        }
      }
      if (mine >= 0) {
        return mine;
      }
    }
    return -1;
  }

  /* From one place to another, as grid places, or null. Wide ways are worth
   * going round for. */
  walk(a, b, need) {
    const { nx, nz, room } = this;
    const n = nx * nz;
    if (!this.cost) {
      this.cost = new Float32Array(n);
      this.came = new Int32Array(n);
      this.seen = new Uint32Array(n);
      this.run = 0;
    }
    this.run += 1;
    const {
      cost, came, seen, run,
    } = this;
    const heap = [];
    const key = [];
    const push = (k, f) => {
      let i = heap.length;
      heap.push(k);
      key.push(f);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (key[p] <= f) {
          break;
        }
        heap[i] = heap[p];
        key[i] = key[p];
        i = p;
      }
      heap[i] = k;
      key[i] = f;
    };
    const pop = () => {
      const top = heap[0];
      const k = heap.pop();
      const f = key.pop();
      const m = heap.length;
      if (m) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= m) {
            break;
          }
          if (c + 1 < m && key[c + 1] < key[c]) {
            c += 1;
          }
          if (key[c] >= f) {
            break;
          }
          heap[i] = heap[c];
          key[i] = key[c];
          i = c;
        }
        heap[i] = k;
        key[i] = f;
      }
      return top;
    };
    const bi = b % nx;
    const bj = (b - bi) / nx;
    const left = (k) => {
      const i = k % nx;
      const j = (k - i) / nx;
      return Math.sqrt((i - bi) ** 2 + (j - bj) ** 2);
    };
    cost[a] = 0;
    came[a] = -1;
    seen[a] = run;
    push(a, left(a));
    while (heap.length) {
      const k = pop();
      if (k === b) {
        const out = [];
        for (let q = b; q >= 0; q = came[q]) {
          out.push(q);
        }
        return out.reverse();
      }
      const i = k % nx;
      const j = (k - i) / nx;
      for (let dj = -1; dj <= 1; dj += 1) {
        for (let di = -1; di <= 1; di += 1) {
          const p = i + di;
          const q = j + dj;
          if ((!di && !dj) || p < 0 || q < 0 || p >= nx || q >= nz) {
            continue;
          }
          const m = q * nx + p;
          const r = room[m];
          if (r < need && m !== b) {
            continue;
          }
          const c = cost[k] + (di && dj ? 1.4142 : 1) * (1 + 1.6 * Math.max(0, (5.4 - r) / 5.4));
          if (seen[m] !== run || c < cost[m]) {
            seen[m] = run;
            cost[m] = c;
            came[m] = k;
            push(m, c + left(m));
          }
        }
      }
    }
    return null;
  }
}

/* A line of points, one every SPACE m or so. */
function even(P, closed, space = SPACE) {
  const Q = closed ? [...P, P[0]] : P;
  const S = [0];
  for (let i = 1; i < Q.length; i += 1) {
    S.push(S[i - 1] + Math.hypot(Q[i].x - Q[i - 1].x, Q[i].z - Q[i - 1].z));
  }
  const L = S[S.length - 1];
  const n = Math.max(4, Math.round(L / space));
  const out = [];
  let j = 0;
  for (let i = 0; i < n + (closed ? 0 : 1); i += 1) {
    const s = (i * L) / n;
    while (j < S.length - 2 && S[j + 1] < s) {
      j += 1;
    }
    const u = S[j + 1] > S[j] ? (s - S[j]) / (S[j + 1] - S[j]) : 0;
    out.push({ x: Q[j].x + (Q[j + 1].x - Q[j].x) * u, z: Q[j].z + (Q[j + 1].z - Q[j].z) * u });
  }
  out.long = L;
  return out;
}

/* One over the radius at each point of a loop, by the points 4 m each side. */
function bend(P, i, w) {
  const n = P.length;
  const a = P[(i + n - w) % n];
  const b = P[i];
  const c = P[(i + w) % n];
  const ux = b.x - a.x;
  const uz = b.z - a.z;
  const vx = c.x - b.x;
  const vz = c.z - b.z;
  const l = Math.sqrt((ux * ux + uz * uz) * (vx * vx + vz * vz)) || 1;
  const s = clamp((ux * vz - uz * vx) / l, -1, 1);
  const turn = Math.atan2(s, (ux * vx + uz * vz) / l);
  return (2 * turn) / (Math.sqrt(ux * ux + uz * uz) + Math.sqrt(vx * vx + vz * vz) || 1);
}

/*
 * THE BAND OF RUBBER. `P` a loop of points, `pins` the places it is meant to
 * go by, { x, z, give }: how far off it may be. Returns the loop as it lies,
 * with { tight, thin, off }: the tightest bend, the least room, and the pin
 * nearest to the worst of it.
 */
function lay(plan, P0, pins, stiff) {
  let P = even(P0, true);
  const want = WIDE + 0.8;
  for (let round = 0; round < 260; round += 1) {
    if (round % 20 === 19) {
      P = even(P, true);
    }
    const n = P.length;
    if (n < 12) {
      return null;
    }
    const Q = new Array(n);
    const late = round > 200;
    for (let i = 0; i < n; i += 1) {
      const p = P[i];
      const a = P[(i + n - 2) % n];
      const b = P[(i + 2) % n];
      const c = P[(i + n - 1) % n];
      const d = P[(i + 1) % n];
      const k = Math.abs(bend(P, i, 2));
      const hard = clamp((k * TIGHT * stiff - 0.8) / 0.4, 0, 1);
      const f = 0.12 + 0.55 * hard;
      let x = p.x + ((a.x + b.x + c.x + d.x) / 4 - p.x) * f;
      let z = p.z + ((a.z + b.z + c.z + d.z) / 4 - p.z) * f;
      const r = plan.at(x, z);
      if (r < want) {
        const e = plan.g;
        const gx = plan.at(x + e, z) - plan.at(x - e, z);
        const gz = plan.at(x, z + e) - plan.at(x, z - e);
        const l = Math.sqrt(gx * gx + gz * gz);
        if (l > 1e-4) {
          /* harder the nearer it is */
          const by = Math.min(0.5, (want - r) * (r < THIN + 0.5 ? 0.35 : 0.07));
          x += (gx / l) * by;
          z += (gz / l) * by;
        }
      }
      Q[i] = { x, z };
    }
    /* held to its pins, less and less where it is bent too hard for it */
    for (const pin of pins) {
      let at = -1;
      let far = Infinity;
      for (let i = 0; i < n; i += 1) {
        const q = (Q[i].x - pin.x) ** 2 + (Q[i].z - pin.z) ** 2;
        if (q < far) {
          far = q;
          at = i;
        }
      }
      const off = Math.sqrt(far);
      if (off > pin.give) {
        const pull = ((off - pin.give) / off) * (late ? 0.1 : 0.3);
        const dx = (pin.x - Q[at].x) * pull;
        const dz = (pin.z - Q[at].z) * pull;
        for (let w = -5; w <= 5; w += 1) {
          const q = Q[(at + n + w) % n];
          const s = 1 - Math.abs(w) / 6;
          q.x += dx * s;
          q.z += dz * s;
        }
      }
    }
    P = Q;
  }
  P = even(P, true);
  return P;
}

/* How a laid loop came out. */
function measure(plan, P, least, pins) {
  const n = P.length;
  let tight = 1e9;
  let thin = 1e9;
  let worst = 0;
  let sad = -1;
  let ok = true;
  const rooms = [];
  for (let i = 0; i < n; i += 1) {
    const r = 1 / Math.max(1e-6, Math.abs(bend(P, i, 2)));
    const w = plan.at(P[i].x, P[i].z);
    rooms.push(w);
    /* through a gate is over in a moment and may be nearer */
    const need = pins.some((p) => p.open && (p.x - P[i].x) ** 2 + (p.z - P[i].z) ** 2 < 36) ? THIN + 0.2 : least;
    ok = ok && r >= TIGHT * 0.82 && w >= need;
    tight = Math.min(tight, r);
    thin = Math.min(thin, w);
    const bad = Math.max((TIGHT * 0.82) / r, need / Math.max(0.05, w));
    if (bad > sad) {
      sad = bad;
      worst = i;
    }
  }
  return {
    tight, thin, worst, rooms, long: P.long, ok,
  };
}

/* Where a loop meets itself: 0 nowhere, 1 it crosses, 2 it comes back along
 * itself the other way. */
function meets(P, half) {
  const n = P.length;
  const ds = P.long / n;
  const far = Math.ceil((half * 5 + 14) / ds);
  let out = 0;
  for (let i = 0; i < n; i += 1) {
    const a = P[i];
    const a2 = P[(i + 1) % n];
    for (let j = i + far; j < n && n - j + i >= far; j += 1) {
      const b = P[j];
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      if (dx * dx + dz * dz < half * half * 4.8) {
        const b2 = P[(j + 1) % n];
        const dot = ((a2.x - a.x) * (b2.x - b.x) + (a2.z - a.z) * (b2.z - b.z)) / (ds * ds);
        out = Math.max(out, dot < -0.45 ? 2 : 1);
      }
    }
  }
  return out;
}

/* From one place to the next as a car would, out of the one the way it is
 * driven and into the other the same: null where something is in the way. */
function swing(plan, a, b) {
  if (a.hx === undefined || b.hx === undefined) {
    return null;
  }
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  const m = clamp(far * 1.15, 12, 60);
  const n = Math.max(6, Math.ceil(far));
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const t = i / n;
    const t2 = t * t;
    const t3 = t2 * t;
    const p = 2 * t3 - 3 * t2 + 1;
    const q = t3 - 2 * t2 + t;
    const r = -2 * t3 + 3 * t2;
    const s = t3 - t2;
    const x = p * a.x + q * m * a.hx + r * b.x + s * m * b.hx;
    const z = p * a.z + q * m * a.hz + r * b.z + s * m * b.hz;
    if (plan.at(x, z) < 1) {
      return null;
    }
    out.push({ x, z });
  }
  return out;
}

/* A loop by its places: walked, laid, and walked again without the place
 * that spoils it, until it is one a car can drive. */
function loopBy(plan, places, least = 3, stiff = 1.2, need = 3.4) {
  let pins = places.slice();
  while (pins.length >= least) {
    const cells = pins.map((p) => plan.cell(p.x, p.z));
    let P = [];
    let lost = -1;
    for (let i = 0; i < pins.length; i += 1) {
      const curve = swing(plan, pins[i], pins[(i + 1) % pins.length]);
      if (curve) {
        P.push(...curve);
        continue;
      }
      const leg = plan.walk(cells[i], cells[(i + 1) % pins.length], THIN + 0.3);
      if (!leg) {
        lost = (i + 1) % pins.length;
        break;
      }
      for (let q = 0; q < leg.length - 1; q += 1) {
        P.push(plan.place(leg[q]));
      }
    }
    if (lost < 0 && P.length > 8) {
      P = lay(plan, P, pins, stiff);
      const M = P && measure(plan, P, need, pins);
      if (M && M.ok && M.long >= LAP_LEAST) {
        return { P, M, pins };
      }
      if (P) {
        const w = P[M.worst];
        let far = Infinity;
        pins.forEach((p, i) => {
          const d = (p.x - w.x) ** 2 + (p.z - w.z) ** 2;
          if (d < far) {
            far = d;
            lost = i;
          }
        });
      }
    }
    if (lost < 0) {
      lost = pins.length - 1;
    }
    pins = pins.filter((p, i) => i !== lost);
  }
  return null;
}

/* How wide a way is, all along it: what a corner of it has at least, less a
 * hand's width, and no wider than a road. */
function halfOf(M, most = WIDE) {
  const r = M.rooms.slice().sort((a, b) => a - b);
  return clamp(Math.min(r[0] + 0.3, r[Math.floor(r.length * 0.04)]) - 0.4, THIN, most);
}

/* The side a way goes round a gate too small for a car: the one that turns
 * least. */
function placesOf(plan, gates) {
  const n = gates.length;
  const could = gates.map((g) => {
    /* across it: it is flown along (-sin, -cos) */
    const rx = Math.cos(g.yaw);
    const rz = -Math.sin(g.yaw);
    const out = [];
    const add = (x, z, give, open = false) => {
      if (plan.at(x, z) >= THIN + 0.3 && plan.zone[plan.cell(x, z)] === plan.main) {
        out.push({
          x, z, give, open, hx: -Math.sin(g.yaw), hz: -Math.cos(g.yaw),
        });
      }
    };
    if (g.open) {
      add(g.x, g.z, 0.4, true);
    }
    if (!out.length) {
      const off = g.wide / 2 + BESIDE;
      const cx = g.pole ? g.pole.x : g.x;
      const cz = g.pole ? g.pole.z : g.z;
      if (g.pole) {
        /* a flag is gone round on the side it is flown round */
        const dx = g.x - cx;
        const dz = g.z - cz;
        const l = Math.hypot(dx, dz) || 1;
        add(cx + (dx / l) * BESIDE, cz + (dz / l) * BESIDE, 2);
      } else {
        for (const far of [off, off + 3]) {
          add(cx + rx * far, cz + rz * far, 2);
          add(cx - rx * far, cz - rz * far, 2);
          if (out.length) {
            break;
          }
        }
      }
    }
    return out;
  });
  const list = could.filter((c) => c.length);
  if (list.length < 2) {
    return list.map((c) => c[0]);
  }
  /* the shortest way through one of each, all the way round */
  let best = null;
  let least = Infinity;
  for (let s = 0; s < list[0].length; s += 1) {
    let cost = list[0].map((q, i) => (i === s ? 0 : Infinity));
    const back = [];
    for (let i = 1; i <= list.length; i += 1) {
      const from = list[i - 1];
      const to = list[i % list.length];
      const next = [];
      const by = [];
      for (let b = 0; b < to.length; b += 1) {
        let w = Infinity;
        let at = 0;
        for (let a = 0; a < from.length; a += 1) {
          const c = cost[a] + Math.hypot(to[b].x - from[a].x, to[b].z - from[a].z);
          if (c < w) {
            w = c;
            at = a;
          }
        }
        next.push(w);
        by.push(at);
      }
      back.push(by);
      cost = next;
    }
    if (cost[s] < least) {
      least = cost[s];
      const pick = [];
      let at = s;
      for (let i = back.length - 1; i >= 0; i -= 1) {
        at = back[i][at];
        pick.unshift(at);
      }
      best = pick;
    }
  }
  return n && best ? best.map((q, i) => list[i][q]) : [];
}

/* A number of its own for each map, for the shape of a lap laid on it. */
function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/* A lap round what is open: out near the edge of it, in and out as it goes. */
function laid(plan, id) {
  let sx = 0;
  let sz = 0;
  let n = 0;
  for (let k = 0; k < plan.zone.length; k += 1) {
    if (plan.zone[k] === plan.main) {
      const p = plan.place(k);
      sx += p.x;
      sz += p.z;
      n += 1;
    }
  }
  if (!n) {
    return null;
  }
  const cx = sx / n;
  const cz = sz / n;
  const seed = seedOf(id);
  const reach = Math.hypot(plan.x1 - plan.x0, plan.z1 - plan.z0);
  /* a big field is not all lapped: a lap of a kilometre is long enough */
  const most = Math.min(reach, 190);
  const spokes = clamp(Math.round(Math.sqrt(plan.area) / 9), 7, 14);
  let best = null;
  for (const deep of [0.36, 0.2, 0]) {
    const places = [];
    for (let i = 0; i < spokes; i += 1) {
      const a = (i / spokes) * Math.PI * 2 + (seed % 97) / 97;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      let out = 0;
      for (let r = 4; r < most; r += 1.5) {
        const x = cx + ux * r;
        const z = cz + uz * r;
        if (x < plan.x0 || x > plan.x1 || z < plan.z0 || z > plan.z1) {
          break;
        }
        if (plan.at(x, z) >= WIDE && plan.zone[plan.cell(x, z)] === plan.main) {
          out = r;
        }
      }
      if (out > 10) {
        const turn = (seed >>> (i % 24)) & 1;
        const r = out * (i % 2 ? 1 - deep * (0.6 + 0.4 * turn) : 1 - deep * 0.15 * turn);
        for (let q = r; q > 6; q -= 1.5) {
          const x = cx + ux * q;
          const z = cz + uz * q;
          if (plan.at(x, z) >= THIN + 1.2 && plan.zone[plan.cell(x, z)] === plan.main) {
            places.push({ x, z, give: 2.5 });
            break;
          }
        }
      }
    }
    const got = loopBy(plan, places, 4, 1, THIN + 0.45);
    if (got && !meets(got.P, halfOf(got.M))) {
      const half = halfOf(got.M);
      /* wide enough to pass on is better than a pretty shape */
      if (half >= RACE_HALF + 0.5) {
        return got;
      }
      if (!best || half > halfOf(best.M) + 0.2) {
        best = got;
      }
    }
  }
  return best;
}

/* The map's roads: each one that is clear for a car, or the longest of it
 * that is. */
function roadWays(plan, G, S, roads) {
  const out = [];
  for (const r of roads) {
    if (r.width < 4.6) {
      continue;
    }
    const P = even(r.pts, r.closed, 1);
    const n = P.length;
    const free = P.map((p) => {
      const y = G.floor(p.x, p.z);
      return gapTo(S, p.x, p.z, y, 6) >= 1.9;
    });
    if (free.every(Boolean)) {
      if (P.long >= RUN_LEAST) {
        out.push({ P, closed: r.closed, half: r.width / 2, long: P.long });
      }
      continue;
    }
    let best = [0, 0];
    let from = -1;
    for (let i = 0; i < (r.closed ? 2 * n : n) + 1; i += 1) {
      const ok = i < (r.closed ? 2 * n : n) && free[i % n];
      if (ok && from < 0) {
        from = i;
      } else if (!ok && from >= 0) {
        if (i - from > best[1] - best[0]) {
          best = [from, i];
        }
        from = -1;
      }
    }
    /* short of what blocks it by a car and a half */
    const Q = [];
    for (let i = best[0] + 7; i < best[1] - 7; i += 1) {
      Q.push(P[i % n]);
    }
    if (Q.length >= RUN_LEAST) {
      const E = even(Q, false, 1);
      out.push({ P: E, closed: false, half: r.width / 2, long: E.long, cut: true });
    }
  }
  return out.sort((a, b) => (b.closed ? 1 : 0) - (a.closed ? 1 : 0) || b.long - a.long);
}

/*
 * WHAT THERE IS TO DRIVE. `m` is the map:
 *   id, ground, sides, box { x0, z0, x1, z1 }, spawn { x, z, yaw }
 *   roads   [{ pts: [{ x, z }], width, closed }]
 *   gates   [{ x, z, yaw, wide, open, pole }], in the order they are flown
 * Returns { ways, start, race, trial, why }: `start` null when no car fits
 * anywhere, `race` and `trial` the way for each or -1, `why` a line for what
 * there is not.
 */
export function waysOf(m) {
  const { ground: G, sides: S } = m;
  const plan = new Plan(G, S, m.box);
  const spawn = m.spawn || { x: (m.box.x0 + m.box.x1) / 2, z: (m.box.z0 + m.box.z1) / 2 };
  const seat = plan.open(spawn);
  const ways = [];
  const add = (kind, name, P, closed, half, long, more = {}) => {
    const met = closed ? meets(P, half) : 0;
    ways.push({
      kind, name, pts: P.map((p) => ({ x: p.x, z: p.z })), closed, half, long, met, race: closed && long >= RACE_LEAST && half >= RACE_HALF && !met, trial: closed && long >= LAP_LEAST, ...more,
    });
  };
  const roads = roadWays(plan, G, S, m.roads || []);
  roads.slice(0, 6).forEach((r, i) => add('road', roads.length > 1 ? `Road ${i + 1}` : 'The road', r.P, r.closed, r.half, r.long, { cut: Boolean(r.cut) }));
  if (seat >= 0) {
    const gates = m.gates || [];
    if (gates.length > 1) {
      const places = placesOf(plan, gates);
      const got = loopBy(plan, places);
      /* how many it really goes through or by */
      const by = got ? gates.filter((g) => {
        const reach = g.wide / 2 + BESIDE + 2.5;
        return got.P.some((p) => (p.x - g.x) ** 2 + (p.z - g.z) ** 2 < reach * reach);
      }).length : 0;
      if (got && by >= Math.max(3, gates.length * 0.4)) {
        add('gates', 'Round the gates', got.P, true, halfOf(got.M), got.M.long, { by, of: gates.length });
      }
    }
    if (!ways.some((w) => w.race)) {
      const got = laid(plan, m.id || '');
      if (got) {
        add('lap', 'Round the map', got.P, true, halfOf(got.M), got.M.long);
      }
    }
  }
  const race = ways.findIndex((w) => w.race);
  const trial = race >= 0 ? race : ways.findIndex((w) => w.trial);
  let start = null;
  if (seat >= 0) {
    const p = plan.place(seat);
    /* facing where there is most room */
    let best = -1;
    for (let q = 0; q < 16; q += 1) {
      const hx = Math.cos((q * Math.PI) / 8);
      const hz = Math.sin((q * Math.PI) / 8);
      const y = G.floor(p.x, p.z);
      const far = S.at(y).ray(p.x, p.z, hx, hz, 40);
      if (far > best + 0.5) {
        best = far;
        start = {
          x: p.x, z: p.z, hx, hz, y, room: far,
        };
      }
    }
  }
  return {
    ways, start, race, trial, why: whyOf(start, ways, race, trial),
  };
}

function whyOf(start, ways, race, trial) {
  if (!start && !ways.length) {
    return 'There is no open ground here big enough for a car.';
  }
  if (race >= 0) {
    return '';
  }
  return trial >= 0 ? 'The lap here is too tight for a field of cars, so it is you against the clock.' : 'There is no room here for a lap, so it is free drive only.';
}
