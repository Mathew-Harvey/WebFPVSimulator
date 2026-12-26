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
 *
 * IT IS DRAWN, NOT ONLY MODELLED: what is here is the shapes, rounded and
 * running into each other, and what is on them is one sheet inked for the car
 * and its paint (./cabinart.js, with the pens of ../../car/inkkit.js).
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
import { buildShell, linesOf } from '../../car/body.js';
import { mirrorWide } from '../../car/cars-drift.js';
import {
  Sheet, round, square, through, under,
} from '../../car/inkkit.js';
import { carMaterial } from '../../car/paint.js';
import { P as AT } from '../../car/pose.js';
import { DRIFT_CARS } from '../../car/specs-drift.js';
import { ART, PLAIN, SWITCHES, paintCabin } from './cabinart.js';
import { inGlass, offCard, putInGlass, seen } from './mirror.js';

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
const HOOD = 0.085;
/* The wrist, from the middle of the grip a hand has, and the elbow, from the
 * eye. */
const WRIST = [-0.058, -0.03, 0.0225];
const ELBOW = [0.1, -0.54, 0.27];
const {
  abs, cos, max, min, sin, PI,
} = Math;
const smooth = (t) => {
  const u = max(0, min(1, t));
  return u * u * (3 - 2 * u);
};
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
  const at = (u) => SWEEP[0] + (SWEEP[1] - SWEEP[0]) * u - PI / 2;
  const disc = (q, fill, dx = 0, dy = 0) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x + dx, y + dy, q, 0, 7);
    g.fill();
  };
  disc(r, '#17131f');
  disc(r * 0.97, '#a79cb8');
  disc(r * 0.935, '#17131f');
  /* the face, with the frame's shade along its head */
  disc(r * 0.9, '#cdbcc6');
  g.save();
  g.beginPath();
  g.arc(x, y, r * 0.9, 0, 7);
  g.clip();
  disc(r * 0.92, '#fbf3e2', r * 0.03, r * 0.085);
  g.restore();
  g.lineWidth = r * 0.13;
  g.strokeStyle = '#e0383b';
  g.beginPath();
  g.arc(x, y, r * 0.82, at(red), at(1));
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
    g.moveTo(x + cos(a) * r * 0.88, y + sin(a) * r * 0.88);
    g.lineTo(x + cos(a) * r * (main ? 0.7 : 0.78), y + sin(a) * r * (main ? 0.7 : 0.78));
    g.stroke();
    if (main && r > 100) {
      g.font = `900 italic ${Math.round(r * 0.23)}px Arial Black, Arial, sans-serif`;
      g.fillText(String(i / big), x + cos(a) * r * 0.53, y + sin(a) * r * 0.53);
    }
  }
  g.fillStyle = accent;
  g.font = `900 italic ${Math.round(r * 0.2)}px Arial Black, Arial, sans-serif`;
  g.fillText(word, x, y + r * 0.5);
  /* the glass over it, in one stroke of light */
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath();
  g.arc(x, y, r * 0.86, PI * 1.08, PI * 1.36);
  g.arc(x + r * 0.09, y + r * 0.09, r * 0.8, PI * 1.36, PI * 1.08, true);
  g.fill();
}

/* A GLOVE closed round a bar that runs along its own y through the middle of
 * it, the right one; the left is it in a mirror. The back of the hand is
 * outside the rim, the fingers go behind it and their tips come back round the
 * inside, and the thumb lies up the front of it. */
function gloveOf(s, coarse) {
  const H = new Sheet(ART, PLAIN, coarse);
  const w = (P) => P.map(([x, y, z, a, b]) => [x, y, s * (z - 0.151), a, b]);
  const flip = s < 0;
  H.sweep('glove', w(through([
    [-0.088, -0.036, 0.171, 0.021, 0.026], [-0.066, -0.027, 0.177, 0.0235, 0.031], [-0.036, -0.011, 0.1815, 0.023, 0.041],
    [-0.008, 0, 0.1825, 0.02, 0.046], [0.013, 0.002, 0.178, 0.0165, 0.0455], [0.026, 0.002, 0.171, 0.011, 0.043], [0.032, 0.002, 0.167, 0.002, 0.03],
  ], 2)), [-0.3, 0.2, s], { seg: 16, u1: 1.3, turn: 0.5, flip, square: 2.5 });
  for (let i = 0; i < 4; i += 1) {
    const y = 0.036 - i * 0.0232;
    const r = [0.0118, 0.0124, 0.0119, 0.0106][i];
    H.sweep('finger', w(through([
      [0.006, y, 0.183, r * 0.8, r * 0.86], [0.026, y, 0.177, r * 1.12, r * 1.06], [0.038, y - 0.001, 0.159, r, r],
      [0.037, y - 0.002, 0.139, r * 1.04, r * 1.02], [0.022, y - 0.003, 0.1255, r, r], [0.003, y - 0.0035, 0.1222, r, r],
      [-0.0125, y - 0.004, 0.1275, r * 0.98, r * 0.96], [-0.0205, y - 0.0045, 0.1375, r * 0.86, r * 0.88], [-0.0222, y - 0.005, 0.1445, r * 0.55, r * 0.6],
      [-0.0224, y - 0.005, 0.1478, 0.0002, 0.0002],
    ], 2)), (q) => (q > 8 ? [-1, 0, -s * 0.5] : (q > 7 ? [-0.6, 0, -s] : (q > 4 ? [1, 0, -s * 0.8] : [0.6, 0, s]))), { seg: 10, u1: 5.6, flip });
  }
  H.sweep('finger', w(through([
    [-0.062, -0.026, 0.166, 0.014, 0.017], [-0.049, -0.012, 0.161, 0.0185, 0.02], [-0.04, 0.012, 0.153, 0.0152, 0.0168],
    [-0.034, 0.035, 0.1445, 0.0138, 0.0148], [-0.0315, 0.052, 0.134, 0.0134, 0.0142], [-0.031, 0.0625, 0.1245, 0.0112, 0.0122], [-0.031, 0.0675, 0.1192, 0.0072, 0.008], [-0.031, 0.0692, 0.1172, 0.0002, 0.0002],
  ], 3)), [-1, 0.1, s * 0.25], { seg: 10, u0: 0.6, u1: 5.6, flip });
  return H;
}

/* A forearm, its wrist at nothing and its elbow at one along x: the glove's
 * cuff, the suit's, and the suit with its folds in it. */
function sleeveOf(coarse) {
  const A = new Sheet(ART, PLAIN, coarse);
  const P = [
    [-0.02, 0.018], [0.0, 0.029], [0.03, 0.0315], [0.055, 0.0322], [0.1, 0.0335], [0.143, 0.0362], [0.15, 0.0345], [0.2, 0.0365], [0.206, 0.0405],
    [0.24, 0.0425], [0.275, 0.0405], [0.31, 0.0435], [0.36, 0.0465], [0.45, 0.048], [0.48, 0.0455], [0.54, 0.0495], [0.66, 0.0525], [0.7, 0.0495], [0.78, 0.055], [1, 0.06],
  ];
  A.sweep('sleeve', P.map(([x, r]) => [x, 0, 0, r, r]), [0, 1, 0], {
    seg: 14, u0: -0.02, u1: 1, v: 0.5,
  });
  return A;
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
 * own colours and the place's own leaves. Four of it one over the other: the
 * road, the first of the smoke, and two of all the smoke there is, which take
 * turns while the tail is out (Cabin.set), as a cloud is drawn on paper. `dye`
 * is what the smoke is coloured with, as in ./drive.js SMOKES. */
const BEHIND = 4;
export function roadBehind({ uCarSky, uCarLow, uNight }, { leaf, turf, kind }, dye, many = BEHIND) {
  const W = 768;
  const H = 192;
  const [cv, c] = offCard(W, H * many);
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
  /* after dark it is a dark road that is behind, and the smoke on it is what
   * the moon has: it was noon in the mirrors of a mountain at night */
  const dark = Math.min(1, uNight ? uNight.value : 0);
  const night = (hex, from, to) => {
    if (dark > 0.05) {
      c.save();
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = `#${new THREE.Color(0xffffff).lerp(new THREE.Color(hex), dark).getHexString()}`;
      c.fillRect(0, from, W, to - from);
      c.restore();
    }
  };
  /* hills, and trees before them; in a town its blocks and its palms, and a
   * wall down either side: green hills stood behind the hotels of a harbour */
  const town = kind === 'town';
  const walled = town || kind === 'bowl';
  c.fillStyle = mix(sky, town ? 0x8f93a8 : 0x3d5a52, 0.55);
  c.beginPath();
  c.moveTo(0, hor);
  for (let x = 0; x <= W; x += 24) {
    c.lineTo(x, hor - 26 - 15 * Math.sin(x * 0.011) - 7 * Math.sin(x * 0.037));
  }
  c.lineTo(W, hor);
  c.fill();
  if (town) {
    /* the far ones first, and the nearest at the two ends */
    for (let i = 17; i >= 0; i -= 1) {
      const far = Math.floor(i / 2) / 9;
      const wide = 88 - 62 * far;
      const x = W / 2 + (i % 2 ? 1 : -1) * (40 + 350 * (1 - far)) - wide / 2;
      const tall = (30 + 34 * rnd()) * (1.35 - 0.8 * far);
      c.fillStyle = ink;
      c.fillRect(x - 2, hor - tall - 2, wide + 4, tall + 2);
      c.fillStyle = mix(sky, leaf[i % 3], 0.86);
      c.fillRect(x, hor - tall, wide, tall);
      c.fillStyle = mix(sky, 0x3c4668, 0.8);
      for (let y = hor - tall + 5; y < hor - 6; y += 8) {
        c.fillRect(x + 4, y, wide - 8, 3);
      }
    }
  }
  for (let x = -10; x < W + 20; x += (walled ? 46 : 15) + rnd() * (walled ? 40 : 13)) {
    const gap = Math.abs(x - W / 2) < 34;
    if (walled) {
      /* a palm: a trunk that leans, and a head of fronds */
      const tall = gap ? 14 : 30 + rnd() * 26;
      const lean = (rnd() - 0.5) * 9;
      const crown = (wide, colour) => {
        c.strokeStyle = colour;
        c.lineWidth = wide;
        c.beginPath();
        for (let k = 0; k < 7; k += 1) {
          const q = (k / 6 - 0.5) * 2;
          c.moveTo(x + lean, hor - tall);
          c.quadraticCurveTo(x + lean + q * tall * 0.2, hor - tall * (1.34 - 0.2 * Math.abs(q)), x + lean + q * tall * 0.4, hor - tall * (1.12 - 0.36 * Math.abs(q)));
        }
        c.stroke();
      };
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, hor);
      c.lineTo(x + lean, hor - tall);
      c.stroke();
      crown(6, ink);
      crown(3, mix(sky, 0x3f7a45, 0.86));
      continue;
    }
    const r = gap ? 5 : 9 + rnd() * 13;
    const y = hor - r * 0.75;
    c.fillStyle = ink;
    c.beginPath();
    c.arc(x, y, r + 1.8, 0, 7);
    c.fill();
    c.fillStyle = mix(sky, leaf[Math.floor(rnd() * 3)], 0.86);
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  /* the ground, and the road down the middle of it to where it goes */
  c.fillStyle = mix(uCarLow.value, town ? 0x8e929b : turf, 0.75);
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
  if (walled) {
    for (const s of [-1, 1]) {
      const near = W / 2 + s * 292;
      c.fillStyle = mix(uCarLow.value, 0xe9dfcf, 0.85);
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(W / 2 + s * 8, hor);
      c.lineTo(near, hor - 2);
      c.lineTo(near, H);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillRect(Math.min(near, near + s * 200), hor - 2, 200, H);
    }
  }
  c.fillStyle = ink;
  c.fillRect(0, hor - 1, W, 2);
  night(0x2c3c7c, 0, hor);
  night(0x6572b4, hor, H);
  for (let n = 1; n < many; n += 1) {
    c.save();
    c.beginPath();
    c.rect(0, H * n, W, H);
    c.clip();
    c.drawImage(cv, 0, 0, W, H, 0, H * n, W, H);
    /* a heap from the road up, its ink first and its light last */
    const heap = [];
    if (n === 1) {
      /* the first of it hangs over the two lines the tyres have left, and goes
       * away down the road with them: across it was a row of cotton balls */
      for (let i = 0; i < 26; i += 1) {
        const near = 0.16 + 0.84 * ((i >> 1) / 12) ** 1.6;
        const side = i % 2 ? 1 : -1;
        const r = 30 * near * (0.75 + 0.5 * rnd());
        heap.push([W / 2 + side * (118 * near + 8 * rnd()), H * n + hor + (H * 0.95 - hor) * near - r * (0.7 + 0.8 * rnd()), r]);
      }
    } else {
      const many = 26;
      for (let i = 0; i < many; i += 1) {
        const u = (i + 0.5) / many;
        const x = W / 2 + (u - 0.5) * 640 + (rnd() - 0.5) * 30;
        const top = Math.sin(Math.PI * u) ** 0.5;
        const r = 34 * (0.7 + 0.6 * rnd());
        heap.push([x, H * n + H * 0.86 - 92 * top * (0.35 + 0.65 * rnd()), r]);
      }
      /* and it stands on the road, with no road to be seen under it */
      for (let i = 0; i < 14; i += 1) {
        heap.push([W / 2 + (i - 6.5) * 46, H * n + H * (0.7 + 0.04 * rnd()), 27 + 8 * rnd()]);
      }
    }
    const lay = (fill, grow, dx, dy) => {
      c.fillStyle = fill;
      for (const [x, y, r] of heap) {
        c.beginPath();
        c.arc(x + dx * r, y + dy * r, Math.max(1, r * (1 + grow)), 0, 7);
        c.fill();
      }
      if (n > 1) {
        c.fillRect(W / 2 - 300, H * n + H * 0.72, 600, H * 0.28);
      }
    };
    lay(ink, 0.1, 0, 0);
    const pale = new THREE.Color(0xf4efe6).lerp(new THREE.Color(0x8d9cdc), dark);
    const deep = new THREE.Color(0xaea4cc).lerp(new THREE.Color(0x5868b4), dark);
    if (dye) {
      const own = new THREE.Color().setRGB(dye.r, dye.g, dye.b);
      pale.multiply(own);
      deep.multiply(own);
    }
    const [shade, light] = [mix(sky, deep, 0.8), mix(sky, pale, 0.9)];
    lay(shade, 0, 0, 0);
    if (n === 1) {
      lay(light, -0.2, -0.12, -0.16);
    } else {
      /* one in front of another from the top down, or all of it is one white */
      for (const [x, y, r] of heap.sort((p, q) => p[1] - q[1])) {
        for (const [fill, k, d] of [[shade, 1, 0], [light, 0.84, 0.13]]) {
          c.fillStyle = fill;
          c.beginPath();
          c.arc(x - d * r * 0.8, y - d * r, r * k, 0, 7);
          c.fill();
        }
      }
    }
    c.restore();
  }
  return cv;
}

export class Cabin {
  /* `land`, of the place it is driven at: `leaf`, three colours of what grows
   * or stands round it, `turf` and `kind`, a 'town' or a 'bowl' with walls */
  constructor(car, land = null, dye = null) {
    this.car = car;
    const { leaf, turf, kind } = land || {};
    this.dye = dye;
    this.land = { leaf: leaf || [0x2f5a35, 0x3c6d34, 0x274b3a], turf: turf || 0x5f7a35, kind };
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
    /* The sheet, on the car's own material: the same program with another
     * picture, so there is nothing new to make ready, and an hour that changes
     * the car changes this. */
    const { userData, name: made } = car.material;
    const coarse = userData.cheap === true;
    this.art = paintCabin(car.livery, coarse ? 1024 : 2048);
    this.skin = carMaterial(this.art, { cheap: coarse, name: made }, userData.car);
    this.coarse = coarse;
    const mesh = (S, name) => {
      const m = new THREE.Mesh(S.geometry(), this.skin);
      m.name = `cabin:${name}`;
      m.castShadow = false;
      m.receiveShadow = false;
      m.frustumCulled = false;
      this.mine.push(m.geometry);
      return m;
    };

    /* ---- the dash ---- */
    const S = new Sheet(ART, PLAIN, coarse);
    const foot = f.belt(K.foot) + f.crown(K.foot) * 0.5;
    const top = f.roof(K.top);
    const dx = hx + 0.74;
    const dy = min(ey - 0.205, foot + 0.04);
    const shelf = [];
    const face = [];
    /* from the glass back to a lip, with a hood in it over the dials, under the
     * lip and down its face; closer together where the hood comes up */
    const across = [-0.8, -0.74, -0.66, -0.54, -0.4, -0.26, -0.12, 0, 0.05];
    for (let i = 0; i <= 26; i += 1) {
      across.push(0.075 + (i / 26) * 0.55);
    }
    across.push(0.68, 0.74, 0.8);
    for (const z of across) {
      const hood = 1 - smooth((abs(z - SIDE) - 0.185) / 0.085);
      const y = dy - smooth((abs(z) - 0.5) / 0.3) * 0.02 * (1 - hood);
      const back = hood * 0.045;
      const up = hood * HOOD;
      const x0 = K.foot - 0.02;
      shelf.push([
        [x0, foot + 0.015, z, z, 0.235], [(x0 + dx) / 2 + 0.04, max(foot, y) + 0.015 + hood * 0.05, z, z, 0.12],
        [dx + 0.03 - back, y + 0.008 + up * 0.96, z, z, 0.045], [dx + 0.004 - back, y + 0.002 + up, z, z, 0.014], [dx - 0.012 - back, y - 0.012 + up, z, z, 0],
      ]);
      face.push([
        [dx - 0.012 - back, y - 0.012 + up, z, z, 0], [dx - 0.008 - back, y - 0.028 + up * 0.98, z, z, -0.018], [dx + 0.012 + hood * 0.02, y - 0.046 + up * 0.8, z, z, -0.045],
        [dx + 0.012 + hood * 0.02, y - 0.13, z, z, -0.13], [dx + 0.002, y - 0.24, z, z, -0.24], [dx - 0.02, y - 0.36, z, z, -0.36],
      ]);
    }
    S.sheet('shelf', shelf, false);
    S.sheet('face', face, false);
    const onFace = (y, z) => [z, y - dy];
    S.plate('face', square(dy - 0.202, -0.739, dy - 0.06, -0.196, 0.018), dx - 0.004, dx + 0.02, 0.005, onFace);
    S.plate('face', round(dy - 0.115, 0.7, 0.045, 18), dx - 0.006, dx + 0.02, 0.006, onFace);

    /* THREE SMALL DIALS in cups on the dash, turned a little to the driver */
    for (let i = 0; i < 3; i += 1) {
      const z = -0.135 + i * 0.079;
      const y = dy + 0.042;
      const x = dx + 0.02;
      S.sweep('low', [[x + 0.055, y - 0.012, z, 0.012, 0.012], [x + 0.045, y - 0.004, z, 0.026, 0.026], [x + 0.01, y, z, 0.0365, 0.0365], [x - 0.012, y, z, 0.038, 0.038], [x - 0.014, y, z, 0.034, 0.034]], [0, 1, 0], { seg: 16 });
      S.plate('pods', round(y, z, 0.0325, 18), x - 0.0085, x + 0.004, 0.001, (b, c) => [(i - 1) * 0.08 + c - z, b - y]);
      S.sweep('low', [[x + 0.02, y - 0.03, z, 0.009, 0.012], [x + 0.026, dy - 0.01, z, 0.009, 0.014]], [1, 0, 0], { seg: 8 });
    }

    /* WHAT THE DIALS ARE SET IN: a frame with its corners round, leant as they
     * are, and dark behind them */
    const lean = 0.14;
    const tip = (y, x) => [dx - 0.057 + x + sin(lean) * y, dy - 0.052 + cos(lean) * y];
    const rim = (k, x) => square(-0.1 - k, -0.2 - k, 0.1 + k, 0.2 + k, 0.03 + max(0, k)).map(([y, z]) => [...tip(y, x), SIDE + z]);
    const rings = [rim(-0.012, 0.003), rim(-0.004, -0.005), rim(0.007, -0.005), rim(0.013, 0.003), rim(0.013, 0.06)];
    rings.slice(1).forEach((R, k) => {
      for (let i = 0; i < R.length; i += 1) {
        const n = (i + 1) % R.length;
        S.quad(['ink', 'mid', 'edge', 'low'][k], rings[k][i], R[i], R[n], rings[k][n]);
      }
    });
    /* the column */
    S.sweep('low', [[dx + 0.02, ey - DROP - 0.1, SIDE, 0.045, 0.045], [hx + REACH + 0.06, ey - DROP - 0.015, SIDE, 0.04, 0.04]], [0, 1, 0], { seg: 12 });

    /* THE BOX OF SWITCHES between the seats, leaning to the driver */
    const bz = -0.045;
    const by = dy - 0.075;
    const slope = (y) => dx - 0.075 - y * 0.3;
    const onBox = (y, z) => [z - bz, y - by];
    const slab = (P, out, deep, bevel, side) => {
      const from = S.p.length;
      S.plate('box', P, -out, deep, bevel, onBox, side);
      for (let i = from; i < S.p.length; i += 3) {
        S.p[i] += slope(S.p[i + 1] - by);
      }
    };
    slab(square(by - 0.281, bz - 0.142, by + 0.002, bz + 0.142, 0.016), 0, 0.12, 0.007, 'mid');
    for (const z of SWITCHES) {
      slab(square(by - 0.0665, bz + z - 0.0145, by - 0.0255, bz + z + 0.0145, 0.005, 2), 0.013, 0.002, 0.004);
    }
    slab(round(by - 0.155, bz - 0.07, 0.0245, 16), 0.012, 0.002, 0.005);
    slab(round(by - 0.152, bz + 0.055, 0.0245, 16), 0.018, 0.002, 0.004);

    /* ---- the pillars, the roof and the cage ---- */
    const [mx, my, mz] = B.mirror;
    for (const s of [1, -1]) {
      const flip = s < 0;
      /* the pillar and the cage's leg lie one behind the other from the
       * driver's eye, so the two of them hide what one would */
      const P0 = [K.foot + 0.03, foot - 0.02, s * (K.z0 + 0.004)];
      const P1 = [K.top, top - 0.014, s * (K.z1 + 0.004)];
      const mid = (t) => P0.map((q, i) => q + (P1[i] - q) * t);
      const eyeward = [-1, 0.35, -s * 0.75];
      S.sweep('pillar', [0, 0.25, 0.5, 0.75, 1, 1.12].map((t) => [...mid(t), 0.013, 0.021 + 0.006 * abs(2 * t - 1)]), eyeward, {
        seg: 10, u0: 0.4, u1: 11.4, turn: 0.5, flip, square: 2.6,
      });
      const c0 = [K.foot - 0.03, foot - 0.04, s * (K.z0 - 0.026)];
      const c1 = [K.top - 0.05, top - 0.036, s * (K.z1 - 0.028)];
      const c = (t) => c0.map((q, i) => q + (c1[i] - q) * t);
      const tube = through([[c0[0] - 0.02, foot - 0.4, c0[2]], c(0), c(0.45), c(0.9), [c1[0] - 0.055, c1[1] + 0.01, c1[2]], [hx - 0.1, roof - 0.043, s * (K.z1 - 0.022)], [hx - 0.55, roof - 0.055, s * (K.z1 - 0.022)]].map((q) => [...q, 0.0125, 0.0125]), 3);
      S.sweep('tube', tube, eyeward, {
        seg: 10, u1: 12.4, turn: 0.5, flip,
      });
      /* THE DOOR: a card with a swell in it under a padded rail */
      const x1 = hx - 0.75;
      const x2 = K.foot - 0.04;
      const w0 = f.cabin(hx + 0.2);
      const card = [];
      for (let i = 0; i <= 10; i += 1) {
        const t = i / 10;
        const x = x1 + (x2 - x1) * t;
        const belt = f.belt(x) + 0.012;
        const w = min(w0, K.z0 + 0.03 + (1 - t) * 0.2) - 0.03;
        card.push([[belt, w], [belt - 0.03, w - 0.022], [belt - 0.09, w - 0.03], [belt - 0.2, w - 0.02], [belt - 0.3, w - 0.045], [belt - 0.42, w - 0.05]].map(([y, z]) => [x, y, s * z, t * 1.32, 0.4 - (belt - y) * 0.95]));
      }
      S.sheet('door', card, s > 0);
      S.sweep('mid', card.map((r) => [r[0][0], r[0][1] + 0.006, r[0][2] + s * 0.012, 0.014, 0.034]), [0, 1, 0], { seg: 8 });
      const w = abs(card[4][3][2]) - 0.05;
      S.sweep('tube', through([[dx + 0.12, dy - 0.32, s * w, 0.0165, 0.0165], [dx - 0.18, dy - 0.24, s * w, 0.0165, 0.0165], [hx - 0.5, dy - 0.03, s * w, 0.0165, 0.0165]], 3), [0, 1, 0], {
        seg: 10, u1: 17.2, turn: 0.4, flip,
      });
      /* what the mirror stands on, in the corner of the glass: its arm was in
       * the air from in here */
      const cx = K.foot - 0.05;
      const cy = f.belt(cx) + 0.004;
      const out = s * (K.z0 + 0.016);
      const tri = [[cx + 0.075, cy, out], [cx - 0.12, cy + 0.002, out + s * 0.012], [cx - 0.105, cy + 0.045, out + s * 0.008], [cx - 0.02, cy + 0.105, out - s * 0.014]];
      S.quad('mid', tri[0], tri[1], tri[2], tri[3]);
      S.quad('mid', tri[3], tri[2], tri[1], tri[0]);
      S.sweep('low', through([[cx - 0.06, cy + 0.025, out - s * 0.006, 0.011, 0.026], [(cx - 0.06 + mx) / 2, my - 0.006, s * (K.z0 + mz) / 2, 0.012, 0.024], [mx + 0.004, my - 0.007, s * (mz + 0.03), 0.0145, 0.03]], 3), [0, 1, 0], { seg: 8 });
      /* the hoop behind, and the frame of the window */
      const belt = f.belt(hx + 0.2) + 0.01;
      S.tube('accent', [hx - 0.55, belt - 0.45, s * (w0 - 0.09)], [hx - 0.55, roof - 0.065, s * (K.z1 - 0.03)], 0.021, 10, 0.021, false);
      S.tube('low', [hx - 0.62, belt, s * (w0 - 0.02)], [hx - 0.62, roof - 0.03, s * K.z1], 0.045, 8, 0.04, false);
      S.sweep('low', [[K.top + 0.01, top - 0.018, s * K.z1, 0.02, 0.026], [(K.top + hx) / 2, f.roof((K.top + hx) / 2) - 0.026, s * K.z1, 0.02, 0.028], [hx - 0.62, roof - 0.03, s * K.z1, 0.02, 0.028]], [0, 1, 0], { seg: 8 });
      /* the two sun flaps, folded up */
      S.sweep('mid', [-0.18, -0.165, 0.165, 0.18].map((z, i) => [K.top - 0.15, f.roof(K.top - 0.15) - 0.05, s * 0.29 + z, i % 3 ? 0.008 : 0.004, i % 3 ? 0.062 : 0.05]), [0, 1, 0], { seg: 12, square: 5 });
    }
    S.sweep('tube', [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t) => [K.top - 0.075, f.roof(K.top - 0.075) - 0.026, t * (K.z1 - 0.03), 0.0145, 0.0145]), [-1, -0.2, 0], { seg: 10, u1: 17.2, turn: 0.5 });
    S.tube('accent', [hx - 0.55, roof - 0.065, -K.z1 + 0.03], [hx - 0.55, roof - 0.065, K.z1 - 0.03], 0.021, 10, 0.021, false);
    /* THE STRIP across the head of the glass, with what the game is on it */
    const down = (k, z) => [K.top + (K.foot - K.top) * k + 0.004, top + (foot - top) * k - 0.008, z];
    const strip = [[0.02, 0.0882], [0.098, 0]].map(([k, v]) => [-1, -0.5, 0, 0.5, 1].map((t) => [...down(k, t * (K.z1 + (K.z0 - K.z1) * k)), t * 0.6, v]));
    S.sheet('strip', strip, false);
    S.sheet('strip', strip, true);
    /* the roof, with ribs pressed in it */
    const up = (x, z) => [x, f.roof(x) - 0.012 - 0.01 * (z / K.z1) ** 2, z];
    const ribs = [-1.02, -0.6, -0.2, 0.2, 0.6, 1.02].map((t) => t * K.z1);
    const lid = [K.top + 0.03, K.top - 0.03, hx - 0.05, hx - 0.7].map((x) => ribs.map((z) => up(x, z)));
    S.sheet('mid', lid, false);
    S.sheet('mid', lid, true);
    for (const z of [-0.8, -0.28, 0.28, 0.8].map((t) => t * K.z1)) {
      S.sweep('base', [K.top - 0.09, (K.top + hx) / 2, hx - 0.05, hx - 0.5].map((x) => [x, up(x, z)[1] - 0.002, z, 0.007, 0.022]), [0, -1, 0], { seg: 8, square: 3 });
    }
    /* a mirror on the screen: its glass is below */
    S.plate('low', square(top - 0.112, -0.112, top - 0.043, 0.112, 0.026), K.top + 0.001, K.top + 0.03, 0.006, (y, z) => [z, y]);
    S.sweep('low', [[K.top + 0.022, top - 0.05, 0, 0.007, 0.007], [K.top + 0.03, top + 0.005, 0, 0.007, 0.012]], [1, 0, 0], { seg: 8 });

    /* ---- the other seat, a bucket with its belts ---- */
    const o = -SIDE - 0.02;
    const back = [0, 0.3, 0.52, 0.708].map((v, i) => [-1, -0.62, 0, 0.62, 1].map((t) => [hx - 0.24 - v * 0.2 + (abs(t) === 1 ? [0.1, 0.09, 0.05, 0.03][i] : 0), dy - 0.56 + v, o + t * [0.24, 0.25, 0.21, 0.14][i], t * 0.25, v]));
    S.sheet('seat', back, false);
    S.sheet('bodylo', back, true);
    S.sweep('mid', [[hx - 0.24, dy - 0.55, o, 0.05, 0.2], [hx, dy - 0.54, o, 0.055, 0.21], [hx + 0.26, dy - 0.5, o, 0.05, 0.2], [hx + 0.3, dy - 0.5, o, 0.02, 0.18]], [0, 1, 0], { seg: 12, square: 3.5 });
    for (const s of [1, -1]) {
      S.sweep('body', through([[hx - 0.22, dy - 0.44, o + s * 0.235, 0.1, 0.022], [hx + 0.05, dy - 0.49, o + s * 0.235, 0.075, 0.022], [hx + 0.3, dy - 0.51, o + s * 0.225, 0.05, 0.02]], 3), [0, 1, 0], { seg: 10, square: 2.6 });
    }
    /* the tunnel and the floor */
    S.sweep('low', [[hx - 0.6, dy - 0.6, -0.01, 0.17, 0.11], [dx, dy - 0.58, -0.01, 0.17, 0.11]], [0, 1, 0], { seg: 12, square: 4 });
    S.quad('ink', [hx - 0.9, dy - 0.74, 0.8], [dx + 0.2, dy - 0.74, 0.8], [dx + 0.2, dy - 0.74, -0.8], [hx - 0.9, dy - 0.74, -0.8]);
    S.quad('ink', [hx - 0.9, dy - 0.74, 0.8], [hx - 0.9, dy + 0.1, 0.8], [hx - 0.9, dy + 0.1, -0.8], [hx - 0.9, dy - 0.74, -0.8]);
    S.quad('ink', [hx - 0.9, dy - 0.74, -0.8], [hx - 0.9, dy + 0.1, -0.8], [hx - 0.9, dy + 0.1, 0.8], [hx - 0.9, dy - 0.74, 0.8]);
    this.inside = mesh(S, 'inside');
    this.group.add(this.inside);

    this.charm(mesh, K.top - 0.004, top - 0.11, 0.045);
    this.glass(car, [
      [K.top - 0.002, top - 0.099, 0, 0.094, 0.043],
      [mx - 0.053, my + 0.05, mz + 0.1, 0.08, 0.05], [mx - 0.053, my + 0.05, -mz - 0.1, 0.08, 0.05],
    ]);
    this.dials(car, dx - 0.057, dy - 0.052);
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
    /* FIRST OF ALL THAT IS DRAWN. It fills the lower half of the picture, and
     * drawn after the trees, the crowd and the cars it had each of them painted
     * and then painted over, a tenth of all the painting there is. Nothing here
     * is seen through, so the picture is the same to the dot. */
    this.group.traverse((o) => {
      if (o.isMesh) {
        o.renderOrder = -12;
      }
    });
    car.lean.add(this.group);
    this.angle = 0;
    this.gear = 1;
    this.shiftT = 0;
    this.pull = 0;
    this.fresh = true;
  }

  dials(car, x, y) {
    const k = this.coarse ? 1 : 2;
    const [cv, g] = offCard(512 * k, 256 * k);
    g.scale(k, k);
    g.fillStyle = '#17131f';
    g.fillRect(0, 0, 512, 256);
    const accent = under(car.livery.accent);
    const top = Math.ceil(this.spec.redline / 1000) + 1;
    this.most = { revs: top * 1000, speed: 240, boost: 1 };
    dial(g, FACES.speed, 12, 2, 1, 'km/h', accent);
    /* an engine with nothing blown into it has its oil there to be watched */
    dial(g, FACES.boost, 10, 5, 0.86, this.spec.boost ? 'boost' : 'oil', accent);
    dial(g, FACES.revs, top * 2, 2, this.spec.redline / 1000 / top, 'x1000', accent);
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
    this.mine.push(plane);
    this.panel.add(new THREE.Mesh(plane, this.face));
    this.red = new THREE.MeshBasicMaterial({ color: 0xe0383b, toneMapped: false });
    /* the three of them in one: each had a draw of its own, for four corners
     * and a boss */
    this.needles = {};
    const all = [];
    const over = [];
    for (const [k, [px, py, r]] of Object.entries(FACES)) {
      const l = (r / 512) * w * 0.86;
      const t = l * 0.055;
      const P = [-t, -l * 0.24, 0, t, -l * 0.24, 0, t * 0.35, l, 0, -t * 0.35, l, 0];
      const ix = [0, 1, 2, 0, 2, 3];
      /* and the boss it turns on */
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * PI * 2;
        P.push(cos(a) * l * 0.115, sin(a) * l * 0.115, 0.0005);
        if (i > 1) {
          ix.push(4, 3 + i, 4 + i);
        }
      }
      const from = all.length / 3;
      this.needles[k] = {
        from, P, x: (px / 512 - 0.5) * w, y: (0.5 - py / 256) * h, at: 0,
      };
      over.push(...ix.map((i) => i + from));
      all.push(...P);
    }
    const n = new THREE.BufferGeometry();
    n.setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
    n.attributes.position.setUsage(THREE.DynamicDrawUsage);
    n.setIndex(over);
    this.mine.push(n);
    this.pointers = new THREE.Mesh(n, this.red);
    this.panel.add(this.pointers);
    for (const k of Object.keys(this.needles)) {
      this.point(k, SWEEP[0]);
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

  /* One needle turned to `a`, clockwise from straight up. */
  point(k, a) {
    const N = this.needles[k];
    if (Math.abs(a - N.at) < 1e-4) {
      return;
    }
    N.at = a;
    const at = this.pointers.geometry.attributes.position;
    const c = cos(a);
    const s = sin(a);
    for (let i = 0; i < N.P.length; i += 3) {
      at.setXYZ(N.from + i / 3, N.x + N.P[i] * c + N.P[i + 1] * s, N.y - N.P[i] * s + N.P[i + 1] * c, 0.004 + N.P[i + 2]);
    }
    at.needsUpdate = true;
  }

  /*
   * WHAT HANGS FROM THE MIRROR: a little quad on a cord, of the car's own
   * colours. It hangs as a weight on a string does, from what the car is
   * doing, so a slide swings it out and a flick sends it round. It is made
   * thin and small: there is a road behind it.
   */
  charm(mesh, x, y, z) {
    const C = new Sheet(ART, PLAIN, this.coarse);
    const on = (a, b) => [b, a];
    const mid = -0.049;
    const arm = 0.0092;
    C.sweep('cream', [[0, 0, 0, 0.0007, 0.0007], [0, mid + 0.007, 0, 0.0007, 0.0007]], [-1, 0, 0], { seg: 6 });
    C.sweep('red', [[0, mid + 0.0115, 0, 0.0017, 0.0017], [0, mid + 0.0085, 0, 0.0021, 0.0021], [0, mid + 0.006, 0, 0.0014, 0.0014]], [-1, 0, 0], { seg: 8 });
    for (const s of [1, -1]) {
      C.sweep('low', [[0, mid + arm, s * arm, 0.0012, 0.0019], [0, mid - arm, -s * arm, 0.0012, 0.0019]], [-1, 0, 0], { seg: 6 });
      for (const t of [1, -1]) {
        const ring = [];
        for (let i = 0; i <= 14; i += 1) {
          const a = (i / 14) * PI * 2;
          ring.push([0, mid + t * arm + cos(a) * 0.0072, s * arm + sin(a) * 0.0072, 0.0021, 0.0013]);
        }
        C.sweep(t > 0 ? 'accent' : 'cream', ring, [-1, 0, 0], { seg: 6 });
        C.plate('steel', round(mid + t * arm, s * arm, 0.0019, 8), -0.0024, 0.001, 0.0006, on);
      }
    }
    C.plate('accent', square(mid - 0.0075, -0.0046, mid + 0.0075, 0.0046, 0.0022), -0.0044, 0.0024, 0.001, on);
    C.plate('ink', round(mid + 0.0026, 0, 0.0025, 10), -0.0056, -0.004, 0.0005, on);
    /* and its tail */
    C.sweep('yellow', [[0, mid - 0.0075, 0, 0.0009, 0.0017], [0, mid - 0.016, 0, 0.001, 0.0024], [0, mid - 0.0235, 0, 0.0006, 0.0034]], [-1, 0, 0], { seg: 6, square: 4 });
    this.lucky = mesh(C, 'charm');
    this.lucky.position.set(x, y, z);
    this.lucky.rotation.order = 'YXZ';
    this.group.add(this.lucky);
    this.sway = {
      side: 0, on: 0, vs: 0, vo: 0, turn: 0, vt: 0, vx: 0, vz: 0, as: 0, ao: 0,
    };
  }

  /* By the clock and the car's own way over the ground, driven or watched. */
  dangle(p, dt) {
    const S = this.sway;
    if (!(dt > 0)) {
      return;
    }
    const t = Math.min(dt, 0.05);
    const ax = (p[AT.vx] - S.vx) / t;
    const az = (p[AT.vz] - S.vz) / t;
    S.vx = p[AT.vx];
    S.vz = p[AT.vz];
    /* a car put down somewhere else has not been thrown there */
    if (ax * ax + az * az < 3600) {
      const k = near(12, t);
      S.as += (clamp(az * p[AT.hx] - ax * p[AT.hz], -12, 12) - S.as) * k;
      S.ao += (clamp(ax * p[AT.hx] + az * p[AT.hz], -12, 12) - S.ao) * k;
    }
    const h = t / 3;
    for (let i = 0; i < 3; i += 1) {
      S.vs += (-(9.8 * sin(S.side) + S.as * cos(S.side)) / 0.13 - 1.9 * S.vs) * h;
      S.vo += (-(9.8 * sin(S.on) + S.ao * cos(S.on)) / 0.13 - 1.9 * S.vo) * h;
      S.vt += (-26 * S.turn - 1.1 * S.vt + 5 * S.vs) * h;
      S.side += S.vs * h;
      S.on += S.vo * h;
      S.turn += S.vt * h;
    }
    /* there is the glass in front of it */
    if (S.on > 0.42) {
      S.on = 0.42;
      S.vo *= -0.4;
    }
    S.turn = clamp(S.turn, -1.3, 1.3);
    this.lucky.rotation.set(-S.side, S.turn, S.on);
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
          /* (one on a door looks past the car's own side, so the road runs away
           * at the edge of it that is nearer the driver) */
          uv.push(0.5 - q * (n ? 0.15 : 0.2) - (n ? Math.sign(z) * 0.07 : 0), n ? v : 0.22 + 0.6 * v);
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
    this.behind = new THREE.CanvasTexture(roadBehind(car.material.userData.car, this.land, this.dye));
    this.behind.repeat.y = 0.98 / BEHIND;
    this.haze = 0;
    this.hazeT = 0;
    this.inMirror(0);
    this.behind.colorSpace = THREE.SRGBColorSpace;
    this.behind.generateMipmaps = false;
    this.behind.minFilter = THREE.LinearFilter;
    this.silver = new THREE.MeshBasicMaterial({ map: this.behind, side: THREE.DoubleSide });
    this.seen = seen();
    this.seen.uSheet.value = this.behind;
    inGlass(this.silver, this.seen);
    const m = new THREE.Mesh(g, this.silver);
    m.name = 'cabin:mirrors';
    m.frustumCulled = false;
    this.group.add(m);
  }

  /* The wheel, about its own middle: round, dished, three arms of plate with
   * holes through them. */
  rim(mesh, hx, ey) {
    const W = new Sheet(ART, PLAIN, this.coarse);
    const n = this.coarse ? 28 : 44;
    const ring = [];
    for (let i = 0; i <= n; i += 1) {
      const a = (i / n) * PI * 2;
      ring.push([0, cos(a) * RIM, sin(a) * RIM, 0.0155, 0.0155]);
    }
    W.sweep('grip', ring, [-1, 0, 0], { seg: 12, u1: 11.85 });
    const D = 0.062;
    const at = (y, z) => [z, y];
    for (const a of [PI / 2, -PI / 2, PI]) {
      const c = cos(a);
      const s = sin(a);
      const p = (r, w, x) => [x, c * r - s * w, s * r + c * w];
      /* wide at the middle, narrow, and wide again where it meets the rim */
      const rows = [[0.03, 0.027], [0.05, 0.022], [0.09, 0.0165], [0.13, 0.0165], [0.148, 0.02], [RIM - 0.006, 0.027]].map(([r, w]) => {
        const x = (D - 0.004) * (1 - smooth((r - 0.03) / (RIM - 0.045))) + 0.001;
        const l = p(r, -w, x);
        const q = p(r, w, x);
        return [l, q, p(r, -w, x + 0.005), p(r, w, x + 0.005)];
      });
      for (let i = 0; i + 1 < rows.length; i += 1) {
        const [A, B] = [rows[i], rows[i + 1]];
        W.quad('wheel', ...[A[0], A[1], B[1], B[0]].map((q) => [...q, ...at(q[1], q[2])]));
        W.quad('steello', A[2], B[2], B[3], A[3]);
        W.quad('ink', A[0], B[0], B[2], A[2]);
        W.quad('ink', A[1], A[3], B[3], B[1]);
      }
    }
    W.plate('wheel', round(0, 0, 0.054, 24), D - 0.012, D + 0.05, 0.004, at, 'low');
    W.plate('wheel', round(0, 0, 0.0318, 20), D - 0.026, D - 0.01, 0.005, at, 'low');
    this.wheel = mesh(W, 'wheel');
    this.tilt = new THREE.Group();
    this.tilt.position.set(hx + REACH, ey - DROP, SIDE);
    this.tilt.rotation.z = TILT;
    this.tilt.add(this.wheel);
    this.group.add(this.tilt);
  }

  /* The hand brake, tall and beside the wheel, and the gear lever by it. */
  levers(mesh, hx, dy) {
    const H = new Sheet(ART, PLAIN, this.coarse);
    H.sweep('low', [[0, -0.03, 0, 0.034, 0.026], [0, 0.02, 0, 0.03, 0.022], [0, 0.034, 0, 0.014, 0.014]], [-1, 0, 0], { seg: 10, square: 4 });
    H.sweep('lever', [[0, 0.02, 0, 0.01, 0.012], [-0.009, 0.185, 0, 0.01, 0.012], [-0.0095, 0.19, 0, 0.0165, 0.0175], [-0.013, 0.26, 0, 0.0175, 0.0185], [-0.017, 0.345, 0, 0.0185, 0.0195], [-0.0175, 0.355, 0, 0.015, 0.016], [-0.0177, 0.359, 0, 0.0002, 0.0002]], [-1, 0, 0], {
      seg: 12, u1: 4.978, turn: 0.5,
    });
    this.brake = mesh(H, 'handbrake');
    this.brake.position.set(hx + 0.52, dy - 0.365, 0.055);
    const G = new Sheet(ART, PLAIN, this.coarse);
    G.sweep('low', [[0, -0.02, 0, 0.052, 0.052], [0, 0.012, 0, 0.044, 0.044], [0, 0.02, 0, 0.034, 0.034], [0, 0.045, 0, 0.026, 0.026], [0, 0.052, 0, 0.018, 0.018], [0, 0.075, 0, 0.012, 0.012]], [-1, 0, 0], { seg: 12 });
    G.sweep('steel', [[0, 0.06, 0, 0.0085, 0.0085], [0, 0.235, 0, 0.0085, 0.0085]], [-1, 0, 0], { seg: 8 });
    G.sweep('ink', [[0, 0.226, 0, 0.0125, 0.0125], [0, 0.236, 0, 0.0145, 0.0145]], [-1, 0, 0], { seg: 10 });
    G.sweep('cream', [[0, 0.236, 0, 0.014, 0.014], [0, 0.246, 0, 0.0215, 0.0215], [0, 0.262, 0, 0.0265, 0.0265], [0, 0.276, 0, 0.0245, 0.0245], [0, 0.286, 0, 0.0165, 0.0165], [0, 0.289, 0, 0.0002, 0.0002]], [-1, 0, 0], { seg: 14 });
    this.stick = mesh(G, 'gears');
    this.stick.position.set(hx + 0.5, dy - 0.365, -0.05);
    this.group.add(this.brake, this.stick);
  }

  /* Two gloves and two sleeves: a sleeve is as long as one metre, and is drawn
   * to length. */
  hands(mesh) {
    this.hold = [];
    const arm = sleeveOf(this.coarse);
    for (const s of [-1, 1]) {
      const glove = mesh(gloveOf(s, this.coarse), s < 0 ? 'left' : 'right');
      const sleeve = mesh(arm, s < 0 ? 'sleeve left' : 'sleeve right');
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
    const r = RIM + h.off * 0.012;
    out.set(-h.off * 0.024, Math.cos(a) * r, Math.sin(a) * r);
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

  /* Whoever is behind, in the mirrors: `mirror` has the sheet of them
   * (./mirror.js), null for nobody. */
  chased(mirror, me, them) {
    const tex = mirror ? mirror.texture : this.behind;
    if (this.seen.uSheet.value !== tex) {
      this.seen.uSheet.value = tex;
      /* (where ../../render/warm.js looks for what there is to send) */
      this.silver.sheet = tex;
    }
    putInGlass(this.seen, mirror, me, them, this.behind.offset.x, this.haze);
  }

  /* which of the four pictures of the road behind is in the mirrors */
  inMirror(n) {
    this.behind.offset.y = (BEHIND - 1 - n + 0.01) / BEHIND;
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
    /* and what the back tyres have thrown up is over it, gone a while after
     * they have stopped */
    const much = Math.max(p[22], p[23]) * Math.min(1, Math.abs(p[20]) * 4);
    this.haze += (much - this.haze) * Math.min(1, dt * (much > this.haze ? 3.2 : 0.7));
    this.hazeT += dt;
    this.inMirror(this.haze > 0.34 ? 2 + (Math.floor(this.hazeT * 5) % 2) : Number(this.haze > 0.1));

    const turn = (k, u) => {
      this.point(k, SWEEP[0] + (SWEEP[1] - SWEEP[0]) * clamp(u, 0, 1));
    };
    turn('revs', (p[18] * spec.redline) / this.most.revs);
    turn('speed', (p[21] * 3.6) / this.most.speed);
    turn('boost', spec.boost ? (K ? K.boost : p[17] * 0.8) : 0.3 + 0.42 * Math.min(1, p[18] * 1.6));
    this.lamp.visible = p[18] > 0.94;
    this.dangle(p, dt);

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
      V.add(Y.set(WRIST[0], WRIST[1], h.s * WRIST[2]).applyQuaternion(h.q));
      X.set(this.eye.x + ELBOW[0], this.eye.y + ELBOW[1], SIDE + h.s * ELBOW[2]).sub(V);
      const l = X.length();
      X.divideScalar(l);
      Z.set(0, 0, 1).cross(X).normalize();
      Y.crossVectors(X, Z);
      M.makeBasis(X, Z, Y);
      h.sleeve.quaternion.setFromRotationMatrix(M);
      h.sleeve.position.copy(V);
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
    this.skin.dispose();
    this.art.dispose();
    this.behind.dispose();
    this.tex.dispose();
  }
}
