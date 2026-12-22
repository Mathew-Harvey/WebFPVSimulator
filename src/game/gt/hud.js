/*
 * WHAT IS ON THE GLASS in the GT3 game: the garage page, the race's own
 * instruments and the results. Paper and ink like the rest of the shell, but
 * a car at two hundred and forty is looked past and not at, so in a race
 * there is as little of it as will do: the place and the lap top left, who
 * is round you under it, the time in the middle, the gear and the speed low
 * right, the lap's shape low left.
 *
 * Nothing is written to the page that has not changed since the last frame,
 * and nothing here is measured: every number is set and forgotten.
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

import { ring } from '../../maps/gtring/course.js';

const CSS = `
.gt { --k: #17131f; --p: #fbf3e2; --ri: var(--k); position: absolute; inset: 0; z-index: 6; overflow: hidden; pointer-events: none; font-family: var(--ui-font); color: var(--p); user-select: none; -webkit-user-select: none; }
.gt [hidden] { display: none !important; }
.gt.is-paused > :not(.gt-black) { visibility: hidden; }
.gt.is-film > * { display: none !important; }
.is-riding .osd, .is-riding .banner, .is-riding .film-hud, .is-riding .touch-fly > :not(.touch-pause) { display: none !important; }
body.is-gt .df-hud { display: none !important; }
.gt-out { -webkit-text-stroke: 7px var(--k); paint-order: stroke fill; }
.gt-pos { position: absolute; left: 26px; top: 56px; display: flex; align-items: flex-end; gap: 12px; transform: rotate(-2deg); }
.gt-pos b { font: 900 italic 76px/.8 var(--ui-font); color: var(--amber); -webkit-text-stroke: 10px var(--k); paint-order: stroke fill; font-variant-numeric: tabular-nums; }
.gt-pos span { font: 900 italic 22px/1 var(--ui-font); -webkit-text-stroke: 6px var(--k); paint-order: stroke fill; padding-bottom: 2px; }
.gt-pos.is-up b { color: var(--mint); } .gt-pos.is-down b { color: #ff7a62; }
.gt-tower { position: absolute; left: 26px; top: 136px; width: 212px; background: var(--k); border: 3px solid var(--k); box-shadow: 4px 4px 0 #17131f66; }
.gt-row { display: flex; align-items: center; height: 24px; background: var(--p); color: var(--k); margin-bottom: 2px; font: 900 13px/1 var(--ui-font); }
.gt-row:last-child { margin-bottom: 0; }
.gt-row i { font: 900 italic 14px/24px var(--ui-font); width: 27px; text-align: center; color: var(--p); background: var(--k); }
.gt-row u { width: 9px; align-self: stretch; }
.gt-row b { flex: 1; padding-left: 7px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.gt-row em { font: 800 12px/1 var(--ui-font); padding-right: 7px; font-variant-numeric: tabular-nums; opacity: .8; }
.gt-row.is-me { background: var(--amber); }
.gt-time { position: absolute; left: 50%; top: 22px; transform: translateX(-50%); text-align: center; }
.gt-time b { display: block; font: 900 italic 40px/1 var(--ui-font); -webkit-text-stroke: 8px var(--k); paint-order: stroke fill; font-variant-numeric: tabular-nums; }
.gt-time.is-void b { color: #ff8d78; }
.gt-time span { display: inline-block; margin-top: 5px; font: 900 15px/1 var(--ui-font); -webkit-text-stroke: 5px var(--k); paint-order: stroke fill; font-variant-numeric: tabular-nums; }
.gt-delta { display: inline-block; margin-top: 7px; padding: 5px 11px; font: 900 italic 19px/1 var(--ui-font); color: var(--k); background: var(--mint); border: 3px solid var(--k); transform: rotate(-2deg); font-variant-numeric: tabular-nums; }
.gt-delta.is-slow { background: #ff8d78; }
.gt-dash { position: absolute; right: 30px; bottom: 26px; width: 262px; height: 128px; transform: rotate(-2.5deg); }
.gt-gear { position: absolute; left: 0; bottom: 6px; width: 92px; height: 104px; background: var(--k); border: 4px solid var(--p); box-shadow: 0 0 0 4px var(--k), 7px 7px 0 4px var(--k); font: 900 italic 88px/104px var(--ui-font); text-align: center; color: var(--p); }
.gt-dash.is-red .gt-gear { background: #e8433f; }
.gt-speed { position: absolute; right: 0; bottom: 22px; text-align: right; }
.gt-speed b { font: 900 italic 76px/.8 var(--ui-font); -webkit-text-stroke: 9px var(--k); paint-order: stroke fill; font-variant-numeric: tabular-nums; }
.gt-speed span { position: absolute; right: 2px; bottom: -24px; font: 900 italic 15px/1 var(--ui-font); -webkit-text-stroke: 5px var(--k); paint-order: stroke fill; }
.gt-revs { position: absolute; left: 110px; right: 0; top: 0; height: 13px; display: flex; gap: 3px; }
.gt-revs i { flex: 1; background: #17131fbb; border: 2px solid var(--k); transform: skewX(-14deg); }
.gt-revs i.on { background: var(--mint); } .gt-revs i.on:nth-child(n+7) { background: var(--amber); } .gt-revs i.on:nth-child(n+10) { background: #ff5a48; }
.gt-dash.is-red .gt-revs i.on { background: #7fd0ff; }
.gt-pedals { position: absolute; left: 110px; bottom: 6px; width: 74px; display: grid; gap: 4px; }
.gt-pedals i { height: 6px; background: #17131faa; position: relative; } .gt-pedals i::after { content: ''; position: absolute; inset: 0; background: var(--mint); transform-origin: 0 50%; transform: scaleX(var(--v, 0)); } .gt-pedals i + i::after { background: #ff5a48; }
.gt-map { position: absolute; left: 26px; bottom: 24px; width: 214px; height: 150px; overflow: visible; }
.gt-map path { fill: none; stroke-linejoin: round; stroke-linecap: round; }
.gt-map circle { stroke: var(--k); stroke-width: 2.5; }
.gt-call { position: absolute; left: 0; right: 0; top: 23%; text-align: center; font: 900 italic clamp(34px, 6vw, 84px)/1 var(--ui-font); color: var(--amber); -webkit-text-stroke: 12px var(--k); paint-order: stroke fill; text-shadow: 6px 6px 0 var(--k); transform: rotate(-3deg) scale(.7); opacity: 0; }
.gt-call.on { opacity: 1; transform: rotate(-3deg); transition: transform .12s cubic-bezier(.2,1.8,.4,1); }
.gt-call.is-bad { color: #ff7a62; } .gt-call.is-good { color: var(--mint); }
.gt-note { position: absolute; left: 50%; top: 128px; transform: translateX(-50%); padding: 8px 15px; background: var(--p); color: var(--k); border: 4px solid var(--k); font: 900 15px/1.2 var(--ui-font); white-space: nowrap; }
.gt-note.is-bad { background: #ff8d78; }
.gt-side { position: absolute; top: 34%; height: 34%; width: 15px; background: var(--amber); border: 4px solid var(--k); opacity: 0; }
.gt-side.on { opacity: .95; } .gt-side.is-l { left: 256px; transform: skewY(-24deg); } .gt-side.is-r { right: 60px; transform: skewY(24deg); }
.gt-lights { position: absolute; left: 50%; top: 15%; transform: translateX(-50%) rotate(-1deg); display: flex; gap: 12px; padding: 14px 18px; background: var(--k); border: 5px solid var(--p); box-shadow: 0 0 0 5px var(--k); }
.gt-lights i { width: clamp(34px, 4.4vw, 60px); aspect-ratio: 1; border-radius: 50%; background: #3a2030; border: 4px solid #000; }
.gt-lights i.on { background: radial-gradient(circle at 38% 34%, #ffb9a0, #ff3a2c 42%, #c3121a); box-shadow: 0 0 26px #ff3a2caa; }
.gt-tip { position: absolute; left: 50%; bottom: 40px; transform: translateX(-50%); max-width: 62vw; width: max-content; padding: 11px 17px; background: var(--p); color: var(--k); border: 4px solid var(--k); box-shadow: 6px 6px 0 var(--k); font: 800 15px/1.5 var(--ui-font); text-align: center; white-space: pre-line; }
.gt-rush { position: absolute; inset: 0; opacity: 0; -webkit-mask: radial-gradient(ellipse 60% 64% at 50% 44%, transparent 64%, #000 118%); mask: radial-gradient(ellipse 60% 64% at 50% 44%, transparent 64%, #000 118%); }
.gt-rush i { position: absolute; left: 50%; top: 44%; width: 220vmax; height: 220vmax; margin: -110vmax 0 0 -110vmax; background: repeating-conic-gradient(rgba(255,253,244,.8) 0 .2deg, transparent .28deg 4.1deg, rgba(255,253,244,.55) 4.2deg 4.32deg, transparent 4.4deg 9.8deg); animation: ride-rush .16s steps(1) infinite; }
.gt-page { position: absolute; left: clamp(16px, 4vw, 64px); top: 50%; transform: translateY(-50%) rotate(-.6deg); box-sizing: border-box; width: min(498px, 94vw); max-height: 94vh; overflow: auto; scrollbar-width: none; padding: 20px 24px 20px; color: var(--k); background: var(--p); border: 5px solid var(--k); box-shadow: 10px 10px 0 var(--k); pointer-events: auto; }
.gt-page::-webkit-scrollbar { display: none; }
.gt-kick { display: inline-block; font: 900 italic 14px/1 var(--ui-font); padding: 6px 10px; color: var(--p); background: #e8433f; transform: skewX(-8deg); letter-spacing: .04em; }
.gt-page h2 { margin: 9px 0 3px; font: 900 italic 44px/.95 var(--ui-font); letter-spacing: -.01em; }
.gt-page p { margin: 0 0 12px; font: 800 14px/1.4 var(--ui-font); }
.gt-stats { display: grid; grid-template-columns: auto 1fr; gap: 5px 12px; margin: 0 0 14px; font: 900 12px/1 var(--ui-font); align-items: center; }
.gt-stats i { height: 11px; border: 3px solid var(--k); background: linear-gradient(var(--c), var(--c)) no-repeat 0 0 / var(--w) 100%, #fff; }
.gt-opt { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 4px 0 10px; border-top: 3px solid #17131f22; font: 900 14px/1 var(--ui-font); cursor: pointer; }
.gt-opt span { flex: 0 0 96px; } .gt-opt b { flex: 1; text-align: center; font: 900 italic 17px/1 var(--ui-font); }
.gt-opt button { width: 34px; height: 30px; font: 900 17px/1 var(--ui-font); color: var(--k); background: #fff; border: 3px solid var(--k); cursor: pointer; padding: 0; }
.gt-opt.on { background: var(--amber); }
.gt-go { display: block; width: 100%; margin-top: 12px; padding: 14px; font: 900 italic 25px/1 var(--ui-font); color: var(--k); background: #fff; border: 4px solid var(--k); box-shadow: 5px 5px 0 var(--k); cursor: pointer; }
.gt-go.on, .gt-go:hover { background: var(--amber); }
.gt-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .gt-row2 .gt-go { font-size: 16px; padding: 12px 6px; }
.gt-res { width: min(618px, 94vw); }
.gt-res h2 { font-size: 52px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; }
.gt-res .gt-kick { font-size: 13px; padding: 5px 9px; }
.gt-res .ride-b-tabs { margin-top: 8px; } .gt-res .ride-b-tabs button { padding: 5px 11px; min-height: 30px; }
.gt-res .ride-b-rows { padding: 6px 0 4px; line-height: 1.62; } .gt-res .ride-b-rows div { display: flex; gap: 12px; }
.gt-res .ride-b-foot { margin-top: 6px; } .gt-res .ride-b-foot select, .gt-res .ride-b-foot button { padding: 7px 8px; }
.gt-table { margin: 6px 0 4px; font: 800 14px/1 var(--ui-font); font-variant-numeric: tabular-nums; }
.gt-table div { display: grid; grid-template-columns: 26px 9px 1fr 76px 84px; gap: 9px; align-items: center; height: 25px; border-top: 2px solid #17131f22; padding-right: 6px; }
.gt-table u { align-self: stretch; margin: 3px 0; box-shadow: 0 0 0 1px var(--k); } .gt-table i { font: 900 italic 15px/1 var(--ui-font); text-align: right; } .gt-table b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .gt-table span { text-align: right; }
.gt-table .is-me { background: var(--amber); } .gt-table .is-fast span:last-child { color: #7b2fc4; font-weight: 900; }
.gt-facts { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 10px 0 2px; } .gt-facts div { font: 800 12px/1.2 var(--ui-font); } .gt-facts b { display: block; font: 900 italic 21px/1.1 var(--ui-font); font-variant-numeric: tabular-nums; }
.gt-new { display: inline-block; padding: 5px 9px; font: 900 italic 15px/1 var(--ui-font); background: var(--mint); border: 3px solid var(--k); transform: rotate(2deg); }
.gt-touch { position: absolute; inset: 0; } .gt-touch > * { position: absolute; pointer-events: auto; touch-action: none; }
.gt-wheel { left: 0; bottom: 0; width: 46%; height: 72%; } .gt-wheel i { position: absolute; left: 34%; bottom: 34px; width: 66px; height: 66px; margin-left: -33px; border-radius: 50%; background: #fbf3e28c; border: 4px solid var(--k); }
.gt-touch button { font: 900 italic 18px/1 var(--ui-font); color: var(--k); background: #fbf3e2cc; border: 4px solid var(--k); border-radius: 18px; }
.gt-t-gas { right: 18px; bottom: 22px; width: 104px; height: 132px; } .gt-t-brake { right: 134px; bottom: 22px; width: 96px; height: 104px; }
.gt-t-cam, .gt-t-back { top: 12px; padding: 9px 12px; font-size: 14px !important; } .gt-t-cam { right: 96px; } .gt-t-back { right: 196px; }
.gt-black { position: absolute; inset: 0; background: var(--k); opacity: 0; transition: opacity .22s; } .gt-black.on { opacity: 1; transition: none; }
.gt.has-touch .gt-map, .gt.has-touch .gt-tower { transform: scale(.72); transform-origin: 0 0; } .gt.has-touch .gt-map { top: 210px; bottom: auto; display: none; } .gt.has-touch .gt-dash { right: 50%; margin-right: -100px; bottom: 6px; transform: scale(.66); transform-origin: 50% 100%; } .gt.has-touch .gt-pos { top: 56px; } .gt.has-touch .gt-tower { top: 122px; } .gt.has-touch .gt-tip { bottom: auto; top: 90px; }
@media (max-height: 760px) { .gt-garage { top: calc(50% + 18px); max-height: calc(100vh - 56px); padding: 14px 22px; } .gt-garage .gt-opt { height: 35px; } .gt-garage .gt-opt button { height: 27px; } .gt-garage .gt-go { margin-top: 9px; } .gt-garage h2 { font-size: 38px; margin: 6px 0 2px; } .gt-garage p { margin: 0 0 7px; } .gt-table div { height: 21px; } .gt-res .gt-go { margin-top: 9px; padding: 10px; font-size: 22px; } .gt-res .gt-row2 .gt-go { font-size: 15px; padding: 9px 6px; } .gt-res h2 { font-size: 44px; margin: 6px 0 0; } .gt-facts { margin: 6px 0 0; } }
@media (max-height: 640px) { .gt-page h2 { font-size: 32px; } .gt-res h2 { font-size: 36px; }
  .gt-res { width: min(830px, 94vw); display: grid; grid-template: 'list head' auto 'list acts' 1fr / 1.35fr 1fr; column-gap: 22px; } .gt-res .gt-list { grid-area: list; min-width: 0; } .gt-res .gt-head { grid-area: head; } .gt-res .gt-acts { grid-area: acts; } .gt-res .ride-b-tabs { margin-top: 0; }
  .gt-page { padding: 13px 18px; } .gt-stats { display: none; } .gt-opt { height: 33px; } .gt-table div { height: 20px; } .gt-map { width: 150px; height: 106px; } .gt-page p { margin-bottom: 6px; } }
@media (max-height: 480px) { .gt-garage { top: 50%; max-height: 94vh; } .gt-res { width: min(740px, 86vw); } .gt-facts { gap: 4px 14px; } .gt-page { padding: 11px 15px; } .gt-page h2 { font-size: 28px; margin: 5px 0 2px; } .gt-kick { font-size: 12px; padding: 4px 8px; } .gt-pos { top: 42px; } .gt-pos b { font-size: 54px; } .gt-tower { top: 104px; }
  .gt-garage { width: min(570px, 68vw); } .gt-garage .gt-opts { display: grid; grid-template-columns: 1fr 1fr; column-gap: 14px; } .gt-garage .gt-opts p { grid-column: 1 / -1; margin: 4px 0; font-size: 12px; } .gt-garage .gt-opt { padding: 0 2px; gap: 4px; } .gt-garage .gt-opt span { flex-basis: 74px; font-size: 13px; } .gt-garage .gt-opt b { font-size: 14px; } .gt-garage .gt-opt { height: 37px; } .gt-garage .gt-opt button { width: 42px; height: 31px; } .gt-garage .gt-kick { float: right; margin-top: 4px; } .gt-garage h2 { margin: 0; } .gt-garage p { margin: 0 0 4px; } .gt-res .ride-b-tabs button { padding: 8px 12px; min-height: 30px; }
  .gt-page .gt-go { margin-top: 7px; padding: 9px; font-size: 20px; } .gt-page .gt-row2 .gt-go { font-size: 14px; padding: 8px 4px; } .gt-table div { height: 19px; font-size: 13px; } .gt-facts { gap: 4px 16px; } .gt-facts b { font-size: 17px; } .gt-map { width: 128px; height: 90px; bottom: 12px; } }
@media (max-width: 900px) { .gt-tower { width: 168px; } .gt-side.is-l { left: 208px; } }
@media (prefers-reduced-motion: reduce) { .gt-rush { display: none; } }
`;

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (text !== undefined) {
    e.textContent = text;
  }
  return e;
};

export function fmt(t, places = 3) {
  if (!(t < 1e6)) {
    return '-';
  }
  const v = Math.max(0, t);
  let m = Math.floor(v / 60);
  let s = (v - m * 60).toFixed(places);
  if (Number(s) >= 60) {
    m += 1;
    s = (0).toFixed(places);
  }
  return `${m}:${s.length < places + 3 ? '0' : ''}${s}`;
}
export const signed = (v, places = 2) => `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(places)}`;
export const colourOf = (n) => `#${(n >>> 0).toString(16).padStart(6, '0')}`;

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, set) => {
  const e = document.createElementNS(NS, tag);
  for (const k of Object.keys(set)) {
    e.setAttribute(k, set[k]);
  }
  return e;
};

export class Hud {
  constructor(root) {
    if (!document.getElementById('gt-css')) {
      const s = el('style');
      s.id = 'gt-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.last = {};
    this.shown = 0;
    this.fitting = () => this.fit();
    window.addEventListener('resize', this.fitting);
    this.root = root;
    const box = el('div', 'gt');
    this.box = box;
    this.rush = el('div', 'gt-rush');
    this.rush.append(el('i'));
    this.race = el('div');
    this.pos = el('div', 'gt-pos');
    this.posN = el('b');
    this.posOf = el('span');
    this.pos.append(this.posN, this.posOf);
    this.tower = el('div', 'gt-tower');
    this.rows = [];
    this.time = el('div', 'gt-time');
    this.timeN = el('b');
    this.timeB = el('span');
    this.delta = el('div', 'gt-delta');
    this.delta.hidden = true;
    this.time.append(this.timeN, this.timeB, el('br'), this.delta);
    this.dash = el('div', 'gt-dash');
    this.gear = el('div', 'gt-gear');
    const sp = el('div', 'gt-speed');
    this.speed = el('b');
    sp.append(this.speed, el('span', '', 'km/h'));
    const revs = el('div', 'gt-revs');
    this.leds = Array.from({ length: 12 }, () => revs.appendChild(el('i')));
    const ped = el('div', 'gt-pedals');
    this.gas = ped.appendChild(el('i'));
    this.stop = ped.appendChild(el('i'));
    this.dash.append(this.gear, sp, revs, ped);
    this.sideL = el('div', 'gt-side is-l');
    this.sideR = el('div', 'gt-side is-r');
    this.note = el('div', 'gt-note');
    this.note.hidden = true;
    this.map = this.drawMap();
    this.race.append(this.pos, this.tower, this.time, this.dash, this.map, this.sideL, this.sideR, this.note);
    this.lights = el('div', 'gt-lights');
    this.lamps = Array.from({ length: 5 }, () => this.lights.appendChild(el('i')));
    this.lights.hidden = true;
    this.call = el('div', 'gt-call');
    this.tip = el('div', 'gt-tip');
    this.tip.hidden = true;
    this.black = el('div', 'gt-black');
    this.page = null;
    box.append(this.rush, this.race, this.lights, this.call, this.tip, this.black);
    this.callMs = 0;
    this.noteMs = 0;
    root.append(box);
  }

  put(key, node, text) {
    if (this.last[key] !== text) {
      this.last[key] = text;
      node.textContent = text;
    }
  }

  flag(key, node, cls, on) {
    if (this.last[key] !== on) {
      this.last[key] = on;
      node.classList.toggle(cls, on);
    }
  }

  /* The lap from above, in ink with paper on it, and a spot a car. */
  drawMap() {
    const R = ring();
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < R.n; i += 1) {
      x0 = Math.min(x0, R.x[i]);
      x1 = Math.max(x1, R.x[i]);
      z0 = Math.min(z0, R.z[i]);
      z1 = Math.max(z1, R.z[i]);
    }
    const w = 214;
    const h = 150;
    const k = Math.min((w - 20) / (x1 - x0), (h - 20) / (z1 - z0));
    this.mx = (x) => 10 + (x - x0) * k;
    this.mz = (z) => h - 10 - (z1 - z) * k;
    let d = '';
    for (let i = 0; i < R.n; i += 6) {
      d += `${d ? 'L' : 'M'}${this.mx(R.x[i]).toFixed(1)} ${this.mz(R.z[i]).toFixed(1)}`;
    }
    d += 'Z';
    const s = svg('svg', { class: 'gt-map', viewBox: `0 0 ${w} ${h}` });
    s.append(svg('path', { d, stroke: '#17131f', 'stroke-width': 11 }), svg('path', { d, stroke: '#fbf3e2', 'stroke-width': 5 }));
    const i = Math.round(R.startS / R.step);
    const ax = this.mx(R.x[i] - R.hz[i] * 26);
    const az = this.mz(R.z[i] + R.hx[i] * 26);
    s.append(svg('path', { d: `M${ax} ${az}L${this.mx(R.x[i] + R.hz[i] * 26)} ${this.mz(R.z[i] - R.hx[i] * 26)}`, stroke: '#e8433f', 'stroke-width': 4 }));
    this.spots = [];
    this.spotsOf = s;
    return s;
  }

  setField(list) {
    for (const s of this.spots) {
      s.remove();
    }
    this.spots = list.map((c) => {
      const s = svg('circle', { r: c.player ? 7 : 5, fill: c.player ? '#ffc83d' : colourOf(c.colour) });
      this.spotsOf.append(s);
      return s;
    });
    /* the player's own on top */
    list.forEach((c, i) => c.player && this.spotsOf.append(this.spots[i]));
    this.tower.replaceChildren();
    this.rows = list.map(() => {
      const r = el('div', 'gt-row');
      const at = {
        r, n: el('i'), c: el('u'), b: el('b'), g: el('em'),
      };
      r.append(at.n, at.c, at.b, at.g);
      this.tower.append(r);
      return at;
    });
    this.tower.hidden = list.length < 2;
    this.fit();
    this.pos.hidden = list.length < 2;
    this.last = {};
  }

  /* How many rows of the order there is the height for. */
  fit() {
    const h = window.innerHeight;
    const most = h < 480 ? (this.box.classList.contains('has-touch') ? 5 : 4) : (h < 640 ? 7 : 99);
    this.shown = Math.min(this.rows.length, most);
    this.rows.forEach((r, i) => {
      r.r.hidden = i >= this.shown;
    });
  }

  spot(i, x, z) {
    const s = this.spots[i];
    if (s) {
      s.setAttribute('cx', this.mx(x).toFixed(1));
      s.setAttribute('cy', this.mz(z).toFixed(1));
    }
  }

  row(i, n, name, colour, gap, me) {
    const r = this.rows[i];
    if (!r) {
      return;
    }
    this.put(`n${i}`, r.n, String(n));
    this.put(`b${i}`, r.b, name);
    this.put(`g${i}`, r.g, gap);
    if (this.last[`c${i}`] !== colour) {
      this.last[`c${i}`] = colour;
      r.c.style.background = colourOf(colour);
    }
    this.flag(`m${i}`, r.r, 'is-me', me);
  }

  say(text, ms = 1300, tone = '') {
    this.call.textContent = text;
    this.call.className = `gt-call on${tone ? ` is-${tone}` : ''}`;
    this.callMs = ms;
  }

  tell(text, ms = 2200, bad = false) {
    this.note.textContent = text;
    this.note.classList.toggle('is-bad', bad);
    this.note.hidden = false;
    this.noteMs = ms;
  }

  gapTo(v, ms = 3000) {
    this.delta.textContent = signed(v);
    this.delta.classList.toggle('is-slow', v >= 0);
    this.delta.hidden = false;
    this.deltaMs = ms;
  }

  tick(dt) {
    if (this.callMs > 0) {
      this.callMs -= dt;
      if (this.callMs <= 0) {
        this.call.className = 'gt-call';
      }
    }
    if (this.noteMs > 0) {
      this.noteMs -= dt;
      this.note.hidden = this.noteMs <= 0;
    }
    if (this.deltaMs > 0) {
      this.deltaMs -= dt;
      this.delta.hidden = this.deltaMs <= 0;
    }
  }

  gauges(m, input) {
    const kmh = Math.round(m.speed * 3.6);
    this.put('v', this.speed, String(kmh));
    this.put('g', this.gear, m.gear < 0 ? 'R' : (m.gear === 0 ? 'N' : String(m.gear)));
    const r = m.rpm / m.spec.redline;
    const n = Math.max(0, Math.min(12, Math.round((r - 0.5) * 25)));
    if (this.last.leds !== n) {
      this.last.leds = n;
      this.leds.forEach((l, i) => l.classList.toggle('on', i < n));
    }
    this.flag('red', this.dash, 'is-red', r > 0.955);
    const a = Math.round(input.throttle * 20) / 20;
    const b = Math.round(input.brake * 20) / 20;
    if (this.last.gas !== a) {
      this.last.gas = a;
      this.gas.style.setProperty('--v', a);
    }
    if (this.last.stop !== b) {
      this.last.stop = b;
      this.stop.style.setProperty('--v', b);
    }
  }

  hurry(v) {
    const o = Math.round(20 * Math.max(0, Math.min(1, v))) / 20;
    if (this.last.hurry !== o) {
      this.last.hurry = o;
      this.rush.style.opacity = String(o * 0.6);
      this.rush.style.display = o ? '' : 'none';
    }
  }

  /* n lit, or none and the box away */
  lamp(n) {
    this.lights.hidden = n < 0;
    this.lamps.forEach((l, i) => l.classList.toggle('on', i < n));
  }

  showPage(node) {
    if (this.page) {
      this.page.remove();
    }
    this.page = node;
    if (node) {
      this.box.append(node);
    }
  }

  dispose() {
    window.removeEventListener('resize', this.fitting);
    this.box.remove();
  }
}
