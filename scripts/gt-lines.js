/*
 * gt-lines.js: learns the quickest way round each surveyed circuit, as a
 * driver does: moves the line a little somewhere, keeps it if the lap is
 * quicker, and does that a few hundred thousand times. What it finds is
 * written to src/maps/gtring/lines.js, metres right of the road's middle
 * every so many metres, and ../src/maps/gtring/course.js reads it.
 *
 *   node scripts/gt-lines.js                 every circuit, 90 s each
 *   node scripts/gt-lines.js gtparco 60      one of them, for so long
 *   node scripts/gt-lines.js gteifel 45 14800 15180    or a length of it
 *
 * The line course.js finds for itself bends least all the way round, which
 * is two or three seconds a lap off: it will not give a corner away for the
 * straight after it, and in a hairpin whose inside is nearly a point it
 * turned round on the spot. Run this again whenever a road is measured
 * again: a line for a road of another length is not used.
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
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GT3_CARS } from '../src/car/specs-gt3.js';
import { pushAt } from '../src/game/gt/line.js';
import { CIRCUITS } from '../src/maps/gtring/circuits.js';
import { leanAt, pick, pressed, ring } from '../src/maps/gtring/course.js';
import { EVERY, LINES } from '../src/maps/gtring/lines.js';

const here = fileURLToPath(import.meta.url);
const G = 9.81;
const TOP = 92;
/* how quickly a car is thrown from one lock to the other, as line.js has it */
const SWAP = 24;

/* `from` and `to`, metres round the lap: only that much of it is learnt again,
 * and the rest is left as it was to the last centimetre. */
async function learn(id, seconds, from1, to1) {
  const C = CIRCUITS[id];
  pick(id, (await C.real()).default);
  const R = ring();
  const { n } = R;
  const s = GT3_CARS.shiden;
  const mu = Math.min(s.gripF, s.gripR) * 0.87;
  const down = (0.61 * (s.downF + s.downR)) / s.mass;
  const drag = (0.61 * s.cda) / s.mass;
  /* the engine, a table by the metre a second */
  const push = Float64Array.from({ length: TOP + 2 }, (q, v) => (pushAt(s, Math.max(8, v)) * 0.92) / s.mass);
  const lim = R.half.map((h) => h - C.room);
  const D = Float64Array.from(R.lineD);
  const X = new Float64Array(n);
  const Z = new Float64Array(n);
  const HX = new Float64Array(n);
  const HZ = new Float64Array(n);
  const K = new Float64Array(n);
  const M = new Float64Array(n);
  const V = new Float64Array(n);
  const DS = new Float64Array(n);
  const climb = Float64Array.from({ length: n }, (q, i) => (G * (R.y[(i + 2) % n] - R.y[(i + n - 2) % n])) / (4 * R.step));
  const crest = Float64Array.from({ length: n }, (q, i) => (climb[(i + 3) % n] - climb[(i + n - 3) % n]) / (6 * R.step * G));
  const w = (i) => ((i % n) + n) % n;
  const place = (a, b) => {
    for (let q = a; q <= b; q += 1) {
      const i = w(q);
      X[i] = R.x[i] - R.hz[i] * D[i];
      Z[i] = R.z[i] + R.hx[i] * D[i];
    }
    for (let q = a - 3; q <= b + 3; q += 1) {
      const i = w(q);
      const dx = X[w(q + 3)] - X[w(q - 3)];
      const dz = Z[w(q + 3)] - Z[w(q - 3)];
      const l = Math.hypot(dx, dz);
      HX[i] = dx / l;
      HZ[i] = dz / l;
      DS[i] = Math.hypot(X[w(q + 1)] - X[i], Z[w(q + 1)] - Z[i]);
    }
    for (let q = a - 6; q <= b + 6; q += 1) {
      const p = w(q - 3);
      const e = w(q + 3);
      K[w(q)] = (HX[p] * HZ[e] - HZ[p] * HX[e]) / Math.hypot(X[e] - X[p], Z[e] - Z[p]);
    }
    for (let q = a - 10; q <= b + 10; q += 1) {
      const i = w(q);
      const k = Math.abs(K[i]);
      const lean = Math.sign(K[i]) * leanAt(R, i, D[i]);
      const left = k - mu * pressed(R, i, D[i]) * (down + crest[i]);
      const v = left > 1e-6 ? Math.sqrt(((mu * pressed(R, i, D[i]) + lean) * G) / left) : TOP;
      const turn = Math.abs(K[w(q + 4)] - K[w(q - 4)]) / (8 * R.step);
      M[i] = Math.min(TOP, v, Math.cbrt(SWAP / Math.max(1e-6, turn)));
    }
  };
  const spare = (i, v) => {
    const a = mu * pressed(R, i, D[i]) * Math.max(2, G + (down + crest[i]) * v * v);
    const y = Math.min(a, v * v * Math.abs(K[i]));
    return Math.sqrt(a * a - y * y);
  };
  const B = new Float64Array(n);
  /* the seconds from a to b, the speeds at both ends as they were */
  const run = (a, b, into) => {
    B[w(b)] = Math.min(M[w(b)], V[w(b)] || TOP);
    for (let q = b; q > a; q -= 1) {
      const i = w(q - 1);
      const v = B[w(q)];
      B[i] = Math.min(M[i], Math.sqrt(v * v + 2 * (Math.min(spare(i, v) * 0.86, s.brake / s.tyreR / s.mass) + drag * v * v + climb[i]) * DS[i]));
    }
    let v = Math.min(B[w(a)], V[w(a)] || TOP);
    let t = 0;
    for (let q = a; q < b; q += 1) {
      const i = w(q);
      if (into) {
        into[i] = v;
      }
      const f = push[Math.floor(v)] + (push[Math.floor(v) + 1] - push[Math.floor(v)]) * (v % 1);
      const e = Math.min(B[w(q + 1)], Math.sqrt(Math.max(25, v * v + 2 * (Math.min(f, spare(i, v) * 0.62) - drag * v * v - climb[i]) * DS[i])));
      t += (2 * DS[i]) / (v + e);
      v = e;
    }
    return t;
  };
  const lap = () => {
    const from = Math.round(R.startS / R.step);
    V.fill(0);
    run(from, from + n, V);
    run(from, from + n, V);
    return run(from, from + n, V);
  };
  place(0, n - 1);
  const was = lap();
  let r = 1;
  const rnd = () => {
    r = (r * 16807) % 2147483647;
    return r / 2147483647;
  };
  const BACK = Math.round(500 / R.step);
  const ON = Math.round(1100 / R.step);
  const old = new Float64Array(400);
  const end = Date.now() + seconds * 1000;
  let kept = 0;
  for (let q = 0; q % 256 || Date.now() < end; q += 1) {
    const wide = Math.floor(6 * 2 ** (rnd() * 4.4));
    const c = to1 ? Math.floor((from1 + rnd() * (to1 - from1)) / R.step) : Math.floor(rnd() * n);
    const by = (rnd() - 0.5) * (wide > 40 ? 2.4 : 0.9) * (rnd() < 0.5 ? 0.2 : 1);
    const a = c - wide;
    const b = c + wide;
    /* a move that reaches past what is written down again would be cut off
     * there, which is a step in the line and a bend nobody can see */
    if (to1 && (a * R.step < from1 - 52 || b * R.step > to1 + 52)) {
      continue;
    }
    const t = run(a - BACK, b + ON);
    for (let k = a; k <= b; k += 1) {
      const i = w(k);
      const u = (k - c) / wide;
      old[k - a] = D[i];
      D[i] = Math.max(-lim[i], Math.min(lim[i], D[i] + by * (1 - u * u) * (1 - u * u)));
    }
    place(a, b);
    if (run(a - BACK, b + ON) < t - 1e-5) {
      kept += 1;
      run(a - BACK, b + ON, V);
      if (kept % 300 === 0) {
        lap();
      }
    } else {
      for (let k = a; k <= b; k += 1) {
        D[w(k)] = old[k - a];
      }
      place(a, b);
    }
  }
  const now = lap();
  /* every EVERY metres, in centimetres, each as the step from the last */
  const m = Math.round(R.length / EVERY);
  let last = 0;
  let was1 = 0;
  const kept1 = to1 && LINES[id].d.split(' ').map((v) => {
    was1 += Number(v);
    return was1;
  });
  const text = Array.from({ length: m }, (q, j) => {
    const u = (j * n) / m;
    const i = Math.floor(u);
    const mine = !to1 || (j * EVERY > from1 - 60 && j * EVERY < to1 + 60);
    const v = mine ? Math.round((D[i] + (D[w(i + 1)] - D[i]) * (u - i)) * 100) : kept1[j];
    const d = v - last;
    last = v;
    return d;
  }).join(' ');
  return {
    length: Math.round(R.length), text, was, now, kept,
  };
}

const [, , one, long, from, to] = process.argv;
if (one === '--child') {
  console.log(JSON.stringify(await learn(long, Number(process.argv[4]), Number(process.argv[5]), Number(process.argv[6]))));
} else {
  const ids = one ? one.split(',') : Object.keys(CIRCUITS).filter((id) => id.startsWith('gt') && CIRCUITS[id].real);
  const out = { ...LINES };
  const go = ids.slice();
  const work = async () => {
    while (go.length) {
      const id = go.shift();
      const said = await new Promise((done) => {
        const p = spawn(process.execPath, [here, '--child', id, long || '90', from || '0', to || '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
        let t = '';
        p.stdout.on('data', (d) => {
          t += d;
        });
        p.on('close', () => done(JSON.parse(t)));
      });
      out[id] = { length: said.length, d: said.text };
      console.log(`${id}: ${said.was.toFixed(2)} s, then ${said.now.toFixed(2)}, ${said.kept} moves kept, ${said.text.length} letters`);
    }
  };
  await Promise.all([work(), work(), work()]);
  const licence = readFileSync(here, 'utf8').split('\n').slice(17, 32).join('\n');
  writeFileSync(new URL('../src/maps/gtring/lines.js', import.meta.url), `/*\n * The quickest way round each surveyed circuit: scripts/gt-lines.js writes\n * this. Run it again and do not edit it. For each, the length of the road it\n * was learnt on, metres, and how far right of its middle the line runs every\n * EVERY metres, centimetres, each as the step from the one before.\n *\n${licence}\n\nexport const EVERY = ${EVERY};\nexport const LINES = {\n${Object.keys(out).sort().map((id) => `  ${id}: {\n    length: ${out[id].length},\n    d: '${out[id].d}',\n  },`).join('\n')}\n};\n`);
}
