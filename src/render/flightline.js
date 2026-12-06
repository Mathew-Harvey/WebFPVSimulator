/*
 * flightline.js (render): the flight line of a five inch race track, an ink
 * ribbon through the next two gates.
 *
 * The owner's pick of 2026-12-06, option 3 of the mock ups ("build out
 * option 3 ribbion next 2 gates"), from a new pilot's feedback that a line
 * showing the way round is what makes a tricky gate arrangement readable. A
 * cream ribbon with black ink edges at the height the lap is flown, with an
 * amber arrowhead every six metres pointing the way round, drawn from the
 * gate just flown, through the gate the race wants, to the one after it.
 *
 *   WHERE IT COMES FROM. The racing line the track builder already derives
 *   from the gate order (course.line, path.js), round each flag on its pass
 *   side, so every race track that exists has one with no work per map. Its
 *   height comes down to the grass where it rounds a flag, because the
 *   builder plans a flag on the ground; the ribbon is lifted to a floor and
 *   smoothed, so it reads as a line to fly rather than a line to land on.
 *
 *   WHAT IT COSTS. One mesh, one draw call, built once when it is first
 *   turned on, which with the setting on (the default, the owner's ask of
 *   the same day) is while the track loads: a few milliseconds, never in a
 *   flying frame unless the pilot turns it on from the pause menu. Nothing runs per frame: the stretch on
 *   show is two uniforms, written in setTarget when a gate counts. The vertex
 *   shader collapses every quad outside the stretch to a point, so the GPU
 *   rasterises only the ribbon on show. Off, it is not in the scene at all.
 *
 *   HOW IT LOOKS. Unlit, no fog, on layer 1 so the ink pass leaves it alone
 *   (it carries its own ink). Cream is the race line's crumb colour and
 *   amber its slow colour; not green, which is the target's, and not red,
 *   which is the wrong way through it. The far end tapers to a point, so the
 *   stretch ends rather than stops.
 *
 *   NOT IN A ROOM. A whoop room has the Race line (raceline.js), solved
 *   against the room's solids. This is for the field.
 *
 * Scene frame, Y up, metres.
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

/* Half widths of the cream core and of the whole ribbon with its ink, m. */
const CORE_W = 0.12;
const EDGE_W = 0.19;
/* The lowest the ribbon is drawn, metres above the line's own floor, and
 * how many samples either side the height is averaged over (a sample is
 * about a fifth of a metre), three times. Measured on the mock ups of
 * 2026-12-05: 1.1 m keeps it clear of the grass at every flag and inside
 * every 5 ft opening. */
const FLOOR = 1.1;
const SMOOTH = 6;
/* An arrowhead every this many metres, and its length and half width. */
const ARROW_EVERY = 6;
const ARROW_L = 0.75;
const ARROW_W = 0.42;
/* How far before the gate just flown the stretch starts, and how far past
 * the gate after next it runs while it tapers to nothing. */
const LEAD = 2;
const TAIL = 6;

const INK = 0x141414;
const CREAM = 0xfff3d6;
const AMBER = 0xffb347;

const VERT = `
  attribute vec3 aOff;
  attribute float aS;
  attribute float aArrow;
  attribute vec3 aColor;
  uniform float uFrom;
  uniform float uLen;
  uniform float uTail;
  uniform float uLap;
  varying vec3 vColor;
  void main() {
    float d = mod(aS - uFrom + uLap, uLap);
    float k = d > uLen ? 0.0 : clamp((uLen - d) / uTail, 0.0, 1.0);
    /* An arrowhead is whole or not there: half an arrow is a smudge. */
    if (aArrow > 0.5) {
      k = step(0.999, k);
    }
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + aOff * k, 1.0);
  }
`;

const FRAG = `
  varying vec3 vColor;
  void main() {
    gl_FragColor = vec4(vColor, 1.0);
    #include <colorspace_fragment>
  }
`;

/*
 * The ribbon's centreline: course.line lifted to FLOOR and smoothed, with
 * its arc length. Exported for the check, which holds it to the line.
 */
export function flightPath(line) {
  const n = line.length;
  let pts = line.map((p) => ({ x: p.x, y: Math.max(p.y, FLOOR), z: p.z }));
  for (let pass = 0; pass < 3; pass += 1) {
    const next = new Array(n);
    for (let i = 0; i < n; i += 1) {
      let sum = 0;
      let cnt = 0;
      for (let k = -SMOOTH; k <= SMOOTH; k += 1) {
        const j = i + k;
        if (j >= 0 && j < n) {
          sum += pts[j].y;
          cnt += 1;
        }
      }
      next[i] = { x: pts[i].x, y: sum / cnt, z: pts[i].z };
    }
    pts = next;
  }
  const s = new Float64Array(n);
  for (let i = 1; i < n; i += 1) {
    s[i] = s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
  }
  return { pts, s };
}

/*
 * Build the ribbon's geometry: three quads a sample (ink, cream, ink) and an
 * arrowhead (ink under amber) every ARROW_EVERY metres. Every vertex is its
 * centre on the line plus an offset the shader scales to nothing outside the
 * stretch on show.
 */
function buildGeometry(pts, s) {
  const n = pts.length;
  const quads = (n - 1) * 3;
  const arrows = Math.max(0, Math.floor(s[n - 1] / ARROW_EVERY));
  const verts = quads * 4 + arrows * 6;
  const pos = new Float32Array(verts * 3);
  const off = new Float32Array(verts * 3);
  const arc = new Float32Array(verts);
  const arrow = new Float32Array(verts);
  const color = new Float32Array(verts * 3);
  const index = [];
  const ink = new THREE.Color(INK);
  const cream = new THREE.Color(CREAM);
  const amber = new THREE.Color(AMBER);
  let v = 0;
  const side = (i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    /* Across the line, level: (dz, 0, -dx) of the travel, unit length. */
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    return { x: -dz / l, z: dx / l };
  };
  const put = (c, ox, oz, sAt, isArrow, col, lift = 0) => {
    pos[v * 3] = c.x;
    pos[v * 3 + 1] = c.y + lift;
    pos[v * 3 + 2] = c.z;
    off[v * 3] = ox;
    off[v * 3 + 1] = 0;
    off[v * 3 + 2] = oz;
    arc[v] = sAt;
    arrow[v] = isArrow ? 1 : 0;
    color[v * 3] = col.r;
    color[v * 3 + 1] = col.g;
    color[v * 3 + 2] = col.b;
    v += 1;
    return v - 1;
  };
  const strip = [[-EDGE_W, -CORE_W, ink], [-CORE_W, CORE_W, cream], [CORE_W, EDGE_W, ink]];
  for (let i = 0; i < n - 1; i += 1) {
    const s1 = side(i);
    const s2 = side(i + 1);
    for (const [w0, w1, col] of strip) {
      const a0 = put(pts[i], s1.x * w0, s1.z * w0, s[i], false, col);
      const a1 = put(pts[i], s1.x * w1, s1.z * w1, s[i], false, col);
      const b0 = put(pts[i + 1], s2.x * w0, s2.z * w0, s[i + 1], false, col);
      const b1 = put(pts[i + 1], s2.x * w1, s2.z * w1, s[i + 1], false, col);
      index.push(a0, a1, b0, a1, b1, b0);
    }
  }
  let next = ARROW_EVERY / 2;
  let made = 0;
  for (let i = 0; i < n && made < arrows; i += 1) {
    if (s[i] < next) {
      continue;
    }
    next = s[i] + ARROW_EVERY;
    made += 1;
    const sd = side(i);
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const tx = (b.x - a.x) / tl;
    const tz = (b.z - a.z) / tl;
    /* The ink under, a little larger, then the amber a centimetre above it. */
    for (const [scale, lift, col] of [[1.2, 0.015, ink], [1, 0.025, amber]]) {
      const L = ARROW_L * scale;
      const W = ARROW_W * scale;
      const tip = put(pts[i], tx * L * 0.55, tz * L * 0.55, s[i], true, col, lift);
      const l = put(pts[i], -tx * L * 0.4 - sd.x * W, -tz * L * 0.4 - sd.z * W, s[i], true, col, lift);
      const r = put(pts[i], -tx * L * 0.4 + sd.x * W, -tz * L * 0.4 + sd.z * W, s[i], true, col, lift);
      index.push(tip, l, r);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
  g.setAttribute('aOff', new THREE.BufferAttribute(off.subarray(0, v * 3), 3));
  g.setAttribute('aS', new THREE.BufferAttribute(arc.subarray(0, v), 1));
  g.setAttribute('aArrow', new THREE.BufferAttribute(arrow.subarray(0, v), 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(color.subarray(0, v * 3), 3));
  g.setIndex(index);
  return g;
}

/*
 * The flight line of one course.
 *
 *   setEnabled(on)          build on first use, show or hide
 *   setTarget(i, follow)    the race's target and the gate after it, as scene
 *                           gate indices (setNextGate's two arguments)
 *   dispose()
 *   state                   { wanted, shown, lapS, from, len, at, prev, after,
 *                           stationS } for the harness
 *
 * Returns null for a course with no line to draw.
 */
export function createFlightLine({ scene, course, gates }) {
  if (!course || !Array.isArray(course.line) || course.line.length < 2 || !gates.length) {
    return null;
  }
  const stationS = course.stations.map((st) => (Number.isFinite(st.lineS) ? st.lineS : null));
  if (stationS.some((x) => x == null)) {
    return null;
  }
  let mesh = null;
  let material = null;
  let lap = 0;
  const target = { i: -1, follow: -1 };
  const state = {
    wanted: false, shown: false, lapS: 0, from: 0, len: 0, at: -1, prev: -1, after: -1, stationS,
  };

  function place() {
    if (!mesh) {
      return;
    }
    const S = stationS.length;
    const ok = state.wanted && target.i >= 0 && target.i < gates.length;
    if (ok) {
      const st = gates[target.i].flyOrder;
      const prev = (st - 1 + S) % S;
      const after = target.follow >= 0 && target.follow < gates.length
        ? gates[target.follow].flyOrder
        : (st + 1) % S;
      const from = stationS[prev] - LEAD;
      let to = stationS[after];
      while (to <= from) {
        to += lap;
      }
      state.from = from;
      state.len = Math.min(lap, to - from + TAIL);
      state.at = st;
      state.prev = prev;
      state.after = after;
      material.uniforms.uFrom.value = from;
      material.uniforms.uLen.value = state.len;
    }
    mesh.visible = ok;
    state.shown = ok;
  }

  function build() {
    const { pts, s } = flightPath(course.line);
    lap = s[s.length - 1];
    state.lapS = lap;
    /* The stations' arc lengths are on the builder's line, and the lifted
     * line is a little longer where it climbs out of a flag: each is moved to
     * the lifted length at the same sample. */
    const line = course.line;
    const raw = new Float64Array(line.length);
    for (let i = 1; i < line.length; i += 1) {
      raw[i] = raw[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y, line[i].z - line[i - 1].z);
    }
    for (let j = 0; j < stationS.length; j += 1) {
      let lo = 0;
      let hi = raw.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (raw[mid] < stationS[j] - 1e-6) {
          lo = mid + 1;
        } else {
          hi = mid;
        }
      }
      stationS[j] = s[lo];
    }
    material = new THREE.ShaderMaterial({
      uniforms: {
        uFrom: { value: 0 },
        uLen: { value: 0 },
        uTail: { value: TAIL },
        uLap: { value: Math.max(lap, 1e-3) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.DoubleSide,
      fog: false,
    });
    mesh = new THREE.Mesh(buildGeometry(pts, s), material);
    mesh.name = 'flight-line';
    /* The no ink layer: it carries its own ink. */
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
  }

  return {
    state,
    setEnabled(on) {
      state.wanted = Boolean(on);
      if (state.wanted && !mesh) {
        build();
      }
      place();
    },
    setTarget(i, follow) {
      target.i = i;
      target.follow = follow;
      place();
    },
    dispose() {
      if (mesh) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        material.dispose();
        mesh = null;
      }
    },
  };
}
