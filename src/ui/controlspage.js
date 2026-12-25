/*
 * controlspage.js: what a car is driven with, a bike ridden and a board surfed.
 * Pick it, see it move, set it up and put anything on any button of it.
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

/*
 * THE PAGE A RACING GAME HAS, laid out so nothing on it needs explaining: the
 * five things a car can be driven with along the top, what it is doing now on
 * the left, and what it is set to on the right.
 *
 * NOBODY IS ASKED FOR A NUMBER. A device is found by moving it, a pedal is
 * learnt by pressing it, a button is given a job by pressing it, and how far a
 * wheel turns by turning it a quarter round. What was found can then be
 * trimmed by hand: slack at the top of a brake, where straight ahead is.
 *
 * The wheel is src/input/wheel.js, fetched when this page wants it; the rest
 * is src/input/rig.js. It is opened over a game's garage or its pause and
 * closes back onto it.
 *
 *   openControls(root, { rig, game, wheel, set, seat, tab, done })
 *
 * `wheel` brings the wheel (a promise), `set` is it where it is here already,
 * and `seat` the drift cars' { glance, keep() }: how far the head turns into a
 * slide. `peek(w)` puts the eye in the car's own seat for as long as the View
 * tab is open: the page stands aside, and `w` is how much of the window it
 * still covers, { x, y } from the right and from the bottom, and which slider
 * is being moved; null puts the camera back. `tab` is the one to open on.
 * Answers { close }.
 *
 * `game` is 'gt', 'drift', 'ride' or 'surf'. The last two are nobody's to drive
 * with a wheel or a mouse and have no seat to look from, so those are left off,
 * and what is said of a car is said of them in their own words (WORDS).
 */

import { rigPad } from '../input/input.js';
import { Learn, LearnRange, LearnTurn } from '../input/learn.js';
import {
  KINDS, MENU, actionOf, actionsFor, bindName, drivenWith, isBody, isSony, keyName, kindOf, kindsFor, nameOf, padSources, plainName, putOn, sameOne, usualStick, valueOf,
} from '../input/rig.js';
import { tr } from '../i18n/i18n.js';
import {
  resetSeat, seatSet, seatSlides, seatView, setSeat,
} from '../car/seatview.js';
import {
  closePadRow, openPadKeys, padFaces, standardPad,
} from './padkeys.js';

const CSS = `
:lang(ja) .ct { word-break: auto-phrase; } :lang(ko) .ct { word-break: keep-all; overflow-wrap: break-word; }
.ct { position: absolute; inset: 0; z-index: 60; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; padding: 14px; background: rgba(22,18,36,.66); pointer-events: auto; --i: #1d1a2b; --cream: #fff6e0; --paper: #f4ead0; --sakura: #ffb7cd; --mint: #8fe3c0; --amber: #ffc24b; color: var(--i); font: 800 14px/1.4 var(--ui-font); }
.ct *, .ct *::before { box-sizing: border-box; }
.ct [hidden] { display: none !important; }
.ct-sheet { display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto; width: min(1180px, 100%); height: min(780px, 100%); background: var(--cream); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); }
.ct-head { display: flex; align-items: center; gap: 6px 18px; flex-wrap: wrap; padding: 16px 24px 12px; }
.ct-tag { padding: 6px 11px; font: 900 italic 14px/1 var(--ui-font); letter-spacing: .03em; color: var(--cream); background: #d9302c; transform: skewX(-8deg); }
.ct-head h2 { margin: 0; font: 900 italic 32px/1.05 var(--ui-font); letter-spacing: -.01em; }
.ct button { font: 900 14px/1.15 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); padding: 9px 12px; cursor: pointer; box-shadow: 3px 3px 0 var(--i); }
.ct button:hover { background: var(--sakura); }
.ct button:focus { outline: none; }
.ct :is(button, input, select):is(:focus-visible, .is-pad) { outline: 4px solid #f0567f; outline-offset: 1px; }
.ct button:disabled { opacity: .5; cursor: default; }
.ct button.is-go { background: var(--amber); font: 900 italic 19px/1 var(--ui-font); padding: 13px 22px; border-width: 4px; }
.ct-kinds { display: grid; grid-template-columns: repeat(var(--n, 5), minmax(0, 1fr)); gap: 12px; padding: 0 24px 16px; }
.ct .ct-kind { position: relative; display: grid; grid-template-columns: 58px minmax(0, 1fr); align-items: center; gap: 0 11px; min-height: 74px; padding: 8px 11px; text-align: left; border-width: 4px; box-shadow: 4px 4px 0 var(--i); }
.ct-kind svg { grid-row: 1 / 3; width: 58px; height: 50px; }
.ct-kind b { align-self: end; font: 900 italic 17px/1.05 var(--ui-font); }
.ct-kind span { align-self: start; margin-top: 3px; font: 800 12px/1.2 var(--ui-font); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.ct .ct-kind.is-at { background: var(--amber); }
.ct-kind em { position: absolute; right: -8px; top: -12px; padding: 4px 8px; font: 900 italic 12px/1 var(--ui-font); background: var(--mint); border: 3px solid var(--i); transform: rotate(2deg); }
.ct-kind.is-live::before { content: ''; position: absolute; left: 7px; top: 7px; width: 13px; height: 13px; border: 3px solid var(--i); border-radius: 50%; background: var(--mint); }
.ct-body { display: grid; grid-template-columns: minmax(0, 432px) minmax(0, 1fr); min-height: 0; border-top: 4px solid var(--i); border-bottom: 4px solid var(--i); }
.ct-live { display: flex; flex-direction: column; gap: 12px; min-height: 0; padding: 16px 18px; background: #fff; border-right: 4px solid var(--i); overflow: auto; }
.ct-live > * { flex: none; }
.ct-live h3, .ct-side h3 { margin: 0; font: 900 italic 22px/1.1 var(--ui-font); overflow-wrap: anywhere; }
.ct-live small, .ct-side small { font: 800 12px/1.35 var(--ui-font); }
.ct-show { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 14px; align-items: end; }
.ct-show > svg { display: block; width: 100%; height: 176px; overflow: visible; } .ct-live.is-bare .ct-show > svg { height: 230px; } .ct-live.is-bare .ct-feet u { height: 180px; }
.ct-feet { display: flex; gap: 9px; } .ct-feet div { display: grid; justify-items: center; gap: 4px; width: min-content; min-width: 42px; font: 900 11px/1.1 var(--ui-font); text-align: center; }
.ct-feet u { position: relative; display: block; width: 30px; height: 126px; border: 3px solid var(--i); background: var(--paper); overflow: hidden; }
.ct-feet u i { position: absolute; inset: 0; background: var(--c, var(--amber)); transform-origin: 50% 100%; transform: scaleY(0); }
.ct-feet em { font: 900 12px/1 var(--ui-font); font-variant-numeric: tabular-nums; }
.ct-feet.is-flat { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; } .ct-feet.is-flat div { grid-template-columns: minmax(52px, min-content) minmax(0, 1fr) 26px; width: auto; align-items: center; gap: 8px; justify-items: stretch; text-align: left; } .ct-feet.is-flat u { width: auto; height: 16px; order: 1; } .ct-feet.is-flat em { order: 2; text-align: right; } .ct-feet.is-flat u i { transform-origin: 0 50%; }
.ct-lock { position: relative; height: 18px; border: 3px solid var(--i); background: var(--paper); }
.ct-lock::after { content: ''; position: absolute; left: 50%; top: -3px; bottom: -3px; width: 3px; margin-left: -1px; background: var(--i); }
.ct-lock i { position: absolute; top: 0; bottom: 0; left: 50%; width: 50%; background: #f0567f; transform-origin: 0 50%; transform: scaleX(0); }
.ct-line { display: flex; justify-content: space-between; gap: 12px; font: 900 12px/1.2 var(--ui-font); font-variant-numeric: tabular-nums; }
.ct-caps { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
.ct-caps i { display: grid; place-items: center; min-width: 27px; height: 25px; padding: 0 4px; font: 900 11px/1 var(--ui-font); border: 2.5px solid var(--i); background: var(--paper); font-variant-numeric: tabular-nums; }
.ct-caps i.is-set { background: var(--mint); } .ct .is-down { background: #f0567f !important; color: #fff; }
.ct-axes { display: grid; grid-template-columns: auto 1fr; gap: 4px 8px; align-items: center; margin-top: 6px; font: 900 11px/1 var(--ui-font); } .ct-axes u { position: relative; height: 11px; border: 2.5px solid var(--i); background: var(--paper); } .ct-axes u i { position: absolute; top: 0; bottom: 0; width: 7px; margin-left: -3px; background: #f0567f; }
.ct-last { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 10px; align-items: center; min-height: 48px; padding: 6px 10px; background: var(--paper); border: 3px solid var(--i); font: 900 13px/1.25 var(--ui-font); }
.ct-last p { grid-column: 1 / -1; margin: 0; }
.ct select { font: 900 13px/1.2 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); border-radius: 0; padding: 6px 8px; width: 100%; }
.ct-board { display: grid; gap: 4px; } .ct-board div { display: flex; gap: 4px; } .ct-board i { flex: var(--w, 1) 1 0; display: grid; place-items: center; min-width: 0; height: 27px; font: 900 11px/1 var(--ui-font); border: 2.5px solid var(--i); background: var(--paper); overflow: hidden; } .ct-board i.is-set { background: var(--mint); }
.ct-side { display: flex; flex-direction: column; min-height: 0; }
.ct-tabs { display: flex; gap: 0; background: var(--paper); border-bottom: 4px solid var(--i); }
.ct .ct-tabs button { flex: 1 1 0; padding: 13px 8px 11px; font: 900 italic 16px/1 var(--ui-font); background: transparent; border: 0; border-right: 4px solid var(--i); box-shadow: none; } .ct .ct-tabs button:last-child { border-right: 0; }
.ct .ct-tabs button:hover { background: var(--sakura); } .ct .ct-tabs button.is-at { background: var(--cream); box-shadow: inset 0 5px 0 #f0567f; }
.ct-page { flex: 1; min-height: 0; overflow: auto; padding: 14px 20px 18px; scrollbar-color: var(--i) var(--paper); }
.ct-page p { margin: 0 0 12px; max-width: 58ch; }
.ct-group { margin: 15px 0 5px; font: 900 italic 15px/1 var(--ui-font); } .ct-group:first-child { margin-top: 0; }
.ct-act { display: grid; grid-template-columns: 15px minmax(0, 1fr) minmax(0, 300px); align-items: center; gap: 10px; min-height: 42px; padding: 3px 0; border-bottom: 2px solid rgba(29,26,43,.16); font: 900 14px/1.2 var(--ui-font); }
.ct-act > s { width: 13px; height: 13px; border: 3px solid var(--i); border-radius: 50%; background: #fff; }
.ct-act.is-one { grid-template-columns: 15px minmax(0, 1fr) minmax(0, 210px); }
.ct-act.is-down > s { background: #f0567f; } .ct .ct-act.is-down { background: none !important; color: inherit; }
.ct-slots { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 9px; }
.ct .ct-slots button { min-height: 34px; padding: 5px 7px; font-size: 13px; box-shadow: 2px 2px 0 var(--i); overflow-wrap: anywhere; }
.ct .ct-slots button.is-none { color: #6b6480; border-style: dashed; box-shadow: none; background: transparent; }
.ct .ct-slots button.is-wait { background: var(--amber); animation: ct-beat .7s steps(2) infinite; }
@keyframes ct-beat { 50% { background: #fff; } }
@media (prefers-reduced-motion: reduce) { .ct .ct-slots button.is-wait { animation: none; } }
.ct-ask { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 0 6px 25px; padding: 8px 11px; background: var(--amber); border: 3px solid var(--i); font: 900 14px/1.3 var(--ui-font); } .ct-ask span { flex: 1 1 180px; } .ct .ct-ask button { padding: 7px 10px; font-size: 13px; box-shadow: none; }
.ct-set { display: grid; grid-template-columns: minmax(0, 190px) minmax(0, 1fr) minmax(76px, max-content); gap: 6px 14px; align-items: center; padding: 7px 0; font: 900 14px/1.2 var(--ui-font); } .ct-set small { grid-column: 1 / -1; margin-top: -4px; }
.ct-set input { width: 100%; accent-color: #f0567f; margin: 0; } .ct-set em { font-style: normal; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ct-card { margin: 0 0 12px; padding: 12px 14px; background: #fff; border: 4px solid var(--i); } .ct-card > div:first-child { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; } .ct-card h4 { flex: 1; margin: 0; font: 900 italic 18px/1.1 var(--ui-font); } .ct .ct-card button { padding: 7px 10px; font-size: 13px; }
.ct-raw { position: relative; height: 20px; margin: 9px 0 3px; border: 3px solid var(--i); background: var(--paper); } .ct-raw i { position: absolute; inset: 0; background: var(--amber); transform-origin: 0 50%; transform: scaleX(0); } .ct-raw b { position: absolute; top: -6px; bottom: -6px; width: 4px; margin-left: -2px; background: #f0567f; } .ct-raw.is-mid i { left: 50%; right: 0; }
.ct-steps { display: flex; gap: 5px; margin: 2px 0 16px; } .ct-steps i { height: 11px; flex: 1; border: 3px solid var(--i); background: #fff; } .ct-steps i.is-in { background: var(--mint); } .ct-steps i.is-at { background: var(--amber); }
.ct-big { margin: 4px 0 8px; font: 900 italic 38px/1.05 var(--ui-font); letter-spacing: -.01em; }
.ct-do { font: 900 19px/1.35 var(--ui-font); }
.ct-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 11px; margin-top: 18px; }
.ct-three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin: 24px 0 0; padding: 0; list-style: none; } .ct-three li { position: relative; display: grid; gap: 3px; align-content: start; padding: 14px 12px 12px; background: #fff; border: 4px solid var(--i); } .ct-three li::before { content: attr(data-n); position: absolute; left: -9px; top: -11px; padding: 5px 10px; font: 900 italic 16px/1 var(--ui-font); background: var(--mint); border: 3px solid var(--i); transform: rotate(-3deg); } .ct-three svg { width: 100%; height: 86px; overflow: visible; } .ct-three b { margin-top: 6px; font: 900 italic 16px/1.1 var(--ui-font); } .ct-three span { font: 800 12px/1.3 var(--ui-font); }
@media (max-width: 820px) { .ct-three { grid-template-columns: 1fr; } .ct-three li { grid-template-columns: 84px 1fr; } .ct-three svg { grid-row: 1 / 3; height: 58px; } }
.ct-found { display: grid; gap: 9px; margin: 0 0 14px; } .ct .ct-found button { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 11px 14px; text-align: left; } .ct-found b { font: 900 italic 18px/1.1 var(--ui-font); } .ct-found span { grid-row: 1 / 3; grid-column: 2; align-self: center; }
.ct-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px; padding: 12px 24px; } .ct-foot p { flex: 1 1 220px; margin: 0; font: 800 13px/1.35 var(--ui-font); } .ct-foot label { display: flex; align-items: center; gap: 8px; font: 900 13px/1.2 var(--ui-font); cursor: pointer; } .ct-foot input { width: 20px; height: 20px; margin: 0; accent-color: #f0567f; }
.ct-out { display: grid; gap: 9px; padding: 11px 13px; background: var(--amber); border: 4px solid var(--i); font: 900 14px/1.35 var(--ui-font); } .ct-out b { font: 900 italic 18px/1.1 var(--ui-font); } .ct .ct-out button { justify-self: start; }
.ct-foot p span { display: inline-flex; align-items: center; gap: 6px; margin-right: 16px; white-space: nowrap; } .ct-foot p b { min-width: 26px; padding: 4px 7px; font: 900 12px/1 var(--ui-font); text-align: center; background: #fff; border: 2.5px solid var(--i); }
.ct-said.is-no { color: #b3201c; }
.ct.is-peek { place-items: stretch end; padding: 0; background: none; pointer-events: none; } .ct.is-peek .ct-sheet { pointer-events: auto; width: clamp(370px, 40vw, 600px); height: 100%; border-width: 0 0 0 5px; box-shadow: none; } .ct.is-peek :is(.ct-kinds, .ct-live, .ct-foot label) { display: none; } .ct.is-peek .ct-foot p { flex: 1 1 150px; } .ct.is-peek .ct-sheet { grid-template-rows: auto minmax(0, 1fr) auto; } .ct.is-peek .ct-body { grid-template-columns: minmax(0, 1fr); border-top: 0; } .ct.is-peek .ct-tabs { border-top: 4px solid var(--i); } .ct.is-peek .ct-set { grid-template-columns: minmax(0, 1fr) minmax(76px, max-content); } .ct.is-peek .ct-set input { grid-row: 2; grid-column: 1 / -1; }
body.is-ctpeek :is(.screen-paused, .frame-top, .frame-bot, .music-dock) { visibility: hidden; }
@media (max-height: 720px) and (min-width: 821px) { .ct-head { padding: 10px 20px 8px; } .ct-head h2 { font-size: 26px; } .ct-kinds { padding: 0 20px 11px; } .ct .ct-kind { min-height: 58px; padding: 5px 9px; } .ct-kind svg { height: 42px; } .ct-show > svg { height: 132px; } .ct-feet u { height: 88px; } .ct-live { padding: 11px 14px; gap: 9px; } .ct-foot { padding: 8px 20px; } .ct-big { font-size: 30px; } .ct-page { padding: 11px 18px 14px; } }
@media (max-width: 1080px) { .ct-body { grid-template-columns: minmax(0, 350px) minmax(0, 1fr); } .ct .ct-kind { grid-template-columns: 1fr; justify-items: center; text-align: center; } .ct-kind svg { grid-row: auto; height: 38px; } .ct-act { grid-template-columns: 15px minmax(0, 1fr) minmax(0, 230px); } }
@media (max-width: 820px) {
  .ct { padding: 0; } .ct-sheet { display: block; height: 100%; overflow: auto; border-width: 0; box-shadow: none; }
  .ct-head { padding: 12px 14px 10px; } .ct-head h2 { font-size: 24px; } .ct-kinds { grid-template-columns: repeat(var(--n, 5), minmax(116px, 1fr)); overflow-x: auto; padding: 12px 14px 14px; margin-top: -12px; }
  .ct-body { display: block; } .ct-live { border-right: 0; border-bottom: 4px solid var(--i); overflow: visible; } .ct-page { overflow: visible; padding: 14px; } .ct .ct-tabs button { font-size: 14px; }
  .ct-foot { position: sticky; bottom: 0; z-index: 2; padding: 9px 14px; background: var(--cream); border-top: 4px solid var(--i); } .ct-body { border-bottom: 0; } .ct-set { grid-template-columns: minmax(0, 1fr) minmax(70px, max-content); } .ct-set input { grid-row: 2; grid-column: 1 / -1; min-height: 30px; }
  .ct-act, .ct-act.is-one { grid-template-columns: 15px minmax(0, 1fr) minmax(0, 178px); min-height: 48px; } .ct .ct-slots button { min-height: 40px; }
  .ct.is-peek { place-items: end stretch; } .ct.is-peek .ct-sheet { width: 100%; height: 58%; border-width: 5px 0 0; }
}
/* a big screen is often sat back from: the page grows with it, and taller
 * than 1080 with the window (src/ui/uiscale.js) */
.ct-sheet { zoom: var(--ui-k, 1); }
@media (min-width: 1700px) and (min-height: 960px) { .ct:not(.is-peek) .ct-sheet { zoom: calc(1.2 * var(--ui-k, 1)); } }
/* and held upright: what is asked comes first, and what it does now is short */
@media (max-width: 820px) and (min-height: 521px) {
  /* (each as wide as its longest word: a fifth of a phone is not, for the
     Russian for Keyboard, and it ran out over the next) */
  .ct-kinds { grid-template-columns: repeat(var(--n, 5), minmax(min-content, 1fr)); gap: 7px; overflow: visible; margin-top: 0; padding: 10px 14px 13px; } .ct .ct-kind { min-height: 74px; padding: 9px 2px 6px; border-width: 3px; box-shadow: 3px 3px 0 var(--i); } .ct .ct-kind span { display: none; } .ct .ct-kind b { align-self: center; font-size: 12px; letter-spacing: -.01em; } .ct .ct-kind svg { width: 100%; max-width: 58px; height: 34px; } .ct-kind em { top: -11px; right: -3px; padding: 3px 5px; font-size: 11px; }
  .ct-body { display: flex; flex-direction: column; } .ct.is-ask .ct-live { order: 2; border: 0; border-top: 4px solid var(--i); } .ct-live { gap: 9px; padding: 11px 14px; } .ct-live h3 { font-size: 18px; } .ct-show > svg, .ct-live.is-bare .ct-show > svg { height: 104px; } .ct-feet u, .ct-live.is-bare .ct-feet u { height: 62px; } .ct:not(.is-ask) .ct-boards { display: none; }
}
@media (max-width: 420px) and (min-height: 521px) { .ct-kinds { gap: 5px; } .ct .ct-kind { padding-inline: 1px; } .ct .ct-kind b { font-size: 11px; } :is(:lang(ru), :lang(de)) .ct .ct-kind b { font-size: 10.5px; letter-spacing: -.03em; } }
/* and a small one: the buttons are what somebody came for, and the foot of it
 * and the picture had left them no room at all */
@media (max-width: 820px) and (min-height: 521px) and (max-height: 760px) {
  .ct-head { padding: 9px 14px 4px; } .ct-tag { font-size: 12px; padding: 5px 9px; } .ct-head h2 { font-size: 21px; } .ct .ct-kind { min-height: 62px; padding-top: 6px; } .ct .ct-kind svg { height: 28px; }
  .ct-show > svg, .ct-live.is-bare .ct-show > svg { height: 78px; } .ct-feet u, .ct-live.is-bare .ct-feet u { height: 40px; } .ct-live { gap: 6px; padding: 8px 14px; } .ct-board i { height: 21px; } .ct-last { min-height: 0; padding: 5px 9px; font-size: 12px; } .ct .ct-tabs button { padding: 10px 6px 8px; }
  .ct-foot { gap: 6px 14px; padding: 7px 14px 8px; justify-content: space-between; } .ct .ct-foot button.is-go { padding: 9px 20px; font-size: 17px; } .ct-foot p { order: 3; flex: 1 1 100%; font-size: 12px; } .ct-foot p span { margin-right: 10px; }
}
/* a phone on its side: the five on one line, and the rest of it the page's */
@media (max-height: 520px) and (min-width: 560px) {
  .ct { padding: 0; } .ct-sheet { display: grid; height: 100%; overflow: hidden; border-width: 0; box-shadow: none; } .ct:not(.is-peek) .ct-sheet { grid-template-rows: auto minmax(0, 1fr) auto; } .ct:not(.is-peek) .ct-head { display: none; } .ct.is-peek .ct-head { padding: 7px 14px; } .ct.is-peek .ct-head h2 { font-size: 20px; }
  .ct-kinds { grid-template-columns: repeat(var(--n, 5), minmax(0, 1fr)); gap: 8px; margin: 0; padding: 11px 14px 9px; overflow: visible; } .ct .ct-kind { grid-template-columns: 1fr; min-height: 40px; padding: 3px 6px; border-width: 3px; box-shadow: 2px 2px 0 var(--i); } .ct .ct-kind :is(svg, span) { display: none; } .ct .ct-kind b { align-self: center; font-size: 13px; } .ct-kind em { top: -9px; right: -5px; padding: 2px 5px; font-size: 10px; border-width: 2px; } .ct-kind.is-live::before { left: 4px; top: 4px; width: 10px; height: 10px; border-width: 2px; }
  .ct-body { display: grid; grid-template-columns: minmax(0, 270px) minmax(0, 1fr); border-width: 3px 0; } .ct-live { padding: 9px 12px; gap: 7px; overflow: auto; border-right: 4px solid var(--i); border-bottom: 0; } .ct-page { padding: 9px 14px; overflow: auto; } .ct .ct-tabs button { padding: 9px 4px 7px; font-size: 13px; }
  .ct-live h3 { font-size: 17px; } .ct-show > svg, .ct-live.is-bare .ct-show > svg { height: 96px; } .ct-feet { gap: 4px; } .ct-feet div { min-width: 34px; font-size: 10px; } .ct-feet u, .ct-live.is-bare .ct-feet u { height: 56px; } .ct-big { margin: 2px 0 4px; font-size: 24px; } .ct-do { font-size: 16px; } .ct-page p { margin-bottom: 7px; } .ct-steps { margin-bottom: 8px; } .ct-acts { margin-top: 8px; }
  .ct-foot { position: static; flex-wrap: nowrap; padding: 5px 14px; border-top: 0; } .ct .ct-foot button.is-go { padding: 9px 18px; font-size: 16px; } .ct .ct-foot p { flex: 1 1 0; }
  .ct-board, .ct-board div { gap: 3px; } .ct-board i { height: 19px; border-width: 2px; font-size: 9px; letter-spacing: -.03em; } .ct-feet.is-flat { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px 12px; } .ct-feet.is-flat div { min-width: 0; grid-template-columns: max-content minmax(0, 1fr); } .ct-feet.is-flat em { display: none; } .ct-feet.is-flat u { height: 12px; }
  .ct.is-peek { place-items: stretch end; } .ct.is-peek .ct-sheet { width: 46%; height: 100%; border-width: 0 0 0 5px; } .ct.is-peek .ct-body { grid-template-columns: minmax(0, 1fr); }
}
`;

const DEG = 180 / Math.PI;
/* how far a driver looks into a slide before anybody has said (drive.js) */
const GLANCE = 0.5;
const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));

/* ------------------------------------------------------------- drawings */

const I = '#1d1a2b';
const line = `stroke="${I}" stroke-linejoin="round" stroke-linecap="round"`;
const RIM = (w) => `<g class="ct-rim"><path d="M100 14a86 86 0 0 1 78 122q-8 18-27 22l-51 6-51-6q-19-4-27-22A86 86 0 0 1 100 14z" fill="none" ${line} stroke-width="${w}"/><path d="M100 14a86 86 0 0 1 78 122q-8 18-27 22l-51 6-51-6q-19-4-27-22A86 86 0 0 1 100 14z" fill="none" stroke="#4a4566" stroke-linejoin="round" stroke-width="${w - 11}"/><path d="M24 88l48-6h56l48 6-6 30-42 4-8 34h-40l-8-34-42-4z" fill="#3a3553" ${line} stroke-width="6"/><rect x="78" y="70" width="44" height="28" fill="#8fe3c0" ${line} stroke-width="5"/><circle cx="100" cy="116" r="11" fill="#ffc24b" ${line} stroke-width="5"/><circle cx="58" cy="100" r="6" fill="#f0567f" ${line} stroke-width="4"/><circle cx="142" cy="100" r="6" fill="#7fb8f0" ${line} stroke-width="4"/><path d="M91 5h18v19H91z" fill="#f0567f" ${line} stroke-width="5"/></g>`;
const PADS = `<path d="M62 34h76c34 0 48 26 54 66 5 32-8 44-22 44-18 0-24-32-42-32H72c-18 0-24 32-42 32-14 0-27-12-22-44 6-40 20-66 54-66z" fill="#fff6e0" ${line} stroke-width="6"/>`;
const btnAt = (i, x, y, r, c = '#fff') => `<circle data-b="${i}" cx="${x}" cy="${y}" r="${r}" fill="${c}" ${line} stroke-width="4"/>`;
const PAD_BIG = `<svg viewBox="0 0 200 150"><rect data-t="6" x="26" y="4" width="46" height="24" rx="8" fill="#fff" ${line} stroke-width="4"/><rect data-t="7" x="128" y="4" width="46" height="24" rx="8" fill="#fff" ${line} stroke-width="4"/><rect data-b="4" x="30" y="24" width="44" height="13" rx="5" fill="#fff" ${line} stroke-width="4"/><rect data-b="5" x="126" y="24" width="44" height="13" rx="5" fill="#fff" ${line} stroke-width="4"/>${PADS}<circle cx="55" cy="68" r="20" fill="#f4ead0" ${line} stroke-width="4"/><g data-s="0">${btnAt(10, 55, 68, 12, '#4a4566')}</g><circle cx="126" cy="98" r="18" fill="#f4ead0" ${line} stroke-width="4"/><g data-s="2">${btnAt(11, 126, 98, 11, '#4a4566')}</g>${btnAt(0, 150, 82, 8, '#8fe3c0')}${btnAt(1, 165, 67, 8, '#ff9d92')}${btnAt(2, 135, 67, 8, '#9cc9f5')}${btnAt(3, 150, 52, 8, '#ffd982')}${btnAt(8, 88, 58, 5)}${btnAt(9, 111, 58, 5)}<rect data-b="12" x="70" y="82" width="11" height="11" fill="#fff" ${line} stroke-width="3.5"/><rect data-b="13" x="70" y="104" width="11" height="11" fill="#fff" ${line} stroke-width="3.5"/><rect data-b="14" x="59" y="93" width="11" height="11" fill="#fff" ${line} stroke-width="3.5"/><rect data-b="15" x="81" y="93" width="11" height="11" fill="#fff" ${line} stroke-width="3.5"/></svg>`;
const STICK = `<ellipse cx="100" cy="132" rx="66" ry="15" fill="#4a4566" ${line} stroke-width="6"/><path d="M56 128l12-26h64l12 26z" fill="#fff6e0" ${line} stroke-width="6"/><g class="ct-pole"><path d="M92 110l-4-56h24l-4 56z" fill="#3a3553" ${line} stroke-width="6"/><path d="M82 60c-6-24 0-46 18-48 16 0 22 14 20 48z" fill="#f0567f" ${line} stroke-width="6"/><circle cx="98" cy="27" r="6" fill="#ffc24b" ${line} stroke-width="4"/></g>`;
const MOUSE = `<path d="M100 14c30 0 42 26 42 62s-14 62-42 62-42-26-42-62 12-62 42-62z" fill="#fff6e0" ${line} stroke-width="6"/><path data-k="Mouse0" d="M97 14C70 16 59 40 58 70h39z" fill="#fff" ${line} stroke-width="5"/><path data-k="Mouse2" d="M103 14c27 2 38 26 39 56h-39z" fill="#fff" ${line} stroke-width="5"/><rect data-k="Mouse1" x="92" y="30" width="16" height="30" rx="8" fill="#ffc24b" ${line} stroke-width="5"/>`;
const KEYBOARD = `<rect x="6" y="40" width="188" height="80" rx="6" fill="#fff6e0" ${line} stroke-width="6"/>${[0, 1, 2].map((r) => Array.from({ length: 9 }, (_, i) => `<rect x="${17 + i * 19}" y="${50 + r * 18}" width="13" height="12" fill="${r === 0 && i === 2 ? '#f0567f' : (r === 1 && i > 0 && i < 4 ? '#ffc24b' : '#fff')}" stroke="${I}" stroke-width="3"/>`).join('')).join('')}<rect x="55" y="105" width="90" height="9" fill="#fff" stroke="${I}" stroke-width="3"/>`;
const ART = {
  wheel: `<svg viewBox="0 0 200 172">${RIM(24)}</svg>`,
  pad: PAD_BIG,
  stick: `<svg viewBox="0 0 200 150">${STICK}</svg>`,
  keys: `<svg viewBox="0 30 200 100">${KEYBOARD}</svg>`,
  mouse: `<svg viewBox="0 4 200 142">${MOUSE}</svg>`,
};

const SMALL = {
  wheel: `<svg viewBox="0 0 200 172">${RIM(24).replace('<g class="ct-rim">', '<g transform="rotate(90 100 90)">')}<path d="M150 8a92 92 0 0 1 40 52" fill="none" stroke="#f0567f" stroke-width="12" stroke-linecap="round"/><path d="M200 44l-9 26-22-16z" fill="#f0567f"/></svg>`,
  pedal: `<svg viewBox="0 0 200 172"><path d="M8 150h184" ${line} stroke-width="8"/>${[[22, 30, '#7fb8f0', 0], [80, 40, '#ff7a62', 0], [140, 34, '#58e6a8', 14]].map(([x, w, c, t]) => `<g transform="rotate(${t} ${x + w / 2} 150)"><path d="M${x + w / 2} 148v-34" ${line} stroke-width="9"/><rect x="${x}" y="34" width="${w}" height="84" rx="6" fill="${c}" ${line} stroke-width="7"/><path d="M${x + 9} 56h${w - 18}M${x + 9} 75h${w - 18}M${x + 9} 94h${w - 18}" ${line} stroke-width="5"/></g>`).join('')}</svg>`,
  hand: `<svg viewBox="0 0 200 172"><g transform="translate(20 20) scale(.8)">${RIM(24).replace(' class="ct-rim"', '')}</g><path d="M6 60c-8 22-8 44 0 66M194 60c8 22 8 44 0 66" fill="none" stroke="#f0567f" stroke-width="10" stroke-linecap="round"/></svg>`,
  pad: ART.pad,
  stick: ART.stick,
};

/* The keys a hand can be on, a row at a time: [code, width]. */
const BOARD = [
  ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'],
  ['Tab*1.4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft'],
  ['CapsLock*1.7', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
  ['ShiftLeft*2', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'ShiftRight*2'],
  ['ControlLeft*1.5', 'AltLeft*1.3', 'Space*4.4', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ControlRight*1.4'],
];

/* ----------------------------------------------------------- what is asked */

/* What a wheel is taken through, in the order a driver sits down to it. */
const PEDALS = [
  { k: 'gas', name: 'Gas', say: 'Press the gas all the way down, then let it go.', need: true },
  { k: 'brake', name: 'Brake', say: 'Press the brake as hard as you ever will, then let it go.', need: true },
  { k: 'clutch', name: 'Clutch', say: 'Press the clutch all the way down, then let it go.' },
  { k: 'hand', name: 'Hand brake', say: 'Pull the hand brake, then let it go. A button will do.' },
  { k: 'up', name: 'Gear up', say: 'Pull the paddle, or push the lever, for the next gear up.', press: true },
  { k: 'down', name: 'Gear down', say: 'And the one for the next gear down.', press: true },
];
const GATE = ['1', '2', '3', '4', '5', '6', '7', 'r'].map((g) => ({
  k: `g${g}`, name: g === 'r' ? 'Reverse' : `Gear ${g}`, say: g === 'r' ? 'Put the lever in reverse.' : `Put the lever in ${g}.`, press: true,
}));
const MENUS = [
  { k: 'mUp', name: 'Up', say: 'Press the button that goes up a menu.', press: true },
  { k: 'mDown', name: 'Down', say: 'Press the one that goes down.', press: true },
  { k: 'mLeft', name: 'Left', say: 'Press the one that goes left.', press: true },
  { k: 'mRight', name: 'Right', say: 'Press the one that goes right.', press: true },
  { k: 'mOk', name: 'Choose', say: 'Press the one that chooses.', press: true },
  { k: 'mBack', name: 'Back', say: 'And the one that goes back.', press: true },
];
const STICKS = [
  { k: 'steer', name: 'Steering', say: 'Push the stick all the way to the right, then let it go.', need: true, turn: true },
  { k: 'gas', name: 'Gas', say: 'Push whatever is to be the gas all the way, then let it go. Forward on the stick will do.', need: true },
  { k: 'brake', name: 'Brake', say: 'And the brake. Back on the stick will do.', need: true },
  { k: 'hand', name: 'Hand brake', say: 'Press the button for the hand brake.' },
  { k: 'up', name: 'Gear up', say: 'Press the button for the next gear up.', press: true },
  { k: 'down', name: 'Gear down', say: 'And the one for the next gear down.', press: true },
  { k: 'view', name: 'Camera', say: 'Press the button that changes the camera.', press: true },
];

/* The same of a joystick on a bike and on a board: what each game asks of it. */
const AGAIN = { k: 'restart', name: 'Start again', say: 'And one to start again. It is held down for that.', press: true };
const VIEW = STICKS[STICKS.length - 1];
const BODY_STICKS = {
  ride: [
    STICKS[0],
    { k: 'gas', name: 'Pedal', say: 'Push whatever is to be the pedal all the way, then let it go. Forward on the stick will do.', need: true },
    STICKS[2],
    { k: 'hand', name: 'Hop', say: 'Press the button for the hop.', press: true },
    { k: 'whip', name: 'Whip', say: 'Twist the stick to the right, or push another one right, to whip the bike in the air.', turn: true },
    VIEW,
    AGAIN,
  ],
  surf: [
    STICKS[0],
    { k: 'gas', name: 'Speed', say: 'Push whatever is to be your speed all the way, then let it go. Forward on the stick will do.', need: true },
    { k: 'brake', name: 'Stall', say: 'And the stall, which slows you for a barrel. Back on the stick will do.', need: true },
    { k: 'hand', name: 'Pop', say: 'Press the button for the pop.', press: true },
    VIEW,
    AGAIN,
  ],
};

/* What is said of a car, and the same of a bike and of a board. */
const CAR_WORDS = {
  title: 'What are you driving with?',
  only: 'Only this one drives',
  tip: 'Off, anything you touch takes over: the keys if you press one, the wheel when you turn it.',
  took: 'Nothing else can take the car from you now.',
  free: 'Whatever you touch takes the car.',
  pull: 'Turn it up if the car pulls to one side with your thumb off the stick.',
  calm: 'More is calmer in a straight line. The whole lock is still at the end.',
  bars: [['clutch', 'Clutch', '#7fb8f0'], ['brake', 'Brake', '#ff7a62'], ['gas', 'Gas', '#58e6a8'], ['hand', 'Hand brake', '#ffc24b']],
};
const BODY_WORDS = {
  only: 'Only this one',
  tip: 'Off, anything you touch takes over: the keys if you press one, the controller when you move it.',
  took: 'Nothing else is listened to now.',
  free: 'Whatever you touch takes over.',
  pull: 'Turn it up if you drift to one side with your thumb off the stick.',
  calm: 'More is calmer in a straight line. All of it is still at the end.',
  bars: [['brake', '', '#ff7a62'], ['gas', '', '#58e6a8'], ['hand', '', '#ffc24b']],
};
const WORDS = {
  ride: { ...BODY_WORDS, title: 'What are you riding with?' },
  surf: { ...BODY_WORDS, title: 'What are you surfing with?' },
};

const OUT = 'It was unplugged. Plug it back in, and this goes on from here.';
const WHY = {
  none: 'No wheel was picked. Turn it on, plug it in by USB and try again.',
  refused: 'Your browser did not open it. Try again, and pick it from the list.',
  unknown: 'There is nothing on that one to read. Pick the wheel base itself.',
  busy: 'Another program has it to itself. Close that and try again.',
  quiet: 'It steers, but how to push it is not known yet, so there is no force feedback.',
  lost: 'The wheel stopped answering. Check its cable and power, then connect it again.',
};

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) {
    e.className = cls;
  }
  if (text !== undefined && text !== '') {
    e.textContent = text;
  }
  return e;
};
const drawn = (html) => {
  const t = el('template');
  t.innerHTML = html;
  return t.content.firstElementChild;
};

export function openControls(root, {
  rig, game = 'drift', wheel: bring = null, set = null, seat = null, peek = null, tab: first = '', done = null,
} = {}) {
  if (!document.getElementById('ct-css')) {
    const st = el('style');
    st.id = 'ct-css';
    st.textContent = CSS;
    document.head.append(st);
  }
  rig.game = game;
  const onBody = isBody(game);
  const say = WORDS[game] || CAR_WORDS;
  const kindsOf = kindsFor(game);
  const stickAsks = BODY_STICKS[game] || STICKS;
  let wheel = set;
  let kind = drivenWith(rig, wheel);
  let tab = first;
  let chosen = Boolean(rig.cfg.use);
  let closed = false;
  let raf = 0;
  let was = performance.now();
  /* the frame's own job: a wizard's or a button waited for */
  let tick = null;
  let paint = null;
  let wait = null;
  const down = new Set();
  /* a page walked with Tab or a pad's direction pad has a mark on it, and only
   * then do Space and A press what is under it: until then they are tried */
  let walking = false;
  let mark = null;
  let last = null;
  let onOk = null;
  /* in the middle of being shown something: nothing redraws the page */
  let flow = false;
  let tried = false;

  const box = el('div', 'ct');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Controls');
  const sheet = el('div', 'ct-sheet');
  const head = el('div', 'ct-head');
  const title = el('h2');
  head.append(el('span', 'ct-tag', 'Controls'), title);
  const kinds = el('div', 'ct-kinds');
  kinds.style.setProperty('--n', String(kindsOf.length));
  const body = el('div', 'ct-body');
  const live = el('div', 'ct-live');
  const side = el('div', 'ct-side');
  body.append(live, side);
  const foot = el('div', 'ct-foot');
  sheet.append(head, kinds, body, foot);
  box.append(sheet);
  root.append(box);

  const button = (text, fn, cls = '') => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      fn(b);
    });
    return b;
  };
  const acts = (...b) => {
    const a = el('div', 'ct-acts');
    a.append(...b.filter(Boolean));
    return a;
  };

  /* ------------------------------------------------------------ the foot */

  const note = el('p');
  note.setAttribute('role', 'status');
  const only = el('input');
  only.type = 'checkbox';
  const onlyL = el('label');
  onlyL.append(only, el('span', '', say.only));
  onlyL.title = say.tip;
  only.addEventListener('change', () => {
    rig.cfg.only = only.checked;
    rig.save();
    tell(only.checked ? say.took : say.free);
  });
  const ok = button('Done', () => close(), 'is-go');
  foot.append(ok, note, onlyL);
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  let saidAt = -1e9;
  const tell = (text) => {
    note.textContent = text ? tr(text) : '';
    saidAt = text ? performance.now() : -1e9;
  };
  /* With nothing else to say, how to get about: in the words of what is in
   * the hands. A pad's buttons are tried here as well as pressed, so until its
   * mark is on something B has to be held. */
  const guide = () => {
    if (performance.now() - saidAt < 6000) {
      return;
    }
    let L = [];
    const p = standardPad();
    const B = (wheel && wheel.ready && wheel.cfg.binds.mOk) || (rig.cfg.stick.binds && rig.cfg.stick.binds.mOk);
    if (wait) {
      L = [];
    } else if (p) {
      const f = padFaces(p);
      L = [['Direction pad', 'Move'], ...(mark ? [[f.a, 'Choose'], [f.b, 'Back']] : [[f.b, 'Hold it to go back']])];
    } else if (B) {
      L = [['', 'Your own menu buttons move, choose and go back.']];
    } else if (!coarse) {
      L = [['Tab', 'Move'], ['Enter', 'Choose'], ['Esc', 'Back']];
    }
    const c = L.join();
    if (note.dataset.guide !== c || !note.firstElementChild) {
      note.dataset.guide = c;
      note.replaceChildren(...L.map(([k, text]) => {
        const s = el('span');
        if (k) {
          s.append(el('b', '', k));
        }
        s.append(el('span', '', text));
        return s;
      }));
    }
  };

  /* ------------------------------------------------------- what is there */

  const pads = () => padSources(navigator);
  const rigPads = () => pads().filter((s) => kindOf(s.pad, rigPad) === 'wheel');
  const sticks = () => pads().filter((s) => kindOf(s.pad, rigPad) === 'stick');
  /* everything to listen to: the wheel's own way in, and the browser's */
  const all = () => (wheel ? wheel.sources() : pads());
  const wheelOn = () => Boolean(wheel && wheel.ready && wheel.read().on);
  const stickOn = () => {
    const B = rig.cfg.stick.binds;
    return Boolean(B && B.steer && pads().some((s) => s.id === B.steer.dev));
  };
  const there = (k) => (k === 'keys' || k === 'mouse' ? true : (k === 'pad' ? Boolean(rig.padNow()) : (k === 'wheel' ? wheelOn() : stickOn())));
  const about = (k) => {
    if (k === 'keys') {
      return 'Always ready';
    }
    if (k === 'mouse') {
      return 'The mouse steers';
    }
    if (k === 'pad') {
      const p = rig.padNow();
      return p ? plainName(p.id) : 'Press a button on it';
    }
    if (k === 'wheel') {
      if (wheel && wheel.ready) {
        return wheelOn() ? (wheel.name || 'Ready') : 'Not plugged in';
      }
      const f = rigPads()[0];
      return f ? plainName(f.id) : 'With pedals and force';
    }
    if (stickOn()) {
      return rig.cfg.stick.name || 'Ready';
    }
    const f = sticks()[0];
    return f ? plainName(f.id) : 'Flight stick or radio';
  };

  const tiles = {};
  for (const k of kindsOf) {
    const b = button('', () => {
      chosen = true;
      go(k.id);
    }, 'ct-kind');
    b.append(drawn(ART[k.id]), el('b', '', k.name), el('span'));
    b.dataset.kind = k.id;
    tiles[k.id] = b;
    kinds.append(b);
  }
  let toldTiles = '';
  const drawTiles = () => {
    const now = kindsOf.map((k) => `${k.id}|${about(k.id)}|${there(k.id)}`).join() + kind + rig.cfg.use;
    if (now === toldTiles) {
      return;
    }
    toldTiles = now;
    for (const k of kindsOf) {
      const b = tiles[k.id];
      b.classList.toggle('is-at', k.id === kind);
      b.setAttribute('aria-pressed', String(k.id === kind));
      b.classList.toggle('is-live', there(k.id) && k.id !== 'keys' && k.id !== 'mouse');
      b.querySelector('span').textContent = about(k.id);
      const e = b.querySelector('em');
      const mine = rig.cfg.use === k.id && there(k.id);
      if (mine && !e) {
        b.append(el('em', '', 'In use'));
      } else if (!mine && e) {
        e.remove();
      }
    }
  };

  /* One of them: shown, and driven with from now on if it is ready. */
  const go = async (k, on = '') => {
    stopWait();
    tick = null;
    onOk = null;
    kind = k;
    tab = on;
    last = null;
    tell('');
    if (k === 'wheel' && !wheel && bring) {
      const now = el('div', 'ct-page');
      now.append(el('div', 'ct-big', 'Looking for your wheel'));
      side.replaceChildren(now);
      drawLive();
      toldTiles = '';
      drawTiles();
      try {
        wheel = await bring();
      } catch (e) {
        wheel = null;
      }
      if (closed || kind !== k) {
        return;
      }
    }
    if (there(k) && chosen) {
      rig.pick(k);
    }
    draw();
  };

  /* -------------------------------------------------------- the left side */

  const V = {
    x: 0, gas: 0, brake: 0, hand: 0, clutch: 0, deg: 0,
  };
  const sources = () => {
    if (kind === 'wheel') {
      const L = all();
      const B = (wheel && wheel.cfg.binds) || {};
      const mine = new Set(Object.values(B).map((b) => b && b.dev));
      const hid = L.filter((s) => !s.pad).map((s) => s.id.slice(4).split(':').map((x) => x.padStart(4, '0')));
      return L.filter((s) => {
        if (!s.pad) {
          return true;
        }
        const id = s.id.toLowerCase();
        /* the browser's own word for a base that is open already is the same
         * wheel told of twice */
        if (!mine.has(s.id) && kindOf(s.pad, rigPad) === 'pad') {
          return false;
        }
        /* and one that is set up as the joystick is not part of the wheel */
        if (!mine.has(s.id) && stickOn() && s.id === rig.cfg.stick.binds.steer.dev) {
          return false;
        }
        const twice = hid.some(([v, p]) => id.includes(v) && id.includes(p));
        return mine.has(s.id) || (!twice && kindOf(s.pad, rigPad) === 'wheel') || (!wheel || !wheel.ready ? !twice : false);
      });
    }
    if (kind === 'pad') {
      const p = rig.padNow();
      return p ? [{ id: p.id, axes: p.axes, buttons: p.buttons, pad: p }] : [];
    }
    if (kind === 'stick') {
      const B = rig.cfg.stick.binds;
      const mine = new Set(Object.values(B || {}).map((b) => b && b.dev));
      const L = pads();
      return B ? L.filter((s) => mine.has(s.id)) : L.filter((s) => kindOf(s.pad, rigPad) === 'stick');
    }
    return [];
  };
  const isDown = (q) => (typeof q === 'number' ? q > 0.5 : Boolean(q && (q.pressed || q.value > 0.5)));

  /* What a button does now, or null. */
  const jobOf = (dev, b) => {
    const same = (q) => q && (kind === 'pad' || q.dev === dev) && (b.button !== undefined ? q.button === b.button : (q.hat !== undefined && q.axis === b.axis && q.hat === b.hat));
    for (const a of actionsFor(kind, game)) {
      const have = kind === 'pad' ? rig.padBinds(a.id) : [binds()[a.id]];
      if (have.some(same)) {
        return a;
      }
    }
    return null;
  };
  const binds = () => (kind === 'wheel' ? (wheel && wheel.cfg.binds) || {} : rig.cfg.stick.binds || {});

  const drawLive = () => {
    live.replaceChildren();
    paint = null;
    const L = sources();
    const name = { keys: 'Keyboard', mouse: 'Mouse and keyboard', wheel: (wheel && wheel.name) || 'Steering wheel' }[kind] || about(kind);
    live.append(el('h3', '', there(kind) || L.length ? name : KINDS.find((k) => k.id === kind).name));
    if (ready() && !there(kind)) {
      /* set up before, and not here now */
      const out = el('div', 'ct-out');
      out.append(el('b', '', 'Not plugged in'), el('span', '', kind === 'wheel' ? 'Turn it on and plug it in. It is taken up again by itself, set up as it was.' : 'Plug it in and press a button on it. It is taken up again by itself, set up as it was.'));
      if (kind === 'wheel' && wheel.canPush && !wheel.device) {
        out.append(button('Connect', async () => {
          await wheel.connect();
          if (!closed) {
            tell(WHY[wheel.why] || '');
            draw();
          }
        }));
      }
      live.append(out);
    }
    const show = el('div', 'ct-show');
    const art = drawn(ART[kind]);
    const feet = el('div', 'ct-feet');
    const bar = {};
    for (const [k, told, c] of say.bars) {
      const n = told || nameOf(actionOf(k, game), game);
      const has = kind === 'wheel' ? Boolean(binds()[k]) : (kind === 'stick' ? Boolean(binds()[k]) : actionsFor(kind, game).some((a) => a.id === k));
      if (!has && !(kind === 'wheel' && !binds().steer && k !== 'hand' && k !== 'clutch')) {
        continue;
      }
      const d = el('div');
      const u = el('u');
      const f = el('i');
      f.style.setProperty('--c', c);
      const e = el('em', '', '0');
      u.append(f);
      d.append(e, u, el('span', '', n));
      feet.append(d);
      bar[k] = [f, e];
    }
    const flat = kind === 'keys';
    if (flat) {
      feet.classList.add('is-flat');
    } else {
      show.append(art, feet);
    }
    const lock = el('div', 'ct-lock');
    const lockI = el('i');
    lock.append(lockI);
    const says = el('div', 'ct-line');
    const left = el('span', '', 'Steering');
    const right = el('span');
    says.append(left, right);
    if (!flat) {
      live.append(show, says, lock);
    }

    const caps = [];
    const axes = [];
    const keyCaps = new Map();
    if (kind === 'keys' || kind === 'mouse') {
      const board = el('div', 'ct-board');
      for (const r of BOARD) {
        const row = el('div');
        for (const c of r) {
          const [code, w] = c.split('*');
          const k = el('i', '', keyName(code).replace(/^(Left|Right) /, ''));
          k.style.setProperty('--w', w || 1);
          keyCaps.set(code, k);
          row.append(k);
        }
        board.append(row);
      }
      live.append(board);
      if (flat) {
        live.append(says, lock, feet);
      }
      live.append(el('small', '', 'Green keys do something. Press one and it lights up.'));
    }
    const boards = el('div', 'ct-boards');
    for (const s of L) {
      if (L.length > 1 || (kind === 'wheel' && s.name && s.name !== name)) {
        boards.append(el('small', '', s.name || plainName(s.id)));
      }
      const n = Math.min(64, s.buttons.length);
      if (n && kind !== 'pad') {
        const c = el('div', 'ct-caps');
        for (let i = 0; i < n; i += 1) {
          const cap = el('i', jobOf(s.id, { button: i }) ? 'is-set' : '', String(i + 1));
          caps.push([s, i, cap]);
          c.append(cap);
        }
        boards.append(c);
      }
      if (kind === 'wheel' || kind === 'stick') {
        const c = el('div', 'ct-axes');
        for (let i = 0; i < Math.min(10, s.axes.length); i += 1) {
          if (s.axes[i] === undefined || s.axes[i] > 1.05) {
            continue;
          }
          const u = el('u');
          const f = el('i');
          u.append(f);
          axes.push([s, i, f]);
          c.append(el('span', '', String(i + 1)), u);
        }
        boards.append(c);
      }
    }
    const lastBox = el('div', 'ct-last');
    if (L.length) {
      /* one thing to do at a time: not while something else is asked for */
      live.append(...(flow || !ready() ? [] : [lastBox]), boards);
    }
    live.classList.toggle('is-bare', !L.length && !flat && kind !== 'mouse');
    const lights = kind === 'pad' ? [...art.querySelectorAll('[data-b],[data-t]')].map((n) => [Number(n.dataset.b || n.dataset.t), n, n.getAttribute('fill')]) : [];
    const twigs = kind === 'pad' ? [...art.querySelectorAll('[data-s]')] : [];
    const rim = art.querySelector('.ct-rim');
    const pole = art.querySelector('.ct-pole');
    const mice = kind === 'mouse' ? [...art.querySelectorAll('[data-k]')] : [];
    const rows = [...side.querySelectorAll('[data-act]')];

    /* the button that was pressed last, and what it is to do */
    const drawLast = () => {
      lastBox.replaceChildren();
      if (!last || (kind !== 'pad' && kind !== 'wheel' && kind !== 'stick')) {
        lastBox.append(el('p', '', kind === 'wheel' ? 'Press any button on the wheel to see it here, and pick what it does.' : 'Press any button to see it here, and pick what it does.'));
        return;
      }
      const p = rig.padNow();
      const job = jobOf(last.dev, last);
      const sel = el('select');
      sel.setAttribute('aria-label', 'What it does');
      const none = el('option', '', 'Nothing');
      none.value = '';
      sel.append(none);
      let g = null;
      for (const a of actionsFor(kind, game)) {
        if (a.id === 'steer' || a.turn) {
          continue;
        }
        if (!g || g.label !== a.group) {
          g = el('optgroup');
          g.label = a.group;
          sel.append(g);
        }
        const o = el('option', '', nameOf(a, game));
        o.value = a.id;
        g.append(o);
      }
      sel.value = job ? job.id : '';
      sel.addEventListener('change', () => {
        const { dev, ...b } = last;
        const to = kind === 'pad' ? b : { dev, ...b };
        if (sel.value) {
          bind(sel.value, to, 0);
        } else if (job) {
          bind(job.id, null, kind === 'pad' ? rig.padBinds(job.id).findIndex((q) => q.button === b.button) : 0);
        }
        redraw();
      });
      lastBox.append(el('span', '', bindName(last, { pad: kind === 'pad', sony: isSony(p && p.id) })), sel);
    };
    drawLast();
    const seen = new Map();

    let code = '';
    paint = () => {
      hands();
      const x = clamp(V.x, -1, 1);
      lockI.style.transform = `scaleX(${x.toFixed(3)})`;
      const deg = kind === 'wheel' ? `${Math.round(V.deg)}\u00b0` : `${Math.round(Math.abs(x) * 100)}%`;
      if (right.textContent !== deg) {
        right.textContent = deg;
      }
      if (rim) {
        rim.style.transformOrigin = '100px 100px';
        rim.style.transform = `rotate(${V.deg.toFixed(1)}deg)`;
      }
      if (pole) {
        pole.style.transformOrigin = '100px 112px';
        pole.style.transform = `rotate(${(x * 24).toFixed(1)}deg)`;
      }
      for (const k of Object.keys(bar)) {
        bar[k][0].style.transform = `scale${flat ? 'X' : 'Y'}(${clamp(V[k], 0, 1).toFixed(2)})`;
        const n = String(Math.round(clamp(V[k], 0, 1) * 100));
        if (bar[k][1].textContent !== n) {
          bar[k][1].textContent = n;
        }
      }
      const now = sources();
      const at = (s) => now.find((q) => q.id === s.id);
      for (const [s, i, cap] of caps) {
        const q = at(s);
        cap.classList.toggle('is-down', Boolean(q && isDown(q.buttons[i])));
      }
      for (const [s, i, f] of axes) {
        const q = at(s);
        f.style.left = `${((clamp((q && q.axes[i]) || 0, -1, 1) + 1) / 2) * 100}%`;
      }
      const p = kind === 'pad' ? now[0] : null;
      if (p) {
        for (const [i, n, c] of lights) {
          const v = p.buttons[i] ? p.buttons[i].value : 0;
          n.setAttribute('fill', v > 0.08 ? (v > 0.6 ? '#f0567f' : '#ffb7cd') : c);
        }
        twigs.forEach((n) => {
          const i = Number(n.dataset.s);
          n.style.transform = `translate(${(p.axes[i] || 0) * 9}px, ${(p.axes[i + 1] || 0) * 9}px)`;
        });
      }
      for (const n of mice) {
        n.setAttribute('fill', rig.mouseKeys.has(n.dataset.k) ? '#f0567f' : (n.dataset.k === 'Mouse1' ? '#ffc24b' : '#fff'));
      }
      for (const [c, k] of keyCaps) {
        k.classList.toggle('is-down', down.has(c));
      }
      for (const r of rows) {
        r.classList.toggle('is-down', acting(r.dataset.act));
      }
      /* which button that was */
      for (const s of now) {
        let m = seen.get(s.id);
        const first = !m;
        if (first) {
          m = [];
          seen.set(s.id, m);
        }
        for (let i = 0; i < s.buttons.length; i += 1) {
          const on = isDown(s.buttons[i]);
          if (on && !m[i] && !first && !wait && !tick) {
            last = { dev: s.id, button: i };
          }
          m[i] = on;
        }
        for (let i = 0; i < s.axes.length; i += 1) {
          const v = s.axes[i];
          const hat = m[`h${i}`];
          if (v > 1.05) {
            m[`h${i}`] = 1;
          } else if (hat === 1 && v !== undefined) {
            m[`h${i}`] = 2;
            if (!wait && !tick) {
              last = { dev: s.id, axis: i, hat: Math.round(v * 1e3) / 1e3 };
            }
          }
        }
      }
      const c = last ? JSON.stringify(last) : '';
      if (c !== code && !(document.activeElement && lastBox.contains(document.activeElement))) {
        code = c;
        drawLast();
      }
    };
    if (kind === 'keys' || kind === 'mouse') {
      for (const a of actionsFor(kind, game)) {
        for (const c of rig.codes(a.id, kind)) {
          if (keyCaps.has(c)) {
            keyCaps.get(c).classList.add('is-set');
            keyCaps.get(c).title = tr(nameOf(a, game));
          }
        }
      }
    }
  };

  /* What the car would be given now. */
  const hands = () => {
    V.deg = 0;
    if (kind === 'wheel') {
      const o = wheel && wheel.ready ? wheel.read() : null;
      if (o && o.on) {
        V.x = o.steer;
        V.deg = o.angle * DEG;
        for (const k of ['gas', 'brake', 'hand', 'clutch']) {
          V[k] = o[k];
        }
      } else {
        for (const k of ['x', 'gas', 'brake', 'hand', 'clutch']) {
          V[k] = 0;
        }
      }
      return;
    }
    const S = kind === 'pad' ? rig.pad : (kind === 'stick' ? rig.stick : rig.keys);
    V.x = S.on ? S.x : 0;
    for (const k of ['gas', 'brake', 'hand', 'clutch']) {
      V[k] = S.on ? S[k] : 0;
    }
    if (kind === 'mouse' && !S.turns) {
      V.x = rig.aim();
    }
  };
  /* Whether an action is being asked for now, for its row's light. */
  const acting = (id) => {
    if (kind === 'keys' || kind === 'mouse') {
      return rig.codes(id, kind).some((c) => down.has(c) || rig.mouseKeys.has(c));
    }
    if (id === 'steer') {
      return Math.abs(V.x) > 0.1;
    }
    if ((actionOf(id, game) || {}).turn) {
      const b = kind === 'pad' ? rig.padBinds(id)[0] : binds()[id];
      const s = b && sources().find((q) => kind === 'pad' || q.id === b.dev);
      return Boolean(s) && Math.abs(s.axes[b.axis] || 0) > 0.25;
    }
    if (kind === 'pad') {
      const p = rig.padNow();
      return Boolean(p) && rig.value(rig.padBinds(id), [p]) > 0.3;
    }
    return valueOf(binds()[id], all()) > 0.3;
  };

  /* ------------------------------------------------------- the right side */

  const TABS = {
    wheel: [['buttons', 'Buttons'], ['pedals', 'Calibrate'], ['force', 'Force feedback'], ['view', 'View']],
    pad: [['buttons', 'Buttons'], ['feel', 'Sticks and triggers'], ['view', 'View']],
    stick: [['buttons', 'Buttons'], ['pedals', 'Calibrate'], ['view', 'View']],
    keys: [['buttons', 'Keys'], ['feel', 'Steering'], ['view', 'View']],
    mouse: [['buttons', 'Buttons and keys'], ['feel', 'Steering'], ['view', 'View']],
  };
  if (onBody) {
    /* no seat to look from, and a key is a key: there is no wheel to turn */
    for (const k of Object.keys(TABS)) {
      TABS[k] = TABS[k].filter(([id]) => id !== 'view' && !(k === 'keys' && id === 'feel'));
    }
  }
  let page = el('div', 'ct-page');
  const ready = () => (kind === 'wheel' ? Boolean(wheel && wheel.ready) : (kind === 'stick' ? Boolean(rig.cfg.stick.binds) : (kind === 'pad' ? Boolean(rig.padNow()) : true)));

  const drawSide = () => {
    flow = false;
    page = el('div', 'ct-page');
    onOk = null;
    onSlide = null;
    if (!ready()) {
      side.replaceChildren(page);
      ({ wheel: hello, pad: findPad, stick: findStick })[kind]();
      return;
    }
    const mine = TABS[kind];
    if (!mine.some((t) => t[0] === tab)) {
      [[tab]] = mine;
    }
    const bar = el('div', 'ct-tabs');
    bar.setAttribute('role', 'tablist');
    for (const [id, name] of mine) {
      const b = button(name, () => {
        stopWait();
        tick = null;
        tab = id;
        tell('');
        draw();
      }, id === tab ? 'is-at' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(id === tab));
      bar.append(b);
    }
    side.replaceChildren(...(mine.length > 1 ? [bar] : []), page);
    ({
      buttons: drawButtons, pedals: drawPedals, force: drawForce, view: drawView, feel: drawFeel,
    })[tab]();
  };

  /* The page is made again: the mark and the focus are where they were. */
  const same = (make) => {
    const L = usable();
    const m = mark ? L.indexOf(mark) : -1;
    const f = L.indexOf(document.activeElement);
    make();
    stand();
    const N = usable();
    unmark();
    if (m >= 0 && N.length) {
      mark = N[Math.min(m, N.length - 1)];
      mark.classList.add('is-pad');
    }
    if (f >= 0 && N[f] && document.activeElement !== N[f]) {
      N[f].focus({ preventScroll: true });
    }
  };
  const redraw = () => same(() => {
    const top = page.scrollTop;
    drawSide();
    page.scrollTop = top;
    drawLive();
    toldTiles = '';
    drawTiles();
  });
  function draw() {
    same(() => {
      only.checked = Boolean(rig.cfg.only);
      drawSide();
      drawLive();
      toldTiles = '';
      drawTiles();
    });
  }

  /* While the View tab is open the page stands aside and the car's own seat is
   * what is behind it. */
  let aside = false;
  let moving = '';
  let movedAt = 0;
  let onSlide = null;
  function stand() {
    box.classList.toggle('is-ask', flow || !ready());
    const on = Boolean(peek) && !flow && ready() && tab === 'view' && !closed;
    if (on !== aside || !title.textContent) {
      aside = on;
      box.classList.toggle('is-peek', on);
      document.body.classList.toggle('is-ctpeek', on);
      title.textContent = tr(on ? 'Your seat' : say.title);
      if (!on && peek) {
        peek(null);
      }
    }
    if (on) {
      const q = sheet.getBoundingClientRect();
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const low = q.width > w * 0.9;
      peek({ x: low ? 0 : q.width / w, y: low ? q.height / h : 0, show: moving });
    }
  }

  /* ------------------------------------------------ what is on each button */

  const bind = (id, b, at) => {
    let lost = null;
    if (kind === 'wheel' || kind === 'stick') {
      lost = keepBinds(id, b);
    } else {
      lost = rig.bind(kind, id, b, at);
    }
    if (lost) {
      /* what is left to it, where it had two */
      const has = kind === 'keys' || kind === 'pad' ? rig.word(lost.id, kind) : '';
      tell(`${tr(nameOf(lost, game))}: ${tr(has || 'nothing is on it now.')}`);
    } else {
      tell(b ? 'Saved.' : 'Cleared.');
    }
  };

  /* A wheel's or a joystick's `id`, on `b` now. What lost it, or null. */
  const keepBinds = (id, b) => {
    const q = putOn(binds(), id, b, kind, onBody ? game : '');
    if (kind === 'wheel') {
      wheel.save({ binds: q.binds });
    } else {
      rig.cfg.stick.binds = q.binds;
      rig.save();
    }
    return q.lost;
  };

  const stopWait = () => {
    if (wait) {
      wait = null;
      tick = null;
      padRow();
    }
  };

  /* A slot was pressed: the next thing that moves is on it. */
  const listen = (a, at, slot, row) => {
    stopWait();
    page.querySelectorAll('.ct-ask').forEach((n) => n.remove());
    page.querySelectorAll('.is-wait').forEach((n) => n.classList.remove('is-wait'));
    slot.classList.add('is-wait');
    slot.classList.remove('is-none');
    slot.textContent = tr('Press it');
    const ask = el('div', 'ct-ask');
    const keyed = kind === 'keys' || kind === 'mouse';
    const pedal = a.axis && !keyed;
    ask.append(
      el('span', '', keyed ? (kind === 'mouse' ? 'Press a key or a mouse button. Esc leaves it as it was.' : 'Press the key you want. Esc leaves it as it was.') : (a.turn ? 'Push the stick all the way to the right, then let it go.' : pedal ? 'Press it all the way, then let it go.' : 'Press the button you want.')),
      button('Clear it', () => {
        stopWait();
        bind(a.id, null, at);
        redraw();
      }),
      button('Cancel', () => {
        stopWait();
        redraw();
      }),
    );
    row.after(ask);
    ask.scrollIntoView({ block: 'nearest' });
    const got = (b) => {
      stopWait();
      bind(a.id, b, at);
      redraw();
    };
    wait = { a, got, keyed };
    padRow();
    if (!keyed) {
      const steer = a.id === 'steer' || Boolean(a.turn);
      const p = rig.padNow();
      const turns = ['steer', ...(onBody ? ['whip'] : [])].map((id) => (kind === 'pad' ? rig.padBinds(id)[0] && { ...rig.padBinds(id)[0], dev: p && p.id } : binds()[id])).filter(Boolean);
      const not = kind === 'wheel' ? [...turns, ...((wheel && wheel.cfg.twins) || [])] : (steer ? [] : turns);
      const L = new Learn({ press: !a.axis, not });
      let ms = 0;
      tick = (dt) => {
        ms += dt;
        const b = L.look(sources(), dt);
        /* the press that asked is not the answer */
        if (!b || ms < 120) {
          return;
        }
        if (steer) {
          if (b.axis === undefined || b.hat !== undefined) {
            return;
          }
          b.way = b.to > b.from ? 1 : -1;
          b.mid = kind === 'pad' ? 0 : Math.round(b.from * 1e3) / 1e3;
          delete b.from;
          delete b.to;
        }
        if (kind === 'pad') {
          delete b.dev;
        }
        got(b);
      };
    }
  };

  function drawButtons() {
    const keyed = kind === 'keys' || kind === 'mouse';
    const p = rig.padNow();
    const two = keyed || kind === 'pad';
    let group = '';
    for (const a of actionsFor(kind, game)) {
      if (kind === 'wheel' && a.id === 'steer') {
        continue;
      }
      if (a.group !== group) {
        group = a.group;
        page.append(el('div', 'ct-group', group));
      }
      const row = el('div', `ct-act${two ? '' : ' is-one'}`);
      row.dataset.act = a.id;
      const slots = el('div', 'ct-slots');
      const have = keyed ? rig.codes(a.id, kind) : (kind === 'pad' ? rig.padBinds(a.id) : [binds()[a.id]]);
      for (let i = 0; i < (two && a.id !== 'steer' && !a.turn ? 2 : 1); i += 1) {
        const b = have[i];
        const s = button(b ? (keyed ? keyName(b) : bindName(b, { pad: kind === 'pad', sony: isSony(p && p.id) })) : (i ? '+' : 'Nothing'), () => listen(a, i, s, row), b ? '' : 'is-none');
        s.setAttribute('aria-label', `${tr(nameOf(a, game))}: ${tr(s.textContent)}`);
        slots.append(s);
      }
      row.append(el('s'), el('span', '', nameOf(a, game)), slots);
      page.append(row);
    }
    if (kind === 'wheel') {
      page.append(el('p', '', ''), acts(
        button('Show me the gears of a lever', () => learn(GATE, 0, () => draw())),
        button('Show me the menu buttons', () => learn(MENUS, 0, () => draw())),
      ));
    } else {
      page.append(acts(button('Put them all back', () => {
        if (kind === 'stick') {
          const d = Object.values(binds()).find((b) => b && b.dev);
          rig.cfg.stick.binds = usualStick(d ? d.dev : '', game);
        } else {
          rig.cfg[kind].binds = {};
        }
        rig.save();
        tell('Back to how they came.');
        redraw();
      })));
    }
  }

  /* --------------------------------------------------- trimmed by hand */

  const slide = (to, name, lo, hi, step, get, put, show, small = '', id = '') => {
    const d = el('div', 'ct-set');
    const r = el('input');
    r.type = 'range';
    r.min = lo;
    r.max = hi;
    r.step = step;
    r.value = get();
    r.setAttribute('aria-label', name);
    const n = el('em', '', show(get()));
    r.addEventListener('input', () => {
      if (aside) {
        /* shown for as long as it is being moved, and a moment after */
        moving = id;
        movedAt = performance.now();
        stand();
      }
      put(Number(r.value));
      n.textContent = tr(show(get()));
      if (onSlide) {
        onSlide();
      }
      if (kind === 'wheel' && wheel) {
        wheel.save();
      }
      rig.save();
      if (seat) {
        seat.keep();
      }
    });
    d.append(el('span', '', name), r, n);
    if (small) {
      d.append(el('small', '', small));
    }
    to.append(d);
    return r;
  };
  const pc = (v) => `${Math.round(v * 100)}%`;
  const keep = () => {
    if (kind === 'wheel') {
      wheel.save();
    } else {
      rig.save();
    }
  };

  /* One axis: where it is, where its slack ends and where it is all the way,
   * and both ends of it found again by moving it. */
  const axisCard = (id, name) => {
    const b = binds()[id];
    const c = el('div', 'ct-card');
    const h = el('div');
    c.append(h);
    h.append(el('h4', '', name));
    page.append(c);
    if (b.button !== undefined || b.hat !== undefined) {
      h.append(el('small', '', bindName(b)));
      return null;
    }
    const raw = el('div', 'ct-raw');
    const f = el('i');
    const m0 = el('b');
    const m1 = el('b');
    raw.append(f, m0, m1);
    const marks = () => {
      m0.style.left = pc(b.lo || 0);
      m1.style.left = pc(b.hi || 1);
    };
    marks();
    const cal = button('Calibrate', () => {
      const R = new LearnRange();
      const say = el('div', 'ct-ask');
      say.append(el('span', '', 'Press it all the way and let it go, twice. Then press Done.'), button('Done', () => {
        const e = R.end();
        tick = null;
        if (e) {
          Object.assign(b, e);
          delete b.lo;
          delete b.hi;
          keep();
          tell('Calibrated.');
        } else {
          tell('It did not move far enough. Try again.');
        }
        redraw();
      }));
      c.append(say);
      cal.disabled = true;
      tick = () => {
        const s = all().find((q) => q.id === b.dev);
        R.look(s && s.axes[b.axis]);
      };
    });
    h.append(cal, button('Other way round', () => {
      [b.from, b.to] = [b.to, b.from];
      keep();
      redraw();
    }));
    c.append(raw);
    slide(c, 'Nothing until', 0, 0.4, 0.01, () => b.lo || 0, (v) => {
      b.lo = v;
      marks();
    }, pc);
    slide(c, 'All of it at', 0.4, 1, 0.01, () => b.hi || 1, (v) => {
      b.hi = v;
      marks();
    }, pc);
    if (id === 'brake' && kind === 'wheel') {
      slide(c, 'Brake curve', 1, 3, 0.1, () => wheel.cfg.brakeCurve, (v) => {
        wheel.cfg.brakeCurve = v;
      }, (v) => (v < 1.05 ? 'Straight' : v.toFixed(1)), 'Higher is finer at the top of the pedal, for a brake you press hard.');
    }
    return () => {
      const s = all().find((q) => q.id === b.dev);
      const v = s ? s.axes[b.axis] : b.from;
      f.style.transform = `scaleX(${clamp(((v === undefined ? b.from : v) - b.from) / (b.to - b.from), 0, 1).toFixed(3)})`;
    };
  };

  let bars = [];
  function drawPedals() {
    bars = [];
    const c = el('div', 'ct-card');
    const h = el('div');
    h.append(el('h4', '', 'Steering'));
    c.append(h);
    page.append(c);
    if (kind === 'wheel') {
      const w = wheel.cfg;
      h.append(button('Straight is here', () => {
        const s = all().find((q) => q.id === w.binds.steer.dev);
        const v = s && s.axes[w.binds.steer.axis];
        if (typeof v === 'number') {
          w.binds.steer.mid = Math.round(v * 1e4) / 1e4;
          wheel.save();
          tell('Straight ahead is where you hold it now.');
        }
      }), button('Turn it again', () => straight('')));
      slide(c, 'From end to end', 180, 2520, 10, () => w.range, (v) => {
        w.range = v;
      }, (v) => `${v}\u00b0`, 'The same as in your wheel\u2019s own app. The wheel in the picture should turn as far as the one in your hands.');
      slide(c, 'Whole lock of the car', 0, 1080, 30, () => w.lock, (v) => {
        w.lock = v < 180 ? 0 : v;
      }, (v) => (v ? `${v}\u00b0` : 'As built'), 'As built is what the real car has. Less turns in quicker.');
    } else {
      const b = binds().steer;
      const { stick } = rig.cfg;
      const cal = button('Calibrate', () => {
        const R = new LearnRange();
        const say = el('div', 'ct-ask');
        say.append(el('span', '', 'Push it all the way left and all the way right, and let it go. Then press Done.'), button('Done', () => {
          const m = R.mid();
          tick = null;
          if (m) {
            Object.assign(b, m);
            rig.save();
            tell('Calibrated.');
          } else {
            tell('It did not move far enough. Try again.');
          }
          redraw();
        }));
        c.append(say);
        cal.disabled = true;
        tick = () => {
          const s = pads().find((q) => q.id === b.dev);
          R.look(s && s.axes[b.axis]);
        };
      });
      h.append(cal, button('Other way round', () => {
        b.way = -(b.way || 1);
        rig.save();
        redraw();
      }));
      slide(c, 'Slack in the middle', 0, 0.3, 0.01, () => stick.dead, (v) => {
        stick.dead = v;
      }, pc);
      slide(c, 'Finer round the middle', 0, 0.9, 0.05, () => stick.curve, (v) => {
        stick.curve = v;
      }, pc);
    }
    for (const [id, name] of onBody ? say.bars.map(([k]) => [k, nameOf(actionOf(k, game), game)]).reverse() : [['gas', 'Gas'], ['brake', 'Brake'], ['clutch', 'Clutch'], ['hand', 'Hand brake']]) {
      if (binds()[id]) {
        const f = axisCard(id, name);
        if (f) {
          bars.push(f);
        }
      }
    }
    if (kind === 'wheel') {
      const more = el('div', 'ct-card');
      const mh = el('div');
      mh.append(el('h4', '', 'Pedals, hand brake or shifter on their own cable'));
      more.append(mh, el('small', '', 'Most are found by themselves. If one is not, add it here and then put it on something under Buttons.'));
      for (const m of wheel.more) {
        const d = el('div', 'ct-line');
        d.append(el('b', '', plainName(m.name)), button('Take off', () => {
          wheel.forget(m.key);
          redraw();
        }));
        more.append(d);
      }
      if (wheel.canPush) {
        mh.append(button('Add one', async () => {
          const n = await wheel.add();
          if (closed) {
            return;
          }
          redraw();
          tell(n ? 'Added. Press it all the way to try it.' : WHY[wheel.why]);
        }));
      }
      page.append(more, acts(button('Set the whole wheel up again', () => straight(''))));
    } else {
      page.append(acts(button('Set it all up again', () => learn(stickAsks, 0, finish))));
    }
  }

  function drawFeel() {
    if (kind === 'pad') {
      const { pad } = rig.cfg;
      const mine = pads().filter((s) => kindOf(s.pad, rigPad) === 'pad');
      if (mine.length > 1) {
        page.append(el('div', 'ct-group', 'Which one'));
        const f = el('div', 'ct-found');
        for (const s of mine) {
          const b = button('', () => {
            pad.id = s.id;
            rig.save();
            redraw();
          });
          const two = /#(\d+)$/.exec(s.id);
          b.append(el('b', '', `${plainName(s.id)}${two ? ` ${two[1]}` : ''}`), el('span', '', rig.padNow() === s.pad ? 'In use' : 'Use this one'));
          f.append(b);
        }
        page.append(f);
      }
      slide(page, 'Slack in the middle', 0, 0.3, 0.01, () => pad.dead, (v) => {
        pad.dead = v;
      }, pc, say.pull);
      slide(page, 'Finer round the middle', 0, 0.9, 0.05, () => pad.curve, (v) => {
        pad.curve = v;
      }, pc, say.calm);
      slide(page, 'Slack in the triggers', 0, 0.3, 0.01, () => pad.slack, (v) => {
        pad.slack = v;
      }, pc);
      slide(page, 'Shake', 0, 1.5, 0.1, () => rig.shake, (v) => {
        rig.shake = v;
      }, (v) => (v ? pc(v) : 'Off'), onBody ? 'The same in every game.' : '');
      page.append(acts(button('Feel it', () => {
        const p = rig.padNow();
        const a = p && p.vibrationActuator;
        if (a && a.playEffect && rig.shake) {
          a.playEffect('dual-rumble', {
            startDelay: 0, duration: 350, weakMagnitude: Math.min(1, 0.5 * rig.shake), strongMagnitude: Math.min(1, 0.7 * rig.shake),
          }).catch(() => {});
        } else {
          tell('This one cannot shake in this browser.');
        }
      })));
      return;
    }
    if (kind === 'mouse') {
      const m = rig.cfg.mouse;
      page.append(el('p', '', 'The middle of the window is straight ahead. Move the mouse left or right to turn, and hold a button for the gas or the brake.'));
      slide(page, 'Reach for full lock', 0.25, 1, 0.05, () => m.reach, (v) => {
        m.reach = v;
      }, pc, 'How much of the half of the window is the whole lock.');
      slide(page, 'Finer round the middle', 0, 0.9, 0.05, () => m.curve, (v) => {
        m.curve = v;
      }, pc);
      return;
    }
    page.append(el('p', '', 'A key is all or nothing, so the wheel is turned for you while you hold it.'));
    slide(page, 'Steering speed', 0.5, 1.6, 0.05, () => rig.cfg.keys.speed, (v) => {
      rig.cfg.keys.speed = v;
    }, pc, 'More answers quicker. Less is easier to hold a slide with.');
  }

  function drawForce() {
    const c = wheel.cfg;
    if (!wheel.speak) {
      page.append(
        el('p', 'ct-do', wheel.canPush ? 'Force feedback is not connected.' : 'This browser can read a wheel but cannot push it.'),
        el('p', '', wheel.canPush ? (WHY[wheel.why] || 'Your browser asks which one it is: pick the wheel base. After that it is remembered.') : 'For force feedback play in Chrome or Edge, or get WebFPV on Steam.'),
      );
      if (wheel.canPush) {
        page.append(acts(button('Connect', async () => {
          await wheel.connect();
          if (!closed) {
            redraw();
          }
        }, 'is-go')));
      }
      return;
    }
    slide(page, 'Force', 0, 1.5, 0.05, () => c.strength, (v) => {
      c.strength = v;
    }, pc, 'How much of the car\u2019s own weight you feel.');
    slide(page, 'Your wheel\u2019s most', 2, 30, 0.5, () => wheel.peak, (v) => {
      c.peak = v;
    }, (v) => `${v} Nm`, 'What its maker says it can do. Known for the wheels we know.');
    slide(page, 'Damping', 0, 0.5, 0.02, () => c.damp, (v) => {
      c.damp = v;
    }, (v) => pc(v * 2), 'More is heavier and calmer. Less is quicker to run round into a slide.');
    page.append(acts(button('Which way does it push?', () => nudge(() => draw()))), el('p', '', ''));
    page.append(el('small', '', 'Keep your thumbs outside the rim. The force stops when you pause, leave the page or let go of the game.'));
  }

  /* The driver's seat, one for every car (src/car/seatview.js). */
  function drawView() {
    const keep = () => {
      if (seat) {
        seat.keep();
      }
    };
    for (const o of seatSlides(game === 'gt' ? 60 : 64)) {
      slide(page, o.name, o.a, o.b, o.step, o.at, o.to, o.says, o.small, o.id);
    }
    if (seat && seat.glance !== undefined) {
      slide(page, 'Look into the slide', 0, 1, 0.05, () => seat.glance, (v) => {
        seat.glance = v;
        keep();
      }, pc, 'How far the driver\u2019s head turns to where the car is going.', 'glance');
    }
    const S = seatView();
    const built = button('Back to as built', () => {
      resetSeat();
      if (seat && seat.glance !== undefined) {
        seat.glance = GLANCE;
        keep();
      }
      redraw();
    });
    const flip = (k, on, off) => button(S[k] ? off : on, () => {
      setSeat({ [k]: !S[k] });
      redraw();
    });
    page.append(acts(
      flip('wheel', 'Show the wheel on the screen', 'Hide the wheel on the screen'),
      flip('dash', 'Show the dash and pillars', 'Hide the dash and pillars'),
      built,
    ));
    onSlide = () => {
      built.disabled = !(seatSet() || (seat && seat.glance !== undefined && seat.glance !== GLANCE));
    };
    onSlide();
  }

  /* ---------------------------------------------------------- finding one */

  function hello() {
    const can = Boolean(wheel && wheel.canPush);
    const f = rigPads()[0];
    page.append(
      el('div', 'ct-big', f ? 'Found your wheel' : 'Connect your wheel'),
      el('p', 'ct-do', can ? 'Turn it on, plug it in by USB and press Connect.' : 'Turn it on, plug it in by USB and turn it.'),
      el('p', '', can
        ? 'Your browser asks which one it is: pick the wheel base. After that it is remembered. Pedals, hand brakes and shifters on their own cables are found as you use them.'
        : 'This browser can read a wheel but cannot push it. For force feedback play in Chrome or Edge, or get WebFPV on Steam.'),
    );
    if (tried && wheel && WHY[wheel.why]) {
      page.append(el('p', 'ct-why', WHY[wheel.why]));
    }
    page.append(acts(
      can ? button('Connect', async () => {
        const good = await wheel.connect();
        tried = true;
        if (closed || kind !== 'wheel') {
          return;
        }
        if (good) {
          straight(wheel.why);
        } else {
          draw();
        }
      }, 'is-go') : null,
      button(can ? 'Go on without force feedback' : 'Set it up', () => straight(''), can ? '' : 'is-go'),
    ), three([
      ['wheel', 'Turn it a quarter', 'It learns how far yours goes round.'],
      ['pedal', 'Press each pedal', 'Gas, brake, clutch and hand brake, whatever they are plugged into.'],
      ['hand', 'Hands off', 'It nudges the wheel once to learn which way to push.'],
    ]));
  }

  /* What is going to happen, in three pictures. */
  function three(list) {
    const d = el('ol', 'ct-three');
    list.forEach(([art, name, say], i) => {
      const li = el('li');
      li.append(drawn(SMALL[art]), el('b', '', name), el('span', '', say));
      li.dataset.n = i + 1;
      d.append(li);
    });
    return d;
  }

  function findPad() {
    page.append(
      el('div', 'ct-big', 'Press any button on it'),
      el('p', 'ct-do', 'Plug it in or pair it, then press a button. It shows up here by itself.'),
      el('p', '', 'A browser keeps a controller to itself until it has been pressed once. If nothing happens, try another cable, or close another game that is using it.'),
    );
  }

  function findStick() {
    const L = sticks();
    if (!L.length) {
      page.append(
        el('div', 'ct-big', 'Move the stick'),
        el('p', 'ct-do', 'Plug it in, then press a button on it. It shows up here by itself.'),
        el('p', '', 'A flight stick, a pad your browser does not know, or the radio you fly with.'),
      );
      return;
    }
    page.append(el('div', 'ct-big', 'Found it'), el('p', '', onBody ? 'Set it up by moving it: a few short questions. Or start on the usual layout and change what you like.' : 'Set it up by moving it: seven short questions. Or start on the usual layout and change what you like.'));
    if (onBody) {
      page.append(el('p', '', 'The radio you fly with works already, on the sticks you fly with. It is only set up here to change that.'));
    }
    const f = el('div', 'ct-found');
    for (const s of L) {
      const b = button('', () => {
        rig.cfg.stick.name = plainName(s.id);
        learn(stickAsks, 0, finish);
      });
      b.append(el('b', '', plainName(s.id)), el('small', '', `${s.axes.length} ${tr('axes')}, ${s.buttons.length} ${tr('buttons')}`), el('span', '', 'Set it up'));
      f.append(b);
    }
    page.append(f, acts(button('Use the usual layout', () => {
      rig.cfg.stick.binds = usualStick(L[0].id, game);
      rig.cfg.stick.name = plainName(L[0].id);
      finish();
    })));
  }

  /* All set up: it is what is driven with. */
  function finish() {
    tick = null;
    chosen = true;
    tab = '';
    rig.pick(kind);
    draw();
    tell('All set. Try everything, then press Done.');
  }

  /* ------------------------------------------------- how far a wheel turns */

  const step = (kick, title, ...what) => {
    flow = true;
    page = el('div', 'ct-page');
    side.replaceChildren(page);
    stand();
    page.append(el('small', '', kick), el('div', 'ct-big', title), ...what.filter(Boolean));
    drawLive();
    const g = page.querySelector('.is-go');
    if (g) {
      g.focus({ preventScroll: true });
    }
    unmark();
  };

  function straight(why) {
    tick = null;
    const next = () => quarter(why);
    step(
      wheel.name || 'Steering wheel',
      'Set it straight',
      why === 'quiet' ? el('p', '', WHY.quiet) : null,
      el('p', 'ct-do', 'Turn the wheel until it points straight ahead, and let go of the pedals.'),
      acts(button('It is straight', next, 'is-go'), button('Stop', () => go('wheel'))),
    );
    onOk = next;
  }

  function quarter(why) {
    const L = new LearnTurn();
    const said = el('b', 'ct-do ct-said', 'Turn it now');
    const next = () => {
      const r = L.range();
      if (!r || r > 2900) {
        said.textContent = tr('Nothing has turned yet. If this is the first time, press any button on the wheel, then turn it.');
        return;
      }
      const b = L.best;
      /* where it was pointing when it was said to be straight */
      const mid = Math.round((b.v - b.d) * 1e4) / 1e4;
      wheel.save({
        range: r,
        twins: L.twins(),
        binds: {
          ...wheel.cfg.binds,
          /* a wheel that counts the other way is turned over here, once */
          steer: {
            dev: b.dev, axis: b.axis, way: b.d > 0 ? 1 : -1, mid: Math.abs(mid) < 0.004 ? 0 : mid,
          },
        },
      });
      learn(PEDALS, 0, () => (wheel.speak ? nudge(finish) : finish()));
    };
    step(
      wheel.name || 'Steering wheel',
      'A quarter turn right',
      el('p', 'ct-do', 'Turn it a quarter to the right, so the top is where the right side was, and hold it there.'),
      said,
      acts(button('It is a quarter round', next, 'is-go'), button('Start again', () => straight(why)), button('Stop', () => go('wheel'))),
    );
    onOk = next;
    const rim = live.querySelector('.ct-rim');
    tick = () => {
      if (gone()) {
        said.textContent = tr(OUT);
        return;
      }
      const b = L.look(wheel.sources());
      if (b) {
        said.textContent = tr(`Set to ${L.range() || '?'}\u00b0 from end to end`);
        if (rim && !wheel.ready) {
          rim.style.transform = `rotate(${Math.min(170, (Math.abs(b.d) * (L.range() || 900)) / 2).toFixed(0)}deg)`;
        }
      }
    };
  }

  /* Pulled out in the middle of it. */
  const gone = () => kind === 'wheel' && Boolean(wheel.cfg.dev) && wheel.canPush && !wheel.device;

  /* -------------------------------------------------- the rest, by pressing */

  function learn(list, i, then) {
    onOk = null;
    tick = null;
    if (i >= list.length) {
      then();
      return;
    }
    const q = list[i];
    const steps = el('div', 'ct-steps');
    list.forEach((x, k) => steps.append(el('i', k < i ? 'is-in' : (k === i ? 'is-at' : ''))));
    /* the wheel itself, and the same wheel told of twice, are never the
     * answer; what was shown a moment ago is one, and a wrong one */
    const not = (kind === 'wheel' ? [binds().steer, ...(wheel.cfg.twins || [])] : (q.turn ? [] : [binds().steer, onBody ? binds().whip : null])).filter(Boolean);
    const shown = list.slice(0, i).filter((x) => x.k !== 'steer');
    const listenTo = () => new Learn({ press: q.press, not });
    let L = listenTo();
    const said = el('p', 'ct-do ct-said', q.say);
    const put = (b) => keepBinds(q.k, b);
    let away = false;
    step(
      (kind === 'wheel' ? wheel.name : rig.cfg.stick.name) || 'Steering wheel',
      q.name,
      steps,
      said,
      acts(
        q.need ? null : button('I do not have one', () => {
          put(null);
          learn(list, i + 1, then);
        }),
        i ? button('The one before', () => learn(list, i - 1, then)) : null,
        button('Stop', () => go(kind)),
      ),
    );
    tick = (dt) => {
      if (gone() !== away) {
        away = !away;
        said.classList.toggle('is-no', away);
        said.textContent = tr(away ? OUT : q.say);
      }
      const b = L.look(kind === 'wheel' ? wheel.sources() : pads(), dt);
      if (!b || (q.turn && (b.axis === undefined || b.hat !== undefined))) {
        return;
      }
      const had = shown.find((x) => binds()[x.k] && sameOne(binds()[x.k], b));
      if (had) {
        /* the same one again */
        said.classList.add('is-no');
        said.textContent = `${tr(had.name)}: ${tr('that is what this one does already. Try another.')}`;
        L = listenTo();
        return;
      }
      said.classList.remove('is-no');
      tick = () => {};
      if (q.turn) {
        const mid = Math.abs(b.from) < 0.05 ? 0 : b.from;
        put({
          dev: b.dev, axis: b.axis, way: b.to > b.from ? 1 : -1, mid,
        });
        const s = q.k === 'steer' && pads().find((x) => x.id === b.dev);
        if (s) {
          rig.cfg.stick.name = plainName(s.id);
        }
      } else {
        put(b);
      }
      said.textContent = tr('Got it.');
      setTimeout(() => {
        if (!closed && said.isConnected) {
          learn(list, i + 1, then);
        }
      }, 260);
    };
  }

  /* -------------------------------------------------- which way it pushes */

  function nudge(then) {
    onOk = null;
    tick = null;
    const said = el('p', 'ct-do ct-said', 'Take your hands off the wheel. It will turn itself a little, once.');
    const cfg = wheel.cfg;
    const b = button('Hands are off', () => {
      const s0 = cfg.strength;
      const from = wheel.angle;
      let ms = 0;
      let most = 0;
      b.disabled = true;
      cfg.strength = 1;
      const end = (moved) => {
        tick = null;
        cfg.strength = s0;
        wheel.calm();
        b.disabled = false;
        if (Math.abs(moved) * DEG < 3) {
          said.textContent = tr('It did not move. Check that it is switched on and that its emergency stop is out, then try again.');
          return;
        }
        if (moved < 0) {
          cfg.flip = -cfg.flip;
        }
        wheel.save();
        then();
        tell('It pushes the right way.');
      };
      tick = (dt) => {
        ms += dt;
        const d = wheel.angle - from;
        most = Math.abs(d) > Math.abs(most) ? d : most;
        /* harder the longer it has not moved, up to a third of a gentle
         * corner, and no further round than the breadth of a hand */
        if (Math.abs(most) * DEG > 6 || ms > 2600) {
          end(most);
          return;
        }
        wheel.push(Math.min(3, 0.6 + ms * 0.0012), 0);
      };
    }, 'is-go');
    step(wheel.name || 'Steering wheel', 'Hands off', said, acts(b, button('Skip', then)));
  }

  /* --------------------------------------------------------- keys and pads */

  const usable = () => [...box.querySelectorAll('button, select, input')].filter((b) => !b.disabled && b.offsetParent !== null);
  function unmark() {
    if (mark) {
      mark.classList.remove('is-pad');
    }
    mark = null;
  }
  /* From where the mark is to the nearest thing that way. */
  const walk = (dx, dy) => {
    const L = usable();
    if (!mark || !mark.isConnected) {
      mark = page.querySelector('button') || ok;
    } else {
      const a = mark.getBoundingClientRect();
      let best = null;
      let least = Infinity;
      for (const b of L) {
        if (b === mark) {
          continue;
        }
        const q = b.getBoundingClientRect();
        const x = q.left + q.width / 2 - a.left - a.width / 2;
        const y = q.top + q.height / 2 - a.top - a.height / 2;
        const on = x * dx + y * dy;
        const gap = dx ? Math.max(0, q.top - a.bottom, a.top - q.bottom) : Math.max(0, q.left - a.right, a.left - q.right);
        const off = Math.abs(dx ? y : x);
        if (on > 6) {
          const n = on + gap * 4 + off * 0.5;
          if (n < least) {
            least = n;
            best = b;
          }
        }
      }
      if (!best) {
        return;
      }
      mark.classList.remove('is-pad');
      mark = best;
    }
    mark.classList.add('is-pad');
    mark.focus({ preventScroll: true });
    mark.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const menuKey = (code) => {
      const d = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      }[code];
      if (d) {
        if (mark && mark.isConnected && d[0] && mark.type === 'range') {
          mark.value = Number(mark.value) + d[0] * Number(mark.step) * 2;
          mark.dispatchEvent(new Event('input'));
          return;
        }
        if (mark && mark.isConnected && d[0] && mark.tagName === 'SELECT') {
          /* a list cannot be opened from a pad: it is turned over in place */
          mark.selectedIndex = clamp(mark.selectedIndex + d[0], 0, mark.options.length - 1);
          mark.dispatchEvent(new Event('change'));
          return;
        }
        walk(...d);
      } else if (mark && code === 'Enter') {
        mark.click();
      } else if (mark && code === 'Escape') {
        close();
      } else if (code === 'Enter' && onOk) {
        onOk();
      }
  };
  function padRow() {
    closePadRow(box);
    if (!wait) {
      openPadKeys(box, menuKey, false);
    }
  }

  /* A rim's own menu buttons and a joystick's, once they are known, and B on a
   * pad with nothing marked: held, since pressed it is only being tried. */
  let rim = null;
  let holdB = 0;
  const others = (hits, dt) => {
    const L = hits.filter((h) => MENU[h]);
    const M = wheel && wheel.ready && wheel.out.on ? wheel.out.menu : null;
    if (M) {
      for (const k of Object.keys(MENU)) {
        if (rim && M[k] && !rim[k]) {
          L.push(k);
        }
      }
      rim = Object.assign(rim || {}, M);
    } else {
      rim = null;
    }
    const p = !mark && !wait && !tick ? standardPad() : null;
    holdB = p && p.buttons[1].pressed ? holdB + dt : 0;
    if (holdB > 700) {
      close();
      return;
    }
    if (!wait && !(flow && tick && !onOk)) {
      for (const h of L) {
        if (!closed) {
          /* no hand on a rim is trying its way back to see what it does */
          if (h === 'mBack') {
            close();
          } else {
            menuKey(MENU[h]);
          }
        }
      }
    }
  };

  function keys(e) {
    if (closed) {
      return;
    }
    e.stopPropagation();
    if (wait) {
      if (e.code === 'Escape') {
        e.preventDefault();
        stopWait();
        redraw();
      } else if (wait.keyed) {
        e.preventDefault();
        wait.got(e.code);
      }
      return;
    }
    if (e.code === 'Tab') {
      walking = true;
      unmark();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (!e.repeat) {
      down.add(e.code);
    }
    const on = document.activeElement;
    if (on && /^(INPUT|SELECT)$/.test(on.tagName) && box.contains(on)) {
      return;
    }
    if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && onOk && !walking) {
      e.preventDefault();
      onOk();
      return;
    }
    /* tried, not pressed, until somebody has walked onto something with Tab;
     * but Enter on the yellow button is a press anywhere */
    if (!walking && !(e.code === 'Enter' && on && on.classList.contains('is-go')) && /^(Space|Enter|Arrow|Slash|Quote)/.test(e.code)) {
      e.preventDefault();
    }
  }
  const keyUp = (e) => {
    down.delete(e.code);
    if (e.code === 'Space' && !walking) {
      e.preventDefault();
    }
  };
  const blur = () => down.clear();
  /* a mouse button waited for: the one on the page's own buttons is a press */
  const press = (e) => {
    walking = false;
    unmark();
    if (wait && wait.keyed && kind === 'mouse' && !(e.target.closest && e.target.closest('button, input, select'))) {
      e.preventDefault();
      e.stopPropagation();
      wait.got(`Mouse${e.button}`);
    }
  };
  const roll = (e) => {
    if (wait && wait.keyed && kind === 'mouse' && e.deltaY) {
      e.preventDefault();
      wait.got(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
    }
  };
  const menuless = (e) => {
    if (kind === 'mouse') {
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', keys, true);
  window.addEventListener('keyup', keyUp, true);
  window.addEventListener('blur', blur);
  box.addEventListener('mousedown', press);
  box.addEventListener('wheel', roll, { passive: false });
  box.addEventListener('contextmenu', menuless);

  function close() {
    if (closed) {
      return;
    }
    closed = true;
    stand();
    cancelAnimationFrame(raf);
    closePadRow(box);
    window.removeEventListener('keydown', keys, true);
    window.removeEventListener('keyup', keyUp, true);
    window.removeEventListener('blur', blur);
    if (wheel) {
      wheel.calm();
    }
    rig.takeHits();
    box.remove();
    if (done) {
      done();
    }
  }

  /* Something new was plugged in, or moved: the page is of it if nobody has
   * said what they drive with. */
  let had = '';
  const poses = new Map();
  const found = () => {
    const L = pads();
    const now = L.map((s) => s.id).join('|') + Boolean(wheel && wheel.device) + (wheel ? wheel.more.length + Math.min(1, wheel.S.buttons.length) : 0);
    const other = now !== had;
    had = now;
    let moved = '';
    for (const s of L) {
      const p = poses.get(s.id);
      if (!p) {
        poses.set(s.id, s.axes.slice());
      } else if (s.buttons.some(isDown) || s.axes.some((v, i) => Math.abs(v - p[i]) > 0.4)) {
        const k = kindOf(s.pad, rigPad);
        moved = tiles[k] ? k : moved;
      }
    }
    if (!chosen && moved && moved !== kind && !tick && !wait && !flow) {
      chosen = moved !== 'wheel' || Boolean(wheel && wheel.ready);
      go(moved);
      chosen = true;
      return;
    }
    if (other && !tick && !wait && !flow) {
      if (there(kind) && chosen && rig.cfg.use !== kind) {
        rig.pick(kind);
      }
      redraw();
    }
  };

  let wide = 0;
  const frame = (t) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(100, t - was);
    was = t;
    if (wheel) {
      wheel.read();
    }
    rig.read(kind === 'keys' || kind === 'mouse' ? down : null);
    others(rig.takeHits(), dt);
    if (closed) {
      return;
    }
    if (paint) {
      paint();
    }
    if (tab === 'pedals') {
      bars.forEach((f) => f());
    }
    if (tick) {
      tick(dt);
    }
    if (closed) {
      return;
    }
    found();
    drawTiles();
    guide();
    if (aside && moving && t - movedAt > 2200) {
      moving = '';
      wide = 0;
    }
    if (aside && wide !== window.innerWidth + window.innerHeight * 1e4) {
      wide = window.innerWidth + window.innerHeight * 1e4;
      stand();
    }
  };

  padRow();
  raf = requestAnimationFrame(frame);
  /* a wheel by its maker's number is a wheel to set up, for somebody who has
   * not said otherwise */
  if (tiles.wheel && !chosen && first !== 'view' && !(wheel && wheel.ready) && rigPads().length) {
    kind = 'wheel';
  }
  go(kind, first);
  if (!chosen && there(kind)) {
    tell('');
  }
  return { close, box };
}
