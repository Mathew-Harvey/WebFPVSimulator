/*
 * hud.js: the screen of the drift mode: the garage, what is read while the
 * car is sideways, and the verdict.
 *
 * WHAT IS READ SIDEWAYS IS BIG AND IN ONE PLACE. The slide being made and
 * what it is worth stand together over the car, the revs and the gear are
 * one dial low on the right, and the course is a small map low on the left
 * with everybody on it. Everything that moves every frame moves by a
 * transform, and a word is only written when it is another word, so the page
 * is laid out no more often than it changes.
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

import { tr } from '../../i18n/i18n.js';
import { rehearse } from '../../ui/rehearse.js';
import { uiScale } from '../../ui/uiscale.js';
import { MEET_CSS } from './meet.js';
import { MIRROR_CSS } from './mirror.js';

const CSS = `${MIRROR_CSS}${MEET_CSS}
.dr { --i: #1d1a2b; position: absolute; inset: 0; pointer-events: none; font-family: var(--ui-font); color: var(--i); z-index: 6; overflow: hidden; }
.dr [hidden], .dr.is-paused > *, .dr.is-film > * { display: none !important; }
.dr b, .dr i { font-style: normal; }
.dr-line { color: var(--cream); -webkit-text-stroke: 7px var(--i); paint-order: stroke fill; font-weight: 900; font-style: italic; }
.dr-score { position: absolute; left: 24px; top: 58px; min-width: 176px; padding: 9px 20px 9px 14px; background: var(--cream); border: 4px solid var(--i); box-shadow: 6px 6px 0 var(--i); transform: rotate(-1.5deg); }
.dr-score b { display: block; font: 900 italic 38px/1 var(--ui-font); font-variant-numeric: tabular-nums; }
.dr-score span { display: block; font: 800 13px/1.5 var(--ui-font); letter-spacing: .03em; }
.dr-score .is-split { margin: 3px -6px 0; padding: 3px 9px; border: 3px solid var(--i); background: var(--mint); font-weight: 900; font-size: 15px; width: max-content; min-width: 100%; box-sizing: content-box; position: relative; z-index: 1; transform-origin: 0 0; animation: dr-split 1.9s cubic-bezier(.3,0,.3,1); }
.dr-score .is-down { background: #ff8d7d; }
/* a card this size in a corner is not read at speed: it is twice as large while it is news */
@keyframes dr-split { 0% { transform: scale(calc(var(--news, 1.95) * 1.2)); } 9%, 74% { transform: scale(var(--news, 1.95)); } 100% { transform: none; } }
.dr-slide { position: absolute; left: 50%; top: 9%; width: 460px; margin-left: -230px; text-align: center; opacity: 0; transition: opacity .18s; }
.dr-slide.is-on { opacity: 1; }
.dr-pot { font-size: 58px; letter-spacing: .03em; line-height: 1; font-variant-numeric: tabular-nums; -webkit-text-stroke-width: 10px; text-shadow: 5px 5px 0 var(--i); }
.dr-x { position: absolute; left: 100%; top: -8px; margin-left: -86px; min-width: 62px; padding: 9px 11px; font: 900 italic 30px/1 var(--ui-font); color: var(--i); background: var(--amber); border: 4px solid var(--i); transform: rotate(6deg); }
.dr-x.is-pop { animation: dr-pop .28s cubic-bezier(.2,1.9,.4,1); }
@keyframes dr-pop { 0% { transform: rotate(6deg) scale(1.7); } 100% { transform: rotate(6deg) scale(1); } }
.dr-arc { position: relative; width: 300px; height: 26px; margin: 10px auto 0; background: rgba(20,17,32,.72); border: 4px solid var(--i); transform: skewX(-12deg); }
.dr-arc i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: linear-gradient(90deg, var(--mint), var(--amber) 62%, var(--sakura)); transform-origin: 0 50%; transform: scaleX(0); }
.dr-arc u { position: absolute; top: 0; bottom: 0; left: 57%; width: 3px; background: var(--cream); }
.dr-deg { font-size: 24px; margin-top: 6px; letter-spacing: .09em; }
.dr-dial { position: absolute; right: 26px; bottom: 22px; width: 208px; height: 208px; }
.dr-dial svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.dr-needle { position: absolute; left: 50%; top: 50%; width: 88px; height: 8px; margin: -4px 0 0 0; background: var(--sakura); border: 3px solid var(--i); transform-origin: 0 50%; clip-path: polygon(0 0, 100% 38%, 100% 62%, 0 100%); }
.dr-gear { position: absolute; left: 50%; top: 50%; width: 78px; height: 78px; margin: -39px 0 0 -39px; border-radius: 50%; background: var(--cream); border: 5px solid var(--i); display: grid; place-items: center; font: 900 italic 50px/1 var(--ui-font); }
.dr.is-seat :is(.dr-dial svg, .dr-needle) { display: none; }
/* over the line the picture is of the car, and there is nothing to read but
 * what it came to */
.dr.is-line > :not(.dr-flash, .dr-panel, .dr-credit) { opacity: 0; transition: opacity .18s; }
.dr-dial.is-red .dr-gear { background: #ff5a4d; color: #fff; }
.dr-kmh { position: absolute; right: 6px; bottom: 2px; text-align: right; font-size: 40px; line-height: .9; font-variant-numeric: tabular-nums; -webkit-text-stroke-width: 9px; }
.dr-kmh small { font-size: 15px; -webkit-text-stroke-width: 5px; margin-left: 5px; }
.dr-map { position: absolute; left: 22px; bottom: 20px; }
/* from the seat it lies on the passenger's side of the dash, where nothing has
 * to be read, on a plate of its own: at the top it was over the mirror, and
 * neither could be made out */
@media not all and (pointer: coarse) { .dr.is-seat .dr-map { padding: 8px 10px; background: #2b2640; border: 4px solid var(--i); outline: 2px solid rgba(255,246,224,.75); transform: rotate(-1.2deg); } }
.dr-map canvas { display: block; }
.dr-map i { position: absolute; will-change: transform; left: 0; top: 0; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: var(--amber); border: 3px solid var(--i); }
.dr-map i.is-them { background: var(--sakura); } .dr-map i.is-friend { background: var(--mint); }
.dr-vs { position: absolute; right: 26px; top: 182px; padding: 9px 14px; background: var(--cream); border: 4px solid var(--i); box-shadow: 6px 6px 0 var(--i); transform: rotate(1.2deg); font: 800 14px/1.5 var(--ui-font); min-width: 168px; }
/* what whoever is on the card says, in a balloon off it */
.dr-quip { position: absolute; right: -4px; top: calc(100% + 20px); width: max-content; max-width: 210px; padding: 8px 14px 9px; quotes: none; color: var(--i); background: #fffdf6; border: 4px solid var(--i); border-radius: 22px; font: 900 italic 19px/1.12 var(--ui-font); text-align: center; transform: rotate(-2.4deg); transform-origin: 70% -16px; animation: dr-quip .24s cubic-bezier(.2,1.8,.4,1); }
.dr-quip::before, .dr-quip::after { content: ''; position: absolute; right: 46px; bottom: 100%; width: 26px; height: 20px; background: var(--i); clip-path: polygon(0 100%, 100% 100%, 72% 0); }
.dr-quip::after { right: 52px; width: 14px; height: 13px; margin-bottom: -4px; background: #fffdf6; }
@keyframes dr-quip { 0% { transform: rotate(5deg) scale(.4); } 100% { transform: rotate(-2.4deg); } }
/* THE GLASS IN IT STANDS STRAIGHT and only the card behind it leans: what
 * moves in a box that leans is cut to it through a mask, a picture drawn to
 * the side and laid back twice over, and straight it is cut by its edges. */
.dr.is-led .dr-vs { z-index: 0; background: none; border-color: transparent; box-shadow: none; transform: none; }
.dr.is-led .dr-vs::before { content: ''; position: absolute; z-index: -1; inset: -4px; background: var(--cream); border: 4px solid var(--i); box-shadow: 6px 6px 0 var(--i); transform: rotate(1.2deg); }
.dr.is-room .dr-vs { top: 236px; } .dr-vs b { display: block; font: 900 italic 22px/1.05 var(--ui-font); }
.dr-gap { height: 12px; margin-top: 6px; border: 3px solid var(--i); background: #fff; position: relative; }
.dr-gap i { position: absolute; inset: 0; background: var(--mint); transform-origin: 0 50%; transform: scaleX(0); }
.dr-flash { position: absolute; left: 0; right: 0; top: max(27.4%, 226px); text-align: center; font: 900 italic clamp(28px, 3.6vw, 64px)/1 var(--ui-font); color: var(--amber); -webkit-text-stroke: 12px var(--i); paint-order: stroke fill; text-shadow: 7px 7px 0 var(--i); transform: rotate(-4deg) scale(.7); opacity: 0; }
/* (from high behind the car is where a word would be) */
.dr.is-high:not(.is-line) .dr-flash { top: max(43%, 300px); }
.dr.is-line .dr-flash { top: 9%; }
.dr-flash.is-on { opacity: 1; transform: rotate(-4deg) scale(1); transition: transform .12s cubic-bezier(.2,1.8,.4,1); }
.dr-flash.is-bad { color: #ff6a5c; } .dr-flash.is-good { color: var(--mint); }
.dr-flash.is-told { font-size: clamp(17px, 2vw, 36px); line-height: 1.15; padding-inline: 12%; color: var(--cream); -webkit-text-stroke-width: 9px; }
.dr-flash small { display: inline-block; margin: 0 0 0 .5em; font-size: .5em; color: var(--cream); -webkit-text-stroke-width: 8px; }
/* beside a rival's card there is that much less room, and a long line of small
 * words goes under the big ones and not over it */
@media (min-width: 701px) and (min-height: 481px) { .dr-vs:not([hidden]) ~ .dr-flash { left: 286px; right: 286px; } .dr-vs:not([hidden]) ~ .dr-flash small { margin-inline: .25em; } }
.dr-tip { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%); width: max-content; max-width: min(640px, 56vw); padding: 11px 18px; background: var(--cream); border: 4px solid var(--i); box-shadow: 6px 6px 0 var(--i); font: 800 15px/1.45 var(--ui-font); text-align: center; white-space: pre-line; }
.dr-credit { position: absolute; right: 26px; bottom: 24px; font-size: 19px; }
.gs.dr-panel { --ri: #1d1a2b; width: min(520px, calc(100vw - 36px)); }
.gs.dr-panel .dr-page:not(.is-pick) { background: var(--mint); }
.gs.dr-panel .gs-foot.is-results .gs-more:has(> button:nth-child(5)) { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 7px; } @media (max-width: 480px) { .gs.dr-panel .gs-foot.is-results .gs-more:has(> button:nth-child(5)) { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.dr-touch button { font: 900 15px/1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); padding: 9px 8px; cursor: pointer; box-shadow: 3px 3px 0 var(--i); }
.dr-two > div { display: contents; }
.gs.dr-panel .is-won, .gs.dr-panel .is-lost { width: max-content; margin: 10px 0 8px -10px; padding: 7px 16px 8px 12px; background: var(--mint); border: 4px solid var(--i); transform: rotate(-1.5deg); } .gs.dr-panel .is-won { transform-origin: 30% 50%; animation: gs-stamp .3s .35s cubic-bezier(.3,1.5,.5,1) both; } .gs.dr-panel .is-lost { background: var(--sakura); }
.dr-grade { display: grid; place-items: center; width: 66px; height: 66px; font: 900 italic 44px/1 var(--ui-font); background: var(--mint); border: 5px solid var(--i); transform: rotate(5deg); }
.dr-grade:is(.is-b, .is-c) { background: var(--amber); } .dr-grade:is(.is-d, .is-e) { background: var(--sakura); }
.gs.dr-panel .ride-b-tabs button.is-on:not(.is-pick) { outline: none; }
/* a 720 window, in the longer languages: the third bar stood under the buttons */
@media (max-height: 760px) { .gs.dr-panel .is-won, .gs.dr-panel .is-lost { margin-block: 4px; } .dr-said { margin: 4px 0 2px; } .dr-bars div { line-height: 1.65; } }
.dr-bars[hidden] { display: none; }
.dr-bars .dr-bends { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; margin: 10px 0 2px; font: 900 13px/1 var(--ui-font); } .dr-bends span { width: 88px; margin-right: 3px; }
.dr-bends b { --c: var(--amber); display: grid; place-items: center; min-width: 27px; height: 27px; border: 3px solid var(--i); background: linear-gradient(0deg, var(--c) var(--q), #fff var(--q)); font: 900 14px/1 var(--ui-font); }
/* a road of many bends: one row all the same, or the second is under the buttons */
.dr-bars .dr-bends.is-many { flex-wrap: nowrap; gap: 3px; } .dr-bends.is-many b { flex: 1 1 0; min-width: 0; max-width: 27px; border-width: 2px; font-size: 11px; letter-spacing: -.04em; } .dr-bends.is-many.is-lots b { font-size: 10px; }
@media (max-height: 480px), (max-width: 700px) { .dr-bars .dr-bends.is-lots { gap: 1px; } .dr-bends.is-lots span { width: 50px; font-size: 11px; } .dr-bends.is-many.is-lots b { font-size: 8px; border-width: 1.5px; letter-spacing: -.06em; } }
.dr-bends .is-good { --c: var(--mint); } .dr-bends .is-bad { --c: #ff8d7d; } .dr-bends .is-off { opacity: .4; } .dr-bends .is-worst { outline: 3px solid var(--sakura); outline-offset: 1px; }
.dr-bars div { display: grid; grid-template-columns: 88px 1fr 72px; align-items: center; gap: 8px; font: 900 13px/1.9 var(--ui-font); }
.dr-bars u { height: 14px; border: 3px solid var(--i); background: #fff; position: relative; overflow: hidden; } .dr-bars u i { position: absolute; inset: 0; background: var(--amber); transform-origin: 0 50%; }
.dr-bars s { position: absolute; top: -1px; bottom: -1px; width: 4px; margin-left: -2px; background: var(--i); }
.dr-said { display: flex; align-items: center; gap: 16px; margin: 8px 0 4px; } .dr-said svg { flex: none; width: 58px; height: 54px; overflow: visible; transform: rotate(-5deg); }
.dr-said q { quotes: none; position: relative; flex: 1; padding: 9px 13px 10px; background: #fff; border: 4px solid var(--i); border-radius: 16px 14px 18px 13px; font: 900 italic 15px/1.3 var(--ui-font); }
.dr-said q::before, .dr-said q::after { content: ''; position: absolute; left: 100%; top: 50%; border: solid transparent; border-width: 9px 0 9px 15px; margin-top: -10px; border-left-color: var(--i); } .dr-said q::after { border-width: 5px 0 5px 9px; margin: -6px 0 0 -2px; border-left-color: #fff; }
.gs.dr-panel .dr-call { display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; margin: 12px 0 6px; padding: 7px 10px 7px 12px; text-align: left; color: var(--i); background: #fff; border: 4px solid var(--i); border-radius: 17px 13px 18px 12px; box-shadow: 4px 4px 0 var(--i); transform: rotate(-1deg); cursor: pointer; animation: dr-call .34s 1.1s cubic-bezier(.3,1.5,.5,1) both; }
.dr-call svg { flex: none; width: 46px; height: 43px; overflow: visible; transform: rotate(-5deg); } .dr-call q { quotes: none; flex: 1; min-width: 0; font: 900 italic 15px/1.25 var(--ui-font); text-wrap: balance; }
.dr-call b { flex: none; max-width: 42%; padding: 6px 10px; background: var(--amber); border: 3px solid var(--i); font: 900 italic 14px/1.15 var(--ui-font); text-align: center; }
/* where there is no room for both, what to do better waits for a run nobody saw */
@media (max-height: 860px) { .gs-line.is-told:has(+ .dr-call) { display: none; } }
@media (max-width: 480px) { .gs.dr-panel .dr-call { gap: 8px; padding: 6px 8px; } .dr-call svg { width: 36px; height: 34px; } .dr-call q { font-size: 14px; } .dr-call b { max-width: 34%; padding: 5px 6px; font-size: 13px; } }
@keyframes dr-call { 0% { transform: rotate(-1deg) translateX(-112%); } 100% { transform: rotate(-1deg); } }
.dr-wins { display: flex; gap: 8px; margin: 8px 0 2px; } .dr-wins span { padding: 4px 10px; border: 3px solid var(--i); background: #fff; font: 900 13px/1.3 var(--ui-font); opacity: .55; } .dr-wins .is-beat { background: var(--mint); opacity: 1; }
.dr-bars em { font-style: normal; text-align: right; font-variant-numeric: tabular-nums; }
.dr-duel { display: grid; grid-template-columns: 1fr auto 1fr; gap: 4px 12px; align-items: center; font: 900 15px/1.5 var(--ui-font); margin: 6px 0 4px; } .dr-duel > :nth-child(3n) { text-align: right; } .dr-duel b { font: 900 italic 40px/1 var(--ui-font); } .dr-duel em { font-style: normal; font-size: 12px; opacity: .75; }
.dr-room { margin: 10px 0 2px; font: 900 14px/1.3 var(--ui-font); } .dr-room-t { margin: 0 0 3px; font-size: 12px; text-transform: uppercase; }
.gs .gs-line.dr-gift { margin-top: 6px; padding: 4px 9px; text-align: center; color: var(--i); font-weight: 900; border: 3px solid var(--i); background: linear-gradient(90deg, #ff8f8f, #ffd066, #86efb4, #86c5ff, #cf9cf5); }
.dr-room div { display: grid; grid-template-columns: 20px 1fr auto auto; gap: 8px; align-items: baseline; padding: 4px 8px; border-top: 2px solid rgba(42,36,56,.2); } .dr-room .is-me { background: var(--amber); }
.dr-room span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dr-room i { font-size: 12px; opacity: .7; font-style: normal; } .dr-room em { font-size: 17px; }
.dr-touch { position: absolute; inset: 0; }
.dr-steer { position: absolute; left: 0; bottom: 0; width: 46%; height: 66%; pointer-events: auto; touch-action: none; }
.dr-steer i { position: absolute; left: 34%; bottom: 46px; width: 66px; height: 66px; margin-left: -33px; border-radius: 50%; background: rgba(255,250,235,.55); border: 4px solid var(--i); }
.dr-touch button { position: absolute; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; border-radius: 50%; background: rgba(255,250,235,.8); border-width: 4px; font-style: italic; }
.dr-touch button.is-down { background: var(--mint); transform: scale(.93); } .dr-steer.is-down i { background: rgba(255,250,235,.9); }
.dr-t-gas { right: 20px; bottom: 26px; width: 108px; height: 108px; } .dr-t-brake { right: 140px; bottom: 20px; width: 78px; height: 78px; } .dr-t-hand { right: 128px; bottom: 112px; width: 88px; height: 88px; }
.dr-touch :is(.dr-t-again, .dr-t-cam) { right: 104px; top: 12px; height: 44px; border-radius: 0; border-width: 3px; font-style: normal; padding: 0 13px; background: var(--cream); } .dr-touch .dr-t-again { right: 206px; }
@media (pointer: coarse) { .dr-map { bottom: auto; top: 130px; } .dr-dial { left: 50%; right: auto; margin-left: -104px; bottom: 12px; transform: scale(.62); transform-origin: 50% 100%; } .dr-tip { bottom: auto; top: 86px; } .dr-vs { top: 14px; } }
/* a phone on its side: the verdict is two columns, and what is over the road is smaller */
@media (max-height: 480px), (max-width: 560px) { .dr-score { --news: 1.3; } }
/* in a low window the dial comes up to the card, and what was said lay over the
 * top of it, and over the mirror of whoever sits: there it is said on the card
 * itself, over the foot of it, and how far off they are can still be read */
@media (min-height: 481px) and (max-height: 640px) and (min-width: 701px) { .dr-quip { left: 5px; right: 5px; top: auto; bottom: 5px; width: auto; max-width: none; min-height: 36px; box-sizing: border-box; padding: 5px 8px 6px; display: grid; place-items: center; font-size: 16px; border-width: 3px; border-radius: 16px; } .dr-quip::before, .dr-quip::after { display: none; } .dr:not(.is-led) .dr-quip { bottom: -15px; } }
/* and under the card with the mirror in it, a dial with its top showing */
@media (min-height: 481px) and (max-height: 590px) and (min-width: 701px) { .dr.is-led .dr-dial { transform: scale(.78); transform-origin: 100% 100%; } }
/* the card is on the left of a small screen, and so is what it says */
@media (max-height: 480px), (pointer: coarse) and (orientation: portrait) and (max-width: 560px) { .dr-quip { right: auto; left: -4px; top: calc(100% + 11px); max-width: none; white-space: nowrap; padding: 4px 10px 5px; border-width: 3px; font-size: 14px; } .dr-quip::before { right: auto; left: 34px; height: 13px; } .dr-quip::after { display: none; } }
@media (max-height: 480px) {
  .gs.dr-panel { width: min(780px, calc(100vw - 130px)); }
  .dr-two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 22px; align-items: start; } .dr-two > div { display: block; min-width: 0; }
  .dr-panel .ride-b-tabs { margin-top: 0; } .dr-panel .ride-b-rows > div:nth-child(n + 4):not(.is-me) { display: none; }
  .dr-grade { width: 40px; height: 40px; font-size: 27px; border-width: 4px; }
  .dr-duel b { font-size: 32px; }
  .dr-slide { transform: scale(.7); transform-origin: 50% 0; top: 4%; }
  /* (under the score: the assists have the other side) */
  .dr-vs, .dr.is-room .dr-vs { min-width: 0; padding: 3px 10px 5px; top: 132px; right: auto; left: 24px; font-size: 12px; }
  .dr-vs b { font-size: 16px; }
  .dr-score { min-width: 0; padding: 5px 14px 5px 10px; box-shadow: 4px 4px 0 var(--i); } .dr-score b { font-size: 27px; }
  .dr-map { transform: scale(.7); transform-origin: 0 100%; }
  .dr-dial { transform: scale(.66); transform-origin: 100% 100%; }
}
/* (what the slide is worth goes on the left of it here: on the right it stood
   under Restart) */
@media (max-height: 480px) and (pointer: coarse) { .dr-tip { left: calc(max(24px, env(safe-area-inset-left)) + 171px); right: calc(env(safe-area-inset-right) + 312px); top: 6px; width: auto; max-width: none; transform: none; box-sizing: border-box; padding: 5px 9px 6px; border-width: 3px; box-shadow: 4px 4px 0 var(--i); font-size: 13px; line-height: 1.35; } /* (in the one free place: lower down it lay on what the rival says and on the count) */ .dr-x { left: 0; margin-left: 24px; } .dr-map { transform-origin: 0 0; top: 116px; } .dr-dial { left: max(31%, 230px); transform: scale(.44); transform-origin: 50% 100%; bottom: 8px; } /* (between the thumb and the car: in the middle it stood on the car's own boot) */ /* (over the score, where nothing is touched: under the assists it had the handbrake on it) */
  .dr-vs, .dr.is-room .dr-vs { top: 5px; right: auto; left: max(24px, env(safe-area-inset-left)); padding: 1px 9px 3px; line-height: 1.25; box-shadow: 4px 4px 0 var(--i); transform: none; } .dr-vs b { font-size: 14px; } .dr-gap { height: 9px; margin-top: 2px; border-width: 2px; } .dr-score { top: 58px; } .dr-map { top: 122px; } .dr.is-led .dr-score { top: 86px; } .dr.is-led .dr-map { top: 150px; } .dr-flash { top: 37%; }
  /* (and clear of the notch at either end: Pause steps in from it, on to Camera) */
  .dr-touch { left: env(safe-area-inset-left); right: env(safe-area-inset-right); } .dr-score { left: max(24px, env(safe-area-inset-left)); } .dr-map { left: max(22px, env(safe-area-inset-left)); } }
/* and upright: three round buttons and a dial do not go side by side in the width
 * of a phone, so the dial is up in the right corner, and what is read once is
 * under what is read all the time */
@media (pointer: coarse) and (orientation: portrait) and (max-width: 560px) {
  .dr-dial { left: auto; right: 14px; bottom: auto; top: 64px; margin-left: 0; transform: scale(.52); transform-origin: 100% 0; }
  /* (over the score and the map, which have nothing to say before the start: further down it lay on the rival's words) */
  .dr-tip { left: 20px; right: 150px; top: 60px; width: auto; max-width: none; transform: none; min-height: 112px; box-sizing: border-box; display: grid; place-items: center; padding: 6px 10px 7px; border-width: 3px; box-shadow: 4px 4px 0 var(--i); font-size: 13px; line-height: 1.35; }
  .dr-tip[hidden] { display: none; }
  .dr-vs, .dr.is-room .dr-vs { top: 180px; right: 14px; } .dr-quip { left: auto; right: -4px; } .dr-quip::before { left: auto; right: 34px; }
  .dr-map { transform: scale(.68); transform-origin: 0 0; } .dr-score { min-width: 96px; }
  .dr-slide { width: 100%; margin-left: 0; left: 0; top: 30%; transform: scale(.8); } .dr.is-led .dr-slide { top: 36%; } .dr-x { left: 50%; margin-left: 74px; }
  .dr-flash { top: 44%; }
}
/* a small phone on its side has no free place that wide: under Restart, and the
 * rival's words wait */
@media (max-height: 480px) and (pointer: coarse) and (max-width: 779px) { .dr-tip { top: 64px; right: calc(env(safe-area-inset-right) + 190px); padding-block: 3px 4px; font-size: 12px; line-height: 1.25; } .dr:has(> .dr-tip:not([hidden])) .dr-flash { top: 41%; } .dr:has(> .dr-tip:not([hidden])) .dr-quip { display: none; } }
/* Restart is a longer word in most languages, and the first lesson's card ends
 * where the English one begins: by this many letters it lay on the button */
@media (max-height: 480px) and (pointer: coarse) { .dr-touch .dr-t-again:not(:lang(en)) { padding: 0 9px; } .dr-touch .dr-t-again:lang(fr) { padding: 0 4px; font-size: 11px; } }
/* and "Best slide" has no corner of its own beside the results of a phone */
@media (pointer: coarse) and (max-height: 480px), (pointer: coarse) and (max-width: 560px) { .dr:has(> .dr-panel:not([hidden])) .dr-credit { display: none; } }
/* taller than 1080 it grows with the window (src/ui/uiscale.js); the sheets
 * grow by their own --z (src/ui/gamesheet.js) */
.dr > :not(.gs, .is-rehearsal), .dr > .is-rehearsal > * { zoom: var(--ui-k, 1); }
.gs .gs-line.dr-gift.is-one { background: var(--cream); }
/* the sticker itself, slapped on to the corner of the words */
.gs.dr-panel .is-won { position: relative; } .dr-stuck { position: absolute; right: -56px; top: 50%; width: 66px; height: 66px; margin-top: -36px; transform: rotate(11deg); animation: gs-stamp .24s .95s cubic-bezier(.2, 1.6, .4, 1) backwards; } .dr-stuck svg { display: block; width: 100%; height: 100%; }
@media (max-height: 480px), (max-width: 560px) { .dr-stuck { right: -43px; width: 50px; height: 50px; margin-top: -27px; } }
@media (prefers-reduced-motion: reduce) { .dr-stuck, .gs.dr-panel .dr-call { animation: none; } .dr-x.is-pop { animation: none; } .gs.dr-panel .is-won { animation: none; } .dr-flash.is-on { transition: none; } }
`;

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (text !== undefined) {
    e.textContent = text;
  }
  return e;
};
/* 14720 is 14,720. By hand: the first time a page asks the browser for it, the
 * browser wakes all it knows of every language's numbers, and that was a late
 * picture of 14 ms on the word GO. */
export const big = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');

/* Rewritten where it stands. Another text node in the place of the first has
 * the browser work the whole page's style out again, for the page has rules
 * that ask what a thing holds, and the score changes with every picture. */
const write = (node, text) => {
  const t = node.firstChild;
  if (t && t.nodeType === 3 && !t.nextSibling) {
    t.data = text;
  } else {
    node.textContent = text;
  }
};

/* The dial: from a little past seven o'clock round to four. */
const A0 = 140;
const A1 = 395;
/* and what it says at the end of it, turns a minute */
const TOP = 8000;
const MAP_W = 178;
const MAP_H = 132;

export class DriveHud {
  constructor(root) {
    if (!document.getElementById('drive-css')) {
      const s = el('style');
      s.id = 'drive-css';
      s.textContent = CSS;
      document.head.append(s);
    }
    this.last = {};
    const box = el('div', 'dr');
    this.box = box;
    const score = el('div', 'dr-score');
    this.points = el('b', '', '0');
    this.under = el('span', '', '');
    score.append(this.points, this.under);
    this.score = score;

    this.slide = el('div', 'dr-slide');
    this.pot = el('div', 'dr-pot dr-line', '0');
    this.x = el('div', 'dr-x', 'x1');
    const arc = el('div', 'dr-arc');
    this.arc = el('i');
    arc.append(this.arc, el('u'));
    this.deg = el('div', 'dr-deg dr-line', '');
    this.slide.append(this.pot, this.x, arc, this.deg);

    this.dial = el('div', 'dr-dial');
    this.needle = el('div', 'dr-needle');
    this.gear = el('div', 'dr-gear', 'N');
    this.kmh = el('div', 'dr-kmh dr-line');
    this.kmhN = el('span', '', '0');
    this.kmh.append(this.kmhN, el('small', '', 'km/h'));
    this.dial.append(this.needle, this.gear, this.kmh);

    this.map = el('div', 'dr-map');
    this.dots = [];

    this.vs = el('div', 'dr-vs');
    this.vsName = el('b', '', '');
    this.vsLine = el('span', '', '');
    const gap = el('div', 'dr-gap');
    this.gapFill = el('i');
    gap.append(this.gapFill);
    this.mir = el('div', 'dr-mir');
    this.mir.hidden = true;
    /* what they say to you (./banter.js) */
    this.quip = el('q', 'dr-quip');
    this.quip.hidden = true;
    this.vs.append(this.vsName, this.vsLine, this.mir, gap, this.quip);
    this.gapBar = gap;
    this.vs.hidden = true;

    this.flashBox = el('div', 'dr-flash', '');
    this.tip = el('div', 'dr-tip', '');
    this.tip.hidden = true;
    this.credit = el('div', 'dr-credit dr-line', '');
    this.panel = el('div', 'gs dr-panel');
    this.panel.hidden = true;
    this.play = [score, this.slide, this.dial, this.map];
    box.append(score, this.slide, this.dial, this.map, this.vs, this.flashBox, this.tip, this.credit, this.panel);
    root.append(box);
    this.flashMs = 0;
  }

  /* The dial's face, with the red where this car's is. */
  face(redline) {
    const P = (a, r) => {
      const t = (a * Math.PI) / 180;
      return `${(104 + Math.cos(t) * r).toFixed(1)} ${(104 + Math.sin(t) * r).toFixed(1)}`;
    };
    const arc = (a, b, r) => `M${P(a, r)} A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${P(b, r)}`;
    let ticks = '';
    for (let i = 0; i <= 8; i += 1) {
      const a = A0 + ((A1 - A0) * i) / 8;
      ticks += `<path d="M${P(a, 74)} L${P(a, 88)}" stroke="#fff6e0" stroke-width="5"/>`;
      if (i % 2 === 0) {
        const [x, y] = P(a, 62).split(' ');
        ticks += `<text x="${x}" y="${Number(y) + 6}" text-anchor="middle" font-size="17" font-weight="900" font-style="italic" fill="#fff6e0">${i}</text>`;
      }
    }
    const red = A0 + ((A1 - A0) * redline) / TOP;
    return `<svg viewBox="0 0 208 208"><path d="${arc(A0 - 3, A1 + 3, 75)}" fill="none" stroke="#1d1a2b" stroke-width="57" stroke-linecap="round" opacity=".86"/><path d="${arc(A0, A1, 96)}" fill="none" stroke="#fff6e0" stroke-width="5"/><path d="${arc(red, A1, 93)}" fill="none" stroke="#ff5a4d" stroke-width="11"/>${ticks}</svg>`;
  }

  /* The car that is in the seat, by where its engine is cut. */
  engine(redline) {
    if (this.red === redline) {
      return;
    }
    this.red = redline;
    const old = this.dial.querySelector('svg');
    if (old) {
      old.remove();
    }
    this.dial.insertAdjacentHTML('afterbegin', this.face(redline));
  }

  /* The road on the little map: again when it is another. */
  course(C) {
    this.map.replaceChildren();
    this.dots = [];
    this.drawMap(C);
  }

  drawMap(C) {
    const k = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1) * uiScale();
    const c = document.createElement('canvas');
    c.width = MAP_W * k;
    c.height = MAP_H * k;
    c.style.width = `${MAP_W}px`;
    c.style.height = `${MAP_H}px`;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < C.n; i += 1) {
      x0 = Math.min(x0, C.x[i]);
      x1 = Math.max(x1, C.x[i]);
      z0 = Math.min(z0, C.z[i]);
      z1 = Math.max(z1, C.z[i]);
    }
    const s = Math.min((MAP_W - 26) / (x1 - x0), (MAP_H - 26) / (z1 - z0));
    this.mapAt = {
      s, x: MAP_W / 2 - ((x0 + x1) / 2) * s, z: MAP_H / 2 - ((z0 + z1) / 2) * s,
    };
    const g = c.getContext('2d');
    g.scale(k, k);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const line = (w, colour) => {
      g.beginPath();
      for (let i = 0; i < C.n; i += 1) {
        g.lineTo(C.x[i] * s + this.mapAt.x, C.z[i] * s + this.mapAt.z);
      }
      if (C.closed) {
        g.closePath();
      }
      g.lineWidth = w;
      g.strokeStyle = colour;
      g.stroke();
    };
    line(14, '#1d1a2b');
    line(7, '#fff6e0');
    for (const m of C.marks) {
      g.fillStyle = m.kind === 'clip' ? '#f0567f' : '#ffb03a';
      g.beginPath();
      g.arc(m.x * s + this.mapAt.x, m.z * s + this.mapAt.z, m.kind === 'clip' ? 3 : 2.4, 0, Math.PI * 2);
      g.fill();
    }
    this.map.append(c);
    this.mapG = g;
    /* as it is with nothing met yet, for the next lap to begin from */
    this.mapBare = document.createElement('canvas');
    this.mapBare.width = c.width;
    this.mapBare.height = c.height;
    this.mapBare.getContext('2d').drawImage(c, 0, 0);
    this.mapMarks = C.marks;
    this.lit = 0;
  }

  /* The same on its own, to be put somewhere else (./meet.js). */
  picture() {
    const c = document.createElement('canvas');
    c.width = this.mapBare.width;
    c.height = this.mapBare.height;
    c.getContext('2d').drawImage(this.mapBare, 0, 0);
    return c;
  }

  /* A post or a painted zone went by: on the map it is lit if it was met, and
   * a ring if it was not, till the lap is new. */
  mark(i, q) {
    const m = this.mapMarks && this.mapMarks[i];
    if (!m) {
      return;
    }
    const g = this.mapG;
    this.lit += 1;
    g.beginPath();
    g.arc(m.x * this.mapAt.s + this.mapAt.x, m.z * this.mapAt.s + this.mapAt.z, 4.4, 0, Math.PI * 2);
    g.fillStyle = q > 0.55 ? '#43d9a3' : '#fff6e0';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#1d1a2b';
    g.stroke();
  }

  /* A new run or a new lap: every one of them is to be had again. */
  fresh() {
    if (this.lit) {
      const g = this.mapG;
      this.lit = 0;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, g.canvas.width, g.canvas.height);
      g.drawImage(this.mapBare, 0, 0);
      g.restore();
    }
  }

  /* How the run stands against the best, under the score: `by` up or down,
   * or null, and then `text` is what is always there. */
  split(by, text) {
    this.text('under', this.under, text);
    this.under.className = by === null ? '' : `is-split ${by < 0 ? 'is-down' : 'is-up'}`;
  }

  /* Who is where: [{ x, z, kind }], kind '' for the driver. */
  put(list) {
    const A = this.mapAt;
    for (let i = 0; i < list.length || i < this.dots.length; i += 1) {
      let d = this.dots[i];
      const q = list[i];
      if (!d) {
        d = { e: el('i'), k: null, on: true };
        this.dots.push(d);
        this.map.append(d.e);
      }
      const on = Boolean(q);
      if (d.on !== on) {
        d.on = on;
        d.e.hidden = !on;
      }
      if (!on) {
        continue;
      }
      if (d.k !== q.kind) {
        d.k = q.kind;
        d.e.className = q.kind ? `is-${q.kind}` : '';
      }
      d.e.style.transform = `translate(${(q.x * A.s + A.x).toFixed(1)}px, ${(q.z * A.s + A.z).toFixed(1)}px)`;
    }
  }

  text(k, node, text) {
    if (this.last[k] !== text) {
      this.last[k] = text;
      /* the page's own translator does not hear a word that is changed while
       * somebody drives (src/i18n/i18n.js, flightText) */
      write(node, tr(text));
    }
  }

  /* What the rival says, and nothing where they say nothing. */
  says(line) {
    if (this.last.quip !== line) {
      this.last.quip = line;
      this.quip.hidden = true;
      if (line) {
        write(this.quip, tr(line));
        this.quip.hidden = false;
      }
    }
  }

  /* A number, made into words only when it is another one: that is dearer than
   * all the rest of this, and it is asked for with every picture. */
  count(k, node, n, words = big) {
    if (this.last[k] !== n) {
      this.last[k] = n;
      write(node, words(n));
    }
  }

  /* What comes up in the middle of a run, painted once before one
   * (../../ui/rehearse.js): the slide's score, a word in each of its colours,
   * the lap under it, the other car's box and the tip. */
  rehearse() {
    const words = ['', ' is-good', ' is-bad'];
    return rehearse('drift', this.box, [this.slide, this.vs, this.tip, this.credit, ...words.map(() => this.flashBox)], (c, n) => {
      if (n === 0) {
        c.classList.add('is-on');
        const [pot, x, arc, deg] = c.children;
        pot.textContent = '1,470';
        x.textContent = 'x2';
        x.classList.add('is-pop');
        arc.firstChild.style.transform = 'scaleX(.4)';
        deg.textContent = '20\u00b0';
      } else if (n === 1) {
        c.querySelector('.dr-gap i').style.transform = 'scaleX(.6)';
      } else if (n < 4) {
        c.textContent = '1,470';
      } else {
        c.className = `dr-flash${words[n - 4]}`;
        c.textContent = '1,470';
        c.append(el('small', '', '1,470'));
        void c.offsetWidth;
        c.classList.add('is-on');
      }
    });
  }

  flash(text, small = '', tone = '', ms = 1100) {
    this.flashMs = ms;
    if (!text) {
      this.flashBox.className = 'dr-flash';
      return;
    }
    this.flashBox.className = `dr-flash${tone ? ` is-${tone}` : ''}`;
    this.flashBox.textContent = tr(text);
    if (small) {
      this.flashBox.append(el('small', '', tr(small)));
    }
    /* so the same word twice is still two arrivals */
    void this.flashBox.offsetWidth;
    this.flashBox.classList.add('is-on');
  }

  /* Once a frame while driving. */
  frame(dtMs, car, judge, spec) {
    if (this.flashMs > 0) {
      this.flashMs -= dtMs;
      if (this.flashMs <= 0) {
        this.flashBox.classList.remove('is-on');
      }
    }
    const L = this.last;
    const u = Math.min(1.03, car.rpm / TOP);
    const a = Math.round((A0 + (A1 - A0) * u) * 2) / 2;
    if (L.needle !== a) {
      L.needle = a;
      this.needle.style.transform = `rotate(${a}deg)`;
    }
    const red = car.rpm > spec.redline * 0.93;
    if (L.red !== red) {
      L.red = red;
      this.dial.classList.toggle('is-red', red);
    }
    this.text('gear', this.gear, car.gear < 0 ? 'R' : String(car.gear || 'N'));
    this.count('kmh', this.kmhN, Math.round(car.speed * 3.6), String);
    if (!judge) {
      return;
    }
    this.count('points', this.points, Math.round(judge.points));
    const on = judge.sliding;
    if (L.on !== on) {
      L.on = on;
      this.slide.classList.toggle('is-on', on);
    }
    if (on) {
      const deg = Math.round(Math.abs(car.slip) * 57.3);
      this.count('pot', this.pot, Math.round(judge.pot / 10) * 10);
      this.count('deg', this.deg, deg, (n) => `${n}\u00b0`);
      const w = Math.round(100 * Math.min(1, deg / 84)) / 100;
      if (L.arc !== w) {
        L.arc = w;
        this.arc.style.transform = `scaleX(${w})`;
      }
      const x = `x${Math.floor(judge.x)}`;
      if (L.x !== x) {
        const more = L.x && Number(x.slice(1)) > Number(L.x.slice(1));
        L.x = x;
        write(this.x, x);
        if (more) {
          this.x.classList.remove('is-pop');
          void this.x.offsetWidth;
          this.x.classList.add('is-pop');
        }
      }
    }
  }

  gapTo(share, tone) {
    const w = Math.round(share * 50) / 50;
    if (this.last.gap !== w) {
      this.last.gap = w;
      this.gapFill.style.transform = `scaleX(${w})`;
    }
    if (this.last.tone !== tone) {
      this.last.tone = tone;
      this.gapFill.style.background = tone;
    }
  }

  playing(on) {
    for (const e of this.play) {
      e.hidden = !on;
    }
  }

  button(text, fn, cls = '') {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      b.blur();
      fn();
    });
    return b;
  }

  dispose() {
    this.box.remove();
  }
}
