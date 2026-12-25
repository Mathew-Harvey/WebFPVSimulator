/*
 * night.js: what there is on a hill after sunset and not before (./hours.js).
 *
 *   flares     laid in the grass by the people at the tape, one to a group:
 *              a red light on the ground round it that is never quite still
 *   lamps      of whoever rides, seen from in front: a light coming down
 *              through the trees long before there is a bike to see
 *   fireflies  over the grass beside the track, coming and going, where
 *              there is grass: none in the town
 *   fireworks  over the finish for whoever comes down over the line, with the
 *              paper off the arch (./confetti.js)
 *
 * Three draws at the most, two of them only then and only when there is
 * something of it in the picture, and all of it worked out by the shaders from
 * a clock: nothing is sent in a run. It is made when an hour that has it is
 * first picked, on the set up page, and by day it is not there.
 *
 * Nothing of it is solid: a flare is as long as a hand.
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
import { pointAt } from './course.js';

/* Light on light, and what the pen reads in the picture's alpha left as it was
 * (../gtring/venuenight.js has the same, and why). */
const LIGHT = {
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  transparent: true, depthWrite: false,
};
/* How far apart two flares are at the least, and how far one's light goes. */
const APART = 26;
const POOL = 3.4;
/* A flare is never quite still. */
const FLICKER = '( 0.8 + 0.12 * sin( uT * 11.0 + aK * 2.4 ) + 0.08 * sin( uT * 23.0 + aK * 5.1 ) )';
/* A round of fireworks: how many, how long till the last is out, s. */
const SHELLS = 9;
const SHOW = 9;
/* As many riders' lamps as there is room for: they are drawn with the flares. */
const LAMPS = 8;
const HUES = [0xff5a4a, 0xffd34f, 0x7fd8ff, 0xff8fd0, 0x9cff9a, 0xfff2d8];

/* a small round dice of its own, so a hill has the same night every time */
const diceOf = (seed) => {
  let a = seed;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
};

/*
 * `people` stand at the tape ({ x, y, z }), `course` and `ground` are the
 * hill's, `grass` whether anything flies over it. Returns { group, on(b),
 * fire(now), bang (a call for each shell as it goes off, or null),
 * frame(now, lamps), stats(), dispose() }.
 */
export function buildNight({
  people, course, ground, grass, low,
}) {
  const group = new THREE.Group();
  group.name = 'night';
  group.visible = false;
  const uT = { value: 0 };
  const uTall = { value: 720 };
  const made = [];
  let works = null;
  let t0 = -Infinity;
  let went = 0;
  /* drawn for a few frames with nothing lit, so that its program is not made
   * at the finish */
  let warm = 4;
  const flares = [];
  let flame = null;

  const add = (o, g, m) => {
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    made.push(g, m);
    group.add(o);
    return o;
  };
  /* what is drawn as a spot is as big on every screen */
  const tall = (renderer) => {
    uTall.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
  };

  function layFlares() {
    for (const p of people) {
      if (flares.every((f) => (f.x - p.x) ** 2 + (f.z - p.z) ** 2 > APART * APART)) {
        /* at their feet, a step to the side of them */
        const x = p.x + 0.55;
        const z = p.z + 0.35;
        const y = ground.floor(x, z);
        if (Math.abs(y - p.y) < 0.5) {
          flares.push({ x, y, z });
        }
      }
    }
    if (flares.length) {
      layPools();
    }
    const each = (one, k) => new THREE.Float32BufferAttribute([...flares.flatMap(one), ...new Array(LAMPS * k).fill(0)], k);
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', each((f) => [f.x, f.y + 0.16, f.z], 3).setUsage(THREE.DynamicDrawUsage));
    g2.setAttribute('aK', each((f, k) => k, 1));
    /* which way it shines, and nothing for what shines every way */
    g2.setAttribute('aWay', each(() => [0, 0, 0], 3).setUsage(THREE.DynamicDrawUsage));
    g2.setDrawRange(0, flares.length);
    const m = new THREE.ShaderMaterial({
      name: 'flare',
      uniforms: { uT, uTall },
      vertexShader: `attribute float aK;
attribute vec3 aWay;
uniform float uT, uTall;
varying float vK;
varying float vLamp;
void main() {
  vLamp = step( 0.5, dot( aWay, aWay ) );
  vec3 to = normalize( cameraPosition - position );
  /* a lamp is as bright as it is looked into, and from behind it is not there */
  vK = mix( ${FLICKER}, smoothstep( 0.1, 0.8, dot( to, aWay ) ), vLamp );
  /* and it stands in front of the number plate and the cables */
  gl_Position = projectionMatrix * viewMatrix * vec4( position + 0.45 * vLamp * to, 1.0 );
  gl_PointSize = clamp( mix( 0.62, 1.5, vLamp ) * vK * uTall * projectionMatrix[ 1 ][ 1 ] / gl_Position.w, uTall / 130.0, uTall * 0.3 );
  if ( vK < 0.01 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
}`,
      fragmentShader: `varying float vK;
varying float vLamp;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = length( q );
  float s = sqrt( abs( q.x ) ) + sqrt( abs( q.y ) );
  float core = 1.0 - smoothstep( 0.2, 0.26, r * ( 1.0 + 0.5 * vLamp ) );
  float rays = 1.0 - smoothstep( 0.78, 0.94, s );
  vec3 c = mix( vec3( 1.0, 0.16, 0.1 ), vec3( 1.0, 0.78, 0.42 ), vLamp ) * ( 0.34 * ( 1.0 - smoothstep( 0.3, 0.98, r ) ) + 0.6 * rays ) + mix( vec3( 1.0, 0.8, 0.7 ), vec3( 1.0, 0.95, 0.82 ), vLamp ) * core;
  gl_FragColor = vec4( c * vK, 1.0 );
  #include <colorspace_fragment>
}`,
      ...LIGHT,
    });
    flame = add(new THREE.Points(g2, m), g2, m);
    flame.renderOrder = 7;
  }

  function layPools() {
    const pos = [];
    const at = [];
    const idx = [];
    const N = low ? 5 : 8;
    flares.forEach((f, k) => {
      const base = pos.length / 3;
      for (let j = 0; j <= N; j += 1) {
        for (let i = 0; i <= N; i += 1) {
          const a = (i / N) * 2 - 1;
          const b = (j / N) * 2 - 1;
          const [x, z] = [f.x + a * POOL, f.z + b * POOL];
          const y = ground.floor(x, z);
          /* down a wall or over an edge it is not on the ground any more */
          const off = Math.abs(y - f.y) > 2.2 ? 9 : 0;
          pos.push(x, y + 0.07, z);
          at.push(a + off, b, k);
          if (i && j) {
            const q = base + j * (N + 1) + i;
            idx.push(q, q - 1, q - N - 2, q, q - N - 2, q - N - 1);
          }
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
    g.setIndex(idx);
    const pool = new THREE.ShaderMaterial({
      name: 'flarePool',
      uniforms: { uT },
      vertexShader: `attribute vec3 aAt;
uniform float uT;
varying vec3 vAt;
void main() {
  float aK = aAt.z;
  vAt = vec3( aAt.xy, ${FLICKER} );
  gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
  /* past a hundred and twenty metres it is the flame alone */
  if ( distance( cameraPosition, position ) > 120.0 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
}`,
      fragmentShader: `varying vec3 vAt;
void main() {
  /* in two flats with a drawn edge, as a poster has a light */
  float r = length( vAt.xy ) / ( 0.86 + 0.14 * vAt.z );
  float a = 0.4 * ( 1.0 - smoothstep( 0.86, 0.97, r ) ) + 0.6 * ( 1.0 - smoothstep( 0.42, 0.52, r ) );
  gl_FragColor = vec4( vec3( 1.0, 0.1, 0.05 ) * a * ( 1.0 - 0.5 * r ) * vAt.z, 1.0 );
  #include <colorspace_fragment>
}`,
      side: THREE.DoubleSide,
      ...LIGHT,
    });
    add(new THREE.Mesh(g, pool), g, pool).renderOrder = 5;
  }

  function letFly() {
    const R = diceOf(7717);
    const pos = [];
    const own = [];
    const p = {};
    const every = low ? 1.9 : 0.8;
    for (let s = 20; s < course.length - 10; s += every * (0.6 + 0.8 * R())) {
      /* they keep to places: thick here and none for a while */
      if (Math.sin(s * 0.043) + Math.sin(s * 0.0171 + 2) > -0.5) {
        pointAt(course, s, p);
        const d = (R() < 0.5 ? -1 : 1) * (4 + 9 * R());
        const [x, z] = [p.x + p.hz * d, p.z - p.hx * d];
        const y = ground.floor(x, z);
        if (Math.abs(y - ground.floor(p.x, p.z)) < 5) {
          pos.push(x, y + 0.35 + 1.5 * R(), z);
          own.push(R(), R(), R());
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 3));
    const m = new THREE.ShaderMaterial({
      name: 'fireflies',
      uniforms: { uT, uTall },
      vertexShader: `attribute vec3 aOwn;
uniform float uT, uTall;
varying float vLit;
void main() {
  float t = uT * ( 0.5 + 0.5 * aOwn.x );
  vec3 p = position + vec3( sin( t * 0.7 + aOwn.y * 40.0 ), 0.4 * sin( t * 1.1 + aOwn.z * 30.0 ), cos( t * 0.6 + aOwn.x * 50.0 ) ) * vec3( 0.9, 1.0, 0.9 );
  /* a slow breath of light, and dark between */
  vLit = smoothstep( 0.1, 0.9, sin( t * 2.1 + aOwn.z * 60.0 ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
  float w = gl_Position.w;
  if ( vLit < 0.02 || w > 60.0 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
  vLit *= 1.0 - smoothstep( 35.0, 60.0, w );
  gl_PointSize = clamp( 0.2 * uTall * projectionMatrix[ 1 ][ 1 ] / w, uTall / 150.0, uTall / 24.0 );
}`,
      fragmentShader: `varying float vLit;
void main() {
  float r = length( gl_PointCoord * 2.0 - 1.0 );
  float a = 0.28 * ( 1.0 - smoothstep( 0.4, 1.0, r ) ) + 0.9 * ( 1.0 - smoothstep( 0.26, 0.36, r ) );
  gl_FragColor = vec4( vec3( 0.8, 1.0, 0.28 ) * a * vLit, 1.0 );
  #include <colorspace_fragment>
}`,
      ...LIGHT,
    });
    add(new THREE.Points(g, m), g, m).renderOrder = 7;
  }

  /* Each spark is on its own way from the start: up as one, and out as many.
   * aGo is which way it goes, aHue its colour, aAt where its shell goes up
   * from, and aWhen when that goes off, how high and how big. */
  function layFireworks() {
    const R = diceOf(40961);
    const end = pointAt(course, course.finishS, {});
    const foot = ground.floor(end.x, end.z);
    const n = low ? 60 : 150;
    const go = [];
    const hue = [];
    const at = [];
    const when = [];
    const c = new THREE.Color();
    for (let k = 0; k < SHELLS; k += 1) {
      /* some past the finish, where the rider is looking, and some up the
       * hill, where whoever looks back at them does */
      const on = (115 + 60 * R()) * (k === 1 || k > 5 ? 1 : (k % 2 ? -1 : 1));
      const side = (R() * 2 - 1) * 70;
      const x = end.x + end.hx * on + end.hz * side;
      const z = end.z + end.hz * on - end.hx * side;
      /* one at once, and then as they come, the last two together */
      const t = 0.45 + (k === SHELLS - 1 ? k - 1 : k) * 0.72 + (k ? 0.3 * R() : 0);
      const high = 26 + 24 * R();
      const big = 17 + 11 * R();
      const h1 = HUES[Math.floor(R() * HUES.length)];
      const h2 = HUES[Math.floor(R() * HUES.length)];
      for (let i = 0; i < n; i += 1) {
        /* evenly over a ball, and an inner one of the other colour */
        const v = 1 - (2 * (i + 0.5)) / n;
        const a = i * 2.39996;
        const w = Math.sqrt(1 - v * v);
        const inner = i % 3 === 0;
        const q = (inner ? 0.5 : 1) * (0.94 + 0.12 * R());
        go.push(Math.cos(a) * w * q, v * q, Math.sin(a) * w * q);
        c.setHex(inner ? h2 : h1);
        hue.push(c.r, c.g, c.b, R());
        at.push(x, foot, z);
        when.push(t, high, big);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('aGo', new THREE.Float32BufferAttribute(go, 3));
    g.setAttribute('aHue', new THREE.Float32BufferAttribute(hue, 4));
    g.setAttribute('aWhen', new THREE.Float32BufferAttribute(when, 3));
    const m = new THREE.ShaderMaterial({
      name: 'fireworks',
      uniforms: { uT: { value: 0 }, uTall },
      vertexShader: `attribute vec3 aGo, aWhen;
attribute vec4 aHue;
uniform float uT, uTall;
varying vec3 vHue;
void main() {
  float t = uT - aWhen.x;
  /* going up it is one spark, seen for the last second of it */
  float up = clamp( 1.0 + t, 0.0, 1.0 );
  vec3 p = position + vec3( 0.0, aWhen.y * ( 1.0 - ( 1.0 - up ) * ( 1.0 - up ) ), 0.0 );
  float lit = step( 0.0, 1.0 + t ) * ( t < 0.0 ? 0.03 : 1.0 );
  if ( t > 0.0 ) {
    /* thrown, and stopped by the air, and then it only falls */
    p += aGo * aWhen.z * ( 1.0 - exp( -2.6 * t ) ) - vec3( 0.0, 1.5 * t * t, 0.0 );
    lit = 1.0 - smoothstep( 1.1 + 0.8 * aHue.a, 1.5 + 0.9 * aHue.a, t );
    lit *= t > 1.0 ? 0.6 + 0.4 * sin( t * 34.0 + aHue.a * 40.0 ) : 1.0;
  }
  vHue = mix( aHue.rgb, vec3( 1.0 ), t > 0.0 ? 0.75 * exp( -5.0 * t ) : 0.6 ) * lit;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
  gl_PointSize = clamp( 1.15 * uTall * projectionMatrix[ 1 ][ 1 ] / gl_Position.w, uTall / 240.0, uTall / 40.0 );
  if ( lit < 0.004 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
}`,
      fragmentShader: `varying vec3 vHue;
void main() {
  float r = length( gl_PointCoord * 2.0 - 1.0 );
  gl_FragColor = vec4( vHue * ( 1.0 - smoothstep( 0.7, 0.95, r ) ), 1.0 );
  #include <colorspace_fragment>
}`,
      ...LIGHT,
    });
    works = add(new THREE.Points(g, m), g, m);
    works.renderOrder = 7;
    /* when each is heard: light is there at once, and sound a little later */
    works.userData.bangs = Array.from({ length: SHELLS }, (_, k) => when[k * n * 3] + 0.22);
  }

  /* Where the lamps are now: `lamps` is ./hours.js's. */
  function carry(lamps) {
    const { position, aWay } = flame.geometry.attributes;
    let n = flares.length;
    for (const l of lamps) {
      if (l.on && n < flares.length + LAMPS) {
        position.setXYZ(n, l.glass.x, l.glass.y, l.glass.z);
        aWay.setXYZ(n, l.hx, l.pose[5], l.hz);
        n += 1;
      }
    }
    flame.geometry.setDrawRange(0, n);
    for (const a of [position, aWay]) {
      a.clearUpdateRanges();
      a.addUpdateRange(flares.length * 3, LAMPS * 3);
      a.needsUpdate = true;
    }
  }

  return {
    group,
    /* somebody to tell when a shell goes off, how loud it is, 0 to 1 */
    bang: null,
    on(b, renderer) {
      if (b && !made.length) {
        layFlares();
        if (grass) {
          letFly();
        }
        layFireworks();
      }
      if (b) {
        tall(renderer);
      }
      group.visible = b;
    },
    fire(now) {
      if (group.visible && now - t0 > SHOW * 1000) {
        t0 = now;
        went = 0;
        works.visible = true;
      }
    },
    frame(now, lamps) {
      if (!group.visible) {
        return;
      }
      uT.value = (now / 1000) % 1000;
      if (lamps) {
        carry(lamps);
      }
      if (works.visible) {
        const t = (now - t0) / 1000;
        works.material.uniforms.uT.value = t;
        const { bangs } = works.userData;
        while (went < SHELLS && t < SHOW && t > bangs[went]) {
          went += 1;
          if (this.bang) {
            this.bang(went === SHELLS ? 1 : 0.6);
          }
        }
        if (!(t >= 0 && t < SHOW)) {
          warm -= 1;
          works.visible = warm > 0;
        }
      }
    },
    stats: () => ({ flares: flares.length, lamps: flame ? flame.geometry.drawRange.count - flares.length : 0, made: made.length / 2, on: group.visible, firing: Boolean(works && works.visible && group.visible) }),
    dispose() {
      made.forEach((o) => o.dispose());
      group.removeFromParent();
    },
  };
}
