/*
 * stream.js: the world round a flight, drawn as fine as it needs to be and
 * built ahead of it, for as long as the pilot flies. There is no edge.
 *
 * Squares inside squares (./world.js): the ones near by are drawn as four
 * finer ones, and those as four finer again, so a street has its kerbs
 * underfoot and is a line on the land from two kilometres. Past the last
 * square is the far land (fan, ./land.js), drawn on the horizon.
 *
 * The rule is the project's: a pilot must not be able to feel it. So:
 *   - every square is worked out in a worker (./builder.js);
 *   - every buffer is made before take-off, a fixed number of pages of
 *     pieces (./pages.js), and in flight they are only written over, so
 *     nothing is allocated on the card and nothing is freed;
 *   - all of it is drawn in a call a page and not a call a square;
 *   - so many bytes (SEEN) are copied to the card a frame, and a square is
 *     shown when all of it is there, never a part of one;
 *   - a square gives way to finer ones only when all four are there, and
 *     they to it only when it is, so there is never a hole;
 *   - no material is made, so no shader is compiled.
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
import { groundUnder, topUnder } from '../built/tops.js';
import { SOLID_KINDS } from './plan.js';
import { LEAF, LEVELS } from './world.js';
import { PARTS, SPOT } from './make.js';
import { CELL, fanIndex } from './land.js';
import { PIECE, Pages } from './pages.js';

/* A vertex's bytes. */
const BYTES = 24;
/* By preset: how near a square is before it is drawn as four, the leaves'
 * first; the bytes copied a frame; how far the squares go; how near a part's fronts are drawn whole,
 * and with their fine work; the pieces there are to
 * draw it all from (./pages.js); and the far land's spokes. */
const SEEN = {
  low: { bytes: 64 * 1024, split: [130, 330, 720], reach: 1500, mm: 38, nn: -1, pieces: 880, fan: [180, 28] },
  medium: { bytes: 96 * 1024, split: [170, 420, 900], reach: 2000, mm: 66, nn: 42, pieces: 1152, fan: [300, 36] },
  high: { bytes: 128 * 1024, split: [215, 520, 1050], reach: 2300, mm: 100, nn: 58, pieces: 1584, fan: [360, 40] },
};
/* Solids are kept this far round the craft, and gathered again each time it
 * has gone SOLID_STEP: at 50 m/s that is near four times a second, with most
 * of a second of flight still in hand. Further out they cost a frame its
 * time each swap (4,400 at 90 m in a Perth suburb) and nobody could hit one. */
const SOLID_R = 60;
const SOLIDS_A_FRAME = 600;
/* A start is ready when the largest squares this near are there, with all
 * that is cut out of them: one fine square missing would leave the whole of
 * its largest one coarse. They are made first, and the rest comes as it does
 * in flight, half a kilometre off and more. */
const START_R = 220;
/* What is wanted is worked out again every so many metres. */
const WISH_STEP = 6;
const SOLID_STEP = 14;
/* How far a craft goes before the far land is drawn again from there. */
const FAN_STEP = 320;
/* The builder is asked for this many at a time: one to do, two to follow. */
const ASK = 3;

const MM = Array.from({ length: PARTS * PARTS }, (_, k) => `mm${k}`);
const FF = MM.map((_, k) => `ff${k}`);
const NN = MM.map((_, k) => `nn${k}`);
const sizeOf = (level) => LEAF * 2 ** level;
/* A square's number: 65536 to a side of each size reach round the Earth. */
const keyOf = (level, i, j) => (level * 65536 + i + 32768) * 65536 + j + 32768;

const whole = (q) => {
  if (!q.up.g || !q.up.g.done) {
    return false;
  }
  for (let k = 0; !q.level && k < PARTS * PARTS; k += 1) {
    if (!(q.up[FF[k]] && q.up[FF[k]].done) && !(q.up[MM[k]] && q.up[MM[k]].done)) {
      return false;
    }
  }
  return true;
};

export class Stream {
  constructor(lat, lon, level, look = null, own = null) {
    this.seen = SEEN[level] || SEEN.high;
    this.worker = new Worker(new URL('./builder.js', import.meta.url), { type: 'module' });
    this.nodes = new Map();
    this.asked = 0;
    this.queue = [];
    this.at = [Infinity, Infinity];
    this.going = [0, 0];
    this.news = true;
    /* how much of the preset's reach the pieces can pay for here: a city of
     * ten thousand roofs is drawn fine a little less far than a village */
    this.fit = 1;
    this.eased = 0;
    this.speed = 0;
    this.when = 0;
    this.warm = 2;
    this.back = false;
    this.kept = [];
    this.solidAt = [Infinity, Infinity];
    this.solidNews = false;
    this.gather = null;
    /* the shell reads this and hands the plant the same solids */
    this.turn = 0;
    this.fan = null;
    this.stats = { made: 0, workerMs: [], tickMs: [], did: [], bytes: 0, starved: 0, late: 0, missed: 0 };
    this.start = new Promise((yes, no) => {
      this.worker.onmessage = ({ data }) => {
        if (data.credit) {
          this.credit = data.credit;
          this.onCredit?.();
        } else if (data.took) {
          this.stats.took = data.took;
          this.stats.owing = data.late;
        } else if (data.again) {
          this.redo(data.again);
        } else if (data.started) {
          yes(data.started);
        } else if (data.failed) {
          no(new Error(data.failed));
        } else {
          this.hear(data);
        }
      };
      this.worker.onerror = (e) => no(new Error(e.message || 'the world could not be built'));
    });
    this.worker.postMessage({ start: { lat, lon, look, gfx: level, own } });
  }

  /* The card's side of it: `look` the maps' one material for coloured
   * walls, `solid` the map's own Colliders, refilled in place so everybody
   * who holds it sees the new streets. */
  attach(look, group, solid, renderer) {
    this.group = group;
    this.solid = solid;
    /* what the map itself stands there, the start's pads, stays */
    for (let i = 0; i < solid.count; i += 1) {
      this.kept.push([solid.kindName(solid.fkind[i]), solid.fbox[i], solid.fax[i], solid.fay[i], solid.faz[i], solid.fbx[i], solid.fby[i], solid.fbz[i], solid.fr[i]]);
    }
    this.pages = new Pages(this.seen.pieces, look, group, renderer.getContext(), this.seen.bytes);
    /* the card lost and given back: everything is still here to send again */
    this.canvas = renderer.domElement;
    this.again = () => {
      this.pages.make();
      for (const q of this.nodes.values()) {
        for (const u of [...Object.values(q.up), ...Object.values(q.was || {})]) {
          u.at = 0;
          u.pieces.forEach((s) => {
            s.n = 0;
          });
          if (u.src.n && !this.queue.includes(u)) {
            this.queue.push(u);
          }
        }
      }
    };
    this.canvas.addEventListener('webglcontextrestored', this.again);
  }

  hear(data) {
    if (data.made) {
      const q = this.nodes.get(keyOf(...data.made.at));
      this.asked -= 1;
      this.stats.made += 1;
      this.tell(false);
      this.stats.workerMs.push(data.made.ms);
      if (q) {
        if (q.data) {
          /* the old one is drawn until the new one is all there */
          if (q.was || !whole(q)) {
            this.clear(q, 'up');
          } else {
            q.was = q.up;
            q.up = {};
          }
        }
        q.stale = false;
        q.data = data.made;
        this.solidNews = this.solidNews || (q.level === 0 && q.d < SOLID_R);
      }
    } else if (data.missed) {
      this.asked -= 1;
      this.stats.missed += 1;
      this.tell(true);
      const q = this.nodes.get(keyOf(...data.missed));
      if (q) {
        /* asked again in a while, and a little later each time */
        q.asked = false;
        q.tries = (q.tries || 0) + 1;
        q.after = performance.now() + Math.min(30000, 1500 * 2 ** q.tries);
      }
    } else if (data.fan && this.fan) {
      this.fan.next = data.fan;
    }
    this.news = true;
    if (this.heard) {
      this.heard();
    }
  }

  /* More is known of what stands in a box than when its squares were made:
   * they are made again, after whatever is still missing. One that is being
   * made now is not: the builder knew by then. */
  redo(b) {
    for (const q of this.nodes.values()) {
      if (q.data && q.x < b[2] + 60 && q.x + q.s > b[0] - 60 && -q.z > b[1] - 60 && -q.z - q.s < b[3] + 60) {
        q.stale = true;
        q.asked = false;
      }
    }
    this.stats.redone = (this.stats.redone || 0) + 1;
    this.news = true;
  }

  tell(late) {
    if (late !== Boolean(this.late)) {
      this.late = late;
      if (this.onLate) {
        this.onLate(late);
      }
    }
  }

  /* THE START IS NEVER LET GO OF. Restart puts the craft back there from as
   * far as it has flown, in one step, and asks what the ground is as it does:
   * with its squares gone the answer was the land it had just left, and the
   * craft stood 300 m up in the air. Only what is known of them is kept; the
   * card's room is for what is in sight. */
  isHome(q) {
    const h = this.home;
    return Boolean(h) && Math.hypot(Math.max(q.x - h.x, 0, h.x - q.x - q.s), Math.max(q.z - h.z, 0, h.z - q.z - q.s)) < h.r;
  }

  /* The streets round the start, behind the loading screen. `wide`: how far
   * from it a map's own pieces reach. */
  async ready(eye, onPart = () => {}, wide = 0) {
    this.home = { x: eye.x, z: eye.z, r: Math.max(START_R, wide) };
    const from = performance.now();
    let most = 1;
    this.heard = () => {};
    for (;;) {
      this.wish(eye);
      while (this.queue.length) {
        this.copy();
      }
      this.wish(eye);
      while (this.solids(eye)) {
        /* every step of it now */
      }
      const left = this.near;
      most = Math.max(most, left);
      onPart(1 - left / most);
      /* some of it may still be on its way after a slow while */
      if ((!left && !this.queue.length) || performance.now() - from > 25000) {
        break;
      }
      await new Promise((done) => {
        this.heard = done;
        setTimeout(done, 500);
      });
    }
    this.heard = null;
    this.warm = 0;
    this.worker.postMessage({ flying: true });
  }

  /* Called once a frame, with the camera. */
  tick(eye) {
    /* The first frame draws every page, if with nothing in it, so the card
     * makes all their buffers then and none in flight. */
    if (this.warm !== 2) {
      this.warm += 1;
      for (const p of this.pages.pages) {
        p.mesh.visible = this.warm === 1 || p.live.length > 0;
      }
      if (this.fan) {
        this.fan.pair[1 - this.fan.on].visible = this.warm === 1;
      }
      return;
    }
    const t0 = performance.now();
    let did = 'copy';
    /* what is wanted changes by the metre and not by the frame */
    const moved = Math.abs(eye.x - this.at[0]) + Math.abs(eye.z - this.at[1]) > WISH_STEP;
    /* put back at the start from far off, it is all to draw again and the
     * craft stands still: sixteen frames' worth in each, till what is near
     * is there. At one it was solid for ten seconds before it was seen. */
    for (let k = this.back ? 16 : 1; k > 0 && this.queue.length; k -= 1) {
      this.copy();
    }
    if (moved || (this.news && this.stats.tickMs.length % 6 === 0)) {
      if (moved && Number.isFinite(this.at[0])) {
        const [dx, dz] = [eye.x - this.at[0], eye.z - this.at[1]];
        const l = Math.hypot(dx, dz);
        const k = Math.min(1, l / 30);
        /* by the clock and not the frame: metres a second, eased */
        const now = performance.now();
        this.back = this.back || l > 200;
        const v = l > 200 ? 0 : (l * 1000) / Math.max(1, now - this.when);
        this.speed += (Math.min(80, v) - this.speed) * 0.3;
        this.when = now;
        this.going = l > 200 ? [0, 0] : [this.going[0] * (1 - k) + (dx / l) * k, this.going[1] * (1 - k) + (dz / l) * k];
      }
      this.news = false;
      this.wish(eye);
      this.back = this.back && this.near > 0;
      did = 'wish';
    } else if (this.solids(eye)) {
      did = this.gather ? 'solids' : 'swap';
    } else if (!this.queue.length) {
      this.far(eye);
    }
    this.stats.tickMs.push(performance.now() - t0);
    this.stats.did.push(did);
  }

  node(level, i, j) {
    const key = keyOf(level, i, j);
    let q = this.nodes.get(key);
    if (!q) {
      const s = sizeOf(level);
      q = { key, level, i, j, x: i * s, z: -(j + 1) * s, s, up: {}, data: null, asked: false, split: false, d: 0, seen: 0 };
      this.nodes.set(key, q);
    }
    return q;
  }

  /*
   * What is wanted, from the largest squares down: a square cut in four is
   * itself until all four are there, and the four are there until it is.
   */
  wish(eye) {
    this.at = [eye.x, eye.z];
    this.round = (this.round || 0) + 1;
    this.owed = 0;
    /* and how much of that is near */
    this.near = 0;
    const { reach } = this.seen;
    const split = this.seen.split.map((d) => d * this.fit);
    /* in a crowded city at speed the walls going by are drawn flat: the
     * next street matters more than this one's sills */
    const haste = this.fit < 0.8 && this.speed > 24 ? 0.35 : 1;
    const [mm, nn] = [this.seen.mm * this.fit * haste, this.seen.nn * this.fit * haste];
    const short = this.stats.starved;
    const now = performance.now();
    const shown = [];
    const todo = [];
    /* what is there and could be better: a few squares at a time, since both
     * are kept while the new one comes, and only when nothing is missing */
    const stale = [];
    let swaps = 0;
    const away = (q) => Math.hypot(Math.max(q.x - eye.x, 0, eye.x - q.x - q.s), Math.max(q.z - eye.z, 0, eye.z - q.z - q.s));
    /* a node is up when its ground and, of a leaf, every part is; or while
     * what stood there before is still up */
    const isUp = (q) => {
      if (q.was) {
        if (!whole(q)) {
          return true;
        }
        this.clear(q, 'was');
      }
      return whole(q);
    };
    const wanted = (q) => {
      q.want = this.round;
      const owe = (n) => {
        this.owed += n;
        this.near += q.core ? n : 0;
      };
      if (!q.data) {
        owe(1);
        if (!q.asked && !(q.after > now)) {
          todo.push(q);
        }
        return;
      }
      if (q.stale && !q.asked && !q.was && !(q.after > now)) {
        stale.push(q);
      }
      swaps += q.was || (q.stale && q.asked) ? 1 : 0;
      this.want(q, 'g', true);
      if (q.level) {
        owe(isUp(q) ? 0 : 1);
        return;
      }
      const half = q.s / PARTS;
      for (let k = 0; k < PARTS * PARTS; k += 1) {
        /* parts are counted north, and the world's z runs south */
        const x0 = q.x + (k % PARTS) * half;
        const z0 = q.z + (PARTS - 1 - Math.floor(k / PARTS)) * half;
        const d = Math.hypot(Math.max(x0 - eye.x, 0, eye.x - x0 - half), Math.max(z0 - eye.z, 0, eye.z - z0 - half));
        const full = q.up[MM[k]];
        const all = d < mm + (full ? 14 : 0);
        const flat = q.up[FF[k]];
        /* and the whole one until the flat one is back */
        this.want(q, MM[k], all || Boolean(full && full.done && !(flat && flat.done)));
        this.want(q, NN[k], d < nn + (q.up[NN[k]] ? 8 : 0));
        /* the flat one stays until the whole one is all there */
        this.want(q, FF[k], !(all && full && full.done));
      }
      owe(isUp(q) ? 0 : 1);
    };
    /* each puts what to show for a square on the pile, and answers whether
     * that covers it */
    const have = (level, i, j) => {
      /* what is still up under a square that is wanted whole again */
      const q = this.nodes.get(keyOf(level, i, j));
      if (q && isUp(q)) {
        q.hold = this.round;
        shown.push(q);
        return true;
      }
      if (!level) {
        return false;
      }
      let ok = true;
      for (let k = 0; k < 4; k += 1) {
        ok = have(level - 1, i * 2 + (k & 1), j * 2 + (k >> 1)) && ok;
      }
      return ok;
    };
    const visit = (level, i, j, core) => {
      const q = this.node(level, i, j);
      q.d = away(q);
      q.core = core ?? q.d < START_R;
      q.seen = this.round;
      q.split = level > 0 && q.d < split[level - 1] * (q.split ? 1.12 : 1);
      if (!q.split) {
        wanted(q);
        if (isUp(q)) {
          shown.push(q);
          return true;
        }
        return level > 0 && have(level, i, j);
      }
      const from = shown.length;
      let ok = true;
      for (let k = 0; k < 4; k += 1) {
        ok = visit(level - 1, i * 2 + (k & 1), j * 2 + (k >> 1), q.core) && ok;
      }
      if (ok) {
        return true;
      }
      wanted(q);
      if (isUp(q)) {
        /* the finer ones stay up under it, out of sight, till all are */
        shown.length = from;
        shown.push(q);
        return true;
      }
      return false;
    };
    const top = LEVELS - 1;
    const s = sizeOf(top);
    for (let i = Math.floor((eye.x - reach) / s); i <= Math.floor((eye.x + reach) / s); i += 1) {
      for (let j = Math.floor((-eye.z - reach) / s); j <= Math.floor((-eye.z + reach) / s); j += 1) {
        const [dx, dz] = [Math.max(i * s - eye.x, 0, eye.x - (i + 1) * s), Math.max(j * s + eye.z, 0, -eye.z - (j + 1) * s)];
        if (Math.hypot(dx, dz) < reach) {
          visit(top, i, j);
        }
      }
    }
    for (const q of shown) {
      q.show = this.round;
    }
    const drawn = [];
    for (const [key, q] of this.nodes) {
      const on = q.show === this.round;
      if (q.want !== this.round && !on && q.hold !== this.round) {
        this.clear(q, 'up');
        this.clear(q, 'was');
        if (q.seen !== this.round && !(q.data && this.isHome(q))) {
          q.d = away(q);
          if (!q.asked && (!q.data || q.d > (q.level ? split[q.level] ?? reach : split[0]) * 1.12 + 60)) {
            this.nodes.delete(key);
          } else if (q.data && q.d > (split[q.level] ?? reach) * 1.12 + 200) {
            this.nodes.delete(key);
          }
        }
        continue;
      }
      const up = q.was || q.up;
      for (const t in up) {
        const u = up[t];
        if (u.done) {
          const full = t[0] === 'f' ? up[MM[t[2]]] : null;
          const all = full && full.done;
          if (on && !all && u.src.n) {
            drawn.push(u);
          }
        }
      }
    }
    this.pages.sort(eye, drawn);
    if (this.tight) {
      this.tight = false;
      this.news = true;
    }
    if (this.stats.starved > short) {
      /* a square held twice while it is made again is soon over, and no
       * reason to draw the city coarser */
      if (!swaps && now - this.eased > 400) {
        this.fit = Math.max(0.25, this.fit * 0.85);
        this.eased = now;
      }
      this.news = true;
    } else if (this.fit < 1 && now - this.eased > 3000 && this.pages.free > this.seen.pieces * 0.22) {
      this.fit = Math.min(1, this.fit * 1.06);
      this.eased = now;
    }
    /* what is asked for next: what is largest on the screen, and what lies
     * the way the craft is going before what it has left */
    const need = (q) => {
      const [cx, cz] = [q.x + q.s / 2 - eye.x, q.z + q.s / 2 - eye.z];
      const l = Math.hypot(cx, cz) || 1;
      const toward = (cx * this.going[0] + cz * this.going[1]) / l;
      return (q.d * (1.35 - 0.35 * toward)) / q.s - q.level * 0.2 + (this.heard && !q.core ? 100 : 0);
    };
    /* one at a time at speed, when the squares ahead come first, or where room
     * is short, and a few while a pilot hangs about: a start whose pictures
     * came late has a whole valley to paint */
    const few = this.speed < 12 && this.pages.free > this.seen.pieces * 0.4 ? 3 : 1;
    if (!todo.length && stale.length && swaps < few) {
      todo.push(...stale.sort((a, b) => need(a) - need(b)).slice(0, few - swaps));
    }
    while (this.asked < ASK && todo.length) {
      let best = 0;
      for (let k = 1; k < todo.length; k += 1) {
        best = need(todo[k]) < need(todo[best]) ? k : best;
      }
      const [q] = todo.splice(best, 1);
      q.asked = true;
      this.asked += 1;
      this.worker.postMessage({ make: [q.level, q.i, q.j] });
    }
    const under = this.nodes.get(keyOf(0, Math.floor(eye.x / LEAF), Math.floor(-eye.z / LEAF)));
    if (!under || !under.data) {
      this.stats.late += 1;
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
      const from = [];
      for (const q of this.nodes.values()) {
        const half = q.s / PARTS;
        for (let k = 0; !q.level && q.data && k < PARTS * PARTS; k += 1) {
          const x0 = q.x + (k % PARTS) * half;
          const z0 = q.z + (PARTS - 1 - Math.floor(k / PARTS)) * half;
          if (q.data.solids[k].length && Math.hypot(Math.max(x0 - eye.x, 0, eye.x - x0 - half), Math.max(z0 - eye.z, 0, eye.z - z0 - half)) < SOLID_R) {
            from.push(q.data.solids[k]);
          }
        }
      }
      this.gather = { to: new Colliders(), i: 0, from, x: eye.x, z: eye.z };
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
      const s = g.from[g.from.length - 1];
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
    /* the plant reads them all again on the frame they are handed over
     * (solidTurn, src/main.js), so they are sorted the frame before */
    if (!g.to.built) {
      g.to.build();
      return true;
    }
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
    const src = q.data.tiers[tier];
    const many = Math.ceil(src.n / PIECE);
    if (this.pages.free < many) {
      if (q.was) {
        /* only waiting to take over from itself: no sign of a crowd */
        this.tight = true;
      } else {
        this.stats.starved += 1;
      }
      return;
    }
    const pieces = Array.from({ length: many }, () => this.pages.take(q.x, q.z));
    const b = src.box;
    const z = q.z + q.s;
    const u = { tier, src, pieces, at: 0, done: src.n === 0, q, box: [q.x + b[0], b[1], z + b[2], q.x + b[3], b[4], z + b[5]], casts: q.level === 0 && tier !== 'g' && !tier.startsWith('nn'), d: 0, pass: 0 };
    q.up[tier] = u;
    if (src.n) {
      this.queue.push(u);
    }
  }

  /* All a square has up now, or had `was`. */
  clear(q, which) {
    for (const tier of Object.keys(q[which] || {})) {
      this.drop(q, tier, q[which]);
    }
    q[which] = which === 'was' ? null : {};
  }

  drop(q, tier, up = q.up) {
    const u = up[tier];
    delete up[tier];
    if (!u.done) {
      this.queue = this.queue.filter((x) => x !== u);
    }
    for (const s of u.pieces) {
      this.pages.give(s);
    }
  }

  /* This frame's bytes, what is largest on the screen first, and what a
   * square cannot be shown without before what only makes it finer. */
  copy() {
    if (!this.queue.length) {
      return;
    }
    const need = (x) => x.q.d / x.q.s - x.q.level * 0.2 + (x.tier[0] === 'm' ? 1.6 : x.tier[0] === 'n' ? 2.4 : 0);
    let u = this.queue[0];
    for (const x of this.queue) {
      if (x.at > 0 ? need(x) - 1 < need(u) : need(x) < need(u)) {
        u = x;
      }
    }
    let left = Math.floor(this.seen.bytes / BYTES);
    while (left > 0 && u.at < u.src.n) {
      const s = u.pieces[Math.floor(u.at / PIECE)];
      const n = Math.min(left, PIECE - (u.at % PIECE), u.src.n - u.at);
      this.pages.write(s, u.at % PIECE, u.src, u.at, n, u.q.x, u.q.z + u.q.s);
      s.of = u;
      s.n = (u.at % PIECE) + n;
      /* a square puts what throws no shadow last (pack, ./make.js) */
      s.casts = u.casts ? Math.max(0, Math.min(s.n, u.src.cast - Math.floor(u.at / PIECE) * PIECE)) : 0;
      u.at += n;
      left -= n;
      this.stats.bytes += n * BYTES;
    }
    this.pages.send();
    if (u.at === u.src.n) {
      /* shown when the square is, by wish */
      u.done = true;
      this.news = true;
      this.queue = this.queue.filter((x) => x !== u);
    }
  }

  /* THE FAR LAND: two of it, one drawn while the other is written. */
  horizon(material, scene) {
    const [steps, rings] = this.seen.fan;
    const index = new THREE.BufferAttribute(new Uint32Array(fanIndex(steps, rings)), 1);
    const n = steps * (rings + 1);
    const pair = [0, 1].map(() => {
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal']) {
        g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      }
      g.setIndex(index);
      const m = new THREE.Mesh(g, material);
      m.name = 'skyline';
      m.renderOrder = -8;
      m.frustumCulled = false;
      m.visible = false;
      g.setDrawRange(0, 0);
      scene.add(m);
      return m;
    });
    this.fan = { pair, on: 0, next: null, at: [0, 0], asked: true };
    this.worker.postMessage({ fan: [0, 0, steps, rings] });
  }

  far(eye) {
    const f = this.fan;
    if (!f) {
      return false;
    }
    if (!f.next) {
      if (!f.asked && Math.hypot(eye.x - f.at[0], -eye.z - f.at[1]) > FAN_STEP) {
        f.asked = true;
        this.worker.postMessage({ fan: [eye.x, -eye.z, ...this.seen.fan] });
      }
      return false;
    }
    /* All of it at once: this one has not been drawn since the last swap, so
     * no picture in hand is reading it, where a part of it a frame would each
     * wait for the part before. */
    const m = f.pair[1 - f.on];
    for (const [name, src] of [['position', f.next.pos], ['normal', f.next.nor]]) {
      const a = m.geometry.attributes[name];
      a.array.set(src);
      a.needsUpdate = true;
    }
    m.visible = true;
    m.geometry.setDrawRange(0, Infinity);
    m.position.set(f.next.x, 0, -f.next.y);
    m.updateMatrixWorld(true);
    f.pair[f.on].visible = false;
    f.on = 1 - f.on;
    f.at = [f.next.x, f.next.y];
    if (this.onFar) {
      this.onFar(f.next);
    }
    f.next = null;
    f.asked = false;
    return true;
  }

  /* The ground of the finest square there is over a point: the same cut of
   * triangles that is drawn. Plain arithmetic, on the physics path. */
  floor(x, z) {
    for (let level = 0; level < LEVELS; level += 1) {
      const s = sizeOf(level);
      const i = Math.floor(x / s);
      const j = Math.floor(-z / s);
      const q = this.nodes.get(keyOf(level, i, j));
      if (q && q.data) {
        const n = LEAF / CELL;
        const h = q.data.nodes;
        const u = Math.min(n - 1e-9, Math.max(0, (x - i * s) / (s / n)));
        const v = Math.min(n - 1e-9, Math.max(0, (-z - j * s) / (s / n)));
        const a = Math.floor(u);
        const b = Math.floor(v);
        const [f, t] = [u - a, v - b];
        const k = b * (n + 1) + a;
        this.last = f > t
          ? h[k] + (h[k + 1] - h[k]) * f + (h[k + n + 2] - h[k + 1]) * t
          : h[k] + (h[k + n + 1] - h[k]) * t + (h[k + n + 2] - h[k + n + 1]) * f;
        return this.last;
      }
    }
    return this.last || 0;
  }

  /* How high the water is over a point, or -Infinity where it is dry or not
   * here yet: the finest square's word, as the floor is. Asked every frame of
   * a flight, so it makes nothing. */
  water(x, z) {
    for (let level = 0; level < LEVELS; level += 1) {
      const s = sizeOf(level);
      const i = Math.floor(x / s);
      const j = Math.floor(-z / s);
      const q = this.nodes.get(keyOf(level, i, j));
      if (q && q.data) {
        const { wet } = q.data;
        const spot = SPOT * 2 ** level;
        const k = Math.floor((-z - j * s) / spot) * (LEAF / SPOT) + Math.floor((x - i * s) / spot);
        return wet && (wet[k >> 3] >> (k & 7)) & 1 ? this.floor(x, z) : -Infinity;
      }
    }
    return -Infinity;
  }

  /* The shell's ground: a roof within a step of fromY, or the land. */
  height(x, z, fromY, cgY, tops) {
    const floor = this.floor(x, z);
    let best = groundUnder(tops, x, z, fromY, cgY, floor);
    const half = LEAF / PARTS;
    /* a roof can hang over into the next part */
    const [pi, pj] = [Math.floor(x / half), Math.floor(-z / half)];
    for (let a = pi - 1; a <= pi + 1; a += 1) {
      for (let b = pj - 1; b <= pj + 1; b += 1) {
        const q = this.nodes.get(keyOf(0, Math.floor(a / PARTS), Math.floor(b / PARTS)));
        if (q && q.data) {
          const t = q.data.tops[(b - Math.floor(b / PARTS) * PARTS) * PARTS + a - Math.floor(a / PARTS) * PARTS];
          if (topUnder(t, x, z, fromY, cgY, -Infinity) > best) {
            best = groundUnder(t, x, z, fromY, cgY, floor);
          }
        }
      }
    }
    return best;
  }

  dispose() {
    this.worker.terminate();
    if (this.pages) {
      this.canvas.removeEventListener('webglcontextrestored', this.again);
      this.pages.dispose();
    }
    for (const m of this.fan ? this.fan.pair : []) {
      m.geometry.dispose();
    }
  }
}
