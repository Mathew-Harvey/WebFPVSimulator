/*
 * gatelights.js: the lit gate and the flight line of a race on a freestyle
 * map (./gaterace.js), drawn. The owner's ask of 2026-12-07, "the gates
 * light up in order as a fly and the flight ribbon works".
 *
 * THE LIT GATE is the race field's (src/render/scene.js): a green band round
 * the opening the race wants next with a faint wash across it, green from
 * the side it is flown from and red from the other, unlit and unfogged so
 * distance cannot take it away. On the field every gate carries a glow of
 * its own and all but one are dark. A map's gates are the town's furniture
 * (src/props/course.js) and carry none, so there is ONE glow here, moved to
 * the target when a gate counts. Every other gate wears nothing, which is
 * the owner's rule for the field too: no markings on anything but the
 * target.
 *
 * THE FLIGHT LINE is the race field's own (src/render/flightline.js), on
 * the same setting, built from the map's racing line.
 *
 * FOR THE LATENCY RULE. One mesh and one draw call for the glow, when it is
 * in view, and the flight line's one when the setting is on, the same cost
 * a race track's target and ribbon have. Nothing runs per frame: the glow is
 * moved and sized in setTarget, which is called when a gate counts and when
 * the race is put back, never in a frame that did neither. Both programs are
 * in the scene before the map's programs are warmed, so nothing is compiled
 * in flight. A map with no race builds none of this.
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
import { gateAcross, gateUp, travelAxis } from '../../game/race.js';
import { createFlightLine } from '../../render/flightline.js';

/* The race field's target colours (src/render/scene.js NEXT_COLOUR and
 * WRONG_COLOUR). */
const NEXT_COLOUR = 0x39ff8b;
const WRONG_COLOUR = 0xff5a5a;
/* How much bigger than the opening the glow is, and how hard it is driven:
 * the race field's numbers for a five inch gate (2.6 and 0.55), so a lit
 * gate on a map is the lit gate a pilot knows from a track. */
const GLOW_SIZE = 2.6;
const GLOW_GAIN = 0.55;
const GLOW_FILL = 0.16;
/* A flag's glow stands round the pole and the cloth: a little wider than it
 * is tall would be a pane beside it, so it is a square this high round the
 * pole's foot to the top of the flag. */
const FLAG_GLOW = 3.2;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
/* The race field's square glow (scene.js), word for word: a band on the
 * opening's edge and a wash across it, green from the entry face, red from
 * the other. uEdge is half the opening as a share of the plane, per axis,
 * because a map's gate need not be square. */
const FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uFront;
  uniform vec3 uBack;
  uniform float uGain;
  uniform vec2 uEdge;
  uniform float uFill;
  void main() {
    vec2 d = abs(vUv - 0.5) / uEdge;
    float r = max(d.x, d.y);
    float band = exp(-pow((r - 1.0) * max(uEdge.x, uEdge.y) / 0.055, 2.0));
    float fill = smoothstep(1.0, 0.0, r) * uFill;
    vec3 col = gl_FrontFacing ? uFront : uBack;
    gl_FragColor = vec4(col * (band + fill) * uGain, 1.0);
  }
`;

/*
 * The lights for a map's race, added to `scene`. `track` is ./gaterace.js's
 * answer. Returns { setTarget(i, follow), setFlightLine(on), flightLine,
 * dispose }, where i and follow are the race's scene indices
 * (Race.nextSceneIndex and followSceneIndex), -1 for none.
 */
export function makeGateLights(scene, track) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    uniforms: {
      uFront: { value: new THREE.Color(NEXT_COLOUR) },
      uBack: { value: new THREE.Color(WRONG_COLOUR) },
      uGain: { value: GLOW_GAIN },
      uEdge: { value: new THREE.Vector2(0.2, 0.2) },
      uFill: { value: GLOW_FILL },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  material.name = 'map race glow';
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  glow.name = 'map race glow';
  /* The no ink layer, as the field's glow: it is light, not a thing. */
  glow.layers.set(1);
  glow.matrixAutoUpdate = false;
  glow.renderOrder = 5;
  glow.visible = false;
  scene.add(glow);

  const flightLine = createFlightLine({ scene, course: track.course, gates: track.gates });

  const basis = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  function setTarget(i, follow) {
    if (flightLine) {
      flightLine.setTarget(i, follow);
    }
    const g = i >= 0 && i < track.gates.length ? track.gates[i] : null;
    if (!g) {
      glow.visible = false;
      return;
    }
    const ap = g.aperture;
    const x = gateAcross(g.heading);
    const y = gateUp(g.heading, g.pitch);
    /* The plane's +z along the way it is flown, so its front face is the one
     * seen from the side it is flown from. */
    const t = travelAxis(g.heading, g.pitch);
    basis.makeBasis(
      new THREE.Vector3(-x.x, -x.y, -x.z),
      new THREE.Vector3(y.x, y.y, y.z),
      new THREE.Vector3(-t.x, -t.y, -t.z),
    );
    quat.setFromRotationMatrix(basis);
    let w;
    let h;
    if (g.virtual && g.poleX != null) {
      /* A flag: round the pole, from its foot up. */
      at.set(g.poleX, g.position.y + FLAG_GLOW * 0.5, g.poleZ);
      w = FLAG_GLOW;
      h = FLAG_GLOW;
    } else {
      /* The opening's centre: up the gate's own up axis from its base, so a
       * dive gate's glow lies in its tilted plane. */
      at.set(
        g.position.x + y.x * ap.centreY,
        g.position.y + y.y * ap.centreY,
        g.position.z + y.z * ap.centreY,
      );
      w = ap.clearW;
      h = ap.clearH;
    }
    const s = Math.max(w, h) * GLOW_SIZE;
    size.set(s, s, 1);
    glow.matrix.compose(at, quat, size);
    glow.matrixWorldNeedsUpdate = true;
    material.uniforms.uEdge.value.set((w * 0.5) / s, (h * 0.5) / s);
    glow.visible = true;
  }

  return {
    setTarget,
    setFlightLine(on) {
      if (flightLine) {
        flightLine.setEnabled(on);
      }
    },
    flightLine,
    glow,
    dispose() {
      scene.remove(glow);
      glow.geometry.dispose();
      material.dispose();
      if (flightLine) {
        flightLine.dispose();
      }
    },
  };
}
