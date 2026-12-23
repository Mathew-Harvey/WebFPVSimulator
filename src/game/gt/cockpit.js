/*
 * FROM THE DRIVER'S SEAT: what is round a GT3 driver's head, in the car's
 * own frame and on the car's own paint, so it is lit with it and costs no
 * material of its own. The dash and its screen, the wheel with a driver's
 * gloves on it, the pillars and the cage, the tops of the doors, and through
 * the glass the car's own bonnet: its shell again without the cabin
 * (src/car/body.js).
 *
 * THE ARMS ARE NOT PART OF THE WHEEL. Each forearm has its elbow by the seat
 * and its wrist on the glove, put there every frame: hung on the rim, a sleeve
 * went round with it and stood across the windscreen in every hairpin. The
 * gloves go round with the wheel for as far as an arm does and then let the
 * rim slide through them.
 *
 * Built on the grid, five draws and the screen's one.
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
import { Skin, buildShell, linesOf } from '../../car/body.js';

/* Where each driver's head is along the car, the profile's own numbers. */
const HEAD = {
  shiden: -0.2, tengu: -0.62, raiko: -0.32, okami: -0.42,
};
/* And the foot and the head of its windscreen, with their half widths. */
const SCREEN = {
  shiden: [0.9, 0.16, 0.6, 0.54], tengu: [0.42, -0.2, 0.62, 0.54], raiko: [0.76, 0.06, 0.62, 0.53], okami: [0.6, 0.06, 0.66, 0.57],
};
const SEAT = -0.33;
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const M = new THREE.Matrix4();
/* The wheel turns this much more than the road wheels do. */
const RATIO = 11.2;
/* How far round a hand goes with it: a hundred degrees, and it comes up to
 * that slowly, so it does not stop dead. */
const REACH = 1.75;
export const handAt = (a) => REACH * Math.tanh(a / REACH);
/* The elbow, from the eye, and the wrist, from the middle of the wheel, in
 * the wheel's own frame before it is turned. */
const ELBOW = [0.13, -0.53, 0.27];
const WRIST = [-0.012, -0.03, 0.156];

export class Cockpit {
  constructor(car, light) {
    this.car = car;
    const B = car.body;
    const f = linesOf(B);
    const [a, b, z0, z1] = SCREEN[B.id] || SCREEN.shiden;
    const s0 = B.to(a);
    const s1 = B.to(b);
    const hx = B.to(HEAD[B.id] ?? -0.3);
    const roof = f.roof(hx);
    this.eye = new THREE.Vector3(hx, roof - 0.19, SEAT);
    this.group = new THREE.Group();
    this.group.name = 'cockpit';
    this.group.visible = false;

    const S = new Skin();
    const foot = f.belt(s0) + f.crown(s0) * 0.5;
    const top = f.roof(s1);
    /* the dash: a shelf under the glass, a hood over the screen, a face */
    const dx = hx + 0.72;
    const dy = this.eye.y - 0.2;
    const shelf = [];
    for (let i = 0; i <= 8; i += 1) {
      const z = -0.78 + (i / 8) * 1.56;
      const hood = Math.max(0, 1 - ((z - SEAT) / 0.27) ** 2);
      shelf.push([[s0 - 0.02, foot + 0.02, z], [(s0 + dx) / 2 + 0.05, Math.max(foot, dy) + 0.02 + hood * 0.03, z], [dx, dy + hood * 0.05, z], [dx - 0.05, dy - 0.03 + hood * 0.05, z], [dx - 0.03, dy - 0.34, z]]);
    }
    S.sheet('flock', shelf, false);
    /* a strip of the car's colour across it, and the middle's switches */
    S.box('body', [dx - 0.055, dy - 0.105, -0.05], [dx - 0.035, dy - 0.075, 0.76]);
    S.box({ x: 'carbon', y: 'ink', z: 'ink' }, [dx - 0.17, dy - 0.36, -0.04], [dx - 0.05, dy - 0.12, 0.2]);
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const y = dy - 0.17 - r * 0.055;
        const z = 0 + c * 0.048;
        S.box({ x: ['red', 'accent', 'white', 'lamp'][(r * 3 + c) % 4], y: 'ink', z: 'ink' }, [dx - 0.19, y - 0.012, z - 0.013], [dx - 0.16, y + 0.012, z + 0.013]);
      }
    }
    /* the pillars, the roof's lip, the cage inside them */
    for (const s of [1, -1]) {
      S.tube('cloth', [s0 + 0.03, foot, s * z0], [s1, top - 0.02, s * z1], 0.036, 10, 0.032, false);
      /* the screen's light down the cage, and the day's or the lamps' round
       * the far side of the pillar */
      S.tube('glow', [s0 - 0.139, foot, s * (z0 - 0.055)], [s1 - 0.089, top - 0.055, s * (z1 - 0.06)], 0.0045, 5, 0.0045, false);
      S.tube('warm', [s0 + 0.03, foot, s * (z0 - 0.036)], [s1, top - 0.02, s * (z1 - 0.032)], 0.004, 5, 0.004, false);
      S.tube('trim', [s0 - 0.12, foot, s * (z0 - 0.045)], [s1 - 0.07, top - 0.055, s * (z1 - 0.05)], 0.021, 8, 0.021, false);
      S.tube('trim', [s1 - 0.07, top - 0.055, s * (z1 - 0.05)], [hx - 0.5, roof - 0.06, s * (z1 - 0.03)], 0.021, 8, 0.021, false);
      /* the door's top and the net's bar */
      const belt = f.belt(hx + 0.2) + 0.01;
      const w = f.cabin(hx + 0.2) - 0.01;
      S.quad('cloth', [s0 - 0.05, belt, s * (z0 + 0.02)], [hx - 0.5, belt, s * w], [hx - 0.5, belt - 0.4, s * (w - 0.04)], [s0 - 0.05, belt - 0.4, s * (z0 - 0.02)]);
      S.quad('cloth', [s0 - 0.05, belt - 0.4, s * (z0 - 0.02)], [hx - 0.5, belt - 0.4, s * (w - 0.04)], [hx - 0.5, belt, s * w], [s0 - 0.05, belt, s * (z0 + 0.02)]);
      S.tube('ink', [s0 - 0.03, belt + 0.004, s * (z0 + 0.01)], [hx - 0.5, belt + 0.004, s * (w - 0.01)], 0.022, 6, 0.022, false);
      S.tube('trim', [s0 - 0.2, belt - 0.12, s * (w - 0.1)], [hx - 0.4, belt - 0.02, s * (w - 0.1)], 0.02, 8, 0.02, false);
    }
    S.tube('trim', [s1 - 0.07, top - 0.055, -z1 + 0.05], [s1 - 0.07, top - 0.055, z1 - 0.05], 0.021, 8, 0.021, false);
    const up = (x, z) => [x, f.roof(x) - 0.012, z];
    const head = [[up(s1 + 0.03, -z1 - 0.01), up(s1 + 0.03, z1 + 0.01)], [up(s1 - 0.02, -z1), up(s1 - 0.02, z1)], [up(hx - 0.5, -z1), up(hx - 0.5, z1)]];
    S.sheet('cloth', head, false);
    S.sheet('cloth', head, true);
    /* a little blower on the far side of the dash, as they all have */
    S.tube('ink', [dx + 0.12, dy + 0.04, 0.52], [dx + 0.05, dy + 0.06, 0.5], 0.05, 10);
    this.inside = new THREE.Mesh(S.geometry(), car.material);
    this.inside.name = 'cockpit:cabin';

    /* THE WHEEL, turning about its own middle, tipped to the driver */
    const W = new Skin();
    const ring = [];
    for (let i = 0; i <= 28; i += 1) {
      const t = (i / 28) * Math.PI * 2;
      const c = Math.cos(t);
      const n = Math.sin(t);
      /* flat top and bottom, round at the grips */
      const r = 0.148 / Math.max(Math.abs(c), Math.abs(n) * 1.24, 0.72);
      ring.push([c * Math.min(r, 0.158), n * Math.min(r, 0.128)]);
    }
    for (let i = 0; i < 28; i += 1) {
      const p = ring[i];
      const q = ring[i + 1];
      const top1 = p[1] > 0.1 && Math.abs(p[0]) < 0.08;
      if (!top1) {
        W.tube(Math.abs(p[0]) > 0.11 ? 'ink' : 'dark', [0, p[1], p[0]], [0, q[1], q[0]], 0.0165, 8, 0.0165, false);
      }
    }
    W.box({ x: 'carbon', y: 'ink', z: 'ink' }, [0.004, -0.088, -0.12], [0.024, 0.022, 0.12]);
    W.box({ x: 'ink', y: 'ink', z: 'ink' }, [-0.006, -0.062, -0.034], [0.006, -0.012, 0.034]);
    const spots = [['red', 0.004, -0.09], ['lamp', -0.03, -0.092], ['accent', -0.064, -0.082], ['lamp', 0.004, 0.09], ['red', -0.03, 0.092], ['accent', -0.064, 0.082], ['white', 0.006, -0.054], ['white', 0.006, 0.054]];
    for (const [c, y, z] of spots) {
      W.tube(c, [-0.007, y, z], [0.005, y, z], 0.0105, 8);
    }
    W.box('accent', [-0.02, 0.112, -0.012], [0.016, 0.128, 0.012]);
    for (const s of [1, -1]) {
      /* the paddles */
      W.box('ink', [0.034, -0.07, s * 0.1 - 0.02], [0.038, -0.01, s * 0.1 + 0.026]);
    }
    /* the light of the screen along the top of the rim and down its spokes */
    W.tube('glow', [-0.0145, 0.106, -0.07], [-0.0145, 0.106, 0.07], 0.004, 5);
    for (const s of [1, -1]) {
      W.tube('glow', [-0.004, 0.02, s * 0.118], [-0.004, -0.084, s * 0.118], 0.0025, 4);
    }
    const H = new Skin();
    for (const s of [1, -1]) {
      /* a glove round the grip: palm, four fingers over the front of it, a
       * thumb up the back, a strap at the wrist */
      const z = s * 0.15;
      H.tube('accent', [0.03, -0.045, z + s * 0.004], [0.024, 0.043, z + s * 0.004], 0.03, 12, 0.028);
      for (let i = 0; i < 4; i += 1) {
        const y = 0.034 - i * 0.022;
        H.tube('trim', [-0.02, y, z - s * 0.012], [0.03, y + 0.002, z + s * 0.022], 0.0125, 8, 0.013);
        H.tube('accent', [-0.0225, y, z - s * 0.014], [-0.014, y, z - s * 0.008], 0.0128, 8, 0.0128);
      }
      H.tube('accent', [-0.014, 0.05, z + s * 0.012], [-0.016, 0.045, z - s * 0.034], 0.013, 8, 0.011);
      H.tube('accent', [-0.006, -0.012, z + s * 0.014], [-0.03, -0.03, z + s * 0.02], 0.03, 10, 0.031);
    }
    this.wheel = new THREE.Mesh(W.geometry(), car.material);
    this.tilt = new THREE.Group();
    this.tilt.position.set(hx + 0.52, this.eye.y - 0.255, SEAT);
    this.tilt.rotation.z = -0.3;
    this.gloves = new THREE.Mesh(H.geometry(), car.material);
    this.gloves.name = 'cockpit:gloves';
    this.tilt.add(this.wheel, this.gloves);
    this.tilt.updateMatrix();
    /* A forearm, its wrist at nothing and its elbow at one metre along x: a
     * cuff, a band, a sleeve with two folds in it. The two are one draw, on the
     * wheels' own material, which is made for that. */
    const A = new Skin();
    A.tube('trim', [0, 0, 0], [0.17, 0, 0], 0.0315, 12, 0.036);
    A.tube('white', [0.17, 0, 0], [0.21, 0, 0], 0.04, 12, 0.04);
    A.tube('body', [0.21, 0, 0], [0.46, 0, 0], 0.037, 12, 0.047, false);
    A.tube('body', [0.46, 0, 0], [0.5, 0, 0], 0.047, 12, 0.043, false);
    A.tube('body', [0.5, 0, 0], [0.76, 0, 0], 0.043, 12, 0.055, false);
    A.tube('body', [0.76, 0, 0], [0.8, 0, 0], 0.055, 12, 0.051, false);
    A.tube('body', [0.8, 0, 0], [1, 0, 0], 0.051, 12, 0.06);
    this.sleeves = new THREE.InstancedMesh(A.geometry(), car.rims, 2);
    this.sleeves.name = 'cockpit:sleeves';
    this.sleeves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.elbow = [1, -1].map((s) => new THREE.Vector3(hx + ELBOW[0], this.eye.y + ELBOW[1], SEAT + s * ELBOW[2]));
    this.wrist = [new THREE.Vector3(), new THREE.Vector3()];
    this.arms(0);

    /* THE SCREEN, over the wheel */
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 128;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = THREE.LinearFilter;
    this.lit = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.125), this.lit);
    this.screen.position.set(dx - 0.062, dy - 0.052, SEAT);
    this.screen.rotation.set(0, -Math.PI / 2, 0);
    this.screen.rotateX(-0.12);
    this.drawn = 0;

    /* the car's own skin round the driver, with the deck the cabin stands on
     * cut out of it: what is under there is the inside of the car */
    const open = buildShell(B, { cabin: false }).shell;
    const at = open.attributes.position;
    const ix = open.index.array;
    const keep = [];
    for (let i = 0; i < ix.length; i += 3) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let k = 0; k < 3; k += 1) {
        x += at.getX(ix[i + k]) / 3;
        y += at.getY(ix[i + k]) / 3;
        z += at.getZ(ix[i + k]) / 3;
      }
      const inside = x < s0 - 0.02 && x > hx - 0.75 && Math.abs(z) < f.cabin(Math.min(x, hx + 0.3)) - 0.02 && y > f.belt(x) - 0.16;
      if (!inside) {
        keep.push(ix[i], ix[i + 1], ix[i + 2]);
      }
    }
    open.setIndex(keep);
    this.open = new THREE.Mesh(open, car.material);
    this.open.name = 'cockpit:shell';
    for (const m of [this.inside, this.wheel, this.gloves, this.sleeves, this.open]) {
      m.castShadow = false;
      m.receiveShadow = m === this.open;
      m.frustumCulled = false;
    }
    this.group.add(this.inside, this.tilt, this.sleeves, this.screen, this.open);
    car.lean.add(this.group);
    void light;
  }

  /* The wheel with the gloves on it, and the dash with its screen and the
   * pillars, on the screen or not: the seat's own setting
   * (src/car/seatview.js). */
  wheelOn(on) {
    this.tilt.visible = on;
    this.sleeves.visible = on;
  }

  /* The gloves at `a` round the wheel, and each forearm from its elbow to
   * the glove. */
  arms(a) {
    this.gloves.rotation.x = a;
    const c = Math.cos(a);
    const n = Math.sin(a);
    for (let i = 0; i < 2; i += 1) {
      const z = (i ? -1 : 1) * WRIST[2];
      const w = this.wrist[i].set(WRIST[0], WRIST[1] * c - z * n, WRIST[1] * n + z * c).applyMatrix4(this.tilt.matrix);
      X.subVectors(this.elbow[i], w);
      const l = X.length();
      X.divideScalar(l);
      Z.set(0, 0, 1).cross(X).normalize();
      Y.crossVectors(X, Z);
      M.makeBasis(X.multiplyScalar(l), Z, Y);
      M.setPosition(w);
      this.sleeves.setMatrixAt(i, M);
    }
    this.sleeves.instanceMatrix.needsUpdate = true;
  }

  dashOn(on) {
    this.inside.visible = on;
    this.screen.visible = on;
  }

  show(on) {
    if (this.group.visible !== on) {
      this.group.visible = on;
      this.car.shell.visible = !on;
    }
  }

  /* steer is the road wheels', radians, right positive. */
  set(steer, D, now) {
    const a = Math.max(-4.7, Math.min(4.7, steer * RATIO));
    if (a !== this.wheel.rotation.x) {
      this.wheel.rotation.x = a;
      this.arms(handAt(a));
    }
    if (now - this.drawn < 80) {
      return;
    }
    this.drawn = now;
    const { g } = this;
    g.fillStyle = '#0c0b14';
    g.fillRect(0, 0, 256, 128);
    const r = Math.max(0, Math.min(1, (D.revs - 0.4) / 0.6));
    g.fillStyle = '#2a2738';
    g.fillRect(8, 8, 240, 16);
    g.fillStyle = r > 0.93 ? '#ff4a3a' : (r > 0.75 ? '#ffc83d' : '#58e6a8');
    g.fillRect(8, 8, 240 * r, 16);
    g.fillStyle = r > 0.93 ? '#ff4a3a' : '#fbf3e2';
    /* clear of the wheel's own panel, which is over the foot of the screen */
    g.font = '900 italic 74px Arial Black, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(D.gear < 0 ? 'R' : String(D.gear || 'N'), 128, 88);
    g.fillStyle = '#fbf3e2';
    g.font = '900 34px Arial, sans-serif';
    g.fillText(String(Math.round(D.v * 3.6)), 48, 58);
    g.fillText(D.place, 212, 58);
    g.font = '700 17px Arial, sans-serif';
    g.fillStyle = '#9fb4d8';
    g.fillText('km/h', 48, 78);
    g.fillText(D.lap, 212, 78);
    g.fillStyle = D.delta < 0 ? '#58e6a8' : '#ff8d78';
    if (D.said) {
      g.fillText(D.said, 48, 98);
    }
    this.tex.needsUpdate = true;
  }

  dispose() {
    this.show(false);
    this.group.removeFromParent();
    this.inside.geometry.dispose();
    this.wheel.geometry.dispose();
    this.gloves.geometry.dispose();
    this.sleeves.geometry.dispose();
    this.sleeves.dispose();
    this.open.geometry.dispose();
    this.screen.geometry.dispose();
    this.lit.dispose();
    this.tex.dispose();
  }
}
