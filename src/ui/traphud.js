/*
 * traphud.js: the HUD of Quad Trap's FLY half (src/game/trapround.js): the
 * score, lives as shells, the clock, a banner for the count in, the take
 * off and the pop, and the result. It is the dogfight's HUD with the
 * weapons taken off, as the goat herding's is (src/ui/herdhud.js).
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

import { DogfightHud } from './dogfighthud.js';
import { LIVES } from '../game/quadtrap.js';
import { tr } from '../i18n/i18n.js';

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

function clockText(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

export class TrapHud extends DogfightHud {
  constructor(root, opts = {}) {
    super(root, opts);
    this.root.classList.add('rb-hud');
    /* Nothing to fire. */
    this.touch.remove();
    const gl = el('div', 'df-lbl');
    this.scoreText = el('em', null, '0');
    gl.append(el('span', null, 'SCORE'), this.scoreText);
    this.me.replaceChildren(gl);
    this.shells = el('div', 'df-rack');
    this.me.append(this.shells);
    for (let i = 0; i < LIVES; i += 1) {
      this.shells.append(el('i'));
    }
    this.sayUntil = 0;
  }

  setVisible(on) {
    if (on === this.visible) {
      return;
    }
    this.visible = on;
    this.root.classList.toggle('is-off', !on);
    if (this.root.parentNode) {
      this.root.parentNode.classList.toggle('df-on', on);
    }
  }

  /* A short line over the view for a moment. */
  say(text, nowMs, ms = 1400) {
    this.sayText = text;
    this.sayUntil = nowMs + ms;
  }

  event(e, g, nowMs) {
    switch (e.type) {
      case 'go': this.say('GO. Run the gunners.', nowMs, 1600); return 'select';
      case 'peck':
        this.hurt.classList.add('is-on');
        requestAnimationFrame(() => this.hurt.classList.remove('is-on'));
        return 'hit';
      case 'pop': this.say('POPPED', nowMs, 2200); return 'select';
      case 'close': this.say(`CLOSE CALL +${e.pts}`, nowMs, 1000); return 'gate';
      case 'finish': this.say(`THROUGH +${e.pts}. Come back in to go again.`, nowMs, 2400); return 'gate';
      case 'back': this.say('Back in. Shield up.', nowMs, 1400); return null;
      default: return null;
    }
  }

  frame(g, t, camera, nowMs, extra = {}) {
    if (!this.visible) {
      return;
    }
    const L = this.last;
    const score = `SCORE ${g.score}`;
    if (L.meScore !== score) {
      L.meScore = score;
      this.scoreMe.textContent = tr(score);
      this.scoreText.textContent = String(g.score);
    }
    const ms = g.started ? g.leftMs() : -1;
    const clock = ms >= 0 ? clockText(ms) : '--';
    if (L.clock !== clock) {
      L.clock = clock;
      this.scoreClock.textContent = clock;
    }
    const best = extra.best ? `BEST ${extra.best}` : '';
    if (L.best !== best) {
      L.best = best;
      this.scoreBest.textContent = tr(best);
      this.scoreBest.classList.toggle('is-off', !best);
    }
    const lives = String(g.lives);
    if (L.lives !== lives) {
      L.lives = lives;
      const pips = this.shells.children;
      for (let i = 0; i < pips.length; i += 1) {
        pips[i].classList.toggle('is-spent', i >= g.lives);
      }
    }
    let banner = '';
    if (g.over) {
      banner = '';
    } else if (!g.started) {
      banner = 'Take off to start. Three gunners shoot at your quad. Fly past them, get through, do not get popped.';
    } else if (nowMs < this.sayUntil) {
      banner = this.sayText;
    } else if (g.countMs() > 0) {
      banner = `READY ${Math.ceil(g.countMs() / 1000)}`;
    }
    if (L.banner !== banner) {
      L.banner = banner;
      this.banner.textContent = tr(banner);
      this.banner.classList.toggle('is-off', !banner);
    }
    const showing = g.over && !g.dismissed;
    if (L.over !== showing) {
      L.over = showing;
      this.result.classList.toggle('is-off', !showing);
      if (showing) {
        this.showResult(g, extra);
      }
    }
    const nextRound = showing ? Math.max(1, Math.ceil((extra.nextMs || 0) / 1000)) : 0;
    if (showing && this.resultKeys && L.nextRound !== nextRound) {
      L.nextRound = nextRound;
      this.resultKeys.textContent = tr(`Next round in ${nextRound} s`);
    }
  }

  showResult(g, extra) {
    const grade = g.inner.grade || 'D';
    const h = el('h2');
    h.append(el('small', null, extra.kicker || 'Quad Trap'), document.createTextNode(g.lives > 0 ? `GRADE ${grade}` : `POPPED OUT, GRADE ${grade}`));
    const medals = el('div');
    const medal = (b, s) => {
      const m = el('div', 'df-medal');
      m.append(el('b', null, b), el('span', null, s));
      medals.append(m);
    };
    medal('Score', String(g.score));
    medal('Runs through', String(g.inner.laps));
    medal('Close calls', String(g.inner.closeCalls));
    medal('Times popped', String(g.inner.popped));
    if (extra.best != null) {
      medal('Your best here', extra.newBest ? `${extra.best}, a new best` : String(extra.best));
    }
    const row = el('div', 'df-row');
    const again = el('button', 'df-btn is-go', 'Again');
    const leave = el('button', 'df-btn', 'Leave');
    again.type = 'button';
    leave.type = 'button';
    again.addEventListener('click', () => this.onAgain && this.onAgain());
    leave.addEventListener('click', () => this.onLeave && this.onLeave());
    const keys = el('span', 'df-keys', '');
    this.resultKeys = keys;
    row.append(again, leave, keys);
    this.result.replaceChildren(h, medals, row);
  }
}

