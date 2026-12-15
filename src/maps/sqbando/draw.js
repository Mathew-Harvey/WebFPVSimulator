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

const UNIT_BALL = new THREE.SphereGeometry(1, 10, 7);
/* A small ball (a bulb, an icing scallop, a bauble) is a few pixels on
 * screen: six by four is round enough there at under half the triangles. */
const SMALL_BALL = new THREE.SphereGeometry(1, 6, 4);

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
  for (const b of I.balls) {
    if (skip(b)) {
      continue;
    }
    kit.begin(0, 0, 0, 0, cellOf(b, b.x, b.z));
    m4.makeScale(b.r, b.r * b.sy, b.r).setPosition(b.x, b.y, b.z);
    kit.add(b.m, b.r < 0.5 ? SMALL_BALL : UNIT_BALL, m4.clone());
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
