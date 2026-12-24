/*
 * trapmerge.js: bakes a group of static meshes into one mesh a material.
 *
 * Quad Trap's range is a few hundred small solids (boards, posts, trees,
 * puffs of foliage) and drawn one by one that is a few hundred draw calls,
 * which the latency rule does not allow for a thing this size. Every mesh
 * under `root` that holds a plain geometry and a material is moved into
 * world space and joined with the others of its material; `root` is left
 * holding one mesh a material. Outline hulls are meshes like any other
 * (a back faced material, scaled), so they merge the same way.
 *
 * Not for anything that moves. Geometry is made non indexed, which is
 * fine at this size and keeps the merge to a loop.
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

export function mergeStatic(root, { cast = true, receive = false } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh && o.geometry && !o.isInstancedMesh && !Array.isArray(o.material)) {
      meshes.push(o);
    }
  });
  for (const m of meshes) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    /* An outline hull is a fresh material each, all of one colour: they
     * are one bucket by that colour. */
    const key = m.material.userData && m.material.userData.hullColor !== undefined ? `hull:${m.material.userData.hullColor}` : m.material;
    let b = buckets.get(key);
    if (!b) {
      b = { mat: m.material, list: [] };
      buckets.set(key, b);
    }
    b.list.push(g);
  }
  for (const m of meshes) {
    m.parent.remove(m);
  }
  for (const { mat, list } of buckets.values()) {
    let n = 0;
    for (const g of list) {
      n += g.attributes.position.count;
    }
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    let at = 0;
    for (const g of list) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, at * 3);
      if (g.attributes.normal) {
        nor.set(g.attributes.normal.array, at * 3);
      }
      if (g.attributes.uv) {
        uv.set(g.attributes.uv.array, at * 2);
      }
      at += c;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cast && !(mat.side === THREE.BackSide);
    mesh.receiveShadow = receive;
    root.add(mesh);
  }
  return root;
}
