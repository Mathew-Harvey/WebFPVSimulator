/*
 * hud.js: the screen of the drift mode: the garage, what is read while the
 * car is sideways, and the verdict.
 *
 * WHAT IS READ SIDEWAYS IS BIG AND IN ONE PLACE. The slide being made and
 * what it is worth stand together over the car, the revs and the gear are
 * one dial low on the right, and the course is a small map low on the left
 * with everybody on it. Everything that moves every frame moves by a
 * transform, and a word is only written when it is another word, so the page
 * is laid out no more often than it changes.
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

const CSS = `
.dr { --i: #1d1a2b; position: absolute; inset: 0; pointer-events: none; font-family: var(--ui-font); color: var(--i); z-index: 6; overflow: hidden; }
.dr [hidden], .dr.is-paused > *, .dr.is-film > * { display: none !important; }
.dr b, .dr i { font-style: normal; }
.dr-line { color: var(--cream); -webkit-text-stroke: 7px var(--i); paint-order: stroke fill; font-weight: 900; font-style: italic; }
.dr-score { position: absolute; left: 24px; top: 58px; min-width: 176px; padding: 9px 20px 9px 14px; background: var(--cream); border: 4px solid var(--i); box-shadow: 6px 6px 0 var(--i); transform: rotate(-1.5deg); }
.dr-score b { display: block; font: 900 italic 38px/1 var(--ui-font); font-variant-numeric: tabular-nums; }
.dr-score span { display: block; font: 800 13px/1.5 var(--ui-font); letter-spacing: .03em; }
.dr-slide { position: absolute; left: 50%; top: 9%; width: 460px; margin-left: -230px; text-align: center; opacity: 0; transition: opacity .18s; }
.dr-slide.is-on { opacity: 1; }
.dr-pot { font-size: 58px; line-height: 1; font-variant-numeric: tabular-nums; -webkit-text-stroke-width: 10px; text-shadow: 5px 5px 0 var(--i); }
.dr-x { position: absolute; left: 100%; top: -8px; margin-left: -86px; min-width: 62px; padding: 9px 11px; font: 900 italic 30px/1 var(--ui-font); color: var(--i); background: var(--amber); border: 4px solid var(--i); transform: rotate(6deg); }
.dr-x.is-pop { animation: dr-pop .28s cubic-bezier(.2,1.9,.4,1); }
@keyframes dr-pop { 0% { transform: rotate(6deg) scale(1.7); } 100% { transform: rotate(6deg) scale(1); } }
.dr-arc { position: relative; width: 300px; height: 26px; margin: 10px auto 0; background: rgba(20,17,32,.72); border: 4px solid var(--i); transform: skewX(-12deg); overflow: hidden; }
.dr-arc i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: linear-gradient(90deg, var(--mint), var(--amber) 62%, var(--sakura)); transform-origin: 0 50%; transform: scaleX(0); }
.dr-arc u { position: absolute; top: 0; bottom: 0; left: 57%; width: 3px; background: var(--cream); }
.dr-deg { font-size: 22px; margin-top: 6px; }
.dr-dial { position: absolute; right: 26px; bottom: 22px; width: 208px; height: 208px; }
.dr-dial svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.dr-needle { position: absolute; left: 50%; top: 50%; width: 88px; height: 8px; margin: -4px 0 0 0; background: var(--sakura); border: 3px solid var(--i); transform-origin: 0 50%; will-change: transform; clip-path: polygon(0 0, 100% 38%, 100% 62%, 0 100%); }
.dr-gear { position: absolute; left: 50%; top: 50%; width: 78px; height: 78px; margin: -39px 0 0 -39px; border-radius: 50%; background: var(--cream); border: 5px solid var(--i); display: grid; place-items: center; font: 900 italic 50px/1 var(--ui-font); }
.dr-dial.is-red .dr-gear { background: #ff5a4d; color: #fff; }
.dr-kmh { position: absolute; right: 6px; bottom: 2px; text-align: right; font-size: 40px; line-height: .9; font-variant-numeric: tabular-nums; -webkit-text-stroke-width: 9px; }
.dr-kmh small { font-size: 15px; -webkit-text-stroke-width: 5px; margin-left: 5px; }
.dr-map { position: absolute; left: 22px; bottom: 20px; }
.dr-map canvas { display: block; }
.dr-map i { position: absolute; left: 0; top: 0; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: var(--amber); border: 3px solid var(--i); will-change: transform; }
.dr-map i.is-them { background: var(--sakura); } .dr-map i.is-friend { background: var(--mint); }
.dr-vs { position: absolute; right: 26px; top: 104px; padding: 9px 14px; background: var(--cream); border: 4px solid var(--i); box-shadow: 6px 6px 0 var(--i); transform: rotate(1.2deg); font: 800 14px/1.5 var(--ui-font); min-width: 168px; }
.dr-vs b { display: block; font: 900 italic 22px/1.05 var(--ui-font); }
.dr-gap { height: 12px; margin-top: 6px; border: 3px solid var(--i); background: #fff; position: relative; overflow: hidden; }
.dr-gap i { position: absolute; inset: 0; background: var(--mint); transform-origin: 0 50%; transform: scaleX(0); }
.dr-flash { position: absolute; left: 0; right: 0; top: 29%; text-align: center; font: 900 italic clamp(34px, 6vw, 84px)/1 var(--ui-font); color: var(--amber); -webkit-text-stroke: 12px var(--i); paint-order: stroke fill; text-shadow: 7px 7px 0 var(--i); transform: rotate(-4deg) scale(.7); opacity: 0; }
.dr-flash.is-on { opacity: 1; transform: rotate(-4deg) scale(1); transition: transform .12s cubic-bezier(.2,1.8,.4,1); }
.dr-flash.is-bad { color: #ff6a5c; } .dr-flash.is-good { color: var(--mint); }
.dr-flash small { display: block; margin-top: 5px; font-size: .42em; color: var(--cream); -webkit-text-stroke-width: 8px; }
.dr-tip { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%); width: max-content; max-width: min(640px, 56vw); padding: 11px 18px; background: var(--cream); border: 4px solid var(--i); box-shadow: 6px 6px 0 var(--i); font: 800 15px/1.45 var(--ui-font); text-align: center; white-space: pre-line; }
.dr-credit { position: absolute; right: 26px; bottom: 24px; font-size: 19px; }
.dr-garage, .dr-panel { position: absolute; pointer-events: auto; left: clamp(18px, 4.6vw, 68px); top: 50%; transform: translateY(-50%) rotate(-1deg); width: min(430px, 90vw); max-height: 92vh; overflow: auto; padding: 20px 24px 20px; background: var(--cream); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); }
.dr-kick { font: 900 13px/1.2 var(--ui-font); letter-spacing: .06em; }
.dr h2 { margin: 2px 0 12px; font: 900 italic 42px/1 var(--ui-font); }
.dr h2:is(.is-won, .is-lost) { width: max-content; margin: 6px 0 12px -10px; padding: 7px 16px 8px 12px; background: var(--mint); border: 4px solid var(--i); transform: rotate(-1.5deg); } .dr h2.is-lost { background: var(--sakura); }
.dr-row { display: grid; grid-template-columns: 74px 38px 1fr 38px; align-items: center; gap: 6px; margin: 0 -10px; padding: 6px 10px; border: 3px solid transparent; }
.dr-row.is-on { border-color: var(--i); background: #fff; }
.dr-row > span { font: 900 13px/1 var(--ui-font); }
.dr-row > b { font: 900 italic 21px/1.1 var(--ui-font); text-align: center; }
.dr-row > b small { display: block; font: 800 12px/1.35 var(--ui-font); font-style: normal; }
.dr button { font: 900 15px/1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); padding: 9px 8px; cursor: pointer; box-shadow: 3px 3px 0 var(--i); }
.dr-row button { padding: 9px 0; }
.dr button:hover, .dr button:focus-visible { background: var(--sakura); outline: none; }
.dr .is-go { width: 100%; margin-top: 14px; padding: 15px; font-size: 24px; font-style: italic; background: var(--amber); }
.dr-paints { display: flex; gap: 7px; justify-content: center; margin-top: 5px; }
.dr-paints i { width: 28px; height: 18px; border: 3px solid var(--i); transform: skewX(-14deg); } .dr-paints i.is-on { outline: 3px solid var(--sakura); outline-offset: 1px; }
.dr-help { margin: 12px 0 0; font: 800 12px/1.55 var(--ui-font); white-space: pre-line; }
.dr-big { display: flex; align-items: center; gap: 16px; margin: 6px 0 8px; }
.dr-big b { font: 900 italic 82px/.86 var(--ui-font); } .dr-big i { font: 900 italic 58px/1 var(--ui-font); width: 86px; height: 86px; display: grid; place-items: center; background: var(--mint); border: 5px solid var(--i); transform: rotate(5deg); }
.dr-big i:is(.is-b, .is-c) { background: var(--amber); } .dr-big i:is(.is-d, .is-e) { background: var(--sakura); }
.dr-big span { font: 900 italic 16px/1.25 var(--ui-font); }
.dr-bars[hidden] { display: none; }
.dr-panel { --ri: var(--i); }
.dr-bars div { display: grid; grid-template-columns: 78px 1fr 58px; align-items: center; gap: 8px; font: 900 13px/1.9 var(--ui-font); }
.dr-bars u { height: 14px; border: 3px solid var(--i); background: #fff; position: relative; overflow: hidden; } .dr-bars u i { position: absolute; inset: 0; background: var(--amber); transform-origin: 0 50%; }
.dr-bars em { font-style: normal; text-align: right; font-variant-numeric: tabular-nums; }
.dr-facts { display: flex; flex-wrap: wrap; gap: 6px 20px; margin: 10px 0 0; padding-top: 10px; border-top: 3px solid var(--i); }
.dr-facts b { display: block; font: 900 italic 20px/1.1 var(--ui-font); } .dr-facts span { font: 800 12px/1.2 var(--ui-font); }
.dr-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; margin-top: 14px; } .dr-acts .is-go { grid-column: 1 / -1; margin-top: 0; }
.dr-duel { display: grid; grid-template-columns: 1fr auto 1fr; gap: 4px 12px; align-items: center; font: 900 15px/1.5 var(--ui-font); margin: 6px 0 4px; } .dr-duel > :nth-child(3n) { text-align: right; } .dr-duel b { font: 900 italic 40px/1 var(--ui-font); } .dr-duel em { font-style: normal; font-size: 12px; opacity: .75; }
.dr-touch { position: absolute; inset: 0; }
.dr-steer { position: absolute; left: 0; bottom: 0; width: 46%; height: 66%; pointer-events: auto; touch-action: none; }
.dr-steer i { position: absolute; left: 34%; bottom: 46px; width: 66px; height: 66px; margin-left: -33px; border-radius: 50%; background: rgba(255,250,235,.55); border: 4px solid var(--i); }
.dr-touch button { position: absolute; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; border-radius: 50%; background: rgba(255,250,235,.8); border-width: 4px; font-style: italic; }
.dr-t-gas { right: 20px; bottom: 26px; width: 108px; height: 108px; } .dr-t-brake { right: 140px; bottom: 20px; width: 78px; height: 78px; } .dr-t-hand { right: 128px; bottom: 112px; width: 88px; height: 88px; }
.dr-touch .dr-t-again { left: auto; right: 104px; top: 14px; border-radius: 0; padding: 9px 14px; }
@media (pointer: coarse) { .dr-map { bottom: auto; top: 130px; } .dr-dial { transform: scale(.56); transform-origin: 100% 0; bottom: auto; top: 54px; right: 12px; } .dr-tip { bottom: auto; top: 86px; } .dr-vs { top: 14px; } }
@media (max-height: 620px) { .dr h2 { font-size: 30px; margin-bottom: 6px; } .dr-row { padding: 2px 10px; } .dr-help { display: none; } .dr-big b { font-size: 56px; } .dr-big i { width: 62px; height: 62px; font-size: 40px; } .dr-garage, .dr-panel { padding: 12px 18px; } .dr .is-go { padding: 11px; font-size: 19px; margin-top: 8px; } }
/* a phone on its side: the verdict is two columns, and what is over the road is smaller */
@media (max-height: 480px) {
  .dr-panel { box-sizing: border-box; left: 18px; width: min(780px, calc(100vw - 48px)); display: grid; grid-template-columns: 1fr 1fr; grid-auto-flow: dense; gap: 0 22px; align-items: start; }
  .dr-panel .dr-board:empty { display: none; }
  .dr-panel .dr-kick { grid-column: 1 / -1; }
  .dr-panel > :is(h2, .dr-big, .dr-duel, .dr-facts) { grid-column: 1; }
  .dr-panel > :is(.dr-bars, .dr-board, .dr-acts) { grid-column: 2; }
  .dr-duel b { font-size: 32px; }
  .dr-panel .dr-acts { grid-template-columns: 1fr 1fr 1fr; gap: 7px; margin-top: 9px; } .dr-panel .dr-acts button:not(.is-go) { font-size: 12.5px; padding: 9px 2px; }
  .dr-slide { transform: scale(.7); transform-origin: 50% 0; top: 4%; }
  .dr-vs { min-width: 0; padding: 5px 10px; top: 76px; font-size: 12px; }
  .dr-vs b { font-size: 16px; }
  .dr-score { min-width: 0; padding: 5px 14px 5px 10px; box-shadow: 4px 4px 0 var(--i); } .dr-score b { font-size: 27px; }
  .dr-map { transform: scale(.7); transform-origin: 0 100%; }
  .dr-dial { transform: scale(.66); transform-origin: 100% 100%; }
}
@media (max-height: 480px) and (pointer: coarse) { .dr-map { transform-origin: 0 0; top: 116px; } .dr-dial { transform: scale(.44); transform-origin: 100% 0; top: 146px; } .dr-vs { top: 62px; } .dr-score { top: 52px; } }
@media (prefers-reduced-motion: reduce) { .dr-x.is-pop { animation: none; } .dr-flash.is-on { transition: none; } }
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
export const big = (n) => Math.round(n).toLocaleString('en-US');

/* The dial: from a little past seven o'clock round to four. */
const A0 = 140;
const A1 = 395;
const MAP_W = 178;
const MAP_H = 132;

export class DriveHud {
  constructor(root, course) {
    if (!document.getElementById('drive-css')) {
      const s = el('style');
      s.id = 'drive-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.last = {};
    const box = el('div', 'dr');
    this.box = box;
    const score = el('div', 'dr-score');
    this.points = el('b', '', '0');
    this.under = el('span', '', '');
    score.append(this.points, this.under);
    this.score = score;

    this.slide = el('div', 'dr-slide');
    this.pot = el('div', 'dr-pot dr-line', '0');
    this.x = el('div', 'dr-x', 'x1');
    const arc = el('div', 'dr-arc');
    this.arc = el('i');
    arc.append(this.arc, el('u'));
    this.deg = el('div', 'dr-deg dr-line', '');
    this.slide.append(this.pot, this.x, arc, this.deg);

    this.dial = el('div', 'dr-dial');
    this.dial.innerHTML = this.face();
    this.needle = el('div', 'dr-needle');
    this.gear = el('div', 'dr-gear', 'N');
    this.kmh = el('div', 'dr-kmh dr-line');
    this.kmhN = el('span', '', '0');
    this.kmh.append(this.kmhN, el('small', '', 'km/h'));
    this.dial.append(this.needle, this.gear, this.kmh);

    this.map = el('div', 'dr-map');
    this.dots = [];
    this.drawMap(course);

    this.vs = el('div', 'dr-vs');
    this.vsName = el('b', '', '');
    this.vsLine = el('span', '', '');
    const gap = el('div', 'dr-gap');
    this.gapFill = el('i');
    gap.append(this.gapFill);
    this.vs.append(this.vsName, this.vsLine, gap);
    this.gapBar = gap;
    this.vs.hidden = true;

    this.flashBox = el('div', 'dr-flash', '');
    this.tip = el('div', 'dr-tip', '');
    this.tip.hidden = true;
    this.credit = el('div', 'dr-credit dr-line', '');
    this.garage = el('div', 'dr-garage');
    this.garage.hidden = true;
    this.panel = el('div', 'dr-panel');
    this.panel.hidden = true;
    this.play = [score, this.slide, this.dial, this.map];
    box.append(score, this.slide, this.dial, this.map, this.vs, this.flashBox, this.tip, this.credit, this.garage, this.panel);
    root.append(box);
    this.flashMs = 0;
  }

  face() {
    const P = (a, r) => {
      const t = (a * Math.PI) / 180;
      return `${(104 + Math.cos(t) * r).toFixed(1)} ${(104 + Math.sin(t) * r).toFixed(1)}`;
    };
    const arc = (a, b, r) => `M${P(a, r)} A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${P(b, r)}`;
    let ticks = '';
    for (let i = 0; i <= 8; i += 1) {
      const a = A0 + ((A1 - A0) * i) / 8;
      ticks += `<path d="M${P(a, 74)} L${P(a, 88)}" stroke="#fff6e0" stroke-width="5"/>`;
      if (i % 2 === 0) {
        const [x, y] = P(a, 62).split(' ');
        ticks += `<text x="${x}" y="${Number(y) + 6}" text-anchor="middle" font-size="17" font-weight="900" font-style="italic" fill="#fff6e0">${i}</text>`;
      }
    }
    const red = A0 + (A1 - A0) * 0.88;
    return `<svg viewBox="0 0 208 208"><path d="${arc(A0 - 6, A1 + 6, 84)}" fill="none" stroke="#1d1a2b" stroke-width="42" stroke-linecap="round" opacity=".86"/><path d="${arc(A0, A1, 96)}" fill="none" stroke="#fff6e0" stroke-width="5"/><path d="${arc(red, A1, 93)}" fill="none" stroke="#ff5a4d" stroke-width="11"/>${ticks}</svg>`;
  }

  drawMap(C) {
    const k = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const c = document.createElement('canvas');
    c.width = MAP_W * k;
    c.height = MAP_H * k;
    c.style.width = `${MAP_W}px`;
    c.style.height = `${MAP_H}px`;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < C.n; i += 1) {
      x0 = Math.min(x0, C.x[i]);
      x1 = Math.max(x1, C.x[i]);
      z0 = Math.min(z0, C.z[i]);
      z1 = Math.max(z1, C.z[i]);
    }
    const s = Math.min((MAP_W - 26) / (x1 - x0), (MAP_H - 26) / (z1 - z0));
    this.mapAt = {
      s, x: MAP_W / 2 - ((x0 + x1) / 2) * s, z: MAP_H / 2 - ((z0 + z1) / 2) * s,
    };
    const g = c.getContext('2d');
    g.scale(k, k);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const line = (w, colour) => {
      g.beginPath();
      for (let i = 0; i < C.n; i += 1) {
        g.lineTo(C.x[i] * s + this.mapAt.x, C.z[i] * s + this.mapAt.z);
      }
      if (C.closed) {
        g.closePath();
      }
      g.lineWidth = w;
      g.strokeStyle = colour;
      g.stroke();
    };
    line(14, '#1d1a2b');
    line(7, '#fff6e0');
    for (const m of C.marks) {
      g.fillStyle = m.kind === 'clip' ? '#f0567f' : '#ffb03a';
      g.beginPath();
      g.arc(m.x * s + this.mapAt.x, m.z * s + this.mapAt.z, m.kind === 'clip' ? 3 : 2.4, 0, Math.PI * 2);
      g.fill();
    }
    this.map.append(c);
  }

  /* Who is where: [{ x, z, kind }], kind '' for the driver. */
  put(list) {
    const A = this.mapAt;
    for (let i = 0; i < list.length || i < this.dots.length; i += 1) {
      let d = this.dots[i];
      const q = list[i];
      if (!d) {
        d = { e: el('i'), k: null, on: true };
        this.dots.push(d);
        this.map.append(d.e);
      }
      const on = Boolean(q);
      if (d.on !== on) {
        d.on = on;
        d.e.hidden = !on;
      }
      if (!on) {
        continue;
      }
      if (d.k !== q.kind) {
        d.k = q.kind;
        d.e.className = q.kind ? `is-${q.kind}` : '';
      }
      d.e.style.transform = `translate(${(q.x * A.s + A.x).toFixed(1)}px, ${(q.z * A.s + A.z).toFixed(1)}px)`;
    }
  }

  text(k, node, text) {
    if (this.last[k] !== text) {
      this.last[k] = text;
      node.textContent = text;
    }
  }

  flash(text, small = '', tone = '', ms = 1100) {
    this.flashMs = ms;
    this.flashBox.className = `dr-flash${tone ? ` is-${tone}` : ''}`;
    this.flashBox.textContent = text;
    if (small) {
      this.flashBox.append(el('small', '', small));
    }
    /* so the same word twice is still two arrivals */
    void this.flashBox.offsetWidth;
    this.flashBox.classList.add('is-on');
  }

  /* Once a frame while driving. */
  frame(dtMs, car, judge, spec) {
    if (this.flashMs > 0) {
      this.flashMs -= dtMs;
      if (this.flashMs <= 0) {
        this.flashBox.classList.remove('is-on');
      }
    }
    const L = this.last;
    const u = Math.min(1.03, car.rpm / (spec.redline * 1.06));
    const a = Math.round((A0 + (A1 - A0) * u) * 2) / 2;
    if (L.needle !== a) {
      L.needle = a;
      this.needle.style.transform = `rotate(${a}deg)`;
    }
    const red = car.rpm > spec.redline * 0.93;
    if (L.red !== red) {
      L.red = red;
      this.dial.classList.toggle('is-red', red);
    }
    this.text('gear', this.gear, car.gear < 0 ? 'R' : String(car.gear || 'N'));
    this.text('kmh', this.kmhN, String(Math.round(car.speed * 3.6)));
    if (!judge) {
      return;
    }
    this.text('points', this.points, big(judge.points));
    const on = judge.sliding;
    if (L.on !== on) {
      L.on = on;
      this.slide.classList.toggle('is-on', on);
    }
    if (on) {
      const deg = Math.round(Math.abs(car.slip) * 57.3);
      this.text('pot', this.pot, big(Math.round(judge.pot / 10) * 10));
      this.text('deg', this.deg, `${deg}\u00b0`);
      const w = Math.round(100 * Math.min(1, deg / 84)) / 100;
      if (L.arc !== w) {
        L.arc = w;
        this.arc.style.transform = `scaleX(${w})`;
      }
      const x = `x${Math.floor(judge.x)}`;
      if (L.x !== x) {
        const more = L.x && Number(x.slice(1)) > Number(L.x.slice(1));
        L.x = x;
        this.x.textContent = x;
        if (more) {
          this.x.classList.remove('is-pop');
          void this.x.offsetWidth;
          this.x.classList.add('is-pop');
        }
      }
    }
  }

  gapTo(share, tone) {
    const w = Math.round(share * 50) / 50;
    if (this.last.gap !== w) {
      this.last.gap = w;
      this.gapFill.style.transform = `scaleX(${w})`;
    }
    if (this.last.tone !== tone) {
      this.last.tone = tone;
      this.gapFill.style.background = tone;
    }
  }

  playing(on) {
    for (const e of this.play) {
      e.hidden = !on;
    }
  }

  button(text, fn, cls = '') {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      b.blur();
      fn();
    });
    return b;
  }

  dispose() {
    this.box.remove();
  }
}
