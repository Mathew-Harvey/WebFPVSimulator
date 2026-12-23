/*
 * prints.js: the page everything beside the road is printed on: the makers'
 * boards, the circuit's own, the arrows round a corner, and the stuff the
 * walls are made of when nothing is printed on them: steel rail, concrete,
 * concrete painted white, and the belt that ties a stack of tyres.
 *
 * Every maker here is ours. A board is eight metres of wall, so each is laid
 * out for one near seven times as wide as it is high and squashed into its
 * cell, and comes out of it in proportion.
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

import { circuit } from './course.js';

const PW = 512;
const PH = 128;
/* A board as it is drawn, before it is squashed to its cell. */
const DW = 868;
/* Two to a row, but for the long ones, which have a row each and are drawn
 * for a board thirteen times as wide as it is high. */
const LONG = ['ring', 'webfpv', 'grid', 'one', 'two'];
const SHORT = [
  'tengu', 'shiden', 'raiko', 'okami', 'fly', 'ringS', 'bolt', 'hoshi', 'kitsune', 'matsuri', 'neko', 'tanuki', 'kumo', 'kaze', 'tsubame', 'daikon', 'oni',
  'petal', 'stripe', 'wave', 'check', 'chevR', 'chevL', 'white', 'concrete', 'rail', 'belt', 'boards',
];
const ROWS = LONG.length + SHORT.length / 2;
/* The makers, in the order they are sold round a lap. */
export const MAKERS = [
  'tengu', 'hoshi', 'fly', 'kitsune', 'shiden', 'neko', 'ringS', 'kaze', 'raiko', 'matsuri', 'tanuki', 'okami', 'tsubame', 'bolt', 'oni', 'daikon', 'kumo', 'petal', 'wave',
];

/* { u0, u1, v0, v1 } of a print. `rail0` to `rail2` are three lengths of one
 * beam of rail, `post` a hand of plain steel and `cap` the top of a wall. */
export function cellOf(name) {
  const l = LONG.indexOf(name);
  if (l >= 0) {
    return { u0: 0.001, u1: 0.999, v0: 1 - (l + 1) / ROWS + 0.0006, v1: 1 - l / ROWS - 0.0006 };
  }
  const b = ['b200', 'b150', 'b100', 'post', 'cap', 'capW'].indexOf(name);
  const rail = name.startsWith('rail') ? Number(name[4]) : -1;
  const k = SHORT.indexOf(b >= 0 ? 'boards' : (rail >= 0 ? 'rail' : name));
  const row = LONG.length + Math.floor(k / 2);
  const v = { v0: 1 - (row + 1) / ROWS + 0.0006, v1: 1 - row / ROWS - 0.0006 };
  const u = (k % 2) / 2;
  if (rail >= 0) {
    const h = (v.v1 - v.v0) / 3;
    return { u0: u + 0.001, u1: u + 0.499, v0: v.v1 - h * (rail + 1) + 0.0004, v1: v.v1 - h * rail - 0.0004 };
  }
  if (b >= 3) {
    const w = 1 / 24;
    return { ...v, u0: u + 3 / 8 + (b - 3) * w + 0.004, u1: u + 3 / 8 + (b - 2) * w - 0.004 };
  }
  if (b >= 0) {
    return { ...v, u0: u + b / 8 + 0.001, u1: u + (b + 1) / 8 - 0.001 };
  }
  return { ...v, u0: u + 0.001, u1: u + 0.499 };
}

const INK = '#1d1a2b';
const PAPER = '#f8f4e8';
const RED = '#d9372f';
const GOLD = '#f4b92f';
const NAVY = '#223a70';
const TEAL = '#1f8f86';
const PINK = '#f2a0b6';

/* `belt` is the two colours a stack of tyres is tied with here. */
export function drawPrints(K, belt) {
  const W = circuit().words;
  const c = document.createElement('canvas');
  c.width = Math.round(PW * 2 * K);
  c.height = Math.round(PH * ROWS * K);
  const g = c.getContext('2d');
  g.scale(K, K);
  const word = (text, x, y, size, fill, o = {}) => {
    g.font = `italic 900 ${size}px Inter, "Arial Black", Arial, sans-serif`;
    g.textAlign = o.align || 'center';
    g.textBaseline = 'middle';
    if (o.line) {
      g.lineJoin = 'round';
      g.lineWidth = o.lw || 9;
      g.strokeStyle = o.line;
      g.strokeText(text, x, y, o.max || DW - 40);
    }
    g.fillStyle = fill;
    g.fillText(text, x, y, o.max || DW - 40);
  };
  const field = (fill, w = DW) => {
    g.fillStyle = fill;
    g.fillRect(0, 0, w, PH);
  };
  const slash = (x, w, fill, lean = 30) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(x + lean, 0);
    g.lineTo(x + w + lean, 0);
    g.lineTo(x + w - lean, PH);
    g.lineTo(x - lean, PH);
    g.fill();
  };
  const poly = (x, y, s, fill, pts) => {
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([a, b]) => g.lineTo(x + a * s, y + b * s));
    g.closePath();
    g.fill();
  };
  const disc = (x, y, r, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const petal = (x, y, r, fill) => {
    for (let k = 0; k < 5; k += 1) {
      g.save();
      g.translate(x, y);
      g.rotate((k / 5) * Math.PI * 2);
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(r * 0.7, -r * 0.4, r * 0.5, -r * 1.05, r * 0.12, -r);
      g.lineTo(0, -r * 0.84);
      g.lineTo(-r * 0.12, -r);
      g.bezierCurveTo(-r * 0.5, -r * 1.05, -r * 0.7, -r * 0.4, 0, 0);
      g.fill();
      g.restore();
    }
  };
  /* the ring's own mark: a comet round a circle */
  const comet = (x, y, r, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0.5, Math.PI * 2 - 0.35);
    g.arc(x + r * 0.1, y + r * 0.05, r * 0.66, Math.PI * 2 - 0.35, 0.5, true);
    g.fill();
    g.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2 - 0.3;
      const q = k % 2 ? r * 0.17 : r * 0.5;
      g.lineTo(x + r * 0.86 + q * Math.cos(a), y - r * 0.2 + q * Math.sin(a));
    }
    g.fill();
  };
  /* each maker's mark, one bold shape */
  const mark = {
    tengu: (x, y, s, f) => poly(x, y, s, f, [[-40, -34], [0, -14], [40, -34], [26, 6], [0, 42], [-26, 6]]),
    shiden: (x, y, s, f) => poly(x, y, s, f, [[8, -46], [-28, 8], [-4, 8], [-14, 46], [30, -12], [6, -12], [22, -46]]),
    raiko: (x, y, s, f) => { g.fillStyle = f; for (let k = 0; k < 3; k += 1) { g.save(); g.translate(x, y); g.rotate((k / 3) * Math.PI * 2); g.beginPath(); g.arc(0, -20 * s, 19 * s, Math.PI * 0.75, Math.PI * 2.1); g.lineTo(26 * s, 2 * s); g.fill(); g.restore(); } },
    okami: (x, y, s, f) => poly(x, y, s, f, [[-42, -40], [-14, -20], [14, -20], [42, -40], [36, 6], [12, 24], [0, 44], [-12, 24], [-36, 6]]),
    /* a star with a drop of oil in it */
    hoshi: (x, y, s, f, f2) => { poly(x, y, s, f, Array.from({ length: 10 }, (u, k) => { const r = k % 2 ? 21 : 48; const a = (k / 10) * Math.PI * 2 - Math.PI / 2; return [r * Math.cos(a), r * Math.sin(a)]; })); poly(x, y + 3 * s, s, f2, [[0, -20], [9, -2], [10, 8], [5, 15], [-5, 15], [-10, 8], [-9, -2]]); },
    /* a fox's face */
    kitsune: (x, y, s, f, f2) => { poly(x, y, s, f, [[-44, -46], [-18, -20], [18, -20], [44, -46], [40, -4], [0, 44], [-40, -4]]); poly(x, y, s, f2, [[-34, 0], [-6, 8], [0, 36]]); poly(x, y, s, f2, [[34, 0], [6, 8], [0, 36]]); },
    /* a cat, head on */
    neko: (x, y, s, f, f2) => { disc(x, y + 6 * s, 34 * s, f); poly(x, y, s, f, [[-34, 0], [-32, -42], [-6, -26]]); poly(x, y, s, f, [[34, 0], [32, -42], [6, -26]]); disc(x - 13 * s, y + 2 * s, 5 * s, f2); disc(x + 13 * s, y + 2 * s, 5 * s, f2); poly(x, y, s, f2, [[-6, 14], [6, 14], [0, 21]]); },
    /* a spanner across a leaf */
    tanuki: (x, y, s, f, f2) => { poly(x, y, s, f, [[0, -46], [28, -22], [36, 10], [0, 46], [-36, 10], [-28, -22]]); g.save(); g.translate(x, y); g.rotate(0.7); g.fillStyle = f2; g.fillRect(-6 * s, -26 * s, 12 * s, 52 * s); g.restore(); disc(x + 19 * s, y - 22 * s, 13 * s, f2); disc(x + 24 * s, y - 28 * s, 7 * s, f); },
    /* three blades */
    kaze: (x, y, s, f) => { for (let k = 0; k < 3; k += 1) { g.save(); g.translate(x, y); g.rotate((k / 3) * Math.PI * 2); g.fillStyle = f; g.beginPath(); g.moveTo(-5 * s, 0); g.bezierCurveTo(-22 * s, -20 * s, -14 * s, -48 * s, 6 * s, -48 * s); g.bezierCurveTo(12 * s, -30 * s, 6 * s, -14 * s, 5 * s, 0); g.fill(); g.restore(); } disc(x, y, 9 * s, f); },
    /* a swallow */
    tsubame: (x, y, s, f) => poly(x, y, s, f, [[-54, -30], [-8, -10], [30, -34], [14, 0], [52, 8], [10, 14], [-14, 44], [-10, 10], [-30, -4]]),
    /* a paper lantern */
    matsuri: (x, y, s, f, f2) => { disc(x, y, 38 * s, f); g.fillStyle = f; g.fillRect(x - 16 * s, y - 48 * s, 32 * s, 96 * s); g.fillStyle = f2; for (const k of [-24, -8, 8, 24]) { g.fillRect(x - 38 * s, y + k * s - 1.6 * s, 76 * s, 3.2 * s); } },
    kumo: (x, y, s, f) => { disc(x - 22 * s, y + 8 * s, 20 * s, f); disc(x + 4 * s, y - 8 * s, 28 * s, f); disc(x + 30 * s, y + 10 * s, 18 * s, f); g.fillStyle = f; g.fillRect(x - 22 * s, y + 6 * s, 52 * s, 22 * s); },
    oni: (x, y, s, f, f2) => { poly(x, y, s, f, [[-38, -10], [-34, -48], [-16, -26], [16, -26], [34, -48], [38, -10], [26, 34], [-26, 34]]); poly(x, y, s, f2, [[-26, -8], [-6, 2], [-22, 8]]); poly(x, y, s, f2, [[26, -8], [6, 2], [22, 8]]); poly(x, y, s, f2, [[-14, 18], [14, 18], [10, 34], [6, 22], [-6, 22], [-10, 34]]); },
    daikon: (x, y, s, f, f2) => { poly(x, y, s, f, [[-44, 6], [-20, -16], [36, -14], [50, 0], [36, 14], [-20, 22]]); poly(x, y, s, f2, [[36, -12], [70, -38], [54, -8], [78, -2], [54, 6], [66, 30], [36, 12]]); },
  };
  const two = (a, b, x, y, size, fa, fb, wa, wb) => {
    g.font = `italic 900 ${size}px Inter, "Arial Black", Arial, sans-serif`;
    const la = Math.min(wa, g.measureText(a).width);
    const lb = Math.min(wb, g.measureText(b).width);
    const gap = a === 'Web' ? 2 : 22;
    word(a, x - (lb + gap) / 2, y, size, fa, { max: wa });
    word(b, x + (la + gap) / 2, y, size, fb, { max: wb });
  };
  const draw = {
    /* the long ones: laid out 13.4 wide to 1, then squashed to their row */
    ring: (w) => { field(NAVY, w); for (let k = 0; k < 5; k += 1) { slash(150 + k * 26, 13, k % 2 ? RED : PAPER, 26); slash(w - 290 + k * 26, 13, k % 2 ? RED : PAPER, 26); } comet(w / 2 - 520, 66, 44, GOLD); word(W.ring, w / 2 + 40, 69, 100, PAPER, { max: 960 }); },
    webfpv: (w) => { field(PAPER, w); slash(-20, 260, RED, 40); slash(w - 240, 300, RED, 40); word('WebFPV', w / 2 - 260, 68, 104, INK, { max: 620 }); word('RACING', w / 2 + 280, 68, 104, RED, { max: 520 }); },
    grid: (w) => { field(RED, w); for (let i = 0; i < 10; i += 1) { for (let j = 0; j < 4; j += 1) { if ((i + j) % 2) { g.fillStyle = PAPER; g.fillRect(i * 32, j * 32, 32, 32); g.fillRect(w - i * 32 - 32, j * 32, 32, 32); } } } word(W.straight, w / 2, 68, 92, PAPER, { max: 1050 }); },
    one: (w) => { field('#a82a26', w); word(W.one, w / 2, 68, 100, PAPER, { max: 700 }); comet(w / 2 - 420, 66, 40, GOLD); comet(w / 2 + 420, 66, 40, GOLD); },
    two: (w) => { field('#e7ddcc', w); word(W.two, w / 2, 68, 88, INK, { max: 900 }); g.fillStyle = GOLD; g.fillRect(80, 40, 250, 48); g.fillRect(w - 330, 40, 250, 48); },
    tengu: () => { field(PAPER); slash(-40, 190, RED); slash(DW - 60, 120, RED); mark.tengu(78, 60, 0.95, PAPER); word('TENGU', DW / 2 + 40, 63, 104, INK, { max: 460 }); },
    shiden: () => { field('#3b2a78'); slash(DW - 170, 26, '#5a45a8'); slash(DW - 120, 26, '#5a45a8'); mark.shiden(150, 62, 1.05, GOLD); word('SHIDEN', DW / 2 + 30, 63, 100, PAPER, { max: 470 }); },
    raiko: () => { field(GOLD); mark.raiko(140, 64, 1, INK); mark.raiko(DW - 90, 64, 1, INK); word('RAIKO', DW / 2 + 22, 63, 106, INK, { max: 460 }); },
    okami: () => { field('#dfe6ec'); slash(DW - 150, 190, TEAL); mark.okami(110, 60, 1, NAVY); word('OKAMI', DW / 2 - 6, 63, 102, NAVY, { max: 440 }); },
    fly: () => { field(PAPER); slash(DW - 110, 170, PINK); slash(-60, 120, PINK); two('Web', 'FPV', DW / 2, 62, 100, INK, RED, 220, 230); },
    ringS: () => { field(NAVY); comet(120, 64, 42, GOLD); word(W.short, DW / 2 + 40, 64, 98, PAPER, { max: 540 }); g.fillStyle = GOLD; g.fillRect(0, 112, DW, 7); },
    bolt: () => { field(TEAL); slash(20, 24, GOLD); slash(66, 24, GOLD); slash(DW - 90, 24, GOLD); slash(DW - 44, 24, GOLD); word('FULL THROTTLE', DW / 2, 64, 76, PAPER, { max: 620 }); },
    hoshi: () => { field('#c9302a'); mark.hoshi(120, 62, 1, GOLD, '#c9302a'); two('HOSHI', 'OIL', DW / 2 + 50, 63, 100, PAPER, GOLD, 330, 170); },
    kitsune: () => { field('#26242f'); mark.kitsune(116, 62, 1, '#f08a2c', PAPER); two('KITSUNE', 'TYRES', DW / 2 + 60, 63, 84, '#f08a2c', PAPER, 330, 230); },
    matsuri: () => { field('#f4efe2'); mark.matsuri(108, 62, 1, RED, '#f4efe2'); two('MATSURI', 'COLA', DW / 2 + 60, 63, 90, RED, INK, 350, 210); },
    neko: () => { field('#ffd23f'); mark.neko(112, 60, 1.05, INK, '#ffd23f'); two('NEKO', 'NOODLES', DW / 2 + 60, 63, 84, INK, RED, 220, 340); },
    tanuki: () => { field('#2f7d4f'); mark.tanuki(108, 62, 1, GOLD, '#2f7d4f'); two('TANUKI', 'TOOLS', DW / 2 + 60, 63, 86, PAPER, GOLD, 300, 240); },
    kumo: () => { field('#8ec8ea'); mark.kumo(112, 58, 1.1, PAPER); two('KUMO', 'CELLS', DW / 2 + 50, 63, 92, NAVY, PAPER, 260, 260); },
    kaze: () => { field('#e9eef2'); mark.kaze(112, 64, 1.05, '#2873c4'); mark.kaze(DW - 70, 64, 0.8, '#2873c4'); two('KAZE', 'PROPS', DW / 2 + 30, 63, 92, '#2873c4', INK, 230, 270); },
    tsubame: () => { field('#1f4f9c'); mark.tsubame(118, 64, 1.05, PAPER); g.fillStyle = RED; g.fillRect(0, 0, DW, 10); g.fillRect(0, 110, DW, 10); two('TSUBAME', 'AIR', DW / 2 + 60, 62, 86, PAPER, '#ffc93c', 380, 140); },
    daikon: () => { field('#efe6d2'); mark.daikon(104, 62, 1, PAPER, '#3f9a56'); g.lineWidth = 5; two('DAIKON', 'FREIGHT', DW / 2 + 70, 63, 80, '#3f9a56', INK, 290, 310); },
    oni: () => { field('#17151f'); mark.oni(112, 64, 1, RED, PAPER); two('ONI', 'BRAKES', DW / 2 + 30, 63, 96, RED, PAPER, 180, 320); slash(DW - 60, 100, RED); },
    petal: () => { field('#f7dfe4'); [[84, 62, 46], [250, 78, 36], [420, 52, 48], [600, 76, 40], [770, 56, 46]].forEach(([x, y, r]) => petal(x, y, r, '#ea7f9c')); },
    stripe: () => { field(PAPER); [RED, INK, NAVY, GOLD, TEAL].forEach((f2, i) => slash(170 + i * 110, 70, f2, 46)); },
    wave: () => { field('#cfe6ea'); for (let r = 0; r < 3; r += 1) { for (let i = -1; i < 16; i += 1) { const x = i * 58 + (r % 2) * 29; const y = 74 + r * 32; for (const [q, f2] of [[34, NAVY], [26, PAPER], [18, NAVY], [10, PAPER]]) { g.fillStyle = f2; g.beginPath(); g.arc(x, y, q, Math.PI, 0); g.fill(); } } } },
    check: () => { field(PAPER); g.fillStyle = INK; for (let i = 0; i < 28; i += 1) { for (let j = 0; j < 4; j += 1) { if ((i + j) % 2) { g.fillRect(i * 31, j * 31, 31, 31); } } } },
    /* concrete, cast in lengths, and the same painted white */
    concrete: () => { field('#b9b3ac'); g.fillStyle = '#aaa49f'; g.fillRect(0, 78, DW, 50); g.fillStyle = '#c9c4bc'; g.fillRect(0, 0, DW, 9); lengths('rgba(29,26,43,.6)'); },
    white: () => { field('#efeae0'); g.fillStyle = '#dcd6ca'; g.fillRect(0, 88, DW, 40); g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, DW, 8); lengths('rgba(60,54,66,.55)'); },
    /* THE RAIL: three lengths of one beam, one under the other: new, a
     * summer or two old, and hit. Two ribs to a beam, lit from over it. */
    rail: () => {
      [['#c3c9d1', 1], ['#adb3bd', 0.94], ['#a4a5a8', 0.88]].forEach(([base, k], i) => {
        const y = (i * PH) / 3;
        const h = PH / 3;
        const tone = (a) => { const n = parseInt(base.slice(1), 16); const f = (q) => Math.max(0, Math.min(255, Math.round(((n >> q) & 255) * a * k))); return `rgb(${f(16)},${f(8)},${f(0)})`; };
        [[0, 1, 0.7], [0.06, 0.12, 1.24], [0.18, 0.16, 1.04], [0.34, 0.1, 0.72], [0.44, 0.1, 0.56], [0.54, 0.1, 1.2], [0.64, 0.16, 1], [0.8, 0.12, 0.72], [0.92, 0.08, 0.5]].forEach(([a, b, t]) => { g.fillStyle = tone(t); g.fillRect(0, y + a * h, DW, b * h + 0.5); });
        /* spliced and bolted every four metres */
        for (const x of [DW * 0.25, DW * 0.75]) {
          g.fillStyle = tone(0.5);
          g.fillRect(x, y + 1, 3, h - 2);
          g.fillStyle = INK;
          for (const [a, b] of [[-22, 0.24], [-22, 0.72], [18, 0.24], [18, 0.72], [-2, 0.48]]) {
            g.beginPath();
            g.arc(x + a, y + b * h, 2.6, 0, 7);
            g.fill();
          }
        }
        if (i) {
          for (let q = 0; q < i * 5; q += 1) {
            const x = R(10, DW - 90);
            g.fillStyle = `rgba(${q % 2 ? '120,66,34' : '44,40,52'},${R(0.2, 0.5)})`;
            g.fillRect(x, y + R(0.1, 0.8) * h, R(14, 70), R(1.5, 5));
          }
        }
      });
    },
    belt: () => { for (let i = 0; i < 4; i += 1) { g.fillStyle = belt[i % 2]; g.fillRect((i * DW) / 4, 0, DW / 4 + 1, PH); g.fillStyle = 'rgba(29,26,43,.55)'; g.fillRect((i * DW) / 4 - 1.5, 0, 3, PH); } g.fillStyle = 'rgba(29,26,43,.3)'; g.fillRect(0, 60, DW, 3); g.fillStyle = INK; for (let i = 0; i < 16; i += 1) { for (const y of [22, 102]) { g.beginPath(); g.arc(((i + 0.5) * DW) / 16, y, 3.6, 0, 7); g.fill(); } } },
  };
  function lengths(fill) {
    g.fillStyle = fill;
    for (let x = 0; x < DW; x += DW / 2) {
      g.fillRect(x, 0, 4, PH);
      g.fillRect(x + 46, 14, 9, 5);
      g.fillRect(x - 55, 14, 9, 5);
    }
  }
  const arrows = (dir) => {
    field(RED);
    for (let k = -1; k < 7; k += 1) {
      const x = k * (DW / 6) + 26;
      poly(0, 0, 1, PAPER, [[0, 10], [52, 10], [100, 60], [52, 110], [0, 110], [48, 60]].map(([a, b]) => [dir > 0 ? x + a : x + 100 - a, b]));
    }
  };
  draw.chevR = () => arrows(1);
  draw.chevL = () => arrows(-1);

  let seed = 977;
  function R(lo, hi) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return lo + (seed / 4294967296) * (hi - lo);
  }
  /* a season out of doors: rubber thrown up along the foot, scuffs in the
   * way of the cars, creases, and the hem's own shade */
  const wear = (w, k) => {
    for (let q = 0; q < (w / PW) * 11 * k; q += 1) {
      const x = R(-10, w);
      const l = R(24, 90);
      const h = R(5, 26);
      g.fillStyle = `rgba(48,42,52,${R(0.12, 0.4)})`;
      g.beginPath();
      g.moveTo(x, PH);
      for (let i = 0; i <= 8; i += 1) {
        g.lineTo(x + (l * i) / 8, PH - h * Math.sin((Math.PI * i) / 8) * R(0.4, 1.1));
      }
      g.fill();
    }
    for (let q = 0; q < (w / PW) * 5 * k; q += 1) {
      const x = R(0, w - 90);
      const y = R(30, PH - 14);
      const l = R(20, 90);
      const t = R(-0.12, 0.12);
      g.fillStyle = q % 3 ? 'rgba(250,244,232,.5)' : 'rgba(29,26,43,.6)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y + l * t - 1);
      g.lineTo(x + l * 0.4, y + l * t * 0.4 + R(1.2, 2.6));
      g.fill();
    }
    g.fillStyle = 'rgba(29,26,43,.16)';
    g.fillRect(0, 0, w, 4);
    g.fillRect(0, PH - 8, w, 8);
  };
  /* where cars have been along it: long black smears of tyre at the height
   * of a wheel, thick where they first touched and gone by the end */
  const smears = (n) => {
    for (let q = 0; q < n; q += 1) {
      const x = R(-40, DW - 160);
      const l = R(90, 420);
      const y = R(58, 104);
      const h = R(4, 15);
      g.fillStyle = `rgba(30,27,38,${R(0.3, 0.72)})`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l * 0.2, y - h * 0.6);
      g.lineTo(x + l, y - h * 0.3 + R(-4, 4));
      g.lineTo(x + l * 0.3, y + h * 0.5);
      g.fill();
    }
  };
  LONG.forEach((name, i) => {
    g.save();
    g.translate(0, i * PH);
    g.beginPath();
    g.rect(0, 0, PW * 2, PH);
    g.clip();
    const w = PH * 13.4;
    g.scale((PW * 2) / w, 1);
    draw[name](w);
    wear(w, 0.25);
    g.restore();
  });
  SHORT.forEach((name, i) => {
    g.save();
    g.translate((i % 2) * PW, (LONG.length + Math.floor(i / 2)) * PH);
    g.beginPath();
    g.rect(0, 0, PW, PH);
    g.clip();
    if (name === 'boards') {
      /* the boards that count down to a corner, square, and beside them the
       * plain stuffs */
      ['200', '150', '100'].forEach((t, k) => { g.fillStyle = PAPER; g.fillRect(k * 128, 0, 128, 128); g.fillStyle = RED; g.fillRect(k * 128, 0, 128, 12); g.fillRect(k * 128, 116, 128, 12); g.save(); g.translate(k * 128 + 64, 68); g.scale(1.25, 1); word(t, 0, 0, 62, INK, { max: 96 }); g.restore(); });
      ['#767c88', '#c2bcb4', '#f1ece2'].forEach((f2, k) => { g.fillStyle = f2; g.fillRect(384 + k * (128 / 3), 0, 128 / 3 + 1, 128); });
    } else {
      g.scale(PW / DW, 1);
      draw[name]();
      if (name === 'white' || name === 'concrete') {
        smears(name === 'white' ? 7 : 4);
        wear(DW, 0.7);
      } else if (name !== 'rail') {
        wear(DW, name === 'belt' ? 0.5 : 0.8);
        g.fillStyle = 'rgba(29,26,43,.5)';
        g.fillRect(0, 0, 3.4, PH);
      }
    }
    g.restore();
  });
  return c;
}
