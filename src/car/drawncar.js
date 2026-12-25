/*
 * drawncar.js: one car on the screen: its shell (./body.js) in its livery
 * (./paint.js), leaning on its springs, and its four wheels, standing where
 * the tyres are, turned as far as they are steered and rolled as far as they
 * have spun.
 *
 * It is drawn from a POSE, a short row of numbers, never from the physics
 * itself: the car being driven, a bot, a friend across the room and last
 * night's film are one thing to this file. poseOf writes a car's; lerpPose
 * is what lies between two.
 *
 * THREE DRAWS A CAR: the shell, the wheels (four of one mesh), and the soft
 * shade it stands in.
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
import { buildBelly } from './belly.js';
import { buildFar, buildShell, buildWheel } from './body.js';
import { Dents, letGo, middleOf } from './dents.js';
import { bodyFor } from './cars-drift.js';
import { STRIP } from './flecks.js';
import { carMaterial, paintCar } from './paint.js';
import { P, POSE } from './pose.js';
import { OVER } from './tumble.js';

export { P, POSE };

/* A pose whose car is over (./tumble.js). Its angles are then what they say:
 * which way it points, nose up, and rolled from there, in that order, and a
 * roll goes the whole way round. */
export const isOver = (p) => p[6] > OVER.roll || p[6] < -OVER.roll || p[5] > OVER.pitch || p[5] < -OVER.pitch;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* What there is to shout about, 0 to 1: how far round a car hangs while it
 * goes, and another on its door, `near` m off. */
export function showOf(speed, slip, near = 99) {
  const go = Math.min(1, speed / 11);
  const hang = Math.max(0, Math.min(1, (Math.abs(slip) - 0.12) / 0.4));
  return go * hang * (near < 9 ? 1 : 0.8);
}

/* How much a tyre is making, 0 to 1: rubber slid over the road, under load.
 * By what it slides, m/s, and not by `speed`, which is how fast the wheel goes
 * along: by that one a car driven straight at 50 km/h was in a full slide. */
export function smokeOf(w, wet = 0) {
  if (w.load < 300 || w.kind === 'gravel' || w.kind === 'grass') {
    return 0;
  }
  return clamp((w.slide - 2.2) / 8, 0, 1) * clamp(w.load / 2600, 0.3, 1) * (1 - wet);
}

export function poseOf(car, input, out, at = 0) {
  const W = car.wheels;
  out[at] = car.x;
  out[at + 1] = car.y;
  out[at + 2] = car.z;
  out[at + 3] = car.hx;
  out[at + 4] = car.hz;
  out[at + 5] = car.pitch;
  out[at + 6] = car.roll;
  out[at + 7] = (W[0].steer + W[1].steer) * 0.5;
  for (let i = 0; i < 4; i += 1) {
    out[at + 8 + i] = W[i].comp;
    out[at + 12 + i] = W[i].spin % 628.3185307;
  }
  out[at + 16] = Math.max(input?.brake || 0, (input?.hand || 0) * 0.4);
  out[at + 17] = car.throttleAt;
  out[at + 18] = clamp(car.rpm / car.spec.redline, 0, 1.1);
  out[at + 19] = car.gear;
  out[at + 20] = car.slip;
  out[at + 21] = car.speed;
  out[at + 22] = smokeOf(W[2]);
  out[at + 23] = smokeOf(W[3]);
  out[at + 24] = car.blow > 0.2 ? car.blow : 0;
  out[at + 25] = 0;
  out[at + 26] = Math.max(smokeOf(W[0]), smokeOf(W[1]));
  out[at + 27] = car.vx;
  out[at + 28] = car.vz;
  return out;
}

export function lerpPose(a, b, t, out) {
  for (let i = 0; i < POSE; i += 1) {
    out[i] = a[i] + (b[i] - a[i]) * t;
  }
  for (let i = 12; i < 16; i += 1) {
    /* a wheel's turn was wrapped between the two */
    if (Math.abs(b[i] - a[i]) > 300) {
      out[i] = b[i];
    }
  }
  if (isOver(a) || isOver(b)) {
    /* the short way round, whatever the angles that say it do on the way */
    standOf(a, QA).slerp(standOf(b, QB), t);
    ER.setFromQuaternion(QA, 'YZX');
    out[3] = Math.cos(ER.y);
    out[4] = -Math.sin(ER.y);
    out[5] = ER.z;
    out[6] = ER.x;
    return out;
  }
  const l = Math.hypot(out[3], out[4]) || 1;
  out[3] /= l;
  out[4] /= l;
  return out;
}

const QA = new THREE.Quaternion();
const QB = new THREE.Quaternion();
const ER = new THREE.Euler(0, 0, 0, 'YZX');

/* How a pose's body stands in the world. */
export function standOf(p, out) {
  return out.setFromEuler(ER.set(p[6], Math.atan2(-p[4], p[3]), p[5], 'YZX'));
}

/*
 * The shade a car stands in, 5.6 m by 2.9 of road. A car that sits on its
 * tyres (`feet`, a profile's axles and tracks) has a darker patch under each of
 * them, on the same sheet: it is what makes one look planted. Past its far edge
 * the picture has GAP rows of nothing and then a strip of plain colours, for
 * ./flecks.js.
 */
const GAP = 3;
const ROWS = 5;
const BLOBS = new Map();
function blob(key, feet) {
  let B = BLOBS.get(key);
  if (!B) {
    const n = feet ? 128 : 64;
    const high = n + GAP + ROWS;
    const d = new Uint8Array(n * high * 4);
    for (let y = n; y < high; y += 1) {
      for (let x = 0; x < n; x += 1) {
        d.set(y < n + GAP ? [22, 16, 40, 0] : [...STRIP[Math.floor((x * STRIP.length) / n)], 255], (y * n + x) * 4);
      }
    }
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const u = Math.max(0, Math.abs((x + 0.5) / n * 2 - 1) - 0.62) / 0.38;
        const v = Math.max(0, Math.abs((y + 0.5) / n * 2 - 1) - 0.5) / 0.5;
        const k = Math.max(0, 1 - Math.sqrt(u * u + v * v));
        const i = (y * n + x) * 4;
        d[i] = 22;
        d[i + 1] = 16;
        d[i + 2] = 40;
        let a = 178 * k * k * (3 - 2 * k);
        if (feet) {
          const px = ((x + 0.5) / n - 0.5) * 5.6;
          const pz = Math.abs((y + 0.5) / n - 0.5) * 2.9;
          for (let w = 0; w < 2; w += 1) {
            /* behind the wheel as much as under it, and out past its wall */
            const ex = (px - feet[w][0] + 0.06) / 0.5;
            const ez = (pz - feet[w][1]) / 0.3;
            const q = Math.max(0, 1 - ex * ex * ex * ex - ez * ez * ez * ez);
            a = Math.max(a, 226 * Math.min(1, q * 1.5));
          }
        }
        d[i + 3] = Math.round(a);
      }
    }
    const tex = new THREE.DataTexture(d, n, high, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    B = { tex, use: 0 };
    BLOBS.set(key, B);
  }
  B.use += 1;
  return B.tex;
}

/* How much further a drift car's body is shown to move on its springs than it
 * does, and the most of it, rad: down at the back under power, down at the
 * front on the brakes and off the gas, and over in a slide. Its springs are
 * so hard that they give half a degree each way, which nobody sees, and the
 * weight going from one side to the other is what a change of direction is.
 * It comes to its most gently: a hard stop there is a body that knocks. */
const SQUAT = 4.4;
const SQUAT_MOST = 0.042;
const DIVE = 3.4;
const DIVE_MOST = 0.03;
const SWAY = 3.2;
const SWAY_MOST = 0.062;
/* A race car's springs are four times as stiff, and at two g its nose goes down
 * by less than half a degree: true, and from behind it is a model on a plinth.
 * It is shown some five times over, and never more than two degrees and a bit.
 * On the brakes it goes about its front axle and under power about its back
 * one, near enough, so what the driver behind it sees is the
 * tail coming up off its wheels, or sitting down on them. */
const RACE = { sway: 3.7, swayMost: 0.046, dive: 6, diveMost: 0.036, squat: 6, squatMost: 0.036, about: 1 };
const shown = (x, k, most) => (x * k) / Math.sqrt(1 + ((x * k) / most) ** 2);
/* It turns about a place this far behind its middle, m, so that the nose comes
 * up more than the tail goes down over the tyres. */
const SQUAT_AT = 0.6;

/* One shell and one wheel a body, shared by every car that wears it. */
const SHAPES = new Map();
function shapesOf(B, cabin) {
  const key = `${B.id}${cabin ? '' : '-open'}`;
  let s = SHAPES.get(key);
  if (!s) {
    const a = buildShell(B, { cabin });
    const w = buildWheel(B.wheel);
    s = { shell: a.shell, wheel: w.wheel, quick: B.wheel.blur ? buildWheel(B.wheel, true).wheel : null, far: null, bits: {}, triangles: a.triangles + w.triangles * 4, use: 0 };
    SHAPES.set(key, s);
  }
  s.use += 1;
  return { s, key };
}

/*
 * What its lamps throw on the road once the light has gone: two pools ahead
 * and a red one behind, on one flat sheet that goes about with the car. Flat
 * tones with a drawn edge, like the rest of it.
 */
const BEAM_BACK = -7;
const BEAM_FRONT = 22;
/* the sheet's halves at each end, m: it opens as they do, and is no more to
 * fill than a straight one was */
const BEAM_WIDE = [2.2, 7];
function beams(B, night, brake) {
  const g = new THREE.PlaneGeometry(BEAM_FRONT - BEAM_BACK, 9);
  g.rotateX(-Math.PI / 2);
  g.translate((BEAM_FRONT + BEAM_BACK) / 2, 0.034, 0);
  const q = g.attributes.position;
  for (let i = 0; i < q.count; i += 1) {
    q.setZ(i, Math.sign(q.getZ(i)) * BEAM_WIDE[q.getX(i) > 0 ? 1 : 0]);
  }
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uNose: { value: B.nose }, uTail: { value: B.tail }, uNight: { value: night }, uBrake: brake,
    },
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `
      uniform float uNose;
      uniform float uTail;
      uniform float uNight;
      uniform float uBrake;
      varying vec2 vAt;
      void main() {
        float d = vAt.x - uNose + 0.5;
        float lit = 0.0;
        if ( d > 0.0 ) {
          /* it opens out ahead, and is gone before it has an end: one that was
           * hardly wider than the car, with a round end to it, stood up behind
           * the roof like a halo for whoever sat behind (the dock, at dusk) */
          float w = 0.6 + 0.27 * d;
          float e = min( abs( vAt.y - 0.56 - 0.045 * d ), abs( vAt.y + 0.56 + 0.045 * d ) ) / w;
          float far = d / 19.0;
          lit = 0.6 * ( 1.0 - smoothstep( 0.88, 1.0, e ) ) + 0.4 * ( 1.0 - smoothstep( 0.5, 0.6, e ) );
          lit *= smoothstep( 0.0, 0.9, d ) * ( 1.0 - smoothstep( 0.25, 1.0, far ) );
        }
        float b = uTail - vAt.x + 0.4;
        float q = length( vec2( b / ( 2.4 + 2.2 * uBrake ), vAt.y / 2.1 ) );
        float red = b > 0.0 ? ( 1.0 - smoothstep( 0.35, 1.0, q ) ) * smoothstep( 0.0, 0.7, b ) : 0.0;
        gl_FragColor = vec4( ( vec3( 1.0, 0.83, 0.5 ) * lit * 0.42 + vec3( 1.0, 0.12, 0.08 ) * red * ( 0.16 + 0.5 * uBrake ) ) * uNight, 1.0 );
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    /* light on light, and the alpha the pen goes by left as it was */
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  m.name = 'carBeams';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'carBeams';
  mesh.renderOrder = 3;
  return mesh;
}

/*
 * NEON UNDER IT, after dark: the shade a car has on the road with a ring of
 * light round it, in the one drawn thing the shade is already. The colour is
 * light and is added, the shade is as dark as it was, and the light goes out
 * in two flats as everything lit does here. The picture is a hand wider each
 * way than the shade's own, and one for every car there is.
 */
const NEON = [1.14, 1.28];
const PAINT = new THREE.Color();
let ring = null;
function neonRing() {
  if (!ring) {
    const w = 128;
    const h = 72;
    const d = new Uint8Array(w * h * 4);
    const step = (x, a, b) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const px = Math.abs((x + 0.5) / w - 0.5) * 5.6 * NEON[0] - 1.75;
        const pz = Math.abs((y + 0.5) / h - 0.5) * 2.9 * NEON[1] - 0.5;
        /* m out from under the sills, round at the corners */
        const out = Math.sqrt(Math.max(0, px) ** 2 + Math.max(0, pz) ** 2) + Math.min(0, Math.max(px, pz));
        const lit = 0.13 * (1 - step(out, 0.98, 1.16)) + 0.28 * (1 - step(out, 0.68, 0.78)) + 0.22 * (1 - step(out, 0.44, 0.52));
        const dark = 1 - step(out, -0.1, 0.36);
        const v = Math.round(255 * Math.sqrt(lit * (1 - 0.7 * dark)));
        d.set([v, v, v, Math.round(190 * dark)], (y * w + x) * 4);
      }
    }
    ring = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    ring.colorSpace = THREE.SRGBColorSpace;
    ring.minFilter = THREE.LinearFilter;
    ring.magFilter = THREE.LinearFilter;
    ring.needsUpdate = true;
  }
  return ring;
}

const M = new THREE.Matrix4();
const E = new THREE.Euler(0, 0, 0, 'YXZ');
const M3 = new THREE.Matrix4();

/* how far a front wheel would lean at a right angle, rad */
const CASTER = 0.15;

export class DrawnCar {
  /* `id` a car of ./cars-drift.js, or { body, livery } of your own. `size`
   * is the picture's width: 2048 for the one that is driven. `light` is
   * carMaterial's. */
  constructor(id, livery = 0, { size = 1024, light = {}, shadow = true, cabin = true, beam = false } = {}) {
    const own = typeof id === 'object' ? id : bodyFor(id, livery);
    this.body = own.body;
    this.livery = own.livery;
    const { s, key } = shapesOf(this.body, cabin);
    this.shapes = s;
    this.key = key;
    this.map = paintCar(this.body, this.livery, size);
    this.material = carMaterial(this.map, light);
    /* The wheels' own, though it is the same paint: a material that is on one
     * drawn thing and on four at once is two programs, and the renderer works
     * out which from nothing, twice a frame for every car there is. */
    /* A body is open in places nobody sees, behind the bumpers and along the
     * floor, and drawn into the shade by its far side only, which is the way it
     * is done, the sun came out of those as bright bars on the road behind it. */
    this.material.shadowSide = THREE.DoubleSide;
    this.rims = carMaterial(this.map, light, this.material.userData.car);
    this.root = new THREE.Group();
    this.root.name = `drift:${this.body.id}`;
    this.lean = new THREE.Group();
    this.shell = new THREE.Mesh(s.shell, this.material);
    this.shell.castShadow = shadow;
    this.shell.receiveShadow = true;
    this.shell.matrixAutoUpdate = false;
    this.lean.add(this.shell);
    this.wheels = new THREE.InstancedMesh(s.wheel, this.rims, 4);
    this.wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.wheels.castShadow = false;
    this.wheels.receiveShadow = true;
    this.wheels.matrixAutoUpdate = false;
    this.wheels.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 2.6);
    this.track = this.body.track ?? [0.78, 0.785];
    /* how much wider its back tyres are than its front ones, where they are */
    this.fat = this.body.fat ?? 1;
    this.under = this.body.open ? this.body.id : '';
    const T0 = this.track;
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.9), new THREE.MeshBasicMaterial({
      map: blob(this.under, this.body.open ? [[this.body.axleF, T0[0]], [this.body.axleR, T0[1]]] : null), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    {
      const { height, width } = this.shade.material.map.image;
      const { uv } = this.shade.geometry.attributes;
      for (let i = 0; i < 4; i += 1) {
        uv.setY(i, (uv.getY(i) * width) / height);
      }
      this.shade.userData.strip = 1 - (ROWS * 0.5) / height;
    }
    this.shade.rotation.x = -Math.PI / 2;
    this.shade.position.y = 0.025;
    this.shade.renderOrder = 1;
    this.root.add(this.lean, this.wheels, this.shade);
    this.line = null;
    this.pen = null;
    this.dents = null;
    this.away = false;
    this.quick = false;
    /* a race car, and one whose own driver is looking out of it: from the seat
     * its true lean is the one to see */
    this.race = false;
    this.sat = false;
    this.tube = null;
    this.beam = null;
    if (beam && light.night > 0.2 && !light.lamps) {
      this.beam = beams(this.body, Math.min(1, 0.45 + 0.55 * light.night), this.material.userData.car.uBrake);
      this.root.add(this.beam);
    }
    /* over (put, below), and whether its shade was there before it was */
    this.over = false;
    this.belly = null;
    this.shaded = true;
    this.pose = new Float32Array(POSE);
    this.pose[3] = 1;
    /* where its lamps are, for whoever lights the road after dark */
    const B = this.body;
    this.lamps = {
      front: [-1, 1].map((k) => [B.nose + 0.06, 0.6, k * 0.56]),
      rear: [-1, 1].map((k) => [B.tail - 0.04, 0.75, k * 0.56]),
    };
    this.put(this.pose);
  }

  /* The same car at another hour of the day: `light` is carMaterial's. */
  lit(light) {
    const u = this.material.userData.car;
    u.uNight.value = light.night || 0;
    u.uCarSky.value.set(light.sky);
    u.uCarLow.value.set(light.low);
    u.uCarSun.value.set(light.sun);
  }

  /* What is lit under it by `light`: after dark { r, g, b }, or its own second
   * paint for null, and by day the shade alone. */
  neon(light, dye) {
    const on = light.night > 0.5;
    if (on || this.tube) {
      this.underlit(on ? dye || PAINT.setHex(this.livery.accent, THREE.LinearSRGBColorSpace) : null);
    }
  }

  underlit(dye) {
    const { shade } = this;
    if (dye && !this.tube) {
      this.tube = new THREE.Mesh(new THREE.PlaneGeometry(5.6 * NEON[0], 2.9 * NEON[1]), new THREE.MeshBasicMaterial({
        map: neonRing(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      }));
      this.tube.name = 'neon';
      this.tube.renderOrder = 1;
      shade.add(this.tube);
    }
    if (this.tube) {
      this.tube.visible = Boolean(dye);
      shade.material.visible = !dye;
      if (dye) {
        this.tube.material.color.setRGB(dye.r * dye.r, dye.g * dye.g, dye.b * dye.b);
      }
    }
  }

  /* `lean` is how much more the body is shown to move than it does: at
   * eighty metres a car's true lean is not seen, and it is half the show. */
  put(p, more = 1.3) {
    if (p !== this.pose) {
      this.pose.set(p.length === POSE ? p : p.subarray(0, POSE));
    }
    const r = this.root;
    r.position.set(p[0], p[1], p[2]);
    r.rotation.set(0, Math.atan2(-p[4], p[3]), 0);
    const over3 = isOver(p);
    if (over3 !== this.over) {
      /* the shade and the lamps' light are the road's, under a car that
       * stands on it */
      this.over = over3;
      if (over3) {
        this.shaded = this.shade.visible;
      }
      this.shade.visible = !over3 && this.shaded;
      if (this.beam) {
        this.beam.visible = !over3;
      }
      this.turned(over3);
    }
    if (over3) {
      this.thrown(p);
      return;
    }
    const B = this.body;
    const T = this.track;
    /* the road's own slope under it, and what the springs make of it: only the
     * second is shown larger than it is */
    const up = p[5] + (p[8] + p[9] - p[10] - p[11]) / (2 * (B.axleF - B.axleR));
    const over = p[6] - (p[9] + p[11] - p[8] - p[10]) / (2 * (T[0] + T[1]));
    const sit = p[5] - up;
    const drifts = this.fat > 1;
    const race = this.race && !this.sat;
    this.lean.rotation.set(
      over + (drifts ? shown(p[6] - over, SWAY, SWAY_MOST) : (race ? shown(p[6] - over, RACE.sway, RACE.swayMost) : (p[6] - over) * more)),
      0,
      up + (drifts ? shown(sit, sit > 0 ? SQUAT : DIVE, sit > 0 ? SQUAT_MOST : DIVE_MOST) : (race ? shown(sit, sit > 0 ? RACE.squat : RACE.dive, sit > 0 ? RACE.squatMost : RACE.diveMost) : sit * more)),
      'XYZ',
    );
    const tips = this.lean.rotation.z - up;
    this.lean.position.y = drifts ? Math.max(0, tips) * SQUAT_AT : (race ? (tips > 0 ? tips * 0.4 : -tips * RACE.about) : 0);
    /* Each wheel turned about y, then x, then its own axle, z: three's
     * makeRotationFromEuler of a 'YXZ', written out where it goes, because
     * every car on a map has four of them in every frame. A wheel is one
     * shape, its face out, so the left one stands turned about; and a front
     * one turns about a leaning axis, so it leans over as it turns, both of
     * them the same way: at full lock it is half of what a drift car looks
     * like. The back ones are fatter along their own axle, the third column. */
    const R = B.wheel.r;
    const W = this.wheels.instanceMatrix.array;
    /* and past sixty kilometres an hour, where it has a wheel for that, it is
     * the one whose spokes have run together, its arcs going round at a pace
     * that can be seen: a twentieth, so that a hundred turns, where the count
     * of them starts again, are five */
    const quick = Boolean(this.shapes.quick) && p[21] > (this.quick ? 15 : 17);
    if (quick !== this.quick) {
      this.quick = quick;
      this.wheels.geometry = quick ? this.shapes.quick : this.shapes.wheel;
    }
    const lock = Math.sin(p[7]);
    const open = Math.cos(p[7]);
    for (let i = 0; i < 4; i += 1) {
      const front = i < 2;
      const side = i % 2 ? 1 : -1;
      const x = front ? B.axleF : B.axleR;
      const z = side * (front ? T[0] : T[1]);
      const tilt = front ? side * -0.075 + lock * CASTER : side * -0.03;
      const sx = Math.sin(tilt);
      const cx = Math.cos(tilt);
      const cy = front ? side * open : side;
      const sy = front ? -side * lock : 0;
      const roll = -side * p[12 + i] * (quick ? 0.05 : 1);
      const cz = Math.cos(roll);
      const sz = Math.sin(roll);
      const f = front ? 1 : this.fat;
      const o = i * 16;
      W[o] = cy * cz + sy * sz * sx;
      W[o + 1] = cx * sz;
      W[o + 2] = cy * sz * sx - sy * cz;
      W[o + 4] = sy * cz * sx - cy * sz;
      W[o + 5] = cx * cz;
      W[o + 6] = sy * sz + cy * cz * sx;
      W[o + 8] = cx * sy * f;
      W[o + 9] = -sx * f;
      W[o + 10] = cx * cy * f;
      W[o + 12] = x;
      W[o + 13] = p[5] * x - p[6] * z + p[8 + i] + R;
      W[o + 14] = z;
      W[o + 15] = 1;
    }
    this.wheels.instanceMatrix.needsUpdate = true;
    /* its shade and its lamps' light lie on the road: up the hill with it */
    const flat = up < 0.012 && up > -0.012 && over < 0.012 && over > -0.012;
    if (!flat || !this.lies) {
      this.lies = flat;
      this.shade.rotation.set(flat ? -Math.PI / 2 : -Math.PI / 2 + over, flat ? 0 : -up, 0);
      if (this.beam) {
        this.beam.rotation.set(flat ? 0 : over, 0, flat ? 0 : up);
      }
    }
    const u = this.material.userData.car;
    /* (the lamp of a real one is a switch: lit by a toe on the pedal) */
    u.uBrake.value = clamp(p[16] * 12, 0, 1);
    u.uHot.value = p[25];
  }

  /* Its underneath, which nobody sees until it is over: made for the first car
   * of its kind that goes, and drawn while one is. */
  turned(on) {
    if (on && !this.belly) {
      const s = this.shapes;
      if (!s.belly) {
        s.belly = buildBelly(this.body);
      }
      this.belly = new THREE.Mesh(s.belly, this.material);
      this.belly.name = 'belly';
      this.belly.receiveShadow = true;
      this.belly.matrixAutoUpdate = false;
      this.lean.add(this.belly);
    }
    if (this.belly) {
      this.belly.visible = on;
    }
  }

  /* Over: the body as it lies, no more than it does, and the wheels with it,
   * each hanging or pressed on its own spring. */
  thrown(p) {
    const B = this.body;
    const L = this.lean;
    if (this.quick) {
      this.quick = false;
      this.wheels.geometry = this.shapes.wheel;
    }
    L.rotation.set(p[6], 0, p[5], 'YZX');
    L.position.y = 0;
    M3.makeRotationFromEuler(L.rotation);
    for (let i = 0; i < 4; i += 1) {
      const front = i < 2;
      const side = i % 2 ? 1 : -1;
      E.set(front ? Math.sin(p[7]) * CASTER : 0, (side > 0 ? 0 : Math.PI) - (front ? p[7] : 0), -side * p[12 + i]);
      M.makeRotationFromEuler(E);
      if (!front) {
        const e = M.elements;
        e[8] *= this.fat;
        e[9] *= this.fat;
        e[10] *= this.fat;
      }
      M.setPosition(front ? B.axleF : B.axleR, p[8 + i] + B.wheel.r, side * this.track[front ? 0 : 1]);
      this.wheels.setMatrixAt(i, M.premultiply(M3));
    }
    this.wheels.instanceMatrix.needsUpdate = true;
    const u = this.material.userData.car;
    u.uBrake.value = clamp(p[16] * 12, 0, 1);
    u.uHot.value = p[25];
  }

  /* Made ready to be drawn from far off, for whoever will ask for it. */
  farReady() {
    const s = this.shapes;
    if (!s.far) {
      s.far = buildFar(this.body).shell;
    }
    return s.far;
  }

  /* As it is seen from far off: one light shape, wheels and shade in it, or
   * the whole of it again. */
  from(far) {
    let g = far ? this.farReady() : this.shapes.shell;
    if (this.dents) {
      g = far ? this.dents.far(g) : this.dents.shell();
    }
    if (this.shell.geometry !== g) {
      this.shell.geometry = g;
      this.away = far;
      this.wheels.visible = !far;
      this.shaded = !far;
      this.shade.visible = !far && !this.over;
      if (this.line) {
        this.line.visible = !far;
      }
    }
  }

  /*
   * HIT, FOR LOOKS ONLY (./dents.js, which says what each number does): `hit`
   * is { x, z, hard, scrape }, where in the car's own metres, x ahead and z to
   * its right, and the speeds into it and along it, m/s. What came off is
   * given back by name, for ./loose.js to throw. `brace` has what a first
   * knock needs made beforehand, and `mend` puts it all back.
   */
  brace() {
    if (!this.dents) {
      this.dents = new Dents(this);
      if (this.line) {
        this.dents.line(this.pen);
      }
      this.dents.ready();
    }
  }

  bump(hit) {
    this.brace();
    const gone = this.dents.bump(hit);
    this.wear();
    return gone;
  }

  mend() {
    if (this.dents && this.dents.any) {
      this.dents.mend();
      this.wear();
    }
  }

  wear() {
    this.from(this.away);
    if (this.line) {
      this.line.geometry = this.dents.ink.now;
    }
  }

  /* A piece of it as a thing of its own: a range of the shape they all share,
   * so there is nothing in it to make or to send. */
  partOf(name) {
    const s = this.shapes;
    const m = middleOf(s.shell, name);
    if (!m) {
      return null;
    }
    if (!s.bits[name]) {
      const g = new THREE.BufferGeometry();
      for (const k of Object.keys(s.shell.attributes)) {
        g.setAttribute(k, s.shell.attributes[k]);
      }
      g.setIndex(s.shell.index);
      g.setDrawRange(...s.shell.userData.parts[name]);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...m.at), m.reach);
      s.bits[name] = { geometry: g, ...m };
    }
    return s.bits[name];
  }

  /*
   * THE PEN, WHERE THERE IS NO PEN: the shell once more, two centimetres
   * bigger and inside out, in one flat ink. What shows of it is what stands
   * out past the car: a line round its edge. One draw, and nothing is read.
   */
  outline(on) {
    if (on && !this.line) {
      const from = this.shapes.shell;
      const at = from.attributes.position;
      const ix = from.index.array;
      /* a corner that is two in the shell, for its crease, is pushed out as
       * one here, or the line is open there */
      const key = (i) => `${Math.round(at.getX(i) * 500)},${Math.round(at.getY(i) * 500)},${Math.round(at.getZ(i) * 500)}`;
      const seen = new Map();
      const to = new Uint32Array(at.count);
      const pos = [];
      for (let i = 0; i < at.count; i += 1) {
        const k = key(i);
        let q = seen.get(k);
        if (q === undefined) {
          q = pos.length / 3;
          seen.set(k, q);
          pos.push(at.getX(i), at.getY(i), at.getZ(i));
        }
        to[i] = q;
      }
      const nor = new Float32Array(pos.length);
      const index = [];
      const corners = {};
      for (const [name, [first, count]] of Object.entries(from.userData.parts || {})) {
        corners[name] = Uint32Array.from(new Set(ix.subarray(first, first + count).map((i) => to[i])));
      }
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [to[ix[i]] * 3, to[ix[i + 1]] * 3, to[ix[i + 2]] * 3];
        const e = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
        const f = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
        const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        const l = Math.hypot(...n);
        if (l < 1e-9) {
          continue;
        }
        for (const v of [a, b, c]) {
          nor[v] += n[0] / l;
          nor[v + 1] += n[1] / l;
          nor[v + 2] += n[2] / l;
        }
        index.push(c / 3, b / 3, a / 3);
      }
      for (let i = 0; i < nor.length; i += 3) {
        const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
        for (let k = 0; k < 3; k += 1) {
          pos[i + k] += (nor[i + k] / l) * 0.02;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(index);
      g.boundingSphere = from.boundingSphere.clone();
      g.userData.corners = corners;
      this.pen = g;
      this.line = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x17131f, fog: false }));
      this.line.name = 'car line';
      this.line.matrixAutoUpdate = false;
      this.shell.add(this.line);
      if (this.dents) {
        this.line.geometry = this.dents.line(g);
      }
    } else if (!on && this.line) {
      this.line.removeFromParent();
      if (this.dents) {
        this.dents.line(null);
      }
      this.pen.dispose();
      this.pen = null;
      this.line.material.dispose();
      this.line = null;
    }
  }

  set visible(on) {
    this.root.visible = on;
  }

  get visible() {
    return this.root.visible;
  }

  dispose() {
    this.outline(false);
    if (this.dents) {
      this.dents.dispose();
      this.dents = null;
    }
    this.root.removeFromParent();
    this.map.dispose();
    this.material.dispose();
    /* The map's light keeps every material it was ever put on until the map
     * goes (src/maps/downhill/light.js), so what is kept of this one is let
     * go of its paint: two megabytes were left behind by every way in and out
     * of a drift car. */
    this.material.map = null;
    this.rims.dispose();
    this.rims.map = null;
    this.wheels.dispose();
    this.shade.geometry.dispose();
    this.shade.material.dispose();
    if (this.tube) {
      this.tube.geometry.dispose();
      this.tube.material.dispose();
    }
    if (this.beam) {
      this.beam.geometry.dispose();
      this.beam.material.dispose();
    }
    const under = BLOBS.get(this.under);
    under.use -= 1;
    if (under.use <= 0) {
      under.tex.dispose();
      BLOBS.delete(this.under);
    }
    this.shapes.use -= 1;
    if (this.shapes.use <= 0) {
      for (const b of Object.values(this.shapes.bits)) {
        letGo(b.geometry);
      }
      this.shapes.shell.dispose();
      this.shapes.wheel.dispose();
      if (this.shapes.quick) {
        this.shapes.quick.dispose();
      }
      if (this.shapes.belly) {
        this.shapes.belly.dispose();
      }
      if (this.shapes.far) {
        this.shapes.far.dispose();
      }
      SHAPES.delete(this.key);
    }
  }
}
