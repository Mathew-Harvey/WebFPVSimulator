/*
 * balloons.js (render): Balloon chase on the screen. The plane, its
 * propeller, and every balloon and pop shard, drawn from the pure game in
 * src/game/balloons.js.
 *
 * THREE DRAW CALLS, and only while the game is on. The plane is one merged
 * mesh with its colours in the vertices, the propeller is a second so it
 * can spin, and every balloon and every shard of every pop is an instance of
 * one sphere in one InstancedMesh, coloured per instance. With the game off
 * nothing here exists and nothing is added to the scene. Nothing is
 * allocated on a frame.
 *
 * The materials are celMaterial's, so the plane and the balloons are lit,
 * fogged and inked with the map they fly over. Their programs are warmed
 * when the game is switched on (see attach), which happens on a menu or at
 * a map's load, never in flight.
 *
 * Render may read frame time: the pop shards and the propeller animate on
 * it. Nothing here reaches the game's state.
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
import { celMaterial } from './celmat.js';
import { warmPrograms } from './warm.js';
import {
  BALLOON_MAX, BALLOON_R, BALLOON_LIFE_MS, BALLOON_EVERY,
} from '../game/balloons.js';

const BURSTS = 8;
const SHARDS = 8;
const INSTANCES = BALLOON_MAX + BURSTS * SHARDS;
const BURST_MS = 520;
const GROW_MS = 260;
const FADE_MS = 600;

/* The palette's party colours: sakura, mint, sky, amber, coral, lilac. */
const HUES = [0xff7aa8, 0x6fe3b4, 0x6cb8ff, 0xffb547, 0xff6f5e, 0xb79bff];
const GOLD = 0xffd23a;

const CREAM = 0xf4ecda;
const CORAL = 0xff6f7e;
const SLATE = 0x2c3644;
const GLASS = 0x5f88b0;

/* One box into the vertex lists: centre, size, colour. */
function box(pos, nor, col, cx, cy, cz, sx, sy, sz, hex) {
  const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
  g.translate(cx, cy, cz);
  const c = new THREE.Color(hex);
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  for (let i = 0; i < p.count; i += 1) {
    pos.push(p.getX(i), p.getY(i), p.getZ(i));
    nor.push(n.getX(i), n.getY(i), n.getZ(i));
    col.push(c.r, c.g, c.b);
  }
  g.dispose();
}

/*
 * The plane, nose along local +Z, up +Y, local +X its left wing. About a
 * seven metre span: a light plane, drawn a touch chunky so it reads from a
 * hundred metres away on a phone.
 */
function planeGeometry() {
  const pos = [];
  const nor = [];
  const col = [];
  /* Fuselage, in three steps toward the tail. */
  box(pos, nor, col, 0, 0, 0.6, 0.95, 0.95, 2.6, CREAM);
  box(pos, nor, col, 0, 0.05, -1.2, 0.7, 0.7, 1.4, CREAM);
  box(pos, nor, col, 0, 0.12, -2.35, 0.42, 0.42, 1.1, CREAM);
  /* Nose and spinner. */
  box(pos, nor, col, 0, -0.02, 2.1, 0.78, 0.78, 0.5, CORAL);
  box(pos, nor, col, 0, -0.02, 2.42, 0.26, 0.26, 0.2, SLATE);
  /* Cabin glass, and a stripe down each side. */
  box(pos, nor, col, 0, 0.5, 0.75, 0.82, 0.18, 1.1, GLASS);
  box(pos, nor, col, 0, -0.05, -0.2, 0.97, 0.16, 3.4, CORAL);
  /* High wing, with coral tips. */
  box(pos, nor, col, 0, 0.5, 0.45, 5.6, 0.12, 1.25, CREAM);
  box(pos, nor, col, 3.15, 0.5, 0.45, 0.7, 0.13, 1.25, CORAL);
  box(pos, nor, col, -3.15, 0.5, 0.45, 0.7, 0.13, 1.25, CORAL);
  /* Struts. */
  box(pos, nor, col, 0.9, 0.0, 0.5, 0.06, 0.95, 0.06, SLATE);
  box(pos, nor, col, -0.9, 0.0, 0.5, 0.06, 0.95, 0.06, SLATE);
  /* Tailplane and fin. */
  box(pos, nor, col, 0, 0.14, -2.75, 2.5, 0.08, 0.7, CREAM);
  box(pos, nor, col, 0, 0.62, -2.8, 0.08, 1.0, 0.8, CORAL);
  /* Wheels. */
  box(pos, nor, col, 0.55, -0.62, 1.0, 0.16, 0.38, 0.38, SLATE);
  box(pos, nor, col, -0.55, -0.62, 1.0, 0.16, 0.38, 0.38, SLATE);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

function propGeometry() {
  const g = new THREE.BoxGeometry(0.14, 1.9, 0.05);
  return g;
}

/*
 * THE SANTA CHASE'S SKIN (the North Pole Workshop, the owner's ask of
 * 2026-12-06): the same game drawn as Santa's sleigh behind six reindeer,
 * and presents for balloons. The same three draw calls: the sleigh and
 * Santa are the plane's mesh, the team is the propeller's (it bobs at a
 * gallop where the propeller spun), and a present is the balloons'
 * instance. A map asks for it with `chaseSkin: 'sleigh'`.
 *
 * Nose along local +Z as the plane's. The sleigh sits behind the game's
 * point and the team runs out ahead of it, about thirteen metres nose to
 * tail, so the whole of it reads from a hundred metres away.
 */
const RED = 0xd23c3a;
const GOLDTRIM = 0xe8b83c;
const SACK = 0xa8865a;
const FUR = 0xfbf9f4;
const SKIN = 0xf2c4a0;
const BLACK = 0x2c2a33;
const DEER = 0x8a5a3a;
const DEER_PALE = 0xe8d6b8;
const ANTLER = 0xe0cfae;

function finish(pos, nor, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/*
 * ROUND SHAPES, for the sleigh and the team. The owner, 2026-12-06, on the
 * first mock up: "now we need better models, currently it looks like poly
 * world". The first sleigh was stacked boxes. These are the shapes a comic
 * draws a sleigh and a reindeer with: a scrolled tub, curling runners, a
 * round Santa, a deer of ovals. `add` bakes any three geometry, posed by
 * a position, a rotation and a scale, into the same arrays the boxes went
 * into, so the sleigh is still one mesh and the team one more: the same two
 * draw calls, a few thousand more triangles, built once.
 */
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
function add(pos, nor, col, geo, at, rot, scale, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _e.set(rot[0], rot[1], rot[2]);
  _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(at[0], at[1], at[2]), _q, new THREE.Vector3(scale[0], scale[1], scale[2]));
  /* applyMatrix4 carries the normals through the normal matrix, so an
   * oval keeps its smooth shading. */
  g.applyMatrix4(_m);
  const c = new THREE.Color(hex);
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  for (let i = 0; i < p.count; i += 1) {
    pos.push(p.getX(i), p.getY(i), p.getZ(i));
    nor.push(n.getX(i), n.getY(i), n.getZ(i));
    col.push(c.r, c.g, c.b);
  }
  g.dispose();
}
const SPHERE = new THREE.SphereGeometry(1, 12, 8);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
const CONE = new THREE.ConeGeometry(1, 1, 10, 1);
const ball = (P, at, s, hex) => add(P[0], P[1], P[2], SPHERE, at, [0, 0, 0], s, hex);
/* A rod from a to b, radius r (r1 at b if given), `sides` round and capped
 * unless `open`. */
function rod(P, a, b, r, hex, r1 = r, sides = 8, open = false) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r, len, sides, 1, open);
  g.translate(0, len / 2, 0);
  _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  _m.compose(new THREE.Vector3(a[0], a[1], a[2]), _q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_m);
  add(P[0], P[1], P[2], g, [0, 0, 0], [0, 0, 0], [1, 1, 1], hex);
  g.dispose();
}
/* A tube through points, for runners and antlers. */
function tube(P, pts, r, hex, seg = 20) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const g = new THREE.TubeGeometry(curve, seg, r, 6, false);
  add(P[0], P[1], P[2], g, [0, 0, 0], [0, 0, 0], [1, 1, 1], hex);
  g.dispose();
}

function sleighGeometry() {
  const pos = [];
  const nor = [];
  const col = [];
  const P = [pos, nor, col];
  /* The tub: a side profile, low scrolled front, a seat, a high back that
   * curls over, extruded across the sleigh with a round bevel so its every
   * edge is a soft line. Profile in (z, y): z forward. */
  const sh = new THREE.Shape();
  sh.moveTo(-0.4, 0.25);
  sh.quadraticCurveTo(-0.05, 0.35, -0.1, 0.95);
  sh.quadraticCurveTo(-0.15, 1.25, -0.45, 1.15);
  sh.quadraticCurveTo(-0.7, 0.95, -1.2, 0.9);
  sh.lineTo(-2.6, 0.95);
  sh.quadraticCurveTo(-3.1, 1.0, -3.2, 1.8);
  sh.quadraticCurveTo(-3.25, 2.35, -3.7, 2.25);
  sh.quadraticCurveTo(-3.95, 2.1, -3.7, 1.9);
  sh.quadraticCurveTo(-3.55, 1.2, -3.55, 0.25);
  sh.lineTo(-0.4, 0.25);
  const tub = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2, curveSegments: 10 });
  /* the shape is drawn in x,y: turn it so its x runs along z */
  tub.rotateY(-Math.PI / 2);
  tub.translate(0.75, 0, 0);
  add(pos, nor, col, tub, [0, 0, 0], [0, 0, 0], [1, 1, 1], RED);
  tub.dispose();
  /* Gold piping along the tub's rim on each side, and a scroll on the
   * front. */
  for (const x of [0.86, -0.86]) {
    tube(P, [[x, 1.12, -0.2], [x, 0.97, -0.7], [x, 0.98, -1.6], [x, 1.0, -2.6], [x, 1.6, -3.15], [x, 2.25, -3.55]], 0.05, GOLDTRIM);
    tube(P, [[x, 0.45, -0.6], [x, 0.45, -2.0], [x, 0.45, -3.3]], 0.05, GOLDTRIM, 6);
  }
  add(pos, nor, col, new THREE.TorusGeometry(0.22, 0.05, 6, 14), [0, 1.0, -0.05], [0, Math.PI / 2, 0], [1, 1, 1], GOLDTRIM);
  /* The runners: long, and curling up and back over at the front. */
  for (const x of [0.7, -0.7]) {
    tube(P, [[x, -0.12, -3.7], [x, -0.18, -2.0], [x, -0.15, -0.3], [x, 0.15, 0.35], [x, 0.65, 0.4], [x, 0.75, 0.05], [x, 0.55, -0.1]], 0.07, GOLDTRIM, 30);
    for (const z of [-0.9, -2.0, -3.1]) {
      rod(P, [x, -0.15, z], [x * 0.95, 0.3, z], 0.045, GOLDTRIM);
    }
  }
  /* The sack behind Santa, bulging, its neck tied, presents spilling. */
  ball(P, [0, 1.65, -2.85], [0.62, 0.62, 0.5], SACK);
  rod(P, [0, 2.15, -2.9], [0, 2.45, -2.95], 0.12, SACK, 0.2);
  add(pos, nor, col, new THREE.TorusGeometry(0.13, 0.04, 5, 10), [0, 2.2, -2.9], [Math.PI / 2, 0, 0], [1, 1, 1], GOLDTRIM);
  box(pos, nor, col, 0.45, 2.15, -2.55, 0.36, 0.36, 0.36, 0x2f8a5a);
  box(pos, nor, col, -0.4, 2.05, -2.6, 0.3, 0.3, 0.3, 0x3f6ab0);
  /* Santa: a round coat, a belt, a white beard and fur, a face, the hat
   * flopping back with its bobble, arms out to the reins, black mitts. */
  ball(P, [0, 1.55, -1.85], [0.55, 0.62, 0.48], RED);
  add(pos, nor, col, new THREE.TorusGeometry(0.5, 0.07, 6, 18), [0, 1.35, -1.85], [Math.PI / 2, 0, 0], [1.05, 0.92, 1], BLACK);
  box(pos, nor, col, 0, 1.35, -1.4, 0.2, 0.18, 0.08, GOLDTRIM);
  ball(P, [0, 2.25, -1.8], [0.3, 0.3, 0.3], SKIN);
  ball(P, [0, 2.05, -1.58], [0.3, 0.32, 0.2], FUR);
  ball(P, [0.0, 2.27, -1.52], [0.07, 0.06, 0.06], 0xe07a6a);
  add(pos, nor, col, new THREE.TorusGeometry(0.28, 0.08, 6, 14), [0, 2.45, -1.82], [Math.PI / 2, 0, 0], [1, 1, 1], FUR);
  add(pos, nor, col, CONE, [0, 2.75, -1.95], [-0.7, 0, 0], [0.27, 0.6, 0.27], RED);
  ball(P, [0, 2.88, -2.3], [0.11, 0.11, 0.11], FUR);
  for (const s of [1, -1]) {
    rod(P, [s * 0.45, 1.8, -1.8], [s * 0.38, 1.45, -1.25], 0.13, RED, 0.11);
    ball(P, [s * 0.36, 1.42, -1.18], [0.12, 0.12, 0.12], BLACK);
    ball(P, [s * 0.3, 1.1, -1.55], [0.2, 0.2, 0.32], BLACK);
  }
  /* The shafts from the sleigh to the team. */
  rod(P, [0.45, 0.75, -0.2], [0.45, 0.85, 1.3], 0.04, GOLDTRIM);
  rod(P, [-0.45, 0.75, -0.2], [-0.45, 0.85, 1.3], 0.04, GOLDTRIM);
  return finish(pos, nor, col);
}

/* One reindeer in the flying stretch, nose +Z, at (x, y, z): a body of
 * ovals, a neck reaching forward, a long head, legs tucked in front and
 * stretched behind, branched antlers, a red collar and a gold bell. */
function reindeer(pos, nor, col, x, y, z) {
  const P = [pos, nor, col];
  ball(P, [x, y, z], [0.3, 0.32, 0.72], DEER);
  ball(P, [x, y - 0.12, z + 0.05], [0.26, 0.22, 0.58], DEER_PALE);
  ball(P, [x, y + 0.1, z - 0.72], [0.1, 0.12, 0.1], DEER_PALE);
  rod(P, [x, y + 0.1, z + 0.5], [x, y + 0.55, z + 0.85], 0.15, DEER, 0.12);
  ball(P, [x, y + 0.62, z + 1.0], [0.16, 0.16, 0.3], DEER);
  ball(P, [x, y + 0.56, z + 1.26], [0.11, 0.1, 0.12], DEER_PALE);
  ball(P, [x, y + 0.6, z + 1.37], [0.06, 0.05, 0.05], BLACK);
  for (const s of [1, -1]) {
    add(pos, nor, col, CONE, [x + s * 0.13, y + 0.8, z + 0.92], [0, 0, s * -0.9], [0.05, 0.16, 0.04], DEER);
    /* legs: front tucked, back stretched */
    rod(P, [x + s * 0.14, y - 0.1, z + 0.45], [x + s * 0.14, y - 0.42, z + 0.7], 0.07, DEER, 0.05);
    rod(P, [x + s * 0.14, y - 0.42, z + 0.7], [x + s * 0.14, y - 0.5, z + 0.95], 0.05, BLACK, 0.045);
    rod(P, [x + s * 0.14, y - 0.12, z - 0.45], [x + s * 0.14, y - 0.3, z - 1.0], 0.08, DEER, 0.05);
    rod(P, [x + s * 0.14, y - 0.3, z - 1.0], [x + s * 0.14, y - 0.34, z - 1.2], 0.05, BLACK, 0.045);
    /* antlers: a beam back and up, two tines */
    tube(P, [[x + s * 0.08, y + 0.75, z + 0.95], [x + s * 0.2, y + 1.0, z + 0.85], [x + s * 0.32, y + 1.25, z + 0.7], [x + s * 0.4, y + 1.45, z + 0.75]], 0.03, ANTLER, 8);
    rod(P, [x + s * 0.2, y + 1.0, z + 0.85], [x + s * 0.24, y + 1.2, z + 1.0], 0.025, ANTLER, 0.015);
    rod(P, [x + s * 0.3, y + 1.22, z + 0.72], [x + s * 0.42, y + 1.32, z + 0.9], 0.025, ANTLER, 0.015);
  }
  add(pos, nor, col, new THREE.TorusGeometry(0.17, 0.045, 5, 12), [x, y + 0.3, z + 0.65], [0.75, 0, 0], [1, 1, 1], RED);
  ball(P, [x, y + 0.12, z + 0.78], [0.08, 0.08, 0.08], GOLDTRIM);
}

/* The team, three pairs on a harness line, as the second mesh. Its
 * origin is the sleigh's, so it bobs about the same point. */
function teamGeometry() {
  const pos = [];
  const nor = [];
  const col = [];
  for (let k = 0; k < 3; k += 1) {
    const z = 2.3 + k * 2.4;
    reindeer(pos, nor, col, 0.62, 1.1 + k * 0.1, z);
    reindeer(pos, nor, col, -0.62, 1.1 + k * 0.1, z);
  }
  /* The harness lines, gold, from the shafts out to the lead pair. */
  rod([pos, nor, col], [0.45, 0.85, 1.3], [0.62, 1.4, 8.0], 0.03, GOLDTRIM);
  rod([pos, nor, col], [-0.45, 0.85, 1.3], [-0.62, 1.4, 8.0], 0.03, GOLDTRIM);
  return finish(pos, nor, col);
}

/*
 * A present, the balloon's instance: a box with its ribbon both ways and a
 * bow. Its size is the balloon's (a radius one cube, scaled by the balloon's
 * own scale), and it takes the balloon's colour per instance; the ribbon is
 * the same colour taken darker by its vertex colour, as the cel shading
 * would darken it, so one instanced draw still carries it.
 */
function presentGeometry() {
  const pos = [];
  const nor = [];
  const col = [];
  const paper = 0xffffff;
  const band = 0x5a5a5a;
  box(pos, nor, col, 0, 0, 0, 1.6, 1.4, 1.6, paper);
  box(pos, nor, col, 0, 0, 0, 0.3, 1.44, 1.64, band);
  box(pos, nor, col, 0, 0, 0, 1.64, 1.44, 0.3, band);
  box(pos, nor, col, 0.25, 0.85, 0, 0.45, 0.3, 0.25, band);
  box(pos, nor, col, -0.25, 0.85, 0, 0.45, 0.3, 0.25, band);
  /* The little parachute it falls under (the owner's pick of decision 4 in
   * the design: presents fall, and the pilot dives after them): a dome in
   * the present's own colour, paler, and four cords to the box's corners.
   * Cheap on purpose, 64 triangles: the mesh is instanced for every
   * balloon and shard slot, 112, live or not, so each triangle here is 112
   * in every view. Eight panels a canopy has anyway, and a cord is three
   * sided and open, which the pen draws as a line. */
  const P = [pos, nor, col];
  const dome = new THREE.SphereGeometry(1.5, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  add(pos, nor, col, dome, [0, 2.4, 0], [0, 0, 0], [1, 0.55, 1], 0xf4f0ea);
  dome.dispose();
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    rod(P, [sx * 0.75, 0.7, sz * 0.75], [sx * 1.05, 2.4, sz * 1.05], 0.035, band, 0.035, 3, true);
  }
  return finish(pos, nor, col);
}

/* A tiny LCG for the shards' spread: render only, so it needs no more. */
let shardSeed = 1;
function rnd() {
  shardSeed = (Math.imul(shardSeed, 1664525) + 1013904223) >>> 0;
  return shardSeed / 4294967296;
}

export class BalloonView {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'balloonChase';

    this.planeMat = celMaterial({ color: 0xffffff, spec: 0.25, specWidth: 0.02 });
    this.planeMat.vertexColors = true;
    this.plane = new THREE.Mesh(planeGeometry(), this.planeMat);
    this.plane.matrixAutoUpdate = false;
    this.plane.castShadow = false;
    this.propMat = celMaterial({ color: SLATE });
    this.prop = new THREE.Mesh(propGeometry(), this.propMat);
    this.prop.matrixAutoUpdate = false;
    this.group.add(this.plane, this.prop);

    this.balloonMat = celMaterial({ color: 0xffffff, spec: 0.6, specWidth: 0.04, rim: 0.4 });
    this.balloonGeo = new THREE.SphereGeometry(1, 10, 8);
    this.balloons = new THREE.InstancedMesh(this.balloonGeo, this.balloonMat, INSTANCES);
    this.balloons.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.balloons.frustumCulled = false;
    this.balloons.castShadow = false;
    const c = new THREE.Color();
    for (let i = 0; i < INSTANCES; i += 1) {
      this.balloons.setColorAt(i, c.setHex(HUES[i % HUES.length]));
    }
    this.balloons.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.balloons);

    /* Bursts: a ring of BURSTS, each SHARDS shards. */
    this.burstAt = new Float64Array(BURSTS).fill(-1e9);
    this.burstNext = 0;
    this.shardP = new Float32Array(BURSTS * SHARDS * 3);
    this.shardV = new Float32Array(BURSTS * SHARDS * 3);
    this.colorSet = new Uint8Array(INSTANCES).fill(255);

    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.s = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.fwd = new THREE.Vector3();
    this.left = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.tmpC = new THREE.Color();
    this.propAngle = 0;
    this.scene = null;
    this.skin = 'plane';
    this.planeGeo = this.plane.geometry;
    this.propGeo = this.prop.geometry;
    this.sleighGeo = null;
  }

  /*
   * Which skin is drawn: 'plane' (the balloon chase) or 'sleigh' (the
   * Santa chase). Between rounds, from the map; geometry is built the
   * first time a skin is asked for and kept, nothing on a frame.
   */
  setSkin(skin) {
    const want = skin === 'sleigh' ? 'sleigh' : 'plane';
    if (want === this.skin) {
      return;
    }
    if (want === 'sleigh' && !this.sleighGeo) {
      this.sleighGeo = { body: sleighGeometry(), team: teamGeometry(), gift: presentGeometry() };
      this.teamMat = celMaterial({ color: 0xffffff });
      this.teamMat.vertexColors = true;
      this.giftMat = celMaterial({ color: 0xffffff, spec: 0.25, specWidth: 0.03 });
      this.giftMat.vertexColors = true;
    }
    const sl = want === 'sleigh';
    this.plane.geometry = sl ? this.sleighGeo.body : this.planeGeo;
    this.prop.geometry = sl ? this.sleighGeo.team : this.propGeo;
    this.prop.material = sl ? this.teamMat : this.propMat;
    this.balloons.geometry = sl ? this.sleighGeo.gift : this.balloonGeo;
    this.balloons.material = sl ? this.giftMat : this.balloonMat;
    this.skin = want;
  }

  /* Into a map's scene, with the programs linked before anything flies. */
  attach(scene, renderer, camera, target) {
    this.detach();
    this.scene = scene;
    scene.add(this.group);
    if (renderer && camera) {
      warmPrograms(renderer, scene, camera, target || null);
    }
  }

  detach() {
    if (this.scene) {
      this.scene.remove(this.group);
      this.scene = null;
    }
  }

  dispose() {
    this.detach();
    this.planeGeo.dispose();
    this.propGeo.dispose();
    this.balloonGeo.dispose();
    if (this.sleighGeo) {
      this.sleighGeo.body.dispose();
      this.sleighGeo.team.dispose();
      this.sleighGeo.gift.dispose();
      this.teamMat.dispose();
      this.giftMat.dispose();
    }
    this.balloons.dispose();
    this.planeMat.dispose();
    this.propMat.dispose();
    this.balloonMat.dispose();
  }

  /* A pop at (x, y, z), from the game's pop list. nowMs is wall time. */
  pop(p, nowMs) {
    const b = this.burstNext;
    this.burstNext = (b + 1) % BURSTS;
    this.burstAt[b] = nowMs;
    const hex = p.gold ? GOLD : HUES[p.hue % HUES.length];
    for (let k = 0; k < SHARDS; k += 1) {
      const j = (b * SHARDS + k) * 3;
      this.shardP[j] = p.x;
      this.shardP[j + 1] = p.y;
      this.shardP[j + 2] = p.z;
      /* A point in the unit ball, pushed out to the shell. */
      let x = 0;
      let y = 0;
      let z = 0;
      let m = 0;
      for (let t = 0; t < 8; t += 1) {
        x = rnd() * 2 - 1;
        y = rnd() * 2 - 1;
        z = rnd() * 2 - 1;
        m = x * x + y * y + z * z;
        if (m > 0.05 && m <= 1) {
          break;
        }
      }
      const r = (3.5 + rnd() * 2.5) / Math.sqrt(m || 1);
      this.shardV[j] = x * r;
      this.shardV[j + 1] = y * r + 1.5;
      this.shardV[j + 2] = z * r;
      const idx = BALLOON_MAX + b * SHARDS + k;
      this.balloons.setColorAt(idx, this.tmpC.setHex(hex));
    }
    this.balloons.instanceColor.needsUpdate = true;
  }

  /*
   * Once a drawn frame. t: where this frame is between the game's last two
   * feeds, 0 to 1 and a little past. dtMs and nowMs: wall time.
   */
  frame(game, t, dtMs, nowMs) {
    const u = t < 0 ? 0 : (t > 2 ? 2 : t);
    /* The plane. */
    const px = game.pPrev[0] + (game.p[0] - game.pPrev[0]) * u;
    const py = game.pPrev[1] + (game.p[1] - game.pPrev[1]) * u;
    const pz = game.pPrev[2] + (game.p[2] - game.pPrev[2]) * u;
    let hx = game.hxPrev + (game.hx - game.hxPrev) * u;
    let hz = game.hzPrev + (game.hz - game.hzPrev) * u;
    const hm = Math.hypot(hx, hz) || 1;
    hx /= hm;
    hz /= hm;
    const pitch = game.vy / Math.max(game.v, 1);
    this.fwd.set(hx, pitch, hz).normalize();
    /* Right is fwd x worldUp; the plane banks its up toward the side it
     * turns to, positive bankTan being a turn to the right. */
    const rx = -hz;
    const rz = hx;
    const bank = Math.atan(game.bankPrev + (game.bankTan - game.bankPrev) * u);
    const cb = Math.cos(bank);
    const sb = Math.sin(bank);
    /* Up before the bank, square to the nose: right x fwd. */
    const ux0 = -this.fwd.y * rz;
    const uy0 = rz * this.fwd.x - rx * this.fwd.z;
    const uz0 = rx * this.fwd.y;
    this.up.set(ux0 * cb + rx * sb, uy0 * cb, uz0 * cb + rz * sb).normalize();
    this.left.crossVectors(this.up, this.fwd).normalize();
    this.m.makeBasis(this.left, this.up, this.fwd);
    this.m.setPosition(px, py, pz);
    this.plane.matrix.copy(this.m);
    this.plane.matrixWorldNeedsUpdate = true;
    /* The prop, on the spinner, turning about the nose. */
    this.propAngle += dtMs * 0.06;
    if (this.propAngle > 1e4) {
      this.propAngle -= 1e4;
    }
    /* The blade's long axis is local Y: spin it about local Z, then into
     * the plane's own basis. */
    this.m.makeBasis(this.left, this.up, this.fwd);
    if (this.skin === 'sleigh') {
      /* The team bobs at a gallop and rocks nose to tail: the propeller's
       * clock, a rise of a hand's width, a few degrees of pitch. */
      const ph = this.propAngle * 0.16;
      const bob = 0.14 * Math.sin(ph);
      this.q.setFromAxisAngle(this.s.set(1, 0, 0), 0.05 * Math.cos(ph));
      this.prop.matrix.makeRotationFromQuaternion(this.q).premultiply(this.m);
      this.prop.matrix.setPosition(px + this.up.x * bob, py + this.up.y * bob, pz + this.up.z * bob);
    } else {
      this.q.setFromAxisAngle(this.s.set(0, 0, 1), this.propAngle);
      this.prop.matrix.makeRotationFromQuaternion(this.q).premultiply(this.m);
      this.prop.matrix.setPosition(
        px + this.fwd.x * 2.55,
        py + this.fwd.y * 2.55,
        pz + this.fwd.z * 2.55,
      );
    }
    this.prop.matrixWorldNeedsUpdate = true;

    /* The balloons. */
    const inst = this.balloons;
    let colours = false;
    this.q.identity();
    for (let i = 0; i < BALLOON_MAX; i += 1) {
      const born = game.born[i];
      if (born < 0) {
        this.s.set(0, 0, 0);
      } else {
        const age = game.clockMs - BALLOON_EVERY + BALLOON_EVERY * u - born;
        let k = age < GROW_MS ? 0.25 + 0.75 * (age / GROW_MS) : 1;
        const left = BALLOON_LIFE_MS - age;
        if (left < FADE_MS) {
          k *= left > 0 ? left / FADE_MS : 0;
        }
        const r = BALLOON_R * k * (game.gold[i] ? 1.12 : 1);
        this.s.set(r, r * 1.18, r);
        this.v.set(
          game.bxPrev[i] + (game.bx[i] - game.bxPrev[i]) * u,
          game.byPrev[i] + (game.by[i] - game.byPrev[i]) * u,
          game.bzPrev[i] + (game.bz[i] - game.bzPrev[i]) * u,
        );
        const want = game.gold[i] ? 6 : game.hue[i];
        if (this.colorSet[i] !== want) {
          this.colorSet[i] = want;
          inst.setColorAt(i, this.tmpC.setHex(want === 6 ? GOLD : HUES[want]));
          colours = true;
        }
      }
      this.m.compose(this.v, this.q, this.s);
      inst.setMatrixAt(i, this.m);
    }
    /* The shards: out, slowing, falling, shrinking. */
    const dt = dtMs / 1000;
    const drag = Math.exp(-dt * 3.2);
    for (let b = 0; b < BURSTS; b += 1) {
      const age = nowMs - this.burstAt[b];
      const live = age >= 0 && age < BURST_MS;
      const k = live ? 1 - age / BURST_MS : 0;
      for (let s = 0; s < SHARDS; s += 1) {
        const j = (b * SHARDS + s) * 3;
        if (live) {
          this.shardV[j] *= drag;
          this.shardV[j + 1] = this.shardV[j + 1] * drag - 9.81 * dt * 0.6;
          this.shardV[j + 2] *= drag;
          this.shardP[j] += this.shardV[j] * dt;
          this.shardP[j + 1] += this.shardV[j + 1] * dt;
          this.shardP[j + 2] += this.shardV[j + 2] * dt;
        }
        const r = 0.13 * k;
        this.s.set(r, r * 0.6, r);
        this.v.set(this.shardP[j], this.shardP[j + 1], this.shardP[j + 2]);
        this.m.compose(this.v, this.q, this.s);
        inst.setMatrixAt(BALLOON_MAX + b * SHARDS + s, this.m);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (colours) {
      inst.instanceColor.needsUpdate = true;
    }
  }
}
