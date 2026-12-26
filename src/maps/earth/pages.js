/*
 * pages.js: the vertices of the streamed world, drawn in a few calls.
 *
 * Every square is the same material, so what used to be a mesh for each
 * piece, several hundred of them set up one by one and three times a frame
 * (the pen's pass, the shadows, the picture), is a run of a big buffer, a
 * page. A page is one mesh to three.js, with nothing in it: once the
 * renderer has bound it, all its runs that this camera can see go to the
 * card in one call (WEBGL_multi_draw, or one plain call each where a browser
 * has no such thing, which still sets nothing up between them).
 *
 * A page is not the whole world, because a card may copy all of a buffer
 * when a part of it changes. Its vertices are round its own origin, which
 * moves to where the craft is whenever the page is empty: a flight of a
 * hundred kilometres would else be drawn to the nearest centimetre.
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

/* About how many vertices a page has, 24 bytes each. */
const PAGE = 131072;
/* A page goes on being used this far from its origin. */
const NEAR = 6000;
/* Small buffers to send by, in turn: more than a card has frames in hand. */
const WAYS = 8;

const V = new THREE.Matrix4();
const FRUSTUM = new THREE.Frustum();

/* Vertices in a piece, a whole number of triangles, or one is cut in two at
 * a piece's end and every wall after it is torn. Small, because a piece is
 * never shared and what it does not fill is wasted, and costs nothing to
 * draw. */
export const PIECE = 2730;
const EACH = Math.floor(PAGE / PIECE);

export class Pages {
  /* `most` is the most bytes written between two sends. */
  constructor(many, look, group, gl, most) {
    this.gl = gl;
    this.bytes = new Uint8Array(most);
    this.floats = new Float32Array(this.bytes.buffer);
    this.used = 0;
    this.copies = [];
    this.ways = [];
    this.turn = 0;
    this.pages = [];
    this.free = many;
    this.units = [];
    this.planes = new Float64Array(24);
    this.pass = 0;
    this.seenBy = null;
    this.seenAt = -1;
    for (let k = 0; k < many; k += EACH) {
      this.page(Math.min(EACH, many - k), look, group);
    }
    this.make();
  }

  page(many, look, group) {
    const n = many * PIECE;
    const g = new THREE.BufferGeometry();
    const { gl } = this;
    const put = (name, type, k, size) => {
      const a = new THREE.GLBufferAttribute(null, type, k, size, n);
      a.normalized = size === 1;
      g.setAttribute(name, a);
    };
    put('position', gl.FLOAT, 3, 4);
    put('normal', gl.BYTE, 4, 1);
    put('color', gl.UNSIGNED_BYTE, 4, 1);
    put('sfTint', gl.UNSIGNED_BYTE, 4, 1);
    g.setDrawRange(0, 0);
    g.boundingSphere = new THREE.Sphere();
    g.userData.gemToned = true;
    const mesh = new THREE.Mesh(g, look);
    mesh.name = 'aheadPage';
    mesh.receiveShadow = true;
    /* its runs are culled one by one */
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    const p = { mesh, free: [], live: [], buffers: [], many, starts: new Int32Array(many), counts: new Int32Array(many) };
    for (let i = many - 1; i >= 0; i -= 1) {
      p.free.push({ page: p, start: i * PIECE, n: 0, casts: 0, of: null });
    }
    mesh.onAfterRender = (renderer, scene, camera) => this.draw(p, renderer, camera, false);
    mesh.onAfterShadow = (renderer, m, camera, shadowCamera) => this.draw(p, renderer, shadowCamera, true);
    this.pages.push(p);
  }

  /* A free piece for what stands near (x, z), out of the fullest page that
   * is not too far from its origin: so the others empty, and can move. */
  take(x, z) {
    let best = null;
    let most = Infinity;
    for (const p of this.pages) {
      if (p.free.length) {
        const o = p.mesh.position;
        const far = Math.hypot(o.x - x, o.z - z);
        const s = p.free.length === p.many ? p.many : far < NEAR ? p.free.length : p.many + far;
        if (s < most) {
          most = s;
          best = p;
        }
      }
    }
    if (best.free.length === best.many) {
      best.mesh.position.set(Math.round(x), 0, Math.round(z));
      best.mesh.updateMatrix();
      best.mesh.updateMatrixWorld(true);
    }
    this.free -= 1;
    return best.free.pop();
  }

  give(piece) {
    piece.n = 0;
    piece.casts = 0;
    piece.of = null;
    piece.page.free.push(piece);
    this.free += 1;
  }

  /* Have vertices `at` to `at + n` of a square's tier, which are round
   * (x, z), copied to `from` of a piece by the next send. */
  write(piece, from, src, at, n, x, z) {
    const p = piece.page;
    const o = p.mesh.position;
    const to = piece.start + from;
    const [dx, dz] = [x - o.x, z - o.z];
    const out = this.floats;
    const end = (at + n) * 3;
    for (let i = at * 3, k = this.used / 4; i < end; i += 3, k += 3) {
      out[k] = src.pos[i] + dx;
      out[k + 1] = src.pos[i + 1];
      out[k + 2] = src.pos[i + 2] + dz;
    }
    this.copies.push(p.buffers[0], this.used, to * 12, n * 12);
    this.used += n * 12;
    for (let k = 1; k < 4; k += 1) {
      const a = k === 1 ? src.normal : k === 2 ? src.color : src.tint;
      this.bytes.set(k === 1 ? new Uint8Array(a.buffer, a.byteOffset + at * 4, n * 4) : a.subarray(at * 4, (at + n) * 4), this.used);
      this.copies.push(p.buffers[k], this.used, to * 4, n * 4);
      this.used += n * 4;
    }
  }

  /*
   * What was written goes to the card: once into a small buffer nothing is
   * drawn from, and from there each to its place by the card itself. Put
   * straight into a page, the driver stops the frame until every picture
   * that reads the page is finished: 10 ms a write on a fast card, 160 on a
   * slow one, and a dozen of them in a row.
   */
  send() {
    if (!this.used) {
      return;
    }
    const { gl, copies } = this;
    if (gl.copyBufferSubData) {
      this.turn = (this.turn + 1) % this.ways.length;
      gl.bindBuffer(gl.COPY_READ_BUFFER, this.ways[this.turn]);
      gl.bufferData(gl.COPY_READ_BUFFER, this.bytes.subarray(0, this.used), gl.STREAM_DRAW);
      for (let i = 0; i < copies.length; i += 4) {
        gl.bindBuffer(gl.COPY_WRITE_BUFFER, copies[i]);
        gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, copies[i + 1], copies[i + 2], copies[i + 3]);
      }
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    } else {
      for (let i = 0; i < copies.length; i += 4) {
        gl.bindBuffer(gl.ARRAY_BUFFER, copies[i]);
        gl.bufferSubData(gl.ARRAY_BUFFER, copies[i + 2], this.bytes.subarray(copies[i + 1], copies[i + 1] + copies[i + 3]));
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
    copies.length = 0;
    this.used = 0;
  }

  /* The card's own buffers, made here since three.js would keep a second
   * copy of every one. Made again if the card is lost and comes back. */
  make() {
    const { gl } = this;
    this.ways = Array.from({ length: WAYS }, () => gl.createBuffer());
    this.copies.length = 0;
    this.used = 0;
    for (const p of this.pages) {
      ['position', 'normal', 'color', 'sfTint'].forEach((name, k) => {
        p.buffers[k] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, p.buffers[k]);
        gl.bufferData(gl.ARRAY_BUFFER, p.many * PIECE * (k ? 4 : 12), gl.DYNAMIC_DRAW);
        const a = p.mesh.geometry.attributes[name];
        a.setBuffer(p.buffers[k]);
        a.needsUpdate = true;
      });
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  /* What is drawn now: `units` are { box, casts, pieces }. The nearest go
   * first, so what stands behind them is not painted for nothing. */
  sort(eye, units) {
    this.units = units;
    for (const p of this.pages) {
      p.live.length = 0;
      p.mesh.castShadow = false;
      p.mesh.renderOrder = 0;
    }
    for (const u of units) {
      const b = u.box;
      u.d = Math.max(b[0] - eye.x, 0, eye.x - b[3]) + Math.max(b[2] - eye.z, 0, eye.z - b[5]);
    }
    units.sort((a, b) => a.d - b.d);
    for (const u of units) {
      for (const s of u.pieces) {
        const p = s.page;
        if (!p.live.length) {
          p.mesh.renderOrder = Math.min(u.d, 5000) / 5001 - 1;
        }
        p.live.push(s);
        p.mesh.castShadow ||= u.casts;
      }
    }
    for (const p of this.pages) {
      p.mesh.visible = p.live.length > 0;
    }
  }

  /* Which units a camera sees, once a pass. */
  look(renderer, camera) {
    const { frame } = renderer.info.render;
    if (this.seenBy === camera && this.seenAt === frame) {
      return;
    }
    this.seenBy = camera;
    this.seenAt = frame;
    FRUSTUM.setFromProjectionMatrix(V.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const P = this.planes;
    FRUSTUM.planes.forEach(({ normal, constant }, k) => {
      P[k * 4] = normal.x;
      P[k * 4 + 1] = normal.y;
      P[k * 4 + 2] = normal.z;
      P[k * 4 + 3] = constant;
    });
    this.pass += 1;
    for (const u of this.units) {
      const b = u.box;
      let k = 0;
      while (k < 24 && P[k] * (P[k] > 0 ? b[3] : b[0]) + P[k + 1] * (P[k + 1] > 0 ? b[4] : b[1]) + P[k + 2] * (P[k + 2] > 0 ? b[5] : b[2]) + P[k + 3] >= 0) {
        k += 4;
      }
      if (k === 24) {
        u.pass = this.pass;
      }
    }
  }

  draw(p, renderer, camera, shadow) {
    this.look(renderer, camera);
    let many = 0;
    let sum = 0;
    for (const s of p.live) {
      const n = shadow ? s.casts : s.n;
      if (n && s.of.pass === this.pass) {
        if (many && p.starts[many - 1] + p.counts[many - 1] === s.start) {
          p.counts[many - 1] += n;
        } else {
          p.starts[many] = s.start;
          p.counts[many] = n;
          many += 1;
        }
        sum += n;
      }
    }
    if (!many) {
      return;
    }
    const gl = renderer.getContext();
    const multi = renderer.extensions.get('WEBGL_multi_draw');
    if (multi) {
      multi.multiDrawArraysWEBGL(gl.TRIANGLES, p.starts, 0, p.counts, 0, many);
    } else {
      for (let i = 0; i < many; i += 1) {
        gl.drawArrays(gl.TRIANGLES, p.starts[i], p.counts[i]);
      }
    }
    renderer.info.update(sum, gl.TRIANGLES, 1);
  }

  dispose() {
    for (const p of this.pages) {
      p.mesh.geometry.dispose();
      p.buffers.forEach((b) => this.gl.deleteBuffer(b));
    }
    this.ways.forEach((b) => this.gl.deleteBuffer(b));
  }
}
