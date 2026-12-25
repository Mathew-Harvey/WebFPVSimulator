/*
 * paint.js: the picture a car's shell wears (./body.js ATLAS), and the
 * material that lights it.
 *
 * THE PICTURE is drawn by hand, in metres, view by view: a flat colour, the
 * livery over it, then what a comic's colourist would lay on that whatever
 * the light does, a darker lower flank, a light line along the shoulder, and
 * last the pen, bold on the panel gaps, bolder round the glass and the lamps.
 * No hatching and no noise: it is flat colour and good lines.
 *
 * WHAT A THING IS MADE OF rides in the picture's alpha, so a whole car is one
 * draw: SHINE below. The material reads it and gives paint and glass what
 * makes a car look like a car, the sky in its top faces with a hard edge at
 * the horizon, the sun as one hard mark, and a rim of sky light round the
 * outline; lamps glow by their own numbers, and a brake disc by its heat.
 * It is arithmetic on what the toon shader has already worked out: no pass,
 * no reflection map, no second texture.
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
import { cel } from '../maps/city/vendored/core/toon.js';
import { ATLAS, FLATS, linesOf } from './body.js';

/* What a mark is made of, as the picture's alpha. */
export const SHINE = {
  disc: 0.3, tail: 0.4, lamp: 0.48, matte: 0.6, paint: 0.8, glass: 1,
};

export const INK = '#17131f';

/* Two paints run together, `t` of the second, as an eye does it. */
export function mixed(a, b, t) {
  const f = (k) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t);
  return `rgb(${f(16)},${f(8)},${f(0)})`;
}

/* A colour string from a hex and a share of black, or of white. */
export function shade(hex, k) {
  const c = new THREE.Color(hex);
  const t = k < 0 ? 0 : 1;
  const a = Math.abs(k);
  const f = (v) => Math.round(255 * Math.min(1, Math.max(0, v + (t - v) * a)));
  /* in the picture's own space, where a hand would mix it */
  c.convertLinearToSRGB();
  return `rgb(${f(c.r)},${f(c.g)},${f(c.b)})`;
}

export class Painter {
  constructor(w = 2048) {
    this.w = w;
    this.h = w / 2;
    const make = () => {
      const c = document.createElement('canvas');
      c.width = this.w;
      c.height = this.h;
      return c.getContext('2d', { willReadFrequently: true });
    };
    this.c = make();
    this.m = make();
    this.kind = 'paint';
    this.fillAll(INK, 'matte');
  }

  fillAll(colour, kind) {
    for (const g of [this.c, this.m]) {
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    this.c.fillStyle = colour;
    this.c.fillRect(0, 0, this.w, this.h);
    this.m.fillStyle = this.grey(kind);
    this.m.fillRect(0, 0, this.w, this.h);
  }

  grey(kind) {
    const v = Math.round(255 * SHINE[kind]);
    return `rgb(${v},${v},${v})`;
  }

  /* From here on, metres on this view, and nothing past its edges. A view of
   * the car's by its name, or one of a sheet of another kind's own. */
  view(name) {
    const V = typeof name === 'string' ? ATLAS[name] : name;
    this.at = V;
    const px = V.x * this.w;
    const py = V.y * this.h;
    const pw = V.w * this.w;
    const ph = V.h * this.h;
    const sx = pw / (V.u1 - V.u0);
    const sy = -ph / (V.v1 - V.v0);
    this.sx = sx;
    this.sy = sy;
    for (const g of [this.c, this.m]) {
      g.restore();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.save();
      g.beginPath();
      g.rect(px, py, pw, ph);
      g.clip();
      g.setTransform(sx, 0, 0, sy, px - V.u0 * sx, py + ph - V.v0 * sy);
      g.lineJoin = 'round';
      g.lineCap = 'round';
    }
    return this;
  }

  path(g, P, close) {
    g.beginPath();
    if (typeof P === 'function') {
      P(g);
      return;
    }
    P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    if (close) {
      g.closePath();
    }
  }

  /* A filled shape: points in metres, or a function that walks the path.
   * `kind` null leaves what it is made of as it was. */
  fill(P, colour, kind = 'paint', alpha = 1) {
    this.path(this.c, P, true);
    this.c.globalAlpha = alpha;
    this.c.fillStyle = colour;
    this.c.fill();
    this.c.globalAlpha = 1;
    if (kind) {
      this.path(this.m, P, true);
      this.m.fillStyle = this.grey(kind);
      this.m.fill();
    }
  }

  line(P, width, colour = INK, kind = 'matte', close = false) {
    this.path(this.c, P, close);
    this.c.lineWidth = width;
    this.c.strokeStyle = colour;
    this.c.stroke();
    if (kind) {
      this.path(this.m, P, close);
      this.m.lineWidth = width;
      this.m.strokeStyle = this.grey(kind);
      this.m.stroke();
    }
  }

  rect(x0, y0, x1, y1, colour, kind = 'paint', alpha = 1) {
    this.fill([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], colour, kind, alpha);
  }

  disc(x, y, r, colour, kind = 'paint') {
    this.fill((g) => g.arc(x, y, r, 0, Math.PI * 2), colour, kind);
  }

  ring(x, y, r, width, colour = INK, kind = 'matte') {
    this.line((g) => g.arc(x, y, r, 0, Math.PI * 2), width, colour, kind);
  }

  /* Words, `size` metres high, the right way round on every view. `ink`
   * puts a line round them. `turn` is in the reader's own frame. */
  text(str, x, y, size, colour, {
    ink = 0, align = 'center', skew = -0.18, turn = 0, font = 'Arial Black, Arial, sans-serif', wide = 1, kind = null,
  } = {}) {
    for (const [g, mask] of [[this.c, false], [this.m, true]]) {
      if (mask && !kind) {
        continue;
      }
      g.save();
      g.translate(x, y);
      /* undo the view's mirror and its up */
      g.scale(Math.sign(this.sx), Math.sign(this.sy));
      g.rotate(turn);
      g.transform(1, 0, skew, 1, 0, 0);
      g.scale(size / 100 * wide, size / 100);
      g.font = `900 100px ${font}`;
      g.textAlign = align;
      g.textBaseline = 'middle';
      if (ink) {
        g.lineWidth = (ink * 200) / size;
        g.strokeStyle = mask ? this.grey(kind) : INK;
        g.strokeText(str, 0, 0);
      }
      g.fillStyle = mask ? this.grey(kind) : colour;
      g.fillText(str, 0, 0);
      g.restore();
    }
  }

  flats(paints) {
    const V = ATLAS.flat;
    for (const g of [this.c, this.m]) {
      g.restore();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.save();
    }
    FLATS.forEach((name, i) => {
      const [colour, kind] = paints[name] || [INK, 'matte'];
      const x = (V.x + (V.w * i) / FLATS.length) * this.w;
      const y = V.y * this.h;
      const w = (V.w / FLATS.length) * this.w;
      const h = V.h * this.h;
      this.c.fillStyle = colour;
      this.c.fillRect(x, y, w + 1, h);
      this.m.fillStyle = this.grey(kind);
      this.m.fillRect(x, y, w + 1, h);
    });
  }

  texture(anisotropy = 4) {
    const a = this.c.getImageData(0, 0, this.w, this.h);
    const b = this.m.getImageData(0, 0, this.w, this.h).data;
    const d = a.data;
    const out = new Uint8Array(d.length);
    /* top row last: a data texture's first row is its bottom */
    const row = this.w * 4;
    for (let y = 0; y < this.h; y += 1) {
      const from = y * row;
      const to = (this.h - 1 - y) * row;
      for (let i = 0; i < row; i += 4) {
        out[to + i] = d[from + i];
        out[to + i + 1] = d[from + i + 1];
        out[to + i + 2] = d[from + i + 2];
        out[to + i + 3] = b[from + i];
      }
    }
    const t = new THREE.DataTexture(out, this.w, this.h, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    this.c.canvas.width = 0;
    this.m.canvas.width = 0;
    return t;
  }
}

/*
 * The whole picture of a profile in a livery. `art`, the profile's own
 * drawing, is { side, top, front, back }, each called with (P, B, L, f) once
 * the base is down; the livery's { side, top, front, back } go under it.
 */
export function paintCar(B, L, size = 2048) {
  const P = new Painter(size);
  const f = linesOf(B);
  const X = [];
  for (let x = B.tail - 0.05; x <= B.nose + 0.05; x += 0.05) {
    X.push(x);
  }
  const dark = shade(L.body, -0.3);
  const deep = shade(L.body, -0.55);
  const light = shade(L.body, 0.42);
  const art = B.art;
  for (const view of ['right', 'left']) {
    P.view(view);
    P.rect(-2.5, 0, 2.5, 1.6, shade(L.body, 0));
    if (L.side) {
      L.side(P, B, L, f, view === 'right' ? 1 : -1);
    }
    /* the turn under the flank, and the light along the top of it */
    const crease = (x) => f.sill(x) + (f.belt(x) - f.sill(x)) * (B.crease ?? 0.68);
    P.fill([...X.map((x) => [x, crease(x) - 0.012]), [2.5, 0], [-2.5, 0]], INK, null, 0.2);
    P.fill([...X.map((x) => [x, f.sill(x) + 0.115]), [2.5, 0], [-2.5, 0]], INK, null, 0.26);
    P.line(X.map((x) => [x, crease(x) + 0.012]), 0.014, light, null);
    P.line(X.map((x) => [x, f.belt(x) - 0.026]), 0.017, light, null);
    art.side(P, B, L, f, view === 'right' ? 1 : -1, { dark, deep, light });
  }
  P.view('top');
  P.rect(-2.5, -1.1, 2.5, 1.1, shade(L.body, 0));
  if (L.top) {
    L.top(P, B, L, f);
  }
  art.top(P, B, L, f, { dark, deep, light });
  for (const view of ['front', 'rear']) {
    P.view(view);
    P.rect(-1.1, 0, 1.1, 1, shade(L.body, 0));
    if (L[view]) {
      L[view](P, B, L, f);
    }
    P.rect(-1.1, 0, 1.1, 0.42, INK, null, 0.2);
    art[view](P, B, L, f, { dark, deep, light });
  }
  P.flats({
    ink: [INK, 'matte'],
    dark: ['#25212f', 'matte'],
    soot: ['#6b5a5e', 'matte'],
    carbon: ['#332f3f', 'paint'],
    metal: ['#a9a7b4', 'paint'],
    steel: ['#d8d6dd', 'paint'],
    body: [shade(L.body, 0), 'paint'],
    trim: [shade(L.trim ?? 0x2b2735, 0), 'paint'],
    accent: [shade(L.accent, 0), 'paint'],
    red: ['#d6382f', 'paint'],
    glass: ['#22304f', 'glass'],
    white: ['#f6f1e4', 'paint'],
    lamp: ['#fff4d2', 'lamp'],
    tan: ['#caa27a', 'matte'],
    gold: [shade(L.wheel ?? 0xd9a441, 0), 'paint'],
    rubber: ['#322e3a', 'matte'],
    brake: ['#77727f', 'disc'],
    /* the inside: what faces the sun, and what is over the head */
    flock: ['#736a7e', 'matte'],
    cloth: ['#5c5369', 'matte'],
    /* a slick that has been driven on: paler than its walls, so it is round */
    tread: ['#5d5565', 'matte'],
    /* what a dash's screen and the lamps outside leave along an edge, day or
     * night: lit by itself, so a cabin after dark has a shape */
    glow: ['#54749c', 'lamp'],
    warm: ['#8a6248', 'lamp'],
    /* spokes going round too fast to be told from what is behind them */
    spun: [mixed(L.wheel ?? 0xd9a441, 0x25212f, 0.42), 'paint'],
    spin: [mixed(L.wheel ?? 0xd9a441, 0x25212f, 0.68), 'paint'],
  });
  return P.texture();
}

/*
 * The material. uBrake 0 to 1 lights the tail lamps, uHot 0 to 1 the discs,
 * uNight lifts the lamps after dark. `sky` and `low` are what paint sees over
 * and under the horizon, from the map's own time of day. `shared` is the
 * uniforms of another of these, for a second one that is lit as the first is.
 */
export function carMaterial(map, {
  sky = 0xcfe4f2, low = 0x6a6478, sun = 0xfff2d8, tint = 0x5d5488, night = 0, cheap = false, name = 'car',
} = {}, shared = null) {
  const m = cel({
    color: 0xffffff, map, bands: 3, tint, cache: false,
  });
  m.name = name;
  const u = shared || {
    uBrake: { value: 0 },
    uHot: { value: 0 },
    uNight: { value: night },
    uCarSky: { value: new THREE.Color(sky) },
    uCarLow: { value: new THREE.Color(low) },
    uCarSun: { value: new THREE.Color(sun) },
  };
  const was = m.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  m.onBeforeCompile = function carPaint(shader, r) {
    if (user) {
      user.call(this, shader, r);
    }
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uBrake;
        uniform float uHot;
        uniform float uNight;
        uniform vec3 uCarSky;
        uniform vec3 uCarLow;
        uniform vec3 uCarSun;`)
      .replace('#include <opaque_fragment>', `{
        float kind = diffuseColor.a;
        vec3 base = diffuseColor.rgb;
        if ( kind < 0.54 ) {
          if ( kind < 0.35 ) {
            outgoingLight = mix( outgoingLight, vec3( 1.0, 0.36, 0.1 ), clamp( uHot, 0.0, 1.0 ) );
          } else if ( kind < 0.44 ) {
            outgoingLight = base * ( 0.62 + 0.38 * uNight + 0.9 * uBrake ) + vec3( 0.5, 0.06, 0.03 ) * uBrake;
          } else {
            outgoingLight = max( outgoingLight, base * ( 0.86 + 0.3 * uNight ) );
          }
        } else {
          /* at dusk the shade is nearly black, and a car in it is a hole:
           * it is given back a little of the sky */
          outgoingLight += base * mix( uCarSky, vec3( 1.0 ), 0.45 ) * uNight * 0.36 * ( 0.7 + 0.3 * normal.y );
          float shine = smoothstep( 0.66, 0.8, kind );
          float glass = smoothstep( 0.86, 0.98, kind );
          vec3 V = normalize( vViewPosition );
          vec3 N = normalize( normal );
          vec3 up = viewMatrix[ 1 ].xyz;
          vec3 R = reflect( -V, N );
          float f = 1.0 - max( dot( N, V ), 0.0 );
          f *= f;
          float h = dot( R, up );
          /* the world in the paint: ground, a bright line where they meet,
           * and the sky, each with an edge */
          float over = smoothstep( 0.02, 0.05, h );
          float line = over * ( 1.0 - smoothstep( 0.2, 0.24, h ) );
          /* in its own colour, or a red car under a blue sky is a pink one:
           * glass gives the sky back as it is, and so does white */
          vec3 seen = mix( uCarLow, uCarSky, over ) * ( 0.3 + 0.75 * max( base, vec3( glass ) ) );
          float k = shine * ( 0.1 + 0.5 * f ) * mix( 0.5, 1.0, over ) + glass * 0.1 * over;
          outgoingLight = mix( outgoingLight, seen, clamp( k, 0.0, 0.72 ) );
          outgoingLight += seen * line * shine * ( 0.1 + 0.16 * f );
          #if NUM_DIR_LIGHTS > 0
            vec3 H = normalize( directionalLights[ 0 ].direction + V );
            float s = smoothstep( 0.989, 0.993, dot( N, H ) );
            outgoingLight = mix( outgoingLight, uCarSun, s * shine * ( 0.55 - 0.35 * glass ) );
          #endif
          ${cheap ? '' : `/* a rim, on the side the sky is */
          float rim = smoothstep( 0.46, 0.62, f ) * smoothstep( -0.1, 0.5, dot( N, up ) + 0.3 );
          outgoingLight += uCarSky * rim * 0.2;`}
        }
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `carPaint:${cheap ? 0 : 1}`;
  m.userData.car = u;
  m.userData.cheap = cheap;
  return m;
}
