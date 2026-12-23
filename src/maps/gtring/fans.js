/*
 * THE STANDS, FULL. A grandstand with a tenth of its seats taken is a club
 * day, and three stands' worth of the crowd that stands along the wall
 * (../downhill/crowd.js, a few hundred triangles a head) is more than the
 * whole race. So the people behind the front row are drawn on a sheet,
 * two rows of them in ink and flat colour, and every row of seats is one
 * long strip cut from it: a row is two triangles, and the three stands are
 * one draw call on every preset.
 *
 * They are up and down in their own time: each has a cell of the sheet and
 * the strip is read a little lower or higher for that cell, which is a sine
 * and one read, not a vertex.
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

/* A sheet is this many people wide and this many metres each. */
const PEOPLE = 24;
const EACH = 0.66;
const TALL = 1.95;
const PX = 128;

const INK = '#1d1826';
const SKIN = ['#f2c49b', '#e3a97c', '#c98a5e', '#8f5a3c', '#f6d2b0'];
const HAIR = ['#2b2029', '#4a2f26', '#7a4a2b', '#1f2430', '#c9b9a6', '#a8452f'];
const SHIRT = ['#d6342c', '#f3efe6', '#1f2a5c', '#2f7f68', '#f2b632', '#e88bb0', '#4a86c8', '#3a3442', '#f08a3c'];

const dark = (hex, k) => {
  const v = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round((v >> 16) * k)},${Math.round(((v >> 8) & 255) * k * 0.97)},${Math.round((v & 255) * Math.min(1, k * 1.12))})`;
};

/* One of them, feet at (x, y), `u` pixels a metre. */
function fan(g, x, y, u, R) {
  const pick = (a) => a[Math.min(a.length - 1, Math.floor(R() * a.length))];
  const skin = pick(SKIN);
  const hair = pick(HAIR);
  const shirt = pick(SHIRT);
  const h = u * (1.5 + 0.16 * R());
  const w = u * (0.2 + 0.035 * R());
  const sh = y - h * 0.8;
  const hip = y - h * 0.42;
  const lean = (R() - 0.5) * u * 0.05;
  const line = (k) => {
    g.lineWidth = u * k;
    g.strokeStyle = INK;
    g.stroke();
  };
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const arm = (side, up, flag) => {
    const sx = x + lean + side * w * 0.9;
    const ex = sx + side * u * (up ? 0.05 : 0.06);
    const ey = sh + u * (up ? -0.18 : 0.26);
    const hx = up ? ex - side * u * (0.02 + 0.06 * R()) : ex - side * u * 0.13;
    const hy = up ? ey - u * (0.2 + 0.08 * R()) : ey + u * 0.02;
    const run = (width, colour, bare) => {
      g.beginPath();
      if (bare) {
        g.moveTo(ex, ey);
      } else {
        g.moveTo(sx, sh + u * 0.05);
        g.lineTo(ex, ey);
      }
      g.lineTo(hx, hy);
      g.lineWidth = width;
      g.strokeStyle = colour;
      g.stroke();
    };
    run(u * 0.135, INK, false);
    run(u * 0.085, dark(shirt, 0.86), false);
    run(u * 0.08, skin, true);
    if (flag) {
      const c = pick(SHIRT);
      g.beginPath();
      g.moveTo(hx, hy + u * 0.05);
      g.lineTo(hx + side * u * 0.02, hy - u * 0.3);
      line(0.028);
      g.beginPath();
      g.moveTo(hx + side * u * 0.02, hy - u * 0.3);
      g.quadraticCurveTo(hx - side * u * 0.1, hy - u * 0.36, hx - side * u * 0.2, hy - u * 0.28);
      g.lineTo(hx - side * u * 0.19, hy - u * 0.12);
      g.quadraticCurveTo(hx - side * u * 0.1, hy - u * 0.2, hx + side * u * 0.015, hy - u * 0.13);
      g.closePath();
      g.fillStyle = c;
      g.fill();
      line(0.03);
    }
  };
  const mood = R();
  const L = mood < 0.42 || (mood > 0.6 && mood < 0.76);
  const Q = mood < 0.42 || (mood > 0.76 && mood < 0.9);
  arm(-1, L, L && R() < 0.2);
  arm(1, Q, Q && R() < 0.24);
  /* legs, seldom seen past the row in front */
  g.beginPath();
  g.rect(x - w * 0.75, hip - 2, w * 1.5, y - hip + 2);
  g.fillStyle = pick(['#33405f', '#4a4452', '#6b6a63', '#2b2a38']);
  g.fill();
  line(0.03);
  /* the body, and its shaded half */
  const body = () => {
    g.beginPath();
    g.moveTo(x - w * 0.86, hip);
    g.lineTo(x + lean - w, sh + u * 0.04);
    g.quadraticCurveTo(x + lean - w * 0.8, sh - u * 0.05, x + lean, sh - u * 0.05);
    g.quadraticCurveTo(x + lean + w * 0.8, sh - u * 0.05, x + lean + w, sh + u * 0.04);
    g.lineTo(x + w * 0.86, hip);
    g.closePath();
  };
  body();
  g.fillStyle = shirt;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = dark(shirt, 0.68);
  g.fillRect(x + lean + w * 0.2, sh - u, w * 2, u * 3);
  if (R() < 0.36) {
    g.fillStyle = pick(SHIRT);
    g.fillRect(x - w * 2, sh + u * 0.16, w * 4, u * 0.1);
  }
  g.restore();
  body();
  line(0.034);
  /* the head */
  const hx = x + lean * 1.6;
  const hy = sh - u * 0.17;
  const r = u * 0.118;
  g.beginPath();
  g.ellipse(hx, hy, r * 0.92, r * 1.12, 0, 0, 7);
  g.fillStyle = skin;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = dark(skin, 0.76);
  g.fillRect(hx + r * 0.34, hy - r * 2, r * 2, r * 4);
  g.restore();
  line(0.03);
  g.fillStyle = INK;
  g.fillRect(hx - r * 0.5, hy - r * 0.06, r * 0.24, r * 0.34);
  g.fillRect(hx + r * 0.24, hy - r * 0.06, r * 0.24, r * 0.34);
  if (R() < 0.6) {
    g.beginPath();
    g.ellipse(hx, hy + r * 0.56, r * 0.3, r * 0.24, 0, 0, 7);
    g.fillStyle = '#7a2430';
    g.fill();
  }
  /* hair, a cap or a hood */
  const top = R();
  g.beginPath();
  if (top < 0.34) {
    const c = pick(SHIRT);
    g.arc(hx, hy - r * 0.25, r * 1.04, Math.PI, 0);
    g.lineTo(hx + r * 1.04, hy - r * 0.12);
    g.lineTo(hx - r * 1.4, hy - r * 0.12);
    g.closePath();
    g.fillStyle = c;
  } else {
    const long = top > 0.72 ? 1 : 0.1;
    g.moveTo(hx - r * 1.05, hy + r * long);
    g.quadraticCurveTo(hx - r * 1.3, hy - r * 1.4, hx, hy - r * 1.42);
    g.quadraticCurveTo(hx + r * 1.3, hy - r * 1.4, hx + r * 1.05, hy + r * long);
    g.lineTo(hx + r * 0.74, hy - r * 0.3);
    g.lineTo(hx + r * 0.2, hy - r * 0.62);
    g.lineTo(hx - r * 0.3, hy - r * 0.36);
    g.lineTo(hx - r * 0.72, hy - r * 0.2);
    g.closePath();
    g.fillStyle = hair;
  }
  g.fill();
  line(0.03);
}

function sheet(anisotropy) {
  const cw = Math.round(EACH * PX);
  const ch = Math.round(TALL * PX);
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 512;
  const g = c.getContext('2d');
  g.scale(2048 / (cw * PEOPLE), 512 / (ch * 2));
  let s = 7177;
  const R = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < PEOPLE; i += 1) {
      const empty = R() < 0.07;
      if (!empty) {
        g.save();
        g.beginPath();
        g.rect(i * cw, row * ch + 2, cw, ch - 2);
        g.clip();
        fan(g, (i + 0.5 + (R() - 0.5) * 0.08) * cw, (row + 1) * ch, PX, R);
        g.restore();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  return t;
}

/* `rows` each a row of seats from x0 z0 to x1 z1, y their step, looking along
 * nx nz: right to left to whoever looks back at them. Left out, z0 and z1 are
 * `z`, and they look to the left of the way from the one end to the other,
 * which for a row along x is down -z. */
export function fansMesh(rows, cel, { low, anisotropy }) {
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  rows.forEach((r, k) => {
    const at = pos.length / 3;
    const half = k % 2;
    const from = Math.floor(((k * 0.618) % 1) * PEOPLE) / PEOPLE;
    const z0 = r.z0 ?? r.z;
    const z1 = r.z1 ?? r.z;
    const long = Math.hypot(r.x1 - r.x0, z1 - z0);
    const nx = r.nx ?? (z1 - z0) / long;
    const nz = r.nz ?? (r.x0 - r.x1) / long;
    const wide = Math.max(1, Math.round(long / EACH)) / PEOPLE;
    for (const [x, z, u] of [[r.x0, z0, 0], [r.x1, z1, 1]]) {
      for (const v of [0, 1]) {
        pos.push(x, r.y + v * TALL, z);
        nor.push(nx * 0.866, 0.5, nz * 0.866);
        /* seen from the road, a row runs right to left */
        uv.push(from + (1 - u) * wide, (half + v * 0.995) / 2);
      }
    }
    idx.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const map = sheet(anisotropy);
  const time = { value: 0 };
  const heat = { value: 0.4 };
  const mat = cel({
    color: 0xffffff, map, alphaTest: 0.5, key: 'gtFans', bands: 2, tint: 0x5c5680, cache: false,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function gtFans(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.uniforms.uFanT = time;
    shader.uniforms.uFanHeat = heat;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFanT;\nuniform float uFanHeat;')
      .replace('#include <map_fragment>', `
        float who = floor( vMapUv.x * ${PEOPLE.toFixed(1)} ) + floor( vMapUv.y * 2.0 ) * 31.0;
        float own = fract( who * 0.6180 );
        float hop = max( 0.0, sin( uFanT * ( 5.0 + 4.0 * own ) + own * 40.0 ) ) * uFanHeat * ( 0.3 + 0.7 * fract( own * 7.3 ) ) * 0.055;
        float base = floor( vMapUv.y * 2.0 ) * 0.5;
        vec4 fan = textureGrad( map, vec2( vMapUv.x, max( vMapUv.y - hop, base + 0.002 ) ), dFdx( vMapUv ), dFdy( vMapUv ) );
        diffuseColor *= fan;`);
  };
  mat.customProgramCacheKey = () => 'gtFans';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fans';
  mesh.castShadow = false;
  mesh.receiveShadow = !low;
  mesh.matrixAutoUpdate = false;
  return {
    mesh,
    time,
    heat,
    dispose() {
      geo.dispose();
      map.dispose();
      mat.dispose();
    },
  };
}
