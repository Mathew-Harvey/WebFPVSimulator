/*
 * pilotscorner.js: where the pilots' corner stands on a five inch track, in plan, and nothing else.
 *
 * The corner is the pop up shade, the timing table under it and the run of safety net in front of it that
 * src/render/scene.js `pilotsCorner` draws behind a full size track's start pads (the owner's pick of 2026-11-03).
 * That file draws it and makes it solid; this one decides where, because scene.js imports three.js and a check in
 * plain Node cannot load it, and a placement nothing can test is how this went wrong.
 *
 * WHAT WENT WRONG. The corner was put 5.5 m behind the pads, away from the first gate, on every track, without looking
 * at the track. A course whose lap closes along the line of its pads, which is a common shape (the 2022 AU Nationals
 * in tests/fixtures/course-reference.json, the Drone Nationals 2026 qualifier, the 2024 WA States), had the net and
 * the shade standing in the racing line between the last gate and the start and finish gate. On the board on
 * 2026-12-02 the line ran through what is solid of it on 17 of the 52 tracks with start pads, every one published
 * before the corner existed, and on 7 of those it overlapped a gate, a flag or a barrier as well. Reported by a
 * pilot as "Pits literally in the way of the start/finish gate" (bug-10188c67).
 *
 * THE RULE NOW. The corner keeps LINE_CLEAR from every point of the racing line and ELEMENT_CLEAR from the edge of
 * everything else the track builds. The owner's place is tried first and kept wherever it is clear, which it is on
 * most tracks. Where it is not, the whole corner, net, shade and table together and turned the same way, slides
 * along the start line, then steps further back, to the nearest place that is clear. Where nothing within reach is
 * clear the corner is left out, and the start is bare grass as it was before 2026-11-03: a track somebody can race
 * matters more than the furniture behind it.
 *
 * PLAN GEOMETRY AT SCENE BUILD, NOTHING PER FRAME, and a pure function of the course, so the same track puts the
 * corner in the same place in every browser and in Node.
 */

export const CORNER = {
  back: 5.5,      /* pads to the middle of the shade, metres */
  net: 2.4,       /* pads to the net */
  netH: 2.2,
  shade: 3,       /* the pop up's square side */
  legH: 2.3,
  peak: 0.55,
  tableW: 1.8,
  tableD: 0.7,
  tableH: 0.74,
};

/*
 * How far what is solid of the corner keeps from the racing line, in plan. Three metres: the line is the ideal one,
 * a pilot flies wide of it by a gate's width and more in a turn, and the net is a wall to 2.2 m, so anything nearer
 * is in the way of somebody. Measured on the board on 2026-12-02 at the owner's place: through it on 17 tracks, 2.2
 * and 2.6 m from it on two more (WCMRC Winter 2026 Round 3, and a remix of WCMRC Summer Round 1), which slide two
 * metres and one along the start line, and 3.4 m or more on the other 33, which keep it where it was.
 */
export const LINE_CLEAR = 3;
/* And from the edge of every gate, flag, cone, barrier and pole the track builds. */
export const ELEMENT_CLEAR = 1;
/* How far it may move from the owner's place: along the start line either way, and further back. */
export const SLIDE_MAX = 8;
export const DEEPER = [0, 2, 4];

/*
 * The places tried, nearest the owner's first. A whole metre at a time, so a track's corner does not creep by a
 * centimetre when a gate on the far side of the field is nudged. Ties go to the shallower place, then the pilots'
 * right, then their left, which is an order and not a preference.
 */
export const SLOTS = (() => {
  const out = [];
  for (const deeper of DEEPER) {
    for (let k = 0; k <= SLIDE_MAX; k += 1) {
      out.push({ deeper, across: k });
      if (k) {
        out.push({ deeper, across: -k });
      }
    }
  }
  return out.sort((p, q) => (p.deeper * p.deeper + p.across * p.across) - (q.deeper * q.deeper + q.across * q.across)
    || p.deeper - q.deeper || q.across - p.across);
})();

/* The net's run across: as wide as the pads and the shade. The pads' row is read off the start block's own spacing
 * and pad size, as the loop that places them does. */
export function netWidth(s) {
  const pads = Math.max(1, Math.round(s.dims.pads));
  const padRow = (pads - 1) * (s.dims.spacing || 0) + (s.dims.padSize || 0);
  return Math.max(CORNER.shade + 2, padRow + 2);
}

/*
 * The pads' own frame: f is away from the pads toward the first station the lap flies, which is where the pads
 * launch to, and a is across, to the pilots' right as they face the course.
 */
export function cornerFrame(course, s) {
  const first = (course.stations || [])[0];
  let fx = first ? first.x - s.x : Math.sin(s.yaw);
  let fz = first ? first.z - s.z : Math.cos(s.yaw);
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl;
  fz /= fl;
  return { fx, fz, ax: -fz, az: fx };
}

/* A scene point in the pads' frame: how far behind them and how far across. */
function local(frame, s, x, z) {
  const dx = x - s.x;
  const dz = z - s.z;
  return { back: -(dx * frame.fx + dz * frame.fz), across: dx * frame.ax + dz * frame.az };
}

/*
 * Plan distance from a point in the pads' frame to what is SOLID of the corner at one slot, which is what a quad
 * meets. The shade's square holds the canopy's runs and the table, and its four legs stand LEG_R proud of it. The
 * net is one capsule of half its height from post to post (scene.js, the fence's honest shape for a thin wall), so it
 * is solid NET_R either side of the fabric and past each post. Zero inside either.
 */
export const LEG_R = 0.06;
export const NET_R = CORNER.netH / 2;
export function cornerDistance(p, slot, width) {
  const half = CORNER.shade / 2;
  const cb = CORNER.back + slot.deeper;
  const db = Math.max(Math.abs(p.back - cb) - half, 0);
  const da = Math.max(Math.abs(p.across - slot.across) - half, 0);
  const shade = Math.max(Math.hypot(db, da) - LEG_R, 0);
  const nb = p.back - (CORNER.net + slot.deeper);
  const na = Math.max(Math.abs(p.across - slot.across) - width / 2, 0);
  const net = Math.max(Math.hypot(nb, na) - NET_R, 0);
  return Math.min(shade, net);
}

/*
 * How much room a built piece takes in plan, from its centre, in metres. A circle round it, which is generous on
 * the long axis of a barrier and is meant to be: this is a test for being in the way, not a collider.
 */
export function pieceRadius(piece) {
  const d = piece.dims || {};
  if (piece.kind === 'aperture' || piece.clearW != null) {
    return (piece.clearW ?? d.clearW ?? 1.75) / 2 + 0.45;
  }
  if (piece.kind === 'marker') {
    return Math.max(d.clearance || 0, d.baseRadius || 0, 0.8);
  }
  if (piece.kind === 'start') {
    const pads = Math.max(1, Math.round(d.pads || 1));
    return ((pads - 1) * (d.spacing || 0) + (d.padSize || 0)) / 2 + 0.5;
  }
  return Math.hypot(d.width || 1, d.depth || 1) / 2;
}

/* Everything on the track the corner must keep off, as centres and radii. A waypoint is a pin in the line and is
 * not built, so it is the line's to answer for. */
function piecesBesides(course, s) {
  const out = [];
  for (const piece of [...(course.structures || []), ...(course.loose || []), ...(course.companions || [])]) {
    if (piece === s || piece.type === 'waypoint') {
      continue;
    }
    out.push({ x: piece.x, z: piece.z, r: pieceRadius(piece), type: piece.type });
  }
  return out;
}

/*
 * What is nearest the corner at one slot: the racing line's nearest point and the nearest other piece, each as a
 * plan distance from the corner's edge (a piece's less its radius). The check reads this to say why a slot was
 * passed over; cornerPlace reads it to decide.
 */
export function slotClearance(course, s, slot, frame = cornerFrame(course, s)) {
  const width = netWidth(s);
  let line = Infinity;
  for (const p of course.line || []) {
    line = Math.min(line, cornerDistance(local(frame, s, p.x, p.z), slot, width));
  }
  let piece = Infinity;
  let pieceType = '';
  for (const o of piecesBesides(course, s)) {
    const d = cornerDistance(local(frame, s, o.x, o.z), slot, width) - o.r;
    if (d < piece) {
      piece = d;
      pieceType = o.type;
    }
  }
  return { line, piece, pieceType };
}

export function slotIsClear(c) {
  return c.line >= LINE_CLEAR && c.piece >= ELEMENT_CLEAR;
}

/*
 * Where the corner goes behind one row of start pads, or null for nowhere. The answer carries the pads' frame and
 * the slot, which is everything `pilotsCorner` needs to lay the parts out, and the net's width.
 */
export function cornerPlace(course, s) {
  const frame = cornerFrame(course, s);
  for (const slot of SLOTS) {
    if (slotIsClear(slotClearance(course, s, slot, frame))) {
      return { ...frame, ...slot, width: netWidth(s) };
    }
  }
  return null;
}
