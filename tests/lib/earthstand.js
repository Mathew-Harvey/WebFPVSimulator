/*
 * earthstand.js: the Earth with no line to it, for the checks. A writer of
 * vector tiles, and a page's stand in for the servers the streets and the
 * hills come from, round the real builder (src/maps/earth/builder.js).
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

/* THE WRITER: just enough of a vector tile. */
const int = (n) => {
  const out = [];
  let v = n;
  while (v > 127) {
    out.push((v % 128) + 128);
    v = Math.floor(v / 128);
  }
  return [...out, v];
};
const part = (field, bytes) => [...int(field * 8 + 2), ...int(bytes.length), ...bytes];
const num = (field, n) => [...int(field * 8), ...int(n)];
const str = (s) => [...new TextEncoder().encode(s)];
const zig = (n) => (n < 0 ? -n * 2 - 1 : n * 2);
export function layer(name, features) {
  const keys = [];
  const values = [];
  const at = (list, v) => {
    if (!list.includes(v)) {
      list.push(v);
    }
    return list.indexOf(v);
  };
  const body = features.map((f, i) => {
    const tags = Object.entries(f.tags || {}).flatMap(([k, v]) => [...int(at(keys, k)), ...int(at(values, v))]);
    let x = 0;
    let y = 0;
    const geo = f.lines.flatMap((l) => {
      const move = ([a, b]) => {
        const d = [...int(zig(a - x)), ...int(zig(b - y))];
        [x, y] = [a, b];
        return d;
      };
      return [...int(1 + 8), ...move(l[0]), ...int(2 + 8 * (l.length - 1)), ...l.slice(1).flatMap(move), ...(f.type === 3 ? int(7 + 8) : [])];
    });
    return part(2, [...num(1, f.id ?? i + 1), ...part(2, tags), ...num(3, f.type), ...part(4, geo)]);
  });
  const val = (v) => part(4, typeof v === 'string' ? part(1, str(v)) : num(4, v));
  return part(3, [...part(1, str(name)), ...body.flat(), ...keys.flatMap((k) => part(3, str(k))), ...values.flatMap(val), ...num(5, 4096), ...num(15, 2)]);
}

/* How high the made up land is, metres, by where it is on the map: long
 * swells hundreds of metres high, level for a kilometre round a tile's
 * middle column, and steep little ridges a few hundred metres off it. The
 * same words run in the worker and in the check. */
export const LAND = `(u, v) => {
  const [x, y] = [u * 40075016.686, v * 40075016.686];
  const swell = 260 * Math.sin(x / 1900) * Math.cos(y / 2300);
  const ridge = 45 * Math.max(0, Math.sin(x / 5200)) * Math.sin(x / 38);
  return 400 + swell + ridge;
}`;

/*
 * A seed for openPage: the worker that builds the streets is the real one,
 * and every server it asks is answered from here. `tile` is the bytes of the
 * one map tile, given for every address there is, so the world is a town
 * without end. window.__line is what the line does: 'up', 'dead' (nothing
 * answers), 'patchy' (the map's tiles fail and the rest answers), or what the
 * first service of the streets and of the hills does while the second of each
 * is well: 'blocked', 'busy' (429) or 'hung' (never a word). With 'silent' nobody
 * says a word. `other` is the
 * tile as the second streets write it.
 */
export const earthStandIn = (tile, other = tile) => `(() => {
  const Real = window.Worker;
  const talk = new BroadcastChannel('earth-line');
  let line = 'up';
  try { line = sessionStorage.getItem('earth-line') || 'up'; } catch (e) { /* none */ }
  Object.defineProperty(window, '__line', { get: () => line, set: (v) => { line = v; try { sessionStorage.setItem('earth-line', v); } catch (e) { /* none */ } talk.postMessage(v); } });
  window.Worker = function Worker(url, o) {
    if (!String(url).includes('maps/earth/builder.js')) return new Real(url, o);
    const code = \`
      const hold = [];
      self.onmessage = (e) => hold.push(e.data);
      let line = '\${line}';
      new BroadcastChannel('earth-line').onmessage = (e) => { line = e.data; };
      const real = self.fetch.bind(self);
      const land = ${LAND};
      const tile = new Uint8Array([${[...tile].join()}]);
      const other = new Uint8Array([${[...other].join()}]);
      async function hills(z, x, y, w = 512) {
        const c = new OffscreenCanvas(w, w);
        const g = c.getContext('2d');
        const im = g.createImageData(w, w);
        for (let j = 0; j < w; j += 1) for (let i = 0; i < w; i += 1) {
          const h = land((x + (i + 0.5) / w) / 2 ** z, (y + (j + 0.5) / w) / 2 ** z) + 32768;
          const k = (j * w + i) * 4;
          im.data[k] = Math.floor(h / 256); im.data[k + 1] = Math.floor(h % 256); im.data[k + 2] = Math.floor((h % 1) * 256); im.data[k + 3] = 255;
        }
        g.putImageData(im, 0, 0);
        return c.convertToBlob({ type: 'image/png' });
      }
      self.fetch = async (input, init) => {
        const u = new URL(String(input && input.url ? input.url : input), self.origin);
        if (u.origin === self.origin) return real(input, init);
        if (line === 'dead') throw new TypeError('no line');
        const hang = () => new Promise((_, no) => init.signal.addEventListener('abort', () => no(new Error('let go'))));
        if (line === 'silent' && init && init.signal) return hang();
        if (u.host.includes('openfreemap') || u.host.includes('mapterhorn')) {
          if (line === 'blocked') throw new TypeError('no line');
          if (line === 'busy') return new Response('', { status: 429, headers: { 'retry-after': '30' } });
          if (line === 'hung') return hang();
        }
        if (u.host.includes('versatiles') && u.pathname.startsWith('/tiles/osm/')) {
          if (line === 'patchy') throw new TypeError('no line');
          return new Response(other);
        }
        const png = u.pathname.match(/terrarium.(\\\\d+).(\\\\d+).(\\\\d+).png$/);
        if (png) return new Response(await hills(...png.slice(1).map(Number), 256));
        if (u.pathname === '/planet') return new Response(JSON.stringify({ tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'] }));
        if (u.pathname.startsWith('/t/')) {
          if (line === 'patchy') throw new TypeError('no line');
          return new Response(tile);
        }
        const m = u.pathname.match(/^\\\\/(\\\\d+)\\\\/(\\\\d+)\\\\/(\\\\d+)\\\\.webp$/);
        if (m && u.host.includes('mapterhorn')) return new Response(await hills(...m.slice(1).map(Number)));
        return new Response('', { status: 404 });
      };
      import('\${new URL(String(url), location.href)}').then(() => hold.forEach((data) => self.onmessage({ data })), (e) => self.postMessage({ failed: String(e) }));
    \`;
    return new Real(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' });
  };
})()`;
