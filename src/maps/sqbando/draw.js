/*
 * draw.js: how the two Squadding Quads mock ups (../sqbando, ../sqtrees)
 * draw the plan the Isle builder wrote, the North Pole Workshop's own
 * drawing (../northpole/index.js) lifted out unchanged so both can share it,
 * and its pen.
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
import { INK_COLOR } from '../../render/comic.js';
import { chunkOf, cellOf } from '../northpole/frame.js';
import { clumpBlob, CLUMP_SHAPES } from '../../render/clump.js';

/* A level polygon's top and walls, faced outward. */
function polyGeometry(pts, y0, y1) {
  let area = 0;
  for (let k = 0; k < pts.length; k += 1) {
    const [ax, az] = pts[k];
    const [bx, bz] = pts[(k + 1) % pts.length];
    area += ax * bz - bx * az;
  }
  /* In x, z with y up, a positive shoelace runs clockwise seen from above. */
  const P = area > 0 ? pts : [...pts].reverse();
  const top = [];
  for (let k = 1; k + 1 < P.length; k += 1) {
    top.push(P[0][0], y1, P[0][1], P[k + 1][0], y1, P[k + 1][1], P[k][0], y1, P[k][1]);
  }
  const side = [];
  for (let k = 0; k < P.length; k += 1) {
    const [ax, az] = P[k];
    const [bx, bz] = P[(k + 1) % P.length];
    side.push(ax, y0, az, ax, y1, az, bx, y1, bz, ax, y0, az, bx, y1, bz, bx, y0, bz);
  }
  const make = (arr) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.computeVertexNormals();
    return g;
  };
  return { top: make(top), side: make(side) };
}

/* A cable's curve, hanging `sag` at its middle. */
const WIRE_SEGMENTS = 8;
function wireCurve(w) {
  const a = new THREE.Vector3(...w.a);
  const b = new THREE.Vector3(...w.b);
  const c = a.clone().add(b).multiplyScalar(0.5);
  c.y -= 2 * w.sag;
  return new THREE.QuadraticBezierCurve3(a, c, b);
}

/* A small ball (a bulb, an icing scallop, a bauble) is a few pixels on
 * screen: six by four is round enough there at under half the triangles. */
const SMALL_BALL = new THREE.SphereGeometry(1, 6, 4);

/*
 * CROWNS AS CLUMPS. The owner, 2026-12-15, on building these maps: "ensure
 * the art style is correct- cell shading and manga rather than poly world".
 * A ten by seven sphere under the two band ramp shows its facets and its
 * many sided outline, which is the poly world look. So on Medium and High a
 * crown ball is the town's clump of lumps (clumpBlob in
 * src/render/clump.js): a scalloped outline, normals half sphere half lump
 * so each lump takes one clean toon band, 180 faces. Each gets one of the
 * eight shapes and its own spin from its position, so no two read alike,
 * and no rng is drawn. Low keeps a rounded 80 face icosahedron, as the
 * built maps' Low does. The solids are unchanged: every crown solid is a
 * capsule well inside what is drawn.
 */
const LOW_BALL = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
})();
const CLUMPS = Array.from({ length: CLUMP_SHAPES }, (_, k) => clumpBlob(k));
const spinOf = (x, z) => {
  const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
  return h - Math.floor(h);
};

/*
 * ONE SHADE FOR THE WHOLE CROWN. A clump's own normals still give each lump
 * its own light and shade, and the pen inks the crease between lumps, so a
 * tree of seven lumps read as a heap of rocks. A painter shades a crown as
 * one round mass: lit on the sun's side, one clean shadow on the other. So
 * each lump is baked in place with its normals turned to point out from
 * its crown's middle (b.crown, the ellipsoid the tree's lumps sit on, its
 * squash b.crownSy), the anime tree's trick. The scalloped outline stays,
 * the two band ramp draws one terminator across the whole crown, and the
 * pen, which finds edges by the turn of the normal, draws the silhouette
 * and leaves the inside clean. Same triangles; only the normals move.
 */
const _p = new THREE.Vector3();
function crownLump(unit, m, c, sy) {
  const g = unit.clone();
  g.applyMatrix4(m);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const k = 1 / Math.max(0.3, sy);
  for (let i = 0; i < pos.count; i += 1) {
    _p.set(pos.getX(i) - c[0], (pos.getY(i) - c[1]) * k * k, pos.getZ(i) - c[2]).normalize();
    nor.setXYZ(i, _p.x, _p.y, _p.z);
  }
  return g;
}

export function drawIsle(kit, I, low) {
  const skip = (t) => low && t.fine;
  for (const p of I.prisms) {
    if (skip(p)) {
      continue;
    }
    const mid = (p.e0 + p.e1) / 2;
    const am = p.profile.reduce((s, [a]) => s + a, 0) / p.profile.length;
    if (p.axis === 'x') {
      kit.begin(0, 0, 0, Math.PI / 2, cellOf(p, mid, am));
      kit.extrude(p.m, p.profile.map(([a, h]) => [-a, h]), p.e0, p.e1);
    } else {
      kit.begin(0, 0, 0, 0, cellOf(p, am, mid));
      kit.extrude(p.m, p.profile, p.e0, p.e1);
    }
  }
  for (const c of I.cyls) {
    if (skip(c)) {
      continue;
    }
    kit.begin(0, 0, 0, 0, cellOf(c, (c.a[0] + c.b[0]) / 2, (c.a[2] + c.b[2]) / 2));
    kit.cyl(c.m, c.a, c.b, c.r, c.seg, c.rTop);
  }
  /* A hollow stack (the Bando's chimney): the outer wall and its lip as
   * one lathe, the bore as another facing in, so the open top is seen as
   * the hole it is. Lathe faces point out for a profile that climbs, so
   * the bore's profile runs down. */
  for (const t of I.tubes || []) {
    kit.begin(0, 0, 0, 0, cellOf(t, t.x, t.z));
    const out = new THREE.LatheGeometry([new THREE.Vector2(t.r0, t.y0), new THREE.Vector2(t.r1, t.y1), new THREE.Vector2(t.bore, t.y1)], t.seg);
    out.translate(t.x, 0, t.z);
    kit.add(t.m, out);
    const bore = new THREE.LatheGeometry([new THREE.Vector2(t.bore, t.y1), new THREE.Vector2(t.bore, t.y0 - 0.6)], t.seg);
    bore.translate(t.x, 0, t.z);
    kit.add(t.inner, bore);
  }
  for (const c of I.cones) {
    if (skip(c)) {
      continue;
    }
    kit.begin(0, 0, 0, 0, cellOf(c, c.x, c.z));
    if (c.h < 0) {
      const g = new THREE.ConeGeometry(c.r, -c.h, c.seg, 1);
      g.rotateX(Math.PI);
      g.translate(c.x, c.y + c.h / 2, c.z);
      kit.add(c.m, g);
    } else {
      kit.crownCone(c.m, [c.x, c.y, c.z], c.r, c.h, c.seg);
    }
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s3 = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  for (const b of I.balls) {
    if (skip(b)) {
      continue;
    }
    kit.begin(0, 0, 0, 0, cellOf(b, b.x, b.z));
    if (b.r < 0.5) {
      m4.makeScale(b.r, b.r * b.sy, b.r).setPosition(b.x, b.y, b.z);
      kit.add(b.m, SMALL_BALL, m4.clone());
      continue;
    }
    const f = spinOf(b.x, b.z);
    q.setFromAxisAngle(UP, f * Math.PI * 2);
    s3.set(b.r, b.r * b.sy, b.r);
    m4.compose(v3.set(b.x, b.y, b.z), q, s3);
    if (low) {
      kit.add(b.m, LOW_BALL, m4.clone());
      continue;
    }
    /* A tree a pilot only sees across the site (b.far) is the 80 face
     * round blob, shaded the same way: at that distance its outline is a
     * few pixels and the clump's 180 faces buy nothing. */
    kit.add(b.m, crownLump(b.far ? LOW_BALL : CLUMPS[Math.floor(f * CLUMP_SHAPES) % CLUMP_SHAPES], m4, b.crown || [b.x, b.y, b.z], b.crownSy || b.sy));
  }
  for (const p of I.polys) {
    if (skip(p)) {
      continue;
    }
    const cx = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length;
    const cz = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length;
    const g = polyGeometry(p.pts, p.y0, p.y1);
    kit.begin(0, 0, 0, 0, cellOf(p, cx, cz));
    kit.add(p.top, g.top);
    kit.add(p.side, g.side);
  }
  for (const rb of I.ribbons) {
    if (skip(rb)) {
      continue;
    }
    const pos = [];
    for (let k = 0; k + 1 < rb.left.length; k += 1) {
      const a = rb.left[k];
      const b = rb.right[k];
      const c = rb.right[k + 1];
      const d = rb.left[k + 1];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    /* Faced up, whichever way the run was written. */
    const n = g.attributes.normal;
    if (n.getY(0) < 0) {
      const arr = g.attributes.position.array;
      for (let t = 0; t < arr.length; t += 9) {
        for (let c = 0; c < 3; c += 1) {
          const s = arr[t + 3 + c];
          arr[t + 3 + c] = arr[t + 6 + c];
          arr[t + 6 + c] = s;
        }
      }
      g.computeVertexNormals();
    }
    const mid = rb.left[Math.floor(rb.left.length / 2)];
    kit.begin(0, 0, 0, 0, cellOf(rb, mid[0], mid[2]));
    kit.add(rb.m, g);
  }
  for (const w of I.wires) {
    const curve = wireCurve(w);
    const mid = curve.getPoint(0.5);
    kit.begin(0, 0, 0, 0, cellOf(w, mid.x, mid.z));
    kit.add(w.m, new THREE.TubeGeometry(curve, WIRE_SEGMENTS, w.r, 3, false));
  }
  for (const a of I.assets) {
    kit.begin(a.x, a.y, a.z, a.yaw, chunkOf(a.x, a.z));
    kit.element(a.el);
  }
}

/* The wires again as lines, which are a pixel from any range. */
export function wireLines(I) {
  const pts = [];
  for (const w of I.wires) {
    const p = wireCurve(w).getPoints(WIRE_SEGMENTS);
    for (let i = 0; i < WIRE_SEGMENTS; i += 1) {
      pts.push(p[i].x, p[i].y, p[i].z, p[i + 1].x, p[i + 1].y, p[i + 1].z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.computeBoundingSphere();
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2c2a33 }));
  lines.name = 'squad wire lines';
  return lines;
}

/* THE NEAR CULL, as Sunnyfield's: the near cells off past `r`. */
export function nearCull(props, r) {
  const cells = [];
  const bb = new THREE.Box3();
  for (const g of props.children) {
    if (!g.name.startsWith('props:nn')) {
      continue;
    }
    bb.makeEmpty();
    for (const m of g.children) {
      if (!m.geometry) {
        continue;
      }
      if (!m.geometry.boundingBox) {
        m.geometry.computeBoundingBox();
      }
      bb.union(m.geometry.boundingBox);
    }
    if (!bb.isEmpty()) {
      cells.push({ group: g, x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z, on: true });
    }
  }
  const r2 = r * r;
  return {
    to(eye) {
      for (let i = 0; i < cells.length; i += 1) {
        const c = cells[i];
        const dx = Math.max(0, c.x0 - eye.x, eye.x - c.x1);
        const dz = Math.max(0, c.z0 - eye.z, eye.z - c.z1);
        c.on = dx * dx + dz * dz <= r2;
        c.group.visible = c.on;
      }
    },
    stats: () => ({ cells: cells.length, on: cells.filter((c) => c.on).length, radius: r }),
  };
}



/* THE HOUSE MAPS' PEN, the North Pole's (../northpole/index.js, poleInk). */
export function houseInk(post) {
  const u = post && post.ink && post.ink.mat && post.ink.mat.uniforms;
  if (!u) {
    return;
  }
  u.uInk.value.setHex(INK_COLOR);
  u.uConcaveAmount.value = 1;
  u.uSens.value *= 0.9;
  u.uConcave.value *= 0.5;
  const g = post.grade && post.grade.mat && post.grade.mat.uniforms;
  if (g && g.uSaturation) {
    g.uSaturation.value = 0.96;
  }
}

/*
 * THE BIRDS, the owner's "make these maps special" of 2026-12-15: rooks
 * wheeling round the Bando's chimney top and over its headframes, and over
 * the Field's clump, as they do in every frame of the footage. Life costs
 * one draw call a map: every bird is an instance of one ink black V, posed
 * each frame from the clock the shell hands updateAnim (simulated time, so
 * a paused flight pauses them) and never from frame time. Drawn only: a
 * bird gets out of a quad's way, so none of them is solid.
 *
 * A flock is { c: [x, y, z], n, r: [min, max], h: [min, max], w } (w the
 * turn rate, radians a second, its sign the way round).
 */
const BIRD = (() => {
  /* a rook from below and behind: two swept wings and a wedge of tail,
   * 0.9 m tip to tip, its tips raised so a flap reads as a flap */
  const v = [
    0, 0, 0.22, -0.45, 0.12, -0.05, 0, 0, -0.08,
    0, 0, 0.22, 0, 0, -0.08, 0.45, 0.12, -0.05,
    0, 0, -0.08, -0.09, 0, -0.32, 0.09, 0, -0.32,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
})();

export function flocks(scene, list, seed = 1) {
  const birds = [];
  let s = seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (const f of list) {
    for (let k = 0; k < f.n; k += 1) {
      birds.push({
        c: f.c, w: f.w * (0.85 + rnd() * 0.3), a0: rnd() * Math.PI * 2,
        r: f.r[0] + rnd() * (f.r[1] - f.r[0]), h: f.h[0] + rnd() * (f.h[1] - f.h[0]), ph: rnd() * 100,
      });
    }
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0x1c1a22, side: THREE.DoubleSide, fog: true });
  const mesh = new THREE.InstancedMesh(BIRD, mat, birds.length);
  mesh.name = 'birds';
  mesh.frustumCulled = false;
  scene.add(mesh);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  return {
    update(ms) {
      const t = ms / 1000;
      for (let i = 0; i < birds.length; i += 1) {
        const b = birds[i];
        const a = b.a0 + b.w * t;
        /* each bird's own wander in and out and up and down */
        const r = b.r * (1 + 0.18 * Math.sin(t * 0.31 + b.ph));
        p.set(b.c[0] + Math.cos(a) * r, b.c[1] + b.h + 1.6 * Math.sin(t * 0.47 + b.ph), b.c[2] + Math.sin(a) * r);
        /* heading along the circle, banked into it */
        const dir = b.w > 0 ? 1 : -1;
        e.set(0, -a - (dir * Math.PI) / 2 + Math.PI, -dir * 0.35);
        q.setFromEuler(e);
        /* flap in bursts, glide between: the tips' rise is the flap */
        const burst = Math.sin(t * 0.9 + b.ph) > 0.2;
        const flap = burst ? Math.sin(t * 11 + b.ph * 3) : 0.35;
        sc.set(1, 0.4 + 1.6 * flap, 1);
        m4.compose(p, q, sc);
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
