/*
 * mirror.js: who is on your door. When you lead a battle the other car is
 * behind you, and so is every reason to be nervous: the camera sits between
 * the two of you and never sees it, and all there was of it was a number of
 * metres. Now the box that names it has a mirror in it.
 *
 * NOTHING IS DRAWN BY THE CARD IN FLIGHT. The world is not looked at a second
 * time, which would cost a second world. The rival's own body in its own
 * paint is drawn here, by hand, once, in the garage: from every eight degrees
 * it can be turned to, onto one sheet, the way a car was a sprite once. In
 * the battle the browser moves that sheet about: three small layers and three
 * transforms, on the road the seat's mirrors have behind them.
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

import { buildFar } from '../../car/body.js';
import { roadBehind } from './cabin.js';

const STEP = 8;
const SIDE = 13;
const FRAMES = SIDE * 2 + 1;
const COLS = 6;
const ROWS = Math.ceil(FRAMES / COLS);
/* the sheet: pixels to the metre, a frame's size, and where the car's middle
 * stands on the road in it */
const PX = 72;
const W = 388;
const H = 162;
const FOOT = 128;
/* the eye is a little over the car, so there is a bonnet and a roof to see */
const LOOK = 0.2;
/* the glass, in its own units: hud.js scales the whole of it */
export const GLASS = { w: 200, h: 78 };
const HOR = 27;
/* across the glass to the radian */
const ACROSS = 112;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* A canvas that stays off the graphics card. The rest here is drawn once and
 * looked at, and the browser would keep each of them on the card, painted by
 * the queue the game is painted by. The sheet is 2328 by 810 of it: with one
 * made, seen or not, every picture of a battle took a tenth of a millisecond
 * more of a real card (2026-12-25, measured on one; nothing else in a battle
 * did). */
export function offCard(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d', { willReadFrequently: true })];
}

/*
 * The sheet. A plain painter of triangles with a depth to each pixel, on the
 * car as it is from far off (body.js buildFar), in three flat tones and with
 * an ink line round it. Turned to `a`, the nose points to the right of the
 * glass by its sine and out of it by its cosine; and it is a mirror's picture,
 * so what is on the car's right is on the right.
 */
function sheetOf(car) {
  const { shell } = buildFar(car.body);
  const P = shell.attributes.position.array;
  const N = shell.attributes.normal.array;
  const T = shell.attributes.uv.array;
  const ix = shell.index ? shell.index.array : null;
  const n = ix ? ix.length : P.length / 3;
  const { data, width, height } = car.map.image;
  const u = car.material.userData.car;
  const dark = Math.min(1, u.uNight.value);
  const [cv, c] = offCard(W * COLS, H * ROWS);
  const deep = new Float32Array(W * H);
  const pic = c.createImageData(W, H);
  const out = pic.data;
  const ce = Math.cos(LOOK);
  const se = Math.sin(LOOK);
  const X = [0, 0, 0];
  const Y = [0, 0, 0];
  const Z = [0, 0, 0];
  const I = [0, 0, 0];
  for (let f = 0; f < FRAMES; f += 1) {
    const a = ((f - SIDE) * STEP * Math.PI) / 180;
    const s = Math.sin(a);
    const k = Math.cos(a);
    deep.fill(-1e9);
    const lamps = [[0, 0, 0], [0, 0, 0]];
    out.fill(0);
    for (let t = 0; t < n; t += 3) {
      for (let q = 0; q < 3; q += 1) {
        const v = ix ? ix[t + q] : t + q;
        I[q] = v;
        const x = P[v * 3];
        const y = P[v * 3 + 1];
        const z = P[v * 3 + 2];
        const near = x * k - z * s;
        X[q] = W / 2 + (x * s + z * k) * PX;
        Y[q] = FOOT - (y * ce - near * se) * PX;
        Z[q] = near * ce + y * se;
      }
      const area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
      if (Math.abs(area) < 0.02) {
        continue;
      }
      /* the light is over the left shoulder of whoever looks */
      const v = I[0] * 3;
      const lit = (N[v] * s + N[v + 2] * k) * -0.34 + N[v + 1] * 0.8 + (N[v] * k - N[v + 2] * s) * 0.42;
      const tone = (lit > 0.34 ? 1.06 : (lit > 0.05 ? 0.84 : 0.6));
      const y1 = Math.min(H - 1, Math.floor(Math.max(Y[0], Y[1], Y[2])));
      const x1 = Math.min(W - 1, Math.floor(Math.max(X[0], X[1], X[2])));
      for (let y = Math.max(0, Math.ceil(Math.min(Y[0], Y[1], Y[2]))); y <= y1; y += 1) {
        for (let x = Math.max(0, Math.ceil(Math.min(X[0], X[1], X[2]))); x <= x1; x += 1) {
          const b1 = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / area;
          const b2 = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / area;
          const b0 = 1 - b1 - b2;
          if (b0 < -0.001 || b1 < -0.001 || b2 < -0.001) {
            continue;
          }
          const z = b0 * Z[0] + b1 * Z[1] + b2 * Z[2];
          const at = y * W + x;
          if (z <= deep[at]) {
            continue;
          }
          deep[at] = z;
          const tu = b0 * T[I[0] * 2] + b1 * T[I[1] * 2] + b2 * T[I[2] * 2];
          const tv = b0 * T[I[0] * 2 + 1] + b1 * T[I[1] * 2 + 1] + b2 * T[I[2] * 2 + 1];
          /* (four of the picture's own dots, or a line in it is a row of steps) */
          const px = clamp(Math.floor(tu * width - 0.5), 0, width - 2);
          const p = (clamp(Math.floor(tv * height - 0.5), 0, height - 2) * width + px) * 4;
          const r = p + width * 4;
          /* a lamp is as bright as it is by day or night */
          const lamp = data[p + 3] > 111 && data[p + 3] < 138;
          if (lamp && k > 0) {
            const g = lamps[Number(b0 * P[I[0] * 3 + 2] + b1 * P[I[1] * 3 + 2] + b2 * P[I[2] * 3 + 2] > 0)];
            g[0] += x;
            g[1] += y;
            g[2] += 1;
          }
          const m = 0.25 * (lamp ? 1.2 : tone * (1 - 0.5 * dark));
          out[at * 4] = (data[p] + data[p + 4] + data[r] + data[r + 4]) * m;
          out[at * 4 + 1] = (data[p + 1] + data[p + 5] + data[r + 1] + data[r + 5]) * m;
          out[at * 4 + 2] = (data[p + 2] + data[p + 6] + data[r + 2] + data[r + 6]) * (lamp ? m : m * (1 + 0.24 * dark));
          out[at * 4 + 3] = 255;
        }
      }
    }
    /* the ink round it, three wide */
    for (let y = 3; y < H - 3; y += 1) {
      for (let x = 3; x < W - 3; x += 1) {
        const at = y * W + x;
        if (deep[at] > -1e8) {
          continue;
        }
        if (deep[at - 1] > -1e8 || deep[at + 1] > -1e8 || deep[at - W] > -1e8 || deep[at + W] > -1e8
          || deep[at - 2] > -1e8 || deep[at + 2] > -1e8 || deep[at - 2 * W] > -1e8 || deep[at + 2 * W] > -1e8
          || deep[at - 3] > -1e8 || deep[at + 3] > -1e8 || deep[at - 3 * W] > -1e8 || deep[at + 3 * W] > -1e8) {
          out[at * 4] = 26;
          out[at * 4 + 1] = 22;
          out[at * 4 + 2] = 40;
          out[at * 4 + 3] = 255;
        }
      }
    }
    const ox = (f % COLS) * W;
    const oy = Math.floor(f / COLS) * H;
    c.putImageData(pic, ox, oy);
    /* after dark the two lamps are most of what there is to see of it */
    for (const [x, y, many] of lamps) {
      if (dark > 0.3 && many > 6) {
        for (const [r, fill] of [[34, 'rgba(255,240,196,.2)'], [22, 'rgba(255,244,210,.34)'], [11, '#fffbe8']]) {
          c.fillStyle = fill;
          c.beginPath();
          c.arc(ox + x / many, oy + y / many, r * (0.45 + 0.55 * k), 0, 7);
          c.fill();
        }
      }
    }
  }
  shell.dispose();
  return cv;
}

/* What its tyres throw up, behind it: one heap, ink first and light last. */
function heap(dark, dye) {
  const [cv, c] = offCard(220, 96);
  const B = [[34, 66, 24], [62, 48, 30], [100, 38, 34], [140, 44, 32], [172, 56, 28], [194, 70, 20], [112, 66, 30], [76, 72, 24], [150, 74, 22]];
  const tone = (l) => { const q = Math.round(l * (1 - 0.45 * dark)); return dye ? `rgb(${[dye.r, dye.g, dye.b].map((k) => Math.round(q * (0.18 + 0.82 * k))).join()})` : `rgb(${q},${q},${Math.min(255, q + 8)})`; };
  for (const [grow, up, fill] of [[2.5, 0, '#4b4660'], [0, 0, tone(206)], [-5, 5, tone(243)]]) {
    c.fillStyle = fill;
    for (const [x, y, r] of B) {
      c.beginPath();
      c.arc(x - up, y - up, r + grow, 0, 7);
      c.fill();
    }
  }
  return cv;
}

/* where `them` is to somebody who looks back from `me`: how far off, m, how
 * far round from straight behind, to the right, and which of the sheet's
 * pictures of it that is */
export function backTo(me, them, out) {
  const c = me.hx;
  const s = me.hz;
  const dx = them.x - me.x;
  const dz = them.z - me.z;
  out.back = -(dx * c + dz * s);
  out.off = Math.atan2(-dx * s + dz * c, out.back);
  out.d = Math.sqrt(dx * dx + dz * dz);
  out.a = Math.atan2(them.hx * dz - them.hz * dx, -them.hx * dx - them.hz * dz);
  out.f = clamp(Math.round((out.a * 180) / Math.PI / STEP), -SIDE, SIDE) + SIDE;
  return out;
}

/* THE SAME CAR IN THE GLASS OF A SEAT (./cabin.js), whose mirrors are one
 * drawing of the road behind, 768 by 192 of it: the sheet is looked up over
 * that drawing by the same few dots, so it is not one draw more. `them` is
 * where it stands in the drawing, how large it is and how much of it there
 * is, and `cell` which picture. */
const ROAD = [768, 192];
export const seen = () => ({ uSheet: { value: null }, uThem: { value: new Float32Array(4) }, uCell: { value: new Float32Array(2) } });
export function inGlass(material, uniforms) {
  material.onBeforeCompile = (S) => {
    Object.assign(S.uniforms, uniforms);
    S.fragmentShader = S.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uSheet;
uniform vec4 uThem;
uniform vec2 uCell;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
if (uThem.w > 0.0) {
  vec2 q = vec2((uThem.x - vMapUv.x) * ${ROAD[0]}.0, (1.0 - fract(vMapUv.y * 4.0)) * ${ROAD[1]}.0 - uThem.y) / uThem.z + vec2(${W / 2}.0, ${FOOT}.0);
  if (q.x > 1.0 && q.y > 1.0 && q.x < ${W - 1}.0 && q.y < ${H - 1}.0) {
    vec4 t = texture2D(uSheet, vec2((uCell.x + q.x) / ${W * COLS}.0, 1.0 - (uCell.y + q.y) / ${H * ROWS}.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb, t.a * uThem.w);
  }
}`);
  };
  material.customProgramCacheKey = () => 'driftGlass';
}

const HERE = { back: 0, off: 0, d: 0, a: 0, f: 0 };
/* `road` is how far across the drawing the glass has been moved, and `haze`
 * how much of the driver's own smoke is over what is behind it */
export function putInGlass(U, mirror, me, them, road, haze) {
  const T = U.uThem.value;
  const o = mirror && backTo(me, them, HERE);
  if (!o || o.d > 60 || o.back < -1.5 || Math.abs(o.off) > 1.1) {
    T[3] = 0;
    return;
  }
  const near = 3.2 / Math.max(3.2, o.d);
  T[0] = 0.5 - 0.43 * o.off + road;
  T[1] = ROAD[1] * 0.54 + 62 * near ** 0.9;
  T[2] = 1.29 * near ** 0.72;
  T[3] = 1 - 0.4 * Math.min(1, haze * 1.6);
  U.uCell.value[0] = (o.f % COLS) * W;
  U.uCell.value[1] = Math.floor(o.f / COLS) * H;
}

export class Mirror {
  /* `box` is where it goes, `car` the rival's DrawnCar, `land` the place's own
   * leaves and turf, as the seat has them */
  constructor(box, car, land, dye = null) {
    const el = (name, into) => {
      const d = document.createElement('div');
      d.className = name;
      into.append(d);
      return d;
    };
    this.box = box;
    box.replaceChildren();
    this.pane = el('dr-mir-in', box);
    const [road, r] = offCard(512, 128);
    const L = land || {};
    const all = roadBehind(car.material.userData.car, { leaf: L.leaf || [0x2f5a35, 0x3c6d34, 0x274b3a], turf: L.turf || 0x5f7a35, kind: L.kind }, null, 1);
    r.drawImage(all, 0, 0, 768, 192, 0, 0, 512, 128);
    road.className = 'dr-mir-road';
    this.road = road;
    this.pane.append(road);
    this.them = el('dr-mir-car', this.pane);
    this.puff = heap(Math.min(1, car.material.userData.car.uNight.value), dye);
    this.them.append(this.puff);
    const cut = el('dr-mir-cut', this.them);
    /* the sheet is only ever looked up: what is on the page is one picture of
     * it, painted again when it is another */
    this.sheet = sheetOf(car);
    [this.one, this.g] = offCard(W, H);
    this.g.globalCompositeOperation = 'copy';
    cut.append(this.one);
    el('dr-mir-shine', this.pane);
    this.last = { f: -1, road: null, car: '', puff: -1 };
  }

  /* `me` and `them` are the two cars: x, z, hx, hz, slip, speed */
  frame(me, them) {
    const { back, off, d, a, f } = backTo(me, them, HERE);
    const L = this.last;
    /* It looks half way between where the tail points and where the car has
     * come from: straight off the tail, a slide threw everything out of the
     * glass just when there was something to see in it. */
    const half = (me.speed > 3 ? clamp(me.slip, -1.2, 1.2) : 0) * 0.5;
    const road = Math.round(-half * ACROSS);
    if (road !== L.road) {
      L.road = road;
      this.road.style.transform = `translateX(${road}px)`;
    }
    const at = off + half;
    const there = d < 60 && back > -1.5 && Math.abs(at) < 1.1;
    /* nearer than life when it is near: a mirror that is there to frighten */
    const big = there ? (0.86 * (3.2 / Math.max(3.2, d)) ** 0.72) : 0;
    const x = GLASS.w / 2 + at * ACROSS;
    const y = HOR + 44 * (3.2 / Math.max(3.2, d)) ** 0.9;
    const pos = there ? `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${big.toFixed(3)})` : 'scale(0)';
    if (pos !== L.car) {
      L.car = pos;
      this.them.style.transform = pos;
    }
    if (!there) {
      return;
    }
    if (f !== L.f) {
      L.f = f;
      this.g.drawImage(this.sheet, (f % COLS) * W, Math.floor(f / COLS) * H, W, H, 0, 0, W, H);
    }
    const puff = Math.round(clamp((Math.abs(them.slip) * them.speed - 1.5) / 5, 0, 1) * 10) / 10;
    if (puff !== L.puff) {
      L.puff = puff;
      this.puff.style.transform = `translate(${W / 2 - 110 - Math.sign(a) * 40}px,${FOOT - 88}px) scale(${(0.85 + 0.95 * puff).toFixed(2)})`;
      this.puff.style.opacity = puff;
    }
  }

  /* The sheet as the seat's glass has it: half the size, two megabytes of the
   * card's memory, for a glass that is a hand across. */
  get texture() {
    if (!this.tex) {
      const [half, g] = offCard(this.sheet.width / 2, this.sheet.height / 2);
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.sheet, 0, 0, half.width, half.height);
      this.tex = new THREE.CanvasTexture(half);
      this.tex.colorSpace = THREE.SRGBColorSpace;
      this.tex.generateMipmaps = false;
      this.tex.minFilter = THREE.LinearFilter;
    }
    return this.tex;
  }

  dispose() {
    if (this.tex) {
      this.tex.dispose();
    }
    this.box.replaceChildren();
    for (const c of [this.road, this.sheet, this.one, this.puff]) {
      c.width = 0;
    }
  }
}

export const MIRROR_CSS = `
.dr-mir { position: relative; width: ${GLASS.w}px; height: ${GLASS.h}px; margin: 5px 0 2px; border: 3px solid var(--i); background: #8fb6cf; overflow: hidden; contain: strict; }
.dr-mir[hidden] { display: none; }
.dr-mir-in { position: absolute; left: 0; top: 0; width: ${GLASS.w}px; height: ${GLASS.h}px; }
.dr-mir canvas, .dr-mir-car, .dr-mir-cut, .dr-mir-shine { position: absolute; left: 0; top: 0; will-change: transform; }
.dr-mir .dr-mir-road { left: ${GLASS.w / 2 - 256}px; top: ${Math.round(HOR - 128 * 0.54)}px; }
.dr-mir-car { width: 0; height: 0; transform: scale(0); }
.dr-mir-cut { left: ${-W / 2}px; top: ${-FOOT}px; width: ${W}px; height: ${H}px; }
.dr-mir-car > canvas { left: ${-W / 2}px; top: ${-FOOT}px; transform-origin: 50% 90%; }
.dr-mir-shine { inset: 0; will-change: auto; background: linear-gradient(115deg, transparent 12%, rgba(255,255,255,.26) 12.5%, rgba(255,255,255,.26) 19%, transparent 19.5%, transparent 23%, rgba(255,255,255,.16) 23.5%, rgba(255,255,255,.16) 26%, transparent 26.5%); }
/* on a phone it is most of the box: the name and the bar make way for it */
@media (max-height: 480px) { .dr-mir { width: 124px; height: 48px; border-width: 2px; margin: 2px 0 1px; } .dr-mir-in { transform: scale(.62); transform-origin: 0 0; } .dr.is-led :is(.dr-vs b, .dr-vs .dr-gap) { display: none; } }
@media (max-width: 560px) { .dr-mir { width: 140px; height: 54.6px; } .dr-mir-in { transform: scale(.7); transform-origin: 0 0; } .dr.is-led :is(.dr-vs b, .dr-vs .dr-gap) { display: none; } }
`;
