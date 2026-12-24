/*
 * trapgun.js: the pump gun held in first person, and the pair of gloved
 * hands that hold it. Inked and painted like the rest of the range: a blued
 * barrel with a bead, a magazine tube under it, a walnut forend with grip
 * rings, a receiver with its ejection port, a stock cut from a side profile,
 * a trigger guard and a brass butt plate, then a tan glove on each hand and
 * a red sleeve running back out of the frame.
 *
 * LATENCY. Built once. Every part is merged to one mesh a material and the
 * forend, which slides on a pump, is its own merged group: about nine draw
 * calls for the gun and both hands, inked hulls included, always in view.
 * Nothing here moves except the forend and the whole gun's kick, set by the
 * view. Triangle count is about 4k.
 *
 * Metres, the barrel along -Z with its muzzle at z = -0.86, y up.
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
import { outlineHull } from './celmat.js';
import { mergeStatic } from './trapmerge.js';

const INK = 0x141a24;

function part(root, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, ink = 1.12) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (ink) {
    outlineHull(m, ink, INK);
  }
  root.add(m);
  return m;
}

/* A cylinder along Z. */
function tube(r, len, seg = 10) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateX(Math.PI / 2);
  return g;
}

/* A capsule from a to b, as a mesh in root. */
export function limb(root, mat, a, b, r, ink = 1.18) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 3, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  if (ink) {
    outlineHull(m, ink, INK);
  }
  root.add(m);
  return m;
}

function stockGeometry() {
  /* The side profile, z along the shape's x and y up: a comb that rises to
   * the cheek, a heel, a butt, and a drop to the pistol grip's wrist. */
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.034);
  s.lineTo(0.22, 0.036);
  s.lineTo(0.36, 0.05);
  s.lineTo(0.5, 0.058);
  s.lineTo(0.515, -0.1);
  s.lineTo(0.37, -0.062);
  s.lineTo(0.26, -0.052);
  s.lineTo(0.235, -0.1);
  s.lineTo(0.19, -0.112);
  s.lineTo(0.15, -0.05);
  s.lineTo(0.0, -0.04);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.034, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1 });
  g.translate(0, 0, -0.017);
  g.rotateY(-Math.PI / 2);
  return g;
}

export function buildPumpGun(mats) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const fore = new THREE.Group();
  root.add(body, fore);

  /* Barrel, bead, magazine tube and its cap. */
  part(body, tube(0.0125, 0.64), mats.blued, 0, 0, -0.54);
  part(body, new THREE.SphereGeometry(0.0065, 6, 5), mats.brass, 0, 0.0145, -0.855, 0, 0, 0, 1.3);
  part(body, tube(0.0105, 0.5), mats.blued, 0, -0.031, -0.5);
  part(body, tube(0.0145, 0.026), mats.steel, 0, -0.031, -0.77);
  /* Receiver, its port, the top rib. */
  part(body, new THREE.BoxGeometry(0.044, 0.072, 0.2), mats.blued, 0, -0.004, -0.1, 0, 0, 0, 1.1);
  part(body, new THREE.BoxGeometry(0.004, 0.024, 0.07), mats.dark, 0.0225, 0.012, -0.13, 0, 0, 0, 0);
  part(body, new THREE.BoxGeometry(0.018, 0.008, 0.2), mats.steel, 0, 0.034, -0.1, 0, 0, 0, 1.2);
  /* Stock, butt plate, trigger guard and trigger. */
  part(body, stockGeometry(), mats.stock, 0, 0, 0, 0, 0, 0, 1.06);
  part(body, new THREE.BoxGeometry(0.04, 0.172, 0.014), mats.brass, 0, -0.022, 0.52, 0, 0, 0, 1.1);
  const guard = new THREE.TorusGeometry(0.034, 0.0045, 5, 12, Math.PI);
  part(body, guard, mats.blued, 0, -0.04, 0.03, 0, Math.PI / 2, Math.PI, 1.2);
  part(body, new THREE.BoxGeometry(0.006, 0.024, 0.008), mats.steel, 0, -0.05, 0.035, -0.3, 0, 0, 1.2);

  /* The forend: a walnut sleeve round the tube with three grip rings. */
  part(fore, tube(0.027, 0.2, 12), mats.woodLight, 0, -0.031, -0.42);
  for (let i = 0; i < 3; i += 1) {
    part(fore, tube(0.0295, 0.008, 12), mats.stock, 0, -0.031, -0.485 + i * 0.016, 0, 0, 0, 1.1);
  }
  /* The left hand under it, fingers round the far side, thumb along the
   * near top, a cuff, and the sleeve going back out of the picture. */
  part(fore, new THREE.BoxGeometry(0.07, 0.056, 0.11), mats.glove, 0, -0.078, -0.4, 0, 0, 0, 1.14);
  for (let i = 0; i < 4; i += 1) {
    const z = -0.455 + i * 0.03;
    limb(fore, mats.glove, new THREE.Vector3(-0.026, -0.072, z), new THREE.Vector3(0.04, -0.05, z), 0.0175);
    limb(fore, mats.glove, new THREE.Vector3(0.04, -0.05, z), new THREE.Vector3(0.042, 0.004, z - 0.006), 0.016);
  }
  limb(fore, mats.glove, new THREE.Vector3(-0.03, -0.062, -0.37), new THREE.Vector3(-0.034, -0.008, -0.48), 0.02);
  limb(fore, mats.cuff, new THREE.Vector3(-0.032, -0.1, -0.33), new THREE.Vector3(-0.045, -0.13, -0.28), 0.042, 1.1);
  limb(fore, mats.sleeve, new THREE.Vector3(-0.045, -0.13, -0.28), new THREE.Vector3(-0.17, -0.42, 0.05), 0.05, 1.08);

  /* The right hand on the grip: palm, three fingers across the front of it,
   * the first along the guard, a thumb over the wrist of the stock. */
  part(body, new THREE.BoxGeometry(0.055, 0.08, 0.06), mats.glove, 0.014, -0.082, 0.205, 0, 0, 0.1, 1.14);
  for (let i = 0; i < 3; i += 1) {
    const y = -0.1 + i * 0.026;
    limb(body, mats.glove, new THREE.Vector3(0.03, y, 0.23), new THREE.Vector3(-0.026, y + 0.004, 0.172), 0.014);
  }
  limb(body, mats.glove, new THREE.Vector3(0.026, -0.05, 0.18), new THREE.Vector3(0.012, -0.044, 0.05), 0.013);
  limb(body, mats.glove, new THREE.Vector3(-0.012, -0.04, 0.262), new THREE.Vector3(-0.018, 0.026, 0.19), 0.016);
  limb(body, mats.cuff, new THREE.Vector3(0.028, -0.092, 0.25), new THREE.Vector3(0.05, -0.12, 0.3), 0.032, 1.1);
  limb(body, mats.sleeve, new THREE.Vector3(0.05, -0.12, 0.3), new THREE.Vector3(0.16, -0.34, 0.6), 0.04, 1.08);

  mergeStatic(body, { cast: false });
  mergeStatic(fore, { cast: false });
  /* The muzzle flash: a hot core and a long petal, both flat on the lens. */
  const flash = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95, fog: false }));
  const petal = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 7), new THREE.MeshBasicMaterial({ color: 0xff9a3d, transparent: true, opacity: 0.85, fog: false }));
  petal.rotation.x = -Math.PI / 2;
  petal.position.z = -0.17;
  flash.add(core, petal);
  flash.position.set(0, 0, -0.93);
  flash.visible = false;
  root.add(flash);
  return { root, fore, flash };
}
