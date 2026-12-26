/*
 * inview.js: draw only the part of a map wide batch that is in view.
 *
 * WHAT WAS WRONG. The town is merged a material at a time, wherever a thing
 * stands (MERGE_CELL in ../maps/city/index.js), because a draw call was what
 * it was short of. Each of those batches is as wide as the town, so none was
 * ever out of view: measured on 2026-12-22 at seven places in the town on
 * Medium, about 870,000 of a frame's 980,000 triangles were in them, every
 * frame, whichever way the craft looked. Everything behind the pilot went
 * through the vertex stage and was thrown away after.
 *
 * The bake found that and could not have it: cut into cells, those batches
 * came to hundreds more draw calls. So they are not cut. Their triangles are
 * put in order, cell by cell of a grid over the map, along a curve that keeps
 * neighbours together, and just before a batch is drawn the runs of it that
 * are in view are asked for: the first through three's own draw range, the
 * others by one more call with everything still bound, which is one call
 * whatever their number where WEBGL_multi_draw is to be had, and one each
 * where it is not.
 *
 * THE PICTURE IS THE SAME ONE. A run is left out only when the box round all
 * of its cell is outside the camera's own frustum, so not one of its
 * triangles could have covered a pixel. A triangle that reaches well out of
 * its cell, a hill's or a road's, is kept with those that are always drawn.
 *
 * WHAT IT COSTS. Some three hundred boxes against six planes once a frame, and
 * then a walk down each batch's short list of cells. Nothing is allocated.
 *
 * On Low the bake already trims these batches to the fog (fogBanded in
 * ../maps/city/bake.js), by bands along one axis. `fogCut` is that rule in
 * this grid, with its reason, and takes its place.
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

/* A cell's side, and how far a triangle may reach out of it, in metres. */
const CELL = 24;
const LAP = 8;
/* A batch with fewer triangles is not worth a second look. */
const LEAST = 400;
/* Two runs with no more than this between them, in vertices, are drawn as
 * one: that many triangles cost less than asking again. */
const GAP = 3 * 300;

const plainBefore = THREE.Object3D.prototype.onBeforeRender;
const plainAfter = THREE.Object3D.prototype.onAfterRender;

/* How far along Hilbert's curve a cell of a grid `n` a side lies, `n` a power
 * of two: cells near one another on the map are mostly near one another on
 * it, so what is in view is a few long runs and not many short ones. */
function along(n, x, y) {
  let d = 0;
  for (let s = n >> 1; s > 0; s >>= 1) {
    const rx = (x & s) > 0 ? 1 : 0;
    const ry = (y & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        x = n - 1 - x;
        y = n - 1 - y;
      }
      const t = x;
      x = y;
      y = t;
    }
  }
  return d;
}

/*
 * Which of some boxes a camera can see: six numbers each in `boxes`, and one
 * more at the end of the answer that is always seen. Worked out once for a
 * pose, and `seen.rev` goes up only when the answer is another one: most
 * frames of a flight it is not. `matrix`, for boxes that move with a mesh, is the mesh's.
 */
function watcher(boxes, matrix) {
  const K = boxes.length / 6;
  const list = new Uint8Array(K + 1).fill(1);
  const seen = { list, rev: 1 };
  const pose = new Float64Array(33);
  const view = new THREE.Matrix4();
  const whole = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  let of = null;
  return (camera, far = Infinity) => {
    const v = matrix ? view.multiplyMatrices(camera.matrixWorldInverse, matrix) : camera.matrixWorldInverse;
    const a = v.elements;
    const p = camera.projectionMatrix.elements;
    let same = of === camera && pose[32] === far;
    for (let i = 0; i < 16 && same; i += 1) {
      same = pose[i] === a[i] && pose[16 + i] === p[i];
    }
    if (same) {
      return seen;
    }
    of = camera;
    pose.set(a, 0);
    pose.set(p, 16);
    pose[32] = far;
    frustum.setFromProjectionMatrix(whole.multiplyMatrices(camera.projectionMatrix, v), camera.coordinateSystem);
    let changed = 0;
    for (let i = 0; i < K; i += 1) {
      const j = i * 6;
      let inside = 1;
      for (let q = 0; q < 6 && inside; q += 1) {
        const { normal: n, constant } = frustum.planes[q];
        const d = n.x * (n.x > 0 ? boxes[j + 3] : boxes[j]) + n.y * (n.y > 0 ? boxes[j + 4] : boxes[j + 1])
          + n.z * (n.z > 0 ? boxes[j + 5] : boxes[j + 2]) + constant;
        if (d < 0) {
          inside = 0;
        }
      }
      if (inside && far < Infinity) {
        /* its nearest depth into the screen, against where the fog is solid */
        const d = -(a[2] * (a[2] < 0 ? boxes[j] : boxes[j + 3]) + a[6] * (a[6] < 0 ? boxes[j + 1] : boxes[j + 4])
          + a[10] * (a[10] < 0 ? boxes[j + 2] : boxes[j + 5]) + a[14]);
        if (d > far) {
          inside = 0;
        }
      }
      changed |= list[i] ^ inside;
      list[i] = inside;
    }
    seen.rev += changed;
    return seen;
  };
}

/*
 * What draws a mesh in runs. `ids[i]` is the box that the run from
 * `starts[i]` to `starts[i + 1]` is in, and `look` says which are seen.
 */
function drawer(renderer) {
  const gl = renderer.getContext();
  /* Asked for again when three has new extensions, which is after a lost
   * graphics context comes back: the old one's call draws nothing, says
   * nothing, and left the town with one house in three. */
  let from = renderer.extensions;
  let multi = from.get('WEBGL_multi_draw');
  const tally = { triangles: 0, runs: 0, frame: -1 };

  function attach(o, ids, starts, look) {
    const g = o.geometry;
    const ix = g.index;
    const range = g.drawRange;
    const type = ix && (ix.array instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT);
    const bytes = ix ? ix.array.BYTES_PER_ELEMENT : 1;
    /* The runs in view: the first, and those past it, kept until what is in
     * view changes. A frame walked every batch's cells for the same answer. */
    const offs = new Int32Array(Math.max(1, ids.length - 1));
    const lens = new Int32Array(offs.length);
    let rev = 0;
    let n = 0;
    let first = 0;
    let len = 0;
    let past = 0;
    let more = 0;
    function walk(list) {
      n = 0;
      first = 0;
      len = 0;
      past = 0;
      for (let i = 0; i < ids.length; i += 1) {
        if (list[ids[i]] === 0) {
          continue;
        }
        const s = starts[i];
        const e = starts[i + 1];
        if (n === 0) {
          first = s;
          len = e - s;
          n = 1;
        } else if (n === 1 && s - first - len <= GAP) {
          len = e - first;
        } else if (n > 1 && s - offs[n - 2] - lens[n - 2] <= GAP) {
          lens[n - 2] = e - offs[n - 2];
        } else {
          offs[n - 1] = s;
          lens[n - 1] = e - s;
          n += 1;
        }
      }
      for (let i = 0; i < n - 1; i += 1) {
        past += lens[i];
        offs[i] *= bytes;
      }
    }
    o.onBeforeRender = (r, scene, camera) => {
      more = 0;
      if (!camera.isPerspectiveCamera) {
        return;
      }
      const seen = look(scene, camera);
      if (seen.rev !== rev) {
        rev = seen.rev;
        walk(seen.list);
      }
      range.start = first;
      /* three leaves a range of less than nothing undrawn */
      range.count = n ? len : -1;
      more = Math.max(0, n - 1);
      if (tally.frame !== r.info.render.frame) {
        tally.frame = r.info.render.frame;
        tally.triangles = 0;
        tally.runs = 0;
      }
      tally.triangles += len / 3;
      tally.runs += n;
    };
    /* three has drawn the first run and left everything bound. The range is
     * put back, for whatever else draws from this geometry. */
    o.onAfterRender = (r) => {
      range.start = 0;
      range.count = Infinity;
      if (more === 0) {
        return;
      }
      if (from !== r.extensions) {
        from = r.extensions;
        multi = from.get('WEBGL_multi_draw');
      }
      if (multi && ix) {
        multi.multiDrawElementsWEBGL(gl.TRIANGLES, lens, 0, type, offs, 0, more);
      } else if (multi) {
        multi.multiDrawArraysWEBGL(gl.TRIANGLES, offs, 0, lens, 0, more);
      } else {
        for (let i = 0; i < more; i += 1) {
          if (ix) {
            gl.drawElements(gl.TRIANGLES, lens[i], type, offs[i]);
          } else {
            gl.drawArrays(gl.TRIANGLES, offs[i], lens[i]);
          }
        }
      }
      r.info.update(past, gl.TRIANGLES, 1);
      tally.triangles += past / 3;
      more = 0;
    };
  }
  return { attach, tally, multi: Boolean(multi) };
}

/*
 * THE SKY LAST. The dome, the clouds and the painted ridges were laid down
 * before the world and then built over: every pixel of a wall paid for the
 * sky behind it as well. Here they come after everything solid, and the
 * depth test throws away all of them that is hidden, before it is shaded.
 *
 * The picture is the same one, which takes some care. The dome writes its
 * depth at 500 m as it always did, so what stood past it still does not
 * show. A cloud never wrote any, so everything in the world was in front of
 * it: now that it is asked, it answers with a depth a little inside the
 * dome's, whatever its own. `ridges` are drawn before the dome, by theirs.
 *
 * `ground`, where a map has it apart, is drawn between the two: what stands
 * on it hides a good deal of it.
 */
const GROUND = 20;
const SKY = 40;
const CLOUD_AT = 490;
export function skyLast(sky, ridges = null, ground = [], cloudAt = CLOUD_AT) {
  for (const g of ground) {
    g.traverse((o) => {
      o.renderOrder += GROUND;
    });
  }
  if (ridges) {
    ridges.traverse((o) => {
      o.renderOrder = SKY - 1;
    });
  }
  sky.dome.renderOrder = SKY;
  sky.clouds.traverse((o) => {
    if (o.userData.puffs) {
      o.renderOrder = SKY + 1;
      o.material.vertexShader = o.material.vertexShader.replace('gl_Position = projectionMatrix * mv;', `gl_Position = projectionMatrix * mv;
    vec4 at = projectionMatrix * vec4( mv.xyz * ( ${cloudAt.toFixed(1)} / length( mv.xyz ) ), 1.0 );
    gl_Position.z = at.z / at.w * gl_Position.w;`);
    }
  });
}

/*
 * The heaped clouds (./comicsky.js) in runs too. They are one mesh all the
 * way round the sky, with no depth of their own, laid down far to near: that
 * order is what puts one in front of another, so it is kept: a run is a
 * puff, and a puff is in view when the box round its heap is.
 */
export function skyInView(renderer, sky) {
  sky.traverse((o) => {
    const puffs = o.userData.puffs;
    if (!puffs) {
      return;
    }
    const { starts, heaps } = puffs;
    const pos = o.geometry.attributes.position;
    const ix = o.geometry.index;
    const n = Math.max(...heaps) + 1;
    const round = Array.from({ length: n }, () => new THREE.Box3());
    const at = new THREE.Vector3();
    for (let i = 0; i < heaps.length; i += 1) {
      for (let k = starts[i]; k < starts[i + 1]; k += 1) {
        round[heaps[i]].expandByPoint(at.fromBufferAttribute(pos, ix ? ix.getX(k) : k));
      }
    }
    const boxes = new Float32Array(n * 6);
    round.forEach((box, i) => {
      box.expandByScalar(0.1);
      box.min.toArray(boxes, i * 6);
      box.max.toArray(boxes, i * 6 + 3);
    });
    const see = watcher(boxes, o.matrixWorld);
    drawer(renderer).attach(o, heaps, starts, (scene, camera) => see(camera));
  });
}

const sizeOf = (o) => o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();

function fits(o, uses) {
  const g = o.geometry;
  const m = o.material;
  if (!o.isMesh || !o.userData.still || o.isInstancedMesh || o.isSkinnedMesh || !g || Array.isArray(m) || m.transparent || m.wireframe
    || o.castShadow || !o.frustumCulled || uses.get(g) !== 1 || g.groups.length > 0
    || Object.keys(g.morphAttributes).length > 0 || !g.attributes.position
    || (o.onBeforeRender !== plainBefore && !g.userData.fogBands) || o.onAfterRender !== plainAfter) {
    return false;
  }
  for (const a of Object.values(g.attributes)) {
    if (a.isInterleavedBufferAttribute) {
      return false;
    }
  }
  const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
  if (!Number.isInteger(n) || n < LEAST) {
    return false;
  }
  if (!g.boundingSphere) {
    g.computeBoundingSphere();
  }
  return true;
}

/*
 * Ready every batch under `root` this is for: those marked `userData.still`,
 * which nothing will ever move. Call it once the map is merged,
 * with its world matrices up to date, before anything is drawn and before
 * anything is added to a geometry that goes by its vertices' order.
 *
 * `most` is how many cells a map may be across: past that they are made
 * bigger. A mountain a kilometre wide in cells made for a street is thousands
 * of boxes to ask about each frame, for a view that takes in half of it.
 */
export function drawInView(renderer, root, { fogCut = false, most = Infinity } = {}) {
  const uses = new Map();
  root.traverse((o) => {
    if (o.isMesh && o.geometry) {
      uses.set(o.geometry, (uses.get(o.geometry) ?? 0) + 1);
    }
  });
  const batches = [];
  root.traverse((o) => {
    if (fits(o, uses)) {
      batches.push(o);
    }
  });
  let cell = CELL;
  if (most < Infinity) {
    const all = new THREE.Box3();
    const ball = new THREE.Sphere();
    for (const o of batches) {
      all.union(ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld).getBoundingBox(new THREE.Box3()));
    }
    cell = Math.max(CELL, (all.max.x - all.min.x) / most, (all.max.z - all.min.z) / most);
  }
  const lap = (cell * LAP) / CELL;

  /* Where every triangle's middle is, and so how big the grid has to be. */
  const at = new THREE.Vector3();
  const found = batches.filter((o) => sizeOf(o) > cell * 1.5).map((o) => {
    const g = o.geometry;
    const pos = g.attributes.position;
    const ix = g.index;
    const n = pos.count;
    const P = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      at.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3);
    }
    const tris = (ix ? ix.count : n) / 3;
    return { o, g, ix, P, tris, cx: new Int16Array(tris), cz: new Int16Array(tris), id: new Uint16Array(tris) };
  });
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  const vert = (b, t, k) => 3 * (b.ix ? b.ix.array[t * 3 + k] : t * 3 + k);
  for (const b of found) {
    for (let t = 0; t < b.tris; t += 1) {
      const i = vert(b, t, 0);
      const j = vert(b, t, 1);
      const k = vert(b, t, 2);
      const cx = Math.floor((b.P[i] + b.P[j] + b.P[k]) / 3 / cell);
      const cz = Math.floor((b.P[i + 2] + b.P[j + 2] + b.P[k + 2]) / 3 / cell);
      b.cx[t] = cx;
      b.cz[t] = cz;
      x0 = Math.min(x0, cx);
      x1 = Math.max(x1, cx);
      z0 = Math.min(z0, cz);
      z1 = Math.max(z1, cz);
    }
  }
  let side = 1;
  while (side < Math.max(x1 - x0, z1 - z0) + 1) {
    side *= 2;
  }

  /* The cells that hold anything, in order along the curve, and the box round
   * all that each holds, of every batch. The last is no cell: it is what never fits. */
  const cells = new Map();
  for (const b of found) {
    for (let t = 0; t < b.tris; t += 1) {
      const X = b.cx[t] * cell;
      const Z = b.cz[t] * cell;
      let inside = true;
      for (let k = 0; k < 3; k += 1) {
        const i = vert(b, t, k);
        inside = inside && b.P[i] > X - lap && b.P[i] < X + cell + lap && b.P[i + 2] > Z - lap && b.P[i + 2] < Z + cell + lap;
      }
      if (!inside) {
        b.id[t] = 65535;
        continue;
      }
      const d = along(side, b.cx[t] - x0, b.cz[t] - z0);
      b.id[t] = d;
      let c = cells.get(d);
      if (!c) {
        c = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        cells.set(d, c);
      }
      for (let k = 0; k < 9; k += 1) {
        const v = b.P[vert(b, t, Math.floor(k / 3)) + (k % 3)];
        c[k % 3] = Math.min(c[k % 3], v);
        c[3 + (k % 3)] = Math.max(c[3 + (k % 3)], v);
      }
    }
  }
  const order = [...cells.keys()].sort((a, b) => a - b);
  const K = order.length;
  const slot = new Map(order.map((d, i) => [d, i]));
  slot.set(65535, K);
  const boxes = new Float32Array(K * 6);
  order.forEach((d, i) => boxes.set(cells.get(d).map((v, k) => v + (k < 3 ? -0.01 : 0.01)), i * 6));

  /* Each batch's triangles in that order. The sort is stable, so within a
   * cell two that lie at one depth are drawn in the order they always were. */
  let total = 0;
  let always = 0;
  for (const b of found) {
    const count = new Int32Array(K + 2);
    for (let t = 0; t < b.tris; t += 1) {
      b.id[t] = slot.get(b.id[t]);
      count[b.id[t] + 1] += 1;
    }
    for (let i = 0; i <= K; i += 1) {
      count[i + 1] += count[i];
    }
    const next = count.slice();
    const from = new Int32Array(b.tris);
    for (let t = 0; t < b.tris; t += 1) {
      from[next[b.id[t]]] = t;
      next[b.id[t]] += 1;
    }
    const put = (a, w) => {
      const src = a.array;
      const dst = new src.constructor(src.length);
      for (let t = 0; t < b.tris; t += 1) {
        for (let k = 0; k < w; k += 1) {
          dst[t * w + k] = src[from[t] * w + k];
        }
      }
      src.set(dst);
      a.needsUpdate = true;
    };
    if (b.ix) {
      put(b.ix, 3);
    } else {
      Object.values(b.g.attributes).forEach((a) => put(a, a.itemSize * 3));
    }
    const ids = [];
    const starts = [];
    for (let i = 0; i <= K; i += 1) {
      if (count[i + 1] > count[i]) {
        ids.push(i);
        starts.push(count[i] * 3);
      }
    }
    starts.push(b.tris * 3);
    total += b.tris;
    always += b.tris - count[K];
    b.o.userData.inView = { ids: Uint16Array.from(ids), starts: Int32Array.from(starts) };
  }

  const see = watcher(boxes, null);
  const draw = drawer(renderer);
  for (const { o } of found) {
    const { ids, starts } = o.userData.inView;
    draw.attach(o, ids, starts, (scene, camera) => see(camera, fogCut && scene.fog && scene.fog.isFog ? scene.fog.far : Infinity));
  }

  return {
    stats: () => ({ batches: found.length, cells: K, side: cell, total, always, multi: draw.multi,
      triangles: draw.tally.triangles, runs: draw.tally.runs }),
  };
}

/*
 * WHAT NEVER DRAWS, OUT OF THE WALK. three goes through every node of a scene
 * some four times a frame: for its matrices, for what is in view, and for
 * each shadow map. A town built by hand and merged after is mostly nodes with
 * nothing left in them: of 4,514 about a thousand can draw, and the rest are
 * the groups the merge emptied and the meshes it hid. Measured on 2026-12-22,
 * walking past them was some 0.7 ms of a frame of 12 on High.
 *
 * So each is taken off its parent's list, and stands otherwise as it was: it
 * still has its parent, and `back` puts it where it stood, for whatever has to
 * find all of a map, which is the map's own dispose.
 *
 * Only what is marked `userData.still`, that holds nothing which draws or
 * lights and is not hidden, and is not in a cell of the cull grid, `cells`:
 * those the map shows and hides as it goes. `npm run check:drawn` looks all
 * round the town and asks whether anything put aside has been shown, or had
 * something added.
 *
 * What is left and stands still is hung on one group for each cell, and one
 * for what is in no cell. A still thing's place in the world is worked out
 * already and never asked for again (freezeStill in ../maps/city/bake.js), so
 * whose child it is makes no difference to where it stands: and the walk for
 * matrices stops at the group, and the one for what is in view stops at the
 * group of a cell that is hidden, where they had asked every one.
 */
export function setAside(root, cells = []) {
  const keep = new Set(cells.flatMap((c) => c.items));
  const taken = [];
  let nodes = 0;
  const wanted = (o) => {
    const kids = o.children;
    let any = keep.has(o) || !o.userData.still
      || (o.visible && Boolean(o.isMesh || o.isLine || o.isPoints || o.isSprite || o.isLight || o.isCamera || o.isLOD));
    const left = [];
    for (const c of kids) {
      if (wanted(c)) {
        left.push(c);
        any = true;
      }
    }
    if (left.length < kids.length) {
      taken.push([o, kids.slice()]);
      nodes += kids.length - left.length;
      o.children = left;
    }
    return any;
  };
  wanted(root);
  /* For the check: a count that changes if one is shown or added to. */
  const hid = taken.flatMap(([o, kids]) => {
    const left = new Set(o.children);
    return kids.filter((c) => !left.has(c));
  });
  const state = () => hid.reduce((n, o) => n + (o.visible ? 1 : 0) + o.children.length, 0);
  const was = state();

  const loose = new Set(root.children.filter((o) => o.userData.still));
  const hang = (list) => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    g.matrixWorldAutoUpdate = false;
    g.matrixWorld.copy(root.matrixWorld);
    g.userData.still = true;
    for (const o of list) {
      o.parent = g;
      g.children.push(o);
      loose.delete(o);
    }
    return g;
  };
  const groups = [];
  for (const c of cells) {
    const mine = c.items.filter((o) => loose.has(o) && o.visible === c.on);
    if (mine.length > 1) {
      const g = hang(mine);
      g.visible = c.on;
      mine.forEach((o) => {
        o.visible = true;
      });
      const moved = new Set(mine);
      c.items = [g, ...c.items.filter((o) => !moved.has(o))];
      groups.push(g);
    }
  }
  groups.push(hang([...loose]));
  root.children = root.children.filter((o) => o.parent === root);
  for (const g of groups) {
    root.add(g);
  }

  return {
    stats: () => ({ nodes, changed: state() - was }),
    /* What has been hung on a parent since stays on it, after its own. */
    back() {
      for (const [o, kids] of taken) {
        const had = new Set(kids);
        o.children = kids.filter((c) => c.parent === o).concat(o.children.filter((c) => !had.has(c)));
      }
      taken.length = 0;
    },
  };
}
