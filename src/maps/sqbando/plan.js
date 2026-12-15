/*
 * plan.js: Squadding Quads' bando, Chatterley Whitfield Colliery near
 * Stoke-on-Trent, as a MOCK UP for the owner's approval (2026-12-15). Not
 * for main: the owner asked for mock ups of both Squadding Quads maps before
 * anything is built.
 *
 * WHERE THE NUMBERS COME FROM. Every building's footprint is OpenStreetMap's
 * outline of it (the colliery's buildings are mapped one by one and named:
 * the boiler house, the lamp house, the Hesketh winding house, the four
 * shafts), turned into a frame that runs along the old railway cutting, so
 * the site's grid lies on the world's axes. u runs along the cutting toward
 * the north east, v across it toward the north west, metres, from the
 * chimney. The world is x = u - 40, z = -v. The chimney's base (6.5 m) is the
 * listed building record's; its height, the headframes' and the
 * buildings' are read off Squadding Quads' footage against each other and
 * are the mock up's guesses until Gaz gives real ones.
 *
 * THE GROUND. The plant's ground is flat at zero, so the cutting is the
 * zero and the colliery stands on a plateau G metres up: solid boxes north
 * and south of the cutting, drawn as one plane each.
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

import { Pole, rng } from '../northpole/frame.js';

/* The plateau's height over the cutting's floor. */
export const G = 6;
/* The cutting, in v: its floor, the brick wall on its north side and the
 * wooded bank on its south. In u it runs the length of the site. */
export const CUT = { v0: -56, v1: -42, bank: -68, u0: -175, u1: 262 };

const X = (u) => u - 40;
const Z = (v) => -v;
const u0of = (x) => x + 40;
const v0of = (z) => -z;

/* A box in the site's frame, u and v as OSM gives them, y over the cutting. */
function sbox(I, m, u0, y0, v0, u1, y1, v1, opts) {
  return I.box(m, X(Math.min(u0, u1)), y0, Z(Math.max(v0, v1)), X(Math.max(u0, u1)), y1, Z(Math.min(v0, v1)), opts);
}
function shidden(I, u0, y0, v0, u1, y1, v1, name = 'hidden') {
  return I.hidden(X(Math.min(u0, u1)), y0, Z(Math.max(v0, v1)), X(Math.max(u0, u1)), y1, Z(Math.min(v0, v1)), 'wall', name);
}
function spaint(I, m, u0, y0, v0, u1, y1, v1, fine = true) {
  return I.paint(m, X(Math.min(u0, u1)), y0, Z(Math.max(v0, v1)), X(Math.max(u0, u1)), y1, Z(Math.min(v0, v1)), fine);
}

/*
 * A gabled roof over a box from u0..u1, v0..v1, its ridge along `axis`
 * ('u' or 'v'), drawn as one prism and solid as stepped boxes under it.
 */
/*
 * A GABLED ROOF, solid as stepped hidden boxes over its attic. `fall` is a
 * stretch of it that has come in, [from, to] as fractions of its length:
 * no sheets, no attic there, only the steel rafters and the ridge, so the
 * hall under it opens to the sky and a quad drops in between the rafters
 * (the owner's "make these maps special" of 2026-12-15; the footage's
 * roofs are holed like this all over the site).
 */
function gableRoof(I, m, u0, v0, u1, v1, eave, ridge, axis = 'u', over = 0.5, fall = null) {
  const th = 0.3;
  const n = 6;
  const alongU = axis === 'u';
  const c = alongU ? Z((v0 + v1) / 2) : X((u0 + u1) / 2);
  const half = (alongU ? Math.abs(v1 - v0) : Math.abs(u1 - u0)) / 2 + over;
  const k = (ridge - eave) / (half - over);
  const e = eave - k * over;
  /* the long axis, world: lo to hi */
  const lo = alongU ? X(u0) : Z(Math.max(v0, v1));
  const hi = alongU ? X(u1) : Z(Math.min(v0, v1));
  const at = (f) => lo + (hi - lo) * f;
  const spans = fall ? [[0, fall[0]], [fall[1], 1]] : [[0, 1]];
  const ax = alongU ? 'x' : 'z';
  for (const [f0, f1] of spans) {
    const e0 = at(f0) - (f0 === 0 ? over : 0);
    const e1 = at(f1) + (f1 === 1 ? over : 0);
    I.prism(m, ax, [[c - half, e], [c, ridge], [c + half, e], [c + half, e - th], [c, ridge - th], [c - half, e - th]], e0, e1);
    I.prism('sqBrick', ax, [[c - half + over, eave], [c, ridge - th], [c + half - over, eave]], at(f0), at(f1));
    for (let i = 0; i < n; i += 1) {
      const a0 = (half - over) * i / n;
      const a1 = (half - over) * (i + 1) / n;
      const top = ridge - k * a0;
      for (const sd of [-1, 1]) {
        const p0 = c + sd * a0;
        const p1 = c + sd * a1;
        if (alongU) {
          I.hidden(at(f0), eave, Math.min(p0, p1), at(f1), top, Math.max(p0, p1), 'wall', 'roof');
        } else {
          I.hidden(Math.min(p0, p1), eave, at(f0), Math.max(p0, p1), top, at(f1), 'wall', 'roof');
        }
      }
    }
  }
  if (fall) {
    const w = (q, y, cc) => (alongU ? [q, y, cc] : [cc, y, q]);
    const a0 = at(fall[0]);
    const a1 = at(fall[1]);
    I.cap('sqRustDark', w(a0, ridge - 0.25, c), w(a1, ridge - 0.25, c), 0.14, { kind: 'pole', name: 'ridge beam' });
    const steps = Math.max(3, Math.round(Math.abs(a1 - a0) / 2.2));
    for (let i = 1; i < steps; i += 1) {
      if (i % 3 === 2 || i % 5 === 4) continue;
      const q = a0 + ((a1 - a0) * i) / steps;
      for (const sd of [-1, 1]) {
        /* some rafters have gone one side only */
        if ((i * 7 + (sd > 0 ? 3 : 0)) % 4 === 0) continue;
        I.cap('sqRustDark', w(q, eave + 0.1, c + sd * (half - over - 0.25)), w(q, ridge - 0.3, c), 0.11, { kind: 'pole', name: 'rafter' });
      }
    }
    /* the purlins that held the sheets, a few left, sagging nothing */
    for (const t of [0.5]) {
      for (const sd of [-1, 1]) {
        const cc = c + sd * (half - over) * t;
        I.cap('sqRustDark', w(a0, ridge - k * (half - over) * t - 0.25, cc), w(a1, ridge - k * (half - over) * t - 0.25, cc), 0.08, { kind: 'pole', name: 'purlin' });
      }
    }
    /* for scripts/squad-check.js: the drop in, down the gap's middle */
    I.lines = I.lines || [];
    /* where the second rafter is missing, half way down the slope's top */
    const q2 = a0 + ((a1 - a0) * 2) / steps;
    I.lines.push({ name: `ROOF DROP ${I.lines.length}`, a: w(q2, ridge + 2, c + (half - over) * 0.25), b: w(q2, G + 4.6, c + (half - over) * 0.25), r: 0.6 });
  }
}

/*
 * A BRICK BUILDING YOU CAN FLY THROUGH. The owner, 2026-12-15 11:18Z, on the
 * first flight: "in the bando map, i should be able to fly through every
 * building, every one". So a building is four walls (Parts.wall cuts the
 * openings) round an empty hall, with a door in every wall, a second and
 * third along a long one, and its windows real openings, every one a line:
 * in at a door, out of a window. A flat roof is a slab on the walls; a
 * gabled one keeps its attic solid above the eaves (gableRoof), so the
 * hall under it is the flyable space. Frames are painted round each window
 * on the outside face, drawn only, a few centimetres proud.
 */
const WALL_T = 0.4;
function hollow(I, b) {
  const t = WALL_T;
  const y0 = G;
  const eave = G + b.h;
  const m = b.m ?? 'sqBrick';
  const floors = b.floors || 1;
  const fh = b.h / floors;
  const doorH = Math.min(b.h - 1.2, 4.2);
  /* the openings of one wall, from a0 to a1 along it (world metres) */
  const openings = (a0, a1) => {
    const len = a1 - a0;
    const n = Math.max(1, Math.round(len / 22));
    const dw = Math.min(3.4, len * 0.4);
    const doors = [];
    for (let k = 0; k < n; k += 1) {
      doors.push(a0 + len * (k + 0.5) / n);
    }
    const holes = doors.map((d) => ({ from: d - dw / 2, to: d + dw / 2, y0, y1: y0 + doorH, door: true }));
    for (let f = 0; f < floors; f += 1) {
      const wy0 = y0 + f * fh + Math.max(0.9, fh * 0.3);
      const wy1 = Math.min(y0 + (f + 1) * fh - 0.5, wy0 + Math.max(1.4, fh * 0.48));
      if (wy1 - wy0 < 1.2) {
        continue;
      }
      for (let a = a0 + 2.2; a < a1 - 2.2; a += b.bay ?? 3.2) {
        if (doors.some((d) => Math.abs(d - (a + 0.7)) < dw / 2 + 1.2) && wy0 < y0 + doorH + 0.4) {
          continue;
        }
        holes.push({ from: a, to: a + 1.4, y0: wy0, y1: wy1 });
      }
    }
    return holes;
  };
  const xs = [X(b.u0), X(b.u1)];
  const zs = [Z(b.v1), Z(b.v0)];
  const walls = [
    { axis: 'x', at: zs[1] - t / 2, out: 1, a0: xs[0], a1: xs[1] },
    { axis: 'x', at: zs[0] + t / 2, out: -1, a0: xs[0], a1: xs[1] },
    { axis: 'z', at: xs[0] + t / 2, out: -1, a0: zs[0] + t, a1: zs[1] - t },
    { axis: 'z', at: xs[1] - t / 2, out: 1, a0: zs[0] + t, a1: zs[1] - t },
  ];
  I.ways = I.ways || [];
  /* An opening whose outside meets a neighbour's wall (the offices are a
   * terrace, the fan house backs onto the fitters shop) would be a hole
   * into brick, so it is left out: those walls stand whole. */
  const faces = (w, h) => {
    const mid = (h.from + h.to) / 2;
    const ox = w.axis === 'x' ? mid : w.at + w.out * 1.0;
    const oz = w.axis === 'x' ? w.at + w.out * 1.0 : mid;
    if (FEET.some((p) => Math.abs(p[0] - ox) < 1.2 + (w.axis === 'x' ? (h.to - h.from) / 2 : 0) && Math.abs(p[2] - oz) < 1.2 + (w.axis === 'z' ? (h.to - h.from) / 2 : 0))) {
      return true;
    }
    return FOOTPRINTS.some((f) => f.name !== b.name && ox > X(f.u0) - 0.3 && ox < X(f.u1) + 0.3 && oz > Z(f.v1) - 0.3 && oz < Z(f.v0) + 0.3);
  };
  for (const w of walls) {
    const holes = openings(w.a0, w.a1).filter((h) => !faces(w, h));
    /* every doorway, recorded for scripts/squad-check.js: a way in */
    for (const h of holes.filter((o) => o.door)) {
      const mid = (h.from + h.to) / 2;
      I.ways.push({
        name: `${b.name} door`, x: w.axis === 'x' ? mid : w.at, z: w.axis === 'x' ? w.at : mid,
        along: w.axis === 'x' ? 'z' : 'x', w: h.to - h.from, h0: h.y0, h1: h.y1,
      });
    }
    I.wall(m, { axis: w.axis, at: w.at, t, from: w.a0, to: w.a1, y0, y1: eave, holes: holes.map(({ from, to, y0: h0, y1: h1 }) => ({ from, to, y0: h0, y1: h1 })) }, { name: b.name });
    /* frames round the windows and a dark lintel over the doors, outside */
    I.dress(() => {
      const face = w.at + w.out * (t / 2);
      for (const h of holes) {
        const trim = h.door ? 'sqBrickDark' : 'sqFrame';
        const bars = h.door
          ? [[h.from - 0.2, h.y1, h.to + 0.2, h.y1 + 0.3]]
          : [[h.from - 0.12, h.y0 - 0.14, h.to + 0.12, h.y0], [h.from - 0.12, h.y1, h.to + 0.12, h.y1 + 0.12],
            [h.from - 0.12, h.y0, h.from, h.y1], [h.to, h.y0, h.to + 0.12, h.y1]];
        for (const [a0, c0, a1, c1] of bars) {
          if (w.axis === 'x') {
            I.paint(trim, a0, c0, Math.min(face, face + w.out * 0.06), a1, c1, Math.max(face, face + w.out * 0.06));
          } else {
            I.paint(trim, Math.min(face, face + w.out * 0.06), c0, a0, Math.max(face, face + w.out * 0.06), c1, a1);
          }
        }
      }
    });
  }
  /* the floor inside, swept concrete */
  I.paint('sqConcrete', xs[0] + t, y0, zs[0] + t, xs[1] - t, y0 + 0.02, zs[1] - t);
  inside(I, b, { x0: xs[0] + t, x1: xs[1] - t, z0: zs[0] + t, z1: zs[1] - t, fh, floors, doorTop: y0 + doorH, eave });
}

/*
 * INSIDE A BUILDING, the owner's "make these maps special" of 2026-12-15:
 * the halls were empty boxes. A building of two or three floors keeps its
 * upper floors, concrete slabs over the doors, each fallen through in one
 * long void so a quad climbs from the ground floor to the next and out of
 * an upper window; where the roof has come in too, the void is under it,
 * so the drop from the sky goes to the ground. A wide hall has a row of
 * steel columns down its middle; every hall has a heap or two of what came
 * down. All of it two metres off the walls, so every doorway stays open.
 */
function inside(I, b, c) {
  const W = c.x1 - c.x0;
  const D = c.z1 - c.z0;
  const alongX = b.axis ? b.axis === 'u' : W >= D;
  const len = alongX ? W : D;
  const wid = alongX ? D : W;
  /* a box from long axis [a0, a1] by cross axis [b0, b1], world */
  const box = (m, a0, b0, a1, b1, y0, y1, o) => (alongX
    ? I.box(m, c.x0 + a0, y0, c.z0 + b0, c.x0 + a1, y1, c.z0 + b1, o)
    : I.box(m, c.x0 + b0, y0, c.z1 - a1, c.x0 + b1, y1, c.z1 - a0, o));
  const at = (a, q) => (alongX ? [c.x0 + a, c.z0 + q] : [c.x0 + q, c.z1 - a]);
  /* the void: under a fallen roof, its span; under a flat roof's hole, it;
   * otherwise most of the way along one side */
  let v0 = len * 0.55;
  let v1 = len * 0.85;
  let q0 = wid * 0.2;
  let q1 = wid * 0.8;
  if (b.fall) {
    /* gableRoof's fractions run from the long axis's low world end */
    const lo = alongX ? 0 : len;
    const f = (k) => Math.abs(lo - len * k);
    v0 = Math.min(f(b.fall[0]), f(b.fall[1])) + 0.3;
    v1 = Math.max(f(b.fall[0]), f(b.fall[1])) - 0.3;
    q0 = 0.4;
    q1 = wid - 0.4;
  } else if (b.hole) {
    const [fu0, fu1, fv0, fv1] = b.hole;
    const a = alongX ? [fu0, fu1] : [1 - fv1, 1 - fv0];
    const q = alongX ? [1 - fv1, 1 - fv0] : [fu0, fu1];
    v0 = len * a[0];
    v1 = len * a[1];
    q0 = wid * q[0];
    q1 = wid * q[1];
  }
  if (c.floors >= 2 && wid > 5) {
    let under = c.doorTop + 0.12;
    for (let f = 1; f < c.floors; f += 1) {
      const y = Math.max(G + f * c.fh - 0.3, under);
      if (y + 0.3 > c.eave - 2.4) {
        break;
      }
      const slab = (a0, b0, a1, b1) => {
        if (a1 - a0 > 0.2 && b1 - b0 > 0.2) {
          box('sqConcrete', a0, b0, a1, b1, y, y + 0.3, { name: 'upper floor' });
        }
      };
      slab(0, 0, v0, wid);
      slab(v1, 0, len, wid);
      slab(v0, 0, v1, q0);
      slab(v0, q1, v1, wid);
      /* the broken edge: a joist or two left across the void */
      const mid = (v0 + v1) / 2;
      if (v1 - v0 > 6) {
        box('sqRustDark', mid - 0.1, q0, mid + 0.1, q1, y + 0.05, y + 0.3, { kind: 'pole', name: 'joist' });
        I.lines = I.lines || [];
        const [lx, lz] = at(mid - (v1 - v0) / 4, (q0 + q1) / 2);
        I.lines.push({ name: `CLIMB ${I.lines.length}`, a: [lx, G + 1.5, lz], b: [lx, c.eave - 1.5, lz], r: 0.6 });
      }
      under = y + c.fh;
    }
  }
  /* a winding house keeps its steam winding engine: a concrete bed, the
   * rope drum across the hall, a cylinder either side lying along it */
  let engine = null;
  if (/Winding House/.test(b.name) && wid > 6 && len > 11.5) {
    /* off the void where there is room, and never within reach of a door */
    const a = Math.min(len - 4.8, Math.max(6.4, (v0 + v1) / 2 > len / 2 ? v0 * 0.5 : (v1 + len) / 2));
    engine = a;
    const q = wid / 2;
    const span = Math.min(3.2, wid - 4.4);
    box('sqConcrete', a - 2.2, q - span / 2 - 0.4, a + 2.2, q + span / 2 + 0.4, G, G + 0.8, { name: 'engine bed' });
    const [ex, ez] = at(a, q);
    const [ax, az] = at(a, q - span / 2);
    const [bx, bz] = at(a, q + span / 2);
    I.cyl('sqSteel', [ax, G + 2.2, az], [bx, G + 2.2, bz], 1.35, 18);
    for (const [cx, cz] of [[ax, az], [bx, bz]]) {
      I.cyl('sqRustDark', [cx + (ex - cx) * 0.02, G + 2.2, cz + (ez - cz) * 0.02], [cx + (ex - cx) * 0.1, G + 2.2, cz + (ez - cz) * 0.1], 1.5, 18);
    }
    I.cap('sqSteel', [ax, G + 2.2, az], [bx, G + 2.2, bz], 1.4, { kind: 'rock', name: 'winding drum', draw: false });
    for (const sq of [-1, 1]) {
      const [c0x, c0z] = at(a - 0.4, q + sq * (span / 2 + 0.1));
      const [c1x, c1z] = at(a - 3.4, q + sq * (span / 2 + 0.1));
      I.cap('sqRustDark', [c0x, G + 1.35, c0z], [c1x, G + 1.35, c1z], 0.55, { kind: 'rock', name: 'engine cylinder' });
    }
  }
  /* columns down the middle of a wide hall, off the void's joists */
  if (wid > 9) {
    for (let a = 4; a < len - 3.5; a += 6.5) {
      const [x, z] = at(a, wid / 2);
      if ((a > v0 - 1 && a < v1 + 1) || (engine !== null && Math.abs(a - engine) < 5)) continue;
      I.post('sqRust', x, z, G, c.eave, 0.18, { kind: 'pole', name: 'column' });
    }
  }
  /* what came down: a heap on the floor, off the walls and the middle */
  const heaps = Math.min(3, Math.floor(len / 12));
  for (let k = 0; k < heaps; k += 1) {
    const a = len * (k + 0.5) / heaps;
    if ((a > v0 - 2 && a < v1 + 2) || (engine !== null && Math.abs(a - engine) < 5)) continue;
    const [x, z] = at(a, k % 2 ? wid * 0.25 : wid * 0.75);
    const R = Math.min(1.3, wid * 0.1);
    if (R < 0.6) continue;
    I.ball('sqRubble', x, G, z, R, 0.45);
    I.cap('sqRubble', [x - R * 0.3, G, z], [x + R * 0.3, G, z], R * 0.38, { kind: 'rock', name: 'rubble' });
  }
}

function block(I, b) {
  const eave = G + b.h;
  hollow(I, b);
  if (b.roof === 'gable') {
    const span = b.axis === 'v' ? b.u1 - b.u0 : b.v1 - b.v0;
    gableRoof(I, b.rm ?? 'sqRoof', b.u0, b.v0, b.u1, b.v1, eave, eave + span * 0.28, b.axis ?? 'u', 0.5, b.fall);
  } else if (b.hole) {
    /* a flat roof fallen in: the slab round a hole, joists across it */
    const [fu0, fu1, fv0, fv1] = b.hole;
    const hu0 = b.u0 + (b.u1 - b.u0) * fu0;
    const hu1 = b.u0 + (b.u1 - b.u0) * fu1;
    const hv0 = b.v0 + (b.v1 - b.v0) * fv0;
    const hv1 = b.v0 + (b.v1 - b.v0) * fv1;
    const slab = (a0, c0, a1, c1) => sbox(I, 'sqBrickDark', a0, eave - 0.3, c0, a1, eave + 0.5, c1, { name: 'flat roof' });
    slab(b.u0 - 0.2, b.v0 - 0.2, hu0, b.v1 + 0.2);
    slab(hu1, b.v0 - 0.2, b.u1 + 0.2, b.v1 + 0.2);
    slab(hu0, b.v0 - 0.2, hu1, hv0);
    slab(hu0, hv1, hu1, b.v1 + 0.2);
    let gone = null;
    for (let k = 1, u = hu0 + 2.4; u < hu1 - 1; k += 1, u += 2.4) {
      if (k % 3 === 2) {
        gone = gone ?? u;
        continue;
      }
      sbox(I, 'sqRustDark', u - 0.12, eave - 0.25, hv0, u + 0.12, eave + 0.1, hv1, { kind: 'pole', name: 'joist' });
    }
    I.lines = I.lines || [];
    const um = gone ?? (hu0 + hu1) / 2;
    I.lines.push({ name: `ROOF DROP ${I.lines.length}`, a: [X(um), eave + 3, Z((hv0 + hv1) / 2)], b: [X(um), G + 2, Z((hv0 + hv1) / 2)], r: 0.6 });
  } else {
    sbox(I, 'sqBrickDark', b.u0 - 0.2, eave - 0.3, b.v0 - 0.2, b.u1 + 0.2, eave + 0.5, b.v1 + 0.2, { name: 'flat roof' });
  }
}

/*
 * A roofless ruin: four brick walls, each with its doors and the gaps where
 * the windows were, and steel columns standing inside where the roof was.
 * The main boiler house is one (its roof and its high steelwork came off in
 * the late twentieth century, the listing says), and a quad flies through it.
 */
function ruin(I, r) {
  const t = 0.6;
  const y0 = G;
  const y1 = G + r.h;
  const ww = (axis, at, a0, a1, holes) => I.wall('sqBrick', { axis, at, t, from: a0, to: a1, y0, y1, holes }, { name: r.name });
  /* window gaps along each wall, and the doors given */
  const gaps = (a0, a1, doors) => {
    const out = [];
    for (let a = a0 + 4; a < a1 - 3; a += 6) {
      out.push({ from: a, to: a + 2.2, y0: y0 + 3.2, y1: y0 + 6.4 });
    }
    for (const d of doors) {
      out.push({ from: d - 2.5, to: d + 2.5, y0, y1: y0 + 5.5 });
    }
    return out;
  };
  /* walls along u at v0 and v1 (world z), along v at u0 and u1 (world x) */
  ww('x', Z(r.v0), X(r.u0), X(r.u1), gaps(X(r.u0), X(r.u1), (r.doorsU ?? []).map(X)));
  ww('x', Z(r.v1), X(r.u0), X(r.u1), gaps(X(r.u0), X(r.u1), (r.doorsU2 ?? []).map(X)));
  ww('z', X(r.u0), Z(r.v1), Z(r.v0), gaps(Z(r.v1), Z(r.v0), (r.doorsV ?? []).map(Z)));
  ww('z', X(r.u1), Z(r.v1), Z(r.v0), gaps(Z(r.v1), Z(r.v0), (r.doorsV2 ?? []).map(Z)));
  /* the steel frame that is left: columns and a few beams, rusted */
  for (let u = r.u0 + 8; u < r.u1 - 4; u += 10) {
    for (const v of [r.v0 + 6, r.v1 - 6]) {
      I.post('sqRust', X(u), Z(v), y0, y1 + 1.5, 0.25, { kind: 'pole', name: 'stanchion' });
    }
    sbox(I, 'sqRustDark', u - 0.2, y1 + 1.2, r.v0 + 6, u + 0.2, y1 + 1.6, r.v1 - 6, { name: 'beam' });
  }
  /* the boilers: two rows of five, long drums on the floor */
  if (r.boilers) {
    for (const v of [r.v0 + 9, r.v1 - 9]) {
      for (let k = 0; k < 5; k += 1) {
        const u = r.u0 + 10 + k * ((r.u1 - r.u0 - 20) / 4);
        I.cap('sqSoot', [X(u), y0 + 1.6, Z(v - 4)], [X(u), y0 + 1.6, Z(v + 4)], 1.4, { name: 'boiler' });
      }
    }
  }
}

/*
 * THE CHIMNEY: a round tapering brick stack, its top open and its bore
 * open all the way down, on a square brick plinth with the flue arch
 * through it north and south. The owner's "make these maps special" of
 * 2026-12-15: the dive Squadding Quads fly beside the stack can now be
 * flown down inside it, and out through the arch at its foot. What is
 * drawn is a lathe (outer wall, lip, bore) so the bore is seen as the hole
 * it is; what is solid is rings of capsules in the wall, overlapping, so
 * the bore and the arch are air and the brick is not.
 */
export const CHIMNEY = { u: 0, v: 0, h: 44, r0: 3.25, r1: 2.2, bore: 1.6, plinth: 4, base: 5.5, arch: 3.6 };
export function chimneyBore() {
  const { u, v, h, bore, base } = CHIMNEY;
  return { x: X(u), z: Z(v), top: G + h, foot: G + base, bore };
}
function chimney(I) {
  const { u, v, h, r0, r1, bore, plinth, base, arch } = CHIMNEY;
  const x = X(u);
  const z = Z(v);
  const yTop = G + h;
  const y0 = G + base;
  const rAt = (y) => r0 + (r1 - r0) * ((y - G) / h);
  /* the stack: drawn as one lathe, solid as rings of overlapping capsules */
  I.tubes = I.tubes || [];
  I.tubes.push({ m: 'sqBrickDark', inner: 'sqBrick', x, z, y0, y1: yTop, r0: rAt(y0), r1, bore, seg: 20 });
  const bands = 10;
  const ring = 24;
  for (let i = 0; i < bands; i += 1) {
    const ya = y0 + ((yTop - y0) * i) / bands;
    const yb = y0 + ((yTop - y0) * (i + 1)) / bands;
    const R = rAt(ya);
    const rc = (R + bore) / 2;
    const pr = (R - bore) / 2 + 0.04;
    for (let k = 0; k < ring; k += 1) {
      const t = (k / ring) * Math.PI * 2;
      I.cap('sqBrickDark', [x + Math.cos(t) * rc, ya + pr * 0.2, z + Math.sin(t) * rc], [x + Math.cos(t) * rc, yb - pr * 0.2, z + Math.sin(t) * rc], pr, { kind: 'wall', name: 'chimney', draw: false });
    }
  }
  /* the steel straps round it, every few metres */
  for (let y = y0 + 3; y < yTop - 2; y += 4.5) {
    const rr = rAt(y) + 0.06;
    I.cyl('sqSoot', [x, y, z], [x, y + 0.25, z], rr, 20, rr, true);
  }
  /* moss in patches on the lip, and a self sown sapling up there, as on
   * any old stack: low, dark, and off the bore */
  for (const [t, s] of [[0.3, 0.42], [1.1, 0.3], [2.4, 0.38], [3.3, 0.28], [4.6, 0.4], [5.5, 0.3]]) {
    const rr = (r1 + bore) / 2;
    I.ball('sqOakDark', x + Math.cos(t) * rr, yTop + 0.04, z + Math.sin(t) * rr, s, 0.45);
  }
  {
    const t = 2.4;
    const sx = x + Math.cos(t) * (r1 - 0.15);
    const sz = z + Math.sin(t) * (r1 - 0.15);
    I.cap('sqBark', [sx, yTop, sz], [sx + Math.cos(t) * 0.5, yTop + 1.4, sz + Math.sin(t) * 0.5], 0.05, { kind: 'pole', name: 'sapling' });
    const cx = sx + Math.cos(t) * 0.55;
    const cz = sz + Math.sin(t) * 0.55;
    for (const [dx, dy, dz, lr] of [[0, 1.6, 0, 0.55], [0.35, 1.35, 0.2, 0.4], [-0.25, 1.4, -0.3, 0.4]]) {
      I.ball('sqOak', cx + dx, yTop + dy, cz + dz, lr, 0.85);
      Object.assign(I.balls[I.balls.length - 1], { crown: [cx, yTop + 1.5, cz], crownSy: 0.85 });
    }
  }
  /* the plinth: four brick walls round the bore's square, the flue arch
   * through the north and south ones, a stone band at its top */
  const o = plinth;
  const n = bore + 0.1;
  const half = arch / 2 > n ? n : arch / 2;
  for (const sz of [-1, 1]) {
    I.wall('sqBrick', { axis: 'x', at: z + sz * (o + n) / 2, t: o - n, from: x - o, to: x + o, y0: G, y1: y0, holes: [{ from: x - half, to: x + half, y0: G, y1: G + arch }] }, { name: 'chimney plinth' });
  }
  for (const sx of [-1, 1]) {
    I.box('sqBrick', Math.min(x + sx * n, x + sx * o), G, z - n, Math.max(x + sx * n, x + sx * o), y0, z + n, { name: 'chimney plinth' });
  }
  for (const sz of [-1, 1]) {
    I.box('sqConcrete', x - o - 0.15, y0 - 0.5, Math.min(z + sz * n, z + sz * (o + 0.15)), x + o + 0.15, y0, Math.max(z + sz * n, z + sz * (o + 0.15)), { name: 'plinth band' });
  }
  for (const sx of [-1, 1]) {
    I.box('sqConcrete', Math.min(x + sx * n, x + sx * (o + 0.15)), y0 - 0.5, z - n, Math.max(x + sx * n, x + sx * (o + 0.15)), y0, z + n, { name: 'plinth band' });
  }
  /* the arch's soot, and the floor of the bore */
  I.paint('sqSoot', x - n, G, z - o, x + n, G + 0.03, z + o, true);
  /* the dive, for scripts/squad-check.js: down the bore's middle from over
   * the lip to the arch, clear for the craft in a tube of this radius */
  I.lines = I.lines || [];
  I.lines.push({ name: 'CHIMNEY DIVE', a: [x, yTop + 2, z], b: [x, G + 1.8, z], r: bore - 0.25 });
}

/*
 * A HEADFRAME: a steel lattice tower over the shaft, a deck on top, the
 * sheave wheel standing in an A frame over the deck under a crosshead, and
 * back legs raking down toward the headframe's winding house (`back`, a
 * world direction). Two lines through it, both named gaps:
 *
 *   the TOWER: the bottom bay of the tower is open front and back, under
 *   the first tie, the shaft's collar under it;
 *   the WHEEL: the wheel stands to one side of the A frame, and between its
 *   rim and the far leg is the gap Squadding Quads call the wheel of death.
 *
 * The legs, ties, braces and the wheel's rim are solid as capsules as
 * they are drawn; the spokes are drawn only, inside the rim.
 */
export const HEADFRAMES = [
  { name: 'PLATT', u: 76, v: -30, h: 17, w: 5.6, d: 4.6, wheel: 3.2, back: [1, 0], tie: 5.5 },
  { name: 'HESKETH', u: 140, v: -33, h: 22, w: 6.4, d: 5.2, wheel: 3.6, back: [0, -1], tie: 6 },
  { name: 'WINSTANLEY', u: -123, v: -28, h: 19, w: 6, d: 4.8, wheel: 3.4, back: [1, 0], tie: 5.5 },
];
export function wheelOf(f) {
  const hw = f.w / 2;
  const cx = X(f.u);
  const wx = cx - hw * 0.3;
  const deck = G + f.h;
  const wy = deck + 0.6 + f.wheel + 0.2;
  const head = wy + f.wheel + 0.9;
  return { cx, cz: Z(f.v), hw, hd: f.d / 2, wx, wy, deck, head, frameX: cx + hw * 0.85 };
}
/* The back legs' feet, so a winding house's wall does not open a door
 * onto one (hollow). Filled as the headframes are built, before the
 * buildings. */
const FEET = [];
function headframe(I, f) {
  const { cx, cz, hw, hd, wx, wy, deck, head, frameX } = wheelOf(f);
  const y0 = G;
  const legs = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  const taper = (y) => 1 - 0.16 * ((y - y0) / f.h);
  const at = (k, y) => [cx + legs[k][0] * taper(y), y, cz + legs[k][1] * taper(y)];
  for (let k = 0; k < 4; k += 1) {
    I.cap('sqRust', at(k, y0), at(k, deck), 0.3, { kind: 'pole', name: 'headframe leg' });
  }
  /* ties round the tower every `tie` metres, and braces in each bay: the
   * side faces all the way up, the front and back above the bottom bay */
  const levels = [];
  for (let y = y0 + f.tie; y < deck - 0.5; y += f.tie) {
    levels.push(y);
  }
  levels.push(deck);
  let prev = y0;
  levels.forEach((y, i) => {
    for (let k = 0; k < 4; k += 1) {
      I.cap('sqRust', at(k, y), at((k + 1) % 4, y), 0.16, { kind: 'pole', name: 'headframe tie' });
    }
    for (const [a, b] of [[1, 2], [3, 0], ...(i > 0 ? [[0, 1], [2, 3]] : [])]) {
      I.cap('sqRustDark', at(a, prev), at(b, y), 0.1, { kind: 'pole', name: 'brace' });
      I.cap('sqRustDark', at(b, prev), at(a, y), 0.1, { kind: 'pole', name: 'brace' });
    }
    prev = y;
  });
  /* the deck, with a handrail */
  const s = taper(deck);
  I.box('sqRustDark', cx - hw * s - 0.3, deck, cz - hd * s - 0.3, cx + hw * s + 0.3, deck + 0.4, cz + hd * s + 0.3, { name: 'deck' });
  I.dress(() => {
    for (const sz of [-1, 1]) {
      I.cyl('sqRust', [cx - hw * s - 0.3, deck + 1.1, cz + sz * (hd * s + 0.3)], [cx + hw * s + 0.3, deck + 1.1, cz + sz * (hd * s + 0.3)], 0.04, 4);
    }
  });
  /* the A frames either side of the wheel, along z, and the crosshead */
  for (const x of [cx - hw * 0.85, frameX]) {
    I.cap('sqRust', [x, deck + 0.4, cz - hd * s], [x, head, cz], 0.2, { kind: 'pole', name: 'a frame' });
    I.cap('sqRust', [x, deck + 0.4, cz + hd * s], [x, head, cz], 0.2, { kind: 'pole', name: 'a frame' });
  }
  I.cap('sqRust', [cx - hw * 0.85, head, cz], [frameX, head, cz], 0.24, { kind: 'pole', name: 'crosshead' });
  /* the wheel: a rim of capsules, a hub on its axle, spokes drawn */
  const wr = f.wheel;
  const seg = 18;
  for (let k = 0; k < seg; k += 1) {
    const a0 = (k / seg) * Math.PI * 2;
    const a1 = ((k + 1) / seg) * Math.PI * 2;
    I.cap('sqRust', [wx, wy + Math.sin(a0) * wr, cz + Math.cos(a0) * wr], [wx, wy + Math.sin(a1) * wr, cz + Math.cos(a1) * wr], 0.17, { kind: 'pole', name: 'sheave wheel' });
  }
  I.cap('sqSteel', [cx - hw * 0.85, wy, cz], [wx + 0.1, wy, cz], 0.22, { name: 'axle' });
  I.dress(() => {
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      I.cyl('sqRustDark', [wx, wy, cz], [wx, wy + Math.sin(a) * wr, cz + Math.cos(a) * wr], 0.06, 4);
    }
  });
  /* the back legs, from the deck down toward the winding house */
  const [bx, bz] = f.back;
  const run = f.h * 0.75;
  const side = [-bz, bx];
  const half = (bx !== 0 ? hd : hw) * s;
  const foot = (sd) => [cx + bx * (hw + run) + side[0] * sd * (half + 1.2), y0, cz + bz * (hd + run) + side[1] * sd * (half + 1.2)];
  const top = (sd) => [cx + bx * hw * s + side[0] * sd * half, deck, cz + bz * hd * s + side[1] * sd * half];
  for (const sd of [-1, 1]) {
    I.cap('sqRust', top(sd), foot(sd), 0.3, { kind: 'pole', name: 'back leg' });
    I.box('sqConcrete', foot(sd)[0] - 1, y0, foot(sd)[2] - 1, foot(sd)[0] + 1, y0 + 0.8, foot(sd)[2] + 1, { name: 'back leg foot' });
    FEET.push(foot(sd));
  }
  for (let t = 0.25; t < 0.9; t += 0.25) {
    const p = (sd) => [top(sd)[0] + (foot(sd)[0] - top(sd)[0]) * t, deck + (y0 - deck) * t, top(sd)[2] + (foot(sd)[2] - top(sd)[2]) * t];
    I.cap('sqRustDark', p(-1), p(1), 0.12, { kind: 'pole', name: 'back leg tie' });
  }
  /* the shaft's brick collar at its foot, front and back, under the gap */
  for (const sz of [-1, 1]) {
    I.box('sqBrickBlue', cx - hw - 0.6, y0, cz + sz * hd - 0.5, cx + hw + 0.6, y0 + 0.9, cz + sz * hd + 0.5, { name: 'collar' });
  }
}

/*
 * THE CUTTING, the old railway along the site's south side: a cinder bed,
 * the brick wall that holds the colliery up on its north side, the wooded
 * bank on its south. Its two ends close in trees and a bank.
 */
function cutting(I, r) {
  const { v0, v1, bank, u0, u1 } = CUT;
  /* the floor, cinder, drawn over the ground plane */
  I.poly('sqCinder', 'sqCinder', [[X(u0), Z(v1)], [X(u1), Z(v1)], [X(u1), Z(v0)], [X(u0), Z(v0)]], 0, 0.05);
  /* the rails: two lines, some of them lifted */
  I.dress(() => {
    for (const vv of [-48.2, -49.8]) {
      sbox(I, 'sqRustDark', u0 + 4, 0.05, vv - 0.05, u1 - 4, 0.18, vv + 0.05);
    }
  });
  /* the north wall: brick, buttressed */
  I.wall('sqBrick', { axis: 'x', at: Z(v1) - 0.4, t: 0.8, from: X(u0), to: X(u1), y0: 0, y1: G + 0.4, holes: [] }, { name: 'cutting wall' });
  for (let u = u0 + 6; u < u1; u += 12) {
    sbox(I, 'sqBrickDark', u - 0.6, 0, v1 - 1.4, u + 0.6, G, v1 - 0.8, { name: 'buttress' });
  }
  /* the south bank: a slope drawn as one prism, solid as steps */
  I.prism('sqGrassAutumn', 'x', [[Z(v0), 0], [Z(bank), G], [Z(bank), 0]], X(u0), X(u1));
  I.prism('sqGrassAutumn', 'x', [[Z(bank), 0], [Z(bank), G], [Z(v0), 0]], X(u0), X(u1));
  const steps = 6;
  for (let i = 0; i < steps; i += 1) {
    const va = v0 + (bank - v0) * (i / steps);
    const vb = v0 + (bank - v0) * ((i + 1) / steps);
    shidden(I, u0, 0, vb, u1, G * ((i + 1) / steps), va, 'bank');
  }
  /* the ends, closed */
  shidden(I, u0 - 30, 0, bank, u0, G, v1, 'cutting end');
  shidden(I, u1, 0, bank, u1 + 30, G, v1, 'cutting end');
  /* trees on the bank and in the bed's edge, gold in November */
  for (let u = u0 + 3; u < u1 - 3; u += 5.5) {
    const v = r.range(bank + 2, v0 - 1);
    const y = G * Math.min(1, Math.max(0, (v0 - v) / (v0 - bank)));
    if (r.chance(0.2)) continue;
    birch(I, X(u + r.range(-1.5, 1.5)), Z(v), y, r.range(8, 14), r, 3, true);
  }
  /* scrub along the foot of the wall: the trackbed is growing in */
  for (let u = u0 + 10; u < u1 - 6; u += r.range(14, 26)) {
    birch(I, X(u), Z(v1 - 2.5 - r.range(0, 1.5)), 0, r.range(5, 8), r, 3, true);
  }
}

/*
 * THE CONVEYOR GANTRY over the cutting by the Hesketh heapstead: a steel
 * truss on two brick piers, the mine car circuit's crossing. Flown under.
 */
export const GANTRY = { u: 128, w: 4, y0: 6.5, y1: 9.5 };
function gantry(I) {
  const { u, w, y0, y1 } = GANTRY;
  sbox(I, 'sqBrickDark', u - w / 2 - 1, 0, CUT.v0 - 1, u + w / 2 + 1, y0, CUT.v0 + 1.2, { name: 'gantry pier' });
  sbox(I, 'sqRust', u - w / 2, y0, CUT.bank, u + w / 2, y0 + 0.5, CUT.v1 + 4, { name: 'gantry deck' });
  sbox(I, 'sqRoofDark', u - w / 2, y1, CUT.bank, u + w / 2, y1 + 0.4, CUT.v1 + 4, { name: 'gantry roof' });
  for (let v = CUT.bank; v <= CUT.v1 + 4; v += 3) {
    for (const s of [-1, 1]) {
      I.post('sqRust', X(u + s * w / 2), Z(v), y0 + 0.5, y1, 0.08, { kind: 'pole', name: 'gantry truss' });
    }
  }
  I.dress(() => {
    for (const s of [-1, 1]) {
      spaint(I, 'sqRoof', u + s * w / 2 - 0.05, y0 + 0.5, CUT.bank, u + s * w / 2 + 0.05, y0 + 1.6, CUT.v1 + 4);
    }
  });
}

/* A birch or a sycamore: a pale or dark trunk and a crown of lumps. The
 * crown is solid as one capsule inside its first lump. `lumps` 1 is a far
 * tree's single blob, 2 and 3 the older two and three lump crowns; `full`
 * (the trees on the site, the owner's "they look trash" of 2026-12-15
 * 12:30Z about lollipop crowns) is a tapered trunk into a core lump with
 * five or six smaller lumps round it, overlapping into one scalloped mass. */
function birch(I, x, z, y, h, r, lumps = 3, full = false) {
  const pale = r.chance(0.55);
  const R = h * r.range(0.2, 0.26);
  const tones = ['sqOak', 'sqOakLight', 'sqOlive', 'sqOakDark'];
  const tone = tones[r.int(0, 3)];
  if (full) {
    const cy = y + h * 0.64;
    I.cyl(pale ? 'sqBirch' : 'sqBark', [x, y - 0.1, z], [x, cy, z], 0.24, 7, 0.11);
    I.cap(pale ? 'sqBirch' : 'sqBark', [x, y, z], [x, cy - R * 0.5, z], 0.11, { kind: 'tree', name: 'trunk', draw: false });
    I.cap('sqGold', [x, cy - R * 0.08, z], [x, cy + R * 0.08, z], R * 0.5, { kind: 'canopy', name: 'crown', draw: false });
    const crown = { crown: [x, cy + R * 0.2, z], crownSy: 1.15 };
    I.ball(tone, x, cy, z, R * 0.8, 0.9);
    Object.assign(I.balls[I.balls.length - 1], crown);
    const n = r.int(5, 6);
    const a0 = r.range(0, Math.PI * 2);
    for (let k = 0; k < n; k += 1) {
      const a = a0 + (k / n) * Math.PI * 2 + r.range(-0.25, 0.25);
      const el = k === n - 1 ? 1.2 : r.range(-0.25, 0.65);
      const lr = R * r.range(0.55, 0.68);
      const d = R * 1.05 - lr * 0.5;
      /* Low draws the core and one lump, as the older two lump crown */
      I.ball(tone, x + Math.cos(a) * Math.cos(el) * d, cy + Math.sin(el) * d * 1.2, z + Math.sin(a) * Math.cos(el) * d, lr, 0.88, k > 0);
      Object.assign(I.balls[I.balls.length - 1], crown);
    }
    return;
  }
  I.post(pale ? 'sqBirch' : 'sqBark', x, z, y, y + h * 0.55, 0.16, { kind: 'tree', name: 'trunk' });
  /* The solid is a short capsule in the first lump, which sits on the
   * trunk's axis, so it is inside what is drawn on every preset. */
  I.cap('sqGold', [x, y + h * 0.6 - R * 0.12, z], [x, y + h * 0.6 + R * 0.12, z], R * 0.6, { kind: 'canopy', name: 'crown', draw: false });
  /* one tone a tree, shaded as one mass (crownLump in draw.js) */
  for (let k = 0; k < lumps; k += 1) {
    const a = r.range(0, Math.PI * 2);
    const d = lumps === 1 || k === 0 ? 0 : R * 0.45;
    I.ball(tone, x + Math.cos(a) * d, y + h * (0.6 + 0.12 * k), z + Math.sin(a) * d, R * (lumps === 1 ? 1.15 : 1 - 0.15 * k), 0.85);
    Object.assign(I.balls[I.balls.length - 1], { crown: [x, y + h * 0.68, z], crownSy: 1, far: lumps === 1 });
  }
}

/* The woods: the strip south of the cutting is all trees, and the site's
 * edges are scrub between the buildings, as the footage shows. */
function woods(I, r, keepOut) {
  const belts = [
    { u0: -175, u1: 262, v0: -200, v1: -72, step: 7 },
    { u0: -175, u1: -140, v0: -40, v1: 200, step: 8 },
    { u0: 175, u1: 262, v0: -40, v1: 100, step: 8 },
    { u0: -130, u1: -60, v0: 10, v1: 60, step: 9 },
    { u0: 20, u1: 140, v0: -40, v1: 10, step: 10 },
  ];
  for (const b of belts) {
    for (let v = b.v0; v < b.v1; v += b.step) {
      for (let u = b.u0; u < b.u1; u += b.step) {
        const fu = u + r.range(0, b.step);
        const fv = v + r.range(0, b.step);
        if (keepOut(fu, fv) || r.chance(0.25)) continue;
        /* Cost: lumps are most of the map's triangles, so a tree a pilot
         * only sees from afar is one ball, a tree beside a line is two,
         * and only the cutting's edge keeps three. */
        const far = fv < -110 || fu < -150 || fu > 200 || fv > 120;
        const edge = fv > -84 && fv < -60;
        birch(I, X(fu), Z(fv), G, r.range(9, 16), r, far ? 1 : edge ? 3 : 2, !far && fv > -84 && fv < 70 && fu > -140 && fu < 175);
      }
    }
  }
}

/* The buildings, OSM's footprints in the site frame (see the header). */
const BLOCKS = [
  { name: 'Lamp House', u0: 34.6, u1: 50, v0: 46.4, v1: 78.1, h: 8, roof: 'gable', axis: 'v', floors: 2 },
  { name: 'Old Dust Sampling Laboratory', u0: 3.3, u1: 20.6, v0: 39.5, v1: 55.6, h: 5, floors: 1 },
  { name: 'Old Fan House', u0: 77.7, u1: 93.3, v0: -3.9, v1: 16.7, h: 9, roof: 'gable', axis: 'v', floors: 2, fall: [0.35, 0.7] },
  { name: 'Institute Winding House', u0: 15.1, u1: 24.6, v0: -36.4, v1: -23.2, h: 10, floors: 2 },
  { name: 'Platt Winding House', u0: 92.8, u1: 106.4, v0: -33.2, v1: -22.7, h: 9, roof: 'gable', axis: 'u', floors: 2, fall: [0.4, 0.75] },
  { name: 'Store', u0: -13.2, u1: -5, v0: -32.5, v1: -17, h: 5, roof: 'gable', axis: 'v', floors: 1 },
  { name: 'Electricians Workshop', u0: 151.4, u1: 162.6, v0: -26.1, v1: -18.4, h: 5, roof: 'gable', axis: 'u', floors: 1 },
  { name: 'Hesketh Winding House', u0: 140.9, u1: 168.5, v0: -5.7, v1: 40, h: 13, roof: 'gable', axis: 'v', floors: 2 },
  { name: 'Hesketh Power House', u0: 143, u1: 166, v0: 40, v1: 71, h: 10, roof: 'gable', axis: 'v', floors: 2, fall: [0.2, 0.55] },
  { name: 'Pump House', u0: -122.7, u1: -117, v0: -7.1, v1: 1.9, h: 5, floors: 1 },
  { name: 'Old Methane Store', u0: -82.5, u1: -58.3, v0: -0.7, v1: 5.3, h: 4 },
  { name: 'outbuildings', u0: -47.6, u1: -21, v0: -9.2, v1: 11.6, h: 6, roof: 'gable', axis: 'u', floors: 1 },
  { name: 'Weigh Bridge', u0: -51.1, u1: -44.5, v0: 71.4, v1: 85.6, h: 4 },
  { name: 'Main Office', u0: -12.2, u1: 10.1, v0: 109.2, v1: 142.9, h: 11, roof: 'gable', axis: 'v', floors: 3 },
  { name: 'Wage Office', u0: 10.5, u1: 18.7, v0: 108.2, v1: 133.9, h: 9, floors: 2 },
  { name: 'Laboratory', u0: 19.4, u1: 37.4, v0: 117.6, v1: 143.7, h: 9, roof: 'gable', axis: 'u', floors: 2 },
  { name: 'Pit Head Baths', u0: 38, u1: 122.8, v0: 104, v1: 149.8, h: 10, floors: 2, hole: [0.3, 0.5, 0.3, 0.65] },
  { name: 'Rescue Station', u0: 124, u1: 140.9, v0: 100, v1: 119.2, h: 8, roof: 'gable', axis: 'u', floors: 2 },
  { name: 'Geology Office', u0: 158, u1: 179.1, v0: 98.3, v1: 141, h: 8, roof: 'gable', axis: 'v', floors: 2, fall: [0.6, 0.85] },
  { name: 'workshop', u0: 50.1, u1: 60.9, v0: -8.8, v1: 31, h: 6, roof: 'gable', axis: 'v', floors: 1, fall: [0.55, 0.8] },
  { name: 'shed', u0: 146, u1: 162, v0: -40, v1: -28, h: 6, roof: 'gable', axis: 'u' },
];
/* Every building's footprint, so a wall knows when it backs onto another
 * (hollow, above): the blocks, the fitters shop and the three ruins. */
const FOOTPRINTS = [
  ...BLOCKS,
  { name: 'fitters shop', u0: 54.3, u1: 113.7, v0: 15.2, v1: 69.1 },
  { name: 'Main Boiler House', u0: -21.2, u1: 45, v0: 5, v1: 36 },
  { name: 'Hesketh Heapstead', u0: 128, u1: 152, v0: -41, v1: -15 },
  { name: 'Winstanley Heapstead', u0: -110, u1: -92, v0: -41, v1: -23.5 },
  { name: 'Main Tub Hall', u0: 36.7, u1: 107.9, v0: -95.2, v1: -79.2 },
];

/* The mechanical and electrical fitters' shop: three long gabled bays. */
function fittersShop(I) {
  const u0 = 54.3;
  const u1 = 113.7;
  const v0 = 15.2;
  const v1 = 69.1;
  const n = 3;
  const bay = (v1 - v0) / n;
  /* one hall under three gables, flown end to end */
  hollow(I, { name: 'fitters shop', u0, u1, v0, v1, h: 7, floors: 1, bay: 4 });
  for (let k = 0; k < n; k += 1) {
    const a = v0 + k * bay;
    gableRoof(I, k === 1 ? 'sqRoofMoss' : 'sqRoof', u0, a, u1, a + bay, G + 7, G + 11, 'u', 0.3);
  }
}

/* The tub hall, south of the cutting: a long ruined shed, roof half gone. */
function tubHall(I) {
  const u0 = 36.7;
  const u1 = 107.9;
  const v0 = -95.2;
  const v1 = -79.2;
  ruin(I, { name: 'Main Tub Hall', u0, u1, v0, v1, h: 6, doorsU2: [50, 72, 94], doorsV: [-87], doorsV2: [-87] });
  /* the half of its roof that is left, on the west end */
  gableRoof(I, 'sqRoofMoss', u0, v0, u0 + 30, v1, G + 6, G + 9.5, 'u', 0.3);
}

/* The yard: tarmac, its white line where Squadding Quads take off, the
 * red and white barrier at its mouth, the solar field and the battery
 * pods beside it (from the satellite picture; OSM has neither). */
export const YARD = { u0: -14, u1: 33, v0: 60, v1: 100 };
export const SOLAR = { u0: -50, u1: -16, v0: 96, v1: 132 };
export const PODS = { u0: -100, u1: -55, v0: 100, v1: 128 };
function yard(I) {
  const { u0, u1, v0, v1 } = YARD;
  /* The tarmac stands 4 cm proud of the grass, so it is solid at that
   * height too: the start pads are seated on it and a quad that lands on it
   * sits on what is drawn, not 4 cm into it (the owner, 2026-12-15: "the
   * quad starts half sunk into the ground"). */
  I.poly('sqTarmac', 'sqTarmac', [[X(u0), Z(v1)], [X(u1), Z(v1)], [X(u1), Z(v0)], [X(u0), Z(v0)]], G, G + 0.04);
  shidden(I, u0, G, v0, u1, G + 0.04, v1, 'tarmac');
  shidden(I, -90, G, 90, u0, G + 0.04, 100, 'tarmac');
  shidden(I, -20, G, 100, -12, G + 0.04, 160, 'tarmac');
  /* the access road in from the north west, and round the offices */
  I.poly('sqTarmac', 'sqTarmac', [[X(-90), Z(100)], [X(u0), Z(100)], [X(u0), Z(90)], [X(-90), Z(90)]], G, G + 0.04);
  I.poly('sqTarmac', 'sqTarmac', [[X(-20), Z(160)], [X(-12), Z(160)], [X(-12), Z(100)], [X(-20), Z(100)]], G, G + 0.04);
  /* the white line, diagonal across the yard, as at 06:18 in the footage */
  I.dress(() => {
    for (let k = 0; k < 24; k += 1) {
      const u = u0 + 8 + k * 1.1;
      const v = v0 + 6 + k * 0.7;
      spaint(I, 'sqLine', u, G + 0.04, v, u + 1.1, G + 0.06, v + 0.25);
    }
  });
  /* the barrier, red and white, on two posts */
  I.post('sqWhite', X(-28), Z(92), G, G + 1.1, 0.08, { kind: 'pole', name: 'barrier post' });
  I.post('sqWhite', X(-28), Z(98), G, G + 1.1, 0.08, { kind: 'pole', name: 'barrier post' });
  for (let k = 0; k < 6; k += 1) {
    sbox(I, k % 2 ? 'sqWhite' : 'sqBarrierRed', -28.1, G + 0.95, 92 + k, -27.9, G + 1.1, 93 + k, { kind: 'pole', name: 'barrier' });
  }
  /* the solar field: rows of tilted panels on legs, flyable between */
  const s = SOLAR;
  for (let v = s.v0 + 2; v < s.v1 - 2; v += 4.5) {
    I.prism('sqSolar', 'x', [[Z(v), G + 0.7], [Z(v + 2.2), G + 1.9], [Z(v + 2.2), G + 1.75], [Z(v), G + 0.55]], X(s.u0), X(s.u1));
    shidden(I, s.u0, G + 0.5, v, s.u1, G + 1.9, v + 2.2, 'solar panels');
  }
  /* a fence round it */
  I.dress(() => {
    for (const [a, b] of [[[s.u0 - 1, s.v0 - 1], [s.u1 + 1, s.v0 - 1]], [[s.u0 - 1, s.v1 + 1], [s.u1 + 1, s.v1 + 1]]]) {
      sbox(I, 'sqFence', a[0], G, a[1] - 0.03, b[0], G + 2, a[1] + 0.03, { solid: false });
    }
  });
  /* the battery pods: rows of teal boxes on a concrete pad */
  const p = PODS;
  I.poly('sqConcrete', 'sqConcrete', [[X(p.u0), Z(p.v1)], [X(p.u1), Z(p.v1)], [X(p.u1), Z(p.v0)], [X(p.u0), Z(p.v0)]], G, G + 0.15);
  for (let u = p.u0 + 2; u < p.u1 - 3; u += 4.2) {
    for (const v of [p.v0 + 3, p.v0 + 15]) {
      sbox(I, 'sqTeal', u, G + 0.15, v, u + 3, G + 2.8, v + 8, { name: 'battery pod' });
    }
  }
}

/* Far off: the Staffordshire fields and the town's roofs on the skyline,
 * drawn only, past the plot. */
function skyline(I, r) {
  /* rows of semis along the roads to the north west and the west, as the
   * footage's skyline: brick, dark roofs */
  for (let k = 0; k < 140; k += 1) {
    const a = r.range(Math.PI * 0.55, Math.PI * 1.45);
    const d = r.range(300, 420);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d - 60;
    const w = r.range(8, 11);
    I.box(r.chance(0.7) ? 'sqHouse' : 'sqHouseCream', x, G, z, x + w, G + 6, z + 7, { solid: false, fine: true });
    I.prism('sqHouseRoof', 'x', [[z - 0.3, G + 6], [z + 3.5, G + 8.4], [z + 7.3, G + 6]], x - 0.2, x + w + 0.2, true);
  }
  /* rough ground: darker scrub patches between the buildings */
  for (let k = 0; k < 40; k += 1) {
    const u = r.range(-170, 250);
    const v = r.range(-30, 190);
    const pts = [];
    const rad = r.range(6, 16);
    for (let j = 0; j < 8; j += 1) {
      const t = (j / 8) * Math.PI * 2;
      pts.push([X(u) + Math.cos(t) * rad * r.range(0.7, 1.2), Z(v) + Math.sin(t) * rad * r.range(0.7, 1.2)]);
    }
    I.poly('sqOlive', 'sqOlive', pts, G, G + 0.03);
  }
}

/* The named gaps, each { name, x, z, along, w, h0, h1, points }. */
export function bandoGaps() {
  const g = [];
  for (const f of HEADFRAMES) {
    const w = wheelOf(f);
    g.push({ name: `${f.name} TOWER`, x: w.cx, z: w.cz, along: 'z', w: f.w * 0.9 - 0.8, h0: G + 1, h1: G + f.tie - 0.3, points: 250 });
    const g0 = w.wx + 0.45;
    const g1 = w.frameX - 0.3;
    g.push({ name: `${f.name} WHEEL`, x: (g0 + g1) / 2, z: w.cz, along: 'z', w: g1 - g0, h0: w.deck + 0.7, h1: w.head - 0.4, points: 1000 });
  }
  g.push({ name: 'GANTRY', x: X(GANTRY.u), z: Z((CUT.v0 + CUT.v1) / 2), along: 'x', w: CUT.v1 - CUT.v0 - 3.2, h0: 0.5, h1: GANTRY.y0 - 0.2, points: 250 });
  g.push({ name: 'BOILER HOUSE', x: X(12), z: Z(36), along: 'z', w: 4.6, h0: G + 0.2, h1: G + 5.2, points: 250 });
  /* out of the chimney's foot through the flue arch (the dive's exit) */
  const c = chimneyBore();
  g.push({ name: 'THE FLUE', x: c.x, z: c.z, along: 'z', w: 2 * Math.min(CHIMNEY.arch / 2, c.bore + 0.1) - 0.1, h0: G + 0.1, h1: G + CHIMNEY.arch - 0.1, points: 1500 });
  return g;
}

export const SPAWN = { u: 8, v: 80, deg: -90 };
export function spawnAt() {
  return { x: X(SPAWN.u), z: Z(SPAWN.v), y: G + 0.05, deg: SPAWN.deg };
}

/* The title camera's tour: the yard, the chimney, along the cutting. */
export function tourPoints() {
  return [[X(8), G + 12, Z(80)], [X(-20), G + 50, Z(10)], [X(60), G + 30, Z(-30)], [X(150), G + 20, Z(-50)], [X(220), G + 40, Z(20)], [X(100), G + 45, Z(90)]];
}

/*
 * THE DETAIL PASS, the owner's of 2026-12-15 ("now we need to add details
 * that make it aaa quality map ... implement for both maps"), from the
 * footage: the scrub that has taken the site (bushes against every
 * building and inside the ruins, ivy up the corners), the heritage lamps
 * along the drive, the second, square chimney, the inclined conveyor from
 * the Platt headframe (a sloped lattice tube, a line to fly up), coal tubs
 * left on the cutting's rails, rubble in the ruins, puddles on the yard,
 * and past the woods the patchwork of fields and a line of pylons. Every
 * drawn thing a quad can reach is solid; flowers, ivy and puddles are
 * paint, a few centimetres proud.
 */
export const CONVEYOR = { u0: 32, u1: 70, v: -30, y0: G + 3, y1: G + 14, w: 2.8, h: 2.8 };
export const CHIMNEY2 = { u0: -33, u1: -29.5, v0: 17, v1: 20.5, h: 24 };
function details(I, r) {
  const ways = I.ways || [];
  const nearWay = (x, z, d) => ways.some((w) => Math.abs(w.x - x) < d + (w.along === 'z' ? w.w / 2 : 0) && Math.abs(w.z - z) < d + (w.along === 'x' ? w.w / 2 : 0));
  const inside = (u, v, pad = 0) => FOOTPRINTS.some((f) => u > f.u0 - pad && u < f.u1 + pad && v > f.v0 - pad && v < f.v1 + pad);
  const inYard = (u, v) => u > YARD.u0 - 3 && u < YARD.u1 + 3 && v > YARD.v0 - 3 && v < YARD.v1 + 3;
  const nearFrame = (u, v) => HEADFRAMES.some((f) => Math.hypot(u - f.u, v - f.v) < 16);
  const bush = (u, v, R, m) => {
    const x = X(u);
    const z = Z(v);
    I.ball(m, x, G + R * 0.5, z, R, 0.8);
    Object.assign(I.balls[I.balls.length - 1], { crown: [x, G + R * 0.4, z], crownSy: 0.8 });
    I.cap(m, [x, G + R * 0.45, z], [x, G + R * 0.55, z], R * 0.55, { kind: 'canopy', name: 'scrub', draw: false });
  };
  const greens = ['sqHedge', 'sqOakDark', 'sqOak', 'sqOakLight'];
  /* scrub hugging the buildings, off the doorways */
  for (const f of FOOTPRINTS) {
    const per = 2 * ((f.u1 - f.u0) + (f.v1 - f.v0));
    const n = Math.round(per / 7);
    for (let k = 0; k < n; k += 1) {
      const t = r.range(0, per);
      const R = r.range(1.0, 2.0);
      const off = R + 0.6;
      let u;
      let v;
      const a = f.u1 - f.u0;
      const b = f.v1 - f.v0;
      if (t < a) { u = f.u0 + t; v = f.v0 - off; } else if (t < a + b) { u = f.u1 + off; v = f.v0 + t - a; } else if (t < 2 * a + b) { u = f.u1 - (t - a - b); v = f.v1 + off; } else { u = f.u0 - off; v = f.v1 - (t - 2 * a - b); }
      if (inside(u, v, R) || inYard(u, v) || nearFrame(u, v) || nearWay(X(u), Z(v), R + 3) || Math.hypot(u - CHIMNEY.u, v - CHIMNEY.v) < 8
        || (v > CUT.bank - 2 && v < CUT.v1 + 2) || (u > CONVEYOR.u0 - 4 && u < CONVEYOR.u1 + 4 && Math.abs(v - CONVEYOR.v) < 5)) {
        continue;
      }
      bush(u, v, R, greens[r.int(0, 3)]);
    }
    /* ivy up two corners, on the brick either side of the corner, where
     * no opening is (they start 2.2 m in) */
    I.dress(() => {
      for (const [cu, cv, du, dv] of [[f.u0, f.v0, 1, 0], [f.u1, f.v1, -1, 0]]) {
        const top = G + r.range(2.5, 5.5);
        for (let y = G; y < top; y += 0.9) {
          const w = r.range(0.7, 1.5) * (1 - (y - G) / (top - G) * 0.5);
          spaint(I, 'sqOakDark', cu, y, cv - 0.06 * (cv === f.v0 ? 1 : -1), cu + du * w, Math.min(top, y + 0.95), cv - 0.02 * (cv === f.v0 ? 1 : -1));
        }
      }
    });
  }
  /* and scrub out in the open grass between the buildings, in little
   * thickets of two or three, as the site has gone back to scrub */
  for (let k = 0; k < 70; k += 1) {
    const u = r.range(-130, 200);
    const v = r.range(-35, 170);
    if (inside(u, v, 4) || inYard(u, v) || nearFrame(u, v) || Math.hypot(u - CHIMNEY.u, v - CHIMNEY.v) < 10 || nearWay(X(u), Z(v), 6)
      || (u > CONVEYOR.u0 - 4 && u < CONVEYOR.u1 + 4 && Math.abs(v - CONVEYOR.v) < 5)
      || (u > SOLAR.u0 - 3 && u < SOLAR.u1 + 3 && v > SOLAR.v0 - 3 && v < SOLAR.v1 + 3)
      || (u > PODS.u0 - 3 && u < PODS.u1 + 3 && v > PODS.v0 - 3 && v < PODS.v1 + 3)
      || (u > -95 && u < -8 && v > 84 && v < 104) || (u > -24 && u < -8 && v > 100 && v < 165)) {
      continue;
    }
    const n = r.int(1, 3);
    for (let j = 0; j < n; j += 1) {
      bush(u + r.range(-2.5, 2.5), v + r.range(-2.5, 2.5), r.range(1.2, 2.2), greens[r.int(0, 3)]);
    }
  }
  /* SELF SEEDED TREES, the footage's site: birch and sycamore have come up
   * all over the colliery since it closed, between the buildings, against
   * their walls and inside the roofless ones, so most lines on the site go
   * between trees (the owner's "make these maps special" of 2026-12-15).
   * Off the doors, the headframes, the stack and the drive, and off every
   * building by more than a crown. */
  const seeded = [];
  const clear = (u, v, R) => !(inside(u, v, R + 1.2) || inYard(u, v) || nearFrame(u, v) || Math.hypot(u - CHIMNEY.u, v - CHIMNEY.v) < 14 || nearWay(X(u), Z(v), R + 4)
      || (u > CONVEYOR.u0 - 6 && u < CONVEYOR.u1 + 6 && Math.abs(v - CONVEYOR.v) < 7)
      || (u > SOLAR.u0 - 4 && u < SOLAR.u1 + 4 && v > SOLAR.v0 - 4 && v < SOLAR.v1 + 4)
      || (u > PODS.u0 - 4 && u < PODS.u1 + 4 && v > PODS.v0 - 4 && v < PODS.v1 + 4)
      || (u > -95 && u < -6 && v > 82 && v < 106) || (u > -26 && u < -6 && v > 98 && v < 167)
      || (v > CUT.bank - 2 && v < CUT.v1 + 3));
  /* in groves, as they come up: a few trees close, crowns meeting, rough
   * grass under them, scrub at their edge */
  for (let k = 0; k < 200 && seeded.length < 110; k += 1) {
    const gu = r.range(-130, 195);
    const gv = r.range(-36, 165);
    if (!clear(gu, gv, 4)) continue;
    const n = r.int(3, 6);
    let grown = 0;
    for (let j = 0; j < n * 3 && grown < n; j += 1) {
      const u = gu + r.range(-7, 7);
      const v = gv + r.range(-7, 7);
      const h = r.range(7, 13);
      const R = h * 0.26;
      if (!clear(u, v, R) || seeded.some(([a, b]) => Math.hypot(a - u, b - v) < 3.8)) continue;
      seeded.push([u, v]);
      birch(I, X(u), Z(v), G, h, r, 2, true);
      grown += 1;
    }
    if (grown) {
      const pts = [];
      for (let q = 0; q < 8; q += 1) {
        const a = (q / 8) * Math.PI * 2;
        const d = r.range(6, 10);
        pts.push([X(gu + Math.cos(a) * d), Z(gv + Math.sin(a) * d)]);
      }
      I.poly('sqGrassAutumn', 'sqGrassAutumn', pts, G, G + 0.025, true);
    }
  }
  /* and up through the fallen roofs: a sycamore in the baths' hall and one
   * in the power house, their crowns out through the holes, a heap of the
   * roof under each */
  for (const [u, v, h] of [[76, 126, 18], [150, 57, 17]]) {
    birch(I, X(u), Z(v), G, h, r, 3, true);
    const R = 1.6;
    I.ball('sqRubble', X(u + 3), G, Z(v + 2), R, 0.45);
    I.cap('sqRubble', [X(u + 3) - R * 0.3, G, Z(v + 2)], [X(u + 3) + R * 0.3, G, Z(v + 2)], R * 0.38, { kind: 'rock', name: 'rubble' });
  }
  /* WHAT THE PIT LEFT IN THE GRASS, at flying height: cable drums, oil
   * drums, stacks of rail, a winding drum, mine tubs on a spur of track,
   * every one solid as drawn and something to weave round or flip over */
  const dumps = [];
  for (let k = 0; k < 400 && dumps.length < 16; k += 1) {
    const u = r.range(-120, 190);
    const v = r.range(-34, 160);
    if (!clear(u, v, 5) || seeded.some(([a, b]) => Math.hypot(a - u, b - v) < 6) || dumps.some(([a, b]) => Math.hypot(a - u, b - v) < 20)) continue;
    dumps.push([u, v]);
  }
  dumps.forEach(([u, v], i) => {
    const x = X(u);
    const z = Z(v);
    switch (i % 5) {
      case 0: {
        /* a cable drum on its edge, its cheeks rust, its barrel timber */
        const R = r.range(1.0, 1.4);
        for (const d of [-0.55, 0.45]) {
          I.cyl('sqRustDark', [x + d, G + R, z], [x + d + 0.1, G + R, z], R, 14);
        }
        I.cyl('sqBark', [x - 0.45, G + R, z], [x + 0.45, G + R, z], R * 0.55, 12);
        I.cap('sqRustDark', [x - 0.5, G + R, z], [x + 0.5, G + R, z], R * 0.92, { kind: 'rock', name: 'cable drum', draw: false });
        break;
      }
      case 1: {
        /* oil drums, a few stood and one on its side */
        for (let j = 0; j < 4; j += 1) {
          I.post(j % 2 ? 'sqRust' : 'sqRustDark', x + (j % 2) * 0.7, z + Math.floor(j / 2) * 0.7, G, G + 0.9, 0.3, { kind: 'pole', name: 'oil drum' });
        }
        I.cap('sqRust', [x + 1.6, G + 0.3, z], [x + 2.5, G + 0.3, z], 0.3, { kind: 'rock', name: 'oil drum' });
        break;
      }
      case 2: {
        /* rails in a stack, crossed with sleepers */
        for (let L = 0; L < 3; L += 1) {
          const y = G + L * 0.32;
          I.box('sqBark', x - 0.15, y, z - 1.3, x + 0.15, y + 0.15, z + 1.3, { name: 'sleeper' });
          I.box('sqBark', x + 5.85, y, z - 1.3, x + 6.15, y + 0.15, z + 1.3, { name: 'sleeper' });
          for (let q = 0; q < 4 - L; q += 1) {
            I.box('sqRustDark', x - 0.6, y + 0.15, z - 1 + q * 0.6, x + 6.6, y + 0.32, z - 0.9 + q * 0.6, { name: 'rail' });
          }
        }
        break;
      }
      case 3: {
        /* a winding drum off its engine, lying in the grass, spoked */
        I.cyl('sqSteel', [x, G + 2.1, z - 1.6], [x, G + 2.1, z + 1.6], 2.1, 18);
        I.cap('sqSteel', [x, G + 2.1, z - 1.5], [x, G + 2.1, z + 1.5], 2.05, { kind: 'rock', name: 'winding drum', draw: false });
        for (const sz of [-1, 1]) {
          I.cyl('sqRustDark', [x, G + 2.1, z + sz * 1.6], [x, G + 2.1, z + sz * 1.75], 2.4, 18);
        }
        break;
      }
      default: {
        /* mine tubs on a spur of track, one off the rails */
        for (const dz of [-0.6, 0.6]) {
          I.box('sqRustDark', x - 6, G, z + dz - 0.05, x + 6, G + 0.12, z + dz + 0.05, { name: 'rail' });
        }
        for (let j = 0; j < 3; j += 1) {
          const tx = x - 4 + j * 2.6;
          I.box(j === 1 ? 'sqRustDark' : 'sqRust', tx - 0.75, G + 0.3, z - 0.55, tx + 0.75, G + 1.3, z + 0.55, { name: 'mine tub' });
          for (const [wx, wz] of [[-0.5, -0.6], [0.5, -0.6], [-0.5, 0.6], [0.5, 0.6]]) {
            I.cyl('sqSoot', [tx + wx, G + 0.22, z + wz - 0.05], [tx + wx, G + 0.22, z + wz + 0.05], 0.22, 8, null, true);
          }
        }
        I.box('sqRust', x + 4.2, G, z + 1.6, x + 5.7, G + 1.0, z + 2.7, { name: 'mine tub' });
      }
    }
  });
  /* ivy up the headframes' legs and scrub round their feet, outside the
   * tower's bay so the TOWER line stays open */
  for (const f of HEADFRAMES) {
    const w = wheelOf(f);
    for (const [sx, sz] of [[-1, -1], [1, 1]]) {
      const lx = w.cx + sx * (w.hw + 0.35);
      const lz = w.cz + sz * (w.hd + 0.35);
      const top = r.range(2.2, 4.2);
      for (let y = G + 0.6; y < G + top; y += 0.75) {
        const R = Math.max(0.58, r.range(0.5, 0.75) * (1 - (y - G) / (top + 2)));
        I.ball('sqOakDark', lx + r.range(-0.06, 0.06), y, lz + r.range(-0.06, 0.06), R, r.range(0.85, 0.95));
        Object.assign(I.balls[I.balls.length - 1], { crown: [lx, G + top / 2, lz], crownSy: 2 });
      }
      I.cap('sqOakDark', [lx, G + 0.6, lz], [lx, G + Math.max(1.2, top - 1.8), lz], 0.2, { kind: 'canopy', name: 'ivy', draw: false });
      bush(u0of(lx) + sx * 1.6, v0of(lz) - sz * 1.6, r.range(1.0, 1.5), greens[r.int(0, 3)]);
    }
  }
  /* inside the ruins: scrub, rubble heaps, a fallen beam */
  for (const ru of FOOTPRINTS.filter((f) => /Boiler|Heapstead|Tub/.test(f.name))) {
    for (let k = 0; k < 5; k += 1) {
      const u = r.range(ru.u0 + 3, ru.u1 - 3);
      const v = r.range(ru.v0 + 2.5, ru.v1 - 2.5);
      if (nearWay(X(u), Z(v), 4) || HEADFRAMES.some((f) => Math.hypot(u - f.u, v - f.v) < 8)) continue;
      if (/Boiler/.test(ru.name) && (Math.abs(v - (ru.v0 + 9)) < 3.5 || Math.abs(v - (ru.v1 - 9)) < 3.5 || Math.abs(u - 12) < 5 || Math.abs(u + 8) < 5 || Math.abs(v - 20) < 4)) continue;
      if (k % 2) {
        bush(u, v, r.range(1.0, 1.6), greens[r.int(0, 3)]);
      } else {
        const R = r.range(1.0, 1.7);
        I.ball('sqRubble', X(u), G, Z(v), R, 0.45);
        I.cap('sqRubble', [X(u) - R * 0.3, G, Z(v)], [X(u) + R * 0.3, G, Z(v)], R * 0.38, { kind: 'rock', name: 'rubble' });
      }
    }
  }
  /* the heritage lamps along the drive, black posts, a lantern each */
  const lamp = (u, v) => {
    const x = X(u);
    const z = Z(v);
    I.post('sqSoot', x, z, G, G + 4.2, 0.09, { kind: 'pole', name: 'lamp post' });
    I.box('sqLamp', x - 0.2, G + 4.2, z - 0.2, x + 0.2, G + 4.75, z + 0.2, { name: 'lantern' });
    I.cone('sqSoot', x, G + 4.75, z, 0.34, 0.32, 4);
    I.box('sqSoot', x - 0.26, G + 4.12, z - 0.26, x + 0.26, G + 4.2, z + 0.26, { name: 'lantern' });
  };
  for (let u = -84; u < -22; u += 13) {
    lamp(u, 88.6);
  }
  for (let v = 106; v < 158; v += 13) {
    lamp(-10.6, v);
  }
  /* the second chimney, square, by the boiler house's west end */
  const c2 = CHIMNEY2;
  sbox(I, 'sqBrickDark', c2.u0 - 0.6, G, c2.v0 - 0.6, c2.u1 + 0.6, G + 2.2, c2.v1 + 0.6, { name: 'chimney plinth' });
  sbox(I, 'sqBrick', c2.u0, G + 2.2, c2.v0, c2.u1, G + c2.h, c2.v1, { name: 'square chimney' });
  sbox(I, 'sqSoot', c2.u0 - 0.25, G + c2.h - 1.2, c2.v0 - 0.25, c2.u1 + 0.25, G + c2.h, c2.v1 + 0.25, { name: 'chimney cap' });
  /* THE CONVEYOR: a sloped lattice tube from the Platt headframe down to a
   * trestle by the Institute winding house, open end to end, a line to
   * fly up or down its middle. Chords at the corners, a frame every 4 m,
   * braces on its sides, trestles under it. */
  const cv = CONVEYOR;
  const yAt = (u) => cv.y0 + (cv.y1 - cv.y0) * ((u - cv.u0) / (cv.u1 - cv.u0));
  const hw = cv.w / 2;
  const corner = (u, sv, top) => [X(u), yAt(u) + (top ? cv.h : 0), Z(cv.v + sv * hw)];
  for (const sv of [-1, 1]) {
    for (const top of [false, true]) {
      I.cap('sqRust', corner(cv.u0, sv, top), corner(cv.u1, sv, top), 0.12, { kind: 'pole', name: 'conveyor chord' });
    }
  }
  for (let u = cv.u0; u <= cv.u1 + 1e-9; u += 4) {
    I.cap('sqRust', corner(u, -1, false), corner(u, 1, false), 0.08, { kind: 'pole', name: 'conveyor frame' });
    I.cap('sqRust', corner(u, -1, true), corner(u, 1, true), 0.08, { kind: 'pole', name: 'conveyor frame' });
    for (const sv of [-1, 1]) {
      I.cap('sqRust', corner(u, sv, false), corner(u, sv, true), 0.08, { kind: 'pole', name: 'conveyor frame' });
      if (u + 4 <= cv.u1 + 1e-9) {
        I.cap('sqRustDark', corner(u, sv, false), corner(u + 4, sv, true), 0.06, { kind: 'pole', name: 'conveyor brace' });
      }
    }
    /* the walkway grating along its floor, drawn only, between the chords */
    if (u + 4 <= cv.u1 + 1e-9) {
      I.dress(() => {
        I.cyl('sqSteel', corner(u, -0.4, false), corner(u + 4, -0.4, false), 0.05, 4);
        I.cyl('sqSteel', corner(u, 0.4, false), corner(u + 4, 0.4, false), 0.05, 4);
      });
    }
  }
  for (let u = cv.u0 + 2; u < cv.u1 - 2; u += 9) {
    for (const sv of [-1, 1]) {
      const top = corner(u, sv, false);
      I.cap('sqRust', [top[0], G, top[2] + sv * 0.6], [top[0], top[1] - 0.05, top[2]], 0.14, { kind: 'pole', name: 'trestle leg' });
    }
    I.cap('sqRustDark', corner(u, -1, false).map((q, i) => (i === 1 ? G + 1.2 : q)), corner(u, 1, false).map((q, i) => (i === 1 ? G + 1.2 : q)), 0.07, { kind: 'pole', name: 'trestle tie' });
  }
  I.lines = I.lines || [];
  I.lines.push({ name: 'CONVEYOR', a: [X(cv.u0 + 0.5), cv.y0 + cv.h / 2, Z(cv.v)], b: [X(cv.u1 - 0.5), cv.y1 + cv.h / 2, Z(cv.v)], r: Math.min(hw, cv.h / 2) - 0.25 });
  /* coal tubs left on the cutting's rails */
  for (const u of [18, 21.2, 24.4, -42, -38.8, 200]) {
    sbox(I, 'sqRust', u, 0.3, -49.5, u + 2.6, 1.3, -48.5, { name: 'coal tub' });
    sbox(I, 'sqRustDark', u - 0.06, 1.2, -49.56, u + 2.66, 1.34, -48.44, { name: 'coal tub' });
    sbox(I, 'sqSoot', u + 0.3, 0.05, -49.4, u + 2.3, 0.3, -48.6, { name: 'coal tub' });
  }
  /* puddles on the yard, paint */
  I.dress(() => {
    for (let k = 0; k < 9; k += 1) {
      const u = r.range(YARD.u0 + 4, YARD.u1 - 4);
      const v = r.range(YARD.v0 + 4, YARD.v1 - 4);
      if (Math.hypot(u - SPAWN.u, v - SPAWN.v) < 6) continue;
      const pts = [];
      const rad = r.range(0.8, 2.2);
      for (let j = 0; j < 7; j += 1) {
        const t = (j / 7) * Math.PI * 2;
        pts.push([X(u) + Math.cos(t) * rad * r.range(0.6, 1.2), Z(v) + Math.sin(t) * rad * r.range(0.5, 1.0)]);
      }
      I.poly('sqSoot', 'sqSoot', pts, G + 0.04, G + 0.045, true);
    }
    /* wild flowers in the grass round the offices and the yard's edge */
    for (let k = 0; k < 260; k += 1) {
      const u = r.range(-110, 200);
      const v = r.range(-30, 170);
      if (inside(u, v, 1) || inYard(u, v)) continue;
      const m = r.chance(0.5) ? 'sqFlowerY' : 'sqFlowerW';
      spaint(I, m, u - 0.07, G + 0.16, v - 0.07, u + 0.07, G + 0.28, v + 0.07);
    }
  });
  /* past the woods: the patchwork of fields with their hedges, and a line
   * of pylons, as every wide shot of the footage has them */
  const fields = ['sqGrassGreen', 'sqStraw', 'sqGrassAutumn', 'sqGrassGreen'];
  for (const [x0, z0, x1, z1] of [[-520, -560, -260, -330], [-260, -560, -20, -380], [260, -540, 520, -300], [300, -300, 560, -60], [320, 120, 560, 380], [-560, 200, -300, 460], [-300, 300, -40, 520], [80, 320, 340, 560]]) {
    I.poly(fields[r.int(0, 3)], 'sqHedge', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], G, G + 0.02);
    I.box('sqHedge', x0, G, z0 - 1.2, x1, G + 2.4, z0, { name: 'field hedge' });
    I.box('sqHedge', x0 - 1.2, G, z0, x0, G + 2.4, z1, { name: 'field hedge' });
  }
  const pyl = [[-420, -300], [-300, -120], [-200, 60], [-120, 250], [-40, 440]];
  for (const [px, pz] of pyl) {
    for (const [dx, dz] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) {
      I.cap('sqPylon', [px + dx, G, pz + dz], [px + dx * 0.25, G + 36, pz + dz * 0.25], 0.2, { kind: 'pole', name: 'pylon' });
    }
    for (const y of [G + 24, G + 30]) {
      I.cap('sqPylon', [px - 7.5, y, pz], [px + 7.5, y, pz], 0.18, { kind: 'pole', name: 'pylon arm' });
    }
    I.dress(() => {
      for (let y = G + 6; y < G + 34; y += 6) {
        const k = 2.6 * (1 - 0.75 * (y - G) / 36);
        I.cyl('sqPylon', [px - k, y, pz - k], [px + k, y + 6, pz + k], 0.08, 4);
        I.cyl('sqPylon', [px + k, y, pz - k], [px - k, y + 6, pz + k], 0.08, 4);
      }
    });
  }
  for (let k = 0; k + 1 < pyl.length; k += 1) {
    for (const dx of [-7, 7]) {
      I.wire('sqSteel', [pyl[k][0] + dx, G + 23.5, pyl[k][1]], [pyl[k + 1][0] + dx, G + 23.5, pyl[k + 1][1]], 7, 0.05);
    }
  }
}

let LAYOUT = null;
export function bandoLayout() {
  if (LAYOUT) {
    return LAYOUT;
  }
  const I = new Pole();
  const r = rng(1891);
  /* the plateau, solid north and south of the cutting */
  I.hidden(-600, -1, -600, 600, G, Z(CUT.v1), 'wall', 'plateau');
  I.hidden(-600, -1, Z(CUT.bank), 600, G, 600, 'wall', 'plateau');
  I.hidden(-600, -1, Z(CUT.v1), X(CUT.u0 - 30), G, Z(CUT.bank), 'wall', 'plateau');
  I.hidden(X(CUT.u1 + 30), -1, Z(CUT.v1), 600, G, Z(CUT.bank), 'wall', 'plateau');
  /* and drawn: grass on top, the cutting's floor is the ground plane */
  const n = Z(CUT.v1);
  const s = Z(CUT.bank);
  I.poly('sqGrassAutumn', 'sqGrassAutumn', [[-600, -600], [600, -600], [600, n], [-600, n]], G - 0.3, G);
  I.poly('sqGrassAutumn', 'sqGrassAutumn', [[-600, s], [600, s], [600, 600], [-600, 600]], G - 0.3, G);
  I.poly('sqGrassAutumn', 'sqGrassAutumn', [[-600, n], [X(CUT.u0), n], [X(CUT.u0), s], [-600, s]], G - 0.3, G);
  I.poly('sqGrassAutumn', 'sqGrassAutumn', [[X(CUT.u1), n], [600, n], [600, s], [X(CUT.u1), s]], G - 0.3, G);
  FEET.length = 0;
  for (const f of HEADFRAMES) {
    headframe(I, f);
  }
  for (const b of BLOCKS) {
    block(I, b);
  }
  fittersShop(I);
  ruin(I, { name: 'Main Boiler House', u0: -21.2, u1: 45, v0: 5, v1: 36, h: 9, doorsU: [12], doorsU2: [12, -8], doorsV: [20], doorsV2: [20], boilers: true });
  ruin(I, { name: 'Hesketh Heapstead', u0: 128, u1: 152, v0: -41, v1: -15, h: 7, doorsU: [], doorsU2: [134], doorsV: [-28], doorsV2: [-28] });
  ruin(I, { name: 'Winstanley Heapstead', u0: -110, u1: -92, v0: -41, v1: -23.5, h: 6, doorsV: [-32], doorsU2: [-101] });
  tubHall(I);
  chimney(I);
  cutting(I, r);
  gantry(I);
  yard(I);
  const keepOut = (u, v) => {
    if (v > CUT.bank - 4 && v < CUT.v1 + 3) return true;
    if (u > -18 && u < 50 && v > -45 && v < 100) return true;
    for (const b of BLOCKS) {
      if (u > b.u0 - 4 && u < b.u1 + 4 && v > b.v0 - 4 && v < b.v1 + 4) return true;
    }
    for (const f of HEADFRAMES) {
      if (Math.hypot(u - f.u, v - f.v) < 22) return true;
    }
    if (Math.hypot(u, v) < 10) return true;
    if (u > 30 && u < 112 && v > -100 && v < -75) return true;
    return false;
  };
  woods(I, r, keepOut);
  skyline(I, r);
  details(I, r);
  LAYOUT = { parts: [...I.P.list], I };
  return LAYOUT;
}
