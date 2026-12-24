/*
 * folk.js: the people on the shore, drawn. Eight of them, each at something
 * people at a beach are at (./who.js ROLES): a hand up against the sun, both
 * arms in the air, filming on a phone, holding a hat on, a child, one with a
 * board under an arm, one leant back on a towel and one sat round their knees.
 * Men and women, long hair and short, in what is worn there: shorts and bare
 * feet in the warm places, a hood and long trousers in the cold ones.
 *
 * They were one shop dummy in a hundred shirts (Mat, 2026-12-24: "the people
 * on the beach ... need to be better fidelity, less roblox more manga"). So the
 * body is laid ring by ring, as the surfers' is (./surfer.js); and a face is
 * drawn on one small sheet with a brush, eyes first, as a comic's is, and laid
 * on the front of the head, which costs one read and not a page of sums.
 *
 * THEY MOVE IN THE CARD. What an arm, a head or a hem hangs from is written on
 * its corners, and the shader turns it there by the clock: so they breathe, look
 * about and wave at every picture, and the page only says who is there and how
 * excited, eight times a second. The clock is the page's own and never reaches
 * the physics, and nobody's solid moves.
 *
 * For the latency rule: a person is three thousand triangles within eight
 * metres of the lens, twelve hundred to twenty four and four hundred past that,
 * and on Low the twelve hundred are the most there is; and past the squares near the lens
 * (./build.js PLAIN) they are of the ground, forty triangles each. Eight draws
 * at each of those, and only for who is there: out on the water there are none.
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
import {
  Body, add, cross, joint, limb, mix, square, strand, sub, unit,
} from './surfer.js';
import { ROLES, whoIs } from './who.js';

/* What a patch of them is. */
const SKIN = 0;
const TOP = 1;
const LOW = 2;
const HAIR = 3;
const TRIM = 4;
const DARK = 5;
const WHITE = 6;
const FACE = 7;
const STRAW = 8;
const RUG = 9;
const CHEST = 10;

/* What a corner hangs from. */
const STILL = 0;
const LEFT = 1;
const RIGHT = 2;
const HEAD = 3;
const CLOTH = 4;
const LOCK = 5;

const UP = [0, 1, 0];
const AHEAD = [1, 0, 0];

/* Up the body from the hips to the root of the neck: how far, half its width,
 * its depth in front and behind. */
const MAN = [
  [-0.1, 0.05, 0.05, 0.05], [-0.04, 0.135, 0.09, 0.105], [0.06, 0.152, 0.098, 0.112], [0.26, 0.136, 0.092, 0.084], [0.44, 0.142, 0.1, 0.082],
  [0.62, 0.164, 0.116, 0.1], [0.78, 0.182, 0.114, 0.112], [0.88, 0.17, 0.092, 0.106], [0.95, 0.118, 0.07, 0.086], [1, 0.064, 0.056, 0.066], [1.14, 0.054, 0.05, 0.056],
];
const WOMAN = [
  [-0.1, 0.05, 0.05, 0.05], [-0.04, 0.14, 0.088, 0.12], [0.06, 0.158, 0.09, 0.122], [0.28, 0.108, 0.076, 0.072], [0.46, 0.118, 0.086, 0.072],
  [0.62, 0.134, 0.122, 0.084], [0.78, 0.145, 0.092, 0.092], [0.88, 0.138, 0.076, 0.09], [0.95, 0.098, 0.06, 0.074], [1, 0.05, 0.046, 0.054], [1.14, 0.043, 0.042, 0.046],
];
const FEW = [0, 2, 3, 5, 7, 9, 10];
const LEAST = [0, 2, 3, 6, 9];

const LEG = [
  [-0.1, 0.05, 0.05, 0.05], [0.02, 0.094, 0.098, 0.102], [0.3, 0.084, 0.09, 0.088], [0.62, 0.066, 0.072, 0.064], [0.9, 0.054, 0.062, 0.046], [1.06, 0.052, 0.06, 0.046],
  [1.28, 0.053, 0.044, 0.066], [1.46, 0.05, 0.04, 0.064], [1.74, 0.036, 0.034, 0.042], [1.98, 0.034, 0.034, 0.04],
];
const ARM = [
  [-0.12, 0.03, 0.03, 0.03], [0, 0.056, 0.056, 0.054], [0.24, 0.05, 0.052, 0.05], [0.62, 0.042, 0.042, 0.044], [0.94, 0.036, 0.035, 0.04], [1.08, 0.038, 0.036, 0.038],
  [1.28, 0.041, 0.038, 0.038], [1.62, 0.032, 0.028, 0.029], [1.97, 0.025, 0.02, 0.021],
];
const thin = (list, lod, some, least) => (lod === 0 ? list : (lod === 1 ? some : least).map((i) => list[i]));

/*
 * One of them, feet or seat at nought, facing +x. `S` is the pose and what is
 * worn: { woman, hip, neck, lean, legs: [[ankle, pole], ...], arms: [[wrist,
 * pole], ...] left (-z) first, wear, cold }. `lod` 0 to 2, the plainest last.
 */
function figure(S, lod) {
  const B = new Body();
  const joints = [[0, 0, 0]];
  const hang = (kind, at, some = () => 0) => {
    joints.push(at);
    const j = joints.length - 1;
    B.hang = (i) => [kind, j, some(i)];
  };
  hang(STILL, [0, 0, 0]);
  const round = [12, 7, 4][lod];
  const { hip, neck, cold } = S;
  const w0 = S.woman ? 0.94 : 1;
  const spine = sub(neck, hip);
  const long = Math.hypot(...spine);
  const up = unit(spine);
  const front = square(S.front || AHEAD, up);
  const at = (s, z = 0, x = 0) => add(add(add(hip, up, s * long), [0, 0, 1], z), front, x);
  const belly = (list, ink, swell = 1, more = 0) => B.loft(list.map(([s, w, f, k]) => ({
    c: at(s), a: cross(front, up), b: front, w: w * swell + more, f: f * swell + more, k: k * swell + more,
  })), round + (lod < 2 ? 2 : 1), ink, 3, 3);
  const shape = S.woman ? WOMAN : MAN;
  const trunk = thin(shape, lod, FEW, LEAST);
  const { wear } = S;
  /* what of the body itself is skin, and what is painted on it */
  belly(trunk, (i) => {
    const s = (trunk[i][0] + trunk[Math.min(i + 1, trunk.length - 1)][0]) / 2;
    if (s < 0.12) {
      return LOW;
    }
    if (wear === 'bare' || s > 0.94) {
      return s > 0.94 || lod === 2 ? SKIN : CHEST;
    }
    if (wear === 'suit') {
      return s < 0.24 ? LOW : (s > 0.5 && s < 0.84 ? TOP : (s < 0.4 ? SKIN : TOP));
    }
    return wear === 'one' ? (s < 0.8 ? TOP : SKIN) : TOP;
  });
  /* a shirt hangs off the shoulders and stands off the waist */
  if (wear === 'tee' || wear === 'hood' || wear === 'open') {
    const hem = wear === 'hood' ? -0.02 : 0.02;
    const pick = lod === 2 ? [[hem, 1.16], [0.6, 1.1], [0.93, 1.06]] : [[hem, 1.2], [hem + 0.001, 1.2], [0.24, 1.22], [0.5, 1.12], [0.72, 1.08], [0.86, 1.08], [0.95, 1.06]];
    const of = (s) => {
      const i = Math.max(1, shape.findIndex((q) => q[0] >= s));
      const [p, q] = [shape[i - 1], shape[i]];
      const k = (s - p[0]) / (q[0] - p[0]);
      return p.map((v, n) => v + (q[n] - v) * k);
    };
    const rows = pick.map(([s, k], i) => of(s).map((v, n) => (n ? v * k * (i || lod === 2 ? 1 : 0.9) + 0.006 : v)));
    belly(rows, (i, u) => (wear === 'open' && Math.abs(u - 0.25) < 0.1 ? CHEST : (wear === 'hood' && i === 1 && lod < 2 ? TRIM : TOP)));
    if (wear === 'hood' && lod < 2) {
      /* the hood lies on the back, and the strings of it down the front */
      strand(B, [at(0.93, -0.12, 0.02), at(1.0, -0.1, -0.075), at(1.02, 0, -0.105), at(1.0, 0.1, -0.075), at(0.93, 0.12, 0.02)], up, [0.03, 0.048, 0.056, 0.048, 0.03], 6, TOP, 3, 3);
    }
  }

  /* THE LEGS */
  const bare = !cold && wear !== 'gown';
  S.legs.forEach(([ankle, pole], n) => {
    const s = n ? 1 : -1;
    const h = add(add(hip, [0, 0, 1], s * 0.082), up, 0.01);
    const knee = joint(h, ankle, 0.425 * w0, 0.41 * w0, pole);
    const a = unit(cross(unit(sub(knee, h)), Math.abs(sub(ankle, knee)[1]) > 0.02 || Math.abs(sub(ankle, knee)[0]) > 0.02 ? unit(add(sub(ankle, knee), pole, -1e-3)) : pole));
    const hinge = Math.hypot(...a) > 0.5 ? (a[2] > 0 ? a : a.map((v) => -v)) : [0, 0, 1];
    const leg = thin(LEG, lod, [0, 1, 3, 4, 6, 7, 9], [0, 1, 3, 6, 9]);
    const k = S.woman ? 0.92 : 1;
    if (!cold) {
      limb(B, h, knee, ankle, hinge, leg.map(([q, ...r]) => [q, ...r.map((v) => v * k)]), [10, 6, 3][lod], SKIN, 3, 0);
    }
    /* shorts to over the knee, or trousers to the foot */
    if (wear !== 'gown' && wear !== 'one' && wear !== 'suit') {
      const cut = cold ? 1.95 : (S.woman ? 0.42 : 0.72);
      const rows = LEG.filter(([q], i) => i > 0 && q < cut - 0.1 && (lod === 0 || i % 2 === 1 || q < 0.1));
      const last = LEG.find(([q]) => q >= cut - 0.02) || LEG[LEG.length - 1];
      const loose = cold ? 1.16 : 1.2;
      const prof = [[-0.1, 0.05, 0.05, 0.05], ...rows.map(([q, ...r]) => [q, ...r.map((v) => v * k * (q < 0.1 ? 1.08 : loose) + 0.004)]), [cut, ...last.slice(1).map((v) => v * k * (cold ? 1.3 : 1.42) + 0.01)]];
      if (lod < 2) {
        prof.push([cut + 0.001, ...last.slice(1).map((v) => v * k * 0.9)]);
      }
      limb(B, h, knee, ankle, hinge, prof, [12, 7, 4][lod], (i) => (lod < 2 && !cold && i === prof.length - 3 && !S.woman ? TRIM : LOW), 3, 0);
    }
    /* a foot, bare on the sand, or in a boot */
    const toe = unit([S.sat ? 0.8 : 0.96, 0, s * 0.28]);
    const side = cross(UP, toe);
    const fat = cold ? 1.3 : 1;
    const row = lod === 2 ? [[-0.05, 0.03, 0.05], [0.08, 0.036, 0.04], [0.17, 0.02, 0.012]] : [[-0.055, 0.018, 0.03], [-0.03, 0.032, 0.07], [0.03, 0.035, 0.078], [0.1, 0.042, 0.042], [0.165, 0.04, 0.026], [0.195, 0.018, 0.012]];
    B.loft(row.map(([q, w, f]) => ({
      c: add(add(ankle, toe, q), UP, -0.07), a: cross(UP, toe), b: UP, w: w * fat, f: f * fat, k: 0.012,
    })), [8, 6, 4][lod], cold ? DARK : SKIN, 3, 3);
    if (bare && lod === 0 && !S.sat) {
      strand(B, [add(add(ankle, side, -0.044), UP, -0.055), add(add(ankle, toe, 0.07), UP, -0.022), add(add(ankle, side, 0.044), UP, -0.055)], toe, [0.012, 0.014, 0.012], 5, TRIM, 3, 0, 0.6);
    }
  });
  if (wear === 'gown') {
    /* a summer dress, out from the waist, and the wind has the end of it */
    const rows = [[0.3, 0.112, 0.08], [0.1, 0.165, 0.128], [-0.25, 0.2, 0.17], [-0.62, 0.25, 0.225], [-0.98, 0.31, 0.29], [-0.981, 0.27, 0.25]].filter((_, i) => lod < 2 || i % 2 === 0);
    hang(CLOTH, hip, (i) => Math.max(0, 0.1 - rows[i][0]) * 0.9);
    B.loft(rows.map(([s, w, f]) => ({
      c: at(s, 0, s < 0 ? -0.05 * s : 0), a: cross(front, up).map((v) => -v), b: front, w, f, k: f,
    })), [18, 10, 5][lod], (i) => (lod < 2 && rows[i][0] < -0.6 && rows[i][0] > -0.98 ? LOW : TOP), 3, 0);
  }

  /* THE ARMS */
  const wide = (S.woman ? 0.142 : 0.176);
  const hands = [];
  S.arms.forEach(([wrist, pole, curl = 0.3], n) => {
    const s = n ? 1 : -1;
    const sh = at(0.885, s * wide, 0.004);
    hang(n ? RIGHT : LEFT, sh);
    const elbow = joint(sh, wrist, 0.272 * w0, 0.245 * w0, pole);
    const u = unit(sub(elbow, sh));
    const v = unit(sub(wrist, elbow));
    let hinge = cross(u, v);
    hinge = Math.hypot(...hinge) > 0.08 ? unit(hinge) : unit(cross(u, pole));
    const arm = thin(ARM, lod, [0, 1, 3, 4, 6, 8], [0, 1, 4, 8]);
    const k = S.woman ? 0.82 : 1;
    const covered = cold || wear === 'hood';
    if (!covered) {
      limb(B, sh, elbow, wrist, hinge, arm.map(([q, ...r]) => [q, ...r.map((d) => d * k)]), [9, 5, 3][lod], SKIN, 3, 1);
    }
    if (covered || wear === 'tee' || wear === 'open') {
      const cut = covered ? 1.86 : 0.62;
      const rows = ARM.filter(([q], i) => q < cut - 0.08 && (lod === 0 || i % 2 === 1 || i === 0));
      const last = ARM.find(([q]) => q >= cut - 0.02) || ARM[ARM.length - 1];
      const fat = covered ? 1.32 : 1.24;
      const prof = [...rows.map(([q, ...r]) => [q, ...r.map((d) => d * k * fat + 0.004)]), [cut, ...last.slice(1).map((d) => d * k * (covered ? 1.6 : 1.5) + 0.006)]];
      if (lod < 2) {
        prof.push([cut + 0.001, ...last.slice(1).map((d) => d * k * 0.9)]);
      }
      limb(B, sh, elbow, wrist, hinge, prof, [10, 6, 3][lod], (i) => (covered && lod < 2 && i >= prof.length - 3 ? TRIM : TOP), 3, 1);
    }
    /* the hand: a palm, a thumb, and by the lens four fingers */
    const bk = square(hinge, v);
    const flat = cross(v, bk);
    const palm = lod === 0 ? [[-0.01, 0.022, 0.017], [0.03, 0.036, 0.018], [0.075, 0.04, 0.015], [0.092, 0.034, 0.01]] : [[-0.01, 0.022, 0.018], [0.05, 0.036, 0.018], [0.12, 0.032, 0.014], [0.17, 0.014, 0.008]];
    B.loft(palm.map(([z, w, f]) => ({
      c: add(add(wrist, v, z), bk, -curl * z * 0.3), a: flat, b: bk, w: w * k, f, k: f,
    })), [7, 5, 3][lod], SKIN, 3, 2);
    if (lod === 0) {
      for (let q = 0; q < 4; q += 1) {
        const o = (q - 1.5) * 0.019 * k;
        const p0 = add(add(wrist, v, 0.08), flat, o);
        const d = (g) => unit(add(add([0, 0, 0], v, Math.cos(g)), bk, -Math.sin(g)));
        const p1 = add(p0, d(curl), 0.038);
        const p2 = add(p1, d(curl * 2.6), 0.034 - 0.004 * Math.abs(q - 1.5));
        strand(B, [p0, p1, p2], bk, [0.0118, 0.0112, 0.007], 5, SKIN, 3, 2);
      }
    }
    if (lod < 2) {
      strand(B, [add(add(wrist, v, 0.015), flat, -s * 0.022), add(add(wrist, v, 0.05), flat, -s * 0.05), add(add(wrist, v, 0.085), flat, -s * 0.052)], bk, [0.016, 0.0135, 0.008], 5, SKIN, 3, 2);
    }
    hands.push({ wrist, v, flat, bk });
  });

  /* THE HEAD, a little big, as a comic has it */
  const K = S.woman ? 1.05 : 1.08;
  const hc = add(add(neck, UP, 0.176), AHEAD, 0.028 + (S.poke || 0));
  hang(HEAD, neck);
  const on = (f, r, u) => [hc[0] + f * K, hc[1] + u * K, hc[2] + r * K];
  const jaw = S.woman ? 0.86 : 1;
  const skull = [[-0.132, 0.05, 0.02, 0.022, 0.03], [-0.118, 0.036, 0.036 * jaw, 0.048, 0.05], [-0.092, 0.016, 0.056 * jaw, 0.072, 0.066], [-0.058, 0.004, 0.069, 0.083, 0.08], [-0.02, 0, 0.076, 0.085, 0.094], [0.02, 0, 0.079, 0.087, 0.1], [0.07, -0.002, 0.075, 0.084, 0.1], [0.108, -0.01, 0.054, 0.058, 0.076], [0.126, -0.012, 0.022, 0.026, 0.034]];
  B.loft(thin(skull, lod, [0, 1, 2, 4, 6, 8], [0, 2, 5, 8]).map(([y, o, w, f, k]) => ({
    c: on(o, 0, y), a: [0, 0, 1], b: AHEAD, w: w * K, f: f * K, k: k * K,
  })), [16, 10, 5][lod], (i, u) => (u > 0.02 && u < 0.48 ? FACE : SKIN), 3, 3);
  if (lod === 0) {
    strand(B, [on(0.082, 0, 0.0), on(0.094, 0, -0.018), on(0.084, 0, -0.03)], [0, 0, 1], [0.005, 0.0095, 0.005], 6, SKIN, 3, 3);
    for (const s of [-1, 1]) {
      strand(B, [on(-0.008, s * 0.073, -0.034), on(-0.014, s * 0.085, -0.006), on(-0.022, s * 0.086, 0.02)], [0, 0, 1], [0.009, 0.016, 0.01], 6, SKIN, 3, 3, 0.6);
    }
  }
  /* what is on it */
  const hood = (ink, k = 1, low = -0.05) => B.loft((lod === 0 ? [[low, -0.05, 0.94], [-0.01, -0.03, 1.02], [0.035, -0.012, 1.09], [0.07, -0.002, 1.12], [0.1, -0.006, 1.12], [0.13, -0.014, 0.95], [0.15, -0.02, 0.45]] : [[low, -0.045, 0.96], [0.03, -0.014, 1.09], [0.09, -0.004, 1.13], [0.15, -0.02, 0.45]]).map(([y, o, q]) => {
    const h = Math.max(0, 1 - Math.max(0, (y - 0.02) / 0.155) ** 2);
    return {
      c: on(o, 0, y), a: [0, 0, 1], b: AHEAD, w: (0.036 + 0.047 * h) * q * k * K, f: (0.036 + 0.048 * h) * q * k * K, k: (0.04 + 0.07 * h) * q * k * K,
    };
  }), [14, 8, 5][lod], ink, 3, 3);
  const lockOf = (pts, rad, ink = HAIR, w = 0.2, flat = 0.7) => {
    if (lod === 2) {
      return;
    }
    hang(LOCK, neck, (i) => (w * i) / (pts.length - 1));
    strand(B, pts.map((p) => on(...p)), [1, 0, 0.01], rad.map((r) => r * K), lod ? 4 : 7, ink, 3, 1, flat);
    hang(HEAD, neck);
  };
  const { hat = '', hair } = S;
  if (hat === 'beanie') {
    hood(TRIM, 1.07, 0.02);
    B.loft([[0.018, 1.0], [0.02, 1.13], [0.055, 1.13], [0.057, 1.0]].map(([y, q]) => ({
      c: on(-0.008, 0, y), a: [0, 0, 1], b: AHEAD, w: 0.083 * q * K, f: 0.088 * q * K, k: 0.105 * q * K,
    })), [14, 8, 5][lod], LOW, 3, 0);
  } else {
    hood(hat ? (hat === 'straw' ? STRAW : TRIM) : HAIR, hat ? 1.05 : 1, hat ? 0.03 : -0.05);
    if (hat) {
      hood(HAIR, 0.98);
    }
  }
  if (hat === 'cap') {
    B.loft([[0.05, 0.076, 0.03], [0.1, 0.074, 0.032], [0.15, 0.06, 0.026], [0.178, 0.026, 0.02]].map(([x, w, y]) => ({
      c: on(x, 0, y), a: [0, 0, -1], b: UP, w: w * K, f: 0.008, k: 0.006,
    })), 6, TRIM, 3, 2);
  } else if (hat === 'straw') {
    B.loft([[0.052, 0.0], [0.05, 0.2], [0.036, 0.232], [0.026, 0.2], [0.034, 0.09]].map(([y, r], i) => ({
      c: on(-0.008, 0, y - (i === 2 ? 0.006 : 0)), a: [0, 0, 1], b: AHEAD, w: r * K, f: r * K, k: r * K,
    })), [20, 11, 7][lod], STRAW, 3, 0);
    B.loft([[0.05, 1.12], [0.052, 1.16], [0.074, 1.16], [0.076, 1.1]].map(([y, q]) => ({
      c: on(-0.008, 0, y), a: [0, 0, 1], b: AHEAD, w: 0.082 * q * K, f: 0.086 * q * K, k: 0.104 * q * K,
    })), [16, 8, 5][lod], LOW, 3, 0);
  }
  const fringe = () => {
    for (const [r, len, o] of [[-0.05, 0.075, -0.018], [-0.02, 0.06, 0.012], [0.018, 0.07, 0.02], [0.05, 0.08, 0.016]]) {
      lockOf([[0.045, r * 0.7, 0.118], [0.088, r, 0.078], [0.09, r + o, 0.078 - len]], [0.03, 0.026, 0.003], HAIR, 0.12, 0.55);
    }
  };
  if (hair === 'long' || hair === 'pony') {
    if (!hat) {
      fringe();
    }
    if (hair === 'long') {
      const n = lod ? 3 : 6;
      for (let q = 0; q < n; q += 1) {
        const r = ((q / (n - 1)) * 2 - 1) * 0.078;
        const back = -0.062 - 0.036 * (1 - (r / 0.078) ** 2);
        lockOf([[back + 0.03, r * 0.9, 0.05], [back - 0.012, r * 1.12, -0.05], [back - 0.026, r * 1.25, -0.17], [back + 0.004, r * 1.3 + 0.012 * (q % 2 ? 1 : -1), -0.31 - 0.03 * (q % 3)]], [0.04, 0.046, 0.04, 0.004].map((v) => v * (lod ? 1.5 : 1)), HAIR, 0.7);
      }
      for (const s of [-1, 1]) {
        lockOf([[0.02, s * 0.074, 0.05], [0.034, s * 0.092, -0.03], [0.024, s * 0.096, -0.12], [0.044, s * 0.09, -0.22]], [0.022, 0.026, 0.021, 0.003], HAIR, 0.5);
      }
    } else {
      lockOf([[-0.09, 0, 0.09], [-0.15, 0, 0.1], [-0.2, 0.01, 0.01], [-0.19, 0.02, -0.12], [-0.215, 0.012, -0.24]], [0.024, 0.042, 0.05, 0.034, 0.004], HAIR, 1);
      for (const s of [-1, 1]) {
        lockOf([[0.03, s * 0.074, 0.06], [0.044, s * 0.088, -0.01], [0.04, s * 0.084, -0.085]], [0.018, 0.017, 0.002], HAIR, 0.3);
      }
    }
  } else if (!hat) {
    /* short, and it stands up where the salt has dried in it */
    const rows = [[5, 0.052, 0.112, 0.085, 0.1], [4, 0.0, 0.142, 0.02, 0.1], [4, -0.055, 0.12, -0.07, 0.085], [3, -0.09, 0.04, -0.1, 0.05]];
    for (const [n, f0, y0, df, dy] of lod ? rows.slice(0, 3).map(([, ...r]) => [3, ...r]) : rows) {
      for (let q = 0; q < n; q += 1) {
        const u = (q / (n - 1)) * 2 - 1;
        const j = ((q * 7 + n) % 5) / 5;
        lockOf([[f0, u * 0.058, y0 - 0.04 * u * u - 0.02], [f0 + df * 0.45, u * 0.074, y0 - 0.04 * u * u + dy * 0.45], [f0 + df * (0.9 + 0.4 * j), u * 0.092 + 0.014 * (j - 0.5), y0 - 0.05 * u * u + dy * (0.6 + 0.5 * j)]], [0.032, 0.026, 0.003], HAIR, 0.1);
      }
    }
  }

  /* WHAT THEY HAVE WITH THEM */
  if (S.prop === 'phone') {
    /* held up level between the two of them */
    const c = add(mix(hands[0].wrist, hands[1].wrist, 0.5), [0.045, 0.1, 0]);
    hang(STILL, neck);
    B.loft([-0.088, 0.088].map((z) => ({
      c: add(c, [0, 0, 1], z), a: [0, 1, 0].map((v) => v * -1), b: AHEAD, w: 0.044 * 1.414, f: 0.007 * 1.414, k: 0.007 * 1.414,
    })), 4, DARK, 3, 3);
    B.loft([-0.07, -0.045].map((z) => ({
      c: add(c, [0.009, 0.018, 1], 0).map((v, i) => v + [0.009, 0.016, z][i]), a: [0, -1, 0], b: AHEAD, w: 0.016, f: 0.006, k: 0.006,
    })), 4, WHITE, 3, 3);
  } else if (S.prop === 'board') {
    /* under an arm, nose up behind */
    hang(STILL, hip);
    const n = [14, 8, 5][lod];
    const c = [0.02, hip[1] + 0.08, 0.262];
    const way = unit([0.94, 0.34, 0]);
    const across = cross([0, 0, 1], way);
    B.loft(Array.from({ length: n + 1 }, (_, i) => {
      const s = Math.sin((((i / n) * 2 - 1) * Math.PI) / 2);
      const w = Math.max(0.006, 0.245 * (1 - Math.abs(s) ** (s > 0 ? 2.2 : 2.8)) ** 0.66);
      return {
        c: add(add(c, way, s * 0.98), [0, 0, 1], 0.05 * Math.max(0, s) ** 3), a: across.map((v) => -v), b: [0, 0, 1], w, f: 0.022 * (0.3 + w / 0.35), k: 0.022 * (0.3 + w / 0.35),
      };
    }), [12, 8, 5][lod], (i, u) => {
      const s = (i + 0.5) / n;
      return (s > 0.7 && s < 0.8) || (lod < 2 && Math.abs(u - 0.25) < 0.05) ? LOW : (s > 0.8 ? TRIM : WHITE);
    }, 3, 3);
  }
  if (S.sat && !cold) {
    /* a towel, with a turned up corner */
    hang(STILL, hip);
    B.loft([[-0.52, 0.0], [-0.5, 0.36], [0.98, 0.36], [1, 0.0]].map(([x, w]) => ({
      c: [x, 0.012, 0.02], a: [0, 0, -1], b: UP, w: Math.max(0.01, w), f: 0.012, k: 0.02,
    })), 4, RUG, 3, 0);
  }
  return bake(B, joints);
}

/* The corners of it for the card: where, which way, what it is a patch of,
 * and what it hangs from. */
function bake(B, joints) {
  const normal = B.facing();
  const known = new Map();
  const from = [];
  const ink = [];
  const index = [];
  for (const list of B.tris) {
    for (let t = 0; t < list.length; t += 4) {
      for (let c = 0; c < 3; c += 1) {
        const k = list[t + c] * 16 + list[t + 3];
        let at = known.get(k);
        if (at === undefined) {
          at = from.length;
          known.set(k, at);
          from.push(list[t + c]);
          ink.push(list[t + 3]);
        }
        index.push(at);
      }
    }
  }
  const n = from.length;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const pin = new Float32Array(n * 3);
  const what = new Float32Array(n * 3);
  from.forEach((v, i) => {
    const [kind, j, some] = [B.on[v * 3], B.on[v * 3 + 1], B.on[v * 3 + 2]];
    for (let c = 0; c < 3; c += 1) {
      pos[i * 3 + c] = B.p[v * 3 + c];
      nor[i * 3 + c] = normal[v * 3 + c];
      pin[i * 3 + c] = joints[j][c];
    }
    what.set([ink[i], kind, some], i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aPin', new THREE.BufferAttribute(pin, 3));
  g.setAttribute('aWhat', new THREE.BufferAttribute(what, 3));
  g.setIndex(n < 65536 ? index : new THREE.BufferAttribute(new Uint32Array(index), 1));
  g.computeBoundingSphere();
  return g;
}

/* THE EIGHT, in ROLES' order. Hands and feet by where they are; `sat` ones
 * have their seat at nought. */
function posed(cold) {
  const stood = [[[-0.02, 0.07, -0.13], [1, 0, -0.1]], [[0.05, 0.07, 0.13], [1, 0, 0.1]]];
  const side = [[0.04, 0.8, -0.27], [-0.6, 0, -0.5]];
  const man = { hip: [0, 0.9, 0], neck: [0.0, 1.425, 0], legs: stood };
  const woman = { woman: true, hip: [0, 0.86, 0], neck: [0.005, 1.345, 0], legs: [[[-0.03, 0.07, -0.09], [1, 0, -0.05]], [[0.06, 0.07, 0.1], [1, 0, 0.2]]] };
  const seat = (more) => ({ sat: true, ...more });
  return [
    /* a hand up against the sun, the other on a hip */
    { ...man, wear: cold ? 'hood' : 'bare', hair: 'short', hat: cold ? 'beanie' : '', arms: [[[0.05, 0.99, -0.17], [-0.3, 0, -1], 0.6], [[0.155, 1.655, 0.085], [0.2, -0.2, 1], 0.25]] },
    /* both arms in the air */
    { ...woman, wear: cold ? 'hood' : 'tee', hair: 'pony', arms: [[[0.05, 1.72, -0.3], [0.1, 0, -1], 0.15], [[0.09, 1.74, 0.27], [0.1, 0, 1], 0.15]] },
    /* filming it, in both hands */
    { ...man, neck: [0.02, 1.42, 0], wear: cold ? 'hood' : 'open', hat: 'cap', hair: 'short', prop: 'phone', arms: [[[0.3, 1.38, -0.095], [0, -1, -0.6], 0.7], [[0.3, 1.38, 0.095], [0, -1, 0.6], 0.7]] },
    /* one hand on her hat */
    cold ? { ...woman, wear: 'hood', hair: 'long', hat: 'beanie', arms: [[[0.2, 1.06, -0.06], [-0.2, -1, -0.5], 0.5], [[0.2, 1.08, 0.06], [-0.2, -1, 0.5], 0.5]] }
      : { ...woman, wear: 'gown', hair: 'long', hat: 'straw', arms: [[[0.05, 0.79, -0.26], [-0.5, 0, -0.6]], [[0.07, 1.585, 0.17], [0.1, 0, 1], 0.4]] },
    /* a child, who has seen it */
    { ...woman, woman: false, kid: true, wear: cold ? 'hood' : 'tee', hat: 'cap', hair: 'short', arms: [[[0.12, 1.6, -0.32], [0, -0.2, -1], 0.1], [[0.3, 1.45, 0.2], [0, -1, 0.6], 0.1]] },
    /* on the way in, or the way out */
    { ...man, wear: cold ? 'hood' : 'bare', hair: 'long', prop: 'board', arms: [side, [[0.06, 0.8, 0.3], [-0.4, 0, 1], 0.7]] },
    /* leant back on both hands */
    seat({ ...woman, hip: [-0.02, 0.12, 0], neck: [-0.26, 0.545, 0], front: [1, 0.5, 0], wear: cold ? 'hood' : 'one', hair: 'long', poke: 0.01, legs: [[[0.74, 0.08, -0.09], [0, 1, 0]], [[0.56, 0.08, 0.13], [0, 1, 0.1]]], arms: [[[-0.44, 0.045, -0.22], [-1, 0, -0.4], -0.5], [[-0.42, 0.045, 0.24], [-1, 0, 0.4], -0.5]] }),
    /* round the knees */
    seat({ ...man, hip: [-0.05, 0.12, 0], neck: [-0.05, 0.62, 0], wear: cold ? 'hood' : 'tee', hair: 'short', hat: cold ? 'beanie' : '', legs: [[[0.44, 0.08, -0.13], [0, 1, -0.2]], [[0.46, 0.08, 0.13], [0, 1, 0.2]]], arms: [[[0.34, 0.36, -0.06], [-0.3, -0.4, -1], 0.6], [[0.36, 0.385, 0.05], [-0.3, -0.4, 1], 0.6]] }),
  ].map((s) => ({ ...s, cold }));
}

/* THE FACES, eight of them on one sheet, a quarter of it across and half of it
 * down each: drawn with a brush, eyes first. Clear where the skin is. */
function faces() {
  const S = 128;
  const page = document.createElement('canvas');
  page.width = S * 4;
  page.height = S * 2;
  const g = page.getContext('2d');
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const INK = '#1c1420';
  const line = (w, pts, ink = INK) => {
    g.strokeStyle = ink;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    if (pts.length === 6) {
      g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    } else {
      g.lineTo(pts[2], pts[3]);
    }
    g.stroke();
  };
  const IRIS = ['#5a3a22', '#2f6e8c', '#3f7a4a', '#6a4a2a', '#4a3048', '#2a5a9a', '#7a5a2a', '#33303a'];
  /* who: 0 a man, 1 a woman or a child; the mouth: 0 shut, 1 open, 2 a grin */
  const LOOK = [[0, 0], [1, 1], [0, 2], [1, 0], [1, 1], [0, 1], [1, 2], [0, 0]];
  LOOK.forEach(([soft, mouth], k) => {
    g.save();
    g.translate((k % 4) * S + S / 2, Math.floor(k / 4) * S + S / 2);
    const shades = k === 6 || k === 2;
    for (const s of [-1, 1]) {
      const x = s * 24;
      const [w, h] = soft ? [13.5, 15.5] : [13, 10];
      const y = soft ? 3 : 1;
      if (!shades) {
        g.fillStyle = '#fffdf6';
        g.beginPath();
        g.ellipse(x, y, w, h, 0, 0, 7);
        g.fill();
        g.save();
        g.clip();
        g.fillStyle = IRIS[k];
        g.beginPath();
        g.ellipse(x - s * 1, y + 1, w * 0.68, h * 0.84, 0, 0, 7);
        g.fill();
        g.fillStyle = INK;
        g.beginPath();
        g.ellipse(x - s * 1, y - 0.5, w * 0.36, h * 0.46, 0, 0, 7);
        g.fill();
        /* the lid's own shadow, over the top of it */
        g.fillStyle = 'rgba(28,20,32,0.45)';
        g.fillRect(x - 20, y - h - 2, 40, h * 0.62);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.ellipse(x - 4, y - h * 0.34, 3.6, 4.2, 0, 0, 7);
        g.fill();
        g.beginPath();
        g.ellipse(x + 4, y + h * 0.42, 1.8, 2, 0, 0, 7);
        g.fill();
        g.restore();
        /* the lash, heaviest at the outside, and flicked */
        line(soft ? 5.4 : 4.6, [x - s * w * 0.95, y - h * 0.42, x, y - h * 1.28, x + s * w * 1.04, y - h * 0.3]);
        if (soft) {
          line(3, [x + s * w * 0.95, y - h * 0.4, x + s * (w + 5.5), y - h * 0.62]);
        }
        line(1.7, [x - s * w * 0.3, y + h * 0.98, x + s * w * 0.3, y + h * 1.1, x + s * w * 0.8, y + h * 0.6]);
      }
      /* a brow says most of it */
      const b = soft ? -23 : -19;
      line(soft ? 3.2 : 5.6, [x - s * 12, b + (mouth === 1 ? -2 : 2), x + s * 3, b - 6, x + s * 14, b + (soft ? 0 : 1)]);
      g.fillStyle = 'rgba(226,84,64,0.26)';
      g.beginPath();
      g.ellipse(s * 38, 21, 9, 5.5, 0, 0, 7);
      g.fill();
    }
    if (shades) {
      g.fillStyle = '#17141f';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(s * 4, -9);
        g.lineTo(s * 47, -11);
        g.quadraticCurveTo(s * 46, 15, s * 25, 15);
        g.quadraticCurveTo(s * 7, 14, s * 4, -9);
        g.fill();
      }
      g.fillRect(-6, -10, 12, 5);
      g.fillStyle = 'rgba(140,214,240,0.85)';
      for (const x of [-38, 11]) {
        g.beginPath();
        g.moveTo(x, -6);
        g.lineTo(x + 13, -7);
        g.lineTo(x + 3, 9);
        g.lineTo(x - 3, 5);
        g.fill();
      }
    }
    /* a nose is a line and a shadow; the mouth */
    line(2, [3, 20, 5.5, 25, 0, 26], 'rgba(90,40,40,0.75)');
    if (mouth === 0) {
      line(3, [-10, 41, 1, 45, 11, 39]);
      line(1.6, [-4, 51, 0, 52.5, 5, 51], 'rgba(90,40,40,0.6)');
    } else {
      const [w, h] = mouth === 1 ? [15, 21] : [19, 14];
      g.fillStyle = '#5c1220';
      g.beginPath();
      g.moveTo(-w, 34);
      g.quadraticCurveTo(0, 38, w, 34);
      g.quadraticCurveTo(w * 0.8, 34 + h, 0, 35 + h);
      g.quadraticCurveTo(-w * 0.8, 34 + h, -w, 34);
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = '#fffaf0';
      g.fillRect(-w, 32, w * 2, mouth === 1 ? 8.5 : 9);
      g.fillStyle = '#e06a70';
      g.beginPath();
      g.ellipse(0, 36 + h, w * 0.6, h * 0.36, 0, 0, 7);
      g.fill();
      g.restore();
      line(2.6, [-w - 1, 33, 0, 38, w + 1, 33]);
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(page);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 2;
  return t;
}

const WARM = [0xff5a4a, 0xffc93c, 0x18b7b0, 0xfff4e0, 0x2f6bd8, 0xff8fb0, 0x8bd450, 0xff8a2a, 0x7a4fd0, 0x1f2f5c].map((h) => new THREE.Color(h));
const COLD = [0xc8452e, 0xe8a628, 0x2a6f78, 0xe9e2d2, 0x28427a, 0x6a3f6a, 0x5f7a3a, 0xd8703a, 0x3a3f4c, 0x8a9aa8].map((h) => new THREE.Color(h));
const LOWS = [0x1f3f78, 0xf7efe0, 0xe8483c, 0x1b9c98, 0x262b3a, 0xffb52e, 0x3a6ad0, 0xf06a92].map((h) => new THREE.Color(h));
const COLD_LOWS = [0x2a3a5a, 0x3c3a3e, 0x54493a, 0x27303a, 0x44506a].map((h) => new THREE.Color(h));

const HEAD_VERT = `
attribute vec3 aPin;
attribute vec3 aWhat;    /* what it is a patch of, what it hangs from, how loosely */
attribute vec3 aTop;
attribute vec3 aLow;
attribute vec4 aSelf;    /* their own number, how excited, whether they are up on their feet, which face */
uniform float uFolkT;
varying vec3 vFkL;
flat varying float vFkWhat;
flat varying vec2 vFkSelf;
flat varying vec3 vFkC;
flat varying vec3 vFkC2;
vec3 fkSkin( float k ) { return k < 0.34 ? vec3( 0.87, 0.52, 0.32 ) : ( k < 0.62 ? vec3( 0.72, 0.36, 0.19 ) : ( k < 0.82 ? vec3( 0.46, 0.2, 0.1 ) : vec3( 0.2, 0.085, 0.05 ) ) ); }
vec3 fkHair( float k ) { return k < 0.36 ? vec3( 0.02, 0.016, 0.026 ) : ( k < 0.56 ? vec3( 0.1, 0.035, 0.014 ) : ( k < 0.72 ? vec3( 0.72, 0.4, 0.1 ) : ( k < 0.84 ? vec3( 0.42, 0.075, 0.03 ) : ( k < 0.97 ? vec3( 0.3, 0.16, 0.06 ) : vec3( 0.1, 0.42, 0.52 ) ) ) ) ); }
vec3 fkTurn( vec3 p, vec3 a ) {
  vec3 s = sin( a );
  vec3 c = cos( a );
  p.xy = vec2( p.x * c.z - p.y * s.z, p.x * s.z + p.y * c.z );
  p.xz = vec2( p.x * c.y + p.z * s.y, p.z * c.y - p.x * s.y );
  p.yz = vec2( p.y * c.x - p.z * s.x, p.y * s.x + p.z * c.x );
  return p;
}
/* how what this corner hangs from is turned this moment */
vec3 fkWay() {
  float s = aSelf.x * 6.2832;
  float t = uFolkT;
  float hot = aSelf.y;
  float beat = t * ( 6.4 + 2.0 * aSelf.x ) + s * 7.0;
  if ( aWhat.y < 0.5 ) return vec3( 0.0 );
  if ( aWhat.y < 2.5 ) {
    float q = aWhat.y < 1.5 ? 1.0 : -1.0;
    return vec3( q * ( 0.03 * sin( t * 1.3 + s ) + 0.24 * hot * sin( beat + q ) ), 0.0, 0.03 * sin( t * 1.1 + s + q ) + 0.13 * hot * cos( beat ) );
  }
  if ( aWhat.y > 3.5 && aWhat.y < 4.5 ) return vec3( 0.0 );
  /* a look along the beach now and then, held, and back */
  float look = sin( t * 0.37 + s * 3.0 ) + 0.6 * sin( t * 0.61 + s * 5.0 );
  return vec3( 0.0, 0.42 * smoothstep( 0.5, 0.9, abs( look ) ) * sign( look ) * ( 1.0 - hot ), 0.035 * sin( t * 0.9 + s ) + 0.07 * hot * sin( beat ) );
}
`;

/*
 * `people` is [{ x, y, z, cheer, yaw, role, size, square }] (the last four if
 * they are known), `watch` the places people here look at. `near` says whether
 * a square's people are drawn by this. Returns { group, list, frame(eye,
 * riders, now, ahead), stats(), dispose() }.
 */
export function buildFolk(people, watch, near, { low = false, cold = false } = {}) {
  const group = new THREE.Group();
  group.name = 'crowd';
  const sheet = faces();
  const clock = { value: 0 };
  const mat = cel({
    color: 0xffffff, bands: 3, tint: 0x5c5680, flat: false, cache: false, side: THREE.DoubleSide,
  });
  const was = mat.onBeforeCompile;
  const user = was && 'comicUser' in was ? was.comicUser : was;
  mat.onBeforeCompile = function folk(shader, renderer) {
    if (user) {
      user.call(this, shader, renderer);
    }
    shader.uniforms.uFolkT = clock;
    shader.uniforms.uFaces = { value: sheet };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${HEAD_VERT}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 fkA = fkWay();
        objectNormal = fkTurn( objectNormal, fkA );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vFkL = aWhat.x > 2.5 && ( aWhat.x < 3.5 || ( aWhat.x > 6.5 && aWhat.x < 7.5 ) ) ? position - aPin : position;
          vFkWhat = aWhat.x;
          vFkSelf = aSelf.xw;
          float k = aSelf.x;
          float w = aWhat.x;
          vFkC2 = aLow;
          vFkC = w < 0.5 || ( w > 6.5 && w < 7.5 ) || w > 9.5 ? fkSkin( fract( k * 13.0 ) ) : ( w < 1.5 ? aTop : ( w < 2.5 ? aLow : ( w < 3.5 ? fkHair( fract( k * 7.0 ) )
            : ( w < 4.5 ? mix( aTop * vec3( 0.3, 0.32, 0.42 ), vec3( 0.92, 0.88, 0.8 ), step( 0.5, fract( k * 23.0 ) ) ) : ( w < 5.5 ? vec3( 0.025, 0.025, 0.04 ) : ( w < 6.5 ? vec3( 0.95, 0.92, 0.84 ) : ( w < 8.5 ? vec3( 0.82, 0.56, 0.22 ) : aTop ) ) ) ) ) ) );
          if ( w > 0.5 && w < 1.5 ) vFkC2 = dot( aTop, vec3( 0.33 ) ) > 0.4 ? aTop * vec3( 0.3, 0.34, 0.5 ) : mix( aTop, vec3( 1.0, 0.95, 0.84 ), 0.85 );
          transformed = aPin + fkTurn( transformed - aPin, fkA );
          float t = uFolkT;
          float s = k * 6.2832;
          /* the wind has hems and hair */
          transformed += aWhat.z * vec3( -0.1 - 0.05 * sin( t * 2.3 + s + position.y * 5.0 ), 0.02 * sin( t * 3.7 + s ), 0.07 * sin( t * 3.1 + s + position.y * 7.0 ) );
          /* breathing, and their weight from one foot to the other */
          float hi = position.y * position.y;
          transformed.z += 0.012 * hi * sin( t * 0.8 + s ) * aSelf.z;
          transformed.x += 0.004 * hi * sin( t * 1.7 + s );
          float hop = max( 0.0, sin( t * ( 6.4 + 2.0 * k ) + s * 7.0 ) );
          transformed.y += 0.17 * aSelf.y * aSelf.z * hop * hop;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vFkL;
flat varying float vFkWhat;
flat varying vec2 vFkSelf;
flat varying vec3 vFkC;
flat varying vec3 vFkC2;
uniform sampler2D uFaces;
float fkAt( float v ) { float w = max( fwidth( v ), 1e-4 ) * 0.7; return smoothstep( -w, w, v ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 c = vFkC;
    vec3 p = vFkL;
    if ( vFkWhat > 6.5 && vFkWhat < 7.5 ) {
      /* the face, straight on: a hand and a half across */
      vec2 at = vec2( -p.z, p.y - 0.176 ) / 0.222;
      if ( abs( at.x ) < 0.49 && abs( at.y ) < 0.49 ) {
        float f = vFkSelf.y;
        vec4 k = texture2D( uFaces, ( vec2( mod( f, 4.0 ), f < 3.5 ? 1.0 : 0.0 ) + at + 0.5 ) / vec2( 4.0, 2.0 ), -0.6 );
        c = mix( c, k.rgb / max( k.a, 0.02 ), k.a );
      }
    } else if ( vFkWhat > 0.5 && vFkWhat < 2.5 ) {
      /* stripes, a band, big flowers, or nothing at all */
      float k = fract( vFkSelf.x * 17.0 + vFkWhat * 0.37 );
      if ( k < 0.2 ) c = mix( c, vFkC2, fkAt( fract( p.y * 9.5 ) - 0.56 ) );
      else if ( k < 0.34 ) c = mix( c, vFkC2, fkAt( 0.05 - abs( fract( p.y * 1.7 + 0.1 ) - 0.5 ) ) );
      else if ( k < ${cold ? '0.0' : '0.62'} ) {
        vec2 q = vec2( atan( p.z, p.x + 0.001 ) * 1.5, p.y * 7.0 );
        q.x += 0.5 * mod( floor( q.y ), 2.0 );
        vec2 o = fract( q ) - 0.5;
        float a = atan( o.y, o.x ) + floor( q.y ) * 1.7;
        float r = length( o );
        c = mix( c, vFkC2, fkAt( 0.24 + 0.12 * cos( a * 5.0 ) - r ) );
        c = mix( c, vec3( 1.0, 0.86, 0.34 ), fkAt( 0.07 - r ) );
      }
    } else if ( vFkWhat > 9.5 ) {
      /* a chest and a stomach, in five strokes of a brush */
      float z = abs( p.z );
      float y = p.y;
      float pen = fkAt( 0.0048 - abs( y - 1.225 + 3.2 * ( z - 0.07 ) * ( z - 0.07 ) ) ) * fkAt( 0.055 - abs( z - 0.07 ) );
      pen = max( pen, fkAt( 0.0034 - z ) * fkAt( 0.12 - abs( y - 1.1 ) ) );
      pen = max( pen, fkAt( 0.0034 - abs( y - 1.115 ) ) * fkAt( 0.018 - abs( z - 0.034 ) ) );
      pen = max( pen, fkAt( 0.0034 - abs( y - 1.055 ) ) * fkAt( 0.016 - abs( z - 0.032 ) ) );
      pen = max( pen, fkAt( 0.009 - length( vec2( z, y - 0.985 ) ) ) );
      pen = max( pen, fkAt( 0.0045 - abs( y - 1.372 - z * 0.12 ) ) * fkAt( 0.034 - abs( z - 0.06 ) ) );
      pen *= step( 0.02, p.x );
      /* and a back: down the middle of it, and round under each shoulder */
      float back = fkAt( 0.0036 - z ) * fkAt( 0.13 - abs( y - 1.15 ) );
      back = max( back, fkAt( 0.0042 - abs( length( vec2( ( z - 0.075 ) * 1.25, y - 1.285 ) ) - 0.062 ) ) * step( y, 1.268 ) * step( z, 0.12 ) );
      pen = max( pen, back * step( p.x, -0.02 ) );
      c *= 1.0 - 0.42 * pen;
    } else if ( vFkWhat > 8.5 ) {
      c = mix( c, vec3( 0.96, 0.92, 0.84 ), fkAt( fract( p.x * 5.0 ) - 0.6 ) );
    } else if ( vFkWhat > 2.5 && vFkWhat < 3.5 ) {
      /* the light round the crown of it, in one torn ring, and the pen down
       * the length of it */
      float q = atan( p.z, p.x + 0.001 );
      float ring = 0.225 + 0.012 * sin( q * 9.0 ) + 0.006 * sin( q * 23.0 );
      c += ( c * 0.8 + 0.03 ) * fkAt( 0.011 + 0.007 * sin( q * 17.0 ) - abs( p.y - ring ) );
      c *= 1.0 - 0.3 * fkAt( 0.07 - abs( fract( q * 4.5 + p.y * 0.6 ) - 0.5 ) ) * step( p.y, 0.2 );
    }
    diffuseColor.rgb = c;
  }`);
  };
  mat.customProgramCacheKey = () => `surfFolk${cold}`;

  const list = people.map((p) => {
    const w = whoIs(p);
    const role = p.role === undefined ? w.role : p.role;
    let { yaw } = p;
    if (yaw === undefined) {
      let best = Infinity;
      yaw = 0;
      for (const q of watch) {
        const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
        if (d < best) {
          best = d;
          yaw = Math.atan2(q.z - p.z, q.x - p.x) + (w.h - 0.5) * 0.7;
        }
      }
    }
    const pick = (l, k) => l[Math.floor(((w.h * k) % 1) * l.length) % l.length];
    const size = (p.size || w.size) * (role === 4 ? 0.7 : 1);
    /* men's faces and the others', and a child's eyes are never shaded */
    const men = [0, 2, 5, 7];
    const rest = [1, 3, 4, 6];
    const face = role === 4 ? 4 : pick([0, 2, 5, 7].includes(role) ? men : rest, 31);
    return {
      ...p, role, size, h: w.h, yaw, face, top: pick(cold ? COLD : WARM, 5), low: pick(cold ? COLD_LOWS : LOWS, 11), s: Math.sin(yaw) * size, c: Math.cos(yaw) * size,
    };
  });
  const count = ROLES.map((_, r) => list.filter((p) => p.role === r).length);
  const poses = posed(cold);
  const LODS = low ? [1, 2] : [0, 1, 2];
  const rows = LODS.map((lod) => poses.map((s, r) => {
    if (!count[r]) {
      return null;
    }
    const g = figure(s, lod);
    const own = {};
    for (const [name, n] of [['aTop', 3], ['aLow', 3], ['aSelf', 4]]) {
      own[name] = new THREE.InstancedBufferAttribute(new Float32Array(count[r] * n), n);
      own[name].setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, own[name]);
    }
    const m = new THREE.InstancedMesh(g, mat, count[r]);
    m.name = `crowd:${ROLES[r]}${lod}`;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.visible = false;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);
    return { m, own, n: 0 };
  }));
  const [CLOSE, MIDDLE] = low ? [0, 9] : [8, 24];
  const looked = new THREE.Vector3();
  const stood = new THREE.Vector3();
  let last = -Infinity;
  let shown = 0;
  return {
    group,
    list,
    frame(eye, riders, now, ahead) {
      clock.value = (now / 1000) % 3600;
      if (now - last < 125 && now >= last && ahead.dot(looked) > 0.95 && eye.distanceToSquared(stood) < 4) {
        return;
      }
      last = now;
      looked.copy(ahead);
      stood.copy(eye);
      for (const row of rows) {
        for (const q of row) {
          if (q) {
            q.n = 0;
          }
        }
      }
      shown = 0;
      for (const p of list) {
        const dx = p.x - eye.x;
        const dy = p.y + 1 - eye.y;
        const dz = p.z - eye.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (!near(p, d) || dx * ahead.x + dy * ahead.y + dz * ahead.z < 0.35 * d - 4) {
          continue;
        }
        let hot = 0;
        for (let k = 0; k < riders.length; k += 1) {
          const r = riders[k];
          if (r.on) {
            const q = (r.x - p.x) ** 2 + (r.z - p.z) ** 2;
            if (q < 19600) {
              hot = Math.max(hot, 1 - q / 19600);
            }
          }
        }
        hot = p.cheer ? Math.max(0.55, hot) : hot * (0.35 + 0.5 * p.h);
        const lod = d < CLOSE ? 0 : (d < MIDDLE ? 1 : 2);
        const { m, own } = rows[low ? lod - 1 : lod][p.role];
        const q = rows[low ? lod - 1 : lod][p.role];
        const i = q.n;
        q.n += 1;
        shown += 1;
        const e = m.instanceMatrix.array;
        const o = i * 16;
        e[o] = p.c;
        e[o + 1] = 0;
        e[o + 2] = p.s;
        e[o + 3] = 0;
        e[o + 4] = 0;
        e[o + 5] = p.size;
        e[o + 6] = 0;
        e[o + 7] = 0;
        e[o + 8] = -p.s;
        e[o + 9] = 0;
        e[o + 10] = p.c;
        e[o + 11] = 0;
        e[o + 12] = p.x;
        e[o + 13] = p.y;
        e[o + 14] = p.z;
        e[o + 15] = 1;
        own.aTop.setXYZ(i, p.top.r, p.top.g, p.top.b);
        own.aLow.setXYZ(i, p.low.r, p.low.g, p.low.b);
        own.aSelf.setXYZW(i, p.h, hot, p.role > 5 || p.role === 5 ? 0 : 1, p.face);
      }
      for (const row of rows) {
        for (const q of row) {
          if (!q) {
            continue;
          }
          const { m, own, n } = q;
          m.count = n;
          m.visible = n > 0;
          if (n) {
            for (const a of [m.instanceMatrix, own.aTop, own.aLow, own.aSelf]) {
              a.clearUpdateRanges();
              a.addUpdateRange(0, n * a.itemSize);
              a.needsUpdate = true;
            }
          }
        }
      }
    },
    stats: () => ({ people: list.length, shown, triangles: rows.map((row) => row.map((q) => (q ? q.m.geometry.index.count / 3 : 0))) }),
    dispose() {
      for (const row of rows) {
        for (const q of row) {
          if (q) {
            q.m.geometry.dispose();
            q.m.dispose();
          }
        }
      }
      sheet.dispose();
      mat.dispose();
      group.removeFromParent();
    },
  };
}
