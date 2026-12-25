/*
 * facade.js: the fronts of the town's houses, the things that make a box a
 * house somebody lives in: stone round the windows, shutters thrown open or
 * a cedar lattice, sills with flowers on them, balconies with a rail and the
 * washing, a door with a step and a lamp, a stone foot to the wall, pipes,
 * shops with a striped awning and crates of fruit, a hanging sign, pots at
 * the door, bougainvillea over a corner.
 *
 * TWO DISTANCES. A pane of glass is one quad and is drawn wherever the
 * house is (B.panes, ./nature.js drawPanes). Everything round it is set
 * dressing: near the camera only, and gone on Low. What stands out from a
 * wall by more than a hand, a balcony, an awning, a crate, a pot, is solid.
 *
 * It draws from a generator of its own, so what is on a wall never moves a
 * house.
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

import { rng } from '../northpole/frame.js';

const STOREY = 3.0;
let F = rng(2261);

/* Start the generator again, for each build, so a town is built the same
 * however many times a page builds it. */
export function freshFacades() {
  F = rng(2261);
}

/* A box on a face: u along the wall, d out of it, y up. */
function on(B, f, m, u0, y0, d0, u1, y1, d1, opts) {
  const a = f.at + f.sign * d0;
  const b = f.at + f.sign * d1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const p = f.n === 'x' ? B.box(m, lo, y0, u0, hi, y1, u1, opts) : B.box(m, u0, y0, lo, u1, y1, hi, opts);
  /* what lies flat on the wall has a face nobody sees (../../props/kit.js) */
  if (opts.flush && p) {
    p.hug = (f.n === 'x' ? 0 : 4) + (f.sign > 0 ? 1 : 0);
  }
}
const DECO = { solid: false };
const FLAT = { solid: false, cast: false };
/* the same, and flat on the wall or on what is */
const FLUSH = { ...FLAT, flush: true };

/* The point u along a face, d out of it. */
export function atFace(f, u, d) {
  const a = f.at + f.sign * d;
  return f.n === 'x' ? [a, u] : [u, a];
}

function cylOn(B, f, m, u0, y0, d0, u1, y1, d1, r, seg = 6) {
  const a = atFace(f, u0, d0);
  const b = atFace(f, u1, d1);
  B.cyl(m, [a[0], y0, a[1]], [b[0], y1, b[1]], r, seg);
}

function ballOn(B, f, m, u, y, d, r, sy = 1) {
  const p = atFace(f, u, d);
  B.ball(m, p[0], y, p[1], r, sy);
}

/*
 * A tram or a railway carriage standing along the town's `ax`: from lo to hi
 * on it, `c` across it, `half` wide each way, floor y0 to eave y1. One solid
 * box, as a wall is; what makes a carriage of it is drawn on: a skirt with
 * the wheels in it, cream over the colour with a line between, a row of
 * windows, doors, a face at each end with its lamps, and the roof's boxes.
 */
export function coach(B, ax, lo, hi, c, half, y0, y1, { colour, line, roof, name }) {
  const at = (u0, d0, u1, d1) => (ax === 'x' ? [u0, c + d0, u1, c + d1] : [c + d0, u0, c + d1, u1]);
  const box = (m, u0, ya, d0, u1, yb, d1, o) => {
    const q = at(u0, d0, u1, d1);
    B.box(m, q[0], ya, q[1], q[2], yb, q[3], o);
  };
  box(colour, lo, y0, -half, hi, y1, half, { name });
  /* the roof, drawn in from the eaves twice, so it is round enough */
  box(roof, lo + 0.1, y1, -half + 0.12, hi - 0.1, y1 + 0.16, half - 0.12, { name: `${name} roof` });
  box(roof, lo + 0.3, y1 + 0.16, -half + 0.42, hi - 0.3, y1 + 0.3, half - 0.42, { name: `${name} roof` });
  const mid = (lo + hi) / 2;
  box('dhMetal', mid - 2.6, y1 + 0.3, -0.55, mid - 0.9, y1 + 0.55, 0.55, DECO);
  box('dhMetal', mid + 1.4, y1 + 0.3, -0.55, mid + 3.1, y1 + 0.55, 0.55, DECO);
  const tall = y1 - y0;
  const belt = y0 + tall * 0.4;
  const across = ax === 'x' ? 'z' : 'x';
  for (const sd of [-1, 1]) {
    const f = { n: across, at: c + sd * half, sign: sd, a0: lo, a1: hi };
    on(B, f, 'dhWhite', lo, belt, 0, hi, y1 - 0.12, 0.02, FLUSH);
    on(B, f, line, lo, belt - 0.16, 0, hi, belt - 0.02, 0.03, FLUSH);
    on(B, f, 'dhIron', lo + 0.1, y0 - 0.3, -0.1, hi - 0.1, y0 + 0.06, 0.03, FLUSH);
    on(B, f, roof, lo, y1 - 0.12, 0, hi, y1, 0.07, FLUSH);
    /* three doors, and windows between them */
    const doors = [lo + 1.5, mid, hi - 1.5];
    for (const u of doors) {
      on(B, f, line, u - 0.62, y0 + 0.08, 0, u + 0.62, y1 - 0.2, 0.04, FLUSH);
      for (const s of [-1, 1]) {
        B.panes.push({
          m: 'dhWindow', f, u0: u + s * 0.3 - 0.21, y0: belt - 0.3, u1: u + s * 0.3 + 0.21, y1: y1 - 0.42, d: 0.06,
        });
      }
    }
    for (let k = 0; k + 1 < doors.length; k += 1) {
      const a = doors[k] + 0.85;
      const b = doors[k + 1] - 0.85;
      const n = Math.max(1, Math.floor((b - a) / 1.25));
      for (let i = 0; i < n; i += 1) {
        const u = a + ((i + 0.5) * (b - a)) / n;
        B.panes.push({
          m: (i + k) % 3 ? 'dhWindow' : 'dhWindowLit', f, u0: u - 0.45, y0: belt + 0.12, u1: u + 0.45, y1: y1 - 0.42, d: 0.03, bare: { trim: 'dhMetal', shutter: null },
        });
      }
    }
    for (const u of [lo + 2, lo + 3.4, hi - 3.4, hi - 2]) {
      cylOn(B, f, 'dhIron', u, y0 - 0.12, -0.32, u, y0 - 0.12, -0.02, 0.3, 10);
    }
  }
  for (const sd of [-1, 1]) {
    const f = { n: ax, at: sd < 0 ? lo : hi, sign: sd, a0: c - half, a1: c + half };
    on(B, f, 'dhWhite', c - half, belt, 0, c + half, y1 - 0.12, 0.03, FLUSH);
    on(B, f, line, c - half, belt - 0.16, 0, c + half, belt - 0.02, 0.04, FLUSH);
    on(B, f, 'dhIron', c - half * 0.86, y0 - 0.1, 0, c + half * 0.86, y0 + 0.18, 0.16, DECO);
    B.panes.push({
      m: 'dhWindow', f, u0: c - half * 0.74, y0: belt + 0.1, u1: c + half * 0.74, y1: y1 - 0.62, d: 0.05, bare: { trim: 'dhIron', shutter: null },
    });
    on(B, f, 'dhWindowLit', c - half * 0.5, y1 - 0.44, 0, c + half * 0.5, y1 - 0.2, 0.06, FLUSH);
    for (const s of [-1, 1]) {
      ballOn(B, f, 'dhWindowLit', c + s * half * 0.66, y0 + tall * 0.22, 0.03, 0.13, 1);
    }
  }
}

/* What one house is dressed as, picked once so its windows match. */
export function styleOf(alley) {
  const kind = F.pick(alley ? ['shutter', 'shutter', 'lattice', 'sash'] : ['shutter', 'shutter', 'shutter', 'lattice', 'sash']);
  return {
    kind,
    shutter: F.pick(['dhShutter', 'dhShutter', 'dhShutterBlue', 'dhCedar', 'dhTeal']),
    trim: F.pick(['dhFrame', 'dhFrame', 'dhConcrete', 'dhSignWhite']),
    w: kind === 'lattice' ? 1.5 : (kind === 'sash' ? 1.3 : 0.95),
    h: kind === 'lattice' ? 1.2 : (kind === 'sash' ? 1.25 : 1.55),
    flowers: F.range(0.08, 0.4),
  };
}

/* A window, its middle at u and its sill at y. */
function windowAt(B, f, u, y, st, o = {}) {
  const w = st.w / 2;
  const h = st.h;
  const lit = F.chance(0.14);
  B.panes.push({
    m: lit ? 'dhWindowLit' : 'dhWindow', f, u0: u - w, y0: y, u1: u + w, y1: y + h, d: 0.05,
    /* with no frame built, the pane draws its own (./windows.js), as it does
     * on Low, where none is built at all */
    bare: { trim: st.trim, shutter: st.kind === 'shutter' ? st.shutter : null, built: Boolean(o.near) },
  });
  if (!o.near) {
    return;
  }
  const shut = st.kind === 'shutter' && F.chance(0.12);
  B.dress(() => {
    const t = 0.11;
    /* the surround, four stones proud of the wall */
    on(B, f, st.trim, u - w - t, y + h, 0, u + w + t, y + h + t + 0.03, 0.09, DECO);
    on(B, f, st.trim, u - w - t, y, 0, u - w, y + h, 0.08, FLUSH);
    on(B, f, st.trim, u + w, y, 0, u + w + t, y + h, 0.08, FLUSH);
    on(B, f, st.trim, u - w - 0.2, y - 0.1, 0, u + w + 0.2, y, 0.2, DECO);
    if (st.kind === 'lattice') {
      const n = 7;
      for (let k = 1; k < n; k += 1) {
        const x = u - w + (2 * w * k) / n;
        on(B, f, 'dhCedarDark', x - 0.025, y, 0.05, x + 0.025, y + h, 0.12, FLUSH);
      }
      on(B, f, 'dhCedarDark', u - w, y + h * 0.5 - 0.03, 0.05, u + w, y + h * 0.5 + 0.03, 0.13, FLUSH);
      /* its own little roof */
      on(B, f, 'dhTileGrey', u - w - 0.25, y + h + 0.16, 0, u + w + 0.25, y + h + 0.25, 0.42, DECO);
      return;
    }
    on(B, f, st.trim, u - 0.03, y, 0.05, u + 0.03, y + h, 0.09, FLUSH);
    on(B, f, st.trim, u - w, y + h * 0.62, 0.05, u + w, y + h * 0.62 + 0.05, 0.09, FLUSH);
    if (st.kind === 'shutter') {
      const sw = w + 0.02;
      for (const s of [-1, 1]) {
        const a = shut ? (s < 0 ? u - w : u) : (s < 0 ? u - w - t - sw : u + w + t);
        on(B, f, st.shutter, a, y - 0.02, shut ? 0.09 : 0.02, a + (shut ? w : sw), y + h + 0.02, shut ? 0.14 : 0.08, DECO);
        /* (three boards, and it was four: what that saves is what the doors
         * and the stone feet of street() are paid with) */
        for (let k = 0; k < 3; k += 1) {
          const q = y + 0.14 + (k * (h - 0.2)) / 3;
          on(B, f, st.shutter, a + 0.07, q, 0.08, a + (shut ? w : sw) - 0.07, q + 0.1, shut ? 0.17 : 0.11, FLUSH);
        }
      }
    }
    if (o.flowers) {
      on(B, f, 'dhPot', u - w - 0.05, y - 0.02, 0.1, u + w + 0.05, y + 0.2, 0.34, DECO);
      const m = F.pick(['dhBougain', 'dhRed', 'dhYellow', 'dhBougain']);
      for (let k = 0; k < 4; k += 1) {
        const x = u - w + 0.1 + (k * (2 * w - 0.2)) / 3;
        ballOn(B, f, k % 2 ? 'dhPlant' : m, x, y + 0.27 + F.range(-0.02, 0.06), 0.24, F.range(0.13, 0.18), 0.85);
      }
    }
  });
}

/* A balcony at a window: a slab, a rail you hit, and what is out on it. */
function balcony(B, f, u, y, st) {
  const w = 1.35;
  const d = 0.85;
  on(B, f, 'dhConcrete', u - w, y - 0.16, 0, u + w, y, d, { name: 'balcony' });
  /* the rail is solid as a rail: a quad does not fit between its bars */
  on(B, f, 'dhIron', u - w, y + 0.88, d - 0.05, u + w, y + 0.94, d, { name: 'balcony rail' });
  for (const [u0, d0, u1, d1] of [[u - w, d - 0.04, u + w, d], [u - w, 0, u - w + 0.04, d], [u + w - 0.04, 0, u + w, d]]) {
    const a = atFace(f, u0, d0);
    const b = atFace(f, u1, d1);
    B.hidden(Math.min(a[0], b[0]), y, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y + 0.9, Math.max(a[1], b[1]), 'wall', 'balcony rail');
  }
  const cloth = F.chance(0.4);
  B.dress(() => {
    for (const s of [-1, 1]) {
      on(B, f, 'dhIron', u + s * w - (s > 0 ? 0.05 : 0), y + 0.88, 0, u + s * w + (s < 0 ? 0.05 : 0), y + 0.94, d, FLAT);
      on(B, f, 'dhConcreteDark', u + s * w * 0.7 - 0.09, y - 0.5, 0, u + s * w * 0.7 + 0.09, y - 0.16, 0.45, DECO);
    }
    for (let k = 0; k <= 12; k += 1) {
      const x = u - w + 0.03 + (k * (2 * w - 0.06)) / 12;
      on(B, f, 'dhIron', x - 0.013, y, d - 0.04, x + 0.013, y + 0.9, d - 0.014, FLAT);
    }
    if (cloth) {
      on(B, f, F.pick(['dhLaundryPink', 'dhLaundryBlue', 'dhLaundry']), u - 0.7, y + 0.3, d, u + F.range(0, 0.6), y + 0.97, d + 0.03, FLAT);
    } else {
      for (let k = 0; k < 3; k += 1) {
        const x = u - w + 0.3 + k * 0.42;
        ballOn(B, f, F.chance(0.5) ? 'dhBougain' : 'dhPlant', x, y + 0.42, d - 0.24, 0.2, 1);
        cylOn(B, f, 'dhPot', x, y, d - 0.24, x, y + 0.28, d - 0.24, 0.13, 8);
      }
    }
  });
  void st;
}

/* A pot by the wall with something growing in it: solid. */
function pot(B, x, z, y) {
  const r = F.range(0.17, 0.26);
  const h = F.range(0.3, 0.5);
  const tall = F.chance(0.4);
  B.post('dhPot', x, z, y - 0.1, y + h + (tall ? 0.7 : 0.25), r, { name: 'pot', draw: false });
  B.dress(() => {
    B.cyl('dhPot', [x, y - 0.05, z], [x, y + h, z], r * 0.8, 10, r);
    B.cyl('dhPot', [x, y + h - 0.05, z], [x, y + h + 0.02, z], r * 1.12, 10);
    if (tall) {
      B.cyl('dhBark', [x, y + h, z], [x, y + h + 0.45, z], 0.03, 5);
      B.ball('dhPlant', x, y + h + 0.68, z, r * 1.35, 1.05);
      B.ball(F.chance(0.5) ? 'dhBougain' : 'dhPlantDark', x + r * 0.5, y + h + 0.52, z - r * 0.4, r * 0.8, 1);
    } else {
      B.ball(F.pick(['dhPlant', 'dhPlantDark']), x, y + h + 0.1, z, r * 1.25, 0.9);
      B.ball(F.pick(['dhBougain', 'dhYellow', 'dhRed']), x + r * 0.45, y + h + 0.2, z + r * 0.35, r * 0.6, 0.9);
    }
  });
}

/* The door of a house with no shop: a step, a frame, a lamp. */
function door(B, f, u, y, st) {
  B.panes.push({
    m: 'dhWindow', f, u0: u - 0.36, y0: y + 2.12, u1: u + 0.36, y1: y + 2.42, d: 0.04,
  });
  const leaf = F.pick(['dhCedar', 'dhShutter', 'dhShutterBlue', 'dhRed', 'dhCedarDark']);
  /* the leaf and its frame are there on Low too: without them the light
   * over a door is a small blue window in the middle of a bare wall */
  on(B, f, leaf, u - 0.46, y, 0, u + 0.46, y + 2.08, 0.05, DECO);
  on(B, f, st.trim, u - 0.62, y, 0, u - 0.46, y + 2.5, 0.12, DECO);
  on(B, f, st.trim, u + 0.46, y, 0, u + 0.62, y + 2.5, 0.12, DECO);
  on(B, f, st.trim, u - 0.72, y + 2.5, 0, u + 0.72, y + 2.66, 0.18, DECO);
  B.dress(() => {
    for (const [a, b] of [[0.18, 0.92], [1.06, 1.9]]) {
      on(B, f, leaf, u - 0.34, y + a, 0.05, u - 0.04, y + b, 0.075, FLUSH);
      on(B, f, leaf, u + 0.04, y + a, 0.05, u + 0.34, y + b, 0.075, FLUSH);
    }
    ballOn(B, f, 'dhMetal', u + 0.38, y + 1.0, 0.09, 0.035);
    on(B, f, 'dhStone', u - 0.75, y - 0.4, 0, u + 0.75, y + 0.05, 0.45, DECO);
    cylOn(B, f, 'dhIron', u + 0.85, y + 2.2, 0, u + 0.85, y + 2.3, 0.22, 0.02, 5);
    ballOn(B, f, 'dhLantern', u + 0.85, y + 2.15, 0.22, 0.12, 1.2);
  });
}

/* Crates of fruit on trestles outside a shop. */
function crates(B, f, u, y, d) {
  const w = 0.62;
  on(B, f, 'dhTimber', u - w, y - 0.2, d, u + w, y + 0.62, d + 0.55, { name: 'crates' });
  B.dress(() => {
    on(B, f, 'dhTimberDark', u - w - 0.02, y + 0.62, d + 0.5, u + w + 0.02, y + 0.74, d + 0.57, DECO);
    on(B, f, 'dhTimberDark', u - 0.02, y + 0.62, d, u + 0.02, y + 0.72, d + 0.55, FLAT);
    const kinds = F.pick([['dhOrange', 'dhPlant'], ['dhRed', 'dhYellow'], ['dhLime', 'dhOrange']]);
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        ballOn(B, f, kinds[i < 3 ? 0 : 1], u - w + 0.12 + i * 0.2, y + 0.68 + 0.02 * (j % 2), d + 0.1 + j * 0.17, 0.095);
      }
    }
  });
}

/* A shop at the street: glass in cedar posts, a split curtain, a striped
 * awning you hit, a sign over it and one hung out from the wall. */
function shop(B, f, y, room) {
  const mid = (f.a0 + f.a1) / 2;
  const w = Math.min(1.9, (f.a1 - f.a0) / 2 - 0.5);
  B.panes.push({
    m: 'dhWindowLit', f, u0: mid - w, y0: y + 0.05, u1: mid + w, y1: y + 2.3, d: 0.04,
  });
  const cloth = F.pick(['dhNorenRed', 'dhNorenIndigo', 'dhNorenIndigo', 'dhAwning']);
  const board = F.pick(['dhCedarDark', 'dhNavy', 'dhRed', 'dhTeal']);
  B.dress(() => {
    for (let k = 0; k <= 4; k += 1) {
      const x = mid - w + (2 * w * k) / 4;
      on(B, f, 'dhCedarDark', x - 0.06, y - 0.3, 0, x + 0.06, y + 2.4, 0.12, DECO);
    }
    on(B, f, 'dhCedar', mid - w, y - 0.3, 0, mid + w, y + 0.45, 0.09, DECO);
    on(B, f, 'dhCedarDark', mid - w - 0.1, y + 2.3, 0, mid + w + 0.1, y + 2.45, 0.16, DECO);
    /* the curtain, four cloths with a gap between, the middle two over
     * the door */
    for (let k = 0; k < 4; k += 1) {
      const a = mid - w + 0.08 + (k * (2 * w - 0.1)) / 4;
      on(B, f, cloth, a, y + 1.55 + 0.05 * (k % 2), 0.14, a + (2 * w - 0.1) / 4 - 0.05, y + 2.3, 0.17, DECO);
    }
    on(B, f, board, mid - w, y + 2.95, 0, mid + w, y + 3.42, 0.1, DECO);
  });
  B.prints.push({
    f, print: F.pick(['fruit', 'fish', 'cup', 'flower', 'bread', 'bowl', 'book', 'bike']), u: mid, y: y + 3.185, w: 0.42, h: 0.42, d: 0.115,
  });
  if (!room) {
    return;
  }
  /* the awning: a wedge of stripes, solid */
  const out = 1.05;
  const n = Math.max(5, Math.round((2 * w + 0.5) / 0.38));
  const a0 = mid - w - 0.25;
  const step = (2 * w + 0.5) / n;
  const main = F.pick(['dhAwning', 'dhRed', 'dhNavy', 'dhOrange']);
  const q = (d) => f.at + f.sign * d;
  for (let k = 0; k < n; k += 1) {
    B.prism(k % 2 ? 'dhAwningStripe' : main, f.n === 'x' ? 'z' : 'x', [
      [q(0), y + 2.92], [q(out), y + 2.5], [q(out), y + 2.28], [q(out - 0.03), y + 2.28], [q(out - 0.03), y + 2.46], [q(0), y + 2.86],
    ], a0 + k * step, a0 + (k + 1) * step);
  }
  const p0 = atFace(f, a0, 0);
  const p1 = atFace(f, a0 + n * step, out);
  B.hidden(Math.min(p0[0], p1[0]), y + 2.4, Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), y + 2.75, Math.max(p0[1], p1[1]), 'wall', 'awning');
  if (F.chance(0.75)) {
    crates(B, f, mid + (F.chance(0.5) ? 1 : -1) * (w - 0.7), y, 0.2);
  }
  /* the hanging sign, square to the wall so it is read coming down the hill */
  const su = F.chance(0.5) ? mid - w - 0.45 : mid + w + 0.45;
  if (su > f.a0 + 0.1 && su < f.a1 - 0.1) {
    on(B, f, 'dhIron', su - 0.03, y + 4.32, 0, su + 0.03, y + 4.38, 0.95, { name: 'sign bracket' });
    on(B, f, 'dhSignWhite', su - 0.05, y + 3.5, 0.2, su + 0.05, y + 4.25, 0.92, { name: 'sign' });
    const print = F.pick(['fruit', 'fish', 'cup', 'flower', 'bread', 'bowl', 'book', 'bike']);
    for (const s of [-1, 1]) {
      const c = atFace(f, su, 0.56);
      B.prints.push({
        c, face: f.n === 'x' ? [0, s] : [s, 0], print, y: y + 3.875, w: 0.66, h: 0.68, d: 0.06,
      });
    }
  }
}

/* Bougainvillea over a top corner of a wall and down it. */
function climber(B, f, y1, st) {
  const s = F.chance(0.5) ? 1 : -1;
  const edge = s > 0 ? f.a1 : f.a0;
  const m = F.pick(['dhBougain', 'dhBougain', 'dhPlant', 'dhSakura']);
  B.dress(() => {
    for (let k = 0; k < 15; k += 1) {
      const t = k / 15;
      const spread = 1.7 * (1 - t) + 0.35;
      const u = edge - s * (0.25 + F.range(0, spread));
      const y = y1 - 0.2 - t * 3.4 - F.range(0, 0.3);
      ballOn(B, f, F.chance(0.62) ? m : 'dhPlantDark', u, y, 0.08, F.range(0.2, 0.4), 0.8);
    }
  });
  void st;
}

/*
 * THE SIDE OF A HOUSE THAT STANDS OPEN TO THE TRACK, down at the street. Its
 * windows begin a storey up, and under them was four metres of one colour that
 * met the paving in a line: a box. A stone foot, a band over the ground floor,
 * a door and a window each side of it. No die of F's is thrown for it, or
 * every house after it would be another.
 */
function street(B, f, first, st, at) {
  const span = f.a1 - f.a0;
  const lo = Math.min(at(f.a0, 0.3), at(f.a1, 0.3));
  const hi = Math.max(at(f.a0, 0.3), at(f.a1, 0.3));
  if (hi - lo > 2.2 || first < hi + 2.75) {
    return;
  }
  const odd = Math.abs(Math.floor(f.at * 7.3 + f.a0 * 3.1)) % 3;
  const u = f.a0 + span * [0.3, 0.5, 0.7][odd];
  const y = at(u, 0.25);
  /* Four boxes and two triangles a window, and nothing on Low. `fine` and not
   * B.dress: dressing is filed by the near cell it stands in, and a door on a
   * street behind made those cells twenty metres wider, so they came into view
   * sooner with all they hold (25,000 triangles a frame for 730 boxes). Filed
   * with the house's own walls they are drawn when the house is. */
  const only = { ...FLUSH, fine: true };
  on(B, f, 'dhWallStone', f.a0, lo - 0.3, 0, f.a1, hi + 0.5, 0.05, only);
  on(B, f, st.trim, f.a0, first - 0.32, 0, f.a1, first - 0.18, 0.05, only);
  on(B, f, st.trim, u - 0.64, y, 0, u + 0.64, y + 2.24, 0.07, only);
  on(B, f, ['dhCedar', 'dhShutter', 'dhShutterBlue'][odd], u - 0.5, y, 0, u + 0.5, y + 2.1, 0.09, only);
  for (let c = f.a0 + 1.15; c < f.a1 - 0.9; c += 2.4) {
    if (Math.abs(c - u) > 1.35) {
      B.panes.push({
        m: 'dhWindow', f, u0: c - 0.5, y0: hi + 1.2, u1: c + 0.5, y1: hi + 2.4, d: 0.05, dress: true, bare: { trim: st.trim, shutter: null, built: false },
      });
    }
  }
}

/*
 * Of all the sides that were put down for one (`B.sides`), the ones somebody
 * on the track sees: ahead of them, within some twenty five metres, turned to them
 * and with no house (`B.homes`) between. That is one in three. The rest look
 * into the next house's wall, and every one of them was a triangle more in
 * every frame.
 */
export function streets(B, course) {
  const P = course.points;
  const cuts = (h, x0, z0, x1, z1) => {
    let a = 0;
    let b = 1;
    for (const [p, d, lo, hi] of [[x0, x1 - x0, h[0], h[2]], [z0, z1 - z0, h[1], h[3]]]) {
      if (Math.abs(d) < 1e-9) {
        if (p < lo || p > hi) {
          return false;
        }
        continue;
      }
      const t0 = (lo - p) / d;
      const t1 = (hi - p) / d;
      a = Math.max(a, Math.min(t0, t1));
      b = Math.min(b, Math.max(t0, t1));
    }
    return a < b;
  };
  let n = 0;
  for (const { f, first, st, at } of B.sides) {
    const [x, z] = atFace(f, (f.a0 + f.a1) / 2, 0.3);
    const [nx, nz] = f.n === 'x' ? [f.sign, 0] : [0, f.sign];
    const near = B.homes.filter((h) => x > h[0] - 34 && x < h[2] + 34 && z > h[1] - 34 && z < h[3] + 34);
    let seen = false;
    for (let k = 0; k < P.length && !seen; k += 2) {
      const dx = P[k].x - x;
      const dz = P[k].z - z;
      const d2 = dx * dx + dz * dz;
      const out = dx * nx + dz * nz;
      const on1 = P[Math.min(P.length - 1, k + 2)];
      if (d2 < 26 * 26 && out > 0 && out * out > 0.09 * d2 && dx * (on1.x - P[k].x) + dz * (on1.z - P[k].z) < 0) {
        seen = !near.some((h) => cuts(h, x, z, P[k].x, P[k].z));
      }
    }
    if (seen) {
      street(B, f, first, st, at);
      n += 1;
    }
  }
  return n;
}

/*
 * DRESS A FACE. `f` the face, `y0` the street under its middle, `y1` the
 * eave. `o`: { near: it stands by the line and gets the lot, front: it is
 * the face to the line, shop, room: how far to the course's edge, seen: a side
 * that is not `near` and stands open to it }.
 */
export function dressFace(B, ground, f, y0, y1, st, o) {
  const span = f.a1 - f.a0;
  if (span < 1.8) {
    return;
  }
  const every = st.kind === 'shutter' ? 2.5 : 2.3;
  const cols = Math.max(1, Math.floor((span - 0.9) / every));
  const pad = (span - (cols - 1) * every) / 2;
  const first = y0 + (o.front && o.shop ? 4.7 : 3.35);
  let row = 0;
  for (let y = first; y + st.h + 0.35 < y1; y += STOREY) {
    const bal = o.near && o.front && o.room > 1.9 && row > 0 - (o.shop ? 0 : 1) && cols > 1 && F.chance(0.6) ? F.int(0, cols - 1) : -1;
    for (let k = 0; k < cols; k += 1) {
      const u = f.a0 + pad + k * every;
      if (bal === k && u - 1.4 > f.a0 && u + 1.4 < f.a1) {
        balcony(B, f, u, y - 0.35, st);
        windowAt(B, f, u, y - 0.3, { ...st, kind: 'sash', h: st.h + 0.35 }, { near: true });
      } else {
        windowAt(B, f, u, y, st, { near: o.near, flowers: F.chance(st.flowers) });
      }
    }
    row += 1;
  }
  const at = (u, d) => {
    const p = atFace(f, u, d);
    return ground.floor(p[0], p[1]);
  };
  if (!o.near) {
    if (o.seen && span > 4) {
      B.sides.push({ f, first, st, at });
    }
    return;
  }
  const lo = Math.min(at(f.a0, 0.3), at(f.a1, 0.3));
  const hi = Math.max(at(f.a0, 0.3), at(f.a1, 0.3));
  B.dress(() => {
    /* the wall's stone foot, a band at each floor, a pipe down a corner */
    on(B, f, 'dhWallStone', f.a0, lo - 0.6, 0, f.a1, Math.min(hi + 0.45, y0 + 0.95), 0.05, FLUSH);
    for (let y = first - 0.55; y + 1 < y1; y += STOREY * 2) {
      on(B, f, st.trim, f.a0, y, 0, f.a1, y + 0.14, 0.05, FLUSH);
    }
    const pu = f.a0 + 0.18;
    cylOn(B, f, 'dhMetal', pu, y1 - 0.2, 0.09, pu, at(pu, 0.2), 0.09, 0.05, 7);
    for (let y = y1 - 1.4; y > lo + 1; y -= 2.6) {
      on(B, f, 'dhMetal', pu - 0.08, y, 0, pu + 0.08, y + 0.06, 0.15, FLUSH);
    }
  });
  if (F.chance(0.22) && y1 - y0 > 6) {
    climber(B, f, y1, st);
  }
  /* an air conditioner on its bracket, up out of the way */
  if (span > 5 && F.chance(0.4)) {
    const u = f.a1 - 0.75;
    const y = first + 1.95;
    if (y + 0.7 < y1) {
      on(B, f, 'dhWhite', u - 0.42, y, 0.06, u + 0.42, y + 0.6, 0.4, { name: 'air conditioner' });
      B.dress(() => {
        cylOn(B, f, 'dhIron', u - 0.1, y + 0.3, 0.38, u - 0.1, y + 0.3, 0.415, 0.23, 12);
        cylOn(B, f, 'dhMetal', u - 0.1, y + 0.3, 0.4, u - 0.1, y + 0.3, 0.425, 0.08, 8);
      });
    }
  }
  if (!o.front) {
    return;
  }
  if (o.shop) {
    shop(B, f, y0, o.room > 1.5);
  } else {
    const u = f.a0 + span * F.pick([0.28, 0.5, 0.7]);
    if (u - 0.8 > f.a0 && u + 1 < f.a1) {
      door(B, f, u, at(u, 0.25), st);
    }
    for (const c of [f.a0 + 1.1, f.a1 - 1.1]) {
      if (Math.abs(c - u) > 1.6) {
        windowAt(B, f, c, at(c, 0.25) + 1.15, { ...st, h: Math.min(st.h, 1.25), w: Math.min(st.w, 1.1), kind: st.kind === 'shutter' ? 'sash' : st.kind }, { near: true });
      }
    }
  }
  if (o.room > 1.2) {
    for (const u of [f.a0 + 0.45, f.a1 - 0.5, f.a0 + 0.95]) {
      if (F.chance(0.5)) {
        const p = atFace(f, u, 0.32);
        pot(B, p[0], p[1], at(u, 0.32));
      }
    }
  }
}
