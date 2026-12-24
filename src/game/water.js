/*
 * water.js: what a quad does that flies into water, on every map that has any.
 *
 * WHERE THE WATER IS is what is drawn as water, and no list of places kept by
 * hand beside it: a map's water is painted in a handful of materials, and
 * src/props/kit.js keeps what is drawn in those (`userData.water` on a chunk),
 * as a map marks a sea or a pond it makes for itself, true on the mesh. findWater reads the level triangles of
 * every one of them once, when the map is built, and what it hands back answers
 * one question: how high is the water here. A map whose pond is a picture in a
 * sheet of signs says its outline itself (`map.waters`). A paddy is a hand deep
 * and is left as the ground it has always been, and so is a bird bath.
 *
 * WHAT HAPPENS THEN is the shell's and never the plant's. The plant is held
 * where it was, as it is on a pad, and Dunk below has the quad from there on: a
 * body in the water (./afloat.js), as heavy as the one that was flown and with
 * the speed, the lie and the turn it had when it touched. What is thrown up is
 * as much as the water took out of it.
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
import { quadBody } from './afloat.js';

/* The side of a cell of the index, m; a triangle over more of them than BIG is
 * asked every time instead (a sea is two). */
const CELL = 8;
const BIG = 64;
/* The least water there is, m2: less is a basin, and a quad lands in it. */
const LEAST = 11;
/* Level enough to be the top of any water: how far it may fall in a metre. The
 * town is drawn on a ball, and a river runs downhill. */
const LEVEL = 0.05;
/* How far under it a quad may be found and have come in by the top, m: more
 * than the fastest falls in a frame, and less than a road under a canal. */
const UNDER = 2.4;

const v = new THREE.Vector3();

/* Triangles of one mesh joined at their corners, so that a pond is one thing. */
function islands(tris, keys) {
  const root = new Map();
  const find = (k) => {
    let r = k;
    while (root.get(r) !== r) {
      r = root.get(r);
    }
    root.set(k, r);
    return r;
  };
  for (const t of keys) {
    for (const k of t) {
      if (!root.has(k)) {
        root.set(k, k);
      }
    }
    root.set(find(t[1]), find(t[0]));
    root.set(find(t[2]), find(t[0]));
  }
  const area = new Map();
  tris.forEach((t, i) => {
    const r = find(keys[i][0]);
    const a = Math.abs((t[2] - t[0]) * (t[5] - t[1]) - (t[4] - t[0]) * (t[3] - t[1])) / 2;
    area.set(r, (area.get(r) || 0) + a);
  });
  return tris.filter((t, i) => area.get(find(keys[i][0])) >= LEAST);
}

/* The level triangles of a list of corners, by an index or in their order. */
function trianglesOf(p, ix, at, out) {
  const n = ix ? ix.count : p.count;
  const tris = [];
  const keys = [];
  const c = new Float64Array(9);
  for (let i = 0; i + 2 < n; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(at);
      c[k * 3] = v.x;
      c[k * 3 + 1] = v.y;
      c[k * 3 + 2] = v.z;
    }
    const wide = Math.max(Math.abs(c[3] - c[0]) + Math.abs(c[5] - c[2]), Math.abs(c[6] - c[0]) + Math.abs(c[8] - c[2]));
    if (Math.max(c[1], c[4], c[7]) - Math.min(c[1], c[4], c[7]) > LEVEL * wide) {
      continue;
    }
    /* a sheet with a thickness has a bottom too: whichever is higher is found */
    tris.push([c[0], c[2], c[3], c[5], c[6], c[8], c[1], c[4], c[7]]);
    keys.push([0, 3, 6].map((o) => `${Math.round(c[o] * 50)},${Math.round(c[o + 1] * 50)},${Math.round(c[o + 2] * 50)}`));
  }
  for (const t of islands(tris, keys)) {
    out.push(t);
  }
}

/*
 * A map's water, or null when it has none, which is most of them. `at(x, z, y)`
 * is the height of the water over or under (x, z) that a craft at y could be
 * in, and -Infinity where there is none. No memory is made in it: it is asked
 * once a frame of a flight.
 */
export function findWater(map) {
  const tris = [];
  let hue = null;
  if (map.scene) {
    map.scene.updateMatrixWorld();
    map.scene.traverse((o) => {
      const w = o.userData.water;
      if (!w) {
        return;
      }
      if (Array.isArray(w)) {
        for (const d of w) {
          trianglesOf(d.geometry.attributes.position, d.geometry.index, o.matrixWorld, tris);
          hue = hue ?? d.hue;
        }
        /* it was kept for this, and holds a copy of what is drawn */
        delete o.userData.water;
        return;
      }
      trianglesOf(o.geometry.attributes.position, o.geometry.index, o.matrixWorld, tris);
      hue = hue ?? w.hue ?? null;
    });
  }
  /* `ring` is its outline, [x, z] in metres round it, and `y` how high; or
   * `pos` is its triangles */
  for (const w of map.waters || []) {
    hue = hue ?? w.hue ?? null;
    if (w.pos) {
      trianglesOf(new THREE.Float32BufferAttribute(w.pos, 3), null, new THREE.Matrix4(), tris);
      continue;
    }
    const flat = THREE.ShapeUtils.triangulateShape(w.ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [a, b, c] of flat) {
      tris.push([...w.ring[a], ...w.ring[b], ...w.ring[c], w.y, w.y, w.y]);
    }
  }
  /* one that is painted on the ground is asked of the map */
  const { waterAt } = map;
  if (!tris.length && !waterAt) {
    return null;
  }
  const T = new Float64Array(tris.length * 9);
  const cells = new Map();
  const big = [];
  tris.forEach((t, i) => {
    T.set(t, i * 9);
    const x0 = Math.floor(Math.min(t[0], t[2], t[4]) / CELL);
    const x1 = Math.floor(Math.max(t[0], t[2], t[4]) / CELL);
    const z0 = Math.floor(Math.min(t[1], t[3], t[5]) / CELL);
    const z1 = Math.floor(Math.max(t[1], t[3], t[5]) / CELL);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > BIG) {
      big.push(i);
      return;
    }
    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        const k = x * 65536 + z;
        const had = cells.get(k);
        if (had) {
          had.push(i);
        } else {
          cells.set(k, [i]);
        }
      }
    }
  });
  const top = (list, x, z, y) => {
    let best = -Infinity;
    for (let n = 0; n < list.length; n += 1) {
      const o = list[n] * 9;
      const a = (T[o + 4] - T[o + 2]) * (z - T[o + 3]) - (T[o + 5] - T[o + 3]) * (x - T[o + 2]);
      const b = (T[o] - T[o + 4]) * (z - T[o + 5]) - (T[o + 1] - T[o + 5]) * (x - T[o + 4]);
      const c = (T[o + 2] - T[o]) * (z - T[o + 1]) - (T[o + 3] - T[o + 1]) * (x - T[o]);
      if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) {
        const h = (a * T[o + 6] + b * T[o + 7] + c * T[o + 8]) / (a + b + c || 1);
        if (h > best && y > h - UNDER) {
          best = h;
        }
      }
    }
    return best;
  };
  const none = [];
  return {
    tris: T,
    count: tris.length,
    hue,
    at(x, z, y) {
      const near = top(cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) || none, x, z, y);
      const far = big.length ? Math.max(near, top(big, x, z, y)) : near;
      return waterAt ? Math.max(far, waterAt(x, z)) : far;
    },
  };
}

/* How long a quad is in the water before it is put back, s: from when it went
 * in, or from when it last came out of it, and never longer than the last. */
const IN_S = 1.6;
const AGAIN_S = 1.3;
const LONGEST_S = 3.2;
/* Dry for as long as this, and going in is going in again, s. */
const DRY_S = 0.05;
/* What a splash is worked out from is what the water takes in this long, s. */
const HIT_S = 0.1;

/*
 * How high the water goes, m, that E joules are thrown into. A splash h high is
 * about h by h by h of water lifted h, so what it takes goes by the fourth
 * power of it: a hover let go of over a pond is a hand high, a quad flat out is
 * over a gate, and a surfer off the top of a big one is a house.
 */
export function splashOf(E) {
  return 0.68 * Math.sqrt(Math.sqrt(Math.max(0, E)));
}

/*
 * ONE QUAD GOING IN. Made just over the water, or at it: at p going v, the
 * world's, m and m/s; lying as q; turning at w, rad/s about its own right, up
 * and back; `mass` kg; `across` its props, m; and `scale` how many of its metres
 * are one of the world's, which is one but for a whoop in a town.
 *
 * `sea(x, y, z, out)` is asked where the water is and how it goes, in the
 * world's own metres: { top, vx, vy, vz, thin }.
 */
export class Dunk {
  constructor({
    p, v: v0, q, w, mass, across, scale = 1,
  }) {
    this.scale = scale;
    this.body = quadBody(mass, across);
    this.guess = quadBody(mass, across);
    this.body.put(p.x * scale, p.y * scale, p.z * scale, v0.x * scale, v0.y * scale, v0.z * scale, [q.x, q.y, q.z, q.w], w.x, w.y, w.z);
    this.t = 0;
    /* since it first went in, or none yet; since it last came to the top */
    this.wetAt = -1;
    this.lastAt = 0;
    this.dry = DRY_S;
    this.level = p.y;
    /* how much of their speed its props still have */
    this.spin = 1;
    /* the splash it made this step, or null */
    this.made = null;
    this.hit = {
      x: 0, y: 0, z: 0, vx: 0, vz: 0, size: 0, E: 0,
    };
    this.want = null;
    this.there = {};
    this.ask = (x, y, z, out) => {
      const k = this.scale;
      const S = this.there;
      this.want(x / k, y / k, z / k, S);
      out.top = S.top * k;
      out.vx = S.vx * k;
      out.vy = S.vy * k;
      out.vz = S.vz * k;
      out.thin = S.thin;
      this.level = S.top;
    };
    this.same = (x, y, z, out) => Object.assign(out, this.body.sea);
  }

  /* On by dt s. True when it has been in there long enough. */
  step(dt, sea) {
    const { body, guess, scale } = this;
    this.made = null;
    this.want = sea;
    this.t += dt;
    const was = {
      x: body.x, y: body.y, z: body.z, vx: body.vx, vy: body.vy, vz: body.vz, wx: body.wx, wy: body.wy, wz: body.wz,
    };
    const q = [...body.q];
    body.step(dt, this.ask);
    if (body.under > 0) {
      if (this.dry >= DRY_S) {
        /* in, or in again: what the water will have had out of it a tenth of a
         * second from now is what goes up now */
        guess.put(was.x, was.y, was.z, was.vx, was.vy, was.vz, q, was.wx, was.wy, was.wz);
        guess.step(HIT_S + dt, this.same);
        const H = this.hit;
        H.x = body.x / scale;
        H.y = this.level;
        H.z = body.z / scale;
        H.vx = was.vx / scale;
        H.vz = was.vz / scale;
        H.E = guess.given;
        H.size = splashOf(guess.given) / scale;
        this.made = H;
        if (this.wetAt >= 0) {
          this.lastAt = this.t;
        } else {
          this.wetAt = this.t;
        }
      }
      this.dry = 0;
      this.spin *= Math.exp(-(body.under > 0.3 ? 14 : 5) * dt);
    } else {
      this.dry += dt;
      this.spin *= Math.exp(-0.8 * dt);
    }
    if (this.wetAt < 0) {
      return this.t > LONGEST_S;
    }
    return (this.dry < DRY_S && this.t > Math.max(this.wetAt + IN_S, this.lastAt + AGAIN_S)) || this.t > this.wetAt + LONGEST_S;
  }

  /* It has come up against something that is not water. */
  stop() {
    const { body } = this;
    body.vx *= -0.2;
    body.vz *= -0.2;
  }

  /* How fast it goes, its own m/s. */
  get speed() {
    const { body } = this;
    return Math.hypot(body.vx, body.vy, body.vz);
  }

  /* Where it is and how it lies, into p and q. */
  pose(p, q) {
    const b = this.body;
    p.set(b.x / this.scale, b.y / this.scale, b.z / this.scale);
    q.set(b.q[0], b.q[1], b.q[2], b.q[3]);
  }
}
