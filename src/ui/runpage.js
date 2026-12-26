/*
 * runpage.js: a run as a page of manga. The freestyle has one, drawn from its
 * tricks (./mangapage.js); this is for the games whose run is a film, and its
 * panels are three moments of that film, taken by lenses of their own, inked
 * into a page with the place, the marks and a sound over them. It is a picture
 * to keep and to show round. The film itself stays what it was: moves and no
 * file (./filmscreen.js).
 *
 * The page is made on a press, with nobody driving: this file and the
 * letterer are not asked for before that.
 *
 *   openPage(root, { take, words, file, canvas, back })
 *     take(k, grab)   a promise of panel k's picture, a canvas with what
 *               matters in the middle of it, or null for one there is not.
 *               `grab(canvas)` is as much of the game's own canvas as a panel
 *               can show, as large as the page will want it
 *     words     { place, big, badge, other, against, line, said, call }: the
 *               place, the marks and the grade beside them, or somebody else's
 *               marks and who they are, one line under them, what somebody
 *               says in the last panel, and the number lettered in the first,
 *               with `room` for it if it is words, and `sound`, the noise on it
 *     file      the saved picture's name, without its end
 *     draw, panels   a page of another make: how it is drawn, as drawPage
 *               below, and off how many pictures
 *     back()    called when it has closed itself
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

import { fontFor, tr } from '../i18n/i18n.js';
import {
  INK, INKS, PAPER, SFX, drawRuns, drawSfx, drawWord, sfxWidth, wordWidth,
} from './lettering.js';
import { closePadRow, openPadRow, pageShell } from './padkeys.js';

/* four by five, which is what a phone's feed shows whole */
export const PAGE_W = 1080;
export const PAGE_H = 1350;
/* and how many times that it is drawn, by how many dots the game's canvas has
 * from top to bottom: a poster on a large screen, a phone's own size on one */
const FULL = 720;
const sizeFor = (tall) => Math.round(Math.max(1, Math.min(2, tall / FULL)) * 4) / 4;
/* the widest a panel's picture is in it, dots */
const PIC_W = 1300;
const M = 34;
const FONT = fontFor('system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif');

/* The three panels, cut on the slant, clockwise from the top left. */
export const PANELS = [
  [[M, M], [PAGE_W - M, M], [PAGE_W - M, 602], [M, 668]],
  [[M, 686], [452, 658], [388, 1036], [M, 1036]],
  [[470, 657], [PAGE_W - M, 620], [PAGE_W - M, 1036], [406, 1036]],
];

function trace(ctx, P) {
  ctx.beginPath();
  P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/* `pic` over all of the panel, its own middle in the middle of it, as near as
 * `zoom` says */
function panel(ctx, P, pic, zoom = 1) {
  const xs = P.map((p) => p[0]);
  const ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0;
  const h = Math.max(...ys) - y0;
  ctx.save();
  trace(ctx, P);
  ctx.fillStyle = '#c9d6df';
  ctx.fill();
  ctx.clip();
  if (pic) {
    const k = Math.max(w / pic.width, h / pic.height) * zoom;
    ctx.imageSmoothingQuality = 'high';
    const x = x0 + (w - pic.width * k) / 2;
    const y = y0 + (h - pic.height * k) / 2;
    ctx.drawImage(pic, x, y, pic.width * k, pic.height * k);
    ctx.restore();
    return (pic.marks || [pic.mark]).map((m) => m && [x + m[0] * pic.width * k, y + m[1] * pic.height * k]);
  }
  ctx.restore();
  return [];
}

/* A few wedges of paper in from the edges, toward what matters: the way a
 * page says fast. Few and broad: it is not to be a grey of thin lines. */
function rush(ctx, P, cx, cy, clear, n, turn) {
  ctx.save();
  trace(ctx, P);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 250, 236, .82)';
  for (let i = 0; i < n; i += 1) {
    const a = ((i + 0.5 * Math.sin(i * 7.3)) / n) * Math.PI * 2 + turn;
    const wide = 0.012 + 0.02 * Math.abs(Math.sin(i * 3.7));
    const from = clear * (1 + 0.35 * Math.abs(Math.sin(i * 5.1)));
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * from * 1.45, cy + Math.sin(a) * from);
    ctx.lineTo(cx + Math.cos(a - wide) * 1400, cy + Math.sin(a - wide) * 1400);
    ctx.lineTo(cx + Math.cos(a + wide) * 1400, cy + Math.sin(a + wide) * 1400);
    ctx.fill();
  }
  ctx.restore();
}

function edge(ctx, P) {
  trace(ctx, P);
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 9;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/* set as large as it goes in `room` */
function fitted(ctx, text, px, room) {
  const w = wordWidth(ctx, text, px);
  return w > room ? (px * room) / w : px;
}

/* how far a balloon's tail comes out of it, at the longest */
const TAIL = 120;

/* `at` is whoever says it, if they are in the picture: it stands on the side
 * they are not on, and points at them */
function balloon(ctx, P, text, room, [at, mine]) {
  ctx.save();
  trace(ctx, P);
  ctx.clip();
  ctx.font = `italic 900 25px ${FONT}`;
  const rows = [''];
  /* a script with no spaces is broken anywhere */
  const words = /\s/.test(text) ? text.split(/(?<=\s)/) : Array.from(text);
  for (const w of words) {
    const k = rows.length - 1;
    if (rows[k] && ctx.measureText(rows[k] + w.trimEnd()).width > room) {
      rows.push(w);
    } else {
      rows[k] += w;
    }
  }
  const wide = Math.max(...rows.map((r) => ctx.measureText(r.trimEnd()).width)) + 52;
  const tall = rows.length * 31 + 34;
  const L = Math.min(...P.map((p) => p[0])) + 78;
  const R = Math.max(...P.map((p) => p[0])) - 24;
  /* nobody in the picture to have said it, and it has no tail */
  const seen = at && at[0] > L - 78 && at[0] < R + 24 && at[1] > P[1][1] && at[1] < P[2][1];
  const far = seen ? at : [L, 1300];
  /* in the corner that hides the least of the two cars */
  const hides = (c, x, y, w, h) => (c ? Math.max(0, Math.min(x + wide, c[0] + w) - Math.max(x, c[0] - w))
    * Math.max(0, Math.min(y + tall, c[1] + h) - Math.max(y, c[1] - h)) : 0);
  const top = P[1][1] + 50;
  const low = P[2][1] - tall - 26;
  const [x, y1] = [[R - wide, top], [L, top], [R - wide, low], [L - 44, low]]
    .map(([u, v], i) => [u, v, hides(at, u, v, 62, 48) * 2 + hides(mine, u, v, 105, 62) + i + (i % 2 === (far[0] < (L + R) / 2 ? 0 : 1) ? 0 : 1)])
    .sort((p, q) => p[2] - q[2])[0];
  /* the tail leaves it on the side they are on, and goes most of the way to
   * them: a stub under the middle of it was as near the player's own car, who
   * then said it */
  const cx = x + wide / 2;
  const cy = y1 + tall / 2;
  const dx = far[0] - cx;
  const dy = far[1] - cy;
  const out = 1 / Math.max(0.001, Math.abs(dx) / (wide / 2), Math.abs(dy) / (tall / 2));
  const fx = cx + dx * out * 0.72;
  const fy = cy + dy * out * 0.72;
  const l = Math.hypot(dx, dy) || 1;
  /* and no further than TAIL out of it, however far off they are: from one end
   * of a panel to the other it was a spike */
  const go = Math.max(0, Math.min(1 - 46 / l, out + TAIL / l));
  const tail = () => {
    ctx.beginPath();
    ctx.moveTo(fx - (dy / l) * 21, fy + (dx / l) * 21);
    ctx.lineTo(cx + dx * go, cy + dy * go);
    ctx.lineTo(fx + (dy / l) * 21, fy - (dx / l) * 21);
    ctx.closePath();
  };
  const body = () => {
    ctx.beginPath();
    ctx.roundRect(x, y1, wide, tall, 26);
  };
  const inside = Math.abs(dx) < wide / 2 && Math.abs(dy) < tall / 2;
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#ffffff';
  for (const act of ['stroke', 'fill']) {
    if (seen && !inside) {
      tail();
      ctx[act]();
    }
    body();
    ctx[act]();
  }
  ctx.fillStyle = INK;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  rows.forEach((r, i) => ctx.fillText(r.trimEnd(), x + wide / 2, y1 + 34 + i * 31));
  ctx.restore();
}

/* What a panel can show of a game's canvas: a wide screen's is mostly not. */
function grab(from) {
  const h = from.height;
  const w = Math.min(from.width, Math.round(h * 2));
  const u = Math.min(1, (PIC_W * sizeFor(h)) / w);
  const c = document.createElement('canvas');
  c.width = Math.round(w * u);
  c.height = Math.round(h * u);
  if (from.missed) {
    /* this frame was not drawn: what is there is the one before, of something
     * else, and an empty picture is asked for again below */
    return c;
  }
  c.getContext('2d').drawImage(from, (from.width - w) / 2, 0, w, h, 0, 0, c.width, c.height);
  c.tall = h;
  return c;
}

/* `pics` the three pictures, `words` as above, `times` its own size */
export function drawPage(canvas, pics, words, times = 1) {
  canvas.width = PAGE_W * times;
  canvas.height = PAGE_H * times;
  const ctx = canvas.getContext('2d');
  ctx.scale(times, times);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  const [A, B, C] = PANELS;
  panel(ctx, A, pics[0]);
  rush(ctx, A, PAGE_W / 2, 350, 285, 26, 0.2);
  panel(ctx, B, pics[1]);
  const them = panel(ctx, C, pics[2]);
  edge(ctx, A);
  edge(ctx, B);
  edge(ctx, C);
  /* the place, on a slip over the corner of the first */
  const place = words.place;
  ctx.save();
  ctx.font = `italic 900 30px ${FONT}`;
  const pw = ctx.measureText(place).width + 44;
  ctx.translate(M + 20, M + 22);
  ctx.rotate(-0.022);
  ctx.fillStyle = INK;
  ctx.fillRect(6, 7, pw, 54);
  ctx.fillStyle = '#e0353b';
  ctx.fillRect(0, 0, pw, 54);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.strokeRect(0, 0, pw, 54);
  ctx.fillStyle = '#fff6e0';
  ctx.textBaseline = 'middle';
  ctx.fillText(place, 22, 28);
  ctx.restore();
  /* one sound on a page, and the number that goes with it */
  const kana = words.sound || SFX.drift;
  const kw = sfxWidth(kana, 104);
  ctx.save();
  ctx.translate(PAGE_W - M - 28 - kw, M + 24);
  ctx.rotate(0.05);
  drawSfx(ctx, kana, 0, 0, 104, INKS.sakura);
  ctx.restore();
  if (words.call) {
    const px = fitted(ctx, words.call, 92, words.room || 420);
    drawWord(ctx, words.call, M + 26, 618, px, INKS.amber, { rim: true });
  }
  if (words.said) {
    balloon(ctx, C, words.said, 260, them);
  }
  /* the foot of it: the marks, what for, and where it was done */
  let x = M + 4;
  const base = 1206;
  if (words.big) {
    const px = fitted(ctx, words.big, 168, words.other ? 370 : 590);
    drawWord(ctx, words.big, x, base, px, INKS.amber);
    x += wordWidth(ctx, words.big, px) + 26;
  }
  if (words.other) {
    /* and whoever it was against, smaller */
    ctx.fillStyle = INK;
    ctx.textBaseline = 'alphabetic';
    ctx.font = `italic 900 27px ${FONT}`;
    ctx.fillText(words.against, x + 6, base - 104, 220);
    drawWord(ctx, words.other, x, base, fitted(ctx, words.other, 88, 220), INKS.cream);
  }
  if (words.badge) {
    ctx.save();
    ctx.translate(x + 62, base - 62);
    ctx.rotate(0.08);
    ctx.fillStyle = INK;
    ctx.fillRect(-54, -52, 124, 124);
    ctx.fillStyle = INKS.mint;
    ctx.fillRect(-62, -62, 124, 124);
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.strokeRect(-62, -62, 124, 124);
    ctx.fillStyle = INK;
    ctx.font = `italic 900 ${Array.from(words.badge).length > 1 ? 64 : 88}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(words.badge, -4, 6);
    ctx.restore();
  }
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  let size = 34;
  do {
    ctx.font = `italic 900 ${size}px ${FONT}`;
    size -= 2;
  } while (size > 16 && ctx.measureText(words.line).width > 600);
  ctx.fillText(words.line, M + 6, 1284);
  const mark = [{ text: 'WEB', fill: INKS.cream }, { text: 'FPV', fill: INKS.sakura }];
  drawRuns(ctx, mark, PAGE_W - M - wordWidth(ctx, 'WEBFPV', 74), 1246, 74);
  ctx.font = `800 25px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.fillText('webfpv.org', PAGE_W - M - 6, 1290);
  return canvas;
}

/* The page stands on the run's own picture, out of focus and in the dark under
 * a screen of dots, with a sheet of the pad under it and what can be done with
 * it at its side: one thing in the middle, with air round it at any size. */
const CSS = `
.rp { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; gap: calc(38px * var(--ui-k, 1)); padding: 24px max(24px, env(safe-area-inset-left)); box-sizing: border-box; background: #221e33; overflow: hidden; pointer-events: auto; font-family: var(--ui-font); }
.rp-far { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .62; }
.rp::before { content: ''; position: absolute; inset: 0; z-index: 1; background: radial-gradient(circle, rgba(20, 16, 34, .62) 34%, transparent 38%) 0 0 / calc(9px * var(--ui-k, 1)) calc(9px * var(--ui-k, 1)), radial-gradient(ellipse at 50% 50%, rgba(29, 26, 43, .1), rgba(29, 26, 43, .78)); }
.rp > :is(.rp-page, .gs) { position: relative; z-index: 2; }
.rp-page { height: min(86%, calc((100vw - 370px * var(--ui-k, 1)) * 1.25)); aspect-ratio: 4 / 5; transform: rotate(-1deg); }
.rp-page::before { content: ''; position: absolute; inset: 0; background: #e9dfc4; outline: calc(4px * var(--ui-k, 1)) solid #1d1a2b; transform: rotate(2.6deg); box-shadow: calc(12px * var(--ui-k, 1)) calc(14px * var(--ui-k, 1)) 0 rgba(18, 14, 30, .6); }
.rp-page::after { content: ''; position: absolute; inset: 0; z-index: -1; background: #f7f0dc; }
.rp-page canvas { position: absolute; inset: 0; width: 100%; height: 100%; background: #f7f0dc; outline: calc(4px * var(--ui-k, 1)) solid #1d1a2b; }
.rp-page.is-in { animation: rp-in .32s cubic-bezier(.2, 1.5, .4, 1); }
@keyframes rp-in { from { transform: rotate(3deg) scale(.92); } }
.rp .gs { left: auto; top: auto; flex: none; width: 272px; transform: rotate(1deg); max-height: none; overflow: visible; }
.rp .gs-acts { display: grid; grid-auto-flow: row; grid-template-columns: 1fr; margin-top: 16px; gap: 14px; } .rp .gs-acts button { min-height: 46px; font-size: 18px; } .rp .gs-acts button.gs-go { min-height: 60px; font-size: 21px; }
.rp .gs-acts button:disabled { opacity: .5; filter: grayscale(1); box-shadow: none; }
.rp-page p { position: absolute; inset: 0; display: grid; place-items: center; margin: 0; background: #f7f0dc; font: 900 italic 24px/1.2 var(--ui-font); color: #1d1a2b; }
@media (max-width: 700px) and (orientation: portrait) { .rp { flex-direction: column; gap: 26px; } .rp-page { height: auto; width: min(94%, calc((100vh - 270px) * .8)); } .rp .gs { width: min(100%, 360px); padding: 14px 18px 18px; } .rp .gs-acts { margin-top: 12px; gap: 12px; } }
@media (max-height: 480px) { .rp { padding-block: 8px; gap: 30px; } .rp-page { height: 92%; } .rp .gs { width: 190px; padding: 14px; } }
@media (prefers-reduced-motion: reduce) { .rp-page.is-in { animation: none; } }
`;

const el = (tag, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (text) {
    e.textContent = text;
  }
  return e;
};

/* Nothing in it at all, looked for in a handful of its pixels. (Made small on
 * the card, like the picture, and only those asked back: asked for in memory,
 * all eight million of a 4K picture come back first.) */
function blank(pic) {
  const c = document.createElement('canvas');
  c.width = 6;
  c.height = 6;
  const g = c.getContext('2d');
  g.drawImage(pic, 0, 0, 6, 6);
  const d = g.getImageData(0, 0, 6, 6).data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] + d[i + 1] + d[i + 2] > 6) {
      return false;
    }
  }
  return true;
}

export function openPage(root, {
  take, words, file, back, draw = drawPage, panels = PANELS.length,
}) {
  if (!document.getElementById('rp-css')) {
    const s = el('style');
    s.id = 'rp-css';
    s.textContent = CSS;
    document.head.append(s);
  }
  const box = el('div', 'rp');
  const page = el('div', 'rp-page');
  const wait = el('p', '', tr('Loading'));
  page.append(wait);
  const side = el('div', 'gs');
  const acts = el('div', 'gs-acts');
  const save = el('button', 'gs-go', tr('Save share card'));
  const done = el('button', '', tr('Back'));
  save.type = 'button';
  done.type = 'button';
  save.disabled = true;
  acts.append(save, done);
  side.append(el('span', 'gs-tag', tr('Manga page')), acts);
  const far = el('canvas', 'rp-far');
  box.append(far, page, side);
  root.append(box);
  const canvas = el('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', [words.title, words.place, words.big, words.badge, words.line].filter(Boolean).join('. '));
  let open = true;
  let kept = [];
  let times = 1;
  const it = {
    box,
    canvas,
    ready: false,
    close() {
      if (!open) {
        return;
      }
      open = false;
      closePadRow(side);
      box.remove();
      canvas.width = 0;
      for (const p of kept) {
        if (p) {
          p.width = 0;
        }
      }
      back();
    },
  };
  done.addEventListener('click', () => {
    pageShell.sound('back');
    it.close();
  });
  save.addEventListener('click', async () => {
    pageShell.sound('select');
    save.disabled = true;
    try {
      const poster = draw(el('canvas'), kept, words, times);
      const url = URL.createObjectURL(await new Promise((f, no) => poster.toBlob((b) => (b ? f(b) : no(new Error('no picture'))), 'image/jpeg', 0.9)));
      poster.width = 0;
      const a = el('a');
      a.href = url;
      a.download = `${file}.jpg`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      save.textContent = tr('Share card saved');
    } catch (e) {
      console.warn('runpage: the picture was not saved', e);
    }
    save.disabled = false;
  });
  openPadRow(side, { cls: 'is-pick', first: done, back: () => it.close() });
  (async () => {
    const pics = [];
    for (let k = 0; k < panels && open; k += 1) {
      let pic = await take(k, grab);
      /* A frame cap, or a card that is behind, leaves out a frame's drawing,
       * and a picture taken of that one is black, or grab() leaves it empty:
       * another, then. */
      for (let n = 0; n < 20 && open && pic && blank(pic); n += 1) {
        pic = await take(k, grab);
      }
      if (!open) {
        return;
      }
      pics.push(pic);
      /* each panel is on the page as it is taken: on a slow computer the three
       * are seconds, and an empty sheet stood there for all of them */
      times = Math.max(times, sizeFor((pic && pic.tall) || 0));
      const last = k === panels - 1;
      if (k === 0) {
        wait.remove();
        page.append(canvas);
        page.classList.add('is-in');
      }
      /* no more dots than it is shown with: the poster is made for whoever
       * saves it */
      const shown = Math.ceil(((canvas.clientHeight * (window.devicePixelRatio || 1)) / PAGE_H) * 8) / 8;
      draw(canvas, pics, last ? words : { ...words, said: '' }, Math.max(1, Math.min(times, shown || times)));
      if (pic && !far.dataset.on) {
        /* a few dozen dots of the first of them, drawn large, is out of focus
         * and costs nothing */
        far.dataset.on = '1';
        far.width = 48;
        far.height = 27;
        const g = far.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(pic, 0, 0, 48, 27);
      }
    }
    kept = pics;
    save.disabled = false;
    it.ready = true;
    openPadRow(side, { cls: 'is-pick', first: save, back: () => it.close() });
  })().catch((e) => {
    console.warn('runpage: no page', e);
    it.close();
  });
  return it;
}
