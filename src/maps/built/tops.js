/*
 * tops.js: the box tops a craft can stand on, and the ground under it.
 * Out of ./place.js so a worker can index a square of the streamed world
 * (../earth/make.js) without loading the builder's catalogue.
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

/*
 * THE GROUND UNDER A POINT: the highest solid box top whose plan footprint
 * holds (x, z) and whose top is no more than PLATFORM_REACH over fromY, or
 * the paving at 0 when there is none. The built map's `height` is this, a
 * millimetre under a top (groundUnder, below), so it is on the physics
 * path: the shell asks it for the plane it hands the plant on every 1 ms
 * step, five more times every eight steps for the slope, and for the spawn
 * seat. Plain comparisons only.
 *
 * The reach is the town's, 0.55 m (heightAt in
 * src/maps/city/vendored/world/index.js, restated in
 * src/maps/city/cavity.js), restated here because importing either would
 * drag the town into the builder. It is what lets a craft fly UNDER a deck
 * and land ON it: the shell asks from 0.40 m under the CG (SURFACE_BIAS in
 * src/main.js), so a top is in reach up to 0.15 m OVER the CG. The town's
 * decks are thick, and their underside stops a craft long before that. A
 * built map's are not: a scaffold board is 5 cm, an open container's roof
 * 10 cm, and a craft climbing under one had its top handed to it as the
 * ground and was lifted up through it in one step, with no contact. So the
 * shell also passes the CG, cgY, and a box whose bottom is over the CG is
 * over the craft and is never its ground, however thin. Omit cgY and no
 * box is left out for that (the spawn seat, the obstacles, the intro
 * camera ask with a fromY that is not a craft's). Omit fromY as well and
 * every top counts, as in the town.
 *
 * The footprint test is strict, the way the plant's own support test is
 * (world_select_support in src/native/world.c): a point on a box's edge is
 * not over it. Only boxes: a capsule is a pole, a bar or a lattice member,
 * and nothing a craft stands on.
 */
export const PLATFORM_REACH = 0.55;

/*
 * Filed on a grid, because the shell calls the query thousands of times a
 * second and a map may hold twenty thousand solids. Each box is filed in
 * every TOP_CELL square its footprint reaches, not by its centre, so a
 * query reads the one cell its point is in and never a neighbour's. Each
 * cell's boxes are sorted highest top first, so the first one that holds
 * the point within reach, and is not over the CG, is the answer and the
 * walk stops there.
 */
const TOP_CELL = 4;

/*
 * Build the index once per placement. Returns an object topUnder reads.
 * A box whose plan edges are not finite is a layout bug, which
 * scripts/props-check.js fails, and it is not filed. A box whose top is at
 * or under the paving is filed: it is never topUnder's answer unless the
 * caller asks below the paving (`none`), and a basement's floor and
 * furniture are only ever under it.
 */
export function indexTops(solids) {
  const boxes = [];
  for (const s of solids) {
    const b = s.box;
    if (b && Number.isFinite(b[4]) && Number.isFinite(b[0]) && Number.isFinite(b[2])
      && Number.isFinite(b[3]) && Number.isFinite(b[5]) && b[0] < b[3] && b[2] < b[5]) {
      boxes.push(b);
    }
  }
  const n = boxes.length;
  const ix = {
    n, ox: 0, oz: 0, nx: 0, nz: 0,
    start: new Int32Array(1), items: new Int32Array(0),
    x0: new Float64Array(n), z0: new Float64Array(n),
    x1: new Float64Array(n), z1: new Float64Array(n),
    top: new Float64Array(n), bottom: new Float64Array(n),
  };
  if (!n) {
    return ix;
  }
  let ox = Infinity;
  let oz = Infinity;
  let ex = -Infinity;
  let ez = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const b = boxes[i];
    ix.x0[i] = b[0];
    ix.z0[i] = b[2];
    ix.x1[i] = b[3];
    ix.z1[i] = b[5];
    ix.top[i] = b[4];
    ix.bottom[i] = b[1];
    ox = b[0] < ox ? b[0] : ox;
    oz = b[2] < oz ? b[2] : oz;
    ex = b[3] > ex ? b[3] : ex;
    ez = b[5] > ez ? b[5] : ez;
  }
  ix.ox = ox;
  ix.oz = oz;
  ix.nx = Math.floor((ex - ox) / TOP_CELL) + 1;
  ix.nz = Math.floor((ez - oz) / TOP_CELL) + 1;
  const cells = [];
  for (let c = 0; c < ix.nx * ix.nz; c += 1) {
    cells.push([]);
  }
  for (let i = 0; i < n; i += 1) {
    const cx0 = Math.floor((ix.x0[i] - ox) / TOP_CELL);
    const cx1 = Math.floor((ix.x1[i] - ox) / TOP_CELL);
    const cz0 = Math.floor((ix.z0[i] - oz) / TOP_CELL);
    const cz1 = Math.floor((ix.z1[i] - oz) / TOP_CELL);
    for (let cx = cx0; cx <= cx1; cx += 1) {
      for (let cz = cz0; cz <= cz1; cz += 1) {
        cells[cx * ix.nz + cz].push(i);
      }
    }
  }
  let total = 0;
  for (const list of cells) {
    total += list.length;
  }
  ix.start = new Int32Array(cells.length + 1);
  ix.items = new Int32Array(total);
  let k = 0;
  for (let c = 0; c < cells.length; c += 1) {
    /* Highest first; equal tops in solid order, so the list is the same
     * on every engine whatever its sort does with ties. */
    const list = cells[c].sort((a, b) => ix.top[b] - ix.top[a] || a - b);
    ix.start[c] = k;
    for (const i of list) {
      ix.items[k] = i;
      k += 1;
    }
  }
  ix.start[cells.length] = k;
  return ix;
}

/*
 * The query. `src` is an index from indexTops, or a plain list of solids,
 * which is walked whole: the same answer, slowly, and the definition the
 * index is checked against. A box with its bottom over cgY is skipped and
 * the walk goes on to the next top down. `none` is the answer when no top
 * is found, and the list's walk takes no top at or under it: 0 by default,
 * the paving, so a top below the paving is no top; -Infinity from
 * groundUnder, which decides about those itself.
 */
export function topUnder(src, x, z, fromY, cgY, none = 0) {
  const reach = fromY === undefined ? Infinity : fromY + PLATFORM_REACH;
  const cg = cgY === undefined ? Infinity : cgY;
  if (Array.isArray(src)) {
    let best = none;
    for (const s of src) {
      const b = s.box;
      if (b && b[4] > best && b[4] <= reach && !(b[1] > cg)
        && x > b[0] && x < b[3] && z > b[2] && z < b[5]) {
        best = b[4];
      }
    }
    return best;
  }
  const ix = src;
  if (!ix || !ix.n) {
    return none;
  }
  const cx = Math.floor((x - ix.ox) / TOP_CELL);
  const cz = Math.floor((z - ix.oz) / TOP_CELL);
  if (!(cx >= 0 && cx < ix.nx && cz >= 0 && cz < ix.nz)) {
    return none;
  }
  const c = cx * ix.nz + cz;
  for (let k = ix.start[c]; k < ix.start[c + 1]; k += 1) {
    const i = ix.items[k];
    const top = ix.top[i];
    if (top <= reach && !(ix.bottom[i] > cg)
      && x > ix.x0[i] && x < ix.x1[i] && z > ix.z0[i] && z < ix.z1[i]) {
      /* Highest first, so every top after this one is lower still. */
      return top > none ? top : none;
    }
  }
  return none;
}

/*
 * THE BUILT MAP'S `height`: topUnder, a millimetre under any box top.
 *
 * The plant stands a craft on a box top itself when the top is strictly
 * above the plane the shell raised (world_select_support in
 * src/native/world.c), and the box it holds is the float32 of the top. A
 * plane AT the top ties with it, and the tie goes whichever way float32
 * rounded that top. Measured on the starter's stairs with the shell's own
 * ground handling: the treads at 0.51 and 1.02 m round down, so the plant
 * took the shell's limited plane there, a 26 degree slope across the
 * risers, and a craft set down on either slid 0.19 m and leaned on the next
 * riser (1512 steps of world contact in 2.5 s), where every tread that
 * rounds up held it flat. A millimetre under the top, the box always wins,
 * so a craft over a box stands on exactly the box it stood on while the
 * height was 0 everywhere, and what the shell learns (the spawn seat, the
 * altitude, the obstacles, the set down) is a roof and not the paving. A
 * millimetre is more than float32's rounding of any top under a kilometre
 * and less than anything a pilot or the plant can tell apart: a craft
 * seated a millimetre low settles to the same rest height, with no speed.
 */
export const SUPPORT_TIE = 0.001;

/*
 * `floor` is the ground where no top is found, the paving's 0 unless the
 * map digs below it. Nick Burns' house has a basement (extra.floor in
 * ./index.js): inside its foundation walls the ground a craft stands on is
 * the basement's floor, 7 m under the lawn, and every top down there is
 * under 0. A top at or under the floor is the floor, so with the paving's
 * 0 this answers exactly what it answered before there was a floor to ask
 * about: a top under the paving was never ground.
 */
export function groundUnder(src, x, z, fromY, cgY, floor = 0) {
  const top = topUnder(src, x, z, fromY, cgY, -Infinity);
  return top > floor ? top - SUPPORT_TIE : floor;
}
