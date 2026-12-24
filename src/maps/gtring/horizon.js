/*
 * horizon.js: what stands round a circuit, all the way round: three
 * ridges one behind the other with firs along their tops, a side of
 * each hill in the sun and a side in shade, fields let into the woods, and
 * on the hills the things a driver finds his way by: a summit, a tall mast,
 * a church with a few roofs under it.
 *
 * It takes the place of the two plain rings every place has behind it
 * (../built/index.js), so it is one thing drawn where those were two, in the
 * same flat unlit colour and out of the fog as they are, and goes with the
 * eye (./index.js). What is near enough to be driven toward and past, as the
 * castle is, is built where it stands and not here.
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

const TURN = Math.PI * 2;
const hue = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/*
 * WHAT IS ROUND EACH OF THEM, by the circuit's id: { seed, wood the woods'
 * own green, field what is between them, tops [{ a the way it stands in
 * radians, h how many degrees of sky it takes, w how wide }], on which ridge
 * those are, marks [{ kind, on which ridge, a, k its size }], hills for each
 * ridge from the back [how high its hollows, how much higher its hills, both
 * in degrees, how tall the trees along it, metres] }. The mountain behind
 * Reiho is ./fabric.js's.
 */
const eifel = (turn) => ({
  /* the highest hill there is, a stone tower on it, behind the castle from
   * the short lap, and two masts: one place, and its two maps are turned
   * differently */
  seed: 1.7,
  wood: 0x3d6c55,
  tops: [{ a: turn - 0.08, h: 8.4, w: 0.46 }, { a: turn + 2.2, h: 7, w: 0.4 }, { a: turn + 4.3, h: 6.6, w: 0.5 }],
  marks: [
    { kind: 'lookout', on: 0, a: turn - 0.08, k: 1.1 },
    { kind: 'mast', on: 1, a: turn + 2.94, k: 1 },
    { kind: 'mast', on: 0, a: turn + 4.36, k: 1.1 },
    { kind: 'church', on: 2, a: turn + 1.35, k: 1.15 },
    { kind: 'church', on: 2, a: turn + 5.2, k: 1.15 },
  ],
});
export const HORIZONS = {
  gteifel: eifel(-0.55),
  gteifelgp: eifel(0),
  /* fir on every hill, dark with the rain */
  gtardennes: {
    seed: 4.1,
    wood: 0x24503f,
    field: 0x7c9a5c,
    tops: [{ a: 0.5, h: 7, w: 0.6 }, { a: 2.7, h: 6.4, w: 0.5 }, { a: 4.6, h: 6.8, w: 0.45 }],
    marks: [{ kind: 'mast', on: 1, a: 3.36, k: 1.05 }, { kind: 'church', on: 2, a: 0.62, k: 1.15 }, { kind: 'church', on: 2, a: 4.2, k: 1.05 }],
  },
  /* blue ranges over paddocks the colour of straw */
  gtmount: {
    seed: 2.3,
    wood: 0x66865c,
    field: 0xd8c07c,
    tops: [{ a: 2.0, h: 5.4, w: 0.5 }, { a: 5.0, h: 5, w: 0.6 }],
    marks: [{ kind: 'mast', on: 1, a: 1.2, k: 0.95 }],
    hills: [[2.0, 2.4, 0], [1.2, 2.2, 4], [0.2, 1.7, 5]],
  },
  /* grass gone to gold, and the oaks in the folds of it */
  gtridge: {
    seed: 0.6,
    wood: 0xd2b26a,
    field: 0x6d7f4a,
    tops: [{ a: 3.7, h: 5.6, w: 0.5 }],
    marks: [{ kind: 'mast', on: 0, a: 3.7, k: 1 }],
    hills: [[2.0, 2.6, 0], [1.2, 2.8, 0], [0.3, 2.4, 0]],
  },
  /* a plain with woods on it, and the mountains at the end of it */
  gtparco: {
    seed: 3.2,
    wood: 0x7a8a58,
    field: 0xd8c080,
    tops: [{ a: 2.36, h: 3.4, w: 0.3 }, { a: 2.62, h: 4.6, w: 0.26 }, { a: 2.9, h: 5.6, w: 0.24 }, { a: 3.1, h: 4.4, w: 0.18 }, { a: 3.34, h: 5.2, w: 0.26 }, { a: 3.66, h: 3.8, w: 0.3 }],
    marks: [{ kind: 'church', on: 1, a: 5.6, k: 1.05 }, { kind: 'church', on: 1, a: 1.2, k: 0.95 }],
    hills: [[0.3, 0.6, 0], [0.3, 0.7, 7], [0.1, 0.8, 8]],
  },
  /* pines to the edge of a flat land, the old town's church over them */
  gtnuit: {
    seed: 5.4,
    wood: 0x3f4668,
    field: 0x7c7490,
    marks: [{ kind: 'church', on: 1, a: 5.9, k: 1.4 }, { kind: 'mast', on: 1, a: 1.75, k: 0.9 }, { kind: 'church', on: 2, a: 3.0, k: 1 }],
    hills: [[0.4, 0.8, 0], [0.4, 0.8, 8], [0.1, 0.9, 9]],
  },
};

/* The eye is this far over the foot of it (./index.js puts it there). */
const EYE = 12;

/*
 * `o` is one of those. `r` how far off the two plain rings were, [far,
 * near]. `sky` the hour's own (../downhill/light.js).
 */
export function horizonMesh(o, r, sky, low) {
  const pos = [];
  const col = [];
  const tri = (a, b, c, ca, cb = ca, cc = ca) => {
    pos.push(...a, ...b, ...c);
    col.push(...ca, ...cb, ...cc);
  };
  const air = mix(hue(sky.fog.color), hue(sky.sky.haze), 0.4);
  const far = hue(sky.hills.far);
  const near = hue(sky.hills.near);
  const wood = hue(o.wood ?? 0x3f6e58);
  const field = hue(o.field ?? 0xa9bd74);
  const ink = mix(hue(0x26304e), near, 0.25);
  const sun = Math.atan2(sky.sun.at[2], sky.sun.at[0]);
  const seed = o.seed || 0;
  /* the ridges from the back: how far off, how high in degrees, how fast it
   * goes up and down, how much of it is forest green and not air, and how
   * tall the firs along it stand, metres */
  const RIDGE = [
    { r: r[0], lo: 3.4, h: 3, bumps: [3, 5, 8, 13, 21], green: 0.06, tooth: 0, n: 180, haze: 0.62 },
    { r: r[0] * 0.55 + r[1] * 0.45, lo: 2.2, h: 3.2, bumps: [4, 7, 10, 17, 29], green: 0.5, tooth: 9, n: 540, haze: 0.5 },
    { r: r[1], lo: 0.6, h: 3.4, bumps: [3, 5, 9, 14, 23, 37], green: 0.8, tooth: 9, n: 660, haze: 0.42 },
  ];
  (o.hills || []).forEach(([lo, h, tooth], i) => Object.assign(RIDGE[i], { lo, h, tooth }));
  const up = (q, a) => {
    let y = 0;
    let all = 0;
    q.bumps.forEach((m, k) => {
      y += Math.sin(a * m + seed + (k + 1) * 2.1 + q.r * 0.01) / (k + 1.4);
      all += 1 / (k + 1.4);
    });
    let d = q.lo + q.h * (0.5 + (0.9 * y) / all);
    for (const t of q.i === (o.on ?? 0) ? o.tops || [] : []) {
      const e = Math.atan2(Math.sin(a - t.a), Math.cos(a - t.a)) / t.w;
      /* a summit is a cone with long feet, not a bell */
      d = Math.max(d, t.h * (0.8 * Math.max(0, 1 - Math.abs(e)) ** 1.35 + 0.2 * Math.max(0, 1 - Math.abs(e) * 0.5)));
    }
    return EYE + Math.tan((Math.max(0.1, d) * Math.PI) / 180) * q.r;
  };
  /* never without some of the air, or a line of firs whose hill is behind a
   * nearer one in the mist hung in the sky */
  const thin = 0.1 + 0.42 * (sky.mist ?? 0.2);
  const tint = (c, y, q) => mix(c, air, Math.max(thin * (q.i === 2 ? 0.8 : 1), q.haze * Math.max(0, Math.min(1, 1.12 - (y - EYE) / (q.r * 0.058)))));
  RIDGE.forEach((q, i) => {
    q.i = i;
    const base = mix(i ? near : far, wood, q.green);
    const lit = mix(base, i ? mix(near, field, 0.5) : [1, 1, 1], i ? 0.26 : 0.16);
    const dim = base.map((v) => v * (i ? 0.84 : 0.93));
    const crest = base.map((v) => v * (i ? 0.62 : 0.93));
    const n = low ? Math.round(q.n / 2) : q.n;
    const at = (a, y, e = 0) => [Math.cos(a) * (q.r - e), y, Math.sin(a) * (q.r - e)];
    const lean = (a) => 0.09 * Math.sin(a - sun);
    const tops = [];
    for (let k = 0; k <= n; k += 1) {
      const a = (k / n) * TURN;
      const y = up(q, k === n ? 0 : a);
      /* firs along the top of it, thick here and thin there */
      const thick = Math.max(0.25, Math.min(1, 0.72 + 0.6 * Math.sin(a * 11 + i * 3 + seed)));
      const wild = ((k * 7919 + i * 131) % 97) / 97;
      tops.push({ a, y, t: q.tooth * thick * (0.55 + 0.75 * wild) });
    }
    for (let k = 0; k < n; k += 1) {
      const [p, s] = [tops[k], tops[k + 1]];
      const m = (p.a + s.a) / 2;
      /* which way that piece of hill looks: up it one way is one side of it */
      const slope = (up(q, m + 0.02) - up(q, m - 0.02)) / (0.04 * q.r);
      const c = slope * Math.sin(m - sun) > 0.012 ? lit : dim;
      const [y0, y1] = [p.y, s.y];
      const b0 = Math.max(EYE - 6, y0 * 0.5);
      const b1 = Math.max(EYE - 6, y1 * 0.5);
      /* and the shade on a hill runs down it aslant, away from the sun */
      const strip = (u0, u1, v0, v1, e, l0 = 0, l1 = 0) => {
        const [A, B, C, D] = [at(p.a + l0 * lean(p.a), u0), at(s.a + l0 * lean(s.a), u1), at(s.a + l1 * lean(s.a), v1), at(p.a + l1 * lean(p.a), v0)];
        tri(A, B, C, tint(e, u0, q), tint(e, u1, q), tint(e, v1, q));
        tri(A, C, D, tint(e, u0, q), tint(e, v1, q), tint(e, v0, q));
      };
      strip(-60, -60, b0, b1, c, 1.6, 1);
      if (q.tooth) {
        const h = q.tooth * 0.75;
        strip(b0, b1, y0 - h, y1 - h, c, 1, 0);
        strip(y0 - h, y1 - h, y0, y1, crest);
        const cc = tint(crest, y0 + 4, q);
        tri(at(p.a, y0), at(s.a, y1), at(m, (y0 + y1) / 2 + p.t), cc);
      } else {
        strip(b0, b1, y0, y1, c, 1, 0);
      }
      /* THE LINE round the top of it, over every fir */
      const w = 0.0013 * q.r;
      const line = (a0, u0, a1, u1) => {
        const cl = tint(mix(ink, base, i === 2 ? 0.2 : (i ? 0.45 : 0.72)), Math.max(u0, u1), q);
        const [A, B, C, D] = [at(a0, u0 - w * 0.3, 9), at(a1, u1 - w * 0.3, 9), at(a1, u1 + w * 0.7, 9), at(a0, u0 + w * 0.7, 9)];
        tri(A, B, C, cl);
        tri(A, C, D, cl);
      };
      if (!low) {
        if (q.tooth) {
          const y = (y0 + y1) / 2 + p.t;
          line(p.a, y0, m, y);
          line(m, y, s.a, y1);
        } else {
          line(p.a, y0, s.a, y1);
        }
      }
    }
    /* fields in the woods, long and lying with the hill, a hedge under each */
    for (let k = 0; k < (i ? 13 : 0); k += 1) {
      const a = (k / 13) * TURN + 0.31 * Math.sin(k * 5.1 + i * 2 + seed);
      const w = 0.035 + 0.03 * (((k * 37 + i * 11) % 10) / 10);
      const f = 0.36 + 0.24 * (((k * 53 + i * 7) % 10) / 10);
      const e = 8;
      const P = (d, g) => {
        const y = up(q, a + d * w);
        return at(a + d * w, EYE + (y - EYE - q.tooth) * g, e);
      };
      const hill = [up(q, a - w), up(q, a), up(q, a + w)];
      if (Math.min(...hill) < EYE + 17) {
        continue;
      }
      const c = mix(field, near, i === 2 ? 0.18 : 0.42);
      const Q = [P(-1, f - 0.05), P(1, f - 0.1), P(0.8, f + 0.17), P(-0.55, f + 0.22)];
      tri(Q[0], Q[1], Q[2], ...[0, 1, 2].map((g) => tint(c, Q[g][1], q)));
      tri(Q[0], Q[2], Q[3], ...[0, 2, 3].map((g) => tint(c, Q[g][1], q)));
    }
  });
  for (const m of o.marks || []) {
    const q = RIDGE[m.on ?? 1];
    const R = q.r - 12;
    const y0 = up(q, m.a) - (m.kind === 'church' ? 7 : 2);
    /* metres across and up at that distance, drawn on a board facing the eye */
    const [ca, sa] = [Math.cos(m.a), Math.sin(m.a)];
    const k = m.k || 1;
    const P = (u, v, e = 0) => [ca * (R - e) - sa * u * k, y0 + v * k, sa * (R - e) + ca * u * k];
    const four = (c, a, b, d, e, z = 0) => {
      const t = tint(mix(c, near, 0.22), y0 + 40, q);
      tri(P(...a, z), P(...b, z), P(...d, z), t);
      tri(P(...a, z), P(...d, z), P(...e, z), t);
    };
    const bar = (c, x0, x1, v0, v1, t0 = 1, z = 0) => four(c, [x0, v0], [x1, v0], [x1 * t0, v1], [x0 * t0, v1], z);
    if (m.kind === 'mast') {
      /* red and white by turns, thinner as it goes up, dishes half way */
      const n = 7;
      bar(ink, -3.4, 3.4, 0, 72, 0.42);
      for (let g = 0; g < n; g += 1) {
        const w = 2.5 * (1 - (0.58 * g) / n);
        bar(hue(g % 2 ? 0xf4f0ea : 0xd8473c), -w, w, (g * 72) / n, ((g + 1) * 72) / n, 0.9, 3);
      }
      bar(ink, -0.8, 0.8, 72, 88, 0.5, 3);
      for (const [v, w] of [[36, 6.4], [44, 5.4]]) {
        bar(ink, -w - 0.8, w + 0.8, v - 0.8, v + 4.2, 1, 5);
        bar(hue(0xf4f0ea), -w, w, v, v + 3.4, 1, 7);
      }
    } else if (m.kind === 'lookout') {
      /* the stone tower on the highest hill there is */
      bar(ink, -5.4, 5.4, -2, 25, 0.94);
      bar(hue(0xb9aca6), -4.4, 4.4, -2, 24, 0.94, 3);
      bar(hue(0x857c84), 1, 4.4, -2, 24, 0.94, 4);
      bar(ink, -6.4, 6.4, 23, 29, 1, 5);
      bar(hue(0xc9beb6), -5.4, 5.4, 24, 28, 1, 7);
      four(ink, [-6, 28], [6, 28], [0.4, 38], [-0.4, 38], 5);
    } else {
      /* a church and what lives under it */
      const wall = hue(0xf6f1e8);
      const slate = hue(0x4a5068);
      for (const [u, v, w] of [[-44, 0, 8], [-27, 5, 7], [-15, -3, 8], [17, 3, 8], [31, -2, 9], [47, 4, 7]]) {
        bar(ink, u - w - 0.9, u + w + 0.9, v - 1, v + 7, 1, 0);
        four(ink, [u - w - 2, v + 6.4], [u + w + 2, v + 6.4], [u + w * 0.5, v + 14], [u - w * 0.5, v + 14]);
        four(wall, [u - w, v], [u + w, v], [u + w, v + 7], [u - w, v + 7], 3);
        four(slate, [u - w - 1, v + 7], [u + w + 1, v + 7], [u + w * 0.45, v + 13], [u - w * 0.45, v + 13], 4);
      }
      four(ink, [-5, 0], [5, 0], [5, 25], [-5, 25], 4);
      four(wall, [-4, 0], [4, 0], [4, 24], [-4, 24], 6);
      four(slate, [-5, 23], [5, 23], [0.4, 44], [-0.4, 44], 7);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'horizon';
  mesh.renderOrder = -8;
  mesh.frustumCulled = false;
  return {
    mesh,
    /* as the hills go from what they are by day to `now` */
    tone(day, now) {
      const a = hue(day);
      const b = hue(now);
      mat.color.setRGB(b[0] / a[0], b[1] / a[1], b[2] / a[2]);
    },
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}

/*
 * A heap's puffs are plain balls, and hung this near and this wide they read
 * as eggs. Here every one is swelled into billows, once, as the map is made:
 * a corner goes out along its own normal by how near it is to the nearest of
 * a crowd of points, which is what the edge of a real one looks like. The cut
 * base is left flat. The same triangles are drawn as before.
 */
const BILLOW = 23;
function billows(geo) {
  const P = geo.attributes.position;
  const N = geo.attributes.normal;
  const h = (x, y, z) => {
    const n = Math.imul(x * 374761393 + y * 668265263 + z * 1274126177 ^ 0x5bd1e995, 1540483477);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  };
  const cells = new Map();
  const cell = (x, y, z) => {
    const k = (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
    let c = cells.get(k);
    if (!c) {
      c = [x + h(x, y, z), y + h(y, z, x + 7), z + h(z, x, y + 13)];
      cells.set(k, c);
    }
    return c;
  };
  for (let i = 0; i < P.count; i += 1) {
    const ny = N.getY(i);
    if (ny < -0.75) {
      continue;
    }
    const x = P.getX(i) / BILLOW;
    const y = P.getY(i) / BILLOW;
    const z = P.getZ(i) / BILLOW;
    const [a, b, c] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    let near = 1;
    for (let p = a - 1; p <= a + 1; p += 1) {
      for (let q = b - 1; q <= b + 1; q += 1) {
        for (let r = c - 1; r <= c + 1; r += 1) {
          const o = cell(p, q, r);
          near = Math.min(near, (o[0] - x) ** 2 + (o[1] - y) ** 2 + (o[2] - z) ** 2);
        }
      }
    }
    const out = (0.55 - near) * 0.27 * BILLOW * Math.min(1, (ny + 0.75) * 1.6);
    P.setXYZ(i, P.getX(i) + N.getX(i) * out, P.getY(i) + ny * out, P.getZ(i) + N.getZ(i) * out);
  }
  geo.computeVertexNormals();
}

/*
 * THE SKY OVER A TRACK: its heaped clouds, and its high ones. The light has
 * the dome painted after everything that stands in front of it, the clouds
 * write no depth, and so every heap there was went under the dome and no
 * track had one. They go after it, at its distance, so that every hill is in
 * front of them. `turn` is a track's own way round, so that no two of them
 * have the one sky. The high cloud is told to end in points.
 */
export function skyOver(scene, camera, { turn = 0, lift = 0 } = {}) {
  const far = ((camera.far / 1.8) * 0.985).toFixed(1);
  scene.traverse((o) => {
    const m = o.material;
    if (o.name === 'comicCumulus') {
      billows(o.geometry);
      o.renderOrder = 4;
      m.vertexShader = m.vertexShader.replace('gl_Position = projectionMatrix * mv;', `gl_Position = projectionMatrix * vec4( mv.xyz * ( ${far} / length( mv.xyz ) ), 1.0 );`);
      /* a few of the depth's own steps in front of the dome, whatever a step
       * is: beside a wall the lens comes down to a centimetre, a step out there
       * is twenty odd metres, and the two of them were shreds of one another */
      m.polygonOffset = true;
      m.polygonOffsetUnits = -8;
      m.needsUpdate = true;
      o.rotation.y = turn;
      o.position.y = lift;
    } else if (m && m.uniforms && m.uniforms.uStreak) {
      m.defines = { ...m.defines, CIRRUS_TAPER: 1 };
      m.needsUpdate = true;
    }
  });
}
