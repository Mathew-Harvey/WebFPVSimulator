/*
 * windows.js: every pane of glass in the harbour town, one mesh.
 *
 * A window on the course has a frame, shutters and a flower box built round
 * it (./facade.js), but the hundreds in the streets behind were a flat dark
 * square each, and a wall of those is a die and not a house. So a pane is
 * drawn here with what a window has: glazing bars, curtains, a room gone
 * dark behind glass with the sky slid across it as the camera moves, or a
 * lamp and a plant on the sill where somebody is home. One that has no
 * frame built round it is given its surround and its shutters in the same
 * quad, in the shader, for no triangles at all.
 *
 * Drawn only, and a hand's breadth proud of walls that are solid.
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
import { cel } from '../city/vendored/core/toon.js';
import { FAMILY_MATERIALS } from '../../props/catalog.js';

/* What a far pane's quad takes in round its glass, metres: the surround,
 * and a shutter each side where the house has them. */
const TRIM = 0.11;

/*
 * `list` is B.panes: { m, f, u0, y0, u1, y1, d, dress } a quad each on face f
 * (`dress`: not on Low), with
 * `bare` { trim, shutter, built } where it has a frame (shutter null for
 * none), drawn in the quad unless it is `built` and the houses' dressing is up,
 * which on `low` it never is. Returns { mesh, dispose() }.
 */
export function drawWindows(all, low = false) {
  const list = all.filter((p) => !(low && p.dress)).map((p) => ({ ...p, bare: p.bare && (low || !p.bare.built) ? p.bare : null }));
  const pos = [];
  const nor = [];
  const at = [];
  const sz = [];
  const cs = [];
  const colour = new THREE.Color();
  const hex = (name) => {
    const s = FAMILY_MATERIALS[name];
    colour.set(s && s.c !== undefined ? s.c : 0xe8e0d0);
    return [colour.r, colour.g, colour.b];
  };
  list.forEach((p, i) => {
    const { f } = p;
    const w = (p.u1 - p.u0) / 2;
    const h = p.y1 - p.y0;
    const mid = (p.u0 + p.u1) / 2;
    const shut = p.bare && p.bare.shutter;
    const ox = p.bare ? TRIM + (shut ? w * 0.96 : 0) : 0;
    const oy = p.bare ? TRIM : 0;
    const off = f.at + f.sign * (p.d + (p.bare ? 0.02 : 0));
    /* the reader's left to right runs one way on +z and -x and the other on
     * the other two */
    const flip = (f.n === 'z') === (f.sign > 0) ? 1 : -1;
    /* a wall that stands at an angle says which way it looks, and the middle
     * of the pane (./real/build.js) */
    const n = f.face ? [f.face[0], 0, f.face[1]] : (f.n === 'x' ? [f.sign, 0, 0] : [0, 0, f.sign]);
    const seed = ((i * 0.61803) % 1) * 0.98;
    const kind = (p.bare ? (shut ? 2 : 1) : 0) + (p.m === 'dhWindowLit' ? 4 : 0) + (h > 1.9 ? 8 : 0);
    const c = shut ? hex(p.bare.shutter) : (p.bare ? hex(p.bare.trim) : [1, 1, 1]);
    const put = (x, y) => {
      const u = mid + x * flip;
      const q = f.face ? [f.c[0] + f.face[1] * x + f.face[0] * p.d, p.y0 + y, f.c[1] - f.face[0] * x + f.face[1] * p.d]
        : (f.n === 'x' ? [off, p.y0 + y, u] : [u, p.y0 + y, off]);
      pos.push(...q);
      nor.push(...n);
      at.push(x, y);
      sz.push(w, h, kind, seed);
      cs.push(...c);
    };
    const x = w + ox;
    put(-x, -oy);
    put(x, -oy);
    put(x, h + oy);
    put(-x, -oy);
    put(x, h + oy);
    put(-x, h + oy);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('dhAt', new THREE.Float32BufferAttribute(at, 2));
  g.setAttribute('dhSz', new THREE.Float32BufferAttribute(sz, 4));
  g.setAttribute('dhC', new THREE.Float32BufferAttribute(cs, 3));
  const m = cel({
    color: 0xffffff, bands: 2, tint: 0x6a6488, flat: false, cache: false,
  });
  const was = m.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  m.onBeforeCompile = function dhGlass(shader, r) {
    if (user) {
      user.call(this, shader, r);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 dhAt;
attribute vec4 dhSz;
attribute vec3 dhC;
varying vec2 vDhAt;
varying vec2 vDhGo;
flat varying vec4 vDhSz;
flat varying vec3 vDhC;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  vDhAt = dhAt;
  vDhSz = dhSz;
  vDhC = dhC;
  /* where the eye is, across the glass and up it, which slides the sky */
  { vec3 dhD = normalize( cameraPosition - transformed ); vDhGo = vec2( dot( dhD, vec3( abs( normal.z ), 0.0, abs( normal.x ) ) ), dhD.y ); }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vDhAt;
varying vec2 vDhGo;
flat varying vec4 vDhSz;
flat varying vec3 vDhC;
float dhGlass = 0.0;
vec3 dhPane = vec3( 0.0 );
float dhIn( float v ) { float w = max( fwidth( v ), 0.004 ); return smoothstep( -w, w, v ); }`)
      .replace('#include <color_fragment>', `
  {
    vec2 q = vDhAt;
    float w = vDhSz.x;
    float h = vDhSz.y;
    float seed = vDhSz.w;
    int kind = int( vDhSz.z + 0.5 );
    bool shop = kind >= 8;
    if ( shop ) kind -= 8;
    bool lit = kind >= 4;
    if ( lit ) kind -= 4;
    vec3 wood = vec3( 0.80, 0.75, 0.66 );
    float inside = dhIn( w - abs( q.x ) ) * dhIn( q.y ) * dhIn( h - q.y );
    vec3 c = kind == 0 ? vec3( 0.7, 0.66, 0.58 ) : ( kind == 1 ? vDhC : wood );
    if ( kind == 2 ) {
      /* a shutter: its slats, and the line down its hanging edge */
      float sx = abs( q.x ) - w - 0.11;
      float on = dhIn( sx );
      float slat = fract( q.y * 9.0 );
      float body = dhIn( sx - 0.07 ) * dhIn( w * 0.96 - 0.07 - sx ) * dhIn( q.y - 0.08 ) * dhIn( h - 0.08 - q.y );
      vec3 s = vDhC * ( 1.0 - 0.34 * body * smoothstep( 0.55, 0.9, slat ) );
      s *= 1.0 - 0.5 * ( 1.0 - smoothstep( 0.0, 0.03, sx ) );
      c = mix( c, s, on );
    }
    /* the glass */
    float bar = max( kind == 0 && ! shop ? 0.0 : dhIn( 0.028 - abs( q.x ) ), kind == 0 ? 0.0 : dhIn( 0.026 - abs( q.y - h * 0.62 ) ) );
    bar = max( bar, kind == 0 ? 0.0 : 1.0 - dhIn( w - 0.045 - abs( q.x ) ) * dhIn( q.y - 0.045 ) * dhIn( h - 0.045 - q.y ) );
    dhGlass = inside * ( 1.0 - bar );
    vec2 g = vec2( q.x / w, q.y / h );
    float drawn = 0.5 + 0.42 * fract( seed * 7.3 );
    float cloth = shop ? 0.0 : dhIn( abs( g.x ) - drawn + 0.05 * sin( g.y * 5.0 + seed * 20.0 ) ) * step( 0.25, fract( seed * 3.1 ) );
    float fold = 0.84 + 0.16 * step( 0.45, fract( abs( g.x ) * 6.5 ) );
    if ( lit ) {
      vec3 room = mix( vec3( 1.0, 0.56, 0.2 ), vec3( 1.0, 0.8, 0.42 ), smoothstep( 0.0, 0.9, g.y ) );
      float lamp = 1.0 - smoothstep( 0.2, 0.9, length( ( q - vec2( ( seed - 0.5 ) * w, h * 0.72 ) ) / vec2( 0.5, 0.42 ) ) );
      room += vec3( 0.5, 0.42, 0.25 ) * step( 0.32, lamp ) * 0.7;
      /* somebody's plant, or a shelf of it in a shop */
      float leafy = length( ( q - vec2( ( 0.5 - seed ) * w * 1.1, 0.2 + 0.05 * sin( q.x * 40.0 ) ) ) / vec2( 0.2, 0.26 ) );
      room = mix( room, vec3( 0.32, 0.13, 0.08 ), ( shop ? 0.0 : 0.85 ) * step( leafy, 1.0 ) );
      if ( shop ) {
        float row = fract( q.y * 1.9 );
        float jar = step( 0.22, abs( fract( q.x * 4.3 + floor( q.y * 1.9 ) * 0.37 ) - 0.5 ) * 1.6 ) * step( row, 0.52 ) * step( q.y, h * 0.62 );
        room = mix( room, mix( vec3( 0.72, 0.2, 0.1 ), vec3( 0.2, 0.34, 0.3 ), step( 0.5, fract( floor( q.x * 4.3 ) * 0.37 ) ) ), jar * 0.75 );
        room = mix( room, vec3( 0.3, 0.13, 0.07 ), step( 0.92, row ) * step( q.y, h * 0.7 ) );
      }
      dhPane = mix( room, vec3( 1.0, 0.7, 0.36 ) * fold, cloth * 0.9 );
    } else {
      vec3 room = mix( vec3( 0.022, 0.034, 0.075 ), vec3( 0.05, 0.085, 0.16 ), g.y );
      room = mix( room, vec3( 0.42, 0.4, 0.42 ) * fold * ( 0.55 + 0.45 * g.y ), cloth );
      float slide = q.x * 0.75 + q.y * 0.6 + vDhGo.x * 1.7 - vDhGo.y * 0.8 + seed * 3.0;
      float s = fract( slide * 0.62 );
      float sheen = dhIn( s - 0.5 ) * dhIn( 0.86 - s ) + dhIn( s - 0.9 ) * dhIn( 0.96 - s );
      dhPane = mix( room, vec3( 0.36, 0.58, 0.82 ), 0.12 + 0.42 * sheen );
    }
    /* the frame's shadow on the glass, from the top left */
    dhPane *= kind == 0 ? 1.0 : 1.0 - 0.45 * ( 1.0 - dhIn( h - 0.1 - q.y ) * dhIn( q.x + w - 0.09 ) );
    diffuseColor.rgb = c;
  }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix( outgoingLight, dhPane, dhGlass );\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'dhGlass';
  m.name = 'dhGlass';
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'windows';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.matrixAutoUpdate = false;
  return {
    mesh,
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}
