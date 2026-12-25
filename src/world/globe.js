/*
 * globe.js: the world as a toy globe in ink, and nothing about menus.
 *
 * The seas, the land and the ice are one painted sheet round a ball. The
 * mountains and the woods stand on it as little solid things, so a range
 * makes the skyline when it comes round the edge. The light is where the
 * sun is this minute, in two hard bands, and the night side has its cities
 * lit. Everything is flat colour and a dark line, as the maps are.
 *
 * COST: five draws of small things and two balls. `still` draws nothing
 * when nothing has moved.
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

const RAD = Math.PI / 180;
const INK = '#141226';
const SEA = '#2f7fb8';
const SEA_NEAR = '#58a9cf';
const LAND = '#8fb45a';
const DRY = '#e6c77e';
const ICE = '#f4f6f4';

/* Where a place is on the ball: north is up, and the eye that looks down
 * the z axis at first sees latitude 0, longitude 0. */
export function placeAt(lat, lon, r = 1, out = new THREE.Vector3()) {
  const c = Math.cos(lat * RAD) * r;
  return out.set(c * Math.sin(lon * RAD), Math.sin(lat * RAD) * r, c * Math.cos(lon * RAD));
}

/* The point the sun stands over, to a degree: enough for a globe. */
export function sunNow(date = new Date()) {
  const day = (date - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
  const lat = -23.44 * Math.cos(((day + 10) / 365.24) * Math.PI * 2);
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60;
  return { lat, lon: (12 - hours) * 15 };
}

function seeded(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

/* The sheet: x is longitude, y latitude, as an atlas has it. With a `box`,
 * [lon, lat, wide, tall] in degrees from its north west corner, it is that
 * piece of the world, with a pen as much finer as `fine` says. */
function paintSheet(data, w, h = w / 2, box = [-180, 90, 360, 180], fine = 1, c = document.createElement('canvas')) {
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const X = (v) => ((v / 100 - box[0]) / box[2]) * w;
  const Y = (v) => ((box[1] - v / 100) / box[3]) * h;
  /* what is strewn over the sheet keeps its place on the ground */
  const U = (v) => X((v * 360 - 180) * 100);
  const V = (v) => Y((90 - v * 180) * 100);
  const off = (x, y) => x < -60 || y < -60 || x > w + 60 || y > h + 60;
  const path = (rings) => {
    g.beginPath();
    for (const r of rings) {
      for (let i = 0; i < r.length; i += 2) {
        g[i ? 'lineTo' : 'moveTo'](X(r[i]), Y(r[i + 1]));
      }
      g.closePath();
    }
  };
  const k = (((w / box[2]) * 360) / 4096) * fine;
  g.lineJoin = 'round';
  g.fillStyle = SEA;
  g.fillRect(0, 0, w, h);
  /* the pen's little waves, thinner toward the poles as the sheet widens */
  g.strokeStyle = '#7fc4e0';
  g.lineWidth = 2.6 * k;
  g.lineCap = 'round';
  for (let i = 0; i < 2600; i += 1) {
    const lat = Math.asin(seeded(i + 0.7) * 1.8 - 0.9) / RAD;
    const x = U(seeded(i + 300));
    const y = Y(lat * 100);
    if (off(x, y)) {
      continue;
    }
    const s = ((7 + seeded(i) * 9) * k) / Math.max(0.3, Math.cos(lat * RAD));
    g.beginPath();
    g.moveTo(x - s, y);
    g.quadraticCurveTo(x - s / 2, y - 6 * k, x, y);
    g.quadraticCurveTo(x + s / 2, y - 6 * k, x + s, y);
    g.stroke();
  }
  /* two shallows round every coast, each a hard step */
  path(data.land);
  g.strokeStyle = '#3f92c4';
  g.lineWidth = 46 * k;
  g.stroke();
  g.strokeStyle = SEA_NEAR;
  g.lineWidth = 22 * k;
  g.stroke();
  /* the line, then the land over its inner half */
  g.strokeStyle = INK;
  g.lineWidth = 4.5 * k;
  g.stroke();
  g.fillStyle = LAND;
  g.fill('evenodd');
  g.save();
  g.clip('evenodd');
  /* the land's greens by how far north they are, in flat belts */
  for (const [lat0, lat1, tone] of [[-14, 11, '#5f9e4c'], [47, 62, '#74a25a'], [62, 71, '#a9b48a'], [71, 84, '#dfe4da']]) {
    g.fillStyle = tone;
    g.beginPath();
    const along = (x) => ((box[0] + 180 + (x / w) * box[2]) / 360) * 4096;
    for (let x = 0; x <= w; x += 16) {
      const wave = Math.sin(along(x) * 0.011) * 1.6 + Math.sin(along(x) * 0.027 + 2) * 0.9;
      g[x ? 'lineTo' : 'moveTo'](x, Y((lat1 + wave) * 100));
    }
    for (let x = w; x >= 0; x -= 16) {
      const wave = Math.sin(along(x) * 0.013 + 1) * 1.6 + Math.sin(along(x) * 0.031) * 0.9;
      g.lineTo(x, Y((lat0 + wave) * 100));
    }
    g.fill();
  }
  path(data.desert);
  g.strokeStyle = '#c9bd6a';
  g.lineWidth = 14 * k;
  g.stroke();
  g.fillStyle = DRY;
  g.fill('evenodd');
  /* a few dunes, drawn as a comic draws them */
  g.save();
  g.clip('evenodd');
  g.strokeStyle = '#c79a55';
  g.lineWidth = 3 * k;
  for (let i = 0; i < 900; i += 1) {
    const x = U(seeded(i));
    const y = V(0.28 + seeded(i + 0.5) * 0.45);
    if (off(x, y)) {
      continue;
    }
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 9 * k, y - 8 * k, x + 20 * k, y);
    g.stroke();
  }
  g.restore();
  path(data.ice);
  g.fillStyle = ICE;
  g.fill('evenodd');
  g.strokeStyle = '#9fc3d6';
  g.lineWidth = 4 * k;
  g.stroke();
  g.restore();
  path(data.ice);
  g.fillStyle = ICE;
  g.fill('evenodd');
  path(data.lakes);
  g.strokeStyle = INK;
  g.lineWidth = 8 * k;
  g.stroke();
  g.fillStyle = SEA_NEAR;
  g.fill('evenodd');
  /* the coast once more, thin, so the clip leaves no soft edge */
  path(data.land);
  g.lineWidth = (fine < 1 ? 1 : 2.5) * k;
  g.stroke();
  return c;
}

/* The night's lights: a dot a city, in a sheet of their own. */
function paintLights(data, w) {
  const h = w / 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff';
  for (let i = 0; i < data.cities.length; i += 3) {
    const x = ((data.cities[i] / 100 + 180) / 360) * w;
    const y = ((90 - data.cities[i + 1] / 100) / 180) * h;
    const s = data.cities[i + 2];
    const wide = 1 / Math.max(0.3, Math.cos((data.cities[i + 1] / 100) * RAD));
    for (let n = 0; n < 1 + s * 2; n += 1) {
      const a = seeded(i + n) * 6.28;
      const d = n ? Math.sqrt(seeded(i * 3 + n)) * s * 0.9 : 0;
      const r = (n ? 0.7 : 1.1 + s * 0.12) * (w / 2048);
      g.beginPath();
      g.ellipse(x + Math.cos(a) * d * wide, y + Math.sin(a) * d, r * wide, r, 0, 0, 7);
      g.fill();
    }
  }
  return c;
}

const BANDS = /* glsl */`
  uniform vec3 uSun;
  /* day, dusk and night, each with a hard edge */
  float day(vec3 n) { return dot(n, uSun); }
  vec3 lit(vec3 c, float d) {
    vec3 dusk = c * vec3(0.80, 0.70, 0.86);
    vec3 night = c * vec3(0.20, 0.24, 0.50) + vec3(0.015, 0.02, 0.06);
    float w = fwidth(d) + 0.002;
    return mix(mix(night, dusk, smoothstep(-0.10 - w, -0.10 + w, d)), c, smoothstep(0.10 - w, 0.10 + w, d));
  }
`;

const OUTSIDE = /* glsl */`
  #include <colorspace_fragment>
`;

function thingMaterial(uSun, tones) {
  return new THREE.ShaderMaterial({
    uniforms: { uSun, uLow: { value: new THREE.Color(tones[0]) }, uHigh: { value: new THREE.Color(tones[1]) }, uSnow: { value: tones[2] }, uSize: tones[3] || { value: 1 } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vUp; varying float vH; uniform float uSize;
      void main() {
        vH = position.y;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vUp = normalize((modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position * uSize, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vUp; varying float vH;
      uniform vec3 uLow; uniform vec3 uHigh; uniform float uSnow;
      ${BANDS}
      void main() {
        vec3 c = mix(uLow, uHigh, step(0.0, dot(normalize(vN), normalize(uSun + vUp * 0.6)) - 0.45));
        c = mix(c, vec3(0.92, 0.95, 0.97) * mix(0.72, 1.0, step(0.45, dot(normalize(vN), normalize(uSun + vUp * 0.6)))), step(uSnow, vH));
        gl_FragColor = vec4(lit(c, day(vUp)), 1.);
        ${OUTSIDE}
      }`,
  });
}

/* The same shapes a little fatter, inside out: their ink. */
function inkMaterial(grow, uSize = { value: 1 }) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uInk: { value: new THREE.Color(INK) }, uGrow: { value: grow }, uSize },
    vertexShader: /* glsl */`
      uniform float uGrow; uniform float uSize;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position * uSize, 1.);
        vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normalize(position + vec3(0., 0.001, 0.)));
        p.xyz += n * uGrow * -p.z * step(0.02, uSize);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk, 1.); ${OUTSIDE} }`,
  });
}

function stand(list, geometry, materials, size) {
  const n = list.length / 3;
  const m = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const s = new THREE.Vector3();
  const meshes = materials.map((mat) => {
    const mesh = new THREE.InstancedMesh(geometry, mat, n);
    mesh.frustumCulled = false;
    return mesh;
  });
  for (let i = 0; i < n; i += 1) {
    placeAt(list[i * 3 + 1] / 100, list[i * 3] / 100, 1, at);
    q.setFromUnitVectors(up, at).multiply(turn.setFromAxisAngle(up, seeded(i) * 6.28));
    const k = (list[i * 3 + 2] / 100) * size;
    m.compose(at.multiplyScalar(0.9995), q, s.set(k, k * (0.85 + seeded(i + 0.3) * 0.5), k));
    for (const mesh of meshes) {
      mesh.setMatrixAt(i, m);
    }
  }
  return meshes;
}

export class Globe {
  constructor(canvas, data) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.01, 40);
    this.uSun = { value: new THREE.Vector3() };
    this.uCloud = { value: 1 };
    this.renderer.setClearColor(0x1b1838, 1);
    this.light();
    const most = this.renderer.capabilities.maxTextureSize;
    const map = new THREE.CanvasTexture(paintSheet(data, most >= 8192 && !matchMedia('(max-width: 700px)').matches ? 6144 : Math.min(4096, most)));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const lights = new THREE.CanvasTexture(paintLights(data, 2048));
    /* A closer sheet for the ground under a near eye, drawn when it comes to
     * rest (`closer`), so a coast is a pen's line and not a blown up one. */
    this.data = data;
    this.near = new THREE.CanvasTexture(paintSheet({ land: [], desert: [], ice: [], lakes: [] }, 2048, 2048, [0, 90, 20, 20]));
    this.near.colorSpace = THREE.SRGBColorSpace;
    this.near.anisotropy = map.anisotropy;
    this.uBox = { value: new THREE.Vector4(0, 0, 0, 0) };
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), new THREE.ShaderMaterial({
      uniforms: { uSun: this.uSun, uMap: { value: map }, uLights: { value: lights }, uNear: { value: this.near }, uBox: this.uBox },
      vertexShader: 'varying vec3 vN; void main() { vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`
        varying vec3 vN; uniform sampler2D uMap; uniform sampler2D uLights; uniform sampler2D uNear; uniform vec4 uBox;
        ${BANDS}
        void main() {
          vec3 n = normalize(vN);
          vec2 uv = vec2(atan(n.x, n.z) / 6.2831853 + 0.5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + 0.5);
          /* the seam at the date line has no neighbour to take a slope from */
          vec2 dx = dFdx(uv), dy = dFdy(uv);
          dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
          float d = day(n);
          vec3 ground = textureGrad(uMap, uv, dx, dy).rgb;
          vec2 at = vec2(fract(uv.x - uBox.x + 1.0) / max(uBox.z, 1e-6), (uv.y - uBox.y) / max(uBox.w, 1e-6));
          vec3 fine = textureGrad(uNear, at, dx / max(uBox.z, 1e-6), dy / max(uBox.w, 1e-6)).rgb;
          vec2 rim = min(at, 1.0 - at);
          ground = mix(ground, fine, step(1e-6, uBox.z) * smoothstep(0.0, 0.03, min(rim.x, rim.y)));
          vec3 c = lit(ground, d);
          float l = textureGrad(uLights, uv, dx, dy).r;
          c = mix(c, vec3(1.0, 0.72, 0.25), smoothstep(0.25, 0.4, l) * step(d, -0.1));
          gl_FragColor = vec4(c, 1.);
          ${OUTSIDE}
        }`,
    }));
    this.scene.add(ball);
    /* the air: two flat rings, brighter on the day's side, then the pen */
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 96, 48), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { uSun: this.uSun },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`
        varying vec3 vP; uniform vec3 uSun;
        void main() {
          vec3 v = normalize(vP - cameraPosition);
          vec3 q = cameraPosition - v * dot(cameraPosition, v);
          float r = length(q);
          float w = fwidth(r);
          float side = smoothstep(-0.25, 0.35, dot(q / r, uSun));
          vec3 c = vec3(0.078, 0.071, 0.149);
          float a = 1.0;
          float out1 = smoothstep(1.010 - w, 1.010 + w, r);
          float out2 = smoothstep(1.032 - w, 1.032 + w, r);
          float out3 = smoothstep(1.060 - w, 1.060 + w, r);
          c = mix(c, vec3(0.42, 0.78, 0.95), out1);
          a = mix(1.0, 0.85 * side, out1);
          a = mix(a, 0.32 * side, out2);
          a = mix(a, 0.0, out3);
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    })));
    const peak = new THREE.ConeGeometry(0.5, 1, 5, 2);
    peak.translate(0, 0.46, 0);
    const flat = peak.toNonIndexed();
    flat.computeVertexNormals();
    const wood = new THREE.IcosahedronGeometry(0.5, 1);
    wood.translate(0, 0.32, 0);
    this.things = [
      ...stand(data.peaks, flat, [thingMaterial(this.uSun, ['#6b5a78', '#b09a86', 0.62]), inkMaterial(0.0016)], 0.03),
      ...stand(data.woods, wood, [thingMaterial(this.uSun, ['#2f6a4c', '#5d9a48', 9]), inkMaterial(0.0011)], 0.0095),
    ];
    this.scene.add(...this.things);
    this.clouds = this.makeClouds();
    this.scene.add(this.clouds);
    this.scene.add(this.makeStars());
    /* where the eye is: over a place, so far out */
    this.lat = 12;
    this.lon = 118;
    this.far = 4.2;
    this.want = { lat: this.lat, lon: this.lon, far: this.far };
    this.last = 0;
    this.resize();
  }

  light(date) {
    const s = sunNow(date);
    placeAt(s.lat, s.lon, 1, this.uSun.value);
  }

  makeClouds() {
    const list = [];
    for (let i = 0; i < 46; i += 1) {
      const lat = (seeded(i + 11) - 0.5) * 128;
      const lon = seeded(i + 71) * 360 - 180;
      const n = 4 + Math.floor(seeded(i + 31) * 5);
      for (let k = 0; k < n; k += 1) {
        list.push(Math.round((lon + (k - n / 2) * 2.7) * 100), Math.round((lat + (seeded(i * 9 + k) - 0.5) * 2.4) * 100), Math.round((1 - Math.abs(k - n / 2) / n) * 100));
      }
    }
    const puff = new THREE.IcosahedronGeometry(0.5, 2);
    puff.scale(1, 0.55, 1);
    const group = new THREE.Group();
    group.add(...stand(list, puff, [thingMaterial(this.uSun, ['#c9d2ea', '#ffffff', 9, this.uCloud]), inkMaterial(0.0014, this.uCloud)], 0.075));
    group.scale.setScalar(1.045);
    return group;
  }

  makeStars() {
    const p = [];
    const s = [];
    for (let i = 0; i < 900; i += 1) {
      const y = seeded(i + 5) * 2 - 1;
      const a = seeded(i + 905) * 6.283;
      const r = Math.sqrt(1 - y * y);
      p.push(Math.cos(a) * r * 20, y * 20, Math.sin(a) * r * 20);
      s.push(1 + seeded(i + 41) ** 6 * 5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(s, 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uDpr: { value: Math.min(2, devicePixelRatio) } },
      vertexShader: 'attribute float size; uniform float uDpr; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size * uDpr * 1.4; }',
      fragmentShader: 'void main() { vec2 q = abs(gl_PointCoord - 0.5); if (q.x * q.y > 0.012 || q.x + q.y > 0.5) discard; gl_FragColor = vec4(0.95, 0.92, 0.84, 1.); }',
    }));
    pts.frustumCulled = false;
    return pts;
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.setSize(w, h, false);
    this.w = w;
    this.h = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* Ease to a place. `lon` goes the short way round. */
  go(lat, lon, far) {
    this.want.lat = Math.max(-84, Math.min(84, lat));
    this.want.lon = lon;
    if (far) {
      this.want.far = far;
    }
  }

  /* One picture. Returns true while something is still moving. */
  draw(now, ease = 0.0045) {
    const dt = Math.min(60, now - this.last || 16);
    this.last = now;
    const k = 1 - Math.exp(-dt * ease);
    const turn = ((((this.want.lon - this.lon) % 360) + 540) % 360) - 180;
    this.lon += turn * k;
    this.lat += (this.want.lat - this.lat) * k;
    this.far += (this.want.far - this.far) * k;
    /* the clouds melt as the eye comes down, so they are never in the way */
    this.uCloud.value = Math.max(0, Math.min(1, (this.far - 2.1) / 0.15));
    this.clouds.visible = this.uCloud.value > 0;
    this.clouds.rotation.y = now * 0.0000035;
    /* near the ground the eye leans, so the peaks stand up */
    const near = Math.max(0, Math.min(1, (2.6 - this.far) / 1.4));
    const at = placeAt(this.lat, this.lon, 1);
    const up = new THREE.Vector3(0, 1, 0);
    const north = up.clone().addScaledVector(at, -at.y).normalize();
    const lean = near * 0.62;
    this.camera.position.copy(at).multiplyScalar(1 + (this.far - 1) * Math.cos(lean)).addScaledVector(north, -(this.far - 1) * Math.sin(lean));
    this.camera.up.copy(north);
    const mid = at.clone().multiplyScalar(near);
    this.camera.lookAt(mid);
    this.camera.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
    return Math.abs(turn) + Math.abs(this.want.lat - this.lat) + Math.abs(this.want.far - this.far) * 20 > 0.02;
  }

  /* Where a place is on the screen, in CSS pixels, and whether it is on
   * this side of the world. */
  onScreen(lat, lon, out, lift = 1.012) {
    const p = placeAt(lat, lon, lift, this.v || (this.v = new THREE.Vector3()));
    const c = this.camera.position;
    const s = p.x * (c.x - p.x) + p.y * (c.y - p.y) + p.z * (c.z - p.z);
    out.front = s > 0.02;
    p.project(this.camera);
    out.x = (p.x * 0.5 + 0.5) * this.w;
    out.y = (0.5 - p.y * 0.5) * this.h;
    return out;
  }

  /* The closer sheet, when the eye is near and has all but stopped somewhere
   * the last one does not cover. True when it drew one. */
  closer() {
    const span = this.far - 1;
    if (span > 0.75) {
      this.uBox.value.z = 0;
      this.drew = null;
      return false;
    }
    const still = Math.abs(this.want.lat - this.lat) < 0.2 && Math.abs(this.want.far - this.far) < 0.01;
    const was = this.drew;
    if (!still || (was && Math.abs(was.lat - this.lat) < span * 14 && Math.abs(was.lon - this.lon) < was.wide * 0.2 && Math.abs(Math.log(was.span / span)) < 0.25)) {
      return false;
    }
    const tall = Math.min(100, span * 95);
    const wide = Math.min(170, (tall * Math.max(1, this.w / this.h)) / Math.max(0.2, Math.cos(this.lat * RAD)));
    const lon = ((((this.lon + 180) % 360) + 360) % 360) - 180;
    const box = [lon - wide / 2, Math.min(90, this.lat + tall / 2), wide, tall];
    /* land the far side of the date line is drawn a turn along */
    const turn = box[0] < -180 ? -36000 : box[0] + wide > 180 ? 36000 : 0;
    const all = { ...this.data, ...this.coast };
    const by = (rings) => {
      const out = [];
      for (const r of rings) {
        for (const t of turn ? [0, turn] : [0]) {
          let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
          for (let i = 0; i < r.length; i += 2) {
            x0 = Math.min(x0, r[i]);
            x1 = Math.max(x1, r[i]);
            y0 = Math.min(y0, r[i + 1]);
            y1 = Math.max(y1, r[i + 1]);
          }
          if ((x1 + t) / 100 > box[0] - 2 && (x0 + t) / 100 < box[0] + wide + 2 && y1 / 100 > box[1] - tall - 2 && y0 / 100 < box[1] + 2) {
            out.push(t ? r.map((v, i) => (i % 2 ? v : v + t)) : r);
          }
        }
      }
      return out;
    };
    paintSheet({ land: by(all.land), desert: by(all.desert), ice: by(all.ice), lakes: by(all.lakes) }, 2048, 2048, box, Math.max(0.3, span / 0.9), this.near.image);
    this.near.needsUpdate = true;
    this.uBox.value.set((box[0] + 180) / 360, (box[1] - tall + 90) / 180, wide / 360, tall / 180);
    this.drew = { lat: this.lat, lon: this.lon, span, wide };
    return true;
  }

  /* The place under a point of the screen, or null where it is sky. */
  under(x, y) {
    const o = this.camera.position;
    const d = new THREE.Vector3((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(this.camera).sub(o).normalize();
    const b = o.dot(d);
    const k = b * b - o.lengthSq() + 1;
    if (k < 0) {
      return null;
    }
    const p = d.multiplyScalar(-b - Math.sqrt(k)).add(o);
    return { lat: Math.asin(Math.max(-1, Math.min(1, p.y))) / RAD, lon: Math.atan2(p.x, p.z) / RAD };
  }

  dispose() {
    this.renderer.dispose();
  }
}
