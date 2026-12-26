/*
 * kitart.js: what is drawn on a rider and their bike: the race number, the
 * bands and panels of a jersey, the seams of the trousers, the names down the
 * frame, the fork and the tyres, and how the hill has splashed all of it.
 *
 * ONE PICTURE FOR EVERY RIDER, because it holds no colour of its own. Red is
 * ink. Green is light and shade, a half being none. Blue is where a part
 * wears its second colour and not its first. The last is where the mud lands
 * first. ./rider.js reads it, and what the two colours are is on the mesh.
 *
 * Drawn once, under the loading screen. No hatching in it: a line here is a
 * seam, an edge or a letter.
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

/* Where each part's drawing is, in thousandths and a bit: x0, y0, x1, y1 of
 * a picture 1024 across. */
const BOX = {
  plain: [4, 4, 20, 20], torso: [0, 32, 512, 416], leg: [512, 32, 768, 416], sleeve: [768, 32, 1024, 416], shell: [0, 416, 512, 672], down: [512, 416, 1024, 512], fork: [512, 512, 768, 608], shoe: [512, 608, 768, 672], plate: [770, 514, 894, 638], glove: [896, 512, 1024, 640], tyre: [0, 672, 1024, 736], rim: [0, 736, 1024, 768], stay: [0, 768, 512, 832], strap: [512, 768, 1024, 800], tread: [768, 640, 1024, 672],
};
export const ART = Object.fromEntries(Object.entries(BOX).map(([k, b]) => [k, b.map((v, i) => (v + (i < 2 ? 1.5 : -1.5)) / 1024)]));

const FACE = '900 100px "Arial Black", Impact, "Helvetica Neue", sans-serif';

/* A seeded run of numbers, so that everybody's mud is the same mud. */
function run(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* The three inks of the drawing: each paints one of its colours and leaves
 * the other two, which is what these ways of mixing are for. */
class Sheet {
  constructor(size) {
    this.size = size;
    this.c = document.createElement('canvas');
    this.c.width = size;
    this.c.height = size;
    this.g = this.c.getContext('2d', { willReadFrequently: true });
    this.g.scale(size / 1024, size / 1024);
    this.g.fillStyle = 'rgb(0,128,0)';
    this.g.fillRect(0, 0, 1024, 1024);
    this.g.lineCap = 'round';
    this.g.lineJoin = 'round';
  }

  /* draw(g, w, h) inside a part's box, its corner at the origin */
  on(name, draw) {
    const [x0, y0, x1, y1] = BOX[name];
    this.g.save();
    this.g.beginPath();
    this.g.rect(x0, y0, x1 - x0, y1 - y0);
    this.g.clip();
    this.g.translate(x0, y0);
    draw(this.g, x1 - x0, y1 - y0);
    this.g.restore();
  }
}

const INK = 'rgb(255,0,0)';

/* Paint only the second colour's channel: on, or off again. */
function second(g, draw, on = true) {
  g.save();
  g.globalCompositeOperation = on ? 'lighter' : 'multiply';
  g.fillStyle = on ? 'rgb(0,0,255)' : 'rgb(255,255,0)';
  g.strokeStyle = g.fillStyle;
  draw(g);
  g.restore();
}
/* Ink over whatever is there. */
function ink(g, w, draw) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineWidth = w;
  draw(g);
  g.restore();
}
/* Darker or lighter by k, softly: only the green moves. */
function shade(g, k, draw) {
  g.save();
  g.globalCompositeOperation = k < 0 ? 'multiply' : 'lighter';
  const v = Math.round(k < 0 ? 255 * (1 + k) : 128 * k);
  g.fillStyle = k < 0 ? `rgb(255,${v},255)` : `rgb(0,${v},0)`;
  g.strokeStyle = g.fillStyle;
  draw(g);
  g.restore();
}
const path = (g, pts, shut) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (shut) {
    g.closePath();
  }
};
const fill = (pts) => (g) => {
  path(g, pts, true);
  g.fill();
};
const line = (pts) => (g) => {
  path(g, pts);
  g.stroke();
};
const curve = (x0, y0, cx, cy, x1, y1) => (g) => {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.stroke();
};
/* A FOLD IN CLOTH, as a pen draws one: a stroke that starts from nothing,
 * swells to k and ends in nothing. */
const crease = (x0, y0, cx, cy, x1, y1, k) => (g) => {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.quadraticCurveTo(cx, cy + k * 2, x0, y0);
  g.fill();
};
function word(g, text, x, y, high, {
  turn = 0, wide = 1, lean = -0.18, back = false,
} = {}) {
  g.save();
  g.translate(x, y);
  if (back) {
    /* for a side that is seen from behind the drawing */
    g.scale(-1, 1);
  }
  g.rotate(turn);
  g.transform(wide, 0, lean, 1, 0, 0);
  g.scale(high / 72, high / 72);
  g.font = FACE;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 0, 4);
  g.restore();
}

function draw(S, number) {
  /* THE JERSEY, seam up the front: the back is the middle. Down the picture
   * is up the body. */
  S.on('torso', (g, w, h) => {
    const m = w / 2;
    /* the hips and the flanks in the second colour, cut on a slant */
    second(g, fill([[0, 0], [w, 0], [w, h * 0.2], [m + 60, h * 0.4], [m, h * 0.3], [m - 60, h * 0.4], [0, h * 0.2]]));
    second(g, fill([[m - 256, h], [m - 256, h * 0.7], [m - 120, h * 0.8], [m, h * 0.9], [m + 120, h * 0.8], [m + 256, h * 0.7], [m + 256, h]]));
    second(g, (q) => word(q, 'WEBFPV', m, h * 0.76, 40, { turn: Math.PI, wide: 1 }));
    second(g, (q) => word(q, number, m, h * 0.555, 112, { turn: Math.PI, wide: 0.95 }));
    ink(g, 3, line([[0, h * 0.2], [m - 60, h * 0.4], [m, h * 0.3], [m + 60, h * 0.4], [w, h * 0.2]]));
    ink(g, 3, line([[m - 256, h * 0.7], [m - 120, h * 0.8], [m, h * 0.9], [m + 120, h * 0.8], [m + 256, h * 0.7]]));
    /* the hem's double stitch */
    ink(g, 2, line([[0, 12], [w, 12]]));
    shade(g, -0.16, (q) => q.fillRect(0, 0, w, 12));
    for (const s of [-1, 1]) {
      shade(g, -0.12, fill([[m + s * 118, 0], [m + s * 168, 0], [m + s * 150, h], [m + s * 124, h]]));
      g.lineWidth = 2;
      ink(g, 1.6, line([[m + s * 118, 0], [m + s * 124, h]]));
      /* soft folds, from the armpit and at the waist */
      shade(g, -0.2, (q) => {
        q.lineWidth = 9;
        curve(m + s * 150, h * 0.78, m + s * 90, h * 0.66, m + s * 40, h * 0.62)(q);
        q.lineWidth = 7;
        curve(m + s * 160, h * 0.44, m + s * 100, h * 0.5, m + s * 30, h * 0.44)(q);
        curve(m + s * 190, h * 0.3, m + s * 110, h * 0.24, m + s * 40, h * 0.26)(q);
      });
      shade(g, 0.16, (q) => {
        q.lineWidth = 7;
        curve(m + s * 150, h * 0.75, m + s * 90, h * 0.63, m + s * 40, h * 0.59)(q);
        curve(m + s * 160, h * 0.47, m + s * 100, h * 0.53, m + s * 30, h * 0.47)(q);
      });
    }
  });
  /* THE TROUSERS, seam up the back: the front of the leg is the middle, the
   * hip is the top */
  S.on('leg', (g, w, h) => {
    const m = w / 2;
    for (const s of [-1, 1]) {
      /* a long flash down the outside and the inside alike */
      second(g, fill([[m + s * 52, 0], [m + s * 100, 0], [m + s * 86, h * 0.44], [m + s * 58, h * 0.36]]));
      second(g, fill([[m + s * 44, h * 0.66], [m + s * 84, h * 0.6], [m + s * 72, h], [m + s * 50, h]]));
      ink(g, 2, line([[m + s * 52, 0], [m + s * 58, h * 0.36], [m + s * 86, h * 0.44], [m + s * 100, 0]]));
      ink(g, 2, line([[m + s * 50, h], [m + s * 44, h * 0.66], [m + s * 84, h * 0.6], [m + s * 72, h]]));
      second(g, (q) => word(q, 'FPV', m + s * 77, h * 0.2, 26, { turn: Math.PI / 2 * -s, wide: 1.1 }), false);
    }
    /* the knee: a stretch panel in four ribs over its pad */
    ink(g, 2.4, line([[m - 38, h * 0.42], [m + 38, h * 0.42], [m + 44, h * 0.54], [m + 34, h * 0.64], [m - 34, h * 0.64], [m - 44, h * 0.54], [m - 38, h * 0.42]]));
    for (let k = 0; k < 4; k += 1) {
      const y = h * (0.45 + k * 0.05);
      shade(g, -0.28, (q) => q.fillRect(m - 36, y + 7, 72, 5));
      shade(g, 0.2, (q) => q.fillRect(m - 36, y, 72, 6));
    }
    shade(g, -0.2, (q) => {
      q.lineWidth = 8;
      curve(0, h * 0.5, 40, h * 0.54, m - 44, h * 0.47)(q);
      curve(w, h * 0.5, w - 40, h * 0.54, m + 44, h * 0.47)(q);
      curve(0, h * 0.56, 40, h * 0.58, m - 50, h * 0.62)(q);
      curve(w, h * 0.56, w - 40, h * 0.58, m + 50, h * 0.62)(q);
      curve(20, h * 0.9, m, h * 0.95, w - 20, h * 0.89)(q);
      curve(10, h * 0.08, m, h * 0.15, w - 10, h * 0.05)(q);
    });
    shade(g, 0.14, (q) => {
      q.lineWidth = 6;
      curve(20, h * 0.875, m, h * 0.925, w - 20, h * 0.865)(q);
      curve(10, h * 0.105, m, h * 0.175, w - 10, h * 0.075)(q);
    });
    ink(g, 2, line([[0, h * 0.975], [w, h * 0.975]]));
  });
  /* A SLEEVE, the outside of the arm its middle, the shoulder its top */
  S.on('sleeve', (g, w, h) => {
    const m = w / 2;
    second(g, fill([[0, 0], [w, 0], [w, h * 0.16], [m, h * 0.34], [0, h * 0.16]]));
    ink(g, 2.6, line([[0, h * 0.16], [m, h * 0.34], [w, h * 0.16]]));
    /* one thin band over the cuff. Two wide chevrons up the forearm were all
     * there was to see from the helmet, where an arm is a foot from the eye */
    second(g, fill([[0, h * 0.885], [w, h * 0.885], [w, h * 0.915], [0, h * 0.915]]));
    second(g, (q) => word(q, 'WEBFPV', m, h * 0.49, 34, { turn: -Math.PI / 2 }));
    shade(g, -0.2, (q) => {
      q.lineWidth = 8;
      curve(0, h * 0.52, 50, h * 0.5, m - 20, h * 0.58)(q);
      curve(w, h * 0.52, w - 50, h * 0.5, m + 20, h * 0.58)(q);
      curve(0, h * 0.58, 50, h * 0.62, m - 30, h * 0.6)(q);
      curve(w, h * 0.58, w - 50, h * 0.62, m + 30, h * 0.6)(q);
      curve(20, h * 0.13, m, h * 0.2, w - 20, h * 0.1)(q);
      curve(20, h * 0.93, m, h * 0.9, w - 20, h * 0.94)(q);
    });
    shade(g, 0.14, (q) => {
      q.lineWidth = 6;
      curve(0, h * 0.545, 50, h * 0.525, m - 20, h * 0.6)(q);
      curve(w, h * 0.545, w - 50, h * 0.525, m + 20, h * 0.6)(q);
    });
    /* what the rider looks down on all day is the top of a forearm: the
     * folds an elbow pushes up, a seam from it to the wrist with its stitch
     * beside it, and a cuff knitted in ribs */
    for (const s of [-1, 1]) {
      const at = (x) => m + s * x;
      for (const [x0, y0, cx, cy, x1, y1, k] of [
        [128, 0.44, 84, 0.475, 30, 0.45, 5], [122, 0.5, 76, 0.545, 14, 0.52, 6], [128, 0.575, 88, 0.6, 44, 0.575, 5], [116, 0.65, 90, 0.68, 58, 0.665, 4],
        [30, 0.8, 58, 0.83, 104, 0.805, 4], [124, 0.865, 96, 0.885, 62, 0.87, 3],
      ]) {
        ink(g, 1, crease(at(x0), h * y0, at(cx), h * cy, at(x1), h * y1, k));
        shade(g, 0.3, crease(at(x0), h * y0 + 9, at(cx), h * cy + 11, at(x1), h * y1 + 7, k));
      }
      ink(g, 1.8, (q) => {
        curve(at(70), h * 0.6, at(56), h * 0.74, at(66), h * 0.885)(q);
      });
      shade(g, 0.34, (q) => {
        q.setLineDash([5, 5]);
        q.lineCap = 'butt';
        q.lineWidth = 2;
        curve(at(63), h * 0.6, at(49), h * 0.74, at(59), h * 0.885)(q);
      });
    }
    ink(g, 1.8, line([[0, h * 0.93], [w, h * 0.93]]));
    shade(g, -0.34, (q) => {
      for (let x = 3; x < w; x += 10) {
        q.fillRect(x, h * 0.935, 4, h * 0.05);
      }
    });
    ink(g, 2, line([[0, h * 0.985], [w, h * 0.985]]));
  });
  /* THE SHELL, the back of the head its seam, the brow and the chin its
   * middle; the crown is the top */
  S.on('shell', (g, w, h) => {
    const m = w / 2;
    second(g, fill([[m - 44, 0], [m + 44, 0], [m + 30, h * 0.45], [m - 30, h * 0.45]]));
    ink(g, 3, line([[m - 44, 0], [m - 30, h * 0.45]]));
    ink(g, 3, line([[m + 44, 0], [m + 30, h * 0.45]]));
    for (const s of [-1, 1]) {
      /* a blade along the side, forward to the chin */
      const top = [[m + s * 206, h * 0.36], [m + s * 130, h * 0.42], [m + s * 96, h * 0.72], [m + s * 40, h * 0.8], [m + s * 20, h * 0.94]];
      const under = [[m + s * 120, h * 0.9], [m + s * 180, h * 0.62], [m + s * 206, h * 0.36]];
      second(g, fill([...top, ...under]));
      ink(g, 3, line(top));
      ink(g, 3, line([top[4], ...under]));
      /* THE BACK OF IT, which is what a chase looks at all day: one stripe
       * over the crown and down the seam to the rim, and nothing else. Two
       * vents and two numbers either side of it were a mouth and a pair of
       * eyes looking back, and so was a stripe that stopped over some slots. */
      const back = (k) => m + s * (256 - k);
      second(g, fill([[back(0), 0], [back(40), 0], [back(27), h * 0.4], [back(24), h], [back(0), h]]));
      ink(g, 3, line([[back(40), 0], [back(27), h * 0.4], [back(24), h]]));
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = INK;
      word(g, number, m + s * 162, h * 0.3, 34, {});
      /* vents over the ear */
      for (const [x, y, a, b] of [[88, 0.2, 26, 9], [96, 0.32, 24, 8]]) {
        g.beginPath();
        g.ellipse(m + s * x, h * y, a, b, s * 0.35, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      shade(g, 0.3, (q) => {
        q.lineWidth = 3;
        curve(m + s * 64, h * 0.135, m + s * 90, h * 0.12, m + s * 114, h * 0.18)(q);
      });
    }
    shade(g, -0.25, (q) => q.fillRect(0, h * 0.95, w, h * 0.05));
  });
  /* THE DOWN TUBE, its top the seam. Along the picture is along the tube, the
   * head first: one name a side, each read from its own side. */
  S.on('down', (g, w, h) => {
    second(g, (q) => word(q, 'WEBFPV', w * 0.5, h * 0.26, 25, { wide: 1.9 }));
    second(g, (q) => word(q, 'WEBFPV', w * 0.5, h * 0.74, 25, { turn: Math.PI, wide: 1.9 }));
    for (const y of [0.26, 0.74]) {
      second(g, fill([[w * 0.8, h * (y - 0.1)], [w * 0.99, h * (y - 0.1)], [w * 0.97, h * (y - 0.03)], [w * 0.78, h * (y - 0.03)]]));
      second(g, fill([[w * 0.77, h * (y + 0.02)], [w * 0.96, h * (y + 0.02)], [w * 0.94, h * (y + 0.09)], [w * 0.75, h * (y + 0.09)]]));
      second(g, fill([[w * 0.03, h * (y - 0.1)], [w * 0.2, h * (y - 0.1)], [w * 0.17, h * (y + 0.09)], [w * 0, h * (y + 0.09)]]));
    }
    shade(g, 0.35, (q) => {
      q.fillRect(0, h * 0.07, w, 4);
      q.fillRect(0, h * 0.9, w, 4);
    });
    shade(g, -0.3, (q) => q.fillRect(0, h * 0.44, w, h * 0.12));
  });
  S.on('stay', (g, w, h) => {
    for (const y of [0.25, 0.75]) {
      second(g, (q) => word(q, 'DOWNHILL', w * 0.5, h * y, 20, { wide: 1.5, turn: y < 0.5 ? 0 : Math.PI }));
    }
    shade(g, 0.35, (q) => q.fillRect(0, h * 0.06, w, 4));
  });
  S.on('fork', (g, w, h) => {
    for (const y of [0.25, 0.75]) {
      second(g, (q) => word(q, 'RYUJIN', w * 0.46, h * y, 20, { wide: 1.35, turn: y < 0.5 ? Math.PI : 0 }));
      second(g, (q) => q.fillRect(w * 0.84, h * (y - 0.12), 7, h * 0.24));
      second(g, (q) => q.fillRect(w * 0.88, h * (y - 0.12), 4, h * 0.24));
    }
    shade(g, 0.4, (q) => q.fillRect(0, h * 0.5 - 2, w, 4));
  });
  /* A SHOE, its top the middle, the heel first */
  S.on('shoe', (g, w, h) => {
    const m = h / 2;
    second(g, fill([[w * 0.1, 0], [w * 0.45, 0], [w * 0.36, h * 0.3], [w * 0.16, h * 0.24]]));
    second(g, fill([[w * 0.1, h], [w * 0.45, h], [w * 0.36, h * 0.7], [w * 0.16, h * 0.76]]));
    ink(g, 2, line([[w * 0.46, 0], [w * 0.4, m], [w * 0.46, h]]));
    ink(g, 2, line([[w * 0.78, 0], [w * 0.72, m], [w * 0.78, h]]));
    for (let k = 0; k < 4; k += 1) {
      ink(g, 3, line([[w * (0.46 + k * 0.065), m - 9], [w * (0.49 + k * 0.065), m + 9]]));
      shade(g, 0.6, (q) => {
        q.lineWidth = 3;
        line([[w * (0.475 + k * 0.065), m - 9], [w * (0.5 + k * 0.065), m + 9]])(q);
      });
    }
  });
  /* THE RACE PLATE */
  S.on('plate', (g, w, h) => {
    second(g, (q) => {
      q.fillRect(0, 0, w, h * 0.23);
      q.fillRect(0, h * 0.86, w, h * 0.14);
    });
    second(g, (q) => word(q, 'WEBFPV', w / 2, h * 0.12, 15, { wide: 1.1 }), false);
    ink(g, 1, (q) => word(q, number, w / 2, h * 0.55, 66, { lean: -0.12 }));
    ink(g, 3, (q) => q.strokeRect(1, 1, w - 2, h - 2));
    ink(g, 2, line([[0, h * 0.23], [w, h * 0.23]]));
    for (const x of [0.12, 0.88]) {
      ink(g, 1, (q) => {
        q.beginPath();
        q.arc(w * x, h * 0.12, 3.5, 0, 7);
        q.arc(w * x, h * 0.93, 3.5, 0, 7);
        q.fill();
      });
    }
  });
  S.on('glove', (g, w, h) => {
    second(g, fill([[w * 0.2, h * 0.2], [w * 0.8, h * 0.2], [w * 0.66, h * 0.8], [w * 0.34, h * 0.8]]));
    for (let k = 0; k < 4; k += 1) {
      ink(g, 3, line([[w * (0.2 + k * 0.2), h * 0.84], [w * (0.2 + k * 0.2), h]]));
    }
  });
  /* A TYRE'S WALL: its maker's name twice round, a moulded line either side */
  S.on('tyre', (g, w, h) => {
    for (const [x, t] of [[0.13, 'TANUKI'], [0.38, 'GRIP 29'], [0.63, 'TANUKI'], [0.88, 'GRIP 29']]) {
      for (const [y, turn] of [[0.24, Math.PI], [0.76, Math.PI]]) {
        second(g, (q) => word(q, t, w * x, h * y, 10, {
          wide: 1.6, turn, lean: -0.1, back: y < 0.5,
        }));
      }
    }
    shade(g, 0.3, (q) => {
      q.fillRect(0, h * 0.06, w, 2);
      q.fillRect(0, h * 0.42, w, 2);
      q.fillRect(0, h * 0.58, w, 2);
      q.fillRect(0, h * 0.93, w, 2);
    });
  });
  S.on('rim', (g, w, h) => {
    for (let k = 0; k < 4; k += 1) {
      second(g, (q) => word(q, 'RYUJIN', w * (0.125 + k * 0.25), h * 0.25, 11, { wide: 2.2, back: true }));
      second(g, (q) => word(q, 'RYUJIN', w * (0.125 + k * 0.25), h * 0.75, 11, { wide: 2.2 }));
    }
  });
  S.on('strap', (g, w, h) => {
    second(g, (q) => {
      q.fillRect(0, h * 0.32, w, h * 0.36);
    });
    for (let k = 0; k < 4; k += 1) {
      second(g, (q) => word(q, 'WEBFPV', w * (0.125 + k * 0.25), h * 0.5, 11, { wide: 1.3 }), false);
    }
    ink(g, 1.5, line([[0, 2], [w, 2]]));
    ink(g, 1.5, line([[0, h - 2], [w, h - 2]]));
  });
  /* blocks and gaps, for a tyre too small to have any made */
  S.on('tread', (g, w, h) => {
    for (let k = 0; k < 16; k += 1) {
      for (let j = 0; j < 4; j += 1) {
        ink(g, 1, (q) => q.fillRect((k + (j % 2) * 0.5) * 16, j * (h / 4), 6, h / 4));
      }
    }
  });
}

/* WHERE THE MUD LANDS: spots flung along, big ones with small ones round
 * them, over a slow wash, in 0 to 255 with the first to be hit the highest. */
function splashed(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(size / 1024, size / 1024);
  g.fillStyle = 'rgb(70,70,70)';
  g.fillRect(0, 0, 1024, 1024);
  const r = run(71);
  for (let i = 0; i < 260; i += 1) {
    const x = r() * 1024;
    const y = r() * 1024;
    const R = 20 + r() * 70;
    const k = r() < 0.5 ? 40 : 130;
    const q = g.createRadialGradient(x, y, 0, x, y, R);
    q.addColorStop(0, `rgba(${k},${k},${k},0.5)`);
    q.addColorStop(1, `rgba(${k},${k},${k},0)`);
    g.fillStyle = q;
    g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  for (let i = 0; i < 1500; i += 1) {
    const x = r() * 1024;
    const y = r() * 1024;
    const R = 1.2 + r() * r() * r() * 11;
    const k = Math.round(150 + r() * 105);
    g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath();
    g.ellipse(x, y, R, R * (0.6 + r() * 0.8), r() * 3, 0, 7);
    g.fill();
  }
  return g.getImageData(0, 0, size, size).data;
}

/* The picture as a texture. The first row of it is the top of the drawing. */
export function kitPicture({ low = false, number = '27', anisotropy = 4 } = {}) {
  const size = low ? 512 : 1024;
  const S = new Sheet(size);
  draw(S, number);
  const a = S.g.getImageData(0, 0, size, size).data;
  const m = splashed(size);
  const out = new Uint8Array(a.length);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = a[i];
    out[i + 1] = a[i + 1];
    out[i + 2] = a[i + 2];
    out[i + 3] = m[i];
  }
  S.c.width = 0;
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = low ? 1 : anisotropy;
  t.needsUpdate = true;
  return t;
}

/* Another race number on the same picture, the mud on it as it was: between
 * runs and never in one, because the whole picture is drawn and sent again. */
export function renumber(t, number) {
  const { data, width } = t.image;
  const S = new Sheet(width);
  draw(S, number);
  const a = S.g.getImageData(0, 0, width, width).data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = a[i];
    data[i + 1] = a[i + 1];
    data[i + 2] = a[i + 2];
  }
  S.c.width = 0;
  t.needsUpdate = true;
}
