/*
 * ahead.js: new streets, built while the pilot flies.
 *
 * The rule is the project's: a pilot must not be able to feel it. So:
 *   - a square's walls and solids are worked out in a worker (worker.js);
 *   - every buffer is made before take-off, a fixed POOL of slots, and in
 *     flight they are only written over, so nothing is allocated on the
 *     card and nothing is freed;
 *   - a square is copied to the card PER_FRAME bytes a frame, one slot at a
 *     time, and shown when all of it is there;
 *   - no material is made, so no shader is compiled.
 * A square far ahead comes flat, and whole when it is near (index.js has
 * the same two fronts for a place built before take-off).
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
import { Colliders } from '../../game/collide.js';
import { SOLID_KINDS } from './plan.js';

export const SIZE = 66;
/* Vertices a slot holds, 24 bytes each. A whole number of triangles, or one
 * is cut in two at a slot's end and every wall after it is torn. */
const SLOT = 8190;
const PER_FRAME = 64 * 1024;
const BYTES = 24;
/* How far off each kind of front is wanted, as index.js draws them. */
const FAR = { low: { ff: 230, mm: 40, nn: -1 }, medium: { ff: 230, mm: 75, nn: 50 }, high: { ff: 230, mm: 110, nn: 65 } };
/* Solids are kept this far round the craft, and gathered again each time it
 * has gone SOLID_STEP: at 50 m/s that is every half second, with two
 * seconds of flight still in hand. */
const SOLID_R = 100;
const SOLIDS_A_FRAME = 300;
const SOLID_STEP = 25;

export class Ahead {
  /* `solid` is the map's own Colliders, refilled in place so everybody who
   * holds it sees the new streets. */
  constructor(place, look, group, solid, level, slots = 240) {
    this.far = FAR[level] || FAR.high;
    this.solid = solid;
    this.group = group;
    this.slots = [];
    this.warm = 2;
    /* what the map itself stands there, the parked cars, stays */
    this.kept = [];
    for (let i = 0; i < solid.count; i += 1) {
      this.kept.push([solid.kindName(solid.fkind[i]), solid.fbox[i], solid.fax[i], solid.fay[i], solid.faz[i], solid.fbx[i], solid.fby[i], solid.fbz[i], solid.fr[i]]);
    }
    this.solidAt = [Infinity, Infinity];
    this.solidNews = false;
    this.gather = null;
    /* the shell reads this and hands the plant the same solids */
    this.turn = 0;
    this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    this.worker.postMessage({ place });
    this.squares = new Map();
    this.asked = 0;
    this.queue = [];
    this.free = [];
    this.at = [Infinity, Infinity];
    this.news = true;
    this.stats = { squares: 0, workerMs: [], tickMs: [], did: [], turns: 0, bytes: 0, starved: 0, late: 0 };
    this.bounds = new THREE.Sphere(new THREE.Vector3(), 1);
    for (let i = 0; i < slots; i += 1) {
      const g = new THREE.BufferGeometry();
      const put = (name, a, k, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, k, norm).setUsage(THREE.DynamicDrawUsage));
      put('position', new Float32Array(SLOT * 3), 3, false);
      put('normal', new Int8Array(SLOT * 4), 4, true);
      put('color', new Uint8Array(SLOT * 4), 4, true);
      put('sfTint', new Uint8Array(SLOT * 4), 4, true);
      g.setDrawRange(0, 0);
      g.boundingSphere = new THREE.Sphere();
      g.userData.gemToned = true;
      const mesh = new THREE.Mesh(g, look);
      mesh.name = 'aheadSlot';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      /* never culled until it holds something, so its buffers are made in
       * the frames before take-off */
      mesh.frustumCulled = false;
      group.add(mesh);
      this.free.push(mesh);
    }
    this.worker.onmessage = ({ data }) => {
      const q = this.squares.get(data.key);
      this.asked -= 1;
      this.stats.workerMs.push(data.ms);
      if (q) {
        q.data = data;
        this.solidNews = this.solidNews || q.d < SOLID_R;
        this.news = true;
      }
      if (this.heard) {
        this.heard();
      }
    };
  }

  /* The streets round the start, all of them, behind the loading screen. */
  async ready(eye) {
    for (;;) {
      this.wish(eye);
      while (this.queue.length) {
        this.copy();
        this.wish(eye);
      }
      while (this.solids(eye)) {
        /* every step of it now */
      }
      if (!this.asked) {
        this.slots = this.group.children.map((m) => [m, m.visible, m.frustumCulled]);
        this.warm = 0;
        break;
      }
      await new Promise((done) => {
        this.heard = done;
      });
    }
  }

  /* Called once a frame, with the camera. */
  tick(eye) {
    /* The first frame draws every slot, wherever the camera looks, so the
     * card makes all their buffers then and none in flight. */
    if (this.warm !== 2) {
      this.warm += 1;
      for (const [m, seen, culled] of this.slots) {
        m.visible = this.warm === 1 || seen;
        m.frustumCulled = this.warm === 2 && culled;
      }
      return;
    }
    const t0 = performance.now();
    let did = 'copy';
    /* what is wanted changes by the metre and not by the frame */
    const moved = Math.abs(eye.x - this.at[0]) + Math.abs(eye.z - this.at[1]) > 3;
    if (moved || this.news) {
      this.at = [eye.x, eye.z];
      this.news = false;
      this.wish(eye);
      did = 'wish';
    } else if (this.solids(eye)) {
      did = this.gather ? 'solids' : 'swap';
    } else {
      this.copy();
    }
    this.stats.tickMs.push(performance.now() - t0);
    this.stats.did.push(did);
  }

  wish(eye) {
    const R = this.far.ff;
    const near = (k, d = 0) => {
      const c = k.indexOf(',');
      const i = Number(k.slice(0, c));
      const j = Number(k.slice(c + 1));
      const x = Math.max(i * SIZE - eye.x, 0, eye.x - (i + 1) * SIZE);
      const z = Math.max(j * SIZE - eye.z, 0, eye.z - (j + 1) * SIZE);
      return Math.hypot(x, z) - d;
    };
    /* what is left behind gives its slots back */
    for (const [key, q] of this.squares) {
      q.d = near(key);
      if (q.d > R + 40) {
        for (const t of Object.keys(q.up)) {
          this.drop(q, t);
        }
        this.squares.delete(key);
      }
    }
    if (this.asked < 2) {
      let best = null;
      for (let i = Math.floor((eye.x - R) / SIZE); i <= Math.floor((eye.x + R) / SIZE); i += 1) {
        for (let j = Math.floor((eye.z - R) / SIZE); j <= Math.floor((eye.z + R) / SIZE); j += 1) {
          const key = `${i},${j}`;
          if (!this.squares.has(key)) {
            const d = near(key);
            if (d < R && (!best || d < best.d)) {
              best = { key, d, i, j };
            }
          }
        }
      }
      if (best) {
        this.asked += 1;
        this.news = this.asked < 2;
        this.squares.set(best.key, { key: best.key, d: best.d, up: {}, data: null });
        this.worker.postMessage({ key: best.key, x0: best.i * SIZE, z0: best.j * SIZE, size: SIZE });
      }
    }
    for (const q of this.squares.values()) {
      if (!q.data) {
        if (q.d < 1) {
          this.stats.late += 1;
        }
        continue;
      }
      const whole = q.d < this.far.mm + (q.up.mm ? 15 : 0);
      this.want(q, 'mm', whole);
      this.want(q, 'nn', q.d < this.far.nn + (q.up.nn ? 10 : 0));
      /* the flat one stays until the whole one is all there */
      this.want(q, 'ff', !whole || !(q.up.mm && q.up.mm.done));
      if (q.up.ff && q.up.ff.done && q.up.mm) {
        this.show(q.up.ff, !q.up.mm.done);
      }
    }
  }

  /*
   * The solids round the craft, a step a frame: pick, then file, then swap.
   * True when this frame did some of it, so the copy waits its turn.
   */
  solids(eye) {
    const g = this.gather;
    if (!g) {
      const far = Math.hypot(eye.x - this.solidAt[0], eye.z - this.solidAt[1]) > SOLID_STEP;
      if (!far && !this.solidNews) {
        return false;
      }
      this.solidNews = false;
      this.solidAt = [eye.x, eye.z];
      this.gather = { to: new Colliders(), i: 0, from: [...this.squares.values()].filter((q) => q.data && q.d < SOLID_R), x: eye.x, z: eye.z };
      for (const [kind, box, ...n] of this.kept) {
        if (box) {
          this.gather.to.addBox(kind, ...n.slice(0, 6));
        } else {
          this.gather.to.add(kind, ...n);
        }
      }
      return true;
    }
    if (g.from.length) {
      const s = g.from[g.from.length - 1].data.solids;
      const end = Math.min(s.length, g.i + SOLIDS_A_FRAME * 9);
      for (let i = g.i; i < end; i += 9) {
        if (Math.max(Math.min(s[i + 2], s[i + 5]) - g.x, g.x - Math.max(s[i + 2], s[i + 5]), Math.min(s[i + 4], s[i + 7]) - g.z, g.z - Math.max(s[i + 4], s[i + 7])) > SOLID_R) {
          continue;
        }
        const kind = SOLID_KINDS[s[i]];
        if (s[i + 1]) {
          g.to.addBox(kind, s[i + 2], s[i + 3], s[i + 4], s[i + 5], s[i + 6], s[i + 7]);
        } else {
          g.to.add(kind, s[i + 2], s[i + 3], s[i + 4], s[i + 5], s[i + 6], s[i + 7], s[i + 8]);
        }
      }
      g.i = end;
      if (end === s.length) {
        g.from.pop();
        g.i = 0;
      }
      return true;
    }
    g.to.build();
    Object.assign(this.solid, g.to);
    this.gather = null;
    this.turn += 1;
    this.stats.solids = this.solid.count;
    return true;
  }

  want(q, tier, yes) {
    if (!yes) {
      if (q.up[tier]) {
        this.drop(q, tier);
      }
      return;
    }
    if (q.up[tier]) {
      return;
    }
    const n = q.data.tiers[tier].n;
    const need = Math.ceil(n / SLOT);
    if (this.free.length < need) {
      this.stats.starved += 1;
      return;
    }
    const u = { tier, src: q.data.tiers[tier], slots: this.free.splice(-need, need), at: 0, done: n === 0, q };
    q.up[tier] = u;
    if (n) {
      this.queue.push(u);
    }
  }

  drop(q, tier) {
    const u = q.up[tier];
    delete q.up[tier];
    this.queue = this.queue.filter((x) => x !== u);
    for (const m of u.slots) {
      m.geometry.setDrawRange(0, 0);
      m.visible = false;
      this.free.push(m);
    }
  }

  show(u, yes) {
    for (const m of u.slots) {
      m.visible = yes;
    }
  }

  /* This frame's bytes, the nearest square's first. */
  copy() {
    if (!this.queue.length) {
      return;
    }
    let u = this.queue[0];
    for (const x of this.queue) {
      if (x.q.d < u.q.d) {
        u = x;
      }
    }
    const s = Math.floor(u.at / SLOT);
    const from = u.at - s * SLOT;
    const n = Math.min(Math.floor(PER_FRAME / BYTES), SLOT - from, u.src.n - u.at);
    const mesh = u.slots[s];
    const g = mesh.geometry;
    for (const [name, src, k] of [['position', u.src.pos, 3], ['normal', u.src.normal, 4], ['color', u.src.color, 4], ['sfTint', u.src.tint, 4]]) {
      const a = g.attributes[name];
      a.array.set(src.subarray(u.at * k, (u.at + n) * k), from * k);
      a.addUpdateRange(from * k, n * k);
      a.needsUpdate = true;
    }
    /* drawn with nothing in it, so the copy happens now and not on the
     * frame it is first seen */
    mesh.frustumCulled = false;
    mesh.visible = true;
    g.setDrawRange(0, 0);
    this.stats.bytes += n * BYTES;
    u.at += n;
    if (u.at < u.src.n) {
      return;
    }
    u.done = true;
    this.news = true;
    this.stats.squares += u.tier === 'ff' ? 1 : 0;
    this.queue = this.queue.filter((x) => x !== u);
    const [i, j] = u.q.key.split(',').map(Number);
    u.slots.forEach((m, k) => {
      m.geometry.boundingSphere.center.set((i + 0.5) * SIZE, 10, (j + 0.5) * SIZE);
      m.geometry.boundingSphere.radius = SIZE * 1.3;
      m.geometry.setDrawRange(0, Math.min(SLOT, u.src.n - k * SLOT));
      m.frustumCulled = true;
      m.visible = true;
    });
  }

  dispose() {
    this.worker.terminate();
  }
}
