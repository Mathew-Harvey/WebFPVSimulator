/*
 * fx.js: what a car leaves behind it: tyre smoke, sparks off a wall, flame
 * out of the pipe, and the black lines on the road.
 *
 * TWO DRAWS FOR ALL OF IT, whatever is burning. The smoke, the sparks and
 * the flame are one batch of quads, and a quad is written once, when it is
 * born: where it goes, how it grows, turns, thins and ends is worked out by
 * the vertex shader from its birth and the clock. So a cloud of three
 * hundred puffs costs the main thread the half dozen that were born this
 * frame. The black lines are a second batch, a strip a tyre, written the
 * same way.
 *
 * THE SMOKE IS DRAWN, as a comic draws it: one body of it, rolling out behind
 * the car and hanging there, with a lit crest, a shaded belly and an ink edge
 * round the whole of it. It is solid from its first moment to its last, and it
 * thins by getting small: smoke that was seen through was the car with its
 * bones showing. The light side takes the colour of the map's sun and the
 * shaded one of its sky. A puff the lens is about to go through is gone before
 * it gets there: driving the chase car is hard enough.
 *
 * ONE BODY, OUT OF PUFFS. A puff with a pen line of its own beside another
 * with one is popcorn, however many there are. So the pen is a second quad
 * behind the first, a little larger and a little further off: where two puffs
 * stand together the one's face is over the other's line, and only the edge
 * of all of them is left. And what is lit is by how high in the cloud a place
 * is, more than by where it is on its own puff. Low, which asks for few of
 * them (`most`), has no pen: one quad a puff and not two, and fewer puffs.
 *
 * IT IS NEVER DRAWN OVER THE CAR THAT IS DRIVEN. A chase lens is in the car's
 * own smoke, so whatever is between the two keeps under the line from the lens
 * to the car's sill: it runs back from the tyres along the lines they drew,
 * low at the car and opening toward the lens, and beside the car it stands as
 * high as it likes. The car and the bend ahead of it are clear.
 *
 *   new CarFx({ light, shade, ink, most, skids, rim })
 *     group               add to the scene
 *     smoke(x, y, z, vx, vz, much, tint)      a puff off a tyre
 *     sparks(x, y, z, vx, vz, n)              off a wall
 *     flame(x, y, z, vx, vz, size)            out of the pipe
 *     mark(key, x, y, z, rx, rz, wide, dark)  a tyre's line goes on to here
 *     lift(key)                               and stops
 *     from(slot, pose, body, dt, base)        all of the above, from a pose; slot 0 is
 *                                             the driver's own car
 *     clearOf(x, y, z, hx, hz, eye)           said before each frame by a lens behind a car
 *                                             somebody drives: where that car is, which way
 *                                             it points, and the lens, [x, y, z]
 *     frame(now)                              ms, the clock it is drawn at
 *     clear()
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
import { P } from './drawncar.js';

const VERT = /* glsl */ `
  attribute vec4 aBorn;   /* where, and when, s */
  attribute vec4 aGo;     /* its velocity, and how long it lives, s */
  attribute vec4 aLook;   /* half size at birth, how many times it grows, turn, kind: -1 another car's smoke, 0 this one's, 1 a spark, 2 a flame */
  attribute vec3 aTint;
  uniform float uNow;
  uniform float uSee;     /* how far the driver's own car is from their lens, m, or 0 */
  uniform vec3 uCar;      /* and where its middle is, and the way it points */
  uniform vec2 uWay;
  uniform vec3 uFill;
  uniform vec3 uShade;
  varying vec2 vUv;
  varying float vCut;
  varying float vAlpha;
  varying float vKind;
  varying float vRim;     /* 1 for the pen behind a puff */
  varying float vHigh;    /* how high in the cloud, 0 at the road */
  varying vec3 vFill;
  varying vec3 vDark;
  #include <fog_pars_vertex>
  void main() {
    float age = uNow - aBorn.w;
    float u = age / aGo.w;
    vec2 corner = position.xy;
    vKind = aLook.w;
    vRim = position.z;
    vHigh = 0.0;
    /* nothing but smoke has a pen behind it */
    if ( u < 0.0 || u >= 1.0 || ( vRim > 0.5 && aLook.w > 0.5 ) ) {
      gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
      return;
    }
    float open = 1.0 - ( 1.0 - u ) * ( 1.0 - u );
    vec3 at = aBorn.xyz;
    vec4 mvPosition;
    vUv = corner * 0.5 + 0.5;
    if ( aLook.w > 0.5 && aLook.w < 1.5 ) {
      /* a spark: a bright line along the way it flies, falling */
      at += aGo.xyz * age + vec3( 0.0, -4.9, 0.0 ) * age * age;
      at.y = max( at.y, aBorn.y - 0.32 );
      vec3 v = ( modelViewMatrix * vec4( aGo.xyz + vec3( 0.0, -9.8, 0.0 ) * age, 0.0 ) ).xyz;
      mvPosition = modelViewMatrix * vec4( at, 1.0 );
      vec2 d = normalize( v.xy + vec2( 1e-4 ) );
      mvPosition.xy += d * corner.x * ( aLook.x * 6.0 ) * ( 1.0 - u ) + vec2( -d.y, d.x ) * corner.y * aLook.x;
      vCut = 0.0;
      vAlpha = 1.0;
    } else {
      /* it leaves with its share of the car's speed and slows to a stop */
      float carried = aGo.w * ( u - 0.5 * u * u );
      /* it opens, and goes by getting small */
      float r = aLook.x * ( 1.0 + aLook.y * open ) * ( 1.0 - smoothstep( 0.5, 1.0, u ) );
      at += vec3( aGo.x, 0.0, aGo.z ) * carried;
      vec2 flat2 = vec2( 1.0 );
      float high = aGo.y * open + r * ( aLook.w > 1.5 ? 0.62 : 0.84 );
      mvPosition = modelViewMatrix * vec4( at.x, at.y + high, at.z, 1.0 );
      if ( uSee > 0.0 && aLook.w < 0.5 ) {
        vec3 own = ( modelViewMatrix * vec4( uCar, 1.0 ) ).xyz;
        vec3 up = ( modelViewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz;
        vec3 nose = ( modelViewMatrix * vec4( uWay.x, 0.0, uWay.y, 0.0 ) ).xyz * 2.3;
        vec3 door = ( modelViewMatrix * vec4( -uWay.y, 0.0, uWay.x, 0.0 ) ).xyz * 1.0;
        float far = -mvPosition.z;
        float see = max( 1.0, -own.z );
        /* the wedge from the lens that the car's four corners fill */
        vec2 A = own.xz + nose.xz + door.xz;
        vec2 B = own.xz + nose.xz - door.xz;
        vec2 C = own.xz - nose.xz + door.xz;
        vec2 D = own.xz - nose.xz - door.xz;
        vec4 deep = max( vec4( 0.6 ), -vec4( A.y, B.y, C.y, D.y ) );
        vec4 k = vec4( A.x, B.x, C.x, D.x ) / deep;
        float lo = min( min( k.x, k.y ), min( k.z, k.w ) ) * far;
        float hi = max( max( k.x, k.y ), max( k.z, k.w ) ) * far;
        if ( aLook.w < -0.5 ) {
          /* another car's smoke comes back over the bend and the car that is
           * being chased: small there, and out of the middle for longer */
          r *= 0.62;
          lo -= r * 0.94;
          hi += r * 0.94;
          float clear = mvPosition.x < 0.5 * ( lo + hi ) ? min( mvPosition.x, lo ) : max( mvPosition.x, hi );
          mvPosition.x = mix( mvPosition.x, clear, 1.0 - smoothstep( see + 4.5, see + 9.0, far ) );
        } else {
          /* the driver's own lies where the tyres left it, between the car and
           * the lens, and is not put aside: a slide's smoke all put aside is a
           * heap beside the car. It keeps low instead. Its top is under the
           * line from the lens to the car's sill, which is a hand's breadth at
           * the tyre and up to the waist near the lens, so it runs back from
           * the tyres and opens; and beside the car it is as high as it likes */
          vec4 sill = ( vec4( own.y - up.y * 0.34 ) + vec4( nose.y + door.y, nose.y - door.y, -nose.y + door.y, -nose.y - door.y ) ) / deep;
          float foot = min( min( sill.x, sill.y ), min( sill.z, sill.w ) ) * far;
          vec3 road = mvPosition.xyz - up * high;
          float room = max( 0.0, foot - road.y );
          float past = max( lo - road.x, road.x - hi );
          float free = smoothstep( see + 1.1, see + 2.4, far );
          /* a wisp at the tyre itself, or it begins in the middle of the road */
          float most = max( room * 0.56 + 0.07, past * 1.06 );
          float full = r;
          r = mix( min( r, max( 0.0, most ) ), r, free );
          float beside = max( free, smoothstep( 0.55, 1.0, past / max( 0.05, r * 0.94 ) ) );
          /* what it may not have in height it has in width, a low bank of it;
           * but not where it stands high beside the car, or it leans over it */
          flat2.x = 1.0 + 1.1 * ( 1.0 - r / max( full, 0.02 ) ) * ( 1.0 - beside );
          high = min( high, mix( max( 0.04, room - r + 0.05 ), high, beside ) );
          mvPosition.xyz = road + up * high;
        }
      }
      at.y += high;
      /* and small on its way to the lens, or the driver's camera is in it; and
       * from further off for whoever films from behind the car: a puff three
       * metres from the lens was one flat shape over all of the picture */
      r *= smoothstep( 0.5, uSee > 0.0 ? 1.7 : 8.0, -mvPosition.z - r );
      float a = aLook.z * ( 0.6 + 0.6 * u );
      float c = cos( a );
      float s = sin( a );
      vec2 out2 = vec2( c * corner.x - s * corner.y, s * corner.x + c * corner.y ) * flat2;
      vHigh = ( at.y - aBorn.y + out2.y * r ) / 2.6;
      if ( vRim > 0.5 ) {
        /* the pen: a little larger, and further off by most of the puff, so
         * that the one beside it is in front of it; and as large as it was, so
         * far off */
        float back = 0.35 + r * 0.8;
        float z = max( 0.5, -mvPosition.z );
        mvPosition.xy += out2 * ( r * 1.03 + 0.012 + 0.0022 * z );
        mvPosition.xy *= ( z + back ) / z;
        mvPosition.z -= back;
      } else {
        mvPosition.xy += out2 * r;
      }
      vCut = 0.1;
      vAlpha = r > 0.03 ? 1.0 : 0.0;
      /* one of the four clouds, by its turn */
      float pick = floor( fract( aLook.z * 7.31 ) * 4.0 );
      vUv = ( vUv * 0.94 + 0.03 + vec2( mod( pick, 2.0 ), floor( pick * 0.5 ) ) ) * 0.5;
    }
    /* no two of a heap quite as white as each other, so it is a heap */
    vFill = aLook.w > 0.5 ? aTint : uFill * aTint * ( 1.0 - 0.09 * fract( aLook.z * 3.7 ) );
    vDark = aLook.w > 0.5 ? aTint * vec3( 1.0, 0.45, 0.2 ) : uShade * aTint;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uInk;
  varying vec2 vUv;
  varying float vCut;
  varying float vAlpha;
  varying float vKind;
  varying float vRim;
  varying float vHigh;
  varying vec3 vFill;
  varying vec3 vDark;
  #include <fog_pars_fragment>
  void main() {
    vec3 col = vFill;
    float a = vAlpha;
    if ( vKind > 0.5 && vKind < 1.5 ) {
      vec2 q = vUv * 2.0 - 1.0;
      if ( abs( q.y ) > 1.0 - abs( q.x ) ) discard;
    } else {
      /* how deep in the cloud, how lit, and the pen */
      vec3 m = texture2D( uMap, vUv ).rgb;
      if ( m.r < vCut || a < 0.5 ) discard;
      if ( vRim > 0.5 ) {
        col = uInk;
      } else {
        /* the crest of the cloud is lit and its belly is not, with the lumps of
         * this puff in the line between them; a flame is its own light */
        float lit = vKind < 0.5 ? m.g * 0.5 + 0.12 + 0.62 * clamp( vHigh, 0.0, 0.8 ) : m.g;
        col = mix( vDark, vFill, smoothstep( 0.43, 0.49, lit ) );
        #ifdef EDGED
        /* and where there is no pen, its own shade round the edge of it: a
         * heap of them was one white shape with no smoke in it */
        if ( vKind < 0.5 && m.r < 0.27 ) col = vDark;
        #endif
      }
    }
    gl_FragColor = vec4( col, a );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/*
 * Four clouds on one sheet, as a hand would draw them: round lumps, each lit
 * from the upper left with its own crescent of shade, and a pen line where
 * one stands in front of another. Red is how deep in the cloud a point is,
 * which is what it is eaten away by, green how lit, blue the pen.
 */
function cloud() {
  const n = 128;
  const all = n * 2;
  const d = new Uint8Array(all * all * 4);
  const noise = (x, y) => 0.5 + 0.25 * Math.sin(x * 21 + 3 * Math.sin(y * 13)) + 0.25 * Math.sin(y * 24 + 3 * Math.sin(x * 11));
  for (let q = 0; q < 4; q += 1) {
    const L = [[0.48, 0.52, 0.3], [0.62, 0.42, 0.2]];
    const m = 7 + (q % 3);
    for (let i = 0; i < m; i += 1) {
      const a = (i / m) * Math.PI * 2 + q * 1.3;
      const r = 0.09 + 0.12 * Math.abs(Math.sin(i * 2.7 + q * 1.9));
      const o = 0.46 - r;
      L.push([0.5 + Math.cos(a) * o * 0.92, 0.5 + Math.sin(a) * o * 0.86, r + 0.02]);
    }
    const Z = L.map((l, i) => (i * 0.37 + q * 0.21) % 0.12);
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const u = (x + 0.5) / n;
        const v = (y + 0.5) / n;
        let top = -1;
        let next = -1;
        let lit = 0;
        let deep = 0;
        for (let i = 0; i < L.length; i += 1) {
          const [a, b, r] = L[i];
          const dx = (u - a) / r;
          const dy = (v - b) / r;
          const e = 1 - dx * dx - dy * dy;
          if (e <= 0) {
            continue;
          }
          const z = Math.sqrt(e) * r + Z[i];
          deep = Math.max(deep, Math.min(1, (1 - Math.sqrt(dx * dx + dy * dy)) * r * 5.2));
          if (z > top) {
            next = top;
            top = z;
            lit = -0.5 * dx + 0.72 * dy + 0.48 * Math.sqrt(e);
          } else if (z > next) {
            next = z;
          }
        }
        const i = ((y + (q > 1 ? n : 0)) * all + x + (q % 2 ? n : 0)) * 4;
        const out = Math.hypot(u - 0.5, v - 0.5) * 2;
        /* the middle goes last, and never evenly */
        const k = deep > 0 ? Math.min(1, deep * 1.6) * (0.62 + 0.38 * noise(u, v)) * (1 - 0.35 * out * out) + 0.06 : 0;
        d[i] = Math.round(255 * Math.min(1, k));
        d[i + 1] = Math.round(255 * Math.max(0, Math.min(1, lit * 0.62 + 0.36)));
        d[i + 2] = next > 0 && top - next < 0.007 ? 255 : 0;
        d[i + 3] = 255;
      }
    }
  }
  const t = new THREE.DataTexture(d, all, all, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const SKID_VERT = /* glsl */ `
  attribute float dark;
  varying float vDark;
  #include <fog_pars_vertex>
  void main() {
    vDark = dark;
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;
const SKID_FRAG = /* glsl */ `
  uniform vec3 uInk;
  varying float vDark;
  #include <fog_pars_fragment>
  void main() {
    gl_FragColor = vec4( uInk, vDark );
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const RIBS = 1400;
const rand = (() => {
  let s = 0x2f6e2b1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
})();

/* What tyre smoke is coloured, by day and by how much of the night it is in:
 * white in the sun, and after dark no brighter than what is round it. */
export function smokeIn(night = 0) {
  if (night > 0.4 && night <= 0.6) {
    /* under a stadium's lights at dusk: pale still, and mauve in its shade */
    return { light: 0xdccfe0, shade: 0x8a7eb2, ink: 0x2a2438 };
  }
  if (night > 1.5) {
    /* under a full moon, on a road with nothing else to light it: a cloud is
     * the brightest thing there is but the lamps */
    return { light: 0xb0bdec, shade: 0x6270b4, ink: 0x10132a };
  }
  return night > 0.6 ? { light: 0x565d86, shade: 0x2f3560, ink: 0x10132a } : { light: 0xf4efe6, shade: 0xaea4cc, ink: 0x2a2438 };
}

export class CarFx {
  constructor({
    light = 0xf6f1e8, shade = 0xb2a8cc, ink = 0x2a2438, most = 420, skids = true, rim = most > 240,
  } = {}) {
    this.most = most;
    /* how long between two puffs of a tyre at its worst, s: as many as are kept
     * for as long as they live, two cars' worth. The driver's own come closer
     * together: they are seen from close behind, where a gap between two is a
     * row of balls */
    this.apart = most > 240 ? 0.026 : 0.05;
    this.group = new THREE.Group();
    this.group.name = 'carFx';
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3));
    /* the face, and then the pen behind it, which the face has hidden most of */
    g.setIndex(rim ? [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7] : [0, 1, 2, 0, 2, 3]);
    const at = (n) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.born = at(4);
    this.go = at(4);
    this.look = at(4);
    this.tint = at(3);
    this.born.array.fill(-1e6);
    g.setAttribute('aBorn', this.born);
    g.setAttribute('aGo', this.go);
    g.setAttribute('aLook', this.look);
    g.setAttribute('aTint', this.tint);
    g.instanceCount = most;
    this.sends = [this.born, this.go, this.look, this.tint];
    this.map = cloud();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uMap: { value: this.map },
        uNow: { value: 0 },
        uSee: { value: 0 },
        uCar: { value: new THREE.Vector3() },
        uWay: { value: new THREE.Vector2(1, 0) },
        uFill: { value: new THREE.Color(light) },
        uShade: { value: new THREE.Color(shade) },
        uInk: { value: new THREE.Color(ink) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines: rim ? {} : { EDGED: 1 },
      fog: true,
      transparent: true,
      /* solid, so it stands in front of what it stands in front of, its own
       * puffs among them, and the ink that is drawn from depth goes round it
       * and not through it */
      depthWrite: true,
    });
    this.material.name = 'carFx';
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'carFx';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    /* what is new is sent until it has been drawn, not until it was asked
     * for: two frames of the game can go by for one of the screen. And only
     * what was sent is done with: a film's cars leave their smoke after
     * frame() and before the picture, and with everything called drawn there,
     * not one puff of theirs ever reached the card (the owner, 2026-12-24:
     * "there is no smoke from the drift cars tyres") */
    this.mesh.onAfterRender = () => {
      this.n -= this.sent;
      this.sent = 0;
    };
    this.group.add(this.mesh);
    this.next = 0;
    this.lo = 0;
    this.n = 0;
    this.sent = 0;
    this.now = 0;
    this.see = 0;
    this.until = -1;
    this.puffT = [];

    if (skids) {
      const s = new THREE.BufferGeometry();
      this.sPos = new THREE.BufferAttribute(new Float32Array(RIBS * 12), 3);
      this.sDark = new THREE.BufferAttribute(new Float32Array(RIBS * 4), 1);
      this.sPos.setUsage(THREE.DynamicDrawUsage);
      this.sDark.setUsage(THREE.DynamicDrawUsage);
      const ix = new Uint16Array(RIBS * 6);
      for (let i = 0; i < RIBS; i += 1) {
        const v = i * 4;
        ix.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
      }
      s.setAttribute('position', this.sPos);
      s.setAttribute('dark', this.sDark);
      s.setIndex(new THREE.BufferAttribute(ix, 1));
      this.sMat = new THREE.ShaderMaterial({
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uInk: { value: new THREE.Color(0x1c1822) } },
        vertexShader: SKID_VERT,
        fragmentShader: SKID_FRAG,
        fog: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        /* flat on the road, so one pass is both its sides */
        forceSinglePass: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      this.sMesh = new THREE.Mesh(s, this.sMat);
      this.sMesh.name = 'skids';
      this.sMesh.frustumCulled = false;
      this.sMesh.renderOrder = 0;
      this.sMesh.onAfterRender = () => {
        this.sN -= this.sSent;
        this.sSent = 0;
      };
      this.group.add(this.sMesh);
    }
    this.sNext = 0;
    this.sFrom = 0;
    this.sN = 0;
    this.sSent = 0;
    this.sAll = 0;
    if (this.sMesh) {
      this.sMesh.geometry.setDrawRange(0, 0);
    }
    this.ends = new Map();
  }

  /* One quad into the ring. */
  add(x, y, z, vx, vy, vz, life, size, grow, turn, kind, r, g, b) {
    const i = this.next;
    this.next = (i + 1) % this.most;
    this.n += 1;
    const t = this.now;
    /* one number at a time: a list for each of them is a hundred lists a
     * second for somebody to clear away in the middle of a slide */
    const B = this.born.array;
    const G = this.go.array;
    const L = this.look.array;
    const T = this.tint.array;
    const o = i * 4;
    B[o] = x;
    B[o + 1] = y;
    B[o + 2] = z;
    B[o + 3] = t;
    G[o] = vx;
    G[o + 1] = vy;
    G[o + 2] = vz;
    G[o + 3] = life;
    L[o] = size;
    L[o + 1] = grow;
    L[o + 2] = turn;
    L[o + 3] = kind;
    T[i * 3] = r;
    T[i * 3 + 1] = g;
    T[i * 3 + 2] = b;
    this.until = Math.max(this.until, t + life);
  }

  smoke(x, y, z, vx, vz, much, tint = null, other = false) {
    const h = rand();
    const life = 1.2 + 1.9 * much * (0.7 + 0.6 * h);
    /* a tyre that has only begun to let go gives a wisp and not a ball of
     * cloud on its own */
    /* a few big ones among the small, as much cloud between them as if they
     * were all the one size */
    const size = 0.74 + 0.62 * rand() ** 2;
    this.add(x, y, z, vx * 0.28 + (h - 0.5) * 1.8, 0.35 + 0.5 * h, vz * 0.28 + (rand() - 0.5) * 1.8, life,
      (0.22 + 0.34 * much) * size, 0.6 + 4.8 * much, (rand() - 0.5) * 3, other ? -1 : 0, tint ? tint.r : 1, tint ? tint.g : 1, tint ? tint.b : 1);
  }

  sparks(x, y, z, vx, vz, n) {
    for (let i = 0; i < n; i += 1) {
      this.add(x, y, z, vx * (0.3 + 0.5 * rand()) + (rand() - 0.5) * 5, 1 + 3.4 * rand(), vz * (0.3 + 0.5 * rand()) + (rand() - 0.5) * 5,
        0.25 + 0.35 * rand(), 0.02 + 0.014 * rand(), 0, 0, 1, 1, 0.55 + 0.35 * rand(), 0.16);
    }
  }

  flame(x, y, z, vx, vz, size) {
    this.add(x, y - size * 0.4, z, vx, 0, vz, 0.06 + 0.04 * rand(), size * 0.8, 0.7, rand() * 6, 2, 1, 0.72, 0.2);
    this.add(x, y - size * 0.3, z, vx, 0, vz, 0.05, size * 0.55, 0.6, rand() * 6, 2, 1, 0.97, 0.8);
  }

  mark(key, x, y, z, rx, rz, wide, dark) {
    if (!this.sMesh) {
      return;
    }
    let e = this.ends.get(key);
    if (!e) {
      e = {
        on: false, x: 0, y: 0, z: 0, ax: 0, az: 0, bx: 0, bz: 0, dark: 0,
      };
      this.ends.set(key, e);
    }
    const ax = x - rx * wide * 0.5;
    const az = z - rz * wide * 0.5;
    const bx = x + rx * wide * 0.5;
    const bz = z + rz * wide * 0.5;
    if (e.on) {
      const d = Math.hypot(x - e.x, z - e.z);
      if (d < 0.24) {
        return;
      }
      if (d < 4) {
        const i = this.sNext;
        this.sNext = (i + 1) % RIBS;
        this.sN += 1;
        this.sAll = Math.min(RIBS, this.sAll + 1);
        this.sPos.array.set([e.ax, e.y, e.az, e.bx, e.y, e.bz, ax, y, az, bx, y, bz], i * 12);
        this.sDark.array.set([e.dark, e.dark, dark, dark], i * 4);
      }
    }
    /* a line starts at nothing */
    e.dark = e.on ? dark : 0;
    e.on = true;
    e.x = x;
    e.y = y;
    e.z = z;
    e.ax = ax;
    e.az = az;
    e.bx = bx;
    e.bz = bz;
  }

  lift(key) {
    const e = this.ends.get(key);
    if (e) {
      e.on = false;
      e.dark = 0;
    }
  }

  /*
   * Everything a car leaves, from its pose `p`, once a frame of `dt`, s.
   * `slot` keeps one car's lines from another's. `y` is the road under it.
   */
  from(slot, p, body, dt, tint = null) {
    const hx = p[P.hx];
    const hz = p[P.hz];
    const vx = p[P.vx];
    const vz = p[P.vz];
    const y = p[P.y];
    const w = (body.wheel && body.wheel.width) || 0.25;
    /* the road under a wheel: the car's own middle's where it is flat, or a
     * line up a hill is in the air at one end */
    const under = (i, ax, side) => {
      const g = y + p[P.pitch] * ax - p[P.roll] * side + p[P.comp + i];
      return g - y > 0.03 || y - g > 0.03 ? g : y;
    };
    /* the wheels turn over on the way out of a bend too, and a car driving
     * straight in a cloud of its own hides both: that is a wisp, the cloud
     * is for a slide and for a burnout on the spot */
    const side0 = Math.min(1, Math.max(0, (Math.abs(p[P.slip]) - 0.06) / 0.28));
    const show = Math.max(side0, Math.min(1, Math.max(0, (7 - Math.abs(p[P.speed])) / 4)));
    for (let k = 0; k < 2; k += 1) {
      const much = p[k ? P.smokeR : P.smokeL] * (0.06 + 0.94 * show);
      const key = slot * 8 + k;
      const side = (k ? 1 : -1) * 0.785;
      const x = p[P.x] + hx * body.axleR - hz * side;
      const z = p[P.z] + hz * body.axleR + hx * side;
      if (!this.sMesh) {
        /* the cars that are filmed: no lines to draw or to lift */
      } else if (much > 0.02) {
        this.mark(key, x, under(2 + k, body.axleR, side) + 0.018, z, -hz, hx, w * 0.92, 0.2 + 0.42 * much);
      } else {
        this.lift(key);
      }
      let t = (this.puffT[key] || 0) - dt;
      if (much > 0.1) {
        /* as many as were due, each back where the wheel was: a slow screen
         * has the same cloud as a fast one */
        for (let i = 0; t <= 0 && i < 5; i += 1) {
          const back = Math.min(dt, -t);
          this.smoke(x - vx * back - hx * 0.25, y + 0.05, z - vz * back - hz * 0.25, vx - hx * 5 * much, vz - hz * 5 * much, much, tint, slot > 0);
          t += (slot ? Math.max(0.038, this.apart) : this.apart) + 0.05 * (1 - much);
        }
        t = Math.max(t, 0);
      } else {
        t = Math.max(t, 0);
      }
      this.puffT[key] = t;
    }
    if (!this.sMesh) {
      return;
    }
    if (p[P.smokeF] > 0.25) {
      for (let k = 0; k < 2; k += 1) {
        const side = (k ? 1 : -1) * 0.78;
        this.mark(slot * 8 + 2 + k, p[P.x] + hx * body.axleF - hz * side, under(k, body.axleF, side) + 0.016, p[P.z] + hz * body.axleF + hx * side, -hz, hx, w * 0.7, 0.2 * p[P.smokeF]);
      }
    } else {
      this.lift(slot * 8 + 2);
      this.lift(slot * 8 + 3);
    }
  }

  frame(nowMs) {
    const now = nowMs / 1000;
    this.material.uniforms.uNow.value = now;
    this.material.uniforms.uSee.value = this.see;
    this.see = 0;
    this.now = now;
    this.mesh.visible = this.until > now;
    /* nothing drawn, nothing sent: it all goes when there is */
    this.n = Math.min(this.n, this.most);
    if (this.n > 0 && this.mesh.visible) {
      this.sent = this.n;
      const all = this.n >= this.most;
      for (let q = 0; q < 4; q += 1) {
        const a = this.sends[q];
        const w = a.itemSize;
        a.clearUpdateRanges();
        if (!all) {
          const from = (this.next - this.n + this.most) % this.most;
          if (from + this.n <= this.most) {
            a.addUpdateRange(from * w, this.n * w);
          } else {
            a.addUpdateRange(from * w, (this.most - from) * w);
            a.addUpdateRange(0, (from + this.n - this.most) * w);
          }
        }
        a.needsUpdate = true;
      }
    }
    if (this.sN > 0) {
      this.sN = Math.min(this.sN, RIBS);
      this.sSent = this.sN;
      const all = this.sN >= RIBS;
      for (let q = 0; q < 2; q += 1) {
        const a = q ? this.sDark : this.sPos;
        const w = q ? 4 : 12;
        a.clearUpdateRanges();
        if (!all) {
          const from = (this.sNext - this.sN + RIBS) % RIBS;
          if (from + this.sN <= RIBS) {
            a.addUpdateRange(from * w, this.sN * w);
          } else {
            a.addUpdateRange(from * w, (RIBS - from) * w);
            a.addUpdateRange(0, (from + this.sN - RIBS) * w);
          }
        }
        a.needsUpdate = true;
      }
      this.sMesh.geometry.setDrawRange(0, this.sAll * 6);
    }
  }

  /* The air cleared; the road too, if asked. */
  clear(road = false) {
    this.born.array.fill(-1e6);
    this.n = this.most;
    this.sent = 0;
    this.until = -1;
    this.puffT.length = 0;
    for (const e of this.ends.values()) {
      e.on = false;
    }
    if (road && this.sMesh) {
      this.sDark.array.fill(0);
      this.sN = RIBS;
      this.sSent = 0;
    }
  }

  /* The car that is driven, seen from `eye`: nothing is drawn over it. */
  clearOf(x, y, z, hx, hz, eye) {
    const dx = x - eye[0];
    const dy = y + 0.6 - eye[1];
    const dz = z - eye[2];
    this.see = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const U = this.material.uniforms;
    U.uCar.value.set(x, y + 0.6, z);
    U.uWay.value.set(hx, hz);
  }

  dispose() {
    this.group.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.map.dispose();
    if (this.sMesh) {
      this.sMesh.geometry.dispose();
      this.sMat.dispose();
    }
  }
}
