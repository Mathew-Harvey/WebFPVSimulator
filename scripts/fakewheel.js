/*
 * fakewheel.js: a steering wheel base made of numbers, for the checks. It is
 * a HIDDevice as a page sees one, with a rim of a real one's weight on it,
 * which the reports it is sent turn and which says where it is a thousand
 * times a second when it is stepped.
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

/* What a base's description looks like to a page. `kind`: simagic, their own
 * reports; pid, the standard; logitech; mute, one nobody can push. */
function describe(kind) {
  const axis = (u, lo, hi) => ({
    usages: [0x10000 + u], reportSize: 16, reportCount: 1, logicalMinimum: lo, logicalMaximum: hi, isConstant: false, isArray: false,
  });
  const input = {
    reportId: 1,
    items: [
      axis(0x30, -32767, 32767),
      { usages: [0x10031, 0x10032, 0x10035], reportSize: 16, reportCount: 3, logicalMinimum: 0, logicalMaximum: 65535 },
      { isRange: true, usageMinimum: 0x90001, usageMaximum: 0x90010, reportSize: 1, reportCount: 16, logicalMinimum: 0, logicalMaximum: 1 },
    ],
  };
  const top = { usagePage: 1, usage: 4, inputReports: [input], outputReports: [], featureReports: [], children: [] };
  if (kind === 'simagic') {
    top.outputReports.push({ reportId: 0x80, items: [{ usages: [0xff000001], reportSize: 8, reportCount: 63, logicalMinimum: 0, logicalMaximum: 255 }] });
  }
  if (kind === 'logitech') {
    top.outputReports.push({ reportId: 0, items: [{ usages: [0xff000001], reportSize: 8, reportCount: 7, logicalMinimum: 0, logicalMaximum: 255 }] });
  }
  if (kind === 'pid') {
    const u = (n) => 0xf0000 + n;
    const one = (n, size, lo, hi) => ({ usages: [u(n)], reportSize: size, reportCount: 1, logicalMinimum: lo, logicalMaximum: hi });
    const pick = (...ns) => ({ usages: ns.map(u), isArray: true, reportSize: 8, reportCount: 1, logicalMinimum: 1, logicalMaximum: ns.length });
    const put = (usage, reportId, items, kind2 = 'outputReports') => {
      top.children.push({ usagePage: 0x0f, usage, children: [], inputReports: [], outputReports: [], featureReports: [], [kind2]: [{ reportId, items }] });
    };
    put(0x21, 1, [
      one(0x22, 8, 1, 40), pick(0x26, 0x27, 0x30, 0x31), one(0x50, 16, 0, 32767), one(0x54, 16, 0, 32767), one(0x51, 16, 0, 32767),
      one(0x52, 8, 0, 255), one(0x53, 8, 1, 255),
      { usages: [0x10030, 0x10031], reportSize: 1, reportCount: 2, logicalMinimum: 0, logicalMaximum: 1 },
      one(0x56, 1, 0, 1),
      { usages: [], isConstant: true, reportSize: 5, reportCount: 1, logicalMinimum: 0, logicalMaximum: 0 },
      { usages: [0xa0001, 0xa0002], reportSize: 8, reportCount: 2, logicalMinimum: 0, logicalMaximum: 255 },
    ]);
    put(0x73, 5, [one(0x22, 8, 1, 40), one(0x70, 16, -10000, 10000)]);
    put(0x77, 10, [one(0x22, 8, 1, 40), pick(0x79, 0x7a, 0x7b), one(0x7c, 8, 0, 255)]);
    put(0x96, 12, [pick(0x97, 0x98, 0x99, 0x9a, 0x9b, 0x9c)]);
    put(0x7d, 13, [one(0x7e, 8, 0, 255)]);
    put(0xab, 0x11, [pick(0x26, 0x27, 0x30)], 'featureReports');
    put(0x89, 0x12, [one(0x22, 8, 1, 40), pick(0x8c, 0x8d, 0x8e), one(0xac, 16, 0, 65535)], 'featureReports');
  }
  return [top];
}

const IDS = {
  simagic: [0x3670, 0x0501], pid: [0x346e, 0x0004], logitech: [0x046d, 0xc24f], mute: [0x1234, 0x0001],
};

export class FakeBase {
  constructor(kind = 'simagic', { nm = 12, range = 900, flip = 1, count = 1 } = {}) {
    this.kind = kind;
    [this.vendorId, this.productId] = IDS[kind];
    this.productName = 'A wheel';
    this.collections = describe(kind);
    this.opened = false;
    this.nm = nm;
    this.range = range;
    /* a motor wired the other way round, and an encoder that counts so */
    this.flip = flip;
    this.count = count;
    this.on = new Set();
    this.log = [];
    this.angle = 0;
    this.rate = 0;
    this.force = 0;
    this.playing = false;
    this.left = 0;
    this.lasts = Infinity;
    this.pedals = [0, 0, 0];
    this.buttons = 0;
    this.lag = 0;
    this.dead = false;
    this.wait = [];
    this.hands = null;
  }

  async open() {
    this.opened = true;
  }

  async close() {
    this.opened = false;
  }

  addEventListener(k, fn) {
    this.on.add(fn);
  }

  removeEventListener(k, fn) {
    this.on.delete(fn);
  }

  sendReport(id, data) {
    if (this.dead) {
      return Promise.reject(new Error('gone'));
    }
    const a = new Uint8Array(data);
    this.log.push([id, ...a]);
    this.obey(id, a);
    /* on its way until the base's next tick */
    return this.lag ? new Promise((ok) => this.wait.push(ok)) : Promise.resolve();
  }

  async sendFeatureReport(id, data) {
    this.log.push(['f', id, ...new Uint8Array(data)]);
  }

  async receiveFeatureReport() {
    return new DataView(new Uint8Array([0x12, 3, 1, 0, 0]).buffer);
  }

  play(ms) {
    this.playing = true;
    this.left = ms;
  }

  obey(id, a) {
    const s16 = (i) => ((a[i] | (a[i + 1] << 8)) << 16) >> 16;
    if (this.kind === 'simagic') {
      if (a[0] === 1) {
        this.lasts = a[3] | (a[4] << 8);
      } else if (a[0] === 5) {
        this.force = s16(2) / 10000;
      } else if (a[0] === 10) {
        if (a[2] === 1) {
          this.play(this.lasts);
        } else {
          this.playing = false;
        }
      }
    } else if (this.kind === 'pid') {
      if (id === 1) {
        this.lasts = a[2] | (a[3] << 8);
        this.set = a;
      } else if (id === 5) {
        this.force = s16(1) / 10000;
      } else if (id === 10) {
        if (a[1] === 1) {
          this.play(this.lasts);
        } else {
          this.playing = false;
        }
      }
    } else if (this.kind === 'logitech') {
      if (a[0] === 0x11) {
        this.force = (a[2] - 128) / 127;
        this.play(Infinity);
      } else if (a[0] === 0x13) {
        this.playing = false;
      }
    }
  }

  /* One thousandth of a second of a rim of 0.07 kg m2, with the rub of the
   * motor in it, and what the driver's hands put on it. */
  tick() {
    for (const ok of this.wait.splice(0)) {
      ok();
    }
    this.left -= 1;
    const on = this.playing && this.left > 0;
    let t = on ? this.force * this.nm * this.flip : 0;
    if (this.hands) {
      t += this.hands(this);
    }
    t -= 0.12 * this.rate + 0.2 * Math.tanh(this.rate * 5);
    this.rate += (t / 0.07) * 0.001;
    this.angle += this.rate * 0.001;
    const end = (this.range / 2) * (Math.PI / 180);
    if (Math.abs(this.angle) > end) {
      this.angle = Math.sign(this.angle) * end;
      this.rate = 0;
    }
    this.say();
  }

  /* Ticked by the clock on the wall, on a page. */
  live() {
    let was = performance.now();
    setInterval(() => {
      const t = performance.now();
      for (let n = Math.min(400, Math.floor(t - was)); n > 0; n -= 1) {
        this.tick();
      }
      was = t;
    }, 4);
    return this;
  }

  say() {
    const end = (this.range / 2) * (Math.PI / 180);
    const v = new DataView(new ArrayBuffer(10));
    v.setInt16(0, Math.round((this.angle / end) * 32767 * this.count), true);
    this.pedals.forEach((p, i) => v.setUint16(2 + i * 2, Math.round((1 - p) * 65535), true));
    v.setUint16(8, this.buttons, true);
    for (const fn of this.on) {
      fn({ device: this, reportId: 1, data: v });
    }
  }
}

/* A browser's navigator with these plugged in, all of them let in already
 * where `let_in`. */
export function fakeNavigator(bases, { letIn = true, pads = [] } = {}) {
  let ok = letIn;
  const on = {};
  return {
    hid: {
      getDevices: async () => (ok ? bases : []),
      requestDevice: async () => {
        ok = true;
        return bases;
      },
      addEventListener: (k, fn) => {
        on[k] = fn;
      },
      removeEventListener: () => {},
      gone: (d) => on.disconnect && on.disconnect({ device: d }),
    },
    getGamepads: () => pads,
  };
}
