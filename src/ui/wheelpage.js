/*
 * wheelpage.js: setting up a steering wheel, its pedals and its shifter, for
 * every game in here with a car in it.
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
 *
 * It learns by being shown. Nobody is asked which axis their brake is on:
 * they are asked to press the brake, and what moved is the brake. The same
 * way the turn a wheel is set to in its maker's own app is found by turning
 * it a quarter round, and which way its motor runs by a small nudge with the
 * hands off it.
 *
 * It is opened over a game's garage and closes back onto it. The wheel is
 * src/input/wheel.js, the one there is.
 *
 *   openWheelPage(root, wheel, { done(ready), seat })   returns { close }
 *
 * `seat` is the game's own { wide, glance, bare, keep() }: how much its driver's
 * seat sees up and down in degrees, how far the head turns into a slide, and
 * whether the wheel on the screen is put away.
 */

import { tr } from '../i18n/i18n.js';

const CSS = `
.wh { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; padding: 14px; background: rgba(22,18,36,.62); pointer-events: auto; --i: #1d1a2b; --cream: #fff6e0; --sakura: #ffb7cd; --mint: #8fe3c0; --amber: #ffc24b; color: var(--i); }
.wh-sheet { box-sizing: border-box; width: min(640px, 100%); max-height: 100%; overflow: auto; padding: 22px 26px 24px; background: var(--cream); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); transform: rotate(-.6deg); font: 800 15px/1.45 var(--ui-font); }
.wh .wh-kick { font: 900 13px/1.2 var(--ui-font); }
.wh h2 { margin: 2px 0 10px; font: 900 italic 36px/1.05 var(--ui-font); }
.wh p { margin: 0 0 12px; max-width: 54ch; }
.wh-face { display: grid; grid-template-columns: 132px 1fr; gap: 20px; align-items: center; margin: 12px 0; padding: 12px 14px; background: #fff; border: 4px solid var(--i); }
.wh-face svg { width: 132px; height: 132px; display: block; }
.wh-bars div { display: grid; grid-template-columns: 84px 1fr 50px; gap: 8px; align-items: center; font: 900 13px/1.9 var(--ui-font); }
.wh-bars u { height: 14px; border: 3px solid var(--i); background: var(--cream); overflow: hidden; position: relative; }
.wh-bars u i { position: absolute; inset: 0; background: var(--amber); transform-origin: 0 50%; transform: scaleX(0); }
.wh-bars .is-force i { background: var(--mint); left: 50%; }
.wh-bars .is-force.is-most i { background: #ff6a5c; }
.wh-bars em { font-style: normal; text-align: right; font-variant-numeric: tabular-nums; }
.wh-acts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
.wh button { font: 900 15px/1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); padding: 12px 14px; cursor: pointer; box-shadow: 3px 3px 0 var(--i); }
.wh button:hover, .wh button:focus-visible { background: var(--sakura); outline: none; }
.wh button.is-go { background: var(--amber); font-style: italic; font-size: 19px; padding: 14px 22px; }
.wh-steps { display: flex; gap: 5px; margin: 0 0 12px; } .wh-steps i { height: 9px; flex: 1; border: 3px solid var(--i); background: #fff; } .wh-steps i.is-in { background: var(--mint); } .wh-steps i.is-at { background: var(--amber); }
.wh-set { display: grid; grid-template-columns: 150px 1fr 74px; gap: 9px 12px; align-items: center; margin: 4px 0; font: 900 14px/1.2 var(--ui-font); }
.wh-set input { width: 100%; accent-color: #f0567f; margin: 0; }
.wh-set em { font-style: normal; text-align: right; font-variant-numeric: tabular-nums; }
.wh-list { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; margin: 14px 0 0; padding-top: 12px; border-top: 3px solid var(--i); }
.wh-list div { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; font: 900 13px/1.2 var(--ui-font); } .wh-list button { padding: 7px 9px; font-size: 13px; }
.wh-list small { display: block; font: 800 12px/1.3 var(--ui-font); }
@media (max-width: 560px) { .wh-face { grid-template-columns: 1fr; justify-items: center; } .wh-bars { width: 100%; } .wh-list { grid-template-columns: 1fr; } .wh-set { grid-template-columns: 1fr 74px; } .wh-set input { grid-row: 2; grid-column: 1 / -1; } }
`;

const DEG = 180 / Math.PI;

/* What is learnt, in the order a driver sits down to it. `need` has no Skip. */
const STEPS = [
  { k: 'gas', name: 'Gas', say: 'Press the gas all the way down, then let it go.', need: true },
  { k: 'brake', name: 'Brake', say: 'Press the brake as hard as you ever will, then let it go.', need: true },
  { k: 'clutch', name: 'Clutch', say: 'Press the clutch all the way down, then let it go.' },
  { k: 'hand', name: 'Hand brake', say: 'Pull the hand brake, then let it go. A button will do.' },
  { k: 'up', name: 'Gear up', say: 'Pull the paddle, or push the lever, for the next gear up.', press: true },
  { k: 'down', name: 'Gear down', say: 'And the one for the next gear down.', press: true },
];
const MORE = [
  { k: 'restart', name: 'Restart', say: 'Press the button that puts you back on the line.', press: true },
  { k: 'view', name: 'Camera', say: 'Press the button that changes the camera.', press: true },
];
const GATE = ['1', '2', '3', '4', '5', '6', 'r'].map((g) => ({
  k: `g${g}`, name: g === 'r' ? 'Reverse' : `Gear ${g}`, say: g === 'r' ? 'Put the lever in reverse.' : `Put the lever in ${g}.`, press: true,
}));

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (text !== undefined) {
    e.textContent = text;
  }
  return e;
};

/*
 * WHAT MOVED. Told of every source once a frame, it finds the control that
 * went a long way from where it sat and came back, or the button that was
 * pressed. Where it came to rest is its nothing, because a browser says 0
 * for a pedal nobody has touched yet, whatever it will say afterwards.
 */
export class Learn {
  constructor({ press = false, not = [] } = {}) {
    this.press = press;
    this.not = not;
    this.seen = new Map();
    this.t = 0;
  }

  taken(dev, kind, i) {
    return this.not.some((b) => b && b.dev === dev && b[kind] === i);
  }

  /* `dt` ms. Returns what to bind, once it is sure, or null. */
  look(list, dt) {
    this.t += dt;
    for (const s of list) {
      let m = this.seen.get(s.id);
      if (!m) {
        m = { a: [], b: [] };
        this.seen.set(s.id, m);
      }
      for (let i = 0; i < s.buttons.length; i += 1) {
        const q = s.buttons[i];
        const v = q === undefined ? 0 : (typeof q === 'number' ? q : (q.pressed ? 1 : q.value));
        const was = m.b[i];
        m.b[i] = v;
        /* down already when it was asked is not an answer */
        if (was !== undefined && was < 0.3 && v > 0.6 && !this.taken(s.id, 'button', i)) {
          return { dev: s.id, button: i };
        }
      }
      if (this.press) {
        continue;
      }
      for (let i = 0; i < s.axes.length; i += 1) {
        const v = s.axes[i];
        if (typeof v !== 'number' || this.taken(s.id, 'axis', i)) {
          continue;
        }
        let q = m.a[i];
        if (!q) {
          q = {
            from: v, far: v, at: v, still: 0,
          };
          m.a[i] = q;
          continue;
        }
        if (q.from === 0 && q.far === 0 && Math.abs(v) > 0.5) {
          /* its first word, and where it really was */
          q.from = v;
          q.far = v;
        }
        if (Math.abs(v - q.from) > Math.abs(q.far - q.from)) {
          q.far = v;
        }
        q.still = Math.abs(v - q.at) < 0.02 ? q.still + dt : 0;
        q.at = q.still ? q.at : v;
        /* let go: it went out a long way, came back and lies still. Held
         * down, or half way up, it has not come back. */
        const out = Math.abs(q.far - q.from);
        if (q.still > 260 && out > 0.3 && Math.abs(q.from - v) < out * 0.2) {
          const { far } = q;
          const d = far - v;
          return {
            dev: s.id, axis: i, from: v + d * 0.03, to: far - d * 0.02,
          };
        }
      }
    }
    return null;
  }
}

/* The wheel's own axis: what went furthest while it was turned, and what a
 * quarter turn is on it. */
export class LearnTurn {
  constructor() {
    this.seen = new Map();
    this.best = null;
  }

  look(list) {
    for (const s of list) {
      for (let i = 0; i < s.axes.length; i += 1) {
        const v = s.axes[i];
        if (typeof v !== 'number') {
          continue;
        }
        const k = `${s.id}|${i}`;
        const q = this.seen.get(k);
        if (!q) {
          this.seen.set(k, { from: v });
          continue;
        }
        const d = v - q.from;
        q.d = d;
        if (Math.abs(d) > 0.05 && (!this.best || this.best.k === k || Math.abs(d) > Math.abs(this.best.d) * 1.15)) {
          this.best = {
            k, dev: s.id, axis: i, d, v,
          };
        }
      }
    }
    return this.best;
  }

  /* Every other axis that went with it: the same wheel told of twice, by
   * the browser's own list as well as by the base. */
  twins() {
    const out = [];
    for (const [k, q] of this.seen) {
      if (Math.abs(q.d || 0) > 0.05 && k !== this.best.k) {
        const at = k.lastIndexOf('|');
        out.push({ dev: k.slice(0, at), axis: Number(k.slice(at + 1)) });
      }
    }
    return out;
  }

  /* What a wheel turned a quarter right, from `from`, is set to: whole tens
   * of degrees, and one of the usual ones if it is near it. */
  range() {
    const b = this.best;
    if (!b || Math.abs(b.d) < 0.06) {
      return 0;
    }
    const r = 180 / Math.abs(b.d);
    for (const u of [270, 360, 540, 720, 900, 1080, 1440, 1800, 2520]) {
      if (Math.abs(r - u) < u * 0.09) {
        return u;
      }
    }
    return Math.round(r / 10) * 10;
  }
}

export function openWheelPage(root, wheel, { done, seat = null } = {}) {
  if (!document.getElementById('wh-css')) {
    const st = el('style');
    st.id = 'wh-css';
    st.textContent = CSS;
    document.head.append(st);
  }
  const box = el('div', 'wh');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Steering wheel');
  const sheet = el('div', 'wh-sheet');
  box.append(sheet);
  root.append(box);

  let raf = 0;
  let was = performance.now();
  let tick = null;
  let onKey = null;
  let closed = false;
  const cfg = wheel.cfg;

  const button = (text, fn, cls) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      fn();
    });
    return b;
  };
  const page = (kick, title, ...what) => {
    sheet.replaceChildren(el('div', 'wh-kick', kick), el('h2', '', title), ...what);
    sheet.scrollTop = 0;
    const go = sheet.querySelector('.is-go');
    if (go) {
      go.focus({ preventScroll: true });
    }
  };
  const acts = (...b) => {
    const a = el('div', 'wh-acts');
    a.append(...b.filter(Boolean));
    return a;
  };
  const close = () => {
    if (closed) {
      return;
    }
    closed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', keys, true);
    wheel.calm();
    box.remove();
    if (done) {
      done(wheel.ready);
    }
  };
  function keys(e) {
    if (e.code === 'Tab') {
      return;
    }
    e.stopPropagation();
    if (e.code === 'Escape') {
      e.preventDefault();
      close();
    } else if (onKey && (e.code === 'Space' || e.code === 'Enter') && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) {
      e.preventDefault();
      onKey();
    }
  }
  window.addEventListener('keydown', keys, true);

  const frame = (t) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(100, t - was);
    was = t;
    wheel.read();
    if (tick) {
      tick(dt);
    }
  };

  /* -------------------------------------------------- the first page */

  const WHY = {
    none: 'No wheel was picked. Turn it on, plug it in by USB and try again.',
    refused: 'Your browser did not open the wheel. Try again, and pick it from the list.',
    unknown: 'That one has no axis to steer with. Pick the wheel base itself.',
    busy: 'Another program has the wheel to itself. Close it and try again.',
    quiet: 'It steers, but how to push it is not known yet, so there is no force feedback.',
    lost: 'The wheel stopped answering. Check its cable and power, then connect it again.',
  };

  const hello = (why = '') => {
    tick = null;
    onKey = null;
    const can = wheel.canPush;
    page(
      'Steering wheel',
      'Connect your wheel',
      el('p', '', can
        ? 'Turn it on and plug it in. Your browser asks which one it is: pick the wheel base. After that it is remembered.'
        : 'This browser can read a wheel but cannot push it. For force feedback play in Chrome or Edge, or get WebFPV on Steam.'),
      why ? el('p', 'wh-why', WHY[why] || '') : '',
      acts(
        can ? button('Connect', async () => {
          const ok = await wheel.connect();
          if (closed) {
            return;
          }
          if (ok) {
            straight(wheel.why);
          } else {
            hello(wheel.why);
          }
        }, 'is-go') : null,
        button(can ? 'Go on without force feedback' : 'Set it up', () => straight(''), can ? '' : 'is-go'),
        button('Back', close),
      ),
    );
  };

  /* -------------------------------------------------- how far it turns */

  const FACE = '<svg viewBox="0 0 132 132"><g class="wh-rim"><circle cx="66" cy="66" r="52" fill="none" stroke="#1d1a2b" stroke-width="19"/><circle cx="66" cy="66" r="52" fill="none" stroke="#4a4566" stroke-width="9"/><path d="M20 62h92M66 66v50" stroke="#1d1a2b" stroke-width="13"/><circle cx="66" cy="65" r="15" fill="#ffc24b" stroke="#1d1a2b" stroke-width="5"/><path d="M58 7h16v16H58z" fill="#f0567f" stroke="#1d1a2b" stroke-width="4"/></g></svg>';

  const straight = (why) => {
    onKey = null;
    tick = null;
    const next = () => quarter(why);
    page(
      wheel.name || 'Steering wheel',
      'Set it straight',
      why === 'quiet' ? el('p', '', WHY.quiet) : '',
      el('p', '', 'Turn the wheel until it points straight ahead, and let go of the pedals.'),
      acts(button('It is straight', next, 'is-go'), button('Back', close)),
    );
    onKey = next;
  };

  const quarter = (why) => {
    const L = new LearnTurn();
    const face = el('div', 'wh-face');
    face.innerHTML = FACE;
    const said = el('b', '', 'Turn it now');
    face.append(said);
    const rim = face.querySelector('.wh-rim');
    rim.style.transformOrigin = '66px 66px';
    const go = button('It is a quarter round', () => next(), 'is-go');
    const next = () => {
      const r = L.range();
      if (!r || r > 2900) {
        said.textContent = tr('Nothing has turned yet. If this is the first time, press any button on the wheel, then turn it.');
        return;
      }
      const b = L.best;
      wheel.save({
        range: r,
        twins: L.twins(),
        binds: {
          ...cfg.binds,
          /* a wheel that counts the other way is turned over here, once */
          steer: { dev: b.dev, axis: b.axis, way: b.d > 0 ? 1 : -1 },
        },
      });
      learn(STEPS, 0, () => (wheel.speak ? nudge() : sheetOf()));
    };
    page(
      wheel.name || 'Steering wheel',
      'A quarter turn right',
      el('p', '', 'Turn it a quarter to the right, so the top is where the right side was, and hold it there.'),
      face,
      acts(go, button('Start again', () => straight(why)), button('Back', close)),
    );
    onKey = next;
    tick = () => {
      const b = L.look(wheel.sources());
      if (b) {
        said.textContent = tr(`Set to ${L.range() || '?'}\u00b0 from end to end`);
        rim.style.transform = `rotate(${Math.min(170, (Math.abs(b.d) * (L.range() || 900)) / 2).toFixed(0)}deg)`;
      }
    };
  };

  /* -------------------------------------------------- the rest of it */

  const learn = (list, i, then) => {
    onKey = null;
    if (i >= list.length) {
      then();
      return;
    }
    const q = list[i];
    const steps = el('div', 'wh-steps');
    list.forEach((x, k) => steps.append(el('i', k < i ? 'is-in' : (k === i ? 'is-at' : ''))));
    const not = Object.entries(cfg.binds).filter(([k]) => k !== q.k && !list.slice(i).some((x) => x.k === k)).map(([, b]) => b).concat(cfg.twins || []);
    const L = new Learn({ press: q.press, not });
    const said = el('p', 'wh-said', q.say);
    page(
      wheel.name || 'Steering wheel',
      q.name,
      list.length > 1 ? steps : '',
      said,
      acts(
        q.need ? null : button('I do not have one', () => {
          const binds = { ...cfg.binds };
          delete binds[q.k];
          wheel.save({ binds });
          tick = null;
          learn(list, i + 1, then);
        }),
        button('Back', close),
      ),
    );
    tick = (dt) => {
      const b = L.look(wheel.sources(), dt);
      if (b) {
        tick = null;
        wheel.save({ binds: { ...cfg.binds, [q.k]: b } });
        said.textContent = tr('Got it.');
        setTimeout(() => {
          if (!closed) {
            learn(list, i + 1, then);
          }
        }, 260);
      }
    };
  };

  /* -------------------------------------------------- which way it pushes */

  const nudge = () => {
    onKey = null;
    tick = null;
    const said = el('p', '', 'Take your hands off the wheel. It will turn itself a little, once.');
    const go = button('Hands are off', () => {
      const s0 = cfg.strength;
      const from = wheel.angle;
      let ms = 0;
      let most = 0;
      go.disabled = true;
      cfg.strength = 1;
      const end = (moved) => {
        tick = null;
        cfg.strength = s0;
        wheel.calm();
        go.disabled = false;
        if (Math.abs(moved) * DEG < 3) {
          said.textContent = tr('It did not move. Check that it is switched on and that its emergency stop is out, then try again.');
          return;
        }
        if (moved < 0) {
          wheel.save({ flip: -cfg.flip });
        } else {
          wheel.save();
        }
        sheetOf('It pushes the right way.');
      };
      tick = (dt) => {
        ms += dt;
        const d = wheel.angle - from;
        most = Math.abs(d) > Math.abs(most) ? d : most;
        /* harder the longer it has not moved, up to a third of a gentle
         * corner, and no further round than the breadth of a hand */
        if (Math.abs(most) * DEG > 6 || ms > 2600) {
          end(most);
          return;
        }
        wheel.push(Math.min(3, 0.6 + ms * 0.0012), 0);
      };
    }, 'is-go');
    page(wheel.name || 'Steering wheel', 'Hands off', said, acts(go, button('Skip', () => sheetOf()), button('Back', close)));
  };

  /* -------------------------------------------------- what it is set to */

  const sheetOf = (note = '') => {
    onKey = null;
    const face = el('div', 'wh-face');
    face.innerHTML = FACE;
    const rim = face.querySelector('.wh-rim');
    rim.style.transformOrigin = '66px 66px';
    const bars = el('div', 'wh-bars');
    const bar = {};
    for (const [k, name] of [['gas', 'Gas'], ['brake', 'Brake'], ['clutch', 'Clutch'], ['hand', 'Hand brake']]) {
      if (cfg.binds[k]) {
        const d = el('div');
        const u = el('u');
        const f = el('i');
        const n = el('em', '', '0');
        u.append(f);
        d.append(el('span', '', name), u, n);
        bars.append(d);
        bar[k] = [f, n];
      }
    }
    face.append(bars);
    const set = el('div', 'wh-set');
    const slide = (name, lo, hi, step, get, put, show) => {
      const r = el('input');
      r.type = 'range';
      r.min = lo;
      r.max = hi;
      r.step = step;
      r.value = get();
      r.setAttribute('aria-label', name);
      const n = el('em', '', show(get()));
      r.addEventListener('input', () => {
        put(Number(r.value));
        n.textContent = tr(show(get()));
        wheel.save();
        if (seat) {
          seat.keep();
        }
      });
      set.append(el('span', '', name), r, n);
    };
    if (wheel.speak) {
      slide('Force', 0, 1.5, 0.05, () => cfg.strength, (v) => {
        cfg.strength = v;
      }, (v) => `${Math.round(v * 100)}%`);
      slide('Your wheel\u2019s most', 2, 30, 0.5, () => wheel.peak, (v) => {
        cfg.peak = v;
      }, (v) => `${v} Nm`);
      slide('Damping', 0, 0.5, 0.02, () => cfg.damp, (v) => {
        cfg.damp = v;
      }, (v) => `${Math.round(v * 200)}%`);
    }
    slide('Brake curve', 1, 3, 0.1, () => cfg.brakeCurve, (v) => {
      cfg.brakeCurve = v;
    }, (v) => (v < 1.05 ? 'Straight' : v.toFixed(1)));
    if (seat) {
      /* how it looks from the driver's seat, for a screen that stands where a
       * windscreen would */
      slide('View, up and down', 28, 90, 1, () => seat.wide, (v) => {
        seat.wide = v;
      }, (v) => `${Math.round(v)}\u00b0`);
      if (seat.glance !== undefined) {
        slide('Look into the slide', 0, 1, 0.05, () => seat.glance, (v) => {
          seat.glance = v;
        }, (v) => `${Math.round(v * 100)}%`);
      }
    }
    const list = el('div', 'wh-list');
    const one = (name, text, label, fn) => {
      const d = el('div');
      const t = el('span', '', name);
      t.append(el('small', '', text));
      d.append(t, button(label, fn));
      list.append(d);
    };
    const again = (q) => () => learn(q, 0, () => sheetOf());
    one('Wheel', `${cfg.range}\u00b0 from end to end`, 'Again', () => straight(''));
    one('Pedals and gears', ['gas', 'brake', 'clutch', 'hand', 'up'].filter((k) => cfg.binds[k]).length > 2 ? 'Set' : 'Gas and brake', 'Again', again(STEPS));
    one('Gear lever with a gate', cfg.binds.g1 ? 'Set' : 'None', cfg.binds.g1 ? 'Take off' : 'Set up', cfg.binds.g1 ? () => {
      const binds = { ...cfg.binds };
      GATE.forEach((g) => delete binds[g.k]);
      wheel.save({ binds });
      sheetOf();
    } : again(GATE));
    one('Restart and camera', cfg.binds.restart || cfg.binds.view ? 'Set' : 'On the keyboard', 'Set up', again(MORE));
    if (seat) {
      one('Wheel on the screen', seat.bare ? 'Off: yours is in your hands' : 'On', seat.bare ? 'Show it' : 'Hide it', () => {
        seat.bare = !seat.bare;
        seat.keep();
        sheetOf();
      });
    }
    if (wheel.speak) {
      one('Which way it pushes', 'Tried with a small nudge', 'Try it', nudge);
    } else if (wheel.canPush) {
      one('Force feedback', 'Not connected', 'Connect', () => hello());
    }
    page(
      'Steering wheel',
      wheel.name || 'Your wheel',
      note ? el('p', '', note) : '',
      face,
      set,
      list,
      acts(button('Done', close, 'is-go')),
    );
    tick = () => {
      const o = wheel.read();
      rim.style.transform = `rotate(${(o.angle * DEG).toFixed(1)}deg)`;
      for (const k of Object.keys(bar)) {
        bar[k][0].style.transform = `scaleX(${o[k].toFixed(2)})`;
        bar[k][1].textContent = Math.round(o[k] * 100);
      }
    };
  };

  raf = requestAnimationFrame(frame);
  if (wheel.ready) {
    sheetOf(wheel.why && WHY[wheel.why] ? WHY[wheel.why] : '');
  } else {
    hello();
  }
  return { close, box };
}
