/*
 * roost.js: what a downhill tyre throws: clods, stones and wet off its
 * blocks, and the dust that hangs over the trail after it.
 *
 * TWO THINGS THAT BEHAVE NOTHING ALIKE. A clod is solid, small, a dozen at a
 * time, and flies: up off the back of the wheel and over, and is on the floor
 * within the second. Dust is a sheet of air with earth in it: it starts at
 * the tyre no bigger than a hand, opens as it slows, leans with whatever way
 * the bike was going and thins until the trail is seen through it. A round
 * puff with an edge to it is neither, and on rock it was a floating stone.
 *
 * ONE DRAW, WRITTEN ONCE. Every one of them is a quad that is filled in as it
 * is born: where it goes, how it opens and when it is gone are worked out in
 * the vertex shader from its birth and the clock, so a cloud costs the
 * processor nothing after the frame that made it.
 *
 * SEEN THROUGH, AND NOT SCRIBBLED ON. It writes no depth, so the pen would
 * draw the outline of everything behind it over the top; it takes the
 * picture's alpha down by as much as it hides instead, and the pen lifts for
 * that as it does for grass (../../car/veil.js says how).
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

const VERT = /* glsl */ `
  attribute vec4 aBorn;   /* where, and when, s */
  attribute vec4 aGo;     /* its velocity, and how long it lives, s */
  attribute vec4 aLook;   /* half size at birth, how many times it opens, turn, kind: under a half dust, the more the thinner, 1 a clod, 2 a drop */
  uniform float uNow;
  uniform vec4 uWho;     /* the rider who threw it, and 1 when there is one */
  #ifdef DH_FAR
  uniform mat4 uDhFarM;
  uniform highp sampler2DShadow uDhFarMap;
  #endif
  varying vec2 vAt;
  varying vec2 vUv;
  varying float vThin;
  varying float vKind;
  varying float vLit;
  varying float vHash;
  varying float vUp;
  varying float vSun;
  #include <fog_pars_vertex>
  void main() {
    vSun = 1.0;
    float age = uNow - aBorn.w;
    float u = age / aGo.w;
    if ( u < 0.0 || u >= 1.0 ) {
      gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
      return;
    }
    vKind = aLook.w;
    vHash = fract( aLook.z * 7.31 );
    vec2 corner = position.xy;
    vAt = corner;
    vec3 at = aBorn.xyz;
    float r = aLook.x;
    float a = aLook.z;
    /* in the shade of the woods it is as dark as the ground it is off: one
     * read of the map the hill has its own shade from, a corner */
    #ifdef DH_FAR
      vec3 c3 = ( uDhFarM * vec4( aBorn.xyz + vec3( 0.0, 0.3, 0.0 ), 1.0 ) ).xyz;
      vec2 e2 = abs( c3.xy - 0.5 );
      vSun = max( texture( uDhFarMap, c3 ), smoothstep( 0.47, 0.5, max( e2.x, e2.y ) ) );
    #endif
    vec4 mvPosition;
    if ( aLook.w > 0.5 ) {
      at += aGo.xyz * age;
      at.y -= 4.9 * age * age;
      a += age * ( 9.0 + 14.0 * vHash ) * ( vHash > 0.5 ? 1.0 : -1.0 );
      vLit = 0.5 + 0.5 * sin( a * 1.7 );
      r *= 1.0 - smoothstep( 0.86, 1.0, u );
      mvPosition = modelViewMatrix * vec4( at, 1.0 );
      vec2 turn = vec2( cos( a ), sin( a ) );
      vec2 off = vec2( turn.x * corner.x - turn.y * corner.y, turn.y * corner.x + turn.x * corner.y );
      if ( aLook.w > 1.5 ) {
        /* a drop is drawn out along the way it flies */
        vec3 v = ( modelViewMatrix * vec4( aGo.xyz - vec3( 0.0, 9.8 * age, 0.0 ), 0.0 ) ).xyz;
        vec2 d = normalize( v.xy + vec2( 1e-4 ) );
        off = d * corner.x * 2.6 + vec2( -d.y, d.x ) * corner.y * 0.7;
      }
      mvPosition.xy += off * r;
      vUp = 1.0;
      vThin = r > 0.0 ? smoothstep( 0.35, 0.8, -mvPosition.z ) : 0.0;
      vUv = corner;
    } else {
      /* it leaves with its share of the wheel's speed and the air stops it */
      float gone = ( 1.0 - exp( -age * 2.6 ) ) / 2.6;
      float open = 1.0 - exp( -age * 2.2 );
      r *= 1.0 + aLook.y * open;
      at += aGo.xyz * gone;
      at.y += r * 0.72;
      mvPosition = modelViewMatrix * vec4( at, 1.0 );
      float c = cos( a * 0.35 );
      float s = sin( a * 0.35 );
      vec2 off = vec2( c * corner.x - s * corner.y, s * corner.x + c * corner.y ) * vec2( r * 1.25, r );
      mvPosition.xy += off;
      /* over where it left the ground: it lies on that, and is not cut by it */
      vUp = ( at.y + off.y - aBorn.y ) / max( 0.3, r );
      vThin = smoothstep( 0.0, 0.08, u ) * ( 1.0 - u ) * ( 1.0 - u * 0.4 ) * smoothstep( 0.9, 3.0, -mvPosition.z ) * ( 1.0 - 2.0 * aLook.w );
      /* and it is a veil and not a wall where it lies between the lens and
       * the rider: how near its middle comes to the line from one to the
       * other, for its size, on the lens's side of them */
      vec3 who = ( viewMatrix * vec4( uWho.xyz, 1.0 ) ).xyz;
      vec3 mid = mvPosition.xyz - vec3( off, 0.0 );
      float along = dot( mid, who ) / max( dot( who, who ), 0.01 );
      float hides = uWho.w * smoothstep( 0.0, 0.15, along ) * ( 1.0 - smoothstep( 0.94, 1.04, along ) ) * ( 1.0 - smoothstep( r * 0.6 + 0.3, r * 1.2 + 0.7, length( mid - who * along ) ) );
      vThin *= 1.0 - 0.72 * hides;
      vLit = corner.y;
      vUv = ( corner * 0.5 + 0.5 ) * 0.5 + 0.5 * vec2( step( 0.5, vHash ), step( 0.5, fract( vHash * 2.0 ) ) );
    }
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uFill;
  uniform vec3 uShade;
  uniform vec3 uClod;
  uniform float uThick;
  varying vec2 vAt;
  varying vec2 vUv;
  varying float vThin;
  varying float vKind;
  varying float vLit;
  varying float vHash;
  varying float vUp;
  varying float vSun;
  #include <fog_pars_fragment>
  void main() {
    vec3 col;
    float a;
    if ( vKind > 0.5 ) {
      if ( vThin < 0.5 ) discard;
      /* a lump with its corners off, no two alike */
      float n = vKind > 1.5 ? dot( vAt, vAt ) : max( max( abs( vAt.x ), abs( vAt.y ) * ( 1.1 + 0.5 * vHash ) ), ( abs( vAt.x + vAt.y * ( vHash - 0.5 ) ) + abs( vAt.y ) ) * 0.74 );
      if ( n > 0.96 ) discard;
      col = uClod * ( vAt.y + ( vLit - 0.5 ) * 0.8 > 0.05 ? 1.35 : 0.68 );
      if ( vKind > 1.5 ) col = mix( col, vec3( 0.9, 0.94, 1.0 ), 0.45 );
      a = 1.0;
    } else {
      vec4 m = texture2D( uMap, vUv );
      /* it frays as it thins, from the edge in */
      a = smoothstep( 0.0, 0.6 - 0.42 * vThin, m.r - 0.36 * ( 1.0 - vThin ) ) * vThin * uThick * smoothstep( 0.0, 0.7, vUp + 0.3 * ( m.g - 0.5 ) );
      if ( a < 0.01 ) discard;
      col = mix( uShade, uFill, smoothstep( 0.4, 0.62, m.g ) );
    }
    col *= mix( vec3( 0.4, 0.42, 0.54 ), vec3( 1.0 ), vSun );
    gl_FragColor = vec4( col, a );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/*
 * Four pieces of dust on one sheet, drawn the way a page draws it: a heap of
 * round billows, the near ones before the far, each lit on its shoulder and
 * dark under it, their edge a row of scallops. Red is how thick it is, which
 * is what it frays by, and green how lit.
 */
const soft = (t) => (t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t)));
function blown(n) {
  const all = n * 2;
  const d = new Uint8Array(all * all * 4);
  let s = 977;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let q = 0; q < 4; q += 1) {
    const balls = [];
    for (let i = 0; i < 15; i += 1) {
      const r = 0.2 + 0.24 * rnd();
      const a = rnd() * Math.PI * 2;
      const out = Math.sqrt(rnd()) * (0.92 - r);
      /* a heap: wide at its foot */
      balls.push([Math.cos(a) * out, Math.sin(a) * out * 0.82 - 0.06, r]);
    }
    /* the high ones are behind */
    balls.sort((m, o) => m[1] - o[1]);
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const dx = ((x + 0.5) / n - 0.5) * 2;
        const dy = ((y + 0.5) / n - 0.5) * 2;
        let k = 0;
        let lit = 0.5;
        let shown = false;
        for (const [bx, by, r] of balls) {
          const u = (dx - bx) / r;
          const v = (dy - by) / r;
          const f = u * u + v * v;
          if (f < 1) {
            const up = Math.sqrt(1 - f);
            k += up * r * 1.5;
            if (!shown) {
              /* the light is over its left shoulder, and none of it gets in
               * under the next one */
              lit = 0.5 + 0.42 * (v * 0.8 - u * 0.36) + 0.2 * (up - 0.55) + dy * 0.2;
              shown = true;
            }
          }
        }
        const far = Math.sqrt(dx * dx + dy * dy);
        const i = ((y + (q > 1 ? n : 0)) * all + x + (q % 2 ? n : 0)) * 4;
        d[i] = Math.round(255 * Math.min(1, k) * soft((1 - far) / 0.12) * soft((dy + 0.92) / 0.4));
        d[i + 1] = Math.round(255 * Math.max(0, Math.min(1, lit)));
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

export class Roost {
  constructor({
    max = 420, fill = 0xe2c8a6, shade = 0xb8956e, clod = 0x6b4a30, thick = 0.62, fine = true,
  } = {}) {
    this.max = max;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.born = at('aBorn');
    this.goes = at('aGo');
    this.look = at('aLook');
    this.born.array.fill(-1e6);
    g.instanceCount = max;
    this.map = blown(fine ? 128 : 64);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uMap: { value: this.map },
        uNow: { value: 0 },
        uWho: { value: new THREE.Vector4() },
        uThick: { value: thick },
        uFill: { value: new THREE.Color(fill) },
        uShade: { value: new THREE.Color(shade) },
        uClod: { value: new THREE.Color(clod) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      fog: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.material.name = 'roost';
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'roost';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.next = 0;
    this.until = -1;
    this.epoch = null;
  }

  /* The hill's own light (./light.js), for the shade the dust hangs in. */
  lit(u) {
    if (u.uDhFarMap.value) {
      this.material.uniforms.uDhFarM = u.uDhFarM;
      this.material.uniforms.uDhFarMap = u.uDhFarMap;
      this.material.defines.DH_FAR = '';
      this.material.needsUpdate = true;
    }
  }

  /* One of them, born at clock t, ms. */
  put(t, x, y, z, vx, vy, vz, life, size, open, turn, kind) {
    /* the clock's own beginning: seconds since the page's is too many for a
     * float to count the frames of */
    if (this.epoch === null) {
      this.epoch = t - 1000;
    }
    const i = this.next;
    this.next = (i + 1) % this.max;
    const s = (t - this.epoch) / 1000;
    this.born.array.set([x, y, z, s], i * 4);
    this.goes.array.set([vx, vy, vz, life], i * 4);
    this.look.array.set([size, open, turn, kind], i * 4);
    this.born.needsUpdate = true;
    this.goes.needsUpdate = true;
    this.look.needsUpdate = true;
    this.until = Math.max(this.until, s + life);
  }

  /* `who` { x, y, z } is the rider it is not to hide. */
  draw(now, who) {
    if (this.epoch === null) {
      return;
    }
    const s = (now - this.epoch) / 1000;
    this.material.uniforms.uNow.value = s;
    if (who) {
      this.material.uniforms.uWho.value.set(who.x, who.y + 1.05, who.z, 1);
    }
    this.mesh.visible = s < this.until;
    if (!this.mesh.visible && s > 600) {
      this.epoch = null;
      this.until = -1;
    }
  }

  clear() {
    this.born.array.fill(-1e6);
    this.born.needsUpdate = true;
    this.until = -1;
    this.epoch = null;
    this.mesh.visible = false;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.map.dispose();
  }
}
