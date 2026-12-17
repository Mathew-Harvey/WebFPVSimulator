/*
 * trees.js: the trunks a lesson can be flown between, read from the map's
 * own solids, and whether a stretch of flight went between two of them.
 *
 * WHY THIS EXISTS. Tree Line (px-3) used to ask for two threads, the close
 * call src/game/closecall.js pays when both sides of the hull are within
 * CC_THREAD_NEAR, 1.25 m, of a solid at once: trunks no more than about
 * 2.85 m apart. That is the right price for a scored line, and the wrong
 * test for a lesson that says "fly between two trees". bug-3828b4de, a
 * pilot new to it: "I had to fly around forever trying to find out which
 * trees count", and the owner's answer on 2026-12-12, "Yes for more
 * leniency for the trees". About 67 pairs of trunks on Bardwell were close
 * enough, and nothing on screen said which.
 *
 * So the lesson asks what it says. A pass is the craft's path crossing the
 * line between two trunks that stand no more than `gap` metres apart, face
 * to face, between the trunks themselves and under their branches. At the
 * lesson's 8 m, 424 pairs on Bardwell count and 210 of its 224 trees are in
 * at least one: any two neighbours in the woods.
 *
 * WHAT A TRUNK IS. The map's colliders (src/game/collide.js Colliders) keep
 * every capsule with its kind, and a tree's trunk and its limbs are both of
 * kind 'tree' (src/props/street.js loblollyLayout). A trunk is the one that
 * stands: near vertical, and taller than it is wide by a long way. A limb
 * leans out, and a canopy is another kind. Taken from the solids rather
 * than from a map's plan, so a tree the plan placed and the map left out
 * (a drive, the house) is not offered, and any map with trees has them.
 *
 * PURE. No THREE, no DOM. World metres, Y up, the frame src/career/
 * geometry.js and the shell's colliders share.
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

/* The index of 'tree' in src/game/collide.js KINDS. Written here rather
 * than imported so this file stays free of the collision module; the
 * career test holds the two together. */
export const TREE_KIND = 2;

/* A trunk leans no more than this much sideways for its height, and is at
 * least this tall. A pine's limb leans out far more than a fifth. */
const TRUNK_LEAN = 0.2;
const TRUNK_MIN_H = 1.5;

/* Two trunk pieces this close together are one trunk. */
const SAME_TRUNK = 0.3;

/* The narrowest gap that is a pass and not a squeeze: a five inch's hull
 * across, with a little room. */
export const PAIR_MIN_GAP = 0.4;

/* How far into the crown the craft may be and still be between the
 * trunks, metres over the lower trunk's top. */
const CROWN_ALLOW = 1.0;

/*
 * The solids of a set of colliders as arrays, from whichever copy it
 * holds, or null.
 *
 * WHY TWO COPIES. Colliders.build() (src/game/collide.js) freezes the
 * construction arrays into typed ones (fax ... fr, fkind) and then sets
 * the construction arrays to null, all but kind, because they are the
 * larger copy. The shell builds its colliders before a flight, always
 * (src/maps/built/index.js, src/render/scene.js), so the shell's are the
 * frozen copy. This read only the construction arrays, and its guard
 * looked at kind, the one the build keeps, so on the shell's colliders it
 * found the first tree and threw reading bx: bug-07b9a572, Tree Line's
 * second objective on Bardwell, "Cannot read properties of null (reading
 * '1049')", and the screen froze. The career test had built its
 * colliders and never called build().
 */
function solidsOf(col) {
  if (!col) {
    return null;
  }
  const built = col.built === true;
  const s = built
    ? { kind: col.fkind, ax: col.fax, ay: col.fay, az: col.faz, bx: col.fbx, by: col.fby, bz: col.fbz, r: col.fr }
    : { kind: col.kind, ax: col.ax, ay: col.ay, az: col.az, bx: col.bx, by: col.by, bz: col.bz, r: col.r };
  for (const k in s) {
    if (!s[k] || typeof s[k].length !== 'number') {
      return null;
    }
  }
  s.n = built && Number.isInteger(col.count) ? col.count : s.kind.length;
  return s;
}

/*
 * The trunks of a map, from its colliders, built or not: [{ x, z, r, y0,
 * y1 }], world metres. Empty for no colliders or a map with no trees.
 */
export function trunksOf(col) {
  const out = [];
  const s = solidsOf(col);
  if (!s) {
    return out;
  }
  for (let i = 0; i < s.n; i += 1) {
    if (s.kind[i] !== TREE_KIND) {
      continue;
    }
    const dx = s.bx[i] - s.ax[i];
    const dy = s.by[i] - s.ay[i];
    const dz = s.bz[i] - s.az[i];
    const h = Math.abs(dy);
    if (h < TRUNK_MIN_H || Math.sqrt(dx * dx + dz * dz) > TRUNK_LEAN * h) {
      continue;
    }
    const x = (s.ax[i] + s.bx[i]) / 2;
    const z = (s.az[i] + s.bz[i]) / 2;
    const y0 = Math.min(s.ay[i], s.by[i]) - s.r[i];
    const y1 = Math.max(s.ay[i], s.by[i]);
    const same = out.find((t) => Math.abs(t.x - x) < SAME_TRUNK && Math.abs(t.z - z) < SAME_TRUNK);
    if (same) {
      same.y0 = Math.min(same.y0, y0);
      same.y1 = Math.max(same.y1, y1);
      same.r = Math.max(same.r, s.r[i]);
    } else {
      out.push({ x, z, r: s.r[i], y0, y1 });
    }
  }
  return out;
}

/* One pair, packed: ax, az, ar, bx, bz, br, the lowest the craft may be
 * (the higher of the two feet) and the highest (the lower of the two tops,
 * and CROWN_ALLOW into the crown). */
export const PAIR_STRIDE = 8;

/*
 * Every pair of trunks no more than `gap` metres apart face to face, and
 * at least PAIR_MIN_GAP, as a Float64Array of PAIR_STRIDE numbers each.
 * Once a lesson objective, not once a frame: a few hundred trees is a few
 * tens of thousands of distances.
 */
export function treePairs(trunks, gap) {
  const list = [];
  const n = trunks.length;
  for (let a = 0; a < n; a += 1) {
    const A = trunks[a];
    for (let b = a + 1; b < n; b += 1) {
      const B = trunks[b];
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const face = Math.sqrt(dx * dx + dz * dz) - A.r - B.r;
      if (face < PAIR_MIN_GAP || face > gap) {
        continue;
      }
      list.push(A.x, A.z, A.r, B.x, B.z, B.r, Math.max(A.y0, B.y0), Math.min(A.y1, B.y1) + CROWN_ALLOW);
    }
  }
  return Float64Array.from(list);
}

/*
 * Did the stretch of flight from `p` to `q` ({ x, y, z }, world) go between
 * two trunks of `pairs`? The plan view: the craft's path crosses the line
 * from one trunk's axis to the other's, between their bark rather than
 * through either, at a height between the two feet and the two tops.
 * Returns the pair's index, or -1.
 */
export function crossedPair(p, q, pairs) {
  const ux = q.x - p.x;
  const uz = q.z - p.z;
  if (ux === 0 && uz === 0) {
    return -1;
  }
  const minX = Math.min(p.x, q.x);
  const maxX = Math.max(p.x, q.x);
  const minZ = Math.min(p.z, q.z);
  const maxZ = Math.max(p.z, q.z);
  for (let i = 0; i + PAIR_STRIDE <= pairs.length; i += PAIR_STRIDE) {
    const ax = pairs[i];
    const az = pairs[i + 1];
    const bx = pairs[i + 3];
    const bz = pairs[i + 4];
    /* Neither trunk's line reaches the stretch's box: no crossing. */
    if ((ax < minX && bx < minX) || (ax > maxX && bx > maxX) || (az < minZ && bz < minZ) || (az > maxZ && bz > maxZ)) {
      continue;
    }
    const vx = bx - ax;
    const vz = bz - az;
    const den = ux * vz - uz * vx;
    if (den === 0) {
      continue;
    }
    const wx = ax - p.x;
    const wz = az - p.z;
    /* t along the flight, s along the trunk to trunk line. */
    const t = (wx * vz - wz * vx) / den;
    const s = (wx * uz - wz * ux) / den;
    if (t < 0 || t > 1) {
      continue;
    }
    const len = Math.sqrt(vx * vx + vz * vz);
    const along = s * len;
    if (along <= pairs[i + 2] || along >= len - pairs[i + 5]) {
      continue;
    }
    const y = p.y + (q.y - p.y) * t;
    if (y < pairs[i + 6] || y > pairs[i + 7]) {
      continue;
    }
    return i / PAIR_STRIDE;
  }
  return -1;
}
