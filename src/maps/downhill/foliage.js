/*
 * foliage.js: what a tree of these hills is drawn with, and its shapes.
 *
 * A BOUGH IS A PICTURE OF A BOUGH. Before this it was a flat blade with a
 * pen round it, and a wood of them read as folded paper. Now the needles and
 * the leaves are drawn once, by hand as it were, into a texture with holes in
 * it, and hung on a few bent cards: the edge of a tree against the sky is
 * leaves, and it costs no more corners than the blades did.
 *
 *   A CONIFER is whorls of boughs, each a card folded down its spine and
 *   hanging at its sides, longest low down and reaching up at the top.
 *   A BROAD LEAFED one is lobes of leaf on the ends of its branches. Each
 *   tuft in a lobe turns to face the eye and is lit as part of the crown, so
 *   it is round from anywhere and no tuft is ever seen edge on.
 *   FAR OFF each is one card that turns to the eye, a drawing of the whole
 *   tree, lit across as if it were round: two triangles.
 *
 * The pen that outlines everything else here lifts at a leaf (GRASS_CODE,
 * ./light.js): the drawing has its own ink in it, under each spray.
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
import { AIR, GRASS_CODE } from './light.js';

const S = 512;
const TAU = Math.PI * 2;
export const LAYER = {
  spray: 0, leaf: 1, maple: 2, firs: 3, crowns: 4, hang: 5, bark: 6,
};
/* How many whole trees there are side by side in `firs` and in `crowns`. */
const FIRS = 3;
const CROWNS = 2;
/* How far up each of the three conifers its boughs start. */
const FIR_FROM = [0.03, 0.3, 0.24];

/* ------------------------------------------------------------------ */
/* The drawings                                                        */
/* ------------------------------------------------------------------ */

/* Red is the paint's tone, nought ink and one the brightest it goes; what is
 * not drawn on is a hole. */
class Hand {
  constructor(g, seed) {
    this.g = g;
    this.s = seed >>> 0;
  }

  r(a = 1, b = null) {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0;
    const u = this.s / 4294967296;
    return b === null ? u * a : a + u * (b - a);
  }

  tone(v) {
    const q = Math.round(Math.max(0, Math.min(1, v)) * 255);
    this.g.fillStyle = `rgb(${q},0,0)`;
    this.g.strokeStyle = this.g.fillStyle;
  }

  /*
   * A FROND: a sprig of needles from (x, y) out along `a`, `len` long and
   * `w` to each side, its two edges cut into teeth that lie forward. Ink
   * under it, its own tone, and a lit half along the upper side.
   */
  frond(x, y, a, len, w, v, teeth = 8) {
    const { g } = this;
    const c = Math.cos(a);
    const s = Math.sin(a);
    /* which of its sides is up the page */
    const up = c >= 0 ? -1 : 1;
    const bow = this.r(-0.1, 0.1) * len;
    const P = (t, q) => {
      const b = bow * Math.sin(t * Math.PI);
      return [x + c * t * len - s * (q + b), y + s * t * len + c * (q + b)];
    };
    const side = (sign, k, from, to) => {
      const out = [];
      for (let i = 0; i <= teeth; i += 1) {
        const t = from + (to - from) * (i / teeth);
        const wide = w * k * Math.min(1, 0.45 + t * 2.2) * (1 - t) ** 0.6 * (0.82 + 0.36 * this.r());
        out.push(P(Math.min(1, t + 0.09), sign * wide), P(t + 0.05, sign * wide * 0.5));
      }
      return out;
    };
    const shape = (pts) => {
      g.beginPath();
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.fill();
    };
    const whole = [P(0, 0), ...side(up, 1, 0, 0.94), P(1.04, 0), ...side(-up, 1, 0, 0.94).reverse()];
    /* the ink: the same shape, a little lower down the page */
    this.tone(0);
    g.save();
    g.translate(0, Math.max(2.2, w * 0.16));
    shape(whole);
    g.restore();
    this.tone(v);
    shape(whole);
    this.tone(v + 0.24);
    shape([P(0.06, 0), ...side(up, 0.74, 0.08, 0.86), P(0.95, 0)]);
  }

  /* One leaf: pointed at both ends, half of it turned to the light. */
  leaf(x, y, a, len, w, v, ink = 2) {
    const { g } = this;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const P = (t, q) => [x + c * t * len - s * q, y + s * t * len + c * q];
    const half = (sign, k) => {
      g.quadraticCurveTo(...P(0.42, sign * w * k * 1.9), ...P(1, 0));
    };
    const path = (k) => {
      g.beginPath();
      g.moveTo(...P(0, 0));
      half(1, k);
      g.quadraticCurveTo(...P(0.42, -w * k * 1.9), ...P(0, 0));
    };
    this.tone(0.02);
    g.lineWidth = ink * 2;
    g.lineJoin = 'round';
    path(1);
    g.stroke();
    g.fill();
    this.tone(v);
    path(1);
    g.fill();
    this.tone(v + 0.2);
    g.beginPath();
    g.moveTo(...P(0.04, 0));
    g.quadraticCurveTo(...P(0.42, (c >= 0 ? -1 : 1) * w * 1.6), ...P(0.96, 0));
    g.closePath();
    g.fill();
  }

  /* A maple's: five points round a middle. */
  star(x, y, a, r, v, ink = 2) {
    const { g } = this;
    const reach = [1, 0.36, 0.86, 0.34, 0.6, 0.2, 0.6, 0.34, 0.86, 0.36];
    const path = () => {
      g.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const t = a + (i / 10) * TAU;
        const q = r * reach[i];
        g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q);
      }
      g.closePath();
    };
    this.tone(0.02);
    g.lineWidth = ink * 2;
    g.lineJoin = 'round';
    path();
    g.stroke();
    this.tone(v);
    g.fill();
    this.tone(v + 0.2);
    g.beginPath();
    g.moveTo(x, y);
    for (const i of [9, 0, 1, 2]) {
      const t = a + (i / 10) * TAU;
      g.lineTo(x + Math.cos(t) * r * reach[i] * 0.86, y + Math.sin(t) * r * reach[i] * 0.86);
    }
    g.closePath();
    g.fill();
  }
}

/* A bough from above: its root at the foot of the page, its tip at the top. */
function drawSpray(h) {
  const { g } = h;
  const at = (t) => [S / 2 + Math.sin(t * 2.6) * 10, S - 6 - t * (S - 40)];
  const reach = (t) => 226 * Math.min(1, 0.5 + t * 2.2) * (1 - t) ** 0.72 + 12;
  /* the ones underneath first, dark, then the ones on top of them */
  for (const [n, k, v, w] of [[14, 1.02, 0.18, 17], [16, 0.92, 0.42, 14]]) {
    for (let i = 0; i < n; i += 1) {
      const t = 0.02 + 0.9 * ((i + (v < 0.3 ? 0.5 : 0)) / n);
      for (const s of h.r() < 0.5 ? [-1, 1] : [1, -1]) {
        const [x, y] = at(t);
        const l = reach(t) * k * h.r(0.84, 1.08);
        const a = -Math.PI / 2 + s * h.r(0.86, 1.08) * (1 - t * 0.35);
        h.frond(x, y, a, l, w * (1 - t * 0.4), v + h.r(-0.07, 0.09), 9);
        if (v > 0.3 && l > 90) {
          /* a side sprig off the longer ones */
          const q = h.r(0.35, 0.55);
          h.frond(x + Math.cos(a) * l * q, y + Math.sin(a) * l * q, a - s * 0.62, l * 0.46, w * 0.62, v + 0.08, 6);
        }
      }
    }
  }
  h.tone(0.1);
  g.lineWidth = 5;
  g.beginPath();
  for (let i = 0; i <= 10; i += 1) {
    g.lineTo(...at(i / 11));
  }
  g.stroke();
  h.frond(...at(0.8), -Math.PI / 2, 118, 20, 0.52, 8);
}

/* A tuft of leaves: what hangs on the end of a branch. Not one round of them
 * pointing out from a middle, which reads as a pom-pom, but nine or ten
 * sprigs, each lying its own way and drooping, dark under itself and light on
 * top: so a crown is masses of light and shade with leaves for an edge. */
function drawTuft(h, maple) {
  const sprigs = [];
  for (let i = 0; i < 11; i += 1) {
    const a = i * 2.39996 + h.r(-0.5, 0.5);
    const r = Math.sqrt((i + 0.35) / 11) * h.r(104, 146);
    sprigs.push([S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r * 0.86 - 14, h.r(54, 82), h.r(-0.9, 0.9), h.r(-0.05, 0.06)]);
  }
  /* what is behind all of them, only seen between */
  for (let i = 0; i < 46; i += 1) {
    const a = i * 2.39996;
    const r = Math.sqrt((i + 0.5) / 46) * 168;
    const x = S / 2 + Math.cos(a) * r;
    const y = S / 2 + Math.sin(a) * r * 0.9;
    if (maple) {
      h.star(x, y, h.r(TAU), h.r(28, 38), 0.13, 1.6);
    } else {
      h.leaf(x, y, h.r(0.2, 2.9), h.r(44, 62), 12, 0.13, 1.6);
    }
  }
  /* the low ones first: each lies over the one under it */
  sprigs.sort((a, b) => b[1] - a[1]);
  for (const [x, y, r, lean, tone] of sprigs) {
    for (const [n, k, v, up] of [[17, 1.12, 0.2, -0.2], [14, 0.92, 0.38, 0.06], [9, 0.62, 0.58, 0.4]]) {
      for (let i = 0; i < n; i += 1) {
        const a = i * 2.39996 + h.r(1);
        const d = Math.sqrt((i + 0.5) / n) * k * r;
        const px = x + Math.cos(a) * d * 1.2;
        const py = y + Math.sin(a) * d * 0.8 - up * r * 0.7;
        const t = v + tone + h.r(-0.05, 0.07);
        if (maple) {
          h.star(px, py, Math.PI / 2 + lean + h.r(-0.8, 0.8), h.r(20, 31), t, v < 0.3 ? 2.4 : 0.9);
        } else {
          /* the leaves of one sprig lie together: down, and its own way */
          const turn = Math.PI / 2 - lean * 0.9 - Math.cos(a) * 0.62 + h.r(-0.3, 0.3);
          const l = h.r(32, 50);
          h.leaf(px - Math.cos(turn) * l * 0.4, py - Math.sin(turn) * l * 0.4, turn, l, l * 0.21, t, v < 0.3 ? 2.4 : 0.9);
        }
      }
    }
  }
}

/* A conifer's bough that points at the eye: its twigs fall away to both sides
 * of it and hang, the near ones over the far ones. */
function drawHang(h) {
  for (const [n, y0, k, v, w] of [[23, 0.1, 1, 0.12, 19], [20, 0.19, 0.86, 0.3, 17], [16, 0.3, 0.68, 0.48, 15]]) {
    const order = Array.from({ length: n }, (_, i) => -1 + (2 * (i + h.r(0.15, 0.85))) / n).sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const q of order) {
      const a = Math.PI / 2 - q * 1.34;
      const l = S * 0.5 * k * (0.86 + 0.16 * Math.abs(q)) * h.r(0.62, 1.14);
      const x = S / 2 + q * S * 0.09;
      const y = S * y0 + Math.abs(q) * 10;
      const t = v + 0.1 * (1 - Math.abs(q)) + h.r(-0.07, 0.09);
      h.frond(x, y, a, l, w, t, 9);
      if (l > 130) {
        const e = h.r(0.4, 0.62);
        h.frond(x + Math.cos(a) * l * e, y + Math.sin(a) * l * e, a + (q > 0 ? 0.6 : -0.6), l * 0.42, w * 0.6, t + 0.07, 6);
      }
    }
  }
}

/* Whole conifers in a row, as they are from the side: one with boughs to the
 * ground, one out of a wood with a bare stem, and a thin old one. The stem
 * below the boughs is the card's own, in bark. Each is drawn FIR_WIDE of its
 * third of the page to a side. */
const FIR_WIDE = 0.46;
function drawFirs(h) {
  const { g } = h;
  const W = S / FIRS;
  for (let k = 0; k < FIRS; k += 1) {
    const x = W * (k + 0.5);
    const from = FIR_FROM[k];
    const wide = FIR_WIDE * W;
    const Y = (u) => S - 2 - u * (S - 8);
    h.tone(0.06);
    g.beginPath();
    g.moveTo(x - wide * 0.5, Y(from + 0.05));
    g.lineTo(x, Y(0.96));
    g.lineTo(x + wide * 0.5, Y(from + 0.05));
    g.fill();
    const tiers = [21, 17, 15][k];
    /* the low ones first, and each tier hangs over the one below it */
    for (let i = 0; i < tiers; i += 1) {
      const u = i / tiers;
      const y = Y(from + 0.03 + (0.96 - from) * u);
      const r = wide * (1 - u) ** 0.76 * h.r(0.74, 1.04) * (u < 0.1 ? 0.84 : 1) + 5;
      const n = Math.max(4, Math.round(13 * (1 - 0.55 * u)));
      const order = Array.from({ length: n }, (_, q) => -1 + (2 * (q + h.r(0.15, 0.85))) / n).sort((a, b) => Math.abs(b) - Math.abs(a));
      for (const q of order) {
        /* out to a side, or toward the eye, where it hangs and is short */
        const l = r * (0.5 + 0.5 * Math.abs(q)) * h.r(0.86, 1.14);
        const lie = (1 - Math.abs(q)) * 1.15 + 0.5 - 0.6 * u;
        const a = q >= 0 ? lie : Math.PI - lie;
        h.frond(x + q * r * 0.12, y, a, l, Math.max(4.4, l * 0.2), 0.2 + 0.16 * u + 0.18 * (1 - Math.abs(q)) + h.r(-0.1, 0.12), 5);
      }
    }
    h.frond(x, Y(0.94), -Math.PI / 2, S * 0.052, 4, 0.5, 4);
  }
}

/* Broad leafed ones, two to the page: a dozen rounds of leaves, dark in the
 * middle of the tree and under it and light on top. */
function drawCrowns(h) {
  const W = S / CROWNS;
  for (let k = 0; k < CROWNS; k += 1) {
    const x = W * (k + 0.5);
    const lobes = [];
    const n = 13;
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.39996 + k * 1.9;
      const d = Math.sqrt((i + 0.4) / n);
      lobes.push([x + Math.cos(a) * W * 0.33 * d, S * 0.33 + Math.sin(a) * S * 0.225 * d, W * h.r(0.125, 0.165)]);
    }
    lobes.sort((a, b) => b[1] - a[1]);
    for (const [lx, ly, r] of lobes) {
      /* how high in the tree it is, and so how light */
      const up = 0.24 - 0.5 * (ly / S - 0.1);
      for (const [m, q, v] of [[90, 1.1, 0.08], [80, 0.98, 0.26], [52, 0.74, 0.44]]) {
        for (let i = 0; i < m; i += 1) {
          const a = i * 2.39996 + h.r(1);
          const d = Math.sqrt((i + 0.5) / m) * q * r;
          const turn = Math.atan2(Math.sin(a) + 0.5, Math.cos(a)) + h.r(-0.6, 0.6);
          h.leaf(lx + Math.cos(a) * d, ly + Math.sin(a) * d * 0.86 - (v - 0.3) * r * 0.6, turn, h.r(8, 13), 2.6, v + up * (0.4 + v) + h.r(-0.08, 0.1), 0.6);
        }
      }
    }
  }
}

/* Bark: long plates, lit down one edge, with ink in the splits. It goes
 * round and up without a seam. */
function drawBark(h) {
  const { g } = h;
  h.tone(0.4);
  g.fillRect(0, 0, S, S);
  const again = (fn) => {
    for (const dx of [-S, 0, S]) {
      for (const dy of [-S, 0, S]) {
        g.save();
        g.translate(dx, dy);
        fn();
        g.restore();
      }
    }
  };
  for (let i = 0; i < 96; i += 1) {
    const x = h.r(S);
    const y = h.r(S);
    const w = h.r(16, 44);
    const l = h.r(70, 190);
    const v = h.r(0.3, 0.56);
    const j = Array.from({ length: 8 }, () => h.r(-5, 5));
    const plate = (dx, k) => {
      g.beginPath();
      g.moveTo(x + dx + j[0], y - l / 2);
      g.lineTo(x + dx + w * k * 0.5 + j[1], y - l * 0.36);
      g.lineTo(x + dx + w * k * 0.5 + j[2], y + l * 0.1);
      g.lineTo(x + dx + w * k * 0.4 + j[3], y + l * 0.4);
      g.lineTo(x + dx + j[4], y + l / 2);
      g.lineTo(x + dx - w * k * 0.5 + j[5], y + l * 0.3);
      g.lineTo(x + dx - w * k * 0.5 + j[6], y - l * 0.1);
      g.lineTo(x + dx - w * k * 0.4 + j[7], y - l * 0.4);
      g.closePath();
      g.fill();
    };
    again(() => {
      h.tone(0.06);
      plate(2.5, 1.12);
      h.tone(v);
      plate(0, 1);
      h.tone(v + 0.16);
      plate(-w * 0.2, 0.42);
    });
  }
}

const DRAWN = [drawSpray, (h) => drawTuft(h, false), (h) => drawTuft(h, true), drawFirs, drawCrowns, drawHang, drawBark];

let shared = null;
let users = 0;
function drawings() {
  const N = DRAWN.length;
  const data = new Uint8Array(S * S * N * 2);
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  DRAWN.forEach((draw, layer) => {
    g.clearRect(0, 0, S, S);
    draw(new Hand(g, 4409 + layer * 977));
    const px = g.getImageData(0, 0, S, S).data;
    for (let y = 0; y < S; y += 1) {
      let to = (layer * S * S + (S - 1 - y) * S) * 2;
      let from = y * S * 4;
      for (let x = 0; x < S; x += 1) {
        const a = px[from + 3];
        /* a hole holds a middling tone, or every edge is black from afar */
        data[to] = (px[from] * a + 82 * (255 - a)) / 255;
        data[to + 1] = a;
        to += 2;
        from += 4;
      }
    }
  });
  const t = new THREE.DataArrayTexture(data, S, S, N);
  t.format = THREE.RGFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/* The paint                                                           */
/* ------------------------------------------------------------------ */

/*
 * A LEAF IS LIT AT ITS CORNERS. What a wood costs is not its triangles but how
 * many times over a pixel is painted, a dozen boughs one behind another, and
 * the light every other thing here is drawn in reads two shadow maps a pixel.
 * So the sun's shadow, the fills and the air are worked out a corner at a
 * time, a tuft being all in the sun or all out of it, which is how a tree is
 * painted by hand as well; and a pixel reads one drawing and cuts one edge.
 * The sums are ./light.js's own, so a tree stands in the same light as the
 * ground under it. Bark is few pixels and close: it alone reads the near map.
 */
/* what the sun's own colour goes to in the shade */
const SHADE = 'vec3( 0.0513, 0.0976, 0.1559 )';
const LIT = `
uniform vec3 uDhSun;
uniform vec3 uDhSunC;
uniform vec3 uDhFillC[ 2 ];
uniform vec3 uDhFillD[ 2 ];
uniform vec3 uDhSky;
uniform vec3 uDhEarth;
uniform vec4 uDhAir;
uniform mat4 uDhFarM;
uniform float uDhDrift;
uniform vec2 uDhLean;
uniform float fogNear;
uniform float fogFar;
#ifdef DH_FAR
uniform highp sampler2DShadow uDhFarMap;
#endif
#ifdef DH_NEAR
uniform highp sampler2DShadow uDhNear;
uniform mat4 uDhNearM;
varying vec4 vDhNear;
#endif
varying vec3 vDhLf;
varying float vDhLayer;
varying vec3 vDhHue;
varying vec3 vDhFills;
varying vec4 vDhSun4;
varying float vDhAirA;
varying float vDhLeast;
#ifdef DH_PLAIN
varying vec3 vDhPlain;
uniform vec3 fogColor;
uniform vec3 uDhSunAir;
#endif
/* p a place, n its face, q where its shadow is asked for and f how much
 * further to the sun the plain outline of the far map needs */
void dhLight( vec3 p, vec3 n, vec3 q, float f, float depth ) {
  float s = 1.0;
  #ifdef DH_FAR
    vec3 c = ( uDhFarM * vec4( q + uDhSun * f, 1.0 ) ).xyz;
    vec2 e = abs( c.xy - 0.5 );
    s = max( texture( uDhFarMap, c ), smoothstep( 0.47, 0.5, max( e.x, e.y ) ) );
  #endif
  #ifdef DH_NEAR
    vec4 w = uDhNearM * vec4( q, 1.0 );
    w.xyz /= w.w;
    w.z -= 0.0006;
    e = abs( w.xy - 0.5 );
    w.w = w.z > 1.0 ? 1.0 : smoothstep( 0.45, 0.49, max( e.x, e.y ) );
    vDhNear = w;
    s = mix( texture( uDhNear, w.xyz ), s, w.w );
  #endif
  vec2 a = p.xz - p.y * uDhLean;
  float cloud = sin( a.x * 0.026 + uDhDrift ) * sin( a.y * 0.021 - uDhDrift * 0.6 )
    + 0.5 * sin( a.x * 0.047 - a.y * 0.036 + uDhDrift * 1.7 );
  vDhSun4 = vec4( dot( n, uDhSun ), s, mix( 0.3, 1.0, smoothstep( -0.95, -0.62, cloud ) ), max( 0.0, dot( normalize( p - cameraPosition ), uDhSun ) ) );
  vDhFills = uDhFillC[ 0 ] * ( 0.42 + 0.5 * dot( n, uDhFillD[ 0 ] ) ) + uDhFillC[ 1 ] * ( 0.42 + 0.5 * dot( n, uDhFillD[ 1 ] ) )
    + mix( uDhEarth, uDhSky, 0.5 * n.y + 0.5 );
  ${AIR('p', 'depth')}
  vDhSun4.w = vDhSun4.w * vDhSun4.w;
  vDhAirA = dhA;
  #ifdef DH_PLAIN
    float key = smoothstep( -0.1, 0.3, vDhSun4.x ) * smoothstep( 0.4, 0.6, s ) * vDhSun4.z;
    float band = mix( 0.36, 1.0, key );
    vDhFills = ( vDhFills + band * mix( ${SHADE}, vec3( 1.0 ), band ) * uDhSunC ) * 0.31831 + uDhSunC * 0.03;
    vDhPlain = mix( fogColor, uDhSunAir, dhG );
  #endif
}
`;

/* A STEM IS ROUND, in the shade as well, where it was one flat brown from edge
 * to edge: lighter round toward the sun and darker away from it, and darker
 * again where it turns out of sight. Worked out a corner at a time. */
const ROUND = (n, p) => `( mix( 0.56, 1.34, 0.5 + 0.5 * dot( normalize( ${n}.xz + 1e-4 ), normalize( uDhSun.xz + 1e-4 ) ) ) * mix( 0.72, 1.12, abs( dot( normalize( ${n}.xz + 1e-4 ), normalize( cameraPosition.xz - ${p}.xz + 1e-4 ) ) ) ) )`;

const VERT = `
attribute vec4 dhLeaf;
uniform float uDhTime;
`;
/* A tuft turns to the eye, or in the shadow's own pass to the sun, and there
 * it stands half its own depth back, or it would shade itself. */
const TURNED = (shadow) => `
  vec3 dhAt = position;
  vec2 dhUv = dhLeaf.xy;
  float dhOwn = 0.0;
  float dhK = 1.0;
  #ifdef USE_INSTANCING
  {
    vec3 foot = instanceMatrix[ 3 ].xyz;
    dhK = length( instanceMatrix[ 1 ].xyz );
    dhOwn = fract( sin( dot( foot.xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    vec3 blow = vec3( 0.0 );
    float high = position.y * 0.05;
    blow.xz = vec2( 0.11, 0.07 ) * high * high * ( sin( uDhTime * 1.1 + dhOwn * 6.28 ) + 0.4 * sin( uDhTime * 2.7 + dhOwn * 17.0 + position.x ) );
    dhAt += blow;
    dhAt = ( instanceMatrix * vec4( dhAt, 1.0 ) ).xyz;
    if ( dhLeaf.w > 0.0 ) {
      ${shadow ? `vec3 z = vec3( viewMatrix[ 0 ][ 2 ], viewMatrix[ 1 ][ 2 ], viewMatrix[ 2 ][ 2 ] );
      vec3 x = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );` : `vec3 z = normalize( cameraPosition - dhAt );
      vec3 x = normalize( vec3( z.z, 0.0001, - z.x ) );`}
      vec3 y = cross( z, x );
      float a = fract( dot( position, vec3( 3.17, 5.71, 7.93 ) ) ) * 1.2 - 0.6;
      if ( dhLeaf.z > ${(LAYER.hang - 0.5).toFixed(1)} ) a *= 0.3;
      a += 0.09 * sin( uDhTime * 2.1 + position.x * 3.0 + dhOwn * 9.0 );
      vec2 q = ( dhLeaf.xy - 0.5 ) * dhLeaf.w * dhK;
      q = vec2( q.x * cos( a ) - q.y * sin( a ), q.x * sin( a ) + q.y * cos( a ) );
      dhAt += x * q.x + y * q.y${shadow ? ' - z * dhLeaf.w * dhK * 0.45' : ''};
    }
  }
  #endif
`;
/* Smaller on the screen a hole and a leaf are one grey, and all of it would
 * go: what is there counts for more the further off it is. `size` is how many
 * metres the page is of what is drawn from it. */
const LEAST = (size) => `0.5 / ( 1.0 + 0.22 * max( 0.0, log2( ${(S / 540).toFixed(3)} * - mv.z / ( projectionMatrix[ 1 ][ 1 ] * ${size} ) ) ) )`;
const READ = `
  float dhLy = floor( vDhLayer + 0.5 );
  vec2 dhK = texture( uDhLeaves, vec3( vDhLf.xy, dhLy ) ).rg;
  if ( dhK.g < vDhLeast ) discard;
`;
/* Ink, then shade that is cooler, then light that is warmer. A leaf that is
 * lighter in the drawing is turned a little more to the sun, so where light
 * meets shade on a tree the edge between them is the leaves' own; and light
 * comes through a leaf, most toward the sun and a little everywhere. */
const PAINT = `
precision highp sampler2DArray;
uniform sampler2DArray uDhLeaves;
uniform vec3 uDhSunC;
uniform vec3 uDhSunAir;
uniform vec3 fogColor;
#ifdef DH_NEAR
uniform highp sampler2DShadow uDhNear;
varying vec4 vDhNear;
#endif
varying vec3 vDhLf;
varying float vDhLayer;
varying vec3 vDhHue;
varying vec3 vDhFills;
varying vec4 vDhSun4;
varying float vDhAirA;
varying float vDhLeast;
#ifdef DH_PLAIN
varying vec3 vDhPlain;
#endif
void main() {
  ${READ}
  #ifdef DH_PLAIN
    /* On Low the corners know the light and the air, all of it: a tree at hand
     * is leaves in front of leaves, and each of them is painted. */
    gl_FragColor = vec4( mix( vDhHue * vDhLf.z * ( 0.1 + dhK.r * 1.7 ) * vDhFills, vDhPlain, vDhAirA ), dhLy > ${(LAYER.bark - 0.5).toFixed(1)} ? 1.0 : ${GRASS_CODE.toFixed(2)} );
    #include <colorspace_fragment>
    return;
  #endif
  float leaf = step( dhLy, ${(LAYER.bark - 0.5).toFixed(1)} );
  float s = vDhSun4.y;
  #ifdef DH_NEAR
    if ( leaf < 0.5 && vDhNear.w < 1.0 ) s = mix( texture( uDhNear, vDhNear.xyz ), s, vDhNear.w );
  #endif
  vec3 hue = vDhHue * mix( vec3( 0.34, 0.42, 0.56 ), vec3( 1.62, 1.54, 1.16 ), dhK.r ) * vDhLf.z * smoothstep( -0.06, 0.13, dhK.r );
  float key = smoothstep( 0.0, 0.1, vDhSun4.x + ( dhK.r - 0.42 ) * 0.8 * leaf ) * smoothstep( 0.4, 0.6, s ) * vDhSun4.z;
  float band = mix( 0.36, 1.0, key );
  vec3 light = band * mix( ${SHADE}, vec3( 1.0 ), band ) * uDhSunC * mix( vec3( 1.0 ), vec3( 1.16, 0.9, 0.7 ), 4.0 * key * ( 1.0 - key ) );
  /* a broad leaf lets more of it through than a needle */
  float broad = ( dhLy > 0.5 && dhLy < ${(LAYER.firs - 0.5).toFixed(1)} ) || abs( dhLy - ${LAYER.crowns.toFixed(1)} ) < 0.5 ? 1.0 : 0.0;
  float thru = leaf * dhK.r * mix( 0.04 + 0.14 * vDhSun4.w, 0.2 + 0.4 * vDhSun4.w, broad );
  vec3 col = hue * ( ( light + vDhFills ) * 0.31831 + uDhSunC * thru );
  float g = sqrt( vDhSun4.w );
  g = g * g * ( 0.35 + 0.6 * g );
  col = mix( col, mix( fogColor, uDhSunAir, g ), vDhAirA );
  gl_FragColor = vec4( col, mix( 1.0, ${GRASS_CODE.toFixed(2)}, max( leaf, step( 0.2, vDhLayer - dhLy ) ) ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/*
 * What trees are painted with: { near, far, depth, time, wear, dispose }.
 * `eye` is where the lens was when the lists were written and how far out
 * they go. `wear(light, scene)` is told the light when there is one, and
 * nothing is drawn before it; `relight(light, scene)` when it has changed.
 */
export function foliagePaint({ low, eye }) {
  shared = shared || drawings();
  if (low) {
    shared.minFilter = THREE.LinearMipmapNearestFilter;
  }
  users += 1;
  const time = { value: 0 };
  const leaves = { value: shared };
  const own = { uDhLeaves: leaves, uDhTime: time, uRlEye: eye };
  const make = (name, vertexShader) => new THREE.ShaderMaterial({
    name, vertexShader, fragmentShader: PAINT, uniforms: { ...own }, side: THREE.DoubleSide,
  });

  const near = make('dhLeaf', `${LIT}${VERT}
attribute vec3 color;
void main() {
  ${TURNED(false)}
  vDhLf = vec3( dhUv, 0.84 + 0.32 * dhOwn );
  vDhLayer = dhLeaf.z;
  vDhHue = color;
  vec3 n = normalize( mat3( instanceMatrix ) * normal );
  vec4 mv = viewMatrix * vec4( dhAt, 1.0 );
  gl_Position = projectionMatrix * mv;
  bool leaf = dhLeaf.z < ${(LAYER.bark - 0.5).toFixed(1)};
  /* a tuft asks once, for its middle, and stands clear of its own shadow */
  vec3 q = dhLeaf.w > 0.0 ? ( instanceMatrix * vec4( position, 1.0 ) ).xyz + uDhSun * dhLeaf.w * dhK * ( dhLeaf.z > ${(LAYER.hang - 0.5).toFixed(1)} ? 1.5 : 0.62 ) : dhAt + ( leaf ? uDhSun * dhK * 2.0 : n * 0.1 );
  if ( ! leaf ) vDhLf.z *= ${ROUND('n', 'dhAt')};
  vDhLeast = leaf ? ${LEAST('( dhLeaf.w > 0.0 ? dhLeaf.w * dhK : 2.5 )')} : 0.0;
  dhLight( dhAt, n, q, leaf ? dhK * 5.0 : 0.0, - mv.z );
}`);

  /* THE FAR ONES: a card each, stood up and turned about its own stem. */
  const far = make('dhLeafFar', `${LIT}
attribute vec4 dhPut;
attribute vec4 dhHue;
attribute vec4 dhCut;
uniform vec3 uRlEye;
void main() {
  float dhOff = distance( dhPut.xz, uRlEye.xy );
  float dhBig = 1.0;
  #ifdef DH_PLAIN
    /* On Low the wood thins out with distance: every other tree or so is
     * smaller from here on, and then not there. They stand in front of each
     * other, and each is painted. */
    if ( dhHue.a > 0.5 ) dhBig = 1.0 - smoothstep( 70.0, 120.0, dhOff );
  #endif
  if ( dhOff < uRlEye.z || dhBig <= 0.0 ) {
    gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
    return;
  }
  vec2 f = normalize( cameraPosition.xz - dhPut.xz + 1e-4 );
  vec3 x = vec3( f.y, 0.0, - f.x );
  float stem = step( 0.5, normal.x );
  vec2 p = position.xy;
  if ( stem < 0.5 ) {
    if ( dhCut.w >= ${LAYER.crowns.toFixed(1)} ) p = uv;
    else if ( dhCut.x > 0.1 ) p.y = max( p.y, 0.19 );
  }
  float flip = dhHue.a > 0.5 ? 1.0 : - 1.0;
  vDhLf = vec3( dhCut.x + dhCut.y * ( p.x * flip + 0.5 ), p.y, ( 0.84 + 0.32 * fract( dhHue.a * 7.31 ) ) * ( 0.74 + 0.34 * p.y ) );
  vDhLayer = floor( dhCut.w );
  vDhHue = dhHue.rgb;
  float wide = dhCut.z;
  if ( stem > 0.5 ) {
    /* its stem, up to where the boughs start: thicker at the foot */
    wide = dhPut.w * 0.04;
    vDhLf = vec3( p.x * 0.9 + dhHue.a, p.y * dhPut.w * 0.32, 1.0 );
    vDhLayer = ${LAYER.bark.toFixed(1)};
    vDhHue = mix( vec3( 0.09, 0.055, 0.045 ), vec3( 0.7, 0.65, 0.57 ), fract( dhCut.w ) ) * mix( 0.5, 1.0, p.y * 2.0 );
  }
  vec3 n = normalize( x * p.x * 2.1 + vec3( f.x, 0.0, f.y ) * 0.6 + vec3( 0.0, 0.18 + 0.5 * p.y, 0.0 ) );
  if ( stem > 0.5 ) vDhLf.z = ${ROUND('n', 'dhPut')};
  vec3 at = dhPut.xyz + dhBig * ( x * p.x * wide + vec3( 0.0, p.y * dhPut.w, 0.0 ) );
  at.xz -= f * stem * dhPut.w * 0.012;
  vec4 mv = viewMatrix * vec4( at, 1.0 );
  gl_Position = projectionMatrix * mv;
  vDhLeast = stem > 0.5 ? 0.0 : ${LEAST('dhPut.w')};
  dhLight( at, n, at, dhPut.w * 0.26, - mv.z );
}`);

  /* and what the near ones' shadow is drawn with: a solid shape (shadeShape),
   * so nothing is read and nothing thrown away */
  let depth = null;
  if (!low) {
    depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${VERT}`)
        .replace('#include <begin_vertex>', `${TURNED(true)}
  vec3 transformed = dhAt;`)
        /* it is where it goes already */
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4( transformed, 1.0 );\n  gl_Position = projectionMatrix * mvPosition;');
    };
    depth.customProgramCacheKey = () => 'dhBoughDepth';
  }
  /* the lights as they stand, for sums done here and not by the renderer */
  const lamps = (sun, scene) => {
    const colour = (l) => l.color.clone().multiplyScalar(l.intensity);
    const fills = [];
    const sky = new THREE.Color(0, 0, 0);
    const earth = new THREE.Color(0, 0, 0);
    scene.traverse((o) => {
      if (o.isHemisphereLight) {
        sky.add(colour(o));
        earth.add(o.groundColor.clone().multiplyScalar(o.intensity));
      } else if (o.isAmbientLight) {
        sky.add(colour(o));
        earth.add(colour(o));
      } else if (o.isDirectionalLight && o !== sun) {
        o.updateMatrixWorld();
        o.target.updateMatrixWorld();
        fills.push({ c: colour(o), d: o.getWorldPosition(new THREE.Vector3()).sub(o.target.getWorldPosition(new THREE.Vector3())).normalize() });
      }
    });
    while (fills.length < 2) {
      fills.push({ c: new THREE.Color(0, 0, 0), d: new THREE.Vector3(0, 1, 0) });
    }
    return {
      uDhSunC: colour(sun), uDhFillC: fills.slice(0, 2).map((q) => q.c), uDhFillD: fills.slice(0, 2).map((q) => q.d), uDhSky: sky, uDhEarth: earth,
    };
  };
  let lit = null;
  return {
    near,
    far,
    depth,
    time,
    /* `light` is ./light.js's lightOf. The lamps are the scene's own. */
    wear(light, scene) {
      const { uniforms: u, sun } = light;
      const fog = scene.fog || { color: new THREE.Color(1, 1, 1), near: 1e6, far: 2e6 };
      lit = {
        ...u,
        uDhNearM: { value: sun.shadow.matrix },
        fogColor: { value: fog.color },
        fogNear: { value: fog.near },
        fogFar: { value: fog.far },
      };
      for (const [k, value] of Object.entries(lamps(sun, scene))) {
        lit[k] = { value };
      }
      for (const m of [near, far]) {
        Object.assign(m.uniforms, lit);
        m.defines = {};
        if (u.uDhFarMap.value) {
          m.defines.DH_FAR = '';
        }
        if (u.uDhNear.value && m === near) {
          m.defines.DH_NEAR = '';
        }
        if (low) {
          m.defines.DH_PLAIN = '';
        }
        m.needsUpdate = true;
      }
    },
    /* another hour (./hours.js): the same lights, turned */
    relight(light, scene) {
      for (const [k, value] of Object.entries(lamps(light.sun, scene))) {
        lit[k].value = value;
      }
    },
    dispose() {
      near.dispose();
      far.dispose();
      if (depth) {
        depth.dispose();
      }
      users -= 1;
      if (users <= 0 && shared) {
        shared.dispose();
        shared = null;
        users = 0;
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* The shapes                                                          */
/* ------------------------------------------------------------------ */

const hash = (a, b, c) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/* Four paints, light to dark, by how much sky a leaf sees. */
const shade = (rgb, u) => {
  const v = Math.max(0, Math.min(2.999, (1 - u) * 3));
  const i = Math.floor(v);
  return mix(rgb[i], rgb[i + 1], v - i);
};

class Shape {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.leaf = [];
    this.idx = [];
    this.n = 0;
  }

  put(p, n, c, u, v, layer, size = 0) {
    const l = 1 / (Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1);
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0] * l, n[1] * l, n[2] * l);
    this.col.push(c[0], c[1], c[2]);
    this.leaf.push(u, v, layer, size);
    this.n += 1;
    return this.n - 1;
  }

  /* A round thing along `pts`, [x, y, z, radius] each: a stem or a limb.
   * `wide` is how many times the bark goes round it. */
  stem(pts, sides, c, wide = 1, toes = 0) {
    const base = this.n;
    pts.forEach(([x, y, z, r], j) => {
      for (let i = 0; i <= sides; i += 1) {
        const a = (i / sides) * TAU;
        /* the root's toes, at the foot only */
        const q = r * (j === 0 && toes ? 1 + toes * Math.max(0, Math.sin(a * 3 + 1)) : 1);
        this.put([x + Math.cos(a) * q, y, z + Math.sin(a) * q], [Math.cos(a), 0.12, Math.sin(a)], c.map((k) => k * (j === 0 ? 0.62 : 1)), (i / sides) * wide, y * 0.32, LAYER.bark);
      }
    });
    const m = sides + 1;
    for (let j = 0; j + 1 < pts.length; j += 1) {
      for (let i = 0; i < sides; i += 1) {
        const a = base + j * m + i;
        this.idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
      }
    }
  }

  /* What is dark in the middle of a tree, and hides the far side of it. It is
   * leaves too deep in to tell apart, so the pen lifts at it as at a leaf:
   * the layer's third of a step over says which (PAINT). */
  core(x, y, z, r, h, c, sides, cone) {
    const base = this.n;
    const rings = cone ? [[0, 1], [1, 0.04]] : [[-0.72, 0.6], [0.1, 1], [0.8, 0.5]];
    for (const [t, k] of rings) {
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * TAU;
        this.put([x + Math.cos(a) * r * k, y + t * h, z + Math.sin(a) * r * k], [Math.cos(a), 0.3, Math.sin(a)], c, i / sides, t, LAYER.bark + 0.3);
      }
    }
    for (let j = 0; j + 1 < rings.length; j += 1) {
      for (let i = 0; i < sides; i += 1) {
        const a = base + j * sides + i;
        const b = base + j * sides + ((i + 1) % sides);
        this.idx.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
    if (!cone) {
      for (const [ring, way] of [[0, 1], [rings.length - 1, 0]]) {
        for (let i = 1; i + 1 < sides; i += 1) {
          const a = base + ring * sides;
          this.idx.push(a, a + i + way, a + i + 1 - way);
        }
      }
    }
  }

  /* A bough: out of the stem at (x, y, z) along heading `a`, `len` long,
   * rising `rise` (radians) at the root and `tip` at the end. */
  bough(x, y, z, a, len, rise, tip, wide, c0, c1, rows, bright) {
    const base = this.n;
    const c = Math.cos(a);
    const s = Math.sin(a);
    let f = 0;
    let g = 0;
    for (let j = 0; j <= rows; j += 1) {
      const t = j / rows;
      const e = rise + (tip - rise) * t;
      if (j) {
        f += (Math.cos(e) * len) / rows;
        g += (Math.sin(e) * len) / rows;
      }
      const w = len * wide;
      /* its sides hang, and more the further out they are */
      const hang = w * (0.42 + 0.22 * t);
      const k = mix(c0, c1, t).map((v) => v * bright);
      for (const q of [-1, 0, 1]) {
        this.put([x + c * f - s * q * w, y + g - (q ? hang : 0), z + s * f + c * q * w], [c * (0.35 + 0.5 * t) - s * q * 0.6, 0.62 - 0.12 * t, s * (0.35 + 0.5 * t) + c * q * 0.6], k, 0.5 + q * 0.5, t, LAYER.spray);
      }
    }
    for (let j = 0; j < rows; j += 1) {
      for (const q of [0, 1]) {
        const b = base + j * 3 + q;
        this.idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4);
      }
    }
  }

  tuft(p, n, c, size, layer) {
    const base = this.n;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      this.put(p, n, c.map((k) => k * (0.86 + 0.22 * v)), u, v, layer, size);
    }
    this.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }

  /* A tuft's outline, cut out: `n` points, every other one drawn in, so its
   * tips are points and between them is daylight. No two tips are as long or
   * as far apart: a fan of the lot filled the notches in, and the shadow of a
   * tree was a heap of blocks. */
  rag(p, size, n, layer, r) {
    const base = this.n;
    for (let i = 0; i < n; i += 1) {
      const a = ((i + (i % 2 ? 0 : 0.7) * (r(i + 40) - 0.5)) / n) * TAU;
      const k = i % 2 ? 0.3 + 0.07 * r(i) : 0.4 + 0.2 * r(i);
      this.put(p, [0, 1, 0], [0, 0, 0], 0.5 + Math.cos(a) * k, 0.5 + Math.sin(a) * k, layer, size);
    }
    for (let i = 0; i < n; i += 2) {
      this.idx.push(base + i, base + i + 1, base + ((i + n - 1) % n));
    }
    for (let i = 3; i + 2 < n; i += 2) {
      this.idx.push(base + 1, base + i, base + i + 2);
    }
  }

  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('dhLeaf', new THREE.Float32BufferAttribute(this.leaf, 4));
    g.setIndex(this.idx);
    return g;
  }
}

function conifer(q, h, k, fine, R) {
  const from = Math.min(0.5, k.from) * (0.92 + 0.16 * R(2));
  const reach = h * k.wide * 1.36;
  const w = h * k.stem + 0.06;
  const lean = (R(3) - 0.5) * 0.02 * h;
  const on = (u) => [lean * u * u, u * h, lean * 0.6 * u];
  const bark = k.bark;
  const at = (u, r) => [...on(u), r];
  q.stem([[0, -0.6, 0, w * 1.9], at(0.018, w * 1.3), at(0.06, w), at(from + 0.05, w * 0.82), at(0.62, w * 0.5), at(0.97, w * 0.1)], fine ? 9 : 6, bark, fine ? 2 : 1, fine ? 0.4 : 0);
  if (k.from > 0.15) {
    /* dead sticks where the low boughs were */
    for (let i = 0; i < (fine ? 9 : 3); i += 1) {
      const u = 0.08 + (from - 0.06) * ((i + R(60 + i)) / (fine ? 9 : 3));
      const a = R(70 + i) * TAU;
      const l = h * (0.02 + 0.035 * R(80 + i));
      const p = on(u);
      q.stem([[p[0], p[1], p[2], w * 0.2], [p[0] + Math.cos(a) * l, p[1] - l * 0.22, p[2] + Math.sin(a) * l, w * 0.05]], 3, bark.map((c) => c * 0.8), 1);
    }
  }
  const dark = shade(k.rgb, 0.16);
  q.core(lean * 0.3, h * (from + 0.06), lean * 0.2, reach * 0.17, h * (0.8 - from), dark, 6, true);
  const levels = fine ? 19 : 13;
  for (let i = 0; i < levels; i += 1) {
    /* closer together toward the top, where the boughs are short */
    const t = 1 - (i + 0.35 * R(20 + i)) / levels;
    const u = 1 - t ** 1.45;
    const apart = ((1 - from) * h * 1.45 * t ** 0.45) / levels;
    const y = from + (1 - from) * (u * 0.95);
    /* widest a little way up: the lowest are old and shaded out */
    const len = reach * (1 - u) ** 0.74 * (u < 0.12 ? 0.78 + 1.8 * u : 1) + h * 0.016;
    const n = Math.max(3, Math.round((fine ? 5.6 : 4) * (1 - 0.4 * u)));
    const spin = i * 2.39996 + R(40 + i) * 1.2;
    for (let j = 0; j < n; j += 1) {
      const v = hash(i, j, k.seed + 5);
      /* each off the stem at its own height: all at one is a stack of plates */
      const p = on(Math.min(0.97, y + (0.95 * apart * (hash(i, j, k.seed + 21) - 0.5)) / h));
      const a = spin + ((j + 0.7 * (v - 0.5)) / n) * TAU;
      const l = len * (0.8 + 0.42 * hash(i, j, k.seed + 9)) * (fine ? 1 : 1.08);
      const rise = -0.36 + 0.95 * u + 0.24 * (v - 0.5);
      const lit = 0.4 + 0.3 * u + 0.22 * (hash(i, j, k.seed + 13) - 0.5);
      q.bough(p[0], p[1] + 0.06 * len, p[2], a, l, rise, rise - 0.5 + 0.5 * u, fine ? 0.36 : 0.42, shade(k.rgb, lit - 0.22), shade(k.rgb, lit + 0.24), fine ? 2 : 1, 0.98);
      /* and between it and the next, what hangs from both, turned to the eye */
      if (u < 0.93 && !(fine && u < 0.6 && (i + j) % 2)) {
        const b = a + (0.5 * TAU) / n;
        const f = l * 0.36;
        const size = Math.max(len * (fine && u < 0.6 ? 1.32 : 1.12), apart * 1.5);
        const m = Math.max(0.06, lit - 0.08 + 0.14 * (v - 0.5));
        q.tuft([p[0] + Math.cos(b) * f, p[1] - 0.12 * len, p[2] + Math.sin(b) * f], [Math.cos(b), 0.5 + 0.2 * u, Math.sin(b)], shade(k.rgb, m), size, LAYER.hang);
      }
    }
  }
  /* the leader */
  const top = on(0.93);
  for (let i = 0; i < 3; i += 1) {
    q.bough(top[0], top[1] - h * 0.02, top[2], (i / 3) * TAU + R(9) * 6, h * 0.085, 1.25, 1.45, 0.24, shade(k.rgb, 0.5), shade(k.rgb, 0.85), 1, 1);
  }
}

function broad(q, h, k, fine, R) {
  const w = h * 0.016 + 0.08;
  const rx = h * k.wide;
  const fork = 0.36 + 0.06 * R(2);
  const lean = (R(3) - 0.5) * 0.06 * h;
  const bark = k.bark;
  /* the stem goes on up through the crown, thinner past each limb */
  const up = (u) => [lean * Math.min(1, u / fork) + (R(6) - 0.5) * 0.05 * h * Math.max(0, u - fork), h * u, lean * 0.5 * Math.min(1, u / fork)];
  q.stem([[0, -0.6, 0, w * 2.1], [0, h * 0.02, 0, w * 1.35], [lean * 0.4, h * 0.14, 0, w], [...up(fork), w * 0.8], [...up(0.58), w * 0.5], [...up(0.8), w * 0.14]], fine ? 9 : 6, bark, fine ? 2 : 1, fine ? 0.5 : 0);
  const hub = [lean, h * 0.64, lean * 0.5];
  const n = fine ? 10 : 6;
  const layer = k.maple ? LAYER.maple : LAYER.leaf;
  const dark = shade(k.rgb, 0.2);
  const lobes = [];
  for (let i = 0; i < n; i += 1) {
    /* round the middle in a spiral from the top down, none underneath */
    const dy = 0.94 - (i / (n - 1)) * 1.36;
    const e = Math.sqrt(Math.max(0, 1 - dy * dy));
    const a = i * 2.39996 + R(4) * TAU;
    const out = 0.62 + 0.14 * R(10 + i);
    lobes.push({
      x: hub[0] + Math.cos(a) * e * rx * out, y: hub[1] + dy * h * 0.235, z: hub[2] + Math.sin(a) * e * rx * out, r: rx * (fine ? 0.44 : 0.54) * (0.86 + 0.3 * R(30 + i)), a, e,
    });
  }
  /* the limbs, to all but the top one, each off the stem at its own height:
   * out first, and then up */
  lobes.forEach((b, i) => {
    if (i && (fine || i % 2)) {
      const from = up(Math.min(0.62, fork - 0.05 + 0.24 * (1 - i / n) + 0.05 * R(50 + i)));
      const elbow = [from[0] * 0.5 + b.x * 0.5, from[1] + (b.y - from[1]) * 0.36, from[2] * 0.5 + b.z * 0.5, w * 0.26];
      q.stem([[...from, w * 0.4], elbow, [b.x, b.y, b.z, w * 0.1]], fine ? 5 : 4, bark.map((c) => c * 0.86), 1);
    }
  });
  for (const b of lobes) {
    q.core(b.x, b.y + b.r * 0.06, b.z, b.r * 0.42, b.r * 0.34, dark, 6, false);
  }
  const m = fine ? 13 : 8;
  lobes.forEach((b, i) => {
    for (let j = 0; j < m; j += 1) {
      const dy = 0.96 - (j / (m - 1)) * 1.86;
      const e = Math.sqrt(Math.max(0, 1 - dy * dy));
      const a = j * 2.39996 + i * 1.7 + R(5) * 6;
      const d = [Math.cos(a) * e, dy, Math.sin(a) * e];
      const p = [b.x + d[0] * b.r * 0.78, b.y + d[1] * b.r * 0.66, b.z + d[2] * b.r * 0.78];
      const c = [(p[0] - hub[0]) / rx, (p[1] - hub[1]) / (h * 0.3), (p[2] - hub[2]) / rx];
      const lit = Math.max(0.2, Math.min(0.95, 0.52 + 0.24 * c[1] + 0.16 * d[1] + 0.2 * (hash(i, j, k.seed + 3) - 0.5)));
      q.tuft(p, [d[0] * 0.5 + c[0] * 0.75, d[1] * 0.42 + c[1] * 0.6 + 0.24, d[2] * 0.5 + c[2] * 0.75], shade(k.rgb, lit), b.r * (fine ? 1.02 : 1.25) * (0.86 + 0.3 * hash(i, j, k.seed + 7)), layer);
    }
  });
}

/* A clump with no stem of its own: the head of a cane, or what lies along the
 * top of a trellis. */
function clump(q, h, k, fine, R) {
  const rx = h * k.wide;
  const n = fine ? 15 : 9;
  q.core(0, h * 0.46, 0, rx * 0.5, h * 0.26, shade(k.rgb, 0.2), 6, false);
  for (let j = 0; j < n; j += 1) {
    const dy = 0.96 - (j / (n - 1)) * 1.8;
    const e = Math.sqrt(Math.max(0, 1 - dy * dy));
    const a = j * 2.39996 + R(5) * 6;
    const d = [Math.cos(a) * e, dy, Math.sin(a) * e];
    const lit = Math.max(0.12, Math.min(0.95, 0.5 + 0.3 * dy + 0.24 * (R(20 + j) - 0.5)));
    q.tuft([d[0] * rx * 0.72, h * (0.5 + 0.34 * dy), d[2] * rx * 0.72], [d[0], d[1] * 0.7 + 0.24, d[2]], shade(k.rgb, lit), rx * (fine ? 0.86 : 1.05) * (0.86 + 0.3 * R(40 + j)), LAYER.leaf);
  }
}

/*
 * WHAT CASTS A TREE'S SHADOW: a stem and a handful of ragged shapes turned to
 * the sun, solid, with no hole to look for. A shadow is an outline: the whole
 * tree drawn a second time for one cost more than the tree, and tufts cut out
 * of their drawings were painted thirty deep.
 */
export function shadeShape(k, h) {
  const q = new Shape();
  const R = (i) => hash(k.seed, i, 11);
  const dark = [0, 0, 0];
  if (k.form === 'sugi') {
    const from = Math.min(0.5, k.from);
    const w = h * k.stem + 0.06;
    /* thinner than the stem it is for, or the sunny side of every trunk is in
     * its own shade */
    q.stem([[0, -0.6, 0, w * 0.95], [0, h * (from + 0.1), 0, w * 0.6]], 4, dark);
    /* the low boughs are what falls across a trail: theirs are the points */
    const n = 10;
    for (let i = 0; i < n; i += 1) {
      const u = 1 - (1 - i / n) ** 1.3;
      const r = h * k.wide * 1.36 * (1 - u) ** 0.74 + h * 0.016;
      const a = i * 2.39996 + R(1) * TAU;
      q.rag([Math.cos(a) * r * 0.22, h * (from + (0.97 - from) * u) - r * 0.2, Math.sin(a) * r * 0.22], r * 2, i < 5 ? 24 : 8, LAYER.hang, (j) => hash(k.seed, i, j));
    }
  } else {
    const rx = h * k.wide;
    const flat = k.form === 'clump';
    if (!flat) {
      const w = h * 0.016 + 0.08;
      q.stem([[0, -0.6, 0, w * 0.95], [0, h * 0.6, 0, w * 0.5]], 4, dark);
    }
    const n = flat ? 4 : 9;
    for (let i = 0; i < n; i += 1) {
      const dy = 0.94 - (i / (n - 1)) * 1.6;
      const e = Math.sqrt(Math.max(0, 1 - dy * dy));
      const a = i * 2.39996 + R(4) * TAU;
      q.rag([Math.cos(a) * e * rx * 0.74, h * (flat ? 0.5 + 0.34 * dy : 0.65 + 0.26 * dy), Math.sin(a) * e * rx * 0.74], rx * (flat ? 1.1 : 1.02), 16, LAYER.leaf, (j) => hash(k.seed, i, j));
    }
  }
  return q.done();
}

/*
 * One tree, `h` tall, its foot at nought. `k` is { form 'sugi', 'round' or 'clump',
 * rgb four paints, bark one, from, wide, stem, maple, seed }.
 */
export function treeShape(k, h, fine) {
  const q = new Shape();
  const R = (i) => hash(k.seed, i, 11);
  ({ sugi: conifer, clump }[k.form] || broad)(q, h, k, fine, R);
  return q.done();
}

/* The card a far tree is on, and which part of which drawing one is:
 * [left, how much of the page, how wide it stands, layer]. */
export function farCard(low) {
  const g = new THREE.InstancedBufferGeometry();
  /* A stem, and the crown in front of it: which is told by the normal. The
   * crown is cut close, because the empty corners of a card are painted too:
   * `position` is how one of the conifers is cut and `uv` a broad one. */
  /* a corner is where the light is worked out, so on Low there are fewer */
  const cone = low ? [[0, 1], [0.45, 0.82], [1, 0.07]] : [[0, 1], [0.36, 0.88], [0.7, 0.54], [1, 0.07]];
  const round = low ? [[0.34, 0.7], [0.62, 1], [1, 0.62]] : [[0.34, 0.5], [0.5, 1], [0.84, 1], [1, 0.52]];
  const pos = [-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.5, 0, 0.32, 0.5, 0];
  const uv = [0, 0, 0, 0, 0, 0, 0, 0];
  const nor = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0];
  const idx = [0, 1, 2, 2, 1, 3];
  cone.forEach(([y, w], i) => {
    for (const q of [-0.5, 0.5]) {
      pos.push(q * w, y, 0);
      uv.push(q * round[i][1], round[i][0]);
      nor.push(0, 0, 1);
    }
    if (i) {
      const at = 4 + i * 2;
      idx.push(at - 2, at - 1, at, at, at - 1, at + 1);
    }
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/* and its colour: what the near one comes to with its light and shade in one */
export function farHue(k, roll) {
  return shade(k.rgb, 0.74 - 0.32 * roll);
}
export function cutOf(k, h, roll, girth = 1) {
  /* how light its bark is goes with the layer, after the point */
  const pale = Math.max(0, Math.min(0.98, (k.bark[0] - 0.09) / 0.61));
  if (k.form === 'sugi') {
    const bare = k.from > 0.15;
    const which = bare ? 1 + (roll < 0.4 ? 1 : 0) : 0;
    return [which / FIRS, 1 / FIRS, (h * k.wide * 1.3 * girth) / FIR_WIDE, LAYER.firs + pale];
  }
  return [(roll < 0.5 ? 0 : 1) / CROWNS, 1 / CROWNS, (h * k.wide * 1.14 * girth) / 0.46, LAYER.crowns + pale];
}
