/*
 * wheel.js: a real steering wheel with force feedback, its pedals, its
 * shifter and its hand brake, for any game in here with a car in it.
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
 * TWO WAYS IN, both used at once.
 *
 *   The Gamepad API reads anything: pedals on their own cable, a shifter, a
 *   hand brake, in every browser. It cannot push a wheel.
 *
 *   WebHID (Chrome, Edge, Opera and the Steam edition) opens the wheel base
 *   itself after one press by the pilot, and from then on without one. It
 *   gives the angle at the wheel's full resolution as often as the base
 *   sends it, which is many times a frame, and it is the only road by which
 *   a page can turn a rim. Nothing here asks for it, loads it or listens to
 *   it until a pilot has set a wheel up: with none, this file is not even
 *   fetched.
 *
 * WHAT IT SPEAKS, by what the base says of itself:
 *   simagic  Alpha Mini, Alpha, Alpha U and the EVO bases. Their own reports,
 *            worked out by JacKeTUs for the Linux driver, simagic-ff (GPL-2.0
 *            or later, https://github.com/JacKeTUs/simagic-ff). The report
 *            numbers and layouts below are from there.
 *   pid      the USB standard for force feedback, read out of the base's own
 *            description: Moza, Asetek, Simucube, VRS, Cammus, the older
 *            Simagic firmware and most others.
 *   logitech the classic seven byte commands: G25, G27, G29, Driving Force.
 *
 * HOW A PUSH GETS THERE. The car is stepped 480 times a second but in a
 * bundle each frame, so its torque is known once a frame, and a wheel driven
 * at 60 Hz by a spring this stiff would shake. So push() takes the torque AND
 * how it changes with the angle, and each time the base reports where it is,
 * between frames, the force is worked out again for where the rim is NOW,
 * less a little for how fast it turns. It is sent at most 500 times a second
 * and never queued: while one is on its way the next waits and only the
 * newest goes.
 *
 * SAFE HANDS. The force comes in from nothing over most of a second. It is
 * zero when the page is hidden or loses focus, on a pause, on leaving, and a
 * seventh of a second after the game last said anything, whatever the reason.
 * On a base that lets an effect have an end it has one, two seconds, wound
 * on while the game runs: a browser that dies lets go of the wheel.
 *
 *   const w = new Wheel(store)          store { get(), set(o) }, the set up
 *   await w.wake()                      the wheel set up before, no press
 *   await w.connect()                   asks the browser's own question; must
 *                                       be called in a press. true or false
 *   w.read()                            { on, steer -1..1, angle rad, right
 *                                       positive, gas, brake, clutch, hand
 *                                       0..1, up, down, gear, menu {} }
 *   w.setLock(degrees)                  the car's rim, straight to full lock
 *   w.push(nm, k, oil)                  N m at the rim, right positive, its
 *                                       change for each radian, and the car's
 *                                       own damper, N m for a radian a second
 *   w.calm()                            let go, now
 *   w.close()
 */

import { cleanBinds, padSources, valueOf } from './rig.js';

const DEG = 180 / Math.PI;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/* The bases known by number: vendor, product (null for all of it), how it
 * is spoken to, the N m it has, and what to call it. */
const BASES = [
  [0x0483, 0x0522, 'simagic', 10, 'Simagic Alpha'],
  [0x3670, 0x0500, 'simagic', 9, 'Simagic EVO Sport'],
  [0x3670, 0x0501, 'simagic', 12, 'Simagic EVO'],
  [0x3670, 0x0502, 'simagic', 18, 'Simagic EVO Pro'],
  [0x3670, null, 'simagic', 12, 'Simagic'],
  [0x346e, 0x0005, 'pid', 3.9, 'Moza R3'],
  [0x346e, 0x0004, 'pid', 5.5, 'Moza R5'],
  [0x346e, 0x0002, 'pid', 9, 'Moza R9'],
  [0x346e, 0x0006, 'pid', 12, 'Moza R12'],
  [0x346e, 0x0000, 'pid', 16, 'Moza R16'],
  [0x346e, null, 'pid', 9, 'Moza'],
  [0x2433, null, 'pid', 18, 'Asetek'],
  [0x16d0, null, 'pid', 17, 'Simucube'],
  [0x0483, 0xa355, 'pid', 20, 'VRS DirectForce'],
  [0x3416, null, 'pid', 8, 'Cammus'],
  [0x046d, 0xc24f, 'logitech', 2.2, 'Logitech G29'],
  [0x046d, 0xc29b, 'logitech', 2.2, 'Logitech G27'],
  [0x046d, 0xc299, 'logitech', 2.2, 'Logitech G25'],
  [0x046d, 0xc29a, 'logitech', 2, 'Logitech Driving Force'],
  [0x046d, 0xc267, 'logitech', 2.2, 'Logitech G923'],
  [0x0eb7, null, 'pid', 8, 'Fanatec'],
  [0x044f, null, 'pid', 4, 'Thrustmaster'],
];

function baseOf(d) {
  for (const b of BASES) {
    if (b[0] === d.vendorId && (b[1] === null || b[1] === d.productId)) {
      return b;
    }
  }
  return null;
}

/* ------------------------------------------------- what a base sends us */

const DESKTOP = 0x01;
const BUTTON = 0x09;
const PIDP = 0x0f;

const usageAt = (it, i) => {
  if (it.isRange || (it.usageMinimum !== undefined && it.usageMinimum !== null && !(it.usages && it.usages.length))) {
    return Math.min(it.usageMinimum + i, it.usageMaximum === undefined ? Infinity : it.usageMaximum);
  }
  const u = it.usages || [];
  return u.length ? u[Math.min(i, u.length - 1)] : 0;
};

/* Every collection of a device, the ones inside others too. */
function* within(cs) {
  for (const c of cs || []) {
    yield c;
    yield* within(c.children);
  }
}

const bitsOf = (r) => (r.items || []).reduce((n, i) => n + i.reportSize * i.reportCount, 0);

/* The fullest telling of each report of a kind: a browser may give a report
 * whole at the top and in part further in. */
function reports(device, kind) {
  const by = new Map();
  for (const c of within(device.collections)) {
    for (const r of c[kind] || []) {
      const was = by.get(r.reportId);
      if (!was || bitsOf(r) > bitsOf(was)) {
        by.set(r.reportId, r);
      }
    }
  }
  return by;
}

/* Where each axis and button is in the bits of each report. */
export function layout(device) {
  const out = new Map();
  for (const [id, r] of reports(device, 'inputReports')) {
    const at = [];
    let bit = 0;
    let hats = 0;
    for (const it of r.items || []) {
      for (let i = 0; i < it.reportCount; i += 1) {
        const u = usageAt(it, i);
        const page = u >>> 16;
        const use = u & 0xffff;
        if (!it.isConstant && it.isArray !== true) {
          if (page === DESKTOP && use >= 0x30 && use <= 0x38) {
            at.push({
              axis: use - 0x30, bit, size: it.reportSize, lo: it.logicalMinimum, hi: it.logicalMaximum,
            });
          } else if (page === DESKTOP && use === 0x39) {
            /* a direction pad, told as browsers tell one: an axis with eight
             * places on it, and past its end when nobody is pressing */
            at.push({
              axis: 9 + hats, bit, size: it.reportSize, hat: it.logicalMinimum,
            });
            hats += 1;
          } else if (page === BUTTON && it.reportSize === 1) {
            at.push({ button: use - 1, bit });
          }
        }
        bit += it.reportSize;
      }
    }
    if (at.length) {
      out.set(id, at);
    }
  }
  return out;
}

function bitsAt(view, bit, size) {
  let v = 0;
  let got = 0;
  let i = bit >> 3;
  let skip = bit & 7;
  while (got < size && i < view.byteLength) {
    const take = Math.min(8 - skip, size - got);
    v += ((view.getUint8(i) >> skip) & ((1 << take) - 1)) * 2 ** got;
    got += take;
    skip = 0;
    i += 1;
  }
  return v;
}

/* A click of a dial on a rim is down for a few thousandths of a second, which
 * is between two frames: a button stays down at least this long. `t` ms. */
const CLICK_MS = 40;

export function take(view, at, S, t = 0) {
  for (const f of at) {
    if (f.button !== undefined) {
      const on = bitsAt(view, f.bit, 1);
      if (t && S.until) {
        if (on) {
          if (!S.buttons[f.button]) {
            S.until[f.button] = t + CLICK_MS;
          }
          S.up[f.button] = false;
        } else if (S.buttons[f.button] && t < S.until[f.button]) {
          S.up[f.button] = true;
          S.late = true;
          continue;
        }
      }
      S.buttons[f.button] = on;
    } else if (f.hat !== undefined) {
      const v = bitsAt(view, f.bit, f.size) - f.hat;
      S.axes[f.axis] = v >= 0 && v < 8 ? -1 + (v * 2) / 7 : 9 / 7;
    } else {
      let v = bitsAt(view, f.bit, f.size);
      let { lo, hi } = f;
      if (lo < 0 && v >= 2 ** (f.size - 1)) {
        v -= 2 ** f.size;
      } else if (hi < lo) {
        /* 0 to 65535 in a description that has only signed numbers */
        lo = 0;
        hi = 2 ** f.size - 1;
      }
      S.axes[f.axis] = clamp(((v - lo) / (hi - lo)) * 2 - 1, -1, 1);
    }
  }
}

/* ------------------------------------------------------ how it is pushed */

const lo8 = (v) => v & 0xff;
const hi8 = (v) => (v >> 8) & 0xff;

/* Two seconds: how long a force lasts with nobody winding it on. */
const LASTS = 2000;

/*
 * Each has start(), send(share -1 to 1), wind() called twice a second, and
 * stop(). send returns the promise of its report, and the last thing stop
 * does is to have the effect gone.
 */
class Simagic {
  constructor(d) {
    this.d = d;
    /* every report of theirs goes to the first there is that is long enough */
    this.id = 0;
    this.n = 64;
    for (const [id, r] of reports(d, 'outputReports')) {
      const n = bitsOf(r) >> 3;
      if (n >= 15) {
        this.id = id;
        this.n = n;
        break;
      }
    }
  }

  out(...b) {
    const a = new Uint8Array(this.n);
    a.set(b);
    return this.d.sendReport(this.id, a);
  }

  async start() {
    await this.out(0x40, 0xff);
    await this.out(0x01, 0x01, 0x01, lo8(LASTS), hi8(LASTS), 0, 0, 0, 0, 0xff, 0xff, 0x04, 0x3f);
    await this.send(0);
    await this.wind();
  }

  wind() {
    return this.out(0x0a, 0x01, 0x01, 0xff, 0);
  }

  send(f) {
    const v = Math.round(clamp(f, -1, 1) * 10000);
    return this.out(0x05, 0x01, lo8(v), hi8(v));
  }

  async stop() {
    await this.send(0);
    await this.out(0x0a, 0x01, 0x03, 0, 0);
  }
}

class Logitech {
  constructor(d) {
    this.d = d;
    /* the five pairs of lamps over the rim, on those that have them */
    this.lamps = [0xc24f, 0xc29b, 0xc267].includes(d.productId);
  }

  lights(n) {
    return this.out(0xf8, 0x12, (1 << n) - 1);
  }

  out(...b) {
    const a = new Uint8Array(7);
    a.set(b);
    return this.d.sendReport(0, a);
  }

  async start() {
    /* its own spring off, and the full 900 degrees */
    await this.out(0xf5);
    await this.out(0xf8, 0x81, lo8(900), hi8(900));
    await this.send(0);
  }

  wind() {
    return null;
  }

  send(f) {
    return this.out(0x11, 0x08, clamp(Math.round(128 + f * 127), 0, 255), 0x80);
  }

  async stop() {
    if (this.lamps) {
      await this.lights(0);
    }
    await this.out(0x13);
  }
}

/*
 * THE STANDARD, read out of the base's own description: which report sets an
 * effect, which its force and which starts it, and in which bits each thing
 * is. A report is filled by naming what goes in it.
 */
const pid = (u) => PIDP * 0x10000 + u;

class Pid {
  constructor(d) {
    this.d = d;
    this.set = this.find(0x21, 'outputReports');
    this.force = this.find(0x73, 'outputReports');
    this.op = this.find(0x77, 'outputReports');
    this.control = this.find(0x96, 'outputReports');
    this.gain = this.find(0x7d, 'outputReports');
    this.fresh = this.find(0xab, 'featureReports');
    this.load = this.find(0x89, 'featureReports');
    this.block = 1;
    this.can = Boolean(this.set && this.force && this.op);
  }

  /* The report inside the collection of this use, or with it in it. */
  find(use, kind) {
    const all = reports(this.d, kind);
    for (const c of within(this.d.collections)) {
      if (c.usagePage === PIDP && c.usage === use) {
        for (const x of within([c])) {
          if (x[kind] && x[kind].length) {
            return all.get(x[kind][0].reportId);
          }
        }
      }
    }
    for (const r of all.values()) {
      for (const it of r.items || []) {
        if ((it.usages || []).includes(pid(use))) {
          return r;
        }
      }
    }
    return null;
  }

  /* `v` is { use: value }, a value of { pick: use } naming one out of a
   * list; what is not named is nought. */
  fill(r, v) {
    const a = new Uint8Array((bitsOf(r) + 7) >> 3);
    let bit = 0;
    for (const it of r.items || []) {
      for (let i = 0; i < it.reportCount; i += 1) {
        let n = 0;
        if (it.isArray) {
          for (const k of Object.keys(v)) {
            const w = v[k];
            if (w && w.pick !== undefined) {
              const at = (it.usages && it.usages.length ? it.usages : null);
              const j = at ? at.indexOf(pid(w.pick)) : (usageAt(it, 0) <= pid(w.pick) && pid(w.pick) <= it.usageMaximum ? pid(w.pick) - it.usageMinimum : -1);
              if (j >= 0) {
                n = it.logicalMinimum + j;
              }
            }
          }
        } else if (!it.isConstant) {
          /* the standard's own things by their short number, anything of
           * another page (an axis, a direction) by its whole one */
          const u = usageAt(it, i);
          const w = v[u >>> 16 === PIDP ? u & 0xffff : u];
          if (Object.values(v).some((x) => x && x.pick !== undefined && pid(x.pick) === u)) {
            n = 1;
          } else if (typeof w === 'number') {
            n = clamp(Math.round(w), it.logicalMinimum, it.logicalMaximum);
          } else if (w && w.share !== undefined) {
            n = Math.round(w.share >= 0 ? w.share * it.logicalMaximum : -w.share * Math.min(it.logicalMinimum, 0));
          }
        }
        if (n < 0) {
          n += 2 ** it.reportSize;
        }
        for (let b = 0; b < it.reportSize; b += 1) {
          if (Math.floor(n / 2 ** b) % 2) {
            a[(bit + b) >> 3] |= 1 << ((bit + b) & 7);
          }
        }
        bit += it.reportSize;
      }
    }
    return a;
  }

  out(r, v) {
    return this.d.sendReport(r.reportId, this.fill(r, v));
  }

  async start() {
    if (this.control) {
      /* everything it held let go of, and its motor on */
      await this.out(this.control, { 0: { pick: 0x9a } });
      await this.out(this.control, { 0: { pick: 0x97 } });
    }
    if (this.gain) {
      await this.out(this.gain, { 0x7e: { share: 1 } });
    }
    if (this.fresh && this.load) {
      try {
        await this.d.sendFeatureReport(this.fresh.reportId, this.fill(this.fresh, { 0: { pick: 0x26 } }));
        const got = await this.d.receiveFeatureReport(this.load.reportId);
        /* the number is first in some browsers' answers and left out in
         * others' */
        const skip = got.byteLength > (bitsOf(this.load) + 7) >> 3 ? 1 : 0;
        this.block = got.getUint8(skip) || 1;
      } catch (e) {
        this.block = 1;
      }
    }
    await this.out(this.set, {
      0x22: this.block,
      0x25: { pick: 0x26 },
      0x50: LASTS,
      0x52: { share: 1 },
      0x53: 255,
      0x56: 1,
      /* along the wheel's one axis: X on, and a direction of due east */
      0x10030: 1,
      0xa0001: { share: 0.25 },
    });
    await this.send(0);
    await this.wind();
  }

  wind() {
    return this.out(this.op, { 0x22: this.block, 0x78: { pick: 0x79 }, 0x7c: 1 });
  }

  send(f) {
    return this.out(this.force, { 0x22: this.block, 0x70: { share: clamp(f, -1, 1) } });
  }

  async stop() {
    await this.send(0);
    await this.out(this.op, { 0x22: this.block, 0x78: { pick: 0x7b } });
  }
}

/* How a base is spoken to: by the standard where it describes it, whoever
 * made it, since old Simagic firmware does and new does not. */
export function speaker(d) {
  const p = new Pid(d);
  if (p.can) {
    return p;
  }
  const b = baseOf(d);
  if (b && b[2] === 'simagic') {
    return new Simagic(d);
  }
  if (b && b[2] === 'logitech') {
    return new Logitech(d);
  }
  return null;
}

/* ------------------------------------------------------------ the wheel */

/* What a set up is before anybody has touched it. `binds` says where each
 * control is: { dev, axis, from, to } or { dev, button }, and { dev, axis,
 * way, mid } for the wheel, way -1 where it counts to the left and mid
 * where straight ahead is. `lo` and `hi` on a pedal are the shares of its
 * travel that are nothing yet and all of it already. `lock` is how many
 * degrees from end to end are the car's whole lock, 0 for its own. `more` is
 * whatever else on USB is read beside the base: pedals, a hand brake, a
 * shifter, a box of buttons. */
export const FRESH = {
  range: 900, peak: 0, strength: 0.7, flip: 1, brakeCurve: 1.6, damp: 0.12, lock: 0, more: [], binds: {},
};

/* Everything a wheel can be asked for that is a press and not a pedal, by the
 * names of src/input/rig.js. */
export const PRESSES = ['restart', 'view', 'back', 'assists', 'help', 'steady', 'ghost', 'wide', 'near', 'tcDown', 'tcUp', 'bbBack', 'bbFront', 'pause', 'mUp', 'mDown', 'mLeft', 'mRight', 'mOk', 'mBack'];

const LEVER = ['gr', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'];

const SEND_MS = 2;
const OIL_MOST = 2.5;
const FADE_MS = 700;
const QUIET_MS = 150;
/* after a machine that only stuttered it comes back sooner */
const BACK_MS = 180;
const STUTTER_MS = 1500;

const fresh = () => ({
  axes: [], buttons: [], until: [], up: [], late: false,
});

/* A button let go of inside its click, let go of now. */
function settle(S, t) {
  if (!S.late) {
    return;
  }
  S.late = false;
  for (let i = 0; i < S.until.length; i += 1) {
    if (S.up[i]) {
      if (t < S.until[i]) {
        S.late = true;
      } else {
        S.buttons[i] = 0;
        S.up[i] = false;
      }
    }
  }
}

const keyOf = (d) => `hid:${d.vendorId.toString(16)}:${d.productId.toString(16)}`;

/* What was kept, with anything in it that is not what it should be as it
 * came: an older version's, or half of one. */
const LIMIT = {
  range: [90, 2880], peak: [0, 60], strength: [0, 2], brakeCurve: [1, 4], damp: [0, 1], lock: [0, 1440],
};
function cleanWheel(k) {
  const from = k && typeof k === 'object' ? k : {};
  const c = { ...FRESH, more: [], binds: cleanBinds(from.binds) };
  for (const [f, [lo, hi]] of Object.entries(LIMIT)) {
    if (Number.isFinite(from[f])) {
      c[f] = clamp(from[f], lo, hi);
    }
  }
  c.flip = from.flip === -1 ? -1 : 1;
  c.more = Array.isArray(from.more) ? from.more.filter((x) => typeof x === 'string') : [];
  c.twins = Array.isArray(from.twins) ? from.twins.filter((x) => x && typeof x === 'object') : [];
  c.dev = typeof from.dev === 'string' ? from.dev : '';
  c.name = typeof from.name === 'string' ? from.name : '';
  return c;
}

export class Wheel {
  constructor(store, env = {}) {
    this.store = store;
    this.nav = env.navigator || (typeof navigator === 'undefined' ? {} : navigator);
    this.now = env.now || (() => performance.now());
    this.page = env.page || (typeof window === 'undefined' ? null : window);
    this.cfg = cleanWheel(store && store.get());
    this.device = null;
    this.speak = null;
    this.S = fresh();
    /* the others: { d, key, name, map, S, report } */
    this.more = [];
    this.lock = 450;
    this.out = {
      on: false, steer: 0, angle: 0, gas: 0, brake: 0, clutch: 0, hand: 0, up: false, down: false, gear: null, menu: {},
    };
    this.rate = 0;
    this.angle = 0;
    this.wasAngle = 0;
    this.angleAt = 0;
    /* what was last asked for */
    this.nm = 0;
    this.k = 0;
    this.oil = 0;
    this.at = 0;
    this.toldAt = -1e9;
    this.fade = 0;
    this.fadeMs = FADE_MS;
    this.stutter = -1e9;
    this.live = false;
    this.busy = false;
    this.sentAt = -1e9;
    this.sent = 0;
    this.woundAt = 0;
    /* the share of the last second the base could not give what was asked */
    this.clip = 0;
    this.why = '';
    this.report = (e) => this.heard(e);
    this.gone = (e) => {
      if (e.device === this.device) {
        this.device = null;
        this.speak = null;
        this.live = false;
        this.S = fresh();
      }
      this.more = this.more.filter((m) => m.d !== e.device);
    };
    /* plugged back in: taken up again with nothing to press */
    this.came = () => {
      if (this.ready || this.cfg.more.length) {
        this.wake();
      }
    };
    this.line = Promise.resolve();
    this.asleep = false;
    this.away = (e) => {
      const D = this.page.document;
      this.asleep = (e && e.type !== 'visibilitychange') || Boolean(D && D.hidden);
      this.calm();
    };
    this.back = () => {
      this.asleep = false;
    };
    this.hid = this.nav.hid || null;
    if (this.page) {
      this.page.addEventListener('blur', this.away);
      this.page.addEventListener('focus', this.back);
      this.page.addEventListener('pagehide', this.away);
      if (this.page.document) {
        this.page.document.addEventListener('visibilitychange', this.away);
      }
    }
    if (this.hid && this.hid.addEventListener) {
      this.hid.addEventListener('disconnect', this.gone);
      this.hid.addEventListener('connect', this.came);
    }
  }

  /* A browser that can push a wheel at all. */
  get canPush() {
    return Boolean(this.hid);
  }

  /* Set up: something steers. */
  get ready() {
    return Boolean(this.cfg.binds.steer);
  }

  get name() {
    const b = this.device && baseOf(this.device);
    return b ? b[4] : ((this.device && this.device.productName) || this.cfg.name || '');
  }

  get peak() {
    const b = this.device && baseOf(this.device);
    return this.cfg.peak || (b ? b[3] : 8);
  }

  save(change) {
    Object.assign(this.cfg, change || {});
    if (this.store) {
      this.store.set(this.cfg);
    }
  }

  async wake() {
    if (!this.hid) {
      return false;
    }
    let all = [];
    try {
      all = await this.hid.getDevices();
    } catch (e) {
      return Boolean(this.device);
    }
    let ok = Boolean(this.device);
    if (!ok) {
      /* the wheel it had last time, or a base known by number: the desktop
       * game lists a radio here too, and a radio is not a wheel */
      ok = await this.pick(all.filter((d) => (baseOf(d) && !this.cfg.more.includes(keyOf(d))) || keyOf(d) === this.cfg.dev));
    }
    for (const d of all) {
      if (this.cfg.more.includes(keyOf(d))) {
        await this.read1(d);
      }
    }
    return ok;
  }

  /* Pedals, a hand brake, a shifter or a box of buttons on a cable of its
   * own, read as often as it speaks. The browser asks which. Answers its name,
   * or '' when there is nothing in it to read. In a press, as connect(). */
  async add() {
    if (!this.hid) {
      return '';
    }
    let list = [];
    try {
      list = await this.hid.requestDevice({ filters: [{ usagePage: 1, usage: 4 }, { usagePage: 1, usage: 5 }, { usagePage: 1, usage: 8 }, { usagePage: 1, usage: 0 }] });
    } catch (e) {
      this.why = 'refused';
      return '';
    }
    let name = '';
    for (const d of list || []) {
      if (d !== this.device && await this.read1(d)) {
        name = name || d.productName || 'USB device';
      }
    }
    this.why = name ? '' : ((list && list.length) ? 'unknown' : 'none');
    return name;
  }

  async read1(d) {
    if (this.more.some((m) => m.d === d)) {
      return true;
    }
    const map = layout(d);
    if (!map.size || d === this.device) {
      return false;
    }
    try {
      if (!d.opened) {
        await d.open();
      }
    } catch (e) {
      this.why = 'busy';
      return false;
    }
    /* two of the same are told apart by a number, the first there is free */
    const base = keyOf(d);
    let key = base;
    for (let n = 2; this.more.some((m) => m.key === key); n += 1) {
      key = `${base}#${n}`;
    }
    const m = {
      d, key, base, name: d.productName || '', map, S: fresh(),
    };
    m.report = (e) => {
      const at = map.get(e.reportId);
      if (at) {
        take(e.data, at, m.S, this.now());
      }
    };
    d.addEventListener('inputreport', m.report);
    this.more.push(m);
    if (!this.cfg.more.includes(base)) {
      this.cfg.more = [...this.cfg.more, base];
      this.save();
    }
    return true;
  }

  /* No longer read: its binds stay, for when it is back. */
  forget(key) {
    const [base] = key.split('#');
    if (!this.more.some((m) => m.base === base && m.key !== key)) {
      this.cfg.more = this.cfg.more.filter((k) => k !== base);
    }
    this.more = this.more.filter((m) => {
      if (m.key !== key) {
        return true;
      }
      m.d.removeEventListener('inputreport', m.report);
      m.d.close().catch(() => {});
      return false;
    });
    this.save();
  }

  async connect() {
    if (!this.hid) {
      return false;
    }
    let list = [];
    try {
      /* the known makers first, and anything else that calls itself a
       * joystick, a wheel or a game controller */
      const vendors = [...new Set(BASES.map((b) => b[0]))].map((vendorId) => ({ vendorId }));
      list = await this.hid.requestDevice({
        filters: [...vendors, { usagePage: 1, usage: 4 }, { usagePage: 1, usage: 5 }, { usagePage: 2, usage: 0xba }],
      });
    } catch (e) {
      this.why = 'refused';
      return false;
    }
    return this.pick(list);
  }

  /* The one that can be pushed, or else the first with an axis. */
  async pick(list) {
    let best = null;
    for (const d of list || []) {
      const can = speaker(d) ? 2 : 0;
      const has = layout(d).size ? 1 : 0;
      const kept = this.cfg.dev === keyOf(d) ? 0.5 : 0;
      if ((can || has) && (!best || can + has + kept > best.n)) {
        best = { d, n: can + has + kept };
      }
    }
    if (!best) {
      this.why = (list && list.length) ? 'unknown' : 'none';
      return false;
    }
    return this.open(best.d);
  }

  async open(d) {
    try {
      if (!d.opened) {
        await d.open();
      }
    } catch (e) {
      this.why = 'busy';
      return false;
    }
    if (this.device && this.device !== d) {
      /* another base picked: the first is let go of */
      await this.calm();
      this.device.removeEventListener('inputreport', this.report);
      this.S = fresh();
    }
    this.device = d;
    this.key = keyOf(d);
    this.map = layout(d);
    this.speak = speaker(d);
    this.why = this.speak ? '' : 'quiet';
    d.addEventListener('inputreport', this.report);
    this.cfg.dev = this.key;
    this.cfg.name = this.name;
    return true;
  }

  /* ---------------------------------------------------- reading it */

  /* The base has said where it is: many times a frame. */
  heard(e) {
    const at = this.map && this.map.get(e.reportId);
    if (!at) {
      return;
    }
    take(e.data, at, this.S, this.now());
    const b = this.cfg.binds.steer;
    if (b && b.dev === this.key) {
      this.turned(((this.S.axes[b.axis] || 0) - (b.mid || 0)) * (b.way || 1));
    }
    this.drive();
  }

  turned(share) {
    const t = this.now();
    const a = (share * this.cfg.range) / 2 / DEG;
    const dt = (t - this.angleAt) / 1000;
    this.angle = a;
    if (dt > 0.0005) {
      const r = dt > 0.1 ? 0 : (a - this.wasAngle) / dt;
      /* over about eight thousandths: a count of the encoder is not speed */
      this.rate += (r - this.rate) * Math.min(1, dt / 0.008);
      this.wasAngle = a;
      this.angleAt = t;
    }
  }

  /* Everything there is to read: the base, and each pad the browser has. */
  sources() {
    const L = this.list || (this.list = []);
    L.length = 0;
    const t = this.now();
    if (this.device) {
      settle(this.S, t);
      L.push({ id: this.key, name: this.name, axes: this.S.axes, buttons: this.S.buttons });
    }
    for (const m of this.more) {
      settle(m.S, t);
      L.push({ id: m.key, name: m.name, axes: m.S.axes, buttons: m.S.buttons });
    }
    return padSources(this.nav, L);
  }

  value(b, L) {
    return valueOf(b, L);
  }

  read() {
    const o = this.out;
    const B = this.cfg.binds;
    o.on = false;
    if (!B.steer) {
      return o;
    }
    const L = this.sources();
    if (B.steer.dev !== this.key || !this.device) {
      const s = L.find((x) => x.id === B.steer.dev);
      if (!s) {
        return o;
      }
      this.turned(((s.axes[B.steer.axis] || 0) - (B.steer.mid || 0)) * (B.steer.way || 1));
    }
    o.on = true;
    o.angle = this.angle;
    const full = this.full();
    o.full = full;
    o.steer = clamp(this.angle / full, -1, 1);
    const dead = (v) => (v < 0.02 ? 0 : (v > 0.98 ? 1 : v));
    o.gas = dead(this.value(B.gas, L));
    o.brake = dead(this.value(B.brake, L)) ** this.cfg.brakeCurve;
    o.clutch = dead(this.value(B.clutch, L));
    o.hand = dead(this.value(B.hand, L));
    const press = (k) => this.value(B[k], L) > 0.5;
    o.up = press('up');
    o.down = press('down');
    o.gear = null;
    for (let g = 0; g <= 7; g += 1) {
      const b = B[LEVER[g]];
      /* a lever that has been pulled out is not in neutral: there is none */
      if (b && L.some((s) => s.id === b.dev)) {
        if (press(LEVER[g])) {
          o.gear = g || -1;
        } else if (o.gear === null) {
          o.gear = 0;
        }
      }
    }
    for (const k of PRESSES) {
      o.menu[k] = B[k] ? press(k) : false;
    }
    return o;
  }

  /* Straight ahead to the car's whole lock, radians of the rim: the car's own,
   * or what the driver would rather. A wheel that turns less far than that
   * gives all of it in what it has. */
  full() {
    const c = this.cfg;
    return Math.min(c.lock ? c.lock / 2 : this.lock, c.range / 2) / DEG;
  }

  setLock(degrees) {
    this.lock = degrees;
  }

  /* ---------------------------------------------------- pushing it */

  /* `buzz` is a tremble on top, N m, and `quick` how fast, radians a second.
   * It is worked out where the wheel is told and not where the picture is
   * drawn, so a slow frame does not make a slow kerb of it. */
  push(nm, k = 0, oil = 0, buzz = 0, quick = 0) {
    if (!Number.isFinite(nm)) {
      this.calm();
      return;
    }
    this.nm = nm;
    this.k = Number.isFinite(k) ? Math.min(0, k) : 0;
    this.oil = oil;
    this.tremble = Number.isFinite(buzz) ? buzz : 0;
    this.quick = quick;
    this.at = this.angle;
    const t = this.now();
    const gap = t - this.toldAt;
    if (gap > QUIET_MS * 1.5) {
      this.fade = 0;
      this.fadeMs = t - this.stutter < STUTTER_MS ? BACK_MS : FADE_MS;
    } else {
      this.fade = Math.min(1, this.fade + gap / this.fadeMs);
    }
    this.toldAt = t;
    if (!this.speak || this.asleep) {
      return;
    }
    if (!this.live) {
      this.live = true;
      this.woundAt = t;
      this.busy = true;
      const s = this.speak;
      this.line = this.line.then(() => s.start()).then(() => {
        this.busy = false;
      }, () => this.lost());
      this.watch();
      return;
    }
    this.drive();
  }

  /* The rev lamps on a rim that has them and says how: `share` of the way to
   * the red. Sent when one more or one less is lit, and never in the way of
   * the force. */
  lights(share) {
    const s = this.speak;
    if (!s || !s.lamps || !this.live || this.busy) {
      return;
    }
    const n = clamp(Math.ceil((share - 0.6) / 0.075), 0, 5);
    if (n !== this.lit) {
      this.lit = n;
      this.busy = true;
      s.lights(n).then(() => {
        this.busy = false;
      }, () => this.lost());
    }
  }

  /* The torque for where the rim is now. */
  want() {
    const c = this.cfg;
    const g = c.strength * this.fade;
    let t = (this.nm + this.k * clamp(this.angle - this.at, -0.35, 0.35)) * g;
    if (this.tremble) {
      t += this.tremble * Math.sin((this.now() / 1000) * this.quick) * g;
    }
    t -= this.rate * c.damp * this.fade;
    if (this.oil > 0) {
      /* the car's own steering damper: all of it on a tremble, and never so
       * much that quick hands have to fight it */
      t -= OIL_MOST * Math.tanh((this.rate * this.oil) / OIL_MOST) * this.fade;
    }
    /* the end of the car's lock is a stop, not a thought */
    const past = Math.abs(this.angle) - this.full();
    if (past > 0) {
      t -= Math.sign(this.angle) * Math.min(past * 40, this.peak * 0.8) * this.fade;
    }
    return t;
  }

  drive() {
    if (!this.live || this.busy) {
      return;
    }
    const t = this.now();
    if (t - this.sentAt < SEND_MS) {
      return;
    }
    if (t - this.toldAt > QUIET_MS) {
      this.quiet();
      return;
    }
    const w = this.want();
    const f = clamp(w / this.peak, -1, 1);
    this.clip += ((Math.abs(w) > this.peak ? 1 : 0) - this.clip) * Math.min(1, (t - this.sentAt) / 400);
    this.sentAt = t;
    this.sent = f;
    this.busy = true;
    const done = () => {
      this.busy = false;
    };
    const wind = t - this.woundAt > LASTS / 4;
    if (wind) {
      this.woundAt = t;
    }
    this.speak.send(f * this.cfg.flip).then(() => (wind ? this.speak && this.speak.wind() : null)).then(done, () => this.lost());
  }

  /* The base stopped answering: it is let go of and said so, once. */
  lost() {
    this.busy = false;
    this.live = false;
    this.why = 'lost';
    this.speak = null;
  }

  /* A game that says no more is let go of, reports or none. */
  watch() {
    clearTimeout(this.guard);
    if (!this.live) {
      return;
    }
    this.guard = setTimeout(() => {
      if (this.now() - this.toldAt > QUIET_MS) {
        this.quiet();
      } else {
        this.watch();
      }
    }, QUIET_MS);
  }

  /* Nothing was said for a while: let go of, and remembered, in case it was
   * only the machine that was busy. */
  quiet() {
    const at = this.toldAt;
    this.calm();
    this.stutter = at;
  }

  calm() {
    this.stutter = -1e9;
    this.nm = 0;
    this.k = 0;
    this.fade = 0;
    this.sent = 0;
    this.clip = 0;
    this.toldAt = -1e9;
    clearTimeout(this.guard);
    if (this.live && this.speak) {
      this.live = false;
      const s = this.speak;
      this.busy = true;
      this.line = this.line.then(() => s.stop()).then(() => {
        this.busy = false;
      }, () => {
        this.busy = false;
      });
    }
    this.live = false;
    this.lit = 0;
    return this.line;
  }

  async close() {
    await this.calm();
    if (this.page) {
      this.page.removeEventListener('blur', this.away);
      this.page.removeEventListener('focus', this.back);
      this.page.removeEventListener('pagehide', this.away);
      if (this.page.document) {
        this.page.document.removeEventListener('visibilitychange', this.away);
      }
    }
    if (this.hid && this.hid.removeEventListener) {
      this.hid.removeEventListener('disconnect', this.gone);
      this.hid.removeEventListener('connect', this.came);
    }
    for (const m of this.more.splice(0)) {
      m.d.removeEventListener('inputreport', m.report);
      m.d.close().catch(() => {});
    }
    const d = this.device;
    this.device = null;
    this.speak = null;
    if (d) {
      d.removeEventListener('inputreport', this.report);
      try {
        await d.close();
      } catch (e) {
        /* unplugged: it is closed */
      }
    }
  }
}

/* ------------------------------------------------------ the one there is */

export const KEPT = 'fpv.wheel.v1';

let one = null;

/* The pilot's wheel, for every game: there is one, and its set up is kept in
 * this browser. */
export function theWheel() {
  if (!one) {
    one = new Wheel({
      get() {
        try {
          return JSON.parse(localStorage.getItem(KEPT) || 'null');
        } catch (e) {
          return null;
        }
      },
      set(o) {
        try {
          localStorage.setItem(KEPT, JSON.stringify(o));
        } catch (e) {
          /* private, or full: it lasts the session */
        }
      },
    });
  }
  return one;
}
