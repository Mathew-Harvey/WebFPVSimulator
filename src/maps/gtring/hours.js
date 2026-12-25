/*
 * hours.js: what the light is at a circuit, picked in the garage, and the
 * cars' lamps when it has gone. Each circuit has an hour of its own
 * (../downhill/light.js, SKIES) and that is what it opens in; the others
 * here are made from it, the sun on the same side of the sky so that a
 * corner that is driven into the sun in the morning still is at dusk.
 *
 * NOTHING IS BUILT AGAIN for it. The lights, the sky, the air and the grade
 * are numbers the frame already reads, and the one thing that is drawn anew
 * is the map of the still shadows, once, behind the garage. By day the frame
 * is what it was, to the instruction: the lamps' few lines are put into the
 * pen's pass when the dark is picked and taken out when it is not.
 *
 * THE LAMPS are laid over the finished picture, in a pass that has it and
 * its depth. Every pixel knows from its depth where it is, and what is in a
 * car's beam is what it was, times the light: a tree comes up green, a board
 * by its own colours, and the road's white line is the brightest thing in
 * front of you, as it is. No lamp is a light in the scene, which would be a
 * turn of the loop on every pixel of everything.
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

/* How many cars' lamps there are at once, the nearest to the eye first. */
const LAMPS = { low: 2, medium: 3, high: 4 };
/* Past this a car's beam is too far off to look for, metres. */
const SEEN = 170;

/*
 * THE HOURS. `rise` is how high the sun stands, in degrees, for the ones
 * that say, and `disc` what is seen of it in the sky: the sun, the moon or, as
 * under cloud or a stadium's lights, nothing. `night` is how much of the light on a car is its own lamps', and
 * `beam` how bright that is, as the sky's light is.
 */
export const HOURS = ['own', 'midday', 'overcast', 'dusk', 'night'];
export const MADE = {
  midday: {
    rise: 58,
    disc: 'sun',
    sun: { color: 0xfff6e4, intensity: 3.5 },
    fill: { color: 0x9dbbf2, intensity: 0.95 },
    bounce: { color: 0xd6d2c8, intensity: 0.32 },
    hemi: { sky: 0xc6ddff, intensity: 1.5 },
    fog: 0xb6d0ec,
    sky: {
      top: 0x2a72cf, mid: 0x7ab8f0, haze: 0xd4e8f6, cloud: 0xffffff, cloudOpacity: 0.9, cloudShade: 0xb4c6e6, cloudShadeOpacity: 0.55,
    },
    hills: { far: 0xa4c2e4, near: 0x7fa0cc },
    grade: { shadowTint: 0xb8c4ea, lightTint: 0xfffcf2, saturation: 1.18, warmth: 0.01 },
    air: 0xfff4dc,
    night: 0,
    beam: 0,
  },
  overcast: {
    rise: 64,
    sun: { color: 0xeef2fa, intensity: 1.15 },
    fill: { color: 0xbcc8e2, intensity: 0.7 },
    bounce: { color: 0xb8bcc8, intensity: 0.25 },
    hemi: { sky: 0xdfe6f4, intensity: 2.5 },
    fog: 0xb9c3d2,
    sky: {
      top: 0x74849f, mid: 0x9fadc3, haze: 0xd3dae2, cloud: 0xe6ebf2, cloudOpacity: 0.94, cloudShade: 0x8f9bb2, cloudShadeOpacity: 0.7, streak: 0.62, heapShade: 0x9aa6bc,
    },
    hills: { far: 0xa9b5c8, near: 0x8896ae },
    grade: { shadowTint: 0xc2cae0, lightTint: 0xf6f8fc, saturation: 1.02, warmth: 0 },
    air: 0xd8dfe8,
    night: 0.35,
    beam: 0,
  },
  dusk: {
    rise: 13,
    disc: 'sun',
    sun: { color: 0xff9350, intensity: 2.7 },
    fill: { color: 0x6c7cd0, intensity: 0.8 },
    bounce: { color: 0x9a7098, intensity: 0.25 },
    hemi: { sky: 0x7c86cc, ground: 0x54486a, intensity: 0.95 },
    fog: 0x8278ae,
    sky: {
      top: 0x26327c, mid: 0x8468b2, haze: 0xff9c62, bands: 52, cloud: 0xff9e80, cloudOpacity: 0.85, cloudShade: 0x6c5c9c, cloudShadeOpacity: 0.7,
    },
    hills: { far: 0x7a6ea6, near: 0x51497e },
    grade: { shadowTint: 0x9890d0, lightTint: 0xffe8d0, saturation: 1.16, vignette: 0.22, warmth: 0.06 },
    air: 0xff8c52,
    night: 0.8,
    beam: 0.9,
  },
  /* A stadium at dusk with its own lights on, which no circuit is picked in
   * and one drift place always is (./venues.js). The key is the light poles',
   * so it stands high and is nearly white: a sun at thirteen degrees skims a
   * flat acre of tar, and leaves it dark in patches. */
  floodlit: {
    rise: 40,
    sun: { color: 0xffe0bc, intensity: 2.7 },
    fill: { color: 0x8f9ce0, intensity: 0.8 },
    bounce: { color: 0xa88aa8, intensity: 0.25 },
    hemi: { sky: 0x98a2dc, ground: 0x6c6488, intensity: 1.25 },
    fog: 0xb596b4,
    sky: {
      top: 0x233a86, mid: 0x7d78c0, haze: 0xffb176, bands: 52, cloud: 0xffb494, cloudOpacity: 0.85, cloudShade: 0x7d6cac, cloudShadeOpacity: 0.7,
    },
    hills: { far: 0x8a7cb0, near: 0x5f5790 },
    grade: { shadowTint: 0xb0aedc, lightTint: 0xfff2e2, saturation: 1.1, vignette: 0.2, warmth: 0.02 },
    air: 0xffa878,
    night: 0.55,
    beam: 0.7,
  },
  /* A mountain road on the night of a full moon, which one drift place always
   * is (./venues.js) and no circuit is picked in. A race goes round under its
   * own lamps with nine others; here there is one car to follow and a road
   * nobody has lit, so the moon does it: the tar is a dark blue and not a
   * black, the lines and the rails are nearly white, and the wood behind is a
   * tone paler than what stands before it. */
  moonlit: {
    rise: 47,
    sun: { color: 0xb4c8ff, intensity: 2.7 },
    fill: { color: 0x5a6cc0, intensity: 0.55 },
    bounce: { color: 0x565c8c, intensity: 0.2 },
    hemi: { sky: 0x6f84cc, ground: 0x3c4274, intensity: 1.5 },
    fog: 0x3a4c86,
    sky: {
      top: 0x0a1230, mid: 0x1c2f66, haze: 0x4f68ac, bands: 52, cloud: 0x5f76b4, cloudOpacity: 0.82, cloudShade: 0x243566, cloudShadeOpacity: 0.8,
    },
    hills: { far: 0x33478a, near: 0x1f2f62 },
    grade: { shadowTint: 0xb0b8ec, lightTint: 0xf2f5ff, saturation: 1.12, vignette: 0.2, warmth: 0 },
    air: 0x6c86cc,
    coat: 0xa6bcf4,
    night: 1,
    beam: 4,
  },
  night: {
    rise: 34,
    sun: { color: 0x9db4ff, intensity: 1.25 },
    fill: { color: 0x3c4c92, intensity: 0.3 },
    bounce: { color: 0x3a3f66, intensity: 0.1 },
    hemi: { sky: 0x4a5a98, ground: 0x2a2d54, intensity: 0.95 },
    fog: 0x1b2748,
    sky: {
      top: 0x060b20, mid: 0x122048, haze: 0x2f4078, bands: 52, cloud: 0x3d4f84, cloudOpacity: 0.8, cloudShade: 0x18244a, cloudShadeOpacity: 0.8,
    },
    hills: { far: 0x1a2750, near: 0x0f1936 },
    grade: { shadowTint: 0xa4ace6, lightTint: 0xf0f4ff, saturation: 1.12, vignette: 0.26, warmth: 0 },
    air: 0x4a5f9c,
    night: 1,
    beam: 2.6,
  },
};

/* The circuit's own sky, at `hour`. One whose own is late says `night` and
 * `beam` itself, and in `day` what the others are to have instead of its. */
export function hourOf(base, hour, made = MADE) {
  const w = made[hour];
  if (!w) {
    return { ...base, night: base.night || 0, beam: base.beam || 0 };
  }
  const day = base.day || {};
  const [x, , z] = base.sun.at;
  const flat = Math.sqrt(x * x + z * z) || 1;
  const up = Math.tan((w.rise * Math.PI) / 180);
  return {
    ...base,
    sun: { ...base.sun, ...w.sun, at: [(x / flat) * 60, up * 60, (z / flat) * 60] },
    fill: { ...base.fill, ...w.fill },
    bounce: { ...base.bounce, ...w.bounce },
    hemi: { ...base.hemi, ...day.hemi, ...w.hemi },
    fog: { ...base.fog, color: w.fog },
    sky: { ...base.sky, ...day.sky, ...w.sky },
    hills: w.hills,
    grade: { ...base.grade, ...day.grade, ...w.grade },
    air: w.air,
    coat: w.coat,
    night: w.night,
    beam: w.beam,
    disc: w.disc,
  };
}

const NEARER = (a, b) => a.far2 - b.far2;
const HEAD = 'varying vec2 vUv;';
const FETCH = /vec3 c = texture2D\( tDiffuse, ([^;]+?) \)\.rgb;/;
const INKED = 'gl_FragColor = vec4( mix( col, line, clamp( edge, 0.0, 1.0 ) ), 1.0 );';
const lines = (n) => `
    uniform sampler2D tGtDepth;
    uniform vec4 uGtView;
    uniform vec4 uGtLampP[ ${n} ];
    uniform vec3 uGtLampD[ ${n} ];
    uniform vec3 uGtLampS[ ${n} ];
    uniform vec3 uGtBeam;
    uniform float uGtNear;
    vec3 gtLit( vec3 c, vec2 uv ) {
      float gtD = texture2D( tGtDepth, uv ).x;
      float gtZ = uGtView.z * uGtView.w / ( uGtView.w - ( uGtView.w - uGtView.z ) * gtD );
      /* past the last of it there is nothing to ask, and nearer than uGtNear is
       * the inside of the car one sits in */
      if ( gtZ > 180.0 || gtZ < uGtNear ) return c;
      vec3 gtP = vec3( ( uv * 2.0 - 1.0 ) * uGtView.xy * gtZ, -gtZ );
      float gtL = 0.0;
      for ( int i = 0; i < ${n}; i ++ ) {
        vec3 v = gtP - uGtLampP[ i ].xyz;
        float d = dot( v, uGtLampD[ i ] );
        if ( uGtLampP[ i ].w > 0.0 && d > 0.0 ) {
          float s = abs( dot( v, uGtLampS[ i ] ) );
          float h = dot( v, cross( uGtLampS[ i ], uGtLampD[ i ] ) );
          /* wide and flat, with a top to it, and a long hot middle */
          vec2 e = vec2( s / ( 1.8 + 0.72 * d ), h / ( h > 0.0 ? 0.35 + 0.085 * d : 0.9 + 0.2 * d ) );
          vec2 q = vec2( s / ( 0.9 + 0.17 * d ), h / ( h > 0.0 ? 0.3 + 0.045 * d : 0.8 + 0.12 * d ) );
          /* an edge on the road, and none to the top of it: smoke drawn through
           * a hard one was cut in two along a ruler */
          vec2 soft = h > 0.0 ? vec2( 0.0 ) : vec2( 0.7, 0.66 );
          float a = 0.4 * ( 1.0 - smoothstep( soft.x, 1.0, dot( e, e ) ) ) + 0.6 * ( 1.0 - smoothstep( soft.y, 1.0, dot( q, q ) ) );
          float g = d / 60.0;
          gtL = max( gtL, a * smoothstep( 0.0, 1.4, d ) / ( 1.0 + g * g ) * uGtLampP[ i ].w );
        }
      }
      /* and never past white, whatever its colour: it is let up to it */
      vec3 x = c * uGtBeam * gtL;
      return c + x / ( 1.0 + 1.15 * max( x.r, max( x.g, x.b ) ) );
    }`;

/*
 * { map, light: ../downhill/light.js's, cars: ./cars.js's, tier, base: the
 * circuit's own sky, roots: what stands still and casts, windows:
 * the mesh ../downhill/windows.js made, made: other hours than MADE, where the
 * place has its own (../downhill/hours.js), inside: how near the lens is
 * the inside of what one drives, m }. Returns
 *   set(hour)       one of HOURS, or a place's own, now; whether it was another
 *   hour, sky       which it is, and what that is
 *   stand(...)      a lamp on the car in the garage
 *   frame(camera)   where the lamps are this frame
 */
export function hoursOf({
  map, light, cars, tier, base, roots, windows, made = MADE, inside = 1.9,
}) {
  const n = LAMPS[tier];
  /* Laid on before the pen, so a line stays a line. Low has no pen, and one
   * can be put away in the settings: then it is the grade that does it. */
  const post = map.post;
  const pen = post.ink.mat;
  const grade = post.grade.mat;
  const can = Boolean(post.rtScene && post.rtScene.depthTexture && FETCH.test(grade.fragmentShader) && grade.fragmentShader.includes(HEAD));
  const inks = tier !== 'low' && pen.fragmentShader.includes(INKED) && pen.fragmentShader.includes(HEAD);
  const u = {
    tGtDepth: { value: post.rtScene ? post.rtScene.depthTexture : null },
    uGtView: { value: new THREE.Vector4() },
    uGtLampP: { value: Array.from({ length: n }, () => new THREE.Vector4()) },
    uGtLampD: { value: Array.from({ length: n }, () => new THREE.Vector3(0, 0, -1)) },
    uGtLampS: { value: Array.from({ length: n }, () => new THREE.Vector3(1, 0, 0)) },
    uGtBeam: { value: new THREE.Vector3() },
    uGtNear: { value: 0 },
  };
  let day = null;
  const halo = post.glow ? post.glow.bright.uLamp.value : 0;
  const knee = post.glow ? post.glow.bright.uKnee.value : 0;
  let now = 'own';
  let T = hourOf(base, 'own');
  /* by day neither pass has a word of it */
  const lamps = (on) => {
    if (!can || on === Boolean(day)) {
      return;
    }
    if (on) {
      day = { pen: pen.fragmentShader, grade: grade.fragmentShader };
      const L = lines(n);
      Object.assign(grade.uniforms, u, { uGtHere: { value: inks ? 0 : 1 } });
      grade.fragmentShader = day.grade.replace(HEAD, `${HEAD}${L}\n    uniform float uGtHere;`).replace(FETCH, (line) => `${line}\n      if ( uGtHere > 0.5 ) c = gtLit( c, vUv );`);
      if (inks) {
        Object.assign(pen.uniforms, u);
        pen.fragmentShader = day.pen.replace(HEAD, `${HEAD}${L}`).replace(INKED, `col = gtLit( col, vUv );\n      ${INKED}`);
      }
    } else {
      pen.fragmentShader = day.pen;
      grade.fragmentShader = day.grade;
      day = null;
    }
    pen.needsUpdate = inks;
    grade.needsUpdate = true;
    /* A car is driven with a pen of its own, made from this one as it stood
     * when the seat was taken (flatPen in ../../render/comic.js). So the light
     * turned to night in the garage had no lamps in the pen that drew it, and
     * the road was dark: it is made again from what this one is now. */
    if (inks && post.lie && post.ink.quad.material === post.lie) {
      post.flatPen(true);
    }
  };
  /* a window says of itself whether there is a light on in it: four more on
   * what kind it is (../downhill/windows.js) */
  const panes = windows.geometry.attributes.dhSz;
  const kinds = panes.array.slice();
  const home = (on) => {
    for (let i = 2; i < kinds.length; i += 4) {
      panes.array[i] = kinds[i] + (on && kinds[i] % 8 < 4 ? 4 : 0);
    }
    panes.needsUpdate = true;
  };
  /* what is lit by itself, for the hour there is */
  const shine = () => {
    cars.relight(T);
    lamps(T.beam > 0);
    /* somebody is home, and on High what shines has a halo */
    home(T.beam > 0);
    if (post.glow) {
      post.glow.bright.uLamp.value = T.beam > 0 ? 0.7 * T.night : halo;
      post.glow.bright.uKnee.value = T.beam > 0 ? 0.62 : knee;
    }
    /* what is in a beam is as bright as this and that colour, whatever the
     * dark it is laid over: so over a blue night it is mostly red that has
     * to be added */
    const h = new THREE.Color(T.hemi.sky);
    const w = new THREE.Color(0xffeac4);
    const over = (a, b) => Math.min(60, (T.beam * a) / (b * T.hemi.intensity));
    u.uGtBeam.value.set(over(w.r, h.r), over(w.g, h.g), over(w.b, h.b));
  };
  const near = [];
  const stage = [0, 0, 0, 0, 0, 0];
  let stood = false;
  const v = new THREE.Vector3();
  /* a circuit whose own hour is a dark one opens with its lamps on, and
   * before the shaders are made, so none is made twice */
  if (T.beam > 0) {
    shine();
  }
  return {
    /* for a check, which draws a frame of it and reads it back */
    map,
    get hour() {
      return now;
    },
    get sky() {
      return T;
    },
    set(hour) {
      const to = made[hour] ? hour : 'own';
      if (to === now) {
        return false;
      }
      now = to;
      T = hourOf(base, now, made);
      map.relight(now === 'own' ? null : T);
      light.turn(T, roots, now === 'own' ? 'sun' : T.disc);
      shine();
      return true;
    },
    /* a lamp stood at x, y, z this frame, on what is at tx, ty, tz: the
     * garage's, asked for again every frame it is there */
    stand(x, y, z, tx, ty, tz) {
      stage[0] = x;
      stage[1] = y;
      stage[2] = z;
      stage[3] = tx;
      stage[4] = ty;
      stage[5] = tz;
      stood = true;
    },
    /* where the lamps are this frame, as the lens has them */
    frame(camera) {
      if (!day) {
        return;
      }
      if (inks) {
        grade.uniforms.uGtHere.value = post.enabled.ink ? 0 : 1;
      }
      const e = camera.matrixWorld.elements;
      const p = camera.projectionMatrix.elements;
      u.uGtView.value.set(1 / p[0], 1 / p[5], camera.near, camera.far);
      near.length = 0;
      for (const b of cars.bikes) {
        if (b.on) {
          const dx = b.x - e[12];
          const dz = b.z - e[14];
          b.far2 = dx * dx + dz * dz;
          if (b.far2 < SEEN * SEEN) {
            near.push(b);
          }
        }
      }
      near.sort(NEARER);
      /* only from inside a car is what is near the lens the car: for a lens low
       * over the road it is road, and unlit it was a straight dark band across
       * the foot of the picture */
      u.uGtNear.value = near.length && near[0].far2 < 2.9 ? inside : 0;
      const view = camera.matrixWorldInverse;
      for (let i = 0; i < n; i += 1) {
        const b = near[i];
        const P = u.uGtLampP.value[i];
        if (i === 0 && stood) {
          stood = false;
          v.set(stage[0], stage[1], stage[2]).applyMatrix4(view);
          P.set(v.x, v.y, v.z, 0.8);
          u.uGtLampD.value[0].set(stage[3] - stage[0], stage[4] - stage[1], stage[5] - stage[2]).normalize();
          u.uGtLampS.value[0].set(-u.uGtLampD.value[0].z, 0, u.uGtLampD.value[0].x).normalize().transformDirection(view);
          u.uGtLampD.value[0].transformDirection(view);
          continue;
        }
        if (!b) {
          P.w = 0;
          continue;
        }
        const nose = b.car.body.nose;
        /* a degree or two down, as they are set */
        const up = b.pose[5] - 0.012;
        const x = b.x + b.hx * nose;
        const y = b.y + 0.62 + b.pose[5] * nose;
        const z = b.z + b.hz * nose;
        v.set(x, y, z).applyMatrix4(view);
        /* it is let go of over the last few metres, not switched off */
        P.set(v.x, v.y, v.z, Math.min(1, (SEEN - Math.sqrt(b.far2)) / 40));
        u.uGtLampD.value[i].set(b.hx, up, b.hz).normalize().transformDirection(view);
        u.uGtLampS.value[i].set(-b.hz, 0, b.hx).transformDirection(view);
      }
    },
  };
}
