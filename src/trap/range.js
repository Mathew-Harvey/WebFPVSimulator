/*
 * range.js: the Quad Trap page's shell. It turns a mouse, a thumb or a pad
 * into the one aim object the pure game takes (src/game/quadtrap.js, see its
 * header), steps the game on its own clock, and hands what comes out to the
 * view (src/render/trapview.js), the HUD and the sounds.
 *
 * THE GAME'S CLOCK IS ITS OWN. The game moves TRAP_EVERY ms a step; this
 * file turns real time into whole steps with an accumulator, capped so a
 * stalled tab cannot owe a thousand, and a frame's own length never reaches
 * the game. A dropped frame therefore changes nothing about which quads are
 * thrown or whether a pellet hits: it only means the picture is behind.
 *
 * A headset is another shell round the same game: it fills the same aim
 * object from a controller's ray and reads the same events for rumble. Nothing
 * here is the game's rule.
 *
 * For the checks: `?auto=1` starts a round at once with the page's own
 * settings, and window.__trap gives the checks the game, the view and a way
 * to step by hand (`advance(ms)`), so a headless run is not at the mercy of
 * a software renderer's frame rate.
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
import {
  QuadTrap, normaliseTrapRules, TRAP_EVERY, TRAP_STATE, RANGE, GUN, ROUNDS,
} from '../game/quadtrap.js';
import { TrapView } from '../render/trapview.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const touchy = matchMedia('(pointer: coarse)').matches;

const canvas = $('view');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true, powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
/* The range's own shadow map, over the field only. */
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const view = new TrapView();

/* ---- Settings, kept for next time ---- */
const KEY = 'webfpv.trap.settings';
let settings = normaliseTrapRules({ mode: 'shoot' });
try {
  settings = normaliseTrapRules({ ...JSON.parse(localStorage.getItem(KEY) || '{}'), mode: 'shoot' });
} catch (e) {
  /* A storage that will not answer is the defaults. */
}
for (const k of ['skill', 'round', 'quads']) {
  if (params.get(k)) {
    settings = normaliseTrapRules({ ...settings, [k]: params.get(k) });
  }
}

function paintSetup() {
  for (const row of document.querySelectorAll('#setup .row')) {
    for (const b of row.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(settings[row.dataset.key] === b.dataset.v));
    }
  }
  const best = bestFor();
  $('best').textContent = best ? `Your best on these settings: ${best.toLocaleString()}` : '';
}
for (const b of document.querySelectorAll('#setup .row button')) {
  b.addEventListener('click', () => {
    settings = normaliseTrapRules({ ...settings, [b.parentElement.dataset.key]: b.dataset.v });
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (e) {
      /* Not kept. */
    }
    paintSetup();
  });
}
const bestKey = () => `webfpv.trap.best.${settings.quads}.${settings.skill}.${settings.round}`;
function bestFor() {
  try {
    return Number(localStorage.getItem(bestKey())) || 0;
  } catch (e) {
    return 0;
  }
}

/* ---- Sound: a few synthesised bangs, made on the first gesture ---- */
let actx = null;
let noiseBuf = null;
function audio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      return null;
    }
    actx = new AC();
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < d.length; i += 1) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      d[i] = (s / 4294967296) * 2 - 1;
    }
  }
  if (actx.state === 'suspended') {
    actx.resume();
  }
  return actx;
}
function noise(t, dur, freq, gain, q = 0.7) {
  const a = actx;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.15), t + dur);
  f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
  src.stop(t + dur + 0.05);
}
function tone(t, dur, f0, f1, gain, type = 'sine') {
  const a = actx;
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}
const SOUND = {
  shot() { noise(actx.currentTime, 0.38, 3200, 0.9); tone(actx.currentTime, 0.3, 120, 40, 0.8); },
  pump() { const t = actx.currentTime; noise(t, 0.05, 2400, 0.35); noise(t + 0.11, 0.06, 1800, 0.4); },
  reload() { const t = actx.currentTime; for (let i = 0; i < 4; i += 1) { noise(t + i * 0.2, 0.05, 2600, 0.25); } },
  empty() { noise(actx.currentTime, 0.04, 1200, 0.3); },
  loaded() { noise(actx.currentTime, 0.08, 1500, 0.35); },
  peck() { tone(actx.currentTime, 0.05, 1900, 1300, 0.12, 'square'); },
  break() { const t = actx.currentTime; noise(t, 0.3, 2000, 0.45); tone(t, 0.25, 500, 1400, 0.25, 'triangle'); },
  escape() { tone(actx.currentTime, 0.4, 500, 180, 0.15, 'sawtooth'); },
  pull() { const t = actx.currentTime; tone(t, 0.12, 660, 660, 0.22, 'square'); tone(t + 0.14, 0.18, 990, 990, 0.22, 'square'); },
  go() { tone(actx.currentTime, 0.3, 440, 880, 0.2, 'square'); },
  over() { const t = actx.currentTime; tone(t, 0.2, 523, 523, 0.2); tone(t + 0.2, 0.2, 659, 659, 0.2); tone(t + 0.4, 0.4, 784, 784, 0.2); },
};
function sound(name) {
  if (audio() && SOUND[name]) {
    SOUND[name]();
  }
}

/* ---- Aim: yaw 0 looks down the range, pitch 0 at the horizon ---- */
const aim = {
  ox: 0, oy: RANGE.eye, oz: 0, dx: 0, dy: 0, dz: 1, fire: 0, pump: 0, reload: 0,
};
let yaw = 0;
let pitch = 0.18;
const YAW_MAX = 1.3;
const PITCH_MIN = -0.25;
const PITCH_MAX = 1.25;
const clampAim = () => {
  yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, yaw));
  pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch));
};
const held = { fire: false, key: false, touch: false, pad: false };
let pumpPress = 0;
let reloadPress = 0;
let sens = 1;

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    yaw += e.movementX * 0.0021 * sens;
    pitch -= e.movementY * 0.0021 * sens;
    clampAim();
  }
});
canvas.addEventListener('mousedown', (e) => {
  if (!running) {
    return;
  }
  if (document.pointerLockElement !== canvas && !touchy) {
    canvas.requestPointerLock?.();
    return;
  }
  if (e.button === 0) {
    held.fire = true;
  } else if (e.button === 2) {
    pumpPress = 1;
  }
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    held.fire = false;
  }
});
addEventListener('contextmenu', (e) => e.preventDefault());
const KEYS = new Set();
addEventListener('keydown', (e) => {
  if (e.repeat) {
    return;
  }
  KEYS.add(e.code);
  if (e.code === 'Space') {
    held.key = true;
    e.preventDefault();
  } else if (e.code === 'KeyR') {
    reloadPress = 1;
  } else if (e.code === 'KeyE') {
    pumpPress = 1;
  }
});
addEventListener('keyup', (e) => {
  KEYS.delete(e.code);
  if (e.code === 'Space') {
    held.key = false;
  }
});

/* Touch: a drag anywhere aims, the buttons fire and load. */
let dragId = -1;
let dragX = 0;
let dragY = 0;
canvas.addEventListener('touchstart', (e) => {
  if (dragId < 0 && e.changedTouches.length) {
    dragId = e.changedTouches[0].identifier;
    dragX = e.changedTouches[0].clientX;
    dragY = e.changedTouches[0].clientY;
  }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === dragId) {
      yaw += (t.clientX - dragX) * 0.0045 * sens;
      pitch -= (t.clientY - dragY) * 0.0045 * sens;
      dragX = t.clientX;
      dragY = t.clientY;
      clampAim();
    }
  }
  e.preventDefault();
}, { passive: false });
const touchEnd = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === dragId) {
      dragId = -1;
    }
  }
};
canvas.addEventListener('touchend', touchEnd);
canvas.addEventListener('touchcancel', touchEnd);
$('fire').addEventListener('pointerdown', (e) => { held.touch = true; e.preventDefault(); });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) {
  $('fire').addEventListener(t, () => { held.touch = false; });
}
$('reload').addEventListener('pointerdown', (e) => { reloadPress = 1; e.preventDefault(); });

let padFireWas = false;
function readPad(dtS) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p || !p.connected) {
      continue;
    }
    const dz = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    yaw += dz(p.axes[2] || 0) * 1.6 * dtS * sens;
    pitch -= dz(p.axes[3] || 0) * 1.2 * dtS * sens;
    clampAim();
    const rt = p.buttons[7] ? p.buttons[7].value > 0.5 || p.buttons[7].pressed : false;
    held.pad = rt || (p.buttons[0] && p.buttons[0].pressed);
    if (p.buttons[2] && p.buttons[2].pressed && !padFireWas) {
      reloadPress = 1;
    }
    padFireWas = Boolean(p.buttons[2] && p.buttons[2].pressed);
    if (p.buttons[6] && p.buttons[6].pressed) {
      pumpPress = 1;
    }
    return;
  }
  held.pad = false;
}

/* ---- The round ---- */
let game = null;
let running = false;
let paused = false;
let acc = 0;
let last = 0;
let lockedOnce = false;

function build() {
  const seed = Number(params.get('seed')) || (Date.now() >>> 0);
  game = new QuadTrap(settings, seed);
  view.aimAt(0, RANGE.eye, 0, 0, pitch);
}

function startRound() {
  audio();
  build();
  yaw = 0;
  pitch = 0.18;
  running = true;
  paused = false;
  lockedOnce = false;
  acc = 0;
  last = performance.now();
  $('setup').hidden = true;
  $('result').hidden = true;
  $('hud').hidden = false;
  $('touch').hidden = !touchy;
  buildShells();
  if (!touchy && !params.get('auto')) {
    canvas.requestPointerLock?.();
  }
}

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    lockedOnce = true;
    paused = false;
    last = performance.now();
    $('paused').hidden = true;
  } else if (running && lockedOnce && game && game.state !== TRAP_STATE.OVER) {
    paused = true;
    $('paused').hidden = false;
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) {
    paused = true;
    $('paused').hidden = false;
  }
});
const resume = () => {
  if (paused && running) {
    paused = false;
    last = performance.now();
    $('paused').hidden = true;
    if (!touchy) {
      canvas.requestPointerLock?.();
    }
  }
};
canvas.addEventListener('touchstart', resume);

$('start').addEventListener('click', startRound);
$('again').addEventListener('click', startRound);
$('setupBtn').addEventListener('click', () => {
  running = false;
  $('result').hidden = true;
  $('hud').hidden = true;
  $('touch').hidden = true;
  $('setup').hidden = false;
  paintSetup();
  document.exitPointerLock?.();
});

/* ---- The HUD ---- */
let shellsBuilt = false;
function buildShells() {
  const el = $('shells');
  el.textContent = '';
  for (let i = 0; i < GUN.tube; i += 1) {
    el.appendChild(document.createElement('i'));
  }
  const b = document.createElement('b');
  b.id = 'shellNote';
  el.appendChild(b);
  shellsBuilt = true;
}
const hudWas = {};
function setText(id, text) {
  if (hudWas[id] !== text) {
    hudWas[id] = text;
    $(id).textContent = text;
  }
}
let bannerTimer = 0;
function banner(text, count = false, ms = 900) {
  const b = $('banner');
  b.textContent = text;
  b.classList.toggle('is-count', count);
  b.classList.add('is-up');
  clearTimeout(bannerTimer);
  if (ms > 0) {
    bannerTimer = setTimeout(() => b.classList.remove('is-up'), ms);
  }
}
const projV = new THREE.Vector3();
function popup(x, y, z, text) {
  projV.set(x, y, z).project(view.camera);
  if (projV.z > 1 || Math.abs(projV.x) > 1.2 || Math.abs(projV.y) > 1.2) {
    return;
  }
  const el = document.createElement('div');
  el.className = 'pop ink';
  el.textContent = text;
  el.style.left = `${(projV.x * 0.5 + 0.5) * innerWidth}px`;
  el.style.top = `${(-projV.y * 0.5 + 0.5) * innerHeight}px`;
  $('hud').appendChild(el);
  setTimeout(() => el.remove(), 950);
}
function paintHud() {
  const g = game;
  setText('scoreN', g.score.toLocaleString());
  setText('streak', g.streak >= 2 ? `streak ${g.streak}   x${(1 + Math.min(g.streak - 1, 10) * 0.1).toFixed(1)}` : '');
  setText('callsN', `${Math.min(g.calls, g.callsTotal)} / ${g.callsTotal}`);
  setText('brokenN', `${g.broken} broken`);
  const pips = $('shells').children;
  for (let i = 0; i < GUN.tube; i += 1) {
    pips[i].className = i < g.tube ? '' : 'is-spent';
  }
  setText('shellNote', g.reloadAt >= 0 ? 'loading' : (g.tube === 0 ? 'empty' : ''));
}

let crossTimer = 0;
function handleEvents() {
  for (let i = 0; i < game.eventCount; i += 1) {
    const e = game.events[i];
    view.onEvent(e, game.now);
    switch (e.type) {
      case 'shot': if (e.id === 0) { sound('shot'); } break;
      case 'pump': sound('pump'); break;
      case 'reload': sound('reload'); banner('Loading', false, 700); break;
      case 'empty': sound('empty'); break;
      case 'loaded': sound('loaded'); break;
      case 'pull': sound('pull'); banner('PULL!', false, 700); break;
      case 'go': banner('GO', true, 600); sound('go'); break;
      case 'peck':
        sound('peck');
        $('cross').classList.add('is-hit');
        clearTimeout(crossTimer);
        crossTimer = setTimeout(() => $('cross').classList.remove('is-hit'), 90);
        break;
      case 'break':
        sound('break');
        popup(e.x, e.y, e.z, e.n === 2 ? `DOUBLE +${e.pts}` : `+${e.pts}`);
        break;
      case 'escape': sound('escape'); popup(e.x, e.y, e.z, 'gone'); break;
      case 'over': sound('over'); break;
      default: break;
    }
  }
  game.drain();
}

const RESULT_TITLES = { S: 'PERFECT SHOT', A: 'CLEAN SWEEP', B: 'NICE SHOOTING', C: 'KEEP SWINGING', D: 'TRY AGAIN' };
function showResult() {
  const g = game;
  let best = bestFor();
  const fresh = g.score > best;
  if (fresh) {
    best = g.score;
    try {
      localStorage.setItem(bestKey(), String(best));
    } catch (e) {
      /* Not kept. */
    }
  }
  $('grade').textContent = g.grade;
  $('resultTitle').textContent = fresh && g.score > 0 ? 'NEW BEST' : RESULT_TITLES[g.grade];
  const rows = [
    ['Score', g.score.toLocaleString()],
    ['Quads broken', `${g.broken} of ${g.thrown}`],
    ['Shells used', String(g.shots)],
    ['Accuracy', `${Math.round(g.accuracy() * 100)}%`],
    ['Best streak', String(g.bestStreak)],
    ['Doubles', String(g.doubles)],
    ['Best on these settings', best.toLocaleString()],
  ];
  const dl = $('resultList');
  dl.textContent = '';
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    dl.append(dt, dd);
  }
  $('result').hidden = false;
  document.exitPointerLock?.();
}

/* ---- The loop ---- */
let shown = false;
function stepGame(ms) {
  const n = Math.min(40, Math.floor(ms / TRAP_EVERY));
  for (let i = 0; i < n; i += 1) {
    aim.fire = held.fire || held.key || held.touch || held.pad ? 1 : 0;
    aim.pump = pumpPress;
    aim.reload = reloadPress;
    pumpPress = 0;
    reloadPress = 0;
    game.step(aim);
  }
  return n;
}

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
  if (running && game && !paused) {
    readPad(dt);
    if (KEYS.has('ArrowLeft')) { yaw -= 1.4 * dt * sens; }
    if (KEYS.has('ArrowRight')) { yaw += 1.4 * dt * sens; }
    if (KEYS.has('ArrowUp')) { pitch += 1.0 * dt * sens; }
    if (KEYS.has('ArrowDown')) { pitch -= 1.0 * dt * sens; }
    clampAim();
    view.aimAt(0, RANGE.eye, 0, yaw, pitch);
    view.muzzle(aim, yaw, pitch);
    acc += dt * 1000;
    const n = Math.floor(acc / TRAP_EVERY);
    if (n > 0) {
      acc -= stepGame(n * TRAP_EVERY) * TRAP_EVERY;
      if (acc > 200) {
        acc = 0;
      }
    }
    /* The count in, a number at a time. */
    if (game.state === TRAP_STATE.COUNT) {
      const left = Math.ceil(game.countMs() / 1000);
      if (left > 0 && hudWas.count !== left) {
        hudWas.count = left;
        banner(left === 3 ? 'READY' : String(left), true, 0);
      }
    }
    handleEvents();
    paintHud();
    if (game.state === TRAP_STATE.OVER && !shown && game.sinceOverMs() > 1400) {
      shown = true;
      showResult();
    } else if (game.state !== TRAP_STATE.OVER) {
      shown = false;
    }
  } else if (!running) {
    /* The title: the range, with the camera drifting along the line. */
    view.aimAt(0, RANGE.eye + 0.4, 0, Math.sin(t / 5200) * 0.35, 0.2);
  }
  last = t;
  view.update(game || emptyGame(), game ? game.now : t, dt);
  view.render(renderer);
}

let blank = null;
function emptyGame() {
  if (!blank) {
    blank = new QuadTrap(settings, 1);
  }
  return blank;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  view.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();
paintSetup();

/* For the checks. */
window.__trap = {
  view,
  renderer,
  game: () => game,
  settings: () => settings,
  start: startRound,
  aimTo(y, p) { yaw = y; pitch = p; clampAim(); },
  fireOnce() { held.fire = true; setTimeout(() => { held.fire = false; }, 60); },
  /* Step by hand, with the aim as it stands. Never needs a frame. */
  advance(ms, fire = false) {
    view.aimAt(0, RANGE.eye, 0, yaw, pitch);
    view.muzzle(aim, yaw, pitch);
    const n = Math.round(ms / TRAP_EVERY);
    for (let i = 0; i < n; i += 1) {
      aim.fire = fire && i === 0 ? 1 : 0;
      aim.pump = 0;
      aim.reload = 0;
      game.step(aim);
    }
    handleEvents();
    paintHud();
  },
  rounds: ROUNDS,
};

if (params.get('auto')) {
  startRound();
}
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});
