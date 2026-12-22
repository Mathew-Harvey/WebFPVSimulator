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
const PRINTS = ['word', 'sim', 'stripe', 'send', 'brakes', 'petal', 'check', 'bolt', 'chevR', 'chevL', 'finish', 'arrow', 'word2', 'dots', 'wave', 'hold'];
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
    if (leg.alley || leg.arcade || leg.slab || leg.forest || leg.rocks) {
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

function drawPrints(id) {
  const rows = Math.ceil(PRINTS.length / COLS);
  const c = document.createElement('canvas');
  c.width = PW * COLS;
  c.height = PH * rows;
  const g = c.getContext('2d');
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
  const big = town ? 'SAKAMICHI' : 'RAIJIN RIDGE';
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
  PRINTS.forEach((name, i) => {
    g.save();
    g.translate((i % COLS) * PW, Math.floor(i / COLS) * PH);
    g.beginPath();
    g.rect(0, 0, PW, PH);
    g.clip();
    g.fillStyle = PAPER;
    g.fillRect(0, 0, PW, PH);
    draw[name]();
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

/* Returns { mesh, dispose() }. `cel` and `THREE` are handed in, so this
 * file still loads in Node without either. */
export function drawBarriers(THREE, cel, runs, id, low) {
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
      const name = run.print || order[panel % order.length];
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
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const tex = new THREE.CanvasTexture(drawPrints(id));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = low ? 1 : 4;
  const mat = cel({
    color: 0xffffff, map: tex, bands: 2, tint: 0x6c6690, side: THREE.DoubleSide, cache: false,
  });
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
      mesh.removeFromParent();
    },
  };
}
