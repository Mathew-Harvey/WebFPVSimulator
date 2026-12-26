/*
 * terrain.js: a real track's ground, drawn: ./ground.js's own triangles, the
 * same ones the plant is given, a mesh a square of the map.
 *
 *   hillMeshes   the squares of the plot, near ones a metre a node
 *   farMesh      the valley round it, cut out where the plot is
 *   trailMeshes  the ribbon the line runs down, and the sides of whatever
 *                stands up out of the hill
 *
 * A corner is a place and which way it faces, sixteen bytes, and the paint
 * works the rest out (./paint.js). Everything is indexed: the plain way was
 * a hundred and twenty bytes a triangle.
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
import { TILE } from './ground.js';

const NN = TILE + 1;
/* How many squares of the plot a mesh is, each way: beside the line, in the
 * fields round it, and past them. */
const GROUP = [5, 9, 24];
/* And about how many pieces of each the whole hill may be. */
const PIECES = [34, 22, 8];
/* What each is drawn at further off, in steps of its own corners, and how
 * far off, in shares of `near`. */
const RUNGS = [[2, 4], [2], [2]];
const REACH = [[1, 2.4], [1.6], [5]];

class Sheet {
  constructor(size) {
    this.pos = [];
    this.nor = [];
    this.idx = [];
    this.at = size ? [] : null;
    this.kind = size ? [] : null;
    this.rel = size ? [] : null;
    this.n = 0;
  }

  put(x, y, z, nx, ny, nz) {
    this.pos.push(x, y, z);
    const l = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    this.nor.push(Math.round(nx * l), Math.round(ny * l), Math.round(nz * l), 0);
    this.n += 1;
    return this.n - 1;
  }

  mesh(material, name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    if (this.at) {
      g.setAttribute('dhAt', new THREE.Float32BufferAttribute(this.at, 4));
      g.setAttribute('dhKind', new THREE.BufferAttribute(new Uint8Array(this.kind), 4, true));
      g.setAttribute('dhRel', new THREE.BufferAttribute(new Uint8Array(this.rel), 4, true));
    }
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.name = name;
    m.receiveShadow = true;
    m.castShadow = false;
    /* after what stands on it: ../land.js. And the trail before the hill it
     * is dug into, which goes on beneath it: that was painted in full first. */
    m.renderOrder = name === 'trail' ? 0.9 : 1;
    m.matrixAutoUpdate = false;
    return m;
  }
}

/* A square's two triangles, a at its (0, 0), b along x, c along z. */
const square = (idx, a, b, c, d) => idx.push(a, d, b, a, c, d);

/*
 * THE HILL IN SQUARES: { meshes, frame(eye) }. The ones beside the track have
 * a corner a metre, and past `near` metres from the lens they are drawn from
 * every other one of the same corners, and then every fourth: no more to
 * hold but a list of them.
 */
export function hillMeshes(ground, material, near = Infinity) {
  const { plot, hill, land } = ground;
  const { TW, TH, x0, z0, fine } = plot;
  const bins = new Map();
  const nr = {};
  /* a long hill's pieces are the larger, so that a view down the whole of it
   * is no more pieces than a view down a short one */
  const sum = [0, 0, 0];
  for (const l of fine) {
    sum[l] += 1;
  }
  const groups = GROUP.map((g, l) => Math.max(g, Math.round(Math.sqrt(sum[l] / PIECES[l]))));
  for (let j = 0; j < TH; j += 1) {
    for (let i = 0; i < TW; i += 1) {
      const level = fine[j * TW + i];
      const g = groups[level];
      const key = `${'nmw'[level]}${Math.floor(i / g)},${Math.floor(j / g)}`;
      let q = bins.get(key);
      if (!q) {
        q = new Sheet();
        bins.set(key, q);
      }
      const step = [1, 4, 8][level];
      const e = level === 0 ? 1 : 4;
      const m = TILE / step;
      const at = q.n;
      const under = new Uint8Array((m + 1) * (m + 1));
      for (let b = 0; b <= m; b += 1) {
        for (let a = 0; a <= m; a += 1) {
          const x = x0 + i * TILE + a * step;
          const z = z0 + j * TILE + b * step;
          /* read a hair inside, so a shared edge is this square's own */
          const px = Math.min(x, x0 + (i + 1) * TILE - 1e-4);
          const pz = Math.min(z, z0 + (j + 1) * TILE - 1e-4);
          q.put(x, hill(px, pz), z, land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e));
          if (level === 0 && ground.find(x, z, nr) && !ground.bridged(nr.s) && nr.w - Math.abs(nr.d) > 0.35) {
            under[b * (m + 1) + a] = 1;
          }
        }
      }
      /* the same corners, every other one and every fourth */
      q.level = level;
      q.far = q.far || RUNGS[level].map(() => []);
      RUNGS[level].forEach((by, r) => {
        for (let b = 0; b < m; b += by) {
          for (let a = 0; a < m; a += by) {
            const k = at + b * (m + 1) + a;
            square(q.far[r], k, k + by, k + by * (m + 1), k + by * (m + 1) + by);
          }
        }
      });
      for (let b = 0; b < m; b += 1) {
        for (let a = 0; a < m; a += 1) {
          const k = b * (m + 1) + a;
          const [p0, p1, p2, p3] = [k, k + 1, k + m + 1, k + m + 2];
          /* what lies wholly under the ribbon is never seen */
          if (!(under[p0] && under[p3] && under[p1])) {
            q.idx.push(at + p0, at + p3, at + p1);
          }
          if (!(under[p0] && under[p2] && under[p3])) {
            q.idx.push(at + p0, at + p2, at + p3);
          }
        }
      }
    }
  }
  const meshes = [];
  const ladders = [];
  for (const q of bins.values()) {
    const m = q.mesh(material, 'hill');
    meshes.push(m);
    const rungs = [m];
    for (const idx of q.far) {
      if (idx.length > q.idx.length * 0.7) {
        continue;
      }
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(m.geometry.attributes)) {
        g.setAttribute(k, a);
      }
      g.setIndex(q.n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.boundingSphere = m.geometry.boundingSphere;
      const far = m.clone();
      far.geometry = g;
      far.visible = false;
      meshes.push(far);
      rungs.push(far);
    }
    const c = m.geometry.boundingSphere;
    ladders.push({ rungs, on: 0, x: c.center.x, z: c.center.z, r: c.radius * 0.7, d: [0, 1, 2].map((k) => near * REACH[q.level][k]) });
  }
  return {
    meshes,
    frame(eye) {
      for (let i = 0; i < ladders.length; i += 1) {
        const p = ladders[i];
        const d = Math.sqrt((p.x - eye.x) * (p.x - eye.x) + (p.z - eye.z) * (p.z - eye.z)) - p.r;
        let on = 0;
        while (on + 1 < p.rungs.length && d > p.d[on]) {
          on += 1;
        }
        if (on !== p.on) {
          p.rungs[p.on].visible = false;
          p.rungs[on].visible = true;
          p.on = on;
        }
      }
    },
  };
}

export function farMesh(ground, material) {
  const { far, plot, valley } = ground;
  const q = new Sheet();
  const { n, step, out } = far;
  const E = 60;
  const put = (x, z) => q.put(x, valley(Math.min(x, out - 0.01), Math.min(z, out - 0.01)), z, valley(x - E, z) - valley(x + E, z), 2 * E, valley(x, z - E) - valley(x, z + E));
  const whole = new Int32Array(n * n).fill(-1);
  const node = (i, j) => {
    const k = j * n + i;
    if (whole[k] < 0) {
      whole[k] = put(-out + i * step, -out + j * step);
    }
    return whole[k];
  };
  const part = 16;
  for (let j = 0; j + 1 < n; j += 1) {
    for (let i = 0; i + 1 < n; i += 1) {
      const ax = -out + i * step;
      const az = -out + j * step;
      const clear = ax >= plot.x1 || ax + step <= plot.x0 || az >= plot.z1 || az + step <= plot.z0;
      if (clear) {
        square(q.idx, node(i, j), node(i + 1, j), node(i, j + 1), node(i + 1, j + 1));
        continue;
      }
      if (ax >= plot.x0 && ax + step <= plot.x1 && az >= plot.z0 && az + step <= plot.z1) {
        continue;
      }
      /* across the plot's edge: in pieces on the same two planes, and only
       * those outside it */
      for (let b = 0; b < step / part; b += 1) {
        for (let a = 0; a < step / part; a += 1) {
          const x = ax + a * part;
          const z = az + b * part;
          if (x >= plot.x0 && x < plot.x1 && z >= plot.z0 && z < plot.z1) {
            continue;
          }
          square(q.idx, put(x, z), put(x + part, z), put(x, z + part), put(x + part, z + part));
        }
      }
    }
  }
  /* THE SKYLINE BEHIND IT, which was not measured: ridges as high as the ones
   * that were, so no valley ends at a flat line like a sea's */
  let lo = Infinity;
  let hi = -Infinity;
  const rim = [];
  const sides = 4 * Math.round((2 * out) / (step * 5));
  for (let k = 0; k < sides; k += 1) {
    const t = (k / sides) * 4;
    const e = Math.floor(t);
    const f = (t - e) * 2 - 1;
    const [x, z] = [[f, -1], [1, f], [-f, 1], [-1, -f]][e];
    const h = valley(Math.min(x * out, out - 0.01), Math.min(z * out, out - 0.01));
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
    rim.push([x * out, h, z * out]);
  }
  const wave = (k, a) => 0.5 + 0.5 * Math.sin(k * a + a * 40) * Math.sin(k * a * 0.37 + 2);
  const rows = [1, 1.3, 1.62, 1.9].map((far1, j) => rim.map(([x, h, z], k) => {
    const up = [0, 0.3, 0.8, 0.5][j] + [0, 0.3, 0.42, 0.3][j] * wave(k + j * 3, 0.9);
    const y = j ? Math.max(h * [1, 0.7, 0.2, 0][j] + (lo + (hi - lo) * up) * [0, 0.3, 0.8, 1][j], lo) : h;
    return q.put(x * far1, y, z * far1, -x * 0.4, out, -z * 0.4);
  }));
  for (let j = 0; j + 1 < rows.length; j += 1) {
    for (let k = 0; k < sides; k += 1) {
      const n1 = (k + 1) % sides;
      q.idx.push(rows[j][k], rows[j][n1], rows[j + 1][k], rows[j][n1], rows[j + 1][n1], rows[j + 1][k]);
    }
  }
  const m = q.mesh(material, 'far');
  /* behind everything there is, so nothing under it is painted twice */
  m.renderOrder = 2;
  return m;
}

/* Which paint a kind of ground is: [grass, rock, wood, loam]. */
const KINDS = {
  dirt: [0, 0, 0, 0], hard: [0, 0, 0, 0], grass: [1, 0, 0, 0], rock: [0, 1, 0, 0], wood: [0, 0, 1, 0], loam: [0, 0, 0, 1],
};
/* One kind goes over into the next in a few strides, and the paint makes a
 * ragged edge of that. From one row to the next it was a straight cut right
 * across the trail, a line worn in grass one side of it and a whole bed of
 * earth on the other. Boards end where they end. */
const EASE = [-2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7];
function kindAt(course, s) {
  const own = KINDS[course.groundAt(s)] || KINDS.dirt;
  if (own === KINDS.wood) {
    return own;
  }
  const sum = [0, 0, 0, 0];
  let n = 0;
  for (const d of EASE) {
    const k = KINDS[course.groundAt(Math.max(0, Math.min(course.length, s + d)))] || KINDS.dirt;
    if (k !== KINDS.wood) {
      n += 1;
      sum[0] += k[0];
      sum[1] += k[1];
      sum[3] += k[3];
    }
  }
  return sum.map((v) => v / n);
}

/*
 * WHERE THE CORNERS OF A ROW GO, from its right edge to its left. They keep
 * to what there is to draw and not to a rule: close in the wheels' track,
 * one on the crest of what they threw out, and three where it comes down to
 * the hill. `near` is how far off the track the close ones are.
 */
const ACROSS = {
  low: { near: [0.26], heap: [0], edge: [0.5, 0] },
  medium: { near: [0.18, 0.4], heap: [0], edge: [0.7, 0.35, 0] },
  high: { near: [0.12, 0.24, 0.37, 0.62, 1], heap: [-0.3, 0, 0.32], edge: [0.7, 0.35, 0] },
};
function acrossOf(tier, track, half, wr, wl) {
  const q = ACROSS[tier];
  const side = (w, from) => {
    const last = w - q.edge[0];
    const own = [...q.near.map((v) => from + v), ...q.heap.map((v) => half - 0.12 + v)];
    /* no room for one is no reason to have them cross */
    let was = Math.min(from, last - 0.02 * (own.length + 1));
    return [...own.map((v, k) => {
      was = Math.max(was + 0.02, Math.min(v, last - 0.02 * (own.length - k)));
      return was;
    }), ...q.edge.map((v) => w - v)];
  };
  return [...side(wr, -track).map((v) => -v).reverse(), track, ...side(wl, track)];
}

/*
 * THE RIBBON, { meshes, frame(eye) }: a row of corners across it each metre
 * and two at a sheer face, with `fine` rows to the metre where ./relief.js
 * has something there to draw. A mesh a stretch of it, which past `near`
 * metres from the lens is drawn from the rows a metre apart and every other
 * corner of those: the same corners, and the other end of the same list.
 */
export function trailMeshes(ground, relief, material, { tier, fine, near, sun, length = 128 }) {
  const { course, hill } = ground;
  const { S } = course.profile;
  const st = [];
  for (let k = 0; k < S.length; k += 1) {
    const s = S[k];
    const twin = (k > 0 && S[k - 1] === s) || (k + 1 < S.length && S[k + 1] === s);
    const last = st.length ? st[st.length - 1].s : -9;
    if (twin || k === S.length - 1 || s - last >= 1 - 1e-6) {
      const far = s - last;
      const busy = far <= 1.001 ? Math.max(relief.busy(last), relief.busy((s + last) / 2), relief.busy(s)) : 0;
      /* bumps and ruts are what the close rows are for: lumps are longer */
      const n = busy > 0.06 ? fine : (busy > 0.012 ? (fine + 1) >> 1 : 1);
      for (let q = 1; q < n; q += 1) {
        st.push({ s: last + (far * q) / n, side: 0, own: false });
      }
      st.push({ s, side: twin ? (k > 0 && S[k - 1] === s ? 1 : -1) : 0, own: true });
    }
  }
  const told = {};
  /* where the light comes from, along the ground */
  const far1 = Math.sqrt(sun[0] * sun[0] + sun[2] * sun[2]) || 1;
  const [sx, sz] = [sun[0] / far1, sun[2] / far1];
  const over = Math.max(3, Math.min(11, course.length - course.finishS - 1.5));
  const rows = st.map(({ s, side, own }) => {
    const i = Math.min(course.length - 1, Math.floor(s));
    const f = s - i;
    const a = course.points[i];
    const b = course.points[i + 1];
    const x = a.x + (b.x - a.x) * f;
    const z = a.z + (b.z - a.z) * f;
    let hx = a.hx + (b.hx - a.hx) * f;
    let hz = a.hz + (b.hz - a.hz) * f;
    const l = Math.sqrt(hx * hx + hz * hz);
    hx /= l;
    hz /= l;
    const wl = ground.wideAt(s, 1);
    const wr = ground.wideAt(s, -1);
    const e = side ? side * 1e-5 : 0;
    /* and as if it were never quite square to them, or the bumps across a
     * trail with the sun on its flank would have no dark side at all */
    const slant = (v) => v / ((v < 0 ? -v : v) + 0.35);
    const row = {
      s, side, own, fore: slant(hx * sx + hz * sz), left: slant(hz * sx - hx * sz), p: [], bare: ground.bridged(s),
    };
    const half = course.halfAt(s);
    const track = relief.trackAt(s);
    /* past the finish it runs out: the paint is told of less and less trail,
     * and what it has at an edge, a ragged one, closes over the last of it.
     * It stopped in a straight cut across the gravel, and every run ends
     * looking at that */
    const gone = Math.max(0, 1 - (course.length - s) / over);
    const kind = kindAt(course, s);
    const k = [gone && !kind[2] ? kind.map((v) => v * (1 - gone)) : kind, (half + 2.2) * Math.sqrt(1 - gone * gone) - 2.2, track];
    for (const sd of acrossOf(tier, track, half, wr, wl)) {
      const px = x + hz * sd;
      const pz = z - hx * sd;
      const up = relief.drawn(s, sd, told);
      row.p.push({
        x: px, y: ground.ribbon(s + e, sd, px, pz) + up, z: pz, d: sd, rut: told.rut, loose: told.loose, up,
      });
    }
    row.k = k;
    return row;
  });
  const M = rows[0].p.length;
  const out = [];
  let q = null;
  const wants = (row) => {
    if (row.at === undefined || row.sheet !== q) {
      row.at = q.n;
      row.sheet = q;
      for (let c = 0; c < M; c += 1) {
        const p = row.p[c];
        q.put(p.x, p.y, p.z, p.nx, p.ny, p.nz);
        q.at.push(p.d, row.k[1], row.k[2], row.s);
        q.kind.push(...row.k[0].map((v) => v * 255));
        q.rel.push(Math.round(p.rut * 255), Math.round(p.loose * 255), Math.round((p.up + 0.06) * 1416), Math.max(0, Math.min(255, Math.round(128 + p.lit * 380))));
      }
    }
    return row.at;
  };
  /* which way each corner faces, from the rows either side of it unless one
   * is over an edge */
  rows.forEach((row, r) => {
    const back = r > 0 && rows[r - 1].s < row.s ? rows[r - 1] : row;
    const fore = r + 1 < rows.length && rows[r + 1].s > row.s ? rows[r + 1] : row;
    for (let c = 0; c < M; c += 1) {
      const a = back.p[c];
      const b = fore.p[c];
      const l = row.p[Math.min(M - 1, c + 1)];
      const m = row.p[Math.max(0, c - 1)];
      const [ax, ay, az] = [b.x - a.x, b.y - a.y, b.z - a.z];
      const [bx, by, bz] = [l.x - m.x, l.y - m.y, l.z - m.z];
      const p = row.p[c];
      /* how far the bump itself leans to the light, whatever the hill does */
      const down = (b.up - a.up) / Math.max(0.1, fore.s - back.s);
      const over = (l.up - m.up) / Math.max(0.05, l.d - m.d);
      p.lit = -(down * row.fore + over * row.left);
      p.nx = ay * bz - az * by;
      p.ny = az * bx - ax * bz;
      p.nz = ax * by - ay * bx;
      if (p.ny < 0) {
        p.nx = -p.nx;
        p.ny = -p.ny;
        p.nz = -p.nz;
      }
    }
  });
  let from = -Infinity;
  /* the last row of the metre's own, and what is drawn from those alone */
  let key = null;
  for (let r = 0; r + 1 < rows.length; r += 1) {
    const a = rows[r];
    const b = rows[r + 1];
    if (!q || (a.own && a.s - from > length)) {
      q = new Sheet(1);
      q.from = a.s;
      from = a.s;
      q.far = [];
      q.both = [];
      out.push(q);
    }
    if (b.s === a.s) {
      /* the face of a lip or of a landing, in corners of its own */
      const down = a.p[M >> 1].y > b.p[M >> 1].y;
      for (let c = 0; c + 1 < M; c += 1) {
        const n = down ? 1 : -1;
        const P = course.points[Math.min(course.length, Math.round(a.s))];
        const v = [a.p[c], a.p[c + 1], b.p[c], b.p[c + 1]].map((p) => {
          const k = q.put(p.x, p.y, p.z, P.hx * n, 0.05, P.hz * n);
          /* no wheel's groove down the face: the line is put out of reach */
          q.at.push(p.d, a.k[1], 9, a.s);
          q.kind.push(0, 0, a.k[0][2] * 255, 255);
          q.rel.push(0, 0, 85, 128);
          return k;
        });
        /* the far bank's is the same corners the other way up, so one order
         * of them faces the gap from both sides */
        q.both.push(v[0], v[2], v[1], v[1], v[2], v[3]);
      }
      continue;
    }
    const i = wants(a);
    const j = wants(b);
    for (let c = 0; c + 1 < M; c += 1) {
      /* c runs right to left, so left is on the far side */
      q.idx.push(i + c, j + c, i + c + 1, i + c + 1, j + c, j + c + 1);
    }
    if (a.own) {
      key = a;
    }
    if (!b.own) {
      continue;
    }
    const i0 = wants(key);
    const by = M > 9 ? 2 : 1;
    for (let c = 0; c + by < M; c += by) {
      q.far.push(i0 + c, j + c, i0 + c + by, i0 + c + by, j + c, j + c + by);
    }
    /* ITS SIDES, where it stands over the hill: an open bridge has a deck's
     * edge (./build.js) and air */
    if (key.bare && b.bare) {
      continue;
    }
    for (const c of [0, M - 1]) {
      const [p0, p1] = [key.p[c], b.p[c]];
      const g0 = hill(p0.x, p0.z);
      const g1 = hill(p1.x, p1.z);
      if (p0.y - g0 < 0.06 && p1.y - g1 < 0.06) {
        continue;
      }
      const side = c ? 1 : -1;
      const P = course.points[Math.min(course.length, Math.round(key.s))];
      const v = [[p0, p0.y], [p1, p1.y], [p0, Math.min(g0, p0.y) - 0.4], [p1, Math.min(g1, p1.y) - 0.4]].map(([p, y]) => {
        const k = q.put(p.x, y, p.z, P.hz * side, 0.15, -P.hx * side);
        /* cut earth, not the pale rim of the trail: the ground's own drawing
         * let down over the edge from inside it */
        const w = key.k[1];
        q.at.push(side * (0.7 * w - Math.min(1.4 * w, p.y - y)), w, 9, p === p0 ? key.s : b.s);
        q.kind.push(0, key.k[0][1] * 255, key.k[0][2] * 255, 200);
        q.rel.push(0, 0, 85, 128);
        return k;
      });
      if (side > 0) {
        q.both.push(v[0], v[1], v[2], v[1], v[3], v[2]);
      } else {
        q.both.push(v[0], v[2], v[1], v[1], v[2], v[3]);
      }
    }
  }
  const parts = out.map((o) => {
    const all = o.idx.length;
    o.idx = o.idx.concat(o.both, o.far);
    const mesh = o.mesh(material, 'trail');
    const c = mesh.geometry.boundingSphere;
    const part = {
      mesh, near: all + o.both.length, from: all, far: o.both.length + o.far.length, on: -1, x: [], z: [],
    };
    /* a stretch of trail is long and bent: how far off it is, is how far its
     * own line is, and not a ball round all of it */
    for (let k = 0; k < o.at.length; k += 4 * M * 8) {
      part.x.push(o.pos[(k / 4) * 3]);
      part.z.push(o.pos[(k / 4) * 3 + 2]);
    }
    part.c = c;
    mesh.geometry.setDrawRange(0, part.near);
    return part;
  });
  return {
    meshes: parts.map((p) => p.mesh),
    frame(eye) {
      for (let i = 0; i < parts.length; i += 1) {
        const p = parts[i];
        const cx = p.c.center.x - eye.x;
        const cz = p.c.center.z - eye.z;
        /* a little further to leave than to come back to */
        const reach = near + (p.on === 1 ? 6 : 0);
        let on = 0;
        if (cx * cx + cz * cz < (reach + p.c.radius) * (reach + p.c.radius)) {
          for (let k = 0; k < p.x.length && !on; k += 1) {
            const dx = p.x[k] - eye.x;
            const dz = p.z[k] - eye.z;
            on = dx * dx + dz * dz < reach * reach ? 1 : 0;
          }
        }
        if (on !== p.on) {
          p.on = on;
          p.mesh.geometry.setDrawRange(on ? 0 : p.from, on ? p.near : p.far);
        }
      }
    },
  };
}
