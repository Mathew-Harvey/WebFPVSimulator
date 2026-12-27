/*
 * motor-voice-check.js: the motors are heard at every speed the plant turns
 * them, and they are never shrill about it.
 *
 * WHY THIS EXISTS. The motor voice was drawn for a plant that turned its
 * motors at 900 to 9,000 RPM. The plant was later refitted to a real 5 inch
 * motor, 9,000 in a hover and 26,000 flat out, and nothing told the sound:
 * the tone went up to 1,300 Hz over a lowpass capped at 430, so the motors
 * faded by 26 dB from a hover to full throttle and a punch was silent but for
 * the wind (2026-12-27, out of bug-1f1da08e, "sound not working except for
 * bumping sound"). scripts/audio-probe.js could not see it, because the RPM
 * it fed in was typed by hand from the old plant. So nothing here types an
 * RPM: the real module is flown first, and what it turned is what is heard.
 *
 *   the plant    dist/sim.wasm in Node: the throttle shut in the air, a hover
 *                at true weight and at the weight the game is flown at, a
 *                straight, a turn, and full throttle. MOTOR_VOICE.fullRpm is
 *                where that full throttle is.
 *   the pitch    the real update() against stubbed params: the mean of the
 *                four tones is the mean of the four motors exactly, a motor
 *                that has stopped does not drag the rest down, and the
 *                lowpass is over the tone at every speed, which is the thing
 *                that was broken.
 *   the level    the real graph rendered offline in Chromium, motors alone,
 *                weighted as an ear is: up the whole range more throttle is
 *                never quieter, full throttle is over a hover but not by so
 *                much that it shouts, and a small speaker keeps it too.
 *   the tone     nothing shrill: next to nothing over 1 kHz at any speed, and
 *                the middle of the sound stays low. The owner has turned down
 *                a scream (round 11) and "a little bit too high pitch"
 *                (2026-10-17), so a fix that only turned the top up would be
 *                wrong, and this is what says so.
 *   the flight   that same flight's own RPM and airspeed through the same
 *                graph: the punch is not quieter than the hover before it.
 *
 * An FFT cannot say whether it is pleasant. A person has to listen.
 *
 * Usage: node scripts/motor-voice-check.js [--root=PATH]. About ten seconds.
 * --root points it at another checkout, the Steam game's game/ for one. Exit
 * code is the number of failures.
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

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const rootArg = process.argv.find((a) => a.startsWith('--root='));
const ROOT = rootArg ? resolve(rootArg.slice(7)) : HERE;
const from = (p) => import(pathToFileURL(join(ROOT, p)).href);

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  passed += ok ? 1 : 0;
  failed += ok ? 0 : 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

/* ---------------- the plant ---------------- */

const { makeRig, V, linePath, rampPath, circlePath } = await from('scripts/lib/flightrig.js');
const { airframeById } = await from('configs/airframes.js');
const { MotorAudio, MOTOR_VOICE = {} } = await from('src/render/audio.js');
const wasmBytes = readFileSync(join(ROOT, 'dist/sim.wasm'));
const diffText = readFileSync(join(ROOT, 'configs/betaflight-default.diff'), 'utf8');

/* One flight, its four motors and its airspeed written down every 16 ms, and
 * where each part of it began. */
async function flight(gravity) {
  const rig = await makeRig({ wasmBytes, diffText, cell: 4.2 });
  if (rig.sim.e.sim_set_gravity(gravity) !== 0) {
    throw new Error(`the module refused a gravity of ${gravity}`);
  }
  const rows = [];
  const parts = {};
  let open = null;
  const part = (name) => {
    const t = rig.simMs() / 1000;
    if (open) {
      parts[open].to = t;
    }
    open = name;
    if (name) {
      parts[name] = { from: t, to: t };
    }
  };
  const grab = () => {
    if (rig.simMs() % 16 === 0) {
      const s = rig.state();
      rows.push([rig.simMs() / 1000, Math.abs(s[14]), Math.abs(s[15]), Math.abs(s[16]), Math.abs(s[17]), Math.hypot(s[4], s[5], s[6])]);
    }
  };
  const fly = (path) => rig.fly(path, { hover: 0.27 * Math.sqrt(gravity), heading: 0, watch: grab });
  const hold = (ms, throttle) => {
    for (let i = 0; i < ms; i += 1) {
      rig.hold(1, 0, 0, 0, throttle);
      grab();
    }
  };
  const here = () => rig.craft().p;
  part('lift');
  fly(linePath(here(), V(0, 4, 0), 1.4));
  part('hover');
  fly(linePath(V(0, 4, 0), V(0, 4, 0), 1.8));
  part('straight');
  fly(rampPath(here(), V(0, 4, 40), 3.0, 20));
  part('turn');
  fly(circlePath(V(14, 4, 40), V(-1, 0, 0), V(0, 0, 1), 14, 5, 0, 0.5));
  part('level');
  fly(linePath(here(), V(28, 6, 12), 2.6));
  fly(linePath(V(28, 6, 12), V(28, 6, 12), 1.2));
  part('punch');
  hold(1200, 1);
  part('chop');
  hold(1100, 0);
  part(null);
  const mean = (name, skip) => {
    const own = rows.filter((r) => r[0] >= parts[name].from + skip && r[0] < parts[name].to);
    return own.reduce((s, r) => s + (r[1] + r[2] + r[3] + r[4]) / 4, 0) / own.length;
  };
  return { rows, parts, mean, secs: rows[rows.length - 1][0] };
}

const flown = await flight(airframeById('5inch').gravityBase);
const light = await flight(1);
const HOVER = Math.round(flown.mean('hover', 0.5));
const LIGHT = Math.round(light.mean('hover', 0.5));
const IDLE = Math.round(flown.mean('chop', 0.5));
const FULL = Math.round(flown.mean('punch', 0.4));
console.log(`the plant: ${IDLE} RPM with the throttle shut in the air, ${LIGHT} hovering at 1 g, ${HOVER} hovering as flown, ${FULL} flat out`);
check('the plant turned its motors through a flight', IDLE > 500 && LIGHT > IDLE && HOVER > LIGHT && FULL > HOVER);
check('the voice tops out where the plant does, within a tenth',
  Math.abs((MOTOR_VOICE.fullRpm ?? 9000) / FULL - 1) < 0.1, `${MOTOR_VOICE.fullRpm ?? 'not said, 9000'} against ${FULL}`);

/* ---------------- the pitch ---------------- */

/* The real update() with somewhere to write its targets down. */
function targets(rpm) {
  const a = new MotorAudio();
  const seen = { tone: [], corner: [], gain: [] };
  const param = (to, m) => ({ value: 0, setTargetAtTime: (v) => { if (to) { to[m] = v; } } });
  a.ctx = { state: 'running', currentTime: 1 };
  a.enabled = true;
  a.master = { gain: param() };
  a.noiseGain = { gain: param() };
  a.music = { tick() {}, pause() {} };
  a.motors = [0, 1, 2, 3].map((m) => ({
    osc: { frequency: param(seen.tone, m) },
    lp1: { frequency: param(seen.corner, m) },
    gain: { gain: param(seen.gain, m) },
  }));
  a.update(rpm, 0, 1);
  return seen;
}
const per = MOTOR_VOICE.tonesPerTurn ?? 3;
const avg = (list) => list.reduce((s, v) => s + v, 0) / list.length;
{
  const apart = [FULL * 0.5, FULL * 0.62, FULL * 0.41, FULL * 0.55];
  const want = (avg(apart) / 60) * per;
  const got = avg(targets(apart).tone);
  check('four motors a long way apart: the mean tone is the mean motor, exactly', Math.abs(got / want - 1) < 1e-9, `${got.toFixed(2)} Hz for ${want.toFixed(2)}`);
  const one = targets([HOVER, HOVER, HOVER, HOVER]).tone[0];
  const two = targets([HOVER * 2, HOVER * 2, HOVER * 2, HOVER * 2]).tone[0];
  check('twice the RPM is an octave', Math.abs(two / one - 2) < 1e-9, `${one.toFixed(1)} to ${two.toFixed(1)} Hz`);
  const stopped = targets([HOVER, HOVER, 0, HOVER]);
  check('a stopped motor is silent and does not pull the others down', stopped.gain[2] === 0
    && Math.abs(stopped.tone[0] / one - 1) < 1e-9, `${stopped.tone[0].toFixed(1)} Hz beside it`);
  let worst = Infinity;
  let at = 0;
  for (let rpm = 600; rpm <= FULL * 1.1; rpm += 200) {
    const s = targets([rpm, rpm, rpm, rpm]);
    if (s.corner[0] / s.tone[0] < worst) {
      worst = s.corner[0] / s.tone[0];
      at = rpm;
    }
  }
  check('the lowpass is over the tone at every speed', worst > 1.1, `at the closest ${worst.toFixed(2)} times it, at ${at} RPM`);
}

/* ---------------- the level and the tone ---------------- */

/* In the page: the graph rendered offline, and a spectrum of what came out.
 * 24 kHz is plenty: nothing here is asked about over 8 kHz. */
const LIB = `
const RATE = 24000, N = 4096;
const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(-2 * Math.PI * i / N));
const SIN = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(-2 * Math.PI * i / N));
const WIN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
function fft(re, im) {
  for (let i = 1, j = 0; i < N; i += 1) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let L = 2; L <= N; L <<= 1) {
    const st = N / L, h = L >> 1;
    for (let i = 0; i < N; i += L) for (let k = 0; k < h; k += 1) {
      const c = COS[k * st], s = SIN[k * st], a = i + k, b = a + h;
      const tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
}
/* A weighting: how loud an ear finds each pitch at the level a game is played. */
const ear = (f) => { const q = f * f; const r = (12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); return (r * 1.2589) ** 2; };
/* A laptop: 12 dB an octave away under 350 Hz. */
const laptop = (f) => 1 / (1 + (350 / f) ** 4);
const db = (p) => 10 * Math.log10(p + 1e-20);
function heard(ch, from, to) {
  const P = new Float64Array(N / 2); let frames = 0;
  for (const x of ch) for (let o = Math.round(from * RATE); o + N <= Math.round(to * RATE); o += N / 2) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i += 1) re[i] = x[o + i] * WIN[i];
    fft(re, im);
    for (let i = 0; i < N / 2; i += 1) P[i] += re[i] * re[i] + im[i] * im[i];
    frames += 1;
  }
  let raw = 0, a = 0, small = 0, mid = 0, over = 0;
  for (let i = 1; i < N / 2; i += 1) {
    const f = i * RATE / N, p = P[i] * 2 / (N * N * 0.375) / frames, w = p * ear(f);
    raw += p; a += w; small += w * laptop(f); mid += f * w; if (f >= 1000) over += w;
  }
  let peak = 0;
  for (const x of ch) for (let i = Math.round(from * RATE); i < Math.round(to * RATE); i += 1) peak = Math.max(peak, Math.abs(x[i]));
  return { raw: db(raw), ear: db(a), small: db(small), mid: mid / (a + 1e-20), over: db(over) - db(a), peak: 20 * Math.log10(peak + 1e-10) };
}
window.__hear = async (rows, secs, spans) => {
  const { MotorAudio } = await import('/src/render/audio.js');
  const ctx = new OfflineAudioContext(2, Math.round(secs * RATE), RATE);
  const a = new MotorAudio();
  a.attach(ctx);
  a.setLevel(0.6);
  a.setMix({ motors: 0.5, wind: 0, music: 0.5 });
  a.enabled = true;
  const rpm = [0, 0, 0, 0];
  for (const r of rows) { for (let m = 0; m < 4; m += 1) rpm[m] = r[m + 1]; a.update(rpm, r[5], r[0]); }
  const buf = await ctx.startRendering();
  const ch = [buf.getChannelData(0), buf.getChannelData(1)];
  return spans.map(([from, to]) => heard(ch, from, to));
};`;

const { openPage } = await from('tests/lib/page.js');
const page = await openPage({ root: ROOT, width: 200, height: 200, url: '/scripts/audio-probe.html' });
const ev = async (expression) => {
  const res = await page.cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, page.sessionId);
  if (res.exceptionDetails) {
    throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 900));
  }
  return res.result.value;
};
try {
  await ev(`(() => {${LIB}})()`);
  /* Four motors as far apart as a hover has them. */
  const steady = async (rpm) => {
    const rows = [];
    for (let t = 0; t < 1.8; t += 0.016) {
      rows.push([t, rpm, rpm * 0.9935, rpm * 1.0082, rpm * 0.9971, 0]);
    }
    return (await ev(`window.__hear(${JSON.stringify(rows)}, 1.8, [[0.6, 1.8]])`))[0];
  };
  const range = [IDLE, (IDLE + LIGHT) / 2, LIGHT, HOVER];
  for (let i = 1; i <= 5; i += 1) {
    range.push(HOVER + ((FULL - HOVER) * i) / 5);
  }
  const at = [];
  for (const rpm of range) {
    at.push({ rpm: Math.round(rpm), ...(await steady(rpm)) });
  }
  console.log('motors alone, default levels:');
  for (const p of at) {
    console.log(`  ${String(p.rpm).padStart(6)} RPM  to an ear ${p.ear.toFixed(1)}  on a laptop ${p.small.toFixed(1)}  raw ${p.raw.toFixed(1)} dBFS  middle ${p.mid.toFixed(0)} Hz  over 1 kHz ${p.over.toFixed(0)} dB`);
  }
  const hover = at[3];
  const full = at[at.length - 1];
  let drop = 0;
  let where = '';
  for (let i = 1; i < at.length; i += 1) {
    for (const k of ['ear', 'small']) {
      if (at[i - 1][k] - at[i][k] > drop) {
        drop = at[i - 1][k] - at[i][k];
        where = `, ${k} from ${at[i - 1].rpm} to ${at[i].rpm} RPM`;
      }
    }
  }
  check('more throttle is never quieter, to an ear or on a laptop', drop < 0.5, `worst step down ${drop.toFixed(1)} dB${where}`);
  check('full throttle is over a hover, by 1.5 to 6 dB', full.ear - hover.ear > 1.5 && full.ear - hover.ear < 6, `${(full.ear - hover.ear).toFixed(1)} dB`);
  check('a chopped throttle is well under a hover', hover.ear - at[0].ear > 5, `${(hover.ear - at[0].ear).toFixed(1)} dB`);
  const shrill = at.reduce((w, p) => (p.over > w.over ? p : w));
  check('next to nothing over 1 kHz at any speed', shrill.over < -10, `at the most ${shrill.over.toFixed(1)} dB of the whole, at ${shrill.rpm} RPM`);
  const high = at.reduce((w, p) => (p.mid > w.mid ? p : w));
  check('the middle of the sound stays under 650 Hz', high.mid < 650, `at the most ${high.mid.toFixed(0)} Hz, at ${high.rpm} RPM`);
  check('nowhere near clipping', Math.max(...at.map((p) => p.peak)) < -9, `peak ${Math.max(...at.map((p) => p.peak)).toFixed(1)} dBFS`);

  const span = (name, skip) => [flown.parts[name].from + skip, flown.parts[name].to];
  const [inHover, inTurn, inPunch] = await ev(`window.__hear(${JSON.stringify(flown.rows)}, ${flown.secs}, ${JSON.stringify([span('hover', 0.4), span('turn', 0.2), span('punch', 0.3)])})`);
  check('on that flight, a turn is not lost under the hover before it', inTurn.ear > inHover.ear - 2, `${inTurn.ear.toFixed(1)} against ${inHover.ear.toFixed(1)} dB`);
  check('and the punch is louder than the hover', inPunch.ear > inHover.ear, `${inPunch.ear.toFixed(1)} against ${inHover.ear.toFixed(1)} dB`);

  const still = [];
  for (let t = 0; t < 1.8; t += 0.016) {
    still.push([t, 0, 0, 0, 0, 0]);
  }
  const [quiet] = await ev(`window.__hear(${JSON.stringify(still)}, 1.8, [[0.6, 1.8]])`);
  check('stopped motors are silent', quiet.raw < -100, `${quiet.raw.toFixed(0)} dBFS`);
} finally {
  await page.close();
}

console.log(`\nmotor-voice-check: ${passed} passed, ${failed} failed`);
process.exit(failed);
