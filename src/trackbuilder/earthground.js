/*
 * earthground.js: the real ground under a map that has a place on Earth.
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

/*
 * A map can have a place on Earth (placeOf in ./model.js), and then the
 * builder shows what is really there: the streets and houses drawn under the
 * plan, and standing round the pieces in 3D. They come from the worker that
 * makes the world in flight (../maps/earth/builder.js), so a wall is where it
 * will be. All of it is laid flat, because a plan is: in flight each piece is
 * put on the hill it was built on.
 *
 * Nothing here is asked for by a map with no place, the worker's files least
 * of all. None of it is in the document, and nobody can select it.
 */

import { placeOf } from './model.js';
import { needsSeat, SEAT_SLACK } from './seat.js';
import { topAt } from '../maps/earth/top.js';

/* How far from the middle the ground is drawn, at least and at most: metres. */
const REACH = [240, 480];
/* A square of it, builder.js's own. */
const LEAF = 120;
const PAINT = { road: '#3b4b5f', path: '#2c3a4a', house: '#4a4254', home: '#54465a', edge: 'rgba(247, 232, 205, 0.38)', water: '#24506b' };

export class EarthGround {
  /* `heard(got)` when the ground has come, or null when it could not. */
  constructor(heard) {
    this.heard = heard;
    this.key = '';
    this.got = null;
    this.state = 'none';
    this.worker = null;
  }

  /* The ground this document stands on, asked for if it is another one. */
  seat(doc) {
    const place = placeOf(doc);
    if (!place) {
      this.stop();
      this.key = '';
      this.got = null;
      this.state = 'none';
      return;
    }
    const reach = Math.min(REACH[1], Math.max(REACH[0], Math.ceil((Math.max(doc.field.width, doc.field.depth) / 2 + 40) / 120) * 120));
    const key = `${place.lat},${place.lon},${reach}`;
    /* another map of the same spot can lie the other way round */
    const asLaid = !this.got || place.turn === undefined || Math.abs(place.turn - this.got.turn) < 0.002;
    if (key === this.key && asLaid) {
      return;
    }
    this.stop();
    this.key = key;
    this.got = null;
    this.state = 'waiting';
    const worker = new Worker(new URL('../maps/earth/builder.js', import.meta.url), { type: 'module' });
    this.worker = worker;
    const done = (got) => {
      if (this.worker !== worker || (got && !got.squares)) {
        return;
      }
      this.stop();
      this.got = got;
      this.state = got ? 'ready' : 'failed';
      this.heard(got);
    };
    worker.onmessage = ({ data }) => {
      if (data.planned) {
        done(data.planned);
      } else if (data.failed) {
        console.warn(`earth: ${data.failed}`);
        done(null);
      }
    };
    worker.onerror = () => done(null);
    worker.postMessage({ plan: { ...place, reach } });
  }

  /* The way the streets lie, kept on a map that does not say. Also after an
   * Undo to before they had been read. True when it was written. */
  keepTurn(doc) {
    const place = placeOf(doc);
    if (!this.got || !place || place.turn !== undefined) {
      return false;
    }
    doc.place = placeOf({ mode: doc.mode, place: { ...place, turn: this.got.turn } });
    return true;
  }

  /* Asked again after it could not be had. */
  again(doc) {
    this.key = '';
    this.seat(doc);
  }

  stop() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }

  /* Is a point of the plan in a real house, or within `by` of its walls? */
  within(doc, x, y, by = 0) {
    const [px, py] = [x - doc.field.width / 2, y - doc.field.depth / 2];
    return Boolean(this.got) && this.got.houses.some(({ p }) => {
      let inside = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
        const [[ax, ay], [bx, by2]] = [p[i], p[j]];
        if ((ay > py) !== (by2 > py) && px < ((bx - ax) * (py - ay)) / (by2 - ay) + ax) {
          inside = !inside;
        }
        if (by) {
          const [dx, dy] = [bx - ax, by2 - ay];
          const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
          if (Math.hypot(ax + dx * t - px, ay + dy * t - py) < by) {
            return true;
          }
        }
      }
      return inside;
    });
  }

  /* The highest part of a real house at a point that is no higher than
   * `most`, or 0. A tree is not something to stand on. */
  roofAt(doc, x, y, most = Infinity) {
    if (!this.within(doc, x, y)) {
      return 0;
    }
    const [px, py] = [x - doc.field.width / 2, y - doc.field.depth / 2];
    const s = this.got.squares.find((q) => px >= q.x && px < q.x + LEAF && py >= q.y && py < q.y + LEAF);
    const top = s ? topAt(s.pos, px - s.x, s.y - py, most, (h) => -h) : null;
    return top > SEAT_SLACK ? top : 0;
  }

  /* Every raised piece is told which real roof is under it, before the
   * builder sets down what floats. One that a snap to the grid moved up a
   * slope is brought up to it. Not while the houses are still coming:
   * what the document says stands until they are here. */
  seatOnEarth(doc) {
    if (!this.got || !placeOf(doc)) {
      return;
    }
    for (const el of doc.elements) {
      const roof = needsSeat(el) && el.position.z > SEAT_SLACK ? this.roofAt(doc, el.position.x, el.position.y, el.position.z + 0.6) : 0;
      if (roof) {
        el.roof = Math.round(roof * 1e3) / 1e3;
        el.position.z = Math.max(el.position.z, el.roof);
      } else {
        delete el.roof;
      }
    }
  }

  /* From above, under the grid. The paths are kept in metres from the
   * middle, so a pan draws them again and works nothing out. */
  draw(ctx, doc, toScreen, scale) {
    const { got } = this;
    if (!got) {
      return;
    }
    if (!got.paths2d) {
      const ring = (path, line, shut) => {
        line.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
        if (shut) {
          path.closePath();
        }
      };
      const lines = (list) => {
        const by = new Map();
        for (const w of list) {
          const k = Math.round(w.w * 2) / 2;
          by.set(k, by.get(k) || new Path2D());
          ring(by.get(k), w.line, false);
        }
        return [...by];
      };
      const shapes = (list) => {
        const path = new Path2D();
        list.forEach((p) => ring(path, p, true));
        return path;
      };
      got.paths2d = {
        ways: lines(got.ways),
        paths: lines(got.paths),
        water: shapes(got.water.flat()),
        home: shapes(got.houses.filter((h) => h.home).map((h) => h.p)),
        house: shapes(got.houses.filter((h) => !h.home).map((h) => h.p)),
      };
    }
    const P = got.paths2d;
    const o = toScreen({ x: doc.field.width / 2, y: doc.field.depth / 2 });
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(scale, -scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = PAINT.water;
    ctx.fill(P.water, 'evenodd');
    for (const [list, colour] of [[P.paths, PAINT.path], [P.ways, PAINT.road]]) {
      ctx.strokeStyle = colour;
      for (const [w, path] of list) {
        ctx.lineWidth = w;
        ctx.stroke(path);
      }
    }
    ctx.strokeStyle = PAINT.edge;
    ctx.lineWidth = 1 / scale;
    for (const k of ['house', 'home']) {
      ctx.fillStyle = PAINT[k];
      ctx.fill(P[k]);
      ctx.stroke(P[k]);
    }
    ctx.restore();
  }

  /* In 3D: one mesh a square, in the document's frame, which is Z up. */
  mesh(THREE, material, doc) {
    const group = new THREE.Group();
    group.name = 'earthGround';
    group.rotation.x = Math.PI / 2;
    group.position.set(doc.field.width / 2, doc.field.depth / 2, 0);
    for (const s of this.got.squares) {
      const n = s.pos.length / 3;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(s.normal, s.normal.length / n, true));
      g.setAttribute('color', new THREE.BufferAttribute(s.color, s.color.length / n, true));
      const m = new THREE.Mesh(g, material);
      m.position.set(s.x, 0, -s.y);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }
}
