/*
 * paint.js: the hour, the ground and the road of the two old drift places,
 * DRIFT MATSURI and EKIMAE, brought up to the eight that came after them.
 *
 * What made the two read as another game was three colours: a sky, a road
 * and a lawn all of one pale violet, so nothing on them had an edge against
 * anything else. All three are paint. The sky is handed to the built map
 * (options.sky); the lawn and the road are drawn again, on the canvases they
 * already have, in flats with hard edges. So a quad pilot there draws what
 * they drew, not one draw, triangle or program more.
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

/* SPRING MORNING over the blossom: a clean turquoise sky that goes to pink at
 * the hills, and a sun low enough that every trunk lays its shadow over the
 * grass. */
export const SPRING = {
  sun: { color: 0xffecc4, intensity: 3.1, at: [-58, 54, 40], soft: 1 },
  fill: { color: 0x9cb2f2, intensity: 0.86, at: [46, 34, -40] },
  bounce: { color: 0xf4c4cc, intensity: 0.36, at: [8, -18, 34] },
  hemi: { sky: 0xc4dcff, ground: 0xb4b490, intensity: 1.3 },
  fog: { color: 0xd6d8f0, near: 1.1, far: 1.2 },
  sky: {
    top: 0x1f86cc, mid: 0x7cc8ee, haze: 0xffd2dc, bands: 26,
    cloud: 0xfffaf4, cloudOpacity: 0.9, cloudShade: 0xc2bfe6, cloudShadeOpacity: 0.55,
  },
  hills: { far: 0xb4c2e6, near: 0x86a2cc },
  grade: { shadowTint: 0xb4b8e6, lightTint: 0xfff8ea, saturation: 1.16, lift: 0.006, vignette: 0.15, warmth: 0.02 },
};

/* HIGH SUMMER over the town: the sun nearly overhead, short hard shadows, a
 * cobalt sky and thunderheads standing at the end of the street. */
export const SUMMER = {
  sun: { color: 0xfff4da, intensity: 3.2, at: [-34, 78, 40], soft: 1 },
  fill: { color: 0x86a8f4, intensity: 0.8, at: [44, 40, -40] },
  bounce: { color: 0xe6cdb0, intensity: 0.36, at: [10, -18, 40] },
  hemi: { sky: 0xb8d4ff, ground: 0xb8a894, intensity: 1.24 },
  fog: { color: 0xb8d2f0, near: 1.1, far: 1.2 },
  sky: {
    top: 0x1256b4, mid: 0x4f9fe6, haze: 0xd8ecf8, bands: 26,
    cloud: 0xffffff, cloudOpacity: 0.94, cloudShade: 0xa8bce4, cloudShadeOpacity: 0.6,
  },
  hills: { far: 0x94b4de, near: 0x6a92c4 },
  grade: { shadowTint: 0xa8b2ea, lightTint: 0xfffaf0, saturation: 1.18, lift: 0.004, vignette: 0.15, warmth: 0.01 },
};

const dice = (seed) => {
  let s = seed;
  return (a = 0, b = 1) => {
    s = (s * 16807) % 2147483647;
    return a + ((b - a) * s) / 2147483647;
  };
};

/* A flat patch with a drawn edge: a lobed outline, filled once, at every place
 * the tile meets itself. */
function patch(g, S, d, r, fill) {
  const x = d(0, S);
  const y = d(0, S);
  const n = 11;
  const rim = [];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2;
    const l = r * d(0.6, 1.12);
    rim.push([Math.cos(a) * l * 1.25, Math.sin(a) * l]);
  }
  g.fillStyle = fill;
  for (const ox of [-S, 0, S]) {
    for (const oy of [-S, 0, S]) {
      if (x + ox < -2 * r || x + ox > S + 2 * r || y + oy < -2 * r || y + oy > S + 2 * r) {
        continue;
      }
      g.beginPath();
      for (let k = 0; k <= n; k += 1) {
        const [ax, ay] = rim[k % n];
        const [bx, by] = rim[(k + 1) % n];
        const mx = x + ox + (ax + bx) / 2;
        const my = y + oy + (ay + by) / 2;
        if (k === 0) {
          g.moveTo(mx, my);
        } else {
          g.quadraticCurveTo(x + ox + ax, y + oy + ay, mx, my);
        }
      }
      g.fill();
    }
  }
}

/* THE LAWN: three greens laid flat, tufts in ink, petals. 12 m of it to 512. */
function lawn(g, S) {
  const d = dice(40961);
  g.fillStyle = '#6c9a56';
  g.fillRect(0, 0, S, S);
  for (let k = 0; k < 26; k += 1) {
    patch(g, S, d, d(16, 44), k % 2 ? '#7fab62' : '#59864a');
  }
  for (let k = 0; k < 40; k += 1) {
    patch(g, S, d, d(5, 13), k % 3 ? '#4d7843' : '#98ba70');
  }
  g.lineCap = 'round';
  for (let k = 0; k < 230; k += 1) {
    const x = d(6, S - 6);
    const y = d(12, S - 4);
    g.strokeStyle = k % 4 ? 'rgba(52, 84, 44, 0.75)' : 'rgba(206, 226, 140, 0.85)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (const lean of [-3.4, 0.4, 3.8]) {
      g.moveTo(x, y);
      g.lineTo(x + lean, y - d(5, 9));
    }
    g.stroke();
  }
  for (let k = 0; k < 170; k += 1) {
    g.fillStyle = k % 5 ? (k % 2 ? '#ffd3e2' : '#ff9fc2') : '#fff6c8';
    g.beginPath();
    g.ellipse(d(3, S - 3), d(3, S - 3), 2.5, 1.5, d(0, 3), 0, Math.PI * 2);
    g.fill();
  }
}

/* THE STREET: tar, in three flats, with its cuts filled and its cracks sealed.
 * 16 m of it to 512. */
function street(g, S) {
  const d = dice(7717);
  g.fillStyle = '#5b5e6a';
  g.fillRect(0, 0, S, S);
  for (let k = 0; k < 15; k += 1) {
    patch(g, S, d, d(26, 66), k % 2 ? '#656874' : '#525561');
  }
  for (let k = 0; k < 1700; k += 1) {
    g.fillStyle = k % 2 ? 'rgba(166, 170, 184, 0.5)' : 'rgba(34, 34, 46, 0.5)';
    g.fillRect(Math.floor(d(0, S)), Math.floor(d(0, S)), 1.6, 1);
  }
  g.lineJoin = 'round';
  for (let k = 0; k < 4; k += 1) {
    let x = d(90, S - 90);
    let y = d(90, S - 90);
    let a = d(0, 6.28);
    g.strokeStyle = 'rgba(30, 30, 42, 0.7)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let n = 0; n < 13; n += 1) {
      a += d(-0.75, 0.75);
      x = Math.min(S - 4, Math.max(4, x + Math.cos(a) * 11));
      y = Math.min(S - 4, Math.max(4, y + Math.sin(a) * 11));
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

/* Over a built map, before its first frame: `kind` is what its plot is, and
 * `road` the colour of any road laid over that. */
export function repaint(map, kind, road = null) {
  const plot = map.scene.getObjectByName('plot');
  const image = plot && plot.material.map && plot.material.map.image;
  if (image && image.getContext) {
    (kind === 'lawn' ? lawn : street)(image.getContext('2d'), image.width);
    plot.material.map.needsUpdate = true;
  }
  if (kind === 'lawn') {
    /* and the strip of it past the kerb, so the field has no edge */
    const verge = map.scene.getObjectByName('verge');
    if (verge) {
      verge.material.color.setHex(0x6c9a56);
    }
  }
  const tar = road === null ? null : map.scene.getObjectByName('roadAsphalt');
  if (tar) {
    tar.material.color.setHex(road);
  }
}
