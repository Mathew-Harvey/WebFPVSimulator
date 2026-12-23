/*
 * first.js: the depth of the big things, laid down before they are painted.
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

/*
 * A street drawn house by house paints the back wall of a row and then the
 * front wall over it. In the town more than half of a frame on High went on
 * pixels nobody saw. So the walls, the roofs and the hill go down once as
 * depth alone, with no paint and next to no shader, and when they are drawn
 * for real every pixel behind another is refused before it is shaded.
 *
 * It is pushed a hair away from the eye, because two shaders may round the
 * same corner differently and the paint must always win.
 *
 * ONLY WHAT HIDES SOMETHING. A sill, a tile or a pot costs its corners here
 * as well as when it is painted and stands in front of next to nothing. What
 * is left out is painted as it always was: no pixel is any different.
 */
/* the least of a triangle that goes in, square metres. At one, a third of the
 * town's go in and hide all but as much: 1.19 coats of paint a pixel against
 * 1.16 with all of them, and 1.93 with no pass at all. */
const HIDES = 1;

export function depthFirst(scene, roots, wanted) {
  const list = [];
  const all = new THREE.Box3();
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position && wanted(o)) {
        const box = new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(o.matrixWorld);
        list.push({ o, box, at: box.getCenter(new THREE.Vector3()) });
        all.union(box);
      }
    });
  }
  const mid = all.getCenter(new THREE.Vector3());
  /* four quarters of the map, so what is behind the camera is mostly left
   * out and it is still only a draw or two more */
  const quarters = new Map();
  for (const q of list) {
    const key = (q.at.x > mid.x ? 1 : 0) + (q.at.z > mid.z ? 2 : 0) + (q.o.material.side === THREE.DoubleSide ? 4 : 0);
    if (!quarters.has(key)) {
      quarters.set(key, []);
    }
    quarters.get(key).push(q.o);
  }
  const group = new THREE.Group();
  group.name = 'depthFirst';
  const v = new THREE.Vector3();
  for (const [key, meshes] of quarters) {
    const pos = [];
    const idx = [];
    for (const o of meshes) {
      const p = o.geometry.attributes.position;
      const x = o.geometry.index;
      const n = x ? x.count : p.count;
      const w = new Float32Array(p.count * 3);
      for (let k = 0; k < p.count; k += 1) {
        v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).toArray(w, k * 3);
      }
      /* a corner goes in once, and only for a triangle that does */
      const put = new Int32Array(p.count).fill(-1);
      for (let k = 0; k < n; k += 3) {
        const c = [0, 1, 2].map((q) => (x ? x.getX(k + q) : k + q));
        const [e, f, h] = c.map((q) => q * 3);
        const ax = w[f] - w[e];
        const ay = w[f + 1] - w[e + 1];
        const az = w[f + 2] - w[e + 2];
        const bx = w[h] - w[e];
        const by = w[h + 1] - w[e + 1];
        const bz = w[h + 2] - w[e + 2];
        if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < 2 * HIDES) {
          continue;
        }
        for (const q of c) {
          if (put[q] < 0) {
            put[q] = pos.length / 3;
            pos.push(w[q * 3], w[q * 3 + 1], w[q * 3 + 2]);
          }
          idx.push(put[q]);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      name: 'depthFirst',
      vertexShader: 'void main() { gl_Position = projectionMatrix * ( modelViewMatrix * vec4( position, 1.0 ) ); }',
      fragmentShader: 'void main() { gl_FragColor = vec4( 0.0 ); }',
      side: key & 4 ? THREE.DoubleSide : THREE.FrontSide,
      colorWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 2,
    }));
    m.renderOrder = -10;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  scene.add(group);
  return {
    group,
    dispose() {
      for (const m of group.children) {
        m.geometry.dispose();
        m.material.dispose();
      }
      group.removeFromParent();
    },
  };
}
