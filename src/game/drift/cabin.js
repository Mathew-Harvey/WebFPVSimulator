/*
 * FROM THE DRIVER'S SEAT: what is round a drift driver's head, in the car's
 * own paint. A dished three spoke wheel that turns as far as the real one
 * does, the driver's two hands on it, the dials behind it with needles that
 * move, the tall hand brake and the gear lever beside it, the dash, the
 * pillars and the cage, and the outside of the car as seen from in it.
 *
 * It is drawn only while somebody is in the seat, and it is built the first
 * time they are. The shell the rest of the world sees is put away for as long
 * as this one is out, so it is one car either way. Nothing in it is a texture
 * that is painted again while you drive: the dials' face is painted once and
 * what moves is a needle.
 *
 * THE HANDS go round with the wheel as far as an arm goes and then let go and
 * take it again higher up, and when it runs back by itself out of a slide
 * faster than anybody could feed it they open and let it, which is what a
 * drift driver's hands do. The one by the levers leaves the wheel for the
 * hand brake and for a gear.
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
import { mirrorWide } from '../../car/cars-drift.js';
import { DRIFT_CARS } from '../../car/specs-drift.js';

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const near = (k, dt) => 1 - Math.exp(-k * dt);

/* Where the driver's head is along the car and the foot and the head of the
 * windscreen with their half widths. They sit on the right, as the helmet
 * painted in the glass does. */
const SEATS = {
  r32: { head: -0.21, foot: 0.62, top: 0.05, z0: 0.66, z1: 0.56 },
  e82: { head: -0.27, foot: 0.54, top: 0, z0: 0.66, z1: 0.55 },
  v8: { head: -0.5, foot: 0.31, top: -0.25, z0: 0.68, z1: 0.565 },
};
const SIDE = 0.35;
const RIM = 0.168;
/* The wheel from the eye, and how far it leans to the driver. */
const REACH = 0.5;
const DROP = 0.295;
const TILT = -0.36;
/* How far the hood over the dials stands up from the dash. */
const HOOD = 0.095;
/* How far each hand goes round with the wheel before it takes it again,
 * clockwise positive: the right one goes down further than it goes up. */
const FAR = [[-1.3, 0.8], [-0.8, 1.3]];
const AGAIN = 0.5;

const V = new THREE.Vector3();
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const M = new THREE.Matrix4();

/* A dial: its middle on the panel's picture, its size, and what it counts. */
const FACES = {
  revs: [256, 128, 112], speed: [434, 150, 76], boost: [78, 150, 76],
};
const SWEEP = [-2.25, 2.25];

function dial(g, [x, y, r], n, big, red, word, accent) {
  g.fillStyle = '#17131f';
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.fillStyle = '#fbf3e2';
  g.beginPath();
  g.arc(x, y, r * 0.93, 0, 7);
  g.fill();
  const at = (u) => SWEEP[0] + (SWEEP[1] - SWEEP[0]) * u - Math.PI / 2;
  g.lineWidth = r * 0.13;
  g.strokeStyle = '#e0383b';
  g.beginPath();
  g.arc(x, y, r * 0.84, at(red), at(1));
  g.stroke();
  g.strokeStyle = '#17131f';
  g.fillStyle = '#17131f';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i <= n; i += 1) {
    const a = at(i / n);
    const main = i % big === 0;
    g.lineWidth = main ? r * 0.05 : r * 0.028;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    g.lineTo(x + Math.cos(a) * r * (main ? 0.72 : 0.8), y + Math.sin(a) * r * (main ? 0.72 : 0.8));
    g.stroke();
    if (main && r > 100) {
      g.font = `900 italic ${Math.round(r * 0.23)}px Arial Black, Arial, sans-serif`;
      g.fillText(String(i / big), x + Math.cos(a) * r * 0.54, y + Math.sin(a) * r * 0.54);
    }
  }
  g.fillStyle = accent;
  g.font = `900 italic ${Math.round(r * 0.2)}px Arial Black, Arial, sans-serif`;
  g.fillText(word, x, y + r * 0.5);
}

/* A round thing along a line of points [x, y, z, r], smooth from one to the
 * next and closed with a dome at its far end: a finger, a sleeve. `paint` is
 * one, or one for each length between two points; `flat` presses it, by how
 * much of its width it has across the way `press` points. */
function limb(S, line, paint, seg = 8, press = null, flat = 1, dome = true) {
  const rows = [];
  /* each ring is turned as the one before it was, or the skin is wrung */
  const over = new THREE.Vector3();
  const put = (o, d, r) => {
    if (!rows.length) {
      over.set(0, 1, 0);
      if (Math.abs(d.y) > 0.7) {
        over.set(1, 0, 0);
      }
    }
    over.addScaledVector(d, -over.dot(d)).normalize();
    Y.copy(over);
    Z.crossVectors(d, Y);
    const row = [];
    for (let k = 0; k <= seg; k += 1) {
      const a = (k / seg) * Math.PI * 2;
      const q = Y.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(Z, Math.sin(a) * r);
      if (press) {
        q.addScaledVector(press, q.dot(press) * (flat - 1));
      }
      row.push([o[0] + q.x, o[1] + q.y, o[2] + q.z]);
    }
    rows.push(row);
  };
  const D = new THREE.Vector3();
  const n = line.length;
  for (let i = 0; i < n; i += 1) {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(n - 1, i + 1)];
    D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    put(line[i], D, line[i][3]);
  }
  if (dome) {
    const e = line[n - 1];
    put([e[0] + D.x * e[3] * 0.6, e[1] + D.y * e[3] * 0.6, e[2] + D.z * e[3] * 0.6], D, e[3] * 0.72);
    put([e[0] + D.x * e[3], e[1] + D.y * e[3], e[2] + D.z * e[3]], D, 1e-4);
  }
  for (let i = 0; i + 1 < rows.length; i += 1) {
    S.sheet(typeof paint === 'string' ? paint : paint[Math.min(i, paint.length - 1)], [rows[i], rows[i + 1]], false);
  }
}

/* A bar of the cage or a pillar: its paint is on the side the world sees, and
 * the side the driver sees is padded dark, or a third of the view is pink. */
function bar(S, eye, a, b, r, out, seg = 14, r2 = r) {
  const T = new Skin();
  T.tube(out, a, b, r, seg, r2, false);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let i = 0; i < T.p.length; i += 9) {
    const c = [0, 1, 2].map((k) => (T.p[i + k] + T.p[i + 3 + k] + T.p[i + 6 + k]) / 3);
    const q = [0, 3, 6].map((o) => [T.p[i + o], T.p[i + o + 1], T.p[i + o + 2]]);
    /* how far round from the middle line it is, against where the eye is */
    const u = ((c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1]) + (c[2] - a[2]) * (b[2] - a[2])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2);
    const m = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u);
    const seen = (c[0] - m[0]) * (eye.x - mid[0]) + (c[1] - m[1]) * (eye.y - mid[1]) + (c[2] - m[2]) * (eye.z - mid[2]) > 0;
    S.tri(seen ? 'flock' : out, q[0], q[1], q[2]);
  }
}

/* The car's outside with the deck the cabin stands on cut out of it: what is
 * under there is the inside of the car. */
function openShell(B, f, s0, hx) {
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
    const inside = x < s0 - 0.02 && x > hx - 0.95 && Math.abs(z) < f.cabin(Math.min(x, hx + 0.3)) - 0.02 && y > f.belt(x) - 0.16;
    if (!inside) {
      keep.push(ix[i], ix[i + 1], ix[i + 2]);
    }
  }
  open.setIndex(keep);
  return open;
}

/* The road behind, for the mirrors: flat shapes and an ink line, in the air's
 * own colours. */
function roadBehind({ uCarSky, uCarLow }) {
  const cv = document.createElement('canvas');
  cv.width = 768;
  cv.height = 192;
  const c = cv.getContext('2d');
  const [W, H] = [cv.width, cv.height];
  const hor = H * 0.54;
  const mix = (a, hex, u) => `#${a.clone().lerp(new THREE.Color(hex), u).getHexString()}`;
  const sky = uCarSky.value;
  const air = c.createLinearGradient(0, 0, 0, hor);
  air.addColorStop(0, mix(sky, 0xffffff, 0));
  air.addColorStop(1, mix(sky, 0xffffff, 0.5));
  c.fillStyle = air;
  c.fillRect(0, 0, W, hor);
  let seed = 5;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const ink = mix(sky, 0x14121f, 0.92);
  /* hills, and trees before them */
  c.fillStyle = mix(sky, 0x3d5a52, 0.55);
  c.beginPath();
  c.moveTo(0, hor);
  for (let x = 0; x <= W; x += 24) {
    c.lineTo(x, hor - 26 - 15 * Math.sin(x * 0.011) - 7 * Math.sin(x * 0.037));
  }
  c.lineTo(W, hor);
  c.fill();
  for (let x = -10; x < W + 20; x += 15 + rnd() * 13) {
    const gap = Math.abs(x - W / 2) < 34;
    const r = gap ? 5 : 9 + rnd() * 13;
    const y = hor - r * 0.75;
    c.fillStyle = ink;
    c.beginPath();
    c.arc(x, y, r + 1.8, 0, 7);
    c.fill();
    c.fillStyle = mix(sky, [0x2f5a35, 0x3c6d34, 0x274b3a][Math.floor(rnd() * 3)], 0.86);
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  /* the ground, and the road down the middle of it to where it goes */
  c.fillStyle = mix(uCarLow.value, 0x5f7a35, 0.75);
  c.fillRect(0, hor, W, H - hor);
  const band = (a, b, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(W / 2 + a * 5, hor);
    c.lineTo(W / 2 + b * 5, hor);
    c.lineTo(W / 2 + b * 175, H);
    c.lineTo(W / 2 + a * 175, H);
    c.fill();
  };
  band(-1.12, 1.12, ink);
  band(-1.08, 1.08, mix(uCarLow.value, 0xf3ead6, 0.85));
  band(-0.98, 0.98, mix(uCarLow.value, 0x4b4658, 0.8));
  band(-0.5, -0.3, 'rgba(20,18,31,.45)');
  band(0.18, 0.4, 'rgba(20,18,31,.45)');
  c.fillStyle = ink;
  c.fillRect(0, hor - 1, W, 2);
  return cv;
}

export class Cabin {
  constructor(car) {
    this.car = car;
    const B = car.body;
    const spec = DRIFT_CARS[B.id] || DRIFT_CARS.r32;
    this.spec = spec;
    this.turns = spec.rim / spec.lock;
    const f = linesOf(B);
    const K = SEATS[B.id] || SEATS.r32;
    const hx = K.head;
    const roof = f.roof(hx);
    this.eye = new THREE.Vector3(hx, roof - 0.18, SIDE);
    const ey = this.eye.y;
    this.group = new THREE.Group();
    this.group.name = 'cabin';
    this.group.visible = false;
    this.mine = [];
    const mesh = (S, name) => {
      const m = new THREE.Mesh(S.geometry(), car.material);
      m.name = `cabin:${name}`;
      m.castShadow = false;
      m.receiveShadow = false;
      m.frustumCulled = false;
      this.mine.push(m.geometry);
      return m;
    };

    /* ---- the dash ---- */
    const S = new Skin();
    const foot = f.belt(K.foot) + f.crown(K.foot) * 0.5;
    const top = f.roof(K.top);
    const dx = hx + 0.74;
    const dy = Math.min(ey - 0.205, foot + 0.04);
    const shelf = [];
    const face = [];
    for (let i = 0; i <= 16; i += 1) {
      const z = -0.78 + (i / 16) * 1.56;
      const hood = Math.max(0, 1 - ((z - SIDE) / 0.23) ** 4);
      const up = hood * HOOD;
      shelf.push([
        [K.foot - 0.02, foot + 0.015, z], [(K.foot + dx) / 2 + 0.04, Math.max(foot, dy) + 0.015 + hood * 0.055, z], [dx - 0.05 * hood, dy + up, z],
      ]);
      face.push([[dx - 0.05 * hood, dy + up, z], [dx - 0.075 * hood - 0.03, dy - 0.025 + up, z], [dx - 0.02, dy - 0.05, z], [dx - 0.02, dy - 0.36, z]]);
    }
    S.sheet('flock', shelf, false);
    S.sheet('cloth', face, false);
    S.box({ x: 'body', y: 'ink', z: 'ink' }, [dx - 0.045, dy - 0.125, -0.76], [dx - 0.015, dy - 0.06, SIDE - 0.25]);
    /* the middle: two vents, a row of switches under covers, a big button */
    S.box({ x: 'carbon', y: 'ink', z: 'ink' }, [dx - 0.075, dy - 0.36, -0.17], [dx - 0.02, dy - 0.135, 0.09]);
    for (let c = 0; c < 4; c += 1) {
      const z = -0.125 + c * 0.055;
      S.box({ x: ['red', 'accent', 'accent', 'lamp'][c], y: 'ink', z: 'ink' }, [dx - 0.1, dy - 0.185, z - 0.012], [dx - 0.07, dy - 0.15, z + 0.012]);
    }
    S.tube('steel', [dx - 0.082, dy - 0.245, -0.09], [dx - 0.07, dy - 0.245, -0.09], 0.03, 14);
    S.tube('red', [dx - 0.095, dy - 0.245, -0.09], [dx - 0.08, dy - 0.245, -0.09], 0.021, 14);
    /* what holds the dials */
    S.box({ x: 'ink', y: 'ink', z: 'ink' }, [dx - 0.034, dy - 0.15, SIDE - 0.215], [dx - 0.02, dy + 0.045, SIDE + 0.215]);
    /* the column */
    S.tube('ink', [dx, ey - DROP - 0.1, SIDE], [hx + REACH + 0.06, ey - DROP - 0.015, SIDE], 0.045, 10, 0.04);

    /* ---- the pillars, the roof's lip and the cage ---- */
    for (const s of [1, -1]) {
      /* the pillar and the cage's leg lie one behind the other from the
       * driver's eye, so the two of them hide what one would */
      S.tube('ink', [K.foot + 0.03, foot, s * K.z0], [K.top, top - 0.02, s * K.z1], 0.017, 12, 0.015, false);
      bar(S, this.eye, [K.foot - 0.02, foot - 0.02, s * (K.z0 - 0.02)], [K.top - 0.04, top - 0.025, s * (K.z1 - 0.018)], 0.008, 'accent');
      bar(S, this.eye, [K.top - 0.04, top - 0.025, s * (K.z1 - 0.018)], [hx - 0.55, roof - 0.045, s * (K.z1 - 0.012)], 0.009, 'accent');
      const belt = f.belt(hx + 0.2) + 0.01;
      const w = f.cabin(hx + 0.2) - 0.01;
      const door = [
        [K.foot - 0.05, belt, s * (K.z0 + 0.02)], [hx - 0.75, belt, s * w],
        [hx - 0.75, belt - 0.42, s * (w - 0.04)], [K.foot - 0.05, belt - 0.42, s * (K.z0 - 0.02)],
      ];
      S.quad('dark', door[0], door[1], door[2], door[3]);
      S.quad('dark', door[3], door[2], door[1], door[0]);
      S.box({ x: 'body', y: 'body', z: 'body' }, [hx - 0.35, belt - 0.27, s > 0 ? w - 0.05 : -w - 0.0], [K.foot - 0.22, belt - 0.1, s > 0 ? w : -w + 0.05]);
      S.tube('flock', [K.foot - 0.03, belt + 0.004, s * (K.z0 + 0.01)], [hx - 0.75, belt + 0.004, s * (w - 0.01)], 0.024, 8, 0.024, false);
      /* the door's cross */
      S.tube('accent', [K.foot - 0.25, belt - 0.4, s * (w - 0.1)], [hx - 0.5, belt - 0.03, s * (w - 0.1)], 0.02, 10, 0.02, false);
      S.tube('accent', [K.foot - 0.2, belt - 0.08, s * (w - 0.1)], [hx - 0.5, belt - 0.36, s * (w - 0.1)], 0.02, 10, 0.02, false);
      /* the hoop behind, and the frame of the window */
      S.tube('accent', [hx - 0.55, belt - 0.45, s * (w - 0.08)], [hx - 0.55, roof - 0.065, s * (K.z1 - 0.03)], 0.021, 10, 0.021, false);
      S.tube('ink', [hx - 0.62, belt, s * (w - 0.01)], [hx - 0.62, roof - 0.03, s * K.z1], 0.045, 8, 0.04, false);
      S.tube('ink', [K.top, top - 0.02, s * K.z1], [hx - 0.62, roof - 0.03, s * K.z1], 0.028, 8, 0.028, false);
    }
    S.tube('accent', [K.top - 0.06, top - 0.012, -K.z1 + 0.03], [K.top - 0.06, top - 0.012, K.z1 - 0.03], 0.016, 10, 0.016, false);
    /* the two sun flaps, folded up */
    for (const s of [1, -1]) {
      S.box({ x: 'trim', y: 'trim', z: 'ink' }, [K.top - 0.2, top - 0.02, s * 0.3 - 0.17], [K.top - 0.07, top - 0.006, s * 0.3 + 0.17]);
    }
    S.tube('accent', [hx - 0.55, roof - 0.065, -K.z1 + 0.03], [hx - 0.55, roof - 0.065, K.z1 - 0.03], 0.021, 10, 0.021, false);
    const up = (x, z) => [x, f.roof(x) - 0.014, z];
    const lid = [[up(K.top + 0.03, -K.z1 - 0.01), up(K.top + 0.03, K.z1 + 0.01)], [up(K.top - 0.02, -K.z1), up(K.top - 0.02, K.z1)], [up(hx - 0.7, -K.z1), up(hx - 0.7, K.z1)]];
    S.sheet('cloth', lid, false);
    S.sheet('cloth', lid, true);
    /* a mirror on the screen: glass that shows sky, not a second picture */
    S.box('ink', [K.top - 0.0, top - 0.105, -0.1], [K.top + 0.03, top - 0.05, 0.1]);
    S.tube('ink', [K.top + 0.02, top - 0.05, 0], [K.top + 0.02, top, 0], 0.008, 6);

    /* ---- the other seat, a bucket with its belts ---- */
    const o = -SIDE - 0.02;
    S.box('trim', [hx - 0.2, dy - 0.62, o - 0.22], [hx + 0.32, dy - 0.5, o + 0.22]);
    for (const s of [1, -1]) {
      S.box({ x: 'accent', y: 'accent', z: 'trim' }, [hx - 0.2, dy - 0.56, o + s * 0.225 - 0.025], [hx + 0.3, dy - 0.38, o + s * 0.225 + 0.025]);
      S.box({ x: 'red', y: 'red', z: 'red' }, [hx - 0.31, dy - 0.45, o + s * 0.08 - 0.025], [hx - 0.29, dy + 0.02, o + s * 0.08 + 0.025]);
    }
    S.box({ x: 'trim', y: 'accent', z: 'accent' }, [-0.045, 0, -0.23], [0.045, 0.76, 0.23], (q) => [hx - 0.27 + q[0] - q[1] * 0.2, dy - 0.56 + q[1], o + q[2] * (q[1] > 0.5 ? 0.62 : 1)]);
    /* the tunnel and the floor */
    S.box({ x: 'dark', y: 'dark', z: 'dark' }, [hx - 0.6, dy - 0.75, -0.11], [dx, dy - 0.42, 0.09]);
    S.quad('ink', [hx - 0.9, dy - 0.74, 0.8], [dx + 0.2, dy - 0.74, 0.8], [dx + 0.2, dy - 0.74, -0.8], [hx - 0.9, dy - 0.74, -0.8]);
    S.quad('ink', [hx - 0.9, dy - 0.74, 0.8], [hx - 0.9, dy + 0.1, 0.8], [hx - 0.9, dy + 0.1, -0.8], [hx - 0.9, dy - 0.74, -0.8]);
    S.quad('ink', [hx - 0.9, dy - 0.74, -0.8], [hx - 0.9, dy + 0.1, -0.8], [hx - 0.9, dy + 0.1, 0.8], [hx - 0.9, dy - 0.74, 0.8]);
    this.inside = mesh(S, 'inside');
    this.group.add(this.inside);

    const [mx, my, mz] = B.mirror;
    this.glass(car, [
      [K.top - 0.002, top - 0.099, 0, 0.094, 0.043],
      [mx - 0.053, my + 0.05, mz + 0.1, 0.08, 0.05], [mx - 0.053, my + 0.05, -mz - 0.1, 0.08, 0.05],
    ]);
    this.dials(car, dx - 0.057, dy - 0.052);
    this.plate(dx - 0.047, dy - 0.0925);
    this.rim(mesh, hx, ey);
    this.levers(mesh, hx, dy);
    this.hands(mesh);

    this.open = new THREE.Mesh(openShell(B, f, K.foot, hx), car.material);
    this.open.name = 'cabin:shell';
    this.open.castShadow = false;
    this.open.receiveShadow = true;
    this.open.frustumCulled = false;
    this.mine.push(this.open.geometry);
    this.group.add(this.open);
    car.lean.add(this.group);
    this.angle = 0;
    this.gear = 1;
    this.shiftT = 0;
    this.pull = 0;
    this.fresh = true;
  }

  dials(car, x, y) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 320;
    const g = cv.getContext('2d');
    g.fillStyle = '#17131f';
    g.fillRect(0, 0, 512, 320);
    const accent = `#${new THREE.Color(car.livery.accent).getHexString()}`;
    const top = Math.ceil(this.spec.redline / 1000) + 1;
    this.most = { revs: top * 1000, speed: 240, boost: 1 };
    dial(g, FACES.speed, 12, 2, 1, 'km/h', accent);
    /* an engine with nothing blown into it has its oil there to be watched */
    dial(g, FACES.boost, 10, 5, 0.86, this.spec.boost ? 'boost' : 'oil', accent);
    dial(g, FACES.revs, top * 2, 2, this.spec.redline / 1000 / top, 'x1000', accent);
    /* and under them the plate for the dash */
    const body = `#${new THREE.Color(car.livery.body).getHexString()}`;
    g.fillStyle = body;
    g.fillRect(0, 260, 512, 60);
    g.fillStyle = accent;
    g.beginPath();
    g.moveTo(330, 260);
    g.lineTo(512, 260);
    g.lineTo(512, 320);
    g.lineTo(300, 320);
    g.fill();
    g.font = '900 italic 46px Arial Black, Arial, sans-serif';
    g.lineWidth = 9;
    g.lineJoin = 'round';
    g.strokeStyle = '#17131f';
    g.fillStyle = '#fbf3e2';
    for (const [w, x] of [['WEBFPV', 160], [String(car.livery.num).padStart(2, '0'), 440]]) {
      g.strokeText(w, x, 292);
      g.fillText(w, x, 292);
    }
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.face = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    const w = 0.4;
    const h = 0.2;
    this.panel = new THREE.Group();
    this.panel.position.set(x, y, SIDE);
    this.panel.rotation.set(0, -Math.PI / 2, 0);
    this.panel.rotateX(-0.14);
    const plane = new THREE.PlaneGeometry(w, h);
    for (let i = 0; i < 4; i += 1) {
      plane.attributes.uv.setY(i, 0.2 + plane.attributes.uv.getY(i) * 0.8);
    }
    this.mine.push(plane);
    this.panel.add(new THREE.Mesh(plane, this.face));
    this.red = new THREE.MeshBasicMaterial({ color: 0xe0383b, toneMapped: false });
    this.needles = {};
    for (const [k, [px, py, r]] of Object.entries(FACES)) {
      const l = (r / 512) * w * 0.86;
      const t = l * 0.055;
      const n = new THREE.BufferGeometry();
      n.setAttribute('position', new THREE.Float32BufferAttribute([-t, -l * 0.2, 0, t, -l * 0.2, 0, t * 0.35, l, 0, -t * 0.35, l, 0], 3));
      n.setIndex([0, 1, 2, 0, 2, 3]);
      this.mine.push(n);
      const m = new THREE.Mesh(n, this.red);
      m.position.set((px / 512 - 0.5) * w, (0.5 - py / 256) * h, 0.004);
      this.needles[k] = m;
      this.panel.add(m);
    }
    /* the light over them that says change up */
    const bulb = new THREE.PlaneGeometry(0.13, 0.014);
    this.mine.push(bulb);
    this.lamp = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false }));
    this.lamp.position.set(0, h / 2 + 0.013, 0.004);
    this.lamp.visible = false;
    this.panel.add(this.lamp);
    for (const m of this.panel.children) {
      m.frustumCulled = false;
    }
    this.group.add(this.panel);
  }

  /* The mirrors: a drawing of a road running away between trees, always the
   * same one, because a second look at the world would cost a second world.
   * It is wider than the glass, and what is in the glass goes across it as the
   * tail comes round (set), which is all of a mirror anybody driving sees.
   * [x, y, z, half across, height or half of it] */
  glass(car, list) {
    const at = [];
    const uv = [];
    const ix = [];
    /* where the round corners need a corner */
    const V = [0, 0.015, 0.05, 0.12, 0.24, 0.5, 0.76, 0.88, 0.95, 0.985, 1];
    list.forEach(([x, y, z, w, h], n) => {
      const h0 = n ? -h : 0;
      const hh = n ? h * 2 : h;
      V.forEach((v, i) => {
        for (const s of [-1, 1]) {
          const q = s * mirrorWide(v, n ? 3.4 : 9);
          at.push(x, y + h0 + v * hh, z + w * q);
          uv.push(0.5 - q * (n ? 0.15 : 0.2), n ? v : 0.22 + 0.6 * v);
        }
        if (i) {
          const o = at.length / 3 - 4;
          ix.push(o, o + 1, o + 3, o, o + 3, o + 2);
        }
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    this.mine.push(g);
    this.behind = new THREE.CanvasTexture(roadBehind(car.material.userData.car));
    this.behind.colorSpace = THREE.SRGBColorSpace;
    this.behind.generateMipmaps = false;
    this.behind.minFilter = THREE.LinearFilter;
    this.silver = new THREE.MeshBasicMaterial({ map: this.behind, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, this.silver);
    m.name = 'cabin:mirrors';
    m.frustumCulled = false;
    this.group.add(m);
  }

  /* The name on the dash, from the bottom of the dials' picture. */
  plate(x, y) {
    const g = new THREE.PlaneGeometry(0.56, 0.065);
    const uv = g.attributes.uv;
    for (let i = 0; i < 4; i += 1) {
      uv.setY(i, uv.getY(i) * 0.1875);
    }
    this.mine.push(g);
    const m = new THREE.Mesh(g, this.face);
    m.name = 'cabin:plate';
    m.position.set(x, y, SIDE - 0.25 - 0.28);
    m.rotation.set(0, -Math.PI / 2, 0);
    m.frustumCulled = false;
    this.group.add(m);
  }

  /* The wheel, about its own middle: round, dished, three spokes. */
  rim(mesh, hx, ey) {
    const W = new Skin();
    const n = 36;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      const p = [0, Math.cos(a) * RIM, Math.sin(a) * RIM];
      const q = [0, Math.cos(b) * RIM, Math.sin(b) * RIM];
      W.tube(i === 0 || i === n - 1 ? 'accent' : (i % 9 === 4 ? 'trim' : 'dark'), p, q, 0.0155, 9, 0.0155, false);
    }
    const D = 0.062;
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const at = (r, w, x) => [x, c * r - s * w, s * r + c * w];
      const r0 = 0.036;
      const r1 = RIM - 0.008;
      /* two bars and the gap between them */
      for (const k of [1, -1]) {
        const lo = k * 0.02 - 0.008;
        const hi = k * 0.02 + 0.008;
        W.quad('steel', at(r0, lo, D - 0.004), at(r1, lo, 0), at(r1, hi, 0), at(r0, hi, D - 0.004));
        W.quad('steel', at(r0, hi, D - 0.004), at(r1, hi, 0), at(r1, lo, 0), at(r0, lo, D - 0.004));
      }
    }
    W.tube('ink', [D + 0.05, 0, 0], [D - 0.012, 0, 0], 0.05, 18, 0.046);
    W.tube('accent', [D - 0.01, 0, 0], [D - 0.024, 0, 0], 0.028, 16, 0.025);
    this.wheel = mesh(W, 'wheel');
    this.tilt = new THREE.Group();
    this.tilt.position.set(hx + REACH, ey - DROP, SIDE);
    this.tilt.rotation.z = TILT;
    this.tilt.add(this.wheel);
    this.group.add(this.tilt);
  }

  /* The hand brake, tall and beside the wheel, and the gear lever by it. */
  levers(mesh, hx, dy) {
    const H = new Skin();
    H.box('metal', [-0.03, -0.02, -0.02], [0.03, 0.03, 0.02]);
    H.tube('steel', [0, 0, 0], [-0.01, 0.2, 0], 0.011, 8);
    H.tube('accent', [-0.01, 0.2, 0], [-0.016, 0.335, 0], 0.018, 10, 0.02);
    H.tube('ink', [-0.016, 0.335, 0], [-0.017, 0.345, 0], 0.021, 10);
    this.brake = mesh(H, 'handbrake');
    this.brake.position.set(hx + 0.52, dy - 0.365, 0.055);
    const G = new Skin();
    G.tube('steel', [0, 0, 0], [0, 0.235, 0.0], 0.009, 8);
    G.tube('body', [0, 0.23, 0], [0, 0.275, 0], 0.017, 12, 0.025);
    G.tube('body', [0, 0.275, 0], [0, 0.295, 0], 0.025, 12, 0.015);
    G.tube('ink', [0, -0.01, 0], [0, 0.05, 0], 0.045, 10, 0.014);
    this.stick = mesh(G, 'gears');
    this.stick.position.set(hx + 0.5, dy - 0.365, -0.05);
    this.group.add(this.brake, this.stick);
  }

  /* Two gloves and two sleeves. A glove is made closed round a bar that runs
   * along its own y, the back of the hand to +x; a sleeve runs from its
   * middle back along -x, as long as one metre, and is drawn to length. */
  hands(mesh) {
    this.hold = [];
    for (const s of [-1, 1]) {
      const G = new Skin();
      /* As a driver sees his own: the back of the hand on the outside of the
       * rim, the fingers going over the far side of it and their ends coming
       * round to the inside, the thumb along the near face. Cream, with a dark
       * grip and a pad over the knuckles, so that it is read on a dark wheel. */
      const P3 = new THREE.Vector3(0, 0, 1);
      limb(G, [[-0.03, -0.056, s * 0.026, 0.02], [-0.012, -0.04, s * 0.029, 0.031], [0.002, -0.004, s * 0.031, 0.036], [0.006, 0.026, s * 0.028, 0.032]], ['trim', 'white', 'white', 'white', 'white'], 11, P3, 0.62);
      for (let i = 0; i < 4; i += 1) {
        const y = 0.036 - i * 0.0225;
        const k = [0.94, 1, 0.97, 0.84][i];
        limb(G, [[0.012, y, s * 0.036, 0.0118 * k], [0.03, y + 0.001, s * 0.017, 0.0125 * k], [0.029, y, -s * 0.01, 0.0115 * k], [0.006, y - 0.002, -s * 0.0235, 0.0105 * k]], ['ink', 'white', 'trim', 'trim'], 7);
      }
      limb(G, [[-0.016, 0.006, s * 0.03, 0.0155], [-0.026, 0.03, s * 0.012, 0.0142], [-0.0235, 0.054, s * 0.002, 0.0118]], ['white', 'white', 'trim'], 8);
      const glove = mesh(G, s < 0 ? 'left' : 'right');
      const A = new Skin();
      limb(A, [[0.03, 0.004, 0, 0.022], [-0.05, 0, 0, 0.028], [-0.052, 0, 0, 0.032], [-0.085, 0, 0, 0.033], [-0.087, 0, 0, 0.03], [-0.3, 0, 0, 0.038], [-0.62, 0, 0, 0.046], [-1, 0, 0, 0.05]], ['white', 'accent', 'accent', 'accent', 'body'], 12, null, 1, false);
      const sleeve = mesh(A, s < 0 ? 'sleeve left' : 'sleeve right');
      this.group.add(glove, sleeve);
      this.hold.push({
        s, glove, sleeve, a: 0, go: null, off: 0, away: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(),
      });
    }
  }

  show(on) {
    if (this.group.visible !== on) {
      this.group.visible = on;
      this.car.shell.visible = !on;
      this.fresh = true;
    }
  }

  /* One hand's place on the wheel at `a` from where it lives, `off` clear of
   * it, in the group's own frame. */
  grip(h, out) {
    const a = h.s * (Math.PI / 2 - 0.12) + h.a;
    const r = RIM + 0.004 + h.off * 0.012;
    out.set(-0.006 - h.off * 0.024, Math.cos(a) * r, Math.sin(a) * r);
    this.tilt.updateMatrix();
    out.applyMatrix4(this.tilt.matrix);
    /* the bar under it runs along the rim: up, when the hand is at the side */
    const t = h.a * 0.86 + h.s * -0.12;
    Y.set(0, Math.cos(t), Math.sin(t));
    X.set(1, 0, 0);
    Z.crossVectors(X, Y);
    M.makeBasis(X, Y, Z);
    h.q.setFromRotationMatrix(M).premultiply(this.tilt.quaternion);
  }

  /* `p` the car's pose, `K` what the driver is doing: hand, boost, rim (null
   * for a car that is only being watched). */
  set(p, dt, K = null) {
    const rim = K && K.rim !== null && K.rim !== undefined ? K.rim : clamp(p[7] * this.turns, -this.spec.rim, this.spec.rim);
    const { spec } = this;
    if (this.fresh) {
      this.angle = rim;
      this.gear = p[19];
      this.hold.forEach((h) => {
        h.a = clamp(rim, FAR[h.s < 0 ? 0 : 1][0], FAR[h.s < 0 ? 0 : 1][1]) * 0.5;
        h.go = null;
        h.away = 0;
      });
      this.fresh = false;
    }
    const d = rim - this.angle;
    this.angle = rim;
    const rate = dt > 0 ? Math.abs(d) / dt : 0;
    /* a turn of the rim to the right is clockwise to the driver, who looks
     * along +x: +y goes to +z */
    this.wheel.rotation.x = rim;
    /* the road behind runs back the way the car came, not the way it looks */
    this.behind.offset.x = clamp(-0.43 * p[20] * Math.min(1, p[21] / 5), -0.3, 0.3);

    const turn = (k, u) => {
      this.needles[k].rotation.z = -(SWEEP[0] + (SWEEP[1] - SWEEP[0]) * clamp(u, 0, 1));
    };
    turn('revs', (p[18] * spec.redline) / this.most.revs);
    turn('speed', (p[21] * 3.6) / this.most.speed);
    turn('boost', spec.boost ? (K ? K.boost : p[17] * 0.8) : 0.3 + 0.42 * Math.min(1, p[18] * 1.6));
    this.lamp.visible = p[18] > 0.94;

    /* a gear: the stick goes through its gate and the hand goes with it */
    const gear = Math.round(p[19]);
    if (gear !== this.gear) {
      this.gear = gear;
      this.shiftT = 0.34;
    }
    this.shiftT = Math.max(0, this.shiftT - dt);
    const st = gear > 0 && gear % 2 === 0 ? 1 : -1;
    const side = gear <= 0 ? -1 : (gear < 3 ? -0.5 : (gear < 5 ? 0.25 : 1));
    const k = near(26, dt);
    this.stick.rotation.z += (st * 0.17 - this.stick.rotation.z) * k;
    this.stick.rotation.x += (side * 0.12 - this.stick.rotation.x) * k;
    const want = K ? K.hand : 0;
    this.pull += (want - this.pull) * near(30, dt);
    this.brake.rotation.z = 0.12 + this.pull * 0.34;
    this.brake.updateMatrix();
    this.stick.updateMatrix();

    for (const h of this.hold) {
      const w = FAR[h.s < 0 ? 0 : 1];
      const free = rate > 8.5;
      if (free) {
        h.go = null;
        h.a += (clamp(rim, -0.3, 0.3) - h.a) * near(12, dt);
      } else if (h.go !== null) {
        const e = h.go - h.a;
        h.a += clamp(e, -11 * dt, 11 * dt);
        if (Math.abs(e) < 0.05) {
          h.go = null;
        }
      } else {
        h.a += d;
        if (h.a > w[1] || h.a < w[0]) {
          h.go = h.a > 0 ? -AGAIN : AGAIN;
        }
      }
      h.off += ((free || h.go !== null ? 1 : 0) - h.off) * near(22, dt);
      this.grip(h, h.p);
      V.copy(h.p);
      if (h.s < 0) {
        /* the hand by the levers */
        const lever = want > 0.12 ? this.brake : (this.shiftT > 0 ? this.stick : null);
        if (lever) {
          this.lever = lever;
        }
        h.away += ((lever ? 1 : 0) - h.away) * near(lever ? 20 : 13, dt);
        if (h.away > 0.002 && this.lever) {
          const t = h.away * h.away * (3 - 2 * h.away);
          X.set(-0.012, this.lever === this.brake ? 0.275 : 0.27, 0).applyMatrix4(this.lever.matrix);
          V.lerp(X, t);
          V.y += Math.sin(t * Math.PI) * 0.03;
        }
      }
      h.glove.position.copy(V);
      h.glove.quaternion.copy(h.q);
      /* the sleeve goes from the wrist to the elbow */
      const wx = V.x - 0.02;
      const wy = V.y - 0.03;
      const wz = V.z + h.s * 0.012;
      X.set(wx - (this.eye.x + 0.06), wy - (this.eye.y - 0.56), wz - (SIDE + h.s * 0.27));
      const l = X.length();
      X.divideScalar(l);
      Z.crossVectors(X, Y.set(0, 1, 0)).normalize();
      Y.crossVectors(Z, X);
      M.makeBasis(X, Y, Z);
      h.sleeve.quaternion.setFromRotationMatrix(M);
      h.sleeve.position.set(wx, wy, wz);
      h.sleeve.scale.set(l, 1, 1);
    }
  }

  /* The dash and its dials put away, or back: the seat's own setting
   * (src/car/seatview.js). */
  dashOn(on) {
    this.inside.visible = on;
    this.panel.visible = on;
  }

  wheelOn(on) {
    this.bare(!on);
  }

  /* The wheel and the hands put away, for somebody who has real ones in front
   * of the screen. */
  bare(on) {
    this.tilt.visible = !on;
    for (const h of this.hold) {
      h.glove.visible = !on;
      h.sleeve.visible = !on;
    }
  }

  dispose() {
    this.show(false);
    this.group.removeFromParent();
    this.mine.forEach((g) => g.dispose());
    this.lamp.material.dispose();
    this.red.dispose();
    this.face.dispose();
    this.silver.dispose();
    this.behind.dispose();
    this.tex.dispose();
  }
}
