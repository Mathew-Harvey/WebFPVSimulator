/*
 * barriers.js: the printed barriers down both sides of a downhill course,
 * the thing a race through a town is most made of: a white vinyl skin on
 * steel posts from the start to the finish, chevrons round the outside of
 * every corner, padding on what a rider could hit. They are what makes the
 * speed readable from a helmet, because they are close and they are striped.
 *
 * TWO HALVES. planBarriers writes what is solid into the builder (posts and
 * rails, capsules, so a quad that flies into a barrier hits it) and says
 * where each run of vinyl goes; it has no browser in it and the checks run
 * it in Node. drawBarriers draws the vinyl: one mesh a course on one page of
 * prints drawn here in code, so one draw call, whatever its length.
 *
 * The prints are this game's own words and marks. No sponsor's name is on
 * them.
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

import { pointAt, legAt } from './course.js';

const H = 1.02;
const STEP = 2;

/* The prints, in the order they lie on the page. A panel is 4 m by 1 m. */
const PRINTS = ['word', 'sim', 'stripe', 'send', 'brakes', 'petal', 'check', 'bolt', 'chevR', 'chevL', 'finish', 'arrow', 'word2', 'dots', 'wave', 'hold', 'pictA', 'pictB', 'flags', 'line'];
/* Four pictures a panel, for the shops' signs, and the bunting's colours. */
const PICTS = ['fruit', 'fish', 'cup', 'flower', 'bread', 'bowl', 'book', 'bike'];
const FLAGS = 5;
const RUN_TOWN = ['word', 'stripe', 'sim', 'petal', 'send', 'word2', 'wave', 'brakes', 'check', 'sim', 'dots', 'hold'];
const RUN_RIDGE = ['word', 'bolt', 'sim', 'stripe', 'send', 'word2', 'arrow', 'brakes', 'wave', 'sim', 'check', 'hold'];

/*
 * Where the vinyl goes. Returns runs: { pts: [{ x, y, z }], side, print or
 * null for the course's own order }, each point the foot of the barrier.
 */
export function planBarriers(B, course) {
  const town = course.id === 'dhsteps';
  const runs = [];
  const holes = course.legs.filter((l) => l.f && l.f.kind === 'gap').map((l) => {
    const g0 = l.s0 + l.f.at;
    return [g0 - 0.5, g0 + l.f.ramp + l.f.gap + l.f.land + 0.5];
  });
  const drops = course.faces.filter((f) => f.kind !== 'lip' && f.kind !== 'landing').map((f) => [f.s - 0.6, f.s + 1.2]);
  const steps = course.legs.filter((l) => l.f && l.f.kind === 'step').map((l) => [l.s0 + l.f.at - 0.5, l.s0 + l.f.at + l.f.ramp + 1.5]);
  const open = (s) => ![...holes, ...drops, ...steps].some(([a, b]) => s > a && s < b);
  const wants = (leg, side) => {
    if (leg.alley || leg.arcade || leg.hall || leg.slab || leg.forest || leg.rocks) {
      return false;
    }
    if (leg.f && leg.f.kind === 'start') {
      return false;
    }
    if (town) {
      return true;
    }
    /* on the mountain: round the outside of every corner, at the jumps and
     * down the arena, and tape between */
    return Boolean((leg.turn && Math.sign(leg.turn) === side) || leg.f);
  };
  /* side +1 is the left of the line */
  for (const side of [1, -1]) {
    let run = null;
    const end = () => {
      if (run && run.pts.length > 1) {
        runs.push(run);
      }
      run = null;
    };
    for (let s = 5; s <= course.length - 0.5; s += STEP) {
      const leg = legAt(course, s);
      if (!wants(leg, side) || !open(s)) {
        end();
        continue;
      }
      /* where the course opens out, into the finish, the barrier stops and
       * starts again wider: joined up it would cut the corner of the line */
      if (run && Math.abs(leg.half - run.half) > 0.6) {
        end();
      }
      const p = pointAt(course, s, {});
      const off = (leg.half + 0.32) * side;
      const x = p.x + p.hz * off;
      const z = p.z - p.hx * off;
      const out = leg.turn && Math.sign(leg.turn) === side;
      const print = out ? (side > 0 ? 'chevR' : 'chevL') : (leg.f && leg.f.kind === 'finish' && s > course.finishS - 5 && s < course.finishS + 1 ? 'finish' : null);
      if (run && run.print !== print) {
        run.pts.push({ x, y: course.rideLine(s), z });
        end();
      }
      run = run || {
        pts: [], side, print, half: leg.half,
      };
      const y = course.rideLine(s);
      const last = run.pts[run.pts.length - 1];
      run.pts.push({ x, y, z });
      if (last) {
        for (const h of [0.32, 0.94]) {
          B.cap('dhMetal', [last.x, last.y + h, last.z], [x, y + h, z], h > 0.5 ? 0.045 : 0.06, { name: 'barrier', kind: 'wall' });
        }
      }
      if (run.pts.length % 2 === 1) {
        const o = 0.09 * side;
        B.post(town ? 'dhMetal' : 'dhTimberDark', x + p.hz * o, z - p.hx * o, y - 0.5, y + H + 0.04, town ? 0.035 : 0.06, { name: 'barrier post' });
      }
    }
    end();
  }
  return runs;
}

/* ------------------------------------------------------------------ */
/* The page of prints                                                  */
/* ------------------------------------------------------------------ */

const PW = 512;
const PH = 128;
const COLS = 2;

/* A shop's sign, a picture 128 across at x: whatever the pilot reads. */
function pict(g, name, x, INK) {
  const bg = {
    fruit: '#f8f4e8', fish: '#2f5fb0', cup: '#f4c22f', flower: '#f8f4e8', bread: '#2aa88a', bowl: '#e2443c', book: '#f8f4e8', bike: '#f4c22f',
  }[name];
  g.save();
  g.translate(x, 0);
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = INK;
  g.lineWidth = 6;
  g.strokeRect(6, 6, 116, 116);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.lineWidth = 6;
  const P = (fn, fill) => {
    g.beginPath();
    fn();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    g.stroke();
  };
  if (name === 'fruit') {
    P(() => g.arc(50, 74, 26, 0, 7), '#f07a2a');
    P(() => g.arc(82, 80, 21, 0, 7), '#e2443c');
    P(() => { g.moveTo(50, 48); g.quadraticCurveTo(54, 32, 78, 28); g.quadraticCurveTo(76, 46, 50, 48); }, '#4e9a5a');
  } else if (name === 'fish') {
    P(() => { g.moveTo(22, 64); g.quadraticCurveTo(54, 26, 86, 60); g.lineTo(108, 40); g.lineTo(108, 88); g.lineTo(86, 68); g.quadraticCurveTo(54, 102, 22, 64); }, '#f8f4e8');
    g.fillStyle = INK;
    g.beginPath();
    g.arc(42, 60, 5, 0, 7);
    g.fill();
  } else if (name === 'cup') {
    P(() => g.arc(88, 72, 13, -1.4, 1.4));
    P(() => { g.moveTo(32, 54); g.lineTo(88, 54); g.quadraticCurveTo(86, 98, 60, 98); g.quadraticCurveTo(34, 98, 32, 54); }, '#f8f4e8');
    for (const q of [46, 60, 74]) {
      P(() => { g.moveTo(q, 44); g.quadraticCurveTo(q - 8, 36, q, 30); g.quadraticCurveTo(q + 7, 26, q, 20); });
    }
  } else if (name === 'flower') {
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * 6.283;
      P(() => g.arc(64 + 24 * Math.cos(a), 60 + 24 * Math.sin(a), 15, 0, 7), '#f29db4');
    }
    P(() => g.arc(64, 60, 13, 0, 7), '#f4c22f');
  } else if (name === 'bread') {
    P(() => { g.moveTo(26, 92); g.lineTo(26, 62); g.quadraticCurveTo(20, 36, 46, 36); g.lineTo(84, 36); g.quadraticCurveTo(108, 36, 102, 62); g.lineTo(102, 92); g.closePath(); }, '#e6b46a');
    for (const q of [48, 66, 84]) {
      P(() => { g.moveTo(q, 50); g.lineTo(q - 8, 64); });
    }
  } else if (name === 'bowl') {
    P(() => { g.moveTo(24, 64); g.lineTo(104, 64); g.quadraticCurveTo(100, 102, 64, 102); g.quadraticCurveTo(28, 102, 24, 64); }, '#f8f4e8');
    P(() => { g.moveTo(58, 62); g.lineTo(98, 22); g.moveTo(70, 62); g.lineTo(106, 32); });
    P(() => { g.moveTo(34, 56); g.quadraticCurveTo(44, 46, 52, 56); });
  } else if (name === 'book') {
    P(() => { g.moveTo(64, 40); g.quadraticCurveTo(42, 28, 22, 38); g.lineTo(22, 92); g.quadraticCurveTo(42, 82, 64, 94); g.closePath(); }, '#2f5fb0');
    P(() => { g.moveTo(64, 40); g.quadraticCurveTo(86, 28, 106, 38); g.lineTo(106, 92); g.quadraticCurveTo(86, 82, 64, 94); g.closePath(); }, '#e2443c');
  } else {
    P(() => g.arc(36, 82, 19, 0, 7), '#f8f4e8');
    P(() => g.arc(92, 82, 19, 0, 7), '#f8f4e8');
    P(() => { g.moveTo(36, 82); g.lineTo(52, 52); g.lineTo(82, 52); g.lineTo(62, 82); g.lineTo(36, 82); g.moveTo(52, 52); g.lineTo(62, 82); g.moveTo(92, 82); g.lineTo(78, 38); g.lineTo(92, 34); g.moveTo(44, 44); g.lineTo(58, 44); });
  }
  g.restore();
}

function drawPrints(id, K = 1, called = '') {
  const rows = Math.ceil(PRINTS.length / COLS);
  const c = document.createElement('canvas');
  /* K times the size it is laid out at: a rider passes a panel at arm's
   * length, and at one to one its lettering was a blur there */
  c.width = PW * COLS * K;
  c.height = PH * rows * K;
  const g = c.getContext('2d');
  g.scale(K, K);
  const INK = '#1d1a2b';
  const PAPER = '#f8f4e8';
  const RED = '#e2443c';
  const PINK = '#f29db4';
  const GOLD = '#f4c22f';
  const BLUE = '#2f5fb0';
  const MINT = '#2aa88a';
  const town = id === 'dhsteps';
  const A = town ? RED : '#e8632a';
  const Bc = town ? BLUE : '#1f6f63';
  const word = (text, x, y, size, fill, o = {}) => {
    g.font = `italic 900 ${size}px Inter, "Arial Black", Arial, sans-serif`;
    g.textAlign = o.align || 'center';
    g.textBaseline = 'middle';
    if (o.line) {
      g.lineJoin = 'round';
      g.lineWidth = o.lw || 10;
      g.strokeStyle = o.line;
      g.strokeText(text, x, y, o.max || PW - 40);
    }
    g.fillStyle = fill;
    g.fillText(text, x, y, o.max || PW - 40);
  };
  const slash = (x, w, fill, lean = 34) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(x + lean, 0);
    g.lineTo(x + w + lean, 0);
    g.lineTo(x + w - lean, PH);
    g.lineTo(x - lean, PH);
    g.fill();
  };
  const petal = (x, y, r, fill) => {
    g.fillStyle = fill;
    for (let k = 0; k < 5; k += 1) {
      g.save();
      g.translate(x, y);
      g.rotate((k / 5) * Math.PI * 2);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(r * 0.7, -r * 0.4, r * 0.5, -r * 1.05, r * 0.12, -r);
      g.lineTo(0, -r * 0.84);
      g.lineTo(-r * 0.12, -r);
      g.bezierCurveTo(-r * 0.5, -r * 1.05, -r * 0.7, -r * 0.4, 0, 0);
      g.fill();
      g.restore();
    }
    g.fillStyle = GOLD;
    g.beginPath();
    g.arc(x, y, r * 0.17, 0, Math.PI * 2);
    g.fill();
  };
  const bolt = (x, y, s, fill) => {
    g.fillStyle = fill;
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.lineJoin = 'round';
    g.beginPath();
    [[8, -50], [-26, 8], [-4, 8], [-14, 50], [28, -12], [6, -12], [22, -50]].forEach(([a, b], i) => (i ? g.lineTo(x + a * s, y + b * s) : g.moveTo(x + a * s, y + b * s)));
    g.closePath();
    g.stroke();
    g.fill();
  };
  const chevrons = (dir) => {
    g.fillStyle = A;
    g.fillRect(0, 0, PW, PH);
    g.fillStyle = PAPER;
    for (let k = -1; k < 6; k += 1) {
      const x = k * 102.4 + 20;
      g.beginPath();
      const pts = [[0, 10], [38, 10], [80, 64], [38, 118], [0, 118], [42, 64]];
      pts.forEach(([a, b], i) => {
        const px = dir > 0 ? x + a : x + 80 - a;
        if (i) g.lineTo(px, b); else g.moveTo(px, b);
      });
      g.fill();
    }
  };
  const big = called.toUpperCase() || (town ? 'SAKAMICHI' : 'RAIJIN RIDGE');
  const draw = {
    word: () => { slash(-30, 84, A); word(big, PW / 2 + 40, PH / 2 + 4, town ? 78 : 66, INK, { max: PW - 130 }); },
    word2: () => { g.fillStyle = A; g.fillRect(0, 0, PW, PH); word('DOWNHILL', PW / 2, PH / 2 + 4, 84, PAPER); },
    sim: () => { slash(PW - 74, 90, PINK); word('Web', PW / 2 - 118, PH / 2 + 4, 88, INK); word('FPV', PW / 2 + 62, PH / 2 + 4, 88, A); },
    stripe: () => { [A, INK, Bc, GOLD].forEach((f, i) => slash(120 + i * 74, 46, f, 46)); },
    send: () => { slash(-40, 96, GOLD); word('SEND IT', PW / 2 + 36, PH / 2 + 4, 86, Bc); },
    brakes: () => { word('NO BRAKES?', PW / 2, PH / 2 + 4, 72, INK); g.fillStyle = A; g.fillRect(40, 108, PW - 80, 9); },
    petal: () => { petal(76, 64, 46, PINK); petal(256, 70, 52, PINK); petal(438, 60, 44, PINK); petal(166, 36, 20, A); petal(346, 98, 20, A); },
    check: () => { for (let i = 0; i < 16; i += 1) { for (let j = 0; j < 4; j += 1) { if ((i + j) % 2) { g.fillStyle = INK; g.fillRect(i * 32, j * 32, 32, 32); } } } },
    bolt: () => { g.fillStyle = Bc; g.fillRect(0, 0, PW, PH); bolt(80, 64, 0.95, GOLD); bolt(256, 64, 1.05, GOLD); bolt(432, 64, 0.95, GOLD); },
    chevR: () => chevrons(1),
    chevL: () => chevrons(-1),
    finish: () => { for (let i = 0; i < 16; i += 1) { for (let j = 0; j < 4; j += 1) { if ((i + j) % 2) { g.fillStyle = INK; g.fillRect(i * 32, j * 32, 32, 32); } } } g.fillStyle = A; g.fillRect(96, 22, PW - 192, 84); word('FINISH', PW / 2, PH / 2 + 4, 74, PAPER); },
    arrow: () => { g.fillStyle = INK; [60, 210, 360].forEach((x) => { g.beginPath(); [[0, 44], [58, 44], [58, 20], [108, 64], [58, 108], [58, 84], [0, 84]].forEach(([a, b], i) => (i ? g.lineTo(x + a, b) : g.moveTo(x + a, b))); g.fill(); }); },
    dots: () => { for (let i = 0; i < 26; i += 1) { for (let j = 0; j < 7; j += 1) { const r = 9 * (1 - i / 26); g.fillStyle = A; g.beginPath(); g.arc(i * 20 + (j % 2) * 10, j * 20 + 4, Math.max(0.1, r), 0, 7); g.fill(); } } word('FLY', PW - 110, PH / 2 + 4, 88, INK, { line: PAPER, lw: 14 }); },
    wave: () => { for (let r = 0; r < 3; r += 1) { for (let i = -1; i < 10; i += 1) { const x = i * 58 + (r % 2) * 29; const y = 74 + r * 32; for (const [q, f] of [[34, Bc], [26, PAPER], [18, Bc], [10, PAPER]]) { g.fillStyle = f; g.beginPath(); g.arc(x, y, q, Math.PI, 0); g.fill(); } } } },
    hold: () => { g.fillStyle = MINT; g.fillRect(0, 0, PW, PH); word('HOLD THE LINE', PW / 2, PH / 2 + 4, 62, PAPER); },
  };
  draw.pictA = () => PICTS.slice(0, 4).forEach((n, i) => pict(g, n, i * PH, INK));
  draw.pictB = () => PICTS.slice(4).forEach((n, i) => pict(g, n, i * PH, INK));
  draw.flags = () => [A, PAPER, GOLD, Bc, PINK].forEach((f, i) => {
    g.fillStyle = f;
    g.fillRect((i * PW) / FLAGS, 0, PW / FLAGS + 1, PH);
  });
  draw.line = () => { for (let i = 0; i < 16; i += 1) { for (let j = 0; j < 4; j += 1) { if ((i + j) % 2) { g.fillStyle = INK; g.fillRect(i * 32, j * 32, 32, 32); } } } };
  PRINTS.forEach((name, i) => {
    g.save();
    g.translate((i % COLS) * PW, Math.floor(i / COLS) * PH);
    g.beginPath();
    g.rect(0, 0, PW, PH);
    g.clip();
    g.fillStyle = PAPER;
    g.fillRect(0, 0, PW, PH);
    draw[name]();
    if (name === 'pictA' || name === 'pictB' || name === 'flags' || name === 'line') {
      g.restore();
      return;
    }
    /* a season on the hill: mud thrown up along the foot of it, scuffs
     * through the print, creases pulled from the ties, all by the pen */
    let seed = 131 + i * 71;
    const R = (lo, hi) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return lo + (seed / 4294967296) * (hi - lo);
    };
    for (let k = 0; k < 15; k += 1) {
      const x = R(-10, PW);
      const w = R(18, 70);
      const h = R(8, 40);
      g.fillStyle = town ? `rgba(58,48,54,${R(0.2, 0.5)})` : `rgba(104,66,34,${R(0.35, 0.75)})`;
      g.beginPath();
      g.moveTo(x, PH);
      for (let q = 0; q <= 8; q += 1) {
        g.lineTo(x + (w * q) / 8, PH - h * Math.sin((Math.PI * q) / 8) * R(0.45, 1.1));
      }
      g.lineTo(x + w, PH);
      g.fill();
      for (let q = 0; q < 3; q += 1) {
        g.beginPath();
        g.arc(x + R(0, w), PH - h - R(2, 30), R(0.8, 3.2), 0, 7);
        g.fill();
      }
    }
    const spike = (x, y, l, t, w, fill) => {
      const c = Math.cos(t);
      const q = Math.sin(t);
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(x - q * w, y + c * w);
      g.lineTo(x + c * l, y + q * l);
      g.lineTo(x + q * w, y - c * w);
      g.fill();
    };
    for (let k = 0; k < 4; k += 1) {
      const x = R(10, PW - 10);
      const y = R(16, PH - 16);
      const t = R(-0.6, 0.6);
      for (let q = 0; q < 3; q += 1) {
        spike(x + R(-4, 4), y + q * 5, R(10, 46), t, R(0.7, 1.7), k % 3 ? 'rgba(244,236,220,.6)' : 'rgba(29,26,43,.75)');
      }
    }
    for (let x = 16; x < PW; x += 96) {
      for (const t of [R(0.6, 1.3), R(1.8, 2.6)]) {
        spike(x + Math.cos(t) * 7, 9 + Math.sin(t) * 7, R(10, 26), t, 1.3, 'rgba(29,26,43,.55)');
      }
    }
    /* the vinyl's own shade: a hem top and bottom and the eyelets */
    g.fillStyle = 'rgba(29,26,43,.16)';
    g.fillRect(0, 0, PW, 5);
    g.fillRect(0, PH - 9, PW, 9);
    g.fillStyle = INK;
    for (let x = 16; x < PW; x += 96) {
      g.beginPath();
      g.arc(x, 9, 3.4, 0, 7);
      g.fill();
    }
    g.fillStyle = 'rgba(29,26,43,.5)';
    g.fillRect(0, 0, 2.5, PH);
    g.restore();
  });
  return c;
}

/* ------------------------------------------------------------------ */
/* The vinyl                                                           */
/* ------------------------------------------------------------------ */

/* Returns { mesh, dispose() }. `cel`, `worn` and `THREE` are handed in, so this
 * file still loads in Node without either. */
export function drawBarriers(THREE, cel, worn, I, id, low, sharp = 2, called = '') {
  const runs = I.barriers;
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const rows = Math.ceil(PRINTS.length / COLS);
  const order = id === 'dhsteps' ? RUN_TOWN : RUN_RIDGE;
  const cut = low ? 1 : 4;
  let panel = 0;
  const push = (x, y, z, nx, nz, u, v) => {
    pos.push(x, y, z);
    nor.push(nx, 0.06, nz);
    uv.push(u, v);
    return pos.length / 3 - 1;
  };
  for (const run of runs) {
    /* seen from the course the print has to read left to right: down the
     * course on its left side, up it on its right */
    const P = run.side > 0 ? run.pts : run.pts.slice().reverse();
    let along = 0;
    for (let i = 0; i + 1 < P.length; i += 1) {
      const a = P[i];
      const b = P[i + 1];
      const L = Math.sqrt((b.x - a.x) ** 2 + (b.z - a.z) ** 2) || 1;
      const tx = (b.x - a.x) / L;
      const tz = (b.z - a.z) / L;
      /* toward the course: the run's own right hand, whichever side it is */
      const nx = -tz;
      const nz = tx;
      const half = i % 2;
      if (half === 0 && i > 0) {
        panel += 1;
      }
      /* half a panel left at a run's end is half a word: it gets a pattern */
      const stub = half === 0 && i + 2 >= P.length;
      const name = run.print || (stub ? 'check' : order[panel % order.length]);
      const k = PRINTS.indexOf(name);
      const u0 = (k % COLS) / COLS;
      const v1 = 1 - Math.floor(k / COLS) / rows;
      const v0 = v1 - 1 / rows;
      let was = null;
      for (let q = 0; q <= cut; q += 1) {
        const t = q / cut;
        /* the vinyl hangs from its ties: a slow buckle along it, more at
         * its middle than at its ends, none on Low */
        const w = low ? 0 : 0.035 * Math.sin((along + t * L) * 2.9 + run.side) * Math.sin(Math.PI * t) + 0.012 * Math.sin((along + t * L) * 7.1);
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        const y = a.y + (b.y - a.y) * t;
        const slope = low ? 0 : 0.1 * Math.cos((along + t * L) * 2.9 + run.side);
        const u = u0 + ((half + t) / 2 / COLS) * 0.996 + 0.001;
        const n = [nx + tx * slope, nz + tz * slope];
        const top = push(x + nx * 0.07, y + H, z + nz * 0.07, n[0], n[1], u, v1 - 0.002);
        const mid = push(x + nx * (0.075 + w), y + H * 0.5, z + nz * (0.075 + w), n[0], n[1], u, (v0 + v1) / 2);
        const low1 = push(x + nx * 0.07, y + 0.04, z + nz * 0.07, n[0], n[1], u, v0 + 0.002);
        if (was) {
          const [t0, m0, l0] = was;
          idx.push(t0, m0, top, top, m0, mid, m0, l0, mid, mid, l0, low1);
        }
        was = [top, mid, low1];
      }
      along += L;
    }
    panel += 1;
  }
  /* THE SIGNS AND BOARDS: one quad each, a hair off what they hang on. */
  for (const q of I.prints) {
    let c = q.c;
    let fx;
    let fz;
    if (q.f) {
      [fx, fz] = q.f.n === 'x' ? [q.f.sign, 0] : [0, q.f.sign];
      c = q.f.n === 'x' ? [q.f.at, q.u] : [q.u, q.f.at];
    } else {
      [fx, fz] = q.face;
    }
    const pk = PICTS.indexOf(q.print);
    const k = PRINTS.indexOf(pk >= 0 ? (pk < 4 ? 'pictA' : 'pictB') : q.print);
    let u0 = (k % COLS) / COLS;
    let u1 = u0 + 1 / COLS;
    if (pk >= 0) {
      u0 += (pk % 4) / 4 / COLS;
      u1 = u0 + 1 / 4 / COLS;
    }
    const v1 = 1 - Math.floor(k / COLS) / rows;
    const v0 = v1 - 1 / rows;
    const x = c[0] + fx * q.d;
    const z = c[1] + fz * q.d;
    /* the reader's right, looking at the face */
    const rx = fz;
    const rz = -fx;
    const w = q.w / 2;
    const h = q.h / 2;
    if (q.flat) {
      /* painted on the ground, its top edge away from the reader */
      const k4 = [[-w, 1, u0, v0], [w, 1, u1, v0], [w, -1, u1, v1], [-w, -1, u0, v1]].map(([a, f, u, v]) => {
        const at = push(x + rx * a + fx * h * f, q.y, z + rz * a + fz * h * f, 0, 0, u, v);
        nor[at * 3 + 1] = 1;
        return at;
      });
      idx.push(k4[0], k4[1], k4[2], k4[0], k4[2], k4[3]);
      continue;
    }
    const a = push(x - rx * w, q.y - h, z - rz * w, fx, fz, u0 + 0.0008, v0 + 0.0008);
    const b = push(x + rx * w, q.y - h, z + rz * w, fx, fz, u1 - 0.0008, v0 + 0.0008);
    const d = push(x + rx * w, q.y + h, z + rz * w, fx, fz, u1 - 0.0008, v1 - 0.0008);
    const e = push(x - rx * w, q.y + h, z - rz * w, fx, fz, u0 + 0.0008, v1 - 0.0008);
    idx.push(a, b, d, a, d, e);
  }
  /* THE BUNTING: a pennant every half metre along a sagging string. */
  {
    const k = PRINTS.indexOf('flags');
    const v = 1 - (Math.floor(k / COLS) + 0.5) / rows;
    let n = 0;
    for (const s of I.bunting) {
      const dx = s.b[0] - s.a[0];
      const dz = s.b[2] - s.a[2];
      const L = Math.sqrt(dx * dx + dz * dz);
      const count = Math.floor(L / (low ? 1.1 : 0.55));
      const at = (t) => [s.a[0] + dx * t, s.a[1] + (s.b[1] - s.a[1]) * t - s.sag * 4 * t * (1 - t), s.a[2] + dz * t];
      for (let i = 0; i < count; i += 1) {
        const p = at((i + 0.12) / count);
        const q = at((i + 0.88) / count);
        const m = at((i + 0.5) / count);
        const u = (k % COLS) / COLS + ((n % FLAGS) + 0.5) / FLAGS / COLS;
        const nx = -dz / L;
        const nz = dx / L;
        /* each turned a little by the wind */
        const sway = 0.12 * Math.sin(n * 1.7);
        const a = push(p[0], p[1], p[2], nx, nz, u, v);
        const b = push(q[0], q[1], q[2], nx, nz, u, v);
        const c = push(m[0] + nx * sway, m[1] - 0.42, m[2] + nz * sway, nx, nz, u, v);
        idx.push(a, c, b);
        n += 1;
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const tex = new THREE.CanvasTexture(drawPrints(id, low ? 1 : sharp, called));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 1 : 8;
  const mat = cel({
    color: 0xffffff, map: tex, bands: 2, tint: 0x6c6690, side: THREE.DoubleSide, cache: false,
  });
  /* the back of the vinyl is its cloth, with the print showing through a
   * little, so nobody reads a word backwards */
  const wasHook = mat.onBeforeCompile;
  const user = wasHook && 'comicUser' in wasHook ? wasHook.comicUser : wasHook;
  mat.onBeforeCompile = function dhVinyl(shader, r) {
    if (user) {
      user.call(this, shader, r);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  if ( ! gl_FrontFacing ) diffuseColor.rgb = mix( vec3( 0.56, 0.54, 0.6 ), diffuseColor.rgb, 0.12 );`);
  };
  mat.customProgramCacheKey = () => 'dhVinyl';
  /* folds down it */
  const unworn = low ? null : worn(mat, 'cloth', 0.55);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'barriers';
  mesh.castShadow = !low;
  mesh.receiveShadow = true;
  return {
    mesh,
    triangles: idx.length / 3,
    dispose() {
      g.dispose();
      tex.dispose();
      mat.dispose();
      if (unworn) {
        unworn();
      }
      mesh.removeFromParent();
    },
  };
}
