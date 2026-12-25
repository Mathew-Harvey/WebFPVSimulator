/*
 * drifthud.js: the HUD of a Drift Matsuri round with bots
 * (src/game/driftround.js). Goat herding's (src/ui/herdhud.js), with reels
 * for goats: the take's clock, the leader, a tag over every bot with its
 * score, arrows to the ones off screen, and the round's results with every
 * take's score and grade. The pilot's own viewfinder and score are the
 * map's (src/ui/filmhud.js), which stays up under this.
 *
 * COST. The dogfight HUD's: one 2D canvas cleared only where it was drawn,
 * a handful of strokes a frame, DOM written only when a value changes, the
 * lettered callout painted once. Fetched only when a round is flown.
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

import { DogfightHud, nameOf } from './dogfighthud.js';
import { PadPresses, standardPad, walkWay } from './padkeys.js';
import { MAX_PILOTS, ME } from '../game/dogfight.js';
import { gradeOf } from '../game/film.js';
import { tr, translating, trf } from '../i18n/i18n.js';

const INK = '#0b1116';
const AMBER = '#ffd45c';
const MINT = '#7dffb4';

/*
 * THE ROUND IS OVER AND THE PILOT IS STILL FLYING, so nothing is put in the
 * middle of their picture. The owner, 2026-12-24: "when the filming is over
 * the window should not pop up in the middle of the view when i'm flying,
 * cause i migh twant to just keep flying and having fun and ignore the
 * filming". A note at the edge says how it went and opens the table (F) when
 * the pilot chooses; after NOTE_BIG_MS it folds to its title, out of the
 * way. On a phone it is folded from the start: open, it lay over the right
 * thumb's stick. The pause menu has the table and the film too
 * (ui.onFilmNow).
 */
const NOTE_BIG_MS = 12000;
const NOTE_CSS = `
.df-note { position: absolute; right: max(12px, env(safe-area-inset-right)); top: 96px; max-width: min(330px, 62vw); background: #f7f0dc; color: ${INK}; border: 3px solid ${INK}; box-shadow: 4px 4px 0 ${INK}; pointer-events: auto; }
.df-note h3 { margin: 0; display: flex; gap: 10px; align-items: center; justify-content: space-between; background: ${INK}; color: ${MINT}; padding: 5px 6px 5px 10px; font: 900 italic 15px/1.2 var(--ui-font); letter-spacing: .03em; }
.df-note p { margin: 0; padding: 7px 10px 0; font: 800 13px/1.35 var(--ui-font); }
.df-note .df-note-acts { display: flex; flex-wrap: wrap; gap: 8px; padding: 8px 10px 10px; }
.df-note .df-btn { font-size: 12px; padding: 7px 10px; box-shadow: 3px 3px 0 ${INK}; }
.df-note .df-note-x { min-width: 28px; padding: 3px 6px; font: 900 14px/1 var(--ui-font); background: #f7f0dc; color: ${INK}; border: 2px solid ${INK}; cursor: pointer; }
.df-note kbd { display: inline-block; min-width: 1.5em; margin-left: 6px; padding: 1px 0; text-align: center; font: 900 11px/1.4 var(--ui-font); color: #f7f0dc; background: ${INK}; border-radius: .7em; }
.df-note.is-small p, .df-note.is-small .df-note-acts { display: none; }
.df-note.is-small h3 { cursor: pointer; }
.df-note .df-note-go { margin-left: auto; font: 900 12px/1.2 var(--ui-font); padding: 4px 10px; background: ${AMBER}; color: ${INK}; border: 2px solid ${INK}; cursor: pointer; }
.df-note:not(.is-small) .df-note-go { display: none; }
.df-medal span + span { display: block; }
.df-result .df-btn.is-pad { outline: 4px solid #f0567f; outline-offset: 2px; }
/* a phone on its side: the callouts and the right thumb are lower down */
@media (max-height: 560px) { .df-note { top: 70px; max-width: min(300px, 46vw); } .is-take.is-alone > .df-score { top: 10px; } }
/* and on a phone, between Pause and the round's score */
@media (pointer: coarse) and (max-height: 560px) { .df-note { top: 46px; } }
/* the filming round's table and its note grow with a tall window, as the
 * games' own pages do (src/ui/uiscale.js); the other games' tables do not */
.df-result.is-film, .df-note.is-film, .is-take > :is(.df-score, .df-me-panel, .df-feed) { zoom: var(--ui-k, 1); }
.df-hud.is-take { font-family: var(--ui-font); }
/* nobody to be ahead of: the clock, and the slate has the rest */
.is-take.is-alone > .df-me-panel, .is-take.is-alone > .df-score > :not(.df-clock) { display: none; }
/* six buttons on the table want one row, so the card is wider and they closer */
.df-result:has(.df-row.is-many) { width: min(880px, 94vw); }
.df-result .df-row.is-many { gap: 10px; }
.df-result .df-row.is-many .df-btn { font-size: 14px; letter-spacing: .05em; padding: 11px 12px; }
/* a ground game's table is two rows as its results are: again and get in,
 * then the rest, each row sharing the width */
.df-result .df-row.is-split .df-btn { flex: 1 1 auto; }
.df-result .df-row.is-split .df-btn.is-go, .df-result .df-row.is-split .df-btn.is-self { flex-basis: 40%; font-size: 17px; padding: 13px 12px; }
.df-result .df-row.is-split .df-break { flex-basis: 100%; height: 0; }
@media (max-width: 900px) { .df-result .df-row.is-many .df-btn { font-size: 12px; letter-spacing: .02em; padding: 9px 9px; } .df-result .df-row.is-split .df-btn.is-go, .df-result .df-row.is-split .df-btn.is-self { font-size: 14px; padding: 11px 9px; } }
/* a phone on its side: the whole table fits, where its head was off the top */
@media (max-height: 520px) {
  .df-result { max-height: calc(100vh - 12px); overflow: auto; }
  .df-result h2 { padding: 5px 14px; font-size: 20px; } .df-result h2 small { margin-bottom: 0; }
  .df-result .df-cols { padding: 7px 12px; gap: 10px; }
  .df-result table { font-size: 13px; } .df-result th { padding: 2px 8px; } .df-result td { padding: 2px 8px; }
  .df-result .df-row { padding: 7px 12px 10px; gap: 8px; }
  .df-result .df-row.is-split .df-btn.is-go, .df-result .df-row.is-split .df-btn.is-self { flex-basis: auto; font-size: 12px; padding: 9px 9px; }
  .df-result .df-row.is-split .df-break { display: none; }
}
`;


/* A screen a thumb flies on, and a short one. */
function phone() {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse) and (max-height: 560px)').matches;
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) {
    n.className = cls;
  }
  if (text != null) {
    n.textContent = text;
  }
  return n;
}

export class DriftHud extends DogfightHud {
  constructor(root, opts = {}) {
    super(root, opts);
    this.root.classList.add('rb-hud', 'is-take');
    /* Nothing to fire: the touch buttons never show. The pilot's own
     * score is the viewfinder's, so the panel here says where they stand. */
    this.touch.remove();
    this.onWatch = opts.onWatch || null;
    this.onChangeTrack = opts.onChangeTrack || null;
    this.onSelf = opts.onSelf || null;
    const gl = el('div', 'df-lbl');
    this.placeText = el('em', null, '-');
    gl.append(el('span', null, 'YOUR PLACE'), this.placeText);
    this.me.replaceChildren(gl);
    if (!document.getElementById('df-note-css')) {
      const st = el('style', null, NOTE_CSS);
      st.id = 'df-note-css';
      document.head.append(st);
    }
    this.note = el('div', 'df-note is-off is-film');
    this.root.append(this.note);
    this.result.classList.add('is-film');
    /* Open only when the pilot asked: see NOTE_BIG_MS. */
    this.tableOpen = false;
    this.noteShut = false;
    this.noteAt = 0;
    this.lastG = null;
    this.lastExtra = null;
  }

  /* Over, with a table to show: the pilot is on the quad, not at a wheel. */
  isOver(g = this.lastG) {
    return Boolean(g && g.over && !(g.wheel > 0));
  }

  openResults() {
    if (this.isOver()) {
      this.tableOpen = true;
      this.note.classList.add('is-off');
    }
  }

  closeResults() {
    this.tableOpen = false;
  }

  toggleResults() {
    if (this.tableOpen) {
      this.closeResults();
    } else {
      this.openResults();
    }
  }

  /* How the round went for this pilot, for the note and the pause menu. */
  summary(g = this.lastG) {
    if (!g || !g.over) {
      return null;
    }
    const rows = g.standings();
    const place = rows.findIndex((r) => r.slot === ME);
    const mine = g.pops[ME];
    const out = [];
    if (place >= 0 && rows.length > 1) {
      out.push(translating() ? trf('{0} of {1}, a place', place + 1, rows.length) : `${place + 1} of ${rows.length}`);
    }
    if (mine) {
      out.push(trf('{0} points, grade {1}', mine, gradeOf(mine, g.takeMs)));
    }
    return { line: out.join(' \u00b7 '), mine };
  }

  setVisible(on) {
    if (on === this.visible) {
      return;
    }
    this.visible = on;
    this.root.classList.toggle('is-off', !on);
    /* The pause menu has its own way to the table, and it does not come back
     * over the flying when the menu goes. */
    if (!on) {
      this.tableOpen = false;
    }
    if (this.root.parentNode) {
      this.root.parentNode.classList.toggle('df-on', on);
    }
  }

  event(e) {
    if (e.type === 'go') {
      return 'select';
    }
    if (e.type === 'over') {
      return 'gate';
    }
    return null;
  }

  /*
   * WHERE THE SURFER IS. A car is on a road and the road says where to look;
   * a sea is a kilometre of blue with somebody on it, so the nearest one has
   * an arrow to them and, until the lens is close, a mark over their head.
   */
  findSurfer(ctx, g, camera, mx, my, mz) {
    const poses = g.pen.poses();
    const { cars } = g.film;
    let near = null;
    let best = Infinity;
    for (let c = 0; c < cars.length; c += 1) {
      const p = poses[cars[c].slot];
      if (p && p.on) {
        const d = (p.x - mx) ** 2 + (p.y - my) ** 2 + (p.z - mz) ** 2;
        if (d < best) {
          best = d;
          near = p;
        }
      }
    }
    if (!near) {
      return;
    }
    const d = Math.sqrt(best);
    const p = this.project(near.x, near.y + 2.4, near.z, camera, this.onP);
    if (p.behind || p.x < 8 || p.x > this.w - 8 || p.y < 8 || p.y > this.h - 8) {
      /* and how far, which is what says it is the right way that they are
       * going: by fives, for a number that never stands still is not read */
      const far = Math.round(d / 5) * 5;
      if (this.farAt !== far) {
        this.farAt = far;
        this.farSays = `${tr('SURFER')} ${far} m`;
      }
      this.edgeArrow(ctx, p, MINT, this.farSays, true);
      return;
    }
    if (d < 26) {
      return;
    }
    this.mark(p.x, p.y - 12, 34);
    ctx.fillStyle = MINT;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 13, p.y - 22);
    ctx.lineTo(p.x, p.y - 6);
    ctx.lineTo(p.x + 13, p.y - 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  frame(g, t, camera, nowMs, extra = {}) {
    if (!this.visible) {
      return;
    }
    this.resize();
    const L = this.last;
    const ctx = this.ctx;
    const k = g.k;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.dirtyN >= this.dirty.length / 3) {
      ctx.clearRect(0, 0, this.w, this.h);
    } else {
      for (let n = 0; n < this.dirtyN; n += 1) {
        const j = n * 3;
        const r = this.dirty[j + 2];
        ctx.clearRect(this.dirty[j] - r, this.dirty[j + 1] - r, r * 2, r * 2);
      }
    }
    this.dirtyN = 0;
    const u = 1 - t;
    const mx = g.x[ME];
    const my = g.y[ME];
    const mz = g.z[ME];
    const slots = g.cap || MAX_PILOTS;
    this.offBegin(slots);
    /* Over every bot: a chevron and its take's score. */
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < slots; i += 1) {
      if (i === ME || !g.live(i)) {
        continue;
      }
      const x = g.xPrev[i] * u + g.x[i] * t;
      const y = g.yPrev[i] * u + g.y[i] * t;
      const z = g.zPrev[i] * u + g.z[i] * t;
      const dx = x - mx;
      const dy = y - my;
      const dz = z - mz;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const p = this.project(x, y, z, camera, this.onP);
      const on = !p.behind && p.x > 8 && p.x < this.w - 8 && p.y > 8 && p.y < this.h - 8;
      if (!on) {
        this.offAdd(i, d, p);
        continue;
      }
      const s = Math.max(10, Math.min(30, (30 * k * 6) / Math.max(d, 0.1)));
      const top = p.y - s - 30;
      this.mark(p.x, top - 6, 46);
      ctx.fillStyle = AMBER;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x - 9, top - 6);
      ctx.lineTo(p.x, top + 4);
      ctx.lineTo(p.x + 9, top - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(p.x - 20, top - 27, 40, 16);
      ctx.fillStyle = MINT;
      ctx.fillText(String(g.pops[i]), p.x, top - 19);
    }
    if (!g.sea) {
      this.offDraw(ctx, g);
    } else if (g.pen && g.film && !g.over) {
      this.findSurfer(ctx, g, camera, mx, my, mz);
    }

    const score = 'BEST REEL';
    if (L.meScore !== score) {
      L.meScore = score;
      this.scoreMe.textContent = tr(score);
    }
    const ms = g.roundMs || (g.room && g.taking) ? g.leftMs() : -1;
    /* It stops with the round: a quad in the sea ends its take early, and the
     * clock ran on beside "Round over". */
    const clock = g.over && L.clock ? L.clock : clockText(Math.max(0, ms));
    if (L.clock !== clock) {
      L.clock = clock;
      this.scoreClock.textContent = tr(clock);
    }
    /* The leader, read from the counts: standings() is a table a frame. */
    let lead = -1;
    for (let i = 0; i < slots; i += 1) {
      if (g.inFight[i] && g.pops[i] > 0 && (lead < 0 || g.pops[i] > g.pops[lead])) {
        lead = i;
      }
    }
    const best = lead >= 0 ? `TOP ${nameOf(lead, g)} ${g.pops[lead]}` : '';
    if (L.best !== best) {
      L.best = best;
      this.scoreBest.textContent = lead >= 0 ? trf('TOP {0} {1}', tr(nameOf(lead, g)), g.pops[lead]) : '';
      this.scoreBest.classList.toggle('is-off', !best);
    }
    let place = 1;
    let rivals = 0;
    for (let i = 1; i < slots; i += 1) {
      rivals += g.inFight[i] ? 1 : 0;
      if (g.inFight[i] && g.pops[i] > g.pops[ME]) {
        place += 1;
      }
    }
    const alone = !rivals && !g.room;
    if (L.alone !== alone) {
      L.alone = alone;
      this.root.classList.toggle('is-alone', alone);
    }
    const mine = g.startedMs < 0 ? '-' : String(place);
    if (L.mine !== mine) {
      L.mine = mine;
      this.placeText.textContent = tr(mine);
    }

    let banner = '';
    if (g.room) {
      if (!g.over && g.startedMs < 0) {
        banner = g.host
          ? 'Press G or the pause menu to start a round. Everybody films one take, and the best reel wins.'
          : 'The host starts each round. Everybody films one take, and the best reel wins.';
      }
    } else if (!g.over && g.startedMs < 0) {
      const n = g.driftRules ? g.driftRules.bots : 0;
      banner = n
        ? `Take off to start your take. ${n === 1 ? 'One bot is' : `${n} bots are`} filming too. The best reel wins.`
        : (g.pen && g.pen.words ? 'Take off to start your take.' : 'Take off to start your take. Film the battles close, smooth and in the zones.');
    }
    if (L.banner !== banner) {
      L.banner = banner;
      /* a sea and a hillside have no battles and no zones: their own words */
      this.banner.textContent = tr(banner) + (banner === 'Take off to start your take.' ? tr(g.pen.words.tip) : '');
      this.banner.classList.toggle('is-off', !banner);
    }

    this.lastG = g;
    this.lastExtra = extra;
    const over = this.isOver();
    if (L.over !== over) {
      L.over = over;
      this.tableOpen = false;
      this.noteShut = false;
      this.noteAt = nowMs;
      L.noted = null;
      L.small = null;
    }
    const showing = over && this.tableOpen;
    if (L.showing !== showing) {
      L.showing = showing;
      this.result.classList.toggle('is-off', !showing);
      this.pad = null;
      if (showing) {
        this.showResult(g, extra);
        this.padOpen();
      }
    }
    if (showing) {
      this.padWalk();
    }
    const noted = over && !this.tableOpen && !this.noteShut;
    if (L.noted !== noted) {
      L.noted = noted;
      this.note.classList.toggle('is-off', !noted);
      if (noted) {
        this.showNote(g, extra);
      }
    }
    if (noted) {
      const small = nowMs - this.noteAt > NOTE_BIG_MS || phone();
      if (L.small !== small) {
        L.small = small;
        this.note.classList.toggle('is-small', small);
      }
    }
    const keys = showing && this.resultKeys && g.room;
    if (keys && L.keys !== (g.host ? 'host' : 'guest')) {
      L.keys = g.host ? 'host' : 'guest';
      this.resultKeys.textContent = tr(g.host ? 'Press G for another round' : 'The host starts the next round');
    }
    if (!showing) {
      L.keys = null;
    }
  }

  /*
   * THE TABLE ON A PAD, over the flying: the D-pad walks its buttons, A
   * presses the lit one and B puts it away. Its own reader, not the row the
   * other games' pages open (padkeys.js): the sticks are flying the quad and
   * the keys are too, so neither is taken.
   */
  padOpen() {
    if (!standardPad()) {
      return;
    }
    this.pad = { presses: new PadPresses(false), at: null };
    this.pad.at = this.result.querySelector('.df-btn');
    if (this.pad.at) {
      this.pad.at.classList.add('is-pad');
    }
  }

  padWalk() {
    const p = this.pad && this.pad.presses.poll();
    if (!p) {
      return;
    }
    const way = ['up', 'down', 'left', 'right'].find((k) => p[k]);
    if (way) {
      this.pad.at = walkWay(this.result, this.pad.at, way, 'is-pad');
    } else if (p.a && this.pad.at && this.pad.at.isConnected) {
      this.pad.at.click();
    } else if (p.b) {
      this.closeResults();
    }
  }

  showNote(g, extra) {
    const head = el('h3');
    head.append(el('span', null, tr('Round over')));
    head.addEventListener('click', (e) => {
      if (this.note.classList.contains('is-small') && e.target.tagName !== 'BUTTON') {
        this.openResults();
      }
    });
    const go = el('button', 'df-note-go', tr('Results'));
    go.type = 'button';
    go.addEventListener('click', () => {
      go.blur();
      this.openResults();
    });
    head.append(go);
    const x = el('button', 'df-note-x', '\u00d7');
    x.type = 'button';
    x.setAttribute('aria-label', tr('Close'));
    x.addEventListener('click', () => {
      this.noteShut = true;
    });
    head.append(x);
    const sum = this.summary(g);
    const acts = el('div', 'df-note-acts');
    const act = (words, run, key = '') => {
      const b = el('button', 'df-btn', tr(words));
      b.type = 'button';
      if (key) {
        b.append(el('kbd', null, key));
      }
      /* A click must not leave the button holding the keys the pilot flies with. */
      b.addEventListener('click', () => {
        b.blur();
        run();
      });
      acts.append(b);
      return b;
    };
    /* F is a key. A pad's way to the table is Start, which lights it in the
     * pause (padStartTick, src/main.js). */
    act('Results', () => this.openResults(), standardPad() ? '\u2261' : 'F').classList.add('is-go');
    if (extra.film && extra.film()) {
      act('Watch your film', () => this.onWatch && this.onWatch());
    }
    if (!g.room || g.host) {
      act('Film again', () => this.onAgain && this.onAgain());
    }
    this.note.replaceChildren(head, el('p', null, sum ? sum.line : ''), acts);
  }

  showResult(g, extra) {
    const rows = g.standings();
    let title;
    if (g.winner === ME) {
      title = 'YOU WIN!';
    } else if (g.winner >= 0) {
      title = `${nameOf(g.winner, g).toUpperCase()} WINS`;
    } else {
      title = rows[0] && rows[0].reel > 0 ? 'A DRAW!' : 'NOTHING FILMED';
    }
    const h = el('h2');
    h.append(el('small', null, extra.kicker || 'Drift Matsuri'), document.createTextNode(title));
    const table = el('table');
    const head = el('tr');
    head.append(el('th', 'n', '#'), el('th', null, 'PILOT'), el('th', 'n', 'REEL'), el('th', 'n', 'GRADE'));
    table.append(head);
    rows.forEach((r, n) => {
      const tr = el('tr', r.slot === ME ? 'is-me' : null);
      const name = el('td', null, nameOf(r.slot, g));
      if (r.bot) {
        name.append(el('span', 'df-bot', 'BOT'));
      }
      /* Somebody on a bike is filmed, and has no reel to show for it. */
      const rides = !r.reel && extra.riding && extra.riding(r.slot);
      tr.append(el('td', 'n', String(n + 1)), name, el('td', 'n', rides ? 'RIDER' : String(r.reel)), el('td', 'n', rides ? '' : r.grade || gradeOf(r.reel, g.takeMs)));
      table.append(tr);
    });
    const medals = el('div');
    const medal = (b, s) => {
      const m = el('div', 'df-medal');
      m.append(el('b', null, b), el('span', null, s));
      medals.append(m);
    };
    const mine = g.pops[ME];
    if (!mine && extra.riding && extra.riding(ME)) {
      medal('You', 'On the bike, in everybody\'s reel');
    } else {
      medal('Your reel', trf('{0} points, grade {1}', mine, gradeOf(mine, g.takeMs)));
      /* What the take's card said, before it was a card over the flying. */
      const s = g.film && g.film.summary;
      if (s) {
        const pct = (v) => Math.round(v * 100);
        const shot = (w) => (translating() ? tr(w === 'Frame' ? 'Frame, of a shot' : 'Close, in a shot') : w);
        medals.lastChild.append(el('span', null, `${shot('Frame')} ${pct(s.frame)} \u00b7 ${shot('Close')} ${pct(s.close)} \u00b7 ${tr('Steady')} ${pct(s.smooth)}`));
      }
    }
    const place = rows.findIndex((r) => r.slot === ME);
    if (place >= 0 && rows.length > 1) {
      /* A place in a table is not a page of a book: other languages say the
       * two differently, so the place is looked up under its own name. */
      medal('Your place', translating() ? trf('{0} of {1}, a place', place + 1, rows.length) : `${place + 1} of ${rows.length}`);
    }
    const cols = el('div', 'df-cols');
    cols.append(table, medals);
    const row = el('div', 'df-row');
    const again = el('button', 'df-btn is-go', 'Film again');
    const change = el('button', 'df-btn', 'Change the round');
    const leave = el('button', 'df-btn', 'Leave');
    again.type = 'button';
    change.type = 'button';
    leave.type = 'button';
    again.addEventListener('click', () => this.onAgain && this.onAgain());
    change.addEventListener('click', () => this.onChange && this.onChange());
    leave.addEventListener('click', () => this.onLeave && this.onLeave());
    const keys = el('span', 'df-keys', '');
    this.resultKeys = keys;
    /* the pilot's own take, watched back, where the map keeps one */
    const watch = extra.film && extra.film() ? el('button', 'df-btn', 'Watch your film') : null;
    if (watch) {
      watch.type = 'button';
      watch.addEventListener('click', () => this.onWatch && this.onWatch());
    }
    /* Fly on puts the table away, and the note with it: they asked to fly. */
    const fly = el('button', 'df-btn', 'Fly on');
    fly.type = 'button';
    fly.addEventListener('click', () => {
      this.closeResults();
      this.noteShut = true;
      if (this.onFlyOn) {
        this.onFlyOn();
      }
    });
    if (g.room) {
      /* The room's next round is the host's, its rules are on the host's
       * pause menu, and leaving is leaving the room. */
      row.append(...(g.host ? [again, watch, fly] : [watch, fly]).filter(Boolean), keys);
    } else {
      /* Getting in is offered here as "Film it" is offered on the game's
       * results: the same switch, the other way. */
      const label = extra.self && extra.self();
      const self = label ? el('button', 'df-btn is-self', label) : null;
      if (self) {
        self.type = 'button';
        self.addEventListener('click', () => {
          this.closeResults();
          this.noteShut = true;
          if (this.onSelf) {
            this.onSelf();
          }
        });
      }
      /* On a ground game's track the results offer its other tracks, as the
       * other three games' results do. */
      const other = extra.tracks && extra.tracks() ? el('button', 'df-btn', 'Change track') : null;
      if (other) {
        other.type = 'button';
        other.addEventListener('click', () => this.onChangeTrack && this.onChangeTrack());
      }
      row.classList.toggle('is-many', Boolean(other || self));
      row.classList.toggle('is-split', Boolean(self));
      row.append(...[again, self, self && el('i', 'df-break'), change, watch, other, leave, fly, keys].filter(Boolean));
    }
    this.result.replaceChildren(h, cols, row);
  }
}

function clockText(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}
