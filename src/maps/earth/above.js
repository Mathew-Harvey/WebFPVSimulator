/*
 * above.js: what colour each roof really is, read off a picture of the
 * place taken from the air or from space.
 *
 * Nobody can stand in every street, but the state surveys of many countries
 * publish their air photographs for any use (NOTICE has each licence), and
 * the whole Earth was put together without its clouds from Sentinel-2. The
 * sharp ones show a house, two metres to the dot, and its roof is read by
 * itself. The one from space has ten metres to the dot, which is a street's
 * worth of roofs: there a house has a roof its street is likely to have.
 *
 * Only a roof's paint comes of it, one of the game's own. No picture is
 * drawn, kept or shown. It is all done in the worker, and whatever does not
 * come, or not in time, is a house painted by its country (./books.js).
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

import { ACRE } from './fields.js';
import { seeded } from './styles.js';

const PATIENCE = 15000;
/* Dots across a tile of the map, at the most. */
const FINE = 1024;

/* The pictures: { by, boxes: [south, west, north, east], z, at(z, x, y) }.
 * The first that has the place is asked, then the next. */
const tms = (z, y) => 2 ** z - 1 - y;
const SHARP = [
  { by: 'USGS', boxes: [[24, -125, 49.5, -66.5], [18.8, -160.5, 22.4, -154.6], [51, -170, 71.5, -130]], z: 16, at: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}` },
  { by: 'GSI Japan', boxes: [[24, 122.9, 45.6, 146]], z: 16, at: (z, x, y) => `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg` },
  { by: 'Beeldmateriaal Nederland', boxes: [[50.7, 3.3, 53.6, 7.3]], z: 16, at: (z, x, y) => `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/${z}/${x}/${y}.jpeg` },
  { by: 'swisstopo', boxes: [[45.8, 5.9, 47.9, 10.6]], z: 16, at: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg` },
  { by: 'IGN France', boxes: [[41.3, -5.2, 51.2, 9.7]], z: 16, at: (z, x, y) => `https://data.geopf.fr/tms/1.0.0/ORTHOIMAGERY.ORTHOPHOTOS/${z}/${x}/${y}.jpeg` },
  { by: 'PNOA, scne.es', boxes: [[35.9, -9.4, 43.9, 4.4], [27.5, -18.3, 29.5, -13.3]], z: 16, at: (z, x, y) => `https://tms-pnoa-ma.idee.es/1.0.0/pnoa-ma/${z}/${x}/${tms(z, y)}.jpeg` },
  { by: 'basemap.at', boxes: [[46.3, 9.5, 49.1, 17.2]], z: 16, at: (z, x, y) => `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg` },
  /* the rest of Europe's, gathered by VersaTiles: twice the dots to a tile */
  { by: 'VersaTiles and the surveys of Europe', boxes: [[34.4, -10, 60, 30]], z: 15, at: (z, x, y) => `https://tiles.versatiles.org/tiles/satellite/${z}/${x}/${y}` },
];
const SPACE = { by: 'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)', z: 14, at: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg` };

const inside = ([s, w, n, e], lat, lon) => lat > s && lat < n && lon > w && lon < e;

/* A picture that does not answer is not asked again for a while. */
const shut = new Map();
async function piece(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
  if (!r.ok) {
    throw Object.assign(new Error(`${r.status}`), { none: r.status === 404 });
  }
  return createImageBitmap(await r.blob());
}

/* A tile of the map, i, j of zoom 14, as one picture: { rgb, side }. */
async function photo(src, i, j) {
  const k = 2 ** (src.z - 14);
  const jobs = [];
  for (let a = 0; a < k; a += 1) {
    for (let b = 0; b < k; b += 1) {
      jobs.push(piece(src.at(src.z, i * k + a, j * k + b)));
    }
  }
  const all = await Promise.all(jobs);
  const side = Math.min(FINE, all[0].width * k);
  const s = side / k;
  const g = new OffscreenCanvas(side, side).getContext('2d', { willReadFrequently: true });
  all.forEach((m, n) => {
    g.drawImage(m, Math.floor(n / k) * s, (n % k) * s, s, s);
    m.close();
  });
  return { rgb: g.getImageData(0, 0, side, side).data, side };
}

/* Both by table: a tile has five thousand roofs of a hundred dots, and
 * worked out dot by dot they held up a start by most of a second. */
const LINE = Float64Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const ROOT = Float64Array.from({ length: 4097 }, (_, k) => {
  const v = k / 4000;
  return v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
});
const line = (v) => LINE[Math.max(0, Math.min(255, Math.round(v)))];
const root = (v) => {
  const k = Math.min(4095, Math.floor(v * 4000));
  return ROOT[k] + (ROOT[k + 1] - ROOT[k]) * (v * 4000 - k);
};
/* Lightness, red over green, yellow over blue. */
const LAB = [0, 0, 0];
export function lab(r, g, b, out = [0, 0, 0]) {
  const R = line(r);
  const G = line(g);
  const B = line(b);
  const x = root((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505);
  const y = root(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = root((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  out[0] = 116 * y - 16;
  out[1] = 500 * (x - y);
  out[2] = 200 * (y - z);
  return out;
}

/*
 * What the air and the camera did to a picture, undone: where each colour's
 * darkest is, and how far up the lightest. Null for a sheet with nothing on
 * it, the far side of a border.
 */
export function light({ rgb, side }) {
  const h = [0, 1, 2].map(() => new Uint32Array(256));
  let n = 0;
  let blank = 0;
  for (let p = 0; p < side * side * 4; p += 4 * 7) {
    const [r, g, b] = [rgb[p], rgb[p + 1], rgb[p + 2]];
    if ((r > 252 && g > 252 && b > 252) || r + g + b < 4) {
      blank += 1;
      continue;
    }
    h[0][r] += 1;
    h[1][g] += 1;
    h[2][b] += 1;
    n += 1;
  }
  if (blank > n) {
    return null;
  }
  const at = (c, part) => {
    let t = 0;
    for (let v = 0; v < 256; v += 1) {
      t += h[c][v];
      if (t >= n * part) {
        return v;
      }
    }
    return 255;
  };
  const low = [0, 1, 2].map((c) => at(c, 0.01) - 8);
  const top = Math.max(at(0, 0.995), at(1, 0.995), at(2, 0.995));
  const mean = (low[0] + low[1] + low[2]) / 3;
  if (top - mean < 40) {
    return null;
  }
  return { low, by: 245 / (top - mean) };
}

/* The dots of an outline drawn in by a fifth, so that what is read is roof
 * and not the garden, put in DOTS as l, a, b. How many there are, and how
 * many of them are roof and no tree or shadow, which are the ones put. */
const MOST = 1024;
const DOTS = [0, 1, 2].map(() => new Float32Array(MOST));
const EDGE = new Float64Array(4096);
function dots({ rgb, side }, { low, by }, ring) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of ring) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  if (cx < 0 || cx >= 1 || cy < 0 || cy >= 1) {
    return [0, 0];
  }
  const half = [(x1 - x0) * 0.4 * side, (y1 - y0) * 0.4 * side];
  /* a big roof is read by every second or third dot */
  const step = Math.max(1, Math.floor(Math.max(...half) / 14));
  const [from, to] = [Math.max(0, Math.round(cx * side - half[0])), Math.min(side - 1, cx * side + half[0])];
  let [all, n] = [0, 0];
  for (let y = Math.max(0, Math.round(cy * side - half[1])); y <= Math.min(side - 1, cy * side + half[1]); y += step) {
    /* where the outline crosses this row */
    let many = 0;
    const h = (y + 0.5) / side;
    for (let k = 0, o = ring.length - 1; k < ring.length; o = k, k += 1) {
      const [ay, bz] = [cy + (ring[k][1] - cy) * 0.8, cy + (ring[o][1] - cy) * 0.8];
      if ((ay > h) !== (bz > h) && many < EDGE.length) {
        const [ax, bx] = [cx + (ring[k][0] - cx) * 0.8, cx + (ring[o][0] - cx) * 0.8];
        EDGE[many] = (((bx - ax) * (h - ay)) / (bz - ay) + ax) * side - 0.5;
        many += 1;
      }
    }
    for (let x = from; x <= to; x += step) {
      let on = false;
      for (let k = 0; k < many; k += 1) {
        on = x < EDGE[k] ? !on : on;
      }
      const p = (y * side + x) * 4;
      if (!on || rgb[p] + rgb[p + 1] + rgb[p + 2] > 758) {
        continue;
      }
      all += 1;
      lab((rgb[p] - low[0]) * by, (rgb[p + 1] - low[1]) * by, (rgb[p + 2] - low[2]) * by, LAB);
      if (LAB[0] >= 18 && !(LAB[1] < -4 && LAB[2] > 5) && n < MOST) {
        DOTS[0][n] = LAB[0];
        DOTS[1][n] = LAB[1];
        DOTS[2][n] = LAB[2];
        n += 1;
      }
    }
  }
  return [all, n];
}

/* The paint of ours that a colour is nearest to being. */
export function paintFor([l, a, b]) {
  const c = Math.hypot(a, b);
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h > -15 && h < 82 && c >= 11 && a > 5) {
    return l < 38 ? 'ewBrown' : h < 29 ? 'ewRedRoof' : l < 76 ? 'ewTile' : 'ewStone';
  }
  if (h > 90 && c > 13 && a < -9) {
    return 'ewGreenRoof';
  }
  if (h > -160 && h < -60 && c > 15) {
    return 'ewBlueTile';
  }
  if (l < 27) {
    return 'ewDark';
  }
  if (l < 54) {
    return 'ewSlate';
  }
  if (l < 78) {
    return b > 9 ? 'ewStone' : 'ewIronRoof';
  }
  return b > 11 ? 'ewStone' : 'ewWhite';
}

/* One roof off a sharp picture: { top, a paint, and seen, its middling colour
 * as l, a, b }. No paint where a tree or a shadow lies on it. */
const SOME = new Float32Array(MOST);
const middle = (list, n, keep) => {
  let m = 0;
  for (let i = 0; i < n; i += 1) {
    if (DOTS[0][i] >= keep) {
      SOME[m] = list[i];
      m += 1;
    }
  }
  return SOME.subarray(0, m).sort()[m >> 1];
};
export function roofOf(photo, lit, ring) {
  const [all, n] = dots(photo, lit, ring);
  if (n < Math.max(3, all * 0.35)) {
    return { top: '' };
  }
  const seen = DOTS.map((list) => middle(list, n, -Infinity));
  /* the side the sun is on */
  return { top: paintFor(DOTS.map((list) => middle(list, n, seen[0]))), seen };
}

/*
 * How likely a roof of this colour and size is to be on a slope and not flat,
 * over nought for likely. Fitted to 9,800 roofs in twenty cities of Europe
 * whose shape somebody has written down, and tried on each city with that one
 * left out: right for four in five. In America the colour says nothing.
 */
export function steep([l, a, b], area) {
  const [A, B] = [Math.max(-10, Math.min(30, a)), Math.max(-20, Math.min(40, b))];
  return 1.78 - 0.387 * Math.log(area) + 0.177 * A + 0.074 * Math.max(0, a - 8) - 0.016 * B + 0.0296 * l - 0.00045 * l * l;
}

/* How much of the ground is green, by squares, LUSH to a side: a street with
 * gardens behind it and one paved from wall to wall are the same on a map. */
export const LUSH = 48;
export function greens({ rgb, side }, { low }) {
  const out = new Float32Array(LUSH * LUSH);
  const n = new Uint16Array(LUSH * LUSH);
  for (let y = 0; y < side; y += 2) {
    for (let x = 0; x < side; x += 2) {
      const p = (y * side + x) * 4;
      const [r, g, b] = [rgb[p] - low[0], rgb[p + 1] - low[1], rgb[p + 2] - low[2]];
      const k = Math.floor((y / side) * LUSH) * LUSH + Math.floor((x / side) * LUSH);
      n[k] += 1;
      out[k] += 2 * g - r - b > 0.03 * (r + g + b) ? 1 : 0;
    }
  }
  /* a square with its neighbours, so a garden and its house are one place */
  return out.map((_, k) => {
    let [t, m] = [0, 0];
    for (const d of [-1, 0, 1]) {
      for (const e of [-1, 0, 1]) {
        const [a, b] = [(k % LUSH) + d, Math.floor(k / LUSH) + e];
        if (a >= 0 && a < LUSH && b >= 0 && b < LUSH) {
          t += out[b * LUSH + a];
          m += n[b * LUSH + a];
        }
      }
    }
    return t / m;
  });
}

/*
 * The colour of the land by squares, ACRE to a side, as l, a, b (./fields.js).
 * The darkest thing in a picture of a town is a shadow. In one of nothing but
 * wheat it is the wheat, and the Nile's fields came out as grey as a road: so
 * the air is taken for no thicker than it ever is.
 */
const AIR = [24, 46, 38];
export function land({ rgb, side }, air, space) {
  const least = Math.min(...air.low);
  const low = air.low.map((v, k) => Math.min(v, space ? AIR[k] : least + 12));
  const by = space ? Math.max(2, Math.min(3.2, air.by)) : air.by;
  const out = new Float32Array(ACRE * ACRE * 3);
  const q = side / ACRE;
  for (let y = 0; y < ACRE; y += 1) {
    for (let x = 0; x < ACRE; x += 1) {
      const c = [0, 0, 0];
      let n = 0;
      for (let v = Math.floor(y * q); v < (y + 1) * q; v += 1) {
        for (let u = Math.floor(x * q); u < (x + 1) * q; u += 1) {
          const p = (v * side + u) * 4;
          c[0] += rgb[p];
          c[1] += rgb[p + 1];
          c[2] += rgb[p + 2];
          n += 1;
        }
      }
      const lit = c.map((v, k) => (v / n - low[k]) * by);
      /* sand is brighter than there is room for: dimmed, and not cut off, or
       * the red goes first and a desert is a lawn */
      const over = Math.max(1, Math.max(...lit) / 250);
      lab(lit[0] / over, lit[1] / over, lit[2] / over, LAB);
      out.set(LAB, (y * ACRE + x) * 3);
    }
  }
  return out;
}

/* The leaves in a sharp picture: spots, in parts of the tile, where a square
 * as wide as a small tree is dark and green nearly all over. A lawn is green
 * and light. For the trees that a map of heights leaves out. */
export function leaves({ rgb, side }, { low, by }) {
  const S = Math.max(3, Math.round(side / 220));
  const out = [];
  for (let y = 0; y + S <= side; y += S) {
    for (let x = 0; x + S <= side; x += S) {
      let on = 0;
      let [u, v] = [0, 0];
      for (let b = 0; b < S; b += 1) {
        for (let a = 0; a < S; a += 1) {
          const p = ((y + b) * side + x + a) * 4;
          const [r, g, c] = [rgb[p] - low[0], rgb[p + 1] - low[1], rgb[p + 2] - low[2]];
          if (2 * g - r - c > 0.05 * (r + g + c) && (r + g + c) * by < 270) {
            on += 1;
            u += x + a + 0.5;
            v += y + b + 0.5;
          }
        }
      }
      if (on > S * S * 0.7) {
        out.push(u / on / side, v / on / side);
      }
    }
  }
  return out;
}

/*
 * One roof off the picture from space, dealt from the shares of warm, dark
 * and light roofs that places of that colour have. The shares were fitted to
 * thirty thousand roofs in eight cities that have sharp pictures too: right
 * for a district, and a guess for a house.
 */
export function likely([l, a, b], id) {
  const [x, y, z] = [(l - 40) / 10, a / 5, (b - 10) / 5];
  const warm = Math.exp(0.02 - 1.19 * x + 0.66 * y + 0.32 * z);
  const dark = Math.exp(-0.2 - 0.93 * x - 0.12 * y - 0.22 * z);
  const r = seeded(id, 61) * (warm + dark + 1);
  const of = (list) => list[Math.floor(seeded(id, 62) * list.length)];
  return r < warm ? of(['ewTile', 'ewTile', 'ewRedRoof', 'ewBrown']) : r < warm + dark ? of(['ewSlate', 'ewSlate', 'ewDark']) : of(['ewIronRoof', 'ewIronRoof', 'ewStone', 'ewWhite']);
}

/* The mean of the four dots about a spot. */
function spot({ rgb, side }, x, y) {
  const [a, b] = [x, y].map((v) => Math.max(0, Math.min(side - 2, Math.floor(v * side - 0.5))));
  const at = [0, 1, side, side + 1].map((d) => (b * side + a + d) * 4);
  return lab(...[0, 1, 2].map((c) => at.reduce((t, p) => t + rgb[p + c], 0) / 4));
}

/* The colours of a tile of the map: { by, roof, land, green, leaves }, a reader of roofs,
 * (ring, id) to { top, seen } (roofOf), with the ring in parts of the tile, and where
 * the picture is sharp how green the ground is. Null where nothing was to be
 * had, and it never throws. */
export async function above(i, j) {
  const n = 2 ** 14;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + 0.5)) / n))) * 180) / Math.PI;
  const x = ((i % n) + n) % n;
  const lon = ((x + 0.5) / n) * 360 - 180;
  for (const src of SHARP) {
    if (!src.boxes.some((b) => inside(b, lat, lon)) || (shut.get(src) || 0) > performance.now()) {
      continue;
    }
    try {
      const p = await photo(src, x, j);
      const lit = light(p);
      if (lit) {
        return { by: src.by, roof: (ring) => roofOf(p, lit, ring), land: land(p, lit), green: greens(p, lit), leaves: leaves(p, lit) };
      }
    } catch (e) {
      if (!e.none) {
        shut.set(src, performance.now() + 60000);
      }
    }
  }
  try {
    const p = await photo(SPACE, x, j);
    const lit = light(p);
    const roof = (ring, id) => {
      const c = [0, 1].map((k) => (Math.min(...ring.map((q) => q[k])) + Math.max(...ring.map((q) => q[k]))) / 2);
      const seen = spot(p, ...c);
      /* cloud, or a hole in the picture */
      return { top: seen[0] > 96 || seen[0] < 3 ? '' : likely(seen, id) };
    };
    return { by: SPACE.by, roof, land: lit && land(p, lit, true) };
  } catch {
    return null;
  }
}
