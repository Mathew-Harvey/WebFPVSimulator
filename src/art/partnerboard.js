/*
 * partnerboard.js: the partners' boards round a track, for the mini games.
 *
 * The owner's yes of 2026-12-23: every current partner's own logo in every one
 * of the four games. ./partnermark.js paints a sign to be hung on a wall and
 * found; this paints a board that is sold, the way boards are: the partner's
 * artwork, whole, in its own colours and its own shape, on their own field from
 * edge to edge, as many times over as the board is long.
 *
 * FOR THE LATENCY RULE nothing here is a mesh or a texture. A map draws these
 * into the page of prints it has already, in the places of brands nobody sells,
 * so a board of theirs is the same draw a made up one was.
 *
 *   boardPartners(mapId) -> [partner]    who is shown, in the roster's order:
 *                                        everybody it lists but one who asked
 *                                        for a few maps alone (shownOn)
 *   boardArt(list) -> Promise<Map>       slug to picture, for as many as have
 *                                        come before a pilot has waited long
 *                                        enough. Never rejects: a board whose
 *                                        file did not come has the name lettered
 *   signOf(p) -> number                  how wide a board of theirs has to be,
 *                                        for each metre it is high
 *   paintBoard(g, p, img, x, y, w, h, shape, times)
 *                                        a board into a cell of a page. `shape`
 *                                        is how wide the board in the world is
 *                                        for its height, whatever the cell is,
 *                                        and it is what keeps a logo its shape
 *   cutOf(p, shape) -> { times, part }   the same from a cell painted at twice
 *                                        signOf: how many cuts of it lie along
 *                                        a board, and how much of the cell each
 *                                        one is, about its middle
 *   sharesOf(list) -> { next(shape, much), row(shape, high), had }
 *                                        whose turn it is: whoever has had the
 *                                        fewest and fits
 *
 * Render only: nothing here reaches the physics.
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

import { MAP_ONLY_PARTNERS, PARTNERS, PATRON_MAP_BRANDS, shownOn } from '../partners/roster.js';
import { partnerAllowed } from '../steam/edition.js';
import { partnerArt } from './partnermark.js';

/* How much of a board's height the artwork takes, and what is left round it. */
const SHARE = 0.72;
/* How long a map waits for the pictures, ms. They are asked for as it starts to
 * build and it is a good while building, so this is for a line that has gone. */
const WAIT_MS = 6000;

export const boardPartners = (mapId) => [...PARTNERS, ...MAP_ONLY_PARTNERS, ...PATRON_MAP_BRANDS]
  .filter((p) => p.logo && shownOn(p, mapId) && partnerAllowed(p.slug));

export async function boardArt(list, wait = WAIT_MS) {
  const art = new Map();
  let late = false;
  await Promise.race([
    Promise.all(list.map((p) => partnerArt(p).then((img) => {
      if (img && !late) {
        art.set(p.slug, img);
      }
    }))),
    new Promise((done) => {
      setTimeout(done, wait);
    }),
  ]);
  late = true;
  return art;
}

export const signOf = (p) => SHARE * p.logo.aspect + (1 - SHARE);

export function paintBoard(g, p, img, x, y, w, h, shape, times = 1) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = p.mark.field;
  g.fillRect(x, y, w, h);
  /* what a pixel across is for a pixel up, in the world */
  const thin = w / h / shape;
  const each = w / times;
  let high = h * SHARE;
  let wide = high * p.logo.aspect * thin;
  const most = each - h * (1 - SHARE) * 0.6 * thin;
  if (wide > most) {
    high *= most / wide;
    wide = most;
  }
  g.imageSmoothingQuality = 'high';
  for (let i = 0; i < times; i += 1) {
    const mx = x + each * (i + 0.5);
    const my = y + h / 2;
    if (img) {
      g.drawImage(img, mx - wide / 2, my - high / 2, wide, high);
    } else {
      g.save();
      g.translate(mx, my);
      g.scale(thin, 1);
      g.fillStyle = dark(p.mark.field) ? '#f3ead4' : '#19171e';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `italic 900 ${Math.round(h * 0.42)}px Inter, "Arial Black", Arial, sans-serif`;
      g.fillText(p.short, 0, 0, wide / thin);
      g.restore();
    }
  }
  g.restore();
}

function dark(field) {
  const v = parseInt(String(field).slice(1), 16);
  return ((v >> 16) & 255) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114 < 140;
}

/* A cell is two signs wide, its logo in the middle of it, so a cut about the
 * middle fits any length from one sign to two, and any longer one is some of
 * those end to end. */
export const CELL = 2;
export function cutOf(p, shape) {
  const s = signOf(p);
  const times = Math.max(1, Math.ceil(shape / s / CELL - 0.005), Math.floor(shape / s / 1.12));
  return { times, part: Math.min(1, shape / times / (CELL * s)) };
}

export function sharesOf(list) {
  const had = list.map(() => 0);
  const least = (fits, much, not = []) => {
    let k = -1;
    for (let i = 0; i < list.length; i += 1) {
      if (!not.includes(i) && fits(list[i]) && (k < 0 || had[i] < had[k])) {
        k = i;
      }
    }
    if (k >= 0) {
      had[k] += much(list[k]);
    }
    return k;
  };
  return {
    had,
    /* whose board this is, as their place in `list`, or -1 for one that is
     * too short for anybody's. `much` is how much of a board it is, metres of
     * it say, or each counts one */
    next: (shape, much = 1) => least((p) => signOf(p) <= shape * 1.01, () => much),
    /* a long board shared between as many as it holds: [place, part of it] */
    row(shape, high = 1) {
      const who = [];
      let left = shape;
      for (;;) {
        const k = least((p) => signOf(p) <= left, (p) => signOf(p) * high, who);
        if (k < 0) {
          break;
        }
        who.push(k);
        left -= signOf(list[k]);
      }
      const all = shape - left;
      return who.map((k) => [k, signOf(list[k]) / all]);
    },
  };
}
