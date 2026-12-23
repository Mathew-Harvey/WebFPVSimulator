/*
 * THE DRIVER'S VIEW, AS A RACING SIM LETS YOU SET IT: how high the eye is,
 * how near the wheel, how wide it sees, how much the head is let to move, and
 * what is drawn in front of it: the wheel and the hands, the dash and the
 * pillars. One store for both car games (GT and drift), because a person's
 * body and their screen are the same in either, so what was set up in one is
 * set up in the other.
 *
 * The offsets are in the car's own frame, metres, added to where the car's
 * seat puts the eye (x forward, y up). They are read once per frame and cost
 * nothing else: no geometry is made or drawn that was not before, and a part
 * that is hidden is a draw call fewer.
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

export const SEAT_KEY = 'webfpv.car.seat.v1';

/* What each can be set to, and in what steps. Heights stay inside the
 * headliner and the seat, distances inside the cabin. */
export const LIMITS = {
  fov: [20, 90],
  height: [-0.1, 0.1],
  near: [-0.16, 0.2],
  tilt: [-8, 8],
  head: [0, 1],
};
const STEP = {
  fov: 1, height: 0.01, near: 0.01, tilt: 1, head: 0.05,
};

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const num = (v, k, or) => (Number.isFinite(v) ? clamp(v, LIMITS[k][0], LIMITS[k][1]) : or);
const round = (v, step) => Math.round(v / step) * step;

const DEFAULTS = {
  /* degrees from the top of the picture to the bottom; 0 is the game's own,
   * which opens out with speed */
  fov: 0,
  /* metres up, metres towards the wheel */
  height: 0,
  near: 0,
  /* degrees the eye is tipped, up positive */
  tilt: 0,
  /* how much the head moves on its neck: 0 is a screen on a desk */
  head: 1,
  /* the wheel and the hands, the dash and the pillars: on the screen or not */
  wheel: true,
  dash: true,
};

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SEAT_KEY) || 'null');
    return v && typeof v === 'object' ? v : {};
  } catch (e) {
    return {};
  }
};

const clean = (p) => ({
  fov: p.fov === 0 ? 0 : num(p.fov, 'fov', DEFAULTS.fov),
  height: num(p.height, 'height', 0),
  near: num(p.near, 'near', 0),
  tilt: num(p.tilt, 'tilt', 0),
  head: num(p.head, 'head', 1),
  wheel: p.wheel !== false,
  dash: p.dash !== false,
});

let now = null;

/* What is set, read the first time it is asked and kept after. */
export function seatView() {
  if (!now) {
    now = clean(read());
  }
  return now;
}

/* Changed, kept, and the new value given back. */
export function setSeat(patch) {
  const next = clean({ ...seatView(), ...patch });
  Object.assign(seatView(), next);
  try {
    localStorage.setItem(SEAT_KEY, JSON.stringify(now));
  } catch (e) {
    /* private, or full: it lasts the session */
  }
  return now;
}

/* Back to how a car's own seat has it. */
export function resetSeat() {
  return setSeat({ ...DEFAULTS });
}

/* Where the eye is, in the car's frame: the seat's own place and what the
 * person has moved it by. `out` and `base` are anything with x, y, z. */
export function eyeAt(out, base) {
  const S = seatView();
  out.copy(base);
  out.x += S.near;
  out.y += S.height;
  return out;
}

/*
 * THE SEAT LOOKED AT WHILE IT IS SET UP. The Controls page's View tab covers
 * part of the window (`W`, { x, y } from the right and from the bottom), and
 * the picture is slid into the part it leaves, not turned: the same picture
 * the driver will have, moved over. With null it is whole again, and so it is
 * after whole(), for a game that is gone before it has drawn another frame.
 */
let slid = null;
export function whole() {
  if (slid) {
    slid.clearViewOffset();
    slid = null;
  }
}
export function through(camera, W) {
  if (!W) {
    whole();
    return;
  }
  const h = 1000;
  const w = h * camera.aspect;
  camera.setViewOffset(w, h, (W.x * w) / 2, (W.y * h) / 2, w, h);
  slid = camera;
}

/* The seat's parts that are on the screen or are not. Either car's seat has
 * `wheelOn(on)` for the wheel and the hands and `dashOn(on)` for the dash. */
export function dress(seat) {
  const S = seatView();
  if (seat.wheelOn) {
    seat.wheelOn(S.wheel);
  }
  if (seat.dashOn) {
    seat.dashOn(S.dash);
  }
}

const cm = (m) => `${m > 0 ? '+' : ''}${Math.round(m * 100)} cm`;
const deg = (d) => `${d > 0 ? '+' : ''}${Math.round(d)}\u00b0`;
const steps = (k, d, at = seatView()[k]) => clamp(round(at + d * STEP[k], STEP[k]), LIMITS[k][0], LIMITS[k][1]);

/* Whether anybody has moved anything. */
export const seatSet = () => Object.keys(DEFAULTS).some((k) => seatView()[k] !== DEFAULTS[k]);

/*
 * The sliders of the Controls page's View tab (src/ui/controlspage.js), which
 * is where the seat is set up in either game: { id, name, a, b, step, at(),
 * to(v), says(v), small }. `usual` is the field of view the game opens on.
 */
export function seatSlides(usual = 62) {
  const S = seatView();
  const one = (id, name, says, small) => ({
    id, name, a: LIMITS[id][0], b: LIMITS[id][1], step: STEP[id], at: () => S[id], to: (v) => setSeat({ [id]: v }), says, small,
  });
  return [
    { ...one('fov', 'Field of view', (v) => (S.fov ? `${Math.round(v)}\u00b0` : 'Usual'), 'How much is seen, top to bottom. The nearer your screen, the less you need. Usual widens with speed.'), at: () => S.fov || usual },
    one('height', 'Eye height', (v) => (v ? cm(v) : 'As built'), ''),
    one('near', 'Seat distance', (v) => (v ? cm(v) : 'As built'), 'More is nearer the wheel.'),
    one('tilt', 'Look up or down', (v) => (v ? deg(v) : 'Level'), 'For a screen that is not at eye height.'),
    { ...one('head', 'Head movement', (v) => (v ? `${Math.round(v * 100)}%` : 'Fixed'), 'How far the head leans in a bend and under the brakes.'), step: 0.05 },
  ];
}

/* The one row a garage has for it, which opens that tab. */
export function seatRow(open) {
  return {
    name: 'Driver\u2019s view',
    value: seatSet() ? 'Set your way' : 'As built',
    small: 'Field of view, eye height, seat and wheel',
    turn: open,
  };
}

/*
 * Keys while driving from the seat. Returns what to say if it handled the
 * key, or '' if it did not. Minus and equals are the field of view;
 * square brackets the height; comma and full stop the distance; H the wheel.
 */
export function seatKey(code, fovUsual = 62) {
  const S = seatView();
  switch (code) {
    case 'Minus':
    case 'NumpadSubtract':
    case 'Equal':
    case 'NumpadAdd': {
      const d = code === 'Minus' || code === 'NumpadSubtract' ? -1 : 1;
      setSeat({ fov: clamp((S.fov || fovUsual) + d, LIMITS.fov[0], LIMITS.fov[1]) });
      return `Field of view ${S.fov}\u00b0`;
    }
    case 'BracketLeft':
    case 'BracketRight':
      setSeat({ height: steps('height', code === 'BracketLeft' ? -1 : 1) });
      return `Eye height ${S.height ? cm(S.height) : 'as the seat has it'}`;
    case 'Comma':
    case 'Period':
      setSeat({ near: steps('near', code === 'Comma' ? -1 : 1) });
      return `Seat ${S.near ? cm(S.near) : 'as the car has it'}`;
    case 'KeyH':
      setSeat({ wheel: !S.wheel });
      return S.wheel ? 'Wheel shown' : 'Wheel hidden';
    default:
      return '';
  }
}
